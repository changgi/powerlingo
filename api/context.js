/* /api/context — AI로 '대화 속에서 써 보기' 문장 만들기 (서버 키: ANTHROPIC_API_KEY · OPENAI_API_KEY · GEMINI_API_KEY 중 있는 것)
   GET                       → { configured, providers: {anthropic,openai,gemini}, provider(기본 회사), models(환경변수 기본 모델) }
   GET ?list=openai          → { models: [...] }  그 회사의 모델 목록
   POST { english, meaning, provider?, model?, kind?, … }
        kind 'full' (기본)        → { before:[{en,ko}×3], after:[…], provider, model }      '대화 속에서 써 보기' 전체
        kind 'more' | 'fill'      → { items:[{en,ko}…], provider, model }                  그룹에 3개 더 / 빈 칸 채우기 (group, existing, en, ko)
        kind 'expand' | 'extend' | 'expfill' → { steps:[{en,added,tag,note,ko}…], provider, model }   '문장 늘리기' 전체 / 한 단계 더(lastEn, usedTags) / 내 단계 설명(prevEn, en) */
import { env, json, readBody, aiProviders, aiDefaultProvider, aiModelFor, callProvider, listModels, contextPrompt, contextMorePrompt, contextFillPrompt, parseContextJSON, parseItemsJSON, expandPrompt, extendPrompt, expFillPrompt, parseStepsJSON, COMPACT_HINT } from './_lib.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  const providers = aiProviders(), def = aiDefaultProvider(providers);
  if (req.method === 'GET') {
    const list = String((req.query && req.query.list) || '').toLowerCase();
    if (list) {
      if (!providers[list]) return json(res, 400, { error: `${list} 키가 설정되지 않았어요` });
      try { return json(res, 200, { models: await listModels(list) }); } catch (err) { return json(res, 502, { error: err.message }); }
    }
    return json(res, 200, { configured: !!def, providers, provider: def,
      models: { anthropic: env('AI_MODEL_ANTHROPIC'), openai: env('AI_MODEL_OPENAI'), gemini: env('AI_MODEL_GEMINI') } });
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'GET 또는 POST' });
  const b = readBody(req);
  const provider = providers[String(b.provider || '').toLowerCase()] ? String(b.provider).toLowerCase() : def;
  if (!provider) return json(res, 503, { error: 'AI 키가 설정되지 않았어요 (ANTHROPIC_API_KEY · OPENAI_API_KEY · GEMINI_API_KEY 중 하나)' });
  const english = String(b.english || '').trim(); if (!english) return json(res, 400, { error: 'english가 비어 있어요' });
  // 입력 상한 — 긴 문장은 프롬프트·비용을 키우고 앱의 카드에도 맞지 않는다
  if (english.length > 300) return json(res, 400, { error: `english가 너무 길어요 (300자 이내, 지금 ${english.length}자)` });
  const meaning = String(b.meaning || '').trim().slice(0, 500), model = aiModelFor(provider, b.model);
  const kind = ['more', 'fill', 'expand', 'extend', 'expfill'].includes(b.kind) ? b.kind : 'full';
  const group = b.group === 'after' ? 'after' : 'before';
  const existing = Array.isArray(b.existing) ? b.existing.map(x => String(x).slice(0, 300)).slice(0, 40) : [];
  const usedTags = Array.isArray(b.usedTags) ? b.usedTags.map(x => String(x).slice(0, 60)).slice(0, 20) : [];
  const prompt = kind === 'more' ? contextMorePrompt(english, meaning, group, existing)
    : kind === 'fill' ? contextFillPrompt(english, meaning, group, String(b.en || '').trim(), String(b.ko || '').trim())
    : kind === 'expand' ? expandPrompt(english, meaning)
    : kind === 'extend' ? extendPrompt(english, meaning, String(b.lastEn || '').trim() || english, usedTags)
    : kind === 'expfill' ? expFillPrompt(english, meaning, String(b.prevEn || '').trim(), String(b.en || '').trim())
    : contextPrompt(english, meaning, existing);
  // 고른 회사부터 시도하고, 키·한도 오류면 키가 있는 다른 회사로 넘어간다
  const order = [provider, ...Object.keys(providers).filter(p => p !== provider && providers[p])];
  let used = provider, usedModel = model, text = null, firstErr = null;
  for (const p of order) {
    const m = p === provider ? model : aiModelFor(p);
    try { text = await callProvider(p, m, prompt); used = p; usedModel = m; break; }
    catch (err) {
      const msg = String(err.message || err); if (!firstErr) firstErr = `${p}: ${msg}`;
      if (!/invalid x-api-key|authentication|incorrect api key|invalid api key|api key not valid|api_key_invalid|permission_denied|insufficient_quota|credit balance|billing|rate_limit|resource_exhausted|quota|\[40[13]\]|\[429\]/i.test(msg)) return json(res, 502, { error: msg, provider: p, model: m });
    }
  }
  if (text == null) return json(res, 502, { error: `AI 키가 거부됐거나 한도가 부족해요 — ${firstErr}. Vercel 환경변수의 키를 확인하세요`, provider, model });
  const parse = t => kind === 'full' ? parseContextJSON(t) : /^exp/.test(kind) || kind === 'extend' ? parseStepsJSON(t) : parseItemsJSON(t);
  let parsed = parse(text);
  if (!parsed) { try { parsed = parse(await callProvider(used, usedModel, prompt + COMPACT_HINT)); } catch { parsed = null; } } // 답이 잘렸거나 JSON이 아니면 짧게 한 번 더
  if (!parsed) return json(res, 502, { error: 'AI 답을 읽지 못했어요 (JSON 형식이 아니거나 잘림) — 다시 시도하거나 AI_MODEL_* 환경변수로 다른 모델을 골라 보세요', provider: used, model: usedModel });
  if (kind === 'full') return json(res, 200, { ...parsed, provider: used, model: usedModel });
  if (/^exp/.test(kind) || kind === 'extend') return json(res, 200, { steps: parsed, provider: used, model: usedModel });
  return json(res, 200, { items: parsed, provider: used, model: usedModel });
}
