# Contributing

Bug reports and ideas are welcome as an issue. For a bigger change, open an issue first, so you don't do work that doesn't fit.

- **This repository is a copy of the released game.** Changes are taken over by hand and appear here with the next version, so a pull request may be closed without a merge even when its change is used. You will be credited in `CHANGELOG.md`.
- By contributing you agree that your change is released under the MIT license, or CC BY-NC 4.0 for pictures.

## Before you send a change
1. `node tests/test.js` (about 20 seconds)
2. `node tests/page.js`, and look at the screenshots it makes. Quicker: run it three times at once, with `--help-only`, `--progress-only` and `--rest`. If it can't find your browser, put its path in `BROWSER_PATH`.

## Rules of the game
- Letters in the right spot earn a little XP, yellow letters none, solving the word much more. The twist is skills, not time.
- A skill never gives away any of the last three letters.
- Numbers live in `rules.js`, with a copy in `sim/sim.js`. A test fails when they differ.
- No inline scripts, no `style="..."` in the HTML, and nothing loaded from other sites: the released version blocks them (its own visitor counter is the one exception).
- No frameworks and no build step.

What to watch out for in the code is in [docs/game.md](docs/game.md).
