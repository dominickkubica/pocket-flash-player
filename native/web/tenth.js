// Mission 10 of The Space Game. It is ours, made to look and play as if the original had one more: its asteroid field, minerals and rules come out of the original's own formulas for mission number 10.
'use strict';
const Tenth = {
  ID: 10, SECONDS: 1500,
  /** Waves as the original writes them: [start in seconds, type, number, spread, factor of hit points, angle]. Types: 1 fighters, 2 missile, 3 exploding, 4 ringers, 5 swarmers, 6 mothers. `a`: where the first one comes from; like Mission 9 it is different every time. */
  waves(a) {
    return [
      [60, 1, 20, 20, 1, a], [115, 2, 18, 30, 1, a + 40], [170, 3, 20, 30, 1, a + 180], [225, 4, 22, 30, 1, a + 90], [280, 5, 22, 20, 1, a + 270], [340, 6, 3, 60, 1, a + 120],
      [430, 1, 40, 60, 1.8, a], [430, 1, 35, 60, 1.8, a + 180], [500, 2, 52, 200, 1.8, a + 90], [560, 3, 48, 200, 1.8, a + 270], [620, 4, 48, 80, 2.7, a + 45], [680, 5, 40, 90, 1.8, a + 200], [740, 6, 5, 180, 2.7, a],
      [850, 1, 52, 120, 2.7, a + 90], [850, 1, 52, 120, 2.7, a + 270], [920, 2, 65, 340, 3.6, a], [985, 3, 52, 340, 2.7, a + 180], [1050, 4, 52, 180, 3.6, a + 60], [1110, 5, 44, 120, 2.7, a + 240], [1165, 6, 6, 270, 2.7, a + 300],
      [1270, 1, 105, 340, 3.6, a], [1330, 2, 70, 340, 3.6, a + 120], [1375, 5, 52, 340, 3.6, a + 30], [1410, 6, 9, 340, 2.7, a + 180],
    ];
  },
  /** It is open from the start. Won before the ninth it counts for itself (s110), or missions 4 to 9 would open and count as won with it. */
  won: p => (p.mC | 0) >= 10 || p.s110 > 0,
  NAME: 'Mission 10: home sweet home',
  /** Closing words of a win, in the manner of the original's. */
  WON: 'You survived for 25 minutes in the home system of the pirates! There is nobody left to send, the asteroids are all yours now.',

  // ---- its place on the mission map and its cards ----
  /** Clips of the player's file: the map, a circle on it, the reminder; and the fonts of its cards. */
  MAP: 718, CIRCLE: 690, NOTE: 1067, TITLE: 632, PLAIN: 633, BOLD: 663,
  /** Numbers of our own texts and of the drawing on the map; neither the file nor phone-layout.js comes near them. */
  TEXTS: { tipHead: 65101, tip: 65102, noteHead: 65103, note: 65104 }, DRAWN: 65110,
  /** Middle of the circle on the map, in its pixels, and pixels of the map per unit of space, measured on the other nine. */
  AT: [552, 33], SCALE: .042,

  /** Adds the tenth mission to an opened file, in memory only. The file has no such frames, so they are put together from the parts of the eighth and ninth. */
  dress(game) {
    if (game.extra || !game.part(this.MAP)) return; const W = [255, 255, 255, 1], Y = [255, 255, 0, 1], G = [0, 255, 0, 1], T = this.TEXTS, [title, plain, bold] = [this.TITLE, this.PLAIN, this.BOLD];
    // [font, size, colour, x or null to go on after the last one, y, words], sizes and places in twentieths of a pixel as in the file.
    game.extra = new Map([
      [T.tipHead, [[title, 240, Y, 0, 240, this.NAME]]],
      [T.tip, [[plain, 220, W, 0, 220, 'Survive for 25 minutes in the home '], [plain, 220, W, 0, 500, 'system of the pirates. They are not '], [plain, 220, W, 0, 760, 'happy to see you. Good Luck!']]],
      [T.noteHead, [[title, 240, Y, 0, 240, 'Mission 10: home '], [title, 240, Y, 0, 580, 'sweet home']]],
      [T.note, [[bold, 220, G, 0, 220, 'Survive for 25 minutes'], [plain, 220, W, null, 220, ' in '], [plain, 220, W, 0, 500, 'the home system of the '], [plain, 220, W, 0, 760, 'pirates. They are not happy '], [plain, 220, W, 0, 1040, 'to see you. Good Luck!']]],
    ]);
    const map = game.part(this.MAP).frames, note = game.part(this.NOTE).frames, circle = { depth: 20, id: this.CIRCLE, name: 'mission10', m: [1, 0, 0, 1, (this.AT[0] - 20) * 20, (this.AT[1] - 20) * 20] }, drawn = { depth: 2.5, id: this.DRAWN, m: [1, 0, 0, 1, 0, 0] };
    // The card is the one of mission 9 with the arrow at the top instead of the bottom.
    const [X] = this.AT, at = (c, id, y) => ({ ...c, id, m: [1, 0, 0, 1, (X - 168) * 20, y * 20] }), card = map[9].map(c => c.id === 715 ? { ...c, m: [1, 0, 0, -1, (X - 555) * 20, 148 * 20] } : c.id === 716 ? at(c, T.tipHead, 74) : c.id === 717 ? at(c, T.tip, 92) : c); map.push(card);
    for (const f of map) { f.splice(f.findIndex(c => c.depth > 2), 0, drawn); f.splice(f.findIndex(c => c.name === 'mission9') + 1, 0, circle); }
    note.push(note[8].map(c => c.id === 1059 ? { ...c, id: T.noteHead } : c.id === 1060 ? { ...c, id: T.note } : c));
  },
  /** Frame of the reminder for mission `n`; the file uses the tenth for the folded one. */
  note: n => n === 10 ? 11 : n,

  /** The way to it and its asteroids, in the pixels of the original's map. Each mission shows its real field there. */
  picture() {
    if (this.made) return this.made; const c = this.made = new OffscreenCanvas(600, 175), x = c.getContext('2d'), [X, Y] = this.AT; let s = 10; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    x.lineWidth = 1.7; x.lineCap = 'butt'; const g = x.createLinearGradient(562, 107, X, Y); g.addColorStop(0, 'rgba(255,255,255,.15)'); g.addColorStop(.25, 'rgba(255,255,255,.19)'); g.addColorStop(1, 'rgba(255,255,255,.12)'); x.strokeStyle = g; x.beginPath(); x.moveTo(561.5, 107.5); x.bezierCurveTo(584, 93, 592, 58, X + 4, Y + 1); x.stroke();
    const dots = this.FIELD.map(([a, b]) => [Math.round(X + a * this.SCALE) - 1, Math.round(Y + b * this.SCALE) - 1]).filter(([a]) => a < 594);
    // What its packing left around every speck of the original.
    for (const [a, b] of dots) for (let i = -3; i < 5; i++) for (let j = -3; j < 5; j++) { const v = r(); if (v < .5) { x.fillStyle = v < .2 ? `rgba(20,0,0,${v * .8})` : `rgba(150,70,20,${(v - .2) * .5})`; x.fillRect(a + i, b + j, 1, 1); } }
    for (const [a, b] of dots) { const k = r(), q = r() < .3 ? [196, 132, 66] : [214, 156, 116]; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = .84 + k * .16 - (i + j) * .05 + r() * .06; x.fillStyle = `rgb(${q.map(c => Math.round(c * v)).join()})`; x.fillRect(a + i, b + j, 1, 1); } }
    return c;
  },
  /** How the menu shows it; `m` takes pixels of the map to pixels of the phone. */
  state() { return { box: [0, 0, 600, 175], passing: true, paint: (x, m) => { x.setTransform(...m); x.imageSmoothingEnabled = false; x.globalAlpha = 1; x.drawImage(this.picture(), 0, 0); } }; },
  FIELD: [[-1000,-388],[761,197],[546,72],[-584,65],[178,0],[45,-375],[-21,-144],[-624,-60],[-924,-333],[-78,281],[842,120],[1112,344],[-138,-55],[1096,298],[-56,228],[-624,-302],[17,223],[332,73],[315,46],[-22,-160],[185,117],[-552,-112],[194,-214],[861,253],[819,349],[-882,-268],[-1043,-47],[715,-74],[-979,-301],[-315,-150],[-205,230],[-491,-219],[-83,82],[-497,-339],[-7,360],[440,226],[-576,-256],[-121,-123],[1013,152],[611,82],[-1169,-277],[-1074,-265],[-13,354],[-76,-58],[118,71],[74,-321],[325,323],[-697,-162],[-1081,-270],[0,185],[415,208],[198,-9],[-316,-173],[-600,87],[-126,204]],

  /** One of our texts as the original's are kept: letters with their places. `stage` has the fonts. */
  text(stage, list) {
    const runs = []; let x = 0, box = [0, 0, 1e9, 0]; for (const [id, size, colour, from, y, words] of list) {
      const font = stage.font(id), run = { font, size, colour, y, glyphs: [] }; if (from !== null) x = from;
      for (let i = 0; i < words.length; i++) { const c = words.charCodeAt(i), g = font.codes.get(c); run.glyphs.push([g, Math.round(x)]); x += (font.glyphs[g].advance + (font.kern.get(c * 65536 + words.charCodeAt(i + 1)) || 0)) * size / font.scale; }
      runs.push(run); box = [0, Math.max(box[1], x), Math.min(box[2], y - size * .9), Math.max(box[3], y + size * .3)];
    } return { box, m: [1, 0, 0, 1, 0, 0], runs };
  },
};
if (typeof module !== 'undefined') module.exports = Tenth;
