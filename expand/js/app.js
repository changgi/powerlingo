/* app.js — 화면 뼈대·주소(#/…)·언어 전환
   주소 예: #/hub  #/find  #/audio  #/wiki  #/words  #/read?id=1342  #/read?wiki=Albert%20Einstein */

import { t, setLang, lang } from './i18n.js';
import { settings, days } from './store.js';
import { reader } from './reader.js';
import { player } from './player.js';
import { renderHub, renderFind, renderAudio, renderWiki, renderWords } from './views.js';
import { renderReview } from './review.js';

const $ = (s) => document.querySelector(s);
let currentView = '';
let lastParams = new URLSearchParams();

const ROUTES = {
  hub: { title: 'nav.hub', render: (root) => renderHub(root) },
  find: { title: 'find.title', render: (root, p) => renderFind(root, p) },
  audio: { title: 'audio.title', render: (root) => renderAudio(root) },
  wiki: { title: 'wiki.title', render: (root) => renderWiki(root) },
  words: { title: 'words.title', render: (root) => renderWords(root) },
  review: { title: 'review.title', render: (root, p) => renderReview(root, p) },
  read: { title: 'nav.hub', render: (root, p) => reader.mount(root, p) },
};

const detectLang = () => {
  const saved = settings.get().lang;
  if (saved === 'ko' || saved === 'en') return saved;
  const nav = (navigator.language || 'ko').toLowerCase();
  if (nav.startsWith('ko')) return 'ko';
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (/Seoul/i.test(tz)) return 'ko';
  } catch { /* 시간대를 못 읽으면 브라우저 언어를 따른다 */ }
  return nav.startsWith('en') ? 'en' : 'ko';
};

const parseHash = () => {
  const raw = location.hash.replace(/^#\/?/, '');
  if (!raw || raw === 'catalog') return { name: 'hub', params: new URLSearchParams(), anchor: raw };
  const [path, qs = ''] = raw.split('?');
  const rawName = path.replace(/\/$/, '') || 'hub';
  /* #/vocab 은 단어장(#/words)의 다른 이름 — 밖에서 건 링크도 열리게 둔다 */
  const name = rawName === 'vocab' ? 'words' : rawName;
  return { name: ROUTES[name] ? name : 'hub', params: new URLSearchParams(qs), anchor: '' };
};

const paintChrome = () => {
  document.documentElement.lang = lang();
  document.title = `${t('app.name')} · ${t('app.kicker')}`;
  const brandName = $('.brand-name');
  if (brandName) brandName.textContent = t('app.name');
  const brandSub = $('.brand-sub');
  if (brandSub) brandSub.textContent = t('app.kicker');
  const nav = $('.nav');
  if (nav) {
    nav.setAttribute('aria-label', t('nav.label'));
    nav.querySelectorAll('a[data-nav]').forEach(a => {
      a.textContent = t(`nav.${a.dataset.nav}`);
    });
  }
  const langBtn = $('#btnLang');
  if (langBtn) {
    langBtn.textContent = lang() === 'ko' ? 'EN' : '한';
    langBtn.setAttribute('aria-label', t('lang.switch'));
    langBtn.title = t('lang.switch');
  }
  const toApp = $('#toApp');
  if (toApp) toApp.textContent = t('app.toApp');
  const skip = $('.skip');
  if (skip) skip.textContent = lang() === 'ko' ? '본문으로' : 'Skip to content';
  const foot = $('#footNote');
  if (foot) foot.textContent = t('foot.note');
  const licenses = $('#footLicenses');
  if (licenses) {
    licenses.innerHTML = '';
    licenses.appendChild(document.createTextNode(`${t('foot.licenses')}: `));
    const items = [
      ['Project Gutenberg', 'https://www.gutenberg.org/policy/license.html'],
      ['Standard Ebooks', 'https://standardebooks.org/about'],
      ['LibriVox', 'https://librivox.org/pages/public-domain/'],
      ['Simple Wikipedia', 'https://simple.wikipedia.org/wiki/Wikipedia:Copyrights'],
    ];
    items.forEach(([name, href], i) => {
      if (i) licenses.appendChild(document.createTextNode(', '));
      const a = document.createElement('a');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = name;
      licenses.appendChild(a);
    });
  }
  const priv = $('#footPrivacy');
  if (priv) priv.textContent = t('foot.privacy');
  const ver = $('#footVersion');
  if (ver) ver.textContent = t('foot.version');
  const back = $('#footBack');
  if (back) back.textContent = t('foot.back');
};

const setActiveNav = (name) => {
  document.querySelectorAll('.nav a[data-nav]').forEach(a => {
    const on = a.dataset.nav === name || (name === 'read' && a.dataset.nav === 'hub');
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  /* 좁은 화면에서 지금 화면의 단추가 가려져 있으면 보이는 자리로 옮긴다 */
  const current = document.querySelector('.nav a[data-nav][aria-current="page"]');
  const nav = current && current.closest('.nav');
  if (current && nav && nav.scrollWidth > nav.clientWidth + 2) {
    const r = current.getBoundingClientRect();
    const nr = nav.getBoundingClientRect();
    if (r.right > nr.right - 6 || r.left < nr.left + 6) {
      nav.scrollLeft += (r.left - nr.left) - 10;
    }
  }
};

const render = async () => {
  const { name, params, anchor } = parseHash();
  const main = $('#main');
  if (name !== currentView) {
    if (currentView === 'read') reader.unmount();
    main.innerHTML = '';
    main.scrollTop = 0;
  }
  currentView = name;
  lastParams = params;
  setActiveNav(name);
  document.body.classList.toggle('reading', name === 'read');
  paintChrome();
  const route = ROUTES[name];
  const title = t(route.title);
  if (name !== 'read') document.title = `${title} · ${t('app.name')}`;
  await route.render(main, params);
  if (anchor === 'catalog') {
    document.getElementById('catalog')?.scrollIntoView({ block: 'start' });
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
};

const toggleLang = () => {
  const next = lang() === 'ko' ? 'en' : 'ko';
  setLang(next);
  settings.set({ lang: next });
  paintChrome();
  if (currentView === 'read') {
    // 읽던 자리를 잃지 않도록 다시 불러오지 않고 글자만 갈아 끼운다
    reader.paintBar();
    if (!reader.$panel?.hidden) {
      if (reader.tab === 'sentence' && reader.cur) reader.renderSentencePanel();
      else if (reader.cur) reader.renderWordPanel();
      else reader.renderEmptyPanel();
    }
    const more = document.querySelector('#readerMore .btn');
    if (more) more.textContent = t('reader.loadMore');
    return;
  }
  render();
};

const boot = () => {
  const forced = new URLSearchParams(location.search).get('lang');
  if (forced === 'ko' || forced === 'en') settings.set({ lang: forced });
  setLang(detectLang());
  paintChrome();
  days.touch();

  $('#btnLang')?.addEventListener('click', toggleLang);
  const nav = $('.nav');
  nav?.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-nav]');
    if (!a) return;
    if (a.dataset.nav === 'hub') {
      // 서재로 돌아갈 때 오디오는 계속 흐르게 둔다
      if (location.hash === '#/hub') render();
    }
  });
  window.addEventListener('hashchange', render);
  window.addEventListener('beforeunload', () => {
    if (player.book && player.audio && !player.audio.paused) player.audio.pause();
  });
  render();
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
