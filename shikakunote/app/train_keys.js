// 操作トレーニング共通：本物の画面にあるショートカットキーと「元に戻す／やり直し」の履歴
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
export const MODK = isMac ? "⌘" : "Ctrl";
// タッチだけの端末ではキーの名前を出さない
export const touchOnly = typeof matchMedia === "function" && matchMedia("(hover: none) and (pointer: coarse)").matches;
export const mod = (e) => (isMac ? e.metaKey : e.ctrlKey);

// 入力欄で打っているあいだは、文字の取り消しなどをブラウザに任せる（本物も同じ）
export function typing(e) {
  const t = e.target;
  return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

// 画面ごとに1つだけキー入力を受ける（開き直しても重ならない）
const handlers = new Map();
export function bindKeys(id, fn) {
  if (!handlers.has(id)) document.addEventListener("keydown", (e) => { const f = handlers.get(id); if (f) f(e); });
  handlers.set(id, fn);
}

// 状態の履歴。続けて打った文字は1回の変更にまとめる
export function createHistory(limit = 60) {
  let past = [], future = [], cur = null, at = 0;
  return {
    reset(s) { past = []; future = []; cur = s; at = 0; },
    // merge＝文字を打っている途中（続けて打った分を1回にまとめる）。ブロックの追加などは毎回1回
    push(s, merge = false) {
      if (s === cur) return;
      const now = Date.now();
      if (cur !== null && (!merge || now - at > 800 || !past.length)) past.push(cur);
      if (past.length > limit) past.shift();
      cur = s; future = []; at = merge ? now : 0;
    },
    undo() { if (!past.length) return null; future.push(cur); cur = past.pop(); at = 0; return cur; },
    redo() { if (!future.length) return null; past.push(cur); cur = future.pop(); at = 0; return cur; },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  };
}
