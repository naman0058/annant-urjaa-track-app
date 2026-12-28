'use strict';

const crypto = require('crypto');
const express = require('express');
const { listBlogs, getBlogDetail } = require('../../services/blogMobileApiService');

const router = express.Router();

function weakEtagFromBody(body) {
  const hash = crypto.createHash('sha1').update(JSON.stringify(body)).digest('hex');
  return `W/"${hash}"`;
}

router.get('/blogs', async (req, res) => {
  try {
    const { limit, cursor, q } = req.query;
    const payload = await listBlogs(req.db, { limit, cursor, q });
    const searchQ = String(q || '').trim();
    if (searchQ) {
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=90');
    } else {
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    }
    return res.json(payload);
  } catch (err) {
    if (err.code === 'INVALID_CURSOR') {
      return res.status(400).json({ error: 'Invalid cursor' });
    }
    console.error('GET /api/blogs', err.message);
    return res.status(500).json({ error: 'Failed to load blogs' });
  }
});

router.get('/blogs/:slug', async (req, res) => {
  try {
    const post = await getBlogDetail(req.db, req.params.slug);
    if (!post) {
      return res.status(404).json({ error: 'Not found' });
    }
    const body = { blog: post };
    const etag = weakEtagFromBody(body);
    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.set('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
    return res.json(body);
  } catch (err) {
    console.error('GET /api/blogs/:slug', err.message);
    return res.status(500).json({ error: 'Failed to load blog' });
  }
});

module.exports = router;