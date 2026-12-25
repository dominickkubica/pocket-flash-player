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
  o.m1=q;if(fl&8){const r=rd(b,q),a=r.r(1),mu=r.r(1),k=r.r(4);r.r(k*4*a);r.r(k*4*mu);q=r.end()}if(fl&16)q+=2;if(fl&32){while(b[q])o.name+=String.fromCharCode(b[q++])}return o}
 function each(b,p,end,f){while(p<end){const h=u16(b,p),s=p;p+=2;let l=h&63;const c=h>>6;if(l===63){l=u32(b,p);p+=4}f(c,p,p+l,s);p+=l;if(!c)break}}
 const head=b=>8+Math.ceil((5+4*(b[8]>>3))/8)+4;
 function walk(b,p,end,f){let frame=1;const out=[];each(b,p,end,(c,q,n,s)=>{if(c===1)frame++;const r=f(c,q,n,frame);out.push(r===undefined?b.subarray(s,n):r)});return cat(out)}
 const isPlace=c=>c===26||c===70;
 const move=rule=>(c,b,q,n,f)=>{const o=place(b,q,c);if(!o.m)return;const m=rule(o,f);if(!m)return;return tag(c,cat([b.subarray(q,o.m0),Uint8Array.from(matrix({...o.m,...m})),b.subarray(o.m1,n)]))};
 const setLen=b=>{new DataView(b.buffer).setUint32(4,b.length,true);return b};
 /* A shape made of filled rectangles [x0,y0,x1,y1], all in one see-through colour. */
 function rects(id,list,rgba){
  const o=bits(),T=v=>Math.round(v*20),xs=list.flatMap(a=>[a[0],a[2]]),ys=list.flatMap(a=>[a[1],a[3]]);
  o.w(20,5);for(const v of[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)])o.w(T(v),20);
  const h=o.out(),e=bits(),edge=(vert,d)=>{e.w(1,1);e.w(1,1);e.w(15,4);e.w(0,1);e.w(vert,1);e.w(d,17)};e.w(1,4);e.w(0,4);
  for(const[a,b,c,d]of list){e.w(0,1);e.w(0b00101,5);e.w(20,5);e.w(T(a),20);e.w(T(b),20);e.w(1,1);edge(0,T(c-a));edge(1,T(d-b));edge(0,T(a-c));edge(1,T(b-d))}
  e.w(0,6);return tag(32,Uint8Array.from([id&255,id>>8,...h,1,0,...rgba,0,...e.out()]));
 }
 const put=(depth,id)=>tag(26,Uint8Array.from([6,depth&255,depth>>8,id&255,id>>8,...matrix({sx:1,sy:1,x:0,y:0})]));
 function stage(b,w,h){const o=bits();o.w(17,5);o.w(0,17);o.w(w*20,17);o.w(0,17);o.w(h*20,17);const s=head(b);return setLen(cat([b.subarray(0,8),Uint8Array.from(o.out()),b.subarray(s-4,s),walk(b,s,b.length,c=>c===9?tag(9,Uint8Array.of(0,0,0)):undefined)]))}
 /* Structure buttons: two columns against the right edge, E columns clear of it. The buttons are 55 x 72 in the original. */
 const grid=(W,L,R,E)=>{const T=(W-L-R)/700,top=25*T+4,step=(500-top)/4,S=(step-3)/70,cell=55*S+2;return{T,top,step,S,cell,x:W-E-2*cell}};
 const slot=(x,y,g)=>{const c=Math.floor((x-g.x)/g.cell),r=Math.floor((y-g.top)/g.step),n=r*2+c;return c>=0&&c<2&&r>=0&&n<7?{c,r,info:(y-g.top)/g.step-r>.66}:null};
 /* What a tap at x,y hits: null, or whether it is the Info strip, plus the point to press. Info is easier to hit than it looks. */
 const hit=(x,y,w)=>{const g=grid(w.W,w.L,w.R,w.E),s=slot(x,y,g);return s&&{info:s.info,x:g.x+(s.c+.5)*g.cell,y:g.top+s.r*g.step+(s.info?61:25)*g.S}};
 /* Actions for the selected structure take the place of the structure buttons, large and well apart. They are 90 x 20 in the original. */
 const ACT={mcMiners:200,mcPulser:200,mcMissiles:200,mcPlasma:275,mcUpgrade:275,mcRecycle:400},AS=1.9;
 const actX=(W,E)=>W-E-10-90*AS;
 const action=(x,y,w)=>{const ax=actX(w.W,w.E);if(x<ax-10)return null;for(const t of[200,275,400])if(y>t-14&&y<t+20*AS+14)return{x:ax+45*AS,y:t+10*AS};return null};
 /* Places where a structure cannot be put: the buttons, the map, the minerals and the top bar. */
 const covered=(x,y,w)=>{const g=grid(w.W,w.L,w.R,w.E),st=w.L+182;return x>g.x-4||y<25*g.T||(x<st&&y>370)||(x<st+135&&y>424)};
 /* L and R are the widths to keep clear of the notch and corners. */
 function game(b,{W,L,R,E}){
  const s=head(b),off=(W-700)/2,wide=W/700,ids={},ex={},full=new Set(),box={};
  each(b,s,b.length,(c,q,n)=>{
   if(isPlace(c)){const o=place(b,q,c);if(o.name)ids[o.name]??=o.id}
   else if(c===56){let p=q+2;for(let i=u16(b,q);i--;){const id=u16(b,p);let e=p+=2,t='';while(b[e])t+=String.fromCharCode(b[e++]);ex[id]=t;p=e+1}}
   else if(c===2||c===22||c===32||c===83){const r=rd(b,q+2),k=r.r(5),v=[r.r(k,1),r.r(k,1),r.r(k,1),r.r(k,1)].map(x=>x/20);box[u16(b,q)]=v;if(Math.abs(v[0])<1&&Math.abs(v[1]-700)<1&&Math.abs(v[2])<1&&Math.abs(v[3]-500)<1)full.add(u16(b,q))}
   else if(c===39){const l=[];each(b,q+4,n,(c2,q2)=>{if(isPlace(c2))l.push(place(b,q2,c2).id)});if(l.length===1&&full.has(l[0]))full.add(u16(b,q))}
  });
  const g=grid(W,L,R,E),{T,top}=g,ST=L+182,IN=ST+135;
  const order=['bRelay','bMiner','bEnergy','bStore','bRepair','bLaser','bRocket'];
  const root=move(o=>({mcBack:{sx:wide},mcClicks:{sx:wide},mcBackground:{x:W/2,sx:wide,sy:wide},mcBackground2:{x:W/2,sx:wide,sy:wide},mcBackground3:{x:W/2,sx:wide,sy:wide},mcMaps:{x:W/2},mcWaves:{x:o.m.x+off,y:top},mcUItop:{x:L,sx:T,sy:T},mcMinimap:{x:o.m.x+L}})[o.name]||(full.has(o.id)?{sx:wide}:null));
  const ui=move(o=>{const i=order.indexOf(o.name);if(i>=0)return{x:g.x+(i%2)*g.cell,y:top+(i>>1)*g.step,sx:o.m.sx*g.S,sy:o.m.sy*g.S};
   if(ACT[o.name])return{x:actX(W,E),y:ACT[o.name],sx:o.m.sx*AS,sy:o.m.sy*AS};
   if(o.name==='mcInfo')return{x:g.x-404};
   return/^mc(Energy|EnergyTxt|MineralsTxt|MPMTxt)$/.test(o.name)?{x:o.m.x-572+ST}:{x:o.m.x-180+IN}});
  const topBar=move(o=>o.m.x===0&&!o.name?{x:-L/T,sx:W/T/700}:null);
  /* Pop-ups stop taking taps if their parts are moved one by one, so slide the whole window: this._x = off. */
  const slide=by=>{const e=t=>[...t].map(c=>c.charCodeAt(0)),d=v=>{const u=new Uint8Array(4);new DataView(u.buffer).setInt32(0,v,true);return[...u]},push=a=>[0x96,a.length,0,...a];
   return tag(12,Uint8Array.from([...push([0,...e('this'),0]),0x1c,...push([0,...e('_x'),0,7,...d(Math.round(by))]),0x4f,0]))};
  const shade=by=>move(o=>full.has(o.id)?{x:-by,sx:o.m.sx*wide}:null);
  const panel=move(o=>full.has(o.id)?{x:o.m.x*wide,sx:o.m.sx*wide}:{x:o.m.x+off});
  /* The tutorial's arrows and highlight boxes mark the old positions, so leave them out. */
  const lesson=move(o=>full.has(o.id)?{y:3000}:box[o.id]&&box[o.id][0]>60&&box[o.id][1]-box[o.id][0]>50?{y:3000}:{x:o.m.x+L,y:o.m.y+top-25});
  const sprite=(q,n,f)=>tag(39,cat([b.subarray(q,q+4),walk(b,q+4,n,(c,q2,n2,fr)=>f(c,b,q2,n2,fr))]));
  /* Tell the page which panel is showing, by way of Flash's trace output. */
  const tell=f=>{const t=[...`pfp-panel:${f}\0`].map(c=>c.charCodeAt(0));return tag(12,Uint8Array.from([0x96,t.length+1,0,0,...t,0x26,0]))};
  const BAR=60001,INFO=60002,SHOP=60003,black=[0,0,0,205];
  return setLen(cat([b.subarray(0,s),walk(b,s,b.length,(c,q,n)=>{
   if(isPlace(c))return root(c,b,q,n);if(c!==39)return;const id=u16(b,q);
   if(id===ids.mcUI)return cat([rects(BAR,[[0,370,ST,500],[ST,424,IN,500]],black),rects(SHOP,[[g.x-4,top-4,W,500]],[0,0,0,150]),rects(INFO,[[IN,392,IN+305,500]],black),sprite(q,n,(c2,b2,q2,n2,f)=>{
    if(c2===1&&f===2)return cat([tell(f),put(2,SHOP),Uint8Array.of(64,0)]);
    if(c2===1&&f===3)return cat([tell(f),tag(28,Uint8Array.of(2,0)),put(4,INFO),Uint8Array.of(64,0)]);
    if(c2===1&&f>3)return cat([tell(f),Uint8Array.of(64,0)]);
    if(!isPlace(c2))return;const o=place(b2,q2,c2);if(f===1&&!o.name&&o.depth===3)return put(3,BAR);return ui(c2,b2,q2,n2)})]);
   if(id===ids.mcUItop)return sprite(q,n,(c2,b2,q2,n2)=>isPlace(c2)?topBar(c2,b2,q2,n2):undefined);
   if(/^tutorial\d$/.test(ex[id]||''))return sprite(q,n,(c2,b2,q2,n2)=>isPlace(c2)?lesson(c2,b2,q2,n2):undefined);
   if(/^(options|gameOver|missionReminder)$/.test(ex[id]||'')){
    /* The mission note folds into a "?" that belongs beside the speed buttons. */
    const by=ex[id]==='missionReminder'?L+180*T-180:off,sh=shade(by);
    return sprite(q,n,(c2,b2,q2,n2,f)=>isPlace(c2)?sh(c2,b2,q2,n2):c2===1&&f===2?cat([slide(by),Uint8Array.of(64,0)]):undefined)}
   if(/^(mainMenu|paused|cover)$/.test(ex[id]||''))return sprite(q,n,(c2,b2,q2,n2)=>isPlace(c2)?panel(c2,b2,q2,n2):undefined);
  })]));
 }
 return{stage,game,hit,action,covered};
})();
