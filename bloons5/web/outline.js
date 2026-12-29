// Outlines of a clip as polygons, for the rules: Outline.of(game, id, frame, matrix, steps) gives [{path: [[x, y], ...], name}] in units of the stage; curves in `steps` straight pieces. Fills only; each run is closed, inside is where an odd number of runs lie around a point.
'use strict';
const Outline = {
  of(game, id, frame = 1, m = [1, 0, 0, 1, 0, 0], steps = 8, name = '', out = []) {
    let p = game.part(id); if (!p) return out; if (p.morph) p = p.at(0); const mul = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
    if (p.layers) { for (const l of p.layers) if (l.fill) for (const run of l.path) { const path = [], put = (x, y) => path.push([(m[0] * x + m[2] * y) / 20 + m[4], (m[1] * x + m[3] * y) / 20 + m[5]]); let X = run[0][0], Y = run[0][1]; put(X, Y); for (const e of run.slice(1)) { if (e.length === 4) for (let i = 1; i <= steps; i++) { const t = i / steps, u = 1 - t; put(u * u * X + 2 * u * t * e[0] + t * t * e[2], u * u * Y + 2 * u * t * e[1] + t * t * e[3]); } else put(e[0], e[1]); X = e.at(-2); Y = e.at(-1); } out.push({ path, name, shape: id }); } return out; }
    for (const c of p.frames[Math.min(frame, p.frames.length) - 1] || []) Outline.of(game, c.id, 1, mul(m, [c.m[0], c.m[1], c.m[2], c.m[3], c.m[4] / 20, c.m[5] / 20]), steps, c.name || name, out); return out;
  },
};
if (typeof module !== 'undefined') module.exports = Outline;
