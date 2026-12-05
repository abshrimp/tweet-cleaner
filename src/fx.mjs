import {
  idOK,
  handleOK,
  requireOK,
  previewData,
  safePostUrl,
  textEntities
} from './core.mjs';
export const FX_ORIGIN = '@@SITE_ORIGIN@@';
// FxTwitter stores hashtags and mentions in raw_text.facets (UTF-16 offsets).
function fxEntities(raw, display, facets, field) {
  const kind = field === 'hashtags' ? 'hashtag' : 'mention';
  const pattern = field === 'hashtags' ? /^[#＃]([\p{L}\p{M}\p{N}_]+)$/u : /^[@＠]([A-Za-z0-9_]{1,15})$/;
  const matching = facets.filter(f => f?.type === kind);
  const values = [];
  for (const f of matching) {
    const [start, end] = Array.isArray(f.indices) ? f.indices : [];
    const slice = Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
      start >= 0 && end > start && end <= raw.length ? raw.slice(start, end) : '';
    const match = [slice, f.original, f.display].map(value =>
      typeof value === 'string' ? pattern.exec(value) : null).find(Boolean);
    if (match) values.push(match[1]);
  }
  // Some responses omit facets. Recover visible entities without extra API calls.
  return matching.length && values.length === matching.length ? values : textEntities(display, field);
}

export function parseFxPage(d, me) {
  requireOK(d?.code === 200 && Array.isArray(d.results) && d.results.length <= 500,
    'FxTwitterの応答形式が不明');
  const rows = [];
  const n = x => Number.isSafeInteger(x) && x >= 0 ? x : null;
  for (const t of d.results) {
    const repost = t?.reposted_by != null;
    if (t?.type !== 'status' || t.provider !== 'twitter' || !idOK(t.author?.id) || !handleOK(t
        .author?.screen_name) || t.author.protected === true || !idOK(t.id) || typeof t.text !==
      'string' || t.text.length > 100000) continue;
    if (repost ? (t.reposted_by?.id !== me.id || !handleOK(t.reposted_by?.screen_name) || t
        .reposted_by.screen_name.toLowerCase() !== me.handle.toLowerCase()) : (t.author.id !== me
        .id || t.author.screen_name.toLowerCase() !== me.handle.toLowerCase())) continue;
    const stamp = Number(t.created_timestamp) * 1000;
    const date = Number.isFinite(stamp) && stamp > 0 && stamp < 8640000000000000 ? new Date(stamp)
      .toISOString() : null;
    const ml = Array.isArray(t.media?.all) ? t.media.all : t.media && Object.keys(t.media)
      .length === 0 ? [] : null;
    const raw = typeof t.raw_text?.text === 'string' && t.raw_text.text.length <= 100000 ? t
      .raw_text.text : t.text;
    const allFacets = Array.isArray(t.raw_text?.facets) ? t.raw_text.facets : [];
    const facets = allFacets.filter(x => x?.type === 'url');
    // The API's processed text already removes media attachment links.
    // Expand only URLs that remain in that body, not links hidden in raw_text.
    const preview = previewData(t.text, facets, ml);
    const urls = facets.flatMap(f => {
      const url = safePostUrl(f?.replacement ?? f?.original);
      return url ? [url] : [];
    });
    rows.push({
      ...preview,
      id: t.id,
      wrapperId: repost ? 'fx-repost:' + t.id : t.id,
      ownerId: me.id,
      authorId: t.author.id,
      author: t.author.screen_name,
      action: repost ? 'unrepost' : 'delete',
      date,
      dateBasis: repost ? 'original' : 'post',
      text: typeof t.raw_text?.text === 'string' && t.raw_text.text.length <= 100000 ? t
        .raw_text.text : t.text,
      reply: repost ? null : t.replying_to === null ? false : t.replying_to ? true : null,
      // A returned quote or tombstone confirms a quote. Absence does not prove
      // that X has no quote (FxTwitter may omit unavailable quoted posts).
      quote: t.quote == null ? null : typeof t.quote === 'object' ? true : null,
      media: ml ? ml.length > 0 : null,
      mediaCount: ml?.length ?? null,
      images: ml ? ml.filter(x => x.type === 'photo').length : null,
      videos: ml ? ml.filter(x => x.type === 'video').length : null,
      gifs: ml ? ml.filter(x => x.type === 'gif').length : null,
      likes: n(t.likes),
      reposts: n(t.reposts),
      replies: n(t.replies),
      quotes: n(t.quotes),
      bookmarks: n(t.bookmarks),
      views: n(t.views),
      lang: typeof t.lang === 'string' ? t.lang : null,
      urls: facets.length && urls.length === facets.length ? urls :
        textEntities(preview.displayText, 'urls'),
      hashtags: fxEntities(raw, preview.displayText, allFacets, 'hashtags'),
      mentions: fxEntities(raw, preview.displayText, allFacets, 'mentions'),
      pinned: null,
      observedAt: Date.now(),
      external: true
    });
  }
  const cursor = d.results.length ? (d.cursor?.bottom ?? null) : null;
  requireOK(cursor === null || typeof cursor === 'string' && cursor.length <= 8192, '不正なカーソル');
  return {
    rows,
    cursor,
    unsupported: d.results.length - rows.length
  };
}
export function fxPopup({
  popup,
  me,
  speed,
  onPage,
  onWait = () => {},
  can,
  initialCursor = null,
  withReplies = true
}) {
  return new Promise((resolve, reject) => {
    const nonce = crypto.randomUUID();
    let started = false,
      pending = false,
      finished = false,
      timeout, interval;
    const finish = (err, result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      clearInterval(interval);
      window.removeEventListener('message', receive);
      try {
        popup.close()
      } catch {}
      err ? reject(err) : resolve(result);
    };
    const arm = (retryAt = Date.now()) => {
      clearTimeout(timeout);
      const delay = Math.min(2_147_483_647, Math.max(0, retryAt - Date.now()) + 45000);
      timeout = setTimeout(() => finish(Error('FxTwitterの応答がタイムアウトしました')), delay);
    };

    function send(type, extra = {}) {
      popup.postMessage({
        type,
        nonce,
        ...extra
      }, FX_ORIGIN)
    }
    async function receive(e) {
      if (e.origin !== FX_ORIGIN || e.source !== popup) return;
      const d = e.data;
      if (d?.type === 'XC_FX_READY' && !started) {
        started = true;
        send('XC_FX_START', {
          handle: me.handle,
          userId: me.id,
          withReplies,
          speed,
          cursor: initialCursor
        });
        arm();
        return;
      }
      if (!started || d?.nonce !== nonce || pending) return;
      if (d.type === 'XC_FX_WAIT') {
        if (Number.isFinite(d.retryAt) && d.retryAt > Date.now()) {
          arm(d.retryAt);
          onWait(d.retryAt);
        }
        return;
      }
      if (d.type === 'XC_FX_ERROR') {
        const err = Error('FxTwitter取得停止: ' + String(d.message).slice(0, 350));
        if (d.status === 429 || /HTTP 429/.test(err.message)) {
          err.rateLimited = true;
          err.service = 'FxTwitter';
          err.retryAt = Number.isFinite(d.retryAt) && d.retryAt > Date.now() ? d.retryAt :
            null;
        }
        finish(err);
        return;
      }
      if (d.type === 'XC_FX_DONE') {
        finish(null, d.reason);
        return;
      }
      if (d.type === 'XC_FX_PAGE') {
        pending = true;
        try {
          requireOK(can(), '停止しました');
          await onPage(parseFxPage(d.page, me));
          pending = false;
          send('XC_FX_ACK');
          arm();
        } catch (err) {
          finish(err);
        }
      }
    }
    window.addEventListener('message', receive);
    interval = setInterval(() => {
      if (!can() || popup.closed) finish(Error(!can() ? '停止しました' : '取得タブが閉じられました'));
    }, 250);
    arm();
    send('XC_FX_PING');
  });
}
