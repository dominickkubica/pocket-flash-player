// Pictures of everything on the field, drawn from the player's file at the phone's own resolution (web/painter.js) and kept in the atlas.
// The original keeps a bitmap for every frame of a clip (display.FrameFactory), with the clips inside in their first frame. So a picture is (character, frame) here too.
'use strict';
/** One picture: `n` its number for Pen, 0 while it is not there. `state`: 0 not asked for, 1 asked for, 2 there, 3 there is nothing to see. */
class Pic { constructor(id, frame, job, res) { this.id = id; this.frame = frame; this.job = job; this.res = res; this.n = 0; /* the numbers of its other parts, when it is mostly air */ this.more = null; this.state = 0; this.used = 0; this.wait = null; this.stays = false; } }
class Art {
  /** `scale`: pixels of the screen for a unit of the stage. Pictures are made finer than that, so that turned and moving ones stay sharp. */
  constructor(game, pen, brush, scale) { this.game = game; this.pen = pen; this.brush = brush; this.scale = scale; this.pics = new Map(); this.sums = new Map(); this.last = []; this.whole = new Set(); this.begun = new Set(); this.missing = 0; this.now = 0; this.orders = 0; this.token = 0; this.rims = new Map(); this.films = new Map(); this.rows = []; this.stay = new Set(); this.going = []; /* Textures of its own, for what moves and for the ground: all of them are free once it goes. */ this.own = Art.next += 2; }
  frames(id) { return this.game.part(id)?.frames?.length || 0; }
  /** Frame from 0. Outside its frames there is nothing. */
  pic(id, frame) {
    const row = this.rows[id] ||= []; let p = row[frame]; if (p) return p; const key = id * 4096 + frame, f = this.scale * (Art.PLAIN.has(id) ? 1 : Art.FINER); p = new Pic(id, frame, { id, state: { frame: frame + 1 }, m: [f, 0, 0, f, 0, 0], one: f, reach: [Maps.W, Maps.H], sparse: !Art.PLAIN.has(id), ...Art.PLAIN.has(id) ? { split: true, ...Art.LOOSE.has(id) ? null : { see: [Math.ceil(Maps.W * f), Math.ceil(Maps.H * f)] } } : null }, f); p.stays = this.stay.has(id); if (!(frame >= 0 && frame < this.frames(id))) p.state = 3; row[frame] = p; this.pics.set(key, p); return p;
  }
  /** Has it drawn. haste 1: it is missing now. */
  want(p, haste = 2) { if (p.state === 0) { p.state = 1; this.orders++; p.wait = this.brush.ask(p.job, haste, r => { this.orders--; this.came(p, r); }); } else if (p.state === 1 && haste < 2 && p.wait) this.brush.hurry(p.wait, haste); }
  came(p, r) { p.wait = null; if (p.state !== 1) return; if (r.tiles) { const k = p.res, l = r.tiles.map(t => this.pen.number(this.place(t.sum + ' ' + k, t, 0, p.film), t.box.map(v => v / k), t.within ? 1 : 0)); p.n = l[0] || 0; p.more = l.slice(1); p.state = 2; this.pen.version++; this.sized(p, r.tiles.reduce((s, t) => s + t.box[2] * t.box[3], 0)); return; } if (!r.bitmap) { this.sized(p, 0); p.state = 3; this.pen.version++; return; } const k = p.res, b = r.box; p.n = this.pen.number(this.place(r.sum + ' ' + k, r.bitmap, 0, p.film), [b[0] / k, b[1] / k, b[2] / k, b[3] / k]); p.state = 2; this.pen.version++; this.sized(p, b[2] * b[3]); }
  sized(p, n) { p.size = n * 4; const f = p.then; if (f) { p.then = null; f(); } }
  /** Equal pictures lie in the atlas once. */
  place(sum, bitmap, group = 0, film = null) { if (film) { sum += ' f' + film.group; group = film.group; } else { if (group) sum += ' map'; group += this.own; } let at = this.sums.get(sum); if (!at) { at = this.pen.store(bitmap, group); at.key = sum; this.sums.set(sum, at); } return at; }
  forget(n) { const at = this.pen.where[n]; if (at && this.pen.drop(n)) this.sums.delete(at.key); }
  drop(p) { if (p.n) this.forget(p.n); if (p.more) { for (const n of p.more) this.forget(n); p.more = null; } p.n = 0; if (p.state === 2) p.state = 0; }
  /** All frames of a clip, for later. */
  all(id) { if (Art.PLAIN.has(id)) { const f = this.film(id); if (f) f.used = this.now; if (f !== null) return; } if (this.whole.has(id)) return; this.whole.add(id); for (let f = 0, n = this.frames(id); f < n; f++) { const p = this.pic(id, f); p.used = this.now; this.want(p); } }
  /** What may be needed soon: all of a small clip. Of a large one (a blast over half the field) the first frames, the others when it begins. Its middle frame tells the size. */
  soon(id) {
    if (Art.PLAIN.has(id) && this.film(id) !== null) return this.all(id); if (this.whole.has(id) || this.begun.has(id)) return; this.begun.add(id); const n = this.frames(id), mid = this.pic(id, n >> 1); if (n < 4) return this.all(id); for (let f = 0; f < 3; f++) { const p = this.pic(id, f); p.lead = true; p.used = this.now; this.want(p); }
    const see = () => { if (mid.size * n <= Art.SMALL) this.all(id); }; if (mid.state >= 2) see(); else { mid.used = this.now; mid.then = see; this.want(mid); }
  }
  /** The same, and they are never given back: what any round may bring at any moment. */
  keep(id) { this.stay.add(id); this.all(id); for (const p of this.rows[id] || []) if (p) p.stays = true; }
  /** Lays a picture. While it is missing the last one of its clip stands in for it. */
  lay(id, frame, x, y, cos, sin, alpha = 1) {
    if (Art.PLAIN.has(id)) { const f = this.film(id); if (f) return this.layFilm(f, frame, x, y, cos, sin, alpha); if (f === undefined) { this.missing++; return; } }
    let p = this.pic(id, frame); p.used = this.now; if (p.state === 3) return; if (p.state !== 2) { this.missing++; this.want(p, 1); if (!Art.PLAIN.has(id)) this.all(id); p = this.last[id]; if (!p || p.state !== 2) return; p.used = this.now; } else { this.last[id] = p; if (p.lead) { p.lead = false; this.all(id); } } this.pen.put(p.n, x, y, cos, sin, -sin, cos, alpha); if (p.more) for (let i = 0; i < p.more.length; i++) this.pen.put(p.more[i], x, y, cos, sin, -sin, cos, alpha);
  }
  /**
   * A large effect (Art.PLAIN) as a film: its pieces drawn once, and for every frame where each of them lies. A tenth of the work and memory of whole frames.
   * undefined: not known yet; null: it cannot be done so, and its frames are drawn whole.
   */
  film(id) {
    if (this.films.has(id)) return this.films.get(id); this.films.set(id, undefined); this.orders++; const token = this.films, w = Math.ceil(Maps.W * this.scale), h = Math.ceil(Maps.H * this.scale), loose = Art.LOOSE.has(id);
    this.brush.ask({ film: id, m: [this.scale, 0, 0, this.scale, 0, 0], w, h, one: this.scale, fine: 1, alone: !loose, loose, reach: [Maps.W, Maps.H] }, 1, r => { this.orders--; if (token !== this.films) return; if (!r.looks) { token.set(id, null); this.all(id); return; } const f = { frames: r.frames, last: null, used: this.now, /* Textures of its own, so that all of it goes at once. */ group: Art.next += 2, looks: null }; f.looks = r.looks.map((l, i) => { const p = new Pic(id, 0, l, l.res); p.mix = l.mix; p.film = f; p.stays = true; this.pics.set('film ' + id + ' ' + i, p); return p; }); token.set(id, f); for (const p of f.looks) this.want(p); });
    return undefined;
  }
  /** `ids`: what the towers on the field may start at any moment. Other films go when nobody has asked for them for a minute. */
  hold(ids) {
    for (const [id, f] of this.films) { if (!f) continue; if (ids.has(id)) f.used = this.now; if (f.used > this.now - 60) continue; this.films.delete(id); this.pen.ends(f.group); f.looks.forEach((p, i) => { this.drop(p); p.state = 4; this.pics.delete('film ' + id + ' ' + i); }); }
  }
  layFilm(f, frame, x, y, cos, sin, alpha) {
    const { pen } = this; let l = f.frames[frame], whole = true; if (!l) return; f.used = this.now; for (let i = 0; i < l.length; i += 8) { const p = f.looks[l[i]]; if (p.state < 2) { whole = false; this.want(p, 1); } } if (whole) f.last = l; else { this.missing++; l = f.last; if (!l) return; }
    for (let i = 0; i < l.length; i += 8) { const p = f.looks[l[i]]; if (p.state !== 2) continue; const X = l[i + 1], Y = l[i + 2], a = l[i + 3], b = l[i + 4], c = l[i + 5], d = l[i + 6]; if (p.mix) pen.under();
      for (let j = -1, n = p.more?.length || 0; j < n; j++) pen.put(j < 0 ? p.n : p.more[j], x + cos * X - sin * Y, y + sin * X + cos * Y, cos * a - sin * b, sin * a + cos * b, cos * c - sin * d, sin * c + cos * d, alpha * l[i + 7]); if (p.mix) pen.over(); }
  }
  // ---- the map ----
  /**
   * Parts of a map lie still, so each frame is made at exactly the pixels of the screen and cut into tiles. Tiles that are equal in several frames are kept once.
   * `done` runs when the first frame of everything is there; the others follow. `parts` as web/maps.js gives them. What stands still at the very bottom becomes one ground.
   */
  map(parts, done) {
    this.leave(); const k = this.scale, w = Math.round(Maps.W * k), h = Math.round(Maps.H * k), token = ++this.token, map = this.now5 = { parts: [], ground: null, held: [], left: 0, w, h, more: 0 }; let low = 0; while (low < parts.length && parts[low].frames === 1 && parts[low].z < -900) low++;
    const at = p => { const c = Math.cos(p.turn) * k, s = Math.sin(p.turn) * k; return [c, s, -s, c, p.x * k, p.y * k]; }, came = later => { if (later) { map.more--; this.pen.version++; } else if (!--map.left) { this.pen.version++; done?.(); } };
    map.low = low; map.left++; if (low) { map.left++; this.brush.ask({ base: parts.slice(0, low).map(p => ({ id: p.id, m: at(p) })), w, h, one: k }, 0, r => { if (map !== this.now5) return; map.ground = this.pen.sheet(r.bitmap); came(); }); }
    const picture = (job, z, later, put) => { if (later) map.more++; else map.left++; this.brush.ask(job, later ? 3 : 0, a => { if (map !== this.now5) return; if (a.tiles) put(a.tiles.map(t => { const n = this.pen.number(this.place(t.sum + ' t', t, 1), t.box.map(v => v / z), 1); map.held.push(n); return n; })); else if (a.bitmap) { const b = a.box, n = this.pen.number(this.place(a.sum + ' ' + z, a.bitmap, 1), [b[0] / z, b[1] / z, b[2] / z, b[3] / z]); map.held.push(n); put([n]); } else put([]); came(later); }); };
    /** `kind`: how one clip is kept; several parts may use the same one. */
    const make = (p, single, then) => { const kind = { film: null, looks: null, tiles: null, local: false }; map.left++; this.brush.ask({ film: p.id, m: at(p), w, h, one: k, fine: Art.FINER, alone: single }, 0, r => {
      if (map !== this.now5) return; kind.local = !!r.local; if (r.looks) { kind.film = r.frames; kind.looks = r.looks.map(() => []); const first = new Set(); for (let i = 0; i < r.frames[0].length; i += 8) first.add(r.frames[0][i]); r.looks.forEach((l, i) => picture(l, l.res, !first.has(i), l => { kind.looks[i] = l; })); }
      else { kind.tiles = Array.from({ length: p.frames }, () => null); const [c, s] = at(p); for (let f = 0; f < p.frames; f++) { if (r.local) { picture({ id: p.id, state: { frame: f + 1 }, m: [c, s, -s, c, 0, 0], one: k, thrift: true, split: true }, k, f > 0, l => { kind.tiles[f] = l; }); continue; }
        const later = f > 0; if (later) map.more++; else map.left++; this.brush.ask({ tiles: token, id: p.id, state: { frame: f + 1 }, m: at(p), w, h, one: k }, later ? 3 : 0, r => { if (map !== this.now5) return; kind.tiles[f] = r.tiles.map(t => { const n = this.pen.number(this.place(t.sum + ' t', t, 1), t.box.map(v => v / k), 1); map.held.push(n); return n; }); came(later); }); } }
      then(kind); came();
    }); };
    const kinds = new Map(); for (const p of parts.slice(low)) { const o = { ...p, kind: null, shown: null, X: Math.round(p.x * k) / k, Y: Math.round(p.y * k) / k }, name = p.id + ' ' + p.turn.toFixed(4); map.parts.push(o); if (kinds.has(name)) kinds.get(name).push(o); else kinds.set(name, [o]); }
    for (const l of kinds.values()) make(l[0], false, kind => { l[0].kind = kind; for (const o of l.slice(1)) if (kind.local) o.kind = kind; else make(o, true, kind => { o.kind = kind; }); });
    this.mapOf = [parts, done]; came(); return map;
  }
  leave() { const m = this.now5; if (!m) return; this.now5 = null; this.pen.away(m.ground); m.held.forEach(n => this.forget(n)); }
  /** The clips the map is made of. */
  still() { const m = this.now5; if (!m) return Art.NONE; if (!m.ids) { m.ids = new Uint8Array(65536); for (const p of this.mapOf[0]) m.ids[p.id] = 1; } return m.ids; }
  /** A part of the map in one of its frames; false: not one of them. */
  layMap(id, frame, x, y, turn = 0) { const m = this.now5; if (!m) return false; for (const p of m.parts) if (p.id === id && Math.abs(p.x - x) < .01 && Math.abs(p.y - y) < .01 && Math.abs(p.turn - turn) < .001) { const q = p.kind; if (!q) return true; const X = q.local ? p.X : 0, Y = q.local ? p.Y : 0; if (q.film) { const l = q.film[frame] || q.film[0]; for (let i = 0; i < l.length; i += 8) for (const n of q.looks[l[i]]) this.pen.put(n, X + l[i + 1], Y + l[i + 2], l[i + 3], l[i + 4], l[i + 5], l[i + 6], l[i + 7]); return true; }
    /* Until all its frames are there it stands in the last one that is. */ const l = q.tiles[frame] || p.shown || q.tiles[0]; if (l) { p.shown = l; for (let i = 0; i < l.length; i++) this.pen.put(l[i], X, Y); } return true; } return false; }
  // ---- the chosen tower ----
  /** The outline around a tower and all that is mounted on it: `list` [id, frame, turn against the tower] each, one after the other. */
  rim(list, x, y, turn) {
    const key = list.join(); let p = this.rims.get(key); if (!p) { const f = this.scale * Art.FINER, parts = []; for (let i = 0; i < list.length; i += 3) parts.push({ id: list[i], frame: list[i + 1] + 1, turn: list[i + 2] }); p = new Pic(0, 0, { rim: parts, like: this.game.id('assets.effects.SelectedEffect'), m: [f, 0, 0, f, 0, 0], one: f }, f); this.rims.set(key, p); if (this.rims.size > 40) { const [old, q] = this.rims.entries().next().value; this.drop(q); q.state = 4; this.rims.delete(old); } }
    if (p.state !== 2) { this.want(p, 1); if (p.state !== 3) this.missing++; p = this.rimLast; if (!p || p.state !== 2) return; } this.rimLast = p; this.pen.put(p.n, x, y, Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn));
  }
  // ---- memory ----
  get ready() { return !this.orders && !this.now5?.left && !this.now5?.more; }
  /** Once pictures take more than `most` bytes, those not shown for `age` seconds are to go, the longest unseen first; `few` does it, a little per picture. */
  tidy(most, age = 20) {
    let films = 0; for (const f of this.films.values()) if (f) for (const p of f.looks) films += p.size || 0; let over = this.pen.pixels * 4 - films - most; this.going.length = 0; if (over <= 0) return 0; const old = this.now - age, l = []; for (const p of this.pics.values()) if (p.state === 2 && !p.stays && p.used < old) l.push(p); l.sort((a, b) => a.used - b.used);
    for (const p of l) { if (over <= 0) break; this.going.push(p); for (const n of [p.n, ...p.more || []]) { const r = this.pen.where[n]; if (r) over -= r.w * r.h * 4 / r.refs; } } this.going.reverse(); return this.going.length;
  }
  few(ms = .5) { const { going } = this; if (!going.length) return; const end = performance.now() + ms, old = this.now - 5; do { const p = going.pop(); if (p.state === 2 && p.used < old) { this.drop(p); this.whole.delete(p.id); this.begun.delete(p.id); } } while (going.length && performance.now() < end); }
  /** The graphics card has lost everything (Pen.build has run): all is wanted anew. */
  lost() { this.sums.clear(); this.last = []; this.whole.clear(); this.begun.clear(); this.rims.clear(); this.rimLast = null; this.going.length = 0; for (const p of this.pics.values()) { p.n = 0; p.more = null; if (p.state === 2) p.state = 0; } this.now5 = null; if (this.mapOf) this.map(...this.mapOf); }
  /** For another size of the screen. */
  resize(scale) { if (scale === this.scale) return; for (const f of this.films.values()) if (f) this.pen.ends(f.group); this.pen.ends(this.own); this.pen.ends(this.own + 1); this.leave(); this.films = new Map(); this.scale = scale; for (const l of [this.pics, this.rims]) { for (const p of l.values()) { this.drop(p); p.state = 4; } l.clear(); } this.rows = []; this.going.length = 0; this.last = []; this.whole = new Set(); this.begun = new Set(); this.begun.clear(); this.rimLast = null; if (this.mapOf) this.map(...this.mapOf); }
}
Art.next = 0; /** Bytes a clip may take to be drawn whole before it is seen. */
Art.SMALL = 1.2e7;
Art.NONE = new Uint8Array(65536);
/** How much finer than the screen. */
Art.FINER = 1.25;
/** Things as large as the field, no finer than the screen (filled by Field). */
Art.PLAIN = new Set();
/** Those of them that lie at a tower and not over the whole field. */
Art.LOOSE = new Set();
