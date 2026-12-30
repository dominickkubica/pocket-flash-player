// The way of two players to one match: the invite goes out as text, the answer comes back the same way, then the match is agreed. Steps and words only; web/ui/coop-menus.js draws them.
'use strict';
class CoopRoom {
  /** `o`: { host, game: { track, mode, reverse, seed }, save } (game and save only for the host), or what `stored` gives: the phone has ended the page while the text was on its way. `changed()` after every step, `met(setup, room)` once both are joined and know what is played. Call it inside a tap: the link keeps the page awake with a sound. */
  constructor(app, o, changed, met) { this.app = app; this.host = !!o.host; this.game = o.game || null; this.save = o.save || null; this.changed = changed; this.met = met; this.link = null; this.sync = null; if (o.kept) this.goOn(o); else this.renew(); }
  /** Both phones need the same rules, commands and screens. */
  static VERSION = 1;
  /** The same for all: a number for the tables made from the game file. */
  static sum(tables) { let h = 2166136261; for (const a of [tables.core, tables.towers]) { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); } return h >>> 0; }
  static get able() { return typeof RTCPeerConnection !== 'undefined'; }
  /** What is needed to go on with an invite after the page was ended. */
  put() { this.app.store.keep('invite', { kept: this.link.kept, host: this.host, game: this.game, save: this.save, text: this.text }).catch(() => { }); }
  static forget(app) { app.store.keep('invite', null).catch(() => { }); }
  static async stored(app) { const o = await app.store.file('invite').catch(() => null); if (!o?.kept) return null; if (CoopRoom.able && Date.now() - o.kept.made < CoopLink.OLD) return o; this.forget(app); return null; }
  goOn(o) { this.gone = this.field = this.busy = false; this.text = o.text; this.words = null; try { const link = this.link = CoopLink.from(o.kept, { version: CoopRoom.VERSION }); link.onstate = (s, i) => { if (link === this.link) this.state(s, i); }; this.at = !this.host ? 'wait' : o.kept.theirs ? 'join' : 'paste'; } catch (e) { this.fail(e); } }
  step(name, words = null) { this.at = name; this.words = words; this.changed(); }

  /** From the beginning, with a new connection. */
  renew() {
    this.shut(); this.gone = this.field = this.busy = false; this.text = null; this.at = this.host ? 'make' : 'take'; this.words = null; if (!CoopRoom.able) return this.fail({ message: 'This phone cannot connect to another one.' });
    const link = this.link = new CoopLink({ version: CoopRoom.VERSION }); link.onstate = (s, i) => { if (link === this.link) this.state(s, i); };
    if (this.host) link.invite().then(t => { if (link !== this.link) return; this.text = t; this.put(); this.step('send'); }, e => { if (link === this.link) this.fail(e); }); this.changed();
  }
  state(s, info) { if (s === 'open') return this.meet(); if (s === 'failed' || s === 'closed') this.fail(info); }
  fail(e) { if (this.gone) return; this.shut(); this.gone = this.field = false; this.step('fail', e?.message || 'The phones did not find each other.'); }
  /** Lets go of everything; the match takes the connection over with `keep`. */
  shut() { const { link, sync } = this; if (link) CoopRoom.forget(this.app); this.keep(); if (sync) { sync.onend = sync.onsetup = sync.ongo = sync.onlink = null; sync.close(); } link?.close(); }
  keep() { this.gone = true; this.link = this.sync = null; }

  // ---- texts out and in ----
  /** Inside a tap: the phone's own sheet, else the clipboard. */
  async send() {
    const { text, at } = this, on = words => { if (this.text !== text || this.gone || this.at !== at) return; this.step(this.host ? 'paste' : 'wait', words); }; if (!text) return;
    if (navigator.share) { try { await navigator.share({ text }); return on(null); } catch (e) { if (e?.name === 'AbortError') return; } }
    if (await this.copy(text)) on(['Copied. Paste it into a message to your friend.', 'Do not close the game, and come straight back.']); else if (this.at === at) this.step(at, 'This phone does not let the text out.');
  }
  async copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { } const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } t.remove(); return ok; }
  /** Inside a tap: what lies in the clipboard. Where the phone or the player says no, a field to paste into. */
  async paste() { const { at } = this; /* Only the tap may start the sound, and the clipboard answers later. */ this.link?.hum(); let t; try { t = await navigator.clipboard.readText(); } catch { if (this.at !== at || this.gone) return; this.field = true; return this.step(at, 'Hold a finger on the field above and choose Paste.'); } if (this.at === at) this.read(t); }
  /** A text has come in, from the clipboard or the field. */
  async read(text) {
    const { link, at } = this; if (!link || this.busy) return; this.busy = true; try {
      if (this.host) { await link.accept(text); if (link === this.link && this.at === at) { this.put(); this.field = false; this.step('join'); } }
      else { this.step('answer'); const t = await link.answer(text); if (link !== this.link) return; this.text = t; this.field = false; this.put(); if (this.at === 'answer') this.step('reply'); }
    } catch (e) { if (link !== this.link) return; if (e?.code === 'support') return this.fail(e); this.field = true; this.step(at, e?.message || 'That did not work.'); } finally { if (link === this.link) this.busy = false; }
  }

  // ---- joined ----
  meet() {
    if (this.sync || !this.link) return; const { app } = this, p = app.profile, hat = p.specialty(); CoopRoom.forget(app); this.step('meet'); const sync = this.sync = new CoopSync({ link: this.link, host: this.host, version: CoopRoom.VERSION, tables: app.tables, extras: p.premiums(), specialty: hat ? { id: hat.id, tier: hat.tier } : null, ...this.host && { game: this.game, ...this.save && { save: this.save } }, run: Duo.run(app.match) });
    sync.onend = i => { if (sync === this.sync) this.fail(i); }; sync.onsetup = o => { if (sync === this.sync) this.met(o, this); };
  }

  /** What the window says now: { head, words, button, more, spin }. `words`: a text or two. `button` and `more`: [words, what it does]. */
  get says() {
    const send = () => this.send(), paste = () => this.paste(), h = this.host, stay = ['Send it only to your friend: it holds your network address.', 'Do not close the game, and come straight back.'];
    switch (this.at) {
      case 'make': return { head: '1. Send the invite', words: 'One moment...', button: ['Send Invite', null], spin: true };
      case 'send': return { head: '1. Send the invite', words: this.words || stay, button: ['Send Invite', send] };
      case 'paste': return { head: '2. Paste the answer', words: this.words || 'Copy the answer your friend sends you, then tap Paste.', button: ['Paste', paste], more: ['Send Again', send] };
      case 'take': return { head: '1. Paste the invite', words: this.words || 'Copy the message from your friend, then tap Paste.', button: ['Paste', paste] };
      case 'answer': return { head: '2. Send the answer', words: 'One moment...', button: ['Send Answer', null], spin: true };
      case 'reply': return { head: '2. Send the answer', words: this.words || stay, button: ['Send Answer', send] };
      case 'wait': return { head: 'Waiting for your friend', words: this.words || 'Your friend has to paste your answer. Keep the game open.', button: ['Send Again', send], spin: true };
      case 'join': case 'meet': return { head: 'Joining...', words: 'Looking for the other phone...', button: null, spin: true };
      default: return { head: 'No connection', words: [this.words, h ? 'Send a new invite.' : 'Ask for a new invite.'], button: ['Try Again', () => this.renew()] };
    }
  }
}
