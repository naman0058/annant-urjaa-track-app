'use strict';

const fs = require('fs');
const path = require('path');
const { absoluteUploadUrl } = require('./blogImageView');

const PUBLIC_ROOT = path.join(__dirname, '..', 'public');

/**
 * Stored value → public path under /uploads/blog/… (strips old local/full URLs).
 */
function normalizeBlogUploadPath(stored) {
  if (stored == null || stored === '') return '';
  let s = String(stored).trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      if (u.pathname && u.pathname.includes('/uploads/blog')) {
        return u.pathname.startsWith('/') ? u.pathname : `/${u.pathname}`;
      }
      return s;
    } catch {
      return '';
    }
  }
  return s.startsWith('/') ? s : `/${s.replace(/^\/+/, '')}`;
}

function isWrongHostedBlogImage(stored) {
  if (!stored) return false;
  const s = String(stored).trim();
  if (!s) return false;
  if (/^https?:\/\//i.test(s)) {
    return !/anannturjaa\.com/i.test(s);
  }
  return false;
}

function adminBlogImageSrc(stored, siteBase) {
  return resolveFeaturedImageForAdmin(stored, siteBase).src;
}

function resolveFeaturedImageForAdmin(stored, siteBase) {
  const rel = normalizeBlogUploadPath(stored);
  if (!rel) {
    return { src: '', pending: 'missing' };
  }
  if (isWrongHostedBlogImage(stored)) {
    return { src: '', pending: 'wrong_url' };
  }
  if (!rel.startsWith('/uploads/blog/')) {
    return { src: '', pending: 'wrong_url' };
  }
  const abs = path.join(PUBLIC_ROOT, rel.replace(/^\//, ''));
  if (!fs.existsSync(abs)) {
    return { src: '', pending: 'file_missing' };
  }
  const base = String(siteBase || '').replace(/\/$/, '');
  const src = absoluteUploadUrl(base, rel);
  return { src, pending: '' };
}

module.exports = {
  normalizeBlogUploadPath,
  isWrongHostedBlogImage,
  adminBlogImageSrc,
  resolveFeaturedImageForAdmin,
};