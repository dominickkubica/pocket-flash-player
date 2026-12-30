// A tower in hand: it stays on the field when the finger is lifted, goes along with a finger anywhere on the field, and stands only when the green check beside it is tapped. The red cross puts it away.
'use strict';
Object.assign(Match.prototype, {
  /** The tower in hand comes to x, y on the field, or to the nearest place where the ground it takes still lies on the field. */
  carry(x, y) { const h = this.hand; if (!h) return; const [l, t, w, u] = h.foot ||= [0, 1, 2, 3].map(i => this.x.foot(this.r.name(h.id), i)), in_ = (v, a, b) => Math.max(a + .01, Math.min(b - .01, v)); h.at = [in_(x, -l, 700 - l - w), in_(y, -t, 520 - t - u)]; h.seen = true; h.ok = this.fits(h); this.moved = this.stale = true; },
  fits(h) { return this.affords(h) && !!this.x.can_place(this.r.name(h.id), ...h.at); },
  /** Money comes and towers go while it waits. */
  check() { const h = this.hand; if (!h?.seen) return; const ok = this.fits(h); if (ok !== h.ok) { h.ok = ok; this.moved = this.stale = true; } },
  /** A finger on the field or beside it, while a tower is in hand. */
  hold(p) { p.kind = 'place'; if (this.hand.seen) p.from = [...this.hand.at]; else this.carry(...this.on_field(p.x, p.y)); },
  /** Asked in every picture. A tower that was on the field already goes as far as the finger goes. A new one stands above the finger, so that it can be seen; far off the field, or back on its button, it is gone. */
  lift() {
    const p = this.press; if (!p || p.kind !== 'place' || !this.hand) return; const k = this.place.field[2]; if (p.from) { const key = p.x + ',' + p.y; if (!p.slid || key === p.key) return; p.key = key; return this.carry(p.from[0] + (p.x - p.x0) / k, p.from[1] + (p.y - p.y0) / k); }
    if (!p.slid && this.now - p.t < .28) return; p.rise ??= this.now; const q = Math.min(1, (this.now - p.rise) / .15), up = 55 * (1 - (1 - q) ** 2), key = p.x + ',' + p.y + ',' + up; if (key === p.key) return; p.key = key; const [u, v] = this.on_field(p.x, p.y - up), far = 40 / k; p.off = !!p.dragged && (/^tower/.test(this.under(p.x, p.y) || '') && this.under(p.x, p.y) === p.first || u < -far || v < -far || u > 700 + far || v > 520 + far); this.carry(u, v); if (p.off) this.hand.seen = false;
  },
  /** The finger is gone: the tower waits. A tap elsewhere on the field brings it there. */
  rest(p) { if (p.off) return this.drop(); if (p.from && !p.slid && this.inside(p.x, p.y)) { const [u, v] = this.on_field(p.x, p.y); if (Math.hypot(u - p.from[0], v - p.from[1]) * this.place.field[2] > 26) this.carry(u, v); } },

  // ---- check and cross ----
  /** Their middles in points, or null: left and right of the tower, at the edges above or below it. */
  choices() {
    const h = this.hand, p = this.press; if (!h?.seen || !h.at || this.window || p?.kind === 'place' && (p.slid || !p.from)) return null; const [fx, fy, k] = this.place.field, R = Match.MARK, D = 58, L = fx + R + 4, W = fx + 700 * k - R - 4, T = fy + R + 4, x = fx + h.at[0] * k, y = fy + h.at[1] * k, B = fy + 520 * k - R - 4;
    if (x - D >= L && x + D <= W) { const Y = Math.max(T, Math.min(B, y)); return { no: [x - D, Y], yes: [x + D, Y] }; } const X = Math.max(L + 30, Math.min(W - 30, x)), Y = y - D >= T ? y - D : y + D; return { no: [X - 30, Y], yes: [X + 30, Y] };
  },
  choiceAt(x, y) { const c = this.choices(); if (!c) return null; const [n, a] = [c.no, c.yes].map(q => Math.hypot(q[0] - x, q[1] - y)); return Math.min(n, a) > 30 ? null : a < n ? 'put_yes' : 'put_no'; },
  drawChoices() {
    const c = this.choices(); if (!c) return; const { pen, dpr: d } = this; if (this.marksAt !== d) { for (const s of Object.values(this.markSheets || {})) pen.away(s); this.markSheets = null; this.marksAt = d; } const all = this.markSheets ||= { yes: this.mark('#3fbf2e', '#1f7a14', true), no: this.mark('#e2382c', '#8f1710', false), dull: this.mark('#9a9a9a', '#5f5f5f', true) };
    pen.place(null); for (const n of ['no', 'yes']) { const on = this.press?.tap === 'put_' + n && this.press.inside, s = all[n === 'yes' && !this.hand.ok ? 'dull' : n], w = s.w * (on ? .9 : 1); pen.lay(s, Math.round(c[n][0] * d - w / 2), Math.round(c[n][1] * d - w / 2), w, w, 1); }
  },
  /** A round button at the screen's own pixels. */
  mark(face, edge, yes) {
    const d = this.dpr, R = Match.MARK, n = Math.ceil((R + 3) * 2 * d), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(d, d); g.translate(n / 2 / d, n / 2 / d); const disc = (r, y, s) => { g.beginPath(); g.arc(0, y, r, 0, 7); g.fillStyle = s; g.fill(); };
    disc(R, 1.5, 'rgba(0,0,0,.35)'); disc(R, 0, edge); disc(R - 1.5, 0, '#fff'); disc(R - 4, 0, face); g.lineCap = g.lineJoin = 'round'; for (const [w, s] of [[8, edge], [5, '#fff']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); if (yes) { g.moveTo(-8, 1); g.lineTo(-2.5, 6.5); g.lineTo(8.5, -6); } else { g.moveTo(-6.5, -6.5); g.lineTo(6.5, 6.5); g.moveTo(6.5, -6.5); g.lineTo(-6.5, 6.5); } g.stroke(); }
    const o = g.getImageData(0, 0, n, n).data, data = new Uint8Array(o.length); for (let i = 0; i < o.length; i += 4) { const a = o[i + 3]; data[i] = o[i] * a / 255; data[i + 1] = o[i + 1] * a / 255; data[i + 2] = o[i + 2] * a / 255; data[i + 3] = a; } c.width = 0; return this.pen.sheet({ width: n, height: n, data });
  },
});
/** Half the width of the check and the cross, in points. */
Match.MARK = 22;
