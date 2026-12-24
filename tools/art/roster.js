// Vale of Banners art kit: the parts that heroes (heroes.js) and soldiers, beasts and summons (soldiers.js) are put together from.
// The soldiers share ONE painted atlas and go into one file, assets/models/units.glb, one named node per model.
// Unit frame: +x forward, +y up; torso pieces are relative to the hips, arm pieces to the shoulder, leg pieces to the hip.
(function (root) {
'use strict';
const T = THREE, A = root.ValeArt, K = root.ValeKit, PI = Math.PI, {S, head, place, bipedGroup, parts} = K;

/* ---------- the shared atlas ---------- */
// The first four tiles of rows 1 and 2 are the team tiles: the game makes the enemy version of a hero
// by moving texture coordinates from row 1 to row 2, so each hero is stored once.
const cloth = (c, o) => ['cloth', Object.assign({c}, o)];
const TEAMT = (i, c, trim, em) => [['cape' + i, ...cloth(c, {trim, emblem: em, emY: 0.4})], ['team' + i, ...cloth(c, {folds: 4})], ['shield' + i, ...cloth(c, {trim, trimAt: [0.02, 0.91], emblem: em, emY: 0.5})], ['plume' + i, 'fur', {c}]];
const teamTiles = i => i ? TEAMT(1, '#9a2c3e', '#2a2420', K.thornEmblem) : TEAMT(0, '#3a5f9e', '#e2b23e', K.sunEmblem);
const SPEC = [
  ...teamTiles(0), ['skinA', 'leather', {c: '#e3b48a'}], ['skinB', 'leather', {c: '#cf9a6c'}], ['skinC', 'leather', {c: '#a58a72'}], ['skinG', 'leather', {c: '#8fa040'}],
  ...teamTiles(1), ['eye', 'eye', {white: '#1e140e', iris: '#2a2030'}], ['mouth', 'leather', {c: '#5a2a1c'}], ['iron', 'metal', {c: '#8a8f98', rivets: 4}], ['steel', 'metal', {c: '#c3cad2', rivets: 4, trim: '#e2b23e'}],
  ['plate', 'metal', {c: '#b4bcc6'}], ['blued', 'metal', {c: '#6f8fb3', trim: '#d0d4da'}], ['dark', 'metal', {c: '#4a4c54', rivets: 5}], ['gold', 'gold', {}], ['bronze', 'metal', {c: '#a8743a', rivets: 3}], ['blade', 'blade', {c: '#d5dbe2'}], ['leather', 'leather', {c: '#6b4a33', stitch: [0.3, 0.7]}], ['leatherD', 'leather', {c: '#3a281c'}],
  ['leatherL', 'leather', {c: '#a07a4a', stitch: [0.5]}], ['strap', 'leather', {c: '#4a3222', stitch: [0.5]}], ['fur', 'fur', {c: '#d9c8a8'}], ['furD', 'fur', {c: '#4a382c'}], ['wood', 'planks', {c: '#7a5535', n: 2}], ['woodD', 'planks', {c: '#4a3222', n: 3}], ['bone', 'bone', {c: '#e8dcc0'}], ['rope', 'rope', {c: '#8a6a45'}],
  ['white', ...cloth('#efe6d2', {trim: '#e2b23e'})], ['orange', ...cloth('#c45a24', {trim: '#f0b050'})], ['green', ...cloth('#5f8a3f', {trim: '#c9b46a'})], ['purple', ...cloth('#6a4f92', {trim: '#c9a8e8'})], ['night', ...cloth('#2f3444', {folds: 8})], ['wine', ...cloth('#6a2030', {trim: '#d9c8a8'})], ['azure', ...cloth('#34588f', {trim: '#9fd8ff'})], ['brown', ...cloth('#5a4634', {folds: 8})],
  ['bark', 'planks', {c: '#6b4a33', n: 6}], ['barkD', 'planks', {c: '#46301f', n: 6}], ['moss', 'fur', {c: '#5a7a38'}], ['leaf', 'shingles', {c: '#7aa850', rows: 6, cols: 5}], ['sap', 'leather', {c: '#6f7f32'}], ['rock', 'stone', {c: '#a8a194', rows: 3, cols: 2, moss: 0.3}], ['rockD', 'stone', {c: '#7d766a', rows: 2, cols: 2, moss: 0.6}], ['thorn', 'bone', {c: '#c0394f'}],
  ['blond', 'fur', {c: '#ecc464'}], ['hair', 'fur', {c: '#6b4a2b'}], ['grey', 'fur', {c: '#c9c6ba'}], ['red', 'fur', {c: '#b8482a'}], ['bristle', 'fur', {c: '#332823'}], ['horse', 'leather', {c: '#ddd5c4'}], ['feather', 'shingles', {c: '#a8703a', rows: 7, cols: 5}], ['scaleY', 'shingles', {c: '#d09a3c', rows: 8, cols: 7}],
  ['scaleG', 'shingles', {c: '#47683f', rows: 8, cols: 7}], ['belly', 'bone', {c: '#dcc78c'}], ['membrane', 'leather', {c: '#7a2434'}], ['sail', ...cloth('#e6dcc4', {trim: '#3a5f9e'})], ['moth', 'fur', {c: '#a890b8'}], ['mothD', 'fur', {c: '#6a4a7a'}], ['cap', 'leather', {c: '#c0394f'}], ['spirit', 'leather', {c: '#9fc6a0'}],
];
let AT = null;
function atlas() {
  if (K.bakeOn) return {tiles: {bake: 1}};   // the model is about to get a painted texture of its own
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
const face = o => head(o).map(q => { q = q.slice(); q[1] = q[1] === 'face' || q[1] === 'skin' ? o.skin : q[1] === 'beard' ? o.hair : q[1] === 'eye' ? o.eye || 'eye' : q[1]; return q; });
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
  const at = o.at || atlas(), g = bipedGroup(at, Object.assign({hipY: 11, sw: 7.4, sh: 9.8, legZ: 2.8, top: 24, neck: [1.4, 12.5], lean: 0.25, crouch: 0.45}, o)), nk = o.neck || [1.4, 12.5];
  // lights are given where the piece is; the game hangs them on the joint
  g.userData.glow = (o.glow || []).map(([j, x, y, z, r, c]) => [j, +(x - (j === 'head' ? nk[0] : 0)).toFixed(2), +(y - (j === 'head' ? nk[1] : /^fore/.test(j) ? K.ELBOW : 0)).toFixed(2), z, r, c]);
  return g;
}

// stock along the forearm, so a raised arm points it at the target
function crossbow(k) { return held([[B(2.2 * k, 19 * k, 2 * k), 'woodD', [0.6, -5 * k, 0]], [B(1.2 * k, 14 * k, 1.2 * k), 'plate', [1.9 * k, -8 * k, 0]], [Ri(7.4 * k, 0.75 * k, PI), 'dark', [1, -9 * k, 0], [PI, PI / 2, 0], [1, 0.6, 1]], [B(0.2, 0.2, 15 * k), 'fur', [1.6 * k, -9 * k, 0]], [B(3.4 * k, 4 * k, 1.8 * k), 'woodD', [-0.6, 4 * k, 0], [0, 0, -0.35]], [C(0.3, 0.3, 11 * k, 4), 'wood', [2.8 * k, -9.5 * k, 0]], [Kn(0.7 * k, 2 * k, 4), 'blade', [2.8 * k, -15.6 * k, 0], [PI, 0, 0]]], HAND); }
root.ValeRoster = {atlas, kit: {cloth, teamTiles, B, C, O, Dm, Kn, Ri, Ro, Ic, FLAT, FWD, two, twoHorn, on, held, shield, staff, staffAt, HAND, face, body, pads, arm, leg, skirt, flap, cape, hood, biped, crossbow}};
})(window);
