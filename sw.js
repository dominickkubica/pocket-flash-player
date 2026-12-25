'use strict';
/* Offline copy of the player and Ruffle. Bump VERSION after changing any file. */
importScripts('js/engine.js');
const VERSION='v13',FILES=["./","style.css","js/config.js","js/debug.js","js/engine.js","js/store.js","js/settings.js","js/upscale.js","js/server.js","js/audio.js","js/library.js","js/phone.js","js/player.js","js/saves.js","js/layout.js","js/keys.js","js/touch.js","js/main.js","manifest.webmanifest","icon.png",...(ENGINE==='ruffle/'?["ruffle/8f3f2faec7ef84fb8547.wasm","ruffle/core.ruffle.bb3440231dd45bee29e4.js","ruffle/ruffle.js"]:["ruffle-old/a71cef02d58dcec6f55f.wasm","ruffle-old/core.ruffle.5e30dc5777a75720eae2.js","ruffle-old/ruffle.js"])];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:f.startsWith('ruffle')?'default':'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
