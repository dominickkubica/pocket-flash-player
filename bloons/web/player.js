// Only inside Pocket Flash Player: "More Games" on the title leads back to its list. Written by tools/into-player.sh.
'use strict';
{
  const act = Menu.prototype.act;
  Menu.prototype.act = function (n) { if (n !== 'spinintro.moregames') return act.call(this, n); this.leaving(); location.replace('../'); };
  // After a swipe back and forward the phone may show this page as it was. It starts anew and writes nothing, so old progress never goes over newer.
  addEventListener('pageshow', e => { if (!e.persisted) return; if (app?.menu) app.menu.save.put = () => true; location.reload(); });
}
