import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { topics, helpPage } from '../scripts/help.mjs';
import { sitemap } from '../scripts/seo.mjs';

const origin = 'https://example.org';

test('all help pages have content, navigation and canonical sitemap entries', async () => {
  const xml = sitemap(origin);
  for (const slug of Object.keys(topics)) {
    const content = await readFile(new URL(`../src/help/${slug}.html`, import.meta.url), 'utf8');
    const html = helpPage(slug, origin, content);
    assert.match(content, /<h2>/);
    assert.ok(xml.includes(`<loc>${origin}/${slug}</loc>`));
    assert.ok(html.includes(`rel="canonical" href="${origin}/${slug}"`));
    assert.ok(html.includes(`href="/${slug}" aria-current="page"`));
    for (const key of Object.keys(topics)) {
      assert.ok(html.includes(`href="/${key}"`));
    }
  }
});
