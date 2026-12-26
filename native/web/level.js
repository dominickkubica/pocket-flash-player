// Starts a mission the way the game does: its own setup script picks waves, minerals, asteroids and stations.
'use strict';
const Level = (() => {
  if (typeof Script === 'undefined') globalThis.Script = require('./script.js'); if (typeof Tenth === 'undefined') globalThis.Tenth = require('./tenth.js');
  const { Thing, List, number, text } = Script;
  const KINDS = ['buildingRelay', 'buildingEnergy', 'buildingStore', 'buildingRepair', 'buildingLaser', 'buildingRocket', 'buildingMiner', 'warpgateconstruct', 'superminermine', 'superminerdeconstruct', 'spacestationconstructA', 'empbuilding', 'superminerconstruct', 'jumpship', 'warpgate', 'largeasteroid'];
  /** Counters that the rules keep, by their number in sim/src/ffi.rs. */
  const COUNTERS = { _frameNumber: 0, _minerals: 1, _tickMoving: 2, _tickRelays: 3, _waveNumber: 6, _waveCounter: 7, _timerStep: 8, _totalMined: 9, _playTime: 10, _gameSpeed: 11, _kills: 12, _levelProgress: 13, _wavesSent: 15 }, CARRIED = [4, 5, 16];

  /** Reads the scripts once per game. `game`: from Swf.open. */
  function open(game, sim) {
    const root = new Thing(), global = new Thing(), host = { root, global, random: n => sim.random(n), unit: () => sim.random_unit() }, vm = Script.machine(game.bytes, host);
    // The game's number class writes one random number along with every value.
    const kept = v => Math.trunc(v * 1000) / 1000 || 0, SECRET = new Thing();
    SECRET.set('SetNum', (t, v) => { sim.skip(1); t.v = kept(number(v)); }); SECRET.set('AddNum', (t, v) => { sim.skip(1); t.v = kept(t.v + number(v)); }); SECRET.set('GetNum', t => t.v);
    const secret = (_, v) => { const t = new Thing(SECRET); sim.skip(1); t.v = kept(number(v)); return t; };
    for (const [k, f] of Object.entries({ sin: Math.sin, cos: Math.cos, atan2: Math.atan2, sqrt: Math.sqrt, abs: Math.abs, round: x => Math.floor(x + .5), floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max, random: () => host.unit() })) (global.get('Math') || (global.set('Math', new Thing()), global.get('Math'))).set(k, (_, ...a) => f(...a.map(number)));
    global.set('Object', Object.assign(new Thing(), { run: () => new Thing() })); global.get('Object').set('registerClass', () => true); global.get('Object').set('prototype', new Thing());
    global.set('MovieClip', Object.assign(new Thing(), { run: () => undefined })); global.get('MovieClip').set('prototype', new Thing()); global.set('ASSetPropFlags', () => undefined); global.set('Array', (_, ...a) => new List(a)); global.set('getTimer', () => 0);

    // Clips: only what the setup touches. Asking for a child of a clip makes it.
    const CLIP = new Thing();
    const clip = (name, depth) => { const t = new Thing(CLIP); t.clip = true; t.label = name; t.depth = depth; t.kids = new Map(); t.set('_name', name); return t; };
    const put = (t, name, depth, init) => { const c = clip(name, depth); t.kids.set(depth, c); if (init instanceof Thing) for (const [k, v] of init.p) c.p.set(k, v); t.p.set(name, c); return c; };
    let mission = null;
    CLIP.set('createEmptyMovieClip', (t, name, depth) => put(t, text(name), number(depth)));
    CLIP.set('getNextHighestDepth', t => t.kids.size ? Math.max(...t.kids.keys()) + 1 : 0);
    CLIP.set('attachMovie', (t, link, name, depth, init) => {
      const c = put(t, text(name), number(depth), init);
      if (link === 'asteroid') { sim.skip(2); mission.planets.push(c); } // its two numbers: minerals left and minerals at the start
      if (link === 'star') mission.stars.push(['_x', '_y', '_xscale'].map(k => number(c.get(k))));
      return c;
    });
    Object.assign(root, { clip: true, label: '_level0', kids: new Map() }); root.set('attachMovie', CLIP.get('attachMovie')); root.set('_xscale', 100);
    for (const name of ['mcClicks', 'mcMaps', 'mcUI', 'mcUItop', 'mcMinerals', 'mcWaves', 'mcGraph', 'mcBack', 'mcMinimap']) root.set(name, clip(name, 0));
    root.get('mcMaps').set('mcMap', clip('mcMap', 0)); root.get('mcMaps').get('mcMap').set('mcSelected', clip('mcSelected', 6));
    const goal = clip('mcGoal', 0), title = clip('mcTitleTxt', 0); goal.set('mcTitleTxt', title); root.get('mcUItop').set('mcGoal', goal);
    const speeds = clip('mcSpeeds', 0); speeds.set('changeSpeed', (_, s) => root.get('_gameSpeed') && global.get('SecNum') && SECRET.get('SetNum')(root.get('_gameSpeed'), [0, .5, 1, 4][s])); root.get('mcUItop').set('mcSpeeds', speeds);
    goal.set('gotoAndStop', (_, n) => { mission.show = number(n); });
    root.get('mcBack').set('gotoAndStop', (_, n) => { mission.background = number(n); });

    // Reporting a mission start to the long gone statistics server took a random number for the address.
    const api = new Thing(); api.set('LevelStart', () => { sim.random(1000000); }); root.set('CCAPI', api);
    for (const [p, e] of game.classes) vm.block(p, e);
    for (const [p, e] of game.scripts(2)) vm.block(p, e);
    global.set('SecNum', Object.assign(new Thing(), { run: () => undefined }));
    // Everything the first scripts made with the game's own number class is made anew with ours.
    for (const [k, v] of root.p) if (v instanceof Thing && v.has('_o')) root.p.set(k, secret(null, 0));
    global.set('SecNum', secret); const missions = global.get('Missions'); if (missions) { missions.set('_difficulty', secret(null, 2)); missions.set('_missionID', secret(null, 101)); }

    const counter = name => root.get(name)?.v ?? 0;
    // A station: the rules place it, with the minerals the script has just given.
    root.set('build', (_, what) => {
      const kind = KINDS.indexOf(what), b = new Thing(); if (kind < 0) throw Error('no rules for ' + what);
      b.set('autoPlace', (_t, x, y, level) => { sim.preset(1, counter('_minerals')); planets(); const slot = sim.build(kind, number(x), number(y), number(level) || 0); mission.built.push([what, slot]); root.get('_minerals').v = sim.read(1); root.p.set('_building', false); });
      b.label = what; root.p.set('_building', b);
    });
    root.set('cancelBuild', () => undefined);
    /** Hands over asteroids made since the last call. */
    const planets = () => { for (const c of mission.planets.splice(0)) sim.add_planet(...['_x', '_y', '_e', '_maxE', '_size', '_rotation'].map(k => number(c.get(k)) || 0)); };

    /** Starts mission `id` (1 to 22) at `difficulty` (1 to 4). The place in the random sequence is kept.
        In The Space Game `id` is the level less 100, so -99 to -87 and 1 to 9; `again` keeps the asteroids of the level before. */
    function start(id, difficulty, again = false) {
      // The game never resets whose turn it is to work out routes, nor whether a wave is on, so both carry over from the mission before.
      const place = sim.rng_state(), turn = CARRIED.map(k => sim.read(k)); sim.reset(); turn.forEach((v, i) => sim.preset(CARRIED[i], v)); sim.set_rng(place); if (!missions) sim.set_first(100 + id);
      mission = { planets: [], stars: [], built: [], background: 1 }; if (missions) { missions.get('_difficulty').v = difficulty; missions.get('_missionID').v = 100 + id; }
      vm.call(root.get('ASlevels'), 'setup', 100 + id, again); planets();
      const tenth = !missions && id === Tenth.ID; // the original's formulas made its field; it knows no waves for it
      const waves = tenth ? Tenth.waves(sim.random(360)) : (root.get('_waves')?.a || []).map(w => Array.from({ length: 6 }, (_, i) => number(w.a[i]))), b = new Float64Array(sim.memory.buffer, sim.buffer(), 65536);
      const type = counter('_levelType'); b.set([type, counter('_waveSpread'), counter('_goal'), difficulty, 0, 0, waves.length]); waves.forEach((w, i) => b.set(w, 7 + i * 6)); sim.set_level();
      for (const k in COUNTERS) sim.preset(COUNTERS[k], counter(k));
      return { id, difficulty, type, waves, stars: mission.stars, background: mission.background, name: missions ? text(root.get('_levelName')) : text(title.get('htmlText')), show: tenth ? 2 : mission.show, look: root.get('mcClicks').get('mapTarget')?.a.map(number), aim: text(root.get('_levelDescription')), minerals: counter('_minerals'), goal: counter('_goal'),
        // Which stations may be built, by their number; only the training levels of The Space Game leave some out.
        can: KINDS.slice(0, 7).map(k => missions ? true : !!root.get('_build' + k.slice(8))) };
    }
    return { start, root, vm };
  }
  return { open, KINDS };
})();
if (typeof module !== 'undefined') module.exports = Level;
