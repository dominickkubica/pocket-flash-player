'use strict';
/* ---- player ---- */
let player=null,ruffle=null,wake=null,mag=1,tall=false,px=0,py=0,turned=false;
/* Stage width and side margins for the phone layout, fixed when a game starts. */
let wide=null;
const loadRuffle=()=>ruffle||(ruffle=new Promise((ok,no)=>{
 window.RufflePlayer=window.RufflePlayer||{};
 window.RufflePlayer.config={publicPath:new URL('ruffle/',location.href).href,polyfills:false,autoplay:'on',unmuteOverlay:'hidden',splashScreen:false,letterbox:'off',scale:'exactfit',forceScale:true,contextMenu:'off',upgradeToHttps:false,openUrlMode:'deny',warnOnUnsupportedContent:false,logLevel:'error'};
 const s=document.createElement('script');s.src='ruffle/ruffle.js';s.onload=()=>ok(window.RufflePlayer.newest());s.onerror=()=>{ruffle=null;no(Error('The Flash player did not load. Check your connection once, then try again.'))};document.head.append(s)}));
const stayAwake=async()=>{try{if(player&&!document.hidden)wake=await navigator.wakeLock?.request('screen')}catch(e){}};
/* Counts launches, so one that was quit while still loading does not start late. */
let run=0;
async function launch(id){
 if(player)return;const mine=++run;current=id;try{localStorage.setItem('pfp-last',id)}catch(e){}log.length=0;mag=1;tall=false;$('mTall').textContent='Show Lower Panel';RIGHT.find(d=>d.label==='Magnify').el.setAttribute('aria-pressed',false);
 const p=$('play');p.hidden=false;$('home').hidden=true;try{(p.requestFullscreen||p.webkitRequestFullscreen)?.call(p)?.catch?.(()=>{})}catch(e){}
 $('sheet').hidden=true;$('loading').hidden=false;$('mTall').hidden=!GAMES[id].tall||shape==='phone';
 wide=shape==='phone'?measure():null;
 try{
  const R=await loadRuffle();if(mine!==run)return;player=window.__player=R.createPlayer();$('mount').replaceChildren(player);{const st=document.createElement('style');st.textContent='#play-button,#unmute-overlay{display:none!important}';player.shadowRoot?.append(st)}layout();stayAwake();
  await player.ruffle().load({url:`http://${CDN}/${GAMES[id].root}`,allowScriptAccess:false,quality:GFX[gfx].quality,...window.__cfg});
  $('loading').hidden=true;
 }catch(e){if(mine!==run)return;quit();say('Could not start: '+(e.message||e))}
}
function quit(){run++;letGo();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});player?.remove();player=null;wake?.release?.().catch(()=>{});wake=null;$('play').hidden=true;$('home').hidden=false;home()}
