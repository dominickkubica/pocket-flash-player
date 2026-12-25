'use strict';
/* Ruffle writes saves to storage only when a player closes or the page unloads, and iOS often skips the unload.
   Its pagehide handler just writes the saves, so call it regularly and whenever the app goes to the background, which also pauses the game. */
const saveNow=()=>{if(player)try{window.dispatchEvent(new Event('pagehide'))}catch(e){}};
setInterval(saveNow,10000);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&player&&$('loading').hidden&&$('sheet').hidden)openMenu();else{letGo();if(document.hidden)saveNow()}stayAwake()});
/* Progress lives in localStorage, which the Home Screen app does not share with Safari, so let it be carried over. */
const isSave=k=>k.startsWith(CDN+'/');
const packSaves=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(isSave(k))o[k]=localStorage.getItem(k)}return o};
/* Every Flash save starts with the same marker; anything else is damaged. */
const goodSave=v=>{try{return typeof v==='string'&&atob(v).slice(6,10)==='TCSO'}catch(e){return false}};
$('copy').onclick=async()=>{const o=packSaves();if(!Object.keys(o).length)return say('There is no progress to copy yet.');
 const t='PFP1:'+btoa(JSON.stringify(o));try{await navigator.clipboard.writeText(t);say('Progress copied. Open the other version and tap Paste progress.')}catch(e){prompt('Copy this text:',t)}};
$('paste').onclick=async()=>{let t='';try{t=await navigator.clipboard.readText()}catch(e){t=prompt('Paste your progress text:')||''}
 try{t=t.trim();if(!t.startsWith('PFP1:'))throw 0;const o=JSON.parse(atob(t.slice(5))),ks=Object.keys(o).filter(isSave);if(!ks.length||!ks.every(k=>goodSave(o[k])))throw 0;
  if(ks.some(k=>localStorage.getItem(k))&&!confirm('Replace the progress saved here with the copied progress?'))return;
  claim();setTimeout(()=>release?.(),1000);await new Promise(ok=>setTimeout(ok,300));
  try{localStorage.setItem('pfp-backup',JSON.stringify(packSaves()))}catch(e){}
  const old=ks.map(k=>[k,localStorage.getItem(k)]);
  try{for(const k of ks)localStorage.setItem(k,o[k])}catch(e){for(const[k,v]of old)v===null?localStorage.removeItem(k):localStorage.setItem(k,v);return say('Not enough storage to restore that. Your progress here is unchanged.')}
  say('Progress restored.')}catch(e){say('No copied progress found. Tap Copy progress in the other version first.')}};
