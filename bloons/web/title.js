// The title over the whole phone: the original's own landscape, clouds, logo and buttons, each a picture of its own at exactly its pixels, laid where web/menu-layout.js says.
// Belongs to the pieces (web/pieces.js) of one way of holding the phone; web/screen.js has its pictures drawn together with the others.
'use strict';
class Title {
  /** `g`: the pieces; `at`: the title's places in points. */
  constructor(g, at) {
    const p = g.play.screen.part('spinintro'), end = g.play.game.part(p.c.id).frames.at(-1); this.g = g; this.at = at; this.part = p; this.end = end; const inner = g.play.game.part(end.find(c => c.depth === Title.SCENE).id).frames[0].map(c => c.depth);
    /* What of the window (`only`: depths) and of its scene (`scene`: depths) a picture shows. */ const make = (name, k, only, scene = null) => ({ title: true, q: {}, name, k: k * g.dpr, only, scene, look: null, sheet: null, box: null, drawn: null, hidden: true });
    this.land = make('land', at.k, Title.SCENE, [Title.LAND]); this.clouds = make('clouds', at.k, Title.SCENE, [Title.CLOUDS]); this.front = make('front', at.k, Title.SCENE, inner.filter(d => d !== Title.LAND && d !== Title.CLOUDS)); this.small = end.filter(c => Title.FRONT.test(c.name) || c.depth === Title.VERSION).map(c => make(c.name || 'version', at.k, c.depth));
    this.buttons = end.filter(c => c.depth !== Title.SCENE && c.depth !== Title.VERSION && !Title.FRONT.test(c.name) && !Title.OFF.test(c.name)).map(c => make(c.name || '#' + c.depth, at.buttons.k, c.depth)); this.items = [this.land, this.clouds, this.front, ...this.small, ...this.buttons];
  }
  /** Other places; pictures whose size changes are drawn anew. */
  move(at) { this.at = at; for (const o of this.items) { const k = (this.buttons.includes(o) ? at.buttons.k : at.k) * this.g.dpr; if (Math.abs(k / o.k - 1) > .001) { o.k = k; o.look = null; } } }
  /** Is it up? */
  get up() { return !this.part.movie.hide; }
  /** Is it what the screen shows now? */
  get on() { return !this.land.hidden; }
  looks(o) { const { kids } = this.part.movie; return o === this.land || o === this.clouds ? 1 : kids[o.only]?.look() ?? 1; }
  job(o) {
    const { part: p, end } = this, { k } = o, state = Art.plain(p.movie); state.frame = p.movie.frames; delete state.hide; state.kids = { ...state.kids }; for (const c of end) if (c.depth !== o.only) state.kids[c.depth] = { hide: true };
    if (o.scene) { const s = state.kids[Title.SCENE] = { frame: 1, ...state.kids[Title.SCENE] }; s.kids = { ...s.kids }; for (const c of this.g.play.game.part(end.find(c => c.depth === Title.SCENE).id).frames[0]) if (!o.scene.includes(c.depth)) s.kids[c.depth] = { hide: true }; }
    return { sheet: 1, id: p.c.id, state, m: [p.m[0] * k, p.m[1] * k, p.m[2] * k, p.m[3] * k, p.x * k, p.y * k], tint: p.c.colours || null, one: k };
  }
  /** Where the stage's corner lies for a picture, in pixels. */
  corner(at) { const { g } = this; return [Math.round(at.x * g.dpr), Math.round(at.y * g.dpr)]; }
  place(o) { return this.buttons.includes(o) ? this.at.buttons : o.name === 'version' ? this.at.version : this.at.front; }
  /** The picture, or as long as it is not there the one for the other way of holding: [sheet, box, how many times as large]. */
  picture(o) { if (o.sheet) return [o.sheet, o.box, 1]; const i = this.items.indexOf(o); for (const g of this.g.play.sets || []) { const q = g !== this.g && g.title?.items[i]; if (q?.sheet) return [q.sheet, q.box, o.k / q.k]; } return null; }
  draw(pen) {
    pen.place(null); const { at, g } = this, { W, H } = g, put = (o, to) => { const p = this.picture(o); if (!p) return; const [s, b, k] = p, [x, y] = this.corner(to); pen.lay(s, x + b[0] * k, y + b[1] * k, b[2] * k, b[3] * k); }, land = this.picture(this.land);
    if (land) {
      const [s, b, q] = land, k = this.land.k, u = v => (v * k / q - b[0]) / b[2], v = y => (y - b[1] * q) / (b[3] * q), l = u(0), r = u(MenuLayout.WIDE), sky = Math.round(at.sky * g.dpr); for (const t of at.land) {
        const [x, y] = this.corner(t), w = this.corner({ x: t.x + MenuLayout.WIDE * at.k, y: 0 })[0] - x, end = Math.min(H, Math.floor(y + (b[1] + b[3] - 1) * q)); pen.lay(s, x, sky, w, end - sky, 1, t.flip ? r : l, v(sky - y), t.flip ? l : r, v(end - y)); /* The lowest line goes on to the edge. */ if (end < H) pen.lay(s, x, end, w, H - end, 1, t.flip ? r : l, v(end - y - 1), t.flip ? l : r, v(end - y - 1));
        /* The sky above goes from the original's uppermost blue to the one at the hills. */ if (sky > 0) pen.lay(s, x, 0, w, sky, 1, l, v(0), r, v(sky - y));
      }
    }
    for (const t of at.clouds) put(this.clouds, t); put(this.front, at.front); for (const o of [...this.small, ...this.buttons]) put(o, this.place(o));
  }
  /** Box of the button `name` in pixels, from its box `b` on the stage; null if it is not on the phone's title. */
  spot(name, b) { const o = this.items.find(o => o.name === name.split('.')[0]); if (!o) return null; const [x, y] = this.corner(this.place(o)); return [x + b[0] * o.k, y + b[1] * o.k, x + b[2] * o.k, y + b[3] * o.k]; }
  /** Gives its pictures back while a game runs. */
  rest(pen) { for (const o of this.items) if (o.hidden && o.sheet) { pen.away(o.sheet); o.sheet = o.box = o.look = null; } }
}
/** Depths in the window and in its scene; what belongs to the landscape; what lay beside the original's square, out of sight. */
Object.assign(Title, { SCENE: 1, VERSION: 422, LAND: 1, CLOUDS: 45, FRONT: /^kaipbtn$/, OFF: /^(socialbtn|leaderboardbtn|clearcookie|iphone_btn)$/ });
