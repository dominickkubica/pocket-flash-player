// Lays pictures of the original's screen on the canvas at exactly its pixels. The match says in each picture what it wants to see (a list of pieces); what is not drawn yet is ordered from the painters, and a new list comes on show as a whole once all of it is there.
'use strict';
class Board {
  constructor(game, pen, brush) { this.game = game; this.pen = pen; this.brush = brush; this.looks = new Map(); this.shown = []; this.next = null; this.last = null; this.version = 0; this.time = 0; }
  /** The clip a path leads to: 'bottomPannel.neutral' below `root`. Gives its number. */
  static find(game, root, path) { let id = root; for (const n of path ? path.split('.') : []) { let hit = null; for (const f of game.part(id).frames) if (hit = f.find(c => n[0] === '#' ? c.depth === +n.slice(1) : c.name === n)) break; if (!hit) throw Error(`no ${n} in ${path}`); id = hit.id; } return id; }
  /** One picture: { id, state, k } with k pixels per unit. `reach`: [left, top, right, bottom] in units, for clips whose masks hide parts lying far away: only that is drawn. `wrap`: { id, width } of a text field that grows downwards with its words. */
  look(id, state, k, reach, wrap) {
    const key = id + ' ' + k + ' ' + JSON.stringify(state); let o = this.looks.get(key); if (!o) { this.looks.set(key, o = { key, id, state, k, reach, wrap, html: !!wrap?.html, done: false, n: 0, box: null, used: this.time, brief: Board.NUMBER.test(key) }); this.order(o); } return o;
  }
  order(o) {
    if (o.html) return this.own(o);
    const X = o.reach ? Math.ceil(-o.reach[0] * o.k) : 0, Y = o.reach ? Math.ceil(-o.reach[1] * o.k) : 0, see = o.reach ? [X + Math.ceil(o.reach[2] * o.k), Y + Math.ceil(o.reach[3] * o.k)] : undefined;
    this.brush.ask({ id: o.id, state: o.state, m: [o.k, 0, 0, o.k, X, Y], one: o.k, ...o.wrap ? { piece: true, w: see[0], h: see[1], wrap: o.wrap } : { see } }, 0, r => { if (o.gone) return; o.done = true; o.box = r.box ? [r.box[0] - X, r.box[1] - Y, r.box[2], r.box[3]] : null; if (r.bitmap) o.n = this.pen.number(this.pen.store(r.bitmap), o.box); this.version++; });
  }
  /** A text with marks in a field that the file does not say has any (the scripts write htmlText there): drawn here, with a stage of its own on which the field does. */
  own(o) {
    const h = this.hand ||= Object.assign(Object.create(Painter), { stage: new Stage(this.game), a: new OffscreenCanvas(16, 16) }), X = Math.ceil(-o.reach[0] * o.k), Y = Math.ceil(-o.reach[1] * o.k); h.stage.field(o.wrap.id).rich = true;
    const r = h.piece({ id: o.id, state: o.state, m: [o.k, 0, 0, o.k, X, Y], one: o.k, w: X + Math.ceil(o.reach[2] * o.k), h: Y + Math.ceil(o.reach[3] * o.k), wrap: o.wrap }); o.done = true; o.box = r.box ? [r.box[0] - X, r.box[1] - Y, r.box[2], r.box[3]] : null; if (r.bitmap) o.n = this.pen.number(this.pen.store(r.bitmap), o.box); this.version++;
  }
  /** What is wanted now: [{ key, look, x, y, alpha }] in pixels, lowest first. `now`: not to wait, the places are others (the phone was turned). */
  want(list, now = false) {
    this.last = list; if (now) { this.next = null; for (const o of this.shown) if (o.look.done) this.old.set(o.key, o.look); this.shown = list; this.version++; return; } if (!this.next) this.next = list; this.turnover();
  }
  old = new Map();
  turnover() { while (this.next) { if (!this.next.every(o => o.look.done)) return; const was = this.next; for (const o of was) this.old.set(o.key, o.look); if (was !== this.shown) { this.passed(this.shown, was); this.shown = was; this.version++; } this.next = this.last !== was ? this.last : null; } }
  /** A number that has changed (money, lives, pops) hardly ever comes back: its picture goes at once. */
  passed(was, now) { let held = null; for (const { look: o } of was) { if (!o.brief || !o.done || o.gone) continue; held ||= new Set([...now, ...this.last || []].map(o => o.look)); if (held.has(o)) continue; o.gone = true; if (o.n) this.pen.drop(o.n); for (const [k, l] of this.old) if (l === o) this.old.delete(k); this.looks.delete(o.key); } }
  get ready() { return !this.next && this.shown.every(o => o.look.done); }
  draw(time) {
    this.time = time; this.turnover(); const { pen } = this; pen.place(null);
    for (const o of this.shown) { let l = o.look, s = 1; if (!l.done) { /* Not drawn at this size yet: the last picture of it. */ const w = this.old.get(o.key); if (!w || !w.done || w.gone) continue; s = l.k / w.k; l = w; } l.used = time; o.look.used = time; if (l.n) pen.put(l.n, o.x, o.y, s, 0, 0, s, o.alpha ?? 1); }
  }
  /** Lets go of pictures that were not shown for a while, once all take more than `most` bytes or are too many. */
  tidy(most = 2.4e7, seconds = 20) {
    let bytes = 0; const size = o => o.box ? o.box[2] * o.box[3] * 4 : 0; for (const o of this.looks.values()) bytes += size(o); const full = () => bytes > most || this.looks.size > 700; if (!full()) return; const held = new Set([...this.shown, ...this.next || [], ...this.last || []].map(o => o.look)); for (const [key, o] of [...this.looks].sort((a, b) => a[1].used - b[1].used)) { if (!full()) break; if (held.has(o) || !o.done || this.time - o.used < seconds) continue; o.gone = true; bytes -= size(o); if (o.n) this.pen.drop(o.n); this.looks.delete(key); }
  }
  /** The graphics card has lost everything. */
  lost() { for (const o of this.looks.values()) { if (o.done) { o.done = false; o.n = 0; this.order(o); } } }
}
Board.NUMBER = /"(label_txt|pops|balance_txt|sellLabel)":\{"text":"(SELL FOR )?\$?\d+"\}/;
if (typeof module !== 'undefined') module.exports = Board;
