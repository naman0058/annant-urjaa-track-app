'use strict';

const { blogAiConfig } = require('../config/blogAiConfig');

function isLocalOnlyUrl(url) {
  if (!url || !String(url).trim()) return true;
  return /localhost|127\.0\.0\.1|192\.168\.\d+/i.test(String(url));
}

/** Canonical public site origin for admin previews and upload URLs (no trailing slash). */
function getAdminSiteBaseUrl() {
  const site = process.env.SITE_BASE_URL;
  if (site && String(site).trim() && !isLocalOnlyUrl(site)) {
    return String(site).replace(/\/$/, '');
  }
  if (site && String(site).trim()) {
    return String(site).replace(/\/$/, '');
  }
  const pub = process.env.PUBLIC_BASE_URL;
  if (pub && String(pub).trim() && !isLocalOnlyUrl(pub)) {
    return String(pub).replace(/\/$/, '');
  }
  const fromAi = blogAiConfig.siteBaseUrl;
  if (fromAi && String(fromAi).trim() && !isLocalOnlyUrl(fromAi)) {
    return String(fromAi).replace(/\/$/, '');
  }
  return 'https://anannturjaa.com';
}

module.exports = { getAdminSiteBaseUrl };