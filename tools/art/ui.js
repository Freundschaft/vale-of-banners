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

/* ---------- worn stone slabs: the body of the console and every panel ---------- */
function stone() {
  const S = 512, N = noise(5), rowH = 128, R = A.rng(9);
  const rows = [0, 1, 2, 3].map(r => { const off = R() * 90, cuts = [off, off + 150 + R() * 50, off + 335 + R() * 40]; return {cuts, tone: cuts.map(() => (R() - 0.5) * 0.2)}; });
  const slab = (x, y) => {
    const u = x / S, v = y / S, wob = (N(u, v, 16, 3) - 0.5) * 11, r = Math.floor(y / rowH) % 4, row = rows[r];
    const dy = Math.min(y % rowH, rowH - y % rowH); let dx = 1e9, id = 2;
    for (let i = 0; i < 3; i++) { const a = Math.abs(x - row.cuts[i]); dx = Math.min(dx, a, S - a); if (x >= row.cuts[i]) id = i; }
    if (x < row.cuts[0]) id = 2;
    return {d: Math.min(dx, dy) + wob, t: row.tone[id]};
  };
  const H = field(S, S, (x, y) => { const u = x / S, v = y / S, d = slab(x, y).d;
    const pits = N(u, v, 48, 2);
    return ss(1, 9, d) * 5 + N(u, v, 10, 5) * 5 + N(u, v, 90, 2) * 0.9 - ss(0.72, 0.85, pits) * 1.6; });
  return light(S, S, H, (x, y, cav) => { const u = x / S, v = y / S, q = slab(x, y), n = N(u, v, 7, 4), k = 0.86 + q.t + (n - 0.5) * 0.5, warm = N(u, v, 4, 3);
    const e = cl(cav * 1.4, 0, 0.35);   // edges rubbed lighter
    return [mix(74, 92, warm) * k + e * 90, mix(68, 78, warm) * k + e * 80, mix(64, 62, warm) * k + e * 62]; }, {wrap: true, depth: 0.62, spec: 0.03, ao: 0.3});
}
/* ---------- dark tooled leather: buttons and insets ---------- */
function leather() {
  const S = 256, N = noise(23);
  const H = field(S, S, (x, y) => { const u = x / S, v = y / S; return Math.abs(N(u, v, 30, 2) - 0.5) * 6 + N(u, v, 8, 3) * 3; });
  return light(S, S, H, (x, y) => { const k = 0.7 + N(x / S, y / S, 5, 4) * 0.6; return [58 * k, 36 * k, 24 * k]; }, {wrap: true, depth: 0.5, spec: 0.05, ao: 0.25});
}
// bronze: gold on the worn ridges, brown in the body, green-black in the hollows
const bronze = (N, S) => (x, y, cav) => { const n = N(x / S, y / S, 12, 3), k = 0.8 + n * 0.45, w = cl(cav * 0.9 + 0.25, 0, 1), pat = ss(0.02, -0.35, cav) * 0.7;
  const b = [mix(100, 182, w) * k, mix(70, 138, w) * k, mix(36, 76, w) * k]; return [mix(b[0], 30, pat), mix(b[1], 36, pat), mix(b[2], 28, pat)]; };

/* ---------- nine-slice frames (transparent middle) ---------- */
// panel: a broad moulding with a beaded inner edge and a bossed plate on each corner. slice 48
function panelFrame() {
  const S = 240, B = 40, N = noise(31), corner = [[26, 26], [S - 26, 26], [26, S - 26], [S - 26, S - 26]];
  const prof = d => ss(0, 3, d) * 5 - ss(7, 9, d) * 3.5 + ss(10, 13, d) * 3 + Math.sin(cl((d - 12) / 14, 0, 1) * Math.PI) * 8 - ss(26, 28, d) * 4;
  const info = (x, y) => { const dx = Math.min(x, S - 1 - x), dy = Math.min(y, S - 1 - y); let r = 1e9, a = 0; for (const [cx, cy] of corner) { const q = Math.hypot(x - cx, y - cy); if (q < r) { r = q; a = Math.atan2(y - cy, x - cx); } } return {d: Math.min(dx, dy), along: dx < dy ? y : x, r, a}; };
  const H = field(S, S, (x, y) => { const q = info(x, y), ham = N(x / S, y / S, 26, 2) * 3.4; let h = prof(q.d) + ham;
    const b = ((q.along % 9) + 9) % 9 - 4.5, bd = Math.hypot(b, q.d - 32); if (q.d > 26) h = 3 + Math.sqrt(Math.max(0, 17 - bd * bd)) * 2.2;   // beads
    if (q.r < 26) { h = 15 - ss(22, 26, q.r) * 9 + ham * 0.6;   // corner plate: a raised disc, eight carved rays, a domed stud
      if (q.r > 11 && q.r < 21) h += (Math.cos(q.a * 8) > 0.1 ? 3.5 : -1.5) * ss(11, 13, q.r) * ss(21, 19, q.r);
      if (q.r < 10) h += 2 + Math.sqrt(100 - q.r * q.r) * 1.1; }
    return h; });
  const br = bronze(N, S);
  return light(S, S, H, (x, y, cav) => { const q = info(x, y), c = br(x, y, cav); const inside = q.d > 37 && q.r > 26, out = q.d < 1.2 && q.r > 26; if (inside) return [0, 0, 0, 0]; c[3] = 255; if (out) return [8, 6, 4, 255]; if (q.d > 26 && q.r > 26 && Math.hypot(((q.along % 9) + 9) % 9 - 4.5, q.d - 32) > 4.3) return [12, 9, 6, 255]; return c; }, {depth: 0.36, spec: 0.4, ao: 0.11});
}
// rim: a thin moulding for wells and slots. slice 14
function rim() {
  const S = 96, N = noise(41), H = field(S, S, (x, y) => { const d = Math.min(x, y, S - 1 - x, S - 1 - y); return Math.sin(cl((d - 1) / 9, 0, 1) * Math.PI) * 6 + N(x / S, y / S, 16, 2) * 2.2; }), br = bronze(N, S);
  return light(S, S, H, (x, y, cav) => { const d = Math.min(x, y, S - 1 - x, S - 1 - y); if (d > 13) return [0, 0, 0, 0]; if (d < 1 || d > 9.5) return [6, 5, 3, 255]; return br(x, y, cav); }, {depth: 0.5, spec: 0.35, ao: 0.16});
}
// button: bronze edge around raised tooled leather. slice 16, filled
function button() {
  const S = 128, N = noise(53), dOf = (x, y) => Math.min(x, y, S - 1 - x, S - 1 - y), br = bronze(N, S);
  const H = field(S, S, (x, y) => { const d = dOf(x, y); return d < 9 ? Math.sin(cl(d / 8, 0, 1) * Math.PI) * 6 + N(x / S, y / S, 20, 2) * 2 : ss(10, 17, d) * 6 + Math.abs(N(x / S, y / S, 18, 2) - 0.5) * 4; });
  return light(S, S, H, (x, y, cav) => { const d = dOf(x, y); if (d < 1 || (d > 8.5 && d < 10.5)) return [8, 6, 4]; if (d < 9) return br(x, y, cav); const k = (0.8 + N(x / S, y / S, 5, 3) * 0.5) * mix(1.25, 0.8, y / S); return [96 * k, 48 * k, 30 * k]; }, {depth: 0.45, spec: 0.14, ao: 0.14});
}
// trim: the bronze rail along the console and the top bar, 32 px high, repeats sideways
function trim() {
  const W = 256, Hh = 32, N = noise(61), br = bronze(N, W);
  const H = field(W, Hh, (x, y) => { const tw = Math.sin((x + (y - 16) * 1.4) / 16 * Math.PI * 2); const rope = y > 8 && y < 24 ? Math.sqrt(Math.max(0, 64 - (y - 16) * (y - 16))) * 0.9 + tw * 1.8 : 0;
    return rope + (y <= 8 ? Math.sin(y / 8 * Math.PI) * 4 : y >= 24 ? Math.sin((y - 24) / 8 * Math.PI) * 4 : 0) + N(x / W, y / W, 32, 2) * 2; });
  return light(W, Hh, H, (x, y, cav) => (y < 1 || y > 30 || y === 8 || y === 24) ? [8, 6, 4] : br(x, y, cav), {wrap: true, depth: 0.42, spec: 0.32, ao: 0.13});
}
root.ValeUI = {'stone.jpg': stone, 'leather.jpg': leather, 'trim.jpg': trim, 'frame.png': panelFrame, 'rim.png': rim, 'button.png': button};
})(window);
