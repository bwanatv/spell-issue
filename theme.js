// The theme (called "look" in the code) and light or dark. Loaded in the head, so the page never flashes the wrong one.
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

readTheme();
deviceDark.addEventListener('change', setTheme);
addEventListener('storage', e => { if ([THEME_KEY, LOOK_KEY, null].includes(e.key)) readTheme(); });
addEventListener('DOMContentLoaded', () => {
  setTheme();
  document.getElementById('theme').addEventListener('click', () => {
    pickedTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, pickedTheme); } catch { /* see readTheme */ }
    setTheme();
  });
});
