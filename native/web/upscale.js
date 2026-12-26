'use strict';
/* Redraws the game's small bitmaps (structures, asteroids, icons) at four times the size, in memory, so they stay sharp on a phone screen.
   Every shape filled with one has its fill scaled to match, so nothing moves or changes size. Any trouble gives back the bytes unchanged. */
const Upscale=(()=>{
 const MAX=64; /* widest and tallest bitmap to enlarge, in pixels; larger ones are backgrounds and pictures */
 const u16=(b,p)=>b[p]|b[p+1]<<8,u32=(b,p)=>(b[p]|b[p+1]<<8|b[p+2]<<16|b[p+3]<<24)>>>0;
 const get=(b,t,n)=>{let v=0;for(;n>0;){const r=t&7,k=Math.min(8-r,n);v=v*2**k+(b[t>>3]>>8-r-k&(1<<k)-1);t+=k;n-=k}return v};
 const sget=(b,t,n)=>{const v=get(b,t,n);return n&&v>=2**(n-1)?v-2**n:v};
 const head=b=>8+Math.ceil((5+4*(b[8]>>3))/8)+4;
 function* tags(b,p=head(b),end=b.length){while(p<end){const s=p,h=u16(b,p);p+=2;let l=h&63;if(l===63){l=u32(b,p);p+=4}yield{c:h>>6,s,p,e:p+l};p+=l;if(!(h>>6))break}}
 /* Find the bitmap fills in a shape and where the scale numbers of each one are stored, as [bit position, length]. */
 function uses(b,tg,add){
  const c=tg.c,morph=c===46||c===84,v=c===2?1:c===22?2:c===32?3:4,rgba=morph||v>2?4:3;let p=tg.p+2,t;
  const over=()=>{if(p>tg.e)throw Error('shape '+u16(b,tg.p))};
  const rect=()=>{p+=Math.ceil((5+4*(b[p]>>3))/8)};
  const matrix=()=>{const m=[];t=p*8;if(get(b,t++,1)){const n=get(b,t,5);t+=5;m.push([t,n],[t+n,n]);t+=2*n}const sc=m.length;if(get(b,t++,1)){const n=get(b,t,5);t+=5;m.push([t,n],[t+n,n]);t+=2*n}t+=5+2*get(b,t,5);p=Math.ceil(t/8);return sc?m:null};
  const fill=()=>{const f=b[p++];
   if(f===0)p+=morph?8:rgba;
   else if(f===16||f===18||f===19){matrix();if(morph)matrix();const n=b[p++]&15;p+=n*(morph?10:1+rgba);if(f===19)p+=morph?4:2}
   else if(f>=64&&f<=67){const id=u16(b,p);p+=2;const m=matrix(),m2=morph?matrix():[];add(id,m&&m2&&[...m,...m2],f)}
   else throw Error('fill '+f);over()};
  const count=()=>{let n=b[p++];if(n===255&&v>1){n=u16(b,p);p+=2}return n};
  const fills=()=>{for(let n=count();n--;)fill()};
  const lines=()=>{for(let n=count();n--;)if(v<4)p+=2+rgba;else{const a=b[p+2];p+=4;if((a>>4&3)===2)p+=2;if(a&8)fill();else p+=4}over()};
  rect();if(morph){rect();if(c===84){rect();rect();p++}p+=4;fills();return}
  if(v===4){rect();p++}
  fills();lines();let nf=b[p]>>4,nl=b[p]&15;t=(p+1)*8;const end=tg.e*8;
  for(;;){if(t>end)throw Error('records '+u16(b,tg.p));
   if(get(b,t++,1)){const line=get(b,t++,1),n=get(b,t,4)+2;t+=4;if(!line)t+=4*n;else if(get(b,t++,1))t+=2*n;else t+=1+n;continue}
   const f=get(b,t,5);t+=5;if(!f)break;
   if(f&1)t+=5+2*get(b,t,5);if(f&2)t+=nf;if(f&4)t+=nf;if(f&8)t+=nl;
   if(f&16){p=Math.ceil(t/8);fills();lines();nf=b[p]>>4;nl=b[p]&15;t=(p+1)*8}}
 }
 const put=(b,t,n,v)=>{for(let i=n-1;i>=0;i--,t++){const m=128>>(t&7);if(v>>i&1)b[t>>3]|=m;else b[t>>3]&=~m}};
 /* The picture work, kept free of outside names so that it can also run in workers. work() takes [{c: tag code, f: format, w, h, x: tag body, a: where its alpha starts}]
    and gives the compressed enlargements, null for any it cannot read. */
 const core=max=>{
 /* Pixels are red, green, blue, alpha with the colours already multiplied by alpha, which is how Flash stores them. */
 const pump=async(x,S)=>new Uint8Array(await new Response(new Blob([x]).stream().pipeThrough(new S('deflate'))).arrayBuffer());
 const clamp=d=>{for(let i=0;i<d.length;i+=4){const a=d[i+3];for(let k=i;k<i+3;k++)if(d[k]>a)d[k]=a}return d};
 async function lossless({c,f,w,h,x}){
  const r=await pump(x.subarray(f===3?8:7),DecompressionStream),d=new Uint8Array(w*h*4),al=c===36;
  if(f===5)for(let i=0;i<d.length;i+=4){d[i]=r[i+1];d[i+1]=r[i+2];d[i+2]=r[i+3];d[i+3]=al?r[i]:255}
  else if(f===3){const z=al?4:3,n=x[7]+1,row=w+3&~3;for(let y=0,i=0;y<h;y++)for(let X=0;X<w;X++,i+=4){const q=r[n*z+y*row+X];if(q<n){d.set(r.subarray(q*z,q*z+z),i);if(!al)d[i+3]=255}}}
  else throw Error('format');
  return clamp(d)}
 async function read(l){
  const out=[],J=[];await Promise.all(l.map(async(o,n)=>{try{const{c,w,h,x,a}=o;
   if(c===36||c===20)out[n]=await lossless(o);
   else{let j=c===35?6:2;const al=c===35&&await pump(x.subarray(a),DecompressionStream);if(al&&al.length<w*h)return;
    if(x[j]===255&&x[j+1]===217)j+=4;if(x[j]!==255||x[j+1]!==216)return;
    const im=await createImageBitmap(new Blob([x.subarray(j,a)],{type:'image/jpeg'}));if(im.width===w&&im.height===h)J.push({n,im,al,w,h})}}catch(e){}}));
  if(!J.length)return out;
  const W=max,H=J.reduce((n,o)=>n+o.h,0),cv=typeof OffscreenCanvas==='undefined'?Object.assign(document.createElement('canvas'),{width:W,height:H}):new OffscreenCanvas(W,H),g=cv.getContext('2d',{willReadFrequently:true});
  let y=0;for(const{im,h}of J){g.drawImage(im,0,y);im.close();y+=h}
  const s=g.getImageData(0,0,W,H).data;y=0;
  for(const{n,al,w,h}of J){const d=out[n]=new Uint8Array(w*h*4);for(let r=0;r<h;r++)d.set(s.subarray((y+r)*W*4,((y+r)*W+w)*4),r*w*4);y+=h;if(al)for(let i=0;i<w*h;i++)d[i*4+3]=al[i];clamp(d)}
  cv.width=cv.height=0;return out}
 /* One doubling, 8-bit premultiplied RGBA, m pixels in from the border. New pixels are interpolated along the edge that runs through them, not across it, and stay within their neighbours' range. */
 const lum=(d,k)=>d[k]*77+d[k+1]*154+d[k+2]*64+d[k+3]*154>>8,A=Math.abs;
 /* Write the pixel at byte z of o: q parts in 256 from the pair a,b, the rest from e,f. s and t lead from a and e out to the next pixels on each line. */
 function mix(o,z,d,a,b,e,f,s,t,q){
  const Q=256-q;
  for(let c=0;c<4;c++){const va=d[a+c],vb=d[b+c],ve=d[e+c],vf=d[f+c],v=q*(9*(va+vb)-d[a-s+c]-d[b+s+c])+Q*(9*(ve+vf)-d[e-t+c]-d[f+t+c])+2048>>12;
   let lo=va,hi=vb;if(va>vb){lo=vb;hi=va}if(ve<lo)lo=ve;else if(ve>hi)hi=ve;if(vf<lo)lo=vf;else if(vf>hi)hi=vf;o[z+c]=v<lo?lo:v>hi?hi:v}
 }
 function twice(s,w,h,m){
  const W=2*w,H=2*h,o=new Uint8Array(W*H*4),S=new Uint32Array(s.buffer),O=new Uint32Array(o.buffer),l=new Int32Array(w*h),L=new Int32Array(W*H),q=m>>1,R=w*4,V=W*4,W2=2*W;
  for(let y=0,i=0;y<h;y++)for(let x=0,k=2*y*W;x<w;x++,i++,k+=2){L[k]=l[i]=lum(s,i*4);O[k]=O[k+1]=O[k+W]=O[k+W+1]=S[i]}
  for(let y=q;y<h-q-1;y++)for(let x=q,i=y*w+q,k=(2*y+1)*W+2*q+1;x<w-q-1;x++,i++,k+=2){const v=S[i];
   if(v===S[i+1]&&v===S[i+w]&&v===S[i+w+1]){L[k]=l[i];continue}
   let a=0,b=0;for(let j=i-w-1,e=i+2*w;j<e;j+=w){const p=l[j],q=l[j+1],r=l[j+2],t=l[j+3],P=l[j+w],Q=l[j+w+1],X=l[j+w+2],T=l[j+w+3];a+=A(p-Q)+A(q-X)+A(r-T);b+=A(q-P)+A(r-Q)+A(t-X)}
   a*=a/1600;a*=a;b*=b/1600;b*=b;const I=i*4;
   mix(o,k*4,s,I,I+R+4,I+4,I+R,R+4,R-4,256*(1+b)/(2+a+b)|0);L[k]=lum(o,k*4)}
  for(let y=m;y<H-m;y++)for(let x=m+(m+y+1&1),k=y*W+x;x<W-m;x+=2,k+=2){const u=k-W,d=k+W,v=O[u];
   if(v===O[d]&&v===O[k+1]&&v===O[k-1]){O[k]=v;L[k]=L[u];continue}
   const f=L[k-1],r=L[k+1],n=L[u],z=L[d],nw=L[u-2],ne=L[u+2],sw=L[d-2],se=L[d+2],a1=L[k-W2-1],a2=L[k-W2+1],z1=L[k+W2-1],z2=L[k+W2+1];
   let a=A(f-r)+A(nw-n)+A(n-ne)+A(sw-z)+A(z-se)+A(a1-a2)+A(z1-z2),b=A(n-z)+A(a1-f)+A(f-z1)+A(a2-r)+A(r-z2)+A(nw-sw)+A(ne-se);
   a*=a/900;a*=a;b*=b/900;b*=b;const I=k*4;
   mix(o,I,o,I-4,I+4,I-V,I+V,8,2*V,256*(1+b)/(2+a+b)|0);L[k]=lum(o,I)}
  return o}
 /* Sharpen, but never past the darkest and lightest values two pixels away, so edges tighten without halos. */
 function crisp(s,W,x0,y0,w,h){
  const o=new Uint8Array(w*h*4),S=new Uint32Array(s.buffer),O=new Uint32Array(o.buffer),R=W*8;
  for(let y=0,k=0;y<h;y++)for(let x=0,i=(y+y0)*W+x0;x<w;x++,k++,i++){const v=S[i];
   if(v===S[i-2]&&v===S[i+2]&&v===S[i-2*W]&&v===S[i+2*W]){O[k]=v;continue}
   for(let z=k*4,p=i*4,e=z+4;z<e;z++,p++){const C=s[p],a=s[p-R],b=s[p+R],c=s[p-8],d=s[p+8];let lo=a,hi=b;if(a>b){lo=b;hi=a}if(c<lo)lo=c;else if(c>hi)hi=c;if(d<lo)lo=d;else if(d>hi)hi=d;if(C<lo)lo=C;else if(C>hi)hi=C;
    const T=C+(((C<<2)-a-b-c-d)*10>>4);o[z]=T<lo?lo:T>hi?hi:T}
   const a=o[k*4+3];for(let z=k*4,e=z+3;z<e;z++)if(o[z]>a)o[z]=a}
  return o}
 function big(px,w,h){
  const P=4,w1=w+2*P,h1=h+2*P,s=new Uint8Array(w1*h1*4),A=new Uint32Array(px.buffer),B=new Uint32Array(s.buffer);
  for(let y=0;y<h1;y++)for(let x=0;x<w1;x++)B[y*w1+x]=A[Math.min(h-1,Math.max(0,y-P))*w+Math.min(w-1,Math.max(0,x-P))];
  const t=twice(twice(s,w1,h1,3),w1*2,h1*2,9),W=w1*4,H=h1*4,T=new Uint32Array(t.buffer),R=W*4;
  /* The doublings keep old pixels on the grid's corners; take the middle of each four so nothing moves. */
  for(let y=H-13;y>=13;y--)for(let x=W-13,k=y*W+x;x>=13;x--,k--){const i=k-2*W-2,v=T[i];if(v===T[i+1]&&v===T[i+W]&&v===T[i+W+1]){T[k]=v;continue}for(let q=i*4,z=k*4,e=z+4;z<e;q++,z++)t[z]=t[q]+t[q+4]+t[q+R]+t[q+R+4]+2>>2}
  return crisp(t,W,16,16,w*4,h*4)}
 /* Turn a picture's colours to deep sapphire: greys, blacks and highlights stay, and anything coloured becomes blue of the same strength. */
 const sapphire=d=>{for(let i=0;i<d.length;i+=4){const lo=Math.min(d[i],d[i+1],d[i+2]),c=Math.max(d[i],d[i+1],d[i+2])-lo;d[i]=lo+c*.06;d[i+1]=lo+c*.3;d[i+2]=lo+c*.95}return d};
 /* The finished picture in the file's own order, alpha first, compressed. */
 const pack=(px,w,h)=>{const d=big(px,w,h);for(let i=0;i<d.length;i+=4){const a=d[i+3];d[i+3]=d[i+2];d[i+2]=d[i+1];d[i+1]=d[i];d[i]=a}return pump(d,CompressionStream)};
 return async l=>{const px=await read(l),out=[];for(let i=0;i<l.length;i++)out.push(px[i]?await pack(l[i].blue?sapphire(px[i]):px[i],l[i].w,l[i].h):null);return out}};
 /* Two or three workers keep the page smooth and shorten the wait. One that runs out of work repeats what another has not finished, so a stuck one costs nothing.
    Anything still missing after four seconds is done here, a little at a time, for three seconds at most; what is left keeps its original picture. */
 async function draw(l){
  const jobs=[],ws=[],bare=({c,f,w,h,x,a,blue})=>({c,f,w,h,x:x.slice(),a,blue});for(let i=0;i<l.length;i+=12)jobs.push({l:l.slice(i,i+12),n:0});
  const url=URL.createObjectURL(new Blob([`const work=(${core})(${MAX});let last=Promise.resolve();onmessage=({data:[n,l]})=>{last=last.then(async()=>{try{const r=await work(l);postMessage([n,r],r.filter(x=>x).map(x=>x.buffer))}catch(x){postMessage(null)}})}`],{type:'text/javascript'}));
  let timer;try{await new Promise(done=>{
   timer=setTimeout(done,60000);let up=Math.min(3,Math.max(2,(navigator.hardwareConcurrency||2)-1));const fail=w=>{if(!w.off){w.off=true;if(!--up)done()}};
   /* Each worker has two jobs in hand, so it need not wait while the page is busy starting the game. */
   const feed=w=>{const j=jobs.filter(j=>!j.ok&&!w.q.includes(j)).sort((p,q)=>p.n-q.n)[0];if(j){j.n++;w.q.push(j);w.postMessage([jobs.indexOf(j),j.l.map(bare)])}else if(jobs.every(j=>j.ok))done()};
   for(let i=up;i--;)try{const w=new Worker(url);ws.push(w);w.q=[];w.onerror=()=>fail(w);w.onmessage=e=>{if(!e.data)return fail(w);const[n,r]=e.data,j=jobs[n];w.q=w.q.filter(x=>x!==j);if(!j.ok){j.ok=true;j.l.forEach((o,i)=>o.out=r[i])}feed(w)};feed(w);feed(w)}catch(e){fail({})}
  })}finally{clearTimeout(timer);for(const w of ws)w.terminate();URL.revokeObjectURL(url)}
  const rest=jobs.filter(j=>!j.ok).flatMap(j=>j.l);if(!rest.length)return;const work=core(MAX),stop=performance.now()+1e9;
  for(let i=0;i<rest.length&&performance.now()<stop;i+=2){const j=rest.slice(i,i+2);(await work(j)).forEach((r,k)=>j[k].out=r);await new Promise(r=>setTimeout(r))}
 }
 /* The pictures that only the upgraded miner uses: whatever its second level, from frame 6 on, is drawn with. */
 function upgradedMiner(b){
  const kids=new Map(),fills=new Map();let miner=0;
  for(const t of tags(b)){const{c,p,e}=t,id=u16(b,p);
   if(c===56&&String.fromCharCode(...b.subarray(p+4,p+18))==='buildingMiner\0')miner=u16(b,p+2);
   else if([2,22,32,83].includes(c)){const l=[];uses(b,t,i=>l.push(i));fills.set(id,l)}
   else if(c===39){let fr=1;const l=[];for(const s of tags(b,p+4,e)){if(s.c===1)fr++;else if(s.c===26&&b[s.p]&2)l.push([fr,u16(b,s.p+3)])}kids.set(id,l)}}
  const blue=new Set(),plain=new Set(),add=(id,set)=>{for(const i of fills.get(id)||[])set.add(i);for(const[,k]of kids.get(id)||[])add(k,set)};
  for(const[fr,id]of kids.get(miner)||[])add(id,fr>=6?blue:plain);for(const i of plain)blue.delete(i);return blue}
 function list(b){
  const all=new Map(),no=new Set(),use=new Map();
  const placed=t=>{const{c,p}=t;if(c===4)no.add(u16(b,p));else if(c===26&&b[p]&2)no.add(u16(b,p+3));else if(c===70&&b[p]&2&&!(b[p+1]&8))no.add(u16(b,p+4))};
  for(const t of tags(b)){const{c,p,e}=t;
   if([2,22,32,83,46,84].includes(c))uses(b,t,(id,m)=>{if(m)use.set(id,[...use.get(id)||[],...m]);else no.add(id)});
   else if(c===20||c===36)all.set(u16(b,p),{...t,f:b[p+2],w:u16(b,p+3),h:u16(b,p+5)});
   else if(c===21||c===35){for(let i=p+(c===35?6:2);i<e-8;i++)if(b[i]===255&&b[i+1]>=192&&b[i+1]<=194){all.set(u16(b,p),{...t,h:b[i+5]<<8|b[i+6],w:b[i+7]<<8|b[i+8]});break}}
   else if(c===39)for(const s of tags(b,p+4,e))placed(s);
   /* A bitmap with a linkage name can be attached by a script at its own size, so leave it alone. */
   else if(c===56||c===76){let q=p+2;for(let n=u16(b,p);n--;){no.add(u16(b,q));q+=2;while(b[q++]);}}
   else placed(t)}
  return{l:[...all].filter(([id,o])=>use.has(id)&&!no.has(id)&&o.w<=MAX&&o.h<=MAX&&o.w>1&&o.h>1).map(([id,o])=>({...o,id,x:b.subarray(o.p,o.e),a:o.c===35?6+u32(b,o.p+2):o.e-o.p})),use}}
 async function run(b){try{
  if(b[0]!==70||typeof CompressionStream==='undefined'||typeof DecompressionStream==='undefined'||typeof createImageBitmap==='undefined')return b;
  const{l,use}=list(b);try{const blue=upgradedMiner(b);for(const o of l)o.blue=blue.has(o.id)}catch(e){}await draw(l);const done=l.filter(o=>o.out);if(!done.length)return b;
  const src=b.slice(),parts=[];let at=0,n=0;const add=x=>{parts.push(x);n+=x.length};
  for(const o of done.sort((x,y)=>x.s-y.s)){
   for(const[t,k]of use.get(o.id))put(src,t,k,Math.round(sget(src,t,k)/4));
   const z=o.out.length+7,W=o.w*4,H=o.h*4;add(src.subarray(at,o.s));add(Uint8Array.of(63,9,z&255,z>>8&255,z>>16&255,z>>>24,o.id&255,o.id>>8,5,W&255,W>>8,H&255,H>>8));add(o.out);at=o.e}
  add(src.subarray(at));const out=new Uint8Array(n);let q=0;for(const x of parts){out.set(x,q);q+=x.length}
  new DataView(out.buffer).setUint32(4,n,true);return out;
 }catch(e){console.warn('Upscale: using the original pictures. '+(e.message||e));return b}}
 return{run};
})();
