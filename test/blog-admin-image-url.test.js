'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert');
const {
  normalizeBlogUploadPath,
  isWrongHostedBlogImage,
} = require('../utils/blogAdminImageUrl');

describe('blogAdminImageUrl', () => {
  it('normalizes local full URL to upload path', () => {
    assert.equal(
      normalizeBlogUploadPath('http://192.168.31.66:3000/uploads/blog/a.jpg'),
      '/uploads/blog/a.jpg'
    );
  });

  it('flags non-production hosts', () => {
    assert.equal(isWrongHostedBlogImage('http://192.168.31.66:3000/uploads/blog/a.jpg'), true);
    assert.equal(isWrongHostedBlogImage('https://anannturjaa.com/uploads/blog/a.jpg'), false);
  });
});