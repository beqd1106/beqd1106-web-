/* ネタ箱 — スマホアプリ（PWA）
 * 通信は同じドメインの /netabako/api だけ（Cloudflare が Google Apps Script に中継する）。
 * 鍵は招待リンクの # の後ろ（t=...）。# 以降はサーバーに送られない。端末の localStorage に保存する。
 */
'use strict';
const API = '/netabako/api';
const LS = { key: 'netabako.t', draft: 'netabako.draft', install: 'netabako.installClosed' };
const $ = (id) => document.getElementById(id);
const state = { t: '', data: null, dataUrl: null, kw: [], angles: [], pillar: '', sid: '', mineLoaded: false };
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3000); }
function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 保存できない端末 */ } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* */ } }
function newSid() { return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^\w-]/g, ''); }
const TOKEN_RE = /^[0-9a-f]{40,128}$/;

/* ---------------- 通信 ---------------- */
async function api(action, body) {
  let res;
  try {
    res = await fetch(API, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', cache: 'no-store',
      body: JSON.stringify(Object.assign({ action, t: state.t }, body || {})),
    });
  } catch (e) {
    const err = new Error(navigator.onLine ? 'つながりませんでした。少し待ってからもう一度押してください' : '電波がありません。つながる場所でもう一度押してください（入力は残っています）');
    err.code = 'net'; throw err;
  }
  let j = null;
  try { j = await res.json(); } catch (e) { /* */ }
  if (!j || !j.ok) {
    const err = new Error((j && j.error) || 'うまくいきませんでした（' + res.status + '）。もう一度押してください');
    err.code = (j && j.code) || (res.status === 401 ? 'auth' : 'server'); throw err;
  }
  return j;
}

/* ---------------- 鍵 ---------------- */
function readHashToken() {
  const m = location.hash.match(/(?:^#|&)t=([0-9a-f]{40,128})/);
  return m ? m[1] : '';
}
function tokenFromText(s) {
  s = String(s || '').trim();
  const m = s.match(/[#&]t=([0-9a-f]{40,128})/);
  if (m) return m[1];
  return TOKEN_RE.test(s) ? s : '';
}
function cleanUrl() { try { history.replaceState(null, '', location.pathname); } catch (e) { /* */ } }

function boot() {
  const fromHash = readHashToken();
  if (fromHash) {
    lsSet(LS.key, fromHash);
    // iPhone はホーム画面のアプリと Safari で保存場所が別。追加前は # を残して、追加したアプリにも鍵が渡るようにする
    if (standalone || !isIOS) cleanUrl();
  }
  state.t = fromHash || lsGet(LS.key);
  if (!state.t) return showWelcome();
  startApp();
}

function showWelcome(msg) {
  $('vApp').hidden = true; $('vWelcome').hidden = false;
  if (msg) { $('wErr').textContent = msg; $('wErr').hidden = false; }
}
$('inviteGo').onclick = () => {
  const t = tokenFromText($('inviteIn').value);
  if (!t) { $('wErr').textContent = '招待リンクの形が違うようです。届いたリンクをそのまま貼り付けてください'; $('wErr').hidden = false; return; }
  lsSet(LS.key, t); state.t = t; $('wErr').hidden = true; startApp();
};
$('pasteBtn').onclick = async () => {
  try { $('inviteIn').value = await navigator.clipboard.readText(); } catch (e) { $('inviteIn').focus(); toast('長押しして「ペースト」を選んでください'); }
};
$('signOut').onclick = () => {
  if (!confirm('この端末から鍵を外します。また使うときは招待リンクを開き直します。よいですか？')) return;
  lsDel(LS.key); lsDel(LS.draft); state.t = ''; cleanUrl(); showWelcome();
};

/* ---------------- 起動 ---------------- */
async function startApp() {
  $('vWelcome').hidden = true; $('vApp').hidden = false;
  $('themeBox').innerHTML = '<div class="skel skel-theme"></div>';
  $('kwChips').innerHTML = '<div class="skel skel-chips"></div>';
  setupInstall();
  restoreDraft();
  try {
    const d = await api('formInit');
    state.data = d;
    $('meName').textContent = d.me + ' さん';
    renderTheme(d.theme); renderStock(d.stock);
    renderKeywords(); renderAngles(); renderPillars();
    updateNeed();
  } catch (e) {
    if (e.code === 'auth') { lsDel(LS.key); state.t = ''; cleanUrl(); return showWelcome(e.message); }
    $('themeBox').innerHTML = `<div class="alert alert-bad">${esc(e.message)}<br><button class="btn btn-secondary btn-sm" type="button" id="reloadBtn">読み込み直す</button></div>`;
    $('reloadBtn').onclick = () => location.reload();
    $('kwChips').innerHTML = '';
  }
}

function renderTheme(th) {
  if (!th) { $('themeBox').innerHTML = ''; return; }
  $('themeBox').innerHTML = `<button type="button" class="theme" id="theme"><svg><use href="#i-bulb"/></svg><span><small>迷ったらこのお題</small><b>${esc(th.title)}</b>${th.hint ? `<p class="hint">${esc(th.hint)}</p>` : ''}</span></button>`;
  $('theme').onclick = () => {
    if (!$('memo').value) { $('memo').value = th.title + '：'; }
    $('memo').focus(); count(); saveDraft();
  };
}
function renderStock(st) {
  if (!st) return;
  const b = (label, x) => x ? `<span class="badge ${x.stock === 0 ? 'b-bad' : x.thin ? 'b-warn' : 'b-ok'}">${label} 残り${x.stock}件</span>` : '';
  const low = st.ig && st.ig.thin;
  $('stockLine').innerHTML = b('Instagram', st.ig) + b('ストーリーズ', st.st) + b('Threads', st.th) +
    (low ? '<span class="badge b-warn">ネタ募集中</span>' : '');
}

/* ---------------- キーワード・切り口・テーマ ---------------- */
function chipHtml(label, on, cls) { return `<button type="button" class="chip ${cls || ''}" aria-pressed="${on}" data-v="${esc(label)}">${esc(label)}</button>`; }
function renderKeywords() {
  const base = (state.data && state.data.keywords) || [];
  const extra = state.kw.filter((k) => base.indexOf(k) < 0);
  $('kwChips').innerHTML = base.map((k) => chipHtml(k, state.kw.indexOf(k) >= 0)).join('') + extra.map((k) => chipHtml(k, true, 'mine')).join('');
}
function renderAngles() {
  const list = (state.data && state.data.angles) || [];
  $('angleChips').innerHTML = list.map((a) => chipHtml(a.name, state.angles.indexOf(a.name) >= 0, 'angle')).join('');
  updatePlaceholder();
}
function renderPillars() {
  const list = (state.data && state.data.pillars) || [];
  $('pillarChips').innerHTML = list.map((p) => chipHtml(p, p === state.pillar)).join('');
}
$('kwChips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  const v = b.dataset.v; const i = state.kw.indexOf(v);
  if (i >= 0) state.kw.splice(i, 1); else if (state.kw.length < 8) state.kw.push(v); else return toast('キーワードは8つまでです');
  renderKeywords(); updateNeed(); saveDraft();
});
function addKw() {
  const v = $('kwIn').value.replace(/^#/, '').trim().slice(0, 20);
  if (!v) return;
  if (state.kw.indexOf(v) < 0) { if (state.kw.length >= 8) return toast('キーワードは8つまでです'); state.kw.push(v); }
  $('kwIn').value = ''; renderKeywords(); updateNeed(); saveDraft();
}
$('kwAdd').onclick = addKw;
$('kwIn').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addKw(); } });
$('angleChips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  const v = b.dataset.v; const i = state.angles.indexOf(v);
  if (i >= 0) state.angles.splice(i, 1); else if (state.angles.length < 3) state.angles.push(v); else return toast('切り口は3つまでです');
  renderAngles(); updateNeed(); saveDraft();
});
$('pillarChips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  state.pillar = state.pillar === b.dataset.v ? '' : b.dataset.v; renderPillars(); saveDraft();
});
function updatePlaceholder() {
  const list = (state.data && state.data.angles) || [];
  const last = state.angles.length ? list.find((a) => a.name === state.angles[state.angles.length - 1]) : null;
  $('memo').placeholder = last ? last.hint : (state.dataUrl ? '例：新人歓迎ランチ。3年目の先輩が幹事' : '例：入社前は黙々と作業する印象。実際は相談が多い');
}
function count() { $('memoCount').textContent = $('memo').value.length; }
$('memo').addEventListener('input', () => { count(); updateNeed(); saveDraft(); });
['urgent', 'storyOnly', 'faceChecked'].forEach((id) => $(id).addEventListener('change', () => { $('faceBox').classList.remove('attn'); updateNeed(); saveDraft(); }));

/* ---------------- 下書きを端末に残す（カメラから戻ったときや電波切れでも消えない） ---------------- */
function saveDraft() {
  lsSet(LS.draft, JSON.stringify({ kw: state.kw, angles: state.angles, pillar: state.pillar, memo: $('memo').value,
    urgent: $('urgent').checked, storyOnly: $('storyOnly').checked, sid: state.sid, at: Date.now() }));
}
function restoreDraft() {
  let d = null; try { d = JSON.parse(lsGet(LS.draft) || 'null'); } catch (e) { d = null; }
  if (!d || Date.now() - (d.at || 0) > 3 * 86400000) { state.sid = newSid(); return; }
  state.kw = d.kw || []; state.angles = d.angles || []; state.pillar = d.pillar || '';
  $('memo').value = d.memo || ''; $('urgent').checked = !!d.urgent; $('storyOnly').checked = !!d.storyOnly;
  state.sid = d.sid || newSid(); count();
}
function clearDraft() { lsDel(LS.draft); }

/* ---------------- 写真：Instagram 向けに整える（JPEG・縦横比 4:5〜1.91:1・幅1080px・位置情報なし） ---------------- */
async function loadBitmap(file) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* 下へ */ }
  }
  return await new Promise((ok, ng) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ng(new Error('この写真は読み込めませんでした。別の写真を選んでください'));
    img.src = URL.createObjectURL(file);
  });
}
function fitForInstagram(src) {
  const w = src.width, h = src.height, r = w / h;
  const MIN = 4 / 5, MAX = 1.91, OUT_W = 1080, CROP_OK = 0.15;
  const target = Math.min(Math.max(r, MIN), MAX);
  const cw = OUT_W, ch = Math.round(OUT_W / target);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  const loss = r < MIN ? 1 - r / MIN : (r > MAX ? 1 - MAX / r : 0);
  let note = '';
  if (loss === 0) {
    g.drawImage(src, 0, 0, cw, ch);
  } else if (loss <= CROP_OK) {
    if (r < MIN) { const sh = w / MIN, sy = (h - sh) * 0.4; g.drawImage(src, 0, sy, w, sh, 0, 0, cw, ch); }
    else { const sw = h * MAX, sx = (w - sw) / 2; g.drawImage(src, sx, 0, sw, h, 0, 0, cw, ch); }
    note = '端を少し切りました';
  } else {
    const cover = Math.max(cw / w, ch / h);
    g.filter = 'blur(28px) brightness(.8)';
    g.drawImage(src, (cw - w * cover) / 2, (ch - h * cover) / 2, w * cover, h * cover);
    g.filter = 'none';
    const fit = Math.min(cw / w, ch / h);
    g.drawImage(src, (cw - w * fit) / 2, (ch - h * fit) / 2, w * fit, h * fit);
    note = '全体が入るように背景を足しました';
  }
  return { dataUrl: c.toDataURL('image/jpeg', 0.86), note };
}
async function onFile(e) {
  const f = e.target.files && e.target.files[0];
  const label = e.target.closest('.pick-btn');
  if (!f) return;
  $('err').hidden = true;
  if (!/^image\//.test(f.type || 'image/')) { showErr('写真のファイルを選んでください'); e.target.value = ''; return; }
  label.classList.add('busy'); const span = label.querySelector('span'); const txt = span.textContent; span.textContent = '整えています…';
  try {
    const bmp = await loadBitmap(f);
    const out = fitForInstagram(bmp);
    if (bmp.close) bmp.close();
    state.dataUrl = out.dataUrl;
    $('previewImg').src = out.dataUrl;
    $('previewInfo').textContent = out.note || 'このまま使えます';
    $('pick').hidden = true; $('preview').hidden = false; $('preview').classList.add('fade-in');
    $('faceChecked').checked = false;
    updatePlaceholder(); updateNeed();
  } catch (err) { showErr(err.message || String(err)); }
  finally { label.classList.remove('busy'); span.textContent = txt; e.target.value = ''; }
}
$('fileCam').addEventListener('change', onFile);
$('fileLib').addEventListener('change', onFile);
$('changePhoto').onclick = () => { state.dataUrl = null; $('preview').hidden = true; $('pick').hidden = false; $('faceChecked').checked = false; updatePlaceholder(); updateNeed(); };

/* ---------------- 送れるかどうかを常に見せる ---------------- */
function missing() {
  const memo = $('memo').value.trim();
  const hasWords = state.kw.length || state.angles.length || memo.length >= 2;
  if (!hasWords) return 'キーワードか「何がよかった？」を1つ選ぶ';
  if (!state.dataUrl && !state.kw.length && memo.length < 2) return '写真がないときは、キーワードかひとことを入れる';
  if (state.dataUrl && !$('faceChecked').checked) return '写っている人の確認にチェック';
  return '';
}
function updateNeed() {
  const m = missing();
  $('need').textContent = m ? 'あと：' + m : '送れます';
  $('need').classList.toggle('ready', !m);
}
function showErr(msg, retry) {
  const el = $('err');
  el.innerHTML = esc(msg) + (retry ? '<br><button class="btn btn-secondary btn-sm" type="button" id="retry">もう一度送る</button>' : '');
  el.hidden = false; el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (retry) $('retry').onclick = () => $('form').requestSubmit();
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('err').hidden = true;
  const m = missing();
  if (m) {
    if (/写っている人/.test(m)) { $('faceBox').classList.add('attn'); $('faceBox').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    else showErr('あと少し：' + m);
    return;
  }
  const btn = $('submit'); btn.disabled = true; const html = btn.innerHTML; btn.innerHTML = '<span class="spin"></span>送っています…';
  saveDraft();
  try {
    const r = await api('submit', {
      keywords: state.kw, angles: state.angles, memo: $('memo').value.trim(), pillar: state.pillar,
      urgent: $('urgent').checked, storyOnly: $('storyOnly').checked, faceChecked: $('faceChecked').checked,
      imageDataUrl: state.dataUrl, submissionId: state.sid,
    });
    renderStock(r.stock);
    clearDraft();
    $('doneSub').textContent = $('storyOnly').checked ? 'ストーリーズ用に受け取りました。確認が済んだら出ます。' : 'ありがとうございます。出る日が決まったら「自分のネタ」に表示されます。';
    show('done');
    state.mineLoaded = false;
  } catch (err) {
    if (err.code === 'auth') { lsDel(LS.key); state.t = ''; return showWelcome(err.message); }
    showErr(err.message, err.code === 'net' || err.code === 'server');
  } finally { btn.disabled = false; btn.innerHTML = html; }
});

function resetForm() {
  state.dataUrl = null; state.kw = []; state.angles = []; state.pillar = ''; state.sid = newSid();
  $('memo').value = ''; count(); $('urgent').checked = false; $('storyOnly').checked = false; $('faceChecked').checked = false;
  $('preview').hidden = true; $('pick').hidden = false; $('more').open = false;
  renderKeywords(); renderAngles(); renderPillars(); updateNeed();
}
$('again').onclick = () => { resetForm(); show('send'); };
$('toMine').onclick = () => show('mine');

/* ---------------- 画面の切り替え ---------------- */
function show(v) {
  $('vSend').hidden = v !== 'send'; $('vDone').hidden = v !== 'done'; $('vMine').hidden = v !== 'mine';
  $('bar').hidden = v !== 'send';
  $('tabSend').setAttribute('aria-selected', v !== 'mine'); $('tabMine').setAttribute('aria-selected', v === 'mine');
  window.scrollTo({ top: 0 });
  if (v === 'mine' && !state.mineLoaded) loadMine();
}
$('tabSend').onclick = () => { if (!$('vDone').hidden) resetForm(); show('send'); };
$('tabMine').onclick = () => show('mine');

async function loadMine() {
  $('mineList').innerHTML = '<div class="skel skel-row"></div><div class="skel skel-row"></div>';
  try {
    const d = await api('mine');
    state.mineLoaded = true;
    $('mineCount').textContent = d.sent || d.list.length;
    const live = d.list.filter((x) => x.state === '公開').length;
    $('mineNote').textContent = live ? 'そのうち ' + live + ' 件が公開されました。いつもありがとうございます。' : '公開されたら、ここにリンクと反応が出ます。';
    if (!d.list.length) { $('mineList').innerHTML = '<div class="empty card"><b>まだ送っていません</b>「送る」から1枚どうぞ。写真がなくても送れます。</div>'; return; }
    const cls = { '公開': 'b-ok', '掲載予定': 'b-ink', '確認待ち': 'b-warn', '下書き中': 'b-muted', '今回は見送り': 'b-muted', '確認中': 'b-bad' };
    $('mineList').innerHTML = d.list.map((x) => {
      const plan = [x.igAt ? 'Instagram ' + x.igAt : '', x.stAt ? 'ストーリーズ ' + x.stAt : '', x.thAt ? 'Threads ' + x.thAt : ''].filter(Boolean).join('　');
      const ok = (u) => /^https:\/\/(www\.)?(instagram\.com|threads\.net|threads\.com)\//.test(String(u || ''));
      const links = [ok(x.igUrl) ? `<a href="${esc(x.igUrl)}" target="_blank" rel="noopener noreferrer">Instagramで見る</a>` : '', ok(x.thUrl) ? `<a href="${esc(x.thUrl)}" target="_blank" rel="noopener noreferrer">Threadsで見る</a>` : '', x.stDone ? '<span class="muted">ストーリーズに出ました</span>' : ''].filter(Boolean).join('');
      const stats = [x.igStat ? 'IG ' + x.igStat : '', x.thStat ? 'Threads ' + x.thStat : ''].filter(Boolean).join(' / ');
      return `<div class="mi"><div class="mi-top"><span class="mi-what">${esc(x.what || '（写真）')}</span><span class="badge ${cls[x.state] || 'b-muted'}">${esc(x.state)}</span></div>
        <div class="mi-sub"><span>${esc(x.received)} に送信</span>${x.photo ? '<span>写真あり</span>' : '<span>写真なし</span>'}${plan ? `<span>予定 ${esc(plan)}</span>` : ''}</div>
        ${stats ? `<div class="mi-sub"><span>反応 ${esc(stats)}</span></div>` : ''}${links ? `<div class="mi-links">${links}</div>` : ''}</div>`;
    }).join('');
  } catch (e) {
    if (e.code === 'auth') { lsDel(LS.key); state.t = ''; return showWelcome(e.message); }
    $('mineList').innerHTML = `<div class="alert alert-bad">${esc(e.message)}</div>`;
  }
}

/* ---------------- ホーム画面に追加の案内 ---------------- */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; setupInstall(); });
function setupInstall() {
  if (standalone || lsGet(LS.install)) { $('install').hidden = true; return; }
  if (isIOS) {
    $('installHow').textContent = 'Safari の下の共有ボタン → 「ホーム画面に追加」。開いたときに鍵が見つからなければ、招待リンクを貼り付けます。';
    $('installActions').innerHTML = '<button class="btn" type="button" id="copyInvite">招待リンクをコピー</button>';
    $('copyInvite').onclick = async () => {
      try { await navigator.clipboard.writeText(location.origin + location.pathname + '#t=' + state.t); toast('コピーしました。他の人には送らないでください'); }
      catch (e) { toast('コピーできませんでした'); }
    };
  } else if (deferredPrompt) {
    $('installHow').textContent = 'ボタン1つで追加できます。';
    $('installActions').innerHTML = '<button class="btn" type="button" id="doInstall">ホーム画面に追加</button>';
    $('doInstall').onclick = async () => { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $('install').hidden = true; };
  } else {
    $('installHow').textContent = 'メニュー（︙）→「ホーム画面に追加」';
    $('installActions').innerHTML = '';
  }
  $('install').hidden = false;
}
$('installClose').onclick = () => { lsSet(LS.install, '1'); $('install').hidden = true; };

/* ---------------- オフラインでも画面は開く ---------------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => { /* なくても動く */ }); });
}
window.addEventListener('online', () => toast('つながりました'));
window.addEventListener('offline', () => toast('電波がありません。入力は残ります'));

window.addEventListener('hashchange', () => { if (readHashToken()) boot(); });
boot();
