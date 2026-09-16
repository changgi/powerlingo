/* /api/tts — ElevenLabs 음성 만들기 (서버 키 ELEVENLABS_API_KEY)
   GET  → { configured, defaultVoiceId }          앱이 시작할 때 "서버에 키가 있나" 확인
   POST { text, voiceId?, modelId?, timestamps? } → 글자별 시각이 든 JSON { audio_base64, alignment, … }
        (timestamps:false 이면 audio/mpeg 그대로). 실패하면 ElevenLabs의 오류 JSON을 그대로 돌려줘 앱이 이유를 보여 준다 */
import { env, json, readBody, elevenKey, elevenFetch } from './_lib.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method === 'GET') return json(res, 200, { configured: !!elevenKey(), defaultVoiceId: env('ELEVENLABS_VOICE_ID') });
  if (req.method !== 'POST') return json(res, 405, { error: 'GET 또는 POST' });
  if (!elevenKey()) return json(res, 503, { detail: { status: 'not_configured', message: 'ELEVENLABS_API_KEY가 설정되지 않았어요' } });
  const b = readBody(req);
  const text = String(b.text || '').trim().slice(0, 2000);
  if (!text) return json(res, 400, { detail: { status: 'empty_text', message: 'text가 비어 있어요' } });
  const voiceId = String(b.voiceId || env('ELEVENLABS_VOICE_ID') || 'EXAVITQu4vr4xnSDxMaL');
  const model = String(b.modelId || env('ELEVENLABS_MODEL') || 'eleven_multilingual_v2');
  const withTs = b.timestamps !== false;
  let r;
  try {
    r = await elevenFetch(`/v1/text-to-speech/${encodeURIComponent(voiceId)}${withTs ? '/with-timestamps' : ''}?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, model_id: model }) });
  } catch (err) { return json(res, 502, { detail: { status: 'upstream', message: 'ElevenLabs에 연결하지 못했어요: ' + err.message } }); }
  const cost = r.headers.get('character-cost'); // 실제 차감된 크레딧 (있을 때만)
  if (cost) { res.setHeader('character-cost', cost); res.setHeader('Access-Control-Expose-Headers', 'character-cost'); }
  if (!r.ok) { const j = await r.json().catch(() => null); return json(res, r.status, j || { detail: { status: 'http_' + r.status, message: 'HTTP ' + r.status } }); }
  if (withTs) return json(res, 200, await r.json());
  const buf = Buffer.from(await r.arrayBuffer());
  res.statusCode = 200; res.setHeader('Content-Type', 'audio/mpeg'); res.setHeader('Cache-Control', 'no-store'); res.end(buf);
}
