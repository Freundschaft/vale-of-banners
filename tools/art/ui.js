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

/* ---------- dark tooled leather: buttons and insets ---------- */
function leather() {
  const S = 256, N = noise(23);
  const H = field(S, S, (x, y) => { const u = x / S, v = y / S; return Math.abs(N(u, v, 30, 2) - 0.5) * 6 + N(u, v, 8, 3) * 3; });
  return light(S, S, H, (x, y) => { const k = 0.7 + N(x / S, y / S, 5, 4) * 0.6; return [58 * k, 36 * k, 24 * k]; }, {wrap: true, depth: 0.5, spec: 0.05, ao: 0.25});
}
// polished bronze: bright on the ridges, deep brown in the grooves, almost no grain
const bronze = (N, S) => (x, y, cav) => { const k = 0.94 + N(x / S, y / S, 4, 2) * 0.12, w = cl(cav * 1.1 + 0.5, 0, 1); return [mix(104, 206, w) * k, mix(66, 152, w) * k, mix(30, 78, w) * k]; };
const dome = (d, a, b, h) => d <= a || d >= b ? 0 : Math.sqrt(Math.max(0, 1 - Math.pow((2 * d - a - b) / (b - a), 2))) * h;

// button: red enamel in a bronze setting with cut corners. slice 40, filled
function button() {
  const S = 160, N = noise(53), br = bronze(N, S), D = (x, y) => { const a = Math.min(x, S - 1 - x), b = Math.min(y, S - 1 - y); return Math.min(a, b, (a + b - 22) / Math.SQRT2); };
  const H = field(S, S, (x, y) => { const d = D(x, y); return d < 17 ? dome(d, 2, 16, 7) : 1 + ss(18, 27, d) * 4; });
  return light(S, S, H, (x, y, cav) => { const d = D(x, y); if (d < 0) return [0, 0, 0, 0]; if (d < 2.4 || (d > 15.5 && d < 18.5)) return [9, 6, 5, 255]; if (d < 16) { const c = br(x, y, cav); c[3] = 255; return c; }
    const v = y / S, k = mix(1.3, 0.62, ss(0.1, 0.9, v)) + (v < 0.47 ? 0.16 : 0); return [128 * k, 36 * k, 32 * k, 255]; }, {depth: 0.42, spec: 0.4, ao: 0.1});
}
root.ValeUIKit = {noise, cl, mix, ss, dome};   // for frames.js
root.ValeUI = {'leather.jpg': leather, 'button.png': button};
})(window);
