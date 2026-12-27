// Keeps the player's own game file on the phone, in the database `bloons-native`. Nothing leaves the phone. Progress and saved games: web/save.js.
'use strict';
const Store = (() => {
  const NAME = 'bloons-native'; let db;
  const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onerror = () => { db = null; no(r.error); }; r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); }; });
  /** iPhones sometimes drop the database while the page sleeps; the second try opens it anew. */
  const ask = async (mode, f, again = true) => { try { const d = await open(); return await new Promise((ok, no) => { const t = d.transaction('files', mode), r = f(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error); }); } catch (e) { if (!again) throw e; db = null; return ask(mode, f, false); } };
  return { file: name => ask('readonly', s => s.get(name)), keep: (name, bytes) => ask('readwrite', s => s.put(bytes, name)) };
})();
