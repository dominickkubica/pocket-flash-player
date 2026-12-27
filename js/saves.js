'use strict';
/* Ruffle writes saves to storage only when a player closes or the page unloads, and iOS often skips the unload.
   Its pagehide handler just writes the saves, so call it regularly and whenever the app goes to the background, which also pauses the game. */
const saveNow=()=>{if(player)try{window.dispatchEvent(new Event('pagehide'))}catch(e){}};
setInterval(saveNow,3000);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&player&&$('loading').hidden&&$('sheet').hidden)openMenu();else{letGo();if(document.hidden)saveNow()}stayAwake()});
/* Progress lives in localStorage, which the Home Screen app does not share with Safari, so let it be carried over. */
const isSave=k=>k.startsWith(CDN+'/');
const packSaves=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(isSave(k))o[k]=localStorage.getItem(k)}return o};
/* Every Flash save starts with the same marker; anything else is damaged. */
const goodSave=v=>{try{const b=atob(v),n=i=>b.charCodeAt(i);return b.slice(6,10)==='TCSO'&&n(0)===0&&n(1)===0xbf&&((n(2)<<24|n(3)<<16|n(4)<<8|n(5))>>>0)===b.length-6}catch(e){return false}};
/* A checksum travels with copied progress, so a changed letter is noticed. */
const sum=t=>{let h=0x811c9dc5;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),0x01000193)>>>0;return h.toString(36)};
/* The rebuilt game keeps its progress under its own names. It travels along, and pasting it never lowers what is here. */
const NATIVE='space-game-native/progress/',packNative=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(NATIVE))o[k]=localStorage.getItem(k)}return o};
const read=t=>{try{const o=JSON.parse(t);return o&&typeof o==='object'?o:{}}catch(e){return{}}};
function addNative(o){for(const k in o)if(k.startsWith(NATIVE)){const a=read(localStorage.getItem(k)),b=read(o[k]);for(const n in b)if(/^\w{1,8}$/.test(n)&&Number.isSafeInteger(b[n])&&b[n]>=0)a[n]=Math.max(a[n]|0,b[n]);localStorage.setItem(k,JSON.stringify(a))}}
/* Bloons too, in the form of bloons/web/save.js: each thing in two places, a and b. Only whole ones travel. */
const BLOONS_KEY=/^bloons-native\/(progress|left)-[ab]$/,packBloons=()=>{const o={};if(typeof Save!=='undefined')for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),v=BLOONS_KEY.test(k)&&localStorage.getItem(k);if(v&&Save.parse(v))o[k]=v}return o};
const hasBloonsSave=o=>typeof Save!=='undefined'&&Object.keys(o).some(k=>/progress/.test(k)&&BLOONS_KEY.test(k)&&typeof o[k]==='string'&&Save.parse(o[k]));
/* The higher rank, all medals and towers of both. A game that was going on comes along only if there is none here. False if there is no room. */
function addBloons(o){
 if(!hasBloonsSave(o))return true;
 const theirs=new Save({getItem:k=>typeof o[k]==='string'?o[k]:null}),here=new Save(),a=here.data,b=theirs.data,num=v=>Number.isSafeInteger(v)&&v>=0,idle=!here.left&&!a.savedGame;
 for(const k of['experience','userRank'])if(num(b[k]))a[k]=Math.max(a[k],b[k]);
 for(const k in b){if(/^(bronze|silver|gold|challenge)\d{1,2}$/.test(k)&&b[k])a[k]='yes';if(/^(soundMute|musicMute)$/.test(k)&&!(k in a))a[k]=!!b[k]}
 for(const k in b.towerUnlocks)if(/^-?\d{1,2}$/.test(k)&&b.towerUnlocks[k])a.towerUnlocks[k]=1;
 if(idle&&b.savedGame)a.savedGame=b.savedGame;
 return here.write()&&(!idle||!theirs.left||here.keepLeft(theirs.left));
}
$('copy').onclick=async()=>{const o={...packSaves(),...packNative(),...packBloons()};if(!Object.keys(o).length)return say('There is no progress to copy yet.');
 const d=btoa(JSON.stringify(o)),t='PFP2:'+sum(d)+':'+d;try{await navigator.clipboard.writeText(t);say('Progress copied. Open the other version and tap Paste Progress.')}catch(e){prompt('Copy this text:',t)}};
$('paste').onclick=async()=>{let t='';try{t=await navigator.clipboard.readText()}catch(e){t=prompt('Paste your progress text:')||''}
 try{t=t.trim();const m=/^PFP(?:1|2:([0-9a-z]+)):([A-Za-z0-9+/=]+)$/.exec(t);if(!m||(m[1]&&sum(m[2])!==m[1]))throw 0;const o=JSON.parse(atob(m[2])),ks=Object.keys(o).filter(isSave);if(!ks.length&&!Object.keys(o).some(k=>k.startsWith(NATIVE))&&!hasBloonsSave(o)||!ks.every(k=>goodSave(o[k])))throw 0;
  if(ks.some(k=>localStorage.getItem(k))&&!confirm('Replace the progress saved here with the copied progress?'))return;
  claim();setTimeout(()=>release?.(),1000);await new Promise(ok=>setTimeout(ok,300));
  try{localStorage.setItem('pfp-backup',JSON.stringify(packSaves()))}catch(e){}
  const old=ks.map(k=>[k,localStorage.getItem(k)]);
  try{for(const k of ks)localStorage.setItem(k,o[k])}catch(e){for(const[k,v]of old)v===null?localStorage.removeItem(k):localStorage.setItem(k,v);return say('Not enough storage to restore that. Your progress here is unchanged.')}
  try{addNative(o);if(!addBloons(o))throw 0}catch(e){return say('Not enough storage to restore all of that. Your earlier progress is safe.')}
  say('Progress restored.')}catch(e){say('That is not complete copied progress, so nothing was changed. Tap Copy Progress in the other version and try again.')}};
