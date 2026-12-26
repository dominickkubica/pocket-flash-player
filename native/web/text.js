// Reads the game's own words out of the player's file: notes, prompts and button labels. None of them is stored in this project.
'use strict';
const Words = (() => {
  const Read = typeof Swf === 'undefined' ? require('./swf.js') : Swf, { u16 } = Read;
  const RECORD = 11, FONTS = { 48: 2, 75: 3 }, plain = b => new TextDecoder().decode(b), hex = c => '#' + c.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');

  /** Letters of a font by the number of their shape. */
  function letters(b, t) {
    const flags = b[t.p + 2], name = b[t.p + 4], p = t.p + 5 + name, count = u16(b, p), wide = flags & 8, code = p + 2 + (wide ? 4 : 2) * count, at = wide ? u16(b, code) + u16(b, code + 2) * 65536 : u16(b, code);
    return Array.from({ length: count }, (_, i) => String.fromCharCode(u16(b, p + 2 + at + i * 2)));
  }
  /** Lines of runs {text, colour} of a fixed text. */
  function fixed(b, t, fonts) {
    const r = new Read.Bits(b, t.p + 2); r.rect(); r.matrix(); const g = r.byte(), a = r.byte(), lines = []; let font = [], colour = '#fff', y = 0, last = null;
    for (let f; (f = r.byte());) {
      if (f & 8) font = fonts.get(r.word()) || []; if (f & 4) colour = hex(r.colour(t.c === 33)); if (f & 1) r.word(); if (f & 2) y = r.word(); if (f & 8) r.word();
      const n = r.byte(); let text = ''; for (let i = 0; i < n; i++) { text += font[r.u(g)] ?? ''; r.s(a); } r.p = r.p;
      if (y !== last) { lines.push([]); last = y; } const line = lines[lines.length - 1], end = line[line.length - 1]; if (end && end.colour === colour) end.text += text; else line.push({ text, colour });
    }
    return lines;
  }
  /** First text of a field that scripts fill in later. */
  function field(b, t) {
    const r = new Read.Bits(b, t.p + 2); r.rect(); const f = r.byte(), g = r.byte(); if (f & 1) r.word(); if (g & 128) r.text(); if (f & 1 || g & 128) r.word(); if (f & 4) r.colour(true); if (f & 2) r.word(); if (g & 32) { r.byte(); for (let i = 0; i < 4; i++) r.word(); } r.text();
    const p = r.p; let e = p; if (f & 128) while (b[e]) e++; return plain(b.subarray(p, e)).replace(/<br ?\/?>/g, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
  }

  /** `game`: from Swf.open. */
  function open(game) {
    const b = game.bytes, fonts = new Map(), at = new Map();
    for (const t of Read.tags(b)) if (FONTS[t.c]) fonts.set(u16(b, t.p), letters(b, t)); else if (t.c === RECORD || t.c === 33 || t.c === 37) at.set(u16(b, t.p), t);
    const lines = id => { const t = at.get(id); return !t ? [] : t.c === 37 ? [[{ text: field(b, t), colour: '#fff' }]] : fixed(b, t, fonts); };
    const text = id => lines(id).map(l => l.map(r => r.text).join('')).join(' ').replace(/\s+/g, ' ').trim();
    /** Texts placed in one frame (from 0) of a clip. */
    const inside = (id, frame) => (game.part(id).frames[frame] || []).filter(c => at.has(c.id)).map(c => c.id);
    return { lines, text, inside };
  }
  return { open };
})();
if (typeof module !== 'undefined') module.exports = Words;
