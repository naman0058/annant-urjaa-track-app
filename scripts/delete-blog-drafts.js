'use strict';

/**
 * Permanently delete all blog posts in draft status (not in trash).
 * Run: node scripts/delete-blog-drafts.js
 * Dry run: node scripts/delete-blog-drafts.js --dry-run
 */
require('dotenv').config();
const MySQL = require('mysql2/promise');
const blogPublicCache = require('../services/blogPublicCache');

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
      `SELECT id, title, slug FROM blog_posts WHERE status = 'draft' AND deleted_at IS NULL ORDER BY id`
    );
    console.log(`Draft posts found: ${rows.length}`);
    for (const row of rows) {
      console.log(`  id=${row.id} ${row.slug}`);
    }
    if (!rows.length) return;

    if (dryRun) {
      console.log('Dry run — no rows deleted.');
      return;
    }

    const [result] = await pool.query(
      `DELETE FROM blog_posts WHERE status = 'draft' AND deleted_at IS NULL`
    );
    try {
      require('../services/blogPublicService').bustPublicCache();
    } catch {
      /* optional */
    }
    blogPublicCache.bustAll();
    try {
      require('../services/blogSearchCache').bustAll();
    } catch {
      /* optional */
    }
    console.log(`Deleted: ${result.affectedRows}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});