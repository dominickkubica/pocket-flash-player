'use strict';
/* ---- storage ---- */
let dbp;
const db=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('pocket-flash',1);r.onupgradeneeded=()=>{r.result.createObjectStore('files');r.result.createObjectStore('saves')};r.onsuccess=()=>{r.result.onclose=()=>{dbp=null};ok(r.result)};r.onerror=()=>{dbp=null;no(r.error)}}));
const tx=async(s,mode,f)=>{let d=await db();
 /* iOS can drop the connection while the app is in the background: open it again. */
 try{d.transaction(s)}catch(e){dbp=null;d=await db()}
 return new Promise((ok,no)=>{const t=d.transaction(s,mode),q=f(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)})};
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
