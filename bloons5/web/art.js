// Pictures of everything on the field, drawn from the player's file at the phone's own resolution (web/painter.js) and kept in the atlas.
// The original keeps a bitmap for every frame of a clip (display.FrameFactory), with the clips inside in their first frame. So a picture is (character, frame) here too.
'use strict';
/** One picture: `n` its number for Pen, 0 while it is not there. `state`: 0 not asked for, 1 asked for, 2 there, 3 there is nothing to see. */
class Pic { constructor(id, frame, job, res) { this.id = id; this.frame = frame; this.job = job; this.res = res; this.n = 0; this.state = 0; this.used = 0; this.wait = null; } }
class Art {
  /** `scale`: pixels of the screen for a unit of the stage. Pictures are made finer than that, so that turned and moving ones stay sharp. */
  constructor(game, pen, brush, scale) { this.game = game; this.pen = pen; this.brush = brush; this.scale = scale; this.pics = new Map(); this.sums = new Map(); this.last = new Map(); this.whole = new Set(); this.missing = 0; this.now = 0; this.orders = 0; this.token = 0; this.rims = new Map(); }
  frames(id) { return this.game.part(id)?.frames?.length || 0; }
  /** Frame from 0. Outside its frames there is nothing. */
  pic(id, frame) {
    const key = id * 4096 + frame; let p = this.pics.get(key); if (p) return p; const f = this.scale * (Art.PLAIN.has(id) ? 1 : Art.FINER); p = new Pic(id, frame, { id, state: { frame: frame + 1 }, m: [f, 0, 0, f, 0, 0], one: f }, f); if (!(frame >= 0 && frame < this.frames(id))) p.state = 3; this.pics.set(key, p); return p;
  }
  /** Has it drawn. haste 1: it is missing now. */
  want(p, haste = 2) { if (p.state === 0) { p.state = 1; this.orders++; p.wait = this.brush.ask(p.job, haste, r => { this.orders--; this.came(p, r); }); } else if (p.state === 1 && haste < 2 && p.wait) this.brush.hurry(p.wait, haste); }
  came(p, r) { p.wait = null; if (p.state !== 1) return; if (!r.bitmap) { p.state = 3; this.pen.version++; return; } const k = p.res, b = r.box; p.n = this.pen.number(this.place(r.sum + ' ' + k, r.bitmap), [b[0] / k, b[1] / k, b[2] / k, b[3] / k]); p.state = 2; this.pen.version++; }
  /** Equal pictures lie in the atlas once. */
  place(sum, bitmap, group = 0) { if (group) sum += ' map'; let at = this.sums.get(sum); if (!at) { at = this.pen.store(bitmap, group); at.key = sum; this.sums.set(sum, at); } return at; }
  forget(n) { const at = this.pen.where[n]; if (at && this.pen.drop(n)) this.sums.delete(at.key); }
  drop(p) { if (p.n) this.forget(p.n); p.n = 0; if (p.state === 2) p.state = 0; }
  /** All frames of a clip, for later. */
  all(id) { if (this.whole.has(id)) return; this.whole.add(id); for (let f = 0, n = this.frames(id); f < n; f++) this.want(this.pic(id, f)); }
  /** Lays a picture. While it is missing the last one of its clip stands in for it. */
  lay(id, frame, x, y, cos, sin, alpha = 1) {
    let p = this.pic(id, frame); p.used = this.now; if (p.state === 3) return; if (p.state !== 2) { this.missing++; this.want(p, 1); if (!Art.PLAIN.has(id)) this.all(id); p = this.last.get(id); if (!p || p.state !== 2) return; p.used = this.now; } else this.last.set(id, p); this.pen.put(p.n, x, y, cos, sin, -sin, cos, alpha);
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
    const picture = (job, z, later, put) => { if (later) map.more++; else map.left++; this.brush.ask(job, later ? 2 : 0, a => { if (map !== this.now5) return; if (a.tiles) put(a.tiles.map(t => { const n = this.pen.number(this.place(t.sum + ' t', t, 1), t.box.map(v => v / z), 1); map.held.push(n); return n; })); else if (a.bitmap) { const b = a.box, n = this.pen.number(this.place(a.sum + ' ' + z, a.bitmap, 1), [b[0] / z, b[1] / z, b[2] / z, b[3] / z]); map.held.push(n); put([n]); } else put([]); came(later); }); };
    /** `kind`: how one clip is kept; several parts may use the same one. */
    const make = (p, single, then) => { const kind = { film: null, looks: null, tiles: null, local: false }; map.left++; this.brush.ask({ film: p.id, m: at(p), w, h, one: k, fine: Art.FINER, alone: single }, 0, r => {
      if (map !== this.now5) return; kind.local = !!r.local; if (r.looks) { kind.film = r.frames; kind.looks = r.looks.map(() => []); const first = new Set(); for (let i = 0; i < r.frames[0].length; i += 8) first.add(r.frames[0][i]); r.looks.forEach((l, i) => picture(l, l.res, !first.has(i), l => { kind.looks[i] = l; })); }
      else { kind.tiles = Array.from({ length: p.frames }, () => null); const [c, s] = at(p); for (let f = 0; f < p.frames; f++) { if (r.local) { picture({ id: p.id, state: { frame: f + 1 }, m: [c, s, -s, c, 0, 0], one: k, thrift: true, split: true }, k, f > 0, l => { kind.tiles[f] = l; }); continue; }
        const later = f > 0; if (later) map.more++; else map.left++; this.brush.ask({ tiles: token, id: p.id, state: { frame: f + 1 }, m: at(p), w, h, one: k }, later ? 2 : 0, r => { if (map !== this.now5) return; kind.tiles[f] = r.tiles.map(t => { const n = this.pen.number(this.place(t.sum + ' t', t, 1), t.box.map(v => v / k), 1); map.held.push(n); return n; }); came(later); }); } }
      then(kind); came();
    }); };
    const kinds = new Map(); for (const p of parts.slice(low)) { const o = { ...p, kind: null, shown: null, X: Math.round(p.x * k) / k, Y: Math.round(p.y * k) / k }, name = p.id + ' ' + p.turn.toFixed(4); map.parts.push(o); if (kinds.has(name)) kinds.get(name).push(o); else kinds.set(name, [o]); }
    for (const l of kinds.values()) make(l[0], false, kind => { l[0].kind = kind; for (const o of l.slice(1)) if (kind.local) o.kind = kind; else make(o, true, kind => { o.kind = kind; }); });
    this.mapOf = [parts, done]; came(); return map;
  }
  leave() { const m = this.now5; if (!m) return; this.now5 = null; this.pen.away(m.ground); m.held.forEach(n => this.forget(n)); }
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
  /** Gives back what was not shown for `age` seconds, once more than `most` bytes are in use. */
  tidy(most, age = 20) { if (this.pen.bytes < most) return 0; let n = 0; const old = this.now - age; for (const p of this.pics.values()) if (p.state === 2 && p.used < old) { this.drop(p); this.whole.delete(p.id); n++; } return n; }
  /** The graphics card has lost everything (Pen.build has run): all is wanted anew. */
  lost() { this.sums.clear(); this.last.clear(); this.whole.clear(); this.rims.clear(); this.rimLast = null; for (const p of this.pics.values()) { p.n = 0; if (p.state === 2) p.state = 0; } this.now5 = null; if (this.mapOf) this.map(...this.mapOf); }
  /** For another size of the screen. */
  resize(scale) { if (scale === this.scale) return; this.leave(); this.scale = scale; for (const l of [this.pics, this.rims]) { for (const p of l.values()) { this.drop(p); p.state = 4; } l.clear(); } this.last.clear(); this.whole.clear(); this.rimLast = null; if (this.mapOf) this.map(...this.mapOf); }
}
/** How much finer than the screen. */
Art.FINER = 1.25;
/** Things as large as the field, no finer than the screen (filled by Field). */
Art.PLAIN = new Set();
