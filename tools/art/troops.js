// Vale of Banners art kit: the soldiers' share of the painted look (see bake.js). Loaded after the heroes and before soldiers.js:
// it swaps the shared body parts (face, chest, limbs, clothes) for sculpted ones and gives every tile name of the old atlas a painted material.
// A soldier gets a texture half the size of a hero's and about a fifth of the triangles, since a hundred of them may be on screen.
(function (root) {
'use strict';
const T = THREE, A = root.ValeArt, K = root.ValeKit, PI = Math.PI, {S} = K, BK = root.ValeBake, {M, ss, cl, fbm, noise, lit, over, hex, mix} = BK;
const R = root.ValeRoster, kit = R.kit, {B, C, O, Dm, Kn, Ri, FLAT, FWD, two, on} = kit, {grid, loft, G, skull, eyePaint, emblem, scales, vane, flame} = root.ValeSkin;
const SUN = q => { const y = (q.v - 0.5) * 12, z = (q.u - 0.5) * 12; return [y, z]; };

/* ---------- materials, by the names the designs use ---------- */
const tm = o => M.cloth('#3565ae', Object.assign({flat: 1, trim: '#e2b23e', band: 0.45, depth: 0.3}, o));
const cloth = (c, trim, o) => M.cloth(c, Object.assign({folds: 6, depth: 0.45, trim, band: 0.4}, o));
const bark = (c, o) => { c = hex(c); const dk = A.shade(c, -0.6), li = A.shade(c, 0.4); return q => { const a = Math.atan2(q.p[2], q.p[0]) * 4 + fbm(q.p, 0.3, 2) * 5, r = Math.abs(noise(a, q.p[1] * 0.22, 3) - 0.5) * 2, g = noise(a * 3, q.p[1] * 0.8, 9), up = ss(0.55, 0.95, q.w[1]) * ss(0.4, 0.6, fbm(q.p, 0.5, 2)); lit(q, c, 0.7 + g * 0.45); over(q, dk, ss(0.26, 0.04, r) * 0.85); over(q, li, ss(0.45, 0.8, r) * 0.35); if (!o) over(q, [98, 128, 58], up * 0.7); return ss(0, 0.4, r) * 0.55 + g * 0.1; }; };
const rock = (c, mossy) => { c = hex(c); const dk = A.shade(c, -0.6), li = A.shade(c, 0.45); return q => { const f = fbm(q.p, 0.45, 4), v = Math.abs(noise(q.p[0] * 0.42 + f * 1.5, q.p[1] * 0.42, q.p[2] * 0.42 + f * 1.5) - 0.5), cr = ss(0.035, 0.006, v), sp = noise(q.p[0] * 6, q.p[1] * 6, q.p[2] * 6); lit(q, c, 0.68 + f * 0.5 + (sp - 0.5) * 0.14); over(q, dk, cr * 0.8); over(q, li, ss(0.5, 0.06, q.e) * (0.3 + f * 0.6)); over(q, li, ss(0.4, 1, q.w[1]) * 0.22); if (mossy) over(q, [96, 122, 56], ss(0.3, 0.9, q.w[1]) * ss(0.45, 0.6, fbm(q.p, 0.35, 2)) * 0.85); return f * 0.5 - cr * 0.3; }; };
const spots = (c, d) => { const cap = M.skin(c, {bump: 0, flush: 0, rough: 0.12}); return q => { cap(q); q.warm = 0.5; const s = noise(q.p[0] * 1.1 + 3, q.p[1] * 1.1, q.p[2] * 1.1); over(q, hex(d), ss(0.7, 0.75, s)); return ss(0.7, 0.75, s) * 0.2; }; };
const wing = (c, o) => { c = hex(c); const dk = A.shade(c, -0.55), li = A.shade(c, 0.4); return q => { const v = Math.abs(noise(q.p[0] * 0.35, q.p[1] * 0.35, q.p[2] * 0.35 + 3) - 0.5), f = fbm(q.p, 0.35, 3); lit(q, c, 0.68 + f * 0.6); over(q, dk, ss(0.045, 0.01, v) * 0.6); over(q, li, ss(1.6, 0.2, q.e) * 0.3); q.shade = 0.75; return f * 0.1 - ss(0.04, 0.01, v) * 0.05; }; };
const scute = c => { c = hex(c); const dk = A.shade(c, -0.5), li = A.shade(c, 0.35); return q => { const y = (q.p[1] - q.p[0] * 0.35) * 0.62 + fbm(q.p, 0.3, 2) * 0.5, d = y - Math.floor(y), f = fbm(q.p, 1, 3); lit(q, c, 0.76 + f * 0.4); over(q, dk, ss(0.16, 0, d) * 0.65); over(q, li, ss(0.8, 0.98, d) * 0.4); return d * 0.4; }; };
const coat = (c, o) => { const f = M.fur(c, {fine: 1.7, shine: 0.22}); const b = hex(c); return q => { const h = f(q); over(q, b, 0.45); return h * 0.45; }; };
const eyeM = q => { q.shade = 0.3; lit(q, [30, 20, 16], 1); over(q, [120, 74, 36], ss(0.2, -0.4, q.n[1]) * 0.5); over(q, [250, 240, 220], ss(0.84, 0.92, q.n[1] * 0.75 + q.n[0] * 0.6)); return 0; };
const thorn = c => { const b = M.bone(c); return q => { const h = b(q); over(q, [58, 16, 26], ss(0.4, 0, q.v) * 0.75); over(q, [240, 170, 140], ss(0.8, 1, q.v) * 0.5); return h; }; };
const SK = {
  team: tm({folds: 5}), cape: tm({band: 0.8, depth: 0.7}), plume: M.fur('#3565ae', {fine: 0.8, shine: 0.5}), shield: M.cloth('#3565ae', {flat: 1, depth: 0.04, more: q => { const [y, z] = SUN(q), sc = ss(0.84, 0.9, noise(q.p[1] * 1.2 + q.p[2] * 4, q.p[2] * 1.1 - q.p[1] * 2, 4)); over(q, [226, 226, 230], sc * 0.45); return emblem(q, y, z, 4) - sc * 0.05; }}),
  leafy: scales('#6d9c40', {w: 1.6, h: 1.4, tip: 0.55, vein: 0.5}), gum: M.skin('#8a2838', {bump: 0.1, flush: 0.4}), wineF: M.cloth('#84253a', {flat: 1, trim: '#dcc9a4', band: 0.7, depth: 0.3}), teamF: tm({band: 0.7, more: q => emblem(q, q.p[1] - 7.4, q.p[2], 3)}),
  mail: M.mail('#a4adb8'), tab: tm(), tabF: tm({more: q => emblem(q, q.p[1] - 7.4, q.p[2], 1.9)}), skinA: M.skin('#ecb78e', {flush: 0.2}), skinB: M.skin('#cf9468', {flush: 0.2}), skinC: M.skin('#b08a72', {flush: 0.35, rough: 0.2}), skinG: M.skin('#93ad42', {red: '#c0a040', flush: 0.35, rough: 0.2, bump: 0.12}), sap: M.skin('#66802e', {red: '#8a8a34', flush: 0.4, rough: 0.25, bump: 0.16}),
  eye: eyeM, mouth: M.skin('#5a241c'), iron: M.metal('#80868f', {border: 0.3}), steel: M.metal('#b0b9c4', {border: 0.4, rim: '#dfa93a'}), plate: M.metal('#a2adba', {border: 0.35, rim: '#c9d2dc'}), blued: M.metal('#5f83b4', {border: 0.4, rim: '#d0d4da'}), dark: M.metal('#4a4d57', {border: 0.3}), gold: M.metal('#dfa93a'), bronze: M.metal('#b07a3a'), blade: M.blade('#aab4c0'),
  leather: M.leather('#7a5232'), leatherD: M.leather('#3f2c20', {stitch: 0}), leatherL: M.leather('#a87c48'), strap: M.leather('#54382a'), fur: M.fur('#dccba8', {fine: 0.75}), furD: M.fur('#543f30', {fine: 0.8}), wood: M.wood('#85592f'), woodD: M.wood('#5a3b22'), bone: M.bone('#e6d8b4'), rope: M.leather('#96764a', {stitch: 0}),
  white: cloth('#f2e8d2', '#dfa93a'), orange: cloth('#d0601f', '#f0b050'), green: cloth('#5c8c3a', '#c9b46a'), purple: cloth('#6c4c9c', '#d9a840'), night: cloth('#343a50', '#6a5f86'), wine: cloth('#84253a', '#dcc9a4'), azure: cloth('#2f62a8', '#a4dcf4'), brown: cloth('#65503c', null),
  bark: bark('#7a5536'), barkD: bark('#523a27', 1), moss: M.fur('#62823a', {fine: 1.1, shine: 0.35}), leaf: vane('#6d9c40', {tip: '#b4b84c'}), rock: rock('#a69f92', 1), rockD: rock('#7c766c'), thorn: thorn('#c03a4e'),
  blond: M.fur('#dfae4a'), hair: M.fur('#74492a', {fine: 0.8}), grey: coat('#b9b4a8'), red: M.fur('#b8482a'), bristle: M.fur('#43332c', {fine: 1.1, shine: 0.4}), horse: coat('#d9cdb6'), feather: scales('#9c6636', {w: 1.5, h: 1.5, tip: 0.5}), scaleY: scales('#d09a34', {w: 1.7, h: 1.5, tip: 0.5}), scaleG: scales('#4a7444', {w: 1.7, h: 1.5, tip: 0.45}), belly: scute('#dcc588'),
  membrane: wing('#8a2a3e'), sail: M.cloth('#eadfc6', {flat: 1, depth: 0.15, trim: '#3565ae', band: 0.5}), moth: wing('#a98cc0'), mothD: M.fur('#6c4a82', {fine: 1.1}), cap: spots('#c63a40', '#f2e6cc'), spirit: M.skin('#a4d0ae', {red: '#6fb8a0', flush: 0.5, bump: 0.14}), sole: M.plain('#2e2119'),
};

// lumps of moss and leaves: round and uneven instead of many-sided
kit.Ic = r => { const g = new T.SphereGeometry(r, 14, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], k = 0.86 + 0.32 * fbm(v, 2.2 / r, 2); p.setXYZ(i, v[0] * k, v[1] * k, v[2] * k); } g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j <= 9; j++) { const a = j * 15, b = a + 14, m = [0, 1, 2].map(i => n.array[a * 3 + i] + n.array[b * 3 + i]), l = Math.hypot(...m) || 1; for (const q of [a, b]) n.setXYZ(q, m[0] / l, m[1] / l, m[2] / l); } return g; };

/* ---------- a soldier's face: broad planes that still read from high above ---------- */
let FACE = null; const HAIR = {hair: '#5a361e', grey: '#a8a498', furD: '#33241a', moss: '#4a6430', fur: '#a89468'};
const manShape = o => p => { const f = ss(0.15, 0.85, p[0]), low = ss(0.05, -1, p[1]), b = o.brow || 1; p[1] *= 1.08; p[2] *= 0.9 * (1 - 0.24 * low); p[0] *= p[0] > 0 ? 1 - 0.06 * low : 1 - 0.35 * low; const Y = p[1], Z = Math.abs(p[2]);
  p[0] += f * (0.1 * b * G(Y - 0.27, 0.09) * G(Z, 0.55) - 0.1 * G(Y - 0.06, 0.11) * G(Z - 0.35, 0.17) + 0.3 * G(p[2], 0.13) * ss(0.24, -0.16, Y) * ss(-0.36, -0.24, Y) + 0.07 * G(Y + 0.16, 0.14) * G(Z - 0.46, 0.16) + 0.06 * G(Y + 0.5, 0.08) * G(Z, 0.24) + 0.14 * G(Y + 0.86, 0.17) * G(Z, 0.3)); };
function manPaint(o) {
  const SH = o.dark || [128, 72, 54], EYE = {y: 0.05, z: 0.35, w: 0.15, h: 0.08, tilt: -0.05, open: 0.8, iris: 0.078, white: [226, 208, 192], col: [74, 62, 52], lash: [52, 30, 24], line: 0.03, shadow: SH};
  const HC = hex(HAIR[o.hair] || '#5a361e'); return (q, m) => { if (q.p[0] < o.x + o.r * 0.15) return 0; const Y = (q.p[1] - o.y) / o.r, Z0 = q.p[2] / o.r, Z = Math.abs(Z0); let h = 0; over(q, [214, 106, 82], (G(Y + 0.2, 0.15) * G(Z - 0.46, 0.17) + G(Y + 0.22, 0.12) * G(Z, 0.13) * 0.7) * 0.4);
    const br = Y - 0.25 + (Z - 0.3) * 0.12, bw = 0.055 * ss(0.62, 0.3, Z); if (Z > 0.12 && Z < 0.6) over(q, HC, ss(bw, bw * 0.4, Math.abs(br)) * 0.9);
    h += eyePaint(q, Y, Z0, EYE); if (!o.beard) { over(q, SH, G(Y + 0.62, 0.22) * G(Z, 0.5) * 0.22); const my = Y + 0.52 + Z * Z * 0.25; if (Z < 0.24 && Math.abs(my) < 0.028) over(q, [96, 42, 36], 0.85); } return h; };
}
kit.face = o => { FACE = o; const {x, y, r} = o, b = o.hair;
  return on('head', [skull('face', x, y, r, manShape(o), 18, 13), ...two(() => O(1), 'faceEar', [x - r * 0.08, y - r * 0.02, r * 0.9], 0, [r * 0.17, r * 0.28, r * 0.13]),
    [grid((t, v) => { const a = t * PI, f = v * 2.2, s = Math.sin(f), fr = ss(0, 0.8, Math.cos(a) * s), d = 1.1 + 0.03 * Math.sin(a * 9), cut = fr * ss(0.75, 0.45, Math.cos(f)) * 0.4; return [(Math.cos(a) * s * (d - cut) - 0.08) * r, (Math.cos(f) * (d + 0.05)) * r, Math.sin(a) * s * (d - cut * 0.3) * 0.94 * r]; }, 14, 7), b, [x, y, 0]],
    ...(o.beard ? [loft(b, [[y - r * 0.3, r * 0.4, r * 0.75, x + r * 0.3], [y - r * 0.75, r * 0.62, r * 0.82, x + r * 0.45], [y - r * 1.35, r * 0.5, r * 0.62, x + r * 0.62, 0.1], [y - r * 2, r * 0.1, r * 0.14, x + r * 0.6, 0.35]], 12), ...[1, -1].map(k => [S.horn([[0, 0, 0], [r * 0.12, -r * 0.1, k * r * 0.35], [-r * 0.12, -r * (k > 0 ? 0.28 : 0.42), k * r * 0.72]], r * 0.17), b, [x + r * 1.04, y - r * 0.36, k * r * 0.03]])] : [])]); };

/* ---------- chest, limbs and clothes ---------- */
kit.body = (t, belt, k, buckle) => { k = k || 1; return [
  loft(t, [[12.6, 1.8 * k, 2.8 * k, 0.5], [11.5, 3.4 * k, 5.2 * k, 0.3], [9.8, 4.3 * k, 6.1 * k, 0.5], [7.6, 4.2 * k, 5.4 * k, 0.6], [5, 3.4 * k, 4.3 * k, 0.4], [2.8, 3.1 * k, 3.9 * k, 0.1], [0.6, 3.2 * k, 4.2 * k, 0], [-0.8, 2.9 * k, 3.9 * k, 0]], 16),
  [new T.TorusGeometry(3.35 * k, 0.55, 6, 16), belt, [0, 1.7, 0], [PI / 2, 0.08, 0], [0.98, 1.24, 1]], [B(0.9, 2.1, 2.3), buckle || 'gold', [3.5 * k, 1.8, 0.2]], [S.slab([[-1, 0.8], [1, 0.8], [1.1, -1.5], [0, -2.1], [-1.1, -1.5]], 1.2, 0.2), 'leather', [1.6, 0.4, 4.3 * k], [0.1, 0.4, 0]]]; };
// one shoulder carries the bigger plate, with a second under it
kit.pads = (t, r, y, z, rim) => [[Dm(r * 1.08), t, [0.3, y + 0.2, -z], [-0.32, 0, 0.06], [1.12, 0.86, 1]], [Dm(r * 0.86), t, [0.3, y - 1.3, -z - 0.9], [-0.55, 0, 0.04], [1.1, 0.82, 1]], [Dm(r * 0.92), t, [0.3, y, z], [0.32, 0, -0.05], [1.12, 0.8, 1]],
  ...(rim ? [[new T.TorusGeometry(r * 1.08, 0.32, 5, 16), rim, [0.3, y + 0.2, -z], [PI / 2 - 0.32, 0, 0], [1.12, 1, 1]], [new T.TorusGeometry(r * 0.92, 0.3, 5, 16), rim, [0.3, y, z], [PI / 2 + 0.32, 0, 0], [1.12, 1, 1]]] : [])];
kit.arm = (up, low, fist, k, cuff) => { k = (k || 1) * 1.12; return [
  loft(up, [[0.9, 1.3 * k, 1.3 * k], [-0.6, 1.95 * k, 1.85 * k], [-2.4, 1.75 * k, 1.65 * k, 0.14], [-4.3, 1.35 * k, 1.3 * k, 0.05], [-5.7, 1.3 * k, 1.3 * k, -0.1]], 10), [O(1.42 * k), low, [-0.2, -5.35, 0]],
  loft(low, [[-5.4, 1.4 * k, 1.4 * k], [-7, 1.95 * k, 1.75 * k, 0.12], [-8.9, 1.5 * k, 1.4 * k, 0.16], [-10.6, 1.35 * k, 1.25 * k, 0.12]], 10), ...(cuff ? [[new T.TorusGeometry(1.72 * k, 0.32, 5, 12), cuff, [0.05, -6.2, 0], [PI / 2, 0.12, 0]], [new T.TorusGeometry(1.45 * k, 0.3, 5, 12), cuff, [0.12, -10, 0], [PI / 2, -0.1, 0]]] : []),
  [O(1), fist, [0.35, -11.7, 0], 0, [1.6 * k, 1.35 * k, 1.35 * k]], ...[-0.8, 0, 0.8].map(i => [S.tube([[1.3, 0.5, 0], [1.9, -0.3, 0], [1.2, -1.1, 0]].map(p => [p[0] * k, p[1] * k, i * k]), 0.42 * k, 4), fist, [0.35, -11.7, 0]])]; };
const foot = (t, k) => [[grid((q, v) => { const a = q * PI, f = v * PI, s = Math.sin(f), x = Math.cos(a) * s; return [x * (x > 0 ? 4 : 1.7) * k + 0.2, Math.max(-0.7, Math.cos(f) * (x > 0 ? 1.4 - x * 0.5 : 1.4) * k), Math.sin(a) * s * 1.75 * k * (1 - 0.2 * ss(0.4, 1, x))]; }, 10, 7), t, [0, -11, 0]], [O(1), 'sole', [1.3 * k, -11.75, 0], 0, [2.9 * k, 0.26, 1.6 * k]]];
kit.leg = (t, boot, cuff, k, knee) => { k = k || 1; return [
  loft(t, [[0.5, 2.3 * k, 2.2 * k], [-1.4, 2.5 * k, 2.3 * k, 0.12], [-3.8, 2 * k, 1.9 * k, 0.15], [-5.8, 1.65 * k, 1.6 * k]], 10), [O(1.62 * k), knee || t, [0.35, -5.5, 0]],
  loft(boot, [[-5.6, 1.7 * k, 1.65 * k, 0.05], [-7.4, 2.05 * k, 1.85 * k, -0.2], [-9.2, 1.55 * k, 1.5 * k], [-10.4, 1.6 * k, 1.55 * k, 0.1]], 10), ...(cuff ? [[new T.TorusGeometry(1.75 * k, 0.5, 5, 12), cuff, [0.1, -6.4, 0], [PI / 2, 0.12, 0]]] : []), ...foot(boot, k)]; };
// cloth that hangs: a robe with folds, tabards that bend
kit.skirt = (t, trim, r1, r2, len) => on('hips', [[grid((q, v) => { const a = q * PI, w = v <= 0 || v >= 1 ? 0.02 : 1, r = mix(r1 * 0.95, r2 * 1.02, Math.pow(v, 1.3)) + 0.3 * v * Math.sin(a * 9 + v * 2); return [(Math.cos(a) * r * 0.9 - v * 0.5) * w, len * (0.5 - v), Math.sin(a) * r * 1.05 * w]; }, 28, 8), t, [0, 2 - len / 2, 0]], [new T.TorusGeometry(r2 * 0.97, 0.3, 5, 24), trim, [-0.4, 2.35 - len, 0], [PI / 2, 0, 0], [0.92, 1.06, 1]]]);
const hang = (t, x, w, len, tilt, k) => [grid((q, v) => { const a = q * PI; return [Math.cos(a) * 0.2 + (0.28 * Math.sin(v * 4 + 1) * v + v * v * len * 0.05) * k, -len * v, Math.sin(a) * w / 2 * (0.9 + 0.18 * v)]; }, 10, 6), t, [x, 1.2, 0], [0, 0, tilt]];
kit.flap = (t, w, len) => on('hips', [hang(t, 3.9, w, len, 0.16, 1), hang(t, -3.7, w, len, -0.16, -1)]);
kit.cape = (len, w, t) => [[grid((q, v) => { const a = q * PI, s = Math.sin(a), an = PI + s * 1.05, r = (5.6 + v * 2.2) * (w || 1.1), f = 0.35 * v * Math.sin(s * 8 + v * 2) + Math.cos(a) * 0.16; return [Math.cos(an) * (r * 0.58 + f) - v * 1.2, 12.2 - len * v - s * v * 0.9, Math.sin(an) * (r + f)]; }, 28, 7), t || 'cape', [0, 0, 0]]];

/* ---------- a box with rounded edges stands in for the old hard ones (heads of beasts, bricks, beams) ---------- */
const plainBox = S.box;
function softBox(w, h, d) { const m = Math.min(w, h, d); if (m < 1.8) return plainBox(w, h, d); const r = m * 0.34, g = new T.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, s = [w, h, d];
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], c = v.map((x, j) => { const H = s[j] / 2, u = Math.abs(x) / H; const y = u > 0.9 ? H : H - r; return Math.sign(x) * (u < 1e-6 ? 0 : y); }), core = c.map((x, j) => cl(x, -(s[j] / 2 - r), s[j] / 2 - r)), o = c.map((x, j) => x - core[j]), l = Math.hypot(...o) || 1; p.setXYZ(i, ...core.map((x, j) => x + o[j] / l * r)); n.setXYZ(i, o[0] / l, o[1] / l, o[2] / l); }
  return g; }

/* ---------- painting one ---------- */
const POSE = {hips: [0.03, 0.14, 0], torso: [-0.05, -0.2, 0.02], head: [0.05, 0.2, 0], armL: [0.05, 0.1, 0.15], legL: [0.1, -0.28, 0.1], legR: [-0.1, 0.22, -0.05]};
const done = {};
R.soldier = (id, fn, o) => () => {
  if (!done[id]) { const t0 = performance.now(); FACE = null; K.bakeOn = 1; S.box = softBox; let g; try { loft.k = 1.25; g = K.fine(fn, 1.15); } finally { loft.k = 3; K.bakeOn = 0; S.box = plainBox; }
    if (g.getObjectByName('hips') && !g.userData.pose) g.userData.pose = POSE;
    const f = FACE, skin = Object.assign({}, SK, (o && o.skin) || {}); if (f) { const c = {skinA: '#efbb92', skinB: '#d39a6e', skinC: '#b08a72'}[f.skin] || '#dca880'; skin.face = M.skin(c, {flush: 0.15, rough: 0.1, bump: 0.02, shade: 0.5, more: manPaint(f)}); skin.faceEar = M.skin(c, {flush: 0.4}); }
    BK.bake(g, {size: (o && o.size) || 512, skin, focus: c => c.tile === 'face' ? 2 : c.tile === 'sole' ? 0.3 : 1}); console.log(id, g.userData.info, Math.round(performance.now() - t0) + ' ms'); done[id] = g; }
  const c = done[id].clone(true); c.userData = Object.assign({}, done[id].userData); return c; };
R.SK = SK; R.FIRE = {orange: flame(1), cap: flame(0)};
})(window);
