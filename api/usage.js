/* GET /api/usage — 서버 키로 ElevenLabs 이번 달 사용량 (character_count · character_limit · tier · next_character_count_reset_unix) */
import { json, elevenKey, elevenFetch } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'GET only' });
  if (!elevenKey()) return json(res, 503, { detail: { status: 'not_configured', message: 'ELEVENLABS_API_KEY가 설정되지 않았어요' } });
  try {
    const r = await elevenFetch('/v1/user/subscription');
    const j = await r.json().catch(() => null);
    if (!r.ok) return json(res, r.status, j || { detail: { message: 'HTTP ' + r.status } });
    const { character_count, character_limit, tier, status, next_character_count_reset_unix } = j || {};
    return json(res, 200, { character_count, character_limit, tier, status, next_character_count_reset_unix });
  } catch (err) { return json(res, 502, { detail: { message: 'ElevenLabs에 연결하지 못했어요: ' + err.message } }); }
}
