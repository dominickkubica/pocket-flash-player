// Everything around the field, as the original lays it out: each part of the stage is one clip with a texture of its own at exactly the pixels of the screen, drawn again (by web/painter.js) only when it looks different.
'use strict';
class Screen {
  constructor(game, stage, pen, brush, scale) {
    this.game = game; this.stage = stage; this.pen = pen; this.brush = brush; this.scale = scale; this.side = Math.round(640 * scale); this.batch = null; this.shown = false; this.parts = []; this.redrawn = this.commits = 0;
    for (const c of game.stage().frames[10]) {
      if (Screen.FIELD.has(c.id) || !game.part(c.id)?.frames && !game.part(c.id)?.layers) continue;
      const m = new Movie(game, c.id, null, c.name); if (Screen.OFF.has(c.name)) m.hide = true;
      this.parts.push({ c, name: c.name || '', movie: m, m: [c.m[0], c.m[1], c.m[2], c.m[3]], x: c.m[4] / 20, y: c.m[5] / 20, sheet: null, box: null, look: null, hidden: true, above: c.depth > Screen.TOWERS, free: Screen.FREE.has(c.name), place: null, film: false, kept: null }); const p = this.parts.at(-1); if (/btn$/.test(p.name) || !p.name) { p.film = true; p.kept = new Map(); }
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
  members(pieces) { return pieces ? [...pieces.all, ...this.parts.filter(p => (p.place.name === 'windows' || p.place.name === 'field') && p.name !== 'sandboxui')] : this.parts; }
  /** Orders what looks different now. All that belongs together comes on show together, once the painter is done; until then the last look stays. */
  refresh() {
    if (this.batch) return; const next = this.next, pieces = next ? next.pieces : this.pieces, now = []; let changed = !!next; const items = this.items = this.members(pieces), state = pieces?.state(), hides = p => p.place ? !!p.movie.hide || p.name === 'monkeystorm' && p.movie.frame === 1 : pieces.hides(p, state); for (const p of items) { const hide = hides(p); if (hide !== p.hidden) changed = true; if (hide) continue; const look = p.place ? p.movie.look() : pieces.looks(p); if (look !== p.look) { /* What moves in circles, like the ice button, has its pictures kept. */ const o = p.kept?.get(look); if (o) { p.look = look; p.sheet = o.sheet; p.box = o.box; continue; } p.look = look; now.push(p); } } if (!changed && !now.length) return;
    const b = this.batch = { next, pieces, left: now.length, done: [], items, ks: new Map(now.map(p => [p, p.place ? this.scale * p.place.k : 1])), hidden: items.map(hides) }; for (const p of now) this.redraw(p, b); if (!b.left) this.commit(b);
  }
  redraw(p, b) {
    if (!p.place) { const { range } = p; this.redrawn++; this.brush.ask(b.pieces.job(p, b.ahead), b.ahead ? 2 : 0, r => { this.came(b, p, r, range); }).of = b; return; }
    p.drawnAt = this.scale * p.place.k; this.redrawn++; this.brush.ask(this.sheet(p, p.drawnAt), 0, r => { this.came(b, p, r); }).of = b;
  }
  sheet(p, k) { const X = p.free ? 0 : p.x * k, Y = p.free ? 0 : p.y * k; return { sheet: 1, id: p.c.id, state: Art.plain(p.movie), m: [p.m[0] * k, p.m[1] * k, p.m[2] * k, p.m[3] * k, X, Y], tint: p.c.colours || null, one: k, side: Math.round(this.side * p.place.k), free: p.free }; }
  /** The painters get the pictures of these windows ready, each painter for itself, so that they stand there soon when they are wanted. */
  warm(...names) { for (const n of names) for (let i = 0; i < Brush.HANDS; i++) this.brush.ask(this.sheet(this.part(n), this.scale), 2, r => { r.bitmap?.close(); r.bitmap = null; }); }
  /** The large pictures of the monkey storm, behind everything else, so that it can come at once. */
  storm() { if (this.stormy) return; this.stormy = true; for (let i = 0; i < Brush.HANDS; i++) this.brush.ask({ load: this.part('monkeystorm').c.id }, 2, () => { }); }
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
    this.drop(); this.early(); this.next = null; this.pieces = pieces; if (pieces) { const state = pieces.state(); for (const o of pieces.all) o.hidden = pieces.hides(o, state); } /* A window that has gone must not lie over the new arrangement. */ this.items = this.members(pieces); for (const p of this.items) if (p.place && p.movie.hide) p.hidden = true;
  }
  /** The same without a gap: the old pieces stay until all the new ones lie ready, then `done` is called and they change in one picture. */
  change(pieces, done) { this.early(); this.next = { pieces, done }; }
  /** Drawing ahead ends early, because the phone is turned: what is done is kept, the rest is asked for anew by `refresh`. */
  early() { const b = this.before; this.before = null; if (!b || !b.left) return; b.dead = true; this.brush.forget(b); const done = new Set(b.done.map(d => d[0])); for (const o of b.ks.keys()) if (!done.has(o)) o.look = null; this.commit(b); }
  /** Draws the pieces for the other way of holding the phone while there is time. */
  ahead(pieces) {
    if (pieces.ahead) return; const state = pieces.state(), now = [], hidden = pieces.all.map(o => pieces.hides(o, state)); /* Also what shows only while a tower is chosen or in hand. */ pieces.all.forEach(o => { if (!o.pane && !pieces.fits(o.q, [].concat(o.q.when || 'none')[0])) return; const look = pieces.looks(o); if (look !== o.look) { o.look = look; now.push(o); } }); if (!now.length) return;
    pieces.ahead = true; const b = this.before = { ahead: true, pieces, left: now.length, done: [], items: pieces.all, ks: new Map(now.map(o => [o, 1])), hidden }; for (const o of now) this.redraw(o, b);
  }
  /** For another size: the parts whose size changes are drawn anew, the old ones stay until then. */
  resize(scale = this.scale) { this.scale = scale; this.side = Math.round(640 * scale); this.drop(); for (const p of this.parts) { if (p.drawnAt === scale * p.place.k) continue; if (p.kept?.size) { p.kept.forEach(o => { if (o.sheet !== p.sheet) this.pen.away(o.sheet); }); p.kept.clear(); } p.look = null; } }
  /** Everything is to be drawn anew: the graphics card has lost it. */
  lost() { this.drop(); this.early(); for (const p of this.parts) { p.sheet = p.box = p.look = null; p.kept?.clear(); } }
  /** Gives back the pictures of parts that have been hidden for a while. */
  tidy() { if (this.batch) return; for (const p of this.parts) if (p.sheet && (p.hidden && p.movie.hide || this.items && !this.items.includes(p))) { this.empty(p); p.sheet = p.box = p.look = null; } }
  /** The parts under the towers, or those above them. */
  draw(above) {
    const { pen } = this; for (const p of this.pieces ? this.items || [] : this.parts) { if (!p.place) continue; if (p.above !== above || p.hidden || !p.box || p.place.hide) continue; const b = p.box, k = this.scale * p.place.k; pen.place(p.place); if (p.free) { if (!p.movie.hide) pen.lay(p.sheet, Math.round(p.x * k) / k + b[0], Math.round(p.y * k) / k + b[1], b[2], b[3]); } else pen.lay(p.sheet, b[0], b[1], b[2], b[3]); }
  }
  /** Box of a clip on the stage, or null while it cannot be seen. */
  place(name) {
    const [head, ...rest] = name.split('.'), p = this.part(head); if (!p || p.movie.hide) return null; if (p.touch) return p.touch; let id = p.c.id, s = p.movie, m = [...p.m, p.x, p.y];
    for (const n of rest) { const c = this.stage.children(id, s).find(c => n[0] === '#' ? c.depth === +n.slice(1) : c.name === n); if (!c || c.hidden) return null; id = c.id; s = c.s; m = Stage.mul(m, c.m); }
    return this.stage.visible(id, this.game.part(id)?.button ? { ...s, frame: 4 } : s, m);
  }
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
/** Depth of the towers among the parts. */
Screen.TOWERS = 912;
/** Drawn by the field itself, or never to be seen: road shapes, ground, holders, touch area; 911 is a hairline at the very edge, black at 0.8 %, there in every other step: at most 2 of 255 levels. */
Screen.FIELD = new Set([1506, 1540, 471, 1682, 911]);
/** Hidden at the start or for good: tools of the makers, shop, accounts, and the menus, which web/menu*.js draws. */
Screen.OFF = new Set(['pathhitmc', 'hitarea', 'bigbadrect', 'showRectBtn', 'whereami', 'debug_txt', '__id0_', 'greyout', 'errorbox', 'socialbox', 'storeBtn', 'moremoneybtn', 'sndbtn2', 'trackPreviewmc', 'createAccountBox', 'soundeffects', 'alertbox', 'towerinfo', 'toweroptions', 'mortaraim_mc', 'saveGameBox', 'towerplace', 'sandboxui', 'spinintro', 'mainmenu', 'chooseDiffBox', 'losepanel', 'winpanel', 'challengepanel', 'collectUnlockBox']);
/** These move, so they are drawn around their own zero. */
Screen.FREE = new Set(['towerplace', 'mortaraim_mc']);
Screen.WALLS = new Set(['toweroptions', 'towerinfo', 'output', 'roundinfo_mc']);
