# The game's code

- **One place for the numbers:** `RULES` and `SKILLS` in `rules.js`. `sim/sim.js` has its own copy for testing balance; `tests/test.js` fails when they differ. Change both, and `game-design.md`.
- **A round and the progress are plain objects**, saved together after every guess. Every random pick comes from the seed inside the round, so a reload changes nothing. Don't use `Math.random` in `rules.js`.
- **Three layers:** `rules.js` plays one word, `match.js` strings 5 together with bonuses, the page and `save.js` sit on top. Anything else that plays the game can call `dealWord`, `guess` and `finishWord` itself. The page never calls `newRound` or `finishRound` directly.
- **Pay comes at the end of the word**, not letter by letter, because a lost bet takes the letter XP back.
- **Skill changes count from the next word.** The round keeps its own copy of the skills it started with.
- **The page redraws after every click**, so buttons ignore the second half of a double-click and held keys. Otherwise the next click hits a different button (buying a skill took it straight off again).
- **Saves:** localStorage key `spell-issue`. A save that can't be read is kept under `spell-issue-broken`, and the game before "Start over", a reissue, a loaded backup or going back under `spell-issue-before` (more under "Saves" below). When adding a field to a round, check `goodRound` in `save.js`: a round that fails it is dropped. A new field needs a default in `readSave`, or everyone's word in play is lost. `pair` in `save.js` keeps the round and the match in step.
- **A boss** (`BOSSES` in `rules.js`) is chosen in `newMatch` and handed to `newRound` by `dealWord`. `match.twists` has a list of boss ids for each of the 5 words, usually empty; the round keeps its own list `twists`, `less` (rows taken by the issue) and `off` (skills it switched off). Never assume one boss, or word 5. `newMatch(seed)` without a progress gives a match without a boss.
- **A question that takes two clicks is cancelled when the choice it is about changes**, or the second click confirms something else (publishing an issue with another perk).
- **After a keyboard action that redraws, wait a moment** (`quietUntil`) before the button that gets the focus does something that can't be undone, or a second Enter presses it unread (reroll, then a bonus).
- Saves belong to the address the page is opened from: moving the folder or putting it on a website starts fresh.

## Saves
Progress is per browser and per address, so a backup file is the way to move it (Skills, "Your progress").
- **Version** (`SAVE_VERSION` in `save.js`): raise it only when an older build would lose data by reading the save. A save with no number is older and loads as before. A higher number is "newer", not broken: the page stops, writes nothing (`blocked()`, asked before every write) and offers a reload. **After raising it, rolling a release back locks out everyone who played the newer one.**
- **Anything that writes the save goes through `Save`**, or asks `save.blocked()` first.
- **Limits:** a loaded number can be anything someone typed. Progress numbers and rerolls are clamped (`CAPS`), a round or match out of bounds is dropped. A new field that is used in a loop, a sum or as text on the page needs a bound in `goodRound`, `goodResult` or `goodMatch`. Keep them far above real play: a round that fails is lost.
- **Backup file:** `game`, `version`, `date`, `progress`, `round`, `match`, `seal`. **A file changed by hand is refused:** the seal is a sum over the rest of the file (`sealOf`). It stops someone with a text editor, not someone who reads the code or changes the game in the browser's own tools; that needs accounts and a server. Never change `sealOf` after release, or every older backup is refused. `readBackup` is stricter than `readSave`: a file that would lose its word or match is refused. Nothing changes before the player says yes.
- **Earlier games** (`spell-issue-before`): up to 3, set aside by starting over, a reissue, a loaded backup or going back. One slot wasn't enough: starting over twice, or a reissue in between, replaced a level 15 game with a level 2 one. When the list is full the least far game goes (`farness`), and the question before it names that game. Never drop one without saying so.
- **Going back** is a swap (records and themes too, they are part of the game), so it can be undone. If a write fails, both games stay as they were. Without room to set the game aside, starting over is refused.
- **Another tab saved without this page noticing** (the browser's Back button does that): `blocked()` compares what is stored with what this page last saw, and takes the newer one over. If the stored save is gone or damaged, the open page keeps its game and saves it again, because that may be the last copy. If storage can't be read at all, nothing is written. So a test that writes to localStorage by hand must call `save.read()` after it.
- **A save that can't be read** is not written over until its copy (`spell-issue-broken`, for the list `spell-issue-before-broken`) is made.
- **`replaced()`** in `app.js` resets the page after the whole save is swapped. New page state belongs in it.

## Records and goals
- `records.js`: `GOALS` is the list. A goal either counts up to `need` (`have`) or is reached by the word just finished (`when`). `checkGoals` runs after every word, after buying something and when a save is read.
- They live in `progress.records` and stay when the player starts over. `streak` in the progress is something else: it only counts for Hot Streak.
- A new goal of the `have` kind is given to players who already did it, a `when` goal is not.
- **The top bar is full:** with 4 tabs it just fits in every theme. A 5th tab needs another place. The page test checks it.


## How to play
A button in the match row, beside the crown, and a popup that answers the player's questions. The boss word is the one people ask about most, so it gets the most room. All of it is `help.js`.
- **"Art made with Kling AI" in its title bar must stay**: Kling's terms want the name shown where the art is used. It sits there because the popup is just one window tall.
- **It sits in the match row, not the top bar**, which is full. The row must not get taller, or the board shrinks: the button's extra height hangs outside it.
- **Numbers come from `RULES`, and the boss text follows the issue** (word 3 from issue 3, two twists from issue 4). A new rule there needs a look at the text in `help.js`.
- **While it is open, no key may reach the game** (first line of the `keydown` handler in `app.js`), or letters land in the word and 1 to 4 pick a bonus behind it.
- **After a mouse click the button must not keep the focus** when the popup closes, or Enter opens it again instead of sending the guess.
- `node tests/page.js [folder] --help-only` checks just this, in every theme and size (about 90 seconds).

## Look
A school spelling sheet on a desk: Bwana blue ink, a red pen for mistakes (the squiggle under "Issue", also under a rejected word). Help skills are blue, Pay skills purple. Poppins, from `fonts/`.
- **Every ruled line belongs to a row of guesses.** Lines all over the page ran behind the text and looked messy.
- **No boxes around things on the sheet** unless they are a button, a tile or a skill slot. Notes sit left of the red margin line.
- **Light and dark** are two lists of the same color names at the top of `style.css`. Use a name, never a color of its own, and add new ones to both lists. `theme.js` follows the device until the player picks; the pick is kept under `spell-issue-theme`, apart from the save.
- **A new theme** (called "look" in the code): a line in `LOOKS` in `rules.js`, and in `themes.css` two color lists with every name the free one has, the lettering and the layout. `tests/test.js` checks names and contrast, `tests/page.js` takes pictures of each one: add its id there and look at them. Its layout goes inside the `min-width` blocks; phones keep one column.
- **A theme must not hide a state** (`.live`, `.named`, `.gone`) **and must not reach the previews**: write `:root[data-look=x]` for the game and `.mini[data-look=x]` for the preview. Type Cast got both wrong at first; `tests/page.js` checks it now.
- **Check every letter and digit of a new font**, at tile and key size. Pixelify Sans was dropped because C, Z and 5 read as O, 2 and S. Fonts must be free to use (OFL), with the license in `fonts/licenses/`.
- **The previews on the Themes page are small copies of each layout** (`.mini-sheet`, `.mini-notes`, `.mini-table`). When a theme's layout changes, change its preview too, near the end of `themes.css`.
- **The rule about the boss word** (`#twist`) takes room from the board through `--twist`; the page test checks that the keyboard still fits.
- **Used keys must differ clearly from unused ones** in every theme; contrast numbers don't show that, pictures do.
- The theme in use is kept under `spell-issue-look`, because it has to be known before the page is drawn. Which ones are owned is in the save, and `app.js` falls back to the free one.
- Text on any color needs a contrast of at least 4.5 to 1, in both lists.

## Theater mode
A button at the top left of the table (below the keyboard on phones) hides everything but the rows and the keyboard; pressing it again brings it all back. Free and off by default.
- **It stays on until it is pressed again**, also at the result and the bonus. Other pages always show the top bar, or there is no way back to the game.
- **Still shown:** the rule of a boss word and the messages, because without them a refused guess makes no sense. Hidden with the notes: what Word Scan found, and Give up.
- `theme.js` keeps the pick under `spell-issue-theater`, apart from the save, and puts `.theater` on `<html>`. `app.js` calls `showTheater` with whether the Play page is open.
- **The fade is a view transition** (`.moving`). A browser without it, or a device that asks for less motion, changes at once. While it fades, the browser gives taps to `<html>`, even with `pointer-events: none`, so `theme.js` presses the key under the finger itself. Only the keyboard and Theater mode: the layout has moved, so the second half of a double tap would pick a bonus (`b.click()` has `detail` 0 and passes the double-click guards). For 0.7 seconds a tap on the same spot presses nothing but Theater mode, also after the fade. Test that with real clicks, not `.click()`.
- **The tiles grow into the free room** (`--cap`, `--around`). `node tests/page.js [folder] --theater-only` checks every theme and size.

## Del
Held on the screen it starts to repeat after 0.4 seconds, a letter every 0.07 (`holding` in `app.js`). The click when the finger lifts doesn't count as one more.

## Art
Stickers with a white edge, drawn by us and then enhanced with Kling AI. One transparent `.webp` each in `art/`, named after the id of the skill, bonus or boss, plus `ink`, `crown`, `reroll` and the ink bottle's moods (`happy`, `sad`, `trophy`, `sleep`). `sticker(name, className)` in `app.js` places one.
- **A new skill, bonus or boss needs a sticker with its id**, or the page shows a broken picture.
- **To make more:** draw them on one sheet in `art/source/draw.js`, on plain magenta (nothing in the art is magenta, so it cuts out cleanly), let Kling enhance the sheet image to image, then add it to `cut.py` and run that.
- **The white edge stays**: it keeps the dark outlines readable on the dark themes.
- They are decoration: the text beside them says the same, and the picture has an empty `alt`.

## Sound
Subtle sounds, made by the browser in `sound.js`: no files, no license.
- **Only what the player does makes a sound**, never the drawing code, or a redraw would play it again. `Sound.play(name)` in `app.js`; the sounds themselves are in `SOUNDS`.
- Keep them quiet: the page test fails above a peak of 0.4 and writes each one as `sound-<name>.wav`, to listen to.
- The speaker button at the top mutes. The choice is kept under `spell-issue-sound`, apart from the save.
- Browsers allow sound only after a click or a key, so nothing plays when the page opens.

## Confetti
Falls when a boss word is solved, whichever word of the match it is. All of it is `confetti.js`.
- **Keep the number of pieces low:** it is a small screen, and easier on phones. The amounts are at the top of the file.
- **No white pieces in light mode:** on the white sheet they hid bits of text.
- `Confetti.fire()` is only called in `changed()`, never by the drawing code, or a redraw or reload would start it again. `Confetti.clear()` runs when a new word starts, so it never covers a word in play.
- The canvas lies over the whole page: it must keep `pointer-events: none`, or no button works.
- No confetti when the device asks for reduced motion. `style.css` can't stop a canvas, so `confetti.js` checks it.
- In a test that sets up a round by hand, call `Confetti.clear()` first: only `nextRound` does it for you.

## Tests
- `node tests/test.js`: the rules, saving, and 400 random rounds that check the fair-play rules (about 20 seconds).
- `node tests/page.js [folder] --progress-only` checks just "Your progress" and the newer-save message (under a minute).
- **Quicker:** run `page.js` four times at once, with `--help-only`, `--progress-only`, `--theater-only` and `--rest`, each with its own folder. Together they are the whole test.
- `node tests/page.js [folder]`: plays the real page in a hidden Chrome or Edge with an empty profile, so your own save is not touched, and writes screenshots. Another browser of that family: put its path in `BROWSER_PATH`. It is silent; add `--sound` only when working on the sounds.
