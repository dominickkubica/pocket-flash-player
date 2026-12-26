// The player's screen on top of a running mission: top bar, structures, panels, minimap, windows.
// Only what changed is written to the page. Words and pictures of the game come from the player's own file.
'use strict';
const STATIONS = [ // in the order of the buttons; `kind` as in Commands.pick; numbers of the game's own drawings and texts
  { kind: 0, price: 20, art: [[1217, 0, 0]], name: 1219, note: 1241 },
  { kind: 6, price: 45, art: [[1224, 0, 0]], name: 1226, note: 1243 },
  { kind: 1, price: 200, art: [[66, 25, 20]], name: 1222, note: 1242 },
  { kind: 2, price: 300, art: [[147, 25, 20], [149, 17.2, 26.5, 1.25]], name: 1231, note: 1245 },
  { kind: 3, price: 300, art: [[202, 25, 19]], name: 1229, note: 1244 },
  { kind: 4, price: 100, art: [[232, 25, 19]], name: 1237, note: 1246 },
  { kind: 5, price: 400, art: [[413, 25, 19]], name: 1234, note: 1247 },
];
const SHIPS = ['', ['fighters', '#ff0000'], ['missile ships', '#66ff00'], ['exploders', '#ff6600'], ['ring ships', '#ffff00'], ['swarmers', '#cccccc'], ['mother ships', '#ff00ff'], ['fighters', '#ff00ff'], ['', '#ff00ff']];
const SHIP_NAMES = ['', 'Fighter', 'Missile Ship', 'Exploder', 'Ring Ship', 'Swarmer', 'Mother Ship', 'Mother Ship Fighter', 'Unidentified Object'];
const OPTIONS = [['smooth', 975], ['lines', 974], ['lasers', 976], ['stars', 978]];
const RICH = [[200, '#00ff00'], [100, '#a0ee18'], [50, '#eeb918'], [10, '#ee6e18'], [0, '#ee1818'], [-1, '#ff0000']];
const pad = n => String(n).padStart(2, '0'), clock = s => { s = Math.trunc(s); return pad(Math.trunc(s / 60)) + ':' + pad(s % 60); };
const grouped = n => Math.trunc(n).toString().replace(/\B(?=(\d{3})+$)/g, ',');

class Interface {
  /** `options`: title, quit(), restart(sameField), next(), ended(state) -> whether there is a next mission, sound (from Sound.open), key for the settings or none, selectShips. */
  static async open(root, mission, options = {}) {
    const ui = new Interface(); Object.assign(ui, { root, mission, options, first: typeof FirstScreen !== 'undefined' && !mission.game.id('ship8') ? FirstScreen : null, words: Words.open(mission.game), rules: new Commands(mission.sim) });
    if (ui.first) { ui.own = ui.words; ui.words = FirstScreen.words(ui.words); }
    ui.camera = new Camera(mission); ui.restart(); ui.build(); await ui.pictures(); ui.touch = new Touch(root, ui.camera, ui);
    ui.settings = { smooth: true, lines: true, lasers: true, stars: true, volume: 75, music: true, ...ui.stored() }; ui.applySettings(); ui.layout(); ui.watchEdges(); ui.refresh(); return ui;
  }
  /** Forgets all about the last mission. `m`: the new one, from Level.start. */
  restart(m) {
    if (m) this.level = 100 + m.id;
    if (this.el) { this.shift = false; this.stopCarry(); this.touch?.reset(); } // an empty hand and Multi off, whatever ended the mission
    this.steps = 0; this.chosen = 0; this.about = null; this.carrying = null; this.multi = false; this.wave = -1; this.graph = []; this.every = 80; this.window = ''; this.sold = { t: -1e9 };
    if (this.el) { this.show('waves', false); this.el.waves.replaceChildren(); this.show('shade', false); this.closeAsk(); this.closeNote(); this.showActions(false); this.hold(null); this.show('info', false); this.camera.goal = null; this.camera.set(0, 0, 100); this.applySettings(); this.offer(m?.can); this.first?.begin(this, m); }
  }
  stored() { try { return JSON.parse(localStorage.getItem(this.options.key) || '{}'); } catch { return {}; } }

  /** Which stations may be built, by their number; all if left out. */
  offer(can) { STATIONS.forEach((s, i) => { this.shop[i].hidden = !!can && !can[s.kind]; }); }

  // ---- building the page ----
  build() {
    const button = (act, text, more = '') => `<button type="button" data-act="${act}" ${more}>${text}</button>`;
    const W = id => this.words.text(id), html = id => this.html(id);
    this.root.classList.add('ui');
    this.root.innerHTML = `<div class="bar"><div class="speeds">${[['0', 1353], ['0.5', 1349], ['1', 1357], ['4', 1344]].map(([v, id]) => button('speed', `<i>${W(id)}</i>`, `data-v="${v}"`)).join('')}</div>
      <div class="goal"><b data-id="title"></b><span data-id="time"></span><div class="track"><div class="fill good" data-id="goalFill"></div><em data-id="goal"></em></div></div>
      <div class="ways">${button('ask', `<i>${W(1379)}</i>`, 'data-v="quit"')}${button('ask', `<i>${W(1362)}</i>`, 'data-v="restart"')}${button('setup', `<i>${W(1384)}</i>`)}</div></div>
      <button type="button" class="menu" data-act="menu" aria-label="Menu"><i></i></button>
      <div class="tools" data-id="tools" hidden>${button('cancel', 'Cancel')}${button('multi', 'Multi', 'aria-pressed="false"')}</div>
      <div class="waves" data-id="waves" hidden></div>
      <div class="cards"><div class="card map"><div class="mini" data-map><canvas data-id="mini"></canvas><div class="view" data-id="view"></div></div>
        <div class="stock"><b data-id="minerals"></b><small data-id="income"></small><span data-id="energy"></span><div class="track low"><div class="fill power" data-id="energyFill"></div></div></div></div>
        <div class="card info" data-id="info" hidden><b data-id="name"></b><div class="rows">${['a', 'b', 'c'].map(k => `<div class="row" data-id="${k}Row"><span data-id="${k}"></span><div class="track low"><div class="fill ${k}" data-id="${k}Fill"></div></div></div>`).join('')}</div>
        <div class="facts"><span data-id="d"></span><span data-id="e"></span><strong data-id="f"></strong></div></div></div>
      <div class="shop" data-id="shop">${STATIONS.map((s, i) => `<button type="button" data-act="build" data-build="${i}" data-note="${s.note}" aria-label="${W(s.name)}, ${s.price} minerals"><canvas></canvas><em>${s.price}m</em><b>${this.words.lines(s.name).map(l => l.map(r => r.text).join('')).join('<br>')}</b><span class="info">${W(1215)}</span></button>`).join('')}</div>
      <div class="acts" data-id="acts" hidden>${[['toggle', ''], ['upgrade', ''], ['pulse', ''], ['plasma', ''], ['sell', '']].map(([a]) => button(a, '<span></span>', `data-id="${a}"`)).join('')}</div>
      <div class="note" data-id="note" hidden></div><div class="extra" data-id="extra" hidden></div><div class="ask" data-id="ask" hidden></div><div class="shade" data-id="shade" hidden></div>`;
    this.el = {}; for (const e of this.root.querySelectorAll('[data-id]')) this.el[e.dataset.id] = e;
    this.speeds = [...this.root.querySelectorAll('[data-act=speed]')]; this.shop = [...this.el.shop.children]; this.was = new Map(); this.bars = new Map();
    this.text('title', this.options.title || ''); this.probe = document.createElement('div'); this.probe.className = 'probe'; this.root.append(this.probe);
    addEventListener('keydown', e => this.key(e)); addEventListener('keyup', e => { if (e.key === 'Shift' && this.shift) { this.shift = false; this.setMulti(false); } });
  }
  /** A text of the game with its colours, escaped. */
  html(id, words = this.words) { return words.lines(id).map(l => l.map(r => `<span style="color:${r.colour}">${r.text.replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;')}</span>`).join('')).join(' '); }
  /** The structures as drawn on the original's buttons, 52 wide. */
  async pictures() {
    const { game } = this.mission, own = id => this.first?.ART[id] ?? id, lists = STATIONS.map(s => s.art.flatMap(([id, x, y, k = 1]) => Art.flatten(game, own(id), 0, [k, 0, 0, 1, x, y]))), images = await Art.prepare(game, lists), w = Math.ceil(36 * devicePixelRatio), h = Math.ceil(32 * devicePixelRatio);
    this.shop.forEach((b, i) => {
      const c = b.querySelector('canvas'); c.width = w; c.height = h;
      const [l, r, t, u] = game.part(own(STATIONS[i].art[0][0])).bounds, [, x, y] = STATIONS[i].art[0], k = Math.min(w / (r - l), h / (u - t)) * .96;
      Art.paint(c.getContext('2d'), images, lists[i], [k, 0, 0, k, w / 2 - (x + (l + r) / 2) * k, h / 2 - (y + (t + u) / 2) * k], 1);
    });
  }

  // ---- size of the screen ----
  layout() {
    const s = getComputedStyle(this.probe), edges = ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(s['padding' + k])), S = Screen.now, H = Screen.h, up = H > Screen.w, turn = S?.turned ? 0 : screen.orientation?.angle ?? window.orientation;
    const [t, r, b, l] = S?.turned ? [0, S.r, S.b, S.l] : edges; // the page itself lies when the phone stands
    // iOS keeps both ends free in landscape; only the end with the cut-out needs it.
    const left = l > 20 && r > 20 && (turn === 270 || turn === -90) ? 12 : Math.max(l, 8), right = r > 20 && l > 20 && turn === 90 ? 8 : Math.max(r, 8), low = Math.max(b, 6), bar = up ? 92 : 40, cards = up ? 112 : 104;
    const room = H - (up ? t + bar + 60 + low + cards + 12 : t + bar + 6 + low), cell = Math.min(up ? 84 : 92, (room - 18) / 4), wide = Math.min(74, Math.max(52, cell * .88));
    for (const [k, v] of Object.entries({ left, right, low, top: t, bar, cards, cell, wide })) this.root.style.setProperty('--' + k, v.toFixed(1) + 'px');
    this.up = up; this.root.classList.toggle('up', up); const c = this.el.mini, d = devicePixelRatio; c.width = Math.round(136 * d); c.height = Math.round(96 * d); this.pen = c.getContext('2d');
    this.rules.hair(devicePixelRatio); this.camera.changed = true; this.dirty = true;
  }

  /** The edges to keep free can change a moment after the size of the page does, when the phone is turned. */
  watchEdges() { const again = () => { if (this.probe.isConnected) this.layout(); }; new ResizeObserver(again).observe(this.probe, { box: 'border-box' }); addEventListener('orientationchange', again); }

  // ---- writing only what changed ----
  text(id, v) { if (this.was.get(id) === v) return; this.was.set(id, v); this.el[id].textContent = v; }
  style(id, key, v) { const k = id + key; if (this.was.get(k) === v) return; this.was.set(k, v); this.el[id].style[key] = v; }
  show(id, on) { if (this.el[id].hidden === !on) return; this.el[id].hidden = !on; }
  /** `part` from 0 to 1, in steps of half a percent. */
  fill(id, part) { this.style(id, 'transform', `scaleX(${Math.round(Math.max(0, Math.min(1, part || 0)) * 200) / 200})`); }

  // ---- called by the loop ----
  /** After every step of the rules, paused or not. */
  step() {
    const n = ++this.steps; this.first?.step(this);
    if (n % 8 === 0) this.stock(this.rules.minerals());
    if (n % 10 === 0) this.refresh();
    if (n % 15 === 0) this.drawDots();
  }
  /** Before each picture; `ms` since the last one. */
  frame(ms) {
    if (this.keys?.size) this.steer(ms);
    const moved = this.camera.frame(ms); if (moved) this.drawView();
    // The map moved under it, or something was built or lost next to it.
    if (this.at && (moved || this.steps - this.placed >= 10)) this.carry(...this.at);
  }
  stock(m) {
    const v = Math.trunc(m); if (v === this.shown) return; this.shown = v; this.text('minerals', v + ' minerals'); this.style('minerals', 'color', RICH.find(([n]) => m > n)?.[1] ?? '#ff0000'); this.afford(m);
  }
  afford(m) { STATIONS.forEach((s, i) => { const off = m < s.price; if (s.off !== off || this.shop[i].ariaDisabled === null) { s.off = off; this.shop[i].ariaDisabled = String(off); } }); }
  refresh() {
    const h = this.hud = this.rules.hud(); this.stock(h.minerals);
    if (this.steps % 20 === 0 || !this.was.has('energy')) {
      this.text('energy', `${Math.trunc(h.energy)} energy (${h.full ? Math.trunc(100 / h.full * h.energy) : 0}%)`); this.fill('energyFill', h.energy / h.full); this.text('income', Math.trunc(h.income) + ' minerals per minute');
    }
    if (this.pace !== h.speed) { this.pace = h.speed; for (const b of this.speeds) b.ariaPressed = String(+b.dataset.v === h.speed); }
    this.goal(h); this.panel(); this.waves(h);
    if (this.steps % this.every === 0) { this.graph.push([h.energy, h.mining, h.mined]); if (this.graph.length > 240) { this.graph = this.graph.filter((_, i) => i % 2); this.every *= 2; } this.peak = Math.max(this.peak || 0, h.full); }
    if (h.over && this.window !== 'end') this.end(h);
  }
  goal(h) {
    const t = clock(h.time);
    if (this.first) return this.first.goal(this, h);
    if (h.level === 2) { this.text('time', t); this.text('goal', `Survive for ${clock(Math.max(0, 300 - h.time))}`); this.fill('goalFill', h.time / 300); }
    else if (h.level === 3 || h.level === 4) { this.text('time', t); this.text('goal', `${Math.trunc(h.progress)}% completed`); this.fill('goalFill', h.progress / 100); }
    else if (h.level === 5) { this.text('time', t); this.text('goal', 'Destroy all the enemy ships!'); this.fill('goalFill', 0); }
    else { const p = h.goal > 0 ? h.mined / h.goal : 0; this.text('time', t); this.text('goal', `${Math.trunc(h.mined)} mined [${Math.trunc(p * 100)}%]`); this.fill('goalFill', p); }
  }
  /** Warns of every wave for 20 seconds. */
  waves(h) {
    if (this.wave < 0) this.wave = h.wave; const now = performance.now(), box = this.el.waves;
    while (this.wave < h.wave) this.warn(...this.rules.wave(this.wave++));
    while (box.firstChild && box.firstChild.until < now) box.firstChild.remove(); this.show('waves', !!box.firstChild);
  }

  warn(type, n) {
    const box = this.el.waves, [name, colour] = SHIPS[type] || SHIPS[8], e = document.createElement('div'); e.textContent = name ? `${n} ${name} detected` : 'Unidentified Object'; e.style.color = colour; e.until = performance.now() + 20000; box.append(e); while (box.children.length > 3) box.firstChild.remove(); this.show('waves', true);
  }

  // ---- what is selected ----
  panel() {
    if (!this.chosen) return;
    const s = this.about = this.rules.selected(); if (!s) return this.select(0);
    const row = (k, text, part) => { this.style(k + 'Row', 'display', text === null ? 'none' : ''); if (text !== null) { this.text(k, text); this.fill(k + 'Fill', part); } };
    const facts = (d = '', e = '', f = '') => { this.text('d', d); this.text('e', e); this.text('f', f); }, health = () => row('c', `Health ${Math.trunc(s.life)}`, s.life / s.maxLife);
    if (s.kind === 'asteroid') { const left = Math.trunc(s.energy); this.text('name', `${Math.round(s.size)} ton Asteroid`); row('a', null); row('b', left > 0 ? `${left} minerals` : 'Mined dry', s.energy / s.full); row('c', null); facts(); this.showActions(false); return; }
    if (s.kind === 'ship') { this.text('name', SHIP_NAMES[s.sub] || 'Enemy Ship'); row('a', null); row('b', null); health(); facts(); this.showActions(false); return; }
    if (s.kind === 'target') { this.text('name', this.options.target || 'Objective'); row('a', null); row('b', null); health(); facts(); this.showActions(false); return; }
    const L = s.level, name = { relay: 'Energy Relay', miner: `Mineral Miner Level ${L}`, laser: ['Basic Laser', `Pulse Laser ${L}`, `${this.up ? 'THEL' : 'Tactical High Energy Laser'} Level ${L}`][s.sub], launcher: `Missile Launcher ${L}`, store: `Energy Store Level ${L}`, solar: `Solar Station ${L}`, repair: `Repair Station Level ${L}` }[s.kind];
    const built = s.kind === 'relay' ? 100 / s.target * s.built : 100 / (s.lastTarget - s.target) * (s.lastTarget - s.built), done = s.built === s.target, p = done ? 100 : Math.max(0, Math.min(100, Math.trunc(built) || 0));
    this.text('name', name); row('a', p < 100 ? `${this.up ? 'Built' : 'Construction'} ${p}%` : null, p / 100); health();
    if (s.kind === 'relay' || s.kind === 'launcher' || s.kind === 'repair') row('b', null); else row('b', `Energy ${Math.trunc(s.energy)}`, s.kind === 'laser' ? s.energy / (s.needed / 2) : s.energy / s.full);
    switch (s.kind) {
      case 'relay': facts(`Linked with ${s.links}/6 structures.`); break;
      case 'miner': facts(`Mine Rate: ${s.mines * 20} mpm`, `Total Mined: ${s.made} minerals`); break;
      case 'laser': case 'launcher': facts(`Range: ${s.range}m`, `Damage: ${s.damage}`, s.low > 0 ? 'Energy low!' : ''); break;
      case 'store': facts(`Capacity: ${s.full} units`); break;
      case 'solar': this.short = s.energy < 1 || (this.short && s.energy <= 3); facts(`Efficiency: ${Math.trunc(s.efficiency * 1000) / 10}%`, `Energy Produced: ${Math.trunc(s.made)} units`, this.short ? 'High demand, energy low!' : ''); break;
      case 'repair': facts(`Repair Bots ${s.drones}/${s.maxDrones} units`, `Repair Range: ${s.range}m`); break;
    }
    this.showActions(true); this.actions(s, done && !s.changing);
  }
  actions(s, ready) {
    const set = (id, text, enabled = true, look = '') => {
      const e = this.el[id], key = `${text}|${enabled}|${look}`; if (this.was.get('act' + id) === key) return; this.was.set('act' + id, key); e.hidden = !text; if (text) { e.firstChild.textContent = text; e.ariaDisabled = String(!enabled); e.dataset.look = look; }
    };
    const m = this.hud.minerals, more = s.upgrades > 0 && ready, basic = s.kind === 'laser' && s.sub === 0, note = { miner: 1251, solar: 1249, store: 1253, repair: 1259, launcher: 1256, laser: s.sub === 1 ? 1257 : 1258 }[s.kind];
    set('toggle', s.kind === 'miner' ? `All Miners ${this.hud.miners ? 'ON' : 'OFF'}` : s.kind === 'launcher' ? `All Missiles ${this.hud.launchers ? 'ON' : 'OFF'}` : '', this.hud.speed > 0, (s.kind === 'miner' ? this.hud.miners : this.hud.launchers) ? '' : 'off');
    set('upgrade', more && !basic ? `Upgrade ${s.price}m` : '', m >= s.price); set('pulse', more && basic ? 'Pulser 100m' : '', m >= 100); set('plasma', more && basic ? 'THEL 500m' : '', m >= 500);
    set('sell', s.kind === 'relay' ? `Recycle for ${s.value}m` : `Recycle ${s.value}m`);
    this.el.toggle.dataset.note = s.kind === 'miner' ? 1261 : 1262; if (note) this.el.upgrade.dataset.note = note; this.el.pulse.dataset.note = 1254; this.el.plasma.dataset.note = 1255;
  }
  showActions(on) { this.show('acts', on); this.show('shop', !on); }
  select(name) {
    this.closeNote(); this.chosen = name; this.short = false; const s = name ? (this.rules.select(name), this.rules.selected()) : (this.rules.select(0), null);
    // A thin ring around a small thing is hard to see when zoomed out.
    if (s) { const least = 34 / this.camera.scale; if (s.size + 10 < least) this.rules.select(name, least); }
    this.chosen = s ? name : 0; this.about = s; this.show('info', !!s); if (s) { this.hud = this.rules.hud(); this.panel(); } else this.showActions(false);
  }

  // ---- called by the fingers ----
  tap(x, y) {
    this.closeNote(); this.closeAsk(); const [mx, my] = this.camera.toMap(x, y); this.select(this.rules.at(mx, my, 19 / this.camera.scale));
  }
  act(b) {
    if (b.disabled) return;
    const { act, v } = b.dataset, now = performance.now();
    if (act !== 'ask' && act !== 'yes') this.closeAsk();
    // A second tap right after Recycle or Upgrade is meant for the button that was there.
    const r = Screen.box(b), x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (now - this.sold.t < 400 && Math.hypot(x - this.sold.x, y - this.sold.y) < 60) { this.sold.t = now; return; }
    if (b.ariaDisabled === 'true' && act !== 'build') return;
    if (act === 'speed' || act === 'setup' || act === 'ask') this.options.sound?.button('buttonClick');
    // The panel is up to ten steps old: ask again what is chosen now, so that a new station with the old one's number is never upgraded or sold in its place.
    const s = this.about = this.chosen ? this.rules.selected() : null, spend = () => { this.sold = { t: now, x, y }; }; if (!s && /^(toggle|upgrade|pulse|plasma|sell)$/.test(act)) { this.select(0); return; }
    switch (act) {
      case 'speed': this.rules.speed(+v); this.refresh(); break;
      case 'build': this.closeNote(); if (this.carrying === b) this.stopCarry(); else this.startCarry(b); break;
      case 'cancel': this.stopCarry(); break;
      case 'multi': this.setMulti(!this.multi); break;
      case 'toggle': this.rules.toggle(s.kind === 'miner' ? 0 : 1); this.refresh(); break;
      case 'upgrade': case 'pulse': case 'plasma': spend(); this.closeNote(); this.rules.upgrade(s.slot, act === 'upgrade' ? 0 : act === 'pulse' ? 1 : 2); this.refresh(); break;
      case 'sell': spend(); this.closeNote(); this.rules.sell(s.slot); this.select(0); this.refresh(); break;
      case 'menu': this.stopCarry(); this.menu(); break;
      case 'setup': this.stopCarry(); this.setup(); break;
      case 'ask': this.ask(v); break;
      case 'yes': this.closeAsk(); this.leave(v); break;
      case 'no': this.closeAsk(); break;
      case 'resume': this.closeWindow(); break;
      case 'first': this.first.act(this, b); break;
      case 'option': { this.settings[v] = !this.settings[v]; b.ariaChecked = String(this.settings[v]); this.applySettings(); this.keep(); break; }
    }
  }
  leave(v) { this.closeWindow(); this.stopCarry(); v === 'quit' ? this.options.quit?.() : v === 'next' ? this.options.next?.() : this.options.restart?.(v === 'same'); }
  keep() { if (this.options.key) try { localStorage.setItem(this.options.key, JSON.stringify(this.settings)); } catch { } }
  /** Whether a mission can be played again on the same asteroids. The Space Game keeps that to its other modes. */
  get again() { return !this.first || this.level < 100; }
  /** A finger on the volume. */
  slide(b, x, y) { if (b.dataset.slide) return this.first.slide(this, b, x, y); const r = Screen.box(b), v = this.settings.volume = Math.round(Math.max(0, Math.min(1, (x - r.x) / r.width)) * 100); b.firstChild.style.transform = `scaleX(${v / 100})`; b.setAttribute('aria-valuenow', v); this.applySettings(); this.keep(); }
  note(b) {
    const e = this.el.note; if (!e.hidden && e.of === b) return this.closeNote(); this.closeNote(); e.of = b; e.innerHTML = `<b>${b.firstElementChild.tagName === 'CANVAS' ? b.querySelector('b').innerText.replace(/\s+/g, ' ') + ' · ' + b.querySelector('em').textContent : b.textContent}</b>${this.html(+b.dataset.note)}`; e.hidden = false; b.classList.add('told');
  }
  closeNote() { const e = this.el.note; if (e.hidden) return; e.hidden = true; e.of?.classList.remove('told'); e.of = null; }
  minimap(x, y) { if (this.camera.fixed) return; const r = Screen.box(this.el.mini), k = 170 / r.width * 24; this.camera.glide(-(x - r.x - r.width / 2) * k, -(y - r.y - r.height / 2) * k); }

  // ---- carrying a station ----
  startCarry(b) {
    this.closeNote(); if (this.carrying) this.rules.pick(7); this.select(0); const s = STATIONS[+b.dataset.build]; this.rules.pick(s.kind); this.at = null;
    if (this.rules.minerals() < s.price) { this.rules.pick(7); this.hold(null); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); return false; }
    this.hold(b); return true;
  }
  hold(b) {
    if (this.carrying !== b) { this.carrying?.classList.remove('held'); b?.classList.add('held'); this.carrying = b; } if (!b) { this.at = null; if (!this.shift) this.setMulti(false); } this.show('tools', !!b);
  }
  setMulti(on) { this.multi = on; this.root.querySelector('[data-act=multi]').ariaPressed = String(on); }
  /** `lift` from 0 to 1: how far the station floats above the finger, to be seen. */
  carry(x, y, lift) { if (!this.carrying) return; this.at = [x, y, lift]; this.placed = this.steps; const [mx, my] = this.camera.toMap(x, y - Touch.LIFT * lift); this.rules.movePick(mx, my); }
  /** The finger let go over the map. */
  drop() {
    if (!this.carrying) return; const b = this.carrying; if (this.at) this.carry(...this.at);
    // With no room there it stays on the map, marked red, until the next touch.
    const there = this.at; this.at = null; if (!there || !this.rules.hud().fits || !this.rules.putPick()) return;
    this.stock(this.rules.minerals());
    if (this.multi) { const { multi } = this; if (this.startCarry(b)) this.setMulti(multi); } else this.hold(null);
  }
  /** Back on its button: still in hand, but not on the map. */
  away() { this.rules.movePick(-20000, 20); this.at = null; }
  stopCarry() { if (this.carrying) this.rules.pick(7); this.hold(null); }

  // ---- minimap ----
  drawDots() {
    const { pen: g, mission: m } = this, c = this.el.mini, k = c.width / 170, d = this.rules.dots(); g.clearRect(0, 0, c.width, c.height); let last = -1;
    for (let i = 0; i < d.length; i += 4) { const s = Math.max(2, d[i + 2] / 24 * 2) * k, colour = d[i + 3]; if (colour !== last) g.fillStyle = '#' + (last = colour).toString(16).padStart(6, '0'); g.fillRect(c.width / 2 + d[i] / 24 * k - s / 2, c.height / 2 + d[i + 1] / 24 * k - s / 2, s, s); }
  }
  drawView() {
    const w = this.el.mini.clientWidth || 136, h = this.el.mini.clientHeight || 96, k = w / 170 / 24, { x, y } = this.mission.camera, s = this.camera.scale, a = Math.min(w + 4, Math.max(8, Screen.w / s * k)), b = Math.min(h + 4, Math.max(6, Screen.h / s * k));
    this.style('view', 'width', a.toFixed(1) + 'px'); this.style('view', 'height', b.toFixed(1) + 'px'); this.style('view', 'transform', `translate(${(w / 2 - x * k - a / 2).toFixed(1)}px,${(h / 2 - y * k - b / 2).toFixed(1)}px)`);
  }

  // ---- windows ----
  openWindow(name, html) { this.closeNote(); this.closeAsk(); if (!this.window) { this.before = this.rules.hud().speed; if (this.before) this.rules.speed(0); } this.window = name; this.options.sound?.options(name === 'setup'); this.el.shade.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; this.show('shade', true); this.refreshPace(); }
  closeWindow() { if (!this.window) return; const over = this.window === 'end'; this.window = ''; this.options.sound?.options(false); this.show('shade', false); if (this.before && !over) this.rules.speed(this.before); this.refreshPace(); }
  refreshPace() { const v = this.rules.hud().speed; this.pace = v; for (const b of this.speeds) b.ariaPressed = String(+b.dataset.v === v); }
  menu() { const b = (a, t, v = '', c = '') => `<button type="button" class="${c}" data-act="${a}" data-v="${v}">${t}</button>`; this.openWindow('menu', `<h2>Paused</h2>${b('resume', 'Resume', '', 'go')}${b('ask', this.words.text(1362), 'restart')}${b('setup', this.words.text(1384))}${b('ask', this.words.text(1379), 'quit', 'bad')}`); }
  setup() {
    this.openWindow('setup', `<h2>${this.words.text(1384)}</h2><div class="list">${OPTIONS.map(([k, id]) => { const [head, ...rest] = this.words.lines(id).map(l => l.map(r => r.text).join('')); return `<button type="button" role="switch" data-act="option" data-v="${k}" aria-checked="${this.settings[k]}"><span><b>${head}</b><small>${rest.join(' ').replace(/\s+/g, ' ')}</small></span><i></i></button>`; }).join('')}${this.options.sound ? `<div class="volume"><b>Volume</b><div data-slide role="slider" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${this.settings.volume}"><em style="transform:scaleX(${this.settings.volume / 100})"></em></div></div><button type="button" role="switch" data-act="option" data-v="music" aria-checked="${this.settings.music}"><span><b>Music</b></span><i></i></button>` : ''}</div><button type="button" class="go" data-act="resume">${this.words.text(968)}</button>`);
  }
  applySettings() {
    if (!this.settings) return; const { smooth, lines, lasers, stars, volume, music } = this.settings; this.options.sound?.setVolume(volume); this.options.sound?.setMusic(music); this.camera.smooth = smooth; this.camera.starsMove = stars; this.camera.changed = true; this.rules.option(0, !lines); this.rules.option(1, !lasers);
  }
  ask(what) {
    const e = this.el.ask; if (!e.hidden && e.of === what) return this.closeAsk(); e.of = what; const b = (a, t, v) => `<button type="button" data-act="${a}" data-v="${v}">${t}</button>`;
    e.innerHTML = `<b>${this.words.text(what === 'quit' ? 1379 : 1362)}?</b><div>${b('yes', this.words.text(1371), what)}${what === 'restart' && this.again ? b('yes', this.words.text(1375), 'same') : ''}${b('no', this.words.text(1367), '')}</div>`; e.hidden = false;
  }
  closeAsk() { this.show('ask', false); }
  end(h) {
    this.shift = false; this.stopCarry(); this.touch.reset(); this.select(0); const next = this.options.ended?.(h), won = h.over === 2, facts = `<p><b>Total ships killed:</b> ${Math.trunc(h.kills)}<br><b>Minerals mined:</b> ${Math.trunc(h.mined)}<br><b>Play Time:</b> ${clock(h.time)}</p>`;
    const more = won ? (h.score ? `<p class="score">Total Score: ${grouped(h.score)}</p>` : '') : h.level === 1 ? `<p>The pirates won this round, you can always try again.</p>` : h.level === 2 ? `<p>You managed to last for ${clock(h.time)}.</p>` : '<p>You failed to complete the mission, better luck next time.</p>';
    const last = won ? '' : h.level === 1 ? `<p><b>Percent Completed:</b> ${Math.trunc(100 / h.goal * h.mined)}%</p>` : h.level === 2 ? '<p>Think you can last longer next time?</p>' : '';
    const own = this.first?.end(this, h, won, facts);
    this.openWindow('end', `<div class="two"><div><h2 class="${won ? 'won' : 'lost'}">${own ? own[0] : won ? 'Mission Completed!' : 'Defeated'}</h2>${own ? own[1] : more + facts + last}</div><div>${this.chart(986, 0, 'cyan', v => `${Math.trunc(this.peak || 0)} units max`, this.peak)}${this.chart(987, 1, 'lime', v => `${Math.trunc(v * 20)} peak`)}</div></div>
      <div class="ends">${next ? '<button type="button" class="go" data-act="yes" data-v="next">Next mission</button>' : ''}<button type="button" class="${next ? '' : 'go'}" data-act="yes" data-v="restart">${this.words.text(991)}</button>${this.again ? `<button type="button" data-act="yes" data-v="same">${this.words.text(995)}</button>` : ''}<button type="button" data-act="yes" data-v="quit">${this.words.text(988)}</button></div>`);
  }
  chart(title, i, colour, label, top) {
    const v = this.graph.map(r => r[i]), max = Math.max(1e-9, ...v), full = Math.max(max, top || 0), p = v.map((y, x) => `${(x / Math.max(1, v.length - 1) * 270).toFixed(1)},${(98 - y / full * 94).toFixed(1)}`).join(' ');
    return `<figure><figcaption>${this.words.text(title)} [${label(v.length ? max : 0)}]</figcaption><svg viewBox="0 0 270 100" preserveAspectRatio="none">${v.length > 1 ? `<polygon points="0,100 ${p} 270,100" fill="${colour}" fill-opacity=".2"/><polyline points="${p}" fill="none" stroke="${colour}" vector-effect="non-scaling-stroke"/>` : ''}</svg></figure>`;
  }

  // ---- keyboard, as in the original ----
  key(e) {
    if (this.root.hidden || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'escape') { if (this.window && this.window !== 'end') this.closeWindow(); else if (this.carrying) this.stopCarry(); else this.select(0); return; }
    if (this.window) return; if (k === 'shift' && this.carrying && !this.multi) { this.shift = true; this.setMulti(true); return; }
    if (/^[1-7]$/.test(k)) return void (this.shop[k - 1].hidden || this.startCarry(this.shop[k - 1]));
    const id = { u: 'upgrade', ' ': 'upgrade', t: 'plasma', p: 'pulse', r: 'sell' }[k]; if (id) { e.preventDefault(); if (this.about && !this.el.acts.hidden && !this.el[id].hidden) this.act(this.el[id]); return; }
    if ((k === 'q' || k === 'e') && !this.camera.sized) { const { x, y, zoom } = this.mission.camera; this.camera.glide(x, y, (this.camera.goal?.[2] ?? zoom) + (k === 'q' ? 30 : -30)); return; }
    const way = { arrowleft: [1, 0], a: [1, 0], arrowright: [-1, 0], d: [-1, 0], arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1] }[k];
    if (way) { this.keys ??= new Map(); if (!this.keys.has(k)) { this.keys.set(k, way); const off = u => { if (u.type === 'blur' || u.key.toLowerCase() === k) { this.keys.delete(k); removeEventListener('keyup', off); removeEventListener('blur', off); } }; addEventListener('keyup', off); addEventListener('blur', off); } }
  }
  steer(ms) { for (const [x, y] of this.keys.values()) this.camera.drag(x * ms * .5, y * ms * .5); }
}
