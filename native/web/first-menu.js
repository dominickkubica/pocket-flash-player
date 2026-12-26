// The main menu of The Space Game, drawn from the player's own file: pages, mission map, the ships and the keys explained.
'use strict';
class FirstMenu {
  /** `progress`: mC highest mission won, s<level> best score. `start(id, difficulty)`: id is the level less 100. `stage`: the game's interface as laid out for this screen. */
  constructor(root, stage, { progress, start, click, over }) {
    Object.assign(this, { root, stage, start, sound: click, over, progress, words: Words.open(stage.game) }); this.done = Math.min(FirstMenu.LAST, progress.mC | 0); this.open = i => i === Tenth.ID ? !Tenth.won(progress) : i === this.done + 1; this.frame = 0; this.time = 0; this.fingers = new Map(); this.born = performance.now();
    this.page = FirstMenu.last ?? 4; this.sheet = 1; root.replaceChildren(); this.build();
  }
  build(keep = false) {
    this.waiting = false; if (!keep) { this.still(); this.film = null; } this.scene?.drop(); this.root.replaceChildren(); this.root.hidden = false; const s = this.scene = new Scene(this.root, this.stage, [0, 0, Screen.now.wide.W, 500]), on = this.root;
    on.onpointerdown = e => this.down(e); on.onpointermove = e => this.move(e); on.onpointerup = e => this.up(e); on.onpointercancel = e => { this.fingers.delete(e.pointerId); this.press(null); }; on.onclick = e => { if (!e.detail) this.click(e.target.closest('button')); };
    this.ready = this.stage.ready(FirstMenu.CLIP).then(() => { if (this.scene === s) this.show(this.page, this.sheet, keep); });
  }
  /** Lists what can be pressed: [path of its picture, data, name]. */
  parts() {
    const T = id => this.words.text(id), p = FirstMenu.FRAMES[this.page], m = 'menu.mcPages.'; if (this.sheet > 1) return this.sheet === 4 ? [['menu.4', { page: 4 }, T(790)], ['menu.7', { sheet: 5 }, T(816)]] : [['menu.4', { page: 4 }, T(790)]];
    const tabs = [[4, 0], [0, 1], [1, 2], [2, 3], [3, 4], [5, 5]].map(([page, i]) => [m + p.tabs[i], { page }, T(p.names?.[page] || FirstMenu.TABS[page])]);
    if (this.page === 0) for (let i = 1; i <= FirstMenu.LAST; i++) tabs.push([`${m}4.mission${i}`, { level: 100 + i }, i === Tenth.ID ? Tenth.NAME : T(689 + i * 3)]);
    return tabs.concat((p.levels || []).map(([depth, level, name]) => [m + depth, level > 0 ? { level } : { sheet: -level }, T(name)]));
  }
  show(page = this.page, sheet = 1, keep = false) {
    const s = this.scene, info = {}; this.page = page; this.sheet = sheet; s.clear(); this.held = null; if (!keep) { this.frame = 0; this.fingers.clear(); } const p = FirstMenu.FRAMES[page], kids = {};
    if (page === 0) { info[2.5] = Tenth.state(); for (let i = 1; i <= FirstMenu.LAST; i++) info['mission' + i] = { frame: this.open(i) ? 2 : i <= this.done || i === Tenth.ID ? 3 : 1 }; kids[4] = { kids: info }; }
    if (page === 4 && sheet === 1) kids[15] = { kids: { 1: { box: [0, 0, 316, 170], passing: true, paint: (x, m) => this.paint(x, m) } } };
    s.add('menu', FirstMenu.CLIP, undefined, { frame: sheet, kids: { mcPages: { frame: this.members ? 5 : p.frame, kids } } });
    for (const [path, data, name] of this.parts()) { const b = s.button(path, { ...data, path }, name, data.page !== undefined && sheet === 1 ? 40 : 0); if (data.page !== undefined) b.setAttribute('aria-selected', data.page === page); if (data.level > this.done + 101 && data.level !== 100 + Tenth.ID) b.setAttribute('aria-disabled', true); }
    if (keep) ; else if (page === 4 && sheet === 1) this.roll(); else this.still(); s.flush();
  }
  /** The old one stays until the new one can be drawn, or a tap in between would be lost. */
  resize(stage) { this.stage = stage; this.waiting = true; stage.ready(FirstMenu.CLIP).then(() => { if (this.stage === stage && !this.root.hidden) this.build(this.waiting === true); }); }

  // ---- the film on the training page ----
  async roll() { this.films?.close(); this.films = null; this.at = 0; const turn = this.turn = {}, f = await Films.open(this.stage.game, [FirstMenu.FILM], 'web/'); if (this.turn !== turn) return f.close(); this.films = f; }
  paint(x, m) { if (!this.film) return; x.setTransform(...m); x.imageSmoothingEnabled = false; x.globalAlpha = 1; x.drawImage(this.film, 0, 0); }
  /** Goes on by `ms`; the original moves 40 times a second. */
  tick(ms) {
    if (this.waiting || this.root.hidden || !this.scene?.items.length) return; this.time += ms; let n = 0; while (this.time >= 25) { this.time -= 25; n++; } if (!n) return; this.frame += n; const s = this.scene;
    if (this.sheet === 1) {
      if (this.page === 0) for (let i = 1; i <= FirstMenu.LAST; i++) if (this.open(i)) s.set(`menu.mcPages.4.mission${i}.1`, { turn: this.frame % 360 }); const shine = FirstMenu.FRAMES[this.page].shine; s.set('menu.mcPages.' + shine, { frame: Math.min(15, 1 + this.frame) });
      if (this.films) { const p = this.films.picture(FirstMenu.FILM, this.at); if (p) { this.film ??= new OffscreenCanvas(p.width, p.height); this.film.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.bytes.buffer, p.bytes.byteOffset, p.width * p.height * 4), p.width, p.height), 0, 0); s.mark('menu.mcPages.15'); this.at += n; if (this.at > 663) this.roll(); } }
    } s.flush();
  }

  // ---- fingers ----
  press(b) {
    if (this.waiting) { this.held = b; return; } if (this.held === b) return; const look = (b, on) => { const { path, level } = b.dataset; if (level > 100) this.scene.set('menu.mcPages.4', { frame: on ? level - 99 : 1 }); else { const o = this.scene.find(path); if (o && this.stage.game.part(o.id).frames?.length === 2) this.scene.set(path, { frame: on ? 2 : 1 }); } };
    if (this.held) look(this.held, false); this.held = b; if (b) { look(b, true); this.over?.(); } this.scene.flush();
  }
  under(e) { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('button'); return b && this.root.contains(b) ? b : null; }
  /** Each finger counts for itself, or a resting palm would block the others. Right after the menu came up, a tap was meant for what was there before. */
  down(e) { if (performance.now() - this.born < 300) return; const b = this.under(e); this.fingers.set(e.pointerId, b?.dataset.path); this.press(b); }
  move(e) { if (!this.fingers.has(e.pointerId)) return; const b = this.under(e); if (this.fingers.get(e.pointerId) === b?.dataset.path) return; this.fingers.set(e.pointerId, b?.dataset.path); this.press(b); }
  up(e) { const b = this.under(e), path = this.fingers.get(e.pointerId); this.fingers.delete(e.pointerId); this.press(null); if (b && path && b.dataset.path === path) this.click(b); }
  click(b) {
    if (!b) return; const { page, level, sheet } = b.dataset; if (b.getAttribute('aria-disabled')) return; this.sound?.();
    if (this.waiting && level === undefined) { if (page !== undefined) FirstMenu.last = this.page = +page; this.sheet = +(sheet || 1); this.waiting = 'other'; return; } // shown as soon as the new pictures are there
    if (page !== undefined) { FirstMenu.last = +page; this.show(+page); } else if (sheet) this.show(this.page, +sheet); else if (level) { FirstMenu.last = this.page; this.close(); this.start(+level - 100, 1); }
  }
  /** No film, not even one that is still being opened. */
  still() { this.turn = null; this.films?.close(); this.films = null; }
  close() { this.still(); this.root.hidden = true; }
}
Object.assign(FirstMenu, {
  CLIP: 836, FILM: 7,
  /** Its last mission: the original's nine and ours. */
  LAST: 10,
  /** Names of the tabs, by page: 0 missions, 1 mining, 2 survival, 3 bonus, 4 training, 5 credits. */
  TABS: [722, 738, 749, 760, 721, 780],
  /** For each page its frame in the original, the depths of the six tabs from left to right, the one that shines, and its buttons: depth, level (or less than 0: a sheet of its own), name. */
  FRAMES: [
    { frame: 2, tabs: [33, 35, 42, 44, 46, 53], shine: '35.2' },
    { frame: 3, tabs: [33, 35, 39, 42, 46, 53], shine: '39.mcShimmer', levels: [[3, 3, 726], [6, 4, 727], [9, 5, 728], [13, 6, 730]] },
    { frame: 4, tabs: [33, 35, 37, 39, 46, 53], shine: '39.mcShimmer', levels: [[6, 8, 743], [3, 9, 742], [10, 10, 745]] },
    { frame: 7, tabs: [33, 35, 37, 39, 41, 53], shine: '41.2', levels: [[5, 11, 765], [8, 12, 766], [14, 13, 773]] },
    { frame: 1, tabs: [22, 25, 42, 44, 46, 53], shine: '22.2', levels: [[4, 1, 638], [7, 2, 639], [10, -4, 642], [19, -5, 646]] },
    { frame: 8, tabs: [33, 35, 37, 39, 41, 48], shine: '48.2' },
  ],
});
