'use strict';

/** Idempotent: adds ft_blog_public_search FULLTEXT index if missing. */
require('dotenv').config();
const mysql = require('mysql2/promise');

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
  });
  try {
    const [rows] = await conn.query(
      `SHOW INDEX FROM blog_posts WHERE Key_name = 'ft_blog_public_search'`
    );
    if (rows.length) {
      console.log('ft_blog_public_search already exists.');
      return;
    }
    console.log('Adding FULLTEXT index ft_blog_public_search (may take a minute on large tables)...');
    await conn.query(`
      ALTER TABLE blog_posts
        ADD FULLTEXT INDEX ft_blog_public_search (title, excerpt, meta_description, content_text)
    `);
    console.log('Created ft_blog_public_search.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});