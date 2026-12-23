// Vale of Banners: painted 64×64 icons for skills, commands and resources, drawn on canvas. window.ICONS.get(id) -> data URL.
(() => {
'use strict';
const S = 64, cache = {};
const P2 = Math.PI * 2;
function bg(g, c1, c2) { const gr = g.createRadialGradient(22, 18, 4, 32, 32, 48); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
function finish(g) {
  g.shadowBlur = 0;
  const v = g.createRadialGradient(32, 30, 22, 32, 32, 48); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = v; g.fillRect(0, 0, S, S);
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(1, 63); g.lineTo(1, 1); g.lineTo(63, 1); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.7)'; g.beginPath(); g.moveTo(63, 1); g.lineTo(63, 63); g.lineTo(1, 63); g.stroke();
}
const glow = (g, c, b) => { g.shadowColor = c; g.shadowBlur = b || 10; };
const noGlow = g => { g.shadowBlur = 0; };
function poly(g, pts, fill, stroke, w) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w || 2; g.stroke(); } }
function line(g, pts, col, w) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
function circ(g, x, y, r, fill, stroke, w) { g.beginPath(); g.arc(x, y, r, 0, P2); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w || 2; g.stroke(); } }
function grad(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); return gr; }
function star(g, x, y, r, n, col) { const pts = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * P2 - Math.PI / 2, rr = i % 2 ? r * 0.42 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); } poly(g, pts, col); }
function sword(g, x0, y0, x1, y1, w) {
  const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
  poly(g, [[x0 + nx * w, y0 + ny * w], [x1, y1], [x0 - nx * w, y0 - ny * w]], grad(g, x0 + nx * w, y0 + ny * w, x0 - nx * w, y0 - ny * w, ['#ffffff', '#c9d0d8', '#7d858f']));
  line(g, [[x0 + nx * w * 2.4, y0 + ny * w * 2.4], [x0 - nx * w * 2.4, y0 - ny * w * 2.4]], '#e9c46a', 4);
  line(g, [[x0, y0], [x0 - Math.cos(a) * 10, y0 - Math.sin(a) * 10]], '#6b4a2b', 4);
  circ(g, x0 - Math.cos(a) * 12, y0 - Math.sin(a) * 12, 3, '#e9c46a');
}
function arrow(g, x0, y0, x1, y1, col) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  line(g, [[x0, y0], [x1, y1]], '#d8c39a', 3);
  poly(g, [[x1 + Math.cos(a) * 7, y1 + Math.sin(a) * 7], [x1 + Math.cos(a + 2.5) * 6, y1 + Math.sin(a + 2.5) * 6], [x1 + Math.cos(a - 2.5) * 6, y1 + Math.sin(a - 2.5) * 6]], col || '#e8ecf0');
  line(g, [[x0, y0], [x0 + Math.cos(a + 2.6) * 6, y0 + Math.sin(a + 2.6) * 6]], '#f1e4c6', 2);
  line(g, [[x0, y0], [x0 + Math.cos(a - 2.6) * 6, y0 + Math.sin(a - 2.6) * 6]], '#f1e4c6', 2);
}
function coin(g, x, y, r) { circ(g, x, y, r, grad(g, x - r, y - r, x + r, y + r, ['#fff3b0', '#f2c14e', '#a3741f'])); circ(g, x, y, r * 0.7, null, 'rgba(120,80,10,.7)', 1.5); g.fillStyle = '#a3741f'; g.font = `700 ${r}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('V', x, y + 1); }

const D = {
  ember(g) { bg(g, '#8a3410', '#1e0804'); glow(g, '#ff8a2a', 14);
    [[14, 50, 11, '#a82410'], [20, 44, 10, '#e2441c'], [27, 37, 9, '#ff7a2a'], [34, 30, 8, '#ffb347'], [40, 24, 6, '#ffdf6b']].forEach(([x, y, r, c]) => circ(g, x, y, r, c));
    line(g, [[22, 42], [54, 10]], '#fff3c0', 4); poly(g, [[58, 6], [49, 11], [53, 15]], '#ffffff'); },
  shatter(g) { bg(g, '#56616c', '#121820');
    line(g, [[14, 4], [20, 22]], 'rgba(255,255,255,.25)', 3); line(g, [[36, 2], [40, 18]], 'rgba(255,255,255,.25)', 3); line(g, [[50, 8], [52, 24]], 'rgba(255,255,255,.25)', 3);
    poly(g, [[16, 20], [28, 16], [32, 28], [22, 34], [12, 28]], '#8f877a', '#3b3632'); poly(g, [[36, 14], [48, 16], [46, 28], [36, 26]], '#a89d88', '#3b3632'); poly(g, [[44, 30], [54, 32], [52, 42], [42, 40]], '#7d766a', '#3b3632');
    glow(g, '#ffd36b', 12); star(g, 30, 50, 12, 8, '#ffd36b'); star(g, 30, 50, 6, 8, '#ffffff'); },
  mend(g) { bg(g, '#3a8a46', '#0b2410'); glow(g, '#c8ffb0', 14);
    poly(g, [[26, 12], [38, 12], [38, 26], [52, 26], [52, 38], [38, 38], [38, 52], [26, 52], [26, 38], [12, 38], [12, 26], [26, 26]], '#efffe6');
    noGlow(g); circ(g, 32, 32, 26, null, 'rgba(220,255,200,.5)', 2); star(g, 50, 12, 5, 4, '#ffffff'); star(g, 12, 50, 4, 4, '#ffffff'); },
  lunge(g) { bg(g, '#30599a', '#0a1428');
    for (let i = 0; i < 4; i++) line(g, [[6, 28 + i * 7], [22 - i * 2, 28 + i * 7]], 'rgba(200,230,255,.55)', 2);
    glow(g, '#9fd8ff', 10); poly(g, [[16, 42], [38, 24], [34, 18], [56, 12], [50, 34], [44, 30], [22, 48]], grad(g, 16, 48, 56, 12, ['#5a8fd8', '#dff2ff'])); },
  whirl(g) { bg(g, '#8a2430', '#1a0508'); glow(g, '#ffb3b3', 8);
    for (let i = 0; i < 3; i++) { const a = i / 3 * P2; g.save(); g.translate(32, 32); g.rotate(a); g.beginPath(); g.arc(0, 0, 22, -0.2, 1.5); g.arc(0, 0, 12, 1.5, -0.2, true); g.closePath(); g.fillStyle = grad(g, 0, -22, 0, 22, ['#ffffff', '#b9c1ca']); g.fill(); g.restore(); }
    noGlow(g); circ(g, 32, 32, 6, '#e9c46a', '#5a3d24', 2); },
  rime(g) { bg(g, '#5f9fcc', '#0e2236'); glow(g, '#e6f6ff', 12);
    for (let i = 0; i < 6; i++) { const a = i / 6 * P2, c = Math.cos(a), s = Math.sin(a);
      line(g, [[32, 32], [32 + c * 24, 32 + s * 24]], '#ffffff', 3);
      for (const k of [12, 18]) { line(g, [[32 + c * k, 32 + s * k], [32 + c * k + Math.cos(a + 0.8) * 6, 32 + s * k + Math.sin(a + 0.8) * 6]], '#ffffff', 2); line(g, [[32 + c * k, 32 + s * k], [32 + c * k + Math.cos(a - 0.8) * 6, 32 + s * k + Math.sin(a - 0.8) * 6]], '#ffffff', 2); } }
    circ(g, 32, 32, 5, '#dff2ff'); },
  heavy(g) { bg(g, '#7a5430', '#1a1008');
    g.save(); g.translate(30, 34); g.rotate(-0.7); g.fillStyle = '#6b4a2b'; g.fillRect(-3, -4, 6, 30); g.fillStyle = grad(g, -14, -18, 14, -4, ['#d8dde3', '#7d858f']); g.fillRect(-15, -18, 30, 14); g.fillStyle = '#e9c46a'; g.fillRect(-15, -12, 30, 3); g.restore();
    glow(g, '#ffe680', 10); star(g, 50, 14, 7, 5, '#ffe680'); star(g, 54, 30, 4, 5, '#ffe680'); },
  keen(g) { bg(g, '#646d7a', '#14181e'); sword(g, 18, 48, 54, 10, 4); glow(g, '#ffffff', 12); star(g, 44, 18, 8, 4, '#ffffff'); },
  leech(g) { bg(g, '#6a1220', '#140306'); glow(g, '#ff3a4a', 10);
    g.beginPath(); g.moveTo(32, 10); g.bezierCurveTo(46, 30, 48, 38, 46, 44); g.arc(32, 44, 14, 0, Math.PI); g.bezierCurveTo(16, 38, 18, 30, 32, 10); g.fillStyle = grad(g, 20, 20, 44, 56, ['#ff6a6a', '#b0101e', '#5a0610']); g.fill();
    noGlow(g); circ(g, 26, 42, 4, 'rgba(255,255,255,.55)'); poly(g, [[22, 6], [26, 6], [24, 16]], '#f1e4c6'); poly(g, [[38, 6], [42, 6], [40, 16]], '#f1e4c6'); },
  thorn(g) { bg(g, '#4a5a24', '#0e1406');
    circ(g, 32, 32, 16, null, '#6b4a33', 6);
    for (let i = 0; i < 10; i++) { const a = i / 10 * P2, c = Math.cos(a), s = Math.sin(a); poly(g, [[32 + c * 14 - s * 4, 32 + s * 14 + c * 4], [32 + c * 28, 32 + s * 28], [32 + c * 14 + s * 4, 32 + s * 14 - c * 4]], i % 2 ? '#c0394f' : '#8a6a45'); }
    circ(g, 32, 32, 8, '#3a2a1c'); },
  fleet(g) { bg(g, '#2c8080', '#082020');
    poly(g, [[18, 14], [30, 14], [30, 38], [46, 42], [48, 50], [16, 50]], grad(g, 16, 14, 48, 50, ['#b08a5a', '#6b4a2b']), '#3a2a1c');
    glow(g, '#ffffff', 8); for (let i = 0; i < 3; i++) poly(g, [[30, 20 + i * 6], [52 - i * 4, 10 + i * 7], [46 - i * 4, 22 + i * 6]], '#f6f8ff'); },
  split(g) { bg(g, '#3e6230', '#0c1608'); glow(g, '#e6ffd0', 6); arrow(g, 12, 52, 52, 12); arrow(g, 12, 52, 56, 34); arrow(g, 12, 52, 32, 8); },
  horn(g) { bg(g, '#8e6c1e', '#241a04');
    g.beginPath(); g.moveTo(12, 46); g.quadraticCurveTo(20, 20, 46, 16); g.lineTo(50, 26); g.quadraticCurveTo(28, 28, 20, 50); g.closePath(); g.fillStyle = grad(g, 12, 46, 50, 16, ['#f1e4c6', '#e9c46a', '#8a5a1c']); g.fill(); g.strokeStyle = '#4a3010'; g.lineWidth = 2; g.stroke();
    line(g, [[22, 40], [26, 30]], '#8a5a1c', 2); line(g, [[30, 34], [34, 25]], '#8a5a1c', 2);
    glow(g, '#fff1c9', 8); for (const r of [8, 14]) { g.beginPath(); g.arc(50, 20, r, -0.9, 0.9); g.strokeStyle = '#fff1c9'; g.lineWidth = 2.5; g.stroke(); } },
  stone(g) { bg(g, '#6e6e6a', '#1a1a18');
    poly(g, [[32, 8], [52, 16], [50, 38], [32, 56], [14, 38], [12, 16]], grad(g, 12, 8, 52, 56, ['#c8c2b6', '#8f877a', '#5a554e']), '#2b2a28', 3);
    line(g, [[30, 14], [26, 28], [34, 34], [28, 48]], '#3b3632', 2); line(g, [[40, 20], [44, 30]], '#3b3632', 2); },
  chain(g) { bg(g, '#3e2e8a', '#0a0620'); glow(g, '#a8c8ff', 14);
    line(g, [[16, 6], [36, 26], [24, 32], [46, 56]], '#ffffff', 5); line(g, [[36, 26], [52, 20]], '#cfe2ff', 3); line(g, [[24, 32], [10, 40]], '#cfe2ff', 3); },
  wardens(g) { bg(g, '#337050', '#08180f'); glow(g, '#c8ffe0', 8);
    for (const [x, s] of [[22, 1], [42, 0.85]]) { poly(g, [[x - 10 * s, 52], [x - 10 * s, 26], [x, 14], [x + 10 * s, 26], [x + 10 * s, 52]], grad(g, x - 10, 14, x + 10, 52, ['#dff7e0', '#9fc6a0', '#4c7a55']), '#1e3a28', 2); circ(g, x, 32, 3, '#e8fff0'); } },
  prospector(g) { bg(g, '#7e5c12', '#1e1404'); glow(g, '#ffe28a', 8); coin(g, 22, 44, 11); coin(g, 42, 44, 11); coin(g, 32, 28, 12); noGlow(g); star(g, 50, 14, 5, 4, '#ffffff'); },
  quarter(g) { bg(g, '#5e3e1e', '#160c04');
    line(g, [[32, 12], [32, 52]], '#e9c46a', 3); line(g, [[12, 20], [52, 20]], '#e9c46a', 3); line(g, [[22, 54], [42, 54]], '#e9c46a', 4);
    for (const x of [14, 50]) { line(g, [[x, 20], [x - 7, 36]], '#c9a66b', 1.5); line(g, [[x, 20], [x + 7, 36]], '#c9a66b', 1.5); g.beginPath(); g.arc(x, 36, 8, 0, Math.PI); g.fillStyle = '#e9c46a'; g.fill(); }
    coin(g, 14, 32, 5); },
  second(g) { bg(g, '#904010', '#200a02'); glow(g, '#ffb347', 14);
    g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(10, 44, 8, 22, 20, 8); g.bezierCurveTo(22, 24, 28, 30, 32, 34); g.bezierCurveTo(36, 30, 42, 24, 44, 8); g.bezierCurveTo(56, 22, 54, 44, 32, 56); g.fillStyle = grad(g, 32, 8, 32, 56, ['#fff3b0', '#ffb347', '#e2441c']); g.fill();
    noGlow(g); circ(g, 32, 40, 5, '#fff7d6'); },
  wisp(g) { bg(g, '#8a3a10', '#1e0a02'); glow(g, '#ffb347', 14);
    for (const [x, y, r] of [[22, 38, 9], [42, 26, 8], [36, 48, 6]]) { circ(g, x, y, r, '#ff9a3a'); circ(g, x - 1, y - 1, r * 0.5, '#fff1a0'); poly(g, [[x - r * 0.6, y + r * 0.6], [x - r * 1.6, y + r * 2], [x, y + r]], 'rgba(255,154,58,.6)'); } },
  turret(g) { bg(g, '#6a5226', '#161004');
    line(g, [[32, 34], [18, 56]], '#8a6a45', 3); line(g, [[32, 34], [46, 56]], '#8a6a45', 3); line(g, [[32, 34], [32, 56]], '#6b4a2b', 3);
    poly(g, [[14, 26], [48, 22], [50, 30], [16, 34]], grad(g, 14, 22, 50, 34, ['#b08a5a', '#6b4a2b']), '#3a2a1c');
    g.beginPath(); g.arc(46, 26, 12, -1.9, 1.9); g.strokeStyle = '#c9c2b6'; g.lineWidth = 2.5; g.stroke(); line(g, [[46, 26], [58, 24]], '#f6f8ff', 2); circ(g, 22, 29, 4, '#e9c46a'); },
  grove(g) { bg(g, '#2f5a20', '#081404'); glow(g, '#c8ff8a', 10);
    poly(g, [[20, 56], [18, 30], [24, 16], [32, 10], [40, 16], [46, 30], [44, 56]], grad(g, 18, 10, 46, 56, ['#9a7a4a', '#6b4a2b', '#3a2a18']), '#1e140a', 2);
    for (const [x, y] of [[24, 14], [40, 14], [32, 6]]) poly(g, [[x - 5, y + 4], [x, y - 8], [x + 5, y + 4]], '#5f8a3f');
    circ(g, 27, 26, 2.4, '#e8ffb0'); circ(g, 37, 26, 2.4, '#e8ffb0'); },
  barrage(g) { bg(g, '#8a2e10', '#1e0602'); glow(g, '#ffd08a', 10);
    for (const [x, y] of [[16, 14], [30, 8], [44, 16]]) { line(g, [[x, y], [x + 8, y + 24]], 'rgba(255,208,138,.7)', 3); poly(g, [[x + 6, y + 20], [x + 12, y + 30], [x + 4, y + 28]], '#e1e5ea'); }
    noGlow(g); glow(g, '#ff9a40', 16); circ(g, 34, 50, 9, '#ffb347'); circ(g, 34, 50, 4, '#fff1a0'); },
  eclipse(g) { bg(g, '#2e1040', '#06020a'); glow(g, '#e0b0ff', 18); circ(g, 32, 32, 20, '#f6e8ff'); noGlow(g); circ(g, 34, 31, 18, '#0b0410'); glow(g, '#b07ae0', 6); circ(g, 32, 32, 24, null, 'rgba(176,122,224,.6)', 2); },
  camp(g) { bg(g, '#30528a', '#0a1428');
    line(g, [[12, 54], [50, 10]], '#8a6a45', 3); line(g, [[52, 54], [14, 10]], '#8a6a45', 3);
    poly(g, [[50, 10], [56, 4], [54, 14]], '#e1e5ea'); poly(g, [[14, 10], [8, 4], [10, 14]], '#e1e5ea');
    poly(g, [[22, 18], [42, 18], [42, 40], [32, 34], [22, 40]], '#e9c46a', '#8a5a1c'); circ(g, 32, 26, 4, '#3a5f9e'); },
  hew(g) { bg(g, '#8a3a1a', '#1c0803'); glow(g, '#ffb070', 12);
    g.beginPath(); g.arc(30, 34, 24, -2.5, 0.5); g.arc(34, 38, 15, 0.4, -2.4, true); g.closePath(); g.fillStyle = grad(g, 8, 10, 54, 46, ['#fff3d0', '#ff9a4a', '#a8341a']); g.fill(); noGlow(g);
    line(g, [[20, 56], [42, 22]], '#6b4a2b', 4); poly(g, [[36, 26], [44, 8], [58, 18], [48, 30]], grad(g, 38, 8, 56, 30, ['#ffffff', '#b8c0c8', '#5a616b']), '#22262c', 1.5); },
  brand(g) { bg(g, '#7a2208', '#160402'); glow(g, '#ff7a2a', 16);
    g.beginPath(); g.moveTo(32, 58); g.bezierCurveTo(10, 50, 14, 30, 26, 22); g.bezierCurveTo(26, 30, 30, 32, 32, 32); g.bezierCurveTo(30, 20, 36, 10, 44, 6); g.bezierCurveTo(42, 20, 54, 28, 52, 42); g.bezierCurveTo(50, 52, 42, 57, 32, 58); g.fillStyle = grad(g, 32, 6, 32, 58, ['#ffdf6b', '#ff8a2a', '#b82a10']); g.fill();
    noGlow(g); sword(g, 32, 48, 32, 16, 3); },
  fury(g) { bg(g, '#8a1a1a', '#1a0303'); glow(g, '#ff5a3a', 12);
    for (const k of [-1, 0, 1]) poly(g, [[32 + k * 15 - 5, 56], [32 + k * 15 - 7, 30], [32 + k * 15, 12 + Math.abs(k) * 6], [32 + k * 15 + 7, 30], [32 + k * 15 + 5, 56]], grad(g, 0, 10, 0, 56, ['#fff0b0', '#ff7a3a', '#8a1a10']));
    noGlow(g); poly(g, [[14, 36], [50, 36], [47, 52], [32, 58], [17, 52]], '#c98d5f', '#3a1a10', 2); for (const x of [23, 32, 41]) line(g, [[x, 37], [x, 47]], '#7a4a2e', 2); },
  veil(g) { bg(g, '#4a3f7a', '#07050f'); glow(g, '#b8a8ff', 10);
    g.beginPath(); g.moveTo(32, 8); g.bezierCurveTo(50, 12, 52, 34, 56, 58); g.lineTo(8, 58); g.bezierCurveTo(12, 34, 14, 12, 32, 8); g.fillStyle = grad(g, 32, 8, 32, 58, ['#7a6ab8', '#372c60', 'rgba(20,14,40,.1)']); g.fill(); noGlow(g);
    g.beginPath(); g.ellipse(32, 28, 10, 13, 0, 0, P2); g.fillStyle = '#05030a'; g.fill(); glow(g, '#ffe9a0', 8); circ(g, 28, 27, 2, '#ffe9a0'); circ(g, 36, 27, 2, '#ffe9a0'); },
  hurl(g) { bg(g, '#6a5a44', '#14100a'); for (let i = 0; i < 4; i++) line(g, [[4 + i * 3, 58 - i * 9], [22 + i * 3, 44 - i * 8]], 'rgba(255,230,180,.45)', 3);
    poly(g, [[24, 22], [36, 10], [52, 14], [58, 30], [48, 44], [32, 44], [22, 34]], grad(g, 24, 10, 56, 44, ['#d8ccb4', '#948872', '#4a4236']), '#221c14', 2.5); line(g, [[36, 11], [38, 24], [50, 28]], '#5a5040', 2); line(g, [[38, 24], [30, 36]], '#5a5040', 2); },
  siphon(g) { bg(g, '#6a1a48', '#120210'); glow(g, '#ff7ab8', 12);
    g.beginPath(); for (let t = 0; t <= 1; t += 0.03) { const x = 10 + t * 32, y = 52 - t * 30 + Math.sin(t * 12) * 6; t ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = '#ffb0d8'; g.lineWidth = 5; g.lineCap = 'round'; g.stroke();
    circ(g, 46, 18, 11, grad(g, 36, 8, 56, 28, ['#ffffff', '#ff7ab8', '#8a1a50'])); circ(g, 12, 52, 5, '#ff5a9a'); },
  gale(g) { bg(g, '#4a8aa8', '#08202c'); glow(g, '#ffffff', 8);
    for (const [y, r, x] of [[20, 7, 42], [34, 9, 48], [48, 6, 36]]) { g.beginPath(); g.moveTo(6, y); g.lineTo(x, y); g.arc(x, y - r, r, Math.PI / 2, -Math.PI * 0.8, true); g.strokeStyle = '#eefaff'; g.lineWidth = 4; g.lineCap = 'round'; g.stroke(); } },
  roots(g) { bg(g, '#4a5a24', '#0c1004');
    for (const [x, k] of [[14, 1], [28, -1], [40, 1], [52, -1]]) { g.beginPath(); g.moveTo(x, 62); g.bezierCurveTo(x + 14 * k, 46, x - 12 * k, 32, x + 6 * k, 12); g.strokeStyle = '#2e1f14'; g.lineWidth = 8; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#8a6a45'; g.lineWidth = 4.5; g.stroke(); poly(g, [[x + 6 * k, 14], [x + 16 * k, 10], [x + 9 * k, 20]], '#8ac04a'); }
    glow(g, '#c8ff6a', 10); circ(g, 33, 44, 5, '#d8ff8a'); },
  hush(g) { bg(g, '#40387a', '#080616'); glow(g, '#c0b0ff', 12); circ(g, 32, 32, 21, null, '#d8ccff', 3); noGlow(g);
    poly(g, [[18, 32], [26, 27], [32, 29], [38, 27], [46, 32], [38, 39], [26, 39]], '#c86a7a', '#3a1420', 2); line(g, [[19, 32], [45, 32]], '#3a1420', 2); for (const x of [24, 32, 40]) line(g, [[x - 2, 27], [x + 2, 40]], '#f1e4c6', 2.5); },
  clay(g) { bg(g, '#8a5a34', '#1a0e06');
    poly(g, [[14, 58], [10, 36], [20, 24], [44, 24], [54, 36], [50, 58]], grad(g, 12, 24, 52, 58, ['#d8a06a', '#a86a3e', '#5e3820']), '#2a180c', 2); poly(g, [[22, 26], [24, 10], [40, 10], [42, 26]], grad(g, 22, 8, 42, 26, ['#e0ac78', '#a86a3e']), '#2a180c', 2);
    glow(g, '#ffe08a', 10); circ(g, 28, 18, 2.6, '#fff1a0'); circ(g, 36, 18, 2.6, '#fff1a0'); star(g, 32, 41, 7, 4, '#ffd36b'); },
  ward(g) { bg(g, '#8a6014', '#1c1202'); glow(g, '#ffd36b', 14); poly(g, [[32, 6], [54, 18], [54, 44], [32, 58], [10, 44], [10, 18]], 'rgba(255,190,70,.35)', '#ffd98a', 3); noGlow(g);
    poly(g, [[32, 6], [32, 32], [10, 18]], 'rgba(255,240,190,.35)'); poly(g, [[32, 32], [54, 44], [32, 58]], 'rgba(120,70,10,.35)'); circ(g, 32, 26, 6, '#3a2408'); poly(g, [[22, 46], [24, 34], [40, 34], [42, 46]], '#3a2408'); },
  vigor(g) { bg(g, '#7a2a1a', '#180503'); line(g, [[14, 22], [8, 8]], '#f1e4c6', 5); line(g, [[50, 22], [56, 8]], '#f1e4c6', 5);
    g.beginPath(); g.moveTo(32, 58); g.bezierCurveTo(4, 40, 8, 16, 22, 16); g.bezierCurveTo(28, 16, 32, 22, 32, 26); g.bezierCurveTo(32, 22, 36, 16, 42, 16); g.bezierCurveTo(56, 16, 60, 40, 32, 58); g.fillStyle = grad(g, 14, 14, 48, 56, ['#ff9a7a', '#c0301e', '#5a0c08']); g.fill(); g.strokeStyle = '#2a0604'; g.lineWidth = 2; g.stroke(); circ(g, 22, 27, 4, 'rgba(255,255,255,.5)'); },
  train(g) { bg(g, '#6a5a3a', '#14100a'); line(g, [[32, 60], [32, 14]], '#6b4a2b', 5); line(g, [[12, 28], [52, 28]], '#6b4a2b', 5); circ(g, 32, 14, 8, '#c9a66b', '#3a2a14', 2);
    poly(g, [[22, 24], [42, 24], [40, 48], [24, 48]], grad(g, 22, 24, 42, 48, ['#d8bd84', '#8a6a3a']), '#3a2a14', 2); circ(g, 32, 36, 8, '#f1e4c6', '#b02a2a', 2.5); circ(g, 32, 36, 2.5, '#b02a2a'); },
  glow(g) { bg(g, '#8a5a1a', '#1a0e02'); glow(g, '#ffd36b', 18); g.beginPath(); g.arc(32, 44, 17, Math.PI, 0); g.closePath(); g.fillStyle = '#ffe9a0'; g.fill(); for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) / 7 * Math.PI; line(g, [[32 + Math.cos(a) * 21, 44 + Math.sin(a) * 21], [32 + Math.cos(a) * 31, 44 + Math.sin(a) * 31]], '#ffd98a', 3.5); } noGlow(g); line(g, [[8, 46], [56, 46]], '#6b4a2b', 4); line(g, [[14, 53], [50, 53]], '#6b4a2b', 3); },
  clear(g) { bg(g, '#2a6a9a', '#051624'); glow(g, '#bfe6ff', 12); g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(42, 22, 46, 28, 44, 34); g.arc(32, 34, 12, 0, Math.PI); g.bezierCurveTo(18, 28, 22, 22, 32, 6); g.fillStyle = grad(g, 22, 8, 44, 46, ['#ffffff', '#7ac8ff', '#1a5aa0']); g.fill(); noGlow(g);
    for (const r of [12, 20]) { g.beginPath(); g.ellipse(32, 52, r * 1.25, r * 0.36, 0, 0, P2); g.strokeStyle = 'rgba(210,240,255,.8)'; g.lineWidth = 2; g.stroke(); } },
  bulw(g) { bg(g, '#3a5a4a', '#07120c'); for (const [x, y] of [[14, 20], [50, 20], [32, 12]]) { poly(g, [[x - 12, y], [x + 12, y], [x + 11, y + 22], [x, y + 36], [x - 11, y + 22]], grad(g, x - 12, y, x + 12, y + 34, ['#dfe6ea', '#8f9aa6', '#48505a']), '#1c2228', 2); circ(g, x, y + 14, 4.5, '#e9c46a', '#6b4a10', 1.5); } },
  march(g) { bg(g, '#2f7a5a', '#06180f'); poly(g, [[14, 30], [50, 30], [46, 56], [18, 56]], grad(g, 14, 30, 50, 56, ['#c0394f', '#e8dcc0', '#8f2a3c']), '#2a180c', 2); g.beginPath(); g.ellipse(32, 30, 18, 6, 0, 0, P2); g.fillStyle = '#f1e4c6'; g.fill(); g.strokeStyle = '#6b4a2b'; g.lineWidth = 2; g.stroke();
    line(g, [[14, 8], [30, 28]], '#a8814e', 4); line(g, [[50, 8], [36, 28]], '#a8814e', 4); circ(g, 31, 28, 3, '#f1e4c6'); circ(g, 35, 28, 3, '#f1e4c6'); },
  tide(g) { bg(g, '#b8842a', '#241404'); glow(g, '#fff1a0', 16); circ(g, 32, 34, 13, '#fff6d0'); for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; line(g, [[32 + Math.cos(a) * 18, 34 + Math.sin(a) * 18], [32 + Math.cos(a) * 28, 34 + Math.sin(a) * 28]], '#ffe28a', 3); } noGlow(g);
    for (const [y, c] of [[38, '#6fd0b0'], [46, '#3a9a8a'], [54, '#1e6a68']]) { g.beginPath(); g.moveTo(0, 64); g.lineTo(0, y); for (let x = 0; x <= 64; x += 16) g.quadraticCurveTo(x + 4, y - 6, x + 16, y); g.lineTo(64, 64); g.fillStyle = c; g.fill(); } },
  titan(g) { bg(g, '#9a4a1a', '#1c0803'); glow(g, '#ffb070', 14); poly(g, [[6, 60], [12, 34], [24, 26], [40, 26], [52, 34], [58, 60]], '#3a1a0c'); circ(g, 32, 18, 10, '#3a1a0c'); noGlow(g); glow(g, '#ffe08a', 8); circ(g, 28, 17, 2, '#fff1a0'); circ(g, 36, 17, 2, '#fff1a0'); noGlow(g);
    poly(g, [[0, 64], [10, 52], [20, 60], [32, 50], [44, 60], [54, 52], [64, 64]], '#6f8a4a'); for (const x of [8, 24, 40, 56]) poly(g, [[x - 4, 62], [x, 52], [x + 4, 62]], '#2f4a20'); },
  giant(g) { bg(g, '#6a1420', '#120205'); glow(g, '#ff5a6a', 12); g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(50, 26, 54, 36, 50, 44); g.arc(32, 42, 18.5, 0.1, Math.PI - 0.1); g.bezierCurveTo(10, 36, 14, 26, 32, 4); g.fillStyle = grad(g, 16, 12, 50, 60, ['#ff8a8a', '#b81626', '#480610']); g.fill(); noGlow(g); poly(g, [[32, 26], [46, 42], [38, 42], [38, 53], [26, 53], [26, 42], [18, 42]], '#ffe0c0'); },
  echo(g) { bg(g, '#2a5a8a', '#040e1c'); glow(g, '#bfe0ff', 10); for (const [r, a] of [[25, 0.35], [18, 0.6], [11, 1]]) circ(g, 32, 32, r, null, `rgba(215,238,255,${a})`, 3); circ(g, 32, 32, 4, '#ffffff'); poly(g, [[52, 20], [62, 28], [50, 34]], '#e6f4ff'); },
  wallbreak(g) { bg(g, '#6a6050', '#12100c'); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = c * 17 - (r % 2) * 8, y = 6 + r * 14; if ((r === 1 || r === 2) && (c === 1 || c === 2)) continue; g.fillStyle = r % 2 ? '#a89d88' : '#958a76'; g.fillRect(x, y, 15, 12); }
    glow(g, '#ffb347', 14); star(g, 33, 33, 17, 8, '#ff9a3a'); star(g, 33, 33, 9, 8, '#fff1c0'); },
  comet(g) { bg(g, '#3a2e8a', '#070418'); line(g, [[14, 58], [40, 24]], '#8a6a45', 5); line(g, [[14, 58], [40, 24]], '#c9a66b', 1.5); glow(g, '#a8d8ff', 16); star(g, 44, 18, 13, 5, '#e6f6ff'); line(g, [[30, 10], [12, 18]], 'rgba(170,215,255,.7)', 3); line(g, [[34, 4], [20, 6]], 'rgba(170,215,255,.6)', 2.5); },
  tideorb(g) { bg(g, '#1e6a7a', '#031418'); glow(g, '#7ae0ff', 14); circ(g, 32, 28, 19, grad(g, 16, 10, 48, 48, ['#e6ffff', '#3aa8d0', '#0a3a6a'])); noGlow(g); g.beginPath(); g.moveTo(14, 32); g.quadraticCurveTo(24, 22, 32, 32); g.quadraticCurveTo(40, 42, 50, 32); g.strokeStyle = '#e6ffff'; g.lineWidth = 3; g.stroke(); poly(g, [[18, 58], [22, 44], [42, 44], [46, 58]], '#c9a227', '#4a3408', 2); circ(g, 25, 19, 4, 'rgba(255,255,255,.7)'); },
  starcl(g) { bg(g, '#3a3a7a', '#06061a'); poly(g, [[22, 8], [42, 8], [48, 18], [56, 56], [44, 60], [32, 56], [20, 60], [8, 56], [16, 18]], grad(g, 10, 8, 54, 60, ['#5a5ac0', '#2a2a78', '#12123c']), '#d8c27a', 2); glow(g, '#ffffff', 8); for (const [x, y, r] of [[24, 28, 4], [40, 36, 5], [28, 46, 3], [44, 50, 3], [36, 20, 3]]) star(g, x, y, r, 4, '#fff6d8'); noGlow(g); circ(g, 32, 10, 4, '#e9c46a', '#5a3d10', 1.5); },
  fang(g) { bg(g, '#8a2a1a', '#180503'); glow(g, '#ffb070', 10); g.beginPath(); g.moveTo(18, 48); g.quadraticCurveTo(22, 20, 54, 6); g.quadraticCurveTo(44, 34, 28, 54); g.closePath(); g.fillStyle = grad(g, 18, 48, 54, 6, ['#b8a07a', '#fff6e0', '#ffd0a0']); g.fill(); noGlow(g); g.strokeStyle = '#4a2a14'; g.lineWidth = 1.5; g.stroke(); line(g, [[12, 42], [32, 58]], '#c9a227', 5); line(g, [[20, 52], [10, 60]], '#5a2a1a', 6); circ(g, 22, 50, 3.5, '#ff4a3a'); },
  reaver(g) { bg(g, '#5a0a18', '#0e0104'); line(g, [[18, 60], [38, 12]], '#4a2a1a', 5); glow(g, '#ff3a4a', 10); g.beginPath(); g.moveTo(32, 24); g.bezierCurveTo(44, 26, 54, 34, 56, 46); g.bezierCurveTo(60, 26, 54, 10, 38, 6); g.closePath(); g.fillStyle = grad(g, 34, 8, 58, 44, ['#ffffff', '#c0a0a8', '#7a1424']); g.fill(); noGlow(g); for (const [x, y] of [[52, 52], [46, 44], [56, 58]]) circ(g, x, y, 2.4, '#e0142a'); },
  maul(g) { bg(g, '#5a6a5a', '#0c120c'); line(g, [[14, 60], [38, 26]], '#6b4a2b', 6); g.save(); g.translate(40, 22); g.rotate(-0.62); g.fillStyle = grad(g, -20, -12, 20, 12, ['#c8c2b6', '#8f877a', '#48423a']); g.fillRect(-20, -12, 40, 24); g.strokeStyle = '#1c1a16'; g.lineWidth = 2; g.strokeRect(-20, -12, 40, 24); g.fillStyle = '#c9a227'; g.fillRect(-5, -13, 10, 26); g.restore(); poly(g, [[38, 14], [46, 18], [44, 27], [36, 24]], '#7ae0a0', '#1a4a2a', 1); },
  bplate(g) { bg(g, '#7a6a2a', '#161204'); poly(g, [[14, 10], [26, 16], [38, 16], [50, 10], [56, 24], [48, 32], [48, 54], [32, 60], [16, 54], [16, 32], [8, 24]], grad(g, 8, 10, 56, 60, ['#fff0b8', '#d0a03a', '#6a4a10']), '#2a1c04', 2); poly(g, [[32, 22], [42, 30], [40, 44], [32, 50], [24, 44], [22, 30]], '#8a94a0', '#2a1c04', 1.5); star(g, 32, 36, 8, 8, '#ffe9a0'); },
  greaves(g) { bg(g, '#3a7a8a', '#06181c'); for (const x of [4, 28]) poly(g, [[x + 8, 10], [x + 22, 10], [x + 21, 40], [x + 30, 48], [x + 30, 56], [x + 7, 56]], grad(g, x + 8, 10, x + 28, 56, ['#eef4f8', '#8fb0c0', '#3a5868']), '#122028', 2); glow(g, '#ffffff', 8); for (let i = 0; i < 3; i++) line(g, [[2, 20 + i * 9], [12 - i * 2, 18 + i * 9]], '#e6fbff', 2.5); },
  belt(g) { bg(g, '#7a3a5a', '#16060e'); g.beginPath(); g.ellipse(32, 32, 27, 15, 0, 0, P2); g.strokeStyle = '#3a1c10'; g.lineWidth = 13; g.stroke(); g.strokeStyle = '#8a5a34'; g.lineWidth = 9; g.stroke(); glow(g, '#ffe28a', 10); poly(g, [[20, 38], [44, 38], [46, 54], [32, 60], [18, 54]], grad(g, 18, 38, 46, 60, ['#fff3b0', '#e2b23e', '#8a5a14']), '#3a2404', 2); noGlow(g); circ(g, 25, 48, 3, '#d0283c'); circ(g, 32, 50, 3.4, '#2a9a5a'); circ(g, 39, 48, 3, '#2a5ad0'); },
  potX(g) { bg(g, '#7a1a1a', '#1a0404'); poly(g, [[25, 6], [39, 6], [39, 20], [25, 20]], '#e8dcc0', '#5a4a30', 1.5); glow(g, '#ff5a5a', 14); circ(g, 32, 38, 20, grad(g, 14, 20, 48, 58, ['#ffb0a0', '#e01a2a', '#5a0410'])); noGlow(g); circ(g, 32, 38, 20, null, '#e9c46a', 2.5); poly(g, [[28, 28], [36, 28], [36, 34], [42, 34], [42, 42], [36, 42], [36, 48], [28, 48], [28, 42], [22, 42], [22, 34], [28, 34]], '#fff1e0'); },
  elixir(g) { bg(g, '#8a4a0a', '#1a0a02'); poly(g, [[27, 6], [37, 6], [37, 22], [52, 54], [12, 54], [27, 22]], 'rgba(230,240,245,.3)', '#c9d6dc', 2); glow(g, '#ffa02a', 14); poly(g, [[23, 32], [41, 32], [50, 52], [14, 52]], grad(g, 14, 32, 50, 52, ['#ffe28a', '#ff8a1a', '#b8340a'])); noGlow(g); for (const [x, y, r] of [[28, 42, 3], [38, 46, 2.4], [34, 36, 2], [32, 16, 2]]) circ(g, x, y, r, 'rgba(255,250,210,.85)'); g.fillStyle = '#8a5a3a'; g.fillRect(26, 3, 12, 6); },
  haste(g) { bg(g, '#2a7a4a', '#04180c'); poly(g, [[27, 10], [37, 10], [37, 24], [27, 24]], '#c9d6dc', '#5a6a70', 1.5); g.fillStyle = '#8a5a3a'; g.fillRect(26, 6, 12, 6); glow(g, '#a0ffc0', 12); g.beginPath(); g.ellipse(32, 41, 18, 16, 0, 0, P2); g.fillStyle = grad(g, 16, 26, 48, 56, ['#e0ffe8', '#4ad080', '#0c5a2c']); g.fill(); noGlow(g); poly(g, [[36, 28], [24, 42], [32, 42], [28, 54], [42, 38], [34, 38]], '#ffffff'); },
  feather(g) { bg(g, '#4a7a9a', '#081620'); glow(g, '#ffffff', 10); g.beginPath(); g.moveTo(12, 56); g.bezierCurveTo(14, 30, 30, 10, 56, 6); g.bezierCurveTo(56, 30, 40, 48, 20, 48); g.closePath(); g.fillStyle = grad(g, 14, 54, 56, 6, ['#e9c46a', '#fff6e0', '#ffffff']); g.fill(); noGlow(g); line(g, [[8, 60], [48, 14]], '#a3741f', 2); for (const k of [0.35, 0.5, 0.65]) line(g, [[8 + 40 * k, 60 - 46 * k], [14 + 48 * k, 58 - 30 * k]], 'rgba(120,90,40,.5)', 1.5); },
  cancel(g) { bg(g, '#5a4a3a', '#120c08'); glow(g, '#ffd98a', 6); line(g, [[44, 46], [44, 30], [20, 30]], '#f2dca0', 7); poly(g, [[8, 30], [26, 16], [26, 44]], '#f2dca0'); noGlow(g); },
  skills(g) { bg(g, '#5a3a70', '#120818');
    poly(g, [[8, 20], [32, 26], [32, 54], [8, 48]], '#efe6d0', '#6b4a2b'); poly(g, [[56, 20], [32, 26], [32, 54], [56, 48]], '#e2d6bb', '#6b4a2b');
    glow(g, '#c9a0ff', 14); star(g, 32, 16, 10, 4, '#f6e8ff'); noGlow(g);
    for (let i = 0; i < 3; i++) { line(g, [[12, 30 + i * 6], [28, 34 + i * 6]], '#8a7a6a', 1.5); line(g, [[36, 34 + i * 6], [52, 30 + i * 6]], '#8a7a6a', 1.5); } },
  recall(g) { bg(g, '#2a6a8a', '#061420'); glow(g, '#bfe6ff', 12);
    g.beginPath(); for (let t = 0; t < 14; t += 0.1) { const r = 2 + t * 1.7, a = t; const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r; t ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = '#e6f6ff'; g.lineWidth = 3; g.stroke(); },
  pause(g) { bg(g, '#5a4a3a', '#14100c'); g.fillStyle = '#f1e4c6'; g.fillRect(18, 16, 10, 32); g.fillRect(36, 16, 10, 32); },
  stop(g) { bg(g, '#6a2a20', '#180806');
    poly(g, [[32, 8], [52, 14], [50, 36], [32, 56], [14, 36], [12, 14]], grad(g, 12, 8, 52, 56, ['#d8dde3', '#8f97a1', '#5a616b']), '#2b2a28', 3);
    line(g, [[24, 24], [40, 40]], '#c0394f', 5); line(g, [[40, 24], [24, 40]], '#c0394f', 5); },
  merchant(g) { bg(g, '#6e4a8a', '#140a1e');
    for (let i = 0; i < 5; i++) poly(g, [[10 + i * 9, 14], [19 + i * 9, 14], [18 + i * 8.6, 26], [10 + i * 8.6, 26]], i % 2 ? '#f1e4c6' : '#e4572e');
    g.fillStyle = '#8a5a3a'; g.fillRect(10, 28, 44, 14); circ(g, 18, 46, 6, '#3a2a1c', '#6b4a2b', 2); circ(g, 46, 46, 6, '#3a2a1c', '#6b4a2b', 2); coin(g, 32, 34, 6); },
  gold(g) { g.clearRect(0, 0, S, S); coin(g, 32, 32, 26); },
  ap(g) { g.clearRect(0, 0, S, S); glow(g, '#c9a0ff', 14); star(g, 32, 32, 28, 4, '#d8b8ff'); noGlow(g); star(g, 32, 32, 16, 4, '#ffffff'); },
  kills(g) { g.clearRect(0, 0, S, S); sword(g, 14, 50, 54, 10, 4); sword(g, 50, 50, 10, 10, 4); },
  wpn(g) { bg(g, '#7a5a2a', '#1a1206'); sword(g, 32, 50, 32, 6, 5); },
  plt(g) { bg(g, '#4a5a7a', '#0c1220');
    poly(g, [[16, 12], [26, 16], [32, 14], [38, 16], [48, 12], [52, 26], [46, 34], [46, 52], [18, 52], [18, 34], [12, 26]], grad(g, 12, 12, 52, 52, ['#e1e5ea', '#9aa3ad', '#5a616b']), '#2b2a33', 2);
    line(g, [[32, 18], [32, 50]], '#5a616b', 2); circ(g, 32, 30, 5, '#e9c46a'); },
  vit(g) { bg(g, '#7a1e2a', '#1a0408'); glow(g, '#ff6a7a', 12);
    g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(6, 36, 8, 12, 22, 12); g.bezierCurveTo(28, 12, 32, 18, 32, 22); g.bezierCurveTo(32, 18, 36, 12, 42, 12); g.bezierCurveTo(56, 12, 58, 36, 32, 54); g.fillStyle = grad(g, 16, 12, 48, 54, ['#ff8a8a', '#d0283c', '#7a0a18']); g.fill(); noGlow(g); circ(g, 22, 22, 4, 'rgba(255,255,255,.55)'); },
  apbuy(g) { bg(g, '#4a2e70', '#100818'); glow(g, '#d8b8ff', 14); star(g, 32, 32, 22, 4, '#e6d0ff'); noGlow(g); star(g, 32, 32, 10, 4, '#ffffff'); coin(g, 48, 48, 9); },
  tome(g) { bg(g, '#3e5a8a', '#0a1020');
    poly(g, [[12, 16], [32, 22], [32, 54], [12, 48]], '#6b2a3a', '#2b0e14'); poly(g, [[52, 16], [32, 22], [32, 54], [52, 48]], '#7a3446', '#2b0e14');
    poly(g, [[15, 18], [31, 23], [31, 50], [15, 45]], '#efe6d0'); poly(g, [[49, 18], [33, 23], [33, 50], [49, 45]], '#e2d6bb');
    glow(g, '#c9a0ff', 14); star(g, 32, 12, 9, 5, '#f6e8ff'); noGlow(g);
    for (let i = 0; i < 3; i++) { line(g, [[18, 28 + i * 6], [28, 31 + i * 6]], '#8a7a6a', 1.5); line(g, [[36, 31 + i * 6], [46, 28 + i * 6]], '#8a7a6a', 1.5); } },
  curio(g) { bg(g, '#4a2e6e', '#0e0818');
    poly(g, [[22, 58], [24, 26], [32, 18], [40, 26], [42, 58]], grad(g, 22, 18, 42, 58, ['#c8bda5', '#8f877a']), '#2b2a28', 2);
    poly(g, [[18, 28], [32, 10], [46, 28]], '#3a5f9e', '#16233a', 2);
    glow(g, '#e0b0ff', 16); circ(g, 32, 8, 6, '#f6e8ff'); noGlow(g); g.fillStyle = '#2b2a33'; g.fillRect(29, 38, 6, 10); },
  potH(g) { bg(g, '#5a1a20', '#140406');
    poly(g, [[27, 10], [37, 10], [37, 22], [27, 22]], '#c9d6dc', '#5a6a70', 1.5); g.fillStyle = '#8a5a3a'; g.fillRect(26, 6, 12, 6);
    glow(g, '#ff6a6a', 12); circ(g, 32, 40, 17, grad(g, 18, 26, 46, 56, ['#ff9a9a', '#d0283c', '#6a0a14'])); noGlow(g);
    circ(g, 32, 40, 17, null, 'rgba(255,255,255,.5)', 2); circ(g, 25, 34, 4, 'rgba(255,255,255,.6)'); },
  potM(g) { bg(g, '#1a2e6a', '#040818');
    poly(g, [[27, 10], [37, 10], [37, 22], [27, 22]], '#c9d6dc', '#5a6a70', 1.5); g.fillStyle = '#8a5a3a'; g.fillRect(26, 6, 12, 6);
    glow(g, '#6aa0ff', 12); circ(g, 32, 40, 17, grad(g, 18, 26, 46, 56, ['#a8ccff', '#2a5ad0', '#0a1a6a'])); noGlow(g);
    circ(g, 32, 40, 17, null, 'rgba(255,255,255,.5)', 2); circ(g, 25, 34, 4, 'rgba(255,255,255,.6)'); },
  gaunt(g) { bg(g, '#5a4a3a', '#14100c');
    poly(g, [[18, 56], [18, 34], [14, 22], [20, 18], [24, 28], [26, 12], [32, 12], [33, 26], [36, 10], [42, 12], [41, 28], [46, 18], [51, 22], [46, 38], [46, 56]], grad(g, 14, 10, 50, 56, ['#e1e5ea', '#9aa3ad', '#5a616b']), '#2b2a33', 2);
    g.fillStyle = '#8a6a45'; g.fillRect(16, 48, 32, 8); circ(g, 32, 40, 4, '#e9c46a'); },
  blade(g) { bg(g, '#5a5a6a', '#121218'); sword(g, 20, 46, 52, 12, 4.5); },
  gsword(g) { bg(g, '#3a2a6a', '#0a0618'); glow(g, '#a8c8ff', 14); sword(g, 16, 50, 56, 8, 6); noGlow(g);
    for (const [x, y] of [[30, 34], [38, 26], [46, 18]]) star(g, x, y, 3, 4, '#cfe2ff'); },
  jerkin(g) { bg(g, '#5a4026', '#160e06');
    poly(g, [[18, 14], [26, 12], [32, 18], [38, 12], [46, 14], [52, 26], [46, 30], [46, 54], [18, 54], [18, 30], [12, 26]], grad(g, 12, 12, 52, 54, ['#c09060', '#8a6040', '#5a3a20']), '#2b1a0e', 2);
    for (let y = 24; y < 52; y += 7) line(g, [[30, y], [34, y]], '#3a2410', 2); },
  pauld(g) { D.plt(g); glow(g, '#ffe28a', 8); star(g, 50, 14, 5, 4, '#fff1c9'); noGlow(g); },
  ring(g) { bg(g, '#6a2a2a', '#180606'); g.lineWidth = 7; g.strokeStyle = grad(g, 14, 20, 50, 56, ['#fff3b0', '#e9c46a', '#8a5a1c']); g.beginPath(); g.ellipse(32, 38, 16, 12, 0, 0, P2); g.stroke();
    glow(g, '#ff4a5a', 12); poly(g, [[32, 14], [40, 22], [32, 30], [24, 22]], '#ff6a7a', '#7a0a18', 2); noGlow(g); },
  heart(g) { D.vit(g); g.fillStyle = 'rgba(180,170,150,.55)'; for (const [x, y, r] of [[24, 30, 5], [38, 26, 4], [32, 40, 5]]) { g.beginPath(); g.arc(x, y, r, 0, P2); g.fill(); } },
  circlet(g) { bg(g, '#2a4a6a', '#06101a');
    g.lineWidth = 5; g.strokeStyle = grad(g, 10, 30, 54, 30, ['#e9c46a', '#fff3b0', '#e9c46a']); g.beginPath(); g.ellipse(32, 38, 22, 10, 0, Math.PI * 0.95, Math.PI * 2.05); g.stroke();
    glow(g, '#9fd8ff', 14); poly(g, [[32, 14], [39, 26], [32, 34], [25, 26]], '#bfe6ff', '#2a5ad0', 2); noGlow(g); },
  boots(g) { D.fleet(g); },
  gloves(g) { bg(g, '#6a5a1a', '#181404');
    poly(g, [[16, 56], [16, 32], [12, 20], [18, 16], [22, 26], [24, 10], [30, 10], [31, 24], [34, 8], [40, 10], [39, 26], [44, 16], [49, 20], [44, 36], [44, 56]], grad(g, 12, 8, 48, 56, ['#e6c070', '#a07020', '#5a3a10']), '#2b1a06', 2);
    glow(g, '#fff3b0', 10); for (let i = 0; i < 3; i++) line(g, [[50, 20 + i * 10], [60, 16 + i * 10]], '#fff3b0', 2.5); noGlow(g); },
  move(g) { bg(g, '#3a5a2a', '#0a1406'); glow(g, '#c8ffb0', 8); poly(g, [[14, 50], [38, 26], [32, 20], [52, 12], [44, 32], [38, 26]], '#e6ffd8'); },
  back(g) { bg(g, '#4a3a2a', '#100c08'); poly(g, [[14, 32], [32, 14], [32, 24], [50, 24], [50, 40], [32, 40], [32, 50]], '#f1e4c6', '#3a2a1c', 2); },
  str(g) { bg(g, '#7a2a1a', '#1a0604'); glow(g, '#ff8a5a', 8);
    poly(g, [[14, 46], [20, 30], [28, 26], [34, 18], [42, 18], [44, 26], [38, 30], [46, 32], [50, 42], [44, 52], [24, 54]], grad(g, 14, 18, 50, 54, ['#f0b080', '#c0683a', '#7a3418']), '#2b1008', 2); noGlow(g); },
  agi(g) { bg(g, '#2a6a2a', '#061806'); glow(g, '#b0ff9a', 10);
    poly(g, [[10, 40], [30, 12], [28, 28], [52, 22], [32, 52], [34, 36]], grad(g, 10, 12, 52, 52, ['#e6ffd8', '#7ad05a', '#2a7a2a']), '#0a2a0a', 2); noGlow(g); },
  int(g) { bg(g, '#2a3a8a', '#060a20'); glow(g, '#9fc8ff', 14);
    circ(g, 32, 30, 15, grad(g, 18, 16, 46, 46, ['#e8f2ff', '#6aa0ff', '#1a3a9a'])); noGlow(g);
    poly(g, [[22, 44], [42, 44], [38, 54], [26, 54]], '#c9a050', '#3a2a10', 2); circ(g, 27, 25, 4, 'rgba(255,255,255,.7)'); },
  lodge(g) { bg(g, '#5a3a1a', '#140a04');
    poly(g, [[10, 30], [32, 12], [54, 30]], '#3a5f9e', '#16233a', 2); g.fillStyle = grad(g, 14, 30, 50, 56, ['#a07040', '#6a4426']); g.fillRect(14, 30, 36, 24);
    g.fillStyle = '#2b1a0e'; g.fillRect(28, 40, 8, 14); glow(g, '#ffd36b', 10); circ(g, 20, 38, 3, '#ffe9a0'); circ(g, 44, 38, 3, '#ffe9a0'); noGlow(g); },
  girdle(g) { bg(g, '#6a3a1a', '#180a04');
    poly(g, [[8, 26], [56, 26], [56, 40], [8, 40]], grad(g, 8, 26, 8, 40, ['#b07a48', '#7a4a26']), '#2b1a0e', 2);
    poly(g, [[24, 22], [40, 22], [40, 44], [24, 44]], grad(g, 24, 22, 40, 44, ['#fff3b0', '#e9c46a', '#8a5a1c']), '#3a2a0a', 2); g.fillStyle = '#5a3a1a'; g.fillRect(29, 28, 6, 10); },
  slippers(g) { bg(g, '#3a5a2a', '#0a1406');
    poly(g, [[10, 44], [12, 32], [26, 30], [40, 36], [54, 40], [54, 50], [10, 50]], grad(g, 10, 30, 54, 50, ['#e0a060', '#b06a30', '#6a3a18']), '#2b1408', 2);
    poly(g, [[10, 32], [26, 26], [28, 32], [12, 36]], '#f6efe0', '#8a7a6a', 1.5); glow(g, '#c8ffb0', 8); line(g, [[40, 22], [52, 16]], '#e6ffd8', 2.5); line(g, [[44, 28], [58, 24]], '#e6ffd8', 2.5); noGlow(g); },
  mantle(g) { bg(g, '#2a3a6a', '#060a1a');
    poly(g, [[18, 14], [46, 14], [54, 54], [10, 54]], grad(g, 10, 14, 54, 54, ['#6a7ad0', '#3a4a9a', '#1a2a5a']), '#0a1030', 2);
    for (const [x, y] of [[20, 30], [30, 36], [40, 30], [46, 44], [16, 46]]) poly(g, [[x, y - 6], [x + 3, y], [x, y + 6], [x - 3, y]], '#e8e0c8', '#6a604a', 1);
    poly(g, [[26, 10], [38, 10], [36, 18], [28, 18]], '#e9c46a', '#3a2a0a', 1.5); },
  crown(g) { bg(g, '#6a4a1a', '#180e04'); glow(g, '#ffe28a', 12);
    poly(g, [[10, 46], [12, 22], [22, 34], [32, 14], [42, 34], [52, 22], [54, 46]], grad(g, 10, 14, 54, 46, ['#fff3b0', '#e9c46a', '#a3741f']), '#3a2a0a', 2); noGlow(g);
    circ(g, 32, 38, 4, '#d0283c'); circ(g, 20, 40, 3, '#2a8a4a'); circ(g, 44, 40, 3, '#2a5ad0'); g.fillStyle = '#a3741f'; g.fillRect(10, 46, 44, 6); },
  hold(g) { bg(g, '#4a4a5a', '#0c0c12');
    poly(g, [[32, 8], [52, 16], [50, 36], [32, 56], [14, 36], [12, 16]], grad(g, 12, 8, 52, 56, ['#e1e5ea', '#9aa3ad', '#5a616b']), '#2b2a33', 2);
    poly(g, [[32, 16], [44, 21], [43, 34], [32, 47], [21, 34], [20, 21]], '#3a5f9e', '#16233a', 1.5); },
  attack(g) { bg(g, '#6a1a1a', '#180404'); sword(g, 14, 50, 46, 18, 4); sword(g, 50, 50, 18, 18, 4); },
  stun(g) { bg(g, '#6a5a1a', '#171204'); circ(g, 32, 40, 13, grad(g, 22, 28, 42, 52, ['#f0d0a8', '#a87850']), '#4a3018', 2);
    line(g, [[24, 36], [29, 41]], '#2a1a0c', 2.5); line(g, [[29, 36], [24, 41]], '#2a1a0c', 2.5); line(g, [[35, 36], [40, 41]], '#2a1a0c', 2.5); line(g, [[40, 36], [35, 41]], '#2a1a0c', 2.5);
    glow(g, '#ffe36a', 9); star(g, 13, 25, 7, 5, '#ffe36a'); star(g, 32, 14, 8, 5, '#fff3b0'); star(g, 51, 25, 7, 5, '#ffe36a'); },
  slow(g) { bg(g, '#2f5f86', '#08131e'); poly(g, [[24, 8], [38, 8], [38, 32], [52, 38], [54, 46], [24, 46]], grad(g, 24, 8, 50, 46, ['#9a7a50', '#4e3520']), '#1e130a');
    glow(g, '#9fe0ff', 8); poly(g, [[10, 58], [16, 38], [24, 48], [32, 34], [40, 49], [50, 37], [56, 58]], grad(g, 0, 34, 0, 58, ['#f0fbff', '#5aa8d8'])); },
  poison(g) { bg(g, '#4a6a1a', '#0e1604'); glow(g, '#c8ff4a', 9);
    for (const [x, y, r] of [[24, 34, 13], [44, 24, 8], [45, 46, 7]]) { g.beginPath(); g.moveTo(x, y - r * 1.9); g.quadraticCurveTo(x + r * 1.1, y - r * .4, x + r, y + r * .1); g.arc(x, y + r * .1, r, 0, Math.PI); g.quadraticCurveTo(x - r * 1.1, y - r * .4, x, y - r * 1.9); g.fillStyle = grad(g, x, y - r * 2, x, y + r, ['#f0ff9a', '#8ac42a', '#3e6a10']); g.fill(); } },
  wither(g) { bg(g, '#4a2a5a', '#100616'); sword(g, 46, 14, 30, 32, 5); line(g, [[27, 37], [16, 50]], '#8a8f98', 7);
    glow(g, '#d07aff', 9); line(g, [[20, 28], [30, 36], [26, 42], [40, 48]], '#d89aff', 3); poly(g, [[48, 36], [56, 48], [40, 48]], '#d89aff'); },
  wind(g) { bg(g, '#3a6f9a', '#0a1826'); poly(g, [[8, 58], [8, 40], [14, 40], [14, 45], [20, 45], [20, 36], [28, 36], [28, 58]], grad(g, 8, 36, 28, 58, ['#cfd6de', '#6a7480']), '#1c232b'); glow(g, '#ffffff', 7);
    for (const [y, x] of [[18, 48], [28, 54], [40, 50]]) { g.beginPath(); g.moveTo(y === 40 ? 34 : 12, y); g.lineTo(x - 6, y); g.arc(x - 6, y - 5, 5, Math.PI / 2, -Math.PI * .8, true); g.strokeStyle = '#eaf7ff'; g.lineWidth = 3.5; g.lineCap = 'round'; g.stroke(); } },
  drums(g) { bg(g, '#6a3a1a', '#170a04'); poly(g, [[12, 28], [52, 28], [46, 54], [18, 54]], grad(g, 12, 0, 52, 0, ['#5a2a14', '#b8622a', '#5a2a14']), '#240e04');
    line(g, [[14, 32], [24, 52], [32, 32], [40, 52], [50, 32]], '#e9c46a', 2); g.beginPath(); g.ellipse(32, 28, 20, 7, 0, 0, P2); g.fillStyle = '#f1e4c6'; g.fill(); g.strokeStyle = '#7a4a20'; g.lineWidth = 2.5; g.stroke();
    line(g, [[8, 10], [27, 26]], '#d8b07a', 4); line(g, [[56, 10], [37, 26]], '#d8b07a', 4); circ(g, 27, 26, 4, '#8a5a2c'); circ(g, 37, 26, 4, '#8a5a2c'); },
  phalanx(g) { bg(g, '#3a4f7a', '#0a101c'); for (const x of [14, 32, 50]) { line(g, [[x, 58], [x, 14]], '#8a6a45', 3); poly(g, [[x, 4], [x + 4, 15], [x - 4, 15]], '#eef2f6'); }
    for (const x of [14, 50, 32]) { circ(g, x, 42, 12, grad(g, x - 10, 32, x + 10, 54, ['#7fa0d8', '#2c4680']), '#e9c46a', 2.5); circ(g, x, 42, 3.5, '#e9c46a'); } },
  stones(g) { bg(g, '#2a6a66', '#061614'); for (const [x, y, w, h] of [[16, 46, 32, 10], [19, 35, 26, 10], [22, 25, 20, 9], [26, 16, 12, 8]]) poly(g, [[x, y + 2], [x + 3, y], [x + w - 2, y + 1], [x + w, y + h - 2], [x + w - 3, y + h], [x + 1, y + h - 1]], grad(g, x, y, x, y + h, ['#d8d0be', '#776f62']), '#1a1814'); glow(g, '#6ffff0', 8); g.fillStyle = '#9ffff0'; for (const y of [33.5, 44.5, 23.5]) g.fillRect(25, y, 14, 1.6); },
  fount(g) { bg(g, '#2a6a7a', '#06161c'); poly(g, [[8, 40], [56, 40], [50, 56], [14, 56]], grad(g, 8, 40, 8, 56, ['#dcd3c0', '#7d7463']), '#2a241a'); g.beginPath(); g.ellipse(32, 40, 24, 6, 0, 0, P2); g.fillStyle = '#5ac8e8'; g.fill();
    glow(g, '#bff4ff', 8); for (const [dx, h] of [[-15, 16], [15, 16], [-7, 6], [7, 6]]) { g.beginPath(); g.moveTo(32, 38); g.quadraticCurveTo(32 + dx * .7, h, 32 + dx, 38); g.strokeStyle = '#d8f8ff'; g.lineWidth = 3; g.stroke(); } },
  // attack types
  atk_normal(g) { bg(g, '#5a626e', '#12161c'); sword(g, 20, 46, 52, 12, 5); },
  atk_pierce(g) { bg(g, '#4a6a34', '#0e160a'); arrow(g, 10, 54, 48, 16, '#f2f6fa'); poly(g, [[10, 54], [8, 44], [16, 40], [20, 48], [24, 48]], '#d0475e'); poly(g, [[56, 8], [48, 26], [44, 20], [38, 16]], '#f2f6fa', '#4a525c'); },
  atk_siege(g) { bg(g, '#7a4a1c', '#1a0d04'); line(g, [[8, 56], [18, 40], [26, 30]], 'rgba(255,190,90,.55)', 9); glow(g, '#ffb347', 14); circ(g, 38, 26, 17, '#ffb347'); noGlow(g);
    circ(g, 38, 26, 16, grad(g, 26, 14, 50, 42, ['#a8adb5', '#5a6068', '#24282e']), '#14171b', 2); line(g, [[30, 18], [36, 24], [34, 30]], '#1c2025', 2); line(g, [[44, 20], [47, 28]], '#1c2025', 2); },
  atk_magic(g) { bg(g, '#33409a', '#080a20'); glow(g, '#8ab8ff', 16); circ(g, 32, 32, 14, grad(g, 22, 20, 42, 44, ['#ffffff', '#8ab8ff', '#3a4ad0'])); noGlow(g);
    for (const r of [.5, -.5]) { g.beginPath(); g.ellipse(32, 32, 26, 9, r, 0, P2); g.strokeStyle = '#cfe0ff'; g.lineWidth = 2.5; g.stroke(); } star(g, 52, 14, 5, 4, '#ffffff'); star(g, 12, 50, 4, 4, '#ffffff'); },
  atk_chaos(g) { bg(g, '#7a1220', '#160206'); glow(g, '#ff4a2a', 12); for (let i = 0; i < 8; i++) { const a = i / 8 * P2 - Math.PI / 2, r = i % 2 ? 19 : 28; poly(g, [[32 + Math.cos(a - .26) * 11, 32 + Math.sin(a - .26) * 11], [32 + Math.cos(a) * r, 32 + Math.sin(a) * r], [32 + Math.cos(a + .26) * 11, 32 + Math.sin(a + .26) * 11]], '#ff7a3a'); }
    circ(g, 32, 32, 12, '#1c0408', '#ffb070', 2); noGlow(g); g.beginPath(); g.ellipse(32, 32, 3, 8, 0, 0, P2); g.fillStyle = '#ffd36b'; g.fill(); },
  atk_hero(g) { bg(g, '#8e6c1e', '#241a04'); glow(g, '#fff1c9', 10); star(g, 32, 32, 27, 8, 'rgba(255,225,140,.55)'); noGlow(g); sword(g, 20, 48, 50, 12, 5); circ(g, 14, 54, 4, '#d0283c', '#ffe9a0', 1.5); },
  // armour types
  arm_none(g) { bg(g, '#6a5a48', '#17120c'); poly(g, [[22, 12], [28, 17], [36, 17], [42, 12], [56, 22], [50, 33], [45, 30], [45, 54], [39, 49], [33, 55], [27, 49], [19, 54], [19, 30], [14, 33], [8, 22]], grad(g, 12, 12, 48, 54, ['#e8dcc2', '#a8987a']), '#3a2f20', 2); line(g, [[32, 20], [32, 32]], '#7a6a50', 2); },
  arm_light(g) { bg(g, '#5a7a3a', '#10180a'); poly(g, [[20, 10], [28, 16], [36, 16], [44, 10], [52, 20], [46, 30], [46, 54], [18, 54], [18, 30], [12, 20]], grad(g, 14, 10, 48, 54, ['#c08a52', '#74481f']), '#2a180a', 2);
    for (const y of [24, 32, 40]) { line(g, [[27, y], [37, y + 5]], '#f1e4c6', 1.8); line(g, [[37, y], [27, y + 5]], '#f1e4c6', 1.8); } line(g, [[18, 49], [46, 49]], '#4a2a10', 4); },
  arm_medium(g) { bg(g, '#46607a', '#0c131a'); poly(g, [[20, 10], [27, 17], [37, 17], [44, 10], [56, 20], [51, 32], [46, 30], [46, 55], [18, 55], [18, 30], [13, 32], [8, 20]], '#5c6874', '#161b20', 2);
    g.save(); g.clip(); for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) circ(g, 8 + x * 6.4 + (y % 2 ? 3.2 : 0), 14 + y * 5, 3, null, y % 2 ? '#dfe6ee' : '#a9b4c0', 1.4); g.restore(); },
  arm_heavy(g) { bg(g, '#4a4f78', '#0c0d18'); poly(g, [[18, 14], [26, 18], [38, 18], [46, 14], [50, 32], [44, 44], [44, 54], [20, 54], [20, 44], [14, 32]], grad(g, 14, 14, 50, 54, ['#ffffff', '#b4bdc8', '#5a6470']), '#181c22', 2);
    line(g, [[32, 19], [32, 44]], '#3f4852', 2.5); line(g, [[18, 38], [32, 44], [46, 38]], '#3f4852', 2.5); circ(g, 13, 20, 8, grad(g, 6, 12, 20, 28, ['#ffffff', '#6a7480']), '#181c22', 2); circ(g, 51, 20, 8, grad(g, 44, 12, 58, 28, ['#ffffff', '#6a7480']), '#181c22', 2); },
  arm_fort(g) { bg(g, '#6a6458', '#15130f'); poly(g, [[12, 10], [20, 10], [20, 17], [28, 17], [28, 10], [36, 10], [36, 17], [44, 17], [44, 10], [52, 10], [52, 26], [47, 30], [47, 56], [17, 56], [17, 30], [12, 26]], grad(g, 12, 10, 52, 56, ['#d8d0c0', '#8a8272']), '#24201a', 2);
    for (const [x, y, w] of [[17, 36, 14], [33, 36, 14], [17, 44, 6], [41, 44, 6]]) line(g, [[x + 1, y], [x + w - 1, y]], '#5c5548', 2); g.beginPath(); g.moveTo(26, 56); g.lineTo(26, 46); g.arc(32, 46, 6, Math.PI, 0); g.lineTo(38, 56); g.fillStyle = '#1a1510'; g.fill(); },
  arm_hero(g) { bg(g, '#7a2030', '#1a0408'); poly(g, [[32, 6], [54, 14], [52, 36], [32, 58], [12, 36], [10, 14]], grad(g, 10, 8, 54, 56, ['#ffe9a0', '#e0a83a', '#8a5a14']), '#2a1804', 2); poly(g, [[32, 13], [47, 19], [46, 34], [32, 50], [18, 34], [17, 19]], '#8a1c2c'); glow(g, '#ffe680', 8); star(g, 32, 30, 11, 5, '#ffe9a0'); },
  empty(g) { bg(g, '#2a221a', '#0c0906'); },
};
function get(id) {
  if (cache[id]) return cache[id];
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  (D[id] || D.empty)(g);
  if (!['gold', 'ap', 'kills'].includes(id)) finish(g);
  return (cache[id] = c.toDataURL());
}
window.ICONS = {get, has: id => !!D[id]};
})();
