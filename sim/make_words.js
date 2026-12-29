// Plays every answer without skills, sorts them by how hard the computer players find them, writes ../words.js in 3 tiers.
// Run: node make_words.js
process.env.MEASURE = '1';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'sim.js'), 'utf8').split('const mode = process.argv[2]')[0];
const sim = new Function('require', '__dirname', src +
  '\nreturn { ALL, ANSWERS, PLAYERS, playRound, reseed };')(require, __dirname);

const accepted = new Set(sim.ALL.map(w => w.w));
console.log('skipped (not accepted):', [...require('./answers.js'), ...require('./tricky.js')].filter(w => !accepted.has(w)).join(' ') || 'none');
sim.reseed(42);
const N = 400, none = new Set();
const list = sim.ANSWERS.map(a => {
  let wins = 0, rows = 0;
  for (const p of Object.values(sim.PLAYERS)) for (let i = 0; i < N; i++) {
    const r = sim.playRound(p, none, none, { streak: 0 }, 1, a);
    if (r.solved) wins++;
    rows += r.solved ? r.rows : 7;   // a miss counts as 7 rows
  }
  return { w: a.w, win: wins / (2 * N), rows: rows / (2 * N) };
}).sort((a, b) => a.rows - b.rows);

const third = Math.ceil(list.length / 3), names = ['easy', 'tricky', 'hard'];
const tiers = names.map((_, i) => list.slice(i * third, (i + 1) * third));
tiers.forEach((t, i) => console.log(names[i], t.length, 'win', (100 * t.reduce((s, x) => s + x.win, 0) / t.length).toFixed(1) + '%',
  'e.g.', t.filter((x, j) => j % 23 === 0).map(x => x.w).join(' ')));
console.log('hardest:', list.slice(-30).map(x => x.w + ' ' + Math.round(100 * x.win) + '%').join(', '));

const block = t => {
  const w = t.map(x => x.w).sort(), lines = [];
  for (let i = 0; i < w.length; i += 18) lines.push(w.slice(i, i + 18).join(' '));
  return '`\n' + lines.join('\n') + '\n`.trim().split(/\\s+/)';
};
fs.writeFileSync(path.join(__dirname, '../words.js'),
  '// Made by sim/make_words.js, do not edit: change sim/answers.js or sim/tricky.js and run it again.\n' +
  '// The words the game can pick, sorted by how hard the computer players find them.\nconst WORDS = {\n' +
  names.map((n, i) => n + ': ' + block(tiers[i])).join(',\n') +
  ',\n};\nif (typeof module !== "undefined") module.exports = WORDS;\n');
