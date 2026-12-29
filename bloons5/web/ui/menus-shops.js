// The three places in the village where the player spends and looks things up: special agents, towers with their upgrades, specialty buildings (gui.mainMenu.Shop, MyTowers, SpecialtyPanel). Adds its screens to web/ui/menus.js.
// Lists follow the finger instead of the original's small arrows. What cost real money is paid for with monkey money here (gui.mainMenu.PremiumShop), and so is what can be hired for one game (gui.ingame.PremiumRentalScreen).
'use strict';
Object.assign(MenusLayout, {
  /** Agents: two columns with what the player has below; sideways three, with it beside them. */
  shop(w, h, [t, r, b, l]) {
    if (h > w) { const k = (w - 28) / 526, y = t + 84, H = Math.min(5 * 154 * k + 14, h - b - y - 118), low = y + H + 8; return { title: [(w - 60) / 2, t + 22, .92], close: [w - 56, t + 10, 1], box: [8, y, w - 16, H], cols: 2, k, step: [264 * k, 154 * k], first: [14, y + 10], own: [8, low, w - 16, 100], mine: [18, low + 8, .8], money: [w - 160, low + 8, .8], slots: { x: 16, y: low + 44, k: (w - 34) / 470, cols: 9 } }; }
    const L = Math.max(l, 12), R = Math.max(r, 12), y = t + 50, H = h - y - Math.max(6, b - 12), side = 176, W = w - L - R - side - 8, k = Math.min((W - 14) / (3 * 262), (H - 12) / (3 * 154)), x = L + W + 8; return { title: [L + W / 2, t + 8, .74], close: [w - R - 42, t + 3, .7], box: [L, y, W, H], cols: 3, k, step: [(W - 8) / 3, 154 * k], first: [L + 8, y + 8], own: [x, y, side, H], mine: [x + 10, y + 10, .62], money: [x + 10, y + 44, .8], slots: { x: x + 12, y: y + 86, k: 1, cols: 3 } };
  },
  /** Buildings: one column, sideways two. */
  special(w, h, [t, r, b, l]) { const up = h > w, L = up ? 8 : Math.max(l, 12), R = up ? 8 : Math.max(r, 12), y = t + (up ? 84 : 50), W = w - L - R, cols = up ? 1 : 2, k = (W - 12) / cols / 636; return { title: [up ? (w - 60) / 2 : w / 2, t + (up ? 8 : 8), up ? .72 : .74], close: [w - R - (up ? 48 : 42), t + (up ? 14 : 3), up ? .95 : .7], money: up ? [14, t + 52, .8] : [L, t + 14, .8], box: [L, y, W, h - y - Math.max(6, b - 12)], cols, k, step: [(W - 6) / cols, 154 * k], first: [L + 8, y + 8] }; },
  /** Extras: two columns, sideways three. */
  premium(w, h, [t, r, b, l]) { const up = h > w, L = up ? 8 : Math.max(l, 12), R = up ? 8 : Math.max(r, 12), y = t + (up ? 98 : 56), W = w - L - R, cols = up ? 2 : 3, k = (W - 14) / (cols * 224); return { title: [w / 2 + (up ? 8 : 0), t + (up ? -24 : -30), up ? .62 : .7], close: [w - R - (up ? 48 : 42), t + (up ? 14 : 6), up ? .95 : .7], shop: up ? [L + 12, t + 66, .95] : [L + 8, t + 40, .6], money: up ? [w / 2 - 52, t + 60, .8] : [L + 62, t + 14, .8], box: [L, y, W, h - y - Math.max(6, b - 12)], cols, k, step: [224 * k, 112 * k], first: [L + 8, y + 9] }; },
});
Object.assign(Menus.prototype, {
  /** Planks over the whole screen, a title, and the way out: the frame of these screens. */
  walls(title, p) { const q = MenusLayout.planks(this.w, this.h); return [{ id: 4356, at: [q.x, q.y, q.sx], tall: q.sy / q.sx, state: { frame: 1 }, big: true, wall: true }, { id: title, at: p.title, state: {}, middle: true }, this.button('close', 4305, p.close, () => this.back(), {}, false, { roomy: 10 })]; },
  /** How far a list may be moved, and where it stands. */
  roll(v, box, height) { v.region = box; v.far = Math.max(0, height - box[3]); v.y = Math.min(v.y || 0, v.far); return -v.y; },
  cash(at) { return { id: 4820, at, state: { frame: 1, kids: { label_txt: { text: '$' + this.profile.money } } } }; },
  bought() { this.sound?.play('assets.sound.Buy'); this.fresh(); },

  inShop(v) {
    const p = MenusLayout.shop(this.w, this.h, this.edges), pr = this.profile, l = this.walls(4507, p), all = pr.agents(), dy = this.roll(v, p.box, Math.ceil(all.length / p.cols) * p.step[1] + 14); l.push({ rect: p.box }, { rect: p.own });
    all.forEach((a, i) => { const card = this.app.cards.agents.find(c => c.id === a.id), pic = this.app.game.id('assets.detailView.' + (a.pro ? 'Pro' : '') + Menus.DETAIL[a.id]); l.push(this.button('agent' + i, 4529, [p.first[0] + i % p.cols * p.step[0], p.first[1] + Math.floor(i / p.cols) * p.step[1] + dy, p.k], () => { if (pr.buyAgent(a.id)) this.bought(); }, { kids: { progress_mc: { kids: { bar_mc: { sx: Math.max(.001, Math.min(1, a.used / a.proAt)) } } }, cost_txt: { text: '$' + a.price }, name_txt: { text: card?.label || a.id }, proStatus_txt: { text: a.pro ? 'Pro Unlocked' : `Pro: ${a.used}/${a.proAt}` }, holder_mc: { more: pic ? [{ id: pic, state: { frame: 1 } }] : [] }, new_mc: { hide: true } } }, false, { roll: true, box: [0, 0, 248, 145], tip: [card?.label + (a.pro ? ' Pro' : ''), a.pro ? card?.pro?.about : card?.about] })); });
    l.push({ id: 4508, at: p.mine, state: {}, flush: true }, this.cash(p.money)); const have = all.filter(a => a.count > 0), s = p.slots; for (let i = 0; i < 9; i++) { const a = have[i], card = a && this.app.cards.agents.find(c => c.id === a.id), pic = a && (a.pro ? card.pro.pic : card.pic); l.push({ id: 6552, at: [s.x + i % s.cols * 52 * s.k, s.y + Math.floor(i / s.cols) * 56 * s.k, s.k], state: { frame: 1, kids: { qty_txt: a ? { text: String(a.count) } : { hide: true }, holder_mc: { more: pic ? [{ id: pic, state: { frame: 1 } }] : [] } } } }); }
    return l;
  },

  inPremium(v) {
    const P = 4606, B = 6525, p = MenusLayout.premium(this.w, this.h, this.edges), pr = this.profile, gone = { hide: true }, l = this.walls(P, p), all = this.app.cards.extras.filter(e => e.id !== Profile.PACK || pr.extraPrice(e.id) > 0), dy = this.roll(v, p.box, Math.ceil(all.length / p.cols) * p.step[1] + 16); l[1].state = this.bare(P, { 1: gone, 33: gone, 34: gone, 52: gone }); l.push({ rect: p.box }, this.cash(p.money), this.button('shop_btn', 4592, p.shop, () => { this.views.pop(); this.show('shop'); }));
    all.forEach((e, i) => {
      const key = 'extra' + i, own = pr.hasExtra(e.id), cost = pr.extraPrice(e.id), off = !own && pr.money < cost, lit = this.held?.key === key && this.held.on; l.push({ key, id: B, at: [p.first[0] + i % p.cols * p.step[0], p.first[1] + Math.floor(i / p.cols) * p.step[1] + dy, p.k], off, roll: true, box: [0, 0, 218, 104], tip: e.about, tap: () => { if (own) { pr.switchExtra(e.id); this.fresh(); } else this.show('ask', { text: `Purchase ${e.label} for $${cost} Monkey Money?`, yes: () => { if (pr.buyExtra(e.id)) this.bought(); } }); },
        state: { frame: this.label(B, !own ? 'NotPurchased' : pr.extraOn(e.id) ? 'On' : 'Off'), more: own ? [] : [{ id: 5705, m: [1, 0, 0, 1, 90, 67], state: { frame: 1 }, depth: 6 }], kids: { name_txt: { text: e.label }, holder_mc: { more: [{ id: e.pic, state: { frame: 1 } }] }, buyCost_txt: own ? gone : { text: '$' + cost, x: 93 }, '^L': gone, crossOut_mc: gone, discount_txt: gone, '5-': gone, button_mc: { frame: this.label(6521, off ? 'Invalid' : lit ? 'Over' : 'Out') } } } });
    }); return l;
  },

  /** Over the field before a game begins: what may be hired for it. The rules get it at once, so that a closed app loses nothing that was paid for. */
  rentalBoard() { return MenusLayout.board(this.w, this.h, this.edges, [34, 14, 684, 508], 1.15); },
  inRental(v) {
    const P = 6130, M = 6119, at = this.rentalBoard(), [x, y, k] = at, pr = this.profile, m = this.app.match, gone = { hide: true }, l = [{ id: P, at, big: true, wall: true, state: this.bare(P, { money_txt: { text: '$' + pr.money } }) }], all = this.app.cards.extras.filter(e => e.rent), box = v.region = [x + 65 * k, y + 111.5 * k, 527 * k, 324 * k], high = (all.length / 2 * 107 + 14) * k; v.far = Math.max(0, high - box[3]); v.y = Math.min(v.y || 0, v.far);
    all.forEach((e, i) => {
      const key = 'rent' + i, own = pr.hasExtra(e.id), hired = m.hired.has(e.id), off = !own && !hired && pr.money < e.rent, lit = this.held?.key === key && this.held.on; l.push({ key, id: M, at: [x + (85 + i % 2 * 273 - 6) * k, y + (121 + Math.floor(i / 2) * 107) * k - v.y, k], off, roll: true, box: [0, 0, 218, 100], tip: e.rentAbout, tap: () => { if (own) { pr.switchExtra(e.id); m.anew(); this.fresh(); } else if (!hired) { this.views.push({ name: 'hire', item: e }); this.fresh(); } },
        state: { frame: this.label(M, own ? 'Purchased' : off ? 'Invalid' : 'Unpurchased'), kids: { name_txt: { text: e.label }, holder_mc: { more: [{ id: e.pic, state: { frame: 1 } }] }, cost_txt: own ? gone : { text: '$' + e.rent }, checkBox_mc: { frame: this.label(6103, hired || pr.extraOn(e.id) ? 'Checked' : 'Unchecked') }, button_mc: { frame: this.label(6116, lit ? 'Over' : 'Out') } } } });
    });
    const go = n => { v.y = Math.max(0, Math.min(v.far, v.y + n * k)); }, bar = this.child(P, 'scrollBarBack'), thumb = this.child(P, 'scrollBar'), X = x + bar.m[4] / 20 * k, Y = y + bar.m[5] / 20 * k, full = 250, part = Math.min(1, box[3] / high); l.push({ id: bar.id, at: [X, Y, k], state: { frame: 1 } }, { id: thumb.id, at: [X, Y + v.y / high * full * k, k], tall: part * full / 115, state: { frame: 1 } });
    for (const [n, d] of [['up_mc', -107], ['down_mc', 107]]) { const c = this.child(P, n); l.push({ ...this.button(n, c.id, [x + c.m[4] / 20 * k, y + c.m[5] / 20 * k, k], () => go(d)), stand: true, roomy: 8 }); }
    l.push(this.inside(P, 'continue_btn', at, () => this.back(), {}, false, { roomy: 8 }), this.inside(P, 'close_btn', at, () => this.back(), {}, false, { roomy: 8 })); return l;
  },
  /** The question over it. */
  inHire(v) {
    const P = 6129, c = this.child(6130, 'rentalConfirm_mc'), [x, y, k] = this.rentalBoard(), at = [x + c.m[4] / 20 * k, y + c.m[5] / 20 * k, k], shut = () => { this.views.pop(); this.fresh(); };
    return [{ id: P, at, state: this.bare(P, { money_mc: {}, cost_txt: { text: '$' + v.item.rent } }) }, this.inside(P, 'yes_btn', at, () => { shut(); if (this.profile.rent(v.item.id)) { this.app.match.hire(v.item.id); this.bought(); } }), this.inside(P, 'no_btn', at, shut)];
  },

  inTowers(v) {
    const P = 4589, { w, h } = this, pr = this.profile, at = MenusLayout.board(w, h, this.edges, [50, 26, 756, 572], 1.3), [x, y, k] = at, l = [this.walls(4575, { title: [-999, 0, 1], close: [0, 0, 1] })[0]], list = this.app.cards.menu.filter(m => m.id !== 'RoadSpikes' && m.id !== 'ExplodingPineapple'), hole = n => ({ kids: { holder_mc: { more: [{ id: n, state: { frame: 1 } }] } } });
    v.tower ||= list[0].id; const t = list.find(m => m.id === v.tower), xp = pr.towerXp(t.id), rank = pr.rank(), ups = this.app.cards.ups[t.id] || [], shut = u => u.xp > xp || u.rank > rank; let next = null; for (const u of ups.flat()) if (shut(u) && (!next || u.rank < next.rank || u.rank === next.rank && u.xp < next.xp)) next = u; const flat = ups.flat(), level = flat.filter(u => u.xp <= xp).length;
    const before = next ? Math.max(0, ...flat.filter(u => u.xp < next.xp).map(u => u.xp)) : 0, of = next && next.xp - before, got = next && Math.min(of, Math.floor(xp - before)), last = flat.reduce((a, u) => u.rank > a.rank ? u : a, { rank: 0 });
    l.push({ id: P, at, big: true, wall: true, state: this.bare(P, { towerName_txt: { text: `${t.label} - Level ${level}` }, rankUp_txt: { text: 'Unlocked At Rank ' + last.rank }, mainDisplay_mc: { frame: 1, kids: { holder_mc: { more: [{ id: t.detail || t.display, state: { frame: 1 } }] } } }, towerDesc_txt: { text: next?.about || '' }, upgrade_txt: { text: next?.label || '' }, xp_txt: { text: next ? `${got}/${of}` : '' }, progressBar: { kids: { bar_mc: { sx: next ? Math.max(.001, got / of) : .001 } } }, lock_mc: { hide: !next || next.rank <= rank, kids: { rank_txt: { text: String(next?.rank || '') } } }, upgradeHolder_mc: { more: next ? [{ id: next.pic, state: { frame: 1 } }] : [] }, maxCover_mc: { hide: !!next } }) });
    ups.forEach((path, i) => path.forEach((u, j) => { const n = `upgrade${i * 4 + j + 1}_btn`, off = shut(u); l.push(this.inside(P, n, at, () => {}, { kids: { holder_mc: { more: [{ id: u.pic, state: { frame: 1 } }] }, nextUp_mc: { hide: u !== next } } }, off, { tip: [u.label, u.about] })); }));
    const mask = [x + 101 * k, y + 107 * k, 600 * k, 72 * k]; v.region = mask; v.side = true; v.far = Math.max(0, (list.length * 75 + 8) * k - mask[2]); v.y = Math.min(v.y || 0, v.far);
    list.forEach((m, i) => { const open = rank >= (m.rank || 0); l.push(this.button('tower' + i, 6529, [x + (110.1 + i * 75) * k - v.y, y + 119.3 * k, k], () => { v.tower = m.id; }, hole(open ? m.small || m.display : 6530), !open, { roll: true, box: [-4, -6, 66, 66], tip: open ? [m.label, m.about] : null })); });
    l.push(this.inside(P, 'prev_btn', at, () => { v.y = Math.max(0, v.y - 300 * k); }, {}, v.y <= 0, { roomy: 12 }), this.inside(P, 'next_btn', at, () => { v.y = Math.min(v.far, v.y + 300 * k); }, {}, v.y >= v.far, { roomy: 12 }), this.inside(P, 'unlockAll_btn', at, () => {}, {}, !next), this.inside(P, 'close_btn', at, () => this.back(), {}, false, { roomy: 8 })); if (next) l.push(this.inside(P, 'unlock_btn', at, () => {})); return l;
  },

  inSpecial(v) {
    const p = MenusLayout.special(this.w, this.h, this.edges), pr = this.profile, s = pr.data.special, l = this.walls(4608, p), hats = this.app.cards.specialties, n = hats.length + (s.land ? 0 : 1), dy = this.roll(v, p.box, Math.ceil(n / p.cols) * p.step[1] + 14), spot = i => [p.first[0] + i % p.cols * p.step[0], p.first[1] + Math.floor(i / p.cols) * p.step[1] + dy, p.k], put = (panel, name, key, id, at, tap, state, off) => { const c = this.child(panel, name); l.push(this.button(key, id || c.id, [at[0] + c.m[4] / 20 * at[2], at[1] + c.m[5] / 20 * at[2], at[2]], tap, state, off, { roll: true })); };
    l.push({ rect: p.box }, this.cash(p.money)); const gone = { hide: true }, word = (text, off) => ({ kids: { btn_txt: off ? gone : { text } } }); let i = 0;
    if (!s.land) { const at = spot(i++), off = pr.money < Profile.LAND; l.push({ id: 6607, at, roll: true, state: { frame: 1, kids: { name_txt: { text: 'Purchase Land' }, desc_txt: { text: 'Buy your piece of Monkey City, then build Specialty Buildings. Activate a Specialty Building to give each tower of that type stacking Specialty Powers.' }, cost_txt: { text: '$' + Profile.LAND }, thumbs: { frame: 1 }, padlock_mc: gone, upgrade_btn: gone } } }); put(6607, 'upgrade_btn', 'land', 0, at, () => { if (pr.buyLand()) this.bought(); }, word('Buy', off), off); }
    hats.forEach((d, j) => {
      const at = spot(i++), tier = pr.specialLevel(j), on = s.active === j && tier > 0, cost = d.tiers[tier]?.cost, tick = q => ({ frame: this.label(6565, tier >= q ? 'On' : 'Off') }), more = s.land && tier < 3;
      l.push({ id: 6603, at, roll: true, state: { frame: this.label(6603, on ? 'Activated' : tier ? 'Purchased' : 'Locked'), kids: { name_txt: { text: d.label }, level1_txt: { text: d.tiers[0].about }, level2_txt: { text: d.tiers[1].about }, level3_txt: { text: d.tiers[2].about }, opposite_txt: { text: d.against }, thumbs: { frame: this.label(6559, d.tower) }, level1_mc: tick(1), level2_mc: tick(2), level3_mc: tick(3), opposite_mc: tick(1), padlock_mc: gone, upgrade_btn: gone, check_btn: tier ? gone : { frame: 1 }, cost_txt: tier < 3 ? { text: '$' + cost } : gone, money_symbol: tier < 3 ? {} : gone } } });
      if (more) { const off = pr.money < cost; put(6603, 'upgrade_btn', 'build' + j, 0, at, () => { if (pr.buySpecial(j, cost)) this.bought(); }, word(tier ? 'Upgrade' : 'Build', off), off); } if (tier) put(6603, 'check_btn', 'switch' + j, on ? 6584 : 6587, at, () => { pr.activate(on ? -1 : j); this.fresh(); });
    }); return l;
  },
});
/** Names of the large pictures of the agents in the file. */
Menus.DETAIL = { TribalTurtle: 'TribalTurtle', BloonsdayDevice: 'DoomsDay', Meerkat: 'Meerkat', BloonberryBush: 'Bush', Beekeeper: 'Bear', AngrySquirrel: 'Squirrel', SuperMonkeyStorm: 'Storm', PortableLake: 'Pool', Pontoon: 'Pontoon' };
