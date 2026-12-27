// Paths, road and water of each track, and the sizes and places the rules need, all measured from the player's own file. Boxes are counted in twips (1/20 of a pixel) as Flash does.
'use strict';
const Tracks = (() => {
  const PLAY = 1540, HITS = 1506, twip = v => Math.floor(v + .5), join = (a, b) => !a ? b : !b ? a : [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3])];
  /** m takes the units of n to its own: first n, then m. Offsets in twips. */
  const mul = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], twip(p[0] * q[4] + p[2] * q[5]) + p[4], twip(p[1] * q[4] + p[3] * q[5]) + p[5]];
  const ONE = [1, 0, 0, 1, 0, 0], turn = d => { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, 0, 0]; };
  /** Boxes are [left, right, top, bottom] in twips. `frame` from 1; `skip`: names left out; `clips`: frames of children by name. */
  function box(game, id, m = ONE, { frame = 1, skip = [], clips = {} } = {}) {
    const t = game.tag(id); if (!t) return null; let b = null;
    const put = r => { for (const x of [r[0], r[1]]) for (const y of [r[2], r[3]]) { const X = twip(m[0] * x + m[2] * y) + m[4], Y = twip(m[1] * x + m[3] * y) + m[5]; b = join(b, [X, X, Y, Y]); } };
    if (t.c === 11 || t.c === 33 || t.c === 37) { put(new Swf.Bits(game.bytes, t.p + 2).rect()); return b; }
    const p = game.part(id); if (p.morph) { put(p.at(0).bounds.map(v => v * 20)); return b; } if (p.layers) { put(p.bounds.map(v => v * 20)); return b; }
    for (const c of p.frames[Math.min(frame, p.frames.length) - 1] || []) if (!skip.includes(c.name)) b = join(b, c.ratio !== undefined && game.part(c.id)?.morph ? morphBox(game, c, mul(m, c.m)) : box(game, c.id, mul(m, c.m), { frame: clips[c.name] || 1 }));
    return b;
  }
  function morphBox(game, c, m) { let b = null; const r = game.part(c.id).at(c.ratio).bounds.map(v => twip(v * 20)); for (const x of [r[0], r[1]]) for (const y of [r[2], r[3]]) { const X = twip(m[0] * x + m[2] * y) + m[4], Y = twip(m[1] * x + m[3] * y) + m[5]; b = join(b, [X, X, Y, Y]); } return b; }
  const meet = (a, b) => a[0] <= b[1] && b[0] <= a[1] && a[2] <= b[3] && b[2] <= a[3];
  const pixels = b => b && b.map(v => v / 20), size = b => b ? [(b[1] - b[0]) / 20, (b[3] - b[2]) / 20] : [0, 0];

  /** One track, `n` from 1: its paths in the order of buildTrack, each {nodes: [[x, y]], verified}, and road and water as boxes [left, right, top, bottom] in stage pixels. */
  function track(game, n) {
    const ids = new Map([...game.names].map(([k, v]) => [v, k])), stage = game.stage().frames.at(-1), at = id => stage.find(c => c.id === id).m, area = at(PLAY);
    const kids = game.part(PLAY).frames[n - 1].map(c => ({ c, kind: ids.get(c.id) || '', name: c.name || '', used: false, done: false, box: box(game, c.id, mul(area, c.m)) }));
    for (const k of kids) if (/^trackPiece/.test(k.kind)) {
      const by = new Map(game.part(k.c.id).frames[0].filter(c => c.name).map(c => [c.name, c])); k.nodes = []; for (let i = 1; by.has('n' + i); i++) k.nodes.push(by.get('n' + i));
      const m = mul(area, k.c.m); k.points = k.nodes.map(c => [c.m[4] / 20 + k.c.m[4] / 20, c.m[5] / 20 + k.c.m[5] / 20]); k.ends = [k.nodes[0], k.nodes.at(-1)].map(c => box(game, c.id, mul(m, c.m)));
    }
    const paths = [];
    for (;;) {
      const entry = kids.find(k => k.kind === 'EntryPoint' && !k.used); if (!entry) break; entry.used = true; const path = { nodes: [], verified: false }; paths.push(path); let end = entry.box;
      for (let i = 0; i < kids.length; i++) {
        const k = kids[i]; if (!k.points || k.done) continue; const [first, last] = k.ends;
        if (meet(first, end)) { path.nodes.push(...k.points); end = last; } else if (meet(last, end)) { path.nodes.push(...[...k.points].reverse()); end = first; } else continue; k.done = true; i = -1;
      }
    }
    // hitTestPoint without its third word asks only for the box.
    for (const p of paths) if (p.nodes.length) { const [x, y] = p.nodes.at(-1).map(v => v * 20); for (const k of kids) if (k.name === 'Exit' && !k.used && x >= k.box[0] && x <= k.box[1] && y >= k.box[2] && y <= k.box[3]) { k.used = true; p.verified = true; } }
    const hits = game.part(HITS).frames[n - 1].filter(c => /^(Path|Water)hit$/.test(ids.get(c.id))).map(c => ({ water: ids.get(c.id) === 'Waterhit', border: /^zorp/.test(c.name || ''), box: pixels(box(game, c.id, mul(at(HITS), c.m))) }));
    return { paths, hits, left: kids.filter(k => k.points && !k.done).length };
  }

  /** Width of each bloon's clip as Bloon's constructor sees it. The first bloon of a rank finds the clip in its first frame; making its pictures leaves the clip in the last frame and, for ranks 13 and 14, turned by 342 degrees, so all later ones find another width. */
  function bloons(game) {
    return Array.from({ length: 14 }, (_, i) => {
      const rank = i + 1, id = game.id('Bloon_' + rank), frames = game.part(id).frames.length, skip = rank > 11 ? ['glue', 'freeze'] : [], turned = rank > 12 ? turn(342) : ONE, w = b => size(b)[0];
      const first = w(box(game, id, ONE, { skip })), later = w(box(game, id, turned, { frame: frames, skip })), k = rank > 12 ? 1.2 : .6; return { rank, frames, labels: game.part(id).labels, first, later, radiusFirst: first * k, radius: later * k };
    });
  }
  /** Width of a clip in each picture while it runs on unseen before the first bloon of its rank (glue and freeze count), and at the last picture. Rank 14: its propellers run too. */
  function running(game, rank) {
    const id = game.id('Bloon_' + rank), n = game.part(id).frames.length, w = b => size(b)[0], at = f => w(rank === 14 ? boxRun(game, id, ONE, f) : box(game, id, ONE, { frame: f })); return { rank, late: w(box(game, id, turn(rank > 12 ? 342 : 0), { frame: n })), widths: Array.from({ length: rank === 13 ? 2 : n }, (_, f) => at(f + 1)) };
  }
  /** Box of a clip whose inner clips stand at the same picture number as itself, counted round. */
  function boxRun(game, id, m, f) {
    const c = game.tag(id)?.c, p = c === 11 || c === 33 || c === 37 ? {} : game.part(id); if (!p.frames) return box(game, id, m); let b = null;
    for (const c of p.frames[(f - 1) % p.frames.length]) { const x = c.name === 'glue' || c.name === 'freeze' ? box(game, c.id, mul(m, c.m)) : boxRun(game, c.id, mul(m, c.m), f); if (x) b = b ? [Math.min(b[0], x[0]), Math.max(b[1], x[1]), Math.min(b[2], x[2]), Math.max(b[3], x[3])] : x; } return b;
  }
  /** Place of the child `name` (dots for deeper ones) in every frame of a clip: [x, y, turn in degrees, id of what is there], or null. */
  function places(game, id, name) {
    const [head, ...rest] = name.split('.'); return game.part(id).frames.map(f => { const c = f.find(c => c.name === head); if (!c) return null; if (rest.length) return places(game, c.id, rest.join('.')); return [c.m[4] / 20, c.m[5] / 20, Math.atan2(c.m[1], c.m[0]) * 180 / Math.PI, c.id, Math.hypot(c.m[0], c.m[1])]; });
  }
  return { track, bloons, running, places, box, size, pixels, turn, mul, count: game => game.part(PLAY).frames.length };
})();
if (typeof module !== 'undefined') { global.Swf ||= require('./swf.js'); module.exports = Tracks; }
