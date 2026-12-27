// The play screen in another arrangement than the original's: windows on the original's 640 stage, each shown somewhere else on the phone at its own size (web/phone-layout.js says where). Every piece is drawn by web/painter.js at exactly its pixels, and again only when it looks different.
'use strict';
class Pieces {
  /** `view`: one of PhoneLayout's; W, H: the screen in pixels. The layout is made for one size of phone and grows or shrinks with the screen. */
  constructor(play, view, W, H, dpr, free) {
    const [w, h] = view.size, z = Math.min(W / w, H / h); this.play = play; this.view = view; this.z = z; this.W = W; this.H = H; this.dx = (W - w * z) / 2; this.dy = (H - h * z) / 2; this.dpr = dpr; const { screen } = play;
    this.items = view.pieces.map(q => {
      const p = screen.part(q.part), [kx, ky] = [].concat(q.k, q.k).map(k => k * z), only = q.only || null; return { q, p, movie: p.movie, kx, ky, x: Math.round(this.dx + q.to[0] * z), y: Math.round(this.dy + q.to[1] * z), w: Math.round((q.from[2] - q.from[0]) * kx), h: Math.round((q.from[3] - q.from[1]) * ky), slide: only?.[0] === 'upgrade_group', range: null, drawn: null, look: null, sheet: null, box: null, hidden: true };
    });
    this.panes = (view.back || []).map(b => ({ b, pane: true, ...((c, o) => ({ x: Math.round(this.dx + c[0] * z), y: Math.round(this.dy + c[1] * z), w: Math.round(c[2] * z), h: Math.round(c[3] * z), whole: [Math.round((o[0] - c[0]) * z), Math.round((o[1] - c[1]) * z), Math.round(o[2] * z), Math.round(o[3] * z)] }))(b.cut || b.box, b.box), look: null, sheet: null, box: null, hidden: true })); this.board = [...this.panes, ...this.items]; this.title = null; this.menus(free); this.all = [...this.board, ...this.title.items];
  }
  /** The menus' places, in points of the screen: the title's pictures, and for each window where its stage lies, in pixels. `free`: the edges the phone keeps for itself. */
  menus(free = [0, 0, 0, 0]) {
    const { W, H, dpr, view, z } = this, [x, y, k] = view.field, m = MenuLayout.make(W / dpr, H / dpr, free, [(this.dx + x * z) / dpr, (this.dy + y * z) / dpr, k * z / dpr]); this.windows = Object.fromEntries(Object.entries(m.windows).map(([n, { x, y, k }]) => [n, { x: Math.round(x * dpr), y: Math.round(y * dpr), k: k * dpr }])); if (this.title) this.title.move(m.title); else this.title = new Title(this, m.title);
  }
  /** Which of the three states the screen is in. */
  state() { const { r, screen, on } = this.play; return !on ? 'none' : r.hud(Rules.TOOL) >= 0 || !screen.part('towerinfo').movie.hide ? 'hand' : r.hud(Rules.CHOSEN) >= 0 ? 'tower' : 'none'; }
  fits(q, state = this.state()) { return (!q.when || [].concat(q.when).includes(state)) && (q.mode === undefined || q.mode === +(this.play.on && this.play.r.hud(Rules.MODE) === 1)); }
  /** The children a piece shows, as places of the clip's present frame. */
  shown(o) { const { q, movie } = o, list = this.play.game.part(o.p.c.id).frames[movie.frame - 1]; return q.only ? list.filter(c => q.only.includes(c.name) || q.only.includes('#' + c.depth)) : list; }
  hides(o, state) { if (o.title) return !this.title.up; /* Nothing shows through the title. */ if (this.title.up) return true; if (o.pane) return !this.fits(o.b, state); if (!this.fits(o.q, state) || o.movie.hide && !o.q.lend) return true; return !!o.q.only && this.shown(o).every(c => o.movie.kids[c.depth]?.hide); }
  looks(o) {
    if (o.title) return this.title.looks(o); if (o.pane) return 1; const { q, movie } = o; if (!q.only) return movie.look(); let s = movie.frame + ''; for (const c of this.shown(o)) { const k = movie.kids[c.depth]; if (!k) continue; if (o.slide) { for (const d in k.kids) s += '/' + d + k.kids[d].look(); } else s += '/' + k.look(); }
    if (o.slide) { const at = this.row(o), l = this.play.slide, to = l ? q.from[0] - l.to : at, a = Math.min(at, to), b = Math.max(at, to) + q.from[2] - q.from[0]; if (!o.range || a < o.range[0] - .01 || b > o.range[1] + .01) o.range = [a, b]; s += o.range; } return s;
  }
  /** Where on the sliding row of upgrades its window begins. */
  row(o) { const g = this.play.screen.at('toweroptions.upgrade_group'); return o.q.from[0] - (g.x ?? 208); }
  /** `all`: drawn ahead, also a button that is not to be seen now. */
  job(o, all) {
    if (o.title) return this.title.job(o); if (o.pane) return { piece: 1, id: o.b.id ?? this.play.game.part(this.play.screen.part(o.b.part).c.id).frames[0].find(c => '#' + c.depth === o.b.child).id, fit: o.whole, keep: o.b.keep, k: (o.b.k || 1) * this.z, w: o.w, h: o.h, state: {}, one: this.z }; const { q, p, movie, kx, ky } = o, state = { frame: movie.frame, kids: {} }, on = this.shown(o); for (const c of this.play.game.part(p.c.id).frames[movie.frame - 1]) { const k = movie.kids[c.depth]; if (!on.includes(c)) state.kids[c.depth] = { hide: true }; else if (k) { const v = state.kids[c.depth] = Art.plain(k); if (all && q.only?.length === 1) delete v.hide; if (q.not) { v.kids = { ...v.kids }; for (const n of q.not) v.kids[n.slice(1)] = { hide: true }; } } }
    let left = q.from[0], w = o.w; if (o.slide) { const v = state.kids[on[0].depth]; v.x = 0; left = o.range[0]; w = Math.round((o.range[1] - o.range[0]) * kx); }
    const m = p.m; return { piece: 1, id: p.c.id, state, m: [m[0] * kx, m[1] * ky, m[2] * kx, m[3] * ky, (p.x - left) * kx, (p.y - q.from[1]) * ky], tint: p.c.colours || null, one: Math.min(kx, ky), w, h: q.wrap ? Math.min(o.h, Math.round(this.dpr * 260)) : o.h, wrap: q.wrap ? { id: on[0].id, width: q.wrap } : null };
  }
  /** The picture of a piece, or as long as it is not there the one for the other way of holding: [sheet, box in this piece's pixels]. */
  picture(o) {
    if (o.box) return [o.sheet, o.box]; if (o.sheet || o.look === null) return null; const key = o => o.pane ? 'pane' + o.b.id : [o.q.part, o.q.only, o.q.wrap, o.q.when, o.q.from].join(); for (const g of this.play.sets || []) { const t = g !== this && !o.slide && g.board.find(t => t.box && key(t) === key(o)); if (!t) continue; const x = o.pane ? o.w / t.w : o.kx / t.kx, y = o.pane ? o.h / t.h : o.ky / t.ky; return [t.sheet, t.box.map((v, i) => v * (i & 1 ? y : x))]; } return null;
  }
  draw() {
    const { pen } = this.play, l = this.play.slide, k = l && (this.play.screen.at('toweroptions.upgrade_group').x - l.from) / (l.to - l.from), [had, next] = this.items.filter(o => o.slide && !o.hidden && o.box); pen.place(null); for (const o of this.board) { const p = !o.hidden && this.picture(o); if (!p) continue; const [s, b] = p; if (!o.slide) { pen.lay(s, o.x + b[0], o.y + b[1], b[2], b[3]); continue; } if (l && next) { if (o === next) { /* Beside the field, not under it and out again on its other side. */ const [x, , z] = this.view.field, edge = this.dx + (x + 540 * z) * this.z, from = edge < this.W - 2 ? Math.round(edge) : 0; pen.clip(from, 0, this.W - from, this.H); this.change(had, next, l, k); pen.clip(); } continue; }
      const off = Math.round((this.row(o) - o.drawn[0]) * o.kx), u = Math.max(0, off - b[0]), r = Math.min(b[2], off + o.w - b[0]); if (r > u) pen.lay(o.sheet, o.x + u + b[0] - off, o.y + b[1], r - u, b[3], 1, u / b[2], 0, r / b[2], 1); }
  }
  /** After buying: the bought card goes into the place of the last one and becomes as small as it is there, the last one leaves at the side, the next one comes in from the other. The original moves the row on in the same time. */
  change(had, next, l, k) {
    const row = (o, x) => o.q.from[0] - x, last = row(had, l.from), bought = row(next, l.from), small = row(had, l.to), coming = row(next, l.to), mix = (a, b) => a + (b - a) * k, W = this.W; this.card(had, last, last + had.w / had.kx, had.x - (had.x + had.w) * k, had.y, had.kx, had.ky);
    this.card(next, coming, coming + next.w / next.kx, mix(W, next.x), next.y, next.kx, next.ky); const s = mix(1, had.kx / next.kx), from = mix(bought, small); this.card(next, from, from + mix(next.w / next.kx, had.w / had.kx), mix(next.x, had.x), mix(next.y, had.y), next.kx * s, next.ky * s);
  }
  /** What lies from `from` to `to` on the row, out of the picture of piece `o`, with its left edge at X, Y. */
  card(o, from, to, X, Y, kx, ky) {
    const b = o.box, x0 = o.drawn[0] + b[0] / o.kx, w = b[2] / o.kx, l = Math.max(from, x0), r = Math.min(to, x0 + w); if (r > l) this.play.pen.lay(o.sheet, X + (l - from) * kx, Y + b[1] / o.ky * ky, (r - l) * kx, b[3] / o.ky * ky, 1, (l - x0) / w, 0, (r - x0) / w, 1);
  }
  /** The track's own ground without a road all around, turned over at its edges and darkened. */
  ground(field) {
    const { pen } = this.play, L = typeof PhoneLayout === 'undefined' ? null : PhoneLayout, g = field.ground, t = L?.GROUND?.[field.track - 1]; if (!g || !t) return; pen.place(null); const k = this.z * this.view.field[2], [l, u, r, b] = t, w = (r - l) * k, h = (b - u) * k;
    for (let i = 0; i * w < this.W; i++) for (let j = 0; j * h < this.H; j++) pen.lay(g, i * w, j * h, w, h, 1 - L.SHADE, (i & 1 ? r : l) / 640, (j & 1 ? b : u) / 640, (i & 1 ? l : r) / 640, (j & 1 ? u : b) / 640);
  }
  /** The button under a point of the screen in pixels, or one just missed: [piece, name], [piece] beside every button, or null. A button smaller than a finger answers in an area of 44 points, as far as no other one is nearer. */
  find(X, Y) {
    const state = this.state(), { play, z } = this; let best = null, near = Infinity, on = null; for (let i = this.items.length; i--;) {
      const o = this.items[i], { q } = o; if (q.wrap || this.hides(o, state)) continue; if (!on && X >= o.x && Y >= o.y && X < o.x + o.w && Y < o.y + o.h) on = o; const f = q.from; for (const n of q.lend ? ['close'] : play.names) {
        let b = f; if (!q.lend) { if (n !== q.part && !n.startsWith(q.part + '.') || q.only && !q.only.includes(n.split('.')[1])) continue; b = play.screen.place(n); if (!b || b[2] <= f[0] || b[0] >= f[2] || b[3] <= f[1] || b[1] >= f[3]) continue; }
        const l = o.x + (Math.max(b[0], f[0]) - f[0]) * o.kx, r = o.x + (Math.min(b[2], f[2]) - f[0]) * o.kx, t = o.y + (Math.max(b[1], f[1]) - f[1]) * o.ky, u = o.y + (Math.min(b[3], f[3]) - f[1]) * o.ky, dx = Math.max(l - X, X - r, 0), dy = Math.max(t - Y, Y - u, 0), d = Math.hypot(dx, dy); if (d < near && dx <= Math.max(9 * z, 22 * z - (r - l) / 2) && dy <= Math.max(9 * z, 22 * z - (u - t) / 2)) { near = d; best = [o, n]; }
      }
    } return best || (on ? [on] : null);
  }
  /** Box in pixels of the clip `name`, whose box on the stage is `b`, in the piece that shows it. */
  spot(name, b) { const state = this.state(), o = this.items.find(({ q }) => (q.part === name || name.startsWith(q.part + '.') && (!q.only || q.only.includes(name.split('.')[1]))) && this.fits(q, state)); return o ? b.map((v, i) => i & 1 ? o.y + (v - o.q.from[1]) * o.ky : o.x + (v - o.q.from[0]) * o.kx) : null; }
  /** The way back to the stage. */
  back(o, X, Y) { return [o.q.from[0] + (X - o.x) / o.kx, o.q.from[1] + (Y - o.y) / o.ky]; }
  /** Is it still the right one for this? */
  suits(view, W, H, dpr) { return this.view === view && this.W === W && this.H === H; }
  lost() { for (const o of this.all) o.sheet = o.box = o.look = null; }
  away(pen) { this.ahead = false; for (const o of this.all) { pen.away(o.sheet); o.sheet = o.box = o.look = null; o.hidden = true; } }
}
/** How far above the finger a tower in hand stands, in points of the layout; it rises there in RISE ms once the finger has moved by SLIP points or stayed for REST ms. */
Object.assign(Pieces, { LIFT: 55, SLIP: 7, REST: 280, RISE: 150 });
