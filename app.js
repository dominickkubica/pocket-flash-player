'use strict';
/* A small Ruffle front end. It ships no game content: it reads the player's own
   Flashpoint zips, keeps them in IndexedDB, and answers the requests that the
   games used to send to servers which no longer exist. */
const $=id=>document.getElementById(id);
const CDN='storage.cloud.casualcollective.com',API='widget.casualcollective.com';
const GAMES={
 tsg:{name:'The Space Game',gid:'10',root:'games/thespacegame.swf',ver:'83',code:'TheSpaceGame',file:'thespacegame',stage:725,rows:500,tall:700},
 missions:{name:'The Space Game: Missions',gid:'16',root:'games/tsgmissions.swf',ver:'16',code:'TSGMissions',file:'tsgmissions',stage:525,rows:500}
};
/* ---- storage ---- */
let dbp;
const db=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('pocket-flash',1);r.onupgradeneeded=()=>{r.result.createObjectStore('files');r.result.createObjectStore('saves')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const tx=async(s,mode,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction(s,mode),q=f(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)})};
const getFile=k=>tx('files','readonly',s=>s.get(k)),putFile=(k,v)=>tx('files','readwrite',s=>s.put(v,k));
const getSave=k=>tx('saves','readonly',s=>s.get(k)),putSave=(k,v)=>tx('saves','readwrite',s=>s.put(v,k));
/* ---- zip and SWF reading ---- */
const pump=async(bytes,kind)=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(kind))).arrayBuffer());
async function unzip(buf){
 const v=new DataView(buf),u=new Uint8Array(buf),out=[];let e=buf.byteLength-22;
 while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw Error('That is not a zip file.');
 let n=v.getUint16(e+10,true),p=v.getUint32(e+16,true);
 while(n--){
  if(v.getUint32(p,true)!==0x02014b50)throw Error('The zip looks damaged.');
  const how=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),at=v.getUint32(p+42,true);
  const name=new TextDecoder().decode(u.subarray(p+46,p+46+nl)),start=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),raw=u.subarray(start,start+size);
  if(name.endsWith('.swf'))out.push([name,how?await pump(raw,'deflate-raw'):raw.slice()]);
  p+=46+nl+xl+cl;
 }
 return out;
}
/* The games' loader waits on byte counts that only add up for uncompressed SWFs. */
async function inflateSwf(b){
 if(b[0]!==0x43)return b;
 const body=await pump(b.subarray(8),'deflate'),o=new Uint8Array(8+body.length);o.set(b.subarray(0,8));o[0]=0x46;o.set(body,8);return o;
}
/* Change the stage height in the header of an uncompressed SWF, in place. */
function setStageHeight(src,px){
 const b=src.slice(),n=b[8]>>3,val=px*20;if(val>=2**(n-1))return b;
 for(let i=0;i<n;i++){const bit=5+3*n+i,at=8+(bit>>3),m=1<<(7-bit%8);if(val>>(n-1-i)&1)b[at]|=m;else b[at]&=~m}
 return b;
}
async function addZips(files){
 let count=0;
 for(const f of files){
  say('Reading '+f.name+'…');
  for(const[name,data]of await unzip(await f.arrayBuffer())){const i=name.indexOf(CDN+'/');if(i<0)continue;await putFile(name.slice(i+CDN.length+1),await inflateSwf(data));count++}
 }
 if(!count)throw Error('No game files found in there.');
 try{await navigator.storage?.persist?.()}catch(e){}
}
/* ---- stand-in for the retired servers ---- */
let current=null;const log=window.__log=[];
const reply=(url,body,type='text/plain',status=200)=>{const r=new Response(body,{status,headers:{'Content-Type':type}});Object.defineProperty(r,'url',{value:url});return r};
async function answer(req){
 const url=new URL(req.url),path=url.pathname.replace(/^\/+/,''),p=new URLSearchParams(url.search);let body='';
 if(req.method==='POST'){body=await req.text();for(const[k,v]of new URLSearchParams(body))p.append(k,v)}
 log.push(req.method+' '+url.host+url.pathname+url.search+(body?' :: '+body.slice(0,400):''));
 if(url.host===CDN){
  if(path.endsWith('.swf')){let d=await getFile(path);if(d){if(path===GAMES[current].root)d=setStageHeight(d,GAMES[current].stage);return reply(req.url,d,'application/x-shockwave-flash')}log.push('  missing '+path)}
  return reply(req.url,'','text/plain',404);
 }
 const g=GAMES[current];
 if(/^load(\.php)?$/.test(path))return reply(req.url,`zone=pub&w1=http://${CDN}/zones/pub/${g.gid}/widget.swf?s=1&w2=http://${API}`,'application/x-www-form-urlencoded');
 if(/session\/setup/.test(path))return reply(req.url,JSON.stringify({result:1,pid:'-1',pname:'',gname:g.code,gtype:'sp',dmode:'',mplayers:'1',friends:'',pd:await getSave(current)||'',awards:'',stats:'',ls:'',host:CDN,seed:Math.floor(Math.random()*999999),port:9339,server:'',lobby:'lobby',zone:'pub',ext:'',menu:'',wv:1,r:0,pms:'0',lr:'cc',swfs:{base:`http://${CDN}/zones/pub`,stinger:'/stingers/ccblocks.swf',dev:'',ad:'',adid:'',splash:`/${g.gid}/${g.file}bg`,game:`/${g.gid}/${g.file}`,stingerv:0,devv:0,splashv:1,gamev:g.ver},as:'',netcode:'1',urr:0,ss:`http://${API}`}),'application/json');
 return reply(req.url,'{"result":1}','application/json');
}
const realFetch=window.fetch.bind(window);
window.fetch=(input,init)=>{const u=new URL(input instanceof Request?input.url:String(input),location.href);return/(^|\.)casualcollective\.com$/.test(u.hostname)?answer(input instanceof Request?input:new Request(u,init)):realFetch(input,init)};
/* iOS only starts or restarts sound from a tap, so retry on every tap. */
const audio=[],AC=window.AudioContext;
if(AC)window.AudioContext=class extends AC{constructor(...a){super(...a);audio.push(this)}};
for(const n of['touchend','click'])addEventListener(n,()=>{for(const c of audio)if(c.state!=='running'&&c.state!=='closed')c.resume().catch(()=>{})},true);
/* ---- settings ---- */
/* Fewer pixels is the biggest speed win on a 3x screen, so cap what Ruffle sees. */
const GFX={fast:{dpr:1.25,quality:'low'},balanced:{dpr:2,quality:'medium'},sharp:{dpr:3,quality:'high'}};
let gfx='balanced';try{gfx=GFX[localStorage.getItem('pfp-gfx')]?localStorage.getItem('pfp-gfx'):gfx}catch(e){}
const realDpr=window.devicePixelRatio||1;
try{Object.defineProperty(window,'devicePixelRatio',{configurable:true,get:()=>Math.min(realDpr,GFX[gfx].dpr)})}catch(e){}
function showGfx(){document.querySelectorAll('[data-gfx]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.gfx===gfx))}
document.querySelectorAll('[data-gfx]').forEach(b=>b.onclick=()=>{gfx=b.dataset.gfx;try{localStorage.setItem('pfp-gfx',gfx)}catch(e){}showGfx()});
/* ---- library ---- */
const say=t=>{$('status').textContent=t};
async function home(){
 const rows=[];
 for(const id in GAMES){
  const g=GAMES[id],ready=!!(await getFile(g.root))&&!!(await getFile(`zones/pub/${g.gid}/${g.file}.v${g.ver}.swf`));
  const row=document.createElement('div');row.className='game';row.innerHTML='<div><strong></strong><small></small></div>';
  row.querySelector('strong').textContent=g.name;row.querySelector('small').textContent=ready?'Ready':'Needs its zip';
  const b=document.createElement('button');b.textContent='Play';b.className='go';b.disabled=!ready;b.dataset.game=id;b.onclick=()=>launch(id);row.append(b);rows.push(row);
 }
 $('games').replaceChildren(...rows);
}
$('file').onchange=async e=>{const f=[...e.target.files];e.target.value='';if(!f.length)return;try{await addZips(f);say('Added and ready to play.')}catch(err){say(err.message||'That file could not be read.')}home()};
/* ---- player ---- */
let player=null,ruffle=null,wake=null,mag=1,tall=false,px=0,py=0,turned=false,fill=true;
try{fill=localStorage.getItem('pfp-size')!=='original'}catch(e){}
const loadRuffle=()=>ruffle||(ruffle=new Promise((ok,no)=>{
 window.RufflePlayer=window.RufflePlayer||{};
 window.RufflePlayer.config={publicPath:new URL('ruffle/',location.href).href,polyfills:false,autoplay:'on',unmuteOverlay:'hidden',splashScreen:false,letterbox:'off',scale:'exactfit',forceScale:true,contextMenu:'off',upgradeToHttps:false,openUrlMode:'deny',warnOnUnsupportedContent:false,logLevel:'error'};
 const s=document.createElement('script');s.src='ruffle/ruffle.js';s.onload=()=>ok(window.RufflePlayer.newest());s.onerror=()=>{ruffle=null;no(Error('The Flash player did not load. Check your connection once, then try again.'))};document.head.append(s)}));
const stayAwake=async()=>{try{if(player&&!document.hidden)wake=await navigator.wakeLock?.request('screen')}catch(e){}};
/* Ruffle writes saves to storage only when a player closes or the page unloads, and iOS often skips the unload.
   Its pagehide handler just writes the saves, so call it regularly and whenever the app goes to the background. */
const saveNow=()=>{if(player)try{window.dispatchEvent(new Event('pagehide'))}catch(e){}};
setInterval(saveNow,10000);
document.addEventListener('visibilitychange',()=>{letGo();if(document.hidden)saveNow();stayAwake()});
/* Progress lives in localStorage, which the Home Screen app does not share with Safari, so let it be carried over. */
const isSave=k=>k.startsWith(CDN+'/');
const packSaves=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(isSave(k))o[k]=localStorage.getItem(k)}return o};
$('copy').onclick=async()=>{const o=packSaves();if(!Object.keys(o).length)return say('There is no progress to copy yet.');
 const t='PFP1:'+btoa(JSON.stringify(o));try{await navigator.clipboard.writeText(t);say('Progress copied. Open the other version and tap Paste progress.')}catch(e){prompt('Copy this text:',t)}};
$('paste').onclick=async()=>{let t='';try{t=await navigator.clipboard.readText()}catch(e){t=prompt('Paste your progress text:')||''}
 try{t=t.trim();if(!t.startsWith('PFP1:'))throw 0;const o=JSON.parse(atob(t.slice(5))),ks=Object.keys(o).filter(k=>isSave(k)&&typeof o[k]==='string');if(!ks.length)throw 0;
  if(ks.some(k=>localStorage.getItem(k))&&!confirm('Replace the progress saved here with the copied progress?'))return;
  for(const k of ks)localStorage.setItem(k,o[k]);say('Progress restored.')}catch(e){say('No copied progress found. Tap Copy progress in the other version first.')}};
async function launch(id){
 if(player)return;current=id;log.length=0;mag=1;tall=false;
 const p=$('play');p.hidden=false;$('home').hidden=true;try{(p.requestFullscreen||p.webkitRequestFullscreen)?.call(p)?.catch?.(()=>{})}catch(e){}
 $('sheet').hidden=true;$('loading').hidden=false;$('mTall').hidden=!GAMES[id].tall;
 try{
  const R=await loadRuffle();player=window.__player=R.createPlayer();$('mount').replaceChildren(player);layout();stayAwake();
  await player.ruffle().load({url:`http://${CDN}/${GAMES[id].root}`,allowScriptAccess:false,quality:GFX[gfx].quality,...window.__cfg});
  $('loading').hidden=true;
 }catch(e){quit();say('Could not start: '+(e.message||e))}
}
function quit(){letGo();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});player?.remove();player=null;wake?.release?.().catch(()=>{});wake=null;$('play').hidden=true;$('home').hidden=false;home()}
/* Always landscape: if the phone is upright (or rotation is locked) the whole screen is turned.
   Fill stretches the game to every edge. Original keeps its 7:5 shape, with buttons at the sides. */
const probe=document.createElement('div');probe.style.cssText='position:fixed;visibility:hidden;padding:var(--t) var(--r) var(--b) var(--l)';document.body.append(probe);
function layout(){
 if($('play').hidden)return;
 const c=getComputedStyle(probe),i=['Top','Right','Bottom','Left'].map(k=>parseFloat(c['padding'+k])),vw=innerWidth,vh=innerHeight,P=$('play').style;
 turned=vh>vw;const W=turned?vh:vw,H=turned?vw:vh,l=turned?i[0]:i[3],r=turned?i[2]:i[1],b=turned?0:i[2],G=6;
 P.width=W+'px';P.height=H+'px';P.transform=turned?`translateX(${vw}px) rotate(90deg)`:'none';
 const g=GAMES[current],rows=tall?g.tall:g.rows;let bw=W,bh=H;
 if(!fill){const side=Math.max(l,r)+50;bh=Math.min(H,(W-2*side)*rows/700);bw=bh*700/rows}
 const bx=(W-bw)/2,by=(H-bh)/2,w=bw*mag,h=bh*mag;
 Object.assign($('view').style,{left:bx+'px',top:by+'px',width:bw+'px',height:bh+'px'});
 px=Math.min(0,Math.max(bw-w,px));py=Math.min(0,Math.max(bh-h,py));
 Object.assign($('clip').style,{left:px+'px',top:py+'px',width:w+'px',height:h+'px'});
 Object.assign($('mount').style,{width:w+'px',height:h*g.stage/rows+'px'});
 $('left').hidden=$('right').hidden=fill;$('dot').hidden=!fill;
 if(fill)return;
 const m=bx-G,v=Math.max(G,b>0?14:G),pad=(el,x,w)=>Object.assign(el.style,{left:x+'px',top:v+'px',width:w+'px',height:H-v-Math.max(v,b)+'px',gridTemplateColumns:`repeat(${w>=78?2:1},minmax(0,1fr))`});
 pad($('left'),Math.max(l,G),m-Math.max(l,G));pad($('right'),bx+bw+G,m-Math.max(r,G));
}
const local=e=>turned?{x:e.clientY,y:innerWidth-e.clientX}:{x:e.clientX,y:e.clientY};
const client=(x,y)=>turned?{clientX:innerWidth-y,clientY:x}:{clientX:x,clientY:y};
/* The game's own row of build buttons, in its 700 x 500 space. */
function onBuildRow(o){const v=$('view'),x=(o.x-v.offsetLeft-px)/(v.offsetWidth*mag)*700,y=(o.y-v.offsetTop-py)/(v.offsetHeight*mag)*(tall?GAMES[current].tall:GAMES[current].rows);return x>185&&x<568&&y>424&&y<475}
addEventListener('resize',layout);visualViewport?.addEventListener('resize',layout);addEventListener('orientationchange',()=>setTimeout(layout,250));
/* ---- on-screen keys ---- */
const canvas=()=>player?.shadowRoot?.querySelector('canvas');
const key=(type,k,code)=>window.dispatchEvent(new KeyboardEvent(type,{key:k,code,bubbles:true,cancelable:true,shiftKey:multi}));
const tapKey=(k,code)=>{key('keydown',k,code);setTimeout(()=>key('keyup',k,code),70)};
let multi=false,aim=null;
const digit=(n,label)=>({label,build:true,run(){tapKey(String(n),'Digit'+n);setAim(this.el)}});
const act=(label,k,code,run)=>({label,run(){run?.();tapKey(k,code)}});
const LEFT=[digit(1,'Relay'),digit(2,'Miner'),digit(3,'Solar'),digit(4,'Store'),digit(5,'Repair'),digit(6,'Laser'),digit(7,'Missile'),{label:'Multi',run(){setMulti(!multi)}}];
const RIGHT=[act('Upgrade','u','KeyU'),act('Sell','r','KeyR'),act('THEL','t','KeyT'),act('Cancel','Escape','Escape',()=>{setMulti(false);setAim(null)}),
 {label:'Zoom +',hold:['q','KeyQ']},{label:'Zoom \u2212',hold:['e','KeyE']},{label:'Magnify',run(){mag=mag===1?1.6:1;const v=$('view');px=-(mag-1)*v.clientWidth/2;py=-(mag-1)*v.clientHeight/2;this.el.setAttribute('aria-pressed',mag>1);layout()}},{label:'Menu',run(){letGo();$('sheet').hidden=false}}];
function setMulti(v){if(v===multi)return;multi=v;key(v?'keydown':'keyup','Shift','ShiftLeft');LEFT[7].el.setAttribute('aria-pressed',v);if(!v)setAim(null)}
function setAim(el){aim=el;for(const d of LEFT)if(d.build)d.el.setAttribute('aria-pressed',d.el===el)}
function letGo(){if(!player)return;setMulti(false);setAim(null);for(const d of RIGHT)if(d.hold&&d.on){d.on=false;key('keyup',...d.hold)}drop()}
for(const[box,list]of[[$('left'),LEFT],[$('right'),RIGHT]])for(const d of list){
 const b=d.el=document.createElement('button');b.textContent=d.label;b.type='button';box.append(b);
 const end=()=>{b.classList.remove('down');if(d.hold&&d.on){d.on=false;key('keyup',...d.hold)}};
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.classList.add('down');if(d.hold){d.on=true;key('keydown',...d.hold)}else d.run()});
 for(const n of['pointerup','pointercancel','pointerleave'])b.addEventListener(n,end);
}
$('dot').onclick=()=>{letGo();$('sheet').hidden=false};
$('mSize').onclick=()=>{fill=!fill;mag=1;try{localStorage.setItem('pfp-size',fill?'fill':'original')}catch(e){}$('mSize').textContent=fill?'Original shape and side buttons':'Fill the screen';$('sheet').hidden=true;layout()};if(!fill)$('mSize').textContent='Fill the screen';
$('mBack').onclick=()=>{$('sheet').hidden=true};$('mExit').onclick=quit;
$('mTall').onclick=()=>{tall=!tall;$('mTall').textContent=tall?'Hide lower panel':'Show lower panel';$('sheet').hidden=true;layout()};
/* ---- touch ----
 A press is held back for a moment so that a pinch never clicks the game.
 One finger: tap and drag as a mouse. After a Build button: drag to aim (the
 target sits above your finger) and lift to place. Two fingers: the game's own zoom. */
const HOLD=65,LIFT=46;let one=null,pinch=null;const fingers=new Map();
/* Leave about one game frame between hover, press and release, and keep them in order.
   #touch covers the canvas because a lifting finger sends it a real 'pointer left', which cancels the press. */
const GAP=35;let hoverAt=0,downAt=0,lastDue=0,hx=-1,hy=-1;
function mouse(type,x,y,down){
 const now=performance.now();let due=Math.max(now,lastDue);
 if(type==='pointerdown')due=Math.max(due,hoverAt+GAP);if(type==='pointerup')due=Math.max(due,downAt+GAP);
 if(type==='pointermove'&&!down&&Math.hypot(x-hx,y-hy)>3){hoverAt=due;hx=x;hy=y}
 if(type==='pointerdown')downAt=due;lastDue=due;
 if(due-now<1)fire(type,x,y,down);else setTimeout(fire,due-now,type,x,y,down);
}
function fire(type,x,y,down){const c=canvas();if(!c)return;c.dispatchEvent(new PointerEvent(type,{bubbles:true,composed:true,cancelable:true,pointerId:1,pointerType:'mouse',isPrimary:true,button:type==='pointermove'?-1:0,buttons:down?1:0,...client(x,y)}))}
const press=o=>{if(o.sent)return;o.sent=true;clearTimeout(o.timer);mouse('pointerdown',o.x0,o.y0,true)};
const click=(x,y)=>{mouse('pointermove',x,y,false);mouse('pointerdown',x,y,true);mouse('pointerup',x,y,false)};
function drop(){if(!one)return;clearTimeout(one.timer);if(one.sent){if(!one.moved)mouse('pointermove',-99,-99,true);mouse('pointerup',one.moved?one.x:-99,one.moved?one.y:-99,false)}one=null}
const view=$('view'),stop=e=>{if(e.isTrusted&&e.pointerType!=='mouse'){e.stopPropagation();e.preventDefault();return true}return false};
view.addEventListener('pointerdown',e=>{
 if(!stop(e))return;try{view.setPointerCapture(e.pointerId)}catch(_){}
 const p=local(e);fingers.set(e.pointerId,{...p});
 if(fingers.size===1){const o=one={id:e.pointerId,x0:p.x,y0:p.y,x:p.x,y:p.y,at:performance.now(),moved:false,sent:false,aim:!!aim};if(!o.aim)mouse('pointermove',o.x,o.y,false);o.timer=setTimeout(()=>{if(o.aim)mouse('pointermove',o.x,o.y-LIFT,false);else press(o)},o.aim?130:HOLD)}
 else{drop();const[a,b]=[...fingers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2,sum:0}}
},true);
view.addEventListener('pointermove',e=>{
 if(!stop(e))return;const f=fingers.get(e.pointerId);if(!f)return;const q=local(e);f.x=q.x;f.y=q.y;
 if(one&&one.id===e.pointerId){one.x=f.x;one.y=f.y;if(!one.moved&&Math.hypot(f.x-one.x0,f.y-one.y0)>7)one.moved=true;
  if(one.aim){if(one.moved)mouse('pointermove',f.x,f.y-LIFT,false)}else if(one.moved||one.sent){press(one);mouse('pointermove',f.x,f.y,true)}}
 else if(pinch&&fingers.size===2){const[a,b]=[...fingers.values()],d=Math.hypot(a.x-b.x,a.y-b.y),x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  if(mag>1){px+=x-pinch.x;py+=y-pinch.y;layout()}
  pinch.sum+=d-pinch.d;while(Math.abs(pinch.sum)>=16){const s=Math.sign(pinch.sum);pinch.sum-=16*s;canvas()?.dispatchEvent(new WheelEvent('wheel',{bubbles:true,composed:true,cancelable:true,deltaY:-100*s,...client(x,y)}))}
  pinch.d=d;pinch.x=x;pinch.y=y}
},true);
for(const n of['pointerup','pointercancel'])view.addEventListener(n,e=>{
 if(!stop(e))return;fingers.delete(e.pointerId);if(fingers.size<2)pinch=null;
 const o=one;if(!o||o.id!==e.pointerId)return;if(n==='pointercancel')return drop();
 clearTimeout(o.timer);one=null;
 if(o.aim){const quick=!o.moved&&performance.now()-o.at<130;click(o.x,quick?o.y:o.y-LIFT);if(!multi)setAim(null)}
 else{if(!o.sent)click(o.x,o.y);else mouse('pointerup',o.x,o.y,false);if(!o.moved&&onBuildRow(o))setAim({})}
},true);
for(const n of['touchstart','touchmove','touchend'])view.addEventListener(n,e=>e.preventDefault(),{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());document.addEventListener('contextmenu',e=>e.preventDefault());
/* ---- start ---- */
showGfx();home().then(()=>setTimeout(()=>loadRuffle().catch(()=>{}),300));
const standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
$('install').hidden=standalone||!/iPhone|iPad|iPod/.test(navigator.userAgent);
if('serviceWorker'in navigator&&location.protocol==='https:'){
 const had=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!player)location.reload()});
 navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(e=>say('Offline copy failed: '+e.message));
 navigator.serviceWorker.ready.then(()=>{if(!$('status').textContent)say('Ready for offline use.')});
}
