/* views.js — 서재(홈)·원서 찾기·오디오북·쉬운 위키·단어장 화면 */

import { t, lang } from './i18n.js';
import * as api from './api.js';
import { BOOKS, LEVELS, THEMES, coverOf, gutUrl, seUrl, parseClock } from './data-books.js';
import { seMeta } from './data-se.js';
import { player } from './player.js';
import { words as wordStore, progress, listening, days, exportWords, download, audioPos, readpos, bookmarks, srs } from './store.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

const NATIVE_NAMES = { ko: '한국어', en: 'English' };

const bookName = (b) => (lang() === 'ko' && b.ko ? b.ko : b.title);

const toneOf = (str) => {
  let h = 0;
  for (let i = 0; i < String(str).length; i += 1) h = (h * 31 + String(str).charCodeAt(i)) % 997;
  return h % 6;
};

const cover = (b) => {
  const img = el('img', 'cover');
  img.src = coverOf(b.id);
  img.alt = '';
  img.width = 240;
  img.height = 360;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => { img.classList.add('missing'); img.removeAttribute('src'); });
  return img;
};

const levelBadge = (lv) => {
  if (!lv) return null;
  const s = el('span', `badge lv-${lv}`, t(`level.${lv}`));
  return s;
};

const clockText = (sec) => {
  const n = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const ss = n % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`;
};

const minutesText = (min) => {
  if (!min) return '';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}${t('common.hours')} ${m}${t('common.min')}` : `${m}${t('common.min')}`;
};

/* ── 공통: 책 카드 ──────────────────────────────────────────────────────── */
function bookCard(b, opts = {}) {
  const card = el('article', 'book');
  const link = el('a', 'book-cover');
  link.href = `#/read?id=${b.id}`;
  link.setAttribute('aria-label', `${bookName(b)} ${t('common.read')}`);
  link.appendChild(cover(b));
  const badge = levelBadge(b.level);
  if (badge) link.appendChild(badge);
  card.appendChild(link);

  const body = el('div', 'book-body');
  const h3 = el('h3', 'book-title');
  h3.textContent = bookName(b);
  body.appendChild(h3);
  const sub = el('span', 'book-sub');
  sub.textContent = [b.author, lang() === 'ko' ? b.title : ''].filter(Boolean).join(' · ');
  body.appendChild(sub);
  if (b.note) body.appendChild(el('p', 'book-note', b.note[lang()] || b.note.ko));
  if (opts.meta) body.appendChild(el('span', 'book-meta', opts.meta));
  if (opts.resume) body.appendChild(el('span', 'book-meta resume-line', opts.resume));

  const acts = el('div', 'book-acts');
  const read = el('a', 'btn small', t('common.read'));
  read.href = `#/read?id=${b.id}`;
  acts.appendChild(read);
  if (b.lv) {
    const listen = el('button', 'btn ghost small');
    listen.type = 'button';
    listen.dataset.play = String(b.lv);
    listen.dataset.title = b.title;
    listen.dataset.gid = String(b.id);
    listen.textContent = opts.resume ? t('audio.resume') : t('common.listen');
    acts.appendChild(listen);
  }
  if (b.se) {
    const se = el('a', 'link-small');
    se.href = seUrl(b.se);
    se.target = '_blank';
    se.rel = 'noopener';
    se.textContent = 'Standard Ebooks';
    acts.appendChild(se);
  }
  body.appendChild(acts);
  card.appendChild(body);
  return card;
}

/* 결과 카드 (Gutenberg 검색 결과 — 레벨 정보 없음) */
function resultCard(r) {
  const card = el('article', 'book result');
  const link = el('a', 'book-cover typo-cover');
  link.href = `#/read?id=${r.id}`;
  link.dataset.tone = String(toneOf(r.title));
  link.innerHTML = `<span class="typo-title"></span><span class="typo-author"></span>`;
  link.querySelector('.typo-title').textContent = r.title;
  link.querySelector('.typo-author').textContent = (r.authors || []).join(', ') || 'Project Gutenberg';
  card.appendChild(link);

  const body = el('div', 'book-body');
  body.appendChild(el('h3', 'book-title', r.title));
  const author = (r.authors || []).join(', ');
  if (author) body.appendChild(el('span', 'book-sub', author));
  const meta = [r.downloads ? `${Number(r.downloads).toLocaleString(lang() === 'ko' ? 'ko-KR' : 'en-US')} ↓` : '', r.subjects?.[0] || ''].filter(Boolean).join(' · ');
  if (meta) body.appendChild(el('span', 'book-meta', meta));
  const acts = el('div', 'book-acts');
  const read = el('a', 'btn small', t('find.readNow'));
  read.href = `#/read?id=${r.id}`;
  acts.appendChild(read);
  const ext = el('a', 'link-small', 'Gutenberg');
  ext.href = gutUrl(r.id);
  ext.target = '_blank';
  ext.rel = 'noopener';
  acts.appendChild(ext);
  body.appendChild(acts);
  card.appendChild(body);
  return card;
}

/* ── 이어 읽기 목록 ─────────────────────────────────────────────────────
   readpos(장·문단까지 적은 새 기록)를 먼저 쓰고, 그 전에 읽던 책은 progress 로 메운다. */
const continueList = (n = 3) => {
  const out = [];
  const seen = new Set();
  for (const r of readpos.recent(n * 2)) {
    const key = r.source === 'wiki' ? `w:${r.id}` : `g:${r.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      key, id: r.id, source: r.source || 'gutenberg', title: r.title || `#${r.id}`, ko: r.ko || '',
      pi: r.pi || 0, ch: typeof r.ch === 'number' ? r.ch : -1, chTitle: r.chTitle || '',
      pct: r.pct || 0, at: r.at || 0,
    });
  }
  for (const p of progress.recent(n * 2)) {
    const key = `g:${p.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const b = BOOKS.find(x => Number(x.id) === Number(p.id));
    out.push({
      key, id: p.id, source: 'gutenberg', title: p.title || (b && b.title) || `#${p.id}`, ko: p.ko || (b && b.ko) || '',
      pi: p.para || 0, ch: -1, chTitle: '', pct: p.pct || 0, at: p.at || 0,
    });
  }
  return out.sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, n);
};

const continueHref = (c) => (c.source === 'wiki'
  ? `#/read?wiki=${encodeURIComponent(c.id)}&para=${c.pi || 0}`
  : `#/read?id=${c.id}&para=${c.pi || 0}`);

const positionText = (c) => {
  if (c.ch >= 0) return t('hub.atChapter', { ch: c.ch + 1, p: (c.pi || 0) + 1 });
  if (c.pi) return t('hub.atPara', { p: c.pi + 1 });
  return t('hub.atStart');
};

/* ── 서재(홈) ─────────────────────────────────────────────────────────── */
export function renderHub(root) {
  root.innerHTML = '';
  const wrap = el('div', 'view hub');

  const hero = el('section', 'hero');
  hero.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 허브 문구만
    `
    <p class="kicker">${t('app.kicker')}</p>
    <h1>${t('hub.title')}</h1>
    <p class="lede">${t('hub.lede')}</p>`;
  const cta = el('div', 'hero-cta');
  const start = el('a', 'btn primary', t('hub.start'));
  start.href = '#/read?id=11';
  const find = el('a', 'btn ghost', t('nav.find'));
  find.href = '#/find';
  cta.append(start, find);
  hero.appendChild(cta);
  wrap.appendChild(hero);

  // 내 기록
  const stats = el('section', 'stats');
  stats.setAttribute('aria-label', t('hub.stats'));
  const wordCount = wordStore.all().length;
  const readCount = Object.values(progress.all()).filter(v => v.pct > 0 || v.opened).length;
  const listenMin = Math.round(listening.get() / 60);
  const streak = days.streak();
  stats.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 숫자 통계(wordCount·readCount·listenMin·streak)와 t()만
    `
    <div class="stat"><span class="stat-k">${t('hub.statWords')}</span><strong class="stat-v">${wordCount}</strong></div>
    <div class="stat"><span class="stat-k">${t('hub.statRead')}</span><strong class="stat-v">${readCount}</strong></div>
    <div class="stat"><span class="stat-k">${t('hub.statListen')}</span><strong class="stat-v">${listenMin}<small>${t('common.min')}</small></strong></div>
    <div class="stat"><span class="stat-k">${t('hub.statStreak')}</span><strong class="stat-v">${streak}<small>${lang() === 'en' ? (streak === 1 ? 'day' : 'days') : t('hub.day')}</small></strong></div>`;
  wrap.appendChild(stats);

  // 이어 읽기 — 문단까지 기억해 '3장 · 12문단부터'를 보여 준다
  const cont = continueList(3);
  const contSection = el('section', 'continue');
  contSection.appendChild(el('h2', null, t('hub.continue')));
  if (!cont.length) {
    contSection.appendChild(el('p', 'muted', t('hub.continueEmpty')));
  } else {
    const row = el('div', 'continue-row');
    for (const c of cont) {
      const card = el('a', 'cont-card');
      card.href = continueHref(c);
      const pct = Math.max(0, Math.min(100, c.pct || 0));
      card.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 숫자 pct와 t()만 — 제목·위치는 textContent로 채움
        `<span class="cont-title"></span><span class="cont-where"></span><span class="cont-bar"><i style="transform:scaleX(${pct / 100})"></i></span><span class="cont-pct">${t('reader.progress', { n: pct })}</span>`;
      card.querySelector('.cont-title').textContent = c.ko && lang() === 'ko' ? c.ko : c.title;
      card.querySelector('.cont-where').textContent = positionText(c);
      row.appendChild(card);
    }
    contSection.appendChild(row);
  }
  wrap.appendChild(contSection);

  // 다섯 서재
  const src = el('section', 'sources');
  src.appendChild(el('h2', null, t('hub.sources')));
  const grid = el('div', 'source-grid');
  const cards = [
    { key: 'gutenberg', href: '#/find', mark: 'G' },
    { key: 'se', href: '#/find?se=1', mark: 'SE' },
    { key: 'librivox', href: '#/audio', mark: 'LV' },
    { key: 'wiki', href: '#/wiki', mark: 'W' },
    { key: 'catalog', href: '#catalog', mark: '37' },
  ];
  for (const c of cards) {
    const a = el('a', `source s-${c.key}`);
    a.href = c.href;
    a.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 정적 cards 배열 상수(c.mark·c.key)와 t()만
      `<span class="src-mark" aria-hidden="true">${c.mark}</span>
      <strong class="src-name">${t(`src.${c.key}.name`)}</strong>
      <span class="src-desc">${t(`src.${c.key}.desc`)}</span>
      <span class="src-go">${t(`src.${c.key}.action`)} →</span>`;
    grid.appendChild(a);
  }
  src.appendChild(grid);
  wrap.appendChild(src);

  // 카탈로그
  const cat = el('section', 'catalog');
  cat.id = 'catalog';
  cat.appendChild(el('h2', null, t('hub.catalog')));
  cat.appendChild(el('p', 'muted', t('hub.catalogLede')));

  const filters = el('div', 'filters');
  const levelChips = el('div', 'chips');
  levelChips.setAttribute('role', 'group');
  levelChips.setAttribute('aria-label', t('hub.level'));
  const all = el('button', 'chip', t('find.all'));
  all.type = 'button';
  all.dataset.level = 'all';
  all.setAttribute('aria-pressed', 'true');
  levelChips.appendChild(all);
  for (const lv of LEVELS) {
    const b = el('button', 'chip', lv.label[lang()]);
    b.type = 'button';
    b.dataset.level = lv.id;
    b.setAttribute('aria-pressed', 'false');
    b.title = lv.desc[lang()];
    levelChips.appendChild(b);
  }
  filters.appendChild(levelChips);

  const themeChips = el('div', 'chips themes');
  themeChips.setAttribute('role', 'group');
  themeChips.setAttribute('aria-label', t('hub.theme'));
  const allT = el('button', 'chip', t('find.all'));
  allT.type = 'button';
  allT.dataset.theme = 'all';
  allT.setAttribute('aria-pressed', 'true');
  themeChips.appendChild(allT);
  for (const th of THEMES) {
    const b = el('button', 'chip', th.label[lang()]);
    b.type = 'button';
    b.dataset.theme = th.id;
    b.setAttribute('aria-pressed', 'false');
    themeChips.appendChild(b);
  }
  filters.appendChild(themeChips);
  cat.appendChild(filters);

  const list = el('div', 'book-grid');
  cat.appendChild(list);

  const paint = () => {
    const lv = filters.querySelector('.chips [data-level][aria-pressed="true"]')?.dataset.level || 'all';
    const th = filters.querySelector('.themes [data-theme][aria-pressed="true"]')?.dataset.theme || 'all';
    list.innerHTML = '';
    const rows = BOOKS.filter(b => (lv === 'all' || b.level === lv) && (th === 'all' || b.theme === th));
    for (const b of rows) list.appendChild(bookCard(b));
  };
  filters.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-level], button[data-theme]');
    if (!b) return;
    const group = b.dataset.level ? filters.querySelectorAll('[data-level]') : filters.querySelectorAll('[data-theme]');
    group.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    paint();
  });
  paint();
  wrap.appendChild(cat);

  // 사용법
  const how = el('section', 'howto');
  how.appendChild(el('h2', null, t('hub.howTo')));
  const ol = el('ol', 'steps');
  for (const k of ['hub.how1', 'hub.how2', 'hub.how3', 'hub.how4']) {
    const li = el('li');
    li.textContent = t(k);
    ol.appendChild(li);
  }
  how.appendChild(ol);
  wrap.appendChild(how);

  root.appendChild(wrap);
  root.addEventListener('click', onPlayClick);
}

/* ── 원서 찾기 ─────────────────────────────────────────────────────────── */
export async function renderFind(root, params) {
  root.innerHTML = '';
  const wrap = el('div', 'view find');
  const head = el('section', 'page-head');
  head.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 제목·리드만
    `<h1>${t('find.title')}</h1><p class="lede">${t('find.lede')}</p>`;
  wrap.appendChild(head);

  const seOnly = params.get('se') === '1';
  wrap.appendChild(searchForm(t('find.placeholder'), async (q) => {
    const out = await api.searchGutenberg(q);
    return out.books;
  }, (list, holder) => {
    if (!list.length) {
      holder.appendChild(el('p', 'muted empty-line', t('find.empty')));
      return;
    }
    const grid = el('div', 'book-grid');
    for (const r of list) grid.appendChild(resultCard(r));
    holder.appendChild(grid);
  }, t('find.results')));

  const hint = el('p', 'muted hint', t('find.hint'));
  wrap.appendChild(hint);

  // Standard Ebooks 판본 모음
  const seSection = el('section', 'catalog');
  seSection.appendChild(el('h2', null, t('src.se.name')));
  seSection.appendChild(el('p', 'muted', t('src.se.desc')));
  const seGrid = el('div', 'se-grid');
  for (const b of BOOKS.filter(x => x.se)) {
    const m = seMeta(b.se);
    const card = el('a', 'se-card');
    card.href = seUrl(b.se);
    card.target = '_blank';
    card.rel = 'noopener';
    card.dataset.se = b.se;
    const coverBox = el('span', 'se-cover');
    if (m && m.cover) {
      const img = el('img', 'se-img');
      img.src = m.cover;
      img.alt = t('find.seCover', { t: b.title });
      img.width = 92;
      img.height = 138;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => coverBox.classList.add('missing'));
      coverBox.appendChild(img);
    }
    card.appendChild(coverBox);
    const body = el('span', 'se-body');
    body.appendChild(el('span', 'se-title', bookName(b)));
    body.appendChild(el('span', 'se-author', b.author));
    body.appendChild(el('span', 'se-note', m && m.abstract ? m.abstract : b.note[lang()]));
    if (m) {
      const bits = [];
      if (m.words) bits.push(t('find.seMeta', { w: m.words.toLocaleString(lang() === 'ko' ? 'ko-KR' : 'en-US'), d: (m.published || '').slice(0, 4) }));
      body.appendChild(el('span', 'se-meta', bits.join(' · ')));
    }
    card.appendChild(body);
    seGrid.appendChild(card);
  }
  seSection.appendChild(seGrid);
  wrap.appendChild(seSection);

  root.appendChild(wrap);
  root.addEventListener('click', onPlayClick);
  if (seOnly) seSection.scrollIntoView({ block: 'start' });
}

/* ── 검색 폼(공통) ─────────────────────────────────────────────────────── */
function searchForm(placeholder, run, paint, resultLabel) {
  const box = el('div', 'search-block');
  const form = el('form', 'search');
  form.setAttribute('role', 'search');
  const input = el('input');
  input.type = 'search';
  input.name = 'q';
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', placeholder);
  const btn = el('button', 'btn primary', t('common.search'));
  btn.type = 'submit';
  form.append(input, btn);
  box.appendChild(form);

  const status = el('p', 'muted status');
  status.setAttribute('role', 'status');
  box.appendChild(status);
  const results = el('div', 'results');
  box.appendChild(results);

  let last = '';
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q || q === last) return;
    last = q;
    status.textContent = t('find.searching');
    results.innerHTML = '';
    try {
      const list = await run(q);
      status.textContent = list.length ? resultLabel.replace('{n}', String(list.length)) : '';
      paint(list, results);
    } catch (err) {
      status.textContent = err?.message && err.message !== 'HTTP 502' ? err.message : t('err.network');
    }
  });
  return box;
}

/* ── 오디오북 ─────────────────────────────────────────────────────────── */
export async function renderAudio(root) {
  root.innerHTML = '';
  const wrap = el('div', 'view audio');
  const head = el('section', 'page-head');
  head.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 제목·리드만
    `<h1>${t('audio.title')}</h1><p class="lede">${t('audio.lede')}</p>`;
  wrap.appendChild(head);

  // 바로 들을 수 있는 책(카탈로그 중 LibriVox 번호가 있는 것)
  const shelf = el('section', 'catalog');
  shelf.appendChild(el('h2', null, t('audio.shelf')));
  const grid = el('div', 'book-grid');
  for (const b of BOOKS.filter(x => x.lv)) {
    const pos = audioPos.get(`lv:${b.lv}`);
    const resume = pos ? t('audio.resumeAt', { ch: (pos.i || 0) + 1, t: clockText(pos.t) }) : '';
    grid.appendChild(bookCard(b, { resume }));
  }
  shelf.appendChild(grid);
  wrap.appendChild(shelf);

  const searchBox = el('section', 'catalog');
  searchBox.appendChild(el('h2', null, t('nav.audio')));
  searchBox.appendChild(searchForm(t('audio.placeholder'), async (q) => {
    const out = await api.getLibrivox({ q });
    return out.books || [];
  }, (list, holder) => {
    if (!list.length) { holder.appendChild(el('p', 'muted empty-line', t('audio.notFound'))); return; }
    const ul = el('div', 'lv-list');
    for (const b of list) ul.appendChild(lvCard(b));
    holder.appendChild(ul);
  }, '{n}'));
  wrap.appendChild(searchBox);

  root.appendChild(wrap);
  root.addEventListener('click', onPlayClick);
}

function lvCard(b) {
  const card = el('article', 'lv-card');
  const info = el('div', 'lv-info');
  info.appendChild(el('h3', 'book-title', b.title));
  info.appendChild(el('span', 'book-sub', (b.authors || []).join(', ') || '—'));
  const meta = [b.totaltime ? minutesText(parseClock(b.totaltime)) : '', b.sections ? `${b.sections} ${t('audio.chapters')}` : '', b.language].filter(Boolean).join(' · ');
  info.appendChild(el('span', 'book-meta', meta));
  if (b.description) info.appendChild(el('p', 'book-note', b.description.slice(0, 180)));
  card.appendChild(info);

  const acts = el('div', 'lv-acts');
  const play = el('button', 'btn small');
  play.type = 'button';
  play.dataset.lv = b.id;
  play.dataset.title = b.title;
  play.textContent = t('common.listen');
  acts.appendChild(play);
  if (b.chapters.length) {
    const ch = el('button', 'btn ghost small');
    ch.type = 'button';
    ch.dataset.chapters = b.id;
    ch.textContent = `${t('audio.chapters')} ${b.chapters.length}`;
    acts.appendChild(ch);
  }
  const ext = el('a', 'link-small', 'LibriVox');
  ext.href = b.urlLibrivox || 'https://librivox.org/';
  ext.target = '_blank';
  ext.rel = 'noopener';
  acts.appendChild(ext);
  card.appendChild(acts);
  card._book = b;
  return card;
}

/* 재생 버튼 공통 처리 */
async function onPlayClick(e) {
  const btn = e.target.closest('[data-play], [data-lv], [data-chapters]');
  if (!btn) return;
  const lvId = btn.dataset.play || btn.dataset.lv || btn.dataset.chapters;
  if (!lvId) return;
  btn.setAttribute('disabled', 'true');
  try {
    const out = await api.getLibrivox({ id: lvId });
    const b = (out.books || [])[0];
    if (!b || !b.chapters.length) throw new Error(t('audio.notFound'));
    const gid = btn.dataset.gid ? Number(btn.dataset.gid) : gutenbergIdFrom(b);
    player.open({ title: b.title, chapters: b.chapters, totaltime: b.totaltime, gutenbergId: gid, librivoxId: b.id });
    document.documentElement.classList.add('has-dock');
  } catch (err) {
    btn.removeAttribute('disabled');
    const msg = el('p', 'muted empty-line', err?.message || t('err.network'));
    btn.closest('.book-acts, .lv-acts')?.appendChild(msg);
    return;
  }
  btn.removeAttribute('disabled');
}

const gutenbergIdFrom = (b) => {
  const m = String(b.urlText || '').match(/gutenberg\.org\/(?:ebooks|etext)\/(\d+)/);
  return m ? Number(m[1]) : 0;
};

/* ── 쉬운 위키 ─────────────────────────────────────────────────────────── */
const WIKI_SUGGESTIONS = ['Albert Einstein', 'Solar System', 'Marie Curie', 'Volcano', 'Honey bee', 'Leonardo da Vinci', 'Photosynthesis', 'Great Wall of China'];

export async function renderWiki(root) {
  root.innerHTML = '';
  const wrap = el('div', 'view wiki');
  const head = el('section', 'page-head');
  head.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 제목·리드만
    `<h1>${t('wiki.title')}</h1><p class="lede">${t('wiki.lede')}</p>`;
  wrap.appendChild(head);

  const box = el('section', 'catalog');
  const form = el('form', 'search');
  form.setAttribute('role', 'search');
  const input = el('input');
  input.type = 'search';
  input.placeholder = t('wiki.placeholder');
  input.setAttribute('aria-label', t('wiki.placeholder'));
  input.autocomplete = 'off';
  const submit = el('button', 'btn primary', t('common.search'));
  submit.type = 'submit';
  form.append(input, submit);
  box.appendChild(form);

  const status = el('p', 'muted status');
  status.setAttribute('role', 'status');
  box.appendChild(status);
  const results = el('div', 'wiki-results');
  box.appendChild(results);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    status.textContent = t('find.searching');
    results.innerHTML = '';
    try {
      const list = await api.wikiSearch(q);
      status.textContent = list.length ? t('find.results', { n: list.length }) : t('wiki.notFound');
      for (const r of list) results.appendChild(await wikiCard(r.title, r.snippet));
    } catch {
      status.textContent = t('err.network');
    }
  });
  wrap.appendChild(box);

  const sug = el('section', 'catalog');
  sug.appendChild(el('h2', null, t('wiki.suggest')));
  const grid = el('div', 'wiki-grid');
  for (const title of WIKI_SUGGESTIONS) {
    const a = el('a', 'wiki-tile');
    a.href = `#/read?wiki=${encodeURIComponent(title)}`;
    a.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t('wiki.read')만
      `<span class="wiki-tile-title"></span><span class="wiki-tile-go">${t('wiki.read')} →</span>`;
    a.querySelector('.wiki-tile-title').textContent = title;
    grid.appendChild(a);
  }
  sug.appendChild(grid);
  const rnd = el('button', 'btn ghost', t('wiki.random'));
  rnd.type = 'button';
  rnd.addEventListener('click', async () => {
    rnd.disabled = true;
    try {
      const title = await api.wikiRandom();
      if (title) location.hash = `#/read?wiki=${encodeURIComponent(title)}`;
    } catch { status.textContent = t('err.network'); }
    rnd.disabled = false;
  });
  sug.appendChild(rnd);
  wrap.appendChild(sug);
  wrap.appendChild(el('p', 'muted', t('wiki.source')));

  root.appendChild(wrap);
}

async function wikiCard(title, snippet) {
  const card = el('article', 'wiki-card');
  const left = el('div', 'wiki-card-body');
  left.appendChild(el('h3', 'book-title', title));
  if (snippet) left.appendChild(el('p', 'book-note', snippet));
  const go = el('a', 'btn small', t('wiki.read'));
  go.href = `#/read?wiki=${encodeURIComponent(title)}`;
  left.appendChild(go);
  card.appendChild(left);
  try {
    const s = await api.wikiSummary(title);
    if (s.thumb) {
      const img = el('img', 'thumb');
      img.src = s.thumb;
      img.alt = '';
      img.width = 120;
      img.height = 120;
      img.loading = 'lazy';
      img.addEventListener('error', () => img.remove());
      card.insertBefore(img, left);
    }
    if (s.description) left.insertBefore(el('span', 'book-sub', s.description), left.children[1] || null);
  } catch { /* 요약이 없어도 문서는 읽을 수 있다 */ }
  return card;
}

/* ── 단어장 ───────────────────────────────────────────────────────────── */
const SRS_FILTERS = ['all', 'today', 'new', 'mastered'];

const srsState = (key) => {
  if (srs.isMastered(key)) return 'mastered';
  if (srs.isNew(key)) return 'new';
  if (srs.isDueToday(key)) return 'due';
  return 'later';
};

const stateBadge = (key, w) => {
  const st = srsState(key);
  const label = st === 'mastered' ? t('words.stateMastered')
    : st === 'new' ? t('words.stateNew')
      : st === 'due' ? t('words.stateDue')
        : t('words.stateLater', { n: Math.max(1, srs.daysLeft(key) || 1) });
  return el('span', `srs-badge st-${st}`, label);
};

export function renderWords(root) {
  root.innerHTML = '';
  const wrap = el('div', 'view words');
  const head = el('section', 'page-head');
  head.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — t() 번역 제목·리드만
    `<h1>${t('words.title')}</h1><p class="lede">${t('words.lede')}</p>`;
  wrap.appendChild(head);

  const all = wordStore.all();
  const bar = el('div', 'words-bar');
  const count = el('p', 'words-count', t('words.count', { n: all.length }));
  const search = el('input');
  search.type = 'search';
  search.placeholder = t('words.search');
  search.setAttribute('aria-label', t('words.search'));
  const rev = el('div', 'export words-review');
  if (all.length) {
    const card = el('a', 'btn small', t('words.review'));
    card.href = '#/review';
    const quiz = el('a', 'btn ghost small', t('words.quiz'));
    quiz.href = '#/review?mode=quiz';
    const listen = el('a', 'btn ghost small', t('words.listen'));
    listen.href = '#/review?mode=dictation';
    rev.append(card, quiz, listen);
  }
  bar.append(count, search, rev);
  const exp = el('div', 'export');
  exp.appendChild(el('span', 'muted', t('words.export')));
  for (const kind of ['txt', 'md', 'json', 'tsv', 'csv']) {
    const key = kind === 'md' ? 'Md' : kind === 'txt' ? 'Txt' : kind === 'json' ? 'Json' : kind.toUpperCase();
    const b = el('button', 'btn ghost small', t(`words.export${key}`));
    b.type = 'button';
    b.dataset.export = kind;
    if (!all.length) b.disabled = true;
    exp.appendChild(b);
  }
  bar.append(exp);
  wrap.appendChild(bar);

  /* 범위 필터 — 오늘 복습할 것만, 새 낱말만, 익힌 것만 */
  const filters = el('div', 'filters srs-filters');
  const chips = el('div', 'chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', t('words.filterLabel'));
  filters.appendChild(chips);
  wrap.appendChild(filters);
  let filter = 'all';

  wrap.appendChild(el('h2', null, t('words.saved')));
  const list = el('div', 'word-list');
  wrap.appendChild(list);

  const paintChips = () => {
    const keys = wordStore.all().map(x => x.k);
    const c = srs.counts(keys);
    const rows = [
      ['all', t('words.filterAll'), c.all],
      ['today', t('words.filterToday'), c.today],
      ['new', t('words.filterNew'), c.fresh],
      ['mastered', t('words.filterMastered'), c.mastered],
    ];
    chips.innerHTML = '';
    for (const [id, label, n] of rows) {
      const b = el('button', 'chip', `${label} ${n}`);
      b.type = 'button';
      b.dataset.filter = id;
      b.setAttribute('aria-pressed', String(filter === id));
      b.addEventListener('click', () => { filter = id; paintChips(); paint(); });
      chips.appendChild(b);
    }
  };

  const keepFilter = (key) => {
    if (filter === 'all') return true;
    if (filter === 'today') return !srs.isMastered(key) && (srs.isNew(key) || srs.isDueToday(key));
    if (filter === 'new') return srs.isNew(key);
    if (filter === 'mastered') return srs.isMastered(key);
    return true;
  };

  const paint = () => {
    const q = search.value.trim().toLowerCase();
    const rows = wordStore.all().filter(x => keepFilter(x.k))
      .filter(x => !q || x.w.toLowerCase().includes(q) || (x.gloss || '').toLowerCase().includes(q) || (x.note || '').toLowerCase().includes(q));
    list.innerHTML = '';
    count.textContent = t('words.count', { n: rows.length });
    exp.querySelectorAll('[data-export]').forEach(b => { b.disabled = !rows.length; });
    if (!rows.length) {
      list.appendChild(el('p', 'muted empty-line', filter === 'all' ? t('words.empty') : t('words.emptyFilter')));
      return;
    }
    for (const x of rows) {
      const row = el('div', 'word-row');
      const main = el('div', 'word-main');
      const h = el('p', 'word-line');
      h.appendChild(el('strong', null, x.w));
      if (x.pos) h.appendChild(el('span', 'tag', x.pos));
      if (x.gloss) h.appendChild(el('span', 'gloss', ` — ${x.gloss}`));
      h.appendChild(stateBadge(x.k, x));
      main.appendChild(h);
      if (x.sentence) main.appendChild(el('p', 'quote small', `“${x.sentence}”`));
      if (x.note) main.appendChild(el('p', 'word-note', x.note));
      const meta = [x.book, x.loc, x.at ? new Date(x.at).toLocaleDateString(lang() === 'ko' ? 'ko-KR' : 'en-US') : ''].filter(Boolean).join(' · ');
      if (meta) main.appendChild(el('p', 'src', `${t('words.from')}: ${meta}`));
      row.appendChild(main);

      const acts = el('div', 'word-acts');
      const say = el('button', 'icon-btn');
      say.type = 'button';
      say.dataset.say = x.w;
      say.setAttribute('aria-label', `${t('words.speak')} ${x.w}`);
      say.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l4 3V7L7 10H4Z"/><path d="M15 9a4 4 0 0 1 0 6"/></svg>';
      const del = el('button', 'icon-btn');
      del.type = 'button';
      del.dataset.del = x.w;
      del.setAttribute('aria-label', t('words.remove', { w: x.w }));
      del.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12"/></svg>';
      acts.append(say, del);
      row.appendChild(acts);
      list.appendChild(row);
    }
  };
  paintChips();
  paint();

  search.addEventListener('input', paint);
  wrap.addEventListener('click', (e) => {
    const ex = e.target.closest('[data-export]');
    if (ex) {
      const rows = wordStore.all();
      if (!rows.length) return;
      const out = exportWords(rows, lang());
      const kind = ex.dataset.export;
      const mime = kind === 'json' ? 'application/json' : kind === 'md' ? 'text/markdown' : kind === 'csv' ? 'text/csv' : 'text/plain';
      download(out[kind], `${out.name}.${kind}`, mime);
      return;
    }
    const say = e.target.closest('[data-say]');
    if (say) {
      const u = new SpeechSynthesisUtterance(say.dataset.say);
      u.lang = 'en-US';
      u.rate = 0.92;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) { wordStore.remove(del.dataset.del); paintChips(); paint(); }
  });

  /* 문단 표시(책갈피) — 리더에서 달아 둔 메모를 여기서 모아 본다 */
  wrap.appendChild(markSection());

  root.appendChild(wrap);
}

/* 문단 표시 목록 — 책 이름·장·문단, 본문 한 줄, 메모(고쳐 쓸 수 있다) */
function markSection() {
  const sec = el('section', 'marks');
  sec.appendChild(el('h2', null, t('words.marks')));
  const items = bookmarks.recent(60);
  if (!items.length) {
    sec.appendChild(el('p', 'muted', t('words.marksEmpty')));
    return sec;
  }
  sec.appendChild(el('p', 'muted', t('words.marksLede', { n: items.length })));
  const list = el('div', 'mark-list');
  for (const m of items) {
    const row = el('article', 'mark-row');
    const top = el('div', 'mark-top');
    const jump = el('a', 'mark-jump');
    jump.href = m.source === 'wiki'
      ? `#/read?wiki=${encodeURIComponent(m.bookId)}&para=${m.pi || 0}`
      : `#/read?id=${m.bookId}&para=${m.pi || 0}`;
    jump.textContent = `${m.ko && lang() === 'ko' ? m.ko : m.title} · ${m.ch >= 0
      ? t('hub.atChapter', { ch: (m.ch || 0) + 1, p: (m.pi || 0) + 1 })
      : t('hub.atPara', { p: (m.pi || 0) + 1 })}`;
    top.appendChild(jump);
    const del = el('button', 'icon-btn');
    del.type = 'button';
    del.dataset.mark = m.id;
    del.setAttribute('aria-label', t('words.markDelete'));
    del.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12"/></svg>';
    top.appendChild(del);
    row.appendChild(top);
    if (m.text) row.appendChild(el('p', 'quote small', `“${m.text}”`));
    const note = el('textarea', 'mark-note');
    note.rows = 2;
    note.maxLength = 500;
    note.value = m.note || '';
    note.placeholder = t('words.markNote');
    note.setAttribute('aria-label', t('words.markNote'));
    row.appendChild(note);
    const foot = el('div', 'mark-foot');
    const save = el('button', 'btn ghost small', t('common.save'));
    save.type = 'button';
    save.dataset.saveMark = m.id;
    const state = el('span', 'muted mark-state');
    foot.append(save, state);
    row.appendChild(foot);
    row.dataset.book = String(m.key);
    row.dataset.pi = String(m.pi);
    list.appendChild(row);
  }
  sec.appendChild(list);
  sec.addEventListener('click', (e) => {
    const del = e.target.closest('[data-mark]');
    if (del) {
      const row = del.closest('.mark-row');
      bookmarks.remove(row.dataset.book, Number(row.dataset.pi));
      row.remove();
      if (!list.children.length) {
        list.remove();
        sec.appendChild(el('p', 'muted', t('words.marksEmpty')));
      }
      return;
    }
    const save = e.target.closest('[data-saveMark]');
    if (save) {
      const row = save.closest('.mark-row');
      const note = row.querySelector('.mark-note').value;
      bookmarks.setNote(row.dataset.book, Number(row.dataset.pi), note);
      const st = row.querySelector('.mark-state');
      if (st) { st.textContent = t('words.markSaved'); setTimeout(() => { if (st.isConnected) st.textContent = ''; }, 1800); }
    }
  });
  return sec;
}

export { bookName, cover, minutesText };
