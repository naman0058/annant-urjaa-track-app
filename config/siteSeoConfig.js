'use strict';

const siteSeoConfig = Object.freeze({
  siteName: process.env.SITE_NAME || 'Anannt Urjaa',
  siteLocale: process.env.SITE_LOCALE || 'en-IN',
  organizationName: process.env.ORGANIZATION_NAME || process.env.SITE_NAME || 'Anannt Urjaa',
  logoUrl: process.env.SITE_LOGO_URL || '/images/footer_logo1.svg',
  twitterSite: process.env.TWITTER_SITE || '',
  defaultDescription:
    process.env.SITE_DEFAULT_DESCRIPTION ||
    'PEMF therapy, wellness programs, and recovery insights from Anannt Urjaa.',
  /** Public blog section label (nav, hero, breadcrumbs, SEO). */
  blogJournalName: 'The PEMF Journal',
  androidAppStoreUrl:
    process.env.ANDROID_APP_STORE_URL ||
    'https://play.google.com/store/apps/details?id=com.anannt.urjaa&hl=en_IN',
});

module.exports = { siteSeoConfig };