// Vale of Banners art kit: the furniture of the interface. Old dark oak with a thin bronze strip, tarnished bronze
// leaves on the corners, faded cloth behind. Nothing here is quite straight and no two corners are alike, but every
// flaw is small: big, bright and chunky reads as a cartoon. Everything is seeded, so rebuilds match.
// Sizes are canvas pixels, two to one css pixel.
(function (root) {
'use strict';
const A = root.ValeArt, {noise, cl, mix, ss, dome} = root.ValeUIKit, ab = Math.abs, pw = Math.pow;
const NONE = 0, BRONZE = 1, OAK = 2, OAKV = 3, DARK = 4, RED = 5, BLUE = 6;   // OAKV: grain runs up and down
const N1 = noise(401), N2 = noise(402), N3 = noise(403);
const n = (N, x, y, p, f, o) => N(x / p + 0.37, y / p + 0.21, f, o) - 0.5;     // -0.5..0.5; repeats every p px, f cells in it
const rnd = s => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
const DULL = {[OAK]: [34, 24, 17, 92, 66, 43], [OAKV]: [34, 24, 17, 92, 66, 43]}, LAC = {[RED]: [78, 20, 20], [BLUE]: [24, 37, 60]};
const L = 2400, B = 42;   // length of an edge before it repeats; width of the bar

// shape(x, y) -> [height, material]. Lit from the top left, with short shadows that also fall on what lies behind the piece
function carve(W, Hh, shape) {
  const num = W * Hh, H = new Float32Array(num), M = new Uint8Array(num), mask = new Float32Array(num);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const s = shape(x + 0.5, y + 0.5), i = y * W + x, m = M[i] = s[1]; mask[i] = m ? 1 : 0; if (!m) continue;
    H[i] = s[0] + (m === OAK ? n(N3, x, y * 24, L, 20, 5) * 3.4 + n(N1, x, y, 600, 50, 3) * 1.2 : m === OAKV ? n(N3, x * 24, y, L, 20, 5) * 3.4 + n(N1, x, y, 600, 50, 3) * 1.2 : m === BRONZE ? n(N3, x, y, 600, 60, 4) * 1.5 : n(N3, x, y, 600, 60, 3) * 1.4); }
  const blur = (src, r) => { const t = new Float32Array(num), d = new Float32Array(num), k = 1 / (2 * r + 1);
    for (let y = 0; y < Hh; y++) { let s = 0; for (let j = -r; j <= r; j++) s += src[y * W + cl(j, 0, W - 1)]; for (let x = 0; x < W; x++) { t[y * W + x] = s * k; s += src[y * W + Math.min(W - 1, x + r + 1)] - src[y * W + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let j = -r; j <= r; j++) s += t[cl(j, 0, Hh - 1) * W + x]; for (let y = 0; y < Hh; y++) { d[y * W + x] = s * k; s += t[Math.min(Hh - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } } return d; };
  const b1 = blur(H, 3), b2 = blur(H, 8), sh = blur(blur(mask, 5), 5), at = (x, y) => H[cl(y, 0, Hh - 1) * W + cl(x, 0, W - 1)];
  const c = A.canvas(W, Hh), g = c.getContext('2d'), im = g.createImageData(W, Hh), D = im.data;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, k = i * 4, m = M[i]; if (!m) { D[k + 3] = 230 * cl(sh[cl(y - 5, 0, Hh - 1) * W + cl(x - 3, 0, W - 1)] * 1.25, 0, 0.8); continue; }
    let nx = (at(x - 1, y) - at(x + 1, y)) * 0.5, ny = (at(x, y - 1) - at(x, y + 1)) * 0.5; const nz = 1 / Math.hypot(nx, ny, 1); nx *= nz; ny *= nz;
    let lit = 1; for (let s = 1; s < 13; s += 2) { const d = at(x - Math.round(s * 0.5), y - s) - H[i] - s * 0.75; if (d > 0) lit = Math.min(lit, 1 - cl(d / 3, 0, 0.62)); }
    const cav = cl((H[i] - b1[i]) * 0.16 + (H[i] - b2[i]) * 0.055, -0.62, 0.3), dif = Math.max(0, -0.42 * nx - 0.66 * ny + 0.62 * nz), ao = 1 + cav, dirt = cl(0.95 + n(N1, x + 900, y + 300, 1200, 7, 6) * 2.1, 0.42, 1.25);
    let r, gg, b;
    if (m === BRONZE) {   // mirrors a warm sky above and a dark floor below
      const e = -(2 * nz * ny) * 0.9 - (2 * nz * nx) * 0.42, l = (0.2 + 0.62 * ss(-0.15, 0.85, e) + 0.1 * ss(0.45, 1, -e)) * (0.45 + 0.55 * lit) * ao * dirt, hot = pw(cl(1 - ab(e - 0.78) * 2.6, 0, 1), 3) * lit * 0.21 * dirt, q = ss(-0.02, -0.4, cav) * 0.55;
      r = mix(176 * l, 24, q) + 230 * hot; gg = mix(132 * l, 20, q) + 205 * hot; b = mix(80 * l, 13, q) + 150 * hot;
    } else if (m === OAK || m === OAKV) {   // edges rubbed down to lighter wood
      const T = DULL[m], a = cl(cl(0.4 + (m === OAK ? n(N2, x, y * 20, L, 18, 5) : n(N2, x * 20, y, L, 18, 5)) * 2.2, 0, 1) + Math.max(0, cav) * 2.2, 0, 1.6), l = (0.36 + dif * 0.92) * (0.4 + 0.6 * lit) * ao * dirt, sp = pw(Math.max(0, -0.24 * nx - 0.4 * ny + 0.885 * nz), 18) * 7 * lit;
      r = mix(T[0], T[3], a) * l + sp; gg = mix(T[1], T[4], a) * l + sp * 0.85; b = mix(T[2], T[5], a) * l + sp * 0.65;
    } else if (m === DARK) { const l = 0.5 + dif * 0.5; r = 17 * l; gg = 12 * l; b = 10 * l; }
    else { const q = LAC[m], e = pw(Math.max(0, -0.3 * nx - 0.5 * ny + 0.81 * nz), 30) * 26 * lit, l = (0.36 + dif * 0.9) * (0.45 + 0.55 * lit) * ao * dirt; r = q[0] * l + e; gg = q[1] * l + e * 0.8; b = q[2] * l + e * 0.7; }
    D[k] = r; D[k + 1] = gg; D[k + 2] = b; D[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
// one leaf from (x0, y0) along angle a, length len, half width w, with a groove down the middle. -1 outside
function leaf(x, y, x0, y0, a, len, w, h) {
  const c = Math.cos(a), s = Math.sin(a), dx = x - x0, dy = y - y0, u = (dx * c + dy * s) / len; let v = -dx * s + dy * c; if (u <= 0 || u >= 1) return -1;
  v -= Math.sin(u * Math.PI) * w * 0.16; const q = ab(v) / (w * pw(Math.sin(Math.PI * pw(u, 0.72)), 0.8)); if (q >= 1) return -1;
  return h * (0.42 + 0.58 * Math.sqrt(1 - q * q)) * (0.72 + 0.28 * Math.sin(u * Math.PI)) - ss(0.2, 0, q) * 1.9 * (1 - u) + ss(0.05, 0.3, u) * 0.6;
}
const pairs = (p, q, x0, len, w, h) => { let m = -1; for (let i = 0; i < 4; i++) { const t = i / 4, k = 1 - t * 0.42; for (const z of [-1, 1]) m = Math.max(m, leaf(p, z * q, x0 + 62 * t, 0, 0.55 - t * 0.1, len * k, w * k, h)); } return m; };

// the bar itself: q along it, d in from the outer edge. id gives every edge its own flaws
const CRACKS = {}; const cracks = id => CRACKS[id] || (CRACKS[id] = (r => Array.from({length: 11}, () => [r() * L, r(), 60 + r() * 170]))(rnd(811 + id * 97)));
function bar(q, d0, id, wood) {
  const s = id * 137 + 11, d = d0 + 1.5 + n(N1, q, s, 1200, 13, 3) * 5, e = d + n(N2, q, d0 + s, 400, 40, 4) * 3.4 - Math.max(0, n(N3, q, s + (d > 21 ? 400 : 0), 800, 26, 3) - 0.17) * 26;   // nicks
  if (e < 0) return [0, NONE]; if (d >= B) return [0, NONE];
  let h = 6 + Math.min(5, Math.min(e, (B - d) * 1.1) * 0.5) + Math.sin(cl(d / B, 0, 1) * Math.PI) * 2.4;
  for (const c of cracks(id)) { const u = ((q - c[0]) % L + L * 1.5) % L - L / 2, k = u / c[2]; if (ab(k) < 1) { const z = ab(d - 7 - c[1] * 22 - n(N2, q * 2, c[1] * 900, 800, 26, 4) * 16), w = 1.5 * (1 - k * k) + 0.3; if (z < w) h -= 2.8 * (1 - z / 2); } }
  if (n(N3, q, d0 + s, 240, 40, 1) > 0.47) h -= 2.4;   // worm holes
  if (d > 33) { if (n(N1, q + 800, s + 60, 1200, 17, 3) <= 0.16) return [h * 0.4 + 6 + dome(d, 33, 40, 2.4), BRONZE]; h -= 1.8; }   // the strip, where it has not broken off
  return [h, wood];
}
// edges: 2400 long and seamless, 84 deep (the bar and its shadow). 0 top, 1 bottom, 2 left, 3 right
function edge(id) {
  const P = 40, D = 84, hor = id < 2, far = id & 1, c = carve(hor ? L + P * 2 : D, hor ? D : L + P * 2, (x, y) => { const q = (hor ? x : y) - P, d = hor ? y : x; return bar(q, far ? D - d : d, id, hor ? OAK : OAKV); });
  const f = A.canvas(hor ? L : D, hor ? D : L); f.getContext('2d').drawImage(c, hor ? -P : 0, hor ? 0 : -P); return f;
}
// corners: 220 square, both bars mitred together under a bronze mount; the bars fade out so that they run into the edges
function corner(id) {
  const S = 220, r = rnd(977 + id * 61), rot = (r() - 0.5) * 0.05, k = 0.93 + r() * 0.08, ox = 1 + r() * 3, oy = 1 + r() * 3, broken = id === 1 ? 1 : id === 2 ? 2 : 0, seed = r() * 900, right = id & 1, low = id > 1, cs = Math.cos(rot), sn = Math.sin(rot);
  const mount = (a, b) => { a -= ox; b -= oy; let u = (a * cs + b * sn) / k, v = (-a * sn + b * cs) / k; u += n(N1, a + seed, b, 500, 20, 3) * 5; v += n(N2, a, b + seed, 500, 20, 3) * 5;
    const arm = (p, q, lim) => p > lim + n(N3, p, q * 3, 200, 40, 2) * 14 ? -1 : Math.max(pairs(p, q - 21, 38, 40, 8.5, 3.4), leaf(p, q, 38, 21, 0, 96, 7, 3.8));
    let m = Math.max(arm(u, v, broken === 1 ? 92 : 200), arm(v, u, broken === 2 ? 80 : 200), leaf(u, v, 34, 34, Math.PI / 4, 46, 9, 3.2)); const R = Math.hypot(u - 21, v - 21);
    if (R < 19) m = Math.max(m, R > 13 ? 3 + dome(R, 12.5, 19, 3) : 2.4 + Math.sqrt(Math.max(0, 1 - R * R / 170)) * 3.6); return m; };
  const f = (x, y) => { const a = right ? S - x : x, b = low ? S - y : y, m = mount(a, b); if (m > 0) return [m + 11.5, BRONZE];
    const hor = b < a, t = hor ? bar(x + (right ? 500 : 0), b, low ? 1 : 0, OAK) : bar(y + (low ? 500 : 0), a, right ? 3 : 2, OAKV); return t[1] && ab(a - b) < 1.3 ? [t[0] - 2.2, t[1]] : t; };
  const c = carve(S, S, f), g = c.getContext('2d'), im = g.getImageData(0, 0, S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = right ? S - 1 - x : x, b = low ? S - 1 - y : y; if (mount(a + 0.5, b + 0.5) <= 0) im.data[(y * S + x) * 4 + 3] *= ss(S - 2, S - 50, Math.max(a, b)); }
  g.putImageData(im, 0, 0); return c;
}
// the shield of both kingdoms, for the top of the great panels: a sun on blue, a thorn leaf on red. 300 x 160
function crest() {
  const W = 300, H = 160, X = W / 2, Y = 74;
  return carve(W, H, (x, y) => { let dx = x - X + n(N1, x, y, 500, 30, 3) * 3, dy = y - Y + n(N2, x, y, 500, 30, 3) * 3; dx += dy * 0.02; const ax = ab(dx), yy = dy + 58;
    if (yy > 0 && yy < 118) { const half = 49 * (yy < 52 ? 1 - 0.05 * Math.sin(yy / 52 * Math.PI) : pw(Math.max(0, 1 - pw((yy - 52) / 66, 1.7)), 0.85)), d = Math.min((half - ax) * 0.9, yy - 5 * Math.cos(ax / 49 * Math.PI) - 5);
      if (d > 0) { if (d < 7) return [19 + dome(d, 0, 7.5, 3.4), BRONZE]; if (d < 8.2) return [17, DARK];
        const worn = n(N3, x + y * 0.7, (y - x * 0.7) * 0.06, 700, 60, 3) + n(N2, x, y, 700, 50, 4) * 0.8 + (d < 16 ? 0.05 : 0); if (worn > 0.31 || ax < 2) return [18.3, BRONZE];
        if (dx < 0) { const px = dx + 21, py = dy + 14, R = Math.hypot(px, py), ray = 9 + 6.5 * pw(ab(Math.cos(Math.atan2(py, px) * 4)), 1.4); if (R < 7.4 || (R > 8.6 && R < ray)) return [19.6, BRONZE]; }
        else { let m = -1; for (const [oy, an, len] of [[7, 0, 38], [4, 0.85, 21], [4, -0.85, 21], [-6, 0.8, 17], [-6, -0.8, 17]]) m = Math.max(m, leaf(dx, dy, 21, oy, an - Math.PI / 2, len, 5.4, 1.6)); if (m > 0) return [18.6 + m, BRONZE]; }
        return [18.6, dx < 0 ? BLUE : RED]; } }
    const m = Math.max(pairs(ax, dy + 4, 42, 46, 9.5, 3.6), leaf(ax, dy, 42, -4, 0, dx < 0 ? 104 : 98, 8, 4)); return m > 0 ? [m + 12, BRONZE] : [0, NONE]; });
}
// faded cloth, 1200 px, seamless: slow stains, a weave you only see up close, a few pulled threads
function cloth() {
  const S = 1200, r = rnd(77), H = new Float32Array(S * S), c = A.canvas(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), D = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) H[y * S + x] = (Math.sin(x * Math.PI / 2 + 0.7) + Math.sin(y * Math.PI / 2 + 0.7)) * 0.16 * (1 + n(N1, x, y, 600, 9, 3) * 2) + n(N3, x, y, 600, 100, 3) * 1.1;
  for (let i = 0; i < 26; i++) { let x = r() * S, y = r() * S, a = r() * 7; const len = 60 + r() * 260, d = 0.25 + r() * 0.35; for (let j = 0; j < len; j++) { a += (r() - 0.5) * 0.06; x += Math.cos(a); y += Math.sin(a); H[((y | 0) + S * 9) % S * S + ((x | 0) + S * 9) % S] -= d * Math.sin(j / len * Math.PI); } }
  const at = (x, y) => H[(y + S) % S * S + (x + S) % S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * 0.5, ny = (at(x, y - 1) - at(x, y + 1)) * 0.5, il = 1 / Math.hypot(nx, ny, 1), l = (0.36 + 0.92 * Math.max(0, (-0.42 * nx - 0.66 * ny + 0.62) * il)) * cl(1 + n(N1, x, y, S, 5, 6) * 1.1, 0.55, 1.4), a = cl(0.5 + n(N2, x, y, S, 7, 6) * 2.6, 0, 1.2), i = (y * S + x) * 4;
    D[i] = mix(25, 41, a) * l; D[i + 1] = mix(29, 46, a) * l; D[i + 2] = mix(36, 54, a) * l; D[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
// rail along the console and under the top bar: a slim oak bar between two bronze lines. 2400 x 28, seamless
function rail() {
  const P = 40, c = carve(L + P * 2, 28, (x, y) => { const q = x - P, d = y + n(N1, q, 700, 1200, 13, 3) * 2.4; if (d < 1.5 || d > 26.5) return [2, DARK];
    for (const [a, b, s] of [[1.5, 7, 0], [21, 26.5, 90]]) if (d >= a && d < b) return n(N1, q, s, 1200, 17, 3) > 0.19 ? [4, OAK] : [5 + dome(d, a, b, 2.2), BRONZE];
    const z = ab(d - 14 - n(N2, q * 2, 50, 800, 26, 4) * 9); return [6 + Math.sin((d - 7) / 14 * Math.PI) * 2.6 - (n(N3, q, 9, 1200, 20, 2) > 0.08 && z < 1 ? 2 : 0), OAK]; });
  const f = A.canvas(L, 28); f.getContext('2d').drawImage(c, -P, 0); return f;
}
// rim: one thin tarnished bronze line for wells and slots; straight, because flaws turn into steps at this size. 600 px, slice 14
function rim() {
  const S = 600; return carve(S, S, (x, y) => { const d = Math.min(x, y, S - x, S - y); if (d > 12) return [0, NONE]; if (d < 2 || d > 8.5) return [2, DARK]; return [3 + dome(d, 2, 8.5, 3), BRONZE]; });
}
root.ValeFrames = {'edge0.webp': () => edge(0), 'edge1.webp': () => edge(1), 'edge2.webp': () => edge(2), 'edge3.webp': () => edge(3), 'corner0.webp': () => corner(0), 'corner1.webp': () => corner(1), 'corner2.webp': () => corner(2), 'corner3.webp': () => corner(3), 'crest.webp': crest, 'cloth.webp': cloth, 'rail.webp': rail, 'rim.webp': rim};
})(window);
