// The outlines of The Space Game's structures, for crisp.js: they only say where the sharp edges are. Light, colour and glow come from the game's own pictures, which are 8 to 30 pixels wide.
// Each drawing covers the same square as its picture, in that picture's pixels.
'use strict';
const Icons = (() => {
  const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), css = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`;
  const linear = (x, x0, y0, x1, y1, ...stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const round = (x, cx, cy, r, ...stops) => { const g = x.createRadialGradient(cx + r * .3, cy - r * .35, 0, cx, cy, r * 1.05); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const circle = (x, cx, cy, r, fill) => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = fill; x.fill(); };
  const ring = (x, cx, cy, r, width, stroke) => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.lineWidth = width; x.strokeStyle = stroke; x.stroke(); };
  const shape = (x, points, fill, line, width = .25) => { x.beginPath(); points.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); if (line) { x.strokeStyle = line; x.lineWidth = width; x.lineJoin = 'round'; x.stroke(); } if (fill) { x.fillStyle = fill; x.fill(); } };
  const box = (x, l, t, w, h, r, fill) => { x.beginPath(); x.roundRect(l, t, w, h, r); x.fillStyle = fill; x.fill(); };
  const polygon = (n, cx, cy, r, turn = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(turn + i * TAU / n), cy + r * Math.sin(turn + i * TAU / n)]);

  /** The round plate that every structure sits on. */
  function plate(x, w, top, bottom, rim = '#646a7c', alpha = 1) {
    const c = w / 2, r = c - (w < 10 ? .6 : .75); x.save(); x.globalAlpha *= alpha; circle(x, c, c, r, linear(x, c + r * .4, c - r, c - r * .4, c + r, top, bottom)); x.restore();

    ring(x, c, c, r, w < 10 ? .45 : .6, css(rgb(rim), .6));
  }
  const RED = '#6d2f3a';

  // ---- solar station ----
  /** One wing, light at its upper right. */
  function panel(x, points, a, b) { const xs = points.map(p => p[0]), ys = points.map(p => p[1]), tone = linear(x, Math.min(...xs), Math.max(...ys), Math.max(...xs), Math.min(...ys), a, b); shape(x, points, tone, tone, 1.3); }
  function solar(x, level, t, low) {
    plate(x, 26, low ? '#171410' : '#111815', low ? '#100e0b' : '#0b110e', low ? RED : undefined); const c = 13, [a, b] = low ? ['#d3b3b8', '#fff6f7'] : ['#98bfc2', '#d2ffff'];
    const side = [[3.75, 10], [4.2, 9.95], [10, 12.8], [10, 13.2], [4.2, 16.1], [3.75, 16.05]], up = [[10.9, 3.75], [11, 10.2], [10.6, 10.1], [6.1, 6.5], [6.2, 6], [8.6, 4.1], [10.5, 3.6]];
    const turned = (points, angle) => points.map(([p, q]) => { const X = p - c, Y = q - c; return [c + X * Math.cos(angle) - Y * Math.sin(angle), c + X * Math.sin(angle) + Y * Math.cos(angle)]; }), mirror = points => points.map(([p, q]) => [26 - p, q]);
    // The first pair opens to both sides like a book; every new pair turns away from the one before it.
    const open = level === 1 ? Math.min(1, t * 1.9) : 1, k = 1 - (1 - open) ** 2; if (k > .02) { x.save(); x.globalAlpha *= Math.min(1, .25 + open); for (const p of [side, mirror(side)]) panel(x, p.map(([X, Y]) => [c + (X - c) * k, Y]), a, b); x.restore(); }
    const pair = (points, open) => { const e = ease(Math.min(1, open * 1.6)); for (const q of [0, Math.PI]) panel(x, turned(points, q - (1 - e) * 1.05), a, b); };
    if (level > 1) pair(up, level === 2 ? t : 1); if (level > 2) pair(mirror(up), t);
    const h = [1.75, 2.3, 3.2][level - 1] - (level > 1 ? (1 - t) * .6 : 0); circle(x, c - .05, c - .05, h, low ? round(x, c, c, h, '#ff4a44', '#c41414', '#6c0808') : round(x, c, c, h, '#ffffff', '#b3bfc4', '#5d5a60'));
  }

  // ---- energy storage ----
  function store(x, level, t) {
    plate(x, 30, '#030303', '#000000', '#686e82');
    // First a ball of light on the ground, then the tank rises out of it.
    const tank = (l, t) => {
      const w = 6.7, bottom = 24.6; if (t < .55) { const r = 3.1 * Math.min(1, t / .45); if (r > .1) { x.beginPath(); x.ellipse(l + w / 2 + (t < .3 ? .4 : 0), 22, r, r * .82, 0, 0, TAU); x.fillStyle = round(x, l + w / 2, 21.8, r, '#ffffff', '#cdd2ee', '#666c8c'); x.fill(); } return; }
      const top = bottom - mix(6.5, 19, Math.min(1, (t - .55) / .42)), body = linear(x, l, 0, l + w, 0, '#1a1a1a', '#3d3d3d', '#302f2f', '#1a1a1a');
      box(x, l, top, w, bottom - top, 2.5, linear(x, l, 0, l + w, 0, '#2f344c', '#8f97bd', '#3b4060')); box(x, l, top, w, 4.4, [2.5, 2.5, 0, 0], linear(x, l, 0, l + w, 0, '#66719a', '#eaf0ff', '#7480ae')); x.fillStyle = body; x.fillRect(l, top + 2.6, w, bottom - top - 5);
      x.beginPath(); x.ellipse(l + w / 2, top + 2.6, w / 2, .7, 0, 0, Math.PI); x.fillStyle = 'rgba(200,212,255,.55)'; x.fill(); 
    }, chip = (l, y, w) => { if (w > .1) { box(x, l, y, w, 9.2, Math.min(.6, w / 2), linear(x, 0, y, 0, y + 9.2, '#dbe5ff', '#a3b2e2')); } };
    if (level === 1) { tank(6.5, t); const k = Math.max(0, Math.min(1, (t - .5) / .25)); chip(16 + 2.1 * (1 - k), 9.9, 4.2 * k); }
    else { tank(6.5, 1); tank(14, t); chip(mix(16, 22.5, ease(Math.min(1, t * 1.7))), 10, 4.3); }
  }

  // ---- repair station ----
  /** `far`: how far out the four rings are, `turn` of the whole. */
  function cross(x, far, turn, [line, arm, armEnd, hub], thin = 1) {
    const c = 14.15, d = 9 * far; x.save(); x.translate(c, 13.75); x.rotate(turn);
    for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * TAU / 4); if (d > 3) shape(x, [[-2.5, 0], [2.5, 0], [1.3, -Math.min(4.3, d - 3)], [1.25, -(d - 2.9)], [-1.25, -(d - 2.9)], [-1.3, -Math.min(4.3, d - 3)]], linear(x, 0, 0, 0, -d + 3, arm, armEnd)); ring(x, 0, -d, 3.3 * Math.min(1, .45 + .55 * far), 1.1, line, thin); x.restore(); }
    x.restore(); circle(x, c, 13.65, 3.05, hub(x, c, 13.65, 3.05));
  }
  function repair(x, t) { plate(x, 28, '#030303', '#000000', '#5f6578'); cross(x, mix(.36, 1, ease(t)), -(1 - ease(t)) * TAU / 4, ['#9a9796', '#86bdb0', '#5f9286', (x, a, b, r) => round(x, a, b, r, '#ffffff', '#c9c7c7', '#544c4a')]); }
  function repairPlan(x, top, bottom, line, hub) { plate(x, 28, top, bottom, line, .87); x.save(); x.globalAlpha *= .75; cross(x, 1, 0, [line, line, line, (x, a, b, r) => round(x, a, b, r, hub, line, line)], 0); x.restore(); }

  // ---- pulse laser and its two bigger forms ----
  const square = (x, half, turn, colours) => { const r = half * Math.SQRT2; shape(x, polygon(4, 11, 11, r, turn + TAU / 8), linear(x, 11 + half, 11 - half, 11 - half, 11 + half, ...colours), css(rgb(colours[1]), .8), .3); };
  function laser(x, level, t, low) {
    plate(x, 22, '#020202', '#000000', low ? RED : '#565b6c'); const c = low ? ['#ff5a55', '#e52a2a'] : ['#ffff80', '#e2df5e'], q = TAU / 8, wire = low ? '#a01f1f' : '#8f8d3c', bright = low ? '#dc2e2e' : '#d3d05a';
    if (level === 1) { const i = Math.round(t * 10), s = [.55, .8, 1.5, 1.9, 2.45, 2.95, 3.3, 3.9, 4.45, 3.75, 3.05][i]; square(x, s, Math.max(0, i - 3) / 7 * 3 * q, i < 2 && !low ? ['#d8d8c8', '#8a8a80'] : c); return; }
    const e = ease(t), k = level === 2 ? e : 1, R = mix(5, level === 2 ? 8.75 : 8.85, k), turn = level === 4 ? q + e * q : q; x.save(); if (level === 2) x.globalAlpha *= Math.min(1, t * 2);
    const tone = level === 2 ? wire : level === 3 ? css(rgb(wire).map((v, i) => mix(v, rgb(bright)[i], e))) : bright; x.strokeStyle = wire; x.lineWidth = .95; x.beginPath(); for (let i = 0; i < 4; i++) { const a = turn + i * TAU / 4; x.moveTo(11, 11); x.lineTo(11 + R * Math.cos(a), 11 + R * Math.sin(a)); } x.stroke(); ring(x, 11, 11, R, 1.25, tone); x.restore();
    if (level < 4) { const p = level === 2 ? e : 1; if (p < .02) square(x, 3.05, q, c); else { shape(x, Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? mix(3.35, 3.55, p) : i % 4 ? mix(3.1, 3.9, p) : 4.35, a = i * TAU / 16; return [11 + r * Math.cos(a), 11 + r * Math.sin(a)]; }), linear(x, 14, 8, 8, 14, ...c), css(rgb(c[1]), .8), .3);  } } else square(x, mix(3.2, 4.95, e), q + e * q, c);
  }
  /** Four muzzles around a pyramid. */
  function plasma(x, level, t, low) {
    plate(x, 22, '#020202', '#000000', low ? RED : '#565b6c'); const e = ease(t), at = (a, b, c) => level === 1 ? a : level === 2 ? mix(a, b, e) : mix(b, c, e), s = at(3.05, 4, 4.05), w = at(1.5, 1.6, 2.95), far = at(6.9, 7.7, 9.15), c = 11;
    if (level === 1 && t < .45) { const k = t / .45; square(x, 3.05 * mix(1, .85, k), mix(TAU / 8, 0, k), ['#ffff80', '#e2df5e']); square(x, 2.6 * k, mix(TAU / 8, 0, k), ['#b57f31', '#6b4619']); return; }
    const out = level === 1 ? mix(s, far, ease((t - .45) / .55)) : far, [top, left, right, low1] = low ? ['#ff5a55', '#ec3434', '#ff4a48', '#e93030'] : ['#ffd27a', '#e6ab5b', '#ffcd74', '#e2a75a'];
    x.save(); x.beginPath(); x.arc(c, c, 10.2, 0, TAU); x.clip();
    for (const [i, tone] of [top, right, low1, left].entries()) { x.save(); x.translate(c, c); x.rotate(i * TAU / 4); if (out - s > .1) { box(x, -w, -out, w * 2, out - s + .2, [.7, .7, 0, 0], tone); } x.restore(); } 
    const [a, b, d, f] = low ? ['#d00808', '#a00505', '#620303', '#520303'] : ['#d3983c', '#a5772e', '#5b3c1c', '#4b3013']; shape(x, [[c - s, c - s], [c + s, c - s], [c + s, c + s]], a, a, .3); shape(x, [[c - s, c - s], [c + s, c + s], [c - s, c + s]], d, d, .3);

  }

  // ---- missile launcher ----
  const UP = -TAU / 4;
  function rocket(x, level, t) {
    plate(x, 22, '#12131d', '#0d0e15', '#646a7c', .82); const e = ease(t), c = 10.85, cy = 11.1; let R = 6.95, r = 4.95, bright = 0, n = 0, turn = UP;
    if (level === 1) { R = mix(4.3, 6.95, e); r = mix(2.8, 4.95, e); turn -= (1 - e) * TAU / 5; } else if (level === 2) { r = mix(4.95, 3.15, e); bright = e; } else { r = 3.2; bright = 1; n = e; turn += e * TAU / 10; R = mix(6.95, 6.6, e); }
    // The biggest one: the ring turns half way round and lets five fins out.
    if (n) for (let i = 0; i < 5; i++) { const a = UP + i * TAU / 5, k = 5.6 + 3.9 * n, p = d => [c + 6.3 * Math.cos(a + d), cy + 6.3 * Math.sin(a + d)]; shape(x, [[c + k * Math.cos(a), cy + k * Math.sin(a)], p(-.46), p(.46)], linear(x, c + 8, cy - 8, c - 8, cy + 8, '#ffffff', '#cdcaca', '#7f7a7a'), 'rgba(255,255,255,.25)', .15); }
    const a = css([mix(208, 255, bright), mix(62, 90, bright), mix(128, 160, bright)]), b = css([mix(140, 190, bright), mix(20, 38, bright), mix(72, 104, bright)]), tone = linear(x, c + R * .7, cy - R, c - R * .7, cy + R, a, b), inner = polygon(5, c, cy, r, turn);
    shape(x, polygon(10, c, cy, 1, turn).map(([p, q], i) => { const k = i % 2 ? R * mix(.809, .93, n) : R; return [c + (p - c) * k, cy + (q - cy) * k]; }), tone, tone, .5); shape(x, inner, '#343332', '#343332', .5);
  }
  function rocketPlan(x, top, bottom, a, b) { plate(x, 22, top, bottom, a, .82); const c = 10.9, cy = 11; x.save(); x.globalAlpha *= .55; shape(x, polygon(5, c, cy, 6.9, UP), a); x.globalAlpha *= .9; shape(x, polygon(10, c, cy, 1, UP).map(([p, q], i) => { const k = i % 2 ? 2.7 : 4.9; return [c + (p - c) * k, cy + (q - cy) * k]; }), b); x.restore(); }

  // ---- relay and miner ----
  function relay(x, t) { plate(x, 8, '#050505', '#000000', '#3b3e4c'); const e = ease(t), r = 2.95 * e; if (r > .05) shape(x, polygon(5, 3.95, 4, r, (1 - e) * 1.2), linear(x, 6, 1.5, 2.5, 6.5, ...(t < .5 ? ['#c9cdd2', '#8b9096'] : ['#74c3ec', '#4a88a8'])), t < .5 ? '#a4a8ae' : '#6fb6da', .14); }
  function miner(x, level, t, low) {
    plate(x, 15, '#020202', '#000000', '#444856'); const e = ease(t), two = level === 2 ? e : 0, grey = ['#8f938f', '#c6cfc6', '#8c928a', '#4e4844', '#26211f'], blue = c => { const lo = Math.min(...c), d = Math.max(...c) - lo; return [lo + d * .06, lo + d * .3, lo + d * .95]; };
    const own = (low ? ['#8e1414', '#e04040', '#a42222', '#5a1010', '#2e0606'] : ['#1fae1f', '#48f048', '#26a326', '#125c12', '#063006']).map(h => css(level === 2 ? blue(rgb(h)) : rgb(h)));
    // It starts as a ball of light, which turns to the side and becomes the front of the barrel.
    if (level === 1 && t < .15) { const r = 2.9 + t * 3; circle(x, 7.3, 7, r, round(x, 7.3, 7, r, '#ffffff', '#cfe8cf', '#5f7a5f')); return; }
    // One rounded body that narrows into its nose; the bigger one has a pale collar between the two.
    const deep = (low ? grey : own).map(c => c.replace(/^rgba\((\d+),(\d+),(\d+)/, (_, r, g, b) => 'rgba(' + [r, g, b].map(v => Math.round(v * (low ? 1 : .62)))));
    const l = mix(4.7, 5.9, two), r = mix(10.75, low ? 11.3 : 12.1, two), fill = (top, bottom, stops) => { x.fillStyle = linear(x, 0, top, 0, bottom, ...stops); x.fill(); };
    const nose = (tip, end, half) => { x.beginPath(); x.moveTo(end, 6.9 - half); x.bezierCurveTo(tip + .9, 6.9 - half * .85, tip, 6.9 - half * .5, tip, 6.9); x.bezierCurveTo(tip, 6.9 + half * .5, tip + .9, 6.9 + half * .85, end, 6.9 + half); x.closePath(); };
    nose(mix(3.15, 2, two), l + 1.4, mix(2.7, 2.5, two)); fill(4, 9.8, deep);
    if (two) { x.save(); x.globalAlpha *= two; x.beginPath(); x.moveTo(6.6, 3.2); x.bezierCurveTo(4.4, 3.3, 3.9, 4.2, 3.85, 5.2); x.lineTo(3.85, 8.6); x.bezierCurveTo(3.9, 9.8, 4.4, 10.5, 6.6, 10.6); x.closePath(); fill(3.2, 10.6, grey); x.restore(); }
    x.beginPath(); x.moveTo(l + 2, 3); x.lineTo(r - 1.5, 3); x.bezierCurveTo(r - .4, 3, r, 3.7, r, 4.8); x.bezierCurveTo(r + .18, 6.2, r + .18, 7.6, r, 9); x.bezierCurveTo(r, 10.1, r - .5, 10.8, r - 1.6, 10.8); x.lineTo(l + 2.1, 10.8); x.bezierCurveTo(l + .9, 10.7, l + .4, 9.9, l + .1, 8.8); x.bezierCurveTo(l - .1, 7.6, l - .1, 6.2, l + .1, 5.1); x.bezierCurveTo(l + .4, 3.9, l + .9, 3.1, l + 2, 3); x.closePath(); fill(3, 10.8, own);
    if (level === 1 && t < .75) { x.save(); x.globalAlpha *= 1 - (t - .15) / .6; x.beginPath(); x.ellipse(r - .7, 6.95, 1.9 * (1 - t), 3.7, 0, 0, TAU); x.fillStyle = linear(x, 0, 3.2, 0, 10.8, '#f4fff4', '#9db59d'); x.fill(); x.restore(); }
  }

  // Which picture shows what: first id, number of pictures (every second id), drawing at `t` from 0 to 1.
  const ALL = new Map(), one = (id, w, draw, last = true) => ALL.set(id, { w, draw, last }), run = (id, n, w, draw) => { for (let i = 0; i < n; i++) one(id + i * 2, w, x => draw(x, n > 1 ? i / (n - 1) : 1), i === n - 1); };
  const flat = (id, w, a, b, rim) => one(id, w, x => plate(x, w, a, b, rim));
  flat(29, 26, '#4781a5', '#396780', '#5d8198'); flat(33, 26, '#a20000', '#820000', '#7d3a44'); flat(35, 26, '#151512', '#100e0c'); run(45, 11, 26, (x, t) => solar(x, 1, t)); one(68, 26, x => solar(x, 1, 1, true)); run(71, 10, 26, (x, t) => solar(x, 2, t)); one(92, 26, x => solar(x, 2, 1, true)); run(95, 10, 26, (x, t) => solar(x, 3, t)); one(116, 26, x => solar(x, 3, 1, true));
  flat(120, 30, '#0d50b8', '#0a4092', '#5f7fb4'); flat(122, 30, '#c60d0d', '#a00a0a', '#a05c62'); flat(124, 30, '#0e1512', '#0a0f0d'); run(126, 11, 30, (x, t) => store(x, 1, t)); run(151, 10, 30, (x, t) => store(x, 2, t));
  one(173, 28, x => repairPlan(x, '#14808e', '#125f6b', '#6f9ea2', '#b9cacc')); one(177, 28, x => repairPlan(x, '#a81a24', '#80121a', '#b0686e', '#cfaaab')); one(179, 28, x => repairPlan(x, '#12131d', '#0d0e15', '#4a4a4e', '#76757a')); run(181, 11, 28, repair);
  flat(205, 22, '#006cc0', '#005596', '#4680b0'); flat(207, 22, '#cc0000', '#9c0000', '#8a434e'); flat(209, 22, '#020202', '#000000', '#565b6c'); run(211, 11, 22, (x, t) => laser(x, 1, t)); one(234, 22, x => laser(x, 1, 1, true));
  run(237, 11, 22, (x, t) => laser(x, 2, t)); one(260, 22, x => laser(x, 2, 1, true)); run(263, 10, 22, (x, t) => laser(x, 3, t)); one(284, 22, x => laser(x, 3, 1, true)); run(287, 10, 22, (x, t) => laser(x, 4, t)); one(308, 22, x => laser(x, 4, 1, true));
  run(311, 11, 22, (x, t) => plasma(x, 1, t)); one(334, 22, x => plasma(x, 1, 1, true)); run(337, 10, 22, (x, t) => plasma(x, 2, t)); one(358, 22, x => plasma(x, 2, 1, true)); run(361, 10, 22, (x, t) => plasma(x, 3, t)); one(382, 22, x => plasma(x, 3, 1, true));
  one(386, 22, x => rocketPlan(x, '#bb70c8', '#9458a0', '#a98aae', '#d2bcd6')); one(388, 22, x => rocketPlan(x, '#b40c14', '#8a0e16', '#b0585e', '#d79a9e')); one(390, 22, x => rocketPlan(x, '#12131d', '#0d0e15', '#444447', '#88878c')); run(392, 11, 22, (x, t) => rocket(x, 1, t)); run(415, 10, 22, (x, t) => rocket(x, 2, t)); run(436, 10, 22, (x, t) => rocket(x, 3, t));
  flat(458, 8, '#519abb', '#42849a', '#5e8da3'); flat(461, 8, '#c40000', '#ac0000', '#a0282b'); flat(463, 8, '#020202', '#000000', '#3b3e4c'); run(465, 11, 8, relay);
  flat(490, 15, '#23cc00', '#1ba800', '#72a270'); flat(492, 15, '#dc0000', '#ba0000', '#a86a70'); flat(494, 15, '#020202', '#000000', '#5c6070'); run(496, 10, 15, (x, t) => miner(x, 1, t)); one(517, 15, x => miner(x, 1, 1, true)); run(520, 10, 15, (x, t) => miner(x, 2, t)); one(541, 15, x => miner(x, 2, 1, true));

  /** Whether picture `id` of this game is one of these: the game is The Space Game and the size fits. */
  const has = (game, id, image) => ALL.has(id) && !game.id('ship8') && !!image && Math.abs(image.width / image.height - 1) < .01 && Number.isInteger(image.width / ALL.get(id).w);
  /** Draws the outlines of picture `id`, `width` across. */
  function outline(x, id, width) { const { w, draw } = ALL.get(id); x.save(); x.scale(width / w, width / w); draw(x); x.restore(); }
  /** Puts the sharp picture where the game's own would be: `x` has that picture's pixels as units. */
  const paint = (x, icon, width) => { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(icon, 0, 0, width, width); };
  return { has, outline, paint, ALL };
})();
