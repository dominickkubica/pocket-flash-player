'use strict';
/* ---- stand-in for the retired servers ---- */
let current=null;const log=window.__log=[];
const reply=(url,body,type='text/plain',status=200)=>{const r=new Response(body,{status,headers:{'Content-Type':type}});Object.defineProperty(r,'url',{value:url});return r};
async function answer(req){
 const url=new URL(req.url),path=url.pathname.replace(/^\/+/,''),p=new URLSearchParams(url.search);let body='';
 if(req.method==='POST'){body=await req.text();for(const[k,v]of new URLSearchParams(body))p.append(k,v)}
 log.push(req.method+' '+url.host+url.pathname+url.search+(body?' :: '+body.slice(0,400):''));
 if(url.host===CDN){
  if(path.endsWith('.swf')){let d=await getFile(path);if(d){const g=GAMES[current];if(path===g.root)d=wide?PhoneLayout.stage(d,wide.W,g.stage):setStageHeight(d,g.stage);else if(wide&&path.endsWith(`/${g.file}.v${g.ver}.swf`))d=await Upscale.run(PhoneLayout.game(d,wide));else if(path.includes('/stingers/'))d=PhoneLayout.intro(await inflateSwf(d));return reply(req.url,d,'application/x-shockwave-flash')}log.push('  missing '+path)}
  return reply(req.url,'','text/plain',404);
 }
 const g=GAMES[current];
 if(/^load(\.php)?$/.test(path))return reply(req.url,`zone=pub&w1=http://${CDN}/zones/pub/${g.gid}/widget.swf?s=1&w2=http://${API}`,'application/x-www-form-urlencoded');
 if(/session\/setup/.test(path))return reply(req.url,JSON.stringify({result:1,pid:'-1',pname:'',gname:g.code,gtype:'sp',dmode:'',mplayers:'1',friends:'',pd:await getSave(current)||'',awards:'',stats:'',ls:'',host:CDN,seed:Math.floor(Math.random()*999999),port:9339,server:'',lobby:'lobby',zone:'pub',ext:'',menu:'',wv:1,r:0,pms:'0',lr:'cc',swfs:{base:`http://${CDN}/zones/pub`,stinger:'/stingers/ccblocks.swf',dev:'',ad:'',adid:'',splash:`/${g.gid}/${g.file}bg`,game:`/${g.gid}/${g.file}`,stingerv:0,devv:0,splashv:1,gamev:g.ver},as:'',netcode:'1',urr:0,ss:`http://${API}`}),'application/json');
 return reply(req.url,'{"result":1}','application/json');
}
const realFetch=window.fetch.bind(window);
window.fetch=(input,init)=>{const u=new URL(input instanceof Request?input.url:String(input),location.href);return/(^|\.)casualcollective\.com$/.test(u.hostname)?answer(input instanceof Request?input:new Request(u,init)):realFetch(input,init)};
