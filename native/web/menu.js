// Choosing a mission: the original's map as a list, with its names, stories, rules and four difficulties, read from the player's file.
'use strict';
/** What the player has reached, in the original's own form: m<n> 1 open or 2 done, l<n> hardest difficulty, s<n> best score. */
const Progress = {
  OPENS: { 1: [2], 2: [3, 10], 3: [4], 4: [5, 12], 5: [6, 19], 6: [7, 15], 7: [8], 8: [9, 21], 10: [11], 12: [13], 13: [14], 15: [16], 16: [17], 17: [18], 19: [20], 21: [22] },
  done(p, n, difficulty, score) { const q = { ...p, ['m' + n]: 2, ['l' + n]: Math.max(p['l' + n] | 0, difficulty), ['s' + n]: Math.max(p['s' + n] | 0, Math.trunc(score)) }; for (const k of Progress.OPENS[n] || []) q['m' + k] ||= 1; return q; },
  total(p) { const count = [0, 0, 0, 0, 0]; let score = 0; for (let n = 1; n < 23; n++) if (p['m' + n]) { score += p['s' + n] | 0; if (p['m' + n] === 2) count[p['l' + n] | 0]++; } return { count, score }; },
  /** Hard and Crazy open after ten missions at the difficulty before; one mission done there keeps them open. */
  allowed(p, d) { const [, , normal, hard, crazy] = Progress.total(p).count; return d < 3 || (d === 3 ? normal >= 10 || hard > 0 || crazy > 0 : hard >= 10 || crazy > 0); },
};
class Menu {
  /** `progress`: as above. `start(id, difficulty)`: id 1 to 22, difficulty 1 to 4. `back()`: to the games. */
  constructor(root, game, { progress, start, back, click }) {
    Object.assign(this, { root, start, back, sound: click, words: Words.open(game) }); this.progress = { m1: 1, ...progress };
    const w = this.words; this.missions = []; for (let n = 1; n < 23; n++) { const [name, story] = w.inside(Menu.MAP, n); if (name) this.missions.push({ n, name: w.text(name), story: w.text(story) }); }
    this.n = this.missions.filter(m => this.progress['m' + m.n]).at(-1).n; root.classList.add('ui', 'menu-page'); root.addEventListener('click', e => this.click(e)); this.show();
  }
  show() {
    const w = this.words, p = this.progress, m = this.missions.find(x => x.n === this.n), { count, score } = Progress.total(p), top = this.root.querySelector('.missions')?.scrollTop, line = l => l.map(r => `<span style="color:${r.colour}">${r.text}</span>`).join('');
    this.root.innerHTML = `<header><button type="button" data-go="back">${'‹ Games'}</button><h1>${w.text(818)}</h1><span>${grouped(score)} points · ${count[1]} / ${count[2]} / ${count[3]} / ${count[4]}</span></header>
      <div class="missions" role="listbox">${this.missions.map(({ n, name }) => { const s = p['m' + n] | 0, [head, ...rest] = name.split(':'); return `<button type="button" role="option" data-n="${n}" aria-selected="${n === this.n}" aria-disabled="${!s}"><i class="d${s === 2 ? p['l' + n] | 0 : 0}">${s === 2 ? '✓' : s ? '' : '·'}</i><span><small>${head.trim()}</small><b>${rest.join(':').trim()}</b></span></button>`; }).join('')}</div>
      <div class="brief"><div class="tale"><h2>${m.name}</h2><p>${m.story}</p><p>${(Menu.RULES[m.n] || [850]).map(id => w.lines(id).map(line).join(' ')).join('<br>')}</p>
        ${p['s' + m.n] ? `<p class="score">${grouped(p['s' + m.n])} points</p>` : ''}</div><div class="levels">${[[1, 883], [2, 889], [3, 893], [4, 898]].map(([d, id]) => { const [name, more] = w.lines(id).map(l => l.map(r => r.text).join('').trim()), on = p['m' + m.n] && Progress.allowed(p, d); return `<button type="button" data-d="${d}" ${on ? '' : 'disabled'}><b>${name}</b><small>${on || d < 3 ? more : `10 missions at ${d === 3 ? 'Normal' : 'Hard'}`}</small></button>`; }).join('')}</div></div>`;
    if (top) this.root.querySelector('.missions').scrollTop = top; else this.root.querySelector('[aria-selected=true]').scrollIntoView({ block: 'center' });
  }
  click(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) this.back?.(); else if (b.dataset.n) { this.sound?.(); this.n = +b.dataset.n; this.show(); } else if (b.dataset.d && !b.disabled) this.start(this.n, +b.dataset.d);
  }
}
Object.assign(Menu, { MAP: 809, RULES: { 4: [880], 5: [880], 10: [860], 15: [860], 11: [862], 16: [862], 17: [862], 12: [863], 13: [867], 14: [871], 18: [875], 19: [877], 20: [877], 21: [879], 22: [879] } });
if (typeof module !== 'undefined') module.exports = { Progress };
