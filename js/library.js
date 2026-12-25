'use strict';
/* ---- library ---- */
/* True while an import runs, so an app update does not reload the page under it. */
let busy=false;
const say=t=>{$('status').textContent=t};
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
/* The last game played leads as a large card; the others follow as rows. */
async function home(){
 try{await showGames()}catch(e){dbg('HOME',e?.name,e?.message);say('This iPhone is not letting the player open its storage. Close it fully and open it again. Private tabs do not work.')}
}
async function showGames(){
 const list=[];let last='';try{last=localStorage.getItem('pfp-last')||''}catch(e){}
 for(const id in GAMES){const g=GAMES[id];list.push({id,g,ready:!!(await getFile(g.root))&&!!(await getFile(`zones/pub/${g.gid}/${g.file}.v${g.ver}.swf`))})}
 const lead=list.find(x=>x.ready&&x.id===last)||list.find(x=>x.ready),out=[];
 const play=(x,cls)=>{const b=make('button',cls,'Play');b.dataset.game=x.id;b.setAttribute('aria-label','Play '+x.g.name);b.onclick=()=>launch(x.id);return b};
 if(lead){const c=make('div','hero');c.append(make('p','eyebrow',lead.id===last?'LAST PLAYED':'READY TO PLAY'),make('h2','',lead.g.name),play(lead,'btn go'));out.push(c)}
 const rest=list.filter(x=>x!==lead);
 if(rest.length){const c=make('div','card');for(const x of rest){const r=make('div','row'),t=make('span','txt');t.append(make('b','',x.g.name),make('small','',x.ready?'Ready to play':'Add its zip to play'));r.append(t);if(x.ready)r.append(play(x,'pill'));c.append(r)}out.push(c)}
 $('games').replaceChildren(...out);
}
$('file').onchange=async e=>{const f=[...e.target.files];e.target.value='';if(!f.length)return;busy=true;try{await addZips(f);say('Added and ready to play.')}catch(err){say(err.message||'That file could not be read.')}busy=false;home()};
