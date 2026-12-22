// Vale of Banners art kit: every hero, soldier, beast and summon apart from Varka and the pikeman (models.js).
// They all share ONE painted atlas and go into one file, assets/models/units.glb, one named node per model.
// Unit frame: +x forward, +y up; torso pieces are relative to the hips, arm pieces to the shoulder, leg pieces to the hip.
(function (root) {
'use strict';
const T = THREE, A = root.ValeArt, K = root.ValeKit, PI = Math.PI, {S, head, place, bipedGroup, parts} = K;

/* ---------- the shared atlas ---------- */
// The first four tiles of rows 1 and 2 are the team tiles: the game makes the enemy version of a hero
// by moving texture coordinates from row 1 to row 2, so each hero is stored once.
const cloth = (c, o) => ['cloth', Object.assign({c}, o)];
const TEAMT = (i, c, trim, em) => [['cape' + i, ...cloth(c, {trim, emblem: em, emY: 0.4})], ['team' + i, ...cloth(c, {folds: 4})], ['shield' + i, ...cloth(c, {trim, trimAt: [0.02, 0.91], emblem: em, emY: 0.5})], ['plume' + i, 'fur', {c}]];
const SPEC = [
  ...TEAMT(0, '#3a5f9e', '#e2b23e', K.sunEmblem), ['skinA', 'leather', {c: '#e3b48a'}], ['skinB', 'leather', {c: '#cf9a6c'}], ['skinC', 'leather', {c: '#a58a72'}], ['skinG', 'leather', {c: '#8fa040'}],
  ...TEAMT(1, '#9a2c3e', '#2a2420', K.thornEmblem), ['eye', 'eye', {white: '#1e140e', iris: '#2a2030'}], ['mouth', 'leather', {c: '#5a2a1c'}], ['iron', 'metal', {c: '#8a8f98', rivets: 4}], ['steel', 'metal', {c: '#c3cad2', rivets: 4, trim: '#e2b23e'}],
  ['plate', 'metal', {c: '#b4bcc6'}], ['blued', 'metal', {c: '#6f8fb3', trim: '#d0d4da'}], ['dark', 'metal', {c: '#4a4c54', rivets: 5}], ['gold', 'gold', {}], ['bronze', 'metal', {c: '#a8743a', rivets: 3}], ['blade', 'blade', {c: '#d5dbe2'}], ['leather', 'leather', {c: '#6b4a33', stitch: [0.3, 0.7]}], ['leatherD', 'leather', {c: '#3a281c'}],
  ['leatherL', 'leather', {c: '#a07a4a', stitch: [0.5]}], ['strap', 'leather', {c: '#4a3222', stitch: [0.5]}], ['fur', 'fur', {c: '#d9c8a8'}], ['furD', 'fur', {c: '#4a382c'}], ['wood', 'planks', {c: '#7a5535', n: 2}], ['woodD', 'planks', {c: '#4a3222', n: 3}], ['bone', 'bone', {c: '#e8dcc0'}], ['rope', 'rope', {c: '#8a6a45'}],
  ['white', ...cloth('#efe6d2', {trim: '#e2b23e'})], ['orange', ...cloth('#c45a24', {trim: '#f0b050'})], ['green', ...cloth('#5f8a3f', {trim: '#c9b46a'})], ['purple', ...cloth('#6a4f92', {trim: '#c9a8e8'})], ['night', ...cloth('#2f3444', {folds: 8})], ['wine', ...cloth('#6a2030', {trim: '#d9c8a8'})], ['azure', ...cloth('#34588f', {trim: '#9fd8ff'})], ['brown', ...cloth('#5a4634', {folds: 8})],
  ['bark', 'planks', {c: '#6b4a33', n: 6}], ['barkD', 'planks', {c: '#46301f', n: 6}], ['moss', 'fur', {c: '#5a7a38'}], ['leaf', 'shingles', {c: '#7aa850', rows: 6, cols: 5}], ['sap', 'leather', {c: '#6f7f32'}], ['rock', 'stone', {c: '#a8a194', rows: 3, cols: 2, moss: 0.3}], ['rockD', 'stone', {c: '#7d766a', rows: 2, cols: 2, moss: 0.6}], ['thorn', 'bone', {c: '#c0394f'}],
  ['blond', 'fur', {c: '#ecc464'}], ['hair', 'fur', {c: '#6b4a2b'}], ['grey', 'fur', {c: '#c9c6ba'}], ['red', 'fur', {c: '#b8482a'}], ['bristle', 'fur', {c: '#332823'}], ['horse', 'leather', {c: '#ddd5c4'}], ['feather', 'shingles', {c: '#a8703a', rows: 7, cols: 5}], ['scaleY', 'shingles', {c: '#d09a3c', rows: 8, cols: 7}],
  ['scaleG', 'shingles', {c: '#47683f', rows: 8, cols: 7}], ['belly', 'bone', {c: '#dcc78c'}], ['membrane', 'leather', {c: '#7a2434'}], ['sail', ...cloth('#e6dcc4', {trim: '#3a5f9e'})], ['moth', 'fur', {c: '#a890b8'}], ['mothD', 'fur', {c: '#6a4a7a'}], ['cap', 'leather', {c: '#c0394f'}], ['spirit', 'leather', {c: '#9fc6a0'}],
];
let AT = null;
function atlas() {
  if (!AT) { AT = A.atlas(1024, 8, SPEC, 41); for (const n of ['cape', 'team', 'shield', 'plume']) AT.tiles[n] = AT.tiles[n + '0']; }
  return AT;
}

/* ---------- shape shorthands ---------- */
const B = (w, h, d) => S.box(w, h, d), C = (a, b, h, n) => S.cyl(a, b, h, n || 8), O = (r, n) => S.sph(r, n || 8, 6), Dm = (r, k) => S.sph(r, 8, 6, 0, PI * 2, 0, PI / (k || 2)), Kn = (r, h, n) => S.cone(r, h, n || 6), Ri = (r, t, arc) => S.tor(r, t, 4, 10, arc);
const Ro = r => new T.DodecahedronGeometry(r, 0), Ic = r => new T.IcosahedronGeometry(r, 0);
const FLAT = [PI / 2, 0, 0], FWD = [0, 0, -PI / 2];
// the same piece on both sides (z mirrored)
const two = (mk, t, p, r, s, tag) => [1, -1].map(k => [mk(), t, [p[0], p[1], p[2] * k], r ? [r[0] * k, r[1] * k, r[2]] : 0, s, undefined, tag]);
const twoHorn = (pts, r, t, p, tag) => [1, -1].map(k => [S.horn(pts.map(q => [q[0], q[1], q[2] * k]), r), t, [p[0], p[1], p[2] * k], 0, 0, undefined, tag]);
const tag = (n, list) => list.map(q => { q = q.slice(); while (q.length < 6) q.push(undefined); q[6] = n; return q; });
const on = (n, list) => tag(n, list);
// pieces built around a point of their own (a weapon in a hand), then turned and moved as one
function held(list, pos, rot) { return list.map(([g, t, p, r, s]) => { g = g.index ? g.toNonIndexed() : g.clone(); place(g, p, r || 0, s || 0); place(g, 0, rot || 0, 0); return [g, t, pos]; }); }
// a shield faces forward and stays upright on the bent forearm
const shield = (list, pos) => held(held(list, [0, 0, 0], [0, PI / 2, 0]), pos, [0, 0, -0.75]);
const HAND = [0.7, -11.8, 0], UPR = -0.78;             // a staff is held turned by UPR so it stands upright in a bent arm
const staff = list => held(list, HAND, [0, 0, UPR]);
const staffAt = (y, x) => [HAND[0] + Math.cos(UPR) * (x || 0) - Math.sin(UPR) * y, HAND[1] + Math.sin(UPR) * (x || 0) + Math.cos(UPR) * y, 0];

/* ---------- body parts ---------- */
const face = o => head(o).map(q => { q = q.slice(); q[1] = q[1] === 'face' || q[1] === 'skin' ? o.skin : q[1] === 'beard' ? o.hair : q[1]; return q; });
function body(t, belt, k, buckle) {
  k = k || 1;
  return [[C(3.4 * k, 3.2 * k, 3), t, [0, 1.3, 0], 0, [0.88, 1, 1.15]], [Ri(3.4 * k, 0.65), belt, [0, 1.6, 0], FLAT, [0.88, 1.15, 1]], [B(1.2, 2.2, 2.5), buckle || 'gold', [3.1 * k, 1.6, 0]],
    [C(5.6 * k, 3.5 * k, 9.2), t, [0.2, 7, 0], [0, 0, -0.1], [0.8, 1, 1.22]], [Dm(5.6 * k), t, [0.6, 11.5, 0], [0, 0, -0.1], [0.8, 0.42, 1.22]]];
}
const pads = (t, r, y, z, rim) => [...two(() => Dm(r), t, [0.3, y, z], [0.28, 0, 0], [1.15, 0.8, 1]), ...(rim ? two(() => Ri(r, 0.4), rim, [0.3, y, z], [PI / 2 + 0.28, 0, 0], [1.15, 1, 1]) : [])];
function arm(up, low, fist, k, cuff) {
  k = k || 1;
  return [[O(2.2 * k), up, [0, -0.8, 0]], [C(2.1 * k, 1.8 * k, 5), up, [0, -3.2, 0]], [C(2.4 * k, 1.9 * k, 6), low, [0.1, -8.2, 0]], ...(cuff ? [[Ri(2.35 * k, 0.45), cuff, [0.1, -6, 0], FLAT], [Ri(2.1 * k, 0.4), cuff, [0.1, -10, 0], FLAT]] : []), [B(3.2 * k, 2.9 * k, 2.9 * k), fist, [0.6, -11.8, 0]]];
}
function leg(t, boot, cuff, k, knee) {
  k = k || 1;
  return [[C(2.5 * k, 2.1 * k, 6), t, [0, -2.8, 0]], [C(2.1 * k, 1.9 * k, 4), t, [0, -7, 0]], [C(2.5 * k, 2.3 * k, 3.4), boot, [0.3, -9.6, 0]], ...(cuff ? [[Ri(2.4 * k, 0.75), cuff, [0.3, -8, 0], FLAT]] : []), ...(knee ? [[Dm(2.1 * k), knee, [1.3, -5.7, 0], FWD, [1, 0.8, 1]]] : []),
    [Dm(2.6 * k), boot, [1.8, -11.3, 0], 0, [1.8, 0.8, 1.08]], [B(6 * k, 0.8, 4 * k), 'leatherD', [1.4, -11.3, 0]]];
}
// a robe's skirt hangs from the hips, not the leaning chest; boots show under it
const skirt = (t, trim, r1, r2, len) => on('hips', [[C(r1, r2, len, 8), t, [0, 2 - len / 2, 0], [0, PI / 2, 0]], [Ri(r2 * 0.98, 0.5), trim, [0, 2.3 - len, 0], FLAT]]);
const flap = (t, w, len) => on('hips', [[B(0.5, len, w), t, [3.6, 0.6 - len / 2, 0], [0, 0, 0.14]], [B(0.5, len, w), t, [-3.6, 0.6 - len / 2, 0], [0, 0, -0.14]]]);
const cape = (len, w, t) => [[new T.CylinderGeometry(6, 7.6, len, 8, 1, true, PI * 0.15, PI * 0.7), t || 'cape', [-1.2, 12.4 - len / 2, 0], [0, PI, 0], [0.55, 1, w || 1.15]]];
// a hood: a shell behind and above the face, with a drooping point
const hood = (t, x, y, r, tip) => on('head', [[S.sph(r * 1.35, 8, 6, PI * 0.28, PI * 1.44, 0, PI * 0.8), t, [x - r * 0.12, y + r * 0.15, 0], [0, PI, 0], [1.05, 1.1, 1.05]], [Kn(r * 0.95, r * (tip || 1.5), 6), t, [x - r * 0.75, y + r * 1.1, 0], [0, 0, 0.95]], [Ri(r * 1.22, r * 0.2, PI * 1.3), t, [x + r * 0.42, y + r * 0.22, 0], [0, PI / 2, 0], [1, 1.12, 1]]]);
const quiver = () => held([[C(1.7, 1.4, 10), 'leather', [0, 0, 0]], [Ri(1.7, 0.35), 'gold', [0, 4.6, 0], FLAT], ...[[-0.6, 0.5], [0.6, -0.4], [0.1, 0.9]].map(([x, z]) => [C(0.2, 0.2, 4, 4), 'wood', [x, 6, z]]), ...[[-0.6, 0.5], [0.6, -0.4], [0.1, 0.9]].map(([x, z]) => [B(0.9, 1.8, 0.2), 'fur', [x, 7.6, z]])], [-5.4, 9, 1.5], [0.5, 0, 0.25]);
function biped(o) {
  const at = atlas(), g = bipedGroup(at, Object.assign({hipY: 11, sw: 7.4, sh: 9.8, legZ: 2.8, top: 24, neck: [1.4, 12.5], lean: 0.25, crouch: 0.45}, o)), nk = o.neck || [1.4, 12.5];
  // lights are given where the piece is; the game hangs them on the joint
  g.userData.glow = (o.glow || []).map(([j, x, y, z, r, c]) => [j, +(x - (j === 'head' ? nk[0] : 0)).toFixed(2), +(y - (j === 'head' ? nk[1] : /^fore/.test(j) ? K.ELBOW : 0)).toFixed(2), z, r, c]);
  return g;
}

/* ================= heroes ================= */
const HERO = {
  // Isolde: a lean archer with a long braid, a big recurve bow
  isolde: () => biped({top: 25, lean: 0.24, crouch: 0.5, sw: 6.6, torso: [...body('leather', 'strap', 0.92), ...cape(13, 0.95), ...flap('team', 4.4, 6),
    ...face({x: 2, y: 14.6, r: 2.7, skin: 'skinA', hair: 'blond', brow: 0.7}),
    ...on('head', [[S.sph(3.1, 8, 6, 0, PI * 2, 0, PI * 0.55), 'blond', [1.3, 15.3, 0], [0, 0, 0.45]], [O(1.9), 'blond', [-1.8, 14.6, 0]], [Ri(2.95, 0.35), 'gold', [1.7, 15.9, 0], [PI / 2, 0, 0.2]], [C(1.2, 1, 5), 'blond', [-2.9, 11.6, 0], [0, 0, -0.25]], [C(1, 0.6, 5), 'blond', [-3.6, 7.6, 0], [0, 0, -0.1]], [Ri(1, 0.35), 'team', [-3.3, 9.4, 0], FLAT]]),
    [B(1, 12, 1.4), 'strap', [4, 7, 0], [0.8, 0, 0.1]], ...pads('leatherL', 3.2, 10.8, 6.4, 'fur'), ...quiver()],
    armL: [...arm('skinA', 'leatherL', 'leather', 0.86, 'strap'), ...held([[Ri(9.5, 0.75, PI), 'wood', [0, 4.5, 0], [PI, 0, 0], [1, 0.75, 1]], [S.horn([[0, 0, 0], [1.6, 0.6, 0], [2.6, -1.4, 0]], 0.8), 'bone', [9, 4.6, 0]], [S.horn([[0, 0, 0], [-1.6, 0.6, 0], [-2.6, -1.4, 0]], 0.8), 'bone', [-9, 4.6, 0]], [B(20, 0.22, 0.22), 'fur', [0, 4.7, 0]]], HAND)],
    armR: arm('skinA', 'leatherL', 'leather', 0.86, 'strap'), leg: leg('brown', 'leather', 'fur', 0.86)}),
  // Brannoc: a walking wall of dark plate behind a tower shield, with a great hammer
  brannoc: () => biped({top: 27, lean: 0.3, crouch: 0.5, sw: 9.2, sh: 10.2, legZ: 3.3, neck: [1.6, 12.8], torso: [...body('dark', 'strap', 1.25), ...cape(14, 1.25), ...flap('team', 5, 7),
    [B(0.8, 7, 7), 'iron', [5.2, 8, 0], [0, 0, 0.1]], [Kn(1.4, 2, 4), 'gold', [5.9, 8, 0], FWD],
    ...on('head', [[C(3.2, 3.5, 5.6), 'iron', [2.2, 15, 0], [0, 0, -0.08]], [Dm(3.25), 'iron', [2.4, 17.6, 0], 0, [1, 0.5, 1]], [B(0.8, 0.9, 5), 'leatherD', [5, 15.8, 0]], [B(0.7, 5.4, 0.9), 'gold', [5.4, 14.8, 0]], [B(4.6, 2.2, 0.8), 'gold', [2.2, 19.6, 0]], ...two(() => Kn(0.8, 3.4, 5), 'iron', [2, 18.4, 3.4], [0.9, 0, 0])]),
    [C(3.8, 4.4, 2), 'dark', [1.6, 12.6, 0]], ...pads('iron', 5.4, 11.2, 8.6, 'gold'), ...pads('dark', 4.4, 13, 8.8), ...two(() => Kn(1, 4, 5), 'iron', [0.4, 17.2, 9.6], [0.4, 0, 0], 0, 'torso')],
    armL: [...arm('dark', 'iron', 'leatherD', 1.15, 'gold'), ...shield([[S.slab([[-6.5, -9], [6.5, -9], [7.5, 8], [0, 10.5], [-7.5, 8]], 1.4, 0.3), 'shield', [0, 0, 0]], [B(1.4, 18, 0.9), 'iron', [0, 0, 0.9]], [B(13, 1.4, 0.9), 'iron', [0, 2, 0.9]], [Dm(2.2), 'gold', [0, 2, 1], FLAT]], [3.2, -9, -1.6])],
    armR: [...arm('dark', 'iron', 'leatherD', 1.15, 'gold'), [C(0.85, 0.85, 26), 'wood', [8, -11.8, 0], FWD], [C(1.05, 1.05, 5), 'rope', [1, -11.8, 0], FWD], [B(7, 11, 7), 'iron', [20, -11.8, 0]], [B(7.6, 2, 7.6), 'gold', [20, -11.8, 0]], [B(5.6, 1.6, 5.6), 'dark', [20, -5.8, 0]], [B(5.6, 1.6, 5.6), 'dark', [20, -17.8, 0]]],
    leg: leg('dark', 'iron', 'gold', 1.15, 'iron')}),
  // Tamsin: a knight in blued plate, crest streaming, longsword and round shield
  tamsin: () => biped({top: 26, lean: 0.3, crouch: 0.52, sw: 7.8, torso: [...body('blued', 'strap', 1.05), ...cape(14), ...flap('team', 4.8, 7),
    [B(0.7, 6, 5), 'gold', [4.3, 8, 0], [0, 0, 0.1]], [C(3, 3.6, 1.8), 'blued', [1.2, 12.5, 0]], ...face({x: 2.1, y: 14.6, r: 2.7, skin: 'skinA', hair: 'red', brow: 0.8}),
    ...on('head', [[S.sph(3.4, 8, 6, 0, PI * 2, 0, PI * 0.5), 'blued', [1.6, 15.7, 0], [0, 0, 0.12], [1, 1.05, 1]], [Ri(3.35, 0.4), 'gold', [1.6, 15.7, 0], [PI / 2, 0, 0.12]], [B(0.6, 3.4, 0.9), 'gold', [4.9, 14.8, 0]], ...two(() => B(2.6, 3.8, 0.7), 'blued', [2.1, 13.6, 2.7]), ...[0, 1, 2, 3, 4].map(i => [B(2.6, 3.4 - i * 0.25, 1.1), 'plume', [2.6 - i * 2, 19.3 - i * i * 0.28, 0], [0, 0, 0.1 + i * 0.28]]), [B(2.4, 5, 2.2), 'red', [-1.6, 12, 0], [0, 0, -0.2]]]),
    ...pads('blued', 4.4, 11, 7.2, 'gold')],
    armL: [...arm('blued', 'plate', 'leather', 1, 'gold'), [C(7, 7, 1, 12), 'shield', [2.9, -8.6, -1.6], [0, 0, PI / 2]], [Ri(7, 0.6), 'plate', [2.9, -8.6, -1.6], [0, PI / 2, 0]], [Dm(1.9), 'gold', [3.4, -8.6, -1.6], FWD]],
    armR: [...arm('blued', 'plate', 'leather', 1, 'gold'), [C(0.65, 0.65, 5), 'strap', [0, -11.8, 0], FWD], [O(1.1), 'gold', [-3, -11.8, 0]], [B(1.4, 1.6, 7.5), 'gold', [3, -11.8, 0]], [S.slab([[0, -1.7], [19, -1.3], [22.5, 0], [19, 1.3], [0, 1.7]], 0.7, 0.15), 'blade', [3.6, -11.8, 0]]],
    leg: leg('brown', 'blued', 'gold', 1, 'plate')}),
  // Oriel: white and gold robes, a sun-disc behind the head and one on the staff
  oriel: () => biped({top: 28, lean: 0.14, crouch: 0.3, sw: 6.6, glow: [['foreR', ...staffAt(18), 2.4, '#fff6c0']], torso: [...body('white', 'gold', 0.92), ...skirt('white', 'gold', 3.6, 7.4, 11), ...cape(13, 1), ...flap('team', 3.4, 10),
    ...face({x: 1.8, y: 14.6, r: 2.7, skin: 'skinA', hair: 'blond', brow: 0.6}), ...on('head', [[S.sph(3.1, 8, 6, 0, PI * 2, 0, PI * 0.55), 'blond', [1.1, 15.2, 0], [0, 0, 0.5]], ...two(() => C(1.2, 0.7, 7), 'blond', [0.2, 11.6, 2.8], [0.1, 0, 0]), [Ri(4.6, 0.5), 'gold', [-2.6, 17, 0], [0, PI / 2, 0]], ...[0, 1, 2, 3, 4, 5, 6].map(i => { const a = -0.2 + i / 6 * (PI + 0.4); return [Kn(0.7, 3, 4), 'gold', [-2.6, 17 + Math.sin(a) * 6, Math.cos(a) * 6], [PI / 2 - a, 0, 0]]; }), [Ri(2.9, 0.4), 'gold', [1.6, 16, 0], [PI / 2, 0, 0.2]]]),
    [Ri(3.8, 1), 'gold', [0.7, 12.2, 0], FLAT, [1, 1.2, 1]], ...pads('white', 3.7, 10.8, 6.2, 'gold')],
    armL: [...arm('white', 'white', 'skinA', 0.85), [C(1.8, 3, 4), 'white', [0.1, -9, 0]]], leg: leg('white', 'leatherL', null, 0.85),
    armR: [...arm('white', 'white', 'skinA', 0.85), [C(1.8, 3, 4), 'white', [0.1, -9, 0]], ...staff([[C(0.6, 0.6, 27), 'gold', [0, 2, 0]], [Ri(3.6, 0.65), 'gold', [0, 18.6, 0], [0, 0, 0]], [O(1.9), 'gold', [0, 18.6, 0]], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i / 8 * PI * 2; return [Kn(0.7, 2.6, 4), 'gold', [Math.cos(a) * 5.2, 18.6 + Math.sin(a) * 5.2, 0], [0, 0, a - PI / 2]]; }), [O(0.9), 'gold', [0, -11.4, 0]]])]}),
  // Pell: a bent old grove-keeper under a mantle of leaves, antlers, beard to the belt, a living staff
  pell: () => biped({top: 28, lean: 0.42, crouch: 0.5, sw: 7, glow: [['foreR', ...staffAt(17), 1.8, '#d8ffb0']], torso: [...body('green', 'rope', 0.98, 'wood'), ...skirt('green', 'moss', 3.8, 7.2, 10), ...cape(13, 1.1),
    ...face({x: 2.4, y: 14.2, r: 2.8, skin: 'skinB', hair: 'grey', beard: true, brow: 1.3}), ...on('head', [[Kn(2, 7, 6), 'grey', [4.9, 9.2, 0], [PI, 0, -0.15], [0.7, 1, 1]], [Dm(3.2), 'moss', [1.7, 15.4, 0], [0, 0, 0.2]], ...two(() => S.tube([[0, 0, 0], [-0.6, 3, 1.8], [0.6, 6.4, 3]], 0.55, 5), 'wood', [1.4, 17, 1.8]), ...two(() => C(0.25, 0.45, 3.4, 5), 'wood', [2.1, 20.6, 3.8], [0.3, 0, -0.8]), ...two(() => C(0.25, 0.45, 3, 5), 'wood', [-0.4, 21.4, 4], [0.6, 0, 0.6])]),
    ...[[0, 11.4, 6.6, 0.5], [-2.6, 11.6, 4, 0.2], [2.4, 10.6, 6, 0.6]].flatMap(([x, y, z, r]) => two(() => Kn(3.4, 6.6, 5), 'leaf', [x, y, z], [r + 0.4, 0, -x * 0.08], [1, 1, 0.55])), [Ri(4.4, 1.5), 'moss', [0.4, 12, 0], FLAT, [1, 1.25, 1]], [O(2, 6), 'cap', [-4.2, 13, 2.4], 0, [1, 0.55, 1]]],
    armL: arm('green', 'bark', 'skinB', 0.92, 'moss'), leg: leg('brown', 'leather', 'moss', 0.92),
    armR: [...arm('green', 'bark', 'skinB', 0.92, 'moss'), ...staff([[S.tube([[0, -11, 0], [0.5, -4, 0.3], [-0.3, 4, -0.2], [0.8, 11, 0.4], [-0.8, 15, 0]], 0.95, 6), 'wood', [0, 0, 0]], [S.tube([[-0.8, 14.5, 0], [2.6, 17, 0], [1.8, 21, 0], [-1.6, 20.6, 0]], 0.7, 5), 'wood', [0, 0, 0]], [S.tube([[-0.8, 14.5, 0], [-3.4, 16.6, 0.6], [-3.6, 19.6, 0]], 0.6, 5), 'wood', [0, 0, 0]], [Ic(2.3), 'leaf', [-3.8, 20.4, 0]], [Ic(2.7), 'leaf', [2.6, 21.6, 0.8]], [Ic(1.8), 'leaf', [3.4, 16.4, -1]], [Kn(0.8, 3, 4), 'leaf', [1.2, 7, 1], [1, 0, 0]]])]}),
  // Quill: hooded sharpshooter in violet, masked, with a long crossbow
  quill: () => biped({top: 25, lean: 0.32, crouch: 0.55, sw: 6.8, torso: [...body('purple', 'strap', 0.94, 'plate'), ...cape(14, 1), ...flap('purple', 5, 7),
    ...face({x: 2, y: 14.4, r: 2.6, skin: 'skinA', hair: 'hair', brow: 0.8}), ...hood('purple', 2, 14.4, 2.7, 2), ...on('head', [[S.sph(2.8, 8, 6, 0, PI * 2, PI * 0.52, PI * 0.35), 'night', [2.2, 14.6, 0]]]),
    [B(1, 12, 1.6), 'strap', [4.1, 7, 0], [0.8, 0, 0.1]], ...[-2.4, 0, 2.4].map(z => [C(0.35, 0.35, 3, 5), 'bone', [4.7, 6.8 + z, z], [0.8, 0, 0.1]]), ...pads('night', 3.5, 10.8, 6.4, 'plate'), ...quiver()],
    armL: arm('purple', 'leather', 'leatherD', 0.88, 'plate'), leg: leg('night', 'leatherD', 'strap', 0.88),
    armR: [...arm('purple', 'leather', 'leatherD', 0.88, 'plate'), ...crossbow(1)]}),
  // Nyx: a crouching night-blade, scarf trailing, a curved knife in each fist
  nyx: () => biped({top: 24, lean: 0.55, crouch: 0.75, sw: 6.8, glow: [['head', 4.7, 14.7, -0.9, 0.5, '#9fd8ff'], ['head', 4.7, 14.7, 0.9, 0.5, '#9fd8ff']], torso: [...body('night', 'team', 0.92, 'plate'), ...cape(12, 0.95), ...flap('night', 5, 6),
    ...face({x: 2.1, y: 14.4, r: 2.6, skin: 'skinA', hair: 'hair', brow: 0.9}), ...hood('night', 2.1, 14.4, 2.7, 1.2), ...on('head', [[S.sph(2.85, 8, 6, 0, PI * 2, PI * 0.5, PI * 0.38), 'team', [2.3, 14.4, 0]]]),
    [Ri(3.6, 1.3), 'team', [0.9, 12.2, 0], FLAT, [1, 1.1, 1]], [B(9, 2.6, 0.5), 'team', [-6, 11.4, 2], [0, 0.2, 0.25]], [B(8, 2.2, 0.5), 'team', [-5.6, 9.8, 3], [0, 0.35, 0.5]],
    [B(1, 12, 1.4), 'strap', [4, 7, 0], [0.8, 0, 0.1]], [B(1, 12, 1.4), 'strap', [4, 7, 0], [-0.8, 0, 0.1]], ...pads('dark', 3.4, 10.7, 6.4, 'plate'), ...two(() => Kn(0.8, 3.4, 4), 'plate', [0, 14, 7.2], [0.6, 0, 0], 0, 'torso')],
    armL: [...arm('night', 'dark', 'leatherD', 0.88, 'plate'), ...knife()], armR: [...arm('night', 'dark', 'leatherD', 0.88, 'plate'), ...knife()], leg: leg('night', 'leatherD', 'strap', 0.88, 'dark')}),
  // Brenna: ember-orange hooded caller, a hanging hearth-lantern on her staff
  brenna: () => biped({top: 27, lean: 0.22, crouch: 0.38, sw: 6.8, glow: [['foreR', ...staffAt(12.6, 5.6), 2.4, '#ffb347'], ['hips', 3.4, 0.4, 3.6, 0.9, '#ffb347']], torso: [...body('orange', 'strap', 0.95), ...skirt('orange', 'leather', 3.8, 7.6, 11), ...cape(14, 1.1), ...flap('team', 3.4, 9),
    ...face({x: 2, y: 14.4, r: 2.7, skin: 'skinA', hair: 'red', brow: 0.7}), ...hood('orange', 2, 14.4, 2.8, 2.4), ...on('head', two(() => C(1, 0.6, 5.4), 'red', [3, 11.4, 2], [0.1, 0, 0.15])),
    [Ri(4.2, 1.2), 'fur', [0.6, 12.1, 0], FLAT, [1, 1.2, 1]], ...pads('leather', 3.6, 10.8, 6.5, 'bronze'), ...on('hips', [[O(1.5, 6), 'bronze', [3.4, 0.4, 3.6]], [O(1.4, 6), 'leatherL', [2.8, 0.2, -3.8]]])],
    armL: [...arm('orange', 'leather', 'skinA', 0.88, 'bronze')], leg: leg('brown', 'leather', 'fur', 0.88),
    armR: [...arm('orange', 'leather', 'skinA', 0.88, 'bronze'), ...staff([[C(0.65, 0.75, 28), 'woodD', [0, 3, 0]], [Ri(2.8, 0.6, PI), 'bronze', [2.8, 17, 0]], [C(0.2, 0.2, 2.2, 4), 'dark', [5.6, 16, 0]], [Kn(2.6, 2, 6), 'bronze', [5.6, 15.4, 0]], ...[0, 1, 2, 3].map(i => [B(0.5, 4.4, 0.5), 'bronze', [5.6 + (i < 2 ? 1.7 : -1.7), 12.4, i % 2 ? 1.7 : -1.7]]), [C(2.5, 2.7, 0.9, 6), 'bronze', [5.6, 10, 0]], [O(1.2, 6), 'cap', [5.6, 12.2, 0]]])]}),
  // Odo: a stout gearwright, goggles and moustache, a smoking pack and a crank crossbow bigger than he is
  odo: () => biped({top: 23, lean: 0.3, crouch: 0.55, sw: 8.2, legZ: 3.2, glow: [['torso', -6.4, 15.6, 3, 1, '#ff9a4a']], torso: [...body('leatherL', 'strap', 1.2, 'bronze'), [O(5.2), 'leatherL', [1.4, 4.6, 0], 0, [0.85, 0.9, 1.15]], [B(0.7, 11, 7), 'leather', [5.6, 4, 0], [0, 0, 0.05]], ...on('hips', [[B(0.7, 6, 7.4), 'leather', [4.6, -2, 0], [0, 0, 0.15]], [C(0.5, 0.5, 5, 5), 'plate', [2, -1, 5]], [B(2, 2.4, 1.6), 'bronze', [2, 1.4, -5]]]),
    ...face({x: 2.3, y: 14.2, r: 3, skin: 'skinB', hair: 'hair', brow: 0.9}), ...on('head', [...two(() => S.horn([[0, 0, 0], [0.8, -0.8, 2], [0.4, 0.8, 4]], 1), 'hair', [4.9, 12.9, 0.2]), [Dm(3.3), 'leather', [1.9, 15.4, 0], [0, 0, 0.12]], [Ri(3.2, 0.5), 'strap', [2, 15.9, 0], [PI / 2, 0, 0.1]], ...two(() => C(1.3, 1.3, 1.3), 'bronze', [4.9, 16.3, 1.4], FWD), ...two(() => Dm(0.95), 'blade', [5.5, 16.3, 1.4], FWD)]),
    // the pack: a boiler with a chimney and a gear
    [C(3.4, 3.4, 9), 'bronze', [-6, 8, 0]], [Dm(3.4), 'bronze', [-6, 12.5, 0], 0, [1, 0.6, 1]], [Ri(3.5, 0.4), 'dark', [-6, 6, 0], FLAT], [C(0.9, 0.9, 7, 6), 'dark', [-6.4, 13.6, 3], 0, 0, undefined, 'torso'], [C(1.3, 1, 1.4, 6), 'dark', [-6.4, 17, 3], 0, 0, undefined, 'torso'], [Ri(2, 0.7), 'gold', [-9.4, 8, 0], [0, PI / 2, 0]], ...pads('leather', 3.9, 10.8, 7.6, 'bronze'), [B(1.2, 12, 1.4), 'strap', [4.8, 9, 3.4], [0, 0, 0.1]], [B(1.2, 12, 1.4), 'strap', [4.8, 9, -3.4], [0, 0, 0.1]]],
    armL: arm('team', 'leather', 'leatherD', 1.08, 'bronze'), leg: leg('brown', 'leatherD', 'bronze', 1.08),
    armR: [...arm('team', 'leather', 'leatherD', 1.08, 'bronze'), ...crossbow(1.25), ...held([[B(4, 5, 4.4), 'bronze', [2.6, -5, 0]], [Ri(2, 0.5), 'gold', [2.6, -5, 2.6]], [C(0.4, 0.4, 3, 4), 'wood', [2.6, -3.2, 3.6], FLAT]], HAND)]}),
};
// stock along the forearm, so a raised arm points it at the target
function crossbow(k) { return held([[B(2.2 * k, 19 * k, 2 * k), 'woodD', [0.6, -5 * k, 0]], [B(1.2 * k, 14 * k, 1.2 * k), 'plate', [1.9 * k, -8 * k, 0]], [Ri(7.4 * k, 0.75 * k, PI), 'dark', [1, -9 * k, 0], [PI, PI / 2, 0], [1, 0.6, 1]], [B(0.2, 0.2, 15 * k), 'fur', [1.6 * k, -9 * k, 0]], [B(3.4 * k, 4 * k, 1.8 * k), 'woodD', [-0.6, 4 * k, 0], [0, 0, -0.35]], [C(0.3, 0.3, 11 * k, 4), 'wood', [2.8 * k, -9.5 * k, 0]], [Kn(0.7 * k, 2 * k, 4), 'blade', [2.8 * k, -15.6 * k, 0], [PI, 0, 0]]], HAND); }
function knife() { return [[C(0.6, 0.6, 4), 'strap', [0.2, -11.8, 0], FWD], [B(0.9, 1.2, 4), 'team', [2.6, -11.8, 0]], [S.slab([[0, -1], [6, -1.4], [11, 0.4], [13, 3.2], [8.6, 1.8], [4, 1.1], [0, 1]], 0.6, 0.12), 'blade', [3, -11.8, 0]]]; }
root.ValeRoster = {HERO, atlas, kit: {B, C, O, Dm, Kn, Ri, Ro, Ic, FLAT, FWD, two, twoHorn, on, held, shield, staff, staffAt, HAND, face, body, pads, arm, leg, skirt, flap, cape, hood, biped, crossbow}};
})(window);
