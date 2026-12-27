// Draws pictures from the player's file away from the page: as a worker, so that drawing never holds up the moving picture; without workers in the page itself, in small bites. web/brush.js gives it its work.
'use strict';
const Painter = {
  async open(bytes) { this.game = Swf.open(bytes); this.stage = new Stage(this.game); this.stage.lazy = true; this.a = new OffscreenCanvas(16, 16); Stage.KEEP = 3e6; },
  /** One job; gives the answer, whose `bitmap` is handed over. */
  async work(j) {
    /* Pictures for later: nothing waits for them. */ if (j.load) { this.stage.ready(j.load); return {}; } await this.stage.ready(...(j.ground ? this.game.part(j.id).frames[j.state.frame - 1].map(c => c.id) : [j.id]));
    return j.piece ? this.piece(j) : j.ground ? this.ground(j) : j.sheet ? this.sheet(j) : this.picture(j);
  },
  /**
   * Cuts w x h at x, y out of canvas `c`, with `edge` empty pixels around: plain pixels, multiplied by their transparency here. Not a bitmap: iPhones hand those to the
   * graphics card in another way than other browsers, and see-through white came out solid (tests/web-seethrough.js).
   */
  cut(c, x, y, w, h, edge) {
    const W = w + 2 * edge, H = h + 2 * edge, from = c.getContext('2d').getImageData(x - edge, y - edge, W, H).data, d = new Uint32Array(from.buffer);
    for (let i = 0, n = d.length; i < n; i++) { const v = d[i], a = v >>> 24; if (a === 255 || !v) continue; if (!a) { d[i] = 0; continue; } const p = (v & 0xff00ff) * a + 0x800080, q = (v >>> 8 & 255) * a + 128; d[i] = (a << 24 | (p + (p >>> 8 & 0xff00ff) >>> 8 & 0xff00ff) | (q + (q >>> 8) >>> 8) << 8) >>> 0; }
    return { width: W, height: H, data: new Uint8Array(from.buffer) };
  },
  /** The box of what is covered, or null; with two sums over all pixels, by which equal pictures are known. */
  covered(g, w, h) {
    const d = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer); let l = w, r = -1, u = h, o = -1; for (let j = 0, i = 0; j < h; j++) for (let e = 0; e < w; e++, i++) if (d[i] >>> 24) { if (e < l) l = e; if (e > r) r = e; if (j < u) u = j; if (j > o) o = j; } if (r < 0) return null;
    let p = 1, q = 7; for (let j = u; j <= o; j++) for (let i = j * w + l, n = j * w + r; i <= n; i++) { p = Math.imul(p ^ d[i], 16777619); p ^= p >>> 15; q = Math.imul(q + d[i], 0x5bd1e995); q ^= q >>> 13; } return { x: l, y: u, w: r - l + 1, h: o - u + 1, sum: `${r - l} ${o - u} ${p} ${q}` };
  },
  /** For the atlas: only what is really covered. Box in pixels around the thing's own zero, with the empty edge. */
  picture({ id, state, m, tint, one }) {
    const { stage, a } = this, b = stage.bounds(id, state, m, true); if (!b || !(b[2] > b[0]) || !(b[3] > b[1])) return {}; const x = Math.floor(b[0]) - 1, y = Math.floor(b[1]) - 1, w = Math.min(2000, Math.ceil(b[2]) + 1 - x), h = Math.min(2000, Math.ceil(b[3]) + 1 - y);
    a.width = w; a.height = h; const g = a.getContext('2d', { willReadFrequently: true }); stage.draw(g, id, state, [m[0], m[1], m[2], m[3], m[4] - x, m[5] - y], tint, one); const k = this.covered(g, w, h); return k ? { bitmap: this.cut(a, k.x, k.y, k.w, k.h, 1), box: [x + k.x - 1, y + k.y - 1, k.w + 2, k.h + 2], sum: k.sum } : {};
  },
  /** A part of the screen at exactly its pixels. `see`: only what lies in this box of pixels [left, top, right, bottom], else all of it. */
  sheet({ id, state, m, tint, one, see }) {
    const { stage, a } = this; let b = stage.bounds(id, state, m, true); if (b) { b = b.map((v, i) => i < 2 ? Math.floor(v) - 1 : Math.ceil(v) + 1); if (see) b = [Math.max(see[0], b[0]), Math.max(see[1], b[1]), Math.min(see[2], b[2]), Math.min(see[3], b[3])]; } if (!b || b[2] <= b[0] || b[3] <= b[1]) return {};
    const w = b[2] - b[0], h = b[3] - b[1]; a.width = w; a.height = h; const g = a.getContext('2d', { willReadFrequently: true }); stage.cull = [0, 0, w, h]; try { stage.draw(g, id, state, [m[0], m[1], m[2], m[3], m[4] - b[0], m[5] - b[1]], tint, one); } finally { stage.cull = null; }
    const big = w * h > 3e5, k = big ? this.covered(g, w, h) : { x: 0, y: 0, w, h }; return k ? { bitmap: this.cut(a, k.x, k.y, k.w, k.h, 0), box: [b[0] + k.x, b[1] + k.y, k.w, k.h] } : {};
  },
  /** A window on a clip, w x h pixels. `fit`: a shape stretched over this box [x, y, w, h]; `wrap`: words of a field in lines of another width. */
  piece({ id, state, m, tint, one, w, h, fit, wrap, keep, k: edge }) {
    const { stage, a } = this; a.width = w; a.height = h; const g = a.getContext('2d', { willReadFrequently: true }); let f = null, box = null; if (keep) return this.pane(g, id, fit, keep, edge, w, h); if (fit) { const o = stage.bounds(id, {}, [1, 0, 0, 1, 0, 0], false), kx = fit[2] / (o[2] - o[0]), ky = fit[3] / (o[3] - o[1]); m = [kx, 0, 0, ky, fit[0] - o[0] * kx, fit[1] - o[1] * ky]; } if (wrap) { f = stage.field(wrap.id); box = f.box; f.box = [box[0], box[0] + wrap.width * 20, box[2], box[2] + 6000]; }
    stage.cull = [0, 0, w, h]; try { stage.draw(g, id, state, m, tint, one); } finally { stage.cull = null; if (f) f.box = box; } const k = this.covered(g, w, h); return k ? { bitmap: this.cut(a, k.x, k.y, k.w, k.h, 0), box: [k.x, k.y, k.w, k.h] } : {};
  },
  /** A box stretched only in its middle: its edges `keep` (in its units) stay `k` times as large. Nine parts, cut at whole pixels. */
  pane(g, id, [X, Y, W, H], [l, t, r, b], k, w, h) {
    const { stage, a } = this, o = stage.bounds(id, {}, [1, 0, 0, 1, 0, 0], false), cut = (from, to, at, size, lo, hi) => { const p = [at, Math.round(at + lo * k), Math.round(at + size - hi * k), at + size], u = [from, from + lo, to - hi, to]; return [0, 1, 2].map(i => { const s = i === 1 ? (p[2] - p[1]) / (u[2] - u[1]) : k; return [p[i], p[i + 1], s, i === 0 ? p[1] - u[1] * k : i === 1 ? p[1] - u[1] * s : p[2] - u[2] * k]; }); };
    for (const [x, x2, sx, dx] of cut(o[0], o[2], X, W, l, r)) for (const [y, y2, sy, dy] of cut(o[1], o[3], Y, H, t, b)) { if (x2 <= x || y2 <= y) continue; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x, y, x2 - x, y2 - y); g.clip(); stage.draw(g, id, {}, [sx, 0, 0, sy, dx, dy], null, k); g.restore(); }
    const c = this.covered(g, w, h); return c ? { bitmap: this.cut(a, c.x, c.y, c.w, c.h, 0), box: [c.x, c.y, c.w, c.h] } : {};
  },
  ground({ id, state, m, one, side }) { const { stage, a } = this; a.width = a.height = side; stage.draw(a.getContext('2d', { willReadFrequently: true }), id, state, m, null, one); const r = { bitmap: this.cut(a, 0, 0, side, side, 0), box: [0, 0, side, side] }; stage.forget(2e5); a.width = a.height = 16; return r; },
  /** Memory held here in pixels: glow kept, masks, pictures of the file. */
  held() { const n = l => [...l].reduce((s, c) => s + c.width * c.height, 0), { stage } = this; return { sheets: n(stage.sheets.values()), masks: n(stage.shapes.values()) + n([...stage.spare.values()].flat()), images: n(stage.images.values()), canvas: n([this.a]) }; },
};
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  importScripts('swf.js', 'letters.js', 'stage.js'); let last = Promise.resolve();
  onmessage = ({ data: j }) => { last = last.then(async () => { try { if (j.bytes) { await Painter.open(j.bytes); return postMessage({ n: j.n }); } if (j.order === 'tidy') return Painter.stage.free(); if (j.order === 'held') return postMessage({ n: j.n, held: Painter.held() }); const r = await Painter.work(j); r.n = j.n; postMessage(r, r.bitmap ? [r.bitmap.data.buffer] : []); } catch (e) { postMessage({ n: j.n, error: String(e?.stack || e) }); } }); };
}
