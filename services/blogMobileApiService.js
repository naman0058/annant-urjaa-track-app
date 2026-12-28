'use strict';

const crypto = require('crypto');
const { blogAiConfig } = require('../config/blogAiConfig');
const blogRepository = require('./blogRepository');
const { buildResponsiveImage, pickImageUrlForContext } = require('../utils/blogImageView');
const { sanitizePublicHtml } = require('../utils/sanitizePublicHtml');
const { replacePemfHealingAppBrand } = require('../utils/replacePemfHealingAppBrand');
const {
  normalizeSearchQuery,
  buildFulltextBooleanQuery,
  hasOnlyShortTokens,
} = require('../utils/blogSearchQuery');
const blogSearchCache = require('./blogSearchCache');

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 20;

/** Same visibility rules as public web listings. */
const PUBLIC_WHERE = `
  p.status = 'published'
  AND p.deleted_at IS NULL
  AND p.allow_indexing = 1
  AND (p.published_at IS NULL OR p.published_at <= NOW())
`;

const LIST_SELECT = `
  p.id,
  p.title,
  p.slug,
  p.excerpt,
  p.featured_image,
  p.featured_image_variants,
  p.published_at,
  p.created_at,
  p.estimated_reading_time,
  c.name AS category_name,
  c.slug AS category_slug
`;

function siteBase() {
  return (
    process.env.SITE_BASE_URL ||
    process.env.PUBLIC_BASE_URL ||
    blogAiConfig.siteBaseUrl ||
    ''
  ).replace(/\/$/, '');
}

function parseLimit(raw) {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_LIMIT;
  const n = parseInt(String(raw), 10);
  if (Number.isNaN(n) || n < 1) return DEFAULT_LIMIT;
  return Math.min(n, MAX_LIMIT);
}

function randomSeed() {
  return crypto.randomInt(1, 2147483646);
}

/** Cursor for seeded random pagination: { s: seed, o: offset }. */
function encodeRandomCursor({ seed, offset }) {
  const payload = { s: Number(seed), o: Number(offset) };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeRandomCursor(cursor) {
  if (!cursor || !String(cursor).trim()) return null;
  try {
    const json = Buffer.from(String(cursor).trim(), 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    if (payload.t === 's') return { invalid: true };
    const seed = Number(payload.s);
    const offset = Number(payload.o);
    if (!seed || Number.isNaN(seed) || offset < 0 || Number.isNaN(offset)) {
      return { invalid: true };
    }
    return { seed, offset };
  } catch {
    return { invalid: true };
  }
}

const FT_MATCH_EXPR =
  'MATCH(p.title, p.excerpt, p.meta_description, p.content_text) AGAINST (:ft IN BOOLEAN MODE)';

function isFulltextSetupError(err) {
  const code = err && (err.code || err.errno);
  if (code === 'ER_FT_MATCHING_KEY_NOT_FOUND' || code === 1191) return true;
  const msg = String(err && err.message);
  return /FULLTEXT/i.test(msg);
}

async function fetchSearchRowsLike(db, { limit, offset, q }) {
  const fetchLimit = limit + 1;
  const like = `%${q}%`;
  const likePrefix = `${q}%`;
  const [rows] = await db.query(
    `
    SELECT ${LIST_SELECT}
    FROM blog_posts p
    LEFT JOIN blog_categories c ON c.id = p.category_id
    WHERE ${PUBLIC_WHERE}
      AND (
        p.title LIKE :like OR p.excerpt LIKE :like OR p.meta_description LIKE :like
      )
    ORDER BY
      (CASE
        WHEN p.title LIKE :likePrefix THEN 0
        WHEN p.title LIKE :like THEN 1
        ELSE 2
      END),
      COALESCE(p.published_at, p.created_at) DESC,
      p.id DESC
    LIMIT :fetchLimit OFFSET :offset
    `,
    { like, likePrefix, fetchLimit, offset }
  );
  return rows;
}

async function fetchSearchRowsFulltext(db, { limit, offset, ftQuery }) {
  const fetchLimit = limit + 1;
  const [rows] = await db.query(
    `
    SELECT ${LIST_SELECT},
      ${FT_MATCH_EXPR} AS _relevance
    FROM blog_posts p
    LEFT JOIN blog_categories c ON c.id = p.category_id
    WHERE ${PUBLIC_WHERE} AND ${FT_MATCH_EXPR}
    ORDER BY _relevance DESC, COALESCE(p.published_at, p.created_at) DESC, p.id DESC
    LIMIT :fetchLimit OFFSET :offset
    `,
    { ft: ftQuery, fetchLimit, offset }
  );
  return rows;
}

async function fetchSearchRows(db, { limit, offset, q }) {
  const ftQuery = buildFulltextBooleanQuery(q);
  const preferLike = hasOnlyShortTokens(q, 4);

  if (ftQuery && !preferLike) {
    try {
      return await fetchSearchRowsFulltext(db, { limit, offset, ftQuery });
    } catch (err) {
      if (!isFulltextSetupError(err)) throw err;
    }
  }
  return fetchSearchRowsLike(db, { limit, offset, q });
}

/** Cursor for search pagination: { t: 's', o: offset }. Query `q` is sent on every request. */
function encodeSearchCursor({ offset }) {
  const payload = { t: 's', o: Number(offset) };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeSearchCursor(cursor) {
  if (!cursor || !String(cursor).trim()) return { offset: 0 };
  try {
    const json = Buffer.from(String(cursor).trim(), 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    if (payload.t !== 's') return { invalid: true };
    const offset = Number(payload.o);
    if (offset < 0 || Number.isNaN(offset)) return { invalid: true };
    return { offset };
  } catch {
    return { invalid: true };
  }
}

function pickListThumbnailUrl(row, base) {
  return (
    pickImageUrlForContext({
      featured: row.featured_image,
      variants: row.featured_image_variants,
      siteBase: base,
      context: 'list',
    }) || null
  );
}

function pickDetailFeaturedUrl(post, base) {
  return (
    pickImageUrlForContext({
      featured: post.featured_image,
      variants: post.featured_image_variants,
      siteBase: base,
      context: 'detail',
    }) || null
  );
}

function mapCategory(row) {
  if (!row.category_slug) return null;
  return { name: row.category_name || '', slug: row.category_slug };
}

function mapListRow(row, base) {
  const thumb = pickListThumbnailUrl(row, base);
  const heroPreview = pickDetailFeaturedUrl(row, base) || thumb;
  const pub = row.published_at || row.created_at;
  return {
    id: row.id,
    title: replacePemfHealingAppBrand(row.title),
    slug: row.slug,
    excerpt: replacePemfHealingAppBrand(row.excerpt || ''),
    thumbnail_url: thumb,
    featured_image_url: heroPreview,
    category: mapCategory(row),
    published_at: pub ? new Date(pub).toISOString() : null,
    reading_time_minutes: row.estimated_reading_time ?? null,
  };
}

function absolutizeHtmlAssets(html, base) {
  if (!base || !html) return html || '';
  return String(html).replace(/(\s(?:src|href)\s*=\s*["'])(\/[^"']+)/gi, `$1${base}$2`);
}

async function listBlogsSearch(db, { limit, cursor, q }) {
  const decoded = cursor ? decodeSearchCursor(cursor) : { offset: 0 };
  if (decoded.invalid) {
    const err = new Error('Invalid cursor');
    err.code = 'INVALID_CURSOR';
    throw err;
  }

  const offset = decoded.offset;
  const cached = blogSearchCache.get(q, limit, offset);
  if (cached) return cached;

  const rows = await fetchSearchRows(db, { limit, offset, q });
  const base = siteBase();

  const hasMore = rows.length > limit;
  const slice = hasMore ? rows.slice(0, limit) : rows;
  const blogs = slice.map((r) => mapListRow(r, base));
  const next_cursor = hasMore && slice.length ? encodeSearchCursor({ offset: offset + limit }) : null;

  const payload = {
    blogs,
    limit,
    has_more: hasMore,
    next_cursor,
    q,
  };
  blogSearchCache.set(q, limit, offset, payload);
  return payload;
}

async function listBlogs(db, { limit: limitRaw, cursor, q: qRaw } = {}) {
  const limit = parseLimit(limitRaw);
  const q = normalizeSearchQuery(qRaw);
  if (q) {
    return listBlogsSearch(db, { limit, cursor, q });
  }

  const decoded = cursor ? decodeRandomCursor(cursor) : null;
  if (decoded?.invalid) {
    const err = new Error('Invalid cursor');
    err.code = 'INVALID_CURSOR';
    throw err;
  }

  const seed = decoded ? decoded.seed : randomSeed();
  const offset = decoded ? decoded.offset : 0;

  const base = siteBase();
  const params = {
    seed,
    offset,
    fetchLimit: limit + 1,
  };
  const where = [PUBLIC_WHERE];

  const [rows] = await db.query(
    `
    SELECT ${LIST_SELECT}
    FROM blog_posts p
    LEFT JOIN blog_categories c ON c.id = p.category_id
    WHERE ${where.join(' AND ')}
    ORDER BY RAND(:seed)
    LIMIT :fetchLimit OFFSET :offset
    `,
    params
  );

  const hasMore = rows.length > limit;
  const slice = hasMore ? rows.slice(0, limit) : rows;
  const blogs = slice.map((r) => mapListRow(r, base));
  const next_cursor =
    hasMore && slice.length
      ? encodeRandomCursor({ seed, offset: offset + limit })
      : null;

  return {
    blogs,
    limit,
    has_more: hasMore,
    next_cursor,
    shuffle_seed: seed,
  };
}

function isPubliclyVisible(post) {
  if (!post) return false;
  if (post.status !== 'published') return false;
  if (post.deleted_at) return false;
  if (post.allow_indexing === 0 || post.allow_indexing === false) return false;
  if (post.published_at && new Date(post.published_at).getTime() > Date.now()) return false;
  return true;
}

async function getBlogDetail(db, slug) {
  const clean = String(slug || '').trim();
  if (!clean) return null;

  const post = await blogRepository.getPostBySlug(db, clean, { publishedOnly: true });
  if (!isPubliclyVisible(post)) return null;

  const base = siteBase();
  let category = null;
  if (post.category_id) {
    const [cats] = await db.query(
      `SELECT name, slug FROM blog_categories WHERE id = :id LIMIT 1`,
      { id: post.category_id }
    );
    if (cats[0]) {
      category = { name: cats[0].name, slug: cats[0].slug };
    }
  }

  const featured = pickDetailFeaturedUrl(post, base);
  const rawHtml = post.content_html || '';
  const safeHtml = sanitizePublicHtml(rawHtml);
  const content_html = replacePemfHealingAppBrand(absolutizeHtmlAssets(safeHtml, base));
  const pub = post.published_at || post.created_at;

  return {
    id: post.id,
    title: replacePemfHealingAppBrand(post.title),
    slug: post.slug,
    featured_image_url: featured,
    content_html,
    author: post.author_name || blogAiConfig.defaultAuthor || 'Editorial Team',
    published_at: pub ? new Date(pub).toISOString() : null,
    category,
    reading_time_minutes: post.estimated_reading_time ?? null,
  };
}

module.exports = {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  parseLimit,
  encodeRandomCursor,
  decodeRandomCursor,
  encodeSearchCursor,
  decodeSearchCursor,
  normalizeSearchQuery,
  randomSeed,
  listBlogs,
  getBlogDetail,
  siteBase,
};