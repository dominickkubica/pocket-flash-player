// The menus around a game, all drawn from the player's own file: village, choose game, tracks, game mode, extreme tracks, questions, and the curtain while a game loads. Rules and words as in the original (gui.mainMenu.*).
// Own canvas above the match; while it is open it takes all touches. Every picture is painted once at the screen's own pixels and kept. Accounts, scores and missions of the day are gone: their buttons light up and do nothing.
'use strict';
class Menus {
  constructor(app) {
    this.app = app; this.profile = app.profile; this.sound = app.sound; this.tracks = app.cards.tracks.filter(t => t.listed); this.page = 0; this.views = []; this.pictures = new Map(); this.clock = 0; this.open = true; this.ticks = 0; this.held = null; this.options = { reverse: false, fast: false };
    const c = this.canvas = document.createElement('canvas'); c.id = 'menus'; c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:10;touch-action:none'; document.body.append(c); this.g = c.getContext('2d'); this.fingers(); this.size(); this.home(); const step = now => { requestAnimationFrame(step); this.frame(now); }; requestAnimationFrame(step);
  }
  // ---- going about ----
  /** Back to the village; `where`: 'tracks' opens the tracks over it. */
  home(where) { this.canvas.style.display = ''; this.open = true; this.over = false; this.curtain = null; this.views = [{ name: 'village' }]; if (where === 'tracks') this.views.push({ name: 'tracks', t: 14 }); this.sound?.music('assets.music.Jazz'); this.fresh(); }
  get view() { return this.views.at(-1); }
  /** A window comes down over what is there, as the original's planks do. */
  show(name, more = {}) { this.views.push({ name, t: 0, ...more }); this.fresh(); }
  back() { const v = this.view; if (v.t === undefined || v.leaving) return; v.leaving = true; v.t = 0; this.stale = true; }
  fresh() { for (const v of this.views) v.items = null; this.stale = true; }
  /** Starts a game behind the "Loading..." curtain. */
  async begin(what) {
    if (this.curtain) return; this.curtain = { t: 0 }; this.stale = true; if (what.duo) this.curtain.word = this.app.cards.duo.waits; const shut = new Promise(r => this.curtain.shut = r), curtain = this.curtain; await shut; this.views = [];
    try { await this.app.play(what); } catch (e) { console.error('play: ' + (e.stack || e)); this.home(); return; } this.canvas.style.background = 'none'; curtain.up = true; curtain.t = 0; curtain.end = () => { this.curtain = null; if (what.duo) { this.shut(); return this.app.match.welcome(); } if (what.load || what.mode === 3 || this.profile.rank() < Profile.RENTS) return this.shut(); this.over = true; this.app.match.hush(true); this.show('rental'); };
  }
  /** The field has the screen to itself. */
  shut() { this.open = this.over = false; this.canvas.style.display = 'none'; this.drop(); this.hands?.(); }
  /** Menus over the standing field. */
  above() { this.views = []; this.canvas.style.display = ''; this.canvas.style.background = 'none'; this.open = this.over = true; }
  start(mode) { const { track } = this.view, { reverse, fast } = this.options; if (track.fee > 0 && !this.profile.enter(track.id)) return; this.begin({ track: track.id, mode, reverse, fast: fast && !track.fee && this.profile.data.fastTrack }); }
  stored() { return this.profile.left() || this.profile.saved(); }

  // ---- what each screen holds: { id, at: [x, y, k], state, tap, box } lowest first ----
  label(id, name) { return this.app.game.part(id).labels?.[name] || 1; }
  /** Something of a clip as the file has it: its place within that clip. */
  child(id, name) { const f = this.app.game.part(id).frames[0]; return f.find(c => c.name === name); }
  /** A button. `off`: greyed and without function. */
  button(key, id, at, tap, state = {}, off = false, more = {}) { const on = this.held?.key === key && this.held.on, base = state.checked ? 'Checked' : ''; return { key, id, at, tap, off, state: { ...state, frame: off ? this.label(id, 'Invalid') : on ? this.label(id, 'Over' + base) : this.label(id, 'Out' + base) }, ...more }; }
  /** A button inside a window at the original's place. */
  inside(panel, name, [x, y, k], tap, state, off, more) { const c = this.child(panel, name); return this.button(name, c.id, [x + c.m[4] / 20 * k, y + c.m[5] / 20 * k, k * c.m[0]], tap, state, off, more); }
  /** A window's own picture without the named parts, which come as things of their own. */
  bare(id, more = {}) { const kids = {}; for (const c of this.app.game.part(id).frames[0]) if (c.name) kids[c.name] = { hide: true }; return { frame: 1, kids: { ...kids, ...more } }; }
  things(v) { const f = this['in' + v.name[0].toUpperCase() + v.name.slice(1)]; return f.call(this, v); }

  inVillage() {
    const { w, h } = this, p = MenusLayout.village(w, h, this.edges), k = p.k, l = [], none = {}, V = Menus.VILLAGE; for (const c of this.app.game.part(V).frames[0]) if (c.name) none[c.name] = { hide: true };
    if (p.sky) l.push({ id: Menus.OPENING, at: [p.sky.x, p.sky.y, k], state: { frame: 281, kids: { monkey_mc: { hide: true }, miniAward: { hide: true }, miniTitle: { hide: true }, moreGames_btn: { hide: true } } }, big: true, cut: [0, 0, w, p.top + 60 * k] });
    for (const q of p.land) l.push({ id: V, at: [q.x + 400 * k, q.y + 300 * k, k], state: { frame: 1, kids: none }, flip: q.flip, land: true, side: q.x, big: true });
    const [ox, oy] = [p.land[0].x + 400 * k, p.land[0].y + 300 * k], put = (name, tap, state) => { const c = this.child(V, name); if (c) l.push(this.button(name, c.id, [ox + c.m[4] / 20 * k, oy + c.m[5] / 20 * k, k * c.m[0]], tap, state)); };
    put('premiumButton', () => this.show('premium')); const s = this.child(V, 'specialtyBuildings'), sp = this.profile.data.special, own = this.profile.specialty(); l.push({ id: s.id, at: [ox + s.m[4] / 20 * k, oy + s.m[5] / 20 * k, k], state: { frame: this.label(s.id, own ? own.id : sp.land ? 'EmptyLand' : 'LandForSale') }, key: 'special', tap: () => this.show('special') });
    put('shopButton', () => this.show('shop'), { kids: this.without(this.child(V, 'shopButton').id, [4018, 4022]) }); put('coopButton', () => this.show('coop')); const ch = this.profile.chest(), co = this.opened; put('chest', () => this.openChest(), { kids: { chest_ico: { frame: co ? Math.min(co.last, co.frame) : ch.ready ? 1 : this.label(this.child(4074, 'chest_ico')?.id || 4074, 'open'), kids: { days_txt: { text: 'Days In A Row: ' + ch.days }, multiplier_txt: { text: 'x' + ch.times }, money_mc: co ? { kids: { money_txt: { text: '$' + co.base }, multiplier_txt: { text: 'x' + co.times } } } : { hide: true } } } } }); l.push(this.button('towersButton', Menus.TOWERS, this.under(V, Menus.TOWERS, ox, oy, k), () => this.show('towers'))); put('playButton', () => this.show('kind')); this.corner(l, p); return l;
  }
  /** Children without a name that the original keeps off its stage. */
  without(id, ids) { return Object.fromEntries(this.app.game.part(id).frames[0].filter(c => ids.includes(c.id)).map(c => [c.depth, { hide: true }])); }
  /** Place of an unnamed child. */
  under(panel, id, x, y, k) { const c = this.app.game.part(panel).frames[0].find(c => c.id === id); return c ? [x + c.m[4] / 20 * k, y + c.m[5] / 20 * k, k * c.m[0]] : [x, y, k]; }
  /** `more`: given only by the player this game may stand in; its list is behind the original's "More Games" button. */
  corner(l, p) {
    if (this.more) l.push(this.button('more', 3604, p.more, () => this.more(), {}, false, { roomy: 8 }));
    const pr = this.profile, heard = this.sound?.on ?? pr.sound, tune = this.sound?.playing ?? pr.music; l.push({ id: 4817, at: p.rank, state: { frame: 1, kids: { label_txt: { text: String(pr.rank()) } } } }, { id: 4820, at: p.money, state: { frame: 1, kids: { label_txt: { text: '$' + pr.money } } } });
    l.push({ key: 'sound', id: 4153, at: p.sound, state: { frame: 1, kids: { effectsOff: { hide: heard }, effectsOn: { hide: !heard } } }, tap: () => { this.sound?.toggle(); this.fresh(); }, box: [0, 0, 34, 34] }, { key: 'music', id: 4158, at: p.music, state: { frame: 1, kids: { effectsOff: { hide: tune }, effectsOn: { hide: !tune } } }, tap: () => { this.sound?.toggleMusic(); this.fresh(); }, box: [0, 0, 34, 34] });
  }
  /** Once a day, as the original gave it to those who came every day. */
  openChest() { const got = this.profile.openChest(); if (!got) return; const id = this.child(4074, 'chest_ico')?.id, part = id && this.app.game.part(id); this.opened = { ...got, frame: id ? this.label(id, 'open') : 1, last: part?.frames.length || 1, wait: 105 }; this.sound?.play('assets.sounds.Chest'); this.fresh(); }
  inKind() {
    const P = 4641, at = MenusLayout.board(this.w, this.h, this.edges, [100, 55, 700, 545]), l = [{ id: P, at, state: this.bare(P), wall: true, big: true }], none = !this.stored();
    l.push(this.inside(P, 'regularGame_btn', at, () => this.show('tracks')), this.inside(P, 'loadGame_btn', at, () => this.begin({ load: this.stored() }), {}, none), this.inside(P, 'dailyChallenge_btn', at, () => {}), this.inside(P, 'special_btn', at, () => {}), this.inside(P, 'close_btn', at, () => this.back())); return l;
  }
  inTracks(v) {
    const { w, h } = this, duo = v.name === 'coopTracks', all = duo ? this.duoTracks() : this.tracks, turn = duo ? 'duoPage' : 'page', page = this[turn] ||= 0, p = MenusLayout.tracks(w, h, this.edges), q = MenusLayout.planks(w, h), l = [{ id: 4356, at: [q.x, q.y, q.sx], tall: q.sy / q.sx, state: { frame: 1 }, big: true, wall: true }], pages = Math.ceil(all.length / 6), rank = this.profile.rank();
    l.push({ id: duo ? 4293 : 4416, at: duo && h > w ? [p.title[0], p.title[1] + 6, p.title[2] * .84] : p.title, state: {}, middle: true });
    for (let i = 0; i < 6; i++) {
      const t = all[page * 6 + i]; if (!t) continue; const shut = !duo && rank < t.rank, m = n => ({ frame: this.profile.hasMedal(t.id, n, duo) ? 10 : 1 }), grey = [1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 3, 0].map(v => v / 3), map = this.app.game.id(t.map);
      l.push(this.button('map' + i, 4292, p.maps[i], () => duo ? this.show('coopMode', { track: t }) : this.show(t.fee > 0 ? 'extreme' : 'mode', { track: t }), { kids: { newBorder_mc: { hide: !t.fresh }, lock_mc: { hide: !shut, kids: { rank_txt: { text: String(t.rank) } } }, container: { frame: 1, more: map ? [{ id: map, m: [232 / 700, 0, 0, 232 / 700, 0, 0], state: { frame: 1 } }] : [], effects: shut ? [{ kind: 6, matrix: grey }] : [] }, bronze_mc: m(0), silver_mc: m(1), gold_mc: m(2), reverse_mc: { frame: this.profile.hasReverse(t.id, duo) ? 10 : 1 }, dificulty_mc: { frame: t.difficulty } } }, shut, { turn: p.lean[i], box: [0, 24, 232, 198] }));
    }
    l.push(this.button('prev', 4298, p.prev, () => { this[turn]--; this.fresh(); }, {}, !page, { roomy: 14 }), this.button('next', 4303, p.next, () => { this[turn]++; this.fresh(); }, {}, page >= pages - 1, { roomy: 14 }), ...duo ? [] : [this.button('load', 4426, p.load, () => this.begin({ load: this.stored() }), {}, !this.stored())], this.button('close', 4305, p.close, () => this.back(), {}, false, { roomy: 10 })); return l;
  }
  modeBoard(P, v) { const at = MenusLayout.board(this.w, this.h, this.edges, [88, 12, 716, 592]); return [at, [{ id: P, at, state: this.bare(P, P === 4485 ? { cost_txt: { text: `$${v.track.fee} per attempt` } } : {}), wall: true, big: true }]]; }
  tick(P, name, at, option) { const on = this.options[option]; return this.inside(P, name, at, () => { this.options[option] = !on; this.fresh(); }, { checked: on }, false, { roomy: 8 }); }
  inMode(v) {
    const P = 4454, [at, l] = this.modeBoard(P, v), pr = this.profile, rank = pr.rank(), lock = n => ({ kids: { lock_mc: { hide: rank >= n, kids: { rank_txt: { text: String(n) } } } } });
    ['easy_btn', 'medium_btn', 'hard_btn'].forEach((n, i) => l.push(this.inside(P, n, at, () => this.start(i), { kids: { reward_txt: { text: '$' + pr.reward(v.track.id, i) }, strike_mc: { hide: true } } })));
    for (const [n, m, r] of [['sandbox_btn', 3, 25], ['deflation_btn', 4, 39], ['apopalypse_btn', 5, 31]]) l.push(this.inside(P, n, at, () => this.start(m), lock(r), rank < r));
    l.push(this.tick(P, 'reverse_check_btn', at, 'reverse')); if (pr.data.fastTrack) l.push(this.tick(P, 'fasttrack_check_btn', at, 'fast')); else l.push(this.inside(P, 'fasttrack_lock', at, () => { if (pr.money >= Profile.FAST) this.show('ask', { text: `Purchase the 'Fast-Track' option for $${Profile.FAST} Monkey Money?`, yes: () => pr.buyFastTrack() }); }, { kids: { cost_txt: { text: '$' + Profile.FAST }, name_txt: { text: 'Fast-Track' } } }));
    l.push(this.inside(P, 'close_btn', at, () => this.back(), {}, false, { roomy: 8 })); return l;
  }
  inExtreme(v) {
    const P = 4485, [at, l] = this.modeBoard(P, v), gone = { hide: true }; ['easy_btn', 'medium_btn', 'hard_btn'].forEach((n, i) => l.push(this.inside(P, n, at, () => this.start(i), { kids: { xp_txt: { text: 'XP ' + v.track.xp[i] }, awesome_icon: gone, awesome_txt: gone } }, this.profile.money < v.track.fee)));
    l.push(this.tick(P, 'reverse_check_btn', at, 'reverse'), this.inside(P, 'close_btn', at, () => this.back(), {}, false, { roomy: 8 })); return l;
  }
  inAsk(v) { const P = 4855, at = MenusLayout.board(this.w, this.h, this.edges, [-40, -40, 470, 260], 1); return [{ id: P, at, state: this.bare(P, { msg_txt: { text: v.text } }), wall: true }, this.inside(P, 'yes_btn', at, () => { v.yes(); this.back(); this.fresh(); }), this.inside(P, 'no_btn', at, () => { v.no?.(); this.back(); })]; }

  // ---- pictures ----
  /** The painted picture of a thing: { canvas, x, y } or null until it is there; meanwhile the one shown before stays. */
  picture(e) {
    const k = e.at[2] * this.dpr, m = [k, 0, 0, k * (e.tall || 1), 0, 0]; if (e.turn) { const a = e.turn * Math.PI / 180, c = Math.cos(a) * k, s = Math.sin(a) * k, X = 116, Y = 96; m.splice(0, 6, c, s, -s, c, X * k - (X * c - Y * s), Y * k - (X * s + Y * c)); }
    if (e.stand) m.splice(0, 4, 0, -k, k, 0); const key = `${e.id} ${e.big ? Math.round(e.at[1]) + '-' + (e.land ? '' : Math.round(e.at[0])) : ''} ${m.map(v => v.toFixed(3))} ${JSON.stringify(e.state)}`, had = this.pictures.get(key); if (had) { had.used = this.ticks; return had.canvas ? had : had.empty ? Menus.NOTHING : null; } const p = { used: this.ticks, canvas: null }; this.pictures.set(key, p);
    const job = { id: e.id, state: e.state, m, one: k }; if (e.big) { job.sheet = true; const x = Math.round(e.at[0] * this.dpr), y = Math.round(e.at[1] * this.dpr), [l, t, w, h] = e.land ? [e.at[0] - 400 * e.at[2], 0, 800 * e.at[2], this.h] : [0, 0, this.w, this.h]; job.see = [Math.floor(l * this.dpr) - x, Math.floor(t * this.dpr) - y, Math.ceil((l + w) * this.dpr) - x, Math.ceil((t + h) * this.dpr) - y]; }
    this.app.brush.ask(job, 1, r => { this.stale = true; if (!r.bitmap) { p.empty = true; return; } p.canvas = Menus.plain(r.bitmap); p.x = r.box[0]; p.y = r.box[1]; p.box = [r.box[0], r.box[1], r.box[2], r.box[3]]; if (e.id === Menus.OPENING) { const d = p.canvas.getContext('2d').getImageData(p.canvas.width >> 1, 2, 1, 1).data; this.sky = `rgb(${d[0]},${d[1]},${d[2]})`; } this.stale = true; }); return null;
  }
  /** The painter gives premultiplied pixels; a 2D canvas wants them plain. */
  static plain({ width, height, data }) { const c = document.createElement('canvas'); c.width = width; c.height = height; const g = c.getContext('2d'), o = g.createImageData(width, height), d = o.data; for (let i = 0; i < d.length; i += 4) { const a = data[i + 3]; if (a === 255) { d[i] = data[i]; d[i + 1] = data[i + 1]; d[i + 2] = data[i + 2]; } else if (a) { const q = 255 / a; d[i] = data[i] * q; d[i + 1] = data[i + 1] * q; d[i + 2] = data[i + 2] * q; } d[i + 3] = a; } g.putImageData(o, 0, 0); return c; }
  drop() { for (const p of this.pictures.values()) if (p.canvas) p.canvas.width = 0; this.pictures.clear(); this.canvas.width = this.canvas.height = 1; this.w = 0; }
  size() { const c = this.canvas, d = devicePixelRatio || 1, w = innerWidth, h = innerHeight, e = Main.free(); if (w === this.w && h === this.h && d === this.dpr && String(e) === String(this.edges)) return; this.w = w; this.h = h; this.dpr = d; this.edges = e; c.width = Math.round(w * d); c.height = Math.round(h * d); this.shown = new Map(); this.fresh(); }
  /** Draws a view; false while something of it is still being painted. */
  draw(v, dy = 0) {
    const { g, dpr } = this; let all = true; v.items ||= this.things(v); for (const [i, e] of v.items.entries()) {
      if (e.rect) { const [x, y, w, h] = e.rect.map((n, j) => Math.round((n + (j === 1 ? dy : 0)) * dpr)), q = Math.max(2, dpr); g.fillStyle = '#3b463b'; g.fillRect(x, y, w, h); g.fillStyle = '#2c342d'; g.fillRect(x + q, y + q, w - 2 * q, h - 2 * q); continue; }
      const z = v.region; if (e.roll && z && !v.side && (e.at[1] > z[1] + z[3] + 40 || e.at[1] + 170 * e.at[2] < z[1] - 40)) continue;
      let p = this.picture(e); const slot = v.name + (e.key || i); if (p?.canvas) this.shown.set(slot, p); else if (!p) { all = false; p = e.key ? this.shown.get(slot) : null; } if (!p?.canvas?.width) continue;
      const x = Math.round(e.at[0] * dpr) - (e.middle ? Math.round(p.x + p.canvas.width / 2) : 0), y = Math.round((e.at[1] + dy) * dpr); g.save(); if (e.roll && z) { g.beginPath(); g.rect(z[0] * dpr, (z[1] + dy) * dpr, z[2] * dpr, z[3] * dpr); g.clip(); } if (e.cut) { g.beginPath(); g.rect(e.cut[0] * dpr, e.cut[1] * dpr, e.cut[2] * dpr, e.cut[3] * dpr); g.clip(); } if (e.land) { const a = e.side * dpr, b = 800 * e.at[2] * dpr; g.beginPath(); g.rect(Math.floor(a), 0, Math.ceil(b) + 1, this.canvas.height); g.clip(); if (e.flip) { g.translate(2 * a + b, 0); g.scale(-1, 1); } } g.drawImage(p.canvas, x + p.x, y + p.y); g.restore();
    }
    return all;
  }
  frame(now) {
    if (!this.open) return; const steps = Math.min(4, Math.floor((now - this.clock) / (1000 / 30))); if (steps > 0) { this.clock = now; this.ticks++; this.step(steps); } if (innerWidth !== this.w || innerHeight !== this.h) this.size(); this.app.brush.take(4); if (!this.stale) return; this.stale = false; this.drawn = this.ticks; const { g, canvas: c } = this;
    g.setTransform(1, 0, 0, 1, 0, 0); if (this.curtain?.up || this.over) g.clearRect(0, 0, c.width, c.height); else { g.fillStyle = this.h > this.w && this.sky || '#64a81e'; g.fillRect(0, 0, c.width, c.height); }
    for (const v of this.views) { let dy = 0; if (v.t !== undefined) { const s = v.leaving ? Menus.OUT[Math.min(14, v.t)] : Menus.IN[Math.min(14, v.t)]; dy = s / 600 * this.h; g.fillStyle = `rgba(0,0,0,${.25 * (1 - Math.abs(s) / 600)})`; g.fillRect(0, 0, c.width, c.height); } v.whole = this.draw(v, dy); } if (this.curtain) this.drawCurtain(); this.tooltip(); this.tidy(); this.hands?.();
  }
  /** The windows wait above the screen until they are painted, then come down. */
  step(n) {
    const v = this.view; if (v?.t !== undefined && (v.leaving || v.whole)) { if (v.t < 14) { v.t = Math.min(14, v.t + n); this.stale = true; } else if (v.leaving) { this.views.pop(); const then = this.after; if (then) { this.after = null; then(); return; } if (this.over && !this.views.length) { this.shut(); this.app.match.welcome(); return; } this.fresh(); } }
    if (v?.items?.some(e => e.live) && !(this.ticks & 1)) this.light();
    if (v?.speed) { v.y = Math.max(0, Math.min(v.far, v.y + v.speed * 33 * n)); v.speed *= .9 ** n; if (Math.abs(v.speed) < .02 || v.y <= 0 || v.y >= v.far) v.speed = 0; this.light(); }
    const o = this.opened; if (o) { if (o.frame < o.last) { o.frame = Math.min(o.last, o.frame + n); this.fresh(); } if ((o.wait -= n) <= 0) { this.opened = null; this.fresh(); } }
    const c = this.curtain; if (c) { if (c.t < 14) { if (c.up || c.whole) c.t = Math.min(14, c.t + n); this.stale = true; } else if (c.up) c.end(); else c.shut(); }
  }
  /** What a thing under the finger is, in the original's own box, above the finger. */
  tooltip() {
    const h = this.held, e = h?.on && h.view === this.view && this.view.items?.find(e => e.key === h.key && e.tip); if (!e) return; const { game } = this.app, text = Array.isArray(e.tip) ? `<font color='#EDE2D5' face='Oetztype'>${e.tip[0]}</font>\n${e.tip[1] || ''}` : e.tip, id = game.id('assets.ui.Tooltip'), label = Board.find(game, id, 'label'), k = 1.15, d = this.dpr;
    if (this.told?.text !== text || this.told.d !== d) {
      const t = this.hand ||= Object.assign(Object.create(Painter), { stage: new Stage(game), a: new OffscreenCanvas(16, 16) }), F = Object.assign(t.stage.field(label), { rich: true }), html = `<b>${text}</b>`, l = t.stage.lay(F, html), w = Math.max(...l.lines.map(q => q.w)) / 20 + 17, high = l.h / 20 + 17, o = Math.ceil(4 * k * d);
      const r = t.piece({ id, state: { frame: 1, kids: { bg: { sx: w / 104, sy: high / 38 }, label: { text: html } } }, m: [k * d, 0, 0, k * d, o, o], one: k * d, w: o + Math.ceil((w + 6) * k * d), h: o + Math.ceil((high + 6) * k * d), wrap: { id: label, html: true, width: (F.box[1] - F.box[0]) / 20 } }); this.told = { text, d, w: w * k, h: high * k, c: r.bitmap && Menus.plain(r.bitmap), x: r.box ? r.box[0] - o : 0, y: r.box ? r.box[1] - o : 0 };
    }
    const T = this.told; if (!T.c) return; const [t, r, , l] = this.edges, X = Math.max(l + 6, Math.min(this.w - r - 6 - T.w, h.x - T.w / 2)), above = h.y - T.h - 26, Y = above >= t + 6 ? above : h.y + 34; this.g.drawImage(T.c, Math.round(X * d) + T.x, Math.round(Y * d) + T.y);
  }
  /** The two halves of the original's curtain, stretched to the screen, and its word. */
  drawCurtain() {
    const { g, dpr, w, h, curtain: c } = this, k = Math.max(w / 800, h / 600), s = c.up ? 1 - Menus.IN[14 - Math.min(14, c.t)] / -600 : 1 + Menus.IN[c.t] / 600, far = (1 - s) * (h / 2 + 40), z = Math.min(w / 800, h / 600) * 1.25, X = (w - 800 * k) / 2; let all = true;
    const put = (e, flip) => { const p = this.picture(e); if (!p) { all = false; return; } if (!p.canvas) return; g.save(); if (flip) { g.translate(0, this.canvas.height); g.scale(1, -1); } g.drawImage(p.canvas, Math.round(e.at[0] * dpr) + p.x, Math.round((e.at[1] - (e.far || 0)) * dpr) + p.y); g.restore(); }, half = { id: 5167, at: [X, h / 2 - 575 * k, k], far, state: { frame: 1 }, big: true };
    put(half); put(half, true); put({ id: 5170, at: [w / 2 - 58 * z, h / 2 - 141 * z, z], far, state: { frame: 1 } }); if (s > .5) { put({ id: 5172, at: [w / 2 - 315 * z, h / 2 + 122 * z, z], state: { text: c.word || 'Loading...' } }); } c.whole = all; if (!all) this.stale = true;
  }
  /** A phone closes a page that holds too many pictures: what is not on show goes, the longest unused first, until the rest is within the limit. */
  tidy() {
    let sum = 0; const old = []; for (const [k, q] of this.pictures) if (q.canvas) { const n = q.canvas.width * q.canvas.height * 4; sum += n; if (q.used < this.drawn) old.push([q.used, k, q, n]); } if (sum <= Menus.ROOM) return;
    old.sort((a, b) => a[0] - b[0]); for (const [, k, q, n] of old) { if (sum <= Menus.ROOM * .8) break; q.canvas.width = q.canvas.height = 0; this.pictures.delete(k); sum -= n; } for (const [k, q] of this.shown) if (!q.canvas?.width) this.shown.delete(k);
  }

  // ---- fingers ----
  /** The uppermost button under a point; a window keeps touches from what is behind it. */
  hit(x, y) {
    const v = this.view; if (!v || this.curtain || v.leaving || !v.items) return null; let best = null; for (const e of v.items) { if (!e.tap) continue; const z = v.region; if (e.roll && z && (x < z[0] || x > z[0] + z[2] || y < z[1] || y > z[1] + z[3])) continue; let b; const [ex, ey, k] = e.at; if (e.box) b = [ex + e.box[0] * k, ey + e.box[1] * k, ex + e.box[2] * k, ey + e.box[3] * k]; else { const s = (this.sizes ||= new Map()), q = `${e.id} ${k}`; let o = s.get(q); if (!o) { const p = this.shown.get(v.name + e.key); if (!p) continue; const [bx, by, bw, bh] = p.box.map(n => n / this.dpr); o = [bx, by, bx + bw, by + bh]; s.set(q, o); } b = [ex + o[0], ey + o[1], ex + o[2], ey + o[3]]; }
      const more = e.roomy || 4, out = Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3]); if (out <= more && (!best || out <= best.out || out <= 0)) best = { e, out }; } return best?.e || null;
  }
  fingers() {
    const c = this.canvas, on = (n, f) => c.addEventListener(n, e => { e.preventDefault(); f(e); }, { passive: false }); let finger = null, from = null; const place = e => this.view.side ? e.clientX : e.clientY, inside = (z, e) => z && e.clientX >= z[0] && e.clientX <= z[0] + z[2] && e.clientY >= z[1] && e.clientY <= z[1] + z[3];
    on('pointerdown', e => { if (!e.isPrimary && finger !== null) return; finger = e.pointerId; try { c.setPointerCapture(finger); } catch { } const u = this.view; from = u?.far > 0 && !u.leaving && inside(u.region, e) ? { v: u, p: place(e), y: u.y, on: false, last: place(e), time: e.timeStamp, speed: 0 } : null; if (u) u.speed = 0; const b = this.hit(e.clientX, e.clientY); if (!b) return; if (b.off) { this.sound?.play('assets.sounds.NonSelect'); if (!b.tip) return; } this.held = { key: b.key, on: true, view: this.view, x: e.clientX, y: e.clientY }; this.light(); });
    on('pointermove', e => {
      if (e.pointerId !== finger) return; if (from && from.v === this.view) { const p = place(e), dt = e.timeStamp - from.time; if (!from.on && Math.abs(p - from.p) > 8) { from.on = true; from.p = p; if (this.held) { this.held = null; this.light(); } } if (from.on) { from.v.y = Math.max(0, Math.min(from.v.far, from.y - (p - from.p))); if (dt > 0) from.speed = from.speed * .6 + (from.last - p) / dt * .4; from.last = p; from.time = e.timeStamp; this.light(); return; } }
      if (!this.held) return; const over = this.hit(e.clientX, e.clientY)?.key === this.held.key; if (over !== this.held.on) { this.held.on = over; this.light(); } });
    on('pointerup', e => { if (e.pointerId !== finger) return; finger = null; if (from?.on) { if (e.timeStamp - from.time < 60) from.v.speed = from.speed; from = null; return; } from = null; const h = this.held; this.held = null; if (!h) return; const b = h.view === this.view ? this.hit(e.clientX, e.clientY) : null; this.light(); if (b?.key === h.key && !b.off) { this.sound?.play('assets.sounds.Select'); b.tap(); this.light(); } }); on('pointercancel', () => { finger = null; this.held = null; this.light(); });
  }
  /** Buttons look different now; everything else keeps its picture. */
  light() { if (this.view) this.view.items = null; this.stale = true; }
}
/** Bytes of pictures kept at most. */
Menus.ROOM = 13e7; Menus.NOTHING = { canvas: null }; Menus.VILLAGE = 4145; Menus.OPENING = 3786; Menus.TOWERS = 3954;
/** Heights of the original's falling window, picture by picture, and of its leaving. */
Menus.IN = [-601, -518, -441, -371, -307, -248, -196, -150, -110, -77, -49, -28, -12, -3, 0]; Menus.OUT = [0, -3, -12, -28, -49, -77, -110, -150, -196, -248, -307, -371, -441, -518, -601];
