// Confetti for beating a boss word. "Press" in the comments below is a call to Confetti.fire().
'use strict';

const Confetti = (() => {
// Kept low for small screens and phones. Twice as many looks good on a big one.
const PIECES_PER_PRESS = 125;    // drop at once
const POUR_PER_SECOND = 37.5;    // then keep arriving each second
const MAX_PIECES = 400;          // most at once. Keep it above one burst's peak (about 280), or pieces vanish in mid-air
const PIECES_PER_POP = 15;       // in each party popper
const PARTY_SECONDS = 5;         // keeps falling at least this long, then thins out
const FALL_SECONDS = 5;          // about how long a piece takes to fall
const POPS_PER_SIDE = 2;         // party poppers from each bottom corner
const POP_GAP_SECONDS = 1.6;
const PIECE_SIZE = 1;
const COLOURS = ["#ff3b5c", "#ff9f1c", "#ffe135", "#2ee66b", "#1ec8ff", "#4d6bff", "#b44dff", "#ff5fd2", "#ffffff"];   // white stays last: light mode leaves it out

const STALE_MS = 2000;           // confetti left waiting longer than this for a frame is thrown away
const POUR_CATCH_UP_MS = 200;    // a late frame adds at most this much of the pour, so no clumps
const FIRST_POP_MS = 300;        // the first popper goes off this long after the start
const WARM_PIECES = 120;         // the invisible warm-up: this many pieces, added over WARM_SPAWNS frames
const WARM_SPAWNS = 4;
const WARM_FRAMES = 30;

const calm = matchMedia('(prefers-reduced-motion: reduce)');   // the player asked for less movement: no confetti
const canvas = document.createElement('canvas');
canvas.id = 'confetti';          // style.css lets clicks through it
canvas.setAttribute('aria-hidden', 'true');
document.body.append(canvas);
const paint = canvas.getContext('2d');
const BACK_COLOURS = COLOURS.map(function (colour) {   // darker reverse side, seen while tumbling
  const hex = /^#([0-9a-f]{6})$/i.exec(colour);
  if (!hex) return colour;
  const n = parseInt(hex[1], 16);
  return "rgb(" + [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.round(v * 0.7); }).join(",") + ")";
});

// Pieces 0 to liveCount-1 are falling, oldest first; the rest are spares. Positions
// are fractions of the screen, so a resize or rotation keeps them in place.
const pieces = Array.from({ length: MAX_PIECES }, function () { return {}; });
let liveCount = 0;
let frameId = null;       // null while the animation loop is stopped
let lastTime = null;      // last frame, or when the loop was started
let pressTime = 0;        // last burst
let pourTime = 0;         // the pour has been added up to this time; it is running while less than pourEnd
let pourEnd = 0;
let pourOwed = 0;         // part of a piece not yet added
let pourSerial = 0;
let popsLeft = 0;         // pops still waiting from the last press
let popTime = 0;          // when the next one is due
let warmId = null;        // null unless the warm-up is running
let warmFrames = 0;

function fitCanvas() {
  // One canvas pixel per page pixel, whatever the device pixel ratio.
  if (canvas.width !== innerWidth) canvas.width = innerWidth;
  if (canvas.height !== innerHeight) canvas.height = innerHeight;
}

function between(low, high) {
  return low + Math.random() * (high - low);
}

// Makes the next spare piece into a new one. At the cap the oldest piece is reused.
function addPiece(x, y, boost) {
  if (liveCount === MAX_PIECES) {
    pieces.push(pieces.shift());
    liveCount--;
  }
  const p = pieces[liveCount++];
  const kind = Math.random();
  p.shape = kind < 0.64 ? 0 : kind < 0.82 ? 1 : 2;    // rectangle, circle, ribbon
  p.colour = Math.floor(Math.random() * (COLOURS.length - (document.documentElement.dataset.theme === 'dark' ? 0 : 1)));   // no white in light mode
  p.size = p.shape === 0 ? between(24, 40) : p.shape === 1 ? between(10, 16) : between(65, 115);
  p.thick = p.shape === 0 ? p.size * between(0.5, 0.75) : between(10, 14);
  p.x = x;
  p.y = y;
  p.speed = between(1.0, 1.5) / FALL_SECONDS;         // screen heights per second
  p.boost = boost;                                    // extra speed that soon dies away
  p.push = 0;                                         // sideways speed that dies away the same way
  p.drift = between(-0.025, 0.025);
  p.sway = between(10, 45);
  p.phase = between(0, 6.283);
  p.swayRate = between(1.5, 3.5);
  p.angle = p.shape === 2 ? between(1.1, 2.0) : between(0, 6.283);
  p.spin = p.shape === 2 ? between(-0.6, 0.6) : between(-4, 4);
  p.flip = between(0, 6.283);
  p.flipRate = between(3, 10);
  return p;
}

function burstBoost() {
  return between(1.8, 3.0) / FALL_SECONDS;
}

function burst() {
  if (warmId !== null) clearConfetti();   // a real burst takes over from the warm-up
  pressTime = performance.now();
  // Frames can pause without a visibilitychange event. Don't let presses pile up until they resume.
  if (frameId !== null && pressTime - lastTime > STALE_MS) liveCount = 0;
  const added = Math.min(PIECES_PER_PRESS, MAX_PIECES);
  for (let i = 0; i < added; i++) {
    // One per slice across, so no bare patches. Above the top edge at uneven heights, so it arrives as a shower.
    addPiece((i + Math.random()) / added, -0.06 - 0.5 * Math.pow((i * 0.618034 + Math.random() * 0.1) % 1, 1.4), burstBoost());
  }
  // The pour restarts from this press. There is only ever one, so rates never stack. It stops
  // half a fall before the party ends: what is in the air then is still falling as it finishes.
  const pourSeconds = POUR_PER_SECOND > 0 && MAX_PIECES > 0 ? Math.max(0, PARTY_SECONDS - FALL_SECONDS / 2) : 0;
  pourTime = pressTime;
  pourEnd = pressTime + pourSeconds * 1000;
  pourOwed = 0;
  // The poppers restart from this press too, so schedules never stack.
  popsLeft = PIECES_PER_POP > 0 && MAX_PIECES > 0 ? POPS_PER_SIDE : 0;
  popTime = pressTime + FIRST_POP_MS;
  fitCanvas();
  if (frameId === null) {
    lastTime = pressTime;
    frameId = requestAnimationFrame(frame);
  }
}

// Adds the pieces that have come due, going by real time since the press.
function pour(time) {
  const upTo = Math.min(time, pourEnd);
  if (upTo <= pourTime) return;
  pourOwed += Math.min(upTo - pourTime, POUR_CATCH_UP_MS) / 1000 * POUR_PER_SECOND;
  pourTime = upTo;
  for (; pourOwed >= 1; pourOwed--) {
    // Golden-ratio steps cover the width evenly; random heights prevent rows.
    addPiece((pourSerial++ * 0.618034 + between(0, 0.05)) % 1, -0.06 - between(0, 0.12), 0);
  }
}

// One party popper in each bottom corner, both at once, throwing up and inward. The throw dies
// away like a burst's boost, leaving the piece to flutter down at its normal speed.
function popCorners() {
  const fade = FALL_SECONDS * 0.12;   // the same fade as the boost in drawFrame
  for (let i = 0; i < PIECES_PER_POP; i++) {
    for (let side = 0; side < 2; side++) {   // taking turns, so the cap never favours a side
      const p = addPiece(side, 1 + between(0, 0.02), -between(7.7, 9.4) / FALL_SECONDS);
      p.push = (side ? -1 : 1) * between(0.02, 0.45) / fade;   // ends up this share of the width inward
    }
  }
}

// Fires a pop that has come due, going by real time since the press. One that is already late,
// after a stall, is skipped. The late limit is no more than the smallest gap, so never two at once.
function pop(time) {
  while (popsLeft > 0 && time >= popTime) {
    if (time - popTime < POUR_CATCH_UP_MS) popCorners();
    popTime += POP_GAP_SECONDS * 1000;
    popsLeft--;
  }
}

// The first confetti on a freshly loaded page can stutter while the browser gets its graphics
// ready. So draw some in advance with the canvas fully transparent: nothing shows on the page.
function warmUp() {
  if (document.hidden || calm.matches || frameId !== null || warmId !== null) return;
  canvas.style.opacity = "0";
  warmFrames = 0;
  warmId = requestAnimationFrame(warmFrame);
}

function warmFrame() {
  try {
    if (warmFrames < WARM_SPAWNS) {
      for (let i = 0; i < WARM_PIECES / WARM_SPAWNS && liveCount < MAX_PIECES; i++) {
        const p = addPiece(Math.random(), between(0.05, 0.9), burstBoost());
        p.shape = i % 3;                                  // every shape in every colour
        p.colour = Math.floor(i / 3) % COLOURS.length;
        p.size = p.shape === 0 ? 32 : p.shape === 1 ? 13 : 90;
        p.thick = p.shape === 0 ? 20 : 12;
      }
    }
    drawFrame(1 / 60);
    if (++warmFrames < WARM_FRAMES) {
      warmId = requestAnimationFrame(warmFrame);
      return;
    }
  } catch (error) {
    sheet = null;           // draw directly from now on, so the first real press is not lost
    console.warn("Confetti warm-up: " + error.message);
  }
  clearConfetti();
}

// ---- Sprite sheet ----

// Each shape is drawn once into a hidden canvas and then stamped with drawImage, which should cost
// less than filling and stroking every piece every frame. One row per colour (fronts, then backs):
// the ribbon at RIBBON_WAVES strengths of wave, a rectangle and a circle. Sizes are confetti units.
const RIBBON_SIZE = 115, RIBBON_THICK = 14, RIBBON_WAVES = 13;
const RECT_W = 40, RECT_H = 30, CIRCLE_R = 16;
const PAD = 2;            // empty pixels round each sprite
let sheet = null;         // null: each shape is drawn directly instead
let sheetScale = 0;       // sheet pixels per confetti unit

function unitSize() {
  return Math.min(canvas.width, canvas.height) / 1080 * PIECE_SIZE;
}

// Called on load and on resize, never by a press. Does nothing unless the size has changed.
function buildSheet() {
  const unit = unitSize();
  if (!(unit > 0)) return;
  const scale = Math.min(Math.max(unit, 0.25), 2);
  if (scale === sheetScale) return;
  sheetScale = scale;
  sheet = null;
  try {
    const colours = COLOURS.concat(BACK_COLOURS);
    const ribbonW = Math.ceil((RIBBON_SIZE + RIBBON_THICK) * scale) + 2 * PAD;
    const rowH = Math.ceil(Math.max(RIBBON_SIZE * 0.35 * 0.6 + RIBBON_THICK, 2 * CIRCLE_R, RECT_H) * scale) + 2 * PAD;
    const rectW = Math.round(RECT_W * scale), rectH = Math.round(RECT_H * scale), radius = Math.round(CIRCLE_R * scale);
    const rectX = RIBBON_WAVES * ribbonW, circleX = rectX + rectW + 2 * PAD;
    const image = document.createElement("canvas");
    image.width = circleX + 2 * radius + 2 * PAD;
    image.height = rowH * colours.length;
    // Kept in ordinary memory, so a graphics reset cannot blank it. It is never read back.
    const pen = image.getContext("2d", { willReadFrequently: true });
    pen.lineCap = "round";
    pen.lineWidth = RIBBON_THICK;
    colours.forEach(function (colour, row) {
      const top = row * rowH, half = RIBBON_SIZE / 2;
      pen.fillStyle = pen.strokeStyle = colour;
      for (let i = 0; i < RIBBON_WAVES; i++) {
        const wave = i / (RIBBON_WAVES - 1) * RIBBON_SIZE * 0.35;
        pen.setTransform(scale, 0, 0, scale, (i + 0.5) * ribbonW, top + rowH / 2);
        pen.beginPath();
        pen.moveTo(-half, 0);
        pen.bezierCurveTo(-half / 2, wave, half / 2, -wave, half, 0);
        pen.stroke();
      }
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.fillRect(rectX + PAD, top + PAD, rectW, rectH);
      pen.beginPath();
      pen.arc(circleX + PAD + radius, top + PAD + radius, radius, 0, 6.283);
      pen.fill();
    });
    sheet = { image: image, ribbonW: ribbonW, rowH: rowH, rectX: rectX, rectW: rectW, rectH: rectH,
              circleX: circleX, circleD: 2 * radius };
  } catch (error) {
    console.warn("Confetti sheet, drawing directly: " + error.message);
  }
}

// Draws piece p from the sheet, centred on the current transform. One pixel of the empty
// border is taken with rectangles and circles, which keeps their edges smooth.
function stamp(p, back) {
  const top = (p.colour + (back ? COLOURS.length : 0)) * sheet.rowH;
  let x, y = top + PAD - 1, w, h, width, height;
  if (p.shape === 0) {
    x = sheet.rectX + PAD - 1;
    w = sheet.rectW + 2;
    h = sheet.rectH + 2;
    width = p.size * w / sheet.rectW;
    height = p.thick * h / sheet.rectH;
  } else if (p.shape === 1) {
    x = sheet.circleX + PAD - 1;
    w = h = sheet.circleD + 2;
    width = height = 2 * p.size * w / sheet.circleD;
  } else {
    x = Math.round(Math.abs(Math.sin(p.flip)) * (RIBBON_WAVES - 1)) * sheet.ribbonW;
    y = top;
    w = sheet.ribbonW;
    h = sheet.rowH;
    width = w * p.size / RIBBON_SIZE / sheetScale;
    height = h * p.size / RIBBON_SIZE / sheetScale;
  }
  paint.drawImage(sheet.image, x, y, w, h, -width / 2, -height / 2, width, height);
}

function drawFrame(seconds) {
  const width = canvas.width, height = canvas.height;
  const unit = unitSize();
  const boostKept = Math.exp(-seconds / (FALL_SECONDS * 0.12));
  paint.setTransform(1, 0, 0, 1, 0, 0);
  paint.clearRect(0, 0, width, height);
  paint.lineCap = "round";
  let kept = 0;
  for (let i = 0; i < liveCount; i++) {
    const p = pieces[i];
    p.phase += p.swayRate * seconds;
    p.flip += p.flipRate * seconds;
    p.angle += p.spin * seconds;
    p.boost *= boostKept;
    p.push *= boostKept;
    const falling = p.speed * (1 + 0.25 * Math.sin(2 * p.phase)) + p.boost;   // below 0 while still rising
    p.y += falling * seconds;
    p.x += (p.drift + p.push) * seconds;
    if (falling >= 0 && p.y * height >= height + 60 * unit) continue;    // gone off the bottom
    pieces[i] = pieces[kept];                           // keep, preserving age order
    pieces[kept++] = p;
    if (p.y * height < -60 * unit) continue;            // not arrived yet
    let turn = Math.cos(p.flip);
    const back = turn < 0;
    if (Math.abs(turn) < 0.35) turn = 0.35;
    if (p.shape === 2) turn = sheet && Math.sin(p.flip) < 0 ? -1 : 1;   // ribbons wave; the sheet's are mirrored for half of it
    const cos = Math.cos(p.angle) * unit, sin = Math.sin(p.angle) * unit;
    paint.setTransform(cos, sin, -sin * turn, cos * turn,
                       p.x * width + Math.sin(p.phase) * p.sway * unit, p.y * height);
    if (sheet) {
      stamp(p, back);
      continue;
    }
    const colour = (back ? BACK_COLOURS : COLOURS)[p.colour];
    if (p.shape === 0) {
      paint.fillStyle = colour;
      paint.fillRect(-p.size / 2, -p.thick / 2, p.size, p.thick);
    } else if (p.shape === 1) {
      paint.fillStyle = colour;
      paint.beginPath();
      paint.arc(0, 0, p.size, 0, 6.283);
      paint.fill();
    } else {
      const half = p.size / 2, wave = Math.sin(p.flip) * p.size * 0.35;
      paint.strokeStyle = colour;
      paint.lineWidth = p.thick;
      paint.beginPath();
      paint.moveTo(-half, 0);
      paint.bezierCurveTo(-half / 2, wave, half / 2, -wave, half, 0);
      paint.stroke();
    }
  }
  liveCount = kept;
}

function frame(time) {
  // Resumed after a long pause: nothing old replays. A burst from just before the resume is kept.
  if (lastTime !== null && time - Math.max(lastTime, pressTime) > STALE_MS) {
    clearConfetti();
    return;
  }
  // The step is clamped so that a stall causes no jump.
  const seconds = lastTime === null ? 0 : Math.min(Math.max(time - lastTime, 0) / 1000, 0.05);
  lastTime = time;
  frameId = null;
  try {
    pour(time);
    pop(time);
    drawFrame(seconds);   // clears the canvas even when nothing is left
  } catch (error) {
    console.warn("Confetti drawing: " + error.message);
    sheet = null;                        // later presses draw directly, in case the sheet was at fault
    clearConfetti();
    return;
  }
  if (liveCount > 0 || pourTime < pourEnd || popsLeft > 0) frameId = requestAnimationFrame(frame);
  else lastTime = null;
}

function clearConfetti() {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = lastTime = null;
  liveCount = 0;
  pourTime = pourEnd = pourOwed = 0;
  popsLeft = 0;
  paint.setTransform(1, 0, 0, 1, 0, 0);
  paint.clearRect(0, 0, canvas.width, canvas.height);
  if (warmId !== null) cancelAnimationFrame(warmId);
  warmId = null;
  canvas.style.opacity = "";   // only after the warm-up drawing has been wiped
}

// ---- For the game ----

document.addEventListener('visibilitychange', () => { if (document.hidden) clearConfetti(); else warmUp(); });
calm.addEventListener('change', () => { if (calm.matches) clearConfetti(); });
addEventListener('resize', () => { fitCanvas(); buildSheet(); });
fitCanvas();
buildSheet();
warmUp();

return {
  fire() { if (!document.hidden && !calm.matches) burst(); },
  clear: clearConfetti,
  get falling() { return warmId === null ? liveCount : 0; },   // for the page test
};
})();
