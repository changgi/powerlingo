/* api.js — 자료 가져오기
   원문(Gutenberg)·LibriVox·Standard Ebooks·사전은 CORS/UA 문제로 /api/ext 를 거친다.
   Simple Wikipedia 는 CORS 가 열려 있어 브라우저가 직접 부른다(origin=*). */

const TIMEOUT = 20000;
const withTimeout = async (url, opts = {}, ms = TIMEOUT) => {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal });
    if (!r.ok) {
      let msg = `HTTP ${r.status}`;
      try { const j = await r.json(); if (j && j.error) msg = j.error; } catch { /* 본문이 JSON 이 아닐 수 있다 */ }
      const err = new Error(msg);
      err.status = r.status;
      throw err;
    }
    return r;
  } finally {
    clearTimeout(timer);
  }
};

const getJSON = async (url, ms) => (await withTimeout(url, {}, ms)).json();

export const proxy = async (params, ms) => {
  const u = new URL('/api/ext', location.origin);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') u.searchParams.set(k, v);
  return getJSON(u.toString(), ms);
};

/* ── Project Gutenberg ─────────────────────────────────────────────────── */
export const searchGutenberg = (q, page = 1) => proxy({ r: 'search', q, page });
export const getText = id => proxy({ r: 'text', id }, 30000);

/* ── LibriVox ──────────────────────────────────────────────────────────── */
export const getLibrivox = ({ id, q }) => proxy({ r: 'librivox', id, q });

/* ── Standard Ebooks ───────────────────────────────────────────────────── */
export const getStandardEbook = slug => proxy({ r: 'se', slug });

/* ── 사전·번역 ─────────────────────────────────────────────────────────── */
export const getDefinition = word => proxy({ r: 'dict', q: word });
export const getKoreanGloss = word => proxy({ r: 'ko', q: word });
export const translateSentence = text => proxy({ r: 'tr', q: text }, 25000);

/* ── Simple Wikipedia ──────────────────────────────────────────────────── */
const WIKI = 'https://simple.wikipedia.org/w/api.php';
export const wikiSearch = async (q) => {
  const u = new URL(WIKI);
  u.search = new URLSearchParams({
    action: 'query', list: 'search', srsearch: q, srlimit: '8',
    format: 'json', origin: '*', srprop: 'snippet', // nextsast:ignore KR-GOV-KISA-CORS-001 — 위키백과 JSONP 파라미터(우리 서버 CORS 아님)
  }).toString();
  const j = await getJSON(u.toString());
  return (j?.query?.search || []).map(x => ({
    title: x.title,
    snippet: String(x.snippet || '').replace(/<[^>]+>/g, ''),
  }));
};

export const wikiArticle = async (title) => {
  const u = new URL(WIKI);
  u.search = new URLSearchParams({
    action: 'query', prop: 'extracts', explaintext: '1', redirects: '1',
    titles: title, format: 'json', origin: '*', // nextsast:ignore KR-GOV-KISA-CORS-001 — 위키백과 JSONP 파라미터(우리 서버 CORS 아님)
  }).toString();
  const j = await getJSON(u.toString());
  const pages = j?.query?.pages || {};
  const first = Object.values(pages)[0];
  if (!first || first.missing !== undefined || !first.extract) return null;
  return { title: first.title || title, text: first.extract };
};

export const wikiSummary = async (title) => {
  const u = `https://simple.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  const j = await getJSON(u);
  return {
    title: j.title,
    extract: j.extract || '',
    thumb: j.thumbnail?.source || '',
    description: j.description || '',
  };
};

export const wikiRandom = async () => {
  const u = new URL(WIKI);
  u.search = new URLSearchParams({ action: 'query', list: 'random', rnnamespace: '0', rnlimit: '1', format: 'json', origin: '*' }).toString(); // nextsast:ignore KR-GOV-KISA-CORS-001 — 위키백과 JSONP 파라미터(우리 서버 CORS 아님)
  const j = await getJSON(u.toString());
  return j?.query?.random?.[0]?.title || '';
};
