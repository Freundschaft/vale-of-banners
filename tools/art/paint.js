// Vale of Banners art kit: hand-painted-style textures drawn on canvas.
// Runs in the browser at build time (tools/art/build.html); the results are saved as image files in assets/.
// Everything is our own procedural painting; seeded so a rebuild gives the same pictures.
(function (root) {
'use strict';

function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hex(c) { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
function rgba(c, a) { const [r, g, b] = Array.isArray(c) ? c : hex(c); return `rgba(${r | 0},${g | 0},${b | 0},${a ?? 1})`; }
function shade(c, k) { const [r, g, b] = Array.isArray(c) ? c : hex(c); return k >= 0 ? [r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k] : [r * (1 + k), g * (1 + k), b * (1 + k)]; }
function mixc(a, b, t) { a = Array.isArray(a) ? a : hex(a); b = Array.isArray(b) ? b : hex(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }

// A region of a canvas to paint into. wrap: strokes that cross an edge are repeated on the other side (tileable).
function Painter(g, x, y, w, h, seed, wrap) {
  const R = rng(seed || 1);
  const P = {g, x, y, w, h, R, wrap,
    clip(fn) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(); g.restore(); },
    each(px, py, fn) {   // px, py in 0..1 of the region
      if (!wrap) { fn(x + px * w, y + py * h); return; }
      for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) fn(x + (px + ox) * w, y + (py + oy) * h);
    },
    fill(c) { g.fillStyle = rgba(c); g.fillRect(x, y, w, h); },
    vgrad(c1, c2) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, rgba(c1)); gr.addColorStop(1, rgba(c2)); g.fillStyle = gr; g.fillRect(x, y, w, h); },
    hgrad(c1, c2) { const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, rgba(c1)); gr.addColorStop(1, rgba(c2)); g.fillStyle = gr; g.fillRect(x, y, w, h); },
    // soft painted blotches: the base of every material
    blotch(c, n, size, alpha) {
      P.clip(() => { for (let i = 0; i < n; i++) { const px = R(), py = R(), r = size * (0.4 + R()) * w, a = alpha * (0.5 + R() * 0.5), k = (R() - 0.5) * 0.35;
        P.each(px, py, (cx, cy) => { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, rgba(shade(c, k), a)); gr.addColorStop(1, rgba(shade(c, k), 0)); g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2); }); } });
    },
    // short brush strokes along an angle, like a painted texture
    strokes(c, n, len, wid, ang, angVar, alpha, vary) {
      P.clip(() => { g.lineCap = 'round'; for (let i = 0; i < n; i++) { const px = R(), py = R(), a = ang + (R() - 0.5) * angVar, L = len * (0.5 + R()) * w, k = (R() - 0.5) * (vary ?? 0.5);
        g.strokeStyle = rgba(shade(c, k), alpha * (0.4 + R() * 0.6)); g.lineWidth = wid * (0.5 + R());
        P.each(px, py, (cx, cy) => { g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a) * L * 0.5 + (R() - 0.5) * L * 0.2, cy + Math.sin(a) * L * 0.5 + (R() - 0.5) * L * 0.2, cx + Math.cos(a) * L, cy + Math.sin(a) * L); g.stroke(); }); } });
    },
    specks(c, n, r, alpha) { P.clip(() => { for (let i = 0; i < n; i++) { const px = R(), py = R(), rr = r * (0.5 + R()); g.fillStyle = rgba(shade(c, (R() - 0.5) * 0.5), alpha * (0.4 + R() * 0.6)); P.each(px, py, (cx, cy) => { g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill(); }); } }); },
    // darken toward the edges, the way painted game textures fake ambient occlusion
    edges(k, wid) {
      const d = (wid || 0.18) * Math.min(w, h);
      for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[x, y, x, y + d, x, y, w, d], [x, y + h, x, y + h - d, x, y + h - d, w, d], [x, y, x + d, y, x, y, d, h], [x + w, y, x + w - d, y, x + w - d, y, d, h]]) {
        const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
      }
    },
    topLight(k) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgba(255,240,210,${k})`); gr.addColorStop(0.5, 'rgba(255,240,210,0)'); gr.addColorStop(1, `rgba(0,0,0,${k * 0.8})`); g.fillStyle = gr; g.fillRect(x, y, w, h); },
  };
  return P;
}

/* ---------------- materials (each paints one rectangle) ---------------- */
const MAT = {
  // dressed stone blocks with light top edges, dark joints, chips and a little moss
  stone(P, o) {
    const {g, x, y, w, h, R} = P, rows = o.rows || 6, base = hex(o.c || '#b9ad94'), moss = o.moss ?? 0.25;
    P.fill(shade(base, -0.45));
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let cx = -(R() * 0.6 + (r % 2) * 0.5) * (w / (o.cols || 3));
      while (cx < w) {
        const bw = (w / (o.cols || 3)) * (0.75 + R() * 0.5), bx = x + cx + 2, by = y + r * rh + 2, bww = bw - 4, bh = rh - 4;
        const c = shade(base, (R() - 0.5) * 0.22);
        g.fillStyle = rgba(c); roundRect(g, bx, by, bww, bh, 3); g.fill();
        // painted light from above-left
        const gr = g.createLinearGradient(bx, by, bx, by + bh); gr.addColorStop(0, rgba(shade(c, 0.28), 0.9)); gr.addColorStop(0.35, rgba(c, 0)); gr.addColorStop(1, rgba(shade(c, -0.35), 0.9));
        g.fillStyle = gr; roundRect(g, bx, by, bww, bh, 3); g.fill();
        g.strokeStyle = rgba(shade(c, 0.4), 0.55); g.lineWidth = 1.2; g.beginPath(); g.moveTo(bx + 2, by + 1.5); g.lineTo(bx + bww - 3, by + 1.5); g.stroke();
        // texture inside the block
        const sub = Painter(g, bx, by, bww, bh, (R() * 1e9) | 0);
        sub.blotch(c, 4, 0.5, 0.35); sub.specks(shade(c, -0.3), 10, 1, 0.5);
        if (R() < 0.35) { g.strokeStyle = rgba(shade(c, -0.5), 0.7); g.lineWidth = 1; g.beginPath(); let px = bx + R() * bww, py = by; g.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - 0.5) * 10; py += bh / 4; g.lineTo(px, py); } g.stroke(); }
        cx += bw;
      }
    }
    if (moss) { P.blotch('#5f7d35', Math.round(10 * moss * 4), 0.12, 0.45 * moss * 2); P.specks('#7a9a40', 60 * moss, 1.4, 0.6); }
    P.edges(0.25, 0.08);
  },
  // overlapping roof shingles in rows
  shingles(P, o) {
    const {g, x, y, w, h, R} = P, rows = o.rows || 8, cols = o.cols || 7, base = hex(o.c || '#3a5f9e'), rh = h / rows;
    P.fill(shade(base, -0.55));
    for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
      const sx = x + (c + (r % 2) * 0.5) * (w / cols), sy = y + r * rh, sw = w / cols - 2, col = shade(base, (R() - 0.5) * 0.25);
      g.fillStyle = rgba(col); g.beginPath(); g.moveTo(sx + 1, sy); g.lineTo(sx + sw, sy); g.lineTo(sx + sw, sy + rh * 0.8); g.quadraticCurveTo(sx + sw / 2, sy + rh * 1.15, sx + 1, sy + rh * 0.8); g.closePath(); g.fill();
      const gr = g.createLinearGradient(0, sy, 0, sy + rh); gr.addColorStop(0, rgba(shade(col, -0.4), 0.8)); gr.addColorStop(0.5, rgba(col, 0)); gr.addColorStop(0.95, rgba(shade(col, 0.35), 0.8)); g.fillStyle = gr; g.fill();
    }
    P.strokes(shade(base, 0.3), 40, 0.06, 1, 0, 0.3, 0.25);
    P.edges(0.3, 0.06);
  },
  planks(P, o) {
    const {g, x, y, w, h, R} = P, n = o.n || 5, base = hex(o.c || '#7a5535'), vert = o.vert !== false;
    P.fill(shade(base, -0.5));
    for (let i = 0; i < n; i++) {
      const c = shade(base, (R() - 0.5) * 0.3);
      const [px, py, pw, ph] = vert ? [x + i * w / n + 1, y, w / n - 2, h] : [x, y + i * h / n + 1, w, h / n - 2];
      g.fillStyle = rgba(c); g.fillRect(px, py, pw, ph);
      const sub = Painter(g, px, py, pw, ph, (R() * 1e9) | 0);
      sub.strokes(shade(c, -0.35), 26, vert ? 0.5 : 0.3, 1, vert ? Math.PI / 2 : 0, 0.08, 0.5);
      sub.strokes(shade(c, 0.3), 12, vert ? 0.4 : 0.25, 0.8, vert ? Math.PI / 2 : 0, 0.08, 0.35);
      if (R() < 0.5) { g.fillStyle = rgba(shade(c, -0.5), 0.8); g.beginPath(); g.ellipse(px + pw * (0.3 + R() * 0.4), py + ph * (0.2 + R() * 0.6), 2.5, 4, vert ? 0 : Math.PI / 2, 0, 7); g.fill(); }
      if (o.nails) { g.fillStyle = 'rgba(40,36,34,.9)'; for (const t of [0.1, 0.9]) { const nx = vert ? px + pw / 2 : px + pw * t, ny = vert ? py + ph * t : py + ph / 2; g.beginPath(); g.arc(nx, ny, 1.6, 0, 7); g.fill(); } }
    }
    P.edges(0.25, 0.1);
  },
  // polished metal plate with a painted sheen, scratches and rivets
  metal(P, o) {
    const {g, x, y, w, h, R} = P, base = hex(o.c || '#a8b0ba');
    P.vgrad(shade(base, 0.35), shade(base, -0.35));
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,.35)'); gr.addColorStop(0.55, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    P.blotch(base, 6, 0.3, 0.3);
    P.strokes(shade(base, 0.5), 30, 0.12, 0.6, -0.4, 0.8, 0.35);
    P.strokes(shade(base, -0.5), 20, 0.08, 0.6, 0.3, 1, 0.3);
    if (o.rivets) { const n = o.rivets; for (let i = 0; i < n; i++) for (const ry of [0.12, 0.88]) { const rx = x + (i + 0.5) / n * w, yy = y + ry * h; g.fillStyle = rgba(shade(base, -0.5)); g.beginPath(); g.arc(rx + 0.6, yy + 0.8, 2.6, 0, 7); g.fill(); g.fillStyle = rgba(shade(base, 0.5)); g.beginPath(); g.arc(rx, yy, 2.2, 0, 7); g.fill(); } }
    if (o.trim) { g.fillStyle = rgba(o.trim); g.fillRect(x, y, w, h * 0.08); g.fillRect(x, y + h * 0.92, w, h * 0.08); g.fillStyle = 'rgba(255,250,200,.4)'; g.fillRect(x, y, w, h * 0.025); }
    P.edges(0.35, 0.1);
  },
  // a blade: bright edge, darker fuller, nicks
  blade(P, o) {
    const {g, x, y, w, h} = P, base = hex(o.c || '#c9cfd6');
    P.hgrad(shade(base, -0.25), shade(base, 0.45));
    g.fillStyle = rgba(shade(base, -0.4), 0.6); g.fillRect(x + w * 0.15, y, w * 0.08, h);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + w * 0.9, y, w * 0.1, h);
    P.strokes(shade(base, 0.6), 30, 0.2, 0.7, 0.2, 0.5, 0.35);
    P.specks('#5a4a40', 18, 1.2, 0.5);
  },
  leather(P, o) {
    const {g, x, y, w, h, R} = P, base = hex(o.c || '#7a5535');
    P.fill(base); P.blotch(base, 18, 0.25, 0.5); P.strokes(shade(base, -0.4), 40, 0.08, 1, 0, Math.PI, 0.35); P.specks(shade(base, 0.3), 40, 0.8, 0.4);
    if (o.stitch) { g.strokeStyle = rgba(shade(base, 0.55), 0.9); g.lineWidth = 1.2; g.setLineDash([3, 3]); for (const t of o.stitch) { g.beginPath(); g.moveTo(x, y + t * h); g.lineTo(x + w, y + t * h); g.stroke(); } g.setLineDash([]); }
    P.topLight(0.18); P.edges(0.3, 0.12);
  },
  // cloth with painted folds; optional trim band and an emblem
  cloth(P, o) {
    const {g, x, y, w, h, R} = P, base = hex(o.c || '#3a5f9e');
    P.fill(base);
    for (let i = 0; i < (o.folds || 6); i++) { const fx = x + R() * w, fw = w * (0.04 + R() * 0.06); const gr = g.createLinearGradient(fx - fw, 0, fx + fw, 0); gr.addColorStop(0, rgba(base, 0)); gr.addColorStop(0.5, rgba(shade(base, R() < 0.5 ? -0.35 : 0.25), 0.7)); gr.addColorStop(1, rgba(base, 0)); g.fillStyle = gr; g.fillRect(fx - fw, y, fw * 2, h); }
    P.blotch(base, 10, 0.2, 0.3);
    P.strokes(shade(base, 0.25), 30, 0.25, 0.8, Math.PI / 2, 0.2, 0.25);
    if (o.trim) { const t = hex(o.trim); for (const ty of o.trimAt || [0.88]) { g.fillStyle = rgba(t); g.fillRect(x, y + ty * h, w, h * 0.07); g.fillStyle = rgba(shade(t, 0.45), 0.8); g.fillRect(x, y + ty * h, w, h * 0.015); g.fillStyle = rgba(shade(t, -0.5), 0.8); g.fillRect(x, y + (ty + 0.055) * h, w, h * 0.015); } }
    if (o.emblem) o.emblem(g, x + w / 2, y + h * (o.emY || 0.42), Math.min(w, h) * 0.22);
    P.topLight(0.15); P.edges(0.3, 0.08);
  },
  fur(P, o) {
    const base = hex(o.c || '#d9c8a8');
    P.fill(shade(base, -0.3)); P.blotch(base, 10, 0.3, 0.6);
    P.strokes(shade(base, 0.35), 260, 0.07, 1.2, Math.PI / 2, 0.9, 0.7);
    P.strokes(shade(base, -0.45), 160, 0.06, 1, Math.PI / 2, 0.9, 0.6);
    P.edges(0.25, 0.15);
  },
  bone(P, o) {
    const base = hex(o.c || '#e8dcc0');
    P.vgrad(shade(base, 0.2), shade(base, -0.35)); P.blotch(base, 8, 0.3, 0.4);
    P.strokes(shade(base, -0.35), 20, 0.4, 0.8, 0, 0.2, 0.4); P.specks(shade(base, -0.5), 20, 1, 0.4);
  },
  // skin with a face painted on the front (u = 0.5 faces +x in three.js spheres)
  face(P, o) {
    const {g, x, y, w, h} = P, skin = hex(o.skin || '#d9a77d');
    P.fill(skin); P.blotch(skin, 8, 0.3, 0.35);
    const cx = x + w * 0.5, ey = y + h * (o.eyeY || 0.5), sp = w * 0.055;
    // brow shadow, eyes, nose, mouth: painted, not modelled, the way classic RTS units are
    g.fillStyle = rgba(shade(skin, -0.35), 0.7); g.fillRect(cx - sp * 2.4, ey - h * 0.075, sp * 4.8, h * 0.05);
    for (const s of [-1, 1]) { g.fillStyle = '#f4efe6'; g.beginPath(); g.ellipse(cx + s * sp, ey, w * 0.022, h * 0.03, 0, 0, 7); g.fill(); g.fillStyle = o.eyes || '#2a2420'; g.beginPath(); g.arc(cx + s * sp, ey + h * 0.004, w * 0.012, 0, 7); g.fill(); }
    g.fillStyle = rgba(shade(skin, -0.3), 0.8); g.beginPath(); g.moveTo(cx, ey + h * 0.01); g.lineTo(cx - w * 0.016, ey + h * 0.1); g.lineTo(cx + w * 0.016, ey + h * 0.1); g.fill();
    g.fillStyle = rgba(shade(skin, 0.25), 0.6); g.fillRect(cx - w * 0.006, ey + h * 0.01, w * 0.01, h * 0.07);
    if (o.beard) {
      const b = hex(o.beard);
      g.fillStyle = rgba(b); g.beginPath(); g.moveTo(cx - w * 0.13, ey + h * 0.06); g.quadraticCurveTo(cx - w * 0.15, ey + h * 0.42, cx, ey + h * 0.48); g.quadraticCurveTo(cx + w * 0.15, ey + h * 0.42, cx + w * 0.13, ey + h * 0.06); g.quadraticCurveTo(cx, ey + h * 0.16, cx - w * 0.13, ey + h * 0.06); g.fill();
      const sub = Painter(g, cx - w * 0.15, ey + h * 0.06, w * 0.3, h * 0.42, 77); sub.strokes(shade(b, 0.35), 60, 0.4, 1, Math.PI / 2, 0.5, 0.6); sub.strokes(shade(b, -0.4), 50, 0.35, 1, Math.PI / 2, 0.5, 0.6);
      g.fillStyle = rgba(shade(b, -0.5)); g.fillRect(cx - w * 0.03, ey + h * 0.15, w * 0.06, h * 0.015);
    } else { g.strokeStyle = rgba(shade(skin, -0.45)); g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - w * 0.03, ey + h * 0.15); g.lineTo(cx + w * 0.03, ey + h * 0.15); g.stroke(); }
    if (o.paint) { g.fillStyle = rgba(o.paint, 0.8); for (const s of [-1, 1]) g.fillRect(cx + s * sp - w * 0.008 - (s < 0 ? 0 : 0), ey - h * 0.03, w * 0.016, h * 0.12); }
    if (o.hair) { const hc = hex(o.hair); g.fillStyle = rgba(hc); g.fillRect(x, y, w, h * (o.hairTo || 0.3)); const sub = Painter(g, x, y, w, h * (o.hairTo || 0.3), 5); sub.strokes(shade(hc, 0.3), 80, 0.3, 1.2, Math.PI / 2, 0.4, 0.6); }
    P.edges(0.15, 0.2);
  },
  // an eyeball: white with a big dark iris facing +x (u = 0.5 on a three.js sphere) and a catch-light
  eye(P, o) {
    const {g, x, y, w, h} = P; P.fill(o.white || '#f1ebe0');
    g.fillStyle = o.iris || '#3a2a1c'; g.beginPath(); g.ellipse(x + w * 0.5, y + h * 0.5, w * 0.11, h * 0.2, 0, 0, 7); g.fill();
    g.fillStyle = '#0c0806'; g.beginPath(); g.ellipse(x + w * 0.5, y + h * 0.5, w * 0.05, h * 0.1, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + w * 0.47, y + h * 0.43, w * 0.025, 0, 7); g.fill();
    const gr = g.createLinearGradient(0, y, 0, y + h * 0.5); gr.addColorStop(0, 'rgba(60,30,20,.55)'); gr.addColorStop(1, 'rgba(60,30,20,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h * 0.5);
  },
  gold(P, o) { MAT.metal(P, {c: o.c || '#e2b23e'}); P.specks('#fff4c0', 20, 1, 0.5); },
  rope(P, o) { const base = hex(o.c || '#a8895a'); P.fill(shade(base, -0.2)); P.strokes(shade(base, 0.3), 80, 0.12, 2, 0.8, 0.1, 0.8, 0.2); P.strokes(shade(base, -0.45), 60, 0.12, 1.2, 0.8, 0.1, 0.8, 0.2); },
  window(P) { const {g, x, y, w, h} = P; P.fill('#1a1612'); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,190,90,.0)'); gr.addColorStop(1, 'rgba(255,170,70,.35)'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.strokeStyle = '#5a4030'; g.lineWidth = Math.max(2, w * 0.08); g.strokeRect(x, y, w, h); },
};
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// An atlas: a square canvas cut into a grid of tiles; each named tile gets one material.
// Returns {canvas, tiles: name -> [u0, v0, u1, v1]} with v measured from the top (canvas convention).
function atlas(size, grid, spec, seed) {
  const c = canvas(size), g = c.getContext('2d'), cell = size / grid, tiles = {};
  let i = 0;
  for (const [name, mat, opt, span] of spec) {
    const [sw, sh] = span || [1, 1];
    // find the next free spot (simple row filling; spans must fit in the row)
    let col = i % grid, row = Math.floor(i / grid);
    if (col + sw > grid) { i += grid - col; col = 0; row++; }
    const x = col * cell, y = row * cell, w = cell * sw, h = cell * sh;
    const P = Painter(g, x, y, w, h, (seed || 1) * 1000 + i);
    MAT[mat](P, opt || {});
    const pad = 3 / size;
    tiles[name] = [x / size + pad, y / size + pad, (x + w) / size - pad, (y + h) / size - pad];
    i += sw;
    if (sh > 1) for (let r = 1; r < sh; r++) reserved.add((row + r) * grid + col);
    while (reserved.has(i)) i++;
  }
  reserved.clear();
  return {canvas: c, tiles};
}
const reserved = new Set();

/* ---------------- tileable ground textures ---------------- */
const PI2 = Math.PI * 2;
function groundTex(kind, size, seed) {
  const c = canvas(size), g = c.getContext('2d'), P = Painter(g, 0, 0, size, size, seed || 3, true);
  if (kind === 'grass') {
    P.fill('#5a7d32'); P.blotch('#6f9438', 40, 0.2, 0.5); P.blotch('#3f6526', 30, 0.18, 0.45); P.blotch('#86963f', 14, 0.15, 0.3);
    P.strokes('#8fb04a', 900, 0.035, 1.4, -Math.PI / 2, 0.9, 0.55, 0.6);
    P.strokes('#2f5420', 700, 0.03, 1.3, -Math.PI / 2, 0.9, 0.5, 0.5);
    P.specks('#c9c060', 50, 1.3, 0.6);
  } else if (kind === 'dirt') {
    P.fill('#9c7c52'); P.blotch('#b8955e', 40, 0.18, 0.5); P.blotch('#7a5f3e', 40, 0.15, 0.45);
    P.strokes('#6a5236', 200, 0.05, 1.2, 0, Math.PI, 0.35);
    for (let i = 0; i < 160; i++) { const x = P.R(), y = P.R(), r = 1.5 + P.R() * 4, cc = shade('#a8956e', (P.R() - 0.5) * 0.5); P.each(x, y, (cx, cy) => { g.fillStyle = 'rgba(40,30,20,.45)'; g.beginPath(); g.ellipse(cx + 1, cy + 1.5, r, r * 0.75, 0, 0, 7); g.fill(); g.fillStyle = rgba(cc); g.beginPath(); g.ellipse(cx, cy, r, r * 0.75, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,210,.35)'; g.beginPath(); g.ellipse(cx - r * 0.3, cy - r * 0.3, r * 0.4, r * 0.3, 0, 0, 7); g.fill(); }); }
  } else if (kind === 'mud') {
    // the trodden yard of the Thornmarch camp: damp earth pressed flat by hooves and feet, with ruts, prints, twigs and a few bone chips
    P.fill('#7f6348'); P.blotch('#967552', 34, 0.17, 0.5); P.blotch('#5f4733', 40, 0.14, 0.5); P.blotch('#8a5a40', 14, 0.12, 0.35); P.blotch('#4c392a', 16, 0.07, 0.45);
    P.strokes('#5a4431', 260, 0.018, 1.5, 0, Math.PI, 0.3); P.strokes('#947654', 260, 0.014, 1.3, 0, Math.PI, 0.3); P.blotch('#a08058', 26, 0.05, 0.3);
    const el = (x, y, a, b, t, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); };
    for (let i = 0; i < 26; i++) { const x = P.R(), y = P.R(), a = P.R() * 6.28, s = size / 512 * (6 + P.R() * 3.5); P.each(x, y, (cx, cy) => { for (const k of [-1, 1]) { const px = cx + Math.cos(a) * k * s * 0.5, py = cy + Math.sin(a) * k * s * 0.5; el(px + 1.2, py + 1.6, s * 0.95, s * 0.42, a + 1.57, 'rgba(170,138,98,.28)'); el(px, py, s * 0.9, s * 0.38, a + 1.57, 'rgba(58,42,30,.42)'); } }); }
    for (let i = 0; i < 70; i++) { const x = P.R(), y = P.R(), r = size / 512 * (1.5 + P.R() * 3), cc = shade('#8d7a62', (P.R() - 0.5) * 0.4); P.each(x, y, (cx, cy) => { el(cx + 1, cy + 1.5, r, r * 0.75, 0, 'rgba(36,26,18,.5)'); el(cx, cy, r, r * 0.75, 0, rgba(cc)); }); }
    for (let i = 0; i < 13; i++) { const x = P.R(), y = P.R(), a = P.R() * 3.14, l = size * (0.012 + P.R() * 0.022), bone = i % 5 === 0; P.each(x, y, (cx, cy) => { for (const [o, c, w] of [[1.5, 'rgba(36,26,18,.5)', 2.4], [0, bone ? '#c9b996' : '#5a4028', bone ? 2.4 : 1.8]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - Math.cos(a) * l + o, cy - Math.sin(a) * l + o); g.lineTo(cx + Math.cos(a) * l + o, cy + Math.sin(a) * l + o); g.stroke(); } }); }
  } else if (kind === 'cobble') {
    // worn paving: stones cut to fit each other, with sunken joints; close in tone, so that units stand out against them
    const n = 6, pts = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) pts.push([(j + (i % 2) * 0.5 + 0.5 + (P.R() - 0.5) * 0.62) / n % 1, (i + 0.5 + (P.R() - 0.5) * 0.5) / n, (P.R() - 0.5) * 0.17, (P.R() - 0.5) * 12, P.R() * 6.28]);
    const L = 16, V = Array.from({length: L * L * 3}, () => P.R()), nz = (x, y, f, o) => { const X = x * f, Y = y * f, a = Math.floor(X), b = Math.floor(Y), sm = t => t * t * (3 - 2 * t), u = sm(X - a), v = sm(Y - b), at = (p, q) => V[o * L * L + ((q % f + f) % f % L) * L + ((p % f + f) % f % L)]; return (at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v; };
    const im = g.createImageData(size, size), d = im.data, H = new Float32Array(size * size), ID = new Uint8Array(size * size), cl = (v, a, b) => Math.max(a, Math.min(b, v)), st = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size + (nz(x / size, y / size, 12, 0) - 0.5) * 0.022, v = y / size + (nz(x / size, y / size, 12, 1) - 0.5) * 0.022; let a = 9, b = 9, ia = 0, av = 0, bv = 0;
      pts.forEach(([px, py], i) => { let dx = u - px, dy = v - py; dx -= Math.round(dx); dy -= Math.round(dy); const q = dx * dx + dy * dy; if (q < a) { b = a; bv = av; a = q; av = [dx, dy]; ia = i; } else if (q < b) { b = q; bv = [dx, dy]; } });
      const w = Math.hypot(av[0] - bv[0], av[1] - bv[1]) || 1, e = (b - a) / (2 * w) * n;   // distance to the joint, in stone widths
      const f = nz(x / size, y / size, 8, 2) * 0.6 + nz(x / size, y / size, 16, 1) * 0.4; H[y * size + x] = st(0.02, 0.15, e) * (0.8 + f * 0.25); ID[y * size + x] = ia; }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = y * size + x, h = H[k], p = pts[ID[k]], gx = H[y * size + (x + 2) % size] - H[y * size + (x + size - 2) % size], gy = H[((y + 2) % size) * size + x] - H[((y + size - 2) % size) * size + x], light = cl(-(gx * 0.6 + gy) * 0.34, -0.2, 0.17), f = nz(x / size, y / size, 16, 0) - 0.5, gr = P.R() - 0.5, t = 1 + p[2] + light + f * 0.1 + gr * 0.05, m = st(0.15, 0.62, h), mo = st(0.55, 0.75, nz(x / size, y / size, 6, 2)) * (1 - m);
      const c1 = [172 + p[3], 161 + p[3] * 0.6, 137 - p[3] * 0.2], c0 = [120 - 16 * mo, 110 + 6 * mo, 90 - 18 * mo]; for (let q = 0; q < 3; q++) d[k * 4 + q] = (c0[q] * (1 - m) + c1[q] * m) * t; d[k * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
  } else if (kind === 'rock') {
    P.fill('#8a8274'); P.blotch('#a39a8a', 30, 0.2, 0.5); P.blotch('#655e54', 30, 0.18, 0.5);
    P.strokes('#4e4840', 120, 0.12, 1.5, 0.3, 0.6, 0.5); P.strokes('#c2b8a6', 100, 0.1, 1.2, 0.3, 0.6, 0.4);
  } else if (kind === 'water') {
    // not a picture but two layers for the water shader. Red: soft brushed ripples. Green: a web of light, as on a shallow stream bed
    P.fill('#808080'); P.blotch('#b0b0b0', 26, 0.2, 0.5); P.blotch('#505050', 26, 0.2, 0.5);
    P.strokes('#e8e8e8', 170, 0.13, 3.2, 0, 0.5, 0.42, 0.5); P.strokes('#383838', 170, 0.12, 3.2, 0, 0.5, 0.4, 0.5); P.strokes('#ffffff', 60, 0.07, 1.6, 0, 0.4, 0.7, 0.5);
    const n = 46, pts = Array.from({length: n}, () => [P.R(), P.R()]), im = g.getImageData(0, 0, size, size), d = im.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let a = 9, b = 9; const u = x / size + 0.012 * Math.sin(y / size * PI2 * 3), v = y / size + 0.012 * Math.sin(x / size * PI2 * 2);
      for (const [px, py] of pts) { let dx = Math.abs(u - px) % 1, dy = Math.abs(v - py) % 1; if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy; const q = Math.sqrt(dx * dx + dy * dy * 1.7); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
      const k = Math.max(0, 1 - (b - a) / 0.045), i = (y * size + x) * 4; d[i + 1] = 255 * (0.12 + 0.88 * k * k); d[i + 2] = d[i];
    }
    g.putImageData(im, 0, 0);
  }
  return c;
}

root.ValeArt = {rng, hex, rgba, shade, mixc, canvas, Painter, MAT, atlas, groundTex};
})(typeof window !== 'undefined' ? window : globalThis);
