/* GET /api/ext — 「파워링고 확장판」이 쓰는 공개 자료 연결 통로.

   왜 서버를 거치나
     · Project Gutenberg 원문(pgXXXX.txt)·LibriVox 목차는 CORS 헤더를 주지 않아 브라우저가 직접 읽지 못한다.
     · Gutendex·dictionaryapi.dev 는 수집기(User-Agent)에 따라 403 을 주기도 한다. 여기서는 브라우저 UA 로 대신 부른다.
   무엇을 지키나
     · 주소는 아래 화이트리스트만. 사용자가 준 값을 그대로 URL 에 넣지 않고 형식(숫자·짧은 검색어·슬러그)을 검사한 뒤 조립한다.
     · 키·비밀값은 쓰지 않는다. Supabase·ElevenLabs·AI 키는 이 함수와 무관하다.
   응답
     · 모두 JSON. 원문은 PG 머리말/꼬리말을 걷어 낸 본문만 돌려준다.
     · 공개 자료라 오래 캐시한다(s-maxage). 실패는 4xx/5xx + { error } 로 이유를 남긴다. */

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
const TIMEOUT_MS = 15000;

const send = (res, status, body, cache = 'no-store') => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
};

async function fetchText(url, ms = TIMEOUT_MS) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, {
      signal: ctl.signal,
      headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml,application/json,text/plain,*/*' },
      redirect: 'follow',
    });
    const text = await r.text();
    return { ok: r.ok, status: r.status, text };
  } finally {
    clearTimeout(timer);
  }
}

const stripHtml = s => String(s || '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<\/p>/gi, ' ')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ')
  .trim();

/* ── Project Gutenberg 본문 ───────────────────────────────────────────────
   *** START OF THE PROJECT GUTENBERG EBOOK … *** 앞뒤의 이용 안내문을 걷어 낸다. */
function gutenbergBody(raw) {
  let t = String(raw || '').replace(/\r\n?/g, '\n');
  const startRe = /\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i;
  const endRe = /\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i;
  const s = t.search(startRe);
  if (s >= 0) t = t.slice(t.indexOf('\n', s) + 1);
  const e = t.search(endRe);
  if (e >= 0) t = t.slice(0, e);
  return t.replace(/\n{3,}/g, '\n\n').trim();
}

/* ── Gutendex 검색 ────────────────────────────────────────────────────────
   https://gutendex.com/books/?search=… — 저작권 만료 원서 메타데이터(공개 JSON) */
function slimBook(b) {
  const f = b.formats || {};
  return {
    id: b.id,
    title: stripHtml(b.title),
    authors: (b.authors || []).map(a => stripHtml(a.name)).filter(Boolean),
    subjects: (b.subjects || []).slice(0, 3).map(stripHtml),
    languages: b.languages || [],
    downloads: b.download_count || 0,
    cover: f['image/jpeg'] || '',
    text: f['text/plain; charset=utf-8'] || f['text/plain; charset=us-ascii'] || f['text/plain'] || '',
    html: f['text/html'] || '',
  };
}

async function gutendexSearch(q, page) {
  const u = new URL('https://gutendex.com/books/');
  if (q) u.searchParams.set('search', q);
  if (page > 1) u.searchParams.set('page', String(page));
  const r = await fetchText(u.toString(), 7000);
  if (!r.ok) throw new Error(`Gutendex HTTP ${r.status}`);
  const j = JSON.parse(r.text);
  const books = (j.results || []).map(slimBook).filter(b => !b.languages.length || b.languages.includes('en'));
  return { count: j.count || books.length, next: j.next || null, books };
}

/* Gutendex 가 응답하지 않을 때: Gutenberg 자체 검색 결과 HTML 을 읽는다.
   결과 구조가 단순해서(책 한 권 = li.booklink 하나) 정규식으로 안전하게 뽑을 수 있다. */
async function gutenbergHtmlSearch(q) {
  const u = `https://www.gutenberg.org/ebooks/search/?query=${encodeURIComponent(q)}&submit_search=Go`;
  const r = await fetchText(u, 18000);
  if (!r.ok) throw new Error(`Gutenberg search HTTP ${r.status}`);
  const books = [];
  const blockRe = /<li class="booklink">([\s\S]*?)<\/li>/g;
  let m;
  while ((m = blockRe.exec(r.text)) && books.length < 32) {
    const b = m[1];
    const id = (b.match(/href="\/ebooks\/(\d+)"/) || [])[1];
    if (!id) continue;
    const title = stripHtml((b.match(/<span class="title">([\s\S]*?)<\/span>/) || [])[1] || '');
    const author = stripHtml((b.match(/<span class="subtitle">([\s\S]*?)<\/span>/) || [])[1] || '');
    const extra = stripHtml((b.match(/<span class="extra">([\s\S]*?)<\/span>/) || [])[1] || '');
    const downloads = Number((extra.match(/([\d,]+)\s*downloads/i) || [])[1]?.replace(/,/g, '') || 0);
    if (!title) continue;
    books.push({
      id: Number(id), title, authors: author ? [author] : [], subjects: [], languages: ['en'],
      downloads, cover: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`, text: '',
    });
  }
  return { count: books.length, next: null, books };
}

/* ── LibriVox ─────────────────────────────────────────────────────────────
   https://librivox.org/api/feed/audiobooks/ — 공개 피드. sections[].listen_url 이 실제 낭독 파일(archive.org)이다. */
function slimLibrivox(b) {
  return {
    id: b.id,
    title: stripHtml(b.title),
    description: stripHtml(b.description || ''),
    language: b.language || '',
    copyright: b.copyright_year || '',
    sections: Number(b.num_sections || 0),
    totaltime: b.totaltime || '',
    totalsecs: Number(b.totaltimesecs || 0),
    authors: (b.authors || []).map(a => stripHtml(`${a.first_name || ''} ${a.last_name || ''}`)),
    urlLibrivox: b.url_librivox || '',
    urlArchive: b.url_iarchive || '',
    urlText: b.url_text_source || '',
    chapters: (b.sections || []).map(s => ({
      n: Number(s.section_number || 0),
      title: stripHtml(s.title || `Section ${s.section_number || ''}`),
      url: s.listen_url || '',
      seconds: Number(s.playtime || 0),
    })).filter(c => c.url),
  };
}

async function librivox(params) {
  const u = new URL('https://librivox.org/api/feed/audiobooks/');
  if (params.id) {
    u.searchParams.set('id', params.id);
    u.searchParams.set('extended', '1');
  } else {
    u.searchParams.set('title', params.q);
    u.searchParams.set('limit', String(params.limit || 12));
    u.searchParams.set('fields', 'id,title,description,authors,language,totaltime,num_sections,url_librivox,url_iarchive,url_text_source,copyright_year');
  }
  u.searchParams.set('format', 'json');
  const r = await fetchText(u.toString());
  if (r.status === 404) return { books: [] };
  if (!r.ok) throw new Error(`LibriVox HTTP ${r.status}`);
  let j;
  try { j = JSON.parse(r.text); } catch { return { books: [] }; }
  if (j.error) return { books: [] };
  return { books: (j.books || []).map(slimLibrivox) };
}

/* ── Standard Ebooks ──────────────────────────────────────────────────────
   OPDS 피드는 현재 인증을 요구하므로(401), 책 페이지의 메타 태그(schema:abstract·og:image)를 읽어 카드용 정보만 만든다. */
async function standardEbook(slug) {
  const url = `https://standardebooks.org/ebooks/${slug}`;
  const r = await fetchText(url);
  if (!r.ok) throw new Error(`Standard Ebooks HTTP ${r.status}`);
  const html = r.text;
  const meta = (prop) => {
    const m = html.match(new RegExp(`<meta[^>]*content="([^"]*)"[^>]*property="${prop}"`, 'i'))
      || html.match(new RegExp(`<meta[^>]*property="${prop}"[^>]*content="([^"]*)"`, 'i'));
    return m ? m[1] : '';
  };
  const ogTitle = stripHtml(meta('og:title')).replace(/\s*-\s*Free ebook download\s*$/i, '');
  const m = ogTitle.match(/^(.*?),\s*by\s*(.*)$/);
  const cover = meta('og:image');
  const abstract = meta('schema:abstract');
  return {
    slug,
    url,
    title: m ? m[1].trim() : ogTitle,
    author: m ? m[2].trim() : '',
    description: stripHtml(abstract),
    cover: cover.startsWith('http') ? cover : (cover ? `https://standardebooks.org${cover}` : ''),
  };
}

/* ── 사전(dictionaryapi.dev) ─────────────────────────────────────────────
   품사·영어 뜻·예문·동의어. 한국어 뜻은 앱의 내장 사전과 한국어 위키낱말사전이 맡는다. */
async function dictionary(word) {
  const r = await fetchText(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  if (!r.ok) return { entries: [] };
  let j;
  try { j = JSON.parse(r.text); } catch { return { entries: [] }; }
  if (!Array.isArray(j)) return { entries: [] };
  const entries = [];
  for (const e of j.slice(0, 3)) {
    const phonetics = (e.phonetics || []).find(p => p.text) || {};
    for (const m of (e.meanings || []).slice(0, 3)) {
      entries.push({
        word: e.word || word,
        phonetic: e.phonetic || phonetics.text || '',
        audio: (e.phonetics || []).find(p => p.audio)?.audio || '',
        pos: m.partOfSpeech || '',
        definitions: (m.definitions || []).slice(0, 2).map(d => ({ def: d.definition || '', example: d.example || '' })),
        synonyms: (m.synonyms || []).slice(0, 6),
      });
    }
  }
  return { entries: entries.slice(0, 4) };
}

/* ── 한국어 위키낱말사전 ────────────────────────────────────────────────
   영어 표제어의 한국어 뜻풀이가 있으면 첫 문단만 뽑는다. (CORS 가 열려 있어 브라우저가 직접 불러도 되지만, 막힐 때를 대비한다) */
async function wiktionary(word) {
  const u = new URL('https://ko.wiktionary.org/w/api.php');
  u.searchParams.set('action', 'parse');
  u.searchParams.set('page', word);
  u.searchParams.set('prop', 'wikitext');
  u.searchParams.set('format', 'json');
  u.searchParams.set('formatversion', '2');
  u.searchParams.set('origin', '*');
  const r = await fetchText(u.toString());
  if (!r.ok) return { lines: [] };
  let j;
  try { j = JSON.parse(r.text); } catch { return { lines: [] }; }
  const wt = j?.parse?.wikitext || '';
  if (!wt) return { lines: [] };
  /* 한국어판 위키낱말사전은 영어 표제어를 '== 영어 ==' 절에 담는다. 없으면 '한국어' 절을 본다. */
  const sec = wt.split(/^==\s*영어\s*==$/m)[1] || wt.split(/^==\s*한국어\s*==$/m)[1] || '';
  const lines = [];
  for (const line of sec.split('\n')) {
    const m = line.match(/^#(?![#*:])\s*(.+)$/);
    if (!m) continue;
    const clean = m[1]
      .replace(/\{\{[^}]*\}\}/g, ' ')
      .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2')
      .replace(/'''?/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^[:;·\-\s]+/, '')
      .trim();
    if (clean && clean.length > 1 && !/^[a-zA-Z]/.test(clean)) lines.push(clean.slice(0, 120));
    if (lines.length >= 3) break;
  }
  return { lines };
}

/* ── 문장 기계 번역(선택) ────────────────────────────────────────────────
   MyMemory 공개 엔드포인트. 한도에 걸리면 앱은 '번역을 못 받았다'고만 알리고 해설은 그대로 보여 준다. */
async function translate(q) {
  const u = new URL('https://api.mymemory.translated.net/get');
  u.searchParams.set('q', q.slice(0, 400));
  u.searchParams.set('langpair', 'en|ko');
  const r = await fetchText(u.toString());
  if (!r.ok) throw new Error(`translate HTTP ${r.status}`);
  let j;
  try { j = JSON.parse(r.text); } catch { throw new Error('translate parse'); }
  const out = (j?.responseData?.translatedText || '').trim();
  if (!out || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)) throw new Error('translate limit');
  return { text: out };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });
  const r = String((req.query && req.query.r) || '');
  const q = String((req.query && req.query.q) || '').trim().slice(0, 120);
  const id = String((req.query && req.query.id) || '');
  const page = Math.min(20, Math.max(1, Number((req.query && req.query.page) || 1) || 1));

  try {
    switch (r) {
      case 'search': {
        if (!q && page === 1) return send(res, 400, { error: '검색어가 필요해요' });
        let out;
        try {
          out = await gutendexSearch(q, page);
        } catch {
          out = { count: 0, next: null, books: [] };
        }
        if (!out.books.length) out = await gutenbergHtmlSearch(q);
        return send(res, 200, out, 'public, s-maxage=3600, stale-while-revalidate=86400');
      }
      case 'text': {
        if (!/^\d{1,7}$/.test(id)) return send(res, 400, { error: 'id 는 숫자여야 해요' });
        const urls = [
          `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
          `https://www.gutenberg.org/files/${id}/${id}-0.txt`,
          `https://www.gutenberg.org/files/${id}/${id}.txt`,
        ];
        let last = 0;
        for (const u of urls) {
          const out = await fetchText(u);
          last = out.status;
          if (out.ok && out.text.length > 200) {
            const text = gutenbergBody(out.text);
            if (text.length < 100) continue;
            return send(res, 200, { id: Number(id), chars: text.length, text }, 'public, s-maxage=86400, stale-while-revalidate=604800');
          }
        }
        return send(res, last === 404 ? 404 : 502, { error: `원문을 받지 못했어요 (HTTP ${last})` });
      }
      case 'librivox': {
        if (id && !/^\d{1,7}$/.test(id)) return send(res, 400, { error: 'id 는 숫자여야 해요' });
        if (!id && !q) return send(res, 400, { error: '검색어가 필요해요' });
        const out = await librivox({ id, q, limit: 12 });
        return send(res, 200, out, 'public, s-maxage=86400, stale-while-revalidate=604800');
      }
      case 'se': {
        const slug = String((req.query && req.query.slug) || '');
        if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(slug)) return send(res, 400, { error: 'slug 형식이 올바르지 않아요' });
        const out = await standardEbook(slug);
        return send(res, 200, out, 'public, s-maxage=86400, stale-while-revalidate=604800');
      }
      case 'dict': {
        if (!/^[a-zA-Z][a-zA-Z'’-]{0,40}$/.test(q)) return send(res, 400, { error: '단어가 필요해요' });
        const out = await dictionary(q);
        return send(res, 200, out, 'public, s-maxage=86400, stale-while-revalidate=604800');
      }
      case 'ko': {
        if (!/^[a-zA-Z][a-zA-Z'’-]{0,40}$/.test(q)) return send(res, 400, { error: '단어가 필요해요' });
        const out = await wiktionary(q);
        return send(res, 200, out, 'public, s-maxage=86400, stale-while-revalidate=604800');
      }
      case 'tr': {
        if (!q) return send(res, 400, { error: '문장이 필요해요' });
        const out = await translate(q);
        return send(res, 200, out, 'public, s-maxage=3600');
      }
      default:
        return send(res, 400, { error: '알 수 없는 요청이에요 (r=search|text|librivox|se|dict|ko|tr)' });
    }
  } catch (err) {
    const msg = err && err.name === 'AbortError' ? '자료 사이트 응답이 늦어 시간이 초과됐어요' : String((err && err.message) || err);
    return send(res, 502, { error: msg });
  }
}
