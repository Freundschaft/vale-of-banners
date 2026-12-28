// The tutorial: the real valley, but nothing in it moves until a lesson needs it. Brannoc explains, the player does, and a step ends when it is done.
// A step is something to read (go: the button) or something to do (todo + ok). cam: where the camera flies to. m: the text on phones and tablets.
(function () {
const $ = id => document.getElementById(id), TOUCH = document.documentElement.classList.contains('touch');
const HERO = 'varka', P = () => VALE.places, me = () => VALE.G && VALE.G.ents.find(e => e.id === VALE.G.me);
const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r, tier = (m, id) => (m.skills.find(s => s.id === id) || {l: 0}).l;
const K = k => `<kbd>${k}</kbd>`, keyOf = id => { const s = me() && me().skills.find(x => x.id === id); return 'QWERT'[s ? s.s : 0]; };
// where the shops still teach
const taught = m => near(m, P().fount[0], 455) || Object.values(P().shops[0]).some(s => near(m, s, 195));
let dummies = [];
const alive = () => dummies.filter(d => !d.dead);
function straw(list, hp) { for (const d of alive()) d.dead = 1; dummies = list.map(([x, y]) => VALE.tut.dummy(x, y, hp)); }
const PLAZA = [[540, 2825], [610, 2850], [570, 2905]], YARD = [[585, 2965], [650, 2985], [605, 3035]], ROAD = {x: 1090, y: 3150};
// if they all fell to plain blows, a fresh set stands up
const again = (spots, hp, id) => m => { if (!alive().length && !(m.cds[id] > 0)) straw(spots, hp); };
const hitBy = id => m => m.cds[id] > 0 && alive().length < 2;

const LESSONS = [
  {n: 'The goal', steps: [
    {d: 'Ah, the new one! I am Brannoc, and I command the Sunward army. Give me a few minutes and you will know your way around this valley.', go: 'I am ready'},
    {d: 'This is <b>our castle</b>. If it falls, we have lost. Keep that in mind.', cam: () => P().castle[0]},
    {d: '<b>Three roads</b> lead to the enemy. Soldiers from both sides march down them every 45 seconds and meet in the middle. On their own they only hold each other back. That is why we need a hero.', cam: () => ({x: P().lane[4][0], y: 3150}), road: 1},
    {d: '<b>Towers</b> guard every road, and they hit hard. Let your soldiers walk in front and take the shots.', cam: () => P().tower(1).sort((a, b) => a.x - b.x)[0], road: 1},
    {d: 'And this is where we are going: <b>the enemy castle</b>. Destroy it and we win. That is the whole plan!', cam: () => P().castle[1], road: 1, go: 'Understood'},
  ]},
  {n: 'Walking and fighting', steps: [
    {d: 'This is you: <b>Varka</b>. The camera stays with you wherever you go. So, first things first.', go: 'Continue'},
    {d: `Point at the ground and press the <b>right mouse button</b>. You can also hold it down.`, m: 'Put your <b>left thumb</b> down at the lower left and pull in the direction you want to go.', todo: 'Walk to the golden arrow',
      at: () => ({x: 575, y: 3225}), ok: m => near(m, {x: 575, y: 3225}, 75)},
    {d: 'For long ways there is the <b>map</b> at the bottom left. Click a spot on it and you walk there by yourself, around everything in between.', m: 'Now out through the front, onto the road. The golden circle on the <b>map</b> shows where it is.', todo: 'Go to the road in front of the castle',
      at: () => ROAD, ok: m => near(m, ROAD, 130)},
    {d: 'See the straw man? <b>Right-click</b> it. You walk up to it and keep hitting until it falls.', m: 'See the straw man? Walk up to it and press the <b>large button</b> with the crossed swords.', todo: 'Knock down the straw dummy',
      on: () => straw([[1330, 3120]], 150), at: () => alive()[0], ok: () => !alive().length},
    {d: `Now three at once. Press ${K('A')}, then <b>left-click</b> on the ground behind them. You walk there and attack everything on the way. This is how you go into battle!`, m: 'Now three at once. Keep the <b>large button</b> pressed: you attack whatever is closest.', todo: 'Knock down all three dummies',
      on: () => straw([[1500, 3115], [1570, 3175], [1640, 3120]], 90), at: () => alive()[0], ok: () => !alive().length},
  ]},
  {n: 'Skills', steps: [
    {d: 'Good arm! But a hero needs more than an axe. You have <b>4 skill points</b>, and you get 2 more with every level. The skill shops around our fountain teach you what to do with them.', go: 'Show me'},
    {d: 'The <b>Hall of Arms</b> teaches fighting. It stands in our base, just above the fountain. <b>Left-click</b> it.', m: 'The <b>Hall of Arms</b> teaches fighting. Go home to our base and open <b>Shops</b> under the map.', todo: 'Open the Hall of Arms',
      at: m => TOUCH && taught(m) ? null : P().shops[0].arms, btn: 1, ok: m => VALE.sel === 'arms' && taught(m)},
    {d: 'Everything it teaches is at the <b>bottom right</b>. Point at a picture to read what it does. Click <b>Whirl</b>: it hits everyone around you.', m: 'These are its skills. Tap <b>Whirl</b> once to read what it does, and once more to learn it: it hits everyone around you.', todo: 'Learn Whirl for 2 skill points', only: 'whirl',
      hot: c => c.buy === 's:whirl', at: m => taught(m) && (TOUCH || VALE.sel === 'arms') ? null : P().shops[0].arms, btn: 1, ok: m => tier(m, 'whirl') > 0},
    {d: () => `Whirl is now on ${K(keyOf('whirl'))}. It costs mana, the blue bar, and needs 8 seconds before you can use it again. Stand <b>between the dummies</b>, then press ${K(keyOf('whirl'))}.`, m: 'Whirl is now beside the attack button. It costs mana (the blue bar) and needs 8 seconds to come back. Stand <b>between the dummies</b> and tap it.', todo: 'Hit the dummies with Whirl',
      on: () => { VALE.select('hero'); straw(PLAZA, 55); }, tick: again(PLAZA, 55, 'whirl'), hot: c => c.slot !== undefined && c.slot === (me().skills.find(s => s.id === 'whirl') || {}).s, at: m => near(m, {x: 573, y: 2862}, 60) ? null : {x: 573, y: 2862}, ok: hitBy('whirl')},
    {d: 'Ha, straw everywhere! You have 2 points left. Some skills need <b>aiming</b>. Click the Hall of Arms again and learn <b>Lunge</b>, a leap into the enemy.', m: 'Ha, straw everywhere! You have 2 points left. Some skills need <b>aiming</b>. Open <b>Shops</b> again and learn <b>Lunge</b>, a leap into the enemy.', todo: 'Learn Lunge for 2 skill points', only: 'lunge',
      hot: c => c.buy === 's:lunge', at: m => taught(m) && (TOUCH || VALE.sel === 'arms') ? null : P().shops[0].arms, btn: 1, ok: m => tier(m, 'lunge') > 0},
    {d: () => `New dummies, down beside the castle! Press ${K(keyOf('lunge'))}: a circle shows where you will land. Move it onto them and <b>left-click</b>.`, m: 'New dummies, down beside the castle! <b>Pull</b> the Lunge button towards them: a circle shows where you will land. Let go to jump.', todo: 'Leap into the dummies with Lunge',
      on: () => { VALE.select('hero'); straw(YARD, 40); }, tick: again(YARD, 40, 'lunge'), hot: c => c.slot !== undefined && c.slot === (me().skills.find(s => s.id === 'lunge') || {}).s, at: () => ({x: 612, y: 2993}), ok: hitBy('lunge')},
    {d: 'Now you fight like a hero! From here on it gets serious: soldiers, gold and towers. <b>Those lessons are still being built</b>, but this is enough to try a real match.', go: 'Play a real match', end: 1},
  ]},
];

let L = 0, i = 0, on = false, since = 0, done = 0, fly = null, camAt = null, shownAt = 0, len = 0;
const step = () => LESSONS[L].steps[i], text = s => { const d = TOUCH && s.m || s.d; return typeof d === 'function' ? d() : d; };

function begin(l) {
  if (!VALE.ready) { VALE.onReady = () => { VALE.onReady = null; begin(l); }; for (const b of $('tutMenu').querySelectorAll('button')) b.disabled = true; $('tutWait').textContent = 'Starts as soon as the valley is ready…'; return; }
  for (const b of $('tutMenu').querySelectorAll('button')) b.disabled = false; $('tutWait').textContent = WELCOME;
  VALE.tut.begin(HERO); dummies = []; on = true; camAt = null; document.documentElement.classList.add('tut');
  open(l, 0);
}
function open(l, n) {
  L = l; i = n; since = performance.now(); done = 0; const s = step(), G = VALE.G, m = me();
  G.tutOk = s.only || (tier(m, 'whirl') ? 'lunge' : 'whirl');   // the points are meant for these two
  if (s.only && !tier(m, s.only)) m.ap = Math.max(m.ap, 2);   // never stuck for want of points
  if (s.on) s.on(m);
  // the camera flies while he talks, and comes home afterwards
  if (s.cam) { const from = camAt || {x: m.x, y: m.y}, to = s.cam(); fly = {pts: s.road ? along(from, to) : [from, to], t: 0}; fly.len = size(fly.pts); fly.dur = Math.min(5, 0.8 + fly.len / 900); VALE.reveal = true; }
  else { fly = null; camAt = null; R3.peek(null); VALE.reveal = false; }
  const h = text(s), box = $('tut'); box.className = s.todo ? 'task' : 'talk'; box.hidden = false;
  $('tutN').textContent = `Lesson ${L + 1} of ${LESSONS.length} · ${LESSONS[L].n}`; $('tutD').innerHTML = h; $('tutQ').textContent = s.todo || '';
  $('tutGo').hidden = !!s.todo; $('tutGo').textContent = s.go || 'Continue'; $('tutSkip').hidden = !s.todo; if (!s.todo) $('tutGo').focus({preventScroll: true});
  shownAt = performance.now(); len = $('tutD').textContent.length * 52;
}
function next() {
  if (step().end) { close(); VALE.menuStep('solo'); return; }
  const m = me(); if (step().todo && step().only && !tier(m, step().only)) { m.ap -= 2; m.skills.push({id: step().only, l: 1, s: m.skills.length}); }   // skipped: he hands it over
  if (i + 1 < LESSONS[L].steps.length) open(L, i + 1); else { try { localStorage.setItem('vob-tut', String(L + 1)); } catch (e) { /* storage is off */ } if (L + 1 < LESSONS.length) open(L + 1, 0); }
}
function stop() { on = false; $('tut').hidden = true; VALE.reveal = false; R3.peek(null); R3.setGuide(null); VALE.guideAt = null; document.documentElement.classList.remove('tut'); point(null); $('shopBtn').classList.remove('point'); menu(); }
function close() { stop(); VALE.tut.quit(); }

/* the camera follows the middle road from one place to the next */
const size = pts => pts.reduce((s, p, k) => k ? s + Math.hypot(p.x - pts[k - 1].x, p.y - pts[k - 1].y) : 0, 0);
function along(a, b) {
  const R = P().lane.map(([x, y]) => ({x, y})), at = p => R.reduce((q, r, k) => Math.hypot(r.x - p.x, r.y - p.y) < Math.hypot(R[q].x - p.x, R[q].y - p.y) ? k : q, 0), i0 = at(a), i1 = at(b);
  return [a, ...R.slice(i0 + 1, i1), b];
}
function camera(dt) {
  if (!fly) return; fly.t = Math.min(1, fly.t + dt / fly.dur); const e = fly.t * fly.t * (3 - 2 * fly.t); let d = e * fly.len;
  camAt = fly.pts[fly.pts.length - 1];
  for (let k = 1; k < fly.pts.length; k++) { const p = fly.pts[k - 1], q = fly.pts[k], n = Math.hypot(q.x - p.x, q.y - p.y); if (d <= n) { camAt = {x: p.x + (q.x - p.x) * (n ? d / n : 1), y: p.y + (q.y - p.y) * (n ? d / n : 1)}; break; } d -= n; }
  R3.peek(camAt);
}
function point(f) { for (const b of $('cmd').children) b.classList.toggle('point', !!(f && b._c && f(b._c))); }

let last = 0;
VALE.beforePortrait = () => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!on) return; const G = VALE.G, m = me(); if (!G || !G.tut || !m) { stop(); return; }
  if (!G.paused) camera(dt);
  const u = now - shownAt, talk = u < len && !G.paused ? Math.max(0, 0.35 + 0.4 * Math.sin(u / 52) + 0.3 * Math.sin(u / 131 + 1)) * (Math.sin(u / 610) > -0.8 ? 1 : 0) : 0;
  R3.sideBust($('tutC'), $('port'), 'brannoc', talk);
};
setInterval(() => {
  if (!on || !me() || VALE.G.paused) return; const s = step(), m = me();
  if (s.tick && !done) s.tick(m);
  const at = !done && s.at ? s.at(m) : null; R3.setGuide(at || null); VALE.guideAt = at || null; point(!done && s.hot); $('shopBtn').classList.toggle('point', !!(TOUCH && !done && s.btn && VALE.sel !== 'arms'));
  if (at && !TOUCH) {   // never in front of the place he sends you to
    const b = $('tut'), w = b.offsetWidth + 40, h = b.offsetTop + b.offsetHeight + 60, q = R3.screenOf(at.x, at.y, 30), R = b.classList.contains('right');
    if (q.y < h && q.y > b.offsetTop - 90 && (R ? q.x > innerWidth - w : q.x < w)) b.classList.toggle('right', !R);
  }
  if (!s.todo) return;
  if (s.only && !done) { const q = taught(m) ? s.todo : 'Too far away: walk back to the Hall of Arms'; if ($('tutQ').textContent !== q) $('tutQ').textContent = q; }
  // a moment to enjoy it, then on
  if (!done && performance.now() - since > 600 && s.ok(m)) { done = performance.now(); $('tut').classList.add('good'); $('tutQ').textContent = '✓ ' + s.todo; R3.sfx('level'); }
  if (done && performance.now() - done > 1300) next();
}, 100);
$('tutGo').addEventListener('click', () => { $('tutGo').blur(); if (on) next(); });
$('tutSkip').addEventListener('click', () => { $('tutSkip').blur(); if (on && !done) next(); });
$('tutX').addEventListener('click', () => { $('tutX').blur(); close(); });
$('quitBtn').addEventListener('click', () => { if (on) stop(); });

/* the list of lessons in the menu; until all of them are there, only with ?tutorial in the address */
const WELCOME = 'Learn the game step by step, with nobody trying to kill you.';
function menu() {
  let far = 0; try { far = +localStorage.getItem('vob-tut') || 0; } catch (e) { /* storage is off */ }
  $('tutMenu').innerHTML = `<p id="tutWait">${WELCOME}</p>` + LESSONS.map((l, k) => `<button class="btn" type="button" data-l="${k}">${far > k ? '✓ ' : ''}${k + 1}. ${l.n}</button>`).join('');
}
$('tutMenu').addEventListener('click', ev => { const b = ev.target.closest('[data-l]'); if (b) begin(+b.dataset.l); });
if (/[?&]tutorial\b/.test(location.search)) { menu(); $('tutMenu').hidden = false; $('mHelp').textContent = 'Tutorial'; $('tutMenu').parentNode.querySelector('.mh').textContent = 'Tutorial'; }
window.TUTORIAL = {begin, next, get at() { return [L, i, done ? 1 : 0].join(); }};
})();
