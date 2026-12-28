import { topics, helpPage } from "./help.mjs";
import {
  readFile,
  writeFile,
  mkdir,
  rm
} from 'node:fs/promises';
import {
  createHash
} from 'node:crypto';
import { Script } from 'node:vm';
import {
  buildConfig
} from './build-config.mjs';
import { configureAds } from './ads.mjs';
import {
  zipFiles
} from './zip.mjs';
import {
  encodeImage,
  decodeImage
} from './image-codec.mjs';
import {
  makeImageBookmarklet
} from './image-loader.mjs';
import {
  copyAssets,
  landingPage,
  locales,
  iconTags,
  sitemap
} from './seo.mjs';
const base = new URL('../', import.meta.url),
  read = p => readFile(new URL(p, base), 'utf8'),
  write = (p, v) => writeFile(new URL(p, base), v);
if (JSON.parse(await read('package.json')).version !== '3.0.0') throw Error(
'Version must be 3.0.0');
let legacyShortcut = '';
try {
  legacyShortcut = (await read('shortcut-url.txt')).trim();
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
const {
  origin,
  shortcutUrl,
  adsEnabled,
  payloadImageUrl
} = buildConfig(process.env, JSON.parse(await read('site.json')), legacyShortcut);
for (const dir of ['bookmarklet', 'extension', 'legacy-redirect']) await mkdir(new URL(dir + '/',
  base), {
  recursive: true
});
// The injected modules use named imports; support both single-line and multiline declarations.
const core = (await Promise.all(['src/core.mjs', 'src/cache.mjs', 'src/static.mjs', 'src/fx.mjs']
    .map(read))).join('\n').replace(/^import\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];\s*/gm, '')
  .replace(/^export /gm, '').replaceAll('@@SITE_ORIGIN@@', origin);
const ui = await read('src/ui.js');
const translations = Object.fromEntries((await read('src/translations.tsv')).trimEnd().split('\n')
  .map(line => {
    const [key, ...vals] = line.split('\t');
    if (vals.length !== 3) throw Error('Invalid translations: ' + key);
    return [key, vals];
  }));
const i18n = (await read('src/i18n.js')).replace('__TRANSLATIONS__', () => JSON.stringify(
  translations));
const inject =
  `(async()=>{\n${core}\n${i18n}\nif(location.origin!=='https://x.com'){alert(makeI18n(document.documentElement,'tweet-cleaner-ui-language').tr('X（x.com）を開いてから実行してください。'));return;}\nlet REGISTRY={schema:3,operations:{}},REGISTRY_RECORD=null;\n${ui}\n})();`;
// Reject invalid classic-script payloads before publishing.
new Script(inject, { filename: 'cleanup.js' });
await write('extension/cleanup.js', inject);
// Lossless source image and hash-pinned bookmarklet loader.
await mkdir(new URL('artifacts/', base), {
  recursive: true
});
const sourceBytes = Buffer.from(inject, 'utf8'),
  sourceImage = encodeImage(sourceBytes);
if (!decodeImage(sourceImage).equals(sourceBytes)) throw Error('Image archive round-trip failed');
await write('artifacts/cleanup.png', sourceImage);
await write('bookmarklet/cleanup.png', sourceImage);
await write('bookmarklet/payload.json', JSON.stringify({
  version: '3.0.0',
  format: 'TCIM/1',
  url: payloadImageUrl,
  sha256: createHash('sha256').update(sourceImage).digest('hex'),
  sourceSha256: createHash('sha256').update(sourceBytes).digest('hex'),
  bytes: sourceImage.length
}, null, 2) + '\n');
const imageCode = makeImageBookmarklet(payloadImageUrl, createHash('sha256').update(sourceBytes)
  .digest('hex'), origin);
await write('bookmarklet/bookmarklet-image.txt', imageCode + '\n');
console.log('Source image:', sourceBytes.length, '->', sourceImage.length,
  'bytes; image bookmarklet:', imageCode.length, 'characters');
await write('extension/manifest.json', JSON.stringify({
  manifest_version: 3,
  name: 'ツイ消しツール',
  version: '3.0.0',
  description: 'Review your own posts locally.',
  permissions: ['activeTab', 'scripting'],
  background: {
    service_worker: 'background.js'
  },
  action: {
    default_title: 'ツイ消しツール'
  }
}, null, 2) + '\n');
await write('extension/background.js',
  `chrome.action.onClicked.addListener(async tab=>{try{if(tab.id&&new URL(tab.url).origin==='https://x.com')await chrome.scripting.executeScript({target:{tabId:tab.id},files:['cleanup.js']});}catch{if(tab.id)await chrome.action.setBadgeText({tabId:tab.id,text:'!'});}});\n`
  );
const code = imageCode;
await write('bookmarklet/bookmarklet.txt', code + '\n');
const esc = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const template = configureAds(await read('src/landing.html'), adsEnabled);
for (const [lang, locale, auto] of [
    ['ja', {
      path: '/'
    }, true], ...Object.entries(locales)
  ]) {
  const dir = 'bookmarklet' + locale.path;
  await mkdir(new URL(dir, base), {
    recursive: true
  });
  const html = landingPage(template, lang, origin, translations, {
    auto
  }).replace('__I18N_SOURCE__', () => i18n).replaceAll('@@CODE@@', esc(code)).replaceAll(
    '@@SHORTCUT@@', () => esc(shortcutUrl ?? '#')).replaceAll('@@SHORTCUT_AVAILABLE@@',
    shortcutUrl ? 'true' : 'false');
  await write(dir + 'index.html', html);
}
await write('bookmarklet/PRIVACY.md', await read('PRIVACY.md'));
await write('bookmarklet/privacy.html', configureAds(await read('src/privacy.html'), adsEnabled));
await write('bookmarklet/terms.html', configureAds(await read('src/terms.html'), adsEnabled));
await write('bookmarklet/shortcut.js', inject + '\ncompletion(true);\n');
console.log('Built:', code.length, 'characters');

for (const p of ['fx-bridge.html', 'fx-bridge.js']) await write('bookmarklet/' + p, (
  await read('src/' + p)).replace('__I18N_SOURCE__', () => i18n));

// Remove a stale ads.txt when rebuilding into an existing output directory.
if (adsEnabled) {
  await write('bookmarklet/ads.txt', await read('src/ads.txt'));
} else {
  await rm(new URL('bookmarklet/ads.txt', base), { force: true });
}

// The deployment and generated bookmarklets use the same fixed, trusted bridge origin.
for (const [file, path] of [
    ['privacy.html', '/privacy'],
    ['terms.html', '/terms']
  ]) {
  const canonical = origin + path;
  const html = (await read('bookmarklet/' + file)).replace('</head>',
    `<link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}">${iconTags(origin)}</head>`
    );
  await write('bookmarklet/' + file, html);
}
await write('bookmarklet/_headers',
  '/fx-bridge*\n  Cross-Origin-Opener-Policy: unsafe-none\n  Cross-Origin-Embedder-Policy: unsafe-none\n  Cache-Control: no-cache\n  X-Robots-Tag: noindex\n/shortcut.js\n  Cache-Control: no-cache\n/bookmarklet.txt\n  Cache-Control: no-cache\n/extension.zip\n  Cache-Control: no-cache\n/cleanup.png\n  Cache-Control: no-cache\n  Access-Control-Allow-Origin: *\n  X-Robots-Tag: noindex\n/bookmarklet-image.txt\n  Cache-Control: no-cache\n  X-Robots-Tag: noindex\n/payload.json\n  Cache-Control: no-cache\n  X-Robots-Tag: noindex\n'
  );
for (const slug of Object.keys(topics)) {
  const content = await read(`src/help/${slug}.html`);
  await write(`bookmarklet/${slug}.html`, helpPage(slug, origin, content));
}
await write("bookmarklet/help.css", await read("src/help/help.css"));
await mkdir(new URL("bookmarklet/img/", base), { recursive: true });
await write("bookmarklet/img/screenshot.webp", await readFile(new URL("assets/img/screenshot.webp", base)));
await write('bookmarklet/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
for (const slug of Object.keys(topics)) {
  const content = await read(`src/help/${slug}.html`);
  await write(`bookmarklet/${slug}.html`, helpPage(slug, origin, content));
}
await write("bookmarklet/help.css", await read("src/help/help.css"));
await mkdir(new URL("bookmarklet/img/", base), { recursive: true });
await write("bookmarklet/img/screenshot.webp", await readFile(new URL("assets/img/screenshot.webp", base)));
await write('bookmarklet/sitemap.xml', sitemap(origin));
await write('bookmarklet/404.html',
  `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 | ツイ消しツール</title><h1>ページが見つかりません / Page not found</h1><a href="/">ツイ消しツール / Tweet Cleaner</a></html>`
  );
await copyAssets(base);
await write('bookmarklet/extension.zip', zipFiles(await Promise.all(['manifest.json',
  'background.js', 'cleanup.js'
].map(async n => [n, await read('extension/' + n)]))));
await write('legacy-redirect/index.html',
  `<!doctype html>\n<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ツイ消しツール — 移転しました</title><meta name="google-site-verification" content="rJ-MSx6ApPxIc9jcVipHz_ntELx0COL82EyLEIycnnc"><link rel="canonical" href="${origin}/"><meta http-equiv="refresh" content="0;url=${origin}/"></head><body><p>ツイ消しツールは移転しました。</p><p><a href="${origin}/">新しいサイト / New website</a></p></body></html>\n`
  );
console.log('Site:', origin);
