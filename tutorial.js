// The tutorial: the real valley, but nothing in it moves until a lesson needs it. Brannoc explains, the player does, and a step ends when it is done.
// A step is something to read (go: the button) or something to do (todo + ok). cam: where the camera flies to. m: the text on phones and tablets.
// on: once at the start, tick: ten times a second, shop: the shop it is about, hot: the button to press. from: where a lesson begins when it is picked in the menu.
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

/* the later lessons: the middle road with soldiers on it */
const FRONT = {x: 3800, y: 2050}, SAFE = {x: 3560, y: 2150}, MEET = {x: 4250, y: 2900}, CAMP = {x: 1560, y: 2200}, SMITH = {x: 2994, y: 2308};
let base = {}, empty = 0;
const sum = o => Object.values(o).reduce((a, b) => a + b, 0), army = () => sum(VALE.G.counts[0]), ranks = () => sum(VALE.G.arm[0]), skills = () => me().skills.reduce((a, s) => a + s.l, 0), things = () => me().items.reduce((a, x) => a + (x ? x.c || 1 : 0), 0);
const yard = () => P().barracks(0).find(b => b.bk === 'yard' && b.lane === 1), canBuy = m => near(m, yard(), 590) || near(m, P().fount[0], 455);
const towers = () => P().tower(1).sort((a, b) => a.x - b.x), goal = () => towers()[0];
const lead = () => VALE.tut.soldiers(0).sort((a, b) => b.x - a.x)[0];
const foe = m => VALE.tut.soldiers(1).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0] || FRONT;
const shopAt = k => m => taught(m) && (TOUCH || VALE.sel === k) ? null : P().shops[0][k];
// a small battle that goes on until he has learned from it
function battle() {
  const T = VALE.tut; if (T.soldiers(0).length < 3) T.wave(0, {x: 3580, y: 2300, wp: 3});
  if (T.soldiers(1).length) empty = 0; else if (++empty > 12) { empty = 0; T.wave(1, {x: 4250, y: 2420, wp: 5}); }
}
// our soldiers wait at the front until there is somebody to fight, instead of marching on into the towers
function wait(on) { for (const e of VALE.tut.soldiers(0)) { if (e.ms0 === undefined) e.ms0 = e.ms; e.ms = on && e.x > 3900 && !e.tgt ? 0 : e.ms0; } }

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
      at: m => TOUCH && taught(m) ? null : P().shops[0].arms, shop: 'arms', ok: m => VALE.sel === 'arms' && taught(m)},
    {d: 'Everything it teaches is at the <b>bottom right</b>. Point at a picture to read what it does. Click <b>Whirl</b>: it hits everyone around you.', m: 'These are its skills. Tap <b>Whirl</b> once to read what it does, and once more to learn it: it hits everyone around you.', todo: 'Learn Whirl for 2 skill points', only: 'whirl',
      hot: c => c.buy === 's:whirl', at: m => taught(m) && (TOUCH || VALE.sel === 'arms') ? null : P().shops[0].arms, shop: 'arms', ok: m => tier(m, 'whirl') > 0},
    {d: () => `Whirl is now on ${K(keyOf('whirl'))}. It costs mana, the blue bar, and needs 8 seconds before you can use it again. Stand <b>between the dummies</b>, then press ${K(keyOf('whirl'))}.`, m: 'Whirl is now beside the attack button. It costs mana (the blue bar) and needs 8 seconds to come back. Stand <b>between the dummies</b> and tap it.', todo: 'Hit the dummies with Whirl',
      on: () => { VALE.select('hero'); straw(PLAZA, 55); }, tick: again(PLAZA, 55, 'whirl'), hot: c => c.slot !== undefined && c.slot === (me().skills.find(s => s.id === 'whirl') || {}).s, at: m => near(m, {x: 573, y: 2862}, 60) ? null : {x: 573, y: 2862}, ok: hitBy('whirl')},
    {d: 'Ha, straw everywhere! You have 2 points left. Some skills need <b>aiming</b>. Click the Hall of Arms again and learn <b>Lunge</b>, a leap into the enemy.', m: 'Ha, straw everywhere! You have 2 points left. Some skills need <b>aiming</b>. Open <b>Shops</b> again and learn <b>Lunge</b>, a leap into the enemy.', todo: 'Learn Lunge for 2 skill points', only: 'lunge',
      hot: c => c.buy === 's:lunge', at: m => taught(m) && (TOUCH || VALE.sel === 'arms') ? null : P().shops[0].arms, shop: 'arms', ok: m => tier(m, 'lunge') > 0},
    {d: () => `New dummies, down beside the castle! Press ${K(keyOf('lunge'))}: a circle shows where you will land. Move it onto them and <b>left-click</b>.`, m: 'New dummies, down beside the castle! <b>Pull</b> the Lunge button towards them: a circle shows where you will land. Let go to jump.', todo: 'Leap into the dummies with Lunge',
      on: () => { VALE.select('hero'); straw(YARD, 40); }, tick: again(YARD, 40, 'lunge'), hot: c => c.slot !== undefined && c.slot === (me().skills.find(s => s.id === 'lunge') || {}).s, at: () => ({x: 612, y: 2993}), ok: hitBy('lunge')},
    {d: 'Now you fight like a hero! But nobody wins alone in this valley. Time to meet your soldiers.', go: 'Continue'},
  ]},
  {n: 'Soldiers', steps: [
    {d: 'This is a <b>Muster Yard</b>, one of our barracks. Four kinds of them stand along every road, and each trains different soldiers.', cam: () => yard()},
    {d: 'Here is the most important thing I can teach you: a soldier you buy comes back with <b>every wave</b>, on <b>all three roads</b>, until the end of the battle. You pay only once!', cam: () => yard(), go: 'I will remember that'},
    {d: 'So let us buy one. Walk to the <b>Muster Yard</b> beside the road and <b>left-click</b> it.', m: 'So let us buy one. Walk to the <b>Muster Yard</b> beside the road, open <b>Shops</b> and tap its picture.', todo: 'Open the Muster Yard', shop: 'bk:yard',
      at: m => canBuy(m) && (TOUCH || VALE.sel === 'bk:yard') ? null : yard(), ok: m => VALE.sel === 'bk:yard' && canBuy(m)},
    {d: 'Point at a soldier to read what it is good at. The <b>Pikeman</b> is cheap and holds the line. Click it to buy one.', m: 'Tap a soldier once to read what it is good at, and once more to buy it. The <b>Pikeman</b> is cheap and holds the line.', todo: 'Buy a Pikeman', shop: 'bk:yard',
      on: m => { m.gold = Math.max(m.gold, 300); }, hot: c => c.buy === 'u:pike', at: m => canBuy(m) && (TOUCH || VALE.sel === 'bk:yard') ? null : yard(), ok: () => army() > base.army},
    {d: 'There they are, and yours is among them! Go with them to the front. Stay beside them or behind them, <b>never far ahead</b>.', todo: 'March to the front with your soldiers', safe: {x: 2500, y: 3150},
      on: () => { VALE.select('hero'); VALE.tut.wave(0); }, at: m => near(m, FRONT, 900) ? FRONT : lead() || FRONT, ok: m => near(m, FRONT, 260)},
  ]},
  {n: 'Gold and experience', from: FRONT, steps: [
    {d: 'This is the front. The soldiers fight without your orders. You are here for two things: <b>gold</b> and <b>experience</b>.', on: () => { if (VALE.tut.soldiers(0).length < 3) VALE.tut.wave(0, {x: 3800, y: 2060, wp: 4}); }},
    {d: 'Gold comes from the <b>killing blow</b>. It is yours only if you strike last, so hit the ones that are <b>nearly dead</b>. Here they come!', todo: m => `Land 3 killing blows (${Math.min(3, m.ck - base.ck)} of 3)`, safe: SAFE,
      tick: battle, at: foe, ok: m => m.ck - base.ck >= 3},
    {d: 'You get <b>experience</b> for every enemy that falls near you, no matter who killed it. When the bar over your numbers is full, you go up a level: stronger, and with <b>2 more skill points</b>.', m: 'You get <b>experience</b> for every enemy that falls near you, no matter who killed it. With enough of it you go up a level: stronger, and with <b>2 more skill points</b>.',
      todo: () => `Reach level ${base.lvl + 1}`, safe: SAFE, on: m => { m.xp = Math.max(m.xp, VALE.tut.need(m.lvl) - 110); }, tick: battle, at: foe, ok: m => m.lvl > base.lvl},
    {d: 'Well fought! Now look at this: an <b>enemy tower</b>. It shoots further than any hero, and alone you will not last long.', cam: () => goal(), road: 1},
    {d: 'But a tower shoots at <b>soldiers first</b>. So let them walk in front, and hit it while it is busy with them. Are the soldiers gone? Then <b>step back</b> and wait for the next wave.', cam: () => goal(), road: 1, go: 'Soldiers first, then me'},
  ]},
  {n: 'Going home', from: FRONT, steps: [
    {d: `You are hurt, and your purse is full. Time to go home! Press ${K('B')} and <b>stand still</b> for 3 seconds. If you walk or get hit, you have to start again.`, m: 'You are hurt, and your purse is full. Time to go home! Tap the round <b>recall</b> button beside your left thumb and <b>stand still</b> for 3 seconds.', todo: 'Recall to the fountain',
      on: m => { VALE.tut.clear(1); if (taught(m)) { m.x = FRONT.x; m.y = FRONT.y; } m.hp = m.mhp * 0.35; m.recallCd = 0; }, hot: c => c.act === 'recall', pad: 1, ok: m => !m.recall && near(m, P().fount[0], 455)},
    {d: 'Our <b>fountain</b> gives you back health and mana, faster than anything else. Never fight on with your last drop of blood: the way home is quicker than dying.', todo: 'Stay at the fountain until you are healed',
      at: m => near(m, P().fount[0], 340) ? null : P().fount[0], ok: m => m.hp > m.mhp * 0.97 && near(m, P().fount[0], 455)},
    {d: 'You have skill points again. You can spend them on something new or make a skill you know <b>stronger</b>. Open the <b>Hall of Arms</b> and raise <b>Whirl</b> to level 2.', todo: 'Spend 2 skill points', shop: 'arms',
      on: m => { m.ap = Math.max(m.ap, 2); }, hot: c => c.buy === 's:whirl', at: shopAt('arms'), ok: () => skills() > base.skills},
    {d: 'Now the gold. The <b>Curio Shop</b> sells equipment for you. The <b>Iron Gauntlets</b> are a good start: 8 more damage with every blow.', todo: 'Buy something in the Curio Shop', shop: 'curio',
      on: m => { m.gold = Math.max(m.gold, 260); if (!m.items.includes(null)) m.items[5] = null; }, hot: c => c.buy === 'i:gaunt', at: shopAt('curio'), ok: () => things() > base.things},
    {d: 'And the <b>Armory</b> makes <b>all</b> our soldiers stronger at once: better weapons, thicker plates, more health. The more soldiers we have, the more it is worth.', todo: 'Buy an upgrade in the Armory', shop: 'armory',
      on: m => { m.gold = Math.max(m.gold, 180); }, hot: c => c.buy === 'a:wpn', at: shopAt('armory'), ok: () => ranks() > base.ranks},
    {d: 'That is the rhythm of this war: <b>fight, go home, spend everything, go back</b>. Gold in your purse wins nothing!', on: () => VALE.select('hero'), go: 'Continue'},
  ]},
  {n: 'The woods', steps: [
    {d: 'Between the roads lie the woods, and <b>creatures</b> sleep there. On the map their camps are the orange rings. They leave you alone until you hit them.', on: () => VALE.tut.camp(0), cam: () => CAMP},
    {d: 'They bring gold and experience, so a camp is a good way to use the time between two waves. Clear this one! And use your skills: <b>Whirl</b> hits them all.', todo: () => `Clear the camp (${3 - VALE.G.camps[0].n} of 3)`, safe: {x: 1330, y: 2420},
      at: () => CAMP, ok: () => !VALE.G.camps[0].n},
    {d: 'Good hunting! There is one more secret in the woods: <b>hidden shops</b>, the teal diamonds on the map. The closest is the <b>Runesmith</b>.', todo: 'Find the Runesmith', at: () => SMITH, ok: m => near(m, SMITH, 250)},
    {d: 'You buy the best things in the valley here, and only here: weapons, armour, strong draughts. They cost a fortune, so save up. And watch your back, <b>the enemy shops here too</b>.', go: 'Continue'},
  ]},
  {n: 'The final test', from: {x: 4000, y: 2050}, steps: [
    {d: 'Now show me what you have learned. This <b>enemy tower</b> is badly damaged, and the one beside it has already fallen. I want it gone.', cam: () => goal(), road: 1,
      on: () => { const [a, b] = towers(); if (!a.dead) a.hp = Math.min(a.hp, 1000); if (!b.dead) VALE.tut.ruin(b); }},
    {d: 'Your soldiers gather at the bend of the road. Meet them there first.', todo: 'Meet your soldiers', at: () => MEET, ok: m => near(m, MEET, 220)},
    {d: 'Forward! Let them take the shots, then strike. If you run in alone, it will hurt.', todo: 'Bring down the tower', safe: MEET, fell: 'The tower got you! Let the soldiers go first.',
      on: () => { VALE.tut.wave(0, {x: 4250, y: 3120, wp: 5}, {pike: 2, sling: 1}); VALE.tut.wave(1, {x: 4960, y: 4120, wp: 3}); },
      tick: m => { if (!goal().dead && !near(m, goal(), 700)) goal().hp = Math.max(goal().hp, 400);   // the last blows are for the player
        if (VALE.tut.soldiers(0).length < 3) VALE.tut.wave(0, {x: 4250, y: 3120, wp: 5}, {pike: 2, sling: 1}); }, at: () => goal(), ok: () => goal().dead},
    {d: 'It is down! Do that until their <b>castle</b> falls, and the valley is ours. Everything I told you is ' + (TOUCH ? 'under <b>Menu</b>, How to play' : `in the <b>Quests</b> window (${K('F9')})`) + ', if you want to look it up.', go: 'Continue'},
    {d: 'You are ready. Ten heroes are waiting, and every one of them fights differently. <b>Choose yours!</b>', go: 'Play a real match', end: 1},
  ]},
];

let L = 0, i = 0, on = false, since = 0, done = 0, fly = null, camAt = null, shownAt = 0, len = 0, fell = 0, fellAt = -1e9;
const step = () => LESSONS[L].steps[i], text = s => { const d = TOUCH && s.m || s.d; return typeof d === 'function' ? d() : d; };

function begin(l) {
  if (!VALE.ready) { VALE.onReady = () => { VALE.onReady = null; if ($('pick').dataset.step === 'help') begin(l); else menu(); }; for (const b of $('tutMenu').querySelectorAll('button')) b.disabled = true; $('tutWait').textContent = 'Starts as soon as the valley is ready…'; return; }
  for (const b of $('tutMenu').querySelectorAll('button')) b.disabled = false; $('tutWait').textContent = WELCOME;
  VALE.tut.begin(HERO); dummies = []; on = true; camAt = null; empty = 0; document.documentElement.classList.add('tut');
  const m = me(), f = LESSONS[l].from; if (l > 2) for (const id of ['whirl', 'lunge']) m.skills.push({id, l: 1, s: m.skills.length});
  if (l > 2) m.ap = 0; if (f) { m.x = f.x; m.y = f.y; }
  open(l, 0);
}
function open(l, n) {
  L = l; i = n; since = performance.now(); done = 0; const s = step(), G = VALE.G, m = me();
  G.tutOk = s.only || (l > 2 ? '' : tier(m, 'whirl') ? 'lunge' : 'whirl');   // the first points are meant for these two
  G.tutCalm = !s.todo; G.tutSafe = s.safe || null; fell = G.tutFell || 0; fellAt = -1e9; document.documentElement.classList.toggle('tutB', l > 4);
  base = {army: army(), ranks: ranks(), skills: skills(), things: things(), ck: m.ck, lvl: m.lvl}; if (l > 4) wait(false);
  if (s.only && !tier(m, s.only)) m.ap = Math.max(m.ap, 2);   // never stuck for want of points
  if (s.on) s.on(m);
  // the camera flies while he talks, and comes home afterwards
  if (s.cam) { const from = camAt || {x: m.x, y: m.y}, to = s.cam(); fly = {pts: s.road ? along(from, to) : [from, to], t: 0}; fly.len = size(fly.pts); fly.dur = Math.min(5, 0.8 + fly.len / 900); VALE.reveal = true; }
  else { fly = null; camAt = null; R3.peek(null); VALE.reveal = false; }
  const h = text(s), box = $('tut'); box.className = s.todo ? 'task' : 'talk'; box.hidden = false;
  $('tutN').textContent = `Lesson ${L + 1} of ${LESSONS.length} · ${LESSONS[L].n}`; $('tutD').innerHTML = h; $('tutQ').textContent = s.todo ? task(m) : '';
  $('tutGo').hidden = !!s.todo; $('tutGo').textContent = s.go || 'Continue'; $('tutSkip').hidden = !s.todo; if (!s.todo) $('tutGo').focus({preventScroll: true});
  shownAt = performance.now(); len = $('tutD').textContent.length * 52;
}
// what there is to do, or what went wrong
const task = m => { const s = step(); return performance.now() - fellAt < 7000 ? s.fell || 'That was too much for you. Stay with your soldiers!' : s.only && !taught(m) ? 'Too far away: walk back to the Hall of Arms' : L === 5 && s.shop && !taught(m) ? 'Walk back to our base first' : typeof s.todo === 'function' ? s.todo(m) : s.todo; };
const passed = n => { try { localStorage.setItem('vob-tut', String(Math.max(n, +localStorage.getItem('vob-tut') || 0))); } catch (e) { /* storage is off */ } };
function next() {
  if (step().end) { passed(LESSONS.length); close(); VALE.menuStep('solo'); return; }
  const m = me(); if (step().todo && step().only && !tier(m, step().only)) { m.ap -= 2; m.skills.push({id: step().only, l: 1, s: m.skills.length}); }   // skipped: he hands it over
  if (i + 1 < LESSONS[L].steps.length) open(L, i + 1); else { passed(L + 1); if (L + 1 < LESSONS.length) open(L + 1, 0); }
}
function stop() { on = false; $('tut').hidden = true; VALE.reveal = false; R3.peek(null); R3.setGuide(null); VALE.guideAt = null; document.documentElement.classList.remove('tut', 'tutB'); point(null); press(null); menu(); }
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

// on phones: the button that opens the shops, then the picture of the right one
function press(s) {
  const k = TOUCH && s && s.shop; $('shopBtn').classList.toggle('point', !!(k && VALE.sel === 'hero')); $('padB').classList.toggle('point', !!(s && s.pad));
  for (const b of $('shopTabs').children) b.classList.toggle('point', !!(k && VALE.sel !== k && b.dataset.shop === k));
}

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
  const at = !done && s.at ? s.at(m) : null; R3.setGuide(at || null); VALE.guideAt = at || null; point(!done && s.hot); press(done ? null : s); if (L === 3 || L === 4) wait(true);
  if (at && !TOUCH) {   // never in front of the place he sends you to
    const b = $('tut'), w = b.offsetWidth + 40, h = b.offsetTop + b.offsetHeight + 60, q = R3.screenOf(at.x, at.y, 30), R = b.classList.contains('right');
    if (q.y < h && q.y > b.offsetTop - 90 && (R ? q.x > innerWidth - w : q.x < w)) b.classList.toggle('right', !R);
  }
  if (!s.todo) return;
  if ((VALE.G.tutFell || 0) > fell) { fell = VALE.G.tutFell; fellAt = performance.now(); }
  if (!done) { const q = task(m); if ($('tutQ').textContent !== q) $('tutQ').textContent = q; }
  // a moment to enjoy it, then on
  if (!done && performance.now() - since > 600 && s.ok(m)) { done = performance.now(); $('tut').classList.add('good'); fellAt = -1e9; $('tutQ').textContent = '✓ ' + task(m); R3.sfx('level'); }
  if (done && performance.now() - done > 1300) next();
}, 100);
$('tutGo').addEventListener('click', () => { $('tutGo').blur(); if (on) next(); });
$('tutSkip').addEventListener('click', () => { $('tutSkip').blur(); if (on && !done) next(); });
$('tutX').addEventListener('click', () => { $('tutX').blur(); close(); });
$('quitBtn').addEventListener('click', () => { if (on) stop(); });

/* the list of lessons in the menu */
const WELCOME = 'Eight short lessons. Start at the beginning, or pick the one you want to see again.';
function menu() {
  let far = 0; try { far = +localStorage.getItem('vob-tut') || 0; } catch (e) { /* storage is off */ }
  $('tutMenu').innerHTML = `<p id="tutWait">${WELCOME}</p>` + LESSONS.map((l, k) => `<button class="btn" type="button" data-l="${k}">${k + 1}. ${l.n}${far > k ? ' ✓' : ''}</button>`).join('');
}
$('tutMenu').addEventListener('click', ev => { const b = ev.target.closest('[data-l]'); if (b) begin(+b.dataset.l); });
menu(); if (/[?&]tutorial\b/.test(location.search)) VALE.menuStep('help');
// the first click on Single player offers the tutorial, once
let asked = false;
VALE.onSolo = () => {
  if (asked) return false; asked = true;
  try { if (localStorage.getItem('vob-tut') || localStorage.getItem('vob-guide') || localStorage.getItem('vob-asked')) return false; } catch (e) { /* storage is off */ }
  VALE.menuStep('ask'); return true;
};
const answered = () => { try { localStorage.setItem('vob-asked', '1'); } catch (e) { /* storage is off */ } };
$('askTut').addEventListener('click', () => { answered(); VALE.menuStep('help'); begin(0); });
$('askSkip').addEventListener('click', () => { answered(); VALE.menuStep('solo'); });
window.TUTORIAL = {begin, next, get at() { return [L, i, done ? 1 : 0].join(); }};
})();
