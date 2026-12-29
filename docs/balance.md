# Balance test

Tested 2026-12-27 with `sim/sim.js`, a computer player on 1,186 answers (`../words.js`; one was taken out afterwards) and 7,450 other accepted words (`../guesses.js`; 91 slurs and rude words were taken out after this test). All numbers here are printed by the scripts and saved in `sim/*.txt`, except the Snowplow comparison.

**It is not a human.** Its two strengths (average, weak) are guesses, not measured players. It knows the answer list, so words that are hard because people don't think of them count as easier than they are. It forgets some clues, so the ranking of skills is rough. Real play decides.

## Run it
In `sim/`: `node run_all.js` (everything, about 10 minutes), or `node sim.js calibrate|careers|loadouts [average|weak]`. `node delivery.js` shows how often a skill is allowed to act. `node make_words.js` (a few minutes) sorts the words again after a change to `answers.js` or `tricky.js`. Expect about 165 words near a border to change tier too: the tiers in the game were made before those words were taken out of the accepted list. The numbers to tune are in `CFG` and `SKILLS` at the top of `sim.js`. Change `game-design.md` and `sim.js` together.

## Progress
Rounds played at each level-up (median, help-first set, no upgrades):

| Level | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Average | 2 | 5 | 9 | 15 | 21 | 29 | 38 | 48 | 57 | 67 | 77 | 88 | 100 | 113 |
| Weak | 3 | 7 | 12 | 19 | 27 | 37 | 48 | 59 | 71 | 83 | 96 | 109 | 124 | 140 |

- MAX after 108 to 129 rounds (average) and 127 to 185 (weak), without matches. With matches it is faster, see Matches: about 20 matches for the average player, which is the goal.
- Every skill can be bought the moment it unlocks: the level-up gift equals the price.
- A player who buys upgrades along the way has all 12 at MAX, and 470 to 560 Ink left (median, without matches).

## Harder words
Win rate by level, from `calibrate.txt`:

| From level | Average, no skills | Average, Lucky Peek II + Word Scan II | Weak, no skills | Weak, same skills |
|---|---|---|---|---|
| 1 | 93.9% | 99.3% | 67.7% | 94.2% |
| 4 | 91.6% | 98.6% | 65.1% | 92.0% |
| 8 | 88.6% | 97.4% | 61.1% | 89.5% |
| 12 | 85.7% | 96.3% | 57.0% | 87.2% |
| 15 | 83.5% | 95.1% | 53.6% | 85.2% |

## Win rate at level 15

| Equipped | Average | Weak |
|---|---|---|
| Nothing | 83.3% | 53.9% |
| Key Sweep / II | 88.5 / 90.8% | 62.1 / 66.4% |
| Word Scan / II | 88.5 / 91.5% | 66.7 / 72.9% |
| Lucky Peek / II | 89.2 / 91.2% | 67.4 / 74.0% |
| Free Miss / II | 87.4 / 87.4% | 60.5 / 62.3% |
| Tip-Off | 88.5% | 67.4% |
| Snowplow / II | 91.3 / 93.4% | 65.1 / 70.5% |
| Last Chance / II | 88.9 / 92.0% | 62.3 / 68.0% |
| Double or Nothing | 64.7% | 34.3% |
| Best set for winning, all II | 97.9% | 86.5% |

## Pay per round at level 15 (all II)

| Set | Average XP / Ink | Weak XP / Ink |
|---|---|---|
| Nothing | 231 / 9.0 | 154 / 7.2 |
| Junkyard | 271 / 27.1 | 217 / 23.4 |
| Grinder | 399 / 17.3 | 275 / 12.6 |
| Gambler | 461 / 30.6 | 241 / 16.6 |
| Safe | 256 / 22.1 | 212 / 14.7 |

## Matches
`node matches.js` (about 11 minutes, saved in `matches.txt`) plays the real `rules.js` and `match.js` with the same two players, 60 careers per line. Small samples: differences of 1 or 2 words or percent mean nothing.

| Words to reach level 15 | No matches | Random bonuses | Always XP | Always Ink |
|---|---|---|---|---|
| Average, help skills / pay skills | 107 / 111 | 97 / 100 | 93 / 96 | 103 / 104 |
| Weak, help skills / pay skills | 123 / 148 | 110 / 133 | 106 / 126 | 116 / 136 |

- Bonuses and the boss word together add 7 to 18% XP (picked at random; most at level 1) and 2 to 5 Ink per word, the 15 Ink for all 5 included.
- **The boss word:** word 5 is won about 5 points less often than without a boss (79% instead of 84%, average over all players, sets and ways to pick), and with the old, shorter levels reaching level 15 took 1 to 3 words less. A set that always bets wins it more often than its other words, because Unpaid Work turns the bet off.
- Not modelled: rerolls, and preparing for the boss.
- Wins go from 2 points down to 6 up (random), at most 9 or 10 up with a betting set that always picks Easy A and Second Draft. Those bets then pay about 13% more XP for the average player and 20% for the weak one.
- Outside betting sets, the average player solves all 5 in 44 to 88% of matches, the weak one in 10 to 52%. With a bet on every word: 16% and 2%.
- **Ink left at level 15**, all 14 skills and 12 upgrades bought, random bonuses: about 850 with help skills and 1,500 with pay skills (average player). All five themes cost 850, so after those there is little left to buy but rerolls.

## Issues
Reissue has its own test, `sim/issues.js`: see `reissue.md`.

## Snowplow, before and after
Same words, level 15, 8,000 rounds each. Old: acts when a letter lands. New: acts when none does.

| | Allowed to act | Win rate, average (I / II) | Win rate, weak (I / II) |
|---|---|---|---|
| Old | 47 to 54% | 88.1 / 88.6% | 58.8 / 61.6% |
| New | 66 to 76% | 91.0 / 93.1% | 64.8 / 70.3% |

## Known weak spots
- With the best set the average player still wins 97.9% (98.8% before the harder words). Levers if real play is too easy: only hard words at 15, or more hard words in `tricky.js`.
- Snowplow is now the strongest single Help skill for the average player, and it is in all of that player's best sets. If it feels like a must-have, remove 1 key instead of 2.
- Free Miss II adds nothing for the average player (87.4% both).
- Hard words are mostly ones with a double letter or many look-alikes (jolly, watch, fight).
- Without upgrades the Double or Nothing bet loses XP for the weak player.
- `sim.js` and its tables play single words, without matches.
- Not modelled: playing around a skill on purpose, choosing when to bet, quitting, stars after MAX. Once all upgrades are bought, only themes and rerolls are left to spend Ink on.

## History
The levels were made longer on 2026-12-27: 29,400 XP to level 15 instead of 11,600 (about 8 matches), and 3,000 XP per star instead of 1,000. To change the length again, scale `levelXp` in `rules.js` and `sim/sim.js`; about 1,500 XP is one match for the average player.

Version 1 was fixed after a review: skills that couldn't be afforded, XP that was worthless after level 15, reveals that left one likely word, Lucky Peek II giving away one of the last three letters, letter XP that could beat solve XP, and a counting mistake in the bet's rows. Version 2 (these numbers) added word tiers and the new Snowplow.
