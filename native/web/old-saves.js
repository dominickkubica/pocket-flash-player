// Progress of the earlier player (the one that runs the original files). Only ever read: nothing here writes, changes or deletes anything of it.
// Its saves are Flash "shared objects" in localStorage; inside, the games' own widget keeps "<id>d", the values, and "<id>hash", an MD5 over them.
// A save counts only if the frame, both names and the MD5 are right, so what comes out is exactly what the original would load.
'use strict';
const OldSaves = (() => {
  const HOST = 'storage.cloud.casualcollective.com/', GAMES = { tsg: ['games/thespacegame.swf/CCWidget', '10'], missions: ['games/tsgmissions.swf/CCWidget', '16'] };

  /** MD5 of a text of plain letters, as hex. */
  function md5(text) {
    const n = text.length, words = new Int32Array(((n + 8 >> 6) + 1) * 16), turn = (v, s) => v << s | v >>> 32 - s, S = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];
    for (let i = 0; i < n; i++) words[i >> 2] |= (text.charCodeAt(i) & 255) << i % 4 * 8; words[n >> 2] |= 128 << n % 4 * 8; words[words.length - 2] = n * 8;
    const h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
    for (let p = 0; p < words.length; p += 16) {
      let [a, b, c, d] = h;
      for (let i = 0; i < 64; i++) {
        const r = i >> 4, f = r === 0 ? b & c | ~b & d : r === 1 ? d & b | ~d & c : r === 2 ? b ^ c ^ d : c ^ (b | ~d), g = [i, 5 * i + 1, 3 * i + 5, 7 * i][r] & 15;
        const sum = a + f + words[p + g] + Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0; a = d; d = c; c = b; b = b + turn(sum, S[r][i & 3]) | 0;
      }
      [a, b, c, d].forEach((v, i) => { h[i] = h[i] + v | 0; });
    }
    return h.map(v => [0, 8, 16, 24].map(s => (v >>> s & 255).toString(16).padStart(2, '0')).join('')).join('');
  }

  /** Values of a stored shared object by name; throws if anything is not as expected. */
  function values(stored) {
    const s = atob(stored), at = i => { if (i >= s.length) throw Error('cut short'); return s.charCodeAt(i); }, word = i => at(i) << 8 | at(i + 1), long = i => word(i) * 65536 + word(i + 2), out = {}; let p = 0;
    const text = n => { const t = s.slice(p, p += n); if (t.length < n) throw Error('cut short'); return t; };
    if (word(0) !== 0xbf || long(2) !== s.length - 6 || s.slice(6, 16) !== 'TCSO\0\x04\0\0\0\0') throw Error('not a save');
    p = 18; if (text(word(16)) !== 'CCWidget') throw Error('another save'); if (long(p) !== 0) throw Error('another format'); p += 4;
    while (p < s.length) {
      const name = (p += 2, text(word(p - 2))), kind = at(p++); let v;
      if (kind === 0) { v = new DataView(Uint8Array.from(text(8), c => c.charCodeAt(0)).buffer).getFloat64(0); } else if (kind === 1) v = !!at(p++); else if (kind === 2) { p += 2; v = text(word(p - 2)); } else if (kind === 12) { p += 4; v = text(long(p - 4)); } else if (kind === 5 || kind === 6) v = null; else throw Error('unknown kind ' + kind);
      if (at(p++) !== 0) throw Error('end missing'); out[name] = v;
    }
    return out;
  }

  /** The game's own values, or null if there is no save with a right MD5. */
  function decode(stored, id) {
    try { const v = values(stored), d = v[id + 'd']; if (typeof d !== 'string' || md5('874' + d) !== v[id + 'hash']) return null; return Object.fromEntries(d.split('|').map(p => { const i = p.indexOf('='); return i < 0 ? [p, ''] : [p.slice(0, i), p.slice(i + 1)]; })); } catch { return null; }
  }
  const whole = (v, most) => /^\d{1,9}$/.test(v ?? '') && +v <= most ? +v : 0;
  /** In this project's form. The Space Game: mC, the highest mission won, and s<n>, best score by level. Missions: m<n>, l<n>, s<n> as in its menu. */
  const FORM = {
    tsg: v => { const o = { mC: whole(v.mC, 9) }; for (const r of (v.levelscores || '').split(',')) { const m = /^l(\d{1,3}):(\d{1,9}):l\1$/.exec(r); if (m) o['s' + +m[1]] = +m[2]; } return o; },
    missions: v => { const o = {}; for (let n = 1; n < 23; n++) for (const [k, most] of [['m', 2], ['l', 4], ['s', 1e6]]) { const w = whole(v[k + n], most); if (w) o[k + n] = w; } return o; },
  };
  /** `get(key)` gives a stored text or null. Returns what is there, by game. */
  function read(get) { const out = {}; for (const [game, [key, id]] of Object.entries(GAMES)) { const t = get(HOST + key), v = t && decode(t, id); if (v) out[game] = FORM[game](v); } return out; }
  /** The text that "Copy Progress" of the earlier player gives, checked by its own sum; null if it is damaged. */
  function fromCopy(t) {
    const m = /^PFP(?:1|2:([0-9a-z]+)):([A-Za-z0-9+/=]+)$/.exec(t.trim()); if (!m) return null;
    if (m[1]) { let h = 0x811c9dc5; for (let i = 0; i < m[2].length; i++) h = Math.imul(h ^ m[2].charCodeAt(i), 0x01000193) >>> 0; if (h.toString(36) !== m[1]) return null; }
    try { const o = JSON.parse(atob(m[2])); return read(k => typeof o[k] === 'string' ? o[k] : null); } catch { return null; }
  }
  /** Never less than either of the two. */
  const join = (a, b) => { const o = { ...a }; for (const k in b) o[k] = Math.max(o[k] | 0, b[k] | 0); return o; };
  return { read, fromCopy, join, md5, decode };
})();
if (typeof module !== 'undefined') module.exports = OldSaves;
