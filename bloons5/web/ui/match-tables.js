// Works out from the player's own game file, once, what the rules need (two tables) and what the panels say (`cards`: names, texts, prices and pictures of towers, upgrades and agents). Takes some seconds, so it runs as a worker; the page keeps the answer.
// Page: MatchTables.make(bytes) -> { core: Float64Array, towers: Uint8Array, cards }. Node: require(...).work(bytes).
'use strict';
(function (root) {
  const node = typeof module !== 'undefined';
  /** Heights of the bloons' pictures as measured in a recording of the original (sim/tools/heights.js): [type][regrow][frame]. */
  const HEIGHTS = [[[30],[38]],[[32],[38]],[[36],[38]],[[40],[38]],[[42],[38]],[[24],[38]],[[24],[38]],[[37],[38]],[[36],[38]],[[43],[38]],[[42,42,42,42,42],[38,38,38,38,38]],[[74,74,85,74],[38]],[[114,113,113,113],[38]],[[126,125,127,124],[38]]];
  /** To be raised when anything in the answer changes, so that a kept one is made anew. */
  const VERSION = 4;
  function work(bytes) {
    const { A, T, Swf, Outline, core } = node ? { A: require('../../tools/tables-avm.js'), T: require('../../tools/tables.js'), Swf: require('../swf.js'), Outline: require('../outline.js'), core: require('../../sim/tools/core-tables.js') } : { A: root.TablesAvm, T: root.TowerTables, Swf: root.Swf || Swf_(), Outline: root.Outline || Outline_(), core: root.coreTables };
    const list = A.tags(bytes.subarray(8)), vm = new A.Machine(list, {}); vm.cls('Main').st.set('instance', new A.Obj(vm.root)); const { tables, tracks } = core({ game: Swf.open(bytes), vm, Outline, heights: HEIGHTS });
    const r = T.open(bytes.subarray(8)); return { version: VERSION, core: tables, towers: T.pack(r, T.roots(r)), cards: { ...cards(T, r, tracks), ...said(bytes, vm) } };
  }
  /** What the original tells the player: one text a round, a welcome for each mode, and what is said the first time something comes. The words are taken from the game file, found by how they begin. */
  function said(bytes, vm) {
    const text = start => { const b = [...start].map(c => c.charCodeAt(0)); for (let i = bytes.indexOf(b[0]); i > 0; i = bytes.indexOf(b[0], i + 1)) { if (bytes[i - 1] === 62 || !b.every((v, j) => bytes[i + j] === v)) continue; const n = bytes[i - 2] & 128 ? (bytes[i - 2] & 127) + bytes[i - 1] * 128 : bytes[i - 1]; return new TextDecoder().decode(bytes.subarray(i, i + n)); } return ''; };
    const f = (o, n) => vm.get(o, n), rounds = f(f(vm.make(vm.cls('levels.rounds.RoundFactory'), []), 'rounds'), 'rounds'); const pics = ['BlackBloon', 'LeadBloon', 'CamoBloon', 'RegenBloon', 'CeramicBloon', 'MOAB', 'ZOMG', 'Consumables', 'Abilities', 'Farm', 'Freeplay'];
    return { rounds: Array.from(rounds).map(r => f(r, 'flavorText') || ''), welcome: ['On Easy towers', 'On Medium your', 'On Hard your', 'Test out towers, s', 'Start with $50', 'Once you start, y'].map(text), back: text('Welcome back to Bloons TD5. When'), tips: ['Black Bloons and Wh', 'Lead Bloons move sl', 'Camo Bloons are very d', 'The Bloons have a pow', 'Ceramic Bloons are m', 'MOAB-class Bloons like', 'This is the ZOMG', 'You have a Special Ag', 'One of your towers now', 'You have a Banana Farm', 'This is free play mode'].map((t, i) => ({ text: text(t), pic: vm.symbols['assets.tips.' + pics[i]] || 0 })) };
  }
  function cards(T, r, tracks) {
    const vm = r.vm, get = (o, n) => { const v = o ? vm.get(o, n) : null; return v === undefined ? null : v; }, pic = c => { if (Array.isArray(c)) c = c[0]; return c && c.name ? vm.symbols[c.name] || 0 : 0; }, all = v => v ? Array.from(v) : [];
    const ability = a => ({ label: get(a, 'label'), about: get(a, 'description'), pic: pic(get(a, 'thumb')), wait: get(a, 'cooldown') });
    const def = d => ({ id: get(d, 'id'), label: get(d, 'label'), about: get(d, 'description'), detail: pic(get(d, 'detail')), small: pic(get(d, 'detailSmall')), display: pic(get(d, 'display')), range: get(d, 'rangeOfVisibility'), aims: !!get(d, 'canPriorityTarget'), track: !!get(d, 'canPlaceOnTrack'), platform: !!get(d, 'isPlatform'), system: get(d, 'targetingSystem'), dives: !!get(d, 'canSubmerge'), abilities: all(get(d, 'abilities')).map(ability) });
    const menu = r.menu.p.get('towersInMenu').map(m => ({ ...def(get(m, 'tower')), button: pic(get(m, 'button')), cost: get(m, 'cost'), rank: get(m, 'unlockedAtRank'), key: get(m, 'hotKey') })), ups = {}, forms = {};
    for (const p of r.factory.p.get('upgrades')) {
      const id = get(get(p, 'base'), 'id'); ups[id] = all(get(p, 'upgrades')).map(l => all(l).map(u => ({ label: get(u, 'label'), about: get(u, 'description'), cost: get(u, 'cost'), pic: pic(get(u, 'thumb')), xp: get(u, 'xpGate'), rank: get(u, 'rankGate') })));
      for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) if (a <= 2 || b <= 2) forms[`${id}/${a}/${b}`] = def(T.bought(r, p, [...Array(a).fill(0), ...Array(b).fill(1)]).def);
    }
    /* The menus' and the profile's part: what each rank brings, uses until an agent is a pro, specialty buildings. */ const uo = vm.make(vm.cls('profile.UnlockFactory'), []), uf = Array.from({ length: 60 }, (_, i) => vm.call(vm.get(uo, 'get'), uo, [i + 2])).map(u => u && ({ tower: get(u, 'tower'), max: get(u, 'maxTierUpgrades'), title: get(u, 'title'), about: get(u, 'description'), pic: pic(get(u, 'thumb')) })), unlocks = Object.fromEntries(uf.map((u, i) => [i + 2, u]).filter(e => e[1])), hats = r.specialties.p.get('specialtiesContainer').map(s => ({ id: get(s, 'id'), tower: get(s, 'towerID'), label: get(s, 'label'), tiers: all(get(s, 'tiers')).map(t => ({ cost: get(t, 'purchaseCost'), about: get(t, 'description') })), against: get(get(s, 'opposite'), 'description') }));
    const agent = c => c && ({ id: get(c, 'id'), label: get(c, 'label'), about: get(c, 'description'), pic: pic(get(c, 'thumb')), tower: get(c, 'tower') ? def(get(c, 'tower')) : null });
    return { menu, ups, forms, agents: r.consumables.p.get('allConsumables').map(c => ({ ...agent(c), pro: agent(get(get(c, 'pro'), 'def')), proAt: get(get(c, 'pro'), 'unlockUseThreashold') || 0 })), unlocks, specialties: hats, premiums: r.premiums.p.get('premiums').map(p => ({ id: get(p, 'id') })), extras: extras(vm, get, pic), tracks };
  }
  /** What cost real money (premium.PremiumSaleFactory): lasting extras and the pack of all of them. `coins`: its price then, `rent`: monkey money for one game, 0 = not for rent. Bundles of monkey money and ranks are left out. */
  function extras(vm, get, pic) { return Array.from(get(vm.make(vm.cls('premium.PremiumSaleFactory'), []), 'premiumItems')).filter(d => !/Money|NextRank/.test(get(d, 'id'))).map(d => ({ id: get(d, 'id'), label: get(d, 'name'), about: get(d, 'description'), pic: pic(get(d, 'thumb')), coins: get(d, 'price'), rent: get(d, 'isInGameRental') ? get(d, 'rentalPrice') : 0, rentAbout: get(d, 'rentalDescription') || '' })); }
  if (node) { module.exports = { work, VERSION }; return; }
  if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
    importScripts('../swf.js', '../outline.js', '../../tools/tables-avm.js', '../../tools/tables.js', '../../sim/tools/core-tables.js'); const own = new Function('return [Swf,Outline]')(); root.Swf_ = () => own[0]; root.Outline_ = () => own[1];
    onmessage = ({ data }) => { try { const o = work(data); postMessage(o, [o.core.buffer, o.towers.buffer]); } catch (e) { postMessage({ error: String(e?.stack || e) }); } }; return;
  }
  const at = document.currentScript.src;
  root.MatchTables = { VERSION, make: bytes => new Promise((ok, no) => { const w = new Worker(at); w.onerror = e => no(Error(e.message || 'tables')); w.onmessage = e => { w.terminate(); e.data.error ? no(Error(e.data.error)) : ok(e.data); }; w.postMessage(bytes); }) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
