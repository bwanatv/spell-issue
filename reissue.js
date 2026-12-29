// Reissue: once you have everything, start over as the next issue, harder and with one more perk. No page, no saving. See docs/reissue.md.
'use strict';

const REISSUE_INK = 500;
// What each issue adds. They stack. The rules themselves are in rules.js (word mix, rows, XP per level) and match.js (bosses), which look at `issue`.
const ISSUE_RULES = { 2: 'Hard words show up sooner.', 3: 'Word 3 is a boss word too.', 4: 'Boss words have two twists.', 5: 'Word 1 of each match has one row less.' };
const PERKS = [   // art is a sticker
  { id: 'keep', art: 'pm', name: 'Keepsake', text: 'Keep one skill, with its upgrade, from level 1.' },
  { id: 'notes', art: 'sd', name: 'Old Notes', text: 'Start at level 3, with the Ink for its 2 skills.' },
  { id: 'wide', art: 'ss', name: 'Wide Margins', text: 'Pick from 4 bonuses instead of 3.' },
  { id: 'start', art: 'lc', name: 'Head Start', text: 'Every match begins with a random bonus.' },
  { id: 'free', art: 'reroll', name: 'Free Reroll', text: 'The first reroll of a match is free.' },
];
const perkOf = id => PERKS.find(p => p.id === id);
const NOTES_LEVEL = 3;

// [label, have, need]
const reissueNeeds = p => [['Level', p.level, MAX_LEVEL], ['Skills', p.owned.length, SKILLS.length], ['Upgrades', p.upgraded.length, SKILLS.filter(s => s.up).length], ['Ink', p.ink, REISSUE_INK]];
const canReissue = p => reissueNeeds(p).every(([, have, need]) => have >= need);
const perksLeft = p => PERKS.filter(x => !p.perks.includes(x.id));

// Level 1 again. Stays: themes, records, words seen lately, issue, perks and the kept skill.
function startAgain(old) {
  const { looks, records, recent, issue, perks, kept } = old, p = { ...newProgress(), looks, records, recent, issue, perks: [...perks], kept };
  if (perks.includes('keep') && kept) {
    p.owned = [kept]; p.equipped = [kept];
    if (skillOf(kept).up) p.upgraded = [kept];
  }
  if (perks.includes('notes')) {
    p.level = NOTES_LEVEL;
    for (const s of SKILLS) if (s.level <= p.level && !p.owned.includes(s.id)) p.ink += s.price;
  }
  return p;
}

// The progress of the next issue, or null when something is missing. `perk` is '' only when there are none left; `kept` is a skill, for Keepsake.
function reissue(old, perk, kept) {
  if (!canReissue(old) || (perksLeft(old).length ? !perksLeft(old).some(x => x.id === perk) : perk)) return null;
  const perks = [...old.perks, ...(perk ? [perk] : [])], keeps = perks.includes('keep');
  if (keeps && !skillOf(kept)) return null;
  return { ...startAgain({ ...old, issue: old.issue + 1, perks, kept: keeps ? kept : '' }), stars: old.stars };
}

if (typeof module !== 'undefined') module.exports = { REISSUE_INK, ISSUE_RULES, PERKS, perkOf, reissueNeeds, canReissue, perksLeft, startAgain, reissue };
