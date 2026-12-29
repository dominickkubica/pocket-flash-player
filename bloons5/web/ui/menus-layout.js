// Where the menus stand on a phone: places only, nothing is drawn here (web/ui/menus.js does). Everything is in points of a screen w x h; a place is [x, y, k]: where the zero point of the original's clip lies, k points per unit of its 800 x 600 stage.
// `free`: the edges the phone keeps for itself [top, right, bottom, left].
'use strict';
const MenusLayout = {
  /** The village. Sideways it stands in the middle and its land goes on to both sides, turned over at the edges; upright the original's sky and hills, from its opening, stand above it. */
  village(w, h, [t, r, b, l]) {
    const up = h > w; if (up) { const k = w / 800, y = h - 600 * k; return { up, k, land: [{ x: 0, y }], sky: { x: w / 2, y: y - 640 * k + 300 * k }, top: y, rank: [l + 10, t + 6, .8], more: [l + 16, t + 54, .5], money: [w - r - 130, t + 6, .8], sound: [w - r - 46, t + 40, .95], music: [w - r - 90, t + 40, .95] }; }
    const k = h / 600, x = (w - 800 * k) / 2, land = [{ x, y: 0 }]; for (let i = 1; x - (i - 1) * 800 * k > 0; i++) for (const s of [-i, i]) land.push({ x: x + s * 800 * k, y: 0, flip: !!(i & 1) }); return { up, k, land, sky: null, top: 0, rank: [Math.max(l, 14), 10, .8], more: [Math.max(l, 14) + 6, 56, .5], money: [w - Math.max(r, 14) - 120, 10, .8], sound: [w - Math.max(r, 14) - 40, h - Math.max(b, 12) - 40, 1], music: [w - Math.max(r, 14) - 86, h - Math.max(b, 12) - 40, 1] };
  },
  /** A window whose picture covers `box` of its clip, as large as fits, in the middle. */
  board(w, h, [t, r, b, l], [x0, y0, x1, y1], most = 1.15) { const W = w - Math.max(l, r) * 2, H = h - t - b, k = Math.min(W / (x1 - x0), H / (y1 - y0), most); return [w / 2 - (x0 + x1) / 2 * k, t + H / 2 - (y0 + y1) / 2 * k, k]; },
  /** The planks cover everything. */
  planks(w, h) { const sx = w / 722, sy = h / 536; return { x: -45 * sx, y: -34 * sy, sx, sy }; },
  /** Six tracks: 2 x 3 upright, 3 x 2 sideways with the arrows beside them. `lean`: how the original has pinned each one. */
  tracks(w, h, [t, r, b, l]) {
    const up = h > w, cols = up ? 2 : 3, rows = 6 / cols, side = up ? 6 : Math.max(l, r, 12) + 82, head = up ? 92 : 46, foot = up ? 96 : 4, W = w - 2 * side, H = h - t - b - head - foot, cw = 246, ch = 204, k = Math.min(W / cols / cw, H / rows / ch), gx = Math.min(W / cols, cw * k * 1.12), gy = Math.min(H / rows, ch * k * 1.12), X = w / 2 - cols * gx / 2, Y = t + head + (H - rows * gy) / 2, maps = [];
    for (let i = 0; i < 6; i++) maps.push([X + (i % cols + .5) * gx - 117 * k, Y + (Math.floor(i / cols) + .5) * gy - 97 * k, k]);
    const n = up ? 1.05 : .95, low = up ? h - b - 78 : h - b - 74; return { maps, lean: [-4.5, 4, -4.5, 0, -4, .6], title: [w / 2, t + (up ? 26 : 10), up ? 1.1 : .75], prev: [Math.max(l, 14) + 8, low, n], next: [w - Math.max(r, 14) - 56, low, n], close: [w - Math.max(r, 14) - 56, t + 12, up ? 1 : .9], load: up ? [w / 2 - 66, low + 8, 1] : [Math.max(l, 14) - 2, t + 16, .62] };
  },
};
if (typeof module !== 'undefined') module.exports = MenusLayout;
