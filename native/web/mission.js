// One mission on the screen: the picture sheet, the background, the stars and the camera around the rules in sim.wasm.
'use strict';
class Mission {
  /** `file`: the player's zip, or { bytes } of the game file with its small pictures enlarged. `sim`: exports of sim.wasm. `which`: word in the name of the game's file, 'missions' or 'thespacegame'. */
  static async open(canvas, file, sim, which = 'missions') {
    const m = new Mission(); m.sim = sim; m.view = new View(canvas);
    m.game = Swf.open(file.bytes || await Upscale.run(await Swf.unzip(file, which)));
    m.art = Art.pieces(m.game); m.images = await Art.prepare(m.game, m.art.pieces);
    m.camera = { x: 0, y: 0, zoom: 100, stars: 100 }; m.stars = []; return m;
  }
  /** The buffer shared with the rules. Ask again after every call: growing memory makes old views useless. */
  numbers() { return new Float64Array(this.sim.memory.buffer, this.sim.buffer(), 65536); }
  /** Screen size in pixels. The game's 500 rows fill the shorter side. */
  resize(w, h) { this.w = w; this.h = h; this.unit = Math.min(w, h) / 500; this.wide = w / this.unit / 700; this.high = h / this.unit / 500; this.view.resize(w, h); this.drawSheet(); const { gl } = this.view, e = gl.getError(); if (e === gl.OUT_OF_MEMORY || gl.drawingBufferWidth < w || gl.drawingBufferHeight < h) throw Error('no room for the picture'); }
  drawSheet() {
    const k = this.unit, { gl } = this.view, width = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    // Twice the size it is shown at, so turned pieces stay sharp.
    const table = Art.pack(this.art.pieces, this.images, k * 2, width, 2 * (Screen.now?.fine || 1), (height, strips) => { if (height > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw Error('the picture sheet is too large'); this.sheetSize = [width, height]; this.view.setSheet(width, height, strips); });
    if (table.length !== this.sim.sheet_size() * 8) throw Error(`sheet has ${table.length / 8} pieces, the rules want ${this.sim.sheet_size()}`);
    this.view.setGlows(this.art.glows.map(i => table.slice(i * 8, i * 8 + 8))); this.numbers().set(table); this.sim.set_sheet(); this.numbers().set(this.art.centres.flat()); this.sim.set_parts(this.art.centres.length);
  }
  /** The mission's own background picture, by the frame of its clip. */
  async setBackground(frame) {
    const shapes = Art.flatten(this.game, this.game.placed('mcBack'), frame - 1), images = await Art.prepare(this.game, [shapes]), c = new OffscreenCanvas(this.w, this.h);
    Art.paint(c.getContext('2d'), images, shapes, this.high > 1 ? [this.h / 500, 0, 0, this.h / 500, this.w / 2 - this.h * .7, 0] : [this.w / 700, 0, 0, this.h / 500, 0, 0], 1); this.view.setBack(c);
  }
  /** `stars`: x, y and size in percent, for the three layers in turn. */
  setStars(stars) { this.stars = stars; this.placeStars(); }
  placeStars() {
    const { x, y, stars: zoom } = this.camera, out = [];
    this.stars.forEach(([sx, sy, size], i) => {
      const d = 5 * 2 ** (i % 3), s = (80 + zoom / d) / 100, k = this.unit * s * size / 100;
      out.push(this.wide * this.unit * (350 + x / d / 2 + sx * s), this.high * this.unit * (250 + y / d / 2 + sy * s), k * Math.max(1, this.wide), k);
    });
    this.numbers().set(out); this.sim.set_stars(out.length / 4);
  }
  /** Uploads, shaders and the first picture take a while. Do them behind the loading screen, not in the first moments of play. */
  async warmUp() { this.draw(2); await this.view.settled(); this.draw(2); await this.view.settled(); }
  /** The phone may take the graphics away while the page sleeps. Makes everything anew on the same canvas. */
  async restore(background) { this.view = new View(this.view.canvas); this.resize(this.w, this.h); if (background) await this.setBackground(background); if (this.films) { this.view.openFilms(true); this.placed = new Map(); } }
  /** Unpacks the films of this mission's buildings. Call it after the mission has been set up. */
  async openFilms(url) {
    if (this.films) this.films.close(); this.films = null; const n = this.sim.films(), used = [...this.numbers().subarray(0, n * 5)].filter((_, i) => i % 5 === 0);
    // The weapon changes to a second film when it fires.
    if (used.includes(3)) used.push(4); this.view.openFilms(n > 0); if (n) this.films = await Films.open(this.game, used, url); this.placed = new Map();
  }
  filmsReady() { const n = this.sim.films(), l = this.numbers(); for (let i = 0; i < n * 5; i += 5) if (this.placed.get(l[i + 4]) !== l[i] * 1000 + l[i + 1]) return false; return true; }
  showFilms() {
    const n = this.sim.films(), list = this.numbers().slice(0, n * 5);
    for (let i = 0; i < n * 5; i += 5) {
      const [film, picture, x, y, place] = list.subarray(i, i + 5), key = film * 1000 + picture; if (this.placed.get(place) === key) continue;
      const p = this.films.picture(film, picture); if (p) { this.view.showFilm(x, y, p.width, p.height, p.bytes); this.placed.set(place, key); }
    }
  }
  /** `part` of a step since the last one; 2 shows true places. */
  draw(part) {
    const { sim, w, h, unit, camera: { x, y, zoom } } = this, k = unit * zoom / 100;
    const n = this.count = sim.draw(w, h, k, Math.round(w / 2) + x * k, Math.round(h / 2) + y * k, part);
    if (this.films) this.showFilms();
    this.view.show(new Uint8Array(sim.memory.buffer, sim.quads(), n * 40), n);
  }
}
