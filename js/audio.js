'use strict';
/* iOS only starts or restarts sound from a tap, so retry on every tap. */
const audio=[],AC=window.AudioContext;
if(AC)window.AudioContext=class extends AC{constructor(...a){super(...a);for(let i=audio.length;i--;)if(audio[i].state==='closed')audio.splice(i,1);audio.push(this)}};
const wakeSound=()=>{for(const c of audio)if(c.state!=='running'&&c.state!=='closed')c.resume().catch(()=>{})};
for(const n of['touchend','click'])addEventListener(n,()=>{if($('sheet').hidden)wakeSound()},true);
