'use strict';

const FT_MIN_TOKEN_LEN = 2;
const BOOLEAN_SPECIAL = /[+\-><()~*"@]+/g;

function normalizeSearchQuery(raw) {
  const q = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!q) return '';
  return q.slice(0, 120);
}

function tokenizeQuery(q) {
  return String(q || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(BOOLEAN_SPECIAL, ''))
    .filter((t) => t.length >= FT_MIN_TOKEN_LEN);
}

/**
 * MySQL BOOLEAN MODE prefix query: +token* for each word.
 * Returns null when no usable tokens (caller should use LIKE fallback).
 */
function buildFulltextBooleanQuery(q) {
  const tokens = tokenizeQuery(q);
  if (!tokens.length) return null;
  const unique = [...new Set(tokens)];
  return unique.map((t) => `+${t}*`).join(' ');
}

function hasOnlyShortTokens(q, minLen = 4) {
  const tokens = tokenizeQuery(q);
  if (!tokens.length) return true;
  return tokens.every((t) => t.length < minLen);
}

module.exports = {
  FT_MIN_TOKEN_LEN,
  normalizeSearchQuery,
  tokenizeQuery,
  buildFulltextBooleanQuery,
  hasOnlyShortTokens,
};