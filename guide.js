// The arrow at the edge of the picture: it shows the way while the place the tutorial sends you to is out of sight.
(function () {
const $ = id => document.getElementById(id);
setInterval(() => {
  const a = $('guideArr'), box = $('tut'), at = !box.hidden ? VALE.guideAt : null; if (!at) { if (!a.hidden) a.hidden = true; return; }
  const p = R3.screenOf(at.x, at.y, 120), w = innerWidth, top = 70, bot = innerHeight - (document.documentElement.classList.contains('touch') ? 10 : $('console').offsetHeight) - 40, cx = w / 2, cy = (top + bot) / 2;
  const g = box.getBoundingClientRect(), under = (x, y, d) => x > g.left - d && x < g.right + d && y > g.top - d && y < g.bottom + d;
  const inside = !under(p.x, p.y, 20) && p.x > 30 && p.x < w - 30 && p.y > 50 && p.y < bot; a.hidden = inside; if (inside) return;
  const G = VALE.G, m = G.ents.find(e => e.id === G.me), dx = at.x - m.x, dy = (at.y - m.y) * 0.83;   // by map direction: far points behind the camera have no sensible screen position
  const k = Math.min((w / 2 - 50) / Math.max(1, Math.abs(dx)), (bot - top) / 2 / Math.max(1, Math.abs(dy)));
  const ax = cx + dx * k; let ay = cy + dy * k; if (under(ax, ay, 40)) ay = g.bottom + 45;   // never behind the panel
  a.style.left = ax + 'px'; a.style.top = ay + 'px'; a.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(dy, dx)}rad)`;
}, 50);
})();
