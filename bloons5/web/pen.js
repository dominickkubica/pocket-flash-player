// Draws pictures from atlases in batches with WebGL 2: every picture is one instance in a buffer that is made once. Nothing is made anew per picture.
// The atlas is a number of textures that come and go; places in them are given back and filled again.
'use strict';
class Pen {
  static FIELDS = 16; static W = 2048; static H = 1024; static UNITS = 14; static MOST = 12288;
  constructor(canvas, most = Pen.MOST) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw Error('no WebGL 2');
    this.canvas = canvas; this.most = most; this.data = new Float32Array(most * Pen.FIELDS); this.table = new Float32Array(1024 * 8); this.where = [null]; this.bytes = 0; this.peak = 0; this.build();
  }
  /** Everything on the graphics card, at the start and again after the phone has taken it away. All pictures are gone then. */
  build() {
    const { gl } = this, U = Pen.UNITS, pick = (a, b) => b - a === 1 ? `textureLod(p[${a}],t,0.)` : `(K.x<${(a + b >> 1) - .5}?${pick(a, a + b >> 1)}:${pick(a + b >> 1, b)})`, make = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp sampler2D;' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); gl.deleteShader(o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p)); return p; };
    // m: corner and the edge along the width; r: the edge along the height, opacity, added light (disc: radius in pixels); u: its place in the texture; k: number of the texture, kind (0 atlas, 1 single texture, 2 disc), way to go until the next step.
    // Moving things are laid once a step; `pass` (0 to 1) moves them on in the pictures between.

    this.program = make(`layout(location=0)in vec4 m;layout(location=1)in vec4 r;layout(location=2)in vec4 u;layout(location=3)in vec4 k;uniform vec4 view;uniform float pass;out vec2 t;flat out vec4 K;flat out vec2 R;
      void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);t=mix(u.xy,u.zw,q);K=k;R=r.zw;vec2 s=m.xy+k.zw*pass+q.x*m.zw+q.y*r.xy;gl_Position=vec4(s*view.xy+view.zw,0,1);}`,
      `in vec2 t;flat in vec4 K;flat in vec2 R;uniform sampler2D p[${U}];uniform sampler2D one;out vec4 o;void main(){vec4 c=K.y<.5?${pick(0, U)}:K.y<1.5?textureLod(one,t,0.):vec4(0.);if(K.y>1.5){float L=length(t)*R.y,a=clamp(R.y-L+.5,0.,1.);if(K.y>2.5)a*=clamp(L-R.y+(K.y-3.)*1024.+.5,0.,1.);c=vec4(vec3(floor(K.x/65536.),mod(floor(K.x/256.),256.),mod(K.x,256.))/255.*a,a);}if(K.y<-.5)c.rgb=vec3(c.a*.249);c*=R.x;if(K.y<1.5)c.a*=1.-R.y;o=c;}`);
    // The same pictures laid over what is there already as Flash's `overlay` does: `d` is a copy of the screen.
    this.mixer = make(`layout(location=0)in vec4 m;layout(location=1)in vec4 r;layout(location=2)in vec4 u;layout(location=3)in vec4 k;uniform vec4 view;uniform float pass;out vec2 t;flat out vec4 K;flat out vec2 R;
      void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);t=mix(u.xy,u.zw,q);K=k;R=r.zw;vec2 s=m.xy+k.zw*pass+q.x*m.zw+q.y*r.xy;gl_Position=vec4(s*view.xy+view.zw,0,1);}`,
      `in vec2 t;flat in vec4 K;flat in vec2 R;uniform sampler2D p[${U}];uniform sampler2D d;out vec4 o;void main(){vec4 c=${pick(0, U)}*R.x;vec3 b=texelFetch(d,ivec2(gl_FragCoord.xy),0).rgb,s=c.rgb/max(c.a,.002);o=vec4(mix(b,mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,b)),c.a),1);}`);
    gl.useProgram(this.mixer); gl.uniform1iv(gl.getUniformLocation(this.mixer, 'p'), Int32Array.from({ length: U }, (_, i) => i)); gl.uniform1i(gl.getUniformLocation(this.mixer, 'd'), U + 1); this.copy = null; this.mixing = false; this.passed = 0;
    gl.useProgram(this.program); this.view = gl.getUniformLocation(this.program, 'view'); this.pass = gl.getUniformLocation(this.program, 'pass'); this.dx = this.dy = 0; /* 0 as it is, 1 added light, 2 its shape in the grey of assets.effects.Blacken */ this.mode = 0; this.layer = null; gl.uniform1iv(gl.getUniformLocation(this.program, 'p'), Int32Array.from({ length: U }, (_, i) => i)); gl.uniform1i(gl.getUniformLocation(this.program, 'one'), U);
    this.n = 0; this.calls = 0; this.version = this.version0 = (this.version || 0) + 1; this.buffers = this.three(); this.turn = 0;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.bound = null; this.pages = []; this.units = Array(U).fill(null); this.next = 0; this.where.length = 1; this.empty = []; this.pixels = 0; this.bytes = 0; /* Pictures come as pixels already multiplied by their transparency (web/painter.js). */ gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  /** Three buffers in turn, so that the card may still read the last one. */
  three() { const { gl } = this; return Array.from({ length: 3 }, () => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); } return { v, b }; }); }
  texture(w, h) { const { gl } = this, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + Pen.UNITS); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.bound = t; this.bytes += w * h * 4; this.peak = Math.max(this.peak, this.bytes); return t; }
  /** Finds room for w x h pixels: the place that fits closest, in the fullest texture that has one. Each `group` has textures of its own, so that they become free together. */
  room(w, h, group = 0) {
    let best = null, score = Infinity; for (const p of this.pages) if (p.group === group && !p.ends) for (const f of p.free) if (f.w >= w && f.h >= h) { const s = Math.min(f.w - w, f.h - h) + (p.used < p.w * p.h / 4 ? 1e4 : 0); if (s < score) { score = s; best = { p, f }; } }
    if (!best) { const W = Math.max(Pen.W, w), H = Math.max(Pen.H, h), p = { t: this.texture(W, H), w: W, h: H, free: [{ x: 0, y: 0, w: W, h: H }], used: 0, unit: -1, group }; this.pages.push(p); best = { p, f: p.free[0] }; }
    const { p, f } = best, r = { p, x: f.x, y: f.y, w, h, refs: 0 }, out = []; for (const q of p.free) {
      if (r.x >= q.x + q.w || r.x + w <= q.x || r.y >= q.y + q.h || r.y + h <= q.y) { out.push(q); continue; }
      if (r.x > q.x) out.push({ x: q.x, y: q.y, w: r.x - q.x, h: q.h }); if (r.x + w < q.x + q.w) out.push({ x: r.x + w, y: q.y, w: q.x + q.w - r.x - w, h: q.h }); if (r.y > q.y) out.push({ x: q.x, y: q.y, w: q.w, h: r.y - q.y }); if (r.y + h < q.y + q.h) out.push({ x: q.x, y: r.y + h, w: q.w, h: q.y + q.h - r.y - h });
    }
    p.free = Pen.thin(out); p.used += w * h; this.pixels += w * h; return r;
  }
  /** Without places that lie in others, and without slivers. */
  static thin(l) { l = l.filter(q => q.w > 5 && q.h > 5).sort((a, b) => b.w * b.h - a.w * a.h); const out = []; for (const q of l) if (!out.some(o => q.x >= o.x && q.y >= o.y && q.x + q.w <= o.x + o.w && q.y + q.h <= o.y + o.h)) out.push(q); return out; }
  /** Puts a drawn picture (with its empty edge) into the atlas. */
  store(source, group = 0) { const { gl } = this, r = this.room(source.width, source.height, group); gl.activeTexture(gl.TEXTURE0 + Pen.UNITS); gl.bindTexture(gl.TEXTURE_2D, this.bound = r.p.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x, r.y, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, source.data); return r; }
  /** Gives such a place a number for `put`. `box`: [x, y, width, height] in stage units around the thing's own zero; `inset`: pixels at its edge that only help with what lies next to them. Without them the edge is empty, and half a pixel of it stays away, or the filter would mix in what lies next to it in the atlas. 0 is nothing. */
  number(r, box, inset = 0) { if (!inset) { inset = .5; const X = box[2] / r.w / 2, Y = box[3] / r.h / 2; box = [box[0] + X, box[1] + Y, box[2] - 2 * X, box[3] - 2 * Y]; } const i = this.empty.pop() ?? this.where.length, { p } = r; if ((i + 1) * 8 > this.table.length) { const t = new Float32Array(this.table.length * 2); t.set(this.table); this.table = t; } r.refs++; this.where[i] = r; this.table.set([box[0], box[1], box[2], box[3], (r.x + inset) / p.w, (r.y + inset) / p.h, (r.x + r.w - inset) / p.w, (r.y + r.h - inset) / p.h], i * 8); return i; }
  /** Everything of a group is about to be dropped: its pages need not be put in order for that. */
  ends(group) { for (const p of this.pages) if (p.group === group) p.ends = true; }
  /** The number is no longer used; says whether its place is free now. */
  drop(i) {
    const r = this.where[i]; if (!r) return false; this.version++; this.where[i] = null; this.empty.push(i); if (--r.refs) return false; const { p } = r; p.used -= r.w * r.h; this.pixels -= r.w * r.h; if (p.used && p.ends) return true; if (p.used) { let q = { x: r.x, y: r.y, w: r.w, h: r.h }; p.free.push(q); /* Neighbours with a common edge become one. */ for (let again = true; again;) { again = false; for (const o of p.free) { if (o === q) continue; if (o.x === q.x && o.w === q.w && o.y <= q.y + q.h && q.y <= o.y + o.h) q = { x: q.x, w: q.w, y: Math.min(o.y, q.y), h: Math.max(o.y + o.h, q.y + q.h) - Math.min(o.y, q.y) }; else if (o.y === q.y && o.h === q.h && o.x <= q.x + q.w && q.x <= o.x + o.w) q = { y: q.y, h: q.h, x: Math.min(o.x, q.x), w: Math.max(o.x + o.w, q.x + q.w) - Math.min(o.x, q.x) }; else continue; p.free = Pen.thin([...p.free, q]); q = p.free.find(z => z === q) || null; again = !!q; break; } if (!q) break; } return true; }
    this.version++; this.pages.splice(this.pages.indexOf(p), 1); if (p.unit >= 0) this.units[p.unit] = null; if (this.bound === p.t) this.bound = null; this.gl.deleteTexture(p.t); this.bytes -= p.w * p.h * 4; return true;
  }
  /** A texture of its own, for screens and grounds that are shown pixel by pixel. */
  sheet(source, old = null) {
    const { gl } = this, w = source.width, h = source.height; if (old && (old.w !== w || old.h !== h)) { this.away(old); old = null; } const s = old || { t: this.texture(w, h), w, h }; gl.activeTexture(gl.TEXTURE0 + Pen.UNITS); gl.bindTexture(gl.TEXTURE_2D, this.bound = s.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, source.data); return s;
  }
  away(s) { if (s) { this.gl.deleteTexture(s.t); this.bytes -= s.w * s.h * 4; if (this.bound === s.t) this.bound = null; } }
  /** A new picture. The stage lies at (left, top) with `scale` pixels a unit. */
  begin(left, top, scale, pass = 0) { const { gl, canvas } = this, w = canvas.width, h = canvas.height; this.n = 0; this.calls = 0; gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.program); gl.uniform1f(this.pass, pass); this.passed = pass; gl.uniform4f(this.view, 2 * scale / w, -2 * scale / h, 2 * left / w - 1, 1 - 2 * top / h); this.left = this.left0 = left; this.top = this.top0 = top; this.scale = this.scale0 = scale; }
  /** From now on the stage lies moved by x, y (in its units) and k times as large; without a place everything is in pixels of the screen. */
  place(to) { const own = !to, { x, y, k } = to || { x: 0, y: 0, k: 1 }, l = own ? 0 : this.left0 + x * this.scale0, t = own ? 0 : this.top0 + y * this.scale0, s = own ? 1 : this.scale0 * k; if (l === this.left && t === this.top && s === this.scale) return; this.flush(); this.left = l; this.top = t; this.scale = s; const { width: w, height: h } = this.canvas; this.gl.uniform4f(this.view, 2 * s / w, -2 * s / h, 2 * l / w - 1, 1 - 2 * t / h); }
  /** Only inside this box of the stage from now on; without a box everywhere. */
  clip(x, y, w, h) { this.flush(); const { gl } = this; if (w === undefined) return gl.disable(gl.SCISSOR_TEST); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(this.left + x * this.scale), Math.round(this.canvas.height - this.top - (y + h) * this.scale), Math.round(w * this.scale), Math.round(h * this.scale)); }
  /** Lays a texture of the atlas on one of the units. */
  hold(p) { const { gl, units } = this; let u = units.indexOf(null); if (u < 0) { this.flush(); this.version++; u = this.next = (this.next + 1) % Pen.UNITS; units[u].unit = -1; } units[u] = p; p.unit = u; gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, p.t); return u; }
  /** Picture `i` at x, y with the matrix [a, b, c, d]. */
  put(i, x, y, a = 1, b = 0, c = -b, e = a, alpha = 1) {
    if (!i) return; if (this.n === this.most) this.flush(); const r = this.where[i], unit = r.p.unit >= 0 ? r.p.unit : this.hold(r.p), d = this.data, t = this.table; let o = this.n++ * 16, q = i * 8; const X = t[q], Y = t[q + 1], w = t[q + 2], h = t[q + 3];
    d[o] = x + a * X + c * Y; d[o + 1] = y + b * X + e * Y; d[o + 2] = a * w; d[o + 3] = b * w; d[o + 4] = c * h; d[o + 5] = e * h; d[o + 6] = alpha; d[o + 7] = this.mode === 1 ? 1 : 0; d[o + 8] = t[q + 4]; d[o + 9] = t[q + 5]; d[o + 10] = t[q + 6]; d[o + 11] = t[q + 7]; d[o + 12] = unit; d[o + 13] = this.mode === 2 ? -1 : 0; d[o + 14] = this.dx; d[o + 15] = this.dy;
  }
  /** What is put from now on mixes with what lies below it (overlay), until `over`. Where the card refuses the copy it is laid as it is. */
  under() {
    this.flush(); const { gl } = this, { width: w, height: h } = this.canvas; if (this.copy?.no) return; gl.activeTexture(gl.TEXTURE0 + Pen.UNITS + 1);
    if (!this.copy || this.copy.w !== w || this.copy.h !== h) { if (this.copy) { gl.deleteTexture(this.copy.t); this.bytes -= this.copy.w * this.copy.h * 4; } while (gl.getError()); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); this.copy = { t, w, h, no: false }; this.bytes += w * h * 4; gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h); if (gl.getError()) { this.copy.no = true; return; } } else gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    const s = this.scale; gl.useProgram(this.mixer); gl.uniform4f(gl.getUniformLocation(this.mixer, 'view'), 2 * s / w, -2 * s / h, 2 * this.left / w - 1, 1 - 2 * this.top / h); gl.uniform1f(gl.getUniformLocation(this.mixer, 'pass'), this.passed); gl.disable(gl.BLEND); this.mixing = true; if (this.layer) this.layer.flushed += 2;
  }
  over() { this.flush(); if (!this.mixing) return; const { gl } = this; this.mixing = false; gl.useProgram(this.program); gl.enable(gl.BLEND); }
  /** A disc with a sharp edge; `ring`: only its edge, this wide. */
  disc(x, y, r, alpha, colour = 0xffffff, ring = 0) { if (this.n === this.most) this.flush(); const d = this.data, o = this.n++ * 16, R = r + 1 / this.scale, u = R / r; d[o] = x - R; d[o + 1] = y - R; d[o + 2] = 2 * R; d[o + 3] = d[o + 4] = 0; d[o + 5] = 2 * R; d[o + 6] = alpha; d[o + 7] = r * this.scale; d[o + 8] = d[o + 9] = -u; d[o + 10] = d[o + 11] = u; d[o + 12] = colour; d[o + 13] = ring ? 3 + ring * this.scale / 1024 : 2; d[o + 14] = d[o + 15] = 0; }
  /** A line from one place to another, `width` across. */
  line(x, y, X, Y, width, alpha, colour) { const L = Math.hypot(X - x, Y - y); if (!L) return; if (this.n === this.most) this.flush(); const d = this.data, o = this.n++ * 16, r = width / 2, R = r + 1 / this.scale, u = R / r, a = -(Y - y) / L * R, b = (X - x) / L * R; d[o] = x - a; d[o + 1] = y - b; d[o + 2] = X - x; d[o + 3] = Y - y; d[o + 4] = 2 * a; d[o + 5] = 2 * b; d[o + 6] = alpha; d[o + 7] = r * this.scale; d[o + 8] = d[o + 10] = 0; d[o + 9] = -u; d[o + 11] = u; d[o + 12] = colour; d[o + 13] = 2; d[o + 14] = d[o + 15] = 0; }
  /** A texture of its own with its corner at x, y. */
  lay(s, x, y, w, h, alpha = 1, u0 = 0, v0 = 0, u1 = 1, v1 = 1) { this.flush(); const { gl } = this; if (this.bound !== s.t) { gl.activeTexture(gl.TEXTURE0 + Pen.UNITS); gl.bindTexture(gl.TEXTURE_2D, s.t); this.bound = s.t; } const d = this.data; this.n = 1; d[0] = x; d[1] = y; d[2] = w; d[3] = d[4] = 0; d[5] = h; d[6] = alpha; d[7] = 0; d[8] = u0; d[9] = v0; d[10] = u1; d[11] = v1; d[12] = 0; d[13] = 1; d[14] = d[15] = 0; this.flush(); }
  flush() {
    if (!this.n) return; const { gl, layer } = this, l = layer ? layer.buffers : this.buffers; let b; if (layer) { layer.flushed++; layer.turn = (layer.turn + 1) % 3; b = l[layer.turn]; layer.n = this.n; } else b = l[this.turn = (this.turn + 1) % 3];
    gl.bindVertexArray(b.v); gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); this.calls++; this.n = 0;
  }
  /** Draws a layer: as it lies on the graphics card if it is still `good`, else laid anew by `lay`, which says whether all of it was there. */
  keep(name, good, lay) {
    this.flush(); const { gl } = this, all = this.layers ||= {}, l = all[name]?.build === this.version0 ? all[name] : all[name] = { buffers: this.three(), turn: 0, n: 0, flushed: 0, version: -1, build: this.version0 };
    if (good && l.version === this.version) { if (l.n) { gl.bindVertexArray(l.buffers[l.turn].v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.n); this.calls++; } return true; }
    this.layer = l; l.flushed = 0; l.n = 0; const whole = lay(); this.flush(); this.layer = null; l.version = whole && l.flushed < 2 ? this.version : -1; return false;
  }
}
