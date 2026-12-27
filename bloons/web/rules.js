// The page's side of the rules (sim/INTERFACE.md): gives them the measures from the player's file and holds one view of their memory, so that nothing is made anew per picture.
'use strict';
class Rules {
  constructor(exports) { this.x = exports; this.bloons = this.bullets = this.towers = this.hudAt = this.eventsAt = 0; this.nBloons = this.nBullets = this.nTowers = this.nEvents = 0; this.look(); }
  /** New views, only if the memory has moved. */
  look() { const b = this.x.memory.buffer; if (b !== this.memory) { this.memory = b; this.f = new Float32Array(b); this.d = new Float64Array(b); } }
  fill(numbers) { const at = this.x.buf() / 8; this.look(); for (let i = 0; i < numbers.length; i++) this.d[at + i] = numbers[i]; }
  /** Once after loading. */
  measure(game) {
    const { x } = this, kids = (id, f) => game.part(id).frames[f - 1], id = n => game.id(n); for (const b of Tracks.bloons(game)) x.data_bloon(b.rank, b.first, b.later); for (const k of [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14]) { const r = Tracks.running(game, k); this.fill(r.widths); x.data_bloon_run(k, r.widths.length, r.late); }
    ['Boomerang', 'Glaive', 'LightSabre'].forEach((n, k) => { const l = game.part(id(n)).frames.map(f => f.find(c => c.name === 'inner')?.m || [1, 0, 0, 1, 0, 0]); this.fill(l.flat()); x.data_inner(k, l.length); });
    const ace = kids(id('MonkeyAce'), 1).find(c => c.name === 'inner'), way = Tracks.places(game, ace.id, 'inner'); this.way = way; this.wayAt = [ace.m[4] / 20, ace.m[5] / 20]; this.fill(way.flatMap(p => p ? [p[0], p[1]] : [0, 0])); x.data_ace(way.length, ...this.wayAt);
    const place = game.stage().frames.at(-1).find(c => c.name === 'towerplace').id, labels = game.part(place).labels;
    Names.TOOLS.forEach(([frame, , clip], t) => { if (clip) for (let f = 1; f <= 5; f++) { const h = kids(id(clip), f)?.find(c => c.name === 'hitbit'); if (h) { this.fill([...h.m, ...Tracks.box(game, h.id)]); x.data_tower_hit(t, f); } } const h = kids(place, labels[frame]).find(c => c.name === 'hitbit'); this.fill(Tracks.box(game, h.id, h.m)); x.data_tool_hit(t); });
  }
  track(game, n) { const t = Tracks.track(game, n), { x } = this; x.track_clear(); for (const p of t.paths) { this.fill(p.nodes.flat()); x.track_path(p.nodes.length, p.verified ? 1 : 0); } this.fill(t.hits.flatMap(h => [h.water ? 1 : 0, h.border ? 1 : 0, ...h.box])); x.track_hits(t.hits.length); }
  /** Reads what there is to draw; once per picture. */
  read() { const { x } = this; x.draw(); this.bloons = x.out_bloons() / 4; this.bullets = x.out_bullets() / 4; this.towers = x.out_towers() / 4; this.hudAt = x.out_hud() / 8; this.eventsAt = x.out_events() / 4; this.nBloons = x.bloon_count(); this.nBullets = x.bullet_count(); this.nTowers = x.tower_count(); this.nEvents = x.event_count(); this.look(); }
  hud(i) { const v = this.d[this.hudAt + i]; if (v !== undefined) return v; /* The rules have just taken more memory. */ this.look(); return this.d[this.hudAt + i]; }
  name(number) { const p = this.x.tower_name(number), l = this.x.tower_name_len(number); return new TextDecoder().decode(new Uint8Array(this.x.memory.buffer, p, l)); }
}
/** Numbers of the hud. */
Object.assign(Rules, { MONEY: 0, LIVES: 1, ROUND: 2, LAST: 3, RUNNING: 4, CAN_START: 5, CAN_SAVE: 6, FAST: 7, XP: 8, RANK: 9, NEED: 10, RBE: 11, TOOL: 12, FITS: 13, CHOSEN: 14, STORM_READY: 15, STORM: 16, COOL: 17, STORM_PRICE: 18, MODE: 19, DIFF: 21, STEPS: 24, AIMING: 25, HAS_STORM: 28 });
