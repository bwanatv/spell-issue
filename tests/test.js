// Run: node tests/test.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
// Load the files the way the page does: one after the other, sharing their names
const names = 'WORDS GUESSES RULES SKILLS skillOf makeBook scoreGuess fitting newRound placeBet guess quit isOver payout knownSpots lettersGiven newProgress xpNeeded finishRound shopState buy whyNotEquip toggleEquip readSave Save SAVE_KEY MAX_LEVEL BONUSES bonusOf newMatch matchOver dealWord finishWord pickBonus matchPay LOOKS ownsLook buyLook BOSSES bossOf strictMiss twistsNext offersIn PERKS ISSUE_RULES reissueNeeds canReissue perksLeft startAgain reissue newInReroll reroll rerollCost GOALS goalOf checkGoals countWord newRecords fastest SAVE_VERSION MAX_BACKUP isNewer readBackup today backupName EARLIER sealed';
const G = vm.runInThisContext('((module) => {' + ['words.js', 'guesses.js', 'rules.js', 'records.js', 'match.js', 'reissue.js', 'save.js'].map(read).join('\n')
  + `\nreturn { ${names.split(' ').join(', ')} }; })()`);
const { RULES, SKILLS } = G, book = G.makeBook(G.WORDS, G.GUESSES);
let count = 0;
const test = (name, fn) => { try { fn(); count++; } catch (e) { console.error('FAILED:', name); throw e; } };

const player = (equipped, upgraded = [], extra = {}) => ({ ...G.newProgress(), level: 15, owned: [...equipped], equipped, upgraded, ...extra });
// A round with a chosen answer. Skills open on that answer.
function roundFor(answer, equipped = [], upgraded = [], bet = false, seed = 1) {
  const r = G.newRound(book, player(['dn', ...equipped.filter(x => x !== 'dn')], upgraded), seed);
  if (!equipped.includes('dn')) r.skills = r.skills.filter(x => x !== 'dn');
  r.answer = answer; r.tier = 0;
  G.placeBet(book, r, bet);
  return r;
}
const play = (r, ...words) => { for (const w of words) assert.equal(G.guess(book, r, w), 'ok', w); return r; };

test('words', () => {
  const all = Object.values(G.WORDS).flat();
  assert.equal(new Set(all).size, all.length);
  const ok = new Set(G.GUESSES);
  for (const w of all) assert(/^[a-z]{5}$/.test(w) && ok.has(w), w);
});

// Slurs and rude words that are in the original word list (ENABLE), as hashes, so they aren't written out here. They come back when that list is downloaded again.
test('no slurs or rude words in the word lists', () => {
  const hash = w => require('crypto').createHash('sha256').update('spell issue ' + w).digest('hex').slice(0, 12);
  const unwanted = new Set(`
    0549bbcc34ee 08e442cf4b3f 092272dd8774 0caae4cf2377 1149d24461a1 162098dd090a 16c55922d690 1a3f4f9d53af 1df053f3d30d 251cfdd6426a 254d722e0f06 25eca34736b5
    2608f157d33a 2dea2f1c68a7 2fe7f817e28e 39e2f013006e 3d45665bd436 3e3ae4a74c9c 4168bd86419e 44d56e5a9655 4823c42f60c2 4999ce0701f5 4b222275879f 4ba30d04e52b
    4e96d443a6a8 4edfebee93a9 4f0fa5ba4e7b 4f780031b92b 529ca6ba8b0c 567a8de4aa3c 5aca7930e61e 5ae87cfbaf95 5c067e29b45c 61d66f09013b 6a1705628de6 6a61bdea647f
    6b4726f1e583 6dbb9ce11ea2 6eddd5bab21b 7252e1f02d99 72a2bf8c174c 72afda3cbfc2 778f80754cdd 79aea04cdeea 7aaf7e0b121e 7d62c12e63b2 7ff80b7d2e79 80b2352d35a6
    8404c41de39b 85bccccf37cf 88941257ed81 90971c8886dd 916ad7311a9f 91bf5573f73d 9535676d34c8 97a28827151a 97deeac19e78 9864454dc395 99617406bee8 a3809ca50255
    b26955349637 b7a74f788527 b7d1dc4f50a3 b944edec5943 bcf4960de674 beb6dda172d8 c198915b8cfd c1cd4e1e2d1a c7f000dbecea c86e0bc0293d d3bce1cbf96d d3cc8ec20e63
    d833086c49bf db02d66cc206 dd1717d90496 dddfbb6880f9 e0cdaf205029 e44d031b3c76 e5367a5aa51e ed01affb6501 f4d699bad3d6 f4d6a68dc6d6 fa0214745759 fdcb3ce3e1d1
    feb6629d50e0 531a771c082d 2782e3b2a8ae c21f137dabd4 2bf439533490 173b0b3dd8b5 886864d04ee6
  `.trim().split(/\s+/));
  assert.equal(unwanted.size, 91);
  assert.deepEqual([...new Set([...G.GUESSES, ...Object.values(G.WORDS).flat()])].filter(w => unwanted.has(hash(w))), []);
});

test('every skill, bonus and boss has its sticker', () => {
  const ids = [...[...SKILLS, ...G.BONUSES, ...G.BOSSES].map(x => x.id), ...[...G.GOALS, ...G.PERKS].map(g => g.art)];
  for (const id of [...ids, 'ink', 'crown', 'reroll', 'happy', 'sad', 'trophy', 'sleep']) assert(fs.existsSync(path.join(root, 'art', id + '.webp')), id);
});

test('marks with double letters', () => {
  assert.deepEqual([...G.scoreGuess('allay', 'llama')], ['near', 'hit', 'near', 'near', 'no']);
  assert.deepEqual([...G.scoreGuess('geese', 'elude')], ['no', 'near', 'no', 'no', 'hit']);
});

test('the numbers match the simulator', () => {
  const src = read('sim/sim.js'), cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
  const { CFG, S, HELP, NO } = new Function(cut('const CFG = {', 'const NAME') + cut('const NO_UPGRADE', '// Computer players') + 'return { CFG, S: SKILLS, HELP, NO: NO_UPGRADE };')();
  for (const k of Object.keys(CFG)) if (k in RULES) assert.deepEqual(JSON.stringify(RULES[k]), JSON.stringify(CFG[k]), k);
  assert.deepEqual(SKILLS.map(s => [s.id, s.name, s.price, s.kind === 'help', !s.up]).join('|'),
    S.map(s => [s[0], s[1], CFG.tierPrice[s[2]], HELP.includes(s[0]), NO.has(s[0])]).join('|'));
});

test('plain pay', () => {
  // crane then crate then crown... answer crown: c,r green in crane (20), solve adds o,w,n (30)
  let r = play(roundFor('crown'), 'crane', 'crown');
  assert.equal(r.phase, 'solved');
  assert.deepEqual([G.payout(r, 0).xp, G.payout(r, 0).ink], [50 + 150 + 4 * 20, 10]);
  r = play(roundFor('crown'), 'aback', 'badge', 'fifth', 'jiffy', 'pupil', 'vivid');
  assert.equal(r.phase, 'missed');
  assert.deepEqual([G.payout(r, 0).xp, G.payout(r, 0).ink], [0, 4]);
  r = play(roundFor('crown'), 'crane'); G.quit(r);
  assert.deepEqual([12, 5, 3, 0].map(ink => [G.payout(r, 0, ink).xp, G.payout(r, 0, ink).ink].join()), ['20,-5', '20,-5', '20,-3', '20,0']);
});

test('bad guesses change nothing', () => {
  const r = play(roundFor('crown', ['ks']), 'crane'), before = JSON.stringify(r);
  assert.equal(G.guess(book, r, 'cra'), 'short');
  assert.equal(G.guess(book, r, 'zzzzz'), r.removed.includes('z') ? 'removed' : 'unknown');
  assert.equal(G.guess(book, r, 'crane'), 'repeat');
  assert.equal(G.guess(book, r, r.removed[0] + 'aaaa'), 'removed');
  assert.equal(JSON.stringify(r), before);
});

test('pay skills', () => {
  let r = play(roundFor('crown', ['gt']), 'crane', 'crown');
  assert.equal(r.letterXp, 2 * 20 + 3 * 10);
  r = play(roundFor('crown', ['eb', 'hs', 'pu'], ['hs']), 'crane', 'crown');
  assert.deepEqual([G.payout(r, 3).xp, G.payout(r, 3).ink], [50 + 150 + 75 + 80, 10 + 10 + 6 + 5]);
  assert.equal(G.payout(r, 50).ink, 10 + 10 + 16 + 5);
  r = roundFor('crown', ['pu', 'ks']); play(r, 'crown');
  assert.equal(G.payout(r, 0).ink, 10, 'Purist needs no Help skill');
  r = roundFor('crown', ['gs'], ['gs']); play(r, 'crown');
  assert.equal(r.letterXp, 50 + 40);
});

test('Double or Nothing', () => {
  let r = play(roundFor('crown', ['dn'], [], true), 'crane', 'crown');
  assert.deepEqual([G.payout(r, 0).xp, G.payout(r, 0).ink], [50 + 300 + 3 * 20, 20]);
  r = play(roundFor('crown', ['dn', 'fm', 'lc'], [], true), 'crane', 'badge', 'fifth', 'jiffy', 'pupil');
  assert.equal(r.phase, 'missed');
  assert.deepEqual([G.payout(r, 0).xp, G.payout(r, 0).ink], [0, 2]);
  r = play(roundFor('crown', ['dn', 'fm'], [], false), 'fifth');
  assert.deepEqual([r.used, r.limit], [0, 6], 'no bet keeps Free Miss');
});

test('Free Miss and Last Chance', () => {
  let r = play(roundFor('crown', ['fm']), 'fifth', 'vivid');
  assert.deepEqual([r.used, r.freeUsed], [1, 1]);
  r = play(roundFor('fight', ['lc']), 'light', 'might', 'night', 'right', 'sight', 'tight');
  assert.deepEqual([r.phase, r.limit], ['play', 7]);
  play(r, 'fight');
  assert.deepEqual([G.payout(r, 0).xp, G.payout(r, 0).ink], [50 + 75, 5]);
  r = play(roundFor('fight', ['lc']), 'light', 'might', 'night', 'right', 'sight', 'tight', 'eight');
  assert.equal(r.phase, 'missed');
});

test('Junk Dealer, streak, quitting a bet, damaged rounds', () => {
  let r = roundFor('crown', ['ks', 'jd'], ['jd']); play(r, 'crown');
  assert.equal(G.payout(r, 0).ink, 10 + 2 * 3);
  const p = player(['hs'], [], { streak: 2 });
  r = play(roundFor('crown', ['hs']), 'crown'); G.finishRound(p, r); assert.equal(p.streak, 3);
  r = roundFor('crown', ['hs']); G.quit(r); G.finishRound(p, r); assert.equal(p.streak, 0);
  r = play(roundFor('crown', ['dn'], [], true), 'crane'); G.quit(r);
  assert.deepEqual([G.payout(r, 0, 9).xp, G.payout(r, 0, 9).ink], [0, -5]);
  const save = round => G.readSave(JSON.stringify({ progress: G.newProgress(), round }), book).round;
  r = roundFor('crown');
  assert(save(r)); assert.equal(save({ ...r, named: 5 }), null); assert.equal(save({ ...r, limit: 1e99 }), null); assert.equal(save({ ...r, limit: 5000 }), null);
  assert.equal(save({ ...r, phase: 'solved', result: { lines: [], levels: [99] } }), null);
});

test('levels, gifts, stars', () => {
  const p = G.newProgress(); p.xp = 399;
  const r = play(roundFor('crown'), 'crown'); G.finishRound(p, r);
  assert.deepEqual([p.level, p.ink, p.xp], [2, 10 + 30, 399 + 300 - 400]);
  G.finishRound(p, r);
  assert.equal(p.recent.length, 1, 'paid only once');
  assert(G.buy(p, 'ks') && p.equipped.includes('ks') && p.ink === 10);
  assert(!G.buy(p, 'ks') && !G.buy(p, 'gs'));
  const m = player([], [], { xp: 2950 }); G.finishRound(m, play(roundFor('crown'), 'crown'));
  assert.deepEqual([m.stars, m.ink, m.xp], [1, 35, 250]);
});

test('giving up never takes Ink below zero or out of a level-up gift', () => {
  const p = G.newProgress(); p.ink = 3; p.xp = 390;
  const r = play(roundFor('crown'), 'crane'); G.quit(r); G.finishRound(p, r); G.finishRound(p, r);
  assert.deepEqual([p.level, p.ink, r.result.ink], [2, 30, -3]);
});

// A round with a chosen answer and bonuses
function bonusRound(answer, bonuses, equipped = [], bet = false) {
  const r = roundFor(answer, ['dn']); r.phase = 'bet'; r.skills = equipped; r.bonuses = bonuses;
  G.placeBet(book, r, bet);
  return r;
}
test('each bonus', () => {
  const paid = (r) => { const p = G.payout(r, 0, 0); return [p.xp, p.ink]; };
  assert.deepEqual(paid(play(bonusRound('crown', []), 'crane', 'crown')), [50 + 150 + 80, 10]);
  assert.deepEqual(paid(play(bonusRound('crown', ['ec']), 'crane', 'crown')), [50 + 150 + 80 + 25, 10]);
  assert.deepEqual(paid(play(bonusRound('crown', ['nh']), 'crane', 'crown')), [75 + 150 + 80, 10]);
  assert.deepEqual(paid(play(bonusRound('crown', ['ss']), 'crane', 'crown')), [50 + 150 + 120, 10]);
  assert.deepEqual(paid(play(bonusRound('crown', ['ir']), 'crane', 'crown')), [50 + 150 + 80, 13]);
  assert.equal(bonusRound('crown', ['er']).removed.length, 1);
  assert.equal(bonusRound('crown', ['er'], ['ks']).removed.length, 3);
  assert.deepEqual([bonusRound('crown', ['sd']).limit, bonusRound('crown', ['sd'], ['dn'], true).limit, bonusRound('crown', [], ['dn'], true).limit], [7, 6, 5]);
  assert.deepEqual(paid(play(bonusRound('crown', ['ec', 'ir', 'ss']), 'aback', 'badge', 'fifth', 'jiffy', 'pupil', 'vivid')), [0, 4], 'a miss gets no solve bonus');
  for (let i = 0, seen = false; !seen; i++) { assert(i < 200, 'Easy A never offered'); const q = G.newMatch(i), w = play(roundFor('crown'), 'crown'); G.finishWord(player([]), q, w); seen = q.offer.includes('ea'); }
  for (let s = 0; s < 40; s++) assert.equal(G.newRound(book, player([]), s * 99991, ['ea']).tier, 0);
  const n = [RULES.creditXp, RULES.neatXp, RULES.shortXp, RULES.refillInk, RULES.eraser, RULES.draftRows, null, RULES.pocketInk];
  G.BONUSES.forEach((b, i) => { if (n[i] !== null) assert(b.text.includes(` ${n[i]} `), b.text); });
});

test('a match', () => {
  const p = G.newProgress(), m = G.newMatch(3), end = (r, how) => { if (how === 'quit') G.quit(r); else play(r, r.answer); G.finishWord(p, m, r); };
  let r = G.dealWord(book, p, m, 1); end(r);
  assert.equal(m.offer.length, 3); assert.equal(new Set(m.offer).size, 3);
  assert(!m.offer.includes('ea'), 'Easy A only from level 4');
  const once = JSON.stringify([p, m]); G.finishWord(p, m, r); assert.equal(JSON.stringify([p, m]), once, 'paid only once');
  assert.equal(G.dealWord(book, p, m, 2), null, 'first pick a bonus');
  assert(!G.pickBonus(p, m, G.BONUSES.find(b => !m.offer.includes(b.id)).id));
  m.offer = ['sd', 'ir', 'pm']; assert(G.pickBonus(p, m, 'sd')); assert(!G.pickBonus(p, m, 'ir'), 'only one');
  r = G.dealWord(book, p, m, 2); assert.deepEqual([r.bonuses.join(), r.limit], ['sd', 7]); end(r);
  assert(!m.offer.includes('sd'), 'not offered twice');
  m.offer = ['ir', 'pm', 'ec']; G.pickBonus(p, m, 'ir');
  r = G.dealWord(book, p, m, 3); assert.deepEqual([r.bonuses.join(), r.limit], ['ir', 6], 'Second Draft is used up'); end(r);
  const ink = p.ink; m.offer = ['pm', 'ec', 'nh']; G.pickBonus(p, m, 'pm'); assert.equal(p.ink, ink + 8);
  r = G.dealWord(book, p, m, 4); end(r); m.offer = ['ec', 'nh', 'ss']; G.pickBonus(p, m, 'ec');
  r = G.dealWord(book, p, m, 5); assert.equal(r.bonuses.join(), 'ir,ec');
  const before = p.ink; end(r);
  const gifts = r.result.levels.reduce((t, l) => t + SKILLS[l - 2].price, 0);
  assert.equal(p.ink, before + 13 + gifts + RULES.allInk);
  assert(G.matchOver(m) && !m.offer.length && m.record && p.records.matches === 1 && p.records.perfect === 1);
  const pay = G.matchPay(m);
  assert.deepEqual([pay.xp, pay.ink], [p.records.bestMatch, 10 + 10 + 13 + 13 + 13 + 8 + 15]);
  assert.equal(G.dealWord(book, p, m, 6), null);
  const q = G.newMatch(4); r = G.dealWord(book, p, q, 7); G.quit(r); G.finishWord(p, q, r);
  assert.deepEqual([q.offer.length, q.words[0].how], [0, 'quit'], 'no bonus after giving up');
  assert(G.dealWord(book, p, q, 8));
});

// The last word of a match with this boss
function bossRound(boss, equipped = [], bonuses = []) {
  const p = player(equipped, equipped.filter(id => G.skillOf(id).up)), m = G.newMatch(1);
  m.twists[4] = [boss].flat(); m.bonuses = bonuses; m.words = Array(4).fill({ word: 'crown', how: 'solved', guesses: 2, xp: 0, ink: 0 });
  return { p, m, r: G.dealWord(book, p, m, 5) };
}
test('the boss word', () => {
  for (const b of G.BOSSES) for (const equipped of [[], ['ks', 'hs']]) {
    const { p, m, r } = bossRound(b.id, equipped); play(r, r.answer); G.finishWord(p, m, r);
    assert.deepEqual(r.result.lines.find(l => l[0] === 'Boss word'), ['Boss word', 75, 5], b.id);
    assert(G.readSave(JSON.stringify({ progress: p, round: r, match: m }), book).match, `${b.id} can be saved`);
  }
  const { r: miss } = bossRound('big'); G.quit(miss); assert.deepEqual(G.payout(miss, 0, 9).lines.map(l => l[0]), ['Gave up']);
  assert.deepEqual([bossRound('short').r.limit, bossRound('short', [], ['ec']).r.limit, bossRound('big').r.tier], [5, 5, 2]);
  const bet = bossRound('short', ['dn']); G.placeBet(book, bet.r, true); assert.equal(bet.r.limit, 4);
  const won = G.payout(play(JSON.parse(JSON.stringify(bet.r)), bet.r.answer), 0).lines.find(l => l[0] === 'Boss word'); assert.deepEqual(won, ['Boss word', 75, 5], 'a bet does not double it');
  const late = bossRound('big', ['lc']).r; play(late, late.answer); late.extra = true; assert.deepEqual(G.payout(late, 0).lines.find(l => l[0] === 'Boss word'), ['Boss word', 75, 5], 'Last Chance does not halve it');
  assert(G.readSave(JSON.stringify({ progress: bet.p, round: bet.r, match: bet.m }), book).round, 'a boss with a bet can be saved');
  let { r } = bossRound('closed', ['ks', 'hs', 'pu']);
  assert.deepEqual([r.skills.join(), r.upgraded.join(), r.off.join(), r.removed.length], ['hs,pu', 'hs,pu', 'ks', 0]);
  const unpaid = bossRound('unpaid', ['ks', 'dn', 'hs']); r = unpaid.r;
  assert.deepEqual([r.phase, r.skills.join(), r.off.join()], ['play', 'ks', 'dn,hs'], 'no bet when Pay skills are off');
  unpaid.p.streak = 3; play(r, r.answer); G.finishWord(unpaid.p, unpaid.m, r); assert.equal(unpaid.p.streak, 4, 'a switched off Hot Streak goes on');
  assert(!r.result.lines.some(l => l[0] === 'Hot Streak'));
  // Which boss can come
  const bosses = p => new Set(Array.from({ length: 200 }, (_, i) => G.newMatch(i * 7919, p).twists[4][0]));
  assert.deepEqual([...bosses(G.newProgress())].sort(), ['big', 'short', 'strict']);
  assert.deepEqual([...bosses(player(['ks']))].sort(), ['closed', 'short', 'strict']);
  assert.deepEqual([...bosses(player(['gs']))].sort(), ['short', 'strict', 'unpaid']);
  for (let i = 0; i < 60; i++) {   // Easy A is not offered before a boss that is always hard
    const m = G.newMatch(i), p = player([]); m.twists[4] = ['big']; m.words = Array(3).fill({ word: 'crown', how: 'solved', guesses: 2, xp: 0, ink: 0 });
    G.finishWord(p, m, play(roundFor('crown'), 'crown')); p.ink = 999; assert(!m.offer.includes('ea')); G.reroll(p, m); assert(!m.offer.includes('ea') && m.offer.length === 3);
  }
});

test('Strict Teacher', () => {
  const r = roundFor('llama'); r.twists = ['strict'];
  play(r, 'allay');   // near hit near near no
  assert.equal(G.strictMiss(r, 'crown'), 'L has to stay in spot 2');
  assert.equal(G.strictMiss(r, 'slimy'), 'Use the letter A twice');
  const before = JSON.stringify(r);
  assert.equal(G.guess(book, r, 'slimy'), 'strict'); assert.equal(JSON.stringify(r), before);
  assert.equal(G.strictMiss(r, 'llama'), ''); play(r, 'llama');
  const calm = play(roundFor('llama'), 'allay'); assert.equal(G.guess(book, calm, 'crown'), 'ok', 'only with this boss');
});

test('rerolling the bonuses', () => {
  const p = player([]), m = G.newMatch(3), end = () => G.finishWord(p, m, play(roundFor('crown'), 'crown'));
  end(); p.ink = 14; assert.equal(G.newInReroll(p, m), 3); const first = [...m.offer];
  assert(G.reroll(p, m)); assert.deepEqual([p.ink, m.rerolls, m.offer.length, m.offer.some(id => first.includes(id))], [9, 1, 3, false]);
  const now = m.offer.join(); assert(!G.reroll(p, m), 'the second one costs 10'); assert.deepEqual([p.ink, m.offer.join()], [9, now]);
  p.ink = 10; assert(G.reroll(p, m) && p.ink === 0);
  assert.deepEqual(G.matchPay(m).more.find(l => l[0] === 'Rerolls'), ['Rerolls', 0, -15]);
  G.pickBonus(p, m, m.offer[0]); p.ink = 99; assert(!G.reroll(p, m) && p.ink === 99, 'nothing to reroll');
  for (let s = 0; s < 50; s++) {   // the smallest choice: level 1, 3 bonuses taken
    const q = G.newMatch(s), low = G.newProgress(); q.words = Array(3).fill({ word: 'crown', how: 'solved', guesses: 2, xp: 0, ink: 0 }); q.bonuses = ['ec', 'nh', 'ss'];
    low.xp = -999; G.finishWord(low, q, play(roundFor('crown'), 'crown')); const old = [...q.offer]; low.ink = 9; assert.equal(G.newInReroll(low, q), 1); assert(G.reroll(low, q));
    assert(new Set(q.offer).size === 3 && q.offer.some(id => !old.includes(id)) && !q.offer.some(id => q.bonuses.includes(id)));
  }
});

test('saving a match', () => {
  const mem = {}, storage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const s = new G.Save(storage, book), put = o => { mem[G.SAVE_KEY] = JSON.stringify({ progress: s.progress, round: s.round, match: s.match, ...o }); return new G.Save(storage, book); };
  s.match = G.newMatch(1); s.round = G.dealWord(book, s.progress, s.match, 1);
  const playing = JSON.parse(JSON.stringify(s.round));
  let t = put({}); assert.equal(JSON.stringify([t.round, t.match]), JSON.stringify([s.round, s.match]));
  const bare = r => { const o = JSON.parse(JSON.stringify(r)); delete o.twists; delete o.less; delete o.off; return o; }, bareMatch = { ...s.match }; for (const k of ['twists', 'issue', 'perks', 'rerolls']) delete bareMatch[k];
  t = put({ round: bare(playing), match: bareMatch }); assert.equal(JSON.stringify([t.round.answer, t.round.twists, t.round.off, t.match.twists.flat()]), JSON.stringify([playing.answer, [], [], []]), 'a word in play from before the boss');
  play(t.round, t.round.answer); G.finishWord(t.progress, t.match, t.round); assert.equal(t.round.result.ink, 10);
  const waiting = G.newRound(book, player(['dn']), 4); t = put({ round: bare(waiting), match: bareMatch }); assert.deepEqual([t.round.answer, t.round.phase], [waiting.answer, 'bet']);
  const old = { ...playing }; delete old.bonuses; delete old.twists;
  t = put({ round: old, match: undefined }); assert.deepEqual([t.round.answer, t.round.bonuses.length, t.match.words.length], [playing.answer, 0, 0], 'a save from before matches plays on');
  // The version before Reissue: one boss, by name
  { const b = bossRound('short', ['ks']), r = JSON.parse(JSON.stringify(b.r)), m = JSON.parse(JSON.stringify(b.m)), p = JSON.parse(JSON.stringify(b.p));
    delete r.twists; delete r.less; r.boss = 'short'; for (const k of ['twists', 'issue', 'perks']) delete m[k]; m.boss = 'short'; for (const k of ['issue', 'perks', 'kept']) delete p[k];
    const u = G.readSave(JSON.stringify({ progress: p, round: r, match: m }), book);
    assert.deepEqual([u.round.answer, u.round.twists.join(), u.round.limit, u.round.boss, u.match.words.length, u.match.twists[4].join(), u.match.boss, u.progress.issue, u.progress.level], [b.r.answer, 'short', 5, undefined, 4, 'short', undefined, 1, 15]);
    play(u.round, u.round.answer); G.finishWord(u.progress, u.match, u.round); assert.equal(u.progress.records.bosses.short, 1); assert(G.matchOver(u.match)); }
  play(s.round, s.round.answer); G.finishWord(s.progress, s.match, s.round);
  t = put({}); assert.equal(t.match.offer.join(), s.match.offer.join(), 'the offer survives a reload');
  const oldRound = { ...s.round }, oldMatch = { ...s.match }; for (const k of ['twists', 'less', 'off']) delete oldRound[k]; for (const k of ['twists', 'issue', 'perks', 'rerolls']) delete oldMatch[k];
  t = put({ round: oldRound, match: oldMatch }); assert.deepEqual([t.match.words.length, t.match.twists.length, t.match.rerolls, t.round.off.length], [1, 5, 0, 0], 'a save from before the boss plays on');
  assert(G.reroll({ ...s.progress, ink: 9 }, t.match) && G.pickBonus(s.progress, t.match, t.match.offer[0]) && G.dealWord(book, s.progress, t.match, 1));
  for (const bad of [{ twists: [['xx'], [], [], [], []] }, { twists: 5 }, { twists: [] }, { perks: 1 }, { issue: 'a' }, { rerolls: -1 }, { rerolls: 'a' }]) assert.equal(put({ match: { ...s.match, ...bad } }).match, null, JSON.stringify(bad));
  for (const bad of [{ twists: ['xx'] }, { twists: 'big' }, { less: 9 }, { off: 'ks' }, { off: ['xx'] }]) assert.equal(put({ round: { ...playing, ...bad } }).round, null, JSON.stringify(bad));
  t = put({ match: undefined }); assert.deepEqual([t.round, t.match], [null, null], 'a paid word without its match is dropped');
  t = put({ round: playing }); assert.equal(t.match.words.length, 0, 'a word in play with an open offer');
  t = put({ match: { ...s.match, offer: ['xx'] } }); assert.equal(t.match, null);
  t = put({ match: { ...s.match, words: [{ word: 'crown' }] } }); assert.equal(t.match, null);
});

test('records and goals', () => {
  const p = G.newProgress(), rec = p.records, word = (r, how, m = G.newMatch(1)) => { if (how === 'quit') G.quit(r); else play(r, ...how); G.finishWord(p, m, r); return r.result.goals; };
  assert.deepEqual(word(roundFor('crown'), ['crane', 'crown']), ['first', 'quick', 'two']);
  assert.deepEqual(word(roundFor('crown'), ['crane', 'aback', 'fight', 'crown']), []);
  assert.deepEqual(word(roundFor('crown'), ['crane', 'aback', 'fight', 'badge', 'jiffy', 'crown']), ['three', 'last'], 'the last row');
  assert.deepEqual([p.level, p.xp, p.ink], [2, 3 * (50 + 150) + 80 + 40 - 400, 3 * 10 + 30], 'goals pay nothing');
  word(roundFor('crown'), 'quit');
  assert.deepEqual([rec.played, rec.solved, rec.run, rec.bestRun, rec.guesses.join(), G.fastest(rec)], [4, 3, 0, 3, '0,1,0,1,0,1,0', 2]);
  const hard = roundFor('crown'); hard.tier = 2; assert.deepEqual(word(hard, ['crown']), ['alone']);
  const lazy = roundFor('crown', ['ks']); lazy.tier = 2; G.quit(lazy); assert.deepEqual(word(lazy, 'quit'), []);
  assert.deepEqual(word(roundFor('crown', ['dn'], [], true), ['crown']), ['bet']);
  for (const b of G.BOSSES) { const { m, r } = bossRound(b.id); m.words = m.words.map(w => ({ ...w, how: 'missed' })); play(r, r.answer); G.finishWord(p, m, r); }
  assert(['boss', 'page', 'bosses'].every(id => rec.goals.includes(id)) && !rec.goals.includes('clean'));
  assert.equal(new Set(rec.goals).size, rec.goals.length); assert.equal(new Set(G.GOALS.map(g => g.id)).size, G.GOALS.length);
  p.ink = 100; G.buyLook(p, 'chalk'); assert.deepEqual(G.checkGoals(p), ['look']); assert.deepEqual(G.checkGoals(p), []);
  p.owned = SKILLS.map(s => s.id); p.stars = 1; rec.bestMatch = 2000; assert.deepEqual(G.checkGoals(p), ['big', 'set', 'star']);
  for (const g of G.GOALS) assert(g.when || g.have(p) >= 0, g.id);

  const read = progress => G.readSave(JSON.stringify({ progress, round: null }), book).progress.records;
  assert.deepEqual(read(p), rec, 'saved and read');
  const hurt = read({ ...p, records: { played: -1, solved: 'x', guesses: [1, null, 2], bosses: { short: 2, x: 3, big: -1 }, goals: ['quick', 'nope', 'quick'], unseen: ['last'] } });
  assert.deepEqual([hurt.played, hurt.solved, hurt.guesses.join(), JSON.stringify(hurt.bosses), hurt.goals.slice(0, 1).join()], [0, 0, '1,0,2,0,0,0,0', '{"short":2}', 'quick']);
  assert.deepEqual([read({ ...p, records: 5, played: undefined }).played, read({ ...p, records: [] }).solved], [0, 0]);
  // From before there were records: 3 words into the first match
  const old = { ...G.newProgress(), records: undefined, played: 3, solved: 2, matches: 0, bestMatch: 0 }, m = G.newMatch(1);
  m.words = [['crown', 'missed', 6], ['crane', 'solved', 5], ['fight', 'solved', 3]].map(([w, how, guesses]) => ({ word: w, how, guesses, xp: 1, ink: 1 }));
  const was = G.readSave(JSON.stringify({ progress: old, round: roundFor('crown'), match: m }), book).progress.records;
  assert.deepEqual([was.played, was.solved, was.run, was.guesses.join(), was.goals.join()], [3, 2, 2, '0,0,1,0,1,0,0', 'first,quick']);

  const s = new G.Save(null, book); s.progress = p; s.startOver();
  assert.deepEqual([s.progress.level, s.progress.records.goals.length], [1, rec.goals.length], 'they survive starting over');
});

test('Reissue', () => {
  const ids = SKILLS.map(s => s.id), ups = SKILLS.filter(s => s.up).map(s => s.id);
  const full = (extra = {}) => ({ ...G.newProgress(), level: 15, xp: 9, ink: 700, stars: 2, owned: [...ids], upgraded: [...ups], equipped: ['ks', 'gs'], looks: ['chalk'], recent: ['crown'], streak: 4, ...extra });
  const p = full(); p.records.solved = 88; assert(G.canReissue(p));
  for (const less of [{ level: 14 }, { owned: ids.slice(1) }, { upgraded: ups.slice(1) }, { ink: 499 }]) { assert(!G.canReissue(full(less))); assert.equal(G.reissue(full(less), 'wide', ''), null); }
  assert.equal(G.reissue(p, '', ''), null); assert.equal(G.reissue(p, 'nope', ''), null); assert.equal(G.reissue(p, 'keep', ''), null, 'which skill?');
  const before = JSON.stringify(p), two = G.reissue(p, 'wide', 'ks'); assert.equal(JSON.stringify(p), before);
  assert.deepEqual([two.issue, two.level, two.xp, two.ink, two.stars, two.streak, two.owned.length, two.upgraded.length, two.equipped.length, two.kept, two.looks.join(), two.recent.join(), two.records.solved, two.perks.join()], [2, 1, 0, 0, 2, 0, 0, 0, 0, '', 'chalk', 'crown', 88, 'wide']);
  assert.equal(G.reissue(full({ issue: 2, perks: ['wide'] }), 'wide', ''), null, 'not twice');
  // Keepsake and Old Notes
  let q = G.reissue(p, 'keep', 'dn'); assert.deepEqual([q.owned.join(), q.upgraded.join(), q.equipped.join(), G.shopState(q, 'dn'), G.shopState(q, 'ks')], ['dn', 'dn', 'dn', 'done', 'locked']);
  q = G.reissue(full({ issue: 2, perks: ['keep'], kept: 'dn' }), 'notes', 'ks'); assert.deepEqual([q.issue, q.level, q.ink, q.owned.join()], [3, 3, 30, 'ks']); assert(G.buy(q, 'gs') && q.ink === 0);
  q.level = 1; q.xp = 399; q.ink = 0; const up = play(roundFor('crown'), 'crown'); G.finishRound(q, up); assert.deepEqual([q.level, q.ink], [2, 10], 'no Ink for a skill that was kept');
  const last = full({ issue: 6, perks: G.PERKS.map(x => x.id), kept: 'to' }); assert.equal(G.reissue(last, 'wide', 'to'), null); q = G.reissue(last, '', 'to'); assert.deepEqual([q.issue, q.owned.join(), q.upgraded.length], [7, 'to', 0]);
  const mem = {}, s = new G.Save({ getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, book);
  G.checkGoals(q); s.progress = q; s.write(); assert.equal(JSON.stringify(G.readSave(mem[G.SAVE_KEY], book).progress), JSON.stringify(q), 'saved and read');
  s.progress.level = 9; s.startOver(); assert.deepEqual([s.progress.issue, s.progress.level, s.progress.owned.join(), s.progress.perks.length], [7, 3, 'to', 5], 'starting over keeps the issue and the perks');
  const hurt = G.readSave(JSON.stringify({ progress: { ...q, issue: -1, perks: ['wide', 'x', 'wide'], kept: 'zz' }, round: null }), book).progress; assert.deepEqual([hurt.issue, hurt.perks.join(), hurt.kept], [1, 'wide', '']);

  // What each issue adds
  const at = (issue, perks = [], extra = {}) => ({ ...player(['ks', 'gs']), issue, perks, ...extra });
  const shares = p => { const n = [0, 0, 0]; for (let i = 0; i < 600; i++) n[G.newRound(book, p, i * 99991).tier] += 1 / 600; return n; };
  assert(shares(at(1, [], { level: 1 }))[2] === 0 && shares(at(2, [], { level: 1 }))[2] > .05 && shares(at(2))[0] === 0);
  for (let i = 0; i < 100; i++) for (const p of [at(1), at(2), at(3), at(4), at(5), at(9), { ...at(4), equipped: [] }, { ...at(4), equipped: [], level: 1 }]) {
    const m = G.newMatch(i * 7919, p), n = m.twists.map(t => t.length).join(''), all = [m.twists[2], m.twists[4]];
    assert.equal(n, p.issue < 3 ? '00001' : p.issue < 4 ? '00101' : '00202'); all.forEach(t => assert.equal(new Set(t).size, t.length));
    if (p.issue === 3) assert.notEqual(m.twists[2][0], m.twists[4][0]);
    assert.equal(G.dealWord(book, p, m, i).limit, p.issue >= 5 ? 5 : 6);
  }
  assert.deepEqual([1, 2, 5, 9].map(issue => G.xpNeeded({ level: 1, issue })), [400, 440, 560, 560]); assert.equal(G.xpNeeded({ level: 15, issue: 5 }), 3000);
  const both = bossRound(['short', 'closed'], ['ks', 'hs']); assert.deepEqual([both.r.limit, both.r.off.join(), both.r.skills.join()], [5, 'ks', 'hs']);
  play(both.r, both.r.answer); G.finishWord(both.p, both.m, both.r); assert.deepEqual(both.r.result.lines.find(l => l[0] === 'Boss word'), ['Boss word', 75, 5], 'two twists pay as one'); assert.deepEqual({ ...both.p.records.bosses }, { short: 1, closed: 1 });
  assert.deepEqual([bossRound(['unpaid', 'closed'], ['ks', 'dn']).r.skills.length, bossRound(['unpaid', 'closed'], ['ks', 'dn']).r.phase], [0, 'play']);
  const first = at(5, ['start', 'sd']), fm = G.newMatch(1, first); first.equipped = first.owned = ['dn']; const bet = G.dealWord(book, first, fm, 1); G.placeBet(book, bet, true); assert.equal(bet.limit, 4); assert(G.readSave(JSON.stringify({ progress: first, round: bet, match: fm }), book).round);

  // The perks inside a match
  const end = (p, m) => G.finishWord(p, m, play(roundFor('crown'), 'crown'));
  const wide = at(1, ['wide']), wm = G.newMatch(3, wide); end(wide, wm); assert.equal(wm.offer.length, 4); wide.ink = 5; assert(G.reroll(wide, wm) && wm.offer.length === 4);
  const start = at(1, ['start']); for (let i = 0; i < 40; i++) { const m = G.newMatch(i, start); assert(m.bonuses.length === 1 && G.bonusOf(m.bonuses[0]).lasts === 'match'); assert.deepEqual(G.dealWord(book, start, m, i).bonuses, m.bonuses); end(start, m); assert(!m.offer.includes(m.bonuses[0])); }
  let none = 0;
  for (const perks of [[], ['wide'], ['start'], ['wide', 'start']]) for (const level of [1, 10, 15]) for (let i = 0; i < 60; i++) {   // never pay for the same bonuses
    const p = at(1, perks, { level, equipped: [] }), m = G.newMatch(i, p);
    for (let w = 0; w < 4; w++) {
      p.level = level; p.xp = 0; end(p, m); p.ink = 99; p.level = level;
      const old = [...m.offer], left = G.newInReroll(p, m), ok = G.reroll(p, m);
      assert.equal(ok, left > 0); assert(m.offer.length >= 3 && m.offer.length <= 3 + perks.includes('wide')); assert.equal(m.offer.filter(id => !old.includes(id)).length, left);
      if (!ok) { none++; assert.equal(p.ink, 99); }
      G.pickBonus(p, m, m.offer[0]);
    }
  }
  assert(none > 0);
  const free = at(1, ['free']), rm = G.newMatch(3, free); end(free, rm); free.ink = 5; assert.equal(G.rerollCost(rm), 0); assert(G.reroll(free, rm) && free.ink === 5); assert(!G.matchPay(rm).more.length); assert(G.reroll(free, rm) && free.ink === 0); assert(!G.reroll(free, rm)); assert.deepEqual(G.matchPay(rm).more, [['Rerolls', 0, -5]]);
});

test('themes', () => {
  const p = G.newProgress(); p.ink = 130;
  assert(!G.buyLook(p, 'sheet') && !G.buyLook(p, 'nope') && !G.buyLook(p, 'plan') && p.ink === 130);
  assert(G.buyLook(p, 'chalk') && !G.buyLook(p, 'chalk')); assert.deepEqual([p.ink, p.looks.join()], [30, 'chalk']);
  const read = looks => G.readSave(JSON.stringify({ progress: { ...p, looks }, round: null }), book).progress.looks.join();
  assert.deepEqual([read(['coin', 'chalk', 'x', 'chalk', 'sheet']), read(undefined), read('chalk')], ['chalk,coin', '', '']);
  const mem = {}, s = new G.Save({ getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, book);
  s.progress = p; s.startOver(); assert.deepEqual([s.progress.ink, s.progress.looks.join()], [0, 'chalk'], 'themes survive starting over');
});

test('every theme can be read, light and dark', () => {
  const css = read('style.css') + read('themes.css');
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((t, c, i) => t + c * [.2126, .7152, .0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const colors = start => { const at = css.indexOf(start); assert(at >= 0, start); return Object.fromEntries([...css.slice(at, css.indexOf('}', at)).matchAll(/--([\w-]+): (#[0-9a-f]{6});/gi)].map(m => [m[1], m[2]])); };
  const text = 'text/paper text/desk text/ink-wash muted/paper muted/desk muted/ink-wash ink-text/paper ink-text/ink-wash main-on/main main-on/main-over hit-on/hit near-on/near no-text/no key-text/key key-text/key-over red/paper red/desk red/ink-wash hit-text/paper hit-text/ink-wash hit-text/hit-wash pay/pay-wash pay/paper';
  const bad = [];
  let names = null;
  for (const { id } of G.LOOKS) for (const dark of [false, true]) {
    const c = colors(dark ? `[data-theme=dark] [data-look=${id}] {` : id === 'sheet' ? ':root, [data-look=sheet] {' : `[data-look=${id}] {`);
    names ??= Object.keys(c).filter(k => k !== 'frame').sort().join();
    assert.equal(Object.keys(c).filter(k => k !== 'frame').sort().join(), names, `${id}: a color is missing`);
    for (const [pair, least] of [...text.split(' ').map(x => [x, 4.5]), ['ink/paper', 3], ['ink/desk', 3], ['hit/paper', 3]]) {
      const [a, b] = pair.split('/'), r = contrast(c[a], c[b]);
      if (r < least) bad.push(`${id} ${dark ? 'dark' : 'light'} ${pair} ${r.toFixed(2)}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('slots', () => {
  const p = player([]); p.owned = SKILLS.map(s => s.id);
  assert(G.toggleEquip(p, 'ks') && G.toggleEquip(p, 'lp') && !G.toggleEquip(p, 'to') && G.toggleEquip(p, 'gs') && !G.toggleEquip(p, 'eb'));
  assert(G.toggleEquip(p, 'ks') && G.toggleEquip(p, 'to'));
});

test('saving', () => {
  const mem = {}, storage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const s = new G.Save(storage, book);
  s.progress.ink = 7; s.round = play(roundFor('crown', ['ks', 'lp']), 'badge'); s.write();
  const t = new G.Save(storage, book);
  assert.equal(JSON.stringify(t.round), JSON.stringify(s.round));
  for (const r of [s.round, t.round]) play(r, 'aback', 'cacao', 'crown');
  assert.equal(JSON.stringify(t.round), JSON.stringify(s.round), 'a reload changes no random pick');
  t.startOver();
  assert(mem[G.SAVE_KEY + '-before'].includes('"ink":7') && t.progress.ink === 0);
  mem[G.SAVE_KEY] = '{oops';
  assert.equal(new G.Save(storage, book).progress.level, 1);
  assert.equal(mem[G.SAVE_KEY + '-broken'], '{oops');
  mem[G.SAVE_KEY] = JSON.stringify({ progress: { level: 99, ink: -5, owned: ['ks', 'x'], equipped: ['ks', 'lp'] }, round: { answer: 'crown' } });
  const d = new G.Save(storage, book);
  assert.deepEqual([d.progress.level, d.progress.ink, d.progress.owned.length, d.progress.equipped.join(), d.round], [15, 0, 1, 'ks', null]);
  assert.equal(new G.Save(null, book).works, false);
});

// A browser's storage; `fail(key)` makes writing that key throw, as a full one does
function store(fail = () => false, blind = () => false) {   // `blind(key)`: reading it throws
  const mem = {};
  return { mem, getItem(k) { if (blind(k)) throw new Error('unreadable'); return mem[k] ?? null; }, setItem(k, v) { if (fail(k, v)) throw new Error('full'); mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
}
const KEY = G.SAVE_KEY, BEFORE = KEY + '-before';
const big = () => { const p = { ...player(['ks', 'gs']), stars: 2, ink: 300, looks: ['chalk'] }; G.checkGoals(p); return p; };
// A game with a word in play, one guess in
function game(storage, progress = big()) {
  const s = new G.Save(storage, book);
  s.progress = progress; s.match = G.newMatch(1, progress); s.round = G.dealWord(book, progress, s.match, 2);
  if (s.round.phase === 'bet') G.placeBet(book, s.round, false);
  G.guess(book, s.round, s.round.answer === 'crane' ? 'fight' : 'crane'); s.write();
  return s;
}
const state = s => JSON.stringify([s.progress, s.round, s.match]);

test('the version of a save', () => {
  const st = store(), s = game(st);
  assert.equal(JSON.parse(st.mem[KEY]).version, 1); assert.equal(G.SAVE_VERSION, 1);
  const old = JSON.parse(st.mem[KEY]); delete old.version; st.mem[KEY] = JSON.stringify(old);
  const t = new G.Save(st, book); assert.equal(state(t), state(s), 'a save from before there was a number'); assert(!t.newer);

  // Newer at open: not broken, never touched, whatever shape it has
  for (const future of [JSON.stringify({ version: 2, progress: s.progress, round: s.round, match: s.match }), '{"version":7,"everything":"else"}']) {
    const n = store(); n.mem[KEY] = future; n.mem[BEFORE] = st.mem[KEY];
    const u = new G.Save(n, book); assert(u.newer && u.works && !u.round);
    u.write(); assert.equal(u.startOver(), false); assert.equal(u.goBack(st.mem[KEY]), false); assert.equal(u.load(G.readSave(st.mem[KEY], book)), false); u.read(); u.write();
    assert.deepEqual([n.mem[KEY], n.mem[BEFORE], KEY + '-broken' in n.mem], [future, st.mem[KEY], false]);
    assert.equal(G.readSave(future, book), null); assert(G.isNewer(future));
  }
  // Newer arriving under a page that is running, with and without the storage event
  for (const event of [true, false]) {
    const n = store(), u = game(n), had = state(u), future = '{"version":2}';
    n.mem[KEY] = future;
    if (event) { u.read(); assert(u.newer); assert.equal(state(u), had, 'what is on the page stays'); }
    u.write(); assert(u.newer); assert.equal(u.startOver(), false); assert.equal(n.mem[KEY], future); assert(!(BEFORE in n.mem));
  }
  // A newer game set aside is not written over
  const n = store(), u = game(n); n.mem[BEFORE] = '{"version":2}';
  const had = state(u); assert.equal(u.earlier().length, 0); assert.equal(u.startOver(), false); assert.equal(u.load(G.readSave(st.mem[KEY], book)), false); assert.deepEqual([u.why, n.mem[BEFORE], state(u)], ['newer', '{"version":2}', had]);
});

test('edited numbers are capped, and quickly', () => {
  const huge = 1e300, started = Date.now();
  const read = o => G.readSave(JSON.stringify(o), book);
  const p = read({ progress: { level: huge, xp: huge, ink: huge, stars: huge, streak: huge, issue: huge, records: { played: huge, guesses: [huge], bosses: { short: huge } } } }).progress;
  assert.deepEqual([p.level, p.xp, p.ink, p.stars, p.streak, p.issue], [15, 2999, 1e6, 1e5, 1e5, 999]);
  assert.deepEqual([p.records.played, p.records.guesses[0], p.records.bosses.short], [1e7, 1e7, 1e7]);
  assert.equal(read({ progress: { level: 3, xp: 1e18, issue: 2 } }).progress.xp, G.xpNeeded({ level: 3, issue: 2 }) - 1);
  assert.equal(read({ progress: { level: 1, played: huge } }).progress.records.played, 1e7, 'from before there were records');
  const st = store(), s = game(st), m = { ...s.match, rerolls: huge };
  const t = read({ progress: s.progress, round: s.round, match: m });
  assert.equal(t.match.rerolls, 100); assert(G.matchPay(t.match).ink < 0);
  play(t.round, t.round.answer); G.finishWord(t.progress, t.match, t.round);
  const r = s.round, full = () => JSON.parse(JSON.stringify(r));
  const dropped = change => assert.equal(read({ progress: s.progress, round: { ...full(), ...change }, match: s.match }).round, null, JSON.stringify(change).slice(0, 60));
  dropped({ letterXp: 1e15 }); dropped({ used: -1e12 }); dropped({ used: 99 }); dropped({ rows: Array(5000).fill(r.rows[0]) });
  dropped({ removed: Array(100).fill('a') }); dropped({ gold: [9] }); dropped({ shown: ['x'.repeat(100), '', '', '', ''] }); dropped({ named: 'ab' }); dropped({ vowels: 1e9 });
  dropped({ notes: [{ id: 'ks', text: 'x'.repeat(5000) }] }); dropped({ bonuses: Array(1000).fill('ec') }); dropped({ rows: [{ word: 'crane', marks: ['a', 'b', 'c', 'd', 'e'] }] });
  const paid = { lines: [['Solved', 1, 1]], xp: 1, ink: 1, stars: 0, levels: [], goals: [] };
  for (const result of [{ ...paid, xp: huge }, { ...paid, stars: huge }, { ...paid, lines: [['x'.repeat(500), 1, 1]] }, { ...paid, lines: Array(500).fill(paid.lines[0]) }, { ...paid, levels: Array(500).fill(2) }, { ...paid, goals: Array(9999).fill('first') }])
    dropped({ phase: 'solved', result });
  for (const bad of [{ allInk: huge }, { issue: huge }, { offer: Array(1000).fill('ec') }, { words: [{ word: 'crown', how: 'solved', guesses: 1, xp: huge, ink: 0 }] }]) assert.deepEqual([...read({ progress: s.progress, round: r, match: { ...s.match, ...bad } }).match.twists.flat()], [], Object.keys(bad)[0] + ': a new match, without this one');
  assert(Date.now() - started < 2000);
});

test('a backup file', () => {
  const st = store(), s = game(st), file = s.backup('2026-12-29');
  assert.equal(G.backupName(s.progress, '2026-12-29'), 'spell-issue-level-15-2026-12-29.json');
  assert.equal(G.today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  const { found, date, error } = G.readBackup(file, book);
  assert.deepEqual([error, date], [undefined, '2026-12-29']);
  const n = store(), u = game(n, G.newProgress()), had = n.mem[KEY];
  assert(u.load(found)); assert.equal(state(u), state(s), 'the word in play comes along');
  assert.equal(u.earlier().length, 0, 'an untouched game is not worth a place'); assert.notEqual(n.mem[KEY], had); assert.equal(n.mem[KEY], u.text()); assert.equal(state(new G.Save(n, book)), state(s));
  // Anything wrong: an error, and nothing else
  const { seal, ...data } = JSON.parse(file), of = o => G.readBackup(G.sealed(JSON.parse(JSON.stringify({ ...data, ...o }))), book).error;
  for (const text of ['', '{oops', '[1]', 'null', '{"progress":{"level":3}}', file.slice(0, 200), st.mem[KEY], file + ' '.repeat(G.MAX_BACKUP)]) assert.equal(G.readBackup(text, book).error, 'other', text.slice(0, 40));
  assert.equal(of({ game: 'sudoku' }), 'other');
  assert.equal(of({ version: 2 }), 'newer');
  for (const o of [{ version: undefined }, { version: 'x' }, { progress: 5 }, { progress: {} }, { round: { answer: 'crown' } }, { match: { seed: 1 } }]) assert.equal(of(o), 'damaged', JSON.stringify(o));
  // Made by the first public version. If this fails, the backups players have are refused: put `sealOf` or the reading back, never this file
  const first = G.readBackup(read('tests/backup-v1.json'), book);
  assert.deepEqual([first.error, first.date, first.found?.progress.level, first.found?.progress.ink, first.found?.round.rows.length], [undefined, '2026-12-29', 15, s.progress.ink, s.round.rows.length]);
  // Changed by hand: refused, whatever was changed. Only the layout of the file may differ
  const edit = change => { const d = JSON.parse(file); change(d); return G.readBackup(JSON.stringify(d), book).error; };
  assert.equal(G.readBackup(JSON.stringify(JSON.parse(file), null, 2), book).error, undefined);
  for (const change of [d => d.progress.level = 14, d => d.progress.xp++, d => d.progress.ink++, d => d.progress.stars++, d => d.progress.issue = 2, d => d.progress.owned.pop(), d => d.progress.looks.push('chalk'), d => d.progress.records.played++,
    d => d.round.answer = 'crown', d => d.match.rerolls++, d => d.date = '2026-12-30', d => d.extra = 1, d => delete d.seal, d => d.seal = '', d => d.seal = 'f'.repeat(16)]) assert.equal(edit(change), 'edited', String(change));
});

// Deals the first word of a game that has none, as the page does
const deal = (s, seed = 3) => { s.match = G.newMatch(seed, s.progress); s.round = G.dealWord(book, s.progress, s.match, seed); s.write(); };
const levels = s => s.earlier().map(g => g.progress.level);

test('going back, and starting over twice', () => {
  const st = store(), s = game(st), first = state(s), id = s.text();
  assert.deepEqual(s.earlier(), []); assert.equal(s.goBack(id), false);
  assert(s.startOver()); deal(s); const second = state(s);
  assert(s.goBack(s.text(s.earlier()[0]))); assert.equal(state(s), first); assert(s.goBack(s.text(s.earlier()[0]))); assert.equal(state(s), second, 'going back can be undone'); assert.deepEqual(levels(s), [15]);
  assert.equal(s.goBack('something else'), false, 'the list changed since it was shown'); assert.equal(state(s), second);
  s.startOver(); deal(s); assert.deepEqual(levels(s), [15], 'an untouched game takes no place');

  // The four ways one slot lost a level 15 game
  s.progress.level = 2; s.startOver(); deal(s); assert.deepEqual(levels(s), [2, 15], 'two words, then over again');
  { const n = store(), u = game(n, { ...big(), owned: SKILLS.map(x => x.id), upgraded: SKILLS.filter(x => x.up).map(x => x.id), ink: 900, stars: 5 });
    assert(u.startOver(G.reissue(u.progress, 'wide', ''))); deal(u); u.startOver(); deal(u); assert.deepEqual(levels(u), [1, 15], 'over again right after a reissue'); assert.equal(u.earlier()[1].progress.stars, 5); }
  { const n = store(), u = game(n), file = G.readSave(u.text(), book); u.startOver(); deal(u); u.progress.level = 2; u.write(); assert(u.load(file)); assert.deepEqual(levels(u), [2, 15], 'a backup over a level 2 game'); }
  { const n = store(), u = game(n, { ...G.newProgress(), issue: 2, perks: ['wide'] }), file = G.readSave(new G.Save(null, book).text(), book);
    assert(u.load(file)); deal(u); u.progress.level = 2; u.startOver(); assert.deepEqual(u.earlier().map(g => g.progress.issue), [1, 2], 'a small backup over a later issue'); }

  // Full: the least far one goes, this game included, and it is named before
  s.progress.level = 9; s.startOver(); deal(s); assert.deepEqual(levels(s), [9, 2, 15]);
  s.progress.level = 5; s.write(); assert.equal(s.adding().lost.map(g => g.progress.level).join(), '2'); s.startOver(); deal(s); assert.deepEqual(levels(s), [5, 9, 15]);
  s.progress.level = 3; s.write(); assert.equal(s.adding().lost.map(g => g.progress.level).join(), '3'); s.startOver(); deal(s); assert.deepEqual(levels(s), [5, 9, 15]); assert.deepEqual(s.adding().lost, []);
  // Four in the list, after a swap that was cut off: both that go are named
  { const n = store(), u = game(n); u.progress.level = 14; u.progress.stars = 0; u.keep([12, 9, 8, 15].map(level => ({ progress: { ...G.newProgress(), level }, round: null, match: null }))); assert.deepEqual(u.adding().lost.map(g => g.progress.level), [8, 9]); }
  assert.equal(G.EARLIER, 3); assert.equal(state(new G.Save(st, book)), state(s));

  // The one game kept before there was a list
  st.mem[BEFORE] = id; assert.deepEqual(levels(s), [15]); assert(s.goBack(s.text(s.earlier()[0]))); assert.equal(state(s), first);
  // Something unreadable in there is copied before it is written over
  st.mem[BEFORE] = '{oops'; assert(s.startOver()); assert.equal(st.mem[BEFORE + '-broken'], '{oops'); assert.deepEqual(levels(s), [15]);
  // Stopped halfway through a swap: both games are still stored somewhere
  { const n = store(), u = game(n); u.startOver(); deal(u); u.progress.level = 3; u.write(); const steps = [], put = n.setItem; n.setItem = (k, v) => { put(k, v); steps.push({ ...n.mem }); };
    assert(u.goBack(u.text(u.earlier()[0]))); assert.equal(steps.length, 3);
    for (const mem of steps) { const v = new G.Save({ ...n, getItem: k => mem[k] ?? null }, book); assert.deepEqual([...new Set([v.progress.level, ...levels(v)])].sort(), [15, 3]); }
    assert.deepEqual(levels(u), [3]); }
});

test('another page saved in the meantime', () => {
  const st = store(); let told = 0; const s = game(st), old = new G.Save(st, book, () => { told++; });
  s.progress.ink = 7; s.write(); const now = st.mem[KEY];
  old.progress.ink = 999; old.write(); assert.equal(st.mem[KEY], now, 'not written over'); assert.deepEqual([old.progress.ink, told, old.why], [7, 1, 'moved']);
  old.write(); assert.equal(told, 1); s.progress.ink = 8; s.write();
  assert.equal(old.startOver(), false); assert.equal(old.progress.ink, 8); assert(!(BEFORE in st.mem)); assert(old.startOver());
  // Emptied or damaged under an open page: that page may hold the last copy
  for (const text of [null, '{oops']) {
    const n = store(), u = game(n, big()), had = state(u); if (text) n.mem[KEY] = text; else delete n.mem[KEY];
    assert(!u.blocked()); assert.equal(state(u), had); u.write(); assert.equal(n.mem[KEY], u.text()); assert.equal(n.mem[KEY + '-broken'], text ?? undefined);
    if (text) n.mem[KEY] = text; else delete n.mem[KEY];
    assert.equal(u.read(), false); assert.equal(state(u), had, 'the storage event');
  }
});

test('storage that can not be read for a while', () => {
  let blind = () => false; const st = store(undefined, k => blind(k)), s = game(st), good = st.mem[KEY];
  blind = () => true; const u = new G.Save(st, book); assert(!u.works); deal(u); u.write(); assert.equal(st.mem[KEY], good, 'not written over unseen');
  blind = () => false; u.write(); assert.equal(st.mem[KEY], good); assert.equal(state(u), state(s), 'taken over once it can be read');
  s.startOver(); deal(s); s.progress.level = 2; s.write(); const list = st.mem[BEFORE], file = G.readSave(good, book);
  const id = s.text(s.earlier()[0]), stored = st.mem[KEY];
  blind = k => k === KEY; for (const act of [() => s.startOver(), () => s.load(file), () => s.goBack(id)]) { s.why = ''; assert.equal(act(), false); assert.deepEqual([s.why, st.mem[KEY], st.mem[BEFORE], s.progress.level], ['full', stored, list, 2]); }
  { const n = store(undefined, k => blind(k) && n.mem[KEY] === '{"version":2}'), v = game(n); v.startOver(); deal(v); n.mem[KEY] = '{"version":2}'; v.newer = true; assert.equal(v.goBack(v.text(v.earlier()[0])), false); assert.equal(n.mem[KEY], '{"version":2}'); }
  blind = k => k === BEFORE; assert.deepEqual(s.earlier(), []); assert.equal(s.startOver(), false); assert.equal(s.load(file), false); assert.equal(s.goBack(good), false); assert.deepEqual([st.mem[BEFORE], s.progress.level], [list, 2]);
});

test('storage that fails', () => {
  let full = () => false;
  const st = store((k, v) => full(k, v)), s = game(st);
  s.startOver(); s.match = G.newMatch(3); s.round = G.dealWord(book, s.progress, s.match, 3); s.write();
  const file = G.readBackup(s.backup(), book).found, back = s.text(s.earlier()[0]), mem = JSON.stringify(st.mem), had = state(s);
  for (const fail of [k => k === BEFORE, (k, v) => k === KEY, () => true]) {
    full = fail;
    s.progress.level = 2;   // something to lose, and unlike what is stored
    const now = state(s);
    assert.equal(s.goBack(back), false); assert.equal(JSON.stringify(st.mem), mem, 'neither game is lost'); assert.equal(state(s), now);
    assert.equal(s.load(file), false); assert.equal(JSON.stringify(st.mem), mem); assert.equal(state(s), now);
    s.progress.level = 1;
  }
  assert.equal(state(s), had);
  // Starting over needs its copy too
  full = k => k === BEFORE; s.progress.level = 2; assert.equal(s.startOver(), false); assert.deepEqual([s.progress.level, s.why, JSON.stringify(st.mem)], [2, 'full', mem]); s.progress.level = 1;
  // A damaged save is not written over while its copy can't be made
  { let stop = true; const n = store(k => stop && k === KEY + '-broken'); n.mem[KEY] = '{oops'; const u = new G.Save(n, book); deal(u); assert.deepEqual([n.mem[KEY], u.works], ['{oops', false]); stop = false; u.write(); assert.deepEqual([n.mem[KEY + '-broken'], n.mem[KEY], u.works], ['{oops', u.text(), true]); }
  full = k => k === KEY; delete st.mem[BEFORE]; assert.equal(s.load(file), false); assert(!(BEFORE in st.mem));
  const none = new G.Save(null, book); assert.deepEqual(none.earlier(), []); assert.equal(none.load(file), false); assert.equal(none.goBack(back), false); assert(!none.blocked()); assert(none.startOver());
});

// A bound that real play can reach would cost a player their word
test('a save of real play is never dropped', () => {
  let x = 11; const rnd = n => { x = (x * 48271) % 2147483647; return x % n; };
  const same = (progress, round, match) => {
    const read = G.readSave(JSON.stringify({ progress, round, match }), book);
    assert.equal(JSON.stringify([read.round, read.match]), JSON.stringify([round, match]));
  };
  for (let n = 0; n < 120; n++) {
    const issue = 1 + n % 6, ids = SKILLS.map(s => s.id);
    const p = player([], [], { level: n % 7 ? 1 + rnd(15) : 15, issue, perks: G.PERKS.map(k => k.id).filter(() => rnd(2)), ink: 500 });
    p.owned = [...ids];
    for (let i = 0; i < 12; i++) { const id = ids[rnd(ids.length)]; if (!p.equipped.includes(id)) G.toggleEquip(p, id); }
    p.upgraded = p.equipped.filter(id => G.skillOf(id).up && rnd(2));
    const m = G.newMatch(n * 131, p);
    while (!G.matchOver(m)) {
      const r = G.dealWord(book, p, m, rnd(1e6));
      if (r.phase === 'bet') { same(p, r, m); G.placeBet(book, r, !!rnd(2)); }
      const quits = !rnd(12), solves = 1 + rnd(9);
      for (let i = 0; !G.isOver(r); i++) {
        same(p, r, m);
        if (quits && i === 2) { G.quit(r); break; }
        const list = G.fitting(book, r).filter(w => !r.rows.some(q => q.word === w) && !G.strictMiss(r, w));
        const miss = book.all.filter(w => ![...w].some(c => r.answer.includes(c) || r.removed.includes(c)) && !r.rows.some(q => q.word === w) && !G.strictMiss(r, w));
        const w = i >= solves ? r.answer : miss.length && rnd(2) ? miss[rnd(miss.length)] : list[rnd(list.length)];
        assert.equal(G.guess(book, r, w), 'ok', w);
      }
      G.finishWord(p, m, r); same(p, r, m);
      if (m.offer.length) { p.ink += 100; while (rnd(3) === 0 && G.reroll(p, m)) same(p, r, m); G.pickBonus(p, m, m.offer[rnd(m.offer.length)]); same(p, r, m); }
    }
  }
});

test('fair play, 400 random rounds with every kind of set', () => {
  let x = 7; const rnd = n => { x = (x * 48271) % 2147483647; return x % n; };
  const seen = new Set();
  for (let n = 0; n < 400; n++) {
    const p = player([], []); p.owned = SKILLS.map(s => s.id); p.level = 1 + rnd(15);
    for (let i = 0; i < 9; i++) if (!G.whyNotEquip(p, SKILLS[rnd(14)].id)) { const id = SKILLS[rnd(14)].id; if (!p.equipped.includes(id)) G.toggleEquip(p, id); }
    p.upgraded = p.equipped.filter(() => rnd(2));
    const r = G.newRound(book, p, n * 977, G.BONUSES.filter(() => !rnd(3)).map(b => b.id), G.BOSSES.filter(() => !rnd(5)).map(b => b.id), rnd(2));
    if (r.phase === 'bet') { assert(!r.notes.length && !r.removed.length); G.placeBet(book, r, !!rnd(2)); }
    let guard = 0;
    while (!G.isOver(r) && guard++ < 12) {
      const known = G.knownSpots(r), shown = r.shown.join(), acted = G.lettersGiven(r) + r.removed.length;
      const fits = G.fitting(book, r).filter(w => !r.rows.some(q => q.word === w));
      const free = book.all.filter(w => ![...w].some(c => r.removed.includes(c)) && !r.rows.some(q => q.word === w) && !G.strictMiss(r, w));
      const list = rnd(3) ? fits : free;
      const w = list[rnd(list.length)];
      assert.equal(G.guess(book, r, w), 'ok');
      assert(G.fitting(book, r).includes(r.answer), 'the screen never lies');
      const greens = new Set(r.rows.flatMap(q => q.marks.map((m, i) => m === 'hit' ? i : -1)).filter(i => i >= 0));
      if (r.shown.join() !== shown) {
        assert(greens.size <= 1 && G.knownSpots(r) <= 2, 'never one of the last three letters');
        r.gold.forEach(i => assert(!r.shown[i]));
      }
      if (G.lettersGiven(r) + r.removed.length > acted) assert(G.fitting(book, r).length >= 3, 'Three Words');
      assert(r.removed.length <= 8 && G.lettersGiven(r) <= 2 && !r.removed.some(c => r.answer.includes(c)));
      assert(G.knownSpots(r) >= known);
      r.notes.forEach(q => seen.add(q.id));
    }
    assert(G.isOver(r));
    const pay = G.payout(r, rnd(12));
    assert(pay.xp >= 0 && pay.ink >= 0 && Number.isInteger(pay.xp) && Number.isInteger(pay.ink));
  }
  for (const id of ['gs', 'fm', 'sp', 'lp', 'lc']) assert(seen.has(id), id + ' never acted');
});

console.log(`${count} tests passed`);
