// A match of two (coop.Coopinator, InGameMenu's part of it). Nothing here changes the rules at once: what a finger wants goes to CoopSync as a command and comes back on both phones for the same picture. Match asks `this.duo` where the two ways differ; alone it is null.
'use strict';
class Duo {
  /** `setup`: of CoopSync.onsetup. `room`: the CoopRoom whose connection goes on here. */
  constructor(match, setup, room) {
    this.m = match; this.x = match.x; this.r = match.r; this.words = match.cards.duo; this.host = room.host; this.me = room.host ? 0 : 1; this.link = room.link; this.sync = room.sync; this.renewed(setup); this.dead = null; this.ghosts = []; this.marks = new Map(); this.far = 1; this.wide = false; this.flash = 0; this.asked = 0; this.gifts = []; this.going = new Promise(r => this.gone = r); const s = this.sync;
    s.onsetup = o => { this.renewed(o); this.setup(); s.ready(); }; s.ongo = () => { if (!this.carried) this.anew(); this.gone(); }; s.onquiet = q => { this.quiet = q; match.said = null; if (q) match.say(this.words.lags); }; s.onagain = () => { this.theirs = 'Yes!'; match.stale = true; };
    s.onsave = save => { if (this.host) match.app.profile.keepDuo({ game: this.game, save, round: match.x.wave() + 1 }); }; s.onend = i => this.ended(i);
  }
  /** What CoopSync tells the match to do; the match of today is asked, not the one of the time it was made. */
  static run(m) { return { picture: l => m.duo ? m.duo.picture(l) : false, sum: () => m.x.coop_sum() >>> 0, save: () => m.r.save(), load: n => !!m.duo?.load(n) }; }
  renewed(o) { this.game = o.game; this.players = o.players; this.carried = !!o.carried; this.mine = this.theirs = null; this.took = [0, 0]; }

  // ---- the match begins ----
  /** The rules get both players' settings and the track. */
  setup() {
    const { x, r, m, game: g } = this; if (x.coop_on()) x.leave(); const n = m.cards.tracks.findIndex(t => t.id === g.track); if (n < 0) throw Error('no track ' + g.track); this.players.forEach((p, i) => { x.coop_player(i); for (const e of m.cards.extras || []) x.premium(r.name(e.id), +p.extras.includes(e.id)); const s = m.cards.specialties?.findIndex(s => s.tower === p.specialty?.id) ?? -1; x.specialty(s, s < 0 ? 0 : p.specialty.tier); });
    x.coop_start(n, g.mode, +g.reverse, g.seed, 0); this.eyes(); return { track: g.track, mode: g.mode, reverse: !!g.reverse, fast: false, duo: true };
  }
  eyes() { this.x.coop_player(this.me); this.x.coop_view(this.me); }
  /** The field stands: the other may know, and both begin together. */
  begin() { this.sync.ready(); return this.going; }
  load(save) { const ok = this.r.load(save); if (ok) this.anew(); return ok; }
  /** Everything on show is read again from the rules. */
  anew() { const { m } = this; m.begun = m.parts = 0; const w = m.window, queue = m.queue; this.eyes(); this.ghosts = []; this.marks.clear(); this.mine = this.theirs = null; m.settle(); m.queue = null; if (w && !['gameover', 'coopwin', 'coopwelcome'].includes(w.panel)) { m.window = w; m.queue = queue; } }

  // ---- pictures ----
  /** Runs what is due. The original's clock goes on for what is only shown. */
  advance(now) { if (!this.dead) this.sync.advance(now); }
  get pass() { return Math.max(0, Math.min(1, this.dead ? 1 : this.sync.pass)); }
  picture(list) { const { m } = this; if (m.over) return false; this.ended1 = false; for (const c of list) { this.x.coop_player(c.p); this.at = c; this[c.k]?.(c, c.p === this.me); } this.eyes(); m.step(); return this.ended1; }
  /** Match.early for two: only once it is settled that no command belongs to the coming picture. */
  early() {
    const { m, sync: s } = this, n = s.picture + 1; if (this.dead || m.over || !m.on || s.state !== 'play' || s.mine < n || s.theirs < n) return; const l = s.todo.get(n); if (l && (l[0].length || l[1].length)) return;
    const all = this.x.get_speed(); if (m.begun === 2 || !all) return; const want = Math.round(s.pass * 4 / 3 * all); while (m.begun !== 2 && m.parts < want) { m.parts++; m.begun = this.x.frame_part() ? 2 : 1; }
  }
  /** 30 times a second, also while the match stands. */
  tick() {
    const { m } = this, to = this.wide ? 0 : 1; if (this.quiet && m.said?.at < 12) { m.said.at++; m.stale = true; } if (this.far !== to) this.far = to ? Math.min(1, this.far + 14 / 110) : Math.max(0, this.far - 14 / 110); if (this.flash && ++this.flash > 300) this.flash = 0; if (this.asked && ++this.asked > 90) this.asked = 0; if (this.gifts.length) this.gifts = this.gifts.filter(g => ++g.at < 36);
    this.ghosts = this.ghosts.filter(g => { if (++g.at < 90) return true; m.moved = true; return false; }); for (const [k, n] of this.marks) if (n > 90) this.marks.delete(k); else this.marks.set(k, n + 1);
  }
  news(n) {
    const { m, x } = this; if (n === 1) m.fast = x.get_speed() > 1; if (n === 2) { this.ended1 = true; m.prepare(); m.fast = false; for (const w of m.app.profile.roundOver({ wave: x.wave() - 1, rbe: x.rbe_over(), towers: m.towers().filter(t => t.own).map(t => ({ id: t.root, spent: t.spent })), ...m.what }) || []) m.open(w); m.kept(); }
    if (n === 3) m.free = true; if (n === 4 && !m.over) { m.over = true; m.drop(); m.sound('assets.sound.GameOver'); m.window = null; m.queue = null; m.open({ panel: 'gameover', round: x.wave() + 1 }); } m.stale = true;
  }

  // ---- commands: what they do on both phones (`own`: it was this player's) ----
  send(c) { const ok = !this.dead && !this.quiet && this.sync.command(c); if (!ok) this.no(); return ok; }
  no() { this.m.sound('assets.sounds.NonSelect'); }
  start(c, own) { const { m, x } = this; if (!x.between_rounds()) return; m.kept(); if (!x.start_round()) return; m.power = String(x.rbe()); if (own) m.hush(); else m.say(this.words.began); }
  speed(c) { this.x.speed(c.n); this.m.fast = c.n > 1; }
  place(c, own) {
    const { m, x, r } = this, def = m.cards.menu.find(d => d.id === c.name); if (own) this.ghosts.shift(); if (!def) return; const turn = x.pick(r.name(c.name)), t = x.place(r.name(c.name), def.cost, c.x, c.y, turn); m.moved = true; if (!own) { const i = t < 0 ? -1 : r.find(t); if (i >= 0) m.warm(i, 1); return; } if (t < 0) return this.refused(def, c);
    if (!Duo.SMALL.includes(def.id) && !m.hand && m.chosen < 0) this.pick = t;
  }
  use(c, own) {
    const { m, x, r } = this, a = m.cards.agents.find(a => a.id === c.name), b = a && (c.pro ? a.pro : a); if (own) { this.marks.delete('use' + c.name); if (b?.tower) this.ghosts.shift(); } if (!b) return; const n = m.towersCount(), ok = x.act_use(r.name(a.id), c.x, c.y, +!!c.pro); m.moved = true; if (!own) return; if (!ok) return b.tower ? this.refused(b.tower, c) : this.no(); m.spend(m.agentList().find(o => o.id === a.id) || { ...a, count: 1 }); if (b.tower && m.towersCount() > n && !m.hand && m.chosen < 0) this.pick = x.unsold(n);
  }
  /** It cost nothing. Why: the ally was there first, or the money was gone. */
  refused(def, c) { const { m, x, r } = this; this.no(); if (x.can_place(r.name(def.id), c.x, c.y)) return; const [t] = m.towers().map(t => [t, (t.x - c.x) ** 2 + (t.y - c.y) ** 2]).sort((a, b) => a[1] - b[1])[0] || []; if (t && !t.own) m.say(this.words.taken); }
  upgrade(c, own) {
    const { m, x, r } = this, bad = x.coop_upgrade(c.t, c.path - 1, c.level); if (own) this.marks.delete(`up${c.t} ${c.path}`); if (own && bad) return this.no(); if (bad) return; const i = r.find(c.t); if (i >= 0) m.warm(i, 1); if (own) m.sound('assets.sounds.Upgrade');
  }
  sell(c) { this.x.sell(c.t); if (this.m.chosen === c.t) this.m.unchoose(); }
  on(c, f) { const i = this.r.find(c.t); if (i >= 0) f(i); }
  target(c) { this.on(c, i => this.x.act_target(i, c.n)); } aim(c) { this.on(c, i => this.x.act_aim(i, c.x, c.y)); } fixed(c) { this.on(c, i => this.x.act_fixed(i, c.n)); } path(c) { this.on(c, i => this.x.act_path(i, c.n)); } collect(c) { this.on(c, i => this.x.act_collect(i)); }
  ability(c) { this.on(c, i => this.x.act_ability(i, c.n)); } mouse(c) { this.x.act_mouse(c.x, c.y); }
  give(c, own) { if (!this.x.coop_give(c.p, c.n)) return own ? this.no() : undefined; if (own) return; this.m.say(this.words.gave + c.n + '.'); this.m.sound('assets.sounds.ReceivedCash'); this.gifts.push({ n: c.n, at: 0 }); }
  ask(c, own) { if (own) return; this.m.say(this.words.asked); if (this.gift() >= 1) { this.flash = 1; this.m.sound('assets.sounds.RequestCash'); } }
  /** In the windows after a win: 1 goes on. */
  choice(c, own) { this.took[c.p] = c.n; if (own) this.mine = 'Yes!'; else this.theirs = 'Yes!'; const { m } = this; if (this.took[0] === 1 && this.took[1] === 1) { this.took = [0, 0]; if (m.window?.panel === 'coopwin') m.close(); } m.stale = true; }

  // ---- fingers ----
  /** Called once for every picture's step: the tower that has just come is the chosen one, as in the original. */
  settled() { const t = this.pick; this.pick = undefined; if (t >= 0 && !this.m.hand && this.m.chosen < 0 && !this.m.press) this.m.choose(t); }
  /** A button of the match. True if this was one of those that change the rules. */
  act(tap) {
    const { m, x } = this, t = m.info, n = +/\d*$/.exec(tap)[0], own = !!t?.own, say = ok => m.sound(ok ? 'assets.sounds.Select' : 'assets.sounds.NonSelect'), out = (ok, c) => { if (ok) ok = !this.dead && !this.quiet && this.sync.command(c); say(ok); return true; };
    if (tap === 'ally_tab') { this.wide = !this.wide; say(true); return true; } if (tap === 'ally_body') return true; if (tap === 'ally_give') return out(this.gift() >= 1, { k: 'give', n: this.gift() }); if (tap === 'ally_ask') { const ok = !this.asked; if (ok) this.asked = 1; return out(ok, { k: 'ask' }); }
    if (/^agent/.test(tap)) { const a = m.agentList()[n]; if (a.tower) return false; const ok = a.count > 0 && m.agentOpen(a) && !this.marks.has('use' + a.id); if (ok) this.marks.set('use' + a.id, 1); return out(ok, { k: 'use', name: a.id, x: 0, y: 0, pro: !!a.pro }); }
    if (/^skill/.test(tap)) { const o = m.kinds()[n]; return out(!!o && o.run < 0, { k: 'ability', t: o && x.unsold(o.place), n: o?.n }); }
    if (/^upgrade/.test(tap)) { const key = `up${t?.t} ${n}`; if (this.marks.has(key)) return true; const ok = !!t && !!m.open1?.[tap]; if (!ok) return true; if (this.send({ k: 'upgrade', t: t.t, path: n, level: (n === 1 ? t.a : t.b) + 1 })) this.marks.set(key, 1); return true; }
    switch (tap) {
      case 'play': return x.between_rounds() ? out(true, { k: 'start' }) : out(true, { k: 'speed', n: m.fast ? 1 : 3 }); case 'home': m.open({ panel: 'quit', message: this.words.quit }); say(true); return true; case 'save': return out(false);
      case 'sell': return out(own && !!t.sells, { k: 'sell', t: t?.t }); case 'first': case 'last': case 'close': case 'strong': case 'submerge': { const p = Match.AIMS.indexOf(tap); return out(own && t.priority !== p, { k: 'target', t: t?.t, n: p }); }
      case 'circle_btn': case 'vert_btn': case 'horiz_btn': return out(own, { k: 'path', t: t?.t, n: Match.FLIGHT.indexOf(tap) }); case 'bank': return out(own, { k: 'collect', t: t?.t }); case 'targetMouse': case 'targetFixed': if (own) m.aiming = tap === 'targetFixed'; return out(own, { k: 'fixed', t: t?.t, n: tap === 'targetFixed' ? 2 : 1 });
    }
    return false;
  }
  /** The tower in hand is let go at its place; until the rules have it, its picture stands there. */
  put(h) {
    const { m } = this, [X, Y] = h.at, c = h.agent ? { k: 'use', name: h.agent.id, x: X, y: Y, pro: !!h.agent.pro } : { k: 'place', name: h.id, x: X, y: Y }; if (!this.send(c)) return false; this.ghosts.push({ def: h.def, x: X, y: Y, turn: h.turn, at: 0 }); if (h.agent) this.marks.set('use' + h.agent.id, 1);
    if (Duo.SMALL.includes(h.id) && !h.agent && m.affords(h)) { h.turn = this.turn(h.id); } else m.drop(); m.moved = m.stale = true; return true;
  }
  /** How a tower in hand is turned: by chance only on this phone, never with the match's own numbers. */
  turn(id) { return ['RoadSpikes', 'BloonberryBush'].includes(id) ? Math.random() * 2 * Math.PI : this.x.pick(this.r.name(id)); }
  /** Only dartling guns follow the finger. */
  point(u, v) { if (!this.dead && this.m.towers().some(t => t.own && t.root === 'DartlingGun')) this.sync.command({ k: 'mouse', x: u, y: v }); }
  aimed(t, x, y) { return t.own && this.send({ k: 'aim', t: t.t, x, y }); }
  /** One's own tower wins where both are near. */
  nearer(t) { return t.own ? 0 : 10; }

  // ---- the ally's cash (InGameMenu.alliedCashPanel) ----
  /** What is given at once: all of it, 500 or 5000. */
  gift() { const c = this.x.coop_cash(this.me); return c >= 5000 ? 5000 : c >= 500 ? 500 : Math.max(0, Math.trunc(c)); }
  /** Place of the panel: at the right edge of the field, not smaller than a finger can read. */
  spot() { const [x, y, k] = this.m.place.field, z = Math.max(k, .95); return [x + 700 * k - (17 + 110 * (1 - this.far)) * z, y, z]; }
  taps(l) {
    if (this.dead) return; const { m } = this, s = m.stage, id = m.id('alliedCashPanel'), [X, Y, k] = this.spot(), at = (tap, name) => { const c = m.game.part(id).frames[0].find(c => c.name === name), b = s.visible(c.id, {}, Stage.units(c.m)); l.push({ tap, box: [X + b[0] * k, Y + b[1] * k, X + b[2] * k, Y + b[3] * k] }); }; at('ally_tab', 'tab_btn'); if (this.far === 0) { at('ally_give', 'give_btn'); at('ally_ask', 'request_btn'); }
  }
  /** The open panel keeps touches from the field behind it. */
  covers(x, y) { const [X, Y, k] = this.spot(); return !this.dead && this.far < 1 && x >= X && y >= Y && y <= Y + 82 * k; }
  /** Over the field and cut off with it: the panel. */
  draw() {
    const { m } = this, [X, Y, k] = this.spot(), d = m.dpr, f = this.flash ? 1 + this.flash % 25 : 300, n = this.gift(), b = this.board ||= new Board(m.game, m.pen, m.brush); b.looks = m.board.looks; const can = n >= 1 && !this.dead, state = { frame: 1, kids: { tab_btn: { frame: m.lit('ally_tab', true, 10, 20), kids: { flashAnim: { frame: f } } }, allycash_txt: { text: String(Math.trunc(this.x.coop_cash(1 - this.me))) }, give_btn: { frame: m.lit('ally_give', can, 10, 20), kids: { value_txt: { text: '$' + n }, flashAnim: { frame: f } } }, request_btn: { frame: m.lit('ally_ask', !this.asked && !this.dead, 10, 20) } } };
    if (this.far === 1) { delete state.kids.allycash_txt; delete state.kids.give_btn; state.kids.request_btn = { frame: 1 }; } b.want([{ key: 'ally', look: b.look(m.id('alliedCashPanel'), state, k * d), x: Math.round(X * d), y: Math.round(Y * d) }]); b.draw(m.now);
  }
  /** Over everything: money that comes from the ally (assets.ui.AlliedCashAnim). */
  above() {
    if (!this.gifts.length) return; const { m } = this, id = m.game.id('assets.ui.AlliedCashAnim'), frames = m.game.part(id).frames, inner = frames[0][0].id, [fx, fy, fk] = m.place.field, d = m.dpr, k = fk * d; m.pen.place(null); for (const g of this.gifts) { const l = m.board.look(inner, { kids: { cash_txt: { text: '$' + g.n } } }, k * 8), [a, , , , e, f] = frames[Math.min(35, g.at)][0].m; if (!l.done) { g.at = 0; continue; } if (l.n) m.pen.put(l.n, Math.min((fx + 655 * fk) * d + e / 20 * k, m.pen.canvas.width - 4 * d - (l.box[0] + l.box[2]) * a / 8), (fy + 10 * fk) * d + f / 20 * k, a / 8, 0, 0, a / 8, 1); }
  }

  // ---- windows ----
  /** This player has answered, or the other one is gone. */
  get shut() { return !!this.mine || !!this.dead; }
  /** Names in the windows: this player's side is the host's or the ally's, left or right, as in the original. */
  sides(mine = this.mine, theirs = this.theirs) { const l = ['You', 'Ally'], c = [mine || this.words.thinks, theirs || this.words.thinks]; if (!this.host) { l.reverse(); c.reverse(); } return { name_left_txt: { text: l[0] }, name_right_txt: { text: l[1] }, choice_left_txt: { text: c[0] }, choice_right_txt: { text: c[1] } }; }
  pane(w) {
    const { m, game } = this, btn = tap => ({ frame: m.lit(tap, true, 9) }), gone = { hide: true }, mode = Match.MODES[game.mode], of = (path, l, frame) => Object.fromEntries(l.map(([tap, name]) => [tap, m.outline(path, name, frame)]));
    if (w.panel === 'coopwelcome') return { path: 'coopWelcome_mc', box: [54, 55, 598, 405], show: { frame: 1, kids: { track_name_txt: { text: m.cards.tracks.find(t => t.id === game.track).name }, track_diff_txt: { text: mode }, reward_txt: { text: '$' + w.reward }, strike_mc: gone, name_left_txt: { text: this.host ? 'You' : 'Ally' }, name_right_txt: { text: this.host ? 'Ally' : 'You' }, clan_left_mc: gone, clan_right_mc: gone, desc_txt: { text: 'You both can upgrade every tower.\nTap the monkey at the top right to share cash.' }, play_btn: btn('ok') } }, buttons: of('coopWelcome_mc', [['ok', 'play_btn']]) };
    if (w.panel === 'gameover') return { path: 'gameOver_mc', box: [127, 83, 605, 441], show: { frame: 26, kids: { waveNum_txt: { text: String(w.round) }, ...this.sides(), back_btn: btn('menu'), tryAgain_btn: this.shut ? { frame: 10 } : btn('again'), leaderboard_btn: gone, continue_btn: gone, advert_mc: gone } }, buttons: { menu: [147, 336, 245, 422], ...!this.shut && { again: [454, 336, 580, 422] } } };
    if (w.panel === 'coopwin') { const gift = w.award && !w.taken, F = gift ? 1 : 20, buttons = of('coopwin_mc.inner', gift ? [['ok', 'ok_btn']] : [['menu', 'back_btn'], ...this.shut ? [] : [['on', 'continue_btn']]], F); return { path: 'coopwin_mc', box: [120, 62, 598, 420], show: { frame: 1, kids: { inner: { frame: F, kids: { ok_btn: btn('ok'), back_btn: btn('menu'), continue_btn: this.shut ? { frame: 10 } : btn('on'), decision_box: { kids: this.sides() } } }, ...gift ? { award_txt: { text: w.award }, medal_mc: { frame: 1 + Math.min(2, game.mode) }, diff_txt: { text: mode }, desc_txt: { text: this.words.you + 'your ally' + this.words.won } } : { award_txt: gone, medal_mc: gone, diff_txt: gone, desc_txt: gone } } }, buttons }; }
    return null;
  }
  /** True if the button of a window was one of this match's own. */
  answer(tap) {
    const { m } = this, w = m.window, home = () => m.close(() => { this.forgotten(); m.leave(); m.app.menus.home(); }); if (w.then2) { const f = w.then2[tap]; if (f) m.close(f); return true; }
    if (tap === 'yes' || tap === 'menu') { home(); return true; } if (tap === 'again') { if (this.mine || this.dead) return true; this.mine = 'Yes!'; m.stale = true; this.sync.again(...this.host ? [this.game, m.before] : []); return true; } if (tap === 'on') { if (!this.mine && this.send({ k: 'choice', n: 1 })) this.mine = 'Yes!'; m.stale = true; return true; } return false;
  }
  welcome() { const { m, game } = this; if (!this.carried) m.open({ panel: 'coopwelcome', reward: m.app.profile.reward(game.track, game.mode, true) }); else m.say(m.cards.back + this.x.wave()); if (this.dead) this.ended(this.dead); }

  // ---- the end of it ----
  /** The host's kept match is of no more use, unless only the connection was lost. */
  forgotten() { if (this.host && (!this.dead || this.dead.code === 'left' || this.m.over)) this.m.app.profile.keepDuo(null); }
  close() { this.dead ||= { code: 'own' }; this.sync.onend = null; this.sync.close(); this.link?.close(); }
  ended(i) {
    const { m } = this; this.dead = i; this.quiet = false; this.ghosts = []; this.gone(); m.stale = true; /* The end was reached together: only the answer is still to be told. */ if (i.code === 'left' && [m.window, ...m.queue || []].some(w => ['coopwin', 'gameover'].includes(w?.panel))) { this.theirs = 'No.'; return; } m.drop(); m.said = null; m.window = null; m.queue = null; const alone = () => this.solo(), home = () => { this.forgotten(); m.leave(); m.app.menus.home(); }, last = () => m.open({ panel: 'quit', message: this.words.gone, then2: { yes: alone, no: home } }); if (i.code === 'left') return last();
    m.open({ panel: 'quit', message: `${i.message || 'The connection is lost.'}\n${this.host ? 'Send a new invite' : 'Ask for a new invite'} to go on together?`, then2: { yes: () => this.anotherWay(), no: last } });
  }
  /** Over the standing match: a new invite or answer; both go on from the last round's start. */
  anotherWay() { const { m } = this, { menus } = m.app, save = m.before || this.sync.kept; menus.above(); menus.enter({ host: this.host, ...this.host && { game: this.game, ...save && { save } } }, () => { menus.shut(); this.ended(this.dead); }); }
  /** The ally's towers and money become this player's; from here on it is a match like any other. */
  solo() {
    const { m, x } = this; while (m.begun === 1) m.begun = x.frame_part() ? 2 : 1; m.begun = m.parts = 0; if (m.over && !(m.before && this.r.load(m.before))) { this.forgotten(); m.leave(); m.app.menus.home(); return; } this.eyes(); x.coop_solo(this.me); this.sync.onend = null; this.sync.close(); this.link?.close(); if (this.host) m.app.profile.keepDuo(null); const { free, over } = m; m.duo = null; m.what = { ...m.what, duo: false }; const n = x.between_rounds() ? this.r.save() : null;
    if (over) { m.settle(); m.free = free; } else { m.before = n; m.unchoose(); m.skills = this.r.abilities(); m.kept(); } m.stale = m.moved = true;
  }
}
Duo.SMALL = ['RoadSpikes', 'ExplodingPineapple'];
