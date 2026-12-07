/* ネタ箱 — スマホアプリ（PWA）
 * 通信は同じドメインの /netabako/api だけ（Cloudflare が Google Apps Script に中継する）。
 * 鍵は招待リンクの # の後ろ（t=...）。# 以降はサーバーに送られない。端末の localStorage に保存する。
 */
'use strict';
const API = '/netabako/api';
const LS = { key: 'netabako.t', draft: 'netabako.draft', install: 'netabako.installClosed' };
const $ = (id) => document.getElementById(id);
const MAX_PHOTOS = 10;
// photos: [{file, thumb(objectURL)}]。送るときに1枚ずつ整えて送る（一度に全部読み込むと iPhone で落ちやすい）
const MAX_VIDEOS = 5, VIDEO_MAX = 300 * 1024 * 1024, VIDEO_MAX_SEC = 180, VIDEO_CHUNK = 3 * 1024 * 1024;
const state = { t: '', data: null, photos: [], uploaded: {}, videos: [], uploadedV: {}, kw: [], angles: [], pillar: '', sid: '', mineLoaded: false };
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
    renderTheme(d.theme); renderStock(d.stock); renderSuggest();
    renderKeywords(); renderAngles(); renderPillars(); renderDests();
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
  $('memo').placeholder = last ? last.hint : (state.photos.length ? '例：新人歓迎ランチ。3年目の先輩が幹事' : '例：入社前は黙々と作業する印象。実際は相談が多い');
}
function count() { $('memoCount').textContent = $('memo').value.length; }
$('memo').addEventListener('input', () => { count(); updateNeed(); saveDraft(); });
$('faceChecked').addEventListener('change', () => { $('faceBox').classList.remove('attn'); updateNeed(); saveDraft(); });
['toFeed', 'toStory', 'toReel', 'toThreads'].forEach((id) => $(id).addEventListener('change', () => { renderSuggest(); updateNeed(); saveDraft(); }));

/* ---------------- 下書きを端末に残す（カメラから戻ったときや電波切れでも消えない） ---------------- */
function saveDraft() {
  lsSet(LS.draft, JSON.stringify({ kw: state.kw, angles: state.angles, pillar: state.pillar, memo: $('memo').value,
    to: dests(), when: whenMode(), whenAt: $('whenAt').value, sid: state.sid, at: Date.now() }));
}
function restoreDraft() {
  let d = null; try { d = JSON.parse(lsGet(LS.draft) || 'null'); } catch (e) { d = null; }
  if (!d || Date.now() - (d.at || 0) > 3 * 86400000) { state.sid = newSid(); return; }
  state.kw = d.kw || []; state.angles = d.angles || []; state.pillar = d.pillar || '';
  $('memo').value = d.memo || '';
  if (d.to) { $('toFeed').checked = !!d.to.feed; $('toStory').checked = !!d.to.story; $('toReel').checked = !!d.to.reel; $('toThreads').checked = !!d.to.threads; }
  // 下書きの日時がもう近すぎる・過ぎていたら「おまかせ」に戻す
  if (d.when === 'pick' && !(new Date(d.whenAt).getTime() > Date.now() + 30 * 60000)) setWhen('auto', '');
  else if (d.when) setWhen(d.when, d.whenAt || '');
  state.sid = d.sid || newSid(); count();
}
function clearDraft() { lsDel(LS.draft); }

/* ---------------- 写真：Instagram 向けに整える（JPEG・幅1080px・位置情報なし） ---------------- */
async function loadBitmap(file) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* 下へ */ }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((ok, ng) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => ng(new Error('読み込めない写真がありました。別の写真を選んでください'));
      img.src = url;
    });
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
/** 1枚なら縦横比 4:5〜1.91:1 のまま。複数枚（カルーセル）は全部を 4:5 にそろえる（2枚目以降が勝手に切られないように） */
function fitForInstagram(src, force45) {
  const w = src.width, h = src.height, r = w / h;
  const MIN = 4 / 5, MAX = force45 ? 4 / 5 : 1.91, OUT_W = 1080, CROP_OK = 0.15;
  const target = Math.min(Math.max(r, MIN), MAX);
  const cw = OUT_W, ch = Math.round(OUT_W / target);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  const loss = r < MIN ? 1 - r / MIN : (r > MAX ? 1 - MAX / r : 0);
  if (loss === 0) {
    g.drawImage(src, 0, 0, cw, ch);
  } else if (loss <= CROP_OK) {
    if (r < MIN) { const sh = w / MIN, sy = (h - sh) * 0.4; g.drawImage(src, 0, sy, w, sh, 0, 0, cw, ch); }
    else { const sw = h * MAX, sx = (w - sw) / 2; g.drawImage(src, sx, 0, sw, h, 0, 0, cw, ch); }
  } else {
    // 余白は同じ写真を大きくして暗くしたもので埋める（ぼかしが効かない端末でも暗い背景になる）
    const cover = Math.max(cw / w, ch / h);
    g.filter = 'blur(28px) brightness(.8)';
    g.drawImage(src, (cw - w * cover) / 2, (ch - h * cover) / 2, w * cover, h * cover);
    g.filter = 'none';
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, cw, ch);
    const fit = Math.min(cw / w, ch / h);
    g.drawImage(src, (cw - w * fit) / 2, (ch - h * fit) / 2, w * fit, h * fit);
  }
  const url = c.toDataURL('image/jpeg', 0.86);
  c.width = 0; c.height = 0; // メモリをすぐ返す
  return url;
}
/** 一覧用の小さな見本（元の写真は送るときまで読まない） */
async function makeThumb(file) {
  const bmp = await loadBitmap(file);
  const s = 360 / Math.max(bmp.width, bmp.height);
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
  c.width = 0; c.height = 0;
  return URL.createObjectURL(blob);
}
async function addFiles(files, label) {
  $('err').hidden = true;
  const list = Array.from(files || []).filter((f) => /^image\//.test(f.type || 'image/'));
  if (!list.length) return;
  const room = MAX_PHOTOS - state.photos.length;
  if (room <= 0) return toast('写真は' + MAX_PHOTOS + '枚までです');
  if (list.length > room) toast('写真は' + MAX_PHOTOS + '枚までなので、先頭の' + room + '枚にしました');
  const span = label && label.querySelector('span'); const txt = span ? span.textContent : '';
  if (label) { label.classList.add('busy'); }
  try {
    const picked = list.slice(0, room);
    for (let i = 0; i < picked.length; i++) {
      if (span) span.textContent = '読み込み中 ' + (i + 1) + '/' + picked.length;
      try { state.photos.push({ file: picked[i], thumb: await makeThumb(picked[i]) }); }
      catch (e) { toast(e.message || '読み込めない写真がありました'); }
    }
    photosChanged();
  } finally { if (label) { label.classList.remove('busy'); if (span) span.textContent = txt; } }
}
function photosChanged() {
  state.uploaded = {}; // 並びや枚数が変わったら送り直す
  $('faceChecked').checked = false;
  renderPhotos(); renderDests(); updatePlaceholder(); updateNeed();
}
function renderPhotos() {
  const n = state.photos.length, vs = state.videos, v = vs.length > 0;
  $('pick').hidden = n > 0 || v; $('preview').hidden = n === 0 && !v;
  $('vidAdd').hidden = (n === 0 && !v) || vs.length >= MAX_VIDEOS;
  $('vidAdd').querySelector('span').textContent = v ? '動画を足す（あと' + (MAX_VIDEOS - vs.length) + '本）' : '動画も足す';
  const len = (d) => Math.floor(d / 60) + ':' + String(Math.floor(d % 60)).padStart(2, '0');
  $('vids').innerHTML = vs.map((x, i) => `<li class="vid">
      ${x.thumb ? `<img src="${x.thumb}" alt="${i + 1}本目の1コマ">` : '<img alt="">'}
      <span class="vid-play" aria-hidden="true"><svg><use href="#i-reel"/></svg></span>
      <div class="vid-txt"><b>${vs.length > 1 ? (i + 1) + '本目・' : '動画・'}${x.dur ? len(x.dur) + '・' : ''}${mb(x.file.size)}MB</b></div>
      <button type="button" class="del" data-vdel="${i}" aria-label="${i + 1}本目を外す"><svg><use href="#i-x"/></svg></button>
      ${vs.length > 1 ? `<span class="mv"><button type="button" data-vmv="-1" data-i="${i}" aria-label="前へ" ${i === 0 ? 'disabled' : ''}><svg><use href="#i-left"/></svg></button><button type="button" data-vmv="1" data-i="${i}" aria-label="後ろへ" ${i === vs.length - 1 ? 'disabled' : ''}><svg><use href="#i-right"/></svg></button></span>` : ''}
    </li>`).join('');
  $('vidNote').hidden = !v;
  $('vidNote').textContent = vs.length > 1 ? '上から順につないで、それぞれの見どころを拾い、1本のリール（15〜30秒）にします' : 'リール用に、動きのある所を拾って15〜30秒に自動で編集します';
  if (!n) { $('thumbs').innerHTML = ''; $('previewInfo').textContent = v ? '表紙の1コマは自動で選びます' : ''; return; }
  $('thumbs').innerHTML = state.photos.map((p, i) => `<li class="th">
      <img src="${p.thumb}" alt="${i + 1}枚目">
      <span class="no ${i === 0 ? 'cover' : ''}">${i === 0 ? '表紙' : i + 1}</span>
      <button type="button" class="del" data-i="${i}" aria-label="${i + 1}枚目を外す"><svg><use href="#i-x"/></svg></button>
      ${n > 1 ? `<span class="mv"><button type="button" data-mv="-1" data-i="${i}" aria-label="前へ" ${i === 0 ? 'disabled' : ''}><svg><use href="#i-left"/></svg></button><button type="button" data-mv="1" data-i="${i}" aria-label="後ろへ" ${i === n - 1 ? 'disabled' : ''}><svg><use href="#i-right"/></svg></button></span>` : ''}
    </li>`).join('') + (n < MAX_PHOTOS ? `<li><label class="th-add"><input type="file" accept="image/*" multiple class="sr" id="fileMore"><svg><use href="#i-plus"/></svg>追加</label></li>` : '');
  const more = $('fileMore');
  if (more) more.addEventListener('change', (e) => { addFiles(e.target.files, null); e.target.value = ''; });
  $('previewInfo').textContent = v ? n + '枚の写真と動画' + vs.length + '本。写真はフィード、動画はリールに使います' : n === 1 ? '1枚。もう少し足すと、スワイプで見る投稿（カルーセル）になります' : n + '枚。1枚目が表紙です。矢印で並べ替えできます';
}
$('thumbs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const i = Number(b.dataset.i);
  if (b.classList.contains('del')) {
    const [gone] = state.photos.splice(i, 1);
    if (gone) URL.revokeObjectURL(gone.thumb);
  } else if (b.dataset.mv) {
    const j = i + Number(b.dataset.mv);
    if (j < 0 || j >= state.photos.length) return;
    [state.photos[i], state.photos[j]] = [state.photos[j], state.photos[i]];
  } else return;
  photosChanged();
});
$('fileCam').addEventListener('change', (e) => { addFiles(e.target.files, e.target.closest('.pick-btn')); e.target.value = ''; });
$('fileLib').addEventListener('change', (e) => { addFiles(e.target.files, e.target.closest('.pick-btn')); e.target.value = ''; });

function mb(n) { const m = n / 1048576; return m < 10 ? Math.max(0.1, m).toFixed(1) : m.toFixed(0); }
/* ---------------- 動画：長さと1コマだけ先に読む（中身は送るときに3MBずつ） ---------------- */
function readVideo(file) {
  return new Promise((ok, ng) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    let done = false;
    const finish = (thumb) => {
      if (done) return; done = true; clearTimeout(timer);
      const dur = v.duration;
      URL.revokeObjectURL(url);
      // この端末で再生できない形式（HEVC など）でも送れる。長さの確認と表紙は PC がやる
      ok({ dur: isFinite(dur) && dur > 0 ? dur : null, thumb });
    };
    const timer = setTimeout(() => finish(null), 8000); // 1コマが取れない端末でも進める（表紙は PC が取る）
    v.addEventListener('error', () => finish(null));
    v.addEventListener('loadedmetadata', () => { try { v.currentTime = Math.min(1, v.duration / 2); } catch (e) { finish(null); } });
    v.addEventListener('seeked', () => {
      try {
        const s = 1080 / Math.max(v.videoWidth, v.videoHeight);
        const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => finish(b), 'image/jpeg', 0.88);
      } catch (e) { finish(null); }
    });
    v.load();
  });
}
const videoBytes = () => state.videos.reduce((a, x) => a + x.file.size, 0);
async function addVideos(files, label) {
  $('err').hidden = true;
  const list = Array.from(files || []);
  if (!list.length) return;
  const span = label && label.querySelector('span'); const txt = span ? span.textContent : '';
  try {
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      if (state.videos.length >= MAX_VIDEOS) { toast('動画は' + MAX_VIDEOS + '本までです'); break; }
      // iPhone の動画は video/quicktime（.MOV）。種類が空で来る端末もあるので拡張子でも見る
      if (!/^video\//.test(file.type || '') && !/\.(mov|mp4|m4v|hevc)$/i.test(file.name || '')) { toast('動画ではないものは外しました'); continue; }
      if (videoBytes() + file.size > VIDEO_MAX) { toast('動画は全部で300MBまでです。写真アプリの「編集」で短く切ってから選んでください'); break; }
      if (span) span.textContent = '読み込み中 ' + (i + 1) + '/' + list.length;
      const info = await readVideo(file);
      if (info.dur != null && info.dur < 3) { toast('3秒より短い動画は外しました（Live Photos など）'); continue; }
      if (info.dur != null && info.dur > VIDEO_MAX_SEC) { toast('3分より長い動画は外しました。アプリで短く切ってから選んでください'); continue; }
      state.videos.push({ file, dur: info.dur, thumb: info.thumb ? URL.createObjectURL(info.thumb) : '', thumbBlob: info.thumb });
    }
  } catch (e) { toast(e.message || 'この動画は読めませんでした'); }
  finally { if (span) span.textContent = txt; }
  if (state.videos.length) $('toReel').checked = true;
  videosChanged();
}
/** 動画が変わったら：送り直し、表紙（写真がないとき）は1本目の1コマに付け替える */
function videosChanged() {
  state.uploadedV = {};
  state.photos.filter((p) => p.fromVideo).forEach((p) => URL.revokeObjectURL(p.thumb));
  state.photos = state.photos.filter((p) => !p.fromVideo);
  const first = state.videos[0];
  if (!state.photos.length && first && first.thumbBlob) {
    state.photos.push({ file: new File([first.thumbBlob], 'cover.jpg', { type: 'image/jpeg' }), thumb: URL.createObjectURL(first.thumbBlob), fromVideo: true });
  }
  photosChanged();
}
function clearVideo(render) {
  state.videos.forEach((x) => { if (x.thumb) URL.revokeObjectURL(x.thumb); });
  state.videos = []; state.uploadedV = {};
  state.photos.filter((p) => p.fromVideo).forEach((p) => URL.revokeObjectURL(p.thumb));
  state.photos = state.photos.filter((p) => !p.fromVideo);
  if (render) photosChanged();
}
['fileVid', 'fileVid2'].forEach((id) => $(id).addEventListener('change', (e) => { addVideos(e.target.files, e.target.closest('label')); e.target.value = ''; }));
$('vids').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.vdel != null) {
    const [gone] = state.videos.splice(Number(b.dataset.vdel), 1);
    if (gone && gone.thumb) URL.revokeObjectURL(gone.thumb);
  } else if (b.dataset.vmv) {
    const i = Number(b.dataset.i), j = i + Number(b.dataset.vmv);
    if (j < 0 || j >= state.videos.length) return;
    [state.videos[i], state.videos[j]] = [state.videos[j], state.videos[i]];
  } else return;
  videosChanged();
});
function blobToBase64(blob) {
  return new Promise((ok, ng) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => ng(new Error('動画を読めませんでした。もう一度選んでください'));
    r.readAsDataURL(blob);
  });
}

/* ---------------- 出し先・いつ ---------------- */
function dests() { return { feed: $('toFeed').checked, story: $('toStory').checked, reel: $('toReel').checked, threads: $('toThreads').checked }; }
function renderDests() {
  const has = state.photos.length > 0 || state.videos.length > 0;
  $('toReel').disabled = !has;
  if (!has) $('toReel').checked = false;
  $('reelSub').textContent = state.videos.length ? '動画を15〜30秒に自動で編集' : has ? '写真から動画を自動で作る' : '写真か動画があるときに選べます';
  $('feedSub').textContent = has ? (state.photos.length > 1 ? state.photos.length + '枚をスワイプで見せる' : 'Instagram に残る投稿') : '文字のカードを作って出す';
  renderSuggest();
}
function whenMode() { const r = document.querySelector('input[name=when]:checked'); return r ? r.value : 'auto'; }
function setWhen(mode, at) {
  const r = document.querySelector(`input[name=when][value="${mode}"]`); if (r) r.checked = true;
  if (at) $('whenAt').value = at;
  $('whenPick').hidden = mode !== 'pick';
}
const WD = '日月火水木金土';
function fmtWhen(d) { return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ') ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function localInput(d) { const z = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + 'T' + z(d.getHours()) + ':' + z(d.getMinutes()); }
/** 選んだ出し先のうち、いちばん早い「おすすめ」を出す */
function renderSuggest() {
  const sg = (state.data && state.data.suggest) || {};
  const to = dests();
  const keys = [to.feed && 'ig', to.story && 'st', to.reel && 're', to.threads && 'th'].filter(Boolean);
  const ds = keys.map((k) => sg[k] && new Date(sg[k])).filter((d) => d && !isNaN(d)).sort((a, b) => a - b);
  $('suggestTxt').textContent = ds.length ? 'おすすめ：' + fmtWhen(ds[0]) + ' ごろ（確認がすんだら確定）' : 'おすすめの時間に予約します';
}
document.querySelectorAll('input[name=when]').forEach((r) => r.addEventListener('change', () => {
  $('whenPick').hidden = whenMode() !== 'pick';
  if (whenMode() === 'pick' && !$('whenAt').value) {
    const d = new Date(Date.now() + 86400000); d.setHours(12, 0, 0, 0); $('whenAt').value = localInput(d);
  }
  updateNeed(); saveDraft();
}));
$('whenAt').addEventListener('change', () => { updateNeed(); saveDraft(); });
function renderQuickDays() {
  const out = [];
  const base = new Date(); base.setHours(12, 0, 0, 0);
  [['今日の夜', 0, 19], ['明日の昼', 1, 12], ['明日の夜', 1, 19]].forEach(([l, add, h]) => {
    const d = new Date(base.getTime() + add * 86400000); d.setHours(h, 0, 0, 0);
    if (d.getTime() > Date.now() + 3600000) out.push([l, d]);
  });
  const sat = new Date(base); sat.setDate(sat.getDate() + ((6 - sat.getDay() + 7) % 7 || 7)); sat.setHours(12, 0, 0, 0);
  out.push(['今度の土曜の昼', sat]);
  $('quickDays').innerHTML = out.map(([l, d]) => `<button type="button" class="chip" data-at="${localInput(d)}">${esc(l)}</button>`).join('');
}
$('quickDays').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; $('whenAt').value = b.dataset.at; updateNeed(); saveDraft(); });
renderQuickDays();
$('whenAt').min = localInput(new Date(Date.now() + 3600000));

/* ---------------- 送れるかどうかを常に見せる ---------------- */
function missing() {
  const memo = $('memo').value.trim();
  const has = state.photos.length > 0 || state.videos.length > 0;
  const hasWords = state.kw.length || state.angles.length || memo.length >= 2;
  if (!hasWords) return 'キーワードか「何がよかった？」を1つ選ぶ';
  if (!has && !state.kw.length && memo.length < 2) return '写真がないときは、キーワードかひとことを入れる';
  if (has && !$('faceChecked').checked) return '写っている人の確認にチェック';
  const to = dests();
  if (!to.feed && !to.story && !to.reel && !to.threads) return '出し先を1つ選ぶ';
  if (whenMode() === 'pick') {
    const d = new Date($('whenAt').value);
    if (isNaN(d)) return '出したい日時を入れる';
    if (d.getTime() < Date.now() + 30 * 60000) return '日時は30分以上あとにする';
  }
  return '';
}
function summary() {
  const to = dests();
  const where = [to.feed && 'フィード', to.story && 'ストーリーズ', to.reel && 'リール', to.threads && 'Threads'].filter(Boolean).join('・');
  const n = state.photos.length;
  const when = whenMode() === 'asap' ? 'なるべく早く' : whenMode() === 'pick' && $('whenAt').value ? fmtWhen(new Date($('whenAt').value)) : 'おまかせ';
  const photoN = state.photos.filter((p) => !p.fromVideo).length;
  const media = [photoN ? '写真' + photoN + '枚' : '', state.videos.length ? '動画' + state.videos.length + '本' : ''].filter(Boolean).join('・') || '写真なし';
  return media + '／' + (where || '出し先なし') + '／' + when;
}
function updateNeed() {
  const m = missing();
  $('need').textContent = m ? 'あと：' + m : summary();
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
  const btn = $('submit'); btn.disabled = true; const html = btn.innerHTML;
  const say = (t) => { btn.innerHTML = '<span class="spin"></span>' + esc(t); };
  saveDraft();
  try {
    // 写真は1枚ずつ整えて送る（途中で切れても、届いた分は次に送り直さない）
    const n = state.photos.length;
    for (let i = 0; i < n; i++) {
      if (state.uploaded[i]) continue;
      say(n > 1 ? '写真 ' + (i + 1) + '/' + n + ' を送っています' : '写真を送っています');
      const bmp = await loadBitmap(state.photos[i].file);
      const url = fitForInstagram(bmp, n > 1);
      if (bmp.close) bmp.close();
      await api('upload', { submissionId: state.sid, index: i, imageDataUrl: url });
      state.uploaded[i] = true;
    }
    // 動画は3MBずつ（途中で切れても、届いた分は送り直さない）
    const videoParts = state.videos.map((x) => Math.ceil(x.file.size / VIDEO_CHUNK));
    const allParts = videoParts.reduce((a, b) => a + b, 0);
    let sent = 0;
    for (let k = 0; k < state.videos.length; k++) {
      const f = state.videos[k].file;
      for (let p = 0; p < videoParts[k]; p++, sent++) {
        if (state.uploadedV[k + '_' + p]) continue;
        say('動画を送っています ' + Math.round((sent / allParts) * 100) + '%');
        const chunk = await blobToBase64(f.slice(p * VIDEO_CHUNK, Math.min(f.size, (p + 1) * VIDEO_CHUNK)));
        await api('uploadVideo', { submissionId: state.sid, video: k, part: p, total: videoParts[k], chunk });
        state.uploadedV[k + '_' + p] = true;
      }
    }
    say('送っています…');
    const mode = whenMode();
    const r = await api('submit', {
      keywords: state.kw, angles: state.angles, memo: $('memo').value.trim(), pillar: state.pillar,
      faceChecked: $('faceChecked').checked, imageCount: n, videoParts, submissionId: state.sid,
      to: dests(), when: mode === 'pick' ? new Date($('whenAt').value).toISOString() : mode,
    });
    renderStock(r.stock);
    clearDraft();
    $('doneSub').textContent = summary() + '。出る日が決まったら「自分のネタ」に表示されます。';
    show('done');
    state.mineLoaded = false;
  } catch (err) {
    if (err.code === 'auth') { lsDel(LS.key); state.t = ''; return showWelcome(err.message); }
    // 写真が向こうで見つからなかったときは、次は全部送り直す
    if (/写真の送信が途中/.test(err.message || '')) state.uploaded = {};
    if (/動画の送信が途中/.test(err.message || '')) state.uploadedV = {};
    showErr(err.message, err.code === 'net' || err.code === 'server' || /(写真|動画)の送信が途中/.test(err.message || ''));
  } finally { btn.disabled = false; btn.innerHTML = html; }
});

function resetForm() {
  state.photos.forEach((p) => URL.revokeObjectURL(p.thumb));
  clearVideo(false);
  state.photos = []; state.uploaded = {}; state.kw = []; state.angles = []; state.pillar = ''; state.sid = newSid();
  $('memo').value = ''; count(); $('faceChecked').checked = false;
  $('toFeed').checked = true; $('toStory').checked = true; $('toReel').checked = false; $('toThreads').checked = true;
  setWhen('auto', ''); $('more').open = false;
  renderPhotos(); renderDests(); renderKeywords(); renderAngles(); renderPillars(); updateNeed();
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
      const plan = [x.igAt ? 'フィード ' + x.igAt : '', x.stAt ? 'ストーリーズ ' + x.stAt : '', x.reAt ? 'リール ' + x.reAt : '', x.thAt ? 'Threads ' + x.thAt : ''].filter(Boolean).join('　');
      const ok = (u) => /^https:\/\/(www\.)?(instagram\.com|threads\.net|threads\.com)\//.test(String(u || ''));
      const links = [ok(x.igUrl) ? `<a href="${esc(x.igUrl)}" target="_blank" rel="noopener noreferrer">Instagramで見る</a>` : '', ok(x.thUrl) ? `<a href="${esc(x.thUrl)}" target="_blank" rel="noopener noreferrer">Threadsで見る</a>` : '', ok(x.reUrl) ? `<a href="${esc(x.reUrl)}" target="_blank" rel="noopener noreferrer">リールを見る</a>` : '', x.stDone ? '<span class="muted">ストーリーズに出ました</span>' : ''].filter(Boolean).join('');
      const stats = [x.igStat ? 'IG ' + x.igStat : '', x.thStat ? 'Threads ' + x.thStat : ''].filter(Boolean).join(' / ');
      return `<div class="mi"><div class="mi-top"><span class="mi-what">${esc(x.what || '（写真）')}</span><span class="badge ${cls[x.state] || 'b-muted'}">${esc(x.state)}</span></div>
        <div class="mi-sub"><span>${esc(x.received)} に送信</span>${x.photo ? '<span>写真' + (x.photos || 1) + '枚</span>' : '<span>写真なし</span>'}${plan ? `<span>予定 ${esc(plan)}</span>` : ''}</div>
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
