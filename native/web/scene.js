// The screen always lies on its side; upright, everything is turned. `Screen` knows its size and the edges to keep free. `Scene` shows parts of the game's own interface on it and redraws only what changed.
'use strict';
const Screen = {
  /** Pixels to draw along the long side, if that is more than the phone has. */
  sharp: 0,
  /** Lying, iPhones keep the first points under the upper edge for themselves, and a tap there never reaches the page. The top bar still sits at the edge, but the structures begin this much lower, so that its buttons can reach further down. */
  ROOM: 8,
  /** In CSS pixels: w, h of the lying screen, l r b what the phone keeps free, turned. `wide`: the stage as version 15 lays it out, 500 rows tall. x, y: pixels per unit of the stage; `fine`: drawn pixels per pixel of the phone, the least width of a line. `rows` is the full height of the original's stage. */
  measure(rows = 725) {
    let p = Screen.probe; if (!p) { p = Screen.probe = document.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(p); }
    const c = getComputedStyle(p), [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(c['padding' + k])), vw = innerWidth, gap = screen.height - innerHeight; let vh = innerHeight; if (navigator.standalone && vh > vw && gap > 0 && gap <= top + 2) vh = screen.height;
    const turned = vh > vw, s = { vw, vh, turned, w: turned ? vh : vw, h: turned ? vw : vh, l: turned ? top : left, r: turned ? bottom : right, b: turned ? 0 : bottom, dpr: Math.max(devicePixelRatio, (Screen.sharp || 0) / Math.max(vw, vh)) }, u = 500 / s.h, m = Math.max(s.l, s.r, 8) * u, W = Math.round(Math.min(1300, Math.max(780, s.w * u))), side = Math.min(m, Math.max(8, (W - 850) / 2 + 20)), angle = screen.orientation?.angle ?? window.orientation;
    s.wide = { W, P: navigator.maxTouchPoints ? Math.round(Screen.ROOM * u * 10) / 10 : 0, L: side, R: side, E: !turned && s.r > 20 && (angle === 270 || angle === -90) ? s.r * u : 0 }; s.x = s.w * s.dpr / W; s.y = Math.round(s.h * rows / 500) * s.dpr / rows; s.cx = s.w / W; s.cy = s.h / 500; s.fine = s.dpr / devicePixelRatio; return s;
  },
  /** Turns the box that holds everything. `old`: the size it was drawn for; it is stretched from there. */
  turn(box, s, old = s) { const k = old.w === s.w && old.h === s.h ? '' : ` scale(${s.w / old.w}, ${s.h / old.h})`; Object.assign(box.style, { width: old.w + 'px', height: old.h + 'px', transform: (s.turned ? `translateX(${s.vw}px) rotate(90deg)` : '') + k || 'none' }); },
  /** Place of a touch on the lying screen. */
  local(e) { return Screen.now?.turned ? [e.clientY, Screen.now.vw - e.clientX] : [e.clientX, e.clientY]; },
  /** The other way round, for the browser. */
  real(x, y) { return Screen.now?.turned ? [Screen.now.vw - y, x] : [x, y]; },
  /** Size of the lying screen, and the box of something on it. */
  get w() { return Screen.now?.w ?? innerWidth; }, get h() { return Screen.now?.h ?? innerHeight; },
  box(e) { const r = e.getBoundingClientRect(); return Screen.now?.turned ? { x: r.top, y: Screen.now.vw - r.right, width: r.height, height: r.width } : r; },
};

class Scene {
  /** `area`: [x, y, w, h] of the stage that its canvas covers. */
  constructor(root, stage, area) { this.root = root; this.stage = stage; this.area = area; this.items = []; this.dirty = []; this.canvas = document.createElement('canvas'); this.buttons = []; root.append(this.canvas); this.resize(); }
  resize(s = Screen.now) {
    // In whole CSS pixels, or the browser would stretch it a little.
    const [x, y, w, h] = this.area, c = this.canvas, d = Number.isInteger(s.dpr) ? s.dpr : 1, l = this.l = Math.floor(x * s.x / d) * d, t = this.t = Math.floor(y * s.y / d) * d; this.s = s; c.width = Math.ceil((x + w) * s.x / d) * d - l; c.height = Math.ceil((y + h) * s.y / d) * d - t;
    c.style.cssText = `position:absolute;pointer-events:none;left:${l / s.dpr}px;top:${t / s.dpr}px;width:${c.width / s.dpr}px;height:${c.height / s.dpr}px`; this.x = c.getContext('2d'); if (!this.x) throw Error(Scene.FULL); this.all(); for (const b of this.buttons) this.place(b);
  }
  all() { this.dirty = [[0, 0, this.canvas.width, this.canvas.height]]; }
  /** Puts a clip on it: a name, the number of the clip, its place on the stage and its state. Later ones lie on top. */
  add(name, id, m = [1, 0, 0, 1, 0, 0], state = {}) { this.items.push({ name, id, m, s: state }); this.mark(name); return this; }
  remove(name) { const i = this.items.findIndex(t => t.name === name); if (i < 0) return; this.mark(name); this.items.splice(i, 1); }
  has(name) { return this.items.some(t => t.name === name); }
  /** Follows a path like 'mcPages.25': names, or depths where the game gives none. */
  find(path) {
    const [first, ...rest] = path.split('.'), item = this.items.find(t => t.name === first); if (!item) return null; let o = { id: item.id, s: item.s, m: item.m, item }, reach = [];
    for (const k of rest) { const c = this.stage.children(o.id, o.s).find(c => c.name === k || c.depth === +k); if (!c) return null; if (c.effects?.length) reach.push(c); o = { id: c.id, s: c.s, m: Stage.mul(o.m, c.m), hidden: o.hidden || c.hidden, c }; } o.reach = reach; return o;
  }
  /** Box of a part on the stage. */
  rect(path, soft) { const o = this.find(path); if (!o) return null; let b = this.stage.bounds(o.id, o.s, o.m, soft); if (soft) for (const c of o.reach) b = this.stage.grown(b, c, true); return b; }
  mark(path) { const b = this.rect(path, true); if (b) this.dirty.push([Math.floor(b[0] * this.s.x) - this.l - 2, Math.floor(b[1] * this.s.y) - this.t - 2, Math.ceil(b[2] * this.s.x) - this.l + 2, Math.ceil(b[3] * this.s.y) - this.t + 2]); }
  /** The changeable state of a part, made on the way. */
  state(path) { const [first, ...rest] = path.split('.'); let s = this.items.find(t => t.name === first)?.s; for (const k of rest) s = (s.kids ??= {})[k] ??= {}; return s; }
  /** Changes a part: frame, text, hide, alpha, x, y, sx, sy, turn, colour, tint. */
  set(path, change) { const s = this.state(path); if (!s) return; let same = true; for (const k in change) if (s[k] !== change[k]) { same = false; break; } if (same) return; this.mark(path); Object.assign(s, change); this.mark(path); }
  /** Draws what changed. */
  flush() {
    if (!this.dirty.length) return 0; const W = this.canvas.width, H = this.canvas.height, x = this.x, list = []; let n = 0;
    for (let r of this.dirty) { r = [Math.max(0, r[0]), Math.max(0, r[1]), Math.min(W, r[2]), Math.min(H, r[3])]; if (r[0] >= r[2] || r[1] >= r[3]) continue; for (let i = 0; i < list.length; i++) if (Stage.meet(list[i], r)) { r = Stage.join(r, list[i]); list.splice(i, 1); i = -1; } list.push(r); } this.dirty = [];
    for (const r of list) {
      n++; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.save(); x.beginPath(); x.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); x.clip(); x.clearRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); this.stage.cull = r;
      for (const { id, m, s } of this.items) if (!s.hide) this.stage.draw(x, id, s, Stage.mul([this.s.x, 0, 0, this.s.y, -this.l, -this.t], m), null, this.s.y); this.stage.cull = null; x.restore();
    }
    return n;
  }
  /** An invisible button over a part, or over a box of the stage. `data` becomes data-*; `label` is for screen readers. */
  button(where, data, label, least = 0) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label); Object.assign(b.dataset, data); b.where = where; b.least = least; this.buttons.push(b); this.root.append(b); this.place(b); return b; }
  place(b) {
    const o = typeof b.where === 'string' && this.find(b.where); let r = o ? this.stage.visible(o.id, o.s, o.m) : typeof b.where === 'string' ? null : b.where; if (!r) { b.hidden = true; return; } const s = this.s; r = [r[0] * s.cx, r[1] * s.cy, r[2] * s.cx, r[3] * s.cy]; const gx = Math.max(0, b.least - (r[2] - r[0])) / 2, gy = Math.max(0, b.least - (r[3] - r[1])) / 2;
    b.style.cssText = `position:absolute;left:${r[0] - gx}px;top:${r[1] - gy}px;width:${r[2] - r[0] + gx * 2}px;height:${r[3] - r[1] + gy * 2}px`;
  }
  /** Takes it off the screen. A phone counts the memory of a canvas until its size is 0. */
  drop() { this.clear(); this.dirty = []; this.canvas.width = this.canvas.height = 0; this.canvas.remove(); }
  clear() { for (const b of this.buttons) b.remove(); this.buttons = []; this.items = []; this.all(); }
}
/** What a phone without room for another canvas ends in. */
Scene.FULL = 'no room for a canvas';
