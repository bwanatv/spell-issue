// "How to play": the button beside the 5 boxes of the match, and its popup. The numbers come from the rules, so they can't get out of step.
'use strict';
{
  const box = $('help'), opener = $('how');
  let byKeyboard = false;

  const strong = text => make('strong', '', text);
  const bossWords = p => p.issue >= 3 ? [3, RULES.matchWords] : [RULES.matchWords];   // reissue.js

  // One row per question: [question, picture, paragraphs]
  function answers(p) {
    const bosses = bossWords(p), twists = p.issue >= 4 ? 'two twists' : 'a twist', drop = make('span', 'drop', [drawing(DROP)]), more = perksLeft(p).length > 0;
    const edition = make('b', 'edition', String(p.issue + 1)); edition.setAttribute('aria-hidden', 'true');   // the red number at the title. Not a crown: that means a boss
    const key = make('ul', 'color-key', [['hit', 'A', 'Right spot'], ['near', 'B', 'Wrong spot'], ['no', 'C', 'Not in the word']].map(([mark, letter, text]) => {
      const tile = make('b', mark, letter); tile.setAttribute('aria-hidden', 'true');
      return make('li', '', [tile, text]);
    }));
    const strip = make('ol', 'strip', Array.from({ length: RULES.matchWords }, (_, i) => make('li', '', bosses.includes(i + 1) ? [drawing(CROWN)] : [])));
    strip.setAttribute('aria-hidden', 'true');
    return [
      ['What do I do?', '', [
        make('p', '', `Find the hidden five-letter word, normally in ${RULES.rows} guesses. No clock. Theater mode hides all but the rows and the keyboard.`), key]],
      ['What is a boss word?', sticker('strict'), [
        make('p', '', [strong(bosses.length > 1 ? `Words ${bosses.join(' and ')} of every match, marked with a crown.` : 'The last word of every match, marked with a crown.'), ` A match is ${RULES.matchWords} words, with a bonus to pick in between.`]), strip,
        make('p', '', `It is still a hidden word, but with ${twists}, such as one row less or your Help skills turned off. You see it coming, so you can plan for it.`),
        make('p', '', `Solve it for ${RULES.bossXp} XP and ${RULES.bossInk} Ink more. There is no extra penalty for missing it.`)]],
      ['Why level up?', '', [
        make('p', '', [strong('Every level unlocks a new skill'), `, up to level ${MAX_LEVEL}, and gives you the Ink to buy it. Words get harder as you climb, but harder words pay more. Solving pays ${RULES.solveXp} XP, each letter in the right spot ${RULES.greenXp}.`])]],
      ['What do skills do?', '', [
        make('p', '', [make('strong', 'help', 'Help skills'), ' make the word easier to find, such as taking wrong letters off the keyboard. ', make('strong', 'pay', 'Pay skills'), ` earn you more XP or Ink. Under Skills, pick ${RULES.slots} to use, at most ${RULES.maxHelp} of them Help.`])]],
      ['Why do I want Ink?', '', [
        make('p', '', [drop, strong('Ink is what you spend.'), ` Each level-up covers its new skill. Spend the rest on upgrades, other bonuses to choose from, and themes. Solving a word pays ${RULES.solveInk}.`])]],
      ['What is Reissue?', edition, [
        make('p', '', [strong(`This game’s prestige: once you have everything, start over as Issue No. ${p.issue + 1} with ${more ? 'a perk you keep for good' : 'all your perks'}`), `${more ? `, such as starting at level ${NOTES_LEVEL}` : ''}. You need level ${MAX_LEVEL}, every skill and upgrade, and ${REISSUE_INK} Ink.`]),
        make('p', '', 'Your level, XP, Ink and skills start over, and the game gets harder. Themes, goals and records stay. It is up to you, at the bottom of Skills.')]],
    ];
  }

  function open(e) {
    byKeyboard = !e.detail;
    $('help-rows').replaceChildren(...answers(save.progress).map(([question, art, text]) =>
      make('section', question.includes('boss') ? 'big' : '', [make('div', 'question', [make('h3', '', question), ...(art ? [art] : [])]), make('div', 'answer', text)])));
    box.showModal();
    box.scrollTop = 0;
  }
  opener.addEventListener('click', open);
  $('help-close').addEventListener('click', () => box.close());
  // A click beside the sheet. Both halves of it, or selecting text and letting go outside would close it.
  let downOutside = false;
  const outside = e => { const r = box.getBoundingClientRect(); return e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  box.addEventListener('pointerdown', e => { downOutside = outside(e); });
  box.addEventListener('click', e => { if (downOutside && outside(e)) box.close(); });
  // The browser gives the focus back to the button. After a mouse click it must not stay there, or Enter opens this again instead of sending the guess.
  box.addEventListener('close', () => { if (!byKeyboard) opener.blur(); });
}
