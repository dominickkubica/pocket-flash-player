// The sounds of the player's own game file, played by the original's rules: everything at half strength, the music at 0.3 of that, two switches.
// Buttons of the original make no sound. Which sound belongs to what: Sound.CUES (sim/INTERFACE.md, part 5, kind 1) and Sound.CLIPS.
'use strict';
class Sound {
  /** `context`: the output; the page's own unless a test gives one. */
  constructor(game, context = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })) {
    this.context = context; this.buffers = new Map(); this.voices = new Set(); this.last = new Map(); this.mute = this.quiet = false; this.music = null;
    // Many pops at once add up to more than the output can hold. The original cuts them off hard, which crackles; this holds them down softly.
    const soft = this.soft = context.createDynamicsCompressor(); soft.threshold.value = -3; soft.knee.value = 0; soft.ratio.value = 20; soft.attack.value = .001; soft.release.value = .08; /* the browser makes everything after it louder by (3 dB - 3/20) * .6; taken back */ const even = context.createGain(); even.gain.value = 10 ** (-1.71 / 20); soft.connect(even); even.connect(context.destination);
    this.effects = context.createGain(); this.effects.gain.value = Sound.HALF; this.effects.connect(soft); this.tune = context.createGain(); this.tune.gain.value = 0; this.tune.connect(soft);
    this.ready = this.load(game);
  }
  /** Decodes all at the start, so that nothing has to be made ready while playing. Small ones first. */
  async load(game) {
    const names = new Map([...game.names].map(([n, i]) => [i, n])), all = Sound.list(game).map(s => ({ ...s, name: names.get(s.id) || s.id })).sort((a, b) => a.data.length - b.data.length);
    for (const s of all) try { const b = await Sound.decode(s, s.name === Sound.MUSIC ? s.rate : this.context.sampleRate); this.buffers.set(s.name, b); this.buffers.set(s.id, b); if (s.name === Sound.MUSIC) this.start(); } catch (e) { console.warn('sound ' + s.name + ': ' + e.message); }
  }
  /** The two switches. Without sound there is no music either; the music runs on unheard, as in the original. */
  set(mute, quiet) { this.mute = !!mute; this.quiet = !!quiet; this.effects.gain.value = mute ? 0 : Sound.HALF; this.tune.gain.value = mute || quiet ? 0 : Sound.HALF * .3; this.start(); }
  /** The music starts when it is first wanted and then never ends. */
  start() { const b = this.buffers.get(Sound.MUSIC); if (this.music || !b || this.quiet || !this.wanted) return; const s = this.music = this.context.createBufferSource(); s.buffer = b; s.loop = true; s.connect(this.tune); s.start(); }
  /** The main menu is there: from now on there is music. */
  begin() { this.wanted = true; this.start(); }
  /** `name`: a name or number of the game file. Flash plays 32 sounds at a time, one of them the music, and drops what comes on top. */
  play(name) {
    const b = this.buffers.get(name), c = this.context; if (this.mute || !b || c.state !== 'running' || this.voices.size >= Sound.VOICES) return false;
    const s = c.createBufferSource(); s.buffer = b; s.connect(this.effects); s.onended = () => { this.voices.delete(s); s.disconnect(); }; this.voices.add(s); s.start(); return true;
  }
  /** What the rules call for by number. */
  cue(n) {
    // These three sit on a small clip that needs two steps to come round, so they cannot follow faster.
    if (n >= 5 && n <= 7) { const t = this.context.currentTime; if (t - (this.last.get(n) ?? -1) < .05) return false; this.last.set(n, t); } return this.play(Sound.CUES[n]);
  }
  /** Phones let sound out only after a touch, and stop it when the page is left or a call comes. Call this from every touch. */
  wake() {
    const c = this.context, now = performance.now(); if (document.hidden || c.state === 'closed') return; const stuck = c.state === 'running' && c.currentTime === this.seen && now - this.seenAt > 500; this.seen = c.currentTime; this.seenAt = now;
    // After a break the output sometimes says it runs while its clock stands still.
    if (stuck) c.suspend().then(() => c.resume()).catch(() => { }); else if (c.state !== 'running') c.resume().catch(() => { });
  }
  /** Listens for touches and for the page going away and coming back. */
  watch(page = window) {
    for (const n of ['touchend', 'pointerup', 'pointerdown', 'click', 'keydown']) page.addEventListener(n, () => this.wake(), { capture: true, passive: true });
    const turn = () => { if (this.context.state !== 'closed') (document.hidden ? this.context.suspend() : this.context.resume()).catch(() => { }); }; document.addEventListener('visibilitychange', turn); page.addEventListener('pageshow', turn);
  }

  // ---- reading ----
  /** All sounds of the file: number, samples a second, channels, length in samples, samples to leave out at the start, MP3 data. */
  static list(game) { const b = game.bytes, u16 = Swf.u16, out = []; for (const t of Swf.tags(b)) if (t.c === 14 && b[t.p + 2] >> 4 === 2) out.push({ id: u16(b, t.p), rate: 5512.5 * 2 ** (b[t.p + 2] >> 2 & 3), channels: (b[t.p + 2] & 1) + 1, length: b[t.p + 3] | b[t.p + 4] << 8 | b[t.p + 5] << 16, skip: u16(b, t.p + 7), data: b.subarray(t.p + 9, t.e) }); return out; }
  /** Samples in the MP3 data, counted from the headers of its frames. */
  static samples(d) {
    const RATES = [44100, 48000, 32000], K1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], K2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]; let p = 0, n = 0;
    while (p + 4 <= d.length && d[p] === 255 && (d[p + 1] & 0xe6) === 0xe2) { const v = d[p + 1] >> 3 & 3, one = v === 3, rate = RATES[d[p + 2] >> 2 & 3] / (one ? 1 : v === 2 ? 2 : 4), kbit = (one ? K1 : K2)[d[p + 2] >> 4], per = one ? 1152 : 576, size = Math.floor(per / 8 * kbit * 1000 / rate) + (d[p + 2] >> 1 & 1); if (!size || p + size > d.length) break; p += size; n += per; } return n;
  }
  /** Cuts out exactly the part the file names, so that the music goes round without a gap. */
  static async decode(s, wish) {
    const at = async rate => { const c = new OfflineAudioContext(s.channels, 1, rate); return [c, await c.decodeAudioData(s.data.slice().buffer)]; }, [c, raw] = await at(wish).catch(() => at(44100)), k = Math.min(s.channels, raw.numberOfChannels), q = raw.sampleRate / s.rate;
    // Some browsers leave out the decoder's own delay at the start. What is missing from the full length tells how much.
    const skip = Math.round(Math.max(0, s.skip - Math.max(0, Sound.samples(s.data) - Math.round(raw.length / q))) * q), length = Math.max(1, Math.round(s.length * q)), out = c.createBuffer(k, length, raw.sampleRate); for (let i = 0; i < k; i++) out.copyToChannel(raw.getChannelData(i).subarray(skip, skip + length), i); return out;
  }
}
Sound.HALF = .5; Sound.VOICES = 31; Sound.MUSIC = 'Btd4Music';
/** By the number the rules use. */
Sound.CUES = [, 'Pop1', 'Pop2', 'Pop3', 'Pop4', 'splat', 'metalclink', 2389, 'CeramicSnd', 'ZeppHitSnd', 'ZeppSmash', 'BombSnd', 'FireRingSnd', 'IceSnd', 'PineSnd', 'TornadoSnd', 'TowerPlaceSnd', 'SelltowerSnd', 'RankUpSnd'];
/** Sounds that lie on the timeline of a clip: by the number of the bullet's clip in the rules' list, and the monkey storm. */
Sound.CLIPS = { 6: 636, 13: 'splat' }; Sound.STORM = 2117;
