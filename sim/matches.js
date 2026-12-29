// What matches and their bonuses do to the balance. Plays the real rules.js and match.js (sim.js has its own copy of the rules).
// Run: node matches.js [careers per line, default 60]. Prints; run_all.js saves it in matches.txt.
'use strict';
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const G = new Function(['words.js', 'guesses.js', 'rules.js', 'records.js', 'match.js', 'reissue.js'].map(f => `/* ${f} */\n` + read(f).replace(/^'use strict';/m, '').replace(/^if \(typeof module[\s\S]*$/m, '')).join('\n')
  + '\nreturn { RULES, SKILLS, BONUSES, WORDS, GUESSES, makeBook, newRound, placeBet, guess, isOver, scoreGuess, newProgress, finishRound, shopState, buy, skillOf, whyNotEquip, newMatch, strictMiss, matchOver, dealWord, finishWord, pickBonus, matchPay, startAgain };')();
const book = G.makeBook(G.WORDS, G.GUESSES), answers = [...book.answers];

// The players of sim.js: they forget some gray and yellow clues, and sometimes try an odd word
const PLAYERS = { average: { mem: .68, odd: .40 }, weak: { mem: .40, odd: .60 } };
let seed = 1;
const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];

function choose(player, r) {
  const facts = [];
  for (const row of r.rows) for (let i = 0; i < 5; i++) {
    const c = row.word[i], m = row.marks[i];
    if (m === 'hit') facts.push(w => w[i] === c);
    else if (rnd() < player.mem) facts.push(m === 'near' ? w => w[i] !== c && w.includes(c) : [...row.word].some((x, j) => x === c && row.marks[j] !== 'no') ? w => w[i] !== c : w => !w.includes(c));
  }
  const vowels = w => [...w].filter(c => 'aeiou'.includes(c)).length;
  const fits = w => !r.removed.some(c => w.includes(c)) && !r.rows.some(q => q.word === w) && r.shown.every((c, i) => !c || w[i] === c)
    && (!r.named || w.includes(r.named)) && (r.vowels === null || vowels(w) === r.vowels) && (r.twice === null || (new Set(w).size < 5) === r.twice) && !G.strictMiss(r, w) && facts.every(f => f(w));
  const list = rnd() < player.odd ? book.all : answers;
  for (let i = 0; i < 60; i++) { const w = pick(list); if (fits(w)) return w; }
  return pick([list, answers].map(l => l.filter(fits)).find(l => l.length) || [r.answer]);
}
function playOut(player, r) {
  if (r.phase === 'bet') G.placeBet(book, r, true);
  while (!G.isOver(r)) { const x = G.guess(book, r, choose(player, r)); if (x !== 'ok') throw new Error(x); }
}
const newSeed = () => Math.floor(rnd() * 4294967296);

// Up to 3 skills, as sim.js does it: help first, or pay first
const ORDER = { help: ['lp', 'ks', 'sp', 'fm', 'lc', 'to', 'gt', 'gs', 'ws'], pay: ['pu', 'hs', 'eb', 'gt', 'gs', 'jd'] };
function shop(p, order) {
  for (const s of G.SKILLS) if (G.shopState(p, s.id) === 'buy') G.buy(p, s.id);
  for (const s of G.SKILLS) if (G.shopState(p, s.id) === 'upgrade') G.buy(p, s.id);
  p.equipped = [];
  for (const id of order) if (!G.whyNotEquip(p, id)) p.equipped.push(id);
}
// How the bonus is picked: null = no matches at all, 'random', or a list of favorites
function takeBonus(p, m, how) {
  if (!m.offer.length) return;
  G.pickBonus(p, m, how === 'random' ? pick(m.offer) : [...m.offer].sort((a, b) => how.indexOf(a) - how.indexOf(b))[0]);
}
const FAVORITES = { XP: ['ec', 'nh', 'ss', 'ea', 'sd', 'er', 'ir', 'pm'], Ink: ['ir', 'pm', 'ea', 'sd', 'er', 'ec', 'nh', 'ss'], winning: ['er', 'sd', 'ea', 'ec', 'nh', 'ss', 'ir', 'pm'], betting: ['ea', 'sd', 'er', 'ec', 'ss', 'nh', 'ir', 'pm'] };

function career(player, order, how, start = G.newProgress()) {
  const p = structuredClone(start); let m = G.newMatch(newSeed(), p), words = 0;
  while (p.level < 15 && words < 500) {
    if (how && G.matchOver(m)) m = G.newMatch(newSeed(), p);
    const r = how ? G.dealWord(book, p, m, newSeed()) : G.newRound(book, p, newSeed());
    playOut(player, r); words++;
    if (how) { G.finishWord(p, m, r); takeBonus(p, m, how); } else G.finishRound(p, r);
    shop(p, order);
  }
  return { words, upgrades: p.upgraded.length, spare: p.ink };
}
const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const careers = Number(process.argv[2]) || 60;
console.log(`== Words to reach level 15 (median of ${careers}), upgrades owned then, Ink left`);
for (const [name, player] of Object.entries(PLAYERS)) for (const [set, order] of Object.entries(ORDER)) for (const [label, how] of [['no matches', null], ['random bonuses', 'random'], ...Object.entries(FAVORITES)]) {
  seed = 5;
  const all = Array.from({ length: careers }, () => career(player, order, how));
  console.log(name.padEnd(8), `${set} skills`.padEnd(12), label.padEnd(15), String(median(all.map(c => c.words))).padStart(4), 'words', String(median(all.map(c => c.upgrades))).padStart(3), 'upgrades', String(median(all.map(c => c.spare))).padStart(4), 'Ink');
}

// Every match starts fresh here, so Hot Streak pays less than in real play. Double or Nothing always bets.
console.log('\n== Per word at a fixed level, 400 matches each');
for (const [name, player] of Object.entries(PLAYERS)) for (const [level, equipped] of [[1, []], [8, ['lp', 'ks']], [15, ['lp', 'sp', 'gt']], [15, ['pu', 'eb', 'hs']], [15, ['dn', 'pu', 'eb']], [15, ['ks', 'sp', 'jd']]]) for (const [label, how] of [['no matches', null], ['random bonuses', 'random'], ...Object.entries(FAVORITES)]) {
  seed = 9;
  let xp = 0, ink = 0, won = 0, perfect = 0; const byWord = [0, 0, 0, 0, 0];
  for (let n = 0; n < 400; n++) {
    const p = Object.assign(G.newProgress(), { level, owned: equipped, equipped, upgraded: equipped.filter(id => G.skillOf(id).up) });
    const m = G.newMatch(newSeed(), p); let solved = 0;
    for (let i = 0; i < 5; i++) {
      const r = how ? G.dealWord(book, p, m, newSeed()) : G.newRound(book, p, newSeed());
      p.level = level;
      playOut(player, r);
      if (how) { G.finishWord(p, m, r); takeBonus(p, m, how); } else G.finishRound(p, r);
      p.level = level; p.xp = 0;
      if (r.phase === 'solved') { solved++; byWord[i]++; }
      xp += r.result.xp; ink += r.result.ink;
    }
    if (how) ink += G.matchPay(m).ink - m.words.reduce((t, w) => t + w.ink, 0);
    won += solved; perfect += solved === 5;
  }
  console.log(name.padEnd(8), `level ${level}`.padEnd(9), (equipped.join('+') || 'no skills').padEnd(10), label.padEnd(15), `win ${(won / 20).toFixed(1)}%  XP ${(xp / 2000).toFixed(0)}  Ink ${(ink / 2000).toFixed(1)}  all five ${(perfect / 4).toFixed(0)}%  word 1 and 5: ${(byWord[0] / 4).toFixed(0)}, ${(byWord[4] / 4).toFixed(0)}%`);
}
