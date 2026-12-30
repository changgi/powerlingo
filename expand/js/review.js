/* review.js — 저장한 단어 복습
   ① 플래시카드: 앞면 낱말 → 뒤집어 뜻·예문·출처, 발음 듣기, '외웠어요 / 다시 볼게요'
   ② 퀴즈: 4지선다 뜻 맞추기 · 문맥 빈칸. 틀린 문제는 큐 끝으로 돌아와 다시 나온다.
   ③ 받아쓰기: 문장(또는 낱말)을 듣고 그대로 적는다 — 귀로 익히는 확인.
   범위(전체·오늘 복습·새 낱말·익힘)로 오늘 볼 것만 골라 복습한다.
   모든 기록은 이 브라우저에만 남는다(store.js 의 review·srs). */

import { t, lang } from './i18n.js';
import { words as wordStore, review as reviewStore, srs } from './store.js';
import { GLOSS, splitByWord, enGlossOf } from './lexicon.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z'’-]/g, '').replace(/\s+/g, ' ').trim();
/* 뜻(한국어)까지 살려 두는 비교용 — 낱말 정규화(norm)와 달리 글자를 지우지 않는다 */
const gnorm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

const shuffle = (arr) => {
  const a = arr.slice();
  // crypto.getRandomValues — Math.random 대신 (2026-12-18)
  const rnd = (n) => {
    const box = new Uint32Array(1);
    (globalThis.crypto || window.crypto).getRandomValues(box);
    return box[0] % n;
  };
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const speak = (text, rate = 0.9) => {
  if (!text || typeof speechSynthesis === 'undefined') return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = rate;
  const v = speechSynthesis.getVoices().find(x => /^en(-|_)/i.test(x.lang));
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
};

const speaker = (text, label) => {
  const b = el('button', 'icon-btn');
  b.type = 'button';
  b.setAttribute('aria-label', label || t('review.speak'));
  b.title = t('review.speak');
  b.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l4 3V7L7 10H4Z"/><path d="M15 9a4 4 0 0 1 0 6"/></svg>';
  b.addEventListener('click', () => speak(text));
  return b;
};

/* ── 범위(SRS) ──────────────────────────────────────────────────────────── */
const SCOPES = ['all', 'today', 'new', 'mastered'];
let curScope = 'all';

const keyOf = (w) => norm(w.w);

const wordsInScope = (scope) => {
  const all = wordStore.all();
  if (scope === 'today') return all.filter(w => { const k = keyOf(w); return !srs.isMastered(k) && (srs.isNew(k) || srs.isDueToday(k)); });
  if (scope === 'new') return all.filter(w => srs.isNew(keyOf(w)));
  if (scope === 'mastered') return all.filter(w => srs.isMastered(keyOf(w)));
  return all;
};

/* 복습 순서 — 오늘 볼 것(새 낱말·기한 지난 것)을 앞에 두고, 같은 무리 안에서는 섞는다 */
const dueFirst = (list) => {
  const hot = [], rest = [];
  for (const w of list) { const k = keyOf(w); (srs.isNew(k) || srs.isDueToday(k)) ? hot.push(w) : rest.push(w); }
  return [...shuffle(hot), ...shuffle(rest)];
};

/* ── 세션 ────────────────────────────────────────────────────────────── */
let session = null;
let sessionSig = '';

const makeSession = (mode, kind, scope) => {
  const pool = wordsInScope(scope);
  const s = {
    mode,
    kind: kind === 'blank' ? 'blank' : 'meaning',
    scope,
    i: 0, flipped: false, answered: false, picked: -1,
    right: 0, wrong: 0, streak: 0, best: 0, retries: {},
    deck: [], items: [], done: false,
    typed: '', checked: false, revealed: false, ratio: 0, slow: false, misses: [],
  };
  if (mode === 'card') s.deck = dueFirst(pool.filter(w => w.gloss || w.sentence || enGlossOf(w.w)));
  else if (mode === 'dictation') s.items = buildDictation(pool);
  else s.items = buildItems(pool, s.kind);
  return s;
};

/* ── 4지선다 보기 ────────────────────────────────────────────────────── */
const POS_KEY = {
  명사: '명', 동사: '동', 형용사: '형', 부사: '부', 전치사: '전', 접속사: '접',
  대명사: '대', 관사: '조', 조동사: '조', 감탄사: '감', 수사: '수',
  noun: '명', verb: '동', adjective: '형', adverb: '부', preposition: '전',
  conjunction: '접', pronoun: '대', determiner: '조', interjection: '감',
};
const pk = (p) => POS_KEY[String(p || '').trim().toLowerCase()] || String(p || '').slice(0, 1);

const cleanGloss = (g) => {
  const text = String(g || '').trim();
  if (text.length < 2 || text.length > 26) return '';
  if (/[(（]/.test(text) || text.includes('~')) return '';
  if (/의 (과거|현재|복수|3인칭)/.test(text)) return '';
  return text;
};

const hasHangul = (s) => /[가-힣]/.test(String(s || ''));

/* 영어 화면의 보기 — 영어 뜻표(data-en.js)를 먼저 찾고, 없으면 저장된 영어 정의,
   그것도 없으면 한국어 뜻을 그대로 쓴다(화면에 '한국어 뜻'이라고 밝힌다). */
const glossIn = (w, useEn) => {
  if (useEn) {
    const en = String(w.en || '').trim() || enGlossOf(w.w);
    const short = en.split(';')[0].trim();
    if (short) return { text: short, tag: 'en' };
  }
  const ko = cleanGloss(w.gloss) || String(w.gloss || '').trim();
  if (ko) return { text: ko, tag: hasHangul(ko) ? 'ko' : 'en' };
  return null;
};

/* 보기 후보 만들기 — 저장한 단어의 뜻을 먼저 쓰고, 모자라면 내장 사전에서 채운다.
   영어 화면(useEn)이면 영어 뜻표(data-en.js)에서만 채워 같은 언어로 보기를 세운다. */
function* entriesWithWord() { for (const [w, e] of GLOSS) yield [w, e]; }

const buildPool2 = (words, useEn) => {
  const pool = [];
  const seen = new Set();
  const push = (text, word, pos) => {
    const g = cleanGloss(text);
    const k = gnorm(g);
    if (!g || k.length < 2 || seen.has(k)) return;
    seen.add(k);
    pool.push({ text: g, word, pos, posKey: pk(pos) });
  };
  for (const w of words) {
    if (w.gloss) push(w.gloss, w.w, w.pos);
    if (useEn) {
      const en = String(w.en || '').trim() || enGlossOf(w.w);
      if (en) push(en.split(';')[0].trim(), w.w, w.pos);
    }
  }
  if (pool.length < 80) {
    for (const [w, e] of entriesWithWord()) {
      if (pool.length >= 700) break;
      if (!e) continue;
      if (e.gloss) push(e.gloss, w, e.pos);
      if (useEn) { const g = enGlossOf(w); if (g) push(g, w, e.pos); }
    }
  }
  return pool;
};

/* 보기 고르기 — 같은 품사를 앞세우고, 같은 언어(한글/영문)만 쓴다 */
const pickDistractors = (pool, correctText, count, preferPos) => {
  const ck = gnorm(correctText);
  const want = pk(preferPos);
  const ko = hasHangul(correctText);
  const ok = pool.filter(x => gnorm(x.text) !== ck && hasHangul(x.text) === ko);
  const tier = (x) => ((want && x.posKey === want) ? 0 : 1);
  const sorted = ok.map(x => ({ x, k: tier(x) })).sort((a, b) => a.k - b.k);
  const best = sorted.filter(y => y.k === sorted[0]?.k).map(y => y.x);
  const next = sorted.filter(y => y.k !== sorted[0]?.k).map(y => y.x);
  return shuffle(best).slice(0, Math.min(count, best.length))
    .concat(shuffle(next).slice(0, count))
    .slice(0, count);
};

/* 빈칸 문제의 보기는 '낱말'에서 고른다 — 뜻의 언어가 아니라 낱말 자체를 비교한다 */
const pickWordDistractors = (pool, word, count, preferPos) => {
  const want = pk(preferPos);
  const nk = norm(word);
  const ok = pool.filter(x => x.word && /^[a-z][a-z'’-]*$/i.test(x.word) && norm(x.word) !== nk);
  const best = ok.filter(x => want && x.posKey === want);
  const rest = ok.filter(x => !(want && x.posKey === want));
  return shuffle(best).slice(0, Math.min(count, best.length))
    .concat(shuffle(rest).slice(0, count))
    .slice(0, count);
};

const blankSentence = (sentence, word) => {
  if (!sentence) return '';
  const re = new RegExp(`\\b${String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return sentence.replace(re, '______');
};

function buildItems(words, kind) {
  const useEn = lang() === 'en';
  const withGloss = words.filter(w => glossIn(w, useEn));
  if (!withGloss.length) return [];
  const pool = buildPool2(words, useEn);
  const items = [];
  for (const w of dueFirst(withGloss)) {
    if (kind === 'blank' && !w.sentence) continue;
    if (kind === 'blank') {
      const options = [w.w, ...pickWordDistractors(pool, w.w, 3, w.pos).map(x => x.word)]
        .map((x, i) => ({ text: x, ok: i === 0 }));
      if (options.length < 2) continue;
      items.push({ key: keyOf(w), word: w.w, gloss: w.gloss || '', glossLang: '', sentence: w.sentence || '', options: shuffle(options), kind: 'blank' });
      continue;
    }
    const g = glossIn(w, useEn);
    if (!g) continue;
    const options = [g.text, ...pickDistractors(pool, g.text, 3, w.pos).map(x => x.text)]
      .map((x, i) => ({ text: x, ok: i === 0 }));
    if (options.length < 2) continue;
    items.push({ key: keyOf(w), word: w.w, gloss: g.text, glossLang: g.tag, sentence: w.sentence || '', options: shuffle(options), kind: 'meaning' });
  }
  return items;
}

/* ── 받아쓰기 ──────────────────────────────────────────────────────────── */
function buildDictation(words) {
  const items = [];
  for (const w of dueFirst(words)) {
    const sentence = String(w.sentence || '').trim();
    const target = sentence || w.w;
    if (!target) continue;
    items.push({ key: keyOf(w), word: w.w, sentence, target, gloss: w.gloss || '' });
  }
  return items;
}

const tokens = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);

/* 낱말 단위 최장 공통 부분 수열 — 순서가 맞은 낱말 수를 센다(받아쓰기 채점). */
const align = (typed, target) => {
  const a = tokens(typed), b = tokens(target);
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  /* 되짚어 어떤 낱말이 맞았는지 표시한다 */
  const hit = new Array(b.length).fill(false);
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { hit[j] = true; i += 1; j += 1; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i += 1;
    else j += 1;
  }
  return { total: b.length, matched: b.filter((_, k) => hit[k]).length, hit, b, a };
};

/* ── 화면 ────────────────────────────────────────────────────────────── */
export function renderReview(root, params) {
  const mode = ['quiz', 'dictation'].includes(params.get('mode')) ? params.get('mode') : 'card';
  const scopeParam = params.get('scope');
  if (SCOPES.includes(scopeParam)) curScope = scopeParam;
  root.innerHTML = '';
  const wrap = el('div', 'view review');

  const head = el('section', 'page-head');
  head.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 제목·리드만
    `<h1>${t('review.title')}</h1><p class="lede">${t('review.lede')}</p>`;
  wrap.appendChild(head);

  const stats = el('section', 'stats');
  stats.setAttribute('aria-label', t('review.statsLabel'));
  wrap.appendChild(stats);

  const tabs = el('div', 'mode-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', t('review.modeLabel'));
  const modes = [
    { id: 'card', label: t('review.modeCard'), href: '#/review' },
    { id: 'quiz', label: t('review.modeQuiz'), href: '#/review?mode=quiz' },
    { id: 'dictation', label: t('review.modeListen'), href: '#/review?mode=dictation' },
  ];
  for (const m of modes) {
    const a = el('a', 'mode-tab', m.label);
    a.href = m.href;
    a.setAttribute('role', 'tab');
    a.setAttribute('aria-selected', String(m.id === mode));
    if (m.id === mode) a.setAttribute('aria-current', 'page');
    tabs.appendChild(a);
  }
  wrap.appendChild(tabs);

  const scopeBar = el('div', 'filters scope-bar');
  const scopeChips = el('div', 'chips');
  scopeChips.setAttribute('role', 'group');
  scopeChips.setAttribute('aria-label', t('review.scopeLabel'));
  scopeBar.appendChild(scopeChips);
  const scopeHint = el('p', 'muted scope-hint');
  scopeBar.appendChild(scopeHint);
  wrap.appendChild(scopeBar);

  const body = el('div', 'review-body');
  wrap.appendChild(body);
  root.appendChild(wrap);

  const all = wordStore.all();
  const sig = `${mode}:${all.length}:${all.map(w => w.k).join('|').length}:${lang()}`;
  if (!session || session.mode !== mode || session.done || sessionSig !== sig) {
    session = makeSession(mode, params.get('kind') || 'meaning', curScope);
    session.best = reviewStore.all().best || 0;
    sessionSig = sig;
  }

  const paintStats = () => {
    const r = reviewStore.all();
    const counts = srs.counts(all.map(keyOf));
    stats.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 숫자 통계값(all.length·counts·rounds)과 t()만
      `
      <div class="stat"><span class="stat-k">${t('review.statWords')}</span><strong class="stat-v">${all.length}</strong></div>
      <div class="stat"><span class="stat-k">${t('review.statDue')}</span><strong class="stat-v">${counts.today}</strong></div>
      <div class="stat"><span class="stat-k">${t('review.statRounds')}</span><strong class="stat-v">${r.rounds || 0}</strong></div>
      <div class="stat"><span class="stat-k">${t('review.statMastered')}</span><strong class="stat-v">${counts.mastered}</strong></div>`;
  };
  paintStats();

  const paintScope = () => {
    const counts = srs.counts(all.map(keyOf));
    const rows = [
      ['all', t('review.scopeAll'), counts.all],
      ['today', t('review.scopeToday'), counts.today],
      ['new', t('review.scopeNew'), counts.fresh],
      ['mastered', t('review.scopeMastered'), counts.mastered],
    ];
    scopeChips.innerHTML = '';
    for (const [id, label, n] of rows) {
      const b = el('button', 'chip', `${label} ${n}`);
      b.type = 'button';
      b.dataset.scope = id;
      b.setAttribute('aria-pressed', String(id === curScope));
      b.addEventListener('click', () => {
        if (curScope === id) return;
        curScope = id;
        session = makeSession(mode, params.get('kind') || 'meaning', curScope);
        session.best = reviewStore.all().best || 0;
        paintScope(); paint();
      });
      scopeChips.appendChild(b);
    }
    scopeHint.textContent = curScope === 'today'
      ? t('review.scopeHintToday')
      : curScope === 'mastered' ? t('review.scopeHintMastered')
        : curScope === 'new' ? t('review.scopeHintNew') : t('review.scopeHintAll');
  };

  const paint = () => {
    body.innerHTML = '';
    if (!all.length) {
      const empty = el('div', 'empty-card');
      empty.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 빈 상태 문구만
        `<h2>${t('review.emptyTitle')}</h2>
        <p class="muted">${t('review.emptyBody')}</p>
        <p class="row-actions"><a class="btn primary" href="#/find">${t('review.emptyCta')}</a>
        <a class="btn ghost" href="#/words">${t('review.toWords')}</a></p>`;
      body.appendChild(empty);
      return;
    }
    if (!session.deck.length && !session.items.length) {
      const empty = el('div', 'empty-card');
      empty.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 문구만
        `<h2>${t('review.scopeEmptyTitle')}</h2>
        <p class="muted">${t('review.scopeEmptyBody')}</p>
        <p class="row-actions"><button type="button" class="btn primary" data-act="scopeAll">${t('review.scopeSeeAll')}</button>
        <a class="btn ghost" href="#/words">${t('review.toWords')}</a></p>`;
      empty.querySelector('[data-act="scopeAll"]').addEventListener('click', () => {
        curScope = 'all';
        session = makeSession(mode, params.get('kind') || 'meaning', curScope);
        session.best = reviewStore.all().best || 0;
        paintScope(); paint();
      });
      body.appendChild(empty);
      return;
    }
    if (session.mode === 'card') paintCard(body, paint, paintStats);
    else if (session.mode === 'dictation') paintDictation(body, paint, paintStats);
    else paintQuiz(body, paint, paintStats);
  };

  tabs.addEventListener('click', () => { session = null; });
  paintScope();
  paint();
}

/* ── 플래시카드 ──────────────────────────────────────────────────────── */
function paintCard(body, paint, paintStats) {
  const s = session;
  if (!s.deck.length) {
    const w = el('div', 'empty-card');
    w.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 문구만
      `<h2>${t('review.emptyTitle')}</h2><p class="muted">${t('review.cardNoGloss')}</p>
      <p class="row-actions"><a class="btn ghost" href="#/words">${t('review.toWords')}</a></p>`;
    body.appendChild(w);
    return;
  }
  if (s.i >= s.deck.length) return paintCardDone(body, paint, paintStats);

  const w = s.deck[s.i];
  const ko = w.gloss || '';
  const en = String(w.en || '').trim() || enGlossOf(w.w);
  const card = el('article', 'flash-wrap');
  card.tabIndex = 0;
  card.setAttribute('aria-label', t('review.flipHint'));

  const prog = el('p', 'flash-progress');
  prog.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 진행 카운터(숫자 n/total)만
    `<span>${t('review.cardProgress', { n: s.i + 1, total: s.deck.length })}</span>
    <span class="flash-streak">${t('review.streakNow', { n: s.streak })}</span>`;
  card.appendChild(prog);

  const face = el('div', `flash${s.flipped ? ' flipped' : ''}`);
  const front = el('div', 'flash-face front');
  const wordLine = el('div', 'flash-word-row');
  wordLine.appendChild(el('strong', 'flash-word', w.w));
  wordLine.appendChild(speaker(w.w));
  front.appendChild(wordLine);
  if (w.pos) front.appendChild(el('span', 'tag', w.pos));
  front.appendChild(el('p', 'muted flash-hint', t('review.flipHint')));
  face.appendChild(front);

  const back = el('div', 'flash-face back');
  const gloss = el('p', 'flash-gloss');
  gloss.textContent = ko || en || t('review.noGloss');
  back.appendChild(gloss);
  if (ko && en && gnorm(ko) !== gnorm(en)) back.appendChild(el('p', 'src', `${t('review.englishGloss')}: ${en}`));
  if (w.sentence) {
    const q = el('p', 'quote');
    for (const part of splitByWord(w.sentence, w.w)) {
      if (part.hit) q.appendChild(el('mark', null, part.text));
      else q.appendChild(document.createTextNode(part.text));
    }
    back.appendChild(q);
  }
  const src = [w.book, w.loc].filter(Boolean).join(' · ');
  if (src) back.appendChild(el('p', 'src', `${t('words.from')}: ${src}`));
  face.appendChild(back);
  face.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    s.flipped = !s.flipped;
    paint();
  });
  card.appendChild(face);

  const acts = el('div', 'flash-acts');
  const flip = el('button', 'btn', s.flipped ? t('review.showWord') : t('review.flip'));
  flip.type = 'button';
  flip.addEventListener('click', () => { s.flipped = !s.flipped; paint(); });
  acts.appendChild(flip);

  if (s.flipped) {
    const again = el('button', 'btn ghost', t('review.again'));
    again.type = 'button';
    again.addEventListener('click', () => {
      s.wrong += 1; s.streak = 0;
      reviewStore.mark(w.k, false);
      s.deck.push(s.deck[s.i]);
      s.i += 1; s.flipped = false;
      paint(); paintStats();
    });
    const known = el('button', 'btn primary', t('review.known'));
    known.type = 'button';
    known.addEventListener('click', () => {
      s.right += 1; s.streak += 1;
      s.best = reviewStore.setBest(s.streak);
      reviewStore.mark(w.k, true);
      reviewStore.known(norm(w.w), true);
      s.i += 1; s.flipped = false;
      paint(); paintStats();
    });
    acts.append(again, known);
  }
  card.appendChild(acts);
  body.appendChild(card);

  card.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); s.flipped = !s.flipped; paint(); }
    else if (s.flipped && e.key === 'ArrowRight') { e.preventDefault(); card.querySelector('.btn.primary')?.click(); }
    else if (s.flipped && e.key === 'ArrowLeft') { e.preventDefault(); card.querySelector('.btn.ghost')?.click(); }
  });
  card.focus({ preventScroll: true });
}

function paintCardDone(body, paint, paintStats) {
  const s = session;
  const done = el('section', 'review-done');
  done.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 완료 문구와 숫자(right·wrong·best)만
    `<h2>${t('review.doneTitle')}</h2>
    <p class="lede">${t('review.doneLine', { n: s.right + s.wrong, r: s.right, w: s.wrong })}</p>
    <p class="review-best">${t('review.bestStreak', { n: reviewStore.all().best || 0 })}</p>
    <p class="row-actions">
      <button type="button" class="btn primary" data-act="again">${t('review.restart')}</button>
      <a class="btn ghost" href="#/words">${t('review.toWords')}</a>
      <a class="btn ghost" href="#/review?mode=quiz">${t('review.modeQuiz')}</a>
    </p>`;
  done.querySelector('[data-act="again"]').addEventListener('click', () => {
    session = makeSession('card', 'meaning', curScope);
    session.best = reviewStore.all().best || 0;
    paint(); paintStats();
  });
  body.appendChild(done);
}

/* ── 퀴즈 ────────────────────────────────────────────────────────────── */
function paintQuiz(body, paint, paintStats) {
  const s = session;
  const head = el('div', 'quiz-head');
  const kindTabs = el('div', 'chips');
  for (const [id, label] of [['meaning', t('review.quizMeaning')], ['blank', t('review.quizBlank')]]) {
    const b = el('button', 'chip', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(s.kind === id));
    b.addEventListener('click', () => {
      if (s.kind === id) return;
      session = makeSession('quiz', id, curScope);
      session.best = reviewStore.all().best || 0;
      paint();
    });
    kindTabs.appendChild(b);
  }
  head.appendChild(kindTabs);
  body.appendChild(head);

  if (!s.items.length) {
    const empty = el('div', 'empty-card');
    empty.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 문구만
      `<h2>${t('review.quizNeedTitle')}</h2>
      <p class="muted">${t('review.quizNeedBody')}</p>
      <p class="row-actions"><a class="btn ghost" href="#/words">${t('review.toWords')}</a></p>`;
    body.appendChild(empty);
    return;
  }
  if (s.i >= s.items.length) return paintQuizDone(body, paint, paintStats);

  const it = s.items[s.i];
  const card = el('article', 'quiz');
  const prog = el('p', 'flash-progress');
  prog.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 진행 카운터(숫자 n/total)만
    `<span>${t('review.cardProgress', { n: s.i + 1, total: s.items.length })}</span>
    <span class="flash-streak">${t('review.streakNow', { n: s.streak })}</span>`;
  card.appendChild(prog);

  const q = el('div', 'quiz-q');
  if (s.kind === 'blank') {
    q.appendChild(el('p', 'quiz-ask', t('review.askBlank')));
    const sent = el('p', 'quote big');
    const marked = blankSentence(it.sentence, it.word);
    for (const part of splitByWord(marked, '______')) {
      if (part.hit) sent.appendChild(el('mark', null, part.text));
      else sent.appendChild(document.createTextNode(part.text));
    }
    q.appendChild(sent);
  } else {
    const ask = el('p', 'quiz-ask');
    ask.textContent = t('review.askMeaning');
    if (it.glossLang === 'ko' && lang() === 'en') ask.appendChild(el('span', 'tag lang-tag', t('review.koreanGloss')));
    q.appendChild(ask);
    const line = el('div', 'quiz-word');
    line.appendChild(el('strong', null, it.word));
    line.appendChild(speaker(it.word));
    q.appendChild(line);
  }
  card.appendChild(q);

  const opts = el('div', 'opts');
  opts.setAttribute('role', 'group');
  opts.setAttribute('aria-label', t('review.options'));
  it.options.forEach((o, idx) => {
    const b = el('button', 'opt', o.text);
    b.type = 'button';
    if (s.answered) {
      b.disabled = true;
      if (o.ok) b.classList.add('correct');
      else if (idx === s.picked) b.classList.add('wrong');
    } else {
      b.addEventListener('click', () => {
        s.answered = true;
        s.picked = idx;
        reviewStore.mark(it.key, !!o.ok);
        if (o.ok) {
          s.right += 1; s.streak += 1;
          s.best = reviewStore.setBest(s.streak);
          if (s.kind === 'blank') reviewStore.known(norm(it.word), true);
        } else {
          s.wrong += 1; s.streak = 0;
          const tries = (s.retries[it.key] || 0) + 1;
          s.retries[it.key] = tries;
          if (tries <= 2) s.items.push(it);
        }
        paint(); paintStats();
      });
    }
    opts.appendChild(b);
  });
  card.appendChild(opts);

  if (s.answered) {
    const ok = it.options[s.picked]?.ok;
    const fb = el('p', `feedback ${ok ? 'ok' : 'no'}`);
    fb.setAttribute('role', 'status');
    fb.textContent = ok ? t('review.correct') : t('review.wrong', { a: it.gloss });
    card.appendChild(fb);
    const next = el('button', 'btn primary wide', s.i + 1 >= s.items.length ? t('review.finish') : t('review.next'));
    next.type = 'button';
    next.addEventListener('click', () => {
      s.i += 1; s.answered = false; s.picked = -1;
      paint();
    });
    card.appendChild(next);
    setTimeout(() => next.focus({ preventScroll: true }), 30);
  }
  body.appendChild(card);
}

function paintQuizDone(body, paint, paintStats) {
  const s = session;
  const done = el('section', 'review-done');
  done.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 완료 문구와 숫자만
    `<h2>${t('review.doneTitle')}</h2>
    <p class="lede">${t('review.doneLine', { n: s.right + s.wrong, r: s.right, w: s.wrong })}</p>
    <p class="review-best">${t('review.bestStreak', { n: reviewStore.all().best || 0 })}</p>
    <p class="row-actions">
      <button type="button" class="btn primary" data-act="again">${t('review.restart')}</button>
      <a class="btn ghost" href="#/review">${t('review.modeCard')}</a>
      <a class="btn ghost" href="#/words">${t('review.toWords')}</a>
    </p>`;
  done.querySelector('[data-act="again"]').addEventListener('click', () => {
    session = makeSession('quiz', s.kind, curScope);
    session.best = reviewStore.all().best || 0;
    paint(); paintStats();
  });
  body.appendChild(done);
}

/* ── 받아쓰기(귀로 확인) ───────────────────────────────────────────────── */
function paintDictation(body, paint, paintStats) {
  const s = session;
  if (!s.items.length) {
    const empty = el('div', 'empty-card');
    empty.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 문구만
      `<h2>${t('review.quizNeedTitle')}</h2>
      <p class="muted">${t('review.dictationNeed')}</p>
      <p class="row-actions"><a class="btn ghost" href="#/words">${t('review.toWords')}</a></p>`;
    body.appendChild(empty);
    return;
  }
  if (s.i >= s.items.length) return paintDictationDone(body, paint, paintStats);

  const it = s.items[s.i];
  const card = el('article', 'quiz dictation');
  const prog = el('p', 'flash-progress');
  prog.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 진행 카운터(숫자 n/total)만
    `<span>${t('review.cardProgress', { n: s.i + 1, total: s.items.length })}</span>
    <span class="flash-streak">${t('review.streakNow', { n: s.streak })}</span>`;
  card.appendChild(prog);

  const q = el('div', 'quiz-q');
  q.appendChild(el('p', 'quiz-ask', it.sentence ? t('review.dictationAskSentence') : t('review.dictationAskWord')));

  const playRow = el('div', 'dictation-play');
  const play = el('button', 'btn primary');
  play.type = 'button';
  play.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l4 3V7L7 10H4Z"/><path d="M15 9a4 4 0 0 1 0 6"/></svg>`;
  play.appendChild(document.createTextNode(` ${t('review.dictationPlay')}`));
  play.addEventListener('click', () => speak(it.target, s.slow ? 0.7 : 0.9));
  const slow = el('button', 'btn ghost small', s.slow ? t('review.dictationSlowOn') : t('review.dictationSlow'));
  slow.type = 'button';
  slow.setAttribute('aria-pressed', String(s.slow));
  slow.addEventListener('click', () => { s.slow = !s.slow; paint(); });
  const reveal = el('button', 'btn ghost small', t('review.dictationReveal'));
  reveal.type = 'button';
  reveal.addEventListener('click', () => { s.revealed = true; s.checked = true; s.ratio = 0; reviewStore.mark(it.key, false); paint(); paintStats(); });
  playRow.append(play, slow, reveal);
  q.appendChild(playRow);
  card.appendChild(q);

  const form = el('form', 'dictation-form');
  const input = el('input', 'dictation-input');
  input.type = 'text';
  input.value = s.typed || '';
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', t('review.dictationLabel'));
  input.placeholder = t('review.dictationPlaceholder');
  input.disabled = s.checked;
  input.addEventListener('input', (e) => { s.typed = e.target.value; });
  const check = el('button', 'btn primary', t('review.dictationCheck'));
  check.type = 'submit';
  check.disabled = s.checked;
  form.append(input, check);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (s.checked) return;
    s.typed = input.value;
    const a = align(s.typed, it.target);
    s.ratio = a.total ? a.matched / a.total : 0;
    s.misses = a.b.map((w, k) => (a.hit[k] ? null : k)).filter(k => k !== null);
    s.checked = true;
    const ok = s.ratio >= 0.8;
    if (ok) { s.right += 1; s.streak += 1; s.best = reviewStore.setBest(s.streak); }
    else { s.wrong += 1; s.streak = 0; }
    reviewStore.mark(it.key, ok);
    paint(); paintStats();
  });
  card.appendChild(form);

  if (s.checked) {
    const pct = Math.round(s.ratio * 100);
    const fb = el('p', `feedback ${s.ratio >= 0.8 ? 'ok' : 'no'}`);
    fb.setAttribute('role', 'status');
    fb.textContent = s.revealed ? t('review.dictationAnswerShown') : t('review.dictationScore', { n: pct });
    card.appendChild(fb);
    const answer = el('div', 'dictation-answer');
    answer.appendChild(el('p', 'quiz-ask', t('review.dictationAnswer')));
    const line = el('p', 'quote big');
    if (s.typed && s.typed.trim()) {
      const a = align(s.typed, it.target);
      a.b.forEach((w, k) => {
        if (k) line.appendChild(document.createTextNode(' '));
        if (a.hit[k]) line.appendChild(document.createTextNode(w));
        else line.appendChild(el('mark', null, w));
      });
      answer.appendChild(line);
      const typedLine = el('p', 'src', `${t('review.dictationYou')}: ${s.typed.trim()}`);
      answer.appendChild(typedLine);
    } else {
      answer.appendChild(el('p', 'quote big', it.target));
    }
    if (it.sentence && it.word) answer.appendChild(el('p', 'src', `${t('review.dictationWord')}: ${it.word}${it.gloss ? ` — ${it.gloss}` : ''}`));
    card.appendChild(answer);
    const next = el('button', 'btn primary wide', s.i + 1 >= s.items.length ? t('review.finish') : t('review.next'));
    next.type = 'button';
    next.addEventListener('click', () => {
      s.i += 1; s.checked = false; s.typed = ''; s.revealed = false; s.ratio = 0; s.misses = [];
      paint();
      setTimeout(() => playNextSentence(), 60);
    });
    card.appendChild(next);
    setTimeout(() => next.focus({ preventScroll: true }), 40);
  } else {
    setTimeout(() => { try { input.focus({ preventScroll: true }); } catch { /* 포커스가 막히면 그대로 */ } }, 30);
    if (!s._spoken) {
      s._spoken = true;
      setTimeout(() => speak(it.target, s.slow ? 0.7 : 0.9), 260);
    }
  }
  body.appendChild(card);
}

/* 다음 문제의 소리를 이어서 들려준다 — 받아쓰기는 소리에서 시작한다 */
function playNextSentence() {
  if (!session || session.mode !== 'dictation') return;
  const it = session.items[session.i];
  if (it) speak(it.target, session.slow ? 0.7 : 0.9);
}

function paintDictationDone(body, paint, paintStats) {
  const s = session;
  const done = el('section', 'review-done');
  done.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 완료 문구와 숫자만
    `<h2>${t('review.doneTitle')}</h2>
    <p class="lede">${t('review.doneLine', { n: s.right + s.wrong, r: s.right, w: s.wrong })}</p>
    <p class="review-best">${t('review.bestStreak', { n: reviewStore.all().best || 0 })}</p>
    <p class="row-actions">
      <button type="button" class="btn primary" data-act="again">${t('review.restart')}</button>
      <a class="btn ghost" href="#/review">${t('review.modeCard')}</a>
      <a class="btn ghost" href="#/words">${t('review.toWords')}</a>
    </p>`;
  done.querySelector('[data-act="again"]').addEventListener('click', () => {
    session = makeSession('dictation', 'meaning', curScope);
    session.best = reviewStore.all().best || 0;
    paint(); paintStats();
    setTimeout(() => playNextSentence(), 200);
  });
  body.appendChild(done);
}
