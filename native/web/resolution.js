// How finely everything is drawn: "Original", the phone's own pixels, or "4K", 3840 pixels along the long side, which the browser then makes smaller.
// If the phone has no room for that, it goes down by itself, step by step, and remembers how far it came.
'use strict';
const Resolution = {
  LONG: [3840, 3200, 2560], step: 0, on: false, since: 0,
  open() {
    this.on = Store.get('resolution') === '4K'; this.step = Store.get('resolution-step', 0); const left = Store.get('resolution-try', -1);
    // The page ended in the middle of the last try, so the phone closed it for lack of room.
    if (this.on && left >= this.step) { this.step = left; this.lower(); } this.keep(-1); this.tell(); addEventListener('pagehide', () => this.keep(-1)); document.addEventListener('visibilitychange', () => { if (document.hidden) this.keep(-1); });
  },
  keep(n) { if (this.trying === n) return; this.trying = n; clearTimeout(this.timer); Store.set('resolution-try', n); },
  tell() { Screen.sharp = this.on ? this.LONG[this.step] || 0 : 0; },
  /** Whether more is drawn than the phone shows. */
  get more() { return !!Screen.now && Screen.now.dpr > devicePixelRatio + .001; },
  /** The player's choice. */
  choose(sharp) { this.on = sharp; this.step = 0; Store.set('resolution', sharp ? '4K' : 'Original'); Store.set('resolution-step', 0); this.keep(-1); this.tell(); },
  /** Just before the large pictures are made, and after them. */
  begin() { if (this.on && this.more) { this.keep(this.step); this.since = performance.now(); } }, done() { if (this.trying >= 0) { clearTimeout(this.timer); this.timer = setTimeout(() => this.keep(-1), 15000); } },
  /** There was no room: the next smaller size. False if this was the phone's own size already. */
  lower() {
    if (!this.on) return false; const own = Math.max(innerWidth, innerHeight) * devicePixelRatio; do this.step++; while (this.LONG[this.step] < own * 1.1);
    if (!this.LONG[this.step]) { this.on = false; this.step = 0; Store.set('resolution', 'Original'); } Store.set('resolution-step', this.step); this.keep(-1); this.tell(); return true;
  },
  /** The graphics were taken away soon after a large picture was made: too much for this phone. */
  lost() { return this.on && this.more && !document.hidden && performance.now() - this.since < 30000 && this.lower(); },
  /** Two buttons, one of them pressed. */
  buttons(change) {
    const e = document.createElement('div'); e.className = 'fine'; e.setAttribute('role', 'radiogroup'); e.setAttribute('aria-label', 'Resolution');
    for (const v of ['Original', '4K']) { const b = document.createElement('button'); b.type = 'button'; b.textContent = v; b.setAttribute('role', 'radio'); b.dataset.act = 'fine'; b.dataset.fine = v; b.onclick = change && (() => change(v === '4K')); e.append(b); } this.look(e); return e;
  },
  look(e = document) { for (const b of e.querySelectorAll('[data-fine]')) b.setAttribute('aria-checked', String((b.dataset.fine === '4K') === this.on)); },
};
