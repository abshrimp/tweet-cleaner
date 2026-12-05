import {
  requireOK,
  idOK,
  jobKey,
  matchesRow
} from "./core.mjs";
export const TIMELINE_PARSER_REV = 3;
export const CACHE_TTL = 15 * 60 * 1000;
export function emptyCache() {
  return {
    rows: {},
    jobs: {},
    settings: {
      speed: 'normal'
    },
    savedAt: 0
  };
}
export async function openCache(account) {
  requireOK(idOK(account), 'アカウントIDが不正');
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('x-cleanup-relay-v3', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('accounts');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error('保存領域が使用中です'));
  });

  function tx(mode, action) {
    return new Promise((resolve, reject) => {
      const t = db.transaction('accounts', mode),
        r = action(t.objectStore('accounts'));
      t.oncomplete = () => resolve(r.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error ?? Error('保存失敗'));
    });
  }
  return {
    load: async () => await tx('readonly', s => s.get(account)) ?? emptyCache(),
    save: async state => tx('readwrite', s => s.put(state, account)),
    clear: async () => tx('readwrite', s => s.delete(account)),
    close: () => db.close()
  };
}
export function ingest(cache, job, page, now = Date.now()) {
  const key = jobKey(job);
  const state = cache.jobs[key] ?? {
    cursor: null,
    seen: [],
    complete: false,
    at: now,
    pages: 0
  };
  trackRefresh(state, job, page, now);
  const reposts = new Map(Object.values(cache.rows).filter(r => r.action === 'unrepost').map(r => [r
    .ownerId + ':' + r.id, r
  ]));
  for (const r of page.rows) {
    const logical = r.ownerId + ':' + r.id;
    const old = r.action === 'unrepost' ? reposts.get(logical) ?? cache.rows[r.wrapperId] : cache
      .rows[r.wrapperId];
    if (old?.done || old?.uncertain) continue;
    if (old && r.external && !old.external && now - old.observedAt < CACHE_TTL) continue;
    if (old && old.wrapperId !== r.wrapperId) delete cache.rows[old.wrapperId];
    const next = {
      ...r,
      ...(r.external && r.action === 'unrepost' && old?.date && (!old.external || old
        .dateBasis === 'repost') ? {
        date: old.date,
        dateBasis: 'repost'
      } : {}),
      ...(old?.pinned === true && r.pinned === null ? {
        pinned: true
      } : {}),
      ...(r.external && r.action === 'unrepost' && old && !old.external ? {
        knownWrapperId: old.wrapperId
      } : r.external && old?.knownWrapperId ? {
        knownWrapperId: old.knownWrapperId
      } : {})
    };
    cache.rows[r.wrapperId] = next;
    if (r.action === 'unrepost') reposts.set(logical, next);
  }
  delete state.boundary;
  state.pages++;
  state.unsupported = (state.unsupported ?? 0) + (page.unsupported ?? 0);
  state.at = now;
  if (page.cursor && state.seen.includes(page.cursor)) {
    state.blocked = true;
    state.cursor = null;
  } else {
    state.cursor = page.cursor;
    state.complete = !page.cursor;
    state.terminated = page.terminated === true;
    if (page.cursor) state.seen.push(page.cursor);
  }
  cache.jobs[key] = state;
  cache.savedAt = now;
  return state;
}

// Coverage describes what the browser has collected, not an assertion about X's entire history.
// Only complete, unrestricted chronological jobs cover an entire available timeline.
export function coverageNotice(cache, filter, me, now = Date.now()) {
  const jobs = Object.entries(cache.jobs ?? {});
  if (!jobs.length && !Object.values(cache.rows ?? {}).some(r => !r.done && !r.uncertain))
return '';
  const kinds = {
    all: ['posts', 'replies', 'reposts'],
    nonrepost: ['posts', 'replies'],
    nonreply: ['posts', 'reposts'],
    nonpost: ['replies', 'reposts']
  } [filter.kind] ?? [filter.kind];
  const full = {
    posts: 'UserOriginalsTimeline',
    replies: 'UserRepliesTimeline',
    reposts: 'UserRepostsTimeline'
  };
  const finished = kind => jobs.some(([key, state]) => {
    if (!state?.complete || state.blocked || state.boundary || state.cursor || state
      .unsupported > 0 || now - state.at > CACHE_TTL) return false;
    try {
      const [name, v] = JSON.parse(key);
      if (v.userId !== me.id || v.sortByMostLiked || v.rawQuery || v.from || v.to ||
          v.minLikes || v.maxLikes) return false;
      // FxPublic with replies covers the public timeline, not X's entire history.
      // The originals-only route cannot establish coverage for replies or reposts.
      if (name === 'FxPublic') return v.withReplies === true || kind === 'posts' && v.withReplies === false;
      return name === full[kind];
    } catch {
      return false;
    }
  });
  if (kinds.every(finished)) return '';
  return '未取得の投稿がある可能性があります。';
}

// Warn even if date filters hide the affected cached reposts.
export function repostDateNotice(cache, filter, me) {
  if (!filter || !me) return '';
  const temporal = filter.from != null || filter.to != null || [...(filter.rules ?? []), ...(filter
    .excludeRules ?? [])].some(r => ['time', 'age', 'month', 'weekday', 'hour'].includes(r.field));
  if (!temporal || !Object.values(cache.rows ?? {}).some(r => r.ownerId === me.id && !r.done && !r
      .uncertain && r.external && r.action === 'unrepost')) return '';
  return 'リポスト日時が不明な場合は、元投稿の日時で絞り込みます。';
}

// Explicit collection starts again at the head after a completed scan; unfinished jobs
// still resume their cursor during its existing validity period.
// A cursor belongs to the exact API operation and query, never merely a UI filter.
export function resumableCollection(cache, job, now = Date.now()) {
  const state = cache.jobs[jobKey(job)];
  return !!(state?.cursor && !state.complete && !state.blocked && !state.boundary && Number
    .isFinite(state.at) && now - state.at <= CACHE_TTL);
}
export function prepareCollection(cache, jobs, resume, now = Date.now()) {
  for (const job of jobs)
    if (!resume || !resumableCollection(cache, job, now)) delete cache.jobs[jobKey(job)];
}
export function beginCollection(cache, job, now = Date.now()) {
  const key = jobKey(job),
    state = cache.jobs[key];
  if (state && (state.complete || state.blocked || state.boundary || now - state.at > CACHE_TTL)) {
    delete cache.jobs[key];
    return null;
  }
  return state ?? null;
}

function refreshScope(job, r) {
  if (r.ownerId !== job.vars.userId) return false;
  switch (job.op) {
    case 'UserOriginalsTimeline':
      return r.action === 'delete' && r.reply === false;
    case 'UserRepliesTimeline':
      return r.action === 'delete' && r.reply === true;
    case 'UserRepostsTimeline':
      return r.action === 'unrepost' && (!r.external || r.dateBasis === 'repost');
      // Fx timelines can reconcile own posts from either cache source.
      // Reposts lack reliable repost timestamps and are excluded.
    case 'FxPublic':
      return r.action === 'delete' && r.authorId === r.ownerId &&
        (r.reply === false || job.vars.withReplies === true);
    default:
      return false;
  }
}

function logicalRefreshId(r) {
  return r.action + ':' + r.id;
}

function trackRefresh(state, job, page, now) {
  if (!['UserOriginalsTimeline', 'UserRepliesTimeline', 'UserRepostsTimeline', 'FxPublic'].includes(
      job.op) || job.vars.sortByMostLiked || job.vars.rawQuery || job.vars.from || job.vars.to ||
    job.vars.minLikes || job.vars.maxLikes) return;
  if (!state.refresh && state.pages === 0) state.refresh = {
    started: now,
    ids: {},
    oldest: null,
    newest: null,
    ordered: true,
    last: null
  };
  const t = state.refresh;
  if (!t) return;
  for (const r of page.rows) {
    if (r.ownerId !== job.vars.userId) continue;
    const id = logicalRefreshId(r),
      duplicate = Object.hasOwn(t.ids, id);
    t.ids[id] = true;
    if (!refreshScope(job, r) || r.pinned === true || duplicate) continue;
    const d = Date.parse(r.date ?? '');
    if (!Number.isFinite(d)) {
      t.ordered = false;
      continue;
    }
    if (t.last !== null && d > t.last) t.ordered = false;
    t.last = d;
    t.oldest = t.oldest === null ? d : Math.min(t.oldest, d);
    t.newest = t.newest === null ? d : Math.max(t.newest, d);
  }
}
// Only reconcile validated chronological coverage. For partial scans the oldest
// observed timestamp is an exclusive boundary: more rows may share it on the next page.
// Remove only from cache (not on X); later results may restore a row.
export function reconcileRefresh(cache, job, filter, me, {
  confirmedEnd = false,
  partial = false
} = {}) {
  const state = cache.jobs[jobKey(job)],
    t = state?.refresh;
  const full = confirmedEnd && state?.complete && !state.cursor && !state.boundary;
  if ((!full && !partial) || !state || state.blocked || state.unsupported > 0 || !t?.ordered || t
    .oldest === null || t.newest === null) return 0;
  let removed = 0;
  for (const [key, r] of Object.entries(cache.rows)) {
    if (r.ownerId !== me.id || !refreshScope(job, r) || r.done || r.uncertain || r.pinned ===
      true || Object.hasOwn(t.ids, logicalRefreshId(r)) || r.observedAt > t.started || !matchesRow(
        r, filter)) continue;
    const d = Date.parse(r.date ?? '');
    // A tracked refresh starts at the head. Do not infer absence beyond the
    // oldest observed result or the scan start; timelines may truncate history.
    const upper = t.started;
    if (!Number.isFinite(d) || d < t.oldest || (!full && d === t.oldest) || d > upper) continue;
    delete cache.rows[key];
    removed++;
  }
  if (full) delete state.refresh;
  return removed;
}
