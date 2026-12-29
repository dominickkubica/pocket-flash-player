// What fingers do in the match. Points of the screen come in; the field counts in the original's 700 x 520 units.
'use strict';
Object.assign(Match.prototype, {
  /** Place on the field under a point of the screen. */
  on_field(x, y) { const [l, t, k] = this.place.field; return [(x - l) / k, (y - t) / k]; },
  inside(x, y) { const [u, v] = this.on_field(x, y); return u >= 0 && v >= 0 && u <= 700 && v <= 520; },
  /** The button at a point: the one it lies in, else the nearest within reach of a finger (every button counts as at least 44 points wide). On the field only what lies on it. */
  under(x, y) {
    let best = null, near = 1e9; const own = !this.window && this.inside(x, y); for (const t of this.taps || []) { const [l, u, r, d] = t.box, X = Math.max(0, (44 - r + l) / 2), Y = Math.max(0, (44 - d + u) / 2), over = !own || /^skill/.test(t.tap); if (!over || x < l - X || x > r + X || y < u - Y || y > d + Y) continue; const f = Math.hypot(Math.max(l - x, x - r, 0), Math.max(u - y, y - d, 0)) * 1000 + Math.hypot((l + r) / 2 - x, (u + d) / 2 - y); if (f < near) { near = f; best = t.tap; } } return best;
  },
  touch(x, y) {
    if (!this.on || this.opening) return; this.finish(); this.stale = true; const tap = this.under(x, y), p = this.press = { tap, inside: !!tap, x, y, x0: x, y0: y, t: this.now, kind: tap ? 'button' : null, slid: false, up: 0 }; if (this.window) return;
    if (tap) { const m = /^tower(\d+)$/.exec(tap); if (m) { const c = this.cards.menu[+m[1]]; if (this.hand?.id === c.id && !this.hand.agent) { p.back = true; return; } if (this.x.allowed(this.r.name(c.id)) && this.affords({ id: c.id, cost: c.cost })) { this.take(c, c.cost); p.kind = 'fresh'; } else this.sound('assets.sounds.NonSelect'); } return; }
    if (!this.inside(x, y)) return; const [u, v] = this.on_field(x, y); this.x.act_mouse(u, v); if (this.hand) { p.kind = 'place'; this.carry(u, v); return; }
    if (this.aiming && this.info) { p.kind = 'aim'; this.point(u, v); return; } p.kind = 'field';
  },
  /** A mortar's aim, kept 10 units inside the field. */
  point(u, v) { this.aim = [Math.max(10, Math.min(690, u)), Math.max(10, Math.min(510, v))]; this.moved = true; },
  move(x, y) {
    const p = this.press; if (!p) return; p.x = x; p.y = y; if (!p.slid && Math.hypot(x - p.x0, y - p.y0) > 7) p.slid = true; if (this.window || p.kind === 'button') { const was = p.inside; p.inside = !!p.tap && this.under(x, y) === p.tap; if (was !== p.inside) this.stale = true; if (p.back && p.slid && !p.inside && this.hand) { p.kind = 'fresh'; p.back = false; } else if (!p.kind) return; }
    if (this.window) return; const [u, v] = this.on_field(x, y); if (this.inside(x, y)) this.x.act_mouse(u, v);
    if (p.kind === 'fresh' && this.hand) { if (this.inside(x, y)) { p.kind = 'place'; p.dragged = true; p.tap = null; p.slid = true; } else p.inside = this.under(x, y) === p.tap; this.stale = true; } if (p.kind === 'place') this.lift(); if (p.kind === 'aim') this.point(u, v);
    /* A finger that slides from a button's agent out onto the field carries it along. */ if (p.kind === 'button' && /^agent/.test(p.tap) && !p.inside && this.inside(x, y) && !this.hand) { const a = this.agentList()[+p.tap.slice(5)]; if (a.tower && a.count > 0 && this.agentOpen(a)) { this.take(a.tower, 0, a); p.kind = 'place'; p.dragged = p.slid = true; p.tap = null; } }
  },
  /** Asked in every picture: a tower under a resting or sliding finger rises above it, so that it can be seen. */
  lift() { const p = this.press; if (!p || p.kind !== 'place' || !this.hand) return; if (!p.slid && this.now - p.t < .28) return; p.rise ??= this.now; const q = Math.min(1, (this.now - p.rise) / .15), up = 55 * (1 - (1 - q) ** 2), key = p.x + ',' + p.y + ',' + up; if (key === p.key) return; p.key = key; p.up = up; this.carry(...this.on_field(p.x, p.y - up)); },
  /** The finger is gone. */
  release(x, y) {
    const p = this.press; if (!p) return; this.finish(); this.move(x, y); this.press = null; this.stale = true; if (this.window) { if (p.inside) this.act(p.tap); return; }
    if (p.kind === 'button') { if (p.back && p.inside) this.drop(); else if (p.inside && !/^(tower|had)/.test(p.tap)) this.act(p.tap); return; }
    /* Taken by a tap: it stays in the hand, and the next touch on the field places it. Dragged off the button but not onto the field: put away. */ if (p.kind === 'fresh') { if (!p.inside && p.slid) this.drop(); return; }
    if (p.kind === 'place' && this.hand) { if (!this.put() && p.dragged) { if (!this.hand.seen) this.drop(); else { this.hand.seen = false; this.moved = true; } } else if (this.hand) { this.hand.seen = false; this.moved = true; } return; }
    if (p.kind === 'aim' && this.info && this.aim) { this.x.act_aim(this.info.place, ...this.aim); this.aiming = false; this.look(); this.moved = true; return; }
    if (p.kind === 'field' && this.inside(x, y)) { const t = this.towerAt(...this.on_field(x, y)); if (t >= 0) this.choose(t); else this.unchoose(); }
  },
  /** Taken away by the phone: nothing happens, and nothing stays pressed. */
  forget() { const p = this.press; if (!p) return; this.press = null; this.stale = true; if (p.kind === 'place' && this.hand) { if (p.dragged) this.drop(); else { this.hand.seen = false; this.moved = true; } } else if (p.kind === 'fresh') this.drop(); },
});
