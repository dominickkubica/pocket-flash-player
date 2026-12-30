// The menus and windows around a game, all drawn from the player's own file by web/screen.js: title, tracks, challenges, upgrades, game mode, new tower, won, lost, are you sure, game saved.
// Made by web/main.js as `new Menu(app)`. Takes the fingers that land on it before the play screen sees them, each finger for itself. The running of a game is left to web/play.js.
// Shops, accounts, high scores and links are gone: their buttons look and light up as in the original and do nothing.
'use strict';
class Menu {
  constructor(app) {
    this.app = app; this.play = app.play; this.screen = app.play.screen; this.rules = app.rules; this.save = new Save(); this.sound = new Sound(app.game); this.fingers = new Map(); this.over = null; this.calm = null; this.newest = 0; this.storm = 1; this.played = false; this.game = {};
    /** web/main.js asks this to send it all touches; it takes its own ones itself, see `watch`. */
    this.open = false; const { hooks } = app, s = this.screen;
    Object.assign(hooks, { event: (k, a, b) => this.event(k, a, b), mute: () => this.mute(), quiet: () => this.quiet(), save: () => this.keep(), leave: () => this.quit() }); Movie.heard = n => { if (n !== Sound.STORM) this.sound.play(n); };
    for (const n of Menu.PARTS) s.at(n).hide = true; s.at('areyousure').hide = false; s.at('areyousure').halt(1); s.at('saveGameBox').hide = false; this.panels(); this.tab('normaltab'); this.medals(); this.idle(); this.switches(); this.sound.watch(); this.sound.begin(); this.watch(); this.title();
  }
  get data() { return this.save.data; }
  get names() { return Menu.NAMES; }

  // ---- screens ----
  /** The original's long opening is left out: its last picture stands at once. The window for the game mode lies behind the tracks; its rim looks out. */
  title() { const s = this.screen, m = s.at('spinintro'); this.tab('normaltab'); s.show('mainmenu'); s.show('chooseDiffBox'); m.hide = false; m.halt('end'); const b = m.at('resumegamebtn'); this.canResume = !!this.stored(); b.alpha = this.canResume ? 1 : .5; }
  /** The game that Resume Game goes on with: the one that was running when the page was left, else the saved one. */
  stored() { const l = this.save.left, g = this.data.savedGame; return l?.[0] >= 1 ? l : g?.[0] >= 1 ? g : null; }
  tab(name) { for (const t of ['normaltab', 'premiumtab', 'extrastab', 'challengetab']) this.screen.show('mainmenu.' + t, t === name); }
  medals() {
    const s = this.screen, d = this.data; for (const t of ['normaltab', 'premiumtab']) for (let i = 1; i <= 16; i++) { const m = s.at(`mainmenu.${t}.medal${i}`); if (!m) continue; m.halt(d['gold' + i] ? 4 : d['silver' + i] ? 3 : d['bronze' + i] ? 2 : 1); m.at('strap')?.halt(i); } for (const i of [1, 2]) s.show('mainmenu.challengetab.medal' + i, !!d['challenge' + i]);
  }
  /** The play screen while no game is on. */
  idle() { const s = this.screen; s.text('output.roundnum_txt', '1'); s.text('output.diff_txt', 'EASY'); if (!this.played) s.text('output.rbe_txt', '0'); s.text('roundinfo_mc.money_txt', '0'); s.text('roundinfo_mc.lives_txt', '100'); s.show('output.xpbar', false); if (!this.played) s.show('output.xpneeded_txt', false); s.show('startrnd_btn', false); s.show('sandboxui', false); this.storm = 1; }
  tracks() { this.screen.show('mainmenu'); this.idle(); }
  choose(track) { const s = this.screen; this.track = track; this.app.field.setTrack(track); s.show('mainmenu', false); s.show('chooseDiffBox'); s.text('output.myrank_txt', this.data.userRank); }
  isOpen(mode) { return !!this.data.towerUnlocks[mode === 'sandboxmode' ? 25 : 30] || this.data.userRank > (mode === 'sandboxmode' ? 25 : 30); }

  // ---- a game begins and ends ----
  begin(diff, mode = 0, challenge = 0, track = this.track) { this.clear(); this.save.keepLeft(null); this.game = { track, diff, mode, challenge }; this.play.begin({ track, diff, mode, challenge, xp: this.data.experience, rank: this.data.userRank }); this.started(); }
  resume() {
    const g = this.stored(); if (!g) return; this.clear(); this.game = { track: g[2], diff: g[3], mode: g[5], challenge: 0 }; this.play.resume(g, { xp: this.data.experience, rank: this.data.userRank }); this.calm = g;
    this.play.say(Names.text(this.app.game, 'Welcome back to Bloons') + g[0]); this.started();
  }
  clear() { const s = this.screen; for (const n of Menu.PARTS) if (n !== 'areyousure' && n !== 'collectUnlockBox') s.show(n, false); this.calm = null; this.ended = false; this.newest = 0; this.storm = 1; this.played = true; }
  /** The two towers that came later are shown to everybody once. */
  started() { const u = this.data.towerUnlocks; for (const [n, l] of [[-1, 'dartlingtower'], [-2, 'spikefactory']]) if (!u[n]) { u[n] = 1; this.unlock(l); } this.save.write(); }
  /** End Game, and yes. */
  /** As in the original, Save Game stands behind the menus after End Game: only as a picture, there is nothing to save. */
  quit() { const r = this.rules, plain = r.hud(Rules.MODE) === 0 && !r.hud(20); this.finish(); this.play.say('Round 0 passed. 99 money awarded. \n'); this.title(); if (plain) { this.screen.show('savegame_btn'); this.play.shown.save = null; } }
  /** No game any more; what it brought is kept. */
  finish() { if (this.play.on) this.play.close(); this.rules.read(); for (let i = 0, o = this.rules.eventsAt; i < this.rules.nEvents; i++, o += 4) if (this.rules.f[o] === 3) this.event(3, this.rules.f[o + 1], this.rules.f[o + 2]); this.earned(); this.calm = null; this.save.keepLeft(null); this.save.write(); this.idle(); this.switches(); }
  earned() { const xp = this.rules.hud(Rules.XP), rank = this.rules.hud(Rules.RANK); if (xp >= this.data.experience) this.data.experience = xp; if (rank >= this.data.userRank) this.data.userRank = rank; }

  // ---- what the rules report ----
  event(kind, a, b) {
    const s = this.screen, d = this.data; if (kind === 1) { this.sound.cue(a); return; }
    if (kind === 2) { this.earned(); if (!this.save.write() && !this.told) { this.told = true; this.play.say(Menu.FULL); } }
    else if (kind === 3) { d.userRank = a; for (let i = 0; i < a; i++) d.towerUnlocks[i] = 1; this.earned(); this.save.write(); const l = Menu.UNLOCKS[Math.min(b, 30)]; if (b > 0 && l) this.unlock(l); }
    else if (kind === 4) {
      const { track, challenge } = this.game, diff = this.rules.hud(Rules.DIFF); this.earned(); d[['bronze', 'silver', 'gold'][diff] + track] = 'yes'; if (challenge) d['challenge' + challenge] = 'yes'; this.ended = true; this.calm = null; this.save.keepLeft(null); this.save.write(); this.medals();
      const p = s.at(challenge ? 'challengepanel' : 'winpanel'); p.go('drawOn'); p.hide = false; p.at('inner.inner.msg_txt').text = challenge ? 'You completed this challenge!' : 'You passed this track on ' + Names.DIFFS[diff][0];
    } else if (kind === 5) { this.earned(); this.ended = true; this.calm = null; /* If the page is closed now, Resume Game still leads to the lost round. */ this.save.keepLeft(this.game.challenge || this.rules.hud(Rules.MODE) ? null : this.play.kept()); this.save.write(); const p = s.at('losepanel'); p.go('drawOn'); p.hide = false; }
  }
  unlock(label) { const p = this.screen.at('collectUnlockBox'); p.at('inner').halt(label); p.halt(1); p.go(2); p.hide = false; p.at('inner.newrank_txt').text = String(this.data.userRank); p.at('inner.pulse_mc').hide = false; p.at('inner.buymaxrank_btn').hide = label === 'tacktower'; this.watchTower(); this.sound.play('RankUpSnd'); }
  watchTower() { const p = this.screen.at('collectUnlockBox'), t = p.at('inner.tower'); if (t) t.on = (m, f) => { if (f === 50) { p.halt(1); p.hide = true; } }; }
  /** What the last pictures of the windows do. */
  panels() {
    const s = this.screen, won = (m, f) => { if (f === 93) { this.after(); m.hide = true; } }; s.at('winpanel').on = won; s.at('challengepanel').on = won;
    s.at('losepanel').on = (m, f) => {
      if (f === 88) { const r = this.rules, l = m.at('losescreen'), mode = r.hud(Rules.MODE); l.halt(2); l.at('booster_ad').halt(Math.max(1, Math.ceil(Math.random() * (this.data.userRank >= 16 ? 8 : 3)))); l.at('roundnum_txt').text = String(mode === 2 ? r.hud(22) : r.hud(Rules.ROUND)); l.at('rank_txt').text = String(this.data.userRank); l.at('submitroundbtn').hide = !this.play.kept(); }
      if (f === 89) { this.finish(); this.tracks(); s.show('chooseDiffBox'); m.hide = true; }
    };
  }
  /** Try Again, which stands where the original sent the round to a site that is gone: the lost round once more, with the same defence and money. */
  again() { const g = this.play.kept(); if (!g || !this.play.again()) return; this.screen.at('losepanel').halt(1); this.clear(); if (!this.game.challenge && !g[5]) { this.calm = g; this.save.keepLeft(g); } this.play.say(`Try round ${g[0] + 1} again. Everything is as it was before the round.`); }
  /** After a win the original sets up the same game anew under the track menu. */
  after() { const { diff } = this.game, s = this.screen, lives = s.at('roundinfo_mc.lives_txt').text; this.finish(); this.tracks(); s.show('output.xpbar'); s.text('output.rbe_txt', '0'); s.text('output.roundnum_txt', ''); s.text('output.diff_txt', Names.DIFFS[diff][0].toUpperCase()); s.text('roundinfo_mc.money_txt', '650'); s.text('roundinfo_mc.lives_txt', lives); s.show('startrnd_btn'); }
  goOn() { this.screen.show('winpanel', false); this.ended = false; this.rules.x.free_play(); this.play.say(Names.text(this.app.game, 'Free play mode!')); this.screen.text('alertbox.msg_txt', Names.text(this.app.game, 'While freeplay mode')); this.screen.show('alertbox'); }

  // ---- keeping a game ----
  /** The Save button. */
  keep() { const g = this.play.keep(); if (!g) return; this.data.savedGame = g; this.earned(); const m = this.screen.at('saveGameBox'); m.halt(2); if (this.save.write()) m.go(3); else { m.halt(1); this.play.say(Menu.FULL); } }
  /** The game as it is between two rounds, without disturbing what is chosen. Challenges and the sandbox cannot be kept, as in the original. */
  still() { const h = i => this.rules.hud(i); if (this.game.challenge || h(Rules.MODE) || h(Rules.ROUND) < 1 || !h(Rules.CAN_START)) return; const g = this.play.still(); if (g) this.calm = g; }
  /** The page is left: everything won so far, and the game as it was before its present round. */
  leaving() { if (this.play.on) { this.earned(); if (!this.ended) { this.still(); this.save.keepLeft(this.calm); } } this.save.write(); }

  // ---- the two switches ----
  switches() { const s = this.screen, d = this.data; if (d.soundMute) s.at('output.sndbtn').halt(2); if (d.soundMute || d.musicMute) s.at('output.musbtn').halt(2); this.heard(); }
  heard() { const s = this.screen; this.sound.set(s.at('output.sndbtn').frame === 2, s.at('output.musbtn').frame === 2); }
  mute() { const s = this.screen, m = s.at('output.sndbtn'), on = m.frame === 1; this.data.soundMute = on; m.halt(on ? 2 : 1); if (on) s.at('output.musbtn').halt(2); this.heard(); this.save.write(); }
  quiet() { const s = this.screen, m = s.at('output.musbtn'); if (s.at('output.sndbtn').frame !== 1) return; const on = m.frame === 1; this.data.musicMute = on; m.halt(on ? 2 : 1); this.heard(); this.save.write(); }

  // ---- fingers ----
  /** Is this window up? */
  up(n) { const m = this.screen.at(n); return !m.hide && !((n === 'areyousure' || n === 'collectUnlockBox') && m.frame === 1); }
  /** The button under a point, 'wall' where a window keeps the touch from what is below, or null: not ours. */
  hit(x, y) {
    const s = this.screen, inside = b => b && x >= b[0] && x < b[2] && y >= b[1] && y < b[3]; 
    for (const n of Menu.PARTS) {
      if (!this.up(n)) continue; const l = this.names[n]; if (n === 'collectUnlockBox' && this.play.hold) return 'wall'; /* A window that slides in: its buttons count where they are and where they are going to stand. */ const far = s.drift(n), at = x; for (let i = l.length - 1; i >= 0; i--) { const b = s.spot(n + '.' + l[i]); x = at; if (inside(b)) return n + '.' + l[i]; x = at - far; if (far && inside(b)) return n + '.' + l[i]; } x = at;
      const by = this.beside(n, x, y); if (n === 'alertbox') { if (by || inside(s.spot(n))) return by || 'wall'; continue; } if (n === 'mainmenu' && !s.pieces && this.played && !inside(s.place(n)) && (inside(s.place('output.sndbtn')) || inside(s.place('output.musbtn')))) return null; return by || 'wall';
    }
    return null;
  }
  /** A tap that just misses counts for the nearest button of the window. */
  beside(part, x, y) { let best = null, least = Menu.NEAR; for (const b of this.names[part]) { const n = part + '.' + b, p = this.screen.spot(n); if (!p) continue; const d = Math.hypot(Math.max(p[0] - x, 0, x - p[2]), Math.max(p[1] - y, 0, y - p[3])); if (d < least) { least = d; best = n; } } return best; }
  /** Fingers whose lift was never reported are forgotten, and their buttons go back. */
  forget() { for (const n of new Set(this.fingers.values())) this.light(n, false); this.fingers.clear(); }
  /** Listens before the play screen does. */
  watch() {
    const a = this.app, at = e => { const k = devicePixelRatio || 1; return [(e.clientX * k - a.left) / a.scale, (e.clientY * k - a.top) / a.scale]; }, mine = e => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }, on = (n, f) => addEventListener(n, f, { capture: true, passive: false });
    on('pointerdown', e => { /* the first finger down means that no other is */ if (e.isPrimary) this.forget(); const [x, y] = at(e); if (this.down(e.pointerId, x, y)) mine(e); }); on('pointermove', e => { if (this.fingers.has(e.pointerId)) { this.drag(e.pointerId, ...at(e)); mine(e); } }); on('pointerup', e => { if (this.fingers.has(e.pointerId)) { this.lift(e.pointerId, ...at(e)); mine(e); } }); on('pointercancel', e => { if (this.fingers.has(e.pointerId)) { this.lift(e.pointerId, NaN, NaN); mine(e); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.forget(); this.leaving(); } }); addEventListener('pagehide', () => this.leaving());
  }
  down(id, x, y) {
    const n = this.hit(x, y); if (!n) { if (this.play.on && this.rules.hud(Rules.CAN_START) && this.button(x, y) === 'startrnd_btn') { this.still(); if (this.calm) this.save.keepLeft(this.calm); } return false; }
    this.fingers.set(id, n); this.hover(n); this.light(n, true); if (Menu.AT_ONCE.has(n)) this.act(n); return true;
  }
  /** The play screen's button there, also where web/phone-layout.js has put it. */
  button(x, y) { const { pieces } = this.screen, a = this.app; return pieces ? pieces.find(x * a.scale + a.left, y * a.scale + a.top)?.[1] : this.screen.hit(x, y, this.play.names); }
  drag(id, x, y) { const n = this.fingers.get(id); this.light(n, this.hit(x, y) === n); }
  lift(id, x, y) { const n = this.fingers.get(id); this.fingers.delete(id); if (![...this.fingers.values()].includes(n)) this.light(n, false); if (!Menu.AT_ONCE.has(n) && this.hit(x, y) === n) this.act(n); }
  /** Buttons look pressed under the finger. */
  light(n, on) { const m = n !== 'wall' && this.screen.at(n); if (m && this.app.game.part(m.id)?.button && m.frame !== (on ? 3 : 1) && !(n === 'spinintro.resumegamebtn' && !this.canResume)) { m.anew(on ? 3 : 1); } }
  /** The mouse of the original stays where it was let go, so a text stays until something else is touched. */
  hover(n) {
    const s = this.screen; if (n === this.over) return; const old = this.over; this.over = n; for (const b of ['sandboxmode', 'apopalypsemode', 'doublecashmode']) if (old === 'chooseDiffBox.' + b && (b === 'doublecashmode' || !this.isOpen(b))) s.at(old).halt(1); if (!n.startsWith('chooseDiffBox.')) return;
    const b = n.slice(14), t = { easyDiffBtn: 'On easy, stuff', medDiffBtn: 'On medium, stuff', hardDiffBtn: 'On hard, stuff', sandboxmode: 'Sandbox Mode is unlocked', apopalypsemode: 'Apopalypse Mode is unlocked' }[b]; if (t) s.text('chooseDiffBox.output_txt', Names.text(this.app.game, t)); if (b === 'doublecashmode' || t && b.endsWith('mode') && !this.isOpen(b)) s.at(n).halt(3);
  }
  act(n) {
    const s = this.screen, [part, ...rest] = n.split('.'), b = rest.at(-1); if (n === 'wall') return; const m = /^trackselect(\d+)$/.exec(b); if (m) { if (rest[0] === 'normaltab') this.choose(+m[1]); return; }
    if (part === 'mainmenu') { const c = /^challenge([12])$/.exec(b), t = Menu.TABS[rest[0]]?.[b]; if (t) return this.tab(t); if (c) return this.begin(+c[1], 0, +c[1], c[1] === '1' ? 2 : 6); if (b === 'mainmenubtn') { this.finish(); this.title(); } return; }
    switch (n) {
      case 'spinintro.newgamebtn': s.show('spinintro', false); this.tab('normaltab'); break; case 'spinintro.resumegamebtn': this.resume(); break;
      case 'chooseDiffBox.cancelbtn': s.show('chooseDiffBox', false); s.show('mainmenu'); break; case 'chooseDiffBox.easyDiffBtn': this.begin(0); break; case 'chooseDiffBox.medDiffBtn': this.begin(1); break; case 'chooseDiffBox.hardDiffBtn': this.begin(2); break;
      case 'chooseDiffBox.sandboxmode': if (this.isOpen(b)) this.begin(1, 1); break; case 'chooseDiffBox.apopalypsemode': if (this.isOpen(b)) this.begin(1, 2); break;
      case 'collectUnlockBox.inner.collectUnlockbtn': s.at('collectUnlockBox.inner.pulse_mc').hide = true; s.at('collectUnlockBox.inner.tower').playing = true; this.sound.play('CollectUnlockSnd'); break;
      case 'areyousure.#3.confirmquit': this.play.close(); this.quit(); break; case 'areyousure.#3.cancelquit': s.at('areyousure').halt(1); break;
      case 'losepanel.losescreen.menubtn': s.at('losepanel').playing = true; break; case 'losepanel.losescreen.submitroundbtn': this.again(); break; case 'winpanel.inner.inner.okbtn': s.at('winpanel').go('drawOff'); break; case 'challengepanel.inner.inner.okbtn': s.at('challengepanel').go('drawOff'); break; case 'winpanel.inner.inner.keepgoingbtn': this.goOn(); break;
      case 'alertbox.closebtn': s.show('alertbox', false);
    }
  }

  // ---- clock ----
  /** One of the 35 steps a second; while a game is on the play screen moves the clips. */
  /** No lives, no round and no window: whatever became of the message, the game is lost and says so. */
  overdue() { const h = i => this.rules.hud(i); return this.play.on && !this.play.hold && !this.ended && h(Rules.LIVES) < 1 && !h(Rules.RUNNING) && !h(Rules.CAN_START); }
  step() { if (!this.play.on) this.screen.step(); else if (this.overdue()) this.event(5); }
  /** Once a picture: sounds that the original has on the timelines of bullets and of the monkey storm. */
  draw() {
    const r = this.rules; if (!this.play.on) return; let top = this.newest; for (let i = 0, o = r.bullets; i < r.nBullets; i++, o += 12) { const id = r.f[o]; if (id <= this.newest) continue; if (id > top) top = id; const n = Sound.CLIPS[r.f[o + 1]]; if (n) this.sound.play(n); } this.newest = top;
    const f = r.hud(Rules.STORM); if (f > 1 && this.storm === 1) this.sound.play(Sound.STORM); this.storm = f;
  }
}
/** The windows, uppermost first. */
Menu.PARTS = ['spinintro', 'alertbox', 'mainmenu', 'chooseDiffBox', 'collectUnlockBox', 'challengepanel', 'winpanel', 'areyousure', 'losepanel'];
Menu.TABS = { normaltab: ['premiumtab', 'extrastab', 'challengetab'], premiumtab: ['normaltab', 'extrastab', 'challengetab'], extrastab: ['normaltab', 'premiumtab', 'challengetab'], challengetab: ['normaltab', 'premiumtab', 'extrastab'] };
for (const t in Menu.TABS) Menu.TABS[t] = Object.fromEntries(Menu.TABS[t].map((n, i) => ['changetab_btn' + (i + 1), n]));
/** Their buttons, lowest first. The shop's locks lie over the premium tracks and the upgrades. */
Menu.NAMES = {
  spinintro: ['kaipbtn', 'moregames', 'trackEditorBtn', 'iphone_btn.getoniphone', 'iphone_btn.getonipad', 'resumegamebtn', 'newgamebtn', 'socialbtn', 'leaderboardbtn', 'expansionbtn'], alertbox: ['closebtn'],
  mainmenu: ['extrastab.buyextracash', 'extrastab.buymaxrank', ...['fragbombs', 'doublerang', 'explosivedart', 'crystalball', 'dreadnaught', 'digitalamplify', 'monkeytycoon', 'healthybananas', 'doublecash', 'maxrank', 'everything'].map(n => 'extrastab.' + n), 'premiumtab.buyalltracks', ...[5, 7, 8, 9, 10, 11, 13].map(i => 'premiumtab.trackselect' + i), ...[5, 7, 8, 9, 10, 11, 13].map(i => 'premiumtab.track' + i), 'premiumtab.trackpack', 'challengetab.challenge1', 'challengetab.challenge2', ...[1, 3, 2, 4, 12, 6, 14, 15, 16].map(i => 'normaltab.trackselect' + i), ...Object.keys(Menu.TABS).flatMap(t => [1, 2, 3].map(i => `${t}.changetab_btn${i}`)), 'mainmenubtn'],
  chooseDiffBox: ['easyDiffBtn', 'medDiffBtn', 'hardDiffBtn', 'cancelbtn', 'doublecashmode', 'sandboxmode', 'apopalypsemode'], collectUnlockBox: ['inner.collectUnlockbtn', 'inner.buymaxrank_btn'], challengepanel: ['inner.inner.okbtn'], winpanel: ['inner.inner.okbtn', 'inner.inner.keepgoingbtn', 'inner.inner.submitbtn'], areyousure: ['#3.cancelquit', '#3.confirmquit'], losepanel: ['losescreen.menubtn', 'losescreen.submitrankbtn', 'losescreen.submitroundbtn'],
};
/** How far beside a button a tap still counts, in units of the 640 stage: about 6 points on a phone. */
Menu.NEAR = 10;
/** Only when the phone keeps nothing any more. */
Menu.FULL = 'Your progress could not be saved: this phone has no room left for it. What was saved before is still there.';
/** Buttons that answer when touched, not when let go. */
Menu.AT_ONCE = new Set(['chooseDiffBox.cancelbtn', 'alertbox.closebtn']);
/** Pictures of the "new tower" window by the number of what is unlocked. */
Menu.UNLOCKS = [, 'tacktower', 'boomerang', 'bombtower', 'spikes', 'icetower', 'mortartower', 'pineapple', 'gluetower', 'beacon', 'glue', 'planetower', 'shiptower', 'wizardtower', 'supermonkey', 'moneytower', 'bomb4', 'beacon4', 'dart4', 'boomerang4', 'ship4', 'tack4', 'mortar4', 'ice4', 'gluetower4', 'sandboxmode', 'monkeyace4', 'money4', 'wizard4', 'super4', 'apopalypsemode'];
