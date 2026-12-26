// The camera, and what fingers do: move and pinch the map, tap things, press buttons, carry a station to its place.
'use strict';
class Camera {
  constructor(mission) { this.m = mission; this.goal = null; this.smooth = true; this.starsMove = true; this.changed = true; }
  /** Screen pixels (CSS) per map unit. */
  get scale() { return this.m.unit * this.m.camera.zoom / 100 / this.dpr; }
  get dpr() { return this.m.w / Screen.w; }
  toMap(x, y) { const { x: cx, y: cy } = this.m.camera, k = this.scale; return [(x - Screen.w / 2) / k - cx, (y - Screen.h / 2) / k - cy]; }
  set(x, y, zoom = this.m.camera.zoom) {
    const c = this.m.camera, edge = Camera.EDGE; c.x = Math.max(-edge, Math.min(edge, x)); c.y = Math.max(-edge, Math.min(edge, y)); c.zoom = Math.max(Camera.MIN, Math.min(Camera.MAX, zoom)); this.changed = true;
  }
  /** Moves the map along with a finger. The training holds the map still (`fixed`) and its size (`sized`) at first. */
  drag(dx, dy) { if (this.fixed) return; this.goal = null; const k = this.scale, c = this.m.camera; this.set(c.x + dx / k, c.y + dy / k); }
  /** Zooms so that map place (mx, my) comes to lie under the screen place (x, y). */
  hold(mx, my, x, y, zoom) { if (this.fixed) return; this.goal = null; this.set(0, 0, this.sized ? undefined : zoom); const k = this.scale; this.set((x - Screen.w / 2) / k - mx, (y - Screen.h / 2) / k - my); }
  /** Glides to a place, or a zoom, as the original does. */
  glide(x, y, zoom = this.goal?.[2] ?? this.m.camera.zoom) { this.goal = [x, y, Math.max(Camera.MIN, Math.min(Camera.MAX, zoom))]; }
  /** Before each picture. Returns whether the view changed. */
  frame(ms) {
    if (this.goal) {
      const c = this.m.camera, f = this.smooth ? 1 - .8 ** (ms / 25) : 1, [x, y, z] = this.goal, dx = x - c.x, dy = y - c.y, dz = z - c.zoom;
      if (Math.abs(dx) + Math.abs(dy) < .5 && Math.abs(dz) < .2) { this.goal = null; this.set(x, y, z); } else this.set(c.x + dx * f, c.y + dy * f, c.zoom + dz * f);
    }
    if (!this.changed) return false;
    this.changed = false; if (this.starsMove) { this.m.camera.stars = this.m.camera.zoom; this.m.placeStars(); } return true;
  }
}
Camera.MIN = 20; Camera.MAX = 300; Camera.EDGE = 3000;

/**
 * `ui` gets: act(button), note(button), tap(x, y), startCarry(button) -> bool, carry(x, y, lift), away(), drop(), stopCarry(), minimap(x, y), slide(element, x) and holds `carrying`.
 * Elements with data-act are buttons, those with data-build can be dragged out as well, data-map is the minimap, data-slide a slider. The bare root is the map.
 */
class Touch {
  constructor(root, camera, ui) {
    this.root = root; this.camera = camera; this.ui = ui; this.fingers = new Map(); this.mode = ''; this.main = null;
    root.addEventListener('pointerdown', e => this.down(e)); root.addEventListener('pointermove', e => this.move(e));
    root.addEventListener('pointerup', e => this.up(e)); root.addEventListener('pointercancel', e => this.cancel(e));
    root.addEventListener('contextmenu', e => e.preventDefault()); root.addEventListener('gesturestart', e => e.preventDefault());
    root.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    // Keyboard and screen readers press buttons without a pointer.
    root.addEventListener('click', e => { if (!e.detail) { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ui.act(b); } });
    root.addEventListener('wheel', e => { const [x, y] = Screen.local(e), [mx, my] = camera.toMap(x, y); camera.hold(mx, my, x, y, camera.m.camera.zoom * Math.exp(-e.deltaY / 600)); }, { passive: true });
  }
  press(b) { if (this.pressed === b) return; if (this.pressed) { this.pressed.classList.remove('down'); this.ui.look?.(this.pressed, false); } this.pressed = b; if (b) { b.classList.add('down'); this.ui.look?.(b, true); } }
  reset() { this.fingers.clear(); this.mode = ''; this.main = null; this.press(null); clearTimeout(this.timer); }
  far(f) { return Math.hypot(f.x - f.x0, f.y - f.y0); }

  down(e) {
    if (e.button > 0) return;
    // The first finger of a new touch: whatever was still noted got lost on the way.
    if (e.isPrimary && this.fingers.size) { if (this.mode === 'carry') this.ui.stopCarry(); this.reset(); }
    // Browsers move a touch to a button close by; next to the structures that would take taps meant for the map.
    const hit = document.elementFromPoint(e.clientX, e.clientY) || this.root, b = hit.closest('[data-act],[data-build],[data-map],[data-slide]'), [x, y] = Screen.local(e), f = { x, y, x0: x, y0: y, t: e.timeStamp, id: e.pointerId };
    try { this.root.setPointerCapture(e.pointerId); } catch { }
    const onMap = hit === this.root; this.fingers.set(e.pointerId, f); f.onMap = onMap;
    // A finger or palm that only rests, on a button or anywhere but the map, does not keep the other hand from playing.
    const rest = this.main; if (rest && /^(button|none|slide|minimap|map)$/.test(this.mode) && !(onMap && rest.onMap) && e.timeStamp - rest.t > Touch.REST && this.far(rest) < Touch.PALM) { clearTimeout(this.timer); this.press(null); rest.button = null; rest.palm = rest.onMap; this.mode = ''; this.main = null; }
    else if (this.fingers.size > 1) {
      const other = [...this.fingers.values()].find(o => o !== f && o.onMap);
      if (!onMap) { if (b?.dataset.act && !b.disabled) f.button = b; return; } // a button under a second finger, pressed on release
      if (other && (this.mode === 'map' || this.mode === 'drag' || this.mode === 'place')) {
        const palm = e.timeStamp - other.t > Touch.REST && this.far(other) < Touch.PALM; other.palm = palm;
        if (!palm) return this.pinch(other, f);
      } else if (this.mode && this.mode !== 'pinch') return;
      else if (this.mode === 'pinch') return;
    }
    this.main = f; f.button = b;
    if (b?.dataset.map !== undefined) { this.mode = 'minimap'; this.ui.minimap(f.x, f.y); }
    else if (b?.dataset.slide !== undefined) { this.mode = 'slide'; this.ui.slide(b, f.x, f.y); }
    else if (b) { this.mode = 'button'; this.press(b); this.waitForNote(b); }
    else if (!onMap) this.mode = 'none';
    else if (this.ui.carrying) { this.mode = 'place'; this.ui.carry(f.x, f.y, 0); }
    else this.mode = 'map';
  }
  waitForNote(b) { clearTimeout(this.timer); if (b.dataset.note && b.dataset.build === undefined) this.timer = setTimeout(() => { if (this.mode === 'button' && this.pressed === b) { this.mode = 'none'; this.press(null); this.ui.note(b); } }, Touch.LONG); }
  pinch(a, b) {
    this.mode = 'pinch'; this.press(null); this.pair = [a, b]; const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    [this.mx, this.my] = this.camera.toMap(x, y); this.gap = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); this.zoom = this.camera.m.camera.zoom;
  }
  move(e) {
    const f = this.fingers.get(e.pointerId); if (!f) return;
    const [x, y] = Screen.local(e), dx = x - f.x, dy = y - f.y; f.x = x; f.y = y;
    if (this.mode === 'pinch') {
      if (!this.pair.includes(f)) return;
      const [a, b] = this.pair; this.camera.hold(this.mx, this.my, (a.x + b.x) / 2, (a.y + b.y) / 2, this.zoom * Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) / this.gap); return;
    }
    // A finger that seemed to rest starts to move: two fingers after all.
    if (f.palm && this.far(f) > Touch.PALM && this.main && this.main !== f && this.main.onMap) { f.palm = false; this.pinch(f, this.main); return; }
    if (f !== this.main) return;
    const far = this.far(f);
    switch (this.mode) {
      case 'map': if (far <= Touch.DRAG) return; this.mode = 'drag'; this.camera.drag(f.x - f.x0, f.y - f.y0); return;
      case 'drag': this.camera.drag(dx, dy); return;
      case 'place': if (far <= Touch.DRAG && !f.moved) return; f.moved = true; if (far > Touch.SLIP && !f.lifted) { f.lifted = performance.now(); this.raise(f); } else this.ui.carry(f.x, f.y, this.lift(f)); return;
      case 'minimap': this.ui.minimap(f.x, f.y); return;
      case 'slide': this.ui.slide(f.button, f.x, f.y); return;
      case 'button': {
        if (far <= (e.timeStamp - f.t < 250 ? Touch.SLIP : Touch.DRAG)) return;
        clearTimeout(this.timer);
        if (f.button.dataset.build !== undefined) { // dragged out of its button
          this.press(null); this.mode = this.ui.startCarry(f.button) ? 'carry' : 'none'; if (this.mode === 'carry') this.ui.carry(f.x, f.y, 1);
        } else if (far > Touch.SLIP) this.press(this.under(f) === f.button ? f.button : null);
        return;
      }
      case 'carry': this.ui.carry(f.x, f.y, 1);
    }
  }
  /** How far a dragged station has risen above its finger. By time, not by distance: otherwise it hardly moves while a finger goes down. */
  lift(f) { return f.lifted ? Math.min(1, (performance.now() - f.lifted) / Touch.RISE) : 0; }
  raise(f) { if (this.main !== f || this.mode !== 'place') return; const lift = this.lift(f); this.ui.carry(f.x, f.y, lift); if (lift < 1) requestAnimationFrame(() => this.raise(f)); }
  /** Button, other part of the interface (null), or the map (undefined) at a finger. */
  under(f) { const e = document.elementFromPoint(...Screen.real(f.x, f.y)); return !e || e === this.root ? undefined : e.closest('[data-act],[data-build]'); }
  up(e) {
    const f = this.fingers.get(e.pointerId); if (!f) return; this.fingers.delete(e.pointerId); [f.x, f.y] = Screen.local(e);
    if (this.mode === 'pinch') {
      if (!this.pair.includes(f)) return;
      // The finger that stays goes on moving the map; a station in hand waits for the next touch.
      const rest = this.pair.find(o => o !== f); this.pair = null; this.main = rest; this.mode = this.fingers.has(rest.id) ? 'drag' : ''; return;
    }
    if (f !== this.main) { if (f.button?.dataset.act && this.under(f) === f.button) this.ui.act(f.button); return; }
    const { mode } = this, held = this.pressed; clearTimeout(this.timer); this.press(null); this.mode = ''; this.main = null;
    // What is left on the glass is resting, not half of the next pinch.
    const at = this.under(f);
    switch (mode) {
      case 'map': return this.ui.tap(f.x, f.y);
      case 'button': if (!held) return; return held.dataset.build !== undefined && f.y0 > this.strip(held) ? this.ui.note(held) : this.ui.act(held);
      case 'place': { // what counts is where the station is, not the finger below it; over the interface it stays in hand, as in the original
        const free = at === undefined || this.under({ x: f.x, y: f.y - Touch.LIFT * this.lift(f) }) === undefined; if (free) this.ui.drop(!f.moved); return;
      }
      case 'carry': if (at === undefined) return this.ui.drop(); if (at !== f.button) this.ui.stopCarry(); else this.ui.away();
    }
  }
  /** Height at which the "Info" part of a structure button begins. */
  strip(b) { if (b.strip) return b.strip; const i = b.querySelector('.info'); return i ? Screen.box(i).y : Infinity; }
  cancel(e) {
    const f = this.fingers.get(e.pointerId); if (!f) return; this.fingers.delete(e.pointerId);
    if (this.mode === 'carry') this.ui.stopCarry();
    if (f === this.main || this.pair?.includes(f)) { this.reset(); }
  }
}
Object.assign(Touch, { DRAG: 7, SLIP: 18, PALM: 12, REST: 400, LONG: 450, LIFT: 46, RISE: 150 });
