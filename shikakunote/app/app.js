// 資格note Web — ビルドなしの1ページアプリ（hashルーティング）
// 進捗はこのブラウザの localStorage にだけ保存する（ログイン・同期なし）。
const DATA_V = "20261224e";
const STORE_KEY = "shikakunote.web.v1";
const INTERVALS = [1, 3, 7, 14, 30]; // iOS版と同じ間隔反復
const SET_SIZE = 5;
const DRILL_SIZE = 10; // ランダム問題1回の問題数（iOSと同じ）
// 同じ回に並べない問題の組（片方を解くと消去法でもう片方が分かってしまうもの）
const DRILL_APART = [["qd-se5-08", "d-se5-07"]];
function pickDrill(ids) {
  const out = [], skipped = [];
  for (const id of ids) {
    if (out.length >= DRILL_SIZE) break;
    const pair = DRILL_APART.find((p) => p.includes(id));
    if (pair && pair.some((o) => o !== id && out.includes(o))) skipped.push(id);
    else out.push(id);
  }
  // 問題が足りないときだけ、よけた問題で埋める
  for (const id of skipped) if (out.length < DRILL_SIZE) out.push(id);
  return out;
}

/* ---------- 小道具 ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// 「```」の行で囲んだ部分をコード（等幅・字下げそのまま・横スクロール）にする。囲みが無ければ esc と同じ。
const rich = (s) => {
  s = String(s ?? "");
  if (!s.includes("```")) return esc(s);
  let out = "", buf = [], code = false;
  const flush = () => {
    const t = buf.join("\n"); buf = [];
    if (code) { if (t) out += `<pre class="code" tabindex="0" aria-label="コード"><code>${esc(t)}</code></pre>`; }
    else { const u = t.replace(/^\n+|\n+$/g, ""); if (u) out += `<span class="rt">${esc(u)}</span>`; }
  };
  for (const line of s.split("\n")) { if (line.trim().startsWith("```")) { flush(); code = !code; } else buf.push(line); }
  flush();
  return out;
};
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayNum = (d = new Date()) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

const I = {
  chev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
  home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  pencil: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  head: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/></svg>',
  cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  redo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  book: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
  shuffle: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  star: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
  starF: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
  bulb: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/></svg>',
  q: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/></svg>',
  check: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  checkBig: '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  x: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  play: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  pause: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  next: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M5 5.5v13a1 1 0 0 0 1.6.8L15 13v5a1 1 0 0 0 2 0V6a1 1 0 0 0-2 0v5L6.6 4.7A1 1 0 0 0 5 5.5z"/></svg>',
  prev: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 5.5v13a1 1 0 0 1-1.6.8L9 13v5a1 1 0 0 1-2 0V6a1 1 0 0 1 2 0v5l8.4-6.3A1 1 0 0 1 19 5.5z"/></svg>',
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  dl: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
  bolt: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg>',
  inbox: '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/></svg>',
};

/* ---------- 保存 ---------- */
// 形: { v:1, exam, onboarded, ex:{ [key]: { r:{qid:[lastOk,tries,oks,lv,due,unsure]}, fav:[], lessons:[], sess } }, days:{ "YYYY-MM-DD": {exam:n, _l:n} }, set:{goal,rate,readEx,autoNext,pause} }
let S = load();
function blank() { return { v: 1, exam: null, onboarded: false, ex: {}, days: {}, set: { goal: 10, rate: 1.05, readEx: true, autoNext: true, pause: 3 } }; }
function load() {
  try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && s.v === 1) return Object.assign(blank(), s, { set: Object.assign(blank().set, s.set) }); } catch {}
  return blank();
}
let saveWarned = false;
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
  catch { if (!saveWarned) { saveWarned = true; toast("このブラウザに保存できませんでした。プライベートブラウズを解除してください"); } }
}
// 学習中の資格（新しく使った順）。外しても記録（S.ex）は消さない
function myExams() {
  if (!Array.isArray(S.my)) {
    const used = Object.keys(S.ex).filter((k) => { const x = S.ex[k]; return x && (Object.keys(x.r || {}).length || (x.lessons || []).length || (x.fav || []).length); });
    S.my = [...new Set([S.exam, ...used].filter(Boolean))];
  }
  if (S.exam && !S.my.includes(S.exam)) S.my.unshift(S.exam);
  return S.my.filter((k) => EXAMS.some((x) => x.key === k));
}
function useExam(k) { myExams(); S.my = [k, ...S.my.filter((x) => x !== k)]; S.exam = k; }
const exState = (k = S.exam) => (S.ex[k] ||= { r: {}, fav: [], lessons: [], sess: null });
try { navigator.storage?.persist?.(); } catch {}

/* ---------- データ ---------- */
let EXAMS = [];
const cache = {};
async function getJSON(name) {
  const res = await fetch(`data/${name}.json?v=${DATA_V}`);
  if (!res.ok) throw new Error(`${name} ${res.status}`);
  return res.json();
}
async function examData(k) {
  if (cache[k]) return cache[k];
  const [qs, lessons, terms, hints, cards] = await Promise.all([getJSON(`${k}_questions`), getJSON(`${k}_lessons`).catch(() => []), getJSON(`${k}_terms`).catch(() => []), getJSON(`${k}_hints`).catch(() => ({})), getJSON(`${k}_cards`).catch(() => ({}))]);
  const byId = new Map(qs.map((q) => [q.id, q]));
  // 問題ID → その問題が載っているレッスン（問題の途中で教材を開くため）
  const lessonOf = new Map();
  for (const l of lessons) for (const f of ["basicQuizIds", "quizIds", "drillQuizIds", "challengeQuizIds"]) for (const id of l[f] || []) if (!lessonOf.has(id)) lessonOf.set(id, l);
  return (cache[k] = { qs, byId, lessons, terms, lessonOf, hints, cards });
}

/* ---------- 教材の本文（レッスン画面と問題中のシートで共用） ---------- */
const POINTS_HEADING = "出題ポイント（問題で問われる言葉）";
// 正解の選択肢から「言葉」の部分を取り出す（design/add_points.py の key_of と同じ規則）
const answerKey = (q) => (q.choices[q.correctAnswers[0]] || "").split(/[（(：:、。]/)[0].trim();
function lessonBodyHTML(l, focusKey) {
  // 答えの言葉が出題ポイントに無ければ（＝本文に載っている）、本文の最初の出現に印を付ける
  const inPoints = focusKey && (l.sections || []).some((s) => s.heading === POINTS_HEADING && s.body.split("\n").some((x) => x.replace(/^・/, "").startsWith(focusKey + "：")));
  let marked = !focusKey || inPoints || focusKey.length < 2;
  const bodyHTML = (body) => {
    const at = marked ? -1 : body.indexOf(focusKey);
    if (body.includes("```")) return rich(body);
    if (at < 0) return esc(body);
    marked = true;
    return `${esc(body.slice(0, at))}<mark class="hit" id="point-hit">${esc(focusKey)}</mark>${esc(body.slice(at + focusKey.length))}`;
  };
  return (l.sections || []).map((s) => {
    if (s.heading !== POINTS_HEADING) return `<h2>${esc(s.heading)}</h2><div class="lp">${bodyHTML(s.body)}</div>`;
    const items = s.body.split("\n").map((line) => line.replace(/^・/, "")).filter(Boolean).map((line) => {
      const at = line.indexOf("："); const key = at > 0 ? line.slice(0, at) : ""; const desc = at > 0 ? line.slice(at + 1) : line;
      const hit = focusKey && key === focusKey;
      return `<li${hit ? ' class="hit" id="point-hit"' : ""}>${key ? `<b>${esc(key)}</b>` : ""}<span>${esc(desc)}</span></li>`;
    });
    return `<h2>出題ポイント</h2><p class="cap" style="margin:0 0 8px">問題で問われる言葉と、その意味です。</p><ul class="points">${items.join("")}</ul>`;
  }).join("");
}

/* ---------- 長文の読み方の補助（レッスン画面だけ。問題中のシートでは使わない＝答えが分かってしまうため） ----------
   マーカー：そのレッスンの問題で答えになる言葉（試験に出る言葉）／点線：用語（タップで説明）／波線：まちがえやすい所
   かくして覚える：マーカーの言葉を赤シートのように隠し、タップでめくる */
let moreOpenId = null; // 補助の切り替えで描き直すとき「くわしく読む」を開いたままにする
const AID_MODES = [{ m: "mark", name: "マーカー" }, { m: "hide", name: "かくして覚える" }, { m: "plain", name: "なし" }];
const amode = () => (AID_MODES.some((x) => x.m === S.set.amode) ? S.set.amode : "mark");
const CAUTION_RE = /注意|混同|取り違え|間違え|まちがえ|誤り|としない|ではありません|ではない|わけではありません|ひっかけ|紛らわしい|逆です|ではなく/;
// 数字だけの答え（計算問題の答え「15」「1101」など）は言葉ではないので印を付けない
const NUMERIC_KEY = /^[\d\s.,+\-−×÷=%％()（）／/:：]*\d[\d\s.,+\-−×÷=%％()（）／/:：]*$/;
const isAsciiWord = (c) => /[A-Za-z0-9]/.test(c || "");
// 試験で問われやすい「数字＋単位」（99.9%・30日・3つ など）。「1つの」「1回」のような言い回しは除く
const NUM_RE = /(?<![A-Za-z0-9.,])(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?:%|％|か月|ヶ月|カ月|ミリ秒|営業日|時間|年|日|分(?![探木割])|秒|週|回|個|件|行|列|人|円|倍|段階|つ|種類|階層|文字|桁|ビット|バイト|[GTMK]B|万|億|台|点|問)/g;
const NUM_SKIP = /^1(?:つ|回|台|人|件|個|行|列|文字|点|問|日|年)$/;
const HOT = 3; // このレッスンの問題で3問以上の答えになる言葉は「よく出る」
function lessonAidData(l, D) {
  const pointDesc = new Map();
  for (const s of l.sections || []) if (s.heading === POINTS_HEADING) for (const line of s.body.split("\n")) {
    const t = line.replace(/^・/, ""); const at = t.indexOf("："); if (at > 0) pointDesc.set(t.slice(0, at), t.slice(at + 1));
  }
  const keys = new Map(); // 言葉 → 答えになる問題数
  for (const f of ["basicQuizIds", "quizIds", "drillQuizIds", "challengeQuizIds"]) for (const id of l[f] || []) {
    const q = D.byId.get(id); if (!q) continue;
    const k = answerKey(q); if (k.length >= 2 && k.length <= 24 && !NUMERIC_KEY.test(k)) keys.set(k, (keys.get(k) || 0) + 1);
  }
  const terms = new Map(), allTerms = new Map();
  for (const t of D.terms || []) if (t.term && t.term.length >= 2) { allTerms.set(t.term, t); if (!keys.has(t.term)) terms.set(t.term, t); }
  // 長い語を先に（「Amazon EC2」を「EC2」より先に拾う）
  const cands = [...[...keys.keys()].map((w) => ({ w, k: "kw" })), ...[...terms.keys()].map((w) => ({ w, k: "tm" }))].sort((a, b) => b.w.length - a.w.length);
  // よく出る：答えになる回数が上位4分の1、かつ3問以上
  const cs = [...keys.values()].sort((x, y) => y - x); const hotMin = Math.max(HOT, cs[Math.floor(cs.length / 4)] || Infinity);
  const hot = new Set([...keys].filter(([, n]) => n >= hotMin).map(([k]) => k));
  return { keys, hot, terms, allTerms, pointDesc, cands, mode: amode() };
}
// 1つの文に印を付けた HTML（used：この節ですでに印を付けた言葉。1節に1回だけ付けて、うるさくしない）
function aidMarkText(text, A, used) {
  const spans = [];
  for (const c of A.cands) {
    if (used.has(c.w)) continue;
    let from = 0, at;
    while ((at = text.indexOf(c.w, from)) >= 0) {
      const end = at + c.w.length;
      const bad = (isAsciiWord(c.w[0]) && isAsciiWord(text[at - 1])) || (isAsciiWord(c.w.at(-1)) && isAsciiWord(text[end]));
      if (!bad && !spans.some((s) => at < s.end && end > s.at)) { spans.push({ at, end, ...c }); used.add(c.w); break; }
      from = at + 1;
    }
  }
  for (const m of text.matchAll(NUM_RE)) {
    const w = m[0].replace(/\s+/g, ""); const at = m.index, end = at + m[0].length;
    if (!NUM_SKIP.test(w) && !spans.some((s) => at < s.end && end > s.at)) spans.push({ at, end, w: m[0], k: "nm" });
  }
  spans.sort((a, b) => a.at - b.at);
  const hide = A.mode === "hide"; const hl = ` aria-label="かくした言葉。押すと表示"`;
  let out = "", p = 0;
  for (const s of spans) {
    out += esc(text.slice(p, s.at));
    const w = esc(s.w);
    out += s.k === "kw"
      ? `<mark class="kw${A.hot.has(s.w) ? " hot" : ""}${hide ? " hid" : ""}" role="button" tabindex="0" data-k="${w}"${hide ? hl : ""}>${w}</mark>`
      : s.k === "nm"
        ? hide ? `<mark class="kw nm hid" role="button" tabindex="0" data-n="${w}"${hl}>${w}</mark>` : `<b class="nm">${w}</b>`
        : `<span class="tm" role="button" tabindex="0" data-t="${w}">${w}</span>`;
    p = s.end;
  }
  return out + esc(text.slice(p));
}
function aidBodyHTML(body, A) {
  if (body.includes("```")) return `<div class="lp">${rich(body)}</div>`;
  const used = new Set();
  const line = (t) => (t.match(/[^。]+。?/g) || [t]).map((s) => {
    const h = aidMarkText(s, A, used);
    return CAUTION_RE.test(s) ? `<span class="ct">${h}</span>` : h;
  }).join("");
  return body.split(/\n{2,}/).map((block) => {
    const ls = block.split("\n").filter((x) => x.trim());
    let out = "", li = [];
    const flush = () => { if (li.length) { out += `<ul class="lb">${li.map((x) => `<li>${x}</li>`).join("")}</ul>`; li = []; } };
    for (const x of ls) { if (/^[・●■]/.test(x)) li.push(line(x.replace(/^[・●■]\s*/, ""))); else { flush(); out += `<p class="lpp">${line(x)}</p>`; } }
    flush();
    return out;
  }).join("");
}
// カード1枚の本文と例（サクッと・ふつうモード）。補助が「なし」なら今までどおり
function cardTextHTML(k, A, cls) {
  if (A.mode === "plain") return `<div class="${cls}-body">${rich(k.body)}</div>${k.ex ? `<div class="cd-ex"><span>例</span><p>${esc(k.ex)}</p></div>` : ""}`;
  return `<div class="${cls}-body aid-body aid-card" data-mode="${A.mode}">${aidBodyHTML(k.body, A)}</div>${k.ex ? `<div class="cd-ex aid-body" data-mode="${A.mode}"><span>例</span><p>${aidMarkText(k.ex, A, new Set())}</p></div>` : ""}`;
}
function lessonAidHTML(l, D) {
  const A = lessonAidData(l, D);
  if (A.mode === "plain") return `${aidBarHTML(A)}${lessonBodyHTML(l)}`;
  const body = (l.sections || []).map((s) => {
    if (s.heading !== POINTS_HEADING) return `<h2>${esc(s.heading)}</h2>${aidBodyHTML(s.body, A)}`;
    const items = s.body.split("\n").map((x) => x.replace(/^・/, "")).filter(Boolean).map((x) => {
      const at = x.indexOf("："); const key = at > 0 ? x.slice(0, at) : ""; const desc = at > 0 ? x.slice(at + 1) : x;
      const kb = !key ? "" : A.mode === "hide" ? `<b><mark class="kw hid" role="button" tabindex="0" data-k="${esc(key)}" aria-label="かくした言葉。押すと表示">${esc(key)}</mark></b>` : `<b>${esc(key)}</b>`;
      return `<li>${kb}<span>${esc(desc)}</span></li>`;
    });
    return `<h2>出題ポイント</h2><p class="cap" style="margin:0 0 8px">${A.mode === "hide" ? "説明を読んで、かくれた言葉を思い出してから押してください。" : "問題で問われる言葉と、その意味です。"}</p><ul class="points">${items.join("")}</ul>`;
  }).join("");
  return `${aidBarHTML(A)}<div class="aid-body" data-mode="${A.mode}">${body}</div>`;
}
function aidBarHTML(A, compact) {
  const seg = `<div class="aid-seg" role="radiogroup" aria-label="読み方の補助">${AID_MODES.map((x) => `<button class="aid-opt${x.m === A.mode ? " on" : ""}" role="radio" aria-checked="${x.m === A.mode}" data-a="${x.m}">${x.name}</button>`).join("")}</div>`;
  if (compact) return `<div class="aid-bar aid-bar-sm">${seg}</div>`;
  const legend = A.mode === "mark" ? `<p class="aid-legend"><span><mark class="kw sample">言葉</mark>試験に出る</span><span><mark class="kw hot sample">言葉</mark>よく出る</span><span><b class="nm sample">30日</b>数字</span><span><span class="tm sample">言葉</span>用語（押すと説明）</span><span><span class="ct sample">文</span>まちがえやすい</span></p>`
    : A.mode === "hide" ? `<div class="aid-hide"><span class="cap" id="aid-count"></span><span class="aid-hide-btns"><button class="btn btn-ghost btn-sm" id="aid-all">全部めくる</button><button class="btn btn-ghost btn-sm" id="aid-again">もう一度かくす</button></span></div>` : "";
  return `<div class="aid-bar">${seg}${legend}</div>`;
}
// 説明の吹き出し（用語・試験に出る言葉）
function aidTip(el, html) {
  document.getElementById("aid-tip")?.remove();
  const tip = document.createElement("div");
  tip.id = "aid-tip"; tip.className = "aid-tip"; tip.setAttribute("role", "dialog"); tip.innerHTML = html;
  document.body.appendChild(tip);
  const r = el.getBoundingClientRect(); const w = Math.min(320, innerWidth - 24);
  tip.style.width = w + "px";
  tip.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + scrollX + "px";
  const below = r.bottom + 8 + tip.offsetHeight < innerHeight;
  tip.style.top = (below ? r.bottom + 8 : r.top - 8 - tip.offsetHeight) + scrollY + "px";
  const off = (e) => { if (e.type === "keydown" && e.key !== "Escape") return; if (e.type === "pointerdown" && (tip.contains(e.target) || e.target === el)) return; tip.remove(); removeEventListener("pointerdown", off, true); removeEventListener("keydown", off, true); removeEventListener("scroll", off, true); };
  setTimeout(() => { addEventListener("pointerdown", off, true); addEventListener("keydown", off, true); addEventListener("scroll", off, true); });
}
function bindAid(root, l, D, rerender) {
  if (!root) return;
  const A = lessonAidData(l, D);
  root.querySelectorAll(".aid-opt").forEach((b) => b.addEventListener("click", () => { S.set.amode = b.dataset.a; save(); rerender(); }));
  const hidden = () => root.querySelectorAll("mark.kw.hid");
  const all = root.querySelectorAll(".aid-body mark.kw").length;
  const count = () => { const c = $("#aid-count", root); if (c) c.textContent = `かくした言葉 ${all}個・めくった ${all - hidden().length}個`; };
  const act = (el) => {
    if (el.matches("mark.kw.hid")) { el.classList.remove("hid"); el.classList.add("open"); el.removeAttribute("aria-label"); count(); return; }
    if (el.matches(".nm")) return;
    if (el.matches("mark.kw")) {
      const k = el.dataset.k; const n = A.keys.get(k) || 0; const d = A.pointDesc.get(k) || A.allTerms.get(k)?.shortDescription;
      return aidTip(el, `<span class="aid-tip-tag">試験に出る言葉</span><b>${esc(k)}</b>${d ? `<p>${esc(d)}</p>` : ""}<p class="cap">このレッスンの問題で ${n}問の答えになる言葉です${A.hot.has(k) ? "（よく出ます）" : ""}。</p>`);
    }
    if (el.matches(".tm")) {
      const t = A.terms.get(el.dataset.t); if (!t) return;
      return aidTip(el, `<span class="aid-tip-tag tm-tag">用語</span><b>${esc(t.term)}</b><p>${esc(t.shortDescription || "")}</p>${t.examPoint ? `<p class="cap">試験では：${esc(t.examPoint)}</p>` : ""}`);
    }
  };
  const SEL = "mark.kw:not(.sample), .tm:not(.sample)";
  root.addEventListener("click", (e) => { const el = e.target.closest(SEL); if (el) { e.stopPropagation(); act(el); } });
  root.addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== " ") return; const el = e.target.closest?.(SEL); if (el) { e.preventDefault(); e.stopPropagation(); act(el); } });
  $("#aid-all", root)?.addEventListener("click", () => { hidden().forEach((m) => { m.classList.remove("hid"); m.classList.add("open"); m.removeAttribute("aria-label"); }); count(); });
  $("#aid-again", root)?.addEventListener("click", () => { root.querySelectorAll(".aid-body mark.kw").forEach((m) => { m.classList.add("hid"); m.classList.remove("open"); m.setAttribute("aria-label", "かくした言葉。押すと表示"); }); count(); });
  count();
}

/* 問題の途中で教材を開くシート。画面を移動しないので、解きかけの状態はそのまま残る。 */
function openLessonSheet(l, focusKey, opener, opt = {}) {
  closeLessonSheet();
  const bg = document.createElement("div");
  bg.className = "sheet-bg"; bg.id = "lesson-sheet";
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head"><div style="flex:1;min-width:0"><span class="cap">${esc(domainInfo(l.domain)?.shortTitle || "")}・教材</span><h2 id="sheet-title" class="sheet-title">${esc(l.title)}</h2></div>
        <button class="icon-btn" id="sheet-x" aria-label="閉じる">${I.x}</button></div>
      <div class="sheet-body"><article class="lesson">
        ${l.summary ? `<div class="note" style="margin:0 0 8px"><b>要点</b><br>${esc(l.summary)}</div>` : ""}
        ${lessonBodyHTML(l, focusKey)}
      </article></div>
      <div class="sheet-foot"><button class="btn btn-primary btn-block" id="sheet-back">${esc(opt.back || "問題に戻る")}</button></div>
    </div>`;
  document.body.appendChild(bg);
  document.body.style.overflow = "hidden";
  const close = () => closeLessonSheet(opener);
  bg.addEventListener("click", (e) => { if (e.target === bg) close(); });
  bg.querySelector("#sheet-x").addEventListener("click", close);
  bg.querySelector("#sheet-back").addEventListener("click", close);
  bg._key = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", bg._key);
  window.addEventListener("hashchange", close, { once: true });
  const hit = bg.querySelector("#point-hit");
  if (hit) requestAnimationFrame(() => hit.scrollIntoView({ block: "center" }));
  else if (opt.near) {
    // 今のカードの文に一番近い節へ（2文字の重なりで比べる）
    const grams = (t) => { const g = new Set(); for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2)); return g; };
    const want = grams(opt.near); let best = null, score = 0;
    bg.querySelectorAll(".sheet-body .lesson h2").forEach((h) => {
      const g = grams(h.textContent + (h.nextElementSibling?.textContent || "")); let n = 0; want.forEach((x) => { if (g.has(x)) n++; });
      if (n > score) { score = n; best = h; }
    });
    if (best) requestAnimationFrame(() => { best.classList.add("near"); best.scrollIntoView({ block: "start" }); });
  }
  bg.querySelector("#sheet-back").focus({ preventScroll: true });
}
function closeLessonSheet(opener) {
  const bg = document.getElementById("lesson-sheet"); if (!bg) return;
  document.removeEventListener("keydown", bg._key);
  bg.remove(); document.body.style.overflow = "";
  opener?.focus?.({ preventScroll: true });
}
const examInfo = (k = S.exam) => EXAMS.find((e) => e.key === k);
const domainInfo = (id, k = S.exam) => examInfo(k)?.domains.find((d) => d.id === id);

/* ---------- 学習ロジック ---------- */
function recordAnswer(q, ok, usedHint) {
  const st = exState();
  const r = st.r[q.id] || [0, 0, 0, -1, 0, 0];
  r[0] = ok ? 1 : 0; r[1]++; if (ok) r[2]++;
  const today = dayNum();
  if (!ok) { r[3] = 0; r[4] = today; }                          // 間違えた問題はすぐ復習へ
  else if (usedHint && r[3] < 0) { r[3] = 0; r[4] = today + INTERVALS[0]; } // ヒント・教材つき正解は、初めてでも復習に残す
  else if (r[3] >= 0) {
    if (usedHint) r[4] = today + INTERVALS[Math.min(r[3], 4)];  // ヒントつき正解は段階を据え置き
    else { r[3] = Math.min(r[3] + 1, 4); r[4] = today + INTERVALS[r[3]]; if (r[3] >= 4) { r[3] = -1; r[4] = 0; } }
  }
  st.r[q.id] = r;
  const d = (S.days[dayKey()] ||= {}); d[S.exam] = (d[S.exam] || 0) + 1;
  save();
}
function markUnsure(q) {
  const st = exState(); const r = st.r[q.id] || [1, 1, 1, -1, 0, 0];
  r[3] = 0; r[4] = dayNum() + 1; r[5] = 1; st.r[q.id] = r; save();
}
function dueIds(k = S.exam) {
  const st = exState(k), t = dayNum();
  return Object.entries(st.r).filter(([, r]) => r[3] >= 0 && r[4] <= t).sort((a, b) => a[1][4] - b[1][4]).map(([id]) => id);
}
function pickMix(D, n, domain) {
  const st = exState();
  let pool = D.qs.filter((q) => !domain || q.domain === domain);
  const unseen = pool.filter((q) => !st.r[q.id]);
  const weak = pool.filter((q) => st.r[q.id] && st.r[q.id][0] === 0);
  const rest = pool.filter((q) => st.r[q.id] && st.r[q.id][0] === 1);
  // 未出題を中心に、苦手を少し混ぜる
  const out = [...shuffle(weak).slice(0, Math.min(2, n)), ...shuffle(unseen)];
  for (const q of shuffle(rest)) out.push(q);
  const uniq = [...new Map(out.map((q) => [q.id, q])).values()];
  return [...uniq.filter((q) => !lastIds.has(q.id)), ...uniq.filter((q) => lastIds.has(q.id))].slice(0, n);
}
function studyDays() { return new Set(Object.entries(S.days).filter(([, v]) => Object.keys(v).length).map(([k]) => k)); }
// 休息日：7日に1日までは、学習しなかった日があっても連続が切れない（iOS版 StudyStreak と同じ規則）
const REST_SPACING = 7;
function walkStreak() {
  const days = studyDays(); if (!days.size) return { n: 0, rests: [] };
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0; const rests = [];
  for (;;) {
    if (days.has(dayKey(d))) n++;
    else {
      const before = new Date(d); before.setDate(before.getDate() - 1);
      const spaced = !rests.length || (dayNum(rests[rests.length - 1]) - dayNum(d)) >= REST_SPACING;
      if (!days.has(dayKey(before)) || !spaced) break;
      rests.push(new Date(d));
    }
    d.setDate(d.getDate() - 1);
  }
  return { n, rests: rests.map((x) => dayKey(x)) };
}
function streak() { return walkStreak().n; }
function longest() {
  const nums = [...studyDays()].map((k) => { const [y, m, dd] = k.split("-").map(Number); return dayNum(new Date(y, m - 1, dd)); }).sort((a, b) => a - b);
  let best = 0, cur = 0, prev = null, lastRest = null;
  for (const x of nums) {
    if (prev === null) cur = 1;
    else if (x === prev + 1) cur++;
    else if (x === prev + 2 && (lastRest === null || x - lastRest > REST_SPACING)) { cur++; lastRest = x - 1; }
    else { cur = 1; lastRest = null; }
    best = Math.max(best, cur); prev = x;
  }
  return Math.max(best, walkStreak().n); // 休息日の選び方で今の連続のほうが長くなる場合に合わせる
}
const todayCount = (k) => { const d = S.days[dayKey()] || {}; return k ? d[k] || 0 : Object.entries(d).filter(([x]) => x !== "_l").reduce((a, [, v]) => a + v, 0); };

/* ---------- ヒント（iOS版 HintBuilder と同じ規則：答えは言わない） ----------
   1段目＝問題ごとに書いた考え方（data/<exam>_hints.json）、2段目＝違う選択肢を消して理由を見せる、3段目＝教材で確かめる */
function answerTerms(q) {
  const out = [];
  for (const i of q.correctAnswers) {
    const full = (q.choices[i] || "").trim();
    const core = full.replace(/[（(][^）)]*[)）]/g, "").replace(/^(AWS|Amazon)\s*/, "").trim();
    if (core.length >= 3) out.push(core);
    const m = full.match(/[（(]([^）)]+)[)）]/);
    if (m && m[1].length >= 3) out.push(m[1]);
  }
  const wrong = q.choices.filter((_, i) => !q.correctAnswers.includes(i));
  return out.filter((t) => !wrong.some((w) => w.includes(t)));
}
const revealsAnswer = (text, q) => answerTerms(q).some((t) => text.includes(t));
function hintText(q) {
  const h = (Q.D.hints || {})[q.id];
  if (h && !revealsAnswer(h, q)) return h;
  if (q.beginnerNote && !revealsAnswer(q.beginnerNote, q)) return q.beginnerNote;
  const tags = (q.tags || []).filter((t) => !/^(ドリル|頻出|基本|応用|発展|確認|チャレンジ)$/.test(t) && !q.correctAnswers.some((i) => q.choices[i].includes(t)));
  if (tags.length) return `「${tags.slice(0, 2).join("」「")}」がこの問題の着眼点です。`;
  return `${domainInfo(q.domain)?.title || "この分野"}の基本を思い出してみましょう。`;
}
function wrongReason(q, i) {
  const r = ((q.wrongChoiceExplanations || {})[String(i)] || "").trim();
  return r && !revealsAnswer(r, q) ? r : null;
}
function eliminate(q) {
  const wrong = q.choices.map((_, i) => i).filter((i) => !q.correctAnswers.includes(i));
  const keep = q.correctAnswers.length + 1;
  if (q.choices.length <= keep) return [];
  // 理由を見せると答えが分かってしまう選択肢は、なるべく消さずに残す
  const order = wrong.sort((a, b) => (wrongReason(q, a) ? 0 : 1) - (wrongReason(q, b) ? 0 : 1) || hash(q.id + a) - hash(q.id + b));
  return order.slice(0, q.choices.length - keep);
}

/* ---------- 画面の枠 ---------- */
function topbar(mode = "exam", backHref = "#/home", title = "") {
  const e = examInfo();
  $("#topbar").innerHTML = `<div class="topbar-in">${
    mode === "back"
      ? `<a class="back" href="${backHref}">${I.back}<span>戻る</span></a><b style="flex:1;text-align:center;font-size:15px;margin-right:56px">${esc(title)}</b>`
      : `${e ? `<a class="home-btn press" href="#/home" aria-label="ホームへ">${I.home}<span>ホーム</span></a>` : `<a class="brand" href="#/home"><img src="icon-96.png" alt="" width="28" height="28">資格note</a>`}
         ${e ? `<button class="exam-switch press" id="sw" aria-haspopup="true" aria-expanded="false" aria-label="資格を切り替える（今は${esc(e.examShortName)}）"><img src="exams/${e.key}.png" alt="" width="26" height="26"><span>${esc(e.examShortName)}</span>${I.down}</button>` : ""}`
  }</div>`;
  $("#sw")?.addEventListener("click", toggleExamMenu);
  // ホームボタン：ほかの画面からはホームへ。すでにホームなら一番上へ戻る（同じ画面だと何も起きないように見えるため）
  $(".home-btn")?.addEventListener("click", (ev) => {
    ev.preventDefault(); vibrate();
    if (location.hash === "#/home" || location.hash === "" || location.hash === "#/") {
      window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (window.scrollY < 4) route();
    } else go("#/home");
  });
}
// 右上の資格ボタン：その場に資格の一覧を開き、選ぶとその資格のホームへ
function closeExamMenu() {
  $("#exam-menu")?.remove(); $("#exam-menu-bg")?.remove();
  $("#sw")?.setAttribute("aria-expanded", "false");
  document.removeEventListener("keydown", examMenuKey);
}
function examMenuKey(ev) { if (ev.key === "Escape") { closeExamMenu(); $("#sw")?.focus(); } }
function toggleExamMenu() {
  if ($("#exam-menu")) return closeExamMenu();
  const bg = document.createElement("div"); bg.id = "exam-menu-bg"; bg.className = "menu-bg";
  const m = document.createElement("div"); m.id = "exam-menu"; m.className = "exam-menu"; m.setAttribute("role", "menu"); m.setAttribute("aria-label", "資格の一覧");
  document.body.append(bg, m);
  $("#sw").setAttribute("aria-expanded", "true");
  bg.addEventListener("click", closeExamMenu);
  document.addEventListener("keydown", examMenuKey);
  drawExamMenu(false);
  (m.querySelector('[aria-current="true"]') || m.querySelector("[data-mk]"))?.focus({ preventScroll: true });
}
function drawExamMenu(edit) {
  const m = $("#exam-menu"); if (!m) return;
  const mine = myExams(), byKey = (k) => EXAMS.find((x) => x.key === k);
  const row = (x, inMine) => `
    <div class="exam-menu-row">
      <button class="exam-menu-i" role="menuitem" data-mk="${x.key}" ${S.exam === x.key ? 'aria-current="true"' : ""}>
        <img src="exams/${x.key}.png" alt="" width="34" height="34" loading="lazy">
        <span class="exam-menu-t"><b>${esc(x.examShortName)}</b><span class="cap">${x.questionCount}問・レッスン${x.lessonCount}本</span></span>
        ${S.exam === x.key && !edit ? `<span class="tag green">いま</span>` : ""}
      </button>
      ${edit && inMine ? (S.exam === x.key ? `<span class="cap exam-menu-note">表示中</span>` : `<button class="exam-menu-rm" data-rm="${x.key}" aria-label="${esc(x.examShortName)}を学習中から外す">外す</button>`) : ""}
    </div>`;
  const others = EXAMS.filter((x) => !mine.includes(x.key));
  const groups = [...new Set(others.map((x) => x.group))];
  m.innerHTML = `
    <div class="exam-menu-head"><p class="exam-menu-h">学習中<span class="exam-menu-n">${mine.length}</span></p>
      ${mine.length > 1 || edit ? `<button class="exam-menu-edit" id="mEdit">${edit ? "完了" : "整理する"}</button>` : ""}</div>
    ${edit ? `<p class="cap exam-menu-tip">外しても、解いた記録は消えません。もう一度えらぶと戻ります。</p>` : ""}
    ${mine.map((k) => row(byKey(k), true)).join("")}
    ${edit ? "" : `<p class="exam-menu-h exam-menu-h2">ほかの資格</p>${groups.map((g) => `<p class="exam-menu-g">${esc(g)}</p>${others.filter((x) => x.group === g).map((x) => row(x, false)).join("")}`).join("")}`}`;
  $("#mEdit")?.addEventListener("click", () => drawExamMenu(!edit));
  m.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => {
    S.my = myExams().filter((k) => k !== b.dataset.rm); save(); vibrate();
    toast(`${byKey(b.dataset.rm).examShortName} を学習中から外しました`);
    drawExamMenu(true);
  }));
  m.querySelectorAll("[data-mk]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.mk;
    if (edit) return;
    closeExamMenu();
    if (k === S.exam) return;
    useExam(k); save(); vibrate(); toast(`${byKey(k).examShortName} に切り替えました`);
    go("#/home");
  }));
}
window.addEventListener("hashchange", closeExamMenu);
function tabbar(cur) {
  const t = (h, ic, label, k) => `<a class="tab" href="${h}" ${cur === k ? 'aria-current="page"' : ""}><span class="tab-ic">${ic}</span>${label}</a>`;
  $("#tabbar").innerHTML = S.exam ? `<div class="tabbar-in">${t("#/home", I.home, "ホーム", "home")}${t("#/lessons", I.book, "レッスン", "lessons")}${t("#/practice", I.pencil, "演習", "practice")}${t("#/listen", I.head, "聞き流し", "listen")}${t("#/record", I.cal, "記録", "record")}</div>` : "";
  $("#tabbar").style.display = S.exam ? "" : "none";
}
function render(html) { const m = $("#main"); m.innerHTML = html; window.scrollTo(0, 0); }
let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2400); }
function go(h) { if (location.hash === h) route(); else location.hash = h; }
function vibrate() { try { navigator.vibrate?.(8); } catch {} }

/* ---------- 資格選択 ---------- */
function viewPick() {
  topbar(S.exam ? "back" : "exam", "#/home", "資格をえらぶ"); tabbar("");
  const groups = [...new Set(EXAMS.map((e) => e.group))];
  render(`
    ${S.exam ? "" : `<div style="margin:8px 0 20px"><h1 class="h-title">9つの資格＋Dify、1日5問ずつ。</h1><p class="muted" style="margin:6px 0 0">登録なしで、すぐ始められます。勉強する資格をえらんでください。</p></div>`}
    ${groups.map((g) => `<h2 class="h-sec">${esc(g)}</h2><div class="stack">${EXAMS.filter((e) => e.group === g).map((e) => `
      <button class="card press exam-card" data-k="${e.key}" ${S.exam === e.key ? 'aria-current="true"' : ""} style="text-align:left;width:100%">
        <img class="exam-ic" src="exams/${e.key}.png" alt="" width="52" height="52" loading="lazy">
        <span style="flex:1;min-width:0"><b style="display:block;color:var(--navy)">${esc(e.examShortName)}</b>
        <span class="cap">${e.questionCount}問・レッスン${e.lessonCount}本</span></span>
        ${S.exam === e.key ? `<span class="tag green">学習中</span>` : I.chev}
      </button>`).join("")}</div>`).join("")}
    <p class="foot">各試験の名称は各実施団体の商標です。本サービスは非公式の学習支援ツールで、問題はすべてオリジナルです。</p>`);
  $("#main").querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => {
    const first = !S.onboarded; useExam(b.dataset.k); S.onboarded = true; save(); vibrate();
    go(first ? "#/quiz/mix" : "#/home");   // 初回は資格を選んだらすぐ5問へ
  }));
}

/* ---------- レッスン中心の導線 ---------- */
// まだ読んでいない最初のレッスン（分野を指定するとその分野の中で）
function nextLessonOf(D, st, domain) { return D.lessons.find((l) => !st.lessons.includes(l.id) && (!domain || l.domain === domain)); }

/* ---------- ホーム ---------- */
async function viewHome() {
  topbar(); tabbar("home");
  const e = examInfo(); const D = await examData(S.exam); const st = exState();
  const due = dueIds().length;
  const nextLesson = nextLessonOf(D, st);
  const readN = st.lessons.length, lessonN = D.lessons.length;
  const inSess = !!(st.sess && st.sess.ids?.length && st.sess.i < st.sess.ids.length);
  let na;
  if (st.sess && st.sess.ids?.length && st.sess.i < st.sess.ids.length) na = { eyebrow: "つづきから", title: `${st.sess.title}の続き`, sub: `残り${st.sess.ids.length - st.sess.i}問・約${Math.max(1, Math.round((st.sess.ids.length - st.sess.i) * 0.6))}分`, href: "#/quiz/resume", go: "続きを解く" };
  else if (nextLesson) na = { eyebrow: `次のレッスン（${readN + 1}/${lessonN}本目）`, title: nextLesson.title, sub: `約${nextLesson.estimatedMinutes || 5}分で読める解説 → 5問で確かめる`, href: `#/lesson/${nextLesson.id}`, go: "レッスンを読む" };
  else if (due > 0) na = { eyebrow: "今日の復習", title: `復習${Math.min(due, SET_SIZE)}問`, sub: `前に間違えた問題・自信がなかった問題です（約${Math.min(due, SET_SIZE) * 0.6 | 0 || 1}分）`, href: "#/quiz/review", go: `復習${Math.min(due, SET_SIZE)}問を始める` };
  else na = { eyebrow: "今日の1区切り", title: `ミックス${SET_SIZE}問`, sub: "まだ解いていない問題を中心に。約3分", href: "#/quiz/mix", go: `${SET_SIZE}問を始める` };
  const tc = todayCount(), goal = S.set.goal, p = Math.min(100, Math.round((tc / goal) * 100));
  const days = studyDays(); const rests = new Set(walkStreak().rests); const strip = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const wk = "日月火水木金土";
  const answered = Object.keys(st.r).length;
  render(`
    <section class="card hero" aria-labelledby="na-t">
      <div class="hero-ring" aria-hidden="true"></div>
      <div class="eyebrow">${esc(na.eyebrow)}</div>
      <h2 id="na-t">${esc(na.title)}</h2>
      <p>${esc(na.sub)}</p>
      <a class="go press" href="${na.href}"><span>${esc(na.go)}</span>${I.chev}</a>
    </section>
    ${nextLesson && !inSess ? `<div class="lesson-prog" aria-label="レッスンの進み具合"><div class="bar"><i style="width:${(readN / lessonN) * 100}%"></i></div><span class="cap num">レッスン ${readN}/${lessonN}本</span></div>` : ""}
    ${nextLesson && due > 0 && !inSess ? `<a class="mini-link" href="#/quiz/review">${I.redo}復習が${due}問あります（先に${Math.min(due, SET_SIZE)}問だけ解く）</a>` : todayCount(S.exam) === 0 ? `<a class="mini-link" href="#/quiz/one">${I.bolt}忙しい日は 1問だけ（約30秒）</a>` : ""}

    <section class="card today" style="margin-top:16px" aria-label="今日の学習">
      <div class="ring" style="--p:${p}"><div><b class="num">${tc}</b><span class="cap">/${goal}問</span></div></div>
      <div>
        <div class="row" style="justify-content:space-between;align-items:baseline"><b style="color:var(--navy)">今日の目標</b><span class="cap num" style="white-space:nowrap">連続 <b style="color:var(--orange);font-size:17px">${streak()}</b> 日</span></div><div class="cap" style="margin-top:-2px">全資格の合計・週1日までは休んでも連続が切れません</div>
        <div class="strip">${strip.map((d) => `<div><span class="dot ${days.has(dayKey(d)) ? "on" : rests.has(dayKey(d)) ? "rest" : ""} ${dayKey(d) === dayKey() ? "today" : ""}" ${rests.has(dayKey(d)) ? 'title="休息日"' : ""}>${days.has(dayKey(d)) ? I.check.replace('width="20" height="20"', 'width="14" height="14"') : rests.has(dayKey(d)) ? "休" : ""}</span>${wk[d.getDay()]}</div>`).join("")}</div>
      </div>
    </section>

    ${TRAIN_EXAMS.includes(e.key) && trainUnlocked() ? `<a class="card press row" href="#/train" style="margin-top:16px;border:1.5px solid var(--orange)">
      <span class="ic ic-orange" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none">${I.bolt}</span>
      <div style="flex:1;min-width:0"><b style="color:var(--navy)">操作トレーニング</b><div class="cap">画面と同じ手順で作って、自動で採点</div></div>${I.chev}</a>` : ""}

    <h2 class="h-sec">ほかの学び方</h2>
    <div class="grid2 wide">
      <a class="card press qa" href="#/lessons"><span class="ic ic-green">${I.book}</span><b>レッスン一覧</b><small>${st.lessons.length}/${D.lessons.length} 本読了</small></a>
      <a class="card press qa" href="#/quiz/review"><span class="ic ic-red">${I.redo}</span><b>復習 ${due ? `<span class="badge">${due}</span>` : ""}</b><small>${due ? "期限の来た問題" : "今日の復習はありません"}</small></a>
      <a class="card press qa" href="#/practice"><span class="ic ic-blue">${I.pencil}</span><b>分野をえらぶ</b><small>苦手な分野だけ5問</small></a>
      <a class="card press qa" href="#/listen"><span class="ic ic-orange">${I.head}</span><b>聞き流し</b><small>読み上げで1問ずつ</small></a>
    </div>

    <h2 class="h-sec">${esc(e.examShortName)}の進み具合</h2>
    <section class="card" style="padding-top:4px;padding-bottom:4px">
      ${e.domains.map((d) => { const qs = D.qs.filter((q) => q.domain === d.id); const seen = qs.filter((q) => st.r[q.id]).length; const ok = qs.filter((q) => st.r[q.id]?.[0] === 1).length;
        const dl = D.lessons.filter((l) => l.domain === d.id), dr = dl.filter((l) => st.lessons.includes(l.id)).length, nl = nextLessonOf(D, st, d.id);
        const href = dl.length ? (nl ? `#/lesson/${nl.id}` : `#/lessons/${d.id}`) : `#/quiz/d/${d.id}`;
        return `<a class="dom press" href="${href}"><div><b style="font-size:15px">${esc(d.title)}</b><div class="bar"><i style="width:${qs.length ? (ok / qs.length) * 100 : 0}%"></i></div></div><span class="cap num">${dl.length ? `レッスン${dr}/${dl.length}` : `${seen}/${qs.length}`}</span>${I.chev.replace('class=""', "")}</a>`; }).join("")}
    </section>

    ${e.applyUrl ? `<a class="card press row apply" href="${esc(e.applyUrl)}" target="_blank" rel="noopener noreferrer" style="margin-top:16px">
      <span class="ic ic-blue" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none">${I.cal}</span>
      <div style="flex:1;min-width:0"><b style="color:var(--navy)">${esc(e.applyTitle || "受験の申し込み")}</b><div class="cap">${esc(e.applyLabel || "公式サイトで申し込む")}（別タブで開きます）</div></div>${I.chev}</a>` : ""}

    <section class="card" style="margin-top:16px;display:flex;gap:12px;align-items:flex-start">
      <span class="ic ic-blue" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;flex:none">${I.dl}</span>
      <div style="flex:1"><b style="color:var(--navy);font-size:15px">記録はこのブラウザだけに保存されます</b>
      <p class="cap" style="margin:2px 0 10px">ほかの端末とは同期しません。ブラウザのデータを消すと記録も消えます。ときどき書き出しておくと安心です。</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn btn-secondary btn-sm" id="exp">${I.dl}記録を書き出す</button><a class="btn btn-ghost btn-sm" href="#/settings">設定・読み込み</a></div></div>
    </section>
    <p class="foot">${esc(e.organizerNotice || "")}<br>累計 ${answered} 問に回答・全${D.qs.length}問</p>`);
  $("#exp").addEventListener("click", exportData);
}

/* ---------- 演習メニュー ---------- */
async function viewPractice() {
  topbar(); tabbar("practice");
  const e = examInfo(); const D = await examData(S.exam); const st = exState();
  const favN = st.fav.length, due = dueIds().length;
  const wrongN = Object.values(st.r).filter((r) => r[0] === 0).length;
  render(`
    <h1 class="h-title" style="margin:4px 0 16px">演習</h1>
    <div class="stack">
      <a class="card press row" href="#/quiz/mix"><span class="ic ic-orange" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center">${I.shuffle}</span><div style="flex:1"><b style="color:var(--navy)">ミックス5問</b><div class="cap">未出題を中心に全分野から・約3分</div></div>${I.chev}</a>
      <a class="card press row" href="#/quiz/review"><span class="ic ic-red" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center">${I.redo}</span><div style="flex:1"><b style="color:var(--navy)">復習</b><div class="cap">${due ? `期限の来た問題 ${due}問` : "今日の復習はありません"}</div></div>${I.chev}</a>
      <a class="card press row" href="#/quiz/wrong"><span class="ic ic-red" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center">${I.x}</span><div style="flex:1"><b style="color:var(--navy)">間違えた問題をどんどん解く</b><div class="cap">${wrongN ? `${wrongN}問・5問ずつ続けて、正解したものから減っていく` : "いまはありません"}</div></div>${I.chev}</a>
      <a class="card press row" href="#/quiz/fav"><span class="ic ic-orange" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center">${I.star}</span><div style="flex:1"><b style="color:var(--navy)">お気に入り</b><div class="cap">${favN}問</div></div>${I.chev}</a>
    </div>
    <h2 class="h-sec">分野をえらんで5問</h2>
    <section class="card" style="padding-top:4px;padding-bottom:4px">
      ${e.domains.map((d) => { const qs = D.qs.filter((q) => q.domain === d.id); const ok = qs.filter((q) => st.r[q.id]?.[0] === 1).length;
        return `<a class="dom press" href="#/quiz/d/${d.id}"><div><b style="font-size:15px">${esc(d.title)}</b><div class="bar"><i style="width:${qs.length ? (ok / qs.length) * 100 : 0}%"></i></div></div><span class="cap num">${Math.round(qs.length ? (ok / qs.length) * 100 : 0)}%</span>${I.chev}</a>`; }).join("")}
    </section>
    <p class="cap" style="margin-top:12px">パソコンでは、数字キー（1〜4）で選ぶ・Enterで答え合わせ／次へ・Hでヒント・Cで自信なし、が使えます。</p>`);
}

/* ---------- 演習 ---------- */
let Q = null; // 進行中の演習
let lastIds = new Set(); // 直前の区切りで出した問題（続けて解くとき、同じ問題がすぐ出ないように）
async function viewQuiz(mode, arg) {
  const D = await examData(S.exam); const st = exState();
  let ids, title;
  if (mode === "resume" && st.sess) { ids = st.sess.ids; title = st.sess.title; }
  else if (mode === "review") { ids = dueIds().slice(0, SET_SIZE); title = "復習"; }
  else if (mode === "wrong") { const w = shuffle(Object.entries(st.r).filter(([, r]) => r[0] === 0).map(([id]) => id)); ids = [...w.filter((id) => !lastIds.has(id)), ...w.filter((id) => lastIds.has(id))].slice(0, SET_SIZE); title = "間違えた問題"; }
  else if (mode === "fav") { ids = shuffle(st.fav).slice(0, SET_SIZE); title = "お気に入り"; }
  else if (mode === "one") { ids = pickMix(D, 1).map((q) => q.id); title = "1問だけ"; }
  else if (mode === "d") { ids = pickMix(D, SET_SIZE, arg).map((q) => q.id); title = domainInfo(arg)?.title || "分野別"; }
  else if (mode === "lesson") { const l = D.lessons.find((x) => x.id === arg); const all = (l?.quizIds || []).filter((id) => D.byId.has(id)); ids = [...shuffle(all.filter((id) => !st.r[id])), ...shuffle(all.filter((id) => st.r[id]))].slice(0, SET_SIZE); title = l?.title || "レッスンの確認"; } // まだ解いていない確認問題から出す
  else if (mode === "drill") { const l = D.lessons.find((x) => x.id === arg); ids = pickDrill(shuffle((l?.drillQuizIds || []).filter((id) => D.byId.has(id)))); title = `ランダム問題・${l?.title || ""}`; }
  else if (mode === "two") { ids = pickMix(D, 2, arg || undefined).map((q) => q.id); title = "あと2問"; }
  else if (mode === "ids") { ids = arg.split(",").filter((id) => D.byId.has(id)); title = "もう一度"; }
  else { ids = pickMix(D, SET_SIZE).map((q) => q.id); title = "ミックス"; }
  ids = (ids || []).filter((id) => D.byId.has(id));
  topbar("back", "#/home", title); tabbar("practice");
  if (!ids.length) {
    const ec = mode === "review" ? ["いま復習する問題はありません", "間違えた問題や「自信なし」にした問題が、日をおいてここに出てきます。今日は新しい問題に進みましょう。"]
      : mode === "fav" ? ["お気に入りはまだありません", "問題の画面で「お気に入り」を押すと、あとで見返したい問題がここに集まります。"]
      : ["出せる問題がありません", "ほかのメニューから始めてみましょう。"];
    render(`<div class="empty"><img class="empty-art" src="empty.png" srcset="empty.png 1x, empty@2x.png 2x" width="150" height="136" alt=""><p style="font-weight:700;color:var(--navy)">${ec[0]}</p><p class="cap">${ec[1]}</p><a class="btn btn-primary" href="#/quiz/mix" style="margin-top:12px">ミックス5問を始める</a></div>`);
    return;
  }
  const resume = mode === "resume" && st.sess;
  Q = { D, ids, title, i: resume ? st.sess.i : 0, results: resume ? st.sess.results || {} : {}, sel: new Set(), submitted: false, hint: 0, usedHint: false, unsure: false, mode, arg };
  saveSess(); drawQ();
}
function saveSess() {
  const st = exState();
  if (!Q || Q.ids.length < 3 || Q.mode === "one" || Q.mode === "two") return;
  st.sess = Q.i >= Q.ids.length ? null : { ids: Q.ids, i: Q.i, title: Q.title, results: Q.results };
  save();
}
function drawQ() {
  const q = Q.D.byId.get(Q.ids[Q.i]); const n = Q.ids.length; const multi = q.correctAnswers.length > 1;
  const elim = Q.hint >= 2 ? eliminate(q) : [];
  const ok = Q.submitted && q.correctAnswers.length === Q.sel.size && q.correctAnswers.every((i) => Q.sel.has(i));
  const left = n - Q.i - (Q.submitted ? 1 : 0);
  const fav = exState().fav.includes(q.id);
  const lsn = Q.D.lessonOf.get(q.id);
  render(`
    <div class="qhead"><span class="cap num" style="font-weight:800;color:var(--navy)">${Q.i + 1} / ${n}</span><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${Q.i + (Q.submitted ? 1 : 0)}"><i style="width:${((Q.i + (Q.submitted ? 1 : 0)) / n) * 100}%"></i></div><span class="cap">${left > 0 ? `残り約${Math.max(1, Math.round(left * 0.6))}分` : "あと少し"}</span></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><span class="tag">${esc(domainInfo(q.domain)?.shortTitle || "")}</span>${multi ? `<span class="tag orange">${q.correctAnswers.length}つ選ぶ</span>` : ""}${lsn && !Q.submitted ? `<button class="pill-btn pill-sm" id="lsn" style="margin-left:auto" aria-label="この問題の教材を開く（答えは光りません）">${I.book}教材</button>` : ""}</div>
    <div class="qtext">${rich(q.question)}</div>
    <div role="group" aria-label="選択肢">
    ${q.choices.map((c, i) => {
      let cls = "";
      if (Q.submitted) { if (q.correctAnswers.includes(i)) cls = "ok"; else if (Q.sel.has(i)) cls = "ng"; }
      else if (elim.includes(i)) cls = "dim";
      return `<button class="choice ${cls}" data-i="${i}" aria-pressed="${Q.sel.has(i)}" ${Q.submitted || elim.includes(i) ? "disabled" : ""}><span class="mk">${Q.submitted && q.correctAnswers.includes(i) ? I.check.replace(/width="20" height="20"/, 'width="16" height="16"') : Q.submitted && Q.sel.has(i) ? I.x.replace(/width="20" height="20"/, 'width="16" height="16"') : i + 1}</span><span>${esc(c)}</span></button>`;
    }).join("")}
    </div>
    ${!Q.submitted && Q.hint >= 1 ? `<div class="hint"><b>${I.bulb} ヒント</b><br>${esc(hintText(q))}
      ${Q.hint >= 2 && elim.length ? `<p class="cap" style="margin:10px 0 6px">違う選択肢を薄くしました。理由も読んでから、残りから選びましょう。</p>
        <ul class="elim-list">${elim.slice().sort((a, b) => a - b).map((i) => `<li><s>${i + 1}. ${esc(q.choices[i])}</s><span>${esc(wrongReason(q, i) || "この選択肢は当てはまりません。")}</span></li>`).join("")}</ul>` : ""}
      ${lsn ? `<button class="pill-btn pill-sm" id="lsn3" style="margin-top:10px">${I.book}教材で確かめる</button>` : ""}</div>` : ""}
    ${Q.submitted ? `
      <section class="card result" aria-live="polite">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
          <h3 class="${ok ? "ok" : "ng"}">${ok ? I.check : I.x}${ok ? "正解" : "不正解"}${Q.usedHint ? ' <span class="tag orange">ヒント使用</span>' : ""}</h3>
          <button class="pill-btn fav" id="fav" aria-pressed="${fav}">${fav ? I.starF : I.star}お気に入り</button>
        </div>
        ${ok && !Q.usedHint ? `<div style="margin:10px 0 4px"><button class="pill-btn" id="unsure" aria-pressed="${Q.unsure}">${Q.unsure ? I.check : I.q}${Q.unsure ? "明日の復習に入れました" : "自信なし（明日もう一度出す）"}</button></div>` : ""}
        ${ok && Q.usedHint ? `<p class="cap" style="margin:6px 0 0">ヒントを使ったので、この問題は復習に残します。</p>` : ""}
        ${!ok ? `<p class="cap" style="margin:6px 0 0">この問題は復習に入りました。</p>` : ""}
        <hr style="border:none;border-top:1px solid var(--line);margin:12px 0">
        <b style="color:var(--navy);font-size:14px">解説</b>
        <p class="exp" style="margin:4px 0 0">${esc(q.explanation)}</p>
        ${q.wrongChoiceExplanations && Object.keys(q.wrongChoiceExplanations).length ? `<ul class="wrong-list">${Object.entries(q.wrongChoiceExplanations).map(([i, t]) => `<li><b>${Number(i) + 1}</b><span>${esc(t)}</span></li>`).join("")}</ul>` : ""}
        ${q.beginnerNote ? `<div class="note"><b>${I.bulb} ひとこと</b><br>${esc(q.beginnerNote)}</div>` : ""}
        ${lsn ? `<button class="pill-btn" id="lsn2" style="margin-top:12px">${I.book}この問題の教材を読む</button>` : ""}
      </section>` : ""}
    <div class="sticky-act">
      ${Q.submitted
        ? `<button class="btn btn-cta btn-block" id="next">${Q.i + 1 >= n ? "結果を見る" : "次の問題へ"} ${I.chev}</button>`
        : `<button class="btn btn-secondary" id="hint" ${Q.hint >= 2 || (Q.hint >= 1 && !eliminate(q).length) ? "disabled" : ""}>${I.bulb}${Q.hint === 0 ? "ヒント" : "しぼり込む"}</button>
           <button class="btn btn-primary btn-block" id="submit" ${Q.sel.size === 0 ? "disabled" : ""}>答え合わせ</button>`}
    </div>`);
  $("#main").querySelectorAll(".choice").forEach((b) => b.addEventListener("click", () => choose(Number(b.dataset.i))));
  $("#submit")?.addEventListener("click", submit);
  $("#hint")?.addEventListener("click", hint);
  $("#next")?.addEventListener("click", nextQ);
  // 答える前は答えが分からないよう光らせずに開き、答え合わせ後は該当の出題ポイントを光らせる
  $("#lsn")?.addEventListener("click", (e) => { if (!Q.submitted && !Q.usedHint) { Q.usedHint = true; toast("教材を見て答えた問題は、復習に残します"); } openLessonSheet(lsn, null, e.currentTarget); });
  $("#lsn2")?.addEventListener("click", (e) => openLessonSheet(lsn, answerKey(q), e.currentTarget));
  $("#lsn3")?.addEventListener("click", (e) => openLessonSheet(lsn, null, e.currentTarget));
  $("#fav")?.addEventListener("click", () => { const st = exState(); st.fav = st.fav.includes(q.id) ? st.fav.filter((x) => x !== q.id) : [...st.fav, q.id]; save(); vibrate(); drawQ(); });
  $("#unsure")?.addEventListener("click", () => { if (Q.unsure) return; markUnsure(q); Q.unsure = true; vibrate(); toast("明日の復習に入れました"); drawQ(); });
  if (Q.submitted) $("#next")?.focus({ preventScroll: true });
}
function choose(i) {
  if (!Q || Q.submitted) return;
  const q = Q.D.byId.get(Q.ids[Q.i]); if (i >= q.choices.length) return;
  if (Q.hint >= 2 && eliminate(q).includes(i)) return;
  if (q.correctAnswers.length > 1) { Q.sel.has(i) ? Q.sel.delete(i) : Q.sel.add(i); }
  else Q.sel = new Set([i]);
  vibrate(); drawQ();
}
function submit() {
  if (!Q || Q.submitted || !Q.sel.size) return;
  const q = Q.D.byId.get(Q.ids[Q.i]);
  const ok = q.correctAnswers.length === Q.sel.size && q.correctAnswers.every((i) => Q.sel.has(i));
  Q.submitted = true; Q.results[Q.i] = ok;
  recordAnswer(q, ok, Q.usedHint);
  vibrate(); drawQ();
  $(".result")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
}
function hint() {
  if (!Q || Q.submitted) return;
  const q = Q.D.byId.get(Q.ids[Q.i]);
  if (Q.hint === 0) Q.hint = 1; else if (Q.hint === 1 && eliminate(q).length) { Q.hint = 2; Q.sel = new Set([...Q.sel].filter((i) => !eliminate(q).includes(i))); }
  Q.usedHint = true; drawQ();
}
function nextQ() {
  if (!Q || !Q.submitted) return;
  Q.i++; Q.sel = new Set(); Q.submitted = false; Q.hint = 0; Q.usedHint = false; Q.unsure = false;
  saveSess();
  if (Q.i >= Q.ids.length) return drawDone();
  drawQ();
}
function drawDone() {
  const n = Q.ids.length, okN = Object.values(Q.results).filter(Boolean).length;
  const missed = Q.ids.filter((_, i) => Q.results[i] === false);
  const tc = todayCount(), goal = S.set.goal;
  const st = exState(); st.sess = null; save();
  lastIds = new Set(Q.ids);
  const nl = nextLessonOf(Q.D, st);
  // レッスンの確認問題のあと：次のレッスンか、別の確認問題か。確認問題を全部解いたら、次のレッスンかランダム問題か
  const ql = Q.mode === "lesson" ? Q.D.lessons.find((x) => x.id === Q.arg) : null;
  let more = "", lead = "";
  if (ql) {
    const rest = (ql.quizIds || []).filter((id) => Q.D.byId.has(id) && !st.r[id]).length;
    const dn = (ql.drillQuizIds || []).filter((id) => Q.D.byId.has(id)).length;
    // 同じレッスンの確認問題が残っていれば、それを一番上の大きいボタンにする（次のレッスンはその下）
    if (rest) lead = `<div class="stack" style="margin-top:16px"><a class="btn btn-cta btn-block" href="#/quiz/lesson/${ql.id}?k=${Date.now()}" id="moreQ">次の問題へ：確認問題（${Math.min(rest, SET_SIZE)}問）</a></div>`;
    else if (dn) more = `<a class="btn btn-secondary btn-block" href="#/quiz/drill/${ql.id}?k=${Date.now()}" id="moreQ">ランダム問題へ（${Math.min(dn, DRILL_SIZE)}問）</a>`;
  }
  // ランダム問題のあと：もう一度ランダム問題（別の組み合わせ）にも挑戦できる
  const dl = Q.mode === "drill" ? Q.D.lessons.find((x) => x.id === Q.arg) : null;
  if (dl) {
    const dn = (dl.drillQuizIds || []).filter((id) => Q.D.byId.has(id)).length;
    // 次のレッスンへ（大きいボタン）はそのまま、選択肢として下に足す
    if (dn) more = `<a class="btn btn-secondary btn-block" href="#/quiz/drill/${dl.id}?k=${Date.now()}" id="againQ">もう一度ランダム問題（${Math.min(dn, DRILL_SIZE)}問・別の組み合わせ）</a>`;
  }
  // ミックス・分野別・間違えた問題は、何回でも続けて解ける（区切りごとに別の問題。押すたびに違うアドレスにして、同じ画面と見なされて止まるのを防ぐ）
  const k = Date.now();
  const wrongLeft = Object.values(st.r).filter((r) => r[0] === 0).length;
  if (!ql && !dl) {
    if (Q.mode === "wrong" || (Q.mode === "ids" && Q.ids.every((id) => st.r[id]))) {
      if (wrongLeft) lead = `<div class="stack" style="margin-top:16px"><a class="btn btn-cta btn-block" href="#/quiz/wrong?k=${k}" id="contQ">続けて間違えた問題（残り${wrongLeft}問）</a></div>`;
      else lead = `<p class="muted" style="margin:14px 0 0;text-align:center">間違えた問題は、すべて解き直せました。</p>`;
    } else if (["mix", "two", "one", "d", "review", "fav"].includes(Q.mode)) {
      const dom = Q.mode === "d" ? Q.arg : "";
      lead = `<div class="stack" style="margin-top:16px"><a class="btn btn-cta btn-block" href="#/quiz/${dom ? "d/" + dom : "mix"}?k=${k}" id="contQ">続けて次の${SET_SIZE}問（${dom ? "同じ分野" : "ミックス"}・約3分）</a></div>`;
    }
  }
  // 次のレッスンへ進むか選ぶところに、この資格全体の進み具合を出す（達成感のため）
  const ln = Q.D.lessons.length, rn = Q.D.lessons.filter((x) => st.lessons.includes(x.id)).length, pct = ln ? Math.floor((rn / ln) * 100) : 0;
  const prog = nl && ln ? `<div class="overall" aria-label="全体の進み具合 ${pct}%"><div class="overall-top"><span class="cap">全体の進み具合</span><b class="num">${pct}%</b></div><div class="bar"><i style="width:${pct}%"></i></div><span class="cap num">レッスン ${rn}/${ln}本・あと${ln - rn}本</span></div>` : "";
  render(`
    <section class="card done">
      <img class="done-img" src="done.png" srcset="done.png 1x, done@2x.png 2x" width="150" height="155" alt="">
      <p class="cap" style="margin:0;font-weight:800;letter-spacing:.06em">1区切り完了</p>
      <div class="big num" style="margin:6px 0">${okN}<span style="font-size:22px;color:var(--sub)"> / ${n} 問正解</span></div>
      <p class="muted" style="margin:0">${okN === n ? "全問正解。この調子です。" : missed.length ? `間違えた${missed.length}問は復習に入れました。明日またどうぞ。` : "おつかれさまでした。"}</p>
      <p class="cap" style="margin:10px 0 0">今日は全資格で ${tc}問（目標 ${goal}問）・連続 ${streak()}日</p>
    </section>
    ${lead}
    ${prog}
    <div class="stack" style="margin-top:16px">
      ${ql && nl ? `<a class="btn ${lead ? "btn-secondary" : "btn-cta"} btn-block" href="#/lesson/${nl.id}">次のレッスンへ：${esc(nl.title)}</a>${more}` : ""}
      ${missed.length ? `<a class="btn ${(ql && nl) || lead ? "btn-secondary" : "btn-cta"} btn-block" href="#/quiz/ids/${missed.join(",")}">間違えた${missed.length}問をもう一度</a>` : ""}
      ${ql && nl ? "" : nl ? `<a class="btn ${missed.length || lead ? "btn-secondary" : "btn-cta"} btn-block" href="#/lesson/${nl.id}">次のレッスンへ：${esc(nl.title)}</a>${more}` : more || lead ? more : `<a class="btn ${missed.length ? "btn-secondary" : "btn-cta"} btn-block" href="#/quiz/${Q.mode === "d" ? "d/" + Q.D.byId.get(Q.ids[0]).domain : "mix"}?n=2&k=${k}" data-two>あと2問だけ（約1分）</a>`}
      <a class="btn btn-ghost btn-block" href="#/home">今日はここまで</a>
    </div>`);
  topbar("back", "#/home", "結果");
}

/* ---------- レッスン ---------- */
async function viewLessons(focus) {
  topbar("back", "#/home", "レッスン"); tabbar("lessons");
  const e = examInfo(); const D = await examData(S.exam); const st = exState();
  if (!D.lessons.length) return render(`<div class="empty">${I.inbox}<p>この資格のレッスンはまだありません。</p></div>`);
  const nx = nextLessonOf(D, st);
  const head = `<h1 class="h-title" style="margin:4px 0 4px">レッスン</h1><p class="cap" style="margin:0 0 12px">上から順に読むと、試験範囲をひと通り学べます。各レッスンのあとに確認問題があります。</p>
    <div class="lesson-prog" style="margin:0 0 16px"><div class="bar"><i style="width:${D.lessons.length ? (st.lessons.length / D.lessons.length) * 100 : 0}%"></i></div><span class="cap num">${st.lessons.length}/${D.lessons.length}本 読了</span></div>
    ${nx ? `<a class="card press hero-next" href="#/lesson/${nx.id}"><span class="eyebrow">次はここ</span><b>${esc(nx.title)}</b><span class="cap">${esc(domainInfo(nx.domain)?.shortTitle || "")}・約${nx.estimatedMinutes || 5}分</span><span class="go"><span>読む</span>${I.chev}</span></a>` : `<div class="note">全レッスンを読み終えました。あとは演習と復習で仕上げましょう。</div>`}`;
  render(head + e.domains.map((d) => { const ls = D.lessons.filter((l) => l.domain === d.id); if (!ls.length) return "";
    return `<h2 class="h-sec" id="dom-${d.id}">${esc(d.title)}</h2><div class="stack">${ls.map((l) => `<a class="card press row" href="#/lesson/${l.id}"><div style="flex:1;min-width:0"><b style="color:var(--navy)">${esc(l.title)}</b><div class="cap">約${l.estimatedMinutes || 5}分 ${st.lessons.includes(l.id) ? '<span class="done-mark">・読了</span>' : nx && l.id === nx.id ? '<span class="next-mark">・次はここ</span>' : ""}</div></div>${I.chev}</a>`).join("")}</div>`; }).join(""));
  if (focus) document.getElementById(`dom-${focus}`)?.scrollIntoView({ block: "start" });
}
// 講義動画（YouTube）の対応表。data/videos.json = { 試験キー: { レッスンID: { id: YouTube動画ID, min: 分 } } }。無い回はボタンを出さない
let VIDEOS = null;
async function lessonVideo(exam, lid) {
  if (!VIDEOS) { try { const r = await fetch("data/videos.json", { cache: "no-cache" }); VIDEOS = r.ok ? await r.json() : {}; } catch { VIDEOS = {}; } }
  const v = VIDEOS?.[exam]?.[lid];
  return v && /^[\w-]{11}$/.test(v.id || "") ? v : null;
}
async function viewLesson(id) {
  const D = await examData(S.exam); const l = D.lessons.find((x) => x.id === id); const st = exState();
  const vid = l ? await lessonVideo(S.exam, l.id) : null;
  topbar("back", "#/lessons", "レッスン"); tabbar("lessons");
  if (!l) return render(`<div class="empty"><p>レッスンが見つかりません。</p><a class="btn btn-secondary" href="#/lessons">一覧へ</a></div>`);
  const qn = (l.quizIds || []).filter((x) => D.byId.has(x)).length;
  render(`<article class="lesson">
      <span class="tag">${esc(domainInfo(l.domain)?.shortTitle || "")}・約${l.estimatedMinutes || 5}分</span>
      <h1 class="h-title" style="margin:10px 0 8px">${esc(l.title)}</h1>
      ${l.summary ? `<div class="note" style="margin:0 0 8px"><b>要点</b><br>${esc(l.summary)}</div>` : ""}
      ${vid ? `<a class="card press row lvid" href="https://www.youtube.com/watch?v=${vid.id}" target="_blank" rel="noopener" style="margin:0 0 8px"><span class="ic ic-orange" style="width:40px;height:40px;border-radius:12px;display:grid;place-items:center;flex:none">${I.play}</span><div style="flex:1;min-width:0"><b style="color:var(--navy)">講義動画で聞く</b><div class="cap">約${Number(vid.min) || 10}分・YouTube・流し聞きで覚える</div></div>${I.chev}</a>` : ""}
      ${D.cards?.[l.id] ? `${modeSwitchHTML(l)}${lmode() === "long" ? `<div class="lesson-long" id="aid-root">${lessonAidHTML(l, D)}</div>` : `${cardUnitsHTML(l, D.cards[l.id])}<details class="card more"${moreOpenId === l.id ? " open" : ""}><summary>くわしく読む（長文・約${l.estimatedMinutes || 5}分）</summary><div class="lesson-long" id="aid-root">${lessonAidHTML(l, D)}</div></details>`}` : `<div id="aid-root">${lessonAidHTML(l, D)}</div>`}
    </article>
    <div class="stack" style="margin-top:24px">
      ${qn ? `<a class="btn btn-cta btn-block" href="#/quiz/lesson/${l.id}" id="lq">読んだ内容を${Math.min(qn, SET_SIZE)}問で確かめる</a>` : ""}
      <button class="btn btn-secondary btn-block" id="lm">${st.lessons.includes(l.id) ? "読了を取り消す" : "読了にする"}</button>
      ${(() => { const nl = D.lessons[D.lessons.indexOf(l) + 1]; return nl ? `<a class="btn btn-ghost btn-block" href="#/lesson/${nl.id}" id="ln">次のレッスン：${esc(nl.title)}</a>` : ""; })()}
    </div>`);
  const mark = () => { if (!st.lessons.includes(l.id)) { st.lessons.push(l.id); const d = (S.days[dayKey()] ||= {}); d._l = (d._l || 0) + 1; save(); } };
  $("#lq")?.addEventListener("click", mark);
  document.querySelectorAll(".lm-opt").forEach((b) => b.addEventListener("click", () => { S.set.lmode = b.dataset.m; save(); viewLesson(id); }));
  // 補助の切り替えは、いま読んでいる所（スクロール位置）を保ったまま描き直す
  bindAid($("#aid-root"), l, D, () => { const y = scrollY; moreOpenId = $("details.more")?.open ? l.id : null; viewLesson(id).then(() => scrollTo(0, y)); });
  $("#ln")?.addEventListener("click", mark);
  $("#lm").addEventListener("click", () => { if (st.lessons.includes(l.id)) { st.lessons = st.lessons.filter((x) => x !== l.id); save(); } else mark(); viewLesson(id); toast("保存しました"); });
}

/* ---------- 操作トレーニング（train.js を必要なときだけ読む） ---------- */
const TRAIN_MOD = { dify: ["./train.js?v=22", "Dify"], wia: ["./train_wa.js?v=16", "WinActor"], saa: ["./train_aws.js?v=19", "AWS"], aws: ["./train_aws.js?v=19", "AWS"] };
const TRAIN_EXAMS = Object.keys(TRAIN_MOD);
// 操作トレーニングは限定公開：共有リンク（/shikakunote/app/train-open?k=…）を開いた端末だけに入口を出す
const trainUnlocked = () => /(?:^|;\s*)sn_train_ok=1/.test(document.cookie);
const TRAIN_LOCKED = `<h1 class="h-title" style="margin:4px 0 8px">操作トレーニング</h1><div class="card" style="padding:20px"><b style="color:var(--navy)">限定公開です</b><p class="cap" style="margin:8px 0 0">操作トレーニングは、共有されたリンクを知っている方だけが使えます。リンクを受け取っている方は、そのリンクから開いてください。一度開けば、この端末ではその後も使えます。</p></div>`;
const TRAIN_INTRO = {
  Dify: "Difyのワークフロー編集画面と同じ配置・用語・手順で、ブロックを置いてつなぎ、設定して、テスト実行で自動採点します。",
  WinActor: "WinActorのシナリオ編集と同じ考え方（開始から終了へ上から下に並べる・パレット・プロパティ・変数一覧）で組み立て、実行で自動採点します。",
  AWS: "AWSマネジメントコンソールに似た配置で、同じ用語・設定項目の名前を使って、要件どおりに作る（構築）・誤った設定を見つけて直す（トラブル対応）を練習し、自動で採点します。本物のAWSには接続しない、非公式の練習用シミュレーターです（AWSとは関係ありません）。",
};
const TRAIN_FOOT = {
  Dify: "スマホでは、ブロックの右の丸をタップ → つなぎ先のブロックをタップ、でつなげます。ブロックはドラッグで動かせます。",
  WinActor: "フローチャートの「＋」をタップして、そこに置くノードをパレットから選びます。",
  AWS: "スマホでは、左上のボタンでサービスのメニューを開きます。分類とレベルで絞り込めます。",
};
async function viewTrain(id) {
  const e = examInfo();
  if (!TRAIN_EXAMS.includes(e.key)) return go("#/home");
  const [modPath, tool] = TRAIN_MOD[e.key];
  let m = null;
  if (trainUnlocked()) { try { m = await import(modPath); } catch { document.cookie = "sn_train_ok=; Path=/shikakunote/app/; Max-Age=0"; } }
  if (!m) { topbar("back", "#/home", "操作トレーニング"); tabbar("practice"); render(TRAIN_LOCKED); return; }
  if (!id) {
    topbar("back", "#/home", "操作トレーニング"); tabbar("practice");
    const ts = m.taskList(e.key);
    render(`<h1 class="h-title" style="margin:4px 0 4px">操作トレーニング</h1>
      <p class="cap" style="margin:0 0 16px">${TRAIN_INTRO[tool]}本物の画面の画像は使っていない練習用の画面です。</p>
      ${m.renderList ? `<div id="trlist"></div><p class="cap" style="margin-top:16px">${TRAIN_FOOT[tool]}</p>` : `<div class="stack">${ts.map((t, i) => `<a class="card press row" href="#/train/${t.id}"><span class="ic ${t.done ? "ic-green" : "ic-blue"}" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none">${t.done ? I.check : `<b>${i + 1}</b>`}</span><div style="flex:1;min-width:0"><b style="color:var(--navy)">${esc(t.title)}</b><div class="cap">${t.app === "workflow" ? "Workflow" : t.app === "chatflow" ? "Chatflow" : esc(t.app)}・${esc(t.goal)}</div></div>${I.chev}</a>`).join("")}</div>
      <p class="cap" style="margin-top:16px">${TRAIN_FOOT[tool]}</p>`}`);
    if (m.renderList) m.renderList($("#trlist"), e.key);
    return;
  }
  topbar("back", "#/train", "操作トレーニング"); tabbar("practice");
  // エディタは画面いっぱいに使う（下のタブは隠す。ほかの画面に移ると tabbar() で戻る）
  $("#tabbar").style.display = "none";
  render(`<div id="trroot"></div>`);
  m.mount($("#trroot"), id, e.key);
}

/* ---------- 記録（カレンダー） ---------- */
let calScope = "all", calMonth = null, calSel = null;
function viewRecord() {
  topbar(); tabbar("record");
  const now = new Date(); calMonth ||= new Date(now.getFullYear(), now.getMonth(), 1); calSel ||= dayKey();
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const count = (k) => { const d = S.days[k] || {}; return calScope === "all" ? Object.entries(d).filter(([x]) => x !== "_l").reduce((a, [, v]) => a + v, 0) + (d._l || 0) : d[S.exam] || 0; };
  const first = new Date(y, m, 1).getDay(), last = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(first)].map(() => "<span></span>").concat([...Array(last)].map((_, i) => {
    const k = dayKey(new Date(y, m, i + 1)), c = count(k); const lv = c === 0 ? "" : c < 5 ? "l1" : c < 15 ? "l2" : "l3";
    return `<button class="${lv} ${k === dayKey() ? "today" : ""}" data-d="${k}" aria-pressed="${k === calSel}" aria-label="${m + 1}月${i + 1}日 ${c}問">${i + 1}</button>`;
  }));
  const sd = S.days[calSel] || {};
  const total = Object.values(S.days).reduce((a, d) => a + Object.entries(d).filter(([x]) => x !== "_l").reduce((b, [, v]) => b + v, 0), 0);
  render(`
    <h1 class="h-title" style="margin:4px 0 12px">学習の記録</h1>
    <div class="seg" role="group" aria-label="表示する範囲"><button data-s="all" aria-pressed="${calScope === "all"}">すべての資格</button><button data-s="one" aria-pressed="${calScope === "one"}">${esc(examInfo().examShortName)}</button></div>
    <section class="card stats3" style="margin-top:12px"><div><b class="num">${streak()}</b><span class="cap">連続日数</span></div><div><b class="num">${longest()}</b><span class="cap">最長</span></div><div><b class="num">${total}</b><span class="cap">累計（問）</span></div></section>
    <section class="card" style="margin-top:12px">
      <div class="row" style="justify-content:space-between;margin-bottom:8px">
        <button class="icon-btn" style="background:var(--card2);color:var(--navy)" id="pm" aria-label="前の月">${I.back}</button>
        <b style="color:var(--navy)">${y}年${m + 1}月</b>
        <button class="icon-btn" style="background:var(--card2);color:var(--navy);transform:scaleX(-1)" id="nm" aria-label="次の月">${I.back}</button>
      </div>
      <div class="cal">${[..."日月火水木金土"].map((w) => `<span class="wd">${w}</span>`).join("")}${cells.join("")}</div>
      <p class="cap" style="margin:8px 0 0">日付を押すと、その日の内訳が下に出ます。</p>
    </section>
    <section class="card" style="margin-top:12px">
      <b style="color:var(--navy)">${calSel.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$2月$3日")}の学習</b>
      ${Object.keys(sd).length ? `<div style="margin-top:6px">${Object.entries(sd).map(([k, v]) => `<div class="setting"><span>${k === "_l" ? "レッスン" : esc(examInfo(k)?.examShortName || k)}</span><b class="num">${v}${k === "_l" ? "本" : "問"}</b></div>`).join("")}</div>` : `<p class="cap" style="margin:6px 0 0">この日の記録はありません。</p>`}
    </section>
    <section class="card" style="margin-top:12px">
      <b style="color:var(--navy)">カレンダーを書き出す</b>
      <p class="cap" style="margin:4px 0 10px">画像は表示中の月のカレンダー、CSVはこれまでの全期間の日別記録です（Excelで開けます）。</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" id="expImg">${I.dl}画像（${m + 1}月）</button><button class="btn btn-secondary btn-sm" id="expCsv">${I.dl}CSV（全期間）</button></div>
    </section>
    <div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" id="exp">${I.dl}バックアップ（引っ越し用）</button><a class="btn btn-ghost btn-sm" href="#/settings">${I.gear}設定</a></div>`);
  $("#main").querySelectorAll("[data-s]").forEach((b) => b.addEventListener("click", () => { calScope = b.dataset.s; viewRecord(); }));
  $("#main").querySelectorAll("[data-d]").forEach((b) => b.addEventListener("click", () => { calSel = b.dataset.d; viewRecord(); }));
  $("#pm").addEventListener("click", () => { calMonth = new Date(y, m - 1, 1); viewRecord(); });
  $("#nm").addEventListener("click", () => { calMonth = new Date(y, m + 1, 1); viewRecord(); });
  $("#exp").addEventListener("click", exportData);
  $("#expCsv").addEventListener("click", () => exportCalendarCsv(calScope));
  $("#expImg").addEventListener("click", () => exportCalendarImage(y, m, calScope, count));
}

/* ---------- カレンダーの書き出し（画像・CSV） ---------- */
function saveFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  // スマホは共有メニュー（写真・ファイルへの保存）、PCはダウンロード
  if (navigator.canShare && matchMedia("(pointer:coarse)").matches && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: name }).catch(() => {});
    return;
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast(`${name} を書き出しました`);
}
function exportCalendarCsv(scope) {
  const days = Object.keys(S.days).filter((k) => { const d = S.days[k] || {}; return scope === "all" ? Object.keys(d).length : d[S.exam]; }).sort();
  if (!days.length) return toast("まだ学習記録がありません。問題を解くと記録されます。");
  const keys = scope === "all" ? [...new Set(days.flatMap((k) => Object.keys(S.days[k]).filter((x) => x !== "_l")))] : [S.exam];
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const head = ["日付", "曜日", "解いた問題（合計）", ...(scope === "all" ? keys.map((k) => `${examInfo(k)?.examShortName || k}（問）`) : []), "読んだレッスン（本）"];
  const rows = days.map((k) => {
    const d = S.days[k], [yy, mm, dd] = k.split("-").map(Number);
    const total = keys.reduce((a, x) => a + (d[x] || 0), 0);
    return [k.replace(/-/g, "/"), "日月火水木金土"[new Date(yy, mm - 1, dd).getDay()], total, ...(scope === "all" ? keys.map((x) => d[x] || 0) : []), scope === "all" ? d._l || 0 : ""];
  });
  const csv = "\ufeff" + [head, ...rows].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
  const label = scope === "all" ? "全資格" : examInfo().examShortName;
  saveFile(new Blob([csv], { type: "text/csv" }), `資格note_学習記録_${label}_${dayKey().replace(/-/g, "")}.csv`);
}
async function exportCalendarImage(y, m, scope, count) {
  const W = 1080, H = 1350, P = 72, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), F = '"Noto Sans JP","Hiragino Sans",system-ui,sans-serif';
  try { await document.fonts.ready; } catch {}
  const C = { bg: "#F7F3EA", card: "#FFFFFF", ink: "#29303A", sub: "#7d7566", line: "#EBE3D4", navy: "#1B2A4A", orange: "#F39220" };
  const rr = (x, yy, w, h, r) => { g.beginPath(); g.roundRect(x, yy, w, h, r); };
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = C.sub; g.font = `600 30px ${F}`; g.fillText(`資格note・${scope === "all" ? "すべての資格" : examInfo().examShortName}`, P, P + 24);
  g.fillStyle = C.navy; g.font = `700 64px "Noto Serif JP",serif`; g.fillText(`${y}年${m + 1}月の学習`, P, P + 112);
  // 月の数字
  const last = new Date(y, m + 1, 0).getDate(); let qs = 0, studied = 0;
  for (let i = 1; i <= last; i++) { const n = count(dayKey(new Date(y, m, i))); qs += n; if (n) studied++; }
  const stats = [[`${studied}日`, "学習した日"], [`${qs}問`, "解いた問題"], [`${streak()}日`, "連続学習（いま）"]];
  const sw = (W - P * 2 - 32) / 3;
  stats.forEach(([v, l], i) => {
    const x = P + i * (sw + 16); g.fillStyle = C.card; rr(x, P + 150, sw, 150, 24); g.fill();
    g.fillStyle = C.navy; g.font = `800 52px ${F}`; g.fillText(v, x + 28, P + 228);
    g.fillStyle = C.sub; g.font = `600 26px ${F}`; g.fillText(l, x + 28, P + 270);
  });
  // カレンダー
  const top = P + 336, cw = (W - P * 2 - 64) / 7, wk = Math.ceil((new Date(y, m, 1).getDay() + new Date(y, m + 1, 0).getDate()) / 7), cardH = Math.min(H - top - P - 70, 110 + 24 + cw * wk);
  g.fillStyle = C.card; rr(P, top, W - P * 2, cardH, 28); g.fill();
  g.textAlign = "center"; g.font = `700 26px ${F}`;
  [..."日月火水木金土"].forEach((w, i) => { g.fillStyle = i === 0 ? "#E0533D" : i === 6 ? "#2D7FF0" : C.sub; g.fillText(w, P + 32 + cw * i + cw / 2, top + 56); });
  const first = new Date(y, m, 1).getDay(), weeks = Math.ceil((first + last) / 7), ch = Math.min(cw, (cardH - 110) / weeks);
  for (let i = 1; i <= last; i++) {
    const pos = first + i - 1, col = pos % 7, row = Math.floor(pos / 7);
    const x = P + 32 + cw * col, yy = top + 84 + ch * row, n = count(dayKey(new Date(y, m, i)));
    const a = n === 0 ? 0 : n < 5 ? 0.25 : n < 15 ? 0.5 : 1;
    g.fillStyle = a ? `rgba(243,146,32,${a})` : "#FBF8F2"; rr(x + 6, yy + 6, cw - 12, ch - 12, 16); g.fill();
    g.fillStyle = a === 1 ? "#2a1a05" : C.ink; g.font = `700 32px ${F}`; g.fillText(String(i), x + cw / 2, yy + ch / 2 + 2);
    if (n) { g.font = `600 20px ${F}`; g.fillStyle = a === 1 ? "#2a1a05" : C.sub; g.fillText(`${n}問`, x + cw / 2, yy + ch / 2 + 32); }
  }
  // 凡例
  g.textAlign = "left"; g.font = `600 24px ${F}`; g.fillStyle = C.sub;
  const ly = H - P - 20; g.fillText("少ない", P, ly);
  [0.25, 0.5, 1].forEach((a, i) => { g.fillStyle = `rgba(243,146,32,${a})`; rr(P + 90 + i * 44, ly - 24, 32, 32, 8); g.fill(); });
  g.fillStyle = C.sub; g.fillText("多い", P + 90 + 3 * 44 + 6, ly);
  g.textAlign = "right"; g.fillText("beqd1106.com/shikakunote", W - P, ly);
  c.toBlob((b) => b && saveFile(b, `資格note_カレンダー_${y}年${m + 1}月.png`), "image/png");
}

/* ---------- 表示（自動・ライト・ダーク） ---------- */
// 選んだ値は localStorage "shikakunote.theme"（index.html の先頭でも読む）。自動はブラウザ・端末の設定に合わせ、途中で変わってもついていく。
const THEME_KEY = "shikakunote.theme";
const darkMQ = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
function themePref() { try { const t = localStorage.getItem(THEME_KEY); return t === "light" || t === "dark" ? t : "system"; } catch { return "system"; } }
function applyTheme() {
  const t = themePref(); const dark = t === "dark" || (t === "system" && !!darkMQ?.matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  document.getElementById("themeColor")?.setAttribute("content", dark ? "#151a22" : "#F7F3EA");
}
darkMQ?.addEventListener?.("change", () => { if (themePref() === "system") applyTheme(); });
applyTheme();

/* ---------- 設定・書き出し ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify({ app: "shikakunote-web", format: 1, exportedAt: new Date().toISOString(), data: S })], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `shikakunote-${dayKey()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast("記録を書き出しました");
}
function viewSettings() {
  topbar("back", "#/home", "設定"); tabbar("record");
  render(`
    <section class="card stack">
      <div class="setting"><span id="themeLbl">表示</span><div class="seg" role="group" aria-labelledby="themeLbl" id="theme">${[["system", "自動"], ["light", "ライト"], ["dark", "ダーク"]].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${themePref() === v}">${l}</button>`).join("")}</div></div>
      <p class="cap" style="margin:0">「自動」はブラウザ・端末の設定（ライト／ダーク）に合わせます。</p>
      <div class="setting"><label for="goal">1日の目標（問）</label><select id="goal" style="font:inherit;padding:6px 10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)">${[5, 10, 15, 20, 30].map((n) => `<option ${S.set.goal === n ? "selected" : ""}>${n}</option>`).join("")}</select></div>
    </section>
    <h2 class="h-sec">ホーム画面に追加</h2>
    <section class="card"><p class="cap" style="margin:0">iPhoneはSafariの共有ボタン→「ホーム画面に追加」、Androidはメニュー→「ホーム画面に追加」で、アプリのように開けます。記録が消えにくくなり、一度開いた資格は電波がなくても使えます。</p></section>
    <h2 class="h-sec">記録の書き出し・読み込み</h2>
    <section class="card stack">
      <p class="cap" style="margin:0">記録はこのブラウザにだけ保存されています。別の端末やブラウザに移すときは、書き出したファイルを読み込んでください（読み込むと今の記録は置きかわります）。</p>
      <button class="btn btn-secondary" id="exp">${I.dl}記録を書き出す</button>
      <label class="btn btn-secondary" style="cursor:pointer">ファイルから読み込む<input type="file" accept="application/json,.json" id="imp" hidden></label>
    </section>
    <h2 class="h-sec">リセット</h2>
    <section class="card stack">
      <button class="btn btn-ghost" id="rs1" style="color:var(--red)">${esc(examInfo()?.examShortName || "")}の記録だけ消す</button>
      <button class="btn btn-ghost" id="rs2" style="color:var(--red)">すべての記録を消す</button>
    </section>
    <p class="foot">資格note Web（試験運用版）。問題・解説はすべてオリジナルです。誤りに気づいたら iPhone版のサポートページからお知らせください。<br><a href="../">資格note サポートページ</a>・<a href="../privacy/">プライバシーポリシー</a></p>`);
  $("#theme").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]"); if (!b) return;
    try { localStorage.setItem(THEME_KEY, b.dataset.v); } catch {}
    applyTheme(); document.querySelectorAll("#theme button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  });
  $("#goal").addEventListener("change", (e) => { S.set.goal = Number(e.target.value); save(); toast("保存しました"); });
  $("#exp").addEventListener("click", exportData);
  $("#imp").addEventListener("change", async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j?.app !== "shikakunote-web" || j?.data?.v !== 1 || typeof j.data.ex !== "object") throw new Error("形式");
      S = Object.assign(blank(), j.data, { set: Object.assign(blank().set, j.data.set) }); save(); toast("記録を読み込みました"); go("#/home");
    } catch { toast("このファイルは読み込めませんでした"); }
  });
  const twoStep = (btn, label, fn) => { let armed = false; btn.addEventListener("click", () => { if (!armed) { armed = true; btn.textContent = `もう一度押すと${label}（元に戻せません）`; setTimeout(() => { armed = false; viewSettings(); }, 4000); return; } fn(); }); };
  twoStep($("#rs1"), "消えます", () => { delete S.ex[S.exam]; Object.values(S.days).forEach((d) => delete d[S.exam]); save(); toast("消しました"); go("#/home"); });
  twoStep($("#rs2"), "すべて消えます", () => { S = blank(); save(); toast("すべて消しました"); go("#/pick"); });
}

/* ---------- 聞き流し（ブラウザの読み上げ） ---------- */
const canSpeak = "speechSynthesis" in window;
async function viewListen() {
  topbar(); tabbar("listen");
  const e = examInfo(); const D = await examData(S.exam); const st = exState();
  const vidx = await voiceIndex(); const voiced = S.set.voice !== false && vidx?.[S.exam]?.length;
  const done = JSON.parse(localStorage.getItem("shikakunote.listen." + S.exam) || "{}");
  const chapters = [];
  chapters.push({ id: "mix3", title: "ミックス 3分", sub: "全分野から5問", ic: "ic-orange" });
  chapters.push({ id: "mix10", title: "ミックス 10分", sub: "全分野から15問", ic: "ic-orange" });
  if (dueIds().length) chapters.push({ id: "review", title: "復習を聞く", sub: `期限の来た問題 ${Math.min(dueIds().length, 10)}問`, ic: "ic-red" });
  const weakN = weakIds().length;
  if (weakN) chapters.push({ id: "weak", title: "間違えた問題", sub: `${Math.min(weakN, 30)}問`, ic: "ic-red" });
  if (st.fav.length) chapters.push({ id: "fav", title: "お気に入り", sub: `${st.fav.length}問`, ic: "ic-orange" });
  const domCh = e.domains.map((d) => { const qs = D.qs.filter((q) => q.domain === d.id && listenable(q)); return { d, n: Math.ceil(qs.length / 5) }; });
  render(`
    <h1 class="h-title" style="margin:4px 0 6px">聞き流し</h1>
    <p class="cap" style="margin:0 0 12px">問題→少し考える間→答え→解説、の順に読み上げます。縦にスワイプで次の問題へ。</p>
    ${voiced ? `<div class="hint" style="border-color:var(--blue);background:var(--blue-soft)">自然な声で流れます（読み上げの設定で切り替えられます）。考える時間で止まることがあるので、画面はつけたままがおすすめです。</div>`
      : `${canSpeak ? "" : `<div class="hint">このブラウザは読み上げに対応していません。Chrome・Safari・Edgeの最新版でお試しください。</div>`}
    <div class="hint" style="border-color:var(--blue);background:var(--blue-soft)">Webでは、画面を消したりほかのアプリに切り替えたりすると読み上げが止まります。画面をつけたままお使いください。</div>`}
    ${TERMS && TERMS[S.exam]?.length ? `<a class="card press chapter" href="#/terms" style="margin-top:12px;border-color:color-mix(in srgb,var(--orange) 45%,var(--line))"><span class="ic ic-orange">${I.head.replace('width="22" height="22"', 'width="20" height="20"')}</span><div style="flex:1"><b style="color:var(--navy)">重要用語を聞く</b><div class="cap">自然な声で${TERMS[S.exam].length}語・画面を消しても続きます</div></div>${I.chev}</a>` : ""}
    <div class="stack" style="margin-top:12px">${chapters.map((c) => `<a class="card press chapter" href="#/play/${c.id}"><span class="ic ${c.ic}">${I.play.replace('width="26" height="26"', 'width="18" height="18"')}</span><div style="flex:1"><b style="color:var(--navy)">${c.title}</b><div class="cap">${c.sub}</div></div>${I.chev}</a>`).join("")}</div>
    <h2 class="h-sec">分野ごと（5問ずつ）</h2>
    <div class="stack">${domCh.map(({ d, n }) => `<details class="card"><summary>${esc(d.title)}<span class="cap">　${n}チャプター</span></summary><div class="stack" style="margin-top:10px">${[...Array(n)].map((_, i) => `<a class="row press" style="text-decoration:none;color:inherit;min-height:44px;border-top:1px solid var(--line);padding-top:8px" href="#/play/d.${d.id}.${i}"><b style="flex:1">チャプター${i + 1}</b>${done[`d.${d.id}.${i}`] ? '<span class="done-mark">聞いた</span>' : ""}${I.chev}</a>`).join("")}</div></details>`).join("")}</div>`);
}
// 耳だけで意味が通る問題か。iOS の ListeningCatalog.isListenable・音声原稿（build_scripts.py）と同じ規則
function listenable(q) {
  const t = q.question;
  const visual = ["図", "表", "下記", "次の画面", "グラフ"].some((w) => ["の", "に", "を"].some((p) => t.includes(w + p)));
  const lines = t.split("\n").filter((l) => l.trim()).length;
  return !visual && lines < 3 && t.length <= 220;
}
let L = null;
async function viewPlay(id) {
  const D = await examData(S.exam); const st = exState();
  await voiceIndex();
  let qs = D.qs.filter(listenable), title = "聞き流し";
  if (id === "mix3") { qs = shuffle(qs).slice(0, 5); title = "ミックス 3分"; }
  else if (id === "mix10") { qs = shuffle(qs).slice(0, 15); title = "ミックス 10分"; }
  else if (id === "review") { qs = dueIds().slice(0, 10).map((x) => D.byId.get(x)).filter(Boolean); title = "復習"; }
  else if (id === "fav") { qs = st.fav.map((x) => D.byId.get(x)).filter(Boolean); title = "お気に入り"; }
  else if (id === "weak") { const w = new Set(weakIds()); qs = qs.filter((q) => w.has(q.id)).slice(0, 30); title = "間違えた問題"; }
  else if (id.startsWith("d.")) { const [, dom, ix] = id.split("."); qs = qs.filter((q) => q.domain === dom).slice(Number(ix) * 5, Number(ix) * 5 + 5); title = `${domainInfo(dom)?.shortTitle || ""} ${Number(ix) + 1}`; }
  if (!qs.length) { go("#/listen"); return toast("聞ける問題がありません"); }
  stopSpeak();
  L = { id, qs, title, i: 0, playing: false, phase: "", token: 0 };
  $("#tabbar").style.display = "none";
  $("#topbar").innerHTML = "";
  render(`<div class="listen-wrap" role="dialog" aria-label="聞き流し ${esc(title)}">
    <div class="listen-top"><button class="icon-btn" id="lx" aria-label="閉じる">${I.x}</button><span class="t">${esc(title)}・<span id="lc">1</span>/${qs.length}</span><button class="icon-btn" id="ls" aria-label="読み上げの設定">${I.gear}</button></div>
    <div class="reel" id="reel">${qs.map((q, i) => `<section class="slide" data-i="${i}">
      <div class="slide-body"><span class="phase" id="ph${i}">問題</span><div class="q">${rich(q.question)}</div>
        <ol>${q.choices.map((c, j) => `<li class="${"c" + i + "-" + j}">${esc(c)}</li>`).join("")}</ol>
        <div class="ex" id="ex${i}" hidden>${esc(q.explanation)}</div></div>
      <div class="rail"><button data-fav="${q.id}" aria-pressed="${st.fav.includes(q.id)}"><span class="ib">${st.fav.includes(q.id) ? I.starF : I.star}</span>お気に入り</button>
        <button data-skip><span class="ib">${I.next.replace('width="24" height="24"', 'width="20" height="20"')}</span>答えへ</button></div>
    </section>`).join("")}</div>
    <div class="listen-bottom"><div class="lprog"><i id="lp" style="width:0%"></i></div>
      <div class="listen-ctl"><button class="icon-btn" id="lprev" aria-label="前の問題">${I.prev}</button><button class="icon-btn play" id="lplay" aria-label="再生">${I.play}</button><button class="icon-btn" id="lnext" aria-label="次の問題">${I.next}</button></div>
      <p class="swipe-hint">上にスワイプでも次の問題へ</p></div>
  </div>`);
  const reel = $("#reel");
  let scrollT;
  reel.addEventListener("scroll", () => { clearTimeout(scrollT); scrollT = setTimeout(() => { const i = Math.round(reel.scrollTop / reel.clientHeight); if (i !== L.i) { L.i = i; $("#lc").textContent = i + 1; progress(); if (L.playing) speakCurrent(); } }, 120); });
  $("#lx").addEventListener("click", () => { stopSpeak(); go("#/listen"); });
  $("#lplay").addEventListener("click", () => { L.playing ? pauseL() : (L.playing = true, speakCurrent()); playBtn(); });
  $("#lnext").addEventListener("click", () => toSlide(L.i + 1));
  $("#lprev").addEventListener("click", () => toSlide(L.i - 1));
  $("#ls").addEventListener("click", listenSheet);
  reel.querySelectorAll("[data-fav]").forEach((b) => b.addEventListener("click", () => { const id = b.dataset.fav; st.fav = st.fav.includes(id) ? st.fav.filter((x) => x !== id) : [...st.fav, id]; save(); const on = st.fav.includes(id); b.setAttribute("aria-pressed", on); b.querySelector(".ib").innerHTML = on ? I.starF : I.star; vibrate(); }));
  reel.querySelectorAll("[data-skip]").forEach((b) => b.addEventListener("click", () => { L.playing = true; playBtn(); speakCurrent(true); }));
  if ("mediaSession" in navigator) { try { navigator.mediaSession.metadata = new MediaMetadata({ title, artist: "資格note " + examInfo().examShortName }); navigator.mediaSession.setActionHandler("nexttrack", () => toSlide(L.i + 1)); navigator.mediaSession.setActionHandler("previoustrack", () => toSlide(L.i - 1)); } catch {} }
  progress();
}
function playBtn() { const b = $("#lplay"); if (b) { b.innerHTML = L.playing ? I.pause : I.play; b.setAttribute("aria-label", L.playing ? "一時停止" : "再生"); } }
function progress() { const p = $("#lp"); if (p) p.style.width = `${((L.i + 1) / L.qs.length) * 100}%`; }
function toSlide(i) { if (!L) return; if (i < 0 || i >= L.qs.length) { if (i >= L.qs.length) chapterDone(); return; } $("#reel").scrollTo({ top: i * $("#reel").clientHeight, behavior: "smooth" }); }
function stopSpeak() { if (L) L.token++; try { speechSynthesis.cancel(); } catch {} try { if (VA) { VA.pause(); VA.removeAttribute("src"); } } catch {} }

/* 自然な声の音声（Gemini TTS で作った問題ごとの mp3）。無い問題・読み込めないときは端末の読み上げに戻す */
const VOICE_BASE = "https://shikakunote-audio.beqd1106.workers.dev/";
let VIDX = null, VA = null;
async function voiceIndex() {
  if (VIDX) return VIDX;
  // 読み込めなかったときは覚えず、次に画面を開いたときにもう一度取りにいく
  try { const r = await fetch(VOICE_BASE + "index.json", { cache: "no-cache" }); if (r.ok) VIDX = await r.json(); } catch {}
  return VIDX || {};
}
function hasVoice(qid) { return S.set.voice !== false && !!VIDX?.[S.exam]?.includes?.(qid); }
// 1本を最後まで流す。戻り値：true＝流し終えた／false＝止められた／"error"＝流せなかった（呼び出し側が読み上げに切り替える）
function playClip(url, token) {
  return new Promise((res) => {
    if (!L || token !== L.token) return res(false);
    VA ||= new Audio();
    VA.preload = "auto"; VA.src = url; VA.playbackRate = S.set.rate || 1; VA.preservesPitch = true;
    let doneF = false;
    const fin = (r) => { if (doneF) return; doneF = true; VA.onended = VA.onerror = null; res(token === L?.token ? r : false); };
    VA.onended = () => fin(true); VA.onerror = () => fin("error");
    VA.play().catch((e) => fin(e?.name === "AbortError" ? false : "error"));
  });
}
function pauseL() { L.playing = false; stopSpeak(); }
function jaVoice() {
  // 自然に聞こえる声を優先（端末の高品質音声 → Google/Microsoftのニューラル音声 → 既定）
  const vs = speechSynthesis.getVoices().filter((v) => v.lang?.replace("_", "-").startsWith("ja"));
  const rank = (v) => /Premium|Enhanced|拡張|プレミアム/i.test(v.name) ? 0 : /Nanami|Keita|Natural|Online/i.test(v.name) ? 1 : /Google/i.test(v.name) ? 2 : /Kyoko|Otoya|O-ren/i.test(v.name) ? 3 : 4;
  return vs.sort((a, b) => rank(a) - rank(b))[0];
}
function say(text, token) {
  return new Promise((res) => {
    if (!L || token !== L.token) return res(false);
    const u = new SpeechSynthesisUtterance(text); u.lang = "ja-JP"; u.rate = S.set.rate; const v = jaVoice(); if (v) u.voice = v;
    let doneF = false; const fin = () => { if (!doneF) { doneF = true; clearTimeout(t); res(token === L?.token); } };
    u.onend = fin; u.onerror = fin;
    const t = setTimeout(fin, 4000 + text.length * 260 / S.set.rate); // onendが来ない端末向けの保険
    speechSynthesis.speak(u);
  });
}
const wait = (ms, token) => new Promise((r) => setTimeout(() => r(token === L?.token), ms));
const ORD = ["1つ目", "2つ目", "3つ目", "4つ目", "5つ目"];
// 読み上げ用に整える：記号や括弧の読み方を自然に
function spoken(s) {
  return String(s).replace(/[「」『』]/g, "").replace(/（/g, "、").replace(/）/g, "、").replace(/\s+/g, " ").replace(/、+/g, "、").replace(/、。/g, "。");
}
// 考える時間に入る合図音（iOS版と同じ2音のやわらかいチャイム）
let AC = null;
function chime() {
  try {
    AC ||= new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === "suspended") AC.resume();
    const t0 = AC.currentTime + 0.02;
    [[880, 0, 0.8], [1318.5, 0.09, 0.7]].forEach(([f, d, g]) => {
      const o = AC.createOscillator(), v = AC.createGain();
      o.type = "sine"; o.frequency.value = f;
      v.gain.setValueAtTime(0.0001, t0 + d);
      v.gain.exponentialRampToValueAtTime(0.12 * g, t0 + d + 0.01);
      v.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.45);
      o.connect(v).connect(AC.destination); o.start(t0 + d); o.stop(t0 + d + 0.5);
    });
  } catch {}
}
// 最後に間違えた／自信なしにした問題（復習の期限がまだ先のものも含む）
function weakIds() { return Object.keys(exState().r).filter((id) => mastery(id) === "weak"); }
// 身につき具合：weak＝最後に間違えた／自信なし、solid＝最後に自力で正解、new＝まだ解いていない（iOS版と同じ考え方）
function mastery(qid) {
  const r = exState().r[qid]; if (!r) return "new";
  return !r[0] || r[5] ? "weak" : "solid";
}
// 答えの前に考える間（秒）。苦手は長め・身についた問題は短め。0（聞くだけ）は変えない
function thinkPause(base, m) {
  if (!(base > 0)) return 0;
  if (m === "weak") return Math.min(base * 1.5, base + 3);
  if (m === "solid") return Math.max(1, base * 0.5);
  return base;
}
async function speakCurrent(skipToAnswer = false) {
  stopSpeak(); const token = L.token; const i = L.i; const q = L.qs[i];
  const ph = (t) => { const el = $("#ph" + i); if (el) el.textContent = t; };
  // 自然な声の音声があれば、それで流す（問題＋選択肢 → 考える間 → 正解＋解説）
  if (hasVoice(q.id)) {
    const base = `${VOICE_BASE}${S.exam}/${encodeURIComponent(q.id)}`;
    let fallback = false;
    if (!skipToAnswer) {
      ph("問題");
      const r = await playClip(base + "_q.mp3", token);
      if (r === "error") fallback = true; else if (!r) return;
      if (!fallback) {
        const tp = thinkPause(S.set.pause, mastery(q.id));
        if (tp > 0) { ph("考える時間"); if (tp >= 1 && S.set.chime !== false) chime(); if (!(await wait(tp * 1000, token))) return; }
      }
    }
    if (!fallback) {
      ph("答え");
      q.correctAnswers.forEach((j) => $(`.c${i}-${j}`)?.classList.add("ans"));
      $("#ex" + i).hidden = false;
      const r = await playClip(base + "_a.mp3", token);
      if (r === true) {
        if (!(await wait(1100, token))) return;
        if (S.set.autoNext) { if (i + 1 < L.qs.length) toSlide(i + 1); else chapterDone(); }
        else { L.playing = false; playBtn(); }
        return;
      }
      if (!r) return;
      skipToAnswer = true; // 答えの音声だけ読めなかったときは、答えから読み上げで続ける
    }
  }
  if (!skipToAnswer) {
    ph("問題");
    if (!(await say(`${i === 0 ? "では、" : ""}第${i + 1}問。${spoken(q.question)}`, token))) return;
    if (!(await wait(450, token))) return;
    for (let j = 0; j < q.choices.length; j++) {
      if (!(await say(`${ORD[j] || j + 1 + "つ目"}、${spoken(q.choices[j])}`, token))) return;
      if (!(await wait(250, token))) return;
    }
    const tp = thinkPause(S.set.pause, mastery(q.id));
    if (tp > 0) { ph("考える時間"); if (tp >= 1 && S.set.chime !== false) chime(); if (!(await wait(tp * 1000, token))) return; }
  }
  ph("答え");
  q.correctAnswers.forEach((j) => $(`.c${i}-${j}`)?.classList.add("ans"));
  const ans = q.correctAnswers.map((j) => `${j + 1}番の、${spoken(q.choices[j])}`).join("と、");
  if (!(await say(`正解は、${ans}、です。`, token))) return;
  if (S.set.readEx) { ph("解説"); $("#ex" + i).hidden = false; if (!(await wait(350, token))) return; if (!(await say(spoken(q.explanation), token))) return; }
  // 聞き流しは回答記録とは分ける（演習の正答率・復習には入れない）
  if (!(await wait(1100, token))) return;
  if (S.set.autoNext) { if (i + 1 < L.qs.length) toSlide(i + 1); else chapterDone(); }
  else { L.playing = false; playBtn(); }
}
function chapterDone() {
  stopSpeak(); if (!L) return; L.playing = false; playBtn();
  const k = "shikakunote.listen." + S.exam; let m = {}; try { m = JSON.parse(localStorage.getItem(k) || "{}"); m[L.id] = 1; localStorage.setItem(k, JSON.stringify(m)); } catch {}
  const wrap = $(".listen-wrap"); if (!wrap) return;
  const sheet = document.createElement("div"); sheet.className = "listen-sheet"; sheet.setAttribute("role", "dialog");
  sheet.innerHTML = `<b style="font-size:18px">このチャプターを聞き終えました</b><p style="opacity:.75;margin:6px 0 14px;font-size:14px">${L.qs.length}問を聞きました。耳で覚えたら、5問解いて確かめましょう。</p>
    <div style="display:grid;gap:8px"><a class="btn btn-cta btn-block" href="#/quiz/ids/${L.qs.slice(0, 5).map((q) => q.id).join(",")}">今の問題を5問で解く</a><a class="btn btn-block" style="background:rgba(255,255,255,.1);color:#fff" href="#/listen">ほかのチャプターへ</a></div>`;
  wrap.appendChild(sheet);
}
function listenSheet() {
  const wrap = $(".listen-wrap"); $(".listen-sheet")?.remove();
  const s = document.createElement("div"); s.className = "listen-sheet";
  s.innerHTML = `<div class="row" style="justify-content:space-between"><b>読み上げの設定</b><button class="icon-btn" id="sx" aria-label="閉じる">${I.x}</button></div>
    <div class="setting"><label for="rate">速さ</label><select id="rate">${[0.9, 1, 1.05, 1.2, 1.4, 1.6].map((r) => `<option value="${r}" ${S.set.rate === r ? "selected" : ""}>${r}倍</option>`).join("")}</select></div>
    <div class="setting"><label for="pause">考える時間</label><select id="pause">${[0, 2, 3, 5, 8].map((r) => `<option value="${r}" ${S.set.pause === r ? "selected" : ""}>${r}秒</option>`).join("")}</select></div>
    <p class="cap" style="margin:-4px 0 8px">間違えたことのある問題は長め、正解した問題は短めに自動で調整します。</p>
    <div class="setting"><label for="chm">考える時間の合図音</label><input type="checkbox" class="switch" id="chm" ${S.set.chime !== false ? "checked" : ""}></div>
    <div class="setting"><label for="vce">自然な声で聞く</label><input type="checkbox" class="switch" id="vce" ${S.set.voice !== false ? "checked" : ""}></div>
    <p class="cap" style="margin:-4px 0 8px">オフにすると端末の読み上げになります。自然な声は解説も含めて流れます。</p>
    <div class="setting"><label for="rex">解説も読む（端末の読み上げのとき）</label><input type="checkbox" class="switch" id="rex" ${S.set.readEx ? "checked" : ""}></div>
    <div class="setting"><label for="auto">次の問題へ自動で進む</label><input type="checkbox" class="switch" id="auto" ${S.set.autoNext ? "checked" : ""}></div>`;
  wrap.appendChild(s);
  $("#sx").addEventListener("click", () => s.remove());
  $("#rate").addEventListener("change", (e) => { S.set.rate = Number(e.target.value); save(); });
  $("#pause").addEventListener("change", (e) => { S.set.pause = Number(e.target.value); save(); });
  $("#chm").addEventListener("change", (e) => { S.set.chime = e.target.checked; save(); });
  $("#vce").addEventListener("change", (e) => { S.set.voice = e.target.checked; save(); if (L?.playing) speakCurrent(); });
  $("#rex").addEventListener("change", (e) => { S.set.readEx = e.target.checked; save(); });
  $("#auto").addEventListener("change", (e) => { S.set.autoNext = e.target.checked; save(); });
}

/* ---------- 重要用語を聞く（Geminiで作った音声・audio要素で再生） ---------- */
let TERMS = null;
async function loadTerms() { if (TERMS) return TERMS; try { const r = await fetch(`audio/terms/index.json?v=${DATA_V}`); TERMS = r.ok ? await r.json() : {}; } catch { TERMS = {}; } return TERMS; }
let T = null;
async function viewTerms() {
  await loadTerms(); const list = TERMS[S.exam] || [];
  topbar("back", "#/listen", "重要用語を聞く"); tabbar("listen");
  if (!list.length) return render(`<div class="empty">${I.inbox}<p>この資格の音声はまだありません。</p></div>`);
  if (T?.audio) { T.audio.pause(); }
  const audio = new Audio(); audio.preload = "auto";
  T = { list, i: 0, audio, playing: false };
  render(`
    <p class="cap" style="margin:0 0 12px">試験直前に見直したい用語を、自然な声で1語ずつ読み上げます。続けて流れるので、移動中にもどうぞ。</p>
    <section class="card" style="position:sticky;top:64px;z-index:4">
      <div class="cap" id="tc">1 / ${list.length}</div>
      <b id="tt" style="display:block;font-size:19px;color:var(--navy);margin:2px 0 8px">${esc(list[0].term)}</b>
      <div class="progress"><i id="tp" style="width:0%"></i></div>
      <div class="row" style="justify-content:center;gap:20px;margin-top:12px">
        <button class="icon-btn" style="background:var(--card2);color:var(--navy)" id="tprev" aria-label="前の用語">${I.prev}</button>
        <button class="icon-btn" style="width:60px;height:60px;background:var(--navy);color:#fff" id="tplay" aria-label="再生">${I.play}</button>
        <button class="icon-btn" style="background:var(--card2);color:var(--navy)" id="tnext" aria-label="次の用語">${I.next}</button>
      </div>
    </section>
    <div class="stack" style="margin-top:12px">${list.map((t, i) => `<button class="card press" data-t="${i}" style="text-align:left;width:100%"><b style="color:var(--navy)">${esc(t.term)}</b><p class="cap" style="margin:4px 0 0;line-height:1.7">${esc(t.text)}</p></button>`).join("")}</div>
    <p class="foot">音声はGoogleのGemini（音声合成）で作成しています。</p>`);
  const set = (i, autoplay) => {
    T.i = Math.max(0, Math.min(list.length - 1, i));
    const t = list[T.i]; audio.src = `audio/terms/${t.file}?v=${DATA_V}`;
    $("#tc").textContent = `${T.i + 1} / ${list.length}`; $("#tt").textContent = t.term;
    $("#main").querySelectorAll("[data-t]").forEach((b) => b.style.borderColor = Number(b.dataset.t) === T.i ? "var(--orange)" : "");
    if ("mediaSession" in navigator) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.term, artist: "資格note " + examInfo().examShortName, album: "重要用語", artwork: [{ src: "icon.png", sizes: "192x192", type: "image/png" }] }); } catch {} }
    if (autoplay) audio.play().catch(() => {});
  };
  const btn = () => { const b = $("#tplay"); if (b) { b.innerHTML = T.playing ? I.pause : I.play; b.setAttribute("aria-label", T.playing ? "一時停止" : "再生"); } };
  audio.addEventListener("play", () => { T.playing = true; btn(); });
  audio.addEventListener("pause", () => { T.playing = false; btn(); });
  audio.addEventListener("timeupdate", () => { const p = $("#tp"); if (p && audio.duration) p.style.width = `${(audio.currentTime / audio.duration) * 100}%`; });
  audio.addEventListener("ended", () => { if (T.i + 1 < list.length) setTimeout(() => set(T.i + 1, true), 700); else { T.playing = false; btn(); toast("最後まで聞きました"); } });
  audio.addEventListener("error", () => toast("音声を読み込めませんでした"));
  $("#tplay").addEventListener("click", () => { if (audio.paused) { if (!audio.src) set(T.i, false); audio.play().catch(() => toast("再生できませんでした")); } else audio.pause(); });
  $("#tnext").addEventListener("click", () => set(T.i + 1, !audio.paused || T.playing));
  $("#tprev").addEventListener("click", () => set(T.i - 1, !audio.paused || T.playing));
  $("#main").querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => set(Number(b.dataset.t), true)));
  if ("mediaSession" in navigator) { try { navigator.mediaSession.setActionHandler("play", () => audio.play()); navigator.mediaSession.setActionHandler("pause", () => audio.pause()); navigator.mediaSession.setActionHandler("nexttrack", () => set(T.i + 1, true)); navigator.mediaSession.setActionHandler("previoustrack", () => set(T.i - 1, true)); } catch {} }
  set(0, false);
}

/* ---------- ルーター ---------- */
/* ---------- カードで学ぶ（短いカード＋はさまれた1問。1区切り約3分） ---------- */
// データ: data/<exam>_cards.json = { lessonId: { units:[{title, goal, cards:[{t:"point",head,body,ex}|{t:"quiz",q}]}] } }
// 進み具合: exState().cards[lessonId] = 終えた区切りの数
let C = null;
const LMODES = [
  { m: "card", name: "サクッと", sub: "1枚ずつ" },
  { m: "scroll", name: "ふつう", sub: "まとめて読む" },
  { m: "long", name: "じっくり", sub: "長文" },
];
const lmode = () => (LMODES.some((x) => x.m === S.set.lmode) ? S.set.lmode : "card");
function modeSwitchHTML(l) {
  const cur = lmode();
  return `<div class="lm" role="radiogroup" aria-label="読み方">${LMODES.map((x) => `<button class="lm-opt${x.m === cur ? " on" : ""}" role="radio" aria-checked="${x.m === cur}" data-m="${x.m}"><b>${x.name}</b><small>${x.sub}</small></button>`).join("")}</div>`;
}
const unitMinutes = (u) => Math.max(1, Math.round(u.cards.reduce((m, k) => m + (k.t === "quiz" ? 20 : ((k.body || "").length + (k.ex || "").length) / 6.5 + 4), 0) / 60));
const cardsDone = (lid) => (exState().cards ||= {})[lid] || 0;

function cardUnitsHTML(l, cd) {
  const done = cardsDone(l.id); const n = cd.units.length; const nextU = Math.min(done, n - 1);
  const all = done >= n;
  return `<section class="cu" aria-label="カードで学ぶ">
    <div class="cu-head"><b>${lmode() === "scroll" ? "区切りごとに読む" : "カードで学ぶ"}</b><span class="cap">${n}区切り・全部で約${cd.units.reduce((m, u) => m + unitMinutes(u), 0)}分</span></div>
    <div class="cu-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${Math.min(done, n)}">${cd.units.map((_, i) => `<i class="${i < done ? "on" : ""}"></i>`).join("")}</div>
    <a class="btn btn-cta btn-block cu-go" href="#/cards/${l.id}/${all ? 0 : nextU}">${all ? "もう一度はじめから復習する" : done ? `続きから：${esc(cd.units[nextU].title)}` : `はじめる（約${unitMinutes(cd.units[0])}分）`}</a>
    <ol class="cu-list">${cd.units.map((u, i) => `<li><a class="cu-row press${i < done ? " done" : i === nextU && !all ? " now" : ""}" href="#/cards/${l.id}/${i}">
      <span class="cu-num">${i < done ? I.check : i + 1}</span>
      <span class="cu-txt"><b>${esc(u.title)}</b><small>${esc(u.goal || "")}</small></span>
      <span class="cu-min">約${unitMinutes(u)}分</span>${I.chev}</a></li>`).join("")}</ol>
  </section>`;
}

async function viewCards(lid, ui) {
  const D = await examData(S.exam); const l = D.lessons.find((x) => x.id === lid); const cd = D.cards?.[lid];
  topbar("back", `#/lesson/${lid}`, "カード"); tabbar("lessons");
  if (!l || !cd || !cd.units[ui]) return render(`<div class="empty"><p>カードが見つかりません。</p><a class="btn btn-secondary" href="#/lesson/${lid}">レッスンへ</a></div>`);
  const unit = cd.units[ui];
  C = { D, l, cd, ui, unit, i: 0, ans: null, ok: 0, okPeek: 0, peek: new Set(), nq: unit.cards.filter((k) => k.t === "quiz" && D.byId.has(k.q)).length };
  unit.cards = unit.cards.filter((k) => k.t !== "quiz" || D.byId.has(k.q));
  if (lmode() === "scroll") { C.sa = {}; return drawUnitScroll(); }
  drawCard();
}

function drawCard(dir = 0) {
  if (!C) return;
  const { unit, i, l, cd, ui } = C;
  if (i >= unit.cards.length) return cardDone();
  const k = unit.cards[i];
  const segs = unit.cards.map((x, j) => `<i class="${j < i ? "on" : j === i ? "cur" : ""}${x.t === "quiz" ? " q" : ""}"></i>`).join("");
  let inner;
  if (k.t === "quiz") {
    const q = C.D.byId.get(k.q); const a = C.ans;
    const multi = q.correctAnswers.length > 1;
    inner = `<div class="cd-face cd-quiz">
      <span class="cd-kicker">${I.bolt}<span>1問チェック</span></span>
      <div class="cd-q">${rich(q.question)}</div>
      ${multi ? `<p class="cap">正しいものを${q.correctAnswers.length}つ選んでください。</p>` : ""}
      <div class="cd-choices">${q.choices.map((c, j) => {
        const st = !a ? "" : q.correctAnswers.includes(j) ? " ok" : a.sel.has(j) ? " ng" : " dim";
        return `<button class="choice${st}" data-j="${j}" ${a ? "disabled" : ""} aria-pressed="${a ? a.sel.has(j) : C.sel?.has(j) ? "true" : "false"}"><span class="mk">${j + 1}</span><span>${esc(c)}</span></button>`;
      }).join("")}</div>
      ${a ? `<div class="cd-fb ${fbClass(a, C.peek.has(C.i))}" role="status"><b>${fbHead(a, C.peek.has(C.i))}</b><p>${esc(firstSentence(q.explanation))}</p>${!a.ok ? [...a.sel].filter((j) => !q.correctAnswers.includes(j)).map((j) => wrongReason(q, j)).filter(Boolean).slice(0, 1).map((r) => `<p class="cd-why"><b>${[...a.sel].find((j) => !q.correctAnswers.includes(j)) + 1}を選んだとき</b>${esc(r.length > 120 ? r.slice(0, 118) + "…" : r)}</p>`).join("") : ""}</div>` : ""}
    </div>`;
  } else {
    inner = `<div class="cd-face">
      <span class="cd-kicker">${esc(unit.title)}</span>
      <h2 class="cd-head">${esc(k.head)}</h2>
      ${cardTextHTML(k, lessonAidData(l, C.D), "cd")}
    </div>`;
  }
  const isQuiz = k.t === "quiz"; const multi = isQuiz && C.D.byId.get(k.q).correctAnswers.length > 1;
  const canNext = !isQuiz || C.ans;
  const nextLabel = isQuiz && !C.ans ? (multi ? "答え合わせ" : "選ぶと答え合わせ") : i === unit.cards.length - 1 ? "この区切りを終える" : "次へ";
  render(`<div class="cd" data-dir="${dir}">
    <div class="cd-top"><div class="cd-row"><span class="cap">区切り ${ui + 1}/${cd.units.length}・${esc(l.title)}</span>${bookBtn()}</div><div class="cd-segs" aria-label="${i + 1}/${unit.cards.length}枚目">${segs}</div>${aidBarHTML(lessonAidData(l, C.D), true)}</div>
    <div class="cd-stage" id="cdStage">${inner}</div>
    <div class="cd-act">
      <button class="btn btn-ghost cd-prev" id="cdPrev" ${i === 0 ? "disabled" : ""} aria-label="前のカード">${I.back}</button>
      <button class="btn ${canNext ? "btn-cta" : "btn-secondary"} btn-block" id="cdNext" ${!canNext && !(multi && C.sel?.size) ? "disabled" : ""}>${nextLabel}</button>
    </div>
  </div>`);
  bindAid($(".cd"), l, C.D, () => drawCard());
  $("#cdPrev").addEventListener("click", cardPrev);
  $("#cdBook").addEventListener("click", (e) => { if (isQuiz && !C.ans) peekMark([C.i]); openLessonSheet(l, null, e.currentTarget, { back: "カードに戻る", near: k.t === "quiz" ? C.D.byId.get(k.q).question + (C.ans ? C.D.byId.get(k.q).explanation : "") : k.head + k.body }); });
  $("#cdNext").addEventListener("click", () => (isQuiz && !C.ans ? cardSubmit() : cardNext()));
  document.querySelectorAll(".cd-choices .choice").forEach((b) => b.addEventListener("click", () => cardAnswer(Number(b.dataset.j))));
  // 左右スワイプ（問題は選択肢を押すので、スワイプは本文カードと答え合わせ後だけ）
  const st = $("#cdStage"); let x0 = null, y0 = null;
  st.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  st.addEventListener("touchend", (e) => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    if (dx < 0) cardNext(); else cardPrev();
  });
  if (!isQuiz) st.addEventListener("click", (e) => { if (!e.target.closest("button,a,mark.kw,.tm")) cardNext(); });
}
/* ふつうモード：区切りのカードを縦に並べて読む。問題はその場で答える。 */
function quizBlockHTML(q, idx, a, sel) {
  const multi = q.correctAnswers.length > 1;
  return `<div class="cd-face cd-quiz us-q" id="usq-${idx}">
    <span class="cd-kicker">${I.bolt}<span>1問チェック</span></span>
    <div class="cd-q">${rich(q.question)}</div>
    ${multi ? `<p class="cap">正しいものを${q.correctAnswers.length}つ選んでください。</p>` : ""}
    <div class="cd-choices">${q.choices.map((c, j) => {
      const st = !a ? "" : q.correctAnswers.includes(j) ? " ok" : a.sel.has(j) ? " ng" : " dim";
      return `<button class="choice${st}" data-i="${idx}" data-j="${j}" ${a ? "disabled" : ""} aria-pressed="${a ? a.sel.has(j) : sel?.has(j) ? "true" : "false"}"><span class="mk">${j + 1}</span><span>${esc(c)}</span></button>`;
    }).join("")}</div>
    ${!a && multi ? `<button class="btn btn-primary btn-block us-submit" data-i="${idx}" ${sel?.size ? "" : "disabled"}>答え合わせ</button>` : ""}
    ${a ? `<div class="cd-fb ${fbClass(a, C.peek.has(idx))}" role="status"><b>${fbHead(a, C.peek.has(idx))}</b><p>${esc(firstSentence(q.explanation))}</p></div>` : ""}
  </div>`;
}
function drawUnitScroll(focus) {
  const { unit, l, cd, ui, D } = C;
  const A = lessonAidData(l, D);
  const html = unit.cards.map((k, idx) => {
    if (k.t === "quiz") { const s = C.sa[idx]; return quizBlockHTML(D.byId.get(k.q), idx, s?.ans, s?.sel); }
    return `<div class="us-pt"><h2 class="us-head">${esc(k.head)}</h2>${cardTextHTML(k, A, "us")}</div>`;
  }).join("");
  const nq = unit.cards.filter((k) => k.t === "quiz").length;
  const answered = Object.values(C.sa).filter((x) => x.ans).length;
  const y = window.scrollY;
  render(`<div class="us">
    <div class="cd-row"><span class="cap">区切り ${ui + 1}/${cd.units.length}・${esc(l.title)}</span>${bookBtn()}</div>
    <h1 class="h-title us-title">${esc(unit.title)}</h1>
    ${unit.goal ? `<p class="us-goal">${esc(unit.goal)}</p>` : ""}
    ${aidBarHTML(A, true)}
    <div class="us-list">${html}</div>
    <div class="cd-act us-act"><span class="us-count">${answered}/${nq}問</span><button class="btn ${answered >= nq ? "btn-cta" : "btn-secondary"} btn-block" id="usDone">${answered >= nq ? "この区切りを終える" : "問題に答えて終える"}</button></div>
  </div>`);
  if (focus != null) window.scrollTo(0, y);
  bindAid($(".us"), l, D, () => drawUnitScroll(true));
  $("#cdBook").addEventListener("click", (e) => { peekMark(unit.cards.map((k, idx) => (k.t === "quiz" && !C.sa[idx]?.ans ? idx : -1)).filter((x) => x >= 0)); openLessonSheet(l, null, e.currentTarget, { back: "カードに戻る", near: unit.title + " " + unit.cards.filter((k) => k.t === "point").map((k) => k.head + k.body).join(" ") }); });
  document.querySelectorAll(".us-q .choice").forEach((b) => b.addEventListener("click", () => usAnswer(Number(b.dataset.i), Number(b.dataset.j))));
  document.querySelectorAll(".us-submit").forEach((b) => b.addEventListener("click", () => usSubmit(Number(b.dataset.i))));
  $("#usDone").addEventListener("click", () => {
    const left = unit.cards.findIndex((k, idx) => k.t === "quiz" && !C.sa[idx]?.ans);
    if (left >= 0) { $(`#usq-${left}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); toast("まだ答えていない問題があります"); return; }
    C.i = unit.cards.length; cardDone();
  });
}
function usAnswer(idx, j) {
  const s = (C.sa[idx] ||= {}); if (s.ans) return;
  const q = C.D.byId.get(C.unit.cards[idx].q);
  if (q.correctAnswers.length > 1) { s.sel ||= new Set(); s.sel.has(j) ? s.sel.delete(j) : s.sel.add(j); vibrate(); return drawUnitScroll(idx); }
  s.sel = new Set([j]); usSubmit(idx);
}
function usSubmit(idx) {
  const s = C.sa[idx]; const q = C.D.byId.get(C.unit.cards[idx].q); if (!s?.sel?.size) return;
  const ok = q.correctAnswers.length === s.sel.size && q.correctAnswers.every((x) => s.sel.has(x));
  const peeked = C.peek.has(idx);
  s.ans = { sel: s.sel, ok }; if (ok) peeked ? C.okPeek++ : C.ok++;
  recordAnswer(q, ok, peeked); vibrate(); drawUnitScroll(idx);
}
function peekMark(idxs) {
  const fresh = idxs.filter((i) => !C.peek.has(i)); if (!fresh.length) return;
  fresh.forEach((i) => C.peek.add(i)); toast("教材を見て答えた問題は、復習に残します");
}
const fbHead = (a, peeked) => (a.ok ? (peeked ? `${I.book}<span>教材を見て正解</span>` : `${I.check}<span>正解</span>`) : `${I.x}<span>おしい</span>`);
const fbClass = (a, peeked) => (a.ok ? (peeked ? "peek" : "good") : "bad");
const bookBtn = () => `<button class="cd-book" id="cdBook" aria-label="教材（長文）を開く">${I.book}<span>教材</span></button>`;
const firstSentence = (t) => { const s = String(t || "").split(/(?<=。)/)[0]; return s.length > 120 ? s.slice(0, 118) + "…" : s; };

function cardAnswer(j) {
  if (!C || C.ans) return;
  const k = C.unit.cards[C.i]; if (k?.t !== "quiz") return;
  const q = C.D.byId.get(k.q); if (j >= q.choices.length) return;
  if (q.correctAnswers.length > 1) { C.sel ||= new Set(); C.sel.has(j) ? C.sel.delete(j) : C.sel.add(j); vibrate(); return drawCard(); }
  C.sel = new Set([j]); cardSubmit();
}
function cardSubmit() {
  const k = C.unit.cards[C.i]; const q = C.D.byId.get(k.q); const sel = C.sel || new Set();
  if (!sel.size) return;
  const ok = q.correctAnswers.length === sel.size && q.correctAnswers.every((x) => sel.has(x));
  const peeked = C.peek.has(C.i);
  C.ans = { sel, ok }; if (ok) peeked ? C.okPeek++ : C.ok++;
  recordAnswer(q, ok, peeked); vibrate(); drawCard();
  $(".cd-fb")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
}
function cardNext() {
  if (!C) return; const k = C.unit.cards[C.i];
  if (k?.t === "quiz" && !C.ans) return;
  C.i++; C.ans = null; C.sel = null; drawCard(1);
}
function cardPrev() { if (!C || C.i === 0) return; C.i--; C.ans = null; C.sel = null; drawCard(-1); }

function cardDone() {
  const { l, cd, ui, ok, okPeek, nq } = C; const st = exState(); st.cards ||= {};
  if ((st.cards[l.id] || 0) < ui + 1) st.cards[l.id] = ui + 1;
  const d = (S.days[dayKey()] ||= {}); d._c = (d._c || 0) + 1;
  const last = ui + 1 >= cd.units.length;
  if (last && !st.lessons.includes(l.id)) { st.lessons.push(l.id); d._l = (d._l || 0) + 1; }
  save();
  const D = C.D; C = null;
  const nl = D.lessons[D.lessons.indexOf(l) + 1];
  const qn = (l.quizIds || []).filter((x) => D.byId.has(x)).length;
  const nu = cd.units[ui + 1];
  render(`<div class="cd-done">
    <div class="cd-done-ic">${I.checkBig}</div>
    <h1 class="h-title">${last ? "レッスンのカードを全部めくりました" : "区切りクリア"}</h1>
    <p class="cap">区切り ${ui + 1}/${cd.units.length}「${esc(cd.units[ui].title)}」</p>
    ${nq ? `<div class="cd-score"><span><b>${ok}</b>自力で正解</span>${okPeek ? `<span class="pk"><b>${okPeek}</b>教材を見て正解</span>` : ""}<span class="ng"><b>${nq - ok - okPeek}</b>まちがい</span></div>${okPeek || nq - ok - okPeek ? `<p class="cap">教材を見た問題とまちがえた問題は、復習に残しました。</p>` : ""}` : ""}
    <div class="cu-bar big">${cd.units.map((_, i) => `<i class="${i <= ui ? "on" : ""}"></i>`).join("")}</div>
    <div class="stack" style="margin-top:24px">
      ${nu ? `<a class="btn btn-cta btn-block" href="#/cards/${l.id}/${ui + 1}">次の区切りへ：${esc(nu.title)}（約${unitMinutes(nu)}分）</a>`
        : qn ? `<a class="btn btn-cta btn-block" href="#/quiz/lesson/${l.id}">仕上げに${Math.min(qn, SET_SIZE)}問で確かめる</a>` : ""}
      ${!nu && nl ? `<a class="btn btn-secondary btn-block" href="#/lesson/${nl.id}">次のレッスン：${esc(nl.title)}</a>` : ""}
      <a class="btn btn-ghost btn-block" href="#/lesson/${l.id}">${nu ? "今日はここまで" : "レッスンに戻る"}</a>
    </div>
  </div>`);
}

async function route() {
  if (L && !location.hash.startsWith("#/play/")) { stopSpeak(); L = null; }
  if (T && !location.hash.startsWith("#/terms")) { T.audio.pause(); T = null; }
  if (C && !location.hash.startsWith("#/cards/")) C = null;
  const h = location.hash.slice(2) || "home";
  const [path, qs] = h.split("?");
  const parts = path.split("/");
  // アプリ（iOS）から「#/train/<お題>?exam=<資格>」で開かれたときは、その資格に切り替える
  const qExam = new URLSearchParams(qs || "").get("exam");
  if (qExam && EXAMS.some((x) => x.key === qExam) && S.exam !== qExam) { S.exam = qExam; S.onboarded = true; save(); }
  if (!S.exam && parts[0] !== "pick") return go("#/pick");
  try {
    switch (parts[0]) {
      case "pick": return viewPick();
      case "practice": return await viewPractice();
      case "quiz": {
        if (qs?.includes("n=2")) return await viewQuiz("two", parts[1] === "d" ? parts[2] : "");
        return await viewQuiz(parts[1] || "mix", parts.slice(2).join("/"));
      }
      case "lessons": return await viewLessons(parts[1]);
      case "lesson": return await viewLesson(parts[1]);
      case "cards": return await viewCards(parts[1], Number(parts[2] || 0));
      case "listen": await loadTerms(); return await viewListen();
      case "terms": return await viewTerms();
      case "play": return await viewPlay(parts[1]);
      case "record": return viewRecord();
      case "settings": return viewSettings();
      case "train": return await viewTrain(parts[1]);
      default: return await viewHome();
    }
  } catch (err) {
    console.error(err);
    render(`<div class="empty">${I.inbox}<p style="font-weight:700;color:var(--navy)">読み込めませんでした</p><p class="cap">通信状態を確かめて、もう一度お試しください。</p><button class="btn btn-primary" onclick="location.reload()">再読み込み</button></div>`);
  }
}
document.addEventListener("keydown", (e) => {
  if (e.target.closest("input,select,textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
  if (Q && location.hash.startsWith("#/quiz") && $(".qtext")) {
    if (/^[1-9]$/.test(e.key)) { choose(Number(e.key) - 1); e.preventDefault(); }
    else if (e.key === "Enter") { if (Q.submitted) nextQ(); else submit(); e.preventDefault(); }
    else if (e.key.toLowerCase() === "h") hint();
    else if (e.key.toLowerCase() === "c") $("#unsure")?.click();
  } else if (C && !C.sa && location.hash.startsWith("#/cards/")) {
    const k = C.unit.cards[C.i];
    if (k?.t === "quiz" && !C.ans && /^[1-9]$/.test(e.key)) { cardAnswer(Number(e.key) - 1); e.preventDefault(); }
    else if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") { cardNext(); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { cardPrev(); e.preventDefault(); }
  } else if (L && location.hash.startsWith("#/play/")) {
    if (e.key === " ") { $("#lplay")?.click(); e.preventDefault(); }
    else if (e.key === "ArrowDown") { toSlide(L.i + 1); e.preventDefault(); }
    else if (e.key === "ArrowUp") { toSlide(L.i - 1); e.preventDefault(); }
  }
});
window.addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => { if (document.hidden && L?.playing) { pauseL(); playBtn(); } });

if ("serviceWorker" in navigator) { window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {})); }

(async function init() {
  try { EXAMS = await getJSON("exams"); }
  catch { render(`<div class="empty"><p>データを読み込めませんでした。</p><button class="btn btn-primary" onclick="location.reload()">再読み込み</button></div>`); return; }
  if (S.exam && !examInfo()) S.exam = null;
  if (canSpeak) speechSynthesis.getVoices();
  route();
})();
