/* reader.js — 탭 해설 리더
   본문을 문단·단어 단위로 그려 두고, 단어를 누르면 오른쪽(휴대폰은 아래) 패널에
   품사·한국어 뜻·영어 정의·예문·이 문장에서의 쓰임·이 책의 다른 예가 뜬다.
   문장 탭은 규칙으로 계산한 시제·태·연결어·구문 설명을 보여 준다. */

import { t, lang } from './i18n.js';
import * as api from './api.js';
import { localLookup, grammarOf, posLabel, analyzeSentence, contextNote, splitByWord, phraseRanges } from './lexicon.js';
import { words as wordStore, progress, settings, lexicon, audioPos, readpos, bookmarks, bookKey } from './store.js';
import { player } from './player.js';

const CHUNK = 70;                       // 한 번에 그리는 문단 수 (긴 책에서도 화면이 멈추지 않게)
const CHUNK_WORDS = 9000;               // 문단 수와 별개로 단어가 너무 많으면 끊는다
const WORD_RE = /([A-Za-z][A-Za-z'’-]*)/g;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

/* HTML 템플릿 안에 넣는 글자는 반드시 이스케이프한다 (오류 문구 등) */
const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const clockOf = (sec) => {
  const n = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const ss = n % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`;
};

const clip = (s, n) => {
  const t2 = String(s || '').trim();
  if (t2.length <= n) return t2;
  const cut = t2.slice(0, n);
  const sp = cut.lastIndexOf(' ');
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[,;:]$/, '');
};

export const reader = {
  root: null, book: null, source: 'gutenberg',
  paras: [], chapters: [], rendered: 0, totalWords: 0,
  occ: new Map(),                 // 낱말 → [{pi, si, sentence}] (최대 3)
  cur: null,                      // {word, base, sentence, pi, si, pos, gloss}
  tab: 'word',
  cache: new Map(),               // 단어 → 해설 묶음
  observer: null, io: null,
  saveTimer: 0, scrollTimer: 0,
  ctx: null,                      // 마지막 문장 해설 결과
  token: 0,                       // 늦게 도착한 응답을 버리는 표식
  follow: false,                  // 오디오 장을 따라 본문을 옮길지
  _rov: null,                     // 지금 Tab 으로 잡히는 낱말(roving tabindex)
  lastPi: 0,                      // 화면 맨 위에 있는 문단(진도·책갈피 기준)
  savedPos: null,                 // 이 책의 지난번 자리

  keyOf(book = this.book) {
    if (!book) return '';
    const id = this.source === 'wiki' ? (book.wiki || book.title) : book.id;
    return bookKey(this.source, id);
  },

  /* 문단 번호가 몇 번째 장에 속하는지 — '3장 · 12문단'처럼 적기 위해 */
  chapterOf(pi) {
    let idx = -1;
    for (let i = 0; i < this.chapters.length; i += 1) { if (this.chapters[i].i <= pi) idx = i; else break; }
    return idx >= 0 ? { index: idx, title: this.chapters[idx].title } : { index: -1, title: '' };
  },

  positionLabel(pi) {
    const ch = this.chapterOf(pi);
    return ch.index >= 0
      ? t('reader.posChapter', { ch: ch.index + 1, p: pi + 1 })
      : t('reader.posPara', { p: pi + 1 });
  },

  async mount(root, params) {
    this.root = root;
    this.params = params;
    this.token += 1;
    const token = this.token;
    const id = Number(params.get('id') || 0);
    const wiki = params.get('wiki') || '';
    const book = wiki
      ? { id: `wiki:${wiki}`, title: wiki, author: 'Simple Wikipedia', ko: wiki, level: '', lv: 0, se: '', wiki }
      : (await import('./data-books.js')).byId(id) || { id, title: `Gutenberg #${id}`, author: '', ko: '', level: '', lv: 0, se: '' };
    this.book = book;
    this.source = wiki ? 'wiki' : 'gutenberg';
    this.savedPos = readpos.get(this.keyOf(book)) || null;
    this.paras = []; this.chapters = []; this.rendered = 0; this.occ.clear(); this.cur = null; this.cache.clear(); this.ctx = null;
    this.tab = 'word'; this.lastPi = 0;

    root.innerHTML = '';
    root.appendChild(this.shell());
    this.paintBar();
    this.setLoading(true);
    /* 본문을 가져오는 동안에도 오른쪽 패널을 먼저 열어 둔다 — 무엇을 할 수 있는지 보이고, 화면이 덜 흔들린다 */
    if (window.matchMedia('(min-width: 861px)').matches) {
      this.openPanel('word');
      this.renderEmptyPanel();
    }

    let text = '';
    try {
      if (wiki) {
        const art = await api.wikiArticle(wiki);
        if (token !== this.token) return;
        if (!art) throw new Error('not found');
        text = art.text;
        this.book.title = art.title;
        this.book.ko = art.title;
      } else {
        const out = await api.getText(id);
        if (token !== this.token) return;
        text = out.text;
      }
    } catch (err) {
      if (token !== this.token) return;
      this.setLoading(false);
      this.showLoadError(err);
      return;
    }
    if (token !== this.token) return;

    this.parse(text);
    this.setLoading(false);
    this.paintBar();
    this.renderNext(true);
    this.markBookmarks();
    /* 화면이 위로 튀긴 뒤(렌더 끝의 scrollTo)에 지난번 자리로 옮긴다 */
    setTimeout(() => this.restore(), 80);
    const chRaw = params.get('ch');
    const chParam = chRaw === null || chRaw === '' ? NaN : Number(chRaw);
    if (Number.isFinite(chParam) && chParam >= 0) setTimeout(() => this.jumpToChapter(chParam), 80);
    const pRaw = params.get('para');
    const pParam = pRaw === null || pRaw === '' ? NaN : Number(pRaw);
    if (Number.isFinite(pParam) && pParam > 0) setTimeout(() => this.jumpPara(pParam), 100);
    this._onChapter = (e) => {
      if (!this.follow || !this.book || !player.book) return;
      const lb = player.book;
      const sameBook = (lb.gutenbergId && Number(lb.gutenbergId) === Number(this.book.id))
        || (this.book.lv && lb.librivoxId === this.book.lv);
      if (!sameBook) return;
      this.jumpToChapter(Number(e.detail && e.detail.index) || 0);
    };
    document.addEventListener('plx:chapter', this._onChapter);
    setTimeout(() => this.updateProgress(), 300);
    if (window.matchMedia('(min-width: 861px)').matches) {
      this.openPanel('word');
      this.renderEmptyPanel();
    }
  },

  unmount() {
    this.token += 1;
    this.saveNow();
    this.hideResumeToast();
    if (this._onChapter) { document.removeEventListener('plx:chapter', this._onChapter); this._onChapter = null; }
    if (this._onKey && this.$text) this.$text.removeEventListener('keydown', this._onKey);
    this._rov = null; this.follow = false;
    if (this._onScroll) { window.removeEventListener('scroll', this._onScroll); this._onScroll = null; }
    if (this.observer) { this.observer.disconnect(); this.observer = null; }
    if (this.scrollTimer) { clearTimeout(this.scrollTimer); this.scrollTimer = 0; }
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = 0; }
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    this.root = null; this.book = null;
  },

  /* ── 뼈대 ─────────────────────────────────────────────────────────────── */
  shell() {
    const wrap = el('div', 'reader-shell');
    const main = el('div', 'reader-main');

    const bar = el('header', 'reader-bar');
    const back = el('a', 'icon-btn back');
    back.href = '#/hub';
    back.setAttribute('aria-label', t('common.back'));
    back.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    const titles = el('div', 'reader-titles');
    titles.innerHTML = `<strong id="rdTitle"></strong><span id="rdMeta"></span>`;
    const tools = el('div', 'reader-tools');
    tools.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 독서 도구 버튼 — 정적 SVG + t() 번역 사전만
      `
      <button type="button" class="icon-btn only-wide" data-act="smaller" aria-label="${t('reader.fontSmaller')}" title="${t('reader.fontSmaller')}"><span aria-hidden="true" class="aa">A−</span></button>
      <button type="button" class="icon-btn only-wide" data-act="bigger" aria-label="${t('reader.fontBigger')}" title="${t('reader.fontBigger')}"><span aria-hidden="true" class="aa big">A+</span></button>
      <button type="button" class="icon-btn only-narrow" data-act="font" aria-label="${t('reader.fontCycle')}" title="${t('reader.fontCycle')}"><span aria-hidden="true" class="aa big">Aa</span></button>
      <button type="button" class="icon-btn" data-act="night" aria-label="${t('reader.theme')}" title="${t('reader.theme')}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg></button>
      <button type="button" class="icon-btn" data-act="bookmark" aria-label="${t('reader.bookmark')}" title="${t('reader.bookmark')}" aria-pressed="false"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z"/></svg></button>
      <button type="button" class="icon-btn" data-act="chapters" aria-label="${t('reader.chapters')}" title="${t('reader.chapters')}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg></button>`;
    bar.append(back, titles, tools);

    const prog = el('div', 'reader-progress');
    prog.innerHTML = '<div class="bar"><i id="rdFill"></i></div><span id="rdPct"></span>';
    bar.appendChild(prog);

    const head = el('header', 'book-head');
    head.id = 'bookHead';

    const text = el('article', 'prose');
    text.id = 'readerText';
    text.setAttribute('tabindex', '-1');
    text.setAttribute('aria-label', `${t('reader.tapHint')} — ${t('reader.keyHint')}`);

    const more = el('div', 'reader-more');
    more.id = 'readerMore';

    main.append(bar, head, text, more);
    const panel = el('aside', 'panel');
    panel.id = 'panel';
    panel.setAttribute('aria-live', 'polite');
    panel.hidden = true;
    panel.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 패널 골격 — 정적 태그 + t() 번역 사전만
      `
      <div class="panel-head">
        <div class="tabs" role="tablist">
          <button type="button" role="tab" data-tab="word" aria-selected="true">${t('panel.tab.word')}</button>
          <button type="button" role="tab" data-tab="sentence" aria-selected="false">${t('panel.tab.sentence')}</button>
        </div>
        <button type="button" class="icon-btn" data-act="closePanel" aria-label="${t('common.close')}">
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="panel-body" id="panelBody"></div>`;
    wrap.append(main, panel);
    this.$panel = panel;
    this.$panelBody = panel.querySelector('#panelBody');
    this.$text = text;

    wrap.addEventListener('click', (e) => this.onClick(e));
    text.addEventListener('click', (e) => this.onWordClick(e));
    this._onKey = (e) => this.onTextKey(e);
    text.addEventListener('keydown', this._onKey);
    text.addEventListener('focusin', (e) => {
      const w = e.target.closest && e.target.closest('.w');
      if (w) this.setRoving(w);
    });
    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.$panel && !this.$panel.hidden) {
        e.preventDefault();
        const back = this.cur ? this.$text.querySelector(`.w[data-pi="${this.cur.pi}"][data-si="${this.cur.si}"]`) : null;
        this.closePanel();
        if (back) { this.setRoving(back); back.focus({ preventScroll: true }); }
      }
    });
    this._onScroll = () => this.onScroll();
    window.addEventListener('scroll', this._onScroll, { passive: true });
    return wrap;
  },

  paintBar() {
    const b = this.book || {};
    const titleEl = this.root?.querySelector('#rdTitle');
    if (!titleEl) return;
    const ko = lang() === 'ko';
    titleEl.textContent = ko && b.ko ? b.ko : b.title;
    const meta = this.root.querySelector('#rdMeta');
    if (this.source === 'wiki') {
      meta.textContent = t('reader.wikiNote');
    } else {
      const bits = [b.author, b.level ? t(`level.${b.level}`) : ''].filter(Boolean);
      meta.textContent = bits.join(' · ');
    }
    this.paintHead();
    const night = settings.get().night;
    const nb = this.root.querySelector('[data-act="night"]');
    if (nb) nb.setAttribute('aria-label', night ? t('reader.themeBack') : t('reader.theme'));
    this.applyFont();
    document.documentElement.classList.toggle('rd-night', night);
  },

  paintHead() {
    const head = this.root?.querySelector('#bookHead');
    if (!head || !this.book) return;
    const b = this.book;
    const ko = lang() === 'ko';
    head.innerHTML = '';
    const h1 = el('h1', 'book-h1', ko && b.ko ? b.ko : b.title);
    head.appendChild(h1);
    const meta = [b.author, b.level ? t(`level.${b.level}`) : (this.source === 'wiki' ? 'Simple English Wikipedia' : '')].filter(Boolean).join(' · ');
    if (meta) head.appendChild(el('p', 'book-head-meta', meta));
    if (b.note) head.appendChild(el('p', 'book-head-note', b.note[lang()] || b.note.ko));
    if (this.savedPos && (this.savedPos.pi || 0) > 0) head.appendChild(this.resumeLine());
    const acts = el('div', 'book-head-acts');
    if (b.lv) {
      const pos = audioPos.get(`lv:${b.lv}`);
      const listen = el('button', 'btn small');
      listen.type = 'button';
      listen.dataset.act = 'audio';
      listen.textContent = pos && pos.i >= 0
        ? `♪ ${t('reader.audioResume', { ch: (pos.i || 0) + 1, t: clockOf(pos.t) })}`
        : `♪ ${t('reader.audio')}`;
      acts.appendChild(listen);
      const follow = el('button', 'btn ghost small');
      follow.type = 'button';
      follow.dataset.act = 'follow';
      follow.setAttribute('aria-pressed', String(!!this.follow));
      follow.textContent = this.follow ? `☑ ${t('reader.followOff')}` : `☐ ${t('reader.followOn')}`;
      acts.appendChild(follow);
    }
    if (this.source === 'gutenberg') {
      const g = el('a', 'link-small', 'Gutenberg');
      g.href = `https://www.gutenberg.org/ebooks/${b.id}`;
      g.target = '_blank';
      g.rel = 'noopener';
      acts.appendChild(g);
      if (b.se) {
        const se = el('a', 'link-small', 'Standard Ebooks');
        se.href = `https://standardebooks.org/ebooks/${b.se}`;
        se.target = '_blank';
        se.rel = 'noopener';
        acts.appendChild(se);
      }
    } else {
      const w = el('a', 'link-small', t('common.external'));
      w.href = `https://simple.wikipedia.org/wiki/${encodeURIComponent(b.wiki || b.title)}`;
      w.target = '_blank';
      w.rel = 'noopener';
      acts.appendChild(w);
    }
    head.appendChild(acts);
    head.appendChild(el('p', 'key-hint', t('reader.keyHint')));
  },

  /* 이어 읽기 줄 — 지난번에 멈춘 자리로 바로 데려간다 */
  resumeLine() {
    const box = el('div', 'resume-note');
    const where = this.positionLabel(this.savedPos.pi || 0);
    box.appendChild(el('span', 'resume-text', t('reader.resumeLine', { where })));
    const go = el('button', 'btn small', t('reader.resumeGo'));
    go.type = 'button';
    go.addEventListener('click', () => this.jumpPara(this.savedPos.pi || 0));
    const fresh = el('button', 'btn ghost small', t('reader.startOver'));
    fresh.type = 'button';
    fresh.addEventListener('click', () => {
      readpos.clear(this.keyOf());
      this.savedPos = null;
      this.paintHead();
      this.$text.scrollIntoView({ block: 'start' });
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
    box.append(go, fresh);
    return box;
  },

  renderEmptyPanel() {
    if (!this.$panelBody) return;
    this.$panelBody.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 빈 패널 안내 — t() 번역 사전만
      `
      <div class="panel-empty">
        <h2>${t('panel.emptyTitle')}</h2>
        <p class="muted">${t('panel.emptyBody')}</p>
      </div>`;
  },

  applyFont() {
    if (!this.root) return;
    const size = Math.min(26, Math.max(16, settings.get().fontSize || 19));
    this.root.style.setProperty('--rd-size', `${size}px`);
  },

  setLoading(on) {
    const more = this.root?.querySelector('#readerMore');
    if (!more) return;
    more.innerHTML = on ? `<p class="muted loading-line" role="status">${t('reader.loading')}</p>` : '';  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 로딩 안내 — t('reader.loading')만
  },

  showLoadError(err) {
    const more = this.root?.querySelector('#readerMore');
    if (!more) return;
    const msg = err && err.message && err.message !== 'not found' ? err.message : t('err.network');
    const href = this.source === 'wiki'
      ? `https://simple.wikipedia.org/wiki/${encodeURIComponent(this.book.wiki || '')}`
      : `https://www.gutenberg.org/ebooks/${this.book.id}`;
    more.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — escapeHtml(msg)·t()·encodeURIComponent(href)만 조합
      `
      <div class="empty-card">
        <h2>${t('reader.failed')}</h2>
        <p>${escapeHtml(msg)}</p>
        <p class="muted">${t('reader.failedHint')}</p>
        <p class="row-actions">
          <button type="button" class="btn" data-act="reload">${t('common.retry')}</button>
          <a class="btn ghost" href="${href}" target="_blank" rel="noopener">${t('common.external')}</a>
        </p>
      </div>`;
  },

  /* ── 본문 나누기 ──────────────────────────────────────────────────────── */
  parse(text) {
    const clean = String(text || '').replace(/\r\n?/g, '\n');
    const blocks = clean
      .split(/\n{2,}/)
      .map(b => b.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .map(b => b.replace(/_/g, ''))                    // Gutenberg 의 _기울임_ 표기(밑줄) 제거 — 본문에 밑줄 문자는 쓰이지 않는다
      .filter(Boolean);
    const paras = [];
    for (const b of blocks) {
      if (b.length < 2) continue;
      if (/^[*=~_\-—\s]{3,}$/.test(b)) continue;                 // 장식용 구분선
      if (/^\[illustration\b[^\]]{0,60}\]?:?$/i.test(b) || /^\[[^\]]{0,40}\]$/.test(b)) continue;   // [Illustration] 같은 표지 표시
      // 목차가 한 문단으로 뭉친 덩어리(CHAPTER I. … CHAPTER II. …)는 본문에서 뺀다 — 목차는 따로 보여 준다
      if (b.length > 400 && (b.match(/\b(chapter|book|part|canto|act|scene|stave)\s+([ivxlcdm]+|\d+)\b/gi) || []).length >= 3) continue;
      if (/^(produced by|updated editions will|end of (the|this) project gutenberg)/i.test(b)) continue;
      paras.push(b);
    }
    this.paras = paras;
    this.totalWords = paras.reduce((n, p) => n + ((p.match(WORD_RE) || []).length), 0);

    const chapterRe = /^(chapter|book|part|canto|act|scene|letter|stave)\s+([ivxlcdm]+|\d+)\b/i;
    this.chapters = [];
    paras.forEach((p, i) => {
      const m = p.match(chapterRe);
      if (m && p.length < 90) this.chapters.push({ i, title: p.slice(0, 80) });
    });
    if (this.chapters.length > 60) this.chapters = this.chapters.slice(0, 60);
  },

  /* ── 그리기(덩어리 단위) ─────────────────────────────────────────────── */
  renderNext(first = false) {
    if (!this.root) return;
    const text = this.$text;
    const more = this.root.querySelector('#readerMore');
    const start = this.rendered;
    if (start >= this.paras.length) {
      if (more) more.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t()와 sourceLabel() 상수 문구('Project Gutenberg #'+숫자 id)만
        `<p class="muted end-line">— ${t('reader.source')}: ${this.sourceLabel()} —</p>`;
      return;
    }
    let words = 0;
    let i = start;
    const frag = document.createDocumentFragment();
    while (i < this.paras.length && i - start < CHUNK && words < CHUNK_WORDS) {
      const p = this.paras[i];
      frag.appendChild(this.paragraph(p, i));
      words += (p.match(WORD_RE) || []).length;
      i += 1;
    }
    this.rendered = i;
    text.appendChild(frag);
    if (first && !this._rov) {
      const w0 = text.querySelector('.w');
      if (w0) { w0.tabIndex = 0; this._rov = w0; }
    }
    if (more) {
      if (this.rendered < this.paras.length) {
        more.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t('reader.loadMore') 정적 버튼
          `<button type="button" class="btn ghost wide" data-act="more">${t('reader.loadMore')}</button>`;
      } else {
        more.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t()와 sourceLabel() 상수 문구만
          `<p class="muted end-line">— ${t('reader.source')}: ${this.sourceLabel()} —</p>`;
      }
    }
    if (first) this.updateProgress();
    if (bookmarks.count()) this.markBookmarks();
  },

  paragraph(text, pi) {
    const p = el('p', 'para');
    p.dataset.pi = String(pi);
    let last = 0;
    let si = 0;
    let m;
    const ranges = phraseRanges(text);
    let ri = 0;
    WORD_RE.lastIndex = 0;
    while ((m = WORD_RE.exec(text))) {
      if (m.index > last) p.appendChild(document.createTextNode(text.slice(last, m.index)));
      const span = el('span', 'w', m[0]);
      span.dataset.w = m[0].toLowerCase();
      span.dataset.pi = String(pi);
      span.dataset.si = String(si);
      while (ri < ranges.length && ranges[ri][1] <= m.index) ri += 1;
      if (ri < ranges.length && ranges[ri][0] <= m.index && ranges[ri][1] >= m.index + m[0].length) span.classList.add('ph');
      p.appendChild(span);
      const list = this.occ.get(span.dataset.w) || [];
      if (list.length < 3) { list.push({ pi, si }); this.occ.set(span.dataset.w, list); }
      last = m.index + m[0].length;
      si += 1;
    }
    if (last < text.length) p.appendChild(document.createTextNode(text.slice(last)));
    return p;
  },

  sourceLabel() {
    if (this.source === 'wiki') return 'Simple English Wikipedia';
    return `Project Gutenberg #${this.book.id}`;
  },

  /* ── 단어 탭 ─────────────────────────────────────────────────────────── */
  /* 문단 안에서 index번째 낱말이 속한 문장을 잘라 낸다 */
  sentenceAround(text, index) {
    const positions = [];
    const wRe = /[A-Za-z][A-Za-z'’-]*/g;
    let w;
    while ((w = wRe.exec(text))) positions.push({ at: w.index });
    const target = positions[index];
    if (!target) return String(text).slice(0, 240);

    const cuts = [];
    const re = /[.!?…]["'”’)]?\s+/g;
    let m;
    while ((m = re.exec(text))) cuts.push(m.index + m[0].length);
    let start = 0;
    let end = text.length;
    for (const c of cuts) {
      if (c <= target.at) start = c;
      else { end = c; break; }
    }
    let out = text.slice(start, end).trim();
    if (out.length > 400) out = `${out.slice(0, 397)}…`;
    return out;
  },

  onWordClick(e) {
    const span = e.target.closest('.w');
    if (!span) return;
    this.onWordActivate(span);
  },

  onWordActivate(span) {
    const pi = Number(span.dataset.pi);
    const si = Number(span.dataset.si);
    const sentence = this.sentenceAround(this.paras[pi], si);
    this.cur = { word: span.textContent, pi, si, sentence, base: '', pos: '', gloss: '' };
    this.$text.querySelectorAll('.w.sel').forEach(n => n.classList.remove('sel'));
    span.classList.add('sel');
    this.setRoving(span);
    if (document.activeElement !== span) { try { span.focus({ preventScroll: true }); } catch { /* 포커스가 막히면 그대로 둔다 */ } }
    this.openPanel('word');
    this.renderWordPanel();
  },

  /* ── 패널 ────────────────────────────────────────────────────────────── */
  openPanel(tab) {
    this.tab = tab;
    this.$panel.hidden = false;
    document.body.classList.add('panel-open');
    this.$panel.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    this.$panelBody.scrollTop = 0;
  },

  closePanel() {
    this.$panel.hidden = true;
    document.body.classList.remove('panel-open');
    this.$text?.querySelectorAll('.w.sel').forEach(n => n.classList.remove('sel'));
    this.cur = null;
  },

  async renderWordPanel() {
    if (!this.cur) return;
    const body = this.$panelBody;
    const w = this.cur.word;
    body.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 로딩 안내 — t('common.loading')만
      `<p class="muted loading-line" role="status">${t('common.loading')}</p>`;
    const data = await this.lookup(w);
    if (!this.cur) return;
    this.cur.base = data.base; this.cur.pos = data.pos; this.cur.gloss = data.gloss;
    body.innerHTML = '';
    body.appendChild(this.wordCard(data));
  },

  async lookup(word) {
    const key = word.toLowerCase();
    if (this.cache.has(key)) return this.cache.get(key);
    const remembered = lexicon.get(key);
    if (remembered) { this.cache.set(key, remembered); return remembered; }
    const local = localLookup(word);
    const out = {
      w: word, base: local?.base || key, pos: local?.pos || '', gloss: local?.gloss || '',
      note: local?.note || '', grammar: !!local?.grammar, sources: local ? ['local'] : [],
      defs: [], examples: [], phonetic: '', audio: '', ko: [],
    };
    // ① 위키낱말사전 한국어 뜻 + ② 영어 사전 — 없을 때만 부른다(이미 내장 사전에 있으면 굳이 네트워크를 쓰지 않는다)
    const jobs = [];
    if (!out.gloss) jobs.push(api.getKoreanGloss(word).then(r => { out.ko = r.lines || []; if (out.ko.length) out.sources.push('wiktionary'); }).catch(() => {}));  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 선택 기능(한국어 뜻 조회) 실패를 무시 — 없으면 원문만 표시
    jobs.push(api.getDefinition(word).then(r => {
      const entries = r.entries || [];
      if (entries.length) {
        out.sources.push('dict');
        out.phonetic = entries.find(e => e.phonetic)?.phonetic || '';
        out.audio = entries.find(e => e.audio)?.audio || '';
        for (const e of entries.slice(0, 3)) {
          out.defs.push({ pos: e.pos, def: e.definitions?.[0]?.def || '', });
          const ex = e.definitions?.find(d => d.example)?.example;
          if (ex) out.examples.push(ex);
        }
        if (!out.pos) out.pos = entries[0].pos || '';
      }
    }).catch(() => {}));  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 선택 기능(영어 사전 조회) 실패를 무시 — 없으면 빈 값 유지
    await Promise.all(jobs);
    if (!out.gloss && out.ko.length) { out.gloss = out.ko[0]; out.glossIsKo = true; }
    if (out.gloss) lexicon.set(key, out);
    if (!out.gloss && !out.grammar) {
      try {
        const tr = await api.translateSentence(word);
        const short = String(tr.text || '').trim();
        if (short && short.length <= 24 && short.toLowerCase() !== key) { out.gloss = short; out.glossIsMt = true; lexicon.set(key, out); }
      } catch { /* 번역 한도에 걸리면 뜻 없이 영어 정의만 보여 준다 */ }
    }
    this.cache.set(key, out);
    return out;
  },

  wordCard(d) {
    const card = el('div', 'card');
    const head = el('div', 'word-head');
    const h = el('h2', 'word');
    h.textContent = d.w;
    head.appendChild(h);
    const speak = el('button', 'icon-btn');
    speak.type = 'button';
    speak.dataset.act = 'speak';
    speak.dataset.word = d.w;
    speak.setAttribute('aria-label', t('panel.speak'));
    speak.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l4 3V7L7 10H4Z"/><path d="M15 9a4 4 0 0 1 0 6"/></svg>';
    head.appendChild(speak);
    if (d.phonetic) head.appendChild(el('span', 'phon', d.phonetic));
    if (d.base && d.base !== d.w.toLowerCase()) head.appendChild(el('span', 'base', `→ ${d.base}`));
    card.appendChild(head);

    if (d.pos) card.appendChild(el('p', 'posline', posLabel(d.pos, lang())));

    const glossText = d.gloss || (d.ko[0] || '');
    if (glossText) {
      const m = el('p', 'gloss');
      m.textContent = glossText;
      card.appendChild(m);
      const src = d.glossIsMt ? 'mt' : d.glossIsKo ? 'wiktionary' : 'local';
      card.appendChild(el('p', 'src', `${t('panel.meaning')} · ${t(`panel.source.${src}`)}`));
    }
    if (d.note) {
      const box = el('div', 'note-box');
      box.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 라벨만
        `<strong>${d.grammar ? t('panel.grammar') : t('panel.note')}</strong><p></p>`;
      box.querySelector('p').textContent = d.note;
      card.appendChild(box);
    }
    if (d.defs.length) {
      const wrap = el('div', 'block');
      wrap.appendChild(el('h3', null, t('panel.english')));
      const ul = el('ul', 'defs');
      for (const x of d.defs) {
        const li = el('li');
        if (x.pos) li.appendChild(el('span', 'tag', posLabel(x.pos, lang())));
        li.appendChild(document.createTextNode(x.def));
        ul.appendChild(li);
      }
      wrap.appendChild(ul);
      card.appendChild(wrap);
    }
    if (d.examples.length) {
      const wrap = el('div', 'block');
      wrap.appendChild(el('h3', null, t('panel.example')));
      const ul = el('ul', 'examples');
      for (const ex of d.examples.slice(0, 3)) {
        const li = el('li', null, `“${ex}”`);
        ul.appendChild(li);
      }
      wrap.appendChild(ul);
      card.appendChild(wrap);
    }
    if (!glossText && !d.defs.length) {
      const p = el('p', 'muted', t('panel.noResult'));
      card.appendChild(p);
    }
    card.appendChild(this.sentenceBlock());
    card.appendChild(this.elsewhereBlock());

    const actions = el('div', 'panel-actions');
    const save = el('button', 'btn primary wide');
    save.type = 'button';
    save.dataset.act = 'saveWord';
    const already = wordStore.has(d.w);
    save.textContent = already ? t('panel.saved') : t('panel.save');
    save.disabled = already;
    actions.appendChild(save);
    card.appendChild(actions);
    return card;
  },

  sentenceBlock() {
    const cur = this.cur;
    const wrap = el('div', 'block');
    wrap.appendChild(el('h3', null, t('panel.context')));
    const q = el('p', 'quote');
    this.fillQuote(q, cur.sentence, cur.word);
    wrap.appendChild(q);
    const note = contextNote(cur.word, cur.sentence, cur.pos, lang(), !!this.cache.get(cur.word.toLowerCase())?.defs?.length || !!cur.gloss);
    const np = el('p', 'ctx-note', note);
    wrap.appendChild(np);
    const tr = el('button', 'btn ghost small');
    tr.type = 'button';
    tr.dataset.act = 'translate';
    tr.textContent = t('panel.translate');
    wrap.appendChild(tr);
    const out = el('p', 'translation');
    out.id = 'panelTr';
    wrap.appendChild(out);
    return wrap;
  },

  elsewhereBlock() {
    const keys = [this.cur.word, this.cur.base].filter(Boolean).map(k => k.toLowerCase());
    const seen = new Set();
    const others = [];
    for (const key of keys) {
      for (const h of (this.occ.get(key) || [])) {
        if (h.pi === this.cur.pi) continue;
        const id = `${h.pi}:${h.si}`;
        if (seen.has(id)) continue;
        seen.add(id);
        others.push(h);
        if (others.length >= 3) break;
      }
      if (others.length >= 3) break;
    }
    if (!others.length) return el('span', 'nothing');
    const wrap = el('div', 'block');
    wrap.appendChild(el('h3', null, t('panel.elsewhere')));
    for (const h of others) {
      const sentence = this.sentenceAround(this.paras[h.pi] || '', h.si);
      const b = el('button', 'elsewhere');
      b.type = 'button';
      b.dataset.act = 'jump';
      b.dataset.pi = String(h.pi);
      b.dataset.si = String(h.si);
      b.textContent = `…${clip(sentence, 130)}…`;
      wrap.appendChild(b);
    }
    return wrap;
  },

  async renderSentencePanel() {
    const body = this.$panelBody;
    if (!this.cur) {
      body.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t('panel.emptyTitle')만
        `<p class="muted">${t('panel.emptyTitle')}</p>`;
      return;
    }
    const s = this.cur.sentence;
    const a = analyzeSentence(s);
    this.ctx = a;
    body.innerHTML = '';
    const card = el('div', 'card');
    const q = el('p', 'quote big');
    this.fillQuote(q, s, this.cur.word);
    card.appendChild(q);

    const rows = el('dl', 'analysis');
    const row = (k, v) => {
      if (!v) return;
      rows.appendChild(el('dt', null, k));
      rows.appendChild(el('dd', null, v));
    };
    row(t('sent.type'), t(`sent.${a.type}`));
    const tenseName = t(`sent.${a.tense}`) + (a.pastPerfect ? ' · had p.p.(과거완료)' : '') + (a.progressive ? ' · 진행' : '');
    row(t('sent.tense'), `${tenseName} · ${a.passive ? t('sent.passive') : t('sent.active')}${a.negation ? ` · ${t('sent.negation')}` : ''}`);
    if (a.relative) row(t('sent.clause'), t('sent.relative'));
    else if (a.connectors.length) row(t('sent.clause'), a.connectors.map(c => t('sent.connector', { w: c })).join(' · '));
    for (const m of a.modals) row(t('sent.pattern'), t('sent.modal', { m: m.w, why: t(m.key) }));
    for (const p of a.patterns) row(t('sent.pattern'), `${lang() === 'ko' ? p.ko : p.en} — ${p.note[lang()]}`);
    row(t('sent.length'), t('sent.words', { n: a.words }));
    card.appendChild(rows);

    if (a.phrases && a.phrases.length) {
      const wrapPh = el('div', 'block');
      wrapPh.appendChild(el('h3', null, t('sent.phrases')));
      for (const f of a.phrases) {
        const item = el('div', 'phrase-item');
        item.appendChild(el('strong', null, f.p));
        item.appendChild(el('span', 'phrase-ko', f.ko));
        if (f.note) item.appendChild(el('p', 'muted', f.note));
        wrapPh.appendChild(item);
      }
      card.appendChild(wrapPh);
    }

    card.appendChild(el('p', 'src', t('panel.ruleBased')));

    const acts = el('div', 'panel-actions');
    const say = el('button', 'btn');
    say.type = 'button';
    say.dataset.act = 'speakSentence';
    say.textContent = t('sent.readAloud');
    const tr = el('button', 'btn ghost');
    tr.type = 'button';
    tr.dataset.act = 'translate';
    tr.textContent = t('panel.translate');
    acts.append(say, tr);
    card.appendChild(acts);
    const out = el('p', 'translation');
    out.id = 'panelTr';
    card.appendChild(out);
    body.appendChild(card);
  },

  /* ── 이벤트 ──────────────────────────────────────────────────────────── */
  onClick(e) {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      this.openPanel(tabBtn.dataset.tab);
      if (tabBtn.dataset.tab === 'sentence') this.renderSentencePanel();
      else this.renderWordPanel();
      return;
    }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    if (a === 'closePanel') return this.closePanel();
    if (a === 'more') return this.renderNext();
    if (a === 'reload') { this.mount(this.root, this.params || new URLSearchParams()); return; }
    if (a === 'font') {
      const cur = settings.get().fontSize || 19;
      const next = cur >= 25 ? 16 : cur + 3;
      settings.set({ fontSize: next });
      this.applyFont();
      return;
    }
    if (a === 'audio') return this.playAudio();
    if (a === 'follow') return this.toggleFollow();
    if (a === 'smaller' || a === 'bigger') {
      const cur = settings.get().fontSize || 19;
      settings.set({ fontSize: Math.min(26, Math.max(16, cur + (a === 'bigger' ? 1 : -1))) });
      this.applyFont();
      return;
    }
    if (a === 'night') {
      const night = !settings.get().night;
      settings.set({ night });
      document.documentElement.classList.toggle('rd-night', night);
      this.paintBar();
      return;
    }
    if (a === 'chapters') return this.openChapters();
    if (a === 'bookmark') return this.openBookmarkSheet();
    if (a === 'closeSheet') { act.closest('.chapter-sheet')?.remove(); return; }
    if (a === 'saveBm') return this.saveBookmark(act);
    if (a === 'delBm') return this.deleteBookmark(act);
    if (a === 'jump') {
      const pi = Number(act.dataset.pi);
      this.jumpTo(pi, Number(act.dataset.si || 0));
      return;
    }
    if (a === 'speak') return this.speak(act.dataset.word || this.cur?.word);
    if (a === 'speakSentence') return this.speak(this.cur?.sentence);
    if (a === 'translate') return this.doTranslate();
    if (a === 'saveWord') return this.saveWord();
    if (a === 'closeChapters') { act.closest('.chapter-sheet')?.remove(); return; }
    if (a === 'gotoChapter') {
      const pi = Number(act.dataset.pi);
      act.closest('.chapter-sheet')?.remove();
      this.jumpTo(pi, 0);
      return;
    }
    if (a === 'top') { act.closest('.chapter-sheet')?.remove(); this.$text.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  },

  /* ── 문단 책갈피 ─────────────────────────────────────────────────────────
     지금 화면 맨 위 문단에 메모를 달아 둔다. 단어장(#/words)에서 모아 보고,
     눌러서 그 자리로 돌아온다. 본문에는 옅은 종이색으로 표시한다. */
  paintBookmarkBtn() {
    const btn = this.root?.querySelector('[data-act="bookmark"]');
    if (!btn || !this.book) return;
    const on = bookmarks.has(this.keyOf(), this.lastPi || 0);
    const label = on ? t('reader.bookmarkEdit') : t('reader.bookmark');
    btn.setAttribute('aria-pressed', String(on));
    btn.title = label;
    btn.setAttribute('aria-label', label);
  },

  markBookmarks() {
    if (!this.book || !this.$text) return;
    const set = new Set(bookmarks.forBook(this.keyOf()).map(x => x.pi));
    this.$text.querySelectorAll('p[data-pi]').forEach(p => {
      p.classList.toggle('bm', set.has(Number(p.dataset.pi)));
    });
  },

  openBookmarkSheet(piArg) {
    const key = this.keyOf();
    if (!key || !this.paras.length) return;
    const pi = Number.isFinite(Number(piArg)) ? Number(piArg) : (this.lastPi || 0);
    const exist = bookmarks.get(key, pi);
    const ch = this.chapterOf(pi);
    const sheet = el('div', 'chapter-sheet');
    sheet.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 북마크 시트 — 정적 태그 + t()만(내용은 textContent로 채움)
      `
      <div class="sheet-card" role="dialog" aria-modal="true" aria-label="${t('reader.bookmark')}">
        <div class="sheet-head">
          <h2>${t('reader.bookmark')}</h2>
          <button type="button" class="icon-btn" data-act="closeSheet" aria-label="${t('common.close')}">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="sheet-body">
          <p class="src"></p>
          <p class="quote bm-quote"></p>
          <label class="bm-note"><span>${t('reader.bookmarkNote')}</span>
            <textarea maxlength="500" rows="3" placeholder="${t('reader.bookmarkPlaceholder')}"></textarea>
          </label>
          <p class="muted bm-hint">${t('reader.bookmarkHint')}</p>
        </div>
        <div class="sheet-foot bm-foot">
          <button type="button" class="btn primary" data-act="saveBm">${t('common.save')}</button>
          ${exist ? `<button type="button" class="btn ghost" data-act="delBm">${t('common.delete')}</button>` : ''}
        </div>
      </div>`;
    sheet.dataset.pi = String(pi);
    sheet.querySelector('.src').textContent = `${this.book.title}${ch.index >= 0 ? ` · ${this.positionLabel(pi)}` : ''}`;
    sheet.querySelector('.bm-quote').textContent = clip(this.paras[pi] || '', 240);
    sheet.querySelector('textarea').value = (exist && exist.note) || '';
    this.root.appendChild(sheet);
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet) { sheet.remove(); return; }
      this.onClick(e);
    });
    sheet.querySelector('textarea').focus();
  },

  saveBookmark(btn) {
    const sheet = btn.closest('.chapter-sheet');
    if (!sheet) return;
    const pi = Number(sheet.dataset.pi) || 0;
    const key = this.keyOf();
    const ch = this.chapterOf(pi);
    const note = sheet.querySelector('textarea').value.slice(0, 500);
    const b = this.book;
    const full = this.paras[pi] || '';
    bookmarks.add({
      key, bookId: b.id, source: this.source,
      title: b.title, ko: b.ko || '', pi, ch: ch.index, chTitle: ch.title || '',
      text: full.length > 300 ? `${clip(full, 300)}…` : full, note,
    });
    if (note !== '') bookmarks.setNote(key, pi, note);
    sheet.remove();
    this.lastPi = pi;
    this.markBookmarks();
    this.paintBookmarkBtn();
  },

  deleteBookmark(btn) {
    const sheet = btn.closest('.chapter-sheet');
    if (!sheet) return;
    const pi = Number(sheet.dataset.pi) || 0;
    bookmarks.remove(this.keyOf(), pi);
    sheet.remove();
    this.markBookmarks();
    this.paintBookmarkBtn();
  },

  /* 책을 닫을 때 자리를 바로 적어 둔다 */
  saveNow() {
    if (!this.book || !this.paras.length) return;
    const pi = this.lastPi || 0;
    const ch = this.chapterOf(pi);
    this.savedPos = readpos.set(this.keyOf(), {
      id: this.book.id, source: this.source, title: this.book.title, ko: this.book.ko || '',
      pi, ch: ch.index, chTitle: ch.title || '', pct: this.lastPct || 0,
    });
  },

  jumpPara(pi) {
    if (!this.paras.length) return;
    const target = Math.max(0, Math.min(this.paras.length - 1, Number(pi) || 0));
    let guard = 0;
    while (this.rendered <= target && this.rendered < this.paras.length && guard < 80) { this.renderNext(); guard += 1; }
    this.markBookmarks();
    const p = this.$text.querySelector(`p[data-pi="${target}"]`);
    if (!p) return;
    p.scrollIntoView({ block: 'start' });
    this.lastPi = target;
    this.paintBookmarkBtn();
    this.saveNow();
  },

  saveWord() {
    if (!this.cur) return;
    const b = this.book;
    wordStore.add({
      w: this.cur.word, pos: this.cur.pos ? posLabel(this.cur.pos, lang()) : '',
      gloss: this.cur.gloss || this.cache.get(this.cur.word.toLowerCase())?.ko?.[0] || '',
      sentence: this.cur.sentence.slice(0, 220),
      book: lang() === 'ko' && b.ko ? b.ko : b.title,
      bookId: b.id, loc: this.source === 'wiki' ? 'Simple Wikipedia' : `#${b.id}`,
    });
    const btn = this.$panelBody.querySelector('[data-act="saveWord"]');
    if (btn) { btn.textContent = t('panel.saved'); btn.disabled = true; }
  },

  async doTranslate() {
    const out = document.getElementById('panelTr');
    if (!out || !this.cur) return;
    out.textContent = t('panel.translating');
    out.classList.remove('err');
    try {
      const r = await api.translateSentence(this.cur.sentence);
      out.textContent = r.text;
    } catch {
      out.textContent = t('panel.translateFailed');
      out.classList.add('err');
    }
  },

  async playAudio() {
    const b = this.book;
    if (!b || !b.lv) return;
    const btn = this.root?.querySelector('[data-act="audio"]');
    if (btn) { btn.disabled = true; btn.textContent = t('common.loading'); }
    try {
      const out = await api.getLibrivox({ id: b.lv });
      const book = (out.books || [])[0];
      if (!book || !book.chapters.length) throw new Error(t('audio.notFound'));
      player.open({ title: book.title || b.title, chapters: book.chapters, gutenbergId: b.id, librivoxId: b.lv });
    } catch (err) {
      const acts = this.root?.querySelector('.book-head-acts');
      if (acts) acts.appendChild(el('span', 'muted', err?.message || t('err.network')));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = `♪ ${t('reader.audio')}`; }
    }
  },

  speak(text) {
    if (!text || typeof speechSynthesis === 'undefined') return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.92;
    const v = speechSynthesis.getVoices().find(x => /^en(-|_)/i.test(x.lang));
    if (v) u.voice = v;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  },

  openChapters() {
    const sheet = el('div', 'chapter-sheet');
    sheet.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 장 목차 시트 — 정적 태그 + t()만
      `
      <div class="sheet-card" role="dialog" aria-modal="true" aria-label="${t('reader.chapters')}">
        <div class="sheet-head">
          <h2>${t('reader.chapters')}</h2>
          <button type="button" class="icon-btn" data-act="closeChapters" aria-label="${t('common.close')}">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <ul class="chapter-list"></ul>
        <div class="sheet-foot"><button type="button" class="btn ghost wide" data-act="top">${t('reader.top')}</button></div>
      </div>`;
    const ul = sheet.querySelector('.chapter-list');
    if (!this.chapters.length) {
      ul.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 안내 문구(ko/en 상수)
        `<li class="muted">${lang() === 'ko' ? '이 책은 장 제목이 없어 처음부터 이어 읽습니다.' : 'No chapter headings in this text.'}</li>`;
    } else {
      for (const c of this.chapters) {
        const li = el('li');
        const b = el('button', 'chapter-btn');
        b.type = 'button';
        b.dataset.act = 'gotoChapter';
        b.dataset.pi = String(c.i);
        b.textContent = c.title;
        li.appendChild(b);
        ul.appendChild(li);
      }
    }
    this.root.appendChild(sheet);
    sheet.querySelector('[data-act="closeChapters"]')?.focus();
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet) { sheet.remove(); return; }
      this.onClick(e);
    });
  },

  /* ── 키보드 낱말 이동 (roving tabindex) ──────────────────────────────────
     낱말마다 버튼을 만들면 44px 터치 규칙과 스크린리더 낭독이 깨진다.
     그래서 한 번에 한 낱말만 Tab 으로 잡히게 하고(tabindex 0), 화살표로 옮긴다. */
  setRoving(span) {
    if (this._rov && this._rov !== span && this._rov !== document.activeElement) this._rov.tabIndex = -1;
    if (span) { span.tabIndex = 0; this._rov = span; }
  },

  wordsIn(pi) {
    const p = this.$text && this.$text.querySelector(`p[data-pi="${pi}"]`);
    return p ? Array.from(p.querySelectorAll('.w')) : [];
  },

  focusFirstWord() {
    const first = this.$text && this.$text.querySelector('.w');
    if (!first) return;
    this.setRoving(first);
    first.focus({ preventScroll: true });
    first.scrollIntoView({ block: 'center' });
  },

  moveWord(span, dir) {
    const pi = Number(span.dataset.pi);
    let si = Number(span.dataset.si) + dir;
    let list = this.wordsIn(pi);
    let next = list[si];
    if (!next) {
      let npi = pi + dir;
      let guard = 0;
      while (npi >= 0 && npi < this.paras.length && guard < 6) {
        if (dir > 0 && npi >= this.rendered) this.renderNext();
        const l2 = this.wordsIn(npi);
        if (l2.length) { next = dir > 0 ? l2[0] : l2[l2.length - 1]; break; }
        npi += dir; guard += 1;
      }
    }
    if (!next) return;
    this.setRoving(next);
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'center' });
  },

  onTextKey(e) {
    const span = e.target && e.target.closest ? e.target.closest('.w') : null;
    if (!span) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); this.focusFirstWord(); }
      return;
    }
    if (e.key === 'ArrowRight') { e.preventDefault(); this.moveWord(span, 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); this.moveWord(span, -1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.onWordActivate(span); }
  },

  toggleFollow() {
    this.follow = !this.follow;
    this.paintHead();
    if (!this.follow || !player.book) return;
    const lb = player.book;
    const sameBook = (lb.gutenbergId && Number(lb.gutenbergId) === Number(this.book.id))
      || (this.book.lv && lb.librivoxId === this.book.lv);
    if (sameBook) this.jumpToChapter(player.index || 0);
  },

  jumpToChapter(i) {
    const c = this.chapters && this.chapters[i];
    if (c) this.jumpTo(c.i, 0);
  },

  quoteParts(sentence, word) {
    const s = String(sentence || '');
    const ranges = phraseRanges(s);
    const re = /[A-Za-z][A-Za-z'’-]*/g;
    const out = [];
    let last = 0;
    let m;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push({ text: s.slice(last, m.index), hit: false, ph: false });
      const start = m.index;
      const end = m.index + m[0].length;
      const hit = String(m[0]).toLowerCase() === String(word || '').toLowerCase();
      const ph = ranges.some(([a, b]) => a <= start && end <= b);
      out.push({ text: m[0], hit, ph });
      last = end;
    }
    if (last < s.length) out.push({ text: s.slice(last), hit: false, ph: false });
    return out;
  },

  fillQuote(node, sentence, word) {
    for (const part of this.quoteParts(sentence, word)) {
      if (part.hit) node.appendChild(el('mark', null, part.text));
      else if (part.ph) node.appendChild(el('span', 'ph', part.text));
      else node.appendChild(document.createTextNode(part.text));
    }
  },

  jumpTo(pi, si = 0) {
    const ensure = () => {
      if (this.rendered > pi || this.rendered >= this.paras.length) return false;
      this.renderNext();
      return true;
    };
    let guard = 0;
    while (ensure() && guard < 80) guard += 1;
    const p = this.$text.querySelector(`p[data-pi="${pi}"]`);
    if (p) {
      p.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const w = p.querySelectorAll('.w')[si];
      if (w) { this.onWordActivate(w); }
    }
  },

  /* ── 진도·기억 ───────────────────────────────────────────────────────── */
  onScroll() {
    if (this.scrollTimer) return;
    this.scrollTimer = setTimeout(() => { this.scrollTimer = 0; this.updateProgress(); }, 200);
  },

  updateProgress() {
    if (!this.root || !this.paras.length) return;
    /* 진도는 '지금 화면 맨 위에 있는 문단'이 전체 문단 중 어디인지로 센다.
       아직 덜 그린 대목이 있어도 숫자가 뒤로 가지 않는다. */
    const nodes = this.$text.querySelectorAll('p[data-pi]');
    let pi = 0;
    for (const node of nodes) {
      const r = node.getBoundingClientRect();
      if (r.bottom > 120) { pi = Number(node.dataset.pi); break; }
      pi = Number(node.dataset.pi);
    }
    const pct = Math.min(100, Math.max(1, Math.round(((pi + 1) / this.paras.length) * 100)));
    const fill = this.root.querySelector('#rdFill');
    const num = this.root.querySelector('#rdPct');
    if (fill) fill.style.transform = `scaleX(${pct / 100})`;
    if (num) num.textContent = t('reader.progress', { n: pct });
    this.lastPct = pct;
    this.lastPi = pi;
    this.paintBookmarkBtn();
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = 0;
      const prev = progress.get(this.book.id);
      progress.set(this.book.id, {
        pct: Math.max(pct, prev?.pct || 0), para: pi,
        title: this.book.title, ko: this.book.ko || '', opened: true,
      });
      /* 이어 읽기 — 장·문단을 따로 적어 두어 서재에서 '3장 · 12문단'을 보여 준다 */
      const ch = this.chapterOf(pi);
      this.savedPos = readpos.set(this.keyOf(), {
        id: this.book.id, source: this.source, title: this.book.title, ko: this.book.ko || '',
        pi, ch: ch.index, chTitle: ch.title || '', pct: Math.max(pct, prev?.pct || 0),
      });
    }, 900);
  },

  /* 이어 읽기 — 잠깐 뜨는 알림. 화면을 위로 올리지 않아도 지금 어디서 이어 읽는지 보인다. */
  showResumeToast(pi) {
    this.hideResumeToast();
    const box = document.createElement('div');
    box.className = 'rd-toast';
    box.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.className = 'rd-toast-text';
    text.textContent = t('reader.resumeLine', { where: this.positionLabel(pi) });
    const start = document.createElement('button');
    start.type = 'button';
    start.className = 'btn ghost small';
    start.textContent = t('reader.startOver');
    start.addEventListener('click', () => {
      readpos.clear(this.keyOf());
      this.savedPos = null;
      this.hideResumeToast();
      this.paintHead();
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'icon-btn';
    close.setAttribute('aria-label', t('common.close'));
    close.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
    close.addEventListener('click', () => this.hideResumeToast());
    box.append(text, start, close);
    document.body.appendChild(box);
    this._toast = box;
    this._toastTimer = setTimeout(() => this.hideResumeToast(), 9000);
  },

  hideResumeToast() {
    if (this._toastTimer) { clearTimeout(this._toastTimer); this._toastTimer = 0; }
    if (this._toast) { this._toast.remove(); this._toast = null; }
  },

  restore() {
    const saved = this.savedPos || progress.get(this.book.id);
    if (!saved) { progress.set(this.book.id, { opened: true, pct: 0, title: this.book.title, ko: this.book.ko || '' }); return; }
    const para = Number(saved.pi != null ? saved.pi : saved.para) || 0;
    if (para > 0) {
      let guard = 0;
      while (this.rendered <= para && this.rendered < this.paras.length && guard < 60) { this.renderNext(); guard += 1; }
      const p = this.$text.querySelector(`p[data-pi="${para}"]`);
      if (p) p.scrollIntoView({ block: 'start' });
      this.lastPi = para;
      this.showResumeToast(para);
    }
    progress.set(this.book.id, { opened: true, title: this.book.title, ko: this.book.ko || '' });
  },
};

