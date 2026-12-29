// The rules (sim/, WebAssembly) as the match screen uses them: texts and tables go in through one buffer, lists come out as views.
'use strict';
class MatchRules {
  /** `x`: the exports. `tables`: of MatchTables.make. */
  constructor(x, tables) {
    this.x = x; this.words = new Map(); this.view(); const { core, towers } = tables; this.give(new Uint8Array(core.buffer, core.byteOffset, core.byteLength)); if (!x.tables(core.length)) throw Error('the rules do not take the table of tracks'); this.give(towers); if (!x.towers(towers.length)) throw Error('the rules do not take the table of towers');
  }
  static async load(url) { const r = await fetch(url); if (!r.ok) throw Error('the rules are missing: ' + url); return (await WebAssembly.instantiate(await r.arrayBuffer(), {})).instance.exports; }
  /** Views on the memory of the rules; it may have grown since the last time. */
  view() { const { buffer } = this.x.memory; if (buffer !== this.buffer) { this.buffer = buffer; this.u8 = new Uint8Array(buffer); this.f32 = new Float32Array(buffer); this.u32 = new Uint32Array(buffer); this.f64 = new Float64Array(buffer); } return this; }
  give(bytes) { const at = this.x.io(bytes.length); this.view(); this.u8.set(bytes, at); return bytes.length; }
  /** A name goes into the buffer; gives its length, which the calls want. */
  name(s) { let b = this.words.get(s); if (!b) this.words.set(s, b = new TextEncoder().encode(s)); return this.give(b); }
  /** `n` numbers that a call has left in the buffer. */
  numbers(n) { const at = this.x.io(n * 8) >> 3; this.view(); return this.f64.slice(at, at + n); }
  /** The game between two rounds as plain numbers, or null. */
  save() { const n = this.x.save(); return n ? Array.from(this.numbers(n)) : null; }
  load(l) { this.give(new Uint8Array(Float64Array.from(l).buffer)); return !!this.x.load(l.length); }
  /** What the pictures draw now: [list, first number, rows]. */
  rows() { const p = this.x.draw_ptr() >> 2; this.view(); return [this.f32, p, this.x.draw_count()]; }
  news() { const p = this.x.news_ptr() >> 2; this.view(); return Array.from(this.u32.subarray(p, p + this.x.news_count())); }
  /** Money that was collected since the last time: [[x, y, amount]]. */
  shown() { const n = this.x.shown_count(); if (!n) return []; const f = new Float64Array(this.x.memory.buffer, this.x.shown_ptr(), n * 3), l = []; for (let i = 0; i < n; i++) l.push([f[i * 3], f[i * 3 + 1], f[i * 3 + 2]]); this.x.shown_clear(); return l; }
  sounds() { const p = this.x.sounds_ptr() >> 2; this.view(); return Array.from(this.u32.subarray(p, p + this.x.sounds_count())); }
  /** Everything about the tower at place `i` of the list, see acts.rs `act_info`. */
  tower(i) {
    const n = this.x.act_info(i); if (!n) return null; const v = this.numbers(n), names = this.text(this.x.act_names(i)).split('\n'), o = { place: i, root: names[0], def: names[1], label: names[2] }; MatchRules.INFO.forEach((k, j) => { o[k] = v[j]; }); o.abilities = []; for (let j = 0; j < v[27]; j++) o.abilities.push({ run: v[28 + j * 3], wait: v[29 + j * 3], pic: v[30 + j * 3] }); return o;
  }
  text(n) { const at = this.x.io(n); this.view(); return new TextDecoder().decode(this.u8.subarray(at, at + n)); }
  /** Clips that the tower at place `i` needs (`next`: with its next upgrades), or one of the menu by name. */
  pics(i, next = 0) { return this.numbers(typeof i === 'string' ? this.x.act_pics_of(this.name(i)) : this.x.act_pics(i, next)); }
  /** All towers' abilities: [{place, n, pic, run, wait}], `run` -1 = ready. */
  abilities() { const v = this.numbers(this.x.act_abilities()), l = []; for (let i = 0; i + 4 < v.length; i += 5) l.push({ place: v[i], n: v[i + 1], pic: v[i + 2], run: v[i + 3], wait: v[i + 4] }); return l; }
  /** Place in the list of the tower with this number, or -1. */
  find(t) { for (let i = 0, n; (n = this.x.unsold(i)) >= 0; i++) if (n === t) return i; return -1; }
}
MatchRules.INFO = ['t', 'x', 'y', 'a', 'b', 'pops', 'spent', 'value', 'sells', 'priority', 'aims', 'system', 'system0', 'range', 'dives', 'dived', 'flight', 'bank', 'platform', 'crossX', 'crossY', 'detail', 'small', 'price1', 'price2', 'locked1', 'locked2'];
if (typeof module !== 'undefined') module.exports = MatchRules;
