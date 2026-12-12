/* api/_lib.js — /api 함수들이 같이 쓰는 도우미 (밑줄로 시작하는 파일은 API 경로가 되지 않는다)
   환경변수는 Vercel 대시보드 → Settings → Environment Variables 에서 넣는다 (.env.example 참고) */

export const env = (key, fallback = '') => String(process.env[key] || fallback).trim();

/* JSON 응답 (캐시 금지) */
export function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

/* 요청 본문 — Vercel이 JSON을 미리 풀어 req.body에 넣어 주지만, 문자열로 올 때도 있어 둘 다 처리 */
export function readBody(req) {
  const b = req.body;
  if (b && typeof b === 'object') return b;
  if (typeof b === 'string') { try { return JSON.parse(b); } catch { return {}; } }
  return {};
}

/* 외부 API 오류 본문을 사람이 읽을 메시지로 */
export async function errMsg(r) {
  const j = await r.json().catch(() => null);
  const m = j && (j.error && (j.error.message || j.error)) || (j && j.detail && (j.detail.message || j.detail));
  return m ? String(m) : 'HTTP ' + r.status;
}

/* ── ElevenLabs ── */
export const ELEVEN_BASE = 'https://api.elevenlabs.io';
export function elevenKey() { return env('ELEVENLABS_API_KEY'); }
export async function elevenFetch(path, init = {}) {
  const key = elevenKey(); if (!key) throw new Error('ELEVENLABS_API_KEY가 설정되지 않았어요');
  return fetch(ELEVEN_BASE + path, { ...init, headers: { 'xi-api-key': key, ...(init.headers || {}) } });
}

/* ── AI 회사 (Anthropic · OpenAI · Gemini) — 앱(index.html)의 브라우저 호출과 같은 요청 형식 ── */
export const AI_PROVIDERS = ['anthropic', 'openai', 'gemini'];
export const AI_ENV = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY' };
export const AI_DEFAULT_MODEL = { anthropic: 'claude-sonnet-5', openai: 'gpt-5.6-terra', gemini: 'gemini-3.8-flash' };
export const isTextModel = id => /^(gpt-|o\d|claude|gemini)/.test(id) && !/(image|realtime|tts|transcribe|embedding|whisper|live|daybreak|cyber|rosalind|omni|audio|robotics|translate|computer-use|deep-research|antigravity|search|moderation|instruct|banana|veo|lyria)/i.test(id);

export function aiProviders() { return Object.fromEntries(AI_PROVIDERS.map(p => [p, !!env(AI_ENV[p])])); }
export function aiDefaultProvider(providers = aiProviders()) {
  const want = env('AI_PROVIDER').toLowerCase();
  if (providers[want]) return want;
  return AI_PROVIDERS.find(p => providers[p]) || '';
}
export function aiModelFor(provider, requested) {
  return String(requested || env(`AI_MODEL_${provider.toUpperCase()}`) || AI_DEFAULT_MODEL[provider]);
}

export async function callProvider(provider, model, prompt) {
  const key = env(AI_ENV[provider]); if (!key) throw new Error(`${provider} 키가 설정되지 않았어요`);
  if (provider === 'anthropic') {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 2500, messages: [{ role: 'user', content: prompt }] }) });
    if (!r.ok) throw new Error(await errMsg(r));
    const j = await r.json(); return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
  }
  if (provider === 'openai') {
    const body = { model, input: prompt, max_output_tokens: 2500 }; if (/^(gpt-5|gpt-6|o\d)/.test(model)) body.reasoning = { effort: 'low' };
    const r = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await errMsg(r));
    const j = await r.json(); return (j.output || []).flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('\n');
  }
  if (provider === 'gemini') {
    const body = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } };
    if (/^gemini-[3-9]/.test(model)) body.generationConfig.thinkingConfig = { thinkingLevel: 'low' };
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await errMsg(r));
    const j = await r.json(); const c = (j.candidates || [])[0]; return ((c && c.content && c.content.parts) || []).map(x => x.text || '').join('\n');
  }
  throw new Error('알 수 없는 AI 회사');
}

export async function listModels(provider) {
  const key = env(AI_ENV[provider]); if (!key) throw new Error(`${provider} 키가 설정되지 않았어요`);
  let r, ids = [];
  if (provider === 'anthropic') { r = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } }); if (!r.ok) throw new Error(await errMsg(r)); ids = ((await r.json()).data || []).map(m => m.id); }
  else if (provider === 'openai') { r = await fetch('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${key}` } }); if (!r.ok) throw new Error(await errMsg(r)); ids = ((await r.json()).data || []).map(m => m.id); }
  else { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } }); if (!r.ok) throw new Error(await errMsg(r)); ids = ((await r.json()).models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => String(m.name || '').replace(/^models\//, '')); }
  return ids.filter(isTextModel).sort();
}

/* ── 프롬프트 (index.html과 같은 문구) ── */
const strip = s => String(s || '').replace(/(\s*\/\s*)+/g, ' ').replace(/\s+/g, ' ').trim();
const avoidLines = existing => Array.isArray(existing) && existing.length ? `\nDo NOT repeat or closely paraphrase these sentences the learner already has:\n${existing.map(x => `- ${x}`).join('\n')}\n` : '';

export function contextPrompt(english, meaning, existing) {
  return `You are helping a Korean office worker practice business English.
Expression: "${strip(english)}"${meaning ? `\nIts meaning in Korean: "${meaning}"` : ''}
${avoidLines(existing)}
Give two lists:
1) "before": three different things another person might say or ask right BEFORE this expression — situations where this expression is the natural reply.
2) "after": three different things the other person might naturally say right AFTER hearing this expression.

Rules: natural spoken business English (meetings, chat, email, hallway), each under 12 words, three clearly different situations per list, no numbering. Give a natural Korean translation for each line.
Return ONLY this JSON, nothing else:
{"before":[{"en":"...","ko":"..."},{"en":"...","ko":"..."},{"en":"...","ko":"..."}],"after":[{"en":"...","ko":"..."},{"en":"...","ko":"..."},{"en":"...","ko":"..."}]}`;
}
export function contextMorePrompt(english, meaning, group, existing) {
  const what = group === 'before'
    ? 'three different things another person might say or ask right BEFORE this expression — situations where this expression is the natural reply'
    : 'three different things the other person might naturally say right AFTER hearing this expression';
  return `You are helping a Korean office worker practice business English.
Expression: "${strip(english)}"${meaning ? `\nIts meaning in Korean: "${meaning}"` : ''}
${avoidLines(existing)}
Give ${what}.
Rules: natural spoken business English (meetings, chat, email, hallway), each under 12 words, three clearly different situations, no numbering. Give a natural Korean translation for each line.
Return ONLY this JSON, nothing else:
{"items":[{"en":"...","ko":"..."},{"en":"...","ko":"..."},{"en":"...","ko":"..."}]}`;
}
export function contextFillPrompt(english, meaning, group, en, ko) {
  const role = group === 'before' ? 'something the other person says right BEFORE the expression (the expression is the reply to it)' : 'something the other person says right AFTER hearing the expression';
  return `You are helping a Korean office worker practice business English.
Expression: "${strip(english)}"${meaning ? ` (Korean: "${meaning}")` : ''}
The learner is adding a line that is ${role}.
${en ? `English line: "${en}"\nGive a natural Korean translation.` : `Korean line: "${ko}"\nGive a natural spoken business-English sentence (under 12 words) with the same meaning.`}
Return ONLY this JSON, nothing else: {"en":"...","ko":"..."}`;
}
export function parseContextJSON(text) {
  try {
    const m = String(text).replace(/```json|```/g, '').match(/\{[\s\S]*\}/); if (!m) return null;
    const j = JSON.parse(m[0]);
    const clean = arr => (Array.isArray(arr) ? arr : []).filter(x => x && typeof x.en === 'string' && x.en.trim()).slice(0, 3).map(x => ({ en: x.en.trim(), ko: String(x.ko || '').trim() }));
    const before = clean(j.before), after = clean(j.after);
    return before.length && after.length ? { before, after } : null;
  } catch { return null; }
}
export function parseItemsJSON(text) {
  try {
    const m = String(text).replace(/```json|```/g, '').match(/\{[\s\S]*\}/); if (!m) return null;
    const j = JSON.parse(m[0]); const arr = Array.isArray(j.items) ? j.items : (j.en ? [j] : []);
    const out = arr.filter(x => x && typeof x.en === 'string' && x.en.trim()).map(x => ({ en: x.en.trim(), ko: String(x.ko || '').trim() }));
    return out.length ? out : null;
  } catch { return null; }
}

/* ── 문장 늘리기 (index.html의 expandPrompt·extendPrompt·expFillPrompt와 같은 문구) ── */
export function expandPrompt(english, meaning) {
  return `You are helping a Korean office worker practice business English with "sentence expanding" (문장 늘리기).
Base sentence: "${strip(english)}"${meaning ? ` (Korean: "${meaning}")` : ''}

Build the sentence up step by step in 3 or 4 steps. Each step keeps everything from the previous step and adds exactly ONE new chunk (a phrase or a clause) somewhere natural — for example a time/place phrase, a reason (because), a contrast (although / even though), a purpose (to …), a result (so … / so ~ that), a relative clause (which / that / where), manner (with + noun, -ing), a comparison (more … than), a condition (if), "as if", "not only … but also", "the more …, the more …".
Keep it natural spoken business English. The final sentence must stay under 35 words.
For each step give:
- "en": the full sentence at that step
- "added": the exact new chunk, copied character-for-character as it appears in "en"
- "tag": a short grammar label in Korean-textbook style, e.g. "after + 명사", "because + 절", "관계대명사 which", "so ~ that", "with + 목적어 + -ing"
- "note": a short Korean note on what information it adds, e.g. "시간 정보 추가 (~한 후에)"
- "ko": a natural Korean translation of the full sentence
Return ONLY this JSON, nothing else:
{"steps":[{"en":"...","added":"...","tag":"...","note":"...","ko":"..."},{"en":"...","added":"...","tag":"...","note":"...","ko":"..."},{"en":"...","added":"...","tag":"...","note":"...","ko":"..."}]}`;
}
export function extendPrompt(english, meaning, lastEn, usedTags) {
  return `You are helping a Korean office worker practice business English with "sentence expanding" (문장 늘리기).
Base expression: "${strip(english)}"${meaning ? ` (Korean: "${meaning}")` : ''}
Current sentence: "${lastEn}"${usedTags && usedTags.length ? `\nChunk types already used (choose a different one): ${usedTags.join(', ')}` : ''}

Add exactly ONE more natural chunk (a phrase or a clause) to the current sentence, keeping every existing word. Stay under 40 words, natural spoken business English.
Give "en" (the new full sentence), "added" (the exact new chunk as it appears in "en"), "tag" (short Korean-textbook grammar label like "because + 절"), "note" (short Korean note on what it adds), "ko" (natural Korean translation of the full sentence).
Return ONLY this JSON, nothing else: {"steps":[{"en":"...","added":"...","tag":"...","note":"...","ko":"..."}]}`;
}
export function expFillPrompt(english, meaning, prevEn, en) {
  return `You are helping a Korean office worker practice business English with "sentence expanding" (문장 늘리기).
Base expression: "${strip(english)}"${meaning ? ` (Korean: "${meaning}")` : ''}
Previous step: "${prevEn || strip(english)}"
New step written by the learner: "${en}"

Describe the new step: "added" (the exact chunk that is new compared with the previous step, copied as it appears in the new step), "tag" (short Korean-textbook grammar label like "after + 명사", "because + 절", "관계대명사 which"), "note" (short Korean note on what information it adds, e.g. "이유 추가 (~하기 때문에)"), "ko" (natural Korean translation of the new step). Return "en" unchanged.
Return ONLY this JSON, nothing else: {"steps":[{"en":"...","added":"...","tag":"...","note":"...","ko":"..."}]}`;
}
export function parseStepsJSON(text) {
  const clean = arr => arr.filter(x => x && typeof x.en === 'string' && x.en.trim()).map(x => ({ en: x.en.trim(), added: String(x.added || '').trim(), tag: String(x.tag || '').trim(), note: String(x.note || '').trim(), ko: String(x.ko || '').trim() }));
  const s = String(text).replace(/```json|```/g, '');
  try {
    const m = s.match(/\{[\s\S]*\}/); if (m) { const j = JSON.parse(m[0]); const out = clean(Array.isArray(j.steps) ? j.steps : (j.en ? [j] : [])); if (out.length) return out; }
  } catch { /* 잘린 JSON → 완성된 단계만 건진다 */ }
  const out = [];
  for (const m of s.matchAll(/\{[^{}]*"en"\s*:\s*"(?:[^"\\]|\\.)*"[^{}]*\}/g)) { try { out.push(JSON.parse(m[0])); } catch { /* 무시 */ } }
  const got = clean(out); return got.length ? got : null;
}
export const COMPACT_HINT = '\n\nIMPORTANT: your previous answer was too long or not valid JSON. Answer again with ONLY the JSON object, exactly 3 steps, each "note" under 12 Korean characters, no explanations.';

/* ── 사이트 잠금(appGate) — middleware.js와 /api/db가 같은 규칙을 쓴다 ──
   2026-12-12: anon 키로는 settings를 읽을 수 없어(권한 회수) 서버 키로 읽는다. 키는 여기(서버)에만 있다.
   readAppGate()의 반환값: 객체 = 잠금 설정 있음 · null = 설정한 적 없음(잠그지 않음) · undefined = 읽지 못함(모름) */
const GATE_SALT = 'mylingo-gate';
const GATE_COOKIE = 'mylingo_auth';
const GATE_CACHE_MS = Number(process.env.GATE_CACHE_MS || 30000);
let gateCache = { at: 0, gate: undefined };

async function shaHex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function readAppGate() {
  const url = env('SUPABASE_URL').replace(/\/+$/, ''), key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return undefined;
  if (gateCache.gate !== undefined && Date.now() - gateCache.at < GATE_CACHE_MS) return gateCache.gate;
  try {
    const r = await fetch(`${url}/rest/v1/settings?select=value&key=eq.appGate`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!r.ok) return undefined; // 읽지 못함 — 부르는 쪽이 안전하게 판단한다
    const rows = await r.json();
    const v = Array.isArray(rows) && rows[0] ? rows[0].value : null;
    gateCache = { at: Date.now(), gate: v && typeof v === 'object' ? v : null };
    return gateCache.gate;
  } catch { return undefined; }
}

/* 잠금 방식: off(잠그지 않음) · app(앱에서 정한 비밀번호) · env(환경변수 APP_PASSWORD) */
export function gateMode(gate) {
  if (!gate) return 'off';
  if (['off', 'app', 'env'].includes(gate.mode)) return gate.mode;
  return gate.enabled ? (gate.hash ? 'app' : 'env') : 'off';
}

/* 요청에 유효한 잠금 쿠키가 있는지 — middleware.js가 발급한 것과 같은 계산 */
export async function hasGateCookie(req) {
  const gate = await readAppGate();
  if (gate === undefined) return { unknown: true, ok: false };
  const mode = gateMode(gate);
  if (mode === 'off') return { locked: false, ok: true };
  const hash = mode === 'app' ? String((gate && gate.hash) || '') : (env('APP_PASSWORD') ? await shaHex(env('APP_PASSWORD') + '|' + GATE_SALT) : '');
  if (!hash) return { locked: false, ok: true }; // 쓸 비밀번호가 없으면 잠그지 않는다 (middleware.js와 같은 규칙)
  const want = await shaHex(hash + '|cookie');
  const cookies = String(req.headers.cookie || '').split(';').map(s => s.trim());
  return { locked: true, ok: cookies.includes(`${GATE_COOKIE}=${want}`) };
}
