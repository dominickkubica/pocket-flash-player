'use strict';
/* ---- settings ---- */
/* How many pixels Ruffle sees per point. Our own engine keeps up with all of them, the old one for older phones doesn't. */
/* The plain webgl renderer needs about a tenth less processor time but leaves out glow effects, so only Fastest uses it. */
const GFX={fast:{dpr:1.25,quality:'low',renderer:'webgl'},balanced:{dpr:2,quality:'medium'},sharp:{dpr:3,quality:'high'}};
let gfx=ENGINE==='ruffle/'?'sharp':'balanced';try{gfx=GFX[localStorage.getItem('pfp-gfx')]?localStorage.getItem('pfp-gfx'):gfx}catch(e){}
const realDpr=window.devicePixelRatio||1;
try{Object.defineProperty(window,'devicePixelRatio',{configurable:true,get:()=>Math.min(realDpr,GFX[gfx].dpr)})}catch(e){}
/* phone: game rearranged for this screen. fill: original stretched to the edges. original: 7:5 with side buttons. */
let shape='phone';try{const v=localStorage.getItem('pfp-shape');if(['phone','fill','original'].includes(v))shape=v}catch(e){}
function showShape(){document.querySelectorAll('[data-shape]').forEach(b=>b.setAttribute('aria-checked',b.dataset.shape===shape));}
document.querySelectorAll('[data-shape]').forEach(b=>b.onclick=()=>{shape=b.dataset.shape;try{localStorage.setItem('pfp-shape',shape)}catch(e){}showShape()});
function showGfx(){document.querySelectorAll('[data-gfx]').forEach(b=>b.setAttribute('aria-checked',b.dataset.gfx===gfx))}
document.querySelectorAll('[data-gfx]').forEach(b=>b.onclick=()=>{gfx=b.dataset.gfx;try{localStorage.setItem('pfp-gfx',gfx)}catch(e){}showGfx()});
