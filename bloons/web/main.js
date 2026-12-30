// Starts the game: the player's file, the rules, the canvas at the screen's own pixels, the clock of 35 steps a second and the fingers.
'use strict';
let app = null;
const Main = {
  /** Where the rules come from; tests put their own in. */
  rules: async () => { const r = await fetch('web/sim.wasm'); if (!r.ok) throw Error('web/sim.wasm is missing'); return (await WebAssembly.instantiate(await r.arrayBuffer(), {})).instance.exports; },
  async begin(bytes) {
    const c = document.getElementById('c'), game = Swf.open(await Swf.unzip(bytes, 'bloonstd4')), stage = new Stage(game), pen = new Pen(c), brush = new Brush(game.bytes);
const { W, H, side } = Main.size(c), scale = side / 640; c.width = W; c.height = H; const rules = new Rules(await Main.rules()); rules.measure(game);
    const art = new Art(game, pen, brush, scale), field = new Field(game, pen, brush, art, scale), hooks = {}; field.setTrack(1); const play = new Play(game, stage, pen, brush, art, field, scale, rules, hooks);
    app = { game, stage, pen, brush, art, field, rules, play, hooks, scale, left: (W - side) >> 1, top: (H - side) >> 1, step: 0, last: 0, pictures: 0, dpr: devicePixelRatio || 1, turned: 0, lost: 0, menu: null }; art.need(new Set(Array.from({ length: 14 }, (_, i) => 'bloon/' + (i + 1))));
    // The phone may take the graphics card away, above all while the page sleeps: the game waits and everything is drawn anew.
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); app.held = app.gone = true; app.lost = setTimeout(() => Main.tell('The phone has taken the graphics away. Close the game and open it again; your progress is kept.'), 8000); }); c.addEventListener('webglcontextrestored', () => { try { clearTimeout(app.lost); pen.build(); play.spare(); art.lost(); field.lost(); play.screen.lost(); for (const p of play.sets || []) p.lost(); play.stale = true; if (play.on) play.hold = performance.now(); play.screen.shown = false; app.held = app.gone = false; app.last = 0; } catch (e) { Main.tell('The graphics could not be built again. Close the game and open it again; your progress is kept.'); throw e; } });
    addEventListener('resize', () => { app.turned = performance.now(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) brush.wake(); }); addEventListener('pageshow', e => { if (e.persisted) brush.wake(); }); Main.fingers(c); /* It may have been turned while all this was loading. */ app.turned = performance.now();
    Main.layout(); if (typeof Menu !== 'undefined') app.menu = new Menu(app); else play.begin({ track: 1, diff: 0 }); app.over = () => app.menu?.draw?.(); requestAnimationFrame(Main.frame); while (!play.screen.shown || !field.ground) await new Promise(r => setTimeout(r, 10)); app.ready = true;
  },
  /** One finger plays; two on the field move and enlarge it, where the layout allows that. */
  fingers(c) {
    const at = e => [(e.clientX * app.dpr - app.left) / app.scale, (e.clientY * app.dpr - app.top) / app.scale], down = new Map(); let finger = null, moved = 0, two = null;
    const on = (n, f) => c.addEventListener(n, e => { e.preventDefault(); f(e); }, { passive: false }), forget = () => { if (finger !== null) app.taker?.lost?.(); finger = null; }, begin = e => { finger = e.pointerId; app.taker = app.menu?.open ? app.menu : app.play; app.taker.touch(...at(e)); };
    on('pointerdown', e => {
      // The first finger down means that no other is: one whose lift the phone never reported is forgotten.
      if (e.isPrimary) { forget(); down.clear(); two = null; } down.set(e.pointerId, at(e)); if (two) return; if (finger === null) return begin(e);
      if (down.size === 2 && app.taker === app.play && app.play.pinch(...down.values(), true)) { two = [...down.keys()]; return forget(); } /* Another finger takes over, unless the first is just carrying something. */ if (performance.now() - moved > 400) { forget(); begin(e); }
    });
    on('pointermove', e => { if (!down.has(e.pointerId)) return; down.set(e.pointerId, at(e)); if (two) { if (two.every(i => down.has(i))) app.play.pinch(...two.map(i => down.get(i))); } else if (e.pointerId === finger) { moved = performance.now(); app.taker.move(...at(e)); } });
    on('pointerup', e => { down.delete(e.pointerId); if (two && !down.size) two = null; if (e.pointerId === finger) { finger = null; app.taker.lift(...at(e)); } }); on('pointercancel', e => { down.delete(e.pointerId); if (two && !down.size) two = null; if (e.pointerId === finger) forget(); });
  },
  size(c) { const dpr = devicePixelRatio || 1, W = Math.round((c.clientWidth || innerWidth) * dpr), H = Math.round((c.clientHeight || innerHeight) * dpr); return { W, H, dpr, side: Math.min(W, H) }; },
  /** Turning the phone: the same pictures are laid in the new place in the very same picture. Only when the size stays another one are they made anew. `app.layout`, if there is one, says anew where the parts belong. */
  fit(now) {
    const a = app, { canvas: c } = a.pen, { W, H, dpr, side } = Main.size(c); if (W !== c.width || H !== c.height) { c.width = W; c.height = H; a.dpr = dpr; a.scale = side / 640; a.left = (W - side) >> 1; a.top = (H - side) >> 1; a.turned = now; Main.layout(); }
    if (now - a.turned > 400) { a.turned = 0; if (Math.abs(a.scale / a.play.scale - 1) > .004) a.play.resize(a.scale); }
  },
  /** The arrangement for the way the phone is held; without an entry the original's. */
  layout() { const a = app, { canvas: c } = a.pen, up = c.height > c.width, v = Main.VIEWS, l = v && PhoneLayout, w = c.width / a.dpr, h = c.height / a.dpr, [t, r, b, e] = v ? Main.free() : [], far = Math.max(t, r, e); a.play.layout(v ? l.fit(l[up ? v.upright : v.side], w, h, [t, r, b, e]) : null, c.width, c.height, a.dpr, v ? l.fit(l[up ? v.side : v.upright], h, w, up ? [0, far, 0, far] : [far, 0, b, 0]) : null, [t, r, b, e], up ? [0, far, b && 21, far] : [far, 0, b && 34, 0]); },
  /** The edges the phone keeps for itself, in points: top, right, bottom, left. */
  free() { let d = document.getElementById('free'); if (!d) { d = document.createElement('div'); d.id = 'free'; d.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; document.body.append(d); /* The phone may tell these edges only after the turn: then the places are looked up again. */ new ResizeObserver(() => Main.layout()).observe(d, { box: 'border-box' }); } const s = getComputedStyle(d); return ['Top', 'Right', 'Bottom', 'Left'].map(n => parseFloat(s['padding' + n]) || 0); },
  /** Without `?original` in the address (and outside the tests) the game uses the whole phone. */
  VIEWS: window.TEST || /[?&]original/.test(location.search) ? null : { upright: 'uprightA', side: 'sideB' },
  /** Something the player must know, over the game until it is tapped. */
  tell(text) { let d = document.getElementById('tell'); if (!d) { d = document.createElement('div'); d.id = 'tell'; d.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);max-width:320px;padding:18px 24px;border-radius:12px;background:#111c;border:1px solid #666;color:#eee;font:17px system-ui;text-align:center;z-index:9'; d.onclick = () => d.remove(); document.body.append(d); } d.textContent = text; },
  frame(now) {
    requestAnimationFrame(Main.frame); const a = app; if (a.held) return; if (a.turned) Main.fit(now); const beat = 1000 / (a.play.on && a.rules.hud(Rules.FAST) ? 70 : 35), d = now - (a.last || now); a.last = now; a.brush.watch(d); a.step += Math.min(d, 100); while (a.step >= beat) { a.step -= beat; a.play.step(); a.menu?.step?.(); } a.play.draw(a.left, a.top, a.scale, a.step / beat, a.over); a.pictures++; Main.tidy(now);
  },
  /** Now and then, while no round runs, what is no longer needed is given back. */
  tidy(now) { const a = app; if (now < (a.tidied || 0) + 5000 || a.play.hold || a.play.on && a.rules.hud(Rules.RUNNING)) return; a.tidied = now; if (a.play.on) { a.art.tidy(); a.play.screen.tidy(); a.play.tidy(); a.play.ahead(); if (a.play.screen.at('areyousure').frame === 1) a.brush.tidy(); } },
  async start() {
    const ask = document.getElementById('ask'), had = await Store.file('game').catch(() => null); if (had) return Main.begin(had); ask.style.display = 'grid';
    document.getElementById('file').onchange = async e => { const f = e.target.files[0]; if (!f) return; const b = await f.arrayBuffer(); try { await Main.begin(b); ask.style.display = 'none'; Store.keep('game', b).catch(() => Main.tell('The game file could not be kept, perhaps because the phone is full. The game runs now, but the file must be chosen again next time.')); } catch (x) { ask.firstElementChild.firstChild.textContent = /missing/.test(x.message) ? 'The rules (web/sim.wasm) are missing' : 'This is not the game file. Choose another'; throw x; } };
  },
};
if (!window.TEST) Main.start();
