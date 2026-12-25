'use strict';
/* ---- player ---- */
let player=null,ruffle=null,wake=null,mag=1,tall=false,px=0,py=0,turned=false;
/* Stage width and side margins for the phone layout, fixed when a game starts. */
let wide=null;
/* Which of the game's lower panels is showing: 2 is the structure buttons, higher is something selected, 0 is not known. */
let panel=0;
/* Whether the game itself is in build mode. */
let building=false;
const loadRuffle=()=>ruffle||(ruffle=new Promise((ok,no)=>{
 window.RufflePlayer=window.RufflePlayer||{};
 window.RufflePlayer.config={publicPath:new URL('ruffle/',location.href).href,polyfills:false,autoplay:'on',unmuteOverlay:'hidden',splashScreen:false,letterbox:'off',scale:'exactfit',forceScale:true,contextMenu:'off',upgradeToHttps:false,openUrlMode:'deny',warnOnUnsupportedContent:false,logLevel:'error'};
 const s=document.createElement('script');s.src='ruffle/ruffle.js';s.onload=()=>ok(window.RufflePlayer.newest());s.onerror=()=>{ruffle=null;no(Error('The Flash player did not load. Check your connection once, then try again.'))};document.head.append(s)}));
const stayAwake=async()=>{try{if(player&&!document.hidden)wake=await navigator.wakeLock?.request('screen')}catch(e){}};
/* Counts launches, so one that was quit while still loading does not start late. */
let run=0;
async function launch(id){
 if(player)return;dbg('launch',id,shape,gfx);const mine=++run;current=id;try{localStorage.setItem('pfp-last',id)}catch(e){}log.length=0;mag=1;tall=false;$('mTall').textContent='Show Lower Panel';RIGHT.find(d=>d.label==='Magnify').el.setAttribute('aria-pressed',false);
 const p=$('play');p.hidden=false;$('home').hidden=true;try{(p.requestFullscreen||p.webkitRequestFullscreen)?.call(p)?.catch?.(()=>{})}catch(e){}
 $('sheet').hidden=true;$('loading').hidden=false;$('mTall').hidden=!GAMES[id].tall||shape==='phone';
 wide=shape==='phone'?measure():null;panel=0;building=false;
 try{
  const R=await loadRuffle();if(mine!==run)return;player=window.__player=R.createPlayer();$('mount').replaceChildren(player);{const st=document.createElement('style');st.textContent='#play-button,#unmute-overlay{display:none!important}';player.shadowRoot?.append(st)}layout();stayAwake();
  await player.ruffle().load({url:`http://${CDN}/${GAMES[id].root}`,allowScriptAccess:false,quality:GFX[gfx].quality,...(GFX[gfx].renderer&&{preferredRenderer:GFX[gfx].renderer}),...window.__cfg});
  player.ruffle().traceObserver=t=>{const m=/^pfp-panel:(\d+)$/.exec(t);if(m){panel=+m[1];dbg('panel',panel)}else if(/^pfp-idle:/.test(t))buildState(t!=='pfp-idle:true')};
  $('loading').hidden=true;watch();
 }catch(e){if(mine!==run)return;quit();say('Could not start: '+(e.message||e))}
}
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
 if(kept)for(const k in kept)if(localStorage.getItem(k)!==kept[k])localStorage.setItem(k,kept[k]);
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
function quit(){dbg('quit');run++;letGo();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});closePlayer();wake?.release?.().catch(()=>{});wake=null;$('play').hidden=true;$('home').hidden=false;home()}
