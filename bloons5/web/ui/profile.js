// The player's progress by the original's rules (profile.Profile, TowerXP, InGameMenu.roundOver): rank, towers' experience, medals, monkey money, special agents, specialty buildings, switches, saved game.
// Kept in localStorage under names that begin with `bloons5-native/`; no other name is ever read or written. No drawing in here.
'use strict';
class Profile {
  /** `cards`: names, prices, gates and tracks from the player's file (MatchTables). */
  constructor(cards, storage = Profile.storage()) {
    this.cards = cards; this.storage = storage; this.at = {}; this.failed = false; const d = this.read('progress'), o = this.data = d && typeof d === 'object' && !Array.isArray(d) ? d : {}, num = (n, least = 0) => { if (!(Number.isFinite(o[n]) && o[n] >= least)) o[n] = least; }, set = (n, v) => { if (!o[n] || typeof o[n] !== 'object') o[n] = v; };
    num('xp'); num('money'); set('towers', {}); set('agents', {}); set('used', {}); set('medals', {}); set('tips', []); set('extras', {}); set('special', { land: false, active: -1, levels: {} }); for (const n of ['sound', 'music', 'tipsOn']) if (typeof o[n] !== 'boolean') o[n] = true; o.fastTrack = !!o.fastTrack;
    this.game = null; this.lastRank = this.rank();
  }
  static storage() { try { return window.localStorage; } catch { return null; } }

  // ---- rank and experience ----
  get xp() { return this.data.xp; }
  /** The first rank is 1. */
  rank(xp = this.data.xp) { const i = Profile.GATES.findIndex(v => xp < v); return i < 0 ? Profile.GATES.length : i; }
  nextXp() { return Profile.GATES[this.rank()] ?? 999999; }
  levelXp() { return Profile.GATES[this.rank() - 1]; }
  towerXp(id) { return this.data.towers[id] || 0; }
  /** May this tower be placed? */
  unlocked(id) { const m = this.cards.menu.find(m => m.id === id); return !m || this.rank() >= (m.rank || 0); }
  upgradeOpen(id, path, tier) { const u = this.cards.ups[id]?.[path]?.[tier - 1]; return !u || this.towerXp(id) >= u.xp && this.rank() >= (u.rank || 0); }
  open(id) { const xp = this.towerXp(id); return new Set((this.cards.ups[id] || []).flat().filter(u => u.xp <= xp)); }

  // ---- a game ----
  /** `game`: { track, mode, reverse, fast }, `load` when it goes on with a kept one. */
  begin(game) { this.game = game; this.seen = null; this.lastRank = this.rank(); }
  /** Experience by the rules since the game began (`xp()`); what is new goes to the rank at once, as in the original. */
  earn(total) { if (this.seen !== null && total > this.seen) this.data.xp += total - this.seen; else if (this.seen === null && !this.game?.load && total > 0) this.data.xp += total; this.seen = total; }
  /** After a round. `wave`: rounds played up to now less one; `rbe`: of the round just over; `towers`: [{ id, spent }] on the field. Gives the original's windows in its order. */
  roundOver({ wave, rbe, towers, mode, track, reverse, duo }) {
    const all = towers.reduce((n, t) => n + t.spent, 0), list = [];
    for (const { id, spent } of towers) {
      if (!(spent > 0)) continue; const had = this.open(id); this.data.towers[id] = this.towerXp(id) + spent / all * rbe * .3;
      for (const u of this.open(id)) if (!had.has(u)) { const t = this.cards.menu.find(m => m.id === id); list.push({ panel: 'towerup', tower: t.label, side: t.small, upgrade: u.label, description: u.about, pic: u.pic }); }
    }
    for (let r = this.lastRank + 1; r <= this.rank(); r++) { const w = this.unlock(r); if (w) list.push(w); } this.lastRank = this.rank();
    if (mode < 3 && wave + 1 === Profile.ROUNDS[mode]) { list.push({ panel: duo ? 'coopwin' : 'win', ...this.medal(track, mode, reverse, duo) }); if (duo) this.data.duoWins = (this.data.duoWins || 0) + 1; } this.save(); return list;
  }
  /** What a rank brings, as the original's window tells it; null when it brings nothing. */
  unlock(rank) {
    const u = this.cards.unlocks[rank]; if (!u) return null; const tower = id => this.cards.menu.find(m => m.id === id), w = { panel: 'rankup', newRank: rank };
    if (u.tower) { const t = tower(u.tower); return { ...w, item: t.label, description: t.about, pic: t.detail || t.display }; } return { ...w, item: u.max ? tower(u.max).label + ' Tier 4 Upgrades' : u.title, description: u.about, pic: u.pic };
  }

  // ---- medals and money ----
  get money() { return this.data.money; }
  track(id) { return this.cards.tracks.find(t => t.id === id); }
  /** Medals won by two are kept apart (`duo`). */
  medals(duo) { return duo ? this.data.duo ||= {} : this.data.medals; }
  hasMedal(track, mode, duo) { return !!this.medals(duo)[track]?.[mode]; }
  hasReverse(track, duo) { return Object.values(this.medals(duo)[track] || {}).includes(2); }
  /** Monkey money for a win: a fifth when the medal is there already. */
  reward(track, mode, duo) { let v = [0, 100, 200, 300, 400][this.track(track)?.difficulty] || 0; if (mode === 0) v = Math.trunc(v * .75); if (mode === 2) v = Math.trunc(v * 1.5); return this.hasMedal(track, mode, duo) ? Math.trunc(v * .2) : v; }
  /** A saved game pays its win once, however often it is loaded. */
  medal(track, mode, reverse, duo) {
    const money = this.game?.load && !duo && this.data.claimed ? 0 : this.reward(track, mode, duo); if (this.game?.load && !duo) this.data.claimed = true; this.data.money += money; let xp = 0; const l = this.medals(duo)[track] ||= {};
    if (!l[mode]) { l[mode] = reverse ? 2 : 1; xp = this.track(track)?.xp?.[mode] || 0; this.data.xp += xp; } else if (reverse && !this.hasReverse(track, duo)) l[mode] = 2; return { mode, monkeyMoney: money, xp };
  }
  pay(price) { if (!(price <= this.data.money)) return false; this.data.money -= price; return true; }
  /** The track's fee, if it has one. */
  enter(track) { const ok = this.pay(this.track(track)?.fee || 0); if (ok) this.save(); return ok; }
  buyFastTrack() { if (this.data.fastTrack || !this.pay(Profile.FAST)) return false; this.data.fastTrack = true; this.save(); return true; }

  // ---- the chest: once a day, more for every day in a row ----
  static today() { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  chest(today = Profile.today()) { const { day = 0, days = 0 } = this.data.chest || {}, ready = today > day, n = !ready ? days : today === day + 1 ? days + 1 : 1; return { ready, days: n, times: Profile.TIMES[Math.min(n, Profile.TIMES.length - 1)] }; }
  openChest(today = Profile.today(), luck = Math.random()) { const c = this.chest(today); if (!c.ready) return null; const base = Math.trunc(luck * 11 + 10); this.data.chest = { day: today, days: c.days }; this.data.money += base * c.times; this.save(); return { base, times: c.times }; }

  // ---- special agents ----
  count(id) { return this.data.agents[id] || 0; }
  uses(id) { return this.data.used[id] || 0; }
  proAt(id) { return this.cards.agents.find(a => a.id === id)?.proAt ?? 50; }
  hasPro(id) { return this.uses(id) >= this.proAt(id); }
  agents() { return Object.keys(Profile.AGENTS).map(id => ({ id, price: Profile.AGENTS[id], count: this.count(id), used: this.uses(id), proAt: this.proAt(id), pro: this.hasPro(id) })); }
  buyAgent(id) { if (!Profile.AGENTS[id] || !this.pay(Profile.AGENTS[id])) return false; this.data.agents[id] = this.count(id) + 1; this.save(); return true; }
  /** One was placed. The words of the window when that made it a pro, else null. */
  consume(id) { if (this.count(id) > 0) { this.data.agents[id]--; if (!this.data.agents[id]) delete this.data.agents[id]; } this.data.used[id] = this.uses(id) + 1; this.save(); if (this.data.used[id] !== this.proAt(id)) return null;
    const a = this.cards.agents.find(a => a.id === id); return a ? `Pro ${a.label} unlocked!\n${a.pro?.about || ''}\nThe next ${a.label} you place will have this upgrade.` : null; }

  // ---- specialty buildings: one at a time is active ----
  specialLevel(i) { return this.data.special.levels[i] || 0; }
  buyLand() { const s = this.data.special; if (s.land || !this.pay(Profile.LAND)) return false; s.land = true; this.save(); return true; }
  buySpecial(i, price) { const s = this.data.special, l = this.specialLevel(i); if (!s.land || l >= 3 || !this.pay(price)) return false; s.levels[i] = l + 1; s.active = i; this.save(); return true; }
  activate(i) { this.data.special.active = i; this.save(); }
  /** { id: the tower's, index, tier } or null. */
  specialty() { const { active: i } = this.data.special, d = this.cards.specialties?.[i], tier = this.specialLevel(i); return d && tier ? { id: d.tower, index: i, tier } : null; }

  // ---- extras: bought with real money in the original, here with monkey money at its own rate (10 coins were 200 monkey money) ----
  /** The lasting ones, without the pack. */
  extraIds() { return (this.cards.extras || []).map(e => e.id).filter(id => id !== Profile.PACK); }
  hasExtra(id) { return id in this.data.extras; }
  extraOn(id) { return this.data.extras[id] === true; }
  /** Everything at once never costs more than what is still missing. */
  extraPrice(id) { const cost = id => (this.cards.extras.find(e => e.id === id)?.coins || 0) * Profile.COIN; return id === Profile.PACK ? Math.min(cost(id), this.extraIds().filter(id => !this.hasExtra(id)).reduce((n, id) => n + cost(id), 0)) : cost(id); }
  buyExtra(id) { const l = (id === Profile.PACK ? this.extraIds() : [id]).filter(id => !this.hasExtra(id)), price = this.extraPrice(id); if (!l.length || !(price > 0) || !this.pay(price)) return false; for (const n of l) this.data.extras[n] = true; this.save(); return true; }
  switchExtra(id) { if (this.hasExtra(id)) { this.data.extras[id] = !this.data.extras[id]; this.save(); } }
  /** Those switched on. */
  premiums() { return this.extraIds().filter(id => this.extraOn(id)); }
  /** For one game: true if paid. */
  rent(id) { const e = this.cards.extras.find(e => e.id === id); if (!e?.rent || !this.pay(e.rent)) return false; this.save(); return true; }

  // ---- switches ----
  get sound() { return this.data.sound; } set sound(v) { this.data.sound = !!v; }
  get music() { return this.data.music; } set music(v) { this.data.music = !!v; }
  get tips() { return this.data.tipsOn; } set tips(v) { this.data.tipsOn = !!v; this.save(); }
  /** Was this told before? From now on it was. */
  tipSeen(n) { const had = this.data.tips.includes(n); if (!had) { this.data.tips.push(n); this.save(); } return had; }

  // ---- saved games ----
  /** The Save button: numbers of the rules. */
  keep(numbers) { this.data.claimed = false; const ok = this.put('saved', numbers); return this.save() && ok; }
  saved() { return this.read('saved'); }
  /** The game that is on, as at the start of its round, or null. */
  keepLeft(numbers) { return this.put('left', numbers); }
  left() { return this.read('left'); }
  /** The host's match for two as at the start of its round, to carry it on with a new invite: { game, save } or null. */
  keepDuo(what) { return this.put('duo', what); }
  duo() { const d = this.read('duo'); return d?.game && Array.isArray(d.save) ? d : null; }

  // ---- two places for each thing: the new one goes over the older and is read back; when the storage is full or fails, the last good one still stands in the other ----
  static sum(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  /** A stored text is "number|sum|content". */
  static parse(t) { const m = /^(\d+)\|(\w+)\|([^]*)$/.exec(t || ''); if (!m || Profile.sum(m[1] + m[3]) !== m[2]) return null; try { return { n: +m[1], v: JSON.parse(m[3]) }; } catch { return null; } }
  get(what, i) { try { return Profile.parse(this.storage.getItem(`bloons5-native/${what}-${'ab'[i]}`)); } catch { return null; } }
  read(what) { const l = [this.get(what, 0), this.get(what, 1)], i = !l[0] ? 1 : !l[1] ? 0 : l[1].n > l[0].n ? 1 : 0; this.at[what] = { i: l[i] ? i : 1, n: l[i]?.n || 0 }; return l[i]?.v ?? null; }
  put(what, v) {
    if (!this.at[what]) this.read(what); const now = this.at[what], i = 1 - now.i, n = now.n + 1, body = JSON.stringify(v ?? null), text = `${n}|${Profile.sum(n + body)}|${body}`, key = `bloons5-native/${what}-${'ab'[i]}`; if (body === now.body) return true;
    try { this.storage.setItem(key, text); if (this.storage.getItem(key) !== text) throw Error('not kept'); this.at[what] = { i, n, body }; this.failed = false; return true; } catch { this.failed = true; return false; }
  }
  save() { return this.put('progress', this.data); }
}
Profile.ROUNDS = [50, 65, 85]; Profile.TIMES = [0, 1, 2, 3, 3, 4, 4, 5]; Profile.LAND = 250; Profile.FAST = 3000; Profile.COIN = 20; Profile.PACK = 'MegaMonkeyEverythingPack'; Profile.RENTS = 10;
Profile.AGENTS = { TribalTurtle: 85, BloonsdayDevice: 250, Meerkat: 60, BloonberryBush: 50, Beekeeper: 120, AngrySquirrel: 60, SuperMonkeyStorm: 50, PortableLake: 40, Pontoon: 40 };
/** Experience at which each rank ends. */
Profile.GATES = [0, 10, 100, 200, 400, 800, 1200, 1600, 2200, 3500, 5000, 7500, 12000, 18000, 25000, 35000, 50000, 70000, 95000, 125000, 155000, 195000, 240000, 285000, 335000, 390000, 450000, 500000, 550000, 600000, 700000, 800000, 900000, 1000000, 1100000, 1200000, 1300000, 1400000, 1500000, 1620000, 1760000, 1920000, 2100000, 2300000, 2520000, 2750000, 3000000, 3300000, 3600000, 3900000, 4200000, 4500000, 5000000, 5500000, 6000000, 6500000, 7000000, 7500000, 8100000, 8800000, 9500000, 10300000, 11000000, 12000000, 13000000, 14500000, 16500000, 19000000, 24000000, 30000000, 37500000, 45000000, 55000000, 65000000, 80000000, 100000000, 120000000, 140000000, 160000000, 180000000, 200000000, 230000000, 260000000, 290000000, 320000000, 350000000, 390000000, 440000000, 490000000, 550000000, 600000000, 650000000, 700000000, 750000000, 800000000, 850000000, 900000000, 950000000, 1000000000, 1100000000, 1200000000, 1300000000, 1400000000, 1500000000, 1600000000, 1700000000, 1800000000, 1900000000, 2000000000, 2100000000, 2200000000, 2400000000, 2600000000, 2800000000, 3000000000, 3200000000, 3400000000, 3600000000, 3800000000, 4000000000, 4300000000, 4600000000, 4900000000, 5200000000, 5500000000, 5900000000, 6300000000, 6700000000, 7100000000, 7500000000, 8000000000, 8500000000, 9000000000, 9500000000, 10000000000, 11000000000, 12000000000, 13000000000, 14000000000, 15000000000, 16000000000, 17000000000, 18000000000, 19000000000, 20000000000, 21000000000, 22000000000, 23000000000, 24000000000, 25000000000, 26000000000, 27000000000, 28000000000, 29000000000, 30000000000, 31000000000, 32000000000, 33000000000, 34000000000, 35000000000, 36000000000, 37000000000, 38000000000, 39000000000, 40000000000, 41000000000, 42000000000, 43000000000, 44000000000, 45000000000, 46000000000, 47000000000, 48000000000, 49000000000, 50000000000, 51000000000, 52000000000, 53000000000, 54000000000, 55000000000, 56000000000, 57000000000, 58000000000, 59000000000, 60000000000, 61000000000, 62000000000, 63000000000, 64000000000, 65000000000, 66000000000, 67000000000, 68000000000, 69000000000, 70000000000, 71000000000, 75000000000, 80000000000, 90000000000, 150000000000];
if (typeof module !== 'undefined') module.exports = Profile;
