import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { configureAds } from '../scripts/ads.mjs';
import { landingPage, locales } from '../scripts/seo.mjs';

const origin = 'https://tweet-cleaner.pages.dev';
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const adTags = /pagead2\.googlesyndication\.com|adsbygoogle|data-ad-client|data-ad-slot/;
const analytics = /googletagmanager\.com\/gtag\/js/;

test('all public HTML templates omit ad requests and slots when disabled', async () => {
  for (const [path, slots] of [['landing.html', 2], ['privacy.html', 1], ['terms.html', 0]]) {
    const source = await read('src/' + path);
    const on = configureAds(source, true);
    const off = configureAds(source, false);
    assert.match(on, adTags);
    assert.equal((on.match(/data-ad-slot=/g) || []).length, slots);
    assert.doesNotMatch(off, adTags);
    assert.doesNotMatch(off, /<aside class="ad"/);
    assert.match(on, analytics);
    assert.match(off, analytics);
    assert.doesNotMatch(on + off, /<!-- ADS:/);
    if (path === 'landing.html') {
      for (const lang of Object.keys(locales)) {
        const localized = landingPage(off, lang, origin, {});
        assert.doesNotMatch(localized, adTags);
        assert.match(localized, analytics);
      }
    }
  }
});
