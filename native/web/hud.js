// The Space Game's own screen during a mission, drawn from the player's file as version 15 lays it out: top bar, structures, panels, minimap, notes, warnings, closing window.
// The words and numbers are written when the original's scripts write them. The parts lie on a few small canvases; each is drawn again only where something changed.
'use strict';
class Hud {
  /** `options`: title, quit(), restart(sameField), next(), ended(state), sound, key for the settings or none, stage: the game's interface as laid out for this screen. */
  static async open(root, mission, options = {}) {
    const ui = new Hud(); Object.assign(ui, { root, mission, options, stage: options.stage, first: FirstScreen, own: Words.open(mission.game), rules: new Commands(mission.sim) }); ui.words = FirstScreen.words(ui.own); ui.camera = new Camera(mission);
    ui.settings = { smooth: true, lines: true, lasers: true, stars: true, clear: false, volume: 75, music: true, ...ui.stored() }; root.classList.add('ui'); ui.touch = new Touch(root, ui.camera, ui); ui.restart(); await ui.layout();
    const tool = (id, f) => { document.getElementById(id).onpointerdown = e => { e.preventDefault(); f(); }; }; tool('tCancel', () => ui.stopCarry()); tool('tMulti', () => ui.setMulti(!ui.multi));
    addEventListener('keydown', e => ui.key(e)); addEventListener('keyup', e => { if (e.key === 'Shift' && ui.shift) { ui.shift = false; ui.setMulti(false); } }); ui.applySettings(); return ui;
  }
  /** Forgets all about the last mission. `m`: the new one, from Level.start. */
  restart(m) {
    const note = m?.replay && this.told ? [this.told, this.folded] : null; if (m) this.level = 100 + m.id; this.rules.hair(Screen.now?.fine || 1); const L = this.level; this.shift = false; this.stopCarry(); this.touch.reset(); this.can = m?.can;
    Object.assign(this, { steps: 0, clock: 0, chosen: 0, about: null, carrying: null, multi: false, wave: -1, window: '', sold: { t: -1e9 }, warnings: [], flash: new Map(), often: 1, seen: null, alert: 0, asked: '', told: 0, fell: 0, hud: this.rules.hud(), was: 'space' });
    // What each part of the original's screen shows, by the names it has there.
    const goal = L < 3 ? 4 : L === 11 ? 3 : (L > 7 && L < 11) || L === 13 || L === 103 || L === 106 || L === 109 || L === 110 ? 2 : 1;
    this.s = { top: { kids: { mcGoal: { frame: goal, kids: { mcCounterTxt: { text: '00:00' }, mcMinerals: { kids: { bar: { sx: 0 }, alert: { frame: 1 } } }, mcButton: { frame: 1 } } }, mcSpeeds: { kids: {} } } }, left: { frame: 1, kids: {} }, right: { frame: 1, kids: {} }, mini: { kids: { mcMap: { hide: true }, mcFrame: {} } } };
    // Nothing of the last level's lesson or fleet stays, and the map can be moved again.
    this.camera.fixed = this.camera.sized = false; this.lesson = this.fleet = this.sent = null; this.root.classList.remove('told-left', 'told-wide', 'lesson'); if (this.el) { this.el.extra.className = 'extra'; this.el.extra.hidden = true; this.el.extra.replaceChildren(); }
    if (this.top) { this.camera.goal = null; this.camera.set(0, 0, 100); this.applySettings(); this.build(); this.first.sleep?.(this); if (L < 3 || L === 11 || L === 13) this.first.begin(this, m); else if (L > 100 && m?.fresh) this.remind(L - 100); else if (note) this.remind(...note); /* the original takes it away only in the menu */ this.refresh(); }
  }
  stored() { try { return JSON.parse(localStorage.getItem(this.options.key) || '{}'); } catch { return {}; } }

  // ---- the parts on their canvases ----
  /** After the size of the screen changed; `stage` is laid out for the new one. */
  async layout(stage) {
    if (stage) this.stage = stage; const at = this.at = {}; for (const c of this.stage.children(Stage.ROOT, { frame: 2 })) at[c.name] = c; await this.stage.ready(at.mcUI.id, at.mcUItop.id, at.mcMinimap.id, at.mcGraph.id, Hud.NOTE, Hud.WARN, Hud.END, Hud.SETUP);
    const S = Screen.now; for (const [k, v] of Object.entries({ left: Math.max(S.l, 8), right: 8, low: 6, top: 0, bar: 30, cards: 110, cell: 90, wide: 70, across: S.w })) this.root.style.setProperty('--' + k, v.toFixed(1) + 'px');
    this.rules.hair(S.fine); this.camera.changed = true; this.build(); this.frame(0);
  }
  build() {
    this.pieces = null; const { stage, root, at, s } = this, V = Screen.now.wide, P = this.places = PhoneLayout.places, g = P.g, extra = this.el?.extra, x0 = V.L - 6; for (const c of root.querySelectorAll('canvas')) c.width = c.height = 0; root.replaceChildren(); this.info = this.reminder = this.shade = this.dark = this.warning = null;
    const scene = area => new Scene(root, stage, area), box = (where, data, label) => this.top.button(where, data, label);
    this.top = scene([0, 0, V.W, 92 * g.T]).add('top', at.mcUItop.id, at.mcUItop.m, s.top); this.left = scene([0, 357 - P.up, Math.max(V.L + 632, 702, V.L + 727), 143 + P.up]).add('ui', at.mcUI.id, at.mcUI.m, s.left);
    // The line under the bar was as long as the original's screen is wide.
    const line = this.top.find('top.43'), u = at.mcUItop.m; if (line) { const b = stage.box(line.id, {}), k = V.W / (b[2] - b[0]) / u[0]; this.top.set('top.43', { sx: k, x: -b[0] * k - u[4] / u[0] }); }
    const mini = this.stage.bounds(at.mcMinimap.id, s.mini, at.mcMinimap.m); this.mini = scene([at.mcMinimap.m[4] - 87, at.mcMinimap.m[5] - 62, 175, 125]).add('map', at.mcMinimap.id, at.mcMinimap.m, s.mini); root.insertBefore(this.squares = document.createElement('canvas'), this.mini.canvas); this.stale = true; this.right = scene([g.x - 6, g.top - 4, V.W - g.x + 6, 504 - g.top]).add('ui', at.mcUI.id, at.mcUI.m, s.right); this.crisp();
    // What no finger goes through to the map: the top bar and the panels.
    const block = (x, y, w, h) => { const e = document.createElement('div'); e.style.cssText = `position:absolute;left:${x * Screen.now.cx}px;top:${y * Screen.now.cy}px;width:${w * Screen.now.cx}px;height:${h * Screen.now.cy}px`; root.append(e); return e; };
    block(0, 0, V.W, 25 * g.T); block(P.left - 2, 362 - P.up, 184, 132); block(...P.stock); this.panelBlock = block(P.panel, 362 - P.up, 290, 132); this.panelBlock.hidden = s.left.frame < 3; const map = block(at.mcMinimap.m[4] - 85, at.mcMinimap.m[5] - 60, 170, 120); map.dataset.map = '';
    const low = Math.max(g.top - 2, 44 / Screen.now.cy), T = id => this.own.text(id), bar = (path, data, name) => { const b = this.top.rect(path); return box([b[0], 0, b[2], low], { ...data, look: path }, name); };
    this.speeds = [['s0', 0, 1284], ['s1', .5, 1280], ['s2', 1, 1288], ['s3', 4, 1275]].map(([k, v, id]) => { s.top.kids.mcSpeeds.kids[k] ??= {}; return bar('top.mcSpeeds.' + k, { act: 'speed', v }, T(id)); });
    for (const k of ['bQuit', 'bRestart']) s.top.kids[k] ??= {}; const was = this.asked; this.asked = ''; this.asking = []; s.top.kids.bQuit.frame = s.top.kids.bRestart.frame = 1; bar('top.bQuit', { act: 'ask', v: 'quit' }, T(1301)); bar('top.bRestart', { act: 'ask', v: 'restart' }, T(1293)); bar('top.40', { act: 'setup' }, T(1306)); if (this.top.find('top.mcGoal.mcButton')) bar('top.mcGoal.mcButton', { act: 'first', first: 'swap', fixed: '' }, T(1269));
    this.shop = Hud.CARDS.map(([name, , , label], i) => { const r = g.top + (i >> 1) * g.step, c = g.x + (i % 2) * g.cell, b = this.right.button([c, r, c + g.cell, r + g.step], { act: 'build', build: i, look: 'ui.' + name }, T(label)); b.strip = (r + .66 * g.step) * Screen.now.cy; return b; });
    this.acts = P.acts.map(t => { const b = this.right.button([P.actX - 10, t - 14, V.W, t + 52], { act: 'none' }, ''); b.hidden = true; return b; });
    this.el = { extra: extra || Object.assign(document.createElement('div'), { className: 'extra', hidden: true }) }; this.el.extra.style.zIndex = 'auto'; root.append(this.el.extra); this.offer(this.can); this.speedLook(); this.rows(); for (const w of this.warnings) w.y = undefined; this.warn0(); if (was) this.ask(was); if (this.told) this.remind(this.told, this.folded); if (this.window) this.again?.();
  }
  /** Changes a part of the panel and the structures: the panel is on two canvases. */
  ui(path, change) { const right = /^(b[A-Z]|mc(Miners|Missiles|Upgrade|Recycle|Pulser|Plasma|Energy|EnergyTxt|MineralsTxt|MPMTxt)\b)/.test(path); (right ? this.right : this.left).set('ui.' + path, change); }
  /** Makes a bar `width` units long, as the original's `_width` does. */
  long(scene, path, width) { const o = scene.find(path), b = this.stage.box(o.id, o.s); scene.set(path, { sx: Math.max(0, width || 0) / (b[2] - b[0]) }); }
  page(frame) { if (this.s.left.frame === frame) return; for (const [c, k] of [[this.left, 'left'], [this.right, 'right']]) { c.all(); this.s[k].frame = frame; } this.panelBlock.hidden = frame < 3; for (const b of this.shop) b.hidden = frame > 3 || !this.offered(b); if (frame < 4) for (const b of this.acts) b.hidden = true; }
  offered(b) { return !this.can || !!this.can[Hud.CARDS[b.dataset.build][1]]; }
  /** Which stations may be built, by their number; all if left out. */
  offer(can) { this.can = can; Hud.CARDS.forEach(([name], i) => { this.ui(name, { hide: !this.offered(this.shop[i]) }); this.shop[i].hidden = this.s.left.frame > 3 || !this.offered(this.shop[i]); }); this.afford(this.rules.minerals()); }
  speedLook() { const v = this.pace = this.hud.speed; this.speeds.forEach(b => { const on = +b.dataset.v === v; b.ariaPressed = String(on); this.top.set(b.dataset.look, { frame: on ? 3 : 1 }); }); }
  /** A finger on a button, as the mouse over it. */
  look(b, on) {
    const path = b.dataset.look, scene = b.scene || (path?.startsWith('ui.') ? this.right : this.top); if (!path || !scene.has(path.split('.')[0])) return; const s = scene.state(path); if (s.frame === 3) return; const o = scene.find(path); if (o && this.stage.game.part(o.id).frames.length > 1 && !b.dataset.fixed) scene.set(path, { frame: on ? 2 : 1 });
  }

  // ---- called by the loop ----
  /** After every step of the rules, paused or not. */
  step() {
    const n = ++this.steps, { rules } = this; if (this.first && (this.level < 3 || this.level === 11 || this.level === 13)) this.first.step(this);
    if (n % 20 === 0) { const h = this.hud = rules.hud(); this.stockRows(h); } this.stock(rules.minerals()); if (n % 10 === 0 || n === 1) this.refresh(); if (n % this.often === 0) this.track();
    for (const [path, was] of this.flash) { const a = was - .1; this.right.set(path, { alpha: Math.max(0, a) }); if (a > 0) this.flash.set(path, a); else this.flash.delete(path); }
    if (this.alert) { this.alert = this.alert > 41 ? 0 : this.alert + 1; this.top.set('top.mcGoal.mcMinerals.alert', { frame: Math.max(1, this.alert) }); }
    if (this.folded && this.reminder && this.fold < 20) this.reminder.set('w.1', { frame: ++this.fold }); this.warnings.forEach((w, i) => { const goal = 350 - i * 20; if (w.y === goal) return; if (w.y + w.v < goal) { w.y += w.v; w.v += .5; } else { w.y = goal; w.v = 0; } this.moveWarning(w); });
  }
  /** Before each picture; `ms` since the last one. */
  frame(ms) {
    this.clock += ms;
    if (this.keys?.size) this.steer(ms); const moved = this.camera.frame(ms); if (moved) { const c = this.mission.camera, k = c.zoom > 100 ? 1 / 60 * 100 / c.zoom : (110 - c.zoom) / 600; /* the original ends at 100 */ this.mini.set('map.mcFrame', { x: -c.x / 24, y: -c.y / 24, sx: k, sy: k }); }
    if (this.over && (moved || this.steps - this.placed >= 10)) this.carry(...this.over); const d = this.dark; if (d && d.level < d.most) { d.wait += ms; const n = Math.min(d.most, Math.floor(d.wait / 25)); if (n !== d.level) { if (this.window === 'end' && !this.camera.fixed) { const c = this.mission.camera, g = this.camera.goal || [c.x, c.y, c.zoom]; this.camera.glide(g[0], g[1], g[2] - .1 * (n - d.level)); } /* the original draws back slowly behind the closing window */ d.canvas.style.opacity = (d.level = n) / 256; } }
    for (const s of [d, this.top, this.left, this.mini, this.right, this.warning, this.info, this.reminder, this.shade]) s?.flush(); if (this.stale) { this.stale = false; this.dots(); }
  }
  /** The original lays its bevel over the word Info together with the strip under it, which cuts dark pieces out of the letters. Here only the strip gets it, so the word is clean. `Hud.cut`: as the original, to compare with it. */
  crisp() {
    for (const [name] of Hud.CARDS) {
      const card = this.right.find('ui.' + name); if (!card) continue;
      for (const c of this.stage.children(card.id, card.s)) if (c.name !== 'mcFlash' && c.name !== 'bRelay' && c.effects?.length && !Hud.cut) { this.ui(`${name}.${c.depth}`, { over: this.stage.children(c.id, c.s)[1]?.depth }); }
    }
  }
  rows() { const h = this.hud = this.rules.hud(); this.stockRows(h); this.shown = null; this.stock(h.minerals); }
  stockRows(h) { if (h.full) this.long(this.right, 'ui.mcEnergy.bar', 100 / h.full * h.energy); /* with no storage left the bar stays as it was, as in the original */ this.ui('mcEnergyTxt', { text: `${Math.trunc(h.energy)} energy\n${h.full ? Math.trunc(100 / h.full * h.energy) : 0}%` }); this.ui('mcMPMTxt', { text: Hud.n(h.income) + ' mpm' }); }
  stock(m) { if (m === this.shown) return; this.shown = m; const c = m > 200 ? '00ff00' : 'a0ee18'; /* the original has four more colours that it never reaches */ this.ui('mcMineralsTxt', { text: Hud.n(m) + 'm', colour: [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)).concat(1) }); }
  afford(m) { for (const [name, , price] of Hud.CARDS) this.ui(name + '.bRelay', { frame: m < price ? 2 : 1 }); }
  refresh() {
    const h = this.hud = this.rules.hud(); if (this.pace !== h.speed && !this.window && !h.over) this.speedLook(); if (h.over) { if (this.window !== 'end') { if (h.over === 2) this.goal(h); this.end(h); } return; } this.goal(h); if (this.s.left.frame === 1) this.afford(h.minerals); this.panel(); this.waves(h);
  }
  goal(h) {
    const L = this.level, t = clock(h.time), set = (k, text) => this.top.set('top.mcGoal.' + k, { text }); set('mcTitleTxt', this.options.title || '');
    if (L < 3) return; if (L === 103 || L === 109 || L === 110) set('mcCounterTxt', 'Survive for ' + clock(Math.max(0, (L === 103 ? 600 : L === 109 ? 1200 : Tenth.SECONDS) - h.time))); else if (L === 106) set('mcCounterTxt', h.time < 180 ? 'Mother ships detected ' + clock(180 - h.time) : 'Defend!'); else if (L > 7 && L < 11) set('mcCounterTxt', 'Survived for ' + t);
    else if (L === 13) set('mcCounterTxt', t); else if (L === 11) { set('mcCounterATxt', this.mission.sim.read(15) + '/6 waves'); set('mcCounterTxt', t); }
    else { const p = Math.min(100, 100 / h.goal * h.mined), i = Math.trunc(p); set('mcCounterTxt', 'Time taken: ' + t); set('mcCounterBTxt', L === 12 ? i + '% complete' : `${Hud.n(Math.min(h.mined, h.goal))} mined [${i}%]`); this.long(this.top, 'top.mcGoal.mcMinerals.bar', p); if (i === 50 || i === 90) this.alert = 1; }
  }

  // ---- ships on their way ----
  waves(h) {
    if (this.wave < 0) this.wave = h.wave; const now = this.clock; while (this.wave < h.wave) this.warn(...this.rules.wave(this.wave++));
    const n = this.warnings.length; if (n && this.steps % 20 === 0) { for (let i = 0; i < this.warnings.length; i++) if (this.warnings[i].until < now) this.warnings.splice(i, 1); // the next one waits its turn, as in the original
       if (this.warnings.length !== n) this.warn0(); }
  }
  warn(type, n) { this.warnings.push({ id: this.fell++, type, n, until: this.clock + 20000, v: 0, y: undefined }); this.warn0(); }
  /** One canvas over the panel, as high as it has to be. */
  warn0() {
    this.warning?.drop(); this.warning = null; if (!this.warnings.length) return; const n = this.warnings.length, m = this.at.mcUI.m, b = this.stage.bounds(Hud.WARN, {}, [1, 0, 0, 1, m[4], m[5]], true), top = 350 - this.places.up - 20 * n + b[1] - 10; this.warning = new Scene(this.root, this.stage, [b[0] - 1, top, b[2] - b[0] + 2, 350 + b[3] - top]); this.root.insertBefore(this.warning.canvas, this.left.canvas);
    this.warnings.forEach((w, i) => { w.y ??= -20 * i; const [name, colour] = SHIPS[w.type] || SHIPS[8]; this.warning.add('w' + w.id, Hud.WARN, [1, 0, 0, 1, m[4], m[5] + w.y], { kids: { mcIcon: { frame: w.type }, mcText: { text: `${w.n} ${name} detected`, colour: [1, 3, 5].map(k => parseInt(colour.slice(k, k + 2), 16)).concat(1) } } }); });
  }
  moveWarning(w) { const t = this.warning.items.find(i => i.name === 'w' + w.id); this.warning.mark(t.name); t.m = [1, 0, 0, 1, t.m[4], this.at.mcUI.m[5] + w.y]; this.warning.mark(t.name); }

  // ---- what is selected ----
  panel() {
    if (!this.chosen) return; const s = this.about = this.rules.selected(); if (!s) return this.select(0); const n = Hud.n, i = Math.trunc, set = (k, text) => this.ui(k, { text }), show = (k, on) => { this.ui('mcTxt' + k, { hide: !on }); this.ui('mcBar' + k, { hide: !on }); }, bar = (k, v) => this.long(this.left, `ui.mcBar${k}.bar`, Math.max(0, Math.min(100, v)));
    const page = s.kind === 'asteroid' ? 3 : s.kind === 'laser' ? [6, 11, 12][s.sub] : { relay: 4, miner: 5, launcher: 7, store: 8, solar: 9, repair: 10 }[s.kind]; if (!page) return this.select(0); this.page(page);
    if (page === 3) { const e = i(s.energy); set('mcTitle', `${n(s.size)} ton Asteroid`); set('mcTxtB', e + ' minerals'); set('mcTxtF', s.energy > 0 ? '' : 'Mined dry'); bar('B', 100 / i(s.full) * e); this.ui('mcBarB', { sx: 2.65 }); /* the original's panel is wider than ours, and its bar 3.75 */ return; }
    this.ui('mcBarB', { sx: undefined });
    const L = n(s.level); set('mcTitle', { 4: 'Energy Relay', 5: 'Mineral Miner Level ' + L, 6: 'Basic Laser', 7: 'Missile Launcher ' + L, 8: 'Energy Store Level ' + L, 9: 'Solar Station ' + L, 10: 'Repair Station Level ' + L, 11: 'Pulse Laser ' + L, 12: 'Tactical High Energy Laser Level ' + L }[page]);
    const built = page === 4 ? 100 / s.target * s.built : 100 / (s.lastTarget - s.target) * (s.lastTarget - s.built), life = 100 / s.maxLife * s.life, low = s.low > 0 ? 'Energy low!' : ''; show('A', i(built) < 100); if (i(built) < 100) { set('mcTxtA', `Construction ${i(built)}%`); bar('A', built); } set('mcTxtC', 'Health ' + i(s.life)); show('C', true); bar('C', life);
    const power = ![4, 7, 10].includes(page); show('B', power); if (power) { set('mcTxtB', 'Energy ' + (page === 5 || page === 6 ? n(s.energy) : i(s.energy))); bar('B', i(s.kind === 'laser' ? 100 / (s.needed / 2) * s.energy : 100 / s.full * s.energy)); }
    let d = '', e = '', f = ''; switch (s.kind) {
      case 'relay': d = `Linked with ${s.links}/6 structures.`; break; case 'miner': d = `Mine Rate: ${n(s.mines * 20)} mpm`; e = `Total Mined: ${n(s.made)} minerals`; break; case 'store': d = `Capacity: ${n(s.full)} units`; break; case 'repair': d = `Repair Bots ${s.drones}/${s.maxDrones} units`; e = `Repair Range: ${n(s.range)}m`; break;
      case 'laser': case 'launcher': d = `Range: ${n(s.range)}m`; e = 'Damage: ' + n(s.damage); f = low; break; case 'solar': d = `Efficiency: ${n(i(s.efficiency * 1000) / 10)}%`; e = `Energy Produced: ${i(s.made)} units`; this.short = s.energy < 1 || (this.short && s.energy <= 3); f = this.short ? 'High demand, energy low!' : ''; }
    set('mcTxtD', d); set('mcTxtE', e); set('mcTxtF', f); this.actions(s, page);
  }
  actions(s, page) {
    const m = this.hud.minerals, more = s.upgrades > 0 && !s.changing && s.built === s.target, [a, b, c] = this.acts, put = (e, act, path, note, on) => { e.hidden = !on; e.dataset.act = act; e.dataset.look = 'ui.' + path; if (note) e.dataset.note = note; else delete e.dataset.note; e.dataset.dim = ''; }, dim = (e, path, price) => { const poor = m < price; this.ui(path, { hide: !more, alpha: poor ? .5 : 1 }); e.dataset.dim = poor ? 1 : ''; };
    a.hidden = b.hidden = true; delete a.dataset.fixed; if (page === 5 || page === 7) { const k = page === 5 ? 'mcMiners' : 'mcMissiles'; this.ui(k, { frame: (page === 5 ? this.hud.miners : this.hud.launchers) ? 1 : 2 }); put(a, 'toggle', k, page === 5 ? 20 : 21, true); a.dataset.fixed = 1; }
    if (page === 6) { put(a, 'pulse', 'mcPulser', 13, more); put(b, 'plasma', 'mcPlasma', 14, more); dim(a, 'mcPulser', 100); dim(b, 'mcPlasma', 500); } else if (page === 4) this.ui('mcUpgrade', { hide: true }); else { put(b, 'upgrade', 'mcUpgrade', { 5: 11, 7: 15, 8: 12, 9: 10, 10: 18, 11: 16, 12: 17 }[page], more); dim(b, 'mcUpgrade', s.price); if (more) this.ui('mcUpgrade.txt', { text: `Upgrade ${n1(s.price)}m` }); }
    function n1(v) { return Hud.n(v); } put(c, 'sell', 'mcRecycle', 0, true); this.ui('mcRecycle.txt', { text: `Recycle ${page === 4 ? 'for ' : ''}${Hud.n(s.value)}m` });
  }
  select(name) {
    this.closeNote(); this.short = false; const s = name ? (this.rules.select(name), this.rules.selected()) : (this.rules.select(0), null), good = s && s.kind !== 'ship' && s.kind !== 'target'; if (s && !good) this.rules.select(0); if (s?.kind === 'asteroid') this.rules.select(name, this.around(s.size)); this.chosen = good ? name : 0; this.about = good ? s : null; if (good) { this.hud = this.rules.hud(); this.panel(); } else this.page(1);
  }

  // ---- called by the fingers ----
  /** Width of the mark around an asteroid: its touch area, which grows with the picture for its size, and 10. 0: the usual one. */
  around(size) {
    const g = this.mission.game, all = g.part(g.id('asteroid'))?.frames[0].find(c => c.name === 'mcFull'), frames = all && g.part(all.id).frames, c = frames?.[Math.round(size) - 6]?.find(c => c.name === 'mcClick'); if (!c) return 0;
    const [x0, x1] = g.part(g.part(c.id).frames[0][0].id).bounds; return (x1 - x0) * c.m[0] + 10;
  }
  tap(x, y) { this.closeNote(); const [mx, my] = this.camera.toMap(x, y); this.select(this.rules.at(mx, my, 19 / this.camera.scale)); }
  act(b) {
    if (b.disabled) return; const { act, v } = b.dataset, now = performance.now(), r = Screen.box(b), x = r.x + r.width / 2, y = r.y + r.height / 2, click = () => this.options.sound?.button('buttonClick');
    // A second tap right after Recycle or Upgrade is meant for the button that was there.
    if (now - this.sold.t < 400 && Math.hypot(x - this.sold.x, y - this.sold.y) < 60) { this.sold.t = now; return; } if (b.dataset.dim) return;
    // The panel is up to ten steps old: ask again what is chosen now, so that a new station with the old one's number is never upgraded or sold in its place.
    const s = this.about = this.chosen ? this.rules.selected() : null, spend = () => { this.sold = { t: now, x, y }; }; if (!s && /^(toggle|upgrade|pulse|plasma|sell)$/.test(act)) { this.select(0); return; }
    switch (act) {
      case 'speed': click(); if (!+v) this.stopCarry(); this.rules.speed(+v); this.hud = this.rules.hud(); this.speedLook(); break;
      case 'build': this.closeNote(); if (this.carrying === b) this.stopCarry(); else this.startCarry(b); break;
      case 'toggle': this.rules.toggle(s.kind === 'miner' ? 0 : 1); this.refresh(); break;
      case 'upgrade': case 'pulse': case 'plasma': spend(); this.closeNote(); this.rules.upgrade(s.slot, act === 'upgrade' ? 0 : act === 'pulse' ? 1 : 2); this.refresh(); break;
      case 'sell': spend(); this.closeNote(); this.rules.sell(s.slot); this.select(0); this.refresh(); break;
      case 'ask': click(); this.ask(this.asked === v ? '' : v); break; case 'no': click(); this.ask(''); break;
      case 'yes': click(); this.leave(v); break; case 'setup': click(); this.ask(''); this.stopCarry(); this.setup(); break; case 'done': click(); this.closeWindow(); break;
      case 'shut': click(); this.remind(this.told, true); break; case 'open': click(); this.remind(this.told); break; case 'fine': click(); this.options.fine?.(b.dataset.fine === '4K'); break; case 'option': click(); this.settings[v] = !this.settings[v]; this.optionLook(); this.applySettings(); this.keep(); break; case 'first': this.first.act(this, b); break;
    }
  }
  leave(v) { this.closeWindow(); this.stopCarry(); v === 'quit' ? this.options.quit?.() : v === 'next' ? this.options.next?.() : this.options.restart?.(v === 'same'); }
  keep() { if (this.options.key) try { localStorage.setItem(this.options.key, JSON.stringify(this.settings)); } catch { } }
  /** Yes and No under Quit or Restart. */
  ask(what) {
    for (const b of this.asking || []) { b.remove(); this.top.buttons.splice(this.top.buttons.indexOf(b), 1); } this.asking = []; this.asked = what; this.top.set('top.bQuit', { frame: what === 'quit' ? 3 : 1 }); this.top.set('top.bRestart', { frame: what === 'restart' ? 3 : 1 }); if (!what) return;
    const p = what === 'quit' ? 'top.bQuit.' : 'top.bRestart.'; if (what === 'restart') this.top.set(p + 'mcSame', { hide: this.level > 100 }); const add = (k, data, id) => { const b = this.top.button(p + k, { ...data, look: p + k }, this.own.text(id)); this.asking.push(b); }; add(3, { act: 'no' }, 1209); add(6, { act: 'yes', v: what }, 1213); if (what === 'restart' && this.level < 100) add('mcSame', { act: 'yes', v: 'same' }, 1298);
  }
  /** A finger on a slider: only in the parts that are not the original's yet. */
  slide(b, x, y) { this.first.slide(this, b, x, y); }
  minimap(x, y) { if (this.camera.fixed) return; const S = Screen.now, m = this.at.mcMinimap.m; this.camera.glide((m[4] - x / S.cx) * 24, (m[5] - y / S.cy) * 24); }

  // ---- notes ----
  note(b) { const f = b.dataset.build !== undefined ? Hud.CARDS[b.dataset.build][4] : +b.dataset.note, was = this.info?.of; this.closeNote(); if (was !== b) this.tell(f, b); }
  tell(f, of) {
    const info = this.stage.children(this.at.mcUI.id, this.s.left).find(c => c.name === 'mcInfo'), [x, y] = this.places.note(f), k = f < 9 ? 1.25 : 1, m = Stage.mul(this.at.mcUI.m, [k, 0, 0, k, x, y]), a = this.stage.children(info.id, { frame: f }).filter(c => c.m[4] > -1000).reduce((o, c) => Stage.join(o, this.stage.bounds(c.id, c.s, Stage.mul(m, c.m), true)), null);
    this.info = new Scene(this.root, this.stage, [a[0] - 2, a[1] - 2, a[2] - a[0] + 4, a[3] - a[1] + 4]).add('w', info.id, m, { frame: f }); this.info.of = of; this.root.insertBefore(this.info.canvas, this.right.canvas);
  }
  closeNote() { this.info?.drop(); this.info = null; }

  // ---- the reminder of each mission ----
  remind(n, folded = false) {
    this.reminder?.drop(); this.told = n; this.folded = folded; this.fold = 1; const [X, Y, Z] = this.places.VIEW.missionReminder, m = [Z, 0, 0, Z, X, Y], s = folded ? { frame: 10, kids: { 1: { frame: 1 } } } : { frame: Tenth.note(n), kids: {} };
    const a = this.stage.bounds(Hud.NOTE, folded ? { frame: 10, kids: { 1: { frame: 20 } } } : s, m, true), r = this.reminder = new Scene(this.root, this.stage, [a[0] - 2, Math.max(0, a[1] - 2), a[2] - a[0] + 4, a[3] - Math.max(0, a[1] - 2) + 4]).add('w', Hud.NOTE, m, s);
    if (folded) { const b = r.button([a[0], 0, Math.max(a[2], a[0] + 46 / Screen.now.cx), Math.max(a[3], 44 / Screen.now.cy)], { act: 'open', look: 'w.1', fixed: 1 }, 'Mission'); b.scene = r; } else { const e = document.createElement('div'); e.style.cssText = r.canvas.style.cssText.replace('pointer-events: none', ''); this.root.insertBefore(e, r.canvas.nextSibling); r.buttons.push(e); const b = r.button('w.4', { act: 'shut', look: 'w.4' }, this.own.text(1035)); b.scene = r; }
  }

  // ---- carrying a station ----
  startCarry(b) {
    if (!this.offered(b)) return false; // a lesson took the card away while a finger was on it
    this.closeNote(); if (this.carrying) this.rules.pick(7); this.select(0); const [name, kind, price] = Hud.CARDS[+b.dataset.build]; this.rules.pick(kind); this.over = null;
    if (this.rules.minerals() < price) this.poor(name); this.hold(b); return true; // as in the original it can be aimed already and is put down once it can be paid
  }
  /** Not enough minerals: its card flashes. */
  poor(name) { const path = `ui.${name}.bRelay.mcFlash`; this.flash.set(path, 1); this.right.set(path, { alpha: 1 }); }
  hold(b) { this.carrying = b; if (!b) { this.over = null; if (!this.shift) this.setMulti(false); } const t = document.getElementById('tools'); if (t.hidden === !!b) t.hidden = !b; this.root.classList.toggle('holding', !!b); }
  setMulti(on) { this.multi = on; document.getElementById('tMulti').ariaPressed = String(on); }
  /** `lift` from 0 to 1: how far the station floats above the finger, to be seen. */
  carry(x, y, lift) { if (!this.carrying) return; this.over = [x, y, lift]; this.placed = this.steps; const [mx, my] = this.camera.toMap(x, y - Touch.LIFT * lift); this.rules.movePick(mx, my); }
  /** The finger let go over the map. */
  drop(tap = false) {
    if (!this.carrying) return; const b = this.carrying; if (this.over) this.carry(...this.over); const there = this.over; this.over = null; if (!there) return; const fits = this.rules.hud().fits;
    if (!(fits && this.rules.putPick())) {
      // As in the original, a tap on a station that is in the way puts back the one in hand and selects that station.
      if (tap && !fits) { const { rules } = this, n = rules.at(...this.camera.toMap(there[0], there[1]), 4), kind = n && (rules.select(n), rules.selected()?.kind); rules.select(0); if (kind && kind !== 'asteroid' && kind !== 'ship') { this.stopCarry(); this.select(n); return; } }
      const [name, , price] = Hud.CARDS[+b.dataset.build]; if (fits && this.rules.minerals() < price) this.poor(name);
      if (!this.closer(there)) return; // with no room there it stays, marked red, until the next touch
    }
    this.stock(this.rules.minerals()); if (this.multi && this.offered(b)) { const { multi } = this; if (this.startCarry(b)) this.setMulti(multi); } else this.hold(null);
  }
  /** A finger is less exact than a mouse: a miner that just misses goes to the nearest place the rules allow, at most `NEAR` map units away. */
  closer([x, y, lift]) {
    const [, kind, price] = Hud.CARDS[+this.carrying.dataset.build]; if (kind !== 6 || this.rules.minerals() < price) return false;
    const [mx, my] = this.camera.toMap(x, y - Touch.LIFT * lift), NEAR = 30, spots = [];
    for (let a = -NEAR; a <= NEAR; a += 5) for (let b = -NEAR; b <= NEAR; b += 5) { const d = Math.hypot(a, b); if (d && d <= NEAR) spots.push([d, a, b]); }
    for (const [, a, b] of spots.sort((p, q) => p[0] - q[0])) if (this.rules.movePick(mx + a, my + b) && this.rules.putPick()) return true;
    this.rules.movePick(mx, my); return false;
  }
  away() { this.rules.movePick(-20000, 20); this.over = null; }
  stopCarry() { if (this.carrying) this.rules.pick(7); this.hold(null); }

  // ---- minimap: small squares drawn with one line, as the original's scripts do ----
  /** Draws the squares again when one has moved: every step in small fights, less often in huge ones. */
  track() { const d = this.rules.dots(), was = this.seen; this.often = Math.max(1, Math.min(10, Math.ceil(d.length / 240))); if (was?.length === d.length) { let i = d.length; while (i && d[i - 1] === was[i - 1]) i--; if (!i) return; } this.seen = d.slice(); this.stale = true; }
  /** The squares have a canvas of their own under the lines of the minimap, so nothing else is drawn when they move. */
  dots() {
    const { mini, squares } = this, W = mini.canvas.width, H = mini.canvas.height, d = this.rules.dots(); let P = this.pieces;
    if (!P) {
      const S = mini.s, { m } = mini.find('map.mcMap'), hole = mini.find('map.1'), at = m => Stage.mul([S.x, 0, 0, S.y, -mini.l, -mini.t], m); squares.width = W; squares.height = H; squares.style.cssText = mini.canvas.style.cssText;
      const c = document.createElement('canvas'); c.width = W; c.height = H; const y = c.getContext('2d', { willReadFrequently: true }); this.stage.draw(y, hole.id, hole.s, at(hole.m), null, S.y); const cut = y.getImageData(0, 0, W, H).data;
      // The dark ground is part of the same clip, so it is drawn here and not in the minimap.
      const ground = mini.find('map.mcMap'); y.globalCompositeOperation = 'source-in'; y.setTransform(1, 0, 0, 1, 0, 0); const g = document.createElement('canvas'); g.width = W; g.height = H; this.stage.draw(g.getContext('2d', { willReadFrequently: true }), ground.id, { ...ground.s, hide: false }, at(ground.m), null, S.y); y.globalAlpha = 1; y.drawImage(g, 0, 0); const base = y.getImageData(0, 0, W, H).data; c.width = g.width = 0;
      const x = squares.getContext('2d'); P = this.pieces = { kinds: new Map(), m: at(m), cut, base, x, data: x.createImageData(W, H) };
    }
    // Every square sits on whole pixels, so all of one colour and size are the same picture: each kind is drawn once, then copied as numbers. That is far quicker than a line for each.
    const { m, cut } = P, k = Math.hypot(m[0], m[1]), to = P.data.data; to.set(P.base);
    for (let i = 0; i < d.length; i += 4) {
      const S = Math.max(2, d[i + 2] / 12) / 2, key = d[i + 3] * 4096 + Math.round(S * 64); let p = P.kinds.get(key);
      if (!p) {
        const e = Math.ceil(k * S / 2 + 2), n = Math.ceil(k * S) + 2 * e, c = document.createElement('canvas'); c.width = c.height = n; const y = c.getContext('2d', { willReadFrequently: true }); y.lineCap = y.lineJoin = 'round'; y.strokeStyle = '#' + d[i + 3].toString(16).padStart(6, '0');
        y.setTransform(m[0] * S, 0, 0, m[3] * S, e + m[0] * S / 2, e + m[3] * S / 2); y.lineWidth = 1; y.beginPath(); y.moveTo(0, 1); y.lineTo(1, 1); y.lineTo(1, 0); y.lineTo(0, 0); y.stroke();
        const v = y.getImageData(0, 0, n, n).data, on = []; for (let q = 0; q < n * n; q++) if (v[q * 4 + 3]) on.push(q % n, Math.floor(q / n), v[q * 4], v[q * 4 + 1], v[q * 4 + 2], v[q * 4 + 3]); P.kinds.set(key, p = { e, on: Int32Array.from(on) }); c.width = 0;
      }
      const X = Math.round(m[0] * (d[i] / 24 - S / 2) + m[4]) - p.e, Y = Math.round(m[3] * (d[i + 1] / 24 - S / 2) + m[5]) - p.e, on = p.on;
      for (let q = 0; q < on.length; q += 6) {
        const a = X + on[q], b = Y + on[q + 1]; if (a < 0 || b < 0 || a >= W || b >= H) continue; const o = (b * W + a) * 4, A = on[q + 5] * cut[o + 3] / 255, B = to[o + 3]; if (!A) continue;
        if (A === 255 || !B) { to[o] = on[q + 2]; to[o + 1] = on[q + 3]; to[o + 2] = on[q + 4]; to[o + 3] = A; continue; }
        const f = A / 255, g = B / 255 * (1 - f), t = f + g; for (let c = 0; c < 3; c++) to[o + c] = (on[q + 2 + c] * f + to[o + c] * g) / t; to[o + 3] = t * 255;
      }
    }
    P.x.putImageData(P.data, 0, 0);
  }

  // ---- windows ----
  /** `name`: end or setup. The game stands still behind it. */
  openWindow(name, id, view, state, again) {
    this.closeNote(); this.ask(''); if (!this.window) { this.before = this.rules.hud().speed; if (this.before) this.rules.speed(0); } this.window = name; this.again = again; this.options.sound?.options(name === 'setup'); this.shade?.drop(); this.wall?.remove(); this.wall = document.createElement('div'); this.wall.style.cssText = 'position:absolute;inset:0'; this.root.append(this.wall);
    const [X, Y, Z] = this.places.VIEW[view], V = Screen.now.wide, s = this.shade = new Scene(this.root, this.stage, [0, 0, V.W, 500]).add('w', id, [Z, 0, 0, Z, X, Y], state); // The dark behind it, on a canvas of its own: only its strength changes.
    this.dark?.drop(); this.dark = new Scene(this.root, this.stage, [0, 0, V.W, 500]).add('w', id, [Z, 0, 0, Z, X, Y], { only: 'mcBG', kids: { mcBG: { alpha: 1 } } }); this.root.insertBefore(this.dark.canvas, s.canvas); this.dark.canvas.style.opacity = 0; this.dark.level = 0; this.dark.wait = 0; this.dark.most = name === 'end' ? 256 : 128; (state.kids ??= {}).mcBG = { hide: true }; s.all(); s.press = (path, data, label) => { const b = s.button('w.' + path, { ...data, look: 'w.' + path }, label); b.scene = s; return b; }; return s;
  }
  closeWindow() { if (!this.window) return; const over = this.window === 'end'; this.window = ''; this.again = null; this.options.sound?.options(false); this.shade?.drop(); this.shade = null; this.dark?.drop(); this.dark = null; this.wall?.remove(); if (this.before && !over) this.rules.speed(this.before); this.hud = this.rules.hud(); this.speedLook(); }
  menu() { document.getElementById('dot').click(); }
  setup() {
    const T = id => this.own.lines(id)[0].map(r => r.text).join(''), s = this.openWindow('setup', Hud.SETUP, 'options', { kids: { mcUP: { frame: 3 }, mcEL: {}, mcSM: {}, mcSL: {}, 20: {}, 24: {} } }, () => this.setup()); s.press(5, { act: 'done' }, 'OK');
    for (const [k, path, id] of Hud.OPTIONS) { const b = s.press(path, { act: 'option', v: k, fixed: 1 }, T(id)); b.setAttribute('role', 'switch'); } this.optionLook();
    // Ours, in the free corner of the window beside its OK: how finely everything is drawn.
    const ok = s.rect('w.5'), row = document.createElement('div'); row.className = 'fine-row'; row.innerHTML = '<b>Resolution</b>'; row.append(Resolution.buttons()); row.where = [s.rect('w.mcUP')[0], ok[1] - 12, ok[0] - 12, ok[3] - 3]; row.least = 0; s.buttons.push(row); this.root.append(row); s.place(row);
  }
  optionLook() { for (const [k, path] of Hud.OPTIONS) { this.shade.set('w.' + path, { frame: this.settings[k] ? 2 : 1 }); this.shade.buttons.find(b => b.dataset.v === k).ariaChecked = String(!!this.settings[k]); } }
  applySettings() { if (!this.settings) return; const { smooth, lines, lasers, stars, clear, volume, music } = this.settings; this.options.sound?.setVolume(volume); this.options.sound?.setMusic(music); this.camera.smooth = smooth; this.camera.starsMove = stars; this.camera.changed = true; this.rules.option(0, !lines); this.rules.option(1, !lasers); this.rules.option(2, clear); }
  end(h) {
    this.shift = false; this.stopCarry(); this.touch.reset(); this.select(0); if (this.window) this.closeWindow(); this.options.ended?.(h); const won = h.over === 2, [title, words] = Hud.words(this.level, won, h, this.mission.sim.read(15)), { sim } = this.mission, count = sim.graph(), numbers = new Float64Array(sim.memory.buffer, sim.buffer(), count * 2), g = { list: Array.from({ length: count }, (_, i) => [numbers[i * 2], numbers[i * 2 + 1]]) }; for (const [i, k] of ['energy', 'mining'].entries()) g[k] = g.list.reduce((m, r) => Math.max(m, r[i]), 0); this.first.card?.(this, '');
    const plot = (k, max, colour) => ({ passing: true, after: (x, m) => { // the line, and a fifth of its colour below it
      const l = g.list, w = 270 / l.length, y = v => max ? 100 - 100 / max * v : 0; x.setTransform(...m); x.globalAlpha = 1; x.lineWidth = 1; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(0, 100); l.forEach((r, i) => x.lineTo(i * w, y(r[k]))); x.lineTo(270, 100); x.fillStyle = `rgba(${colour},.2)`; x.fill(); x.closePath(); x.strokeStyle = `rgb(${colour})`; x.stroke(); } });
    const show = () => { const s = this.openWindow('end', Hud.END, 'gameOver', { kids: { mcMessage: { frame: won ? 1 : 2, kids: { mcTitle: { text: title }, mcText: { text: words }, energyTitle: { text: `Energy Reserves [${g.energy} units max]` }, miningTitle: { text: `Minerals per minute [${g.mining * 20} peak]` }, mcGraphEnergy: plot(0, g.energy, '0,255,255'), mcGraphMining: plot(1, g.mining, '0,255,0'), mcSame: { hide: this.level > 100 } } } } }, show), W = id => this.own.text(id); s.press('mcMessage.11', { act: 'yes', v: 'quit' }, W(871)); s.press('mcMessage.14', { act: 'yes', v: 'restart' }, W(874)); if (this.level < 100) s.press('mcMessage.mcSame', { act: 'yes', v: 'same' }, W(878)); }; show();
  }

  // ---- what the training and the bonus modes still need, until their own art is in use ----
  show(id, on) { const e = this.el[id]; if (e && e.hidden === on) e.hidden = !on; }
  html(id, words = this.words) { return words.lines(id).map(l => l.map(r => `<span style="color:${r.colour}">${r.text.replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;')}</span>`).join('')).join(' '); }
  text() { }

  // ---- keyboard, as in the original ----
  key(e) {
    if (this.root.hidden || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'escape') { if (this.window === 'setup') this.closeWindow(); else if (this.carrying) this.stopCarry(); else this.select(0); return; }
    if (this.window) return; if (k === 'shift' && this.carrying && !this.multi) { this.shift = true; this.setMulti(true); return; } if (/^[1-7]$/.test(k)) return void (this.offered(this.shop[k - 1]) && this.startCarry(this.shop[k - 1]));
    const id = { u: 'upgrade', ' ': 'upgrade', t: 'plasma', p: 'pulse', r: 'sell' }[k]; if (id) { e.preventDefault(); const find = id => this.acts.find(b => !b.hidden && b.dataset.act === id), b = find(id) || id === 'upgrade' && find('pulse'); if (b) this.act(b); return; }
    if ((k === 'q' || k === 'e') && !this.camera.sized) { const { x, y, zoom } = this.mission.camera; this.camera.glide(x, y, (this.camera.goal?.[2] ?? zoom) + (k === 'q' ? 30 : -30)); return; } const way = { arrowleft: [1, 0], a: [1, 0], arrowright: [-1, 0], d: [-1, 0], arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1] }[k];
    if (way) { this.keys ??= new Map(); if (!this.keys.has(k)) { this.keys.set(k, way); const off = u => { if (u.type === 'blur' || u.key.toLowerCase() === k) { this.keys.delete(k); removeEventListener('keyup', off); removeEventListener('blur', off); } }; addEventListener('keyup', off); addEventListener('blur', off); } }
  }
  steer(ms) { for (const [x, y] of this.keys.values()) this.camera.drag(x * ms * .5, y * ms * .5); }

  /** A number as the original writes it. */
  static n(v) { return String(+(+v || 0).toPrecision(15)); }
  /** Title and words of the closing window, as the original's script puts them together. */
  static words(L, won, h, sent) {
    const t = clock(h.time), n = Hud.n, facts = `<b>Total ships killed:</b> ${n(h.kills)}<br><b>Minerals mined:</b> ${n(h.mined)}<br><b>Play Time:</b> ${t}`, part = Math.trunc(100 / h.goal * h.mined) || 0, two = '<br><br>';
    if (won) return {
      1: ['Training Complete', `Level 1 training is completed.${two}Now to learn how to defend yourself!`], 2: ['Training Complete', `Level 2 training is completed.${two}You can now play all other modes!`],
      3: ['Level Complete!', `You have completed the "Easy" mission.${two}Do you think you can do as well on "Normal?"${two}${facts}`], 4: ['Level Complete!', `You have completed the "Normal" mission, pretty impressive!${two}Do you think you can do as well on "hard?"${two}${facts}`],
      5: ['Level Complete!', `You have completed the "Hard" level!${two}Think you can complete "Madness"?${two}${facts}`], 6: ['Level Complete!', `You have completed the "Madness" level!${two}Check out the "Survivor", "Wave" and "Speed Miner" modes.${two}${facts}`], 11: ['Wave Mode Completed!', `You have survived all the waves!${two}${facts}`],
      12: ['100% Complete!', `You have completed the Speed Miner bonus mode in ${t}${two}The key to a good time is to never run low on energy and to build A LOT of upgraded miners. Never keep minerals in the bank, spend them as quickly as you can on miners!`],
      103: ['Mission Complete!', `You survived for 10 minutes, well done! I think you are ready for the next mission.${two}${facts}`], 106: ['Mission Complete!', `You defended yourself against the Mother ships, watch out for them in future missions!${two}${facts}`],
      109: ['Mission Complete!', 'You survived for 20 minutes with the full force of the enemy attacking you! If you want more of a challenge check out the Mining and Survival modes in the main menu.'],
      110: ['Mission Complete!', `${Tenth.WON}${two}${facts}`] }[L] || ['Mission Complete!', `You reached your mining goal in ${t}${two}${facts}`];
    const round = { 3: ',', 4: " (well this isn't the Easy mode) but", 5: ' (well you are playing it on "Hard") but', 6: ' (well you are playing it on "Madness") but' }[L]; let words;
    if (round) words = `The pirates won this round${round} you can always try again.${two}${facts}<br><b>Percent Completed: ${part}%`; else if (L > 7 && L < 11) words = `You managed to last for ${t}.${two}${facts}${two}Think you can last longer next time?`; else if (L === 12) words = 'Eh? Did you sell up and run away?';
    else if (L === 11) words = `Better luck next time, maybe try sending the waves in a different order${two}<b>Waves Sent:</b> ${sent}<br>${facts}${two}Think you can do better?`; else if (L === 13) words = `<b>Total ships killed:</b> ${n(h.kills)}<br><b>Play Time:</b> ${t}<br><b>Waves Sent:</b> ${sent}`;
    else if (L === 106) words = 'The Mother Ships destroyed your base. Missiles and THELs are the only way to defend against their long range. Pulse Lasers also will help you destroy their fighter ships.'; else if (L > 100) words = `You managed to mine ${part}% of the asteroid field. Better luck next time.${two}${facts}`; else return ['Success', '12345678910111213']; // the original leaves its placeholders after a lost training
    return ['Defeated', words];
  }
}
Object.assign(Hud, {
  /** Clips that the original puts on the screen by itself: the reminder, a warning, the closing window, Setup. */
  NOTE: 1067, WARN: 982, END: 885, SETUP: 862,
  /** Name in the original, number for the rules, price, its text for screen readers, frame of its note. */
  CARDS: [['bRelay', 0, 20, 1107, 2], ['bMiner', 6, 45, 1114, 4], ['bEnergy', 1, 200, 1110, 3], ['bStore', 2, 300, 1119, 6], ['bRepair', 3, 300, 1117, 5], ['bLaser', 4, 100, 1125, 7], ['bRocket', 5, 400, 1122, 8]],
  /** Setting, its box in the window, its text; the last one is drawn the other way round. */
  OPTIONS: [['smooth', 'mcSM', 848], ['lines', 'mcEL', 847], ['lasers', 'mcSL', 849], ['stars', '24', 851], ['clear', '20', 850]],
});
