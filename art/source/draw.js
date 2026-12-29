// The hand-drawn versions: three sheets of stickers, 100 by 100 per sticker. Art, so not under the license of the code: CC BY-NC 4.0
const fs = require('fs');
const N = '#16203a', B = '#3D75F5', L = '#a9c3ff', W = '#ffffff', Y = '#ffc53d', G = '#2aa65a', LG = '#8fdc9f', R = '#e5484d', P = '#8b2f8f', O = '#f59042', BR = '#a8683a', GR = '#c5cfe0', K = '#f7a8b8', C = '#fff3d6';
const p = (d, f = 'none', w = 4) => `<path d="${d}" fill="${f}" stroke-width="${w}"/>`;
const c = (x, y, r, f = 'none', w = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke-width="${w}"/>`;
const e = (x, y, a, b, f, w = 4) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke-width="${w}"/>`;
const r = (x, y, w, h, f, q = 5, t = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" stroke-width="4" ${t && `transform="rotate(${t})"`}/>`;
const dot = (x, y, s = 3.2, f = N) => `<circle cx="${x}" cy="${y}" r="${s}" fill="${f}" stroke="none"/>`;
const t = (x, y, s, text, f = N) => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" stroke="none" text-anchor="middle" font-family="Poppins" font-weight="800">${text}</text>`;
const star = (x, y, s, f = Y) => p(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? s * .48 : s; return `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('') + 'z', f);
const eyes = (x, y, d = 9) => dot(x - d, y) + dot(x + d, y);
const smile = (x, y, s = 7) => p(`M${x - s} ${y}q${s} ${s * 1.1} ${s * 2} 0`, 'none', 3.4), frown = (x, y, s = 7) => p(`M${x - s} ${y + 5}q${s} ${-s * 1.1} ${s * 2} 0`, 'none', 3.4);
const angry = (x, y) => p(`M${x - 17} ${y - 10}l12 6M${x + 17} ${y - 10}l-12 6`, 'none', 4) + eyes(x, y, 10);
// The mascot: a bottle of blue ink
const bottle = (face, more = '', tilt = 0) => `<g transform="rotate(${tilt} 50 55)">` + r(38, 14, 24, 12, BR, 4) + r(42, 25, 16, 10, L, 2) + p('M34 34h32q15 3 15 18v26q0 10-10 10H29q-10 0-10-10V52q0-15 15-18z', '#dbe8ff') + p('M21 56q14-7 29 0t29 0v22q0 8-8 8H29q-8 0-8-8z', B, 0) + p('M34 34h32q15 3 15 18v26q0 10-10 10H29q-10 0-10-10V52q0-15 15-18z') + `<g stroke="${W}">${face}</g></g>` + more;
const wFace = (m) => dot(39, 66, 4, W) + dot(61, 66, 4, W) + m;

const skills = {
  ks: p('M76 12L50 50', 'none', 8) + p('M38 44l26 16-14 28q-22 0-34-14z', Y) + p('M30 76l8-14M41 82l7-15') + r(66, 64, 24, 24, L, 5) + p('M73 71l10 10M83 71L73 81', 'none', 4),
  gs: r(12, 12, 76, 76, L, 12) + star(50, 52, 31),
  ws: p('M64 64l24 24', 'none', 11) + c(43, 43, 30, '#dbe8ff', 6) + t(43, 58, 42, 'A', B),
  lp: p('M6 50q44-50 88 0q-44 50-88 0z', W) + c(50, 50, 18, B) + dot(50, 50, 9) + dot(56, 44, 4, W),
  fm: p('M22 32a34 34 0 1 1-5 26', 'none', 8) + p('M22 12v22h22', 'none', 8) + p('M40 41l20 20M60 41L40 61', 'none', 9).replace('<path', `<path stroke="${R}"`),
  to: p('M12 16h76v52H52L30 88V68H12z', Y) + p('M50 27v20', 'none', 9) + dot(50, 58, 5),
  eb: p('M22 56q0-32 30-32 28 0 28 30 0 28-30 28-28 0-28-26z', B) + p('M78 44l16 7-16 7z', O) + dot(64, 45, 4.5) + p('M30 56q14-10 26 4-10 14-26-4z', L) + p('M42 82v10M56 82v10') + p('M46 24l-4-12 12 8'),
  gt: p('M34 46l16-32q12 0 10 14l-3 14h22q9 2 7 12l-6 26q-2 8-11 8H34z', LG) + r(14, 44, 20, 44, G, 4) + p('M60 14q10-12 26-6-2 16-22 14', G),
  hs: p('M50 6q4 16 18 26 16 14 14 34-4 26-32 28-28-2-32-28 0-16 12-28 2 8 8 10 0-24 12-42z', O) + p('M50 50q18 16 14 30-4 12-14 12t-14-12q-2-14 14-30z', Y),
  sp: r(34, 24, 32, 32, B, 5) + r(40, 30, 18, 14, '#dbe8ff', 3) + r(8, 44, 58, 26, B, 5) + p('M70 34q16 20 20 42H66q8-20 4-42z', Y) + c(22, 74, 10, GR) + c(52, 74, 10, GR) + p('M62 88q8-14 18-8 14-4 14 8z', W),
  jd: p('M20 34h60l-7 56H27z', GR) + r(14, 22, 72, 12, GR, 4) + r(40, 12, 20, 10, GR, 3) + p('M38 46l3 32M50 46v32M62 46l-3 32') + c(80, 78, 15, Y) + t(80, 85, 19, '$', N).replace('$', ''),
  pu: p('M50 8l36 12v26q0 32-36 46-36-14-36-46V20z', W) + p('M50 8v84q-36-14-36-46V20z', L) + p('M32 50l13 14 24-28', 'none', 9).replace('<path', `<path stroke="${G}"`),
  lc: r(18, 8, 64, 11, BR, 4) + r(18, 81, 64, 11, BR, 4) + p('M27 19h46q0 20-17 31 17 11 17 31H27q0-20 17-31-17-11-17-31z', '#dbe8ff') + p('M36 32h28q-4 9-14 15-10-6-14-15zM32 80q4-14 18-16 14 2 18 16z', B, 0),
  dn: r(10, 32, 46, 46, W, 9, '-12 33 55') + r(48, 18, 40, 40, R, 9, '14 68 38') + dot(23, 48, 4.5) + dot(33, 55, 4.5) + dot(43, 62, 4.5) + dot(60, 31, 4, W) + dot(76, 46, 4, W),
  ink: p('M50 6q34 36 34 56 0 30-34 30T16 62Q16 42 50 6z', B) + p('M30 62q2 16 15 19', 'none', 6).replace('<path', `<path stroke="${W}"`),
  crown: p('M12 82L8 32l24 18L50 14l18 36 24-18-4 50z', Y) + c(50, 66, 7, R) + c(28, 68, 4.5, B) + c(72, 68, 4.5, B),
};
const bonuses = {
  ec: r(20, 8, 60, 82, W, 5, '5 50 50') + t(50, 56, 38, 'A+', R) + p('M34 70h32M34 79h22', 'none', 3.5),
  nh: p('M88 10q-34 10-54 46l14 12Q80 44 88 10z', B) + p('M34 56l-12 26 26-14z', Y) + p('M10 90q10-10 18 0t18 0 18 0 18-2', 'none', 5).replace('<path', `<path stroke="${B}"`),
  ss: p('M20 62l34-34 20 20-34 34z', Y) + p('M54 28l10-10q6-4 12 2l8 8q5 6 0 12L74 48z', K) + p('M20 62l-8 28 28-8z', C) + p('M12 90l3-10 7 7z', N, 2),
  ir: r(24, 44, 46, 46, B, 8) + r(34, 32, 26, 12, BR, 4) + p('M80 6q14 18 14 26a14 14 0 0 1-28 0q0-8 14-26z', B) + r(34, 58, 26, 18, W, 3) + p('M8 58v18M-0 67h16', 'none', 6),
  er: p('M12 60l34-34q5-4 10 0l28 24q5 5 0 10L58 84q-5 4-10 0z', K) + p('M34 38l36 36-12 10q-5 4-10 0L12 60z', W) + p('M8 92h34', 'none', 5),
  sd: r(10, 16, 52, 68, L, 5, '-8 36 50') + r(36, 14, 52, 70, W, 5, '6 62 49') + p('M48 34l28 3M46 48l28 3M45 62l18 2', 'none', 4),
  ea: p('M50 32Q26 18 14 44q-4 34 26 46 10-4 20 0 30-12 26-46Q74 18 50 32z', R) + p('M50 32q0-14 8-22') + p('M58 20q14-12 26-4-10 14-26 4z', G) + p('M26 46q2-8 9-9', 'none', 5).replace('<path', `<path stroke="${W}"`),
  pm: p('M30 38q-20 18-20 36 0 18 40 18t40-18q0-18-20-36z', BR) + r(26, 26, 48, 13, Y, 6) + c(43, 22, 6, Y) + c(57, 22, 6, Y) + c(50, 66, 13, B) + p('M50 57q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12z', W, 0),
  reroll: p('M14 46a36 36 0 0 1 62-20l10-8v30H56l10-11a24 24 0 0 0-40 9z', B) + p('M86 56a36 36 0 0 1-62 20l-10 8V54h30L34 65a24 24 0 0 0 40-9z', Y),
};
const art = {
  short: p('M16 34h68v36l-9 8-9-8-8 8-9-8-8 8-9-8-8 8-8-8z', W) + p('M16 34q0-14 12-14h56v14z', L) + angry(50, 50) + frown(50, 59),
  strict: e(50, 58, 32, 34, BR) + e(50, 70, 18, 20, C) + p('M22 34L20 12l18 12M78 34l2-22-18 12', BR) + c(37, 42, 13, W) + c(63, 42, 13, W) + dot(39, 43, 5) + dot(61, 43, 5) + p('M50 42h0M24 26l18 8M76 26l-18 8', 'none', 5) + p('M44 54h12l-6 10z', O) + p('M84 66L96 24', 'none', 5) + p('M38 91v5M62 91v5', 'none', 5),
  big: r(14, 14, 72, 74, B, 7) + r(24, 78, 62, 10, W, 3) + p('M26 14v64', 'none', 4) + angry(56, 42) + p('M40 58h32l-4 10H44z', W, 3.5) + p('M50 58v9M58 58v9M65 58v8', 'none', 2.5),
  closed: r(16, 14, 66, 74, R, 7) + r(24, 78, 58, 10, W, 3) + p('M27 14v64') + p('M12 46h76M50 8v84', 'none', 8).replace('<path', `<path stroke="#8d99b3"`) + p('M40 46v-8q0-11 10-11t10 11v8', 'none', 6) + r(33, 45, 34, 28, Y, 6) + dot(50, 57, 5) + p('M50 58v8', 'none', 4),
  unpaid: p('M12 32h70q6 0 6 6v42q0 8-8 8H18q-8 0-8-8V34z', BR) + p('M14 32l54-14 6 14z', C) + r(66, 52, 26, 18, Y, 6) + dot(76, 61, 3.5) + eyes(38, 56, 10) + frown(38, 66, 8) + p('M62 10q-8-8-12 0 4 6 12 0 8-8 12 0-4 6-12 0z', GR, 3),
  happy: bottle(wFace(p('M41 73q9 11 18 0z', W, 3)), p('M18 60L4 44M82 60l14-16', 'none', 6) + star(12, 18, 9) + star(90, 16, 8)),
  sad: bottle(wFace(p('M42 79q8-9 16 0', 'none', 4)), p('M58 92q20-10 36-4 6 8-8 8H60z', B), -14),
  trophy: bottle(wFace(p('M41 73q9 11 18 0z', W, 3)), p('M66 42h26q2 24-13 24T66 42zM92 46q8 0 4 9-3 4-7 4M66 46q-8 0-4 9 3 4 7 4M79 66v10M70 82h18v-6H70z', Y, 3.5)),
  sleep: bottle(`<path d="M33 66q6 5 12 0M55 66q6 5 12 0" fill="none" stroke-width="4"/>` + p('M46 77q4 3 8 0', 'none', 3.5), t(84, 30, 24, 'z', B) + t(94, 14, 16, 'z', B)),
};
const cell = 512;
function sheet(name, list, cols, rows) {
  const one = Object.values(list).map((d, i) => `<g transform="translate(${(i % cols) * cell + 86} ${Math.floor(i / cols) * cell + 86}) scale(3.4)" filter="url(#s)">${d}</g>`).join('');
  fs.writeFileSync(`${name}.html`, `<style>@font-face{font-family:Poppins;font-weight:800;src:url(../../fonts/poppins-800-latin.woff2)}body{margin:0}</style><svg xmlns="http://www.w3.org/2000/svg" width="${cols * cell}" height="${rows * cell}" stroke="${N}" stroke-linecap="round" stroke-linejoin="round"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="4.5" result="d"/><feGaussianBlur in="d" stdDeviation="1.2"/><feComponentTransfer result="m"><feFuncA type="linear" slope="6" intercept="-2.5"/></feComponentTransfer><feFlood flood-color="#fff"/><feComposite in2="m" operator="in" result="w"/><feMerge><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="100%" height="100%" fill="#ff2fd0" stroke="none"/>${one}</svg>`);
}
sheet('skills', skills, 4, 4); sheet('bonuses', bonuses, 3, 3); sheet('bosses', art, 3, 3);
