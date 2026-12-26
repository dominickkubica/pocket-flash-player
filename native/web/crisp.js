'use strict';
/* Enlarges a small picture and keeps everything that is in it: every colour, glow and shadow comes from the picture's own pixels.
   The picture is enlarged softly, then its edges are drawn together along their own direction, and after each round it is corrected so that, made small again, it is the original picture. */
const Crisp = (() => {
  const blur = (s, w, h, sigma) => { // Gaussian, edges repeated.
    const n = Math.max(1, Math.ceil(sigma * 2.5)), k = new Float32Array(2 * n + 1), t = new Float32Array(w * h), o = new Float32Array(w * h); let sum = 0;
    for (let i = -n; i <= n; i++) sum += k[i + n] = Math.exp(-i * i / 2 / sigma / sigma); for (let i = 0; i <= 2 * n; i++) k[i] /= sum;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -n; i <= n; i++) v += k[i + n] * s[y * w + Math.min(w - 1, Math.max(0, x + i))]; t[y * w + x] = v; }
    for (let y = 0; y < h; y++) for (let i = -n; i <= n; i++) { const q = Math.min(h - 1, Math.max(0, y + i)) * w, f = k[i + n]; for (let x = 0; x < w; x++) o[y * w + x] += f * t[q + x]; }
    return o;
  };
  /** Soft enlargement `z` times with a cubic spline: `soft` 1 has no steps at all, 0 goes through the pixels. */
  function enlarge(s, w, h, z, b) {
    const c = (1 - b) / 2, f = x => { x = Math.abs(x); return x < 1 ? ((12 - 9 * b - 6 * c) * x ** 3 + (-18 + 12 * b + 6 * c) * x * x + 6 - 2 * b) / 6 : x < 2 ? ((-b - 6 * c) * x ** 3 + (6 * b + 30 * c) * x * x + (-12 * b - 48 * c) * x + 8 * b + 24 * c) / 6 : 0; };
    const W = w * z, H = h * z, t = new Float32Array(W * h), o = new Float32Array(W * H), at = n => (n + .5) / z - .5;
    for (let X = 0; X < W; X++) { const x = at(X), i = Math.floor(x), k = [-1, 0, 1, 2].map(d => [Math.min(w - 1, Math.max(0, i + d)), f(x - i - d)]); for (let y = 0; y < h; y++) { let v = 0; for (const [p, q] of k) v += s[y * w + p] * q; t[y * W + X] = v; } }
    for (let Y = 0; Y < H; Y++) { const y = at(Y), i = Math.floor(y), k = [-1, 0, 1, 2].map(d => [Math.min(h - 1, Math.max(0, i + d)) * W, f(y - i - d)]); for (let X = 0; X < W; X++) { let v = 0; for (const [p, q] of k) v += t[p + X] * q; o[Y * W + X] = v; } }
    return o;
  }
  /** `s`: four planes (0 to 255) of w × h. Gives four planes z times as large. */
  function planes(s, w, h, z, { rounds = 4, steps = 7, near = .42, wide = 1.1, quiet = 5 } = {}) {
    const W = w * z, H = h * z, P = s.map(p => enlarge(p, w, h, z, 1)), next = new Float32Array(W * H), sign = new Float32Array(W * H);
    const correct = strength => P.forEach((p, c) => { const r = new Float32Array(w * h); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) r[(y / z | 0) * w + (x / z | 0)] += p[y * W + x]; for (let i = 0; i < r.length; i++) r[i] = (s[c][i] - r[i] / z / z) * strength; const e = enlarge(r, w, h, z, 1); for (let i = 0; i < p.length; i++) p[i] += e[i]; });
    correct(1); correct(.8);
    for (let round = 0; round < rounds; round++) {
      const l = new Float32Array(W * H); for (let i = 0; i < l.length; i++) l[i] = P[0][i] * .35 + P[1][i] * .45 + P[2][i] * .3 + P[3][i] * .3;
      // Which way the edge runs around each point, and on which side of it the point lies.
      const v = blur(l, W, H, near * z), xx = new Float32Array(W * H), xy = new Float32Array(W * H), yy = new Float32Array(W * H), size = new Float32Array(W * H);
      for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) { const a = (v[i + 1] - v[i - 1]) / 2 * z, b = (v[i + W] - v[i - W]) / 2 * z; xx[i] = a * a; xy[i] = a * b; yy[i] = b * b; size[i] = Math.hypot(a, b); }
      const XX = blur(xx, W, H, wide * z), XY = blur(xy, W, H, wide * z), YY = blur(yy, W, H, wide * z);
      for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
        const a = Math.atan2(2 * XY[i], XX[i] - YY[i]) / 2, c = Math.cos(a), d = Math.sin(a), z2 = z * z;
        const second = ((v[i + 1] - 2 * v[i] + v[i - 1]) * c * c + (v[i + W] - 2 * v[i] + v[i - W]) * d * d + (v[i + W + 1] - v[i + W - 1] - v[i - W + 1] + v[i - W - 1]) / 2 * c * d) * z2;
        sign[i] = Math.tanh(second / 14) * size[i] ** 2 / (size[i] ** 2 + quiet * quiet);
      }
      for (let k = 0; k < steps * z / 8; k++) for (let c = 0; c < 4; c++) {
        const p = P[c]; next.set(p);
        for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
          const g = sign[i]; if (g > -.02 && g < .02) continue; const m = p[i], e = p[i + 1] - m, f = m - p[i - 1], q = p[i + W] - m, r = m - p[i - W]; let n;
          if (g > 0) { const a = Math.max(0, f, -e), b = Math.max(0, r, -q); n = Math.hypot(a, b); } else { const a = Math.max(0, e, -f), b = Math.max(0, q, -r); n = Math.hypot(a, b); }
          next[i] = m - g * n * .5;
        }
        p.set(next);
      }
      correct(round < rounds - 1 ? .8 : .35);
    }
    return P;
  }
  const read = (im, n) => { const c = new OffscreenCanvas(n, n), x = c.getContext('2d', { willReadFrequently: true }); if (typeof im === 'function') im(x); else x.drawImage(im, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data; return [0, 1, 2, 3].map(c => Float32Array.from({ length: n * n }, (_, i) => c === 3 ? d[i * 4 + 3] : d[i * 4 + c] * d[i * 4 + 3] / 255)); };
  const shrink = (p, n, z) => { const w = n / z, r = new Float32Array(w * w); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) r[(y / z | 0) * w + (x / z | 0)] += p[y * n + x] / z / z; return r; };
  /** `im`: the picture (a whole multiple of `w` pixels), `draw(x, n)`: its outlines at n × n. Light, colour and glow come from the picture, sharp edges from the outlines: made small again the result is the picture. */
  function lit(im, w, draw, z, { turns = 3, reach = .48, soft = .14, trust = 62, hold = 1 } = {}) {
    const n = w * z, goal = read(im, im.width).map(p => shrink(p, im.width, im.width / w)), P = read(x => draw(x, n), n).map(p => blur(p, n, n, soft * z)), half = z / 2, m = n / 2, inside = planes(goal, w, w, half, { rounds: 1, steps: 4, quiet: 25 }).map(p => enlarge(p, m, m, 2, 0));
    // How close each point is to an outline: there the outline decides, everywhere else the picture itself.
    const small = P.map(p => shrink(p, n, 2)); let near = new Float32Array(m * m); for (let y = 1; y < m - 1; y++) for (let x = 1, i = y * m + 1; x < m - 1; x++, i++) for (let c = 0; c < 4; c++) near[i] += Math.hypot(small[c][i + 1] - small[c][i - 1], small[c][i + m] - small[c][i - m]); near = enlarge(blur(near, m, m, reach * half), m, m, 2, 0); for (let i = 0; i < near.length; i++) near[i] = Math.max(0, Math.min(1, near[i] * half / 90));
    // Where the outline is not where the picture has it, the picture is right.
    const off = new Float32Array(w * w); P.forEach((p, c) => shrink(p, n, z).forEach((v, i) => { off[i] += Math.abs(v - goal[c][i]) / 3; })); enlarge(blur(off, w, w, .7), w, w, z, 1).forEach((v, i) => { near[i] *= (Math.hypot(i % n - n / 2, (i / n | 0) - n / 2) < n * .41 ? hold : 1) / (1 + (v / trust) ** 4); });
    for (let t = 0; t < turns; t++) for (let c = 0; c < 4; c++) { const r = shrink(P[c], n, z); for (let i = 0; i < r.length; i++) r[i] = goal[c][i] - r[i]; const e = enlarge(r, w, w, z, 1); for (let i = 0; i < e.length; i++) P[c][i] = Math.min(255, Math.max(0, P[c][i] + e[i])); }
    const o = new OffscreenCanvas(n, n), y = o.getContext('2d'), e = y.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const a = P[3][i] * near[i] + inside[3][i] * (1 - near[i]); for (let c = 0; c < 3; c++) e.data[i * 4 + c] = a > 1 ? (P[c][i] * near[i] + inside[c][i] * (1 - near[i])) * 255 / a : 0; e.data[i * 4 + 3] = a; }
    y.putImageData(e, 0, 0); return o;
  }
  const sharpen = (id, im, points) => { const { w } = Icons.ALL.get(id); return lit(im, w, (x, n) => { x.scale(n / im.width, n / im.width); Icons.outline(x, id, im.width); }, Math.max(4, 2 * Math.round(points / w / 2)), w === 15 ? { hold: .7, soft: .13 } : {}); };

  // ---- all of them: the game opens with what is kept on the phone; what is missing is made later, in the menu, a few at a time ----
  const LOOK = 3; // Raise it when the pictures change: then every phone makes them anew.
  const NAME = 'structures', BATCH = 24, missing = new Map(), shown = new Map(); let made = new Map(), have, kept, busy = false;
  const decode = async bytes => { try { return await createImageBitmap(new Blob([bytes], { type: 'image/png' })); } catch { return null; } };
  /** Never holds up the game: a phone that does not answer in time counts as having none. */
  const read0 = () => kept ||= Promise.race([Store.file(NAME).catch(() => null), new Promise(ok => setTimeout(ok, 3000))]).then(k => { have = k?.look === LOOK ? k.pictures : new Map(); });
  /** Tries that the phone cut short, by closing the page: after two of them the game's own pictures are used. */
  const tries = { get n() { const t = Store.get('icons-cut'); return t?.look === LOOK ? t.n : 0; }, set n(n) { Store.set('icons-cut', { look: LOOK, n }); } };
  /** A player who leaves in the middle of it cut nothing short. */
  let open = false; const left = () => { if (open) { open = false; tries.n = Math.max(0, tries.n - 1); } };
  if (typeof document !== 'undefined') { addEventListener('pagehide', left); document.addEventListener('visibilitychange', () => { if (document.hidden) left(); }); } // the worker has no page
  const opened = () => { open = false; if (Crisp.on) tries.n = 0; };
  /** Finished structures get all the points a close look needs, the short building steps between them half as many. */
  const points = id => Icons.ALL.get(id).last ? 224 : 112;
  /** One worker makes these, one after the other. Gives what it made. */
  const work = jobs => new Promise(done => {
    const got = new Map(); let w, clock, next = 0; const end = () => { clearTimeout(clock); w?.terminate(); done(got); };
    const more = async () => { clearTimeout(clock); if (next >= jobs.length) return end(); const n = next++, [id, image] = jobs[n]; clock = setTimeout(end, 15000); try { const copy = await createImageBitmap(image); w.postMessage([n, id, copy, points(id)], [copy]); } catch { end(); } };
    try { w = new Worker('web/crisp-worker.js'); w.onerror = end; w.onmessage = ({ data: [n, bytes] }) => { if (bytes) got.set(jobs[n][0], bytes); more(); }; more(); } catch { end(); }
  });
  /** Makes what is missing while `free()` holds and keeps it after every few. True if new pictures are ready to be shown. */
  async function finish(free) {
    if (busy || !have || !Crisp.on || !missing.size) return false; busy = true; let any = false;
    try {
      while (missing.size && free() && tries.n < 2) {
        tries.n++; open = true; const jobs = [...missing].slice(0, BATCH), got = await work(jobs); open = false; if (!got.size) break; // the count stays: this phone cannot do it
        for (const [id, bytes] of got) { have.set(id, bytes); missing.delete(id); } any = true; tries.n = 0;
        await Store.keep(NAME, { look: LOOK, pictures: have }).catch(() => {});
        for (const [id] of got) { made.delete(id); const icon = await get(id, null); if (icon) for (const image of shown.get(id) || []) image.icon = icon; shown.delete(id); }
      }
    } finally { busy = false; }
    return any;
  }
  /** The sharp picture for structure picture `id` if it is ready, or null: then the game's own is shown. */
  async function get(id, image) {
    if (Crisp.on === undefined) { Crisp.on = tries.n < 2; if (Crisp.on) { tries.n++; open = true; } } if (!Crisp.on) return null;
    await read0();
    if (!have.has(id)) { if (image) { if (!missing.has(id)) missing.set(id, image); if (!shown.has(id)) shown.set(id, []); shown.get(id).push(image); } return null; }
    if (!made.has(id)) made.set(id, decode(have.get(id))); return made.get(id);
  }
  return { get, sharpen, finish, opened, on: undefined, left: () => missing.size };
})();
