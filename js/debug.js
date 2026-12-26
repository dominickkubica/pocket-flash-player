'use strict';
/* ---- debug log ----
 The last few minutes of taps, game events, errors and speed, kept only on this device until the player copies it. */
const VERSION_NAME='v27',trail=[],LOGKEY='pfp-log';let before='';try{before=localStorage.getItem(LOGKEY)||''}catch(e){}
const born=performance.now();
function dbg(...a){trail.push(((performance.now()-born)/1000).toFixed(1)+' '+a.join(' '));if(trail.length>400)trail.splice(0,100)}
const keepLog=()=>{try{localStorage.setItem(LOGKEY,trail.slice(-200).join('\n'))}catch(e){}};
addEventListener('error',e=>{dbg('ERROR',e.message,(e.filename||'').split('/').pop()+':'+e.lineno);keepLog()});
addEventListener('unhandledrejection',e=>{dbg('REJECTED',e.reason?.message||e.reason);keepLog()});
document.addEventListener('visibilitychange',()=>{dbg(document.hidden?'hidden':'visible');keepLog()});
addEventListener('resize',()=>dbg('resize',innerWidth+'x'+innerHeight));
/* Frames drawn and the longest pause, every five seconds of play. */
{let n=0,worst=0,last=0,since=performance.now();const beat=t=>{if(last){n++;worst=Math.max(worst,t-last)}last=t;if(t-since>5000){if(typeof player!=='undefined'&&player&&!document.hidden)dbg('fps',(n/(t-since)*1000).toFixed(0),'worst',worst.toFixed(0)+'ms');n=worst=0;since=t;keepLog()}requestAnimationFrame(beat)};requestAnimationFrame(beat)}
async function copyLog(){
 const i=['Top','Right','Bottom','Left'].map(k=>getComputedStyle(probe)['padding'+k]).join(' ');
 const t=['Pocket Flash Player '+VERSION_NAME,navigator.userAgent,`screen ${innerWidth}x${innerHeight} dpr ${realDpr} insets ${i} standalone ${!!navigator.standalone}`,`layout ${shape} graphics ${gfx} game ${current}`,'--- this visit',...trail,'--- visit before',before].join('\n');
 try{await navigator.clipboard.writeText(t);return true}catch(e){prompt('Copy this text:',t);return false}
}
$('ver').textContent='Version '+VERSION_NAME.slice(1)+'.';
