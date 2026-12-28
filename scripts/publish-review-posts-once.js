'use strict';

require('dotenv').config();
const MySQL = require('mysql2/promise');
const blogRepository = require('../services/blogRepository');
const {
  replacePemfHealingAppBrand,
  PUBLIC_BLOG_TEXT_FIELDS,
} = require('../utils/replacePemfHealingAppBrand');
const blogPublicCache = require('../services/blogPublicCache');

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
    const cols = ['id', 'slug', ...PUBLIC_BLOG_TEXT_FIELDS];
    const [rows] = await pool.query(
      `SELECT ${cols.join(', ')} FROM blog_posts WHERE status = 'review' AND deleted_at IS NULL ORDER BY id`
    );
    let rebranded = 0;
    let fieldsTouched = 0;
    let published = 0;

    for (const row of rows) {
      const patch = {};
      for (const col of PUBLIC_BLOG_TEXT_FIELDS) {
        if (row[col] == null || row[col] === '') continue;
        const next = replacePemfHealingAppBrand(row[col]);
        if (next !== row[col]) {
          patch[col] = next;
          fieldsTouched += 1;
        }
      }
      if (Object.keys(patch).length) {
        rebranded += 1;
        const sets = Object.keys(patch)
          .map((c) => `${c} = :${c}`)
          .join(', ');
        await pool.query(`UPDATE blog_posts SET ${sets} WHERE id = :id`, { id: row.id, ...patch });
      }
      if (await blogRepository.publishPost(pool, row.id)) published += 1;
    }
    try {
      require('../services/blogPublicService').bustPublicCache();
    } catch {
      /* optional */
    }
    blogPublicCache.bustAll();
    console.log(
      `Review posts: ${rows.length}, rebranded: ${rebranded} (fields ${fieldsTouched}), published: ${published}`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});