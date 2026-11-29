'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert');
const { pickImageUrlForContext } = require('../utils/blogImageView');

describe('pickImageUrlForContext', () => {
  const variants = JSON.stringify({
    w400: '/uploads/blog/x-400.jpg',
    w800: '/uploads/blog/x-800.jpg',
    w1200: '/uploads/blog/x-1200.jpg',
    original: '/uploads/blog/x.jpg',
  });

  it('prefers 400w for list', () => {
    const url = pickImageUrlForContext({
      featured: '/uploads/blog/x.jpg',
      variants,
      siteBase: 'https://example.com',
      context: 'list',
    });
    assert.ok(url.includes('x-400.jpg'));
  });

  it('prefers 800w for detail', () => {
    const url = pickImageUrlForContext({
      featured: '/uploads/blog/x.jpg',
      variants,
      siteBase: 'https://example.com',
      context: 'detail',
    });
    assert.ok(url.includes('x-800.jpg'));
  });
});