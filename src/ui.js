function registryFingerprint(operations) {
  const str = JSON.stringify(operations);
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b, 33) ^ c;
  }
  return "webpack-v2:" + (a >>> 0).toString(16) + ":" + (b >>> 0).toString(16) + ":" + str.length;
}
(async () => {
  const HOST = 'x-cleanup-local-v3';
  if (document.getElementById(HOST)) {
    document.getElementById(HOST).shadowRoot.querySelector('button')?.focus();
    return;
  }
  const host = document.createElement('div');
  host.id = HOST;
  host.lang = 'ja';
  document.body.append(host);
  const root = host.attachShadow({
    mode: 'open'
  });

  /* ---------- Icons: one 24px stroke family ---------- */
  const ICONS = {
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 1 1 .8-8.9A6 6 0 0 1 19 10.5 3.8 3.8 0 0 1 18 18"/><path d="M12 12v8M9 17l3 3 3-3"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    filter: '<path d="M4 5h16l-6 7.5V19l-4 2v-8.5z"/>',
    ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    sort: '<path d="M8 4v16m-4-4 4 4 4-4M16 20V4m-4 4 4-4 4 4"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5H5V5h5"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
    repost: '<path d="M17 3l3 3-3 3M4 12V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 12v3a3 3 0 0 1-3 3H4"/>',
    reply: '<path d="M9 15 4 10l5-5M4 10h9a7 7 0 0 1 7 7v2"/>',
    post: '<path d="M4 5h16v11H9l-5 4z"/>',
    quote: '<path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5"/>',
    image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M20.5 16l-5-5-9 8"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    text: '<path d="M5 6h14M12 6v13"/>',
    link: '<path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2"/>',
    at: '<circle cx="12" cy="12" r="3"/><path d="M15 9v5a2 2 0 0 0 4 0v-2a7 7 0 1 0-3 6"/>',
    user: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
    globe: '<circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="3.5" ry="8"/><path d="M4 12h16"/>',
    pin: '<path d="M12 16v5M8.5 4h7l-1 6 3 3h-11l3-3z"/>',
    hash: '<path d="M5 9h14M5 15h14M10.5 4 9 20M15 4l-1.5 16"/>',
    bookmark: '<path d="M6.5 4h11v16l-5.5-3.8L6.5 20z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    alert: '<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17.3v.2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.7"/><path d="M4 4v4.7h4.7M12 8v4.5l3 2"/>',
    refresh: '<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12A8 8 0 0 1 18.3 7.1"/><path d="M18.5 3v4.3h-4.3M5.5 21v-4.3h4.3"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    json: '<path d="M8 4H7a2 2 0 0 0-2 2v3.5L3.5 12 5 14.5V18a2 2 0 0 0 2 2h1M16 4h1a2 2 0 0 1 2 2v3.5l1.5 2.5-1.5 2.5V18a2 2 0 0 1-2 2h-1"/>',
    spin: '<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/>',
    logo: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5"/><path d="M10 11.5l4 4M14 11.5l-4 4"/>'
  };
  const ic = (n, s = 20) => '<svg class="i' + (n === 'spin' ? ' spin' : '') + '" width="' + s +
    '" height="' + s +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    ICONS[n] + '</svg>';

  /* ---------- Style ---------- */
  const CSS = `
:host {
  all: initial;
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  --brand: #1DA1F2;
  --brand-ink: #0b6fae;
  --action: #0c7abf;
  --action-h: #0a679f;
  --wash: #e8f5fe;
  --wash-line: #bfe3fb;
  --ink: #0f1419;
  --sub: #536471;
  --line: #e1e8ed;
  --soft: #f5f8fa;
  --danger: #d0234f;
  --danger-h: #b51d44;
  --danger-wash: #fdecf1;
  --danger-line: #f6c3d2;
  color: var(--ink);
  font: 14px/1.5 system-ui, -apple-system, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Noto Sans CJK JP', sans-serif;
  color-scheme: light
}

* {
  box-sizing: border-box
}

[hidden] {
  display: none !important
}

button,
input,
select {
  font: inherit;
  color: inherit;
  touch-action: manipulation
}

button {
  cursor: pointer
}

button:disabled {
  cursor: not-allowed
}

h1,
h2,
p {
  margin: 0
}

.i {
  display: block;
  flex: none
}

:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px
}

.veil {
  position: absolute;
  inset: 0;
  background: #0f141980
}

.shell {
  position: absolute;
  inset: 24px;
  max-width: 960px;
  margin: auto;
  background: #fff;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 12px 48px #0f141940
}

.head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 54px;
  flex: none;
  padding: 0 8px 0 16px;
  border-bottom: 1px solid var(--line)
}

.logo {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--brand);
  color: #fff;
  display: grid;
  place-items: center;
  flex: none
}

.head h1 {
  font-size: 16px;
  font-weight: 800;
  margin-left: 2px;
  white-space: nowrap
}

.acct {
  margin-left: auto;
  color: var(--sub);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0
}

.ib {
  width: 36px;
  height: 36px;
  border: 0;
  background: none;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--sub);
  padding: 0;
  flex: none
}

.ib:hover:not(:disabled) {
  background: var(--soft);
  color: var(--ink)
}

.ib:disabled {
  opacity: .35
}

.ib[aria-expanded=true] {
  background: var(--wash);
  color: var(--brand-ink)
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: #fff;
  font-weight: 700;
  white-space: nowrap
}

.btn:hover:not(:disabled) {
  background: var(--soft)
}

.btn.pri {
  background: var(--action);
  border-color: var(--action);
  color: #fff
}

.btn.pri:hover:not(:disabled) {
  background: var(--action-h)
}

.btn.dng {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff
}

.btn.dng:hover:not(:disabled) {
  background: var(--danger-h)
}

.btn:disabled {
  background: #eef2f5;
  border-color: #eef2f5;
  color: #7b8a97
}

.ctrl {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line);
  flex: none
}

.tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  order: 2
}

.fbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  padding-top: 3px
}

.chip {
  display: inline-flex;
  align-items: center;
  height: 32px;
  border-radius: 16px;
  background: var(--wash);
  border: 1px solid var(--wash-line);
  color: #0a4f7c;
  font-size: 13px;
  font-weight: 600;
  max-width: 100%
}

.chip.ex {
  background: var(--danger-wash);
  border-color: var(--danger-line);
  color: #8f1736
}

.chip .cbtn {
  flex: 0 1 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 100%;
  border: 0;
  background: none;
  color: inherit;
  font-weight: inherit;
  padding: 0 4px 0 10px;
  min-width: 0;
  border-radius: 16px 0 0 16px
}

.chip .cbtn span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap
}

.chip .x {
  flex: none;
  width: 30px;
  height: 30px;
  border: 0;
  background: none;
  color: inherit;
  display: grid;
  place-items: center;
  border-radius: 0 16px 16px 0;
  padding: 0 4px 0 0
}

.chip button:hover:not(:disabled) {
  background: #0f14190d
}

.chip button:disabled {
  cursor: default
}

.add {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px 0 9px;
  border-radius: 16px;
  border: 1px dashed #a7b8c6;
  background: #fff;
  color: var(--sub);
  font-size: 13px;
  font-weight: 700
}

.add:hover:not(:disabled) {
  border-style: solid;
  color: var(--brand-ink);
  border-color: var(--brand)
}

.add.ex:hover:not(:disabled) {
  color: var(--danger);
  border-color: var(--danger)
}

.add[aria-expanded=true] {
  border-style: solid;
  background: var(--soft)
}

.add:disabled {
  opacity: .5
}

.lh {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 8px 0 16px;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
  color: var(--sub);
  flex: none
}

.lh label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer
}

#summary {
  color: var(--ink);
  font-weight: 700
}

.src {
  font-size: 12px
}

.lh label, #summary, #pageLabel {
  white-space: nowrap
}

#sortBtn {
  display: inline-flex;
  width: auto;
  padding: 0 8px;
  gap: 5px;
  font-size: 12px;
  border-radius: 8px;
  white-space: nowrap
}

#sortBtn span {
  font-weight: 600
}

@media(max-width:640px) {
  #sortBtn {
    width: 34px;
    padding: 0;
    justify-content: center
  }

  #sortBtn span {
    display: none
  }

  .lh {
    gap: 6px
  }
}

@media(max-width:350px) {
  .pg {
    gap: 0
  }

  .pg .ib {
    width: 30px
  }
}

.pg {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
  font-variant-numeric: tabular-nums
}

input[type=checkbox] {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--action);
  flex: none;
  cursor: pointer
}

.list {
  flex: 1;
  overflow: auto;
  min-height: 0
}

.row {
  cursor: pointer;
  display: flex;
  gap: 4px;
  align-items: flex-start;
  border-bottom: 1px solid var(--line);
  padding-right: 8px
}

.row:hover {
  background: #fafcfd
}

.row:has(input:checked) {
  background: var(--wash);
  box-shadow: inset 3px 0 var(--brand)
}

.row .row-content {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 12px;
  padding: 12px 4px 12px 16px;
  cursor: pointer
}

.row input {
  margin-top: 2px
}

.row:has(input:disabled),
.row:has(input:disabled) .row-content {
  cursor: default
}

@media(pointer:coarse), (max-width:640px) {
  .row input[type=checkbox] {
    width: 24px;
    height: 24px
  }
}

.row .ib {
  margin-top: 6px
}

.meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  color: var(--sub);
  font-size: 12.5px
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11.5px;
  font-weight: 700;
  background: var(--soft);
  border-radius: 4px;
  padding: 0 6px
}

.txt {
  margin: 3px 0 5px;
  font-size: 15px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere
}

.txt a {
  color: #08699f;
  text-decoration: underline;
  text-underline-offset: 2px;
  overflow-wrap: anywhere
}

.thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 7px 0 9px
}

.thumb {
  display: block;
  position: relative;
  width: min(118px, 29%);
  aspect-ratio: 4/3;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
  background: var(--soft)
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block
}

.thumb small {
  position: absolute;
  bottom: 4px;
  left: 4px;
  background: #0f1419d9;
  color: #fff;
  padding: 2px 5px;
  border-radius: 4px;
  font-size: 11px
}

.review {
  max-height: 26dvh;
  overflow: auto;
  overscroll-behavior: contain;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  margin: 8px 0 12px
}

.review article {
  padding: 8px 0;
  border-bottom: 1px solid var(--line)
}

.review article:last-child {
  border: 0
}

.review .txt {
  font-size: 13px
}

.review .thumb {
  width: min(84px, 29%)
}

#confirm {
  box-sizing: border-box;
  max-height: calc(100dvh - 24px);
  overflow: auto
}

.nums {
  display: flex;
  gap: 16px;
  color: var(--sub);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums
}

.nums span {
  display: inline-flex;
  align-items: center;
  gap: 4px
}

.nums b {
  font-weight: 400
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  padding: 72px 24px;
  color: var(--sub)
}

.empty .badge {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--wash);
  color: var(--brand-ink);
  display: grid;
  place-items: center;
  margin-bottom: 6px
}

.empty h2 {
  font-size: 17px;
  color: var(--ink)
}

.foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px 10px 16px;
  border-top: 1px solid var(--line);
  flex: none
}

.msg {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  color: var(--sub);
  font-size: 12.5px;
  max-height: 56px;
  overflow: auto;
  overflow-wrap: anywhere
}

.msg .i {
  margin-top: 1px
}

.msg.err {
  color: var(--danger)
}

.foot .btn {
  height: 40px
}

#delete {
  min-width: 136px
}

.scrim {
  position: absolute;
  inset: 0;
  z-index: 4
}

.pop {
  position: absolute;
  z-index: 5;
  width: min(360px, calc(100% - 24px));
  max-height: calc(100% - 24px);
  overflow: auto;
  overscroll-behavior: contain;
  scroll-padding-top: 48px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: 0 10px 36px #0f141930;
  padding: 8px
}

.pophead {
  position: sticky;
  top: -8px;
  background: #fff;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 40px;
  padding: 0 0 4px
}

.pophead h2 {
  font-size: 14px;
  font-weight: 800;
  flex: 1;
  padding-left: 6px;
  display: flex;
  align-items: center;
  gap: 6px
}

.pophead h2 .i {
  color: var(--danger)
}

.opt {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 40px;
  border: 0;
  background: none;
  border-radius: 8px;
  padding: 0 10px;
  text-align: left;
  font-weight: 600
}

.opt:hover:not(:disabled) {
  background: var(--soft)
}

.opt .i {
  color: var(--sub)
}

.opt:disabled {
  color: var(--sub);
  cursor: default
}

.opt .done {
  margin-left: auto;
  font-size: 12px;
  font-weight: 600
}

details.more summary {
  list-style: none;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 10px;
  border-radius: 8px;
  cursor: pointer;
  color: var(--sub);
  font-weight: 600
}

details.more summary::-webkit-details-marker {
  display: none
}

details.more summary:hover {
  background: var(--soft)
}

details.more[open] summary .i {
  transform: rotate(90deg)
}

.form {
  display: grid;
  gap: 10px;
  padding: 2px 6px 6px
}

.line {
  display: flex;
  gap: 6px;
  align-items: center
}

.inp {
  height: 40px;
  border: 1px solid #c2ced8;
  border-radius: 8px;
  padding: 0 10px;
  background: #fff;
  width: 100%;
  min-width: 0
}

.inp:focus {
  outline: none;
  border-color: var(--brand);
  box-shadow: 0 0 0 2px #1da1f240
}

.line .op {
  width: auto;
  flex: none
}

.unit-field {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center
}

.unit-field .inp {
  padding-right: 3.5em
}

.unit-suffix {
  position: absolute;
  right: 12px;
  color: var(--sub);
  font-size: 13px;
  pointer-events: none
}

.unit-field .inp::-webkit-inner-spin-button,
.unit-field .inp::-webkit-outer-spin-button {
  appearance: none;
  margin: 0
}

.unit-field .inp {
  appearance: textfield
}

.range-hint {
  color: var(--sub);
  font-size: 12px;
  white-space: nowrap
}

@media(max-width:640px), (pointer:coarse) {
  .range-hint {
    display: none
  }
}

.err {
  color: var(--danger);
  font-size: 12.5px
}

.err:empty {
  display: none
}

.note {
  color: var(--sub);
  font-size: 12.5px
}

.fixed {
  white-space: nowrap
}

.acts {
  display: flex;
  gap: 6px;
  justify-content: flex-end
}

.set {
  display: grid;
  gap: 12px;
  padding: 2px 6px 6px
}

.set label {
  display: grid;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--sub)
}

.set #speedHelp {
  margin-top: -8px
}

.set #speedHelp+.chk {
  margin-top: 6px
}

.set label.chk {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ink);
  font-size: 13.5px;
  font-weight: 600
}

.grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px
}

.grid2 .btn {
  font-size: 12.5px;
  height: 36px;
  padding: 0 8px
}

.grid2 .warn {
  color: var(--danger)
}

.adv summary {
  height: 36px;
  padding: 0 4px;
  font-size: 13px
}

.adv .set {
  padding: 6px 0 0
}

.info {
  font-size: 12px;
  color: var(--sub);
  display: grid;
  gap: 2px;
  overflow-wrap: anywhere
}

dialog {
  border: 0;
  border-radius: 14px;
  padding: 22px;
  width: min(400px, calc(100vw - 32px));
  color: var(--ink);
  box-shadow: 0 12px 48px #0f141950
}

dialog::backdrop {
  background: #0f141980
}

dialog h2 {
  font-size: 18px;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 8px
}

dialog h2 .i {
  color: var(--danger)
}

.counts {
  color: var(--sub);
  font-size: 13px;
  margin: 6px 0 14px
}

dialog .acts {
  margin-top: 16px
}

#confirm .confirm-body {
  display: grid;
  gap: 12px;
  margin-top: 16px
}

#confirm .counts,
#confirm .confirm-body>.note {
  margin: 0;
  min-height: 24px;
  line-height: 24px
}

#confirm details.more summary {
  height: auto;
  min-height: 24px;
  line-height: 24px;
  padding: 0
}

#confirm .review {
  margin: 8px 0 0
}

.spin {
  animation: sp 1s linear infinite
}

@keyframes sp {
  to {
    transform: rotate(360deg)
  }
}

@media(prefers-reduced-motion:no-preference) {
  .pop:not([hidden]) {
    animation: pin .14s ease-out
  }

  @keyframes pin {
    from {
      opacity: 0;
      transform: translateY(-4px)
    }
  }
}

@media(prefers-reduced-motion:reduce) {
  .spin {
    animation: none
  }
}

@media(max-width:640px) {
  :host {
    inset: auto;
    top: var(--viewport-top, 0px);
    left: var(--viewport-left, 0px);
    width: var(--viewport-width, 100%);
    height: var(--viewport-height, 100%);
  }

  .shell {
    inset: 0;
    border-radius: 0;
    animation: none !important;
  }

  .head {
    height: 52px;
    padding-left: 12px
  }

  .ctrl {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    padding: 10px 12px
  }

  .tools {
    order: 0
  }

  .tools .btn {
    flex: 1;
    height: 44px
  }

  .fbar {
    padding-top: 0
  }

  .lh {
    padding-left: 12px
  }

  .row .row-content {
    padding-left: 12px;
    gap: 10px
  }

  .txt {
    font-size: 14.5px
  }

  .foot {
    flex-wrap: wrap;
    padding: 8px 12px max(8px, env(safe-area-inset-bottom))
  }

  .msg {
    flex-basis: 100%;
    max-height: 40px
  }

  .foot .btn {
    flex: 1;
    height: 46px
  }

  #delete {
    min-width: 0
  }

  .scrim {
    background: #0f141940
  }

  .pop {
    position: absolute;
    left: 0 !important;
    right: 0;
    top: auto !important;
    bottom: 0;
    width: auto;
    max-height: 82%;
    border-radius: 16px 16px 0 0;
    border: 0;
    padding: 10px 10px max(14px, env(safe-area-inset-bottom))
  }

  .opt {
    height: 46px
  }

  .inp {
    height: 44px;
    font-size: 16px
  }

  .acts .btn {
    flex: 1;
    height: 44px
  }

  .grid2 .btn {
    height: 42px
  }
}

.github-footer {
  display: flex;
  justify-content: center;
  border-top: 1px solid var(--line);
  padding-top: 8px
}

.github-footer a {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  color: var(--sub);
  border-radius: 8px
}

.github-footer a:hover {
  background: #e8f5fe;
  color: var(--ink)
}

.github-footer a:focus-visible {
  outline: 2px solid #1DA1F2;
  outline-offset: 2px
}

.coverage {
  flex: none;
  padding: 8px 16px;
  background: #fff8e8;
  color: #795313;
  border-bottom: 1px solid #f1e2bb;
  font-size: 12.5px;
  display: flex;
  gap: 7px;
  align-items: flex-start
}

.coverage .i {
  margin-top: 2px
}

.coverage span {
  min-width: 0;
  overflow-wrap: anywhere
}

.choice {
  display: grid;
  gap: 8px;
  margin: 16px 0 0
}

.choice .btn {
  height: auto;
  min-height: 58px;
  white-space: normal;
  justify-content: flex-start;
  text-align: left;
  padding: 10px 12px
}

.choice .btn span {
  display: grid;
  gap: 2px;
  flex: 1
}

.choice small {
  font-weight: 400;
  font-size: 12px
}

.choice .pri small {
  color: #fff
}

.choice .btn:disabled small {
  color: inherit
}

.choiceCancel {
  margin-top: 10px;
  width: 100%
}

.opt,
.btn,
.ib,
.chip {
  transition: background-color .14s, color .14s, border-color .14s
}

.more summary .i {
  transition: transform .16s
}

.pop.closing,
.scrim.closing {
  pointer-events: none
}

.form .line:has(input[type=text]) {
  flex-wrap: wrap
}

.form .line:has(input[type=text]) input {
  flex: 1 1 150px
}

.form .line:has(input[type=text]) .op {
  flex: 0 1 auto;
  max-width: 100%
}

@media(prefers-reduced-motion:no-preference) {
  .shell {
    animation: shellIn .18s ease-out
  }

  @keyframes shellIn {
    from {
      opacity: 0;
      transform: scale(.99)
    }
  }

  dialog[open] {
    animation: pin .16s ease-out
  }

  .more[open]>.opt {
    animation: pin .16s ease-out
  }
}

@media(max-width:640px) {
  .pop {
    max-height: 82%;
  }

  .pop.editor {
    top: 8px !important;
    bottom: auto;
    left: 8px !important;
    right: 8px;
    width: auto;
    max-height: calc(100% - 16px);
    border-radius: 12px;
    padding: 10px;
    animation: none !important;
  }

  .pophead {
    top: -10px
  }

  .coverage {
    padding: 7px 12px
  }

  .choice .btn {
    min-height: 64px
  }

  @media(prefers-reduced-motion:no-preference) {
    .pop:not([hidden]) {
      animation: sheetIn .19s ease-out
    }

    @keyframes sheetIn {
      from {
        opacity: 0;
        transform: translateY(18px)
      }
    }
  }
}

@media(prefers-reduced-motion:reduce) {

  .opt,
  .btn,
  .ib,
  .chip,
  .more summary .i {
    transition: none
  }
}

.lh .sm {
  display: none
}

@media(max-width:350px) {
  .lh .lg {
    display: none
  }

  .lh .sm {
    display: inline
  }
}
`;

  /* ---------- Markup ---------- */
  root.innerHTML = '<style>' + CSS +
    '</style><div class="veil"></div><section class="shell" role="dialog" aria-modal="true" aria-labelledby="title"><header class="head"><span class="logo">' +
    ic('logo', 17) +
    '</span><h1 id="title">ツイ消しツール</h1><span id="account" class="acct">接続中…</span><button id="settingsBtn" class="ib" aria-label="設定とデータ" aria-expanded="false" title="設定とデータ">' +
    ic('sliders') + '</button><button id="close" class="ib" aria-label="ツールを閉じる" title="閉じる">' +
    ic('x') + '</button></header>' +
    '<div class="ctrl"><div class="tools"><button id="scan" class="btn pri" disabled>' + ic(
      'download', 18) + '<span>投稿を取得</span></button><button id="stop" class="btn" hidden>' + ic(
      'stop', 18) + '停止</button></div>' +
    '<div id="fbar" class="fbar" role="group" aria-label="絞り込み・除外条件"><button id="addIn" class="add" aria-expanded="false" disabled>' +
    ic('plus', 15) +
    '絞り込み</button><button id="addEx" class="add ex" aria-expanded="false" disabled>' + ic('ban',
      15) + '除外</button></div></div>' +
    '<div class="lh"><label><input id="all" type="checkbox" aria-label="表示中の候補をすべて選択"><span class="lg">すべて選択</span><span class="sm">全選択</span></label><span id="summary">0件</span><span class="pg"><button id="sortBtn" type="button" class="ib" aria-label="並べ替え" aria-expanded="false" title="並べ替え">' +
    ic('sort', 18) + '<span>並べ替え</span></button><button id="prev" class="ib" aria-label="前のページ">' +
    ic('left', 18) +
    '</button><span id="pageLabel"></span><button id="next" class="ib" aria-label="次のページ">' +
    ic('right', 18) + '</button></span></div>' +
    '<div id="coverage" class="coverage" role="status" hidden>' + ic('alert', 16) +
    '<span></span></div>' +
    '<div id="repostDateNotice" class="coverage" role="status" hidden>' + ic('alert', 16) +
    '<span></span></div><div id="list" class="list"></div>' +
    '<footer class="foot"><p id="message" class="msg" role="status" aria-live="polite"></p><button id="delete" class="btn dng" disabled></button></footer>' +
    '<div id="scrim" class="scrim" hidden></div><div id="pop" class="pop" role="dialog" hidden></div>' +
    '<div id="settings" class="pop" role="dialog" aria-label="設定とデータ" hidden><div class="pophead"><h2>設定とデータ</h2><button class="ib" data-close aria-label="閉じる">' +
    ic('x', 18) +
    '</button></div><div class="set"><label>言語<select id="uiLanguage" class="inp"><option value="ja">日本語</option><option value="en">English</option><option value="ko">한국어</option><option value="zh">简体中文</option></select></label><label>送信間隔<select id="speed" class="inp"><option value="fast">最速 · 取得1秒 / 削除0.5秒</option><option value="normal" selected>普通 · 取得2秒 / 削除2秒</option><option value="slow">ゆっくり · 取得5秒 / 削除3秒</option><option value="verySlow">とてもゆっくり · 取得10秒 / 削除5秒</option></select></label><p class="note" id="speedHelp">ゆっくりなほどBOT検知される確率が下がります。</p><label class="chk"><input type="checkbox" id="persist" checked>投稿データをこのブラウザに保存</label><button id="clear" class="btn">' +
    ic('trash', 16) +
    '保存データを消去</button><div class="info"><span id="cacheInfo"></span></div><div class="github-footer"><a href="https://github.com/abshrimp/tweet-cleaner" target="_blank" rel="noopener noreferrer" aria-label="GitHub リポジトリを開く" title="GitHub"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 .72 1.95.97 3.28.49.1-.73.39-1.22.71-1.5-2.5-.29-5.13-1.25-5.13-5.56 0-1.23.44-2.24 1.16-3.03-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.09 1.16a10.7 10.7 0 0 1 5.63 0c2.14-1.46 3.09-1.16 3.09-1.16.61 1.55.23 2.7.11 2.98.72.79 1.16 1.8 1.16 3.03 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.04.76 2.09v3.54c0 .3.2.65.77.54A11.25 11.25 0 0 0 12 .75z"/></svg></a></div></div></div>' +
    '</section><dialog id="consent" aria-labelledby="consentTitle" aria-describedby="consentText"><h2 id="consentTitle">利用前の確認</h2><p id="consentText" style="margin-top:12px;line-height:1.8">このツールは非公式ツールです。本ツールの利用により生じたいかなる損害についても、開発者は一切の責任を負いません。</p><div class="acts"><button id="declineConsent" class="btn">利用しない</button><button id="acceptConsent" class="btn pri" autofocus>了承した</button></div></dialog><dialog id="acquire" aria-labelledby="acquireTitle"><h2 id="acquireTitle">投稿の取得方法</h2><div class="choice"><button id="chooseFx" class="btn pri">' +
    ic('cloud', 21) +
    '<span>FxTwitterで一括取得<small>FxTwitterのサーバーを経由するため、BOT判定される確率が格段に下がります</small></span></button><button id="chooseX" class="btn">' +
    ic('download', 21) +
    '<span>Xから取得<small>X の非公式 API を使用して取得します。</small></span></button></div><button id="chooseCancel" class="btn choiceCancel">キャンセル</button></dialog><dialog id="resumeCollection" aria-labelledby="resumeTitle"><h2 id="resumeTitle">前回の取得を再開しますか？</h2><p class="note" style="margin-top:12px">前回の取得が途中で終了しています。</p><div class="choice"><button id="resumeContinue" class="btn pri">' +
    ic('download', 21) +
    '<span>続きから取得<small>保存した位置から取得を再開します。</small></span></button><button id="resumeRestart" class="btn">' +
    ic('refresh', 21) +
    '<span>最初から取得<small>新しい投稿も含め、先頭から取得します。</small></span></button></div><button id="resumeCancel" class="btn choiceCancel">キャンセル</button></dialog><dialog id="rateLimit" aria-labelledby="rateTitle"><h2 id="rateTitle">レート制限に達しました</h2><p id="rateMessage" style="margin-top:12px;line-height:1.8;white-space:pre-line"></p><div class="acts"><button id="rateClose" class="btn pri">閉じる</button></div></dialog><dialog id="confirm" aria-labelledby="confirmTitle"><h2 id="confirmTitle">' +
    ic('alert') +
    '削除の最終確認</h2><div class="confirm-body"><p id="confirmCounts" class="counts"></p><details class="more"><summary>選択した投稿を確認</summary><div id="review" class="review"></div></details><p class="note">この操作は取り消せません。</p></div><div class="acts"><button id="cancel" class="btn" autofocus>キャンセル</button><button id="commit" class="btn dng">' +
    ic('trash', 18) + '削除する</button></div></dialog>';

  /* ---------- State ---------- */
  const el = id => root.getElementById(id);
  const i18n = makeI18n(root, 'tweet-cleaner-ui-language');
  const tr = s => i18n.tr(s);
  host.lang = i18n.lang;
  el('uiLanguage').value = i18n.lang;
  i18n.start();
  el('uiLanguage').onchange = () => {
    i18n.set(el('uiLanguage').value);
    host.lang = i18n.lang;
    renderChips();
    i18n.render();
  };
  const msg = (s, err = false) => {
    const m = el('message');
    m.classList.toggle('err', err);
    m.innerHTML = err ? ic('alert', 15) : busy ? ic('spin', 15) : '';
    m.append(document.createTextNode(s));
  };

  function rateNotice(e, stage, n = 0) {
    if (!e?.rateLimited) return;
    const when = Number.isFinite(e.retryAt) && e.retryAt > Date.now() ? new Date(e.retryAt)
      .toLocaleString('ja-JP', {
        timeZone: 'Asia/Tokyo'
      }) + '（日本時間）以降に、制限解除を確認して手動で再開してください。' : '解除時刻は取得できませんでした。時間をおき、制限解除後に手動で再開してください。';
    const what = stage === 'write' ? n +
      '件の成功を確認しました。残りの処理は停止しました。結果不明の投稿は自動再送しません。Xで状態を確認してください。' : stage === 'read' ?
      '取得済みの投稿は保持しました。保存が有効な場合、取得進捗も保存されます。' : '本人確認を停止しました。';
    el('rateMessage').textContent = (e.service ?? 'API') + '（HTTP 429）\n' + what + '\n' + when +
      '\n自動再試行・別APIへの切り替えは行いません。';
    if (!el('rateLimit').open) el('rateLimit').showModal();
  }
  el('rateClose').onclick = () => el('rateLimit').close();

  let me = null,
    store = null,
    releaseLock = null,
    cache = emptyCache(),
    busy = false,
    stopped = false,
    rows = [],
    selected = new Set(),
    rangeAnchor = null,
    page = 0,
    sortField = 'date',
    sortDirection = 'desc',
    filter = null,
    ready = false,
    conds = [];
  const size = 50;
  const SORT_FIELDS = [
    ['date', '投稿日時'], ['likes', 'いいね数'], ['reposts', 'リポスト数'],
    ['replies', '返信数'], ['quotes', '引用数'], ['bookmarks', 'ブックマーク数'],
    ['views', '表示回数'], ['length', '文字数']
  ];
  const pace = makeLimiter(() => el('speed').value);

  function readLocalAccount() {
    const links = [...document.querySelectorAll(
      'a[data-testid="AppTabBar_Profile_Link"], [data-testid="AppTabBar_Profile_Link"] a[href], nav a[aria-label="Profile"], nav a[aria-label="プロフィール"]'
      )].map(a => a.getAttribute("href") ?? "");
    const texts = [...document.querySelectorAll(
      '[data-testid="SideNav_AccountSwitcher_Button"]')].map(a => a.innerText ?? a
      .textContent ?? "");
    return localIdentity(document.cookie, links, texts);
  }
  const newClient = () => createClient({
    registry: REGISTRY,
    localAccount: readLocalAccount,
    fetcher: (p, o) => fetch(p, {
      ...o,
      signal: AbortSignal.timeout(25000)
    }),
    cookie: () => document.cookie,
    pace,
    can: () => !stopped
  });
  let client = newClient();

  /* ---------- Conditions ---------- */
  const KIND_IN = [
      ['posts', '通常・引用投稿のみ'],
      ['replies', '返信のみ'],
      ['reposts', 'リポストのみ'],
      ['nonrepost', '通常・引用・返信'],
      ['nonreply', '通常・引用・リポスト']
    ],
    KIND_EX = [
      ['posts', '通常・引用投稿'],
      ['replies', '返信'],
      ['reposts', 'リポスト']
    ];
  const RANGE = [
      ['ge', '以上'],
      ['le', '以下']
    ],
    NUM = [...RANGE, ['eq', 'ちょうど'],
      ['ne', '以外']
    ],
    STR = [
      ['contains', 'を含む'],
      ['eq', '完全一致'],
      ['prefix', '前方一致'],
      ['suffix', '後方一致']
    ],
    BOOL = [
      ['true', 'はい'],
      ['false', 'いいえ']
    ];
  const DEFS = {
    kind: {
      label: '投稿の種類',
      icon: 'post',
      type: 'select',
      options: s => s === 'in' ? KIND_IN : KIND_EX,
      once: 'in'
    },
    date: {
      label: '投稿日時',
      icon: 'calendar',
      type: 'datetime-local',
      ops: [
        ['ge', '以降'],
        ['lt', 'より前']
      ]
    },
    text: {
      label: '本文',
      icon: 'text',
      type: 'text',
      ops: STR,
      ph: 'キーワードや本文'
    },
    media: {
      label: '画像・動画',
      icon: 'image',
      type: 'select',
      options: () => [
        ['yes', 'あり'],
        ['no', 'なし']
      ],
      once: 'all'
    },
    likes: {
      label: 'いいね数',
      icon: 'heart',
      type: 'number',
      ops: RANGE
    },
    reposts: {
      label: 'リポスト数',
      icon: 'repost',
      type: 'number',
      ops: RANGE
    },
    id: {
      label: '投稿ID・URL',
      icon: 'hash',
      type: 'text',
      only: 'ex',
      ph: '空白区切りで複数可'
    },
    pinned: {
      label: '固定投稿',
      icon: 'pin',
      type: 'none',
      only: 'ex',
      once: 'ex',
      note: '固定状態が不明な投稿も除外します。'
    }
  };
  const COMMON = Object.keys(DEFS);
  for (const [k, v, i] of [
      ['replies', '返信数', 'reply'],
      ['quotes', '引用数', 'quote'],
      ['bookmarks', 'ブックマーク数', 'bookmark'],
      ['views', '表示回数', 'eye'],
      ['engagement', '反応合計', 'heart'],
      ['engagementRate', '反応率 (%)', 'heart'],
      ['length', '文字数', 'text'],
      ['lines', '行数', 'text'],
      ['age', '経過日数', 'calendar'],
      ['month', '月（1–12）', 'calendar'],
      ['hour', '時刻（0–23）', 'calendar'],
      ['mediaCount', '添付数', 'image'],
      ['images', '画像枚数', 'image'],
      ['videos', '動画本数', 'image'],
      ['gifs', 'GIF数', 'image'],
      ['urlCount', 'URL数', 'hash'],
      ['hashtagCount', 'ハッシュタグ数', 'hash'],
      ['mentionCount', 'メンション数', 'hash']
    ]) DEFS[k] = {
    label: v,
    icon: i,
    type: 'number',
    ops: NUM
  };
  Object.assign(DEFS.length, {
    unit: '文字'
  });
  Object.assign(DEFS.lines, {
    unit: '行'
  });
  Object.assign(DEFS.age, {
    unit: '日'
  });
  const LANG_CODES =
    'ja en zh zh-cn zh-tw ko fr de es it pt ru ar hi id th vi tr nl pl uk sv fi da no he fa bn ur ta te mr gu kn ml or pa ne si my km lo am sw tl ms ro hu cs sk bg el sr hr sl et lv lt is ca eu gl af hy ka ps sd ug bo cy ht in iw und zxx'
    .split(' ');
  const langNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['ja'], {
    type: 'language'
  }) : null;
  const X_LANG_LABELS = {
    qme: 'メディア中心（qme）',
    qht: 'ハッシュタグ中心（qht）',
    qst: '短文・特殊テキスト（qst）'
  };
  const languages = [...LANG_CODES.map(k => [k, k === 'und' ? '判定不能' : k === 'zxx' ? '言語情報なし' :
    langNames?.of(k) ?? k
  ]).filter(([k]) => !['in', 'iw'].includes(k)), ...Object.entries(X_LANG_LABELS),
    ['unknown', '言語情報が不明']];
  const langOptions = () => {
    const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames([i18n
    .lang], {
      type: 'language'
    }) : null;
    return languages.map(([k, v]) => [k, (['und', 'zxx', 'unknown'].includes(k) || Object.hasOwn(X_LANG_LABELS, k)) ? tr(v) : names?.of(k) ??
      v
    ]);
  };
  for (const [k, v, i, ph, note] of [
      ['urls', 'URL', 'link', 'https://example.com/', '投稿内の展開済みURLを比較します。'],
      ['hashtags', 'ハッシュタグ', 'hash', '例：旅行（#なし）', '先頭の # は不要です。'],
      ['mentions', 'メンション', 'at', '例：username（@なし）', '先頭の @ は不要です。'],
      ['author', '元投稿者', 'user', '例：username（@なし）', '元投稿者は、リポストの場合は元の投稿者、それ以外は自分のユーザー名になります。']
    ]) DEFS[k] = {
    label: v,
    icon: i,
    type: 'text',
    ops: STR,
    ph,
    note
  };
  DEFS.lang = {
    label: '言語',
    icon: 'globe',
    type: 'select',
    options: langOptions,
    ops: [
      ['eq', 'である'],
      ['ne', '以外']
    ],
    note: 'Xが判定した投稿の言語です。'
  };
  DEFS.engagement.note = 'いいね・リポスト・返信・引用・ブックマークの合計です。いずれかの数値が不明な投稿は判定できません。';
  DEFS.engagementRate.note = '反応合計 ÷ 表示回数 × 100（%）。表示回数が0または不明、反応数が不明な投稿は判定できません。';
  Object.assign(DEFS, {
    weekday: {
      label: '曜日',
      icon: 'calendar',
      type: 'select',
      options: () => ['日', '月', '火', '水', '木', '金', '土'].map((d, i) => [String(i), d +
        '曜日']),
      ops: [
        ['eq', 'である'],
        ['ne', '以外']
      ]
    },
    quote: {
      label: '引用投稿',
      icon: 'quote',
      type: 'select',
      options: () => BOOL
    },
    isPinned: {
      label: '固定投稿',
      icon: 'pin',
      type: 'select',
      options: () => BOOL,
      field: 'pinned',
      only: 'in',
      once: 'in'
    }
  });
  const MORE = Object.keys(DEFS).filter(k => !COMMON.includes(k));
  const splitIds = v => v.split(/[\s,、]+/).filter(Boolean).map(s => s.match(
    /status(?:es)?\/(\d+)/)?.[1] ?? s);

  function compile(list) {
    const f = {
      kind: 'all',
      from: null,
      to: null,
      includes: [],
      excludes: [],
      media: 'all',
      minLikes: null,
      maxLikes: null,
      minReposts: null,
      maxReposts: null,
      mode: 'fast',
      logic: 'and',
      protectIds: [],
      protectLikes: null,
      protectPinned: false,
      rules: [],
      excludeRules: []
    };
    let inKind = null;
    const exKind = new Set();
    const num = (v, label, int) => {
      const n = Number(v);
      requireOK(v !== '' && Number.isFinite(n) && n >= 0 && (!int || Number.isSafeInteger(n)),
        label + 'には0以上の' + (int ? '整数' : '数値') + 'を入力してください');
      return n;
    };
    for (const c of list) {
      const d = DEFS[c.key],
        field = d.field ?? c.key,
        inc = c.side === 'in',
        v = c.key === 'text' ? String(c.value ?? '') : String(c.value ?? '').trim().replace(c
          .key === 'hashtags' ? /^#/ : ['mentions', 'author'].includes(c.key) ? /^@/ : /$^/, '')
        .replace(c.key === 'lang' ? /^in$/ : /$^/, 'id').replace(c.key === 'lang' ? /^iw$/ :
          /$^/, 'he'),
        op = c.op;
      if (c.key === 'kind') {
        if (inc) inKind = v;
        else exKind.add(v);
        continue;
      }
      if (c.key === 'date') {
        const t = v ? Date.parse((v.length === 16 ? v + ':00' : v) + '+09:00') : NaN;
        requireOK(Number.isFinite(t), '日時を入力してください');
        if (inc) {
          if (op === 'ge') f.from = Math.max(f.from ?? -Infinity, t);
          else f.to = Math.min(f.to ?? Infinity, t);
        } else f.excludeRules.push(op === 'ge' ? {
          field: 'time',
          op: 'ge',
          value: String(t)
        } : {
          field: 'time',
          op: 'le',
          value: String(t - 1)
        });
        continue;
      }
      if (c.key === 'text') {
        requireOK(v !== '' || op === 'eq', 'キーワードを入力してください');
        if (op === 'contains')(inc ? f.includes : f.excludes).push(v);
        else(inc ? f.rules : f.excludeRules).push({
          field: 'text',
          op,
          value: v
        });
        continue;
      }
      if (c.key === 'media') {
        if (inc) f.media = v;
        else f.excludeRules.push({
          field: 'media',
          op: 'eq',
          value: String(v === 'yes')
        });
        continue;
      }
      if (c.key === 'id') {
        const ids = splitIds(v);
        requireOK(ids.length && ids.every(idOK), '投稿IDまたは投稿URLを入力してください');
        f.protectIds.push(...ids);
        continue;
      }
      if (c.key === 'pinned') {
        f.protectPinned = true;
        continue;
      }
      if (c.key === 'likes' || c.key === 'reposts') {
        const n = num(v, d.label, true);
        if (inc) {
          const P = c.key === 'likes' ? 'Likes' : 'Reposts';
          if (op === 'ge') f['min' + P] = Math.max(f['min' + P] ?? 0, n);
          else f['max' + P] = Math.min(f['max' + P] ?? Infinity, n);
        } else f.excludeRules.push({
          field,
          op,
          value: String(n)
        });
        continue;
      }
      if (d.type === 'number') num(v, d.label, false);
      else requireOK(v !== '', '値を入力してください');
      (inc ? f.rules : f.excludeRules).push({
        field,
        op: op ?? 'eq',
        value: v
      });
    }
    const set = new Set(inKind ? {
      posts: ['posts'],
      replies: ['replies'],
      reposts: ['reposts'],
      nonrepost: ['posts', 'replies'],
      nonreply: ['posts', 'reposts']
    } [inKind] : ['posts', 'replies', 'reposts']);
    for (const k of exKind) set.delete(k);
    requireOK(set.size > 0, '投稿の種類がすべて除外されます');
    f.kind = set.size === 3 ? 'all' : set.size === 1 ? [...set][0] : !set.has('reposts') ?
      'nonrepost' : !set.has('replies') ? 'nonreply' : 'nonpost';
    requireOK(f.from == null || f.to == null || f.from < f.to, '「以降」の日時が「より前」の日時より後になっています');
    requireOK(f.minLikes == null || f.maxLikes == null || f.minLikes <= f.maxLikes,
      'いいね数の範囲が成り立ちません');
    requireOK(f.minReposts == null || f.maxReposts == null || f.minReposts <= f.maxReposts,
      'リポスト数の範囲が成り立ちません');
    return f;
  }
  const filters = () => compile(conds);

  function chipText(c) {
    const d = DEFS[c.key],
      o = tr((d.ops ?? []).find(x => x[0] === c.op)?.[1] ?? ''),
      opt = tr(d.options?.(c.side).find(x => x[0] === c.value)?.[1] ?? ''),
      sp = i18n.lang === 'en' ? ' ' : '';
    switch (c.key) {
      case 'kind':
        return opt;
      case 'date':
        return c.value.replace('T', ' ').replaceAll('-', '/') + ' ' + o;
      case 'text':
        if (c.op === 'eq' && c.value === '') return tr('本文なし');
        return tr('本文') + '「' + c.value + '」' + sp + o;
      case 'media':
        return tr('画像・動画') + sp + opt;
      case 'likes':
        return tr('いいね') + ' ' + c.value + sp + o;
      case 'reposts':
        return tr('リポスト') + ' ' + c.value + sp + o;
      case 'id':
        return 'ID ' + splitIds(c.value).length;
      case 'pinned':
        return tr('固定投稿');
    }
    if (d.type === 'number') {
      const v = c.value + (d.unit ? sp + tr(d.unit) : '');
      return tr(d.label) + ' ' + (c.op === 'eq' ? '= ' + v : c.op === 'ne' ? '≠ ' + v : v + sp +
        o);
    }
    if (d.type === 'select') return tr(d.label) + '：' + opt + (c.op === 'ne' ? ' ' + tr('以外') :
      '');
    return tr(d.label) + '「' + c.value + '」' + (c.op === 'eq' ? '' : sp + o);
  }

  function renderChips() {
    const bar = el('fbar');
    bar.querySelectorAll('.chip').forEach(n => n.remove());
    conds.forEach((c, i) => {
      const s = document.createElement('span');
      s.className = 'chip ' + c.side;
      s.dataset.key = c.key;
      const t = chipText(c),
        name = tr(c.side === 'ex' ? '除外' : '絞り込み') + '：' + t;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cbtn';
      b.innerHTML = ic(c.side === 'ex' ? 'ban' : DEFS[c.key].icon, 15) + '<span></span>';
      b.lastChild.textContent = t;
      b.title = name;
      b.setAttribute('aria-label', name + ' (' + tr('更新') + ')');
      b.setAttribute('aria-expanded', 'false');
      b.onclick = () => editor(c.side, c.key, i, b);
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'x';
      x.innerHTML = ic('x', 14);
      x.setAttribute('aria-label', name + ' ' + tr('外す'));
      x.onclick = () => {
        conds.splice(i, 1);
        renderChips();
        applyNow();
        el(c.side === 'in' ? 'addIn' : 'addEx').focus();
      };
      s.append(b, x);
      bar.insertBefore(s, el('addIn'));
    });
    controls();
  }

  /* ---------- Popovers ---------- */
  let popAnchor = null,
    closingTimer = null,
    popAnimation = null;
  const panels = () => [el('pop'), el('settings')];
  const visual = window.visualViewport;
  const mobileLayout = matchMedia('(max-width:640px)');
  let viewportFrame = 0;

  function syncViewport() {
    if (mobileLayout.matches && visual && visual.height > 0 && visual.width > 0) {
      // WebKit may pan the layout viewport while an input is focused.
      const bounds = {top: visual.offsetTop, left: visual.offsetLeft, width: visual.width, height: visual.height};
      for (const [key, value] of Object.entries(bounds)) {
        if (Number.isFinite(value)) host.style.setProperty('--viewport-' + key, value + 'px');
      }
    } else {
      for (const key of ['top', 'left', 'width', 'height']) host.style.removeProperty('--viewport-' + key);
    }
  }

  function keepFieldVisible(panel) {
    const field = root.activeElement;
    if (!field || !panel.contains(field) || !field.matches('input,select,textarea')) return;
    const box = panel.getBoundingClientRect(),
      r = field.getBoundingClientRect(),
      head = panel.querySelector('.pophead');
    const top = Math.max(box.top + 8, head ? head.getBoundingClientRect().bottom + 4 : box.top +
        8),
      bottom = box.bottom - 8;
    if (r.bottom > bottom) panel.scrollTop += r.bottom - bottom;
    else if (r.top < top) panel.scrollTop -= top - r.top;
  }

  function place(panel, anchor) {
    if (!anchor?.isConnected || panel.hidden) return;
    syncViewport();
    if (mobileLayout.matches) {
      panel.style.left = panel.style.top = '';
      keepFieldVisible(panel);
      return;
    }
    const s = root.querySelector('.shell').getBoundingClientRect();
    const a = anchor.getBoundingClientRect(),
      w = panel.offsetWidth,
      h = panel.offsetHeight;
    const left = Math.max(12, Math.min(a.left - s.left, s.width - w - 12));
    let top = a.bottom - s.top + 6;
    if (top + h > s.height - 12) top = Math.max(12, Math.min(a.top - s.top - h - 6, s.height -
      h - 12));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
  }

  function finishClose() {
    const focused = root.activeElement;
    if (focused && panels().some(p => p.contains(focused))) focused.blur();
    clearTimeout(closingTimer);
    closingTimer = null;
    popAnimation?.cancel();
    popAnimation = null;
    for (const p of [...panels(), el('scrim')]) {
      p.hidden = true;
      p.classList.remove('closing');
      p.inert = false;
    }
  }

  function openPop(panel, anchor, focusSel) {
    closePop(false, true);
    panel.classList.toggle('editor', !!panel.querySelector('form.form'));
    panel.hidden = false;
    panel.scrollTop = 0;
    el('scrim').hidden = false;
    popAnchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    place(panel, anchor);
    let target = panel.querySelector(focusSel ?? '[data-focus]') ??
      panel.querySelector('input,select,.opt,button');
    if (mobileLayout.matches && target?.matches('select,input[type=date],input[type=time],input[type=datetime-local]')) {
      target = panel.querySelector('[data-close]');
    }
    target?.focus({preventScroll: true});
    scheduleViewport();
  }

  function closePop(focus = true, immediate = false) {
    const panel = panels().find(p => !p.hidden && !p.classList.contains('closing'));
    if (popAnchor) {
      popAnchor.setAttribute('aria-expanded', 'false');
      if (focus && panel)(popAnchor.isConnected ? popAnchor : el('addIn')).focus({
        preventScroll: true
      });
      popAnchor = null;
    }
    if (immediate || !panel || matchMedia('(prefers-reduced-motion:reduce)').matches || !panel
      .animate) {
      finishClose();
      return;
    }
    panel.classList.add('closing');
    panel.inert = true;
    el('scrim').classList.add('closing');
    popAnimation = panel.animate([{
      opacity: 1,
      transform: 'translateY(0)'
    }, {
      opacity: 0,
      transform: 'translateY(' + (matchMedia('(max-width:640px)').matches ? '16px' :
        '-4px') + ')'
    }], {
      duration: 140,
      easing: 'ease-in',
      fill: 'forwards'
    });
    closingTimer = setTimeout(finishClose, 140);
  }
  const reposition = () => {
    syncViewport();
    const panel = panels().find(p => !p.hidden && !p.classList.contains('closing'));
    if (panel && popAnchor) place(panel, popAnchor);
  };

  function scheduleViewport() {
    reposition();
    if (viewportFrame) cancelAnimationFrame(viewportFrame);
    viewportFrame = requestAnimationFrame(() => {
      viewportFrame = 0;
      reposition();
    });
  }

  syncViewport();
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(reposition) : null;
  for (const p of panels()) observer?.observe(p);
  window.addEventListener('resize', scheduleViewport);
  window.addEventListener('scroll', scheduleViewport, {passive: true});
  visual?.addEventListener('resize', scheduleViewport);
  visual?.addEventListener('scroll', scheduleViewport);
  root.addEventListener('toggle', reposition, true);
  root.addEventListener('focusin', scheduleViewport);
  root.addEventListener('focusout', scheduleViewport);
  el('scrim').onpointerdown = e => {
    e.preventDefault();
    closePop();
  };
  root.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) closePop();
  });
  const head = (side, back) => '<div class="pophead">' + (back ?
      '<button type="button" class="ib" data-back aria-label="項目の選択に戻る">' + ic('left', 18) +
      '</button>' : '') + '<h2>' + (side === 'ex' ? ic('ban', 16) : '') +
    '<span></span></h2><button type="button" class="ib" data-close aria-label="閉じる">' + ic('x',
      18) + '</button></div>';

  function picker(side, anchor) {
    const p = el('pop');
    const title = side === 'in' ? '絞り込み条件を追加' : '除外条件を追加';
    p.setAttribute('aria-label', title);
    const avail = k => !DEFS[k].only || DEFS[k].only === side;
    const used = k => {
      const o = DEFS[k].once;
      return (o === 'all' || o === side) && conds.some(c => c.key === k && (o === 'all' || c
        .side === side));
    };
    const opt = k => '<button type="button" class="opt" data-key="' + k + '"' + (used(k) ?
      ' disabled' : '') + '>' + ic(DEFS[k].icon, 18) + DEFS[k].label + (used(k) ?
      '<small class="done">追加済み</small>' : '') + '</button>';
    p.innerHTML = head(side, false) + COMMON.filter(avail).map(opt).join('') +
      '<details class="more"><summary>' + ic('right', 16) + 'その他の項目</summary>' + MORE.filter(
        avail).map(opt).join('') + '</details>';
    p.querySelector('h2 span').textContent = title;
    for (const b of p.querySelectorAll('.opt')) b.onclick = () => editor(side, b.dataset.key,
      null, anchor);
    openPop(p, anchor, '.opt:not(:disabled)');
  }

  function editor(side, key, index, anchor) {
    const d = DEFS[key],
      cur = index != null ? conds[index] : null,
      p = el('pop');
    p.setAttribute('aria-label', (side === 'ex' ? '除外：' : '絞り込み：') + d.label);
    p.innerHTML = head(side, !cur) +
      '<form class="form" novalidate><div class="line"></div><p class="note" data-n hidden></p><p class="err" role="alert"></p><div class="acts"></div></form>';
    p.querySelector('h2 span').textContent = (side === 'ex' ? '除外：' : '絞り込み：') + d.label;
    const line = p.querySelector('.line'),
      form = p.querySelector('form');
    let val = null,
      op = null;
    if (d.type === 'select') {
      val = document.createElement('select');
      for (const [v, t] of d.options(side)) val.append(new Option(t, v));
    } else if (d.type !== 'none') {
      val = document.createElement('input');
      val.type = d.type;
      if (d.type === 'number') {
        val.min = '0';
        val.inputMode = 'decimal';
      }
      if (d.ph) val.placeholder = d.ph;
    }
    if (val) {
      val.className = 'inp';
      val.setAttribute('aria-label', d.label);
      val.dataset.focus = '';
      if (cur) val.value = cur.value;
      if (d.unit) {
        const wrap = document.createElement('div'),
          unit = document.createElement('span');
        wrap.className = 'unit-field';
        unit.className = 'unit-suffix';
        unit.id = 'conditionUnit';
        unit.textContent = d.unit;
        val.setAttribute('aria-describedby', unit.id);
        wrap.append(val, unit);
        line.append(wrap);
      } else line.append(val);
    }
    if (d.ops?.length > 1) {
      op = document.createElement('select');
      op.className = 'inp op';
      op.setAttribute('aria-label', '比較方法');
      for (const [v, t] of d.ops) op.append(new Option(t, v));
      if (cur?.op) op.value = cur.op;
      line.append(op);
      if (key === 'text' && val) {
        const updatePlaceholder = () => {
          val.placeholder = tr(op.value === 'eq' ? '空欄で本文なし' : d.ph);
        };
        op.addEventListener('change', updatePlaceholder);
        updatePlaceholder();
      }
    } else if (d.ops) {
      const s = document.createElement('span');
      s.className = 'note fixed';
      s.textContent = d.ops[0][1];
      line.append(s);
    }
    if (!line.children.length) line.remove();
    if (d.note) {
      const n = p.querySelector('[data-n]');
      n.hidden = false;
      n.textContent = d.note;
    }
    const acts = p.querySelector('.acts');
    if (cur) {
      const r = document.createElement('button');
      r.type = 'button';
      r.className = 'btn';
      r.innerHTML = ic('trash', 16) + '外す';
      r.onclick = () => {
        conds.splice(index, 1);
        closePop(false);
        renderChips();
        applyNow();
        el(side === 'in' ? 'addIn' : 'addEx').focus();
      };
      acts.append(r);
    }
    const ok = document.createElement('button');
    ok.type = 'submit';
    ok.className = 'btn pri';
    ok.innerHTML = cur ? ic('check', 16) + '更新' : ic('plus', 16) + '追加';
    if (!val) ok.dataset.focus = '';
    acts.append(ok);
    p.querySelector('[data-back]')?.addEventListener('click', () => picker(side, anchor));
    form.onsubmit = e => {
      e.preventDefault();
      const c = {
        side,
        key,
        op: op?.value ?? d.ops?.[0]?.[0] ?? 'eq',
        value: val ? val.value : ''
      };
      const next = cur ? conds.map((x, i) => i === index ? c : x) : [...conds, c];
      try {
        compile(next);
      } catch (err) {
        p.querySelector('.err').textContent = err.message;
        val?.focus();
        return;
      }
      conds = next;
      closePop(false);
      renderChips();
      applyNow();
      (anchor.isConnected ? anchor : el(side === 'in' ? 'addIn' : 'addEx')).focus();
    };
    openPop(p, anchor);
  }
  function sortMenu() {
    const anchor = el('sortBtn'), p = el('pop');
    if (!p.hidden && popAnchor === anchor) {
      closePop();
      return;
    }
    p.setAttribute('aria-label', '並べ替え');
    p.innerHTML = head('in', false) +
      '<form class="form"><div class="line"><select id="sortField" class="inp" aria-label="並べ替え項目"></select>' +
      '<select id="sortDirection" class="inp op" aria-label="並び順"></select></div><div class="acts">' +
      '<button type="submit" class="btn pri">適用</button></div></form>';
    p.querySelector('h2 span').textContent = '並べ替え';
    const field = p.querySelector('#sortField'), direction = p.querySelector('#sortDirection');
    for (const [value, label] of SORT_FIELDS) field.append(new Option(tr(label), value));
    field.value = sortField;
    const updateDirections = () => {
      const previous = direction.value || sortDirection;
      const labels = field.value === 'date' ? ['新しい順', '古い順'] : ['多い順', '少ない順'];
      direction.replaceChildren(new Option(tr(labels[0]), 'desc'), new Option(tr(labels[1]), 'asc'));
      direction.value = previous;
    };
    updateDirections();
    field.onchange = updateDirections;
    p.querySelector('form').onsubmit = e => {
      e.preventDefault();
      sortField = field.value;
      sortDirection = direction.value;
      rows = sortPostRows(rows, sortField, sortDirection);
      page = 0;
      closePop();
      render();
      el('list').scrollTop = 0;
    };
    openPop(p, anchor, '#sortField');
  }
  el('sortBtn').onclick = sortMenu;
  el('addIn').onclick = () => picker('in', el('addIn'));
  el('addEx').onclick = () => picker('ex', el('addEx'));
  el('settingsBtn').onclick = () => el('settings').hidden || el('settings').classList.contains(
    'closing') ? openPop(el('settings'), el('settingsBtn'), '[data-close]') : closePop();
  root.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (el('consent').open) return;
    if (!el('pop').hidden || !el('settings').hidden) {
      e.stopPropagation();
      closePop();
      return;
    }
    if (!busy && !el('confirm').open && !el('acquire').open && !el('resumeCollection').open)
      el('close').click();
  });

  /* ---------- Rendering ---------- */
  const KIND_VIEW = r => r.action === 'unrepost' ? ['repost', 'リポスト'] : r.reply ? ['reply',
    '返信'] : r.quote ? ['quote', '引用'] : ['post', '投稿'];
  const rowDate = r => r.external && r.action === 'unrepost' && r.dateBasis !== 'repost' ? (r
    .date ? '元投稿 ' + fmtDate(r.date) : '元投稿日時不明') : fmtDate(r.date);
  const fmtDate = d => d ? new Date(d).toLocaleString(i18n.lang === 'ja' ? 'ja-JP' : i18n
  .lang, {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }) : '日時不明';

  function controls() {
    const remaining = rows.filter(r => !r.done && !r.uncertain),
      pub = me?.protected === false,
      off = busy || !me;
    el('scan').disabled = off;
    el('stop').hidden = !busy;
    el('stop').disabled = stopped;
    for (const b of el('fbar').querySelectorAll('button')) b.disabled = off;
    for (const x of el('settings').querySelectorAll('input,select,button:not([data-close])')) x
      .disabled = busy || (!me && x.id !== 'uiLanguage');
    el('close').disabled = busy;
    el('settingsBtn').disabled = busy;
    el('sortBtn').disabled = busy || !rows.length;
    el('prev').disabled = page === 0;
    el('next').disabled = (page + 1) * size >= rows.length;
    el('all').disabled = busy || !ready || !remaining.length;
    el('all').checked = remaining.length > 0 && remaining.every(r => selected.has(r.wrapperId));
    el('all').indeterminate = selected.size > 0 && !el('all').checked;
    el('delete').disabled = busy || !store || !el('persist').checked || !ready || !selected
      .size || [...selected].some(k => (cache.rows[k]?.external && me?.protected !== false) || !
        client.canRemove(cache.rows[k]?.action));
    el('delete').title = !store || !el('persist').checked ? '削除にはブラウザへの保存が必要です' : '';
    el('delete').innerHTML = ic('trash', 18) + (selected.size ? selected.size + '件を削除' : '削除');
    el('summary').textContent = rows.length + '件';
    root.querySelector('.lh').hidden = !rows.length;
    const warning = me && !busy && filter ? coverageNotice(cache, filter, me) : '';
    el('coverage').hidden = !warning;
    el('coverage').lastElementChild.textContent = warning;
    const dateWarning = me && !busy && filter ? repostDateNotice(cache, filter, me) : '';
    el('repostDateNotice').hidden = !dateWarning;
    el('repostDateNotice').lastElementChild.textContent = dateWarning;
    el('pageLabel').textContent = rows.length > size ? (page * size + 1) + '–' + Math.min(rows
      .length, (page + 1) * size) : '';
    el('prev').hidden = el('next').hidden = rows.length <= size;
    const all = Object.values(cache.rows);
    el('cacheInfo').textContent = 'このブラウザに ' + all.filter(r => !r.done).length + '件保存中' + (all
        .some(r => r.uncertain) ? ' · 結果不明 ' + all.filter(r => r.uncertain).length + '件' : '') +
      (store ? '' : ' · メモリのみ');
  }

  function showPostText(node, r) {
    const txt = postBody(r);
    if (!txt) return;
    let at = 0;
    for (const m of txt.matchAll(/https?:\/\/[^\s<>"「」『』]+/g)) {
      const value = m[0],
        url = safePostUrl(value);
      if (!url) continue;
      node.append(document.createTextNode(txt.slice(at, m.index)));
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.referrerPolicy = 'no-referrer';
      a.textContent = value;
      a.addEventListener('click', e => e.stopPropagation());
      node.append(a);
      at = m.index + value.length;
    }
    node.append(document.createTextNode(txt.slice(at)));
  }

  function postThumbs(r) {
    const box = document.createElement('div');
    box.className = 'thumbs';
    for (const m of (Array.isArray(r.previews) ? r.previews : []).slice(0, 4)) {
      const src = safePostUrl(m?.src);
      if (!src || new URL(src).origin !== 'https://pbs.twimg.com') continue;
      const a = document.createElement('a');
      a.className = 'thumb';
      a.href = src;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', m.type === 'video' ? '動画サムネイルを開く' : '画像を開く');
      a.addEventListener('click', e => e.stopPropagation());
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      if (m.alt) img.dataset.noI18n = '';
      img.alt = m.alt || (m.type === 'video' ? '動画サムネイル' : '投稿画像');
      img.src = src;
      img.addEventListener('error', () => {
        img.remove();
        a.textContent = '画像を開く';
      }, {
        once: true
      });
      a.append(img);
      if (m.type === 'video') {
        const tag = document.createElement('small');
        tag.textContent = '動画';
        a.append(tag);
      }
      box.append(a);
    }
    return box.childElementCount ? box : null;
  }
  // Shift selection is scoped to the visible page; rerenders invalidate the anchor.
  function selectPost(r, checked, range) {
    if (!ready || busy || r.done || r.uncertain) return;
    const visible = rows.slice(page * size, (page + 1) * size);
    const i = visible.findIndex(x => x.wrapperId === r.wrapperId),
      a = visible.findIndex(x => x.wrapperId === rangeAnchor);
    if (i < 0) return;
    const targets = range && a >= 0 ? visible.slice(Math.min(a, i), Math.max(a, i) + 1) : [r];
    for (const x of targets) {
      if (x.done || x.uncertain) continue;
      checked ? selected.add(x.wrapperId) : selected.delete(x.wrapperId);
    }
    if (!range || a < 0) rangeAnchor = r.wrapperId;
    for (const cb of el('list').querySelectorAll('input[type=checkbox]')) cb.checked = selected
      .has(cb.dataset.postId);
    controls();
  }

  function render() {
    rangeAnchor = null;
    const list = el('list');
    list.replaceChildren();
    if (!rows.length) {
      const d = document.createElement('div');
      d.className = 'empty';
      const has = Object.values(cache.rows).some(r => r.ownerId === me?.id && !r.done && !r
        .uncertain);
      d.innerHTML = '<span class="badge">' + ic(has ? 'filter' : 'download', 24) +
        '</span><h2></h2><p></p>';
      d.querySelector('h2').textContent = !me ? '接続しています' : has ? '条件に一致する投稿はありません' :
        '投稿はまだ取得していません';
      d.querySelector('p').textContent = !me ? '' : has ? '条件を外すか変更してください。' : '「' + '投稿を取得' +
        '」で一覧を作成します。';
      list.append(d);
    }
    for (const r of rows.slice(page * size, (page + 1) * size)) {
      const row = document.createElement('article');
      row.className = 'row';
      const lab = document.createElement('div');
      lab.className = 'row-content';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selected.has(r.wrapperId);
      cb.disabled = !ready || busy || r.uncertain || r.done;
      cb.dataset.postId = r.wrapperId;
      cb.addEventListener('click', e => selectPost(r, cb.checked, e.shiftKey));
      row.addEventListener('click', e => {
        if (cb.disabled || e.target.closest('a,button,input,select,textarea,label')) return;
        selectPost(r, !cb.checked, e.shiftKey);
      });
      const body = document.createElement('div');
      body.style.minWidth = '0';
      const [k, kl] = KIND_VIEW(r);
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.innerHTML = ic(k, 15) + '<span></span>';
      meta.lastChild.textContent = kl + ' · ' + rowDate(r);
      if (r.pinned === true) meta.insertAdjacentHTML('beforeend', '<span class="tag">' + ic(
        'pin', 12) + '固定</span>');
      const t = document.createElement('p');
      t.className = 'txt';
      showPostText(t, r);
      const n = document.createElement('div');
      n.className = 'nums';
      n.innerHTML = '<span title="いいね">' + ic('heart', 14) +
        '<b></b></span><span title="リポスト">' + ic('repost', 14) + '<b></b></span>' + (r.media ?
          '<span>' + ic('image', 14) + 'メディア</span>' : '');
      const bs = n.querySelectorAll('b');
      bs[0].textContent = r.likes ?? '–';
      bs[1].textContent = r.reposts ?? '–';
      const text = postBody(r);
      cb.setAttribute('aria-label', kl + ' ' + rowDate(r) + (text ? '：' + text.slice(0, 40) : ''));
      body.append(meta);
      if (text) body.append(t);
      const thumbs = postThumbs(r);
      if (thumbs) body.append(thumbs);
      body.append(n);
      lab.append(cb, body);
      const a = document.createElement('a');
      a.className = 'ib';
      a.href = 'https://x.com/' + r.author + '/status/' + r.id;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.title = 'Xで開く';
      a.setAttribute('aria-label', 'Xで開く');
      a.innerHTML = ic('external', 17);
      row.append(lab, a);
      list.append(row);
    }
    controls();
  }

  /* ---------- Data flow ---------- */
  async function save() {
    cache.settings.speed = el('speed').value;
    if (store && el('persist').checked) await store.save(cache);
  }

  function matchingRows(f) {
    return sortPostRows(Object.values(cache.rows).filter(r => r.ownerId === me.id && matchesRow(r, f)),
      sortField, sortDirection);
  }

  function apply(f) {
    filter = f;
    rows = matchingRows(f);
    page = 0;
    selected.clear();
    ready = true;
    render();
  }

  function applyNow() {
    if (!me || busy) {
      render();
      return;
    }
    try {
      apply(filters());
      msg(rows.length + '件が条件に一致。' + (!rows.every(r => client.canRemove(r.action)) ?
        '一部の投稿を削除できません。' : ''));
    } catch (e) {
      msg(e.message, true);
    }
  }

  function setBusy(v) {
    busy = v;
    if (v) {
      stopped = false;
      closePop(false);
    }
    controls();
  }
  async function run(resume = false) {
    let f;
    try {
      f = filters()
    } catch (e) {
      msg(e.message, true);
      return
    }
    setBusy(true);
    ready = false;
    selected.clear();
    let removed = 0;
    try {
      const jobs = plan(f, me);
      requireOK(jobs.every(j => REGISTRY.operations[j.op]), 'main.jsから必要なAPI定義を取得できません: ' +
        jobs.filter(j => !REGISTRY.operations[j.op]).map(j => j.op).join(', '));
      client.checkAccount(me);
      prepareCollection(cache, jobs, resume);
      await save();
      for (const j of jobs) {
        if (stopped) break;
        let st = beginCollection(cache, j);
        while (!stopped && !st?.complete) {
          msg('取得中 · ' + Object.values(cache.rows).filter(r => r.ownerId === me.id).length +
            '件');
          let p;
          try {
            p = await client.timeline(me, j, st?.cursor ?? null);
          } catch (e) {
            if (stopped && e.message === '停止しました') break;
            throw e;
          }
          st = ingest(cache, j, p);
          await save();
          rows = matchingRows(f);
          render();
          if (st.blocked) throw Error('カーソルが循環しました');
          if (reachedBoundary(j, p, f)) {
            st.boundary = {
              kind: j.vars.sortByMostLiked ? 'likes' : 'date',
              min: j.vars.sortByMostLiked ? f.minLikes : f.from
            };
            await save();
            break;
          }
        }
        if (st) {
          removed += reconcileRefresh(cache, j, f, me, {
            confirmedEnd: st.terminated === true,
            partial: stopped || !!st.boundary
          });
          await save();
        }
      }
      apply(f);
      busy = false;
      msg((stopped ? '取得を停止しました。' : '取得完了。') + rows.length + '件が条件に一致。' +
        (removed ? '再取得で見つからなかった' + removed + '件を除外しました。' : '') +
        (!rows.every(r => client.canRemove(r.action)) ? '一部の投稿を削除できません。' : ''));
    } catch (e) {
      apply(f);
      ready = false;
      busy = false;
      msg(e.message + '。取得を停止しました', true);
      rateNotice(e, 'read');
    } finally {
      setBusy(false);
      render();
    }
  }
  const fxJob = f => ({
    op: 'FxPublic',
    vars: {
      userId: me.id,
      withReplies: f.kind !== 'posts',
      routeRevision: 4
    }
  });
  let pendingCollection = null;

  function startCollection(method) {
    if (!me || busy || el('resumeCollection').open) return;
    try {
      const f = filters(),
        jobs = method === 'fx' ? [fxJob(f)] : plan(f, me);
      if (!jobs.some(j => resumableCollection(cache, j))) {
        (method === 'fx' ? runFx : run)(false);
        return;
      }
      pendingCollection = method;
      el('resumeCollection').showModal();
    } catch (e) {
      msg(e.message, true);
    }
  }

  function decideCollection(resume) {
    const method = pendingCollection;
    pendingCollection = null;
    el('resumeCollection').close();
    if (method)(method === 'fx' ? runFx : run)(resume);
  }
  el('resumeContinue').onclick = () => decideCollection(true);
  el('resumeRestart').onclick = () => decideCollection(false);
  el('resumeCancel').onclick = () => {
    pendingCollection = null;
    el('resumeCollection').close();
  };
  el('resumeCollection').addEventListener('cancel', () => {
    pendingCollection = null;
  });
  el('scan').onclick = () => {
    if (!me || busy) return;
    if (me.protected !== false) {
      startCollection('x');
      return;
    }
    try {
      filters();
      el('chooseFx').disabled = false;
      el('acquire').showModal();
    } catch (e) {
      msg(e.message, true);
    }
  };
  el('chooseCancel').onclick = () => el('acquire').close();
  el('chooseX').onclick = () => {
    el('acquire').close();
    startCollection('x');
  };
  el('chooseFx').onclick = () => {
    el('acquire').close();
    startCollection('fx');
  };
  async function runFx(resume = false) {
    let f;
    try {
      f = filters();
      requireOK(me?.protected === false, '公開状態を確認できません');
    } catch (e) {
      msg(e.message, true);
      return;
    }
    const j = fxJob(f),
      {
        withReplies
      } = j.vars;
    const popup = window.open(FX_ORIGIN + '/fx-bridge.html?v=4&lang=' + i18n.lang, '_blank');
    if (!popup) {
      msg('取得用タブを開けません。ポップアップを許可してください', true);
      return;
    }
    setBusy(true);
    ready = false;
    selected.clear();
    let total = 0;
    try {
      client.checkAccount(me);
      prepareCollection(cache, [j], resume);
      await save();
      let st = beginCollection(cache, j);
      let result;
      try {
        result = await fxPopup({
          popup,
          me,
          withReplies,
          speed: el('speed').value,
          initialCursor: st?.cursor ?? null,
          can: () => !stopped,
          onWait: () => msg('FxTwitterのレート制限により待機中'),
          onPage: async p => {
            const fresh = p.rows.filter(r => !cache.rows[r.wrapperId] || cache.rows[r
                .wrapperId].external || Date.now() - cache.rows[r.wrapperId]
              .observedAt >= CACHE_TTL);
            st = ingest(cache, j, p);
            total += fresh.length;
            await save();
            rows = matchingRows(f);
            render();
            msg('公開投稿を取得中 · ' + total + '件');
            requireOK(!st.blocked, 'カーソルが循環しました');
          }
        });
      } catch (e) {
        if (stopped && e.message === '停止しました') result = 'stop';
        else throw e;
      }
      const removed = reconcileRefresh(cache, j, f, me, {
        confirmedEnd: result === 'end',
        partial: result === 'stop' || result === 'limit'
      });
      await save();
      apply(f);
      busy = false;
      msg(total + '件取得しました。' +
        (result === 'limit' ? '取得上限に達しました。続きから取得できます。' :
          result === 'stop' ? '取得を停止しました。' : '') +
        (removed ? '再取得で見つからなかった' + removed + '件を除外しました。' : '') +
        (!rows.every(r => client.canRemove(r.action)) ? '一部の投稿を削除できません。' : ''));
    } catch (e) {
      apply(f);
      busy = false;
      msg(e.message, true);
      rateNotice(e, 'read');
    } finally {
      try {
        popup.close()
      } catch {}
      setBusy(false);
      render();
    }
  }
  el('stop').onclick = () => {
    stopped = true;
    controls();
    msg('停止しています…');
  };
  el('all').onchange = () => {
    selected = el('all').checked ? new Set(rows.filter(r => !r.uncertain && !r.done).map(r =>
      r.wrapperId)) : new Set();
    render();
  };
  el('prev').onclick = () => {
    page--;
    render();
    el('list').scrollTop = 0;
  };
  el('next').onclick = () => {
    page++;
    render();
    el('list').scrollTop = 0;
  };
  el('clear').onclick = async () => {
    if (!confirm(tr('このアカウントの保存データ（結果不明の記録を含む）を消去しますか？'))) return;
    try {
      await store?.clear();
      cache = emptyCache();
      rows = [];
      selected.clear();
      ready = false;
      closePop();
      render();
      msg('保存済みデータを消去しました。');
    } catch (e) {
      msg(e.message, true);
    }
  };
  el('persist').onchange = async () => {
    try {
      if (!el('persist').checked) await store?.clear();
      else await save();
      controls();
    } catch (e) {
      msg(e.message, true);
    }
  };
  el('speed').onchange = () => save().catch(e => msg(e.message, true));
  el('close').onclick = () => {
    observer?.disconnect();
    i18n.stop();
    window.removeEventListener('resize', scheduleViewport);
    window.removeEventListener('scroll', scheduleViewport);
    visual?.removeEventListener('resize', scheduleViewport);
    visual?.removeEventListener('scroll', scheduleViewport);
    root.removeEventListener('toggle', reposition, true);
    root.removeEventListener('focusin', scheduleViewport);
    root.removeEventListener('focusout', scheduleViewport);
    finishClose();
    if (viewportFrame) cancelAnimationFrame(viewportFrame);
    store?.close();
    releaseLock?.();
    host.remove();
  };

  /* ---------- Deletion ---------- */
  let confirmedSelection = null;
  el('delete').onclick = () => {
    if (busy || el('delete').disabled || el('confirm').open) return;
    const sel = rows.filter(r => selected.has(r.wrapperId));
    if (!sel.length || sel.length !== selected.size) return;
    confirmedSelection = {
      owner: me.id,
      ids: new Set(sel.map(r => r.wrapperId))
    };
    const nd = sel.filter(r => r.action === 'delete').length,
      nu = sel.length - nd;
    el('confirmCounts').textContent = [nd ? '投稿の削除 ' + nd + '件' : '', nu ? 'リポスト解除 ' + nu +
      '件' : ''
    ].filter(Boolean).join(' · ');
    const review = el('review');
    review.replaceChildren();
    review.parentElement.open = false;
    for (const r of sel.slice(0, 20)) {
      const a = document.createElement('article'),
        m = document.createElement('div'),
        t = document.createElement('p');
      m.className = 'meta';
      m.textContent = KIND_VIEW(r)[1] + ' · ' + rowDate(r);
      t.className = 'txt';
      showPostText(t, r);
      a.append(m);
      if (postBody(r)) a.append(t);
      const thumbs = postThumbs(r);
      if (thumbs) a.append(thumbs);
      review.append(a);
    }
    if (sel.length > 20) {
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = '先頭20件を表示（残り' + (sel.length - 20) + '件は一覧で確認できます）';
      review.append(note);
    }
    el('confirm').showModal();
    el('cancel').focus();
  };
  el('cancel').onclick = () => {
    confirmedSelection = null;
    el('confirm').close();
  };
  el('confirm').addEventListener('cancel', () => {
    confirmedSelection = null;
  });
  el('commit').onclick = async () => {
    if (!el('confirm').open || !confirmedSelection || busy) return;
    const snapshot = confirmedSelection;
    confirmedSelection = null;
    el('confirm').close();
    setBusy(true);
    let n = 0;
    try {
      requireOK(store && el('persist').checked, '削除には永続保存が必要です');
      const targets = rows.filter(r => selected.has(r.wrapperId));
      requireOK(snapshot.owner === me.id && snapshot.ids.size === selected.size && [...
          selected
        ].every(id => snapshot.ids.has(id)) && targets.length === selected.size && targets
        .length > 0 && targets.every(r => (!r.external || me.protected === false) &&
          matchesRow(r, filters()) && client.canRemove(r.action)),
        '候補または条件が変更されました。再取得してください');
      client.checkAccount(me);
      for (const r of targets) {
        if (stopped) break;
        requireOK(!r.uncertain && !r.done && r.ownerId === me.id, '対象が不正です');
        msg('削除中 · ' + (n + 1) + ' / ' + targets.length);
        await client.remove(me, r, async () => {
          r.uncertain = true;
          await save();
        });
        r.uncertain = false;
        r.done = true;
        delete cache.rows[r.wrapperId].text;
        delete r.displayText;
        delete r.previews;
        delete r.expandedLinks;
        await save();
        n++;
        selected.delete(r.wrapperId);
      }
      apply(filter);
      busy = false;
      msg(n + '件の成功を確認しました。' + (stopped ? '停止しました。残りは選び直せます。' : ''));
    } catch (e) {
      ready = false;
      selected.clear();
      busy = false;
      msg(n + '件の成功を確認。' + e.message + '。結果不明の投稿は再送しません。Xで確認してください', true);
      rateNotice(e, 'write', n);
    } finally {
      setBusy(false);
      render();
    }
  };

  /* ---------- Connection ---------- */
  async function connect(force = false) {
    setBusy(true);
    render();
    try {
      msg('API定義を確認しています');
      const next = await discoverMain({
        scripts: [...document.scripts].map(s => s.src),
        fetcher: (p, o) => fetch(p, o),
        force
      });
      REGISTRY_RECORD = next;
      REGISTRY = next.registry;
      client = newClient();
      const account = await client.identity();
      const resetIfChanged = () => {
        if (cache.settings.parserRev !== TIMELINE_PARSER_REV || cache.settings
          .registryKey !== registryFingerprint(REGISTRY.operations)) {
          cache.jobs = {};
          if (cache.settings.parserRev !== TIMELINE_PARSER_REV)
            for (const r of Object.values(cache.rows))
              if (!r.done && !r.uncertain) r.observedAt = 0;
          cache.settings.registryKey = registryFingerprint(REGISTRY.operations);
          cache.settings.parserRev = TIMELINE_PARSER_REV;
          return true;
        }
        return false;
      };
      if (me) {
        requireOK(me.id === account.id, 'アカウントが変更されました。ツールを閉じて開き直してください');
        me = account;
        if (resetIfChanged()) {
          ready = false;
          selected.clear();
          await save();
        }
        busy = false;
        msg('API定義を再解析しました。' + next.diagnostics.join(' / '));
        return;
      }
      me = account;
      el('account').textContent = '@' + me.handle;
      try {
        if (navigator.locks) {
          const held = await new Promise((resolve, reject) => {
            navigator.locks.request('x-cleanup-' + me.id, {
              ifAvailable: true
            }, lock => {
              if (!lock) {
                resolve(false);
                return;
              }
              return new Promise(done => {
                releaseLock = done;
                resolve(true);
              });
            }).catch(reject);
          });
          if (!held) {
            me = null;
            throw Error('別のタブでツールを実行中です');
          }
        }
        store = await openCache(me.id);
        cache = await store.load();
        el('speed').value = cache.settings.speed ?? 'normal';
        if (resetIfChanged()) await save();
      } catch (e) {
        if (!me) throw e;
        store?.close();
        store = null;
      }
      busy = false;
      apply(filters());
      msg(!store ? 'このブラウザに保存できないため、削除は使えません' : rows.length ? '取得済みの投稿 ' + rows.length +
        '件を表示しています' : '接続しました', !store);
    } catch (e) {
      ready = false;
      selected.clear();
      el('account').textContent = '接続失敗';
      busy = false;
      msg(e.message, true);
      rateNotice(e, 'connect');
    } finally {
      setBusy(false);
      render();
    }
  }
  // Require a fresh acknowledgement before any API discovery or account request.
  const accepted = await new Promise(resolve => {
    const d = el('consent');
    const done = v => {
      d.close();
      resolve(v);
    };
    el('acceptConsent').onclick = () => done(true);
    el('declineConsent').onclick = () => done(false);
    d.addEventListener('cancel', e => {
      e.preventDefault();
      done(false);
    }, {
      once: true
    });
    d.showModal();
  });
  if (!accepted) {
    el('close').click();
    return;
  }
  await connect();
})();
