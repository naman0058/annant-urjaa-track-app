'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert');
const { replacePemfHealingAppBrand } = require('./replacePemfHealingAppBrand');

describe('replacePemfHealingAppBrand', () => {
  it('replaces app product name variants', () => {
    assert.equal(replacePemfHealingAppBrand('the PEMF Healing app'), 'the PEMF Therapy App');
    assert.equal(replacePemfHealingAppBrand('PeMF Healing App'), 'PEMF Therapy App');
    assert.equal(replacePemfHealingAppBrand('PEMF HealingApp addon'), 'PEMF Therapy App addon');
  });

  it('leaves general PEMF healing phrases', () => {
    const s = 'A Valentine Journey with PEMF Healing';
    assert.equal(replacePemfHealingAppBrand(s), s);
  });
});