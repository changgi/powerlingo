/* player.js — LibriVox 낭독 플레이어 (화면 아래 고정 독)
   장 단위 mp3(archive.org)를 그대로 재생한다. 속도 0.75×~1.5×, 15초 이동, 이전/다음 장.
   들은 시간은 브라우저에만 누적한다. */

import { t } from './i18n.js';
import { listening, audioPos } from './store.js';

const RATES = [0.75, 0.9, 1, 1.15, 1.3, 1.5];

const clock = (s) => {
  const n = Math.max(0, Math.floor(Number(s) || 0));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const sec = n % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
};

export const player = {
  audio: null, dock: null, book: null, index: 0, rate: 1, tick: 0,

  ensure() {
    if (this.audio) return;
    this.audio = new Audio();
    this.audio.preload = 'none';
    this.audio.addEventListener('timeupdate', () => { this.paint(); this.savePos(); });
    this.audio.addEventListener('loadedmetadata', () => {
      if (this.restoreAt > 0) {
        const d = this.audio.duration;
        const to = d && isFinite(d) ? Math.min(this.restoreAt, Math.max(0, d - 1.5)) : this.restoreAt;
        try { this.audio.currentTime = to; } catch { /* 아직 길이를 모르면 그냥 처음부터 */ }
        this.restoreAt = 0;
      }
      this.paint();
    });
    this.audio.addEventListener('ended', () => this.next());
    this.audio.addEventListener('error', () => {
      const msg = this.dock?.querySelector('.dock-error');
      if (msg) msg.textContent = t('audio.failed');
      this.paint();
    });
    this.audio.addEventListener('play', () => {
      this.tick = setInterval(() => listening.add(1), 1000);
      this.paint();
    });
    this.audio.addEventListener('pause', () => { if (this.tick) { clearInterval(this.tick); this.tick = 0; } this.savePos(); this.paint(); });
  },

  keyOf(book) { return `lv:${(book && (book.librivoxId || book.gutenbergId)) || (book && book.title) || ''}`; },

  /* 이어 듣기 — 지난번에 멈춘 장과 초에서 시작한다 */
  open(book) {
    this.ensure();
    this.book = book;
    const pos = audioPos.get(this.keyOf(book));
    const chars = (book.chapters || []).length;
    this.index = pos && pos.i >= 0 && pos.i < chars ? pos.i : 0;
    this.restoreAt = pos && this.index === pos.i ? Number(pos.t) || 0 : 0;
    this.build();
    this.load(this.index, true);
  },

  savePos() {
    if (!this.book || !this.audio || !this.audio.src) return;
    const now = Date.now();
    if (this._lastSave && now - this._lastSave < 4000) return;
    this._lastSave = now;
    audioPos.set(this.keyOf(this.book), {
      i: this.index, t: Math.round(this.audio.currentTime || 0),
      title: this.book.title || '', gid: this.book.gutenbergId || 0,
      dur: Math.round(this.audio.duration || 0), ch: (this.chapters()[this.index] && this.chapters()[this.index].title) || '',
    });
  },

  close() {
    this.savePos();
    if (this.tick) { clearInterval(this.tick); this.tick = 0; }
    if (this.audio) { this.audio.pause(); this.audio.removeAttribute('src'); this.audio.load(); }
    if (this.dock) { this.dock.remove(); this.dock = null; }
    document.body.classList.remove('dock-open');
    document.documentElement.style.removeProperty('--dock-h');
    this.book = null;
  },

  build() {
    if (this.dock) this.dock.remove();
    const d = document.createElement('section');
    d.className = 'dock';
    d.setAttribute('aria-label', t('audio.nowPlaying'));
    d.innerHTML = `
      <div class="dock-inner">
        <div class="dock-info">
          <span class="dock-kicker">${t('audio.nowPlaying')}</span>
          <strong class="dock-title"></strong>
          <span class="dock-chapter"></span>
        </div>
        <div class="dock-controls">
          <button type="button" class="icon-btn" data-p="prev" aria-label="${t('audio.prevCh')}">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14L8 12l10-7Z"/><path d="M6 5v14"/></svg>
          </button>
          <button type="button" class="icon-btn play" data-p="toggle" aria-label="${t('audio.play')}">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7V5Z"/></svg>
          </button>
          <button type="button" class="icon-btn" data-p="next" aria-label="${t('audio.nextCh')}">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14l10-7L6 5Z"/><path d="M18 5v14"/></svg>
          </button>
          <span class="dock-time"><span class="cur">0:00</span> / <span class="dur">0:00</span></span>
          <a class="dock-text" href="#/hub" aria-label="${t('audio.toText')}" title="${t('audio.toText')}">${t('audio.textLink')}</a>
          <label class="dock-speed">
            <span class="sr-only">${t('audio.speed')}</span>
            <select data-p="rate" aria-label="${t('audio.speed')}">
              ${RATES.map(r => `<option value="${r}"${r === 1 ? ' selected' : ''}>${r}×</option>`).join('')}
            </select>
          </label>
          <button type="button" class="icon-btn" data-p="close" aria-label="${t('audio.close')}">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="dock-scrub">
          <button type="button" class="mini" data-p="back" aria-label="${t('audio.rewind')}">−15</button>
          <input type="range" min="0" max="1000" value="0" step="1" data-p="seek" aria-label="${t('audio.nowPlaying')}">
          <button type="button" class="mini" data-p="fwd" aria-label="${t('audio.forward')}">+15</button>
        </div>
        <p class="dock-error" role="status"></p>
      </div>`;
    d.addEventListener('click', (e) => this.onClick(e));
    d.querySelector('[data-p="seek"]').addEventListener('input', (e) => this.seekTo(e.target.value));
    d.querySelector('[data-p="rate"]').addEventListener('change', (e) => {
      this.rate = Number(e.target.value) || 1;
      this.audio.playbackRate = this.rate;
    });
    document.body.appendChild(d);
    document.body.classList.add('dock-open');
    this.dock = d;
    this.syncHeight();
    window.addEventListener('resize', () => this.syncHeight());
    const title = this.book.title;
    d.querySelector('.dock-title').textContent = title;
    this.paint();
  },

  onClick(e) {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const p = b.dataset.p;
    if (p === 'toggle') return this.toggle();
    if (p === 'prev') return this.prev();
    if (p === 'next') return this.next();
    if (p === 'back') { this.audio.currentTime = Math.max(0, this.audio.currentTime - 15); return; }
    if (p === 'fwd') { this.audio.currentTime = Math.min(this.audio.duration || 0, this.audio.currentTime + 15); return; }
    if (p === 'close') return this.close();
  },

  /* 독의 실제 높이를 CSS 변수로 알려 준다 — 휴대폰에서 열린 패널이 독 위에 놓이도록 */
  syncHeight() {
    if (!this.dock) return;
    const h = Math.round(this.dock.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--dock-h', `${h}px`);
  },

  chapters() { return this.book?.chapters || []; },

  load(i, autoplay) {
    const list = this.chapters();
    if (!list.length) return;
    if (this.audio && this.audio.src) this.savePos();
    this.index = Math.max(0, Math.min(list.length - 1, i));
    if (!this.restoreAt) this.restoreAt = 0;
    const ch = list[this.index];
    this.audio.src = ch.url;
    this.audio.playbackRate = this.rate;
    if (autoplay) {
      const p = this.audio.play();
      if (p && p.catch) p.catch(() => { /* 자동재생 차단 — 사용자가 재생을 누르면 된다 */ });
    }
    this.paint();
    document.dispatchEvent(new CustomEvent('plx:chapter', { detail: { index: this.index } }));
  },

  toggle() {
    if (!this.audio.src) return;
    if (this.audio.paused) {
      const p = this.audio.play();
      if (p && p.catch) p.catch(() => {});
    } else this.audio.pause();
    setTimeout(() => this.paint(), 120);
  },

  prev() { this.load(this.index - 1, true); },
  next() { this.load(this.index + 1, this.index + 1 < this.chapters().length); },

  seekTo(v) {
    const d = this.audio.duration && isFinite(this.audio.duration) ? this.audio.duration : (this.chapters()[this.index]?.seconds || 0);
    if (!d) return;
    this.audio.currentTime = (Number(v) / 1000) * d;
  },

  paint() {
    if (!this.dock || !this.audio) return;
    const list = this.chapters();
    const ch = list[this.index];
    const total = list.length;
    const q = (s) => this.dock.querySelector(s);
    if (q('.dock-chapter')) q('.dock-chapter').textContent = ch ? `${ch.n || this.index + 1}. ${ch.title} · ${t('audio.chapterOf', { n: this.index + 1, total })}` : '';
    const cur = this.audio.currentTime || 0;
    const dur = this.audio.duration && isFinite(this.audio.duration) ? this.audio.duration : (ch?.seconds || 0);
    if (q('.cur')) q('.cur').textContent = clock(cur);
    if (q('.dur')) q('.dur').textContent = clock(dur);
    const seek = q('[data-p="seek"]');
    if (seek && document.activeElement !== seek) seek.value = dur ? String(Math.round((cur / dur) * 1000)) : '0';
    const play = q('[data-p="toggle"]');
    if (play) {
      const paused = this.audio.paused;
      play.setAttribute('aria-label', paused ? t('audio.play') : t('audio.pause'));
      play.innerHTML = paused
        ? '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7V5Z"/></svg>'
        : '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
    }
    const toText = q('.dock-text');
    if (toText) {
      const gid = this.book && this.book.gutenbergId ? Number(this.book.gutenbergId) : 0;
      if (gid) { toText.href = `#/read?id=${gid}&ch=${this.index}`; toText.hidden = false; }
      else toText.hidden = true;
    }
    const err = q('.dock-error');
    if (err && this.audio.src && !err.textContent) err.textContent = '';
  },
};
