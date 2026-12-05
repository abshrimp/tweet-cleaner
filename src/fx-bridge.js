'use strict';
const X = 'https://x.com',
  status = document.getElementById('status');
const progress = document.getElementById('progress');
const phase = (state, text) => {
  if (progress) progress.setAttribute('data-state', state);
  status.textContent = text;
};
let running = false,
  stopped = false,
  ack = null,
  nonce = null;
const ac = new AbortController();
const tell = (type, extra = {}) => window.opener?.postMessage({
  type,
  nonce,
  ...extra
}, X);
const ready = () => tell('XC_FX_READY');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// FxEmbed API v2 documents 1,000 requests/minute per IP.
// A 65 ms start-to-start minimum leaves a small margin (~923/minute).
// https://docs.fxembed.com/api/introduction/#rate-limiting
const MIN_REQUEST_INTERVAL_MS = 65;
const INITIAL_RETRY_DELAY_MS = 10_000;
const MAX_FALLBACK_DELAY_MS = 900_000;

function retryDelay(headers, failures, now = Date.now()) {
  const raw = headers?.get?.('retry-after')?.trim();
  if (raw) {
    const milliseconds = /^\d+$/.test(raw)
      ? Number(raw) * 1000
      : Date.parse(raw) - now;
    if (Number.isFinite(milliseconds) && milliseconds >= 0) {
      return Math.max(1000, milliseconds);
    }
  }
  return Math.min(MAX_FALLBACK_DELAY_MS, INITIAL_RETRY_DELAY_MS * 2 ** Math.min(failures - 1, 7));
}

async function waitForRateLimit(delay) {
  const retryAt = Date.now() + delay;
  phase('waiting', 'FxTwitterのレート制限により待機中');
  while (!stopped && Date.now() < retryAt) {
    // Keep the opener informed, even during long server-directed waits.
    tell('XC_FX_WAIT', { retryAt });
    await pause(Math.min(1000, retryAt - Date.now()));
  }
}
document.getElementById('stop').onclick = () => {
  stopped = true;
  ac.abort();
  ack?.();
};
window.addEventListener('message', async e => {
  if (e.origin !== X || e.source !== window.opener) return;
  const d = e.data;
  if (d?.type === 'XC_FX_PING') {
    ready();
    return;
  }
  if (d?.type === 'XC_FX_ACK' && d.nonce === nonce) {
    ack?.();
    return;
  }
  if (running || d?.type !== 'XC_FX_START' || !(/^[A-Za-z0-9_]{1,15}$/.test(d.handle)) || !(
      /^[a-f0-9-]{36}$/.test(d.nonce))) return;
  running = true;
  nonce = d.nonce;
  phase('running', '取得を開始しています…');
  try {
    // Numeric IDs remain stable after a handle change. Older callers can still use a handle.
    const identifier = typeof d.userId === 'string' && /^\d{1,25}$/.test(d.userId) ? 'id:' + d
      .userId : d.handle;
    const withReplies = d.withReplies !== false;
    let cursor = typeof d.cursor === 'string' && d.cursor.length <= 8192 ? d.cursor : null;
    const seen = new Set(cursor ? [cursor] : []);
    let total = 0;
    let lastRequestStarted = -Infinity;
    let failures = 0;
    // Follow the returned cursor until the timeline ends or the user stops.
    for (let i = 0; !stopped;) {
      phase('running', total + '件受信 · ' + (i + 1) + 'ページ目を取得中');
      const u = new URL('https://api.fxtwitter.com/2/profile/' + identifier + '/statuses');
      u.searchParams.set('count', '100');
      // An empty with_replies value is truthy according to the API spec, so omit for originals.
      if (withReplies) u.searchParams.set('with_replies', 'true');
      if (cursor) u.searchParams.set('cursor', cursor);
      // Pagination is sequential; response processing and ACK time count toward the interval.
      while (performance.now() - lastRequestStarted < MIN_REQUEST_INTERVAL_MS && !stopped) {
        await pause(Math.ceil(MIN_REQUEST_INTERVAL_MS - (performance.now() - lastRequestStarted)));
      }
      if (stopped) break;
      lastRequestStarted = performance.now();
      const r = await fetch(u, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal: AbortSignal.any([ac.signal, AbortSignal.timeout(25000)])
      });
      let page = null;
      try {
        page = await r.json();
      } catch {}
      if (r.status === 429) {
        failures += 1;
        await waitForRateLimit(retryDelay(r.headers, failures));
        continue;
      }
      if (!r.ok) {
        const mode = withReplies ? '返信を含む' : '通常投稿のみ';
        const detail = page && typeof page === 'object' ? ' / API code: ' + (Number.isInteger(
          page.code) ? page.code : '不明') + (Array.isArray(page.results) ? ' / results: ' +
          page.results.length : '') : ' / JSON応答なし';
        const hint = r.status === 404 ?
          '。ユーザー未検出または空のタイムライン（API側の障害も考えられます）。' + (withReplies ?
            '「投稿の種類 → 通常・引用投稿」を指定して取得を試せます。' : '') : '。自動再送しません。';
        const err = Error('HTTP ' + r.status + '（今回' + (i + 1) + 'ページ目・' + mode + (cursor ?
          '・カーソルあり' : '') + '）' + detail + hint);
        err.status = r.status;
        throw err;
      }
      if (page?.code !== 200 || !Array.isArray(page.results) || page.results.length > 500)
        throw Error('不明なレスポンス（HTTP ' + r.status + '）');
      failures = 0;
      total += page.results.length;
      // Keep the current progress label while the opener saves this page.
      // Switching briefly to a longer saving message causes visible layout shifts.
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          ack = null;
          reject(Error('受信確認タイムアウト'));
        }, 30000);
        ack = () => {
          clearTimeout(timer);
          ack = null;
          resolve();
        };
        tell('XC_FX_PAGE', {
          page
        });
      });
      if (stopped) break;
      i += 1;
      const next = page.cursor?.bottom;
      if (!next || !page.results.length) {
        phase('done', total + '件受信 · 取得完了');
        tell('XC_FX_DONE', {
          reason: 'end'
        });
        return;
      }
      if (typeof next !== 'string' || next.length > 8192 || seen.has(next)) throw Error(
        'カーソルが循環または不正');
      seen.add(next);
      cursor = next;
    }
    phase('stopped', total + '件受信 · 停止しました');
    tell('XC_FX_DONE', { reason: 'stop' });
  } catch (e) {
    if (stopped) {
      phase('stopped', '取得を停止しました');
      tell('XC_FX_DONE', {
        reason: 'stop'
      });
    } else {
      phase('error', '取得停止: ' + e.message);
      tell('XC_FX_ERROR', {
        message: e.message,
        status: e.status ?? null,
        retryAt: e.retryAt ?? null
      });
    }
  }
});
if (window.opener) {
  ready();
} else status.textContent = 'ツイ消しツールから開いてください。';
