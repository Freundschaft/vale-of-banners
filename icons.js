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
