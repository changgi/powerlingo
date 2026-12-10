/* lexicon.js — 단어·문장 해설 엔진
   · 내장 어휘 사전(오프라인) → 위키낱말사전 → 영어 사전 → 기계 번역 순으로 채운다.
   · 문장 해설은 규칙으로 계산한다: 문장 종류·시제·태·연결어·구문 패턴.
   · 규칙 기반이라는 사실을 화면에 밝힌다(i18n panel.ruleBased). */

import { GLOSS_RAW, GRAMMAR_RAW, PHRASE_RAW, PATTERNS, POS_LABEL, EN_POS } from './data-gloss.js';
import { enGloss } from './data-en.js';

const parseLines = (raw, four) => {
  const out = new Map();
  for (const line of raw.split('\n')) {
    const s = line.trim();
    if (!s) continue;
    const parts = s.split('|');
    const w = parts[0];
    if (!w) continue;
    if (four) {
      const pos = (parts[1] || '').trim();
      const gloss = (parts[2] || '').trim();
      const note = (parts[3] || '').trim();
      if (!gloss && !note) continue;
      out.set(w.trim().toLowerCase(), { pos, gloss, note });
    } else {
      const pos = (parts[1] || '').trim();
      const gloss = (parts[2] || '').trim();
      if (!gloss) continue;
      out.set(w.trim().toLowerCase(), { pos, gloss });
    }
  }
  return out;
};

export const GLOSS = parseLines(GLOSS_RAW, false);
export const GRAMMAR = parseLines(GRAMMAR_RAW, true);

/* ── 숙어·구동사 ──────────────────────────────────────────────────────────
   'give up'처럼 두 낱말이 굳어져 뜻이 바뀌는 표현. 낱말 하나짜리 사전으로는 잡히지 않아
   따로 찾아 문장 해설의 핵심 어구와 본문 밑줄에 쓴다. 긴 표현을 먼저 맞춘다. */
const phrasePattern = (p) => `(?<![A-Za-z])${p.trim().split(/ +/).join(' +')}(?![A-Za-z])`;
export const PHRASES = (() => {
  const list = [];
  for (const line of PHRASE_RAW.split(String.fromCharCode(10))) {
    const s = line.trim();
    if (!s) continue;
    const [p, ko, note] = s.split('|');
    if (!p || !ko) continue;
    const phrase = p.trim();
    list.push({
      p: phrase, ko: ko.trim(), note: (note || '').trim(),
      key: phrase.toLowerCase().replace(/ +/g, ' '),
      re: new RegExp(phrasePattern(phrase), 'i'),
    });
  }
  return list;
})();
const PHRASE_MAP = new Map(PHRASES.map(x => [x.key, x]));
const PHRASE_ALL = PHRASES.length
  ? new RegExp(PHRASES.map(x => phrasePattern(x.p)).sort((a, b) => b.length - a.length).join('|'), 'gi')
  : null;

/* 문장 안에서 찾은 숙어 — 위치(at~end)까지 돌려준다 */
export function findPhrases(text) {
  if (!PHRASE_ALL) return [];
  const s = String(text || '');
  const out = [];
  PHRASE_ALL.lastIndex = 0;
  let m;
  while ((m = PHRASE_ALL.exec(s))) {
    const e = PHRASE_MAP.get(m[0].toLowerCase().replace(/ +/g, ' '));
    if (e) out.push({ p: m[0], ko: e.ko, note: e.note, at: m.index, end: m.index + m[0].length });
    if (m.index === PHRASE_ALL.lastIndex) PHRASE_ALL.lastIndex += 1;
    if (out.length >= 8) break;
  }
  return out;
}

export const phraseRanges = (text) => findPhrases(text).map(f => [f.at, f.end]);

export const isPhrase = (text) => PHRASES.some(x => x.re.test(String(text || '')));

/* 불규칙 활용 — 원형을 찾지 못하면 뜻이 안 나오므로 손으로 적어 둔다 */
const IRREGULAR = {
  am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be',
  has: 'have', had: 'have', having: 'have', does: 'do', did: 'do', done: 'do', doing: 'do',
  went: 'go', gone: 'go', goes: 'go', said: 'say', says: 'say', made: 'make', took: 'take', taken: 'take',
  came: 'come', saw: 'see', seen: 'see', knew: 'know', known: 'know', thought: 'think', brought: 'bring',
  found: 'find', gave: 'give', given: 'give', told: 'tell', felt: 'feel', left: 'leave', kept: 'keep',
  held: 'hold', stood: 'stand', understood: 'understand', spoke: 'speak', spoken: 'speak', ran: 'run',
  wrote: 'write', written: 'write', fell: 'fall', fallen: 'fall', sent: 'send', grew: 'grow', grown: 'grow',
  lost: 'lose', met: 'meet', led: 'lead', sat: 'sit', won: 'win', bought: 'buy', taught: 'teach',
  caught: 'catch', threw: 'throw', thrown: 'throw', slept: 'sleep', drank: 'drink', drunk: 'drink',
  ate: 'eat', eaten: 'eat', rode: 'ride', ridden: 'ride', rose: 'rise', risen: 'rise', sang: 'sing',
  sung: 'sing', began: 'begin', begun: 'begin', broke: 'break', broken: 'break', chose: 'choose',
  chosen: 'choose', drove: 'drive', driven: 'drive', forgot: 'forget', forgotten: 'forget', hid: 'hide',
  hidden: 'hide', wore: 'wear', worn: 'wear', tore: 'tear', torn: 'tear', swore: 'swear', sworn: 'swear',
  froze: 'freeze', frozen: 'freeze', laid: 'lay', paid: 'pay', struck: 'strike', stuck: 'stick',
  clung: 'cling', fled: 'flee', wept: 'weep', swept: 'sweep', crept: 'creep', dwelt: 'dwell',
  dealt: 'deal', meant: 'mean', sought: 'seek', fought: 'fight', forbade: 'forbid', arisen: 'arise',
  arose: 'arise', awoke: 'awake', woke: 'wake', woken: 'wake', bore: 'bear', borne: 'bear', born: 'bear',
  beaten: 'beat', bent: 'bend', bitten: 'bite', bit: 'bite', blown: 'blow', blew: 'blow', bred: 'breed',
  built: 'build', burnt: 'burn', burst: 'burst', cast: 'cast', dug: 'dig', drew: 'draw', drawn: 'draw',
  dreamt: 'dream', fed: 'feed', flew: 'fly', flown: 'fly', forgave: 'forgive', forgiven: 'forgive',
  got: 'get', gotten: 'get', hung: 'hang', heard: 'hear', hurt: 'hurt', knelt: 'kneel', learnt: 'learn',
  lent: 'lend', lit: 'light', mistook: 'mistake', mistaken: 'mistake', overheard: 'overhear',
  overcame: 'overcome', proved: 'prove', proven: 'prove', rang: 'ring', rung: 'ring', sold: 'sell',
  shook: 'shake', shaken: 'shake', shone: 'shine', shot: 'shoot', showed: 'show', shown: 'show',
  shrank: 'shrink', shrunk: 'shrink', shut: 'shut', sank: 'sink', sunk: 'sink', slid: 'slide',
  spent: 'spend', spun: 'spin', spat: 'spit', sprang: 'spring', sprung: 'spring', stole: 'steal',
  stolen: 'steal', stung: 'sting', stank: 'stink', swum: 'swim', swam: 'swim', swung: 'swing',
  trod: 'tread', trodden: 'tread', undertook: 'undertake', undertaken: 'undertake', wound: 'wind',
  withdrew: 'withdraw', withdrawn: 'withdraw', wrung: 'wring', quoth: 'say', spake: 'speak',
};

const candidates = (word) => {
  const w = String(word).toLowerCase().replace(/[’‘]/g, "'");
  const out = new Set([w]);
  if (IRREGULAR[w]) out.add(IRREGULAR[w]);
  const add = (x) => { if (x && x.length > 1) out.add(x); };
  if (w.endsWith("'s")) add(w.slice(0, -2));
  if (w.endsWith("s'")) add(w.slice(0, -2));
  if (w.endsWith('ies')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('ves')) add(`${w.slice(0, -3)}f`);
  if (w.endsWith('es')) { add(w.slice(0, -2)); add(w.slice(0, -1)); }
  if (w.endsWith('s')) add(w.slice(0, -1));
  if (w.endsWith('ied')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('ed')) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
    if (w.length > 4 && w[w.length - 3] === w[w.length - 4]) add(w.slice(0, -3));
  }
  if (w.endsWith('ing')) {
    add(w.slice(0, -3));
    add(`${w.slice(0, -3)}e`);
    if (w.length > 5 && w[w.length - 4] === w[w.length - 5]) add(w.slice(0, -4));
  }
  if (w.endsWith('ly')) add(w.slice(0, -2));
  if (w.endsWith('ily')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('er')) { add(w.slice(0, -2)); add(w.slice(0, -1)); }
  if (w.endsWith('est')) { add(w.slice(0, -3)); add(w.slice(0, -2)); }
  if (w.endsWith('ier')) add(`${w.slice(0, -3)}y`);
  return [...out];
};

/* 내장 사전 조회 — 표제어를 찾으면 어떤 형태였는지(reads → read)도 알려 준다.
   기능어는 문법 해설(GRAMMAR)을 먼저 본다. 뜻만 있는 사전(GLOSS)보다 문장에서의 쓰임이 중요하기 때문이다. */
export const localLookup = (word) => {
  const lower = String(word).toLowerCase();
  const forms = candidates(word);
  const gBase = forms.find(c => GRAMMAR.has(c));
  if (gBase) {
    const g = GRAMMAR.get(gBase);
    return { base: gBase, pos: g.pos || '', gloss: g.gloss || '', note: g.note || '', grammar: true, exact: gBase === lower };
  }
  for (const c of forms) {
    const hit = GLOSS.get(c);
    if (hit) return { base: c, pos: hit.pos, gloss: hit.gloss, exact: c === lower };
  }
  return null;
};

export const grammarOf = (base) => (base ? GRAMMAR.get(String(base).toLowerCase()) || null : null);

/* 영어 화면용 짧은 영어 뜻 — 활용형(reads·went)도 원형으로 찾아 준다.
   영어 화면의 4지선다가 한국어 뜻으로만 채워지던 문제를 여기서 푼다. */
export const enGlossOf = (word) => {
  for (const c of candidates(word)) {
    const g = enGloss(c);
    if (g) return g;
  }
  return '';
};

/* 표제어 후보를 밖에서도 쓸 수 있게 (단어장·퀴즈가 같은 규칙을 쓴다) */
export const formsOf = candidates;

/* 품사 이름 — 내장 약호와 영어 사전 표기를 모두 받는다 */
export const posLabel = (pos, lang) => {
  if (!pos) return '';
  const k = POS_LABEL[pos];
  if (k) return k[lang] || k.ko;
  const e = EN_POS[String(pos).toLowerCase()];
  if (e) return e[lang] || e.ko;
  return pos;
};

/* ── 문장 해설 ──────────────────────────────────────────────────────────── */
const PAST_IRREGULAR = new Set(['was', 'were', 'had', 'did', 'said', 'went', 'came', 'saw', 'knew', 'thought', 'told',
  'felt', 'found', 'gave', 'took', 'made', 'spoke', 'began', 'brought', 'stood', 'held', 'left', 'kept', 'ran',
  'wrote', 'fell', 'sent', 'grew', 'lost', 'met', 'led', 'sat', 'won', 'bought', 'taught', 'caught', 'threw',
  'slept', 'ate', 'rode', 'rose', 'sang', 'broke', 'chose', 'drove', 'forgot', 'hid', 'wore', 'tore', 'swore']);

const MODALS = {
  would: 'sent.modalWould', could: 'sent.modalCould', should: 'sent.modalShould', must: 'sent.modalMust',
  may: 'sent.modalMay', might: 'sent.modalMight', will: 'sent.modalWill', shall: 'sent.modalShall', can: 'sent.modalCan',
};

const SUBORDINATORS = ['because', 'although', 'though', 'while', 'when', 'whenever', 'if', 'unless', 'since',
  'as', 'after', 'before', 'until', 'till', 'where', 'whereas', 'so that', 'in order that', 'even though', 'once', 'lest'];

const RELATIVES = ['which', 'who', 'whom', 'whose', 'that'];

export function analyzeSentence(sentence) {
  const text = String(sentence || '').trim();
  const words = text.match(/[A-Za-z][A-Za-z'’-]*/g) || [];
  const lower = words.map(w => w.toLowerCase());
  const has = (...ws) => ws.some(w => lower.includes(w));

  let type = 'declarative';
  if (/\?\s*["'”’)]*$/.test(text)) type = 'question';
  else if (/!\s*["'”’)]*$/.test(text)) type = 'exclamatory';
  else if (words.length && /^(let|do|don't|be|come|go|take|give|tell|look|listen|remember|forgive|consider|imagine|tell)\b/i.test(text) && !/^(I|you|we|they|he|she|it|there)\b/i.test(text)) type = 'imperative';

  const negation = /\b(not|never|no|nothing|nobody|none|neither|nor|hardly|scarcely|without)\b/i.test(text);

  const passive = /\b(am|is|are|was|were|be|been|being)\s+(\w+ed|born|made|given|taken|seen|known|done|said|found|held|kept|left|sent|told|thought|brought|caught|taught|written|spoken|broken|chosen|driven|eaten|fallen|forgotten|gotten|hidden|laid|led|lost|paid|read|risen|sold|shown|sung|stolen|struck|thrown|understood|worn|won)\b/i.test(text);

  const hasPerfect = /\b(have|has|had|having)\s+(\w+ed|\w+en|\w+ne|been|done|gone|seen|known|said|made|taken|given|found|left|kept)\b/i.test(text);
  const pastPerfect = /\bhad\s+(\w+ed|\w+en|\w+ne|been|done|gone|seen|known|said|made)\b/i.test(text);
  const progressive = /\b(am|is|are|was|were|be|been)\s+\w+ing\b/i.test(text);
  const future = /\b(will|shall)\s+\w+|\b(am|is|are|was|were)\s+going\s+to\b/i.test(text);
  const conditionalWould = /\bwould\b/i.test(text);
  const pastEd = /\b\w+ed\b/.test(text) || lower.some(w => PAST_IRREGULAR.has(w));

  let tense = 'present';
  if (future) tense = 'future';
  else if (hasPerfect) tense = 'perfect';
  else if (pastEd) tense = 'past';

  const modals = [];
  for (const w of lower) if (MODALS[w] && !modals.some(m => m.w === w)) modals.push({ w, key: MODALS[w] });
  if (modals.length > 4) modals.length = 4;

  const connectors = [];
  for (const s of SUBORDINATORS) if (new RegExp(`\\b${s.replace(' ', '\\s+')}\\b`, 'i').test(text)) connectors.push(s);
  const relative = RELATIVES.some(r => lower.includes(r) && lower.indexOf(r) > 1);

  const patterns = PATTERNS.filter(p => p.re.test(text)).slice(0, 3);
  const phrases = findPhrases(text).slice(0, 3);

  return {
    text, words: words.length, type, tense, passive, negation,
    pastPerfect, progressive, conditionalWould, relative,
    connectors: connectors.slice(0, 3), modals, patterns, phrases,
  };
}

/* 단어가 문장에서 하는 일 — 품사와 앞뒤 낱말로 짧게 설명한다 */
export function contextNote(word, sentence, pos, lang, known = false) {
  const w = String(word || '');
  const s = String(sentence || '');
  const idx = s.search(new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'));
  const before = idx > 0 ? s.slice(0, idx).trim().split(/\s+/).slice(-2) : [];
  const after = idx >= 0 ? s.slice(idx + w.length).trim().split(/\s+/).slice(0, 2) : [];
  const prev = (before[before.length - 1] || '').toLowerCase().replace(/[^a-z']/g, '');
  const next = (after[0] || '').toLowerCase().replace(/[^a-z']/g, '');
  const ko = lang !== 'en';
  const bits = [];

  if (!idx && idx !== 0) return ko ? '문장 속 위치를 찾지 못했어요.' : 'Could not place the word in the sentence.';
  if (idx === 0) bits.push(ko ? '문장을 여는 낱말입니다.' : 'It opens the sentence.');
  if (/^[A-Z]/.test(w) && idx > 0 && !known) bits.push(ko ? '고유명사(이름)일 수 있습니다.' : 'Possibly a proper noun.');

  if (pos === '명' || /noun/i.test(pos)) {
    if (['the', 'a', 'an', 'this', 'that', 'his', 'her', 'their', 'my', 'your', 'our'].includes(prev)) {
      bits.push(ko ? `‘${prev}’ 뒤에 온 명사 — 그 대상을 가리키는 말입니다.` : `A noun after “${prev}”.`);
    } else bits.push(ko ? '주어나 목적어 자리의 명사입니다.' : 'A noun in subject or object position.');
  } else if (pos === '동' || /verb/i.test(pos)) {
    if (['to', 'will', 'would', 'can', 'could', 'must', 'may', 'might', 'shall', 'should', 'do', 'does', 'did'].includes(prev)) {
      bits.push(ko ? `‘${prev}’ 뒤의 동사 — 조동사/부정사와 함께 쓰였습니다.` : `A verb after “${prev}”.`);
    } else bits.push(ko ? '서술어 자리의 동사입니다.' : 'The verb of the clause.');
  } else if (pos === '형' || /adjective/i.test(pos)) {
    if (next) bits.push(ko ? `뒤의 ‘${next}’를 꾸미는 형용사로 보입니다.` : `It likely modifies “${next}”.`);
    else if (['is', 'was', 'are', 'were', 'seems', 'seemed', 'looked', 'felt'].some(b => before.join(' ').toLowerCase().includes(b))) {
      bits.push(ko ? 'be 동사 뒤에서 주어의 상태를 말합니다(서술적 용법).' : 'After “be”: it describes the subject.');
    } else bits.push(ko ? '명사를 꾸미는 형용사입니다.' : 'An adjective.');
  } else if (pos === '부' || /adverb/i.test(pos)) {
    bits.push(ko ? '동사·형용사·다른 부사를 꾸며 정도나 방식을 더합니다.' : 'It modifies a verb, adjective or another adverb.');
  } else if (pos === '전' || /preposition/i.test(pos)) {
    bits.push(ko ? '뒤에 명사구를 받아 장소·시간·방향을 만듭니다.' : 'It takes a noun phrase for place, time or direction.');
  } else if (pos === '접' || /conjunction/i.test(pos)) {
    bits.push(ko ? '두 절이나 낱말을 이어 줍니다.' : 'It joins two clauses or words.');
  } else if (pos === '대' || /pronoun/i.test(pos)) {
    bits.push(ko ? '앞에 나온 명사를 대신합니다. 무엇을 가리키는지 앞 문장을 보세요.' : 'It stands for an earlier noun — check the previous sentence.');
  }
  if (after.length && !bits.length) bits.push(ko ? `뒤에 ‘${after.join(' ')}’가 이어집니다.` : `Followed by “${after.join(' ')}”.`);
  return bits.join(' ');
}

/* 문장 안에서 이 단어의 위치를 <mark> 로 감싼 조각들로 나눈다(안전한 DOM 생성용) */
export function splitByWord(sentence, word) {
  const s = String(sentence || '');
  const re = new RegExp(`(\\b${String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b)`, 'gi');
  return s.split(re).map((part, i) => ({ text: part, hit: i % 2 === 1 }));
}
