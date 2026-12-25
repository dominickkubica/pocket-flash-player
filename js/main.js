'use strict';
/* ---- start ---- */
showGfx();showShape();home().then(()=>setTimeout(()=>loadRuffle().catch(()=>{}),300));
const standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
$('install').hidden=standalone||!/iPhone|iPad|iPod/.test(navigator.userAgent);
if('serviceWorker'in navigator&&location.protocol==='https:'){
 const had=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!player&&!busy&&$('play').hidden)location.reload()});
 navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(e=>say('Offline copy failed: '+e.message));
 navigator.serviceWorker.ready.then(()=>{if(!$('status').textContent)say('Ready for offline use.')});
}
