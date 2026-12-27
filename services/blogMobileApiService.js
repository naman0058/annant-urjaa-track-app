'use strict';

const crypto = require('crypto');
const { blogAiConfig } = require('../config/blogAiConfig');
const blogRepository = require('./blogRepository');
const { buildResponsiveImage, pickImageUrlForContext } = require('../utils/blogImageView');
const { sanitizePublicHtml } = require('../utils/sanitizePublicHtml');
const { replacePemfHealingAppBrand } = require('../utils/replacePemfHealingAppBrand');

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

async function listBlogs(db, { limit: limitRaw, cursor } = {}) {
  const limit = parseLimit(limitRaw);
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
  randomSeed,
  listBlogs,
  getBlogDetail,
  siteBase,
};