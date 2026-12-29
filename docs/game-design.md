# Game design

A word-guessing game with a Balatro-style twist: earn XP and Ink, level up, unlock skills, buy them, equip 3. How the numbers were tested: `balance.md`.

## A round
One word, 5 letters, 6 guesses, no clock. Level, XP, Ink and owned skills carry over from word to word.

**Two kinds of progress:** a sense of progress inside a match, and meta progress outside it. Balancing the two is the challenge. Inside: bonuses that stack up. Outside: levels, Ink and skills.

## A match
5 words with a bonus to pick between them.
- After words 1 to 4 you pick 1 of 3 random bonuses, also after a miss. A picked bonus isn't offered again in that match.
- **Giving up earns no bonus**, or skipping words would still pay.
- XP and Ink are paid after each word, as before. The bonuses end with the match; levels, Ink and skills stay.
- Solving all 5 pays 15 Ink. The end of the match shows all 5 words and the total; the match with the most XP is kept as the best.
- There is no way to lose or leave a match: a miss only costs the pay of that word.

| Bonus | What it does | Lasts |
|---|---|---|
| Extra Credit | each solve +25 XP | match |
| Neat Handwriting | each letter in the right spot +5 XP | match |
| Short and Sweet | each row left over +10 XP | match |
| Ink Refill | each solve +3 Ink | match |
| Eraser | each word starts with 1 wrong letter off the keyboard | match |
| Second Draft | 1 extra row (6 with a bet) | next word |
| Easy A | an easy word, offered from level 4 | next word |
| Pocket Money | 8 Ink | paid at once |

**Reroll:** swap the bonuses on offer for others. 5 Ink, and 5 more for each further one in the same match. Bonuses that were just on offer only come back when there are not enough others left; the button then says how many are new. That happens before word 5, and at levels 1 to 3 also before word 4. With no others left it can't be used (only with the perks Wide Margins or Head Start).

Bonuses are not skills: Purist still works with Eraser. They follow the fair-play rules below, add and never multiply (a bet doesn't double them, Last Chance doesn't halve them), and keys taken by Eraser count for Junk Dealer.

### The boss word
Word 5 has a twist and pays more. Solving it pays **75 XP and 5 Ink** on top; bets and Last Chance don't change that. The twist is picked when the match starts and shown from word 1, so bonuses and skills can be chosen for it.

| Boss | Twist | When |
|---|---|---|
| Short Paper | 1 row less (4 with a bet) | always |
| Strict Teacher | every guess keeps the greens in place and uses the yellows again | always |
| Big Word | a hard word; Easy A isn't offered before it | up to level 11 |
| Closed Book | Help skills are off, so Purist pays | a Help skill is equipped when the match starts |
| Unpaid Work | Pay skills are off, no bet either | a Pay skill is equipped when the match starts |

- Bonuses work as always: Second Draft makes up for Short Paper, and that is fine.
- A switched off Hot Streak doesn't pay but keeps counting.
- Strict Teacher asks only for letters from guesses, not ones shown by a skill.

## Words get harder
`../words.js` holds 1,185 answers in 3 tiers, sorted by how hard the computer players find them: everyday words (`sim/answers.js`) plus familiar but awkward ones (`sim/tricky.js`), never obscure ones. 91 slurs, swear words and sexual words from the original word list (ENABLE) are not accepted as guesses either; `tests/test.js` checks that they stay out. The round shows its tier.

| Level | Easy | Tricky | Hard |
|---|---|---|---|
| 1 to 3 | 80% | 20% | 0 |
| 4 to 7 | 50% | 40% | 10% |
| 8 to 11 | 25% | 45% | 30% |
| 12 to 14 | 10% | 40% | 50% |
| 15 | 0 | 30% | 70% |

Examples: easy *music, party*; tricky *villa, chewy*; hard *fuzzy, jolly, watch*.

## Rewards

| What you do | XP | Ink |
|---|---|---|
| A letter lands in the right spot (first time this round) | 10 | 0 |
| Solve the word | 150 | 10 |
| Solve a tricky / hard word | +25 / +50 | 0 |
| Solve the boss word | +75 | +5 |
| Each row left over when you solve | 20 | 0 |
| Run out of guesses | keep the letter XP | 4 |
| Give up on a word | keep the letter XP | -5, or what you have if that is less |
| Level up | | the price of the skill it unlocks |
| Right letter, wrong spot (yellow) | 0 | 0 |
| A spot shown by a skill | 0 | 0 |

- **Ink** is the currency.
- The level-up gift covers the new skill exactly, so it is always affordable. Ink from rounds pays for upgrades.
- Giving up costs Ink, so skipping words until an easy one comes doesn't pay. It never eats into a level-up gift.
- After level 15, every 3,000 XP gives a star and 25 Ink, so XP still counts.

## Levels and skills
You start at level 1. "II" is the upgrade and costs the same as the skill. Kind: **Help** makes the word easier, **Pay** earns more. Level 15 should take about 20 matches.

| Level | XP for it | Total XP | Skill | Kind | Price | What it does | II |
|---|---|---|---|---|---|---|---|
| 2 | 400 | 400 | **Key Sweep** | Help | 30 | When a round starts, 2 letters that are not in the word leave the keyboard | 3 letters |
| 3 | 700 | 1,100 | **Golden Spot** | Pay | 30 | One random spot is gold: get it right by guess 3 for +20 XP | 2 gold spots |
| 4 | 1,000 | 2,100 | **Word Scan** | Help | 30 | Shows how many spots are vowels (A E I O U) | Also: does a letter appear twice? |
| 5 | 1,400 | 3,500 | **Lucky Peek** | Help | 40 | After every other guess (2 and 4), shows one letter in its spot, but only if you know 1 spot or none | Starts one guess earlier (1, 3 and 5) |
| 6 | 1,700 | 5,200 | **Free Miss** | Help | 40 | Once per round, a guess with no green and no yellow costs no row | Twice |
| 7 | 2,000 | 7,200 | **Tip-Off** | Help | 40 | Names one letter in the word, not where it goes | none |
| 8 | 2,200 | 9,400 | **Early Bird** | Pay | 40 | Solve within 3 rows: +10 Ink | Within 4 rows |
| 9 | 2,400 | 11,800 | **Green Thumb** | Pay | 40 | Letters you place before the solving guess pay double XP | none |
| 10 | 2,500 | 14,300 | **Hot Streak** | Pay | 40 | +2 Ink per solve in a row before this one, up to +10 | Up to +16 |
| 11 | 2,600 | 16,900 | **Snowplow** | Help | 60 | A guess that puts no new letter in its spot removes 2 wrong letters, so it helps when you are stuck | 3 letters |
| 12 | 2,800 | 19,700 | **Junk Dealer** | Pay | 60 | On a solve, +2 Ink per key taken off the keyboard | +3 Ink |
| 13 | 3,000 | 22,700 | **Purist** | Pay | 80 | With no Help skill equipped, a solve pays +75 XP and +5 Ink | +150 XP and +10 Ink |
| 14 | 3,200 | 25,900 | **Last Chance** | Help | 60 | Miss guess 6 but know 4 spots: you get a 7th guess, for half the solve pay | Know 3 spots |
| 15 (MAX) | 3,500 | 29,400 | **Double or Nothing** | Pay | 80 | Bet before the round: 5 rows, double solve XP and Ink, a miss pays only 2 Ink | Triple |

All 14 skills cost 670 Ink, all 12 upgrades 590 Ink.

## Themes
Bought with Ink, only for the look. Each has its own paper, ink color and layout.

| Theme | Ink | Light / dark | Layout |
|---|---|---|---|
| Spelling Sheet | free | ruled paper / at night | notes left of the margin |
| Chalk Talk | 100 | whiteboard / chalkboard | framed, notes on the right |
| Blueprint | 150 | graph paper / white on blue | notes in a title block, lower right |
| Type Cast | 150 | typed page / dark page | notes on the desk, underlined letters, round keys |
| Front Page | 200 | newspaper / late edition | name across the top, three columns, crossword tiles |
| Insert Coin | 250 | old handheld / arcade | three columns in a cabinet |

- All five cost 850 Ink, about 10 to 15 matches of Ink from rounds. For sale from level 1, so early on it is a choice between a theme and an upgrade. Someone who spends a level-up gift on a theme (or on rerolls) has to earn that skill's price again.
- "Try it on" shows a theme in the real game until the next word or a reload.
- Starting over takes the levels, Ink and skills, not the themes.
- A theme never changes what can be seen: green, yellow and gray stay, and every text passes the contrast test.

## Goals and records
A page of its own. 18 goals in three groups of 6 (Warm-up, Getting good, Showing off), each with a sticker that gets its color when the goal is reached. The list is in `records.js`.

- **Goals pay nothing.** There is already more Ink than things to buy.
- Warm-up goals suit someone who solves few words: one word, a finished match, 3 in a row.
- Records: words solved, solves in a row, fastest solve, matches, best match, guesses per solve, bosses beaten.
- Both stay when the player starts over.

## Slots
Own everything, equip **3** per round, **at most 2 of them Help**. Locked until the round ends. Three slots force a choice, and three icons are easy to read at a glance.

Example sets: **Junkyard** (Key Sweep, Snowplow, Junk Dealer), **Gambler** (Purist, Double or Nothing, Early Bird), **Grinder** (Golden Spot, Green Thumb, Purist), **Safe** (Lucky Peek, Last Chance, Hot Streak).

## Rules that keep it fair
1. **Lucky Peek stops once 2 spots are known**, so it never gives away any of the last three letters. "Known" means green or shown by a skill.
2. Skills name at most 2 letters of the word per round (Lucky Peek and Tip-Off together).
3. Skills remove at most 8 keys per round, only letters not tried yet. Removed keys can't be typed.
4. **Three Words:** a skill shows or removes something only if at least 3 accepted words still fit the screen, 2 of them from the answer list. Otherwise it tries another letter. If Lucky Peek has nothing safe to show, it removes a wrong key.
5. Bonuses add, never multiply. Row XP and the tricky/hard word bonus are never doubled.
6. Lucky Peek never shows a gold spot.
7. Last Chance pays half of the solve XP and Ink, rounded up. Letter XP and Junk Dealer stay full, and so does the tricky/hard word bonus.
8. The Double or Nothing bet is made before any skill shows something. Only a placed bet turns off Free Miss and Last Chance. A missed bet also loses the letter XP. Giving up on a bet loses the letter XP and costs the same 5 Ink.
9. Early Bird counts rows, so a free miss doesn't count.
10. A miss, a quit or taking Hot Streak off resets the streak.
11. The word and all random picks are saved with the round, so reloading changes nothing.

## Dropped ideas
- A free green letter at the start: takes away the opening.
- Turning yellows green, or showing all letters: solves the word by itself.
- Listing the words still possible: the game becomes picking from a list.
- Rerolling the word: lets you hunt for easy ones.
- A 4th slot as a skill: everyone would take it.
- Anything with a timer: the twist is skills, not speed.
