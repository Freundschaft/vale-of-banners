// Vale of Banners art kit: trees, rocks and what lies about in the woods; all go into assets/models/nature.glb. Leaves are cut-out sprays around a shaded core, wood and stone are painted by bake.js.
(function (root) {
'use strict';
const T = THREE, A = root.ValeArt, K = root.ValeKit, BK = root.ValeBake, PI = Math.PI, {ss, cl, mix, fbm, noise, lit, over, hex} = BK;
let R = A.rng(5);
const V = (x, y, z) => new T.Vector3(x, y, z), rr = (a, b) => a + R() * (b - a);

/* ---------- painted wood and stone ---------- */
const bark = c => { c = hex(c); const dk = A.shade(c, -0.7), li = A.shade(c, 0.5), mo = hex('#6d8038'); return q => {
  const a = Math.atan2(q.p[2], q.p[0]) * 3.2 + fbm(q.p, 0.16, 2) * 5, r = Math.abs(noise(a, q.p[1] * 0.16, 3) - 0.5) * 2, g = noise(a * 3, q.p[1] * 0.6, 9), f = fbm(q.p, 0.4, 3);
  lit(q, c, 0.72 + g * 0.4 + (f - 0.5) * 0.3); over(q, dk, ss(0.26, 0.04, r) * 0.85); over(q, li, ss(0.4, 0.8, r) * 0.45);
  over(q, mo, ss(0.42, 0.62, f + ss(12, 0, q.p[1]) * 0.16 + q.w[1] * 0.12) * 0.75); return ss(0, 0.4, r) * 0.5 + g * 0.1; }; };
// planes: the cuts that shaped the boulder; where two of them nearly meet is an edge, rubbed bright
const stone = (c, sets) => { c = hex(c); const dk = A.shade(c, -0.62), li = A.shade(c, 0.46), warm = hex('#94795a'), cool = hex('#6c7481'), mo = hex('#647a38'), mo2 = hex('#46592a'); return q => {
  let ed = 9; for (const s of sets) { const x = q.p[0] - s.at[0], y = (q.p[1] - s.at[1]) / s.ky, z = q.p[2] - s.at[2], l = Math.hypot(x, y, z); if (l > s.r * 1.35) continue; let a = 1e9, b = 1e9; for (const [nx, ny, nz, d] of s.pl) { const v = d - (nx * x + ny * y + nz * z); if (v < a) { b = a; a = v; } else if (v < b) b = v; } if (Math.abs(a) < 1.3) ed = Math.min(ed, b - a); }
  const f = fbm(q.p, 0.32, 4), big = fbm(q.p, 0.11, 2), sp = noise(q.p[0] * 5, q.p[1] * 5, q.p[2] * 5), lay = noise(q.p[0] * 0.12 + 5, q.p[1] * 1.1 + q.p[0] * 0.22 + f * 1.6, q.p[2] * 0.12), v = Math.abs(noise(q.p[0] * 0.2 + f * 1.3, q.p[1] * 0.2 + 7, q.p[2] * 0.2 + f * 1.3) - 0.5), cr = ss(0.013, 0.003, v) * ss(0.5, 0.62, fbm([q.p[0] + 40, q.p[1], q.p[2]], 0.13, 2));
  lit(q, c, 0.72 + f * 0.5 + (sp - 0.5) * 0.14); over(q, warm, ss(0.5, 0.72, big) * 0.42); over(q, cool, ss(0.46, 0.28, big) * 0.45); over(q, dk, ss(0.36, 0.2, lay) * 0.42); over(q, li, ss(0.68, 0.86, lay) * 0.25);
  over(q, li, ss(1.5, 0.1, ed) * (0.35 + f * 0.6)); over(q, li, ss(0.3, 1, q.w[1]) * 0.2); over(q, dk, cr * 0.7); over(q, dk, ss(5, 0, q.p[1] + f * 3) * 0.4);
  const m = ss(0.57, 0.72, fbm(q.p, 0.17, 3) + (f - 0.5) * 0.25 + (q.w[1] - 0.62) * 0.34 + ss(4, 0, q.p[1]) * 0.08); over(q, sp > 0.5 ? mo : mo2, m * 0.8);
  return f * 0.45 - cr * 0.35 + lay * 0.2 + m * (0.25 + sp * 0.25); }; };
function boulder(at, r, ky, cuts) { const pl = []; for (let i = 0; i < cuts; i++) { const y = 1 - 2 * (i + 0.5) / cuts, a = i * 2.39996 + rr(-0.35, 0.35), s = Math.sqrt(1 - y * y); pl.push([Math.cos(a) * s, y, Math.sin(a) * s, r * rr(0.74, 1)]); }
  const g = new T.IcosahedronGeometry(1, r > 9 ? 4 : r > 5 ? 2 : 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = V(p.getX(i), p.getY(i), p.getZ(i)).normalize(); let d = r * 1.12; for (const [x, y, z, e] of pl) { const k = n.x * x + n.y * y + n.z * z; if (k > 0.05) d = Math.min(d, e / k); } p.setXYZ(i, n.x * d + at[0], Math.max(n.y * d * ky + at[1], -2.5), n.z * d + at[2]); }
  soften(g); return {g, s: {at, r, ky, pl}}; }
// normals shared between corners at one place, so that edges look worn instead of cut
function soften(g) { g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map(), k = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 100)).join(); for (let i = 0; i < p.count; i++) { const q = k(i); if (!m.has(q)) m.set(q, V(0, 0, 0)); m.get(q).add(V().fromBufferAttribute(n, i)); } for (let i = 0; i < p.count; i++) { const v = m.get(k(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
function painted(list, skin, size) { const g = BK.collect(list, K.place), m = new T.Mesh(g, new T.MeshBasicMaterial()), out = new T.Group(); m.userData.off = [0, 0]; m.name = 'body'; out.add(m); BK.bake(out, {size, skin, gain: 1.13, soft: 0.85, reach: 10, cell: 2}); return out; }
function limb(pts, r0, r1, n, seg) { const c = new T.CatmullRomCurve3(pts.map(p => V(...p))), g = new T.TubeGeometry(c, seg, 1, n, false), p = g.attributes.position; for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), t = i / seg, r = mix(r0, r1, Math.pow(t, 0.75)); for (let j = 0; j <= n; j++) { const k = i * (n + 1) + j; p.setXYZ(k, o.x + (p.getX(k) - o.x) * r, o.y + (p.getY(k) - o.y) * r, o.z + (p.getZ(k) - o.z) * r); } } g.computeVertexNormals(); return g; }

/* ---------- cut-out pictures: a spray of leaves, a branch of a fir ---------- */
function sprayTex() { const S = 256, c = A.canvas(S), g = c.getContext('2d'), Q = A.rng(31); const leaf = (x, y, a, L, v) => { g.save(); g.translate(x, y); g.rotate(a);
    const sh = (k, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(-L * k, 0); g.quadraticCurveTo(-L * 0.1, -L * 0.62 * k, L * k, 0); g.quadraticCurveTo(-L * 0.1, L * 0.62 * k, -L * k, 0); g.fill(); };
    sh(1.1, `rgb(${v * 0.5 | 0},${v * 0.56 | 0},${v * 0.5 | 0})`); const G = g.createLinearGradient(-L, 0, L, 0); G.addColorStop(0, `rgb(${v * 0.8 | 0},${v * 0.86 | 0},${v * 0.74 | 0})`); G.addColorStop(1, `rgb(${v | 0},${v | 0},${v * 0.86 | 0})`); sh(0.95, G);
    g.strokeStyle = `rgba(255,255,235,.4)`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-L * 0.8, 0); g.lineTo(L * 0.7, 0); g.stroke(); g.restore(); };
  for (let i = 0; i < 74; i++) { const t = i / 74, r = (1 - t) * 0.41 * S * Math.sqrt(0.35 + 0.65 * Q()), a = Q() * 7; leaf(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, a + (Q() - 0.5) * 1.5, S * (0.066 + Q() * 0.03), 140 + t * 85 + Q() * 30); }
  return tex(c); }
function firTex() { const W = 256, c = A.canvas(W), g = c.getContext('2d'), Q = A.rng(12); g.lineCap = 'round';   // the stem runs from left to right
  const fan = (x0, y0, x1, y1, L, pass) => { const n = Math.hypot(x1 - x0, y1 - y0) / 4.6 | 0, a = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < n; i++) { const t = i / n, x = mix(x0, x1, t), y = mix(y0, y1, t), l = L * (1 - t * 0.45) * (0.75 + Q() * 0.5); for (const s of [-1, 1]) { const b = a + s * (0.85 + Q() * 0.35), v = pass ? 120 + Q() * 120 : 44 + Q() * 22; g.strokeStyle = `rgb(${v * 0.92 | 0},${v | 0},${v * 0.86 | 0})`; g.lineWidth = pass ? 2 : 3.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); } } };
  for (const pass of [0, 1]) { for (let i = 0; i < 6; i++) { const t = i / 6, x = 10 + t * 196; for (const s of [-1, 1]) { const L = 100 * (1 - t * 0.72); fan(x, 128, x + L * 0.72, 128 + s * L * 0.9, 17, pass); } } fan(6, 128, 238, 128, 21, pass); }
  return tex(c); }
function tex(c) {   // colour runs on under the clear parts, so that edges do not turn dark
  const S = c.width, g = c.getContext('2d'), im = g.getImageData(0, 0, S, S), D = im.data; let r = 0, a = 0, b = 0, n = 0; for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 200) { r += D[i]; a += D[i + 1]; b += D[i + 2]; n++; } for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 20) { D[i] = r / n * 0.8; D[i + 1] = a / n * 0.8; D[i + 2] = b / n * 0.8; D[i + 3] = 1; } g.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; }
let TX = {};

/* ---------- foliage ---------- */
function soup() { return {p: [], n: [], u: [], c: []}; }
function quad(o, P, N, C) { for (const i of [0, 1, 2, 0, 2, 3]) { o.p.push(...P[i].toArray()); o.n.push(...N[i].toArray()); o.u.push(...[[0, 0], [1, 0], [1, 1], [0, 1]][i]); o.c.push(...C[i]); } }
function geo(o) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3)); return g; }
function crown(blobs, per, size) { const o = soup(), mid = V(0, 0, 0); let w = 0; for (const [x, y, z, r] of blobs) { mid.addScaledVector(V(x, y, z), r); w += r; } mid.divideScalar(w); mid.y -= 5;
  const lo = Math.min(...blobs.map(b => b[1] - b[3])), hi = Math.max(...blobs.map(b => b[1] + b[3])), inside = q => blobs.some(([x, y, z, r]) => Math.hypot(q.x - x, (q.y - y) / 0.85, q.z - z) < r * 0.72);
  const tone = (q, up) => { const h = cl((q.y - lo) / (hi - lo), 0, 1), k = 0.62 + 0.72 * h + 0.34 * up; return [k * mix(0.84, 1.12, h), k, k * mix(1.0, 0.78, h)]; };
  for (const [x, y, z, r] of blobs) { const c = V(x, y, z), n = Math.round(per * r * r / 200);
    for (let i = 0; i < n; i++) { const ny = 1 - 1.72 * (i + 0.5) / n, a = i * 2.39996 + rr(-0.3, 0.3), s = Math.sqrt(1 - ny * ny), d = V(Math.cos(a) * s, ny, Math.sin(a) * s), q = c.clone().add(V(d.x * r, d.y * r * 0.85, d.z * r).multiplyScalar(rr(0.8, 0.98))); if (inside(q)) continue;
      const f = d.clone().add(V(rr(-0.55, 0.55), rr(0, 0.7), rr(-0.55, 0.55))).normalize(), ax = V(0, 1, 0).cross(f).normalize().applyAxisAngle(f, R() * 7), ay = f.clone().cross(ax), h = size * rr(0.8, 1.2), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => q.clone().addScaledVector(ax, u * h).addScaledVector(ay, v * h).addScaledVector(d, -Math.abs(u * v) * h * 0.22));
      const N = P.map(v => v.clone().sub(c).normalize().lerp(v.clone().sub(mid).normalize(), 0.45).normalize()); quad(o, P, N, P.map((v, j) => tone(v, N[j].y))); } }
  const core = []; for (const [x, y, z, r] of blobs) { const g = new T.IcosahedronGeometry(r * 0.76, 1); g.scale(1, 0.85, 1); g.translate(x, y, z); core.push(g); }
  const k = soup(); for (const g of core) { soften(g); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = V().fromBufferAttribute(p, i), n = V().fromBufferAttribute(g.attributes.normal, i); k.p.push(q.x, q.y, q.z); k.n.push(n.x, n.y, n.z); k.u.push(0.5 + n.x * 0.12, 0.5 + n.z * 0.12); k.c.push(...tone(q, n.y).map(v => v * 0.55)); } }
  return geo({p: k.p.concat(o.p), n: k.n.concat(o.n), u: k.u.concat(o.u), c: k.c.concat(o.c)}); }
function skirts(H, base, rad, tiers) { const o = soup(); for (let t = 0; t < tiers; t++) { const f = t / (tiers - 1), y = mix(base, H - 5, Math.pow(f, 0.92)), L = mix(rad, 5.5, Math.pow(f, 0.85)), n = Math.round(mix(9, 5, f)), a0 = t * 1.7;
    for (let i = 0; i < n; i++) { const a = a0 + (i + rr(-0.2, 0.2)) / n * PI * 2, l = L * rr(0.86, 1.12), d = V(Math.cos(a), 0, Math.sin(a)), s = V(-Math.sin(a), 0, Math.cos(a)), w = l * 0.56, up = mix(0.2, 0.75, f), yy = y + rr(-1.2, 1.2), roll = rr(-0.16, 0.16);
      const at = (k, side) => d.clone().multiplyScalar(l * k + 0.4).add(V(0, yy + l * (up * k * 0.35 - 0.62 * k * k), 0)).addScaledVector(s, side * w).add(V(0, side * w * roll - Math.abs(side) * w * 0.24, 0)), C = k => { const v = (0.75 + 1.25 * k) * mix(0.9, 1.25, f); return [v * mix(0.92, 1.2, k), v, v * 0.78]; }, N = (k, side) => V(d.x * (0.35 + k * 0.5) + s.x * side * 0.3, 0.8, d.z * (0.35 + k * 0.5) + s.z * side * 0.3).normalize();
      for (const [k0, k1] of [[0, 0.5], [0.5, 1]]) { const P = [at(k0, -1), at(k1, -1), at(k1, 1), at(k0, 1)], NN = [N(k0, -1), N(k1, -1), N(k1, 1), N(k0, 1)], CC = [C(k0), C(k1), C(k1), C(k0)], U = [[k0, 0], [k1, 0], [k1, 1], [k0, 1]]; for (const j of [0, 2, 1, 0, 3, 2]) { o.p.push(...P[j].toArray()); o.n.push(...NN[j].toArray()); o.u.push(...U[j]); o.c.push(...CC[j]); } } } }
  const g = new T.ConeGeometry(rad * 0.5, H - base, 8, 1).toNonIndexed(); g.translate(0, base + (H - base) / 2 - 3, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { o.p.push(p.getX(i), p.getY(i), p.getZ(i)); o.n.push(...g.attributes.normal.array.slice(i * 3, i * 3 + 3)); o.u.push(0.3, 0.5); o.c.push(0.34, 0.38, 0.36); }
  return geo(o); }

/* ---------- the models: {wood or stone: painted mesh, green: cut-out mesh} ---------- */
const root_ = (n, r, len) => Array.from({length: n}, (_, i) => { const a = i / n * 6.28 + rr(-0.4, 0.4), l = len * rr(0.8, 1.2), c = Math.cos(a), s = Math.sin(a); return [limb([[c * r * 0.2, 7, s * r * 0.2], [c * l * 0.4, 2.6, s * l * 0.4], [c * l * 0.75, 0.4, s * l * 0.75 + 1], [c * l, -2, s * l]], r * 0.62, 0.5, 6, 5), 'bark', 0]; });
const wrap = (body, green, pic) => { body.traverse(m => { if (m.isMesh) m.name = 'wood'; }); if (green) { const m = new T.Mesh(green, new T.MeshLambertMaterial({map: TX[pic] = TX[pic] || (pic === 'spray' ? sprayTex() : firTex()), vertexColors: true, alphaTest: 0.4, side: T.DoubleSide})); m.name = 'green'; body.add(m); } return body; };
const N = {
  oak: () => { R = A.rng(8); return wrap(painted([[limb([[0, -3, 0], [1, 9, 0.6], [-1.2, 20, 0], [0.6, 36, 0]], 4.3, 2, 9, 8), 'bark', 0], ...root_(5, 4.2, 11), [limb([[-0.6, 17, 0], [7, 25, 2], [13, 34, 5]], 1.9, 0.8, 6, 5), 'bark', 0], [limb([[-0.8, 20, 0], [-7, 27, -3], [-12, 36, -6]], 1.8, 0.8, 6, 5), 'bark', 0]], {bark: bark('#7d5a3c')}, 256), crown([[0, 45, 0, 17], [15, 37, 6, 12.5], [-14, 39, -8, 13.5], [4, 37, -16, 11.5], [-6, 37, 15, 12.5], [6, 57, -3, 12]], 24, 7.4), 'spray'); },
  elm: () => { R = A.rng(21); return wrap(painted([[limb([[0, -3, 0], [-1.4, 9, 0], [1.4, 22, 0.8], [2.4, 40, 0]], 3.8, 1.7, 9, 8), 'bark', 0], ...root_(4, 3.7, 10), [limb([[0.6, 18, 0], [-6, 25, 1], [-12, 33, 2]], 1.8, 0.8, 6, 5), 'bark', 0]], {bark: bark('#84623f')}, 256), crown([[5, 48, 2, 15], [-12, 37, 3, 12.5], [12, 37, -9, 11.5], [3, 36, 13, 11], [-2, 60, 0, 11], [-7, 48, -9, 10.5]], 24, 7.2), 'spray'); },
  fir: () => { R = A.rng(4); return wrap(painted([[limb([[0, -3, 0], [0.6, 12, 0], [0, 34, 0.4], [0, 62, 0]], 3.4, 0.6, 8, 7), 'bark', 0], ...root_(4, 3.2, 8.5)], {bark: bark('#6e4d35')}, 256), skirts(72, 15, 23, 8), 'fir'); },
  rock0: () => { R = A.rng(14); const b = [boulder([0, 3.6, 0], 13, 0.82, 17), boulder([11, 1.4, 6], 6.6, 0.85, 13), boulder([-10, 0.8, 8], 4.6, 0.85, 12), boulder([5, 0.2, 13], 2.6, 0.9, 10)]; return wrap(painted(b.map(q => [q.g, 'stone', 0]), {stone: stone('#7d786e', b.map(q => q.s))}, 512)); },
  rock1: () => { R = A.rng(33); const b = [boulder([0, 7.4, 0], 10.4, 1.42, 16), boulder([-8, 2.6, 5], 7, 0.95, 13), boulder([7.4, 0.6, 6.6], 4, 0.85, 11)]; return wrap(painted(b.map(q => [q.g, 'stone', 0]), {stone: stone('#7d786e', b.map(q => q.s))}, 512)); },
};
Object.assign(N, {
  bare: () => { R = A.rng(17); const b = 'bark'; return wrap(painted([[limb([[0, -3, 0], [1.4, 10, 0.6], [-1.4, 22, 0], [1.8, 40, 1]], 4, 0.9, 9, 9), b, 0], ...root_(5, 3.8, 11), [limb([[-0.4, 15, 0], [8, 21, 2], [12, 31, 1], [19, 35, 3]], 2.1, 0.35, 7, 8), b, 0], [limb([[-1.2, 21, 0], [-8, 27, -3], [-10, 38, -2], [-15, 43, -5]], 1.9, 0.3, 7, 8), b, 0], [limb([[-0.8, 26, 0.3], [2, 32, 8], [0, 42, 11]], 1.5, 0.3, 6, 6), b, 0], [limb([[11.6, 29, 1.2], [12, 37, -3], [16, 43, -4]], 1.1, 0.25, 5, 5), b, 0], [limb([[-9.6, 34, -2.4], [-6, 40, -8], [-7, 46, -10]], 0.9, 0.25, 5, 5), b, 0]], {bark: bark('#6f5a4c')}, 256)); },
  // a trunk the wind brought down: snapped at one end, moss along its back
  log: () => { R = A.rng(29); const w = '#c79a62', ring = q => { const r = Math.hypot(q.p[1] - 6.6, q.p[2]), f = fbm(q.p, 0.6, 2), k = Math.sin(r * 4.4 + f * 4) * 0.5 + 0.5; lit(q, hex(w), 0.7 + k * 0.4); over(q, hex('#6b4526'), ss(4.6, 5.6, r) * 0.6); return k * 0.1; }, cut = (x, s) => { const g = new T.CircleGeometry(6, 14); g.rotateY(s * PI / 2); g.translate(x, 6.6, 0); return [g, 'wood', 0]; };
    const along = m => q => { const p = [...q.p]; q.p[0] = p[1] - 6.6; q.p[1] = p[0] + 40; q.p[2] = p[2]; const h = m(q); q.p[0] = p[0]; q.p[1] = p[1]; q.p[2] = p[2]; const f = fbm(q.p, 0.2, 3); over(q, hex('#64793a'), ss(0.5, 0.64, f + (q.w[1] - 0.7) * 0.3) * 0.85); return h; };
    return wrap(painted([[limb([[-24, 6.6, 0], [-8, 6.9, 0.8], [8, 6.4, -0.6], [24, 6.6, 0]], 6.1, 5.9, 11, 9), 'bark', 0], cut(-24, -1), cut(24, 1), [limb([[5, 10, 2], [7, 15, 4], [6, 19, 5]], 2.2, 1.1, 7, 4), 'bark', 0], [limb([[-12, 8, -3], [-14, 11, -8], [-13, 13, -12]], 1.7, 0.5, 6, 4), 'bark', 0]], {bark: along(bark('#7a5a40')), wood: ring}, 256)); },
  stones: () => { R = A.rng(41); const b = [boulder([0, 3.6, 0], 8, 0.85, 13), boulder([9.4, 1.4, 5], 5, 0.85, 12), boulder([-8.4, 1.2, 4.6], 4.2, 0.85, 12)]; return wrap(painted(b.map(q => [q.g, 'stone', 0]), {stone: stone('#7d786e', b.map(q => q.s))}, 256)); },
  // toadstools: a domed cap with cream warts, gills under it, a stem with a skirt
  toadstool: () => { const caps = [[0, 7.6, 0, 5.2, 0.12], [5, 4.4, 2.6, 2.9, -0.2], [-3.4, 2.9, 3.8, 1.9, 0.2]], out = [];
    for (const [x, y, z, r, a] of caps) { const g = new T.LatheGeometry([[0.01, 0.74], [0.36, 0.69], [0.68, 0.5], [0.92, 0.18], [1, -0.08], [0.93, -0.16], [0.6, -0.04], [0.18, 0.02]].reverse().map(q => new T.Vector2(q[0] * r, q[1] * r)), r > 4 ? 13 : 9); g.rotateZ(a); out.push([g, 'cap', [x, y, z]], [limb([[-a * r * 0.4, -y - 0.6, 0], [a * r * 0.5, -y * 0.5, 0], [0, 0.1 * r, 0]], r * 0.34, r * 0.2, 6, 2), 'stem', [x, y, z]]); const s = new T.ConeGeometry(r * 0.44, r * 0.3, 7, 1, true); out.push([s, 'stem', [x, y - r * 0.34, z]]); }
    const near = q => caps.reduce((b, c) => { const d = Math.hypot(q.p[0] - c[0], q.p[2] - c[2]) / c[3]; return d < b[0] ? [d, c] : b; }, [9, caps[0]]);
    return wrap(painted(out, {cap: q => { const [d, c] = near(q), f = fbm(q.p, 0.7, 2); if (q.w[1] < -0.15) { const a = Math.atan2(q.p[2] - c[2], q.p[0] - c[0]); lit(q, hex('#e8d3a4'), 0.62 + 0.4 * Math.abs(Math.sin(a * 13))); return 0; }
      lit(q, hex('#c02c36'), 0.72 + f * 0.5); over(q, hex('#f0733c'), ss(0.45, 0, d) * 0.45); over(q, hex('#6e1424'), ss(0.75, 1, d) * 0.6); const w = noise(q.p[0] * 5.4 / c[3] + c[0], q.p[1] * 5.4 / c[3], q.p[2] * 5.4 / c[3] + 3), k = ss(0.68, 0.73, w); over(q, hex('#fff0cc'), k * 0.95); return k * 0.5; },
      stem: q => { const f = fbm([q.p[0] * 3, q.p[1] * 0.5, q.p[2] * 3], 0.6, 2); lit(q, hex('#e9dcb8'), 0.68 + f * 0.55); over(q, hex('#75803c'), ss(1.8, 0, q.p[1]) * 0.6); return f * 0.2; }}, 128)); },
  // a standing stone with a worn sign that still gives a little light
  menhir: () => { R = A.rng(52); const b = [boulder([0, 17, 0], 11, 2.4, 14), boulder([7, 1, 5], 4.4, 0.85, 11), boulder([-7, 0.6, 4], 3.6, 0.85, 11)], p = b[0].g.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * 0.72 + p.getY(i) * 0.05); p.setZ(i, p.getZ(i) * 0.56); } soften(b[0].g); const st = stone('#7d786e', []);
    return wrap(painted(b.map(q => [q.g, 'stone', 0]), {stone: q => { const h = st(q), x = q.p[0] - 1.2, y = q.p[1] - 24, r = Math.hypot(x, y * 0.8), s = q.n[2] > 0.5 ? Math.max(ss(0.75, 0.35, Math.abs(r - 3.4)), ss(0.6, 0.25, Math.abs(x)) * ss(9, 8, Math.abs(y + 1))) : 0; over(q, [130, 236, 216], s * 0.9); q.shade = 1 - s; return h - s * 0.4; }}, 256)); },
});
root.ValeNature = N;
})(window);
