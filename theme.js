// The theme (called "look" in the code), light or dark, and theater mode. Loaded in the head, so the page never flashes the wrong one.
// Light or dark follows the device until the player picks. app.js checks that a look is bought.
'use strict';

const THEME_KEY = 'spell-issue-theme';   // apart from the save, so "Start over" keeps it
const deviceDark = matchMedia('(prefers-color-scheme: dark)');
let pickedTheme = null;
const LOOK_KEY = 'spell-issue-look';
let pickedLook = 'sheet';

function readTheme() {
  try { pickedTheme = localStorage.getItem(THEME_KEY); pickedLook = localStorage.getItem(LOOK_KEY) || 'sheet'; } catch { /* blocked: the pick lasts until the page closes */ }
  document.documentElement.dataset.look = pickedLook;
  setTheme();
}
function showLook(id) { document.documentElement.dataset.look = id; setTheme(); }
function keepLook(id) { pickedLook = id; try { localStorage.setItem(LOOK_KEY, id); } catch { /* see readTheme */ } showLook(id); }

function setTheme() {
  const dark = ['light', 'dark'].includes(pickedTheme) ? pickedTheme === 'dark' : deviceDark.matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const desk = getComputedStyle(document.documentElement).getPropertyValue('--desk').trim();
  if (desk) document.querySelector('meta[name=theme-color]').content = desk;
  const b = document.getElementById('theme');
  if (!b) return;
  b.querySelector('span').textContent = b.title = dark ? 'Light mode' : 'Dark mode';
  b.querySelector('path').setAttribute('d', dark
    ? 'M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19'
    : 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z');
}

// Theater mode: only the rows and the keyboard. The class hides the rest (style.css), on the Play page only.
const THEATER_KEY = 'spell-issue-theater', page = document.documentElement;
let theater = false, playing = true, moving = null, aimed = null, pressedAt = [-99, -99, 0];   // the page always opens on Play
function readTheater() { try { theater = localStorage.getItem(THEATER_KEY) === 'on'; } catch { /* blocked: off until it is pressed */ } showTheater(playing); }
function showTheater(onPlay) {
  playing = onPlay;
  page.classList.toggle('theater', theater && playing);
  document.getElementById('theater')?.setAttribute('aria-pressed', theater);
}
function switchTheater() {
  const flip = () => { theater = !theater; try { localStorage.setItem(THEATER_KEY, theater ? 'on' : 'off'); } catch { /* see readTheater */ } showTheater(playing); scrollTo(0, 0); };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return flip();   // no fade, same result
  page.classList.add('moving');
  const tiles = [...document.querySelectorAll('#board .row div')];   // each one grows by itself, or every letter is seen twice on the way
  tiles.forEach((x, i) => { x.style.viewTransitionName = 'tile-' + i; });
  const mine = moving = document.startViewTransition(flip);
  mine.ready.catch(() => { /* a hidden tab: it changes without the fade */ });
  mine.finished.finally(() => { if (moving !== mine) return; page.classList.remove('moving'); for (const x of tiles) x.style.viewTransitionName = ''; });
}

// During the fade the browser gives a tap to the page, not to the button under the finger. So we find that button and press it.
// Only the keyboard and Theater mode itself: a bonus or a page that slides under a double tap must never be picked.
const under = (b, e) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom; };
addEventListener('pointerdown', e => {
  const lost = e.target === page && page.classList.contains('moving') && !document.querySelector('dialog[open]');
  aimed = lost ? [...document.querySelectorAll('#keys button, #theater')].find(b => under(b, e)) : null;
}, true);
addEventListener('click', e => {
  const b = aimed, real = e.target.closest?.('button'), again = e.timeStamp - pressedAt[2] < 700 && Math.hypot(e.clientX - pressedAt[0], e.clientY - pressedAt[1]) < 24; aimed = null;
  if (e.detail && (real || b)?.id === 'theater') pressedAt = [e.clientX, e.clientY, e.timeStamp];
  else if (e.detail && real && again) { e.stopPropagation(); e.preventDefault(); real.blur(); return; }   // a slow double tap: the fade is over, and another button is there now
  if (b && !real && under(b, e) && (b.id === 'theater' ? e.detail < 2 : !again)) b.click();   // the second half of a double tap on Theater mode types nothing
}, true);

readTheme();
readTheater();
deviceDark.addEventListener('change', setTheme);
addEventListener('storage', e => { if ([THEME_KEY, LOOK_KEY, null].includes(e.key)) readTheme(); if ([THEATER_KEY, null].includes(e.key)) readTheater(); });
addEventListener('DOMContentLoaded', () => {
  setTheme();
  document.getElementById('theater').addEventListener('click', e => { if (e.detail < 2) switchTheater(); });
  document.getElementById('theme').addEventListener('click', () => {
    pickedTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, pickedTheme); } catch { /* see readTheme */ }
    setTheme();
  });
});
