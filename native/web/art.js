// Draws the game's own shapes and pictures, once, onto one big sheet. The order of the pieces is fixed in sim/src/draw.rs.
'use strict';
const Art = (() => {
  const mul = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
  let shapes = 0;
  const ONE = [1, 0, 0, 1, 0, 0], units = m => [m[0], m[1], m[2], m[3], m[4] / 20, m[5] / 20];
  // Parts that the game shows, hides or stretches by itself.
  const HIDDEN = new Set(['mcLife', 'mcEnergy', 'mcEnergy1', 'mcEnergy2', 'mcLow', 'mcOtherRange', 'mcEnergyRange', 'mcCB', 'mcShield', 'mcClick']);

  /** All shapes of a clip at one frame (from 0), lowest first. `step`: frame of its direct children. */
  function flatten(game, id, frame = 0, m = ONE, alpha = 1, step = 0, out = [], add = false) {
    const part = game.part(id);
    if (part.layers) { out.push({ part, m, alpha, add }); return out; }
    for (const c of part.frames[Math.min(frame, part.frames.length - 1)] || []) {
      const a = alpha * (c.colours ? c.colours.m[3] : 1);
      if (!HIDDEN.has(c.name) && a > 0 && game.part(c.id)) flatten(game, c.id, step, mul(m, units(c.m)), a, 0, out, add || c.blend === 8);
    }
    return out;
  }
  const glowing = (list, glow, zoom = 1) => Object.assign(list, { glow, zoom });
  // A glow keeps its width on the screen, so ships with one are drawn for several zoom levels. sim/src/draw.rs has the same list.
  const LEVELS = [1, .72, .52, .38, .27, .2];
  const named = (game, id, frame, name) => (game.part(id).frames[frame] || []).find(c => c.name === name);

  function box(list) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const { part: { bounds: [l, r, t, b] }, m } of list)
      for (const [x, y] of [[l, t], [r, t], [l, b], [r, b]]) { const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    return [x0, y0, x1, y1];
  }

  /** Loads the pictures that these shapes are filled with. */
  async function prepare(game, lists) {
    const ids = new Set(); for (const l of lists) for (const { part } of l) for (const { fill } of part.layers) if (fill && fill.bitmap !== undefined && fill.bitmap !== 65535) ids.add(fill.bitmap);
    const images = new Map(); await Promise.all([...ids].map(async id => images.set(id, await game.bitmap(id)))); return images;
  }

  const css = ([r, g, b, a]) => `rgba(${r},${g},${b},${a})`;
  /** `m` takes units to pixels. No line gets thinner than `thin` pixels. */
  function paint(x, images, list, m, thin) {
    for (const s of list) {
      const t = mul(m, s.m), k = [t[0] / 20, t[1] / 20, t[2] / 20, t[3] / 20, t[4], t[5]], size = Math.sqrt(Math.abs(t[0] * t[3] - t[1] * t[2]));
      x.globalAlpha = s.alpha; x.globalCompositeOperation = s.add ? 'lighter' : 'source-over';
      for (const { fill, line, path } of s.part.layers) {
        x.setTransform(...k); x.beginPath();
        for (const run of path) {
          x.moveTo(run[0][0], run[0][1]);
          for (let i = 1; i < run.length; i++) { const p = run[i]; if (p.length === 4) x.quadraticCurveTo(...p); else x.lineTo(p[0], p[1]); }
        }
        const style = f => {
          if (f.colour) return css(f.colour);
          if (f.gradient) { const g = f.gradient === 'linear' ? x.createLinearGradient(-16384, 0, 16384, 0) : x.createRadialGradient(f.focus * 16384, 0, 0, 0, 0, 16384); for (const [o, c] of f.stops) g.addColorStop(o, css(c)); return g; }
          const im = images.get(f.bitmap); return im && x.createPattern(im, f.repeat ? 'repeat' : 'no-repeat');
        };
        const own = fill && images.get(fill.bitmap); if (own?.icon) { x.save(); x.clip('evenodd'); if (fill.m) x.transform(...fill.m); Icons.paint(x, own.icon, own.width); x.restore(); continue; }
        if (fill) { const st = style(fill); if (!st) continue; if (fill.m) { x.transform(...fill.m); } x.fillStyle = st; x.imageSmoothingQuality = 'high'; x.fill('evenodd'); }
        else { x.strokeStyle = line.fill ? style(line.fill) : css(line.colour); x.lineWidth = Math.max(line.width, thin * 20 / size); x.lineCap = ['round', 'butt', 'square'][line.cap || 0]; x.lineJoin = ['round', 'bevel', 'miter'][line.join || 0]; x.stroke(); }
      }
    }
  }

  /** The pieces in the order that sim/src/draw.rs expects. Each is a list of shapes; empty where the game has none. */
  function pieces(game) {
    const id = n => game.id(n), more = !!id('ship8'), pieces = [], centres = [], offsets = [];
    // `more`: what only Missions has. The Space Game leaves those places empty.
    // Ships turn around their own middle, which sits a little beside their place.
    const turned = m => [...m.slice(0, 4), 0, 0];
    const ship = n => { const c = id('ship' + n) && named(game, id('ship' + n), 0, 'mcShip'); return c && { c, m: units(c.m) }; };
    for (let n = 1; n <= 8; n++) { const s = ship(n); pieces.push(s ? glowing(flatten(game, s.c.id, 0, turned(s.m)), s.c.glow) : []); offsets.push(s ? s.m.slice(4) : [0, 0]); }
    {
      const s = ship(3), [glow, body] = game.part(s.c.id).frames[1].filter(c => !HIDDEN.has(c.name));
      pieces.push(flatten(game, body.id, 0, mul(turned(s.m), units(body.m))), flatten(game, glow.id, 0, mul(turned(s.m), units(glow.m))));
    }
    for (let f = 0; f < 3; f++) pieces.push(f < game.part(id('rocket')).frames.length ? flatten(game, id('rocket'), f) : []);
    pieces.push(flatten(game, named(game, id('repair1'), 0, 'mcShip').id));
    pieces.push(flatten(game, id('explode1')), flatten(game, id('explode2'), 0), flatten(game, id('explode2'), 1));
    for (let f = 0; f < 7; f++) {
      const all = game.part(id('explode3')).frames[f], loose = [1, 2, 3, 4].map(i => all.find(c => c.name === 'g' + i));
      pieces.push(all.filter(c => !loose.includes(c)).flatMap(c => flatten(game, c.id, 0, units(c.m)))); centres.push([0, 0]);
      for (const c of loose) { const m = c && units(c.m); pieces.push(c ? flatten(game, c.id, 0, [...m.slice(0, 4), 0, 0]) : []); centres.push(c ? m.slice(4) : [0, 0]); }
    }
    pieces.push(flatten(game, id('star')));
    for (const name of ['mcFull', 'mcEmpty']) { const c = named(game, id('asteroid'), 0, name); for (let f = 0; f < 25; f++) pieces.push(flatten(game, c.id, f, units(c.m))); }
    const stations = ['Energy', 'Store', 'Repair', 'Laser', 'Rocket', 'Relay', 'Miner'].map(n => id('building' + n));
    for (const s of stations) for (let f = 0; f < 18; f++) {
      const frame = f && game.part(s).frames[f - 1], kid = frame && frame.find(c => !HIDDEN.has(c.name)), kids = kid && game.part(kid.id).frames;
      // The change ends when its last frame sends the station on, so that frame is never seen.
      const steps = f >= 4 && f % 2 === 0 && kids ? Math.min(23, kids.length - 1) : 1;
      for (let i = 0; i < 24; i++) pieces.push(frame && i < steps ? flatten(game, s, f - 1, ONE, 1, i) : []);
    }
    for (const s of stations) for (let f = 0; f < 18; f++) { const c = f && named(game, s, f - 1, 'mcLow'); pieces.push(c ? flatten(game, c.id, 0, units(c.m)) : []); }
    const ring = named(game, id('ship4'), 0, 'mcShield'); pieces.push(flatten(game, ring.id, 0, units(ring.m)));
    const bars = [];
    if (more) bars.push(...missionParts(game, pieces)); else for (let i = 0; i < 15; i++) { const s = i && i < 8 && ship(i), c = s && game.part(s.c.id).frames[0].find(c => c.name === 'mcCB'); pieces.push(c ? flatten(game, c.id, 0, mul(turned(s.m), units(c.m))) : []); }
    const glows = []; for (const n of [6, 8]) { const s = ship(n); glows.push(n - 1); for (const z of LEVELS.slice(1)) { glows.push(pieces.length); pieces.push(s ? glowing(flatten(game, s.c.id, 0, turned(s.m)), s.c.glow, z) : []); } }
    return { pieces, glows, centres: centres.concat(offsets, bars) };
  }

  /** Parts of the biggest ship and of the mission buildings. Returns place and height of the super miner's bars in each frame. */
  function missionParts(game, pieces) {
    const id = n => game.id(n);
    // The biggest ship carries a part that does not turn with it, on top of its hit points.
    const big = game.part(id('ship8')).frames[0].find(c => !c.name); pieces.push(flatten(game, big.id, 0, units(big.m)));
    // The super miner: its body, a charge bar that grows, the beam it works with. Then what stays on top of the firing weapon, and the jump ship.
    const miner = game.part(id('superminermine')).frames, [body] = miner[0].filter(c => c.depth === 4), charge = f => miner[f].filter(c => c.id === miner[0].find(q => q.depth === 9).id).sort((a, b) => a.m[4] - b.m[4]);
    pieces.push(flatten(game, body.id, 0, units(body.m)), flatten(game, charge(0)[0].id)); const beam = miner[80].find(c => c.depth === 5);
    for (let f = 0; f < 10; f++) pieces.push(flatten(game, beam.id, f, units(beam.m)));
    const top = game.part(id('empbuilding')).frames[92].find(c => c.depth === 2), jump = game.part(id('jumpship')).frames[0].find(c => c.name === 'mcShip'), hull = game.part(jump.id).frames[0].find(c => c.depth === 1);
    pieces.push(flatten(game, top.id, 0, units(top.m)), flatten(game, hull.id, 0, mul(units(jump.m), units(hull.m))));
    const bars = []; for (let f = 0; f < 80; f++) for (const c of charge(f)) bars.push([c.m[5] / 20, c.m[3]]);
    return bars;
  }

  /** A piece with the soft light around it that its placement asks for. Three box blurs in a row are close to a bell curve. */
  function paintGlow(x, images, list, m, thin, w, h, one) {
    const c = new OffscreenCanvas(w, h), { colour, strength } = list.glow; paint(c.getContext('2d'), images, list, m, thin);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowColor = css([...colour.slice(0, 3), colour[3] * strength]); x.shadowBlur = spread(list.glow, one) * 2;
    return c;
  }
  /** Standard deviation of a glow in pixels; `one` is how many pixels a unit of the game takes. */
  const spread = ({ blur }, one) => Math.sqrt((((blur - 1) * one + 1) ** 2 - 1) / 4);

  /** Packs the pieces at `k` pixels per unit. `upload(canvas, y)` gets the sheet in strips. Returns [x, y, w, h, sheet x, y, w, h] per piece. */
  function pack(pieces, images, k, width, thin, upload) {
    const GAP = 4, same = new Map(), table = new Float64Array(pieces.length * 8), jobs = [];
    pieces.forEach((list, i) => {
      if (!list.length) return;
      const n = k * (list.zoom || 1), key = list.map(s => [s.part.key ??= ++shapes, s.alpha, ...s.m].join()).join('|') + n, j = same.get(key); if (j) return void j.to.push(i);
      const PAD = 2 + (list.glow ? Math.ceil(spread(list.glow, k) * 3) : 0), [x0, y0, x1, y1] = box(list), l = Math.floor(x0 * n) - PAD, t = Math.floor(y0 * n) - PAD, job = { list, to: [i], n, l, t, w: Math.ceil(x1 * n) + PAD - l, h: Math.ceil(y1 * n) + PAD - t }; same.set(key, job); jobs.push(job);
    });
    jobs.sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0;
    for (const j of jobs) { if (x + j.w > width) { x = 0; y += row; row = 0; } j.x = x; j.y = y; x += j.w + GAP; row = Math.max(row, j.h + GAP); }
    const height = y + row, STRIP = 512; let from = 0;
    while (from < jobs.length) {
      const top = jobs[from].y; let to = from, h = 0; while (to < jobs.length && (jobs[to].y === top || jobs[to].y + jobs[to].h - top <= STRIP)) { h = Math.max(h, jobs[to].y + jobs[to].h - top); to++; }
      const c = new OffscreenCanvas(width, h + GAP), g = c.getContext('2d');
      for (const j of jobs.slice(from, to)) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(j.x, j.y - top, j.w, j.h); g.clip(); if (j.list.glow) { const c = paintGlow(g, images, j.list, [j.n, 0, 0, j.n, -j.l, -j.t], thin, j.w, j.h, k); g.drawImage(c, j.x, j.y - top); } else paint(g, images, j.list, [j.n, 0, 0, j.n, j.x - j.l, j.y - top - j.t], thin); g.restore(); for (const i of j.to) table.set([j.l / j.n, j.t / j.n, j.w / j.n, j.h / j.n, j.x, j.y, j.w, j.h], i * 8); }
      from = to; jobs.strips = (jobs.strips || []).concat({ c, top });
    }
    upload(height, jobs.strips); return table;
  }
  return { flatten, prepare, paint, pieces, pack };
})();
