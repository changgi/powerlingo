/* GET /api/config — 앱이 시작할 때 읽는 서버 설정. SUPABASE_URL·SUPABASE_ANON_KEY 환경변수가 둘 다 있으면
   index.html 안에 적힌 Supabase 프로젝트 대신 그 값을 쓴다 (없으면 {}). anon public key는 공개용 키라 노출돼도 된다 */
import { env, json } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'GET only' });
  const url = env('SUPABASE_URL').replace(/\/+$/, ''), key = env('SUPABASE_ANON_KEY');
  const out = {};
  if (url && key) { out.supabaseUrl = url; out.supabaseAnonKey = key; }
  out.passwordProtected = !!env('APP_PASSWORD'); // 환경변수 APP_PASSWORD 존재 여부 (실제 잠금 방식은 앱 설정 appGate가 정함)
  return json(res, 200, out);
}
