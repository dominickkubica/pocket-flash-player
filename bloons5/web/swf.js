// Reads the player's own game file: pictures, shapes and clips. Nothing of the game is stored in this project.
'use strict';
const Swf = (() => {
  const u16 = (b, p) => b[p] | b[p + 1] << 8, u32 = (b, p) => (b[p] | b[p + 1] << 8 | b[p + 2] << 16 | b[p + 3] << 24) >>> 0;
  class Bits {
    constructor(b, p) { this.b = b; this.t = p * 8; }
    u(n) { let v = 0; while (n > 0) { const r = this.t & 7, k = Math.min(8 - r, n); v = v * 2 ** k + (this.b[this.t >> 3] >> 8 - r - k & (1 << k) - 1); this.t += k; n -= k; } return v; }
    s(n) { const v = this.u(n); return n && v >= 2 ** (n - 1) ? v - 2 ** n : v; }
    get p() { return this.t + 7 >> 3; }
    set p(v) { this.t = v * 8; }
    byte() { const v = this.b[this.p]; this.p++; return v; }
    word() { const p = this.p; this.p = p + 2; return u16(this.b, p); }
    rect() { this.p = this.p; const n = this.u(5), r = [this.s(n), this.s(n), this.s(n), this.s(n)]; this.p = this.p; return r; }
    // [a, b, c, d, x, y]: x' = a x + c y + x, y' = b x + d y + y
    matrix() {
      this.p = this.p; let a = 1, d = 1, b = 0, c = 0, n;
      if (this.u(1)) { n = this.u(5); a = this.s(n) / 65536; d = this.s(n) / 65536; }
      if (this.u(1)) { n = this.u(5); b = this.s(n) / 65536; c = this.s(n) / 65536; }
      n = this.u(5); const m = [a, b, c, d, this.s(n), this.s(n)]; this.p = this.p; return m;
    }
    colour(alpha) { const r = this.byte(), g = this.byte(), b = this.byte(); return [r, g, b, alpha ? this.byte() / 255 : 1]; }
    // Factors and offsets for red, green, blue, alpha.
    colours() {
      this.p = this.p; const add = this.u(1), mul = this.u(1), n = this.u(4), four = f => [f(), f(), f(), f()];
      const m = mul ? four(() => this.s(n) / 256) : [1, 1, 1, 1], a = add ? four(() => this.s(n)) : [0, 0, 0, 0]; this.p = this.p; return { m, a };
    }
    text() { let p = this.p, s = ''; while (this.b[p]) s += String.fromCharCode(this.b[p++]); this.p = p + 1; return s; }
  }
  const head = b => 8 + Math.ceil((5 + 4 * (b[8] >> 3)) / 8) + 4;
  function* tags(b, p = head(b), end = b.length) {
    while (p < end) { const h = u16(b, p); p += 2; let l = h & 63; if (l === 63) { l = u32(b, p); p += 4; } yield { c: h >> 6, p, e: p + l }; p += l; if (!(h >> 6)) break; }
  }
  /** The file without what a painter never looks at (sounds, scripts, their names): a quarter less in every worker. */
  function lean(b) { const from = head(b), l = [b.subarray(0, from)]; let n = from; for (const t of tags(b)) { if ([14, 15, 18, 19, 45, 72, 77, 82].includes(t.c)) continue; const h = [t.c << 6 & 255 | 63, t.c >> 2, 0, 0, 0, 0]; const s = t.e - t.p; for (let i = 0; i < 4; i++) h[2 + i] = s >>> i * 8 & 255; l.push(Uint8Array.from(h), b.subarray(t.p, t.e)); n += 6 + s; } const o = new Uint8Array(n); let p = 0; for (const q of l) { o.set(q, p); p += q.length; } return o; }
  async function inflate(data) {
    const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer());
  }

  /** Edges {a, c, z, f0, f1, l} to layers: fills in their order, then lines. */
  function build(edges, fills, lines, layers = []) {
    // Joins edges end to start.
    const runs = (list, closed) => {
      const key = p => p[0] + ',' + p[1], out = [];
      if (!closed) { let c = null; for (const e of list) { if (!c || c.end !== key(e.a)) out.push(c = { p: [e.a], end: '' }); c.p.push(e.c ? [...e.c, ...e.z] : e.z); c.end = key(e.z); } return out.map(o => o.p); }
      const from = new Map(); for (const e of list) (from.get(key(e.a)) || from.set(key(e.a), []).get(key(e.a))).push(e);
      const used = new Set();
      for (const s of list) { if (used.has(s)) continue; let e = s; const p = [s.a]; while (e && !used.has(e)) { used.add(e); p.push(e.c ? [...e.c, ...e.z] : e.z); e = (from.get(key(e.z)) || []).find(q => !used.has(q)); } out.push(p); }
      return out;
    };
    const by = new Map(), put = (k, e) => (by.get(k) || by.set(k, []).get(k)).push(e);
    for (const e of edges) { if (e.f1) put(e.f1, e); if (e.f0) put(e.f0, { a: e.z, z: e.a, c: e.c }); }
    // Where two solid fills touch, a hair of one of them lies underneath, so that nothing shines through between their soft edges.
    const solid = f => f && (f.colour ? f.colour[3] === 1 : f.gradient && f.stops.every(s => s[1][3] === 1)), seams = new Map(); for (const e of edges) if (e.f0 && e.f1 && e.f0 !== e.f1 && !e.l && solid(fills[e.f0 - 1]) && solid(fills[e.f1 - 1])) (seams.get(e.f1) || seams.set(e.f1, []).get(e.f1)).push(e);
    for (const [k, l] of seams) layers.push({ seam: fills[k - 1], path: runs(l, false) });
    [...by.keys()].sort((p, q) => p - q).forEach(k => layers.push({ fill: fills[k - 1], path: runs(by.get(k), true) }));
    const st = new Map(); for (const e of edges) if (e.l) (st.get(e.l) || st.set(e.l, []).get(e.l)).push(e);
    [...st.keys()].sort((p, q) => p - q).forEach(k => layers.push({ line: lines[k - 1], path: runs(st.get(k), false) }));
    return layers;
  }
  /** Things seen in the file that this reader takes simpler than the original. */
  const odd = new Set();
  /** Shape: list of layers {fill|line, path}; a path is a flat list of closed or open runs [x, y, (cx, cy, x, y)...] in twips. */
  function shape(b, t) {
    const v = { 2: 1, 22: 2, 32: 3, 83: 4 }[t.c], r = new Bits(b, t.p + 2), bounds = r.rect(), alpha = v > 2;
    if (v === 4) { r.rect(); r.byte(); }
    const count = () => { const n = r.byte(); return n === 255 && v > 1 ? r.word() : n; };
    const fill = () => {
      const k = r.byte(); if (k === 0) return { colour: r.colour(alpha) };
      if (k === 16 || k === 18 || k === 19) { const m = r.matrix(), h = r.byte(), n = h & 15, stops = []; if (h >> 4) odd.add('gradient spread ' + (h >> 6) + ' mix ' + (h >> 4 & 3)); for (let i = 0; i < n; i++) stops.push([r.byte() / 255, r.colour(alpha)]); /* Several colours at the very end: Flash goes on with the first of them, a canvas with the last. */ while (stops.length > 1 && stops.at(-2)[0] === 1) stops.pop(); const focus = k === 19 ? (r.word() << 16 >> 16) / 256 : 0; return { gradient: k === 16 ? 'linear' : 'radial', m, stops, focus }; }
      if (k >= 64 && k <= 67) return { bitmap: r.word(), m: r.matrix(), repeat: !(k & 1), smooth: k < 66 };
      throw Error('fill type ' + k);
    };
    const line = () => {
      const w = r.word(); if (v < 4) return { width: w, colour: r.colour(alpha) };
      const a = r.byte(), f = r.byte(), join = a >> 4 & 3, limit = join === 2 ? r.word() / 256 : 0;
      return a & 8 ? { width: w, fill: fill(), cap: a >> 6, join, limit } : { width: w, colour: r.colour(true), cap: a >> 6, join, limit };
    };
    const styles = () => [Array.from({ length: count() }, fill), Array.from({ length: count() }, line)];
    let [fills, lines] = styles(), nf = r.u(4), nl = r.u(4), x = 0, y = 0, f0 = 0, f1 = 0, ls = 0;
    const layers = []; let edges = [];
    const flush = () => { build(edges, fills, lines, layers); edges = []; };
    for (;;) {
      if (r.u(1)) {
        const straight = r.u(1), n = r.u(4) + 2, a = [x, y]; let c = null;
        if (straight) { if (r.u(1)) { x += r.s(n); y += r.s(n); } else if (r.u(1)) y += r.s(n); else x += r.s(n); }
        else { const cx = x + r.s(n), cy = y + r.s(n); c = [cx, cy]; x = cx + r.s(n); y = cy + r.s(n); }
        edges.push({ a, c, z: [x, y], f0, f1, l: ls }); continue;
      }
      const f = r.u(5); if (!f) break;
      if (f & 1) { const n = r.u(5); x = r.s(n); y = r.s(n); }
      if (f & 2) f0 = r.u(nf); if (f & 4) f1 = r.u(nf); if (f & 8) ls = r.u(nl);
      if (f & 16) { flush(); r.p = r.p; [fills, lines] = styles(); nf = r.u(4); nl = r.u(4); }
    }
    flush(); return { bounds: bounds.map(q => q / 20), layers };
  }


  /** A shape that turns into another: gives the shape for a ratio from 0 to 65535. */
  /** A line that goes around twice (the rings of the beacon) is laid twice in the original, so half clear it is less clear there. */
  const twice = l => { if (!l.line) return [l]; const again = [], path = l.path.map(p => { const n = p.length - 1 >> 1; if (n < 2 || p.length !== 2 * n + 1) return p; for (let i = 1; i <= n; i++) if (p[i].length !== p[i + n].length || p[i].some((v, j) => Math.abs(v - p[i + n][j]) > 1)) return p; if (Math.hypot(p[n].at(-2) - p[0][0], p[n].at(-1) - p[0][1]) > 1) return p; const half = p.slice(0, n + 1); again.push(half); return half; }); return again.length ? [{ line: l.line, path }, { line: l.line, path: again }] : [l]; };
  /** The same line kept as two paths (the falling flakes): also laid twice. */
  const again = l => { if (!l.line || l.path.length < 2) return [l]; const first = [], second = [], seen = new Map(); for (const p of l.path) { const key = p.slice(0, 3).flat().map(v => Math.round(v)).join(), o = seen.get(key); if (o && Math.abs(o.length - p.length) < 2) second.push(p); else { seen.set(key, p); first.push(p); } } return second.length ? [{ ...l, path: first }, { ...l, path: second }] : [l]; };
  function morph(b, t) {
    const v = t.c === 84 ? 2 : 1, r = new Bits(b, t.p + 2), b0 = r.rect(), b1 = r.rect(); if (v === 2) { r.rect(); r.rect(); r.byte(); }
    const after = r.word() + r.word() * 65536 + r.p, count = () => { const n = r.byte(); return n === 255 ? r.word() : n; }, two = f => [f(), f()];
    const fill = () => {
      const k = r.byte(); if (k === 0) return { colour: two(() => r.colour(true)) };
      if (k === 16 || k === 18 || k === 19) { const m = two(() => r.matrix()), n = r.byte() & 15, stops = Array.from({ length: n }, () => two(() => [r.byte() / 255, r.colour(true)])), focus = k === 19 ? two(() => (r.word() << 16 >> 16) / 256) : [0, 0]; return { gradient: k === 16 ? 'linear' : 'radial', m, stops, focus }; }
      if (k >= 64 && k <= 67) return { bitmap: r.word(), m: two(() => r.matrix()), repeat: !(k & 1), smooth: k < 66 }; throw Error('fill type ' + k);
    };
    const line = () => { const w = two(() => r.word()); if (v < 2) return { width: w, colour: two(() => r.colour(true)) }; const a = r.byte(); r.byte(); const join = a >> 4 & 3, limit = join === 2 ? r.word() / 256 : 0; return a & 8 ? { width: w, fill: fill(), cap: a >> 6, join, limit } : { width: w, colour: two(() => r.colour(true)), cap: a >> 6, join, limit }; };
    const fills = Array.from({ length: count() }, fill), lines = Array.from({ length: count() }, line);
    const read = (from, styled) => {
      const q = new Bits(b, from), nf = q.u(4), nl = q.u(4), out = []; let x = 0, y = 0, f0 = 0, f1 = 0, l = 0;
      for (;;) {
        if (q.u(1)) { const straight = q.u(1), n = q.u(4) + 2, a = [x, y]; let c = null; if (straight) { if (q.u(1)) { x += q.s(n); y += q.s(n); } else if (q.u(1)) y += q.s(n); else x += q.s(n); } else { const cx = x + q.s(n), cy = y + q.s(n); c = [cx, cy]; x = cx + q.s(n); y = cy + q.s(n); } out.push({ a, c, z: [x, y], f0, f1, l }); continue; }
        const f = q.u(5); if (!f) break; if (f & 1) { const n = q.u(5); x = q.s(n); y = q.s(n); } if (f & 2) f0 = q.u(nf); if (f & 4) f1 = q.u(nf); if (f & 8) l = q.u(nl); if (f & 16) throw Error('new styles in a morph');
      }
      return out;
    };
    const one = read(r.p), other = read(after), n = Math.min(one.length, other.length), made = new Map(), mix = (p, q, k) => p + (q - p) * k, list = (p, q, k) => p.map((w, i) => mix(w, q[i], k)); if (one.length !== other.length) odd.add('morph with uneven edges');
    return { morph: true, bounds: b0.map((w, i) => Math.min(w, b1[i])).map((w, i) => (i % 2 ? Math.max(b0[i], b1[i]) : w) / 20), at(ratio) {
      if (made.has(ratio)) return made.get(ratio); const k = ratio / 65535, mid = e => e.c || [(e.a[0] + e.z[0]) / 2, (e.a[1] + e.z[1]) / 2], style = f => f && (f.colour ? { colour: list(...f.colour, k) } : f.gradient ? { gradient: f.gradient, m: list(...f.m, k), stops: f.stops.map(([p, q]) => [mix(p[0], q[0], k), list(p[1], q[1], k)]), focus: mix(...f.focus, k) } : { ...f, m: list(...f.m, k) });
      const edges = one.slice(0, n).map((e, i) => { const o = other[i]; return { a: list(e.a, o.a, k), z: list(e.z, o.z, k), c: e.c || o.c ? list(mid(e), mid(o), k) : null, f0: e.f0, f1: e.f1, l: e.l }; });
      const o = { bounds: list(b0, b1, k).map(q => q / 20), layers: build(edges, fills.map(style), lines.map(l => ({ width: mix(...l.width, k), cap: l.cap, join: l.join, limit: l.limit, ...style(l.colour ? { colour: l.colour } : null), ...(l.fill ? { fill: style(l.fill) } : {}) }))).flatMap(twice).flatMap(again) }; made.set(ratio, o); return o;
    } };
  }
  /** Button: its pictures {states: 1 up, 2 over, 4 down, 8 hit; depth, id, m, colours}, and as a clip of four frames up, over, down, hit. */
  function button(b, t) {
    const r = new Bits(b, t.p + 5), states = [];
    for (let f; (f = r.byte());) { const o = { states: f & 15, id: r.word(), depth: r.word(), m: r.matrix(), colours: r.colours() }; if (f & 16) o.effects = effects(r); if (f & 32) o.blend = r.byte(); states.push(o); }
    return { button: true, states, labels: {}, frames: [1, 2, 4, 8].map(k => states.filter(s => s.states & k).sort((x, y) => x.depth - y.depth)) };
  }

  /** The soft light, shadows and bevels that a placement asks for; `flags`: 1 inside, 2 knocks out, 4 keeps the thing itself; `passes` of its blur. */
  function effects(r) {
    const long = () => { const v = r.word() + r.word() * 65536; return (v | 0) / 65536; }, short = () => r.word() / 256;
    return Array.from({ length: r.byte() }, () => {
      const kind = r.byte(), e = { kind }; if (kind === 6) { const f = new DataView(r.b.buffer, r.b.byteOffset + r.p, 80); e.matrix = Array.from({ length: 20 }, (_, i) => f.getFloat32(i * 4, true)); r.p = r.p + 80; return e; } if (kind === 4 || kind === 7) { /* A glow or bevel that runs through several colours. */ const n = r.byte(), c = Array.from({ length: n }, () => r.colour(true)); e.stops = c.map(q => [r.byte() / 255, q]); e.bx = long(); e.by = long(); e.angle = long(); e.distance = long(); e.strength = short(); const f = r.byte(); e.inside = !!(f & 128); e.knock = !!(f & 64); e.keep = !!(f & 32); e.top = !!(f & 16); e.passes = f & 15; return e; }
      if (kind > 3) throw Error('effect type ' + kind);
      if (kind !== 1) e.colour = r.colour(true); if (kind === 3) e.shade = r.colour(true); e.bx = long(); e.by = long(); if (kind === 1) { e.passes = r.byte() >> 3; return e; }
      if (kind !== 2) { e.angle = long(); e.distance = long(); } e.strength = short(); const f = r.byte(); e.inside = !!(f & 128); e.knock = !!(f & 64); e.keep = !!(f & 32); e.top = kind === 3 && !!(f & 16); e.passes = f & (kind === 3 ? 15 : 31); return e;
    });
  }

  /** Clip: for each frame the children on show, [{depth, id, m, colours, name}], lowest first. */
  function clip(b, t) {
    const frames = [], now = new Map(), labels = {}, starts = {}; let births = 0;
    for (const { c, p, e } of tags(b, t.p + 4, t.e)) {
      if (c === 1) frames.push([...now.values()].sort((x, y) => x.depth - y.depth).map(o => ({ ...o })));
      else if (c === 28) now.delete(u16(b, p)); else if (c === 5) now.delete(u16(b, p + 2)); else if (c === 43) labels[new Bits(b, p).text()] = frames.length + 1; else if (c === 15) (starts[frames.length + 1] ||= []).push(u16(b, p));
      else if (c === 26 || c === 70) {
        const r = new Bits(b, p), f = r.byte(), g = c === 70 ? r.byte() : 0, depth = r.word(), o = f & 1 ? { ...now.get(depth) } : { m: [1, 0, 0, 1, 0, 0], born: frames.length + 1, key: ++births };
        o.depth = depth; if (g & 8) o.className = r.text(); if (g & 16 && !(f & 2)) throw Error('picture placed by name');
        if (f & 2) o.id = r.word(); if (f & 4) o.m = r.matrix(); if (f & 8) o.colours = r.colours(); if (f & 16) o.ratio = r.word(); if (f & 32) o.name = r.text(); if (f & 64) o.clip = r.word(); if (g & 1) { const from = r.p; o.effects = effects(r); o.effectsAt = [from, r.p]; o.filters = o.effects.length; const e = o.effects[0]; if (e?.kind === 2) o.glow = { colour: e.colour, blur: e.bx, strength: e.strength }; } if (g & 2) o.blend = r.byte(); if (g & 4) o.cached = !!r.byte(); if (g & 32) o.visible = !!r.byte();
        now.set(depth, o);
      }
    }
    return { frames, labels, starts };
  }

  async function bitmap(b, t, tables) {
    const image = async bytes => createImageBitmap(new Blob([bytes]), { colorSpaceConversion: 'none' });
    // Flash writes stray end and start marks into the middle of its JPEG data.
    const clean = d => { const o = []; let s = 0; for (let i = 0; i + 3 < d.length; i++) if (d[i] === 255 && d[i + 1] === 217 && d[i + 2] === 255 && d[i + 3] === 216) { o.push(d.subarray(s, i)); s = i + 4; i += 3; } o.push(d.subarray(s)); const r = new Uint8Array(o.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of o) { r.set(x, p); p += x.length; } return r; };
    if (t.c === 21) return image(clean(b.subarray(t.p + 2, t.e)));
    if (t.c === 6) { const d = b.subarray(t.p + 2, t.e), j = new Uint8Array(tables.length + d.length); j.set(tables); j.set(d, tables.length); return image(clean(j)); }
    if (t.c === 35) {
      const n = u32(b, t.p + 2), im = await image(clean(b.subarray(t.p + 6, t.p + 6 + n))), al = await inflate(b.subarray(t.p + 6 + n, t.e));
      const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height); for (let i = 0; i < al.length; i++) { const a = al[i], k = i * 4; for (let q = 0; q < 3; q++) d.data[k + q] = a ? Math.min(255, Math.round(d.data[k + q] * 255 / a)) : 0; d.data[k + 3] = a; }
      return createImageBitmap(d); // Safari draws pictures that are not multiplied by their transparency with glaring edges
    }
    if (t.c === 20 || t.c === 36) {
      const f = b[t.p + 2], w = u16(b, t.p + 3), h = u16(b, t.p + 5), has = t.c === 36, d = await inflate(b.subarray(t.p + (f === 3 ? 8 : 7), t.e)), o = new ImageData(w, h), k = has ? 4 : 3, n = f === 3 ? b[t.p + 7] + 1 : 0, row = f === 3 ? w + 3 & ~3 : f === 4 ? w * 2 + 3 & ~3 : w * 4;
      const put = (i, r, g, l, a) => { const s = has && a && a < 255 ? 255 / a : 1; o.data[i] = Math.min(255, Math.round(r * s)); o.data[i + 1] = Math.min(255, Math.round(g * s)); o.data[i + 2] = Math.min(255, Math.round(l * s)); o.data[i + 3] = has ? a : 255; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4; if (f === 3) { const q = d[n * k + y * row + x] * k; put(i, d[q], d[q + 1], d[q + 2], has ? d[q + 3] : 255); }
        else if (f === 5) { const q = y * row + x * 4; put(i, d[q + 1], d[q + 2], d[q + 3], d[q]); }
        else { const v = d[y * row + x * 2] << 8 | d[y * row + x * 2 + 1]; put(i, (v >> 10 & 31) * 255 / 31, (v >> 5 & 31) * 255 / 31, (v & 31) * 255 / 31, 255); }
      }
      return createImageBitmap(o);
    }
    throw Error('picture type ' + t.c);
  }

  /** Opens a game file. Parts are read when first asked for. */
  function open(b) {
    const at = new Map(), names = new Map(), root = [], classes = [], scripts = [], films = new Map(); let frame = 1; let tables = new Uint8Array(0);
    for (const t of tags(b)) {
      if ([2, 22, 32, 83, 39, 6, 20, 21, 35, 36, 46, 84, 34, 11, 33, 37, 14].includes(t.c)) at.set(u16(b, t.p), t);
      else if (t.c === 8) tables = b.subarray(t.p, t.e);
      else if (t.c === 76) { const r = new Bits(b, t.p); for (let n = r.word(); n--;) { const id = r.word(); names.set(r.text(), id); } }
      else if (t.c === 60) films.set(u16(b, t.p), { width: u16(b, t.p + 4), height: u16(b, t.p + 6), clear: b[t.p + 9] === 5, pictures: [] });
      else if (t.c === 26 || t.c === 70) root.push(t);
      else if (t.c === 1) frame++;
      else if (t.c === 59) classes.push([t.p + 2, t.e]);
      else if (t.c === 12) scripts.push([frame, t.p, t.e]);
      if (t.c === 39) for (const s of tags(b, t.p + 4, t.e)) if (s.c === 61) films.get(u16(b, s.p)).pictures[u16(b, s.p + 2)] = b.subarray(s.p + 4, s.e);
    }
    const made = new Map(), once = (id, f) => made.has(id) ? made.get(id) : made.set(id, f()).get(id);
    const part = id => { const t = at.get(id); return t && ![11, 33, 37, 14, 6, 20, 21, 35, 36].includes(t.c) && once(id, () => t.c === 39 ? clip(b, t) : t.c === 34 ? button(b, t) : t.c === 46 || t.c === 84 ? morph(b, t) : shape(b, t)); };
    const placed = name => { for (const { c, p } of root) { const r = new Bits(b, p), f = r.byte(); if (c === 70) r.byte(); r.word(); const id = f & 2 ? r.word() : 0; if (f & 4) r.matrix(); if (f & 8) r.colours(); if (f & 16) r.word(); if (f & 32 && r.text() === name) return id; } };
    /** The stage itself as a clip. */
    const stage = () => once('stage', () => clip(b, { p: head(b) - 4, e: b.length }));
    return { bytes: b, films, stage, names, all: () => at, tag: id => at.get(id), classes, part, id: n => names.get(n), placed, bitmap: id => once('b' + id, () => bitmap(b, at.get(id), tables)), forget: id => made.delete('b' + id) };
  }

  /** Takes the largest .swf with the given word in its name out of a zip file. */
  async function unzip(file, word) {
const whole = async f => { if (f[0] !== 67) return f; const r = await inflate(f.subarray(8)), o = new Uint8Array(8 + r.length); o.set(f.subarray(0, 8)); o[0] = 70; o.set(r, 8); return o; };
    const own = file.buffer ? file : new Uint8Array(file); if ((own[0] === 0x46 || own[0] === 0x43) && own[1] === 0x57 && own[2] === 0x53) return whole(own); // a game file by itself
    const b = own; let e = b.length - 22; while (e >= 0 && u32(b, e) !== 0x06054b50) e--; if (e < 0) throw Error('not a zip file');
    let p = u32(b, e + 16), best = null;
    for (let n = u16(b, e + 10); n--;) { const size = u32(b, p + 24), l = u16(b, p + 28), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + l)); if (name.endsWith('.swf') && name.includes(word) && (!best || size > best.size)) best = { size, packed: u32(b, p + 20), how: u16(b, p + 10), at: u32(b, p + 42) }; p += 46 + l + u16(b, p + 30) + u16(b, p + 32); }
    if (!best) throw Error('no game file in the zip');
    const s = best.at + 30 + u16(b, best.at + 26) + u16(b, best.at + 28), d = b.subarray(s, s + best.packed);
    const f = best.how ? new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : d.slice();
    return whole(f);
  }
  return { open, unzip, inflate, lean, tags, u16, Bits, odd };
})();
if (typeof module !== 'undefined') module.exports = Swf;
