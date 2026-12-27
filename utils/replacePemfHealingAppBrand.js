'use strict';

const REPLACEMENT = 'PEMF Therapy App';
const REPLACEMENT_PLURAL = 'PEMF Therapy Apps';

/**
 * Product name only: "PEMF Healing App" (and spacing/case variants) → PEMF Therapy App.
 * Does not change general phrases like "PEMF healing" or "PEMF Healing Support".
 */
function replacePemfHealingAppBrand(text) {
  if (text == null || text === '') return text;
  let s = String(text);
  const rules = [
    [/PEMF\s*Healing\s*Apps/gi, REPLACEMENT_PLURAL],
    [/PEMF\s*Healing\s*App/gi, REPLACEMENT],
    [/PeMF\s*Healing\s*Apps/gi, REPLACEMENT_PLURAL],
    [/PeMF\s*Healing\s*App/gi, REPLACEMENT],
    [/PEMF\s*HealingApp/gi, REPLACEMENT],
    [/PeMF\s*HealingApp/gi, REPLACEMENT],
  ];
  for (const [re, rep] of rules) {
    s = s.replace(re, rep);
  }
  return s;
}

const PUBLIC_BLOG_TEXT_FIELDS = [
  'title',
  'subtitle',
  'excerpt',
  'content_html',
  'content_text',
  'meta_title',
  'meta_description',
  'meta_keywords',
  'meta_abstract',
  'og_title',
  'og_description',
  'twitter_title',
  'twitter_description',
];

function applyBrandToBlogRecord(record) {
  if (!record || typeof record !== 'object') return record;
  const out = { ...record };
  for (const key of PUBLIC_BLOG_TEXT_FIELDS) {
    if (typeof out[key] === 'string' && out[key]) {
      out[key] = replacePemfHealingAppBrand(out[key]);
    }
  }
  return out;
}

module.exports = {
  replacePemfHealingAppBrand,
  applyBrandToBlogRecord,
  PUBLIC_BLOG_TEXT_FIELDS,
  REPLACEMENT,
  REPLACEMENT_PLURAL,
};