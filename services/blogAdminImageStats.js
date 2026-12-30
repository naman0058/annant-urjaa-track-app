'use strict';

const {
  resolveFeaturedImageForAdmin,
} = require('../utils/blogAdminImageUrl');
const { getAdminSiteBaseUrl } = require('../utils/adminSiteBase');

async function getBlogFeaturedImageStats(db) {
  const [rows] = await db.query(
    `
    SELECT id, featured_image
    FROM blog_posts
    WHERE deleted_at IS NULL
    `
  );

  let missing = 0;
  let wrongUrl = 0;
  let fileMissing = 0;
  let ok = 0;

  const siteBase = getAdminSiteBaseUrl();
  for (const row of rows) {
    const { pending } = resolveFeaturedImageForAdmin(row.featured_image, siteBase);
    if (!pending) {
      ok += 1;
    } else if (pending === 'missing') {
      missing += 1;
    } else if (pending === 'wrong_url') {
      wrongUrl += 1;
    } else if (pending === 'file_missing') {
      fileMissing += 1;
    }
  }

  const total = rows.length;
  const pending = missing + wrongUrl + fileMissing;

  return {
    total,
    ok,
    missing,
    wrong_url: wrongUrl,
    file_missing: fileMissing,
    pending,
  };
}

async function getPendingFeaturedImagePostIds(db) {
  const [rows] = await db.query(
    `SELECT id, featured_image FROM blog_posts WHERE deleted_at IS NULL ORDER BY id`
  );
  const siteBase = getAdminSiteBaseUrl();
  const ids = [];
  for (const row of rows) {
    const { pending } = resolveFeaturedImageForAdmin(row.featured_image, siteBase);
    if (pending) ids.push(row.id);
  }
  return ids;
}

module.exports = { getBlogFeaturedImageStats, getPendingFeaturedImagePostIds };