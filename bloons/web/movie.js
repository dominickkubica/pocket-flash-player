// A clip that plays: frames, clips inside with frames of their own, and what its frames do to it (timeline.js). It is also the state that Stage draws.
'use strict';
class Movie {
  /** `id`: number of the clip. Fields that Stage reads: frame, kids, x, y, sx, sy, turn, alpha, hide, text, colour. */
  constructor(game, id, up = null, name = '') {
    /** Asleep: nothing in it moves, so a step passes it by until something wakes it. */ this.quiet = false; this.game = game; this.id = id; this.up = up; this.name = name; this.part = game.part(id); this.frames = this.part?.frames ? this.part.button ? 1 : this.part.frames.length : 1; this.frame = 1; this.playing = this.frames > 1; this.kids = {}; this.filled = 0; this.acts = Movie.acts(game, id);
    this.fill(); if (!up) this.settle();
  }
  static acts(game, id) {
    const all = game.acts ||= new Map(); if (all.has(id)) return all.get(id); game.byId ||= new Map([...game.names].map(([n, i]) => [i, n])); const t = Timeline[game.byId.get(id)], o = !t ? null : Array.isArray(t) ? Object.fromEntries(t.map(f => [f, [['stop']]])) : t; all.set(id, o); return o;
  }
  /** Puts in the children of the present frame; those that were there before go on. What changes from one frame to another is always the same, so it is worked out once. */
  fill() {
    if (!this.part?.frames) return; const from = this.filled || 0, all = this.part.changes ||= new Map(), at = from * 4096 + this.frame; let l = all.get(at); if (!l) all.set(at, l = this.changes(from, this.frame));
    for (const [c, field] of l.come) { const old = this.kids[c.depth], m = this.kids[c.depth] = new Movie(this.game, c.id, this, c.name); if (field && old && old.id === c.id) { m.text = old.text; m.colour = old.colour; } }
    for (const d of l.go) delete this.kids[d];
    this.filled = this.frame; this.fresh = true; this.wake();
  }
  /** Shows frame `f` with all children made anew, as a button does under a finger; texts stay. */
  anew(f) { const old = this.kids; this.kids = {}; this.frame = f; this.filled = 0; this.fill(); for (const d in this.kids) { const m = this.kids[d], o = old[d]; if (o && o.id === m.id && this.game.tag(m.id)?.c === 37) { m.text = o.text; m.colour = o.colour; } } }
  /** Which children are new and which are gone in frame `b` after frame `a` (0: none yet). Only named ones, texts and clips are children; the rest is just drawn. */
  changes(a, b) {
    const kind = c => { const field = this.game.tag(c.id)?.c === 37; return { c, key: c.key ?? c.depth, field, kid: !!(this.game.part(c.id)?.frames || field || c.name) }; }, list = f => new Map((this.part.frames[f - 1] || []).map(c => [c.depth, kind(c)])), had = list(a), now = list(b), come = [], go = [];
    for (const [d, n] of now) { const o = had.get(d); if (o && o.key === n.key && o.kid) continue; if (n.kid) come.push([n.c, n.field]); else if (o?.kid) go.push(d); } for (const [d, o] of had) if (o.kid && !now.has(d)) go.push(d); return { come, go };
  }
  get playing() { return this.runs; }
  set playing(on) { this.runs = on; if (on) this.wake(); }
  wake() { for (let m = this; m; m = m.up) m.quiet = false; }
  /** The child of this name, or deeper with dots; '#3': the nameless one at depth 3. */
  at(name) { let m = this; for (const n of name.split('.')) { m = n[0] === '#' ? m.kids[n.slice(1)] : Object.values(m.kids).find(k => k.name === n); if (!m) return null; } return m; }
  label(f) { return typeof f === 'string' ? this.part.labels[f] || this.frame : f; }
  go(f) { f = this.label(f); this.playing = true; this.jump(f); return this; }
  halt(f) { f = this.label(f); this.playing = false; this.jump(f); return this; }
  jump(f) { f = Math.max(1, Math.min(this.frames, f)); if (f === this.frame) return; if (f < this.frame) this.back(f); this.frame = f; this.fill(); this.settle(); }
  /** Going back keeps only what is the same placement in both frames. */
  back() { }
  /** Lets the new frames do their work, own ones first. Says whether anything in it moves. */
  settle() {
    if (this.quiet) return false;
    if (this.fresh) { this.fresh = false; const f = this.frame; for (const [what, where, child] of this.acts?.[f] || []) this.act(child ? this.at(child) : this, what, where); const heard = this.part?.starts?.[f]; if (heard && Movie.heard) for (const i of heard) Movie.heard(i); this.on?.(this, f); if (this.frame !== f) return true; }
    let busy = this.runs && this.frames > 1; for (const d in this.kids) if (this.kids[d].settle()) busy = true; if (!busy && !this.fresh) { this.quiet = true; for (const d in this.kids) if (!this.kids[d].quiet) this.quiet = false; } return !this.quiet;
  }
  act(m, what, where) { if (!m) return; if (what === 'stop') m.playing = false; else if (what === 'play') m.playing = true; else if (what === 'go') m.go(where); else if (what === 'halt') m.halt(where); else if (what === 'show') m.hide = false; else m.hide = true; }
  /** One step of 35 a second. */
  step() { this.advance(); this.settle(); }
  /** `held`: sent somewhere by the game itself, not by its own frames: it and all in it pass over the next step, as in the original. */
  advance() { if (this.held) { this.held = false; return; } if (this.quiet) return; if (this.runs && this.frames > 1) { const f = this.frame % this.frames + 1; this.frame = f; this.fill(); } for (const d in this.kids) { const k = this.kids[d]; if (!k.fresh) k.advance(); } }
  /** What makes a difference to the eye, as a short text. */
  look() {
    let s = this.frame; if (this.hide) return 'x'; if (this.text !== undefined) s += '"' + this.text; if (this.colour) s += 'c' + this.colour; if (this.alpha !== undefined) s += 'a' + this.alpha; if (this.x !== undefined || this.y !== undefined) s += `@${this.x},${this.y}`; if (this.sx !== undefined || this.sy !== undefined) s += `*${this.sx},${this.sy}`; if (this.turn) s += 't' + this.turn;
    for (const d in this.kids) { const k = this.kids[d], l = k.look(); if (l !== 1) s += `(${d}:${l})`; } return s;
  }
  toJSON() { return this.look(); }
}
if (typeof module !== 'undefined') { global.Timeline ||= require('./timeline.js'); module.exports = Movie; }
