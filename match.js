// A match: 5 words with a bonus to pick between them. Sits on top of rules.js. No page, no saving.
// Like a round, a match is a plain object, and its random picks come from its own seed.
'use strict';

// The boss is known from the start, so the player can prepare: bonuses and skills count.
function newMatch(seed, progress) {
  const match = { seed: seed >>> 0, words: [], bonuses: [], next: '', offer: [], rerolls: 0, twists: Array.from({ length: RULES.matchWords }, () => []), issue: 1, perks: [], allInk: 0, record: false };
  if (!progress) return match;
  Object.assign(match, { issue: progress.issue, perks: [...progress.perks] });
  const pool = shuffled(match, BOSSES.filter(b => progress.level <= (b.upTo || MAX_LEVEL) && (!b.off || progress.equipped.some(id => skillOf(id).kind === b.off)))).map(b => b.id);
  const count = match.issue >= 4 ? 2 : 1;   // there are always 2 to choose from
  match.twists[RULES.matchWords - 1] = pool.slice(0, count);
  if (match.issue >= 3) match.twists[2] = [...new Set([...pool.slice(count), ...pool])].slice(0, count);   // others than word 5, if there are enough
  if (match.perks.includes('start')) match.bonuses.push(shuffled(match, BONUSES.filter(b => b.lasts === 'match'))[0].id);
  return match;
}
const matchOver = match => match.words.length >= RULES.matchWords;

const twistsNext = match => match.twists[match.words.length] || [];   // of the word that is played now or next
const offersIn = match => RULES.offers + (match.perks.includes('wide') ? 1 : 0);

// The next word, with the lasting bonuses and the one that was picked for this word only. Null while a bonus is still to be picked.
function dealWord(book, progress, match, seed) {
  if (matchOver(match) || match.offer.length) return null;
  const round = newRound(book, progress, seed, [...match.bonuses.filter(id => bonusOf(id).lasts === 'match'), ...(match.next ? [match.next] : [])], twistsNext(match), match.issue >= 5 && !match.words.length ? 1 : 0);
  match.next = '';
  return round;
}

// Easy A makes no sense before a boss that is always hard
const canOffer = (progress, match) => BONUSES.filter(b => !match.bonuses.includes(b.id) && progress.level >= (b.from || 1)
  && !(b.id === 'ea' && twistsNext(match).includes('big'))).map(b => b.id);
const bonusesLeft = (progress, match) => shuffled(match, canOffer(progress, match));
const newInReroll = (progress, match) => Math.min(offersIn(match), canOffer(progress, match).filter(id => !match.offer.includes(id)).length);

// Pays a finished word once, then offers bonuses or closes the match.
function finishWord(progress, match, round) {
  if (!isOver(round) || round.result || matchOver(match)) return;
  finishRound(progress, round);
  match.words.push({ word: round.answer, how: round.phase, guesses: round.rows.length, xp: round.result.xp, ink: round.result.ink });
  const { records } = progress;
  countWord(records, round.phase, round.rows.length);
  if (round.phase === 'solved') for (const id of round.twists) countBoss(records, id);
  // Giving up earns no bonus, or skipping words would still pay
  if (!matchOver(match)) { if (round.phase !== 'quit') match.offer = bonusesLeft(progress, match).slice(0, offersIn(match)); }
  else closeMatch(progress, match);
  round.result.goals = checkGoals(progress, round);
}
function closeMatch(progress, match) {
  const { records } = progress;
  if (match.words.every(w => w.how === 'solved')) { match.allInk = RULES.allInk; progress.ink += match.allInk; records.perfect++; }
  const { xp } = matchPay(match);
  match.record = xp > records.bestMatch;
  records.bestMatch = Math.max(records.bestMatch, xp);
  records.matches++;
}

// Swaps the offer for bonuses that are not on it. Late in a match there may be fewer than 3 of those (newInReroll); then old ones fill it up.
const priceOf = (match, n) => RULES.rerollInk * (match.perks.includes('free') ? n - 1 : n);   // of the nth one
const rerollCost = match => priceOf(match, match.rerolls + 1);
function reroll(progress, match) {
  if (!match.offer.length || progress.ink < rerollCost(match) || !newInReroll(progress, match)) return false;
  progress.ink -= rerollCost(match);
  match.rerolls++;
  const left = bonusesLeft(progress, match), old = id => match.offer.includes(id);
  match.offer = [...left.filter(id => !old(id)), ...left.filter(old)].slice(0, offersIn(match));
  return true;
}

function pickBonus(progress, match, id) {
  if (!match.offer.includes(id)) return false;
  match.offer = [];
  match.bonuses.push(id);
  if (id === 'pm') progress.ink += RULES.pocketInk;
  if (bonusOf(id).lasts === 'word') match.next = id;
  return true;
}

// What the whole match paid: the words, and [label, XP, Ink] for the rest
function matchPay(match) {
  const more = [];
  if (match.bonuses.includes('pm')) more.push([bonusOf('pm').name, 0, RULES.pocketInk]);
  const spent = Array.from({ length: match.rerolls }, (_, i) => priceOf(match, i + 1)).reduce((t, n) => t + n, 0);
  if (spent) more.push(['Rerolls', 0, -spent]);
  if (match.allInk) more.push([`All ${RULES.matchWords} solved`, 0, match.allInk]);
  const sum = (k, i) => match.words.reduce((t, w) => t + w[k], 0) + more.reduce((t, l) => t + l[i], 0);
  return { more, xp: sum('xp', 1), ink: sum('ink', 2) };
}

if (typeof module !== 'undefined') module.exports = { newMatch, twistsNext, offersIn, newInReroll, reroll, rerollCost, matchOver, dealWord, finishWord, pickBonus, matchPay };
