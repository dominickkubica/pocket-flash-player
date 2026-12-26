// Sound of both games: reads the sounds from the player's own game file and plays them with the original's rules.
// SOUND.md lists every sound, what raises it and how the page has to call this. Needs swf.js.
'use strict';
const Sound = (() => {
  // Shortest pause between two starts in ms (the next one must come later than this), volume, how often it plays.
  const SFX = {
    bang1: [500, 0.6], bang2: [500, 0.7], bang3: [500, 0.8], bang5: [500, 1], bang6: [500, 1],
    bPlace: [200, 0.4], bSell: [200, 0.8], bBuilt: [200, 0.7], mining: [500, 0.2],
    laser1: [100, 0.8], laser2: [100, 0.8], laser4: [50, 0.5, 20], THEL: [250, 1],
    missile1: [100, 0.9], missile2: [100, 0.9], shipAlert: [50, 1],
    buttonClick: [100, 0.5], buttonOver: [100, 0.4], success: [500, 0.8], fail: [500, 0.8],
  };
  const MUSIC = ['music_backing', 'music_tension1', 'music_tension2'], BACKING = 0, SHIPS = 1, BATTLE = 2;
  // Numbers of sim/src/sound.rs.
  const CUES = [, 'bang1', 'bang2', 'bang3', 'bang5', 'bang6', 'bPlace', 'bSell', 'bBuilt', 'mining', 'laser1', 'laser2', 'missile1', 'missile2', 'shipAlert'];
  const FIRE = 32, SPAWN = 33, CALM = 34, PLASMA_ON = 40, PLASMA_OFF = 41, BEAM_ON = 42, BEAM_OFF = 43, WON = 50, LOST = 51;
  // Flash plays 32 sounds at a time and drops what comes on top. The music takes three.
  const VOICES = 32 - MUSIC.length, PLASMA = -1, SILENT = { stop() {} };

  /** The sounds of an unpacked game file by name: rate, channels, length in samples, samples to skip at the start, MP3 data. */
  function list(b) {
    const { tags, u16 } = Swf, names = new Map(), found = new Map();
    for (const t of tags(b)) if (t.c === 56) for (let p = t.p + 2, n = u16(b, t.p); n--;) { const id = u16(b, p); let s = ''; for (p += 2; b[p]; p++) s += String.fromCharCode(b[p]); p++; names.set(id, s); }
    for (const t of tags(b)) {
      const name = t.c === 14 && names.get(u16(b, t.p)); if (!name) continue;
      const f = b[t.p + 2]; if (f >> 4 !== 2) throw Error(`sound ${name} is not MP3`);
      found.set(name, { rate: 5512.5 * 2 ** (f >> 2 & 3), channels: (f & 1) + 1, length: b[t.p + 3] | b[t.p + 4] << 8 | b[t.p + 5] << 16, skip: u16(b, t.p + 7), data: b.subarray(t.p + 9, t.e) });
    }
    return found;
  }

  /** Samples in the MP3 data, counted from the headers of its frames. */
  function samplesIn(d) {
    const RATES = [44100, 48000, 32000], K1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], K2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
    let p = 0, n = 0;
    while (p + 4 <= d.length && d[p] === 255 && (d[p + 1] & 0xe6) === 0xe2) {
      const v = d[p + 1] >> 3 & 3, one = v === 3, rate = RATES[d[p + 2] >> 2 & 3] / (one ? 1 : v === 2 ? 2 : 4), kbit = (one ? K1 : K2)[d[p + 2] >> 4], per = one ? 1152 : 576;
      const size = Math.floor(per / 8 * kbit * 1000 / rate) + (d[p + 2] >> 1 & 1); if (!size || p + size > d.length) break; p += size; n += per;
    }
    return n;
  }

  /** Decodes at the sound's own rate, which takes a fraction of the memory, and cuts out exactly the part the game file names. */
  async function decode(s) {
    const at = async rate => { const c = new OfflineAudioContext(s.channels, 1, rate); return [c, await c.decodeAudioData(s.data.slice().buffer)]; };
    // Old iPhones refuse low rates.
    const [c, raw] = await at(s.rate).catch(() => at(44100)), k = Math.min(s.channels, raw.numberOfChannels), q = raw.sampleRate / s.rate;
    // Some browsers leave out the decoder's own delay at the start. What is missing from the full length tells how much.
    const skip = Math.round(Math.max(0, s.skip - Math.max(0, samplesIn(s.data) - Math.round(raw.length / q))) * q), length = Math.round(s.length * q), out = c.createBuffer(k, length, raw.sampleRate);
    for (let i = 0; i < k; i++) out.copyToChannel(raw.getChannelData(i).subarray(skip, skip + length), i);
    return out;
  }

  class Player {
    /** `buffers`: Map of name to AudioBuffer. `context`: the audio output; the page's own unless a test gives one. */
    constructor(buffers, context = new (window.AudioContext || window.webkitAudioContext)()) {
      this.buffers = buffers; this.context = context;
      this.last = {}; this.held = new Map(); this.voices = new Set(); this.gains = new Map();
      // The level each piece of music is heading for, and where it is now.
      this.goal = [0, 0, 0]; this.level = [0, 0, 0]; this.mode = 'menu'; this.fired = 0; this.before = null;
      this.volume = 75; this.musicOn = true; this.unmuted = 75;
      const start = context.currentTime;
      this.music = MUSIC.map(n => {
        const s = context.createBufferSource(), g = context.createGain(); s.buffer = buffers.get(n); s.loop = true; g.gain.value = 0; s.connect(g); g.connect(context.destination); s.start(start); return g;
      });
    }

    // ---- what the page calls ----

    /** Once for each of the game's 40 pictures a second, in menus too. `cues`: what the rules raised in it. `now`: ms, always from the same clock. */
    frame(cues, now = performance.now()) {
      this.now = now;
      if (this.mode === 'play') { if (this.fired > 0) this.fired--; else { this.goal[BATTLE] = 0; this.goal[BACKING] = 30; } }
      else if (this.mode === 'over') this.goal[BATTLE] = this.goal[SHIPS] = 0;
      if (cues) for (let i = 0; i < cues.length; i++) this.cue(cues[i] & 255, cues[i] >>> 8);
      this.fade();
    }
    /** The same, straight from the rules' memory. */
    step(sim, now) {
      const n = sim.cue_count(); this.frame(n ? new Uint32Array(sim.memory.buffer, sim.cues(), n) : null, now); if (n) sim.clear_cues();
    }
    /** A button: 'buttonOver' or 'buttonClick'. */
    button(name, now = performance.now()) { this.now = now; this.play(name); }
    /** The main menu comes up, at the start or after leaving a mission. */
    menu() { this.silence(); this.mode = 'menu'; this.goal = [50, 0, 0]; }
    /** A mission starts or starts again. */
    begin(now = performance.now()) { this.silence(); this.mode = 'play'; this.goal = [30, 0, 0]; this.fired = 0; this.button('buttonClick', now); }
    /** The Setup window opens or closes. */
    options(open) {
      if (open && this.mode !== 'options') { this.before = [this.mode, this.goal]; this.mode = 'options'; this.goal = [0, 50, 0]; }
      else if (!open && this.mode === 'options') [this.mode, this.goal] = this.before;
    }
    /** Everything sleeps where it is, music and held beams too, until it is let go. */
    pause(on) { this.paused = !!on; const c = this.context; if (c.state !== 'closed') (on || typeof document !== 'undefined' && document.hidden ? c.suspend() : c.resume()).catch(() => { }); }
    /** The slider, 0 to 100. */
    setVolume(v) { v = Math.trunc(v); this.volume = v < 10 ? 0 : v > 90 ? 100 : v; }
    mute() { if (this.volume > 0) { this.unmuted = this.volume; this.volume = 0; } else this.volume = this.unmuted || 40; }
    setMusic(on) { this.musicOn = !!on; }

    // ---- the original's rules ----

    cue(c, unit) {
      if (c < 32) { if (CUES[c]) this.play(CUES[c]); return; }
      const { goal } = this;
      switch (c) {
        case FIRE: this.fired = 100; goal[BATTLE] = goal[BACKING] = 100; break;
        case SPAWN: goal[SHIPS] = 100; goal[BACKING] = 60; break;
        case CALM: goal[SHIPS] = goal[BATTLE] = 0; goal[BACKING] = 30; break;
        case PLASMA_ON: this.hold(PLASMA, 'THEL'); break;
        case PLASMA_OFF: this.release(PLASMA); break;
        case BEAM_ON: this.hold(unit, 'laser4'); break;
        case BEAM_OFF: this.release(unit); break;
        case WON: case LOST:
          // The ships' beams fall silent; a plasma beam sounds on to its end.
          for (const [k, v] of this.held) if (k !== PLASMA) v.stop();
          this.goal = [0, 0, 0]; this.mode = 'over'; this.play(c === WON ? 'success' : 'fail');
      }
    }
    /** Starts a sound unless it is off or came too soon. Returns something to stop it with. */
    play(name) {
      const [gap, loud, times = 1] = SFX[name], { context, now } = this;
      // Without the check of the output everything asked for while it sleeps would start at once later.
      if (!(this.volume > 0) || !(now - (this.last[name] || 0) > gap) || context.state !== 'running') return null;
      this.last[name] = now;
      if (this.voices.size >= VOICES) return SILENT;
      const s = context.createBufferSource(), { voices } = this; s.buffer = this.buffers.get(name);
      s.connect(this.output(Math.trunc(this.volume * loud))); s.onended = () => { voices.delete(s); s.disconnect(); }; voices.add(s);
      s.loop = times > 1; s.start(); if (times > 1) s.stop(context.currentTime + s.buffer.duration * times);
      return s;
    }
    /** One gain for all sounds of the same volume. The volume stays what it was when the sound began. */
    output(volume) {
      let g = this.gains.get(volume); if (!g) { g = this.context.createGain(); g.gain.value = volume / 100; g.connect(this.context.destination); this.gains.set(volume, g); } return g;
    }
    // A held sound that has played to its end is not started again until it was let go.
    hold(key, name) { if (!this.held.has(key)) { const v = this.play(name); if (v) this.held.set(key, v); } }
    release(key) { const v = this.held.get(key); if (v) { v.stop(); this.held.delete(key); } }
    silence() { this.held.clear(); for (const s of this.voices) s.stop(); }
    /** Music moves by one percent a picture. */
    fade() {
      const top = this.musicOn ? this.volume : 0;
      for (let i = 0; i < 3; i++) { const d = this.goal[i] / 100 * top - this.level[i]; if (d >= 1 || d <= -1) this.music[i].gain.value = (this.level[i] += d > 0 ? 1 : -1) / 100; }
    }
  }

  /** iPhones start and restart sound only from a touch, and stop it when the page is left or a call comes. */
  function wake(player, page = window, doc = document) {
    const c = player.context, ok = () => { }; let seen = -1, at = 0;
    const touch = () => {
      if (doc.hidden || player.paused || c.state === 'closed') return;
      // After a break the output sometimes says it runs while its clock stands still.
      const stuck = c.state === 'running' && c.currentTime === seen && performance.now() - at > 500; seen = c.currentTime; at = performance.now();
      if (stuck) c.suspend().then(() => { if (!player.paused) return c.resume(); }).catch(ok); else if (c.state !== 'running') c.resume().catch(ok);
    };
    const turn = () => { (doc.hidden || player.paused ? c.suspend() : c.resume()).catch(ok); };
    for (const n of ['touchend', 'pointerup', 'click', 'keydown']) page.addEventListener(n, touch, { capture: true, passive: true });
    doc.addEventListener('visibilitychange', turn); page.addEventListener('pageshow', turn);
  }

  /** `b`: the unpacked game file, from Swf.unzip. */
  async function open(b) {
    const all = list(b), want = [...Object.keys(SFX), ...MUSIC], miss = want.filter(n => !all.has(n)); if (miss.length) throw Error('sounds missing: ' + miss.join(', '));
    const p = new Player(new Map(await Promise.all(want.map(async n => [n, await decode(all.get(n))])))); wake(p); p.menu(); return p;
  }
  return { open, list, decode, samplesIn, Player, wake, SFX, MUSIC, CUES };
})();
if (typeof module !== 'undefined') module.exports = Sound;
