/* GET /api/config — 앱이 시작할 때 읽는 서버 상태. **키는 절대 내려보내지 않는다.**
   (2026-12-12: anon 키를 회수하면서 브라우저에 Supabase 키를 주던 부분을 없앴다)
   · passwordProtected: 환경변수 APP_PASSWORD가 있는지 (실제 잠금 방식은 앱 설정 appGate가 정한다)
   · dbReady: 서버에 SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY가 모두 있는지 — 없으면 /api/db가 503
   · supabaseProjectId: 설정 화면에 보여 줄 프로젝트 이름 (비밀 아님) */
import { env, json } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'GET only' });
  const url = env('SUPABASE_URL').replace(/\/+$/, '');
  let host = '';
  try { host = new URL(url).host; } catch { host = ''; }
  return json(res, 200, {
    passwordProtected: !!env('APP_PASSWORD'),
    dbReady: !!(url && env('SUPABASE_SERVICE_ROLE_KEY')),
    supabaseProjectId: host.replace(/\.supabase\.co$/, '') || 'yezoroyjphtubfmslmgt',
  });
}
