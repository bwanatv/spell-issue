// The page: draws the round and the shop, and passes keys and clicks to rules.js
'use strict';

const $ = id => document.getElementById(id);
// make('p', 'class', 'text' or [children])
function make(tag, className = '', content = '') {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (Array.isArray(content)) el.append(...content); else el.textContent = content;
  return el;
}
// The page redraws after a click, so the second half of a double-click would hit whatever button is there now: ignore it.
const button = (className, label, act) => { const b = make('button', className, label); b.type = 'button'; b.addEventListener('click', e => { if (e.detail < 2) act(e); }); return b; };

const CROWN = 'M4.500 19h15M5 15.500L3.500 7.500l5 3.500L12 5l3.500 6 5-3.500-1.500 8z';
const DROP = 'M12 2C8.500 8 5 11 5 15.500a7 7 0 0 0 14 0C19 11 15.500 8 12 2z';
function drawing(d) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  svg.appendChild(document.createElementNS(ns, 'path')).setAttribute('d', d);
  return svg;
}
// A sticker from art/, only for the look. The file is named after the skill, bonus or boss.
function sticker(name, className = '') {
  const img = make('img', `sticker ${className}`.trim());
  img.alt = ''; img.draggable = false; img.decoding = 'sync'; img.src = `art/${name}.webp`;
  return img;
}
const icon = s => make('div', `icon ${s.kind}`, [sticker(s.id)]);
const priceTag = n => make('span', 'price', [drawing(DROP), String(n), make('span', 'sr', ' Ink')]);
const nameOf = (id, upgraded) => skillOf(id).name + (upgraded ? ' II' : '');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const book = makeBook(WORDS, GUESSES);
let storage = null;
try { storage = localStorage; } catch { /* blocked by the browser: Save then keeps things in memory */ }
const save = new Save(storage, book, () => replaced());

let typed = '', warning = '', bad = false, fresh = -1, screenName = 'play', quietUntil = 0, summary = false, rerolled = false;   // summary: the end of the match is on screen
let perk = '', kept = '', news = '';   // the choices on the Reissue page, and what to say on the first word of a new issue
let trying = '';   // a theme that is only tried on: until the next word, or a reload
const backs = Array.from({ length: EARLIER }, () => { const b = make('button', 'second'); b.type = 'button'; $('earlier').append(b); return b; });   // one for each earlier game
let pending = null, told = '', picks = 0;   // a backup file waiting for a yes, what to say about it, and which pick is the latest

function nextRound() {
  if (save.blocked()) return draw();
  const [a, b] = crypto.getRandomValues(new Uint32Array(2));
  if (!save.match || matchOver(save.match)) save.match = newMatch(a, save.progress);
  const round = dealWord(book, save.progress, save.match, b);
  if (!round) return;   // a bonus is still to be picked
  save.round = round; summary = false; news = '';
  Confetti.clear();   // never over a word in play
  if (trying) tryLook('');
  typed = ''; warning = ''; bad = false; fresh = -1;
  delete $('quit').dataset.asked;
  save.write();
  show('play');
}

const wornLook = () => ownsLook(save.progress, pickedLook) ? pickedLook : 'sheet';
function tryLook(id) { trying = id; showLook(id || wornLook()); }
function wearLook(id) { trying = ''; keepLook(id); }

// Turning to the next word by hand
function goOn() { Sound.play('page'); nextRound(); if (save.round.twists.length) Sound.play('boss'); }
function rerollOffer(byKeyboard) {
  if (!reroll(save.progress, save.match)) return;
  Sound.play('shuffle');
  quietUntil = performance.now() + 500;   // a second Enter must not pick a bonus nobody has read
  fresh = -1; rerolled = true; save.write(); draw(); rerolled = false;
  if (byKeyboard) $('panel').querySelector('.reroll:not(:disabled), .pick')?.focus();
}
function takeBonus(id) { if (pickBonus(save.progress, save.match, id)) goOn(); }
function endMatch() { Sound.play('page'); summary = true; quietUntil = performance.now() + 500; draw(); scrollTo(0, 0); }

function changed() {
  if (save.blocked()) return draw();
  if (isOver(save.round) && !save.round.result) {
    finishWord(save.progress, save.match, save.round);
    const { levels, stars, goals } = save.round.result;
    Sound.play(save.round.phase === 'solved' ? 'solved' : 'missed');
    if (levels.length || stars || goals.length) Sound.play('level');
    if (save.round.phase === 'solved' && save.round.twists.length) Confetti.fire();   // a boss word beaten, whichever word it is
    quietUntil = performance.now() + 500;   // an Enter already on its way must not skip the result
  }
  save.write();
  draw();
}

const PROBLEMS = { short: 'Five letters needed', unknown: 'Not in the word list', repeat: 'You already tried that word', removed: 'A removed letter is not in the word' };
function press(key) {
  if (save.blocked()) return draw();
  const round = save.round;
  if (round.phase !== 'play') {
    if (!isOver(round) || performance.now() < quietUntil) return;
    const { offer } = save.match;
    if (offer.length) { if (offer[key - 1]) takeBonus(offer[key - 1]); }
    else if (key === 'enter') { if (matchOver(save.match) && !summary) endMatch(); else goOn(); }
    return;
  }
  if (/\d/.test(key)) return;
  warning = ''; bad = false; fresh = -1;
  if (key === 'enter') {
    if (!typed) return draw();
    const result = guess(book, round, typed);
    if (result !== 'ok') { Sound.play('bad'); warning = result === 'strict' ? strictMiss(round, typed) : PROBLEMS[result]; bad = true; return draw(); }
    typed = ''; fresh = round.rows.length - 1;
    Sound.play('guess', round.rows.at(-1).marks);
    return changed();
  }
  if (key === 'back') { if (typed) Sound.play('del'); typed = typed.slice(0, -1); }
  else if (round.removed.includes(key)) { Sound.play('bad'); warning = `${key.toUpperCase()} is not in the word`; }
  else if (typed.length < 5) { Sound.play('key'); typed += key; }
  draw();
}

// ---------- drawing ----------
// A newer version of the game has saved: this page stops, or it would take away what that one added
function drawUpdated() {
  showTheater(false);
  for (const el of [$('play'), $('skills'), $('themes'), $('goals'), $('reissue'), $('trying'), $('unsaved'), $('standing'), document.querySelector('nav')]) el.hidden = true;
  if ($('help').open) $('help').close();
  Confetti.clear();
  $('updated').hidden = false;
}

function draw() {
  if (save.newer) return drawUpdated();
  drawStanding();
  if (screenName === 'play') drawPlay(); else if (screenName === 'skills') drawSkills(); else if (screenName === 'themes') drawThemes(); else if (screenName === 'goals') drawGoals(); else drawReissue();
  drawTrying();
  showTheater(screenName === 'play');
  $('unsaved').hidden = save.works;
}

function drawStanding() {
  const p = save.progress, need = xpNeeded(p);
  $('level').textContent = `Level ${p.level}` + (p.stars ? `, ${plural(p.stars, 'star', 'stars')}` : '');
  $('xp-bar').firstElementChild.style.width = `${100 * p.xp / need}%`;
  $('xp-text').replaceChildren(`${p.xp} / ${need} XP`, make('span', '', ` to ${p.level < MAX_LEVEL ? `level ${p.level + 1}` : 'a star'}`));
  $('ink-count').textContent = p.ink;
  $('issue').hidden = p.issue < 2; $('issue').textContent = p.issue; $('issue').title = `Issue No. ${p.issue}`;
  $('reissue').hidden = screenName !== 'reissue';
  for (const name of ['play', 'skills', 'themes', 'goals']) {
    $(name).hidden = screenName !== name;
    if (screenName === name || (name === 'skills' && screenName === 'reissue')) $(`tab-${name}`).setAttribute('aria-current', 'page'); else $(`tab-${name}`).removeAttribute('aria-current');
  }
  const canBuy = SKILLS.some(s => shopState(p, s.id) === 'buy' && p.ink >= s.price);
  $('tab-skills').replaceChildren('Skills', ...(canBuy ? [make('span', 'dot'), make('span', 'sr', ' (new skill to buy)')] : canReissue(p) ? [make('span', 'dot'), make('span', 'sr', ' (Reissue is ready)')] : []));
  $('tab-goals').replaceChildren('Goals', ...(p.records.unseen.length && screenName !== 'goals' ? [make('span', 'dot'), make('span', 'sr', ' (goal reached)')] : []));
}

function drawPlay() {
  const round = save.round, over = isOver(round);
  drawMatch(round);
  drawBoard(round);
  $('board').hidden = summary;
  const twist = over ? '' : bossRule(round.twists);
  $('twist').hidden = !twist; $('play').classList.toggle('boss', !!twist); $('play').classList.toggle('two', !!twist && round.twists.length > 1);
  if ($('twist').textContent !== twist) $('twist').textContent = twist;
  drawSide(round);
  const start = save.progress.records.played ? 'Guess the word' : 'Guess the word. Each letter in the right spot pays 10 XP, solving pays 150.';
  $('message').textContent = round.phase === 'bet' ? '' : warning || (round.rows.length ? '' : news) || round.notes.map(n => `${(skillOf(n.id) || bonusOf(n.id)).name}: ${n.text}`).join('. ') || (round.rows.length || over ? '' : start);
  $('message').classList.toggle('wrongly', !!warning);
  $('spoken').textContent = spoken(round);
  $('message').hidden = over || round.phase === 'bet';
  $('keys').hidden = round.phase !== 'play';
  $('panel').hidden = round.phase === 'play';
  if (summary) drawSummary(); else if (over) drawResult(round); else if (round.phase === 'bet') drawBet(round);

  const best = {}, rank = { no: 1, near: 2, hit: 3 };
  for (const r of round.rows) [...r.word].forEach((c, i) => { if (!(rank[best[c]] >= rank[r.marks[i]])) best[c] = r.marks[i]; });
  for (const c of round.shown) if (c) best[c] = 'hit';
  for (const c of round.removed) best[c] = 'gone';
  if (round.named && !best[round.named]) best[round.named] = 'named';
  const said = { hit: 'right spot', near: 'wrong spot', no: 'not in the word', gone: 'removed', named: 'in the word' };
  for (const b of $('keys').querySelectorAll('[data-key]')) {
    const c = b.dataset.key;
    if (c.length > 1) continue;
    b.className = best[c] || '';
    b.setAttribute('aria-label', c.toUpperCase() + (best[c] ? `, ${said[best[c]]}` : ''));
  }
}

const bossRule = ids => ids.map(id => `${bossOf(id).name}: ${bossOf(id).text}`).join(' ');

// For screen readers: the last guess, and how the word ended
function spoken(round) {
  if (round.phase === 'bet') return 'Double or Nothing: bet, or play it safe?';
  const last = round.rows.at(-1), said = { hit: 'right spot', near: 'wrong spot', no: 'not in the word' };
  const marks = last ? [...last.word].map((c, i) => `${c.toUpperCase()} ${said[last.marks[i]]}`).join(', ') + '. ' : '';
  const m = save.match;
  if (!isOver(round)) return marks || (round.twists.length ? `Boss word. ${bossRule(round.twists)}` : news);
  const offer = m.offer.length ? ' Pick a bonus. ' + m.offer.map((id, i) => `Press ${i + 1} for ${bonusOf(id).name}: ${bonusOf(id).text}`).join(' ') : '';
  if (rerolled) return `${save.progress.ink} Ink left.${offer}`;
  if (summary) { const pay = matchPay(m); return `${matchTitle()}. ${pay.xp} XP, ${pay.ink} Ink.` + (m.record ? ' Your best match so far!' : ''); }
  return marks + (round.phase === 'solved' ? 'Solved. ' : `The word was ${round.answer}. `) + `${round.result.xp} XP, ${round.result.ink} Ink.`
    + round.result.levels.map(l => ` Level ${l}, ${SKILLS[l - 2].name} ${SKILLS[l - 2].id === save.progress.kept ? 'is already yours' : 'unlocked'}.`).join('') + (m.allInk ? ` All ${RULES.matchWords} solved, ${m.allInk} Ink more.` : '')
    + goalsNote(round).join('') + (twistsNext(m).length ? ` The boss word is next. ${bossRule(twistsNext(m))}` : '') + offer;
}

const TICK = 'M5 12.500l4.500 4.500L19 7.500', CROSS = 'M6.500 6.500l11 11M17.500 6.500l-11 11';
function drawMatch(round) {
  const { words } = save.match, now = words.length + (isOver(round) ? 0 : 1);
  $('match').querySelector('strong').textContent = round.twists.length && !summary ? 'Boss word' : `Word ${now} of ${RULES.matchWords}`;
  $('match').querySelector('ol').replaceChildren(...Array.from({ length: RULES.matchWords }, (_, i) =>
    words[i] ? make('li', words[i].how === 'solved' ? 'yes' : 'not', [drawing(words[i].how === 'solved' ? TICK : CROSS)]) : make('li', i === now - 1 ? 'now' : '', save.match.twists[i].length ? [drawing(CROWN)] : [])));
}

function drawBoard(round) {
  const all = round.limit + round.freeUsed, rows = [];
  const total = isOver(round) ? Math.max(1, round.rows.length) : all;   // the empty rows make way for the result
  for (let r = 0; r < total; r++) {
    const done = round.rows[r], live = r === round.rows.length && round.phase === 'play';
    const row = make('div', 'row' + (live ? ' live' : '') + (live && bad ? ' bad' : '') + (r === fresh ? ' fresh' : ''));
    for (let i = 0; i < 5; i++) {
      const ghost = live && !typed[i] && round.shown[i];
      const tile = make('div', done ? done.marks[i] : live && typed[i] ? 'typed' : ghost ? 'ghost' : '', done ? done.word[i] : live ? typed[i] || ghost || '' : '');
      if (!done && r < 3 && round.gold.includes(i) && !round.known[i]) tile.classList.add('gold');
      tile.style.setProperty('--i', i);
      row.append(tile);
    }
    if (done?.free) row.append(make('span', 'tag', 'free'));
    else if (round.extra && r === total - 1) row.append(make('span', 'tag', 'last chance'));
    rows.push(row);
  }
  $('board').style.setProperty('--rows', all);
  $('board').replaceChildren(...rows);
  const said = { hit: 'right spot', near: 'wrong spot', no: 'not in the word' };
  $('board').setAttribute('aria-label', round.rows.map(r => [...r.word].map((c, i) => `${c} ${said[r.marks[i]]}`).join(', ')).join('. ') || 'No guesses yet');
}

function drawSide(round) {
  const using = round.skills.map(id => make('li', '', [icon(skillOf(id)), make('strong', '', nameOf(id, round.upgraded.includes(id))), make('small', '', live(round, id))]));
  using.push(...round.off.map(id => make('li', 'off', [icon(skillOf(id)), make('strong', '', skillOf(id).name), make('small', '', 'Off for the boss word')])));
  $('using').replaceChildren(...(using.length ? using : [make('li', 'none', [sticker('sleep'), save.progress.level === 1 ? 'Reach level 2 to get your first skill.' : 'No skills on this word. Pick up to 3 under Skills.'])]));
  const { twists, words } = save.match, at = twists.findIndex((ids, i) => ids.length && i >= words.length), bosses = twists[at] || [];   // the boss that is played now or comes next
  $('boss').hidden = !bosses.length;
  $('boss').replaceChildren(make('h2', '', round.twists.length && !isOver(round) ? 'Boss word' : `Word ${at + 1} is a boss`), ...bosses.map((id, i) => make('p', '', [sticker(id), make('strong', '', bossOf(id).name),
    make('small', '', bossOf(id).text + (i === bosses.length - 1 ? ` Solve it for ${RULES.bossXp} XP and ${RULES.bossInk} Ink more.` : ''))])));
  $('bonuses').hidden = !round.bonuses.length;
  $('bonuses').querySelector('ul').replaceChildren(...round.bonuses.map(id => make('li', '', [sticker(id), make('strong', '', bonusOf(id).name), make('small', '', bonusOf(id).lasts === 'word' ? 'This word only' : bonusOf(id).text)])));
  const facts = [['Word', TIER_NAMES[round.tier] + (RULES.tierXp[round.tier] ? `, +${RULES.tierXp[round.tier]} XP` : '')]];
  if (round.less) facts.push(['Rows', 'One less']);
  if (save.progress.issue > 1) facts.unshift(['Issue', `No. ${save.progress.issue}`]);
  if (!isOver(round)) facts.push(['Letters', `${round.letterXp} XP`]);
  if (round.bet) facts.push(['Bet', round.upgraded.includes('dn') ? 'Triple' : 'Double']);
  $('facts').replaceChildren(...facts.map(([k, v]) => make('div', '', [make('dt', '', k), make('dd', '', v)])));
  $('quit').hidden = isOver(round);
  if (!$('quit').dataset.asked) {
    const cost = quitCost(save.progress.ink);
    $('quit').textContent = cost ? `Give up (costs ${cost} Ink)` : 'Give up on this word';
  }
}

// What an equipped skill is doing on this word
function live(round, id) {
  const up = round.upgraded.includes(id) ? 1 : 0, off = round.bet && (id === 'fm' || id === 'lc');
  if (off) return 'Off while you bet';
  if (round.phase === 'bet' && ['ks', 'gs', 'ws', 'to'].includes(id)) return 'After the bet';
  switch (id) {
    case 'ws': return round.vowels === null ? 'Nothing to show' : plural(round.vowels, 'vowel', 'vowels') + (round.twice === null ? '' : round.twice ? ', a letter appears twice' : ', no letter twice');
    case 'to': return round.named ? `Has the letter ${round.named.toUpperCase()}` : 'No tip';
    case 'fm': return `${RULES.freeMiss[up] - round.freeUsed} left`;
    case 'hs': return `${plural(save.progress.streak, 'solve', 'solves')} in a row`;
    case 'jd': return `${plural(round.removed.length, 'key', 'keys')} removed`;
    case 'eb': return `Solve within ${RULES.earlyRows[up]} rows`;
    case 'lc': return round.extra ? 'Used' : `Needs ${RULES.lcNeed[up]} known spots`;
    case 'lp': return `After guesses ${up ? '1, 3 and 5' : '2 and 4'}`;
    case 'gs': return 'Right by guess 3';
    case 'pu': return round.skills.some(x => skillOf(x).kind === 'help') ? 'Off: a Help skill is in use' : 'On';
    default: return { ks: 'Clears keys at the start', sp: 'Clears keys when nothing lands', gt: 'Double letter XP', dn: round.phase === 'bet' ? 'Your call' : round.bet ? 'Bet placed' : 'No bet' }[id];
  }
}

function drawBet(round) {
  const triple = round.upgraded.includes('dn');
  $('panel').replaceChildren(
    make('div', 'ending', [make('h2', '', 'Double or Nothing?'), sticker('dn')]),
    make('p', '', `This is ${round.tier === 2 ? 'a hard' : round.tier ? 'a tricky' : 'an easy'} word. Bet and you get ${rowsFor(round, true)} rows and ${triple ? 'triple' : 'double'} solve pay. Miss, and you lose the letter XP and get only 2 Ink.`),
    make('div', 'buttons', [
      button('main', 'Bet', () => { Sound.play('drop'); placeBet(book, round, true); changed(); }),
      button('second', 'Play it safe', () => { Sound.play('page'); placeBet(book, round, false); changed(); }),
    ]));
}

// Lines are [label, XP, Ink]
function payTable(lines, xp, ink) {
  const minus = n => String(n).replace('-', '−'), signed = n => n > 0 ? `+${n}` : n ? minus(n) : '';
  const cells = (tag, list) => make('tr', '', list.map(x => make(tag, '', x)));
  return make('table', '', [
    make('thead', '', [cells('th', ['', 'XP', 'Ink'])]),
    make('tbody', '', lines.map(l => cells('td', [l[0], signed(l[1]), signed(l[2])]))),
    make('tfoot', '', [cells('td', ['Total', minus(xp), minus(ink)])]),
  ]);
}

const matchTitle = () => `Match finished: ${save.match.words.filter(w => w.how === 'solved').length} of ${RULES.matchWords} solved`;
function drawSummary() {
  const m = save.match, pay = matchPay(m);
  const how = w => w.how === 'solved' ? plural(w.guesses, 'guess', 'guesses') : w.how === 'missed' ? 'missed' : 'gave up';
  $('panel').replaceChildren(
    make('div', 'ending', [make('h2', '', matchTitle()), sticker(m.words.some(w => w.how === 'solved') ? 'trophy' : 'sad')]),
    payTable([...m.words.map((w, i) => [`${w.word.toUpperCase()}, ${how(w)}${m.twists[i].length ? ' (boss)' : ''}`, w.xp, w.ink]), ...pay.more], pay.xp, pay.ink),
    make('p', m.record ? 'up' : '', m.record ? [sticker('crown'), make('strong', '', 'Your best match so far!')] : `Your best match: ${save.progress.records.bestMatch} XP`),
    make('div', 'buttons', [button('main', 'New match', goOn), canReissue(save.progress) ? button('second', 'Reissue', () => show('reissue')) : button('second', 'Skills', () => show('skills'))]));
}

function rerollButton(m) {
  const cost = rerollCost(m), b = button('second reroll', [sticker('reroll'), 'Reroll', cost ? priceTag(cost) : make('span', 'price', 'free')], e => { if (performance.now() > quietUntil) rerollOffer(!e.detail); });
  const left = newInReroll(save.progress, m), short = save.progress.ink < cost;
  b.disabled = short || !left;
  const why = !left ? 'No others left' : short ? `${cost - save.progress.ink} Ink short` : left < offersIn(m) ? `Only ${left} new` : '';
  return make('div', 'reroll-box', [...(why ? [make('small', '', why)] : []), b]);
}
// ['Goal reached: ', 'First Word'], or nothing
function goalsNote(round) {
  const names = (round.result.goals || []).map(goalOf).filter(Boolean).map(g => g.name);
  return names.length ? [` ${names.length === 1 ? 'Goal' : `${names.length} goals`} reached: `, `${names.join(', ').replace(/, (?=[^,]*$)/, ' and ')}.`] : [];
}
function drawResult(round) {
  const r = round.result, m = save.match, guesses = plural(round.rows.length, 'guess', 'guesses');
  const ups = r.levels.map(level => {
    const s = skillOf(SKILLS[level - 2].id);
    return make('p', 'up', [sticker(s.id), make('span', '', [make('strong', '', `Level ${level}! `), s.id === save.progress.kept ? `${s.name} is already yours, your Keepsake.` : `${s.name} is unlocked, and you get ${s.price} Ink to buy it.`])]);
  });
  if (r.stars) ups.push(make('p', 'up', [sticker('gs'), make('span', '', [make('strong', '', `${plural(r.stars, 'new star', 'new stars')}! `), `You get ${r.stars * RULES.starInk} Ink.`])]));
  if (m.allInk) ups.push(make('p', 'up', [sticker('ink'), make('span', '', [make('strong', '', `All ${RULES.matchWords} solved! `), `You get ${m.allInk} Ink.`])]));
  const [reached, which] = goalsNote(round);
  if (reached) ups.push(make('p', 'up', [sticker(goalOf(r.goals.find(goalOf)).art), make('span', '', [make('strong', '', reached.trimStart()), which])]));
  const next = matchOver(m) ? button('main', 'Finish the match', endMatch) : button('main', 'Next word', goOn);
  const toBuy = r.levels.some(l => shopState(save.progress, SKILLS[l - 2].id) === 'buy' && save.progress.ink >= SKILLS[l - 2].price);   // rerolls may have eaten the gift
  $('panel').replaceChildren(
    make('div', 'ending', [make('h2', '', round.phase === 'solved' ? `Solved in ${guesses}` : `It was ${round.answer.toUpperCase()}`), sticker(round.phase === 'solved' ? 'happy' : 'sad')]),
    ...(r.lines.length ? [payTable(r.lines, r.xp, r.ink)] : [make('p', '', 'No pay for this one.')]), ...ups,
    ...(round.phase === 'quit' && !matchOver(m) ? [make('p', 'about', 'No bonus after giving up.')] : []),
    ...(toBuy || !m.offer.length ? [make('div', 'buttons', [
      ...(toBuy ? [button('main', 'Buy your new skill', () => show('skills'))] : []),
      ...(m.offer.length ? [] : [next]),
      ...(toBuy ? [] : [button('second', 'Skills', () => show('skills'))])])] : []),
    ...(m.offer.length ? [make('section', 'offer', [make('div', 'offer-top', [make('h3', '', 'Pick a bonus to go on'), rerollButton(m)]),
      ...(twistsNext(m).length ? [make('p', 'next-boss', [...twistsNext(m).map(id => sticker(id)), make('span', '', [make('strong', '', 'The boss word is next. '), bossRule(twistsNext(m))])])] : []), make('div', `picks of-${m.offer.length}`, m.offer.map((id, i) => {
      const b = bonusOf(id), lasts = { match: 'Until the match ends', word: 'Next word only', once: 'Once' }[b.lasts];
      return button('pick', [sticker(id), make('strong', '', b.name), make('kbd', '', String(i + 1)), make('span', '', b.text), make('small', '', lasts)], () => { if (performance.now() > quietUntil) takeBonus(id); });
    }))])] : []));
  if (toBuy && !m.offer.length) next.className = 'second';
}

function drawSkills() {
  const p = save.progress;
  const act = (id, fn) => e => {
    fn(); save.write(); delete $('restart').dataset.asked; draw();   // the question may be about another game now
    if (!e.detail) $('shop').querySelector(`[data-skill="${id}"] button:not(:disabled)`)?.focus();   // keyboard: stay on this skill
  };
  $('slots-note').textContent = 'At most 2 can be Help skills.' + (isOver(save.round) ? '' : ' Changes count from the next word.');
  $('slots').replaceChildren(...Array.from({ length: RULES.slots }, (_, i) => {
    const id = p.equipped[i];
    if (!id) return make('li', 'empty', 'Empty');
    return make('li', '', [icon(skillOf(id)), make('span', '', nameOf(id, p.upgraded.includes(id))), button('second', 'Remove', act(id, () => { if (toggleEquip(p, id)) Sound.play('del'); }))]);
  }));
  for (const kind of ['help', 'pay']) $(`shop-${kind}`).replaceChildren(...SKILLS.filter(s => s.kind === kind).map(s => {
    const state = shopState(p, s.id), owned = p.owned.includes(s.id), on = p.equipped.includes(s.id), upgraded = p.upgraded.includes(s.id);
    const text = make('p', 'text', s.text);
    if (s.up) text.append(make('span', upgraded ? 'have' : '', `II: ${s.up}`));
    const acts = [];
    if (state === 'locked') acts.push(make('small', '', `Unlocks at level ${s.level}`), priceTag(s.price));
    if (owned) {
      const why = on ? '' : whyNotEquip(p, s.id);
      const b = button(on ? 'second' : 'main', on ? 'Remove' : 'Use', act(s.id, () => { if (toggleEquip(p, s.id)) Sound.play(on ? 'del' : 'key'); }));
      b.disabled = !!why;
      acts.push(b);
      if (why && state === 'done') acts.push(make('small', '', why));
      else b.title = why;
    }
    if (state === 'buy' || state === 'upgrade') {
      const b = button(state === 'buy' ? 'main' : 'second', [state === 'buy' ? 'Buy' : 'Upgrade', priceTag(s.price)], act(s.id, () => { if (buy(p, s.id)) { checkGoals(p); Sound.play('drop'); } }));
      b.disabled = p.ink < s.price;
      acts.push(b);
      if (b.disabled) acts.push(make('small', '', `${s.price - p.ink} Ink short`));
    }
    const card = make('li', state === 'locked' ? 'locked' : on ? 'on' : '', [icon(s), make('h3', '', nameOf(s.id, upgraded)), text, make('div', 'act', acts)]);
    card.dataset.skill = s.id;
    return card;
  }));
  const ready = canReissue(p), gain = perksLeft(p).length ? 'harder, with a perk of your choice' : 'with all your perks';
  $('to-reissue').querySelector('p').textContent = ready ? `You have everything. Publish Issue No. ${p.issue + 1}: start over, ${gain}.` : `Get every skill and upgrade, then start over as Issue No. ${p.issue + 1}: ${gain}.`;
  $('open-reissue').textContent = ready ? `Prepare Issue No. ${p.issue + 1}` : 'See what is in it'; $('open-reissue').className = ready ? 'main' : 'second';
  if (!$('restart').dataset.asked) $('restart').textContent = 'Start over from level 1';
  drawKeeping();
}

// ---------- your progress: a backup file, and the earlier game ----------
const holds = p => `level ${p.level}` + (p.stars ? `, ${plural(p.stars, 'star', 'stars')}` : '') + (p.issue > 1 ? `, Issue No. ${p.issue}` : '');
const inFull = p => `level ${p.level}, ${plural(p.stars, 'star', 'stars')}, Issue No. ${p.issue}, ${p.ink} Ink`;
const BACKUP_PROBLEMS = {
  other: 'That is not a Spell Issue backup file. Your game is unchanged.',
  edited: 'That backup file was changed after it was saved, so it was not loaded. Your game is unchanged.',
  damaged: 'That backup file is damaged, so it was not loaded. Your game is unchanged.',
  newer: 'That backup is from a newer version of the game. Reload the page, then load it again. Your game is unchanged.',
};
const NOT_SAVED = {   // by save.why
  full: 'This browser would not save it, so nothing was changed.',
  moved: 'Your game changed in another tab, so nothing was done. Look again.',
  newer: 'Your earlier games are from a newer version of the game, so nothing was changed. Reload the page.',
};
// The game there is no room for, in words, or ''. After a swap that was cut off it can be more than one.
function lostBy(all) {
  let lost = [save];
  if (save.storage) try { ({ lost } = save.adding(all)); } catch { return ''; }
  return lost.map(g => `${g.progress === save.progress ? 'this game' : 'your earlier game'} (${holds(g.progress)})`).join(' and ');
}
function afterLoading() {
  const lost = lostBy(true);
  if (lost) return `There is room for ${EARLIER} earlier games, so you lose ${lost} for good.`;
  try { return save.adding(true).kept ? 'You can go back to it afterwards.' : 'It has only just begun, so nothing is lost.'; } catch { return ''; }
}

function drawKeeping() {
  const games = save.earlier();
  $('earlier').hidden = !games.length;
  backs.forEach((b, i) => {
    b.hidden = !games[i];
    if (!games[i] || b.dataset.asked) return;
    b.dataset.game = save.text(games[i]); b.textContent = `Go back to ${holds(games[i].progress)}, ${games[i].progress.ink} Ink`;
  });
  if ($('told').textContent !== told) $('told').textContent = told;
  $('confirm').hidden = !pending;
  if (!pending) return;
  $('in-file').textContent = `In this file: ${inFull(pending.found.progress)}` + (pending.date ? `, saved on ${pending.date}.` : '.');
  $('replaces').textContent = `It replaces your game now: ${inFull(save.progress)}. ` + afterLoading();
}

// The whole save was replaced (another tab, a backup, going back): nothing of the old game stays on the page
function replaced() {
  Confetti.clear();
  typed = ''; warning = ''; bad = false; fresh = -1; summary = false; news = ''; perk = ''; kept = ''; trying = ''; pending = null; told = ''; picks++;
  for (const b of [$('quit'), $('publish'), $('restart'), ...backs]) delete b.dataset.asked;
  showLook(wornLook());
  if (save.round) draw(); else nextRound();
}
// After a load or going back: stay here and say what happened
function swapped(ok, text) {
  if (ok) replaced();
  screenName = 'skills'; pending = null; told = ok ? text() : NOT_SAVED[save.why];
  draw();
}

function saveBackup() {
  if (save.blocked()) { told = NOT_SAVED[save.why]; return draw(); }
  const name = backupName(save.progress, today()), url = URL.createObjectURL(new Blob([save.backup()], { type: 'application/json' }));
  const link = Object.assign(make('a'), { href: url, download: name });
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);   // a phone may ask first
  pending = null; told = `Backup made: ${name}. Look in your downloads.`;
  draw();
}
// Only reads and shows what is in the file. "Replace my game" loads it.
async function pickBackup(input) {
  const file = input.files[0], pick = ++picks;
  input.value = '';   // or choosing the same file again does nothing
  if (!file) return;
  let read;
  try { read = file.size > MAX_BACKUP ? { error: 'other' } : readBackup(await file.text(), book); } catch { read = { error: 'other' }; }
  if (pick !== picks || screenName !== 'skills' || save.blocked()) return draw();
  pending = read.error ? null : read; told = read.error ? BACKUP_PROBLEMS[read.error] : '';
  draw();
  if (pending) $('keep-mine').focus({ preventScroll: true });   // the safe answer
  $(pending ? 'confirm' : 'told').scrollIntoView({ block: 'nearest' });
}

// A choice changed: the question that was open was about something else
function choose(what) { what(); delete $('publish').dataset.asked; Sound.play('key'); draw(); }
function drawReissue() {
  const choices = () => [...$('perks').querySelectorAll('button'), ...$('keepsake').querySelectorAll('button')], focused = choices().indexOf(document.activeElement);
  const p = save.progress, next = p.issue + 1, ready = canReissue(p), left = perksLeft(p), keeps = perk === 'keep' || p.perks.includes('keep');
  if (!left.some(x => x.id === perk)) perk = '';
  if (keeps && !kept) kept = p.kept;
  $('reissue').querySelector('h2').textContent = `Reissue: publish Issue No. ${next}`;
  $('reissue').querySelector('.about').textContent = `Start over from level 1 as the next issue: harder, ${left.length ? 'but with one more perk, for good' : 'with all your perks'}. You never have to.`;
  $('perk-title').textContent = left.length ? 'Pick a perk' : 'You have every perk';
  $('perks').replaceChildren(...PERKS.map(x => {
    const own = p.perks.includes(x.id), on = perk === x.id;
    const b = button('perk' + (on ? ' on' : ''), [sticker(x.art), make('strong', '', x.name), make('span', '', x.text), ...(own ? [make('small', 'done', [drawing(TICK), 'Yours'])] : [])], () => choose(() => { perk = x.id; }));
    b.disabled = own || !ready; b.setAttribute('aria-pressed', on);
    return make('li', '', [b]);
  }));
  $('keepsake').hidden = !keeps || !ready;
  $('keepsake').replaceChildren(make('h3', '', 'Which skill do you keep?'), make('div', '', SKILLS.map(s => {
    const b = button('keep' + (kept === s.id ? ' on' : ''), [sticker(s.id), s.name], () => choose(() => { kept = s.id; }));
    b.setAttribute('aria-pressed', kept === s.id);
    return b;
  })));
  $('needs').replaceChildren(...reissueNeeds(p).map(([label, have, need]) => make('li', have >= need ? 'met' : '', [make('span', '', label === 'Ink' ? 'Ink, to print it' : label), make('b', '', have >= need ? [drawing(TICK), String(need)] : `${have} / ${need}`)])));
  $('issue-rules').replaceChildren(make('li', '', [make('b', '', 'Each'), make('span', '', `Levels take ${RULES.issueXp * 100}% more XP, up to No. 5.`)]), ...Object.entries(ISSUE_RULES).map(([n, text]) => make('li', n <= p.issue ? 'past' : n == next ? 'next' : '', [make('b', '', `No. ${n}`), make('span', '', text)])));
  const why = !ready ? 'You don’t have everything yet' : left.length && !perk ? 'Pick a perk first' : keeps && !kept ? 'Pick the skill you keep' : '';
  $('publish').disabled = !!why; $('publish-why').textContent = why;
  if (focused >= 0) choices()[focused]?.focus({ preventScroll: true });
  if (why) delete $('publish').dataset.asked;
  if (!$('publish').dataset.asked) $('publish').replaceChildren(`Publish Issue No. ${next}`, priceTag(REISSUE_INK));
}
function publish() {
  const next = reissue(save.progress, perk, kept);
  if (!next) return draw();
  if (!save.startOver(next)) { delete $('publish').dataset.asked; draw(); $('publish-why').textContent = NOT_SAVED[save.why]; return; }
  perk = ''; kept = '';
  nextRound(); Sound.play('level');
  news = `Issue No. ${next.issue} is out! ${ISSUE_RULES[next.issue] || 'As hard as it gets.'}`;
  draw();
}

// The same button in the list and in the bar at the top
function buyLookButton(look) {
  const b = button('main', ['Buy', priceTag(look.price)], e => { if (buyLook(save.progress, look.id)) { checkGoals(save.progress); Sound.play('drop'); save.write(); if (ownsLook(save.progress, look.id)) wearLook(look.id); draw(); if (!e.detail) $('tab-themes').focus(); } });
  b.disabled = save.progress.ink < look.price;
  return b;
}
function drawTrying() {
  const look = LOOKS.find(l => l.id === trying);
  $('trying').hidden = !look;
  const now = `${trying} ${save.progress.ink}`;
  if ($('trying').dataset.now === now) return;   // or a screen reader says it again with every letter
  $('trying').dataset.now = now;
  $('trying').replaceChildren(...(look ? [make('span', '', `Trying on ${look.name}`), buyLookButton(look), button('second', 'Stop', () => { tryLook(''); draw(); })] : []));
}
function drawThemes() {
  const p = save.progress, worn = wornLook();
  const row = (word, marks) => make('div', 'mini-row', [...word].map((c, i) => make('b', marks[i] || '', c)));
  $('looks').replaceChildren(...LOOKS.map(look => {
    const bars = n => Array.from({ length: n }, () => make('span'));
    const mini = make('div', 'mini', [
      make('div', 'mini-title', ['Spell ', make('span', 'wrong', 'Issue')]),
      make('div', 'mini-sheet', [
        make('div', 'mini-notes', [make('span', 'dot'), ...bars(1), make('span', 'dot pay'), ...bars(1), make('span', 'dot'), ...bars(1)]),
        make('div', 'mini-table', [row('SPELL', ['no', 'near', 'no', 'hit', 'no']), row('ISSUE', []), make('div', 'mini-keys', [...'QWERTYUASDFGHJ'].map(c => make('i', '', c)))]),
        make('div', 'mini-notes mini-facts', bars(4))])]);
    mini.dataset.look = look.id; mini.setAttribute('aria-hidden', 'true');
    const redraw = fn => e => { fn(); draw(); if (!e.detail) ($('looks').querySelector(`[data-id="${look.id}"] button:not(:disabled)`) || $('tab-themes')).focus(); };
    const acts = [];
    if (ownsLook(p, look.id)) acts.push(worn === look.id && !trying ? make('span', 'using', [drawing(TICK), 'In use']) : button('main', 'Use', redraw(() => wearLook(look.id))));
    else {
      acts.push(buyLookButton(look), trying === look.id ? button('second', 'Stop trying', redraw(() => tryLook(''))) : button('second', 'Try it on', redraw(() => tryLook(look.id))));
      if (p.ink < look.price) acts.push(make('small', '', `${look.price - p.ink} Ink short`));
    }
    const card = make('li', '', [mini, make('h3', '', look.name), make('p', 'text', look.text), make('div', 'act', acts)]);
    if (worn === look.id && !trying) card.className = 'worn';
    card.dataset.id = look.id;
    return card;
  }));
}

function drawGoals() {
  const p = save.progress, r = p.records;
  $('aim-groups').replaceChildren(...GOAL_GROUPS.map((title, n) => {
    const goals = GOALS.filter(g => g.group === n), reached = goals.filter(g => r.goals.includes(g.id)).length;
    return make('section', '', [make('div', 'aim-top', [make('h3', '', title), make('span', '', `${reached} of ${goals.length}`)]), make('ul', '', goals.map(g => {
      const done = r.goals.includes(g.id), have = g.need > 1 ? Math.min(g.have(p), g.need) : 0;
      const about = [make('strong', '', g.name), make('span', 'text', g.text)];
      if (done) about.push(make('span', 'done', [drawing(TICK), r.unseen.includes(g.id) ? 'Just reached' : 'Reached']));
      else if (g.need > 1) { const bar = make('span', 'bar', [make('i')]); bar.firstChild.style.width = `${100 * have / g.need}%`; about.push(make('span', 'far', [bar, `${have} / ${g.need}`])); }
      return make('li', done ? '' : 'open', [sticker(g.art), make('div', '', about)]);
    }))]);
  }));
  const fast = fastest(r), figures = [...(p.issue > 1 ? [['Issue', `No. ${p.issue}`]] : []), ['Words solved', `${r.solved} of ${r.played}`], ['Solves in a row now', r.run], ['Most in a row', r.bestRun], ['Fastest solve', fast ? plural(fast, 'guess', 'guesses') : 'None yet'],
    ['Matches finished', r.matches], ['All 5 solved', r.perfect], ['Best match', `${r.bestMatch} XP`]];
  $('figures').replaceChildren(...figures.map(([k, v]) => make('div', '', [make('dt', '', k), make('dd', '', String(v))])));
  const most = Math.max(1, ...r.guesses);
  $('spread').replaceChildren(...r.guesses.map((n, i) => {
    const bar = make('i'); bar.style.width = `${100 * n / most}%`;
    return make('li', '', [make('span', '', i === LONGEST - 1 ? `${LONGEST}+` : String(i + 1)), make('span', 'sr', ' guesses: '), make('span', 'bar', [bar]), make('b', '', String(n))]);
  }));
  $('beaten').replaceChildren(...BOSSES.map(b => make('li', r.bosses[b.id] ? '' : 'open', [sticker(b.id), make('span', '', b.name), make('b', '', r.bosses[b.id] ? `${r.bosses[b.id]}×` : 'Not yet')])));
}

// ---------- keys and clicks ----------
function show(name) {
  if (screenName === 'goals' && name !== 'goals' && save.progress.records.unseen.length) { save.progress.records.unseen = []; save.write(); }
  if (name !== screenName) { perk = ''; kept = ''; delete $('publish').dataset.asked; pending = null; told = ''; picks++; }
  screenName = name; draw(); scrollTo(0, 0);
}

for (const line of ['qwertyuiop', 'asdfghjkl', '>zxcvbnm<']) {
  const row = $('keys').appendChild(make('div'));
  for (const c of line) {
    const b = row.appendChild(make('button', c === '>' || c === '<' ? 'wide' : '', c === '>' ? 'Enter' : c === '<' ? 'Del' : c));
    b.type = 'button';
    b.dataset.key = c === '>' ? 'enter' : c === '<' ? 'back' : c;
  }
}
// Del repeats while it is held, like on a real keyboard
let holding = 0, held = false;
const letGo = () => { clearTimeout(holding); holding = 0; };
addEventListener('pointerdown', e => {
  letGo(); held = false;
  if (e.button || e.target.closest?.('button')?.dataset.key !== 'back') return;
  const more = () => { held = true; press('back'); holding = typed ? setTimeout(more, 70) : 0; };
  holding = setTimeout(more, 400);
});
for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, letGo);
$('keys').addEventListener('contextmenu', e => { if (holding || held) e.preventDefault(); });   // what a long press opens on some phones
$('keys').addEventListener('click', e => {
  const b = e.target.closest('button'), after = held && e.detail; held = false;
  if (b && !(after && b.dataset.key === 'back')) press(b.dataset.key);   // the click at the end of a hold is not one more letter
});
$('tab-play').addEventListener('click', () => show('play'));
$('tab-skills').addEventListener('click', () => show('skills'));
$('tab-themes').addEventListener('click', () => show('themes'));
$('tab-goals').addEventListener('click', () => show('goals'));

$('open-reissue').addEventListener('click', e => { show('reissue'); if (!e.detail) $('reissue').querySelector('h2').focus(); });
$('not-yet').addEventListener('click', () => show('skills'));

// Two clicks, so one slip loses nothing
function askTwice(b, question, act) {
  let timer, askedAt;
  b.addEventListener('click', e => {
    if (e.detail > 1 || (b.dataset.asked && performance.now() - askedAt < 400)) return;   // a double-click is not a yes
    clearTimeout(timer);
    if (b.dataset.asked) { delete b.dataset.asked; act(); return; }
    askedAt = performance.now(); b.dataset.asked = 'yes'; b.textContent = typeof question === 'string' ? question : question();
    timer = setTimeout(() => { delete b.dataset.asked; draw(); }, 4000);
  });
}
askTwice($('quit'), 'Click again to give up', () => { quit(save.round); typed = ''; changed(); });
askTwice($('publish'), () => lostBy() ? `Click again: start over, and lose ${lostBy()} for good` : 'Click again: start over now', publish);
askTwice($('restart'), () => lostBy() ? `Click again: start over, and lose ${lostBy()} for good` : 'Click again: start over from level 1', () => { if (save.startOver()) nextRound(); else { told = NOT_SAVED[save.why]; draw(); $('told').scrollIntoView({ block: 'nearest' }); } });
for (const b of backs) askTwice(b, 'Click again to swap to it', () => swapped(save.goBack(b.dataset.game), () => `You are back at ${holds(save.progress)}. The game you left is in the list.`));
$('backup').addEventListener('click', saveBackup);
$('load').addEventListener('click', () => $('load-file').click());
$('load-file').addEventListener('change', e => pickBackup(e.target));
// Both buttons go away when pressed: with the keyboard, the focus moves to the button that asked
const answered = e => { if (!e.detail && !$('skills').hidden) $('load').focus({ preventScroll: true }); };
$('replace').addEventListener('click', e => { if (pending) { swapped(save.load(pending.found), () => 'Backup loaded.'); answered(e); } });
$('keep-mine').addEventListener('click', e => { pending = null; told = 'Nothing was changed.'; draw(); answered(e); });
$('reload').addEventListener('click', () => location.reload());

addEventListener('keydown', e => {
  if ($('help').open) return;   // reading how to play: nothing may reach the word behind it
  if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button')) return e.preventDefault();   // a held key presses a button once
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || screenName !== 'play') return;
  const key = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : /^[a-z1-4]$/i.test(e.key) ? e.key.toLowerCase() : null;
  if (!key || (e.repeat && key !== 'back')) return;
  if (key === 'enter' && e.target.closest?.('button') && !(typed && e.target.id === 'theater')) return;   // the focused button takes it, but after Theater mode people type on
  e.preventDefault();
  press(key);
});
// A clicked button must not keep the focus, or Enter would press it again instead of sending the guess.
addEventListener('click', e => { if (e.detail && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); });
// Another tab played on: take over what it saved
addEventListener('storage', e => {
  if (e.key === THEME_KEY) return showLook(trying || wornLook());
  if (e.key === LOOK_KEY) { trying = ''; showLook(wornLook()); return draw(); }
  if (e.key === SAVE_KEY + '-before') { for (const b of backs) delete b.dataset.asked; return draw(); }   // the question was about another game
  if (e.key !== null && e.key !== SAVE_KEY) return;
  if (save.read()) replaced(); else draw();
});
// The browser's Back button can bring this page back as it was left
addEventListener('pageshow', e => { if (e.persisted && save.blocked()) draw(); });

showLook(wornLook());
if (save.round) draw(); else nextRound();
