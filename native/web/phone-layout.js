'use strict';
/* Rearranges the player's own copy of the game, in memory, for a wide phone screen.
   Nothing is written back to the stored files. W is the stage width that matches the screen at 500 rows. */
const PhoneLayout=(()=>{
 const rd=(b,p)=>{let t=p*8;return{r(n,s){let v=0;for(let i=0;i<n;i++,t++)v=v*2+((b[t>>3]>>(7-(t&7)))&1);return s&&n&&v>=2**(n-1)?v-2**n:v},end:()=>Math.ceil(t/8)}};
 const bits=()=>{const a=[];return{w(v,n){for(let i=n-1;i>=0;i--)a.push(Math.floor((v<0?v+2**n:v)/2**i)%2)},out(){while(a.length%8)a.push(0);const o=[];for(let i=0;i<a.length;i+=8)o.push(a.slice(i,i+8).reduce((x,y)=>x*2+y,0));return o}}};
 const u16=(b,p)=>b[p]|b[p+1]<<8,u32=(b,p)=>(b[p]|b[p+1]<<8|b[p+2]<<16|b[p+3]<<24)>>>0;
 const cat=l=>{const o=new Uint8Array(l.reduce((n,x)=>n+x.length,0));let p=0;for(const x of l){o.set(x,p);p+=x.length}return o};
 const tag=(c,body)=>{const n=body.length;return cat([Uint8Array.of(63|(c&3)<<6,c>>2,n&255,n>>8&255,n>>16&255,n>>>24),body])};
 function matrix(m){const o=bits();o.w(1,1);o.w(24,5);o.w(Math.round(m.sx*65536),24);o.w(Math.round(m.sy*65536),24);if(m.k0||m.k1){o.w(1,1);o.w(24,5);o.w(m.k0,24);o.w(m.k1,24)}else o.w(0,1);o.w(20,5);o.w(Math.round(m.x*20),20);o.w(Math.round(m.y*20),20);return o.out()}
 function place(b,p,c){ /* PlaceObject2 (26) and PlaceObject3 (70) */
  const x=c===70?1:0,fl=b[p],o={fl,depth:u16(b,p+1+x),id:0,name:''};let q=p+3+x;if(x&&b[p+1]&24)return o;if(fl&2){o.id=u16(b,q);q+=2}o.m0=q;
  if(fl&4){const r=rd(b,q),m={sx:1,sy:1,k0:0,k1:0};if(r.r(1)){const k=r.r(5);m.sx=r.r(k,1)/65536;m.sy=r.r(k,1)/65536}if(r.r(1)){const k=r.r(5);m.k0=r.r(k,1);m.k1=r.r(k,1)}const k=r.r(5);m.x=r.r(k,1)/20;m.y=r.r(k,1)/20;o.m=m;q=r.end()}
  o.m1=q;if(fl&8){const r=rd(b,q),a=r.r(1),mu=r.r(1),k=r.r(4);r.r(k*4*a);r.r(k*4*mu);q=r.end()}if(fl&16)q+=2;if(fl&32){while(b[q])o.name+=String.fromCharCode(b[q++]);q++}if(fl&64)q+=2;o.end=q;return o}
 function each(b,p,end,f){while(p<end){const h=u16(b,p),s=p;p+=2;let l=h&63;const c=h>>6;if(l===63){l=u32(b,p);p+=4}f(c,p,p+l,s);p+=l;if(!c)break}}
 const head=b=>8+Math.ceil((5+4*(b[8]>>3))/8)+4;
 function walk(b,p,end,f){let frame=1;const out=[];each(b,p,end,(c,q,n,s)=>{if(c===1)frame++;const r=f(c,q,n,frame);out.push(r===undefined?b.subarray(s,n):r)});return cat(out)}
 const isPlace=c=>c===26||c===70;
 const move=rule=>(c,b,q,n,f)=>{const o=place(b,q,c);if(!o.m)return;const m=rule(o,f);if(!m)return;return tag(c,cat([b.subarray(q,o.m0),Uint8Array.from(matrix({...o.m,...m})),b.subarray(o.m1,n)]))};
 const setLen=b=>{new DataView(b.buffer).setUint32(4,b.length,true);return b};
 /* A rounded card with a hairline edge. */
 function card(id,[x0,y0,x1,y1],rad,fill,line){
  const o=bits(),T=v=>Math.round(v*20),e=bits();o.w(20,5);for(const v of[x0-1,x1+1,y0-1,y1+1])o.w(T(v),20);
  const go=(x,y)=>{e.w(3,2);e.w(15,4);e.w(1,1);e.w(T(x),17);e.w(T(y),17)},turn=(a,b,c,d)=>{e.w(2,2);e.w(15,4);for(const v of[a,b,c,d])e.w(T(v),17)},w=x1-x0-2*rad,h=y1-y0-2*rad;
  e.w(1,4);e.w(1,4);e.w(0,1);e.w(0b01101,5);e.w(20,5);e.w(T(x0+rad),20);e.w(T(y0),20);e.w(1,1);e.w(1,1);
  go(w,0);turn(rad,0,0,rad);go(0,h);turn(0,rad,-rad,0);go(-w,0);turn(-rad,0,0,-rad);go(0,-h);turn(0,-rad,rad,0);
  e.w(0,6);return tag(32,Uint8Array.from([id&255,id>>8,...o.out(),1,0,...fill,1,20,0,...line,...e.out()]));
 }
 /* The same placement without its bevel, shadow or glow. */
 const bare=(c,b,q,n)=>{if(c!==70||b[q+1]!==1)return;const o=place(b,q,c);return o.end?tag(26,cat([Uint8Array.of(b[q]),b.subarray(q+2,o.end)])):undefined};
 /* An editable text with another size (h, in rows), width, alignment (2 is centred) and room for more lines. */
 function edit(b,q,n,{h,w=0,al,lines=1}){
  const r=rd(b,q+2),k=r.r(5),v=[r.r(k,1),r.r(k,1),r.r(k,1),r.r(k,1)];let p=r.end();const s=p,f=b[p],g=b[p+1],t=b.slice(s,n);p+=2;if(!(f&1))return;p+=2;if(g&128){while(b[p])p++;p++}
  const old=u16(b,p),z=h?h*20/old:1;if(h){t[p-s]=h*20&255;t[p-s+1]=h*20>>8}p+=2;if(f&4)p+=4;if(f&2)p+=2;if(g&32&&al!==undefined)t[p-s]=al;
  const o=bits();o.w(18,5);for(const x of[v[0],v[1]+w*20,v[2],Math.round(v[2]+(v[3]-v[2])*z*lines)])o.w(x,18);return tag(37,cat([b.subarray(q,q+2),Uint8Array.from(o.out()),t]))}
 const PANEL=[12,18,32,225],EDGE=[96,116,156,110];
 /* Small scripts, assembled by hand. */
 const str=t=>[0x96,t.length+2,0,0,...[...t].map(c=>c.charCodeAt(0)),0],get=n=>[...str(n),0x1c],BUILDING=[...get('_root'),...str('_building'),0x4e,0x12];
 const script=(...a)=>tag(12,Uint8Array.from([...a.flat(),0])),show=Uint8Array.of(64,0);
 const clip=(id,frames)=>tag(39,cat([Uint8Array.of(id&255,id>>8,frames.length&255,0),...frames.flatMap(x=>[...x,show]),Uint8Array.of(0,0)]));
 /* Reports to the page whenever a yes-or-no value in the game changes: whether it is idle (not building), and whether the Setup window is away. */
 const NOSETUP=[...get('_root'),...str('mcOptions'),0x4e,...str('_parent'),0x4e,0x12];
 /* _root.pfpZ is true once the pointer has been still for a few frames with nothing being built, or is off dragging the map: the halos then skip their sums.
    n = (int(n) + 1) * (x is unchanged) * (y is unchanged) * (not building); pfpZ = n > 6 || x < -1000 */
 const own=k=>[...get('this'),...str(k),0x4e],same=(k,o)=>[...own(k),...get(o),0x49,0x0c],keep=(k,o)=>[...str(o),...own(k),0x1d],int=n=>[0x96,5,0,7,n&255,n>>8&255,n>>16&255,n>>>24];
 const still=[...str('n'),...get('n'),0x18,...int(1),0x0a,...same('_xmouse','px'),...same('_ymouse','py'),...BUILDING,0x0c,0x1d,...keep('_xmouse','px'),...keep('_ymouse','py'),...get('_root'),...str('pfpZ'),...get('n'),...int(6),0x67,...own('_xmouse'),...int(-1000),0x48,0x11,0x4f];
 const watcher=(id,word,test)=>{const idle=word==='pfp-idle';const tell=[...str('o'),...get('b'),0x1d,...str(word+':'),...get('b'),0x47,0x26],head=[...str('b'),...test,0x1d,...get('b'),...get('o'),0x66];
  return clip(id,[[script(idle?still:[],head,[0x9d,2,0,tell.length&255,tell.length>>8],tell)],idle?[script(still,quiet())]:[]])};
 /* Restart removes the ships but leaves their looping sounds and the battle music playing. Once the game has loaded, wrap its
    clearEverything() so that it first does what the end of a mission does: stop every sound a ship or structure holds. */
 const quiet=()=>{
  const len=a=>[a.length&255,a.length>>8],ZERO=[0x96,5,0,7,0,0,0,0],of=(...k)=>k.slice(1).reduce((c,n)=>[...c,...str(n),0x4e],get(k[0]));
  const hush=list=>{
   const body=[...str('k'),0x4d,0x3c,...ZERO,...of('_root',list),...get('k'),0x4e,...str('_SFX'),0x4e,...str('stop'),0x52,0x17];
   const test=[0x4c,0x96,1,0,2,0x49],back=-(test.length+5+body.length+5)&65535;
   return[...of('_root',list),0x55,...test,0x9d,2,0,...len([...body,0,0,0,0,0]),...body,0x99,2,0,back&255,back>>8,0x17]};
  const mute=k=>[...get('_root'),...str(k),...ZERO,0x4f];
  const body=[...hush('_movingQue'),...hush('_nodeQue'),...mute('_soundMusicTension1Volume'),...mute('_soundMusicTension2Volume'),...ZERO,...get('_root'),...str('pfpClear'),0x52,0x17];
  const wrap=[...get('_root'),...str('pfpClear'),...of('_root','clearEverything'),0x4f,...get('_root'),...str('clearEverything'),0x9b,5,0,0,0,0,...len(body),...body,0x4f];
  return[...of('_root','pfpClear'),...of('_root','clearEverything'),0x12,0x11,0x9d,2,0,...len(wrap),...wrap]};
 /* An invisible disc that makes a small structure easier to tap. Only the one nearest the pointer is switched on, so in a tight group
    a neighbour never takes the tap, and none is on while building, so it never blocks a spot.
    d = distance squared; if (_root.pfpN == this || _root.pfpN is gone || d < _root.pfpD) this one becomes the nearest. */
 const of=(o,k)=>[...get(o),...str(k),0x4e],sq=k=>[...of('this',k),0x4c,0x0c],near=[...of('_root','pfpN'),...get('this'),0x49];
 const halo=(id,disc)=>{
  const take=[...get('_root'),...str('pfpN'),...get('this'),0x4f,...get('_root'),...str('pfpD'),...get('d'),0x4f];
  const sums=[str('d'),sq('_xmouse'),sq('_ymouse'),[0x47,0x1d],near,of('_root','pfpN'),str('_visible'),[0x4e,0x96,1,0,3,0x66,0x61],get('d'),of('_root','pfpD'),[0x48,0x61,0x12,0x9d,2,0,take.length&255,take.length>>8],take,get('this'),str('_visible'),near,BUILDING,[0x60,0x4f]].flat(),think=script(of('_root','pfpZ'),[0x9d,2,0,sums.length&255,sums.length>>8],sums);
  return clip(id,[[put(1,disc),think],[think]])};
 /* Tells the page that the game's menu is on screen. */
 const menuSign=id=>clip(id,[[script(str('pfp-menu:'),of('_parent','_visible'),[0x47,0x26])],[],[],[]]);
 const put=(depth,id,m={sx:1,sy:1,x:0,y:0})=>tag(26,Uint8Array.from([6,depth&255,depth>>8,id&255,id>>8,...matrix(m)]));
 function stage(b,w,h){const o=bits();o.w(17,5);o.w(0,17);o.w(w*20,17);o.w(0,17);o.w(h*20,17);const s=head(b);return setLen(cat([b.subarray(0,8),Uint8Array.from(o.out()),b.subarray(s-4,s),walk(b,s,b.length,c=>c===9?tag(9,Uint8Array.of(0,0,0)):undefined)]))}
 /* Structure buttons: two columns against the right edge, E columns clear of it. The buttons are 55 x 72 in the original. */
 const grid=(W,L,R,E)=>{const T=(W-L-R)/700,top=25*T+4,step=(500-top)/4,S=(step-3)/70,cell=55*S+2;return{T,top,step,S,cell,x:W-E-2*cell}};
 const slot=(x,y,g)=>{const c=Math.floor((x-g.x)/g.cell),r=Math.floor((y-g.top)/g.step),n=r*2+c;return c>=0&&c<2&&r>=0&&n<7?{c,r,info:(y-g.top)/g.step-r>.66}:null};
 /* What a tap at x,y hits: null, or whether it is the Info strip, plus the point to press. Info is easier to hit than it looks. */
 const hit=(x,y,w)=>{const g=grid(w.W,w.L,w.R,w.E),s=slot(x,y,g);return s&&{info:s.info,x:g.x+(s.c+.5)*g.cell,y:g.top+s.r*g.step+(s.info?61:25)*g.S}};
 /* Actions for the selected structure take the place of the structure buttons, large and well apart. They are 90 x 20 in the original. */
 const ACT={mcMiners:120,mcPulser:120,mcMissiles:120,mcPlasma:194,mcUpgrade:194,mcRecycle:304},AS=1.9;
 const ACTS=[...new Set(Object.values(ACT))];
 /* The map sits in the lower left corner, clear of the screen's rounding; beside a notch there is room for it below. */
 const corner=L=>L>22?{x:20,up:10}:{x:L,up:0};
 const actX=(W,E)=>W-E-10-90*AS;
 const action=(x,y,w)=>{const ax=actX(w.W,w.E);if(x<ax-10)return null;for(const t of ACTS)if(y>t-14&&y<t+20*AS+14)return{x:ax+45*AS,y:t+10*AS};return null};
 /* Places where a structure cannot be put: the buttons, the map, the minerals and the top bar. */
 const covered=(x,y,w)=>{const g=grid(w.W,w.L,w.R,w.E),m=corner(w.L);return x>g.x-4||y<25*g.T||(x<m.x+184&&y>360-m.up)};
 /* Skip the publisher's logo film: keep only its first frame's stop and its last frame's script, which tells the game it has finished. */
 function intro(b){
  const s=head(b),gone=new Uint8Array(0);
  return setLen(cat([b.subarray(0,s),walk(b,s,b.length,(c,q,n)=>{
   if(c!==39)return;const last=u16(b,q+2);
   return tag(39,cat([Uint8Array.of(b[q],b[q+1],2,0),walk(b,q+4,n,(c2,q2,n2,fr)=>c2===12&&(fr===1||fr===last)||c2===0||c2===1&&(fr===2||fr===last+1)?undefined:gone)]));
  })]));
 }
 /* Zoom to 300% instead of 100%, zoom faster, and let a drag move the map exactly with the finger. Same-length changes to the game's own code. */
 const MAXZOOM=300;
 function camera(b){
  const find=(pat,from=0)=>{outer:for(let i=from;i<b.length-pat.length;i++){if(b[i]!==pat[0])continue;for(let k=1;k<pat.length;k++)if(pat[k]!==null&&b[i+k]!==pat[k])continue outer;return i}return-1};
  const _=null,wheel=find([0x96,7,0,4,_,7,2,0,0,0,0x0c,0x47,0x87,1,0]);if(wheel<0)return;b[wheel+6]=3;
  let p=wheel;for(let n=0;n<2;n++){p=find([0x96,7,0,4,_,7,100,0,0,0,0x67,0x12,0x9d,_,_,_,_,0x96,5,0,7,100,0,0,0,0x87],p+1);if(p<0||p>wheel+2000)return;for(const k of[6,21]){b[p+k]=MAXZOOM&255;b[p+k+1]=MAXZOOM>>8}}
  const tail=[0x96,5,0,7,2,0,0,0,0x4e,0x0b,0x96,5,0,7,80,0,0,0,0x0d];p=0;
  while((p=find(tail,p+1))>0)for(let q=p-12;q<p;q++)if(b[q]===7&&b[q+1]===200&&!b[q+2]){b[q+1]=100;b[p+9]=0x0d;b[p+14]=1}
  /* The clip that takes drags is stretched to the screen's width, so have it read the pointer from _root, which is not. */
  const names=find([...'basePoint\0\0baseMap\0'].map(c=>c.charCodeAt(0)));if(names<5||b[names-5]!==0x88)return;
  const end=names-2+u16(b,names-4),root=new TextDecoder('latin1').decode(b.subarray(names,end)).split('\0').indexOf('_root');if(root<0||root>255)return;
  for(const k of[20,21])for(p=names-6000;(p=find([0x96,7,0,8,1,7,k,0,0,0,0x22],p+1))>0&&p<names;)b[p+4]=root; /* the code comes before its table of names */
 }
 /* A drag on the map is sent to an invisible area far off the left of the stage, so it also works when it starts on a structure. */
 const PAD=-20000;
 /* L and R are the widths to keep clear of the notch and corners. */
 function game(b,{W,L,R,E}){
  b=b.slice();camera(b);
  let clicks=null;const s=head(b),off=(W-700)/2,wide=W/700,ids={},ex={},full=new Set(),box={},parts={},at={},kind={};
  each(b,s,b.length,(c,q,n)=>{
   if(c!==0)kind[u16(b,q)]??=c;
   if(isPlace(c)){const o=place(b,q,c);if(o.name)ids[o.name]??=o.id;if(o.name==='mcClicks')clicks=o}
   else if(c===56){let p=q+2;for(let i=u16(b,q);i--;){const id=u16(b,p);let e=p+=2,t='';while(b[e])t+=String.fromCharCode(b[e++]);ex[id]=t;p=e+1}}
   else if(c===2||c===22||c===32||c===83){const r=rd(b,q+2),k=r.r(5),v=[r.r(k,1),r.r(k,1),r.r(k,1),r.r(k,1)].map(x=>x/20);box[u16(b,q)]=v;if(Math.abs(v[0])<1&&Math.abs(v[1]-700)<1&&Math.abs(v[2])<1&&Math.abs(v[3]-500)<1)full.add(u16(b,q))}
   else if(c===39){const l=[];let fr=1;each(b,q+4,n,(c2,q2)=>{if(c2===1)fr++;if(isPlace(c2)){const o=place(b,q2,c2);l.push(o.id);(parts[u16(b,q)]??=[]).push({...o,fr})}});if(l.length===1&&full.has(l[0]))full.add(u16(b,q))}
  });
  const g=grid(W,L,R,E),{T,top}=g,{x:ML,up:UP}=corner(L),IN=ML+180,SX=g.x+g.cell,SY=top+3*g.step;
  const order=['bRelay','bMiner','bEnergy','bStore','bRepair','bLaser','bRocket'];
  /* The structure buttons share one face, in an enabled and a disabled colour. */
  const kid=(id,fr,n=0)=>(parts[id]||[]).filter(o=>o.fr===fr&&o.id)[n]?.id,swap={},dark=new Set();
  const GREEN=[[22,56,46,240],[52,200,150,210]],GREY=[[13,17,28,225],[40,51,74,150]];
  for(const o of(parts[ids.mcUI]||[])){
   if(order.includes(o.name)){
    const face=(parts[o.id]||[]).find(p=>p.name==='bRelay')?.id,strip=(parts[o.id]||[]).find(p=>p.m&&p.m.y===50)?.id;
    const f=[0,0,52,63];swap[kid(kid(face,1),1)]=[f,5,...GREEN];swap[kid(kid(face,2),1)]=[f,5,...GREY];const fl=(parts[face]||[]).find(p=>p.name==='mcFlash')?.id;if(fl)swap[kid(fl,1)]=[f,5,[200,40,70,255],[255,90,120,255]];
    if(strip)swap[kid(kid(strip,1),1)]=[[1.5,0,38.5,37],3,[255,255,255,26],[255,255,255,0]];
    for(const p of parts[o.id])if(kind[p.id]===11)dark.add(p.id);
   }else if(ACT[o.name])for(const fr of[1,2]){const id=kid(o.id,fr);if(id)swap[id]=[[0,-5,90,25],6,fr===1?PANEL:[40,52,80,240],o.name==='mcRecycle'?[255,59,105,150]:[52,200,150,150]]}
  }
  const mini=(parts[ids.mcMinimap]||[]).find(o=>o.name==='mcMap')?.id;swap[kid(mini,1)]=[[-85,-60,85,60],4,[7,11,20,255],[0,0,0,0]];
  const kept=[];
  /* Notes and windows share the panels' look. */
  const DARK=[12,18,32,250],LINE=[70,86,120,200],bareIn=new Set(),texts={};
  for(const o of(parts[ids.mcUI]||[])){
   if(order.includes(o.name)){bareIn.add(o.id);bareIn.add((parts[o.id]||[]).find(p=>p.name==='bRelay')?.id)}
   if(o.name==='mcInfo')for(const p of parts[o.id]||[])if(p.fr>1&&box[p.id]&&box[p.id][1]-box[p.id][0]>150&&kind[p.id]!==11){const[x0,x1,y0,y1]=box[p.id];swap[p.id]=[[x0,y0,x1,y1],8,DARK,LINE]}
   if(ACT[o.name])for(const p of parts[o.id]||[])if(kind[p.id]===37)texts[p.id]={al:2};
   if(o.name==='mcMineralsTxt')texts[o.id]={h:18};if(o.name==='mcMPMTxt')texts[o.id]={h:14};if(o.name==='mcEnergyTxt')texts[o.id]={h:13,lines:2};
   if(/^mcTxt[ABC]$/.test(o.name))texts[o.id]={h:12,w:30};if(/^mcTxt[DE]$/.test(o.name))texts[o.id]={h:12};
  }
  const child=(id,name)=>(parts[id]||[]).find(o=>o.name===name)?.id,named=n=>+Object.keys(ex).find(i=>ex[i]===n),win={o:named('options'),g:named('gameOver'),r:named('missionReminder')},msg=child(win.g,'mcMessage');
  const plate=(id,down=0)=>{const v=box[id];swap[id]=[[v[0],v[2],v[1],v[3]+down],10,DARK,LINE]};
  for(const p of[...parts[win.o]||[],...(parts[msg]||[]).filter(p=>p.m?.x===0||p.fl&1)])if(box[p.id]&&kind[p.id]!==11&&kind[p.id]!==37&&box[p.id][0]<200)plate(p.id);
  for(const p of parts[win.r]||[])if(box[p.id]&&kind[p.id]!==11)plate(p.id,13);
  /* Buttons in the windows and prompts: the same face everywhere, at least TAP rows (44 points) tall. Each gets its own shapes, because the menus share the old ones.
     Their click scripts jump into the bytes before them, so the button's own place in the window must stay byte for byte as it was: shift what is inside it instead. */
  const TAP=60,up=354/T-374,faces={};let spare=60020;
  const face=(id,w,h,z,at)=>{if(!id||faces[id])return;const pad=Math.max(0,(TAP/z-h)/2),[dx,dy]=at(pad);faces[id]={w,h,pad,dx,dy,up:spare++,on:spare++}};
  const zg=Math.min(1.3,(g.x-L-16)/611,(466-top)/314),ob=box[(parts[win.o]||[]).find(p=>box[p.id]&&kind[p.id]!==11)?.id]||[0,700,0,500],zo=Math.min(1.15,(476-top)/382);
  const VIEW={options:[W/2-(ob[0]+ob[1])/2*zo,(top+480)/2-245*zo,zo],gameOver:[(L+g.x-611*zg)/2-45*zg,(top+478)/2-194*zg,zg],missionReminder:[L,0,T]};
  const okId=(parts[win.o]||[]).find(p=>!p.name&&kind[p.id]===39&&p.m)?.id,tick=child(win.o,'mcSM');face(okId,50,30,zo,p=>[-6,1-p]);
  for(const p of parts[msg]||[])if(kind[p.id]===39&&p.m?.y===280)face(p.id,p.name?170:p.m.x>200?50:60,30,zg,p=>[0,-p]);
  face((parts[win.r]||[]).find(p=>p.fr===1&&kind[p.id]===39)?.id,155,30,T,()=>[0,up+4]);
  /* YES and NO under Quit and Restart, kept left of the structure buttons. */
  const room=(g.x-8-L)/T;
  for(const o of(parts[ids.mcUItop]||[]))if(/^b(Quit|Restart)$/.test(o.name))for(const p of parts[o.id]||[])if(kind[p.id]===39&&p.m?.y>=25){
   const no=Math.min(25,room-o.m.x-45),same=p.m.y>25;face(p.id,same?90:45,same?40:25,T,d=>same?[no-45-p.m.x,60/T+34+d-p.m.y]:[(p.m.x>0?no:no-49)-p.m.x,30+d-p.m.y])}
  const warn=Object.keys(ex).find(i=>ex[i]==='waveBar');for(const p of parts[warn]||[])if(kind[p.id]===37)texts[p.id]={h:13};else if(box[p.id])swap[p.id]=[[0,0,180,20],6,DARK,[255,59,105,180]];
  delete swap[undefined];delete swap.NaN;
  /* Black lettering would vanish on the dark buttons. */
  const light=(q,n)=>{const r=rd(b,q+2),k=r.r(5);r.r(k);r.r(k);r.r(k);r.r(k);const m=rd(b,r.end());if(m.r(1)){const j=m.r(5);m.r(j);m.r(j)}if(m.r(1)){const j=m.r(5);m.r(j);m.r(j)}const j=m.r(5);m.r(j);m.r(j);const o=b.slice(q,n);for(let i=m.end()+2-q;i<o.length-6;i++)if((o[i]&0xf4)===0x84){const c=i+(o[i]&8?3:1);if(!o[c]&&!o[c+1]&&!o[c+2])o.set([230,235,242],c)}return tag(11,o)};
  const root=move(o=>({mcBack:{sx:wide},mcClicks:{sx:wide},mcBackground:{x:W/2,sx:wide,sy:wide},mcBackground2:{x:W/2,sx:wide,sy:wide},mcBackground3:{x:W/2,sx:wide,sy:wide},mcMaps:{x:W/2},mcWaves:{x:o.m.x+off,y:top},mcUItop:{x:L,sx:T,sy:T},mcMinimap:{x:o.m.x+ML,y:o.m.y-6-UP}})[o.name]||(full.has(o.id)?{sx:wide}:null));
  const ui=move(o=>{const i=order.indexOf(o.name);if(i>=0)return{x:g.x+(i%2)*g.cell,y:top+(i>>1)*g.step,sx:o.m.sx*g.S,sy:o.m.sy*g.S};
   if(ACT[o.name])return{x:actX(W,E),y:ACT[o.name],sx:o.m.sx*AS,sy:o.m.sy*AS};
   if(o.name==='mcInfo')return{x:g.x-404,y:0};
   /* Minerals, income and energy fill the free place beside the last structure. */
   if(/^mc(Energy|EnergyTxt|MineralsTxt|MPMTxt)$/.test(o.name))return{x:SX+(o.name==='mcEnergy'?8:6),y:SY+{mcMineralsTxt:3,mcMPMTxt:25,mcEnergyTxt:58,mcEnergy:97}[o.name],...(o.name==='mcEnergy'?{sx:o.m.sx*.58}:{})};
   return{x:o.m.x-180+IN+12,y:o.m.y-27-UP}});
  const topBar=move(o=>o.m.x===0&&!o.name?{x:-L/T,sx:W/T/700}:null);
  /* Pop-ups stop taking taps if their parts are moved one by one, so slide the whole window: this._x = off. */
  const int=v=>{const u=new Uint8Array(4);new DataView(u.buffer).setInt32(0,Math.round(v),true);return[0x96,5,0,7,...u]},set=(k,v)=>[...get('this'),...str(k),...int(v),0x4f];
  const panel=move(o=>full.has(o.id)?{x:o.m.x*wide,sx:o.m.sx*wide}:{x:o.m.x+off});
  /* The tutorial's arrows and highlight boxes mark the old positions, so leave them out. */
  const lesson=move(o=>full.has(o.id)?{y:3000}:box[o.id]&&box[o.id][0]>60&&box[o.id][1]-box[o.id][0]>50?{y:3000}:{x:o.m.x+L,y:o.m.y+top-25});
  const sprite=(q,n,f)=>tag(39,cat([b.subarray(q,q+4),walk(b,q+4,n,(c,q2,n2,fr)=>f(c,b,q2,n2,fr))]));
  /* Tell the page which panel is showing, by way of Flash's trace output. */
  const tell=f=>{const t=[...`pfp-panel:${f}\0`].map(c=>c.charCodeAt(0));return tag(12,Uint8Array.from([0x96,t.length+1,0,0,...t,0x26,0]))};
  /* Info notes open beside their button. */
  const NOTE={2:0,3:2,4:1,5:4,6:3,7:5,8:6};
  const NS=1.25,noteAt=f=>f in NOTE?[g.x-404*NS,Math.min(292,top+(NOTE[f]>>1)*g.step+12)]:[g.x-450,f>18?150:225];
  api.places={g,acts:ACTS,left:ML,up:UP,panel:IN+10,stock:[SX,SY,g.cell,g.step],VIEW:Object.fromEntries(Object.entries(VIEW).map(([k,[x,y,z]])=>[k,[Math.round(x),Math.round(y),Math.round(z*100)/100]])),note:f=>noteAt(f).map(Math.round),actX:actX(W,E)};
  /* Their arrows pointed at the old buttons. */
  const note=move(o=>!o.id||(box[o.id]&&box[o.id][1]-box[o.id][0]<30)?{x:-3000}:null),infoId=(parts[ids.mcUI]||[]).find(o=>o.name==='mcInfo')?.id;
  const BAR=60001,INFO=60002,WATCH=60004,DISC=60005,HALO=60006,ROW=60010,MENU=60007,SETUP=60008,FAR=60009,STOCK=60011,menuId=+Object.keys(parts).find(k=>parts[k].some(o=>o.name==='mcPages'));
  let placed=false,discs=false;
  return setLen(cat([b.subarray(0,s),walk(b,s,b.length,(c,q,n)=>{
   if(isPlace(c))return root(c,b,q,n);
   if(c===1&&!placed){placed=true;return cat([watcher(WATCH,'pfp-idle',BUILDING),put(950,WATCH),watcher(SETUP,'pfp-clear',NOSETUP),put(951,SETUP),show])}
   if(c===11&&dark.has(u16(b,q)))return light(q,n);
   if(c===37&&texts[u16(b,q)])return edit(b,q,n,texts[u16(b,q)]);
   if((c===2||c===22||c===32||c===83)&&swap[u16(b,q)])return card(u16(b,q),...swap[u16(b,q)]);
   if(c!==39)return;const id=u16(b,q);
   if(/^building[A-Z]/.test(ex[id]||'')){const first=discs?[]:[card(DISC,[-20,-20,20,20],19,[0,0,0,0],[0,0,0,0]),halo(HALO,DISC)];discs=true;return cat([...first,sprite(q,n,(c2,b2,q2,n2,f)=>c2===1&&f===2?cat([put(900,HALO),show]):undefined)])}
   if(clicks&&id===clicks.id){const m=clicks.m,sx=m.sx*wide,at={sx:100/sx,sy:100/m.sy,x:(PAD-m.x)/sx,y:(250-m.y)/m.sy};let first=true;
    return cat([card(FAR,[-50,-50,50,50],1,[0,0,0,0],[0,0,0,0]),sprite(q,n,c2=>{if(c2===1&&first){first=false;return cat([put(2,FAR,at),show])}})])}
   if(bareIn.has(id))return sprite(q,n,(c2,b2,q2,n2)=>bare(c2,b2,q2,n2));
   if(ex[id]==='waveBar')return sprite(q,n,(c2,b2,q2,n2)=>isPlace(c2)?move(o=>({x:o.m.x+ML-2,y:o.m.y-22-UP}))(c2,b2,q2,n2):undefined);
   if(faces[id]){const w=faces[id];return cat([card(w.up,[0,-w.pad,w.w,w.h+w.pad],7,[33,43,66,255],[86,104,144,255]),card(w.on,[0,-w.pad,w.w,w.h+w.pad],7,[59,125,237,255],[107,159,245,255]),sprite(q,n,(c2,b2,q2,n2,f)=>{
    if(!isPlace(c2))return;if(place(b2,q2,c2).depth!==1)return move(o=>({x:o.m.x+w.dx,y:o.m.y+w.dy}))(c2,b2,q2,n2);const t=put(1,f===1?w.up:w.on,{sx:1,sy:1,x:w.dx,y:w.dy});if(f>1)t[6]=7;return t})])}
   if(id===tick)return cat([card(ROW,[-10,-12,262,57],5,[0,0,0,0],[0,0,0,0]),sprite(q,n,(c2,b2,q2,n2,f)=>c2===1&&f===2?cat([put(900,ROW),show]):undefined)]);
   if(id===infoId)return sprite(q,n,(c2,b2,q2,n2,f)=>{if(isPlace(c2))return note(c2,b2,q2,n2);if(c2===1&&f>2){const[x,y]=noteAt(f-1);return cat([script(set('_x',x),set('_y',y),set('_xscale',f-1 in NOTE?100*NS:100),set('_yscale',f-1 in NOTE?100*NS:100)),show])}});
   if(id===ids.mcUI)return cat([card(BAR,[ML-2,362-UP,IN+2,494-UP],10,PANEL,EDGE),card(STOCK,[SX,SY,SX+52*g.S,SY+70*g.S],10,PANEL,EDGE),card(INFO,[IN+10,362-UP,IN+300,494-UP],10,PANEL,EDGE),sprite(q,n,(c2,b2,q2,n2,f)=>{
    if(c2===1&&f===2)return cat([tell(f),Uint8Array.of(64,0)]);
    if(c2===1&&f===3)return cat([tell(f),put(4,INFO),Uint8Array.of(64,0)]);
    if(c2===1&&f===14)return cat([tell(f),...kept.map(k=>k[0]),show,...kept.map(k=>tag(28,Uint8Array.of(k[1]&255,k[1]>>8)))]);
    if(c2===1&&f>3)return cat([tell(f),Uint8Array.of(64,0)]);
    if(!isPlace(c2))return;const o=place(b2,q2,c2);if(f===1&&!o.name&&o.depth===3)return cat([put(2,STOCK),put(3,BAR)]);if(f===13&&!o.name&&o.id)return new Uint8Array(0);const t=ui(c2,b2,q2,n2);if(f===1&&order.includes(o.name))kept.push([t,o.depth]);return t})]);
   if(id===ids.mcUItop)return sprite(q,n,(c2,b2,q2,n2)=>isPlace(c2)?topBar(c2,b2,q2,n2):undefined);
   if(/^tutorial\d$/.test(ex[id]||''))return sprite(q,n,(c2,b2,q2,n2)=>isPlace(c2)?lesson(c2,b2,q2,n2):undefined);
   if(/^(options|gameOver|missionReminder)$/.test(ex[id]||'')){
    /* The mission note folds into a "?" that belongs beside the speed buttons. */
    const[X,Y,Z]=VIEW[ex[id]],small=ex[id]==='missionReminder';
    const sh=move((o,f)=>full.has(o.id)?{x:-X/Z,y:-Y/Z,sx:o.m.sx*wide/Z,sy:o.m.sy/Z}:small&&f<10&&!faces[o.id]?{y:o.m.y+up}:null);
    return sprite(q,n,(c2,b2,q2,n2,f)=>isPlace(c2)?sh(c2,b2,q2,n2,f):c2===1&&f===2?cat([script(set('_x',X),set('_y',Y),set('_xscale',Z*100),set('_yscale',Z*100)),Uint8Array.of(64,0)]):undefined)}
   if(id===menuId){let first=true;return cat([menuSign(MENU),sprite(q,n,(c2,b2,q2,n2)=>{if(isPlace(c2))return panel(c2,b2,q2,n2);if(c2===1&&first){first=false;return cat([put(901,MENU),show])}})])}
   if(/^(mainMenu|paused|cover)$/.test(ex[id]||''))return sprite(q,n,(c2,b2,q2,n2)=>isPlace(c2)?panel(c2,b2,q2,n2):undefined);
  })]));
 }
 const api={intro,stage,game,hit,action,covered,PAD};return api;
})();
