// The menus for two (gui.mainMenu.CoopScreen, CoopTracks, CoopMode, CoopPrivateGame). Adds its screens to web/ui/menus.js.
// Without a server nobody can be found by a name or at random: a match is made with an invite sent as text. "Quick Match" and "Medals & Scores" light up and do nothing, as everything here that needed the server.
'use strict';
Object.assign(Menus.prototype, {
  inCoop() {
    const P = 4194, at = MenusLayout.board(this.w, this.h, this.edges, [96, 40, 724, 516]), l = [{ id: P, at, state: this.bare(P), wall: true, big: true }];
    l.push(this.inside(P, 'quickPlayBtn', at, () => {}), this.inside(P, 'createPrivateBtn', at, () => this.create()), this.inside(P, 'joinPrivateBtn', at, () => this.enter({ host: false })), this.inside(P, 'viewTracksBtn', at, () => {}), this.inside(P, 'closeBtn', at, () => this.back(), {}, false, { roomy: 8 })); return l;
  },
  /** The host's last match may have been cut off: it goes on from its last round, or a new one is made. */
  create() {
    const had = this.profile.duo(), t = had && this.duoTracks().find(t => t.id === had.game.track); if (!t) return this.show('coopTracks');
    this.show('ask', { text: `Go on with your last co-op game?\n${t.name}, round ${had.round || 1}`, yes: () => { this.after = () => this.enter({ host: true, ...had }); }, no: () => { this.profile.keepDuo(null); this.after = () => this.show('coopTracks'); } });
  },
  duoTracks() { return this.app.cards.tracks.filter(t => t.duo); },
  inCoopTracks(v) { return this.inTracks(v); },
  inCoopMode(v) {
    const P = 4353, at = MenusLayout.board(this.w, this.h, this.edges, [70, 48, 772, 520]), l = [{ id: P, at, state: this.bare(P), wall: true, big: true }];
    ['coopeasy_btn', 'coopmedium_btn', 'coophard_btn'].forEach((n, i) => l.push(this.inside(P, n, at, () => this.enter({ host: true, game: { track: v.track.id, mode: i, reverse: this.options.reverse, seed: CoopSync.seed() } }), { kids: { reward_txt: { text: '$' + this.profile.reward(v.track.id, i, true) }, strike_mc: { hide: true } } })));
    l.push(this.tick(P, 'reverse_check_btn', at, 'reverse'), this.inside(P, 'close_btn', at, () => this.back(), {}, false, { roomy: 8 })); return l;
  },
  /** Into the room where the two find each other. `gone()`: the player has left it without a match. */
  enter(o, gone) { this.show('coopRoom', { room: null, gone }); const v = this.view; v.room = new CoopRoom(this.app, o, () => this.fresh(), (setup, room) => this.meet(setup, room)); this.fresh(); },
  /** The page was ended while an invite was on its way: straight back to where the player was. */
  async resume() { const o = await CoopRoom.stored(this.app); if (o && this.open && this.views.length === 1 && !this.curtain) { this.show('coop'); this.enter(o); } },
  leaveRoom() { const { room, gone } = this.view; room?.shut(); if (gone) this.after = gone; this.back(); },
  inCoopRoom(v) {
    const P = 4376, at = MenusLayout.board(this.w, this.h, this.edges, [6, 62, 556, 464]), [x, y, k] = at, l = [], { room } = v, s = room?.says; if (!s) return l; const { duo } = this.app.cards, of = n => this.child(P, n), F = of('gameName_txt'), lay = of('create_btn');
    l.push({ id: P, at, wall: true, big: true, state: this.told(P, s.words, { title_txt: { text: room.host ? duo.create : duo.join }, gameName_txt: room.field ? { hide: true } : { text: s.head } }) });
    if (s.spin) { const c = of('throbber_mc'); l.push({ id: c.id, at: [x + c.m[4] / 20 * k, y + c.m[5] / 20 * k, k * c.m[0]], state: { frame: 1 + (this.ticks >> 1) % 16 }, key: 'spin', live: true }); }
    /* The plate of "Create Game" with other words, written in the file's own field from this window. */ const put = (key, [words, tap], X) => l.push(this.button(key, lay.id, [x + X * k, y + lay.m[5] / 20 * k, k], tap || (() => {}), { kids: { 3: { hide: true }, ...!tap && { 2: { hide: true } } }, more: [{ id: F.id, m: [.86, 0, 0, .86, CoopRoom.LEFT, 6], state: { text: words, effects: F.effects, ...!tap && { alpha: .5 } } }] }, !tap, { real: true, roomy: 6 }));
    if (s.button && s.more) { put('coop1', s.button, 122); put('coop2', s.more, 298); } else if (s.button) put('coop1', s.button, 210);
    l.push(this.inside(P, 'cancel_btn', at, () => this.leaveRoom(), {}, false, { roomy: 6 }), this.inside(P, 'close_btn', at, () => this.leaveRoom(), {}, false, { roomy: 8 })); v.field = room.field ? [x + 66 * k, y + 161 * k, 419 * k, 41 * k] : null; return l;
  },
  /** The window with its status: two texts take the place of the word above, as the field holds two lines. */
  told(P, words, kids) { const l = [words].flat(), c = this.child(P, 'status_txt'), up = this.app.game.part(P).frames[0].find(c => c.depth === 27); if (l.length < 2) return this.bare(P, { ...kids, status_txt: { text: l[0] } }); return { ...this.bare(P, { ...kids, [up.depth]: { hide: true } }), more: l.map((text, i) => ({ id: c.id, depth: c.depth + i / 10, m: [1, 0, 0, 1, c.m[4] / 20, 301 + i * 40], state: { text, effects: c.effects } })) }; },
  /** Both are joined: the curtain falls, each phone makes the match, and it rises for both together. */
  meet(setup, room) { const duo = new Duo(this.app.match, setup, room); room.keep(); this.begin({ duo }); },

  // ---- the page's own elements ----
  /** Phones give their share sheet and the clipboard only to a tap on something of the page itself: clear buttons lie over the painted ones, and a real field where a text is pasted by hand. */
  hands() {
    const v = this.view, on = this.open && !this.curtain && v?.name === 'coopRoom' && !v.leaving && v.t >= 14 && v.items, had = this.reals ||= new Map(), want = new Map(); if (on) for (const e of v.items) { if (!e.real || e.off) continue; const p = this.shown.get(v.name + e.key); if (p?.box) { const [l, t, w, h] = p.box.map(n => n / this.dpr); want.set(e.key, [e, e.at[0] + l - 4, e.at[1] + t - 4, w + 8, h + 8]); } }
    for (const [k, b] of had) if (!want.has(k)) { b.remove(); had.delete(k); }
    for (const [k, [e, l, t, w, h]] of want) {
      let b = had.get(k); if (!b) {
        b = document.createElement('button'); b.dataset.key = k; b.style.cssText = 'position:fixed;z-index:11;margin:0;padding:0;border:0;background:none;outline:0;opacity:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent'; const lit = down => { this.held = down ? { key: k, on: true, view: this.view, x: 0, y: 0 } : null; this.light(); };
        b.onpointerdown = () => lit(true); b.onpointerup = b.onpointercancel = b.onpointerleave = () => lit(false); b.onclick = () => { this.sound?.play('assets.sounds.Select'); b.does(); }; document.body.append(b); had.set(k, b);
      } b.does = e.tap; b.setAttribute('aria-label', e.state.more[0].state.text); Object.assign(b.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });
    }
    let f = this.paper; const z = on && v.field; if (!z) { if (f) { f.remove(); this.paper = null; scrollTo(0, 0); } return; }
    if (!f) { f = this.paper = document.createElement('input'); f.type = 'text'; f.id = 'coopPaste'; f.placeholder = 'Paste here'; f.autocomplete = 'off'; f.setAttribute('autocorrect', 'off'); f.setAttribute('autocapitalize', 'off'); f.spellcheck = false; f.style.cssText = 'display:block;position:fixed;z-index:11;margin:0;box-sizing:border-box;border:0;border-radius:0;outline:0;padding:0 8px;background:#e6e8b8;color:#2d4307;font:16px system-ui;text-align:center;touch-action:manipulation;-webkit-user-select:text;user-select:text'; f.oninput = () => { const t = f.value; if (t.trim().length > 20) { f.blur(); f.value = ''; this.view.room?.read(t); } }; document.body.append(f); }
    Object.assign(f.style, { left: z[0] + 'px', top: z[1] + 'px', width: z[2] + 'px', height: z[3] + 'px' });
  },
});
/** Where the words begin on a button's plate, in its units. */
CoopRoom.LEFT = -95;
