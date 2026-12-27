// Where everything of the play screen lies when the whole phone is used: places only, nothing is drawn here (web/pieces.js does; pictures: tests/menu-layout.js).
// A piece is a window of the original's 640 stage shown somewhere else on the phone, so a finger can be led back the same way: stage = from + (finger - to) / k.
//   part: clip on the stage; only: its children on show (names, or #depth), all if left out; not: grandchildren left out; from: [left, top, right, bottom] on the stage; to: [x, y] in points; k: points per stage unit, or [across, down];
//   when: the states it is shown in, any of 'none' 'tower' (one is chosen) 'hand' (one is in hand), always if left out; wrap: width of the words in stage units.
//   mode: 1 only in the sandbox, 0 only outside it. other: how far everything moves when the phone is turned the other way round.
//   back: panes behind, the original's own boxes: id of the shape, box [x, y, width, height] in points; k and keep: [left, top, right, bottom] in units, edges that keep their shape at `k`, only the middle is stretched.
// The original square in the phone is at 0.6875 points per unit. No words here are smaller than that.
'use strict';
const PhoneLayout = (() => {
  const TOWERS = ['darttowerbtn', 'tacktowerbtn', 'boomerangbtn', 'bombtowerbtn', 'icetowerbtn', 'mortartowerbtn', 'gluetowerbtn', 'beaconbtn', 'planetowerbtn', 'shiptowerbtn', 'wizardtowerbtn', 'supermonkeybtn', 'moneytowerbtn', 'spikesbtn', 'gluebtn', 'pineapplebtn', 'dartlingtowerbtn', 'spikefactorybtn'];
  /** The original's blue bar, and the blue card of a chosen tower. */
  const BAR = 1703, CARD = 1696, ONCE = ['none', 'hand'];
  /** The tower buttons in the original's order, `n` in a row, each `k` as large, `gap` points between them. */
  const shop = (x, y, k, n, gap, when) => TOWERS.map((part, i) => { const l = i % 2 ? 588.7 : 538, t = 82.8 + 36.72 * (i >> 1); return { part, when, from: [l, t, l + 50.6, t + 35.8], to: [x + i % n * (50.6 * k + gap), y + Math.floor(i / n) * (35.8 * k + gap)], k }; });
  /** Start Round, and Fast Forward in the same place while a round runs. */
  const start = (x, y, k) => ['fastforwardbtn', 'startrnd_btn'].map(part => ({ part, from: [538.6, 477.2, 639.8, 538], to: [x, y], k }));
  const end = (x, y, k) => ({ part: 'endgamebtn', from: [538.6, 412.7, 639.8, 445], to: [x, y], k }), save = (x, y, k) => ({ part: 'savegame_btn', from: [538.6, 444.2, 639.8, 476.4], to: [x, y], k });
  const out = (only, from) => (x, y, k, when) => ({ part: 'output', only, from, to: [x, y], k, when }), info = (only, from) => (x, y, k, wrap) => ({ part: 'towerinfo', only, from: wrap ? [from[0], from[1], from[0] + wrap, from[3]] : from, to: [x, y], k, wrap, when: 'hand' }), own = (only, from) => (x, y, k) => ({ part: 'toweroptions', only, from, to: [x, y], k, when: 'tower' });
  /** The green bar takes the width there is; its words keep their shape. */
  const bar = (x, y, w, k, when) => [{ part: 'output', only: ['xpbar'], from: [196, 616.3, 636.2, 621.7], to: [x, y + 3 * k], k: [w / 440.2, 1.6 * k], when }, { part: 'output', only: ['xpneeded_txt'], from: [325, 612.8, 506, 625.6], to: [x + w / 2 - 90.5 * k, y + .8 * k], k, when }];
  /** The game's messages. */
  const words = (x, y, k, wrap) => ({ when: 'none', part: 'output', only: ['output_txt'], from: [8, 548, 8 + wrap, 860], to: [x, y], k, wrap }), cancel = (x, y, k) => ({ when: 'hand', part: 'output', only: ['cancelbuybtn'], from: [512, 543.6, 637, 614.8], to: [x, y], k });
  /** The original's blue bar with its light rim; its dark lower line with round, difficulty, RBE, rank and sound is one piece, as there. Only the blue above that line is stretched. */
  const panel = (x, y, h, when) => ({ id: BAR, box: [x - 1, y, 442, h], keep: [20, 16, 20, 30], k: .6875, when }), line = (x, y, when) => ({ part: 'output', only: ['#15', 'roundnum_txt', 'diff_txt', '#7', 'rbe_txt', 'myrank_mc', 'myrank_txt', 'xpbar', 'xpneeded_txt'], from: [0, 612, 640, 640.4], to: [x, y], k: .6875, when });
  /** The signs for music and sound, with their middles at x and x2: large enough and far enough apart for a finger. */
  const signs = (x, x2, y, k, when) => [{ part: 'output', only: ['musbtn'], from: [595, 620, 616, 640.4], to: [x - 12 * k, y - 10.8 * k], k, when }, { part: 'output', only: ['sndbtn'], from: [616, 620, 637, 640.4], to: [x2 - 9.7 * k, y - 10.8 * k], k, when }];
  /** The same bar narrower, with the empty stretch of its line left out. */
  const small = (x, y, w, h, k, when) => ({ id: BAR, box: [x - 1, y, w + 2, h], keep: [204, 16, 20, 30], k, when }), of = (only, l, r) => (x, bottom, k, when) => ({ part: 'output', only, from: [l, 612, r, 640.4], to: [x, bottom - .5 - 28.4 * k], k, when }), left = of(['#15', 'roundnum_txt', 'diff_txt'], 0, 197), middle = of(['#7', 'rbe_txt'], 203, 300), rank = of(['myrank_mc', 'myrank_txt'], 325, 461);
  /** The card behind a chosen tower's name, target and price. */
  const card = (x, y, w, h) => ({ id: CARD, box: [x, y, w, h], keep: [12, 12, 12, 12], k: 1, when: 'tower' });
  /** Money and lives in their own box. */
  const purse = (x, y, k) => ({ part: 'roundinfo_mc', only: ['#6', '#10', '#12', 'money_txt', 'lives_txt'], from: [539.5, 0, 639.5, 81], to: [x, y], k });
  const what = info(['towername_txt'], [7.2, 543, 260, 568.7]), cost = info(['#7', 'towercost_txt'], [517.5, 542.8, 612, 566]), about = info(['towerinfo_txt'], [2.3, 565.6, 539, 780]);
  const name = own(['towername_txt'], [5.8, 543.5, 157, 567]), grade = own(['towerlevel_txt', '#356'], [157, 543.5, 201, 567]), aim = own(['targpriority'], [6.6, 583.6, 200.6, 598.6]), pops = own(['popcount_mc'], [6, 601.8, 100, 636.2]), sell = own(['sellTowerBtn'], [103, 616.4, 204.2, 636.6]);
  /** What was bought last and what comes next: one window on the original's sliding row, or two without the arrows between. */
  const upgrades = (from, not) => (x, y, k) => ({ ...own(['upgrade_group'], from)(x, y, k), not }), ARROWS = ['#309', '#314', '#319', '#324'], had = upgrades([207.5, 539.7, 411.6, 643.7], ARROWS), next = upgrades([424.5, 539.7, 641.8, 643.7], ARROWS);
  /** "Close", from the original's own message box. */
  const close = (x, y, k) => ({ when: 'tower', part: 'alertbox', only: ['closebtn'], from: [391.5, 191.5, 472.5, 221.5], to: [x, y], k, lend: true });

  /** The sandbox's row of bloons, cut into rows after `cuts` (stage units, always between two bloons). */
  const bloons = (x, y, k, cuts, when) => cuts.slice(1).map((to, i) => ({ part: 'sandboxui', mode: 1, when, from: [cuts[i], 0, to, 21.1], to: [x, y + i * 21.1 * k], k })), TWO = [0, 282, 529];
  const usual = (...l) => l.map(q => ({ ...q, mode: 0 })), sandbox = (...l) => l.map(q => ({ ...q, mode: 1 }));
  /** For each track, 1 to 16: a piece of its own ground [left, top, right, bottom] in stage units without any road or water. Turned over at its edges and darkened (SHADE: exactly half as bright, as measured behind the original's tower buttons) it fills everything around the field. */
  const GROUND = [[532, 2, 638, 638], [516, 2, 638, 638], [10, 410, 140, 638], [2, 550, 638, 622], [532, 2, 638, 284], [535, 2, 638, 330], [562, 2, 638, 638], [522, 2, 638, 638], [530, 2, 638, 430], [320, 485, 638, 638], [590, 2, 638, 638], [545, 2, 638, 638], [215, 525, 638, 638], [525, 2, 638, 360], [545, 2, 638, 638], [545, 2, 638, 300]], SHADE = .5;

  /** A view for a screen of another shape than an iPhone without a button at the bottom (small phones, Safari with its bars): `w`, `h` in points, `free`: the edges the phone keeps for itself [top, right, bottom, left]. The space the view keeps for clock, home bar and round corners is used; only then does everything get smaller. */
  const made = new Map(), fit = (view, w, h, free = [0, 0, 0, 0]) => {
    const up = view.size[1] > view.size[0]; if (Math.abs((up ? h / w : w / h) - 2.18) <= .03) return view; const key = [up, w, h, ...free].join(); if (made.has(key)) return made.get(key); const [t, r, b, l] = free;
    const z = up ? Math.min(w / 440, (h - t - b) / 858) : Math.min(h / 440, (w - l - r - 8) / 832), gap = up ? 0 : Math.max(0, (w - l - r - 832 * z) / 3), X = up ? (w - 440 * z) / 2 : l + gap - 62 * z, Y = up ? t + Math.max(0, h - t - b - 858 * z) / 2 - 62 * z : (h - 440 * z) / 2, x = v => X + v * z + (!up && v > 505 ? gap : 0), y = v => Y + v * z, k = q => Array.isArray(q) ? q.map(v => v * z) : q * z;
    const o = { size: [w, h], base: view, field: [x(view.field[0]), y(view.field[1]), view.field[2] * z], back: view.back.map(q => ({ ...q, box: [x(q.box[0]), y(q.box[1]), q.box[2] * z, q.box[3] * z], k: (q.k || 1) * z })), pieces: view.pieces.map(q => ({ ...q, to: [x(q.to[0]), y(q.to[1])], k: k(q.k) })) }; if (made.size > 20) made.clear(); made.set(key, o); return o;
  };

  return {
    GROUND, SHADE, fit,
    /** Points kept free of anything to tap: clock 62, home bar 34, round corners of 62. */
    BAR,
    /** The original's screen put upright: towers, End, Save and Start on the darkened ground, blue only the box of money and lives and the bar of messages. A chosen tower's panel takes the place of grid and bar; the tower in hand is described on the bar. */
    uprightA: {
      size: [440, 956], field: [0, 62, 440 / 540], back: [panel(0, 667, 138, ONCE), card(5, 509, 430, 128)],
      pieces: [...shop(5, 508, 1.41, 6, .5, ONCE), line(0, 785, ONCE), ...signs(372, 418, 798, 1.25, ONCE), ...usual(words(14, 676, 1.12, 368)), ...sandbox(words(14, 738, 1, 410)), ...bloons(8, 673, 1.5, TWO, 'none'), ...bloons(8, 808, .8, [0, 529], ['tower', 'hand']),
        name(14, 515, 1.45), grade(246, 515, 1.45), close(332, 513, 1.2), aim(16, 550, 2.1), pops(16, 586, 1.35), sell(240, 590, 1.85), had(5, 647, .69), next(149, 647, 1.32),
        what(14, 671, 1.2), cost(318, 673, 1.1), about(12, 696, .94, 312), cancel(312, 704, .97),
        end(5, 828, .92), save(5, 874, .92), purse(130, 828, 1.12), ...start(283, 827, 1.48)],
    },
    /** Sideways, field at the left, everything in one block at the right, which stays in place whichever way the phone is turned. The same order as upright: towers, bar, and at the bottom End and Save, money and lives, Start. */
    sideB: {
      size: [956, 440], field: [62, 0, 440 / 540], back: [small(510, 151, 384, 150, .76, ONCE), card(510, 8, 384, 144)],
      pieces: [...shop(510, 8, 1.256, 6, .5, ONCE), left(510, 301, .76, ONCE), middle(664, 301, .76, ONCE), rank(733, 301, .76, ONCE), ...signs(848, 882, 293.3, 1.15, ONCE), ...bar(662, 275, 226, .69, ONCE),
        ...usual(words(522, 158, 1.1, 326)), ...sandbox(words(520, 219, .95, 385)), ...bloons(514, 157, 1.33, TWO, 'none'), ...bloons(512, 302, .72, [0, 529], ['tower', 'hand']),
        name(520, 14, 1.35), grade(733, 14, 1.35), close(799, 13, 1.1), aim(518, 50, 1.9), pops(520, 90, 1.4), sell(680, 96, 2), had(510, 162, .69), next(655, 162, 1.1),
        what(522, 155, 1.15), cost(786, 157, 1), about(520, 179, .95, 268), cancel(780, 185, .88),
        end(510, 322, .92), save(510, 368, .92), purse(607, 322, .98), ...start(706, 318, 1.85)],
    },
  };
})();
if (typeof module !== 'undefined') module.exports = PhoneLayout;
