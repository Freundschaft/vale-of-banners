// First steps: a small panel that walks a new player through the first minutes, with a golden arrow over the place to go.
// It only watches the game, so it works alone and online.
(function () {
const $ = id => document.getElementById(id), KEY = 'vob-guide';
const TOUCH = document.documentElement.classList.contains('touch');
let step = 0, on = false, lastG = null, sig = '';
try { on = localStorage.getItem(KEY) !== 'done'; } catch (e) { /* storage is off */ }
const near = (list, m) => list.slice().sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
const STEPS = [
  {t: 'Learn a skill', m: 'Open <b>Shops</b> under the map and learn a skill: the first tap explains, the second one learns. You have 4 skill points, enough for two. Skills you cast then appear around the attack button: tap one, or pull it to aim.', d: 'Follow the golden arrow to the <b>Hall of Arms</b>, click it, then click a skill. You have 4 skill points, enough for two. Skills you cast go on <b>Q W E R T</b>: press the key, aim, then click. Others always work.',
    ok: m => m.skills.length > 0, at: (m, P) => P.shops[m.team].arms},
  {t: 'Buy a soldier', m: 'Open <b>Shops</b> again. The last four pictures are your <b>barracks</b>: buy a soldier there. From then on it marches with <b>every</b> wave.', d: 'Click a <b>barracks</b> while your hero stands near it, and buy a soldier. From then on it marches with <b>every</b> wave.',
    ok: m => (m.spent || 0) > 0, at: (m, P) => near(P.barracks(m.team), m)},
  {t: 'Go to the front', m: 'Walk with the <b>left thumb</b>, attack with the large button; pull it towards an enemy to pick that one, or tap the portrait of an enemy hero. Follow the arrow and stay behind your soldiers: towers hit hard.', d: '<b>Right-click</b> to walk. Press <b>A</b>, then left-click, to walk and attack everything on the way. Stay behind your soldiers: towers hit hard.',
    ok: (m, P) => Math.hypot(m.x - P.fount[m.team].x, m.y - P.fount[m.team].y) > 1500, at: (m, P) => P.front(m)},
  {t: 'Earn gold', d: m => `Gold comes from the <b>killing blow</b>. Hit enemy soldiers when they are nearly dead. <span class="gold">${Math.min(3, m.ck)} of 3</span>`,
    ok: m => m.ck >= 3},
  {t: 'Go home and shop', m: 'With 260 gold or more, tap the round <b>recall</b> button away from enemies and stand still for 3 seconds. Then open <b>Shops</b> and buy something for your hero. Your fountain heals you.', d: 'With 260 gold or more, press <b>B</b> away from enemies and stand still for 3 seconds. Then click the <b>Curio Shop</b> and buy something for your hero. Your fountain heals you.',
    ok: m => m.items.some(Boolean), at: (m, P) => P.shops[m.team].curio},
  {t: 'Clear a creature camp', d: 'Creatures sleep in the woods, at the rings on the minimap. They give gold and experience, and only fight when you attack them. Try one from about level 2.',
    ok: m => (m.wn || 0) > 0, at: (m, P) => { const l = P.camps(m); return l.length ? near(l, m) : null; }},
  {t: 'You are ready', d: 'Break the towers, then the enemy <b>castle</b>, to win. The <b>Elder Stone</b> at home teaches special skills from minute 8 and ultimates from minute 12. The best items are sold between the lanes. Point at anything to read what it does.', last: 1},
];
function stop() { on = false; $('guide').hidden = true; R3.setGuide(null); VALE.guideAt = null; try { localStorage.setItem(KEY, 'done'); } catch (e) { /* storage is off */ } }
function start() { on = true; step = 0; sig = ''; try { localStorage.removeItem(KEY); } catch (e) { /* storage is off */ } }
function tick() {
  const G = VALE.G, m = G && G.ents.find(e => e.id === G.me), P = VALE.places;
  if (G !== lastG) { lastG = G; step = 0; sig = ''; }
  const show = !!(on && m && !G.tut && !G.over && $('end').hidden && $('pick').hidden);
  if ($('guide').hidden === show) $('guide').hidden = !show;
  if (!show) { if (!(G && G.tut)) { R3.setGuide(null); VALE.guideAt = null; } return; }
  while (STEPS[step].ok && STEPS[step].ok(m, P)) step++;
  const s = STEPS[step], d = typeof s.d === 'function' ? s.d(m) : s.d, k = step + d;
  if (k !== sig) { sig = k; $('guideN').textContent = `${step + 1} of ${STEPS.length}`; $('guideT').textContent = s.t; $('guideD').innerHTML = TOUCH ? s.m || d.replace(/\bclick/g, 'tap') : d; $('guideGo').textContent = s.last ? 'Got it' : 'Skip this step'; $('guideX').hidden = !!s.last; }
  const at = s.at && !m.dead ? s.at(m, P) : null; R3.setGuide(at || null); VALE.guideAt = at || null;
}
$('guideGo').addEventListener('click', () => { if (STEPS[step].last) stop(); else { step++; tick(); } $('guideGo').blur(); });
$('guideX').addEventListener('click', stop);
$('guideBtn').addEventListener('click', () => { start(); $('resume').click(); });
setInterval(tick, 250);
// the place to go is outside the picture: a pointer at the edge shows the way
setInterval(() => {
  const a = $('guideArr'), box = $('guide').hidden ? $('tut') : $('guide'), at = !box.hidden ? VALE.guideAt : null; if (!at) { if (!a.hidden) a.hidden = true; return; }
  const p = R3.screenOf(at.x, at.y, 120), w = innerWidth, top = 70, bot = innerHeight - (document.documentElement.classList.contains('touch') ? 10 : $('console').offsetHeight) - 40, cx = w / 2, cy = (top + bot) / 2;
  const g = box.getBoundingClientRect(), under = (x, y, d) => x > g.left - d && x < g.right + d && y > g.top - d && y < g.bottom + d;
  const inside = !under(p.x, p.y, 20) && p.x > 30 && p.x < w - 30 && p.y > 50 && p.y < bot; a.hidden = inside; if (inside) return;
  const G = VALE.G, m = G.ents.find(e => e.id === G.me), dx = at.x - m.x, dy = (at.y - m.y) * 0.83;   // by map direction: far points behind the camera have no sensible screen position
  const k = Math.min((w / 2 - 50) / Math.max(1, Math.abs(dx)), (bot - top) / 2 / Math.max(1, Math.abs(dy)));
  let ax = cx + dx * k; const ay = cy + dy * k; if (under(ax, ay, 40)) ax = g.left - 45;   // never behind the panel
  a.style.left = ax + 'px'; a.style.top = ay + 'px'; a.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(dy, dx)}rad)`;
}, 50);
window.GUIDE = {start, stop, get step() { return step; }, get on() { return on; }};
})();
