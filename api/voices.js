/* GET /api/voices — 서버 키로 ElevenLabs 음성 목록 { voices: [...] } (내 계정의 클론·라이브러리 음성 포함) */
import { json, elevenKey, elevenFetch } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'GET only' });
  if (!elevenKey()) return json(res, 503, { error: 'ELEVENLABS_API_KEY가 설정되지 않았어요' });
  try {
    const r = await elevenFetch('/v1/voices');
    const j = await r.json().catch(() => null);
    if (!r.ok) return json(res, r.status, j || { error: 'HTTP ' + r.status });
    return json(res, 200, j);
  } catch (err) { return json(res, 502, { error: 'ElevenLabs에 연결하지 못했어요: ' + err.message }); }
}
