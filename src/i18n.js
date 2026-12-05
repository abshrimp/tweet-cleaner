// UI-only localization; never translate user text, search values, or URLs.
function makeI18n(scope, storageKey, initial) {
  const catalog = __TRANSLATIONS__,
    supported = ['ja', 'en', 'ko', 'zh'];
  const normalize = x => {
    const k = String(x || '').toLowerCase().split(/[-_]/)[0];
    return supported.includes(k) ? k : null
  };
  let saved;
  try {
    saved = localStorage.getItem(storageKey)
  } catch {}
  let lang = normalize(initial) || normalize(saved) || (navigator.languages || [navigator.language])
    .map(normalize).find(Boolean) || 'en';
  const originals = new WeakMap(),
    attrs = new WeakMap();
  let observer;
  const longKeys = Object.keys(catalog).filter(x => x.length >= 10).sort((a, b) => b.length - a
    .length);
  const lookup = (s) => catalog[s]?.[supported.indexOf(lang) - 1] ?? s;

  function tr(value) {
    let s = String(value ?? '');
    if (lang === 'ja') return s;
    const k = s.trim();
    if (!k || !/[\u3000-\u30ff\u3400-\u9fff]/.test(k)) return s;
    let result = lookup(k);
    if (result !== k) return s.replace(k, result);
    const table = [
      [/^(\d+)件を削除$/, ['Delete $1', ' $1개 삭제', '删除 $1 条']],
      [/^(\d+)件$/, ['$1 posts', '$1개', '$1 条']],
      [/取得完了。/g, ['Fetching complete. ', '가져오기 완료. ', '获取完成。']],
      [/^(\d+)件取得しました。/, ['Fetched $1 posts. ', '$1개를 가져왔습니다. ', '已获取 $1 条。']],
      [/^(\d+)件が条件に一致（取得済みの投稿から）/, ['$1 matching posts (from fetched posts)',
        '$1개 게시물이 조건에 일치(가져온 게시물 중)', '已获取的帖子中有 $1 条符合条件'
      ]],
      [/(\d+)件が条件に一致。/g, ['$1 matching posts. ', '$1개가 조건에 일치합니다. ', '$1 条符合条件。']],
      [/再取得で見つからなかった\s*(\d+)件を(?:一覧から)?除外しました。/g, ['Removed $1 posts not found during refresh. ',
        '다시 가져올 때 찾지 못한 게시물 $1개를 제외했습니다. ', '已移除重新获取时未找到的 $1 条帖子。'
      ]],
      [/取得済みの投稿 (\d+)件を表示しています/g, ['Showing $1 saved posts', '$1개의 저장된 게시물 표시 중',
        '正在显示 $1 条已保存的帖子'
      ]],
      [/このブラウザに (\d+)件保存中/g, ['$1 posts saved in this browser', '이 브라우저에 $1개 저장됨',
        '此浏览器已保存 $1 条']],
      [/結果不明 (\d+)件/g, ['$1 unknown outcomes', '결과 불명 $1개', '$1 条结果未知']],
      [/投稿の削除 (\d+)件/g, ['Delete $1 posts', '게시물 $1개 삭제', '删除 $1 条帖子']],
      [/リポスト解除 (\d+)件/g, ['Undo $1 reposts', '리포스트 $1개 취소', '取消 $1 条转发']],
      [/先頭20件を表示（残り(\d+)件は一覧で確認できます）/g, ['Showing first 20 (see $1 more in the list)',
        '처음 20개 표시(나머지 $1개는 목록에서 확인)', '显示前20条（其余 $1 条可在列表中查看）'
      ]],
      [/取得中 · (\d+)件/g, ['Fetching · $1 posts', '가져오는 중 · $1개', '获取中 · $1 条']],
      [/公開投稿を取得中 · (\d+)件/g, ['Fetching public posts · $1', '공개 게시물 가져오는 중 · $1개',
        '获取公开帖子 · $1 条']],
      [/削除中 · /g, ['Deleting · ', '삭제 중 · ', '删除中 · ']],
      [/(\d+)件の成功を確認しました。/g, ['$1 successful. ', '$1개 성공을 확인했습니다. ', '已确认 $1 条成功。']],
      [/(\d+)件の成功を確認。/g, ['$1 successful. ', '$1개 성공 확인. ', '已确认 $1 条成功。']],
      [/(\d+)件受信 · (\d+)ページ目を取得中/g, ['$1 received · fetching page $2', '$1개 수신 · $2페이지 가져오는 중',
        '已接收 $1 条 · 正在获取第 $2 页'
      ]],
      [/(\d+)件受信 · (\d+)ページ目を保存中（重複・対象外を含む）/g, [
        '$1 received · saving page $2 (including duplicates and excluded posts)',
        '$1개 수신 · $2페이지 저장 중(중복·제외 포함)', '已接收 $1 条 · 正在保存第 $2 页（含重复和排除项）'
      ]],
      [/(\d+)件受信/g, ['$1 received', '$1개 수신', '已接收 $1 条']],
      [/50ページに達しました。もう一度押すと続きを取得します。/g, ['Reached 50 pages. Press again to continue. ',
        '50페이지에 도달했습니다. 다시 누르면 계속합니다. ', '已达到50页。再次点击继续获取。'
      ]],
      [/（日本時間）以降に、制限解除を確認して手動で再開してください。/g, [
        ' (Japan time). Check that the limit has lifted before resuming manually.',
        ' (일본 시간) 이후 제한 해제를 확인하고 직접 재개하세요.', '（日本时间）之后确认限制解除，再手动继续。'
      ]],
      [/残りの処理は停止しました。結果不明の投稿は自動再送しません。Xで状態を確認してください。/g, [
        'Remaining work stopped. Unknown outcomes are not retried; check X.',
        '남은 처리를 중지했습니다. 결과 불명 게시물은 재시도하지 않습니다. X에서 확인하세요.', '剩余操作已停止。结果未知的帖子不会自动重试，请在 X 中确认。'
      ]],
      [/。結果不明の投稿は再送しません。Xで確認してください/g, ['. Unknown outcomes are not retried. Check X.',
        '。결과 불명 게시물은 재시도하지 않습니다. X에서 확인하세요.', '。结果未知的帖子不会重试，请在 X 中确认。'
      ]],
      [/元投稿 (?=\d)/g, ['Original post ', '원 게시물 ', '原帖 ']],
      [/^(投稿|返信|リポスト|引用) · /g, [null, null, null]],
      [/取得停止: /g, ['Fetch stopped: ', '가져오기 중지: ', '获取停止：']],
      [/から必要なAPI定義を取得できません: /g, [': missing required API definitions: ', ': 필요한 API 정의 없음: ',
        '：缺少所需 API 定义：'
      ]],
      [/には0以上の(整数|数値)を入力してください/g, [': enter a nonnegative number', ': 0 이상의 수를 입력하세요', '：请输入非负数']]
    ];
    for (const [r, v] of table) {
      if (v[0] === null) {
        s = s.replace(r, (_, a) => lookup(a) + ' · ');
        continue;
      }
      s = s.replace(r, v[supported.indexOf(lang) - 1]);
    }
    // Replace longer complete UI messages in composed status strings; never on arbitrary user text.
    for (const key of longKeys) {
      if (s.includes(key)) s = s.split(key).join(lookup(key));
    }
    return s;
  }

  function excluded(e) {
    return !e || !!e.closest('script,style,textarea,code,.txt:not(.none),.chip,[data-no-i18n]');
  }

  function render() {
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (excluded(n.parentElement)) continue;
      const prev = originals.get(n),
        raw = prev && n.data === prev[1] ? prev[0] : n.data,
        out = tr(raw);
      originals.set(n, [raw, out]);
      if (n.data !== out) n.data = out;
    }
    for (const e of scope.querySelectorAll('[aria-label],[title],[placeholder],img[alt]')) {
      if (excluded(e) || e.matches('img,input[type=checkbox][id^=sel]') || e.closest(
          '.row .row-content')) continue;
      const map = attrs.get(e) || {};
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) {
        const v = e.getAttribute(a);
        if (v === null) continue;
        const prev = map[a],
          raw = prev && v === prev[1] ? prev[0] : v,
          out = tr(raw);
        map[a] = [raw, out];
        if (v !== out) e.setAttribute(a, out);
      }
      attrs.set(e, map);
    }
  }

  function start() {
    render();
    observer = new MutationObserver(render);
    observer.observe(scope, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-label', 'title', 'placeholder', 'alt']
    });
  }

  function set(k) {
    if (!supported.includes(k)) return;
    lang = k;
    try {
      localStorage.setItem(storageKey, k)
    } catch {}
    render();
  }
  return {
    tr,
    render,
    start,
    set,
    get lang() {
      return lang
    },
    stop: () => observer?.disconnect()
  };
}
