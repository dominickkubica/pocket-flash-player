// The play screen around the field: money, lives, tower buttons, info and upgrade panels, messages, round and fast forward, choosing and placing by finger. It shows what the rules say (web/rules.js) and passes on what the finger does.
'use strict';
class Play {
  /** `hooks`: functions of the other parts, all optional: event(kind, a, b, c), mute(), quiet(), save(), leave(). */
  constructor(game, stage, pen, brush, art, field, scale, rules, hooks = {}) {
    this.game = game; this.pen = pen; this.art = art; this.field = field; this.r = rules; this.x = rules.x; this.hooks = hooks; const s = this.screen = new Screen(game, stage, pen, brush, scale); this.scale = scale; this.brush = brush; this.hold = this.moving = this.made = 0; this.stale = this.dirty = true; this.shown = {}; this.fingerX = this.fingerY = 0; this.down = this.over = this.began = null; this.slide = null; this.on = false; this.track = 1; this.diff = 0;
    this.places = Play.PLACES.map(p => ({ ...p })); this.at = Object.fromEntries(this.places.map(p => [p.name, p])); for (const p of s.parts) p.place = this.places.find(q => q.parts.test(p.name || '-' + p.c.id)) || this.at.windows; /* Each window has a place of its own. */ for (const n of MenuLayout.WINDOWS) s.part(n).place = { name: 'windows', x: 0, y: 0, k: 1 };
    this.tools = new Map(Names.TOOLS.map((l, i) => [l[1], i])); this.names = [...this.tools.keys(), ...Play.BUTTONS]; this.radius = Tracks.size(Tracks.box(game, game.id('bloonstd4_fla.attackradius_393')))[0];
    s.text('output.output_txt', ''); s.show('output.cancelbuybtn', false); s.show('toweroptions.upgrade_group.monkeystormbtn', false); this.rows = Play.SEND.map((n, i) => 'sandboxui.send' + n); this.names.push(...this.rows); for (const b of this.tools.keys()) { const p = s.part(b); p.touch = [p.x - 25, p.y - 17.5, p.x + 25, p.y + 17.5]; }
  }
  // ---- called by the menus ----
  /** A new game. mode: 0 normal, 1 sandbox, 2 apopalypse. */
  begin({ track = 1, diff = 0, mode = 0, challenge = 0, double = 0, seed = 1 + Math.floor(Math.random() * 2147483645), xp = 0, rank = 0 } = {}) { this.ready(track); this.x.seed(seed); this.x.profile(xp, rank); this.x.new_game(track, diff, mode, challenge, double); this.opened(); if (mode === 0 && !challenge) this.say(Names.text(this.game, 'Welcome to Bloons') + Names.text(this.game, Names.DIFFS[this.r.hud(Rules.DIFF)][2])); else if (challenge) this.say(Names.text(this.game, challenge === 1 ? 'Challenge: Pass this track on medium' : 'Challenge: Pass this track on hard')); else this.say(Names.text(this.game, mode === 1 ? 'Welcome to the Sandbox' : 'Apopalypse Mode! Bloons')); }
  /** Goes on with the numbers that `keep` gave. */
  resume(numbers, { seed = 1 + Math.floor(Math.random() * 2147483645), xp = 0, rank = 0 } = {}) { this.ready(numbers[2]); this.x.seed(seed); this.x.profile(xp, rank); this.r.fill(numbers); this.x.load(numbers.length); this.opened(); }
  /** The game as plain numbers, to be stored; null if it cannot be saved now. */
  keep() { const n = this.x.save(); this.r.look(); return n ? Array.from(this.r.d.subarray(this.x.buf() / 8, this.x.buf() / 8 + n)) : null; }
  /** The same for the automatic save: nothing is let go. Null during a round and in challenges; the older save stays then. */
  still() { const n = this.x.autosave(); this.r.look(); return n ? Array.from(this.r.d.subarray(this.x.buf() / 8, this.x.buf() / 8 + n)) : null; }
  /** The numbers of the game that `again` brings back, or null. */
  kept() { const n = this.x.retry_save(); this.r.look(); return n ? Array.from(this.r.d.subarray(this.x.buf() / 8, this.x.buf() / 8 + n)) : null; }
  /** After a loss: everything as it was when the lost round was started. */
  again() { if (!this.x.retry()) return false; this.r.look(); this.field.clear(); this.opened(); return true; }
  ready(track) { this.track = track; this.field.setTrack(track); this.field.clear(); this.r.track(this.game, track); }
  opened() { this.on = true; this.dress(); this.hold = performance.now(); this.stale = true; this.shown = {}; this.slide = null; this.r.read(); this.screen.show('sandboxui', this.r.hud(Rules.MODE) === 1); this.numbers(); }
  close() { this.stale = true; this.on = false; /* The last picture stays until the menu lies ready. */ if (this.screen.pieces) { this.hold = performance.now(); this.leftAt = this.screen.commits; } this.dress(); this.x.quit(); this.field.clear(); this.screen.show('towerinfo', false); this.screen.show('towerplace', false); this.screen.show('toweroptions', false); this.screen.at('areyousure').halt(1); this.over = this.down = this.began = null; }
  say(t) { this.stale = true; this.screen.text('output.output_txt', t); }
  // ---- what is shown ----
  /** Runs `f` only when the value is another than last time. */
  when(key, v, f) { if (this.shown[key] !== v) { this.shown[key] = v; f(v); } }
  numbers() {
    const { r, screen: s, x } = this, h = i => r.hud(i), money = h(Rules.MONEY), rank = h(Rules.RANK), round = h(Rules.ROUND); this.when('money', money, v => s.text('roundinfo_mc.money_txt', v)); this.when('lives', h(Rules.LIVES), v => s.text('roundinfo_mc.lives_txt', v));
    this.when('round', round * 1000 + h(Rules.LAST), () => s.text('output.roundnum_txt', round ? `${round} of ${h(Rules.LAST)}` : '')); this.when('diff', h(Rules.DIFF), v => s.text('output.diff_txt', Names.DIFFS[v][0].toUpperCase())); this.when('rbe', h(Rules.RBE), v => s.text('output.rbe_txt', v));
    this.when('rank', rank, v => s.text('output.myrank_txt', v)); const need = h(Rules.NEED), xp = h(Rules.XP); this.when('xp', xp + need * 1e8, () => { s.show('output.xpbar', need > 0); s.show('output.xpneeded_txt', need > 0); if (need > 0) { s.at('output.xpbar').sx = Math.min(1, xp / need); s.text('output.xpneeded_txt', `pop ${Math.max(0, need - xp)} more to go up a rank`); } });
    this.when('start', h(Rules.CAN_START), v => s.show('startrnd_btn', !!v)); this.when('save', h(Rules.CAN_SAVE), v => s.show('savegame_btn', !!v)); this.when('fast', h(Rules.FAST), v => s.at('fastforwardbtn').halt(v ? 3 : 1)); this.when('storm', h(Rules.STORM), v => s.at('monkeystorm').halt(v)); this.when('cool', h(Rules.COOL), v => s.at('toweroptions.upgrade_group.monkeystormbtn.cooldown_mc').halt(v));
    this.when('locks', money * 100 + rank, () => { for (const [b, i] of this.tools) { const m = s.at(b), f = x.tool_state(i) ? 2 : 1; if (m.frame !== f) m.halt(f); } if (this.over && this.tools.has(this.over)) this.info(this.tools.get(this.over)); });
    const tool = h(Rules.TOOL); this.when('tool', tool, v => { s.show('output.cancelbuybtn', v >= 0); if (s.pieces) { this.over = null; if (v >= 0) this.info(v); else s.show('towerinfo', false); } if (v >= 0) { const m = s.at('towerplace'); m.halt(Names.TOOLS[v][0]); this.moveTool(); } else s.show('towerplace', false); });
    if (tool >= 0) { const c = s.at('towerplace.radiusmc'), f = h(Rules.FITS) ? 1 : 2; if (c.frame !== f) c.halt(f); }
    const aim = s.part('mortaraim_mc'); aim.movie.hide = !h(Rules.AIMING) || !!s.pieces && !this.onField(); aim.x = this.fingerX; aim.y = this.fingerY; const chosen = h(Rules.CHOSEN), o = chosen < 0 ? -1 : this.find(chosen); s.base = this.base; s.raise(!!h(Rules.HAS_STORM) || h(Rules.STORM) > 1 || o >= 0 && r.f[o + 1] === 7 && r.f[o + 5] > 2); this.panel(chosen, money);
  }
  /** Is the finger, or where it was last, over the field? */
  onField() { const { fingerX: x, fingerY: y } = this; return !this.piece && x > -40 && x < 580 && y > -40 && y < 580; }
  moveTool() { const p = this.screen.part('towerplace'), t = this.r.hud(Rules.TOOL); if (t < 0) return; const c = p.movie.at('radiusmc'); if (c) c.sx = c.sy = 2 * Names.TOOLS[t][5] / this.radius; p.x = this.fingerX; p.y = this.fingerY; /* Among the pieces it shows only over the field. */ p.movie.hide = !!this.screen.pieces && !this.onField(); }
  info(i) { const s = this.screen, l = Names.TOOLS[i], p = this.x.price(i); s.show('towerinfo'); s.at('towerinfo').halt(l[0]); s.text('towerinfo.towername_txt', l[3]); s.text('towerinfo.towercost_txt', p); s.text('towerinfo.towerinfo_txt', Names.text(this.game, l[4])); s.text('towerinfo.cantafford_txt', p > this.r.hud(Rules.MONEY) ? "CAN'T AFFORD" : ''); }
  /** Where the tower with this number stands in the rules' list, or -1. */
  find(id) { const { r } = this; for (let i = 0, o = r.towers; i < r.nTowers; i++, o += 32) if (r.f[o] === id) return o; return -1; }
  panel(id, money) {
    const s = this.screen, { f } = this.r, o = id < 0 ? -1 : this.find(id); this.when('chosen', o < 0 ? -1 : id, v => { s.show('toweroptions', v >= 0); this.slide = null; if (v >= 0) s.at('toweroptions.upgrade_group').x = 208 - f[o + 5] * 232; this.shown.pops = this.shown.panel = null; /* As in the original, name and level stay until the tower is chosen again. */ if (v >= 0) { s.text('toweroptions.towername_txt', this.r.name(f[o + 26])); s.text('toweroptions.towerlevel_txt', f[o + 5] + 1); } }); if (o < 0) return;
    const type = f[o + 1], level = f[o + 5], l = Names.TOOLS[type]; this.when('pops', f[o + 9], v => s.text('toweroptions.popcount_mc.popcount_txt', v));
    this.when('panel', ((money * 5 + level) * 4 + f[o + 8]) * 8 + f[o + 12], () => {
      s.text('toweroptions.sellTowerBtn.sellfor_txt', f[o + 10]); s.show('toweroptions.targpriority', !!f[o + 25]); s.show('toweroptions.popcount_mc', type !== 7 && type !== 12);
      const u = s.at('toweroptions.upgrade_group'), to = 208 - 232 * level; if (u.x !== to && !this.slide) this.slide = { from: u.x, to, at: 0 };
      for (let i = 1; i < 5; i++) { const n = 'toweroptions.upgrade_group.upgrade' + i, had = level >= i, m = s.at(n); m.halt(l[0] + i); s.show(n + '.hasbought', had); s.show(n + '.cost_txt', !had); if (!had) { const p = this.x.upgrade_price(id, i); s.text(n + '.cost_txt', p); s.show(n + '.cantafford', p > money); } else s.show(n + '.cantafford', false); }
      s.show('toweroptions.upgrade_group.upgrade4lock', this.r.hud(Rules.RANK) < f[o + 22]); s.text('toweroptions.upgrade_group.upgrade4lock.minrank_txt', f[o + 22]); s.show('toweroptions.upgrade_group.monkeystormbtn', type === 7 && level === 4); s.text('toweroptions.upgrade_group.monkeystormbtn.stormcost_txt', this.r.hud(Rules.STORM_PRICE));
      Play.TARGETS.forEach((a, i) => s.at('toweroptions.targpriority.ai_' + a).halt(f[o + 8] === i ? 2 : 1));
    });
  }
  // ---- places ----
  /**
   * Moves and enlarges the parts of the screen: {name: {x, y, k, hide}} for the names in Play.PLACES, x and y in units of the screen's 640 square (0, 0 its corner; the screen may go on around it), k how many times as large. What is not named goes back to where the original has it; `arrange()` is the original.
   * The field also takes window: [left, top, right, bottom] in which it shows (else all the screen), most: how far two fingers may enlarge it (1 or none: not at all), beyond: brightness of the ground that goes on around it.
   */
  arrange(to = {}) {
    for (const p of this.places) Object.assign(p, { x: 0, y: 0, k: 1, hide: false, window: null, most: 1, beyond: 0 }, to[p.name]); const f = this.at.field; this.apart = Object.keys(to).length > 0; this.base = { x: f.x, y: f.y, k: f.k }; this.screen.resize(); this.stale = true; this.pinched = null;
    /* The bloons and towers are drawn as fine as the field is large, also when the phone is turned. */ const o = to.field && this.second, large = Math.max(f.k, o ? o[0].field[2] * Math.min(o[1] / o[0].size[0], o[2] / o[0].size[1]) / this.scale : 0), want = this.scale * large; if (want > this.art.scale * 1.004) { this.art.resize(want); if (this.on) this.hold = performance.now(); } if (Math.abs(this.scale * Math.max(1, large) / this.field.scale - 1) > .004) this.field.resize(this.scale * Math.max(1, large));
  }
  /** The arrangement for the way the phone is held: `view` of web/phone-layout.js, or null for the original's. W, H: the screen in pixels; `second`: the one for the phone held the other way, which is drawn ahead; `free`, `free2`: the edges the phone keeps for itself, both ways. Nothing of the game changes: not the chosen tower, not the one in hand, not the zoom. */
  layout(view, W, H, dpr, second, free, free2) { this.wish = view ? [view, W, H, dpr, free] : null; this.second = second ? [second, H, W, dpr, free2] : null; this.dress(); }
  dress() {
    const w = this.wish, { screen } = this, now = screen.pieces, sets = this.sets ||= []; if (!w) { for (const p of sets.splice(0)) p.away(this.pen); if (now) { for (const n in now.windows) Object.assign(screen.part(n).place, { x: 0, y: 0, k: 1, far: 1, see: null }); screen.use(null); this.arrange(); } return; } if (now?.suits(...w) && !screen.next) { now.menus(w[4]); this.hang(now); return; }
    let p = sets.find(q => q.suits(...w)); if (!p) sets.push(p = new Pieces(this, ...w)); else p.menus(w[4]); if (now && now !== p && now.W === p.W && now.H === p.H && !this.hold) { screen.change(p, () => this.settle(p)); this.dirty = true; } else { screen.use(p); if (now && !this.hold) screen.piecemeal = true; this.settle(p); }
  }
  /** Puts the windows where pieces `p` have them. `see`: the screen as each window sees it, in pixels; `far`: a window that comes in from the left on a wide screen comes from further away. */
  hang(p) {
    const side = Math.min(p.W, p.H), s = side / 640, l = (p.W - side) >> 1, t = (p.H - side) >> 1; for (const n in p.windows) { const { x, y, k } = p.windows[n]; Object.assign(this.screen.part(n).place, { x: (x - l) / s, y: (y - t) / s, k: k / s, far: 1, see: [-x, -y, p.W - x, p.H - y] }); }
    const u = p.windows.collectUnlockBox; this.screen.part('collectUnlockBox').place.far = Math.max(1, (u.x / u.k + 480) / 480);
  }
  /** Puts the field where pieces `p` have it, with the same view on it as before. */
  settle(p) {
    if (this.touching) this.lost(); this.hang(p); const s = Math.min(p.W, p.H) / 640, [fx, fy, fk] = p.view.field, X = (p.dx + fx * p.z - (p.W - 640 * s) / 2) / s, Y = (p.dy + fy * p.z - (p.H - 640 * s) / 2) / s, k = fk * p.z / s, f = this.at.field, w = f.window, large = this.base ? f.k / this.base.k : 1, mid = w && [((w[0] + w[2]) / 2 - f.x) / f.k, ((w[1] + w[3]) / 2 - f.y) / f.k];
    this.arrange({ field: { x: X, y: Y, k, window: [X, Y, X + 540 * k, Y + 540 * k], most: 3 } }); if (mid && large > 1.001) this.view(k * large, X + 270 * k, Y + 270 * k, ...mid); const keep = q => q === p || !this.lean && this.second && q.suits(...this.second); for (const q of this.sets) if (!keep(q)) q.away(this.pen); this.sets = this.sets.filter(keep);
  }
  /** The phone has taken the graphics away once, so memory is short: from now on only the parts for the present way of holding are kept. Turned, they come as soon as each is drawn. */
  spare() { this.lean = true; const now = this.screen.pieces; this.screen.early(); for (const p of this.sets || []) if (p !== now && p !== this.screen.next?.pieces) p.away(this.pen); this.sets = (this.sets || []).filter(p => p === now || p === this.screen.next?.pieces); }
  /** While there is time: the pieces for the phone held the other way, so that they stand there at once when it is turned. */
  ahead() {
    const l = this.second, { screen: s } = this, busy = () => s.batch || s.before?.left; if (this.lean || !s.pieces || busy() || this.hold) return; /* In the menus first what lies behind the title. */ if (!this.on) s.ahead(s.pieces); if (!l || busy()) return; let p = this.sets.find(q => q.suits(...l)); if (!p) this.sets.push(p = new Pieces(this, ...l)); s.ahead(p, this.on ? p.board : p.all); return true;
  }
  /** While a game runs the title's pictures are given back. */
  tidy() { if (this.on && !this.screen.before?.left) for (const p of this.sets || []) p.title.rest(this.pen); }
  /** For another size of the screen. */
  resize(scale) { this.scale = scale; const f = this.base ? this.base.k : 1; this.art.resize(scale * f); this.screen.resize(scale); this.field.resize(scale * Math.max(1, f)); this.dirty = this.stale = true; if (this.on) this.hold = performance.now(); }
  /** From a point of the screen's square to one of the original's stage. A finger that began on one part stays with it. */
  where(X, Y, begins) {
    const g = this.screen.pieces; if (g) return this.wherePiece(g, X, Y, begins); if (!this.apart) return [X, Y]; const to = p => [(X - p.x) / p.k, (Y - p.y) / p.k], inside = p => { if (p.hide) return false; if (p === this.at.field) return !p.window || X >= p.window[0] && Y >= p.window[1] && X < p.window[2] && Y < p.window[3]; const [x, y] = to(p), b = p.box; return x >= b[0] && y >= b[1] && x < b[2] && y < b[3]; };
    if (begins) this.held2 = this.screen.at('areyousure').frame > 1 ? this.at.windows : this.places.find(p => p !== this.at.windows && p !== this.at.side && p !== this.at.field && inside(p)) || this.at.field;
    /* A tower drawn out of its button goes over the field. */ else if (this.held2 !== this.at.field && this.r.hud(Rules.TOOL) >= 0 && !inside(this.held2)) this.held2 = this.at.field; return to(this.held2);
  }
  /** The same among the pieces. A tower in hand is put down where a tap meets the field; when the finger stays or moves it rises above the finger, so that it can be seen, and is put down where it is seen. */
  wherePiece(g, X, Y, begins) {
    const f = this.at.field, { scale: s, top0, left0 } = this.pen, px = left0 + X * this.scale, py = top0 + Y * this.scale, w = f.window, on = X >= w[0] && Y >= w[1] && X < w[2] && Y < w[3]; if (begins) { this.held2 = this.screen.at('areyousure').frame > 1 ? this.at.windows : on ? f : null; const hit = this.held2 ? null : g.find(px, py); this.piece = hit?.[0] || null; this.target = hit?.[1] || null; }
    else if (this.held2 !== f && this.r.hud(Rules.TOOL) >= 0 && on) { this.held2 = f; this.piece = null; } if (this.held2 === this.at.windows) return this.screen.local('areyousure', X, Y); if (this.piece) { if (!begins) this.target = g.find(px, py)?.[1] || null; return g.back(this.piece, px, py); } if (this.held2 !== f) return [-999, -999]; let x = X, y = Y; if (this.r.hud(Rules.TOOL) >= 0) [x, y] = this.risen(g, X, Y, begins); return [(x - f.x) / f.k, (y - f.y) / f.k];
  }
  /** Where the tower in hand stands while the finger is at X, Y. */
  risen(g, X, Y, begins) {
    const now = performance.now(), one = g.z / this.scale; let c = this.carry; if (begins || !c) c = this.carry = { X, Y, dx: 0, dy: 0, since: now, up: begins ? 0 : now }; this.finger = [X, Y]; if (!c.up) { if (Math.hypot(X - c.X, Y - c.Y) < Pieces.SLIP * one && now - c.since < Pieces.REST) return [c.X, c.Y]; c.up = now; c.dx = c.X - X; c.dy = c.Y - Y; }
    const t = Math.min(1, (now - c.up) / Pieces.RISE), k = t * t * (3 - 2 * t); c.done = t === 1; return [X + c.dx * (1 - k), Y + c.dy * (1 - k) - Pieces.LIFT * one * k];
  }
  /** Two fingers on the field: it follows both. `a`, `b`: their points; the first call of a gesture has `begins`. Says whether the field takes them. */
  pinch(a, b, begins) {
    const f = this.at.field, far = Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), X = (a[0] + b[0]) / 2, Y = (a[1] + b[1]) / 2; if (begins) { if (!this.apart || !(f.most > 1)) return false; for (const q of [a, b]) { this.where(...q, true); if (this.screen.pieces && this.piece) return false; if (this.held2 !== f) return false; } this.pinched = { far, k: f.k, x: (X - f.x) / f.k, y: (Y - f.y) / f.k }; return true; } if (!this.pinched) return false;
    const p = this.pinched; this.view(Math.min(f.most, Math.max(1, p.k * far / p.far / this.base.k)) * this.base.k, X, Y, p.x, p.y); return true;
  }
  /** Shows the field k times as large with its point x, y at X, Y of the screen, as far as no gap opens. */
  view(k, X, Y, x, y) { const f = this.at.field, w = f.window || [this.base.x, this.base.y, this.base.x + 540 * this.base.k, this.base.y + 540 * this.base.k], fit = (at, lo, hi, base) => { const size = 540 * k; return size <= hi - lo ? Math.min(Math.max(at, Math.min(lo, base)), Math.max(hi - size, base)) : Math.min(lo, Math.max(hi - size, at)); }; f.k = k; f.x = fit(X - x * k, w[0], w[2], this.base.x); f.y = fit(Y - y * k, w[1], w[3], this.base.y); if (k === this.base.k) { f.x = this.base.x; f.y = this.base.y; } this.stale = true; }
  /** What of the field shows, in its own units. */
  shows() { const f = this.at.field, { canvas, left0: l, top0: t, scale0: s } = this.pen, w = f.window || [-l / s, -t / s, (canvas.width - l) / s, (canvas.height - t) / s]; return [(w[0] - f.x) / f.k, (w[1] - f.y) / f.k, (w[2] - f.x) / f.k, (w[3] - f.y) / f.k]; }
  /** The button under the finger, or the nearest one that it just missed. */
  under(x, y) {
    if (this.screen.pieces && this.held2 !== this.at.windows) return this.piece ? this.target || 'wall' : this.held2 ? null : 'wall';
    if (this.apart && this.held2 === this.at.field && this.r.hud(Rules.MODE) !== 1) return null; const n = this.screen.hit(x, y, this.names); if (n && n !== 'wall' || this.screen.at('areyousure').frame > 1) return n; const sandbox = this.r.hud(Rules.MODE) === 1 && this.r.hud(Rules.TOOL) < 0; if (!(x > 540 || y > 540 || sandbox && y < 44)) return n; let best = n, near = 9;
    for (const m of this.names) { const p = this.screen.part(m.split('.')[0]); if (!p || p.movie.hide || p.free || p.place.hide || this.apart && p.place !== this.held2) continue; const b = this.screen.place(m); if (!b) continue; /* The phone keeps the first points at the top for itself, so the row there can be hit further down. */ const low = m.startsWith('sandboxui') ? 20 : 0, d = Math.hypot(Math.max(b[0] - x, x - b[2], 0), Math.max(b[1] - y, y - b[3] - low, 0)); if (d < near) { near = d; best = m; } } return best;
  }
  // ---- fingers: a touch is the mouse with its button held; the mouse stays where it was lifted ----
  mouse(x, y) { this.stale = true; this.fingerX = x; this.fingerY = y; this.x.mouse(x, y); this.moveTool(); }
  touch(X, Y) {
    if (this.hold && !this.bare) return; /* Two touches may come within one picture: the second one must know what the first one did. */ if (this.on && this.stale) this.news(); this.carry = null; const [x, y] = this.where(X, Y, true); this.touching = true; this.mouse(x, y); const n = this.down = this.under(x, y); this.hover(n); this.began = null; /* The button of the tower in hand puts it away only when let go: the finger may also draw the tower out again. */ this.inHand = !!n && this.tools.has(n) && this.r.hud(Rules.TOOL) === this.tools.get(n); if (n) { this.press(n, true); if (!this.inHand) this.act(n, true); return; } if (x > 540 || y > 540) return;
    if (this.r.hud(Rules.TOOL) < 0 && !this.r.hud(Rules.AIMING)) { const id = this.towerAt(x, y); if (id >= 0) { this.x.select(id); return; } this.x.deselect(); return; } this.began = 'field';
  }
  move(X, Y) {
    if (!this.touching) return; const [x, y] = this.where(X, Y); this.mouse(x, y); if (!this.down) return; if (this.tools.has(this.down) && this.r.hud(Rules.TOOL) >= 0) { if (x < 540 && y < 540) { this.hover(null); this.down = null; this.began = 'drag'; } return; } /* From the ground beside the field onto it. */ if (this.down === 'wall' && this.screen.pieces && this.held2 === this.at.field && this.r.hud(Rules.TOOL) >= 0) { this.down = null; this.began = 'field'; return; } this.press(this.down, this.under(x, y) === this.down);
  }
  lift() {
    if (!this.touching) return; if (this.on && this.stale) this.news(); this.stale = true; const n = this.down, began = this.began, x = this.fingerX, y = this.fingerY; this.touching = false; this.carry = null; this.down = this.began = null; /* As in the original: the description goes with the finger. */ this.hover(null); if (n) { this.press(n, false); if (this.under(x, y) === n) this.act(n, this.inHand); this.inHand = false; }
    else if (began && x <= 540 && y <= 540) this.x.click(x, y); else if (began === 'drag') this.x.tool(-1); this.moveTool();
  }
  /** Taken away by the phone: nothing happens. */
  lost() { this.stale = true; if (this.down) this.press(this.down, false); this.down = this.began = this.carry = null; this.touching = false; this.hover(null); this.moveTool(); }
  /** The uppermost tower under the point. */
  towerAt(x, y) { const { r } = this, { f } = r; let near = -1; for (let i = 0, o = r.towers; i < r.nTowers; i++, o += 32) { const w = this.field.towers.get(f[o]); if (!w) continue; const b = this.shape(w.movie), dx = x - f[o + 2], dy = y - f[o + 3], a = -f[o + 4] * Math.PI / 180, X = Math.cos(a) * dx - Math.sin(a) * dy, Y = Math.sin(a) * dx + Math.cos(a) * dy; if (X >= b[0] && X <= b[1] && Y >= b[2] && Y <= b[3]) near = f[o]; } return near; }
  /** Box of what is to be seen of a tower while it stands still. */
  shape(m) { const all = this.shapes ||= new Map(), k = m.id * 1000 + m.frame; let b = all.get(k); if (!b) { b = null; for (const c of this.game.part(m.id).frames[m.frame - 1]) if (!Art.UNSEEN.has(c.name) && c.name !== 'moneygain' && !(m.id === this.game.id('MonkeyAce'))) { const q = Tracks.pixels(Tracks.box(this.game, c.id, c.m)); if (q) b = b ? [Math.min(b[0], q[0]), Math.max(b[1], q[1]), Math.min(b[2], q[2]), Math.max(b[3], q[3])] : q; } all.set(k, b ||= [-22, 22, -22, 22]); } return b; }
  /** Buttons light up under the finger. */
  press(n, on) { const m = n !== 'wall' && n !== 'close' && this.screen.at(n); if (m && this.game.part(m.id)?.button) m.anew(on ? 3 : 1); else if (n === 'toweroptions.sellTowerBtn') m.halt(on ? 2 : 1); }
  hover(n) { if (n === this.over) return; if (this.screen.pieces && this.r.hud(Rules.TOOL) >= 0 && !this.tools.has(n)) { this.over = n; return; } this.over = n; const i = this.tools.get(n); if (i !== undefined && this.x.tool_state(i)) this.info(i); else this.screen.show('towerinfo', false); }
  /** Some buttons of the original answer when pressed, the others when let go. */
  act(n, pressed) {
    if (n === 'wall') return; if (n === 'close') { if (!pressed) this.x.deselect(); return; } const { x, hooks } = this, chosen = this.r.hud(Rules.CHOSEN), last = n.split('.').at(-1), i = this.tools.get(n); if (i !== undefined) { if (pressed && x.tool_state(i) === 2) x.tool(i); return; } if (pressed !== Play.AT_ONCE.has(last)) return;
    if (/^upgrade[1-4]$/.test(last)) { const o = this.find(chosen); if (o >= 0 && this.r.f[o + 5] === last[7] - 1) x.upgrade(chosen); return; } if (/^ai_/.test(last)) return void x.target(chosen, Play.TARGETS.indexOf(last.slice(3))); if (/^send/.test(last)) return void x.send(1 + this.rows.indexOf(n));
    switch (last) { case 'startrnd_btn': x.start_round(); break; case 'fastforwardbtn': x.toggle_ff(); break; case 'endgamebtn': x.deselect(); this.screen.at('areyousure').go('active_'); if (this.screen.pieces && !this.lean) { this.screen.early(); this.screen.ahead(this.screen.pieces, this.screen.pieces.title.items); } else this.screen.warm('spinintro'); this.screen.warm('mainmenu', 'chooseDiffBox'); break; case 'confirmquit': this.close(); hooks.leave?.(); break; case 'cancelquit': this.screen.at('areyousure').halt(1); break; case 'cancelbuybtn': x.tool(-1); break; case 'sellTowerBtn': x.sell(chosen); break; case 'monkeystormbtn': x.storm(); break; case 'sndbtn': hooks.mute?.(); break; case 'musbtn': hooks.quiet?.(); break; case 'savegame_btn': hooks.save?.(); }
  }
  // ---- clock ----
  /** One step of the rules and of all clips. */
  step() { this.stale = true; if (!this.on || this.hold) return; this.x.step(); this.field.step(); const l = this.slide; if (l) { l.at = Math.min(1, l.at + 1 / 17.5); const k = 1 - (1 - l.at) ** 2; this.screen.at('toweroptions.upgrade_group').x = l.from + (l.to - l.from) * k; if (l.at === 1) this.slide = null; } this.screen.step(); }
  events() {
    const { r } = this; for (let i = 0, o = r.eventsAt; i < r.nEvents; i++, o += 4) { const k = r.f[o], a = r.f[o + 1], b = r.f[o + 2]; if (k === 2) this.say(`Round ${a} passed. ${b} money awarded. \n${Names.hint(this.game, a, r.hud(Rules.LAST))}`); else if (k === 6) this.say(a === 1 ? 'not enough money.' : Names.text(this.game, 'You can only ever have 1')); else if (k === 3) this.screen.at('output.myrank_mc').go(2); if (k === 4 || k === 5) this.screen.warm('mainmenu', 'chooseDiffBox'); this.hooks.event?.(k, a, b, r.f[o + 3]); }
  }
  /** The rules' present state. What has happened is told here, once: reading it takes it away from the rules. */
  news() { this.r.read(); this.events(); if (this.on) this.numbers(); }
  /** One picture. `t`: how far between the last two steps. `over`: draws what lies above, in the stage's units, before the picture is finished. */
  draw(left, top, scale, t, over) {
    if (!this.on && performance.now() > (this.look || 0)) { this.look = performance.now() + 250; this.ahead(); }
    if (this.on && !this.hold && this.prepared !== this.opening && performance.now() - this.opening > 500) { /* Again and again until there was time for it. */ if (this.ahead() || this.lean || !this.second || !this.screen.pieces) this.prepared = this.opening; } if (this.on && !this.hold && !this.screen.stormy && performance.now() - this.opening > 400) this.screen.storm(); if (this.touching && this.carry && !this.carry.done) this.move(...this.finger); const { pen, screen, field, art, brush, r } = this; if (this.stale) { this.stale = false; this.dirty = true; if (this.on) { this.news(); if (this.on) { field.sync(r); field.needs(r); } } } if (this.dirty && !screen.batch) { this.dirty = false; screen.refresh(); }
    // A game that opens stands still, with the last picture left on the screen, until all its pictures lie ready.
    const seen = pen.canvas.width * 1e5 + pen.canvas.height, turned = this.seen && this.seen !== seen; this.seen = seen;
    if (this.hold || !screen.shown) { /* Turned: first a picture, then the work. */ if (!turned) { art.work(8); brush.take(8); } if (brush.made !== this.made) { this.made = brush.made; this.moving = performance.now(); } const { width: W, height: H } = pen.canvas, wait = this.hold && (performance.now() - Math.max(this.hold, this.moving) < 3000 && !(this.on ? art.ready && field.ready && !screen.batch && !this.dirty : screen.commits !== this.leftAt)) || !screen.shown || !field.ground; /* Turning the phone wipes the last picture away: then what is ready shows at once, and fingers count. */ if (turned || this.size && this.size !== W * 1e5 + H) this.bare = screen.piecemeal = true; if (wait && !(this.bare && field.ground)) return; if (!wait) { this.bare = screen.piecemeal = false; this.held = performance.now() - this.hold; this.hold = 0; this.opening = performance.now(); art.tidy(); } } else { brush.take(2); art.work(1); } pen.begin(left, top, scale, t); const f = this.at.field, wide = this.apart ? this.shows() : null; const g = screen.pieces; /* Nothing shows through the title. */ if (g?.title.on) { pen.clip(); g.title.draw(pen); pen.flush(); this.size = pen.canvas.width * 1e5 + pen.canvas.height; return; } if (g) { pen.clip(); g.ground(field); g.draw(); } pen.place(f); if (wide) { pen.clip(wide[0], wide[1], wide[2] - wide[0], wide[3] - wide[1]); field.drawBeyond(wide, f.beyond); if (!f.beyond) field.drawBeyond(wide.map((v, i) => i < 2 ? Math.max(0, v) : Math.min(540, v)), 1); } else { pen.clip(0, 0, 640, 640); field.drawGround(); }
    if (this.on) { field.drawBullets(r); field.drawBloons(r, wide); } if (wide) { if (this.on) field.drawTowers(r, t); pen.clip(); } screen.draw(false, t); if (this.on && !wide) { pen.place(f); field.drawTowers(r, t); } screen.draw(true, t); pen.place({ x: 0, y: 0, k: 1 }); over?.(); pen.flush(); this.size = pen.canvas.width * 1e5 + pen.canvas.height;
  }
}
/** The parts of the screen, each with the box it has on the original's stage and the names of its clips. `arrange` moves them; as they stand here it is the original. */
Play.PLACES = [
  { name: 'money', box: [523, 0, 640, 83], x: 0, y: 0, k: 1, parts: /^roundinfo_mc$/ },
  { name: 'towers', box: [538, 82, 640, 412], x: 0, y: 0, k: 1, parts: /^(\w+towerbtn|(boomerang|supermonkey|beacon|pineapple|spikes|glue|spikefactory)btn)$/ },
  { name: 'game', box: [538, 412, 640, 477], x: 0, y: 0, k: 1, parts: /^(endgamebtn|savegame_btn)$/ },
  { name: 'go', box: [538, 477, 640, 540], x: 0, y: 0, k: 1, parts: /^(startrnd_btn|fastforwardbtn)$/ },
  { name: 'panel', box: [0, 538, 640, 640], x: 0, y: 0, k: 1, parts: /^(output|toweroptions|towerinfo)$/ },
  { name: 'side', box: [539, 0, 640, 540], x: 0, y: 0, k: 1, parts: /^-914$/ },
  { name: 'windows', box: [0, 0, 640, 640], x: 0, y: 0, k: 1, parts: /^$/ },
  { name: 'field', box: [0, 0, 540, 540], x: 0, y: 0, k: 1, most: 1, parts: /^(towerplace|mortaraim_mc|monkeystorm|sandboxui)$/ },
];
Play.TARGETS = ['first', 'last', 'high', 'low'];
Play.SEND = ['reds', 'blues', 'greens', 'yellows', 'pinks', 'blacks', 'whites', 'leads', 'zebras', 'rainbows', 'camos', 'ceramics', 'moabs', 'bfbs'];
Play.BUTTONS = ['startrnd_btn', 'fastforwardbtn', 'endgamebtn', 'savegame_btn', 'output.cancelbuybtn', 'output.sndbtn', 'output.musbtn', 'areyousure.#3.confirmquit', 'areyousure.#3.cancelquit', 'toweroptions.sellTowerBtn', ...[1, 2, 3, 4].map(i => 'toweroptions.upgrade_group.upgrade' + i), 'toweroptions.upgrade_group.monkeystormbtn', 'toweroptions.upgrade_group.upgrade4lock', ...Play.TARGETS.map(a => 'toweroptions.targpriority.ai_' + a)];
Play.AT_ONCE = new Set(['startrnd_btn', 'savegame_btn', 'endgamebtn', 'cancelbuybtn', 'sellTowerBtn', 'upgrade1', 'upgrade2', 'upgrade3', 'upgrade4', 'monkeystormbtn']);
