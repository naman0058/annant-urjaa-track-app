'use strict';

/**
 * Replace "PEMF Healing App" (name variants) with "PEMF Therapy App" in all blog_posts text fields.
 * Run: node scripts/rebrand-pemf-healing-app-in-blogs.js
 * Dry run: node scripts/rebrand-pemf-healing-app-in-blogs.js --dry-run
 */
require('dotenv').config();
const MySQL = require('mysql2/promise');
const { replacePemfHealingAppBrand } = require('../utils/replacePemfHealingAppBrand');
const blogPublicCache = require('../services/blogPublicCache');

const TEXT_COLUMNS = [
  'title',
  'subtitle',
  'excerpt',
  'content_html',
  'content_text',
  'meta_title',
  'meta_description',
  'meta_keywords',
  'meta_abstract',
  'og_title',
  'og_description',
  'twitter_title',
  'twitter_description',
];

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
    const like = '%PEMF%Healing%App%';
    const [rows] = await pool.query(
      `
      SELECT id, slug, ${TEXT_COLUMNS.join(', ')}
      FROM blog_posts
      WHERE deleted_at IS NULL
        AND (
          title LIKE :like OR excerpt LIKE :like OR content_html LIKE :like
          OR meta_title LIKE :like OR meta_description LIKE :like
          OR og_title LIKE :like OR og_description LIKE :like
          OR subtitle LIKE :like OR content_text LIKE :like
          OR twitter_title LIKE :like OR twitter_description LIKE :like
          OR meta_keywords LIKE :like OR meta_abstract LIKE :like
        )
      `,
      { like }
    );

    let updated = 0;
    let fieldsTouched = 0;

    for (const row of rows) {
      const patch = {};
      let changed = false;
      for (const col of TEXT_COLUMNS) {
        if (row[col] == null || row[col] === '') continue;
        const next = replacePemfHealingAppBrand(row[col]);
        if (next !== row[col]) {
          patch[col] = next;
          fieldsTouched += 1;
          changed = true;
        }
      }
      if (!changed) continue;
      updated += 1;
      console.log(`${dryRun ? '[dry-run] ' : ''}id=${row.id} slug=${row.slug}`);
      if (dryRun) continue;

      const sets = Object.keys(patch)
        .map((c) => `${c} = :${c}`)
        .join(', ');
      await pool.query(`UPDATE blog_posts SET ${sets} WHERE id = :id`, { id: row.id, ...patch });
    }

    if (!dryRun) blogPublicCache.bustAll();
    console.log(
      `Done. Posts ${dryRun ? 'would update' : 'updated'}: ${updated}, fields: ${fieldsTouched}, scanned: ${rows.length}`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});