// The player's progress, as the original keeps it (its shared object "btd4"), in localStorage under names that begin with `bloons-native/`. No other name is ever read or written.
// Each thing has two places. A new one goes over the older of the two and is read back; when the storage is full or fails, the last good one still stands in the other place.
'use strict';
class Save {
  constructor(storage = Save.storage()) {
    this.storage = storage; this.failed = false; this.at = {}; const d = this.read('progress');
    /** experience, userRank, towerUnlocks {number: 1}, bronzeN silverN goldN, challengeN: "yes", soundMute, musicMute, savedGame (plain numbers, see sim/INTERFACE.md `save`) */
    this.data = d && typeof d === 'object' && !Array.isArray(d) ? d : {}; const o = this.data; if (!(o.experience >= 0)) o.experience = 0; if (!(o.userRank >= 1)) o.userRank = Math.max(1, Save.rank(o.experience)); if (!o.towerUnlocks || typeof o.towerUnlocks !== 'object') o.towerUnlocks = { 0: 1 };
    if (!Save.game(o.savedGame)) delete o.savedGame;
    /** The game that was running when the page was left, as at the start of its round: the same numbers, or null. */
    const l = this.read('left'); this.left = Save.game(l) ? l : null;
  }
  static storage() { try { return window.localStorage; } catch { return null; } }
  static game(g) { return Array.isArray(g) && g.length >= 8 && g.every(Number.isFinite) && g.length >= 8 + g[7] * 10; }
  static rank(xp) { const i = Save.XP.findIndex(v => xp < v); return i < 0 ? Save.XP.length : i; }
  write() { return this.put('progress', this.data); }
  /** `numbers` or null. */
  keepLeft(numbers) { this.left = numbers; return this.put('left', numbers); }

  // ---- two places ----
  static sum(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  /** A stored text is "number|sum|content". */
  static parse(t) { const m = /^(\d+)\|(\w+)\|([^]*)$/.exec(t || ''); if (!m || Save.sum(m[1] + m[3]) !== m[2]) return null; try { return { n: +m[1], v: JSON.parse(m[3]) }; } catch { return null; } }
  key(what, i) { return `bloons-native/${what}-${'ab'[i]}`; }
  get(what, i) { try { return Save.parse(this.storage.getItem(this.key(what, i))); } catch { return null; } }
  read(what) { const l = [this.get(what, 0), this.get(what, 1)], i = !l[0] ? 1 : !l[1] ? 0 : l[1].n > l[0].n ? 1 : 0; this.at[what] = { i: l[i] ? i : 1, n: l[i]?.n || 0 }; return l[i]?.v ?? null; }
  put(what, v) {
    const now = this.at[what], i = 1 - now.i, n = now.n + 1, body = JSON.stringify(v), text = `${n}|${Save.sum(n + body)}|${body}`; if (body === now.body) return true;
    try { this.storage.setItem(this.key(what, i), text); if (this.storage.getItem(this.key(what, i)) !== text) throw Error('not kept'); this.at[what] = { i, n, body }; this.failed = false; return true; } catch { this.failed = true; return false; }
  }
}
/** Experience needed for each rank; only for a save without a rank. The rules have the full list. */
Save.XP = [0, 10, 50, 200, 400, 800, 1200, 1600, 2200, 3500, 5000, 7500, 12000, 18000, 25000, 35000, 50000, 70000, 95000, 125000, 155000, 195000, 240000, 285000, 335000, 390000, 450000, 500000, 550000, 600000, 700000];
if (typeof module !== 'undefined') module.exports = Save;
