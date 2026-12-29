// The page's side of web/painter.js: hands out what is to be drawn, the most pressing first, and brings what comes back to its place, a little per picture.
'use strict';
class Brush {
  /** Lists by haste: 0 parts of the screen and ground, 1 what is missing right now, 2 what will be needed, 3 further frames of the map: many and large, so that a tower just taken does not wait for them. */
  constructor(bytes) {
    this.lists = [[], [], [], []]; this.out = new Map(); this.back = []; this.n = 0; this.free = false; this.made = 0; this.error = null;
    this.workers = []; try { for (let i = 0; i < Brush.HANDS; i++) { const w = new Worker(Brush.AT); w.busy = 0; w.onmessage = e => this.heard(e.data, w); w.onerror = e => { this.error = e.message || 'worker'; console.error('painter: ' + this.error); }; this.workers.push(w); } } catch { this.workers = []; }
    this.worker = this.workers[0]; this.ready = this.worker ? Promise.all(this.workers.map(w => new Promise(r => { this.out.set(++this.n, { done: r }); w.busy++; w.postMessage({ n: this.n, bytes }); }))) : Painter.open(bytes); this.ready.then(() => { this.free = true; this.next(); });
  }
  /** `done(answer)` runs at the start of a later picture. */
  ask(job, haste, done) { const w = { job, done, haste }; this.lists[haste].push(w); this.next(); return w; }
  /** Moves a waiting job up. */
  hurry(w, haste) { if (w.haste <= haste || w.sent) return; const l = this.lists[w.haste], i = l.indexOf(w); if (i < 0) return; l.splice(i, 1); w.haste = haste; this.lists[haste].push(w); }
  /** Takes back the waiting jobs of one group (`of` of the job's ticket). */
  forget(of) { for (const l of this.lists) for (let i = l.length; i--;) if (l[i].of === of) l.splice(i, 1); }
  next() {
    while (this.free) { const hand = this.worker ? this.workers.reduce((a, b) => b.busy < a.busy ? b : a) : null; if (hand ? hand.busy > 1 : this.out.size) return; const w = this.lists[0].shift() || this.lists[1].shift() || this.lists[2].shift() || this.lists[3].shift(); if (!w) return; w.sent = true; w.job.n = ++this.n; this.out.set(this.n, w); if (hand) { hand.busy++; hand.postMessage(w.job); } else { const { job } = w; setTimeout(() => Painter.work(job).then(r => this.heard({ ...r, n: job.n }), e => this.heard({ n: job.n, error: String(e) })), 3); } }
  }
  heard(r, hand) { if (hand) hand.busy--; if (r.bitmap) r.bitmap.close = Brush.empty; const w = this.out.get(r.n); this.out.delete(r.n); if (r.error) { this.error = r.error; console.error('painter: ' + r.error); } if (w) { this.made++; if (!w.job) w.done(r); else this.back.push(w, r); } this.next(); }
  /** Puts away what has come back: at most about `ms`, but always one. */
  take(ms) { const { back } = this; if (!back.length) return; const end = performance.now() + ms; let i = 0; do { const w = back[i], r = back[i + 1]; i += 2; w.done(r); r.bitmap?.close(); } while (i < back.length && performance.now() < end); back.splice(0, i); }
  get idle() { return !this.out.size && !this.back.length && !this.lists.some(l => l.length); }
  /** Lets go of what the painter keeps for next time. */
  tidy() { if (this.worker) for (const w of this.workers) w.postMessage({ order: 'tidy' }); else Painter.stage?.free(); }
  held() { return !this.worker ? Promise.resolve([Painter.held()]) : Promise.all(this.workers.map(w => new Promise(r => { this.out.set(++this.n, { done: a => r(a.held) }); w.busy++; w.postMessage({ n: this.n, order: 'held' }); }))); }
}
/** Lets go of a picture's pixels. */
Brush.empty = function () { this.data = null; };
/** How many painters work side by side. */
Brush.HANDS = 2;
Brush.AT = new URL('painter.js', document.currentScript.src).href;
