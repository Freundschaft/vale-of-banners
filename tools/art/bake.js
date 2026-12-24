// Vale of Banners art kit: painting a finished model in place.
// Every piece of a model gets its own area of one texture (no shared swatches). Each point of that area knows where it lies on the
// body, so materials are painted in three dimensions and run on across seams. Shadow is worked out from the real shape around the
// point, relief is lit from above, hard edges are rubbed bright. Team coloured pieces are painted twice, once for each side.
(function (root) {
'use strict';
const T = THREE, A = root.ValeArt;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- noise in space ---------- */
const HT = (() => { const R = A.rng(77), t = new Float32Array(8192); for (let i = 0; i < 8192; i++) t[i] = R(); return t; })();
const hsh = (x, y, z) => HT[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 7 & 8191];
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const l = (u, v, t) => u + (v - u) * t;
  return l(l(l(hsh(X, Y, Z), hsh(X + 1, Y, Z), a), l(hsh(X, Y + 1, Z), hsh(X + 1, Y + 1, Z), a), b), l(l(hsh(X, Y, Z + 1), hsh(X + 1, Y, Z + 1), a), l(hsh(X, Y + 1, Z + 1), hsh(X + 1, Y + 1, Z + 1), a), b), c);
}
const fbm = (p, f, o) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < (o || 3); i++) { s += a * noise(p[0] * f + i * 17, p[1] * f + i * 5, p[2] * f + i * 11); t += a; a *= 0.5; f *= 2.1; } return s / t; };

/* ---------- collecting the pieces (called by ValeKit.parts instead of merging swatches) ---------- */
function collect(list, place) {
  const out = []; let n = 0;
  list.forEach(([g, tile, pos, rot, scl]) => {
    let q = g; if (!q.attributes.normal) q.computeVertexNormals();
    const groups = q.groups.length ? q.groups.slice() : [{start: 0, count: Infinity}]; q = q.index ? q.toNonIndexed() : q.clone();
    const c = q.attributes.position.count, gid = new Float32Array(c); groups.forEach((r, i) => { for (let k = r.start; k < Math.min(c, r.start + r.count); k++) gid[k] = i; });
    place(q, pos, rot, scl); out.push({q, tile, gid, c}); n += c;
  });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = new Float32Array(n * 2), tiles = []; let o = 0;
  out.forEach((e, i) => { P.set(e.q.attributes.position.array, o * 3); N.set(e.q.attributes.normal.array, o * 3); U.set(e.q.attributes.uv.array, o * 2); for (let k = 0; k < e.c; k++) { I[(o + k) * 2] = i; I[(o + k) * 2 + 1] = e.gid[k]; } tiles.push(e.tile); o += e.c; });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2));
  g.userData = {I, tiles}; return g;
}

/* ---------- cutting the surface into charts ---------- */
const V = () => new T.Vector3();
function chartsOf(mesh, scale) {
  const g = mesh.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, {I, tiles} = g.userData, off = mesh.userData.off, by = new Map(), res = [];
  for (let t = 0; t < I.length / 2; t += 3) { const k = I[t * 2] + ':' + I[t * 2 + 1]; if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
  const p = i => V().set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  for (const [k, tris] of by) {
    const fn = tris.map(t => p(t + 1).sub(p(t)).cross(p(t + 2).sub(p(t)))), area = fn.map(v => v.length() / 2); fn.forEach(v => v.normalize());
    const flat = tris.every((t, i) => area[i] < 1e-6 || [0, 1, 2].every(j => Math.abs(N[(t + j) * 3] * fn[i].x + N[(t + j) * 3 + 1] * fn[i].y + N[(t + j) * 3 + 2] * fn[i].z) > 0.9996));
    const sets = [];
    if (flat) tris.forEach((t, i) => { if (area[i] < 1e-6) return; const d = fn[i].dot(p(t)); let s = sets.find(q => q.n.dot(fn[i]) > 0.9996 && Math.abs(q.d - d) < 0.05); if (!s) sets.push(s = {n: fn[i], d, tris: []}); s.tris.push(t); });
    else sets.push({tris: tris.filter((t, i) => area[i] > 1e-6)});
    for (const s of sets) {
      if (!s.tris.length) continue;
      const c = {mesh, tile: tiles[+k.split(':')[0]], tris: s.tris, uv: new Map(), off}; let w, h;
      if (flat) {   // laid flat as it is, "up" staying up as far as possible
        const up = Math.abs(s.n.y) > 0.9 ? V().set(1, 0, 0) : V().set(0, 1, 0), ax = up.clone().cross(s.n).normalize(), ay = s.n.clone().cross(ax);
        for (const t of s.tris) for (let j = 0; j < 3; j++) { const q = p(t + j); c.uv.set(t + j, [q.dot(ax), q.dot(ay)]); }
      } else {   // round pieces keep the unwrapping they were made with, stretched to their true size
        let su = 0, sv = 0, sa = 0;
        for (const t of s.tris) { const [a, b, d] = [0, 1, 2].map(j => p(t + j)), e1 = b.sub(a), e2 = d.sub(a), u1 = U[(t + 1) * 2] - U[t * 2], v1 = U[(t + 1) * 2 + 1] - U[t * 2 + 1], u2 = U[(t + 2) * 2] - U[t * 2], v2 = U[(t + 2) * 2 + 1] - U[t * 2 + 1], D = u1 * v2 - u2 * v1; if (Math.abs(D) < 1e-9) continue;
          const w_ = e1.clone().cross(e2).length(); su += w_ * e1.clone().multiplyScalar(v2).addScaledVector(e2, -v1).length() / Math.abs(D); sv += w_ * e2.clone().multiplyScalar(u1).addScaledVector(e1, -u2).length() / Math.abs(D); sa += w_; }
        su /= sa || 1; sv /= sa || 1; for (const t of s.tris) for (let j = 0; j < 3; j++) c.uv.set(t + j, [U[(t + j) * 2] * su, U[(t + j) * 2 + 1] * sv]);
      }
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of c.uv.values()) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      for (const q of c.uv.values()) { q[0] -= x0; q[1] -= y0; } c.w = x1 - x0; c.h = y1 - y0;
      // the outline of the chart: edges that belong to one triangle only (a seam closes on itself and does not count)
      const E = new Map(), key = q => Math.round(q.x * 50) + ',' + Math.round(q.y * 50) + ',' + Math.round(q.z * 50);
      for (const t of s.tris) for (let j = 0; j < 3; j++) { const a = p(t + j), b = p(t + (j + 1) % 3), ka = key(a), kb = key(b); if (ka === kb) continue; const kk = ka < kb ? ka + '|' + kb : kb + '|' + ka; E.has(kk) ? E.set(kk, 0) : E.set(kk, [a.x + off[0], a.y + off[1], a.z, b.x + off[0], b.y + off[1], b.z]); }
      c.edges = [...E.values()].filter(Boolean); c.k = scale(c); res.push(c);
    }
  }
  return res;
}
// shelves, tallest first; returns the height used
function pack(list, W, y0, d) {
  let x = 0, y = y0, row = 0; const G = 3;
  for (const c of list) { c.pw = Math.max(2, Math.ceil(c.w * d * c.k)) + G * 2; c.ph = Math.max(2, Math.ceil(c.h * d * c.k)) + G * 2; }
  for (const c of list.slice().sort((a, b) => b.ph - a.ph)) { if (c.pw > W) return 1e9; if (x + c.pw > W) { x = 0; y += row; row = 0; } c.x = x; c.y = y; x += c.pw; row = Math.max(row, c.ph); }
  return y + row;
}

/* ---------- shadow from the surrounding shape ---------- */
const DIRS = Array.from({length: 26}, (_, i) => { const r = Math.sqrt((i + 0.5) / 26), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
let REACH = 6.5, CELL = 1.1;   // buildings use a longer reach
function cells(tr) {   // which triangles touch which cell of space
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], bb = tr.map(t => [0, 1, 2].map(i => { const o = [t.x, t.y, t.z][i], a = o + [t.e1x, t.e1y, t.e1z][i], b = o + [t.e2x, t.e2y, t.e2z][i], l = Math.min(o, a, b), h = Math.max(o, a, b); lo[i] = Math.min(lo[i], l); hi[i] = Math.max(hi[i], h); return [l, h]; }));
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / CELL) + 1), at = Array.from({length: n[0] * n[1] * n[2]}, () => null), c = (v, i) => Math.floor((v - lo[i]) / CELL);
  tr.forEach((t, k) => { const b = bb[k]; for (let x = c(b[0][0], 0); x <= c(b[0][1], 0); x++) for (let y = c(b[1][0], 1); y <= c(b[1][1], 1); y++) for (let z = c(b[2][0], 2); z <= c(b[2][1], 2); z++) { const j = (x * n[1] + y) * n[2] + z; (at[j] || (at[j] = [])).push(t); } });
  return {lo, n, at};
}
function shadow(sp, p, n, spin) {
  let ax = Math.abs(n[1]) < 0.9 ? [-n[2], 0, n[0]] : [0, n[2], -n[1]]; const l = Math.hypot(...ax); ax = ax.map(v => v / l); const ay = [n[1] * ax[2] - n[2] * ax[1], n[2] * ax[0] - n[0] * ax[2], n[0] * ax[1] - n[1] * ax[0]], cs = Math.cos(spin), sn = Math.sin(spin);
  const ox = p[0] + n[0] * 0.06, oy = p[1] + n[1] * 0.06, oz = p[2] + n[2] * 0.06, {lo, n: N, at} = sp; let occ = 0;
  for (const [a0, b0, c] of DIRS) { const a = a0 * cs - b0 * sn, b = a0 * sn + b0 * cs, dx = ax[0] * a + ay[0] * b + n[0] * c, dy = ax[1] * a + ay[1] * b + n[1] * c, dz = ax[2] * a + ay[2] * b + n[2] * c; let best = REACH;
    let X = Math.floor((ox - lo[0]) / CELL), Y = Math.floor((oy - lo[1]) / CELL), Z = Math.floor((oz - lo[2]) / CELL); const ix = dx > 0 ? 1 : -1, iy = dy > 0 ? 1 : -1, iz = dz > 0 ? 1 : -1, sx_ = CELL / Math.max(1e-9, Math.abs(dx)), sy_ = CELL / Math.max(1e-9, Math.abs(dy)), sz_ = CELL / Math.max(1e-9, Math.abs(dz));
    let tx = (lo[0] + (X + (ix > 0 ? 1 : 0)) * CELL - ox) / (dx || 1e-9), ty = (lo[1] + (Y + (iy > 0 ? 1 : 0)) * CELL - oy) / (dy || 1e-9), tz = (lo[2] + (Z + (iz > 0 ? 1 : 0)) * CELL - oz) / (dz || 1e-9), t0 = 0;
    while (t0 < best) {
      const list = X >= 0 && Y >= 0 && Z >= 0 && X < N[0] && Y < N[1] && Z < N[2] ? at[(X * N[1] + Y) * N[2] + Z] : null;
      if (list) for (const t of list) { const px = dy * t.e2z - dz * t.e2y, py = dz * t.e2x - dx * t.e2z, pz = dx * t.e2y - dy * t.e2x, det = t.e1x * px + t.e1y * py + t.e1z * pz; if (det > -1e-7 && det < 1e-7) continue; const inv = 1 / det, sx = ox - t.x, sy = oy - t.y, sz = oz - t.z, u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = sy * t.e1z - sz * t.e1y, qy = sz * t.e1x - sx * t.e1z, qz = sx * t.e1y - sy * t.e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue; const d = (t.e2x * qx + t.e2y * qy + t.e2z * qz) * inv; if (d > 0.02 && d < best) best = d; }
      if (tx <= ty && tx <= tz) { t0 = tx; tx += sx_; X += ix; } else if (ty <= tz) { t0 = ty; ty += sy_; Y += iy; } else { t0 = tz; tz += sz_; Z += iz; }
    }
    occ += 1 - best / REACH; }
  return 1 - occ / DIRS.length;
}

// visits every pixel of a chart that a triangle covers
function raster(c, d, step, slack, fn) {
  const k = d * c.k / step, ox = (c.x + 3) / step, oy = (c.y + 3) / step, H = c.h * k;
  for (const t of c.tris) {
    const q = [0, 1, 2].map(j => { const [u, v] = c.uv.get(t + j); return [ox + u * k, oy + H - v * k]; }), D = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]); if (Math.abs(D) < 1e-9) continue;
    const e = slack / Math.sqrt(Math.abs(D)), x0 = Math.floor(Math.min(q[0][0], q[1][0], q[2][0]) - slack), x1 = Math.ceil(Math.max(q[0][0], q[1][0], q[2][0]) + slack), y0 = Math.floor(Math.min(q[0][1], q[1][1], q[2][1]) - slack), y1 = Math.ceil(Math.max(q[0][1], q[1][1], q[2][1]) + slack);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5 - q[0][0], py = y + 0.5 - q[0][1], b = (px * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * py) / D, g = ((q[1][0] - q[0][0]) * py - px * (q[1][1] - q[0][1])) / D, a = 1 - b - g; if (a < -e || b < -e || g < -e) continue; fn(x, y, t, a, b, g, a >= 0 && b >= 0 && g >= 0); }
  }
}
const segDist = (p, s) => { const x = s[3] - s[0], y = s[4] - s[1], z = s[5] - s[2], t = cl(((p[0] - s[0]) * x + (p[1] - s[1]) * y + (p[2] - s[2]) * z) / (x * x + y * y + z * z), 0, 1), a = p[0] - s[0] - x * t, b = p[1] - s[1] - y * t, c = p[2] - s[2] - z * t; return a * a + b * b + c * c; };

/* ---------- the whole job ---------- */
// o: {size, skin: {tile name: material}, team: [tile names], focus: chart -> how much finer it is painted}
function bake(model, o) {
  REACH = o.reach || 6.5; CELL = o.cell || 1.1; const S = o.size || 1024, team = new Set(o.team || []), charts = [], tr = []; model.updateMatrixWorld(true);
  model.traverse(m => { if (!m.isMesh) return; charts.push(...chartsOf(m, c => (o.focus && o.focus(c)) || 1));
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld), P = g.attributes.position.array; m.userData.wp = P; m.userData.wn = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 9) { const e1x = P[i + 3] - P[i], e1y = P[i + 4] - P[i + 1], e1z = P[i + 5] - P[i + 2], e2x = P[i + 6] - P[i], e2y = P[i + 7] - P[i + 1], e2z = P[i + 8] - P[i + 2], cx = P[i] + (e1x + e2x) / 3, cy = P[i + 1] + (e1y + e2y) / 3, cz = P[i + 2] + (e1z + e2z) / 3;
      tr.push({x: P[i], y: P[i + 1], z: P[i + 2], e1x, e1y, e1z, e2x, e2y, e2z, cx, cy, cz, r: Math.max(Math.hypot(P[i] - cx, P[i + 1] - cy, P[i + 2] - cz), Math.hypot(P[i + 3] - cx, P[i + 4] - cy, P[i + 5] - cz), Math.hypot(P[i + 6] - cx, P[i + 7] - cy, P[i + 8] - cz))}); } });
  const own = charts.filter(c => team.has(c.tile)), rest = charts.filter(c => !team.has(c.tile)); let lo = 0.5, hi = 80, H = 0;
  const fit = d => { H = own.length ? Math.ceil(pack(own, S, 0, d)) : 0; return pack(rest, S, H * 2, d) <= S; };
  for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; fit(m) ? lo = m : hi = m; } fit(lo); const d = lo;
  const cv = A.canvas(S), g = cv.getContext('2d'), im = g.createImageData(S, S), D = im.data, done = new Uint8Array(S * S);
  const Q = 4, L = S / Q, ao = new Float32Array(L * L).fill(-1), space = cells(tr), sun = [0.42, 0.8, 0.3];
  const q = {p: [0, 0, 0], w: [0, 0, 0], n: [0, 1, 0], u: 0, v: 0, e: 9, t: 0, c: [0, 0, 0]}, p2 = [0, 0, 0];
  for (const c of charts) {
    const m = c.mesh, P = m.geometry.attributes.position.array, N = m.geometry.attributes.normal.array, U = m.geometry.attributes.uv.array, wp = m.userData.wp, wn = m.userData.wn, mat = o.skin[c.tile]; if (!mat) throw new Error('no material for ' + c.tile);
    const at = (a, t, n, x, y, z, i) => a[t * n + i] * x + a[(t + 1) * n + i] * y + a[(t + 2) * n + i] * z;
    // shadow at a quarter of the size, then smoothed inside the chart
    const cells = []; raster(c, d, Q, 1.1, (x, y, t, a, b, e) => { if (x < 0 || y < 0 || x >= L || y >= L || ao[y * L + x] >= 0) return; const k = a + b + e, A_ = cl(a, 0, 1), B = cl(b, 0, 1), C = cl(e, 0, 1), s = A_ + B + C || k; const n = [0, 1, 2].map(i => at(wn, t, 3, A_ / s, B / s, C / s, i)), l = Math.hypot(...n) || 1; ao[y * L + x] = shadow(space, [0, 1, 2].map(i => at(wp, t, 3, A_ / s, B / s, C / s, i)), n.map(v => v / l), hsh(x, y, 5) * 6.28); cells.push(y * L + x); });
    for (let r = 0; r < 2; r++) { const old = cells.map(i => { let s = ao[i] * 2, w = 2; for (const j of [i - 1, i + 1, i - L, i + L]) if (ao[j] >= 0) { s += ao[j]; w++; } return s / w; }); cells.forEach((i, k) => ao[i] = old[k]); }
    const soft = (x, y) => { const fx = (x + 0.5) / Q - 0.5, fy = (y + 0.5) / Q - 0.5, X = Math.floor(fx), Y = Math.floor(fy); let s = 0, w = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = ao[(Y + j) * L + X + i]; if (!(v >= 0)) continue; const k = Math.abs(1 - i - (fx - X)) * Math.abs(1 - j - (fy - Y)) + 1e-4; s += v * k; w += k; } return w ? s / w : 1; };
    const both = team.has(c.tile) ? [0, 1] : [0];
    raster(c, d, 1, 0.75, (x, y, t, a, b, e, inside) => {
      if (x < 0 || y < 0 || x >= S || y >= S) return; const id = y * S + x; if (done[id] === 2 || (done[id] && !inside)) return; const first = !done[id]; done[id] = inside ? 2 : 1; if (!first && !inside) return;
      for (let i = 0; i < 3; i++) { q.p[i] = at(P, t, 3, a, b, e, i) + (i < 2 ? c.off[i] : 0); q.n[i] = at(N, t, 3, a, b, e, i); q.w[i] = at(wn, t, 3, a, b, e, i); }
      const l = Math.hypot(...q.n) || 1, lw = Math.hypot(...q.w) || 1; for (let i = 0; i < 3; i++) { q.n[i] /= l; q.w[i] /= lw; } q.u = at(U, t, 2, a, b, e, 0); q.v = at(U, t, 2, a, b, e, 1);
      let ed = 1e9; for (const s of c.edges) { const v = segDist(q.p, s); if (v < ed) ed = v; } q.e = Math.sqrt(ed); q.limb = m.name;
      const s = soft(x, y), dn = sun[0] * q.n[0] + sun[1] * q.n[1] + sun[2] * q.n[2], tx = sun[0] - q.n[0] * dn, ty = sun[1] - q.n[1] * dn, tz = sun[2] - q.n[2] * dn, tl = Math.hypot(tx, ty, tz) || 1, E = 0.09;
      for (const side of both) {
        q.t = side; q.shade = 1; q.warm = 0; const h = mat(q), r = q.c[0], gg = q.c[1], bb = q.c[2]; const keep = [q.p[0], q.p[1], q.p[2]];
        q.p[0] += tx / tl * E; q.p[1] += ty / tl * E; q.p[2] += tz / tl * E; const h2 = mat(q); q.p[0] = keep[0]; q.p[1] = keep[1]; q.p[2] = keep[2];
        const rel = cl((h - h2) / E, -1.1, 1.1), k = (0.9 + 0.05 * q.w[1]) * (1 + rel * 0.36) * (o.gain || 1), sh = mix(1, Math.pow(cl(s * 1.12, 0, 1), o.soft || 1.25), q.shade), i = ((y + side * H) * S + x) * 4;
        // shade goes towards a warm violet, light towards a warm white: the hand-painted look
        D[i] = r * k * mix(0.34 + 0.24 * q.warm, 1.07, sh); D[i + 1] = gg * k * mix(0.27 + 0.05 * q.warm, 1.05, sh); D[i + 2] = bb * k * mix(0.36, 1.0, sh); D[i + 3] = 255;
      }
    });
  }
  // colour bleeds over the borders so that smaller sizes of the picture show no seams
  for (let r = 0; r < 5; r++) { const add = []; for (let i = 0; i < S * S; i++) { if (D[i * 4 + 3]) continue; for (const j of [i - 1, i + 1, i - S, i + S]) if (j >= 0 && j < S * S && D[j * 4 + 3]) { add.push(i, j); break; } } for (let k = 0; k < add.length; k += 2) for (let c = 0; c < 4; c++) D[add[k] * 4 + c] = D[add[k + 1] * 4 + c]; }
  let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < D.length; i += 64) if (D[i + 3]) { r += D[i]; gg += D[i + 1]; b += D[i + 2]; n++; } for (let i = 0; i < D.length; i += 4) if (!D[i + 3]) { D[i] = r / n; D[i + 1] = gg / n; D[i + 2] = b / n; D[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  for (const c of charts) { const U = c.mesh.geometry.attributes.uv, k = d * c.k; for (const [i, [u, v]] of c.uv) U.setXY(i, (c.x + 3 + u * k) / S, 1 - (c.y + 3 + c.h * k - v * k) / S); }
  // corners that agree in everything are shared: a third of the file size
  model.traverse(m => { if (!m.isMesh) return; const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, seen = new Map(), ix = [], keep = [];
    for (let i = 0; i < P.count; i += 3) { if (V().fromBufferAttribute(P, i + 1).sub(V().fromBufferAttribute(P, i)).cross(V().fromBufferAttribute(P, i + 2).sub(V().fromBufferAttribute(P, i))).length() < 2e-6) continue;
      for (let j = i; j < i + 3; j++) { const k = [P.getX(j), P.getY(j), P.getZ(j), N.getX(j) / 4, N.getY(j) / 4, N.getZ(j) / 4, U.getX(j) * 40, U.getY(j) * 40].map(v => Math.round(v * 200)).join(); if (!seen.has(k)) { seen.set(k, keep.length); keep.push(j); } ix.push(seen.get(k)); } }
    const o_ = new T.BufferGeometry(); for (const [n, a, w] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) { const f = new Float32Array(keep.length * w); keep.forEach((j, i) => { for (let k = 0; k < w; k++) f[i * w + k] = a.array[j * w + k]; }); o_.setAttribute(n, new T.BufferAttribute(f, w)); }
    o_.setIndex(ix); m.geometry = o_; });
  const tex = new T.CanvasTexture(cv); tex.name = 'baked'; tex.format = T.RGBFormat; tex.anisotropy = 8; const mt = new T.MeshLambertMaterial({map: tex}); mt.name = 'baked';
  model.traverse(m => { if (m.isMesh) { m.material = mt; m.geometry.userData = {}; m.userData = {}; } }); model.userData.baked = 1; if (H) model.userData.tv = H / S;
  model.userData.info = `${charts.length} charts, ${tr.length} triangles, ${d.toFixed(1)} px per unit`; return model;
}

/* ================= materials: set q.c, return the height of the surface there ================= */
const hex = A.hex, lit = (q, c, k) => { q.c[0] = c[0] * k; q.c[1] = c[1] * k; q.c[2] = c[2] * k; }, over = (q, c, a) => { q.c[0] = mix(q.c[0], c[0], a); q.c[1] = mix(q.c[1], c[1], a); q.c[2] = mix(q.c[2], c[2], a); };
const M = {
  // plate as painters do it: bright where it sees the sky, a dark band at the horizon, a warm glow from the ground below
  metal(c, o) { c = hex(c); o = o || {}; const li = A.shade(c, 0.62), dk = A.shade(c, -0.58), rim = o.rim && hex(o.rim), warm = [c[0] * 0.8 + 30, c[1] * 0.68 + 14, c[2] * 0.6];
    return q => { const y = q.w[1] + (fbm(q.p, 0.35, 2) - 0.5) * 0.35, f = fbm(q.p, 1.3, 3), scr = noise(q.p[0] * 9, q.p[1] * 1.2 + q.p[2] * 7, q.p[2] * 1.4), sc = ss(0.86, 0.93, scr);
      lit(q, c, 0.86 + f * 0.3); over(q, li, ss(0.1, 0.85, y) * 0.34); over(q, dk, ss(0.3, 0.02, Math.abs(y + 0.1)) * 0.5); over(q, warm, ss(-0.25, -0.8, y) * 0.55); over(q, li, sc * 0.35);
      let h = f * 0.12 - sc * 0.03; const bw = o.border || 0;
      if (bw && q.e < bw + 0.16) { if (q.e > bw - 0.02) { over(q, dk, 0.75); h -= 0.12; } else if (rim) { lit(q, rim, 0.75 + 0.5 * ss(-0.5, 0.8, y) + (f - 0.5) * 0.3); } h += q.e < bw ? 0.05 : 0; }
      if (q.e < 0.2) over(q, rim ? A.shade(rim, 0.55) : li, ss(0.2, 0.05, q.e) * (0.45 + f * 0.5));
      if (o.more) h += o.more(q, {li, dk, c, f, y}) || 0; return h; }; },
  blade(c) { c = hex(c); const li = A.shade(c, 0.75), dk = A.shade(c, -0.5); return q => { const f = fbm(q.p, 1.1, 3), st = noise(q.p[0] * 1.5, q.p[1] * 11, q.p[2] * 11); lit(q, c, 0.8 + f * 0.25 + st * 0.14); over(q, dk, ss(0.9, 1.5, q.e) * 0.38 * (0.6 + f)); over(q, li, ss(0.75, 0.1, q.e) * (0.25 + 0.4 * f)); const nick = ss(0.82, 0.9, noise(q.p[0] * 1.7, q.p[1] * 1.7, 3)) * ss(0.6, 0.1, q.e); over(q, dk, nick * 0.35); return -nick * 0.08 - ss(0.7, 0.85, q.e) * 0.09 + st * 0.02; }; },
  skin(c, o) { c = hex(c); o = o || {}; const red = o.red ? hex(o.red) : [c[0] * 1.02, c[1] * 0.72, c[2] * 0.62], dk = A.shade(c, -0.4), li = A.shade(c, 0.32);
    return q => { const f = fbm(q.p, 0.55, 3), g = fbm(q.p, 3.2, 2); lit(q, c, 0.9 + (g - 0.5) * (o.rough || 0.16) + (f - 0.5) * 0.2); over(q, red, ss(0.45, 0.75, f) * (o.flush ?? 0.3)); over(q, li, ss(0.35, 0.95, q.w[1]) * 0.3); let h = g * (o.bump ?? 0.05); q.shade = o.shade ?? 0.85; q.warm = 1; if (o.more) h += o.more(q, {li, dk, c, f, g}) || 0; return h; }; },
  leather(c, o) { c = hex(c); o = o || {}; const li = A.shade(c, 0.42), dk = A.shade(c, -0.5), thr = hex(o.thread || '#d9b87a'); return q => { const f = fbm(q.p, 0.9, 3), v = Math.abs(noise(q.p[0] * 3.1, q.p[1] * 3.1, q.p[2] * 3.1) - 0.5), cr = ss(0.05, 0, v); lit(q, c, 0.76 + f * 0.5); over(q, dk, cr * 0.4); over(q, li, ss(0.34, 0.06, q.e) * 0.6); let h = f * 0.12 - cr * 0.07;
      if (o.stitch !== 0) { const a = Math.abs(q.e - 0.62), s = Math.sin((q.p[0] + q.p[1] + q.p[2] * 1.3) * 7.5); if (a < 0.13) { if (s > -0.1) { over(q, thr, 0.7); h += 0.08; } else { over(q, dk, 0.45); h -= 0.05; } } } if (o.more) h += o.more(q, {li, dk, c, f}) || 0; return h; }; },
  // folds run down; flow: how a fold count goes round the body
  cloth(c, o) { o = o || {}; const cs = [].concat(c).map(hex), tr = o.trim && [].concat(o.trim).map(hex); return q => { const c = cs[q.t % cs.length], li = A.shade(c, 0.34), dk = A.shade(c, -0.45), a = o.flat ? q.p[2] * 1.15 : Math.atan2(q.p[2], q.p[0]) * (o.folds || 7), w = a + (fbm(q.p, 0.28, 2) - 0.5) * 3.2, fo = Math.sin(w) * 0.5 + 0.5, f = fbm(q.p, 1.4, 3), wv = noise(q.p[0] * 13, q.p[1] * 13, q.p[2] * 13);
      lit(q, c, 0.84 + f * 0.24 + (wv - 0.5) * 0.12); over(q, dk, ss(0.45, 0, fo) * 0.55); over(q, li, ss(0.68, 1, fo) * 0.4); let h = fo * (o.depth ?? 0.4) + wv * 0.02; const b = o.band || 0.75;
      if (tr && q.e < b) { const t = tr[q.t % tr.length]; lit(q, t, 0.72 + f * 0.45 + ss(0.4, 1, fo) * 0.15); if (q.e > b - 0.14 || Math.abs(q.e - b * 0.36) < 0.06) over(q, A.shade(t, -0.6), 0.65); h += 0.08; } if (o.more) h += o.more(q, {li, dk, c, f}) || 0; return h; }; },
  fur(c, o) { const cs = [].concat(c).map(hex); o = o || {}; return q => { const c = cs[q.t % cs.length], k = o.fine || 1, y = q.p[1] * 0.75 + fbm(q.p, 0.5, 2) * 1.6, a = noise(q.p[0] * 5 * k, y * k, q.p[2] * 5 * k), b = noise(q.p[0] * 10 * k + 9, y * 1.8 * k, q.p[2] * 10 * k), s = a * 0.6 + b * 0.4, cl_ = fbm(q.p, 0.45, 2); lit(q, c, 0.5 + s * 0.85 + (cl_ - 0.5) * 0.35); over(q, A.shade(c, 0.6), ss(0.62, 0.85, s) * (o.shine || 0.5)); if (o.sheen) over(q, A.shade(c, 0.55), ss(0.25, 0, Math.abs(q.w[1] - 0.42)) * o.sheen); return s * 0.42; }; },
  bone(c) { c = hex(c); const dk = A.shade(c, -0.55), li = A.shade(c, 0.4); return q => { const f = fbm(q.p, 0.8, 3), v = ss(0.035, 0, Math.abs(noise(q.p[0] * 1.6, q.p[1] * 1.6, q.p[2] * 1.6) - 0.5)); lit(q, c, 0.78 + f * 0.4); over(q, [150, 112, 66], ss(0.55, 0.8, 1 - f) * 0.45); over(q, dk, v * 0.55); over(q, li, ss(0.3, 0.05, q.e) * 0.6); return f * 0.2 - v * 0.14; }; },
  wood(c) { c = hex(c); const dk = A.shade(c, -0.5), li = A.shade(c, 0.35); return q => { const g = noise(q.p[0] * 0.5, q.p[1] * 7, q.p[2] * 7), f = fbm(q.p, 0.6, 2); lit(q, c, 0.7 + g * 0.5 + (f - 0.5) * 0.3); over(q, dk, ss(0.3, 0.15, g) * 0.6); over(q, li, ss(0.75, 0.9, g) * 0.4); return g * 0.14; }; },
  // rings of mail, in rows round the body
  mail(c) { c = hex(c); const dk = A.shade(c, -0.72), li = A.shade(c, 0.6); return q => { const r = 0.42, y = q.p[1] / (r * 0.82), row = Math.floor(y), R = Math.max(1.2, Math.hypot(q.p[0], q.p[2])), a = (Math.abs(q.n[1]) > 0.8 ? q.p[2] : Math.atan2(q.p[2], q.p[0]) * Math.min(4.4, Math.round(R * 1.2) / 1.2)) / r + (row & 1) * 0.5, x = a - Math.floor(a) - 0.5, z = y - row - 0.5, d = Math.hypot(x, z * 0.9), g = ss(0.17, 0.05, Math.abs(d - 0.36)); lit(q, dk, 0.9); over(q, A.shade(c, (fbm(q.p, 0.9, 2) - 0.5) * 0.5), g); over(q, li, g * ss(0.1, 0.4, z) * 0.8); return g * 0.16; }; },
  plain(c, k) { c = hex(c); return q => { lit(q, c, 0.85 + fbm(q.p, 1.6, 2) * 0.3); return 0; }; },
};
root.ValeBake = {collect, bake, M, ss, cl, mix, noise, fbm, lit, over, hex};
})(window);
