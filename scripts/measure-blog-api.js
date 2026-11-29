'use strict';

/**
 * Measures blog mobile API latency and payload size.
 * Usage: node scripts/measure-blog-api.js [baseUrl]
 */
require('dotenv').config();

const base = (process.argv[2] || process.env.SITE_BASE_URL || 'https://anannturjaa.com').replace(
  /\/$/,
  ''
);

async function timedFetch(path, headers = {}) {
  const url = `${base}${path}`;
  const start = performance.now();
  const res = await fetch(url, { headers: { Accept: 'application/json', ...headers } });
  const buf = await res.arrayBuffer();
  const ms = performance.now() - start;
  const body = Buffer.from(buf);
  let json = null;
  try {
    json = JSON.parse(body.toString('utf8'));
  } catch {
    json = null;
  }
  return {
    status: res.status,
    ms: Math.round(ms * 10) / 10,
    bytes: body.length,
    etag: res.headers.get('etag'),
    json,
  };
}

async function main() {
  const list1 = await timedFetch('/api/blogs?limit=10');
  const cursor = list1.json?.next_cursor;
  let list2 = null;
  if (cursor) {
    list2 = await timedFetch(`/api/blogs?limit=10&cursor=${encodeURIComponent(cursor)}`);
  }

  const slug = list1.json?.blogs?.[0]?.slug;
  let detail = null;
  let detail304 = null;
  if (slug) {
    detail = await timedFetch(`/api/blogs/${encodeURIComponent(slug)}`);
    if (detail.etag) {
      detail304 = await timedFetch(`/api/blogs/${encodeURIComponent(slug)}`, {
        'If-None-Match': detail.etag,
      });
    }
  }

  const hasContentInList = list1.json?.blogs?.some((b) => b.content_html != null);

  console.log(
    JSON.stringify(
      {
        base,
        list_first_page: {
          status: list1.status,
          ms: list1.ms,
          bytes: list1.bytes,
          posts: list1.json?.blogs?.length ?? 0,
          list_includes_content_html: hasContentInList,
        },
        list_page_2: list2
          ? { status: list2.status, ms: list2.ms, bytes: list2.bytes }
          : null,
        detail: detail
          ? {
              slug,
              status: detail.status,
              ms: detail.ms,
              bytes: detail.bytes,
              content_html_length: detail.json?.blog?.content_html?.length ?? 0,
              etag: detail.etag,
            }
          : null,
        detail_conditional: detail304
          ? { status: detail304.status, ms: detail304.ms, bytes: detail304.bytes }
          : null,
      },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});