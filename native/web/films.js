// The moving pictures of some buildings. A worker unpacks them ahead of time, so the game never waits for one.
'use strict';
const Films = (() => {
  /** Films by number, as in sim/src/draw.rs: gate, super miner being built, station, weapon, its shot, jump ship, big asteroid. */
  const NAMES = [545, 566, 569, 658, 659, 665, 1178, 643]; // the last one is in the menu of The Space Game
  /** Large films keep this many pictures ready instead of all. */
  const AHEAD = 48, LARGE = 20000;

  class Films {
    /** `used`: numbers of the films. Resolves when the first pictures are there. */
    static open(game, used, url = '') {
      const f = new Films(); f.sets = new Map(); f.worker = new Worker(url + 'film-worker.js');
      return new Promise((done, fail) => {
        let open = 0; f.worker.onerror = e => fail(Error(e.message));
        f.worker.onmessage = ({ data: { film, at, buffer, ready } }) => {
          const s = f.sets.get(film); if (buffer) s.pictures.set(at, new Uint8Array(buffer));
          if (ready && !--open) done(f);
        };
        for (const film of new Set(used)) {
          const { width, height, clear, pictures } = game.films.get(NAMES[film]), all = width * height < LARGE, ahead = all ? pictures.length : AHEAD; open++;
          f.sets.set(film, { width, height, pictures: new Map(), all, wanted: ahead - 1, oldest: 0, last: pictures.length - 1 });
          f.worker.postMessage({ film, width, height, clear, until: Math.min(ahead, pictures.length) - 1, packed: Array.from(pictures, p => p ? p.slice() : new Uint8Array(0)) });
        }
      });
    }
    /** Picture `at` of a film, or nothing if it is not unpacked yet; then the one before stays. */
    picture(film, at) {
      const s = this.sets.get(film); if (!s) return null;
      if (!s.all) {
        for (; s.oldest < at; s.oldest++) s.pictures.delete(s.oldest);
        const until = Math.min(at + AHEAD - 1, s.last); if (until > s.wanted) { s.wanted = until; this.worker.postMessage({ film, until }); }
      }
      const bytes = s.pictures.get(at); return bytes && { width: s.width, height: s.height, bytes };
    }
    close() { this.worker.terminate(); }
  }
  return Films;
})();
