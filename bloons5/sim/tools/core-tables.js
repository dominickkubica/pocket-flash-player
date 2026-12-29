// The rules' tables of tracks, rounds, ground and bloon sizes, worked out at run time from the player's own game file. Works in Node and in the browser.
// coreTables({ game: Swf.open(...), vm: TablesAvm.Machine, Outline, heights }) -> Float64Array for `load_tables`. Layout: see src/data.rs, which reads it in the same order.
'use strict';
(function (root) {
  const VERSION = 5002, OVER = ['CountryRoadBehaviour', 'TheEyeBehaviour', 'OnTheClockBehaviour', 'GreatSwitchBehaviour', 'TarPitsBehaviour', 'DragStripEnd'];
  const ROLES = ['startLight', 'oil1', 'oil2', 'oilFade1', 'oilFade2', 'racer1', 'racer2'];
  const LONG = /^assets\.maps\.(archipelago\.(shark_trail|seagulls2?)|rink(rev)?\.penguinanim[1-5]|hillgiant\.rabbitanim[1-3])$/, SHORT = /^assets\.maps\.haunted\.ghostbloonanim[23]?$/;
  /** Outlines like Outline.of, but curves cut into the same straight pieces as by the original's player (a tenth of a pixel off at most in the picture drawn into, which is a quarter as large): the ground is compared pixel by pixel, so this decides at the edges. */
  function outline(game, id, own) {
    const small = join([.25, 0, 0, .25, Math.trunc(own[4] * 5) / 20, Math.trunc(own[5] * 5) / 20], [own[0], own[1], own[2], own[3], 0, 0]), out = []; pieces(game, id, small, '', out); for (const r of out) r.path = r.path.map(([x, y]) => [x * 4, y * 4]); return out;
  }
  /** Two matrices as the player joins them: single precision, places in twentieths of a pixel. In the small picture that is a coarse grid. */
  function join(p, q) { const F = Math.fround, even = v => { const r = Math.round(v); return r - v === .5 && r % 2 ? r - 1 : r; }, t = (a, b) => even(F(F(a * F(q[4] * 20)) + F(b * F(q[5] * 20)))) / 20, k = (a, b, x, y) => F(F(a * x) + F(b * y)); return [k(p[0], p[2], q[0], q[1]), k(p[1], p[3], q[0], q[1]), k(p[0], p[2], q[2], q[3]), k(p[1], p[3], q[2], q[3]), Math.round((t(p[0], p[2]) + p[4]) * 20) / 20, Math.round((t(p[1], p[3]) + p[5]) * 20) / 20]; }
  function pieces(game, id, m, name, out) {
    const p = game.part(id), F = Math.fround; if (!p) return;
    if (!p.layers) { for (const c of p.frames[0] || []) pieces(game, c.id, join(m, [c.m[0], c.m[1], c.m[2], c.m[3], c.m[4] / 20, c.m[5] / 20]), c.name || name, out); return; }
    const sum = x => x / (1 - .67 + Math.sqrt(Math.sqrt(.67 ** 4 + .25 * x * x))), back = x => x * (1 - .39 + Math.sqrt(.39 * .39 + .25 * x * x));
    const fine = .1 / (Math.sqrt(((m[0] + m[2]) ** 2 + (m[1] + m[3]) ** 2) / 2)); const curve = (ax, ay, cx, cy, bx, by) => {
      const swap = ay > by || ay === by && ax > bx; if (swap) [ax, ay, bx, by] = [bx, by, ax, ay]; const dx = 2 * cx - ax - bx, dy = 2 * cy - ay - by, cross = (bx - ax) * dy - (by - ay) * dx, from = ((cx - ax) * dx + (cy - ay) * dy) / cross, to = ((bx - cx) * dx + (by - cy) * dy) / cross, size = Math.abs(cross) / (Math.hypot(dx, dy) * Math.abs(to - from));
      const a = sum(from), z = sum(to), u = back(a), v = back(z); let n = Math.ceil(.5 * Math.abs(z - a) * Math.sqrt(size / fine)); if (!Number.isFinite(n)) n = 0; const l = [];
      for (let i = 1; i < n; i++) { const t = (back(a + (z - a) / n * i) - u) / (v - u), o = 1 - t; l.push([o * o * ax + 2 * o * t * cx + t * t * bx, o * o * ay + 2 * o * t * cy + t * t * by]); } if (swap) l.reverse(); return l;
    };
    for (const l of p.layers) if (l.fill) for (const run of l.path) { const path = [], put = (x, y) => path.push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]); let X = run[0][0] / 20, Y = run[0][1] / 20; put(X, Y); for (const e of run.slice(1)) { const q = e.map(v => F(v / 20)); if (q.length === 4) for (const [x, y] of curve(X, Y, ...q)) put(x, y); X = q.at(-2); Y = q.at(-1); put(X, Y); } out.push({ path, name, shape: id }); }
  }
  /** hitTestPoint(x, y, true) of a clip as the original's player answers it: exact curves in twips, lines with their width, the way from the stage to the shape rounded to twips. Places are whole pixels. */
  function hitTest(game, id, m) {
    const F = Math.fround, even = v => { const f = Math.floor(v), d = v - f; return d < .5 ? f : d > .5 ? f + 1 : f % 2 ? f + 1 : f; }, eps = 1e-7, b = game.bytes, all = [];
    const mul = (p, q) => [F(F(p[0] * q[0]) + F(p[2] * q[1])), F(F(p[1] * q[0]) + F(p[3] * q[1])), F(F(p[0] * q[2]) + F(p[2] * q[3])), F(F(p[1] * q[2]) + F(p[3] * q[3])), even(F(F(p[0] * q[4]) + F(p[2] * q[5]))) + p[4], even(F(F(p[1] * q[4]) + F(p[3] * q[5]))) + p[5]];
    const inverse = q => { const det = F(F(q[0] * q[3]) - F(q[1] * q[2])); if (Math.abs(det) <= 2 ** -23) return null; const [a, bb, c, d, x, y] = q; return [F(d / det), F(bb / -det), F(c / -det), F(a / det), even(F(F(F(d * x) - F(c * y)) / -det)), even(F(F(F(bb * x) - F(a * y)) / det))]; };
    // Edges of a shape in the order of the file: {x0, y0, cx, cy, x, y, side: 1 fill on the right only, -1 on the left only, 0 both or none, w: half the line's width or -1, fresh: new styles begin here}
    const read = t => {
      const v = { 2: 1, 22: 2, 32: 3, 83: 4 }[t.c]; let q = (t.p + 2) * 8; const u = n => { let r = 0; while (n--) { r = r * 2 + (b[q >> 3] >> 7 - (q & 7) & 1); q++; } return r; }, s = n => { const r = u(n); return n && r >= 2 ** (n - 1) ? r - 2 ** n : r; }, align = () => { q = q + 7 & ~7; }, byte = () => { align(); return u(8); }, word = () => { const l = byte(); return l + byte() * 256; }, skip = n => { align(); q += n * 8; };
      const rect = () => { align(); const n = u(5); q += 4 * n; align(); }, matrix = () => { align(); if (u(1)) q += 2 * u(5); if (u(1)) q += 2 * u(5); q += 2 * u(5); align(); }, alpha = v > 2 ? 4 : 3, count = () => { const n = byte(); return n === 255 && v > 1 ? word() : n; };
      rect(); let nonzero = false; if (v === 4) { rect(); nonzero = !!(byte() & 4); }
      const fill = () => { const k = byte(); if (k === 0) skip(alpha); else if (k === 16 || k === 18 || k === 19) { matrix(); const n = byte() & 15; skip(n * (1 + alpha)); if (k === 19) skip(2); } else { skip(2); matrix(); } };
      const line = () => { const w = word(); if (v < 4) { skip(alpha); return w; } const a = byte(); byte(); if ((a >> 4 & 3) === 2) skip(2); if (a & 8) fill(); else skip(4); return w; };
      const styles = () => { for (let n = count(); n--;) fill(); const l = Array.from({ length: count() }, line); align(); return l; };
      let lines = styles(), nf = u(4), nl = u(4), x = 0, y = 0, f0 = 0, f1 = 0, w = -1, fresh = false; const edges = [];
      for (;;) {
        if (u(1)) { const straight = u(1), n = u(4) + 2, e = { x0: x, y0: y, cx: null, cy: null, side: f1 ? f0 ? 0 : 1 : f0 ? -1 : 0, w, fresh }; fresh = false; if (straight) { if (u(1)) { x += s(n); y += s(n); } else if (u(1)) y += s(n); else x += s(n); } else { e.cx = x + s(n); e.cy = y + s(n); x = e.cx + s(n); y = e.cy + s(n); } e.x = x; e.y = y; edges.push(e); continue; }
        const f = u(5); if (!f) break; let l = -1; if (f & 1) { const n = u(5); x = s(n); y = s(n); } if (f & 2) f0 = u(nf); if (f & 4) f1 = u(nf); if (f & 8) l = u(nl);
        if (f & 16) { lines = styles(); nf = u(4); nl = u(4); fresh = true; } if (l >= 0) w = l ? lines[l - 1] ?? -1 : -1;
      }
      return { edges, nonzero };
    };
    const go = (id, m) => { const t = game.tag(id); if (!t) return; if (t.c !== 39) { const back = inverse(m); if (back && [2, 22, 32, 83].includes(t.c)) all.push({ ...read(t), back, least: 20 * Math.max(F(Math.sqrt(F(F(back[0] * back[0]) + F(back[1] * back[1])))), F(Math.sqrt(F(F(back[2] * back[2]) + F(back[3] * back[3]))))) }); return; } for (const c of game.part(id).frames[0] || []) go(c.id, mul(m, c.m.map((v, i) => i < 4 ? F(v) : v))); };
    go(id, m.map((v, i) => i < 4 ? F(v) : v));
    const straight = (px, py, x0, y0, x1, y1) => { const l = (x1 - x0) * (py - y0), r = (y1 - y0) * (px - x0); return py >= y0 && py < y1 && l >= r ? 1 : py >= y1 && py < y0 && l <= r ? -1 : 0; };
    const roots = (a, b, c) => { if (Math.abs(a) <= eps) return b >= 0 ? [NaN, -c / b] : [-c / b, NaN]; let d = b * b - 4 * a * c; if (d < 0) return [NaN, NaN]; d = Math.sqrt(d); return [(-b - d) / (2 * a), (-b + d) / (2 * a)]; };
    const curve = (px, py, x0, y0, x1, y1, x2, y2) => {
      x0 -= px; x1 -= px; x2 -= px; y0 -= py; y1 -= py; y2 -= py; if (y0 < 0 && y1 < 0 && y2 < 0 || y0 > 0 && y1 > 0 && y2 > 0 || x0 <= 0 && x1 <= 0 && x2 <= 0) return 0;
      const a = y0 - 2 * y1 + y2, b = 2 * (y1 - y0), [t0, t1] = roots(a, b, y0), v0 = Number.isFinite(t0), v1 = Number.isFinite(t1), top = -.5 * b / a, mono = top <= 0 || top >= 1, ax = x0 - 2 * x1 + x2, bx = 2 * (x1 - x0), at = t => x0 + bx * t + ax * t * t, has = (p, q) => p <= 0 && 0 < q; let n = 0;
      if (a >= 0) { const e = mono ? Math.min(y0, y2) : a * top * top + b * top + y0; if (v0 && has(e, y0) && at(t0) > 0) n++; if (v1 && has(e, y2) && at(t1) > 0) n--; } else { const e = mono ? Math.max(y0, y2) : a * top * top + b * top + y0; if (v1 && has(y0, e) && at(t1) > 0) n--; if (v0 && has(y2, e) && at(t0) > 0) n++; } return n;
    };
    const nearLine = (px, py, e, w) => { const { x0, y0, x: x1, y: y1 } = e; if (px < Math.min(x0, x1) - w || px > Math.max(x0, x1) + w || py < Math.min(y0, y1) - w || py > Math.max(y0, y1) + w) return false; const ax = x1 - x0, ay = y1 - y0, qx = px - x0, qy = py - y0, d = ax * qx + ay * qy; if (d <= 0) return qx * qx + qy * qy <= w * w; const rx = px - x1, ry = py - y1; if (ax * rx + ay * ry >= 0) return rx * rx + ry * ry <= w * w; const l = ax * ax + ay * ay, ex = qx - d * ax / l, ey = qy - d * ay / l; return ex * ex + ey * ey <= w * w; };
    const cubic = (a, b, c, d) => { if (Math.abs(a) <= eps) return roots(b, c, d); const p = (b * b - 3 * a * c) / (9 * a * a), q = (9 * a * b * c - 27 * a * a * d - 2 * b * b * b) / (54 * a * a * a), o = b / (3 * a), k = p * p * p - q * q; if (k > 0) { const h = Math.acos(q / (p * Math.sqrt(p))), r = 2 * Math.sqrt(p); return [0, 2, 4].map(i => r * Math.cos((h + i * Math.PI) / 3) - o); } const g = Math.cbrt(q + Math.sqrt(-k)), h = Math.cbrt(q - Math.sqrt(-k)); return k === 0 ? [g + h - o, -.5 * (g + h) - o] : [g + h - o]; };
    const nearCurve = (px, py, e, w) => {
      const { x0, y0, cx: x1, cy: y1, x: x2, y: y2 } = e; if (px < Math.min(x0, x1, x2) - w || px > Math.max(x0, x1, x2) + w || py < Math.min(y0, y1, y2) - w || py > Math.max(y0, y1, y2) + w) return false;
      const ax = x1 - x0, ay = y1 - y0, bx = x2 - x1 - ax, by = y2 - y1 - ay, mx = x0 - px, my = y0 - py, far = t => { const c = 1 - t, dx = c * c * x0 + 2 * c * t * x1 + t * t * x2 - px, dy = c * c * y0 + 2 * c * t * y1 + t * t * y2 - py; return dx * dx + dy * dy; };
      let d = Math.min(far(0), far(1)); for (const t of cubic(bx * bx + by * by, 3 * (ax * bx + ay * by), 2 * (ax * ax + ay * ay) + mx * bx + my * by, mx * ax + my * ay)) if (t >= 0 && t <= 1) d = Math.min(d, far(t)); return d <= w * w;
    };
    return (x, y) => all.some(({ edges, nonzero, back, least }) => {
      const X = x * 20, Y = y * 20, px = even(F(F(back[0] * X) + F(back[2] * Y))) + back[4], py = even(F(F(back[1] * X) + F(back[3] * Y))) + back[5], full = n => nonzero ? n !== 0 : (n & 1) !== 0; let n = 0;
      for (const e of edges) { if (e.fresh) { if (full(n)) return true; n = 0; } const flat = e.cx === null; if (e.side > 0) n += flat ? straight(px, py, e.x0, e.y0, e.x, e.y) : curve(px, py, e.x0, e.y0, e.cx, e.cy, e.x, e.y); else if (e.side < 0) n += flat ? straight(px, py, e.x, e.y, e.x0, e.y0) : curve(px, py, e.x, e.y, e.cx, e.cy, e.x0, e.y0); if (e.w >= 0) { const w = .5 * Math.max(e.w, least); if (flat ? nearLine(px, py, e, w) : nearCurve(px, py, e, w)) return true; } }
      return full(n);
    });
  }
  function coreTables({ game, vm, Outline, heights }) {
    const out = [VERSION], put = (...a) => { for (const v of a) out.push(+v); }, f = (o, n) => o.p.get(n), dot = n => n.replace('::', '.');
    const nameOf = new Map(); for (const [n, id] of game.names) if (!nameOf.has(id)) nameOf.set(id, n);
    const levels = vm.cls('levels.levelDefs.LevelDefSet').st.get('levels'), order = [];
    put(levels.length);
    for (const L of levels) {
      order.push({ id: f(L, 'id'), name: f(L, 'name'), difficulty: f(L, 'difficulty'), rank: f(L, 'rankGate'), fee: f(L, 'entryFee'), listed: !!f(L, ']1'), fresh: !!f(L, 'isNew'), xp: [f(L, 'xpRewardBronze'), f(L, 'xpRewardSilver'), f(L, 'xpRewardGold')], music: f(L, 'music')?.name || '', map: f(L, 'assetClass')?.name || '' });
      const over = f(L, 'roundOverBehavior'), start = f(L, 'roundStartBehavior'), pic = c => c ? game.id(c.name) || 0 : 0;
      put(pic(f(L, 'assetClass')), f(L, 'difficulty'), over ? OVER.indexOf(over.cls.short) + 1 : 0, start ? 1 : 0);
      const tiles = [], sets = f(L, 'tileSets').map(set => set.map(t => { let i = tiles.indexOf(t); if (i < 0) { i = tiles.length; tiles.push(t); } return i; }));
      put(tiles.length); for (const t of tiles) {
        const p = n => { const v = f(t, n); return [v.p.get('x'), v.p.get('y')]; }, arc = t.cls.short === 'ArcTile', next = f(t, 'nextTileIndices');
        put(arc ? 1 : 0, f(t, 'transitionType'), f(t, 'layer')); if (arc) put(...p('baseCentre'), ...p('baseStart'), ...p('baseEnd'), f(t, 'reflex') ? 1 : 0); else put(...p('startPoint'), ...p('endPoint'));
        put(next.length, ...next);
      }
      put(sets.length); for (const s of sets) put(s.length, ...s);
      for (const n of ["'m", '6F']) { const m = f(L, n); put(m ? m.length : -1); for (const k of m || []) { const v = f(k, 'location'); put(v.p.get('x'), v.p.get('y'), f(k, 'rotation')); } }
      // Parts of the picture, in the order they are made: lower part, then upper part.
      const anims = f(L, 'pathSwitchAnimations') || [], frame = game.part(pic(f(L, 'assetClass')))?.frames[0] || [], parts = [], inner = n => { const c = frame.find(c => c.name === n); return c ? game.part(c.id).frames[0] : []; };
      const low = inner('bottom'), high = inner('top');
      const part = (c, i, up) => {
        const p = game.part(c.id), n = c.name || '', cls = nameOf.get(c.id); if (!p?.frames || !cls) return;
        const anim = up ? -1 : anims.findIndex(a => f(a, 'animationClass').name === cls), z = up ? 999 + low.length * .001 : /layer|Layer/.test(n) ? -(parseInt(n.slice(5)) || 0) : -999 + i * .001;
        const label = anim >= 0 ? +(f(anims[anim], 'startLabel') || 'marker0').slice(6) : 0;
        parts.push([c.id, c.m[4] / 20, c.m[5] / 20, Math.atan2(c.m[1], c.m[0]) * 180 / Math.PI / 180 * Math.PI, z, LONG.test(cls) ? 1 : SHORT.test(cls) ? 2 : 0, (/conveyer|light/.test(n) ? 1 : 0) | (/oil|startLight|racer/.test(n) ? 2 : 0), ROLES.indexOf(n) + 1, anim >= 0 ? 1 + label : 0]);
      };
      low.forEach((c, i) => part(c, i, false)); high.forEach((c, i) => part(c, i, true)); put(parts.length); for (const p of parts) put(...p);
      // Ground: outlines of each kind, 1 track, 2 no building, 3 water. Runs of one shape belong together (odd number of runs around a point = inside).
      const kinds = { track: 1, deadZone: 2, water: 3 }, ground = pic(f(L, 'terrainClass')), runs = [], g = game.part(ground)?.frames[0] || []; let group = 0;
      g.forEach(c => { const k = kinds[c.name]; if (!k) return; let last = null; for (const r of outline(game, c.id, [c.m[0], c.m[1], c.m[2], c.m[3], c.m[4] / 20, c.m[5] / 20])) { if (r.shape !== last) { group++; last = r.shape; } runs.push([k, group, r.path]); } });
      put(runs.length); for (const [k, gr, path] of runs) { put(k, gr, path.length); for (const [x, y] of path) put(x, y); }
      // Level.calcTrackPoints: points of the way, 8 apart, line by line.
      const way = g.find(c => c.name === 'track'), points = []; if (way) { const hit = hitTest(game, way.id, way.m); for (let y = 0; y < 520; y += 8) for (let x = 0; x < 700; x += 8) if (hit(x, y)) points.push(x, y); } put(points.length / 2, ...points);
    }
    const rounds = f(f(vm.make(vm.cls('levels.rounds.RoundFactory'), []), 'rounds'), 'rounds_'); put(rounds.length);
    for (const r of rounds) { const gs = f(r, 'groups_') || f(r, 'groups'); put(gs.length); for (const q of gs) { const v = (o, n) => o.p.has(n + '_') ? f(o, n + '_') : f(o, n), b = v(q, 'bloon'), s = v(q, 'spawners'); put(v(b, 'type'), v(b, 'camo') ? 1 : 0, v(b, 'regen') ? 1 : 0, s.length); for (const w of s) put(v(w, 'count'), v(w, 'start'), v(w, 'length')); } }
    // Feet of the towers (occupiedSpace): character number and outlines around the tower's place.
    const feet = [...game.names].filter(([n]) => /^assets\.occupiedSpace\./.test(n)); put(feet.length);
    for (const [, id] of feet) { const runs = outline(game, id, [1, 0, 0, 1, 0, 0]); let group = 0, last = null; const b = box(game, id); put(id, ...b, runs.length); for (const r of runs) { if (r.shape !== last) { group++; last = r.shape; } put(group, r.path.length); for (const [x, y] of r.path) put(x, y); } }
    // Heights of the bloons' pictures: heights[type][regen 0/1][frame]
    for (let t = 0; t < 14; t++) for (let r = 0; r < 2; r++) { const h = heights?.[t]?.[r] || [t > 10 ? [80, 125, 175][t - 11] : 36]; put(h.length, ...h); }
    return { tables: Float64Array.from(out), tracks: order };
  }
  /** Box around a clip as getBounds gives it: left, top, width, height. */
  function box(game, id) {
    let r = [1e9, 1e9, -1e9, -1e9]; const twip = v => Math.round(v * 20) / 20;
    const go = (id, m) => { const p = game.part(id); if (!p) return; if (p.frames) { for (const c of p.frames[0] || []) go(c.id, join(m, [c.m[0], c.m[1], c.m[2], c.m[3], c.m[4] / 20, c.m[5] / 20])); return; } const b = p.bounds, xs = [b[0], b[1], b[0], b[1]], ys = [b[2], b[2], b[3], b[3]]; for (let i = 0; i < 4; i++) { const x = twip(m[0] * xs[i] + m[2] * ys[i]) + m[4], y = twip(m[1] * xs[i] + m[3] * ys[i]) + m[5]; r = [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)]; } };
    go(id, [1, 0, 0, 1, 0, 0]); return [r[0], r[1], twip(r[2] - r[0]), twip(r[3] - r[1])].map(twip);
  }
  root.coreTables = coreTables; if (typeof module !== 'undefined') module.exports = coreTables;
})(typeof globalThis !== 'undefined' ? globalThis : this);
