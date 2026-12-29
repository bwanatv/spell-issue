// The rules of Spell Issue: one round, the pay, levels and the shop. No page, no saving. See docs/game-design.md.
// A round and the player's progress are plain objects, so they can be saved as they are.
'use strict';

const RULES = {   // same names as CFG in sim/sim.js; tests/test.js checks that they agree
  rows: 6, dnRows: 5,
  greenXp: 10, solveXp: 150, unusedXp: 20, tierXp: [0, 25, 50],
  solveInk: 10, missInk: 4, betMissInk: 2, quitInk: 5, starXp: 3000, starInk: 25,
  levelXp: [400, 700, 1000, 1400, 1700, 2000, 2200, 2400, 2500, 2600, 2800, 3000, 3200, 3500],   // to reach level 2, 3 ... 15
  mix: [[1, [.80, .20, 0]], [4, [.50, .40, .10]], [8, [.25, .45, .30]], [12, [.10, .40, .50]], [15, [0, .30, .70]]],
  // skills; pairs are [bought, upgraded]
  sweep: [2, 3], gold: [1, 2], goldXp: 20, thumbXp: 10, freeMiss: [1, 2], earlyRows: [3, 4], earlyInk: 10,
  plow: [2, 3], junk: [2, 3], streakStep: 2, streakCap: [10, 16], lcNeed: [4, 3], dnAdd: [1, 2],
  puXp: [75, 150], puInk: [5, 10],
  slots: 3, maxHelp: 2, maxKeys: 8, maxLetters: 2, peekKnown: 1,
  // a match and its bonuses
  matchWords: 5, offers: 3, allInk: 15,
  creditXp: 25, neatXp: 5, shortXp: 10, refillInk: 3, eraser: 1, draftRows: 1, pocketInk: 8,
  bossXp: 75, bossInk: 5, rerollInk: 5,   // each reroll in a match costs 5 more than the one before
  issueXp: .1,   // more XP per level with each issue (reissue.js)
  noRepeat: 150,   // a word doesn't come back within this many rounds
};
const MAX_LEVEL = RULES.levelXp.length + 1;
const TIER_NAMES = ['Easy', 'Tricky', 'Hard'];

const SKILLS = [
  { id: 'ks', name: 'Key Sweep', kind: 'help', price: 30, text: 'Each word starts with 2 wrong letters off the keyboard.', up: '3 letters.' },
  { id: 'gs', name: 'Golden Spot', kind: 'pay', price: 30, text: 'One spot is gold. Get it right by guess 3 for 20 extra XP.', up: '2 gold spots.' },
  { id: 'ws', name: 'Word Scan', kind: 'help', price: 30, text: 'Shows how many letters are vowels (A E I O U).', up: 'Also shows if a letter appears twice.' },
  { id: 'lp', name: 'Lucky Peek', kind: 'help', price: 40, text: 'After guesses 2 and 4, shows a letter in its spot if you know 1 spot or none.', up: 'After guesses 1, 3 and 5.' },
  { id: 'fm', name: 'Free Miss', kind: 'help', price: 40, text: 'Once per word, a guess with no green and no yellow costs no row.', up: 'Twice per word.' },
  { id: 'to', name: 'Tip-Off', kind: 'help', price: 40, text: 'Names one letter in the word, but not where it goes.', up: null },
  { id: 'eb', name: 'Early Bird', kind: 'pay', price: 40, text: 'Solve within 3 rows for 10 extra Ink.', up: 'Within 4 rows.' },
  { id: 'gt', name: 'Green Thumb', kind: 'pay', price: 40, text: 'Letters you place before the solving guess pay double XP.', up: null },
  { id: 'hs', name: 'Hot Streak', kind: 'pay', price: 40, text: '2 extra Ink for each solve in a row before this one, up to 10.', up: 'Up to 16.' },
  { id: 'sp', name: 'Snowplow', kind: 'help', price: 60, text: 'A guess that puts no new letter in its spot removes 2 wrong letters.', up: '3 letters.' },
  { id: 'jd', name: 'Junk Dealer', kind: 'pay', price: 60, text: 'When you solve, 2 Ink for every key taken off the keyboard.', up: '3 Ink each.' },
  { id: 'pu', name: 'Purist', kind: 'pay', price: 80, text: 'With no Help skill in use, a solve pays 75 XP and 5 Ink more.', up: '150 XP and 10 Ink more.' },
  { id: 'lc', name: 'Last Chance', kind: 'help', price: 60, text: 'Miss the last row but know 4 spots: one more guess, for half the solve pay.', up: 'Know 3 spots.' },
  { id: 'dn', name: 'Double or Nothing', kind: 'pay', price: 80, text: 'You can bet before each word: 5 rows and double solve pay, but a miss loses the letter XP and pays 2 Ink.', up: 'Triple solve pay.' },
].map((s, i) => ({ ...s, level: i + 2 }));
const skillOf = id => SKILLS.find(s => s.id === id);

// Picked between the words of a match (match.js). They last for the match, for the next word, or pay once.
const BONUSES = [
  { id: 'ec', name: 'Extra Credit', lasts: 'match', text: 'Each solve pays 25 extra XP.' },
  { id: 'nh', name: 'Neat Handwriting', lasts: 'match', text: 'Each letter in the right spot pays 5 extra XP.' },
  { id: 'ss', name: 'Short and Sweet', lasts: 'match', text: 'Each row left over pays 10 extra XP.' },
  { id: 'ir', name: 'Ink Refill', lasts: 'match', text: 'Each solve pays 3 extra Ink.' },
  { id: 'er', name: 'Eraser', lasts: 'match', text: 'Each word starts with 1 wrong letter off the keyboard.' },
  { id: 'sd', name: 'Second Draft', lasts: 'word', text: 'The next word gets 1 extra row.' },
  { id: 'ea', name: 'Easy A', lasts: 'word', text: 'The next word is an easy one.', from: 4 },   // before level 4 most words are easy anyway
  { id: 'pm', name: 'Pocket Money', lasts: 'once', text: 'You get 8 Ink right now.' },
];
const bonusOf = id => BONUSES.find(b => b.id === id);

// The last word of a match has one of these twists, and pays more (match.js picks it when the match starts)
const BOSSES = [
  { id: 'short', name: 'Short Paper', text: 'You get one row less.' },
  { id: 'strict', name: 'Strict Teacher', text: 'Keep the greens and reuse the yellows.' },
  { id: 'big', name: 'Big Word', text: 'It is a hard word.', upTo: 11 },   // from level 12 most words are hard anyway
  { id: 'closed', name: 'Closed Book', text: 'Your Help skills are off.', off: 'help' },   // only when one is equipped
  { id: 'unpaid', name: 'Unpaid Work', text: 'Your Pay skills are off.', off: 'pay' },
];
const bossOf = id => BOSSES.find(b => b.id === id);

// Themes: bought with Ink, only for the look (themes.css). 'sheet' is free.
const LOOKS = [
  { id: 'sheet', name: 'Spelling Sheet', price: 0, text: 'Ruled paper with a red margin and Bwana blue ink.' },
  { id: 'chalk', name: 'Chalk Talk', price: 100, text: 'A chalkboard with your notes on the right. In light mode, a whiteboard.' },
  { id: 'plan', name: 'Blueprint', price: 150, text: 'White lines on blue, with a title block in the corner. In light mode, graph paper.' },
  { id: 'type', name: 'Type Cast', price: 150, text: 'A typed page, round typewriter keys and black ink.' },
  { id: 'news', name: 'Front Page', price: 200, text: 'A newspaper in three columns, with your word as the crossword.' },
  { id: 'coin', name: 'Insert Coin', price: 250, text: 'An arcade cabinet with pixel letters. In light mode, an old handheld.' },
];
const ownsLook = (progress, id) => id === 'sheet' || progress.looks.includes(id);
function buyLook(progress, id) {
  const look = LOOKS.find(l => l.id === id);
  if (!look || ownsLook(progress, id) || progress.ink < look.price) return false;
  progress.ink -= look.price;
  progress.looks.push(id);
  return true;
}

// ---------- words ----------
function makeBook(words, guesses) {
  const tiers = [words.easy, words.tricky, words.hard];
  const answers = tiers.flat(), isAnswer = new Set(answers);
  return { tiers, answers: isAnswer, all: [...answers, ...guesses.filter(w => !isAnswer.has(w))], accepted: new Set([...answers, ...guesses]) };
}

function scoreGuess(guess, answer) {
  const marks = Array(5).fill('no'), left = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) marks[i] = 'hit';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) if (marks[i] === 'no' && left[guess[i]] > 0) { marks[i] = 'near'; left[guess[i]]--; }
  return marks;
}
const vowelsIn = w => [...w].filter(c => 'aeiou'.includes(c)).length;
const hasTwice = w => new Set(w).size < 5;

// ---------- one round ----------
// Every random pick comes from the seed kept in the round, so reloading the page changes nothing.
function roll(round) {
  round.seed = (round.seed + 0x6D2B79F5) >>> 0;
  let t = round.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffled(round, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(roll(round) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const has = (round, id) => round.skills.includes(id);
const gets = (round, id) => round.bonuses.includes(id);
const rowsFor = (round, bet) => (bet ? RULES.dnRows : RULES.rows) + (gets(round, 'sd') ? RULES.draftRows : 0) - (round.twists.includes('short') ? 1 : 0) - round.less;
const tierOf = (round, id) => round.upgraded.includes(id) ? 1 : 0;
const knownSpots = round => round.known.filter(Boolean).length;
const lettersGiven = round => round.shown.filter(Boolean).length + (round.named ? 1 : 0);

// twists: the bosses of this word, usually none. less: rows taken away by the issue.
function newRound(book, progress, seed, bonuses = [], twists = [], less = 0) {
  const off = progress.equipped.filter(id => twists.some(b => bossOf(b).off === skillOf(id).kind)), skills = progress.equipped.filter(id => !off.includes(id));
  const round = {
    seed: seed >>> 0, skills, upgraded: skills.filter(id => progress.upgraded.includes(id)), bonuses: [...bonuses], twists: [...twists], less, off,
    answer: '', tier: 0, phase: 'play', bet: false, limit: RULES.rows, used: 0, freeUsed: 0, extra: false,
    rows: [], known: Array(5).fill(false), shown: Array(5).fill(''), removed: [],
    named: '', vowels: null, twice: null, gold: [], letterXp: 0, notes: [], result: null,
  };
  const step = RULES.mix.filter(m => m[0] <= progress.level).length - (progress.issue > 1 ? 0 : 1);   // from issue 2: one step ahead
  const share = RULES.mix[Math.min(step, RULES.mix.length - 1)][1], x = roll(round);
  round.limit = rowsFor(round, false);
  round.tier = twists.includes('big') ? 2 : gets(round, 'ea') || x < share[0] ? 0 : x < share[0] + share[1] ? 1 : 2;
  const recent = new Set(progress.recent), fresh = book.tiers[round.tier].filter(w => !recent.has(w));
  const pool = fresh.length ? fresh : book.tiers[round.tier];
  round.answer = pool[Math.floor(roll(round) * pool.length)];
  if (has(round, 'dn')) round.phase = 'bet';   // the bet comes before any skill shows something
  else openRound(book, round);
  return round;
}

function placeBet(book, round, yes) {
  if (round.phase !== 'bet') return;
  round.bet = yes;
  round.limit = rowsFor(round, yes);
  round.phase = 'play';
  openRound(book, round);
}

// Words that still fit everything on the screen
function fitting(book, round) {
  return book.all.filter(w => round.shown.every((c, i) => !c || w[i] === c)
    && (!round.named || w.includes(round.named))
    && !round.removed.some(c => w.includes(c))
    && (round.vowels === null || vowelsIn(w) === round.vowels)
    && (round.twice === null || hasTwice(w) === round.twice)
    && round.rows.every(r => { const m = scoreGuess(r.word, w); return r.marks.every((x, i) => x === m[i]); }));
}
// Three Words: a skill may act only if at least 3 accepted words would still fit, 2 of them possible answers.
function leavesThree(book, list, fits) {
  let all = 0, answers = 0;
  for (const w of list) if (fits(w)) {
    all++;
    if (book.answers.has(w)) answers++;
    if (all >= 3 && answers >= 2) return true;
  }
  return false;
}

function removeKeys(book, round, count) {
  const tried = new Set(round.rows.flatMap(r => [...r.word]));
  const pool = shuffled(round, 'abcdefghijklmnopqrstuvwxyz').filter(c => !round.answer.includes(c) && !round.removed.includes(c) && !tried.has(c));
  let list = fitting(book, round);
  const gone = [];
  for (const c of pool) {
    if (gone.length >= count || round.removed.length >= RULES.maxKeys) break;
    if (!leavesThree(book, list, w => !w.includes(c))) continue;
    round.removed.push(c); gone.push(c);
    list = list.filter(w => !w.includes(c));
  }
  return gone;
}
const spell = letters => letters.map(c => c.toUpperCase()).join(', ').replace(/, (?=[^,]*$)/, ' and ');
const note = (round, id, text) => round.notes.push({ id, text });

function openRound(book, round) {
  if (has(round, 'gs')) round.gold = shuffled(round, [0, 1, 2, 3, 4]).slice(0, RULES.gold[tierOf(round, 'gs')]);
  if (has(round, 'ks')) {
    const gone = removeKeys(book, round, RULES.sweep[tierOf(round, 'ks')]);
    if (gone.length) note(round, 'ks', `${spell(gone)} swept off the keyboard`);
  }
  if (gets(round, 'er')) {
    const gone = removeKeys(book, round, RULES.eraser);
    if (gone.length) note(round, 'er', `${spell(gone)} rubbed out`);
  }
  if (has(round, 'to')) {
    const list = fitting(book, round);
    round.named = shuffled(round, new Set(round.answer)).find(c => leavesThree(book, list, w => w.includes(c))) || '';
    note(round, 'to', round.named ? `The word has the letter ${round.named.toUpperCase()}` : 'No safe tip for this word');
  }
  if (has(round, 'ws')) {
    const v = vowelsIn(round.answer), t = hasTwice(round.answer);
    if (leavesThree(book, fitting(book, round), w => vowelsIn(w) === v)) round.vowels = v;
    if (tierOf(round, 'ws') && leavesThree(book, fitting(book, round), w => hasTwice(w) === t)) round.twice = t;
    if (round.vowels === null) note(round, 'ws', 'No safe scan for this word');
  }
}

// Strict Teacher: what a guess leaves out of the letters found so far, or ''
function strictMiss(round, word) {
  if (!round.twists.includes('strict')) return '';
  for (const r of round.rows) for (let i = 0; i < 5; i++) if (r.marks[i] === 'hit' && word[i] !== r.word[i]) return `${r.word[i].toUpperCase()} has to stay in spot ${i + 1}`;
  for (const r of round.rows) for (const c of new Set(r.word)) {
    const need = [...r.word].filter((x, i) => x === c && r.marks[i] !== 'no').length;
    if (word.split(c).length - 1 < need) return `Use the letter ${c.toUpperCase()}` + (need > 1 ? ` ${need === 2 ? 'twice' : `${need} times`}` : '');
  }
  return '';
}

// Returns 'short', 'unknown', 'removed', 'repeat', 'strict' (nothing happened) or 'ok'
function guess(book, round, word) {
  if (round.phase !== 'play') return 'over';
  if (word.length !== 5) return 'short';
  if ([...word].some(c => round.removed.includes(c))) return 'removed';
  if (!book.accepted.has(word)) return 'unknown';
  if (round.rows.some(r => r.word === word)) return 'repeat';
  if (strictMiss(round, word)) return 'strict';

  round.notes = [];
  const marks = scoreGuess(word, round.answer), solved = word === round.answer;
  const row = { word, marks, free: false };
  round.rows.push(row);
  let placed = 0;
  marks.forEach((m, i) => {
    if (m !== 'hit' || round.known[i]) return;
    round.known[i] = true; placed++;
    round.letterXp += RULES.greenXp + (gets(round, 'nh') ? RULES.neatXp : 0);
    if (round.gold.includes(i) && round.rows.length <= 3) { round.letterXp += RULES.goldXp; note(round, 'gs', `Gold spot, ${RULES.goldXp} extra XP`); }
    if (has(round, 'gt') && !solved) round.letterXp += RULES.thumbXp;
  });

  if (marks.every(m => m === 'no') && has(round, 'fm') && !round.bet && round.freeUsed < RULES.freeMiss[tierOf(round, 'fm')]) {
    round.freeUsed++; row.free = true;
    note(round, 'fm', 'That miss cost no row');
  } else round.used++;

  if (solved) { round.phase = 'solved'; return 'ok'; }
  if (round.used >= round.limit) {
    if (round.extra || round.bet || !has(round, 'lc') || knownSpots(round) < RULES.lcNeed[tierOf(round, 'lc')]) { round.phase = 'missed'; return 'ok'; }
    round.extra = true; round.limit++;
    note(round, 'lc', 'One more guess, for half the solve pay');
  }

  if (!placed && has(round, 'sp')) {
    const gone = removeKeys(book, round, RULES.plow[tierOf(round, 'sp')]);
    if (gone.length) note(round, 'sp', `${spell(gone)} plowed away`);
  }
  if (has(round, 'lp') && round.rows.length % 2 === (tierOf(round, 'lp') ? 1 : 0)
    && knownSpots(round) <= RULES.peekKnown && lettersGiven(round) < RULES.maxLetters) {
    const list = fitting(book, round);
    const spot = shuffled(round, [0, 1, 2, 3, 4].filter(i => !round.known[i] && !round.gold.includes(i)))
      .find(i => leavesThree(book, list, w => w[i] === round.answer[i]));
    if (spot !== undefined) {
      round.shown[spot] = round.answer[spot]; round.known[spot] = true;
      note(round, 'lp', `Letter ${spot + 1} is ${round.answer[spot].toUpperCase()}`);
    } else {   // nothing safe to show: take a key instead
      const gone = removeKeys(book, round, 1);
      if (gone.length) note(round, 'lp', `No safe peek, so ${spell(gone)} is gone instead`);
    }
  }
  return 'ok';
}

function quit(round) {
  if (round.phase === 'play' || round.phase === 'bet') round.phase = 'quit';
}
const isOver = round => ['solved', 'missed', 'quit'].includes(round.phase);

// Giving up costs a little, so skipping words until an easy one comes doesn't pay. Never more than the player has.
const quitCost = ink => Math.min(RULES.quitInk, ink);

// What the round pays, line by line: [label, XP, Ink]. `ink` is what the player has.
function payout(round, streak, ink) {
  const lines = [], add = (label, xp, ink) => { if (xp || ink) lines.push([label, xp, ink]); };
  if (round.phase !== 'solved') {
    if (!round.bet) add('Letters in place', round.letterXp, 0);
    if (round.phase === 'missed') add(round.bet ? 'Lost bet' : 'Out of rows', 0, round.bet ? RULES.betMissInk : RULES.missInk);
    else add('Gave up', 0, -quitCost(ink));
  } else {
    const solve = [['Solved', RULES.solveXp, RULES.solveInk]];   // the part Last Chance cuts in half
    if (round.bet) { const m = RULES.dnAdd[tierOf(round, 'dn')]; solve.push(['Double or Nothing', m * RULES.solveXp, m * RULES.solveInk]); }
    if (has(round, 'pu') && !round.skills.some(id => skillOf(id).kind === 'help')) solve.push(['Purist', RULES.puXp[tierOf(round, 'pu')], RULES.puInk[tierOf(round, 'pu')]]);
    if (has(round, 'eb') && round.used <= RULES.earlyRows[tierOf(round, 'eb')]) solve.push(['Early Bird', 0, RULES.earlyInk]);
    if (has(round, 'hs')) solve.push(['Hot Streak', 0, Math.min(streak * RULES.streakStep, RULES.streakCap[tierOf(round, 'hs')])]);
    add('Letters in place', round.letterXp, 0);
    solve.forEach(l => add(...l));
    if (round.extra) {
      const cut = n => Math.ceil(n / 2) - n, sum = i => solve.reduce((t, l) => t + l[i], 0);
      add('Last Chance, half pay', cut(sum(1)), cut(sum(2)));
    }
    add(`${TIER_NAMES[round.tier]} word`, RULES.tierXp[round.tier], 0);
    const left = Math.max(0, round.limit - round.used);
    add('Rows left over', RULES.unusedXp * left, 0);
    if (gets(round, 'ss')) add('Short and Sweet', RULES.shortXp * left, 0);
    if (gets(round, 'ec')) add('Extra Credit', RULES.creditXp, 0);
    if (gets(round, 'ir')) add('Ink Refill', 0, RULES.refillInk);
    if (round.twists.length) add('Boss word', RULES.bossXp, RULES.bossInk);
    if (has(round, 'jd')) add('Junk Dealer', 0, round.removed.length * RULES.junk[tierOf(round, 'jd')]);
  }
  return { lines, xp: lines.reduce((t, l) => t + l[1], 0), ink: lines.reduce((t, l) => t + l[2], 0) };
}

// ---------- progress ----------
const newProgress = () => ({ level: 1, xp: 0, ink: 0, stars: 0, owned: [], upgraded: [], equipped: [], streak: 0, recent: [], looks: [], records: newRecords(), issue: 1, perks: [], kept: '' });   // records.js; the last three: reissue.js
// Each issue makes the levels longer, up to issue 5. Stars always cost the same.
const xpNeeded = progress => progress.level < MAX_LEVEL ? Math.round(RULES.levelXp[progress.level - 1] * (1 + RULES.issueXp * (Math.min(progress.issue, 5) - 1))) : RULES.starXp;

// Pays a finished round once. The result stays on the round for the page to show.
function finishRound(progress, round) {
  if (!isOver(round) || round.result) return;
  const pay = payout(round, progress.streak, progress.ink), levels = [];
  let stars = 0;
  progress.xp += pay.xp; progress.ink += pay.ink;
  while (progress.xp >= xpNeeded(progress)) {
    progress.xp -= xpNeeded(progress);
    if (progress.level < MAX_LEVEL) {
      progress.level++; levels.push(progress.level);
      const s = SKILLS[progress.level - 2];
      if (!progress.owned.includes(s.id)) progress.ink += s.price;   // pays for the skill this level unlocks
    } else { progress.stars++; stars++; progress.ink += RULES.starInk; }
  }
  progress.streak = round.phase === 'solved' && (has(round, 'hs') || round.off.includes('hs')) ? progress.streak + 1 : 0;
  progress.recent = [...progress.recent, round.answer].slice(-RULES.noRepeat);
  round.result = { ...pay, levels, stars };
}

// What the shop button of a skill does now: 'locked', 'buy', 'upgrade' or 'done'
function shopState(progress, id) {
  const s = skillOf(id);
  if (!progress.owned.includes(id)) return progress.level < s.level ? 'locked' : 'buy';
  return s.up && !progress.upgraded.includes(id) ? 'upgrade' : 'done';
}
function buy(progress, id) {
  const state = shopState(progress, id), price = skillOf(id).price;
  if ((state !== 'buy' && state !== 'upgrade') || progress.ink < price) return false;
  progress.ink -= price;
  if (state === 'upgrade') progress.upgraded.push(id);
  else { progress.owned.push(id); if (!whyNotEquip(progress, id)) progress.equipped.push(id); }
  return true;
}
function whyNotEquip(progress, id) {
  if (!progress.owned.includes(id)) return 'Buy it first';
  if (progress.equipped.length >= RULES.slots) return 'All 3 slots are full';
  if (skillOf(id).kind === 'help' && progress.equipped.filter(x => skillOf(x).kind === 'help').length >= RULES.maxHelp) return 'Only 2 Help skills at a time';
  return '';
}
function toggleEquip(progress, id) {
  if (progress.equipped.includes(id)) progress.equipped = progress.equipped.filter(x => x !== id);
  else if (!whyNotEquip(progress, id)) progress.equipped.push(id);
  else return false;
  return true;
}

if (typeof module !== 'undefined') module.exports = {
  RULES, SKILLS, BONUSES, BOSSES, bossOf, strictMiss, MAX_LEVEL, TIER_NAMES, skillOf, bonusOf, LOOKS, ownsLook, buyLook, makeBook, scoreGuess, fitting, newRound, placeBet, guess, quit, quitCost, isOver, payout,
  knownSpots, lettersGiven, newProgress, xpNeeded, finishRound, shopState, buy, whyNotEquip, toggleEquip,
};
