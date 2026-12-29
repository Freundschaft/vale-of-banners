// Vale of Banners art kit: heroes with a painted texture of their own (see bake.js). They take the place of the versions in heroes.js.
// Tile names are free here: each hero has its own list of materials. Frame: +x forward, +y up, torso and leg pieces from the hips and hip joints.
(function (root) {
'use strict';
const T = THREE, A = root.ValeArt, K = root.ValeKit, PI = Math.PI, {S} = K, BK = root.ValeBake, {M, ss, fbm, noise, lit, over, hex, mix} = BK;
const {B, C, O, Dm, Kn, Ri, FLAT, FWD, two, twoHorn, on, held, pads, arm, leg} = root.ValeRoster.kit;
const TEAM = ['#2f5da8', '#a3293d'], TRIM = ['#e8bd4c', '#d8cdb0'], done = {};
// builds a hero once, paints it, and hands out copies
function painted(id, def) {
  return () => { if (!done[id]) { const t0 = performance.now(), d = def(), g = K.fine(() => root.ValeRoster.kit.biped(Object.assign({at: {tiles: {bake: 1}}}, d.body()))); BK.bake(g, d); console.log(id, g.userData.info, Math.round(performance.now() - t0) + ' ms'); done[id] = g; }
    const c = done[id].clone(true); c.userData = Object.assign({}, done[id].userData); return c; };
}
/* ---------- sculpting: closed smooth shapes from a grid ---------- */
// fn(t, v) -> [x, y, z, u]: t = -1..1 round the body (0 = front, the seam is at the back), v = 0 top .. 1 bottom
function grid(fn, nu, nv) {
  const P = [], U = [], I = [], w = nu + 1; for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const q = fn(j / nu * 2 - 1, i / nv); P.push(q[0], q[1], q[2]); U.push(q[3] ?? j / nu, 1 - i / nv); }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * w + j; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(U), 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal, sum = (list) => { const v = new T.Vector3(); for (const k of list) v.add(new T.Vector3().fromBufferAttribute(N, k)); v.normalize(); for (const k of list) N.setXYZ(k, v.x, v.y, v.z); };
  for (let i = 0; i <= nv; i++) sum([i * w, i * w + nu]); sum(Array.from({length: w}, (_, j) => j)); sum(Array.from({length: w}, (_, j) => nv * w + j)); return g;
}
// a limb or trunk: rows from top to bottom [y, half depth, half width, shift forward, shift sideways], rounded between the rows and closed
function loft(tile, rows, n, tag) {
  const c = new T.CatmullRomCurve3(rows.map(q => new T.Vector3(q[0], q[1], q[2]))), d = new T.CatmullRomCurve3(rows.map(q => new T.Vector3(q[3] || 0, q[4] || 0, 0))), mid = (rows[0][0] + rows[rows.length - 1][0]) / 2, nv = Math.round(rows.length * (loft.k || 3)) + 2;
  const g = grid((t, v) => { const k = BK.cl((v * nv - 1) / (nv - 2), 0, 1), a = c.getPoint(k), o = d.getPoint(k), e = v <= 0 || v >= 1 ? 0.02 : 1, an = t * PI; return [o.x + Math.cos(an) * a.y * e, a.x - mid, o.y + Math.sin(an) * a.z * e]; }, n || 14, nv);
  return [g, tile, [0, mid, 0], 0, 0, undefined, tag];   // the piece sits at its own middle, so it hangs on the right joint
}
// a cape: fn as in grid, painted outside and lined inside
const capeOf = (fn, nu, nv, lining) => [[grid(fn, nu, nv), 'cape', [0, 0, 0]], [grid((t, v) => { const q = fn(-t, v); return [q[0] + 0.12, q[1], q[2] * 0.985, (t + 1) / 2]; }, nu, nv), lining || 'lining', [0, 0, 0]]];
const G = (a, s) => Math.exp(-a * a / (s * s));
// a head in one piece. shape(p, d) moves a point of the unit head; the grid is finest in the face
function skull(tile, x, y, r, shape, nu, nv) {
  return [grid((t, v) => { const a = PI * (0.5 * t + 0.5 * t * t * t), f = PI * v, s = Math.sin(f), d = [Math.cos(a) * s, Math.cos(f), Math.sin(a) * s], p = d.slice(); shape(p, d); return [p[0] * r, p[1] * r, p[2] * r, 0.5 + a / (2 * PI)]; }, nu || 40, nv || 32), tile, [x, y, 0]];
}
// eyes with lids: the iris is cut by the upper lid, the white is never quite white. Z, Y in head units
function eyePaint(q, Y, Z0, o) {
  const Z = Math.abs(Z0), ex = (Z - o.z) / o.w, ey = (Y - o.y - (Z - o.z) * (o.tilt || 0)) / o.h; if (Math.abs(ex) > 1.7 || Math.abs(ey) > 4) return 0;
  const b = Math.max(0, 1 - ex * ex), top = b * (o.open || 0.9), bot = -b * 0.75; over(q, o.shadow, ss(2.6, 0.8, Math.hypot(ex * 1.1, (ey - 0.5) / 1.5)) * 0.4);
  if (Math.abs(ex) < 1 && ey < top && ey > bot) { lit(q, o.white, 1 - 0.3 * ss(0, 1, ey)); const ir = Math.hypot((Z0 - Math.sign(Z0) * (o.z - 0.01) - (o.look || 0)) / o.iris, (Y - o.y) / o.iris); if (ir < 1) { lit(q, o.col, 1.15 - 0.55 * ss(0.4, 1, ir) - 0.25 * ss(0, 1, ey)); if (ir < 0.46) lit(q, [24, 18, 20], 1); } if (Math.hypot(Z0 - Math.sign(Z0) * o.z + 0.028, Y - o.y - 0.03) < 0.02) lit(q, [240, 238, 232], 1); return -0.02; }
  const lid = Math.abs(ey - top) * o.h; if (Math.abs(ex) < 1.12 && ey > -0.3 && lid < o.line) { over(q, o.lash, 0.9); return 0.02; } if (Math.abs(ex) < 1 && ey < 0 && Math.abs(ey - bot) * o.h < 0.014) over(q, o.shadow, 0.55); if (Math.abs(ex) < 1 && Math.abs(ey - top - 0.75) * o.h < 0.014) over(q, o.shadow, 0.5); return 0;
}
// a hand closed round a shaft that runs forward: a palm, four fingers and a thumb. s = size, k = side the thumb is on
const fist = (t, s, k, y) => [[O(1), t, [-0.05 * s, y + 0.62 * s, k * 0.25 * s], 0, [1.05 * s, 0.95 * s, 0.72 * s]], ...[-0.72, -0.24, 0.24, 0.7].map((x, i) => [new T.TorusGeometry(0.66 * s, 0.27 * s, 7, 12, PI * 1.25), t, [x * s, y + (i % 3 ? 0 : 0.06) * s, 0], [k > 0 ? -0.6 : 0.6 + PI, PI / 2 * k, 0]]), [S.horn([[0, 0, 0], [0.55 * s, -0.15 * s, -k * 0.35 * s], [0.95 * s, -0.75 * s, -k * 0.2 * s]], 0.32 * s), t, [0.2 * s, y + 0.75 * s, -k * 0.45 * s]]];
// an open hand, fingers a little curled
const palm = (t, s, k, y) => [[O(1), t, [0, y, 0], 0, [0.95 * s, 1.05 * s, 0.6 * s]], ...[-0.66, -0.22, 0.22, 0.64].map((x, i) => [S.horn([[0, 0, 0], [0.05, -0.9 * s, -k * 0.05 * s], [0.25 * s, -(1.6 - Math.abs(i - 1.6) * 0.18) * s, -k * 0.55 * s]], 0.31 * s), t, [x * s, y - 0.6 * s, 0]]), [S.horn([[0, 0, 0], [0.65 * s, -0.5 * s, -k * 0.2 * s], [0.75 * s, -1.2 * s, -k * 0.5 * s]], 0.33 * s), t, [0.55 * s, y + 0.25 * s, -k * 0.2 * s]]];
const near = (p, x, y, z, r) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) / r;
const lathe = (pts, n) => S.lathe(pts, n || 16);
// the sun and the thorn, as shapes: how deep inside is the point (y, z)
const sunAt = (y, z, r) => { const d = Math.hypot(y, z) / r, a = Math.atan2(z, y); return Math.max(ss(0.52, 0.46, d), ss(0.0, 0.1, Math.cos(a * 12) * 0.5 + 0.5 - ss(0.5, 1.05, d)) * ss(1.02, 0.96, d) * ss(0.55, 0.6, d)); };
const thornAt = (y, z, r) => { const d = Math.hypot(y, z) / r, a = Math.atan2(z, y), k = Math.abs(((a / (PI / 3)) % 1 + 1) % 1 - 0.5) * 2; return ss(-0.03, 0.03, mix(0.36, 1, Math.pow(k, 1.5)) - d); };
const emblem = (q, y, z, r) => { const g = q.t ? thornAt(y, z, r) : sunAt(y, z, r); if (g > 0) { over(q, hex(q.t ? '#efe4c8' : '#f3c54e'), g * 0.95); } return g * 0.1; };

/* ================= Tamsin: a young knight in blued plate, red hair in a long tail ================= */
const tamsin = () => {
  const HX = 1.5, HY = 15.3;   // the middle of her head
  const HR = 2.25, SH = [150, 84, 66];
  // oval skull, soft jaw, straight nose, full lips; the left corner of the mouth sits a touch higher
  const shape = (p, d) => { const low = ss(0.05, -1, d[1]), f = ss(0.25, 0.85, d[0]); p[1] *= 1.12; p[2] *= 0.85 * (1 - 0.4 * low); p[0] *= p[0] > 0 ? 1 - 0.14 * low : 1 - 0.42 * low; const Y = p[1], Z = Math.abs(p[2]);
    p[0] += f * (-0.085 * G(Y - 0.05, 0.13) * G(Z - 0.33, 0.17) + 0.035 * G(Y - 0.24, 0.08) * G(Z - 0.34, 0.22) + 0.19 * G(p[2], 0.09) * ss(0.2, -0.2, Y) * ss(-0.36, -0.25, Y) + 0.045 * G(Y + 0.2, 0.17) * G(Z - 0.42, 0.16) + 0.06 * G(Y + 0.53, 0.09) * G(Z, 0.2) - 0.03 * G(Y + 0.68, 0.06) * G(Z, 0.16) + 0.08 * G(Y + 0.92, 0.16) * G(Z, 0.2)); };
  const EYE = {y: 0.04, z: 0.335, w: 0.165, h: 0.088, tilt: 0.12, open: 0.85, iris: 0.083, white: [232, 216, 202], col: [92, 128, 84], lash: [84, 44, 34], line: 0.021, shadow: SH, look: 0.012};
  const face = (q, o) => { if (q.p[0] < HX + 0.5) return 0; const Y = (q.p[1] - HY) / HR, Z0 = q.p[2] / HR, Z = Math.abs(Z0); let h = 0;
    over(q, [232, 138, 116], G(Y + 0.24, 0.17) * G(Z - 0.45, 0.17) * 0.42); over(q, [226, 140, 118], G(Y + 0.24, 0.09) * G(Z, 0.09) * 0.3); over(q, SH, G(Y + 0.36, 0.035) * G(Z, 0.1) * 0.5); over(q, o.li, G(Z, 0.035) * ss(-0.25, -0.1, Y) * ss(0.2, 0.05, Y) * 0.4);
    const br = Y - 0.25 - 0.045 * Math.sin((Z - 0.16) * 7) - (Z0 > 0 ? 0.014 : 0), bw = 0.036 * ss(0.56, 0.3, Z); if (Z > 0.14 && Z < 0.55) { over(q, [150, 70, 40], ss(bw, bw * 0.4, Math.abs(br)) * 0.85); h += 0.02 * ss(bw, 0, Math.abs(br)); }
    h += eyePaint(q, Y, Z0, EYE);
    const my = Y + 0.525 - Z * Z * 0.5 - Z0 * 0.05, m = 1 - (Z / 0.2) ** 2; if (m > 0) { const up = 0.052 * Math.sqrt(m) * (1 - 0.25 * G(Z, 0.035)), dn = 0.066 * Math.sqrt(m); if (my < up && my > -dn) { over(q, my > 0 ? [186, 84, 78] : [206, 104, 94], 0.85); if (my < -0.02) over(q, o.li, G(Z, 0.07) * G(my + 0.035, 0.016) * 0.4); } if (Math.abs(my) < 0.011) over(q, [122, 50, 48], 0.85); } over(q, SH, G(Y + 0.66, 0.03) * G(Z, 0.1) * 0.35);
    return h; };
  // engraving on the cuirass: a keel, a gold line under the neck, a sun on the breast, bands at the waist
  const cuirass = (q, o) => { const [x, y, z] = q.p; let h = 0; if (x > 0) { const s = sunAt(y - 9.2, z, 1.55), k = ss(0.16, 0.04, Math.abs(z)) * ss(7.6, 7, y); if (s > 0) { lit(q, hex('#efc050'), 0.82 + 0.35 * o.f); h += 0.12 * s; } over(q, o.li, k * 0.5); h += k * 0.1; const vine = Math.abs(Math.abs(z) - 2.55 - Math.sin(y * 1.5) * 0.35); if (y > 6 && y < 11 && vine < 0.13) { over(q, hex('#e0b048'), 0.85); h += 0.05; } }
    for (const b of [2.2, 3.35, 4.5]) { const d = Math.abs(y - b); if (d < 0.14) { over(q, o.dk, 0.7); h -= 0.12; } else if (y - b > 0 && y - b < 0.4) over(q, o.li, 0.35); }
    if (Math.abs(y - 11.35) < 0.22) { lit(q, hex('#e6b648'), 0.8 + o.f * 0.4); h += 0.07; } return h; };
  const rivets = (gap, at) => (q, o) => { const a = Math.atan2(q.p[2] - (q.p[2] > 0 ? at : -at), q.p[0]) / gap, d = Math.hypot((a - Math.round(a)) * gap * 3.2, q.e - 0.95); if (d < 0.24) { over(q, hex('#f0c860'), 0.95); return 0.14 * ss(0.24, 0.1, d); } if (d < 0.36) over(q, o.dk, 0.6); return 0; };
  return {size: 1024, team: ['cape', 'tab', 'shield', 'ribbon'], focus: c => c.tile === 'face' ? 2.6 : c.tile === 'hair' ? 1.15 : c.tile === 'sole' ? 0.3 : c.tile === 'cape' ? 0.75 : 1,
    skin: {
      face: M.skin('#fbcfae', {flush: 0.12, rough: 0.07, bump: 0.01, shade: 0.45, more: face}), skin: M.skin('#f0c3a0', {flush: 0.2}), hair: M.fur('#b23c17', {fine: 0.8, sheen: 0.55, shine: 0.45}),
      cuirass: M.metal('#5f83b4', {more: cuirass}), plate: M.metal('#5f83b4', {border: 0.42, rim: '#e8bd4c'}), pad: M.metal('#5f83b4', {border: 0.5, rim: '#e8bd4c', more: rivets(0.62, 6.1)}), steel: M.metal('#a4adb8'), gold: M.metal('#dfa93a'),
      mail: M.mail('#a4adba'), cloth: M.cloth('#39405a', {folds: 5}), strap: M.leather('#7a4c2c'), glove: M.leather('#6b4028', {stitch: 0}), boot: M.metal('#5f83b4', {border: 0.35, rim: '#e8bd4c'}), sole: M.plain('#3a281c'), blade: M.blade('#97a2b2'),
      cape: M.cloth(TEAM, {flat: 1, trim: TRIM, band: 1, depth: 0.7, more: q => emblem(q, q.p[1] - 4.6, q.p[2], 2.7)}), tab: M.cloth(TEAM, {flat: 1, trim: TRIM, band: 0.55, depth: 0.25, more: q => emblem(q, q.p[1] + 4.6, q.p[2], 1.25)}), ribbon: M.cloth(TEAM, {folds: 3}),
      lining: M.cloth('#4a3a34', {flat: 1, depth: 0.5}), shield: M.cloth(TEAM, {flat: 1, depth: 0.05, more: q => { const y = q.p[1] + 8.6, z = q.p[0] - 0.4, r = Math.hypot(y, z), dv = ss(0.14, 0.04, Math.abs(Math.abs(y) - Math.abs(z))) * ss(4.3, 4.6, r); over(q, hex(TRIM[q.t]), dv * 0.8); if (Math.abs(r - 4.45) < 0.16) over(q, hex(TRIM[q.t]), 0.9); const sc = ss(0.84, 0.9, noise(q.p[1] * 1.2 + q.p[0] * 4, q.p[0] * 1.1 - q.p[1] * 2, 4)); over(q, [226, 226, 230], sc * 0.5); return dv * 0.08 - sc * 0.05 + emblem(q, y, z, 3.9); }}),
    },
    body: () => ({top: 26, lean: 0.1, crouch: 0.26, legs: 1.1, arms: 1.0, sw: 5.3, sh: 9.9, legZ: 2.2, neck: [0.7, 12.6],
      cape: [11.9, 17, capeOf((t, v) => { const an = PI + t * (1.02 + 0.12 * v) - 0.2 * v, w = 4.7 + v * 3.2, f = 0.35 * v * Math.sin(t * 9 + v * 2); return [Math.cos(an) * (w * 0.6 + f) - 0.5 - v * 1.1, 11.9 - 17 * v - (t > 0 ? t * v * 1.4 : 0), Math.sin(an) * (w + f) * 1.02 - v * 0.7, (t + 1) / 2]; }, 26, 14)],
      shield: [0.2, 0, 0.45, -0.95, 1.3],
      // weight on the right leg, shield arm half raised, sword held low and outward, chin turned
      pose: {hips: [0.07, 0.16, 0], torso: [-0.1, -0.3, 0.03], head: [0.07, 0.22, -0.03], armL: [0.16, 0.25, 0.42], armR: [-0.2, -0.1, -0.3], foreL: [0.1, -0.75, 0.5], foreR: [0.1, -0.4, -0.62], legL: [0.12, -0.35, 0.16], legR: [-0.1, 0.12, -0.06]},
      torso: [
        loft('cuirass', [[12.2, 1.7, 2.4, 0.2], [11.3, 2.7, 3.9, 0.2], [10, 3.45, 4.35, 0.4], [8.7, 3.8, 4.15, 0.75], [7.3, 3.1, 3.55, 0.6], [5.6, 2.35, 2.85, 0.2], [4.2, 2.15, 2.7, 0], [2.6, 2.5, 3.2, 0], [1, 3.1, 3.95, 0]], 22),
        [Ri(3.05, 0.45), 'strap', [0, 2.7, 0], [PI / 2, 0.06, 0], [0.84, 1.08, 1]], [Ri(3.35, 0.36), 'strap', [0, 1.6, 0], [PI / 2, -0.2, 0], [0.86, 1.1, 1]], [B(0.8, 1.6, 1.7), 'gold', [2.65, 2.75, 0.2]],
        // a pouch on one hip, a dagger on the other
        [B(1.5, 2.3, 2.1), 'strap', [1.2, 0.2, 4], [0.1, 0.3, 0], 0, undefined, 'hips'], [B(0.5, 1, 2.2), 'strap', [2, 1, 4], [0.1, 0.3, 0], 0, undefined, 'hips'], [Kn(0.62, 5.4, 6), 'strap', [0.6, -1.6, -4.5], [PI + 0.15, 0, 0.5], 0, undefined, 'hips'], [C(0.35, 0.35, 2), 'gold', [-1.1, 1.6, -4.4], [0.15, 0, 0.5], 0, undefined, 'hips'],
        loft('skin', [[14, 1, 1], [13, 1.05, 1.1], [11.9, 1.4, 1.7]], 12, 'torso'), [new T.TorusGeometry(1.75, 0.45, 8, 18), 'gold', [0.35, 12.1, 0], [PI / 2, 0.12, 0], [0.95, 1.1, 1]],
        // the shield shoulder carries the big plates, the sword shoulder one light cap so the arm stays free
        [Dm(2.75), 'pad', [0.2, 10.5, -5.4], [-0.26, 0, 0], [1.12, 0.85, 1]], [Dm(2.35), 'pad', [0.2, 9.3, -6.05], [-0.45, 0, 0], [1.1, 0.85, 1]], [Dm(2), 'pad', [0.2, 8.1, -6.45], [-0.62, 0, 0], [1.1, 0.85, 1]],
        [Dm(2.05), 'pad', [0.15, 10.5, 5.3], [0.35, 0, 0], [1.05, 0.8, 1]], [Ri(3.9, 0.33), 'strap', [0.4, 8.2, 0.4], [PI / 2 - 0.85, 0, 0], [0.98, 1.16, 1]],
        ...on('hips', [loft('mail', [[1.4, 3, 3.7], [-0.4, 3.6, 4.1], [-2.6, 4, 4.5], [-4.8, 4.3, 4.8]], 20), [S.slab([[-2.3, 1.2], [2.3, 1.2], [2.6, -1.4], [0, -4.2], [-2.6, -1.4]], 0.5, 0.12), 'plate', [0.5, 0, -4.2], [0.2, 0, 0]],
          [B(0.4, 9.4, 3.5), 'tab', [4, -3.4, -0.4], [0.05, 0, 0.16]], [B(0.4, 9, 3.7), 'tab', [-4, -3.3, 0], [0, 0, -0.16]]]),
        // the cape is slung from the shield shoulder and falls to one side
        [O(0.85), 'gold', [1.7, 11.5, -3.3]], [O(0.62), 'gold', [1.3, 11.7, 3.1]],
        ...on('head', [skull('face', HX, HY, HR, shape), ...two(() => O(0.46), 'skin', [HX - 0.15, HY - 0.1, 1.9], 0, [0.6, 1.1, 0.4]),
          // hair parted on one side: a grooved crown, a sweep over the brow, loose strands, a thick braid over the shoulder
          [grid((t, v) => { const a = t * PI, f = v * 2.35, s = Math.sin(f), front = ss(0.1, 0.9, Math.cos(a) * s), d = 1.17 + 0.03 * Math.sin(a * 11 + f * 3) + 0.02 * Math.sin(a * 23), cut = front * ss(0.62, 0.35, Math.cos(f)) * 0.42; return [(Math.cos(a) * s * (d - cut) - 0.1) * HR, (Math.cos(f) * (d + 0.06) + 0.02) * HR, Math.sin(a) * s * (d - cut * 0.3) * 0.9 * HR]; }, 36, 18), 'hair', [HX, HY, 0]],
          ...[[[0.3, 2.35, -0.7], [1.75, 2.15, 0.5], [1.9, 1.1, 1.65], [0.9, -0.5, 2.15], [0.7, -2.4, 2.25], 0.72], [[0.2, 2.4, -0.7], [1.7, 1.9, -1.35], [1.05, 0.6, -2], [0.45, -0.9, -2.05], [0.75, -1.9, -2], 0.55], [[0.5, 2.5, -0.5], [2.05, 1.95, 0.05], [2.2, 1.3, 0.85], [1.75, 0.7, 1.5], [1.2, 0.2, 1.9], 0.42], [[-1, 2.2, 1], [-1.4, 0.8, 2.1], [-1, -1, 2.2], [-0.5, -2.7, 2.4], [-0.9, -3.8, 2.3], 0.5], [[-1.6, 1.6, -1], [-2, 0, -1.8], [-1.7, -1.8, -1.7], [-1.9, -3.2, -1.3], [-1.5, -4, -1.6], 0.6]].map(l => [S.horn(l.slice(0, 5), l[5]), 'hair', [HX, HY, 0]]),
          ...Array.from({length: 16}, (_, i) => { const k = i / 15, w = 0.98 - k * 0.32; return [O(1), 'hair', [HX - 2.1 + 2.9 * ss(0, 0.45, k) + (i % 2 ? 0.16 : -0.16), HY - 0.9 - k * 9.2, 1.5 + 1.9 * ss(0, 0.4, k) + (i % 2 ? 0.22 : -0.22)], [i % 2 ? 0.5 : -0.5, 0, 0.1], [0.82 * w, 0.86 * w, 0.92 * w]]; }), [Ri(0.5, 0.2), 'gold', [HX + 0.8, HY - 9.9, 3.4], FLAT], [Kn(0.62, 1.7, 7), 'hair', [HX + 0.85, HY - 10.8, 3.4], [PI, 0, 0]], [S.slab([[0, 0], [-0.9, -2.8], [-0.1, -2.4], [0.5, -3]], 0.2), 'ribbon', [HX + 1.1, HY - 9.7, 3.6], [0.1, 0.5, 0]],
          [new T.TorusGeometry(2.42, 0.13, 7, 28), 'gold', [HX - 0.12, HY + 1.05, 0], [PI / 2, 0, 0.14], [1, 0.92, 1]], [S.slab([[-0.3, 0], [0, 0.6], [0.3, 0], [0, -0.55]], 0.25, 0.06), 'gold', [HX + 2.25, HY + 1.35, 0], [0, PI / 2, 0]]]),
      ],
      armL: [loft('mail', [[0.7, 1.15, 1.15], [-0.7, 1.5, 1.45], [-2.4, 1.38, 1.3, 0.12], [-4.2, 1.12, 1.1, 0.05], [-5.6, 1.1, 1.1, -0.1]]), [O(1.25), 'plate', [-0.25, -5.35, 0]], loft('plate', [[-5.4, 1.15, 1.15], [-6.8, 1.45, 1.35, 0.08], [-8.6, 1.15, 1.1, 0.12], [-10.3, 1.15, 1.05, 0.1]]), ...fist('glove', 1, -1, -11.4),
        // the shield is strapped along the outside of the forearm; the arm holds it in front (shield: shoulder x, y, z, forearm turned in, elbow)
        [C(6, 6, 0.7, 14), 'shield', [0.4, -8.6, -2.3], [PI / 2, 0, 0]], [new T.TorusGeometry(6, 0.5, 7, 28), 'gold', [0.4, -8.6, -2.3]], [Dm(1.35), 'gold', [0.4, -8.6, -2.6], [-PI / 2, 0, 0]]],
      armR: [loft('mail', [[0.7, 1.15, 1.15], [-0.7, 1.45, 1.4], [-2.4, 1.32, 1.25, 0.12], [-4.2, 1.1, 1.05, 0.05], [-5.6, 1.05, 1.05, -0.1]]), [O(1.2), 'glove', [-0.2, -5.3, 0]], loft('glove', [[-5.5, 1.1, 1.1], [-6.9, 1.35, 1.25, 0.08], [-8.8, 1.08, 1, 0.14], [-10.4, 1.2, 1.1, 0.1]]), [S.slab([[-0.9, 1.7], [0.9, 1.7], [0.7, -1.8], [-0.7, -1.8]], 0.3, 0.1), 'plate', [0.12, -8, 1.02], [0.06, 0, 0]], ...fist('glove', 1, 1, -11.5),
        [C(0.45, 0.45, 4.4), 'strap', [0.2, -11.5, 0], FWD], [O(0.85), 'gold', [-2.5, -11.5, 0]], [S.slab([[-0.6, -3.2], [0.5, -2.8], [0.8, 0], [0.5, 2.8], [-0.6, 3.2], [-0.3, 0]], 1, 0.12), 'gold', [2.7, -11.5, 0], [PI / 2, 0, 0]], [S.slab([[0, -1.2], [3, -0.95], [17, -1.05], [21, 0], [17, 1.05], [3, 0.95], [0, 1.2]], 0.3, 0.2), 'blade', [3.1, -11.5, 0]]],
      leg: [loft('cloth', [[0.4, 2.05, 1.95], [-1.4, 2.1, 2, 0.12], [-3.6, 1.7, 1.6, 0.15], [-5.7, 1.35, 1.3, 0]]), [O(1.45), 'plate', [0.45, -5.55, 0], 0, [1, 0.95, 0.95]], loft('plate', [[-5.7, 1.35, 1.3, 0.05], [-7.2, 1.68, 1.5, -0.22], [-9, 1.18, 1.1, -0.05], [-10.3, 1.15, 1.1, 0.05]]), [grid((t, v) => { const a = t * PI, f = v * PI, s = Math.sin(f), x = Math.cos(a) * s; return [x * (x > 0 ? 3.3 : 1.35) + 0.2, Math.max(-0.75, Math.cos(f) * (x > 0 ? 1.15 - x * 0.35 : 1.15)), Math.sin(a) * s * 1.35 * (1 - 0.25 * ss(0.4, 1, x))]; }, 18, 12), 'boot', [0, -10.95, 0]], [O(1), 'sole', [1.05, -11.72, 0], 0, [2.4, 0.24, 1.2]]],
    })};
};

/* ================= Varka: an old war leader of the orcs, scarred, painted for battle ================= */
const varka = () => {
  const PAINT = [216, 206, 186], scar = (p, a, b, w) => { const x = b.map((v, i) => v - a[i]), t = BK.cl(x.reduce((s, v, i) => s + v * (p[i] - a[i]), 0) / x.reduce((s, v) => s + v * v, 0), 0, 1); return ss(w, w * 0.3, Math.hypot(...a.map((v, i) => p[i] - v - x[i] * t))); };
  const HX = 3.6, HY = 14.4;
  const muscle = (q, o) => { const [x, y, z0] = q.p, z = Math.abs(z0); let h = 0;
    if (q.limb === 'torsoMesh') { if (x > 0) { // breast, ribs, belly
        const mid = ss(0.35, 0.05, z) * ss(1.5, 3, y); h -= mid * 0.3; over(q, o.dk, mid * 0.35); for (const b of [3, 4.9, 6.8]) { const d = ss(0.4, 0.08, Math.abs(y - b - z * 0.12)) * ss(3.1, 2.2, z); h -= d * 0.32; over(q, o.dk, d * 0.4); }
        for (const b of [0, 1, 2]) { const d = ss(0.3, 0.05, Math.abs(y - 4.6 - b * 1.3 + (z - 3) * 0.5)) * ss(3, 3.6, z); h -= d * 0.2; over(q, o.dk, d * 0.25); }
        const s = Math.max(scar(q.p, [5, 6.4, -3.2], [5, 3.2, 0.8], 0.24), scar(q.p, [5, 11, 3.8], [5.4, 8.6, 2], 0.2)); over(q, [186, 128, 104], s * 0.9); h += s * 0.08; }
      else { const d = ss(0.4, 0.05, z); h -= d * 0.3; over(q, o.dk, d * 0.4); } }
    else if (/^(arm|fore)/.test(q.limb)) { const v = Math.sin(y * 1.1 + 1) * 0.12; h += v; const n1 = noise(x * 1.2, y * 0.45, z0 * 1.2), vein = ss(0.03, 0, Math.abs(n1 - 0.5)); h += vein * 0.1; over(q, o.li, vein * 0.18);
      const zig = Math.abs(((Math.atan2(z0, x) * 1.6) % 1 + 1) % 1 - 0.5) * 1.1; for (const b of [-2.9, -4.1]) if (Math.abs(y - b - zig) < 0.23 && fbm(q.p, 2.2, 2) > 0.36) over(q, PAINT, 0.88); }
    return h; };
  const HR = 3.05, SH = [44, 62, 26];
  // low skull running into one heavy brow, small deep eyes, a broad flat nose, a jaw wider than the head with the lower lip pushed out
  const shape = (p, d) => { const f = ss(0.1, 0.8, d[0]), low = ss(0, -0.8, d[1]); p[1] *= d[1] > 0 ? 0.92 : 1; p[2] *= 0.92 + 0.16 * low * (d[1] > -0.85 ? 1 : 0.8); if (p[0] < 0) p[0] *= 1 - 0.25 * low; const Y = p[1], Z = Math.abs(p[2]);
    p[0] += f * (0.27 * G(Y - 0.3 - 0.06 * Z, 0.13) * G(Z, 0.75) - 0.15 * G(Y - 0.06, 0.12) * G(Z - 0.37, 0.2) + 0.25 * G(Y + 0.14, 0.13) * G(Z, 0.21) + 0.1 * G(Y + 0.2, 0.1) * G(Z - 0.2, 0.1) + 0.08 * G(Y + 0.1, 0.16) * G(Z - 0.6, 0.18) + 0.3 * G(Y + 0.56, 0.19) * G(Z, 0.62) + 0.06 * G(Y + 0.47, 0.06) * G(Z, 0.42) - 0.07 * G(Y + 0.385, 0.045) * G(Z, 0.5)); p[2] += Math.sign(p[2]) * 0.08 * G(Y + 0.5, 0.25) * ss(-0.3, 0.4, d[0]); };
  const EYE = {y: 0.055, z: 0.37, w: 0.13, h: 0.062, tilt: 0.3, open: 0.6, iris: 0.066, white: [206, 176, 108], col: [176, 92, 26], lash: [38, 42, 20], line: 0.026, shadow: SH};
  const head = (q, o) => { const [x, y, z0] = q.p, Y = (y - HY) / HR, Z0 = z0 / HR, Z = Math.abs(Z0); let h = muscle(q, o);
    if (x > HX + 0.4) { over(q, SH, G(Y - 0.16, 0.06) * G(Z - 0.36, 0.26) * 0.55); for (const k of [0.5, 0.62]) { const w = G(Y - k - 0.03 * Math.cos(Z * 5), 0.018) * ss(0.7, 0.4, Z); h -= w * 0.12; over(q, o.dk, w * 0.45); } const fr = G(Z - 0.035, 0.018) * ss(0.2, 0.3, Y) * ss(0.45, 0.38, Y); h -= fr * 0.1; over(q, o.dk, fr * 0.5);
      over(q, [142, 104, 66], (G(Y + 0.17, 0.12) * G(Z, 0.2) + G(Y + 0.46, 0.05) * G(Z, 0.4)) * 0.5); over(q, [40, 34, 22], G(Y + 0.245, 0.03) * G(Z - 0.1, 0.045) * 0.9); const cr = G(Z - 0.36 - (0.1 - Y) * 0.35, 0.03) * ss(-0.4, -0.25, Y) * ss(0, -0.08, Y); h -= cr * 0.15; over(q, o.dk, cr * 0.45);
      const m = Math.abs(Y + 0.385 + Z * Z * 0.12); if (Z < 0.55) over(q, [66, 30, 24], ss(0.035, 0.012, m) * 0.95);
      h += eyePaint(q, Y, Z0, EYE);
      if (z0 > 0 && Y > -0.42 && Y < 0.5 && Math.abs(Z - 0.4 - (0.1 - Y) * 0.08) < 0.11 && fbm(q.p, 1.7, 2) > 0.38 && !(Math.abs(Y - 0.055) < 0.07)) over(q, PAINT, 0.75); }   // war paint over one eye only
    const sc = scar(q.p, [HX + 2.6, HY + 2, -0.5], [HX + 3, HY - 1.6, -2.1], 0.17); over(q, [168, 142, 104], sc * 0.85); return h + sc * 0.07; };
  const wraps = (q, o) => { const w = ((q.p[1] * 0.95 + Math.atan2(q.p[2], q.p[0]) * 0.16) % 1 + 1) % 1; const d = ss(0.14, 0.02, Math.min(w, 1 - w)); over(q, o.dk, d * 0.7); return -d * 0.2 + w * 0.12; };
  return {size: 1024, team: ['cape', 'tab'], focus: c => c.tile === 'head' || c.tile === 'eye' ? 1.8 : c.tile === 'sole' ? 0.3 : c.tile === 'cape' ? 0.7 : 1,
    skin: {
      skin: M.skin('#6d9a3c', {rough: 0.3, bump: 0.12, red: '#7f9038', flush: 0.3, more: muscle}), head: M.skin('#74a23f', {rough: 0.3, bump: 0.1, red: '#7f9038', flush: 0.25, shade: 0.6, more: head}), dark: M.skin('#4f7230', {rough: 0.3, bump: 0.14, flush: 0.2}), mouth: M.plain('#4e1f1a'), nail: M.bone('#5a4a3a'),
      eye: q => { lit(q, [255, 206, 50], 1.05); const d = Math.hypot(q.p[1] - HY - 0.38, (Math.abs(q.p[2]) - 1.36) * 1.1); if (d < 0.2) lit(q, [30, 10, 6], 1); else over(q, [214, 92, 20], ss(0.24, 0.5, d) * 0.7); return 0; },
      hair: M.fur('#2b211e', {fine: 0.8, sheen: 0.3}), fur: M.fur('#5b4433', {fine: 0.75}), pale: M.fur('#c4b08a', {fine: 0.75}), bone: M.bone('#e2d4b0'), skull: M.bone('#d8c79c'), iron: M.metal('#7f858e', {border: 0.35, more: q => { const r = ss(0.55, 0.75, fbm(q.p, 0.7, 3)); over(q, [128, 72, 38], r * 0.6); return r * 0.05; }}), gold: M.metal('#cf9a34'),
      strap: M.leather('#7a4a29'), wrap: M.leather('#8a6238', {stitch: 0, more: wraps}), hide: M.leather('#5e4430', {stitch: 0}), wood: M.wood('#80572f'), sole: M.plain('#33251b'),
      blade: (() => { const b = M.blade('#939aa3'); return q => { const h = b(q), r = ss(0.56, 0.78, fbm(q.p, 0.5, 3)) * ss(0.8, 1.6, q.e); over(q, [120, 70, 42], r * 0.5); const g = ss(0.16, 0.05, Math.abs(q.e - 2.1)); over(q, [52, 48, 50], g * 0.7); return h - g * 0.14; }; })(),
      lining: M.leather('#4a3526', {stitch: 0}), cape: M.cloth(TEAM, {flat: 1, trim: ['#8a6a3a', '#4a3a30'], band: 0.9, depth: 0.75, more: q => { const f = ss(0.7, 0.8, fbm(q.p, 0.6, 3)); over(q, [58, 44, 38], f * 0.5); return emblem(q, q.p[1] - 5.2, q.p[2], 3); }}), tab: M.cloth(TEAM, {flat: 1, trim: ['#8a6a3a', '#4a3a30'], band: 0.6, depth: 0.3, more: q => emblem(q, q.p[1] + 2.4, q.p[2], 1.5)}),
    },
    body: () => { const x = HX, y = HY;
      const upper = [loft('skin', [[1.6, 1.7, 1.8, -0.2], [0, 2.75, 2.65], [-1.8, 2.75, 2.45, 0.25], [-3.6, 2.2, 2, 0.3], [-5.6, 1.75, 1.75, -0.1]], 16), [O(1.75), 'skin', [-0.25, -5.35, 0]]], lower = k => loft('skin', [[-5.2, 1.8, 1.8], [-6.7, 2.45, 2.3, 0.1, k * 0.15], [-8.4, 2.15, 2, 0.2, k * 0.1], [-10.6, 1.5, 1.45, 0.15]], 16);
      return {top: 27, size: 1.06, lean: 0.5, crouch: 0.62, legs: 0.94, arms: 1.1, sw: 8.6, sh: 10.4, legZ: 3.3, neck: [2.4, 12.4],
        cape: [12.2, 13.5, capeOf((t, v) => { const an = PI + t * 1.12 + 0.12 * v, w = 6.2 + v * 2.4, f = 0.45 * v * Math.sin(t * 8 + 1), rag = v > 0.99 ? 0.9 * Math.sin(t * 17) + 0.6 * Math.sin(t * 29) : 0; return [Math.cos(an) * (w * 0.64 + f) - 1 - v * 0.9, 12.2 - 13.5 * v + rag + t * v * 0.9, Math.sin(an) * (w + f) * 1.15, (t + 1) / 2]; }, 40, 12)],
        // a heavy slouch: hip out, one shoulder dropped, the free hand half open, head pushed forward and cocked
        pose: {hips: [-0.08, -0.2, 0], torso: [0.13, 0.32, 0.02], head: [-0.13, -0.2, 0.04], armL: [0.12, 0.2, -0.22], armR: [-0.12, -0.2, 0.05], foreL: [0.15, -0.35, 0.3], foreR: [0, -0.4, -0.75], legL: [0.12, -0.3, 0.1], legR: [-0.12, 0.4, -0.12]},
        torso: [loft('skin', [[13.4, 2.2, 3], [12, 4.4, 6.2, -0.2], [10.2, 5.4, 7.7, 0.1], [8.2, 5.2, 7.2, 0.3], [5.8, 4.5, 5.8, 0.45], [3.4, 4.2, 5.2, 0.6], [1.4, 4, 4.9, 0.3], [-0.4, 3.8, 4.7, 0]], 24), ...two(() => O(2.9), 'skin', [3.2, 9.7, 2.7], [0, 0, -0.15], [0.75, 0.82, 1.08]), ...two(() => O(3), 'skin', [-1.6, 11.8, 3.6], 0, [1, 0.8, 1.2]),
          [Ri(4.5, 0.95), 'strap', [0.2, 1.2, 0], [PI / 2, 0.08, 0], [0.92, 1.14, 1]], [O(1.55), 'skull', [4.6, 1.3, -0.8], [0.15, 0, 0], [0.7, 1.1, 1]], ...[-0.55, 0.55].map(z => [O(0.42), 'mouth', [5.5, 1.55, z - 0.8]]),
          [Ri(6.2, 0.7), 'strap', [0.7, 7.4, 0], [PI / 2 - 0.78, 0, 0], [0.86, 1.1, 1]], [B(0.8, 2, 2), 'iron', [5.9, 8, 0], [0.78, 0, 0]], [C(1, 0.8, 2.6), 'strap', [3.6, 0, 3.8], [0.1, 0, 0], 0, undefined, 'hips'], [C(0.55, 0.55, 3.4), 'bone', [2.4, -0.6, -4.9], [0.2, 0, 0.3], 0, undefined, 'hips'],
          ...on('head', [skull('head', x, y, HR, shape, 44, 34),
            // one whole tusk, one broken off; a ragged ear with two rings, the other cropped
            [S.horn([[0, 0, 0], [0.6, 1.3, 0.35], [0.1, 3, 0.55]], 0.62), 'bone', [x + 3.15, y - 1.5, 1.55]], [C(0.36, 0.58, 1.5), 'bone', [x + 3.4, y - 0.85, -1.65], [-0.15, 0, -0.35]], [S.horn([[0, 0, 0], [-0.6, 0.45, 1.9], [-1.9, 1.25, 3.6]], 1), 'head', [x - 0.3, y + 0.3, 2.45]], [S.horn([[0, 0, 0], [-0.5, 0.3, -1.4], [-1.2, 0.5, -2.3]], 1), 'head', [x - 0.3, y + 0.3, -2.45]], [Ri(0.5, 0.14), 'gold', [x - 1.4, y + 0.3, 4.4], [0, 0.4, 0]], [Ri(0.42, 0.13), 'gold', [x - 0.9, y + 0.1, 3.7], [0, 0.4, 0]],
            [O(1.8), 'hair', [2.3, 17.3, 0], 0, [1.25, 0.65, 0.95]], [Ri(0.85, 0.38), 'gold', [1.7, 18.2, 0.1], [PI / 2, 0.25, 0]], [S.horn([[0, 0, 0], [-1.6, 2.2, 0.3], [-4.6, 1.4, 1], [-6, -2.6, 1.7], [-5.4, -5.6, 1.5]], 1.3), 'hair', [1.7, 18.1, 0]], [S.horn([[0, 0, 0], [-1.6, 0.4, -0.7], [-3, -2, -1.5]], 0.55), 'hair', [1.7, 17.8, -0.4]]]),
          [new T.TorusGeometry(4.7, 1.45, 9, 20), 'fur', [0, 12.1, -0.3], [PI / 2 - 0.12, 0, -0.12], [0.95, 1.25, 1]],
          // the beast skull rides on the free shoulder; the axe shoulder has only a strip of hide
          [Dm(5.2), 'pale', [0.2, 10.8, -8.4], [-0.2, 0, 0], [1.1, 0.8, 1]], [Dm(4.4), 'skull', [0.3, 12.3, -8.5], [-0.28, 0, 0], [1.15, 0.8, 1]], ...[[1.6, 15.3, -9.4, -0.15, 5.2], [-1.4, 14.9, -9.3, 0.35, 4.2], [0.3, 13.6, -11.8, 0, 3.6]].map(([a, b, c, d, h], i) => [Kn(0.95, h, 7), 'bone', [a, b, c], [i === 2 ? -1.1 : -0.42, 0, d], 0, undefined, 'torso']), [Ri(4.5, 0.5), 'iron', [0.2, 12.2, -8.5], [PI / 2 - 0.28, 0, 0], [1.15, 1, 1]],
          [Dm(3.5), 'pale', [-0.1, 11.2, 7.6], [0.45, 0, 0.1], [1.15, 0.7, 1]],
          ...on('hips', [loft('fur', [[1, 3.9, 4.8], [-1.6, 4.6, 5.5], [-3.8, 4.7, 5.8]], 20), [B(0.5, 7.8, 4.6), 'tab', [4.9, -3.1, 0.3], [-0.05, 0, 0.14]], [B(0.5, 7.6, 4.8), 'tab', [-4.9, -3, 0], [0, 0, -0.14]]])],
        armL: [...upper, lower(-1), loft('iron', [[-7.2, 2.7, 2.55, 0.15], [-8.4, 2.6, 2.4, 0.2], [-9.9, 2.1, 1.95, 0.18]], 16), ...[-0.9, 0, 0.9].map(a => [Kn(0.5, 1.7, 6), 'bone', [0.2 + Math.cos(a + 1.57) * 2.7, -8.4, -Math.sin(a + 1.57) * 2.8], [-PI / 2, 0, a]]), ...palm('dark', 1.55, -1, -11.7)],
        armR: [...upper, lower(1), loft('wrap', [[-7.6, 2.45, 2.3, 0.15], [-9, 2.15, 2, 0.18], [-10.7, 1.7, 1.6, 0.15]], 16), ...fist('dark', 1.6, 1, -11.8), [C(0.75, 0.75, 30, 8), 'wood', [9, -11.8, 0], FWD], [C(0.95, 0.95, 6, 8), 'wrap', [4, -11.8, 0], FWD], [O(1.3), 'iron', [-6, -11.8, 0]], [S.slab([[0, 0], [11, 0], [13, 2.5], [12.5, 9], [10, 12.5], [6, 11], [4, 12.4], [0, 9]], 0.7, 0.4), 'blade', [16, -17.4, 0], 0, [1.1, 1.1, 1]], [B(1.8, 3.4, 2.1), 'iron', [17, -10.4, 0]], [C(1.15, 1.15, 2, 8), 'iron', [23, -11.8, 0], FWD]],
        leg: [loft('hide', [[0.4, 2.7, 2.6], [-1.6, 2.95, 2.7, 0.2], [-3.8, 2.4, 2.25, 0.2], [-5.8, 1.9, 1.9, 0]]), [O(2), 'hide', [0.3, -5.55, 0]], loft('hide', [[-5.4, 1.9, 1.9], [-7.2, 2.3, 2.15, -0.25], [-9.2, 1.7, 1.7, 0], [-10.4, 1.7, 1.7, 0]]), loft('fur', [[-7.2, 2.75, 2.65, -0.15], [-8.6, 2.75, 2.7, 0.05], [-10.3, 2.3, 2.3, 0.2]]), ...[-7.9, -9.4].map((a, i) => [Ri(2.8, 0.28), 'strap', [0, a, 0], [PI / 2, i ? 0.15 : -0.12, 0]]), [grid((t, v) => { const a = t * PI, f = v * PI, s = Math.sin(f), q = Math.cos(a) * s; return [q * (q > 0 ? 4.6 : 2) + 0.3, Math.max(-0.9, Math.cos(f) * (q > 0 ? 1.7 - q * 0.6 : 1.7)), Math.sin(a) * s * 2.2]; }, 18, 12), 'hide', [0, -10.9, 0]], [O(1), 'sole', [1.5, -11.7, 0], 0, [3.2, 0.3, 1.95]], ...[-1, 0, 1].map(z => [Kn(0.5, 1.3, 6), 'nail', [4.8, -11.2, z * 1.15], FWD])]}; }};
};
root.ValeSkin = {painted, grid, loft, capeOf, G, skull, eyePaint, fist, palm, lathe, sunAt, thornAt, emblem, TEAM, TRIM};
Object.assign(root.ValeHeroes, {tamsin: painted('tamsin', tamsin), varka: painted('varka', varka)});
})(window);
