'use strict';

const TTL_MS = parseInt(process.env.BLOG_SEARCH_CACHE_MS || '45000', 10);
const MAX_ENTRIES = parseInt(process.env.BLOG_SEARCH_CACHE_MAX || '800', 10);

/** Only cache early pages — heavy offset scans stay uncached. */
const MAX_CACHED_OFFSET = parseInt(process.env.BLOG_SEARCH_CACHE_MAX_OFFSET || '120', 10);

const store = new Map();
const order = [];

function cacheKey(q, limit, offset) {
  return `${q}\0${limit}\0${offset}`;
}

function touch(key) {
  const i = order.indexOf(key);
  if (i >= 0) order.splice(i, 1);
  order.push(key);
  while (order.length > MAX_ENTRIES) {
    const drop = order.shift();
    if (drop) store.delete(drop);
  }
}

function get(q, limit, offset) {
  const normQ = String(q || '').trim().toLowerCase();
  if (!normQ || offset > MAX_CACHED_OFFSET) return null;
  const key = cacheKey(normQ, limit, offset);
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    store.delete(key);
    const idx = order.indexOf(key);
    if (idx >= 0) order.splice(idx, 1);
    return null;
  }
  touch(key);
  return entry.value;
}

function set(q, limit, offset, value) {
  const normQ = String(q || '').trim().toLowerCase();
  if (!normQ || offset > MAX_CACHED_OFFSET || !value) return;
  const key = cacheKey(normQ, limit, offset);
  store.set(key, { value, expires: Date.now() + TTL_MS });
  touch(key);
}

function bustAll() {
  store.clear();
  order.length = 0;
}

module.exports = { get, set, bustAll, TTL_MS, MAX_ENTRIES };