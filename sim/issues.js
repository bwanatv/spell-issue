// How much harder each issue of Reissue is: a career to level 15 in issues 1 to 5, with random bonuses and no perks.
// Run: node issues.js [careers per line, default 40]. Prints; saved by hand in issues.txt.
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'matches.js'), 'utf8').split('const median =')[0];
const { G, PLAYERS, ORDER, FAVORITES, career, reseed, playOut, newSeed, book } = new Function('require', '__dirname', src + '\nreturn { G, PLAYERS, ORDER, FAVORITES, career, playOut, newSeed, book, reseed: n => { seed = n; } };')(require, __dirname);
const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)], careers = Number(process.argv[2]) || 40;

for (const [name, player] of Object.entries(PLAYERS)) for (const [set, order] of Object.entries(ORDER)) for (let issue = 1; issue <= 5; issue++) {
  reseed(5);
  const all = Array.from({ length: careers }, () => career(player, order, 'random', { ...G.newProgress(), issue }));
  // Win rate at level 15 with everything
  const p = { ...G.newProgress(), issue, level: 15, owned: G.SKILLS.map(s => s.id), upgraded: G.SKILLS.filter(s => s.up).map(s => s.id) };
  for (const id of order) if (!G.whyNotEquip(p, id)) p.equipped.push(id);
  let won = 0; const by = [0, 0, 0, 0, 0], matches = 250;
  for (let n = 0; n < matches; n++) {
    const m = G.newMatch(newSeed(), p);
    for (let i = 0; i < 5; i++) { const r = G.dealWord(book, p, m, newSeed()); playOut(player, r); G.finishWord(p, m, r); p.level = 15; if (m.offer.length) G.pickBonus(p, m, m.offer[0]); if (r.phase === 'solved') { won++; by[i]++; } }
  }
  console.log(name.padEnd(8), `${set} skills`.padEnd(12), `issue ${issue}`, String(median(all.map(c => c.words))).padStart(4), 'words to level 15,', String(median(all.map(c => c.upgrades))).padStart(2), 'upgrades,', String(median(all.map(c => c.spare))).padStart(4), 'Ink left. Level 15: win', `${(won / matches * 20).toFixed(0)}%, by word`, by.map(x => Math.round(x / matches * 100)).join(' '));
}
