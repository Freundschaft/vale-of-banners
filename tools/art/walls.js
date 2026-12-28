// Vale of Banners art kit: painted buildings. Every castle, barracks and shop gets one texture of its own (see bake.js), with real
// shadow under the eaves, worn edges and dirt at the foot. Texture coordinates arrive here in world units: q.u along a wall, q.v up it.
(function (root) {
'use strict';
const T = THREE, A = root.ValeArt, K = root.ValeKit, PI = Math.PI, BK = root.ValeBake, {M, ss, cl, mix, fbm, noise, lit, over, hex} = BK, {emblem} = root.ValeSkin;
const H = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const GRIME = hex('#4a4028'), MOSS = hex('#6d8038');
// level ground is measured from above, walls along their own length
const uv = q => Math.abs(q.n[1]) > 0.8 ? [q.p[0] + 400, q.p[2] + 400] : [q.u + 400, q.v + 400];
// what weather does to everything: dirt rising from the ground, light on the upper parts, moss where water stays
function weather(q, o) {
  const f = fbm(q.p, 0.09, 3), g = fbm(q.p, 0.32, 2), y = q.p[1];
  over(q, GRIME, ss(16, 2, y + (f - 0.5) * 14) * (o.dirt ?? 0.26)); if (o.moss !== 0) over(q, MOSS, ss(0.6, 0.72, f * 0.6 + g * 0.4 + ss(12, 0, y) * 0.1 + Math.max(0, q.n[1]) * 0.05) * (o.moss ?? 0.5));
  const k = 0.93 + ss(0, 90, y) * 0.12 + (f - 0.5) * 0.22; q.c[0] *= k * 1.01; q.c[1] *= k; q.c[2] *= k * 0.99;
}
// big(material, k): a material made for soldiers, k times larger
const big = (m, k, o) => q => { const e = q.e, p = [...q.p]; for (let i = 0; i < 3; i++) q.p[i] /= k; q.e /= k; const h = m(q); for (let i = 0; i < 3; i++) q.p[i] = p[i]; q.e = e; if (o) weather(q, o); return h; };

/* ---------- masonry ---------- */
const ashlar = (c, w, h, o) => { c = hex(c); o = o || {}; const li = A.shade(c, 0.5), dk = A.shade(c, -0.62), warm = hex(o.warm || '#d9a873'), cool = hex(o.cool || '#8d94a6'), gap = o.gap || 0.32;
  return q => { const [u, v] = uv(q), wob = (fbm(q.p, 0.5, 2) - 0.5) * 0.5, row = Math.floor(v / h), fy = v / h - row, wd = w * (0.8 + H(row, 9) * 0.45), x = u / wd + H(row, 3) * 7, col = Math.floor(x), fx = x - col, id = H(row, col), id2 = H(col, row + 50);
    const dx = Math.min(fx, 1 - fx) * wd, dy = Math.min(fy, 1 - fy) * h, d = Math.min(dx, dy) - Math.max(0, 1.1 - Math.hypot(Math.max(0, 1.1 - dx), Math.max(0, 1.1 - dy)) > 0 ? 0 : 0.35) + wob, f = fbm(q.p, 0.7, 3);
    lit(q, c, 0.74 + id * 0.34 + (f - 0.5) * 0.4); over(q, warm, ss(0.62, 0.95, id2) * 0.4); over(q, cool, ss(0.36, 0.05, id2) * 0.36);
    over(q, li, ss(gap + 1.1, gap + 0.25, (1 - fy) * h) * ss(gap, gap + 0.3, d) * 0.55); over(q, dk, ss(gap + 1.2, gap + 0.1, fy * h) * ss(gap, gap + 0.2, d) * 0.4); over(q, dk, ss(gap + 0.28, gap - 0.08, d) * 0.72);
    const cr = ss(0.035, 0.008, Math.abs(noise(q.p[0] * 0.35 + 3, q.p[1] * 0.35, q.p[2] * 0.35) - 0.5)) * ss(0.55, 0.7, id); over(q, dk, cr * 0.6);
    over(q, li, ss(0.8, 0.15, q.e) * (0.25 + f * 0.6)); weather(q, o); q.shade = 1; return f * 0.12; }; };
// field stones fitted together
const rubble = (c, s, o) => { c = hex(c); o = o || {}; const li = A.shade(c, 0.45), dk = A.shade(c, -0.66), warm = hex(o.warm || '#a9805a'), cool = hex(o.cool || '#7d8272');
  return q => { const [u, v] = uv(q), x = u / s, y = v / s, X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9, id = 0, oy = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const cx = X + i + 0.15 + H(X + i, Y + j) * 0.7, cy = Y + j + 0.15 + H(Y + j, X + i + 31) * 0.7, d = Math.hypot(x - cx, y - cy); if (d < a) { b = a; a = d; id = H(X + i, Y + j + 77); oy = y - cy; } else if (d < b) b = d; }
    const g = (b - a) * s, f = fbm(q.p, 0.7, 3); lit(q, c, 0.7 + id * 0.42 + (f - 0.5) * 0.4); over(q, warm, ss(0.6, 0.95, id) * 0.45); over(q, cool, ss(0.35, 0.05, id) * 0.4); over(q, li, ss(0.1, 0.45, oy) * ss(0.4, 1, g) * 0.45); over(q, dk, ss(-0.1, -0.5, oy) * 0.3); over(q, dk, ss(0.85, 0.25, g) * 0.75); over(q, li, ss(0.8, 0.15, q.e) * f * 0.6); weather(q, o); return f * 0.12; }; };
const plaster = c => { c = hex(c); const st = hex('#a9793f'), dk = hex('#6e5636'), li = [255, 248, 226], br = hex('#a9644a'); return q => { const [u, v] = uv(q), f = fbm(q.p, 0.13, 3), g = fbm(q.p, 0.8, 3), run = noise(u * 0.8, v * 0.06, 2); lit(q, c, 0.84 + (g - 0.5) * 0.3 + (f - 0.5) * 0.25); over(q, li, ss(0.56, 0.7, f) * 0.35); over(q, st, ss(0.58, 0.85, run) * 0.3);
    const cr = ss(0.03, 0.008, Math.abs(noise(q.p[0] * 0.22, q.p[1] * 0.22, q.p[2] * 0.22) - 0.5)); over(q, dk, cr * 0.5);
    const bare = ss(0.665, 0.69, f * 0.7 + g * 0.3); if (bare > 0) { const row = Math.floor(v / 2.3), x = u / 4.6 + (row & 1) * 0.5, d = Math.min((x - Math.floor(x)) * 4.6, (1 - x + Math.floor(x)) * 4.6, (v / 2.3 - row) * 2.3); over(q, br, bare); over(q, dk, bare * ss(0.6, 0.2, d) * 0.7); } weather(q, {dirt: 0.3, moss: 0.25}); return g * 0.1; }; };

/* ---------- roofs ---------- */
const shingle = (c, w, h, o) => { o = o || {}; const cs = [].concat(c).map(hex), li = A.shade(cs[0], 0.55), dk = A.shade(cs[0], -0.66), hip = hex(o.hip || '#c9a24a');
  return q => { const u = q.u + 300, v = q.v, row = Math.floor(v / h), fy = v / h - row, x = u / w + (row & 1) * 0.5 + H(row, 2) * 0.25, col = Math.floor(x), fx = x - col, id = H(row, col), id2 = H(col, row + 21), low = 0.16 * Math.pow(Math.abs(fx - 0.5) * 2, 2.2) + id * 0.1, f = fbm(q.p, 0.6, 3), big_ = fbm(q.p, 0.07, 2);
    // the slate of this row, or, below its rounded foot, the one underneath
    const under = fy < low, k = under ? 0.55 : 1; lit(q, cs[Math.floor((under ? id2 : id) * cs.length * 0.999)], (0.72 + (under ? 0.4 : id2) * 0.36 + (f - 0.5) * 0.35) * k);
    if (!under) { over(q, li, ss(low + 0.26, low + 0.03, fy) * 0.62); over(q, dk, ss(0.66, 1, fy) * 0.55); over(q, dk, ss(0.09, 0.02, Math.min(fx, 1 - fx)) * 0.7); over(q, li, ss(0.8, 0.95, id2) * 0.18); }
    over(q, li, ss(0.52, 0.72, big_) * 0.22); over(q, dk, ss(0.46, 0.3, big_) * 0.25); over(q, MOSS, ss(0.62, 0.7, fbm(q.p, 0.16, 3)) * ss(26, 0, v) * (o.moss ?? 0.45));
    if (q.e < 0.8) { lit(q, hip, 0.5 + ss(0.75, 0.15, q.e) * 0.5 + (f - 0.5) * 0.4); over(q, dk, ss(0.52, 0.8, q.e) * 0.7); } return f * 0.1; }; };
// stretched hides: panels sewn together, pale where they lie over the poles, war paint along the hem
const hide = (c, o) => { o = o || {}; c = hex(c); const li = A.shade(c, 0.26), dk = A.shade(c, -0.6), pale = hex('#dcc79c'), old = hex(o.old || '#7a3a2c');
  return q => { const u = q.u, v = q.v, f = fbm(q.p, 0.35, 3), g = fbm(q.p, 0.08, 2), st = noise(u * 1.3 + 40, v * 0.12, 4), row = Math.floor((v + (g - 0.5) * 9) / 11.5), fy = (v + (g - 0.5) * 9) / 11.5 - row, id = H(row, Math.round(q.p[0] / 14) * 3 + Math.round(q.p[2] / 14));
    lit(q, c, 0.72 + f * 0.42 + (id - 0.5) * 0.24); over(q, old, ss(0.55, 0.8, g + (id - 0.5) * 0.3) * 0.6); over(q, li, ss(0.62, 0.86, st) * 0.4); over(q, dk, ss(0.38, 0.16, st) * 0.45);
    const seam = Math.min(fy, 1 - fy) * 11.5; over(q, dk, ss(0.75, 0.3, seam) * 0.75); if (seam > 0.7 && seam < 1.9 && Math.abs(((u / 2.1) % 1 + 1) % 1 - 0.5) < 0.13) over(q, pale, 0.75);
    over(q, li, ss(2.4, 0.4, q.e) * 0.6); if (q.e < 0.7) over(q, dk, 0.4);
    if (o.hem && v < 7.4) { const z = Math.abs(((u / 4.4) % 1 + 1) % 1 - 0.5) * 2, w = ss(0.75, 0.45, Math.abs(v - 2.8 - z * 3)); over(q, pale, w * (0.55 + f * 0.6)); over(q, pale, ss(0.5, 0.3, Math.abs(v - 1.3)) * 0.85); }
    over(q, GRIME, ss(8, 0, q.p[1] + f * 5) * 0.5); return f * 0.2 + st * 0.1; }; };
const thatch = c => { c = hex(c); const li = A.shade(c, 0.55), dk = A.shade(c, -0.68); return q => { const u = q.u + 90, v = q.v, wob = fbm(q.p, 0.15, 2), row = Math.floor((v + wob * 5) / 6.4), fy = (v + wob * 5) / 6.4 - row, s = noise(u * 1.9 + row * 13, v * 0.16, 1), t = noise(u * 4 + row * 7, v * 0.3, 8), rag = s * 0.34; lit(q, c, 0.52 + s * 0.5 + t * 0.35); over(q, li, ss(0.62, 0.85, t) * 0.45); over(q, dk, ss(rag, rag - 0.1, fy) * 0.75); over(q, li, ss(rag, rag + 0.05, fy) * ss(rag + 0.35, rag + 0.1, fy) * 0.4); over(q, dk, ss(0.7, 1, fy) * 0.4); over(q, MOSS, ss(0.56, 0.68, fbm(q.p, 0.12, 3)) * 0.6); return s * 0.3; }; };

/* ---------- timber ---------- */
// q.v runs along the grain; pw: how wide one board is
const boards = (c, pw, o) => { c = hex(c); o = o || {}; const li = A.shade(c, 0.5), dk = A.shade(c, -0.66); return q => { const u = q.u + 200, v = q.v + 50, i = Math.floor(u / pw), fx = u / pw - i, id = H(i, 4), g = noise(u * 2.6, v * 0.16, i), k = noise(u * 0.7, v * 0.2, i + 9), f = fbm(q.p, 0.5, 2), d = Math.min(fx, 1 - fx) * pw;
    lit(q, c, 0.68 + id * 0.26 + g * 0.34 + (f - 0.5) * 0.3); over(q, dk, ss(0.32, 0.14, g) * 0.6); over(q, li, ss(0.68, 0.88, g) * 0.42); const kn = ss(0.84, 0.9, k); over(q, dk, kn * 0.6);
    if (!o.solid) { over(q, dk, ss(0.42, 0.12, d) * 0.85); over(q, li, ss(0.35, 0.5, d) * ss(0.85, 0.6, d) * 0.35); if (o.nails && Math.abs(((v / 9) % 1) - 0.5) < 0.05 && Math.abs(fx - 0.5) < 0.12) over(q, [190, 186, 176], 0.8); }
    over(q, li, ss(0.75, 0.12, q.e) * (0.3 + f * 0.5)); weather(q, {dirt: o.dirt ?? 0.35, moss: o.moss ?? 0.2}); return g * 0.12; }; };
const barkM = (c, o) => { c = hex(c); o = o || {}; const li = A.shade(c, 0.5), dk = A.shade(c, -0.72); return q => { const u = q.u + 200, v = q.v + 50, w = fbm(q.p, 0.2, 2) * 3, r = Math.abs(noise(u * 0.85 + w, v * 0.11, 3) - 0.5) * 2, t = noise(u * 2.2, v * 0.3 + w, 7), f = fbm(q.p, 0.5, 3); lit(q, c, 0.62 + f * 0.5 + t * 0.25); over(q, dk, ss(0.2, 0.04, r) * 0.8); over(q, li, ss(0.28, 0.5, r) * ss(0.55, 0.8, t) * 0.55); over(q, li, ss(0.7, 0.15, q.e) * f * 0.6); weather(q, {dirt: 0.4, moss: o.moss ?? 0.5}); return r * 0.3; }; };

/* ---------- cloth, leaves, liquids ---------- */
const banner = (c, trim, t) => { c = hex(c); trim = hex(trim); const li = A.shade(c, 0.4), dk = A.shade(c, -0.55); return q => { const b = q.u - 0.5, a = (q.v - 0.54) * 1.75, fo = Math.sin(b * 17 + Math.sin(q.v * 5) * 0.9) * 0.5 + 0.5, f = fbm(q.p, 0.6, 3); lit(q, c, 0.82 + (f - 0.5) * 0.3); q.t = t; emblem(q, a, b, 0.34); q.t = 0;
    if (Math.abs(b) > 0.4 || q.v < 0.075 || q.v > 0.95) { lit(q, trim, 0.85 + (f - 0.5) * 0.4); } else if (Math.abs(b) > 0.375 || q.v < 0.09) over(q, dk, 0.7); over(q, dk, ss(0.4, 0, fo) * 0.45); over(q, li, ss(0.7, 1, fo) * 0.3); over(q, GRIME, ss(0.25, 0, q.v) * f * 0.7); return 0; }; };
const leaf = (c, hi) => { c = hex(c); hi = hex(hi); const dk = A.shade(c, -0.7); return q => { const a = noise(q.p[0] * 0.55, q.p[1] * 0.55, q.p[2] * 0.55), b = noise(q.p[0] * 1.3 + 5, q.p[1] * 1.3, q.p[2] * 1.3), t = a * 0.5 + b * 0.5; lit(q, c, 0.6 + t * 0.8); over(q, dk, ss(0.46, 0.3, t) * 0.8); over(q, hi, ss(0.54, 0.74, t) * ss(-0.2, 0.8, q.n[1]) * 0.7); return t * 0.8; }; };
const brew = (c, hi) => { c = hex(c); hi = hex(hi); return q => { const s = noise(q.p[0] * 0.5, 3, q.p[2] * 0.5); lit(q, c, 0.85 + s * 0.3); over(q, hi, ss(0.6, 0.75, s) * 0.8); q.shade = 0.3; return 0; }; };
const stripe = q => { const h = big(M.cloth('#eadfc4', {flat: 1}), 2.4)(q); if (((q.u / 5) % 1 + 1) % 1 < 0.5) over(q, hex('#c04a30'), 0.85); return h; };

const SKIN = {
  stone: ashlar('#dccfb2', 7, 4.6, {moss: 0.35}), wall: ashlar('#e2d6b8', 9, 5.4, {moss: 0.2}), dark: ashlar('#b9ab92', 9, 5, {warm: '#b58d63', cool: '#7c8292'}), brick: ashlar('#b0644a', 5.2, 2.7, {gap: 0.2, warm: '#d08a56', cool: '#7e4648', moss: 0.2}), mud: rubble('#97795c', 6.4, {}),
  roofB: shingle(['#4474c4', '#3a64ae', '#5286d0', '#4069a4', '#4a74b8'], 3.5, 3.9), roofG: shingle(['#4f8a3e', '#457a38', '#5d9a48', '#4a7f44', '#6a9a3e'], 3.8, 4.1, {hip: '#8a6a3c', moss: 0.8}), slate: shingle(['#6a717e', '#5b6170', '#7a7f86', '#646a7c'], 3.6, 3.9, {hip: '#8a8478'}),
  tentB: hide('#3f6cc0', {hem: 1, old: '#2f4f96'}), sand: q => { const f = fbm(q.p, 0.16, 3), g = fbm(q.p, 0.9, 2); lit(q, hex('#dcb67a'), 0.8 + (f - 0.5) * 0.5 + (g - 0.5) * 0.3); over(q, hex('#8a6a40'), ss(0.6, 0.75, f) * 0.45); weather(q, {dirt: 0, moss: 0.2}); return g * 0.1; },
  hide: hide('#a82438', {hem: 1}), hideD: hide('#74283a', {old: '#3f2028'}), thatch: thatch('#a58a4c'), plaster: plaster('#ecdfc0'),
  timber: boards('#96683e', 3), timberD: boards('#6a4629', 3, {solid: 1}), door: boards('#7c5230', 2.3, {nails: 1, moss: 0}), bark: barkM('#7d5a3e'), barkD: barkM('#553a28', {moss: 0.3}),
  gold: big(M.metal('#e6ae3c'), 2.6), iron: big(M.metal('#6d727c', {border: 0.25}), 2.6), bone: big(M.bone('#e8dab6'), 2.6, {dirt: 0.3, moss: 0}), red: big(M.leather('#b83348', {stitch: 0}), 2.6), thorn: big(M.leather('#a8263c', {stitch: 0}), 3), cloth: big(M.cloth('#eadfc4', {folds: 5}), 2.4), purple: big(M.cloth('#7a56a8', {folds: 5, trim: '#e2b23e', band: 0.4}), 2.4), stripe,
  moss: leaf('#5f7d34', '#a8bf58'), leafy: leaf('#96262e', '#c9603c'), needles: brew('#3f9e58', '#c8ff9a'), bannerB: banner('#3560ad', '#e6b83e', 0), bannerR: banner('#a3243a', '#eadbb6', 1),
};

/* ---------- roofs with a sweep ---------- */
// a sheet from a function of (0..1, 0..1), one flat-sided strip, texture coordinates in world units
function sheet(fn, nu, nv, flip) { const P = [], U = [], I = []; for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const a = fn(j / nu, i / nv); P.push(a[0], a[1], a[2]); U.push(a[3], a[4]); } for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + nu + 1; I.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
const join = list => { const gs = list.map(g => g.index ? g.toNonIndexed() : g), g = K.merge(gs); let o = 0; gs.forEach((q, i) => { g.addGroup(o, q.attributes.position.count, i); o += q.attributes.position.count; }); g.userData = {uv: 1}; return g; };
// a pointed roof with n sides, flared at the eaves; stands like a cone of the same size
function spire(r, h, n, kind) {
  const nv = 7, soft = kind === 'tentB' || kind === 'hide' || kind === 'hideD', pw = kind === 'thatch' ? 1.12 : soft ? 1.3 : 1.24, prof = t => { const k = 1 - t; return [r * (Math.pow(k, pw) * 0.97 + 0.05 * Math.pow(k, 9)), -h / 2 + h * t]; }, len = [0]; for (let i = 1; i <= 40; i++) { const a = prof((i - 1) / 40), b = prof(i / 40); len.push(len[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); }
  const out = []; for (let k = 0; k < n; k++) { const a0 = k / n * PI * 2, a1 = (k + 1) / n * PI * 2; out.push(sheet((s, t) => { const [rr, y] = prof(t), sag = soft ? 1 - 0.09 * Math.sin(s * PI) * (1 - t) : 1, x = mix(Math.sin(a0), Math.sin(a1), s) * rr * sag, z = mix(Math.cos(a0), Math.cos(a1), s) * rr * sag; return [x, y - (soft ? 0 : Math.sin(s * PI) * 0.02 * r * (1 - t)), z, (s - 0.5) * 2 * Math.sin(PI / n) * rr + k * 37, len[Math.round(t * 40)]]; }, soft ? 4 : 2, nv)); }
  const base = new T.CircleGeometry(r, n, PI / 2); base.rotateX(PI / 2); out.push(base); return join(out);
}
// a pitched roof along x: concave slopes, a ridge that sags in the middle; list of pieces
function gable(roof, wall, len, wid, rise, over_, trim) {
  const h = wid / 2, L = len + over_ * 2, Z = h + over_, ye = rise - rise * Z / h, lift = Math.min(3, L * 0.05), out = [], curve = (s, x) => [mix(rise + 1.4, ye + 1.4, Math.pow(s, 0.82)) + lift * Math.pow(2 * x / L, 2) * (1 - s * 0.55), s * Z], sl = Math.hypot(Z, rise - ye);
  for (const k of [1, -1]) { const top = (s, t, d) => { const x = (s - 0.5) * L * (1 - 0.02 * (1 - t)), [y, z] = curve(1 - t, x); return [x * k, y - d, z * k, x + k * 91, t * sl]; };
    out.push([roof, join([sheet((s, t) => top(s, t, 0), 8, 5), sheet((s, t) => top(s, t, 2), 6, 3, 1), sheet((s, t) => { const a = top(s, 0, 2 - t * 2); return a; }, 8, 1)]), 0]); }
  for (const k of [1, -1]) { const X = k * L / 2, ends = [1, -1].map(j => Array.from({length: 6}, (_, i) => { const [y, z] = curve(i / 5, X); return new T.Vector3(X * 0.995, y - 0.7, z * j); })), w = k * (len / 2 - 0.8), pt = []; for (let i = -6; i <= 6; i++) { const [y] = curve(Math.min(1, Math.abs(i) / 6 * h / Z), w); pt.push([i / 6 * h, Math.max(0.05, y - 1.9)]); } pt[0][1] = pt[12][1] = 0;
    for (const e of ends) out.push([trim, tube(new T.CatmullRomCurve3(e), 1.35, 8), 0]);
    out.push([wall, K.S.slab(pt, 1.6), [w, 0, 0], [0, PI / 2, 0]]); }
  out.push([trim, tube(new T.CatmullRomCurve3([-0.52, -0.25, 0, 0.25, 0.52].map(x => new T.Vector3(x * L, curve(0, x * L)[0] + 0.3, 0))), 1.5, 10), 0]); return out;
}
function tube(c, r, n) { const g = new T.TubeGeometry(c, n, r, 6, false), l = c.getLength(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * 2 * PI * r, u.getX(i) * l); g.userData.uv = 1; return g; }

/* ---------- putting a building together ---------- */
const ROOFS = {roofB: 1, roofG: 1, tentB: 1, slate: 1, hide: 1, hideD: 1, thatch: 1}, WOODS = {timber: 1, timberD: 1, door: 1, bark: 1, barkD: 1};
// a copy of a piece with texture coordinates in world units
function measure(g0, n, fit) {
  if (g0.type === 'ConeGeometry' && ROOFS[n] && g0.parameters.radius >= 8) return spire(g0.parameters.radius, g0.parameters.height, g0.parameters.radialSegments, n);
  if ((n === 'bannerB' || n === 'bannerR') && g0.type === 'BoxGeometry') { const g = drape(g0.parameters.height, g0.parameters.depth); g.userData = {uv: 1}; return g; }
  const d = g0.userData || {}, pr = g0.parameters || {}, box = g0.type === 'BoxGeometry' && [pr.width, pr.height, pr.depth], g = g0.index ? g0.toNonIndexed() : g0.clone(); g.userData = {uv: 1}; if (d.uv || fit) return g;
  const U = g.attributes.uv, p = g.attributes.position; if (d.kind === 'round') { for (let i = 0; i < U.count; i++) { const a = U.getX(i), b = U.getY(i), long = /Tube|Torus/.test(g0.type) || !g0.parameters || g0.parameters.path; long ? U.setXY(i, b * 2 * PI * (g0.type === 'TorusGeometry' ? pr.tube : d.r), a * (g0.type === 'TorusGeometry' ? 2 * PI * d.r : d.h)) : U.setXY(i, a * 2 * PI * d.r, b * d.h); } return g; }
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), e = new T.Vector3(), along = box && WOODS[n] ? box.indexOf(Math.max(...box)) : -1;
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const N = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)], ax = N[1] >= N[0] && N[1] >= N[2] ? 1 : N[0] >= N[2] ? 0 : 2;
    for (let k = 0; k < 3; k++) { e.fromBufferAttribute(p, i + k); const v = [e.x, e.y, e.z]; let s = ax === 1 ? 0 : ax === 0 ? 2 : 0, t = ax === 1 ? 2 : 1; if (along === s) [s, t] = [t, s]; U.setXY(i + k, v[s], v[t]); } }
  return g;
}
const group = (list, pos, rot, scl) => list.map(([n, g, p, r, s, fit]) => { g = measure(g, n, fit); K.place(g, p || 0, r || 0, s || 0); K.place(g, pos || 0, rot || 0, scl || 0); return [n, g, 0, 0, 0, fit]; });
// hanging banners stay out of the painting: they are cloth, and the game lets the wind move them. v = 1 where they hang, 0 at the hem
const CLOTH = {}, isCloth = q => q[0] === 'bannerB' || q[0] === 'bannerR';
function clothMat(n) {
  if (CLOTH[n]) return CLOTH[n]; const w = 128, h = 256, cv = A.canvas(w, h), g = cv.getContext('2d'), im = g.createImageData(w, h), q = {p: [0, 0, 0], w: [1, 0, 0], n: [1, 0, 0], u: 0, v: 0, e: 9, t: 0, c: [0, 0, 0]};
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { q.u = (x + 0.5) / w; q.v = 1 - (y + 0.5) / h; q.p = [0, q.v * 20, q.u * 11]; SKIN[n](q); const i = (y * w + x) * 4; for (let k = 0; k < 3; k++) im.data[i + k] = q.c[k]; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const tx = new T.CanvasTexture(cv); tx.format = T.RGBFormat; const m = new T.MeshLambertMaterial({map: tx, side: T.DoubleSide}); m.name = 'banner'; return CLOTH[n] = m;
}
function drape(h, w) { return sheet((s, t) => [0.4, h / 2 - h * t * (1 - 0.13 * (1 - Math.abs(s * 2 - 1))) - h * 0.02, (0.5 - s) * w, s, 1 - t], 4, 8, 1); }
// o: {size: of the texture}
// data.move: parts that turn in the game leave the painted body as meshes of their own, centred on what they turn around: {at, pick(x, y, z), cog or ring}
function movers(out, body, list) {
  const g = body.geometry, P = g.attributes.position, ix = g.index ? [...g.index.array] : Array.from({length: P.count}, (_, i) => i), left = [], take = list.map(() => []);
  for (let i = 0; i < ix.length; i += 3) { const t = ix.slice(i, i + 3), k = list.findIndex(q => t.every(v => q.pick(P.getX(v), P.getY(v), P.getZ(v)))); (k < 0 ? left : take[k]).push(...t); }
  const some = tri => { const n = new T.BufferGeometry(), map = new Map(), ids = []; for (const v of tri) { if (!map.has(v)) map.set(v, map.size); ids.push(map.get(v)); } for (const [k, a] of Object.entries(g.attributes)) { const d = new Float32Array(map.size * a.itemSize); for (const [v, j] of map) for (let c = 0; c < a.itemSize; c++) d[j * a.itemSize + c] = a.array[v * a.itemSize + c]; n.setAttribute(k, new T.BufferAttribute(d, a.itemSize)); } n.setIndex(ids); return n; };
  list.forEach((q, k) => { if (!take[k].length) throw new Error('nothing to move'); const m = new T.Mesh(some(take[k]).translate(-q.at[0], -q.at[1], -q.at[2]), body.material); m.position.set(...q.at); m.name = 'move' + k; m.userData = q.cog ? {cog: q.cog} : {ring: q.ring}; out.add(m); console.log('moves', k, take[k].length / 3); });
  body.geometry = some(left);
}
function raise(list, data, o) {
  const wind = list.filter(isCloth), all = group(list.filter(q => !isCloth(q))), out = new T.Group(), glow = all.filter(q => q[0] === 'window'), rest = all.filter(q => q[0] !== 'window');
  const m = new T.Mesh(BK.collect(rest.map(q => [q[1], q[0]]), K.place)); m.userData.off = [0, 0]; m.name = 'body'; out.add(m);
  const vec = new T.Vector3(), foc = c => { const P = c.mesh.geometry.attributes.position.array, t = c.tris[0] * 3, ny = vec.set(P[t + 3] - P[t], P[t + 4] - P[t + 1], P[t + 5] - P[t + 2]).cross(new T.Vector3(P[t + 6] - P[t], P[t + 7] - P[t + 1], P[t + 8] - P[t + 2])).normalize().y; return c.uv.size && c.tris.length < 40 && ny < -0.85 ? 0.2 : ny > 0.9 && c.w > 50 && c.h > 40 ? 0.6 : 1; };
  BK.bake(out, {size: o.size, skin: SKIN, focus: foc, gain: 1.13, soft: 0.82, reach: o.reach || 13, cell: o.cell || 2.6}); const info = out.userData.info; if (data && data.move) { movers(out, m, data.move); data = Object.assign({}, data); delete data.move; }
  if (glow.length) { const g = K.merge(glow.map(q => q[1].index ? q[1].toNonIndexed() : q[1])), w = new T.Mesh(g, o.window); w.name = 'window'; out.add(w); }
  if (wind.length) { const w = new T.Mesh(K.merge(group(wind).map(q => q[1].index ? q[1].toNonIndexed() : q[1])), clothMat(wind[0][0])); w.name = 'banner'; out.add(w); }
  out.userData = Object.assign({top: 50, baked: 1}, data); console.log(o.key, o.size, info); return out;
}
root.ValeWalls = {SKIN, spire, gable, group, raise};
})(window);
