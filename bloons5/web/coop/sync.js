// The two matches in step, picture by picture. Interface: COOP.md, "Link and step".
//
// Each side promises: "up to picture P you know all my commands". A new command belongs to picture P + 1, so it can never come too late; a picture runs when both promises reach it. How far a promise goes ahead is the delay: it follows the line, and the larger of both sides' wishes counts for both.
// The one who is ahead runs a little slower, so that nobody runs into the end of a promise all the time. Nothing that arrives is used before it was read whole and found within its bounds.
'use strict';
/** Small numbers in few bytes; `Bad` when something does not fit. */
const CoopWire = (() => {
  class Bad extends Error { }
  const bad = () => { throw new Bad('not understood'); }, PLAIN = /^[ -~]{1,48}$/;
  class Writer {
    constructor(...b) { this.b = b; }
    n(v) { while (v > 127) { this.b.push(v % 128 | 128); v = Math.floor(v / 128); } this.b.push(v); return this; }
    s(v) { this.b.push(v.length); for (let i = 0; i < v.length; i++) this.b.push(v.charCodeAt(i)); return this; }
    done() { return Uint8Array.from(this.b); }
  }
  class Reader {
    constructor(b, at = 0) { this.b = b; this.at = at; }
    byte(most = 255) { const v = this.b[this.at++]; if (v === undefined || v > most) bad(); return v; }
    n(low, high) { let v = 0, k = 1; for (let i = 0; ; i++) { const c = this.byte(); if (i > 6) bad(); v += (c & 127) * k; k *= 128; if (c < 128) break; } if (v < low || v > high) bad(); return v; }
    s() { const n = this.byte(48); let v = ''; for (let i = 0; i < n; i++) v += String.fromCharCode(this.byte()); if (!PLAIN.test(v)) bad(); return v; }
    end() { if (this.at !== this.b.length) bad(); }
  }
  // ---- commands: kind -> fields; places in 1/32 of a unit
  const T = ['t', 0, 2147483647], X = ['x', -200, 900, 32], Y = ['y', -200, 720, 32], n = (low, high) => ['n', low, high];
  const KINDS = { place: ['name', X, Y], use: ['name', X, Y, 'pro'], upgrade: [T, ['path', 1, 2], ['level', 1, 4]], sell: [T], target: [T, n(0, 15)], aim: [T, X, Y], fixed: [T, n(0, 15)], path: [T, n(0, 15)], ability: [T, n(0, 31)], collect: [T], start: [], speed: [n(1, 3)], give: [n(1, 1000000)], ask: [], mouse: [X, Y], choice: [n(0, 15)] }, NAMES = Object.keys(KINDS);
  function put(w, c) { w.n(NAMES.indexOf(c.k)); for (const f of KINDS[c.k]) if (f === 'name') w.s(c.name); else if (f === 'pro') w.n(c.pro ? 1 : 0); else w.n(Math.round((c[f[0]] - f[1]) * (f[3] || 1))); }
  function get(r, p) { const c = { p, k: NAMES[r.byte(NAMES.length - 1)] }; for (const f of KINDS[c.k]) if (f === 'name') c.name = r.s(); else if (f === 'pro') c.pro = !!r.byte(1); else { const k = f[3] || 1; c[f[0]] = r.n(0, (f[2] - f[1]) * k) / k + f[1]; } if (c.k === 'speed' && c.n === 2) bad(); return c; }
  const proper = c => { if (!c || typeof c !== 'object' || !Object.hasOwn(KINDS, c.k)) return false; for (const f of KINDS[c.k]) { if (f === 'name') { if (typeof c.name !== 'string' || !PLAIN.test(c.name)) return false; } else if (f !== 'pro') { const v = c[f[0]]; if (typeof v !== 'number' || !(v >= f[1] && v <= f[2]) || !f[3] && !Number.isInteger(v)) return false; } } return c.k !== 'speed' || c.n !== 2; };
  /** A save: whole numbers short, all others as they are. Null when it is not a list of numbers. */
  function pack(l) {
    if (!Array.isArray(l) && !ArrayBuffer.isView(l) || !l.length || l.length > 200000) return null; const w = new Writer(), f = new Float64Array(1), b = new Uint8Array(f.buffer); w.n(l.length);
    for (const v of l) { if (typeof v !== 'number' || !Number.isFinite(v)) return null; if (Number.isInteger(v) && Math.abs(v) < 2 ** 40 && !Object.is(v, -0)) w.n(v < 0 ? -v * 4 + 1 : v * 4); else { f[0] = v; w.b.push(2); for (let i = 0; i < 8; i++) w.b.push(b[i]); } } return w.done();
  }
  function unpack(bytes) { const r = new Reader(bytes), l = [], f = new Float64Array(1), b = new Uint8Array(f.buffer); for (let n = r.n(1, 200000); n--;) { const v = r.n(0, 2 ** 43), how = v % 4; if (how === 0) l.push(v / 4); else if (how === 1) l.push(-(v - 1) / 4); else if (v === 2) { for (let i = 0; i < 8; i++) b[i] = r.byte(); if (!Number.isFinite(f[0])) bad(); l.push(f[0]); } else bad(); } r.end(); return l; }
  const sum = bytes => { let h = 2166136261; for (const b of bytes) h = Math.imul(h ^ b, 16777619); return h >>> 0; };
  return { Writer, Reader, Bad, bad, put, get, proper, pack, unpack, sum, PLAIN };
})();

class CoopSync {
  /** `clock` = { now() ms, every(ms, f) -> stop } is for the tests. */
  constructor({ link, host, version = 0, tables = 0, extras = [], specialty = null, game = null, save = null, run, clock }) {
    Object.assign(this, { link, host: !!host, version, tables: tables >>> 0, me: { extras: [...extras], specialty }, game, run, clock: clock || CoopSync.CLOCK, onsetup: null, ongo: null, onquiet: null, ondifferent: null, onmended: null, onsave: null, onend: null, onagain: null, onlink: null });
    Object.assign(this, { state: 'hello', picture: 0, pass: 0, delay: CoopSync.LEAST, rtt: 0, kept: null, bad: 0, epoch: 0, them: null, lines: [], beaten: [], extra: 0, stalls: 0, asked: [false, false], want: null, isQuiet: false, sent: 0 });
    if (!CoopSync.player(this.me)) throw Error('extras or specialty cannot be sent'); if (this.host && !CoopSync.proper(game)) throw Error('this game cannot be sent'); this.carry = this.host && save ? CoopSync.numbers(save) : null; this.clear();
    this.heard = this.tock = this.clock.now(); this.stop = this.clock.every(250, () => this.beat()); queueMicrotask(() => { if (this.state === 'end') return; link.onstate = (s, i) => this.linked(s, i); link.onmessage = b => this.take(b); this.linked(link.state); });
  }
  static seed() { return 1 + Math.floor(Math.random() * 2147483645); }
  static proper(g) { return !!g && typeof g.track === 'string' && CoopWire.PLAIN.test(g.track) && Number.isInteger(g.mode) && g.mode >= 0 && g.mode <= 15 && Number.isInteger(g.seed) && g.seed > 0 && g.seed < 2147483647; }
  static player(p) { const { extras: e, specialty: s } = p; return e.length <= 64 && e.every(x => typeof x === 'string' && CoopWire.PLAIN.test(x)) && (!s || (typeof s.id === 'string' ? CoopWire.PLAIN.test(s.id) : Number.isInteger(s.id) && s.id >= 0 && s.id < 256) && Number.isInteger(s.tier) && s.tier >= 0 && s.tier < 16); }
  static numbers(save) { if (!CoopWire.pack(save)) throw Error('this save cannot be sent'); return Array.from(save); }

  /** The page has made the match. */
  ready() { if (this.state !== 'setup' || this.made) return; this.made = true; if (this.host && this.carry) { this.deliver(this.carry); if (!this.load(this.carry)) return; } if (!this.host && this.carried) this.arrived(); else this.settle(); }
  /** Another match over the same line, once both want it. */
  again(game, save) {
    if (this.state === 'end' || this.state === 'hello') return false; if (this.host) { game = game || this.game; if (!CoopSync.proper(game)) throw Error('this game cannot be sent'); this.want = { game, save: save ? CoopSync.numbers(save) : null }; }
    if (!this.asked[0]) { this.asked[0] = true; this.send(new CoopWire.Writer(10)); } this.renew(); return true;
  }
  command(c) {
    if (this.state !== 'play' || !CoopWire.proper(c)) return false; const w = new CoopWire.Writer(); CoopWire.put(w, c); const own = CoopWire.get(new CoopWire.Reader(w.b), this.host ? 0 : 1); // both sides get the numbers as they travel
    if (own.k === 'mouse') { this.mouse = own; return true; } if (this.pending.length >= CoopSync.MANY) return false; if (this.mouse) { this.pending.push(this.mouse); this.mouse = null; } this.pending.push(own); return true;
  }
  close() { this.finish('left', 'You left.', true); this.link.close(); }

  /** Pictures that are due by now. */
  advance(now) {
    let dt = now - this.shown; this.shown = now; if (this.state !== 'play') return 0; if (!(dt >= 0 && dt < 1000)) dt = 0; this.due += dt / CoopSync.PICTURE * this.pace(); let run = 0; this.promise();
    while (this.due >= 1 && run < 2 && this.state === 'play') { if (this.theirs <= this.picture || this.mine <= this.picture) { this.blocked ??= this.clock.now(); break; } if (this.blocked !== null) this.freed(); this.step(); this.due--; run++; this.promise(); }
    this.due = Math.min(this.due, 2); this.pass = Math.min(1, this.due); return run;
  }

  // ---- inside: the run of pictures
  clear() { Object.assign(this, { picture: 0, mine: 0, theirs: 0, todo: new Map(), pending: [], mouse: null, moused: 0, due: 0, pass: 0, shown: NaN, blocked: null, sums: new Map(), others: new Map(), made: false, ok: [false, false], incoming: null, hisPicture: 0, hisTime: 0, hisPace: 1, paceFrom: null, wish: CoopSync.LEAST, lower: 0 }); }
  /** The one ahead waits a little with every picture instead of a lot now and then. */
  pace() { const t = this.clock.now(); if (!this.hisTime) return 1; const ahead = this.picture - this.hisPicture - Math.min(1000, t - this.hisTime + this.rtt / 2) / CoopSync.PICTURE * this.hisPace; this.ahead = ahead; return ahead > .5 ? Math.max(.2, Math.min(1, this.hisPace + .03) - .08 * Math.max(0, ahead - 1)) : 1; }
  /** Tells the other how far my commands are known, with those that are new. */
  promise() {
    if (this.state !== 'play') return; const t = this.clock.now(), end = this.picture + Math.max(this.delay, this.wish); if (this.mine > end) return; if (this.mouse && t - this.moused >= 100) { this.pending.push(this.mouse); this.mouse = null; this.moused = t; }
    const far = Math.max(end, this.mine + (this.pending.length ? 1 : 0)); if (!this.pending.length && far < this.mine + (this.delay >= 10 ? 1 : 2)) return;
    const w = new CoopWire.Writer(5).n(this.epoch).n(this.picture).n(this.mine + 1).n(far - this.mine - 1).n(this.delay).n(this.pending.length); for (const c of this.pending) CoopWire.put(w, c); if (this.pending.length) this.at(this.mine + 1)[this.host ? 0 : 1] = this.pending; this.pending = []; this.mine = far; this.send(w);
  }
  at(n) { let l = this.todo.get(n); if (!l) this.todo.set(n, l = [[], []]); return l; }
  step() {
    const n = this.picture + 1, l = this.todo.get(n), all = l ? [...l[0], ...l[1]] : []; this.todo.delete(n); if (this.host && all.some(c => c.k === 'start')) this.keep(); this.picture = n; const over = this.run.picture(all); if (this.host && over === true) this.keep(); if (n % CoopSync.CHECK === 0) this.check();
  }
  keep() { const l = this.run.save(); if (!l || !CoopWire.pack(l)) return; this.kept = Array.from(l); this.tell('onsave', this.kept); }
  check() { const s = this.run.sum() >>> 0, n = this.picture; this.sums.set(n, s); if (this.sums.size > 40) this.sums.delete(this.sums.keys().next().value); this.send(new CoopWire.Writer(6).n(this.epoch).n(n).n(s)); this.compare(n); }
  compare(n) { if (!this.sums.has(n) || !this.others.has(n)) return; const same = this.sums.get(n) === this.others.get(n); this.others.delete(n); if (same) return; this.state = 'mend'; this.tell('ondifferent', { picture: n }); if (this.host && this.state === 'mend') this.mend(); }
  mend() {
    const t = this.clock.now(); this.mends = (this.mends || []).filter(m => t - m < 120000); if (!this.kept || this.mends.length >= 3) return this.finish('different', 'The two matches no longer agree.', true); this.mends.push(t); const save = this.kept; this.epoch++; this.clear(); this.state = 'mend'; this.made = true; this.deliver(save); if (this.load(save)) this.settle();
  }
  load(save) { let ok = false; try { ok = !!this.run.load(save); } catch (e) { this.later(e); } if (!ok) this.finish('different', 'The match could not be taken over.', true); else if (this.host) { this.kept = save; } return ok; }
  deliver(save) { const b = CoopWire.pack(save), s = CoopWire.sum(b); for (let at = 0; at < b.length; at += CoopSync.PART) { const w = new CoopWire.Writer(4).n(this.epoch).n(b.length).n(s).n(at).done(), part = b.subarray(at, at + CoopSync.PART), m = new Uint8Array(w.length + part.length); m.set(w); m.set(part, w.length); this.send(m); } }
  arrived() { const i = this.incoming; if (!i?.save || !this.made) return; this.incoming = null; if (this.load(i.save)) this.settle(); }
  /** My side stands; when the other's does too, pictures run. */
  settle() { if (!this.ok[0]) { this.ok[0] = true; this.send(new CoopWire.Writer(3).n(this.epoch)); } if (this.ok[1]) this.go(); }
  go() { const mended = this.state === 'mend'; this.state = 'play'; this.blocked = null; if (this.host) this.keep(); this.tell(mended ? 'onmended' : 'ongo'); if (this.state === 'play') this.check(); }
  freed() { const t = this.clock.now(), ms = t - this.blocked; this.blocked = null; if (ms > 40 && ms < CoopSync.QUIET && !(this.ahead > 1.5)) { this.extra = Math.min(this.extra + 1, 6); this.stalled = t; this.stalls++; this.tune(); } }

  // ---- inside: the line
  send(w) { const b = w instanceof Uint8Array ? w : w.done(); this.sent += b.length; return this.link.send(b); }
  linked(s, info) {
    if (this.state === 'end' || !s) return; if (s === 'open' && !this.greeted) { this.greeted = true; this.greet(); } this.tell('onlink', s, info); if (s === 'failed') this.finish('lost', info?.message || 'The connection is lost.'); else if (s === 'closed') this.finish('left', info?.code === 'own' ? 'You left.' : 'The other player has left.');
  }
  greet() { const { extras, specialty: s } = this.me, w = new CoopWire.Writer(1, CoopSync.FORMAT).n(this.version).n(this.tables).n(extras.length); for (const e of extras) w.s(e); w.n(s ? typeof s.id === 'string' ? 2 : 1 : 0); if (s) (typeof s.id === 'string' ? w.s(s.id) : w.n(s.id)).n(s.tier); this.send(w); }
  beat() {
    const t = this.clock.now(), gap = t - this.tock; this.tock = t; if (this.state === 'end' || !this.greeted) return; if (gap > 2000) { this.heard += gap; if (this.blocked !== null) this.blocked += gap; } // one's own sleep is not the other's silence
    if (this.lines.length < 8 || (this.half = !this.half)) this.send(new CoopWire.Writer(8).n(Math.floor(t) % 4294967296)); if (this.extra && t - this.stalled > 10000) { this.extra--; this.stalled = t; } this.tune(); const quiet = t - this.heard > CoopSync.QUIET || this.state === 'play' && this.blocked !== null && t - this.blocked > CoopSync.QUIET; if (quiet !== this.isQuiet) { this.isQuiet = quiet; this.tell('onquiet', quiet); }
  }
  /** The delay: half the way there and back at its worse, the pictures that travel together, one to spare, and what waiting has taught. Up at once, down slowly. */
  tune() { const l = [...this.lines].sort((a, b) => b - a), ms = l[Math.min(1, l.length - 1)] || 0, half = ms / 2 / CoopSync.PICTURE, d = Math.max(CoopSync.LEAST, Math.min(CoopSync.MOST, Math.ceil(half + 2) + this.extra)), t = this.clock.now(); if (d >= this.delay) { this.delay = d; this.lower = t; } else if (t - this.lower > 4000) { this.delay--; this.lower = t; } }
  tell(name, ...a) { try { this[name]?.(...a); } catch (e) { this.later(e); } }
  /** Mistakes of the page are shown, but do not disturb the line. */
  later(e) { if (this.clock.wrong) this.clock.wrong(e); else setTimeout(() => { throw e; }); }
  finish(code, message, say) { if (this.state === 'end') return; if (say) this.send(new CoopWire.Writer(11, Math.max(0, CoopSync.ENDS.indexOf(code)))); this.state = 'end'; this.stop(); this.todo.clear(); this.pending = []; this.incoming = null; this.link.onmessage = () => { }; this.link.onstate = null; this.tell('onend', { code, message }); }

  take(b) {
    if (this.state === 'end') return; if (!(b instanceof Uint8Array) || !b.length || b.length > 16384) return this.nonsense(); this.heard = this.clock.now();
    try { const r = new CoopWire.Reader(b, 1), f = CoopSync.HEAR[b[0]]; if (!f) CoopWire.bad(); f.call(this, r); } catch (e) { if (e instanceof CoopWire.Bad) this.nonsense(); else this.later(e); }
  }
  /** One strange message is dropped; many mean that the other side is not what it should be. */
  nonsense() { if (++this.bad >= 20) this.finish('broken', 'The other phone sends things that make no sense.', true); }
  /** Number of the match or of its mending: things from before it are dropped without a word. */
  now(r) { const n = r.n(0, 1e9); if (n > this.epoch) CoopWire.bad(); return n === this.epoch; }
  renew() { if (!this.asked[0] || !this.asked[1] || !this.host) return; const { game, save } = this.want; this.want = null; this.game = game; this.carry = save; this.setup(this.epoch + 1); }
  /** Host: tells the match; both: the page makes it. */
  setup(epoch) {
    this.epoch = epoch; this.clear(); this.asked = [false, false]; this.mends = []; this.state = 'setup'; const { game } = this, carried = this.host ? !!this.carry : this.carried; this.kept = this.carry; if (this.host) this.send(new CoopWire.Writer(2).n(epoch).s(game.track).n(game.mode).n(game.reverse ? 1 : 0).n(game.seed).n(carried ? 1 : 0));
    const both = [this.me, this.them]; if (!this.host) both.reverse(); this.tell('onsetup', { game: { track: game.track, mode: game.mode, reverse: !!game.reverse, seed: game.seed }, players: both.map(p => ({ extras: [...p.extras], specialty: p.specialty })), carried });
  }
}
/** What each kind of message does. A message is read to its end before anything is changed. */
CoopSync.HEAR = {
  1(r) { // hello
    if (this.them) CoopWire.bad(); const format = r.byte(); if (format !== CoopSync.FORMAT) return this.finish('version', 'Both phones need the same version of the game.', true); const version = r.n(0, 65535), tables = r.n(0, 4294967295), extras = []; for (let n = r.n(0, 64); n--;) extras.push(r.s());
    const how = r.byte(2), specialty = how ? { id: how === 2 ? r.s() : r.n(0, 255), tier: r.n(0, 15) } : null; r.end(); if (version !== this.version) return this.finish('version', 'Both phones need the same version of the game.', true); if (tables !== this.tables) return this.finish('tables', 'The two phones have different game files.', true); this.them = { extras, specialty }; if (this.host) this.setup(1);
  },
  2(r) { // the match, from the host
    if (this.host || !this.them) CoopWire.bad(); const epoch = r.n(this.epoch + 1, this.epoch + 1), track = r.s(), mode = r.n(0, 15), reverse = !!r.byte(1), seed = r.n(1, 2147483646), carried = !!r.byte(1); r.end(); if (this.state !== 'hello' && !this.asked[0]) CoopWire.bad(); this.game = { track, mode, reverse, seed }; this.carried = carried; this.setup(epoch);
  },
  3(r) { // stands ready
    const mine = this.now(r); r.end(); if (!mine) return; if (!['setup', 'mend'].includes(this.state) || this.ok[1]) CoopWire.bad(); this.ok[1] = true; if (this.ok[0]) this.go();
  },
  4(r) { // a save, in parts
    if (this.host) CoopWire.bad(); const epoch = r.n(0, 1e9), size = r.n(1, 2e6), sum = r.n(0, 4294967295), at = r.n(0, size - 1), part = r.b.subarray(r.at); if (!part.length || at + part.length > size) CoopWire.bad(); let i = this.incoming; if (epoch < this.epoch) return;
    if (at === 0) { const mending = ['play', 'mend'].includes(this.state) && epoch === this.epoch + 1; if (!mending && !(this.state === 'setup' && this.carried && epoch === this.epoch && !i)) CoopWire.bad(); if (mending) { this.epoch = epoch; this.clear(); this.state = 'mend'; this.made = true; } i = this.incoming = { epoch, size, sum, at: 0, bytes: new Uint8Array(size) }; }
    if (!i || i.epoch !== epoch || i.size !== size || i.sum !== sum || i.at !== at || i.save) CoopWire.bad(); i.bytes.set(part, at); i.at += part.length; if (i.at < size) return; if (CoopWire.sum(i.bytes) !== sum) CoopWire.bad(); i.save = CoopWire.unpack(i.bytes); i.bytes = null; this.arrived();
  },
  5(r) { // commands and promise
    if (!this.now(r)) return; if (this.state !== 'play') { if (this.state === 'mend') return; CoopWire.bad(); } const his = r.n(this.hisPicture, this.mine), from = r.n(this.theirs + 1, this.theirs + 1), to = from + r.n(0, 40), wish = r.n(CoopSync.LEAST, CoopSync.MOST), l = []; if (to > his + CoopSync.MOST + 1) CoopWire.bad();
    for (let n = r.n(0, CoopSync.MANY + 2); n--;) l.push(CoopWire.get(r, this.host ? 1 : 0)); r.end(); if (l.length) this.at(from)[this.host ? 1 : 0] = l; this.theirs = to; this.wish = wish; const t = this.clock.now(); if (!this.paceFrom) this.paceFrom = [t, his]; else if (t - this.paceFrom[0] > 700) { const p = (his - this.paceFrom[1]) * CoopSync.PICTURE / (t - this.paceFrom[0]); this.hisPace = Math.max(.1, Math.min(1, this.hisPace * .4 + p * .6)); this.paceFrom = [t, his]; } this.hisPicture = his; this.hisTime = t;
  },
  6(r) { // sum of the state
    if (!this.now(r)) return; const n = r.n(0, this.mine), s = r.n(0, 4294967295); r.end(); if (n % CoopSync.CHECK || n < this.picture - 1200 || this.others.has(n) || this.others.size > 40) CoopWire.bad(); if (this.state !== 'play') return; this.others.set(n, s); this.compare(n);
  },
  8(r) { const t = r.n(0, 4294967295); r.end(); this.send(new CoopWire.Writer(9).n(t)); },
  9(r) { const ms = Math.floor(this.clock.now()) % 4294967296 - r.n(0, 4294967295); r.end(); if (ms < 0 || ms > 60000) return; this.lines.push(ms); if (this.lines.length > 12) this.lines.shift(); this.rtt = this.rtt ? this.rtt * .7 + ms * .3 : ms; this.tune(); },
  10(r) { r.end(); if (this.asked[1]) return; if (this.state === 'hello') CoopWire.bad(); this.asked[1] = true; if (this.asked[0]) this.renew(); else this.tell('onagain'); },
  11(r) { const code = CoopSync.ENDS[r.byte(CoopSync.ENDS.length - 1)]; r.end(); this.finish(code, { left: 'The other player has left.', version: 'Both phones need the same version of the game.', tables: 'The two phones have different game files.', different: 'The two matches no longer agree.', broken: 'The two phones do not understand each other.' }[code]); },
};
CoopSync.ENDS = ['left', 'version', 'tables', 'different', 'broken'];
CoopSync.FORMAT = 1; CoopSync.PICTURE = 1000 / 30; CoopSync.LEAST = 3; CoopSync.MOST = 12; CoopSync.CHECK = 30; CoopSync.QUIET = 7000; CoopSync.MANY = 32; CoopSync.PART = 12000;
CoopSync.CLOCK = { now: () => Date.now(), every: (ms, f) => { const t = setInterval(f, ms); return () => clearInterval(t); } };
if (typeof module !== 'undefined') module.exports = { CoopSync, CoopWire };
