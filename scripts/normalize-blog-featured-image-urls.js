'use strict';

/**
 * Rewrite featured_image to relative /uploads/blog/... (strip local or full URLs).
 * Run: node scripts/normalize-blog-featured-image-urls.js
 * Dry run: node scripts/normalize-blog-featured-image-urls.js --dry-run
 */
require('dotenv').config();
const MySQL = require('mysql2/promise');
const { normalizeBlogUploadPath } = require('../utils/blogAdminImageUrl');

const dryRun = process.argv.includes('--dry-run');

async function main() {
  const pool = MySQL.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME || 'itorus',
    waitForConnections: true,
    connectionLimit: 2,
    namedPlaceholders: true,
  });

  try {
    const [rows] = await pool.query(
      `SELECT id, slug, featured_image FROM blog_posts WHERE deleted_at IS NULL AND featured_image IS NOT NULL AND TRIM(featured_image) <> ''`
    );
    let updated = 0;
    for (const row of rows) {
      const next = normalizeBlogUploadPath(row.featured_image);
      if (!next || next === row.featured_image) continue;
      if (!next.startsWith('/uploads/blog/')) continue;
      updated += 1;
      console.log(`${dryRun ? '[dry-run] ' : ''}id=${row.id} ${row.slug}`);
      console.log(`  ${row.featured_image} -> ${next}`);
      if (!dryRun) {
        await pool.query(`UPDATE blog_posts SET featured_image = :path WHERE id = :id`, {
          id: row.id,
          path: next,
        });
      }
    }
    console.log(`Done. ${dryRun ? 'Would update' : 'Updated'}: ${updated} / ${rows.length}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});