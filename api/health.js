/* GET /api/health — 앱이 시작할 때 "클라우드 저장소(Supabase)에 닿는지"를 서버에서 먼저 확인한다.
   브라우저가 없는 주소로 직접 요청하면 콘솔에 DNS 오류가 쌓이고 첫 화면이 20초 동안 멈춘다.
   여기서는 4초 안에 확인해 결과만 돌려주고, 브라우저는 닿지 않으면 요청을 보내지 않고 사본을 보여 준다.
   응답은 항상 200 — 상태 확인 실패도 정상 응답의 한 값(reachable:false)으로 돌려준다. */
import { env, json } from './_lib.js';

const TIMEOUT_MS = 4000;

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'GET only' });

  const url = env('SUPABASE_URL').replace(/\/+$/, '');
  if (!url) return json(res, 200, { reachable: false, reason: 'SUPABASE_URL 환경변수가 없어요', url: '' });

  let host = '';
  try { host = new URL(url).host; } catch { return json(res, 200, { reachable: false, reason: 'SUPABASE_URL 형식이 올바르지 않아요', url }); }

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    // anon 키가 아니라 서버 키를 쓴다 (2026-12-12 anon 회수) — 키가 없으면 헤더 없이 상태만 본다
    const r = await fetch(`${url}/auth/v1/health`, { signal: ctl.signal, headers: { apikey: env('SUPABASE_SERVICE_ROLE_KEY') || env('SUPABASE_ANON_KEY') } });
    await r.text().catch(() => ''); // 4xx·5xx 여도 "서버는 살아 있다"는 뜻이라 도달로 본다
    return json(res, 200, { reachable: true, status: r.status, host, url });
  } catch (err) {
    const code = (err && ((err.cause && err.cause.code) || err.code)) || '';
    const reason = err && err.name === 'AbortError'
      ? `${host} 응답이 ${TIMEOUT_MS / 1000}초 안에 오지 않았어요`
      : code === 'ENOTFOUND'
        ? `${host} 주소를 찾을 수 없어요 — 프로젝트가 삭제되었거나 주소가 바뀌었어요`
        : `${host} 에 연결하지 못했어요${code ? ` (${code})` : ''}`;
    return json(res, 200, { reachable: false, reason, host, url });
  } finally {
    clearTimeout(timer);
  }
}
