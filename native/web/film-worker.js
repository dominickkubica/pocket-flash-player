// Unpacks films in the background with film.wasm.
'use strict';
const code = fetch(new URL('film.wasm', location)).then(r => r.ok ? r : fetch('/out/film.wasm')).then(r => r.arrayBuffer()).then(b => WebAssembly.instantiate(b)).then(r => r.instance.exports);
const films = new Map(); let turn = Promise.resolve();
onmessage = ({ data }) => { turn = turn.then(() => work(data)); };
async function work({ film, width, height, clear, packed, until }) {
  const x = await code, fresh = !!packed; if (fresh) films.set(film, { id: x.open(width, height, clear ? 1 : 0), packed, next: 0, size: width * height * 4 });
  const f = films.get(film);
  for (; f.next <= until; f.next++) {
    const p = f.packed[f.next], at = x.input(p.length); new Uint8Array(x.memory.buffer, at, p.length).set(p); f.packed[f.next] = null;
    const o = x.next(f.id); if (!o) continue;
    const buffer = x.memory.buffer.slice(o, o + f.size); postMessage({ film, at: f.next, buffer }, [buffer]);
  }
  if (fresh) postMessage({ film, ready: true });
}
