import {
  OPS,
  queryOK,
  parseLiteral,
  validateRegistry,
  requireOK
} from './core.mjs';
// Field toggles are request-specific, not necessarily feature switches.
const TOGGLE_DEFAULTS = {
  isDelegate: false,
  withPayments: false,
  withDmBlocks: false,
  withAuxiliaryUserLabels: false,
  withArticleRichContentState: false,
  withArticlePlainText: false,
  withArticleSummaryText: false,
  withArticleVoiceOver: false,
  withGrokAnalyze: false,
  withDisallowedReplyControls: false,
  withGrokTranslatedBio: true
};
// This switch is declared in the bundle but absent even in the upstream InitialState.
// twitter-openapi's placeholder.json supplies false. Prefer a live value when present.
const FEATURE_FALLBACKS = {
  responsive_web_made_on_x_label_enabled: false
};
const safeKey = k => typeof k === 'string' && /^[a-zA-Z_][a-zA-Z0-9_]{0,199}$/.test(k) && ![
  '__proto__', 'constructor', 'prototype'
].includes(k);
// Read only the featureSwitch configuration; never export or store the initial state.
export function initialFeatures(state) {
  const f = state?.featureSwitch;
  const values = Object.create(null);
  for (const config of [f?.defaultConfig, f?.user?.config, f?.debug]) {
    if (!config || typeof config !== 'object') continue;
    for (const [k, entry] of Object.entries(config)) {
      if (!safeKey(k)) continue;
      const v = entry && typeof entry === 'object' ? entry.value : entry;
      if (v === true || v === 'true' || v === '!0') values[k] = true;
      else if (v === false || v === 'false' || v === '!1') values[k] = false;
      else delete values[k];
    }
  }
  return values;
}
// The extension runs in an isolated world. Read the original inline JSON assignment
// without executing a script or passing the full state to another origin.
export function stateFromScripts(scripts) {
  for (const text of scripts) {
    if (typeof text !== 'string' || text.length > 20000000) continue;
    const m = /\bwindow\.__INITIAL_STATE__\s*=\s*(?=\{)/.exec(text);
    if (!m) continue;
    const start = m.index + m[0].length;
    let depth = 0,
      quote = '',
      escaped = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (quote) {
        if (escaped) escaped = false;
        else if (c === '\\') escaped = true;
        else if (c === quote) quote = '';
        continue;
      }
      if (c === '"' || c === "'") {
        quote = c;
        continue;
      }
      if (c === '{') depth++;
      else if (c === '}' && !--depth) {
        const raw = text.slice(start, i + 1);
        try {
          return JSON.parse(raw);
        } catch {
          try {
            return parseLiteral(raw).result;
          } catch {
            break;
          }
        }
      }
    }
  }
  return null;
}
export function readInitialFeatures() {
  const state = globalThis.__INITIAL_STATE__ ?? stateFromScripts([...document.scripts].filter(s => !
    s.src).map(s => s.textContent));
  return initialFeatures(state);
}
export function mainURL(scripts) {
  const urls = [...new Set(scripts)].filter(u => typeof u === 'string' &&
    /^https:\/\/abs\.twimg\.com\/responsive-web\/client-web\/main\.[a-zA-Z0-9_-]+\.js$/.test(u));
  requireOK(urls.length === 1, '現在のWebpack main.jsを一意に特定できません。Xを再読み込みしてください。');
  return urls[0];
}
export function extractMain(js) {
  requireOK(typeof js === 'string' && js.length <= 20000000, 'main.jsのサイズが不正です');
  const ids = new Map(),
    defs = new Map(),
    diagnostics = [];
  const re =
    /\{\s*(?:queryId|["']queryId["'])\s*:\s*["']([\w-]+)["']\s*,\s*(?:operationName|["']operationName["'])\s*:\s*["']([\w]+)["']|\{\s*(?:operationName|["']operationName["'])\s*:\s*["']([\w]+)["']\s*,\s*(?:queryId|["']queryId["'])\s*:\s*["']([\w-]+)["']/g;
  for (const m of js.matchAll(re)) {
    const id = m[1] ?? m[4],
      op = m[2] ?? m[3];
    if (!queryOK(id)) continue;
    if (!ids.has(op)) ids.set(op, new Set());
    ids.get(op).add(id);
    if (!OPS.includes(op)) continue;
    try {
      const d = parseLiteral(js.slice(m.index, m.index + 40000)).result;
      const meta = d.metadata;
      requireOK(d.queryId === id && d.operationName === op && d.operationType === (['DeleteTweet',
        'DeleteRetweet'
      ].includes(op) ? 'mutation' : 'query'), '操作種別不明');
      requireOK(Array.isArray(meta?.featureSwitches) && Array.isArray(meta?.fieldToggles),
        'メタデータなし');
      requireOK([...meta.featureSwitches, ...meta.fieldToggles].every(safeKey), '不正なフラグ名');
      const v = {
        id,
        featureKeys: [...new Set(meta.featureSwitches)],
        toggleKeys: [...new Set(meta.fieldToggles)]
      };
      if (defs.has(op) && JSON.stringify(defs.get(op)) !== JSON.stringify(v)) {
        defs.set(op, null);
        diagnostics.push(op + ': 定義衝突');
      } else defs.set(op, v);
    } catch (e) {
      diagnostics.push(op + ': ' + e.message);
    }
  }
  const operations = {};
  for (const [op, v] of defs)
    if (v && ids.get(op).size === 1) operations[op] = v;
    else diagnostics.push(op + ': 複数候補');
  return {
    definitions: operations,
    total: ids.size,
    diagnostics,
    detected: [...ids].filter(([op]) => OPS.includes(op)).map(([op, values]) => ({
      op,
      ids: [...values]
    }))
  };
}
export function resolveMain(record, flags) {
  const operations = {},
    diagnostics = [...record.diagnostics],
    fallbackFeatures = new Set();
  for (const [op, d] of Object.entries(record.definitions)) {
    try {
      requireOK(OPS.includes(op) && queryOK(d.id) && Array.isArray(d.featureKeys) && Array.isArray(d
        .toggleKeys) && [...d.featureKeys, ...d.toggleKeys].every(safeKey), '保存された定義が不正');
      const missingFeatures = [],
        missingToggles = [];
      const features = Object.fromEntries(d.featureKeys.flatMap(k => {
        if (Object.hasOwn(flags, k) && typeof flags[k] === 'boolean') return [
          [k, flags[k]]
        ];
        if (Object.hasOwn(FEATURE_FALLBACKS, k)) {
          fallbackFeatures.add(k);
          return [
            [k, FEATURE_FALLBACKS[k]]
          ];
        }
        missingFeatures.push(k);
        return [];
      }));
      const fieldToggles = Object.fromEntries(d.toggleKeys.flatMap(k => {
        if (Object.hasOwn(TOGGLE_DEFAULTS, k)) return [
          [k, TOGGLE_DEFAULTS[k]]
        ];
        missingToggles.push(k);
        return [];
      }));
      requireOK(!missingFeatures.length && !missingToggles.length, [missingFeatures.length ?
        'Feature flagsの値を確認できません: ' + missingFeatures.join(', ') : '', missingToggles.length ?
        '未対応Field toggles: ' + missingToggles.join(', ') : ''
      ].filter(Boolean).join(' / '));
      operations[op] = {
        id: d.id,
        features,
        fieldToggles
      };
    } catch (e) {
      diagnostics.push(op + ': ' + e.message);
    }
  }
  return {
    ...record,
    diagnostics,
    fallbackFeatures: [...fallbackFeatures],
    registry: validateRegistry({
      schema: 3,
      operations
    })
  };
}
async function registryDB(mode, action) {
  const db = await new Promise((resolve, reject) => {
    const r = indexedDB.open('x-cleanup-webpack-definitions-v3', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('definitions');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(Error('定義保存領域が使用中'));
  });
  try {
    return await new Promise((resolve, reject) => {
      const t = db.transaction('definitions', mode),
        r = action(t.objectStore('definitions'));
      t.oncomplete = () => resolve(r.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  } finally {
    db.close();
  }
}
export async function discoverMain({
  scripts,
  fetcher,
  flags = readInitialFeatures(),
  force = false,
  load = () => registryDB('readonly', s => s.get('current')),
  save = r => registryDB('readwrite', s => s.put(r, 'current'))
}) {
  const url = mainURL(scripts);
  if (!force) {
    try {
      const old = await load();
      if (old?.url === url && old.parserVersion === 3) {
        const resolved = resolveMain({
          ...old,
          source: 'cache'
        }, flags);
        requireOK(resolved.registry.operations.Viewer, 'Viewerなし');
        return resolved;
      }
    } catch {}
  }
  const res = await fetcher(url, {
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: force ? 'reload' : 'default',
    signal: AbortSignal.timeout(20000)
  });
  requireOK(res.ok, 'main.js HTTP ' + res.status);
  const r = extractMain(await res.text());
  const record = {
    ...r,
    url,
    parserVersion: 3,
    savedAt: Date.now(),
    source: 'main.js'
  };
  const resolved = resolveMain(record, flags);
  requireOK(resolved.registry.operations.Viewer, 'Viewer定義が取得できません（' + r.total + '操作）: ' +
    resolved.diagnostics.join(' / '));
  try {
    await save(record);
  } catch {
    resolved.source = 'main.js（メモリのみ）';
  }
  return resolved;
}
