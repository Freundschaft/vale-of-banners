// Vale of Banners: 3D renderer (three.js r128). Most models are built from primitives in code; the detailed
// ones are made ahead of time by tools/art/build.html and loaded from assets/ (loadArt), with the code-built
// model as the fallback if a file is missing.
// Reads the sim state G each frame; never changes it. Exposes window.R3.
(() => {
'use strict';
const T = THREE;
const PAD = 400, TS = 0.5;
const PI = Math.PI;
let C = null, H = () => 0, AF = 1;   // AF: how many times larger the map is than the first one, for scattering things
let hemi, amb, fogTex = null, fogW = 0, fogH = 0, fogCell = 40, fogVis = null, fogCur = null, fogBytes = null, dayF = 1;
let renderer, scene, camera, sun, canvas, labelsEl, terrainCanvas, water, fountainGlow = [];
const target = new T.Vector3(0, 0, 0);
let jump = false, rel = 0.75, zMax = 1.5, zoom = rel * zMax, lastG = null, lastGid = undefined, now = 0, simT = 0, idleT = 0;
const views = new Map(), ghosts = [];
let hoverId = 0, pickId = 0, heroSel = true;
const ringScale = t => t.kind === 'castle' ? 3.6 : t.kind === 'hero' ? 1.2 : (t.r || 12) / 12 + (['tower', 'barracks'].includes(t.kind) ? 0.8 : 0);

/* ======================= geometry kit ======================= */
// fog of war: every world material is darkened where the player's side cannot see
const fogU = {fogMap: {value: null}, fogK: {value: new T.Vector2(1, 1)}, fogOn: {value: 1}};
// portraits and icons are drawn with the fog switched off
const noFog = f => { fogU.fogOn.value = 0; try { f(); } finally { fogU.fogOn.value = 1; } };
function fogPatch(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.fogMap = fogU.fogMap; sh.uniforms.fogK = fogU.fogK; sh.uniforms.fogOn = fogU.fogOn;
    sh.vertexShader = 'varying vec2 vFogUv;\nuniform vec2 fogK;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 fwp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  fwp = instanceMatrix * fwp;
  #endif
  fwp = modelMatrix * fwp;
  vFogUv = vec2(fwp.x * fogK.x, fwp.z * fogK.y);`);
    sh.fragmentShader = 'varying vec2 vFogUv;\nuniform sampler2D fogMap;\nuniform float fogOn;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `float fv_ = max(texture2D(fogMap, vFogUv).r, 1.0 - fogOn); float gy_ = dot(gl_FragColor.rgb, vec3(0.3, 0.55, 0.15)); gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, vec3(gy_), 0.6) * vec3(0.15, 0.17, 0.24), gl_FragColor.rgb, fv_);
  #include <fog_fragment>`);
  };
  mat.customProgramCacheKey = () => 'fogwar';
  return mat;
}
const V = fogPatch(new T.MeshLambertMaterial({vertexColors: true}));
// cloth in the wind: uv.y is 1 where it is held and 0 at the loose end. amp: how far it swings, lean: how much of that is away from the wall
const windT = {value: 0};
function windMat(o, amp, lean) {
  const m = fogPatch(new T.MeshLambertMaterial(Object.assign({side: T.DoubleSide}, o))), base = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    base(sh); sh.uniforms.windT = windT; sh.uniforms.windK = {value: new T.Vector2(amp, lean)};
    sh.vertexShader = 'uniform float windT;\nuniform vec2 windK;\nattribute vec2 loose;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  float wl = 1.0 - loose.y, wp = windT * 3.1 - wl * 5.2 + loose.x * 1.7 + dot(position.xz, vec2(0.05, 0.035)) + dot(modelMatrix[3].xz, vec2(0.031, 0.047));
  float gust = 0.75 + 0.25 * sin(windT * 0.7 + modelMatrix[3].x * 0.01);
  vec3 wn = objectNormal; objectNormal = normalize(wn + vec3(0.0, 1.3, 0.0) + (vec3(-wn.z, 0.0, wn.x) * 0.45 + vec3(0.0, 0.5, 0.0)) * cos(wp) * smoothstep(0.0, 0.5, wl) * gust);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed += wn * (sin(wp) + 0.35 * sin(wp * 1.9 + loose.x * 4.0) + windK.y) * wl * windK.x * gust;`);
  };
  m.customProgramCacheKey = () => 'wind'; return m;
}
const bannerMats = new Map();
function bannerMesh(o) { const map = o.material.map; if (!bannerMats.has(map)) { map.encoding = T.LinearEncoding; map.needsUpdate = true; bannerMats.set(map, windMat({map}, 2, 1.35)); } o.material = bannerMats.get(map); o.geometry.setAttribute('loose', o.geometry.attributes.uv); }
// Leaves and needles: cut-out pictures, lit alike from both sides, and the crowns lean and tremble in the wind. Only the crown moves,
// more the higher it is; every tree by its own beat (its place on the map)
const LEAF = [];
function leafMat(map) {
  map.encoding = T.LinearEncoding; map.anisotropy = 4; map.needsUpdate = true;
  const m = fogPatch(new T.MeshLambertMaterial({map, vertexColors: true, alphaTest: 0.4, side: T.DoubleSide})), base = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    base(sh); sh.uniforms.windT = windT; sh.fragmentShader = sh.fragmentShader.replace(/gl_FrontFacing/g, 'true');
    sh.vertexShader = 'uniform float windT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  vec2 at_ = instanceMatrix[3].xz; float up_ = clamp((transformed.y - 14.0) / 46.0, 0.0, 1.3), gu_ = 0.6 + 0.4 * sin(windT * 0.45 + at_.x * 0.004);
  transformed.xz += up_ * up_ * gu_ * vec2(sin(windT * 1.15 + at_.x * 0.013 + at_.y * 0.009), 0.7 * sin(windT * 0.9 + at_.y * 0.012 + 1.3)) * 1.7;
  transformed += up_ * gu_ * 0.5 * sin(windT * 3.4 + dot(position, vec3(0.31, 0.23, 0.27)) + at_.x) * normalize(position + vec3(0.01));
  #endif`);
  };
  m.customProgramCacheKey = () => 'leaf'; return m;
}
function leafMesh(o) { const map = o.material.map; o.material = leafMat(map); o.userData.shade = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map, alphaTest: 0.4, side: T.DoubleSide}); }
const glowCache = {};
const GLOW = c => glowCache[c] || (glowCache[c] = new T.MeshBasicMaterial({color: c}));
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
function shape(k, a) {
  switch (k) {
    case 'box': return new T.BoxGeometry(a[0], a[1], a[2]);
    case 'cyl': return new T.CylinderGeometry(a[0], a[1], a[2], a[3] || 8);
    case 'cone': return new T.ConeGeometry(a[0], a[1], a[2] || 8);
    case 'sph': return new T.SphereGeometry(a[0], a[1] || 8, a[2] || 6);
    case 'ico': return new T.IcosahedronGeometry(a[0], a[1] || 0);
    case 'dod': return new T.DodecahedronGeometry(a[0], 0);
    case 'tor': return new T.TorusGeometry(a[0], a[1], a[2] || 5, a[3] || 12, a[4] || PI * 2);
  }
  throw new Error('shape ' + k);
}
function prep(g, col, m) {
  g = g.index ? g.toNonIndexed() : g;
  g.applyMatrix4(m);
  const n = g.attributes.position.count, c = new T.Color(col), arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(arr, 3));
  return g;
}
function mergeGeos(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeVertexNormals(); out.computeBoundingSphere();
  return out;
}
// item: [shape, args, colour, pos, rot, scale]
function P(items) {
  return mergeGeos(items.map(([k, a, col, pos, rot, scl]) => {
    _m.compose(_p.set(...(pos || [0, 0, 0])), _q.setFromEuler(_e.set(...(rot || [0, 0, 0]))), _s.set(...(scl || [1, 1, 1])));
    return prep(shape(k, a), col, _m);
  }));
}
const GC = new Map();
const geo = (key, fn) => { if (!GC.has(key)) GC.set(key, fn()); return GC.get(key); };
function mesh(g, mat, shadow) { const m = new T.Mesh(g, mat || V); m.castShadow = shadow !== false; return m; }
function grp(parent, x, y, z) { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; }
function attach(parent, g, x, y, z, mat) { const p = grp(parent, x, y, z); if (g) p.add(mesh(g, mat)); return p; }
function glowAt(parent, x, y, z, r, col) { const m = new T.Mesh(geo('glow' + r, () => new T.SphereGeometry(r, 10, 8)), GLOW(col)); m.position.set(x, y, z); parent.add(m); return m; }
function rig() { const root = new T.Group(), inner = grp(root); return {root, inner}; }
const ease = t => 1 - (1 - t) * (1 - t);
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const mir = items => items.map(([k, a, c, p, r, s]) => [k, a, c, p ? [p[0], p[1], -p[2]] : p, r ? [-r[0], -r[1], r[2]] : r, s]);

/* ======================= pre-built art (assets/) ======================= */
const ART = {}, GTEX = {};
const ART_FILES = {heroes: 'assets/models/heroes.glb', units: 'assets/models/units.glb', buildings: 'assets/models/buildings.glb', nature: 'assets/models/nature.glb'};
const GROUND_TEX = ['grass', 'dirt', 'cobble', 'mud', 'rock', 'water'];
const artMats = new Map();
// loaded models get the same lighting and fog of war as everything else
const LITE = document.documentElement.classList.contains('touch');   // phones and tablets: less memory and a weaker graphics chip
function artMaterial(old) {
  const map = old && old.map; const key = map ? map.uuid : 'plain:' + (old && old.color ? old.color.getHex() : 0);
  if (!artMats.has(key)) {
    if (map) { map.encoding = T.LinearEncoding; map.anisotropy = LITE ? 2 : 4; map.needsUpdate = true; }
    const m = fogPatch(new T.MeshLambertMaterial({map: map || null, color: map ? 0xffffff : (old && old.color ? old.color : 0xffffff), side: old ? old.side : T.FrontSide}));
    if (old && old.emissive) m.emissive = old.emissive.clone();
    artMats.set(key, m);
  }
  return artMats.get(key);
}
// a file with many models on one atlas: normals are rebuilt (flat), joints get their names back,
// and a hero's enemy version is the same mesh reading the next row of the atlas (tv: how high that row is, for heroes with a texture of their own)
function unpack(sc) {
  sc.traverse(o => { if (o.isMesh && !o.geometry.attributes.normal) o.geometry.computeVertexNormals(); if (o.userData.j) o.name = o.userData.j; });
  for (const m of sc.children.slice()) {
    const k = m.userData.key; if (!k) continue;
    if (!m.userData.teams) { ART[k] = m; continue; }
    ART[k + 0] = m; const e = ART[k + 1] = m.clone(true), tv = m.userData.tv; e.userData = m.userData;
    e.traverse(o => { if (!o.isMesh) return; const g = o.geometry, uv = g.attributes.uv; let a = null;
      for (let i = 0; i < uv.count; i++) if (tv ? uv.getY(i) > 1 - tv : uv.getX(i) < 0.5 && uv.getY(i) > 0.875) { a = a || uv.array.slice(); a[i * 2 + 1] -= tv || 0.125; }
      if (a) { o.geometry = g.clone(); o.geometry.setAttribute('uv', new T.BufferAttribute(a, 2)); } });
  }
}
// One draw per unit: the pieces of a model are fused into a single mesh whose vertices each follow one joint
// (rigid skinning), so a soldier with fourteen moving parts costs the graphics card one draw instead of fourteen.
const FUSED = new Map(), skinMats = new Map(), IDENT = new T.Matrix4();
function skinMat(m) { if (!skinMats.has(m)) skinMats.set(m, fogPatch(new T.MeshLambertMaterial({map: m.map, color: m.color, side: m.side, skinning: true}))); return skinMats.get(m); }
function fuse(src) {
  const bare = src.clone(true), joints = [], pieces = []; let mat = null;
  bare.traverse(o => { if (!o.isMesh) joints.push(o); });
  bare.traverse(o => { if (o.isMesh) { pieces.push([o, joints.indexOf(o.parent)]); mat = mat || o.material; } });
  const inv = joints.map(j => /^cape[1-3]$/.test(j.userData.j) ? new T.Matrix4().makeTranslation(0, j.userData.j.slice(4) * src.userData.capeLen / 4, 0) : IDENT);
  let n = 0; for (const [o] of pieces) n += (o.geometry.index || o.geometry.attributes.position).count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); let k = 0;
  for (const [o, j] of pieces) {
    o.updateMatrix(); let g = o.geometry.clone().applyMatrix4(o.matrix); if (g.index) g = g.toNonIndexed(); const c = g.attributes.position.count, cape = src.userData.capeLen && joints[j].userData.j === 'cape' ? [0, 1, 2, 3].map(q => joints.findIndex(x => x.userData.j === 'cape' + (q || ''))) : null;
    for (let i = 0; i < c; i++, k++) {
      for (let a = 0; a < 3; a++) { pos[k * 3 + a] = g.attributes.position.array[i * 3 + a]; }
      nor[k * 3] = g.attributes.normal.getX(i); nor[k * 3 + 1] = g.attributes.normal.getY(i); nor[k * 3 + 2] = g.attributes.normal.getZ(i);
      uv[k * 2] = g.attributes.uv.getX(i); uv[k * 2 + 1] = g.attributes.uv.getY(i); si[k * 4] = j; sw[k * 4] = 1;
      // cloth: each point follows the two joints of the cape nearest to it
      if (cape) { const u = cl(-g.attributes.position.getY(i) / src.userData.capeLen * 4 - 0.5, 0, 3), b = Math.min(2, Math.floor(u)); si[k * 4] = cape[b]; si[k * 4 + 1] = cape[b + 1]; sw[k * 4] = 1 - u + b; sw[k * 4 + 1] = u - b; }
    }
    o.parent.remove(o);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); g.computeBoundingSphere();
  return {bare, geo: g, mat: skinMat(mat), inv};
}
function artClone(key) {
  const src = ART[key]; if (!FUSED.has(key)) FUSED.set(key, fuse(src));
  const f = FUSED.get(key), m = f.bare.clone(true), joints = []; m.traverse(o => joints.push(o));
  const s = new T.SkinnedMesh(f.geo, f.mat); s.castShadow = true; s.frustumCulled = false;
  s.bind(new T.Skeleton(joints, f.inv), IDENT); m.add(s); return m;
}
// the box around a model as it is posed (a fused mesh's own box knows nothing of its joints)
function poseBox(o) {
  const b = new T.Box3(), v = new T.Vector3(); o.updateWorldMatrix(true, true);
  o.traverse(m => {
    if (m.isSkinnedMesh) { const p = m.geometry.attributes.position, j = m.geometry.attributes.skinIndex; for (let i = 0; i < p.count; i += 2) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.skeleton.boneInverses[j.getX(i)]).applyMatrix4(m.skeleton.bones[j.getX(i)].matrixWorld)); }
    else if (m.isMesh) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
  });
  return b;
}
function freeRig(R) { R.root.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
function artGlow(R, at, list) { for (const [j, x, y, z, r, c] of list || []) if (at[j]) glowAt(at[j], x, y, z, r, c); }
// a pre-built model that is not a biped (mounts, flyers, machines, beasts)
// Lit at night: the windows shine, and lanterns and fires throw warm light up the walls (strongest near the ground)
const nightU = {value: 0}, litMats = new Map(), glassMats = new Map();
function litWall(m) {
  if (!litMats.has(m)) {
    const n = fogPatch(new T.MeshLambertMaterial({map: m.map, color: m.color, side: m.side})), base = n.onBeforeCompile;
    n.onBeforeCompile = sh => {
      base(sh); sh.uniforms.nightU = nightU;
      sh.vertexShader = 'varying vec3 vWall;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWall = position;');
      sh.fragmentShader = 'uniform float nightU; varying vec3 vWall;\n' + sh.fragmentShader.replace('vec3 outgoingLight =', `float pool_ = 0.75 + 0.25 * sin(vWall.x * 0.11 + 0.7) * sin(vWall.z * 0.13 + 1.9);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.6, 0.27) * nightU * pool_ * (0.85 * exp(-max(vWall.y, 0.0) / 34.0) + 0.14);
  vec3 outgoingLight =`);
    };
    n.customProgramCacheKey = () => 'litwall'; litMats.set(m, n);
  }
  return litMats.get(m);
}
function litGlass(m) {
  if (!glassMats.has(m)) { const n = fogPatch(new T.MeshLambertMaterial({map: m.map, color: m.color, emissive: 0xffa640, emissiveMap: m.map})); glassMats.set(m, n); }
  return glassMats.get(m);
}
// a soft shine in front of every window: one set of points per model
const shineGeo = new Map(); let shineMat = null;
function windowShine(o) {
  if (!shineMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [k, v] of [[0, 1], [0.18, 0.62], [0.45, 0.2], [0.75, 0.05], [1, 0]]) q.addColorStop(k, `rgb(${Math.round(255 * v)},${Math.round(176 * v)},${Math.round(84 * v)})`); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    shineMat = fogPatch(new T.PointsMaterial({map: new T.CanvasTexture(c), size: 46, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0}));
  }
  if (!shineGeo.has(o.geometry)) {
    const P = o.geometry.attributes.position, spots = [], v = new T.Vector3(); o.updateMatrix();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrix); let s = spots.find(q => Math.hypot(q.a.x - v.x, q.a.y - v.y, q.a.z - v.z) < 16); if (!s) spots.push(s = {a: v.clone(), sum: new T.Vector3(), n: 0}); s.sum.add(v); s.n++; }
    const pos = []; for (const s of spots) { s.sum.divideScalar(s.n); const d = Math.hypot(s.sum.x, s.sum.z) || 1; pos.push(s.sum.x * (1 + 5 / d), s.sum.y, s.sum.z * (1 + 5 / d)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeBoundingSphere(); shineGeo.set(o.geometry, g);
  }
  const m = new T.Points(shineGeo.get(o.geometry), shineMat); m.renderOrder = 4; return m;
}
// moving parts of buildings, turned just before they are drawn: cogs tick on by one tooth, rings circle around a crystal
let moveT = 0;
function turn() {
  const {cog, ring} = this.userData;
  if (cog) { const u = moveT / 0.9, k = Math.floor(u), f = Math.min(1, (u - k) / 0.55), e = 1 + 2.2 * Math.pow(f - 1, 3) + 1.2 * Math.pow(f - 1, 2); this.rotation[cog[0]] = (k + e) * cog[1] % (PI * 2); }   // a little past the tooth, and back
  else { this.rotation.order = 'YXZ'; this.rotation.y = moveT * ring[0]; this.rotation.x = moveT * ring[1]; }
  this.updateMatrix(); this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
}
function artBld(key, team) {
  const src = ART[key]; if (!src) return null;
  const g = src.clone(true), d = src.userData;
  g.traverse(o => { if (o.isMesh && !/^(banner|green)/.test(o.name)) o.material = /^window/.test(o.name) ? litGlass(o.material) : litWall(o.material); });
  g.traverse(o => { if (o.userData.cog || o.userData.ring) o.onBeforeRender = turn; });
  const panes = []; g.traverse(o => { if (o.isMesh && /^window/.test(o.name)) panes.push(o); }); for (const o of panes) g.add(windowShine(o));
  for (const f of d.flags || []) flag(g, ...f);
  for (const [k, x, y, z, r, c] of d.fx || []) { const m = glowAt(g, x, y, z, r, c); if (k !== 'glow') shopGlows.push({m, [k]: 1, team, y}); }
  return g;
}
function artTree(key) {
  const src = ART[key]; if (!src) return null;
  const R = rig(), m = artClone(key), n = {}; R.inner.add(m); m.traverse(o => { if (o.userData.j) n[o.userData.j] = o; });
  const d = src.userData; R.top = d.top || 24; R.art = 1; R.n = n; artGlow(R, n, d.glow);
  if (n.l0) { R.legs = [n.l0, n.l1, n.l2, n.l3]; R.knees = [n.k0, n.k1, n.k2, n.k3]; }
  if (n.n0) { R.anim = animBeast; R.body = n.body; R.necks = [n.n0, n.n1, n.n2].filter(Boolean); R.necks.forEach((o, i) => { o.userData.ry = (d.necks || [0])[i]; o.rotation.y = o.userData.ry; }); R.tail = n.tail; if (n.wL) R.wings = [n.wL, n.wR]; R.tips = n.tL && [n.tL, n.tR]; }
  else if (n.wL) { R.anim = animFlyer; R.fly = 52; R.body = n.body; R.wL = n.wL; R.wR = n.wR; R.tips = [n.tL, n.tR]; if (d.fast) R.fast = d.fast; }
  else if (n.gun) { R.anim = animSiege; R.wr = 5; R.cart = n.cart; R.gun = n.gun; R.wheels = [n.w0, n.w1, n.w2, n.w3]; if (d.crew) { R.crew = unitRig(d.crew, 1); R.crew.root.position.set(-21, 0, 0); R.crew.root.scale.setScalar(0.8); R.inner.add(R.crew.root); } }
  else if (n.base) { R.anim = animPlant; R.base = n.base; R.head = n.head; R.jaw = n.jaw; R.y0 = n.base.position.y; }
  else { R.anim = animMount; R.body = n.body; if (d.rider) { R.rider = artBiped(d.rider, RIDE[d.rider]); if (R.rider) { R.rider.root.position.set(-1, d.saddle - 11, 0); R.body.add(R.rider.root); } } }
  return R;
}
const RIDE = {lancerR: 'thrust', boarR: 'throw', striderR: 'slam'};
const ART_STYLE = {pike: 'thrust', sling: 'throw', priest: 'staff', storm: 'staff', ward: 'melee', golem: 'slam', thornling: 'dual', hex: 'staff', rot: 'staff', colossus: 'slam', warden: 'slam', guardian: 'slam', clay: 'slam', gunner: 'thrust', trader: 'staff', barkling: 'dual', cairn: 'slam'};
const artUnit = id => ART_STYLE[id] ? artBiped(id, ART_STYLE[id]) : artTree(id);
function loadArt(onProg) {
  const jobs = Object.keys(ART_FILES).length + GROUND_TEX.length; let done = 0;
  const tick = () => { done++; if (onProg) onProg(done, jobs); };
  const ps = [];
  if (T.GLTFLoader) {
    const L = new T.GLTFLoader();
    // phones have files of their own with smaller pictures (tools/art/phone.py), unpacked one after the other: an iPhone runs out of memory otherwise
    let turn = Promise.resolve();
    for (const [k, url] of Object.entries(ART_FILES)) ps.push(turn = (LITE ? turn : Promise.resolve()).then(() => new Promise(ok => L.load(AV(LITE ? url.replace('models/', 'models/phone/') : url), gl => {
      const sc = gl.scene; sc.traverse(o => { if (o.isMesh) { if (/^banner/.test(o.name)) bannerMesh(o); else if (/^green/.test(o.name)) leafMesh(o); else o.material = artMaterial(o.material); o.castShadow = true; } });
      if (k === 'units' || k === 'heroes' || k === 'buildings' || k === 'nature') unpack(sc);
      else { if (sc.children[0]) Object.assign(sc.userData, sc.children[0].userData); ART[k] = sc; }   // top, lean, crouch
      tick(); ok();
    }, undefined, () => { tick(); ok(); }))));
  }
  const TL = new T.TextureLoader();
  for (const k of GROUND_TEX) ps.push(new Promise(ok => TL.load(AV('assets/tex/' + k + '.jpg'), t => {
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    // the texture's average colour, so detail only adds texture and keeps the map's own colours
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.drawImage(t.image, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
    t.mean = new T.Vector3(r / 256 / 255, gg / 256 / 255, b / 256 / 255);
    GTEX[k] = t; tick(); ok();
  }, undefined, () => { tick(); ok(); })));
  return Promise.all(ps).then(() => { if (started) { applyGroundDetail(); placeStatics(); dressNature(); } });
}
// a pre-built biped: the same named joints as the code-built ones, so the same animation drives it
function artBiped(key, style) {
  const src = ART[key]; if (!src) return null;
  const R = rig(), m = artClone(key); R.inner.add(m);
  for (const n of ['hips', 'torso', 'head', 'legL', 'legR', 'armL', 'armR', 'shinL', 'shinR', 'footL', 'footR', 'foreL', 'foreR', 'wingL', 'wingR', 'tail', 'cape', 'cape1', 'cape2', 'cape3']) R[n] = m.getObjectByName(n) || null;
  if (!R.hips || !R.torso || !R.armL || !R.armR) return null;
  R.legK = R.legL ? R.legL.scale.y : 1; R.size = src.userData.size || 1;
  R.anim = animBiped; R.style = style || 'melee'; R.lean = src.userData.lean || 0; R.pose = src.userData.pose || null; R.crouch = src.userData.crouch || 0; R.top = src.userData.top || 22; R.art = 1; R.gown = /^oriel/.test(key); R.run = src.userData.teams && !R.gown && R.shinL ? 1 : 0; R.reach = /^brenna/.test(key) ? 0.68 : 1;   // a robe allows only shorter strides
  R.shield = src.userData.shield || null; artGlow(R, R, src.userData.glow);
  return R;
}
// units drawn a little larger than their footprint, as in the classic RTS games, so their detail reads
const VSCALE = 1.25;

/* ======================= palettes ======================= */
const SUN = {gold: '#e9c46a', goldD: '#b8902f', blue: '#3a5f9e', blueD: '#2a4472', steel: '#aeb6bf', steelD: '#7d858f', skin: '#e3b48a', cloth: '#efe6d0', leather: '#8a6a45', wood: '#7a5535', woodD: '#5a3d24', stone: '#c8bda5', stoneD: '#9d927c', trouser: '#4a5a78'};
const THO = {red: '#c0394f', redD: '#7a1f30', bark: '#6b4a33', barkD: '#4a3223', bone: '#e8dcc0', moss: '#4f6b34', mossL: '#6f8f42', dark: '#2e2a24', hide: '#a8324a', eye: '#ff4a3a', hex: '#c77dff'};

/* ======================= creature rigs ======================= */
function torsoBase(o) {
  const b = o.bulk || 1;
  return [
    ['box', [6 * b, 10, 8.5 * b], o.body, [0, 5.5, 0]],
    ['box', [6.4 * b, 1.6, 9 * b], o.belt || '#4a3523', [0, 1.2, 0]],
    ['sph', [3.3, 8, 6], o.skin, [0.4, 13.6, 0]],
    ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, -1.2]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, 1.2]],
  ];
}
const pads = (col, y, w, s) => [['sph', [2.9 * (s || 1), 6, 4], col, [0, y || 10, -(w || 5.4)], 0, [1, 0.75, 1]], ['sph', [2.9 * (s || 1), 6, 4], col, [0, y || 10, w || 5.4], 0, [1, 0.75, 1]]];
const legsOf = o => o.leg || [['box', [3.2 * (o.bulk || 1), 10, 3.4 * (o.bulk || 1)], o.legC, [0, -5, 0]], ['box', [4.8, 2.2, 3.8], o.bootC || '#3a2a1c', [0.8, -10, 0]]];
const armOf = o => [['box', [2.8 * (o.bulk || 1), 8.5, 2.8 * (o.bulk || 1)], o.armC, [0, -4.2, 0]], ['sph', [1.9 * (o.bulk || 1), 6, 5], o.handC || o.skin, [0, -9.2, 0]]];

function biped(key, o) {
  const R = rig(); R.anim = animBiped; R.style = o.style || 'melee'; R.lean = o.lean || 0; R.top = o.top || 22;
  R.hips = grp(R.inner, 0, o.hipY ?? 11, 0);
  if (!o.noLegs && !o.robe) { const lg = geo('b:' + key + ':leg', () => P(legsOf(o))); R.legL = attach(R.hips, lg, 0, 0, -2.3 * (o.bulk || 1)); R.legR = attach(R.hips, lg, 0, 0, 2.3 * (o.bulk || 1)); }
  R.torso = attach(R.hips, geo('b:' + key + ':torso', () => P(o.torso)), 0, 0, 0);
  const sw = o.sw || 5.6 * (o.bulk || 1), sh = o.sh || 9.5;
  R.armL = attach(R.torso, geo('b:' + key + ':armL', () => P((o.armBase || armOf(o)).concat(o.armL || []))), 0, sh, -sw);
  R.armR = attach(R.torso, geo('b:' + key + ':armR', () => P((o.armBase || armOf(o)).concat(o.armR || []))), 0, sh, sw);
  for (const g of o.glow || []) glowAt(R[g[0]], g[1], g[2], g[3], g[4], g[5]);
  return R;
}
// a value that eases from key to key: kf(p, time, value, time, value, ...)
function kf(p, ...k) { if (p <= k[0]) return k[1]; for (let i = 2; i < k.length; i += 2) if (p < k[i]) { const t = (p - k[i - 2]) / (k[i] - k[i - 2]); return k[i - 1] + (k[i + 1] - k[i - 1]) * t * t * (3 - 2 * t); } return k[k.length - 1]; }
// One moment of an attack: wind-up with the striking shoulder drawn back, a quick blow, a follow-through. n counts the blows, so that
// two in a row differ. a: arm raised forward, x: held off the body, y: swept sideways, e: elbow, ty: chest turn, tz: chest bend, step: weight thrown forward
function strike(style, p, n) {
  const A = {aL: 0.3, aR: 0.3, xL: 0.2, xR: -0.2, yL: 0, yR: 0, eL: 0.7, eR: 0.7, ty: 0, tz: 0, step: 0, push: 0};
  const blow = kf(p, 0, 0, 0.26, -0.35, 0.42, 1, 0.75, 0.8), v = n % 3;
  if (style === 'melee') {
    A.step = 3.2 * blow; A.eL = 1.1;
    if (v === 0) { A.aR = kf(p, 0, 0.6, 0.26, 2.9, 0.42, 0.55, 0.75, 0.2); A.xR = -0.3; A.eR = kf(p, 0, 0.8, 0.26, 1.5, 0.42, 0.1); A.ty = kf(p, 0, 0, 0.26, -0.5, 0.45, 0.55, 0.75, 0.4); A.tz = kf(p, 0, 0, 0.26, 0.2, 0.44, -0.38, 0.75, -0.25); A.aL = kf(p, 0, 0.3, 0.26, 1, 0.45, -0.4); }
    else if (v === 1) { A.aR = 1.4; A.xR = 0; A.yR = kf(p, 0, -0.5, 0.26, -1.6, 0.44, 0.85, 0.75, 0.7); A.eR = kf(p, 0, 0.7, 0.26, 0.9, 0.4, 0.1); A.ty = kf(p, 0, 0, 0.26, -0.75, 0.46, 0.65, 0.75, 0.5); A.tz = kf(p, 0, 0, 0.26, 0.05, 0.44, -0.2); A.aL = kf(p, 0, 0.3, 0.26, 0.8, 0.45, -0.5); }
    else { A.aR = kf(p, 0, 0.8, 0.26, 1.1, 0.44, 1.7); A.xR = 0; A.yR = kf(p, 0, 0, 0.26, 1.05, 0.44, -1.1, 0.75, -0.9); A.eR = kf(p, 0, 0.7, 0.26, 1.4, 0.42, 0.1); A.ty = kf(p, 0, 0, 0.26, 0.6, 0.46, -0.5, 0.75, -0.35); A.tz = kf(p, 0, 0, 0.26, -0.15, 0.44, 0.02); A.aL = kf(p, 0, 0.3, 0.26, 0.2, 0.45, 0.9); }
  } else if (style === 'dual') {
    A.step = 3 * blow;
    if (v === 2) { A.aL = A.aR = kf(p, 0, 0.6, 0.26, 2.7, 0.42, 0.5, 0.75, 0.2); A.yR = kf(p, 0.26, -0.3, 0.42, 0.5); A.yL = -A.yR; A.eL = A.eR = kf(p, 0, 0.7, 0.26, 1.2, 0.42, 0.15); A.tz = kf(p, 0, 0, 0.26, 0.25, 0.44, -0.45, 0.75, -0.3); }
    else {   // one blade, then the other
      const m = v ? -1 : 1, one = {a: kf(p, 0, 0.8, 0.2, 1.5, 0.75, 1.2), y: kf(p, 0, -0.4, 0.2, -1.5, 0.34, 0.8, 0.75, 0.5), e: kf(p, 0.2, 0.9, 0.32, 0.1)}, two = {a: kf(p, 0, 0.8, 0.36, 1.5, 0.75, 1.2), y: kf(p, 0, -0.3, 0.36, -1.5, 0.52, 0.8), e: kf(p, 0.36, 0.9, 0.5, 0.1)};
      const r = v ? two : one, l = v ? one : two; A.aR = r.a; A.yR = r.y; A.eR = r.e; A.aL = l.a; A.yL = -l.y; A.eL = l.e; A.xL = A.xR = 0;
      A.ty = m * kf(p, 0, 0, 0.2, -0.6, 0.35, 0.5, 0.52, -0.55); A.tz = kf(p, 0, 0, 0.34, -0.25);
    }
  } else if (style === 'thrust') {   // upper arm and elbow together keep the shaft level
    A.step = 3.6 * blow; A.aR = kf(p, 0, 0.3, 0.26, -0.5, 0.4, 1.05, 0.7, 0.9); A.eR = kf(p, 0, 0.7, 0.26, 1.5, 0.4, 0.1); A.push = kf(p, 0, 0, 0.26, -1.5, 0.4, 3, 0.75, 2);
    A.ty = kf(p, 0, 0, 0.26, -0.45, 0.42, 0.45, 0.75, 0.3); A.tz = kf(p, 0, 0, 0.26, 0.08, 0.42, -0.28, 0.75, -0.2); A.yR = -A.ty; A.aL = 0.9; A.eL = 1;
  } else if (style === 'throw') {
    A.step = 2.6 * blow; A.aR = kf(p, 0, 0.8, 0.26, 3.3, 0.42, 0.9, 0.75, 0.2); A.xR = -0.35; A.eR = kf(p, 0, 0.8, 0.26, 1.5, 0.4, 0.1); A.ty = kf(p, 0, 0, 0.26, -0.7, 0.44, 0.7, 0.75, 0.5); A.tz = kf(p, 0, 0, 0.26, 0.25, 0.44, -0.4, 0.75, -0.25); A.aL = kf(p, 0, 0.4, 0.26, 1.4, 0.44, -0.4);
  } else if (style === 'slam') {
    A.step = 2.2 * blow;
    if (v === 0) { A.aL = A.aR = kf(p, 0, 0.5, 0.3, 2.9, 0.46, 0.6, 0.75, 0.4); A.eL = A.eR = kf(p, 0, 0.5, 0.3, 0.9, 0.46, 0.1); A.tz = kf(p, 0, 0, 0.3, 0.3, 0.46, -0.55, 0.75, -0.4); }
    else {   // a hook, right and left in turn
      const m = v === 1 ? 1 : -1, a = kf(p, 0, 0.4, 0.28, 0.9, 0.44, 1.6), y = kf(p, 0, -0.2, 0.28, -1.4, 0.44, 0.7), e = kf(p, 0, 0.5, 0.28, 1.1, 0.44, 0.2);
      if (m > 0) { A.aR = a; A.yR = y; A.eR = e; A.aL = kf(p, 0.28, 0.8, 0.44, -0.4); } else { A.aL = a; A.yL = -y; A.eL = e; A.aR = kf(p, 0.28, 0.8, 0.44, -0.4); }
      A.ty = m * kf(p, 0, 0, 0.28, -0.6, 0.46, 0.7, 0.75, 0.5); A.tz = kf(p, 0, 0, 0.28, 0.08, 0.46, -0.28);
    }
  } else if (style === 'staff') {   // the staff stays upright, the free hand throws the spell
    A.step = 1.5 * blow; A.aR = kf(p, 0, 0.1, 0.26, 0.05, 0.42, 0.75, 0.75, 0.5); A.eR = kf(p, 0, 0.5, 0.26, 0.8, 0.42, 0.1); A.aL = kf(p, 0, 0.3, 0.26, 0.5, 0.4, 1.6, 0.75, 1.4); A.eL = kf(p, 0, 0.7, 0.26, 1.9, 0.4, 0.1); A.xL = 0.05;
    A.ty = kf(p, 0, 0, 0.26, 0.45, 0.42, -0.45, 0.75, -0.3); A.tz = kf(p, 0, 0, 0.26, 0.12, 0.42, -0.22); A.yL = -A.ty * 0.8;
  } else if (style === 'bow') {   // side on to the target, and a jolt when the string is let go
    const d = p < 0.55 ? ease(p / 0.55) : 1 - ease(cl((p - 0.55) / 0.12, 0, 1)); A.aL = 1.5; A.aR = 1.45; A.eL = 0.08; A.eR = 0.2 + 1.9 * d;
    A.ty = kf(p, 0, 0, 0.3, -0.45, 0.55, -0.5, 0.64, -0.25); A.yL = A.yR = -A.ty; A.tz = kf(p, 0, 0, 0.5, 0.1, 0.6, -0.08, 0.75, 0); A.step = kf(p, 0, 0, 0.5, -0.8, 0.62, 0.6);
  } else if (style === 'xbow') {   // taken to the shoulder, then the shot kicks
    const k = kf(p, 0, 0, 0.12, -0.35, 0.28, -0.3, 0.36, 1, 0.8, 0); A.aL = 1.45 + 0.4 * k; A.aR = 1.4 + 0.4 * k; A.eL = 0.2 + 0.3 * k; A.eR = 0.12 + 0.35 * k; A.tz = 0.2 * k; A.ty = -0.15 * k; A.step = -1.6 * k;
  }
  return A;
}
// where in its movement each kind of attack meets its target; the rules let the blow land WIND of the way through (game.js), so the
// drawing runs a little faster or slower before and after that point until both agree
const WIND = 0.4, MEETS = {melee: 0.45, dual: 0.32, thrust: 0.38, throw: 0.37, slam: 0.44, staff: 0.38, bow: 0.57, xbow: 0.3};
function meets(R) { return R.anim === animSiege ? 0.3 : R.anim === animPlant ? 0.52 : R.anim === animBeast ? 0.5 : R.anim === animBiped ? MEETS[R.style] || 0.4 : R.rider ? 0.4 : 0.38; }
function attackAt(R, e, t) {
  const W = e.wuT || 0, p = (t - e.atkT) / (W ? W / WIND : Math.min(0.7, (e.kind === 'hero' ? e.ai0 : e.ai) * 0.8)), c = meets(R);
  return !(p >= 0 && p < 1) ? -1 : !W ? p : p < WIND ? p / WIND * c : c + (p - WIND) / (1 - WIND) * (1 - c);
}
// Heroes run: short contact, then both feet off the ground. The path of one foot over a full cycle, 0 = it lands: [moment, forward, up],
// in the units of the leg (thigh 5.6, shin 4.4). RUN_STEP is how fast the cycle goes with the distance covered, so a foot on the ground stays where it is.
const RUN_STEP = 0.085, RUN_ON = 0.18, RUN_PATH = [[0, 5, 0], [0.09, -1, 0], [0.18, -7, 1.9], [0.33, -8.2, 5.6], [0.5, -3, 4.7], [0.67, 3.6, 4.4], [0.84, 7.2, 3.4], [0.94, 6.5, 1.1]];
const runFoot = (u, k) => {   // a smooth curve through the points, round and round
  const P = RUN_PATH, n = P.length, at = i => { const q = P[(i + n) % n]; return [q[0] + Math.floor(i / n), q[k]]; }; let i = n - 1; while (i > 0 && P[i][0] > u) i--;
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], w = c[0] - b[0], t = (u - b[0]) / w, m = (c[1] - a[1]) / (c[0] - a[0]) * w, o = (d[1] - b[1]) / (d[0] - b[0]) * w, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * o;
};
const runHip = u => { const w = (u * 2) % 1, on = RUN_ON * 2; return 8.6 + (w < on ? -0.5 * Math.sin(PI * w / on) : 1.9 * Math.sin(PI * (w - on) / (1 - on))); };
function runLegs(R, walk, k) {
  const u0 = ((walk / (2 * PI) - 0.3) % 1 + 1) % 1, H = runHip(u0), mix = (a, b) => a + (b - a) * k;
  for (let j = 0; j < 2; j++) {
    const u = (u0 + j * 0.5) % 1, S = j ? 'R' : 'L', leg = R['leg' + S], shin = R['shin' + S], foot = R['foot' + S], x = runFoot(u, 1) * R.reach, y = runFoot(u, 2) * R.reach - H, d = cl(Math.hypot(x, y), 3, 9.97);
    const th = Math.atan2(x, -y) + Math.acos((31.36 + d * d - 19.36) / (11.2 * d)), kn = Math.acos((50.72 - d * d) / 49.28) - PI;
    leg.rotation.set(mix(leg.rotation.x, 0), mix(leg.rotation.y, 0), mix(leg.rotation.z, th)); shin.rotation.z = mix(shin.rotation.z, kn);
    if (foot) foot.rotation.z = mix(foot.rotation.z, kf(u, 0.04, 0, 0.18, -0.85, 0.33, -1.1, 0.67, -0.3, 0.88, 0.2, 1, 0.1) - th - kn);
  }
  R.hips.position.y = mix(R.hips.position.y, R.hipY0 + (H - 10) * (R.legK || 1));
}
function animBiped(R, st) {
  const s = Math.sin(st.walk), mv = st.mv, run = (R.run || 0) * mv;
  const stride = R.gown ? 0.42 : 0.75;   // a long gown allows only short steps
  if (R.legL) { R.legL.rotation.z = s * stride * mv; R.legR.rotation.z = -s * stride * mv; }
  const c = Math.cos(st.walk), idle = 1 - mv, br = Math.sin(now * 2.2 + st.seed);
  // the whole body moves: hips bob and roll with each step, the chest twists against the legs,
  // and standing still it breathes and shifts its weight
  if (R.hips) { if (R.hipY0 === undefined) R.hipY0 = R.hips.position.y; R.hips.position.y = R.hipY0 + Math.abs(c) * 0.9 * mv - 0.35 * mv; R.hips.rotation.x = s * 0.06 * mv + Math.sin(now * 0.7 + st.seed) * 0.03 * idle; }
  R.torso.position.y = Math.abs(c) * 0.5 * mv + br * 0.25;
  R.torso.rotation.z = -(R.lean + 0.1 * mv + 0.13 * run) - br * 0.02 * idle;
  R.torso.rotation.y = s * (0.2 * mv + 0.12 * run);
  R.torso.rotation.x = -s * 0.05 * mv;
  let aL = -s * (0.6 * mv + 0.25 * run) + br * 0.04 * idle, aR = s * (0.6 * mv - 0.2 * run) - br * 0.04 * idle, xL = 0.12 + 0.06 * idle, xR = -0.12 - 0.06 * idle, pushR = 0;
  const p = st.atk, mix = (a, b, k) => a + (b - a) * k; let yL = 0, yR = 0; R.A = null;
  if (p >= 0) {
    // the blow takes over from the resting pose quickly and hands back gently
    const A = R.A = strike(R.style, p, st.n || 0), w = R.Aw = kf(p, 0, 0, 0.1, 1, 0.72, 1, 1, 0);
    aL = mix(aL, A.aL, w); aR = mix(aR, A.aR, w); xL = mix(xL, A.xL, w); xR = mix(xR, A.xR, w); yL = A.yL * w; yR = A.yR * w; pushR = A.push * w;
    R.torso.rotation.y = mix(R.torso.rotation.y, A.ty, w); R.torso.rotation.z += A.tz * w;
    // the weight goes with it: hips forward over the front leg, the back leg stretched
    const go = A.step * w * (1 - mv);
    if (!st.ride) { if (R.hipX0 === undefined) R.hipX0 = R.hips.position.x; R.hips.position.x = R.hipX0 + go; if (R.legL) { const g = R.gown ? 0.06 : 0.11; R.legL.rotation.z += g * go; R.legR.rotation.z -= g * go; } }
  } else { if (R.hipX0 !== undefined) R.hips.position.x = R.hipX0; if (R.style === 'bow' || R.style === 'xbow') aL = Math.max(aL, 0.5); if (R.art && R.style === 'staff') aR *= 0.3; if (run && R.style === 'xbow') aR += (0.32 + aR * 0.2 - aR) * run; }
  if (st.cast >= 0) { const c = Math.sin(PI * cl(st.cast, 0, 1)); const shoot = R.style === 'bow' || R.style === 'xbow'; aL = Math.max(aL, (R.art && shoot ? 1.4 : 2.7) * c); aR = Math.max(aR, (R.art && R.style === 'staff' ? 1 : R.art && shoot ? 1.35 : 2.7) * c); xL += 0.45 * c; xR -= 0.45 * c; }
  R.armL.rotation.set(xL, yL, aL); R.armR.rotation.set(xR, yR, aR);
  R.armR.position.x = pushR;
  if (R.wingL) { const f = 0.1 * Math.sin(now * 1.8 + st.seed) + 0.16 * Math.sin(st.walk * 2) * mv + (st.cast >= 0 ? 0.55 * Math.sin(PI * cl(st.cast, 0, 1)) : 0); R.wingL.rotation.y = -f; R.wingR.rotation.y = f; }
  if (R.tail) { R.tail.rotation.y = 0.28 * Math.sin(now * 1.5 + st.seed) + 0.25 * s * mv; R.tail.rotation.z = 0.08 * Math.sin(now * 2.1 + st.seed); }
  if (R.foreL) animJoints(R, st, s, c, mv, aL, aR);
  if (R.cape) animCape(R, st, mv);
}
// A cape in the wind: it hangs from the shoulders, streams out behind when its owner runs, trails to the side in a turn,
// and waves travel down it all the time
function animCape(R, st, mv) {
  const dt = cl(now - (R.cT ?? now), 0, 0.1), yaw = R.root.rotation.y + R.torso.rotation.y; R.cT = now;
  let dy = yaw - (R.cYaw ?? yaw); dy -= Math.round(dy / (2 * PI)) * 2 * PI; R.cYaw = yaw;
  R.cS = R.cS === undefined ? mv : R.cS + (mv - R.cS) * (1 - Math.exp(-4 * dt)); if (dt > 0) R.cSide = (R.cSide || 0) + (cl(dy / dt * 0.07, -0.5, 0.5) - (R.cSide || 0)) * (1 - Math.exp(-6 * dt));
  R.cP = (R.cP ?? st.seed * 3) + dt * (2.1 + 5.5 * R.cS); const v = R.cS, side = R.cSide || 0, gust = 0.5 + 0.5 * Math.sin(now * 0.55 + st.seed);
  for (let k = 0; k < 4; k++) {
    const o = k ? R['cape' + k] : R.cape, a = R.cP - k * 1.15, grow = 0.45 + k * 0.3;
    o.rotation.z = (k ? -0.05 : -0.55 * R.torso.rotation.z - 0.1) - gust * 0.05 - v * (k ? 0.1 : 0.27) + Math.sin(a) * (0.045 + 0.1 * v) * grow;
    o.rotation.x = Math.sin(a * 0.63 + 1) * (0.03 + 0.03 * v) * grow + side * (k ? 0.25 : 0.4);
    o.rotation.y = Math.sin(a * 0.8 + 2) * 0.05 * k * (0.5 + v);
  }
}
// models with knees, elbows and a neck: bend them so limbs never swing as straight sticks
function animJoints(R, st, s, c, mv, aL, aR) {
  const run = (R.run || 0) * mv;
  const idle = 1 - mv;
  // the knee folds while its leg swings forward, and stays a little soft when standing
  const crouch = R.crouch || 0.12;
  if (R.shinL) {
  R.shinL.rotation.z = -(crouch * (1 + 0.6 * idle) + (R.gown ? 0.5 : 1.05) * Math.max(0, c) ** 1.5 * mv);
  R.shinR.rotation.z = -(crouch * (1 + 0.1 * idle) + (R.gown ? 0.5 : 1.05) * Math.max(0, -c) ** 1.5 * mv);
  // fighting stance: left foot forward, right foot back, feet apart; walking keeps the bent knees
  R.legL.rotation.z += crouch * (0.5 + 0.8 * idle); R.legR.rotation.z += crouch * (0.5 - 0.35 * idle);
  R.legL.rotation.x = crouch * (0.1 + 0.25 * idle); R.legR.rotation.x = -crouch * (0.1 + 0.25 * idle);
  // thighs reach further forward than back, like a real stride
  R.legL.rotation.z += 0.18 * mv; R.legR.rotation.z += 0.18 * mv;
  if (R.footL) {
    // ankles keep the soles level (the pushing foot still rolls a little), and the hips ride at the
    // height the longer leg allows, so a foot is always on the ground however deep the crouch is
    const zL = R.legL.rotation.z, zR = R.legR.rotation.z, kL = zL + R.shinL.rotation.z, kR = zR + R.shinR.rotation.z;
    R.footL.rotation.z = -kL * (1 - 0.35 * mv); R.footR.rotation.z = -kR * (1 - 0.35 * mv);
    const reach = Math.max(5.6 * Math.cos(zL) + 4.4 * Math.cos(kL), 5.6 * Math.cos(zR) + 4.4 * Math.cos(kR));
    R.hips.position.y = R.hipY0 + (reach * Math.cos(R.legL.rotation.x) - 10) * (R.legK || 1);
  }
  }
  // arms hang from the leaning chest: bring them forward again and hold them off the body
  const hold = R.crouch ? 1 : 0;
  R.armL.rotation.z += R.lean * 0.9; R.armR.rotation.z += R.lean * 0.9;
  R.armL.rotation.x += crouch * 0.4 * hold; R.armR.rotation.x -= crouch * 0.4 * hold;
  const eB = 0.35 + 0.4 * hold * idle;
  // elbows: bent while walking, more when the arm swings forward; weapon arms pull back on a wind-up
  let eL = eB + 0.35 * Math.max(0, aL) + 0.25 * mv, eR = eB + 0.35 * Math.max(0, aR) + 0.25 * mv;
  // running, the fists go up and down beside the chest; whoever carries a staff or a bow keeps that arm as it is
  if (run > 0) { const far = R.style === 'staff' || R.style === 'bow' || R.style === 'xbow'; if (!far || R.style === 'staff') eL += 0.55 * run; if (!far) eR += 0.3 * run; }
  if (R.style === 'xbow') eR += 0.5;   // carried level, not dragged
  if (R.A) { eL += (R.A.eL - eL) * R.Aw; eR += (R.A.eR - eR) * R.Aw; }
  if (st.cast >= 0) { const k = Math.sin(PI * cl(st.cast, 0, 1)); eL = Math.max(eL, 0.2 + 0.4 * (1 - k)); eR = R.style === 'staff' || R.style === 'xbow' ? eB * (1 - k) + 0.05 : Math.max(eR, 0.2 + 0.4 * (1 - k)); }
  R.foreL.rotation.z = eL; R.foreR.rotation.z = eR;
  // the head steadies against the body and looks around a little when idle
  if (R.head) {
    R.head.rotation.z = -R.torso.rotation.z * 0.75 + 0.06 * Math.sin(now * 0.9 + st.seed) * idle;
    R.head.rotation.y = -R.torso.rotation.y * 0.7 + 0.25 * Math.sin(now * 0.35 + st.seed * 3) * idle;
  }
  // a stance of the model's own (weight on one leg, a turned chest, uneven arms); it gives way when walking and striking
  if (R.pose) {
    const want = (1 - 0.65 * mv) * (st.atk >= 0 || st.cast >= 0 ? 0.25 : 1); R.poseK = R.poseK === undefined ? want : R.poseK + (want - R.poseK) * 0.14; const k = R.poseK;
    for (const n in R.pose) { const o = R[n], p = R.pose[n]; if (!o) continue; if (n === 'hips') { o.rotation.x += p[0] * k; o.rotation.y = p[1] * k; o.rotation.z = p[2] * k; } else if (/^(fore|head|leg)/.test(n)) { o.rotation.x = (n[0] === 'l' ? o.rotation.x : 0) + p[0] * k; o.rotation.y = (n === 'head' ? o.rotation.y : 0) + p[1] * k; o.rotation.z += p[2] * k; } else { o.rotation.x += p[0] * k; o.rotation.y += p[1] * k; o.rotation.z += p[2] * k; } }
  }
  // a shield is strapped to the forearm: the elbow stays bent and holds it in front, in a blow it only moves aside a little
  if (R.shield) { const g = R.shield, w = st.cast >= 0 ? 0.2 : R.A ? 1 - 0.45 * R.Aw : 1, m = (o, i, to) => { const a = ['x', 'y', 'z'][i]; o.rotation[a] += (to - o.rotation[a]) * w; }; m(R.armL, 0, g[0]); m(R.armL, 1, g[1]); m(R.armL, 2, g[2] - s * 0.2 * mv); m(R.foreL, 0, 0); m(R.foreL, 1, g[3] * (1 - 0.35 * mv)); m(R.foreL, 2, g[4]); }
  if (run > 0 && R.legL) runLegs(R, st.walk, run);
}

function mount(key, o, riderSpec) {
  const R = rig(); R.anim = animMount; R.top = o.top || 30;
  R.body = attach(R.inner, geo('m:' + key + ':body', () => P(o.body)), 0, o.h, 0);
  const lg = geo('m:' + key + ':leg', () => P([['box', [3, o.h + 2, 3], o.legC, [0, -o.h / 2, 0]], ['box', [3.4, 1.6, 3.4], o.hoofC || '#2b2118', [0, -o.h + 0.6, 0]]]));
  const L = o.len * 0.36;
  R.legs = [[L, -3.3], [L, 3.3], [-L, -3.3], [-L, 3.3]].map(([x, z]) => attach(R.body, lg, x, 0, z));
  if (riderSpec) { R.rider = biped(key + 'r', Object.assign({noLegs: true}, riderSpec)); R.rider.root.position.set(-1, o.saddle - 11, 0); R.body.add(R.rider.root); }
  return R;
}
// animals throw their whole body into the attack
function lungeBody(R, st, k) { const u = R.body.userData; u.x0 = u.x0 ?? R.body.position.x; R.body.position.x = u.x0 + (st.atk >= 0 ? k * kf(st.atk, 0, 0, 0.24, -0.5, 0.42, 1, 1, 0) : 0); }
function animMount(R, st) {
  const ph = [0, PI, PI, 0], g = st.mv;
  R.legs.forEach((l, i) => l.rotation.z = Math.sin(st.walk * 0.8 + ph[i]) * (R.knees ? 0.6 : 0.8) * g);
  if (R.knees) R.knees.forEach((k, i) => k.rotation.z = -1.1 * Math.max(0, Math.cos(st.walk * 0.8 + ph[i])) * g);
  R.body.position.y = R.body.userData.y0 ?? (R.body.userData.y0 = R.body.position.y);
  R.body.position.y = R.body.userData.y0 + Math.abs(Math.sin(st.walk * 0.8)) * 1.5 * g;
  R.body.rotation.z = Math.sin(st.walk * 0.8) * 0.05 * g + (st.atk >= 0 ? kf(st.atk, 0, 0, 0.24, 0.16, 0.42, -0.1, 1, 0) : 0);
  lungeBody(R, st, 4);
  if (R.rider) animBiped(R.rider, {walk: 0, mv: 0, atk: st.atk, cast: -1, seed: st.seed, n: st.n, ride: 1});
}

function flyer(key, o) {
  const R = rig(); R.anim = animFlyer; R.top = o.top || 20; R.fly = 52;
  R.body = attach(R.inner, geo('f:' + key + ':body', () => P(o.body)), 0, 0, 0);
  R.wL = attach(R.body, geo('f:' + key + ':w', () => P(o.wing)), 0, 1.5, -2.5);
  R.wR = attach(R.body, geo('f:' + key + ':wr', () => P(mir(o.wing))), 0, 1.5, 2.5);
  for (const g of o.glow || []) glowAt(R.body, g[0], g[1], g[2], g[3], g[4]);
  return R;
}
function animFlyer(R, st) {
  const f = Math.sin(now * (R.fast || 9) + st.seed);
  R.wL.rotation.x = f * 0.7; R.wR.rotation.x = -f * 0.7;
  if (R.tips) { const t = Math.sin(now * (R.fast || 9) + st.seed - 0.9) * 0.55; R.tips[0].rotation.x = t; R.tips[1].rotation.x = -t; }   // the wing tips lag behind
  R.inner.position.y = R.fly + Math.sin(now * 2 + st.seed) * 3 - f * 1.2;
  R.body.rotation.z = st.atk >= 0 ? kf(st.atk, 0, 0, 0.22, 0.3, 0.42, -0.6, 1, 0) : 0.05 * st.mv;
  lungeBody(R, st, 9);
}

function siegeRig(key, o, crew) {
  const R = rig(); R.anim = animSiege; R.top = 22; R.wr = 4.5;
  R.cart = attach(R.inner, geo('s:' + key + ':cart', () => P(o.cart)), 0, 0, 0);
  const wg = geo('s:wheel', () => P([['cyl', [4.5, 4.5, 1.8, 10], SUN.woodD, [0, 0, 0], [PI / 2, 0, 0]], ['cyl', [1.2, 1.2, 2.2, 6], '#2b2118', [0, 0, 0], [PI / 2, 0, 0]], ['box', [8.6, 1, 1], '#4a3523', [0, 0, 0]], ['box', [1, 8.6, 1], '#4a3523', [0, 0, 0]]]));
  R.wheels = [[-6, -6.5], [-6, 6.5], [6, -6.5], [6, 6.5]].map(([x, z]) => attach(R.cart, wg, x, 4.5, z));
  R.gun = attach(R.cart, geo('s:' + key + ':gun', () => P(o.gun)), 2, 10, 0);
  if (crew) { R.crew = crew; crew.root.position.set(-19, 0, 0); crew.root.scale.setScalar(0.8); R.inner.add(crew.root); }
  return R;
}
function animSiege(R, st) {
  for (const w of R.wheels) w.rotation.z = -st.roll / R.wr;
  const kick = st.atk >= 0 ? kf(st.atk, 0, 0, 0.26, -0.25, 0.3, -0.25, 0.38, 1, 0.8, 0) : 0; R.gun.position.x = 2 - 4 * kick; R.cart.position.x = -3 * kick; R.cart.rotation.z = 0.07 * kick;
  if (R.crew) animBiped(R.crew, {walk: st.walk, mv: st.mv, atk: -1, cast: -1, seed: st.seed});
}

function plantRig(key, o) {
  const R = rig(); R.anim = animPlant; R.top = 24;
  R.base = attach(R.inner, geo('p:' + key + ':base', () => P(o.base)), 0, 0, 0);
  R.head = attach(R.base, geo('p:' + key + ':head', () => P(o.head)), 0, 15, 0);
  R.jaw = attach(R.head, geo('p:' + key + ':jaw', () => P(o.jaw)), 3, -1.5, 0);
  return R;
}
function animPlant(R, st) {
  R.base.position.y = (R.y0 || 0) + Math.abs(Math.sin(st.walk)) * 2.2 * st.mv;
  R.base.rotation.z = Math.sin(now * 1.7 + st.seed) * 0.05;
  const p = st.atk;
  R.head.rotation.z = p >= 0 ? (p < 0.5 ? 0.5 * ease(p / 0.5) : 0.5 - 0.9 * ease(cl((p - 0.5) / 0.2, 0, 1))) : Math.sin(now * 2 + st.seed) * 0.08;
  R.jaw.rotation.z = p >= 0.45 && p < 0.8 ? -0.7 : -0.1;
}

/* ----- unit specs ----- */
function sunHelm(c) { return [['cyl', [3.6, 3.8, 3.6, 8], c || SUN.steel, [0.2, 15.4, 0]], ['cone', [3.8, 3, 8], c || SUN.steel, [0.2, 18.6, 0]], ['box', [6, 1.2, 0.9], SUN.gold, [0, 19.7, 0]]]; }
const UNIT = {
  0: {
    melee: () => biped('pike', {legC: SUN.trouser, armC: SUN.steel, skin: SUN.skin, style: 'thrust',
      torso: [...torsoBase({body: SUN.steel, skin: SUN.skin}), ['box', [0.6, 8, 5], SUN.gold, [3.2, 5, 0]], ['box', [0.7, 3, 2], SUN.blue, [3.6, 6, 0]], ...pads(SUN.blue), ...sunHelm()],
      armR: [['cyl', [0.5, 0.5, 46, 5], SUN.wood, [12, -9.2, 0], [0, 0, -PI / 2]], ['cone', [1.5, 5, 5], '#e1e5ea', [37, -9.2, 0], [0, 0, -PI / 2]]],
      armL: [['box', [1, 9, 7], SUN.blue, [1.8, -7, -1.4]], ['box', [1.1, 3, 3], SUN.gold, [2.4, -7, -1.4]]]}),
    ranged: () => biped('sling', {legC: SUN.trouser, armC: SUN.leather, skin: SUN.skin, style: 'throw',
      torso: [...torsoBase({body: SUN.leather, skin: SUN.skin}), ['box', [0.6, 7, 6], SUN.gold, [3.2, 5, 0]], ['sph', [3.8, 8, 6], SUN.blue, [-0.6, 14.2, 0]], ['box', [3, 7, 6], SUN.blue, [-3.8, 9, 0]]],
      armR: [['box', [0.4, 6, 0.4], SUN.woodD, [0, -12, 0]], ['sph', [1.4], '#8a8580', [0, -15, 0]]],
      armL: [['box', [2.5, 2.5, 5], SUN.leather, [0, -9, -2]]]}),
    charger: () => mount('horse', {h: 11, len: 20, legC: '#7a4c30', saddle: 4.5, top: 34,
      body: [['box', [20, 9, 9], '#8a5a3a'], ['box', [15, 3.2, 10.2], SUN.gold, [0, 3.4, 0]], ['box', [3, 3.4, 10.6], SUN.blue, [0, 3.4, 0]], ['box', [5, 11, 5], '#8a5a3a', [10.5, 5, 0], [0, 0, -0.5]], ['box', [9, 4.5, 4.6], '#7a4c30', [15.5, 9.6, 0], [0, 0, -0.35]], ['box', [6, 2.4, 1.4], '#3a2a1c', [9.5, 9.6, 0], [0, 0, -0.5]], ['box', [2, 9, 2], '#3a2a1c', [-11, -1, 0], [0, 0, 0.5]], ['cone', [1, 2.4, 4], '#7a4c30', [13.5, 13, -1.4]], ['cone', [1, 2.4, 4], '#7a4c30', [13.5, 13, 1.4]]]},
      {armC: SUN.steel, skin: SUN.skin, style: 'thrust', torso: [...torsoBase({body: SUN.steel, skin: SUN.skin}), ['box', [7, 3, 3], SUN.trouser, [2, 0.5, -4.5]], ['box', [7, 3, 3], SUN.trouser, [2, 0.5, 4.5]], ...pads(SUN.gold), ...sunHelm(), ['box', [0.8, 2, 0.8], SUN.blue, [0, 21, 0]]],
        armR: [['cyl', [0.7, 0.4, 44, 5], SUN.cloth, [14, -9.2, 0], [0, 0, -PI / 2]], ['cone', [1.6, 3, 6], SUN.gold, [-6, -9.2, 0], [0, 0, PI / 2]]],
        armL: [['box', [1, 10, 8], SUN.gold, [1.8, -7, -1.4]], ['box', [1.1, 6, 2], SUN.blue, [2.4, -7, -1.4]]]}),
    healer: () => biped('priest', {robe: 1, armC: SUN.cloth, skin: SUN.skin, style: 'staff',
      torso: [['cyl', [3.8, 7, 13, 8], SUN.cloth, [0, -4.5, 0]], ['cyl', [7.1, 7.1, 1.2, 8], SUN.gold, [0, -10.4, 0]], ['box', [6, 10, 8], SUN.cloth, [0, 5.5, 0]], ['box', [0.6, 12, 2], SUN.gold, [3.1, 1, 0]], ['sph', [3.2], SUN.skin, [0.4, 13.6, 0]], ['sph', [3.9, 8, 6], SUN.gold, [-0.6, 14.4, 0]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, -1.1]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, 1.1]]],
      armR: [['cyl', [0.55, 0.55, 30, 5], SUN.wood, [1, -6, 0]], ['box', [3.4, 4, 3.4], SUN.goldD, [1, 10.5, 0]]],
      glow: [['armR', 1, 10.5, 0, 1.9, '#fff3b0']]}),
    flyer: () => flyer('kestrel', {top: 16,
      body: [['sph', [7, 8, 6], '#b07a3a', [0, 0, 0], 0, [1.6, 0.8, 0.9]], ['sph', [3.6], '#f0e0c0', [11, 3, 0]], ['cone', [1.4, 4, 5], SUN.gold, [14.8, 2.4, 0], [0, 0, -PI / 2]], ['box', [9, 1, 7], '#8a5a2a', [-12, 0.5, 0], [0, 0, 0.15]],
        ['box', [5, 6, 6], SUN.blue, [-1, 6, 0]], ['sph', [2.6], SUN.skin, [-0.6, 10.5, 0]], ...sunHelm(SUN.gold).map(i => [i[0], i[1], i[2], [i[3][0] - 0.8, i[3][1] - 4.8, i[3][2]], i[4], [0.75, 0.75, 0.75]]), ['cyl', [0.4, 0.4, 20, 4], SUN.wood, [3, 7, 4], [0, 0, -1.2]]],
      wing: [['box', [10, 0.8, 18], '#a06a2e', [0, 0, -9]], ['box', [6, 0.9, 8], SUN.gold, [-3, 0, -17]]]}),
    siege: () => siegeRig('bombard', {cart: [['box', [16, 3, 11], SUN.wood, [0, 6, 0]], ['box', [12, 2, 3], SUN.woodD, [-12, 4, 0]], ['box', [3, 5, 11], SUN.blue, [-6, 9, 0]]],
      gun: [['cyl', [2.6, 3.6, 18, 10], '#3d3d42', [4, 0, 0], [0, 0, -PI / 2 + 0.25]], ['tor', [3.4, 0.8, 5, 10], SUN.gold, [0, -1, 0], [0, PI / 2, 0.25]], ['tor', [2.9, 0.7, 5, 10], SUN.gold, [10, 1.3, 0], [0, PI / 2, 0.25]], ['sph', [3.6], '#3d3d42', [-5, -2.4, 0]]]},
      UNIT[0].ranged()),
    tank: () => biped('golem', {bulk: 1.5, legC: '#8f877a', bootC: '#7d766a', armC: '#a8a194', handC: '#8f877a', skin: '#8f877a', style: 'slam', top: 30, hipY: 12, sw: 10,
      leg: [['box', [6, 12, 6], '#8f877a', [0, -6, 0]], ['dod', [3.8], '#7d766a', [0.5, -11, 0]]],
      torso: [['dod', [10], '#a8a194', [0, 9, 0], 0, [0.9, 1, 1]], ['dod', [5.5], '#9a9384', [1, 19, 0]], ['box', [2, 2, 5], '#2b2a28', [5.2, 19.5, 0]], ['box', [0.8, 14, 9], SUN.blue, [-8.4, 8, 0]], ['box', [0.9, 3, 9.2], SUN.gold, [-8.6, 14, 0]], ['dod', [4.5], '#b5ad9e', [0, 16, -9]], ['dod', [4.5], '#b5ad9e', [0, 16, 9]]],
      armBase: [['box', [5, 13, 5], '#a8a194', [0, -6, 0]], ['dod', [5.2], '#8f877a', [0, -14, 0]]],
      glow: [['torso', 8.4, 10, 0, 2.6, '#ffd36b'], ['torso', 5.8, 19.6, -1.4, 0.7, '#ffd36b'], ['torso', 5.8, 19.6, 1.4, 0.7, '#ffd36b']]}),
  },
  1: {
    melee: () => biped('thornling', {legC: THO.bark, bootC: THO.barkD, armC: THO.bark, skin: THO.bark, handC: THO.barkD, style: 'melee', lean: 0.35, hipY: 9,
      leg: [['box', [3.4, 9, 3.6], THO.bark, [0, -4.5, 0]], ['cone', [2.4, 4, 5], THO.barkD, [1.6, -8.4, 0], [0, 0, -PI / 2]]],
      torso: [['box', [7, 10, 9], THO.bark, [0, 5.5, 0]], ['sph', [3.8], THO.barkD, [1.2, 12.8, 0]], ['cone', [1.2, 4, 4], THO.red, [-3, 11, -2], [-0.4, 0, 0.6]], ['cone', [1.2, 4, 4], THO.red, [-3, 11, 2], [0.4, 0, 0.6]], ['cone', [1.4, 5, 4], THO.red, [-3.8, 7, 0], [0, 0, 1]], ['cone', [1, 4, 4], THO.bone, [1.8, 16, -2], [-0.5, 0, 0]], ['cone', [1, 4, 4], THO.bone, [1.8, 16, 2], [0.5, 0, 0]], ['box', [7.2, 2, 9.4], THO.redD, [0, 2, 0]]],
      armR: [['cone', [0.8, 4, 4], THO.bone, [1.2, -11.5, 0], [0, 0, PI]], ['cone', [0.8, 4, 4], THO.bone, [-0.4, -11.5, 0.8], [0, 0, PI]]],
      armL: [['cone', [0.8, 4, 4], THO.bone, [1.2, -11.5, 0], [0, 0, PI]]],
      glow: [['torso', 4.8, 13.4, -1.3, 0.75, THO.eye], ['torso', 4.8, 13.4, 1.3, 0.75, THO.eye]]}),
    ranged: () => plantRig('spitter', {
      base: [['sph', [7, 8, 6], THO.moss, [0, 7, 0], 0, [1, 0.85, 1]], ['cone', [2.4, 7, 6], THO.red, [0, 3, -7], [-1.1, 0, 0]], ['cone', [2.4, 7, 6], THO.red, [0, 3, 7], [1.1, 0, 0]], ['cone', [2.4, 7, 6], THO.red, [-7, 3, 0], [0, 0, 1.1]], ['cone', [1.6, 6, 5], THO.barkD, [5, 1.5, -3], [0, 0, -1.8]], ['cone', [1.6, 6, 5], THO.barkD, [5, 1.5, 3], [0, 0, -1.8]], ['cyl', [1.4, 2.4, 9, 6], THO.mossL, [0, 13, 0]]],
      head: [['sph', [5, 8, 6], THO.mossL, [1, 1, 0], 0, [1.1, 0.9, 1]], ['cone', [1.6, 4, 5], THO.red, [-2, 5.2, 0], [0, 0, 0.4]], ['box', [3, 1, 6], THO.redD, [5, 0.6, 0]]],
      jaw: [['box', [5, 1.6, 6], THO.mossL, [1.4, -0.6, 0]], ['box', [4, 0.8, 5], THO.redD, [1.4, 0.4, 0]]]}),
    charger: () => mount('boar', {h: 8, len: 18, legC: '#3d2f24', saddle: 5, top: 30,
      body: [['box', [19, 10, 11], '#4a3a30'], ['box', [8, 8, 9], '#3d2f24', [10.5, -0.5, 0]], ['box', [3, 3.4, 5], '#5a4636', [15.5, -1.5, 0]], ['cone', [0.9, 6, 4], THO.bone, [16, 0.5, -3], [0, 0, -1.2]], ['cone', [0.9, 6, 4], THO.bone, [16, 0.5, 3], [0, 0, -1.2]], ['cone', [1.6, 5, 4], THO.red, [4, 7, 0], [0, 0, -0.4]], ['cone', [1.6, 5, 4], THO.red, [-1, 7.4, 0], [0, 0, -0.4]], ['cone', [1.6, 5, 4], THO.red, [-6, 7, 0], [0, 0, -0.4]], ['box', [9, 2, 11.4], THO.redD, [-1, 4.5, 0]]]},
      {armC: THO.bark, skin: THO.bark, style: 'melee', torso: [['box', [6.5, 10, 8.5], THO.bark, [0, 5.5, 0]], ['sph', [3.5], THO.barkD, [0.8, 13.4, 0]], ['cone', [1, 4, 4], THO.bone, [0.8, 17, -2], [-0.5, 0, 0]], ['cone', [1, 4, 4], THO.bone, [0.8, 17, 2], [0.5, 0, 0]], ...pads(THO.red), ['box', [7, 3, 3], THO.barkD, [2, 0.5, -4.5]], ['box', [7, 3, 3], THO.barkD, [2, 0.5, 4.5]]],
        armR: [['cyl', [0.6, 0.6, 16, 5], THO.barkD, [6, -9.2, 0], [0, 0, -PI / 2]], ['box', [5, 8, 0.9], '#c9ccd2', [12, -8, 0]]],
        glow: [['torso', 4, 13.8, -1.1, 0.6, THO.eye], ['torso', 4, 13.8, 1.1, 0.6, THO.eye]]}),
    healer: () => biped('hex', {robe: 1, armC: THO.dark, skin: '#a58a72', style: 'staff',
      torso: [['cyl', [3.6, 7.2, 13, 7], THO.dark, [0, -4.5, 0]], ['cyl', [7.3, 7.3, 1.2, 7], THO.red, [0, -10.4, 0]], ['box', [6, 10, 8], THO.dark, [0, 5.5, 0]], ['box', [0.6, 12, 1.6], THO.red, [3.1, 1, 0]], ['sph', [3.2], '#a58a72', [0.6, 13.4, 0]], ['sph', [3.9, 8, 6], THO.redD, [-0.6, 14.4, 0]], ['cone', [0.8, 7, 4], THO.bone, [-0.5, 19.5, -3], [-0.6, 0, 0]], ['cone', [0.8, 7, 4], THO.bone, [-0.5, 19.5, 3], [0.6, 0, 0]]],
      armR: [['cyl', [0.6, 0.6, 30, 5], THO.barkD, [1, -6, 0]], ['cone', [0.6, 5, 4], THO.bone, [1, 11, -2], [-0.7, 0, 0]], ['cone', [0.6, 5, 4], THO.bone, [1, 11, 2], [0.7, 0, 0]]],
      glow: [['armR', 1, 10.5, 0, 1.9, THO.hex], ['torso', 3.7, 13.6, -1.1, 0.55, THO.hex], ['torso', 3.7, 13.6, 1.1, 0.55, THO.hex]]}),
    flyer: () => Object.assign(flyer('bat', {top: 14,
      body: [['sph', [5, 8, 6], '#3b2830', [0, 0, 0], 0, [1.3, 1, 1]], ['sph', [3.4], '#4a3038', [6.5, 1.5, 0]], ['cone', [1.2, 4, 4], '#3b2830', [6, 5.5, -1.8]], ['cone', [1.2, 4, 4], '#3b2830', [6, 5.5, 1.8]], ['cone', [0.5, 2, 4], THO.bone, [9.2, 0, -1], [0, 0, PI]], ['cone', [0.5, 2, 4], THO.bone, [9.2, 0, 1], [0, 0, PI]]],
      wing: [['box', [9, 0.6, 20], THO.redD, [-1, 0, -10]], ['box', [1.2, 1.2, 21], '#2b1d22', [3, 0.3, -10.5]], ['cone', [4, 8, 3], THO.redD, [-5, 0, -19], [PI / 2, 0, 0]]],
      glow: [[9, 2.5, -1.2, 0.6, THO.eye], [9, 2.5, 1.2, 0.6, THO.eye]]}), {fast: 14}),
    siege: () => siegeRig('ram', {cart: [['box', [16, 3, 11], THO.barkD, [0, 6, 0]], ['cyl', [1, 1, 14, 5], THO.bark, [-4, 12, -5], [0.3, 0, 0]], ['cyl', [1, 1, 14, 5], THO.bark, [-4, 12, 5], [-0.3, 0, 0]], ['box', [12, 2, 12], THO.hide, [-1, 18, 0]]],
      gun: [['cyl', [4, 4, 26, 8], THO.bark, [2, 0, 0], [0, 0, -PI / 2]], ['cone', [4.2, 7, 8], THO.bone, [18, 0, 0], [0, 0, -PI / 2]], ['tor', [4.3, 0.8, 5, 10], THO.red, [-6, 0, 0], [0, PI / 2, 0]]]},
      UNIT[1].melee()),
    tank: () => biped('colossus', {bulk: 1.5, legC: THO.barkD, bootC: THO.barkD, armC: THO.bark, handC: THO.barkD, skin: THO.moss, style: 'slam', top: 32, hipY: 12, sw: 10,
      leg: [['cyl', [3, 3.6, 12, 6], THO.barkD, [0, -6, 0]], ['cone', [4, 3, 6], THO.moss, [0.5, -11, 0]]],
      torso: [['dod', [10], THO.bark, [0, 9, 0], 0, [0.9, 1.05, 1]], ['ico', [9.5, 0], THO.moss, [-1, 12, 0], 0, [0.85, 0.7, 1.1]], ['dod', [5], THO.barkD, [2, 20, 0]], ['cone', [1.4, 9, 5], THO.barkD, [0, 25, -4], [-0.5, 0, 0.2]], ['cone', [1.4, 9, 5], THO.barkD, [0, 25, 4], [0.5, 0, 0.2]], ['sph', [1.8], THO.red, [3, 15, -7]], ['sph', [1.8], THO.red, [-3, 18, 6]], ['sph', [1.8], THO.red, [5, 8, 5]], ['ico', [5], THO.mossL, [0, 17, -9]], ['ico', [5], THO.mossL, [0, 17, 9]]],
      armBase: [['cyl', [2.6, 3.4, 13, 6], THO.bark, [0, -6, 0]], ['ico', [5.4, 0], THO.moss, [0, -14, 0]], ['cone', [1, 4, 4], THO.bone, [2, -18, 0], [0, 0, PI]]],
      glow: [['torso', 6.6, 20.6, -1.6, 0.8, THO.eye], ['torso', 6.6, 20.6, 1.6, 0.8, THO.eye]]}),
  },
};
/* ----- great beasts (champion lane units) ----- */
function beast(key, o) {
  const R = rig(); R.anim = animBeast; R.top = o.top || 44;
  R.body = attach(R.inner, geo('x:' + key + ':body', () => P(o.body)), 0, o.h, 0);
  const lg = geo('x:' + key + ':leg', () => P([['box', [5, o.h + 3, 5], o.legC, [0, -o.h / 2, 0]], ['box', [7, 2.4, 6.5], o.clawC, [1.2, -o.h + 1, 0]]]));
  const L = o.len * 0.33;
  R.legs = [[L, -o.wid], [L, o.wid], [-L, -o.wid], [-L, o.wid]].map(([x, z]) => attach(R.body, lg, x, 0, z));
  const ng = geo('x:' + key + ':neck', () => P(o.neck));
  R.necks = o.necks.map(([x, y, z, ry]) => { const n = attach(R.body, ng, x, y, z); n.rotation.y = ry; n.userData.ry = ry; return n; });
  if (o.wing) R.wings = [attach(R.body, geo('x:' + key + ':wingL', () => P(o.wing)), o.wingAt[0], o.wingAt[1], -o.wingAt[2]), attach(R.body, geo('x:' + key + ':wingR', () => P(mir(o.wing))), o.wingAt[0], o.wingAt[1], o.wingAt[2])];
  if (o.tail) R.tail = attach(R.body, geo('x:' + key + ':tail', () => P(o.tail)), -o.len * 0.45, 0, 0);
  for (const g of o.glow || []) R.necks.forEach(n => glowAt(n, g[0], g[1], g[2], g[3], g[4]));
  return R;
}
function animBeast(R, st) {
  const g = st.mv;
  R.legs.forEach((l, i) => l.rotation.z = Math.sin(st.walk * 0.55 + [0, PI, PI, 0][i]) * 0.55 * g);
  R.body.position.y = (R.body.userData.y0 ?? (R.body.userData.y0 = R.body.position.y)) + Math.abs(Math.sin(st.walk * 0.55)) * 1.2 * g;
  if (R.knees) R.knees.forEach((k, i) => k.rotation.z = -0.8 * Math.max(0, Math.cos(st.walk * 0.55 + [0, PI, PI, 0][i])) * g);
  if (R.tips) { const t = 0.75 + 0.15 * Math.sin(now * 2.6 + st.seed - 0.8); R.tips[0].rotation.x = -t * 0.6; R.tips[1].rotation.x = t * 0.6; }
  const biter = (Math.floor(st.seed * 7) + (st.n || 0)) % R.necks.length;
  lungeBody(R, st, 6); R.body.rotation.z = st.atk >= 0 ? kf(st.atk, 0, 0, 0.24, 0.12, 0.42, -0.08, 1, 0) : 0;
  R.necks.forEach((n, i) => {
    const ph = st.seed + i * 1.7;
    let z = 0.12 * Math.sin(now * 1.6 + ph);
    if (st.atk >= 0) { const a = st.atk < 0.4 ? 0.5 * ease(st.atk / 0.4) : 0.5 - 1.1 * ease(cl((st.atk - 0.4) / 0.25, 0, 1)); z += a * (i === biter ? 1 : 0.35); }
    if (st.cast >= 0) z += 0.4 * Math.sin(PI * st.cast);
    n.rotation.z = z; n.rotation.x = 0.12 * Math.sin(now * 1.2 + ph);
  });
  if (R.wings) { const f = Math.sin(now * 2.6 + st.seed) * 0.2 + g * 0.25 * Math.sin(st.walk * 0.55); R.wings[0].rotation.x = -0.35 - f; R.wings[1].rotation.x = 0.35 + f; }
  if (R.tail) R.tail.rotation.y = Math.sin(now * 1.8 + st.seed) * 0.35;
}
const DRAKE = () => beast('drake', {h: 14, len: 40, wid: 7.5, legC: '#c99436', clawC: '#5a3d24', top: 46,
  body: [['sph', [12, 10, 8], '#d9a441', [0, 0, 0], 0, [1.8, 0.9, 1]], ['sph', [10, 8, 6], '#f1d58a', [2, -4, 0], 0, [1.6, 0.6, 0.8]],
    ['box', [15, 3, 17], SUN.blue, [-2, 8.5, 0]], ['box', [16, 1.5, 18], SUN.gold, [-2, 10.2, 0]], ['cone', [2, 6, 4], SUN.blue, [8, 10, 0], [0, 0, -0.3]], ['cone', [2, 6, 4], SUN.blue, [-12, 9, 0], [0, 0, 0.3]]],
  neck: [['cyl', [3.2, 4.4, 20, 7], '#d9a441', [4, 8, 0], [0, 0, -0.85]], ['box', [13, 6.5, 7.5], '#e0b050', [14, 16.5, 0]], ['box', [10, 2.2, 6], '#b07a28', [15, 12.6, 0]],
    ['cone', [1.3, 8, 4], '#fff1c9', [9, 21.5, -2.6], [-0.3, 0, 1.0]], ['cone', [1.3, 8, 4], '#fff1c9', [9, 21.5, 2.6], [0.3, 0, 1.0]], ['cone', [1.6, 4, 4], SUN.blue, [5, 15, 0], [0, 0, 0.6]]],
  necks: [[17, 4, 0, 0]], wingAt: [-2, 8, 7],
  wing: [['box', [18, 1, 28], '#c0883a', [-3, 0, -14]], ['box', [3, 2, 30], '#8a5a20', [3, 0.8, -15]], ['box', [11, 1.2, 10], SUN.blue, [-6, 0.3, -25]]],
  tail: [['cone', [4.8, 28, 6], '#d9a441', [-14, 1, 0], [0, 0, PI / 2]], ['cone', [2.5, 6, 4], SUN.blue, [-26, 3, 0], [0, 0, PI / 2]]],
  glow: [[18.5, 18, -2.4, 0.9, '#fff3b0'], [18.5, 18, 2.4, 0.9, '#fff3b0']]});
const HYDRA = () => beast('hydra', {h: 11, len: 38, wid: 8, legC: '#2f4a32', clawC: THO.bone, top: 44,
  body: [['sph', [12, 10, 8], '#3f5f3a', [0, 0, 0], 0, [1.8, 0.85, 1.1]], ['sph', [10, 8, 6], '#a8b07a', [2, -4.5, 0], 0, [1.6, 0.55, 0.9]],
    ['cone', [2.4, 7, 4], THO.red, [6, 9, 0], [0, 0, -0.3]], ['cone', [2.4, 7, 4], THO.red, [-1, 10, 0], [0, 0, -0.2]], ['cone', [2.4, 7, 4], THO.red, [-8, 9, 0], [0, 0, 0.1]],
    ['ico', [5, 0], THO.mossL, [-4, 6, -8]], ['ico', [4, 0], THO.mossL, [5, 5, 9]]],
  neck: [['cyl', [2.4, 3.6, 22, 6], '#4a6e42', [4, 9, 0], [0, 0, -0.75]], ['box', [11, 5.5, 6.5], '#4a6e42', [14, 18.5, 0]], ['box', [9, 1.8, 5.4], THO.redD, [15, 15, 0]],
    ['cone', [0.6, 2.6, 4], THO.bone, [18, 14.6, -1.8], [0, 0, PI]], ['cone', [0.6, 2.6, 4], THO.bone, [18, 14.6, 1.8], [0, 0, PI]], ['cone', [1.5, 6, 4], THO.red, [9, 22, 0], [0, 0, 1.1]]],
  necks: [[15, 3, -6, 0.38], [17, 5, 0, 0], [15, 3, 6, -0.38]],
  tail: [['cone', [5, 26, 6], '#3f5f3a', [-13, 0, 0], [0, 0, PI / 2]], ['cone', [2, 6, 4], THO.red, [-18, 4, 0], [0, 0, 0.4]]],
  glow: [[17.5, 20, -1.8, 0.7, '#e8ff6a'], [17.5, 20, 1.8, 0.7, '#e8ff6a']]});

/* ----- the rest of each faction's roster ----- */
const NEWU = {
  storm: () => biped('storm', {robe: 1, armC: '#3a5f9e', skin: SUN.skin, style: 'staff',
    torso: [['cyl', [3.8, 7, 13, 8], '#2a4472', [0, -4.5, 0]], ['cyl', [7.1, 7.1, 1.2, 8], '#9fd8ff', [0, -10.4, 0]], ['box', [6, 10, 8], '#3a5f9e', [0, 5.5, 0]], ['box', [0.6, 12, 2], SUN.gold, [3.1, 1, 0]], ['sph', [3.2], SUN.skin, [0.4, 13.6, 0]], ['cone', [4.4, 10, 8], '#2a4472', [-0.6, 19, 0], [0, 0, -0.25]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, -1.1]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, 1.1]]],
    armR: [['cyl', [0.55, 0.55, 30, 5], SUN.woodD, [1, -6, 0]], ['tor', [2.4, 0.5, 4, 10], '#9fd8ff', [1, 10.5, 0], [0, PI / 2, 0]]],
    glow: [['armR', 1, 10.5, 0, 1.6, '#bfe9ff']]}),
  ward: () => biped('ward', {legC: SUN.trouser, armC: '#d0d4da', skin: SUN.skin, style: 'melee',
    torso: [...torsoBase({body: '#d0d4da', skin: SUN.skin}), ...pads(SUN.gold), ...sunHelm(SUN.gold), ['box', [0.8, 3, 9], '#9fd8ff', [3.3, 6, 0]]],
    armL: [['box', [1.4, 14, 9], '#e9e2cf', [2, -7, -1.4]], ['box', [1.5, 5, 5], '#9fd8ff', [2.4, -7, -1.4]]],
    armR: [['box', [14, 1.6, 0.8], '#e1e5ea', [8, -9.2, 0]], ['box', [1.2, 1, 4], SUN.gold, [1.5, -9.2, 0]]],
    glow: [['armL', 3.2, -7, -1.4, 1.1, '#bfe9ff']]}),
  kite: () => flyer('kite', {top: 14,
    body: [['cyl', [3.6, 3.6, 15, 8], '#8a6a45', [0, 0, 0], [0, 0, PI / 2]], ['cone', [3.6, 5, 8], SUN.gold, [10, 0, 0], [0, 0, -PI / 2]], ['box', [6, 4, 6], SUN.blue, [-1, 3.5, 0]], ['sph', [2.4], SUN.skin, [-0.5, 7.5, 0]], ['cyl', [2.4, 2.4, 1.6, 8], SUN.steel, [-0.5, 9.4, 0]],
      ['box', [7, 0.8, 9], '#efe6d0', [-10, 1, 0]], ['tor', [3, 0.6, 4, 10], SUN.gold, [-12, 2, 0], [0, PI / 2, 0]]],
    wing: [['box', [8, 0.6, 16], '#efe6d0', [0, 0, -8]], ['box', [1, 1, 16], SUN.woodD, [3, 0.3, -8]], ['box', [8.2, 0.7, 1.5], SUN.blue, [0, 0.1, -15]]]}),
  strider: () => mount('strider', {h: 13, len: 28, legC: '#3d2f24', saddle: 9, top: 44,
    body: [['box', [28, 13, 14], '#5a4636'], ['box', [10, 9, 10], '#4a3a30', [16, 2, 0]], ['cone', [1.4, 10, 4], THO.bone, [20, 9, -4], [0.4, 0, -0.9]], ['cone', [1.4, 10, 4], THO.bone, [20, 9, 4], [-0.4, 0, -0.9]],
      ['cone', [2, 7, 4], THO.red, [8, 9, 0], [0, 0, -0.3]], ['cone', [2, 7, 4], THO.red, [0, 9.5, 0], [0, 0, -0.2]], ['cone', [2, 7, 4], THO.red, [-8, 9, 0], [0, 0, 0.1]],
      ['box', [14, 6, 15], THO.hide, [-2, 9.5, 0]], ['cyl', [4, 4, 5, 10], '#c9a56a', [-2, 15, -5], [PI / 2, 0, 0]], ['cyl', [4, 4, 5, 10], '#c9a56a', [-2, 15, 5], [PI / 2, 0, 0]], ['box', [3, 3, 14], '#3d2f24', [-16, 4, 0], [0, 0, 0.6]]]}),
  moth: () => flyer('moth', {top: 14,
    body: [['sph', [4.5, 8, 6], '#5a4a5a', [0, 0, 0], 0, [1.7, 0.9, 0.9]], ['sph', [3], '#6a5a6a', [7.5, 1, 0]], ['cone', [0.4, 7, 4], '#3a2a3a', [9, 6, -2], [-0.4, 0, -0.5]], ['cone', [0.4, 7, 4], '#3a2a3a', [9, 6, 2], [0.4, 0, -0.5]]],
    wing: [['box', [12, 0.5, 18], '#a890b8', [-1, 0, -9]], ['box', [8, 0.6, 9], '#6a4a7a', [-5, 0.1, -16]], ['box', [3, 0.7, 3], '#e8ff6a', [-2, 0.2, -11]]],
    glow: [[9.5, 2, -1.2, 0.6, '#e8ff6a'], [9.5, 2, 1.2, 0.6, '#e8ff6a']]}),
  rot: () => biped('rot', {robe: 1, armC: THO.moss, skin: '#9a8a6a', style: 'staff',
    torso: [['cyl', [3.6, 7.2, 13, 7], '#3a4a2a', [0, -4.5, 0]], ['cyl', [7.3, 7.3, 1.2, 7], THO.mossL, [0, -10.4, 0]], ['box', [6, 10, 8], THO.moss, [0, 5.5, 0]], ['sph', [3.2], '#9a8a6a', [0.6, 13.4, 0]], ['sph', [3.9, 8, 6], '#3a4a2a', [-0.6, 14.4, 0]],
      ['ico', [3.4, 0], THO.mossL, [-1, 10, -3.6]], ['ico', [3.4, 0], THO.mossL, [-1, 10, 3.6]]],
    armR: [['cyl', [0.6, 0.6, 30, 5], THO.barkD, [1, -6, 0]], ['sph', [2.6], THO.bone, [1, 10.5, 0]], ['box', [1, 1, 1], '#1a1410', [3.2, 10.8, -0.8]], ['box', [1, 1, 1], '#1a1410', [3.2, 10.8, 0.8]]],
    glow: [['armR', 1, 13, 0, 1.4, '#b8ff6a'], ['torso', 3.7, 13.6, -1.1, 0.55, '#b8ff6a'], ['torso', 3.7, 13.6, 1.1, 0.55, '#b8ff6a']]}),
};
const MODELS = {pike: () => UNIT[0].melee(), sling: () => UNIT[0].ranged(), lancer: () => UNIT[0].charger(), priest: () => UNIT[0].healer(), storm: NEWU.storm, ward: NEWU.ward,
  kite: NEWU.kite, bombard: () => UNIT[0].siege(), golem: () => UNIT[0].tank(), kestrel: () => UNIT[0].flyer(), drake: () => DRAKE(),
  thornling: () => UNIT[1].melee(), spitter: () => UNIT[1].ranged(), ram: () => UNIT[1].siege(), boar: () => UNIT[1].charger(), strider: NEWU.strider, bat: () => UNIT[1].flyer(), moth: NEWU.moth,
  hex: () => UNIT[1].healer(), rot: NEWU.rot, colossus: () => UNIT[1].tank(), hydra: () => HYDRA()};

/* ----- units redrawn so every soldier has its own silhouette ----- */
const LOOK = {
  // Thornling: a small, hunched, sap-green imp with a crest of red thorns down its back
  thornling: () => biped('thornling2', {legC: '#6f7f32', bootC: '#3d4a1c', armC: '#7d8f38', skin: '#8fa040', handC: '#3d4a1c', style: 'dual', lean: 0.55, hipY: 8, sw: 5,
    leg: [['box', [3, 8, 3.2], '#6f7f32', [0, -4, 0]], ['cone', [2.2, 4, 5], '#3d4a1c', [1.6, -7.6, 0], [0, 0, -PI / 2]]],
    torso: [['sph', [5, 8, 6], '#7d8f38', [0, 5, 0], 0, [1, 1.1, 1.05]], ['sph', [4.4, 8, 6], '#8fa040', [2.4, 11.5, 0]], ['box', [3, 1.4, 5], '#2b1d14', [5.6, 10.2, 0]],
      ['cone', [1.2, 6, 4], THO.red, [-3, 12, 0], [0, 0, 0.7]], ['cone', [1.2, 6, 4], THO.red, [-4.5, 8, 0], [0, 0, 1.0]], ['cone', [1.2, 5, 4], THO.red, [-4.5, 4, 0], [0, 0, 1.3]],
      ['cone', [1, 5, 4], THO.red, [1, 15.5, -2.4], [-0.6, 0, -0.3]], ['cone', [1, 5, 4], THO.red, [1, 15.5, 2.4], [0.6, 0, -0.3]], ['cone', [1.6, 3, 4], '#8fa040', [2, 12, -4.6], [-1.4, 0, 0]], ['cone', [1.6, 3, 4], '#8fa040', [2, 12, 4.6], [1.4, 0, 0]]],
    armBase: [['box', [2.2, 10, 2.2], '#7d8f38', [0, -5, 0]], ['cone', [0.7, 5, 4], THO.bone, [1, -11.5, 0], [0, 0, PI]], ['cone', [0.7, 5, 4], THO.bone, [-0.6, -11.5, 0.8], [0, 0, PI]]],
    glow: [['torso', 6.6, 12.6, -1.5, 0.9, '#ffe14a'], ['torso', 6.6, 12.6, 1.5, 0.9, '#ffe14a']]}),
  // Root Ram: a living log on stubby root legs, a horned skull lashed to its front
  ram: () => mount('ram2', {h: 7, len: 30, legC: '#4a3426', hoofC: THO.moss, top: 26,
    body: [['cyl', [6.5, 7, 34, 9], THO.bark, [0, 3, 0], [0, 0, PI / 2]], ['cyl', [6.6, 6.6, 2, 9], THO.barkD, [-8, 3, 0], [0, 0, PI / 2]], ['cyl', [6.6, 6.6, 2, 9], THO.barkD, [6, 3, 0], [0, 0, PI / 2]],
      ['sph', [6, 8, 6], THO.bone, [19, 4, 0], 0, [1.1, 0.9, 1]], ['cone', [2, 12, 5], THO.bone, [21, 10, -5], [-0.5, 0, -1.1]], ['cone', [2, 12, 5], THO.bone, [21, 10, 5], [0.5, 0, -1.1]], ['box', [2, 2.4, 6], '#1a1410', [24.5, 4.5, 0]],
      ['ico', [5, 0], THO.moss, [-4, 9, 0], 0, [2.2, 0.6, 1]], ['ico', [3.4, 0], THO.mossL, [8, 9, 2]], ['cone', [1.4, 8, 4], THO.barkD, [-17, 6, -3], [0, 0, 1.2]], ['cone', [1.4, 8, 4], THO.barkD, [-17, 2, 3], [0, 0, 1.6]],
      ['tor', [6.9, 0.9, 5, 10], THO.red, [12, 3, 0], [0, PI / 2, 0]]]}),
  // Boar Rider: a big black-bristled boar, the rider swinging a bramble net
  boar: () => mount('boar2', {h: 9, len: 21, legC: '#241a16', saddle: 6, top: 32,
    body: [['box', [21, 12, 13], '#2e2420'], ['box', [9, 10, 11], '#241a16', [12, 0, 0]], ['box', [3.4, 4, 6], '#6a5040', [17.5, -1.5, 0]], ['cone', [1.1, 8, 4], '#f4ecd8', [18, 1, -3.6], [0.3, 0, -1.4]], ['cone', [1.1, 8, 4], '#f4ecd8', [18, 1, 3.6], [-0.3, 0, -1.4]],
      ['cone', [1.4, 6, 4], '#1a1412', [6, 8, 0], [0, 0, -0.5]], ['cone', [1.4, 6, 4], '#1a1412', [1, 8.4, 0], [0, 0, -0.4]], ['cone', [1.4, 6, 4], '#1a1412', [-4, 8, 0], [0, 0, -0.3]], ['box', [10, 2.2, 13.4], THO.red, [-1, 5.5, 0]], ['cone', [1.2, 3, 4], '#2e2420', [14, 7, -3]], ['cone', [1.2, 3, 4], '#2e2420', [14, 7, 3]]]},
    {armC: '#8a3a2a', skin: '#a58a72', style: 'throw', torso: [['box', [6.5, 10, 8.5], '#8f2a3e', [0, 5.5, 0]], ['sph', [3.4], '#a58a72', [0.8, 13.4, 0]], ['sph', [3.7, 8, 6], '#5a4636', [-0.4, 14.6, 0], 0, [1, 0.7, 1]], ['cone', [1, 4, 4], THO.bone, [0, 17, -2.6], [-0.7, 0, 0]], ['cone', [1, 4, 4], THO.bone, [0, 17, 2.6], [0.7, 0, 0]], ['box', [7, 3, 3], THO.barkD, [2, 0.5, -4.5]], ['box', [7, 3, 3], THO.barkD, [2, 0.5, 4.5]]],
      armR: [['tor', [4.4, 0.5, 4, 10], '#9a8a5a', [0, -13, 0]], ['box', [8, 0.4, 0.4], '#9a8a5a', [0, -13, 0]], ['box', [0.4, 0.4, 8], '#9a8a5a', [0, -13, 0]]]}),
  // Thornback Strider: a tall stilt-legged beast with a long neck, war drums and a drummer on its back
  strider: () => mount('strider2', {h: 26, len: 20, legC: '#5a4636', hoofC: '#2b2118', saddle: 12, top: 62,
    body: [['sph', [9, 8, 6], '#6b5040', [0, 2, 0], 0, [1.3, 0.75, 0.9]], ['cyl', [2.2, 3, 22, 6], '#6b5040', [12, 12, 0], [0, 0, -0.6]], ['box', [9, 5, 6], '#5a4636', [21, 21, 0]], ['cone', [1, 6, 4], THO.bone, [19, 25, -2], [-0.3, 0, 0.5]], ['cone', [1, 6, 4], THO.bone, [19, 25, 2], [0.3, 0, 0.5]],
      ['cyl', [5, 5, 7, 12], '#c9a56a', [-5, 11, -8], [PI / 2, 0, 0]], ['cyl', [5.2, 5.2, 0.8, 12], THO.red, [-5, 11, -11.6], [PI / 2, 0, 0]], ['cyl', [5, 5, 7, 12], '#c9a56a', [-5, 11, 8], [PI / 2, 0, 0]], ['cyl', [5.2, 5.2, 0.8, 12], THO.red, [-5, 11, 11.6], [PI / 2, 0, 0]],
      ['cone', [1.8, 9, 4], THO.red, [2, 8, 0], [0, 0, -0.3]], ['cone', [1.8, 9, 4], THO.red, [-6, 8, 0], [0, 0, 0.2]], ['box', [2, 2, 12], '#5a4636', [-11, 1, 0], [0, 0, 0.9]]]},
    {armC: THO.bark, skin: '#a58a72', style: 'slam', torso: [['box', [6, 9, 8], THO.dark, [0, 5, 0]], ['sph', [3.3], '#a58a72', [0.8, 12.4, 0]], ['box', [7, 2, 2], THO.red, [0.8, 14.6, 0]], ['box', [7, 3, 3], THO.barkD, [2, 0.5, -4.5]], ['box', [7, 3, 3], THO.barkD, [2, 0.5, 4.5]]],
      armR: [['cyl', [0.4, 0.6, 9, 4], THO.bone, [0, -12, 0]], ['sph', [1.4], THO.bone, [0, -16, 0]]], armL: [['cyl', [0.4, 0.6, 9, 4], THO.bone, [0, -12, 0]], ['sph', [1.4], THO.bone, [0, -16, 0]]]}),
  // Hexweaver: tall and gaunt in a ragged black robe, antler crown and a bone mask, curse lights circling its head
  hex: () => biped('hex2', {robe: 1, armC: '#2a2230', skin: '#e8dcc0', style: 'staff', top: 28,
    torso: [['cyl', [3.2, 8.2, 16, 7], '#2a2230', [0, -5.5, 0]], ['box', [0.6, 4, 12], '#2a2230', [-1, -13, 0], [0, 0, 0.15]], ['box', [5.4, 11, 7.4], '#3a2e44', [0, 6, 0]], ['box', [0.6, 14, 1.4], THO.hex, [2.8, 2, 0]],
      ['sph', [3.1, 8, 6], '#e8dcc0', [0.8, 14.4, 0], 0, [1, 1.2, 1]], ['box', [0.8, 1.6, 4.4], '#1a1410', [3.6, 14.8, 0]],
      ['cyl', [0.4, 0.5, 9, 4], '#d9cfb0', [-0.5, 20, -2.6], [-0.5, 0, 0]], ['cyl', [0.4, 0.5, 9, 4], '#d9cfb0', [-0.5, 20, 2.6], [0.5, 0, 0]], ['cyl', [0.3, 0.4, 4, 4], '#d9cfb0', [1, 22, -4.8], [-0.2, 0, -0.7]], ['cyl', [0.3, 0.4, 4, 4], '#d9cfb0', [1, 22, 4.8], [0.2, 0, -0.7]], ['cyl', [0.3, 0.4, 4, 4], '#d9cfb0', [-2, 23.5, -4.2], [-0.1, 0, 0.7]], ['cyl', [0.3, 0.4, 4, 4], '#d9cfb0', [-2, 23.5, 4.2], [0.1, 0, 0.7]]],
    armR: [['cyl', [0.5, 0.5, 32, 5], '#1a1410', [1, -6, 0]], ['tor', [2.2, 0.4, 4, 8], THO.hex, [1, 11, 0], [0, PI / 2, 0]]],
    glow: [['armR', 1, 11, 0, 1.4, THO.hex], ['torso', 3.8, 15.2, -1, 0.55, THO.hex], ['torso', 3.8, 15.2, 1, 0.55, THO.hex], ['torso', -3, 22, -6, 0.8, THO.hex], ['torso', -3, 20, 6, 0.8, THO.hex]]}),
  // Rot Shaman: a squat, broad bog-dweller under a mossy hump, toadstools on its back and a swinging green lantern
  rot: () => biped('rot2', {bulk: 1.35, legC: '#5a4a3e', bootC: '#2e261f', armC: '#7a6a58', skin: '#9a8a72', handC: '#5a4a3e', style: 'staff', lean: 0.3, hipY: 8, top: 24,
    leg: [['box', [4.4, 8, 4.6], '#5a4a3e', [0, -4, 0]], ['box', [6, 2, 5], '#2e261f', [1, -8, 0]]],
    torso: [['sph', [7.5, 8, 6], '#7a6a58', [0, 6, 0], 0, [1, 0.9, 1.1]], ['ico', [6.5, 0], '#4a5a36', [-3, 11, 0], 0, [1, 0.8, 1.3]], ['sph', [3.6, 8, 6], '#9a8a72', [4.4, 9.5, 0]], ['box', [2.4, 1, 4], '#1a1410', [7.4, 8.4, 0]],
      ['cyl', [0.6, 0.8, 3, 5], '#e8dcc0', [-5, 15, -3]], ['sph', [2.6, 8, 4], '#c0394f', [-5, 17, -3], 0, [1, 0.5, 1]], ['cyl', [0.5, 0.7, 2.6, 5], '#e8dcc0', [-2, 15.5, 4]], ['sph', [2.2, 8, 4], '#e8a040', [-2, 17.2, 4], 0, [1, 0.5, 1]], ['sph', [1.6, 6, 4], '#c0394f', [-7, 13, 3], 0, [1, 0.5, 1]]],
    armR: [['cyl', [0.7, 0.9, 24, 5], THO.barkD, [1, -3, 0]], ['box', [4, 1, 1], THO.barkD, [3, 9, 0]], ['box', [3, 4, 3], '#3a4a2a', [5, 6, 0]]],
    glow: [['armR', 5, 6, 0, 2.2, '#b8ff6a'], ['torso', 7.6, 10.4, -1.3, 0.6, '#e8ff6a'], ['torso', 7.6, 10.4, 1.3, 0.6, '#e8ff6a']]}),
  // Lancer: a white charger in blue and gold barding, a long lance with a pennant
  lancer: () => mount('horse2', {h: 12, len: 21, legC: '#cfc8b8', hoofC: '#4a3a2a', saddle: 5, top: 38,
    body: [['box', [21, 9.5, 9.5], '#e8e2d4'], ['box', [16, 6, 10.4], SUN.blue, [0, 1, 0]], ['box', [16.2, 1.2, 10.6], SUN.gold, [0, 4.2, 0]], ['box', [16.2, 1.2, 10.6], SUN.gold, [0, -2.2, 0]],
      ['box', [5, 11, 5], '#e8e2d4', [11, 5, 0], [0, 0, -0.5]], ['box', [9, 4.5, 4.6], '#e8e2d4', [16, 9.6, 0], [0, 0, -0.35]], ['box', [6, 4.6, 5], SUN.blue, [15, 10.5, 0], [0, 0, -0.35]], ['cone', [0.6, 4, 4], SUN.gold, [14, 14, 0]],
      ['box', [6, 2.4, 1.4], '#c9b98a', [9.5, 9.6, 0], [0, 0, -0.5]], ['box', [2, 10, 2.4], '#d9d2c0', [-11.5, -1, 0], [0, 0, 0.5]]]},
    {armC: SUN.steel, skin: SUN.skin, style: 'thrust', torso: [...torsoBase({body: SUN.steel, skin: SUN.skin}), ['box', [7, 3, 3], SUN.trouser, [2, 0.5, -4.5]], ['box', [7, 3, 3], SUN.trouser, [2, 0.5, 4.5]], ...pads(SUN.gold), ...sunHelm(), ['cone', [1.6, 7, 5], SUN.blue, [-1, 23.5, 0], [0, 0, 0.5]]],
      armR: [['cyl', [0.8, 0.4, 50, 5], SUN.cloth, [17, -9.2, 0], [0, 0, -PI / 2]], ['cone', [1.8, 3, 6], SUN.gold, [-6, -9.2, 0], [0, 0, PI / 2]], ['box', [8, 4, 0.3], SUN.blue, [33, -7, 0]]],
      armL: [['box', [1, 10, 8], SUN.gold, [1.8, -7, -1.4]], ['box', [1.1, 6, 2], SUN.blue, [2.4, -7, -1.4]]]}),
  // Slinger: a lightly built skirmisher in a green hood, no armour, a pouch of stones
  sling: () => biped('sling2', {legC: '#6a5a40', armC: '#7a5a3a', skin: SUN.skin, style: 'throw', bulk: 0.9,
    torso: [...torsoBase({body: '#5f7a3a', skin: SUN.skin, bulk: 0.9}), ['cone', [4.4, 8, 8], '#4f6a2e', [-0.4, 15.5, 0], [0, 0, 0.35]], ['box', [3, 6, 7], '#4f6a2e', [-3.6, 10, 0]], ['sph', [2.2], '#8a6a45', [2, 2, -4]], ['box', [0.6, 9, 1], '#8a6a45', [2.8, 6, 0], [0.6, 0, 0]]],
    armR: [['box', [0.3, 7, 0.3], SUN.woodD, [0, -12.5, 0]], ['sph', [1.4], '#8a8580', [0, -16, 0]]],
    armL: [['sph', [1.2], '#8a8580', [0.5, -10, 0]]]}),
  // Lantern Priest: tall white mitre and a great lantern hung from a crook
  priest: () => biped('priest2', {robe: 1, armC: SUN.cloth, skin: SUN.skin, style: 'staff', top: 27,
    torso: [['cyl', [3.8, 7.6, 13, 8], '#fbf6ea', [0, -4.5, 0]], ['cyl', [7.7, 7.7, 1.2, 8], SUN.gold, [0, -10.4, 0]], ['box', [6, 10, 8], '#fbf6ea', [0, 5.5, 0]], ['box', [0.6, 14, 2.4], SUN.gold, [3.1, 1, 0]], ['box', [0.7, 3, 3], SUN.blue, [3.3, 6, 0]],
      ['sph', [3.2], SUN.skin, [0.4, 13.6, 0]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, -1.1]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, 1.1]],
      ['cone', [3, 9, 4], '#fbf6ea', [0, 20.5, 0], [0, PI / 4, 0]], ['box', [0.4, 8, 1], SUN.gold, [1.6, 20, 0]]],
    armR: [['cyl', [0.55, 0.55, 30, 5], SUN.gold, [1, -6, 0]], ['tor', [2.4, 0.5, 4, 10, PI], SUN.gold, [3.4, 9, 0], [0, 0, 0]], ['box', [0.3, 3, 0.3], SUN.goldD, [5.8, 7, 0]], ['box', [3.6, 4.6, 3.6], SUN.goldD, [5.8, 3.6, 0]]],
    glow: [['armR', 5.8, 3.6, 0, 2.4, '#fff3b0']]}),
};
// how big each soldier stands in the world
const USCALE = {pike: 1, sling: 0.9, lancer: 1.1, priest: 1.05, storm: 1.05, ward: 1.12, kite: 1, bombard: 1.05, golem: 1.4, kestrel: 1, drake: 1.3,
  thornling: 0.72, spitter: 1, ram: 1.25, boar: 1.12, strider: 1.15, bat: 0.85, moth: 1.15, hex: 1.05, rot: 1.15, colossus: 1.5, hydra: 1.3, barkling: 0.72, sporecap: 0.95, shagtusk: 1.25, cairn: 1.5};
const WARDEN = () => biped('warden', {bulk: 1.2, legC: '#4c7a55', armC: '#9fc6a0', skin: '#bfe3c0', style: 'slam', top: 26,
  torso: [['dod', [7.5], '#9fc6a0', [0, 7, 0]], ['dod', [4], '#bfe3c0', [1, 15.5, 0]], ...pads('#4c7a55', 11, 7, 1.3)],
  armBase: [['box', [3.5, 10, 3.5], '#9fc6a0', [0, -5, 0]], ['dod', [3.6], '#4c7a55', [0, -11, 0]]],
  glow: [['torso', 4.4, 16, -1, 0.7, '#e8fff0'], ['torso', 4.4, 16, 1, 0.7, '#e8fff0']]});

/* ----- heroes ----- */
function heroSpec(id, tc) {
  const cape = c => ['box', [0.8, 13, 8.4], c || tc, [-3.7, 4, 0], [0, 0, 0.14]];
  switch (id) {
    case 'varka': return {bulk: 1.15, legC: '#5a4030', armC: '#c98d5f', skin: '#c98d5f', style: 'melee', top: 24,
      torso: [...torsoBase({body: '#6b4a33', skin: '#c98d5f', bulk: 1.15}), ['box', [3, 4, 5], '#d9673a', [3, 11.5, 0]], ['sph', [3.6, 8, 6], '#4a4a50', [0.2, 15.2, 0], 0, [1, 0.7, 1]], ['cone', [1.2, 6, 5], '#e8dcc0', [0, 17, -4.2], [-1.1, 0, 0]], ['cone', [1.2, 6, 5], '#e8dcc0', [0, 17, 4.2], [1.1, 0, 0]], ...pads('#d9c8a8', 10.5, 6.4, 1.3), cape()],
      armR: [['cyl', [0.7, 0.7, 24, 5], '#5a3d24', [8, -9.2, 0], [0, 0, -PI / 2]], ['box', [6, 11, 1.1], '#d0d4da', [17, -9.2, 0]], ['box', [6.6, 1.4, 1.3], '#9aa0aa', [17, -3.8, 0]]]};
    case 'isolde': return {legC: '#5a4030', armC: '#7a5a3a', skin: '#e8c09a', style: 'bow', top: 23,
      torso: [...torsoBase({body: '#7a5a3a', skin: '#e8c09a'}), ['sph', [3.9, 8, 6], '#e0a458', [-0.6, 14.4, 0]], ['box', [3, 8, 7], '#e0a458', [-3.4, 10, 0]], ['cyl', [1.4, 1.4, 10, 6], '#5a3d24', [-4.2, 9, 2], [0.3, 0, 0.2]], ['box', [0.6, 3, 1.2], '#f1e4c6', [-4.2, 14.6, 3.6]], cape()],
      armL: [['tor', [8, 0.55, 4, 14, PI], '#6b4a2b', [0, -9.2, 0], [PI, 0, 0]], ['box', [16, 0.2, 0.2], '#efe6d0', [0, -9.2, 0]]]};
    case 'brannoc': return {bulk: 1.3, legC: '#6f747d', armC: '#8a8f98', skin: '#d9a77d', style: 'melee', top: 25,
      torso: [...torsoBase({body: '#8a8f98', skin: '#d9a77d', bulk: 1.3}), ['cyl', [3.9, 4.1, 5.5, 8], '#6f747d', [0.2, 14.6, 0]], ['box', [1, 1, 6], '#1a1410', [3.8, 14.4, 0]], ...pads('#6f747d', 10.5, 7, 1.4), cape()],
      armL: [['box', [1.5, 17, 12], tc, [2.2, -6, -1.5]], ['box', [1.6, 15, 1.6], '#d0d4da', [2.6, -6, -1.5]], ['box', [1.6, 1.6, 10], '#d0d4da', [2.6, -4, -1.5]]],
      armR: [['cyl', [0.7, 0.7, 16, 5], '#5a3d24', [6, -9.2, 0], [0, 0, -PI / 2]], ['box', [5, 6, 6], '#7d858f', [13, -9.2, 0]]]};
    case 'tamsin': return {bulk: 1.1, legC: '#4a5a78', armC: '#6f8fb3', skin: '#e3b48a', style: 'melee', top: 25,
      torso: [...torsoBase({body: '#6f8fb3', skin: '#e3b48a', bulk: 1.1}), ['cyl', [3.7, 3.9, 4.6, 8], '#8fa8c8', [0.2, 15, 0]], ['box', [5, 5, 1.2], tc, [-1, 19.5, 0], [0, 0, -0.3]], ...pads('#8fa8c8', 10.3, 6.2, 1.15), cape()],
      armR: [['box', [20, 1.8, 0.8], '#e1e5ea', [11, -9.2, 0]], ['box', [1.2, 1, 5], SUN.gold, [1.5, -9.2, 0]]],
      armL: [['cyl', [5.5, 5.5, 1.2, 12], tc, [2.2, -7, -1.5], [0, 0, PI / 2]], ['cyl', [2, 2, 1.4, 8], '#d0d4da', [2.6, -7, -1.5], [0, 0, PI / 2]]]};
    case 'oriel': return {robe: 1, armC: '#f2d58a', skin: '#f0c9a0', style: 'staff', top: 25,
      torso: [['cyl', [3.8, 7.4, 13, 8], '#fff1c9', [0, -4.5, 0]], ['cyl', [7.5, 7.5, 1.3, 8], '#f2d58a', [0, -10.4, 0]], ['box', [6, 10, 8], '#f2d58a', [0, 5.5, 0]], ['box', [0.6, 14, 2], '#fff1c9', [3.1, 1, 0]], ['sph', [3.2], '#f0c9a0', [0.4, 13.6, 0]], ['sph', [3.6, 8, 6], '#d9b26a', [-0.7, 14.8, 0]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, -1.1]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.4, 13.9, 1.1]], cape()],
      armR: [['cyl', [0.6, 0.6, 34, 5], '#fff1c9', [1, -6, 0]], ['tor', [3, 0.6, 4, 12], '#f2c14e', [1, 13, 0], [0, PI / 2, 0]]],
      glow: [['armR', 1, 13, 0, 2.2, '#fff6c0'], ['torso', -1, 19.6, 0, 0.9, '#fff6c0']]};
    case 'pell': return {robe: 1, armC: '#7fae5b', skin: '#d9b48a', style: 'staff', top: 26,
      torso: [['cyl', [4, 7.6, 13, 7], '#5f8a3f', [0, -4.5, 0]], ['box', [6.5, 10, 8.5], '#7fae5b', [0, 5.5, 0]], ['ico', [5.5, 0], '#5f8a3f', [-1.5, 10, 0], 0, [0.8, 0.9, 1.4]], ['sph', [3.2], '#d9b48a', [0.6, 13.6, 0]], ['box', [3, 4, 5], '#b9b9a8', [2.4, 11.4, 0]], ['cone', [0.6, 6, 4], '#8a6a45', [0, 18.5, -2.5], [-0.5, 0, 0]], ['cone', [0.6, 6, 4], '#8a6a45', [0, 18.5, 2.5], [0.5, 0, 0]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.6, 14, -1.1]], ['box', [0.6, 0.8, 0.8], '#1a1410', [3.6, 14, 1.1]], cape()],
      armR: [['cyl', [0.7, 0.9, 32, 5], '#6b4a2b', [1, -6, 0]], ['ico', [3.2, 0], '#7fae5b', [1, 11, 0]], ['ico', [2, 0], '#9bd06a', [2.5, 13, 1.5]]],
      glow: [['armR', 1, 12, 0, 1.2, '#d8ffb0']]};
    case 'quill': return {legC: '#3a3048', armC: '#9b7fc9', skin: '#e3b48a', style: 'xbow', top: 23,
      torso: [...torsoBase({body: '#4a3d60', skin: '#e3b48a'}), ['sph', [3.9, 8, 6], '#9b7fc9', [-0.5, 14.3, 0]], ['box', [1, 2, 6], '#2a2233', [3.5, 13.2, 0]], ['box', [4, 9, 7.5], '#9b7fc9', [-3.2, 8, 0]], cape()],
      armR: [['box', [14, 1.8, 1.8], '#5a3d24', [6, -9.2, 0]], ['tor', [6, 0.5, 4, 10, PI], '#3d3d42', [12, -9.2, 0], [PI / 2, 0, -PI / 2]]]};
    case 'nyx': return {legC: '#2b2f3d', armC: '#4e5d7a', skin: '#d9b08c', style: 'dual', top: 23,
      torso: [...torsoBase({body: '#3a4459', skin: '#d9b08c'}), ['sph', [3.9, 8, 6], '#2b2f3d', [-0.5, 14.4, 0]], ['box', [1, 1.6, 6], '#1a1d26', [3.5, 13, 0]], ['box', [4.5, 12, 8], '#2b2f3d', [-3, 7, 0]], cape()],
      armR: [['box', [9, 1.2, 0.6], '#e1e5ea', [5, -9.2, 0]], ['box', [1, 1, 3], tc, [0.5, -9.2, 0]]],
      armL: [['box', [9, 1.2, 0.6], '#e1e5ea', [5, -9.2, 0]], ['box', [1, 1, 3], tc, [0.5, -9.2, 0]]],
      glow: [['torso', 3.8, 14.3, -1.1, 0.5, '#9fd8ff'], ['torso', 3.8, 14.3, 1.1, 0.5, '#9fd8ff']]};
    // Brenna Hearthcall: hooded caller in ember-orange, a lantern staff with a live coal in it
    case 'brenna': return {robe: 1, armC: '#c45a24', skin: '#e8b48a', style: 'staff', top: 25,
      torso: [['cyl', [3.8, 7.6, 13, 8], '#7a3a1e', [0, -4.5, 0]], ['cyl', [7.7, 7.7, 1.2, 8], '#e8803a', [0, -10.4, 0]], ['box', [6, 10, 8], '#c45a24', [0, 5.5, 0]],
        ['box', [6.4, 1.2, 8.4], '#5a3018', [0, 1.5, 0]], ['sph', [3.2], '#e8b48a', [0.4, 13.6, 0]], ['cone', [4.6, 9, 8], '#7a3a1e', [-0.6, 16.4, 0], [0, 0, 0.25]],
        ['box', [1.6, 3, 7.4], '#7a3a1e', [-2.6, 13, 0]], ['sph', [1.2], '#ffcf7a', [-2.2, 6.8, 3.6]], cape('#7a3a1e')],
      armR: [['cyl', [0.7, 0.8, 32, 5], '#4a2e1a', [1, -6, 0]], ['box', [4, 4.5, 4], '#2b2b30', [1, 12, 0]], ['sph', [1.7], '#ffb347', [1, 12, 0]]],
      glow: [['armR', 1, 12, 0, 1.6, '#ffb347']]};
    // Odo Gearwright: stocky engineer in leather apron and goggles, a heavy repeating crossbow
    case 'odo': return {bulk: 1.2, legC: '#4a3a2a', armC: '#b5893a', skin: '#d9a77d', style: 'xbow', top: 21, hipY: 9.5,
      torso: [...torsoBase({body: '#6b5a44', skin: '#d9a77d', bulk: 1.2}), ['box', [1.2, 9, 7.6], '#8a6a45', [3.4, 5, 0]], ['box', [3, 1, 8], '#3d3d42', [0, 8.6, 0]],
        ['cyl', [3.8, 4, 2.4, 8], '#8a6a45', [0, 17.8, 0]], ['cyl', [1.3, 1.3, 1.4, 8], '#b5893a', [3.4, 15, -1.6], [0, 0, PI / 2]], ['cyl', [1.3, 1.3, 1.4, 8], '#b5893a', [3.4, 15, 1.6], [0, 0, PI / 2]],
        ['box', [2.4, 4, 6], '#c9c2b6', [2.6, 11.6, 0]], ['box', [3, 6, 6], '#5a4a36', [-4, 9, 0]], ['cyl', [0.5, 0.5, 6, 5], '#b5893a', [-4, 14, 2], [0.4, 0, 0]]],
      armR: [['box', [15, 2.4, 2.4], '#5a3d24', [6.5, -9.2, 0]], ['box', [5, 4, 5], '#3d3d42', [9, -7.4, 0]], ['tor', [6.5, 0.6, 4, 10, PI], '#6a6a72', [13, -9.2, 0], [PI / 2, 0, -PI / 2]],
        ['cyl', [1.6, 1.6, 2, 8], '#b5893a', [9, -4.8, 0], [PI / 2, 0, 0]]],
      glow: [['torso', 4.2, 15, -1.6, 0.6, '#ffe28a'], ['torso', 4.2, 15, 1.6, 0.6, '#ffe28a']]};
  }
}
const TEAMC = ['#e9c46a', '#c0394f'];
function heroRig(id, team) { const R = artBiped(id + team, heroSpec(id, TEAMC[team]).style) || biped('h' + id + team, heroSpec(id, TEAMC[team])); R.root.scale.setScalar(1.35 * VSCALE * (R.size || 1)); R.hero = 1; return R; }
// Brenna's summons and Odo's turret
const GUARDIAN = () => biped('guardian', {bulk: 1.5, legC: '#4a3a22', armC: '#5f7a3a', skin: '#7a5a34', style: 'slam', top: 30,
  torso: [['dod', [8.5], '#6b4a2b', [0, 7, 0]], ['dod', [4.2], '#7a5a34', [1, 16.5, 0]], ['ico', [6, 0], '#5f8a3f', [-2, 12, 0], 0, [1, 0.8, 1.3]],
    ['cone', [1.2, 7, 4], '#3a2a18', [0, 21, -2.5], [-0.4, 0, 0]], ['cone', [1.2, 7, 4], '#3a2a18', [0, 21, 2.5], [0.4, 0, 0]], ['cone', [1, 5, 4], '#9bd06a', [-3, 14, 4], [0.6, 0, 0]]],
  armBase: [['box', [4.5, 12, 4.5], '#6b4a2b', [0, -5, 0]], ['dod', [4.4], '#5f7a3a', [0, -12, 0]]],
  glow: [['torso', 4.6, 17, -1.2, 0.8, '#c8ff8a'], ['torso', 4.6, 17, 1.2, 0.8, '#c8ff8a']]});
const WISP = () => { const R = plantRig('wisp', {base: [['sph', [4.5, 10, 8], '#ff9a3a', [0, 4, 0]], ['sph', [2.6, 8, 6], '#fff1a0', [0, 4, 0]]],
  head: [['cone', [2.2, 6, 6], '#ffcf7a', [0, -6, 0], [PI, 0, 0]]], jaw: [['sph', [0.9], '#fff6c0', [0, 0, 0]]]}); return R; };
const TURRET = () => plantRig('turret', {
  base: [['cyl', [0.8, 0.8, 16, 5], '#5a3d24', [3, 6, 3], [0.35, 0, -0.35]], ['cyl', [0.8, 0.8, 16, 5], '#5a3d24', [-3, 6, 3], [0.35, 0, 0.35]], ['cyl', [0.8, 0.8, 16, 5], '#5a3d24', [0, 6, -4], [-0.45, 0, 0]],
    ['cyl', [3.2, 3.2, 3, 8], '#6a6a72', [0, 13.5, 0]]],
  head: [['box', [12, 3.2, 3.6], '#6b4a2b', [3, 2, 0]], ['tor', [6, 0.6, 4, 10, PI], '#4a4a50', [8, 2, 0], [PI / 2, 0, -PI / 2]], ['box', [4, 4, 4.4], '#b5893a', [-2, 2, 0]]],
  jaw: [['cyl', [0.4, 0.4, 9, 4], '#e1e5ea', [4, 4.6, 0], [0, 0, PI / 2]]]});
// the straw man of the tutorial: a sack of straw on a pole, with a painted target
function DUMMY() {
  const R = rig(), b = attach(R.inner, geo('dummy', () => P([
    ['cyl', [1.3, 1.6, 30, 6], '#6b4a2b', [0, 14, 0]], ['cyl', [1, 1, 30, 6], '#7a5632', [0, 25, 0], [PI / 2, 0, 0]], ['box', [13, 1.8, 3], '#5a3d24', [0, 1, 0]], ['box', [3, 1.8, 13], '#5a3d24', [0, 1.2, 0]],
    ['cyl', [5.4, 6.2, 15, 9], '#d9b45a', [0, 20, 0]], ['cyl', [6.6, 5.4, 3.4, 9], '#e6c46c', [0, 12.4, 0]], ['tor', [5.9, 0.7, 5, 12], '#7a5632', [0, 15.5, 0], [PI / 2, 0, 0]], ['tor', [5.6, 0.7, 5, 12], '#7a5632', [0, 25.5, 0], [PI / 2, 0, 0]],
    ['cyl', [2.4, 2.9, 11, 7], '#d9b45a', [0, 25, 10], [PI / 2, 0, 0]], ['cyl', [2.4, 2.9, 11, 7], '#d9b45a', [0, 25, -10], [-PI / 2, 0, 0]], ['cone', [3.4, 4.4, 7], '#e6c46c', [0, 25, 17], [-PI / 2, 0, 0]], ['cone', [3.4, 4.4, 7], '#e6c46c', [0, 25, -17], [PI / 2, 0, 0]],
    ['sph', [5.4, 10, 8], '#c9b48a', [0, 33.5, 0]], ['tor', [3.6, 0.8, 5, 12], '#7a5632', [0, 29, 0], [PI / 2, 0, 0]], ['cyl', [8, 8, 0.9, 12], '#a8843c', [0, 37, 0], [0, 0, 0.1]], ['cone', [5, 7, 10], '#b8924a', [-0.3, 40.5, 0], [0, 0, 0.1]],
    ['cyl', [4.2, 4.2, 0.6, 14], '#f0e6d0', [5.9, 20, 0], [0, 0, PI / 2]], ['cyl', [2.9, 2.9, 0.7, 14], '#b83a2a', [6.05, 20, 0], [0, 0, PI / 2]], ['cyl', [1.3, 1.3, 0.8, 12], '#f0e6d0', [6.2, 20, 0], [0, 0, PI / 2]],
    ['box', [0.6, 1.5, 0.6], '#3a2a1c', [5.1, 34.3, 1.9], [0.7, 0, 0]], ['box', [0.6, 1.5, 0.6], '#3a2a1c', [5.1, 34.3, 1.9], [-0.7, 0, 0]], ['box', [0.6, 1.5, 0.6], '#3a2a1c', [5.1, 34.3, -1.9], [0.7, 0, 0]], ['box', [0.6, 1.5, 0.6], '#3a2a1c', [5.1, 34.3, -1.9], [-0.7, 0, 0]]])));
  R.top = 44; R.key = 'dummy'; R.anim = (r, st) => { b.rotation.z = Math.sin(now * 1.3 + (st.seed || 0)) * 0.012; }; return R;
}
function unitRig(id, iconSize) {
  if (id === 'dummy') { const R = DUMMY(); if (!iconSize) R.root.scale.setScalar(1.15); return R; }
  if (id === 'warden') return artUnit(id) || WARDEN();
  if (id === 'guardian') { const R = artUnit(id) || GUARDIAN(); R.root.scale.setScalar(1.5); return R; }
  if (id === 'wisp') { const R = artUnit(id) || WISP(); R.key = id; return R; }
  if (id === 'turret') { const R = artUnit(id) || TURRET(); R.key = id; return R; }
  if (id === 'clay') { const R = artUnit(id) || unitRig('golem', iconSize); if (!iconSize) R.root.scale.setScalar(USCALE.golem * VSCALE * 0.72); return R; }
  if (id === 'gunner') return artUnit(id) || unitRig('sling', iconSize);   // stands behind the bombard
  const R = artUnit(id) || (LOOK[id] || MODELS[id] || MODELS.pike)();
  R.key = id;
  if (!iconSize) R.root.scale.multiplyScalar((USCALE[id] || 1) * VSCALE);
  return R;
}

/* ======================= buildings ======================= */
function flag(parent, x, y, z, c1, c2, len, yaw) {
  const pole = attach(parent, geo('pole' + len, () => P([['cyl', [0.8, 0.8, len, 5], '#4a3523', [0, len / 2, 0]], ['sph', [1.4], SUN.gold, [0, len + 1, 0]]])), x, y, z);
  const f = new T.Mesh(geo('flag' + c1 + c2, () => pennant(c1, c2)), flagMat || (flagMat = windMat({vertexColors: true}, 2.4, 0))); f.castShadow = true; f.position.set(0, len - 5.4, 0); f.scale.setScalar(len > 40 ? 1.6 : len > 20 ? 1.35 : 1.1); if (yaw) f.scale.x *= -1;   /* mirrored, not turned, so its lit side still faces the camera */ pole.add(f);
  f.userData.wave = Math.random() * 6; flags.push(f);
  return pole;
}
const flags = []; let flagMat = null;
// a long flag with a swallowtail, held along its left edge; edged in the second colour
function pennant(c1, c2) {
  const nu = 10, nv = 6, L = 19, H_ = 10, P_ = [], N = [], C_ = [], U = [], I = [], a = new T.Color(c1), b = new T.Color(c2);
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const u = j / nu, v = i / nv, k = Math.abs(v * 2 - 1), c = i === 0 || i === nv || j === nu ? b : a; P_.push(0.6 + u * L * (1 - 0.3 * (1 - k) * u), (v - 0.5) * H_ * (1 - 0.18 * u), 0); N.push(0, 0, 1); C_.push(c.r, c.g, c.b); U.push(v, 1 - u); if (i < nv && j < nu) { const q = i * (nu + 1) + j; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); } }
  const g = new T.BufferGeometry(); for (const [n, d, w] of [['position', P_, 3], ['normal', N, 3], ['color', C_, 3], ['loose', U, 2]]) g.setAttribute(n, new T.Float32BufferAttribute(d, w)); g.setIndex(I); return g;
}
function castleSun() {
  const g = new T.Group(), w = 150, hw = w / 2;
  const items = [['box', [176, 6, 176], SUN.stoneD, [0, 3, 0]]];
  for (const [x, z, sx, sz] of [[0, -hw, w, 10], [0, hw, w, 10], [-hw, 0, 10, w], [hw, 0, 10, w]]) {
    items.push(['box', [sx, 28, sz], SUN.stone, [x, 18, z]]);
    const n = 9;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; items.push(['box', [sx > sz ? 6 : 11, 5, sx > sz ? 11 : 6], SUN.stone, [x + (sx > sz ? t * sx : 0), 34, z + (sx > sz ? 0 : t * sz)]]); }
  }
  for (const [x, z] of [[-hw, -hw], [hw, -hw], [-hw, hw], [hw, hw]]) {
    items.push(['cyl', [16, 18, 48, 10], '#d2c7ae', [x, 24, z]], ['cyl', [19, 17, 4, 10], SUN.stoneD, [x, 49, z]], ['cone', [20, 26, 10], SUN.blue, [x, 64, z]], ['cone', [3, 6, 6], SUN.gold, [x, 79, z]]);
  }
  items.push(['box', [64, 54, 64], '#ddd3bb', [0, 33, 0]], ['box', [66, 4, 66], SUN.stoneD, [0, 60, 0]], ['cone', [50, 44, 4], SUN.blue, [0, 84, 0], [0, PI / 4, 0]], ['cone', [4, 8, 6], SUN.gold, [0, 108, 0]],
    ['box', [2, 22, 18], '#3a2a1c', [hw + 5, 17, 0]], ['box', [3, 4, 22], SUN.gold, [hw + 5, 30, 0]],
    ['box', [1, 10, 6], '#2b2a33', [32.5, 38, -14]], ['box', [1, 10, 6], '#2b2a33', [32.5, 38, 14]], ['box', [1, 14, 10], SUN.blue, [32.6, 46, 0]]);
  g.add(mesh(geo('castle0', () => P(items))));
  flag(g, 0, 104, 0, SUN.gold, SUN.blue, 30);
  for (const [x, z] of [[-hw, -hw], [hw, hw]]) flag(g, x, 80, z, SUN.blue, SUN.gold, 16);
  return g;
}
function castleThorn() {
  const g = new T.Group();
  const items = [['cyl', [92, 100, 8, 14], '#5a4636', [0, 4, 0]]];
  for (let i = 0; i < 44; i++) { const a = i / 44 * PI * 2, r = 80, hgt = 32 + (i % 3) * 4; items.push(['cyl', [3.6, 4.2, hgt, 6], i % 2 ? '#5a4030' : '#4a3426', [Math.cos(a) * r, 8 + hgt / 2, Math.sin(a) * r]], ['cone', [3.7, 6, 6], '#2e2219', [Math.cos(a) * r, 8 + hgt + 3, Math.sin(a) * r]]); }
  items.push(['cyl', [42, 48, 42, 8], THO.bark, [0, 29, 0]], ['cone', [62, 54, 8], THO.hide, [0, 77, 0]], ['cyl', [10, 10, 4, 8], THO.dark, [0, 104, 0]]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + 0.2; items.push(['cone', [2.4, 16, 5], THO.bone, [Math.cos(a) * 52, 58, Math.sin(a) * 52], [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1]]); }
  for (const z of [-30, 30]) items.push(['cyl', [3, 3, 50, 6], THO.barkD, [70, 25, z]], ['sph', [5], THO.bone, [70, 52, z]], ['box', [1.5, 3, 3], '#1a1410', [74, 52, z]]);
  items.push(['box', [10, 24, 26], '#2b1d14', [44, 18, 0]], ['box', [3, 3, 30], THO.red, [46, 31, 0]]);
  g.add(mesh(geo('castle1', () => P(items))));
  flag(g, 0, 104, 0, THO.red, THO.dark, 30);
  for (const z of [-30, 30]) flag(g, 70, 50, z, THO.red, THO.bone, 14);
  return g;
}
function towerSun() {
  const g = new T.Group();
  g.add(mesh(geo('tower0', () => P([['cyl', [21, 25, 8, 10], SUN.stoneD, [0, 4, 0]], ['cyl', [17, 21, 58, 10], '#d2c7ae', [0, 33, 0]], ['cyl', [22, 20, 6, 10], SUN.stoneD, [0, 63, 0]],
    ...Array.from({length: 8}, (_, i) => ['box', [6, 5, 6], SUN.stone, [Math.cos(i / 8 * PI * 2) * 19, 68, Math.sin(i / 8 * PI * 2) * 19]]),
    ['cone', [20, 30, 10], SUN.blue, [0, 84, 0]], ['box', [1, 9, 4], '#2b2a33', [20, 40, 0]], ['box', [1, 9, 4], '#2b2a33', [0, 40, 20], [0, PI / 2, 0]], ['tor', [21, 1.4, 4, 14], SUN.gold, [0, 60, 0], [PI / 2, 0, 0]]]))));
  flag(g, 0, 98, 0, SUN.gold, SUN.blue, 14);
  return g;
}
function towerThorn() {
  const g = new T.Group();
  const it = [];
  for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) it.push(['cyl', [2.2, 2.8, 52, 6], THO.bark, [x * 0.8, 26, z * 0.8], [z * 0.012, 0, -x * 0.012]]);
  it.push(['box', [36, 4, 36], THO.barkD, [0, 52, 0]], ['box', [36, 10, 2], THO.bark, [0, 58, 17]], ['box', [36, 10, 2], THO.bark, [0, 58, -17]], ['box', [2, 10, 36], THO.bark, [17, 58, 0]], ['box', [2, 10, 36], THO.bark, [-17, 58, 0]],
    ['cone', [26, 26, 6], THO.hide, [0, 76, 0]], ['cyl', [1, 1, 24, 4], THO.barkD, [0, 28, 0], [0.7, 0, 0.7]], ['cyl', [1, 1, 24, 4], THO.barkD, [0, 28, 0], [-0.7, 0, -0.7]]);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; it.push(['cone', [1.6, 10, 4], THO.bone, [Math.cos(a) * 22, 66, Math.sin(a) * 22], [Math.sin(a) * 1, 0, -Math.cos(a) * 1]]); }
  g.add(mesh(geo('tower1', () => P(it))));
  flag(g, 0, 88, 0, THO.red, THO.dark, 14);
  return g;
}
function barracksSun() {
  const g = new T.Group();
  g.add(mesh(geo('bk0', () => P([['box', [66, 4, 46], SUN.stoneD, [0, 2, 0]], ['box', [60, 26, 40], '#e2d6bb', [0, 17, 0]], ['box', [62, 3, 42], SUN.woodD, [0, 29, 0]], ['box', [3, 26, 42], SUN.woodD, [-28, 17, 0]], ['box', [3, 26, 42], SUN.woodD, [28, 17, 0]], ['box', [3, 26, 42], SUN.woodD, [0, 17, 0]],
    ['box', [66, 2.5, 27], SUN.blue, [0, 37, -11], [0.6, 0, 0]], ['box', [66, 2.5, 27], SUN.blue, [0, 37, 11], [-0.6, 0, 0]], ['box', [66, 2, 2], SUN.gold, [0, 45.5, 0]], ['box', [2, 16, 12], '#3a2a1c', [31, 12, 0]], ['box', [1, 6, 6], '#2b2a33', [31, 20, -13]], ['box', [1, 6, 6], '#2b2a33', [31, 20, 13]], ['cyl', [4, 4, 8, 6], SUN.wood, [26, 4, 26]], ['box', [6, 6, 6], SUN.wood, [-24, 3, 26]]]))));
  flag(g, -26, 30, -20, SUN.gold, SUN.blue, 22);
  return g;
}
function barracksThorn() {
  const g = new T.Group();
  g.add(mesh(geo('bk1', () => P([['cyl', [34, 38, 4, 10], '#5a4636', [0, 2, 0]], ['cone', [34, 44, 7], THO.hide, [0, 26, 0]], ['cone', [26, 30, 7], '#8f2a3e', [0, 40, 0]],
    ['cyl', [1.4, 1.4, 22, 4], THO.barkD, [0, 52, -3], [0.4, 0, 0]], ['cyl', [1.4, 1.4, 22, 4], THO.barkD, [0, 52, 3], [-0.4, 0, 0]], ['cyl', [1.4, 1.4, 22, 4], THO.barkD, [3, 52, 0], [0, 0, -0.4]],
    ['box', [3, 18, 14], '#2b1d14', [28, 9, 0], [0, 0, 0.6]], ['cone', [2, 14, 4], THO.bone, [30, 20, -10], [0, 0, -0.9]], ['cone', [2, 14, 4], THO.bone, [30, 20, 10], [0, 0, -0.9]], ['sph', [4], THO.bone, [-30, 6, 20]], ['box', [8, 8, 8], THO.bark, [-26, 4, -24]]]))));
  flag(g, -22, 20, -22, THO.red, THO.dark, 22);
  return g;
}

/* ----- the other kinds of barracks ----- */
function chapelSun() {
  const g = new T.Group();
  g.add(mesh(geo('bkchapel', () => P([['box', [60, 4, 46], SUN.stoneD, [0, 2, 0]], ['box', [42, 24, 32], SUN.stone, [-8, 16, 0]], ['box', [46, 2.5, 19], SUN.blue, [-8, 31, -8], [0.62, 0, 0]], ['box', [46, 2.5, 19], SUN.blue, [-8, 31, 8], [-0.62, 0, 0]], ['box', [47, 2, 2], SUN.gold, [-8, 37, 0]],
    ['box', [15, 48, 15], SUN.stone, [17, 28, 0]], ['box', [16, 3, 16], SUN.gold, [17, 50, 0]], ['cone', [11.5, 22, 4], SUN.blue, [17, 63, 0], [0, PI / 4, 0]], ['box', [1, 12, 8], '#3a2a1c', [24.8, 10, 0]], ['box', [1, 9, 5], '#2b2a33', [24.8, 38, 0]],
    ['box', [1, 6, 4], '#2b2a33', [-29.6, 18, -8]], ['box', [1, 6, 4], '#2b2a33', [-29.6, 18, 8]]]))));
  glowAt(g, 24.8, 38, 0, 2.4, '#ffe9a0'); flag(g, -28, 24, -18, SUN.gold, SUN.blue, 20);
  return g;
}
function forgeSun() {
  const g = new T.Group();
  g.add(mesh(geo('bkforge', () => P([['box', [66, 4, 48], SUN.stoneD, [0, 2, 0]], ['box', [56, 22, 38], '#b5674a', [0, 15, 0]], ['box', [60, 3, 42], SUN.woodD, [0, 27.5, 0]], ['box', [58, 2.5, 22], '#5a5a62', [0, 33, -10], [0.5, 0, 0]], ['box', [58, 2.5, 22], '#5a5a62', [0, 33, 10], [-0.5, 0, 0]],
    ['cyl', [5, 6, 32, 8], '#7a4a3a', [-18, 40, -10]], ['tor', [7, 1.6, 5, 12], SUN.gold, [28.6, 17, -9], [0, PI / 2, 0]], ['tor', [4.5, 1.2, 5, 10], SUN.steel, [28.6, 11, 8], [0, PI / 2, 0]], ['box', [2, 13, 11], '#3a2a1c', [28.5, 8, 8]],
    ['box', [8, 5, 5], '#3d3d42', [34, 6, -16]], ['box', [4, 6, 3], '#2b2b30', [34, 2, -16]], ['cyl', [4, 4, 7, 8], SUN.wood, [-30, 3.5, 22]]]))));
  const e = glowAt(g, -18, 58, -10, 3, '#5a5550'); shopGlows.push({m: e, smoke: 1, team: 0});
  return g;
}
function roostSun() {
  const g = new T.Group();
  const items = [['box', [50, 4, 50], SUN.stoneD, [0, 2, 0]], ['box', [46, 4, 46], SUN.woodD, [0, 42, 0]], ['cyl', [18, 22, 9, 10], '#b08a50', [0, 48.5, 0]], ['cyl', [15, 15, 2, 10], '#6a4a2a', [0, 53, 0]],
    ['cone', [27, 22, 8], SUN.blue, [0, 70, 0]], ['tor', [26, 1.2, 4, 16], SUN.gold, [0, 59.5, 0], [PI / 2, 0, 0]], ['box', [1.2, 40, 8], SUN.woodD, [25, 21, 0], [0, 0, 0.15]], ['box', [12, 1.4, 1.4], SUN.wood, [26, 46, -14]], ['box', [12, 1.4, 1.4], SUN.wood, [-26, 46, 14]]];
  for (const [x, z] of [[18, 18], [18, -18], [-18, 18], [-18, -18]]) items.push(['box', [4, 40, 4], SUN.wood, [x, 22, z]], ['box', [2, 30, 2], SUN.woodD, [x * 0.5, 22, z], [0, 0, x > 0 ? 0.5 : -0.5]]);
  for (const [x, z] of [[2, 5], [-4, -3], [4, -5]]) items.push(['sph', [3, 6, 5], '#f1e4c6', [x, 54.5, z], 0, [1, 1.3, 1]]);
  g.add(mesh(geo('bkroost', () => P(items))));
  return g;
}
function pensThorn() {
  const g = new T.Group();
  const items = [['cyl', [36, 38, 3, 12], '#5a4636', [0, 1.5, 0]], ['cone', [16, 28, 6], THO.hide, [-10, 15, -8]], ['cone', [13, 22, 6], '#8f2a3e', [12, 12, 12]], ['box', [16, 4, 6], THO.barkD, [12, 4, -18]], ['sph', [5], THO.bone, [22, 5, -2]],
    ['cone', [1.4, 9, 4], THO.bone, [25, 9, -6], [0, 0, -1]], ['cone', [1.4, 9, 4], THO.bone, [25, 9, 2], [0, 0, -1]]];
  for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; if (i === 0 || i === 13) continue; items.push(['cyl', [1.6, 2.2, 15, 5], THO.barkD, [Math.cos(a) * 33, 7.5, Math.sin(a) * 33]], ['cone', [1.6, 5, 4], THO.bone, [Math.cos(a) * 33, 17, Math.sin(a) * 33]]); }
  for (let i = 1; i < 13; i++) { const a = (i + 0.5) / 14 * PI * 2; items.push(['box', [2, 2, 15], THO.bark, [Math.cos(a) * 33, 10, Math.sin(a) * 33], [0, -a, 0]]); }
  g.add(mesh(geo('bkpens', () => P(items))));
  flag(g, -26, 18, 20, THO.red, THO.dark, 20);
  return g;
}
function hexLodge() {
  const g = new T.Group();
  const items = [['cyl', [30, 34, 3, 8], '#4a3426', [0, 1.5, 0]], ['cyl', [20, 24, 20, 7], THO.bark, [0, 24, 0]], ['cone', [28, 30, 7], THO.dark, [0, 49, 0], [0, 0, 0.12]], ['box', [1, 11, 8], '#2b1d14', [22.5, 22, 0]],
    ['cone', [1.4, 12, 4], THO.bone, [6, 66, -4], [-0.5, 0, 0.3]], ['cone', [1.4, 12, 4], THO.bone, [6, 66, 4], [0.5, 0, 0.3]], ['cyl', [0.9, 0.9, 26, 4], THO.barkD, [26, 13, 18]], ['sph', [3], THO.bone, [26, 27, 18]],
    ['ico', [4, 0], THO.mossL, [-18, 14, 14]], ['ico', [3, 0], THO.mossL, [-14, 34, -16]]];
  for (const [x, z] of [[14, 14], [14, -14], [-14, 14], [-14, -14]]) items.push(['cyl', [1.8, 2, 14, 5], THO.barkD, [x, 7, z]]);
  g.add(mesh(geo('bkhex', () => P(items))));
  glowAt(g, 26, 31, 18, 2, THO.hex); glowAt(g, 23, 30, -6, 1.4, THO.hex); glowAt(g, 23, 30, 6, 1.4, THO.hex);
  return g;
}
function totemThorn() {
  const g = new T.Group();
  g.add(mesh(geo('bktotem', () => P([['cyl', [32, 36, 3, 10], '#5a4636', [0, 1.5, 0]], ['cyl', [8, 10, 62, 8], THO.bark, [0, 33, 0]], ['box', [17, 9, 17], THO.red, [0, 22, 0]], ['box', [17, 9, 17], THO.hide, [0, 40, 0]], ['box', [34, 4, 7], THO.redD, [0, 55, 0]],
    ['cone', [10, 15, 8], THO.dark, [0, 72, 0]], ['cone', [1.6, 16, 4], THO.bone, [9, 59, -6], [0, 0, -1.2]], ['cone', [1.6, 16, 4], THO.bone, [9, 59, 6], [0, 0, -1.2]], ['box', [2, 3, 10], '#1a1410', [8.6, 24, 0]], ['box', [2, 3, 10], '#1a1410', [8.6, 42, 0]],
    ['cone', [14, 22, 6], THO.hide, [-18, 11, -16]], ['cone', [11, 18, 6], '#8f2a3e', [-16, 9, 18]], ['cyl', [6, 7, 3, 8], '#3a3028', [20, 1.5, 16]]]))));
  glowAt(g, 8.8, 27, -3, 1.2, THO.eye); glowAt(g, 8.8, 27, 3, 1.2, THO.eye); glowAt(g, 8.8, 45, -3, 1.2, THO.eye); glowAt(g, 8.8, 45, 3, 1.2, THO.eye);
  const f = glowAt(g, 20, 5, 16, 2.6, '#ff9a40'); shopGlows.push({m: f, smoke: 1, team: 1});
  return g;
}
const BKM = {yard: barracksSun, chapel: chapelSun, forge: forgeSun, roost: roostSun, warren: barracksThorn, pens: pensThorn, hexlodge: hexLodge, totem: totemThorn};
function rubble(scale) {
  const g = new T.Group();
  g.add(mesh(geo('rubble', () => P([['dod', [10], '#8a8274', [0, 4, 0]], ['dod', [8], '#6f6a62', [12, 3, 6]], ['dod', [7], '#9a9384', [-10, 3, -8]], ['dod', [6], '#6f6a62', [6, 2, -12]], ['dod', [6], '#8a8274', [-8, 2, 10]], ['box', [22, 2, 2], '#2b1d14', [2, 6, 2], [0.2, 0.6, 0.3]], ['box', [18, 2, 2], '#2b1d14', [-4, 5, -2], [0, -0.8, 0.2]]]))));
  g.scale.setScalar(scale);
  return g;
}
function buildingRig(e) {
  const R = rig(); R.top = e.kind === 'castle' ? 120 : e.kind === 'tower' ? 92 : 50; R.bld = 1;
  const key = e.kind === 'barracks' ? e.bk : e.kind + e.team, art = artBld(key, e.team);
  if (art) R.top = ART[key].userData.top || 100;
  const m = art || (e.kind === 'castle' ? (e.team ? castleThorn() : castleSun()) : e.kind === 'tower' ? (e.team ? towerThorn() : towerSun()) : (BKM[e.bk] || (e.team ? barracksThorn : barracksSun))());
  if (e.team === 1 && (art || e.kind !== 'castle')) m.rotation.y = PI;
  R.whole = m; R.inner.add(m);
  R.rubble = rubble(e.kind === 'castle' ? 4 : e.kind === 'tower' ? 1.8 : 2); R.rubble.visible = false; R.inner.add(R.rubble);
  return R;
}
// the moving water of a fountain: a curtain over the rim of the bowl and eight jets from the top into the basin
// aFall: around, time in the air (0 to 1), 1 for the jets
function fallGeo() {
  const pos = [], fa = [], idx = [], S = 48, N = 8;
  for (let i = 0; i <= N; i++) for (let k = 0; k <= S; k++) { const s = i / N, a = k / S * PI * 2, r = 20.5 + 9.5 * s; pos.push(Math.cos(a) * r, 32.5 - 23 * s * s, Math.sin(a) * r); fa.push(k / S, s, 0); if (i && k) { const d = i * (S + 1) + k, c = d - 1, b = d - S - 1; idx.push(b - 1, b, c, b, d, c); } }
  for (let j = 0; j < 8; j++) { const a = (j + 0.5) / 8 * PI * 2, base = pos.length / 3, M = 14, Q = 6;
    for (let i = 0; i <= M; i++) for (let k = 0; k <= Q; k++) { const s = i / M, b = k / Q * PI * 2, w = 0.9 + 1.5 * s, r = 4 + 39 * s + Math.cos(b) * w * 0.6, t = Math.sin(b) * w, y = 45 + 34 * s - 69.5 * s * s + Math.cos(b) * w; pos.push(Math.cos(a) * r - Math.sin(a) * t, y, Math.sin(a) * r + Math.cos(a) * t); fa.push(j * 0.37 + k / Q * 0.12, s, 1);
      if (i && k) { const d = base + i * (Q + 1) + k, c = d - 1, e = d - Q - 1; idx.push(e - 1, e, c, e, d, c); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aFall', new T.Float32BufferAttribute(fa, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); return g;
}
let fallMat = null;
function fallMaterial() {
  if (fallMat) return fallMat; waterMaterial();
  const mat = fallMat = fogPatch(new T.MeshLambertMaterial({color: 0xffffff, transparent: true, depthWrite: false, side: T.DoubleSide})), fogCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    fogCompile(sh); Object.assign(sh.uniforms, waterU);
    sh.vertexShader = 'attribute vec3 aFall;\nvarying vec3 vFall;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFall = aFall;');
    sh.fragmentShader = 'uniform sampler2D tWater; uniform float waterT; varying vec3 vFall;\n' + sh.fragmentShader.replace(/gl_FrontFacing/g, 'true').replace('#include <map_fragment>', `
  float s = vFall.y, go = waterT * 1.5;
  float st = texture2D(tWater, vec2(vFall.x * 3.0, (s - go) * 0.22)).r * 0.6 + texture2D(tWater, vec2(vFall.x * 7.0 + 0.3, (s - go * 1.15) * 0.4)).r * 0.4;
  float drops = smoothstep(0.36, 0.60, st + 0.10 - 0.16 * s), light = smoothstep(0.42, 0.68, st), end = smoothstep(0.80, 1.0, s);
  vec3 fc = mix(vec3(0.34, 0.60, 0.70), vec3(0.93, 0.98, 1.0), max(light, end * 0.8));
  diffuseColor = vec4(fc, mix(mix(0.30, 0.85, drops) * (1.0 - 0.35 * s), mix(0.45, 0.95, drops), vFall.z));`);
  };
  mat.customProgramCacheKey = () => 'fall'; return mat;
}
function fountain(team) {
  const g = new T.Group(), c = TEAMC[team], art = artBld('fount' + team, team);
  g.add(art || mesh(geo('fount', () => P([['cyl', [66, 72, 8, 18], '#b5ad9e', [0, 4, 0]], ['tor', [63, 5, 6, 24], '#d2c7ae', [0, 9, 0], [PI / 2, 0, 0]], ['cyl', [8, 11, 26, 8], '#d2c7ae', [0, 13, 0]], ['cyl', [19, 11, 6, 12], '#d2c7ae', [0, 28, 0]], ['tor', [18, 2, 5, 16], '#b5ad9e', [0, 31, 0], [PI / 2, 0, 0]]]))));
  // basin and bowl: deep in the middle, foam along the rim and where the water falls back in
  const o = {pos: [], dat: [], idx: []};
  waterDisc(0, 0, 60, 9, 24, 32, (x, z, q) => Math.min((60 - q) * 0.4 + 1.2, (q - 14) * 0.45 + 1, Math.abs(q - 30) * 0.5 + 0.7, Math.abs(q - 43) * 0.6 + 1.1), o); waterDisc(0, 0, 17.5, 32, 5, 20, (x, z, q) => (17.5 - q) * 0.4 + 1.4, o);
  g.add(new T.Mesh(waterGeo(o.pos, o.dat, o.idx), waterMaterial()));
  const fall = new T.Mesh(geo('fountfall', fallGeo), fallMaterial()); fall.renderOrder = 2; g.add(fall);
  for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + PI / 4; glowAt(g, Math.cos(a) * 63, 15, Math.sin(a) * 63, 3, c); }
  fountainGlow.push({x: C.FOUNT[team].x, y: C.FOUNT[team].y, col: c});
  return g;
}
function merchant() {
  const R = rig(); R.top = 40;
  const cart = artBld('cart', 0), man = cart && artUnit('trader'), donkey = man && artUnit('donkey');
  if (donkey) { R.top = 52; R.donkey = donkey; R.man = man; donkey.root.position.set(44, 0, 0); man.root.position.set(6, 0, 24); man.root.rotation.y = -PI / 2; R.inner.add(cart, donkey.root, man.root); return R; }
  const items = [['box', [40, 10, 22], SUN.wood, [0, 12, 0]], ['box', [42, 2, 24], SUN.woodD, [0, 17, 0]], ['box', [14, 2, 3], SUN.woodD, [26, 9, 0]], ['box', [8, 8, 8], '#a07a4a', [-12, 22, 4]], ['box', [6, 6, 6], '#8a6a3a', [-4, 21, -5]], ['cyl', [3.4, 3.4, 8, 8], '#6b4a2b', [8, 22, 4]]];
  for (let i = 0; i < 6; i++) items.push(['box', [7, 1.2, 28], i % 2 ? '#f1e4c6' : '#e4572e', [-17.5 + i * 7, 38 - Math.abs(i - 2.5) * 1.6, 0]]);
  for (const [x, z] of [[-19, -11], [19, -11], [-19, 11], [19, 11]]) items.push(['cyl', [0.8, 0.8, 22, 4], SUN.woodD, [x, 27, z]]);
  R.inner.add(mesh(geo('cart', () => P(items))));
  for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) { const w = mesh(geo('mwheel', () => P([['cyl', [6, 6, 2, 10], SUN.woodD, [0, 0, 0], [PI / 2, 0, 0]], ['box', [11, 1, 1], '#4a3523'], ['box', [1, 11, 1], '#4a3523']]))); w.position.set(x, 6, z); R.inner.add(w); }
  R.donkey = mount('donkey', {h: 8, len: 14, legC: '#6f6a62', saddle: 4, body: [['box', [14, 7, 7], '#8a847a'], ['box', [4, 8, 4], '#8a847a', [8, 4, 0], [0, 0, -0.5]], ['box', [7, 3.5, 3.6], '#7a746a', [11.5, 7.5, 0], [0, 0, -0.3]], ['cone', [0.9, 5, 4], '#6f6a62', [10, 12, -1.2]], ['cone', [0.9, 5, 4], '#6f6a62', [10, 12, 1.2]]]});
  R.donkey.root.position.set(42, 0, 0); R.inner.add(R.donkey.root);
  R.man = biped('trader', {robe: 1, armC: '#8a6bb8', skin: '#e3b48a', style: 'staff', torso: [['cyl', [3.6, 6.4, 13, 8], '#8a6bb8', [0, -4.5, 0]], ['box', [6, 10, 8], '#8a6bb8', [0, 5.5, 0]], ['box', [7, 2, 9], '#f2c14e', [0, 2, 0]], ['sph', [3.2], '#e3b48a', [0.4, 13.6, 0]], ['cyl', [4.6, 4.6, 1, 10], '#4a3766', [0, 16.4, 0]], ['cyl', [2.8, 3, 4, 10], '#4a3766', [0, 18.6, 0]]]});
  R.man.root.position.set(6, 0, 20); R.man.root.rotation.y = -PI / 2; R.inner.add(R.man.root);
  return R;
}

/* ======================= shop buildings ======================= */
const SHOP_PAL = [
  {wall: '#e2d6bb', stone: SUN.stone, stoneD: SUN.stoneD, roof: SUN.blue, roofD: SUN.blueD, trim: SUN.gold, wood: SUN.wood, woodD: SUN.woodD, cloth: SUN.cloth, glow: '#ffe9a0', orb: '#bfe6ff'},
  {wall: '#6b4a33', stone: '#5a4636', stoneD: '#4a3426', roof: THO.hide, roofD: THO.redD, trim: THO.bone, wood: THO.bark, woodD: THO.barkD, cloth: '#a8324a', glow: '#ff9a6a', orb: THO.hex},
];
function shopModel(kind, team) {
  const c = SHOP_PAL[team || 0], g = new T.Group(), key = team === undefined ? 'neut' + kind : 'shop' + kind + team, art = artBld(key, team || 0);
  if (art) return art;
  let items;
  if (kind === 'camp') {
    items = [['cyl', [52, 56, 4, 12], c.stoneD, [0, 2, 0]],
      ['cyl', [16, 16, 14, 8], c.cloth, [-14, 11, -12]], ['cone', [19, 20, 8], c.roof, [-14, 28, -12]],
      ['cyl', [13, 13, 11, 8], c.cloth, [18, 9.5, 10]], ['cone', [16, 16, 8], c.roof, [18, 23, 10]],
      ['box', [3, 16, 3], c.woodD, [16, 10, -24]], ['box', [3, 16, 3], c.woodD, [-2, 10, -30]], ['box', [22, 2.5, 3], c.woodD, [7, 15, -27], [0, -0.3, 0]],
      ['cyl', [0.6, 0.6, 26, 4], c.wood, [4, 14, -26], [0, 0, 0.25]], ['cone', [1.3, 4, 4], '#d8dde3', [7.5, 27, -26], [0, 0, 0.25]],
      ['cyl', [0.6, 0.6, 26, 4], c.wood, [10, 14, -28], [0, 0, 0.2]], ['box', [5, 6, 0.8], '#d8dde3', [12.5, 26, -28], [0, 0, 0.2]],
      ['box', [8, 8, 8], c.wood, [-30, 4, 18]], ['cyl', [4, 4, 9, 8], c.wood, [-22, 4.5, 28]]];
  } else if (kind === 'armory') {
    items = [['box', [62, 4, 48], c.stoneD, [0, 2, 0]], ['box', [44, 26, 34], c.wall, [-6, 17, 0]],
      ['box', [48, 2.5, 21], c.roof, [-6, 35, -9], [0.55, 0, 0]], ['box', [48, 2.5, 21], c.roof, [-6, 35, 9], [-0.55, 0, 0]],
      ['box', [10, 40, 10], c.stone, [12, 24, -10]], ['box', [12, 3, 12], c.stoneD, [12, 45, -10]],
      ['box', [3, 16, 14], c.woodD, [16.5, 12, 6]],
      ['box', [10, 5, 5], '#3d3d42', [26, 9, 12]], ['box', [5, 6, 4], '#2b2b30', [26, 4, 12]], ['box', [14, 2.5, 6], '#4a4a52', [26, 12.5, 12]],
      ['cyl', [5, 5, 6, 10], c.woodD, [26, 3, -16]], ['box', [1, 8, 10], c.trim, [16.8, 26, 6]]];
  } else if (kind === 'lodge') {
    items = [['box', [56, 4, 44], c.stoneD, [0, 2, 0]], ['box', [40, 20, 30], c.wood, [0, 14, 0]], ['box', [40.5, 3, 30.5], c.woodD, [0, 5, 0]],
      ['box', [46, 2.5, 19], c.roof, [0, 29, -8], [0.62, 0, 0]], ['box', [46, 2.5, 19], c.roof, [0, 29, 8], [-0.62, 0, 0]], ['box', [47, 2, 2.5], c.trim, [0, 35.5, 0]],
      ['box', [7, 16, 7], c.stone, [-14, 36, -6]], ['box', [1, 12, 8], c.woodD, [20.5, 10, 0]], ['box', [1, 5, 5], '#2b2a33', [20.4, 17, -10]], ['box', [1, 5, 5], '#2b2a33', [20.4, 17, 10]],
      ['box', [1.6, 18, 1.6], c.woodD, [26, 9, -16]], ['box', [8, 1.4, 1.4], c.woodD, [26, 17.5, -12.5]], ['box', [1, 6, 9], c.cloth, [26.2, 12, -12]],
      ['cone', [1, 8, 4], c.trim, [26, 20, -14], [0.5, 0, 0]], ['cone', [1, 8, 4], c.trim, [26, 20, -18], [-0.5, 0, 0]],
      ['cyl', [5, 5, 7, 10], c.woodD, [-26, 3.5, 14]], ['box', [7, 6, 7], c.wood, [-25, 3, -16]]];
  } else {
    items = [['cyl', [30, 34, 5, 12], c.stoneD, [0, 2.5, 0]], ['cyl', [15, 19, 44, 10], c.wall, [0, 27, 0]], ['tor', [17, 1.6, 5, 14], c.trim, [0, 40, 0], [PI / 2, 0, 0]],
      ['cone', [21, 30, 10], c.roof, [0, 64, 0]], ['box', [1, 10, 6], '#2b2a33', [17.5, 18, 0]], ['box', [1, 7, 4], '#2b2a33', [0, 34, 15.5], [0, PI / 2, 0]],
      ['box', [10, 4, 8], c.wood, [24, 2, 14]], ['sph', [2.4], '#d0283c', [22, 5.5, 14]], ['sph', [2.4], '#2a5ad0', [26, 5.5, 14]]];
  }
  g.add(mesh(geo(key, () => P(items))));
  if (kind === 'camp') flag(g, -36, 4, -14, c.roof, c.trim, 26);
  if (kind === 'armory') { const e = glowAt(g, 12, 47, -10, 3.5, c.glow); shopGlows.push({m: e, smoke: 1, team}); }
  if (kind === 'curio') { const o = glowAt(g, 0, 88, 0, 5, c.orb); shopGlows.push({m: o, orb: 1, team}); }
  if (kind === 'lodge') { glowAt(g, 21.5, 16, -15, 1.6, c.glow); glowAt(g, 21.5, 16, 15, 1.6, c.glow); const e = glowAt(g, -14, 45, -6, 2.5, '#5a5550'); shopGlows.push({m: e, smoke: 1, team}); }
  return g;
}
const shopGlows = [], shopPosT = [{}, {}]; let myTeam = 0;
let aim = null, aimM = null, pickLay = null, guideMark = null, guideAt = null, ringSel, ringPick, towerRings = [], recallRings = [], auraDiscs = [], auraTex = null;
// aura colours: Rally Horn (damage), Bark Skin (armour), Hymn (healing), Strider war drums (soldiers' damage)
const AURA_COL = {glow: 0xffc85a, clear: 0x6ab8ff, bulw: 0xc8d8e8, march: 0x6fe0a8, titan: 0xff8a3a, fury: 0xff4a2a, ward: 0xffc04a, veil: 0x9a8ad8, horn: 0xff7a3a, bark: 0x7fd65a, hymn: 0xffe07a, drums: 0xff9a4a, wind: 0x8fe0ff};
function makeAuraTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), m = 128;
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(m, m, 118, 0, 7); g.stroke();
  g.lineWidth = 2.5; g.beginPath(); g.arc(m, m, 100, 0, 7); g.stroke();
  // little rune marks between the two circles
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.save(); g.translate(m + Math.cos(a) * 109, m + Math.sin(a) * 109); g.rotate(a + Math.PI / 2); g.lineWidth = 2.5; g.beginPath();
    const k = i % 3; if (k === 0) { g.moveTo(-5, -5); g.lineTo(0, 5); g.lineTo(5, -5); } else if (k === 1) { g.moveTo(0, -6); g.lineTo(0, 6); g.moveTo(-5, 0); g.lineTo(5, 0); } else { g.arc(0, 0, 4, 0, 7); } g.stroke(); g.restore(); }
  const gr = g.createRadialGradient(m, m, 20, m, m, 118); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(255,255,255,.25)'); g.fillStyle = gr; g.beginPath(); g.arc(m, m, 118, 0, 7); g.fill();
  const t = new T.CanvasTexture(c); return t;
}
// ----- aiming a skill: its reach around the hero, its shape on the ground and rings under whoever it would hit -----
// Every piece is a small grid laid over the hills, so it follows the ground.
function aimTex(sides) {   // u runs from the hero (or the middle) outwards, v along the edge
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    let e = 127 - x; if (sides) e = Math.min(e, y * 1.2, (127 - y) * 1.2);
    const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = e < 5 ? 235 : 40 + 75 * Math.exp(-(e - 5) / 16);
  }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
function aimGrid(nu, nv, tex, op) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = [], idx = [], g = new T.BufferGeometry();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { uv.push(i / nu, j / nv); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({map: tex || null, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide, fog: false}));
  m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
  m.lay = f => { let k = 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); pos[k++] = p[0]; pos[k++] = H(p[0], p[1]) + 3; pos[k++] = p[1]; } g.attributes.position.needsUpdate = true; m.visible = true; };
  return m;
}
function drawAim(now) {
  if (!aimM) { const t = aimTex(0), s = aimTex(1); aimM = {disc: aimGrid(10, 72, t, 0.8), wedge: aimGrid(14, 20, s, 0.8), reach: aimGrid(1, 128, null, 0.7), see: aimGrid(1, 96, null, 0.35), hits: []}; }
  for (const k of ['disc', 'wedge', 'reach', 'see']) aimM[k].visible = false;
  for (const r of aimM.hits) r.visible = false;
  if (!aim) return;
  const a = aim, col = a.far ? 0xffb84a : 0x7fe6a0, ring = (m, x, y, r, w) => m.lay((u, v) => [x + Math.cos(v * PI * 2) * (r - w + w * u), y + Math.sin(v * PI * 2) * (r - w + w * u)]);
  if (a.rng) { ring(aimM.reach, a.hx, a.hy, a.rng, 6); aimM.reach.material.color.set(col); }
  if (a.at) {
    if (a.k === 'spot') {
      aimM.disc.lay((u, v) => [a.x + Math.cos(v * PI * 2) * a.r * u, a.y + Math.sin(v * PI * 2) * a.r * u]); aimM.disc.material.color.set(col);
      if (a.see) { ring(aimM.see, a.x, a.y, a.see, 4); aimM.see.material.color.set(col); }
    } else if (a.k === 'cone') { aimM.wedge.lay((u, v) => { const g = a.ang + (v * 2 - 1) * a.a; return [a.hx + Math.cos(g) * a.len * u, a.hy + Math.sin(g) * a.len * u]; }); aimM.wedge.material.color.set(col); }
    else if (a.k === 'line') { const c = Math.cos(a.ang), s = Math.sin(a.ang); aimM.wedge.lay((u, v) => { const l = a.len * u, w = (v * 2 - 1) * a.w; return [a.hx + c * l - s * w, a.hy + s * l + c * w]; }); aimM.wedge.material.color.set(col); }
  }
  a.hits.slice(0, 40).forEach((e, i) => {
    const r = aimM.hits[i] || (aimM.hits[i] = ringMesh(0xff5a3c, 0.84, 1, 0.95)); r.visible = true; r.position.set(e.x, H(e.x, e.y) + 3.4, e.y); r.scale.setScalar((e.r + 9) * (1 + 0.05 * Math.sin(now * 9)));
    r.material.color.set(a.far ? 0xffb84a : 0xff5a3c);
  });
}
function buildShops() {
  ringSel = ringMesh(0x9fe07a, 50, 55, 0.85); ringSel.visible = false;
  ringPick = ringMesh(0x52e052, 27, 30.5, 0.95); ringPick.visible = false;
  auraTex = makeAuraTex();
  for (let i = 0; i < 24; i++) { const m = new T.Mesh(new T.PlaneGeometry(1, 1, 14, 14), new T.MeshBasicMaterial({map: auraTex, transparent: true, depthWrite: false, color: 0xffffff})); m.rotation.x = -PI / 2; m.renderOrder = 4; m.visible = false; scene.add(m); auraDiscs.push(drape(m)); }
  for (let i = 0; i < 10; i++) { const a = ringMesh(0x9fd8ff, 0.8, 1, 0.8), b = ringMesh(0xe8f6ff, 0.93, 1, 0.9); a.visible = b.visible = false; recallRings.push([a, b]); }
  { // the golden arrow of the first steps
    guideMark = new T.Group(); const mat = new T.MeshBasicMaterial({color: 0xffc83a, depthTest: false, transparent: true, fog: false}), dark = new T.MeshBasicMaterial({color: 0x3a2408, depthTest: false, transparent: true, fog: false});
    for (const [m, k, o] of [[dark, 1.22, 40], [mat, 1, 41]]) { const c = new T.Mesh(new T.ConeGeometry(15 * k, 26 * k, 4), m), b = new T.Mesh(new T.BoxGeometry(11 * k, 24 * k, 11 * k), m); c.rotation.x = Math.PI; b.position.y = 24; c.renderOrder = b.renderOrder = o; guideMark.add(c, b); }
    guideMark.visible = false; scene.add(guideMark);
  }
  for (let i = 0; i < 4; i++) { const r = ringMesh(0xff4a3a, 0.985, 1, 0.55); r.geometry.dispose(); r.geometry = new T.RingGeometry(0.985, 1, 128); r.material.depthTest = false; r.visible = false; towerRings.push(r); }
  ringHovShop = ringMesh(0xffffff, 50, 53, 0.5); ringHovShop.visible = false;
}

/* ======================= terrain ======================= */
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const sstep = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let PONDS = [], RUINS = [];
const pondD = (x, y) => { let m = 9; for (const p of PONDS) m = Math.min(m, Math.hypot(x - p.x, y - p.y) / p.r); return m; };
const eastK = (x, y) => sstep(-160, 160, x - C.riverX(y));
const baseDist = (x, y) => Math.min(Math.hypot(x - C.BASEC[0].x, y - C.BASEC[0].y), Math.hypot(x - C.BASEC[1].x, y - C.BASEC[1].y));
// the height field is worked out once on a grid (the ground mesh uses the same points) and read from there
const HS = 20;
function heightGrid(f) {
  const w = Math.ceil((C.MW + PAD * 2) / HS) + 2, h = Math.ceil((C.MH + PAD * 2) / HS) + 2, a = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = f(i * HS - PAD, j * HS - PAD);
  return (x, y) => {
    const u = cl((x + PAD) / HS, 0, w - 1.001), v = cl((y + PAD) / HS, 0, h - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * w + i;
    return (a[k] * (1 - fu) + a[k + 1] * fu) * (1 - fv) + (a[k + w] * (1 - fu) + a[k + w + 1] * fu) * fv;
  };
}
const strokePath = (g, L) => { g.beginPath(); L.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
// where the painted ground textures go: red = dirt (lanes, paths), green = the ground of the bases (paving, trodden earth on the Thornmarch side), blue = rock (slopes); the rest is grass
function buildSplat() {
  const W = C.MW + PAD * 2, Hh = C.MH + PAD * 2, k = 0.25;
  const c = document.createElement('canvas'); c.width = W * k; c.height = Hh * k;
  const g = c.getContext('2d'); g.scale(k, k); g.translate(PAD, PAD);
  g.fillStyle = '#000'; g.fillRect(-PAD, -PAD, W, Hh);
  g.globalCompositeOperation = 'lighter';
  for (let y = -PAD; y < C.MH + PAD; y += 10) for (let x = -PAD; x < C.MW + PAD; x += 10) {
    const sl = (Math.abs(H(x + 5, y) - H(x - 5, y)) + Math.abs(H(x, y + 5) - H(x, y - 5))) / 10;
    if (sl > 0.5) { g.fillStyle = `rgba(0,0,255,${Math.min(1, (sl - 0.5) * 1.4).toFixed(2)})`; g.fillRect(x - 6, y - 6, 12, 12); }
  }
  // dirt and paving are drawn as slopes, strong in the middle and fading outwards: the ground shader decides with the grain of
  // the grass and the dirt where exactly one gives way to the other, so no edge is a drawn line
  g.globalCompositeOperation = 'lighten'; g.lineJoin = 'round'; g.lineCap = 'round';
  for (let i = 0; i <= 12; i++) { const q = i / 12, v = Math.round(q * 255);
    for (const t of [0, 1]) { g.fillStyle = `rgb(0,${v},0)`; g.beginPath(); g.ellipse(C.BASEC[t].x, C.BASEC[t].y, C.BASER * (0.96 - 0.3 * q), C.BASER * (1.02 - 0.3 * q), 0, 0, 7); g.fill(); }
    g.strokeStyle = `rgb(${v},0,0)`; g.lineWidth = 208 - 150 * q; for (const L of C.LANES) strokePath(g, L);
    g.strokeStyle = `rgb(${Math.round(v * 0.8)},0,0)`; g.lineWidth = 96 - 80 * q; for (const L of C.TRAILS) strokePath(g, L);
  }
  // the road swells and narrows: worn patches beside it, and grass that has grown in
  const R = mulberry(23);
  for (const L of C.LANES) for (let s = 0; s < L.length - 1; s++) { const [ax, ay] = L[s], [bx, by] = L[s + 1], n = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / n, uy = (by - ay) / n;
    for (let d = 0; d < n; d += 38) for (const sd of [-1, 1]) { const o = sd * (62 + R() * 34), wear = R() < 0.5, x = ax + ux * d - uy * o, y = ay + uy * d + ux * o, r = 18 + R() * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); g.globalCompositeOperation = wear ? 'lighten' : 'darken';
      if (wear) { gr.addColorStop(0, 'rgb(170,0,0)'); gr.addColorStop(1, 'rgb(0,0,0)'); } else { if (C.laneDist(x, y) < 50) continue; gr.addColorStop(0, 'rgba(40,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'multiply'; }
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  g.globalCompositeOperation = 'source-over';
  // soften every edge once at the end
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
  const og = o.getContext('2d'); og.filter = 'blur(5px)'; og.drawImage(c, 0, 0);
  return o;
}
let groundMat = null, splatTex = null;
const groundU = {tGrass: {value: null}, tDirt: {value: null}, tCobble: {value: null}, tMud: {value: null}, tRock: {value: null}, splat: {value: null},
  mGrass: {value: new T.Vector3(1, 1, 1)}, mDirt: {value: new T.Vector3(1, 1, 1)}, mCobble: {value: new T.Vector3(1, 1, 1)}, mMud: {value: new T.Vector3(1, 1, 1)}, mRock: {value: new T.Vector3(1, 1, 1)}, detailOn: {value: 0}, worldK: {value: new T.Vector2(1, 1)}};
function applyGroundDetail() {
  if (!groundMat || !GTEX.grass || !GTEX.dirt || !GTEX.cobble || !GTEX.mud || !GTEX.rock) return;
  for (const [k, u] of [['grass', 'Grass'], ['dirt', 'Dirt'], ['cobble', 'Cobble'], ['mud', 'Mud'], ['rock', 'Rock']]) { groundU['t' + u].value = GTEX[k]; groundU['m' + u].value = GTEX[k].mean; }
  groundU.detailOn.value = 1;
  if (GTEX.water) waterU.tWater.value = GTEX.water;
}
function groundMaterial(tex) {
  const mat = fogPatch(new T.MeshLambertMaterial({map: tex}));
  const fogCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    fogCompile(sh);
    Object.assign(sh.uniforms, groundU);
    sh.fragmentShader = `uniform sampler2D tGrass, tDirt, tCobble, tMud, tRock, splat; uniform vec3 mGrass, mDirt, mCobble, mMud, mRock; uniform float detailOn; uniform vec2 worldK;
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  if (detailOn > 0.5) {
    vec2 wuv = vFogUv * worldK / 150.0;
    vec4 sp = texture2D(splat, vUv);
    // the grain: fine from the grass blades, broad from the same textures seen much larger
    float fine = dot(texture2D(tGrass, wuv).rgb / mGrass, vec3(0.333)) - 1.0, broad = dot(texture2D(tGrass, wuv * 0.19).rgb / mGrass, vec3(0.333)) - 1.0, mott = dot(texture2D(tDirt, wuv.yx * 0.27).rgb / mDirt, vec3(0.333)) - 1.0;
    float grain = broad * 0.55 - fine * 0.4;
    float wr = sp.b, wd = smoothstep(0.34, 0.60, sp.r + grain) * (1.0 - wr), wc = 0.0, wg = 0.0;
    float east = smoothstep(0.47, 0.53, vFogUv.x);
    // paving ends stone by stone: grass and earth come in through the joints first
    float joint = (dot(texture2D(tCobble, wuv * 1.6).rgb / mCobble, vec3(0.333)) - 1.0) * (1.0 - east) * smoothstep(0.05, 0.25, sp.g);
    wd = mix(wd, smoothstep(0.34, 0.60, sp.r + broad * 0.4 - joint * 0.7) * (1.0 - wr), smoothstep(0.05, 0.25, sp.g) * (1.0 - east));
    wc = smoothstep(0.30, 0.56, sp.g + mix(broad * 0.55 + joint * 0.5, grain, east)) * (1.0 - wr) * (1.0 - wd); wg = max(0.0, 1.0 - wr - wd - wc);
    // the earth of the eastern base: broad damp and dry patches, read from the blurred texture so that no print or twig is enlarged
    float patchy = (dot(texture2D(tMud, wuv * 0.23, 4.0).rgb / mMud, vec3(0.333)) - 1.0) * 1.1 + (dot(texture2D(tMud, wuv.yx * 0.09, 4.0).rgb / mMud, vec3(0.333)) - 1.0) * 0.9;
    vec3 dirtC = mix(vec3(0.47, 0.37, 0.23), mix(vec3(0.70, 0.57, 0.37), vec3(0.64, 0.49, 0.33), east), smoothstep(0.40, 0.95, sp.r + mott * 0.7));
    vec3 paveC = mix(vec3(0.60, 0.55, 0.45), vec3(0.44, 0.335, 0.235) * (1.0 + patchy), east) * (1.0 + mott * 0.3 * (1.0 - east));
    // the shares add up to one, so no grass shines through where a road crosses the paving
    diffuseColor.rgb = diffuseColor.rgb * (1.0 - 0.22 * smoothstep(0.12, 0.42, sp.r + grain)) * (1.0 - wd - wc) + dirtC * wd + paveC * wc;
    vec3 det = texture2D(tGrass, wuv).rgb / mGrass * wg + texture2D(tDirt, wuv * 1.2).rgb / mDirt * wd + mix(texture2D(tCobble, wuv * 1.6).rgb / mCobble, texture2D(tMud, wuv * 0.85).rgb / mMud, east) * wc + texture2D(tRock, wuv * 0.9).rgb / mRock * wr;
    diffuseColor.rgb *= mix(vec3(1.0), det, 0.8);
  }`);
  };
  mat.customProgramCacheKey = () => 'ground';
  return mat;
}
// the painted ground; roads and paving are left to the ground shader, only the small map needs them drawn
function buildTerrainCanvas(TS, map) {
  const W = C.MW + PAD * 2, Hh = C.MH + PAD * 2;
  const c = document.createElement('canvas'); c.width = W * TS; c.height = Hh * TS;
  const g = c.getContext('2d'); g.scale(TS, TS); g.translate(PAD, PAD);
  const R = mulberry(11);
  g.fillStyle = '#4d7a2c'; g.fillRect(-PAD, -PAD, W, Hh);
  for (let i = 0; i < 1400 * AF; i++) { const x = R() * W - PAD, y = R() * Hh - PAD; g.fillStyle = ['rgba(110,150,52,.35)', 'rgba(52,92,30,.3)', 'rgba(130,150,60,.22)', 'rgba(90,120,40,.3)'][i % 4]; g.beginPath(); g.ellipse(x, y, 30 + R() * 110, 16 + R() * 50, R() * 3, 0, 7); g.fill(); }
  // the Thornmarch side is autumn-dry and withered
  for (let y = -PAD; y < C.MH + PAD; y += 40) { const rx = C.riverX(y); const gr = g.createLinearGradient(rx - 150, 0, rx + 450, 0); gr.addColorStop(0, 'rgba(130,95,40,0)'); gr.addColorStop(1, 'rgba(130,95,40,.42)'); g.fillStyle = gr; g.fillRect(rx - 150, y, C.MW + PAD - rx + 150, 40); }
  for (let i = 0; i < 700 * AF; i++) { const x = R() * (C.MW + PAD * 2) - PAD, y = R() * (C.MH + PAD * 2) - PAD, e = x > C.riverX(y);
    g.fillStyle = e ? ['rgba(150,70,40,.22)', 'rgba(110,60,70,.2)', 'rgba(170,130,50,.22)'][i % 3] : ['rgba(70,140,50,.25)', 'rgba(150,170,70,.18)', 'rgba(40,100,40,.22)'][i % 3];
    g.beginPath(); g.ellipse(x, y, 20 + R() * 70, 12 + R() * 34, R() * 3, 0, 7); g.fill(); }
  // the camps: bare trodden earth, thinning out towards the trees
  for (const c of C.CAMPS || []) for (let i = 0; i < 90; i++) { const a = R() * 6.28, d = 135 * Math.sqrt(R()), s = (1 - d / 175) * 46; g.fillStyle = c.k === 2 ? 'rgba(112,106,92,.2)' : 'rgba(118,90,56,.2)'; g.beginPath(); g.ellipse(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, s, s * 0.7, R() * 3, 0, 7); g.fill(); }
  // cliff faces and plateau rims, read from the height field
  for (let y = -PAD; y < C.MH + PAD; y += 10) for (let x = -PAD; x < C.MW + PAD; x += 10) {
    const sl = (Math.abs(H(x + 5, y) - H(x - 5, y)) + Math.abs(H(x, y + 5) - H(x, y - 5))) / 10;
    if (sl > 0.55) { g.fillStyle = `rgba(${x > C.riverX(y) ? '112,92,78' : '118,112,98'},${Math.min(0.95, (sl - 0.55) * 1.6).toFixed(2)})`; g.fillRect(x - 6, y - 6, 12, 12); }
    if (sl > 1.4 && R() < 0.25) { g.fillStyle = 'rgba(60,52,44,.5)'; g.fillRect(x - 3 + R() * 6, y - 1, 7, 2); }
  }
  for (const pd of PONDS) { g.fillStyle = 'rgba(90,80,50,.65)'; g.beginPath(); g.arc(pd.x, pd.y, pd.r * 1.22, 0, 7); g.fill(); g.fillStyle = 'rgba(60,75,45,.8)'; g.beginPath(); g.arc(pd.x, pd.y, pd.r * 1.05, 0, 7); g.fill(); }
  for (let i = 0; i < 260 * AF; i++) { const x = R() * C.MW, y = R() * C.MH; if (C.laneDist(x, y) < 100) continue; g.fillStyle = 'rgba(120,96,58,.28)'; g.beginPath(); g.ellipse(x, y, 20 + R() * 50, 10 + R() * 26, R() * 3, 0, 7); g.fill(); }
  // river bed + banks
  for (const [w, col] of [[300, '#a3915e'], [250, '#7d7652'], [200, '#5a6a4a']]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (let y = -PAD; y <= C.MH + PAD; y += 20) { const x = C.riverX(y); y === -PAD ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
  // bases
  if (map) for (const t of [0, 1]) {
    const {x: cx, y: cy} = C.BASEC[t], br = C.BASER;
    g.fillStyle = t ? '#66503c' : '#8d8067'; g.beginPath(); g.ellipse(cx, cy, br * 0.85, br * 0.91, 0, 0, 7); g.fill();
    g.fillStyle = t ? '#745b45' : '#a0937a'; g.beginPath(); g.ellipse(cx, cy, br * 0.8, br * 0.86, 0, 0, 7); g.fill();
    g.strokeStyle = t ? 'rgba(50,30,20,.25)' : 'rgba(90,75,55,.28)'; g.lineWidth = 2;
    if (t) for (let i = 0; i < 260; i++) { const a = R() * 7, r = Math.sqrt(R()) * br * 0.72; g.fillStyle = i % 2 ? 'rgba(60,40,26,.16)' : 'rgba(150,116,78,.16)'; g.beginPath(); g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.05, 20 + R() * 50, 12 + R() * 26, R() * 3, 0, 7); g.fill(); }
    else for (let i = 0; i < 520; i++) { const a = R() * 7, r = Math.sqrt(R()) * br * 0.76; g.strokeRect(cx + Math.cos(a) * r - 16, cy + Math.sin(a) * r * 1.1 - 11, 32, 22); }
  }
  // footpaths, then lanes
  if (map) for (const [w, col] of [[74, '#7d6a42'], [56, '#a58a5a'], [30, '#b89a68']]) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; for (const L of C.TRAILS) strokePath(g, L); }
  if (map) for (const [w, col] of [[160, '#8a6f45'], [138, '#b8955e'], [96, '#c9a66b'], [40, '#d4b47a']]) {
    g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round';
    for (const L of C.LANES) strokePath(g, L);
  }
  g.fillStyle = 'rgba(90,70,45,.35)';
  for (let i = 0; i < 1800 * AF; i++) { const x = R() * C.MW, y = R() * C.MH; if (C.laneDist(x, y) > 70) continue; g.beginPath(); g.arc(x, y, 1.5 + R() * 3, 0, 7); g.fill(); }
  // soft shade under every tree (also marks forests on the minimap)
  for (const t of C.TREES) { g.fillStyle = t.e ? 'rgba(50,40,20,.32)' : 'rgba(20,45,15,.34)'; g.beginPath(); g.arc(t.x + 6, t.y + 4, 22 * t.s, 0, 7); g.fill(); }
  // flowers (Sunward side), fallen leaves (Thornmarch side)
  for (let i = 0; i < 1400 * AF; i++) { const x = R() * C.MW, y = R() * C.MH; if (C.laneDist(x, y) < 95 || Math.abs(x - C.riverX(y)) < 150 || pondD(x, y) < 1.3 || baseDist(x, y) < C.BASER) continue; const e = x > C.riverX(y); g.fillStyle = e ? ['#c0602a', '#d9a03a', '#8a3a2a', '#b07a3a'][i % 4] : ['#f2e27a', '#ffffff', '#d98ad6', '#e86a5a'][i % 4]; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
  return c;
}
// trees, rocks and ruins: simple shapes until the pre-built models have loaded, then the real ones
const NATURE = {old: [], live: [], at: ''}, natFr = new T.Frustum(), natM = new T.Matrix4(), natS = new T.Sphere();
// keep only the trees and rocks near the view in the draw lists; redone when the camera has moved a little
function cullNature() {
  if (!NATURE.live.length) return;
  const c = camera.position, at = [c.x, c.y, c.z].map(v => Math.round(v / 24)).join() + camera.aspect; if (at === NATURE.at) return; NATURE.at = at;
  camera.updateMatrixWorld(); natFr.setFromProjectionMatrix(natM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const seen = new Map();
  for (const {m, list, mats, cols} of NATURE.live) {
    if (!seen.has(list)) seen.set(list, list.flatMap((t, i) => { natS.center.set(t.x, H(t.x, t.y) + 30, t.y); natS.radius = 60 + 70 * t.s; return natFr.intersectsSphere(natS) ? [i] : []; }));
    const ids = seen.get(list), A = m.instanceMatrix.array, B = m.instanceColor.array;
    ids.forEach((id, k) => { for (let j = 0; j < 16; j++) A[k * 16 + j] = mats[id * 16 + j]; for (let j = 0; j < 3; j++) B[k * 3 + j] = cols[id * 3 + j]; });
    m.count = ids.length; m.visible = !!ids.length; m.instanceMatrix.updateRange.count = ids.length * 16; m.instanceColor.updateRange.count = ids.length * 3; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
}
function dressNature() {
  if (!ART.oak) return;
  for (const m of NATURE.old) scene.remove(m); NATURE.old.length = 0; NATURE.live.length = 0; NATURE.at = '';
  const col = new T.Color(), N = NATURE;
  // one instanced mesh per material of the model; tint(material, tree) colours the pale materials
  const plant = (key, list, tint, fn) => { if (!list.length) return;
    for (const src of ART[key].children) {
      const m = new T.InstancedMesh(src.geometry, src.material, list.length);
      list.forEach((t, i) => { if (fn) fn(t); else _m.compose(_p.set(t.x, H(t.x, t.y), t.y), _q.setFromEuler(_e.set(0, t.r, 0)), _s.set(t.s, t.s, t.s)); m.setMatrixAt(i, _m); m.setColorAt(i, col.set(tint(src.name.replace(/_\d+$/, ''), t))); });
      if (src.userData.shade) m.customDepthMaterial = src.userData.shade;
      m.castShadow = true; m.frustumCulled = false; scene.add(m); N.old.push(m);
      N.live.push({m, list, mats: m.instanceMatrix.array.slice(), cols: m.instanceColor.array.slice()});
    } };
  const green = ['#6f9a45', '#7fae4c', '#8aa844', '#64924a', '#9ab24a'], autumn = ['#d0702f', '#e0a43a', '#b34a2c', '#c4983a', '#a8743a'], fir = ['#4f8a55', '#5a9a5c', '#478050'], firE = ['#5c7a4c', '#6b7f48', '#4f6f4a'];
  const wood = t => t.e ? '#a08a7c' : '#ffffff', pick = (a, t) => a[Math.floor((t.c ?? 0.5) * 997) % a.length];
  const half = k => N.leafy.filter((t, i) => i % 2 === k);
  for (const k of [0, 1]) plant(k ? 'elm' : 'oak', half(k), (m, t) => m === 'green' ? pick(t.e ? autumn : green, t) : wood(t));
  plant('fir', N.pines, (m, t) => m === 'green' ? pick(t.e ? firE : fir, t) : wood(t));
  plant('bare', N.dead, () => '#d8cec2');
  for (const k of [0, 1]) plant('rock' + k, N.rocks.filter((t, i) => (i % 3 === 0) === !!k), (m, t) => t.s > 1.2 ? '#c2beb6' : '#cfcac0', t => _m.compose(_p.set(t.x, H(t.x, t.y), t.y), _q.setFromEuler(_e.set(0, t.r * 2, 0)), _s.set(t.s * 1.1, t.s, t.s)));
  plant('toadstool', N.shrooms, () => '#ffffff');
  buildCamps();
  for (const r of RUINS) { const m = ART.ruin.clone(true); m.position.set(r.x, H(r.x, r.y), r.y); m.rotation.y = r.r; scene.add(m); }
}
// the campsites in the woods: a worn hollow ringed with what its dwellers dragged home
let campMesh = null;
function buildCamps() {
  if (campMesh) scene.remove(campMesh); campMesh = new T.Group(); scene.add(campMesh);
  const rock = ['ico', [8, 0], '#8f8878', [0, 5, 0], [0.4, 0.3, 0], [1.2, 0.9, 1]], G = {
    log: P([['cyl', [6, 7, 46, 8], '#6b4a33', [0, 6, 0], [0, 0, PI / 2]], ['cyl', [5, 5, 0.8, 8], '#c9a06a', [23.2, 6, 0], [0, 0, PI / 2]], ['cyl', [5.6, 5.6, 0.8, 8], '#c9a06a', [-23.2, 6, 0], [0, 0, PI / 2]], ['cyl', [2, 2.6, 12, 6], '#5a3d29', [6, 13, 3], [0.4, 0, 0.3]], ['ico', [6, 0], '#5a7a38', [-8, 12, 0], 0, [1.6, 0.4, 1]]]),
    stone: P([rock, ['ico', [5, 0], '#a49c8a', [10, 3, 5]], ['ico', [4, 0], '#7d766a', [-9, 3, 4]], ['ico', [5, 0], '#5a7a38', [-1, 11, 0], 0, [1.2, 0.35, 1]]]),
    bones: P([['cyl', [1, 1, 16, 5], '#e8dcc0', [0, 1.4, 0], [0, 0.4, PI / 2]], ['cyl', [1, 1, 13, 5], '#ddd0b2', [2, 1.6, 5], [0, -0.7, PI / 2]], ['sph', [3.6, 7, 5], '#e8dcc0', [9, 3, -4], 0, [1.3, 0.9, 1]], ...[0, 1, 2].map(i => ['tor', [5, 0.7, 4, 8, PI], '#ddd0b2', [-8 - i * 3.4, 0.5, 3], [0, PI / 2, 0]])]),
    menhir: P([['box', [11, 44, 8], '#8f8878', [0, 20, 0], [0.06, 0, 0.08]], ['box', [9, 5, 6.6], '#a49c8a', [2, 43, 0], [0.06, 0, 0.3]], ['ico', [6, 0], '#5a7a38', [0, 2, 3], 0, [1.6, 0.6, 1]], ['tor', [3, 0.7, 4, 9], '#6fe8d8', [0.6, 30, 4.6], [0.06, 0, 0]]]),
  };
  const L = {log: [], stone: [], bones: [], menhir: []}, R = mulberry(57);
  for (const c of C.CAMPS || []) { const n = 9, a0 = R() * 6;
    for (let i = 0; i < n; i++) { if (i % 3 === 2 && c.k < 2) continue; const a = a0 + i / n * PI * 2 + R() * 0.25, d = 118 + R() * 22, x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      L[c.k === 2 ? (i % 2 ? 'stone' : 'menhir') : c.k === 1 ? (i % 3 ? 'stone' : 'log') : (i % 3 ? 'log' : 'stone')].push({x, y, r: -a + PI / 2 + (R() - 0.5) * 0.5, s: 0.8 + R() * 0.35}); }
    for (let i = 0; i < 1 + c.k; i++) { const a = R() * 6.28, d = 62 + R() * 30; L.bones.push({x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, r: R() * 6, s: 0.8 + R() * 0.4}); } }
  for (const k in L) { if (!L[k].length) continue; const art = ART[{log: 'log', stone: 'stones', menhir: 'menhir'}[k]], src = art && art.children[0], m = new T.InstancedMesh(src ? src.geometry : G[k], src ? src.material : V, L[k].length); L[k].forEach((t, i) => m.setMatrixAt(i, _m.compose(_p.set(t.x, H(t.x, t.y) - 0.5, t.y), _q.setFromEuler(_e.set(0, t.r, 0)), _s.set(t.s, t.s, t.s)))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; campMesh.add(m); }
}
// fountains, shops and the merchant; built again once the models are there
let statics = [];
function placeStatics() {
  for (const m of statics) scene.remove(m); statics = []; shopGlows.length = 0; fountainGlow.length = 0; figs.clear();
  const put = m => { scene.add(m); statics.push(m); };
  for (const t of [0, 1]) {
    const f = fountain(t), {x, y} = C.FOUNT[t]; let top = H(x, y);
    if (ART['fount' + t]) for (let a = 0; a < 12; a++) top = Math.max(top, H(x + Math.cos(a / 6 * PI) * 66, y + Math.sin(a / 6 * PI) * 66) - 3);   // level, clear of the slope
    f.position.set(x, top, y); put(f); fountainGlow[fountainGlow.length - 1].h = top; shopPosT[0]['fount' + t] = shopPosT[1]['fount' + t] = C.FOUNT[t];
    for (const k in C.SHOPS[t]) { const p = C.SHOPS[t][k], m = shopModel(k, t); m.position.set(p.x, H(p.x, p.y), p.y); m.rotation.y = -PI / 2; put(m); shopPosT[t][k] = p; }
  }
  // neutral shops belong to nobody, so both sides can pick them
  C.NEUT.forEach((p, i) => { const m = shopModel(p.k); m.position.set(p.x, H(p.x, p.y), p.y); m.rotation.y = -PI / 2; put(m); shopPosT[0]['n' + i] = shopPosT[1]['n' + i] = p; });
  merchRig = merchant(); put(merchRig.root);
}
/* torches along the lanes and fire bowls at the gates, bridges and shops: only for the eye, nothing bumps into them */
const TORCH = {list: [], glow: null, lights: []};
function torchSpots() {
  const out = [], near = (x, y, r) => out.some(t => Math.hypot(t.x - x, t.y - y) < r), solid = (x, y, r) => (C.BLDS || []).some(b => Math.hypot(b.x - x, b.y - y) < r);
  const ok = (x, y) => x > 60 && y > 60 && x < C.MW - 60 && y < C.MH - 60 && C.laneDist(x, y) > 84 && Math.abs(x - C.riverX(y)) > 135 && pondD(x, y) > 1.25 && !solid(x, y, 85) && !C.TREES.some(t => Math.hypot(t.x - x, t.y - y) < 26) && !near(x, y, 190);
  // bowls first: beside the towers on the side of the road, by the neutral shops, and where each lane leaves its base
  for (const p of C.NEUT) for (const s of [-1, 1]) out.push({x: p.x + s * 62, y: p.y + 58, bowl: 1});
  for (const L of C.LANES) for (let s = 0; s < L.length - 1; s++) { const [ax, ay] = L[s], [bx, by] = L[s + 1], n = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / n, uy = (by - ay) / n;
    for (let d = 60; d < n - 40; d += 20) for (const sd of [-1, 1]) { const x = ax + ux * d - uy * sd * 100, y = ay + uy * d + ux * sd * 100, b = baseDist(x, y);
      if (b > C.BASER * 0.92 && b < C.BASER * 1.06 && ok(x, y)) out.push({x, y, bowl: 1}); } }
  let side = 1;
  for (const L of C.LANES) { let run = 0;
    for (let s = 0; s < L.length - 1; s++) { const [ax, ay] = L[s], [bx, by] = L[s + 1], n = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / n, uy = (by - ay) / n;
      for (let d = 0; d < n; d += 20) { run += 20; if (run < 250) continue;
        for (const sd of [side, -side]) { const x = ax + ux * d - uy * sd * 96, y = ay + uy * d + ux * sd * 96; if (baseDist(x, y) > C.BASER * 0.7 && ok(x, y)) { out.push({x, y}); side = -sd; run = 0; break; } } } } }
  return out;
}
function buildTorches() {
  const R = mulberry(41), L = TORCH.list = torchSpots(); if (!L.length) return;
  const torchG = P([['cyl', [4.2, 5.4, 4, 7], '#7d766a', [0, 1.5, 0]], ['cyl', [1.5, 2.1, 40, 6], '#5b3d24', [0, 21, 0]], ['cyl', [2.5, 2.5, 2.4, 6], '#3a3a40', [0, 12, 0]], ['cyl', [2.4, 2.4, 2.2, 6], '#3a3a40', [0, 33, 0]],
    ['cyl', [5.4, 2.4, 7, 7], '#34343a', [0, 42, 0]], ['cyl', [5.9, 5.9, 1.5, 7], '#6d6250', [0, 45.6, 0]], ['cyl', [4.4, 4.4, 1.2, 7], '#ff8a2a', [0, 46.2, 0]], ...[0, 1, 2, 3].map(k => ['box', [1.1, 6, 1.1], '#2c2c32', [Math.cos(k * PI / 2) * 5.4, 48, Math.sin(k * PI / 2) * 5.4]])]);
  const bowlG = P([['cyl', [11, 13, 5, 8], '#8f8878', [0, 2.5, 0]], ['cyl', [6, 8.5, 15, 8], '#a49c8a', [0, 12, 0]], ['cyl', [8.6, 6.4, 3, 8], '#8f8878', [0, 21, 0]], ['cyl', [14, 6.5, 9, 10], '#7a5426', [0, 27, 0]], ['cyl', [15, 15, 2, 10], '#c0903e', [0, 32, 0]], ['cyl', [12.4, 12.4, 1.4, 10], '#ff8a2a', [0, 33, 0]],
    ...[0, 1, 2, 3].map(k => ['box', [2.6, 5, 2.6], '#c0903e', [Math.cos(k * PI / 2) * 13.4, 27, Math.sin(k * PI / 2) * 13.4]])]);
  for (const bowl of [0, 1]) { const S = L.filter(t => !!t.bowl === !!bowl); if (!S.length) continue;
    const m = new T.InstancedMesh(bowl ? bowlG : torchG, V, S.length);
    S.forEach((t, i) => { t.z = H(t.x, t.y); t.top = t.z + (bowl ? 35 : 47); t.ph = R() * 9; _m.compose(_p.set(t.x, t.z - 1, t.y), _q.setFromEuler(_e.set(bowl ? 0 : (R() - 0.5) * 0.09, R() * 6, bowl ? 0 : (R() - 0.5) * 0.09)), _s.set(1, 1, 1)); m.setMatrixAt(i, _m); });
    m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [k, v] of [[0, 1], [0.2, 0.72], [0.45, 0.32], [0.7, 0.1], [1, 0]]) gr.addColorStop(k, `rgb(${Math.round(255 * v)},${Math.round(150 * v)},${Math.round(62 * v)})`); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const pg = new T.PlaneGeometry(1, 1); pg.rotateX(-PI / 2);
  const gm = TORCH.glow = new T.InstancedMesh(pg, new T.MeshBasicMaterial({map: new T.CanvasTexture(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}), 128);
  gm.setColorAt(0, new T.Color(1, 1, 1)); gm.frustumCulled = false; gm.renderOrder = 3; scene.add(gm);
  // four real lights move to the fires nearest the middle of the view and light the soldiers passing by
  for (let i = 0; i < 4; i++) { const l = new T.PointLight(0xff9a48, 0, 300, 1.6); scene.add(l); TORCH.lights.push({l, t: null, k: 0}); }
}
function stepTorches(dt) {
  const gm = TORCH.glow; if (!gm) return;
  const night = 1 - dayF, reach = 760 * Math.max(1, zoom), inView = []; let n = 0;
  for (const t of TORCH.list) {
    const d = Math.hypot(t.x - target.x, t.y - target.z); if (d > reach) continue;
    if (!visAt(t.x, t.y)) continue;   // in the fog of war the fire is not seen
    t.d = d; inView.push(t);
    const fl = 0.86 + 0.09 * Math.sin(now * 9 + t.ph) + 0.07 * Math.sin(now * 14.3 + t.ph * 3), big = t.bowl ? 1.35 : 1;
    if (Math.random() < dt * (t.bowl ? 26 : 17)) emit(t.x, t.top, t.y, 1, {add: 1, col: ['#ff7a1e', '#ffa83a', '#ff5a14'][Math.floor(Math.random() * 3)], up: t.bowl ? 30 : 26, spread: t.bowl ? 7 : 3, jit: t.bowl ? 15 : 5, life: 0.6, size: t.bowl ? 19 : 14, grow: -0.6});
    if (Math.random() < dt * 7) emit(t.x, t.top - 1, t.y, 1, {add: 1, col: '#ffe08a', up: 14, spread: 2, jit: t.bowl ? 9 : 3, life: 0.35, size: t.bowl ? 15 : 10, grow: -0.4});
    if (Math.random() < dt * 1.1) emit(t.x, t.top + 6, t.y, 1, {add: 1, col: '#ffc060', up: 46, spread: 12, jit: 6, life: 1.4, size: 3});
    if (n < 64) { const s = (250 + 90 * night) * big * (0.96 + 0.05 * fl); _m.makeScale(s, 1, s); _m.setPosition(t.x, t.z + 2.5, t.y); gm.setMatrixAt(n, _m); gm.setColorAt(n, _c.setScalar((0.08 + 0.46 * night) * fl)); n++; }
  }
  // light from the windows and lanterns of the buildings, on the ground around them
  if (night > 0.02 && lastG) {
    const pool = (x, y, r) => { if (n >= 128 || Math.hypot(x - target.x, y - target.z) > reach || !visAt(x, y)) return; const s = r * 5.2; _m.makeScale(s, 1, s); _m.setPosition(x, H(x, y) + 2.7, y); gm.setMatrixAt(n, _m); gm.setColorAt(n, _c.setScalar(0.6 * night)); n++; };
    for (const e of lastG.ents) if (!e.dead && (e.kind === 'castle' || e.kind === 'barracks' || e.kind === 'tower')) pool(e.x, e.y, e.r * (e.kind === 'castle' ? 1.7 : 1.5));
    for (const t of C.SHOPS) for (const k in t) pool(t[k].x, t[k].y, 52);
    for (const p of C.NEUT) pool(p.x, p.y, 48);
  }
  gm.count = n; gm.instanceMatrix.needsUpdate = gm.instanceColor.needsUpdate = true;
  inView.sort((a, b) => a.d - b.d); const want = inView.slice(0, 4), have = TORCH.lights.map(o => o.t);
  for (const o of TORCH.lights) {
    if (o.t && !want.includes(o.t)) { o.k = Math.max(0, o.k - dt * 3); if (!o.k) o.t = null; }
    else if (o.t) o.k = Math.min(1, o.k + dt * 3);
    if (!o.t) { const t = want.find(w => !have.includes(w)); if (t) { o.t = t; have.push(t); o.l.position.set(t.x, t.top + 12, t.y); } }
    o.l.intensity = o.t ? o.k * (0.25 + 1.5 * night) * (0.9 + 0.1 * Math.sin(now * 11 + o.t.ph)) : 0;
  }
}
/* water: a painted ripple texture (red: brush strokes, green: a web of light) drifts in two layers over a colour that
   follows the real depth; where the water meets land there is foam that breathes in and out */
const waterU = {tWater: {value: null}, waterT: {value: 0}, worldK: groundU.worldK};
let waterMat = null;
function waterMaterial() {
  if (waterMat) return waterMat;
  if (!waterU.tWater.value) { waterU.tWater.value = new T.DataTexture(new Uint8Array([128, 40, 128, 255]), 1, 1, T.RGBAFormat); waterU.tWater.value.needsUpdate = true; }
  const mat = waterMat = fogPatch(new T.MeshLambertMaterial({color: 0xffffff, transparent: true})), fogCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    fogCompile(sh); Object.assign(sh.uniforms, waterU);
    sh.vertexShader = 'attribute vec2 aWater;\nvarying vec2 vWater;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWater = aWater;');
    sh.fragmentShader = 'uniform sampler2D tWater; uniform float waterT; uniform vec2 worldK; varying vec2 vWater;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
  vec2 wp = vFogUv * worldK, uw = wp / 210.0; float dp = vWater.x;
  vec2 fl = vec2(0.0, waterT * 0.07 * vWater.y), wob = vec2(sin(wp.y * 0.021 + waterT * 0.8), cos(wp.x * 0.024 + waterT * 0.65)) * 0.014;
  vec3 wa = texture2D(tWater, uw - fl + wob).rgb, wb = texture2D(tWater, vec2(uw.y, -uw.x) * 1.37 + vec2(fl.y * 1.2, 0.0) - wob + waterT * 0.006).rgb;
  float brush = wa.r * 0.6 + wb.r * 0.4, web = wa.g * wb.g;
  float deep = smoothstep(0.5, 11.0, dp + (brush - 0.5) * 3.0);
  vec3 wc = mix(vec3(0.40, 0.50, 0.36), mix(vec3(0.17, 0.38, 0.40), vec3(0.085, 0.22, 0.31), smoothstep(0.45, 1.0, deep)), smoothstep(0.0, 0.5, deep));
  wc *= 0.40 + 1.20 * brush;
  wc += vec3(0.20, 0.27, 0.24) * smoothstep(0.08, 0.55, web) * smoothstep(0.38, 0.66, brush) * (1.0 - 0.45 * deep);
  wc += vec3(0.26, 0.30, 0.27) * smoothstep(0.62, 0.80, brush);
  float lap = dp + (wa.r - 0.5) * 3.4 + 0.6 * sin(waterT * 1.1 + wp.x * 0.03 + wp.y * 0.02);
  float foam = smoothstep(2.4, 0.6, lap) * (0.35 + 0.9 * smoothstep(0.35, 0.65, wb.r)) + 0.35 * smoothstep(0.7, 0.0, abs(lap - 4.4)) * smoothstep(0.45, 0.6, wb.r);
  wc = mix(wc, vec3(0.86, 0.87, 0.77), clamp(foam, 0.0, 1.0) * 0.62);
  diffuseColor = vec4(wc, mix(0.62, 0.95, smoothstep(0.0, 8.0, dp)) * smoothstep(-0.5, 0.5, dp));`);
  };
  mat.customProgramCacheKey = () => 'water';
  return mat;
}
// aWater: how deep the water is here, and how strongly it flows
function waterGeo(pos, dat, idx) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aWater', new T.Float32BufferAttribute(dat, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); return g; }
function waterDisc(cx, cz, r, y, rings, segs, depth, out) {
  const base = out.pos.length / 3;
  for (let i = 0; i <= rings; i++) for (let k = 0; k <= segs; k++) { const a = k / segs * PI * 2, q = r * i / rings, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; out.pos.push(x, y, z); out.dat.push(depth(x, z, q), 0); }
  for (let i = 0; i < rings; i++) for (let k = 0; k < segs; k++) { const a = base + i * (segs + 1) + k, b = a + segs + 1; out.idx.push(a, a + 1, b, b, a + 1, b + 1); }
}
function buildWater() {
  const o = {pos: [], dat: [], idx: []}, N = 16, W = 128; let row = 0;
  for (let y = -PAD; y <= C.MH + PAD; y += 16, row++) for (let i = 0; i <= N; i++) {
    const x = C.riverX(y) + (i / N * 2 - 1) * W; o.pos.push(x, -6, y); o.dat.push(-6 - H(x, y), 1);
    if (row && i) { const d = row * (N + 1) + i, c = d - 1, b = d - N - 1, a = b - 1; o.idx.push(a, c, b, b, c, d); }
  }
  for (const pd of PONDS) waterDisc(pd.x, pd.y, pd.r * 1.12, -7, 10, 36, (x, z) => -7 - H(x, z), o);
  const m = new T.Mesh(waterGeo(o.pos, o.dat, o.idx), waterMaterial()); m.receiveShadow = true; return m;
}
async function buildTerrain(step) {
  terrainCanvas = buildTerrainCanvas(0.125, true);
  await step(0.2);
  const tex = new T.CanvasTexture(buildTerrainCanvas(LITE ? 0.35 : TS)); tex.anisotropy = 8;
  const W = C.MW + PAD * 2, Hh = C.MH + PAD * 2;
  await step(0.4);
  splatTex = new T.CanvasTexture(buildSplat()); groundU.splat.value = splatTex; groundU.worldK.value.set(C.MW, C.MH);
  groundMat = groundMaterial(tex); applyGroundDetail();
  await step(0.55);
  // the ground is laid in tiles, so that only those in view are drawn
  const TN = 40;
  for (let tj = 0; tj * TN * HS < Hh; tj++) for (let ti = 0; ti * TN * HS < W; ti++) {
    const x0 = ti * TN * HS - PAD, y0 = tj * TN * HS - PAD, nx = Math.min(TN, Math.round((W - ti * TN * HS) / HS)), ny = Math.min(TN, Math.round((Hh - tj * TN * HS) / HS));
    const pos = [], nor = [], uv = [], ix = [];
    for (let b = 0; b <= ny; b++) for (let a = 0; a <= nx; a++) {
      const x = x0 + a * HS, y = y0 + b * HS, dx = H(x - HS, y) - H(x + HS, y), dy = H(x, y - HS) - H(x, y + HS), l = Math.hypot(dx, 2 * HS, dy);
      pos.push(x, H(x, y), y); nor.push(dx / l, 2 * HS / l, dy / l); uv.push((x + PAD) / W, 1 - (y + PAD) / Hh);
      if (a && b) { const d = b * (nx + 1) + a, c = d - 1, e = d - nx - 1, f = e - 1; ix.push(f, c, e, e, c, d); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new T.Mesh(g, groundMat); m.receiveShadow = true; scene.add(m);
  }
  // water
  water = buildWater();
  scene.add(water);
  // trees, rocks, tufts
  const R = mulberry(7), leafy = [], pines = [], rocks = [], tufts = [], dead = [], shrooms = [];
  for (const t of C.TREES) (t.k === 'dead' ? dead : t.k === 'pine' ? pines : leafy).push(t);
  for (let i = 0; i < 4000 * AF && rocks.length < 200 * AF; i++) { const x = R() * C.MW, y = R() * C.MH; if (C.laneDist(x, y) < 110 || pondD(x, y) < 1.3 || Math.abs(x - C.riverX(y)) < 110) continue;
    const sl = (Math.abs(H(x + 8, y) - H(x - 8, y)) + Math.abs(H(x, y + 8) - H(x, y - 8))) / 16; if (sl > 0.9) rocks.push({x, y, s: 0.9 + R() * 1.6, r: R() * 6}); }
  for (let i = 0; i < 3000 * AF && shrooms.length < 160 * AF; i++) { const x = R() * C.MW, y = R() * C.MH; if (eastK(x, y) < 0.6 || C.laneDist(x, y) < 100 || pondD(x, y) < 1.3) continue; shrooms.push({x, y, s: 0.6 + R() * 0.9, r: R() * 6}); }
  for (let i = 0; i < 260 * AF; i++) { const x = R() * C.MW, y = R() * C.MH; if (pondD(x, y) < 1.3 || C.laneDist(x, y) < 95 || Math.abs(x - C.riverX(y)) < 110 || baseDist(x, y) < C.BASER - 20) continue; rocks.push({x, y, s: 0.5 + R() * 1.4, r: R() * 6}); }
  for (let i = 0; i < 6000 * AF && tufts.length < 2600 * AF; i++) { const x = R() * C.MW, y = R() * C.MH; if (C.laneDist(x, y) < 85 || Math.abs(x - C.riverX(y)) < 120 || baseDist(x, y) < C.BASER - 40) continue; tufts.push({x, y, s: 0.6 + R() * 0.9, r: R() * 6}); }
  const inst = (g, list, fn, shadow, colorFn) => {
    const m = new T.InstancedMesh(g, fogPatch(new T.MeshLambertMaterial({color: 0xffffff})), list.length);
    const col = new T.Color();
    list.forEach((t, i) => { fn(t, _m); m.setMatrixAt(i, _m); if (colorFn) m.setColorAt(i, col.set(colorFn(t))); });
    m.castShadow = shadow; m.receiveShadow = false; m.frustumCulled = false; scene.add(m); NATURE.old.push(m); return m;
  };
  for (let i = rocks.length; i--;) if ((C.CAMPS || []).some(c => Math.hypot(c.x - rocks[i].x, c.y - rocks[i].y) < 112)) rocks.splice(i, 1);   // nobody sleeps inside a boulder
  Object.assign(NATURE, {leafy, pines, dead, rocks, shrooms});
  const place = (t, dy, sx, sy) => _m.compose(_p.set(t.x, H(t.x, t.y) + dy * t.s, t.y), _q.setFromEuler(_e.set(0, t.r, 0)), _s.set(sx * t.s, sy * t.s, sx * t.s));
  const trunk = new T.CylinderGeometry(2.6, 4, 24, 6); trunk.translate(0, 12, 0);
  inst(trunk, leafy.concat(pines), t => place(t, 0, 1, 1), true, t => t.e ? '#4a3426' : '#5a3d24');
  const blob = new T.IcosahedronGeometry(1, 0);
  const leafCols = ['#3f6f2a', '#4a7d30', '#577f2e', '#3b6527', '#6a8a2c'], autumn = ['#a8562a', '#c0882e', '#8a3a24', '#9a7a2a', '#7a5a26'];
  const lc = (t, k) => (t.e ? autumn : leafCols)[Math.floor(t.c * 5 + k) % 5];
  inst(blob, leafy, t => place(t, 36, 24, 20), true, t => lc(t, 0));
  inst(blob, leafy, t => { _m.compose(_p.set(t.x + 7 * t.s, H(t.x, t.y) + 50 * t.s, t.y - 4 * t.s), _q.setFromEuler(_e.set(0, t.r, 0)), _s.set(15 * t.s, 13 * t.s, 15 * t.s)); }, true, t => lc(t, 1));
  // bare dead trees
  const deadG = P([['cyl', [1.6, 3.6, 34, 5], '#4a3a30', [0, 17, 0]], ['cyl', [0.6, 1.4, 16, 4], '#4a3a30', [8, 26, 0], [0, 0, -0.9]], ['cyl', [0.5, 1.2, 13, 4], '#4a3a30', [-5, 29, 1], [0, 0, 0.8]], ['cyl', [0.4, 1, 10, 4], '#4a3a30', [0, 33, 4], [0.9, 0, 0]]]);
  if (dead.length) { const m = new T.InstancedMesh(deadG, V, dead.length); dead.forEach((t, i) => { place(t, 0, 1, 1); m.setMatrixAt(i, _m); }); m.castShadow = true; m.frustumCulled = false; scene.add(m); NATURE.old.push(m); }
  // mushrooms on the Thornmarch side
  const capG = P([['cyl', [1.2, 1.5, 6, 5], '#e8dcc0', [0, 3, 0]], ['sph', [4, 7, 4], '#b8323a', [0, 5.5, 0], 0, [1, 0.55, 1]], ['sph', [0.8, 4, 3], '#fff1c9', [2, 7.6, 1]]]);
  if (shrooms.length) { const m = new T.InstancedMesh(capG, V, shrooms.length); shrooms.forEach((t, i) => { place(t, 0, 1, 1); m.setMatrixAt(i, _m); }); m.frustumCulled = false; scene.add(m); NATURE.old.push(m); }
  // ruins
  for (const r of RUINS) {
    const s = C.MW > 0 ? 1 : 1, k = 'ruin';
    const items = [['box', [70, 3, 46], '#9d927c', [0, 1.5, 0]], ['cyl', [5, 5.5, 34, 8], '#c8bda5', [-26, 17, -16]], ['cyl', [5, 5.5, 20, 8], '#c8bda5', [-26, 10, 16]], ['cyl', [5, 5.5, 30, 8], '#b8ad95', [26, 15, -16]],
      ['cyl', [5, 5.5, 9, 8], '#b8ad95', [26, 4.5, 16]], ['box', [16, 8, 60], '#c8bda5', [-26, 38, 0]], ['box', [12, 12, 12], '#a89d88', [14, 6, 22], [0.3, 0.5, 0.2]], ['cyl', [5, 5, 22, 8], '#b8ad95', [8, 5, 0], [0, 0.4, PI / 2]],
      ['box', [22, 14, 6], '#a89d88', [0, 7, -24]], ['ico', [6, 0], '#5f8a3f', [-30, 36, -18]], ['ico', [5, 0], '#5f8a3f', [22, 2, 24]]];
    const m = mesh(geo(k, () => P(items))); m.position.set(r.x, H(r.x, r.y) - 1, r.y); m.rotation.y = r.r; m.receiveShadow = true; scene.add(m); NATURE.old.push(m);
  }
  // ponds
  for (const pd of PONDS) {
    // lily pads, some in flower
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + pd.y, rr = pd.r * (0.42 + 0.3 * Math.abs(Math.sin(i * 1.7 + pd.x))), s = 0.75 + 0.5 * Math.abs(Math.sin(i * 2.9));
      const pad = mesh(geo('lily' + (i % 3 === 0), () => P([['cyl', [6, 5.4, 0.7, 9], '#5d8a3a', [0, 0, 0]], ['cyl', [4.6, 4.6, 0.3, 9], '#76a548', [0, 0.45, 0]], ['box', [5.6, 0.9, 0.5], '#3f6a2c', [2.8, 0.1, 0]], ...(i % 3 === 0 ? [0, 1, 2, 3, 4].map(k => ['cone', [1.3, 3.6, 4], '#e9a9c4', [Math.cos(k * 1.257) * 1.3, 2, Math.sin(k * 1.257) * 1.3], [Math.sin(k * 1.257) * 0.6, 0, -Math.cos(k * 1.257) * 0.6]]).concat([['sph', [1, 5, 4], '#f0c850', [0, 2, 0]]]) : [])])));
      pad.position.set(pd.x + Math.cos(a) * rr, -6.6, pd.y + Math.sin(a) * rr); pad.rotation.y = a * 3; pad.scale.setScalar(s); scene.add(pad); }
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + pd.x, rr = pd.r * (0.95 + 0.12 * Math.sin(i * 3)); const reed = mesh(geo('reed', () => P([['cone', [1.6, 16, 4], '#6e8a3a', [0, 8, 0]], ['cone', [1.2, 12, 4], '#5c7a30', [2, 6, 1], [0.2, 0, -0.2]], ['cyl', [0.8, 0.8, 4, 4], '#6a4a2a', [-1, 15, -1]]]))); reed.position.set(pd.x + Math.cos(a) * rr, H(pd.x + Math.cos(a) * rr, pd.y + Math.sin(a) * rr), pd.y + Math.sin(a) * rr); scene.add(reed); } }
  const cone = new T.ConeGeometry(1, 1, 7);
  const pineL = pines.flatMap(t => [{...t, k: 0}, {...t, k: 1}, {...t, k: 2}]);
  inst(cone, pineL, t => { const L = [[20, 28, 24], [27, 22, 40], [21, 15, 55]][t.k]; _m.compose(_p.set(t.x, H(t.x, t.y) + L[2] * t.s, t.y), _q.setFromEuler(_e.set(0, t.r, 0)), _s.set(L[1] * t.s, L[0] * t.s, L[1] * t.s)); }, true, t => ['#2c5a30', '#336636', '#27502b'][t.k]);
  inst(new T.DodecahedronGeometry(10, 0), rocks, t => { _m.compose(_p.set(t.x, H(t.x, t.y) + 2, t.y), _q.setFromEuler(_e.set(t.r, t.r * 2, 0)), _s.set(t.s * 1.3, t.s * 0.8, t.s)); }, true, t => t.s > 1.2 ? '#8a847a' : '#9a948a');
  const tuft = new T.ConeGeometry(2.2, 9, 4); tuft.translate(0, 4.5, 0);
  inst(tuft, tufts, t => place(t, 0, 1, 1), false, t => t.s > 1.2 ? '#6e9a38' : '#5c8a30');
}

/* ======================= particles ======================= */
const PMAX = 2400;
const parts = [];
let pGeo, pPos, pCol, pSize, pAlpha, pMeshAdd, pMeshNorm, pGeoN, pPosN, pColN, pSizeN, pAlphaN;
function makePoints(additive) {
  const geoP = new T.BufferGeometry();
  const pos = new Float32Array(PMAX * 3), col = new Float32Array(PMAX * 3), size = new Float32Array(PMAX), alpha = new Float32Array(PMAX);
  geoP.setAttribute('position', new T.BufferAttribute(pos, 3)); geoP.setAttribute('pcolor', new T.BufferAttribute(col, 3));
  geoP.setAttribute('size', new T.BufferAttribute(size, 1)); geoP.setAttribute('alpha', new T.BufferAttribute(alpha, 1));
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const mat = new T.ShaderMaterial({
    uniforms: {map: {value: new T.CanvasTexture(c)}, scale: {value: 600}},
    vertexShader: 'attribute vec3 pcolor; attribute float size; attribute float alpha; varying vec3 vC; varying float vA; uniform float scale; void main(){ vC=pcolor; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*scale/-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC, t.a*vA); }',
    transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
  });
  const pts = new T.Points(geoP, mat); pts.frustumCulled = false; scene.add(pts);
  return {pts, pos, col, size, alpha, geo: geoP, list: []};
}
let PA, PN;
const _c = new T.Color();
function emit(x, y, z, n, o) {
  const sys = o.add ? PA : PN;
  for (let i = 0; i < n && sys.list.length < PMAX; i++) {
    const a = Math.random() * PI * 2, sp = (o.spread || 30) * (0.3 + Math.random() * 0.7);
    _c.set(Array.isArray(o.col) ? o.col[i % o.col.length] : o.col);
    sys.list.push({x: x + (Math.random() - 0.5) * (o.jit || 6), y, z: z + (Math.random() - 0.5) * (o.jit || 6), vx: Math.cos(a) * sp, vy: (o.up || 20) * (0.5 + Math.random()), vz: Math.sin(a) * sp, g: o.grav ?? 0, life: 0, max: (o.life || 0.8) * (0.7 + Math.random() * 0.6), size: (o.size || 8) * (0.7 + Math.random() * 0.6), r: _c.r, gg: _c.g, b: _c.b, grow: o.grow || 0});
  }
}
function stepParts(sys, dt) {
  const L = sys.list; let j = 0;
  for (let i = 0; i < L.length; i++) {
    const p = L[i]; p.life += dt; if (p.life >= p.max) continue;
    p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 0.97; p.vz *= 0.97;
    L[j++] = p;
  }
  L.length = j;
  for (let i = 0; i < j; i++) {
    const p = L[i], f = p.life / p.max;
    sys.pos[i * 3] = p.x; sys.pos[i * 3 + 1] = p.y; sys.pos[i * 3 + 2] = p.z;
    sys.col[i * 3] = p.r; sys.col[i * 3 + 1] = p.gg; sys.col[i * 3 + 2] = p.b;
    sys.size[i] = p.size * (1 + p.grow * f); sys.alpha[i] = f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.85;
  }
  sys.geo.setDrawRange(0, j);
  for (const k of ['position', 'pcolor', 'size', 'alpha']) sys.geo.attributes[k].needsUpdate = true;
}

/* ======================= wading ======================= */
// whoever walks through water pushes rings of ripples away and throws up drops
const RIPPLE = {list: [], m: null, max: 200};
function ripple(x, z, y, r, a) { if (RIPPLE.list.length < RIPPLE.max) RIPPLE.list.push({x, z, y, r, a, t: 0, w: Math.random() * 6.28}); }
function wade(e, v, sc, gh, now, dt) {
  const y = floorH(e.x, e.y); if (y - gh < 2.5) return;
  const go = v.mv > 0.4, big = Math.max(0.6, sc);
  if (now - (v.rip || 0) > (go ? 0.17 : 0.9)) { v.rip = now; ripple(e.x, e.y, y + 0.7, (go ? 34 : 27) * big, go ? 0.75 : 0.6); }
  if (go && Math.random() < dt * 22) emit(e.x, y + 1, e.y, 2, {col: '#e8f8ff', up: 34, spread: 26, life: 0.45, size: 4.5 * big, grav: 110, jit: 14});
}
// one wave: a thin bright crest with a fainter one inside, wobbly and broken like brush strokes
function rippleTex() {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) / n * 2 - 1, v = (y + 0.5) / n * 2 - 1, a = Math.atan2(v, u), q = Math.hypot(u, v) + 0.022 * Math.sin(a * 3 + 1) + 0.014 * Math.sin(a * 7), gap = cl(0.62 + 0.42 * Math.sin(a * 2 + 0.6) + 0.3 * Math.sin(a * 5 + 2), 0, 1), gap2 = cl(0.5 + 0.6 * Math.sin(a * 3 + 4), 0, 1);
    const w = Math.exp(-(((q - 0.86) / 0.035) ** 2)) * gap + Math.exp(-(((q - 0.62) / 0.03) ** 2)) * gap2 * 0.55 + Math.exp(-(((q - 0.8) / 0.12) ** 2)) * 0.12, i = (y * n + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = 255 * cl(w, 0, 1); d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return new T.CanvasTexture(c);
}
function stepRipples(dt) {
  if (!RIPPLE.m) {
    RIPPLE.m = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-PI / 2), new T.MeshBasicMaterial({map: rippleTex(), transparent: true, depthWrite: false, blending: T.AdditiveBlending}), RIPPLE.max);
    RIPPLE.m.setColorAt(0, new T.Color(0, 0, 0)); RIPPLE.m.frustumCulled = false; RIPPLE.m.renderOrder = 3; scene.add(RIPPLE.m);
  }
  const L = RIPPLE.list, m = RIPPLE.m; let n = 0;
  for (const p of L) { p.t += dt / 1.1; if (p.t >= 1) continue; const r = p.r * (0.35 + 0.65 * ease(p.t)), k = p.a * (1 - p.t) ** 1.5; m.setMatrixAt(n, _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(0, p.w, 0)), _s.set(r, 1, r))); m.setColorAt(n, _c.setRGB(k * 0.8, k * 0.95, k)); L[n++] = p; }
  L.length = n; m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
}

/* ======================= bars, rings, projectiles, fx ======================= */
let barBg, barFg, ringMe, ringTgt, ringHover, heroRings = [];
const BARMAX = 900;
function makeBars() {
  const pg = new T.PlaneGeometry(1, 1);
  barBg = new T.InstancedMesh(pg, new T.MeshBasicMaterial({color: 0x120c08, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false}), BARMAX);
  barFg = new T.InstancedMesh(pg, new T.MeshBasicMaterial({color: 0xffffff, depthTest: false, depthWrite: false, transparent: true, opacity: 1}), BARMAX);
  barBg.renderOrder = 20; barFg.renderOrder = 21; barBg.frustumCulled = barFg.frustumCulled = false;
  barFg.setColorAt(0, new T.Color(1, 1, 1));
  scene.add(barBg, barFg);
}
// circles on the ground are laid over it point by point (and float on water), so no slope swallows a part of them
let floorH = () => 0; const DRAPED = [];
function drape(m) { m.frustumCulled = false; m.material.polygonOffset = true; m.material.polygonOffsetFactor = m.material.polygonOffsetUnits = -4; DRAPED.push(m); return m; }
function layRings() {
  for (const m of DRAPED) {
    if (!m.visible) continue;
    const {x, y, z} = m.position, sx = m.scale.x, sy = m.scale.y, c = Math.cos(m.rotation.z), s = Math.sin(m.rotation.z), a = m.geometry.attributes.position, A = a.array, lift = H(x, z);
    for (let i = 0; i < A.length; i += 3) { const px = A[i] * sx, py = A[i + 1] * sy; A[i + 2] = (floorH(x + px * c - py * s, z - px * s - py * c) - lift) / m.scale.z; }
    a.needsUpdate = true;
  }
}
function ringMesh(col, r1, r2, op) {
  const m = new T.Mesh(new T.RingGeometry(r1, r2, 48), new T.MeshBasicMaterial({color: col, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide}));
  m.rotation.x = -PI / 2; m.renderOrder = 5; scene.add(m); return drape(m);
}
const POOL = {ring: [], disc: [], beam: []};
function pooled(kind, i) {
  const L = POOL[kind];
  if (!L[i]) {
    let m;
    if (kind === 'ring') { m = new T.Mesh(new T.RingGeometry(0.88, 1, 48), new T.MeshBasicMaterial({transparent: true, depthWrite: false, side: T.DoubleSide})); m.rotation.x = -PI / 2; }
    else if (kind === 'disc') { m = new T.Mesh(new T.RingGeometry(0.001, 1, 40, 8), new T.MeshBasicMaterial({transparent: true, depthWrite: false, side: T.DoubleSide})); m.rotation.x = -PI / 2; }
    else { const g = new T.CylinderGeometry(1, 1, 1, 6); g.translate(0, 0.5, 0); g.rotateX(PI / 2); m = new T.Mesh(g, new T.MeshBasicMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending})); }
    m.renderOrder = 6; scene.add(m); L[i] = m; if (kind !== 'beam') drape(m);
  }
  L[i].visible = true; return L[i];
}
let PJ = {};
function makeProj() {
  const mk = (g, mat, n) => { const m = new T.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; };
  PJ.arrow = mk(P([['box', [14, 0.9, 0.9], '#8a6a45', [-2, 0, 0]], ['cone', [1.1, 3, 4], '#d8dde3', [6.5, 0, 0], [0, 0, -PI / 2]], ['box', [3, 0.2, 2.4], '#efe6d0', [-8, 0, 0]]]), V, 500);
  PJ.orb = mk(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({color: 0xffffff}), 500);
  PJ.rock = mk(new T.DodecahedronGeometry(1, 0), new T.MeshLambertMaterial({color: 0xffffff}), 300);
  // the bright streak behind a shot: thin at the tail, and it fades
  const sg = new T.PlaneGeometry(1, 1); sg.translate(-0.5, 0, 0); sg.rotateX(-PI / 2);
  const sc = document.createElement('canvas'); sc.width = 64; sc.height = 16; const sx = sc.getContext('2d'), im = sx.createImageData(64, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) { const u = x / 63, v = Math.abs(y - 7.5) / 7.5 / Math.max(0.05, u), a = Math.max(0, 1 - v * v) * Math.pow(u, 1.3) * 255, k = (y * 64 + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = a; }
  sx.putImageData(im, 0, 0);
  PJ.streak = mk(sg, new T.MeshBasicMaterial({map: new T.CanvasTexture(sc), transparent: true, depthWrite: false, side: T.DoubleSide, fog: false}), 800); PJ.streak.castShadow = false; PJ.streak.renderOrder = 7;
  PJ.orb.castShadow = false;
  for (const k in PJ) PJ[k].setColorAt?.(0, new T.Color(1, 1, 1));
}

/* ======================= sound ======================= */
let AC = null, master = null, muted = false, sfxVol = 0.8;
try { const s = localStorage.getItem('vob-sfx'); if (s !== null && s !== '' && isFinite(+s)) sfxVol = Math.min(1, Math.max(0, +s)); } catch (e) { /* storage is off */ }
const loudness = () => muted ? 0 : sfxVol * 1.8;   // loud enough to stand next to the heroes' voices
const lastSnd = {};
function unlock() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = loudness();
    const lim = AC.createDynamicsCompressor(); lim.threshold.value = -16; lim.knee.value = 10; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.15;   // a big battle must not get louder and louder
    master.connect(lim); lim.connect(AC.destination); warmSounds(); } catch (e) { AC = null; }
}
let noiseBuf = null;
function noise() { if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = AC.createBufferSource(); s.buffer = noiseBuf; return s; }
function env(node, t, a, d, v) { const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); node.connect(g); g.connect(master); return g; }
function tone(type, f0, f1, t, a, d, v) { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(o, t, a, d, v); o.start(t); o.stop(t + a + d + 0.05); }
function nz(f, q, type, t, a, d, v) { const s = noise(), fl = AC.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q || 1; s.connect(fl); env(fl, t, a, d, v); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05); }
/* The sounds of battle are worked out sample by sample the way real things ring: struck metal has overtones that are out
   of tune with each other and die away at different speeds, leather and earth are short dull noise. Each sound comes in
   several versions, played a little faster or slower every time, with some room around it. */
const SR = 44100;
const mk = (sec, f) => { const d = new Float32Array(Math.ceil(sec * SR)); f(d); return d; };
const rr = (a, b) => a + Math.random() * (b - a);
// noise through a band (low..high Hz, may glide), shaped by env(seconds)
function hiss(d, at, lo, hi, env, lo2, hi2) {
  let l1 = 0, l2 = 0, h1 = 0, h2 = 0; const i0 = Math.floor(at * SR), n = d.length - i0;
  for (let i = 0; i < n; i++) {
    const u = i / n, fl = lo2 ? lo * Math.pow(lo2 / lo, u) : lo, fh = hi2 ? hi * Math.pow(hi2 / hi, u) : hi;
    const a = 1 - Math.exp(-6.283 * fh / SR), b = 1 - Math.exp(-6.283 * fl / SR), x = Math.random() * 2 - 1;
    l1 += a * (x - l1); l2 += a * (l1 - l2); h1 += b * (l2 - h1); h2 += b * (l2 - h1 - h2);
    d[i0 + i] += (l2 - h1 - h2) * env(i / SR);
  }
}
const fall = (a, k) => s => s < a ? s / a : Math.exp(-(s - a) / k);
// a struck piece of metal or wood: base pitch, how long it rings, loudness
function ring(d, at, f0, dec, amp, ratios) {
  const i0 = Math.floor(at * SR);
  for (const q of ratios || [1, 2.76, 5.4, 8.93, 13.3]) for (const det of [1, rr(1.004, 1.013)]) {
    const f = f0 * q * rr(0.985, 1.015) * det; if (f > 15000) continue;
    const k = dec / Math.pow(q, 0.55), g = amp * rr(0.5, 1) / Math.pow(q, 0.45), w = 6.283 * f / SR, ph = Math.random() * 6;
    for (let i = 0; i + i0 < d.length; i++) { const e = Math.exp(-i / SR / k); if (e < 0.001) break; d[i0 + i] += Math.sin(w * i + ph) * g * e * Math.min(1, i / 30); }
  }
}
const thud = (d, at, f, k, g) => { const i0 = Math.floor(at * SR); let ph = 0; for (let i = 0; i + i0 < d.length; i++) { const s = i / SR; ph += 6.283 * f * (1 + 0.8 * Math.exp(-s / 0.012)) / SR; d[i0 + i] += Math.sin(ph) * g * Math.exp(-s / k) * Math.min(1, i / 40); } };
const MADE = {
  hit: () => mk(0.32, d => { thud(d, 0, rr(75, 105), 0.045, 0.7); hiss(d, 0, 250, 1500, fall(0.001, 0.03), 0, 0); hiss(d, rr(0.004, 0.012), 1500, 5000, fall(0.001, 0.014)); ring(d, 0.003, rr(420, 700), 0.035, 0.1); }),
  clang: () => mk(0.7, d => { hiss(d, 0, 2500, 9000, fall(0.0005, 0.012)); ring(d, 0, rr(780, 1250), rr(0.1, 0.2), 0.2); ring(d, rr(0.002, 0.01), rr(1500, 2300), 0.09, 0.12); thud(d, 0, 120, 0.03, 0.3); if (Math.random() < 0.5) hiss(d, 0.02, 3000, 8000, s => 0.35 * Math.exp(-s / 0.07) * Math.min(1, s / 0.02)); }),
  arrow: () => mk(0.34, d => { ring(d, 0, rr(130, 170), 0.03, 0.22, [1, 2.02, 3.05, 4.1]); hiss(d, 0, 1200, 4500, fall(0.001, 0.01)); hiss(d, 0.012, 900, 5200, s => 0.55 * Math.min(1, s / 0.02) * Math.exp(-s / 0.065), 500, 2400); }),
  swing: () => mk(0.34, d => { hiss(d, 0, 350, 1300, s => 1.5 * Math.pow(Math.sin(Math.min(1, s / 0.24) * 3.1416), 2), 700, 3600); }),
  die: () => mk(0.8, d => { const at = rr(0.1, 0.16); hiss(d, 0, 300, 1200, fall(0.03, 0.05)); thud(d, at, 65, 0.07, 0.8); hiss(d, at, 120, 900, fall(0.002, 0.07)); for (let i = 0; i < 4; i++) ring(d, at + rr(0, 0.22), rr(900, 2400), rr(0.02, 0.05), 0.05); hiss(d, at + 0.05, 1500, 5000, s => 0.16 * Math.exp(-s / 0.12)); }),
  boom: () => mk(1.1, d => { thud(d, 0, 48, 0.16, 0.9); hiss(d, 0, 60, 700, fall(0.003, 0.16), 40, 180); hiss(d, 0, 900, 5000, fall(0.001, 0.03)); for (let i = 0; i < 9; i++) hiss(d, rr(0.05, 0.6), 500, 2600, s => 0.3 * Math.exp(-s / 0.012)); }),
  crumble: () => mk(2.4, d => { thud(d, 0, 42, 0.3, 0.9); hiss(d, 0, 50, 500, fall(0.02, 0.6), 40, 160); for (let i = 0; i < 46; i++) { const at = Math.pow(Math.random(), 1.5) * 1.9, k = rr(0.2, 0.7) * (1 - at / 2.4); hiss(d, at, rr(200, 700), rr(900, 3000), s => k * Math.exp(-s / 0.018)); thud(d, at, rr(80, 220), 0.03, k * 0.35); } }),
  magic: () => mk(1, d => { hiss(d, 0, 700, 2600, s => 0.5 * Math.min(1, s / 0.05) * Math.exp(-s / 0.14), 1500, 6500); for (let i = 0; i < 7; i++) ring(d, rr(0, 0.16), rr(1300, 3400), rr(0.12, 0.26), 0.035, [1, 2.4]); thud(d, 0, 110, 0.08, 0.25); }),
  cast: () => mk(1.1, d => { hiss(d, 0, 250, 900, s => 0.9 * Math.min(1, s / 0.16) * Math.exp(-Math.max(0, s - 0.16) / 0.13), 700, 4500); for (let i = 0; i < 9; i++) ring(d, 0.1 + rr(0, 0.16), rr(900, 2600), rr(0.12, 0.3), 0.035, [1, 2.4]); thud(d, 0.15, 85, 0.1, 0.4); }),
  zap: () => mk(0.6, d => { let on = 1; for (let k = 0; k < 14; k++) { const at = Math.pow(Math.random(), 1.8) * 0.26; hiss(d, at, 1200, 9000, s => on * rr(0.6, 1) * Math.exp(-s / 0.008)); } thud(d, 0, 70, 0.06, 0.4); hiss(d, 0, 300, 2500, fall(0.001, 0.05)); }),
};
// Things that fly have two sounds, one when they leave and one when they land; what happens at once has just one.
const CAST_SND = {ember: 'cast', barrage: 'cast', wisp: 'cast', fury: 'cast', titan: 'cast', hurl: 'swing', shatter: 'wind', lunge: 'swing', whirl: 'swing', gale: 'wind', rime: 'frost', chain: 'zap',
  mend: 'magic', tide: 'magic', ward: 'magic', siphon: 'dark', hush: 'dark', veil: 'dark', eclipse: 'dark', roots: 'rock', grove: 'rock', clay: 'rock', wardens: 'rock', turret: 'clang'};
const LAND_SND = {shatter: 'rock', barrage: 'boom', eclipse: 'boom'};
const ALIKE = {thunk: 'hit', burn: 'boom', rock: 'boom', frost: 'zap', wind: 'swing', dark: 'cast', bolt: 'magic', bolthit: 'magic', recall: 'magic', teleport: 'magic', reborn: 'magic'};   // what stands in for a sound that did not load
const lanceHits = new WeakMap();
const PEAK = {recall: 0.26, reborn: 0.34, teleport: 0.34, burn: 0.34, rock: 0.45, frost: 0.28, wind: 0.28, dark: 0.26, bolt: 0.2, bolthit: 0.16, thunk: 0.2, hit: 0.34, clang: 0.26, arrow: 0.24, swing: 0.26, die: 0.32, boom: 0.6, crumble: 0.7, magic: 0.24, cast: 0.24, zap: 0.28};
const made = {}, lastMade = {}; let room = null;
function makeSound(name) {
  return Array.from({length: name === 'crumble' ? 1 : 4}, () => {
    const d = MADE[name](), n = d.length; let p = 0; for (const x of d) p = Math.max(p, Math.abs(x));
    const b = AC.createBuffer(1, n, SR), o = b.getChannelData(0), end = 0.02 * SR; for (let i = 0; i < n; i++) o[i] = d[i] / p * Math.min(1, (n - i) / end); return b; });
}
function playMade(name, t, v, skip) {
  const list = made[name] || (made[name] = makeSound(ALIKE[name] || name));
  if (!room) {   // a little open-air echo
    room = AC.createConvolver(); const sr = AC.sampleRate, b = AC.createBuffer(2, Math.floor(0.5 * sr), sr);   // an echo must have the sound card's own rate
    for (let c = 0; c < 2; c++) { const o = b.getChannelData(c); let l = 0; for (let i = 0; i < o.length; i++) { l += 0.35 * (Math.random() * 2 - 1 - l); o[i] = l * Math.exp(-i / sr / 0.09); } }
    room.buffer = b; const w = AC.createGain(); w.gain.value = 0.3; room.connect(w); w.connect(master);
  }
  let i = Math.floor(Math.random() * list.length); if (i === lastMade[name]) i = (i + 1) % list.length; lastMade[name] = i;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = list[i]; s.playbackRate.value = name === 'recall' ? 1 : rr(0.88, 1.13); g.gain.value = PEAK[name] * Math.min(1.6, v);
  s.connect(g); g.connect(master); g.connect(room); s.start(t, (s.buffer.from || 0) + Math.min(skip || 0, s.buffer.duration * 0.8));
  return {s, g};
}
// made a few at a time while the hero is being chosen, so the first fight does not stutter
// The recorded-sounding set (assets/sfx, see tools/sfx) takes their place as soon as it is loaded; the made ones stay as a fallback.
const REC = ['clang', 'thunk', 'swing', 'crumble', 'hit', 'arrow', 'boom', 'cast', 'die', 'magic', 'rock', 'frost', 'wind', 'dark', 'burn', 'bolt', 'bolthit', 'zap', 'recall', 'teleport', 'reborn'];
function loadSounds() {
  for (const n of REC) fetch(AV('assets/sfx/' + n + '.mp3')).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => AC.decodeAudioData(b)).then(b => {
    const d = b.getChannelData(0); let p = 0, i = 0; for (const x of d) p = Math.max(p, Math.abs(x)); while (i < d.length && Math.abs(d[i]) < p * 0.02) i++;
    b.from = Math.max(0, i / b.sampleRate - 0.002);   // an mp3 may begin with a moment of silence
    made[n] = [b];
  }).catch(() => { /* keep the made one */ });
}
// Death cries: one file with every take, cut apart by cries.json ({family: [[start, length], ...]})
const CRY = {pike: 'man', sling: 'lad', lancer: 'man', priest: 'elder', storm: 'woman', ward: 'man', kite: 'machine', bombard: 'machine', golem: 'stone', kestrel: 'bird', drake: 'beast',
  thornling: 'imp', spitter: 'imp', ram: 'wood', boar: 'pig', strider: 'bird', bat: 'bird', moth: 'bug', hex: 'crone', rot: 'brute', colossus: 'wood', hydra: 'beast',
  barkling: 'wood', sporecap: 'bug', shagtusk: 'pig', cairn: 'stone', turret: 'machine', guardian: 'wood', warden: 'wood', clay: 'stone'};
// how high a creature sounds: the small ones above the family's voice, the big ones below it
const CRY_P = {thornling: 1.12, spitter: 0.92, bat: 1.4, kestrel: 1.05, strider: 0.78, shagtusk: 0.74, drake: 1.08, hydra: 0.86, barkling: 1.35, colossus: 0.75, guardian: 0.82, sling: 1.05, lancer: 0.94, ward: 0.88, turret: 1.15, bombard: 0.85, cairn: 0.85, clay: 1.1, sporecap: 0.85};
const cries = {}, lastCry = {}, cryAt = [];
function loadCries() {
  Promise.all([fetch(AV('assets/sfx/cries.json')).then(r => r.json()), fetch(AV('assets/sfx/cries.mp3')).then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b))]).then(([at, buf]) => {
    for (const k in at) cries[k] = at[k].map(([a, n]) => { const sr = buf.sampleRate, i = Math.floor(a * sr), b = AC.createBuffer(1, Math.ceil(n * sr), sr); b.getChannelData(0).set(buf.getChannelData(0).subarray(i, i + b.length)); return b; });
  }).catch(() => { /* they fall without a cry */ });
}
// a unit dies: its cry, then the fall. In a big fight only a few cries are let through, or it would be one long scream.
function deathSound(id, x, z) {
  if (id === 'wisp') return sfx('magic', x, z, 0.35);
  const k = CRY[id], list = cries[k], solid = k === 'machine' || k === 'stone' || k === 'wood';
  sfx('die', x, z, solid ? 0.25 : 0.5);
  if (!list || !AC || muted || sfxVol <= 0 || AC.state !== 'running') return;
  const v = 0.75 * Math.pow(cl(1 - Math.hypot(x - target.x, z - target.z) / 1300, 0, 1), 1.6); if (v < 0.05) return;
  while (cryAt.length && now - cryAt[0] > 0.7) cryAt.shift(); if (cryAt.length >= 3 || cryAt.length && now - cryAt[cryAt.length - 1] < 0.09) return; cryAt.push(now);
  let i = Math.floor(Math.random() * list.length); if (i === lastCry[k]) i = (i + 1) % list.length; lastCry[k] = i;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = list[i]; s.playbackRate.value = (CRY_P[id] || 1) * rr(0.93, 1.08); g.gain.value = 0.34 * v; s.connect(g); g.connect(master); if (room) { const e = AC.createGain(); e.gain.value = 0.5; g.connect(e); e.connect(room); } s.start();
}
// The recall swells for three seconds (a Homing Feather takes only the last one) and breaks off when it is interrupted.
function recallSound(e, v, G) {
  const own = e.id === meIdNow, on = !e.dead && e.recall > 0;
  if (on && v.rec !== e.recall) {
    if (v.recS) hushSound(v.recS);
    v.rec = e.recall; v.recCd = e.recallCd;
    v.recS = isHidden(e) ? null : sfx('recall', e.x, e.y, own ? 1.2 : 0.6, own, Math.max(0, 3 - (e.recall - G.t)));
  } else if (!on && v.rec) {
    const home = !e.dead && e.recallCd !== v.recCd;   // the waiting time starts only when the recall went through
    if (v.recS) hushSound(v.recS);
    v.rec = 0; v.recS = null;
    if (!home) return;
    if (own) sfx('teleport', undefined, undefined, 1, true);   // heard wherever the camera is
    else { if (visAt(v.lx, v.ly) || e.team === myTeam) sfx('teleport', v.lx, v.ly, 0.6); if (!isHidden(e)) sfx('teleport', e.x, e.y, 0.6); }
  }
}
function hushSound(p) { try { const t = AC.currentTime; p.g.gain.setTargetAtTime(0, t, 0.05); p.s.stop(t + 0.3); } catch (x) { /* it is over already */ } }
function warmSounds() { loadSounds(); loadCries(); const l = Object.keys(MADE); const go = () => { const n = l.shift(); if (!n) return; if (!made[n]) made[n] = makeSound(n); setTimeout(go, 30); }; setTimeout(go, 200); }
// own: your hero's sounds are never swallowed by the same sound from somebody else
// skip: seconds to leave out at the beginning. The fight sounds give back what is playing, so it can be cut short.
function sfx(name, x, z, vol, own, skip) {
  if (!AC || muted || sfxVol <= 0 || AC.state !== 'running') return;
  const d = x === undefined ? 0 : Math.hypot(x - target.x, z - target.z);
  const v = (vol || 1) * Math.pow(cl(1 - d / 1300, 0, 1), 1.6);
  if (v < 0.04) return;
  const gap = {thunk: 0.08, hit: 0.06, arrow: 0.07, die: 0.08, coin: 0.05, zap: 0.05, magic: 0.1, boom: 0.12}[name] || 0.05, key = own ? name + '*' : name;
  if (now - (lastSnd[key] || 0) < gap) return; lastSnd[key] = now;
  const t = AC.currentTime + 0.005;
  if (MADE[name] || ALIKE[name]) return playMade(name, t, v, skip);
  switch (name) {
    case 'coin': tone('sine', 1320, 1320, t, 0.002, 0.08, 0.18 * v); tone('sine', 1980, 1980, t + 0.06, 0.002, 0.12, 0.14 * v); break;
    case 'level': [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, t + i * 0.09, 0.01, 0.3, 0.2 * v)); break;
    case 'horn': for (const [f, d] of [[196, 0], [294, 0.02], [392, 0.04]]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.97, t + d); o.frequency.linearRampToValueAtTime(f, t + d + 0.2); const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 900; o.connect(fl); env(fl, t + d, 0.15, 1.3, 0.12); o.start(t + d); o.stop(t + d + 1.6); } break;
    case 'roll': {   // a drum roll that swells for a second and a half
      for (let i = 0; i < 34; i++) { const u = i / 33, at = t + 1.45 * u, k = 0.1 + 0.5 * u * u; nz(700 + 500 * u, 0.8, 'bandpass', at, 0.002, 0.07, k); if (i % 2 === 0) tone('sine', 105, 80, at, 0.003, 0.1, k * 0.6); } break; }
    case 'victory': {
      const B = (f, at, d, k) => { tone('sawtooth', f, f, t + at, 0.03, d, 0.075 * k); tone('triangle', f, f, t + at, 0.02, d, 0.16 * k); };
      nz(150, 0.7, 'lowpass', t, 0.004, 0.8, 0.9); tone('sine', 98, 60, t, 0.004, 0.7, 0.6); nz(6000, 0.7, 'highpass', t, 0.004, 1.4, 0.14);
      for (const [f, at, d] of [[293.7, 0, 0.3], [370, 0.2, 0.3], [440, 0.4, 0.3], [587.3, 0.62, 0.55], [493.9, 1.05, 0.35], [587.3, 1.3, 2]]) B(f, at, d, 1);
      for (const f of [146.8, 220, 370, 440]) B(f, 1.3, 2, 0.7);
      nz(150, 0.7, 'lowpass', t + 1.3, 0.004, 0.9, 0.9); tone('sine', 98, 60, t + 1.3, 0.004, 0.8, 0.6); nz(6000, 0.7, 'highpass', t + 1.3, 0.004, 1.8, 0.16); break; }
    case 'defeat': {
      const L = (f, at, d, k) => { tone('triangle', f, f, t + at, 0.08, d, 0.22 * k); tone('sine', f / 2, f / 2, t + at, 0.08, d, 0.2 * k); };
      for (const at of [0, 0.75, 1.5]) { nz(130, 0.7, 'lowpass', t + at, 0.005, 0.9, 0.8); tone('sine', 72, 44, t + at, 0.005, 0.8, 0.6); }
      for (const [f, at, d] of [[293.7, 0, 0.7], [261.6, 0.75, 0.7], [220, 1.5, 2]]) L(f, at, d, 1);
      for (const f of [146.8, 174.6]) L(f, 1.5, 2, 0.6); break; }
    case 'tick': nz(1100, 2, 'bandpass', t, 0.002, 0.05, 0.35 * v); break;
  }
}

/* ======================= camera / picking ======================= */
const ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), _v = new T.Vector3(), _ndc = new T.Vector2();
function placeCamera() {
  const d = 600 * zoom;
  camera.position.set(target.x, target.y + d * 0.83, target.z + d * 0.56);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  sun.position.set(target.x - 520, target.y + 900, target.z + 340); sun.target.position.copy(target); sun.target.updateMatrixWorld();
}
function pick(cx, cy) {
  const r = canvas.getBoundingClientRect();
  _ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(_ndc, camera);
  const hit = ray.ray.intersectPlane(ground, _v);
  return hit ? {x: hit.x, y: hit.z} : null;
}
function screenOf(x, y, h) { _v.set(x, H(x, y) + (h || 0), y).project(camera); const r = canvas.getBoundingClientRect(); return {x: (_v.x + 1) / 2 * r.width + r.left, y: (1 - _v.y) / 2 * r.height + r.top, z: _v.z}; }
// tight: only a click right on the unit counts, not one near it
function pickEntity(cx, cy, filt, tight) {
  if (!lastG) return null;
  const pk = 1.2 / zoom; let best = null, bd = 34 * pk;
  for (const e of lastG.ents) {
    if (e.dead || (filt && !filt(e)) || isHidden(e)) continue;
    const v = views.get(e.id); const h = v ? (v.rig.top * (v.rig.root.scale.x || 1)) * 0.5 + (v.rig.fly || 0) : 15;
    const s = screenOf(e.x, e.y, h), rad = e.kind === 'castle' ? 90 : e.kind === 'barracks' ? 62 : e.kind === 'tower' ? 50 : e.kind === 'hero' ? 34 : 26;
    const px = Math.hypot(s.x - cx, s.y - cy), d = px - rad * pk + 26 * pk;
    if (tight && px > rad * pk * 0.6) continue;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function pickShop(cx, cy) {
  const pk = 1.2 / zoom; let best = null, bd = 55 * pk;
  const cand = Object.entries(shopPosT[myTeam]).map(([k, p]) => [k, p, 30]);
  if (lastG) cand.push(['merch', lastG.merch, 22]);
  for (const [k, p, h] of cand) { const s = screenOf(p.x, p.y, h); const d = Math.hypot(s.x - cx, s.y - cy); if (d < (/^fount/.test(k) ? Math.max(bd, 85 * pk) : bd) && !(best && /^fount/.test(k))) { bd = Math.min(d, 55 * pk); best = k; } }
  return best;
}
function viewQuad() {
  const out = [];
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    _ndc.set(x, y); ray.setFromCamera(_ndc, camera);
    const hit = ray.ray.intersectPlane(ground, _v);
    if (hit) out.push({x: hit.x, y: hit.z}); else { const d = ray.ray.direction; out.push({x: camera.position.x + d.x * 3000, y: camera.position.z + d.z * 3000}); }
  }
  return out;
}

/* ======================= fog of war / daylight api ======================= */
function visAt(x, y) { if (!fogVis) return true; const cx = Math.floor(x / fogCell), cy = Math.floor(y / fogCell); if (cx < 0 || cy < 0 || cx >= fogW || cy >= fogH) return false; return !!fogVis[cy * fogW + cx]; }
const isHidden = e => e.team !== myTeam && lastG && e.veilT > lastG.t || !!fogVis && e.team !== myTeam && e.kind !== 'tower' && e.kind !== 'castle' && e.kind !== 'barracks' && !visAt(e.x, e.y);
function setFog(grid, w, h, cell) {
  if (!grid) { fogVis = null; if (fogTex) { fogTex.image.data.fill(255); fogTex.needsUpdate = true; } return; }
  if (w !== fogW || h !== fogH || !fogCur) {
    fogW = w; fogH = h; fogCell = cell; fogCur = new Float32Array(w * h).fill(1); fogBytes = new Uint8Array(w * h);
    fogTex = new T.DataTexture(fogBytes, w, h, T.LuminanceFormat, T.UnsignedByteType); fogTex.magFilter = fogTex.minFilter = T.LinearFilter; fogU.fogMap.value = fogTex;
    fogU.fogK.value.set(1 / (w * cell), 1 / (h * cell));
  }
  fogVis = grid;
}
/* ======================= init ======================= */
let selPos = null;
let started = false, merchRig = null, selShop = null, hovShop = null, ringHovShop;
// step(part done) lets the page breathe between the heavy parts
async function init(cfg, step, art) {
  step = step || (() => {});
  C = cfg; PONDS = cfg.PONDS; RUINS = cfg.RUINS; AF = C.MW * C.MH / 7.2e6; H = heightGrid(cfg.H); floorH = heightGrid((x, y) => Math.max(H(x, y), Math.abs(x - C.riverX(y)) < 128 ? -6 : pondD(x, y) < 1.12 ? -7 : -99)); target.set(C.MW / 2, 0, C.MH / 2);
  canvas = document.getElementById('cv'); labelsEl = document.getElementById('labels');
  renderer = new T.WebGLRenderer({canvas, antialias: !(LITE && window.devicePixelRatio >= 2)});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LITE ? 1.5 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene = new T.Scene();
  scene.background = new T.Color(0x8fb3c9); scene.fog = new T.Fog(0x8fb3c9, 1250, 2600);
  camera = new T.PerspectiveCamera(52, 1, 20, 7000);
  hemi = new T.HemisphereLight(0xcfe3ff, 0x5a4a2a, 0.62); scene.add(hemi);
  amb = new T.AmbientLight(0xffffff, 0.12); scene.add(amb);
  const fd = new Uint8Array([255, 255, 255, 255]); fogTex = new T.DataTexture(fd, 1, 1, T.RGBAFormat); fogTex.needsUpdate = true; fogU.fogMap.value = fogTex;
  fogU.fogK.value.set(1 / C.MW, 1 / C.MH);
  sun = new T.DirectionalLight(0xffe0b0, 0.95); sun.castShadow = true;
  sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048); Object.assign(sun.shadow.camera, {left: -1000, right: 1000, top: 1000, bottom: -1000, near: 50, far: 3000});
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 1.5;
  scene.add(sun, sun.target);
  await step(0.1); await buildTerrain(step);
  await step(0.75); await art; applyGroundDetail(); placeStatics();   // from here on the models are needed
  await step(0.85); buildTorches();
  buildShops();
  await step(0.9); dressNature();
  await step(0.95);
  PA = makePoints(true); PN = makePoints(false);
  makeBars(); makeProj();
  ringMe = ringMesh(0xfff1c9, 30, 34, 0.9); ringTgt = ringMesh(0xff5a5a, 26, 30, 0.85); ringHover = ringMesh(0xffffff, 26, 28, 0.5);
  for (let i = 0; i < 8; i++) heroRings.push(ringMesh(0xffffff, 27, 31, 0.7));
  resize(); placeCamera();
  started = true;
}
let insetTop = 0, insetBot = 0;
function resize() {
  if (!renderer) return;
  const r = canvas.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
  renderer.setSize(w, h, false);
  // shift the projection centre into the open area between the top bar and the console
  const k = insetBot - insetTop;
  camera.aspect = w / (h + Math.abs(k));
  camera.setViewOffset(w, h + Math.abs(k), 0, k > 0 ? k : 0, w, h);
  camera.updateProjectionMatrix();
  zMax = fairZoom(w, h - insetTop - insetBot, h + Math.abs(k)); zoom = rel * zMax;
}
// Zoomed all the way out, everybody sees the same amount of ground between the panels, whatever the shape of the screen:
// as much as a 1920 x 1080 screen shows from a height of 1.5. Zooming in is free. (rel: 1 is all the way out)
function openGround(w, open, full) {
  const tn = Math.tan(26 * PI / 180), v = tn * Math.max(1, open) / full, u = tn * w / full, n = Math.hypot(0.83, 0.56), cy = 0.83 / n, cz = 0.56 / n;
  const at = t => { const s = 600 * 0.83 / Math.max(0.05, cy - cz * t); return [s * u, s * (cz + cy * t)]; }, a = at(-v), b = at(v);
  return (a[0] + b[0]) * (b[1] - a[1]);
}
const FAIR = 1.5 * 1.5 * openGround(1920, 860, 1240);
function fairZoom(w, open, full) { return cl(Math.sqrt(FAIR / openGround(w, open, full)), 0.7, 3); }

/* ======================= per-frame ======================= */
const seenFx = new WeakSet();
let lastWave = 0, lastMeGold = 0;
function resetViews() {
  for (const v of views.values()) { scene.remove(v.rig.root); freeRig(v.rig); }
  views.clear();
  for (const g of ghosts) { scene.remove(g.rig.root); freeRig(g.rig); }
  ghosts.length = 0;
}
function makeView(e) {
  let R;
  if (e.kind === 'hero') R = heroRig(e.hid, e.team);
  else if (e.kind === 'creep' || e.kind === 'summon' || e.kind === 'wild') R = unitRig(e.kind === 'summon' ? (e.sm || 'warden') : e.ut);
  else R = buildingRig(e);
  const yaw = e.kind === 'castle' ? 0 : -(e.fa ?? (e.team ? PI : 0));
  const v = {rig: R, uid: e.kind === 'summon' ? e.sm || 'warden' : e.ut, walk: Math.random() * 6, mv: 0, yaw, lx: e.x, ly: e.y, atkT: e.atkT ?? -99, castT: e.castT ?? -99, hp: e.hp, kb: 0, seed: Math.random() * 9, roll: 0, deadAt: e.dead ? -99 : 0, wasDead: !!e.dead};
  R.root.position.set(e.x, H(e.x, e.y), e.y); R.root.rotation.y = yaw;
  if (e.dead && R.bld) { R.whole.visible = false; R.rubble.visible = true; }
  scene.add(R.root);
  return v;
}
function lerpAngle(a, b, t) { let d = ((b - a + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI; return a + d * t; }

function frame(G, meId, dt, nowSec) {
  if (!started) return;
  now = nowSec; moveT += dt;
  // a new game (not just a new view of the same one) starts the scene over
  const gid = G ? G.gid : null;
  if (gid !== lastGid) { jump = true; resetViews(); lastGid = gid; lastWave = G ? G.wave : 0; }
  lastG = G;
  const me = G && G.ents.find(e => e.id === meId);
  if (me) myTeam = me.team;
  if (me && jump) { target.x = me.x; target.z = me.y; jump = false; }   // a new game opens on the hero
  // camera
  if (me) {
    // a fallen hero: the picture stays until the body has sunk into the ground, then goes home
    const F = C.FOUNT[me.team]; if (!me.dead) fellAt = null; else if (fellAt === null) fellAt = now;
    const gone = me.dead && now - fellAt > FALL_T, fx = peekAt ? peekAt.x : gone ? F.x + (me.team ? -280 : 280) : me.x, fz = peekAt ? peekAt.y : gone ? F.y : me.y;
    const k = 1 - Math.pow(peekAt ? 1e-6 : 0.0005, dt);
    target.x += (fx - target.x) * k; target.z += (fz - target.z) * k;
  } else { idleT += dt; target.x = C.MW / 2 + Math.sin(idleT * 0.05) * 900; target.z = C.MH / 2 + Math.sin(idleT * 0.07) * 700; }
  target.x = cl(target.x, 110, C.MW - 110); target.z = cl(target.z, 150, C.MH - 60); target.y = 0;
  placeCamera();
  // water + flags + fountain glows
  waterU.waterT.value = now % 4000;
  windT.value = now % 6283; for (const f of flags) f.rotation.y = Math.sin(now * 0.6 + f.userData.wave) * 0.3;
  for (const sg of shopGlows) {
    let o = sg.m, shown = true; while (o.parent) { if (!o.visible) shown = false; o = o.parent; } if (o !== scene || !shown) continue;
    const wp = sg.m.getWorldPosition(_v);
    if (sg.orb) { sg.m.position.y = (sg.y || 88) + Math.sin(now * 1.6) * 3; if (Math.random() < dt * 6) emit(wp.x, wp.y, wp.z, 1, {add: 1, col: SHOP_PAL[sg.team].orb, up: 8, spread: 18, life: 1.2, size: 7}); }
    if (sg.smoke && Math.random() < dt * 3) emit(wp.x, wp.y + 4, wp.z, 1, {col: '#5a5550', up: 30, spread: 6, life: 2.2, size: 14, grow: 1.5});
  }
  if (selShop) {
    const p = selPos || (selShop === 'merch' ? (lastG ? lastG.merch : null) : shopPosT[myTeam][selShop]);
    ringSel.visible = !!p; if (p) { ringSel.position.set(p.x, H(p.x, p.y) + 2, p.y); ringSel.rotation.z = now * 0.5; ringSel.scale.setScalar(/^fount/.test(selShop) ? 1.9 : selShop === 'merch' ? 0.9 : selPos ? 1.25 : 1.1); }
  } else if (ringSel) ringSel.visible = false;
  if (ringHovShop) {
    const hp = hovShop && hovShop !== selShop ? (hovShop === 'merch' ? (lastG ? lastG.merch : null) : shopPosT[myTeam][hovShop]) : null;
    ringHovShop.visible = !!hp; if (hp) { ringHovShop.position.set(hp.x, H(hp.x, hp.y) + 2.1, hp.y); ringHovShop.scale.setScalar(/^fount/.test(hovShop) ? 1.9 : hovShop === 'merch' ? 0.9 : 1.1); }
  }
  nightU.value = 1 - dayF; for (const m of glassMats.values()) m.emissiveIntensity = 0.3 + 2.6 * (1 - dayF);
  if (shineMat) { shineMat.opacity = 0.85 * (1 - dayF); shineMat.visible = dayF < 0.98; }
  stepTorches(dt);
  for (const fg of fountainGlow) if (Math.hypot(fg.x - target.x, fg.y - target.z) < 1100 && Math.random() < dt * 26) {   // splashes where the water lands
    const jet = Math.random() < 0.6, a = jet ? (Math.floor(Math.random() * 8) + 0.5) / 8 * PI * 2 : Math.random() * PI * 2, r = jet ? 43 : 30;
    emit(fg.x + Math.cos(a) * r, (fg.h || 0) + 11, fg.y + Math.sin(a) * r, 2, {col: '#e8f8ff', up: 26, spread: 14, life: 0.45, size: 4, grav: 90});
  }
  for (const fg of fountainGlow) if (Math.random() < dt * 14) emit(fg.x + (Math.random() - 0.5) * 70, H(fg.x, fg.y) + 12, fg.y + (Math.random() - 0.5) * 70, 1, {add: 1, col: fg.col, up: 26, spread: 4, life: 1.8, size: 7});
  // daylight and fog of war
  const DAY = {hemi: new T.Color(0xcfe3ff), sun: new T.Color(0xffe0b0), sky: new T.Color(0x8fb3c9)}, NIGHT = {hemi: new T.Color(0x5a70b0), sun: new T.Color(0x9fb4ff), sky: new T.Color(0x1a2540)};
  hemi.intensity = 0.3 + 0.32 * dayF; hemi.color.copy(NIGHT.hemi).lerp(DAY.hemi, dayF);
  sun.intensity = 0.34 + 0.61 * dayF; sun.color.copy(NIGHT.sun).lerp(DAY.sun, dayF); amb.intensity = 0.1 + 0.02 * dayF;
  scene.background.copy(NIGHT.sky).lerp(DAY.sky, dayF); scene.fog.color.copy(scene.background);
  if (fogVis) {
    const k = Math.min(1, dt * 6);
    for (let i = 0; i < fogCur.length; i++) { fogCur[i] += ((fogVis[i] ? 1 : 0) - fogCur[i]) * k; fogBytes[i] = fogCur[i] * 255; }
    fogTex.needsUpdate = true;
  }
  if (G) frameGame(G, me, dt);
  else { barBg.count = barFg.count = 0; for (const k in PJ) PJ[k].count = 0; ringMe.visible = ringTgt.visible = ringHover.visible = ringPick.visible = guideMark.visible = false; if (pickLay) pickLay.visible = false; aim = null; if (aimM) drawAim(now); for (const r of heroRings.concat(towerRings, ...recallRings, auraDiscs)) r.visible = false; for (const k in POOL) for (const m of POOL[k]) m.visible = false; for (const l of labelPool) l.style.display = 'none'; }
  stepParts(PA, dt); stepParts(PN, dt);
  cullNature();
  layRings(); stepRipples(dt);
  renderer.render(scene, camera);
}

function frameGame(G, me, dt) {
  const ids = new Set();
  let bi = 0;
  const bar = (x, y, z, w, f, col, hh) => {
    if (bi >= BARMAX - 1) return;
    _q.copy(camera.quaternion);
    _m.compose(_p.set(x, y, z), _q, _s.set(w + 1.5, (hh || 4) + 1.5, 1)); barBg.setMatrixAt(bi, _m);
    _m.compose(_p.set(x - (w * (1 - f)) / 2, y, z), _q, _s.set(Math.max(0.01, w * f), hh || 4, 1)); barFg.setMatrixAt(bi, _m); barFg.setColorAt(bi, _c.set(col));
    bi++;
  };
  // merchant
  const mh = H(G.merch.x, G.merch.y);
  if (merchRig.root.position.distanceTo(_v.set(G.merch.x, mh, G.merch.y)) > 5) { emit(G.merch.x, mh + 10, G.merch.y, 30, {add: 1, col: ['#c9a0ff', '#fff1c9'], up: 50, spread: 60, life: 1.2, size: 10}); }
  merchRig.root.position.set(G.merch.x, mh, G.merch.y);
  animBiped(merchRig.man, {walk: 0, mv: 0, atk: -1, cast: (now % 6) < 1.2 ? (now % 6) / 1.2 : -1, seed: 1});
  animMount(merchRig.donkey, {walk: 0, mv: 0, atk: -1, seed: 2});
  merchRig.donkey.body.rotation.z = Math.sin(now * 0.7) * 0.03;

  let hr = 0;
  for (const e of G.ents) {
    ids.add(e.id);
    let v = views.get(e.id);
    if (!v) { v = makeView(e); views.set(e.id, v); }
    const R = v.rig;
    const gh = H(e.x, e.y);
    if (R.bld) {
      if (e.dead && !v.wasDead) {
        v.wasDead = true; R.whole.visible = false; R.rubble.visible = true;
        emit(e.x, gh + 20, e.y, 70, {col: ['#8a8274', '#6f6a62', '#a89d88'], up: 60, spread: 90, life: 2, size: 34, grow: 1.5, jit: 60});
        emit(e.x, gh + 20, e.y, 40, {add: 1, col: ['#ff9a40', '#ffd36b'], up: 90, spread: 50, life: 1.4, size: 12, grav: 60, jit: 50});
        sfx('crumble', e.x, e.y, 1.2);
      }
      if (!e.dead) {
        if (e.hp < v.hp - 1 && Math.random() < 0.35) emit(e.x + (Math.random() - 0.5) * 40, gh + 20 + Math.random() * 30, e.y + (Math.random() - 0.5) * 40, 2, {col: '#a89d88', up: 20, spread: 20, life: 0.8, size: 14});
        if (e.hp < e.mhp * 0.5 && Math.random() < dt * 6) emit(e.x + (Math.random() - 0.5) * 50, gh + R.top * 0.5, e.y + (Math.random() - 0.5) * 50, 1, {col: '#3a3532', up: 40, spread: 8, life: 2.5, size: 22, grow: 2});
        if (e.atkT !== undefined && e.atkT !== v.atkT) { v.atkT = e.atkT; }
        bar(e.x, gh + R.top + 12, e.y, e.kind === 'castle' ? 140 : 70, e.hp / e.mhp, e.team !== myTeam ? '#e0566c' : '#f2c14e', e.kind === 'castle' ? 7 : 5);
      }
      v.hp = e.hp;
      continue;
    }
    // heroes: recall, death & respawn
    if (e.kind === 'hero') {
      recallSound(e, v, G);
      if (e.dead && !v.wasDead) { v.wasDead = true; v.deadAt = now; sfx('die', e.x, e.y, 1.3); emit(e.x, gh + 10, e.y, 14, {col: '#8a7a5a', up: 30, spread: 40, life: 1, size: 16, grow: 1}); }
      if (!e.dead && v.wasDead) { v.wasDead = false; if (e.id === meIdNow) sfx('reborn', undefined, undefined, 1, true); else if (e.team === myTeam) sfx('reborn', e.x, e.y, 0.5); v.thud = 0; R.inner.rotation.set(0, 0, 0); R.inner.position.set(0, 0, 0); R.root.visible = true; v.lx = e.x; v.ly = e.y; emit(e.x, gh + 5, e.y, 30, {add: 1, col: [TEAMC[e.team], '#fff1c9'], up: 70, spread: 30, life: 1.2, size: 10}); }
      if (e.dead) { dying(v, now - v.deadAt); continue; }
    }
    const hid = isHidden(e);
    R.root.visible = !hid;
    // units in the fog or well outside the picture leave the scene: no animation, no matrices, no draw calls
    _v.set(e.x, gh + 15, e.y).project(camera);
    const off = hid || Math.abs(_v.x) > 1.3 || Math.abs(_v.y) > 1.45 || _v.z > 1;
    if (off === !!R.root.parent) { if (off) scene.remove(R.root); else scene.add(R.root); }
    // movement & facing
    const dx = e.x - v.lx, dy = e.y - v.ly, d = Math.hypot(dx, dy); v.lx = e.x; v.ly = e.y;
    const spd = dt > 0 ? d / dt : 0;
    v.mv += ((spd > 12 && d < 60 ? 1 : 0) - v.mv) * Math.min(1, dt * 10);
    if (e.kind === 'hero') { v.sc0 = v.sc0 || R.root.scale.x; v.big = (v.big || 1) + ((e.titT > G.t ? 1.4 : 1) - (v.big || 1)) * Math.min(1, dt * 4); R.root.scale.setScalar(v.sc0 * v.big); }   // Titan's Hour
    const sc = R.root.scale.x || 1;
    v.walk += d * (R.run ? RUN_STEP / (R.legK || 1) / R.reach : 0.13) / sc; v.roll += d;
    let ty = v.yaw;
    if (d > 0.6 && d < 60) ty = -Math.atan2(dy, dx); else if (e.fa !== undefined && (G.t - (e.atkT ?? -9) < 1 || e.castT !== undefined && G.t - e.castT < 0.6)) ty = -e.fa;
    v.yaw = lerpAngle(v.yaw, ty, Math.min(1, dt * 12));
    R.root.position.set(e.x, gh, e.y); R.root.rotation.y = v.yaw;
    // attack / cast / hit
    const isRanged = e.rng > 150;
    if (e.atkT !== undefined && e.atkT !== v.atkT) { v.atkT = e.atkT; v.snd = e.atkT > 0 ? 1 : 0; if (v.snd) v.n = (v.n || 0) + 1; }
    // the whoosh as the arm comes down, the bowstring at the moment the shot leaves
    if (v.snd && G.t - e.atkT >= (e.wuT || 0) * (isRanged ? 1 : 0.55) && (!isRanged || !e.wu)) {
      v.snd = 0;
      if (isRanged) sfx(e.siege ? 'boom' : e.kind === 'hero' && (e.hid === 'oriel' || e.hid === 'pell' || e.hid === 'brenna') || e.role === 'healer' || e.role === 'magic' || e.role === 'ranged' && e.team === 1 ? 'bolt' : 'arrow', e.x, e.y, e.id === meIdNow ? 1 : 0.5, e.id === meIdNow);
      else if (e.id === meIdNow) sfx('swing', e.x, e.y, 1, true);
    }
    if (e.castT !== undefined && e.castT !== v.castT) {
      v.castT = e.castT; sfx(CAST_SND[e.castS] || 'cast', e.x, e.y, e.id === meIdNow ? 1.5 : 0.8, e.id === meIdNow);
      emit(e.x, gh + 30, e.y, 22, {add: 1, col: e.team ? ['#ff8f8f', '#ffd0d0'] : ['#ffe28a', '#fff6d0'], up: 50, spread: 35, life: 0.9, size: 10});
    }
    if (e.hp < v.hp - 0.5) {
      v.kb = 1;
      const top = R.top * sc + (R.fly || 0);
      emit(e.x, gh + top * 0.55, e.y, 3, {add: 1, col: ['#fff1c9', '#ffd36b'], up: 30, spread: 45, life: 0.3, size: 6});
      if (Math.random() < 0.5) emit(e.x, gh + top * 0.5, e.y, 2, {col: e.team ? '#6a8a3a' : '#9a2a2a', up: 20, spread: 30, life: 0.5, size: 5, grav: 80});
      const src = e.lastHurtBy;
      sfx(Math.random() < 0.3 ? 'clang' : 'hit', e.x, e.y, 0.5);
    }
    v.hp = e.hp;
    v.kb = Math.max(0, v.kb - dt * 6);
    R.inner.position.x = -v.kb * 2.5;
    const pa = e.atkT !== undefined ? attackAt(R, e, G.t) : -1;
    const pc = e.castT !== undefined ? (G.t - e.castT) / 0.6 : 9;
    if (off) continue;
    if (!R.fly) wade(e, v, sc, gh, now, dt);
    R.anim(R, {walk: v.walk, mv: e.stunT > 0 ? 0 : v.mv, atk: pa, cast: pc >= 0 && pc < 1 ? pc : -1, seed: v.seed, roll: v.roll, n: v.n});
    if (e.stunT > 0 && Math.random() < dt * 8) emit(e.x, gh + R.top * sc + 8, e.y, 1, {add: 1, col: '#ffe680', up: 5, spread: 25, life: 0.5, size: 6});
    if (e.slowT > 0 && Math.random() < dt * 5) emit(e.x, gh + 6, e.y, 1, {add: 1, col: '#bfe6ff', up: 12, spread: 15, life: 0.8, size: 7});
    // bars
    const top = R.top * sc + (R.fly || 0) + 8;
    if (e.kind === 'hero') {
      bar(e.x, gh + top + 6, e.y, 46, e.hp / e.mhp, e.team !== myTeam ? '#e0566c' : '#f2c14e', 5);
      bar(e.x, gh + top, e.y, 46, e.mp / e.mmp, '#5a8fd8', 3);
      if (hr < heroRings.length) { const r = heroRings[hr++]; r.visible = true; r.position.set(e.x, gh + 1.5, e.y); r.material.color.set(e.id === meId() ? 0xfff1c9 : e.team !== myTeam ? 0xff5a6a : 0x9fd06a); r.scale.setScalar(e.id === meId() ? 0.001 : 1); }
    } else {
      // a summon has a second, pale bar: the time it has left, orange for the last few seconds
      const left = e.kind === 'summon' && e.life ? cl((e.until - G.t) / e.life, 0, 1) : -1, bw = left < 0 ? e.r * 2.6 : Math.max(28, e.r * 2.6);
      if (left >= 0) bar(e.x, gh + top, e.y, bw, left, e.until - G.t < 4 ? '#ff9a3c' : '#f4ead0', 2.5);
      bar(e.x, gh + top + (left < 0 ? 0 : 5.5), e.y, bw, e.hp / e.mhp, e.hp > e.mhp * 0.6 ? (e.team > 1 ? '#e0a24a' : e.team !== myTeam ? '#e0566c' : '#5fd35f') : e.hp > e.mhp * 0.3 ? '#e8d24a' : '#e0443a', 3);
    }
  }
  for (let i = hr; i < heroRings.length; i++) heroRings[i].visible = false;
  // vanished units -> ghosts
  for (const [id, v] of views) if (!ids.has(id)) { views.delete(id); v.deadAt = now; ghosts.push(v); if (v.rig.root.visible) deathSound(v.uid, v.lx, v.ly); emit(v.lx, H(v.lx, v.ly) + 8, v.ly, 6, {col: '#8a7a5a', up: 20, spread: 30, life: 0.8, size: 14, grow: 1}); }
  for (let i = ghosts.length - 1; i >= 0; i--) { const v = ghosts[i]; if (!dying(v, now - v.deadAt)) { scene.remove(v.rig.root); freeRig(v.rig); ghosts.splice(i, 1); } }
  barBg.count = barFg.count = bi; barBg.instanceMatrix.needsUpdate = barFg.instanceMatrix.needsUpdate = true; if (barFg.instanceColor) barFg.instanceColor.needsUpdate = true;
  // rings: me, target, hover
  if (me && !me.dead) {
    const gh = H(me.x, me.y); ringMe.visible = true; ringMe.position.set(me.x, gh + 1.8, me.y); ringMe.rotation.z = now * 0.8;
    const t = me.ord && me.ord.t === 'atk' && G.ents.find(e => e.id === me.ord.id && !e.dead);
    ringTgt.visible = !!t; if (t) { const s = t.kind === 'castle' ? 3.6 : t.kind === 'hero' ? 1.2 : (t.r || 12) / 12 + (['tower', 'barracks'].includes(t.kind) ? 0.8 : 0); ringTgt.position.set(t.x, H(t.x, t.y) + 2, t.y); ringTgt.scale.setScalar(s * (1 + Math.sin(now * 8) * 0.06)); }
  } else { ringMe.visible = false; ringTgt.visible = false; }
  // the selected unit: green circle for yours, yellow for allies, red for enemies (the hero's own circle turns green when it is selected)
  ringMe.material.color.set(heroSel ? 0x52e052 : 0xfff1c9);
  const ps = pickId && G.ents.find(e => e.id === pickId && !e.dead);
  ringPick.visible = !!ps && !isHidden(ps);
  if (ringPick.visible) { const s = ringScale(ps); ringPick.position.set(ps.x, H(ps.x, ps.y) + 2.4, ps.y); ringPick.scale.setScalar(s); ringPick.material.color.set(ps.team === myTeam ? 0x52e052 : ps.team > 1 ? 0xf0d040 : 0xff4a3a); }
  // under a building the circle follows the slope, or the hill would swallow half of it
  if (!pickLay) pickLay = aimGrid(1, 72, null, 0.95);
  pickLay.visible = false;
  if (ringPick.visible && ['tower', 'castle', 'barracks'].includes(ps.kind)) { const s = ringScale(ps); ringPick.visible = false; pickLay.lay((u, v) => { const r = s * (27 + 3.5 * u), g = v * PI * 2; return [ps.x + Math.cos(g) * r, ps.y + Math.sin(g) * r]; }); pickLay.material.color.copy(ringPick.material.color); }
  drawAim(now);
  guideMark.visible = !!guideAt; if (guideAt) { guideMark.position.set(guideAt.x, H(guideAt.x, guideAt.y) + 105 + 10 * Math.sin(now * 4), guideAt.y); guideMark.rotation.y = now * 1.5; }
  // an enemy tower that has picked your hero as its target shows how far it shoots, so you see the way out
  let tr = 0;
  // and any tower or castle you click shows it too: gold for your side, red for the enemy
  if (ps && (ps.kind === 'tower' || ps.kind === 'castle') && !isHidden(ps)) {
    const r = towerRings[tr++], own = ps.team === myTeam; r.visible = true; r.position.set(ps.x, H(ps.x, ps.y) + 1.5, ps.y); r.scale.setScalar(ps.rng + ps.r + 16);
    r.material.color.set(own ? 0xffd447 : 0xff4a3a); r.material.opacity = own ? 0.6 : 0.75;
  }
  if (me && !me.dead) for (const e of G.ents) {
    if (tr >= towerRings.length) break;
    if ((e.kind !== 'tower' && e.kind !== 'castle') || e.dead || e.team === myTeam || e.tgt !== me.id || (tr && ps && e.id === ps.id)) continue;
    const reach = e.rng + e.r + (me.r || 16);
    const r = towerRings[tr++]; r.visible = true; r.position.set(e.x, H(e.x, e.y) + 1.5, e.y); r.scale.setScalar(reach);
    r.material.color.set(0xff4a3a); r.material.opacity = 0.7 + 0.15 * Math.sin(now * 6);
  }
  for (let i = tr; i < towerRings.length; i++) towerRings[i].visible = false;
  // recalling heroes: a pale blue circle at their feet that closes in as the recall completes
  let rr = 0;
  for (const e of G.ents) {
    if (rr >= recallRings.length) break;
    if (e.kind !== 'hero' || e.dead || !e.recall || isHidden(e)) continue;
    const p = cl(1 - (e.recall - G.t) / 3, 0, 1), [a, b] = recallRings[rr++], gh = H(e.x, e.y) + 2.6;
    a.visible = b.visible = true;
    a.position.set(e.x, gh, e.y); a.scale.setScalar(54 - 26 * p); a.rotation.z = now * 2; a.material.opacity = 0.35 + 0.3 * Math.sin(now * 9) ** 2;
    b.position.set(e.x, gh + 0.2, e.y); b.scale.setScalar(70 - 50 * p); b.material.opacity = 0.5 + 0.4 * p;
    if (Math.random() < 0.5) emit(e.x + (Math.random() - 0.5) * 40, gh + 4, e.y + (Math.random() - 0.5) * 40, 1, {col: '#bfe6ff', up: 60, spread: 6, life: 0.7, size: 6, grow: 0.5});
  }
  for (let i = rr; i < recallRings.length; i++) recallRings[i][0].visible = recallRings[i][1].visible = false;
  // auras: a turning rune circle under whoever carries one, and a few sparks on the units it strengthens
  let ad = 0;
  for (const e of G.ents) {
    if (e.dead || isHidden(e)) continue;
    const kinds = e.kind === 'hero' ? (e.auraK ? e.auraK.split(' ') : []) : e.aura ? ['drums'] : e.kind === 'castle' && G.wind && G.wind[e.team] ? ['wind'] : [];
    kinds.forEach((k, j) => {
      if (ad >= auraDiscs.length) return;
      const m = auraDiscs[ad++], r = (e.kind === 'hero' ? 62 : e.kind === 'castle' ? 170 : 44) + j * 14;
      m.visible = true; m.position.set(e.x, H(e.x, e.y) + 2 + j * 0.3, e.y); m.scale.set(r * 2, r * 2, 1); m.rotation.z = now * (j ? -0.5 : 0.6);
      m.material.color.setHex(AURA_COL[k] || 0xffffff); m.material.opacity = e.kind === 'castle' ? 0.24 + 0.05 * Math.sin(now * 1.5) : 0.8 + 0.15 * Math.sin(now * 3 + e.id);   // the castle's is always there, so it stays in the background
    });
    if ((e.auraDmg || e.auraAr || e.auraReg) && e.kind !== 'tower' && e.kind !== 'castle' && e.kind !== 'barracks' && Math.random() < 0.04) {
      const col = e.auraReg ? '#ffe07a' : e.auraAr ? '#9fe07a' : '#ffa060';
      emit(e.x + (Math.random() - 0.5) * 16, H(e.x, e.y) + 6, e.y + (Math.random() - 0.5) * 16, 1, {col, up: 34, spread: 4, life: 0.8, size: 5, grow: 0.4});
    }
  }
  for (let i = ad; i < auraDiscs.length; i++) auraDiscs[i].visible = false;
  const hv = hoverId && G.ents.find(e => e.id === hoverId && !e.dead);
  ringHover.visible = !!hv; if (hv) { const s = hv.kind === 'castle' ? 3.6 : hv.kind === 'hero' ? 1.2 : (hv.r || 12) / 12 + (['tower', 'barracks'].includes(hv.kind) ? 0.8 : 0); ringHover.position.set(hv.x, H(hv.x, hv.y) + 2.2, hv.y); ringHover.scale.setScalar(s); }
  // wave horn
  if (G.wave !== lastWave) { lastWave = G.wave; sfx('horn'); }
  if (me) { if (me.gold > lastMeGold + 0.5 && me.gold - lastMeGold < 400) {} lastMeGold = me.gold; }
  drawProjectiles(G);
  drawFx(G);
  drawLabels(G, me);
}
let meIdNow = 0; const meId = () => meIdNow;
// Falling in battle: the knees give way and the body drops on its back, its face or its side; beasts roll over, flyers tumble out of the sky,
// carts break down and plants wilt. The fallen lie still for a moment, then sink into the ground.
const FALL_T = 3.2;   // seconds from the last blow until the body is gone
let fellAt = null, peekAt = null;   // peekAt: a finger on the minimap looks there
function dying(v, d) {
  const R = v.rig, I = R.inner, END = FALL_T, rest = 1.5;
  if (d > END) { R.root.visible = false; return false; }
  const side = v.seed > 4.5 ? 1 : -1, way = Math.floor(v.seed * 10) % 3, bip = R.anim === animBiped, heavy = !R.hero && R.top >= 28;
  const a = bip ? (heavy ? 0.3 : 0.16) : 0.08, b = bip ? (heavy ? 1.0 : 0.6) : R.fly ? 0.65 : 0.7;
  if (!v.thud && d >= b) { v.thud = 1; const P0 = R.root.position; if (R.root.visible && R.root.parent) emit(P0.x, P0.y + 4, P0.z, heavy ? 14 : 5, {col: '#9a8a6a', up: 16, spread: heavy ? 60 : 35, life: 0.7, size: heavy ? 18 : 11, grow: 1, jit: heavy ? 40 : 20}); }
  const sink = Math.max(0, d - 2.1) / (END - 2.1) * (R.top * 0.5 + 6);
  if (d < rest || v.lie === undefined) {
    const t = cl((d - a) / (b - a), 0, 1), f = t * t - (t >= 1 ? 0.07 * Math.sin(PI * cl((d - b) / 0.24, 0, 1)) : 0), k = ease(cl(d / (a + 0.18), 0, 1));   // f: how far it has fallen, with a small bounce; k: how far the knees gave way
    R.anim(R, {walk: v.walk, mv: 0, atk: -1, cast: -1, seed: v.seed, roll: v.roll || 0});
    let up = 0;
    if (bip) {
      const bend = k * (1 - 0.6 * f), fling = ease(cl(d / 0.4, 0, 1));
      if (R.legL) { R.legL.rotation.z += 0.95 * bend; R.legR.rotation.z += 0.5 * bend; if (R.shinL) { R.shinL.rotation.z -= 1.6 * bend; R.shinR.rotation.z -= 1.2 * bend; R.legL.rotation.x += 0.25 * f; R.legR.rotation.x -= 0.3 * f; } }
      R.hips.position.y -= (R.legL ? 2.9 : 1.2) * bend;
      R.torso.rotation.z = R.torso.rotation.z * (1 - 0.8 * f) + (way === 1 ? -0.3 : 0.22) * k * (1 - f); R.torso.rotation.y += 0.3 * side * k;
      R.armL.rotation.x += 0.75 * fling; R.armR.rotation.x -= 0.6 * fling; R.armL.rotation.z += (way === 1 ? 1.9 : 1.2) * fling; R.armR.rotation.z += (way === 1 ? 1.5 : 0.7) * fling;
      if (R.head) R.head.rotation.z += (way === 1 ? -0.3 : 0.35) * k * (1 - 0.6 * f);
      I.rotation.set(way === 2 ? side * 1.45 * f : 0, way === 2 ? side * 0.5 * f : 0.25 * side * f, way === 0 ? 1.48 * f : way === 1 ? -1.45 * f : 0); up = (heavy ? 6 : way === 0 ? 2.8 : 4) * f;
    } else if (R.anim === animFlyer) {
      const g = cl(d / b, 0, 1); I.rotation.y = side * 2.6 * g; R.body.rotation.z = -0.9 * Math.sin(PI * 0.8 * g); R.body.rotation.x = side * 0.5 * f;
      R.wL.rotation.x = 1.1 * (1 - f) - 0.12; R.wR.rotation.x = -1.1 * (1 - f) + 0.12; if (R.tips) R.tips[0].rotation.x = R.tips[1].rotation.x = 0;
      I.position.y = 0; up = R.fly * (1 - g * g) + 4 * g;
    } else if (R.anim === animMount || R.anim === animBeast) {
      R.body.rotation.z = -0.28 * k * (1 - f); R.legs.forEach((l, i) => l.rotation.z += (i < 2 ? 0.5 : -0.35) * k); if (R.knees) R.knees.forEach(n => n.rotation.z -= 0.7 * k);
      if (R.necks) R.necks.forEach(n => n.rotation.z -= 0.8 * f); if (R.wings) { R.wings[0].rotation.x += 0.6 * f; R.wings[1].rotation.x -= 0.6 * f; }
      if (R.rider) { const r = R.rider.root, y0 = r.userData.y0 ?? (r.userData.y0 = r.position.y); r.position.y = y0 + 5 * f; r.rotation.z = 0.5 * f; R.rider.armL.rotation.z += 1.8 * k; R.rider.armR.rotation.z += 1.2 * k; }
      I.rotation.x = side * 1.4 * f; up = (R.anim === animBeast ? 8 : 5) * f;
    } else if (R.anim === animSiege) {
      R.cart.rotation.set(side * 0.2 * f, 0, -0.16 * f); R.gun.rotation.z = -0.3 * f; R.wheels.forEach((w, i) => w.rotation.x = (i % 2 ? 1 : -1) * 0.45 * f); up = -2.5 * f;
      if (R.crew) { R.crew.root.rotation.z = 1.48 * f; R.crew.armL.rotation.z += 1.4 * k; R.crew.armR.rotation.z += k; }
    } else if (R.key === 'wisp') R.base.scale.setScalar(Math.max(0.01, 1 - 1.05 * cl(d / 0.5, 0, 1)));
    else if (R.key === 'turret') { I.rotation.x = side * 1.35 * f; up = 3 * f; }
    else if (R.anim === animPlant) { R.base.scale.set(1 + 0.25 * f, 1 - 0.6 * f, 1 + 0.25 * f); R.head.rotation.z -= 1.1 * f; R.jaw.rotation.z = -0.5 * f; }
    v.lie = up;
  }
  I.position.y = v.lie - sink;
  return true;
}

function drawProjectiles(G) {
  const n = {arrow: 0, orb: 0, rock: 0, streak: 0};
  const put = (k, x, y, z, yaw, pitch, s, col, w) => {
    const m = PJ[k]; if (n[k] >= m.instanceMatrix.count) return;   // not m.count: that is only how many were drawn last time
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, pitch, 'YXZ')), _s.set(s, w || s, w || s)); m.setMatrixAt(n[k], _m);
    m.setColorAt(n[k], _c.set(col || '#ffffff')); n[k]++;
  };
  for (const p of G.proj) {
    if (p.lance) {
      const y = H(p.x, p.y) + 22, yaw = -Math.atan2(p.vy, p.vx);
      put('orb', p.x, y, p.y, 0, 0, 9, '#ffb347');
      if (p.hit && p.hit.length > (lanceHits.get(p.hit) || 0)) { lanceHits.set(p.hit, p.hit.length); sfx('burn', p.x, p.y, 0.9); }
      for (let i = 0; i < 3; i++) emit(p.x - p.vx * 0.01 * i, y, p.y - p.vy * 0.01 * i, 1, {add: 1, col: ['#ff7a2a', '#ffd36b'], up: 15, spread: 20, life: 0.5, size: 18});
      continue;
    }
    const t = lastG.ents.find(e => e.id === p.tid);
    if (!t) continue;
    const src = views.get(p.sid);
    const ox = p.ox ?? p.x, oy = p.oy ?? p.y, tot = Math.hypot(t.x - ox, t.y - oy) || 1, rem = Math.hypot(t.x - p.x, t.y - p.y);
    const f = cl(1 - rem / tot, 0, 1);
    const tv = views.get(t.id), tTop = tv ? tv.rig.top * (tv.rig.root.scale.x || 1) * 0.55 + (tv.rig.fly || 0) : 15;
    const h0 = p.kind === 'tower' ? 70 : p.kind === 'castle' ? 95 : p.fly || p.role === 'flyer' ? 55 : 20;
    // everything thrown or shot flies in an arc, and points along it
    const magic0 = p.role === 'healer' || p.role === 'magic' || (p.role === 'ranged' && p.team === 1), big = p.siege || p.spell, tow = p.kind === 'tower' || p.kind === 'castle';
    const arc = big ? Math.min(160, tot * 0.35) : tow ? Math.min(40, tot * 0.1) : magic0 ? Math.min(36, tot * 0.13) : Math.min(75, tot * 0.23);
    const y = H(p.x, p.y) + h0 + (tTop - h0) * f + Math.sin(PI * f) * arc, pitch = Math.atan2(tTop - h0 + Math.cos(PI * f) * PI * arc, tot);
    const yaw = -Math.atan2(t.y - p.y, t.x - p.x), mine = p.sid === meIdNow, side = mine ? '#ffc400' : p.team ? '#ff2e1a' : '#1e86ff';
    const streak = (len, w, col) => put('streak', p.x, y, p.y, yaw, pitch, Math.min(len, Math.hypot(p.x - ox, p.y - oy)) + 1, col, w);
    if (p.siege || p.spell) {
      put('rock', p.x, y, p.y, now * 5, now * 3, p.team ? 6 : 5.4, p.team ? '#6b4a33' : '#2e2e33'); streak(90, 18, side);
      if (Math.random() < 0.4) emit(p.x, y, p.y, 1, {col: '#9a948a', up: 2, spread: 2, life: 0.6, size: 9, grow: 1});
      if (rem < 25) { emit(t.x, H(t.x, t.y) + 10, t.y, 16, {add: 1, col: ['#ff9a40', '#ffd36b'], up: 50, spread: 60, life: 0.5, size: 14}); sfx(p.spell ? 'rock' : 'boom', t.x, t.y, 0.7); }
    } else if (p.kind === 'tower' || p.kind === 'castle') {
      put('orb', p.x, y, p.y, 0, 0, 6, p.team ? '#ff6a7a' : '#ffe28a'); streak(110, 20, side);
      emit(p.x, y, p.y, 1, {add: 1, col: p.team ? '#ff6a7a' : '#ffe28a', up: 0, spread: 3, life: 0.35, size: 14});
    } else {
      const hid = src && lastG.ents.find(e => e.id === p.sid);
      if (hid && hid.kind === 'hero' && hid.hid === 'brenna') {   // a tongue of fire
        const fl = 1 + 0.18 * Math.sin(now * 38), k = mine ? 1.15 : 1, c = Math.cos(yaw), sn = Math.sin(yaw);
        put('orb', p.x - c * 3, y, p.y + sn * 3, yaw, pitch, 9 * k * fl, '#ff5a12', 3.2 * k); put('orb', p.x + c * 2, y, p.y - sn * 2, yaw, pitch, 6 * k, '#ff9a2a', 3.9 * k); put('orb', p.x + c * 5, y + 0.4, p.y - sn * 5, yaw, pitch, 4.2 * k, '#fff0a0', 3.4 * k); streak(mine ? 80 : 56, mine ? 20 : 14, side);
        emit(p.x, y, p.y, 2, {add: 1, col: ['#ff6a1a', '#ff9a30'], up: 26, spread: 16, life: 0.35, size: 20}); emit(p.x - c * 8, y, p.y + sn * 8, 1, {col: ['#e8501a', '#ff8a2a'], up: 30, spread: 14, life: 0.45, size: 8});
        if (rem < 26) { emit(t.x, H(t.x, t.y) + tTop, t.y, 4, {add: 1, col: ['#ff8a2a', '#ffd36b'], up: 45, spread: 35, life: 0.45, size: 12}); sfx('bolthit', t.x, t.y, mine ? 1 : 0.45, mine); }
        continue;
      }
      const magic = (hid && hid.kind === 'hero' && (hid.hid === 'oriel' || hid.hid === 'pell')) || p.role === 'healer' || p.role === 'magic';
      if (magic) { const col = hid && hid.hid === 'pell' ? '#b8ff8a' : p.role === 'magic' ? (p.team ? '#c8ff6a' : '#9fd8ff') : p.team ? '#d9a0ff' : '#fff1a0'; put('orb', p.x, y, p.y, 0, 0, mine ? 7 : 5.4, col); streak(mine ? 95 : 62, mine ? 20 : 14, side); emit(p.x, y, p.y, 1, {add: 1, col, up: 0, spread: 3, life: 0.3, size: 9}); if (rem < 26) sfx('bolthit', t.x, t.y, mine ? 1 : 0.45, mine); }
      else if (p.role === 'ranged' && p.team === 1) { put('orb', p.x, y, p.y, 0, 0, 4.8, '#c4f07a'); streak(58, 13, side); emit(p.x, y, p.y, 1, {add: 1, col: '#9bd06a', up: 0, spread: 2, life: 0.25, size: 6}); }
      else if (p.role === 'ranged') { put('rock', p.x, y, p.y, now * 9, now * 7, 3.6, '#e8e2d6'); streak(56, 12, side); }
      else { put('arrow', p.x, y, p.y, yaw, pitch, mine ? 2.8 : 2.1, '#ffffff'); streak(mine ? 105 : 66, mine ? 20 : 13, side); if (rem < 26) sfx('thunk', t.x, t.y, mine ? 1 : 0.45, mine); }   // the pause between equal sounds keeps one arrow to one thud
    }
  }
  for (const k in PJ) { PJ[k].count = n[k]; PJ[k].instanceMatrix.needsUpdate = true; if (PJ[k].instanceColor) PJ[k].instanceColor.needsUpdate = true; }
}

function drawFx(G) {
  const n = {ring: 0, disc: 0, beam: 0};
  for (const f of G.fx) {
    const p = (G.t - f.t0) / f.life, a = 1 - p, isNew = !seenFx.has(f);
    if (isNew) seenFx.add(f);
    const gh = H(f.x, f.y);
    if (f.k === 'ring') {
      const m = pooled('ring', n.ring++); m.position.set(f.x, gh + 3, f.y); m.scale.setScalar(f.r * (0.35 + 0.65 * ease(p))); m.material.color.set(f.col); m.material.opacity = a * 0.9;
      if (f.fill) { const d = pooled('disc', n.disc++); d.position.set(f.x, gh + 2.5, f.y); d.scale.setScalar(f.r); d.material.color.set(f.col); d.material.opacity = a * 0.35; }
      if (isNew) {
        if (f.fill) { emit(f.x, gh + 10, f.y, 50, {add: 1, col: [f.col, '#ffffff'], up: 80, spread: f.r * 0.9, life: 0.8, size: 16, jit: f.r * 0.6}); emit(f.x, gh + 5, f.y, 20, {col: '#8a7a5a', up: 40, spread: f.r * 0.6, life: 1, size: 24, grow: 1, jit: f.r}); if (!f.q) sfx(LAND_SND[f.sn] || 'boom', f.x, f.y, 0.9); }
        else if (f.col === '#f2c14e') { emit(f.x, gh + 10, f.y, 40, {add: 1, col: ['#f2c14e', '#fff1c9'], up: 90, spread: 30, life: 1.4, size: 10}); if (lastG && lastG.ents.some(e => e.id === meIdNow && Math.hypot(e.x - f.x, e.y - f.y) < 40)) sfx('level'); }
        else if (f.col === '#bff0a0') { emit(f.x, gh + 10, f.y, 40, {add: 1, col: ['#bff0a0', '#ffffff'], up: 60, spread: f.r * 0.5, life: 1.2, size: 10, jit: f.r * 0.5}); if (!f.q) sfx('magic', f.x, f.y); }
        else if (f.col === '#bfe6ff') { emit(f.x, gh + 6, f.y, 50, {add: 1, col: ['#bfe6ff', '#ffffff'], up: 30, spread: f.r, life: 1, size: 12}); if (!f.q) sfx('zap', f.x, f.y); }
        else if (f.col === '#ffb070') {}
        else { emit(f.x, gh + 10, f.y, 30, {add: 1, col: [f.col, '#fff1c9'], up: 40, spread: f.r * 0.8, life: 0.6, size: 12}); if (!f.q) sfx('hit', f.x, f.y, 1); }
      }
    } else if (f.k === 'mark') {
      const d = pooled('disc', n.disc++); d.position.set(f.x, gh + 2.5, f.y); d.scale.setScalar(f.r); d.material.color.set(f.col); d.material.opacity = 0.25 + 0.15 * Math.sin(now * 20);
      const m = pooled('ring', n.ring++); m.position.set(f.x, gh + 3, f.y); m.scale.setScalar(f.r * Math.max(0.05, p)); m.material.color.set(f.col); m.material.opacity = 0.9;
      if (isNew && !f.q) sfx('magic', f.x, f.y);
      if (Math.random() < 0.5) emit(f.x + (Math.random() - 0.5) * f.r, gh + 120, f.y + (Math.random() - 0.5) * f.r, 1, {add: 1, col: f.col === '#6b3f8f' ? '#b07ae0' : '#e8dcc0', up: -160, spread: 5, life: 0.6, size: 12});
    } else if (f.k === 'beam') {
      const m = pooled('beam', n.beam++); const y1 = H(f.x, f.y) + 24, y2 = H(f.x2, f.y2) + 18;
      m.position.set(f.x, y1, f.y); m.lookAt(f.x2, y2, f.y2);
      m.scale.set(2.2 * a + 0.5, 2.2 * a + 0.5, Math.hypot(f.x2 - f.x, f.y2 - f.y, y2 - y1));
      m.material.color.set(f.col); m.material.opacity = a;
      if (isNew) { emit(f.x2, y2, f.y2, 10, {add: 1, col: [f.col, '#ffffff'], up: 30, spread: 40, life: 0.4, size: 10}); if (f.col === '#cfe2ff' && !f.q) sfx('zap', f.x2, f.y2); }
    } else if (f.k === 'click') {
      const m = pooled('ring', n.ring++); m.position.set(f.x, gh + 2, f.y); m.scale.setScalar(6 + p * 16); m.material.color.set(f.col); m.material.opacity = a;
    } else if (f.k === 'text' && isNew) {
      if (f.s && f.s[0] === '+') sfx('coin', f.x, f.y, 0.8);
      else if (f.s && f.s.endsWith('!')) sfx('clang', f.x, f.y, 1);
    }
  }
  for (const k in n) for (let i = n[k]; i < POOL[k].length; i++) POOL[k][i].visible = false;
}

/* ----- HTML labels: hero names + floating text ----- */
const labelPool = [];
function label(i) {
  if (!labelPool[i]) { const d = document.createElement('div'); d.className = 'lbl'; labelsEl.appendChild(d); labelPool[i] = d; }
  labelPool[i].style.display = ''; return labelPool[i];
}
function drawLabels(G, me) {
  let n = 0;
  const r = canvas.getBoundingClientRect(), sr = labelsEl.getBoundingClientRect();
  for (const e of G.ents) {
    if (e.kind !== 'hero' || e.dead || isHidden(e)) continue;
    const v = views.get(e.id); if (!v) continue;
    const s = screenOf(e.x, e.y, v.rig.top * (v.rig.root.scale.y || 1) + 24);
    if (s.z > 1 || s.x < r.left - 50 || s.x > r.right + 50 || s.y < r.top - 30 || s.y > r.bottom + 30) continue;
    const d = label(n++);
    const txt = `${e.name} · ${e.lvl}`; if (d.textContent !== txt) d.textContent = txt;
    d.className = 'lbl ' + (e.team !== myTeam ? 'ten' : 'tal') + (e.id === meIdNow ? ' tme' : '');
    d.style.transform = `translate(${(s.x - sr.left).toFixed(1)}px,${(s.y - sr.top).toFixed(1)}px) translate(-50%,-100%)`;
  }
  for (const f of G.fx) {
    if (f.k !== 'text') continue;
    const p = (G.t - f.t0) / f.life;
    const s = screenOf(f.x, f.y, 40 + p * 30);
    const d = label(n++);
    if (d.textContent !== f.s) d.textContent = f.s;
    d.className = 'lbl ftxt'; d.style.color = f.col; d.style.opacity = String(1 - p);
    d.style.transform = `translate(${(s.x - sr.left).toFixed(1)}px,${(s.y - sr.top).toFixed(1)}px) translate(-50%,-100%) scale(${1 + 0.3 * (1 - p)})`;
  }
  for (let i = n; i < labelPool.length; i++) { labelPool[i].style.display = 'none'; labelPool[i].style.opacity = ''; labelPool[i].style.color = ''; }
}

/* ======================= portraits ======================= */
let pR = null, pScene = null, pCam = null, pRig = null, pKey = '';
function portraitSetup(cv) {
  pR = new T.WebGLRenderer({canvas: cv, antialias: true, alpha: true}); pR.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); pR.setSize(cv.clientWidth || 120, cv.clientHeight || 140, false);
  pScene = new T.Scene();
  pScene.add(new T.HemisphereLight(0xcfe3ff, 0x5a4a2a, 0.8));
  const l = new T.DirectionalLight(0xffe0b0, 0.9); l.position.set(40, 60, 60); pScene.add(l);
  const rim = new T.DirectionalLight(0x9fb8ff, 0.6); rim.position.set(-50, 40, -60); pScene.add(rim);
  pCam = new T.PerspectiveCamera(30, (cv.clientWidth || 120) / (cv.clientHeight || 140), 1, 4000);
}
// buildings, shops, soldiers and creatures in the portrait: d = {k: 'bld' | 'shop' | 'neut' | 'fount' | 'merch' | 'unit', ...}
const figs = new Map();   // built once each
function makeFig(d) {
  const n = [shopGlows.length, fountainGlow.length, flags.length];
  let R, whole, yaw = 0;
  if (d.k === 'unit') { R = unitRig(d.id); yaw = R.foreL ? -0.35 : 0.15; }
  else if (d.k === 'bld') { R = buildingRig(d); whole = R.whole; if (whole.rotation.y) yaw = PI; }
  else if (d.k === 'merch') R = merchant();
  else { R = rig(); R.inner.add(d.k === 'fount' ? fountain(d.team) : shopModel(d.id, d.k === 'shop' ? d.team : undefined)); }
  // smoke, sparks and splashes belong to the world only; the flags are turned here
  const fl = flags.slice(n[2]); shopGlows.length = n[0]; fountainGlow.length = n[1]; flags.length = n[2];
  if (d.k === 'unit') R.anim(R, {walk: 0, mv: 0, atk: -1, cast: -1, seed: 0, roll: 0});
  const b = poseBox(whole || R.root), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3());
  return {R, yaw, fl, c, h: z.y, w: Math.hypot(z.x, z.z) * (d.k === 'unit' ? 0.6 : 0.82)};
}
// faces: heroes, soldiers, creatures and summons have a separate low-polygon head for this place (tools/busts), as the old strategy games did
const BUSTS = 'varka isolde brannoc tamsin oriel nyx brenna odo pell quill pike sling lancer priest storm ward kite bombard golem kestrel drake thornling spitter ram boar strider bat moth hex rot colossus hydra barkling sporecap shagtusk cairn wisp guardian warden clay'.split(' ');
const busts = {}; let bScene = null, bCam = null, bWas = {}, bId = '', bWait = null, bS = null;
function loadBust(id) {
  if (busts[id]) return busts[id].wait || Promise.resolve();
  const b = busts[id] = {}, u = 'assets/models/busts/' + id;
  return b.wait = Promise.all([fetch(AV(u + '.json')).then(r => r.ok ? r.json() : Promise.reject(r.status)), new Promise((ok, no) => new T.TextureLoader().load(AV(u + '.webp'), ok, undefined, no))])
    .then(([M, tex]) => { b.rig = makeBust(M, tex); }).catch(() => { b.none = true; }).then(() => { b.wait = null; });   // without it the figure from the map is shown
}
function makeBust(M, tex) {
  const all = new T.Group(), head = new T.Group(), pv = M.view.pivot, B = {all, head, view: M.view, mor: [], eyes: [], body: [], parts: {}}; head.position.set(pv[0], pv[1], pv[2]); all.add(head); tex.anisotropy = 4;
  const mat = [0, 1].map(c => new T.MeshLambertMaterial({map: tex, side: T.DoubleSide})), bas = [0, 1].map(c => new T.MeshBasicMaterial({map: tex, side: T.DoubleSide, vertexColors: !!c}));
  for (const L of M.layers) {
    const g = new T.BufferGeometry(), at = (a, n) => new T.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', at(L.p, 3)); g.setAttribute('normal', at(L.q, 3)); g.setAttribute('uv', at(L.t, 2)); g.setIndex(L.i); if (L.c) g.setAttribute('color', at(L.c.flatMap(c => [c, c, c]), 3));
    const o = new T.Mesh(g, L.c ? bas[1] : M.basic || /mouth|halo|flame/.test(L.n) ? bas[0] : mat[0]); o.frustumCulled = false;
    if (L.body) { all.add(o); B.body.push(o); } else { o.position.set(-pv[0], -pv[1], -pv[2]); head.add(o); }
    o.userData.at = o.position.clone(); (B.parts[L.n] = B.parts[L.n] || []).push(o);
    if (L.o || L.b) B.mor.push([g, L.p, L.o, L.b]); if (L.eye) B.eyes.push([g, L.t, L.es, L.eye]);
  }
  return B;
}
// what faces.js may use: the time, something that happens now and then, and turning or stretching one part of the head about a point
let bL = null; const bPlace = {}, bV = new T.Vector3(), bP = {t: 0, B: null, k: 1,
  beat(every, lasts, later) { const x = ((this.t + every * 0.6 - (later || 0)) % every + every) % every / lasts; return x < 1 ? Math.sin(x * PI) : 0; },
  turn(part, at, rx, ry, rz, sx, sy, sz, by) {
    const P = this.B.parts, k = this.k; for (const n in P) if (typeof part === 'string' ? n === part : part.test(n)) for (const o of P[n]) {
      o.rotation.set((rx || 0) * k, (ry || 0) * k, (rz || 0) * k); o.scale.set(1 + ((sx || 1) - 1) * k, 1 + ((sy || 1) - 1) * k, 1 + ((sz || 1) - 1) * k); o.userData.own = 1;
      bV.set(...at).multiply(o.scale).applyEuler(o.rotation); o.position.copy(o.userData.at).sub(bV); o.position.x += at[0]; o.position.y += at[1]; o.position.z += at[2]; if (by) o.position.y += by[1] * k;
    }
  }};
function drawBust(cv, id, st) {
  if (!BUSTS.includes(id) || !window.FACES) return false;
  const b = busts[id]; if (!b) loadBust(id);
  if (!bWait) bWait = loadBust(id).then(async () => { for (const k of BUSTS) await loadBust(k); });   // the others one after the other, so a click shows them at once
  const B = busts[id].rig; if (!B) { if (busts[id].none) return false; pR.clear(); return true; }   // an empty frame for the moment it takes to load
  const F = FACES.MOVE[id], L = FACES.MOOD[id], calm = F.calm || [1.7, 1], see = F.look || [1, 1, 1];
  if (!bScene) { bScene = new T.Scene(); bL = [new T.AmbientLight(0xffffff, 0.72), new T.DirectionalLight(0xffffff, 0.56), new T.DirectionalLight(0xffffff, 0.75)]; for (const l of bL) bScene.add(l); bCam = new T.PerspectiveCamera(30, pCam.aspect, 0.1, 40); }
  if (bId !== id) {
    if (bId) bScene.remove(busts[bId].rig.all); bScene.add(B.all); bId = id; const old = bWas[id]; bS = bWas[id] = old && now - old.t < 0.5 ? old : {x: 0, y: 0, tx: 0, ty: 0, next: now + 1.5, blink: now + 2, open: 0, t: now, low: 0, from: now - 1};
    bL[0].color.setHex(L.amb); bL[1].color.setHex(L.key); bL[1].position.set(...L.at); bL[2].color.setHex(L.rim); bL[2].position.set(...L.rimAt);
    if (!bPlace[L.place]) { const t = bPlace[L.place] = new T.CanvasTexture(FACES.paint(L.place)); t.generateMipmaps = false; t.minFilter = T.LinearFilter; } bScene.background = bPlace[L.place];
  }
  const S = bS, dt = Math.min(0.1, Math.max(0, now - S.t)), k = 1 - Math.exp(-dt * 3.2 * see[2]); S.t = now;
  // the mouth follows the hero's own voice; otherwise everybody has habits of their own (faces.js), which stop with death
  const said = st.talk !== undefined ? st.talk : window.VOICE && VOICE.mouth ? VOICE.mouth(id) : 0; S.open += (said - S.open) * (1 - Math.exp(-dt * 34)); S.low += ((st.dead ? 1 : 0) - S.low) * (1 - Math.exp(-dt * 3.2)); const live = 1 - S.low, own = live * (1 - Math.min(1, S.open * 3));
  bP.t = now - S.from; bP.B = B; bP.k = live; const h = F.idle && F.idle(bP) || {}, mouth = Math.max(S.open, (h.open || 0) * own); bL[2].intensity = 0.75 * (h.glow || 1);
  if (now > S.next) { const rest = Math.random() < 0.45 || said > 0; S.tx = rest ? 0 : (-0.24 + Math.random() * 0.54) * see[0]; S.ty = rest ? 0 : (Math.random() - 0.5) * 0.13 * see[0]; S.next = now + (1.6 + Math.random() * 3.6) * see[1]; }
  S.x += (S.tx - S.x) * k; S.y += (S.ty - S.y) * k; if (now > S.blink + 0.24) S.blink = now + (F.blink || 4) * (0.5 + Math.random());
  const shut = Math.max(S.low, now > S.blink ? Math.sin(Math.min(1, (now - S.blink) / 0.22) * PI) : 0), br = Math.sin(now * calm[0]) * calm[1] * live, pv = B.view.pivot, yaw = S.x * live, lk = B.view.look || [0.03, 0.012];
  B.head.rotation.set(S.y + br * 0.008 + S.low * 0.22 + (h.nod || 0) * live, yaw, -yaw * 0.1 + (h.roll || 0) * live); B.head.position.y = pv[1] + br * 0.012 + (h.dy || 0) * live; for (const o of B.body) if (!o.userData.own) o.scale.set(1 + br * 0.006, 1 + br * 0.004, 1 + br * 0.012);
  const ex = lk[0] + Math.max(-0.045, Math.min(0.045, (S.tx - S.x) * 0.12));   // the eyes go first, the head follows
  for (const [g, t, s, side] of B.eyes) { const a = g.attributes.uv.array, dx = -(ex + (side > 0 ? -0.008 : 0.012)) / 0.5 * s[0], dy = -lk[1] / 0.5 * s[1]; for (let i = 0; i < a.length; i += 2) { a[i] = t[i] + dx; a[i + 1] = t[i + 1] + dy; } g.attributes.uv.needsUpdate = true; }
  for (const [g, p, o, l] of B.mor) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) a[i] = p[i] + (o ? o[i] * mouth : 0) + (l ? l[i] * shut : 0); g.attributes.position.needsUpdate = true; }
  const c = B.view.cam, a = B.view.aim; bCam.fov = B.view.fov; bCam.updateProjectionMatrix(); bCam.position.set(c[0], c[1], c[2]); bCam.lookAt(a[0], a[1], a[2]);
  noFog(() => pR.render(bScene, bCam)); return true;
}
function hudFigure(cv, d, st) {
  if (!started) return;
  if (!pR) portraitSetup(cv);
  if (d.k === 'unit' && drawBust(cv, d.id, st)) return;
  const key = [d.k, d.id || d.kind + (d.bk || ''), d.team].join();
  let f = figs.get(key); if (!f) figs.set(key, f = makeFig(d));
  if (key !== pKey) { if (pRig) pScene.remove(pRig.root); pRig = f.R; pScene.add(pRig.root); pKey = key; }
  const R = f.R; R.root.rotation.y = f.yaw + Math.sin(now * 0.45) * (d.k === 'unit' ? 0.12 : 0.3);
  if (R.bld) { R.whole.visible = !st.dead; R.rubble.visible = !!st.dead; }
  if (d.k === 'unit') R.anim(R, {walk: 0, mv: 0, atk: st.atk, cast: -1, seed: 0, roll: 0});
  if (d.k === 'merch') { animBiped(R.man, {walk: 0, mv: 0, atk: -1, cast: -1, seed: 1}); animMount(R.donkey, {walk: 0, mv: 0, atk: -1, seed: 2}); }
  for (const o of f.fl) o.rotation.y = Math.sin(now * 0.6 + o.userData.wave) * 0.3;
  const t = Math.tan(pCam.fov * PI / 360), dist = Math.max(f.h * 0.56 / t, f.w * 0.52 / (t * pCam.aspect)) + f.w * 0.3;
  pCam.position.set(0.82, 0.34, 0.46).normalize().multiplyScalar(dist).add(f.c); pCam.lookAt(f.c);
  noFog(() => pR.render(pScene, pCam));
}
function hudPortrait(cv, hid, team, st) {
  if (!started) return;
  if (!pR) portraitSetup(cv);
  if (drawBust(cv, hid, st)) return;
  const key = hid + team;
  if (key !== pKey) { if (pRig) pScene.remove(pRig.root); pRig = heroRig(hid, team); pScene.add(pRig.root); pKey = key; }
  pRig.root.rotation.y = -0.45 + Math.sin(now * 0.6) * 0.12;
  const top = pRig.top * pRig.root.scale.y;
  pRig.anim(pRig, {walk: now * 7, mv: st.moving ? 1 : 0, atk: st.atk, cast: st.cast, seed: 0});
  if (pRig.head && pRig.foreL) {
    // weapons are lowered here so a blade or bow does not cover the face (a staff stands beside it anyway)
    if (st.atk < 0 && st.cast < 0 && pRig.style !== 'staff') for (const k of ['L', 'R']) { pRig['fore' + k].rotation.z = -0.1; pRig['arm' + k].rotation.z -= 0.35; }
    // look the hero in the face, from the side away from the weapon hand; follow the head only loosely, so it still moves
    pRig.root.rotation.y = 0.2 + Math.sin(now * 0.6) * 0.1; pRig.root.updateMatrixWorld(true);
    pRig.head.getWorldPosition(_v); if (!pRig.face) pRig.face = _v.clone(); pRig.face.lerp(_v, 0.05);
    const f = pRig.face; pCam.position.set(f.x + top * 1.15 / Math.min(1, pRig.size || 1), f.y + top * 0.2, f.z - top * 0.42); pCam.lookAt(f.x, f.y + top * 0.03, f.z);
  } else { pCam.position.set(top * 1.18, top * 1.04, top * 0.47); pCam.lookAt(0, top * 0.93, 0); }
  noFog(() => pR.render(pScene, pCam));
}
// a second face, copied into a canvas of its own (the commander of the tutorial). Drawn before the portrait of the console, which uses the same renderer
let pBig = false;
function sideBust(cv, port, id, talk) {
  if (!started) return; if (!pR) portraitSetup(port);
  if (!pBig) { pBig = true; const w = port.clientWidth || 120, h = port.clientHeight || 140, k = Math.max(1, 200 / h); pR.setSize(w * k, h * k, false); }
  if (!drawBust(port, id, {talk})) return;
  const s = pR.domElement, W = cv.width = Math.round(cv.clientWidth * Math.min(2, window.devicePixelRatio || 1)), Hh = cv.height = Math.round(cv.clientHeight * Math.min(2, window.devicePixelRatio || 1)), k = Math.max(W / s.width, Hh / s.height);
  cv.getContext('2d').drawImage(s, (W - s.width * k) / 2, (Hh - s.height * k) / 2, s.width * k, s.height * k);
}
function snapshots(list, size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const r = new T.WebGLRenderer({canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true}); r.setSize(size, size, false);
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xcfe3ff, 0x5a4a2a, 0.85)); const l = new T.DirectionalLight(0xffe0b0, 0.9); l.position.set(40, 60, 60); sc.add(l);
  const rim = new T.DirectionalLight(0x9fb8ff, 0.5); rim.position.set(-50, 40, -60); sc.add(rim);
  const cam = new T.PerspectiveCamera(26, 1, 1, 3000), out = {}, box = new T.Box3(), c = new T.Vector3(), sz = new T.Vector3();
  for (const [key, make, yaw, tight] of list) {
    const R = make(); R.root.rotation.y = R.foreL ? -1.2 /* jointed models hold the weapon forward: show the other side */ : yaw ?? -0.5; sc.add(R.root);
    if (R.anim) R.anim(R, {walk: 0, mv: 0, atk: -1, cast: -1, seed: 0, roll: 0});
    R.root.updateMatrixWorld(true); box.copy(poseBox(R.root)); box.getCenter(c); box.getSize(sz);
    const span = Math.max(sz.y, 0.75 * Math.max(sz.x, sz.z)) * (tight || 1);
    const dir = new T.Vector3(0.9, 0.38, 0.75).normalize();
    cam.position.copy(c).addScaledVector(dir, span / 0.46 * 1.02); cam.lookAt(c);
    noFog(() => r.render(sc, cam)); out[key] = cv.toDataURL(); sc.remove(R.root);
  }
  r.dispose(); r.forceContextLoss();
  return out;
}
function iconImages(heroes, units, kinds) {
  if (!started) return {hero: {}, unit: {}, bld: {}};
  const list = heroes.map(h => ['h:' + h.id, () => heroRig(h.id, 0), -0.55])
    .concat(units.map(k => ['u:' + k, () => unitRig(k, 1), -0.5, ['pike', 'lancer', 'ward'].includes(k) ? 0.8 : 1]))
    .concat((kinds || []).map(([k, team]) => ['b:' + k, () => buildingRig({kind: 'barracks', team, bk: k}), team && ART[k] ? PI - 0.7 : -0.7, 0.92]))
    .concat([0, 1].flatMap(team => [['b:tower' + team, () => buildingRig({kind: 'tower', team}), team && ART.tower1 ? PI - 0.7 : -0.7, 0.85], ['b:castle' + team, () => buildingRig({kind: 'castle', team}), team && ART.castle1 ? PI - 0.7 : -0.7, 0.85]]))
    .concat(['wisp', 'turret', 'guardian', 'warden', 'clay', 'barkling', 'sporecap', 'shagtusk', 'cairn'].map(k => ['u:' + k, () => unitRig(k, 1), -0.5]));
  const all = snapshots(list, 160), out = {hero: {}, unit: {}, bld: {}};
  for (const k in all) { const [t, id] = k.split(':'); out[t === 'h' ? 'hero' : t === 'u' ? 'unit' : 'bld'][id] = all[k]; }
  return out;
}
function heroImages(list) {
  if (!started) return {};
  const cv = document.createElement('canvas'); cv.width = cv.height = 192;
  const r = new T.WebGLRenderer({canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true}); r.setSize(192, 192, false);
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xcfe3ff, 0x5a4a2a, 0.8)); const l = new T.DirectionalLight(0xffe0b0, 0.9); l.position.set(40, 60, 60); sc.add(l);
  const cam = new T.PerspectiveCamera(30, 1, 1, 1000);
  const out = {};
  for (const h of list) {
    const R = heroRig(h.id, 0); R.root.rotation.y = R.style === 'bow' ? -0.95 : -0.55; sc.add(R.root);   // a bow is turned aside so it does not cover the face
    animBiped(R, {walk: 0, mv: 0, atk: -1, cast: -1, seed: 0});
    const top = R.top * R.root.scale.y; cam.position.set(top * 2.2, top * 0.75, top * 2.5); cam.lookAt(0, top * 0.5, 0);
    noFog(() => r.render(sc, cam)); out[h.id] = cv.toDataURL(); sc.remove(R.root);
  }
  r.dispose();
  return out;
}

// art check: one hero or soldier in a given animation state, seen from a given side (yaw 0 = its right-hand profile)
function poseImage(kind, id, team, st, yaw, size, pitch) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const r = new T.WebGLRenderer({canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true}); r.setSize(size, size, false);
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xcfe3ff, 0x5a4a2a, 0.8)); const l = new T.DirectionalLight(0xffe0b0, 0.9); l.position.set(40, 60, 60); sc.add(l);
  const cam = new T.PerspectiveCamera(24, 1, 1, 2000), R = kind === 'hero' ? heroRig(id, team) : unitRig(id, team);
  R.root.rotation.y = yaw; sc.add(R.root); sc.add(new T.GridHelper(120, 12, 0x333333, 0x777777));
  R.anim(R, Object.assign({walk: 0, mv: 0, atk: -1, cast: -1, seed: 0, roll: 0}, st)); if (st.die) dying({rig: R, seed: st.seed || 0, walk: 0, thud: 1}, st.die);
  const top = R.top * R.root.scale.y, d = top * 4.2, a = pitch || 0.12; const y = top * 0.5 + (R.fly || 0); cam.position.set(0, y + Math.sin(a) * d, Math.cos(a) * d); cam.lookAt(0, y, 0);
  noFog(() => r.render(sc, cam)); const u = cv.toDataURL(); r.dispose(); r.forceContextLoss(); return {url: u, lean: R.lean, crouch: R.crouch, top: R.top};
}

/* ======================= api ======================= */
window.R3 = {
  init, loadArt, resize, iconImages, pickShop, setFog, visAt, setDaylight(f) { dayF = f; }, selectShop(k, pos) { selShop = k || null; selPos = pos ? {x: pos.x, y: pos.y} : null; }, setHoverShop(k) { hovShop = k || null; }, setInsets(t, b) { insetTop = t; insetBot = b; resize(); }, pick, pickEntity, viewQuad, unlock, heroImages, hudPortrait, hudFigure, poseImage,
  frame(G, id, dt, t) { meIdNow = id; frame(G, id, dt, t); },
  get terrainCanvas() { return terrainCanvas; }, PAD, TS: 0.125, get stats() { const i = renderer.info; return {calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries}; },
  setAim(a) { aim = a; }, peek(p) { peekAt = p; }, shopPos: k => (shopPosT[myTeam] || {})[k],
  setGuide(p) { guideAt = p; }, sideBust,
  setHover(id) { hoverId = id || 0; },
  setPicked(id, hero) { pickId = id || 0; heroSel = !!hero; },
  screenOf, bldTop: k => ((ART[k] || {}).userData || {}).top || 60,
  zoomBy(f) { rel = cl(rel * f, 0.4, 1); zoom = rel * zMax; },
  view() { return {zoom, zMax, rel, top: insetTop, bot: insetBot, ground: openGround(canvas.clientWidth, canvas.clientHeight - insetTop - insetBot, canvas.clientHeight + Math.abs(insetBot - insetTop)) * zoom * zoom}; },
  audio() { return AC; }, isMuted() { return muted; },
  setMuted(m) { muted = m; if (master) master.gain.value = loudness(); },
  get sfxVol() { return sfxVol; }, setSfxVol(v) { sfxVol = cl(v, 0, 1); if (master) master.gain.value = loudness(); try { localStorage.setItem('vob-sfx', String(sfxVol)); } catch (e) { /* storage is off */ } },
  sfx,
};
})();
