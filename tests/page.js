// Plays the real page in a hidden browser with an empty profile (your own save is not touched) and takes screenshots.
// Run: node tests/page.js [folder for the screenshots] [--sound] [--help-only | --progress-only | --theater-only | --rest]. Those four together are the whole test and can run side by side. Silent unless --sound is given; the sounds are checked either way.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const args = process.argv.slice(2), aloud = args.includes('--sound');
const out = path.resolve(args.find(a => !a.startsWith('--')) || fs.mkdtempSync(path.join(os.tmpdir(), 'spell-issue-shots-')));
const browser = [process.env.BROWSER_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => f && fs.existsSync(f));
if (!browser) { console.error('No Chrome or Edge found. Put the path of one in BROWSER_PATH.'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'spell-issue-test-'));
const wait = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const child = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', ...(aloud ? [] : ['--mute-audio']), 'about:blank'], { stdio: 'ignore' });
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await wait(100);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
    let id = 0, choosers = 0; const open = new Map(), errors = [];
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id) { open.get(d.id)(d); open.delete(d.id); }
      if (d.method === 'Page.fileChooserOpened') choosers++;
      if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    };
    const send = (method, params = {}) => new Promise(r => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const run = async code => {
      const r = (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true })).result;
      if (r.exceptionDetails) throw new Error(code + '\n' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    };
    const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const load = async () => { await send('Page.navigate', { url: pathToFileURL(path.join(__dirname, '../index.html')).href }); for (let i = 0; i < 50; i++) { await wait(100); if (await run('document.readyState === "complete" && typeof save === "object"')) return; } throw new Error('page did not load'); };
    const key = async k => {
      const code = k === 'Enter' ? 13 : k === 'Escape' ? 27 : k === 'Backspace' ? 8 : k.toUpperCase().charCodeAt(0);
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, windowsVirtualKeyCode: code, ...(k === 'Enter' ? { text: '\r' } : k.length === 1 ? { text: k } : {}) });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, windowsVirtualKeyCode: code });
    };
    const word = async w => { for (const c of w) await key(c); await key('Enter'); };
    const click = async (text, times = 1) => {   // a real click in the middle of the button
      const at = await run(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && !b.disabled && b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      assert(at, `no button "${text}"`);
      for (let n = 1; n <= times; n++) for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: n });
      await wait(50);
    };
    const shot = async (name, full) => {
      await wait(700);
      const wide = await run('[document.documentElement.scrollWidth, innerWidth]');
      assert(wide[0] <= wide[1], `${name}: wider than the window (${wide})`);
      const height = full ? await run('document.documentElement.scrollHeight') : 0, width = wide[1];
      const r = await send('Page.captureScreenshot', full ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } } : {});
      fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.result.data, 'base64'));
    };
    const put = async (progress) => { await run(`(() => { Object.assign(save.progress, ${JSON.stringify(progress)}); save.round = null; save.write(); })()`); await load(); };
    const answer = () => run('save.round.answer');
    const missWord = () => run(`(() => { const r = save.round; return GUESSES.find(w => ![...w].some(c => r.answer.includes(c) || r.removed.includes(c)) && !r.rows.some(q => q.word === w)); })()`);

    // Your progress: the backup file, loading it, going back, and a save from a newer version
    const progressTests = async () => {
      const files = fs.mkdtempSync(path.join(os.tmpdir(), 'spell-issue-files-')), file = (name, text) => { const at = path.join(files, name); fs.writeFileSync(at, text); return at; };
      await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: files }); await send('Page.setInterceptFileChooserDialog', { enabled: true });
      const stored = () => run('JSON.stringify(Object.entries(localStorage).sort())'), told = () => run('$("told").textContent'), goBack = () => run('$("earlier").hidden ? "" : backs.filter(b => !b.hidden).map(b => b.textContent).join("|")');
      const visible = q => run(`!!document.querySelector('${q}').offsetParent`);
      const choose = async at => {   // the real button, then a file in the input it opens
        const before = choosers; await click('Load a backup'); for (let i = 0; i < 30 && choosers === before; i++) await wait(100);
        assert.equal(choosers, before + 1, 'the file chooser opens');
        const root = (await send('DOM.getDocument')).result.root.nodeId, nodeId = (await send('DOM.querySelector', { nodeId: root, selector: '#load-file' })).result.nodeId;
        await send('DOM.setFileInputFiles', { files: [at], nodeId }); await wait(250);
      };
      const part = async name => {   // the end of the Skills page, as the window shows it
        await run('scrollTo(0, 1e6)');
        await shot(name);
      };
      await device('light'); await size(1280, 800);
      await run(`localStorage.clear()`); await load();
      await run(`(() => { const ids = SKILLS.map(s => s.id); Object.assign(save.progress, { level: 15, stars: 2, ink: 300, owned: ids, equipped: ['ks', 'gs'] }); checkGoals(save.progress); save.match = newMatch(7, save.progress); save.round = null; nextRound(); })()`);
      await word(await missWord());   // not one with a letter that Key Sweep took
      const played = await run('save.text()');
      await click('Skills'); assert.equal(await goBack(), '', 'nothing to go back to yet'); await shot('50-progress', true);

      await click('Save a backup');
      const name = `spell-issue-level-15-${await run('today()')}.json`;
      for (let i = 0; i < 50 && !fs.existsSync(path.join(files, name)); i++) await wait(100);
      const backup = fs.readFileSync(path.join(files, name), 'utf8'), data = JSON.parse(backup);
      assert.deepEqual([data.game, data.version, data.progress.level, data.round.rows.length], ['spell-issue', 1, 15, 1]);
      assert.match(await told(), /^Backup made: spell-issue-level-15-/);

      await click('Start over'); await wait(500); await click('Click again');
      await click('Skills'); assert.equal(await goBack(), 'Go back to level 15, 2 stars, 300 Ink');
      const fresh = await stored();
      const { seal, ...unsealed } = data, damaged = await run(`sealed(${JSON.stringify({ ...unsealed, round: { answer: 'crown' } })})`);
      for (const [at, message] of [[file('other.json', '{"a":1}'), /not a Spell Issue backup/], [file('cut.json', backup.slice(0, 300)), /not a Spell Issue backup/], [file('photo.json', 'x'.repeat(300000)), /not a Spell Issue backup/],
        [file('newer.json', JSON.stringify({ ...data, version: 2 })), /newer version/], [file('level.json', backup.replace('"level":15', '"level":14')), /was changed after it was saved/], [file('ink.json', JSON.stringify({ ...data, progress: { ...data.progress, ink: 9999 } }, null, 2)), /was changed after it was saved/], [file('damaged.json', damaged), /damaged/]]) {
        await choose(at); assert.match(await told(), message, at); assert.equal(await stored(), fresh, 'left alone'); assert(!await visible('#confirm'));
      }
      const good = path.join(files, name);
      await choose(good); assert(await visible('#confirm'));
      assert.match(await run('$("in-file").textContent'), /^In this file: level 15, 2 stars, Issue No. 1, 300 Ink, saved on \d{4}-\d\d-\d\d\.$/);
      assert.match(await run('$("replaces").textContent'), /level 1, 0 stars.*You can go back to it afterwards/);
      assert.equal(await stored(), fresh, 'nothing changes before the yes'); assert.equal(await run('document.activeElement.id'), 'keep-mine');
      await key('Enter'); assert(!await visible('#confirm'), 'with the keyboard'); assert.equal(await run('document.activeElement.id'), 'load'); assert.equal(await stored(), fresh);
      await choose(good); assert(await visible('#confirm'), 'the same file a second time');
      await click('Replace my game');
      assert.deepEqual(await run('[save.progress.level, screenName, $("told").textContent]'), [15, 'skills', 'Backup loaded.']);
      assert.equal(await run('save.text()'), played, 'the word in play too'); assert.equal(await goBack(), 'Go back to level 1, 0 Ink|Go back to level 15, 2 stars, 300 Ink');

      // Going back swaps, so it can be undone
      await run(`save.progress.stars = 3; save.write(); draw()`); const mine = await run('save.text()');
      await click('Go back to level 15', 2); await wait(100); assert.equal(await run('save.progress.stars'), 3, 'a double click is not a yes');
      await wait(500); await click('Click again'); assert.equal(await run('save.text()'), played); assert.match(await told(), /^You are back at level 15, 2 stars\./);
      assert.equal(await goBack(), 'Go back to level 15, 3 stars, 300 Ink|Go back to level 1, 0 Ink');
      await click('Go back to level 15'); await wait(500); await click('Click again'); assert.equal(await run('save.text()'), mine);
      // Another tab starting over changes what there is to go back to: the open question is dropped
      await click('Go back'); await run(`dispatchEvent(new StorageEvent('storage', { key: 'spell-issue-before' }))`); assert.match(await goBack(), /^Go back/);
      // No room left: the question names the game that goes
      await run(`save.keep([12, 9, 6].map(level => ({ progress: { ...newProgress(), level }, round: null, match: null }))); draw()`);
      await click('Start over'); assert.match(await run('$("restart").textContent'), /lose your earlier game \(level 6\) for good$/); await choose(good); assert.match(await run('$("replaces").textContent'), /room for 3 earlier games, so you lose your earlier game \(level 6\) for good\.$/);
      await click('Keep my game');

      // Every theme, light and dark, wide and on a phone
      await run(`save.progress.looks = LOOKS.slice(1).map(l => l.id); save.progress.level = 7; save.progress.stars = 0; save.write()`);
      for (const look of ['sheet', 'chalk', 'plan', 'type', 'news', 'coin']) for (const mode of ['light', 'dark']) for (const w of [1280, 360]) {
        await device(mode); await size(w, 900); await run(`wearLook('${look}'); show('play'); show('skills')`);
        await choose(good); await part(`51-keeping-${look}-${mode}-${w}`);
      }
      await run(`wearLook('sheet'); show('play'); show('skills')`); await device('light'); await size(390, 844); await choose(file('other.json', '1')); await part('52-keeping-message-phone'); await size(1280, 800);

      // A tab left open while a newer version saved: its next move writes nothing
      await load(); const ours = await run('localStorage["spell-issue"]'), future = JSON.stringify({ version: 2, progress: { level: 4 }, more: true });
      await run(`localStorage['spell-issue'] = ${JSON.stringify(future)}`);
      const untouched = await stored();
      assert(!await visible('#updated'));
      await key('a');
      assert(await visible('#updated'), 'the next move shows it'); assert.equal(await stored(), untouched);
      for (const q of ['#play', 'nav', '#standing']) assert(!await visible(q), q);
      for (const k of ['b', 'Enter', '1']) await key(k);
      await run(`save.write(); save.startOver(); nextRound()`); assert.equal(await stored(), untouched);
      await shot('53-updated');
      // At page open, after the reload button, and nothing is called broken
      await click('Reload'); await wait(800); for (let i = 0; i < 50 && !await run('document.readyState === "complete" && typeof save === "object"'); i++) await wait(100);
      assert(await visible('#updated')); assert.equal(await stored(), untouched); assert.equal(await run('localStorage["spell-issue-broken"] || ""'), '');
      await device('dark'); await size(360, 640); await shot('54-updated-phone'); await device('light'); await size(1280, 800);
      // The storage event
      await run(`localStorage['spell-issue'] = ${JSON.stringify(ours)}`); await load(); await click('Skills');
      await run(`localStorage['spell-issue'] = ${JSON.stringify(future)}; dispatchEvent(new StorageEvent('storage', { key: 'spell-issue' }))`);
      assert(await visible('#updated')); assert(!await visible('#skills')); assert.equal(await run('localStorage["spell-issue"]'), future);
      await run(`localStorage.clear()`); await load();
      await send('Page.setInterceptFileChooserDialog', { enabled: false });
      try { fs.rmSync(files, { recursive: true, force: true }); } catch { /* left in the temp folder */ }
    };

    await send('Runtime.enable'); await send('Page.enable'); await send('Page.bringToFront');
    const device = value => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
    const theme = () => run('document.documentElement.dataset.theme');
    await device('light'); await size(1280, 800); await load();
    if (args.includes('--progress-only')) { await progressTests(); assert.deepEqual(errors, []); console.log('Your progress passed. Screenshots:', out); await send('Browser.close'); return; }
    const offer = (...ids) => run(`save.match.twists[4] = []; save.match.offer = ${JSON.stringify(ids)}; draw()`);
    await run('RULES.mix[0][1] = [1, 0, 0]; nextRound()');   // easy words only, so level 2 comes after exactly 2 words
    await shot('1-start');
    for (const name of ['skills', 'themes', 'goals', 'play']) assert(await run(`show('${name}'), /^Version \\d+\\.\\d+(\\.\\d+)?\\b/.test($('version').textContent) && $('version').getBoundingClientRect().top >= $('${name}').getBoundingClientRect().bottom`), `the version is below ${name}`);
    // How to play: nothing typed there reaches the word, and after closing it Enter sends the guess again
    const helpOpen = () => run('$("help").open'), clickAt = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await wait(50); };
    const focusLeft = async () => { for (let i = 0; i < 40 && await run('document.activeElement.id') === 'how'; i++) await wait(50); };   // on a busy PC that comes later, and Enter would open it again
    await key('c'); await key('r'); await click('How to play'); assert(await helpOpen()); assert.equal(await run('document.activeElement.id'), 'help-title');
    for (const k of ['a', '1', 'Backspace', 'Enter']) await key(k);
    assert.deepEqual(await run('[typed, save.round.rows.length, $("help").open]'), ['cr', 0, true]);
    assert.deepEqual(await run(`['75 XP and 5 Ink', '500 Ink', 'level 15', 'prestige', 'last word of every match'].filter(t => !$('help').textContent.includes(t))`), []);
    await key('Escape'); await wait(50); assert(!await helpOpen()); await focusLeft(); await key('Backspace'); await key('Backspace');
    if (await answer() !== 'crane') { await word('crane'); assert.deepEqual(await run('[save.round.rows.length, $("help").open]'), [1, false], 'Enter sends the guess'); }
    await run(`$('how').focus()`); await key('Enter'); assert(await helpOpen(), 'with the keyboard'); await key('Escape'); await wait(50); assert.equal(await run('document.activeElement.id'), 'how', 'the focus goes back');
    await run('document.activeElement.blur()'); await click('How to play'); await clickAt(640, 400); assert(await helpOpen(), 'a click on the sheet'); await clickAt(20, 400); assert(!await helpOpen(), 'a click beside it');
    await click('How to play'); await run('$("help-close").click()'); assert(!await helpOpen()); await focusLeft();
    await word(await answer()); await wait(550); await click('How to play'); await key('1'); await key('Escape'); assert.equal(await run('save.match.offer.length'), 3, 'nor does it pick a bonus');
    const helpText = issue => run(`save.progress.issue = ${issue}; $('how').click(); $('help').close(); $('help').textContent + $('help').querySelectorAll('.strip svg').length`);
    assert.match(await helpText(3), /Words 3 and 5 of every match.*2$/s); assert.match(await helpText(4), /two twists/); assert.match(await run(`save.progress.perks = PERKS.map(x => x.id); $('how').click(); $('help').close(); save.progress.perks = []; $('help').textContent`), /start over as Issue No\. 5 with all your perks\. You need/); assert.match(await helpText(1), /The last word of every match.*1$/s);
    // Theater mode: only the rows and the keyboard, until it is pressed again
    const theaterTests = async () => {
      const seen = () => run(`['header', '#side', '#match', '#version', '#board', '#keys', '#theater'].filter(q => { const x = document.querySelector(q); return x.getClientRects().length || x.firstElementChild?.getClientRects().length; }).join()`), all = 'header,#side,#match,#version,#board,#keys,#theater', few = '#board,#keys,#theater';
      const start = (twists = []) => run(`save.match = newMatch(7); Object.assign(save.match, { twists: [[], [], [], [], ${JSON.stringify(twists)}], bonuses: ['ec', 'ir'], words: Array(${twists.length ? 4 : 2}).fill({ word: 'crown', how: 'solved', guesses: 2, xp: 300, ink: 10 }) }); save.progress.equipped = []; save.round = dealWord(book, save.progress, save.match, 11); summary = false; typed = ''; save.write(); show('play')`);
      const press = async () => { await run(`$('theater').click()`); await wait(700); }, still = () => run(`document.documentElement.classList.contains('moving')`);
      await start(); assert.equal(await seen(), all, 'off at first');
      // Del on the screen: a tap takes one letter, holding it the whole word, and it stops when let go. With a mouse and with a finger.
      await size(390, 844); await run('scrollTo(0, 0)');
      for (const finger of [false, true]) {
        const how = finger ? 'finger' : 'mouse', p = await run(`(() => { const r = document.querySelector('#keys [data-key=back]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
        const down = () => finger ? send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }) : send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p, button: 'left', clickCount: 1 });
        const up = () => finger ? send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p, button: 'left', clickCount: 1 });
        const left = async (text, ms) => { await run(`typed = '${text}'; draw()`); await down(); await wait(ms); await up(); await wait(400); return run('typed'); };
        assert.equal(await left('crane', 40), 'cran', `${how}: a tap takes one letter`);
        const some = await left('crane', 480); assert(some.length > 0 && some.length < 5, `${how}: it stops when let go (${some})`);
        assert.equal(await left('crane', 1100), '', `${how}: holding takes the word`);
        assert.equal(await left('crane', 40), 'cran', `${how}: and a tap after it counts again`);
        await run(`typed = 'crane'; draw()`); await down(); await wait(100); await run(`dispatchEvent(new PointerEvent('pointercancel'))`); await wait(700); assert.equal(await run('typed'), 'crane', `${how}: taken over by the browser`); await up(); await wait(100);
      }
      await run(`typed = ''; draw()`); await size(1280, 800);
      await click('Theater mode', 2); await wait(700); assert.equal(await seen(), few, 'a double click is one click'); assert.equal(await still(), false); assert.equal(await run('document.activeElement.id'), '', 'Enter still sends the guess');
      await load(); assert.equal(await seen(), few, 'remembered');
      for (const name of ['skills', 'themes', 'goals']) { await run(`show('${name}')`); assert(await run(`!!document.querySelector('header').offsetHeight`), name); } await run(`show('play')`); assert.equal(await seen(), few);
      await word('zzzzz'); assert(await run(`$('message').offsetHeight > 0 && $('message').textContent.length > 0`), 'a refused guess says why'); for (let i = 0; i < 5; i++) await key('Backspace');
      await word(await answer()); assert.equal(await seen(), '#board,#theater', 'the result too'); await shot('46-theater-result', true); await wait(550); await key('1'); assert.equal(await seen(), few, 'and the next word');
      await press(); assert.equal(await seen(), all, 'pressed again: everything is back');
      await run(`$('theater').click(); $('theater').click()`); await wait(1200); assert.deepEqual([await seen(), await still()], [all, false], 'two quick ones');
      await run(`localStorage.setItem('spell-issue-theater', 'on'); dispatchEvent(new StorageEvent('storage', { key: 'spell-issue-theater' }))`); assert.equal(await seen(), few, 'another tab');
      await run(`save.newer = true; draw()`); assert(await run(`!!document.querySelector('header').offsetHeight`), 'a newer version stopped the page'); await load(); await press();
      // Real clicks during the fade: a letter, and the button itself
      const tap = async q => { const p = await run(`(() => { const r = document.querySelector('${q}').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...p, button: 'left', clickCount: 1 }); };
      for (const [w, h] of [[1280, 800], [390, 844]]) for (const pause of [60, 200, 350]) {
        await size(w, h); await run(`typed = ''; draw(); scrollTo(0, 0); $('theater').scrollIntoView({ block: 'nearest' })`); await wait(60); const name = `${w}, ${pause} ms`, was = await run('theater');
        await tap('#theater'); await wait(pause); assert(await still(), `${name}: still fading`); const hit = await run(`[...document.querySelectorAll('#keys button')].find(b => b.textContent.trim().toLowerCase().startsWith('g')).id = 'test-key'`); await tap('#' + hit);
        await wait(50); assert.equal(await run('typed'), 'g', `${name}: a letter tapped during the fade, once`); await wait(700);
        await tap('#theater'); await wait(pause); await tap('#theater'); await wait(900); assert.deepEqual([await run('theater'), await still()], [!was, false], `${name}: the button pressed again during the fade`);
      }
      // A double tap on it is one press: whatever slides under the finger stays untouched, a bonus most of all. And a press that slides off a key types nothing.
      const twice = async pause => { const p = await run(`(() => { $('theater').scrollIntoView({ block: 'nearest' }); const r = $('theater').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`); for (const n of [1, 2]) { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...p, button: 'left', clickCount: pause > 400 ? 1 : n }); if (n === 1) await wait(pause); } await wait(900); };
      for (const bonus of [false, true]) for (const [w, h] of [[1280, 800], [390, 844], [360, 640], [375, 667], [412, 915], [320, 568], [667, 375]]) for (const pause of [80, 150, 300, 480, 550]) for (const on of [false, true]) {
        await size(w, h); await start(); if (bonus) { await run(`typed = save.round.answer; press('enter'); draw()`); await wait(60); assert.equal(await run('save.match.offer.length'), 3); }
        await run(`theater !== ${on} && switchTheater()`); await wait(600); await run('scrollTo(0, 0)'); const now = () => run('[typed, screenName, save.match.offer.join(), save.match.bonuses.join(), save.round.answer].join("|")'), before = await now();
        await twice(pause); assert.deepEqual([await now(), await run('theater')], [before, !on], `${w}, ${pause} ms, ${bonus ? 'bonus' : 'word'}, ${on ? 'off' : 'on'}: a double tap presses nothing else`);
      }
      await size(390, 844); await start(); await run('theater && switchTheater()'); await wait(700); await tap('#theater'); await wait(150);
      const [from, to] = await run(`['g', 'p'].map(k => { const r = document.querySelector('#keys [data-key=' + k + ']').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })`);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...from, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...to, button: 'left', clickCount: 1 }); await wait(700); assert.equal(await run('typed'), '', 'slid off the key');
      await run(`typed = ''; if (theater) switchTheater(); draw()`); await wait(700); await size(1280, 800); await start();
      // With the keyboard: Enter on the button, then a word and Enter
      await run(`$('theater').focus()`); await key('Enter'); await wait(700); assert.equal(await seen(), few, 'with the keyboard'); const rows = await run('save.round.rows.length'); await word(await missWord()); assert.deepEqual([await run('save.round.rows.length'), await seen()], [rows + 1, few], 'Enter sends the guess'); await key('Enter'); await wait(700); assert.equal(await seen(), all, 'with nothing typed Enter presses the button'); await run('document.activeElement.blur()');
      // The first picture of a page that opens with it on, and no storage at all
      await press(); const early = (await send('Page.addScriptToEvaluateOnNewDocument', { source: `new MutationObserver((_, o) => { if (document.body) { window.early = document.documentElement.classList.contains('theater') && typeof save === 'undefined'; o.disconnect(); } }).observe(document, { childList: true, subtree: true });` })).result.identifier;
      await load(); assert.equal(await run('early'), true, 'on before the game starts, so the top bar never shows'); await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: early }); await press();
      const blocked = (await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });` })).result.identifier; await load();
      for (const [w, h] of [[667, 375], [320, 568], [1280, 800], [1280, 500]]) {
        await size(w, h); await run('theater || switchTheater()'); await wait(700); await run('scrollTo(0, document.documentElement.scrollHeight)'); await wait(60);
        assert.deepEqual(await run(`(() => { const b = $('theater').getBoundingClientRect(), u = $('unsaved').getBoundingClientRect(); return [u.height > 0, u.top >= b.bottom || innerWidth > 760, u.bottom <= innerHeight + 1]; })()`), [true, true, true], `${w} x ${h}: the warning keeps off the button`); await shot(`48-theater-blocked-${w}`);
        if (w > 760) await run('scrollTo(0, 0)'); await tap('#theater'); await wait(700); assert.equal(await run('theater'), false, `${w} x ${h}: a real click gets out`);
      }
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: blocked }); await size(1280, 800); await load();
      const at = () => run(`(() => { const box = q => document.querySelector(q).getBoundingClientRect(), b = box('#theater'), k = box('#keys'), d = box('#board .row div'), l = box('#board .row div:last-child'); return { width: d.width, below: b.top - k.bottom, high: b.height, clear: b.right <= d.left, end: Math.max(k.bottom, innerWidth <= 760 ? b.bottom : 0) <= innerHeight, middle: Math.abs((d.left + l.right) / 2 - document.documentElement.clientWidth / 2) < 2, row: b.right <= box('#match strong').left, match: $('match').offsetHeight, twist: $('twist').hidden || innerWidth <= 760 || box('#twist').top >= b.bottom }; })()`);
      for (const id of ['sheet', 'chalk', 'plan', 'type', 'news', 'coin']) for (const mode of ['light', 'dark']) for (const [w, h] of [[1920, 1080], [1280, 800], [1021, 800], [900, 700], [770, 700], [390, 844], [360, 640]]) {
        await start(); await device(mode); await size(w, h); await run(`save.progress.looks = LOOKS.slice(1).map(l => l.id); wearLook('${id}'); draw(); scrollTo(0, 0)`); await wait(60); const name = `${id} ${mode} ${w}`;
        const off = await at(); if (w > 760) assert(off.row && off.clear && off.match < 30, `${name}: the button fits in the match row`); else assert(off.below >= 6 && off.high >= 44, `${name}: the button keeps away from the keys`);
        await press(); const on = await at();
        assert(on.width >= off.width && on.end && on.middle, `${name}: as big as before, in the window and in the middle ${JSON.stringify([off, on])}`); if (w > 760) assert(on.clear, `${name}: the button is clear of the rows`); else assert(on.below >= 6 && on.high >= 44, name);
        await shot(`45-theater-${id}-${mode}-${w}`);
        if (mode === 'light') { await start(['strict', 'short']); const boss = await at(); assert(boss.end && boss.twist, `${name}: a boss word ${JSON.stringify(boss)}`); await shot(`47-theater-boss-${id}-${w}`); }
        await press();
      }
      await run(`wearLook('sheet'); localStorage.clear(); readTheme(); readTheater(); Object.assign(save, { progress: newProgress(), round: null, match: null }); save.read(); nextRound()`); await device('light'); await size(1280, 800);
    };
    if (args.includes('--theater-only')) { await theaterTests(); assert.deepEqual(errors, []); console.log('Theater mode passed. Screenshots:', out); await send('Browser.close'); return; }
    const rest = args.includes('--rest');   // without what the other two check
    if (!rest) for (const id of ['sheet', 'chalk', 'plan', 'type', 'news', 'coin']) for (const mode of ['light', 'dark']) for (const [w, h] of [[1280, 800], [1280, 620], [900, 700], [390, 844], [360, 640]]) {
      await device(mode); await size(w, h); await run(`save.progress.looks = LOOKS.slice(1).map(l => l.id); wearLook('${id}'); save.match = newMatch(7); Object.assign(save.match, { twists: [[], [], [], [], ['short']], words: Array(4).fill({ word: 'crown', how: 'solved', guesses: 2, xp: 300, ink: 10 }) }); save.round = dealWord(book, save.progress, save.match, 11); draw(); scrollTo(0, 0)`);
      const row = await run(`(() => { const box = q => document.querySelector(q).getBoundingClientRect(), b = box('#how'), o = box('#match ol'), s = box('#match strong'), t = box('#table'); return [b.left >= o.right, b.right <= t.right, s.left >= t.left, b.height < 50, $('match').offsetHeight < 30]; })()`);
      if (h !== 800) await shot(`40-how-${id}-${mode}-${w}-${h}`);
      assert.deepEqual(row, [true, true, true, true, true], `${id} ${w}: the button fits in the match row (${await run('[$("match").scrollWidth, $("table").clientWidth].join()')})`);
      await click('How to play'); await shot(`41-help-${id}-${mode}-${w}-${h}`); if (h === 800 && id === 'sheet') assert(await run('$("help").scrollHeight <= $("help").clientHeight'), 'quick: all of it in one window'); if (w < 800) { await run('$("help").scrollTop = 1e5'); await shot(`42-help-end-${id}-${mode}-${w}-${h}`); }
      assert.deepEqual(await run(`(() => { const h = $('help'), r = h.getBoundingClientRect(); h.scrollTop = 1e5; const c = $('help-close').getBoundingClientRect(), l = h.querySelector('section:last-child').getBoundingClientRect(); return [h.scrollWidth <= h.clientWidth, r.top >= 0 && r.bottom <= innerHeight, c.top >= r.top && c.bottom <= r.bottom, l.bottom <= r.bottom]; })()`), [true, true, true, true], `${id} ${mode} ${w}x${h}: the popup fits, Close stays, the end can be reached`);
      await key('Escape'); await wait(50);
    }
    await device('light'); await size(1280, 800);
    if (args.includes('--help-only')) { assert.deepEqual(errors, []); console.log('How to play passed. Screenshots:', out); await send('Browser.close'); return; }
    await run('document.activeElement.blur(); wearLook("sheet"); localStorage.clear(); Object.assign(save, { progress: newProgress(), round: null, match: null }); save.read(); nextRound()');

    if (await answer() === 'crane') await click('Give up');
    await word('crane'); await word('zzzzz');
    assert.equal(await run('save.round.rows.length'), 1);
    await shot('2-bad-word');
    for (let i = 0; i < 5; i++) await key('Backspace');
    await word(await answer());
    assert.equal(await run('save.round.phase'), 'solved');
    await shot('3-solved');
    await key('Enter');
    assert.equal(await run('save.match.words.length + save.round.rows.length'), 3, 'Enter does not skip the bonus');
    await offer('ir', 'nh', 'ec'); await key('1'); await word(await answer());
    assert.deepEqual(await run('[save.match.bonuses.join(), save.round.result.ink]'), ['ir', 13]);
    assert.equal(await run('save.progress.level'), 2);
    await shot('4-level-up');
    await click('Buy your new skill'); await click('Buy');
    assert.deepEqual(await run('save.progress.equipped'), ['ks']);
    await shot('5-skills', true);
    await click('Play'); await offer('ec', 'sd', 'er'); await click('Second Draft');
    assert.deepEqual(await run('[save.round.limit, save.round.bonuses.join()]'), [7, 'ir,sd']);
    assert.equal(await run('save.round.removed.length'), 2);
    await shot('6-key-sweep');

    // Another tab played on
    await run(`(() => { const s = JSON.parse(localStorage['spell-issue']); s.progress.ink = 77; localStorage['spell-issue'] = JSON.stringify(s); dispatchEvent(new StorageEvent('storage', { key: 'spell-issue' })); })()`);
    assert.deepEqual(await run('[save.progress.ink, document.getElementById("ink-count").textContent, save.match.words.length]'), [77, '77', 2]);
    // The rest of the match, with a reload while a bonus waits
    await word(await answer()); await load();
    assert.equal(await run('save.match.offer.length'), 3);
    await offer('ec', 'pm', 'ss'); await wait(100); await key('1');
    await click('Give up'); await wait(500); await click('Click again'); await shot('6b-gave-up');
    await wait(100); await key('Enter');
    assert.equal(await run('save.match.words.length'), 4);
    await word(await answer()); await wait(550); await key('Enter');
    assert.equal(await run('document.querySelector("#panel h2").textContent'), 'Match finished: 4 of 5 solved');
    await shot('6c-match');
    await wait(100); await key('Enter');
    assert.deepEqual(await run('[save.match.words.length, save.match.bonuses.length, save.progress.records.matches]'), [0, 0, 1]);

    // Goals: the dot, what was just reached, and the records
    assert(await run('!!document.querySelector("#tab-goals .dot")'), 'a goal was reached');
    await click('Goals'); assert(!await run('document.querySelector("#tab-goals .dot")'));
    assert.deepEqual(await run('[document.querySelector("#figures dd").textContent, $("aim-groups").textContent.includes("Just reached"), save.progress.records.guesses.reduce((t, n) => t + n)]'), ['4 of 5', true, 4]);
    await shot('6c-goals', true); await load(); assert.equal(await run('save.progress.records.unseen.length > 0'), true);
    await click('Goals'); await click('Play'); assert.equal(await run('save.progress.records.unseen.length'), 0, 'seen');


    // The boss word, and a reroll before it
    const boss = (id, bonuses = []) => run(`(() => { Confetti.clear(); save.match = newMatch(7); Object.assign(save.match, { twists: [[], [], [], [], ${JSON.stringify([id].flat())}], bonuses: ${JSON.stringify(bonuses)}, words: Array(4).fill({ word: 'crown', how: 'solved', guesses: 2, xp: 300, ink: 10 }) }); save.round = dealWord(book, save.progress, save.match, 11); if (save.round.phase === 'bet') placeBet(book, save.round, false); summary = false; typed = ''; show('play'); })()`);
    await run(`save.match = newMatch(7); Object.assign(save.match, { twists: [[], [], [], [], ['short']], words: Array(3).fill({ word: 'crown', how: 'solved', guesses: 2, xp: 300, ink: 10 }) }); save.round = dealWord(book, save.progress, save.match, 11); save.progress.ink = 5; draw()`);
    await word(await answer()); await wait(550); await run('save.progress.ink = 14; draw()'); const offered = await run('save.match.offer.join()');
    await shot('6d-before-boss');
    await click('Reroll', 2); assert.equal(await run('save.progress.ink'), 9, 'a double click rerolls once');
    assert.notEqual(await run('save.match.offer.join()'), offered);
    assert(await run('document.querySelector(".reroll").disabled'), 'the next one costs 10');
    const kept = await run('save.match.offer.join()'); await load(); assert.equal(await run('save.match.offer.join()'), kept, 'a reload keeps the new offer');
    // Two quick Enters: the second one must not pick a bonus
    await wait(550); await run(`save.progress.ink = 19; draw(); document.querySelector('.reroll').focus()`); await key('Enter'); await key('Enter');
    assert.deepEqual(await run('[save.progress.ink, save.match.offer.length, save.match.words.length]'), [9, 3, 4]);
    await run(`document.activeElement.blur(); save.match.offer = ['ec', 'nh', 'ss']; draw()`); await wait(600); await key('1');
    assert.deepEqual(await run('[save.round.twists.join(), save.round.limit, $("twist").textContent]'), ['short', 5, 'Short Paper: You get one row less.']);
    await word(await answer()); await wait(550); await key('Enter');
    assert.equal(await run('document.querySelector("#panel tbody tr:nth-child(5)").textContent.includes("(boss)")'), true);
    await run('Confetti.clear()'); await shot('6e-boss-match');

    // Confetti: for every boss word that is solved, and nothing else. Clicks go through it, and it stops by itself
    const falling = () => run('Confetti.falling'), blank = () => run(`!document.getElementById('confetti').getContext('2d').getImageData(0, 0, innerWidth, innerHeight).data.some(v => v)`);
    const media = (scheme, motion) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: motion }] });
    for (const [name, w, h, mode] of [['light', 1280, 800, 'light'], ['dark', 1280, 800, 'dark'], ['phone', 390, 844, 'light']]) {
      await media(mode, 'no-preference'); await size(w, h); await boss('short'); assert.equal(await falling(), 0);
      await word(await answer()); assert((await falling()) >= 125, 'a boss word beaten'); await shot(`6h-confetti-${name}`); await wait(700); await shot(`6h-confetti-${name}-later`);
      assert((await falling()) < 400, 'below the cap');
      assert.equal(await run(`(() => { const d = document.getElementById('confetti').getContext('2d').getImageData(0, 0, innerWidth, innerHeight).data; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255 && d[i + 3] === 255) return true; return false; })()`), mode === 'dark', 'white pieces only in dark mode');
    }
    await size(1280, 800); await click('Skills'); assert.equal(await run('screenName'), 'skills', 'clicks go through the confetti'); assert(await falling()); await click('Play');
    for (let i = 0; i < 100 && await falling(); i++) await wait(100);
    await wait(100); assert.equal(await falling(), 0, 'it stops by itself'); assert(await blank(), 'and leaves nothing behind');
    await boss('short'); await word(await answer()); await load(); await wait(300); assert.equal(await falling(), 0, 'not again after a reload');
    await boss('short'); await run('quit(save.round); changed()'); assert.equal(await falling(), 0, 'not for giving up');
    await boss('short'); for (let i = 0; i < 8 && await run('save.round.phase === "play"'); i++) await word(await missWord());
    assert.deepEqual(await run('[save.round.phase === "solved", !!save.round.result]'), [false, true]); assert.equal(await falling(), 0, 'not for missing it');
    await media('light', 'reduce'); await boss('short'); await word(await answer()); assert.equal(await run('save.round.phase'), 'solved'); assert.equal(await falling(), 0, 'not with reduced motion'); await media('light', 'no-preference');
    // Word 3 as a boss, then on to the next word: gone at once
    await run(`save.match = newMatch(7); Object.assign(save.match, { twists: [[], [], ['short'], [], ['short']], words: Array(2).fill({ word: 'crown', how: 'solved', guesses: 2, xp: 300, ink: 10 }) }); save.round = dealWord(book, save.progress, save.match, 11); summary = false; draw()`);
    await word(await answer()); assert((await falling()) >= 125, 'word 3 too'); await wait(550); await run(`save.match.offer = ['ec', 'nh', 'ss']; draw()`); await key('1');
    assert.deepEqual(await run('[save.match.words.length, save.round.phase, Confetti.falling]'), [3, 'play', 0]); assert(await blank(), 'never over a word in play');
    await word(await answer()); assert.equal(await run('save.round.phase'), 'solved'); assert.equal(await falling(), 0, 'not for an ordinary word');
    await device('light');

    await run(`save.progress.equipped = []`); await boss('strict'); await run(`save.round.answer = 'crown'`);
    await word('crane'); await word('fight');
    assert.deepEqual(await run('[save.round.rows.length, $("message").textContent]'), [1, 'C has to stay in spot 1']);
    await shot('6f-strict'); await run(`save.progress.equipped = ['ks']; save.write()`);

    // Reissue: not ready, ready, Keepsake, publish, and the first match of an issue with everything on
    await run(`window.keep = save.text()`);
    await click('Skills'); await click('See what is in it'); await shot('30-reissue-early', true); assert(await run('$("publish").disabled'));
    await run(`{ const ids = SKILLS.map(s => s.id); Object.assign(save.progress, { level: 15, ink: 640, stars: 1, owned: ids, upgraded: ids.filter(id => skillOf(id).up), equipped: ['ks', 'lp', 'gs'] }); draw(); }`);
    await click('Wide Margins'); await click('Keepsake'); assert(await run('$("publish").disabled'), 'which skill?'); await click('Lucky Peek'); await shot('31-reissue-ready', true);
    await size(390, 844); await shot('32-reissue-phone', true); await size(1280, 800);
    await click('Publish Issue No. 2', 2); await wait(500); assert.equal(await run('save.progress.issue'), 1, 'a double click is not enough');
    await click('Free Reroll'); assert(await run('$("publish").textContent.startsWith("Publish Issue No. 2")'), 'another perk: ask again'); await click('Keepsake'); assert.equal(await run('save.progress.issue'), 1);
    await click('Publish Issue No. 2'); await run(`save.write(); dispatchEvent(new StorageEvent('storage', { key: 'spell-issue' }))`); assert(await run('$("publish").textContent.startsWith("Publish")'), 'another tab played on: ask again');
    assert(await run('$("publish").disabled'), 'and pick again'); await click('Keepsake'); await click('Lucky Peek');
    await run(`$('publish').focus()`); for (let i = 0; i < 15; i++) { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', windowsVirtualKeyCode: 13, text: '\r', autoRepeat: i > 0 }); await wait(40); }
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', windowsVirtualKeyCode: 13 }); assert.equal(await run('save.progress.issue'), 1, 'nor is holding Enter'); await run(`document.activeElement.blur(); choose(() => {})`);
    await click('Publish Issue No. 2'); await wait(500); await click('Click again');
    assert.deepEqual(await run('[save.progress.issue, save.progress.level, save.progress.ink, save.progress.stars, save.progress.owned.join(), save.progress.perks.join(), save.match.issue, screenName]'), [2, 1, 0, 1, 'lp', 'keep', 2, 'play']);
    assert.match(await run('$("message").textContent'), /^Issue No. 2 is out/); await shot('33-issue-2'); await load(); assert.equal(await run('save.progress.issue'), 2);
    await run(`Object.assign(save.progress, { issue: 5, level: 15, perks: PERKS.map(x => x.id), owned: SKILLS.map(s => s.id), equipped: ['ks', 'gs', 'to'], ink: 50 }); save.match = newMatch(9, save.progress); save.round = dealWord(book, save.progress, save.match, 4); draw()`);
    assert.equal(await run('save.round.limit'), 5); await shot('34-issue-5');
    await word(await answer()); await wait(550); assert.equal(await run('document.querySelectorAll(".pick").length'), 4); await click('Reroll'); assert.equal(await run('save.progress.ink >= 50'), true, 'the first one is free');
    await wait(550); await key('4'); assert.equal(await run('save.match.bonuses.length'), 2); await word(await answer()); await wait(550); await shot('35-word-3-boss', true); await size(390, 844); await shot('35b-phone', true); await size(1280, 800); await click(await run('bonusOf(save.match.offer[0]).name'));
    assert.equal(await run('save.round.twists.length'), 2);
    for (const pair of [['strict', 'short'], ['closed', 'unpaid'], ['strict', 'unpaid']]) for (const [w, h] of [[1280, 800], [900, 700], [770, 700], [390, 844], [360, 640]]) { await size(w, h); await run(`save.round = newRound(book, save.progress, 11, [], ${JSON.stringify(pair)}); draw(); scrollTo(0, 0)`); await shot(`36-${pair.join('-')}-${w}`); assert(await run('$("keys").getBoundingClientRect().bottom <= innerHeight'), `${pair} ${w}: the keyboard fits`); }
    await size(1280, 800); await run(`localStorage['spell-issue'] = window.keep || localStorage['spell-issue']; save.read()`);
    await run(`save.startOver(newProgress()); Object.assign(save.progress, { owned: ['ks'], equipped: ['ks'], level: 3, records: { ...newRecords(), played: 9 } }); nextRound()`);

    // Sounds: which ones play, the button, and how loud each is (written as .wav, to listen to)
    await run(`window.heard = []; { const play = Sound.play; Sound.play = function (name, ...more) { if (this.on) heard.push(name); play.call(this, name, ...more); }; } save.match = newMatch(7); nextRound()`);
    const heard = () => run('heard.splice(0).join(" ")');
    await run(`save.round.answer = 'crown'; save.round.removed = ['z']`);
    await word('crane'); assert.equal(await heard(), 'key key key key key guess');
    await key('Backspace'); await key('z'); await key('c'); await key('Backspace'); await key('Enter'); assert.equal(await heard(), 'bad key del');
    await word('fight'); await heard(); await word('crown'); assert.match(await heard(), /guess solved( level)?$/);
    assert.equal(await run('Sound.ctx.state'), 'running');
    await wait(550); await run('save.progress.ink = 99; draw()'); await click('Reroll'); assert.equal(await heard(), 'shuffle');
    await wait(550); await key('1'); assert.match(await heard(), /^page/);
    await run(`document.getElementById('sound').click()`); await key('q'); assert.equal(await heard(), '', 'sound is off');
    await load(); assert.deepEqual(await run('[Sound.on, document.getElementById("sound").title]'), [false, 'Unmute sound'], 'and stays off');
    await run(`document.getElementById('sound').click()`); assert.equal(await run('localStorage["spell-issue-sound"]'), 'on');
    const loud = await run(`(async () => { const all = [];
      for (const name of Object.keys(SOUNDS)) { const c = new OfflineAudioContext(1, 48000 * 2.5, 48000); SOUNDS[name](soundKit(c, c.destination), ['no', 'near', 'hit', 'hit', 'hit']);
        const d = (await c.startRendering()).getChannelData(0); let peak = 0, end = 0; d.forEach((x, i) => { if (Math.abs(x) > peak) peak = Math.abs(x); if (Math.abs(x) > .001) end = i; });
        let hex = ''; for (const x of d) hex += String.fromCharCode(...new Uint8Array(new Int16Array([Math.max(-1, Math.min(1, x)) * 32767]).buffer)); all.push([name, peak, end / 48000, btoa(hex)]); }
      return all; })()`);
    for (const [name, peak, seconds, data] of loud) {
      assert(peak > .02 && peak < .4 && seconds < 2, `${name}: peak ${peak}, ${seconds} s`);
      const pcm = Buffer.from(data, 'base64'), head = Buffer.alloc(44);
      head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(48000, 24); head.writeUInt32LE(96000, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
      fs.writeFileSync(path.join(out, `sound-${name}.wav`), Buffer.concat([head, pcm]));
      console.log(`  ${name.padEnd(8)} peak ${peak.toFixed(2)}, ${seconds.toFixed(2)} s`);
    }

    const all = await run('SKILLS.map(s => s.id)');
    await put({ level: 15, ink: 125, owned: all.filter(x => x !== 'pu'), upgraded: ['lp', 'fm'], equipped: ['dn', 'fm', 'lp'] });
    await shot('7-bet');
    await click('Play it safe');
    for (let i = 0; i < 4; i++) { const w = await missWord(); if (w) await word(w); }
    const before = await run('JSON.stringify(save.round)');
    await load();
    assert.equal(await run('JSON.stringify(save.round)'), before, 'a reload keeps the round');
    await shot('8-free-miss');
    await size(390, 844); await run('save.progress.stars = 12; draw()'); await shot('9-phone');
    assert(await run('document.querySelector("header").offsetHeight < 100'), 'the top bar fits in two rows');
    await click('Skills'); await shot('10-phone-skills');
    await size(1280, 800); await shot('11-all-skills', true);

    await put({ equipped: ['gs', 'ws', 'to'], upgraded: ['gs', 'ws'] });
    await click('Play'); await size(1280, 620); await shot('12-short-window');
    const inkBefore = await run('save.progress.ink');
    await click('Give up (costs 5 Ink)'); await wait(500); await click('Click again');
    assert.deepEqual(await run('[save.round.phase, save.progress.ink]'), ['quit', inkBefore - 5]);
    await size(1920, 1080); await shot('13-gave-up');
    // Double clicks and held keys must not do a second thing
    await click('Skills');
    const owned = ['ks', 'gs', 'eb'];
    await put({ owned, equipped: owned, upgraded: [], ink: 200 });
    await click('Skills'); await click('Remove', 2);
    assert.deepEqual(await run('save.progress.equipped'), ['gs', 'eb']);
    await click('Buy', 2);
    assert.equal(await run('save.progress.equipped.length'), 3);
    await run(`document.getElementById('restart').focus()`);
    for (let i = 0; i < 20; i++) { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', windowsVirtualKeyCode: 13, text: '\r', autoRepeat: i > 0 }); await wait(40); }
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', windowsVirtualKeyCode: 13 });
    assert.equal(await run('save.progress.level'), 15, 'holding Enter does not start over');
    await wait(4200);
    await click('Start over'); await wait(500); await click('Click again');
    assert.deepEqual(await run('[save.progress.level, save.progress.owned.length]'), [1, 0]);
    // Light and dark: follows the device, until the player picks one
    assert.equal(await theme(), 'light');
    await device('dark'); await wait(50);
    assert.equal(await theme(), 'dark');
    await click('Light mode'); await load();
    assert.equal(await theme(), 'light', 'the pick stays after a reload');
    await click('Dark mode'); await load(); await device('light'); await wait(50);
    assert.equal(await theme(), 'dark');
    if (await answer() !== 'crane') await word('crane');
    await word('zzzzz'); await shot('14-dark-play');
    for (let i = 0; i < 5; i++) await key('Backspace');
    await word(await answer()); await shot('15-dark-solved');
    await size(390, 844); await shot('15b-dark-phone-solved', true); await size(1280, 800); await shot('15c-solved');
    await put({ level: 9, ink: 55, owned: ['ks', 'gs', 'ws', 'lp'], upgraded: ['lp'], equipped: ['ks', 'gs'] });
    await click('Skills'); await shot('16-dark-skills', true);
    await size(360, 740); await shot('17-dark-phone-skills'); await click('Play'); await shot('18-dark-phone');
    // Themes: try on, stop, buy, keep after a reload, and every theme on every screen
    const look = () => run('document.documentElement.dataset.look');
    await device('light'); await run(`localStorage.removeItem('spell-issue-theme'); readTheme()`);
    await size(1280, 800); await put({ level: 15, ink: 260, owned: all, upgraded: [], equipped: ['ks', 'gs', 'to'], looks: [] });
    await click('Themes'); await shot('20-themes', true);
    await click('Try it on'); assert.equal(await look(), 'chalk');
    await click('Play'); assert.equal(await look(), 'chalk'); await shot('21-trying');
    await click('Stop'); assert.deepEqual([await look(), await run('save.progress.ink')], ['sheet', 260]);
    await click('Themes'); await click('Try it on'); await load(); assert.equal(await look(), 'sheet', 'trying on ends with a reload');
    await click('Themes'); await click('Try it on'); await click('Play'); await word(await answer()); await wait(550); await key('1');
    assert.equal(await look(), 'sheet', 'or with the next word');
    await click('Themes'); await click('Buy', 2);
    assert.deepEqual([await look(), await run('save.progress.looks.join()')], ['chalk', 'chalk']);
    await load(); assert.equal(await look(), 'chalk');
    await run(`localStorage.setItem('spell-issue-look', 'coin')`); await load(); assert.equal(await look(), 'sheet', 'a theme that is not bought');
    let previews = null;
    for (const id of ['sheet', 'chalk', 'plan', 'type', 'news', 'coin']) {
      // What a theme must not hide, and it must not leak into the previews of the others
      await device('light'); await size(1280, 800); await run(`save.progress.looks = LOOKS.slice(1).map(l => l.id); wearLook('${id}'); show('themes')`); await wait(250);
      const styles = await run(`JSON.stringify([...document.querySelectorAll('.mini, .mini *')].map(x => { const s = getComputedStyle(x); return [s.boxShadow, s.fontFamily, s.fontWeight, s.fontSizeAdjust, s.fontSynthesis, s.borderRadius, s.backgroundColor, s.color, s.borderWidth, s.display, s.fontSize, s.padding].join(); }))`);
      previews ??= styles; assert.equal(styles, previews, `${id} changes the previews`);
      await run(`save.round = newRound(book, { ...newProgress(), level: 15 }, 3); save.match = newMatch(3); save.round.named = 'q'; show('play')`); await wait(250);
      const shadow = s => run(`getComputedStyle(document.querySelector('${s}')).boxShadow`);
      assert.notEqual(await shadow('[data-key=q]'), await shadow('[data-key=w]'), `${id} hides the letter from Tip-Off`);
      assert.notEqual(await shadow('#board .live div'), await shadow('#board .row:last-child div'), `${id} hides the current row`);
      const ground = s => run(`getComputedStyle(document.querySelector('${s}')).backgroundColor`);
      assert.equal(await ground('#board .row:last-child div'), 'rgba(0, 0, 0, 0)', `${id} fills the rows that are still to come`);
      await run(`save.progress.looks = LOOKS.slice(1).map(l => l.id); save.match = newMatch(5); nextRound(); placeBet(book, save.round, false); wearLook('${id}'); draw()`);
      if (await answer() !== 'crane') await word('crane');
      await run(`save.round.bonuses = ['ec', 'er', 'ir']; draw()`);
      await word('zzzzz');
      for (const mode of ['light', 'dark']) {
        await device(mode); await size(1280, 800); await shot(`${id}-${mode}`);
        assert(await run('document.getElementById("keys").getBoundingClientRect().bottom <= innerHeight'), `${id}: the keyboard fits`);
        await size(390, 844); await shot(`${id}-${mode}-phone`);
        assert(await run('document.querySelector("header").offsetHeight < 100'), `${id}: the top bar fits on a phone`);
      }
      await size(1280, 800); for (let i = 0; i < 5; i++) await key('Backspace');
      await word(await answer()); await shot(`${id}-dark-solved`, true);
      await size(900, 800); await shot(`${id}-900`, true);
      assert(await run('(() => { const o = document.querySelector(".offer").getBoundingClientRect(), t = $("table").getBoundingClientRect(); return o.left >= t.left && o.right <= t.right; })()'), `${id}: the bonuses fit`);
      // The boss word: the longest text, a skill that is off, and the keyboard still in the window
      await run(`save.progress.looks = LOOKS.slice(1).map(l => l.id); wearLook('${id}')`);
      for (const [name, w, h, mode] of [['boss', 1280, 800, 'light'], ['boss-dark', 1280, 800, 'dark'], ['boss-phone', 390, 844, 'light'], ['boss-900', 900, 700, 'light'], ['boss-770', 770, 700, 'light'], ['boss-small', 360, 640, 'light']]) {
        await device(mode); await size(w, h); await boss(name === 'boss-dark' ? 'closed' : 'strict', name === 'boss-770' || name === 'boss-small' ? ['sd'] : ['ec', 'nh', 'er', 'ir']); if (name === 'boss-small') await run(`save.round = newRound(book, save.progress, 11, ['sd'], ['strict']); draw()`); if (await answer() !== 'crane') await word('crane'); await word('fuzzy'); await run('scrollTo(0, 0)');
        await shot(`${id}-${name}`);
        assert(await run('document.getElementById("keys").getBoundingClientRect().bottom <= innerHeight'), `${id} ${name}: the keyboard fits`);
      }
      await size(1280, 800); await click('Skills'); await shot(`${id}-dark-skills`, true); await click('Themes'); await shot(`${id}-dark-themes`, true); await click('Play');
    }
    await run(`Object.assign(save.progress.records, { played: 131, solved: 118, run: 4, bestRun: 17, guesses: [1, 9, 31, 42, 24, 9, 2], matches: 26, bestMatch: 1845, bosses: { short: 9, strict: 4, big: 12 }, goals: ['first', 'page', 'three', 'boss', 'ten', 'quick', 'clean', 'last', 'fifty'], unseen: ['fifty'] })`);
    for (const id of ['sheet', 'chalk', 'plan', 'type', 'news', 'coin']) for (const mode of ['light', 'dark']) { await device(mode); await size(1280, 800); await run(`save.progress.looks = LOOKS.slice(1).map(l => l.id); wearLook('${id}'); show('goals')`); await shot(`${id}-${mode}-goals`, true);
      for (const w of [1280, 1000, 900, 770]) { await size(w, 800); if (id !== 'news') assert(await run('Math.abs(document.getElementById("theme").getBoundingClientRect().top - document.getElementById("tab-play").getBoundingClientRect().top) < 25'), `${id}: the top bar is one row at ${w}`); } }
    await size(900, 800); await shot('24-goals-900', true);
    for (const id of ['sheet', 'chalk', 'plan', 'type', 'news', 'coin']) { await size(360, 740); await run(`wearLook('${id}'); draw()`); await shot(`25-phone-goals-${id}`, true); assert(await run('document.querySelector("header").offsetHeight < 100'), `${id}: the top bar fits at 360`); }
    await run(`wearLook('sheet')`); await device('light');
    for (const id of ['chalk', 'plan', 'type', 'news', 'coin']) { await device('dark'); await size(1280, 800); await run(`wearLook('${id}'); Object.assign(save.progress, { issue: 4, perks: ['wide', 'free'], ink: 640, upgraded: SKILLS.filter(s => s.up).map(s => s.id) }); show('reissue')`); await click('Keepsake'); await shot(`37-reissue-${id}`, true); for (const w of [770, 360]) { await size(w, 740); assert(await run('document.documentElement.scrollWidth <= innerWidth')); await shot(`38-reissue-${id}-${w}`); } }
    await run(`wearLook('sheet')`); await device('light');
    await size(360, 740); await click('Themes'); await shot('22-phone-themes', true);
    await run(`save.progress.looks = ['plan']; save.progress.ink = 120; wearLook('sheet'); draw()`); await shot('23-phone-short-of-ink', true);
    if (process.env.KEEP_HTML) fs.writeFileSync(process.env.KEEP_HTML, await run(`document.documentElement.outerHTML.replace(/<script[^]*?<\\/script>/g, '').replace('<head>', '<head><base href="' + location.href + '">')`));
    if (!rest) { await theaterTests(); await progressTests(); }
    assert.deepEqual(errors, []);
    console.log(rest ? 'The rest passed.' : 'Page test passed.', 'Screenshots:', out);
    await send('Browser.close');
  } finally {
    child.kill(); await wait(800);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { console.log('Left behind:', profile); }
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
