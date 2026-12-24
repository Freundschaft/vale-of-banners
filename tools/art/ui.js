// Vale of Banners art kit: interface textures.
// Each piece is sculpted as a height map (slabs, mouldings, rivets, hammer marks), then lit from the top left,
// with dirt in the hollows and wear on the edges. All procedural and our own; seeded, so rebuilds match.
(function (root) {
'use strict';
const A = root.ValeArt;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// smooth noise that repeats every (px, py) cells, so textures tile
function noise(seed) {
  const R = A.rng(seed), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = R();
  const at = (x, y, px, py) => T[((((x % px) + px) % px) * 57 + (((y % py) + py) % py) * 131 + px * 17) & 4095];
  const n = (x, y, px, py) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return mix(mix(at(xi, yi, px, py), at(xi + 1, yi, px, py), u), mix(at(xi, yi + 1, px, py), at(xi + 1, yi + 1, px, py), u), v); };
  // u, v in 0..1 across the texture; f = cells across it
  return (u, v, f, oct) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < (oct || 4); i++) { s += a * n(u * f, v * f, f, f); t += a; a *= 0.5; f *= 2; } return s / t; };
}

// height map + colour function -> lit canvas. o: {wrap, depth, spec, ao}
function light(w, h, H, col, o) {
  const c = A.canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), D = im.data;
  const at = o.wrap ? (x, y) => H[((y + h) % h) * w + (x + w) % w] : (x, y) => H[cl(y, 0, h - 1) * w + cl(x, 0, w - 1)];
  const L = [-0.42, -0.68, 0.6], hv = [-0.24, -0.39, 0.89];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * o.depth, ny = (at(x, y - 1) - at(x, y + 1)) * o.depth, il = 1 / Math.hypot(nx, ny, 1);
    const dif = Math.max(0, (nx * L[0] + ny * L[1] + L[2]) * il), sp = Math.pow(Math.max(0, (nx * hv[0] + ny * hv[1] + hv[2]) * il), 22) * o.spec;
    // hollow or ridge: compare with the neighbourhood
    let s = 0; for (const [a, b] of [[-5, 0], [5, 0], [0, -5], [0, 5], [-3, -3], [3, 3], [-3, 3], [3, -3]]) s += at(x + a, y + b);
    const cav = (at(x, y) - s / 8) * o.ao, p = col(x, y, cav), k = (0.32 + dif * 1.05) * (1 + cl(cav, -0.6, 0.35)), i = (y * w + x) * 4;
    D[i] = p[0] * k + 255 * sp; D[i + 1] = p[1] * k + 235 * sp; D[i + 2] = p[2] * k + 195 * sp; D[i + 3] = p[3] ?? 255;
  }
  g.putImageData(im, 0, 0); return c;
}
const field = (w, h, fn) => { const H = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = fn(x, y); return H; };

/* ---------- dark leather embossed with a banner pattern: the body of the console and every panel ---------- */
// pointed ogee fields with a four-pointed star in each, the same lance shape as the letters of the font
function stone() {
  const W = 512, Hh = 384, CW = 128, CH = 192, N = noise(5);
  const rib = (x, y) => { const v = y / CH, c = 0.25 * (1 + Math.cos(2 * Math.PI * v)), sl = 0.5 * Math.PI * Math.sin(2 * Math.PI * v) * CW / CH; let u = ((x / CW) % 1 + 1) % 1, d = 9;
    for (const q of [c, 1 - c]) for (const o of [-1, 0, 1]) d = Math.min(d, Math.abs(u - q + o)); return d * CW / Math.hypot(1, sl); };
  const star = (x, y) => { let r = 1e9; for (const [cx, cy] of [[0, CH / 2], [CW / 2, 0]]) { let dx = Math.abs(((x - cx) % CW + CW) % CW), dy = Math.abs(((y - cy) % CH + CH) % CH); dx = Math.min(dx, CW - dx); dy = Math.min(dy, CH - dy); r = Math.min(r, Math.pow(Math.pow(dx / 15, 0.62) + Math.pow(dy / 26, 0.62), 1 / 0.62)); } return r; };
  // the two star places are the middles of the two staggered fields
  const H = field(W, Hh, (x, y) => ss(3.4, 0.6, rib(x, y)) * 2.2 + ss(1, 0.55, star(x + CW / 2, y)) * 2.4 + N(x / W, y / Hh, 64, 2) * 0.55 + N(x / W, y / Hh, 6, 3) * 1.2);
  return light(W, Hh, H, (x, y) => { const k = 0.95 + (N(x / W, y / Hh, 4, 3) - 0.5) * 0.3 + ss(3.4, 0.6, rib(x, y)) * 0.22 + ss(1, 0.55, star(x + CW / 2, y)) * 0.3; return [43 * k, 41 * k, 47 * k]; }, {wrap: true, depth: 0.5, spec: 0.05, ao: 0.1});
}
/* ---------- dark tooled leather: buttons and insets ---------- */
function leather() {
  const S = 256, N = noise(23);
  const H = field(S, S, (x, y) => { const u = x / S, v = y / S; return Math.abs(N(u, v, 30, 2) - 0.5) * 6 + N(u, v, 8, 3) * 3; });
  return light(S, S, H, (x, y) => { const k = 0.7 + N(x / S, y / S, 5, 4) * 0.6; return [58 * k, 36 * k, 24 * k]; }, {wrap: true, depth: 0.5, spec: 0.05, ao: 0.25});
}
// polished bronze: bright on the ridges, deep brown in the grooves, almost no grain
const bronze = (N, S) => (x, y, cav) => { const k = 0.94 + N(x / S, y / S, 4, 2) * 0.12, w = cl(cav * 1.1 + 0.5, 0, 1); return [mix(104, 206, w) * k, mix(66, 152, w) * k, mix(30, 78, w) * k]; };
const dome = (d, a, b, h) => d <= a || d >= b ? 0 : Math.sqrt(Math.max(0, 1 - Math.pow((2 * d - a - b) / (b - a), 2))) * h;

/* ---------- nine-slice frames (transparent middle), drawn large and shown at less than half size ---------- */
// panel: a polished moulding, a dark inlay, a fine gold line; a cut lozenge on each corner. slice 84
function panelFrame() {
  const S = 336, N = noise(31), br = bronze(N, S), C = 40, R = 39;
  const q = (x, y) => { const dx = Math.min(x, S - 1 - x), dy = Math.min(y, S - 1 - y); return {d: Math.min(dx, dy), m: R - Math.abs(dx - C) - Math.abs(dy - C), dx, dy}; };
  const prof = d => dome(d, 9, 33, 11) + dome(d, 46, 55, 5);
  const H = field(S, S, (x, y) => { const a = q(x, y); if (a.m > 0) return a.m < 7 ? 6 + dome(a.m, 0, 9, 7) : a.m < 11 ? 5 : 7 + Math.min(17, (a.m - 11) * 0.95); return prof(a.d); });
  return light(S, S, H, (x, y, cav) => { const a = q(x, y);
    if (a.m > 0) { if (a.m < 2.2) return [8, 6, 5, 255]; if (a.m < 8.4) return br(x, y, cav); if (a.m < 11) return [12, 8, 7, 255]; return [150, 34, 36, 255]; }   // bronze setting around a red cut stone
    if (a.d < 7 || a.d > 58) return [0, 0, 0, 0]; if (a.d < 9.5 || (a.d > 32.5 && a.d < 34.5) || a.d > 54.5) return [8, 6, 5, 255];
    if (a.d < 34) return br(x, y, cav); if (a.d < 46.5) return [30, 30, 38, 255]; return br(x, y, cav); }, {depth: 0.42, spec: 0.55, ao: 0.1});
}
// rim: one fine gold line for wells and slots. slice 14
function rim() {
  const S = 96, N = noise(41), br = bronze(N, S), D = (x, y) => Math.min(x, y, S - 1 - x, S - 1 - y);
  return light(S, S, field(S, S, (x, y) => dome(D(x, y), 2, 9, 4)), (x, y, cav) => { const d = D(x, y); if (d > 12) return [0, 0, 0, 0]; if (d < 2 || d > 8.5) return [7, 6, 7, 255]; const c = br(x, y, cav); return [c[0] * 0.82, c[1] * 0.82, c[2] * 0.82, 255]; }, {depth: 0.55, spec: 0.35, ao: 0.14});
}
// button: red enamel in a bronze setting with cut corners. slice 40, filled
function button() {
  const S = 160, N = noise(53), br = bronze(N, S), D = (x, y) => { const a = Math.min(x, S - 1 - x), b = Math.min(y, S - 1 - y); return Math.min(a, b, (a + b - 22) / Math.SQRT2); };
  const H = field(S, S, (x, y) => { const d = D(x, y); return d < 17 ? dome(d, 2, 16, 7) : 1 + ss(18, 27, d) * 4; });
  return light(S, S, H, (x, y, cav) => { const d = D(x, y); if (d < 0) return [0, 0, 0, 0]; if (d < 2.4 || (d > 15.5 && d < 18.5)) return [9, 6, 5, 255]; if (d < 16) { const c = br(x, y, cav); c[3] = 255; return c; }
    const v = y / S, k = mix(1.3, 0.62, ss(0.1, 0.9, v)) + (v < 0.47 ? 0.16 : 0); return [128 * k, 36 * k, 32 * k, 255]; }, {depth: 0.42, spec: 0.4, ao: 0.1});
}
// trim: the bronze rail along the console and the top bar, 32 px high, repeats sideways; a small lozenge now and then
function trim() {
  const W = 256, Hh = 32, N = noise(61), br = bronze(N, W), M = (x, y) => 13 - Math.abs(x - 128) * 0.62 - Math.abs(y - 16);
  const H = field(W, Hh, (x, y) => { const m = M(x, y); return m > 0 ? 5 + m * 0.8 : dome(y, 1, 8, 3) + dome(y, 9, 23, 6.5) + dome(y, 24, 31, 3); });
  return light(W, Hh, H, (x, y, cav) => { const m = M(x, y); if (m > 0 && m < 1.6) return [8, 6, 5]; return m <= 0 && (y < 1 || y > 30 || y === 8 || y === 23) ? [8, 6, 5] : br(x, y, cav); }, {wrap: true, depth: 0.42, spec: 0.45, ao: 0.1});
}
root.ValeUI = {'stone.jpg': stone, 'leather.jpg': leather, 'trim.jpg': trim, 'frame.png': panelFrame, 'rim.png': rim, 'button.png': button};
})(window);
