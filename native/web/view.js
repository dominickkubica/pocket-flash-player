// Puts the list of quads from the rules on the screen: one background, then one call for everything else.
'use strict';
class View {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('WebGL2 is not available');
    this.canvas = canvas; this.sheet = gl.createTexture(); this.back = gl.createTexture();
    this.backdrop = this.program(`#version 300 es
      out vec2 p; void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`, `#version 300 es
      precision mediump float; in vec2 p; out vec4 o; uniform sampler2D t; void main() { o = vec4(texture(t, p).rgb, 1); }`);
    this.quads = this.program(`#version 300 es
      layout(location = 0) in vec4 a; layout(location = 1) in vec2 v; layout(location = 2) in vec4 uv; layout(location = 3) in vec4 colour; layout(location = 4) in float shape;
      uniform vec2 screen, size; uniform vec4 places[12], cuts[12]; flat out vec4 edge; flat out float soft; out vec2 p; out vec2 local; out vec4 c; flat out vec3 kind;
      void main() {
        vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1), at; c = vec4(colour.rgb * colour.a, colour.a); soft = 1.; p = vec2(0); local = vec2(0); kind = vec3(0); edge = vec4(0);
        if (shape < -3500.) { float w = -4000. - shape; local = (k * 2. - 1.) * (a.z * 1.0032 + w * .5 + 1.); at = a.xy + local; kind = vec3(5, a.z, w * .5); }
        else if (shape < -1500.) {
          float n = -shape - 2000.; int i = int(n) / 2; vec4 A = places[i], B = places[i + 1], a1 = cuts[i], b1 = cuts[i + 1]; vec2 unit = B.xy + B.zw * k;
          at = a.xy + a.zw * k.x + v * k.y; p = (b1.xy + b1.zw * k) / size; local = (a1.xy + (unit - A.xy) / A.zw * a1.zw) / size; edge = vec4(a1.xy, a1.xy + a1.zw) / size.xyxy; kind = vec3(4, n - float(i * 2), 0);
        } else
        if (shape < -500.) { at = a.xy + a.zw * k.x + v * k.y; p = uv.xy + uv.zw * k; kind = vec3(3, 0, 0); }
        else if (shape == 0.) { at = a.xy + a.zw * k.x + v * k.y; p = (uv.xy + uv.zw * k) / size; }
        else if (shape > 0.) {
          float n = length(a.zw), r = shape * .5; vec2 d = n > 0. ? a.zw / n : vec2(1, 0); local = vec2(mix(-r - 1., n + r + 1., k.x), (k.y * 2. - 1.) * (r + 1.));
          at = a.xy + d * local.x + vec2(-d.y, d.x) * local.y; kind = vec3(1, n, r);
        } else { vec2 s = vec2(a.z, v.y), h = abs(s) * .5; soft = -shape; local = (k * 2. - 1.) * (h + soft * .5 + .5); at = a.xy + s * .5 + local; kind = vec3(2, h); c = mix(c, vec4(uv.rgb / 255., 1), k.x); }
        gl_Position = vec4(at.x * screen.x - 1., 1. - at.y * screen.y, 0, 1);
      }`, `#version 300 es
      precision highp float; flat in vec4 edge; flat in float soft; in vec2 p; in vec2 local; in vec4 c; flat in vec3 kind; out vec4 o; uniform sampler2D t, film;
      void main() {
        if (kind.x == 3.) { o = texelFetch(film, ivec2(p), 0) * c.a; return; }
        vec4 s = texture(t, p, -1.);
        if (kind.x == 4.) { vec4 near = texture(t, local, -1.); if (local != clamp(local, edge.xy, edge.zw)) near = vec4(0); o = mix(near, s, kind.y) * c.a; return; }
        if (kind.x == 0.) o = s * c.a;
        else if (kind.x == 1.) { vec2 q = vec2(local.x - clamp(local.x, 0., kind.y), local.y); o = c * clamp(min(kind.z + .5 - length(q), kind.z * 2.), 0., 1.); }
        else if (kind.x == 5.) { // the original's circle: eight curves that lie on it at their ends and up to 0.31 % outside between them
          float e = fract(atan(local.y, local.x) * 1.27323954 + 8.); e *= 1. - e; o = c * clamp(kind.z + .5 - abs(length(local) - kind.y * (1. + .05016 * e * e)), 0., 1.);
        }
        else { vec2 q = clamp((kind.yz + soft * .5 - abs(local)) / soft, 0., 1.) * min(kind.yz * 2., 1.); o = c * q.x * q.y; }
      }`);
    this.array = gl.createVertexArray(); this.empty = gl.createVertexArray(); gl.bindVertexArray(this.array); this.buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    [[4, gl.FLOAT, false, 0], [2, gl.FLOAT, false, 16], [4, gl.UNSIGNED_SHORT, false, 24], [4, gl.UNSIGNED_BYTE, true, 32], [1, gl.FLOAT, false, 36]].forEach(([n, type, norm, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, 40, at); gl.vertexAttribDivisor(i, 1); });
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  program(vertex, fragment) {
    const gl = this.gl, p = gl.createProgram(); [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([k, s]) => { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join());
    return { p, at: n => gl.getUniformLocation(p, n) };
  }
  texture(t, w, h, mips) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE);
  }
  setSheet(width, height, strips) {
    const gl = this.gl; gl.deleteTexture(this.sheet); this.sheet = gl.createTexture(); this.texture(this.sheet, width, height, 4);
    for (const { c, top } of strips) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, top, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D); gl.useProgram(this.quads.p); gl.uniform2f(this.quads.at('size'), width, height);
  }
  /** Places in the clip and on the sheet of the ships with a glow, level by level. */
  setGlows(list) {
    const gl = this.gl; gl.useProgram(this.quads.p); gl.uniform4fv(this.quads.at('places'), list.flatMap(t => [...t.slice(0, 4)])); gl.uniform4fv(this.quads.at('cuts'), list.flatMap(t => [...t.slice(4)]));
  }
  /** Room for the films that a mission shows; `showFilm` puts one picture in its place there. */
  openFilms(on) {
    const gl = this.gl; if (this.films) gl.deleteTexture(this.films); this.films = null; if (!on) return;
    this.films = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); this.texture(this.films, 512, 704, 1); gl.activeTexture(gl.TEXTURE0); gl.useProgram(this.quads.p); gl.uniform1i(this.quads.at('film'), 1);
  }
  showFilm(x, y, w, h, bytes) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.films); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.activeTexture(gl.TEXTURE0);
  }
  setBack(picture) { const gl = this.gl; gl.deleteTexture(this.back); this.back = gl.createTexture(); this.texture(this.back, picture.width, picture.height, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, picture); }
  /** Waits until the graphics chip has done everything asked so far, without blocking the page. */
  async settled() {
    const gl = this.gl, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(r => setTimeout(r, 4)); gl.deleteSync(f);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
  resize(w, h) { this.canvas.width = w; this.canvas.height = h; const gl = this.gl; gl.viewport(0, 0, w, h); gl.useProgram(this.quads.p); gl.uniform2f(this.quads.at('screen'), 2 / w, 2 / h); }
  show(bytes, count) {
    const gl = this.gl;
    gl.disable(gl.BLEND); gl.bindVertexArray(this.empty); gl.bindTexture(gl.TEXTURE_2D, this.back); gl.useProgram(this.backdrop.p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.bindVertexArray(this.array); gl.bindTexture(gl.TEXTURE_2D, this.sheet); gl.useProgram(this.quads.p);
    gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }
}
