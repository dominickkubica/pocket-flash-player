// Only inside Pocket Flash Player: the original's "More Games" button stands in the village and leads back to the player's list. Written by tools/into-player.js.
'use strict';
Menus.prototype.more = () => location.replace('../');
// After a swipe back and forward the phone may show this page as it was. It starts anew and writes nothing, so old progress never goes over newer.
addEventListener('pageshow', e => { if (!e.persisted) return; if (app?.profile) app.profile.put = () => true; location.reload(); });
