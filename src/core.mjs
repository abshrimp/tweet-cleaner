// X Cleanup: Webpack definitions, local-only static discovery.
export const OPS = ['Viewer', 'TweetDetail', 'UserOriginalsTimeline', 'UserRepliesTimeline',
  'UserRepostsTimeline', 'SearchTimeline', 'UserPhotoTimeline', 'UserVideoTimeline',
  'DeleteTweet', 'DeleteRetweet'
];
export const SPEEDS = {
  fast: {
    read: 1000,
    write: 500,
    label: '最速'
  },
  normal: {
    read: 2000,
    write: 2000,
    label: '普通'
  },
  slow: {
    read: 5000,
    write: 3000,
    label: 'ゆっくり'
  },
  verySlow: {
    read: 10000,
    write: 5000,
    label: 'とてもゆっくり'
  }
};
export const idOK = x => typeof x === 'string' && /^\d{1,20}$/.test(x);
export const handleOK = x => typeof x === 'string' && /^[A-Za-z0-9_]{1,15}$/.test(x);
export const queryOK = x => typeof x === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(x);
export const requireOK = (ok, msg) => {
  if (!ok) throw Error(msg)
};
const own = (o, k) => Object.prototype.hasOwnProperty.call(o ?? {}, k);
const plain = o => o && typeof o === 'object' && !Array.isArray(o);
const count = x => Number.isSafeInteger(x) && x >= 0 ? x : null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
export function validateRegistry(r) {
  requireOK(r?.schema === 3 && plain(r.operations), 'API定義が不正です');
  const operations = {};
  for (const [op, v] of Object.entries(r.operations)) {
    requireOK(OPS.includes(op) && queryOK(v.id) && plain(v.features) && plain(v.fieldToggles) && [
      ...Object.entries(v.features), ...Object.entries(v.fieldToggles)
    ].every(([k, x]) => /^[a-zA-Z_][a-zA-Z0-9_]{0,199}$/.test(k) && typeof x === 'boolean' && ![
      '__proto__', 'constructor', 'prototype'
    ].includes(k)), 'API定義が不正: ' + op);
    operations[op] = {
      id: v.id,
      features: v.features,
      fieldToggles: v.fieldToggles
    };
  }
  return {
    schema: 3,
    operations
  };
}
// Parse only a restricted JS literal grammar, not eval. Reject unresolved references.
export function parseLiteral(s, {
  resolveRef = null
} = {}) {
  let i = 0;
  const ws = () => {
    while (/\s/.test(s[i] ?? '') && i < s.length) i++
  };

  function str() {
    const q = s[i++];
    let raw = '';
    while (i < s.length) {
      const c = s[i++];
      if (c === q) {
        if (q === '"') return JSON.parse('"' + raw + '"');
        return raw.replace(/\\(['\\])/g, '$1');
      }
      if (c === '\\') {
        raw += c + (s[i++] ?? '');
      } else raw += c;
    }
    throw Error('string');
  }

  function val(depth = 0) {
    if (depth > 40) throw Error('depth');
    ws();
    const c = s[i];
    if (c === '"' || c === "'") return str();
    if (c === '{' || c === '[') {
      i++;
      const o = c === '{' ? Object.create(null) : [],
        end = c === '{' ? '}' : ']';
      ws();
      while (s[i] !== end) {
        if (i >= s.length) throw Error('unterminated');
        if (c === '{') {
          const quoted = s[i] === '"' || s[i] === "'";
          const k = quoted ? str() : s.slice(i).match(/^[\w$]+/)?.[0];
          if (!k) throw Error('key');
          if (!quoted) i += k.length;
          ws();
          if (s[i++] !== ':') throw Error('colon');
          if (['__proto__', 'constructor', 'prototype'].includes(k)) throw Error('unsafe key');
          o[k] = val(depth + 1);
        } else o.push(val(depth + 1));
        ws();
        if (s[i] === end) break;
        if (s[i++] !== ',') throw Error('comma');
        ws();
      }
      i++;
      return o;
    }
    const ref = s.slice(i).match(/^\$R\[\d+\]/)?.[0];
    if (ref && resolveRef) {
      i += ref.length;
      return resolveRef(ref);
    }
    const m = s.slice(i).match(
      /^(?:!0|!1|true|false|null|void\s+0|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/)?.[0];
    if (!m) throw Error('unsupported literal');
    i += m.length;
    return m === '!0' || m === 'true' ? true : m === '!1' || m === 'false' ? false : m === 'null' ||
      m.startsWith('void') ? null : Number(m);
  }
  const result = val();
  ws();
  return {
    result,
    end: i
  };
}
// Local, read-only identity: require an exact account ID cookie and an account-specific
// navigation control. Never use the currently visited profile URL or arbitrary post text.
export function localIdentity(cookie, links = [], accountTexts = []) {
  const values = cookie.split(';').map(x => x.trim()).filter(x => x.startsWith('twid=')).map(x => x
    .slice(5));
  if (values.length !== 1 || !cookie.split(';').some(x => /^ct0=.+/.test(x.trim()))) return null;
  let id;
  try {
    id = decodeURIComponent(values[0]).match(/^u=(\d{1,20})$/)?.[1];
  } catch {
    return null;
  }
  if (!idOK(id)) return null;
  const handles = new Map();
  const add = h => {
    if (handleOK(h) && !['home', 'explore', 'notifications', 'messages', 'search', 'settings',
        'compose', 'i', 'login', 'logout', 'account', 'premium', 'bookmarks', 'lists', 'jobs',
        'communities', 'grok'
      ].includes(h.toLowerCase())) handles.set(h.toLowerCase(), h);
  };
  for (const href of links) {
    try {
      const u = new URL(href, 'https://x.com');
      if (u.origin === 'https://x.com' && !u.username && !u.password && !u.search && !u.hash) {
        const m = u.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/?$/);
        if (m) add(m[1]);
      }
    } catch {}
  }
  for (const t of accountTexts) {
    for (const m of String(t).matchAll(/(?:^|\s)@([A-Za-z0-9_]{1,15})(?=\s|$)/g)) add(m[1]);
  }
  if (handles.size !== 1) return null;
  return {
    id,
    handle: [...handles.values()][0]
  };
}
export function parseIdentity(d) {
  const v = d?.data?.viewer ?? d?.data?.viewer_v2;
  const u = v?.user_results?.result ?? v?.user_result?.result ?? v?.result ?? v?.user ?? d?.data
    ?.viewer_result?.result;
  const id = u?.rest_id,
    handle = u?.core?.screen_name ?? u?.legacy?.screen_name;
  requireOK(idOK(id) && handleOK(handle), 'ログイン中のアカウントを確認できません');
  return {
    id,
    handle,
    protected: typeof(u?.privacy?.protected ?? u?.legacy?.protected) === 'boolean' ? (u?.privacy
      ?.protected ?? u?.legacy?.protected) : null
  };
}
const un = t => t?.__typename === 'TweetWithVisibilityResults' ? t.tweet : t;
const user = t => t?.core?.user_results?.result ?? t?.core?.user_result?.result ?? t?.author_results
  ?.result;
const field = (t, k) => t?.details?.[k] ?? t?.legacy?.[k];
const rest = t => t?.rest_id;
const date = t => {
  const n = t?.details?.created_at_ms;
  const v = n != null && /^\d+$/.test(String(n)) ? Number(n) : Date.parse(t?.legacy?.created_at ??
    '');
  return Number.isFinite(v) && v > 0 && v < 8640000000000000 ? new Date(v).toISOString() : null;
};
// Display-only data from the already fetched post. Never resolve short links over the network.
export function safePostUrl(v) {
  if (typeof v !== 'string' || v.length > 8192) return null;
  try {
    const u = new URL(v);
    return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : null
  } catch {
    return null
  }
}
export function previewData(text, entities = [], media = []) {
  const links = new Map();
  for (const e of entities) {
    const from = e?.url ?? e?.original,
      to = safePostUrl(e?.expanded_url ?? e?.replacement);
    if (typeof from === 'string' && /^https?:\/\/t\.co\/[A-Za-z0-9]+$/.test(from) && to && new URL(
        to).hostname !== 't.co') links.set(from, to);
  }
  const displayText = text.replace(/https?:\/\/t\.co\/[A-Za-z0-9]+/g, x => links.get(x) ?? x);
  const previews = [];
  for (const m of (Array.isArray(media) ? media : []).slice(0, 4)) {
    const type = m?.type ?? m?.media_type;
    const src = safePostUrl(m?.media_url_https ?? m?.thumbnail_url ?? (type === 'photo' ? m?.url :
      null));
    if (!src) continue;
    const u = new URL(src);
    if (u.protocol !== 'https:' || u.hostname !== 'pbs.twimg.com') continue;
    if (type === 'photo' && u.pathname.startsWith('/media/')) u.searchParams.set('name', 'small');
    previews.push({
      src: u.href,
      type: ['video', 'gif', 'animated_gif'].includes(type) ? 'video' : 'photo',
      alt: String(m?.ext_alt_text ?? m?.altText ?? '').slice(0, 1000)
    });
  }
  return {
    displayText,
    previews,
    expandedLinks: [...new Set(links.values())]
  };
}
// Remove only attachment URLs identified by the API, never arbitrary short links.
function xBody(text, media, entities, range) {
  const regularUrls = new Set((Array.isArray(entities?.urls) ? entities.urls : [])
    .map(e => e?.url).filter(url => typeof url === 'string'));
  const attachments = new Set([
    ...(Array.isArray(media) ? media : []),
    ...(Array.isArray(entities?.media) ? entities.media : [])
  ].map(m => m?.url).filter(url => typeof url === 'string' &&
    /^https?:\/\/t\.co\/[A-Za-z0-9]+$/.test(url) && !regularUrls.has(url)));
  let body = text;
  // display_text_range may exclude attachment links. Accept a suffix only
  // when it consists entirely of short URLs that are not ordinary URL entities.
  if (Array.isArray(range) && range.length === 2 && range[0] === 0 &&
      Number.isSafeInteger(range[1]) && range[1] >= 0 && Array.isArray(media) && media.length) {
    const chars = [...text];
    if (range[1] < chars.length) {
      const suffix = chars.slice(range[1]).join('');
      const links = suffix.trim().split(/\s+/);
      if (links.every(url => /^https?:\/\/t\.co\/[A-Za-z0-9]+$/.test(url) &&
          !regularUrls.has(url))) body = chars.slice(0, range[1]).join('').trimEnd();
    }
  }
  if (attachments.size) {
    body = body.replace(/(?:^|\s)https?:\/\/t\.co\/[A-Za-z0-9]+(?=\s|$)/g,
      match => attachments.has(match.trim()) ? '' : match).trimEnd();
  }
  return body;
}

function xEntityList(entities, field, key, body) {
  if (Array.isArray(entities?.[field])) return entities[field]
    .map(e => e?.[key]).filter(value => typeof value === 'string');
  if (!entities || own(entities, field)) return null;
  // Compact X responses omit empty arrays.
  const kind = field === 'user_mentions' ? 'mentions' : field;
  return textEntities(body, kind);
}

export function parseTweet(raw, me) {
  const t = un(raw),
    id = rest(t),
    u = user(t),
    owner = u?.rest_id ?? t?.legacy?.user_id_str;
  if (!idOK(id) || owner !== me.id || u?.rest_id && t?.legacy?.user_id_str && u.rest_id !== t.legacy
    .user_id_str) return null;
  const nested = t?.retweeted_status_results?.result ?? t?.retweeted_status_result?.result ?? t
    ?.legacy?.retweeted_status_result?.result ?? t?.repost_results?.result;
  if (!nested && (t.retweeted_status_id_str || t.legacy?.retweeted_status_id_str || field(t,
      'full_text')?.startsWith('RT @'))) return null;
  const original = nested ? un(nested) : t;
  if (!idOK(rest(original))) return null;
  const ou = user(original),
    author = nested ? (ou?.core?.screen_name ?? ou?.legacy?.screen_name) : me.handle;
  if (!handleOK(author)) return null;
  const text = original.note_tweet?.note_tweet_results?.result?.text ?? field(original,
  'full_text');
  if (typeof text !== 'string') return null;
  const media = original.media_entities2 ?? original.legacy?.extended_entities?.media ?? original
    .legacy?.entities?.media;
  const ml = Array.isArray(media) ? media : null;
  const c = k => count(original.counts?.[k] ?? original.legacy?.[k]);
  const reply = t.reply_to_results?.rest_id ?? t.reply_to_results?.result?.rest_id ?? t.legacy
    ?.in_reply_to_status_id_str;
  const quote = t.quoted_status_result?.result ?? t.quoted_status_results?.result;
  const pinnedIds = u?.pinned_items?.tweet_ids_str ?? u?.legacy?.pinned_tweet_ids_str;
  const pinned = Array.isArray(pinnedIds) && pinnedIds.every(idOK) ? pinnedIds.includes(id) : null;
  const entities = original.note_tweet?.note_tweet_results?.result?.entity_set ?? original.details
    ?.entities ?? original.legacy?.entities;
  const note = original.note_tweet?.note_tweet_results?.result;
  const body = xBody(text, ml, entities, note ? note.display_text_range :
    field(original, 'display_text_range'));
  const preview = previewData(body, Array.isArray(entities?.urls) ? entities.urls : [], ml);
  return {
    ...preview,
    id: rest(original),
    wrapperId: id,
    ownerId: owner,
    author,
    authorId: ou?.rest_id ?? owner,
    action: nested ? 'unrepost' : 'delete',
    date: date(t),
    text,
    reply: idOK(reply) ? true : own(t, 'reply_to_results') || t.legacy ? false : null,
    quote: quote || t.legacy?.is_quote_status === true || idOK(t.legacy?.quoted_status_id_str) ?
      true : own(t, 'quoted_status_result') || own(t, 'quoted_status_results') || t.legacy
      ?.is_quote_status === false ? false : null,
    media: ml ? ml.length > 0 : entities ? false : null,
    mediaCount: ml?.length ?? (entities ? 0 : null),
    images: ml ? ml.filter(m => (m.type ?? m.media_type) === 'photo').length : entities ? 0 : null,
    videos: ml ? ml.filter(m => (m.type ?? m.media_type) === 'video').length : entities ? 0 : null,
    gifs: ml ? ml.filter(m => (m.type ?? m.media_type) === 'animated_gif').length : entities ? 0 :
      null,
    likes: c('favorite_count'),
    reposts: c('retweet_count'),
    replies: c('reply_count'),
    quotes: c('quote_count'),
    bookmarks: c('bookmark_count'),
    views: count(Number(original.views?.count ?? original.counts?.view_count ?? NaN)),
    lang: field(original, 'lang') ?? null,
    urls: Array.isArray(entities?.urls) ? entities.urls.map(x => x.expanded_url ?? x.url)
      .filter(x => typeof x === 'string') : xEntityList(entities, 'urls', 'url', preview.displayText),
    hashtags: xEntityList(entities, 'hashtags', 'text', preview.displayText),
    mentions: xEntityList(entities, 'user_mentions', 'screen_name', preview.displayText),
    pinned,
    observedAt: Date.now()
  };
}
const roots = {
  UserOriginalsTimeline: 'profile_user_originals_timeline',
  UserRepliesTimeline: 'profile_user_replies_timeline',
  UserRepostsTimeline: 'profile_user_reposts_timeline',
  UserPhotoTimeline: 'profile_user_photo_timeline',
  UserVideoTimeline: 'profile_user_video_timeline'
};
export function parsePage(d, me, op) {
  const u = d?.data?.user?.result ?? d?.data?.user_result_by_screen_name?.result ?? d?.data
    ?.user_result_by_rest_id?.result;
  const instructions = op === 'TweetDetail' ? (d?.data?.threaded_conversation_with_injections_v2
      ?.instructions ?? d?.data?.threaded_conversation_with_injections_v2?.timeline?.instructions) :
    op === 'SearchTimeline' ? (d?.data?.search_by_raw_query?.search_timeline?.timeline
      ?.instructions ?? d?.data?.search_by_raw_query?.search_timeline?.timeline?.timeline
      ?.instructions ?? d?.data?.search_by_raw_query?.search_timeline?.instructions) : u?.[roots[
      op]]?.timeline?.instructions ?? u?.timeline_v2?.timeline?.instructions ?? u?.timeline
    ?.timeline?.instructions ?? u?.timeline?.instructions;
  requireOK(Array.isArray(instructions), '未知のタイムライン構造: ' + op);
  const byId = new Map(),
    cursors = new Set();
  let unsupported = 0,
    terminated = false;

  function walk(n, pin = false, depth = 0) {
    if (!plain(n) || depth > 12) return;
    if (n.promoted_metadata || n.promotedMetadata) return;
    const typ = n.cursor_type ?? n.cursorType;
    if (typ === 'Bottom' && typeof n.value === 'string' && n.value) cursors.add(n.value);
    const tr = n.tweet_results?.result ?? n.tweet_result?.result;
    if (tr) {
      const r = parseTweet(tr, me);
      if (!r) {
        unsupported++;
        return;
      }
      if (op === 'UserRepostsTimeline' && r.action !== 'unrepost') {
        unsupported++;
        return;
      }
      if (op === 'UserOriginalsTimeline' && r.action === 'delete' && r.reply === null) r.reply =
        false;
      if (op === 'UserRepliesTimeline' && r.action === 'delete' && r.reply === null) {
        unsupported++;
        return;
      }
      if (pin || n.socialContext?.contextType === 'Pin') r.pinned = true;
      const old = byId.get(r.wrapperId);
      if (old?.pinned === true) r.pinned = true;
      else if (old?.pinned === false && r.pinned === null) r.pinned = false;
      byId.set(r.wrapperId, r);
      // Deliberately never descend into nested quoted/reposted tweets as separate candidates.
      return;
    }
    for (const k of ['content', 'itemContent', 'item_content', 'item', 'entry'])
      if (plain(n[k])) walk(n[k], pin, depth + 1);
    for (const k of ['items', 'entries', 'moduleItems', 'module_items'])
      if (Array.isArray(n[k]))
        for (const x of n[k]) walk(x, pin, depth + 1);
  }
  for (const i of instructions) {
    const typ = i.type ?? i.__typename ?? '';
    if (/TerminateTimeline/i.test(typ) && String(i.direction ?? '').toLowerCase() === 'bottom')
      terminated = true;
    walk(i, /PinEntry/i.test(typ));
  }
  const rows = [...byId.values()];
  // A pin marker is evidence about that item, not proof about all other items.
  if (!terminated) requireOK(cursors.size <= 1, '次ページカーソルが不明');
  return {
    rows,
    cursor: terminated ? null : [...cursors][0] ?? null,
    unsupported,
    terminated
  };
}
export function plan(f, me) {
  const jobs = [];
  const kinds = f.kind === 'all' ? ['posts', 'replies', 'reposts'] : f.kind === 'nonrepost' ? [
      'posts', 'replies'
    ] : f.kind === 'nonreply' ? ['posts', 'reposts'] : f.kind === 'nonpost' ? ['replies',
    'reposts'] : [f.kind];
  const base = {
    userId: me.id,
    count: 20,
    cursor: null,
    includePromotedContent: false,
    withVoice: true
  };
  const search = (f.mode === 'search' || f.mode === 'fast' && f.to != null && f.to < Date.now() -
    30 * 86400000) && kinds.some(k => k !== 'reposts');
  if (search) {
    let q = 'from:' + me.handle;
    const day = n => new Date(n + 9 * 3600000).toISOString().slice(0, 10);
    if (f.from != null) q += ' since:' + day(f.from - 86400000);
    if (f.to != null) q += ' until:' + day(f.to + 86400000);
    if (kinds.includes('replies') && !kinds.includes('posts')) q += ' filter:replies';
    if (kinds.includes('posts') && !kinds.includes('replies')) q +=
    ' -filter:replies'; // Search index coverage is incomplete; only explicit communication-priority mode uses these predicates.
    if (f.minLikes > 0) q += ' min_faves:' + f.minLikes;
    if (f.minReposts > 0) q += ' min_retweets:' + f.minReposts;
    if (f.media === 'yes') q += ' filter:media';
    jobs.push({
      op: 'SearchTimeline',
      vars: {
        rawQuery: q,
        count: 20,
        cursor: null,
        product: 'Latest',
        querySource: 'typed_query',
        withGrokTranslatedBio: true,
        withQuickPromoteEligibilityTweetFields: false
      },
      kind: 'search'
    });
  }
  for (const k of kinds) {
    if (search && k !== 'reposts') continue;
    let op = {
      posts: 'UserOriginalsTimeline',
      replies: 'UserRepliesTimeline',
      reposts: 'UserRepostsTimeline'
    } [k];
    if (k === 'posts' && f.mode === 'fast' && f.logic !== 'or' && !(f.minLikes > 0)) {
      const m = f.rules?.find(r => ['images', 'videos'].includes(r.field) && r.op === 'ge' &&
        Number(r.value) >= 1);
      if (m) op = m.field === 'images' ? 'UserPhotoTimeline' : 'UserVideoTimeline';
    }
    if (op) jobs.push({
      op,
      vars: {
        ...base,
        ...(op === 'UserOriginalsTimeline' ? {
          withQuickPromoteEligibilityTweetFields: true
        } : op === 'UserRepliesTimeline' ? {
          withCommunity: true
        } : op === 'UserVideoTimeline' ? {
          withClientEventToken: false,
          withBirdwatchNotes: false
        } : {})
      },
      kind: k
    });
  }
  return jobs;
}
// Use the same body for display, filtering and sorting, including a known empty string.
export function postBody(row) {
  const text = typeof row.displayText === 'string' ? row.displayText :
    typeof row.text === 'string' ? row.text : null;
  // Older Fx builds expanded URL facets in raw text, leaving attachment links behind.
  // Remove a trailing t.co link only when media and a separate known URL are present.
  if (row.external && row.media === true && typeof text === 'string' &&
      Array.isArray(row.urls) && row.urls.length && row.urls.every(url => text.includes(url))) {
    const suffix = text.match(/\s+(https?:\/\/t\.co\/[A-Za-z0-9]+)\s*$/);
    if (suffix && !row.urls.includes(suffix[1])) return text.slice(0, suffix.index);
  }
  return text;
}

// Fallback for older FxTwitter rows that did not retain entity metadata.
// Ignore URL fragments and email addresses instead of interpreting them as tags.
export function textEntities(text, field) {
  if (typeof text !== 'string') return null;
  const urlPattern = /https?:\/\/[^\s<>"「」『』]+/giu;
  if (field === 'urls') {
    return Array.from(text.matchAll(urlPattern), m => m[0].replace(/[.,!?;:、。！？）】]+$/u, ''))
      .filter(url => safePostUrl(url) !== null);
  }
  const plain = text.replace(urlPattern, ' ');
  if (field === 'hashtags') {
    return Array.from(plain.matchAll(/(?<![\p{L}\p{M}\p{N}_#＃])[\x23＃]([\p{L}\p{M}\p{N}_]+)(?![\p{L}\p{M}\p{N}_#＃])/gu),
      m => m[1]).filter(tag => /[\p{L}\p{M}_]/u.test(tag));
  }
  return Array.from(plain.matchAll(/(?<![A-Za-z0-9_@＠.!%+-])[@＠]([A-Za-z0-9_]{1,15})(?![A-Za-z0-9_@＠])/g),
    m => m[1]);
}

function rowEntities(row, field) {
  if (Array.isArray(row[field])) return row[field];
  const body = postBody(row);
  // Old X caches do not retain the raw attachment entities. Do not mistake an
  // unresolved short URL for a normal link, or guess that it is an attachment.
  if (!row.external && field === 'urls' && row.media === true &&
      typeof body === 'string' && /https?:\/\/t\.co\/[A-Za-z0-9]+/.test(body)) return null;
  return textEntities(body, field);
}

export function matchesRow(r, f) {
  if (r.done || r.uncertain) return false;
  if ((f.protectIds ?? []).includes(r.id) || (f.protectIds ?? []).includes(r.wrapperId) || (f
      .protectIds ?? []).includes(r.knownWrapperId)) return false;
  if (f.protectLikes != null && (r.likes == null || r.likes >= f.protectLikes)) return false;
  if (f.protectPinned && r.pinned !== false) return false;
  const kind = r.action === 'unrepost' ? 'reposts' : r.reply === true ? 'replies' : r.reply ===
    false ? 'posts' : null;
  if (f.kind !== 'all' && (f.kind === 'nonrepost' ? r.action !== 'delete' : f.kind === 'nonreply' ?
      !(kind === 'posts' || kind === 'reposts') : f.kind === 'nonpost' ? !(kind === 'replies' ||
        kind === 'reposts') : kind !== f.kind)) return false;
  const d = Date.parse(r.date ?? '');
  if (f.from != null && (!Number.isFinite(d) || d < f.from) || f.to != null && (!Number.isFinite(
      d) || d >= f.to)) return false;
  const text = postBody(r);
  if ((f.includes ?? []).some(v => text === null || !text.includes(v)) ||
      (f.excludes ?? []).some(v => text === null || text.includes(v))) return false;
  if (f.media !== 'all' && r.media !== (f.media === 'yes')) return false;
  for (const [field, key, upper] of [
      ['minLikes', 'likes', false],
      ['maxLikes', 'likes', true],
      ['minReposts', 'reposts', false],
      ['maxReposts', 'reposts', true]
    ])
    if (f[field] != null && (r[key] == null || (upper ? r[key] > f[field] : r[key] < f[field])))
      return false; // Exclusions fail safe: a rule that cannot be evaluated (unknown data) also excludes the post.
  if ((f.excludeRules ?? []).some(x => matchRule(r, x) !== false)) return false;
  const rules = f.rules ?? [];
  const result = rules.map(x => matchRule(r, x));
  return !rules.length || (f.logic === 'or' ? result.some(x => x === true) : result.every(x => x ===
    true));
}
export function matchRule(r, q) {
  let v = q.field === 'text' ? postBody(r) : ['urls', 'hashtags', 'mentions'].includes(q.field) ?
    rowEntities(r, q.field) : r[q.field];
  if (q.field === 'time') v = r.date && Number.isFinite(Date.parse(r.date)) ? Date.parse(r.date) :
    null;
  if (q.field === 'length' || q.field === 'lines') {
    const text = postBody(r);
    v = text === null ? null : q.field === 'length' ? [...text].length : text === '' ? 0 : text.split('\n').length;
  }
  if (q.field === 'age') v = r.date ? Math.floor((Date.now() - Date.parse(r.date)) / 86400000) :
    null;
  if (q.field === 'month') v = r.date ? new Date(Date.parse(r.date) + 9 * 3600000).getUTCMonth() +
    1 : null;
  if (q.field === 'urlCount') v = rowEntities(r, 'urls')?.length ?? null;
  if (q.field === 'hashtagCount') v = rowEntities(r, 'hashtags')?.length ?? null;
  if (q.field === 'mentionCount') v = rowEntities(r, 'mentions')?.length ?? null;
  if (q.field === 'engagementRate') v = r.views > 0 && ['likes', 'reposts', 'replies', 'quotes',
      'bookmarks'
    ].every(k => r[k] != null) ? 100 * (r.likes + r.reposts + r.replies + r.quotes + r.bookmarks) /
    r.views : null;
  if (q.field === 'weekday') v = r.date ? new Date(Date.parse(r.date) + 9 * 3600000).getUTCDay() :
    null;
  if (q.field === 'hour') v = r.date ? new Date(Date.parse(r.date) + 9 * 3600000).getUTCHours() :
    null;
  if (q.field === 'engagement') v = ['likes', 'reposts', 'replies', 'quotes', 'bookmarks'].every(
    k => r[k] != null) ? r.likes + r.reposts + r.replies + r.quotes + r.bookmarks : null;
  // A missing language is not the same as the ISO code zxx.
  if (q.field === 'lang' && q.value === 'unknown') {
    if (q.op === 'eq') return v == null;
    if (q.op === 'ne') return v != null;
  }
  if (v == null) return null;
  if (q.field === 'lang') v = ({
    'in': 'id',
    'iw': 'he'
  })[v] ?? v;
  let x = q.value;
  if (['hashtags', 'mentions', 'author'].includes(q.field)) {
    const lower = value => typeof value === 'string' ? value.toLowerCase() : value;
    v = Array.isArray(v) ? v.map(lower) : lower(v);
    x = lower(x);
  }
  if (q.op === 'ge' || q.op === 'le') return typeof v === 'number' && Number.isFinite(Number(x)) &&
    (q.op === 'ge' ? v >= Number(x) : v <= Number(x));
  if (q.op === 'contains' || q.op === 'excludes') {
    const a = Array.isArray(v) ? v.some(s => String(s).includes(x)) : String(v).includes(x);
    return q.op === 'contains' ? a : !a;
  }
  if (q.op === 'prefix' || q.op === 'suffix') {
    const cmp = s => typeof s === 'string' && (q.op === 'prefix' ? s.startsWith(x) : s.endsWith(x));
    return Array.isArray(v) ? v.some(cmp) : cmp(v);
  }
  if (q.op === 'eq' || q.op === 'ne') {
    const a = Array.isArray(v) ? v.includes(x) : String(v) === String(x);
    return q.op === 'eq' ? a : !a;
  }
  return null;
}
export function sortPostRows(rows, field = 'date', direction = 'desc') {
  const allowed = ['date', 'likes', 'reposts', 'replies', 'quotes', 'bookmarks', 'views', 'length'];
  const key = allowed.includes(field) ? field : 'date';
  const sign = direction === 'asc' ? 1 : -1;
  const value = (row, name) => {
    if (name === 'date') return Date.parse(row.date ?? '');
    if (name === 'length') {
      const text = postBody(row);
      return text === null ? NaN : [...text].length;
    }
    return typeof row[name] === 'number' ? row[name] : NaN;
  };
  // Unknown metrics go last in both directions. Zero is a known value.
  const compare = (a, b, order) => {
    const knownA = Number.isFinite(a), knownB = Number.isFinite(b);
    if (knownA !== knownB) return knownA ? -1 : 1;
    return knownA ? order * (a - b) : 0;
  };
  return [...rows].sort((a, b) =>
    compare(value(a, key), value(b, key), sign) ||
    compare(value(a, 'date'), value(b, 'date'), -1) ||
    String(a.wrapperId ?? a.id ?? '').localeCompare(String(b.wrapperId ?? b.id ?? ''))
  );
}

export function jobKey(j) {
  const {
    cursor,
    ...vars
  } = j.vars;
  return JSON.stringify([j.op, vars]);
}
export function makeLimiter(speed = () => 'normal', now = () => Date.now(), wait = sleep) {
  let last = null;
  return async (write = false, can = () => true) => {
    const delay = (SPEEDS[speed()] ?? SPEEDS.normal)[write ? 'write' : 'read'];
    if (last !== null) await wait(Math.max(0, last + delay - now()));
    requireOK(can(), '停止しました');
    last = now();
  };
}
export function rateLimitUntil(headers, now = Date.now()) {
  const get = k => headers?.get?.(k);
  const times = [];
  const raw = get('retry-after');
  if (typeof raw === 'string' && raw.trim()) {
    const t = /^\d+$/.test(raw.trim()) ? now + Number(raw) * 1000 : Date.parse(raw);
    if (Number.isFinite(t) && t > now) times.push(t);
  }
  const reset = get('x-rate-limit-reset');
  if (typeof reset === 'string' && /^\d+$/.test(reset.trim())) {
    const t = Number(reset) * 1000;
    if (Number.isFinite(t) && t > now) times.push(t);
  }
  return times.length ? Math.max(...times) : null;
}
export function checkHttp(res, op) {
  if (res.status === 429) {
    const e = Error('X APIのレート制限（HTTP 429）に達しました。自動再送せず停止します。時間をおいてから再開してください');
    e.rateLimited = true;
    e.service = 'X API';
    e.retryAt = rateLimitUntil(res.headers);
    throw e;
  }
  requireOK(res.ok, 'X API HTTP ' + res.status + ' (' + op + ')');
}
export function createClient({
  registry,
  fetcher,
  cookie,
  pace,
  localAccount = () => null,
  can = () => true
}) {
  const reg = validateRegistry(registry);
  const headers = () => {
    const csrf = cookie().split(';').map(x => x.trim()).find(x => x.startsWith('ct0='))?.slice(4);
    requireOK(csrf && /^[\w-]{8,512}$/.test(csrf), 'Xにログインしてください');
    return {
      authorization: 'Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA',
      'x-csrf-token': csrf,
      'x-twitter-active-user': 'yes',
      'x-twitter-auth-type': 'OAuth2Session',
      'content-type': 'application/json'
    };
  };
  async function gql(op, vars) {
    const def = reg.operations[op];
    requireOK(def, 'main.jsから利用可能な定義を取得できません: ' + op);
    requireOK(!['DeleteTweet', 'DeleteRetweet'].includes(op), '削除は未検証です');
    const variables = {
      ...vars
    };
    if (variables.cursor == null) delete variables.cursor;
    const q = new URLSearchParams({
      variables: JSON.stringify(variables)
    });
    if (Object.keys(def.features).length) q.set('features', JSON.stringify(def.features));
    if (Object.keys(def.fieldToggles).length) q.set('fieldToggles', JSON.stringify(def
      .fieldToggles));
    await pace(false, can);
    const res = await fetcher('/i/api/graphql/' + def.id + '/' + op + '?' + q, {
      method: 'GET',
      headers: headers(),
      credentials: 'same-origin',
      redirect: 'error',
      cache: 'no-store'
    });
    checkHttp(res, op);
    const data = await res.json();
    requireOK(plain(data?.data) && !data.errors?.length, 'X API応答を確認できません: ' + op);
    return data;
  }
  const opFor = action => action === 'delete' ? 'DeleteTweet' : action === 'unrepost' ?
    'DeleteRetweet' : null;
  const canRemove = action => {
    const op = opFor(action),
      d = op && reg.operations[op];
    return !!(d && reg.operations.Viewer && !Object.keys(d.features).length && !Object.keys(d
      .fieldToggles).length);
  };

  function checkAccount(me) {
    const ids = cookie().split(';').map(x => x.trim()).filter(x => x.startsWith('twid='));
    let active;
    try {
      if (ids.length === 1) active = decodeURIComponent(ids[0].slice(5)).match(/^u=(\d{1,20})$/)?.[
        1];
    } catch {}
    requireOK(idOK(me?.id) && active === me.id, 'ログイン中のアカウントを再確認できません。処理を停止します。');
  }
  async function remove(me, r, beforeSend = async () => {}) {
    const op = opFor(r?.action);
    requireOK(canRemove(r?.action), '対応する削除API定義がありません');
    requireOK((!r.external || me.protected === false) && r.ownerId === me.id && idOK(r.id) && !r
      .done && !r.uncertain && (r.action === 'delete' ? r.id === r.wrapperId && r.authorId ===
        me.id : r.external ? r.wrapperId === 'fx-repost:' + r.id && idOK(r.authorId) : idOK(r
          .wrapperId) && r.id !== r.wrapperId), '対象投稿の所有者またはIDが不正です');
    checkAccount(me);
    await pace(true, can);
    checkAccount(me);
    requireOK(can(), '停止しました');
    const def = reg.operations[op];
    const body = {
      variables: {
        [r.action === 'delete' ? 'tweet_id' : 'source_tweet_id']: r.id
      },
      queryId: def.id
    };
    const h = headers();
    await beforeSend();
    checkAccount(me);
    requireOK(can(), '停止しました');
    const res = await fetcher('/i/api/graphql/' + def.id + '/' + op, {
      method: 'POST',
      headers: h,
      body: JSON.stringify(body),
      credentials: 'same-origin',
      redirect: 'error',
      cache: 'no-store'
    });
    checkHttp(res, op);
    const data = await res.json();
    requireOK(plain(data?.data) && (!own(data, 'errors') || Array.isArray(data.errors) && data
      .errors.length === 0), '削除APIの応答にエラーがあります: ' + op);
    const result = data.data.delete_tweet?.tweet_results;
    requireOK(r.action === 'delete' ? plain(result) && Object.keys(result).length === 0 : data
      .data.unretweet?.source_tweet_results?.result?.rest_id === r.id, '成功を確認できません: ' + op);
    return true;
  }
  return {
    identity: async () => {
      const local = localAccount();
      const verified = parseIdentity(await gql('Viewer', {}));
      requireOK(!local || local.id === verified.id && local.handle.toLowerCase() === verified
        .handle.toLowerCase(), 'アカウント情報が一致しません');
      return verified;
    },
    timeline: async (me, j, cursor) => parsePage(await gql(j.op, {
      ...j.vars,
      cursor
    }), me, j.op),
    checkAccount,
    canRemove,
    remove
  };
}

// Webpack timeline ordering has not been verified; never stop early based on order.
export function reachedBoundary() {
  return false;
}
export function boundaryCovers() {
  return false;
}
