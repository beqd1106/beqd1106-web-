/**
 * ネタ箱（/netabako/）— 社内SNS投稿アプリの配信と中継
 *
 *  - /netabako/api  POST だけ。同じドメインからの呼び出しだけを受け、Google Apps Script に中継する
 *      ・送ってよい項目だけを選んで渡す（余計な値は捨てる）
 *      ・鍵の形・大きさ・操作の種類をここで先に確かめる（変な入力を Google まで届けない）
 *      ・Apps Script の URL は環境変数 NETABAKO_GAS_URL。画面側には出さない
 *  - それ以外の /netabako/*  静的ファイルにセキュリティ用のヘッダーを付けて返す
 */
const MAX_BODY = 6 * 1024 * 1024; // 写真は端末で 1080px の JPEG にしてから送るので、通常は 1MB 未満
const TOKEN_RE = /^[0-9a-f]{40,128}$/;
const ACTIONS = {
  formInit: [],
  mine: [],
  submit: ['keywords', 'angles', 'memo', 'pillar', 'urgent', 'storyOnly', 'faceChecked', 'imageDataUrl', 'submissionId', 'imageCount', 'to', 'when', 'videoParts'],
  upload: ['submissionId', 'index', 'imageDataUrl'],
  uploadVideo: ['submissionId', 'video', 'part', 'total', 'chunk'],
};

const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Robots-Tag': 'noindex, nofollow',
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' },
  });
}

export async function handleNetabako(request, env, url) {
  if (url.pathname === '/netabako') return Response.redirect(url.origin + '/netabako/', 301);
  if (url.pathname === '/netabako/api') return proxy(request, env, url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405 });
  const res = await env.ASSETS.fetch(request);
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) h.set(k, v);
  // 画面の部品は更新がすぐ届くように毎回確かめる（中身が同じなら 304 で軽い）
  if (/\/(sw\.js|index\.html|manifest\.webmanifest)?$/.test(url.pathname) || url.pathname.endsWith('/')) h.set('Cache-Control', 'no-cache');
  if (url.pathname.endsWith('/sw.js')) h.set('Service-Worker-Allowed', '/netabako/');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

async function proxy(request, env, url) {
  if (request.method !== 'POST') return json({ ok: false, error: 'POST だけ受け付けます' }, 405);
  // 同じドメインの画面からの呼び出しだけ（よそのサイトに埋め込まれて勝手に送られるのを防ぐ）
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if ((origin && origin !== url.origin) || (site && site !== 'same-origin')) return json({ ok: false, error: '呼び出し元が違います' }, 403);
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return json({ ok: false, error: '形式が違います' }, 415);
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY) return json({ ok: false, error: '写真が大きすぎます' }, 413);
  if (!env.NETABAKO_GAS_URL) return json({ ok: false, error: 'まだ準備中です（中継先が未設定）' }, 503);

  let raw;
  try { raw = await request.text(); } catch (e) { return json({ ok: false, error: '読み込めませんでした' }, 400); }
  if (raw.length > MAX_BODY) return json({ ok: false, error: '写真が大きすぎます' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return json({ ok: false, error: '形式が違います' }, 400); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: '形式が違います' }, 400);

  const fields = ACTIONS[body.action];
  if (!fields) return json({ ok: false, error: '使えない操作です' }, 400);
  if (typeof body.t !== 'string' || !TOKEN_RE.test(body.t)) return json({ ok: false, code: 'auth', error: 'この端末の鍵が使えません。招待リンクをもう一度開いてください' }, 401);
  const out = { action: body.action, t: body.t };
  for (const f of fields) if (body[f] !== undefined) out[f] = body[f];
  if (out.imageDataUrl != null && (typeof out.imageDataUrl !== 'string' || !/^data:image\/(jpeg|png);base64,/.test(out.imageDataUrl))) {
    return json({ ok: false, error: '写真の形式が読めません' }, 400);
  }
  if (body.action === 'upload' && (typeof out.imageDataUrl !== 'string' || !Number.isInteger(out.index) || out.index < 0 || out.index > 9)) {
    return json({ ok: false, error: '写真の形式が読めません' }, 400);
  }
  if (out.to != null) {
    if (typeof out.to !== 'object' || Array.isArray(out.to)) return json({ ok: false, error: '出し先の形が違います' }, 400);
    out.to = { feed: out.to.feed === true, story: out.to.story === true, reel: out.to.reel === true, threads: out.to.threads === true };
  }
  if (out.when != null && (typeof out.when !== 'string' || out.when.length > 40)) return json({ ok: false, error: '日時の形が違います' }, 400);
  if (body.action === 'uploadVideo' && (typeof out.chunk !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(out.chunk)
      || !(out.video == null || (Number.isInteger(out.video) && out.video >= 0 && out.video < 5))
      || !Number.isInteger(out.part) || !Number.isInteger(out.total) || out.total < 1 || out.total > 100 || out.part < 0 || out.part >= out.total)) {
    return json({ ok: false, error: '動画の送り方が違います' }, 400);
  }
  if (out.videoParts != null) {
    const vp = Array.isArray(out.videoParts) ? out.videoParts : [out.videoParts];
    if (vp.length > 5 || !vp.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) || vp.reduce((a, b) => a + b, 0) > 100) return json({ ok: false, error: '動画の大きさが違います' }, 400);
  }
  if (out.imageCount != null && !(Number.isInteger(out.imageCount) && out.imageCount >= 0 && out.imageCount <= 10)) return json({ ok: false, error: '写真の枚数が違います' }, 400);

  let res;
  try {
    // text/plain で送る：Apps Script は本文をそのまま受け取る。302 のあと GET で結果を取りに行く（fetch が自動で行う）
    res = await fetch(env.NETABAKO_GAS_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(out),
      redirect: 'follow', signal: AbortSignal.timeout(45000),
    });
  } catch (e) {
    return json({ ok: false, code: 'server', error: 'サーバーが混んでいます。少し待ってからもう一度押してください' }, 504);
  }
  const text = await res.text();
  let j;
  try { j = JSON.parse(text); } catch (e) {
    return json({ ok: false, code: 'server', error: 'サーバーからの返事が読めませんでした。少し待ってからもう一度押してください' }, 502);
  }
  return json(j, j.ok ? 200 : (j.code === 'auth' ? 401 : 400));
}
