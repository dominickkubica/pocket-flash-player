// Starts the game: the player's file, the tables made from it, the canvas at the screen's own pixels, the clock and the fingers.
'use strict';
let app = null;
const Main = {
  /** Own small storage until there is a common one: database `bloons5-native`. Nothing leaves the phone. */
  files: {
    open() { return this.db ||= new Promise((ok, no) => { const r = indexedDB.open('bloons5-native', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onerror = () => { this.db = null; no(r.error); }; r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); this.db = null; }; ok(r.result); }; }); },
    async ask(mode, f, again = true) { try { const d = await this.open(); return await new Promise((ok, no) => { const t = d.transaction('files', mode), r = f(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error); }); } catch (e) { if (!again) throw e; this.db = null; return this.ask(mode, f, false); } },
    file(n) { return this.ask('readonly', s => s.get(n)); }, keep(n, v) { return this.ask('readwrite', s => s.put(v, n)); },
  },
  store() { return typeof Store !== 'undefined' ? Store : this.files; },
  /** The painters; if they cannot be loaded, once more, twice. */
  async painters(file) { const bytes = Swf.lean(file); for (let i = 0; ; i++) { const b = new Brush(bytes); let gone; const ok = await Promise.race([b.ready.then(() => true), new Promise(r => { gone = setInterval(() => b.error && r(false), 50); })]); clearInterval(gone); if (ok || i === 2) { b.source = () => Swf.lean(file); b.bytes = null; return b; } for (const w of b.workers) w.terminate(); } },
  async begin(zip) {
    const c = document.getElementById('c'), bytes = await Swf.unzip(zip, 'btd5-dat'), game = Swf.open(bytes), pen = new Pen(c), brush = await this.painters(bytes), store = this.store(); app = { game, bytes, brush, store, pictures: 0, held: false };
    const kept = await store.file('tables').catch(() => null), good = kept && kept.version === MatchTables.VERSION && kept.size === bytes.length, [x, tables] = await Promise.all([MatchRules.load('web/core.wasm'), good ? kept : MatchTables.make(bytes)]); if (!good) { tables.size = bytes.length; store.keep('tables', tables).catch(() => { }); }
    if (typeof Profile !== 'undefined') app.profile = new Profile(tables.cards); if (typeof Sound !== 'undefined') app.sound = new Sound(game, app.profile); const m = app.match = new Match(app, pen, new MatchRules(x, tables), tables.cards); app.cards = tables.cards; if (typeof CoopRoom !== 'undefined') app.tables = CoopRoom.sum(tables); app.play = o => m.play(o); app.leave = () => m.leave();
    this.fit(); this.fingers(c); addEventListener('resize', () => this.fit()); c.addEventListener('webglcontextlost', e => { e.preventDefault(); app.held = true; }); c.addEventListener('webglcontextrestored', () => { m.lost(); app.held = false; });
    const away = () => { if (document.hidden) { m.forget(); m.kept(); } else brush.wake(); }; document.addEventListener('visibilitychange', away); addEventListener('pagehide', () => { m.forget(); m.kept(); }); requestAnimationFrame(this.frame);
    if (typeof Menus !== 'undefined') { app.menus = new Menus(app); app.menus.resume?.(); } else { let left = null; try { left = JSON.parse(localStorage.getItem('bloons5-native/left')); } catch { } await (left ? app.play({ load: left }).catch(() => app.play({ track: 'MonkeyLane', mode: 0 })) : app.play({ track: 'MonkeyLane', mode: 0 })); } app.ready = true;
  },
  last: 0,
  frame(now) { requestAnimationFrame(Main.frame); const d = now - (Main.last || now); Main.last = now; if (app.held) return; app.brush.watch(d); if (Main.changed()) Main.fit(); app.match.draw(now); app.pictures++; },
  measure() { const c = document.getElementById('c'), dpr = devicePixelRatio || 1; return [Math.round((c.clientWidth || innerWidth) * dpr), Math.round((c.clientHeight || innerHeight) * dpr), dpr]; },
  changed() { const [W, H] = this.measure(), { canvas: c } = app.match.pen; return W !== c.width || H !== c.height; },
  fit() { const c = document.getElementById('c'), [W, H, dpr] = this.measure(); if (W !== c.width || H !== c.height) { c.width = W; c.height = H; } app.match.size(W, H, dpr, this.free()); },
  /** The edges the phone keeps for itself, in points: top, right, bottom, left. */
  free() { let d = document.getElementById('free'); if (!d) { d = document.createElement('div'); d.id = 'free'; d.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; document.body.append(d); /* The phone may tell these edges only after the turn. */ new ResizeObserver(() => this.fit()).observe(d, { box: 'border-box' }); } const s = getComputedStyle(d); return ['Top', 'Right', 'Bottom', 'Left'].map(n => parseFloat(s['padding' + n]) || 0); },
  /** One finger plays. The first finger down means that no other is: one whose lift the phone never reported is forgotten. */
  fingers(c) {
    let finger = null, moved = 0; const m = app.match, on = (n, f) => c.addEventListener(n, e => { e.preventDefault(); f(e); }, { passive: false }), begin = e => { finger = e.pointerId; moved = performance.now(); try { c.setPointerCapture(finger); } catch { } m.touch(e.clientX, e.clientY); };
    on('pointerdown', e => { if (e.isPrimary || finger === null || performance.now() - moved > 400) { if (finger !== null) m.forget(); begin(e); } }); on('pointermove', e => { if (e.pointerId === finger) { moved = performance.now(); m.move(e.clientX, e.clientY); } });
    on('pointerup', e => { if (e.pointerId === finger) { finger = null; m.release(e.clientX, e.clientY); } }); on('pointercancel', e => { if (e.pointerId === finger) { finger = null; m.forget(); } });
  },
  async start() {
    const ask = document.getElementById('ask'), store = this.store(), had = await store.file('game').catch(() => null); if (had) return this.begin(had); ask.style.display = 'grid';
    document.getElementById('file').onchange = async e => { const f = e.target.files[0], says = document.getElementById('says'); if (!f) return; const b = await f.arrayBuffer(); says.textContent = 'Loading...'; try { await this.begin(b); ask.style.display = 'none'; store.keep('game', b).catch(() => { }); } catch (x) { says.textContent = 'This is not the game file. Choose another'; throw x; } };
  },
};
if (!window.TEST) Main.start();
