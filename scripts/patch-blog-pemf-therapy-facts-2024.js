'use strict';

/**
 * One-off: complete sections 11–12 for slug blog-pemf-therapy-facts-2024
 * Run: node scripts/patch-blog-pemf-therapy-facts-2024.js
 */
require('dotenv').config();
const MySQL = require('mysql2/promise');
const blogRepository = require('../services/blogRepository');
const blogPublicCache = require('../services/blogPublicCache');

const SLUG = 'blog-pemf-therapy-facts-2024';

const SECTION_11_12 = `<h2>11. Cellular Recharging</h2><p>This therapy enhances cellular function by improving ion exchange across the cell membrane, supporting mitochondrial energy production, and helping cells recover the charge they need for repair, resilience, and everyday performance. Regular PEMF sessions are often described as “recharging” tired cells—complementing sleep, nutrition, hydration, and movement rather than replacing physician-directed care.</p><h2>12. Broader Acceptance and Research Momentum</h2><p>Heading into 2024, PEMF therapy continues to gain visibility among clinicians, wellness coaches, and informed consumers seeking non-invasive, evidence-informed tools. Expanding clinical literature, clearer device safety standards, and wider access through home systems and guided apps are helping PEMF move from niche circles into mainstream integrative health—making it easier for individuals to explore structured PEMF as part of a balanced, personalized wellness plan.</p>`;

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
    const post = await blogRepository.getPostBySlug(pool, SLUG, { publishedOnly: false });
    if (!post) {
      console.error('Post not found:', SLUG);
      process.exit(1);
    }

    let html = String(post.content_html || '').trim();
  if (html.includes('<h2>12.')) {
      console.log('Post already has section 12; no change.');
      return;
    }
    const marker = '<h2>11. Cellular Recharging</h2>';
    const idx = html.indexOf(marker);
    if (idx === -1) {
      console.error('Section 11 heading not found; aborting.');
      process.exit(1);
    }
    html = html.slice(0, idx) + SECTION_11_12;

    await blogRepository.updatePost(pool, post.id, { content_html: html });
    blogPublicCache.bustAll();

    console.log('Updated post id=%s slug=%s', post.id, SLUG);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});