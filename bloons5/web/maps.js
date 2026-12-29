// What stands on a map, as the original's level puts it there (levels.Level.initialise): every named clip in the lower and the upper part, by place and turn only.
'use strict';
const Maps = {
  /** Clip `id` (the map's assetClass): [{id, x, y, turn, z, name, frames}] in drawing order. Sizes, colours and light of the placing are lost in the original as well, and so are clips without a class of their own. */
  parts(game, id) {
    const known = game.known ||= new Set(game.names.values()), out = [], map = game.part(id).frames[0];
    const put = (list, low, under) => list.forEach((c, i) => { const p = game.part(c.id); if (!known.has(c.id) || !p?.frames) return; const n = c.name || '', z = !low ? 999 + under * .001 : /layer|Layer/.test(n) ? -(parseInt(n.slice(5)) || 0) : -999 + i * .001; out.push({ id: c.id, name: n, x: c.m[4] / 20, y: c.m[5] / 20, turn: Math.atan2(c.m[1], c.m[0]), z, frames: p.frames.length }); });
    const part = n => { const c = map.find(c => c.name === n); return c ? game.part(c.id).frames[0] : null; }, bottom = part('bottom'), top = part('top');
    if (bottom) put(bottom, true); if (top) put(top, false, bottom ? bottom.length : 0);
    // Of two at the same height the later one lies on top.
    return out.map((p, i) => [p, i]).sort((a, b) => a[0].z - b[0].z || a[1] - b[1]).map(p => p[0]);
  },
  W: 700, H: 520,
};
if (typeof module !== 'undefined') module.exports = Maps;
