// 操作トレーニング共通のナビ（2026-12-15）
// ・指差し吹き出し：光っている場所の横に「ここを押す／ここに入力／ここで選ぶ」を出す
// ・画面外の案内：光っている場所が見えないときは「光っている場所へ」ボタンでそこまで動かす
// ・手順の一覧：全部で何をするか・いまどこか（済み／いま／これから）
// ・できた合図：1つ目標を満たすたびに「できました n/N」
// ・ナビのON/OFF：慣れたら光と吹き出しを消して自力で解ける
// 吹き出し・ボタンは画面の一番上（body直下）に重ねる。クリックの邪魔をしないよう吹き出しは pointer-events:none。

const NAV_KEY = "shikakunote.train.nav";
export const navOn = () => { try { return localStorage.getItem(NAV_KEY) !== "off"; } catch { return true; } };
export const setNavOn = (v) => { try { localStorage.setItem(NAV_KEY, v ? "on" : "off"); } catch {} };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ICO = {
  ok: '<path d="M5 12l5 5L20 7"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
};
const svg = (p, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;

const STYLE = `
.tn-tip[hidden],.tn-go[hidden]{display:none !important}
.tn-tip{position:fixed;z-index:9000;pointer-events:none;background:#123B7A;color:#fff;font:700 13px/1.3 system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;padding:7px 11px;border-radius:10px;box-shadow:0 6px 18px rgba(10,30,70,.28);white-space:nowrap;max-width:calc(100vw - 16px);overflow:hidden;text-overflow:ellipsis;transition:opacity .15s ease;animation:tnIn .2s ease}
.tn-tip::after{content:"";position:absolute;left:var(--ax,50%);width:10px;height:10px;background:#123B7A;transform:translateX(-50%) rotate(45deg)}
.tn-tip.below::after{top:-5px}.tn-tip.above::after{bottom:-5px}
.tn-now,.tn-now *{color:#fff !important}
.tn-now b{display:inline !important;font-size:13.5px !important;font-weight:700;-webkit-line-clamp:unset !important;overflow:visible !important}
.tn-now{max-height:none !important;-webkit-line-clamp:unset !important;overflow:visible !important}
.tn-oops{margin:6px 0 4px;padding:9px 11px;border-radius:10px;background:#FFF6E5;border:1.5px solid #F2A93B;color:#4A3200 !important;-webkit-line-clamp:unset !important;overflow:visible !important;max-height:none !important;display:block !important}
.tn-oops b{display:block !important;font-size:13px !important;color:#8A4B00 !important}
.tn-oops p{margin:3px 0 8px !important;font-size:12.5px !important;color:#4A3200 !important;display:block !important;-webkit-line-clamp:unset !important}
.tn-oopsb{display:flex;gap:8px;flex-wrap:wrap}
.tn-oopsb button{min-height:32px;padding:0 14px;border-radius:999px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
.tn-undo{background:#C25E00;border:1.5px solid #C25E00;color:#fff !important}
.tn-undo:hover{background:#A34F00}
.tn-keep{background:#fff;border:1.5px solid #D9B98A;color:#6B4A12 !important}
.tn-now{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;margin:6px 0 4px;padding:7px 10px;border-radius:8px;background:#123B7A;color:#fff;font-weight:700;font-size:13.5px;line-height:1.45}
.tn-now span{flex:none;font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,.2) !important;border:0 !important;margin:0 !important}
.tn-now small{flex-basis:100%;font-weight:500;font-size:11.5px;opacity:.85}
.tn-go{position:fixed;z-index:9001;left:50%;transform:translateX(-50%);display:inline-flex;align-items:center;gap:6px;border:0;border-radius:999px;background:#2D7FF0;color:#fff;font:700 13px/1 system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;padding:10px 16px;box-shadow:0 6px 18px rgba(20,60,140,.32);cursor:pointer;animation:tnIn .2s ease}
.tn-go:hover{background:#1E6AD6}.tn-go:active{transform:translateX(-50%) scale(.97)}.tn-go:focus-visible{outline:3px solid #9CC3FF;outline-offset:2px}
.tn-go.top{top:calc(env(safe-area-inset-top,0px) + 64px)}.tn-go.bottom{bottom:calc(env(safe-area-inset-bottom,0px) + 20px)}
.tn-done{position:fixed;z-index:9002;left:50%;top:calc(env(safe-area-inset-top,0px) + 72px);transform:translateX(-50%);display:inline-flex;align-items:center;gap:8px;background:#0E7A4D;color:#fff;font:700 14px/1 system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 8px 22px rgba(10,80,50,.3);pointer-events:none;animation:tnPop .35s cubic-bezier(.2,1.4,.4,1)}
.tn-done span{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:rgba(255,255,255,.22)}
@keyframes tnIn{from{opacity:0}to{opacity:1}}
@keyframes tnPop{from{opacity:0;transform:translateX(-50%) scale(.8)}to{opacity:1;transform:translateX(-50%) scale(1)}}
.tn-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px}
.tn-btn{display:inline-flex;align-items:center;gap:4px;border:1px solid currentColor;background:transparent;color:inherit;font:600 12px/1 inherit;padding:6px 10px;border-radius:999px;cursor:pointer;opacity:.9}
.tn-btn:hover{opacity:1;background:rgba(45,127,240,.08)}.tn-btn:focus-visible{outline:2px solid #2D7FF0;outline-offset:2px}
.tn-btn[aria-pressed="false"]{opacity:.65}
.tn-steps{list-style:none;margin:8px 0 2px;padding:0;display:grid;gap:4px;font-size:12.5px;line-height:1.45}
.tn-steps li{display:grid;grid-template-columns:20px 1fr;gap:8px;align-items:start;padding:4px 6px;border-radius:8px}
.tn-steps i{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;font:700 11px/1 system-ui;font-style:normal;border:1.5px solid #B8C4D6;color:#6B7A90;background:#fff}
.tn-steps .done{color:#5B6B80}.tn-steps .done i{background:#0E7A4D;border-color:#0E7A4D;color:#fff}
.tn-steps .done span{text-decoration:line-through;text-decoration-color:rgba(0,0,0,.25)}
.tn-steps .now{background:rgba(45,127,240,.1);font-weight:700}.tn-steps .now i{border-color:#2D7FF0;background:#2D7FF0;color:#fff}
.tn-steps .todo{color:#6B7A90}
@media (prefers-reduced-motion:reduce){.tn-tip,.tn-go,.tn-done{animation:none}}
`;

// 要素から「何をするか」の一言を作る（お題側で言葉を決めていないときに使う）
const short = (t, n = 18) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
function labelOf(el) {
  // ラジオ・チェックは、1つ1つの選択肢ではなく、項目（グループ）の名前を使う
  if (/^(radio|checkbox)$/.test(el.type || "")) {
    const g = el.closest("[role=radiogroup],[role=group]")?.getAttribute("aria-label") || el.closest(".aw-f")?.querySelector(":scope > label, .aw-fl")?.textContent;
    if (g) return short(g);
  }
  const id = el.id && el.ownerDocument.querySelector(`label[for="${CSS.escape(el.id)}"]`);
  const t = id?.textContent || el.getAttribute("aria-label") || el.closest("label")?.textContent
    || el.closest("tr")?.querySelector("th")?.textContent
    || el.closest(".aw-f,.dx-field,.field")?.querySelector("label,.aw-fl,.aw-label,b")?.textContent
    || el.getAttribute("placeholder") || el.title;
  return short(t);
}
export function describe(el) {
  if (!el) return "";
  // 一覧から選ぶ項目（チェック・ラジオ）は、絞り込み欄があっても「選ぶ」と案内する
  if (!el.matches("input,select,textarea,button,a")) {
    const pick = el.querySelector("input[type=checkbox],input[type=radio]");
    if (pick) { const lab = labelOf(pick); return lab ? `「${lab}」で選ぶ` : "ここで選ぶ"; }
  }
  const a = actionOf(el);
  const isField = /入力|選ぶ/.test(a) && (el.matches("input,select,textarea") || el.querySelector("input,select,textarea"));
  if (isField) {
    const f = el.matches("input,select,textarea") ? el : el.querySelector("input,select,textarea");
    const lab = labelOf(f) || labelOf(el);
    return lab ? `「${lab}」${a === "ここに入力" ? "に入力" : "を選ぶ"}` : a;
  }
  const txt = short(el.getAttribute("aria-label") || el.textContent || el.title);
  if (!txt) return a;
  if (el.matches("[role=tab],[data-np],[data-pt],[data-ft],.aw-chip")) return `「${txt}」を開く`;
  return `「${txt}」を押す`;
}
// コーチに出す「いまの操作」（then＝そのあとにすること）
// 意図しない操作をしたときの「戻る」案内（元に戻す・このまま続ける）
export function oopsHtml(msg, keyLabel) {
  return `<div class="tn-oops" role="alert"><b>あれ？ いまの操作を確認</b><p>${esc(msg)}</p><div class="tn-oopsb"><button type="button" class="tn-undo" data-oops="undo">${keyLabel ? `元に戻す（${esc(keyLabel)}）` : "元に戻す"}</button><button type="button" class="tn-keep" data-oops="keep">このまま続ける</button></div></div>`;
}
export function nowHtml(say, then = "") {
  return `<div class="tn-now" role="status"><span>いまの操作</span><b>${esc(say)}</b>${then ? `<small>そのあと：${esc(then)}</small>` : ""}</div>`;
}

// 要素の種類から「何をするか」を決める
function actionOf(el) {
  const f = (x) => {
    if (!x) return null;
    const t = (x.type || "").toLowerCase();
    if (x.tagName === "SELECT") return "ここで選ぶ";
    if (x.tagName === "TEXTAREA" || (x.tagName === "INPUT" && !["checkbox", "radio", "button", "submit"].includes(t))) return "ここに入力";
    if (t === "checkbox" || t === "radio") return "ここで選ぶ";
    return null;
  };
  const own = f(el); if (own) return own;
  if (!el.matches("button,a,[role=button],[role=tab]")) {
    const ins = el.querySelectorAll("input:not([type=hidden]),select,textarea");
    if (ins.length) return f(ins[0]) || "ここで選ぶ";
  }
  return "ここを押す";
}

// 光っている要素が、スクロールする箱に切られずに画面で見えている範囲
function visibleRect(el) {
  let r = el.getBoundingClientRect();
  let top = r.top, bottom = r.bottom, left = r.left, right = r.right;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (/(auto|scroll|hidden|clip)/.test(cs.overflow + cs.overflowY + cs.overflowX)) {
      const q = p.getBoundingClientRect();
      top = Math.max(top, q.top); bottom = Math.min(bottom, q.bottom); left = Math.max(left, q.left); right = Math.min(right, q.right);
    }
  }
  top = Math.max(top, 0); bottom = Math.min(bottom, innerHeight); left = Math.max(left, 0); right = Math.min(right, innerWidth);
  return { r, top, bottom, left, right, shown: bottom - top >= Math.min(16, r.height) && right - left >= Math.min(16, r.width) };
}

let CUR = null;
export function createNav() {
  CUR?.destroy();
  if (!document.getElementById("tn-css")) { const s = document.createElement("style"); s.id = "tn-css"; s.textContent = STYLE; document.head.appendChild(s); }
  document.querySelectorAll(".tn-tip,.tn-go,.tn-done").forEach((e) => e.remove());
  const tip = document.createElement("div"); tip.className = "tn-tip"; tip.hidden = true; tip.setAttribute("aria-hidden", "true");
  const go = document.createElement("button"); go.type = "button"; go.className = "tn-go"; go.hidden = true;
  document.body.append(tip, go);
  let target = null, label = "", raf = 0, prevOk = -1, doneT = 0, alive = true;

  const place = () => {
    raf = 0;
    if (!alive) return;
    if (!target || !target.isConnected || !navOn() || target.getClientRects().length === 0) { tip.hidden = true; go.hidden = true; return; }
    const v = visibleRect(target);
    if (!v.shown) {
      tip.hidden = true;
      const below = v.r.top > innerHeight / 2;
      go.className = "tn-go " + (below ? "bottom" : "top");
      go.innerHTML = `${svg(below ? ICO.down : ICO.up, 15)}光っている場所へ`;
      go.hidden = false; return;
    }
    go.hidden = true;
    tip.innerHTML = esc(label || describe(target));
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight, gap = 10;
    const cx = (v.left + v.right) / 2;
    let x = Math.min(Math.max(8, cx - w / 2), innerWidth - w - 8);
    let below = v.bottom + gap + h < innerHeight - 8;
    let y = below ? v.bottom + gap : v.top - gap - h;
    if (!below && y < 8) { below = true; y = Math.min(v.bottom + gap, innerHeight - h - 8); }
    tip.classList.toggle("below", below); tip.classList.toggle("above", !below);
    tip.style.left = x + "px"; tip.style.top = y + "px";
    tip.style.setProperty("--ax", Math.min(Math.max(14, cx - x), w - 14) + "px");
  };
  const sched = () => { if (!raf) raf = requestAnimationFrame(place); };
  addEventListener("scroll", sched, true); addEventListener("resize", sched);
  const tick = setInterval(sched, 600); // 画面の組み直しで位置が変わったときの保険
  go.addEventListener("click", () => { target?.scrollIntoView({ block: "center", inline: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); setTimeout(sched, 400); });

  return (CUR = {
    // el：光らせた要素（なければ null）、say：吹き出しの一言（省くと要素から作る）
    point(el, say = "") { target = el || null; label = say; sched(); },
    clear() { target = null; sched(); },
    // 満たした目標の数が増えたら合図を出す（お題を開いた直後は出さない）
    progress(okN, total) {
      if (prevOk >= 0 && okN > prevOk && navOn()) {
        document.querySelectorAll(".tn-done").forEach((e) => e.remove());
        const d = document.createElement("div"); d.className = "tn-done"; d.setAttribute("role", "status");
        d.innerHTML = `<span>${svg(ICO.ok, 13)}</span>できました ${okN}/${total}`;
        document.body.appendChild(d); clearTimeout(doneT); doneT = setTimeout(() => d.remove(), 1600);
      }
      prevOk = okN;
    },
    reset() { prevOk = -1; target = null; sched(); },
    destroy() { alive = false; clearInterval(tick); removeEventListener("scroll", sched, true); removeEventListener("resize", sched); tip.remove(); go.remove(); document.querySelectorAll(".tn-done").forEach((e) => e.remove()); },
  });
}

// 手順の一覧（items：[{label, ok}]、cur：いまの番号（0始まり）、hide：これからの手順の中身を伏せる＝「直す」お題用）
export function stepsHtml(items, cur, hide = false) {
  return `<ol class="tn-steps">${items.map((c, i) => {
    const st = c.ok ? "done" : i === cur ? "now" : "todo";
    const text = c.ok || !hide ? c.label : "（調べて見つける）";
    return `<li class="${st}"><i>${c.ok ? svg(ICO.ok, 12) : i + 1}</i><span>${esc(text)}</span></li>`;
  }).join("")}</ol>`;
}

// コーチの下に置く「手順の一覧」「ナビ」ボタン
export function barHtml(listOpen) {
  const on = navOn();
  return `<div class="tn-bar"><button type="button" class="tn-btn" data-tn="list" aria-expanded="${listOpen}">${listOpen ? "手順の一覧をとじる" : "手順の一覧"}</button><button type="button" class="tn-btn" data-tn="nav" aria-pressed="${on}" title="押す場所を光らせる・吹き出しを出す">ナビ ${on ? "ON" : "OFF"}</button></div>`;
}
