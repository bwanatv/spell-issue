// How often a skill really does something when it is supposed to (the Three Words rule can block it).
// Run: node delivery.js
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').split('const mode = process.argv[2]')[0];
new Function('require', '__dirname', src + `
for (const [n, p] of Object.entries(PLAYERS)) for (const l of [['lp'], ['ks', 'sp']]) for (const u of [false, true]) {
  for (const k in fired) delete fired[k];
  evalLoadout(p, l, u, 8000, 9);
  console.log(n.padEnd(8), (l.map(i => NAME[i]).join(' + ') + (u ? ' II' : '')).padEnd(26),
    Object.entries(fired).map(([k, [all, did]]) => NAME[k] + ' ' + pct(did, all)).join(', '));
}`)(require, __dirname);
