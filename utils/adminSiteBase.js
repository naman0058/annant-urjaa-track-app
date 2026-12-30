'use strict';

const { blogAiConfig } = require('../config/blogAiConfig');

/** Canonical public site origin for admin previews and upload URLs (no trailing slash). */
function getAdminSiteBaseUrl() {
  const raw =
    process.env.SITE_BASE_URL ||
    process.env.PUBLIC_BASE_URL ||
    blogAiConfig.siteBaseUrl ||
    'https://anannturjaa.com';
  return String(raw).replace(/\/$/, '');
}

module.exports = { getAdminSiteBaseUrl };