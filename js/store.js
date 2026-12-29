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
 if(e<0)throw Error('it is not a complete zip file');
 let n=v.getUint16(e+10,true),p=v.getUint32(e+16,true);
 while(n--){
  if(v.getUint32(p,true)!==0x02014b50)throw Error('the file looks damaged');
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
/* Each game of PAGES keeps its file in a database of its own, laid out by its page: the zip as it is, under the key `game`. Looking never makes the database. */
const pageDb=(g,make)=>new Promise((ok,no)=>{const r=indexedDB.open(g.db,1);r.onupgradeneeded=()=>make?r.result.createObjectStore('files'):r.transaction.abort();r.onerror=e=>{e.preventDefault();make?no(r.error):ok(null)};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)}});
const pageTx=(d,mode,f)=>new Promise((ok,no)=>{const t=d.transaction('files',mode),q=f(t.objectStore('files'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)}).finally(()=>d.close());
/* Trouble with it must not hide the other games. */
const hasPage=async g=>{try{const d=await pageDb(g,false);return!!d&&await pageTx(d,'readonly',s=>s.count('game'))>0}catch(e){dbg(g.id,e?.name,e?.message);return false}};
const putPage=async(g,b)=>pageTx(await pageDb(g,true),'readwrite',s=>s.put(b,'game'));
/* Read each zip completely before storing anything, and store its files in one go, so a bad zip or a full phone changes nothing. */
async function addZips(files){
 const added=new Set(),bad=[];
 for(const f of files){
  say('Reading '+f.name+'…');
  try{
   const got=[],zip=await f.arrayBuffer().catch(()=>{throw Error('it could not be read')});const pages=[];
   for(const[name,data]of await unzip(zip)){const g=PAGES.find(g=>name.split('/').pop()===g.swf);if(g){const b=await inflateSwf(data);if(b[0]!==0x46||b[1]!==0x57||b[2]!==0x53)throw Error('the file looks damaged');pages.push(g)}
    const i=name.indexOf(CDN+'/');if(i>=0)got.push([name.slice(i+CDN.length+1),await inflateSwf(data)])}
   const ids=Object.keys(GAMES).filter(id=>got.some(([k])=>k===GAMES[id].root||k.endsWith(`/${GAMES[id].file}.v${GAMES[id].ver}.swf`)));
   if(!ids.length&&!pages.length)throw Error('it is not one of the four games');
   for(const id of ids)if(!got.some(([k])=>k===GAMES[id].root)||!got.some(([k])=>k.endsWith(`/${GAMES[id].file}.v${GAMES[id].ver}.swf`)))throw Error('part of the game is missing from it');
   try{if(ids.length)await tx('files','readwrite',s=>{for(const[k,v]of got)s.put(v,k)});for(const g of pages)await putPage(g,zip)}catch(e){throw Error(e?.name==='QuotaExceededError'?'there is not enough free space':'it could not be stored')}
   ids.forEach(id=>added.add(GAMES[id].name));for(const g of pages)added.add(g.name);
  }catch(e){dbg('zip',f.name,e.message);bad.push(`${f.name} was not added: ${/fetch|decompress|corrupt|network|offset|invalid/i.test(e.message)?'the file looks damaged':e.message}.`)}
 }
 if(bad.length)throw Error((added.size?'Added '+[...added].join(' and ')+'. ':'')+bad.join(' '));
 try{await navigator.storage?.persist?.()}catch(e){}
}
