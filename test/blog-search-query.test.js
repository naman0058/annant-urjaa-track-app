'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert');
const {
  normalizeSearchQuery,
  buildFulltextBooleanQuery,
  hasOnlyShortTokens,
} = require('../utils/blogSearchQuery');

describe('blogSearchQuery', () => {
  it('normalizes whitespace and length', () => {
    assert.equal(normalizeSearchQuery('  pemf   therapy  '), 'pemf therapy');
    assert.equal(normalizeSearchQuery('x'.repeat(200)).length, 120);
  });

  it('builds boolean prefix query', () => {
    assert.equal(buildFulltextBooleanQuery('pemf healing'), '+pemf* +healing*');
    assert.equal(buildFulltextBooleanQuery('a'), null);
  });

  it('detects short-token queries for LIKE fallback', () => {
    assert.equal(hasOnlyShortTokens('pe', 4), true);
    assert.equal(hasOnlyShortTokens('pemf therapy', 4), false);
  });
});