'use strict';
/* A small Ruffle front end. It ships no game content: it reads the player's own
   Flashpoint zips, keeps them in IndexedDB, and answers the requests that the
   games used to send to servers which no longer exist. */
const $=id=>document.getElementById(id);
const CDN='storage.cloud.casualcollective.com',API='widget.casualcollective.com';
const GAMES={
 tsg:{name:'The Space Game',gid:'10',root:'games/thespacegame.swf',ver:'83',code:'TheSpaceGame',file:'thespacegame',stage:725,rows:500,tall:700,native:true},
 missions:{name:'The Space Game: Missions',gid:'16',root:'games/tsgmissions.swf',ver:'16',code:'TSGMissions',file:'tsgmissions',stage:525,rows:500}
};
/* These run only in pages of their own, never in Ruffle, so they are not among GAMES. `db`: the page's own database, `swf`: the file its zip is known by. */
const BLOONS={id:'bloons',name:'Bloons TD 4',page:'bloons/',db:'bloons-native',swf:'bloonstd4.swf'};
const BLOONS5={id:'bloons5',name:'Bloons TD 5',page:'bloons5/',db:'bloons5-native',swf:'btd5-dat.swf'};
const PAGES=[BLOONS,BLOONS5];
