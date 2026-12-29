// Small, quiet sounds, made by the browser itself: no files, so nothing to load and no license.
// Sound.play(name) is called by app.js for what the player did, never by the drawing code. Without audio it does nothing.
'use strict';

const SOUND_KEY = 'spell-issue-sound';   // apart from the save, like the theme
const SCALE = [523.25, 587.33, 659.25, 783.99, 880];   // C D E G A: any two of them sound good together

// The tools: a soft note, and a tap or swish made of noise. `at` is in seconds from now.
function soundKit(ctx, out) {
  const start = ctx.currentTime + .005;
  if (!ctx.hiss) { ctx.hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const data = ctx.hiss.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; }
  const shape = (at, peak, rise, length) => {
    const g = ctx.createGain(), t = start + at;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + length); g.gain.linearRampToValueAtTime(0, t + length + .01);
    g.connect(out);
    return [g, t, t + length + .02];
  };
  return {
    note(at, from, peak, length = .3, { to = from, type = 'sine' } = {}) {
      const [g, t, end] = shape(at, peak, .006, length), o = ctx.createOscillator();
      o.type = type; o.frequency.setValueAtTime(from, t); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + length * .6);
      o.connect(g); o.start(t); o.stop(end);
    },
    noise(at, from, peak, length = .03, to = from) {
      const [g, t, end] = shape(at, peak, length > .06 ? length * .3 : .002, length), n = ctx.createBufferSource(), f = ctx.createBiquadFilter();
      n.buffer = ctx.hiss; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(from, t); if (to !== from) f.frequency.exponentialRampToValueAtTime(to, t + length);
      n.connect(f).connect(g); n.start(t, Math.random() * .2); n.stop(end);
    },
  };
}

const SOUNDS = {
  key: k => k.noise(0, 1500 + Math.random() * 500, .3),
  del: k => k.noise(0, 850, .34),
  bad: k => { k.note(0, 165, .16, .11, { type: 'triangle' }); k.note(.1, 147, .16, .14, { type: 'triangle' }); },
  // One sound per tile, in step with the stamp animation: gray a tap, yellow a low note, green climbs the scale
  guess: (k, marks) => {
    let hits = 0;
    marks.forEach((m, i) => { const at = i * .06; k.noise(at, 700, .22); if (m === 'near') k.note(at, 392, .08, .16); if (m === 'hit') k.note(at, SCALE[hits++], .13, .22); });
  },
  solved: k => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { k.note(.38 + i * .075, f, .13, .5); k.note(.38 + i * .075, f * 2, .025, .3); }),
  missed: k => { k.note(.38, 329.63, .11, .3, { type: 'triangle' }); k.note(.56, 261.63, .11, .5, { type: 'triangle' }); },
  level: k => [783.99, 1046.5, 1318.5].forEach((f, i) => k.note(1 + i * .11, f, .1, .7)),
  page: k => k.noise(0, 900, .25, .16, 3200),
  shuffle: k => [0, .07, .14].forEach((at, i) => k.noise(at, 1200 + i * 500, .22, .09, 2600 + i * 500)),
  drop: k => { k.note(0, 330, .16, .16, { to: 880 }); k.note(.09, 494, .08, .16, { to: 1100 }); },   // Ink spent
  boss: k => { k.note(.12, 220, .13, .9, { type: 'triangle' }); k.note(.3, 261.63, .1, .9, { type: 'triangle' }); },
};

const Sound = {
  on: true, ctx: null,
  read() { try { this.on = localStorage.getItem(SOUND_KEY) !== 'off'; } catch { /* blocked: on until the page closes */ } this.label(); },
  play(name, ...more) {
    if (!this.on) return;
    try {
      this.ctx ??= new AudioContext();   // only after a click or a key, or the browser refuses it
      if (this.ctx.state !== 'running') this.ctx.resume();
      SOUNDS[name](soundKit(this.ctx, this.ctx.destination), ...more);
    } catch { /* no audio here: the game goes on */ }
  },
  toggle() {
    this.on = !this.on;
    try { localStorage.setItem(SOUND_KEY, this.on ? 'on' : 'off'); } catch { /* see read */ }
    this.label(); this.play('drop');
  },
  label() {
    const b = document.getElementById('sound');
    b.title = this.on ? 'Mute sound' : 'Unmute sound'; b.setAttribute('aria-label', b.title);
    b.querySelector('path').setAttribute('d', 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (this.on ? 'M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5'));
  },
};
document.getElementById('sound').addEventListener('click', () => Sound.toggle());
addEventListener('storage', e => { if ([SOUND_KEY, null].includes(e.key)) Sound.read(); });
Sound.read();
