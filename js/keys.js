'use strict';
/* ---- on-screen keys ---- */
const canvas=()=>player?.shadowRoot?.querySelector('canvas');
const key=(type,k,code)=>window.dispatchEvent(new KeyboardEvent(type,{key:k,code,bubbles:true,cancelable:true,shiftKey:multi}));
const tapKey=(k,code)=>{key('keydown',k,code);setTimeout(()=>key('keyup',k,code),70)};
let multi=false,aim=null;
const digit=(n,label)=>({label,build:true,run(){tapKey(String(n),'Digit'+n);setAim(this.el)}});
const act=(label,k,code,run)=>({label,run(){run?.();tapKey(k,code)}});
const LEFT=[digit(1,'Relay'),digit(2,'Miner'),digit(3,'Solar'),digit(4,'Store'),digit(5,'Repair'),digit(6,'Laser'),digit(7,'Missile'),{label:'Multi',run(){setMulti(!multi)}}];
const RIGHT=[act('Upgrade','u','KeyU'),act('Sell','r','KeyR'),act('THEL','t','KeyT'),act('Cancel','Escape','Escape',()=>{setMulti(false);setAim(null)}),
 {label:'Zoom +',hold:['q','KeyQ']},{label:'Zoom \u2212',hold:['e','KeyE']},{label:'Magnify',run(){mag=mag===1?1.6:1;const v=$('view');px=-(mag-1)*v.clientWidth/2;py=-(mag-1)*v.clientHeight/2;this.el.setAttribute('aria-pressed',mag>1);layout()}},{label:'Menu',run(){openMenu()}}];
/* Freeze the game while its menu is open. */
let freeze=0;
function openMenu(){dbg('menu');const wait=aim?120:0;letGo();saveNow();$('sheet').hidden=false;clearTimeout(freeze);freeze=setTimeout(()=>{try{player?.ruffle().suspend()}catch(e){}},wait)}
function closeMenu(){clearTimeout(freeze);$('sheet').hidden=true;wakeSound();try{player?.ruffle().resume()}catch(e){}
 /* The key that ends building may not have reached a game that was already frozen. */
 if(wide)setTimeout(()=>{if(player&&building&&!aim){fire('pointerdown',-99,-99,true);fire('pointerup',-99,-99,false);tapKey('Escape','Escape')}},150)}
/* Ruffle starts the game again by itself when the page comes back, so hold it while the menu is open. */
const holdPause=()=>{if(player&&!$('sheet').hidden)try{player.ruffle().suspend()}catch(e){}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)for(const t of[0,100,400])setTimeout(holdPause,t)});
addEventListener('pageshow',()=>setTimeout(holdPause,100));
function setMulti(v){if(v===multi)return;multi=v;key(v?'keydown':'keyup','Shift','ShiftLeft');for(const b of[LEFT[7].el,$('tMulti')])b.setAttribute('aria-pressed',v);if(!v)cancelBuild()}
function setAim(el){aim=el;for(const d of LEFT)if(d.build)d.el.setAttribute('aria-pressed',d.el===el);$('tools').hidden=!el||shape==='original'}
/* In the phone layout the game reports when building starts and stops, so a refused spot keeps the structure in hand. */
function buildState(on){dbg('build',on);building=on;if(wide&&on!==!!aim){if(!on)setMulti(false);setAim(on?{}:null)}}
/* A structure that cannot be bought starts nothing. */
const settle=()=>{if(wide)setTimeout(()=>{if(aim&&!building)setAim(null)},300)};
/* The game stays in build mode until it is told otherwise, so say so whenever a build is dropped. */
function cancelBuild(){if(!aim)return;setAim(null);tapKey('Escape','Escape')}
function letGo(){fingers.clear();pinch=null;if(!player)return;setMulti(false);cancelBuild();for(const d of RIGHT)if(d.hold&&d.on){d.on=false;key('keyup',...d.hold)}drop()}
for(const[box,list]of[[$('left'),LEFT],[$('right'),RIGHT]])for(const d of list){
 const b=d.el=document.createElement('button');b.textContent=d.label;b.type='button';box.append(b);
 const end=()=>{b.classList.remove('down');if(d.hold&&d.on){d.on=false;key('keyup',...d.hold)}};
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.classList.add('down');if(d.hold){d.on=true;key('keydown',...d.hold)}else d.run()});
 for(const n of['pointerup','pointercancel','pointerleave'])b.addEventListener(n,end);
}

for(const[id,f]of[['tCancel',()=>{setMulti(false);cancelBuild()}],['tMulti',()=>setMulti(!multi)]])$(id).addEventListener('pointerdown',e=>{e.preventDefault();f()});
$('mLog').onclick=async()=>{const b=$('mLog');if(await copyLog())b.textContent='Copied';setTimeout(()=>b.textContent='Copy Debug Log',1500)};$('report').onclick=async()=>{if(await copyLog())say('Debug log copied. Paste it in your chat.')};
$('dot').onclick=openMenu;$('mBack').onclick=closeMenu;$('mExit').onclick=quit;
$('mTall').onclick=()=>{tall=!tall;$('mTall').textContent=tall?'Hide Lower Panel':'Show Lower Panel';closeMenu();layout()};
