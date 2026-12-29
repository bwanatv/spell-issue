// Keeps the progress and the current round in this browser, as one item so they can't get out of step.
'use strict';

const SAVE_KEY = 'spell-issue';
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
// Raise it only when an older build would lose data by reading the save. A save without a number is from before there was one.
const SAVE_VERSION = 1;
const MAX_BACKUP = 100000;   // characters; a real save is about 5000
// Far above real play: an edited number must not freeze or break the page
const CAPS = { ink: 1e6, stars: 1e5, streak: 1e5, issue: 999, rerolls: 100 };

// Saved by a newer version of the game. It isn't broken, so it must be left alone.
function isNewer(text) {
  try { return JSON.parse(text)?.version > SAVE_VERSION; } catch { return false; }
}

// Repairs small damage. Returns null when it isn't a save at all, or a newer one.
function readSave(text, book) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (!isObject(data) || data.version > SAVE_VERSION || !isObject(data.progress)) return null;
  const p = data.progress, clean = newProgress();
  const whole = k => Number.isInteger(p[k]) && p[k] >= 0;
  for (const k of ['ink', 'stars', 'streak']) if (whole(k)) clean[k] = Math.min(p[k], CAPS[k]);
  if (Number.isInteger(p.level)) clean.level = Math.min(MAX_LEVEL, Math.max(1, p.level));
  const ids = x => Array.isArray(x) ? [...new Set(x)].filter(id => skillOf(id)) : [];
  clean.owned = ids(p.owned);
  clean.upgraded = ids(p.upgraded).filter(id => clean.owned.includes(id) && skillOf(id).up);
  for (const id of ids(p.equipped)) if (!whyNotEquip(clean, id)) clean.equipped.push(id);
  clean.looks = LOOKS.slice(1).map(l => l.id).filter(id => Array.isArray(p.looks) && p.looks.includes(id));
  clean.recent = Array.isArray(p.recent) ? p.recent.filter(w => book.answers.has(w)).slice(-RULES.noRepeat) : [];
  if (Number.isInteger(p.issue) && p.issue > 1) clean.issue = Math.min(p.issue, CAPS.issue);
  if (whole('xp')) clean.xp = Math.min(p.xp, xpNeeded(clean) - 1);   // needs the level and the issue
  clean.perks = PERKS.map(x => x.id).filter(id => Array.isArray(p.perks) && p.perks.includes(id));
  if (skillOf(p.kept)) clean.kept = p.kept;
  // Saved before there were matches, bosses or issues
  const { round, match: m } = data;
  if (isObject(round) && !round.twists) { Object.assign(round, { bonuses: [], off: [], ...round, twists: round.boss ? [round.boss] : [], less: 0 }); delete round.boss; }
  if (isObject(m) && !m.twists) { Object.assign(m, { rerolls: 0, ...m, twists: [[], [], [], [], m.boss ? [m.boss] : []], issue: 1, perks: [] }); delete m.boss; }
  if (isObject(m) && Number.isInteger(m.rerolls)) m.rerolls = Math.min(m.rerolls, CAPS.rerolls);
  const match = goodMatch(data.match, book) ? data.match : null;
  clean.records = readRecords(isObject(p.records) ? p.records : firstRecords(p, match));
  checkGoals(clean);
  return { progress: clean, ...pair(goodRound(data.round, book) ? data.round : null, match) };
}

// The round and the match have to belong together. If not, a word in play starts a new match, and a finished (so paid) one is dropped.
function pair(round, match) {
  if (!round) return { round: null, match: null };
  const last = match?.words.at(-1);
  if (isOver(round) ? last?.word === round.answer : match && !matchOver(match) && !match.offer.length) return { round, match };
  return isOver(round) ? { round: null, match: null } : { round, match: newMatch(round.seed) };
}

// Bounds for what a loaded save puts in loops, sums and on the page. They are loose: a round that fails them is lost.
const num = (n, min = -1e6, max = 1e6) => Number.isInteger(n) && n >= min && n <= max;
const list = (l, most, ok) => Array.isArray(l) && l.length <= most && l.every(ok);
const short = (t, most) => typeof t === 'string' && t.length <= most;

function goodMatch(m, book) {
  const bosses = l => list(l, BOSSES.length, id => bossOf(id)), bonus = l => list(l, BONUSES.length, id => bonusOf(id));
  return isObject(m) && Number.isSafeInteger(m.seed)
    && list(m.words, RULES.matchWords, w => isObject(w) && book.answers.has(w.word) && ['solved', 'missed', 'quit'].includes(w.how) && num(w.guesses, 0, 20) && num(w.xp) && num(w.ink))
    && bonus(m.bonuses) && bonus(m.offer) && (m.next === '' || !!bonusOf(m.next)) && Array.isArray(m.twists) && m.twists.length === RULES.matchWords && m.twists.every(bosses)
    && num(m.issue, 1, CAPS.issue) && list(m.perks, PERKS.length, id => perkOf(id)) && num(m.rerolls, 0, CAPS.rerolls) && num(m.allInk, 0) && typeof m.record === 'boolean';
}

function goodRound(r, book) {
  const five = x => Array.isArray(x) && x.length === 5;
  const word = w => typeof w === 'string' && /^[a-z]{5}$/.test(w);
  const letter = c => typeof c === 'string' && /^[a-z]$/.test(c), maybe = c => c === '' || letter(c);
  const skills = l => list(l, SKILLS.length, id => skillOf(id));
  return isObject(r) && book.answers.has(r.answer) && ['bet', 'play', 'solved', 'missed', 'quit'].includes(r.phase)
    && Number.isInteger(r.seed) && num(r.letterXp, 0, 1000) && [0, 1, 2].includes(r.tier)
    && num(r.limit, RULES.dnRows - 1, RULES.rows + RULES.draftRows + 1) && num(r.used, 0, r.limit) && num(r.freeUsed, 0, RULES.freeMiss[1])   // or the board would never end
    && list(r.rows, r.limit + r.freeUsed, x => isObject(x) && word(x.word) && five(x.marks) && x.marks.every(k => ['hit', 'near', 'no'].includes(k)))
    && five(r.known) && five(r.shown) && r.shown.every(maybe) && skills(r.skills) && skills(r.upgraded) && skills(r.off)
    && list(r.removed, 26, letter) && list(r.gold, 5, i => num(i, 0, 4))
    && list(r.notes, 30, n => isObject(n) && (skillOf(n.id) || bonusOf(n.id)) && short(n.text, 200))
    && list(r.bonuses, BONUSES.length, id => bonusOf(id))
    && list(r.twists, BOSSES.length, id => bossOf(id)) && [0, 1].includes(r.less) && maybe(r.named) && [r.bet, r.extra].every(x => typeof x === 'boolean')
    && (r.vowels === null || num(r.vowels, 0, 5)) && [null, true, false].includes(r.twice)
    && (['bet', 'play'].includes(r.phase) ? r.result === null : goodResult(r.result));
}
function goodResult(r) {
  return isObject(r) && list(r.lines, 30, l => Array.isArray(l) && short(l[0], 80) && num(l[1]) && num(l[2]))
    && [r.xp, r.ink, r.stars].every(n => n === undefined || num(n))
    && list(r.levels, MAX_LEVEL, l => num(l, 2, MAX_LEVEL)) && list(r.goals ?? [], GOALS.length, id => typeof id === 'string');
}

// A number made from everything in a backup file, so a file that was changed by hand is refused. It stops an edit in a text editor, not someone who reads this code: that takes a server.
// Plain sums, because the browser's own crypto is missing on a page without https.
function sealOf(data) {
  let a = 0x5e11, b = 0x155e;
  for (const c of 'Spell Issue backup ' + JSON.stringify(data)) {
    const n = c.codePointAt(0);
    a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677);
    a ^= b >>> 15; b ^= a >>> 13;
  }
  return [a, b].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const sealed = data => JSON.stringify({ ...data, seal: sealOf(data) });

// A backup file: { found, date }, or { error: 'other', 'newer', 'edited' or 'damaged' }. Nothing is changed.
function readBackup(text, book) {
  let data;
  try { data = JSON.parse(text); } catch { return { error: 'other' }; }
  if (text.length > MAX_BACKUP || !isObject(data) || data.game !== SAVE_KEY) return { error: 'other' };
  if (data.version > SAVE_VERSION) return { error: 'newer' };
  const { seal, ...rest } = data;
  if (seal !== sealOf(rest)) return { error: 'edited' };
  const whole = num(data.version, 1) && Number.isInteger(data.progress?.level), hadRound = !!data.round, hadMatch = !!data.match;
  const found = whole ? readSave(text, book) : null;
  // A save may drop a damaged word; a file that would is not what was saved
  if (!found || (hadRound && !found.round) || (hadMatch && found.match?.seed !== data.match.seed)) return { error: 'damaged' };   // or another match in its place
  return { found, date: /^\d{4}-\d\d-\d\d$/.test(data.date) ? data.date : '' };
}
const today = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');   // here, not UTC
const backupName = (progress, date) => `spell-issue-level-${progress.level}-${date}.json`;

// Games set aside by starting over, a reissue, a loaded backup or going back: the newest first. When they are full, the least far one goes.
const EARLIER = 3;
const farness = p => [p.issue, p.stars, p.level, p.owned.length + p.upgraded.length, p.looks.length, p.xp, p.ink, p.records.played];
function further(a, b) {
  const x = farness(a), y = farness(b), i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

class Save {
  // `moved` is called when another page has saved in the meantime and this one took that over
  constructor(storage, book, moved = () => {}) {
    Object.assign(this, { storage, book, moved, works: !!storage, newer: false, unread: false, seen: undefined, damaged: null, why: '' });
    this.read();
  }
  // Asked right before every change, so a tab that was left open can't write over what another one saved. True: change nothing.
  blocked() {
    let text = null;
    try { text = this.storage?.getItem(SAVE_KEY) ?? null; this.unread = false; } catch { this.unread = true; return this.newer; }   // then nothing is written, see barred()
    if (isNewer(text)) this.newer = true;
    if (this.newer) { this.why = 'newer'; return true; }
    if (text === this.seen || !this.read()) return false;
    this.why = 'moved'; this.moved();
    return true;
  }
  // For what replaces the game: not while the stored one can't be seen either
  barred() {
    if (this.blocked()) return true;
    if (this.unread) this.why = 'full';
    return this.unread;
  }
  // True when it found a game. If the save was emptied or damaged under an open page, the page keeps the game it has: it may be the last copy.
  read() {
    let text = null, found = null;
    try { text = this.storage?.getItem(SAVE_KEY) ?? null; this.unread = false; } catch { this.unread = true; this.works = false; }
    if (isNewer(text)) this.newer = true;
    if (!this.newer && !this.unread) {
      found = text === null ? null : readSave(text, this.book);
      this.seen = text; this.damaged = found ? null : text;
      this.rescue();
    }
    if (found || !this.progress) { this.progress = found?.progress || newProgress(); this.round = found?.round || null; this.match = found?.match || null; }
    return !!found;
  }
  // Copies a save that can't be read. Until that worked, nothing is written over it.
  rescue() {
    if (this.damaged === null) return true;
    try { this.storage.setItem(SAVE_KEY + '-broken', this.damaged); this.damaged = null; return true; } catch { this.works = false; return false; }
  }
  text({ progress, round, match } = this) { return JSON.stringify({ version: SAVE_VERSION, progress, round, match }); }
  backup(date = today()) {
    const { progress, round, match } = this;
    return sealed({ game: SAVE_KEY, version: SAVE_VERSION, date, progress, round, match });
  }
  write() {
    if (this.blocked() || !this.rescue()) return;
    if (this.unread) { this.works = false; return; }   // there may be a game that can't be seen now
    try { const text = this.text(); this.storage.setItem(SAVE_KEY, text); this.seen = text; this.works = true; } catch { this.works = false; }
  }

  // { games, whole }: `whole` is false when something in there can't be read. Before there was a list, it held one game. Throws when storage does.
  shelf() {
    const text = this.storage?.getItem(SAVE_KEY + '-before') ?? null; let data = null;
    if (text === null || isNewer(text)) return { games: [], whole: true };
    try { data = JSON.parse(text); } catch { /* damaged */ }
    const all = Array.isArray(data?.games) ? data.games : [data], games = all.map(g => readSave(JSON.stringify(g), this.book)).filter(Boolean);
    return { games, whole: games.length === all.length };
  }
  earlier() { try { return this.shelf().games; } catch { return []; } }
  // The list with this game added, and the games that are lost by it: { games, lost, kept }. Lost is one at most, or more after a swap that was cut off. `kept` is false for a game with nothing to lose.
  // Starting over carries a lot on, so a game that hasn't gone anywhere loses nothing by it; a loaded backup (`all`) replaces everything.
  adding(all) {
    const same = (a, b) => JSON.stringify({ ...a, recent: [] }) === JSON.stringify({ ...b, recent: [] }), { progress, round, match } = this;
    const { games } = this.shelf();
    if (same(progress, all ? newProgress() : startAgain(progress))) return { games, lost: [], kept: false };
    const lost = [];
    const list = [{ progress, round, match }, ...games.filter(g => this.text(g) !== this.text())];
    while (list.length > EARLIER) lost.push(...list.splice(list.indexOf(list.reduce((least, g) => further(g.progress, least.progress) ? least : g)), 1));
    return { games: list, lost, kept: true };
  }
  // Throws when it can't be saved. Nothing unreadable or newer is written over.
  keep(games) {
    const key = SAVE_KEY + '-before', old = this.storage.getItem(key);
    if (isNewer(old)) { this.why = 'newer'; throw new Error('newer'); }
    if (!this.shelf().whole) this.storage.setItem(key + '-broken', old);
    this.storage.setItem(key, JSON.stringify({ version: SAVE_VERSION, games }));
  }
  // The caller deals a new word and writes, so another tab never sees an empty round. False, and nothing changed, when this game can't be set aside.
  startOver(progress = startAgain(this.progress)) {
    if (this.barred()) return false;
    this.why = 'full';
    if (this.storage) try { this.keep(this.adding().games); } catch { return false; }
    this.progress = progress; this.round = null; this.match = null;
    return true;
  }
  // Puts another game in place of this one (`found` is from readSave), and `games` in the list. `during` is the list until it's done, so a crash halfway loses nothing. False, and nothing changed, when the browser won't save it.
  take(found, games, during = games) {
    const before = SAVE_KEY + '-before', text = this.text(found);
    this.why = 'full';
    try {
      const old = this.storage.getItem(before);
      if (!this.rescue()) return false;
      this.keep(during);
      try { this.storage.setItem(SAVE_KEY, text); }
      catch (e) {   // put the list back, or it holds this game twice and not the other one
        if (old === null) this.storage.removeItem(before); else this.storage.setItem(before, old);
        throw e;
      }
      if (during !== games) try { this.keep(games); } catch { /* it is in the list once too often */ }
    } catch { return false; }
    const { progress, round, match } = found;
    Object.assign(this, { progress, round, match, seen: text, works: true });
    return true;
  }
  load(found) {
    if (this.barred()) return false;
    this.why = 'full';
    try { return this.take(found, this.adding(true).games); } catch { return false; }
  }
  // Swaps with an earlier game, so going back can be undone the same way. `id` is its text(): the list may have changed since it was shown.
  goBack(id) {
    if (this.barred()) return false;
    const { progress, round, match } = this, games = this.earlier(), found = games.find(g => this.text(g) === id), now = { progress, round, match };
    this.why = 'moved';
    return !!found && this.take(found, [now, ...games.filter(g => g !== found)], [now, ...games]);
  }
}

if (typeof module !== 'undefined') module.exports = { SAVE_KEY, SAVE_VERSION, MAX_BACKUP, isNewer, readSave, readBackup, today, backupName, EARLIER, Save };
