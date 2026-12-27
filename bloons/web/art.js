// Pictures of everything that moves on the field, drawn once from the player's file at the phone's own resolution (web/painter.js) and kept in the atlas.
// Clips are taken apart: a part that turns, is mirrored, stretched or shown in several frames is one picture, laid by the graphics card as often as wanted. What no tower, bullet or bloon of the running game can show is given back.
'use strict';
/** One picture: `n` its number for Pen, 0 while it is not there. `state`: 0 not asked for, 1 asked for, 2 there, 3 there is nothing to see. */
class Pic { constructor(key, job, res, add) { this.key = key; this.job = job; this.res = res; this.add = add; this.n = 0; this.state = 0; this.used = 0; this.wait = null; this.sum = ''; } }
class Art {
  /** `scale`: pixels of the screen for a unit of the stage. Pictures are made finer than that, so that turned and moving ones stay sharp. */
  constructor(game, pen, brush, scale) {
    this.game = game; this.pen = pen; this.brush = brush; this.scale = scale; this.fine = scale * Art.FINER; this.pics = new Map(); this.sums = new Map(); this.trees = new Map(); this.reels = new Map(); this.groups = new Map(); this.sink = null; this.group = null; this.missing = 0; this.time = 0; this.walks = []; this.bloons = [];
    this.root = { S: 1, f: this.fine, tint: null, key: '' }; this.soft = { S: 1, f: scale, tint: null, key: 's' };
  }
  // ---- pictures ----
  /** The picture with this key; `job` says how to draw it, `res` how many pixels a unit of it has. */
  pic(key, job, res, add = 0) { let p = this.pics.get(key); if (!p) this.pics.set(key, p = new Pic(key, job, res, add)); return p; }
  /** Has it drawn. haste 1: it is missing now. */
  want(p, haste = 2) { if (p.state === 0) { p.state = 1; p.wait = this.brush.ask(p.job, haste, r => this.came(p, r)); } else if (p.state === 1 && haste < 2 && p.wait) this.brush.hurry(p.wait, haste); }
  came(p, r) {
    p.wait = null; if (p.state !== 1) return; if (!r.bitmap) { p.state = 3; return; } if (p.cut) r = { ...Art.cut(r, p.cut[0] * p.res, p.cut[1] * p.res), sum: r.sum + '/' + p.cut }; const key = r.sum + (p.add ? '+' : ''); let place = this.sums.get(key); if (!place) { place = this.pen.store(r.bitmap); place.key = key; this.sums.set(key, place); } const k = p.res; p.n = this.pen.number(place, [r.box[0] / k, r.box[1] / k, r.box[2] / k, r.box[3] / k], p.add); p.state = 2;
  }
  drop(p) { if (p.n) { const place = this.pen.where[p.n]; if (this.pen.drop(p.n)) this.sums.delete(place.key); } p.n = 0; p.state = p.state === 3 ? 3 : 0; }
  /** The picture without what is left of X or above Y (its pixels); a pixel on the edge stays in part. */
  static cut({ bitmap: b, box }, X, Y) {
    const x0 = Math.max(0, Math.floor(X - box[0])), y0 = Math.max(0, Math.floor(Y - box[1])), w = Math.max(1, b.width - x0), h = Math.max(1, b.height - y0), data = new Uint8Array(w * h * 4), part = (at, edge) => Math.max(0, Math.min(1, at + 1 - edge));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = part(box[0] + x0 + x, X) * part(box[1] + y0 + y, Y), i = ((y + y0) * b.width + x + x0) * 4, o = (y * w + x) * 4; for (let n = 0; n < 4; n++) data[o + n] = Math.round(b.data[i + n] * k); }
    return { bitmap: { width: w, height: h, data }, box: [box[0] + x0, box[1] + y0, w, h] };
  }
  /** The graphics card has lost everything: all is wanted anew. */
  lost() { this.sums.clear(); for (const p of this.pics.values()) { p.n = 0; if (p.state === 2) p.state = 0; } for (const g of this.groups.values()) for (const p of g.pics) this.want(p); }
  /** Lays a picture, or notes that it is missing. */
  lay(p, x, y, a, b, c, d, alpha) { if (this.sink) return this.sink(p, x, y, a, b, c, d, alpha); if (p.state === 2) this.pen.put(p.n, x, y, a, b, c, d, alpha); else if (p.state !== 3) { this.missing++; this.want(p, 1); } }
  /** For another size of the screen: all is drawn anew. */
  resize(scale) { this.scale = scale; this.fine = scale * Art.FINER; for (const p of this.pics.values()) { this.drop(p); p.state = 4; } this.pics.clear(); this.sums.clear(); this.trees.clear(); this.reels.clear(); this.groups.clear(); this.walks = []; this.bloons = []; this.chevrons = null; this.root = { ...this.root, f: this.fine, trees: null }; this.soft = { ...this.soft, f: scale, trees: null }; const n = this.needed; if (n) this.need(n); }
  // ---- clips taken apart ----
  /** Sizes go in steps, so that a part shown in nearly the same size shares its picture; never smaller than needed. */
  static step(z) { return Math.abs(z - 1) < .004 ? 1 : 1.15 ** Math.ceil(Math.log(z) / Math.log(1.15) - .03); }
  static size(m) { return Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])); }
  /** A clip as one picture. `node`: how large and in which colours it is shown. */
  whole(node, id, state, key, add = 0, dx = 0, dy = 0) { const q = Art.step(node.S), f = node.f * q; return this.pic(`${id}:${key} ${q.toFixed(3)}${node.key}${add ? '+' : ''}`, { id, state: Art.plain(state), m: [f, 0, 0, f, -dx * f, -dy * f], tint: node.tint, one: f / node.S }, f, add); }
  /** Only what Stage reads. */
  static plain(s) { if (!s) return s; const o = {}; for (const k of Art.READ) if (s[k] !== undefined && s[k] !== null) o[k] = s[k]; if (s.kids) { o.kids = {}; for (const d in s.kids) o.kids[d] = Art.plain(s.kids[d]); } return o; }
  /** The parts of a clip in its present frame: {p: picture} or {d: depth of the moving child}, with x, y, matrix, alpha. */
  tree(movie, node) {
    const quick = node.trees ||= new Map(), at = movie.id * 4096 + movie.frame; let t = quick.get(at); if (t) return t; const key = `${movie.id}/${movie.frame}/${node.S.toFixed(3)}/${node.key}`; t = this.trees.get(key); if (t) { quick.set(at, t); return t; } t = []; const { game } = this, list = game.part(movie.id).frames[movie.frame - 1] || []; let still = [], past = 0;
    const alone = depths => { const names = new Set(depths), kids = {}; for (const c of list) if (!names.has(c.depth)) kids[c.depth] = { hide: true }; else if (movie.kids[c.depth]) kids[c.depth] = movie.kids[c.depth]; return { frame: movie.frame, kids }; };
    const one = (depths, k) => t.push({ p: this.whole(node, movie.id, alone(depths), k), x: 0, y: 0, a: 1, b: 0, c: 0, e: 1, alpha: 1 }), end = () => { if (still.length) one(still, `${movie.frame}/${still}`); still = []; };
    for (const c of list) {
      if (Art.UNSEEN.has(c.name) || c.depth <= past) continue; const kid = movie.kids[c.depth], x = c.m[4] / 20, y = c.m[5] / 20;
      // A mask and all that it cuts stay together.
      if (c.clip) { end(); past = c.clip; const inner = list.filter(o => o.depth >= c.depth && o.depth <= past); if (inner.some(o => movie.kids[o.depth] && Art.moves(game, o.id))) t.push({ all: inner.map(o => o.depth), k: `${movie.frame}/m${c.depth}`, alone, x: 0, y: 0, a: 1, b: 0, c: 0, e: 1, alpha: 1 }); else one(inner.map(o => o.depth), `${movie.frame}/m${c.depth}`); continue; }
      const light = c.effects?.length || c.blend > 1, dyed = c.colours && (c.colours.m.some((v, i) => i < 3 && v !== 1) || c.colours.a.some(v => v)), touched = c.name && Object.values(movie.acts || {}).some(l => l.some(a => a[2] === c.name)), moves = kid && (Art.moves(game, c.id) || touched);
      const l = [c.m[0], c.m[1], c.m[2], c.m[3]], z = Art.size(l), thin = Math.min(Math.hypot(l[0], l[1]), Math.hypot(l[2], l[3])), fits = z > 0 && thin / z > .6, tint = dyed ? Art.mix(node.tint, c.colours) : node.tint, alpha = !dyed && c.colours ? c.colours.m[3] : 1;
      if (moves) { end(); const text = game.tag(c.id).c === 37; t.push({ d: c.depth, whole: text || light, k: `${movie.frame}!${c.depth}:`, x, y, a: l[0], b: l[1], c: l[2], e: l[3], alpha, node: { S: node.S * z, f: node.f, tint, key: (node.key[0] === 's' ? 's' : '') + (tint ? JSON.stringify(tint) : '') } }); continue; }
      if (movie.frames === 1) { still.push(c.depth); continue; }
      // Light that is the same all around may be turned as well.
      const even = !(c.blend > 1) && (c.effects || []).every(e => !e.distance && (e.kind === 6 || e.bx === e.by)), turned = Math.abs(l[0] - l[3]) < .02 * z && Math.abs(l[1] + l[2]) < .02 * z;
      if (light) { const k = `p${c.id} ${even && turned ? z.toFixed(3) : l.map(v => v.toFixed(3))} ${c.colours ? JSON.stringify(c.colours) : ''} ${JSON.stringify([c.effects, c.blend])}`, s = alone([c.depth]), loose = even && turned; if (loose) s.kids[c.depth] = { ...Art.plain(kid || {}), sx: z, sy: z }; const p = this.whole(node, movie.id, s, k, 0, x, y); t.push({ p, x, y, a: loose ? l[0] / z : 1, b: loose ? l[1] / z : 0, c: loose ? l[2] / z : 0, e: loose ? l[3] / z : 1, alpha: 1 }); continue; }
      const as = { S: node.S * (fits ? z : 1), f: node.f, tint, key: node.key[0] === 's' ? 's' : '' }, q = Art.step(as.S), f = as.f * q, L = fits ? [1, 0, 0, 1] : l, k = `p${c.id} ${c.ratio ?? ''} ${kid?.frame > 1 ? kid.look() : ''} ${fits ? '' : l.map(v => v.toFixed(3))} ${q.toFixed(3)}${as.key}${tint ? JSON.stringify(tint) : ''}`;
      t.push({ p: this.pic(k, { id: c.id, state: game.part(c.id)?.morph ? { ratio: c.ratio || 0 } : Art.plain(kid) || {}, m: [L[0] * f, L[1] * f, L[2] * f, L[3] * f, 0, 0], tint, one: f / as.S }, f), x, y, a: fits ? l[0] : 1, b: fits ? l[1] : 0, c: fits ? l[2] : 0, e: fits ? l[3] : 1, alpha });
    }
    end(); this.trees.set(key, t); quick.set(at, t); return t;
  }
  static mix(p, q) { return p ? { m: p.m.map((v, i) => v * q.m[i]), a: p.a.map((v, i) => v + p.m[i] * q.a[i]) } : { m: [...q.m], a: [...q.a] }; }
  static moves(game, id) { const all = game.moving ||= new Map(); if (all.has(id)) return all.get(id); const p = game.part(id), r = game.tag(id)?.c === 37 || !!p?.frames && !p.button && (p.frames.length > 1 || p.frames[0].some(c => Art.moves(game, c.id))); all.set(id, r); return r; }
  /** Draws a clip at x, y with the matrix [a, b, c, e]. */
  draw(movie, x, y, a, b, c, e, alpha = 1, node = this.root) {
    if (movie.hide) return; if (movie.treeOf !== node || movie.treeAt !== movie.frame) { movie.tree = this.tree(movie, node); movie.treeOf = node; movie.treeAt = movie.frame; } const t = movie.tree;
    for (let i = 0; i < t.length; i++) {
      const p = t[i]; if (p.p) { this.lay(p.p, x + a * p.x + c * p.y, y + b * p.x + e * p.y, a * p.a + c * p.b, b * p.a + e * p.b, a * p.c + c * p.e, b * p.c + e * p.e, alpha * p.alpha); continue; }
      if (p.all) { const s = p.alone(p.all); this.lay(this.whole(node, movie.id, s, p.k + p.all.map(d => movie.kids[d]?.look() ?? '')), x, y, a, b, c, e, alpha); continue; }
      const kid = movie.kids[p.d]; if (!kid || kid.hide) continue;
      if (p.whole) { const look = kid.look(); if (kid.oneAt !== look || kid.oneOf !== node) { const kids = { [p.d]: kid }; for (const o of this.game.part(movie.id).frames[movie.frame - 1]) if (o.depth !== p.d) kids[o.depth] = { hide: true }; kid.one = this.whole(node, movie.id, { frame: movie.frame, kids }, p.k + look); kid.oneAt = look; kid.oneOf = node; } this.lay(kid.one, x, y, a, b, c, e, alpha); continue; }
      const X = kid.x !== undefined ? kid.x : p.x, Y = kid.y !== undefined ? kid.y : p.y; let A = p.a, B = p.b, C = p.c, E = p.e; if (kid.sx !== undefined) { A = kid.sx; B = 0; } if (kid.sy !== undefined) { E = kid.sy; C = 0; }
      if (kid.turn) { const w = kid.turn * Math.PI / 180, z = Math.cos(w), n = Math.sin(w), A0 = A, B0 = B; A = A0 * z + C * n; B = B0 * z + E * n; C = C * z - A0 * n; E = E * z - B0 * n; }
      this.draw(kid, x + a * X + c * Y, y + b * X + e * Y, a * A + c * B, b * A + e * B, a * C + c * E, b * C + e * E, alpha * p.alpha, p.node);
    }
  }
  /** The stripes of rank of a tower {p: picture, x, y: where}; null: none. */
  chevron(movie) { const all = this.chevrons ||= new Map(), k = movie.id * 1000 + movie.frame; let p = all.get(k); if (p === undefined) { const c = this.game.part(movie.id).frames[movie.frame - 1].find(c => c.name === 'rankchevron_mc'); all.set(k, p = c ? { p: this.whole(this.root, c.id, { frame: 1 }, 'c'), x: c.m[4] / 20, y: c.m[5] / 20 } : null); } return p; }
  // ---- films: bullets and bloons, whose frames are lists of parts ----
  /** Records what `f` draws: {p: pictures, m: seven numbers each}. */
  record(f) { const p = [], m = [], had = this.sink; this.sink = (q, ...l) => { p.push(q); m.push(...l); }; try { f(); } finally { this.sink = had; } return { p, m: Float32Array.from(m) }; }
  /** Bullets by frame; clips inside run from the frame in which they came. */
  reel(name) { let o = this.reels.get(name); if (!o) for (const l of this.reeling(name)) o = l; return o; }
  /** The same a frame at a time, so that it can be spread over several pictures; it counts once it is whole. */
  *reeling(name) {
    let o; const id = this.game.id(name); if (id === undefined) throw Error('no clip ' + name); const n = this.game.part(id).frames.length, m = new Movie(this.game, id), length = Math.max(n, Art.BY_AGE[name] || 1), node = Art.SOFT.has(name) ? this.soft : this.root; o = [{ p: [], m: new Float32Array(0) }];
    for (let f = 1; f <= length; f++) { if (f > 1) { m.playing = true; m.advance(); m.playing = false; for (const d in m.kids) m.kids[d].settle(); for (const [what, , child] of m.acts?.[f] || []) if (!child && (what === 'show' || what === 'hide')) m.hide = what === 'hide'; } o.push(this.record(() => { if (Art.ONE.has(name)) { if (!m.hide) this.lay(this.whole(node, id, m, 'r' + m.look()), 0, 0, 1, 0, 0, 1, 1); } else this.draw(m, 0, 0, 1, 0, 0, 1, 1, node); })); if (f < length) yield o; }
    if (!this.reels.has(name)) this.reels.set(name, o); yield o;
  }
  /** One frame of a film at x, y, turned. */
  film(o, x, y, cos, sin) { const { p, m } = o; for (let i = 0, k = 0; i < p.length; i++, k += 7) { const X = m[k], Y = m[k + 1], a = m[k + 2], b = m[k + 3], c = m[k + 4], e = m[k + 5]; this.lay(p[i], x + cos * X - sin * Y, y + sin * X + cos * Y, cos * a - sin * b, sin * a + cos * b, cos * c - sin * e, sin * c + cos * e, m[k + 6]); } }
  /** The frames of a rank, with the clips inside in their first frame as the original keeps them; glue and ice of rank 12 are apart. */
  bloon(rank) {
    const { game } = this, id = game.id('Bloon_' + rank), n = game.part(id).frames.length, row = [{ p: [], m: new Float32Array(0) }], over = rank > 11 ? { glue: { hide: true }, freeze: { hide: true } } : undefined;
    for (let f = 1; f <= n; f++) row.push(this.record(() => { if (rank < 13) return this.lay(this.whole(this.root, id, { frame: f, kids: over }, f), 0, 0, 1, 0, 0, 1, 1); const m = new Movie(game, id); m.halt(f); for (const n in over) { const k = m.at(n); if (k) k.hide = true; } this.draw(m, 0, 0, 1, 0, 0, 1); })); this.bloons[rank] = row;
    if (rank === 12) { const reel = name => { const id = game.id(name); return game.part(id).frames.map((_, i) => this.whole(this.root, id, { frame: i + 1 }, i + 1)); }; this.glue = [null, ...reel('bloonstd4_fla.glue12_705')]; /* The original makes its picture as large as the clip where it lies in Bloon_12, but draws the clip at its own zero into it: so it stands without that shift, and what is left and above is cut off. */ const at = game.part(id).frames[0].find(c => c.name === 'glue'); this.glue.forEach((p, f) => { if (p) { const b = Tracks.pixels(Tracks.box(game, at.id, undefined, { frame: f })); p.cut = [b[0] + at.m[4] / 20, b[2] + at.m[5] / 20]; } }); this.freeze = [null, ...reel('bloonstd4_fla.freeze12_704')]; } return row;
  }
  // ---- groups: what belongs together and is made and given back together ----
  /** 'tower/clip/frame', 'reel/clip', 'bloon/rank'. Walks through all its frames a little at a time and orders the pictures. */
  *walk(g) {
    const [kind, name, frame] = g.name.split('/'), take = p => { if (p) { g.pics.add(p); this.want(p); } }; if (kind === 'reel') { if (!this.reels.has(name)) for (const _ of this.reeling(name)) yield; for (const f of this.reel(name)) f.p.forEach(take); return; }
    if (kind === 'bloon') { for (const f of this.bloon(+name)) f.p.forEach(take); if (name === '12') { this.glue.slice(2).forEach(take); this.freeze.slice(2).forEach(take); } return; }
    const m = new Movie(this.game, this.game.id(name)); m.halt(+frame); m.settle(); const ace = name === 'MonkeyAce'; const arm = m.at('inner.arm') || m.at('arm'); take(this.chevron(m)?.p);
    for (let i = 0; i < 110; i++) { const had = this.sink; this.sink = take; try { const plane = ace && m.at('inner.inner'); if (plane && plane.frame !== +frame) plane.halt(+frame); this.draw(plane || m, 0, 0, 1, 0, 0, 1); } finally { this.sink = had; } if (arm && !arm.playing && i < 60) arm.go(3); m.step(); yield; }
    // An arm may be sent back at any moment, so its parts can meet in any mixture: every frame of each of them.
    if (arm) yield* this.each(arm.id, this.nodeOf(m, arm) || this.root, take, new Set());
  }
  *each(id, node, take, seen) {
    const k = `${id} ${node.S.toFixed(3)} ${node.key}`; if (seen.has(k)) return; seen.add(k); const m = new Movie(this.game, id); m.settle(); const n = m.playing || !seen.size || seen.size === 1 ? m.frames : 1; for (let f = 1; f <= n; f++) { m.halt(f); for (const p of this.tree(m, node)) if (p.p) take(p.p); else if (p.d && !p.whole && m.kids[p.d]) yield* this.each(m.kids[p.d].id, p.node, take, seen); yield; }
  }
  /** In which size and colours a clip inside `m` is shown. */
  nodeOf(m, want, node = this.root) { for (const p of this.tree(m, node)) { const kid = p.d && !p.whole && m.kids[p.d]; if (!kid) continue; if (kid === want) return p.node; const r = this.nodeOf(kid, want, p.node); if (r) return r; } return null; }
  /** What the running game can show. New groups are made; those no longer in the list are given back by `tidy`. */
  need(names) { this.needed = names; for (const n of names) if (!this.groups.has(n)) { const g = { name: n, pics: new Set(), done: false }; this.groups.set(n, g); this.walks.push([g, this.walk(g)]); } }
  /** Goes on with the walks for about `ms`. */
  work(ms) { const end = performance.now() + ms; while (this.walks.length) { const [g, w] = this.walks[0]; if (w.next().done) { g.done = true; this.walks.shift(); } if (performance.now() >= end) return; } }
  /** Whether all that is needed lies ready. */
  get ready() { if (this.walks.length) return false; for (const n of this.needed || []) { for (const p of this.groups.get(n).pics) if (p.state < 2) return false; } return true; }
  /** Gives back what is not needed, except pictures that were ordered by themselves and drawn lately. */
  tidy() { const keep = new Set(), { needed } = this; if (!needed) return; for (const [n, g] of this.groups) if (needed.has(n) || !g.done) for (const p of g.pics) keep.add(p); else this.groups.delete(n); let n = 0; for (const p of this.pics.values()) if (!keep.has(p) && p.state === 2) { this.drop(p); n++; } return n; }
}
Art.READ = ['frame', 'text', 'colour', 'x', 'y', 'sx', 'sy', 'turn', 'alpha', 'hide', 'ratio', 'over'];
Art.FINER = 1.5;
/** Parts whose light adds up among themselves, but not with the ground: the game keeps each shot as a bitmap. So each is one picture. */
Art.ONE = new Set(['SunBeam', 'LaserCannon']);
/** Fire, smoke and light: no finer than the screen. */
Art.SOFT = new Set(['Tempest', 'Tornado', 'Pineapple', 'MortarHit', 'Bomb', 'Missile', 'MoabMissile', 'Fireball', 'FireRing', 'IceBomb', 'DartExplode', 'SunBeam', 'GlueSplatter']);
Art.BY_AGE = { Tempest: 56, SpikeyBall: 25, SpikeyBalls: 25 };
/** Parts that only scripts look at, or that are drawn apart. */
Art.UNSEEN = new Set(['hitbit', 'radiusmc', 'mortaraim', 'rankchevron_mc']);
