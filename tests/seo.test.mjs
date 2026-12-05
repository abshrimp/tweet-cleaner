import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readFile
} from 'node:fs/promises';
import {
  landingPage,
  sitemap,
  locales,
  assets
} from '../scripts/seo.mjs';
const origin = 'https://tweet-cleaner.pages.dev';
const template = await readFile(new URL('../src/landing.html', import.meta.url), 'utf8');
const translations = Object.fromEntries((await readFile(new URL('../src/translations.tsv', import
  .meta.url), 'utf8')).trimEnd().split('\n').map(l => {
  const [k, ...v] = l.split('\t');
  return [k, v]
}));
test(
  'language-specific pages have reciprocal links, self canonical, static localized titles and metadata',
  () => {
    for (const [k, l] of Object.entries(locales)) {
      const h = landingPage(template, k, origin, translations);
      assert.ok(h.includes(`<html lang="${l.lang}">`));
      assert.ok(h.includes(`<title>${l.title.replaceAll('&','&amp;')}</title>`));
      assert.equal((h.match(/rel="canonical"/g) || []).length, 1);
      assert.ok(h.includes(`rel="canonical" href="${origin+l.path}"`));
      for (const a of Object.values(locales)) assert.ok(h.includes(
        `hreflang="${a.lang}" href="${origin+a.path}"`));
      assert.ok(h.includes(`property="og:image" content="${origin}/img/ogp.png"`));
      assert.ok(h.includes('name="twitter:card" content="summary_large_image"'));
      assert.ok(h.includes('/apple-touch-icon-180x180.png'));
      assert.ok(h.includes('application/ld+json'));
      assert.ok(h.includes('href="/bookmarklet.txt"'));
      assert.ok(h.includes('@@CODE@@'));
    }
  });
test('sitemap includes all language versions and legal pages', () => {
  const xml = sitemap(origin);
  for (const l of Object.values(locales)) assert.ok(xml.includes(
  `<loc>${origin+l.path}</loc>`));
  assert.ok(xml.includes('<xhtml:link rel="alternate" hreflang="x-default"'));
  assert.ok(xml.includes(`<loc>${origin}/privacy</loc>`));
  assert.equal(Object.keys(assets).length, 5);
  for (const sha of Object.values(assets)) assert.match(sha, /^[a-f0-9]{40}$/);
});
