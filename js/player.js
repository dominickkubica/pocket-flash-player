'use strict';
/* ---- player ---- */
let player=null,ruffle=null,wake=null,mag=1,tall=false,px=0,py=0,turned=false;
/* Stage width and side margins for the phone layout, fixed when a game starts. */
let wide=null;
/* Which of the game's lower panels is showing: 2 is the structure buttons, higher is something selected, 0 is not known. */
let panel=0;
/* When the game's menu was last seen, and when the structure buttons last came back after a selection. */
let menuAt=-1e9,shopAt=-1e9;const inMenu=()=>performance.now()-menuAt<400;
/* Whether the game itself is in build mode. */
let building=false;
const loadRuffle=()=>ruffle||(ruffle=new Promise((ok,no)=>{
 window.RufflePlayer=window.RufflePlayer||{};
 window.RufflePlayer.config={publicPath:new URL(ENGINE,location.href).href,polyfills:false,autoplay:'on',unmuteOverlay:'hidden',splashScreen:false,letterbox:'off',scale:'exactfit',forceScale:true,contextMenu:'off',upgradeToHttps:false,openUrlMode:'deny',warnOnUnsupportedContent:false,logLevel:'error'};
 const s=document.createElement('script');s.src=ENGINE+'ruffle.js';s.onload=()=>ok(window.RufflePlayer.newest());s.onerror=()=>{ruffle=null;no(Error('The Flash player did not load. Check your connection once, then try again.'))};document.head.append(s)}));
const stayAwake=async()=>{try{if(player&&!document.hidden){const w=await navigator.wakeLock?.request('screen');if(player)wake=w;else w?.release()}}catch(e){}};
/* Counts launches, so one that was quit while still loading does not start late. */
let run=0;
/* Ruffle says nothing when a save does not fit. */
/* False while the game's Setup window, which has sliders to drag, is open. */
let setupAway=true;
const roomToSave=()=>{try{localStorage.setItem('pfp-probe','x'.repeat(20000));localStorage.removeItem('pfp-probe');return true}catch(e){return false}};
/* Ruffle cannot retry its own failed download, so the next start needs a fresh page. */
let stale=false;
async function launch(id){
 if(player)return;if(stale){try{sessionStorage.setItem('pfp-again',id)}catch(e){}return location.reload()}dbg('launch',id,shape,gfx);const mine=++run;current=id;claim();try{localStorage.setItem('pfp-last',id)}catch(e){}log.length=0;setupAway=true;mag=1;tall=false;$('mTall').textContent='Show Lower Panel';RIGHT.find(d=>d.label==='Magnify').el.setAttribute('aria-pressed',false);
 const p=$('play');p.hidden=false;$('home').hidden=true;try{(p.requestFullscreen||p.webkitRequestFullscreen)?.call(p)?.catch?.(()=>{})}catch(e){}
 $('sheet').hidden=true;$('loading').hidden=false;$('mTall').hidden=!GAMES[id].tall||shape==='phone';
 wide=shape==='phone'?measure():null;panel=0;building=false;menuAt=shopAt=-1e9;
 try{
  const R=await loadRuffle();if(mine!==run)return;player=window.__player=R.createPlayer();$('mount').replaceChildren(player);{const st=document.createElement('style');st.textContent='#play-button,#unmute-overlay{display:none!important}';player.shadowRoot?.append(st)}layout();stayAwake();
  const p2=player;
  await p2.ruffle().load({url:`http://${CDN}/${GAMES[id].root}`,allowScriptAccess:false,smoothMotion:'mcMap,mcMaps',quality:GFX[gfx].quality,...(GFX[gfx].renderer&&{preferredRenderer:GFX[gfx].renderer}),...window.__cfg});
  /* Quit while it was still loading: shut the late starter down. */
  if(mine!==run){document.body.append(p2);p2.remove();return}
  player.ruffle().traceObserver=t=>{const m=/^pfp-panel:(\d+)$/.exec(t);if(t==='pfp-menu:true')menuAt=performance.now();else if(m){if(panel>3&&+m[1]===2)shopAt=performance.now();panel=+m[1];dbg('panel',panel)}else if(/^pfp-clear:/.test(t))setupAway=t==='pfp-clear:true';else if(/^pfp-idle:/.test(t))buildState(t!=='pfp-idle:true')};
  $('loading').hidden=true;say(roomToSave()?'':'This iPhone is out of space, so progress may not be saved.');watch();holdPause();
 }catch(e){if(mine!==run)return;dbg('START FAILED',e.message||e);quit();if(/load|fetch|network|wasm/i.test(e.message||e)){stale=true;say('The Flash player did not finish downloading. Check your connection, then tap the game again.')}else say('Could not start: '+(e.message||e))}
}
/* Two copies of the player would overwrite each other's progress, so the newest one takes over and the older one stops without saving. */
let release=null;
function claim(){
 if(!navigator.locks||release)return;let free;const held=new Promise(ok=>free=ok);release=()=>{release=null;free()};const mine=release;
 navigator.locks.request('pfp-playing',{steal:true},()=>held).catch(()=>{if(release!==mine)return;release=null;if(!player)return;dbg('taken over');const kept=packSaves();quit();keepSaves(kept);say('This game was opened in another tab, so it was closed here.')});
}
const keepSaves=kept=>{for(const k in packSaves())if(!(k in kept))localStorage.removeItem(k);for(const k in kept)if(localStorage.getItem(k)!==kept[k])localStorage.setItem(k,kept[k])};
/* iOS can take the graphics context away (a black screen, with the game still running), and Ruffle itself can fail. Offer a restart for both. */
function watch(){
 const me=player;canvas()?.addEventListener('webglcontextlost',()=>{if(player===me)crashed(true)});
 const seen=()=>{if(player===me&&me.shadowRoot.querySelector('#panic'))crashed(false)};
 new MutationObserver(seen).observe(me.shadowRoot,{childList:true,subtree:true});seen();
}
/* healthy: Ruffle still works, so its latest progress can be saved. After a failure its memory cannot be trusted, so keep what is already stored. */
function crashed(healthy){
 if(!player)return;dbg('CRASH',healthy?'graphics lost':'Ruffle failed');keepLog();run++;letGo();const kept=healthy?null:packSaves();if(healthy)saveNow();
 try{closePlayer()}catch(e){player=null}
 if(kept)keepSaves(kept);
 $('sheet').hidden=true;$('loading').hidden=true;$('oops').hidden=false;
}
addEventListener('error',e=>{if(e.error instanceof WebAssembly.RuntimeError)crashed(false)});
/* Reloading gives Ruffle fresh memory; main.js then starts the same game again. */
$('oAgain').onclick=()=>{try{sessionStorage.setItem('pfp-again',current)}catch(e){}location.reload()};
$('oExit').onclick=()=>location.reload();
/* Free the graphics memory now instead of whenever the browser tidies up; iOS closes pages that hold too much. */
function closePlayer(){
 const p=player,c=canvas();player=null;try{p?.remove()}finally{for(const k of['webgl2','webgl'])try{c?.getContext(k)?.getExtension('WEBGL_lose_context')?.loseContext()}catch(e){}}
}
function quit(){dbg('quit');run++;letGo();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});closePlayer();release?.();wake?.release?.().catch(()=>{});wake=null;$('play').hidden=true;$('home').hidden=false;home()}
