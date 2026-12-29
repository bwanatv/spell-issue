# Reissue (prestige)

The prestige system: once you have everything, start over with benefits. **Each issue gets harder**, and **you pick your perks**.

The name is a pun on Spell Issue: you finish Issue No. 1 and publish Issue No. 2. The number is the badge, in a red circle at the title. The rules are in `reissue.js`, the page opens from the bottom of Skills (the top bar has no room for a 5th tab).

## When
Level 15, all 14 skills, all 12 upgrades and **500 Ink**. Always optional. The price is there because nothing else is left to buy once the themes are owned.

- **Starts over:** level, XP, Ink, skills, upgrades, and the match in play ends.
- **Stays:** themes, stars, goals, records, issue number, perks.
- "Start over from level 1" (on Skills) keeps the issue and the perks too, but not the stars.

## Harder each time
The changes stack. Each issue up to No. 5 also needs 10% more XP per level (so 40% more in the end; stars always cost 3,000).

| Issue | New rule |
|---|---|
| 2 | Hard words show up sooner: the word mix is one step ahead |
| 3 | Word 3 is a boss word too, another boss than word 5 if there are enough |
| 4 | Boss words have two twists, but pay as one |
| 5 | Word 1 of each match has one row less |

After issue 5 only the number goes up.

**Why 10% more XP:** the extra bosses pay so well that without it issue 4 took *fewer* words than issue 1 (88 instead of 97). When in doubt, the game takes too long rather than being too easy.

**Changed from the plan:** issue 5 was "one word has a row less, and you choose which". That would ask a question in every match.

## Perks
Pick one each time, for good. After five there are none left.

| Perk | What it does |
|---|---|
| Keepsake | Keep one skill, with its upgrade, from level 1. You choose the skill again at every reissue |
| Old Notes | Start at level 3 with the Ink for those 2 skills |
| Wide Margins | 4 bonuses to choose from instead of 3 |
| Head Start | Every match begins with a random bonus that lasts |
| Free Reroll | The first reroll of a match is free, the next cost 5, 10 ... |

- Perks give speed and choice, not more help with letters. Perks that give Ink or cheaper upgrades were dropped, there is enough Ink.
- No level-up Ink for a skill that was kept: that gift is there to buy the skill.
- A match keeps its own copy of the issue and the perks.

## How it tests
`node sim/issues.js` (3 minutes, saved in `sim/issues.txt`), random bonuses, no perks. Matches to level 15 for the average player, help / pay skills:

| Issue | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Matches | 19 / 20 | 21 / 22 | 22 / 23 | 24 / 26 | 27 / 29 |
| Words won at level 15 | 96 / 86% | 96 / 87% | 94 / 85% | 93 / 83% | 92 / 79% |

- The computer player has at least 850 Ink left at level 15, enough for the 500.
- Issue 2 changes little at level 15 itself, the words are the hardest there anyway. It is felt on the way up.
- Perks are not in these numbers; they make it a bit faster.

## Ideas, not picked
- Rewards at fixed issues: a theme Ink can't buy, a 4th slot for Pay skills only, new skills, gold tiles.
- Only Help or only Pay skills for a whole issue, for a badge. A random quirk per issue. Spending stars on perks.
- A third upgrade for some Pay skills, sold from issue 2: more to spend Ink on.
