// Where the title and the windows stand when the whole phone is used: places only, nothing is drawn here (web/title.js and web/screen.js do; pictures: tests/menu-full.js).
// Everything is in points of a screen w x h; x, y: where the corner of the original's 640 stage would lie, k: points per stage unit. The original square in the phone is at 0.6875.
'use strict';
const MenuLayout = (() => {
  /** The middle of each window on the original's stage. */
  const MIDDLE = { chooseDiffBox: [305, 322], collectUnlockBox: [274, 290], challengepanel: [323, 287], winpanel: [323, 287], areyousure: [293, 230], losepanel: [268, 308], saveGameBox: [294, 245], alertbox: [317, 286] };
  /** The track window: its middle, its box, and the lower edge of its lowest button. */
  const TRACKS = { middle: [319, 325], box: [47, 26, 594, 628], low: 616 };
  /** The original's landscape: down to SKY stage units there is only sky; it covers WIDE units. */
  const SKY = 365, WIDE = 640;
  /** On the title: the uppermost and lowest edge of the buttons, where monkey and logo begin, how wide the buttons are with the balloons beside them. */
  const BUTTONS = { top: 55, bottom: 479, wide: 680 }, LOGO = 425;

  /** Upright the landscape stands at the bottom, its sky goes on upwards and the buttons are larger. */
  const titleUp = (w, h, [t]) => {
    const k = w / 640, y = h - 672 * k, spare = q => y + LOGO * k - t - (BUTTONS.bottom - BUTTONS.top) * q; let q = .78 * w / 440; if (spare(q) < 0) q *= (y + LOGO * k - t) / ((BUTTONS.bottom - BUTTONS.top) * q); const u = w / 440;
    return { k, land: [{ x: 0, y }], sky: y + SKY * k, clouds: [{ x: 0, y: 40 * u }, { x: -60 * u, y: 330 / 494 * y }], front: { x: 0, y }, version: { x: 0, y }, buttons: { x: (w - BUTTONS.wide * q) / 2, y: t + Math.max(0, spare(q)) * .194 - BUTTONS.top * q, k: q } };
  };
  /** Sideways the original's picture stands in the middle at its size; the landscape goes on to both sides, turned over at its edges. */
  const titleSide = (w, h, [, , , l]) => {
    const k = h / 640, x = (w - h) / 2, u = h / 440, land = [{ x, y: 0 }]; for (let i = 1; x - i * h > -h; i++) for (const s of [-i, i]) land.push({ x: x + s * h, y: 0, flip: !!(i & 1) });
    return { k, land, sky: 0, clouds: [{ x: x - h - 25 * u, y: 12 * u }, { x: x + h - 15 * u, y: -8 * u }, { x, y: 0 }], front: { x, y: 0 }, version: { x: l, y: -4 * u }, buttons: { x, y: 0, k } };
  };
  /** The windows of a game stand over the middle of the map, the tracks in the middle of the screen. Upright all are about 15 % larger than on the original square. */
  const windows = (w, h, [t, , b], [fx, fy, fk], up) => {
    const map = fk / (440 / 540), k = (up ? .8 : .6875) * map, x = fx + 270 * fk, y = fy + 270 * fk, all = {}; for (const n in MIDDLE) all[n] = { x: x - MIDDLE[n][0] * k, y: y - MIDDLE[n][1] * k, k };
    const { middle: [mx, my], box, low } = TRACKS, m = up ? Math.min(.785 * w / 440, (h - t - b) / (box[3] - box[1])) : Math.min(h / 640, w / 640); let Y = (up ? h / 2 : 325 * h / 640) - my * m; Y = Math.min(Y, h - b - low * m); Y = Math.max(Y, t - box[1] * m); all.mainmenu = { x: w / 2 - mx * m, y: Y, k: m }; return all;
  };
  return {
    SKY, WIDE,
    WINDOWS: [...Object.keys(MIDDLE), 'mainmenu'],
    /** The places on a screen of w x h points. `free`: the edges the phone keeps for itself [top, right, bottom, left]; `field`: the map as in web/phone-layout.js. */
    make(w, h, free, field) { const up = h > w; return { title: (up ? titleUp : titleSide)(w, h, free), windows: windows(w, h, free, field, up) }; },
  };
})();
