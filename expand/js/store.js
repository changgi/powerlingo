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
