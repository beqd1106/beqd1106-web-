// 資格note Web の「操作トレーニング」だけを、合言葉つきリンクを知っている人に限って見せる（2026-12-15）。
// ・合言葉は Worker の秘密の値 TRAIN_KEY（リポジトリには書かない。wrangler secret put TRAIN_KEY で設定）
// ・共有リンク：/shikakunote/app/train-open?k=<合言葉>[&exam=<資格>] → 合っていれば合格の印（クッキー）を置いて練習の一覧へ
// ・練習の中身（/shikakunote/app/train*.js）は、印がないと 403。ほかの画面（問題・レッスン）は今までどおり誰でも見られる
// ・合言葉を変えれば、前に配ったリンクと印はすべて使えなくなる

const BASE = "/shikakunote/app/";
const COOKIE = "sn_train";
const FLAG = "sn_train_ok"; // 画面側で「入口を出すか」を決めるだけの印（中身の保護は COOKIE で行う）
const YEAR = 60 * 60 * 24 * 365;

async function tokenOf(key) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("shikakunote-train:" + key));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// 長さが違っても時間で中身が漏れないように比べる
function same(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let r = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return r === 0;
}
const cookieOf = (req, name) => (req.headers.get("Cookie") || "").split(/;\s*/).map((c) => c.split("=")).find(([k]) => k === name)?.[1];

function page(status, title, body) {
  return new Response(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F6F3EC;font-family:system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;color:#1B2A44}main{max-width:420px;margin:24px;padding:28px 24px;background:#fff;border-radius:16px;box-shadow:0 6px 24px rgba(20,40,80,.08)}h1{font-size:18px;margin:0 0 10px}p{font-size:14px;line-height:1.7;margin:0 0 16px;color:#44546A}a{display:inline-block;background:#1E5BD8;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 18px;border-radius:10px}</style></head>
<body><main><h1>${title}</h1><p>${body}</p><a href="${BASE}">資格note Web を開く</a></main></body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

export async function handleTrainGate(request, env, url) {
  const key = env.TRAIN_KEY;
  if (!key) return page(503, "準備中です", "操作トレーニングはただいま準備中です。");
  const token = await tokenOf(key);

  if (url.pathname === BASE + "train-open") {
    if (!same(url.searchParams.get("k") || "", key)) return page(403, "リンクが正しくありません", "操作トレーニングは、共有されたリンクを知っている方だけが使えます。リンクをもう一度確かめてください。");
    const exam = (url.searchParams.get("exam") || "").replace(/[^a-z0-9]/g, "");
    // LINE などのアプリ内ブラウザは、転送（302）の途中で置いたクッキーを保存しないことがある。
    // そのため、ふつうのページ（200）でクッキーを置き、保存されたあとで画面側から練習の一覧へ移る。
    const to = `${BASE}#/train${exam ? "?exam=" + exam : ""}`;
    const h = new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" });
    h.append("Set-Cookie", `${COOKIE}=${token}; Path=${BASE}; Max-Age=${YEAR}; Secure; HttpOnly; SameSite=Lax`);
    h.append("Set-Cookie", `${FLAG}=1; Path=${BASE}; Max-Age=${YEAR}; Secure; SameSite=Lax`);
    return new Response(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>操作トレーニングを開いています</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F6F3EC;font-family:system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;color:#1B2A44}main{max-width:420px;margin:24px;padding:28px 24px;background:#fff;border-radius:16px;box-shadow:0 6px 24px rgba(20,40,80,.08)}h1{font-size:18px;margin:0 0 10px}p{font-size:14px;line-height:1.7;margin:0 0 16px;color:#44546A}a{display:inline-block;background:#1E5BD8;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 18px;border-radius:10px}</style></head>
<body><main><h1>操作トレーニングを開いています</h1><p>画面が切り替わらないときは、下のボタンを押してください。</p><a href="${to}">操作トレーニングを開く</a></main>
<script>setTimeout(function(){location.replace(${JSON.stringify(to)})},300)</script></body></html>`, { status: 200, headers: h });
  }

  // 練習の中身（train*.js）
  if (!same(cookieOf(request, COOKIE) || "", token)) {
    return new Response("// 操作トレーニングは限定公開です（共有されたリンクから開いてください）\n", { status: 403, headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" } });
  }
  const res = await env.ASSETS.fetch(request);
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", "private, no-cache"); // 共有キャッシュに載せない
  return out;
}
