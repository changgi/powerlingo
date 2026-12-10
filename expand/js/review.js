/* review.js — 저장한 단어 복습
   ① 플래시카드: 앞면 낱말 → 뒤집어 뜻·예문·출처, 발음 듣기, '외웠어요 / 다시 볼게요'
   ② 퀴즈: 4지선다 뜻 맞추기 · 문맥 빈칸. 틀린 문제는 큐 끝으로 돌아와 다시 나온다.
   모든 기록은 이 브라우저에만 남는다(store.js 의 review). */

import { t, lang } from './i18n.js';
import { words as wordStore, review as reviewStore, days } from './store.js';
import { GLOSS, posLabel, splitByWord } from './lexicon.js';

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
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const speak = (text) => {
  if (!text || typeof speechSynthesis === 'undefined') return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = 0.9;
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

/* ── 세션 ────────────────────────────────────────────────────────────── */
let session = null;
let sessionSig = '';

const makeSession = (mode, kind) => {
  const all = wordStore.all();
  const s = {
    mode: mode === 'quiz' ? 'quiz' : 'card',
    kind: kind === 'blank' ? 'blank' : 'meaning',
    i: 0, flipped: false, answered: false, picked: -1,
    right: 0, wrong: 0, streak: 0, best: 0, retries: {},
    deck: [], items: [], done: false,
  };
  if (s.mode === 'card') {
    s.deck = shuffle(all.filter(w => w.gloss || w.sentence));
  } else {
    s.items = buildItems(all, s.kind);
  }
  return s;
};

/* 4지선다 보기 만들기 — 저장한 단어의 뜻을 먼저 쓰고, 모자라면 내장 사전에서 채운다.
   보기로 쓰기 어려운 풀이(활용형 설명 '~의 과거', 괄호 주석, 너무 긴 뜻)는 뺀다. */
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
  if (/[(（]/.test(text) || text.includes('~') || text.includes('·')) return '';
  if (/의 (과거|현재|복수|3인칭)/.test(text)) return '';
  return text;
};

const buildPool = (words) => {
  const pool = [];
  const seen = new Set();
  const push = (text, word, pos) => {
    const g = cleanGloss(text);
    const k = gnorm(g);
    if (!g || k.length < 2 || seen.has(k)) return;
    if (!/^[a-z][a-z'’-]*$/i.test(String(word || ''))) return;
    seen.add(k);
    pool.push({ text: g, word, pos, posKey: pk(pos) });
  };
  for (const w of words) if (w.gloss) push(w.gloss, w.w, w.pos);
  if (pool.length < 80) {
    for (const [w, e] of GLOSS) {
      if (pool.length >= 600) break;
      if (e && e.gloss) push(e.gloss, w, e.pos);
    }
  }
  return pool;
};

const hasHangul = (s) => /[가-힣]/.test(String(s || ''));

/* 보기 고르기 — 같은 품사 → 같은 글자(한글/영문) 순으로 앞세운다.
   한글 화면에 영문 뜻이, 영문 화면에 한글 뜻이 섞이지 않게 한다. */
const pickDistractors = (pool, correctText, count, preferPos) => {
  const ck = gnorm(correctText);
  const want = pk(preferPos);
  const ko = hasHangul(correctText);
  const ok = pool.filter(x => gnorm(x.text) !== ck);
  const tier = (x) => (hasHangul(x.text) === ko ? 0 : 2) + ((want && x.posKey === want) ? 0 : 1);
  const sorted = ok.map(x => ({ x, k: tier(x) })).sort((a, b) => a.k - b.k);
  const best = sorted.filter(y => y.k === sorted[0]?.k).map(y => y.x);
  const next = sorted.filter(y => y.k !== sorted[0]?.k).map(y => y.x);
  return shuffle(best).slice(0, Math.min(count, best.length))
    .concat(shuffle(next).slice(0, count))
    .slice(0, count);
};

const blankSentence = (sentence, word) => {
  if (!sentence) return '';
  const re = new RegExp(`\\b${String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return sentence.replace(re, '______');
};

function buildItems(words, kind) {
  const withGloss = words.filter(w => w.gloss);
  if (!withGloss.length) return [];
  const pool = buildPool(words);
  const items = [];
  for (const w of shuffle(withGloss)) {
    if (kind === 'blank' && !w.sentence) continue;
    const options = kind === 'blank'
      ? [w.w, ...pickDistractors(pool, w.w, 3, w.pos).map(x => x.word)].map((x, i) => ({ text: x, ok: i === 0 }))
      : [w.gloss, ...pickDistractors(pool, w.gloss, 3, w.pos).map(x => x.text)].map((x, i) => ({ text: x, ok: i === 0 }));
    if (options.length < 2) continue;
    items.push({
      key: norm(w.w), word: w.w, gloss: w.gloss, sentence: w.sentence || '',
      options: shuffle(options),
    });
  }
  return items;
}

/* ── 화면 ────────────────────────────────────────────────────────────── */
export function renderReview(root, params) {
  const mode = params.get('mode') === 'quiz' ? 'quiz' : 'card';
  root.innerHTML = '';
  const wrap = el('div', 'view review');

  const head = el('section', 'page-head');
  head.innerHTML = `<h1>${t('review.title')}</h1><p class="lede">${t('review.lede')}</p>`;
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

  const body = el('div', 'review-body');
  wrap.appendChild(body);
  root.appendChild(wrap);

  const all = wordStore.all();
  const sig = `${mode}:${all.length}:${all.map(w => w.k).join('|').length}`;
  if (!session || session.mode !== mode || session.done || sessionSig !== sig) {
    session = makeSession(mode, params.get('kind') || 'meaning');
    session.best = reviewStore.all().best || 0;
    sessionSig = sig;
  }

  const paintStats = () => {
    const r = reviewStore.all();
    const known = Object.keys(r.known || {}).length;
    stats.innerHTML = `
      <div class="stat"><span class="stat-k">${t('review.statWords')}</span><strong class="stat-v">${all.length}</strong></div>
      <div class="stat"><span class="stat-k">${t('review.statRounds')}</span><strong class="stat-v">${r.rounds || 0}</strong></div>
      <div class="stat"><span class="stat-k">${t('review.statBest')}</span><strong class="stat-v">${r.best || 0}</strong></div>
      <div class="stat"><span class="stat-k">${t('review.statKnown')}</span><strong class="stat-v">${known}</strong></div>`;
  };
  paintStats();

  const paint = () => {
    body.innerHTML = '';
    if (!all.length) {
      const empty = el('div', 'empty-card');
      empty.innerHTML = `<h2>${t('review.emptyTitle')}</h2>
        <p class="muted">${t('review.emptyBody')}</p>
        <p class="row-actions"><a class="btn primary" href="#/find">${t('review.emptyCta')}</a>
        <a class="btn ghost" href="#/words">${t('review.toWords')}</a></p>`;
      body.appendChild(empty);
      return;
    }
    if (session.mode === 'card') paintCard(body, paint, paintStats);
    else paintQuiz(body, paint, paintStats);
  };

  tabs.addEventListener('click', () => { session = null; });
  paint();
}

/* ── 플래시카드 ──────────────────────────────────────────────────────── */
function paintCard(body, paint, paintStats) {
  const s = session;
  if (!s.deck.length) {
    const w = el('div', 'empty-card');
    w.innerHTML = `<h2>${t('review.emptyTitle')}</h2><p class="muted">${t('review.cardNoGloss')}</p>
      <p class="row-actions"><a class="btn ghost" href="#/words">${t('review.toWords')}</a></p>`;
    body.appendChild(w);
    return;
  }
  if (s.i >= s.deck.length) return paintCardDone(body, paint, paintStats);

  const w = s.deck[s.i];
  const card = el('article', 'flash-wrap');
  card.tabIndex = 0;
  card.setAttribute('aria-label', t('review.flipHint'));

  const prog = el('p', 'flash-progress');
  prog.innerHTML = `<span>${t('review.cardProgress', { n: s.i + 1, total: s.deck.length })}</span>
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
  back.innerHTML = `<p class="flash-gloss"></p>`;
  back.querySelector('.flash-gloss').textContent = w.gloss || t('review.noGloss');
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
  done.innerHTML = `<h2>${t('review.doneTitle')}</h2>
    <p class="lede">${t('review.doneLine', { n: s.right + s.wrong, r: s.right, w: s.wrong })}</p>
    <p class="review-best">${t('review.bestStreak', { n: reviewStore.all().best || 0 })}</p>
    <p class="row-actions">
      <button type="button" class="btn primary" data-act="again">${t('review.restart')}</button>
      <a class="btn ghost" href="#/words">${t('review.toWords')}</a>
      <a class="btn ghost" href="#/review?mode=quiz">${t('review.modeQuiz')}</a>
    </p>`;
  done.querySelector('[data-act="again"]').addEventListener('click', () => {
    session = makeSession('card');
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
      session = makeSession('quiz', id);
      session.best = reviewStore.all().best || 0;
      paint();
    });
    kindTabs.appendChild(b);
  }
  head.appendChild(kindTabs);
  body.appendChild(head);

  if (!s.items.length) {
    const empty = el('div', 'empty-card');
    empty.innerHTML = `<h2>${t('review.quizNeedTitle')}</h2>
      <p class="muted">${t('review.quizNeedBody')}</p>
      <p class="row-actions"><a class="btn ghost" href="#/words">${t('review.toWords')}</a></p>`;
    body.appendChild(empty);
    return;
  }
  if (s.i >= s.items.length) return paintQuizDone(body, paint, paintStats);

  const it = s.items[s.i];
  const card = el('article', 'quiz');
  const prog = el('p', 'flash-progress');
  prog.innerHTML = `<span>${t('review.cardProgress', { n: s.i + 1, total: s.items.length })}</span>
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
    q.appendChild(el('p', 'quiz-ask', t('review.askMeaning')));
    const line = el('div', 'quiz-word');
    line.appendChild(el('strong', null, it.word));
    if (it.gloss) line.appendChild(speaker(it.word));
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
  done.innerHTML = `<h2>${t('review.doneTitle')}</h2>
    <p class="lede">${t('review.doneLine', { n: s.right + s.wrong, r: s.right, w: s.wrong })}</p>
    <p class="review-best">${t('review.bestStreak', { n: reviewStore.all().best || 0 })}</p>
    <p class="row-actions">
      <button type="button" class="btn primary" data-act="again">${t('review.restart')}</button>
      <a class="btn ghost" href="#/review">${t('review.modeCard')}</a>
      <a class="btn ghost" href="#/words">${t('review.toWords')}</a>
    </p>`;
  done.querySelector('[data-act="again"]').addEventListener('click', () => {
    session = makeSession('quiz', s.kind);
    session.best = reviewStore.all().best || 0;
    paint(); paintStats();
  });
  body.appendChild(done);
}
