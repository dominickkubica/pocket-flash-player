// Where everything of the match lies on the phone: places only, nothing is drawn here (match-board.js does).
// A piece is a part of the original's screen shown somewhere else. `in`: the clip (a path below assets.ui.InGameMenu, or a class name); `show`: which of its children are on show (names, or #depth), all if left out;
//   from: [x, y] in the clip's units, laid at to: [x, y] in points, `k` points per unit. `tap`: name of what a finger does there; `box`: its place for the finger in the clip's units [left, top, right, bottom].
//   when: 'none' nothing chosen, 'tower' one is chosen, 'hand' one is in hand, or several; always if left out. mode: 1 only in the sandbox, 0 only outside it.
'use strict';
const PhoneLayout = (() => {
  const FREE = ['none', 'hand'], S = 'bottomPannel.towerSelected', N = 'bottomPannel.neutral', B = 'bottomPannel', P = 'sidePannel', U = 'bottomPannel.subMenu';
  /** Buttons with their own small clip: `box` is what shows without the light around it. */
  const button = (tap, path, box) => (x, y, k, more) => ({ in: path, from: [box[0], box[1]], to: [x, y], k, tap, box, ...more });
  const of = (path, show, from) => (x, y, k, more) => ({ in: path, show, from, to: [x, y], k, ...more });
  const cash = of(P + '.cash_btn', ['#1', '#3', 'label_txt'], [0, 0]), lives = of(P + '.health_btn', ['#1', '#3', 'label_txt'], [0, 0]);
  const play = (x, y, k, more) => ['playButton', 'fastFowardButton', 'fastFowardOnButton'].map(n => button('play', `${P}.playContainer.${n}`, [0, 0, 99, 68])(x, y, k, { on: n, ...more }));
  const save = (x, y, k, more) => [button('save', B + '.save.save_btn', [0, 0, 99, 31])(x, y, k, { on: 'save', when: ['none', 'tower'], ...more }), button('', B + '.save.saving', [0, 0, 99, 31])(x, y, k, { on: 'saving', when: ['none', 'tower'], ...more })];
  const cancel = button('cancel', B + '.cancel_btn', [0, 0, 99, 68]), home = button('home', U + '.home', [0, 0, 31, 30]), pair = (tap, path, on, off) => (x, y, k, more) => [[on, 1], [off, 0]].map(([n, v]) => button(tap, path + '.' + n, [0, 0, 31, 30])(x, y, k, { on: tap + v, ...more }));
  const sound = pair('sound', U + '.soundEffects', 'effectsOn', 'effectsOff'), music = pair('music', U + '.music', 'effectsOn', 'effectsOff'), tips = pair('tips', N + '.tipsToggle_mc', 'hideTips_btn', 'showTips_btn');
  const round = of(N, ['#49', 'round_txt'], [10, 52]), mode = of(N, ['#46', 'difficulty_txt'], [156, 52]), rbe = of(N, ['#47', 'rbe_txt'], [323, 52]), rank = of(N, ['#48', 'rank_txt'], [437, 52]), xp = of(N, ['#10', 'xpBar_mc'], [521, 52]), agents = of(N, ['#38'], [14, 4]);
  const tower = { face: of(S, ['#1', 'holder_mc'], [0, 0]), name: of(S, ['label'], [82, -1]), pops: of(S, ['#50', 'pops'], [82, 25]) };
  const aims = (x, y, k, gap) => ['first', 'last', 'close', 'strong'].map((n, i) => button(n, `${S}.${n}`, [0, 0, 53, 25])(x + i * gap, y, k, { when: 'tower', on: 'aims' })).concat(
    button('submerge', S + '.submerge', [0, 0, 71, 37])(x, y - 34 * k, k, { when: 'tower', on: 'submerge' }),
    ['horiz_btn', 'vert_btn', 'circle_btn'].map((n, i) => button(n, `${S}.flightPaths.${n}`, [0, 0, 71, 18])(x + i * gap * 1.32, y + 3 * k, k, { when: 'tower', on: 'flight' })),
    button('bank', S + '.balance_mc', [0, 0, 246, 18])(x, y + 3 * k, Math.min(k, gap * 4 / 250), { when: 'tower', on: 'bank' }),
    of(S + '.targetTypes', ['#4'], [2, 5])(x, y + 5 * k, k, { when: 'tower', on: 'types' }), ['targetMouse', 'targetFixed'].map((n, i) => button(n, `${S}.targetTypes.${n}`, [0, 0, 53, 25])(x + (i + 1) * gap, y, k, { when: 'tower', on: 'types' })));
  const sell = button('sell', S + '.sell', [0, 0, 71, 36]), upgrade = (n, x, y, k) => ({ in: `${S}.upgradePath${n}`, from: [0, 0], to: [x, y], k, tap: 'upgrade' + n, box: [84, 2, 191, 88], tip: [0, 2, 84, 70], when: 'tower', on: 'upgrades', reach: [-8, -8, 200, 100] });
  /** All pieces in one flat list. */
  const flat = l => l.flat(3);
  return {
    /** Points kept free of anything to tap: clock 62 at the top (upright) or at both sides, home bar 34 or 21. */
    upright: {
      size: [440, 956], field: [0, 62, 440 / 700], shop: { x: 5, y: 438, pitch: 66, across: 5, k: 66 / 49 }, agents: { x: 5, y: 716, pitch: 66, across: 5, k: 66 / 45, first: 1 }, bloons: { x: 5, y: 716, pitch: 61, across: 7, k: 61 / 45 }, skills: { x: 6, y: 340, k: 44 / 34 },
      pieces: flat([cash(8, 398, 1.42), lives(172, 398, 1.42), round(302, 401, 1.05, { when: ['none', 'hand', 'tower'], mode: 0 }), home(343, 442, 1.35), tips(390, 442, 1.35, { mode: 0 }), music(343, 492, 1.35), sound(390, 492, 1.35),
        save(342, 556, .93), cancel(342, 542, .93, { when: 'hand' }), play(342, 622, .93),
        agents(7, 738, .98, { when: FREE, mode: 0 }), mode(12, 862, 1.15, { when: FREE, mode: 0 }), rbe(182, 862, 1.15, { when: FREE, mode: 0 }), rank(306, 862, 1.15, { when: FREE, mode: 0 }), xp(12, 892, 2.1, { when: FREE, mode: 0 }),
        tower.face(8, 724, 1.12, { when: 'tower' }), tower.name(108, 720, 1.3, { when: 'tower' }), tower.pops(108, 752, 1.25, { when: 'tower' }), sell(330, 718, 1.4, { when: 'tower', on: 'sell' }), aims(108, 779, 1.38, 82),
        upgrade(1, 5, 822, 1.11), upgrade(2, 223, 822, 1.11)]),
    },
    /** Sideways: the field at full height, small buttons beside it above and below the cut-out, everything else in one block at the right. */
    side: {
      size: [956, 440], field: [62, 0, 440 / 520], shop: { x: 662, y: 64, pitch: 46.4, across: 5, k: 46.4 / 49 }, agents: { x: 662, y: 256, pitch: 46.4, across: 5, k: 46.4 / 45, first: 1 }, bloons: { x: 662, y: 256, pitch: 33, across: 7, k: 33 / 45 }, skills: { x: 66, y: 392, k: 44 / 34 },
      pieces: flat([agents(664, 270, .69, { when: FREE, mode: 0 }), cash(662, 7, 1.18), lives(781, 7, 1.18), round(662, 38, 1, { mode: 0 }), mode(786, 38, .95, { mode: 0 }), home(10, 42, 1.36), tips(10, 92, 1.36, { mode: 0 }), music(10, 306, 1.36), sound(10, 356, 1.36),
        play(796, 354, .99), save(662, 385, .99), cancel(662, 354, .99, { when: 'hand' }), rbe(662, 357, .84, { when: ['none'], mode: 0 }), rank(741, 357, .84, { when: ['none'], mode: 0 }), xp(664, 421, .72, { when: ['none', 'tower'], mode: 0 }), 
        tower.face(664, 66, .96, { when: 'tower' }), tower.name(746, 74, .74, { when: 'tower' }), tower.pops(746, 108, 1, { when: 'tower' }), sell(816, 60, 1.05, { when: 'tower', on: 'sell' }), aims(662, 137, 1.03, 59),
        upgrade(1, 666, 170, 1.05), upgrade(2, 666, 262, 1.05)]),
    },
    /** The same for a screen of another size: `free` = edges the phone keeps [top, right, bottom, left]. Everything keeps its shape. */
    fit(w, h, free = [0, 0, 0, 0]) {
      const up = h > w, v = up ? this.upright : this.side, [t, r, b, l] = free, cut = Math.max(l, r) >= 40, W = v.size[0], H = v.size[1]; if (w === W && h === H) return v;
      const z = up ? Math.min(w / 440, (h - t - b) / 860) : /* Without a cut-out the small buttons need room of their own at the left. */ cut ? Math.min(h / 440, (w - Math.max(l, r) * 2 - 8) / 832) : Math.min(h / 440, w / 900), X = up ? (w - 440 * z) / 2 : cut ? (w - 956 * z) / 2 : (w - 900 * z) / 2, Y = up ? t + Math.max(0, h - t - b - 860 * z) / 2 - 62 * z : (h - 440 * z) / 2;
      const at = q => ({ ...q, x: X + q.x * z, y: Y + q.y * z, k: q.k * z, pitch: q.pitch * z });
      return { size: [w, h], field: [X + v.field[0] * z, Y + v.field[1] * z, v.field[2] * z], shop: at(v.shop), agents: at(v.agents), bloons: at(v.bloons), skills: at(v.skills), pieces: v.pieces.map(q => ({ ...q, to: [X + q.to[0] * z, Y + q.to[1] * z], k: q.k * z })) };
    },
  };
})();
if (typeof module !== 'undefined') module.exports = PhoneLayout;
