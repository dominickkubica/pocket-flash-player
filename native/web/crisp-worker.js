// Makes one structure picture sharp for crisp.js: takes [place, id, picture, points across], gives [place, PNG bytes] or [place, null].
'use strict';
importScripts('icons.js', 'crisp.js');
onmessage = async ({ data: [place, id, image, points] }) => {
  try { const c = Crisp.sharpen(id, image, points); image.close(); postMessage([place, await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()]); } catch (e) { postMessage([place, null]); }
};
