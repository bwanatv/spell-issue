// Balance simulator for the design in ../docs/game-design.md. A computer player, not a human.
// Run: node sim.js [calibrate|careers|loadouts|all] [average|weak]
'use strict';
const fs = require('fs');
const load = (file, name) => new Function(fs.readFileSync(require('path').join(__dirname, '..', file), 'utf8') + '\nreturn ' + name + ';')(); // already an array
const mk = w => {
  const c = [...w].map(ch => ch.charCodeAt(0) - 97);
  const n = new Array(26).fill(0); c.forEach(x => n[x]++);
  const vowels = c.filter(x => 'aeiou'.includes(String.fromCharCode(97 + x))).length;
  return { w, c, n, vowels, dup: n.some(v => v > 1) };
};
// ../words.js (made by make_words.js) holds the answers in 3 tiers: easy, tricky, hard
const TIERS = require('path').join(__dirname, '../words.js');
function baseWords() {
  const ok = new Set(load('guesses.js', 'GUESSES'));
  const list = f => require(require('path').join(__dirname, f));
  return [...new Set([...list('answers.js'), ...list('tricky.js')])].filter(w => ok.has(w));
}
const WORDS = process.env.MEASURE ? { easy: baseWords(), tricky: [], hard: [] } : require(TIERS);
const TIER = [WORDS.easy, WORDS.tricky, WORDS.hard].map(l => l.map(mk));
const ANSWERS = TIER.flat();
const answerSet = new Set(ANSWERS.map(a => a.w));
const EXTRA = load('guesses.js', 'GUESSES').filter(w => !answerSet.has(w)).map(mk);

// ---------- tunable numbers ----------
const CFG = {
  greenXp: 10, solveXp: 150, unusedXp: 20,
  solveInk: 10, missInk: 4, betMissInk: 2, starXp: 3000, starInk: 25,  // level-up gift = price of the skill it unlocks
  // XP needed for levels 2..15
  levelXp: [400, 700, 1000, 1400, 1700, 2000, 2200, 2400, 2500, 2600, 2800, 3000, 3200, 3500],
  tierPrice: [0, 30, 40, 60, 80],
  junk: [2, 3],            // Ink per removed key, base and II
  streakStep: 2, streakCap: [10, 16],
  lcNeed: [4, 3],         // known spots Last Chance needs, base and II
  dnRows: 5, dnAdd: [1, 2], // Double or Nothing: rows, extra solve pay (1 = +100%)
  puXp: [75, 150], puInk: [5, 10],
  tierXp: [0, 25, 50],     // extra solve XP for an easy, tricky, hard word
  // chance of an easy, tricky, hard word, from this level on
  mix: [[1, [.80, .20, 0]], [4, [.50, .40, .10]], [8, [.25, .45, .30]], [12, [.10, .40, .50]], [15, [0, .30, .70]]],
  plowOn: 'stuck',         // Snowplow acts on a guess with no new green ('stuck') or with one ('green', first version)
  goldXp: 20, thumbXp: 10, plow: [2, 3], maxHelp: 2,
};
// id, name, tier. Order = unlock order (level 2..15).
const SKILLS = [
  ['ks', 'Key Sweep', 1], ['gs', 'Golden Spot', 1], ['ws', 'Word Scan', 1],
  ['lp', 'Lucky Peek', 2], ['fm', 'Free Miss', 2], ['to', 'Tip-Off', 2],
  ['eb', 'Early Bird', 2], ['gt', 'Green Thumb', 2], ['hs', 'Hot Streak', 2],
  ['sp', 'Snowplow', 3], ['jd', 'Junk Dealer', 3], ['pu', 'Purist', 4],
  ['lc', 'Last Chance', 3], ['dn', 'Double or Nothing', 4],
];
const NAME = Object.fromEntries(SKILLS.map(s => [s[0], s[1]]));
const NO_UPGRADE = new Set(['to', 'gt']);
const HELP = ['ks', 'ws', 'lp', 'fm', 'to', 'sp', 'lc'];   // at most CFG.maxHelp equipped; Purist needs none

// Computer players. mem = chance each grey/yellow clue is remembered for a given guess;
// odd = chance the guess is drawn from all accepted words, not only likely answers.
const PLAYERS = {
  average: { mem: 0.68, odd: 0.40 },
  weak: { mem: 0.40, odd: 0.60 },
};

let seed = 1;
const reseed = s => { seed = s >>> 0; };
const rnd = () => {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = a => a[Math.floor(rnd() * a.length)];

function score(guess, secret) {
  const res = [0, 0, 0, 0, 0], left = secret.n.slice();
  for (let i = 0; i < 5; i++) if (guess.c[i] === secret.c[i]) { res[i] = 2; left[guess.c[i]]--; }
  for (let i = 0; i < 5; i++) if (res[i] !== 2 && left[guess.c[i]] > 0) { res[i] = 1; left[guess.c[i]]--; }
  return res;
}
// facts: {pos, ch, is} position is / is not a letter; {ch, min, max} letter count
function factsFrom(guess, res) {
  const out = [], hit = {};
  for (let i = 0; i < 5; i++) if (res[i]) hit[guess.c[i]] = (hit[guess.c[i]] || 0) + 1;
  for (let i = 0; i < 5; i++) {
    const ch = guess.c[i];
    if (res[i] === 2) out.push({ pos: i, ch, is: true });
    else {
      out.push({ pos: i, ch, is: false });
      out.push(res[i] === 1 ? { ch, min: hit[ch], max: 5 } : { ch, min: hit[ch] || 0, max: hit[ch] || 0 });
    }
  }
  return out;
}
const holds = (w, f) => f.pos !== undefined ? (w.c[f.pos] === f.ch) === f.is
  : w.n[f.ch] >= f.min && w.n[f.ch] <= f.max;

const stats = { blocked: 0, shown: 0 };
const fired = {};   // id -> [times it could have helped, times it did]
const note = (id, did) => { const f = fired[id] = fired[id] || [0, 0]; f[0]++; if (did) f[1]++; };
const ALL = ANSWERS.concat(EXTRA);

function pickSecret(level) {
  const m = CFG.mix.filter(x => x[0] <= level).pop()[1], x = rnd();
  const t = x < m[0] ? 0 : x < m[0] + m[1] ? 1 : 2;
  return { secret: pick(TIER[t]), tier: t };
}

// Play one round. eq = Set of equipped skill ids, up = Set of upgraded ids, st = {streak}
function playRound(player, eq, up, st, level = 15, forced = null) {
  const { secret, tier } = forced ? { secret: forced, tier: 0 } : pickSecret(level);
  const has = id => eq.has(id), two = id => has(id) && up.has(id);
  const bet = has('dn');
  const rows = bet ? CFG.dnRows : 6;
  const removed = new Array(26).fill(false);
  const clues = [];     // from guesses; may be forgotten
  const fixed = [];     // shown by skills on screen; never forgotten
  const soft = [];      // Word Scan facts
  const known = [false, false, false, false, false];  // green or revealed
  const revealed = [false, false, false, false, false];
  const tried = new Array(26).fill(false);
  let nRemoved = 0, letters = 0, greenXp = 0, freeUsed = 0, used = 0, limit = rows, solved = false, extra = false;
  const gold = new Set();
  if (has('gs')) { while (gold.size < (two('gs') ? 2 : 1)) gold.add(Math.floor(rnd() * 5)); }

  const fitsScreen = (w, more) => {
    for (const f of clues) if (!holds(w, f)) return false;
    for (const f of fixed) if (!holds(w, f)) return false;
    for (const f of soft) if (!f(w)) return false;
    for (let i = 0; i < 26; i++) if (removed[i] && w.n[i]) return false;
    return !more || more(w);
  };
  const threeWords = more => {
    // at least 3 accepted words, 2 of them likely answers (ANSWERS come first in ALL)
    let k = 0, a = 0;
    for (let i = 0; i < ALL.length; i++) {
      if (i === ANSWERS.length && a < 2) break;
      if (fitsScreen(ALL[i], more)) { k++; if (i < ANSWERS.length) a++; if (k >= 3 && a >= 2) { stats.shown++; return true; } }
    }
    stats.blocked++;
    return false;
  };
  const removeKeys = count => {
    const pool = [];
    for (let i = 0; i < 26; i++) if (!secret.n[i] && !removed[i] && !tried[i]) pool.push(i);
    for (let done = 0; done < count && nRemoved < 8 && pool.length;) {
      const ch = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      if (!threeWords(w => !w.n[ch])) continue;
      removed[ch] = true; nRemoved++; done++;
    }
  };

  if (has('ks')) { removeKeys(two('ks') ? 3 : 2); note('ks', nRemoved > 0); }
  if (has('to')) {
    const opts = [...new Set(secret.c)].sort(() => rnd() - 0.5);
    for (const ch of opts) if (threeWords(w => w.n[ch] > 0)) { fixed.push({ ch, min: 1, max: 5 }); letters++; break; }
    note('to', letters > 0);
  }
  if (has('ws')) {
    const v = w => w.vowels === secret.vowels;
    if (threeWords(v)) soft.push(v);
    if (two('ws')) { const d = w => w.dup === secret.dup; if (threeWords(d)) soft.push(d); }
  }

  const guessed = new Set();
  while (used < limit && !solved) {
    // the player picks a word
    const mem = clues.filter(f => (f.pos !== undefined && f.is) || rnd() < player.mem);
    const softMem = soft;   // Word Scan stays on screen
    const ok = w => {
      if (guessed.has(w.w)) return false;
      for (let i = 0; i < 26; i++) if (removed[i] && w.n[i]) return false;   // key is gone
      for (const f of fixed) if (!holds(w, f)) return false;
      for (const f of mem) if (!holds(w, f)) return false;
      for (const f of softMem) if (!f(w)) return false;
      return true;
    };
    const src = rnd() < player.odd ? EXTRA : ANSWERS;
    let g = null;
    const opening = guessed.size === 0;
    for (let t = 0; t < 40 && !g; t++) {
      const w = pick(src);
      if (ok(w) && !(opening && w.dup)) g = w;
    }
    if (!g) {
      let list = src.filter(ok);
      if (!list.length) list = ANSWERS.filter(ok);
      if (!list.length) list = [secret];
      g = pick(list);
    }
    guessed.add(g.w);
    const res = score(g, secret);
    g.c.forEach(c => { tried[c] = true; });
    let newGreen = false;
    for (let i = 0; i < 5; i++) {
      if (res[i] !== 2 || known[i]) continue;
      known[i] = true; newGreen = true;
      greenXp += CFG.greenXp;
      if (gold.has(i) && guessed.size <= 3) greenXp += CFG.goldXp;
      if (has('gt') && g.w !== secret.w) greenXp += CFG.thumbXp;
    }
    clues.push(...factsFrom(g, res));
    solved = g === secret || g.w === secret.w;
    const miss = res.every(x => x === 0);
    if (miss && has('fm') && !bet && freeUsed < (two('fm') ? 2 : 1)) freeUsed++; else used++;
    if (solved) break;

    if (newGreen === (CFG.plowOn === 'green') && has('sp') && nRemoved < 8) { const b = nRemoved; removeKeys(CFG.plow[two('sp') ? 1 : 0]); note('sp', nRemoved > b); }
    const guessNo = guessed.size;
    if (has('lp') && (two('lp') ? guessNo % 2 === 1 : guessNo % 2 === 0)) {
      const k = known.filter(Boolean).length;
      if (k <= 1 && letters < 2) {
        const spots = [0, 1, 2, 3, 4].filter(i => !known[i] && !gold.has(i)).sort(() => rnd() - 0.5);
        const before = letters;
        for (const i of spots) if (threeWords(w => w.c[i] === secret.c[i])) {
          fixed.push({ pos: i, ch: secret.c[i], is: true });
          known[i] = true; revealed[i] = true; letters++; break;
        }
        note('lp', letters > before);
        if (letters === before) removeKeys(1);   // nothing safe to show: take a key instead
      }
    }
    if (used >= limit && !extra && has('lc') && !bet && known.filter(Boolean).length >= CFG.lcNeed[two('lc') ? 1 : 0]) {
      extra = true; limit++;
    }
  }

  // payout
  let xp = greenXp, ink = 0;
  if (solved) {
    const late = used > 6;
    let sx = CFG.solveXp, si = CFG.solveInk;
    let extraX = 0, extraI = 0;   // bonuses add, never multiply
    if (bet) { const m = CFG.dnAdd[two('dn') ? 1 : 0]; extraX += m; extraI += m; }
    if (has('pu') && !HELP.some(has)) { const t = two('pu') ? 1 : 0; extraX += CFG.puXp[t] / CFG.solveXp; extraI += CFG.puInk[t] / CFG.solveInk; }
    if (has('eb') && used <= (two('eb') ? 4 : 3)) extraI += 1;
    let sxp = sx * (1 + extraX), sink = si * (1 + extraI);
    if (has('hs')) sink += Math.min(st.streak * CFG.streakStep, CFG.streakCap[two('hs') ? 1 : 0]);
    if (late) { sxp = Math.ceil(sxp / 2); sink = Math.ceil(sink / 2); }
    xp += sxp + CFG.tierXp[tier] + CFG.unusedXp * Math.max(0, rows - used);
    ink = sink;
    if (has('jd')) ink += nRemoved * CFG.junk[two('jd') ? 1 : 0];
    st.streak = has('hs') ? st.streak + 1 : 0;
  } else {
    st.streak = 0;
    if (bet) { xp = 0; ink = CFG.betMissInk; } else ink = CFG.missInk;
  }
  return { solved, rows: used, xp, ink };
}

// ---------- loadout policies: which 3 owned skills get equipped ----------
const POLICIES = {
  nothing: [],
  typical: ['lp', 'ks', 'sp', 'fm', 'lc', 'to', 'gt', 'gs', 'ws'],   // help first, then XP
  income: ['dn', 'pu', 'hs', 'eb', 'gt', 'jd', 'gs', 'ks'],          // XP and Ink first
  xpfirst: ['gt', 'gs', 'pu'],
  random: null,
};
function equip(policy, owned) {
  const list = POLICIES[policy] === null ? [...owned].sort(() => rnd() - 0.5) : POLICIES[policy].filter(id => owned.has(id));
  const out = [];
  for (const id of list) if (out.length < 3 && !(HELP.includes(id) && out.filter(x => HELP.includes(x)).length >= CFG.maxHelp)) out.push(id);
  return new Set(out);
}

function career(player, policy, buyUpgrades) {
  let level = 1, xp = 0, ink = 0, round = 0;
  const owned = new Set(), up = new Set(), st = { streak: 0 }, unlock = [];
  const price = i => CFG.tierPrice[SKILLS[i][2]];
  const shop = () => {
    for (let i = 0; i < level - 1; i++) {
      const id = SKILLS[i][0];
      if (!owned.has(id) && ink >= price(i)) { ink -= price(i); owned.add(id); unlock[i].boughtAt = round; }
    }
    if (!buyUpgrades) return;
    for (let i = 0; i < level - 1; i++) {
      const id = SKILLS[i][0];
      if (!owned.has(id) || up.has(id) || NO_UPGRADE.has(id)) continue;
      if (ink >= price(i)) { ink -= price(i); up.add(id); }
    }
  };
  let maxRound = null;
  while (round < 1000) {
    round++;
    const r = playRound(player, equip(policy, owned), up, st, level);
    ink += r.ink; xp += r.xp;
    while (level < 15 && xp >= CFG.levelXp[level - 1]) {
      xp -= CFG.levelXp[level - 1]; level++; ink += price(level - 2);
      unlock[level - 2] = { at: round, ink, boughtAt: null };
    }
    shop();
    if (level === 15) {
      maxRound = maxRound || round;
      if (owned.size === 14) break;
    }
  }
  return { unlock, maxRound, rounds: round, ink, upgrades: up.size };
}

const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const pct = (k, n) => (100 * k / n).toFixed(1) + '%';

function evalLoadout(player, ids, upgraded, n, s, level = 15) {
  reseed(s);
  const eq = new Set(ids), up = new Set(upgraded ? ids.filter(i => !NO_UPGRADE.has(i)) : []), st = { streak: 0 };
  let wins = 0, rows = 0, xp = 0, ink = 0, early = 0;
  for (let i = 0; i < n; i++) {
    const r = playRound(player, eq, up, st, level);
    if (r.solved) { wins++; rows += r.rows; if (r.rows <= 3) early++; }
    xp += r.xp; ink += r.ink;
  }
  return { early: early / n, win: wins / n, guesses: rows / wins, xp: xp / n, ink: ink / n };
}
const fmt = r => `win ${(100 * r.win).toFixed(1)}%  rows ${r.guesses.toFixed(2)}  XP/round ${r.xp.toFixed(0)}  Ink/round ${r.ink.toFixed(1)}`;

function calibrate() {
  console.log(`\n== Words: ${TIER[0].length} easy, ${TIER[1].length} tricky, ${TIER[2].length} hard, ${EXTRA.length} other accepted words`);
  for (const [k, p] of Object.entries(PLAYERS)) for (const [level] of CFG.mix) {
    console.log(k.padEnd(8), 'from level', String(level).padStart(2), '| no skills', fmt(evalLoadout(p, [], false, 10000, 11, level)),
      '| Lucky Peek II + Word Scan II', fmt(evalLoadout(p, ['lp', 'ws'], true, 10000, 11, level)));
  }
}

function careers(N) {
  for (const [pn, p] of Object.entries(PLAYERS).filter(e => !process.argv[3] || e[0] === process.argv[3])) {
    for (const policy of ['nothing', 'typical', 'income', 'xpfirst', 'random']) {
      for (const ups of [false, true]) {
        if (ups && policy !== 'typical') continue;
        reseed(1000);
        const all = [];
        for (let i = 0; i < N; i++) all.push(career(p, policy, ups));
        console.log(`\n== Careers: ${pn} player, loadout "${policy}", ${ups ? 'buys upgrades when allowed' : 'no upgrades'} (${N} careers)`);
        console.log('lvl skill              price  round(med)  rounds-in-level  ink@unlock(med/p10)  buy-at-once  within1  within2');
        let prev = 0;
        SKILLS.forEach((s, i) => {
          const u = all.map(c => c.unlock[i]);
          const at = q(u.map(x => x.at), 0.5);
          const wait = u.map(x => x.boughtAt - x.at);
          console.log([String(i + 2).padStart(3), s[1].padEnd(18), String(CFG.tierPrice[s[2]]).padStart(5), String(at).padStart(11), String(at - prev).padStart(16),
            `${q(u.map(x => x.ink), 0.5)}/${q(u.map(x => x.ink), 0.1)}`.padStart(20),
            pct(wait.filter(w => w === 0).length, N).padStart(12), pct(wait.filter(w => w <= 1).length, N).padStart(8), pct(wait.filter(w => w <= 2).length, N).padStart(8)].join(' '));
          prev = at;
        });
        console.log(`round of MAX med ${q(all.map(c => c.maxRound), 0.5)} p90 ${q(all.map(c => c.maxRound), 0.9)}; all 14 owned at round med ${q(all.map(c => c.rounds), 0.5)}; Ink left then med ${q(all.map(c => c.ink), 0.5)}; upgrades med ${q(all.map(c => c.upgrades), 0.5)}`);
      }
    }
  }
}

function loadouts() {
  const ids = SKILLS.map(s => s[0]);
  const combos = [];
  for (let a = 0; a < 14; a++) for (let b = a + 1; b < 14; b++) for (let c = b + 1; c < 14; c++) {
    const t = [ids[a], ids[b], ids[c]];
    if (t.filter(x => HELP.includes(x)).length <= CFG.maxHelp) combos.push(t);
  }
  const label = c => c.map(i => NAME[i]).join(' + ') || 'no skills';
  for (const [pn, p] of Object.entries(PLAYERS).filter(e => !process.argv[3] || e[0] === process.argv[3])) {
    console.log(`\n==== ${pn} player: single skills (20000 rounds each, base then II)`);
    console.log('no skills'.padEnd(20), fmt(evalLoadout(p, [], false, 20000, 5)));
    stats.blocked = stats.shown = 0;
    for (const id of ids) {
      console.log(NAME[id].padEnd(20), fmt(evalLoadout(p, [id], false, 20000, 5)));
      if (!NO_UPGRADE.has(id)) console.log((NAME[id] + ' II').padEnd(20), fmt(evalLoadout(p, [id], true, 20000, 5)));
    }
    console.log(`Three Words rule blocked ${pct(stats.blocked, stats.blocked + stats.shown)} of attempted skill effects (single-skill runs)`);
    console.log(`\n==== ${pn} player: all ${combos.length} loadouts, all upgraded (1000 rounds screen, best 8 re-run at 10000)`);
    const screen = combos.map(c => ({ c, r: evalLoadout(p, c, true, 1000, 77) }));
    for (const key of ['win', 'xp', 'ink']) {
      const top = [...screen].sort((x, y) => y.r[key] - x.r[key]).slice(0, 8)
        .map(x => ({ c: x.c, r: evalLoadout(p, x.c, true, 10000, 123) })).sort((x, y) => y.r[key] - x.r[key]);
      console.log(`best by ${key}:`);
      top.slice(0, 4).forEach(x => console.log('  ' + label(x.c).padEnd(50), fmt(x.r)));
    }
    console.log('example builds (II):');
    for (const c of [['ks', 'sp', 'jd'], ['pu', 'dn', 'eb'], ['gs', 'gt', 'pu'], ['lp', 'lc', 'hs']])
      console.log('  ' + label(c).padEnd(50), fmt(evalLoadout(p, c, true, 10000, 123)));
    console.log('typical loadouts, base (no upgrades):');
    for (const c of [['ks'], ['ks', 'gs', 'ws'], ['lp', 'ks', 'gs'], ['ks', 'sp', 'jd']])
      console.log('  ' + label(c).padEnd(50), fmt(evalLoadout(p, c, false, 10000, 123)));
  }
}

const mode = process.argv[2] || 'all';
if (mode === 'calibrate' || mode === 'all') calibrate();
if (mode === 'careers' || mode === 'all') careers(300);
if (mode === 'loadouts' || mode === 'all') loadouts();
