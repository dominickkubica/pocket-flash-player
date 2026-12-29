// Draws whole clips of the game's own screen: shapes, letterings, texts, soft light, bevels, masks. What the game's scripts change (frames, words, places) is given as a plain tree of states.
// The drawing order, texts and effects follow the Flash player, so a picture can be laid over the original's.
'use strict';
class Stage {
  /** `game`: from Swf.open. Pictures are fetched by `ready`. */
  constructor(game) {
    this.game = game; this.b = game.bytes; this.fonts = new Map(); this.texts = new Map(); this.kinds = new Map(); this.images = new Map(); this.paths = new WeakMap(); this.boxes = new Map(); this.sheets = new Map(); this.shapes = new Map(); this.spare = new Map(); this.open = []; this.kept = 0;
    for (const t of Swf.tags(this.b)) { if ([11, 33, 37].includes(t.c)) this.kinds.set(Swf.u16(this.b, t.p), t); else if (t.c === 48 || t.c === 75) this.fonts.set(Swf.u16(this.b, t.p), t); }
  }
  /** Loads the pictures used by clip `id` and all inside it. */
  async ready(...ids) {
    const all = this.loaded ||= new Map(); await Promise.all(ids.map(id => { if (!all.has(id)) { const seen = new Set(), wanted = new Set(), go = id => { if (seen.has(id) || !this.game.tag(id)) return; seen.add(id); const p = this.game.part(id); if (!p || p.morph) return; if (p.layers) { for (const { fill } of p.layers) if (fill?.bitmap !== undefined && fill.bitmap !== 65535) wanted.add(fill.bitmap); } else for (const f of p.frames) for (const c of f) go(c.id); }; go(id); all.set(id, Promise.all([...wanted].map(n => this.fetch(n)))); } return all.get(id); }));
  }
  /** One picture; asked for twice at the same time it is read once. */
  fetch(n) { const { images } = this, on = this.coming ||= new Map(); if (images.has(n)) return null; if (!on.has(n)) on.set(n, this.game.bitmap(n).then(im => { images.set(n, im); on.delete(n); })); return on.get(n); }
  /** Lets go of large pictures (more pixels than `most`); they are read again when needed. */
  forget(most) { for (const [id, im] of this.images) if (im && im.width * im.height > most) { im.close?.(); this.images.delete(id); this.game.forget(id); this.loaded = new Map(); } }

  // ---- letters ----
  font(id) {
    const t = this.fonts.get(id); if (!t) return null; if (t.made) return t.made;
    const b = this.b, u = Swf.u16, f = b[t.p + 2], name = b[t.p + 4], p = t.p + 5 + name, n = u(b, p), wide = f & 8, off = i => p + 2 + (wide ? u(b, p + 2 + i * 4) + u(b, p + 4 + i * 4) * 65536 : u(b, p + 2 + i * 2)), glyphs = [], codes = new Map();
    const long = t.c === 75 || f & 4; let q = off(n); for (let i = 0; i < n; i++) { codes.set(long ? u(b, q + i * 2) : b[q + i], i); glyphs.push({ at: off(i), path: null, advance: 0 }); }
    const made = { name: new TextDecoder().decode(b.subarray(t.p + 5, t.p + 5 + name)).replace(/\0/g, ''), bold: !!(f & 1), scale: t.c === 75 ? 20480 : 1024, glyphs, codes, ascent: 0, descent: 0, kern: new Map() }; q += n * (long ? 2 : 1);
    if (f & 128) { const s = (v = u(b, q)) => { q += 2; return v << 16 >> 16; }; made.ascent = u(b, q); made.descent = u(b, q + 2); q += 6; for (const g of glyphs) g.advance = s(); const r = new Swf.Bits(b, q); for (let i = 0; i < n; i++) r.rect(); q = r.p; for (let k = u(b, (q += 2) - 2); k--;) { const l = long ? s() & 65535 : b[q++], m = long ? s() & 65535 : b[q++]; made.kern.set(l * 65536 + m, s()); } }
    return t.made = made;
  }
  /** The letters that stand in for a font which a field names without its outlines. */
  static spare() {
    if (Stage.stand) return Stage.stand; const f = Stage.stand = { name: '', bold: false, scale: Letters.scale, ascent: Letters.ascent, descent: Letters.descent, glyphs: [], codes: new Map(), kern: new Map() };
    for (const [c, [advance, path]] of Object.entries(Letters.glyphs)) { f.codes.set(c.charCodeAt(0), f.glyphs.length); f.glyphs.push({ advance, path: new Path2D(path) }); } return f;
  }
  /** The bold or the plain face of the same font, if the file has it with all its letters. */
  face(font, bold) {
    if (!font || font.bold === bold) return font; if (font.other !== undefined) return font.other || font;
    let best = null; for (const id of this.fonts.keys()) { const f = this.font(id); if (f.name === font.name && f.bold === bold && f.ascent && (!best || f.glyphs.length > best.glyphs.length)) best = f; } font.other = best; return best || font;
  }
  glyph(font, i) {
    const g = font.glyphs[i]; if (!g || g.path) return g?.path; const r = new Swf.Bits(this.b, g.at), path = g.path = new Path2D(); let nf = r.u(4), nl = r.u(4), x = 0, y = 0;
    for (;;) {
      if (r.u(1)) { const line = r.u(1), n = r.u(4) + 2; if (line) { if (r.u(1)) { x += r.s(n); y += r.s(n); } else if (r.u(1)) y += r.s(n); else x += r.s(n); path.lineTo(x, y); } else { const cx = x + r.s(n), cy = y + r.s(n); x = cx + r.s(n); y = cy + r.s(n); path.quadraticCurveTo(cx, cy, x, y); } continue; }
      const f = r.u(5); if (!f) break; if (f & 1) { const n = r.u(5); x = r.s(n); y = r.s(n); path.moveTo(x, y); } if (f & 2) r.u(nf); if (f & 4) r.u(nf); if (f & 8) r.u(nl);
    }
    return path;
  }
  /** A text as runs of letters {font, size, colour, x, y, glyphs: [[number, x]]}, in twips, with its own matrix. */
  fixed(id) {
    const t = this.kinds.get(id); if (t.made) return t.made; const r = new Swf.Bits(this.b, t.p + 2), box = r.rect(), m = r.matrix(), g = r.byte(), a = r.byte(), runs = []; let font = null, colour = [0, 0, 0, 1], size = 240, x = 0, y = 0;
    for (let f; (f = r.byte());) {
      if (f & 8) font = this.font(r.word()); if (f & 4) colour = r.colour(t.c === 33); if (f & 1) x = r.word() << 16 >> 16; if (f & 2) y = r.word() << 16 >> 16; if (f & 8) size = r.word();
      const run = { font, size, colour, y, glyphs: [] }; for (let n = r.byte(); n--;) { run.glyphs.push([r.u(g), x]); x += r.s(a); } r.p = r.p; runs.push(run);
    }
    this.reword(runs); return t.made = { box, m, runs };
  }
  /** Our own words on a button of the original, in its letters: one line in the middle of the old text. */
  reword(runs) {
    if (!runs.length || !runs[0].font?.codes) return; const { font, size, colour } = runs[0], letter = new Map([...font.codes].map(([c, i]) => [i, String.fromCharCode(c)])), said = runs.map(r => r.glyphs.map(g => letter.get(g[0])).join('')).join(' ').replace(/\s+/g, ' ').trim(), words = Stage.WORDS[said]; if (!words) return;
    const l = [...words].map(c => font.codes.get(c.charCodeAt(0))); if (l.includes(undefined)) return; let x = 0; const glyphs = l.map(i => { const g = [i, x]; x += font.glyphs[i].advance * size / font.scale; return g; }), old = runs.flatMap(r => r.glyphs.map(([i, at]) => [at, at + font.glyphs[i].advance * r.size / font.scale])), from = (Math.min(...old.map(o => o[0])) + Math.max(...old.map(o => o[1])) - x) / 2, ys = runs.filter(r => r.glyphs.length).map(r => r.y); for (const g of glyphs) g[1] += from; runs.splice(0, runs.length, { font, size, colour, y: (Math.min(...ys) + Math.max(...ys)) / 2, glyphs });
  }
  /** What a field that scripts fill in looks like. */
  field(id) {
    const t = this.kinds.get(id); if (t.made) return t.made; const r = new Swf.Bits(this.b, t.p + 2), box = r.rect(), f = r.byte(), g = r.byte(), o = { box, colour: [0, 0, 0, 1], size: 240, align: 0, left: 0, right: 0, indent: 0, leading: 0, wrap: !!(f & 64), many: !!(f & 32), rich: !!(g & 2), own: !!(g & 1), text: '' };
    if (f & 1) o.font = this.font(r.word()); if (g & 128) r.text(); if (f & 1 || g & 128) o.size = r.word(); if (f & 4) o.colour = r.colour(true); if (f & 2) r.word(); if (g & 32) { o.align = r.byte(); o.left = r.word(); o.right = r.word(); o.indent = r.word(); o.leading = r.word() << 16 >> 16; } r.text();
    if (f & 128) { const p = r.p; let e = p; while (this.b[e]) e++; o.text = new TextDecoder().decode(this.b.subarray(p, e)); } return t.made = o;
  }
  /** The font of that name that has all letters of the text. */
  named(name, text) { for (const id of this.fonts.keys()) { const f = this.font(id); if (f.name === name && [...text].every(c => c < ' ' || f.codes.has(c.charCodeAt(0)))) return f; } return null; }
  /** Simple marks of the game's own texts: paragraphs, breaks, bold and colours. Gives runs {text, colour, bold}; '\n' ends a line. */
  static marks(text, base) {
    const runs = [], stack = [base], put = s => { if (s) runs.push({ ...stack.at(-1), text: s.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&') }); }; let at = 0;
    for (const m of text.matchAll(/<(\/?)(\w+)([^>]*)>/g)) {
      put(text.slice(at, m.index)); at = m.index + m[0].length; const tag = m[2].toLowerCase();
      if (tag === 'br' || m[1] && tag === 'p') put('\n'); if (tag === 'br' || tag === 'p' && false) continue;
      if (m[1]) { if (stack.length > 1) stack.pop(); } else { const s = { ...stack.at(-1) }, c = /color="#?(\w{6})"/i.exec(m[3]), z = /size="(\d+)"/i.exec(m[3]), al = /align="(\w+)"/i.exec(m[3]), sp = /letterSpacing="(-?[\d.]+)"/i.exec(m[3]), ke = /kerning="(\d)"/i.exec(m[3]), fa = /face="([^"]+)"/i.exec(m[3]); if (sp) s.gap = sp[1] * 20; if (ke) s.pairs = ke[1] === '1'; if (fa) s.face = fa[1]; if (c) s.colour = [0, 2, 4].map(i => parseInt(c[1].slice(i, i + 2), 16)).concat(1); if (z) s.size = z[1] * 20; if (al) s.align = { left: 0, right: 1, center: 2, justify: 3 }[al[1].toLowerCase()]; if (tag === 'b') s.bold = true; stack.push(s); }
    }
    put(text.slice(at)); return runs;
  }
  /** Lines of a filled-in field: letters with their places, in twips from the corner of the field. */
  lay(o, text, colour) {
    if (!o.own && [...text].every(c => Letters.glyphs[c])) o = { ...o, font: Stage.spare(), rich: false };
    // A field with marks starts from the plain face, also where its first text is bold; the others keep the face they name.
    const plain = o.rich ? this.face(o.font, false) : o.font, base = { font: plain, size: o.size, colour: colour || o.colour, align: o.align }, runs = o.rich && /[<&]/.test(text) ? Stage.marks(text, base) : [{ ...base, text }]; for (const r of runs) { if (r.face && r.face !== r.font?.name) r.font = this.named(r.face, r.text) || r.font; if (r.bold) r.font = this.face(r.font, true) || r.font; } const lines = [], width = o.box[1] - o.box[0] - 80; let line = null, y = 0;
    const adv = (r, c, next) => { const f = r.font, i = f.codes.get(c); return i === undefined ? 0 : Math.trunc((f.glyphs[i].advance + (next === undefined ? 0 : f.kern.get(c * 65536 + next) || 0)) * r.size / f.scale); };
    const height = r => [Math.trunc(r.font.ascent * r.size / r.font.scale), Math.trunc(r.font.descent * r.size / r.font.scale)], fresh = r => { const [a, d] = height(r); line = { letters: [], w: 0, a, d, align: r.align, first: !lines.length }; };
    const end = (r, wrapped) => { /* The space at which a line breaks does not count. */ const room = width - o.left - o.right - line.w + (wrapped ? line.tail || 0 : 0), x = o.left + (line.align === 1 ? Math.max(0, room) : line.align === 2 ? Math.max(0, Math.trunc(room / 2)) : 0); lines.push({ letters: line.letters.map(l => ({ ...l, x: l.x + x })), y: y + line.a, w: line.w, top: y, h: line.a + line.d }); y += line.a + line.d + o.leading; fresh(r); };
    for (const r of runs) {
      if (!line) fresh(r); const [a, d] = height(r); line.a = Math.max(line.a, a); line.d = Math.max(line.d, d); const words = r.text.replace(/\r\n?/g, '\n').split(/(\n)|(?<= )/).filter(w => w !== undefined && w !== '');
      for (const w of words) {
        if (w === '\n') { end(r); continue; } const cs = [...w].map(c => c.charCodeAt(0)), step = i => adv(r, cs[i], r.pairs ? cs[i + 1] : undefined) + (r.gap || 0), long = cs.reduce((s, c, i) => s + step(i), 0), bare = w.endsWith(' ') ? long - step(cs.length - 1) : long;
        if (o.wrap && line.w && line.w + bare > width - o.left - o.right) end(r, true); line.tail = long - bare; cs.forEach((c, i) => { const g = r.font.codes.get(c); if (g !== undefined) { line.letters.push({ r, g, x: line.w }); line.w += step(i); } });
      }
    }
    if (line) end(runs.at(-1)); return { lines, h: y };
  }

  // ---- drawing ----
  static mul(p, q) { return [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]]; }
  static tint(p, q) { if (!q) return p; if (!p) return q; return { m: p.m.map((v, i) => v * q.m[i]), a: p.a.map((v, i) => v + q.a[i] * p.m[i]) }; }
  static css([r, g, b, a], t) { if (t) { r = Math.max(0, Math.min(255, r * t.m[0] + t.a[0])); g = Math.max(0, Math.min(255, g * t.m[1] + t.a[1])); b = Math.max(0, Math.min(255, b * t.m[2] + t.a[2])); a = Math.max(0, Math.min(1, a * t.m[3] + t.a[3] / 255)); } return `rgba(${r},${g},${b},${a})`; }
  static units(m) { return [m[0], m[1], m[2], m[3], m[4] / 20, m[5] / 20]; }

  /** A shape filled with a picture: other colours cannot be worked into its fill, they are given to what was drawn. */
  photo(id) { if (this.kinds.has(id) || !this.game.tag(id)) return false; const p = this.game.part(id); return p.photo ??= !!p.layers?.some(l => l.fill?.bitmap !== undefined); }
  /** A shape, not a clip. */
  plain(id) { const p = this.game.part(id); return !!(p.layers || p.morph); }
  /** What is on show in a clip: its children with their states and matrices, lowest first. `s`: {frame (from 1), kids: {name or depth: state}, more: [{id, m, state, depth}], ...}. `more` is what scripts put into the clip: on top, or at `depth` (then masks of the clip cut it). */
  children(id, s = {}) {
    const { frames } = id === Stage.ROOT ? this.game.stage() : this.game.part(id), list = frames[Math.max(0, Math.min(frames.length, s.frame || 1) - 1)] || [];
    const l = (s.only ? list.filter(c => c.name === s.only) : list).map(c => {
      let k = s.kids?.[c.name] ?? s.kids?.[c.depth] ?? {}; if (c.ratio !== undefined && this.game.part(c.id)?.morph) k = { ratio: c.ratio }; let m = Stage.units(c.m); if (k.x !== undefined) m[4] = k.x; if (k.y !== undefined) m[5] = k.y; if (k.sx !== undefined) { m[0] = k.sx; m[1] = 0; } if (k.sy !== undefined) { m[3] = k.sy; m[2] = 0; } if (k.turn) { const a = k.turn * Math.PI / 180, z = Math.cos(a), n = Math.sin(a); m = Stage.mul(m, [z, n, -n, z, 0, 0]); }
      return { ...c, s: k, m, hidden: k.hide || k.alpha === 0 || c.visible === false, tint: k.alpha !== undefined ? { m: [1, 1, 1, k.alpha], a: [0, 0, 0, 0] } : c.colours, effects: k.effects ?? c.effects };
    });
    if (!s.more?.length) return l; for (const [i, q] of s.more.entries()) { const k = q.state || {}; l.push({ id: q.id, depth: q.depth ?? 1e6 + i, name: q.name, s: k, m: q.m || [1, 0, 0, 1, 0, 0], hidden: !!k.hide || k.alpha === 0, tint: k.alpha !== undefined ? { m: [1, 1, 1, k.alpha], a: [0, 0, 0, 0] } : null, effects: k.effects }); } return l.sort((a, b) => a.depth - b.depth);
  }
  /** Box of a thing in the space of `m`: [x0, y0, x1, y1], or null. `soft`: with the reach of soft light. */
  bounds(id, s, m, soft) {
    const b = this.box(id, s, soft); if (!b) return null; const p = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
    if (this.game.tag(id) && !this.kinds.has(id) && !this.plain(id) && (m[1] || m[2])) return this.turned(id, s, m, soft); return [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
  }
  /** The box around what can be seen: what a mask cuts away does not count (a shine moving over a tab, say, is far wider than the tab). For fingers. */
  visible(id, s, m) {
    if (this.kinds.get(id) || !this.game.tag(id) || this.plain(id)) return this.bounds(id, s, m); let o = s?.box ? this.bounds(id, { box: s.box }, m) : null, masks = [];
    for (const c of this.children(id, s)) {
      masks = masks.filter(k => c.depth <= k.until); if (c.hidden) continue; let b = this.visible(c.id, c.s, Stage.mul(m, c.m)); if (c.clip) { masks.push({ until: c.clip, b }); continue; }
      for (const k of masks) b = b && k.b && Stage.meet(b, k.b) ? [Math.max(b[0], k.b[0]), Math.max(b[1], k.b[1]), Math.min(b[2], k.b[2]), Math.min(b[3], k.b[3])] : null; o = Stage.join(o, b);
    }
    return o;
  }
  /** A turned clip: the box around the turned boxes of what is in it. */
  turned(id, s, m, soft) { let o = null; for (const c of this.children(id, s)) if (!c.hidden) o = Stage.join(o, this.grown(this.bounds(c.id, c.s, Stage.mul(m, c.m), soft), c, soft)); return o; }
  static join(a, b) { return !a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }
  static meet(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
  grown(b, c, soft) { if (!soft || !b || !c.effects?.length) return b; let k = 0; for (const e of c.effects) k += e.kind === 6 ? 0 : (e.distance || 0) + 4 * Math.max(e.bx, e.by); return [b[0] - k, b[1] - k, b[2] + k, b[3] + k]; }
  box(id, s, soft) {
    const text = this.kinds.get(id); if (text) { const b = text.c === 37 ? this.field(id).box : this.fixed(id).box; return [b[0] / 20, b[2] / 20, b[1] / 20, b[3] / 20]; } const tag = this.game.tag(id); if (!tag) return s?.box || null; let p = this.game.part(id); if (p.morph) p = p.at(s?.ratio || 0); if (p.layers) { /* The points of mitred corners reach farther than the file says. */ const b = p.bounds, k = (p.points ??= Math.max(0, ...p.layers.map(l => l.line?.join === 2 ? l.line.width * (Math.min(2 * (l.line.limit || 3), 40) - 1) / 40 : 0))) + (soft ? 1 : 0); return [b[0] - k, b[2] - k, b[1] + k, b[3] + k]; }
    const still = !s || !s.kids && !s.box && !s.more, key = id * 1e5 + (s?.frame || 1) * 2 + (soft ? 1 : 0); if (still && this.boxes.has(key)) return this.boxes.get(key);
    let o = s?.box || null; for (const c of this.children(id, s)) if (!c.hidden) o = Stage.join(o, this.grown(this.bounds(c.id, c.s, c.m, soft), c, soft)); if (still) this.boxes.set(key, o); return o;
  }
  /** Draws thing `id` in state `s`; `m` takes its units to pixels. `one`: pixels per unit of the stage, which soft light goes by. */
  draw(x, id, s, m, tint = null, one = 1) {
    if (s?.hide) return; const t = this.kinds.get(id); if (t) return t.c === 37 ? this.drawField(x, id, s, m, tint) : this.drawText(x, id, m, tint);
    if (!this.game.tag(id)) return s?.paint?.(x, m); let p = this.game.part(id); if (p.morph) p = p.at(s?.ratio || 0); if (p.layers) return this.drawShape(x, p, m, tint); const masks = []; masks.back = to => { x = to; };
    s?.before?.(x, m); let gone = 0;
    for (const c of this.children(id, s)) {
      while (masks.length && c.depth > masks.at(-1).until) masks.pop().end(); if (c.hidden || c.depth <= gone) continue;
      const k = Stage.mul(m, c.m), q = Stage.tint(tint, c.tint); if (q && q.m[3] <= 0 && q.a[3] <= 0) continue; if (this.cull) { const b = this.grown(this.bounds(c.id, c.s, k, true), { effects: c.effects?.map(e => ({ ...e, bx: e.bx * one, by: e.by * one, distance: (e.distance || 0) * one })) }, true); if (!b || !Stage.meet(b, this.cull)) { /* Under a mask that is not to be seen, nothing is. */ if (c.clip) gone = c.clip; continue; } }
      if (c.clip) { x = this.masked(x, c, k, one, masks); continue; }
      const how = { 2: 'source-over', 8: 'lighter', 13: 'overlay', 14: 'hard-light', 3: 'multiply', 4: 'screen', 5: 'lighten', 6: 'darken' }[c.blend]; if (c.effects?.length || how || c.cached || q && this.photo(c.id) && (q.m.some((v, i) => i < 3 && v !== 1) || q.a.some(v => v))) this.apart(x, c, k, q, one, how); else this.draw(x, c.id, c.s, k, q, one);
    }
    while (masks.length) masks.pop().end(); s?.after?.(x, m);
  }
  /**
   * What follows is drawn on a sheet and cut to the shape of the mask. Sheets are kept for the next time, and so is the shape while it does not change.
   * A mask makes no picture of its own in the original: what is multiplied or added under it works on what lies below the mask as well. So before such a thing the sheet is laid down (`flush`), and the thing goes straight to the ground, cut (`apart`).
   */
  masked(X, c, k, one, masks) {
    const w = X.canvas.width, h = X.canvas.height, r = this.cull || [0, 0, w, h], size = w + ' ' + h, o = (this.spare.get(size) || []).pop() || new OffscreenCanvas(w, h), g = o.getContext('2d'), key = Stage.lively(c.s) ? '' : `${c.id} ${c.depth} ${JSON.stringify(c.s)} ${k.map(v => v.toFixed(4))} ${size}`, open = this.open;
    const clear = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); }; clear();
    const layer = { X, shape: () => { let a = key && this.shapes.get(key); if (!a) { a = new OffscreenCanvas(w, h); const cull = this.cull, had = this.open; this.cull = null; this.open = []; this.draw(a.getContext('2d'), c.id, c.s, k, Stage.SOLID, one); this.cull = cull; this.open = had; if (key) { if (this.shapes.size > 5) { const [old, was] = this.shapes.entries().next().value; was.width = was.height = 0; this.shapes.delete(old); } this.shapes.set(key, a); } } return a; },
      flush: () => { const a = layer.shape(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(a, 0, 0); X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.drawImage(o, r[0], r[1], r[2] - r[0], r[3] - r[1], r[0], r[1], r[2] - r[0], r[3] - r[1]); clear(); } };
    open.push(layer); masks.push({ until: c.clip, end: () => { layer.flush(); open.splice(open.indexOf(layer), 1); if (!this.spare.has(size)) { this.spare.clear(); this.spare.set(size, []); } this.spare.get(size).push(o); masks.back(X); } }); return g;
  }
  /** Gives the memory of its sheets back at once. */
  free() { for (const c of [...this.spare.values()].flat().concat([...this.shapes.values()])) c.width = c.height = 0; this.spare.clear(); this.shapes.clear(); }
  static scaled(effects, one) { return (effects || []).map(e => e.kind === 6 ? e : ({ ...e, bx: e.bx > 1 ? (e.bx - 1) * one + 1 : e.bx, by: e.by > 1 ? (e.by - 1) * one + 1 : e.by, distance: (e.distance || 0) * one })); }
  /** A box with the full reach of soft light around it. */
  static spread([l, t, r, u], list) {
    for (const e of list) { if (e.kind === 6) continue; const k = [1, 2.1, 2.7, 3.1, 3.5, 3.8, 4, 4.2, 4.4, 4.6, 5, 6, 6, 7, 7][Math.max(1, Math.min(15, e.passes)) - 1], dx = e.distance ? Math.cos(e.angle) * e.distance : 0, dy = e.distance ? Math.sin(e.angle) * e.distance : 0, both = e.kind === 3; l -= k * e.bx + (both ? Math.abs(dx) : Math.max(0, -dx)); r += k * e.bx + (both ? Math.abs(dx) : Math.max(0, dx)); t -= k * e.by + (both ? Math.abs(dy) : Math.max(0, -dy)); u += k * e.by + (both ? Math.abs(dy) : Math.max(0, dy)); } return [l, t, r, u];
  }
  /** The box from which the original counts whole pixels: with everything inside, on show or not, and its soft light. */
  reach(id, s, m, one) {
    if (this.kinds.get(id) || !this.game.tag(id) || this.plain(id)) return this.bounds(id, s, m); let o = null;
    for (const c of this.children(id, s)) { const b = this.reach(c.id, c.s, Stage.mul(m, c.m), one); if (b) o = Stage.join(o, c.effects?.length ? Stage.spread(b, Stage.scaled(c.effects, one)) : b); } return o;
  }
  /** Things with soft light are drawn on a sheet of their own that starts at a whole pixel. */
  apart(x, c, m, tint, one, how) {
    let b = this.reach(c.id, c.s, m, one); if (b && (b[2] - b[0] > 5000 || b[3] - b[1] > 5000)) b = this.bounds(c.id, c.s, m); if (!b || !(b[2] > b[0]) || !(b[3] > b[1])) return; const w = Math.ceil(b[2] - b[0]), h = Math.ceil(b[3] - b[1]); if (w > 5000 || h > 5000) return;
    const list = Stage.scaled(c.effects, one).filter(e => e.kind === 6 || e.passes && (e.kind !== 1 || e.bx > 1 || e.by > 1)); let [l, t, r, u] = Stage.spread([0, 0, w, h], list);
    l = Math.floor(l); t = Math.floor(t); let W = Math.ceil(r) - l, H = Math.ceil(u) - t, X0 = 0, Y0 = 0;
    // Only what can reach the part that shows (`cull`), with room for all its soft light; cut at whole pixels, so that nothing changes there.
    if (this.cull) { const o = [Math.round(b[0] + l), Math.round(b[1] + t)], k = this.cull; let mx = 4, my = 4; for (const e of list) if (e.kind !== 6) { mx += .5 * Math.min(255, e.bx) * e.passes + (e.distance || 0) + 2; my += .5 * Math.min(255, e.by) * e.passes + (e.distance || 0) + 2; } X0 = Math.max(0, Math.floor(k[0] - o[0] - mx)); Y0 = Math.max(0, Math.floor(k[1] - o[1] - my)); W = Math.min(W, Math.ceil(k[2] - o[0] + mx)) - X0; H = Math.min(H, Math.ceil(k[3] - o[1] + my)) - Y0; if (W <= 0 || H <= 0) return; }
    const dye = tint && (tint.m.some((v, i) => i < 3 && v !== 1) || tint.a.some(v => v)) ? tint : null, key = (list.length || dye) && !Stage.lively(c.s) ? `${c.id} ${c.depth} ${JSON.stringify(c.s)} ${JSON.stringify(list)} ${m.slice(0, 4).map(v => v.toFixed(4))} ${(m[4] - b[0]).toFixed(2)} ${(m[5] - b[1]).toFixed(2)} ${W} ${H} ${X0} ${Y0} ${dye ? JSON.stringify(dye) : ''}` : ''; let sheet = key && this.sheets.get(key);
    if (sheet) { this.sheets.delete(key); this.sheets.set(key, sheet); } else {
      sheet = new OffscreenCanvas(W, H); const g = sheet.getContext('2d', { willReadFrequently: list.length > 0 || !!dye }), cull = this.cull, open = this.open; this.cull = cull ? [0, 0, W, H] : null; this.open = []; this.draw(g, c.id, c.s.over ? { ...c.s, kids: { ...c.s.kids, [c.s.over]: { hide: true } } } : c.s, [m[0], m[1], m[2], m[3], m[4] - b[0] - l - X0, m[5] - b[1] - t - Y0], null, one); this.cull = cull; this.open = open;
      if (list.length || dye) { const d = g.getImageData(0, 0, W, H); for (const e of list) Stage.light(d.data, W, H, e); if (dye) Stage.light(d.data, W, H, { kind: 6, matrix: [0, 1, 2, 3].flatMap(i => [0, 1, 2, 3].map(j => i === j ? dye.m[i] : 0).concat(dye.a[i])) }); g.putImageData(d, 0, 0); }
      if (key) { this.sheets.set(key, sheet); this.kept += W * H; for (const [k, v] of this.sheets) { if (this.kept < Stage.KEEP || v === sheet) break; this.sheets.delete(k); this.kept -= v.width * v.height; v.width = v.height = 0; } }
    }
    if (how && how !== 'source-over' && this.open.length) { const X = Math.round(b[0] + l) + X0, Y = Math.round(b[1] + t) + Y0, cut = new OffscreenCanvas(W, H), g = cut.getContext('2d'); for (const o of [...this.open].reverse()) o.flush(); g.drawImage(sheet, 0, 0); g.globalCompositeOperation = 'destination-in'; for (const o of this.open) g.drawImage(o.shape(), -X, -Y); sheet = cut; x = this.open[0].X; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = tint && !dye ? Math.max(0, Math.min(1, tint.m[3])) : 1; x.globalCompositeOperation = how || 'source-over'; x.drawImage(sheet, Math.round(b[0] + l) + X0, Math.round(b[1] + t) + Y0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    // `over`: the depth of a part that lies on top without the soft light, at the same pixels.
    if (c.s?.over) { const X = Math.round(b[0] + l), Y = Math.round(b[1] + t); for (const o of this.children(c.id, c.s)) if (o.depth === c.s.over) this.draw(x, o.id, o.s, Stage.mul([m[0], m[1], m[2], m[3], m[4] - b[0] - l + X, m[5] - b[1] - t + Y], o.m), Stage.tint(tint, o.tint), one); }
  }
  /** Whether something in there draws itself, which cannot be kept. */
  static lively(s) { return !!s && (!!s.paint || !!s.before || !!s.after || s.passing || !!s.kids && Object.values(s.kids).some(Stage.lively) || !!s.more && s.more.some(q => Stage.lively(q.state))); }
  /** The things that a state puts into clips (`more`), at any depth: their pictures must be ready too. */
  static guests(s, l = []) { if (s) { for (const q of s.more || []) { l.push(q.id); Stage.guests(q.state, l); } for (const k of Object.values(s.kids || {})) Stage.guests(k, l); } return l; }
  /** One box blur of a channel, along rows (`step` 1) or columns, with the fractional ends and the rounding down of the original. */
  static blur(a, w, h, size, across) {
    const n = across ? w : h, D = Math.min(255, size), radius = (D - 1) / 2; if (radius <= 0) return a; const m = Math.ceil(radius) - 1, f = Math.floor((radius - m) * 255) / 255, out = new Float32Array(a.length);
    if (across) {
      for (let j = 0; j < h; j++) {
        const o = j * w; let sum = 0, u = 0; while (u < w && !a[o + u]) u++; if (u === w) continue; for (let i = 0; i <= m && i < n; i++) sum += a[o + i]; const from = Math.max(0, u - m - 1);
        for (let i = 0; i < from; i++) { const r = i + m + 1; if (r < n) sum += a[o + r]; }
        for (let i = from; i < n; i++) { const l = i - m - 1, r = i + m + 1, R = r < n ? a[o + r] : 0; out[o + i] = Math.floor((sum + f * ((l >= 0 ? a[o + l] : 0) + R)) / D + 1e-4); sum += R; if (i >= m) sum -= a[o + i - m]; }
      } return out;
    }
    // Columns are done side by side, row after row, as they lie in memory.
    const sum = new Float64Array(w), none = new Float32Array(w), row = i => i >= 0 && i < h ? a.subarray(i * w, i * w + w) : none; for (let i = 0; i <= m && i < n; i++) { const R = row(i); for (let j = 0; j < w; j++) sum[j] += R[j]; }
    for (let i = 0; i < n; i++) { const L = row(i - m - 1), R = row(i + m + 1), M = row(i - m), O = out.subarray(i * w, i * w + w); for (let j = 0; j < w; j++) { const s = sum[j], r = R[j]; O[j] = Math.floor((s + f * (L[j] + r)) / D + 1e-4); sum[j] = s + r - M[j]; } }
    return out;
  }
  /** 256 colours along the stops of a glow that changes its colour. */
  static ramp(stops) { const o = new Float32Array(1024); for (let i = 0; i < 256; i++) { const v = i / 255; let k = 0; while (k < stops.length - 1 && stops[k + 1][0] < v) k++; const [p, a] = stops[k], [q, b] = stops[Math.min(k + 1, stops.length - 1)], u = q > p ? Math.max(0, Math.min(1, (v - p) / (q - p))) : v < p ? 0 : 1; for (let n = 0; n < 4; n++) o[i * 4 + n] = (a[n] + (b[n] - a[n]) * u) * (n === 3 ? 255 : 1); } return o; }
  /** Takes the fast arithmetic for soft light (web/light.wasm) into use; without it the plain one below does the same more slowly. */
  static async quick(bytes) { try { Stage.fast = (await WebAssembly.instantiate(bytes, {})).instance.exports; } catch { Stage.fast = null; } return !!Stage.fast; }
  static light(d, w, h, e) {
    const F = Stage.fast; if (F && e.kind < 4 && w * h < 7e6) {
      const n = w * h * 4, at = F.space(w * h); new Uint8Array(F.memory.buffer, at, n).set(d); const dx = e.distance ? Math.cos(e.angle) * e.distance : 0, dy = e.distance ? Math.sin(e.angle) * e.distance : 0, C = e.colour, S = e.shade || [0, 0, 0, 0]; if (e.kind === 1) F.haze(w, h, e.bx, e.by, e.passes); else F.light(w, h, e.kind, e.bx, e.by, e.passes, dx, dy, e.strength, (e.inside ? 1 : 0) | (e.knock ? 2 : 0) | (e.keep ? 4 : 0) | (e.top ? 8 : 0), ...C, ...S); d.set(new Uint8Array(F.memory.buffer, at, n)); return;
    }
    if (e.kind === 6) { const M = e.matrix; for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3]; if (a) for (let k = 0; k < 4; k++) d[i + k] = M[k * 5] * r + M[k * 5 + 1] * g + M[k * 5 + 2] * b + M[k * 5 + 3] * a + M[k * 5 + 4]; } return; }
    if (e.kind === 1) {
      const all = [0, 1, 2, 3].map(q => { let a = new Float32Array(w * h); let any = 0; for (let i = 0; i < a.length; i++) any += a[i] = q < 3 ? d[i * 4 + q] * d[i * 4 + 3] / 255 : d[i * 4 + 3]; if (any) for (let i = 0; i < e.passes; i++) { a = Stage.blur(a, w, h, e.bx, true); a = Stage.blur(a, w, h, e.by, false); } return a; });
      for (let i = 0; i < w * h; i++) { const A = all[3][i]; for (let q = 0; q < 3; q++) d[i * 4 + q] = A ? Math.min(255, all[q][i] * 255 / A) : 0; d[i * 4 + 3] = A; } return;
    }
    let a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; for (let i = 0; i < e.passes; i++) { a = Stage.blur(a, w, h, e.bx, true); a = Stage.blur(a, w, h, e.by, false); }
    const dx = e.distance ? Math.cos(e.angle) * e.distance : 0, dy = e.distance ? Math.sin(e.angle) * e.distance : 0, at = (x, y) => { if (x < -.5 || y < -.5 || x > w - .5 || y > h - .5) return 0; const X = Math.max(0, Math.min(w - 1, x)), Y = Math.max(0, Math.min(h - 1, y)), i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, p = j * w + i, q = u ? 1 : 0, r = v ? w : 0; return (a[p] * (1 - u) + a[p + q] * u) * (1 - v) + (a[p + r] * (1 - u) + a[p + r + q] * u) * v; };
    /* Where there is neither a thing nor its light around, nothing changes. */ const skip = e.kind === 2 || e.kind === 0 && !e.inside, ox = Math.floor(-dx), oy = Math.floor(-dy), near = (x, y) => { for (let j = y + oy; j < y + oy + 2; j++) if (j >= 0 && j < h) for (let i = x + ox; i < x + ox + 2; i++) if (i >= 0 && i < w && a[j * w + i]) return true; return false; }; const one = v => v < 0 ? 0 : v > 1 ? 1 : v, C = e.colour, S = e.shade, ramp = e.stops && Stage.ramp(e.stops);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const k = i * 4, A = d[k + 3] / 255; let r, g, b, t; if (skip && !d[k + 3] && !near(x, y)) continue; const own = [d[k] * A, d[k + 1] * A, d[k + 2] * A, A];
      if (e.kind === 4 || e.kind === 7) {
        const v = e.kind === 4 ? one(at(x - dx, y - dy) / 255 * e.strength) : one(.5 + (at(x + dx, y + dy) - at(x - dx, y - dy)) / 510 * e.strength), c = (Math.round(v * 255)) * 4, a0 = ramp[c + 3] / 255, full = e.top, inn = e.inside, f = full ? 1 : inn ? A : 1 - A, keep = e.knock ? 0 : full || inn ? 1 - a0 : 1;
        r = ramp[c] * a0 * f + own[0] * keep; g = ramp[c + 1] * a0 * f + own[1] * keep; b = ramp[c + 2] * a0 * f + own[2] * keep; t = a0 * f + A * keep;
      } else if (e.kind === 3) {
        const p = at(x + dx, y + dy) / 255, q = at(x - dx, y - dy) / 255, hi = one((p - q) * e.strength) * C[3], lo = one((q - p) * e.strength) * S[3]; t = hi + lo; if (!t && !e.knock) continue; r = C[0] * hi + S[0] * lo; g = C[1] * hi + S[1] * lo; b = C[2] * hi + S[2] * lo;
        const inn = e.top || e.inside, out = e.top || !e.inside, f = inn && out ? 1 : inn ? A : 1 - A, keep = e.knock ? 0 : inn ? 1 - t : 1; r = r * f + own[0] * keep; g = g * f + own[1] * keep; b = b * f + own[2] * keep; t = t * f + A * keep;
      } else {
        const v = at(x - dx, y - dy) / 255, z = C[3] * one((e.inside ? 1 - v : v) * e.strength), f = z * (e.inside ? A : e.knock || e.keep ? 1 - A : 1), keep = e.knock || !e.keep ? 0 : e.inside ? 1 - z : 1; if (!f && keep === 1) continue; r = C[0] * f + own[0] * keep; g = C[1] * f + own[1] * keep; b = C[2] * f + own[2] * keep; t = f + A * keep;
      }
      const q = t > 0 ? 1 / t : 0; d[k] = r * q; d[k + 1] = g * q; d[k + 2] = b * q; d[k + 3] = t * 255;
    }
  }
  /** The Flash player prepares a shape for the size it first sees and keeps it up to twice or half that size, with up to four sizes at hand. Hairlines come out thinner or thicker by that. */
  near(part, size) {
    const l = part.sizes ??= []; let best = -1, off = Infinity; l.forEach((s, i) => { const r = size / s; if (r <= 2 && r >= .5 && Math.abs(r - 1) < off) { off = Math.abs(r - 1); best = i; } });
    if (best >= 0) { l.push(...l.splice(best, 1)); return l.at(-1); } if (l.length === 4) l.shift(); l.push(size); return size;
  }
  drawShape(x, part, m, tint) {
    const size = this.near(part, Math.hypot(m[0] + m[2], m[1] + m[3]) / Math.SQRT2 || 1), M = [m[0] / 20, m[1] / 20, m[2] / 20, m[3] / 20, m[4], m[5]]; x.globalCompositeOperation = 'source-over';
    for (const layer of part.layers) {
      let path = this.paths.get(layer); if (!path) { path = new Path2D(); for (const run of layer.path) { path.moveTo(run[0][0], run[0][1]); for (let i = 1; i < run.length; i++) { const p = run[i]; if (p.length === 4) path.quadraticCurveTo(...p); else path.lineTo(p[0], p[1]); } /* An outline that ends where it began has a corner there too. */ const z = run.at(-1), n = z.length; if (layer.line && run.length > 2 && z[n - 2] === run[0][0] && z[n - 1] === run[0][1]) path.closePath(); } this.paths.set(layer, path); }
      x.setTransform(...M); x.globalAlpha = 1; const { fill, line, seam } = layer;
      const style = f => {
        if (f.colour) return Stage.css(f.colour, tint); if (f.gradient) { const g = f.gradient === 'linear' ? x.createLinearGradient(-16384, 0, 16384, 0) : x.createRadialGradient(f.focus * 16384, 0, 0, 0, 0, 16384); for (const [o, c] of f.stops) g.addColorStop(o, Stage.css(c, tint)); return g; }
        const im = this.images.get(f.bitmap); if (tint) x.globalAlpha = Math.max(0, Math.min(1, tint.m[3])); return im && x.createPattern(im, f.repeat ? 'repeat' : 'no-repeat');
      };
      if (fill) { const st = style(fill); if (!st) continue; x.fillStyle = st; if (fill.bitmap !== undefined) { /* Pictures with hard pixels stay so at their own size; shown larger (a phone has 2.5 times the pixels) they would be blocks. */ const larger = !!fill.m && Math.hypot(fill.m[0], fill.m[1]) * size / 20 > 1.05; x.imageSmoothingEnabled = fill.smooth || larger; x.imageSmoothingQuality = larger && !fill.smooth ? 'high' : 'low'; } if (!fill.m) x.fill(path, 'evenodd'); else { x.save(); x.clip(path, 'evenodd'); x.transform(...fill.m); const k = fill.m, d = k[0] * k[3] - k[1] * k[2]; if (Math.abs(d) < 1e-12) { /* A gradient without any size shows its first colour. */ x.restore(); if (fill.gradient) { x.fillStyle = Stage.css(fill.stops[0][1], tint); x.fill(path, 'evenodd'); } continue; } x.restore(); this.through(x, path, fill.m, M, st); } }
      else if (seam) { if (tint && tint.m[3] < 1) continue; x.strokeStyle = Stage.along(x, seam, tint); x.lineWidth = 36 / (Math.hypot(m[0] + m[2], m[1] + m[3]) / Math.SQRT2 || 1); x.lineCap = 'butt'; x.lineJoin = 'round'; x.stroke(path); }
      else { x.strokeStyle = line.fill ? Stage.along(x, line.fill, tint) : Stage.css(line.colour, tint); x.lineWidth = Math.max(line.width, 20 / size); x.lineCap = ['round', 'butt', 'square'][line.cap || 0]; x.lineJoin = ['round', 'bevel', 'miter'][line.join || 0]; x.miterLimit = 2 * (line.limit || 3); /* Flash measures the point from the corner, canvas across the whole joint. */ x.stroke(path); }
    }
  }
  /** A colour or gradient for lines: a gradient's own matrix is worked into its ends, since the line itself must not be stretched by it. */
  static along(x, f, tint) {
    if (!f.gradient) return Stage.css(f.colour, tint); const m = f.m, px = m[4], py = m[5]; let g; if (f.gradient === 'linear') { const l = Math.hypot(m[2], m[3]) || 1, nx = m[3] / l, ny = -m[2] / l, w = (m[0] * nx + m[1] * ny) * 16384; g = x.createLinearGradient(px - nx * w, py - ny * w, px + nx * w, py + ny * w); }
    else g = x.createRadialGradient(px + f.focus * m[0] * 16384, py + f.focus * m[1] * 16384, 0, px, py, 16384 * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]))); for (const [o, c] of f.stops) g.addColorStop(o, Stage.css(c, tint)); return g;
  }
  /** Fills `path` (in the space of M) with a style that has its own matrix. */
  through(x, path, k, M, style) {
    const d = k[0] * k[3] - k[1] * k[2], inverse = new DOMMatrix([k[3] / d, -k[1] / d, -k[2] / d, k[0] / d, (k[2] * k[5] - k[3] * k[4]) / d, (k[1] * k[4] - k[0] * k[5]) / d]), p = new Path2D(); p.addPath(path, inverse); x.setTransform(...M); x.transform(...k); x.fillStyle = style; x.fill(p, 'evenodd');
  }
  letters(x, font, i, m, size) { const p = this.glyph(font, i); if (!p) return; const k = size / font.scale / 20; x.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4], m[5]); x.fill(p, 'nonzero'); }
  drawText(x, id, m, tint) {
    const t = this.fixed(id), M = Stage.mul(m, Stage.units(t.m)); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    for (const r of t.runs) { x.fillStyle = Stage.css(r.colour, tint); for (const [i, at] of r.glyphs) this.letters(x, r.font, i, Stage.mul(M, [1, 0, 0, 1, at / 20, r.y / 20]), r.size); }
  }
  drawField(x, id, s, m, tint) {
    const o = this.field(id), text = s?.text ?? o.text; if (!text) return; const { lines, h } = this.lay(o, String(text), s?.colour), over = h + 80 > o.box[3] - o.box[2] && lines.length > 1; if (over) { x.save(); x.setTransform(...m); x.beginPath(); x.rect(o.box[0] / 20, o.box[2] / 20, (o.box[1] - o.box[0]) / 20, (o.box[3] - o.box[2]) / 20); x.clip(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; let last = null;
    for (const l of lines) for (const { r, g, x: at } of l.letters) { if (last !== r) { x.fillStyle = Stage.css(r.colour, tint); last = r; } this.letters(x, r.font, g, Stage.mul(m, [1, 0, 0, 1, (o.box[0] + 40 + at) / 20, (o.box[2] + 40 + l.y) / 20]), r.size); }
    if (over) x.restore();
  }
}
/** Number of the whole stage as a clip. */
/** Flash cuts by the outline of a mask, however faint its colours are. */
Stage.SOLID = { m: [1, 1, 1, 1], a: [0, 0, 0, 255] };
Stage.ROOT = -1;
Stage.WORDS = { 'Submit Round Number': 'Try Again' };
/** Pixels of finished soft light kept for the next time. */
Stage.KEEP = 12e6;
if (typeof module !== 'undefined') module.exports = Stage;
