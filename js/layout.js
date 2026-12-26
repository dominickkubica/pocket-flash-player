'use strict';
/* Always landscape: if the phone is upright (or rotation is locked) the whole screen is turned.
   Fill stretches the game to every edge. Original keeps its 7:5 shape, with buttons at the sides. */
const probe=document.createElement('div');probe.style.cssText='position:fixed;visibility:hidden;padding:var(--t) var(--r) var(--b) var(--l)';document.body.append(probe);
/* Opened from the Home Screen, iOS can report the height without the status bar, although the page starts underneath it. */
function fullHeight(top){const h=innerHeight,gap=screen.height-h;return navigator.standalone&&h>innerWidth&&gap>0&&gap<=top+2?screen.height:h}
function screenBox(){
 const c=getComputedStyle(probe),i=['Top','Right','Bottom','Left'].map(k=>parseFloat(c['padding'+k])),vw=innerWidth,vh=fullHeight(i[0]),t=vh>vw;
 return{vw,t,W:t?vh:vw,H:t?vw:vh,l:t?i[0]:i[3],r:t?i[2]:i[1],b:t?0:i[2]};
}
/* The game is 500 rows tall; give it as many columns as this screen has room for. */
function measure(){
 const s=screenBox(),u=500/s.H,m=Math.max(s.l,s.r,8)*u,W=Math.round(Math.min(1300,Math.max(780,s.W*u))),side=Math.min(m,Math.max(8,(W-850)/2+20));
 /* The structures may use the full width unless the camera cut-out is on that side. */
 const turn=screen.orientation?.angle??window.orientation,cutRight=!s.t&&s.r>20&&(turn===270||turn===-90);
 /* iPhones keep the first points under the upper edge for themselves: a tap there never reaches the page. The bar stays at the edge, but the structures begin a little lower, so that a tap just under its buttons counts too. */
 return{W,P:!s.t&&navigator.maxTouchPoints?Math.round(80*u)/10:0,L:side,R:side,E:cutRight?s.r*u:0};
}
/* A touch point in the game's 500-row space, against the structure buttons. */
const toStage=(x,y)=>[(x-view.offsetLeft)/view.offsetWidth*wide.W,(y-view.offsetTop)/view.offsetHeight*500,wide];
const shopHit=(x,y)=>wide&&panel<3&&!inMenu()?PhoneLayout.hit(...toStage(x,y)):null;
const actionHit=(x,y)=>wide&&panel>3?PhoneLayout.action(...toStage(x,y)):null;
const barHit=(x,y)=>wide&&!inMenu()?PhoneLayout.bar(...toStage(x,y)):null;
const covered=(x,y)=>!!wide&&PhoneLayout.covered(...toStage(x,y));
const fromStage=h=>({x:view.offsetLeft+h.x/wide.W*view.offsetWidth,y:view.offsetTop+h.y/500*view.offsetHeight});
function layout(){
 if($('play').hidden)return;
 const{vw,t,W,H,l,r,b}=screenBox(),P=$('play').style,G=6,fill=shape!=='original';turned=t;
 P.width=W+'px';P.height=H+'px';P.transform=turned?`translateX(${vw}px) rotate(90deg)`:'none';
 const g=GAMES[current],rows=tall?g.tall:g.rows;let bw=W,bh=H;
 if(!fill){const side=Math.max(l,r)+50;bh=Math.min(H,(W-2*side)*rows/700);bw=bh*700/rows}
 /* The game's shape is fixed when it starts: after turning the phone, add black edges instead of stretching it. */
 else if(wide&&Math.abs(W/H*500/wide.W-1)>.04){const k=wide.W/500;bw=Math.min(W,H*k);bh=bw/k}
 const bx=(W-bw)/2,by=(H-bh)/2,w=bw*mag,h=bh*mag;
 Object.assign($('view').style,{left:bx+'px',top:by+'px',width:bw+'px',height:bh+'px'});
 px=Math.min(0,Math.max(bw-w,px));py=Math.min(0,Math.max(bh-h,py));
 Object.assign($('clip').style,{left:px+'px',top:py+'px',width:w+'px',height:h+'px'});
 Object.assign($('mount').style,{width:w+'px',height:h*g.stage/rows+'px'});
 $('left').hidden=$('right').hidden=fill;$('dot').hidden=!fill;
 /* The menu button sits in the top left corner under the game's top bar, with Cancel and Multi beside it. */
 const bar=(wide?25*(wide.W-wide.L-wide.R)/700/500:.05)*H+4;
 /* Upright, the left end is under the clock and signal icons, where iOS takes the taps, so start below them. */
 const at=turned&&l>20?l+2:4;$('dot').style.top=bar+'px';$('dot').style.left=at+'px';Object.assign($('tools').style,{top:bar+2+'px',left:Math.max(l,at+46)+6+'px'});
 if(fill)return;
 const m=bx-G,v=Math.max(G,b>0?14:G),pad=(el,x,w)=>Object.assign(el.style,{left:x+'px',top:v+'px',width:w+'px',height:H-v-Math.max(v,b)+'px',gridTemplateColumns:`repeat(${w>=78?2:1},minmax(0,1fr))`});
 pad($('left'),Math.max(l,G),m-Math.max(l,G));pad($('right'),bx+bw+G,m-Math.max(r,G));
}
const local=e=>turned?{x:e.clientY,y:innerWidth-e.clientX}:{x:e.clientX,y:e.clientY};
const client=(x,y)=>turned?{clientX:innerWidth-y,clientY:x}:{clientX:x,clientY:y};
/* The game's own row of build buttons, in its 700 x 500 space. */
function onBuildRow(o){const v=$('view');
 if(wide){const h=shopHit(o.x,o.y);return!!h&&!h.info}
 const x=(o.x-v.offsetLeft-px)/(v.offsetWidth*mag)*700,y=(o.y-v.offsetTop-py)/(v.offsetHeight*mag)*(tall?GAMES[current].tall:GAMES[current].rows);return x>185&&x<568&&y>424&&y<475}
addEventListener('resize',layout);visualViewport?.addEventListener('resize',layout);
/* While the phone turns it reports sizes in between: the picture is away until the last one, or it flashes. */
let turnTimer=0;addEventListener('orientationchange',()=>{const c=$('play').classList;c.add('turning');clearTimeout(turnTimer);turnTimer=setTimeout(()=>{layout();requestAnimationFrame(()=>requestAnimationFrame(()=>c.remove('turning')))},380)});
