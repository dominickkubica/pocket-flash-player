// What this game keeps on the phone, all under its own names: the player's files in the database `space-game-native`, progress and settings in localStorage under `space-game-native/`.
'use strict';
const Store = (() => {
  const NAME = 'space-game-native', key = k => `${NAME}/${k}`;
  let db;
  const open = () => db ||= new Promise((ok, no) => {
    const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onerror = () => { db = null; no(r.error); };
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); };
  });
  /** iPhones sometimes drop the database while the page sleeps; the second try opens it anew. */
  const ask = async (mode, f, again = true) => { try { const d = await open(); return await new Promise((ok, no) => { const t = d.transaction('files', mode), r = f(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error || r.error); }); } catch (e) { db = null; if (again) return ask(mode, f, false); throw e; } };
  return {
    file: name => ask('readonly', s => s.get(name)), has: name => ask('readonly', s => s.count(name)).then(n => n > 0), keep: (name, bytes) => ask('readwrite', s => s.put(bytes, name)),
    /** A game file that the earlier player at this address keeps, or null. Only read; if that player was never here, nothing is made. */
    earlier: name => new Promise(ok => {
      const r = indexedDB.open('pocket-flash', 1); r.onupgradeneeded = () => r.transaction.abort(); r.onerror = e => { e.preventDefault(); ok(null); };
      r.onsuccess = () => { const d = r.result; try { const q = d.transaction('files').objectStore('files').get(name); q.onsuccess = () => { ok(q.result || null); d.close(); }; q.onerror = () => { ok(null); d.close(); }; } catch { ok(null); d.close(); } };
    }),
    get(k, other = null) { try { return JSON.parse(localStorage.getItem(key(k))) ?? other; } catch { return other; } },
    /** False if the phone refuses. */
    set(k, v) { try { localStorage.setItem(key(k), JSON.stringify(v)); return true; } catch { return false; } },
    key,
  };
})();
