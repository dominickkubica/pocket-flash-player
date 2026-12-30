// Two phones joined by two texts that the players send each other. Interface: COOP.md, "Link and step".
//
// The text has only what the other phone cannot know: fingerprint, name and word of the connection, addresses. Everything else of an SDP is built here. Letters and digits only: apps leave those alone (- and _ may turn into dashes and slanted words).
//
// Sleep. An iPhone stops the page soon after the player goes to the message app, and may take its sockets away meanwhile; WebKit then closes them for good (NetworkRTCUDPSocketCocoa.mm: a failed listener is closed, not opened again). Against that:
//  - a silent sound while the text travels, which may keep the page running (`awake`);
//  - the other's addresses are tried again and again, whatever state the browser reports;
//  - after a sleep a second connection is built with the same certificate, name and word: the other phone takes it for the first one. It reaches the other on the same Wi-Fi, and elsewhere only if the other's router lets in what it did not ask for, since the new address is not in the text.
// The host builds it after the first has had its time (it speaks first, two would confuse the ally); the ally keeps both, as only the one the host talks to will answer. Proven in Chromium only; NOT on an iPhone: the sound, the sockets, and whether Safari takes the old name and word for a new connection.
'use strict';
class CoopError extends Error { constructor(code, message) { super(message); this.name = 'CoopError'; this.code = code; } }

/** The texts: bytes <-> letters and digits, and the search in a longer text. */
const CoopText = (() => {
  const LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', MARK = 'COOP5', FORMAT = '1', KINDS = { I: 'invite', A: 'answer' }, BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', DAY0 = Date.UTC(2026, 0, 1), BITS = Math.log2(62);
  const bad = (code, message) => { throw new CoopError(code, message); };
  const crc = bytes => { let c = -1; for (const b of bytes) { c ^= b; for (let i = 0; i < 8; i++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; };
  const letters = bytes => { let n = 0n, s = ''; for (const b of bytes) n = n << 8n | BigInt(b); for (let i = Math.ceil(bytes.length * 8 / BITS); i--; n /= 62n) s = LETTERS[Number(n % 62n)] + s; return s; };
  const bytes = s => { let n = 0n; for (const c of s) n = n * 62n + BigInt(LETTERS.indexOf(c)); const b = new Uint8Array(Math.floor(s.length * BITS / 8)); for (let i = b.length; i--; n >>= 8n) b[i] = Number(n & 255n); return n ? null : b; };
  /** Name and word of the connection: four letters are three bytes. */
  const word = (out, s) => { if (s.length % 4 || s.length > 124) { out.push(s.length); for (const c of s) out.push(c.charCodeAt(0)); return; } out.push(128 | s.length); for (let i = 0; i < s.length; i += 4) { const n = [0, 1, 2, 3].reduce((n, j) => n << 6 | BASE64.indexOf(s[i + j]), 0); out.push(n >> 16, n >> 8 & 255, n & 255); } };
  const v6 = s => { const [a, b, more] = s.split('::'), part = p => p ? p.split(':').map(h => /^[0-9a-f]{1,4}$/i.test(h) ? parseInt(h, 16) : NaN) : []; if (more !== undefined) return null; const l = part(a), r = part(b), h = b === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill(0), ...r]; return h.length === 8 && !h.some(isNaN) ? h : null; };
  const address = c => {
    const m = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i.exec(c.host); if (m) return [0, m.slice(1).join('').match(/../g).map(h => parseInt(h, 16))];
    if (/^\d+(\.\d+){3}$/.test(c.host)) { const b = c.host.split('.').map(Number); return b[0] === 127 || b[0] === 169 || b.some(n => n > 255) ? null : [1, b]; }
    if (c.host.includes(':')) { const h = v6(c.host); return !h || h[0] >> 6 === 0x3FA || h.slice(0, 7).every(n => !n) ? null : [2, h.flatMap(n => [n >> 8, n & 255])]; }
    return null;
  };
  /** `d`: { kind, version, made (ms, invite) | id (of the invite, answer), ufrag, pwd, print (32 bytes), ways: [{ host, port, far }] }. */
  function write(d) {
    const out = [d.version >> 8, d.version & 255], n = d.kind === 'invite' ? Math.floor((d.made - DAY0) / 60000) : d.id; out.push(n >> 16 & 255, n >> 8 & 255, n & 255); word(out, d.ufrag); word(out, d.pwd); out.push(...d.print);
    let ways = 0; for (const w of d.ways) { const a = address(w); if (!a || ways++ >= 8) continue; out.push(a[0] | (w.far ? 4 : 0), w.port >> 8, w.port & 255, ...a[1]); }
    const k = d.kind === 'invite' ? 'I' : 'A', id = crc([k.charCodeAt(0), ...out]) & 0xFFFFFF, body = letters([...out, id >> 16, id >> 8 & 255, id & 255]); return { id, ways, text: MARK + k + FORMAT + LETTERS[Math.floor(body.length / 62)] + LETTERS[body.length % 62] + body };
  }
  /** The first whole text of ours in `text`; only what was checked comes out, nothing of it is used as it stands. */
  function read(text, kind, version) {
    if (typeof text !== 'string' || !text.trim()) bad('empty', 'Nothing was pasted.');
    const s = text.slice(0, 200000).replace(/[^0-9A-Za-z]/g, ''); let other, cut, wrong;
    for (let at = s.indexOf(MARK), n = 0; at >= 0 && n < 50; at = s.indexOf(MARK, at + 1), n++) {
      const k = s[at + 5], from = at + 9, length = LETTERS.indexOf(s[at + 7]) * 62 + LETTERS.indexOf(s[at + 8]); if (!KINDS[k]) continue; if (s[at + 6] !== FORMAT) { other = true; continue; }
      const b = from + length <= s.length && length > 60 && length < 1000 ? bytes(s.slice(from, from + length)) : null, end = b ? b.length - 3 : 0, id = b && crc([k.charCodeAt(0), ...b.subarray(0, end)]) & 0xFFFFFF; if (!b || id !== (b[end] << 16 | b[end + 1] << 8 | b[end + 2])) { cut = true; continue; }
      const d = take(b, end, KINDS[k], id); if (!d) { cut = true; continue; } if (d.version !== version) { other = true; continue; } if (d.kind !== kind) { wrong = true; continue; } return d;
    }
    if (wrong) kind === 'invite' ? bad('kind', 'This is an answer. An invite belongs here.') : bad('kind', 'This is an invite. The answer to it belongs here.');
    if (other) bad('version', 'Made by another version of the game. Both need the same one.'); if (cut) bad('broken', 'A part of the text is missing or changed. Copy the whole message.');
    bad('none', kind === 'invite' ? 'There is no invite in this text.' : 'There is no answer in this text.');
  }
  function take(b, end, kind, id) {
    let i = 5; const n = b[2] << 16 | b[3] << 8 | b[4], d = { kind, id, version: b[0] << 8 | b[1], ways: [] }; if (kind === 'invite') d.made = DAY0 + n * 60000; else d.to = n;
    const word = () => { const h = b[i++], length = h & 127; let s = ''; if (h & 128) for (let j = 0; j < length; j += 4, i += 3) { const n = b[i] << 16 | b[i + 1] << 8 | b[i + 2]; for (const k of [18, 12, 6, 0]) s += BASE64[n >> k & 63]; } else for (let j = 0; j < length; j++) s += String.fromCharCode(b[i++]); return s; };
    d.ufrag = word(); d.pwd = word(); d.print = b.slice(i, i += 32); if (i > end || !/^[A-Za-z0-9+/]{4,124}$/.test(d.ufrag) || !/^[A-Za-z0-9+/]{22,124}$/.test(d.pwd)) return null;
    while (i < end) { const h = b[i], port = b[i + 1] << 8 | b[i + 2], long = (h & 3) === 1 ? 4 : 16, a = Array.from(b.subarray(i + 3, i += 3 + long)); if (h > 7 || (h & 3) === 3 || i > end || !port || d.ways.length >= 8) return null; const x = a.map(n => n.toString(16).padStart(2, '0')).join(''); d.ways.push({ port, far: !!(h & 4), host: long === 4 ? a.join('.') : h & 2 ? x.match(/..../g).join(':') : x.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-') + '.local' }); }
    return d;
  }
  return { write, read, crc };
})();

class CoopLink {
  /** What comes before somebody listens is kept for them. */
  get onmessage() { return this.listener; }
  set onmessage(f) { this.listener = f; while (f && this.early.length && this.listener === f) this.hand(this.early.shift()); }
  hand(b) { try { this.listener(b); } catch (e) { setTimeout(() => { throw e; }); } }
  constructor({ version = 0, stun = CoopLink.STUN, awake = true } = {}) { this.early = []; Object.assign(this, { version, stun, awake, state: 'new', rtt: 0, slept: 0, onmessage: null, onstate: null, kept: null, peers: [], line: null, theirs: null, host: false, rebuilt: false, since: 0, heard: 0, said: 0, nudged: 0, busy: false }); }
  /** Goes on with an invite or an answer made before the page was started anew. `kept` = `link.kept` from then (put it into IndexedDB as it is). */
  static from(kept, options) { const l = new CoopLink(options); l.kept = kept; l.host = kept.host; l.theirs = kept.theirs; l.slept = (Date.now() - kept.made) / 1000; l.since = Date.now(); l.watch(); l.set('waiting'); if (l.theirs) l.rebuild(); return l; }
  static read(text, kind, version = 0) { const d = CoopText.read(text, kind, version); if (kind === 'invite') { if (CoopLink.mine.has(d.id)) throw new CoopError('own', 'This is your own invite. Send it to the other player.'); if (Date.now() - d.made > CoopLink.OLD) throw new CoopError('old', 'This invite is too old. Ask for a new one.'); } return d; }

  async invite() {
    this.ask('new'); return this.once(async () => { this.host = true; const p = await this.first(null), made = Date.now(), { text, id } = CoopText.write({ kind: 'invite', version: this.version, made, ...p.own }); CoopLink.mine.add(id); this.keep(p, id, made); this.watch(); this.set('waiting'); return text; });
  }
  async answer(text) {
    if (this.host || !['new', 'waiting'].includes(this.state)) this.ask(); const theirs = CoopLink.read(text, 'invite', this.version);
    return this.once(async () => { this.drop(); this.slept = 0; this.theirs = null; const p = await this.first(theirs), { text, id } = CoopText.write({ kind: 'answer', version: this.version, id: theirs.id, ...p.own }); this.theirs = theirs; this.keep(p, id, Date.now()); this.since = Date.now(); this.watch(); this.set('waiting'); return text; });
  }
  async accept(text) {
    if (!this.host || this.state !== 'waiting' || !this.kept) this.ask(); const d = CoopLink.read(text, 'answer', this.version); if (d.to !== this.kept.id) throw new CoopError('other', 'This answer belongs to another invite.');
    if (this.theirs) { if (this.theirs.id === d.id) return; throw new CoopError('state', 'An answer was already taken.'); }
    return this.once(async () => { this.theirs = this.kept.theirs = d; this.since = Date.now(); const p = this.peers[0]; try { if (!p) throw 0; await p.pc.setRemoteDescription({ type: 'answer', sdp: CoopLink.sdp(d, 'passive') }); await this.nudge(true); } catch { await this.rebuild(); } });
  }
  send(bytes) { if (!this.line || !(bytes instanceof Uint8Array) || bytes.length > CoopLink.MOST) return false; const b = new Uint8Array(bytes.length + 1); b[0] = 1; b.set(bytes, 1); return this.put(b); }
  close() { if (this.over()) return; this.put(Uint8Array.of(0, 3)); this.end('closed', 'own', 'You left.'); }

  // ---- inside
  ask(state) { if (this.busy || this.state !== state) throw new CoopError('state', this.over() ? 'This connection is over. Make a new one.' : 'Not possible now.'); }
  over() { return this.state === 'closed' || this.state === 'failed'; }
  /** One thing at a time. The sound starts at once, as only a tap may start it. */
  async once(work) {
    if (this.busy) this.ask(); if (typeof RTCPeerConnection === 'undefined') throw new CoopError('support', 'This browser cannot connect two phones.'); this.busy = true; this.hum();
    try { const r = await work(); if (this.over()) throw new CoopError('state', 'This connection is over. Make a new one.'); return r; } catch (e) { if (this.state === 'new') { this.drop(); this.hush(); this.host = false; } throw e instanceof CoopError ? e : new CoopError('support', 'The phones cannot be connected here (' + (e?.message || e) + ').'); } finally { this.busy = false; }
  }
  set(state, info) { if (this.state === state || this.over()) return; this.state = state; if (state !== 'waiting') this.hush(); try { this.onstate?.(state, info); } catch (e) { setTimeout(() => { throw e; }); } }
  end(state, code, message) { if (this.over()) return; clearInterval(this.timer); if (this.wake) for (const [o, n] of CoopLink.WAKES) globalThis[o]?.removeEventListener(n, this.wake); setTimeout(() => this.drop(), 300); this.line = null; this.set(state, { code, message }); }
  drop() { for (const p of this.peers.splice(0)) CoopLink.shut(p); }
  static shut(p) { p.dc.onopen = p.dc.onmessage = p.dc.onclose = p.pc.onconnectionstatechange = null; try { p.pc.close(); } catch { } }
  keep(p, id, made) { this.kept = { host: this.host, cert: p.cert, ufrag: p.own.ufrag, pwd: p.own.pwd, id, made, theirs: this.theirs }; }

  peer(cert) {
    const pc = new RTCPeerConnection({ iceServers: this.stun ? [{ urls: this.stun }] : [], certificates: [cert] }), dc = pc.createDataChannel('c', { negotiated: true, id: 0, ordered: true }), p = { pc, dc, cert }; dc.binaryType = 'arraybuffer';
    dc.onopen = () => this.opened(p); dc.onclose = () => { if (this.line === p) this.end('failed', 'lost', 'The connection is lost.'); }; dc.onmessage = m => { if (this.line === p) this.take(m.data); }; pc.onconnectionstatechange = () => { if (!this.over() && this.state !== 'new') this.nudge(); }; this.peers.push(p); return p;
  }
  /** A new connection with everything for the text in `own`. */
  async first(theirs) {
    const cert = await RTCPeerConnection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256' }), p = this.peer(cert), { pc } = p, found = []; let far = 0, done; const all = new Promise(r => done = r);
    pc.onicecandidate = e => { if (!e.candidate?.candidate) return done(); found.push(e.candidate.candidate); if (/ typ srflx/.test(e.candidate.candidate)) { clearTimeout(far); far = setTimeout(done, 700); } }; const most = setTimeout(done, 4000);
    await this.describe(p, theirs); await all; clearTimeout(far); clearTimeout(most); pc.onicecandidate = null;
    const sdp = pc.localDescription.sdp, one = r => r.exec(sdp)?.[1] || '', print = one(/^a=fingerprint:sha-256 (.*?)\r?$/mi).split(':').map(h => parseInt(h, 16)), ways = new Map(); if (print.length !== 32) throw Error('no fingerprint');
    for (const l of [...found, ...(sdp.match(/^a=candidate:.*$/gm) || [])]) { const m = /candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/i.exec(l); if (m && +m[2]) ways.set(m[1] + ' ' + m[2], { host: m[1], port: +m[2], far: m[3] === 'srflx' }); }
    if (!ways.size) throw new CoopError('support', 'This phone is not in any network.'); p.own = { ufrag: one(/^a=ice-ufrag:(.*?)\r?$/m), pwd: one(/^a=ice-pwd:(.*?)\r?$/m), print, ways: [...ways.values()] }; return p;
  }
  /** `as`: old name and word for a connection that replaces a sleeping one. */
  async describe({ pc }, theirs, as) {
    if (theirs) await pc.setRemoteDescription({ type: 'offer', sdp: CoopLink.sdp(theirs, 'active') }); let { type, sdp } = theirs ? await pc.createAnswer() : await pc.createOffer();
    if (as) sdp = sdp.replace(/^a=ice-ufrag:.*$/m, () => 'a=ice-ufrag:' + as.ufrag).replace(/^a=ice-pwd:.*$/m, () => 'a=ice-pwd:' + as.pwd); await pc.setLocalDescription({ type, sdp });
  }
  /** The host speaks first in DTLS, so that of two connections of the ally only the one it reached answers. */
  static sdp(d, setup) {
    const print = Array.from(d.print, n => n.toString(16).padStart(2, '0').toUpperCase()).join(':'); return ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=ice-ufrag:' + d.ufrag, 'a=ice-pwd:' + d.pwd, 'a=fingerprint:sha-256 ' + print, 'a=setup:' + setup, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ...CoopLink.ways(d).map(w => 'a=' + w), ''].join('\r\n');
  }
  static ways(d) { return d.ways.map((w, i) => `candidate:${i + 1} 1 udp ${(w.far ? 100 : 126) * 16777216 + (65535 - i) * 256 + 255} ${w.host} ${w.port} typ ${w.far ? 'srflx raddr 0.0.0.0 rport 0' : 'host'}`); }
  /** The browser forgets addresses that gave no answer for a while; naming them again makes it knock again, whatever it thinks of the connection. */
  async nudge(now) { const t = Date.now(); if (!this.theirs || !now && t - this.nudged < 1900) return; this.nudged = t; const ways = CoopLink.ways(this.theirs); for (const { pc } of [...this.peers]) if (pc.remoteDescription && !['connected', 'completed', 'closed'].includes(pc.iceConnectionState)) for (const candidate of ways) try { await pc.addIceCandidate({ candidate, sdpMid: '0', sdpMLineIndex: 0 }); } catch { } }
  /** The same connection on new sockets, see above. */
  async rebuild() {
    const k = this.kept; if (!k || this.over() || !this.theirs) return; this.rebuilt = true; const old = this.host ? this.peers.splice(0) : this.peers.splice(1); old.forEach(CoopLink.shut); let p;
    try { p = this.peer(k.cert); await this.describe(p, this.host ? null : this.theirs, k); if (this.host) await p.pc.setRemoteDescription({ type: 'answer', sdp: CoopLink.sdp(this.theirs, 'passive') }); await this.nudge(true); } catch { this.peers = this.peers.filter(q => q !== p); if (p) CoopLink.shut(p); if (this.host) this.end('failed', 'sleep', CoopLink.SLEPT); }
  }

  opened(p) { if (this.line || this.over()) return; this.line = p; for (const q of this.peers.filter(q => q !== p)) CoopLink.shut(q); this.peers = [p]; this.heard = Date.now(); this.ping(); this.set('open'); }
  put(b) { const { dc } = this.line || {}; if (dc?.readyState !== 'open' || dc.bufferedAmount > 4e6) return false; try { dc.send(b); this.said = Date.now(); return true; } catch { return false; } }
  ping() { const b = new Uint8Array(6); b[1] = 1; new DataView(b.buffer).setUint32(2, Date.now() % 4294967296); this.put(b); }
  take(data) {
    if (!(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength > CoopLink.MOST + 1 || this.over()) return; const b = new Uint8Array(data); this.heard = Date.now(); if (this.state === 'quiet') this.set('open');
    if (b[0] === 1) { const m = b.subarray(1); if (this.listener) this.hand(m); else if (this.early.length < 64) this.early.push(m); return; } if (b[0]) return;
    if (b[1] === 1 && b.length === 6) { const r = b.slice(); r[1] = 2; this.put(r); } else if (b[1] === 2 && b.length === 6) { const ms = (Date.now() % 4294967296) - new DataView(b.buffer).getUint32(2); if (ms >= 0 && ms < 60000) this.rtt = this.rtt ? this.rtt * .7 + ms * .3 : ms; } else if (b[1] === 3) this.end('closed', 'left', 'The other player has left.');
  }

  watch() { if (this.timer) return; this.last = Date.now(); this.timer = setInterval(() => this.tick(), 500); this.wake = () => this.tick(); for (const [o, n] of CoopLink.WAKES) globalThis[o]?.addEventListener(n, this.wake); }
  tick() {
    const t = Date.now(), gap = t - this.last; this.last = t; if (this.over()) return;
    if (gap > 3000) { this.slept += gap / 1000; if (this.since) this.since += gap; this.heard += gap; this.nudged = 0; if (!this.line && !this.host && !this.busy) this.rebuild(); } // one's own sleep is not the other's silence
    if (this.line) { const quiet = t - this.heard; if (this.line.pc.connectionState === 'closed') return this.end('failed', 'lost', 'The connection is lost.'); if (t - this.said > 900) this.ping(); if (quiet > CoopLink.QUIET) { this.set('quiet'); this.nudge(); } if (quiet > CoopLink.LOST) this.end('failed', 'lost', 'The connection is lost.'); return; }
    if (this.busy) return; if (t - this.kept.made > CoopLink.OLD + 600000) return this.end('failed', 'old', 'This invite is too old. Make a new one.'); if (!this.theirs) return; this.nudge();
    if (this.host) { const s = (t - this.since) / 1000; if (!this.rebuilt && this.slept && s > 8) { this.since = t; this.rebuild(); } else if (s > 25) this.end('failed', this.slept ? 'sleep' : 'way', this.slept ? CoopLink.SLEPT : 'No way was found between the two phones. The same Wi-Fi helps.'); }
  }

  hum() {
    if (!this.awake || this.sound || typeof Audio === 'undefined') return; const n = 8000, v = new DataView(new ArrayBuffer(44 + n * 2)), w = (at, s) => { for (let i = 0; i < 4; i++) v.setUint8(at + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, n, true); v.setUint32(28, n * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true); for (let i = 0; i < n; i += 80) v.setInt16(44 + i * 2, 1, true);
    const url = URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' })), a = this.sound = new Audio(url); a.loop = true; a.url = url; a.play()?.catch(() => { });
  }
  hush() { const a = this.sound; if (!a) return; this.sound = null; a.pause(); a.removeAttribute('src'); URL.revokeObjectURL(a.url); }
}
CoopLink.STUN = 'stun:stun.l.google.com:19302'; // the only outside server: tells a phone its own address in the internet
CoopLink.OLD = 30 * 60000; CoopLink.QUIET = 7000; CoopLink.LOST = 120000; CoopLink.MOST = 16384; CoopLink.mine = new Set(); CoopLink.WAKES = [['document', 'visibilitychange'], ['document', 'resume'], ['window', 'pageshow'], ['window', 'online']];
CoopLink.SLEPT = 'The phone put the game to sleep and the connection was lost. Make a new invite and come back quickly.';
if (typeof module !== 'undefined') module.exports = { CoopLink, CoopError, CoopText };
