/*!
 * KO/EN bilingual switch — dictionary overlay, zero network requests.
 * Add:  <script src="/i18n.js" data-theme="dark" defer></script>
 * Read: ?lang=en  ·  Toggle: fixed pill (KO | EN), bottom-left.
 * Dictionary keys are the Korean strings as rendered; values are the English edition.
 * Optional inline markup (<b>, <em>) is allowed in values; everything else is plain text.
 */
(function () {
  'use strict';

  var DICT = {
"ElevenLabs로 듣기 (기본)": "Listen with ElevenLabs (default)",
"ElevenLabs로 듣기 (기본) (설정에 API 키 필요)": "Listen with ElevenLabs (default) (API key required in settings)",
"HIGH": "HIGH",
"Supabase에서 불러오는 중": "Loading from Supabase",
"Supabase에서 불러오는 중…": "Loading from Supabase…",
"Supabase에서 표현을 불러오는 중…": "Loading your expressions from Supabase…",
"© 2026 송창기 · 창기창기의 마이링고 · v1.0": "© 2026 Changgi Song · Changgi's MyLingo · v1.0",
"← \"What do you think?\"의 앞뒤 문장": "← Sentences before and after \"What do you think?\"",
"가을에 대해 어떻게 생각해?": "What do you think of autumn?",
"가을이 온 시기를 느끼며 말할 때 사용": "Used when you feel autumn has arrived",
"강세": "Stress",
"검색": "Search",
"검색과 필터": "Search and filters",
"검색어 지우기": "Clear search",
"고마워": "Thanks",
"고치기": "Edit",
"고치기·지우기": "Edit · delete",
"기대되는데~": "Can't wait~",
"내 녹음": "My recording",
"내 답": "My answer",
"녹음해서 분석": "Record and analyse",
"느낌을 물을 때": "When you ask how something feels",
"다른 표현이 없어요": "No other expressions",
"다시 불러오기": "Reload",
"다음 달에 출시해야 할 것 같아요.": "I think we need to launch it next month.",
"다음 문제": "Next question",
"다음 표현": "Next expression",
"단어": "Words",
"닫기": "Close",
"대화": "Conversation",
"대화 문장": "Conversation lines",
"대화를 시작하는 가벼운 인사말": "A light opener to start a conversation",
"듣기": "Listen",
"딕테이션": "Dictation",
"따라 말해 보세요": "Now say it along",
"뜻 (첫 줄) · 메모 (둘째 줄부터)": "Meaning (first line) · note (from the second line)",
"뜻 (한국어)": "Meaning (Korean)",
"말하기 (채점)": "Speak (scored)",
"멈추기": "Stop",
"모범 음성": "Model voice",
"문의": "Contact",
"문장 고치기": "Edit the sentence",
"문장 고치기·지우기": "Edit or delete the sentence",
"문장 뜻 (한국어)": "Sentence meaning (Korean)",
"버스에서 내릴때/마트에서 점원에게 계산하고 나갈때 쓰는 감사인사표현": "A thank-you for getting off the bus, or for the clerk when you finish paying at the mart",
"보통": "Normal",
"불러오는 중…": "Loading…",
"브라우저 음성으로 듣기": "Listen with the browser voice",
"사용 빈도": "Usage",
"삭제": "Delete",
"상대방 말에 동의할 때": "When you agree with what the other person said",
"설정": "Settings",
"설정 열기": "Open settings",
"속도": "Speed",
"송창기 DAY 05 미션 완료!": "Changgi, DAY 05 mission complete!",
"쉐도잉": "Shadowing",
"스몰토크할때 사용": "Used for small talk",
"스피킹": "Speaking",
"아직 저장한 표현이 없어요.<br>위에서 첫 표현을 추가해 보세요.": "No expressions saved yet.<br>Add your first one above.",
"어떻게 생각해?": "What do you think?",
"어떻게 지내": "How are you doing?",
"억양": "Intonation",
"업무 영어 표현을 모아 두고 틈틈이 복습하는 단어장": "A phrasebook of the English you actually use at work — keep it, then practise it in spare minutes.",
"업무에서 쓰는 영어 표현을 모아 두고 틈틈이 복습하는 나만의 단어장": "My own phrasebook — the English I use at work, kept in one place and practised whenever I have a minute.",
"연습할 다른 표현이 없어요": "No other expressions to practise",
"연습할 표현이 없어요. 먼저 표현을 추가해 보세요": "No expressions to practise. Add one first.",
"영국에선 loo가 화장실임ㅋ": "In the UK they say \"loo\" for the restroom :)",
"영어 · 뜻 · 메모 검색": "Search English, meaning or note",
"영어 문장": "English sentence",
"영어 문장(또는 뜻)을 입력하세요": "Type an English sentence (or just the meaning)",
"영어 표현을 입력하세요": "Type an English expression",
"예) Let's / circle back / on this / next week.": "e.g. Let's / circle back / on this / next week.",
"오래 안 본 표현": "Not seen lately",
"음절": "Syllables",
"의견물을 때": "When you ask for an opinion",
"이제 따라 말해 보세요": "Now say it along",
"이제 바람이 불기 시작하고, 단풍도 조금씩 들고 있어": "The wind has started to pick up and the leaves are slowly turning.",
"익숙도": "Mastery",
"일리가 있네": "That makes sense",
"저장": "Save",
"저장한 표현": "Saved expressions",
"전체": "All",
"정답": "Answer",
"정답 보기": "Show the answer",
"제품군": "Products",
"제품군 · 47": "Products · 47",
"조건에 맞는 표현이 없어요.<br>검색어나 필터를 바꿔 보세요.": "No expressions match.<br>Try a different search or filter.",
"창기창기의 마이링고": "Changgi's MyLingo",
"창기창기의 마이링고 · 스피킹 분석": "Changgi's MyLingo · speaking analysis",
"창기창기의 마이링고 — 업무 영어 단어장": "Changgi's MyLingo — work English phrasebook",
"추가": "Add",
"취미가 머에염?": "What are your hobbies?",
"취소": "Cancel",
"표현 추가": "Add an expression",
"표현과 메모를 한번에 적는 방식이 신선하네요! 오늘 미션 완벽히 수행하셨습니다!": "Writing the expression and the note in one go is a fresh idea! You completed today's mission perfectly!",
"필터": "Filters",
"화장실이 어디에요?": "Where is the restroom?",
"확인": "OK",
"힌트": "Hint",
"랜덤 스피킹": "Random speaking",
"랜덤 딕테이션": "Random dictation",
"옛 표현": "Old expressions",
"랜덤 쉐도잉": "Random shadowing",
"자주 씀": "Often used","원서 서재 · 확장판 v3.0.0": "Classics reader · v3.0.0","전시장 218점": "Portfolio · 218 works","구조도 3장": "Architecture · 3 sheets","관련 링크": "Related links"
};
  var RULES = [["^(\\d+)개$", "g", "$1 items"], ["Supabase 연결됨 · 표현 (\\d+)개", "g", "Supabase connected · $1 expressions"], ["^표현 (\\d+)개$", "g", "$1 expressions"], ["^저장된 표현 (\\d+)개$", "g", "$1 saved expressions"], ["^복습 (\\d+)$", "g", "Review $1"], ["^연습 (\\d+)$", "g", "Practice $1"], ["^재생 (\\d+)$", "g", "Played $1"], ["^(\\d+)/(\\d+) 추가$", "g", "Added $1/$2"], ["^(\\d+)/(\\d+)$", "g", "$1/$2"], ["용어 (\\d+)개", "g", "$1 terms"]];
  var TITLE_EN = "MyLingo — Changgi's work English phrasebook";
  var SITE_CSS = [
    'html[lang="en"] .card .en{font-family:inherit}',
    'html[lang="en"] #btnSettings{min-width:44px}',
    'html[lang="en"] #chips .chip{min-width:44px}',
    /* KO/EN — 화면을 덮는 떠 있는 알약 대신 꼬리말의 한 컨트롤 */
    '#lang-switch{position:static;order:4;background:transparent;border-color:var(--line,#E5E7EB);' +
      'box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:8px;padding:0;margin:0 0 0 12px}',
    '#lang-switch a{min-width:34px;height:32px;border-radius:8px;font-weight:600;letter-spacing:.06em;color:var(--muted,#6B7280)}',
    '#lang-switch a[aria-current="true"]{background:transparent;color:var(--text,#111827);text-decoration:underline;' +
      'text-underline-offset:3px;text-decoration-thickness:1px}',
    '#lang-switch a:hover{background:var(--soft,#F3F4F6);color:var(--text,#111827)}',
    '@media (max-width:640px){#lang-switch{order:3;margin-left:auto}#lang-switch a{min-width:44px;height:44px}}',
  ].join('\n');

  var KO = /[\uac00-\ud7af]/;
  var script = document.currentScript || document.querySelector('script[src*="i18n.js"]');
  var SLOT = (script && script.dataset && script.dataset.slot) || '';
  var theme = (script && script.dataset && script.dataset.theme) || 'dark';
  var useBlocks = !(script && script.dataset && script.dataset.blocks === 'off');
  // Server-rendered React (Next.js) hydrates on load; touching the DOM before that
  // makes React throw removeChild errors. Sites set data-when="load" to translate after it.
  var whenLoad = !!(script && script.dataset && script.dataset.when === 'load') || window.__I18N_WHEN__ === 'load';

  var params;
  try { params = new URLSearchParams(location.search); } catch (e) { params = null; }

  /* ── 접속 환경 자동 언어 (2026-12-08) ──────────────────────────────────────
     우선순위: ① ?lang=ko|en  ② KO|EN 을 직접 눌러 저장한 localStorage  ③ 자동 판별.
     시간대가 Asia/Seoul 이거나 브라우저 언어가 ko* 이면 한국어, 그 외(해외 시간대 +
     비한국어 브라우저)면 영어. 외부 네트워크 요청 없음 — Intl·localStorage 만 쓴다. */
  var LKEY = 'ls-lang:' + (location.pathname.split('/')[1] || 'root');
  var qLang = '', savedLang = '';
  try { qLang = String((params && params.get('lang')) || '').toLowerCase(); } catch (e) { qLang = ''; }
  try { savedLang = String(localStorage.getItem(LKEY) || '').toLowerCase(); } catch (e) { savedLang = ''; }

  function autoLang() {
    try {
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
      var nl = ((navigator.languages && navigator.languages[0]) || navigator.language || '').toLowerCase();
      if (tz === 'Asia/Seoul' || nl.indexOf('ko') === 0) return 'ko';
    } catch (e) { /* noop */ }
    return 'en';
  }

  var LANG = (qLang === 'ko' || qLang === 'en') ? qLang
           : (savedLang === 'ko' || savedLang === 'en') ? savedLang
           : autoLang();
  var isEN = LANG === 'en';

  /* 자동으로 정한 언어도 주소에 반영한다 — 일부 앱 스크립트가 ?lang= 을 직접 읽어
     데이터 라벨·영문 스냅샷을 고르기 때문(예: regional-balance-finder·semi-dashboard).
     방문 기록을 늘리지 않도록 replaceState 로만 바꾼다. */
  if (!qLang) {
    try {
      var u0 = new URL(location.href);
      u0.searchParams.set('lang', LANG);
      history.replaceState(null, '', u0.pathname + (u0.search || '') + u0.hash);
    } catch (e) { /* noop */ }
  }

  /* KO|EN 을 직접 누르면 그 선택을 저장한다 — 해외에서도 한국어로 고정되고 다음 방문에도 유지된다 */
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('.ls a[lang], #lang-switch a[lang]') : null;
    if (!a) return;
    var v = String(a.getAttribute('hreflang') || a.getAttribute('lang') || '').toLowerCase();
    if (v !== 'ko' && v !== 'en') return;
    try { localStorage.setItem(LKEY, v); } catch (e) { /* noop */ }
  }, true);

  function norm(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }
  function lookup(s) {
    var k = norm(s);
    if (!k || !KO.test(k)) return null;
    return Object.prototype.hasOwnProperty.call(DICT, k) ? DICT[k] : null;
  }

  /* Dynamic strings (counts, dates) — a short ordered rule list per site. */
  function ruleify(s) {
    if (!KO.test(s)) return null;
    var out = s;
    for (var i = 0; i < RULES.length; i++) {
      try { out = out.replace(new RegExp(RULES[i][0], RULES[i][1] || 'g'), RULES[i][2]); } catch (e) {}  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 번역 치환 정규식이 실패하면 원문 유지 — 언어 전환 가드
    }
    return KO.test(out) || out === s ? null : out;
  }

  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description'];

  function applyAttrs(root) {
    var els = root.querySelectorAll('[placeholder],[aria-label],[title],[alt],[aria-description]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], a, v, t;
      for (var j = 0; j < ATTRS.length; j++) {
        a = ATTRS[j]; v = el.getAttribute(a);
        if (!v || !KO.test(v)) continue;
        t = lookup(v) || ruleify(v);
        if (t != null) el.setAttribute(a, t);
      }
    }
  }

  function applyTextNodes(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var jobs = [], n, t, r;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !KO.test(n.nodeValue)) continue;
      t = lookup(n.nodeValue);
      if (t != null) { jobs.push([n, t, 1]); continue; }
      r = ruleify(n.nodeValue);
      if (r != null) jobs.push([n, r, 0]);
    }
    for (var i = 0; i < jobs.length; i++) {
      if (!jobs[i][2]) { jobs[i][0].nodeValue = jobs[i][1]; continue; }
      var raw = jobs[i][0].nodeValue;
      var lead = (raw.match(/^\s*/) || [''])[0];
      var trail = (raw.match(/\s*$/) || [''])[0];
      jobs[i][0].nodeValue = lead + jobs[i][1] + trail;
    }
  }

  /* Block pass: a paragraph whose Korean text is split by inline markup (<b>, <br>, <em>)
     is matched as a whole against the dictionary. Interactive or media descendants are
     never replaced, so links, buttons, images and players keep working. */
  var BLOCK_SEL = 'h1,h2,h3,h4,h5,h6,p,li,td,th,summary,figcaption,dt,dd,blockquote,caption,label,span,div,strong,em,b,small';
  var GUARD = 'a,button,input,select,textarea,img,svg,video,iframe,audio,[role="button"],[onclick]';

  function applyBlocks(root) {
    var els = root.querySelectorAll(BLOCK_SEL), i, el, t;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (el.children.length === 0) continue;
      if (!KO.test(el.textContent)) continue;
      t = lookup(el.innerText) || lookup(el.textContent) || ruleify(el.innerText);
      if (t == null) continue;
      // A block that contains links or buttons is replaced only when the EN edition
      // carries its own <a> markup (interactive parts would otherwise be lost).
      if (el.querySelector(GUARD) && t.indexOf('<a ') === -1) continue;
      el.innerHTML = t;  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 번역 사전(DICT) 정적 값만 대입 — lookup() 상수
    }
  }

  function applyAll() {
    if (useBlocks) applyBlocks(document.body);
    applyTextNodes(document.body);
    applyAttrs(document.body);
    if (TITLE_EN && document.title !== TITLE_EN) document.title = TITLE_EN;
    document.documentElement.lang = 'en';
  }

  // ── Toggle pill ────────────────────────────────────────────────────────────
  var CSS = '' +
    '#lang-switch{position:fixed;left:12px;bottom:12px;z-index:2147483000;display:flex;align-items:center;' +
    'gap:2px;padding:3px;border-radius:999px;border:1px solid var(--ls-line);background:var(--ls-bg);' +
    '-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 22px rgba(0,0,0,.28);' +
    'font:700 12px/1 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;' +
    'letter-spacing:.04em}' +
    '#lang-switch .ls-sep{width:1px;height:16px;background:var(--ls-line)}' +
    '#lang-switch a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;height:44px;' +
    'border-radius:999px;color:var(--ls-dim);text-decoration:none;transition:background-color .18s,color .18s}' +
    '#lang-switch a:hover{color:var(--ls-ink);background:var(--ls-hover)}' +
    '#lang-switch a:focus-visible{outline:2px solid var(--ls-focus);outline-offset:2px}' +
    '#lang-switch a[aria-current="true"]{background:var(--ls-on);color:var(--ls-onink)}' +
    '#lang-switch[data-theme="dark"]{--ls-bg:rgba(16,20,30,.82);--ls-line:rgba(255,255,255,.18);--ls-ink:#f8fafc;' +
    '--ls-dim:#c8d1e0;--ls-hover:rgba(255,255,255,.10);--ls-on:#e2e8f0;--ls-onink:#0b1220;--ls-focus:#7dd3fc}' +
    '#lang-switch[data-theme="light"]{--ls-bg:rgba(255,255,255,.88);--ls-line:rgba(15,23,42,.16);--ls-ink:#0f172a;' +
    '--ls-dim:#3f4a5c;--ls-hover:rgba(15,23,42,.06);--ls-on:#0f172a;--ls-onink:#ffffff;--ls-focus:#0ea5e9}' +
    '@media print{#lang-switch{display:none}}';

  function hrefFor(lang) {
    var u;
    try { u = new URL(location.href); } catch (e) { return lang === 'en' ? '?lang=en' : '?'; }
    /* KO 도 ?lang=ko 로 남긴다 — 해외 접속자가 링크를 복사·북마크해도 한국어로 고정된다 */
    u.searchParams.set('lang', lang === 'en' ? 'en' : 'ko');
    return u.pathname + (u.search || '') + u.hash;
  }

  function buildToggle() {
    if (document.getElementById('lang-switch')) return;
    var st = document.createElement('style');
    st.textContent = CSS + SITE_CSS;
    document.head.appendChild(st);
    var box = document.createElement('div');
    box.id = 'lang-switch';
    box.setAttribute('data-theme', theme);
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Language / 언어');
    box.innerHTML =  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — hrefFor().replace(/"/g,'%22')와 정적 태그만 조합한 언어 전환 버튼
      '<a href="' + hrefFor('ko').replace(/"/g, '%22') + '" lang="ko" hreflang="ko"' + (isEN ? '' : ' aria-current="true"') + '>KO</a>' +
      '<span class="ls-sep" aria-hidden="true"></span>' +
      '<a href="' + hrefFor('en').replace(/"/g, '%22') + '" lang="en" hreflang="en"' + (isEN ? ' aria-current="true"' : '') + '>EN</a>';
    /* 페이지 머리에 자리가 있으면 그 안에 — 화면을 덮는 떠 있는 알약 대신 헤더의 한 버튼으로 */
    var host = null;
    if (SLOT) { try { host = document.querySelector(SLOT); } catch (e) { host = null; } }
    if (host) host.appendChild(box);
    else document.body.appendChild(box);
  }

  function start() {
    buildToggle();
    if (!isEN) return;
    applyAll();
    // dynamic content (React views, hub-nav, tab panels) — re-apply as it appears
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; applyAll(); }, 60);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function boot() {
    var delay = (script && script.dataset && script.dataset.delay) || window.__I18N_DELAY__ || 0;
    if (whenLoad) setTimeout(start, Number(delay) || 150);
    else start();
  }
  if (document.readyState === 'complete') boot();
  else if (whenLoad) window.addEventListener('load', boot);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
