// The towers and things to buy, in the order of the rules' own list (sim/INTERFACE.md, part 6), and the long texts, which are read from the player's own file.
'use strict';
const Names = {
  // frame of towerplace and towerinfo; button; clip; name on the info panel; first words of its text; radius shown while placing
  TOOLS: [
    ['dart', 'darttowerbtn', 'DartMonkey', 'Dart Monkey', 'Shoots a single dart that', 100], ['tack', 'tacktowerbtn', 'TackTower', 'Tack Shooter', 'Shoots a volley of tacks', 70], ['boomerang', 'boomerangbtn', 'BoomerangMonkey', 'Boomerang Thrower', 'Throws a boomerang that', 130], ['bomb', 'bombtowerbtn', 'CannonTower', 'Bomb Tower', 'Launches a bomb that', 120], ['ice', 'icetowerbtn', 'IceTower', 'Ice Tower', 'Freezes nearby bloons', 60],
    ['mortar', 'mortartowerbtn', 'MortarTower', 'Mortar Tower', 'Targets a specific area', 10], ['gluetower', 'gluetowerbtn', 'GlueMonkey', 'Glue Gunner', 'Shoots a glob of glue', 140], ['beacon', 'beaconbtn', 'MonkeyBeacon', 'Monkey Beacon', 'Increases the attack range', 120], ['monkeyace', 'planetowerbtn', 'MonkeyAce', 'Monkey Ace', 'The only unit that moves', .5], ['ship', 'shiptowerbtn', 'Ship', 'Monkey Buccaneer', 'The only unit that can be placed', 180],
    ['wizard', 'wizardtowerbtn', 'MonkeyWizard', 'Monkey Apprentice', 'Trained in the ancient arts', 120], ['super', 'supermonkeybtn', 'SuperMonkey', 'Super Monkey', 'Super monkey shoots', 140], ['money', 'moneytowerbtn', 'BananaFarm', 'Banana Farm', 'Generates extra money', 50], ['dartlinggun', 'dartlingtowerbtn', 'DartlingGun', 'Dartling Gun', 'Shoots darts rapidly', 40], ['spikefactory', 'spikefactorybtn', 'SpikeFactory', 'Spike Factory', 'Generates piles of roadspikes', 120],
    ['spikes', 'spikesbtn', null, 'Road Spikes', 'Place these road spikes', 20], ['glue', 'gluebtn', null, 'Monkey Glue', 'Monkey glue slows down', 20], ['pineapple', 'pineapplebtn', null, 'Pineapple', 'Like all healthy food', 20],
  ],
  BULLETS: ['Dart', 'Tack', 'Blades', 'FireRing', 'Boomerang', 'Glaive', 'LightSabre', 'Bomb', 'Missile', 'MoabMissile', 'IceBomb', 'MortarHit', 'GlueSplat', 'GlueSplatter', 'SpikeyBall', 'SpikeyBalls', 'GiantDart', 'MagicMissile', 'Fireball', 'Tornado', 'Tempest', 'Grape', 'SuperDart', 'Laser', 'Plasma', 'SunBeam', 'LaserCannon', 'FactorySpikes', 'RoadSpikes', 'Glue', 'Pineapple'],
  /** What a tower of type `t` with `l` upgrades shoots. */
  shots(t, l) { return [l > 3 ? ['SpikeyBalls'] : l > 2 ? ['SpikeyBall'] : ['Dart'], [l > 3 ? 'FireRing' : l > 2 ? 'Blades' : 'Tack'], [l > 3 ? 'LightSabre' : l > 2 ? 'Glaive' : 'Boomerang'], [l > 3 ? 'MoabMissile' : l > 2 ? 'Missile' : 'Bomb'], ['IceBomb'], ['MortarHit'], [l > 2 ? 'GlueSplatter' : 'GlueSplat'], l > 3 ? ['FactorySpikes'] : [], ['Dart'], ['GiantDart', 'Grape'], ['MagicMissile', ...l > 0 ? ['Fireball'] : [], ...l > 2 ? ['Tornado'] : [], ...l > 3 ? ['Tempest'] : []], [['SuperDart'], ['Laser', 'SuperDart'], ['Laser', 'Plasma'], ['Plasma'], ['SunBeam']][l], [], l > 3 ? ['LaserCannon', 'Dart'] : l > 2 ? ['LaserCannon', 'Dart'] : ['Dart'], ['FactorySpikes']][t]; },
  DIFFS: [['easy', 50, 'On easy, stuff is'], ['medium', 60, 'On medium, stuff is'], ['hard', 75, 'On hard, stuff is']],
  /** Rounds after which there is a hint; their texts follow each other in the file. */
  /** Round: how its hint begins; the hint itself is read from the file. */
  HINTS: {1: "I really sho", 2: "Once you hav", 3: "Your career ", 4: "RBE means Re", 5: "You can save", 6: "Target priority F", 7: "The Pop Coun", 8: "Target priority L", 9: "Road spikes ", 10: "To recap, ye", 12: "Target priority S", 13: "Target priority W", 14: "Pink bloons ", 15: "The coveted ", 17: "80 greens.", 20: "Where there ", 22: "Monkey glue is good", 23: "A Camo bloon", 24: "Zebra bloons", 26: "You cannot p", 27: "Lead bloons m", 28: "In BTD4, eve", 29: "Black bloons", 30: "Did you know", 32: "Lead bloons a", 34: "At the end o", 37: "Monkey Aces ", 39: "Ceramic bloo", 40: "Monkey Buccaneer is a", 43: "Browns, lead", 46: "Did you enjo", 47: "Wizard's whi", 48: "Spend your m", 49: "Level 50 com", 51: "Sometimes mo", 53: "Banana Farms", 55: "Every time a", 56: "BTD Science ", 59: "The B.F.B. T", 62: "You cannot s", 64: "Eight. Count", 66: "B.F.B stands", 68: "100 brown bl", 70: "You might th", 74: "This is the "},
  hint(game, round, last) { if (round === 58) return Names.text(game, 'If you manage to beat level ') + last + Names.text(game, ", you can opt to play on"); const t = Names.HINTS[round]; return t ? Names.text(game, t) : ''; },
  /** All texts in the code of the game file. */
  texts(game) {
    if (game.texts) return game.texts; const out = [], utf = new TextDecoder(); for (const t of Swf.tags(game.bytes)) if (t.c === 82) {
      const b = game.bytes; let p = t.p + 4; while (b[p++]); p += 4; const num = () => { let v = 0, s = 0, c; do { c = b[p++]; v |= (c & 127) << s; s += 7; } while (c & 128 && s < 35); return v >>> 0; };
      for (let k = 0; k < 2; k++) for (let n = num(); n-- > 1;) num(); const d = num(); if (d > 1) p += (d - 1) * 8; for (let n = num(); n-- > 1;) { const l = num(); out.push(utf.decode(b.subarray(p, p + l))); p += l; }
    } return game.texts = out;
  },
  text(game, start) { return Names.texts(game).find(t => t.startsWith(start)) || ''; },
};
if (typeof module !== 'undefined') module.exports = Names;
