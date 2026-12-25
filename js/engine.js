/* Which copy of Ruffle this device can run. ruffle/ needs WebAssembly SIMD (iOS 16.4 or later); ruffle-old/ is the unmodified engine for older devices. Also loaded by sw.js. */
const ENGINE=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))?'ruffle/':'ruffle-old/';
