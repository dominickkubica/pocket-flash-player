// The field of the game: ground, bullets, bloons, towers, in the original's order, between two steps of the rules. Reads the rules' numbers where they lie and makes nothing new per picture.
'use strict';
class Field {
  constructor(game, pen, brush, art, scale) {
    this.game = game; this.brush = brush; this.pen = pen; this.art = art; this.scale = scale; this.ground = null; this.track = 0; this.towers = new Map(); this.asked = 0; this.reels = Names.BULLETS.map(() => null); this.born = new Int32Array(65536).fill(-1); this.who = new Float64Array(65536).fill(-1);
    this.byAge = Names.BULLETS.map(n => n in Art.BY_AGE);
  }
  /** The ground of track `n` (from 1), drawn once pixel by pixel; the last one stays until it is there. */
  setTrack(n) {
    if (this.track === n && (this.ground || this.asked)) return; this.track = n; const side = Math.round(640 * this.scale), k = this.scale, m = this.game.stage().frames.at(-1).find(c => c.id === Field.PLAY).m, mine = ++this.asked;
    this.ready = false; this.brush.ask({ ground: 1, id: Field.PLAY, state: { frame: n }, m: [k * m[0], 0, 0, k * m[3], 0, 0], one: k, side }, 0, r => { if (mine === this.asked && r.bitmap) { this.ground = this.pen.sheet(r.bitmap, this.ground); this.ready = true; } });
  }
  /** For another size of the screen; the old ground stays until the new one is there. */
  resize(scale) { this.scale = scale; const n = this.track; this.asked++; this.track = 0; this.setTrack(n); for (const w of this.towers.values()) w.size = 0; }
  lost() { const n = this.track; this.ground = null; this.asked = 0; this.track = 0; this.setTrack(n); }
  clear() { this.towers.clear(); this.sum = -1; }
  drawGround() { if (this.ground) this.pen.lay(this.ground, 0, 0, 640, 640); }
  layBullets(r) {
    const { reels, art, pen, born, who } = this, { f } = r, now = r.hud(Rules.STEPS); let o = r.bullets;
    for (let i = r.nBullets; i--; o += 12) {
      if (!(f[o + 9] & 1)) continue; const clip = f[o + 1], reel = reels[clip] ||= art.reel(Names.BULLETS[clip]); let n = f[o + 7];
      if (this.byAge[clip]) { const id = f[o], k = id & 65535; if (who[k] !== id) { who[k] = id; born[k] = now; } /* A new one stands still for its first step. */ n = 1 + Math.max(0, now - born[k] - 1) % (reel.length - 1); }
      const a = f[o + 6] * Math.PI / 180, z = f[o + 8] || 1, cos = Math.cos(a) * z, sin = Math.sin(a) * z, far = f[o + 9] & 4 ? Field.AHEAD[f[o + 10]] || 0 : 0, px = f[o + 4], py = f[o + 5]; pen.dx = f[o + 2] - px; pen.dy = f[o + 3] - py;
      art.film(reel[n < reel.length ? n : reel.length - 1], px + far * cos, py + far * sin, cos, sin);
    }
    pen.dx = pen.dy = 0;
  }
  layBloons(r) {
    const { pen, art } = this, { f } = r;
    // The original draws the oldest one last.
    for (let i = r.nBloons, o = r.bloons + 12 * (i - 1); i--; o -= 12) {
      const rank = f[o + 1], px = f[o + 4], py = f[o + 5], x = px, y = py, n = f[o + 7], film = (art.bloons[rank] || art.bloon(rank))[n]; if (!(x > -170 && x < 710 && y > -170 && y < 710)) continue; pen.dx = f[o + 2] - px; pen.dy = f[o + 3] - py;
      if (rank < 13) { art.film(film, x, y, 1, 0); if (rank === 12) { if (f[o + 10] > 1) art.lay(art.glue[f[o + 10]], x, y, 1, 0, 0, 1, 1); if (f[o + 9] > 1) art.lay(art.freeze[f[o + 9]], x, y, 1, 0, 0, 1, 1); } }
      else { /* As in the original: blimps show in 20 directions only. */ const a = Math.floor(f[o + 6] / Field.TURN + .5) * Field.TURN; art.film(film, x, y, Math.cos(a), Math.sin(a)); }
    }
    pen.dx = pen.dy = 0;
  }
  /** Brings the towers' clips in line with the rules; once per picture. */
  sync(r) {
    this.moved = { all: true }; for (const k in this.pen.layers) this.moved[k] = true;
    const { f, towers } = this.frame = r, now = r.hud(Rules.STEPS), all = this.towers; let o = towers;
    for (let i = r.nTowers; i--; o += 32) {
      const id = f[o], type = f[o + 1], frame = f[o + 5] + 1; let w = all.get(id);
      if (!w) { const m = new Movie(this.game, this.game.id(Names.TOOLS[type][2])); w = { movie: m, type, sent: -1, paid: -1, seen: 0, inner: null, arm: null }; m.halt(frame); w.arm = m.at('inner.arm') || m.at('arm'); w.inner = m.at('inner'); all.set(id, w); }
      const m = w.movie; w.seen = now; if (m.frame !== frame) { this.raise(m, frame, f[o + 29]); w.arm = m.at('inner.arm') || m.at('arm'); w.inner = m.at('inner'); w.sent = -1; }
      if (f[o + 18] > 0) { const at = now - f[o + 19]; if (at > w.sent) { w.sent = at; const a = w.arm || w.inner; if (a && (type !== 5 || a.frame < 3)) { a.go(f[o + 18]); a.held = f[o + 19] === 0; for (let k = f[o + 19]; k-- > 1;) a.step(); } } }
      if (type === 5 && w.inner) w.inner.turn = f[o + 13]; if (type === 8 && w.inner) { const n = f[o + 17]; if (w.inner.frame !== n) { w.inner.halt(n); const q = w.inner.at('inner'); if (q && q.frame !== frame) q.halt(frame); } }
      if (type === 12 && f[o + 20] >= 0) { const at = now - f[o + 20]; if (at > w.paid) { w.paid = at; const g = m.at('moneygain'), q = g?.go(3).at('inner.moneygain_txt'); if (q) q.text = '+' + f[o + 21]; } }
    }
    if (all.size > r.nTowers) for (const [id, w] of all) if (w.seen !== now) all.delete(id);
  }
  /** Shows the clip of an upgrade that came `age` steps ago. What is in both pictures goes on, but passes over one step; what is new stands in its first picture during that step. */
  raise(m, frame, age) { const had = new Set(Object.values(m.kids)); m.halt(frame); if (!age) { m.held = !m.quiet; return; } for (const k of Object.values(m.kids)) if (had.has(k)) k.held = !k.quiet; else for (let i = age; i-- > 1;) k.step(); }
  /** One of the 35 steps a second for the arms, propellers and the like. */
  step() { for (const w of this.towers.values()) w.movie.step(); }
  /** Everything is laid once a step and kept on the graphics card for the pictures until the next one, which only move it on. */
  layer(name, lay) { const { art, pen } = this, m = this.moved; return pen.keep(name, !m[name], () => { const had = art.missing; lay(); m[name] = art.missing !== had; return !m[name]; }); }
  drawBullets(r) { this.layer('bullets', () => this.layBullets(r)); }
  /** The original keeps its bloons in a picture of 540 x 540, so none shows beyond it. */
  drawBloons(r, wide) { const { pen } = this; if (wide) pen.clip(Math.max(0, wide[0]), Math.max(0, wide[1]), Math.min(540, wide[2]) - Math.max(0, wide[0]), Math.min(540, wide[3]) - Math.max(0, wide[1])); else pen.clip(0, 0, 540, 540); this.layer('bloons', () => this.layBloons(r)); if (wide) pen.clip(wide[0], wide[1], wide[2] - wide[0], wide[3] - wide[1]); else pen.clip(0, 0, 640, 640); }
  /** Ground that goes on beyond the field, mirrored at its edges and as bright as `beyond` (0 to 1); `window`: left, top, right and bottom of what shows, in units of the field. */
  drawBeyond([l, t, r, b], beyond) {
    const { ground: g, pen } = this, E = 540, u = E / 640; if (!g || !beyond) return; for (let j = Math.floor(t / E); j * E < b; j++) for (let i = Math.floor(l / E); i * E < r; i++) if (i || j) pen.lay(g, i * E, j * E, E, E, beyond, i & 1 ? u : 0, j & 1 ? u : 0, i & 1 ? 0 : u, j & 1 ? 0 : u);
    pen.lay(g, 0, 0, E, E, 1, 0, 0, u, u);
  }
  /** Planes turn as they fly and are laid anew for every picture; they stand last in the list or cut it into pieces. */
  drawTowers(r, t) {
    const { f } = r; let o = r.towers, i = 0, k = 0; const n = r.nTowers; while (i < n) { if (f[o + 1] === 8) { this.drawTower(r, o, t); i++; o += 32; continue; } let e = i, q = o; while (e < n && f[q + 1] !== 8) { e++; q += 32; } const from = o; if (k < 12) this.layer('towers' + k++, () => { for (let p = from; p < q; p += 32) this.drawTower(r, p, 0); }); else for (let p = from; p < q; p += 32) this.drawTower(r, p, 0); i = e; o = q; }
  }
  drawTower(r, o, t) {
    const { f } = r, { art } = this, w = this.towers.get(f[o]); if (!w) return; const x = f[o + 2], y = f[o + 3], a = f[o + 4] * Math.PI / 180;
    if (f[o + 7] & 1 && f[o + 6] > 0) this.drawCircle(f[o + 6], x, y); if (w.type === 8) this.drawAce(r, w, x, y, t); else this.pose(w, x, y, Math.cos(a), Math.sin(a), w.movie); const c = art.chevron(w.movie); if (c) { /* A shot sets them upright; new ones turn with the tower until then. */ const u = f[o + 28], cos = Math.cos(a), sin = Math.sin(a), k = u ? 1 : cos, s = u ? 0 : sin; art.lay(c.p, x + cos * c.x - sin * c.y, y + sin * c.x + cos * c.y, k, s, -s, k, 1); }
    if (w.type === 5 && f[o + 7] & 1) this.drawAim(w, x + f[o + 14], y + f[o + 15], f[o + 16]);
  }
  /** The plane flies on between two steps. */
  drawAce(r, w, x, y, t) {
    const plane = w.inner?.at('inner'), way = r.way; if (!plane || plane.hide) return this.pose(w, x, y, 1, 0, w.movie); const n = w.inner.frame, q = way[n - 1], p = way[n > 1 ? n - 2 : way.length - 1] || q; let d = q[2] - p[2]; if (d > 180) d -= 360; else if (d < -180) d += 360; const far = Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) > 60, k = far ? 1 : t, a = (p[2] + d * k) * Math.PI / 180, z = q[4] || 1;
    this.pose(w, x + r.wayAt[0] + p[0] + (q[0] - p[0]) * k, y + r.wayAt[1] + p[1] + (q[1] - p[1]) * k, Math.cos(a) * z, Math.sin(a) * z, plane);
  }
  /** Draws a tower. While a picture of its next look is still on its way, it keeps its last look. */
  pose(w, x, y, cos, sin, movie) {
    const { art, pen } = this, from = pen.n, calls = pen.calls, had = art.missing; art.draw(movie, x, y, cos, sin, -sin, cos); const all = pen.calls === calls; if (art.missing === had) { const n = (pen.n - from) * 16; if (all) { if (!w.last || w.last.length < n) w.last = new Float32Array(n + 32); w.size = n; for (let i = 0, o = from * 16, d = pen.data, l = w.last; i < n; i++) l[i] = d[o + i]; } return; }
    if (all && w.size) { pen.data.set(w.last.subarray(0, w.size), from * 16); pen.n = from + w.size / 16; }
  }
  /** What the running game can show, as groups of web/art.js: all bloons, the towers owned and their next upgrades, the tool in hand, and all they shoot. */
  needs(r) {
    let sum = r.hud(Rules.TOOL) + 1; const { f } = r; for (let i = r.nTowers, o = r.towers; i--; o += 32) sum = (sum * 31 + f[o + 1] * 8 + f[o + 5] + 1) % 1e12; if (sum === this.sum) return; this.sum = sum; const all = new Set(), tower = (t, l) => { all.add(`tower/${Names.TOOLS[t][2]}/${l + 1}`); for (const n of Names.shots(t, l)) all.add('reel/' + n); };
    for (let i = r.nTowers, o = r.towers; i--; o += 32) { const t = f[o + 1], l = f[o + 5]; tower(t, l); if (l < 4) tower(t, l + 1); } for (let i = 14; i; i--) all.add('bloon/' + i); for (const n of ['RoadSpikes', 'Glue', 'Pineapple']) all.add('reel/' + n); const tool = r.hud(Rules.TOOL); if (tool >= 0 && tool < 15) tower(tool, 0); this.art.need(all);
  }
  /** The circle of the chosen tower. */
  drawCircle(r, x, y) { this.pen.disc(x, y, r, .3984375); }
  /** Where a chosen mortar shoots, as wide as it scatters. */
  drawAim(w, x, y, half) { const id = Field.AIM, p = this.aim ??= this.art.whole(this.art.root, id, { frame: 1 }, 'aim'), z = 2 * half / Tracks.size(Tracks.box(this.game, id))[0]; if (half > 0) this.art.lay(p, x, y, z, 0, 0, z, 1); }
}
Field.PLAY = 1540; Field.CIRCLE = 39; Field.AIM = 327;
Field.TURN = Math.PI / 10;
/** By type, not by clip: how far a shot's picture stands ahead of its place once it flies (Bullet.Init). Darts of the ace and the Dartling Gun have the same clip and are not shifted. */
Field.AHEAD = { 0: 6, 9: 10, 11: 6 };
