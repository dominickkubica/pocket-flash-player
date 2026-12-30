// The match: rules, field, everything around it, and what fingers do. The original's own clips are shown with the state its scripts would give them (ref: gui.ingame.*).
'use strict';
class Match {
  /** `app`: { game, bytes, brush, profile?, sound?, menus? }. `pen`: the canvas' pen; `tables`: of MatchTables. */
  constructor(app, pen, rules, cards) {
    this.app = app; this.duo = null; this.game = app.game; this.pen = pen; this.brush = app.brush; this.r = rules; this.x = rules.x; this.cards = cards; this.root = this.game.id('assets.ui.InGameMenu'); this.stage = new Stage(this.game); this.board = new Board(this.game, pen, app.brush); this.ids = new Map(); this.trees = new Map();
    this.on = false; this.acc = 0; this.last = 0; this.now = 0; this.fresh = false; this.rows = new Float32Array(12 * 256); this.count = 0; this.press = null; this.hand = null; this.chosen = -1; this.info = null; this.window = null; this.panel = null; this.before = null; this.stale = true; this.dim = null; this.tipText = null; this.swap = null; this.wide = 0;
    const id = n => this.game.id(n); this.reticle = id('assets.tower.MortarReticle'); this.byDef = new Map(); for (const f of Object.values(cards.forms)) this.byDef.set(f.id, f); for (const m of [...cards.menu, ...cards.agents.map(a => a.tower).filter(Boolean)]) this.byDef.set(m.id, m); for (const m of cards.menu) this.byDef.set(m.id, m);
  }

  // ---- a game ----
  /** How large the field is drawn: pixels per unit. */
  scale() { return this.place.field[2] * this.dpr; }
  /** `{track, mode, reverse, fast}`, `{load: numbers}` or `{duo}` (a Duo: a match of two). Done when the field can be seen. */
  play(o) {
    this.begun = this.parts = 0; const duo = this.duo = o.duo || null; this.queue = null; if (duo) { this.hired = new Set(); this.what = duo.setup(); } else {
    for (const e of this.cards.extras || []) this.x.premium(this.r.name(e.id), +!!this.app.profile?.extraOn?.(e.id)); this.hired = new Set(); const hat = this.app.profile?.specialty?.(); this.x.specialty(hat ? hat.index : -1, hat ? hat.tier : 0);
    if (o.load) { if (!this.r.load(o.load)) return Promise.reject(Error('this game cannot be loaded')); this.what = { track: this.cards.tracks[o.load[1]].id, mode: o.load[2], reverse: !!o.load[3], fast: !!o.load[4] }; }
    else { const n = this.cards.tracks.findIndex(t => t.id === o.track); if (n < 0) return Promise.reject(Error('no track ' + o.track)); this.what = { track: o.track, mode: o.mode | 0, reverse: !!o.reverse, fast: !!o.fast }; this.new = [n, this.what.mode, +this.what.reverse, +this.what.fast, 1 + Math.floor(Math.random() * 2147483645)]; this.x.start(...this.new); } }
    this.settle(); if (!duo) this.say(o.load ? this.cards.back + this.x.wave() : this.cards.welcome[this.what.mode]); const parts = Maps.parts(this.game, this.game.id(this.cards.tracks.find(t => t.id === this.what.track).map)); this.app.profile?.begin?.({ ...this.what, ...(o.load || duo?.carried) && { load: true } }); const tune = this.cards.tracks.find(t => t.id === this.what.track).music; if (tune) this.app.sound?.music?.(tune);
    return new Promise(done => { this.opening = done; this.art ||= this.newArt(this.scale()); this.field ||= new Field(this.game, this.pen, this.art); const turn = this.turn = {}; this.mapped = false; this.art.map(parts, () => { if (this.turn === turn) this.mapped = true; }); this.prepare(); this.warm(); }).then(() => duo?.begin());
  }
  /** An extra for this game only, paid for before its first round. */
  hire(id) { this.finish(); this.hired.add(id); this.x.rent(this.r.name(id)); this.step(true); this.kept(); }
  /** An extra was switched before the first round: the game begins anew, for its money may be another. */
  anew() { this.finish(); for (const e of this.cards.extras) this.x.premium(this.r.name(e.id), +this.app.profile.extraOn(e.id)); this.x.start(...this.new); for (const id of this.hired) this.x.rent(this.r.name(id)); this.step(true); this.kept(); }
  welcome() { if (this.duo) return this.duo.welcome(); this.say(this.cards.welcome[this.what.mode]); }
  /** Sandbox can send everything at once. */
  prepare() { for (const n of ['EntryMarker', 'Burst', 'tower.MortarReticle']) this.art.keep(this.game.id('assets.' + n)); this.field.prepare(this.what.mode === 3 ? undefined : this.x.wave()); }
  /** Has drawn what towers will show and shoot, before they do: in the original it is there at once. `one`: a place in the list or a name of the menu, else all that stand. */
  warm(one, next) { const { art, r } = this; if (one === undefined) { for (let i = 0; this.x.unsold(i) >= 0; i++) this.warm(i); /* A storm bought earlier comes at a tap. */ const storm = this.storm(); if (storm) art.soon(storm); return; } for (const id of r.pics(one, next)) if (art.frames(id)) art.soon(id); }
  /** What stands on the field may show at any moment, and what lies ready to be used. */
  needs() { const l = new Set(), storm = this.storm(); for (let i = 0; this.x.unsold(i) >= 0; i++) for (const id of this.r.pics(i)) l.add(id); if (storm) l.add(storm); return l; }
  storm() { return this.app.profile && this.agentList().some(a => a.id === 'SuperMonkeyStorm') ? this.game.id('assests.effects.MonkeyStormFullscreen') : 0; }
  /** Every one counts its maps from another number: the painters send a tile only once for each. */
  newArt(k) { const a = new Art(this.game, this.pen, this.brush, k); a.token = this.tokens = (this.tokens || 0) + 1e6; return a; }
  /** Everything of the last game is put away. */
  settle() { this.on = true; this.rising = []; this.hand = null; this.chosen = -1; this.info = null; this.window = this.panel = null; this.press = null; this.aiming = false; this.fast = false; this.over = false; this.free = this.x.wave() >= Match.ROUNDS[this.what.mode]; this.before = this.r.save(); this.acc = 0; this.camo = this.regrow = false; this.power = '-'; this.kept(); this.step(true); }
  leave() { this.begun = this.parts = 0; this.on = false; if (this.duo) { this.duo.close(); this.duo = null; this.x.leave(); } else { this.x.leave(); this.keep(null); } this.window = this.panel = null; this.mapped = false; }
  /** The game as it stood before the running round, for a closed app and for Try Again. */
  kept() { this.finish(); if (this.duo) { if (this.on && !this.over && this.x.between_rounds()) this.before = this.r.save(); return; } if (this.on) { const n = this.x.between_rounds() && !this.x.last_round() ? this.r.save() : null; if (n) this.before = n; this.keep(this.over && !this.before ? null : this.before); } }
  keep(n) { const s = JSON.stringify(n); if (s === this.keptAs) return; this.keptAs = s; if (this.app.profile?.keepLeft) this.app.profile.keepLeft(n); else try { n ? localStorage.setItem('bloons5-native/left', s) : localStorage.removeItem('bloons5-native/left'); } catch { } }
  /** The lost round starts over: map, towers, money and lives exactly as before it. */
  again() { this.finish(); if (!this.before || !this.r.load(this.before)) return false; const free = this.free; this.settle(); this.free = free; this.close(); return true; }
  start() { this.kept(); if (!this.x.start_round()) return; this.saved = 0; this.power = String(this.x.rbe()); this.hush(); this.stale = true; }
  /** A turned dial of the page that the rules follow: where the finger is. */
  mouse(u, v) { if (this.duo) this.duo.point(u, v); else this.x.act_mouse(u, v); }
  sound(n) { this.app.sound?.play?.(n); }

  // ---- steps ----
  /** One picture of the original: the rules go on (`quiet`: they only draw). */
  /** Works on the coming picture of the rules while the last one is still on show: fast forward is three steps, and all at once they would hold up a picture. `begun`: 0 not begun, 1 on the way, 2 complete but not shown. */
  early() { const all = this.x.get_speed(); if (this.begun === 2 || !all) return; const want = Math.round(this.acc * 4 / 3 * all); while (this.begun !== 2 && this.parts < want) { this.parts++; this.begun = this.x.frame_part() ? 2 : 1; } }
  /** Brings that work to its end. Comes before everything a finger tells the rules, so that it falls between two pictures, as in the original. */
  finish() { if (this.duo) return; if (this.begun) { this.step(); this.acc -= 1; } }
  step(quiet) {
    const { x, r } = this; if (quiet) { this.finish(); const s = x.get_speed(); x.speed(0); x.frame(); x.speed(s || 1); } else { while (this.begun !== 2) this.begun = x.frame_part() ? 2 : 1; } this.begun = this.parts = 0;
    const [f, at, n] = r.rows(); if ((n + 40) * 12 > this.rows.length) this.rows = new Float32Array((n + 120) * 24); this.rows.set(f.subarray(at, at + n * 12)); this.count = n; if (!quiet) this.rising = this.rising.filter(q => ++q.at < 30); for (const [X, Y, n] of r.shown()) this.rising.push({ key: this.risen = (this.risen || 0) + 1, x: X, y: Y, text: '$' + n, at: 0 }); this.low = x.draw_shade(); this.high = x.draw_line(); this.fresh = true; this.stale = true;
    if (!quiet) { this.app.profile?.earn?.(x.xp()); for (const s of r.sounds()) this.app.sound?.cue?.(s); for (const n of r.news()) this.news(n); }
    if (this.chosen >= 0) this.look(); this.check(); this.skills = r.abilities(); if (!quiet && !this.duo) this.firsts(); if (this.said) { const q = this.said; q.at++; if (q.at > 342) this.said = null; if (q.at < 13 || q.at > 330) this.stale = true; }
  }
  /** What the rules say of the chosen tower; nothing when it is gone. */
  look() { const i = this.r.find(this.chosen); this.info = i < 0 ? null : this.known_as(this.r.tower(i)); if (!this.info) { this.chosen = -1; this.aiming = false; } this.stale = true; }
  /** `own`: is it this player's? Of two, each gets the part of the price that they have paid. */
  known_as(t) { if (t) { t.own = !this.duo || this.x.coop_owner(t.place) === this.duo.me; if (this.duo && t.own) t.value = this.x.coop_share(t.t, this.duo.me); } return t; }
  news(n) {
    if (this.duo) return this.duo.news(n);
    if (n === 2) { this.prepare(); this.fast = false; if (this.tipsOn() && this.what.mode !== 5) this.say(this.cards.rounds[this.x.wave() - 1]); const won = this.r.news().includes(3); if (!won) this.kept(); }
    if (n === 1) this.fast = this.x.get_speed() > 1; if (n === 3) { this.free = true; this.kept(); if (!this.app.profile?.roundOver) this.open({ panel: 'win' }); } if (n === 4 && !this.over) { this.over = true; this.drop(); this.sound('assets.sound.GameOver'); this.open({ panel: 'gameover', round: this.x.wave() + 1 }); }
    if (n === 2) for (const w of this.app.profile?.roundOver?.({ wave: this.x.wave() - 1, rbe: this.x.rbe_over(), towers: this.towers().map(t => ({ id: t.root, spent: t.spent })), ...this.what }) || []) this.open(w); this.stale = true;
  }
  towers() { const l = []; for (let i = 0; this.x.unsold(i) >= 0; i++) l.push(this.known_as(this.r.tower(i))); return l; }
  /** The text at the bottom of the field: it comes in 11 steps, stays for 11 seconds and goes again. */
  say(text) { this.said = text ? { text, at: 1 } : null; this.stale = true; }
  hush(now) { if (now) this.said = null; if (this.said && this.said.at < 330) this.said.at = 330; }
  /** What the original explains when it comes for the first time (1..11 as in its TipEvent). */
  firsts() {
    if ((this.known ||= new Set()).size > 10) return; const f = this.rows, see = n => { if (!this.known.has(n)) this.explain(n); }; for (let i = 0, o = 0; i < this.count; i++, o += 12) { if (f[o]) continue; const k = f[o + 1], b = f[o + 8]; if (k === 5) see(1); if (k === 7) see(2); if (b & 1) see(3); if (b & 2) see(4); if (k === 10) see(5); if (k === 11) see(6); if (k === 13) see(7); }
    if (this.skills.length) see(9); if (this.app.profile && !this.known.has(8) && this.agentList().some(a => a.count > 0)) see(8);
  }
  explain(n) {
    this.known.add(n); const p = this.app.profile; let seen; if (p?.tipSeen) seen = p.tipSeen(n); else try { const l = JSON.parse(localStorage.getItem('bloons5-native/tips') || '[]'); seen = l.includes(n); if (!seen) localStorage.setItem('bloons5-native/tips', JSON.stringify([...l, n])); } catch { } if (!seen) this.open({ panel: 'event', ...this.cards.tips[n - 1] });
  }
  /** Windows come one after the other. */
  open(w) { (this.queue ||= []).push(w); if (!this.window) this.nextWindow(); }
  nextWindow() { const w = this.queue?.shift(); this.window = w ? { ...w, at: 0, leaving: false } : null; if (w) { this.press = null; if (/win$|^gameover$/.test(w.panel)) this.drop(); const s = { win: 'assets.sound.GameWin', coopwin: 'assets.sound.GameWin', rankup: 'assets.sound.UnlockedStuff', towerup: 'assets.sound.TowerLevelUp' }[w.panel]; if (s) this.sound(s); if (/win$/.test(w.panel) && (w.monkeyMoney > 0 || w.xp > 0)) w.award = `You have been awarded ${w.monkeyMoney > 0 ? `$${w.monkeyMoney} Monkey Money` : w.xp + ' XP'} for defending the Monkey Kingdom`; if (w.panel === 'coopwin') this.window.award = w.award; } this.stale = true; }
  close(then) { if (!this.window || this.window.leaving) return then?.(); this.window.leaving = true; this.window.at = 0; this.window.then = then; this.stale = true; }

  // ---- what is on show ----
  id(path) { let i = this.ids.get(path); if (!i) this.ids.set(path, i = path.startsWith('assets.') ? this.game.id(path) : Board.find(this.game, this.root, path)); return i; }
  /** State of clip `id` in which only `show` of its children can be seen. */
  only(id, show, kids = {}, frame = 1) { const o = {}; if (show) for (const c of this.game.part(id).frames[frame - 1]) { const n = c.name || c.depth; if (!show.includes(c.name) && !show.includes('#' + c.depth)) o[n] = { hide: true }; } for (const n in kids) if (!o[n]) o[n] = kids[n]; return { frame, kids: o }; }
  /** Frame of a button. */
  lit(tap, valid = true, over = 19, bad = 30) { return !valid ? bad : this.press?.tap === tap && this.press.inside ? over : 1; }
  icon(id, x = 0, y = 0) { return id ? { more: [{ id, m: [1, 0, 0, 1, x, y] }] } : {}; }
  mode() { return this.hand ? 'hand' : this.chosen >= 0 ? 'tower' : 'none'; }
  get busy() { return !!this.window; }
  /** The state of a piece, or null if it is not to be seen now. */
  state(q) {
    const { x, info: t, what } = this, B = 'bottomPannel.', id = this.id(q.in), name = q.in.split('.').at(-1), running = !x.between_rounds(), sandbox = what.mode === 3;
    const btn = (kids, valid = true) => ({ frame: this.lit(q.tap, valid), ...kids && { kids } });
    switch (q.on) {
      case 'playButton': return running || sandbox ? null : btn(); case 'fastFowardButton': return (running || sandbox) && !this.fast ? btn() : null; case 'fastFowardOnButton': return (running || sandbox) && this.fast ? btn() : null;
      case 'save': return this.saved ? null : btn(null, this.canSave()); case 'saving': return this.saved ? { frame: this.now - this.saved < .4 ? 1 : 19 } : null;
      case 'sound1': return this.soundOn() ? btn() : null; case 'sound0': return this.soundOn() ? null : btn(); case 'music1': return this.musicOn() ? btn() : null; case 'music0': return this.musicOn() ? null : btn(); case 'tips1': return this.tipsOn() ? btn() : null; case 'tips0': return this.tipsOn() ? null : btn();
    }
    if (q.when === 'tower' && !t) return null;
    switch (q.on) {
      case 'sell': return btn({ sellLabel: { text: t.sells ? 'SELL FOR $' + Math.trunc(t.value) : t.platform ? 'SELL FOR $' + Math.trunc(t.value) : "Can't Sell" } }, !!t.sells);
      /* Of the ally's tower only what is set is on show. */ case 'aims': return t.aims && (t.own || Match.AIMS[t.priority] === q.tap) ? btn(null, Match.AIMS[t.priority] !== q.tap) : null; case 'submerge': return t.dives && (t.own || t.priority === 4) ? btn(null, t.priority !== 4) : null; case 'flight': return t.root === 'MonkeyAce' && t.flight >= 0 && (t.own || Match.FLIGHT[t.flight] === q.tap) ? btn(null, Match.FLIGHT[t.flight] !== q.tap) : null;
      case 'bank': return /^(MonkeyBank|BananaInvestmentsAdvisory)$/.test(t.def) ? btn({ balance_txt: { text: '$' + Math.max(0, t.bank) } }) : null; case 'types': if (t.root !== 'DartlingGun' || !this.app.profile || !this.fixes() || !t.own) return null; return q.tap ? btn(null, (t.system === 2) !== (q.tap === 'targetFixed')) : this.only(id, q.show);
      case 'upgrades': return this.upgrades(+q.tap.at(-1) - 1);
    }
    if (name === 'cash_btn' || name === 'health_btn') return this.only(id, q.show, { label_txt: { text: sandbox ? '-' : String(name === 'cash_btn' ? Math.trunc(x.cash()) : x.health()) } });
    if (name === 'towerSelected') return this.only(id, q.show, { holder_mc: this.icon(t.small), label: { text: t.label }, pops: { text: String(t.pops) } });
    if (name === 'neutral') return this.only(id, q.show, { round_txt: { text: this.free || what.mode > 2 ? String(x.wave() + 1) : `${x.wave() + 1} of ${Match.ROUNDS[what.mode]}` }, difficulty_txt: { text: Match.MODES[what.mode] }, rbe_txt: { text: this.power }, rank_txt: { text: String(this.app.profile?.rank?.() ?? 1) }, xpBar_mc: { frame: 1, kids: { scale_mc: { sx: Math.max(0, Math.min(1, this.xpShare())) } } } });
    return q.tap ? btn() : this.only(id, q.show);
  }
  xpShare() { const p = this.app.profile; return p?.nextXp ? (p.xp - p.levelXp()) / Math.max(1, p.nextXp() - p.levelXp()) : 0; }
  canSave() { return !this.duo && this.what.mode < 3 && !!this.x.between_rounds() && !this.free && !this.x.last_round(); }
  soundOn() { return this.app.profile?.sound ?? true; } musicOn() { return this.app.profile?.music ?? true; } tipsOn() { return this.app.profile?.tips ?? true; }
  fixes() { const s = this.app.profile?.specialty?.(); return s?.id === 'DartlingGun' && s.tier >= 3; }
  /** One of the two ways of upgrades, as TowerSelectedState.constructUpgrade sets it up. */
  upgrades(p) {
    const { info: t, x } = this, l = this.cards.ups[t.root]; if (!l) return null; const level = p ? t.b : t.a, other = p ? t.a : t.b, tap = 'upgrade' + (p + 1), had = l[p][level - 1], u = l[p][level], cost = p ? t.price2 : t.price1, prof = this.app.profile, lab = Match.NEXT; let frame, text = '', holder = {}, bar = 0, can = false;
    if (level >= 4) frame = lab.max; else if (level === 2 && other >= 3) frame = lab.path;
    else { holder = this.icon(u.pic); if (u.rank > (prof?.rank?.() ?? 99)) { frame = lab.rank; text = String(u.rank); } else if (prof?.upgradeOpen && !prof.upgradeOpen(t.root, p, level + 1)) { frame = lab.xp; const q = this.xpWay(t.root, u); bar = q; } else if (p ? t.locked2 : t.locked1) frame = lab.period; else { can = cost <= Math.trunc(x.cash()); frame = can ? lab.buy : lab.poor; text = '$' + cost; } }
    this.open1 = this.open1 || {}; this.open1[tap] = can; return { frame: 1, kids: { current: { frame: level ? 25 : 1, kids: { holder_mc: had ? this.icon(had.pic) : {}, pathNo_txt: { text: String(p + 1) }, hit_btn: { hide: true } } }, upgradeBar1_mc: { frame: level + 1 }, next: { frame, kids: { holder_mc: holder, cost_txt: { text }, xpBar_mc: { frame: 1, kids: { scale_mc: { sx: bar } } }, hit_btn: this.press?.tap === tap && this.press.inside && can ? { frame: 10 } : { hide: true } } } } };
  }
  xpWay(id, u) { const p = this.app.profile, all = this.cards.ups[id].flat().map(q => q.xp).sort((a, b) => a - b), i = all.indexOf(u.xp), from = i ? all[i - 1] : 0, xp = p.towerXp?.(id) || 0; return xp < from ? 0 : Math.min(1, (xp - from) / (u.xp - from)); }

  /** The list of all pictures around the field for one way of holding the phone, with the places for the finger (in points). */
  scene(place, taps) {
    const out = [], { dpr } = this, mode = this.mode(), sandbox = this.what.mode === 3, put = (key, id, state, X, Y, k, box, tap, from = [0, 0], reach) => { const K = k * dpr, x = Math.round((X - from[0] * k) * dpr), y = Math.round((Y - from[1] * k) * dpr); out.push({ key, look: this.board.look(id, state, K, reach), x, y }); if (tap && box) taps?.push({ tap, box: [x / dpr + box[0] * k, y / dpr + box[1] * k, x / dpr + box[2] * k, y / dpr + box[3] * k] }); };
    for (const [i, q] of place.pieces.entries()) { if (q.when && !(Array.isArray(q.when) ? q.when.includes(mode) : q.when === mode) || q.mode !== undefined && q.mode !== +sandbox) continue; const s = this.state(q); if (!s) continue; put('p' + i, this.id(q.in), s, ...q.to, q.k, q.box, q.tap, q.from, q.reach); if (q.tip && this.info) taps?.push({ tap: 'had' + q.tap.at(-1), box: q.tip.map((v, j) => q.to[j & 1] + v * q.k) }); }
    if (!(mode === 'tower' && place.shop.x > place.field[0] + 700 * place.field[2] * .9)) this.shop(place.shop, put);
    if (mode !== 'tower') { if (sandbox) this.bloons(place.bloons, put); else this.agents(place.agents, put); }
    const k = place.skills.k, kinds = this.kinds(); kinds.forEach((o, i) => put('s' + i, this.id('bottomPannel.neutral.#11'), { frame: this.lit('skill' + i, o.run < 0), kids: { holder_mc: this.icon(o.pic), coolDown_mc: { frame: o.run < 0 ? 95 : 1 + Math.floor(o.run / o.wait * 94) }, qty_txt: { text: o.count > 1 ? String(o.count) : '' } } }, place.skills.x + i * 34 * k, place.skills.y, k, [0, 0, 32, 32], 'skill' + i));
    return out;
  }
  shop(s, put) {
    this.cards.menu.forEach((m, i) => { const n = this.r.name(m.id), free = this.x.spare(n), open = this.x.allowed(this.r.name(m.id)), can = open && (free > 0 || this.x.price(this.r.name(m.id), m.cost) <= this.x.cash()), known = this.app.profile?.unlocked?.(m.id) ?? true, X = s.x + i % s.across * s.pitch, Y = s.y + Math.floor(i / s.across) * s.pitch, k = s.k;
      if (!known) return put('t' + i, m.button, this.only(m.button, ['#1', 'lock_mc']), X, Y, k); put('t' + i, m.button, { frame: this.hand?.id === m.id ? 19 : this.lit('tower' + i, can), kids: { lock_mc: { hide: !!open } } }, X, Y, k, [0, 0, 46, 44], 'tower' + i); });
  }
  agents(s, put) {
    const cell = i => [s.x + (i + s.first) % s.across * s.pitch, s.y + Math.floor((i + s.first) / s.across) * s.pitch], own = this.agentList(); for (let i = own.length; i < 9; i++) put('a' + i, this.id('bottomPannel.neutral.#21'), { frame: 1, kids: { coolDown_mc: { frame: 95 }, qty_txt: { text: '' }, reserveQty_txt: { text: '' } } }, ...cell(i), s.k);
    own.forEach((a, i) => { const n = i + s.first; put('a' + i, this.id('bottomPannel.neutral.#21'), { frame: this.lit('agent' + i, a.count > 0 && this.agentOpen(a)), kids: { holder_mc: this.icon(a.pic), coolDown_mc: { frame: 95 }, qty_txt: { text: String(a.count) }, reserveQty_txt: { text: '' } } }, s.x + n % s.across * s.pitch, s.y + Math.floor(n / s.across) * s.pitch, s.k, [0, 0, 40, 40], 'agent' + i); }); }
  agentOpen(a) { return !!this.x.agent_allowed(this.r.name(a.id)); }
  /** The special agents the player has. */
  agentList() { const p = this.app.profile, all = this.cards.agents.filter(a => a.pro); return all.map(a => { const pro = !!p?.hasPro?.(a.id), c = pro ? a.pro : a; return { ...c, id: a.id, pro, count: p?.count?.(a.id) ?? (this.stock ||= {})[a.id] ?? 5 }; }).filter(a => !p || a.count > 0); }
  bloons(s, put) {
    const { game } = this, kind = (this.camo ? 'Camo' : '') + (this.regrow ? 'Regen' : ''), id = this.spawn(); Match.BLOONS.forEach((n, i) => put('b' + i, id, { frame: this.lit('send' + i), kids: { holder_mc: this.icon(game.id(`assets.sandbox.Sandbox_${i > 10 ? '' : kind}${n}`)), shortcutKey_txt: { text: '' } } }, s.x + i % s.across * s.pitch, s.y + Math.floor(i / s.across) * s.pitch, s.k, [0, 0, 40, 40], 'send' + i));
    const k = s.k * 1.05, box = this.id('bottomPannel.sandbox'), y = s.y + Math.ceil(14 / s.across) * s.pitch + 6 * k; ['camo_mc', 'regen_mc'].forEach((n, i) => { const on = i ? this.regrow : this.camo, x = s.x + 8 * k + i * 100 * k; put('b' + n, this.id('bottomPannel.sandbox.' + n), { frame: 1, kids: { on_btn: on ? {} : { hide: true }, off_btn: on ? { hide: true } : {} } }, x, y, k, [-4, -6, 80, 24], n); put('l' + n, box, this.only(box, ['#' + (5 + i)]), x + 26 * k, y, k, null, null, [470 + i * 101, 47]); });
  }
  spawn() { return this.game.id('spawn_btn'); }
  /** Abilities of the same kind share a button: the one that is ready first. */
  kinds() { const l = []; for (const a of this.skills || []) { let o = l.find(o => o.pic === a.pic); if (!o) l.push(o = { ...a, count: 0 }); o.count++; if (o.run >= 0 && (a.run < 0 || a.run > o.run)) Object.assign(o, a); } return l; }
  /** The window on show, over everything. */
  windowScene(out, taps) {
    const w = this.window; if (!w) return; const { dpr } = this, [W, H] = this.place.size, { path, box: all, show, buttons } = this.pane(w), k = Math.min((W - 6) / (all[2] - all[0]), (H - 12) / (all[3] - all[1]), 1.15), off = -600 * (!w.leaving ? (1 - Math.min(1, w.at / 14)) ** 2 : Math.min(1, w.at / 14) ** 2), X = W / 2 - (all[0] + all[2]) / 2 * k, Y = H / 2 - (all[1] + all[3]) / 2 * k + off * k * 1.4;
    for (const [tap, [l, t, r, u]] of Object.entries(buttons)) taps.push({ tap, box: [X + l * k, Y + t * k, X + r * k, Y + u * k] }); const reach = [all[0] - 12, all[1] - 12, all[2] + 24, all[3] + 24]; out.push({ key: 'w' + w.panel, look: this.board.look(this.id('panel_mc.' + path), show, k * dpr, reach), x: Math.round(X * dpr), y: Math.round(Y * dpr) });
  }
  /** What a window shows (InGameMenu.showPanel): its clip, its outline, its state and its buttons, in the clip's units. */
  pane(w) {
    const two = this.duo?.pane(w); if (two) return two;
    const btn = tap => ({ frame: this.lit(tap, true, 9) }), gone = { hide: true }, mode = this.what.mode;
    if (w.panel === 'quit') return { path: 'quitConfirm_mc', box: [119, 145, 594, 371], show: { frame: 1, kids: { msg_txt: { text: w.message }, yes_btn: btn('yes'), no_btn: btn('no') } }, buttons: { yes: [374, 286, 520, 343], no: [184, 286, 330, 343] } };
    if (w.panel === 'gameover') return { path: 'gameOver_mc', box: [127, 83, 605, 441], show: { frame: this.free || mode > 2 ? { 4: 6, 5: 11 }[mode] || 16 : 1, kids: { waveNum_txt: { text: String(w.round) }, back_btn: btn('menu'), tryAgain_btn: btn('again'), leaderboard_btn: gone, continue_btn: gone, advert_mc: gone } }, buttons: { menu: [147, 336, 245, 422], again: [454, 336, 580, 422] } };
    if (w.panel === 'event') return { path: 'event_mc', box: [11, 41, 689, 434], show: { frame: 1, kids: { message_txt: { text: w.text }, holder_mc: this.icon(w.pic), continue_btn: btn('ok') } }, buttons: { ok: [463, 261, 646, 390] } };
    if (w.panel === 'rankup') return { path: 'rank_mc', box: [117, 45, 595, 472], show: { frame: 11, kids: { inner: { frame: 1, kids: { holder_mc: this.icon(w.pic) } }, rank_txt: { text: String(w.newRank ?? w.rank) }, name_txt: { text: w.item || '' }, description_txt: { text: w.description || '' }, continue_btn: btn('ok'), share_btn: gone } }, buttons: { ok: [420, 387, 511, 452] } };
    if (w.panel === 'towerup') return { path: 'towerUp_mc', box: [116, 39, 594, 435], show: { frame: 1, kids: { towerName_txt: { text: w.tower }, upgradeName_txt: { text: w.upgrade }, description_txt: { text: w.description || '' }, holder_mc: this.icon(w.pic), towerHolder_mc: this.icon(w.side), continue_btn: btn('ok') } }, buttons: { ok: [303, 352, 394, 417] } };
    const gift = w.award && !w.taken; return { path: 'win_mc', box: [120, 62, 598, 420], show: { frame: 1, kids: { inner: { frame: gift ? 1 : 20, kids: { back_btn: btn('menu'), continue_btn: btn('on'), another_btn: btn('other'), ok_btn: btn('ok'), share_btn: gone, medal_mc: { frame: 1 + Math.min(2, mode) } } }, award: { text: gift ? w.award : '' }, diff_txt: { text: Match.MODES[mode] } } }, buttons: gift ? { ok: [433, 339, 524, 404] } : { menu: [147, 291, 236, 368], other: [229, 291, 387, 368], on: [379, 291, 573, 368] } };
  }

  /** Outline of a window's button, in the window's units; `path` may lead into a clip within it, whose `frame` counts. */
  outline(path, name, frame = 1) { const [first, ...rest] = path.split('.'); let id = this.id('panel_mc.' + first), m = [1, 0, 0, 1, 0, 0]; for (const n of rest) { const c = this.game.part(id).frames[0].find(c => c.name === n); m = Stage.mul(m, Stage.units(c.m)); id = c.id; } const c = this.game.part(id).frames[frame - 1].find(c => c.name === name); return this.stage.visible(c.id, {}, Stage.mul(m, Stage.units(c.m))); }

  // ---- the size of the screen ----
  /** `free`: edges the phone keeps, in points. */
  size(W, H, dpr, free) {
    this.dpr = dpr; const w = W / dpr, h = H / dpr, turned = this.place && (this.place.size[0] !== w || this.place.size[1] !== h); this.place = PhoneLayout.fit(w, h, free); this.other = h > w ? PhoneLayout.fit(h, w, [0, Math.max(free[0], free[2]) || 0, free[2] && 21, Math.max(free[0], free[2]) || 0]) : PhoneLayout.fit(h, w, [free[1] || free[3], 0, free[2] && 34, 0]); this.stale = this.fit = true; if (turned) this.press = null;
    const k = this.scale(); if (this.art && Math.abs(k / (this.swap || this.art).scale - 1) > 1e-6) this.remake(k);
  }
  /** The field at another size: the old pictures stay, laid larger or smaller, until the new ones are there. */
  remake(k) { if (this.swap) this.scrap(this.swap); this.swap = null; if (Math.abs(k / this.art.scale - 1) < 1e-6) return; const a = this.swap = this.newArt(k); a.map(this.art.mapOf[0], () => { a.mapped = true; }); }
  scrap(a) { this.pen.ends(a.own); this.pen.ends(a.own + 1); a.leave(); for (const l of [a.pics, a.rims]) for (const p of l.values()) { a.drop(p); p.state = 4; } a.mapOf = null; }
  /** Are the new pictures ready for all that is on the field now? */
  swapped() { const a = this.swap; if (!a || !a.mapped) return; let missing = 0; for (let i = 0, o = 0; i < this.count; i++, o += 12) { const id = this.rows[o]; if (!id || id === 0xffffff || a.now5.parts.some(p => p.id === id) || this.field.ground(id)) continue; const p = a.pic(id, this.rows[o + 1]); if (p.state < 2) { missing++; a.want(p, 1); } } if (missing) return; const old = this.art; this.art = a; this.field.art = a; this.swap = null; this.field.stale = true; this.pen.version++; this.prepare(); this.warm(); this.scrap(old); }
  lost() { this.pen.build(); this.art?.lost(); if (this.swap) { this.swap.lost(); } this.board.lost(); this.dim = this.markSheets = null; this.wood = null; this.woods = null; this.stale = true; if (this.field) this.field.stale = true; }

  // ---- a picture ----
  draw(now) {
    const dt = Math.min(.1, (now - (this.last || now)) / 1000), { pen, brush, board } = this; this.last = now; this.now = now / 1000; brush.take(this.opening ? 12 : 2); if (!this.on || !this.mapped) return this.waits(); this.acc += dt * 30; let n = 0; const { duo } = this; if (duo && !this.opening) { duo.advance(now); if (!this.on || this.duo !== duo) return; duo.settled(); }
    while (this.acc >= 1) { this.acc--; if (n++ > 3) { this.acc = 0; break; } if (this.window) { this.window.at++; if (this.window.leaving && this.window.at > 14) { const t = this.window.then; this.nextWindow(); t?.(); if (!this.on) return; } this.stale = true; } if (duo) duo.tick(); else if (!this.held()) this.step(); } if (duo) duo.early(); else if (!this.held() && this.on) this.early();
    this.swapped(); this.lift(); if (this.saved && this.now - this.saved > 1.6) { this.saved = 0; this.stale = true; }
    if (this.stale || this.board.version !== this.seen) { this.stale = false; this.taps = []; const out = this.scene(this.place, this.taps); duo?.taps(this.taps); this.bubble(out); this.tooltip(out); if (this.window) { this.taps = []; this.above = []; this.windowScene(this.above, this.taps); } else this.above = null; board.want(out, this.fit); this.fit = false; this.top ||= new Board(this.game, pen, brush); this.top.looks = board.looks; if (this.above) this.top.want(this.above, true); this.seen = this.board.version; }
    if (this.opening && !this.ready()) return; if (this.opening) { const o = this.opening; this.opening = null; this.acc = 0; o(); }
    const [fx, fy, fk] = this.place.field, d = this.dpr, k = fk * d, L = Math.round(fx * d), T = Math.round(fy * d); this.art.now = this.now; pen.begin(L, T, k, this.held() && !this.window ? 1 : duo ? duo.pass : Math.max(0, Math.min(1, this.acc))); this.ground(); pen.place({ x: 0, y: 0, k: 1 }); pen.clip(0, 0, 700, 520); const [count, ring] = this.extra(); this.field.chosen = this.info ? this.rim() : 0; this.field.draw(this.rows, 0, count, this.fresh || this.moved, ring); this.fresh = this.moved = false; this.rise(); duo?.draw(); pen.clip(); board.draw(this.now); duo?.above(); this.drawChoices();
    if (this.window) { const a = .5 * (this.window.leaving ? 1 - Math.min(1, this.window.at / 14) : Math.min(1, this.window.at / 14)); this.dim ||= pen.sheet({ width: 1, height: 1, data: new Uint8Array([0, 0, 0, 255]) }); pen.place(null); pen.lay(this.dim, 0, 0, pen.canvas.width, pen.canvas.height, a); this.top.draw(this.now); } pen.flush(); this.pictures = (this.pictures || 0) + 1;
    if (now - (this.tidied || 0) > 5000) { this.tidied = now; board.tidy(); this.art.hold(this.needs()); this.art.tidy(Match.ROOM, 20); this.ahead(); } this.art.few();
  }
  waits() { }
  /** Can the first picture be shown as a whole? */
  ready() { return this.mapped && this.board.ready && this.woods?.has(this.place.size.join()) || !this.wants(); }
  wants() { this.ground(true); return true; }
  held() { return !!this.window && !this.duo; }
  /** The other way of holding the phone is drawn while there is time, so that turning it costs nothing. */
  ahead() { if (this.board.next || this.window) return; for (const o of this.scene(this.other)) o.look.used = this.now; this.plank(this.other); }
  /** The original's planks behind everything around the field. */
  ground(ask) { const s = this.plank(this.place); if (ask) return; const { pen } = this; if (s?.sheet) { pen.place(null); for (const q of s.sheet) pen.lay(q.sheet, q.x, q.y, q.sheet.w, q.sheet.h); } }
  plank(place) {
    const all = this.woods ||= new Map(), key = place.size.join(); let s = all.get(key); if (s) return s.sheet ? s : null; s = { sheet: null }; const W = Math.round(place.size[0] * this.dpr), H = Math.round(place.size[1] * this.dpr), k = 1.3 * this.dpr, id = this.id('bottomPannel.#1.#1'), base = []; if (this.asking === key) return null; this.asking = key;
    for (let j = 0, y = -1; y * 24.7 * k < H; y++, j++) for (let x = -1; x * 100 * k < W; x++) base.push({ id, m: [k, 0, 0, k, (x * 100 + (j & 1) * 50) * k, y * 24.7 * k] }); this.brush.ask({ base, w: W, h: H, one: k }, 0, r => { this.asking = null; s.sheet = this.around(r.bitmap, place); all.set(key, s); if (all.size > 3) { const [o, q] = all.entries().next().value; for (const p of q.sheet || []) this.pen.away(p.sheet); all.delete(o); } this.stale = true; }); return null;
  }
  /** Only what the field leaves free of it: strips above, left, right and below. */
  around({ width: W, height: H, data }, place) {
    const [fx, fy, fk] = place.field, d = this.dpr, l = Math.max(0, Math.ceil(fx * d) + 3), t = Math.max(0, Math.ceil(fy * d) + 3), r = Math.min(W, Math.floor((fx + 700 * fk) * d) - 3), b = Math.min(H, Math.floor((fy + 520 * fk) * d) - 3), from = new Uint32Array(data.buffer, data.byteOffset, W * H);
    return [[0, 0, W, t], [0, t, l, b - t], [r, t, W - r, b - t], [0, b, W, H - b]].filter(q => q[2] > 0 && q[3] > 0).map(([x, y, w, h]) => { const o = new Uint32Array(w * h); for (let j = 0; j < h; j++) o.set(from.subarray((y + j) * W + x, (y + j) * W + x + w), j * w); return { x, y, sheet: this.pen.sheet({ width: w, height: h, data: new Uint8Array(o.buffer) }) }; });
  }
  /** Number that the pictures of the chosen tower carry. */
  rim() { const { rows, info: t } = this; for (let i = this.count - 1; i >= 0; i--) { const o = i * 12; if (rows[o] === this.displayOf(t) && Math.abs(rows[o + 2] - t.x) < .01 && Math.abs(rows[o + 3] - t.y) < .01) return rows[o + 11]; } return 0; }
  displayOf(t) { return this.byDef.get(t.def)?.display; }
  /** What lies on the field besides the rules' own list: the tower in hand and a mortar's aim. Gives the number of rows and the range circle. */
  extra() {
    let n = this.count; const f = this.rows, add = (pic, frame, x, y, a, how = 0) => { f.set([pic, frame, x, y, x, y, a, how, 0, 1, 1, 0], n++ * 12); }, { hand: h, info: t } = this;
    for (const g of this.duo?.ghosts || []) for (const id of Match.HANDS[g.def.id]?.map(n => this.game.id(n)) || [g.def.display]) add(id, 0, g.x, g.y, g.turn);
    if (h && h.seen) { const [x, y] = h.at; for (const id of Match.HANDS[h.def.id]?.map(n => this.game.id(n)) || [h.def.display]) add(id, 0, x, y, h.turn); const bad = !h.ok; return [n, { x, y, r: h.def.range >= 1000 ? 50 : h.def.range, bad, low: this.low, high: this.high }]; }
    if (t) { if (t.own && (t.system === 2 || t.system < 0 && t.system0 === 2)) { const c = Number.isNaN(t.crossX) ? [t.x, t.y] : [t.crossX, t.crossY], fr = t.root === 'DartlingGun' ? 2 : 0; add(this.reticle, fr, ...c, 0); if (this.aiming && this.aim) add(this.reticle, fr, ...this.aim, 0); } return [n, { x: t.x, y: t.y, r: t.range, bad: false, low: this.low, high: this.high }]; } return [n, null];
  }

  /** assets.ui.PopCash: collected money rises from its place, 60 units in 30 pictures, over everything on the field. */
  rise() {
    if (!this.rising.length) return; const id = this.game.id('assets.ui.PopCash'), [fx, fy, fk] = this.place.field, d = this.dpr, k = fk * d, b = this.tags ||= new Board(this.game, this.pen, this.brush); b.looks = this.board.looks; const part = this.duo ? this.duo.pass : this.held() ? 1 : Math.min(1, this.acc);
    b.want(this.rising.map(q => ({ key: q.key, look: b.look(id, { kids: { label: { text: q.text } } }, k), x: fx * d + q.x * k, y: fy * d + (q.y - 2.07 * Math.max(0, q.at - 2 + part)) * k })), true); b.old.clear(); b.draw(this.now);
  }
  /** The text of a round, fading and rising as mc.tips_mc. */
  bubble(out) {
    const q = this.said; if (!q) return; const inner = this.id('tips_mc.inner_mc'), field = Board.find(this.game, inner, 'tip_txt'), F = this.stage.field(field), l = this.stage.lay(F, q.text), h = l.h / 20 + 4 + 24, a = q.at < 12 ? (q.at - 1) / 11 : q.at < 331 ? 1 : Math.max(0, 1 - (q.at - 330) / 11), [fx, fy, fk] = this.place.field, k = Math.min(Math.max(fk, .9), this.place.size[0] / 476), d = this.dpr;
    const X = fx + 350 * fk - 230 * k, Y = fy + 500 * fk - h * k + 40 * (1 - a) * fk; out.unshift({ key: 'said', look: this.board.look(inner, { frame: 1, kids: { bg_mc: { sy: h / 68 }, tip_txt: { text: q.text } } }, k * d, [-6, -6, 470, h + 8], { id: field, width: (F.box[1] - F.box[0]) / 20 }), x: Math.round(X * d), y: Math.round(Y * d), alpha: a });
  }

  // ---- tooltips ----
  /** Text of the original's tooltip for what is under the finger, or null. */
  words(tap) {
    const { cards: c, info: t } = this, n = +/\d*$/.exec(tap)[0], head = (a, b, col = 'EDE2D5') => `<font color="#${col}" face="Oetztype">${a}</font>\n${b}`; if (/^tower/.test(tap)) { const m = c.menu[n], free = this.x.spare(this.r.name(m.id)); return head(`${m.label}\n$${this.x.price(this.r.name(m.id), m.cost)}${free ? ` ( ${free} Free )` : ''}`, m.about, 'E0CDB6'); }
    if (/^agent/.test(tap)) { const a = this.agentList()[n]; return head(a.label, a.about); } if (/^skill/.test(tap)) { const o = this.kinds()[n], a = o && Object.values(c.forms).flatMap(f => f.abilities).concat(c.agents.flatMap(a => [a, a.pro]).flatMap(a => a?.tower?.abilities || [])).find(a => a.pic === o.pic); return a ? head(a.label, a.about) : null; }
    if (t && /^(upgrade|had)/.test(tap)) { const p = n - 1, level = p ? t.b : t.a, other = p ? t.a : t.b, u = c.ups[t.root]?.[p]; if (!u) return null; if (tap[0] === 'h') return level ? head(u[level - 1].label, u[level - 1].about) : null; if (level >= 4) return 'All upgrades for this path have been purchased.'; if (level === 2 && other >= 3) return 'No further upgrades can be bought for this path due to level 3 or 4 upgrades bought for the other path.'; return head(`${u[level].label}\n$${p ? t.price2 : t.price1}`, u[level].about); }
    if (tap === 'sell' && t && !t.sells) return `Can not sell the ${t.label} until all towers on top of it are removed or sold`; return { play: this.x.between_rounds() ? null : 'Fast Forward' }[tap] || null;
  }
  tooltip(out) {
    const p = this.press, text = p && p.tap && p.inside && !this.window ? this.words(p.tap) : null; if (!text) return; const id = this.game.id('assets.ui.Tooltip'), label = Board.find(this.game, id, 'label'), html = `<b>${text}</b>`, F = Object.assign(this.stage.field(label), { rich: true }), l = this.stage.lay(F, html), w = Math.max(...l.lines.map(q => q.w)) / 20 + 17, h = l.h / 20 + 17, [fx, fy, fk] = this.place.field, k = Math.min(1.25, this.place.size[0] / 352), R = fx + 700 * fk - 5, D = fy + 520 * fk - 5;
    const X = Math.max(fx + 5, Math.min(R - w * k, p.x - w * k)), Y = Math.max(fy + 5, Math.min(D - h * k, p.y - h * k)); out.push({ key: 'tip', look: this.board.look(id, { frame: 1, kids: { bg: { sx: w / 104, sy: h / 38 }, label: { text: html } } }, k * this.dpr, [-4, -4, w + 6, h + 6], { id: label, html: true, width: (F.box[1] - F.box[0]) / 20 }), x: Math.round(X * this.dpr), y: Math.round(Y * this.dpr) });
  }

  // ---- what is done ----
  /** Takes a tower (or an agent) into the hand. */
  take(def, cost, agent = null) { this.finish(); this.unchoose(); this.hand = { id: def.id, def, cost, agent, turn: this.duo ? this.duo.turn(def.id) : this.x.pick(this.r.name(def.id)), at: null, seen: false, ok: false }; this.warm(def.id); this.stale = true; }
  drop() { this.hand = null; this.moved = this.stale = true; }
  affords(h) { if (h.agent) return true; return this.x.spare(this.r.name(h.id)) > 0 || this.x.price(this.r.name(h.id), h.cost) <= this.x.cash(); }
  put() {
    this.finish();
    const h = this.hand; if (!h?.seen || !h.ok) return false; if (this.duo) return this.duo.put(h); const [x, y] = h.at; if (h.agent) { if (!this.x.act_use(this.r.name(h.agent.id), x, y, +h.agent.pro)) return false; this.spend(h.agent); this.drop(); this.step(true); const n = this.towersCount() - 1; if (n >= 0) this.choose(this.x.unsold(n)); return true; }
    const t = this.x.place(this.r.name(h.id), h.cost, x, y, h.turn); if (t < 0) return false; const small = h.id === 'RoadSpikes' || h.id === 'ExplodingPineapple'; if (small && this.x.allowed(this.r.name(h.id)) && this.affords(h)) { h.turn = this.x.pick(this.r.name(h.id)); this.moved = true; } else this.drop(); this.step(true); if (!small) this.choose(t); if (h.id === 'BananaFarm' && !(this.known ||= new Set()).has(10)) this.explain(10); return true;
  }
  towersCount() { let i = 0; while (this.x.unsold(i) >= 0) i++; return i; }
  spend(a) { const p = this.app.profile; if (p?.consume) { const text = p.consume(a.id); if (text) this.open({ panel: 'event', text, pic: a.pic }); } else this.stock[a.id] = a.count - 1; }
  choose(t) { this.chosen = t; this.look(); if (this.info) { this.aiming = this.info.own && (this.info.system === 2 || this.info.system < 0 && this.info.system0 === 2); this.aim = null; this.sound('assets.sounds.Select'); this.warm(this.info.place, 1); } this.moved = true; }
  unchoose() { this.chosen = -1; this.info = null; this.aiming = false; this.moved = this.stale = true; }
  /** The nearest tower within 50 units; spikes, pineapples and platforms with something on them are passed by. */
  towerAt(x, y) { let best = -1, near = 50; for (const t of this.towers()) { if (!t || t.root === 'RoadSpikes' || t.root === 'ExplodingPineapple') continue; const d = Math.hypot(t.x - x, t.y - y) + (this.duo ? this.duo.nearer(t) : 0); if (d < near) { near = d; best = t.t; } } return best; }
  /** A button. */
  act(tap) {
    this.finish(); const { x, info: t } = this, n = +/\d*$/.exec(tap)[0], i = t ? t.place : -1; this.stale = true; if (this.window) return this.answer(tap); if (this.duo?.act(tap)) return; let good = true;
    if (/^agent/.test(tap)) { const a = this.agentList()[n]; if (a.count < 1 || !this.agentOpen(a)) good = false; else if (a.tower) this.take(a.tower, 0, a); else if (x.act_use(this.r.name(a.id), 0, 0, +a.pro)) { this.spend(a); } }
    else if (/^skill/.test(tap)) { const o = this.kinds()[n]; good = !!o && o.run < 0 && !!x.act_ability(o.place, o.n); } else if (/^send/.test(tap)) x.send(n, +this.regrow, +this.camo);
    else if (/^upgrade/.test(tap)) { good = !!t && this.open1?.[tap] && x.upgrade(t.t, n - 1) === 0; if (good) { this.sound('assets.sounds.Upgrade'); this.warm(this.info.place); this.step(true); this.look(); if (this.info) this.warm(this.info.place, 1); } return; }
    else switch (tap) {
      case 'play': if (x.between_rounds() && this.what.mode !== 3) { this.start(); break; } this.fast = !this.fast; x.speed(this.fast ? 3 : 1); break;
      case 'cancel': case 'put_no': this.drop(); break; case 'put_yes': if (this.put()) return; good = false; break; case 'home': this.open({ panel: 'quit', message: 'Are you sure you want to quit?\nIf you quit, the bloons win!' }); break; case 'sell': good = !!t?.sells; if (good) { x.sell(t.t); this.unchoose(); this.step(true); } break;
      case 'first': case 'last': case 'close': case 'strong': case 'submerge': { const p = Match.AIMS.indexOf(tap); good = t.priority !== p; if (good) { x.act_target(i, p); this.look(); } break; } case 'circle_btn': case 'vert_btn': case 'horiz_btn': x.act_path(i, Match.FLIGHT.indexOf(tap)); this.look(); break;
      case 'bank': x.act_collect(i); this.look(); break; case 'targetMouse': case 'targetFixed': x.act_fixed(i, tap === 'targetFixed' ? 2 : 1); this.look(); this.aiming = tap === 'targetFixed'; break; case 'camo_mc': this.camo = !this.camo; break; case 'regen_mc': this.regrow = !this.regrow; break;
      case 'save': if (!this.canSave()) good = false; else { this.kept(); this.app.profile?.keep?.(this.before); this.saved = this.now; } break; case 'sound': this.app.sound?.toggle?.(); break; case 'music': this.app.sound?.toggleMusic?.(); break; case 'tips': if (this.app.profile) this.app.profile.tips = !this.tipsOn(); break;
    }
    this.sound(good ? 'assets.sounds.Select' : 'assets.sounds.NonSelect');
  }
  /** A button of a window. */
  answer(tap) {
    this.sound('assets.sounds.Select'); if (this.duo?.answer(tap)) return; const home = where => { this.leave(); this.app.menus ? this.app.menus.home(where) : this.app.play({ ...this.what }); };
    if (tap === 'on') this.explain(11); if (tap === 'no' || tap === 'on') this.close(); else if (tap === 'yes' || tap === 'menu') this.close(() => home()); else if (tap === 'other') this.close(() => home('tracks')); else if (tap === 'ok') { if (/win$/.test(this.window.panel)) { this.window.taken = true; this.stale = true; } else this.close(); } else if (tap === 'again') this.again();
  }
}
/** Bytes of pictures at which the longest unseen ones are given back. */
Match.ROOM = 1.2e8;
Match.ROUNDS = [50, 65, 85, 1e9, 1e9, 1e9]; Match.MODES = ['Easy', 'Medium', 'Hard', 'Sandbox', 'Deflation', 'Apopalypse']; Match.AIMS = ['first', 'last', 'strong', 'close', 'submerge']; Match.FLIGHT = ['circle_btn', 'vert_btn', 'horiz_btn'];
Match.BLOONS = ['Red', 'Blue', 'Green', 'Yellow', 'Pink', 'Black', 'Ice', 'Lead', 'Zebra', 'Rainbow', 'Ceramic', 'MOAB', 'BFB', 'OMFG'];
/** Steady frames of an upgrade's right half. */
Match.NEXT = { buy: 10, poor: 20, xp: 30, rank: 40, path: 50, max: 60, period: 70 };
/** Towers that look different in the hand: clips from below to above. */
Match.HANDS = { MonkeyAce: ['assets.towerPlace.AceUnder', 'assets.towerPlace.Ace'], Meerkat: ['assets.towers.Meerkat', 'assets.towers.MeerkatHead'], MeerkatPro: ['assets.towers.Meerkat', 'assets.towers.MeerkatHeadPro'] };
