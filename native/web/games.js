// What the two games do differently around a mission: their files, their mission lists, what a win leaves behind and which mission is next.
// A game shows up on the start page once it has a `Menu` here.
'use strict';
const GAMES = [
  {
    id: 'tsg', name: 'The Space Game', word: 'thespacegame', earlier: 'zones/pub/10/thespacegame.v83.swf', Menu: FirstMenu, Screen: Hud, drawn: true, rows: 725, fresh: { mC: 0 },
    /** mC: highest mission won, as in the original; a level's best score is 100,000 less the seconds, or the seconds survived. */
    won(p, id, difficulty, h) { const level = 100 + id, s = 's' + level, score = level >= 8 && level <= 10 ? Math.trunc(h.time) : 100000 - Math.trunc(h.time); let mC = p.mC | 0; if (id > 0 && (id < Tenth.ID || mC >= 9)) mC = Math.max(mC, id); if (mC === 9 && Tenth.won(p)) mC = 10; return { ...p, mC, [s]: Math.max(p[s] | 0, score) }; },
    /** Whether the mission is still to be won for the first time: then its reminder shows. */
    unwon: (p, id) => id === Tenth.ID ? !Tenth.won(p) : (p.mC | 0) + 1 === id,
    /** Its survivor levels end with a defeat, which still counts. */
    lost(p, id, difficulty, h) { const level = 100 + id; return level >= 8 && level <= 10 ? this.won(p, id, difficulty, h) : p; },
    next: (p, id) => id > 0 && id < 10 || id === -99 ? id + 1 : null, // the second training after the first
    told: p => p.mC ? `Mission ${Math.min(10, p.mC + 1)} of 10 open` : '',
  },
  {
    id: 'missions', name: 'The Space Game: Missions', word: 'missions', earlier: 'zones/pub/16/tsgmissions.v16.swf', Menu, rows: 525, fresh: { m1: 1 },
    won: (p, id, difficulty, h) => Progress.done(p, id, difficulty, h.score), lost: p => p,
    /** The first mission that this one opens; at the end of a branch the first one not yet won. */
    next(p, id) { const [n] = Progress.OPENS[id] || []; if (n) return n; for (let k = 1; k < 23; k++) if (p['m' + k] === 1) return k; return null; },
    told: p => { const n = Progress.total(p).count.reduce((a, b) => a + b); return n ? `${n} of 21 missions done` : ''; },
  },
];
