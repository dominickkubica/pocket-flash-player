// The sounds of the player's own game file, played by the original's rules (sound.MaxSound, sound.BGM): effects at full strength, each at most five times at once and not again
// within a hundredth of a second (or the gap it is given), music at 0.4, faded out over a second before another tune starts. Two switches, kept in the profile.
'use strict';
class Sound {
  /** `context`: the output; the page's own unless a test gives one. `profile`: keeps the switches `sound` and `music`. */
  constructor(game, profile = null, context = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })) {
    this.context = context; this.profile = profile; this.buffers = new Map(); this.voices = new Set(); this.count = new Map(); this.next = new Map(); this.tune = null; this.wish = null;
    // Many sounds at once add up to more than the output can hold. The original cuts them off hard, which crackles; this holds them down softly.
    const soft = context.createDynamicsCompressor(); soft.threshold.value = -3; soft.knee.value = 0; soft.ratio.value = 20; soft.attack.value = .001; soft.release.value = .08; const even = context.createGain(); even.gain.value = 10 ** (-1.71 / 20); soft.connect(even); even.connect(context.destination);
    this.effects = context.createGain(); this.effects.connect(soft); this.loud = context.createGain(); this.loud.connect(soft);
    this.ids = new Map(game.names); this.list = new Map(Sound.list(game).map(s => [s.id, s])); this.on = profile?.sound ?? true; this.playing = profile?.music ?? true; this.set(); this.watch(); this.ready = this.load();
  }
  /** Decodes all effects at the start, small ones first, so that nothing has to be made ready while playing. A tune is decoded when it is wanted: three at once would take 80 MB. */
  async load() {
    const tunes = new Set(Sound.TUNES.map(n => this.ids.get(n))); for (const s of [...this.list.values()].filter(s => !tunes.has(s.id)).sort((a, b) => a.data.length - b.data.length)) try { this.buffers.set(s.id, await Sound.decode(s, this.context.sampleRate)); } catch (e) { console.warn('sound ' + s.id + ': ' + e.message); }
  }
  set() { this.effects.gain.value = this.on ? 1 : 0; this.loud.gain.value = this.playing ? Sound.MUSIC : 0; }
  toggle() { this.on = !this.on; if (!this.on) for (const s of [...this.voices]) try { s.stop(); } catch { } this.set(); if (this.profile) { this.profile.sound = this.on; this.profile.save?.(); } return this.on; }
  /** The tune runs on unheard while it is switched off, as in the original. */
  toggleMusic() { this.playing = !this.playing; this.set(); if (this.profile) { this.profile.music = this.playing; this.profile.save?.(); } return this.playing; }
  /** `name`: a name or number of the game file; `gap`: hundredths of a second before the same sound may start again. Gives whether it was started. */
  play(name, gap = 1) {
    const id = typeof name === 'string' ? this.ids.get(name) : name, b = this.buffers.get(id), c = this.context; if (!this.on || !b || c.state !== 'running') return false;
    if ((this.count.get(id) || 0) >= 5 || c.currentTime < (this.next.get(id) || 0)) return false; const s = c.createBufferSource(); s.buffer = b; s.connect(this.effects); this.count.set(id, (this.count.get(id) || 0) + 1); this.next.set(id, c.currentTime + gap / 100);
    s.onended = () => { this.voices.delete(s); this.count.set(id, this.count.get(id) - 1); s.disconnect(); }; this.voices.add(s); s.start(); return true;
  }
  /** What the rules call for by number: below 1000 one of the fixed ones, above that the sound with this number in the file. */
  cue(n) { if (n === 14) return this.play(this.profile?.game?.track === 'OnTheClock' ? 'assets.sound.Clock' : 'assets.sound.PathSwitch'); const q = Sound.CUES[n]; return n >= 1000 ? this.play(n - 1000) : q ? this.play(...q) : false; }
  /** Starts a tune that goes round without end. The one before fades out first; asked again for the same one while it plays, it starts anew, as the original does. */
  async music(name) {
    const id = this.ids.get(name), s = this.list.get(id); if (!s) return; const mine = this.wish = {}, made = this.kept?.id === id ? this.kept.b : Sound.decode(s, this.context.sampleRate);
    const old = this.tune; if (old) { this.tune = null; const g = old.fade.gain, t = this.context.currentTime; g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + 1); try { old.source.stop(t + 1); } catch { } old.source.onended = () => old.fade.disconnect(); }
    let b; try { b = await made; } catch (e) { console.warn('music: ' + e.message); return; } if (this.wish !== mine) return; this.kept = { id, b };
    const fade = this.context.createGain(), source = this.context.createBufferSource(); fade.connect(this.loud); source.buffer = b; source.loop = true; source.connect(fade); source.start(old ? Math.max(this.context.currentTime, old.end = this.context.currentTime + 1) : 0); this.tune = { source, fade, name };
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
Sound.MUSIC = .4; Sound.TUNES = ['Jazz', 'MainTheme', 'Volcano'].map(n => 'assets.music.' + n);
/** By the number the rules use (Sound::code): name and gap. The path switch has its own sound for each track and comes by name. */
Sound.CUES = [, ...[1, 2, 3, 4].map(n => ['assets.sounds.Pop' + n]), ['assets.sound.CeramicBloonHit'], ['assets.sound.FrozenBloonHit'], ['assets.sound.MetalBloonHit'], ...[1, 2, 3].map(n => ['assets.sound.MoabDamage' + n, 25]),
  ['assets.sound.MoabDestroyedShort'], ['assets.sound.MoabDestroyedMed'], ['assets.sound.MoabDestroyedBig'], ['assets.sound.PathSwitch'], ['assets.sounds.Place'], ['assets.sounds.Sell'], ['assets.sounds.Upgrade']];
