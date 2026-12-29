// Works out the tables of all towers from the player's own game file by running the original's own builder code (tables-avm.js).
// Browser: TowerTables.build(bytes) -> Uint8Array for the rules (read by sim/src/towers/defs.rs). Node: node tools/tables.js [swf] writes out/towers.bin and out/towers.json.
// Neither the game file nor the tables belong into git.
'use strict';
(function (root) {
  const A = typeof module !== 'undefined' ? require('./tables-avm.js') : root.TablesAvm;
  const { Obj, Cls, Dict } = A;
  // Functions that put definitions together while playing: run with a stand-in for the game, what they build is kept under "class.function#n".
  const WHILE_PLAYING = [
    ['abilities.MaelstormSpawner', 'process', 1], ['abilities.Pheonix', 'Initialise', 1], ['abilities.SuperPheonix', 'Initialise', 1], ['abilities.SuperMonkeyFanClub', 'execute', 3],
    ['entities.MoabAssassin', 'initialise', 2], ['towers.behavior.process.SubmergeAndSupport', 'process', 2], ['towers.behavior.roundStart.SpawnArcticWind', 'execute', 1], ['towers.behavior.roundStart.SpawnGlaives', 'execute', 1], ['weapons.SideSingle', 'execute', 4]];
  const STATIC = /^(abilities|entities|towers\.behavior|projectiles\.behavior|weapons)\./, DEF = /^(projectiles\.def|towers\.upgrades|towers\.def|weapons)\./;
  const SOFT = /^(utils\.(Timer|InRoundTimer|'#)|display\.|sound\.|entities\.(Effect|ClipEffect)|flash\.display|assets|assests|assest|framework\.)/;

  function open(d) {
    const list = A.tags(d); let soft = false;
    const vm = new A.Machine(list, { random: () => 0.5, make: c => soft && SOFT.test(c.name) ? vm.soft() : undefined });
    const main = new Obj(vm.root), M = vm.cls('Main'), level = new Obj(vm.root); M.st.set('instance', main); const put = (n, v) => { main.p.set(n, v); return v; };
    level.p.set('isPremiumActive', () => false); level.p.set('isRentalActive', () => false); level.p.set('addEventListener', () => { });
    const r = { vm, list, main };
    r.factory = put('towerFactory', vm.make(vm.cls('towers.TowerFactory'))); r.consumables = put('consumableFactory', vm.make(vm.cls('consumables.ConsumableFactory')));
    r.premiums = put('premiumFactory', vm.make(vm.cls('premium.PremiumFactory'))); r.specialties = put('specialtyFactory', vm.make(vm.cls('specialties.SpecialtyFactory')));
    if (!r.specialties.p.get('specialtiesContainer') || !r.specialties.p.get('specialtiesContainer').length) vm.call(vm.get(r.specialties, 'init'), r.specialties, []);
    r.menu = vm.make(vm.cls('towers.TowerMenuSet'));
    r.combine = (def, ups) => vm.call(vm.get(vm.cls('towers.upgrades.Combinator'), 'combine'), null, [def, ups]);
    // fixed definitions of behaviours, abilities and entities
    r.fixed = new Map(); r.failed = [];
    vm.make(vm.cls('entities.FirstStrikeCapability'));
    for (const n of [...vm.classes.keys()].sort()) if (STATIC.test(n)) { const c = vm.cls(n); for (const [k, v] of c.st) if (v instanceof Obj && DEF.test(v.cls.name) || v instanceof Dict && n.endsWith('Sacrifice') && k === 'upgrades') r.fixed.set(n + '.' + k, v); if (n.endsWith('Sacrifice')) r.fixed.set(n + '.stageGate', c.st.get('stageGate')); }
    const run = (name, fn, self, args) => { soft = true; vm.made = []; const pool = vm.cls('utils.Pool'), old = pool.st.get('get'), inst = M.st.get('instance'); pool.st.set('get', () => vm.soft()); M.st.set('instance', vm.soft()); try { vm.call(vm.get(self, fn), self, args); } catch (e) { r.failed.push(name + ': ' + e.message); } let i = 0; for (const o of vm.made) if (DEF.test(o.cls.name)) r.fixed.set(name + '#' + i++, o); vm.made = null; pool.st.set('get', old); M.st.set('instance', inst); soft = false; };
    for (const [c, f, n] of WHILE_PLAYING) { soft = true; const o = vm.make(vm.cls(c)); soft = false; if (o.cls.find('tower')) o.p.set('tower', vm.soft()); if (n === 4) o.p.set('projectile_', vm.make(vm.cls('projectiles.def.ProjectileDef'), [])); run(c + '.' + f, f, o, new Array(n).fill(vm.soft())); }
    run('towers.behavior.initialise.Sacrifice.addUpgrades', 'addUpgrades', vm.cls('towers.behavior.initialise.Sacrifice'), [vm.soft(), []]);
    return r;
  }

  /** The state of a tower after buying `order` (list of path numbers 0/1), as Tower.upgradePath does it. */
  const SUBS = ['MonkeySub', 'BallisticMissile', 'SubmergeAndSupport', 'BloontoniumReactor', 'FirstStrikeCapability'];
  function bought(r, path, order) {
    const vm = r.vm, g = (o, n) => vm.get(o, n), lists = g(path, 'upgrades'), first = vm.call(g(r.factory, 'getBaseTower'), r.factory, [g(g(path, 'base'), 'id')]); let base = first, def = first, ups = []; const at = [0, 0];
    for (const p of order) {
      const u = lists[p][at[p]++], assign = g(u, 'assign');
      if (assign) { if (!SUBS.includes(g(def, 'id'))) for (let i = 0; i < at[p]; i++) { const k = ups.indexOf(lists[p][i]); if (k >= 0) ups.splice(k, 1); } base = assign; } else ups.push(u);
      def = ups.length ? r.combine(base, ups.slice()) : base;
    }
    return { def, base, ups };
  }

  function pack(r, roots) {
    const strings = new Map(), sid = s => { let i = strings.get(s); if (i === undefined) strings.set(s, i = strings.size); return i; }; const nodes = [], seen = new Map(), used = new Set(), sym = r.vm.symbols, shorts = new Map();
    const id = v => {
      if (v === undefined || typeof v === 'function' || v && v.file && v.m !== undefined && !(v instanceof Obj)) v = null; if (typeof v === 'number') v = Object.is(v, -0) ? 0 : v;
      const key = v; if (seen.has(key)) return seen.get(key); const at = nodes.length; seen.set(key, at); const n = []; nodes.push(n);
      if (v === null) n.push(0); else if (typeof v === 'boolean') n.push(1, +v); else if (typeof v === 'number') n.push(Number.isInteger(v) && Math.abs(v) < 2147483648 ? 2 : 3, v); else if (typeof v === 'string') n.push(4, sid(v));
      else if (v instanceof Cls) { const c = sym[v.name] || 0; if (c) used.add(c); n.push(5, sid(v.name), c); } else if (Array.isArray(v)) n.push(6, Array.from(v, id)); else if (v instanceof Map) n.push(7, [...v].flatMap(([k, x]) => [id(k), id(x)]));
      else if (v instanceof Obj) { const f = []; for (const [k, x] of v.p) if (x !== null && x !== undefined) { const i = id(x); if (nodes[i][0]) f.push(sid(k), i); } n.push(8, sid(v.cls.name), f); } else throw Error('what is ' + v);
      return at;
    };
    const top = Object.entries(roots).map(([k, v]) => [sid(k), id(v)]); const all = A.clips(r.list), clipRows = []; for (const [name, c] of Object.entries(sym)) if (all[c]) { const t = all[c], l = []; t.labels.forEach((x, i) => { if (x !== null && x !== undefined && (!i || t.labels[i - 1] !== x)) l.push(i, sid(x)); }); clipRows.push([c, sid(name), t.count, l]); } else if (/^as+[est]*\.sounds?\./.test(name)) clipRows.push([c, sid(name), 0, []]);
    let buf = new Uint8Array(1 << 20), p = 0; let dv = new DataView(buf.buffer); const need = n => { if (p + n > buf.length) { const b = new Uint8Array(buf.length * 2 + n); b.set(buf); buf = b; dv = new DataView(b.buffer); } }, u8 = v => { need(1); buf[p++] = v; }, u32 = v => { need(4); dv.setUint32(p, v, true); p += 4; }, many = l => { u32(l.length); for (const x of l) u32(x); };
    u32(0x35425442); u32(strings.size); for (const s of strings.keys()) { const b = new TextEncoder().encode(s); u32(b.length); need(b.length); buf.set(b, p); p += b.length; }
    u32(nodes.length); for (const n of nodes) { u8(n[0]); switch (n[0]) { case 1: u8(n[1]); break; case 2: need(4); dv.setInt32(p, n[1], true); p += 4; break; case 3: need(8); dv.setFloat64(p, n[1], true); p += 8; break; case 4: u32(n[1]); break; case 5: u32(n[1]); u32(n[2]); break; case 6: case 7: many(n[1]); break; case 8: u32(n[1]); many(n[2]); break; } }
    u32(top.length); for (const [a, b] of top) { u32(a); u32(b); } u32(clipRows.length); for (const [c, n, k, l] of clipRows) { u32(c); u32(n); u32(k); many(l); }
    return buf.slice(0, p);
  }
  const roots = r => ({ base: r.factory.p.get('baseTowers'), paths: r.factory.p.get('upgrades'), factory: r.factory, menu: r.menu.p.get('towersInMenu'), consumables: r.consumables.p.get('allConsumables'), premiums: r.premiums.p.get('premiums'), specialties: r.specialties.p.get('specialtiesContainer'), fixed: r.fixed });
  const build = d => { const r = open(d); return pack(r, roots(r)); };
  root.TowerTables = { open, bought, pack, roots, build }; if (typeof module !== 'undefined') module.exports = root.TowerTables;

  if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
    const fs = require('fs'), zlib = require('zlib'), path = require('path'), raw = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../bloons5-files/out/btd5-dat.swf')), out = path.join(__dirname, '../out/');
    const r = open(new Uint8Array(raw[0] === 67 ? zlib.inflateSync(raw.subarray(8)) : raw.subarray(8))), bin = pack(r, roots(r)); fs.writeFileSync(out + 'towers.bin', bin);
    const g = (o, n) => r.vm.get(o, n), pic = c => c ? { name: c.name, n: r.vm.symbols[c.name] || 0 } : null, look = d => ({ id: g(d, 'id'), display: pic(g(d, 'display')), addons: Array.from(g(d, 'displayAddons') || [], a => ({ clip: pic(g(a, 'clip')), z: g(a, 'z'), loop: g(a, 'loop'), rotate: g(a, 'rotate'), alts: Array.from(g(a, 'alts') || [], m => ({ useFor: pic(g(m, 'useFor')), display: pic(g(m, 'display')) })) })) });
    const list = []; for (const p of r.factory.p.get('upgrades')) for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) if (a <= 2 || b <= 2) list.push({ tower: g(g(p, 'base'), 'id'), a, b, ...look(bought(r, p, [...Array(a).fill(0), ...Array(b).fill(1)]).def) });
    fs.writeFileSync(out + 'towers.json', JSON.stringify(list)); console.log('towers', r.factory.p.get('baseTowers').length, 'pairs', list.length, 'fixed', r.fixed.size, 'bytes', bin.length, 'failed', r.failed, 'unknown', [...r.vm.miss].filter(x => !/^\.?dispatch|Sound/.test(x)));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
