// Vale of Banners art kit: mouse cursors. One forged family: faceted steel, gold fittings and a gem whose colour tells the action.
// Drawn on a 32-unit grid; saved at 32 px and 64 px (for sharp screens). Our own designs.
(function (root) {
'use strict';
const A = root.ValeArt;
const STEEL = ['#f4f7fb', '#b3becb', '#7d8a9b', '#465061'], GOLD = ['#fff0b8', '#e9b94c', '#b07a22', '#6a4210'], DULL = ['#b9b4ac', '#8d8880', '#66625c', '#3d3a36'];
const RED = ['#ffd0c0', '#f0452e', '#8c1410'], BLUE = ['#dff2ff', '#3f9bf0', '#123f86'], GREEN = ['#e6ffd0', '#5fd23c', '#1c6a18'], AMBER = ['#fff6d0', '#ffb02e', '#8a4a08'], GREY = ['#d0d0d0', '#808080', '#3a3a3a'];
let INK = '#140d08';
function poly(g, p, fill) { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } }
function edge(g, p, w) { poly(g, p); g.lineJoin = 'round'; g.lineWidth = w || 2.6; g.strokeStyle = INK; g.stroke(); }
function line(g, a, b, c, w) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
function gem(g, x, y, r, c) {
  g.beginPath(); g.arc(x, y, r + 1.5, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x, y, r + 0.8, 0, 7); g.fillStyle = GOLD[1]; g.fill();
  const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 0.1, x, y, r); q.addColorStop(0, c[0]); q.addColorStop(0.45, c[1]); q.addColorStop(1, c[2]);
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = q; g.fill();
}
// a spearhead lying along +y with its tip at 0,0, set at the slant of an ordinary pointer
function spear(g, m, c, o) {
  g.save(); g.translate(2, 1.8); g.rotate(-0.64); const s = (o && o.s) || 1; g.scale(s, s);
  const L = [[0, 0], [-7.6, 20.5], [0, 16.6]], R = [[0, 0], [7.6, 20.5], [0, 16.6]], all = [[0, 0], [7.6, 20.5], [0, 16.6], [-7.6, 20.5]], sh = [[-1.9, 17], [1.9, 17], [1.5, 28], [-1.5, 28]];
  edge(g, sh); edge(g, all);
  poly(g, sh, GOLD[2]); poly(g, [[-1.9, 17], [-0.3, 17], [-0.3, 28], [-1.5, 28]], GOLD[1]);
  poly(g, L, m[1]); poly(g, R, m[2]);
  poly(g, [[0, 0], [-7.6, 20.5], [-5.2, 18.2], [-0.6, 4.5]], m[0]); poly(g, [[0, 0], [7.6, 20.5], [5.2, 18.2], [0.6, 4.5]], m[3]);
  line(g, [0, 3], [0, 14], m[0], 0.7); gem(g, 0, 16.6, 2.7, c); g.restore();
}
function sword(g) {
  g.save(); g.translate(1.8, 1.8); g.rotate(-Math.PI / 4); g.scale(1.14, 1.14);
  const b = [[0, 0], [3.5, 5], [3.1, 21], [-3.1, 21], [-3.5, 5]], q = [[-8, 19.6], [-6.4, 22.4], [6.4, 22.4], [8, 19.6], [6, 24.4], [-6, 24.4]], h = [[-1.5, 24], [1.5, 24], [1.5, 30], [-1.5, 30]];
  edge(g, b); edge(g, q); edge(g, h);
  poly(g, [[0, 0], [0, 21], [-3.1, 21], [-3.5, 5]], STEEL[0]); poly(g, [[0, 0], [3.5, 5], [3.1, 21], [0, 21]], STEEL[2]); line(g, [0, 6], [0, 19], STEEL[3], 0.8);
  poly(g, h, '#7a2a1c'); for (const y of [25.6, 27.4, 29.2]) line(g, [-1.4, y], [1.4, y - 0.7], '#c0604a', 0.6);
  poly(g, q, GOLD[1]); poly(g, [[-6, 24.4], [6, 24.4], [6.6, 23], [-6.6, 23]], GOLD[2]); gem(g, 0, 22.2, 2.3, RED); gem(g, 0, 31, 1.4, RED); g.restore();
}
// four blades pointing in at the spot you are about to choose
function aim(g, c) {
  g.save(); g.translate(16, 16);
  for (const [w, col] of [[4.2, INK], [2, GOLD[1]]]) { g.beginPath(); g.arc(0, 0, 9, 0, 7); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
  g.beginPath(); g.arc(0, 0, 9, 2.6, 5.2); g.lineWidth = 0.9; g.strokeStyle = GOLD[0]; g.stroke();
  for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); edge(g, [[0, 3.6], [3.7, 14.4], [0, 12.4], [-3.7, 14.4]], 2.2);
    poly(g, [[0, 3.6], [0, 12.4], [-3.7, 14.4]], c[0]); poly(g, [[0, 3.6], [3.7, 14.4], [0, 12.4]], c[1]); g.restore(); }
  g.beginPath(); g.arc(0, 0, 1.5, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(0, 0, 0.9, 0, 7); g.fillStyle = c[0]; g.fill(); g.restore();
}
// the same sign glowing (the pulsing light under it is #aimGlow in index.html): red over an enemy, green over a friend, yellow over a neutral
const LIT = {
  foe: ['255,45,15', ['#ffe0c0', '#ff3a1c', '#d01808', '#700'], ['#fff0dc', '#ff2a10', '#c01000']],
  pal: ['60,235,50', ['#efffd8', '#4fe03a', '#1c9a18', '#0a4a08'], ['#f4ffe4', '#3fd62c', '#148a10']],
  neu: ['255,205,30', ['#fffbd8', '#ffd226', '#c98f08', '#5a3c00'], ['#fffce6', '#ffc814', '#b87e00']],
};
const PLAIN = [['#e2e2e2', '#cfcfcf', '#bdbdbd', '#a8a8a8'], ['#e4e4e4', '#c6c6c6', '#b4b4b4']];   // pale and flat, as if switched off
function aimIn(g, ring, blades) { const keep = GOLD.slice(); GOLD.splice(0, 4, ...ring); aim(g, blades); GOLD.splice(0, 4, ...keep); }
function aimLit(g, [glow, ring, blades]) {
  for (const [r, a] of [[15.5, 0.16], [11, 0.12]]) { const q = g.createRadialGradient(16, 16, 1, 16, 16, r); q.addColorStop(0, `rgba(${glow},${a})`); q.addColorStop(0.7, `rgba(${glow},${a * 0.8})`); q.addColorStop(1, `rgba(${glow},0)`); g.fillStyle = q; g.fillRect(0, 0, 32, 32); }
  aimIn(g, ring, blades);
}
function coin(g) {
  for (const [x, y] of [[25.4, 25.8], [22.6, 22.8]]) { g.beginPath(); g.arc(x, y, 5.6, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x, y, 4.7, 0, 7); g.fillStyle = GOLD[2]; g.fill();
    g.beginPath(); g.arc(x - 0.4, y - 0.4, 3.9, 0, 7); g.fillStyle = GOLD[1]; g.fill(); g.beginPath(); g.arc(x - 0.4, y - 0.4, 3.2, 2.8, 5); g.lineWidth = 0.9; g.strokeStyle = GOLD[0]; g.stroke(); }
  poly(g, [[22.6, 20], [24.6, 22.8], [22.6, 25.6], [20.6, 22.8]], GOLD[3]);
}
function chevrons(g) { g.save(); g.translate(2, 1.8); g.rotate(-0.64); for (const y of [20.8, 25.4]) { const p = [[-5, y + 3.4], [0, y], [5, y + 3.4], [5, y + 6], [0, y + 2.6], [-5, y + 6]]; edge(g, p, 2); poly(g, p, GREEN[1]); line(g, [-4.4, y + 3.5], [0, y + 0.5], GREEN[0], 0.7); } g.restore(); }
function bar(g) { for (const [w, c] of [[4.8, INK], [2.6, RED[1]]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(23.6, 23.6, 5.4, 0, 7); g.stroke(); line(g, [19.9, 19.9], [27.3, 27.3], c, w); } }
function quest(g) { g.beginPath(); g.arc(24, 24, 6.6, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(24, 24, 5.6, 0, 7); g.fillStyle = BLUE[2]; g.fill(); g.lineWidth = 1.1; g.strokeStyle = GOLD[1]; g.stroke();
  g.lineCap = 'round'; g.lineWidth = 1.7; g.strokeStyle = GOLD[0]; g.beginPath(); g.arc(24, 22.4, 2, 3.3, 7.4); g.quadraticCurveTo(24, 24.3, 24, 25.2); g.stroke(); g.beginPath(); g.arc(24, 27.4, 0.95, 0, 7); g.fillStyle = GOLD[0]; g.fill(); }
function beam(g) { for (const [w, c] of [[4.2, INK], [1.8, GOLD[1]]]) { line(g, [16, 6], [16, 26], c, w); for (const [y, d] of [[6, -2], [26, 2]]) { line(g, [16, y], [11.6, y + d], c, w); line(g, [16, y], [20.4, y + d], c, w); } } gem(g, 16, 16, 1.6, BLUE); }

const SET = {
  point: g => spear(g, STEEL, BLUE, {s: 1.14}), hand: g => spear(g, GOLD, AMBER, {s: 1.14}), attack: g => sword(g),
  steer: g => { chevrons(g); spear(g, STEEL, GREEN, {s: 0.86}); }, aim: g => { const k = INK; INK = '#6a6a6a'; aimIn(g, ...PLAIN); INK = k; }, aimfoe: g => aimLit(g, LIT.foe), aimpal: g => aimLit(g, LIT.pal), aimneu: g => aimLit(g, LIT.neu),
  shop: g => { spear(g, GOLD, AMBER, {s: 0.86}); coin(g); }, no: g => { spear(g, DULL, GREY, {s: 0.9}); bar(g); }, help: g => { spear(g, STEEL, BLUE, {s: 0.86}); quest(g); }, text: g => beam(g),
};
root.ValeCursors = {};
for (const [k, fn] of Object.entries(SET)) for (const px of [32, 64]) root.ValeCursors[`cur-${k}${px === 64 ? '@2x' : ''}.png`] = () => {
  const c = A.canvas(px, px), g = c.getContext('2d'); g.scale(px / 32, px / 32); fn(g); return c; };
})(window);
