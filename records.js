// Records and goals: what the player has done so far. They pay nothing, and they stay when the player starts over. No page, no saving.
'use strict';

const LONGEST = 7;   // solves that took 7 guesses or more are counted together
const newRecords = () => ({ played: 0, solved: 0, run: 0, bestRun: 0, guesses: Array(LONGEST).fill(0), matches: 0, bestMatch: 0, perfect: 0, bosses: {}, goals: [], unseen: [] });

const solvedWithin = (records, n) => records.guesses.slice(0, n).reduce((t, x) => t + x, 0);
const fastest = records => records.guesses.findIndex(Boolean) + 1;   // 0: none yet

// A goal counts something up to `need`, or is reached by the word just finished (`when`). `art` is a sticker.
const GOAL_GROUPS = ['Warm-up', 'Getting good', 'Showing off'];
const GOALS = [
  { id: 'first', group: 0, art: 'happy', name: 'First Word', text: 'Solve a word.', need: 1, have: p => p.records.solved },
  { id: 'page', group: 0, art: 'sd', name: 'Full Page', text: 'Finish a match of 5 words.', need: 1, have: p => p.records.matches },
  { id: 'three', group: 0, art: 'gt', name: 'On a Roll', text: 'Solve 3 words in a row.', need: 3, have: p => p.records.bestRun },
  { id: 'boss', group: 0, art: 'crown', name: 'Talking Back', text: 'Solve a boss word.', need: 1, have: p => Object.keys(p.records.bosses).length },
  { id: 'ten', group: 0, art: 'ss', name: 'Ten Down', text: 'Solve 10 words.', need: 10, have: p => p.records.solved },
  { id: 'quick', group: 0, art: 'eb', name: 'Quick Study', text: 'Solve a word in 3 guesses or fewer.', need: 1, have: p => solvedWithin(p.records, 3) },

  { id: 'last', group: 1, art: 'lc', name: 'Down to the Wire', text: 'Solve a word on your very last row.', when: r => r.used >= r.limit },
  { id: 'clean', group: 1, art: 'ec', name: 'Clean Sheet', text: 'Solve all 5 words of a match.', need: 1, have: p => p.records.perfect },
  { id: 'look', group: 1, art: 'nh', name: 'New Look', text: 'Buy a theme.', need: 1, have: p => p.looks.length },
  { id: 'bet', group: 1, art: 'dn', name: 'High Roller', text: 'Win a Double or Nothing bet.', when: r => r.bet },
  { id: 'run', group: 1, art: 'hs', name: 'Hot Hand', text: 'Solve 10 words in a row.', need: 10, have: p => p.records.bestRun },
  { id: 'fifty', group: 1, art: 'pm', name: 'Word Hoard', text: 'Solve 50 words.', need: 50, have: p => p.records.solved },

  { id: 'two', group: 2, art: 'lp', name: 'Mind Reader', text: 'Solve a word in 2 guesses or fewer.', need: 1, have: p => solvedWithin(p.records, 2) },
  { id: 'alone', group: 2, art: 'pu', name: 'On Your Own', text: 'Solve a hard word with no skills in use.', when: r => r.tier === 2 && !r.skills.length && !r.off.length },
  { id: 'bosses', group: 2, art: 'strict', name: 'Class Dismissed', text: 'Beat every boss.', need: BOSSES.length, have: p => Object.keys(p.records.bosses).length },
  { id: 'big', group: 2, art: 'trophy', name: 'Big Match', text: 'Earn 2000 XP in one match.', need: 2000, have: p => p.records.bestMatch },
  { id: 'set', group: 2, art: 'ink', name: 'Full Set', text: 'Own every skill.', need: SKILLS.length, have: p => p.owned.length },
  { id: 'star', group: 2, art: 'gs', name: 'Gold Star', text: 'Reach level 15, then earn a star.', need: 1, have: p => p.stars },
];
const goalOf = id => GOALS.find(g => g.id === id);

// Marks the goals that are now reached and returns their ids. A reached goal stays reached.
function checkGoals(progress, round) {
  const { records } = progress, solved = round?.phase === 'solved';
  const now = GOALS.filter(g => !records.goals.includes(g.id) && (g.when ? solved && g.when(round) : g.have(progress) >= g.need)).map(g => g.id);
  records.goals.push(...now); records.unseen.push(...now);
  return now;
}

function countWord(records, how, guesses) {
  records.played++;
  records.run = how === 'solved' ? records.run + 1 : 0;
  records.bestRun = Math.max(records.bestRun, records.run);
  if (how === 'solved') { records.solved++; records.guesses[Math.min(guesses, LONGEST) - 1]++; }
}
const countBoss = (records, id) => { records.bosses[id] = (records.bosses[id] || 0) + 1; };

// What was kept, with damage left out
function readRecords(old) {
  const r = newRecords(), count = n => Number.isInteger(n) && n > 0 ? Math.min(n, 1e7) : 0,   // capped: an edited number must stay a number
     ids = l => Array.isArray(l) ? [...new Set(l)].filter(goalOf) : [];
  for (const k of Object.keys(r)) if (r[k] === 0) r[k] = count(old[k]);
  if (Array.isArray(old.guesses)) r.guesses = r.guesses.map((_, i) => count(old.guesses[i]));
  for (const b of BOSSES) if (count(old.bosses?.[b.id])) r.bosses[b.id] = count(old.bosses[b.id]);
  r.goals = ids(old.goals);
  r.unseen = ids(old.unseen).filter(id => r.goals.includes(id));
  return r;
}
// Progress from before there were records: it had 4 of the numbers, and the words of the match in play are still known
function firstRecords(progress, match) {
  const r = newRecords();
  for (const w of match?.words || []) countWord(r, w.how, w.guesses);
  for (const k of ['played', 'solved', 'matches', 'bestMatch']) if (Number.isInteger(progress[k]) && progress[k] > r[k]) r[k] = progress[k];
  if (match?.allInk) r.perfect = 1;
  match?.twists.forEach((ids, i) => { if (match.words[i]?.how === 'solved') ids.forEach(id => countBoss(r, id)); });
  return r;
}

if (typeof module !== 'undefined') module.exports = { newRecords, GOALS, GOAL_GROUPS, goalOf, checkGoals, countWord, countBoss, readRecords, firstRecords, fastest };
