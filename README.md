# Spell Issue

![Spell Issue: guess words, buy skills, beat the boss](art/preview.png)

A word-guessing game with a twist: every word earns XP and Ink, and you spend them on skills that change how you play the next one.

**Play it: [spellissue.bwana.tv](https://spellissue.bwana.tv)** (free, in your browser, no account)

- **Matches of 5 words,** with a bonus to pick between them and a boss word at the end
- **14 skills** to unlock over 15 levels, most with an upgrade. You can only use 3 at a time
- **Six themes,** each with its own lettering and layout, in light and dark
- **Reissue:** once you have everything, start over as the next issue. It gets harder, and you keep a perk
- Works on phones and with a keyboard

## Run it yourself
Download this folder and open `index.html`. That's all: plain HTML, CSS and JavaScript, no build step, no server, nothing to install. To put it online, upload the folder to any host for static pages.

Your progress stays in your own browser. The code here has no tracking. The version on spellissue.bwana.tv also counts visits with Cloudflare Web Analytics.

## Change it
| File | What it does |
|---|---|
| `rules.js` | one word: guesses, skills, pay, levels, shop, themes for sale |
| `match.js` | 5 words with bonuses and a boss |
| `reissue.js` | starting over as the next issue |
| `records.js` | goals and records |
| `save.js` | keeps progress in the browser, backup files |
| `app.js`, `style.css`, `themes.css` | the page and how it looks |
| `help.js`, `theme.js`, `sound.js`, `confetti.js` | the "How to play" popup, light and dark, sounds, confetti |
| `words.js`, `guesses.js` | the answers and the accepted words |
| `sim/` | a computer player that tests the balance |

More in `docs/`: [the design](docs/game-design.md), [the code](docs/game.md), [Reissue](docs/reissue.md) and [the balance tests](docs/balance.md).

Tests need [Node.js](https://nodejs.org) 22 or newer: `node tests/test.js` for the rules, and `node tests/page.js` to play the real page in a hidden Chrome or Edge. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licenses
- **Code and texts,** everything outside `art/` and `fonts/`: [MIT](LICENSE).
- **Art,** everything in `art/`, also the drawings in `art/source/draw.js`: [CC BY-NC 4.0](art/LICENSE.txt), so not for commercial use. It was drawn for this game and finished with **Kling AI**; please keep that credit.
- **Fonts** in `fonts/`: SIL Open Font License, see `fonts/licenses/` and `fonts/poppins.txt`.
- **Accepted words:** from ENABLE, a word list in the public domain.

**Making your own version? Please give it your own name and address,** so players can tell the games apart. "Spell Issue" and the Bwana name are not part of the licenses.
