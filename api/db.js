/* /api/db — 앱의 데이터 읽기·쓰기를 서버에서 대신 합니다 (2026-12-12: anon 권한 회수)
   · 브라우저는 더 이상 Supabase에 직접 붙지 않습니다. 앱(index.html)에는 Supabase 키가 없고,
     이 함수만 SUPABASE_SERVICE_ROLE_KEY로 PostgREST를 호출합니다.
   · 비로그인 요청은 middleware.js(사이트 잠금)가 먼저 401로 막습니다. 잠금이 꺼져 있어도
     남의 테이블·DDL·RPC에는 닿지 않도록 여기서 다시 좁혀 받습니다:
       테이블 4개(entries · context_sentences · expansion_steps · settings), 메서드 4개(GET·POST·PATCH·DELETE)
   · 사용법: GET /api/db?t=entries&select=*&order=created_at.desc
            POST /api/db?t=entries  (본문: 행 하나 또는 행 배열, Prefer 로 upsert 지정)
   · service_role 키는 서버 환경변수에만 있고 응답·로그로 나가지 않습니다. */
import { env, json, readBody, hasGateCookie } from './_lib.js';

const TABLES = new Set(['entries', 'context_sentences', 'expansion_steps', 'settings']);
const METHODS = new Set(['GET', 'POST', 'PATCH', 'DELETE']);
const MAX_BODY = 4 * 1024 * 1024;                 // 4MB — 200행씩 나눠 보내는 앱 동작에 충분
const PREFER_OK = new Set([
  'return=representation', 'return=minimal', 'return=headers-only',
  'resolution=merge-duplicates', 'resolution=ignore-duplicates',
  'count=exact', 'count=planned', 'count=estimated', 'missing=default',
]);
const PARAM_KEY = /^(select|order|limit|offset|[a-z][a-z0-9_]*)$/;

function dbUrl() { return env('SUPABASE_URL').replace(/\/+$/, ''); }
function dbKey() { return env('SUPABASE_SERVICE_ROLE_KEY'); }

export default async function handler(req, res) {
  if (!METHODS.has(req.method)) return json(res, 405, { error: 'GET·POST·PATCH·DELETE 만 받습니다' });
  const url = dbUrl(), key = dbKey();
  if (!url) return json(res, 503, { error: 'SUPABASE_URL 환경변수가 없습니다' });
  if (!key) return json(res, 503, { error: 'SUPABASE_SERVICE_ROLE_KEY 환경변수가 없습니다 — 브라우저에서 직접 읽지 않도록 서버 키를 넣어야 합니다' });

  /* 한 번 더 잠금 확인 — middleware.js가 먼저 막지만, 여기서도 쿠키를 검증해 둔다.
     잠금이 켜져 있는데 쿠키가 없으면 401, 설정을 읽지 못하면 503(열지 않고 막는다). */
  const gate = await hasGateCookie(req);
  if (gate.unknown) return json(res, 503, { error: '사이트 잠금 설정을 확인하지 못했습니다 — 잠시 뒤 다시 시도하세요' });
  if (gate.locked && !gate.ok) return json(res, 401, { error: 'unauthorized — 사이트 잠금 화면에서 먼저 로그인하세요' });

  const q = req.query || {};
  const table = String(q.t || '').trim();
  if (!TABLES.has(table)) return json(res, 404, { error: `허용되지 않은 테이블입니다: ${table || '(없음)'}` });

  /* 쿼리 문자열 → PostgREST 쿼리 (이름이 열/예약어 모양인 것만 통과) */
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (k === 't') continue;
    if (!PARAM_KEY.test(k)) return json(res, 400, { error: `허용되지 않은 쿼리 이름입니다: ${k}` });
    for (const one of Array.isArray(v) ? v : [v]) out.append(k, String(one));
  }

  /* Prefer — 앱이 쓰는 값만 통과 */
  const prefer = String(req.headers['prefer'] || '').split(',').map(s => s.trim()).filter(Boolean);
  const bad = prefer.find(p => !PREFER_OK.has(p));
  if (bad) return json(res, 400, { error: `허용되지 않은 Prefer 값입니다: ${bad}` });

  const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' };
  if (prefer.length) headers.Prefer = prefer.join(',');

  let body;
  if (req.method === 'POST' || req.method === 'PATCH') {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body === undefined ? null : req.body);
    if (!raw || raw === 'null' || raw === '{}') return json(res, 400, { error: '보낼 내용(body)이 없습니다' });
    if (raw.length > MAX_BODY) return json(res, 413, { error: '보낼 내용이 너무 큽니다 (4MB까지)' });
    const parsed = readBody(req);
    if (!parsed || (typeof parsed !== 'object')) return json(res, 400, { error: '본문이 JSON이 아닙니다' });
    body = raw;
    headers['Content-Type'] = 'application/json';
  }

  const target = new URL(`${url}/rest/v1/${table}`);
  for (const [k, v] of out.entries()) target.searchParams.append(k, v);

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  let r, text;
  try {
    r = await fetch(target, { method: req.method, headers, body, signal: ctl.signal });
    text = await r.text();
  } catch (err) {
    const code = (err && (err.code || (err.cause && err.cause.code))) || '';
    const reason = err && err.name === 'AbortError' ? 'Supabase 응답이 20초 안에 오지 않았습니다' : `Supabase에 연결하지 못했습니다${code ? ` (${code})` : ''}`;
    return json(res, 502, { error: reason });
  } finally { clearTimeout(timer); }

  /* 상태·본문·개수 헤더를 그대로 돌려준다 (앱은 지금까지처럼 JSON만 읽는다) */
  res.statusCode = r.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const range = r.headers.get('content-range');
  if (range) res.setHeader('Content-Range', range);
  const loc = r.headers.get('location');
  if (loc) res.setHeader('Location', loc);
  res.end(text || '');
}
