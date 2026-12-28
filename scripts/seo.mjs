import { topics } from "./help.mjs";
import {
  mkdir,
  readFile,
  writeFile
} from 'node:fs/promises';
import {
  createHash
} from 'node:crypto';
export const assets = {
  'img/ogp.png': 'f84a5bb38cce920c27ce8c1ad8ee6fcf0e911729',
  'favicon.ico': '921c32973cfc2124c4dee419a99bca616edd7a6e',
  'favicon.svg': '0a7ba8f9ee8a53f545472968075afca036b85cfb',
  'favicon.png': 'c5d98c50e3dbeb995d09c9d6de180ecdc5836c0c',
  'apple-touch-icon-180x180.png': 'c04bd3125b60388af40aea4fe03cfc880fac39be'
};
const blobHash = b => createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
export async function copyAssets(base) {
  for (const [path, sha] of Object.entries(assets)) {
    const source = new URL('assets/' + path, base),
      dest = new URL('bookmarklet/' + path, base);
    let data;
    try {
      data = await readFile(source);
    } catch (error) {
      throw Error(
        `Missing repository asset: assets/${path}. Restore the bundled asset before building.`, {
          cause: error
        });
    }
    if (blobHash(data) !== sha) throw Error('Asset checksum mismatch: assets/' + path);
    await mkdir(new URL('./', dest), {
      recursive: true
    });
    await writeFile(dest, data);
  }
}
export const locales = {
  ja: {
    path: '/ja/',
    lang: 'ja',
    og: 'ja_JP',
    name: 'ツイ消しツール',
    title: '無料の一括ツイ消しツール | X（Twitter）',
    desc: '2027年も使える無料の一括ツイ消しツール。X（旧Twitter）の投稿を条件で絞り込み、一括削除・リポスト解除できます。PC・スマートフォン対応。アカウント連携不要。'
  },
  en: {
    path: '/en/',
    lang: 'en',
    og: 'en_US',
    name: 'Tweet Cleaner',
    title: 'Free Bulk Tweet Delete Tool | Tweet Cleaner for X (Twitter)',
    desc: 'Free bulk tweet cleaner for 2027. Filter and bulk delete your own posts or undo reposts on X (Twitter). No account linking required. Use in your desktop or mobile browser.'
  },
  ko: {
    path: '/ko/',
    lang: 'ko',
    og: 'ko_KR',
    name: '트윗 삭제 도구',
    title: '무료 트윗 일괄 삭제 도구 | X (트위터)',
    desc: '2027년에도 사용할 수 있는 무료 트윗 삭제 도구입니다. X(트위터)의 내 게시물을 조건으로 필터링하고 일괄 삭제하거나 리포스트를 취소할 수 있는 무료 도구입니다. 계정 연동 없이 PC와 모바일 브라우저에서 사용하세요.'
  },
  zh: {
    path: '/zh/',
    lang: 'zh-Hans',
    og: 'zh_CN',
    name: '推文清理工具',
    title: '免费批量删除推文工具 | X（Twitter）',
    desc: '2027年仍可使用的免费推文清理工具。筛选并批量删除自己在 X（Twitter）上的帖子或取消转发。无需账号关联，可在电脑或手机浏览器使用。'
  }
};
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<',
  '&lt;').replaceAll('>', '&gt;');
const json = s => JSON.stringify(s).replaceAll('<', '\\u003c');
export function iconTags(origin) {
  return `<link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any"><link rel="icon" href="/favicon.png" type="image/png"><link rel="shortcut icon" href="/favicon.ico"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon-180x180.png">`;
}

function alternates(origin) {
  return Object.values(locales).map(l =>
      `<link rel="alternate" hreflang="${l.lang}" href="${origin+l.path}">`).join('') +
    `<link rel="alternate" hreflang="x-default" href="${origin}/">`;
}
// Templates are trusted, static HTML. Translate only text/accessible attributes, never code or URLs.
function localize(html, lang, translations) {
  if (lang === 'ja') return html;
  const idx = ['en', 'ko', 'zh'].indexOf(lang),
    tr = s => {
      const key = s.trim();
      return key && translations[key]?.[idx] !== undefined ? s.replace(key, () => translations[key][
        idx
      ].trim()) : s
    };
  const parts = html.split(
    /(<(?:script|style|textarea|code)\b[^>]*>[\s\S]*?<\/(?:script|style|textarea|code)>|<!--[^]*?-->|<[^>]*>)/gi
    );
  return parts.map((p, i) => i % 2 === 0 ? escape(tr(p)).replaceAll('&amp;', '&') :
      /^<(?:script|style|textarea|code)\b/i.test(p) || p.startsWith('<!--') ? p : p.replace(
        /\b(aria-label|title|alt|placeholder)="([^"]*)"/g, (_, k, v) => `${k}="${escape(tr(v))}"`))
    .join('');
}
export function landingPage(html, lang, origin, translations, {
  auto = false
} = {}) {
  const l = locales[lang],
    canonical = origin + (auto ? '/' : l.path),
    image = origin + '/img/ogp.png';
  // localize before script injection: existing localized runtime still handles dynamic labels.
  html = localize(html, lang, translations).replace('<html lang="ja">', `<html lang="${l.lang}">`);
  html = html.replace(/<title>[^]*?<\/title>/, `<title>${escape(l.title)}</title>`).replace(
    /<meta (?:name="description"|property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g, '');
  html = html.replace(/href="(\.\/|terms\.html|privacy\.html|bookmarklet\.txt|extension\.zip)"/g, (
    _, v) => `href="${v==='./'?'/':'/'+v}"`);
  const head =
    `<meta name="description" content="${escape(l.desc)}"><link rel="canonical" href="${canonical}">${alternates(origin)}${iconTags(origin)}<meta property="og:type" content="website"><meta property="og:site_name" content="${escape(l.name)}"><meta property="og:url" content="${canonical}"><meta property="og:title" content="${escape(l.title)}"><meta property="og:description" content="${escape(l.desc)}"><meta property="og:locale" content="${l.og}">${Object.values(locales).filter(x=>x!==l).map(x=>`<meta property="og:locale:alternate" content="${x.og}">`).join('')}<meta property="og:image" content="${image}"><meta property="og:image:alt" content="${escape(l.name)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escape(l.title)}"><meta name="twitter:description" content="${escape(l.desc)}"><meta name="twitter:image" content="${image}"><meta name="twitter:image:alt" content="${escape(l.name)}"><script type="application/ld+json">${json({'@context':'https://schema.org','@graph':[{'@type':'WebSite','@id':origin+'/#website',url:origin+'/',name:'ツイ消しツール',alternateName:['Tweet Cleaner','一括ツイ消しツール','x-delete'],inLanguage:Object.values(locales).map(x=>x.lang)},{'@type':'WebApplication','@id':canonical+'#app',name:l.name,url:canonical,description:l.desc,inLanguage:l.lang,applicationCategory:'UtilitiesApplication',operatingSystem:'Web browser',browserRequirements:'JavaScript and a signed-in X session',image,offers:{'@type':'Offer',price:'0',priceCurrency:'JPY'},isAccessibleForFree:true}]})}</script>`;
  html = html.replace('</head>', head + '</head>');
  const guide = { ja: "使い方ガイド", en: "Guide (Japanese)", ko: "사용 가이드 (일본어)", zh: "使用指南（日语）" };
  html = html.replace('<a href="/terms.html"', `<a href="/guide" hreflang="ja" data-no-i18n>${guide[lang]}</a><a href="/terms.html"`);
  const nav =
    `<nav aria-label="Language" style="display:flex;gap:12px;flex-wrap:wrap;width:100%;font-size:13px">${Object.entries(locales).map(([k,v])=>`<a href="${v.path}" hreflang="${v.lang}" lang="${v.lang}"${!auto&&k===lang?' aria-current="page"':''} data-no-i18n>${{ja:'日本語',en:'English',ko:'한국어',zh:'简体中文'}[k]}</a>`).join('')}</nav>`;
  html = html.replace(/<\/div>\s*<\/footer>/, nav + '</div></footer>');
  if (lang === 'en' || lang === 'ko') html = html.replace('<span class="nw">',
  ' <span class="nw">');
  html = html.replace('document.documentElement.lang=siteI18n.lang;',
    'document.documentElement.lang=siteI18n.lang==="zh"?"zh-Hans":siteI18n.lang;');
  html = html.replace(
    "const siteI18n=makeI18n(document.documentElement,'tweet-cleaner-site-language');",
    `const siteI18n=makeI18n(document.documentElement,'tweet-cleaner-site-language'${auto?'':`,${json(lang)}`});`
    );
  // Default route auto-detects the browser; explicit locale routes remain stable.
  html = html.replace("document.title=siteI18n.tr('ツイ消しツール');",
    `document.title=(${json(Object.fromEntries(Object.entries(locales).map(([k,v])=>[k,v.title])))})[siteI18n.lang];`
    );
  if (!auto) html = html.replace("siteI18n.set(siteLang.value);updateSiteLanguage();",
    `try{localStorage.setItem('tweet-cleaner-site-language',siteLang.value)}catch{}location.href=(${json(Object.fromEntries(Object.entries(locales).map(([k,v])=>[k,v.path])))})[siteLang.value];`
    );
  // A deliberate click on Japanese must override browser auto-detection on the root.
  html = html.replace('</body>',
    `<script>for(const a of document.querySelectorAll('nav a[hreflang]'))a.addEventListener('click',()=>{try{localStorage.setItem('tweet-cleaner-site-language',a.hreflang==='zh-Hans'?'zh':a.hreflang)}catch{}});</script></body>`
    );
  return html;
}
export function sitemap(origin) {
  const pages = [{ path: '/' }, ...Object.values(locales)];
  const links = alternates(origin)
    .replaceAll('<link', '<xhtml:link')
    .replaceAll('">', '"/>');

  const localized = pages.map(page =>
    `  <url><loc>${origin + page.path}</loc>${links}</url>`
  );
  const standalone = ["/privacy", "/terms", ...Object.keys(topics).map(key => "/" + key)].map(path =>
    `  <url><loc>${origin + path}</loc></url>`
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...localized,
    ...standalone,
    '</urlset>',
    ''
  ].join('\n');
}
