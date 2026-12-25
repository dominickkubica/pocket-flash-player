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
function openMenu(){letGo();saveNow();$('sheet').hidden=false;try{player?.ruffle().suspend()}catch(e){}}
function closeMenu(){$('sheet').hidden=true;try{player?.ruffle().resume()}catch(e){}}
function setMulti(v){if(v===multi)return;multi=v;key(v?'keydown':'keyup','Shift','ShiftLeft');LEFT[7].el.setAttribute('aria-pressed',v);if(!v)setAim(null)}
function setAim(el){aim=el;for(const d of LEFT)if(d.build)d.el.setAttribute('aria-pressed',d.el===el)}
function letGo(){fingers.clear();pinch=null;if(!player)return;setMulti(false);setAim(null);for(const d of RIGHT)if(d.hold&&d.on){d.on=false;key('keyup',...d.hold)}drop()}
for(const[box,list]of[[$('left'),LEFT],[$('right'),RIGHT]])for(const d of list){
 const b=d.el=document.createElement('button');b.textContent=d.label;b.type='button';box.append(b);
 const end=()=>{b.classList.remove('down');if(d.hold&&d.on){d.on=false;key('keyup',...d.hold)}};
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.classList.add('down');if(d.hold){d.on=true;key('keydown',...d.hold)}else d.run()});
 for(const n of['pointerup','pointercancel','pointerleave'])b.addEventListener(n,end);
}

$('dot').onclick=openMenu;$('mBack').onclick=closeMenu;$('mExit').onclick=quit;
$('mTall').onclick=()=>{tall=!tall;$('mTall').textContent=tall?'Hide Lower Panel':'Show Lower Panel';closeMenu();layout()};
