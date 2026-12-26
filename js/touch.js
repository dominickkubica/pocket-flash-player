'use strict';
/* ---- touch ----
 A press is held back for a moment so that a pinch never clicks the game.
 One finger: tap and drag as a mouse. After a Build button: drag to aim (the
 target rises above your finger as you move) and lift to place. A tap
 places right where it lands. Or drag a structure straight from its button. Two fingers: the game's own zoom. */
const HOLD=65,LIFT=46;let one=null,pinch=null;const fingers=new Map();
/* Leave about one game frame between hover, press and release, and keep them in order.
   #touch covers the canvas because a lifting finger sends it a real 'pointer left', which cancels the press. */
const GAP=35,PICK=95; /* PICK: the game needs a few frames to work out which structure is nearest. */
let hoverAt=0,downAt=0,dragAt=0,lastDue=0,hx=-1,hy=-1;
function mouse(type,x,y,down){
 const now=performance.now();let due=Math.max(now,lastDue);
 if(type==='pointerdown')due=Math.max(due,hoverAt+(wide&&!aim&&!inMenu()&&x>-1000?PICK:GAP));if(type==='pointerup')due=Math.max(due,downAt+GAP,dragAt+GAP);
 if(type==='pointermove'&&down)dragAt=due; /* a quick flick must not lose its last step to the release */
 if(type==='pointermove'&&!down&&Math.hypot(x-hx,y-hy)>3){hoverAt=due;hx=x;hy=y}
 if(type==='pointerdown')downAt=due;lastDue=due;
 queue.push({due,args:[type,x,y,down]});drain();
}
/* One queue, so a slow frame can never let a release overtake its press. */
const queue=[];let drainAt=0;
function drain(){
 clearTimeout(drainAt);
 while(queue.length&&queue[0].due-performance.now()<1)fire(...queue.shift().args);
 clearTimeout(restAt);if(queue.length)drainAt=setTimeout(drain,queue[0].due-performance.now());else restAt=setTimeout(rest,250);
}
/* While the pointer is over the game, Ruffle searches everything on screen for what is under it, on every frame. A finger is not a mouse:
   once it has lifted, say that the pointer has left. fire() brings it back first, since only 'enter' counts. */
let restAt=0,gone=false;
function pointer(type,x,y,down){canvas()?.dispatchEvent(new PointerEvent(type,{bubbles:!/enter|leave/.test(type),composed:true,cancelable:true,pointerId:1,pointerType:'mouse',isPrimary:true,button:/up|down/.test(type)?0:-1,buttons:down?1:0,...client(x,y)}))}
function goAway(x,y,down){if(gone||!canvas())return;gone=true;pointer('pointerleave',x,y,down)}
function rest(){if(player&&!queue.length&&!fingers.size&&!aim&&!building&&!inMenu())goAway(hx,hy,false)}
function fire(type,x,y,down){if(!canvas())return;if(gone){gone=false;const held=type==='pointerup'||down;pointer('pointerenter',x,y,held);if(type!=='pointermove')pointer('pointermove',x,y,held)}pointer(type,x,y,down)}
const lift=o=>o.y-LIFT*Math.min(1,o.far/40);
/* A drag on the open map goes to the invisible area off the stage, so a structure under the finger does not stop it. */
const far=()=>PhoneLayout.PAD/wide.W*view.offsetWidth,onMap=(x,y)=>!!wide&&!aim&&setupAway&&!inMenu()&&!covered(x,y)&&!shopHit(x,y)&&!actionHit(x,y);
const press=o=>{if(o.pan){if(!o.moved||o.sent)return;o.sent=true;o.dx=far();mouse('pointermove',o.x0+o.dx,o.y0,false);mouse('pointerdown',o.x0+o.dx,o.y0,true);return}if(o.sent||(!o.moved&&(shopHit(o.x0,o.y0)||actionHit(o.x0,o.y0))))return;o.sent=true;clearTimeout(o.timer);mouse('pointerdown',o.x0,o.y0,true)};
const click=(x,y)=>{mouse('pointermove',x,y,false);mouse('pointerdown',x,y,true);mouse('pointerup',x,y,false)};
/* A finger never moves off a button as a mouse does, which left its tooltip stuck. Rest the pointer on the top bar. */
const leave=()=>{if(!one&&!aim)mouse('pointermove',view.offsetLeft+view.offsetWidth/2,view.offsetTop+3,false)};
/* The mission map follows the mouse, so for a finger it ran the wrong way and slid off under a tap.
   Here a swipe moves an unseen mouse the other way, and a tap only borrows the mouse for a moment. */
let menuX=null;const mapEnds=()=>{const c=wide.W/2,u=view.offsetWidth/wide.W,l=view.offsetLeft;return[l+(c-296)*u,l+(c+296)*u]},restMouse=()=>mouse('pointermove',menuX,view.offsetTop+view.offsetHeight*.905,false);
let builds=0,acted={x:0,y:0,at:-1e9};
/* The game moves the map 40 times a second, so more steps than that only cost time. It also acts on the step before the latest one, so the last is sent twice. */
const STEP=24;
function pan(o,last){
 clearTimeout(o.later);const now=performance.now(),wait=(o.panAt||0)+STEP-now;
 if(!last&&wait>0){o.later=setTimeout(()=>{if(one===o)pan(o)},wait);return}
 o.panAt=now;mouse('pointermove',o.x+o.dx,o.y,true);
 if(last)mouse('pointermove',o.x+o.dx,o.y,true);else o.later=setTimeout(()=>{if(one===o)mouse('pointermove',o.x+o.dx,o.y,true)},STEP*2);
}
function drop(){if(!one)return;clearTimeout(one.timer);if(one.sent&&one.pan){pan(one,true);mouse('pointerup',one.x+one.dx,one.y,false)}else if(one.sent){if(!one.moved)mouse('pointermove',-99,-99,true);mouse('pointerup',one.moved?one.x:-99,one.moved?one.y:-99,false)}one=null}
const view=$('view'),stop=e=>{if(e.isTrusted&&e.pointerType!=='mouse'){e.stopPropagation();e.preventDefault();return true}return false};
view.addEventListener('pointerdown',e=>{
 if(!stop(e))return;try{view.setPointerCapture(e.pointerId)}catch(_){}
 const p=local(e);
 /* The first finger down means no other is: forget one whose lift iOS never reported, or every tap after it counts as a pinch. */
 if(e.isPrimary&&fingers.size){drop();fingers.clear();pinch=null}
 /* A thumb or palm that has rested for a while is not half of a pinch. */
 if(fingers.size===1){const[id,f]=[...fingers][0];if(performance.now()-f.at>400&&f.far<12){if(one&&one.id===id)drop();fingers.delete(id)}}
 /* A quick second tap on Recycle or Upgrade must not pick up the structure that slides in under it. */
 if(!fingers.size&&performance.now()-acted.at<400&&Math.hypot(p.x-acted.x,p.y-acted.y)<60){acted.at=performance.now();return}
 fingers.set(e.pointerId,{...p,x0:p.x,y0:p.y,far:0,at:performance.now()});dbg('down',Math.round(p.x)+','+Math.round(p.y),fingers.size>1?'fingers '+fingers.size:'',aim?'aiming':'');
 if(fingers.size===1){const o=one={id:e.pointerId,x0:p.x,y0:p.y,x:p.x,y:p.y,far:0,moved:false,sent:false,aim:!!aim,at:performance.now(),menu:!!wide&&!aim&&inMenu(),pan:onMap(p.x,p.y),dx:0};if(o.menu)return;if(!o.aim)mouse('pointermove',o.x,o.y,false);o.timer=setTimeout(()=>{if(o.aim)mouse('pointermove',o.x,lift(o),false);else press(o)},o.aim?130:HOLD)}
 else{drop();const[a,b]=[...fingers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2,sum:0}}
},true);
view.addEventListener('pointermove',e=>{
 if(!stop(e))return;const f=fingers.get(e.pointerId);if(!f)return;const q=local(e);f.x=q.x;f.y=q.y;f.far=Math.max(f.far,Math.hypot(f.x-f.x0,f.y-f.y0));
 if(one&&one.id===e.pointerId){one.x=f.x;one.y=f.y;one.far=Math.max(one.far,Math.hypot(f.x-one.x0,f.y-one.y0));if(one.far>7)one.moved=true;
  if(one.menu){if(one.moved){const[a,b]=mapEnds();menuX=Math.max(a,Math.min(b,(menuX??a)-(f.x-(one.lx??one.x0))));one.lx=f.x;restMouse()}return}
  if(one.moved&&!one.aim&&!one.sent){const h=shopHit(one.x0,one.y0);if(h&&!h.info){clearTimeout(one.timer);click(one.x0,one.y0);(setAim({}),settle());one.aim=true;one.from=h}}
  if(one.aim){if(one.moved)mouse('pointermove',f.x,lift(one),false)}else if(one.moved||one.sent){press(one);if(one.pan&&one.sent)pan(one);else mouse('pointermove',f.x+one.dx,f.y,true)}}
 else if(pinch&&fingers.size===2){const[a,b]=[...fingers.values()],d=Math.hypot(a.x-b.x,a.y-b.y),x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  if(mag>1){px+=x-pinch.x;py+=y-pinch.y;layout()}
  pinch.sum+=d-pinch.d;while(Math.abs(pinch.sum)>=5){const s=Math.sign(pinch.sum);pinch.sum-=5*s;canvas()?.dispatchEvent(new WheelEvent('wheel',{bubbles:true,composed:true,cancelable:true,deltaY:-100*s,...client(x,y)}))}
  pinch.d=d;pinch.x=x;pinch.y=y}
},true);
for(const n of['pointerup','pointercancel'])view.addEventListener(n,e=>{
 if(!stop(e))return;{const p=local(e);dbg(n==='pointerup'?'up':'CANCEL',Math.round(p.x)+','+Math.round(p.y))}fingers.delete(e.pointerId);if(fingers.size<2)pinch=null;else if(pinch){const[a,b]=[...fingers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2,sum:0}}
 const o=one;if(!o||o.id!==e.pointerId)return;if(n==='pointercancel')return drop();
 clearTimeout(o.timer);one=null;
 if(o.menu){if(!o.moved){click(o.x,o.y);if(menuX!==null)restMouse()}return}
 if(o.aim&&!o.moved&&shopHit(o.x,o.y)){const h=shopHit(o.x,o.y),q=h.info?fromStage(h):o;click(q.x,q.y);if(!h.info)(setAim({}),settle())}
 else if(o.aim){const y=lift(o),h=o.from&&shopHit(o.x,o.y);
  if(h&&h.x===o.from.x&&h.y===o.from.y)return; /* a tap on the button that slipped a little */
  if(covered(o.x,y)||shopHit(o.x,o.y)){setMulti(false);cancelBuild();if(!o.moved&&wide&&o.y<view.offsetTop+25*(wide.W-wide.L-wide.R)/700/500*view.offsetHeight)setTimeout(()=>click(o.x,o.y),120);return}
  click(o.x,y);if(!multi&&!wide){setAim(null);const n=++builds;setTimeout(()=>{if(!aim&&n===builds)tapKey('Escape','Escape')},160)}}
 else if(o.pan&&o.sent&&o.far<18&&performance.now()-o.at<250){clearTimeout(o.later);mouse('pointermove',o.x0+o.dx,o.y0,true);mouse('pointermove',o.x0+o.dx,o.y0,true);mouse('pointerup',o.x0+o.dx,o.y0,false);click(o.x0,o.y0)}
  else{if(!o.sent){const h=shopHit(o.x,o.y),a=actionHit(o.x,o.y),t=!h&&!a&&barHit(o.x,o.y),q=h?.info?fromStage(h):a?fromStage(a):t?fromStage(t):o;click(q.x,q.y);if(a){acted={x:o.x,y:o.y,at:performance.now()};setTimeout(leave,130)}}else{if(o.pan)pan(o,true);mouse('pointerup',o.x+o.dx,o.y,false)}if(!o.moved&&onBuildRow(o))(setAim({}),settle())}
},true);
for(const n of['touchstart','touchmove','touchend'])view.addEventListener(n,e=>e.preventDefault(),{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());document.addEventListener('contextmenu',e=>e.preventDefault());
