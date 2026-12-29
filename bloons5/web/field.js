// The field: everything the rules put on show, in the original's order, between two steps. Rows as in INTERFACE.md, "Pictures".
'use strict';
class Field {
  constructor(game, pen, art) {
    this.game = game; this.pen = pen; this.art = art; this.props = 0; this.turns = new Map(); this.chosen = 0; this.ring = null; const id = n => { const i = game.id(n); if (i === undefined) throw Error('no clip ' + n); return i; }, all = l => l.map(n => id('assets.bloons.' + n)), kinds = Field.KINDS;
    this.body = [...all(kinds), id('assets.bloon.Moab'), id('assets.bloon.Bfb'), id('assets.bloon.BossBlimp')]; this.regen = all(kinds.map(n => n + 'Regen')); this.over = { camo: id('assets.CamoEffect'), ice: id('assets.IceEffect'), glue: id('assets.GlueEffect'), dissolver: id('assets.DissolverEffect'), burn: id('assets.BurnEffect'), stun: id('assets.effects.Stun') };
    this.prop = ['Moab', 'Bfb', 'BossBlimp'].map(n => { const i = id('assets.bloon.' + n + 'Props'); return { id: i, runs: ['1', '2', '3', '4'].map(l => this.run(i, l)) }; }); const names = [...kinds.map(n => n.toLowerCase()), 'regen']; this.burn = names.map(n => this.run(this.over.burn, n)); this.stun = names.map(n => this.run(this.over.stun, n)); this.sizes = this.body.map(i => art.frames(i));
    for (const i of game.names.values()) { const b = game.part(i)?.frames && game.part(i).frames.length > 1 && Field.wide(game, i); if (b) { Art.PLAIN.add(i); if (b === 2) Art.LOOSE.add(i); } }
  }
  /** 1: clips that fill the field (storms, rain); 2: as large, but around a tower. */
  static wide(game, id) { const n = [...game.names].find(e => e[1] === id)[0]; return /FullScreen|Fullscreen|SnowStorm|GlueGunnerRain|ArtillaryRain|NuclearBlast/.test(n) ? 1 : /effects\.(MonkeyGod|TackTowerSpiral)$/.test(n) ? 2 : 0; }
  /** The frames under a label of the original: a frame has the label that came last. [first, count] from 0. */
  run(id, label) { const p = this.game.part(id), at = p.labels[label]; if (at === undefined) return [0, 0]; let end = p.frames.length + 1; for (const l in p.labels) if (p.labels[l] > at && p.labels[l] < end) end = p.labels[l]; return [at - 1, end - at]; }
  /** What a bloon can look like, before it is needed: the blimps some rounds before their first (46, 60 and 85 in the original), as their pictures are large. `wave`: from 0, or none for all. */
  prepare(wave = Infinity) { const { art } = this, big = [40, 54, 78].map(n => wave >= n), l = [...this.body.filter((_, i) => i < 11 || big[i - 11]), ...this.regen, ...Object.values(this.over), ...this.prop.filter((_, i) => big[i]).map(p => p.id)]; for (const i of l) if (!art.stay.has(i)) art.keep(i); }
  /**
   * One picture. `f` the rules' numbers, `at` the first row, `n` rows; `pass` 0..1 between two steps; `fresh`: the rules have made a step since. Pen.begin has run.
   * `ring`: {x, y, r, bad} the reach of the chosen tower or of the one in the hand.
   */
  draw(f, at, n, fresh, ring = null) {
    const { pen, art } = this, map = art.now5; if (map?.ground) pen.lay(map.ground, 0, 0, map.w / art.scale, map.h / art.scale); if (fresh) { this.stale = true; this.props++; }
    pen.keep('field', !this.stale, () => { const had = art.missing; this.lay(f, at, n, ring); this.stale = art.missing !== had; return !this.stale; });
  }
  lay(f, at, n, ring) {
    const { pen, art } = this, low = ring ? ring.low ?? this.above(f, at, n) : -1, high = ring ? ring.high ?? n : -1, still = art.still(); let rim = null, x0 = 0, y0 = 0, t0 = 0;
    for (let i = 0, o = at; i < n; i++, o += 12) {
      if (i === low) this.shade(ring); if (i === high) this.line(ring);
      const id = f[o], px = f[o + 4], py = f[o + 5]; let a = f[o + 6]; pen.dx = f[o + 2] - px; pen.dy = f[o + 3] - py; pen.mode = 0;
      if (!id) { this.bloon(f, o, px, py, a); continue; }
      if (still[id] === 1 && !pen.dx && !pen.dy && (this.ground(id) || art.layMap(id, f[o + 1], px, py, a))) continue;
      if (id === 0xffffff) { /* A line of the rules (lightning, beam, rope): from the place before to this one. */ pen.line(px, py, f[o + 2], f[o + 3], f[o + 10], f[o + 9], f[o + 7] === 5 ? 0 : 0xffffff); continue; }
      const steps = f[o + 8], how = f[o + 7], k = f[o + 10] || 1; if (steps > 1) a = Field.turn(a, steps); else if (steps === 1) a = 0; pen.mode = how === 1 || how === 2 ? how : 0;
      if (this.chosen && f[o + 11] === this.chosen) { if (!rim) { rim = []; x0 = px; y0 = py; } rim.push(id, f[o + 1], a); }
      if (a === 0) art.lay(id, f[o + 1], px, py, k, 0, f[o + 9]); else art.lay(id, f[o + 1], px, py, Math.cos(a) * k, Math.sin(a) * k, f[o + 9]);
    }
    pen.dx = pen.dy = 0; pen.mode = 0; if (low >= n) this.shade(ring); if (high >= n) this.line(ring); if (rim) { t0 = rim[2]; for (let i = 2; i < rim.length; i += 3) rim[i] = Math.round((rim[i] - t0) * 1000) / 1000; art.rim(rim, x0, y0, t0); }
  }
  /** Whether it lies in the ground already. */
  ground(id) { const m = this.art.now5, l = this.art.mapOf?.[0]; if (!m || !l) return false; for (let i = 0; i < m.low; i++) if (l[i].id === id) return true; return false; }
  /** The original turns its blimps and shots in this many directions. */
  static turn(a, n) { const s = 2 * Math.PI / n; a += s / 2; a -= Math.floor(a / (2 * Math.PI)) * 2 * Math.PI; return Math.floor(a / s) * s; }
  bloon(f, o, x, y, a) {
    const { art, over } = this, kind = f[o + 1], bits = f[o + 8], blimp = kind > 10, regen = bits & 2 && !blimp, id = regen ? this.regen[kind] : this.body[kind], n = regen ? art.frames(id) : this.sizes[kind], gone = 1 - Math.max(0, Math.min(1, f[o + 7])), frame = Math.max(1, Math.ceil(n * gone - 1e-6)) - 1, seen = !(bits & 128);
    if (blimp) { a = Field.turn(a, 16); const c = Math.cos(a), s = Math.sin(a), p = this.prop[kind - 11], r = p.runs[Math.max(1, Math.ceil(4 * gone - 1e-6)) - 1]; if (r[1]) art.lay(p.id, r[0] + this.props % r[1], x, y, c, s); if (seen) art.lay(id, frame, x, y, c, s); return; }
    const at = regen ? 11 : kind; if (bits & 32) { const r = this.burn[at]; if (r[1]) art.lay(over.burn, r[0] + this.props % r[1], x, y, 1, 0); } if (seen) art.lay(id, frame, x, y, 1, 0); if (bits & 1) art.lay(over.camo, at, x, y, 1, 0); if (bits & 4) art.lay(over.ice, at, x, y, 1, 0); if (bits & 8) art.lay(over.glue, at, x, y, 1, 0); else if (bits & 16) art.lay(over.dissolver, at, x, y, 1, 0); if (bits & 64) { const r = this.stun[at]; if (r[1]) art.lay(over.stun, r[0] + this.props % r[1], x, y, 1, 0); }
  }
  /** The reach of a tower: the shade as RangeShade draws it (above small bloons, under everything else: z .6) and the line of RangeOutline (z 10); red where it must not stand. */
  shade({ x, y, r, bad }) { const { pen } = this, m = pen.mode, X = pen.dx, Y = pen.dy; pen.mode = pen.dx = pen.dy = 0; pen.disc(x, y, r >= 1000 ? 50 : r, .498, bad ? 0xff0000 : 0x333333); pen.mode = m; pen.dx = X; pen.dy = Y; }
  line({ x, y, r, bad }) { const { pen } = this, m = pen.mode, X = pen.dx, Y = pen.dy; pen.mode = pen.dx = pen.dy = 0; pen.disc(x, y, (r >= 1000 ? 50 : r) + 2, .5, bad ? 0xff0000 : 0x333333, 2); pen.mode = m; pen.dx = X; pen.dy = Y; }
  /** The row the shade comes before, if the rules do not say it: the one after the last small bloon. */
  above(f, at, n) { for (let i = n - 1; i >= 0; i--) if (!f[at + i * 12] && f[at + i * 12 + 1] < 11) return i + 1; return 0; }
}
Field.KINDS = ['Red', 'Blue', 'Green', 'Yellow', 'Pink', 'Black', 'White', 'Lead', 'Zebra', 'Rainbow', 'Ceramic'];
