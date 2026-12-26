// Runs the game's own scripts from the player's file, for the parts that are data rather than rules: level setups and texts.
// It is only used while loading. The rules that run in every step are in sim/.
'use strict';
const Script = (() => {
  /** A script object. Properties are listed newest first, as Flash does. */
  class Thing {
    constructor(proto) { this.p = new Map(); this.proto = proto; }
    get(k) { for (let t = this; t; t = t.proto) { if (t.p.has(k)) return t.p.get(k); if (t.lazy) { const v = t.lazy(k); if (v !== undefined) { t.p.set(k, v); return v; } } } }
    has(k) { return this.get(k) !== undefined || this.p.has(k); }
    set(k, v) { this.p.set(k, v); this.changed?.(k, v); }
    keys() { return [...this.p.keys()].reverse(); }
  }
  class List extends Thing {
    constructor(a = []) { super(LIST); this.a = a; }
    get(k) { if (k === 'length') return this.a.length; return /^\d+$/.test(k) ? this.a[+k] : super.get(k); }
    set(k, v) { if (k === 'length') this.a.length = v; else if (/^\d+$/.test(k)) this.a[+k] = v; else super.set(k, v); }
    keys() { return [...super.keys(), ...Object.keys(this.a).reverse()]; }
  }
  const LIST = new Thing(), of = o => { const t = new Thing(); for (const k in o) t.p.set(k, o[k]); return t; };
  for (const [k, f] of Object.entries({
    push: (t, ...v) => t.a.push(...v), pop: t => t.a.pop(), shift: t => t.a.shift(), concat: (t, ...v) => new List(t.a.concat(...v.map(x => x instanceof List ? x.a : x))),
    join: (t, s = ',') => t.a.map(text).join(s), splice: (t, ...v) => new List(t.a.splice(...v)), slice: (t, ...v) => new List(t.a.slice(...v)),
  })) LIST.p.set(k, f);

  const number = v => v instanceof Thing || v === undefined || typeof v === 'function' ? NaN : v === null ? 0 : typeof v === 'string' ? (v.trim() === '' ? NaN : Number(v)) : Number(v);
  const whole = v => { const n = number(v); return Number.isFinite(n) ? n | 0 : 0; };
  const text = v => v instanceof List ? v.a.map(text).join(',') : v instanceof Thing ? v.label || '[object Object]' : String(v);
  const truth = v => typeof v === 'string' ? v.length > 0 : v instanceof Thing || typeof v === 'function' ? true : !!v && v === v;
  const same = (x, y) => (x == null && y == null) || (typeof x === 'object' || typeof y === 'object' || typeof x === 'function' ? x === y : typeof x === typeof y ? x === y : x == null || y == null ? false : number(x) === number(y));
  const less = (x, y) => { if (typeof x === 'string' && typeof y === 'string') return x < y; const a = number(x), b = number(y); return a !== a || b !== b ? undefined : a < b; };
  const PROPS = ['_x', '_y', '_xscale', '_yscale', '_currentframe', '_totalframes', '_alpha', '_visible', '_width', '_height', '_rotation', '_target', '_framesloaded', '_name'];

  /** `b`: the game file. `host`: root, global, random(n), unit(). */
  function machine(b, host) {
    const { root, global } = host, view = new DataView(b.buffer, b.byteOffset, b.byteLength), u16 = p => b[p] | b[p + 1] << 8, s16 = p => u16(p) << 16 >> 16;
    let at = 0; const word = p => { let s = ''; while (b[p]) s += String.fromCharCode(b[p++]); at = p + 1; return s; }, swap = new DataView(new ArrayBuffer(8));
    const invoke = (f, self, args, made) => typeof f === 'function' ? f(self, ...args) : f instanceof Thing && f.run ? f.run(self, args, made) : undefined;
    const member = (o, k) => o instanceof Thing ? o.get(text(k)) : typeof o === 'string' ? (k === 'length' ? o.length : { charAt: (s, i) => s.charAt(i), substr: (s, i, n) => s.substr(i, n), split: (s, d) => new List(s.split(d)), indexOf: (s, x) => s.indexOf(x), toUpperCase: s => s.toUpperCase(), toLowerCase: s => s.toLowerCase(), charCodeAt: (s, i) => s.charCodeAt(i) }[k]) : undefined;
    const make = (f, args) => { if (typeof f === 'function') return f(null, ...args); if (!(f instanceof Thing)) return undefined; const o = new Thing(f.get('prototype')); const r = invoke(f, o, args, o); return r instanceof Thing ? r : o; };

    function define(start, end, names, regs, flags, pool, scope) {
      const f = new Thing(); f.set('prototype', new Thing());
      f.run = (self, args) => {
        const local = new Thing(), r = []; let n = 1;
        if (flags & 1) r[n++] = self; if (flags & 4) r[n++] = new List(args); if (flags & 16) r[n++] = superOf(self, f); if (flags & 64) r[n++] = root; if (flags & 128) r[n++] = self instanceof Thing ? self.get('_parent') : undefined; if (flags & 256) r[n++] = global;
        names.forEach((k, i) => { if (regs[i]) r[regs[i]] = args[i]; else local.p.set(k, args[i]); });
        return run(start, end, { self, local, scope: [local, ...scope], r, pool, f });
      };
      return f;
    }
    const superOf = (self, f) => { const s = new Thing(f.base && f.base.get('prototype')); s.run = (_, args) => invoke(f.base, self, args); return s; };

    function run(p, end, c) {
      const st = [], pop = () => st.pop(), args = () => { const n = whole(pop()), a = []; for (let i = 0; i < n; i++) a.push(pop()); return a; };
      const lookup = k => {
        if (k === 'this') return c.self; if (k === '_root') return root; if (k === '_global') return global; if (k === 'super') return superOf(c.self, c.f);
        for (const s of c.scope) if (s.has(k)) return s.get(k); return global.get(k);
      };
      let r = c.r, pool = c.pool;
      for (let n = 0; ; n++) {
        if (n > 5e7) throw Error('script does not end'); if (p === end || p < 0 || p >= b.length) return;
        const op = b[p++]; let len = 0; if (op & 128) { len = u16(p); p += 2; } const d = p; p += len;
        switch (op) {
          case 0: return;
          case 0x88: { pool = []; at = d + 2; for (let i = u16(d); i--;) pool.push(word(at)); break; }
          case 0x96: for (let q = d; q < d + len;) { const y = b[q++]; if (y === 0) { st.push(word(q)); q = at; } else if (y === 1) { st.push(view.getFloat32(q, true)); q += 4; } else if (y === 2) st.push(null); else if (y === 3) st.push(undefined); else if (y === 4) st.push(r[b[q++]]); else if (y === 5) st.push(!!b[q++]); else if (y === 6) { swap.setUint32(0, view.getUint32(q, true)); swap.setUint32(4, view.getUint32(q + 4, true)); st.push(swap.getFloat64(0)); q += 8; } else if (y === 7) { st.push(view.getInt32(q, true)); q += 4; } else if (y === 8) st.push(pool[b[q++]]); else if (y === 9) { st.push(pool[u16(q)]); q += 2; } else throw Error('push type ' + y); } break;
          case 0x99: p += s16(d); break;
          case 0x9d: if (truth(pop())) p += s16(d); break;
          case 0x0a: { const y = number(pop()); st.push(number(pop()) + y); break; } case 0x0b: { const y = number(pop()); st.push(number(pop()) - y); break; }
          case 0x0c: { const y = number(pop()); st.push(number(pop()) * y); break; } case 0x0d: { const y = number(pop()); st.push(number(pop()) / y); break; } case 0x3f: { const y = number(pop()); st.push(number(pop()) % y); break; }
          case 0x47: { const y = pop(), x = pop(), s = v => typeof v === 'string' || v instanceof Thing; st.push(s(x) || s(y) ? text(x) + text(y) : number(x) + number(y)); break; }
          case 0x21: { const y = pop(); st.push(text(pop()) + text(y)); break; }
          case 0x0e: case 0x49: { const y = pop(); st.push(same(pop(), y)); break; } case 0x66: { const y = pop(); st.push(pop() === y); break; }
          case 0x0f: case 0x48: { const y = pop(); st.push(less(pop(), y)); break; } case 0x67: { const y = pop(); st.push(less(y, pop())); break; }
          case 0x10: { const y = truth(pop()); st.push(truth(pop()) && y); break; } case 0x11: { const y = truth(pop()); st.push(truth(pop()) || y); break; } case 0x12: st.push(!truth(pop())); break;
          case 0x60: { const y = whole(pop()); st.push(whole(pop()) & y); break; } case 0x61: { const y = whole(pop()); st.push(whole(pop()) | y); break; } case 0x62: { const y = whole(pop()); st.push(whole(pop()) ^ y); break; }
          case 0x63: { const y = whole(pop()); st.push(whole(pop()) << y); break; } case 0x64: { const y = whole(pop()); st.push(whole(pop()) >> y); break; } case 0x65: { const y = whole(pop()); st.push(whole(pop()) >>> y); break; }
          case 0x17: pop(); break; case 0x18: st.push(whole(pop())); break; case 0x4a: st.push(number(pop())); break; case 0x4b: st.push(text(pop())); break;
          case 0x4c: st.push(st[st.length - 1]); break; case 0x4d: { const x = pop(), y = pop(); st.push(x, y); break; } case 0x50: st.push(number(pop()) + 1); break; case 0x51: st.push(number(pop()) - 1); break;
          case 0x1c: st.push(lookup(text(pop()))); break;
          case 0x1d: { const v = pop(), k = text(pop()); (c.scope.find(s => s.has(k)) || c.scope[c.scope.length - 1]).set(k, v); break; }
          case 0x3c: { const v = pop(); c.local.set(text(pop()), v); break; } case 0x41: { const k = text(pop()); if (!c.local.has(k)) c.local.set(k, undefined); break; }
          case 0x26: pop(); break; case 0x30: st.push(host.random(whole(pop()))); break; case 0x34: st.push(0); break;
          case 0x3a: { const k = text(pop()), o = pop(); if (o instanceof Thing) o.p.delete(k); st.push(true); break; } case 0x3b: { const k = text(pop()); for (const s of c.scope) if (s.p.delete(k)) break; st.push(true); break; }
          case 0x3d: { const k = text(pop()), a = args(); st.push(invoke(lookup(k), c.self, a)); break; }
          case 0x52: { const m = pop(), o = pop(), a = args(); st.push(m === undefined || m === '' ? invoke(o, c.self, a) : invoke(member(o, m), o, a)); break; }
          case 0x40: { const k = text(pop()), a = args(); st.push(make(lookup(k), a)); break; } case 0x53: { const m = pop(), o = pop(), a = args(); st.push(make(m === undefined || m === '' ? o : member(o, m), a)); break; }
          case 0x3e: return pop();
          case 0x42: st.push(new List(args())); break; case 0x43: { const o = new Thing(), list = []; for (let i = whole(pop()); i--;) { const v = pop(); list.push([text(pop()), v]); } for (const [k, v] of list) o.set(k, v); st.push(o); break; }
          case 0x44: { const v = pop(); st.push(v === null ? 'null' : v instanceof Thing ? v.run ? 'function' : v.clip ? 'movieclip' : 'object' : typeof v); break; }
          case 0x46: case 0x55: { const o = op === 0x55 ? pop() : lookup(text(pop())); st.push(null); if (o instanceof Thing) for (const k of o.keys().reverse()) st.push(k); break; }
          case 0x4e: { const m = pop(); st.push(member(pop(), m)); break; } case 0x4f: { const v = pop(), m = text(pop()), o = pop(); if (o instanceof Thing) o.set(m, v); break; }
          case 0x54: { const k = pop(), o = pop(); let t = o instanceof Thing ? o.proto : null; const q = k instanceof Thing ? k.get('prototype') : null; while (t && t !== q) t = t.proto; st.push(!!t); break; }
          case 0x87: r[b[d]] = st[st.length - 1]; break;
          case 0x22: { const i = whole(pop()), t = pop(); st.push((t === '' || t === undefined ? c.self : t)?.get?.(PROPS[i])); break; } case 0x23: { const v = pop(), i = whole(pop()), t = pop(); (t === '' || t === undefined ? c.self : t)?.set?.(PROPS[i], v); break; }
          case 0x25: { const t = pop(); if (t instanceof Thing) invoke(t.get('removeMovieClip'), t, []); break; }
          case 0x69: { const s = pop(), k = pop(); if (k instanceof Thing) { const q = new Thing(s instanceof Thing ? s.get('prototype') : undefined); q.set('constructor', s); k.set('prototype', q); k.base = s; } break; }
          case 0x9b: case 0x8e: {
            const name = word(d); let q = at, n = u16(q), flags = 0; q += 2; const names = [], regs = [];
            if (op === 0x8e) { flags = u16(q + 1); q += 3; } while (n--) { if (op === 0x8e) regs.push(b[q++]); names.push(word(q)); q = at; }
            const f = define(p, p + u16(d + len - 2), names, regs, flags, pool, c.scope); p += u16(d + len - 2); if (name) c.local.set(name, f); else st.push(f); break;
          }
          case 6: case 7: case 4: case 5: case 9: case 0x81: case 0x8c: case 0x83: break; case 0x9a: pop(); pop(); break; case 0x9f: pop(); break;
          default: throw Error('script command 0x' + op.toString(16));
        }
      }
    }
    /** Runs a block of the file as if it were a frame of `clip`. */
    const block = (p, end, clip = root) => run(p, end, { self: clip, local: clip, scope: [clip], r: [], pool: [], f: null });
    return { block, call: (o, k, ...a) => invoke(member(o, k), o, a), make };
  }
  return { machine, Thing, List, of, number, text };
})();
if (typeof module !== 'undefined') module.exports = Script;
