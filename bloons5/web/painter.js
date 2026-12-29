// Draws pictures from the player's file away from the page: as a worker, so that drawing never holds up the moving picture; without workers in the page itself, in small bites. web/brush.js gives it its work.
'use strict';
const Painter = {
  async open(bytes) { try { await Stage.quick(await (await fetch(Painter.LIGHT)).arrayBuffer()); } catch { } this.game = Swf.open(bytes); this.stage = new Stage(this.game); this.stage.lazy = true; this.a = new OffscreenCanvas(16, 16); Stage.KEEP = 3e6; },
  /** One job; gives the answer, whose `bitmap` is handed over. */
  async work(j) {
    if (j.film) { await this.stage.ready(j.film); return this.film(j); }
    if (j.base || j.rim) { await this.stage.ready(...(j.base || j.rim).map(c => c.id)); return j.base ? this.base(j) : this.rim(j); }
    /* Pictures for later: nothing waits for them. */ if (j.load) { this.stage.ready(j.load); return {}; } await this.stage.ready(...(j.ground ? this.game.part(j.id).frames[j.state.frame - 1].map(c => c.id) : [j.id]), ...Stage.guests(j.state));
    return j.tiles ? this.tiles(j) : j.piece ? this.piece(j) : j.ground ? this.ground(j) : j.sheet ? this.sheet(j) : this.picture(j);
  },
  /**
   * Cuts w x h at x, y out of canvas `c`, with `edge` empty pixels around: plain pixels, multiplied by their transparency here. Not a bitmap: iPhones hand those to the
   * graphics card in another way than other browsers, and see-through white came out solid (tests/web-seethrough.js).
   */
  S: 64,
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
  picture({ id, state, m, tint, one, see, thrift, split, sparse, reach, off }) {
    const { stage, a } = this, b = stage.bounds(id, state, m, true); if (b && see) { b[0] = Math.max(b[0], 0); b[1] = Math.max(b[1], 0); b[2] = Math.min(b[2], see[0]); b[3] = Math.min(b[3], see[1]); } if (!b || !(b[2] > b[0]) || !(b[3] > b[1])) return {}; const x = Math.floor(b[0]) - 1, y = Math.floor(b[1]) - 1, most = see ? 4096 : 2000, W = Math.ceil(b[2]) + 1 - x, H = Math.ceil(b[3]) + 1 - y, w = Math.min(most, W), h = Math.min(most, H); if (reach && !see && (W > most || H > most)) return this.parts({ id, state, m, tint, one, reach, off }, x, y, W, H);
    a.width = w; a.height = h; const g = a.getContext('2d', { willReadFrequently: true }); stage.draw(g, id, state, [m[0], m[1], m[2], m[3], m[4] - x, m[5] - y], tint, one); const k = this.covered(g, w, h); if (!k) return {}; if (sparse) { const l = this.islands(g, w, k); if (l) return { tiles: l.map(q => { const t = this.cut(a, q[0], q[1], q[2], q[3], 1), d = new Uint32Array(t.data.buffer); let p = 1, u = 7; for (let i = 0; i < d.length; i++) { p = Math.imul(p ^ d[i], 16777619); p ^= p >>> 15; u = Math.imul(u + d[i], 0x5bd1e995); u ^= u >>> 13; } t.box = [x + q[0] - 1, y + q[1] - 1, q[2] + 2, q[3] + 2]; t.sum = `${q[2]} ${q[3]} ${p} ${u} part`; return t; }) }; } if (split && k.w * k.h > 1.5e4) { const l = this.split(a, k.x, k.y, k.x + k.w, k.y + k.h, off); for (const t of l) { t.box[0] += x; t.box[1] += y; t.within = true; } return { tiles: l }; } const o = { bitmap: this.cut(a, k.x, k.y, k.w, k.h, 1), box: [x + k.x - 1, y + k.y - 1, k.w + 2, k.h + 2], sum: k.sum }; if (!thrift) return o;
    for (const f of [8, 4, 2]) { /* With an empty edge at the coarse size, and a whole number of coarse pixels. */ if (k.w < f * 4 || k.h < f * 4) continue; const W = Math.ceil(k.w / f) * f, H = Math.ceil(k.h / f) * f, t = this.coarser(this.cut(a, k.x, k.y, W, H, f), f); if (t) return { bitmap: t, box: [x + k.x - f, y + k.y - f, W + 2 * f, H + 2 * f], sum: k.sum + '/' + f }; } return o;
  },
  /**
   * A picture that is mostly air (the propellers of a blimp, sparks) as the few boxes in which something is: cut only along rows and columns that are wholly empty, so that nothing is ever cut through.
   * Boxes [x, y, w, h], or null when that saves less than a quarter.
   */
  islands(g, W, k) {
    if (k.w * k.h < 3000) return null; const d = new Uint32Array(g.getImageData(k.x, k.y, k.w, k.h).data.buffer), w = k.w, GAP = 4, out = [];
    const cut = (x0, y0, x1, y1, deep) => {
      const col = new Uint8Array(x1 - x0), row = new Uint8Array(y1 - y0); for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) if (d[i] >>> 24) { col[x - x0] = 1; row[y - y0] = 1; }
      const runs = (l, from) => { const r = []; let a = -1, last = -1; for (let i = 0; i < l.length; i++) if (l[i]) { if (a < 0) a = i; else if (i - last > GAP) { r.push([from + a, from + last + 1]); a = i; } last = i; } if (a >= 0) r.push([from + a, from + last + 1]); return r; };
      const X = runs(col, x0), Y = runs(row, y0); if (!X.length) return; const lost = r => r.length < 2 ? 0 : 1 - r.reduce((s, q) => s + q[1] - q[0], 0) / (r.at(-1)[1] - r[0][0]);
      if (deep > 5 || X.length < 2 && Y.length < 2) { out.push([k.x + X[0][0], k.y + Y[0][0], X.at(-1)[1] - X[0][0], Y.at(-1)[1] - Y[0][0]]); return; }
      if (lost(X) >= lost(Y)) for (const q of X) cut(q[0], Y[0][0], q[1], Y.at(-1)[1], deep + 1); else for (const q of Y) cut(X[0][0], q[0], X.at(-1)[1], q[1], deep + 1);
    }; cut(0, 0, k.w, k.h, 0); return out.length > 1 && out.length <= 24 && out.reduce((s, q) => s + (q[2] + 2) * (q[3] + 2), 0) < (k.w + 2) * (k.h + 2) * .75 ? out : null;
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
  /**
   * How a moving part of a map is best kept: {looks, frames} when its frames are made of few pictures that move, turn or fade ({id, state, m, one, res, see} each; a frame is a list of look, x, y, a, b, c, d, opacity in units of the stage), or {} when whole frames take less room.
   * `film`: the clip, `m` where it stands, in pixels; `fine`: how much finer things are kept that move. `local` in the answer: it is small, and everything counts from its own zero, so that all of its kind on the map share it.
   */
  film({ film: id, m, w, h, one, fine, alone: single, loose, reach: far }) {
    const { stage, game } = this, all = game.part(id).frames, looks = new Map(), frames = [], at = v => Math.max(0, v), seen = new Set(), size = l => Math.max(Math.hypot(l[0], l[1]), Math.hypot(l[2], l[3])), content = l => JSON.stringify(l.map(c => [c.id, c.m, c.colours, c.effects, c.ratio, c.clip]));
    const only = (l, on, f, own) => { const kids = {}; for (const c of l) if (!on.includes(c)) kids[c.depth] = { hide: true }; else if (own) kids[c.depth] = { alpha: 1 }; return { frame: f, kids }; };
    /* What a mask cuts away does not count. */ const reach = (n, m) => { const l = all[n]; let past = 0; return l.length && l.every(c => c.clip ? (past = Math.max(past, c.clip), true) : c.depth <= past) ? stage.visible(id, { frame: n + 1 }, m) : stage.bounds(id, { frame: n + 1 }, m, true); };
    let box = null, whole = 0, local = false, blend = false; for (let n = 0; n < all.length; n++) box = Stage.join(box, reach(n, m)); if (!box) return { looks: [], frames: all.map(() => []) };
    if (loose || !single && box[2] - box[0] < 1900 && box[3] - box[1] < 1900 && (box[2] - box[0]) * (box[3] - box[1]) < w * h * .4) { local = true; m = [m[0], m[1], m[2], m[3], 0, 0]; } const see = local ? null : [w, h], area = b => !b ? 0 : local ? (b[2] - b[0]) * (b[3] - b[1]) : at(Math.min(w, b[2]) - at(b[0])) * at(Math.min(h, b[3]) - at(b[1]));
    for (const [n, l] of all.entries()) {
      if (l.some(c => c.blend > 1 && !(far && c.blend === 13))) { blend = true; break; } const key = content(l); if (!seen.has(key)) { seen.add(key); whole += area(reach(n, m)); } const out = []; frames.push(out); let past = 0;
      for (const c of l) {
        if (c.depth <= past) continue; if (c.clip) { /* A mask and all that it cuts are one picture. */ past = c.clip; const inner = l.filter(o => o.depth >= c.depth && o.depth <= past), k = 'mask ' + content(inner); let o = looks.get(k); if (!o) looks.set(k, o = { still: true, res: one, job: { id, state: only(l, inner, n + 1), m, one, see } }); out.push([o]); continue; }
        const u = [c.m[0], c.m[1], c.m[2], c.m[3], c.m[4] / 20, c.m[5] / 20], M = [m[0] * u[0] + m[2] * u[1], m[1] * u[0] + m[3] * u[1], m[0] * u[2] + m[2] * u[3], m[1] * u[2] + m[3] * u[3], m[0] * u[4] + m[2] * u[5] + m[4], m[1] * u[4] + m[3] * u[5] + m[5]], dyed = c.colours && (c.colours.m.some((v, i) => i < 3 && v !== 1) || c.colours.a.some(v => v)), alpha = !dyed && c.colours ? Math.min(1, at(c.colours.m[3])) : 1, light = c.effects?.some(e => e.kind === 6 || e.passes && (e.kind !== 1 || e.bx > 1 || e.by > 1)) || dyed;
        const S = size(u), thin = Math.min(Math.hypot(u[0], u[1]), Math.hypot(u[2], u[3])); if (!S || !alpha) continue; const free = !light && thin / S > .6, k = `${c.id} ${c.ratio || 0} ${c.blend === 13 ? 'mix' : ''} ${light ? JSON.stringify([c.effects, dyed && c.colours]) : ''}`, q = free ? 1.15 ** Math.ceil(Math.log(S) / Math.log(1.15) - .03) : 1, L = free ? '' + q.toFixed(3) : u.slice(0, 4).map(v => v.toFixed(3)).join(); let o = looks.get(k + '|' + L); if (!o) looks.set(k + '|' + L, o = { free, q, light, dyed, c, l, f: n + 1, spots: new Map(), top: 0 }); o.top = Math.max(o.top, alpha); o.spots.set(M.map(v => v.toFixed(3)).join(), M); out.push([o, M, alpha]);
      }
    }
    const list = []; let parts = 0; if (!blend) for (const o of looks.values()) {
      if (!o.job) {
        const { c } = o, f = one * fine, state = game.part(c.id)?.morph ? { ratio: c.ratio || 0 } : {}, lone = only(o.l, [c], o.f, !o.dyed); o.still = o.spots.size === 1;
        if (o.still) { o.job = o.light ? { id, state: lone, m, one, see } : { id: c.id, state, m: [...o.spots.values()][0], one, see }; o.res = one; } else if (o.light) { const x = c.m[4] / 20, y = c.m[5] / 20; o.job = { id, state: lone, m: [f, 0, 0, f, -x * f, -y * f], one: f }; o.res = f; } else { const z = o.free ? f * o.q : f, u = o.free ? [1, 0, 0, 1] : c.m; o.job = { id: c.id, state, m: [u[0] * z, u[1] * z, u[2] * z, u[3] * z, 0, 0], one: f }; o.res = z; }
      }
      const b = stage.bounds(o.job.id, o.job.state, o.job.m, true); parts += o.still ? area(b) : b ? (b[2] - b[0]) * (b[3] - b[1]) : 0; if (!far && !o.still && b && (b[2] - b[0] > 1990 || b[3] - b[1] > 1990)) parts = Infinity; o.n = list.length; list.push({ ...o.job, res: o.res, thrift: true, split: !o.free || !!far, mix: o.c?.blend === 13, /* Soft light that is there for a thirtieth of a second. */ off: far && o.light ? 6 / Math.max(.2, o.top) : undefined, reach: far && !o.job.see ? [far[0] * 3, far[1] * 3] : undefined });
    }
    if (blend || !far && parts > whole * .8 || list.length > 600) return { local };
    return { local, looks: list, frames: frames.map(l => l.flatMap(([o, M, alpha]) => { if (!M) return [o.n, 0, 0, 1, 0, 0, 1, 1]; if (o.still) return [o.n, 0, 0, 1, 0, 0, 1, alpha]; const X = o.free ? M : m; return [o.n, M[4] / one, M[5] / one, X[0] / one, X[1] / one, X[2] / one, X[3] / one, alpha]; })) };
  },
  /**
   * The same pixels `f` times coarser if nobody can tell: made large again as the graphics card does it, no value may be off by more than 3 of 255. Soft light passes, anything with an edge does not. `t`: {width, height, data}; `pad`: pixels around that belong to it.
   */
  /** A picture too large for one canvas, drawn part by part. Only what can lie on the field: no more than the field's size to each side of its zero. */
  parts({ id, state, m, tint, one, reach, off }, x, y, W, H) {
    const { stage, a } = this, S = 1024, E = 8, X = Math.ceil(reach[0] * one), Y = Math.ceil(reach[1] * one), x1 = Math.min(x + W, X), y1 = Math.min(y + H, Y), out = []; x = Math.max(x, -X); y = Math.max(y, -Y);
    for (let v = y; v < y1; v += S) for (let u = x; u < x1; u += S) {
      a.width = a.height = S + 2 * E; const g = a.getContext('2d', { willReadFrequently: true }); stage.cull = [0, 0, S + 2 * E, S + 2 * E]; try { stage.draw(g, id, state, [m[0], m[1], m[2], m[3], m[4] - u + E, m[5] - v + E], tint, one); } finally { stage.cull = null; }
      for (const t of this.split(a, E, E, E + S, E + S, off)) { t.box[0] += u - E; t.box[1] += v - E; t.within = true; out.push(t); }
    }
    return out.length ? { tiles: out } : {};
  },
  coarser(t, f, off = 3) {
    const W = Math.ceil(t.width / f), H = Math.ceil(t.height / f), o = new Uint8Array(W * H * 4), { data: d, width: w, height: h } = t;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { let s = 0; for (let j = y * f; j < Math.min(h, y * f + f); j++) for (let i = x * f; i < Math.min(w, x * f + f); i++) s += d[(j * w + i) * 4 + c]; o[(y * W + x) * 4 + c] = Math.round(s / f / f); }
    for (let y = 0; y < h; y++) { const v = (y + .5) / f - .5, j = Math.floor(v), q = v - j, a = Math.max(0, j) * W, b = Math.min(H - 1, j + 1) * W; for (let x = 0; x < w; x++) { const u = (x + .5) / f - .5, i = Math.floor(u), p = u - i, l = Math.max(0, i), r = Math.min(W - 1, i + 1), n = (y * w + x) * 4; for (let c = 0; c < 4; c++) if (Math.abs((o[(a + l) * 4 + c] * (1 - p) + o[(a + r) * 4 + c] * p) * (1 - q) + (o[(b + l) * 4 + c] * (1 - p) + o[(b + r) * 4 + c] * p) * q - d[n + c]) > off) return null; } }
    return { width: W, height: H, data: o };
  },
  /** Several clips on one ground, w x h pixels. */
  base({ base, w, h, one }) { const { stage, a } = this; a.width = w; a.height = h; const g = a.getContext('2d', { willReadFrequently: true }); stage.cull = [0, 0, w, h]; try { for (const c of base) stage.draw(g, c.id, { frame: 1 }, c.m, null, one); } finally { stage.cull = null; } const r = { bitmap: this.cut(a, 0, 0, w, h, 0) }; stage.forget(2e5); a.width = a.height = 16; return r; },
  /** A clip on w x h pixels in tiles, each with its neighbours' pixels around it (`edge` of its own pixels), coarser where nobody can tell; empty ones are left out, and those already sent for this map (`tiles`: its number) come without their pixels. */
  tiles({ tiles, id, state, m, one, w, h }) {
    const { stage, a, S } = this, out = []; let b = stage.bounds(id, state, m, true); if (!b) return { tiles: out }; b = [Math.max(0, Math.floor(b[0]) - 1), Math.max(0, Math.floor(b[1]) - 1), Math.min(w, Math.ceil(b[2]) + 1), Math.min(h, Math.ceil(b[3]) + 1)]; if (b[2] <= b[0] || b[3] <= b[1]) return { tiles: out }; if (this.token !== tiles) { this.token = tiles; this.sent = new Set(); }
    a.width = w; a.height = h; const g = a.getContext('2d', { willReadFrequently: true }); stage.cull = [0, 0, w, h]; try { stage.draw(g, id, state, m, null, one); } finally { stage.cull = null; }
    for (const t of this.split(a, Math.floor(b[0] / S) * S, Math.floor(b[1] / S) * S, b[2], b[3])) { if (this.sent.has(t.sum)) t.data = null; else this.sent.add(t.sum); out.push(t); }
    return { tiles: out };
  },
  /** What is drawn on `a` between these pixels, in tiles; empty ones are left out. */
  split(a, x0, y0, x1, y1, off) {
    const S = this.S, out = [], w = a.width, h = a.height; for (let y = y0; y < y1; y += S) for (let x = x0; x < x1; x += S) {
      const W = Math.min(S, w - x), H = Math.min(S, h - y); let t = null, f = 1; if (W === S && H === S) for (const q of [8, 4, 2]) if (t = this.coarser(this.cut(a, x, y, S, S, q), q, off)) { f = q; break; } t ||= this.cut(a, x, y, W, H, 1);
      const d = new Uint32Array(t.data.buffer); let p = 1, q = 7, any = 0; for (let i = 0; i < d.length; i++) { const v = d[i]; any |= v; p = Math.imul(p ^ v, 16777619); p ^= p >>> 15; q = Math.imul(q + v, 0x5bd1e995); q ^= q >>> 13; } if (!any) continue; t.box = [x, y, W, H]; t.sum = `${t.width} ${t.height} ${p} ${q}`; out.push(t);
    }
    return out;
  },
  /** The outline of several clips together, with the light of clip `like` (assets.effects.SelectedEffect). */
  rim({ rim, like, m, one }) {
    const { game } = this; if (!game.made) { const { part, tag } = game; game.made = new Map(); game.part = id => game.made.get(id) || part(id); game.tag = id => game.made.has(id) ? { c: 39 } : tag(id); this.next = 70000; } const A = this.next++, B = this.next++, kids = {}, clip = l => ({ frames: [l], labels: {}, scripts: {} });
    game.made.set(A, clip(rim.map((c, i) => { const x = Math.cos(c.turn), y = Math.sin(c.turn); kids[i + 1] = { frame: c.frame }; return { depth: i + 1, id: c.id, m: [x, y, -y, x, 0, 0], born: 1, key: 1 }; }))); game.made.set(B, clip([{ depth: 1, id: A, m: [1, 0, 0, 1, 0, 0], born: 1, key: 1, effects: game.part(like).frames[0][0].effects }]));
    try { return this.picture({ id: B, state: { frame: 1, kids: { 1: { frame: 1, kids } } }, m, tint: null, one }); } finally { game.made.delete(A); game.made.delete(B); }
  },
  ground({ id, state, m, one, side }) { const { stage, a } = this; a.width = a.height = side; stage.draw(a.getContext('2d', { willReadFrequently: true }), id, state, m, null, one); const r = { bitmap: this.cut(a, 0, 0, side, side, 0), box: [0, 0, side, side] }; stage.forget(2e5); a.width = a.height = 16; return r; },
  /** Memory held here in pixels: glow kept, masks, pictures of the file. */
  held() { const n = l => [...l].reduce((s, c) => s + c.width * c.height, 0), { stage } = this; return { sheets: n(stage.sheets.values()), masks: n(stage.shapes.values()) + n([...stage.spare.values()].flat()), images: n(stage.images.values()), canvas: n([this.a]) }; },
};
Painter.LIGHT = new URL('light.wasm', typeof document === 'undefined' ? self.location.href : document.currentScript.src).href;
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  importScripts('swf.js', 'letters.js', 'stage.js'); let last = Promise.resolve();
  onmessage = ({ data: j }) => { last = last.then(async () => { try { if (j.bytes) { await Painter.open(j.bytes); return postMessage({ n: j.n }); } if (j.order === 'tidy') return Painter.stage.free(); if (j.order === 'held') return postMessage({ n: j.n, held: Painter.held() }); const r = await Painter.work(j); r.n = j.n; postMessage(r, r.bitmap ? [r.bitmap.data.buffer] : r.tiles ? r.tiles.filter(t => t.data).map(t => t.data.buffer) : []); } catch (e) { postMessage({ n: j.n, error: String(e?.stack || e) }); } }); };
}
