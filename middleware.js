/* middleware.js — 사이트 비밀번호 문 (Vercel Routing Middleware, Edge 런타임)
   잠금 방식은 앱 설정 화면의 "사이트 비밀번호"에서 고른다 → Supabase settings 테이블의 appGate 행 { mode, hash }
     mode 'off' = 잠그지 않음 (환경변수 APP_PASSWORD가 있어도 무시) · 'app' = 앱에서 정한 비밀번호(SHA-256 해시만 저장) · 'env' = 환경변수 APP_PASSWORD
   기본값은 'off' — 앱에서 고르기 전에는 환경변수 APP_PASSWORD가 있어도 잠그지 않는다
   · 비밀번호를 맞히면 30일짜리 쿠키를 주고, 그 뒤로는 index.html과 /api/* 모두 그대로 통과
   · 쿠키가 없으면 페이지 요청엔 로그인 화면을, /api 요청엔 401 JSON을 돌려준다
   · 앱 설정을 바꾸면 최대 30초 안에 반영된다 (설정을 30초 동안 기억해 두기 때문) */
// 아이콘·manifest·서비스 워커는 비밀번호 없이도 내려준다 (설치 화면에 아이콘이 나오려면 필요; 비밀 정보는 없음)
export const config = { matcher: ['/((?!favicon\\.ico|robots\\.txt|manifest\\.json|sw\\.js|apple-touch-icon\\.png|android-chrome-.*\\.png|favicon-.*\\.png).*)'] };

const COOKIE = 'mylingo_auth';
const SALT = 'mylingo-gate';
const CACHE_MS = Number(process.env.GATE_CACHE_MS || 30000);

/* ── 로그인 시도 제한 (무차별 대입 방지 · 2026-12-18) ─────────────────────────
   IP 마다 5분에 10번까지 실패를 허용하고 그 뒤에는 429 로 잠시 막는다.
   엣지 인스턴스마다 따로 세는 근사치라도, 비밀번호를 맞힐 때까지의 비용을 크게 올린다. */
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_FAILS = 10;
const loginFails = new Map();

function clientIp(req) {
  const h = req.headers;
  const fwd = (h.get('x-forwarded-for') || '').split(',')[0].trim();
  return fwd || h.get('x-real-ip') || 'unknown';
}

/** 이 IP 가 지금 로그인을 막혀 있으면 남은 밀리초, 아니면 0 */
export function loginBlockMs(ip, now = Date.now()) {
  const rec = loginFails.get(ip);
  if (!rec) return 0;
  if (now - rec.first > LOGIN_WINDOW_MS) { loginFails.delete(ip); return 0; }
  if (rec.count < LOGIN_MAX_FAILS) return 0;
  return Math.max(1, LOGIN_WINDOW_MS - (now - rec.first));
}

export function noteLoginFail(ip, now = Date.now()) {
  const rec = loginFails.get(ip);
  if (!rec || now - rec.first > LOGIN_WINDOW_MS) loginFails.set(ip, { count: 1, first: now });
  else rec.count += 1;
  if (loginFails.size > 5000) {
    for (const [k, v] of loginFails) if (now - v.first > LOGIN_WINDOW_MS) loginFails.delete(k);
  }
}

export function clearLoginFails(ip) { loginFails.delete(ip); }


async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Supabase settings 테이블의 appGate 값 { mode, hash } — 30초 캐시
   2026-12-12부터 anon 키로는 settings를 읽을 수 없다(권한 회수). 그래서 서버 키(SUPABASE_SERVICE_ROLE_KEY)로 읽는다.
   이 키는 서버 환경변수에만 있고 브라우저로 내려가지 않는다. */
let cache = { at: 0, gate: undefined };
async function readGate() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''), key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  if (cache.gate !== undefined && Date.now() - cache.at < CACHE_MS) return cache.gate;
  try {
    const r = await fetch(`${url}/rest/v1/settings?select=value&key=eq.appGate`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!r.ok) { cache = { at: Date.now(), gate: cache.gate === undefined ? null : cache.gate }; return cache.gate; } // 읽기 실패 → 마지막으로 알던 값을 그대로 쓴다 (문이 저절로 열리지 않게)
    const rows = await r.json();
    const v = Array.isArray(rows) && rows[0] ? rows[0].value : null;
    cache = { at: Date.now(), gate: v && typeof v === 'object' ? v : null };
  } catch { cache = { at: Date.now(), gate: cache.gate === undefined ? null : cache.gate }; }
  return cache.gate;
}

function loginPage(msg = '') {
  return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>창기창기의 마이링고 · 비밀번호</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F7F7F5;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Segoe UI",Roboto,sans-serif;color:#1F2937}
form{background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:28px 24px;width:min(360px,90vw);box-shadow:0 8px 30px rgba(0,0,0,.06)}h1{font-size:18px;margin:0 0 4px}p{margin:0 0 16px;color:#6B7280;font-size:13px}
input{width:100%;box-sizing:border-box;height:44px;border:1px solid #E5E7EB;border-radius:10px;padding:0 12px;font-size:16px}button{margin-top:12px;width:100%;height:44px;border:0;border-radius:10px;background:#111827;color:#fff;font-size:15px;font-weight:600}
.err{color:#B91C1C;font-size:13px;margin:10px 0 0}</style></head><body>
<form method="post" action="/login"><h1>창기창기의 마이링고</h1><p>비밀번호를 입력하세요</p>
<input type="password" name="password" autocomplete="current-password" autofocus required><button type="submit">들어가기</button>${msg ? `<div class="err">${esc(msg)}</div>` : ''}</form></body></html>`,
    { status: msg ? 401 : 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export default async function middleware(req) {
  const envPw = (process.env.APP_PASSWORD || '').trim();
  const gate = await readGate(); // null = 앱에서 정한 적 없음
  // 잠금 방식: off(잠그지 않음) · app(앱에서 정한 비밀번호) · env(환경변수 APP_PASSWORD). 기본은 off — 앱 설정에서 고르기 전에는 잠그지 않는다
  const mode = gate ? (['off', 'app', 'env'].includes(gate.mode) ? gate.mode : (gate.enabled ? (gate.hash ? 'app' : 'env') : 'off')) : 'off';
  const hash = mode === 'app' ? (typeof gate.hash === 'string' ? gate.hash : '') : mode === 'env' && envPw ? await sha(envPw + '|' + SALT) : '';
  const url = new URL(req.url);
  const token = hash ? await sha(hash + '|cookie') : '';

  if (url.pathname === '/login' && req.method === 'POST') { // 로그인은 문이 꺼져 있어도 처리 (앱에서 비밀번호를 켜자마자 이 브라우저를 로그인시키기 위해)
    const ip = clientIp(req);
    const wait = loginBlockMs(ip);
    if (wait > 0) {
      const sec = Math.ceil(wait / 1000);
      return new Response(JSON.stringify({ ok: false, error: `시도가 너무 많아요 — ${sec}초 뒤에 다시 시도하세요` }),
        { status: 429, headers: { 'content-type': 'application/json; charset=utf-8', 'retry-after': String(sec), 'cache-control': 'no-store' } });
    }
    let given = '';
    try { const form = await req.formData(); given = String(form.get('password') || ''); } catch { given = ''; }
    const wantsJson = (req.headers.get('accept') || '').includes('application/json');
    if (hash && (await sha(given + '|' + SALT)) === hash) {
      clearLoginFails(ip);
      const headers = { 'set-cookie': `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 24 * 3600}` };
      return wantsJson ? new Response(JSON.stringify({ ok: true }), { status: 200, headers: { ...headers, 'content-type': 'application/json' } }) : new Response(null, { status: 303, headers: { ...headers, location: '/' } });
    }
    noteLoginFail(ip);
    return wantsJson ? new Response(JSON.stringify({ ok: false, error: '비밀번호가 맞지 않아요' }), { status: 401, headers: { 'content-type': 'application/json' } }) : loginPage('비밀번호가 맞지 않아요');
  }
  if (mode === 'off' || !hash) return; // 잠그지 않음(또는 쓸 비밀번호가 없음) → 그대로 통과
  const cookies = (req.headers.get('cookie') || '').split(';').map(s => s.trim());
  if (cookies.includes(`${COOKIE}=${token}`)) {
    if (url.pathname === '/login') return Response.redirect(new URL('/', req.url), 303);
    return; // 인증됨 → 통과
  }
  if (url.pathname.startsWith('/api/')) return new Response(JSON.stringify({ error: 'unauthorized — 비밀번호 화면(사이트 주소)에서 먼저 로그인하세요' }), { status: 401, headers: { 'content-type': 'application/json; charset=utf-8' } });
  return loginPage();
}
