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
/* ---- home screen ---- */
const say=t=>{$('status').textContent=t};
async function home(){
 $('games').textContent='';
 for(const id in GAMES){
  const g=GAMES[id],ready=!!(await getFile(g.root))&&!!(await getFile(`zones/pub/${g.gid}/${g.file}.v${g.ver}.swf`));
  const row=document.createElement('div');row.className='game';row.innerHTML='<div><strong></strong><small></small></div>';
  row.querySelector('strong').textContent=g.name;row.querySelector('small').textContent=ready?'Ready to play':'Add its zip first';
  const b=document.createElement('button');b.textContent='Play';b.className='go';b.disabled=!ready;b.dataset.game=id;b.onclick=()=>launch(id);row.append(b);$('games').append(row);
 }
}
$('file').onchange=async e=>{const f=[...e.target.files];e.target.value='';try{await addZips(f);say('Added. You can play now.')}catch(err){say(err.message||'That file could not be read.')}home()};
/* ---- player ---- */
let player=null,ruffle=null,view={z:1,x:0,y:0,tall:false,pan:false};
const loadRuffle=()=>ruffle||(ruffle=new Promise((ok,no)=>{
 window.RufflePlayer=window.RufflePlayer||{};
 window.RufflePlayer.config={publicPath:new URL('ruffle/',location.href).href,polyfills:false,autoplay:'on',unmuteOverlay:'hidden',splashScreen:false,letterbox:'off',scale:'showAll',forceScale:true,contextMenu:'off',upgradeToHttps:false,openUrlMode:'deny',warnOnUnsupportedContent:false,logLevel:'warn'};
 const s=document.createElement('script');s.src='ruffle/ruffle.js';s.onload=()=>ok(window.RufflePlayer.newest());s.onerror=()=>{ruffle=null;no(Error('The Flash player did not load.'))};document.head.append(s)}));
async function launch(id){
 current=id;log.length=0;say('Starting…');
 try{
  const R=await loadRuffle();$('home').hidden=true;$('play').hidden=false;$('bTall').hidden=!GAMES[id].tall;view={z:1,x:0,y:0,tall:false,pan:false};
  player=window.__player=R.createPlayer();$('mount').replaceChildren(player);layout();
  await player.ruffle().load({url:`http://${CDN}/${GAMES[id].root}`,allowScriptAccess:false});say('');
 }catch(e){exit();say('Could not start: '+(e.message||e))}
}
function exit(){player?.remove();player=null;$('play').hidden=true;$('home').hidden=false;home()}
function layout(){
 if($('play').hidden)return;const g=GAMES[current],rows=view.tall?g.tall:g.rows,W=$('view').clientWidth,H=$('view').clientHeight,fit=Math.min(W/700,H/rows),s=fit*view.z,w=700*s,h=rows*s;
 const keep=(p,size,box)=>size<=box?(box-size)/2:Math.min(0,Math.max(box-size,p));
 view.x=keep(view.x,w,W);view.y=keep(view.y,h,H);
 Object.assign($('clip').style,{left:view.x+'px',top:view.y+'px',width:w+'px',height:h+'px'});$('mount').style.height=g.stage*s+'px';$('mount').style.width=w+'px';
 for(const[b,v]of[['bPan',view.pan],['bTall',view.tall],['bKeys',!$('keys').hidden]])$(b).setAttribute('aria-pressed',v);
}
function zoom(f,cx=$('view').clientWidth/2,cy=$('view').clientHeight/2){const z=Math.max(1,Math.min(4,view.z*f)),k=z/view.z;view.x=cx-(cx-view.x)*k;view.y=cy-(cy-view.y)*k;view.z=z;layout()}
new ResizeObserver(layout).observe($('view'));
$('bExit').onclick=exit;$('bIn').onclick=()=>zoom(1.35);$('bOut').onclick=()=>zoom(1/1.35);$('bFit').onclick=()=>{view.z=1;layout()};
$('bPan').onclick=()=>{view.pan=!view.pan;layout()};$('bTall').onclick=()=>{view.tall=!view.tall;layout()};$('bKeys').onclick=()=>{$('keys').hidden=!$('keys').hidden;layout()};
/* Two fingers always zoom and pan. With Move on, one finger pans too. */
let g0=null;
const mid=t=>{const r=$('view').getBoundingClientRect(),a=t[0],b=t[1]||t[0];return{x:(a.clientX+b.clientX)/2-r.left,y:(a.clientY+b.clientY)/2-r.top,d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}};
const grab=t=>t.length>1||view.pan;
for(const n of['touchstart','touchmove','touchend','touchcancel'])$('view').addEventListener(n,e=>{
 if(n==='touchend'||n==='touchcancel'){g0=e.touches.length&&grab(e.touches)?mid(e.touches):null;return}
 if(!grab(e.touches))return;e.preventDefault();e.stopPropagation();const m=mid(e.touches);
 if(n==='touchmove'&&g0){view.x+=m.x-g0.x;view.y+=m.y-g0.y;if(e.touches.length>1&&g0.d>0)zoom(m.d/g0.d,m.x,m.y);else layout()}
 g0=m;
},{capture:true,passive:false});
/* Always let Ruffle see the release of a press it saw, or its mouse button sticks. */
let fwd=null;
for(const n of['pointerdown','pointermove','pointerup','pointercancel'])$('view').addEventListener(n,e=>{
 if(!e.isTrusted)return;
 if(n==='pointerdown'){if(view.pan||g0||(e.pointerType==='touch'&&!e.isPrimary))e.stopPropagation();else fwd=e.pointerId;return}
 if(e.pointerId===fwd){
  if(n==='pointermove'){if(g0)e.stopPropagation();return}
  fwd=null;
  if(n==='pointercancel')e.composedPath()[0].dispatchEvent(new PointerEvent('pointerup',{bubbles:true,composed:true,pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:true,button:0,buttons:0,clientX:e.clientX,clientY:e.clientY}));
  return;
 }
 if(view.pan||e.pointerType==='touch')e.stopPropagation();
},true);
const KEYS=[];
function key(k,code,type){(player||window).dispatchEvent(new KeyboardEvent(type,{key:k,code,bubbles:true,composed:true,cancelable:true}))}
function drawKeys(list){$('keys').textContent='';for(const[label,k,code]of list){const b=document.createElement('button');b.textContent=label;b.onpointerdown=e=>{e.preventDefault();key(k,code,'keydown')};b.onpointerup=b.onpointercancel=()=>key(k,code,'keyup');$('keys').append(b)}}
drawKeys(KEYS);$('bKeys').hidden=!KEYS.length;
home();
if(/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone)say('First tap Share, then Add to Home Screen. Open it from there, then add the zips.');
if('serviceWorker'in navigator&&location.protocol==='https:'){navigator.serviceWorker.register('sw.js').catch(e=>say('Offline copy failed: '+e.message));const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&$('play').hidden)location.reload()});navigator.serviceWorker.ready.then(()=>{if(!$('status').textContent)say('Ready for offline use.')})}
