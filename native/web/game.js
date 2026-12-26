// The page around the game: start page, files, mission list, one mission after the other, sound, progress.
'use strict';
const Game = (() => {
  const $ = id => document.getElementById(id), STEP = 1000 / 40, page = $('page'), box = $('play'), ui0 = $('ui'), map = $('map'), menu0 = $('menu');
  const KEYS = { settings: 'settings', progress: g => 'progress/' + g.id, taken: 'old-progress-taken' };
  /** `state`: start, load, list, play. */
  let state = 'start', game, sim, mission, level, ui, sound, now, menu, picked, stage;
  /** The game file with its small pictures enlarged; the screen that `stage` was made for; all that a mission needs, once it is there. */
  let bytes, staged = '', ready, opened = false;
  /** Whether the graphics are there, and whether a test holds the game. */
  let graphics = true, held = false;
  /** The rules go on only then. Worked out each time, so nothing can leave it wrong. */
  const running = () => state === 'play' && $('sheet').hidden && graphics && !held;

  /** Opened by the earlier player (native/?game=tsg): that page is the start page, and its files and progress are used. */
  const inside = new URLSearchParams(location.search).get('game'), leave = () => inside ? location.replace('../') : location.reload();

  // ---- small windows of the page itself ----
  const say = t => { const e = $('say'); e.textContent = t; e.hidden = !t; clearTimeout(say.timer); if (t) say.timer = setTimeout(() => { e.hidden = true; }, 7000); };
  const waiting = t => { const e = $('wait'); e.textContent = t; e.hidden = !t; };
  /** What loading is doing; shown if it takes long, so that a picture of the screen tells where it hangs. */
  let clock; const phase = t => { clearTimeout(clock); waiting('Loading'); if (t) clock = setTimeout(() => { if (state === 'load') waiting('Loading: ' + t); }, 5000); };
  const failed = (what, e) => { console.error(e); waiting(''); say(`${what} (${e?.message || e})`); };
  const progress = g => ({ ...g.fresh, ...Store.get(KEYS.progress(g), {}) });

  // ---- progress of the earlier player: read once, added to what is here, never written back ----
  function take(old) {
    let n = 0, refused = false;
    for (const g of GAMES) if (old?.[g.id]) { const p = progress(g), q = OldSaves.join(p, old[g.id]); if (JSON.stringify(q) !== JSON.stringify(p)) { if (Store.set(KEYS.progress(g), q)) n++; else refused = true; } }
    return { n, refused };
  }
  const NO_ROOM = 'The phone has no room to save your progress.';
  function takeOld() {
    if (Store.get(KEYS.taken) && !inside) return; let old = {}; try { old = OldSaves.read(k => localStorage.getItem(k)); } catch { }
    if (!Object.keys(old).length) return; const { n, refused } = take(old);
    if (refused) say(NO_ROOM); else { if (n) say('Your progress from the earlier player is here too.'); Store.set(KEYS.taken, 1); } // refused: again the next time
  }
  async function paste() {
    let t = ''; try { t = await navigator.clipboard.readText(); } catch { t = prompt('Paste the copied progress:') || ''; } const old = OldSaves.fromCopy(t);
    if (!old || !Object.keys(old).length) return say('That is no copied progress. In the earlier player, open the menu and tap Copy Progress, then come back.');
    const { n, refused } = take(old); say(refused ? NO_ROOM : n ? 'Progress added.' : 'All of that progress was here already.'); start();
  }

  // ---- start page ----
  async function start() {
    if (inside) { state = 'start'; page.className = 'ui start'; page.hidden = false; page.innerHTML = '<h1>Space Game</h1><button type="button" class="go">Back to Games</button>'; page.querySelector('button').onclick = leave; return; }
    state = 'start'; const games = GAMES.filter(g => g.Menu), has = {}; for (const g of games) try { has[g.id] = await Store.has(g.word); } catch (e) { failed('The phone does not let the game keep files. Private tabs do not work.', e); }
    page.className = 'ui start'; page.hidden = false;
    page.innerHTML = `<h1>Space Game</h1><div class="games">${games.map(g => `<section><h2>${g.name}</h2><p>${has[g.id] ? g.told(progress(g)) || 'Ready to play' : 'Choose the zip file of this game once. It stays on this device.'}</p><button type="button" class="go" data-${has[g.id] ? 'play' : 'zip'}="${g.id}">${has[g.id] ? 'Play' : 'Choose zip file'}</button>${has[g.id] ? `<button type="button" class="quiet" data-zip="${g.id}">Replace file</button>` : ''}</section>`).join('')}</div><button type="button" class="quiet" data-paste>Paste progress from the earlier player</button>`;
  }
  page.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || state !== 'start') return; const { play, zip } = b.dataset;
    if (play) load(GAMES.find(g => g.id === play)); else if (zip) { picked = GAMES.find(g => g.id === zip); $('file').value = ''; $('file').click(); } else if (b.dataset.paste !== undefined) paste();
  });
  $('file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; waiting('Reading the file');
    try {
      const bytes = await f.arrayBuffer(), found = []; for (const g of GAMES) if (g.Menu) try { await Swf.unzip(bytes, g.word); await Store.keep(g.word, bytes); found.push(g); } catch (x) { if (x.message !== 'no game file in the zip') throw x; }
      waiting(''); if (!found.includes(picked)) say(found.length ? `That file holds ${found.map(g => g.name).join(' and ')}.` : `That zip does not hold ${picked.name}.`);
      navigator.storage?.persist?.().catch(() => { }); start();
    } catch (x) { failed(x.message === 'not a zip file' ? 'Please choose the zip file of the game.' : 'The file could not be kept.', x); }
  };

  // ---- loading a game ----
  /** The game file with its small pictures enlarged, which takes a while: kept for the next time. */
  async function large(file, g) {
    const LARGE = 1, b = new Uint8Array(file.buffer || file), name = g.word + '-large'; let sum = b.length; for (let i = 0; i < b.length; i += 997) sum = (sum * 31 + b[i]) >>> 0; const key = LARGE + '/' + b.length + '/' + sum;
    const kept = await Promise.race([Store.file(name).catch(() => null), new Promise(ok => setTimeout(ok, 2000))]); sign = name + '/' + key; if (kept?.key === key) return kept.bytes;
    const small = await Swf.unzip(file, g.word), before = small.length, made = await Upscale.run(small); if (made.length > before && Upscale.whole) Store.keep(name, { key, bytes: made }).catch(() => { }); return made;
  }
  /** The game's interface laid out for this screen; kept for the last screen it was made for. */
  let sign = '';
  async function laid(wide) {
    const LAID = 3, name = game.word + '-laid', key = [LAID, sign, JSON.stringify(wide)].join(); const kept = await Promise.race([Store.file(name).catch(() => null), new Promise(ok => setTimeout(ok, 2000))]); if (kept?.key === key) { PhoneLayout.places = { ...kept.places, note: f => kept.places.note[f] }; return kept.bytes; }
    const made = PhoneLayout.game(bytes, wide); Store.keep(name, { key, bytes: made, places: { ...PhoneLayout.places, note: Array.from({ length: 200 }, (_, f) => { try { return PhoneLayout.places.note(f); } catch { return null; } }) } }).catch(() => { }); return made;
  }
  async function load(g) {
    state = 'load'; game = g; say(''); phase('game file'); size = staged = drawn = ''; making = mission = ui = stage = bytes = sound = ready = null; opened = false; // nothing of an attempt that failed
    try {
      const file = await Store.file(g.word) || await Store.earlier(g.earlier); if (!file) { waiting(''); return start(); }
      const later = async () => {
      const wasm = fetch('web/sim.wasm').then(r => { if (!r.ok) throw Error('web/sim.wasm is missing'); return r.arrayBuffer(); }), sounds = Swf.unzip(file, g.word).then(Sound.open);
      sim = (await WebAssembly.instantiate(await wasm)).instance.exports;
      mission = await Mission.open(map, { bytes }, sim, g.word); size = ''; await fitted(); level = Level.open(mission.game, sim); sim.set_rng(crypto.getRandomValues(new Uint32Array(1))[0] % 0x7ffffffe + 1);
      sound = await sounds; if (!$('sheet').hidden) sound.pause(true); ui = await (game.Screen || Interface).open(ui0, mission, { stage, key: Store.key(KEYS.settings), sound, quit: list, fine, restart: again => begin(now.id, now.difficulty, again, true), next: () => begin(now.next, now.difficulty), ended });
      await mission.warmUp(); Crisp.opened(); opened = true; if (!$('sheet').hidden) loudness(); setTimeout(sharper, 1000);
      };
      const broken = e => { failed('The game did not load.', e); map.hidden = ui0.hidden = menu0.hidden = box.hidden = true; start(); };
      bytes = await large(file, g); box.hidden = false; phase('screen');
      // The menu needs only a little of the game. What a mission needs is made behind it.
      if (g.drawn) { await fitted(); phase(''); waiting(''); list(); beat(); await menu.ready; await new Promise(ok => setTimeout(ok, 60)); ready = later(); ready.catch(broken); }
      else { phase('pictures'); map.hidden = ui0.hidden = false; await (ready = later()); phase(''); waiting(''); list(); beat(); }
    } catch (e) { failed('The game did not load.', e); map.hidden = ui0.hidden = box.hidden = true; start(); }
  }
  /** The map covers the screen; the newest size wins if the phone is turned again while a size is being made. */
  let size = '', making = null, drawn = '';
  async function fit() {
    const S = Screen.measure(game?.rows), k = S.dpr, w = Math.round(S.w * k), h = Math.round(S.h * k), want = JSON.stringify(S); if (!bytes || want === size) return making; size = want; Screen.now = S; Screen.turn(box, S); corner(); if (staged && staged === alike(S) && (!mission || drawn === [w, h, S.fine].join())) return making;
    return making = (async () => { await making?.catch(() => { }); if (want !== size) return; Resolution.begin(); const same = drawn === [w, h, S.fine].join(); if (mission && !same) { drawn = ''; mission.resize(w, h); drawn = [w, h, S.fine].join(); } if (staged !== alike(S)) { const file = await laid(S.wide); if (want !== size) return; stage?.free(); const opened = Swf.open(file); if (game.word === 'thespacegame') Tenth.dress(opened); stage = new Stage(opened); staged = alike(S); if (state === 'list') menu?.resize?.(stage); } if (!mission) return Resolution.done(); if (!same) { if (now) await mission.setBackground(now.background); mission.placeStars(); } await ui?.layout(stage); if (now && state !== 'load') mission.draw(2); Resolution.done(); })().catch(e => { if (want !== size) return; if (!Resolution.lower()) throw e; Resolution.look(); size = ''; making = null; return fit(); });
  }
  /** Until everything is made for the size the phone has now: one that is turned meanwhile gives up the size before. */
  async function fitted() { let last; do { await fit(); await (last = making); } while (last !== making || !size || !stage); }
  // Turned right round the size stays the same and only the free edges move, some phones without a resize and only after a while.
  const refit = () => fit()?.catch(e => failed('The screen could not be redrawn.', e));
/** The game is as large lying as upright, so a turning phone only needs its box turned, at once and with nothing drawn anew. Sizes in between are shown by stretching the box; the real work waits until the phone has settled, and only a really different size is worth hiding for. */
  let settling = 0;
  const alike = S => [S.w, S.h, S.dpr, S.l, JSON.stringify(S.wide)].join();
  const changed = () => {
    const S = Screen.measure(game?.rows), O = Screen.now; if (!O || !bytes) return void refit();
    if (S.vw !== O.vw || S.vh !== O.vh) { size = ''; Screen.now = { ...O, vw: S.vw, vh: S.vh, turned: S.turned }; Screen.turn(box, S, O); }
    clearTimeout(settling); settling = setTimeout(async () => { const mine = settling, S = Screen.measure(game?.rows), O = Screen.now, heavy = S.w !== O.w || S.h !== O.h; if (heavy) box.classList.add('turning'); await refit(); if (mine === settling) requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove('turning'))); }, 300);
  };
  addEventListener('resize', changed); window.visualViewport?.addEventListener('resize', changed); addEventListener('orientationchange', () => { changed(); setTimeout(changed, 600); });
  /** The player's choice, or the page's own when there was no room. */
  async function fine(sharp) { if (sharp !== undefined) { if (sharp === Resolution.on) return; Resolution.choose(sharp); } const wish = Resolution.on; Resolution.look(); await refit(); if (wish && !Resolution.on) say('This phone has no room for 4K. The picture stays as it was.'); }
  addEventListener('error', e => { if (e.message.includes(Scene.FULL) && Resolution.lower()) fine(); });
  let losses = 0;
  map.addEventListener('webglcontextlost', e => { e.preventDefault(); graphics = false; losses++; });
  map.addEventListener('webglcontextrestored', async () => { const mine = losses; try { if (mission && Resolution.lost()) { const S = Screen.measure(game.rows); drawn = ''; mission.w = Math.round(S.w * S.dpr); mission.h = Math.round(S.h * S.dpr); } await mission?.restore(now?.background); if (mine !== losses) return; await fine(); graphics = true; last = 0; if (state === 'play') mission.draw(2); } catch (e) { if (mine === losses) failed('The picture could not be brought back.', e); } });

  // ---- mission list ----
  function list() {
    state = 'list'; now = null; map.hidden = ui0.hidden = true; sound?.menu(); page.hidden = true; menu0.hidden = false; menu0.replaceChildren(); menu0.className = ''; corner(); const root = document.createElement('div'); menu0.append(root);
    menu = new game.Menu(root, game.drawn ? stage : mission.game, { progress: progress(game), start: (id, difficulty) => begin(id, difficulty), back: leave, click: () => sound?.button('buttonClick'), over: () => sound?.button('buttonOver'), sound });
    setTimeout(sharper, 1500);
  }
  /** In the menu, never during a mission: makes the sharp structures that are missing and then draws the sheet with them. */
  let fresh = false;
  async function sharper() {
    if (state !== 'list' || !opened) return; if (await Crisp.finish(() => state === 'list')) fresh = true;
    if (fresh && state === 'list' && !menu?.held) { fresh = false; size = staged = drawn = ''; refit(); }
  }

  // ---- the round button in the corner, and what it opens ----
  function corner() { const S = Screen.now; if (!S) return; for (const [k, v] of Object.entries({ 'free-l': S.l, 'free-r': S.r, 'free-b': S.b, 'beside-dot': S.turned && S.l > 20 ? 46 : 0 })) box.style.setProperty('--' + k, v + 'px'); const dot = $('dot'), top = (25 * (S.wide.W - S.wide.L - S.wide.R) / 700 / 500) * S.h + 4, left = S.turned && S.l > 20 ? S.l + 2 : 4; dot.style.top = top + 'px'; dot.style.left = left + 'px'; Object.assign($('tools').style, { top: top + 2 + 'px', left: Math.max(S.l, left + 46) + 6 + 'px' }); }
  let shown = 0, away = false; // away: the app was left, also while a mission was being made
  const sheet = on => { if ($('sheet').hidden !== on) return; $('sheet').hidden = !on; last = 0; if (on) shown = performance.now(); if (on) { if (state === 'play') ui?.stopCarry?.(); loudness(); } sound?.pause(on); };
  /** Volume and music, the same for both games. */
  const loudness = () => { const s = ui?.settings; $('mSound').hidden = !s; if (!s) return; $('mVolume').value = s.volume; $('mMusic').setAttribute('aria-checked', !!s.music); };
  const louder = change => { Object.assign(ui.settings, change); ui.applySettings(); ui.keep(); loudness(); };
  $('mFine').append(Resolution.buttons(fine)); $('mVolume').oninput = e => louder({ volume: +e.target.value }); $('mMusic').onclick = () => louder({ music: !ui.settings.music });
  $('dot').onclick = () => sheet(true); $('sheet').onclick = e => { if (e.target === $('sheet') && performance.now() - shown > 400) sheet(false); /* not by the second half of a double tap */ }; $('mBack').onclick = () => sheet(false); $('mExit').onclick = leave;
  $('mLog').onclick = async () => { const S = Screen.now, t = JSON.stringify({ state, now, size: S, errors, hud: state === 'play' ? ui.rules.hud() : undefined }, null, 1); try { await navigator.clipboard.writeText(t); say('Copied.'); } catch { say('Copying is not allowed here.'); } };
  const errors = []; addEventListener('error', e => errors.push(e.message)); addEventListener('unhandledrejection', e => errors.push(String(e.reason?.message || e.reason)));

  // ---- a mission ----
  async function begin(id, difficulty, again = false, replay = false) {
    if (state === 'load') return; state = 'load'; held = away = false;
    if (!opened) { phase('mission'); try { while (!ready) await new Promise(ok => setTimeout(ok, 20)); await ready; } catch { return; } phase(''); waiting(''); }
    page.hidden = menu0.hidden = true; map.hidden = ui0.hidden = false;
    try {
      sound.begin(); const m = level.start(id, difficulty, again); now = { ...m, id, difficulty };
      mission.setStars(m.stars); await making; await mission.setBackground(m.background); await mission.openFilms('web/');
      ui.options.title = m.name; ui.restart({ ...m, replay, fresh: !replay && !!game.unwon?.(progress(game), id) }); ui.text('title', m.name); ui.camera.set(0, 0, 20); ui.camera.glide(...(m.look || [0, 0, 100])); ui.refresh();
      state = 'play'; time = 0; last = 0; stayAwake(); if (away) sheet(true);
    } catch (e) { list(); failed('The mission did not start.', e); }
  }
  /** Called once when a mission is over. Returns whether there is a next one to offer. */
  function ended(h) {
    const won = h.over === 2, before = progress(game), p = (won ? game.won : game.lost).call(game, before, now.id, now.difficulty, h);
    if (p !== before && !Store.set(KEYS.progress(game), p)) say(NO_ROOM);
    now.next = won ? game.next(p, now.id) : null; return now.next !== null;
  }
  let time = 0, last = 0, quiet = 0;
  function step() { sim.begin_frame(); if (game.drawn) ui.step(); sim.run_frame(); if (!game.drawn) ui.step(); else if (ui.window !== 'end' && sim.over()) ui.refresh(); }
  let beating = false; const beat = () => { if (!beating) { beating = true; requestAnimationFrame(tick); } };
  function tick(t) {
    requestAnimationFrame(tick); const gap = Math.min(last ? t - last : 0, 200); last = t; time += gap;
    if (running()) { while (time >= STEP) { step(); sound.step(sim); time -= STEP; } ui.frame(gap); mission.draw(time / STEP); }
    else { if (state === 'list' && $('sheet').hidden) menu?.tick?.(gap); while (time >= STEP) { if ($('sheet').hidden) sound?.frame(null); time -= STEP; } }
  }

  // ---- leaving the page and coming back ----
  let awake; const stayAwake = async () => { try { if (state === 'play' && !document.hidden) awake = await navigator.wakeLock?.request('screen'); } catch { } };
  document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) { away = true; if (state === 'play' && ui && !ui.window) sheet(true); } else stayAwake(); });

  if (!inside && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { });
  Resolution.open(); Resolution.look(); takeOld(); const wanted = GAMES.find(g => g.id === inside); if (wanted) load(wanted); else start();
  return { begin, get state() { return state; }, get now() { return now; }, get parts() { return { sim, mission, ui, sound, level, menu }; }, get running() { return running(); }, get opened() { return opened; }, stop() { held = true; }, step, pictures: () => { ui.frame(0); mission.draw(2); } };
})();
