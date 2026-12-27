// Everything around the field, as the original lays it out: each part of the stage is one clip with a texture of its own at exactly the pixels of the screen, drawn again (by web/painter.js) only when it looks different.
'use strict';
class Screen {
  constructor(game, stage, pen, brush, scale) {
    this.game = game; this.stage = stage; this.pen = pen; this.brush = brush; this.scale = scale; this.side = Math.round(640 * scale); this.batch = null; this.shown = false; this.parts = []; this.redrawn = this.commits = 0;
    for (const c of game.stage().frames[10]) {
      if (Screen.FIELD.has(c.id) || !game.part(c.id)?.frames && !game.part(c.id)?.layers) continue;
      const m = new Movie(game, c.id, null, c.name); if (Screen.OFF.has(c.name)) m.hide = true;
      this.parts.push({ c, name: c.name || '', movie: m, m: [c.m[0], c.m[1], c.m[2], c.m[3]], x: c.m[4] / 20, y: c.m[5] / 20, sheet: null, box: null, look: null, hidden: true, above: c.depth > Screen.TOWERS, free: Screen.FREE.has(c.name), place: null, film: false, kept: null, rise: Screen.RISE.has(c.name) }); const p = this.parts.at(-1); if (/btn$/.test(p.name) || !p.name) { p.film = true; p.kept = new Map(); }
    }
  }
  part(name) { return this.parts.find(p => p.name === name); }
  /** A clip by name with dots: 'output.sndbtn'. */
  at(name) { const [head, ...rest] = name.split('.'), p = this.part(head); return !p ? null : rest.length ? p.movie.at(rest.join('.')) : p.movie; }
  text(name, v) { const m = this.at(name); if (m) m.text = String(v); }
  show(name, on = true) { const m = this.at(name); if (m) m.hide = !on; }
  /** One of the 35 steps a second. */
  step() { for (const p of this.parts) if (!p.movie.hide) p.movie.step(); }
  /** What belongs on the screen in the present arrangement. */
  members(pieces) { return pieces ? [...pieces.all, ...this.parts.filter(p => (p.place.name === 'windows' || p.place.name === 'field') && p.name !== 'sandboxui' && p.name !== 'spinintro')] : this.parts; }
  /** Is this part of the original's stage not to be seen? */
  hides(p, pieces) { return !!p.movie.hide || p.name === 'monkeystorm' && p.movie.frame === 1 || !!pieces && (pieces.title.up || !!Screen.SLIDE[p.name] && p.movie.frame === 1 || /* On the original it lies hidden under the tracks. */ p.name === 'chooseDiffBox' && !this.at('mainmenu').hide); }
  /** What makes a difference to the picture of a part. A window that slides in is one picture that is moved. */
  looks(p) { const l = this.pieces && Screen.SLIDE[p.name]; return l ? p.movie.kids[l].look() + (p.movie.hide ? 'x' : '') : p.movie.look(); }
  /** Orders what looks different now. All that belongs together comes on show together, once the painter is done; until then the last look stays. */
  refresh() {
    if (this.batch) return; const next = this.next, pieces = next ? next.pieces : this.pieces, now = []; let changed = !!next; const items = this.items = this.members(pieces), state = pieces?.state(), hides = p => p.place ? this.hides(p, pieces) : pieces.hides(p, state); /* What was drawn ahead and is wanted now. */ if (this.before?.left && this.before.pieces === pieces && this.before.items.some(p => !hides(p))) this.early(); for (const p of items) { if (p.rise) continue; const hide = hides(p); if (hide !== p.hidden) changed = true; if (hide) continue; /* A window drawn ahead shows at once, though something in it has moved on since; that follows. */ if (p.early) { p.early = false; if (p.sheet) { changed = true; continue; } } const look = p.place ? this.looks(p) : pieces.looks(p); if (look !== p.look) { /* What moves in circles, like the ice button, has its pictures kept. */ const o = p.kept?.get(look); if (o) { p.look = look; p.sheet = o.sheet; p.box = o.box; continue; } p.look = look; now.push(p); } } if (!changed && !now.length) return;
    const b = this.batch = { next, pieces, left: now.length, done: [], items, ks: new Map(now.map(p => [p, p.place ? this.scale * p.place.k : 1])), hidden: items.map(hides) }; for (const p of now) this.redraw(p, b); if (!b.left) this.commit(b);
  }
  redraw(p, b) {
    if (!p.place) { const { range } = p; this.redrawn++; this.brush.ask(b.pieces.job(p, b.ahead), b.ahead ? 2 : 0, r => { this.came(b, p, r, range); }).of = b; return; }
    p.drawnAt = this.scale * p.place.k; this.redrawn++; this.brush.ask(this.sheet(p, p.drawnAt), b.ahead ? 2 : 0, r => { this.came(b, p, r); }).of = b;
  }
  sheet(p, k) {
    const X = p.free ? 0 : p.x * k, Y = p.free ? 0 : p.y * k, state = Art.plain(p.movie), side = Math.round(this.side * p.place.k); /* On the whole phone the dark sheet behind the tracks covers the screen, see `draw`. */ if (this.pieces && Screen.DIM[p.name]) state.kids = { ...state.kids, [Screen.DIM[p.name]]: { hide: true } }; if (this.pieces && Screen.SLIDE[p.name]) state.frame = p.movie.frames;
    return { sheet: 1, id: p.c.id, state, m: [p.m[0] * k, p.m[1] * k, p.m[2] * k, p.m[3] * k, X, Y], tint: p.c.colours || null, one: k, see: p.free ? null : /* What lay outside the original's square stays unseen; only the words Game Over grow over all of the screen. */ p.name === 'losepanel' && p.place.see || [0, 0, side, side] };
  }
  /** The painters get the pictures of these windows ready, each painter for itself, so that they stand there soon when they are wanted. */
  warm(...names) { for (const n of names) for (let i = 0; i < Brush.HANDS; i++) this.brush.ask(this.sheet(this.part(n), this.scale * this.part(n).place.k), 2, r => { r.bitmap?.close(); r.bitmap = null; }); }
  /** The large pictures of the monkey storm, behind everything else, so that it can come at once. */
  storm() { if (this.stormy) return; this.stormy = true; for (let i = 0; i < Brush.HANDS; i++) this.brush.ask({ load: this.part('monkeystorm').c.id }, 2, () => { }); }
  /**
   * The storm is one large picture that only moves, and drawing it takes longer than it flies: it is drawn ahead, once for each size, as soon as a beacon may call it (`want`), and never waits for anything else.
   */
  raise(want) {
    const p = this.storms ||= this.parts.find(o => o.rise), k = this.scale * (this.base || p.place).k; if (!want) { if (p.sheet && p.movie.frame === 1) { this.pen.away(p.sheet); p.sheet = p.box = null; } p.asked = 0; return; } if (p.asked === k) return; p.asked = k; this.redrawn++;
    this.brush.ask({ sheet: 1, id: p.c.id, state: { frame: 1 }, m: [k, 0, 0, k, 0, 0], tint: null, one: k, see: null }, 1, r => { if (p.asked !== k || !r.bitmap) return; p.sheet = this.pen.sheet(r.bitmap, p.sheet); p.box = r.box.map(v => v / k); });
  }
  /** Where the storm stands, in units of its stage: `t` of the way from the last step to this one. On a phone it comes from below the screen's edge and leaves over the upper one. */
  risen(p, t) {
    const way = p.way ||= this.game.part(p.c.id).frames.map(f => f[0].m[5] / 20), at = Math.max(0, p.movie.frame - 2) + t, i = Math.min(way.length - 2, Math.floor(at)), y = way[i] + (way[i + 1] - way[i]) * (at - i) - way[0]; if (!this.pieces) return p.y + y;
    const { pen, pieces } = this, { y: Y, k } = this.base || p.place, edge = v => ((v - pen.top0) / pen.scale0 - Y) / k, far = at / (way.length - 1); return p.y + y + (edge(pen.canvas.height) - 640) * (1 - far) + edge(0) * far;
  }
  /** One picture of a batch is there. They change together, except when the phone was turned over an opening game (`piecemeal`): then each shows as soon as it can. */
  came(b, p, r, range) {
    const { bitmap } = r; if (b.dead) return; r.bitmap = null; if (this.piecemeal && !p.place && !b.ahead && !b.next && !p.sheet && bitmap) { p.sheet = this.pen.sheet(bitmap, null); p.box = r.box; p.drawn = range; bitmap.close(); } else b.done.push([p, bitmap, r.box, range]); if (!--b.left) this.commit(b);
  }
  /** Gives up what is being drawn. */
  drop() { const b = this.batch; if (!b) return; this.batch = null; b.dead = true; this.brush.forget(b); for (const d of b.done) d[1]?.close(); for (const p of b.ks.keys()) p.look = null; }
  /** Lets go of all pictures of a part. */
  empty(p) { const all = new Set([p.sheet, ...[...(p.kept?.values() || [])].map(o => o.sheet)]); for (const s of all) this.pen.away(s); p.kept?.clear(); p.sheet = null; }
  commit(b) {
    if (this.batch === b) this.batch = null; else if (!b.ahead || !b.pieces.ahead) return b.done.forEach(d => d[1]?.close()); for (const [p, bitmap, box, range] of b.done) { p.drawn = range; const look = p.look, film = p.film && (!box || box[2] * box[3] < 4e4); let into = p.sheet; if (film) { if (p.kept.size >= 80) this.empty(p); else if (![...p.kept.values()].some(o => o.sheet === into)) this.pen.away(into); into = null; } else if (p.kept?.size) { this.empty(p); into = null; } if (!bitmap) { p.box = null; this.pen.away(into); p.sheet = null; if (film) p.kept.set(look, { sheet: null, box: null }); continue; } p.sheet = this.pen.sheet(bitmap, into); bitmap.close(); const k = b.ks.get(p); p.box = box.map(v => v / k); if (film) p.kept.set(look, { sheet: p.sheet, box: p.box }); }
    b.items.forEach((p, i) => { p.hidden = b.hidden[i]; }); if (b.ahead) { b.pieces.ahead = false; return; } this.shown = true; this.piecemeal = false; this.commits++; if (b.next && b.next === this.next) { this.next = null; this.pieces = b.pieces; b.next.done(); }
  }
  /** Shows the pieces of another arrangement, or without any the original's. */
  use(pieces) {
    this.drop(); this.early(); this.next = null; if (!pieces !== !this.pieces) for (const p of this.parts) if (Screen.DIM[p.name] || Screen.SLIDE[p.name]) p.look = null; this.pieces = pieces; if (pieces) { const state = pieces.state(); for (const o of pieces.all) o.hidden = pieces.hides(o, state); } /* A window that has gone must not lie over the new arrangement. */ this.items = this.members(pieces); for (const p of this.items) if (p.place && this.hides(p, pieces)) p.hidden = true;
  }
  /** The same without a gap: the old pieces stay until all the new ones lie ready, then `done` is called and they change in one picture. */
  change(pieces, done) { this.early(); this.next = { pieces, done }; }
  /** Drawing ahead ends early, because the phone is turned: what is done is kept, the rest is asked for anew by `refresh`. */
  early() { const b = this.before; this.before = null; if (!b || !b.left) return; b.dead = true; this.brush.forget(b); const done = new Set(b.done.map(d => d[0])); for (const o of b.ks.keys()) if (!done.has(o)) { o.look = null; o.early = false; } this.commit(b); }
  /** Draws the pieces for the other way of holding the phone while there is time. */
  ahead(pieces, all = pieces.all) {
    if (pieces.ahead) return; const state = pieces.state(), own = pieces === this.pieces, now = [], items = own ? all.filter(o => o.hidden) : all, hidden = items.map(o => pieces.hides(o, state)); if (own && all === pieces.all) for (const p of this.items || []) if (p.place && p.hidden && !p.movie.hide && !p.kept && !p.early && !p.rise) { items.push(p); hidden.push(true); const look = this.looks(p); if (look !== p.look) { p.look = look; now.push(p); } p.early = true; } /* Also what shows only while a tower is chosen or in hand. */ items.forEach(o => { if (o.place) return; if (!o.title && !o.pane && !pieces.fits(o.q, [].concat(o.q.when || 'none')[0])) return; const look = pieces.looks(o); if (look !== o.look) { o.look = look; now.push(o); } }); if (!now.length) return;
    pieces.ahead = true; const b = this.before = { ahead: true, pieces, left: now.length, done: [], items, ks: new Map(now.map(o => [o, o.place ? this.scale * o.place.k : 1])), hidden }; for (const o of now) this.redraw(o, b);
  }
  /** For another size: the parts whose size changes are drawn anew, the old ones stay until then. */
  resize(scale = this.scale) { this.scale = scale; this.side = Math.round(640 * scale); this.drop(); for (const p of this.parts) { if (p.drawnAt === scale * p.place.k) continue; if (p.kept?.size) { p.kept.forEach(o => { if (o.sheet !== p.sheet) this.pen.away(o.sheet); }); p.kept.clear(); } p.look = null; } }
  /** Everything is to be drawn anew: the graphics card has lost it. */
  lost() { this.drop(); this.early(); for (const p of this.parts) { p.sheet = p.box = p.look = null; p.asked = 0; p.early = false; p.kept?.clear(); } this.black = null; }
  /** Gives back the pictures of parts that have been hidden for a while. */
  tidy() { if (this.batch) return; for (const p of this.parts) if (p.sheet && !p.rise && (p.hidden && p.movie.hide || this.items && !this.items.includes(p))) { this.empty(p); p.sheet = p.box = p.look = null; p.early = false; } }
  /** How far a window that slides in is from its place, in units of its stage. `t`: how far into the next step. */
  slid(p, t = 0) { const d = Screen.SLIDE[p.name]; if (!d) return 0; const way = p.way ||= this.game.part(p.c.id).frames.map(f => f.find(c => c.depth === d).m[4] / 20), f = p.movie.frame - 1, to = p.movie.playing ? Math.min(f + 1, way.length - 1) : f; return (way[f] + (way[to] - way[f]) * t - way.at(-1)) * (this.pieces && p.place.far || 1); }
  /** The parts under the towers, or those above them. */
  draw(above, t = 0) {
    const { pen } = this; for (const p of this.pieces ? this.items || [] : this.parts) { if (!p.place) continue; if (p.rise) { if (p.above !== above || !p.sheet || p.place.hide || this.hides(p, this.pieces)) continue; /* Over all of the screen, however large the field is just now. */ const at = this.base || p.place, k = this.scale * at.k, b = p.box; pen.place(at); if (!this.pieces) pen.clip(0, 0, 640, 640); pen.lay(p.sheet, Math.round(p.x * k) / k + b[0], Math.round(this.risen(p, t) * k) / k + b[1], b[2], b[3]); pen.clip(); continue; } if (p.above !== above || p.hidden || !p.box || p.place.hide) continue; const b = p.box, k = this.scale * p.place.k; if (this.pieces && Screen.DIM[p.name]) { pen.place(null); pen.lay(this.black ||= pen.sheet(new ImageData(new Uint8ClampedArray([0, 0, 0, 255]), 1, 1)), 0, 0, pen.canvas.width, pen.canvas.height, Screen.DARK); } pen.place(p.place); if (this.pieces && Screen.SLIDE[p.name]) { pen.lay(p.sheet, b[0] + this.slid(p, t), b[1], b[2], b[3]); continue; } if (p.free) { if (p.movie.hide) continue; /* In the original the buttons and the panel lie over a tower in hand and its circle: among the pieces both end where the field ends, as for a placed tower. */ const { window: w, x, y, k: K } = p.place; if (w) pen.clip((w[0] - x) / K, (w[1] - y) / K, (w[2] - w[0]) / K, (w[3] - w[1]) / K); pen.lay(p.sheet, Math.round(p.x * k) / k + b[0], Math.round(p.y * k) / k + b[1], b[2], b[3]); if (w) pen.clip(); } else pen.lay(p.sheet, b[0], b[1], b[2], b[3]); }
  }
  /** Box of a clip on the stage, or null while it cannot be seen. Of what lies under a mask only the part within it counts, as in Flash: bought upgrades slide away behind their mask. */
  place(name) {
    const [head, ...rest] = name.split('.'), p = this.part(head); if (!p || p.movie.hide) return null; if (p.touch) return p.touch; let id = p.c.id, s = p.movie, m = [...p.m, p.x, p.y], cut = null;
    for (const n of rest) { const l = this.stage.children(id, s), c = l.find(c => n[0] === '#' ? c.depth === +n.slice(1) : c.name === n); if (!c || c.hidden) return null; for (const q of l) if (q.clip >= c.depth && q.depth < c.depth) cut = Screen.both(cut, this.stage.visible(q.id, q.s, Stage.mul(m, q.m))); id = c.id; s = c.s; m = Stage.mul(m, c.m); }
    const b = this.stage.visible(id, this.game.part(id)?.button ? { ...s, frame: 4 } : s, m); if (!cut || !b) return b; const o = Screen.both(b, cut); return o[2] > o[0] && o[3] > o[1] ? o : null;
  }
  /** The same on the phone's screen, in units of its 640 square; of a window that slides in, where it is going to stand. */
  spot(name) {
    const b = this.place(name), g = this.pieces, head = name.split('.')[0], p = this.part(head); if (!b) return null; if (!g) { const d = this.slid(p); return d ? [b[0] - d, b[1], b[2] - d, b[3]] : b; } const side = Math.min(g.W, g.H), l = (g.W - side) >> 1, t = (g.H - side) >> 1, own = p.place.see, q = own ? null : head === 'spinintro' ? g.title.spot(name.slice(head.length + 1), b) : g.spot(name, b); if (!own) return q && q.map((v, i) => (v - (i & 1 ? t : l)) * 640 / side);
    const d = this.slid(p) / (p.place.far || 1), { x, y, k } = p.place; return [x + (b[0] - d) * k, y + b[1] * k, x + (b[2] - d) * k, y + b[3] * k];
  }
  /** How far such a window is from there now, in the same units. */
  drift(head) { const p = this.part(head); return this.slid(p) * p.place.k; }
  /** From a point of the screen's square to the stage of window `head`. */
  local(head, X, Y) { const { x, y, k } = this.part(head).place; return [(X - x) / k, (Y - y) / k]; }
  /** Name of what is under a point: the uppermost part with one of `names`, or 'wall' for a part that lets nothing through, or null. */
  hit(x, y, names) {
    const inside = b => b && x >= b[0] && x < b[2] && y >= b[1] && y < b[3];
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; if (p.movie.hide || p.free || p.place.hide) continue; let best = null;
      for (const n of names) if (n === p.name || n.startsWith(p.name + '.') && p.name) if (inside(this.place(n))) best = n;
      if (best) return best; if (Screen.WALLS.has(p.name) && inside(this.place(p.name))) return 'wall'; if (p.name && p.movie.at('donthitme') && inside(this.place(p.name + '.donthitme'))) return 'wall';
    }
    return null;
  }
}
/** What two boxes have in common. */
Screen.both = (a, b) => a && b ? [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])] : a || b;
/** Windows that slide in, with the depth of what moves in them. */
Screen.SLIDE = { areyousure: 3, collectUnlockBox: 3 };
/** One still picture that flies over everything. */
Screen.RISE = new Set(['monkeystorm']);
/** Windows with a dark sheet behind them, with its depth; how dark it is in the original. */
Screen.DIM = { mainmenu: 1 }; Screen.DARK = 127 / 255;
/** Depth of the towers among the parts. */
Screen.TOWERS = 912;
/** Drawn by the field itself, or never to be seen: road shapes, ground, holders, touch area; 911 is a hairline at the very edge, black at 0.8 %, there in every other step: at most 2 of 255 levels. */
Screen.FIELD = new Set([1506, 1540, 471, 1682, 911]);
/** Hidden at the start or for good: tools of the makers, shop, accounts, and the menus, which web/menu*.js draws. */
Screen.OFF = new Set(['pathhitmc', 'hitarea', 'bigbadrect', 'showRectBtn', 'whereami', 'debug_txt', '__id0_', 'greyout', 'errorbox', 'socialbox', 'storeBtn', 'moremoneybtn', 'sndbtn2', 'trackPreviewmc', 'createAccountBox', 'soundeffects', 'alertbox', 'towerinfo', 'toweroptions', 'mortaraim_mc', 'saveGameBox', 'towerplace', 'sandboxui', 'spinintro', 'mainmenu', 'chooseDiffBox', 'losepanel', 'winpanel', 'challengepanel', 'collectUnlockBox']);
/** These move, so they are drawn around their own zero. */
Screen.FREE = new Set(['towerplace', 'mortaraim_mc']);
Screen.WALLS = new Set(['toweroptions', 'towerinfo', 'output', 'roundinfo_mc']);
