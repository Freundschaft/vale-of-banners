// Vale of Banners art kit: detailed models built from shaped pieces with painted textures.
// Runs at build time in tools/art/build.html; the results are saved as .glb files in assets/models/.
// Unit frame: +x is forward, +y up. A biped has named nodes the game animates:
//   hips (at y = hipY) > legL, legR, torso > armL, armR   — the same rig the code-built units use.
(function (root) {
'use strict';
const T = THREE, A = root.ValeArt, PI = Math.PI;

/* ---------- geometry helpers ---------- */
// remap a geometry's 0..1 UVs into one atlas tile ([u0, v0, u1, v1], v from the top of the canvas)
function inTile(g, tile, rep) {
  g = g.index ? g.toNonIndexed() : g;
  const uv = g.attributes.uv, [u0, v0, u1, v1] = tile, [ru, rv] = rep || [1, 1];
  for (let i = 0; i < uv.count; i++) {
    let u = uv.getX(i) * ru, v = uv.getY(i) * rv;
    u = u - Math.floor(u * 0.9999); v = v - Math.floor(v * 0.9999);   // repeat inside the tile
    uv.setXY(i, u0 + u * (u1 - u0), 1 - (v0 + (1 - v) * (v1 - v0)));
  }
  return g;
}
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
function place(g, pos, rot, scl) { _m.compose(_p.set(...(pos || [0, 0, 0])), _q.setFromEuler(_e.set(...(rot || [0, 0, 0]))), _s.set(...(scl || [1, 1, 1]))); g.applyMatrix4(_m); return g; }
function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  out.computeBoundingSphere(); return out;
}
// shapes
// classic RTS units are low-poly and faceted: segment counts are capped and normals are flat
const LO = (n, m) => Math.min(n, m);
const S = {
  box: (w, h, d) => new T.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, n) => new T.CylinderGeometry(rt, rb, h, LO(n || 8, 8)),
  sph: (r, ws, hs, ps, pl, ts, tl) => new T.SphereGeometry(r, LO(ws || 8, 8), LO(hs || 6, 6), ps, pl, ts, tl),
  cone: (r, h, n) => new T.ConeGeometry(r, h, LO(n || 6, 6)),
  tor: (r, t, rs, ts, arc) => new T.TorusGeometry(r, t, LO(rs || 4, 4), LO(ts || 10, 10), arc),
  // profile points from top to bottom; turned around so the faces point outward
  lathe: (pts, n) => new T.LatheGeometry(pts.slice().sort((a, b) => a[1] - b[1]).map(([x, y]) => new T.Vector2(x, y)), n || 14),
  tube: (pts, r, n) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 12, r, n || 6, false),
  // a horn: a tube that narrows to a point
  horn: (pts, r) => { const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 14, 1, 7, false); const p = g.attributes.position, c = g.parameters.path, segs = 14, rs = 8;
    const pt = new T.Vector3(); for (let i = 0; i <= segs; i++) { const center = c.getPointAt(i / segs), k = r * (1 - i / segs * 0.92); for (let j = 0; j <= rs - 1 + 1 && (i * (rs) + j) < p.count; j++) { const idx = i * rs + j; if (idx >= p.count) break; pt.fromBufferAttribute(p, idx).sub(center).multiplyScalar(k).add(center); p.setXYZ(idx, pt.x, pt.y, pt.z); } }
    g.computeVertexNormals(); return g; },
  // a flat shape pushed into a slab (blades, shields, emblems)
  slab: (outline, depth, bevel) => { const sh = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y))); const g = new T.ExtrudeGeometry(sh, {depth, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 1}); g.translate(0, 0, -depth / 2);
    // planar UVs from the outline's bounding box
    g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y)); return g; },
};
// build a part list: [shape geometry, tile name, pos, rot, scale, uvRepeat]
function parts(tiles, list) { return merge(list.map(([g, t, pos, rot, scl, rep]) => { const q = place(inTile(g, tiles[t], rep), pos, rot, scl); q.computeVertexNormals(); return q; })); }

/* ---------- heads ---------- */
// Big, modelled faces, the way classic RTS units are made: at game distance a painted face disappears,
// but a heavy brow, a nose, eyes and a jutting beard or chin still read from the overhead camera.
// The head faces +x. o: {x, y, r, beard: bool, brow: heaviness, ears}
function head(o) {
  const {x, y, r} = o, br = o.brow || 1;
  const P = [
    [S.sph(r, 18, 14), 'face', [x, y, 0], 0, [1, 1.06, 0.92]],
    // a rounded brow ridge with small, dark eyes set back under it
    [S.sph(r * 0.75, 14, 8), 'skin', [x + r * 0.56, y + r * 0.3, 0], [0, 0, -0.25], [0.5, 0.28 * br, 1.05]],
    [S.sph(r * 0.13, 8, 6), 'eye', [x + r * 0.84, y + r * 0.1, r * 0.3]],
    [S.sph(r * 0.13, 8, 6), 'eye', [x + r * 0.84, y + r * 0.1, -r * 0.3]],
    // nose
    [S.cone(r * 0.15, r * 0.4, 7), 'skin', [x + r * 0.98, y - r * 0.08, 0], [0, 0, -PI / 2 - 0.35], [1, 1, 0.8]],
    // soft cheeks and ears
    [S.sph(r * 0.3, 10, 8), 'skin', [x + r * 0.55, y - r * 0.22, r * 0.45]], [S.sph(r * 0.3, 10, 8), 'skin', [x + r * 0.55, y - r * 0.22, -r * 0.45]],
    [S.sph(r * 0.26, 8, 6), 'skin', [x - r * 0.05, y, r * 0.9], 0, [0.6, 1, 0.45]], [S.sph(r * 0.26, 8, 6), 'skin', [x - r * 0.05, y, -r * 0.9], 0, [0.6, 1, 0.45]],
  ];
  if (o.beard) P.push(
    // a big forked beard and a moustache over it
    [S.cone(r * 0.75, r * 1.9, 9), 'beard', [x + r * 0.62, y - r * 1.0, r * 0.22], [PI, 0, -0.18], [0.6, 0.9, 0.9]],
    [S.cone(r * 0.75, r * 1.9, 9), 'beard', [x + r * 0.62, y - r * 1.0, -r * 0.22], [PI, 0, -0.18], [0.6, 0.9, 0.9]],
    [S.sph(r * 0.72, 12, 8), 'beard', [x + r * 0.5, y - r * 0.48, 0], 0, [0.7, 0.75, 1.05]],
    [S.tor(r * 0.38, r * 0.13, 5, 10, PI), 'beard', [x + r * 0.86, y - r * 0.3, 0], [0, PI / 2, PI], [1, 1, 1]],
  );
  else P.push(
    [S.box(r * 0.5, r * 0.5, r * 0.9), 'skin', [x + r * 0.58, y - r * 0.68, 0], [0, 0, 0.25]],
    [S.box(r * 0.1, r * 0.08, r * 0.55), 'mouth', [x + r * 0.92, y - r * 0.5, 0], [0, 0, 0.2]],
  );
  return P.map(q => { q = q.slice(); while (q.length < 6) q.push(undefined); q[6] = 'head'; return q; });
}

/* ---------- emblems painted on cloth ---------- */
function sunEmblem(g, cx, cy, r) {
  g.fillStyle = '#f2c14e'; g.strokeStyle = '#7a5a1c'; g.lineWidth = r * 0.08;
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a - 0.12) * r * 0.55, cy + Math.sin(a - 0.12) * r * 0.55); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a + 0.12) * r * 0.55, cy + Math.sin(a + 0.12) * r * 0.55); g.fill(); }
  g.beginPath(); g.arc(cx, cy, r * 0.5, 0, 7); g.fill(); g.stroke();
}
function thornEmblem(g, cx, cy, r) {
  g.fillStyle = '#1e1a16'; g.strokeStyle = '#e8dcc0'; g.lineWidth = r * 0.07;
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 - PI / 2; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a + PI / 6) * r * 0.38, cy + Math.sin(a + PI / 6) * r * 0.38); } g.closePath(); g.fill(); g.stroke();
}
const TEAM = [{c: '#3a5f9e', trim: '#e2b23e', em: sunEmblem}, {c: '#9a2c3e', trim: '#2a2420', em: thornEmblem}];

/* ---------- Varka the Cleaver (hero) ---------- */
function varka(team) {
  const tm = TEAM[team];
  const at = A.atlas(640, 5, [
    ['face', 'face', {skin: '#c98d5f', beard: '#c4542a', eyeY: 0.56, eyes: '#3a2a20'}],
    ['eye', 'eye', {white: '#1e140e', iris: '#3a2618'}],
    ['beard', 'fur', {c: '#c4542a'}],
    ['mouth', 'leather', {c: '#4a2418'}],
    ['leather', 'leather', {c: '#6b4a33', stitch: [0.3, 0.7]}],
    ['fur', 'fur', {c: '#d9c8a8'}],
    ['helm', 'metal', {c: '#6a6c72', rivets: 5, trim: '#8a6a3a'}],
    ['bone', 'bone', {c: '#e8dcc0'}],
    ['blade', 'blade', {c: '#c9cfd6'}],
    ['wood', 'planks', {c: '#5a3d24', n: 2}],
    ['cape', 'cloth', {c: tm.c, trim: tm.trim, emblem: tm.em, emY: 0.4}],
    ['skin', 'leather', {c: '#c98d5f'}],
    ['trousers', 'cloth', {c: '#5a4030', folds: 8}],
    ['boot', 'leather', {c: '#3a2a1c'}],
    ['gold', 'gold', {}],
    ['iron', 'metal', {c: '#8a8f98'}],
    ['rope', 'rope', {c: '#8a6a45'}],
    ['strap', 'leather', {c: '#3f2a1c', stitch: [0.5]}],
    ['team', 'cloth', {c: tm.c, folds: 3}],
  ], 11 + team);
  const t = at.tiles;
  // Proportions after classic RTS heroes: a small head set low and forward between huge shoulders,
  // a V-shaped chest over a narrow waist, long thick arms with big fists, short heavy legs, big boots.
  const torso = ([
    // waist and belt
    [S.cyl(3.6, 3.3, 3.2, 8), 'leather', [0, 1.3, 0], 0, [0.9, 1, 1.15]],
    [S.tor(3.6, 0.8, 4, 10), 'strap', [0, 1.6, 0], [PI / 2, 0, 0], [0.9, 1.15, 1]],
    [S.box(1.4, 2.6, 3), 'gold', [3.4, 1.6, 0]],
    // V chest: narrow at the belt, very wide at the shoulders, pitched forward
    [S.cyl(6.6, 3.6, 9.5, 8), 'leather', [0.4, 7.4, 0], [0, 0, -0.12], [0.78, 1, 1.25]],
    [S.sph(6.6, 8, 6, 0, PI * 2, 0, PI / 2), 'leather', [0.9, 12.1, 0], [0, 0, -0.12], [0.78, 0.42, 1.25]],
    // chest straps and a bone boss
    [S.box(1.2, 12, 1.6), 'strap', [4.6, 7.5, 0], [0.75, 0, 0.1]],
    [S.box(1.2, 12, 1.6), 'strap', [4.6, 7.5, 0], [-0.75, 0, 0.1]],
    [S.sph(1.7, 6, 5), 'bone', [5.3, 7.8, 0]],
    // fur collar
    [S.tor(4.4, 1.6, 4, 10), 'fur', [0.6, 12.6, 0], [PI / 2, 0, -0.12], [1, 1.2, 1]],
    // head: small, low and forward
    ...head({x: 2.6, y: 14.6, r: 3.0, beard: true, brow: 1.5}),
    // helmet with big horns
    [S.lathe([[0.1, 3.6], [1.8, 3.4], [3.4, 2.5], [4.3, 1.1], [4.5, 0], [4.6, -0.3]], 8), 'helm', [2.2, 16.3, 0], [0, 0, 0.12], [0.75, 0.72, 0.75]],
    [S.tor(3.45, 0.45, 4, 10), 'gold', [2.2, 16.2, 0], [PI / 2, 0, 0.12]],
    [S.horn([[0, 0, 0], [0.4, 1.6, 2.8], [2, 5, 4.8], [4.4, 8, 5]], 1.3), 'bone', [2, 17.2, 2.6]],
    [S.horn([[0, 0, 0], [0.4, 1.6, -2.8], [2, 5, -4.8], [4.4, 8, -5]], 1.3), 'bone', [2, 17.2, -2.6]],
    // huge fur and bone shoulder pads with spikes
    [S.sph(4.8, 8, 6, 0, PI * 2, 0, PI / 1.7), 'fur', [0.4, 11, 7.8], [0.2, 0, 0], [1.15, 0.85, 1]],
    [S.sph(4.8, 8, 6, 0, PI * 2, 0, PI / 1.7), 'fur', [0.4, 11, -7.8], [-0.2, 0, 0], [1.15, 0.85, 1]],
    [S.sph(4.1, 8, 6, 0, PI * 2, 0, PI / 2), 'bone', [0.4, 12.2, 8.2], [0.25, 0, 0], [1.15, 0.75, 1]],
    [S.sph(4.1, 8, 6, 0, PI * 2, 0, PI / 2), 'bone', [0.4, 12.2, -8.2], [-0.25, 0, 0], [1.15, 0.75, 1]],
    [S.cone(1.1, 5, 5), 'bone', [1.2, 15, 9.4], [0.45, 0, -0.1]], [S.cone(1.1, 5, 5), 'bone', [-1.4, 14.6, 9.2], [0.5, 0, 0.35]],
    [S.cone(1.1, 5, 5), 'bone', [1.2, 15, -9.4], [-0.45, 0, -0.1]], [S.cone(1.1, 5, 5), 'bone', [-1.4, 14.6, -9.2], [-0.5, 0, 0.35]],
    // cape
    [S.cyl(6.6, 8, 14, 8, 1), 'cape', [-1.4, 5.2, 0], [0, PI, 0], [0.55, 1, 1.2]],
    // loincloth front and back
    [S.box(0.5, 6.4, 4.4), 'team', [3.2, -1.9, 0], [0, 0, 0.12]],
    [S.box(0.5, 6.4, 4.6), 'trousers', [-3.4, -1.9, 0], [0, 0, -0.12]],
  ].map(p => p[0].type === 'CylinderGeometry' && p[1] === 'cape' ? [new T.CylinderGeometry(6.6, 8, 14, 8, 1, true, PI * 0.15, PI * 0.7), ...p.slice(1)] : p));
  const arm = (right) => ([
    [S.sph(2.6, 8, 6), 'skin', [0, -0.8, 0]],
    [S.cyl(2.5, 2.1, 5, 8), 'skin', [0, -3.4, 0]],
    // big forearm with a bracer, then a big fist
    [S.cyl(2.7, 2.2, 6, 8), 'skin', [0.2, -8.4, 0]],
    [S.cyl(2.9, 2.5, 3.6, 8), 'strap', [0.2, -9.4, 0]],
    [S.tor(2.8, 0.45, 4, 10), 'iron', [0.2, -7.8, 0], [PI / 2, 0, 0]],
    [S.box(3.8, 3.4, 3.4), 'skin', [0.8, -12.6, 0]],
  ].concat(right ? [
    // the cleaver: oversized, as hero weapons are
    [S.cyl(0.8, 0.8, 30, 6), 'wood', [9, -12.6, 0], [0, 0, -PI / 2]],
    [S.cyl(1, 1, 5, 6), 'rope', [1, -12.6, 0], [0, 0, -PI / 2]],
    [S.sph(1.3, 6, 5), 'iron', [-6, -12.6, 0]],
    [S.slab([[0, 0], [11, 0], [13, 2.5], [12.5, 9], [10, 12.5], [6, 11], [4, 12.4], [0, 9]], 1.2, 0.3), 'blade', [16.5, -18, 0], 0, [1.05, 1.05, 1]],
    [S.box(1.8, 3.2, 1.8), 'iron', [17, -11.2, 0]],
  ] : [
    [S.cyl(3, 2.7, 4, 8), 'iron', [0.2, -9.2, 0]],
  ]));
  const leg = ([
    [S.cyl(2.8, 2.3, 6.2, 8), 'trousers', [0, -2.8, 0]],
    [S.cyl(2.3, 2.1, 4, 8), 'trousers', [0, -7, 0]],
    // big boots with fur cuffs
    [S.cyl(2.8, 2.6, 3.6, 8), 'boot', [0.3, -9.6, 0]],
    [S.tor(2.7, 1, 4, 10), 'fur', [0.3, -7.9, 0], [PI / 2, 0, 0]],
    [S.sph(2.9, 8, 6, 0, PI * 2, 0, PI / 2), 'boot', [2, -11.4, 0], 0, [1.9, 0.8, 1.1]],
    [S.box(7, 0.9, 4.6), 'strap', [1.6, -11.4, 0]],
  ]);
  return bipedGroup(at, {torso, armL: arm(false), armR: arm(true), leg, hipY: 11, sw: 8.6, sh: 10, legZ: 3.1, top: 27, neck: [1.8, 12.8], lean: 0.42, crouch: 0.6});
}

/* ---------- Sunward pikeman (soldier) ---------- */
function pikeman() {
  const at = A.atlas(320, 4, [
    ['face', 'face', {skin: '#e3b48a', eyeY: 0.55, hair: '#6b4a2b', hairTo: 0.32}],
    ['eye', 'eye', {white: '#1e140e', iris: '#2a2030'}],
    ['mouth', 'leather', {c: '#6a3020'}],
    ['beard', 'fur', {c: '#6b4a2b'}],
    ['mail', 'metal', {c: '#aeb6bf'}],
    ['tabard', 'cloth', {c: '#3a5f9e', trim: '#e2b23e', trimAt: [0.86], emblem: sunEmblem, emY: 0.4}],
    ['steel', 'metal', {c: '#c3cad2', rivets: 4, trim: '#e2b23e'}],
    ['gold', 'gold', {}],
    ['wood', 'planks', {c: '#7a5535', n: 2}],
    ['trousers', 'cloth', {c: '#4a5a78', folds: 6}],
    ['boot', 'leather', {c: '#4a3424'}],
    ['skin', 'leather', {c: '#e3b48a'}],
    ['shield', 'cloth', {c: '#3a5f9e', trim: '#e2b23e', trimAt: [0.02, 0.91], emblem: sunEmblem, emY: 0.5}],
    ['strap', 'leather', {c: '#5a3d24', stitch: [0.5]}],
    ['blade', 'blade', {c: '#dfe4ea'}],
  ], 21);
  const t = at.tiles;
  const torso = ([
    [S.cyl(3.4, 3.2, 3, 8), 'mail', [0, 1.3, 0], 0, [0.88, 1, 1.15]],
    [S.tor(3.4, 0.6, 4, 10), 'strap', [0, 1.6, 0], [PI / 2, 0, 0], [0.88, 1.15, 1]],
    // V chest in mail under the tabard
    [S.cyl(5.4, 3.5, 9, 8), 'mail', [0.2, 7, 0], [0, 0, -0.08], [0.8, 1, 1.2]],
    [S.box(0.5, 11.5, 6.4), 'tabard', [3.7, 4.6, 0], [0, 0, 0.1]],
    [S.box(0.5, 11.5, 6.4), 'tabard', [-3.6, 4.6, 0], [0, 0, -0.04]],
    [S.sph(5.4, 8, 6, 0, PI * 2, 0, PI / 2), 'mail', [0.5, 11.4, 0], [0, 0, -0.08], [0.8, 0.4, 1.2]],
    // gorget, a small head set forward, kettle helmet with a wide brim
    [S.cyl(2.6, 3, 1.6, 8), 'steel', [1, 12.3, 0]],
    ...head({x: 2, y: 14.3, r: 2.7, brow: 1.2}),
    [S.lathe([[0.1, 3.6], [1.7, 3.4], [3, 2.5], [3.7, 1], [3.8, 0]], 8), 'steel', [1.7, 15.6, 0], [0, 0, 0.1], [0.82, 0.8, 0.82]],
    [S.cyl(5.4, 5.4, 0.6, 10), 'steel', [1.7, 15.7, 0], [0, 0, 0.1]],
    [S.tor(5.4, 0.35, 4, 10), 'gold', [1.7, 15.7, 0], [PI / 2, 0, 0.1]],
    [S.cone(0.6, 2.4, 5), 'gold', [1.4, 19, 0]],
    // big shoulder plates
    [S.sph(3.8, 8, 6, 0, PI * 2, 0, PI / 2), 'steel', [0.3, 10.8, 6.4], [0.3, 0, 0], [1.15, 0.8, 1]],
    [S.sph(3.8, 8, 6, 0, PI * 2, 0, PI / 2), 'steel', [0.3, 10.8, -6.4], [-0.3, 0, 0], [1.15, 0.8, 1]],
  ]);
  const arm = (right) => ([
    [S.cyl(1.9, 1.7, 4.6, 8), 'mail', [0, -2.8, 0]],
    [S.cyl(2.1, 1.8, 5.4, 8), 'steel', [0.1, -8, 0]],
    [S.box(2.8, 2.6, 2.6), 'strap', [0.5, -11.4, 0]],
  ].concat(right ? [
    [S.cyl(0.5, 0.5, 50, 5), 'wood', [13, -11.4, 0], [0, 0, -PI / 2]],
    [S.slab([[0, -1.6], [7, 0], [0, 1.6]], 0.5), 'blade', [38, -11.4, 0]],
    [S.box(1.4, 2, 2), 'steel', [37.6, -11.4, 0]],
    [S.tor(0.7, 0.3, 4, 8), 'gold', [36.6, -11.4, 0], [0, PI / 2, 0]],
  ] : [
    // a big round shield on the forearm
    [S.cyl(6.2, 6.2, 0.9, 12), 'shield', [2.5, -8, -1.6], [0, 0, PI / 2]],
    [S.tor(6.2, 0.5, 4, 12), 'gold', [2.5, -8, -1.6], [0, PI / 2, 0]],
    [S.sph(1.5, 8, 5, 0, PI * 2, 0, PI / 2), 'gold', [3.1, -8, -1.6], [0, 0, -PI / 2]],
  ]));
  const leg = ([
    [S.cyl(2.3, 1.9, 6, 8), 'trousers', [0, -3, 0]],
    [S.cyl(1.9, 1.8, 3.6, 8), 'trousers', [0, -6.8, 0]],
    [S.cyl(2.3, 2.3, 1.8, 8), 'steel', [0.1, -5.2, 0]],
    [S.cyl(2.3, 2.2, 3.2, 8), 'boot', [0.3, -9.4, 0]],
    [S.sph(2.4, 8, 6, 0, PI * 2, 0, PI / 2), 'boot', [1.7, -11, 0], 0, [1.8, 0.75, 1.05]],
  ]);
  return bipedGroup(at, {torso, armL: arm(false), armR: arm(true), leg, hipY: 11, sw: 7, sh: 9.7, legZ: 2.7, top: 22, neck: [1.2, 12.4], lean: 0.2, crouch: 0.4});
}

// Joints: hips > legL/legR (thigh) > shinL/shinR (knee) > footL/footR (ankle), hips > torso > head (neck), torso > armL/armR (shoulder) > foreL/foreR (elbow).
// Pieces are given in one list per limb; each goes to the joint its centre is on.
const KNEE = -5.6, ANKLE = -10, FOOT = -10.5, ELBOW = -5.2;   // pieces centred below FOOT turn with the ankle
function atlasMat(at) {
  if (at.mat) return at.mat;
  const tex = new T.CanvasTexture(at.canvas); tex.name = 'atlas'; tex.format = T.RGBFormat;   // RGB makes the exporter store a JPEG, a quarter of the size
  at.mat = new T.MeshLambertMaterial({map: tex}); at.mat.name = 'atlas'; return at.mat;
}
function bipedGroup(at, o) {
  const mat = atlasMat(at);
  const t = at.tiles;
  const mesh = (list, name, dy, dx) => { const m = new T.Mesh(parts(t, list.map(q => { const r = q.slice(); const pp = (r[2] || [0, 0, 0]); r[2] = [pp[0] - (dx || 0), pp[1] - (dy || 0), pp[2]]; return r; })), mat); m.name = name + 'Mesh'; return m; };
  const grp = (name, parent, x, y, z) => { const g = new T.Group(); g.name = name; g.position.set(x || 0, y || 0, z || 0); parent.add(g); return g; };
  const yOf = q => (q[2] || [0, 0, 0])[1];
  const root = new T.Group(); root.name = 'unit';
  const hips = grp('hips', root, 0, o.hipY, 0);
  const torso = grp('torso', hips);
  const isHead = q => q[6] ? q[6] === 'head' : yOf(q) >= 15.5;   // a tag ('head', 'torso', 'hips') wins over the height
  const low = o.torso.filter(q => q[6] === 'hips'); if (low.length) hips.add(mesh(low, 'hips'));
  torso.add(mesh(o.torso.filter(q => !isHead(q) && q[6] !== 'hips'), 'torso'));
  const neck = o.neck || [0.5, 13];
  const head = grp('head', torso, neck[0], neck[1], 0); head.add(mesh(o.torso.filter(isHead), 'head', neck[1], neck[0]));
  if (o.leg) for (const [n, z, side] of [['legL', -o.legZ, 'L'], ['legR', o.legZ, 'R']]) {
    const l = grp(n, hips, 0, 0, z); l.add(mesh(o.leg.filter(q => yOf(q) > KNEE), n));
    const s = grp('shin' + side, l, 0, KNEE, 0); s.add(mesh(o.leg.filter(q => yOf(q) <= KNEE && yOf(q) > FOOT), 'shin' + side, KNEE));
    const f = grp('foot' + side, s, 0, ANKLE - KNEE, 0); f.add(mesh(o.leg.filter(q => yOf(q) <= FOOT), 'foot' + side, ANKLE));
  }
  for (const [n, z, list, side] of [['armL', -o.sw, o.armL, 'L'], ['armR', o.sw, o.armR, 'R']]) {
    const a = grp(n, torso, 0, o.sh, z); a.add(mesh(list.filter(q => yOf(q) > ELBOW), n));
    const f = grp('fore' + side, a, 0, ELBOW, 0); f.add(mesh(list.filter(q => yOf(q) <= ELBOW), 'fore' + side, ELBOW));
  }
  root.userData = {top: o.top, lean: o.lean || 0, crouch: o.crouch || 0};
  return root;
}

/* ---------- Sunward tower ---------- */
// buildings use tiling textures (one per material) instead of an atlas: they are big and the stone has to repeat
function tileTex(paint, size, rep, seed) {
  const c = A.canvas(size), g = c.getContext('2d');
  paint(A.Painter(g, 0, 0, size, size, seed || 5, true), g);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.format = T.RGBFormat; return t;
}
// stone blocks that tile: every block is also drawn one tile-width to the side
function stoneTile(P, g, o) {
  const {w, h, R} = P, rows = o.rows, cols = o.cols, base = A.hex(o.c), rh = h / rows, bw = w / cols;
  g.fillStyle = A.rgba(A.shade(base, -0.5)); g.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const col = A.shade(base, (R() - 0.5) * 0.24), crack = R() < 0.3, cr = [R(), R(), R(), R()];
    for (const ox of [-w, 0, w]) {
      const bx = c * bw + (r % 2) * bw / 2 + 2 + ox, by = r * rh + 2, ww = bw - 4, hh = rh - 4;
      g.fillStyle = A.rgba(col); g.fillRect(bx, by, ww, hh);
      const gr = g.createLinearGradient(0, by, 0, by + hh); gr.addColorStop(0, A.rgba(A.shade(col, 0.3), 0.9)); gr.addColorStop(0.3, A.rgba(col, 0)); gr.addColorStop(1, A.rgba(A.shade(col, -0.35), 0.9)); g.fillStyle = gr; g.fillRect(bx, by, ww, hh);
      g.fillStyle = A.rgba(A.shade(col, 0.45), 0.6); g.fillRect(bx + 1, by, ww - 2, 1.5);
      if (crack) { g.strokeStyle = A.rgba(A.shade(col, -0.55), 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(bx + cr[0] * ww, by); g.lineTo(bx + cr[1] * ww, by + hh * 0.5); g.lineTo(bx + cr[2] * ww, by + hh); g.stroke(); }
    }
  }
  P.blotch(base, 30, 0.12, 0.25); P.specks(A.shade(base, -0.4), 200, 0.9, 0.5);
  if (o.moss) { P.blotch('#5f7d35', 14, 0.08, 0.5); P.specks('#7a9a40', 80, 1.2, 0.6); }
}
function towerSun() {
  const stone = new T.MeshLambertMaterial({map: tileTex((P, g) => stoneTile(P, g, {rows: 6, cols: 4, c: '#cfc3a8', moss: 1}), 256, 0, 31)}); stone.name = 'stone';
  const dark = new T.MeshLambertMaterial({map: tileTex((P, g) => stoneTile(P, g, {rows: 4, cols: 3, c: '#9d927c', moss: 1}), 256, 0, 32)}); dark.name = 'darkstone';
  const roof = new T.MeshLambertMaterial({map: tileTex(P => A.MAT.shingles(P, {c: '#3a5f9e', rows: 8, cols: 8}), 256, 0, 33)}); roof.name = 'roof';
  const wood = new T.MeshLambertMaterial({map: tileTex(P => A.MAT.planks(P, {c: '#6b4a2b', n: 4, nails: 1}), 128, 0, 34)}); wood.name = 'wood';
  const gold = new T.MeshLambertMaterial({map: tileTex(P => A.MAT.gold(P, {}), 64, 0, 35)}); gold.name = 'gold';
  const win = new T.MeshLambertMaterial({map: tileTex(P => A.MAT.window(P), 64, 0, 36), emissive: 0x3a2008}); win.name = 'window';
  const banner = new T.MeshLambertMaterial({map: (() => { const c = A.canvas(128, 256), g = c.getContext('2d'); A.MAT.cloth(A.Painter(g, 0, 0, 128, 256, 37), {c: '#3a5f9e', trim: '#e2b23e', trimAt: [0.02, 0.9], emblem: sunEmblem, emY: 0.42}); return new T.CanvasTexture(c); })(), side: T.DoubleSide}); banner.name = 'banner';
  const g = new T.Group(); g.name = 'tower';
  const add = (geo, mat, pos, rot, rep) => { if (rep) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep[0], uv.getY(i) * rep[1]); } const m = new T.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); g.add(m); return m; };
  // battered plinth, shaft with a slight taper, a machicolated gallery, a tall roof
  add(new T.CylinderGeometry(23, 27, 9, 12), dark, [0, 4.5, 0], 0, [4, 0.6]);
  add(new T.CylinderGeometry(20, 23, 6, 12), dark, [0, 11.5, 0], 0, [4, 0.4]);
  add(new T.CylinderGeometry(17, 19.5, 46, 12, 1), stone, [0, 37, 0], 0, [3, 3]);
  add(new T.CylinderGeometry(19.5, 19.5, 2.5, 12), dark, [0, 25, 0], 0, [4, 0.2]);
  // corbels under the gallery
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; add(new T.BoxGeometry(3, 5, 4), dark, [Math.cos(a) * 18.5, 59, Math.sin(a) * 18.5], [0, -a, 0]); }
  add(new T.CylinderGeometry(22.5, 22.5, 3, 12), dark, [0, 62.5, 0], 0, [4, 0.25]);
  add(new T.CylinderGeometry(21.5, 21.5, 7, 12, 1, true), stone, [0, 67, 0], 0, [4, 0.6]);
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * PI * 2; add(new T.BoxGeometry(5.5, 5, 4.5), stone, [Math.cos(a) * 21.5, 72.5, Math.sin(a) * 21.5], [0, -a, 0], [0.5, 0.5]); }
  add(new T.CylinderGeometry(18, 18, 1.5, 12), wood, [0, 64.5, 0], 0, [3, 0.2]);
  // posts holding the roof
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; add(new T.CylinderGeometry(1, 1, 12, 6), wood, [Math.cos(a) * 15, 70, Math.sin(a) * 15]); }
  add(new T.ConeGeometry(23, 28, 12, 2, true), roof, [0, 90, 0], 0, [5, 3]);
  add(new T.ConeGeometry(23.5, 3, 12, 1, true), roof, [0, 76.5, 0], 0, [5, 0.4]);
  add(new T.CylinderGeometry(0.7, 0.9, 14, 6), wood, [0, 109, 0]);
  add(new T.SphereGeometry(1.8, 10, 8), gold, [0, 104, 0]);
  add(new T.ConeGeometry(1.6, 4, 8), gold, [0, 117, 0]);
  // gold band, door, arrow slits, hanging banners
  add(new T.CylinderGeometry(19.6, 19.6, 1.6, 12, 1, true), gold, [0, 54, 0], 0, [6, 1]);
  add(new T.BoxGeometry(1.5, 12, 8), wood, [22.6, 15, 0], [0, 0, 0.15]);
  add(new T.TorusGeometry(4, 0.7, 5, 12, PI), dark, [23.2, 21, 0], [0, PI / 2, 0]);
  for (const a of [0.7, 2.2, 3.4, 4.6]) add(new T.BoxGeometry(1, 7, 2.2), win, [Math.cos(a) * 18.1, 44, Math.sin(a) * 18.1], [0, -a, 0]);
  for (const a of [PI * 0.25, PI * 1.25]) { const m = add(new T.PlaneGeometry(9, 20), banner, [Math.cos(a) * 19.8, 42, Math.sin(a) * 19.8], [0, -a + PI / 2, 0]); m.rotation.order = 'YXZ'; }
  g.userData = {top: 110};
  return g;
}

root.ValeModels = {varka, pikeman, towerSun};
root.ValeKit = {S, head, place, merge, parts, bipedGroup, atlasMat, sunEmblem, thornEmblem, tileTex, stoneTile, KNEE, ELBOW};
})(typeof window !== 'undefined' ? window : globalThis);
