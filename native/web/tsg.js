// What only The Space Game has on the screen: its mission list, goals, waves to send, sandbox, reminders, training and closing words.
// Names, stories and notes come from the player's own file, by their number there.
'use strict';
const FirstScreen = (() => {
  /** Texts of Missions, as interface.js asks for them, and the same ones in this game. */
  const WORDS = {
    1219: 1107, 1226: 1114, 1222: 1110, 1231: 1119, 1229: 1117, 1237: 1125, 1234: 1122, 1241: 1129, 1243: 1131, 1242: 1130, 1245: 1133, 1244: 1132, 1246: 1134, 1247: 1135,
    1251: 1139, 1249: 1137, 1253: 1141, 1259: 1147, 1256: 1144, 1257: 1145, 1258: 1146, 1261: 1149, 1262: 1150, 1254: 1142, 1255: 1143,
    975: 848, 974: 847, 976: 849, 978: 851, 1353: 1284, 1349: 1280, 1357: 1288, 1344: 1275, 1379: 1301, 1362: 1293, 1384: 1306, 1215: 1103, 968: 841, 1371: 1213, 1375: 1298, 1367: 1209, 986: 869, 987: 870, 991: 874, 995: 878, 988: 871,
  };
  /** The reminder of each mission: heading and text. */
  const REMINDERS = [, [1032, 1033], [1039, 1040], [1041, 1042], [1044, 1045], [1047, 1048], [1050, 1051], [1053, 1054], [1056, 1057], [1059, 1060]];
  const CLOSE = 1035, SEND = 1242, PICK = 1267, HIDE = 1269, OK = 841; // read with `ui.own`: `ui.words` speaks in the numbers of Missions
  const FLEETS = ['', 'Fighters', 'Missile', 'Exploding', 'Ringers', 'Swarmers', 'Mothers'], SPREADS = [10, 45, 90, 180, 360], COOL = 160;
  const button = (act, text, v = '', more = '') => `<button type="button" data-act="first" data-first="${act}" data-v="${v}" ${more}>${text}</button>`;

  // ---- training: the original's two lessons, step by step ----
  const built = (ui, kind) => ui.rules.stations().filter(n => n.kind === kind);
  const ship = (ui, n, hp, damage) => { for (let i = 0; i < n; i++) ui.mission.sim.spawn(1, 190, 10, hp, 1000, damage); };
  /** The pirates have come, and are all gone. */
  const beaten = (ui, s) => { const n = ui.mission.sim.ship_count(); if (n) s.seen = true; return s.seen && !n; };
  /** `text`: number of its words; `can`: stations allowed from then on; `begin`: once; `done`: goes on by itself; without it there is a button. */
  const LESSONS = {
    1: [1002, [
      { text: 1001 }, { text: 1005 }, { text: 1009 },
      { text: 1012, can: { miner: true }, done: ui => !!ui.carrying },
      { text: 1014, done: ui => built(ui, 'miner').length > 0, after: { miner: false } },
      { text: 1015 },
      { text: 1017, can: { relay: true }, done: ui => !!ui.carrying },
      { text: 1019, done: ui => built(ui, 'miner').some(n => n.built > 0), after: { relay: false } },
      { text: 1020, done: ui => ui.about?.kind === 'asteroid' },
      { text: 1021 },
      { text: 1022, can: { miner: true, relay: true }, done: ui => { return built(ui, 'miner').filter(n => n.built > 0).length > 2; } },
      { text: 1023, done: ui => ui.about?.kind === 'solar' },
      { text: 1025, done: ui => built(ui, 'solar').some(n => n.level === 2) },
      { text: 1026 },
      { text: 1027, begin: ui => { ui.camera.fixed = false; }, done: ui => { const c = ui.mission.camera; return Math.abs(c.x) > 250 || Math.abs(c.y) > 100; } },
      { text: 1028, begin: ui => { ui.camera.sized = false; }, done: ui => ui.mission.camera.zoom < 70 },
      { text: 1029 },
    ]],
    2: [986, [
      { text: 985 },
      { text: 988, can: { laser: true }, begin: ui => ui.stopCarry(), done: ui => !!ui.carrying },
      { text: 990, done: ui => built(ui, 'laser').length > 0, after: { laser: false } },
      { text: 991 },
      { text: 992, begin: ui => ship(ui, 2, 2, 100), done: beaten },
      { text: 993, done: ui => ui.about?.kind === 'laser' },
      { text: 994, begin: ui => ui.rules.give(100), done: ui => built(ui, 'laser').some(n => n.sub === 1) },
      { text: 995 },
      { text: 996, can: { repair: true }, begin: ui => { ui.rules.give(300); ui.stopCarry(); }, done: ui => built(ui, 'repair').some(n => n.built > 0), after: { repair: false } },
      { text: 997 },
      { text: 998, begin: ui => ship(ui, 8, 1, 2), done: beaten },
      { text: 999 },
    ]],
  };
  /** The lessons speak of a mouse and of the original's places. */
  const TOUCH = [[/first click on the miner icon at the bottom of your screen/i, 'first tap the miner icon at the right of your screen'], [/by moving your mouse and clicking/i, 'by tapping there'], [/from the bottom of the screen/i, 'at the right of the screen'], [/ You can also use the arrow.*$/, ''], [/ also zoom in and out by using the mouse wheel.*keyboard\./i, ' also zoom in and out by pinching with two fingers.'], [/\bclicking\b/g, 'tapping'], [/\bclick\b/g, 'tap'], [/\bClick\b/g, 'Tap']];
  const KIND = { relay: 0, solar: 1, store: 2, repair: 3, laser: 4, launcher: 5, miner: 6 };

  const screen = {
    LESSONS, ART: { 1217: 1105, 1224: 1112 },
    words(w) { const own = id => WORDS[id] ?? id; return { lines: id => w.lines(own(id)), text: id => w.text(own(id)), inside: w.inside }; },

    /** A level begins. */
    begin(ui, m) {
      const L = ui.level; ui.card = null; ui.lesson = null; ui.can = m?.can && [...m.can]; ui.sent = new Set(); ui.fleet = { ship: 1, size: 1, spread: 45, way: 90, cool: 0, turns: 0 };
      ui.camera.fixed = ui.camera.sized = L < 3; ui.el.extra.className = 'extra';
      if (LESSONS[L]) this.teach(ui, 0); else if (L > 100 && m?.fresh) this.remind(ui); else if (L === 11 || L === 13) this.sends(ui, true); else this.card(ui, '');
    },
    /** The small card at the left, and the button above it, which can stay alone. */
    card(ui, html, above = '') { const e = ui.el.extra; e.innerHTML = above + (html && `<div class="card-text">${html}</div>`); e.classList.toggle('open', !!html); ui.root.classList.toggle('told-left', !!html); ui.root.classList.toggle('told-wide', !!html && ui.level === 13); ui.root.classList.toggle('lesson', !!html && ui.level < 3); ui.show('extra', !!(html || above)); },
    remind(ui) { const [head, text] = REMINDERS[ui.level - 100]; this.card(ui, `<b>${ui.html(head, ui.own)}</b><p>${ui.html(text, ui.own)}</p>${button('shut', ui.own.text(CLOSE))}`); },

    // ---- training ----
    teach(ui, i) {
      const [head, steps] = LESSONS[ui.level], s = steps[i]; ui.lesson = { i, seen: false }; if (s.can) this.allow(ui, s.can);
      this.card(ui, `<b>${ui.html(head, ui.own)}</b><p>${ui.own.lines(s.text).map(l => l.map(r => r.text).join('')).join(' ').replace(/\s+/g, ' ').replace(/^.*$/, t => TOUCH.reduce((t, [a, b]) => t.replace(a, b), t))}</p>${s.done ? '' : button('on', ui.own.text(OK), '', 'class="go"')}`); s.begin?.(ui);
    },
    allow(ui, change) { for (const k in change) ui.can[KIND[k]] = change[k]; ui.offer(ui.can); if (ui.carrying && Object.values(change).includes(false)) ui.stopCarry(); } /* a second one still in hand would take the next taps */,
    on(ui) {
      const steps = LESSONS[ui.level][1], { i } = ui.lesson; if (steps[i].after) this.allow(ui, steps[i].after); if (i + 1 < steps.length) return this.teach(ui, i + 1);
      ui.lesson = null; this.card(ui, ''); ui.mission.sim.finish(); ui.refresh();
    },

    // ---- waves to send ----
    sends(ui, open) {
      const F = ui.fleet, W = id => ui.own.text(id), pick = (key, list) => list.map(([v, t, c = '']) => button(key, t, v, `aria-pressed="${F[key] === v}"${c && ` style="color:${c}"`}`)).join('');
      ui.sending = !!open; if (ui.top.find('top.mcGoal.mcButton')) ui.top.set('top.mcGoal.mcButton', { frame: open ? 2 : 1 });
      if (!open) return this.card(ui, '', button('sends', W(PICK), '1'));
      const hide = button('sends', W(HIDE)), n = 40 + ui.sent.size * 10;
      if (ui.level === 11) return this.card(ui, `<div class="fleets">${FLEETS.map((t, i) => i ? button('wave', ui.sent.has(i) ? '<i>✓</i>' : `<b>${i === 6 ? n / 10 : n}</b> ${t}`, i, ui.sent.has(i) ? 'disabled' : `style="color:${SHIPS[i][1]}"`) : '').join('')}</div>`, hide);
      const sizes = F.ship === 6 ? [2, 5, 10] : [25, 50, 100];
      this.card(ui, `<div class="sand"><div class="fleets" role="group" aria-label="${W(1237)}">${pick('ship', FLEETS.map((t, i) => [i, t, SHIPS[i][1]]).slice(1))}</div><div><b>${W(1234)}</b><div class="row3">${pick('size', sizes.map((v, i) => [i, v]))}</div><b>${W(1233)}</b><div class="row5">${pick('spread', SPREADS.map(v => [v, v + '°']))}</div></div>
        <div><b>${W(1218)} <span data-way></span></b><div class="dial" data-slide="way"><i></i></div>${button('send', `<i></i><span>${W(SEND)}</span>`, '', 'class="go"')}</div></div>`, hide); this.dial(ui); this.cool(ui);
    },
    dial(ui) { const e = ui.el.extra.querySelector('.dial'), F = ui.fleet; if (!e) return; e.style.setProperty('--from', F.way - F.spread / 2 + 'deg'); e.style.setProperty('--wide', F.spread + 'deg'); e.style.setProperty('--way', F.way + 'deg'); ui.el.extra.querySelector('[data-way]').textContent = F.way + '°'; },
    cool(ui) { const e = ui.el.extra.querySelector('[data-first=send]'); if (!e) return; e.disabled = ui.fleet.cool > 0; e.firstChild.style.transform = `scaleX(${ui.fleet.cool / COOL})`; },
    /** A finger on the dial. The original turns in steps of five degrees, from the top clockwise. */
    slide(ui, b, x, y) { const r = Screen.box(b), a = Math.trunc(Math.atan2(x - r.x - r.width / 2, r.y + r.height / 2 - y) * 36 / Math.PI) * 5; ui.fleet.way = (a + 360) % 360; this.dial(ui); },

    act(ui, b) {
      const { first, v } = b.dataset, F = ui.fleet, sim = ui.mission.sim; ui.options.sound?.button('buttonClick');
      switch (first) {
        case 'shut': this.card(ui, '', button('open', '?', '', 'aria-label="Mission"')); break;
        case 'open': this.remind(ui); break;
        case 'on': this.on(ui); break;
        case 'sends': this.sends(ui, !!v); break; case 'swap': this.sends(ui, !ui.sending); break;
        case 'wave': ui.sent.add(+v); ui.warn(+v, sim.send_wave(+v)); this.sends(ui, true); break;
        case 'ship': case 'size': case 'spread': F[first] = +v; this.sends(ui, true); break;
        case 'send': { const n = (F.ship === 6 ? [2, 5, 10] : [25, 50, 100])[F.size]; sim.send_ships(F.ship, n, F.way - 90, F.spread); ui.warn(F.ship, n); F.cool = COOL; F.turns = sim.read(2); this.cool(ui); }
      }
    },
    /** With every step of the rules, paused or not. */
    step(ui) {
      if (ui.lesson && !ui.window) { const s = LESSONS[ui.level][1][ui.lesson.i]; if (s.done?.(ui, ui.lesson)) this.on(ui); }
      const F = ui.fleet; if (F?.cool > 0) { const n = ui.mission.sim.read(2); if (n !== F.turns) { F.cool = Math.max(0, F.cool - (n - F.turns)); F.turns = n; this.cool(ui); } } // turns of the game: none while it stands still, four at Fast
    },

    // ---- goal and closing words ----
    goal(ui, h) {
      const L = ui.level, t = clock(h.time), set = (time, goal, part) => { ui.text('time', time); ui.text('goal', goal); ui.fill('goalFill', part); }, part = h.goal > 0 ? h.mined / h.goal : 0;
      if (L === 1 || L === 2) set('', '', 0);
      else if (L === 103 || L === 109 || L === 110) { const end = L === 103 ? 600 : L === 109 ? 1200 : Tenth.SECONDS; set('', 'Survive for ' + clock(Math.max(0, end - h.time)), h.time / end); }
      else if (L === 106) set('', h.time < 180 ? 'Mother ships detected ' + clock(180 - h.time) : 'Defend!', 0);
      else if (L > 7 && L < 11) set('', 'Survived for ' + t, 0);
      else if (L === 11) { const n = ui.mission.sim.read(15); set(t, `${n}/6 waves`, n / 6); }
      else if (L === 12) set(t, `${Math.trunc(part * 100)}% complete`, part);
      else if (L === 13) set(t, '', 0);
      else set(t, `${Math.trunc(h.mined)} mined [${Math.trunc(part * 100)}%]`, part);
      ui.el.goal.parentNode.hidden = L < 3 || L === 13;
    },
    /** Title and words of the closing window, as the original writes them. */
    end(ui, h, won, facts) {
      const L = ui.level, t = clock(h.time), p = x => `<p>${x}</p>`, sent = ui.mission.sim.read(15), done = Math.trunc(100 / h.goal * h.mined), share = p(`<b>Percent Completed:</b> ${done}%`); this.card(ui, ''); ui.lesson = null;
      if (won) switch (L) {
        case 3: return ['Level Complete!', p('You have completed the "Easy" mission.') + p('Do you think you can do as well on "Normal?"') + facts];
        case 4: return ['Level Complete!', p('You have completed the "Normal" mission, pretty impressive!') + p('Do you think you can do as well on "hard?"') + facts];
        case 5: return ['Level Complete!', p('You have completed the "Hard" level!') + p('Think you can complete "Madness"?') + facts];
        case 6: return ['Level Complete!', p('You have completed the "Madness" level!') + p('Check out the "Survivor", "Wave" and "Speed Miner" modes.') + facts];
        case 11: return ['Wave Mode Completed!', p('You have survived all the waves!') + facts];
        case 12: return ['100% Complete!', p(`You have completed the Speed Miner bonus mode in ${t}`) + p('The key to a good time is to never run low on energy and to build A LOT of upgraded miners. Never keep minerals in the bank, spend them as quickly as you can on miners!')];
        case 103: return ['Mission Complete!', p('You survived for 10 minutes, well done! I think you are ready for the next mission.') + facts];
        case 106: return ['Mission Complete!', p('You defended yourself against the Mother ships, watch out for them in future missions!') + facts];
        case 109: return ['Mission Complete!', p('You survived for 20 minutes with the full force of the enemy attacking you! If you want more of a challenge check out the Mining and Survival modes in the main menu.')];
        default: return ['Mission Complete!', p(`You reached your mining goal in ${t}`) + facts];
      }
      const round = { 3: 'The pirates won this round, you can always try again.', 4: "The pirates won this round (well this isn't the Easy mode) but you can always try again.", 5: 'The pirates won this round (well you are playing it on "Hard") but you can always try again.', 6: 'The pirates won this round (well you are playing it on "Madness") but you can always try again.' }[L];
      if (round) return ['Defeated', p(round) + facts + share];
      switch (L) {
        case 1: case 2: return ['Defeated', facts]; // the original says nothing here
        case 8: case 9: case 10: return ['Defeated', p(`You managed to last for ${t}.`) + facts + p('Think you can last longer next time?')];
        case 11: return ['Defeated', p('Better luck next time, maybe try sending the waves in a different order') + p(`<b>Waves Sent:</b> ${sent}`) + facts + p('Think you can do better?')];
        case 12: return ['Defeated', p('Eh? Did you sell up and run away?')];
        case 13: return ['Defeated', `<p><b>Total ships killed:</b> ${Math.trunc(h.kills)}<br><b>Play Time:</b> ${t}<br><b>Waves Sent:</b> ${sent}</p>`];
        case 106: return ['Defeated', p('The Mother Ships destroyed your base. Missiles and THELs are the only way to defend against their long range. Pulse Lasers also will help you destroy their fighter ships.')];
        default: return ['Defeated', p(`You managed to mine ${done}% of the asteroid field. Better luck next time.`) + facts];
      }
    },
  };
  return screen;
})();
