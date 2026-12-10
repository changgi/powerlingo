/* store.js — 브라우저 안에만 남는 학습 기록 (설정·단어장·진도)
   서버로 보내는 것은 없다. 모든 값은 localStorage 의 plx:v1:* 에 둔다. */

const NS = 'plx:v1:';
const read = (k, fallback) => {
  try {
    const raw = localStorage.getItem(NS + k);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
};
const write = (k, v) => {
  try { localStorage.setItem(NS + k, JSON.stringify(v)); return true; } catch { return false; }
};

export const DEFAULT_SETTINGS = { lang: '', fontSize: 19, night: false };

export const settings = {
  get() { return { ...DEFAULT_SETTINGS, ...read('settings', {}) }; },
  set(patch) { const next = { ...this.get(), ...patch }; write('settings', next); return next; },
};

/* ── 단어장 ─────────────────────────────────────────────────────────────── */
export const words = {
  all() { return read('words', []); },
  has(w) { const k = norm(w); return this.all().some(x => x.k === k); },
  add(entry) {
    const list = this.all();
    const k = norm(entry.w);
    if (list.some(x => x.k === k)) return list;
    list.unshift({ k, ...entry, at: new Date().toISOString() });
    write('words', list.slice(0, 2000));
    return this.all();
  },
  remove(w) { const k = norm(w); const next = this.all().filter(x => x.k !== k); write('words', next); return next; },
  clear() { write('words', []); },
};

const norm = w => String(w || '').toLowerCase().replace(/[^a-z'’-]/g, '');

/* ── 읽기 진도 ──────────────────────────────────────────────────────────── */
export const progress = {
  all() { return read('progress', {}); },
  get(id) { return this.all()[String(id)] || null; },
  set(id, patch) {
    const all = this.all();
    const key = String(id);
    all[key] = { ...(all[key] || {}), ...patch, at: Date.now() };
    const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)).slice(0, 60);
    const trimmed = {};
    for (const k of keys) trimmed[k] = all[k];
    write('progress', trimmed);
    return all[key];
  },
  recent(n = 4) {
    const all = this.all();
    return Object.entries(all)
      .filter(([, v]) => (v.pct || 0) > 0 || v.opened)
      .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
      .slice(0, n)
      .map(([id, v]) => ({ id: Number(id), ...v }));
  },
};


/* ── 복습 기록 ───────────────────────────────────────────────────────────
   단어별 상자(box)는 '몇 번 연속 맞혔는지'를 센다. 상자가 높을수록 잘 아는 단어다.
   라운드·정답·최고 연속은 기기 안에만 남는다. */
export const review = {
  all() {
    const v = read('review', {});
    return { srs: {}, best: 0, rounds: 0, right: 0, wrong: 0, known: {}, at: '', ...v };
  },
  srs(key) { return this.all().srs[key] || null; },
  mark(key, ok) {
    const all = this.all();
    const cur = all.srs[key] || { box: 0, right: 0, wrong: 0 };
    if (ok) { cur.right += 1; cur.box = Math.min(3, (cur.box || 0) + 1); }
    else { cur.wrong += 1; cur.box = 0; }
    cur.at = Date.now();
    all.srs[key] = cur;
    all.rounds += 1;
    if (ok) all.right += 1; else all.wrong += 1;
    all.at = new Date().toISOString();
    const keys = Object.keys(all.srs);
    if (keys.length > 2000) for (const k of keys.slice(0, 200)) delete all.srs[k];
    write('review', all);
    return cur;
  },
  setBest(n) {
    const all = this.all();
    if (n > (all.best || 0)) { all.best = n; write('review', all); return n; }
    return all.best || 0;
  },
  known(key, on = true) {
    const all = this.all();
    if (on) all.known[key] = Date.now(); else delete all.known[key];
    write('review', all);
  },
  countKnown() { return Object.keys(this.all().known).length; },
  reset() { const all = this.all(); all.srs = {}; all.best = 0; all.rounds = 0; all.right = 0; all.wrong = 0; all.known = {}; write('review', all); },
};

/* ── 오디오 이어 듣기 ─────────────────────────────────────────────────────
   책·장·초를 적어 두었다가 다음에 그 자리에서 시작한다. */
export const audioPos = {
  all() { return read('audio', {}); },
  get(key) { return this.all()[key] || null; },
  set(key, patch) {
    const all = this.all();
    const cur = { ...(all[key] || {}), ...patch, at: Date.now() };
    if (!(cur.t >= 0)) cur.t = 0;
    all[key] = cur;
    const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)).slice(0, 80);
    const trimmed = {};
    for (const k of keys) trimmed[k] = all[k];
    write('audio', trimmed);
    return cur;
  },
  clear(key) { const all = this.all(); delete all[key]; write('audio', all); },
};

/* ── 단어 해설 기억 ──────────────────────────────────────────────────────
   한 번 찾은 단어는 다시 사전에 묻지 않는다. 공개 API 를 아껴 쓰고, 응답이 늦을 때도 바로 뜨게 한다. */
export const lexicon = {
  all() { return read('lex', {}); },
  get(key) { return this.all()[key] || null; },
  set(key, value) {
    const all = this.all();
    if (!all[key]) {
      const keys = Object.keys(all);
      if (keys.length > 600) for (const k of keys.slice(0, 100)) delete all[k];
      all[key] = value;
      write('lex', all);
    }
  },
};

/* ── 오디오 청취 시간(초) ───────────────────────────────────────────────── */
export const listening = {
  get() { return read('listen', 0); },
  add(sec) { if (sec > 0) write('listen', this.get() + Math.round(sec)); },
};

/* ── 연속 학습일 ─────────────────────────────────────────────────────────
   오늘 화면을 열거나 단어를 담으면 그날을 기록하고, 오늘부터 거꾸로 이어진 날 수를 센다. */
export const days = {
  all() { return read('days', []); },
  touch() {
    const today = dayKey(new Date());
    const list = this.all();
    if (!list.includes(today)) { list.push(today); write('days', list.slice(-400)); }
    return today;
  },
  streak() {
    const set = new Set(this.all());
    let n = 0;
    const d = new Date();
    for (;;) {
      if (!set.has(dayKey(d))) break;
      n += 1;
      d.setDate(d.getDate() - 1);
    }
    return n;
  },
};

const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* ── 내보내기 ─────────────────────────────────────────────────────────────
   같은 내용을 TXT(사람용) · MD(문서용) · JSON(백업용) 세 가지로 만든다. */
const fmtDate = iso => {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const exportWords = (list, lang) => {
  const stamp = fmtDate(new Date().toISOString());
  const head = lang === 'en'
    ? `Powerlingo wordbook — ${list.length} words · ${stamp}`
    : `파워링고 단어장 — ${list.length}단어 · ${stamp}`;
  const txt = [
    head,
    '─'.repeat(40),
    ...list.map((x, i) => [
      `${i + 1}. ${x.w}${x.pos ? ` (${x.pos})` : ''} — ${x.gloss || ''}`,
      x.sentence ? `   "${x.sentence}"` : '',
      x.book ? `   — ${x.book}${x.loc ? ` · ${x.loc}` : ''}` : '',
    ].filter(Boolean).join('\n')),
  ].join('\n\n');

  const md = [
    `# ${head}`,
    '',
    ...list.map(x => [
      `- **${x.w}**${x.pos ? ` _(${x.pos})_` : ''} — ${x.gloss || ''}`,
      x.sentence ? `  - > ${x.sentence}` : '',
      x.book ? `  - ${x.book}${x.loc ? ` · ${x.loc}` : ''}` : '',
    ].filter(Boolean).join('\n')),
  ].join('\n');

  const json = JSON.stringify({ app: 'powerlingo-extended', exportedAt: new Date().toISOString(), count: list.length, words: list }, null, 2);
  return { txt, md, json, name: `powerlingo-words-${stamp}` };
};

export const download = (text, filename, mime) => {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};
