// Vale of Banners: a lane-war strategy game.
// Sim (state in G, plain JSON) is separate from rendering so it can be tested headless.
(() => {
'use strict';
let G = null;

/* ---------- determinism ----------
   Multiplayer runs the same game on every player's computer (lockstep), so the game logic must give bit-identical
   results in every browser. Plain + - * / and sqrt are exact IEEE everywhere; sin, cos, atan2 and hypot are not
   guaranteed to be, so the game uses its own versions built only from exact operations. Randomness comes from a
   seeded generator whose state lives in the game state. */
const TAU = 6.283185307179586, PI_ = 3.141592653589793, HPI = 1.5707963267948966;
function dsin(x) {
  x -= TAU * Math.round(x / TAU);
  if (x > HPI) x = PI_ - x; else if (x < -HPI) x = -PI_ - x;
  const z = x * x;
  return x * (1 + z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z * (1 / 6227020800 + z * (-1 / 1307674368000))))))));
}
const dcos = x => dsin(x + HPI);
function datan(x) {
  if (x < 0) return -datan(-x);
  if (x > 1) return HPI - datan(1 / x);
  x = x / (1 + Math.sqrt(1 + x * x)); x = x / (1 + Math.sqrt(1 + x * x));  // two half-angle steps: |x| <= 0.2
  const z = x * x; let s = 0;
  for (let k = 21; k >= 1; k -= 2) s = 1 / k - z * s;
  return 4 * x * s;
}
function datan2(y, x) {
  if (x > 0) return datan(y / x);
  if (x < 0) return y >= 0 ? datan(y / x) + PI_ : datan(y / x) - PI_;
  return y > 0 ? HPI : y < 0 ? -HPI : 0;
}
const dhypot = (x, y) => Math.sqrt(x * x + y * y);
// mulberry32: tiny, fast, and the same everywhere. State is G.rs during a game; LRS before one exists.
let LRS = 0x5eed;
function rand() {
  let s = ((G ? G.rs : LRS) + 0x6D2B79F5) | 0;
  if (G) G.rs = s; else LRS = s;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// cosmetic randomness (floating numbers and the like) must never touch the game's generator
let CRS = 1; const crnd = (a, b) => a + ((CRS = (Math.imul(CRS, 1103515245) + 12345) >>> 0) / 4294967296) * (b - a);

/* ---------- world ---------- */
// The map is drawn on a plan with its origin in the middle (x to the right, y up) and scaled down by MS.
// Everything is symmetrical: the middle lane turned by half a turn, the outer lanes mirrored.
const MW = 8500, MH = 6300, MS = 0.45, MCX = MW / 2, MCY = MH / 2;
const P = (x, y) => [MCX + x * MS, MCY - y * MS], PO = (x, y) => ({x: MCX + x * MS, y: MCY - y * MS});
const CASTLE = [PO(-7680, 0), PO(7680, 0)];
const FOUNT = [PO(-8896, 0), PO(8896, 0)];
const BASEC = [PO(-8100, 0), PO(8100, 0)], BASER = 700;   // the open ground of each base
const OUTER = up => [[-7680, 0], [-7680, 1792], [-6144, 3328], [-3376, 3872], [-3072, 5900], [3072, 5900], [3376, 3872], [6144, 3328], [7680, 1792], [7680, 0]].map(([x, y]) => P(x, y * up));
const LANES = [
  OUTER(1),   // up around the northern plaza
  // the middle lane is an S: round the northern bend, down the central valley, out past the southern bend
  [[-7680, 0], [-4352, 0], [-1900, 200], [-1500, 2450], [0, 2450], [0, -2450], [1500, -2450], [1900, -200], [4352, 0], [7680, 0]].map(([x, y]) => P(x, y)),
  OUTER(-1),  // down across the southern bridge
];
// footpaths through the woods between the lanes; each is listed once and repeated turned by half a turn
const TRAILS = [
  [[-5000, 3550], [-2880, 1700], [-1750, 1300]],
  [[-5000, -3550], [-3000, -2050], [-1536, -2048], [0, -1900]],
  [[-3000, -2050], [-3150, 100]],
  [[0, 2450], [0, 4224], [0, 5900]],
  [[-3376, 3872], [-1800, 3650], [0, 4224]],
  [[-3376, -3872], [-1800, -3650], [0, -4224]],
].flatMap(T => [T.map(([x, y]) => P(x, y)), T.map(([x, y]) => P(-x, -y))]);
// towers stand in pairs, one on each side of the road: [lane, x, y] for the left side
const TOWERS = [
  ...[1, -1].flatMap(u => [[u > 0 ? 0 : 2, -1536, 6190 * u], [u > 0 ? 0 : 2, -1536, 5610 * u], [u > 0 ? 0 : 2, -3640, 4390 * u], [u > 0 ? 0 : 2, -2960, 4290 * u], [u > 0 ? 0 : 2, -5230, 3830 * u], [u > 0 ? 0 : 2, -5130, 3200 * u]]),
  [1, -1440, 1100], [1, -2030, 1200], [1, -3480, 390], [1, -3430, -260],
];
const MERCH_SPOTS = [[0, 4224], [0, -4224], [-2880, 1700], [2880, -1700], [-1536, -2048], [1536, 2048], [-3000, -2050], [3000, 2050]].map(([x, y]) => PO(x + 90, y + 170));
const WAVE_EVERY = 45, MERCH_EVERY = 90;
// a full day lasts 8 minutes; the game starts at 8:00. Night is 18:00 to 6:00.
const DAY_LEN = 480;
const hourOf = t => G && G.tut ? 11 : ((t / DAY_LEN) * 24 + 8) % 24;
const isNight = t => { const h = hourOf(t); return h < 6 || h >= 18; };
// 1 = full daylight, 0 = deep night, with an hour of dusk and dawn
const daylight = t => { const h = hourOf(t); return Math.min(1, Math.max(0, (h - 5) / 2)) * Math.min(1, Math.max(0, (19 - h) / 2)); };
// distances for fighting and seeing are the original's x 0.6, all on the same scale: nothing outranges what it can see
const SIGHT = {hero: [1080, 480], creep: [840, 480], summon: [840, 480], tower: [960, 480], castle: [1080, 720], barracks: [540, 360]};
const sightOf = (e, night) => ((e.ut && UT[e.ut] && UT[e.ut].sight) || SIGHT[e.kind] || [0, 0])[night ? 1 : 0];

// Each faction recruits at four kinds of barracks. Every lane has one of each kind;
// a unit marches down a lane only while that lane's barracks of its kind stands.
const BK_DEF = {
  yard:     {team: 0, n: 'Muster Yard', d: 'Foot soldiers: pikemen, slingers and lancers.'},
  chapel:   {team: 0, n: 'Lantern Chapel', d: 'Casters: healing priests, stormcallers and spellwards.'},
  forge:    {team: 0, n: 'Clockwork Forge', d: 'Machines: gyro kites, bombards and the bastion golem.'},
  roost:    {team: 0, n: 'Kestrel Roost', d: 'Flyers: kestrel riders and the great Dawn Drake.'},
  warren:   {team: 1, n: 'Thorn Warren', d: 'Thornlings, spitters and root rams.'},
  pens:     {team: 1, n: 'Bramble Pens', d: 'Boar riders, thornback striders, bat swarms and gloom moths.'},
  hexlodge: {team: 1, n: 'Hex Lodge', d: 'Hexweavers and rot shamans.'},
  totem:    {team: 1, n: 'Elder Totem', d: 'Moss colossi and the Fen Hydra.'},
};
const BK_KINDS = [['yard', 'chapel', 'forge', 'roost'], ['warren', 'pens', 'hexlodge', 'totem']];
const BK_SLOT = {forge: 0, chapel: 1, roost: 2, yard: 3, totem: 0, hexlodge: 1, pens: 2, warren: 3};
// pj: how its attack looks (melee | ranged | flyer | healer | magic); sp: its trait, see SP_TXT
// Attack against armour types: how much of an attack gets through, before armour points. Every attack and everything with health has a type.
const ARMT = ['light', 'medium', 'heavy', 'fort', 'hero', 'none'];
const ARMT_N = {light: 'Light', medium: 'Medium', heavy: 'Heavy', fort: 'Fortified', hero: 'Hero', none: 'Unarmoured'};
const ATKT_N = {normal: 'Normal', pierce: 'Piercing', siege: 'Siege', magic: 'Magic', chaos: 'Chaos', hero: 'Hero', spell: 'Skills'};
const TYPES = {
  normal: {light: 1,    medium: 1.5,  heavy: 1,    fort: 0.7,  hero: 1,    none: 1},
  pierce: {light: 1.3,  medium: 0.75, heavy: 0.85, fort: 0.4,  hero: 0.55, none: 1.1},
  siege:  {light: 1,    medium: 0.5,  heavy: 1,    fort: 1.5,  hero: 0.5,  none: 1.25},
  magic:  {light: 1.35, medium: 0.75, heavy: 2.2,  fort: 0.35, hero: 0.5,  none: 1},
  chaos:  {light: 1,    medium: 1,    heavy: 1,    fort: 0.85, hero: 1,    none: 1},
  hero:   {light: 1,    medium: 1,    heavy: 1,    fort: 0.5,  hero: 1,    none: 1},
  spell:  {light: 1,    medium: 1,    heavy: 1,    fort: 1,    hero: 0.8,  none: 1},
};
const SUM_T = {wisp: ['magic', 'light'], turret: ['pierce', 'heavy'], clay: ['normal', 'heavy'], guardian: ['normal', 'heavy'], warden: ['normal', 'heavy']};
const typesOf = e => e.kind === 'hero' ? ['hero', 'hero'] : e.kind === 'creep' ? [UT[e.ut].atk, UT[e.ut].def] : e.kind === 'wild' ? [WT[e.ut].atk, WT[e.ut].def] : e.kind === 'summon' ? SUM_T[e.sm] || ['normal', 'heavy'] : e.kind === 'castle' ? ['chaos', 'fort'] : ['pierce', 'fort'];
const UT = {
  pike:     {b: 'yard', atk: 'normal', def: 'heavy', n: 'Pikeman', hp: 340, dmg: 15, ai: 1.1, rng: 60, ms: 185, ar: 3, bty: 37, xp: 30, cost: 110, r: 11, tier: 1, pj: 'melee', sp: 'phalanx', d: 'Drilled spearman who holds the line.'},
  sling:    {b: 'yard', atk: 'pierce', def: 'medium', n: 'Slinger', hp: 240, dmg: 17, ai: 1.1, rng: 240, ms: 195, ar: 0, bty: 40, xp: 32, cost: 130, r: 10, tier: 1, pj: 'ranged', sp: 'daze', d: 'Hurls stones from behind the pikes.'},
  lancer:   {b: 'yard', atk: 'normal', def: 'heavy', n: 'Lancer', hp: 520, dmg: 24, ai: 1.5, rng: 60, ms: 270, ar: 3, bty: 60, xp: 46, cost: 230, r: 15, tier: 1, pj: 'melee', sp: 'charge', d: 'Fast horseman who hits hardest on the first pass.'},
  priest:   {b: 'chapel', atk: 'magic', def: 'none', n: 'Lantern Priest', hp: 230, dmg: 9, ai: 1.6, rng: 300, ms: 190, ar: 0, bty: 34, xp: 40, cost: 250, r: 10, tier: 2, heal: 45, pj: 'healer', sp: 'heal', d: 'Mends the most wounded soldier nearby.'},
  storm:    {b: 'chapel', atk: 'magic', def: 'none', n: 'Stormcaller', hp: 240, dmg: 21, ai: 2.0, rng: 450, ms: 190, ar: 0, bty: 36, xp: 46, cost: 300, r: 10, tier: 2, pj: 'magic', sp: 'chain', d: 'Throws lightning that leaps between enemies.'},
  ward:     {b: 'chapel', atk: 'normal', def: 'medium', n: 'Spellward', hp: 450, dmg: 18, ai: 1.2, rng: 60, ms: 205, ar: 4, bty: 52, xp: 42, cost: 280, r: 12, tier: 2, spellRes: 0.6, pj: 'melee', sp: 'burn', d: 'Hunter of spellcasters, hard to hurt with magic.'},
  kite:     {b: 'forge', atk: 'pierce', def: 'heavy', n: 'Gyro Kite', hp: 220, dmg: 22, ai: 0.8, rng: 360, ms: 300, ar: 1, bty: 32, xp: 38, cost: 240, r: 11, tier: 2, fly: 1, pj: 'flyer', sp: 'antiair', sight: [1080, 660], d: 'Clockwork interceptor built to clear the sky.'},
  bombard:  {b: 'forge', atk: 'siege', def: 'heavy', n: 'Bombard', hp: 360, dmg: 50, ai: 3.4, rng: 690, ms: 150, ar: 2, bty: 56, xp: 55, cost: 400, r: 15, tier: 3, siege: 1, pj: 'ranged', sp: 'shell', sight: [840, 720], d: 'Lobs exploding shells. Wrecks buildings and packed ranks.'},
  golem:    {b: 'forge', atk: 'normal', def: 'fort', n: 'Bastion Golem', hp: 1100, dmg: 30, ai: 1.8, rng: 75, ms: 150, ar: 7, bty: 75, xp: 72, cost: 460, r: 21, tier: 3, pj: 'melee', sp: 'taunt', d: 'A walking wall of stone that draws enemy soldiers onto itself.'},
  kestrel:  {b: 'roost', atk: 'pierce', def: 'light', n: 'Kestrel Rider', hp: 300, dmg: 21, ai: 1.1, rng: 270, ms: 260, ar: 1, bty: 50, xp: 45, cost: 300, r: 12, tier: 2, fly: 1, pj: 'flyer', sp: 'pierce', sight: [960, 540], d: 'Rider on a great falcon who shoots through armour.'},
  drake:    {b: 'roost', atk: 'chaos', def: 'heavy', n: 'Dawn Drake', hp: 2600, dmg: 70, ai: 1.7, rng: 95, ms: 175, ar: 5, bty: 130, xp: 160, cost: 900, r: 26, tier: 4, cleave: 0.25, pj: 'melee', sp: 'breath', sight: [960, 540], d: 'A great golden beast that breathes fire.'},
  thornling:{b: 'warren', atk: 'normal', def: 'light', n: 'Thornling', hp: 184, dmg: 9.1, ai: 0.96, rng: 60, ms: 205, ar: 1, bty: 20, xp: 18, cost: 110, r: 9, tier: 1, pj: 'melee', sp: 'pair', d: 'Small, quick and cheap. They come in pairs.'},
  spitter:  {b: 'warren', atk: 'pierce', def: 'medium', n: 'Spitter', hp: 233, dmg: 15, ai: 1.6, rng: 330, ms: 195, ar: 0, bty: 40, xp: 32, cost: 130, r: 10, tier: 1, pj: 'ranged', sp: 'poison', d: 'Spits burning sap that keeps eating at its target.'},
  ram:      {b: 'warren', atk: 'siege', def: 'heavy', n: 'Root Ram', hp: 900, dmg: 125, ai: 2.6, rng: 90, ms: 155, ar: 6, bty: 62, xp: 58, cost: 400, r: 18, tier: 3, siege: 1, pj: 'melee', sp: 'bldonly', d: 'A living battering ram. Ignores soldiers and heroes and charges straight at buildings.'},
  boar:     {b: 'pens', atk: 'normal', def: 'heavy', n: 'Boar Rider', hp: 520, dmg: 23, ai: 1.3, rng: 60, ms: 280, ar: 3, bty: 55, xp: 45, cost: 220, r: 15, tier: 1, pj: 'melee', sp: 'snare', d: 'Raider with a bramble net.'},
  strider:  {b: 'pens', atk: 'pierce', def: 'light', n: 'Thornback Strider', hp: 720, dmg: 19, ai: 1.45, rng: 300, ms: 200, ar: 3, bty: 58, xp: 55, cost: 320, r: 17, tier: 2, aura: 0.15, pj: 'ranged', sp: 'drums', d: 'Carries the war drums.'},
  bat:      {b: 'pens', atk: 'pierce', def: 'light', n: 'Bat Swarm', hp: 380, dmg: 25, ai: 0.9, rng: 90, ms: 300, ar: 1, bty: 40, xp: 42, cost: 280, r: 12, tier: 2, fly: 1, pj: 'melee', sp: 'drain', sight: [840, 840], d: 'A shrieking cloud that drinks blood.'},
  moth:     {b: 'pens', atk: 'magic', def: 'light', n: 'Gloom Moth', hp: 280, dmg: 17, ai: 1.2, rng: 330, ms: 260, ar: 0, bty: 38, xp: 38, cost: 260, r: 11, tier: 2, fly: 1, slowHit: 0.3, pj: 'magic', sp: 'dust', sight: [960, 540], d: 'Its dust makes everything it touches sluggish.'},
  hex:      {b: 'hexlodge', atk: 'magic', def: 'none', n: 'Hexweaver', hp: 250, dmg: 16, ai: 1.5, rng: 450, ms: 190, ar: 0, bty: 34, xp: 40, cost: 260, r: 10, tier: 2, pj: 'magic', sp: 'wither', d: 'Curses whatever it strikes.'},
  rot:      {b: 'hexlodge', atk: 'magic', def: 'none', n: 'Rot Shaman', hp: 260, dmg: 16, ai: 1.8, rng: 450, ms: 190, ar: 0, bty: 36, xp: 45, cost: 300, r: 10, tier: 2, pj: 'healer', sp: 'mend', d: 'Swamp healer who knits a whole group of soldiers back together.'},
  colossus: {b: 'totem', atk: 'normal', def: 'heavy', n: 'Moss Colossus', hp: 1450, dmg: 34, ai: 1.7, rng: 70, ms: 150, ar: 6, bty: 75, xp: 70, cost: 450, r: 21, tier: 3, pj: 'melee', sp: 'thorns', d: 'Huge mound of moss and thorn that hurts whoever hits it.'},
  hydra:    {b: 'totem', atk: 'chaos', def: 'heavy', n: 'Fen Hydra', hp: 2700, dmg: 60, ai: 1.7, rng: 110, ms: 175, ar: 5, bty: 130, xp: 160, cost: 900, r: 26, tier: 4, pj: 'melee', sp: 'heads', d: 'A great three-headed beast.'},
};
// creatures of the woods: they belong to nobody (team 2), sleep until someone hurts them, and never leave their camp for long
const WT = {
  barkling: {atk: 'normal', def: 'light', n: 'Barkling', hp: 180, dmg: 9, ai: 1.2, rng: 60, ms: 215, ar: 1, bty: 18, xp: 30, r: 10, d: 'A knee-high stump with a short temper. They never come alone.'},
  sporecap: {atk: 'magic', def: 'medium', n: 'Sporecap', hp: 170, dmg: 11, ai: 1.6, rng: 300, ms: 185, ar: 0, bty: 21, xp: 34, r: 11, role: 'magic', d: 'A walking mushroom that puffs glowing spores from afar.'},
  shagtusk: {atk: 'normal', def: 'heavy', n: 'Shagtusk', hp: 640, dmg: 23, ai: 1.5, rng: 75, ms: 225, ar: 3, bty: 56, xp: 88, r: 20, d: 'A shaggy grazer with tusks like ploughshares. Peaceful, until it is not.'},
  cairn:    {atk: 'normal', def: 'fort', n: 'Cairn Walker', hp: 1200, dmg: 38, ai: 1.9, rng: 85, ms: 165, ar: 4, bty: 125, xp: 190, r: 24, d: 'Old waystones that got up and walked. Whoever strikes it down carries the strength of the stones for 90 seconds.'},
};
WT.dummy = {atk: 'normal', def: 'light', n: 'Straw Dummy', d: 'Stuffed with straw and very patient. It never hits back.'};   // for the tutorial
const CAMP_T = [{n: 'Small camp', who: ['barkling', 'barkling', 'sporecap'], lvl: 1}, {n: 'Tusker camp', who: ['shagtusk', 'barkling', 'barkling'], lvl: 2}, {n: 'Cairn camp', who: ['cairn', 'sporecap', 'sporecap'], lvl: 6}];
// six on Sunward's half, and the same six for Thornmarch turned by half a turn: x, y, kind
const CAMPS = [[1560, 2200, 0], [2220, 2210, 1], [2700, 1690, 0], [1500, 3700, 0], [2140, 4200, 1], [3260, 4400, 2]].flatMap(([x, y, k]) => [{x, y, k, team: 0}, {x: MW - x, y: MH - y, k, team: 1}]);
const CAMP_EVERY = 75, STONE_T = 90;
const SP_TXT = {
  phalanx: 'Phalanx: +1 armour for each other Pikeman beside it, up to +3.',
  daze: 'Daze: 12% chance to stun the target for 0.7 seconds.',
  charge: 'Charge: its first hit after 2.5 seconds without attacking deals triple damage.',
  heal: 'Heals the most wounded ally within 360 for 45 every 3 seconds.',
  chain: 'Chain lightning: each bolt jumps to 2 more enemies for 60% and 40% damage.',
  burn: 'Mana burn: each hit burns 20 mana from a hero and deals it as extra damage. Takes 60% less damage from hero skills.',
  antiair: 'Interceptor: 2.5x damage to flyers, but only 60% damage to ground targets.',
  shell: 'Shells: 60% splash damage within 120, and 60% more damage to buildings.',
  taunt: 'Taunt: every 5 seconds, nearby enemy soldiers are forced to attack it.',
  pierce: 'Barbed shot: ignores armour points.',
  breath: 'Dawnfire: every 10 seconds it breathes fire around its target, hitting everything within 120. Its bite splashes 25%.',
  pair: 'Pairs: each purchase sends two Thornlings per wave.',
  poison: 'Burning sap: the target takes extra damage over 4 seconds.',
  bldonly: 'Battering ram: attacks only buildings.',
  snare: 'Bramble net: every 8 seconds its hit pins the target, slowing it by 90% for 2 seconds.',
  drums: 'War drums: soldiers within 540 deal 15% more damage.',
  drain: 'Blood drinker: heals for 60% of the damage it deals.',
  dust: 'Gloom dust: slows its target by 30% for 1.5 seconds.',
  wither: 'Wither: its target deals 30% less damage for 4 seconds.',
  mend: 'Swamp mending: every 4 seconds, heals all wounded allies within 250 for 26.',
  thorns: 'Thorn hide: attackers in melee take 30% of the damage they deal.',
  heads: 'Three heads: every attack bites its target and, at half strength, up to two more enemies.',
};
const UKEYS = Object.keys(UT);
const UOF = [0, 1].map(t => UKEYS.filter(k => BK_DEF[UT[k].b].team === t));
const FACTIONS = [
  {name: 'Sunward Crown', short: 'Sunward', body: '#e9c46a', dark: '#9a6a1c', light: '#fff1c9', trim: '#3a5f9e',
},
  {name: 'Thornmarch', short: 'Thornmarch', body: '#c0394f', dark: '#5b1726', light: '#f6b3bf', trim: '#2e2a24',
},
];
const TIER_TXT = {1: 'Marches every wave', 2: 'Marches every 2nd wave', 3: 'Marches every 3rd wave', 4: 'Marches every 4th wave'};
const ARMORY = {
  wpn: {n: 'Forged weapons', d: '+10% damage for every soldier on your side.'},
  plt: {n: 'Plating', d: '+1.5 armour for every soldier on your side.'},
  vit: {n: 'Vitality', d: '+12% health for every soldier on your side.'},
};

// a hero is its attribute points: health, mana, regeneration, armour, attack speed and the main attribute's damage all follow from them (see refreshHero).
// By hand, as they belong to the weapon and the clothes: dmg, ai (seconds between attacks before agility), rng, ms, ar.
const HB = {hp: 100, mp: 80, ar: -3};   // what every hero has before any points
const PER = {hp: 22, hreg: 0.065, ar: 0.15, as: 0.01, mp: 13, mreg: 0.045};
const HEROES = [
  {id: 'varka', race: 'Orc', pri: 'str', at: [24, 14, 14], gr: [2.6, 1.4, 1.4], name: 'Varka', title: 'the Cleaver', role: 'Reapers', ranged: 0, col: '#d9673a', dmg: 10, ai: 1.71, rng: 70, ms: 210, ar: 4, innate: 'cleave', tree: ['whirl', 'hew', 'leech', 'fury'], more: ['heavy', 'vigor', 'thorn'], ult: 'titan', spec: 'giant', idesc: 'Cleave: attacks splash 30% damage around the target.'},
  {id: 'isolde', race: 'Elf', pri: 'agi', at: [16, 24, 16], gr: [1.6, 2.6, 1.6], name: 'Isolde', title: 'Ashbow', role: 'Reapers', ranged: 1, col: '#e0a458', dmg: 2, ai: 1.74, rng: 360, ms: 203, ar: 0.5, innate: 'pierce', tree: ['ember', 'split', 'keen', 'horn'], more: ['brand', 'veil', 'hurl'], ult: 'chain', spec: 'wallbreak', idesc: 'Fourth Arrow: every fourth attack deals double damage.'},
  {id: 'brannoc', race: 'Dwarf', pri: 'str', at: [30, 12, 14], gr: [3.1, 1.2, 1.4], name: 'Brannoc', title: 'the Wall', role: 'Bulwarks', ranged: 0, col: '#8a8f98', dmg: 7, ai: 2.02, rng: 70, ms: 200, ar: 10, innate: 'wall', tree: ['shatter', 'thorn', 'stone', 'horn'], more: ['bulw', 'ward', 'vigor'], ult: 'wardens', spec: 'giant', idesc: 'Stone Wall: takes 15% less damage from everything.'},
  {id: 'tamsin', race: 'Human', pri: 'str', at: [32, 14, 14], gr: [3.0, 1.5, 1.4], name: 'Tamsin', title: 'Ironvow', role: 'Bulwarks', ranged: 0, col: '#6f8fb3', dmg: 9, ai: 1.71, rng: 70, ms: 206, ar: 9.5, innate: 'stand', tree: ['lunge', 'bulw', 'heavy', 'stone'], more: ['ward', 'leech', 'horn'], ult: 'second', spec: 'giant', idesc: 'Last Stand: below 35% health, regenerates 2.5% of health per second.'},
  {id: 'oriel', race: 'Celestial', pri: 'int', at: [18, 14, 24], gr: [1.6, 1.4, 3.0], name: 'Oriel', title: 'Dawnsong', role: 'Menders', ranged: 1, col: '#f2d58a', dmg: 1, ai: 1.6, rng: 340, ms: 206, ar: 2, innate: 'hymn', tree: ['mend', 'rime', 'horn', 'stone'], more: ['glow', 'clear', 'ward'], ult: 'tide', spec: 'echo', idesc: 'Hymn: allies within 540 regenerate 6 health per second, +1 per level.'},
  {id: 'pell', race: 'Stagfolk', pri: 'int', at: [23, 14, 23], gr: [1.8, 1.4, 2.8], name: 'Pell', title: 'Mossweaver', role: 'Menders', ranged: 1, col: '#7fae5b', dmg: 6, ai: 1.6, rng: 330, ms: 203, ar: 3, innate: 'bark', tree: ['mend', 'shatter', 'thorn', 'leech'], more: ['roots', 'glow', 'bulw'], ult: 'wardens', spec: 'echo', idesc: 'Barkward: allies within 540 gain 3 armour.'},
  {id: 'quill', race: 'Ravenfolk', pri: 'agi', at: [17, 25, 17], gr: [1.5, 2.7, 1.8], name: 'Quill', title: 'the Unseen', role: 'Tricksters', ranged: 1, col: '#9b7fc9', dmg: 3, ai: 1.56, rng: 360, ms: 217, ar: 0.5, innate: 'evade', tree: ['rime', 'split', 'fleet', 'keen'], more: ['veil', 'hush', 'brand'], ult: 'eclipse', spec: 'echo', idesc: 'Slippery: 20% chance to dodge attacks.'},
  {id: 'nyx', race: 'Demon', pri: 'agi', at: [23, 24, 14], gr: [1.8, 2.8, 1.4], name: 'Nyx', title: 'Hollow', role: 'Tricksters', ranged: 0, col: '#4e5d7a', dmg: 11, ai: 1.61, rng: 70, ms: 231, ar: 2.5, innate: 'ambush', tree: ['lunge', 'whirl', 'keen', 'fleet'], more: ['veil', 'siphon', 'fury'], ult: 'second', spec: 'giant', idesc: 'Ambush: the first attack after 3 seconds without attacking deals 250% damage.'},
  {id: 'brenna', race: 'Cinderborn', pri: 'int', at: [17, 14, 23], gr: [1.6, 1.4, 2.7], name: 'Brenna', title: 'Hearthcall', role: 'Callers', ranged: 1, col: '#e8803a', dmg: 1, ai: 1.6, rng: 340, ms: 203, ar: 2, innate: 'kin', tree: ['wisp', 'mend', 'horn', 'rime'], more: ['clay', 'glow', 'gale'], ult: 'grove', spec: 'echo', idesc: 'Kinship: your summons have 10% more health and deal 5% more damage.'},
  {id: 'odo', race: 'Gnome', pri: 'agi', at: [22, 23, 15], gr: [1.9, 2.6, 1.5], name: 'Odo', title: 'Gearwright', role: 'Callers', ranged: 1, col: '#b5893a', dmg: 7, ai: 1.66, rng: 330, ms: 200, ar: 1.5, innate: 'tinker', tree: ['turret', 'shatter', 'keen', 'stone'], more: ['train', 'hurl', 'march'], ult: 'barrage', spec: 'wallbreak', idesc: 'Siegewright: your attacks hurt buildings 35% more, and your turrets last 50% longer.'},
];
const ATTR = {str: 'Strength', agi: 'Agility', int: 'Intelligence'};
const ATTR_D = {str: 'Each point: +22 health and +0.065 health regeneration.', agi: 'Each point: +0.15 armour and +1% attack speed.', int: 'Each point: +13 mana and +0.045 mana regeneration.'};
const ROLE_DESC = {Reapers: 'clear waves fast', Bulwarks: 'hold the line', Menders: 'keep allies standing', Tricksters: 'hunt and slip away', Callers: 'fight with summons'};

const N_ = v => String(Math.round(v * 10) / 10);
// k: active | passive | ult | special (taught at the skill shops for skill points; ro: ranged heroes only, mo: melee heroes only, ex: not together with)
//    relic | tome (sold by the wandering merchant for gold)
const SK = {
  ember:  {n: 'Ember Lance', ab: 'EL', k: 'active', cd: 7, mp: 70, d: l => `Hurls a lance of fire 480 far, burning everything in its path for ${60 + 35 * l}.`},
  shatter:{n: 'Shatterfall', ab: 'SF', k: 'active', cd: 10, mp: 95, d: l => `Drops stones on a spot: ${50 + 28 * l} damage in a wide circle and 30% slow for 2s.`},
  mend:   {n: 'Mending Wave', ab: 'MW', k: 'active', cd: 14, mp: 100, d: l => `Heals you and allies within 300 for ${60 + 30 * l}.`},
  lunge:  {n: 'Lunge', ab: 'LU', k: 'active', cd: 12, mp: 60, d: l => `Dash to a spot up to 420 away and strike everything within 120 of the landing for ${40 + 22 * l}.`},
  whirl:  {n: 'Whirl', ab: 'WH', k: 'active', cd: 8, mp: 70, d: l => `Spin, hitting everything within 190 for ${40 + 26 * l}.`},
  rime:   {n: 'Rime Burst', ab: 'RB', k: 'active', cd: 12, mp: 90, d: l => `Frost around you: ${30 + 18 * l} damage and 45% slow for 3s.`},
  heavy:  {n: 'Heavy Blow', ab: 'HB', k: 'passive', ex: 'keen', d: l => `${8 + 1.5 * l}% chance on attack to stun for 1s and deal ${20 + 8 * l} extra. Can't be combined with Keen Edge.`},
  keen:   {n: 'Keen Edge', ab: 'KE', k: 'passive', ex: 'heavy', d: l => `${10 + 1.5 * l}% chance to strike for ${(1.8 + 0.12 * l).toFixed(2)}× damage. Can't be combined with Heavy Blow.`},
  leech:  {n: 'Leech', ab: 'LE', k: 'passive', d: l => `Attacks heal you for ${6 + 2 * l}% of damage dealt.`},
  thorn:  {n: 'Thornhide', ab: 'TH', k: 'passive', d: l => `Attackers close by take ${8 + 3 * l}% of the damage back.`},
  fleet:  {n: 'Fleetfoot', ab: 'FF', k: 'passive', d: l => `+${4 + 2 * l}% movement speed and +${3 * l}% attack speed.`},
  split:  {n: 'Split Shot', ab: 'SS', k: 'passive', ro: 1, d: l => `Attacks also hit up to ${SPLIT(l)[0]} more enemies for ${Math.round(SPLIT(l)[1] * 100)}% damage.`},
  horn:   {n: 'Rally Horn', ab: 'RH', k: 'passive', d: l => `Aura: soldiers and heroes within 540 deal ${5 + 3 * l}% more damage.`},
  stone:  {n: 'Stoneskin', ab: 'ST', k: 'passive', d: l => `+${(1 + 0.8 * l).toFixed(1)} armour.`},
  wisp:   {n: 'Ember Wisps', ab: 'EW', k: 'active', cd: 16, mp: 90, d: l => `Calls ${l >= 3 ? 3 : 2} ember wisps for 20s. They attack what you attack and throw fire for ${14 + 7 * l}; ${180 + 60 * l} health each.`},
  turret: {n: 'Bolt Turret', ab: 'BT', k: 'active', cd: 14, mp: 80, d: l => `Builds a turret on a spot up to 300 away, for 20s: ${400 + 120 * l} health, bolts for ${18 + 9 * l} at range 360.`},
  chain:  {n: 'Chain Spark', ab: 'CS', k: 'ult', cd: 22, mp: 140, d: l => `Ultimate. Lightning jumps between ${4 + l} enemies, ${120 + 80 * l} damage each.`},
  wardens:{n: 'Call Wardens', ab: 'CW', k: 'ult', cd: 45, mp: 150, d: l => `Ultimate. Summons ${l >= 3 ? 3 : 2} stone wardens with ${500 + 250 * l} health for 25s. They attack what you attack.`},
  second: {n: 'Second Wind', ab: 'SW', k: 'ult', d: l => `Ultimate, passive. A killing blow instead leaves you at ${30 + 15 * l}% health. Recharges in ${180 - 30 * l}s.`},
  grove:  {n: 'Thornwood Guardian', ab: 'TG', k: 'ult', cd: 70, mp: 160, d: l => `Ultimate. Raises a Thornwood Guardian for 30s: ${1200 + 600 * l} health, hits for ${45 + 25 * l}, and makes nearby enemy soldiers attack it.`},
  barrage:{n: 'Rocket Barrage', ab: 'RK', k: 'ult', cd: 60, mp: 150, d: l => `Ultimate. Three volleys of rockets hit the target area over 2 seconds, ${90 + 60 * l} damage each.`},
  eclipse:{n: 'Eclipse', ab: 'EC', k: 'ult', cd: 90, mp: 150, d: l => `Ultimate. After 1s, darkness crushes a wide area for ${250 + 175 * l} damage.`},
  hew:    {n: 'Wide Swing', ab: 'WS', k: 'passive', mo: 1, d: l => `Attacks also deal ${14 + 3 * l}% of their damage to everything within 140 of the target.`},
  brand:  {n: 'Searing Brand', ab: 'BR', k: 'passive', d: l => `Attacks set soldiers and heroes alight: ${6 + 4 * l} damage per second for 3s.`},
  fury:   {n: 'Battle Fury', ab: 'BF', k: 'active', cd: 20, mp: 60, d: l => `For 8s you attack ${20 + 6 * l}% faster and move 10% faster.`},
  veil:   {n: 'Dusk Veil', ab: 'DV', k: 'active', cd: 24, mp: 75, d: l => `Enemies cannot see you for ${N_(2.5 + 0.35 * l)}s and you move 25% faster. Attacking or casting ends it, and that first attack deals ${20 + 14 * l} extra damage.`},
  hurl:   {n: 'Boulder Toss', ab: 'BO', k: 'active', cd: 12, mp: 80, d: l => `Throws a boulder at an enemy up to 420 away: ${50 + 25 * l} damage and a stun of ${N_(0.9 + 0.11 * l)}s.`},
  siphon: {n: 'Soul Siphon', ab: 'SO', k: 'active', cd: 11, mp: 75, d: l => `Tears ${45 + 22 * l} health out of an enemy up to 380 away and gives it to you.`},
  gale:   {n: 'Gale Breath', ab: 'GB', k: 'active', cd: 10, mp: 80, d: l => `A blast of wind 300 long in front of you: ${40 + 22 * l} damage, and it throws enemies back.`},
  roots:  {n: 'Grasping Roots', ab: 'GR', k: 'active', cd: 15, mp: 90, d: l => `Roots hold everything on the ground within 130 of a spot up to 420 away: ${20 + 12 * l} damage. Heroes are held for ${N_(1 + 0.12 * l)}s, soldiers for twice as long.`},
  hush:   {n: 'Hush', ab: 'HU', k: 'active', cd: 22, mp: 85, d: l => `Enemy heroes within 200 of a spot up to 480 away cannot cast for ${N_(1.8 + 0.22 * l)}s. Everything there takes ${20 + 12 * l} damage.`},
  clay:   {n: 'Clay Golem', ab: 'CG', k: 'active', cd: 28, mp: 100, d: l => `Shapes a clay golem for 25s: ${350 + 150 * l} health, hits for ${14 + 6 * l}, enemy soldiers turn on it, and it attacks what you attack.`},
  ward:   {n: 'Amber Shell', ab: 'AS', k: 'active', cd: 16, mp: 80, d: l => `A shell around you and the most wounded allied hero within 360 soaks up ${90 + 45 * l} damage, for up to 8s.`},
  vigor:  {n: 'Ox Heart', ab: 'OH', k: 'passive', d: l => `+${60 + 60 * l} health and +${N_(0.5 + 0.5 * l)} health per second.`},
  train:  {n: 'Old Drills', ab: 'OD', k: 'passive', d: l => `+${1 + 2 * l} Strength, Agility and Intelligence.`},
  glow:   {n: 'Hearthglow', ab: 'HG', k: 'passive', aura: 1, d: l => `Aura: allies within 540 regenerate ${N_(2 + 1.5 * l)} health per second.`},
  clear:  {n: 'Clearwater', ab: 'CL', k: 'passive', aura: 1, d: l => `Aura: allied heroes within 540 regenerate ${N_(0.6 + 0.35 * l)} mana per second.`},
  bulw:   {n: 'Shieldmark', ab: 'SM', k: 'passive', aura: 1, d: l => `Aura: allies within 540 have +${N_(1 + 0.5 * l)} armour.`},
  march:  {n: 'Marching Song', ab: 'MS', k: 'passive', aura: 1, d: l => `Aura: allies within 540 move ${N_(3 + 1.5 * l)}% and attack ${4 + 2 * l}% faster.`},
  tide:   {n: 'Dawntide', ab: 'DT', k: 'ult', cd: 80, mp: 170, d: l => `Ultimate. Heals every allied hero, wherever they are, for ${200 + 160 * l}, and soldiers within 540 of you for half of that.`},
  titan:  {n: 'Titan\'s Hour', ab: 'TT', k: 'ult', cd: 75, mp: 130, d: l => `Ultimate. For 14s you grow huge: +${20 + 15 * l}% damage, +${3 + 3 * l} armour and 30% less damage from skills.`},
  giant:  {n: 'Giant\'s Blood', ab: 'GI', k: 'special', d: () => 'Special. +20% health.'},
  echo:   {n: 'Echoing Mind', ab: 'EM', k: 'special', d: () => 'Special. Your skills recharge 20% faster.'},
  wallbreak:{n: 'Wallbreaker', ab: 'WB', k: 'special', d: () => 'Special. Your attacks deal 60% more damage to towers, barracks and the castle.'},
  prospector:{n: 'Prospector\'s Charm', ab: 'PR', k: 'relic', cost: 550, d: () => 'Relic. +40% gold from every kill you make.'},
  quarter:{n: 'Quartermaster\'s Seal', ab: 'QM', k: 'relic', cost: 650, d: () => 'Relic. Soldiers and armory upgrades cost you 20% less.'},
  tome:   {n: 'Tome of Insight', ab: 'TI', k: 'tome', cost: 300, d: () => 'Read at once: +250 experience. Can be bought again.'},
};
const MERCH_POOL = ['prospector', 'quarter', 'tome'];
// shop buildings in each base (team 1 mirrored)
const SHOP_DEF = {
  armory: {n: 'Armory', key: 'U', icon: 'wpn', d: 'Upgrades weapons, plating and vitality for every soldier on your side.', x: 227, y: MCY - 210},
  curio:  {n: 'Curio Shop', key: 'I', icon: 'curio', d: 'Items for your hero. Six inventory slots; draughts stack.', x: 297, y: MCY + 300},
  lodge:  {n: 'Wayfarer\'s Lodge', key: 'L', icon: 'lodge', d: 'Charms that raise your Strength, Agility and Intelligence.', x: 219, y: MCY + 215},
  arms:   {n: 'Hall of Arms', skills: 1, icon: 'hew', d: 'Teaches fighting: stronger attacks, charges and tricks.', x: 370, y: MCY - 290},
  tower:  {n: 'Spellwright\'s Tower', skills: 1, icon: 'ember', d: 'Teaches battle magic and summoning.', x: 487, y: MCY - 195},
  shrine: {n: 'Warden\'s Shrine', skills: 1, icon: 'mend', d: 'Teaches healing, protection and auras.', x: 420, y: MCY + 330},
  elder:  {n: 'Elder Stone', skills: 1, icon: 'eclipse', d: 'Teaches special skills from minute 8 and ultimates from minute 12.', x: 510, y: MCY + 215},
};
// what each skill shop teaches; every hero can learn from all of them
const TEACH = {
  arms: ['hew', 'split', 'heavy', 'keen', 'leech', 'brand', 'fleet', 'whirl', 'lunge', 'fury', 'veil'],
  tower: ['ember', 'shatter', 'rime', 'gale', 'hurl', 'siphon', 'roots', 'hush', 'wisp', 'turret', 'clay'],
  shrine: ['mend', 'ward', 'stone', 'vigor', 'thorn', 'train', 'horn', 'glow', 'clear', 'bulw', 'march'],
  elder: ['chain', 'eclipse', 'barrage', 'wardens', 'grove', 'second', 'titan', 'tide', 'giant', 'echo', 'wallbreak'],
};
const taughtAt = id => Object.keys(TEACH).find(k => TEACH[k].includes(id));
// neutral shops in the woods between the lanes serve both sides; opposite ones are the same kind
const NEUT_DEF = {
  star:  {n: 'Stargazer', icon: 'comet', d: 'Treasures for those who fight with magic.'},
  smith: {n: 'Runesmith', icon: 'fang', d: 'The finest weapons in the vale.'},
  herb:  {n: 'Fen Apothecary', icon: 'elixir', d: 'Strong draughts and a quick way home.'},
  bast:  {n: 'Bastion Armourer', icon: 'bplate', d: 'Armour and boots found nowhere else.'},
};
const NEUT = MERCH_SPOTS.map((p, i) => ({x: p.x, y: p.y, k: ['star', 'smith', 'herb', 'bast'][i >> 1]}));
const NEUT_R = 270;
const SHOPS = [0, 1].map(t => Object.fromEntries(Object.entries(SHOP_DEF).map(([k, s]) => [k, {x: t ? MW - s.x : s.x, y: s.y}])));
// items: stats are added to the hero; use = consumable effect
const ITEMS = {
  potH:   {n: 'Healing Draught', cost: 70, stack: 1, use: 'heal', d: 'Use: restore 320 health. Stacks up to 9.'},
  potM:   {n: 'Mana Draught', cost: 70, stack: 1, use: 'mana', d: 'Use: restore 180 mana. Stacks up to 9.'},
  gaunt:  {n: 'Iron Gauntlets', cost: 260, st: {dmg: 8}, d: '+8 damage.'},
  blade:  {n: 'Warblade', cost: 720, st: {dmg: 20}, d: '+20 damage.'},
  gsword: {n: 'Runed Greatsword', cost: 1650, st: {dmg: 42}, d: '+42 damage.'},
  jerkin: {n: 'Hide Jerkin', cost: 230, st: {ar: 3}, d: '+3 armour.'},
  pauld:  {n: 'Plate Pauldrons', cost: 780, st: {ar: 7}, d: '+7 armour.'},
  ring:   {n: 'Ring of Vigor', cost: 320, st: {hp: 200}, d: '+200 health.'},
  heart:  {n: 'Heartstone', cost: 1050, st: {hp: 550, reg: 3}, d: '+550 health and +3 health per second.'},
  circlet:{n: 'Sage\'s Circlet', cost: 420, st: {mp: 200, mreg: 1.5}, d: '+200 mana and +1.5 mana per second.'},
  boots:  {n: 'Swiftboots', cost: 460, st: {ms: 30}, d: '+30 movement speed.'},
  gloves: {n: 'Quickening Gloves', cost: 620, st: {as: 0.2}, d: '+20% attack speed.'},
  girdle: {n: 'Ox-hide Girdle', shop: 'lodge', cost: 420, st: {str: 6}, d: '+6 Strength.'},
  slippers:{n: 'Fox-fur Slippers', shop: 'lodge', cost: 420, st: {agi: 6}, d: '+6 Agility.'},
  mantle: {n: 'Owl-feather Mantle', shop: 'lodge', cost: 420, st: {int: 6}, d: '+6 Intelligence.'},
  comet:  {n: 'Comet Staff', shop: 'star', cost: 2300, st: {sp: 0.25, int: 10}, d: '+25% skill damage and +10 Intelligence.'},
  tideorb:{n: 'Orb of Tides', shop: 'star', cost: 1500, st: {mp: 350, mreg: 4, cdr: 0.1}, d: '+350 mana, +4 mana per second, and skills recharge 10% faster.'},
  starcl: {n: 'Star-woven Cloak', shop: 'star', cost: 1700, st: {sres: 0.25, hp: 250}, d: '25% less damage from skills and +250 health.'},
  fang:   {n: 'Drakefang Blade', shop: 'smith', cost: 2700, st: {dmg: 60, as: 0.15}, d: '+60 damage and +15% attack speed.'},
  reaver: {n: 'Blood Reaver', shop: 'smith', cost: 2100, st: {dmg: 35, ls: 0.12}, d: '+35 damage. Attacks heal you for 12% of the damage dealt.'},
  maul:   {n: 'Mountain Maul', shop: 'smith', cost: 2200, st: {dmg: 40, hp: 350}, d: '+40 damage and +350 health.'},
  bplate: {n: 'Bastion Plate', shop: 'bast', cost: 2200, st: {ar: 13, hp: 300}, d: '+13 armour and +300 health.'},
  greaves:{n: 'Windstride Greaves', shop: 'bast', cost: 1400, st: {ms: 55, as: 0.12}, d: '+55 movement speed and +12% attack speed.'},
  belt:   {n: 'Belt of the First King', shop: 'bast', cost: 2400, st: {str: 15, agi: 15, int: 15}, d: '+15 Strength, Agility and Intelligence.'},
  potX:   {n: 'Great Healing Draught', shop: 'herb', cost: 170, stack: 1, use: 'heal', amt: 900, d: 'Use: restore 900 health. Stacks up to 9.'},
  elixir: {n: 'Elixir of Wrath', shop: 'herb', cost: 280, stack: 1, use: 'wrath', d: 'Use: +25% damage and +4 armour for 45 seconds. Stacks up to 9.'},
  haste:  {n: 'Hare\'s Draught', shop: 'herb', cost: 140, stack: 1, use: 'haste', d: 'Use: move 35% faster for 12 seconds. Stacks up to 9.'},
  feather:{n: 'Homing Feather', shop: 'herb', cost: 200, stack: 1, use: 'home', d: 'Use: recall to your fountain in 1 second, even while Recall is not ready. Damage cancels it. Stacks up to 9.'},
  crown:  {n: 'Crown of the Vale', shop: 'lodge', cost: 1150, st: {str: 8, agi: 8, int: 8}, d: '+8 Strength, Agility and Intelligence.'},
};
const IKEYS = Object.keys(ITEMS);
const SHOP_ITEMS = shop => IKEYS.filter(k => (ITEMS[k].shop || 'curio') === shop);
const istat = (h, k) => (h.items || []).reduce((s, it) => s + (it && ITEMS[it.id].st ? ITEMS[it.id].st[k] || 0 : 0), 0);
// Skill points: 4 at the start, 2 per hero level, 1 for killing an enemy hero, or bought for gold.
// A skill has 10 levels of 2 points, an ultimate 3 levels of 8 points from minute 12, a special skill one level of 5 points from minute 8.
// how a skill is aimed: at a spot (an area of radius r, up to rng away), in a direction (a line or a cone), or at one enemy.
// Skills that are not in here work around the hero and need no aiming.
const AIM = {
  ember: {k: 'line', len: 480, w: 45}, gale: {k: 'cone', len: 300, a: Math.acos(0.8)},
  shatter: {k: 'spot', rng: 480, r: 170}, roots: {k: 'spot', rng: 420, r: 130}, hush: {k: 'spot', rng: 480, r: 200},
  barrage: {k: 'spot', rng: 480, r: 220}, eclipse: {k: 'spot', rng: 540, r: 280}, lunge: {k: 'spot', rng: 420, r: 120, clip: 1},
  turret: {k: 'spot', rng: 300, r: 30, build: 1, see: 360}, grove: {k: 'spot', rng: 300, r: 40, build: 1},
  hurl: {k: 'unit', rng: 420}, siphon: {k: 'unit', rng: 380}, chain: {k: 'unit', rng: 480, bld: 1},
};
const SKK = id => { const k = SK[id] && SK[id].k; return k === 'ult' || k === 'special' ? k : k === 'active' || k === 'passive' ? 'skill' : ''; };
// Split Shot: how many more enemies an attack hits, and for what share of its damage
const SPLIT = l => [1 + Math.ceil(l / 2), 0.4 + 0.025 * l];
const MAXL = id => ({ult: 3, special: 1, skill: 10})[SKK(id)] || 0;
const PTS = id => ({ult: 8, special: 5, skill: 2})[SKK(id)] || 0;
const OPENS = id => ({ult: 720, special: 480})[SKK(id)] || 0;
const POINT_COST = 500, SLOTS = 5;   // slots 0-4 hold skills, 5 the ultimate, 6 the special skill

/* ---------- helpers ---------- */
const dist = (a, b) => dhypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + rand() * (b - a);
const pick = a => a[Math.floor(rand() * a.length)];
const XP_R = 780;   // heroes this close to a dying enemy share its experience: the original's 1300 x 0.6
const xpNeed = l => 160 + 50 * (l - 1);
const creepLvl = w => 1 + Math.floor(Math.max(0, w - 1) / 8);
function lanePath(team, lane) { const p = LANES[lane].map(([x, y]) => ({x, y})); return team ? p.reverse() : p; }


/* ---------- world layout shared with the renderer: trees, ponds, ruins ---------- */
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return dhypot(ax + t * dx - px, ay + t * dy - py); }
function laneDist(x, y) { let m = 1e9; for (const L of LANES) for (let i = 0; i < L.length - 1; i++) m = Math.min(m, segDist(x, y, L[i][0], L[i][1], L[i + 1][0], L[i + 1][1])); return m; }
// the river comes down east of the central valley, crosses it in the middle, and leaves west of it
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const riverX = y => MCX + 400 * (1 - 2 * sstep(MCY - 800, MCY + 800, y)) + 40 * dsin((y - MCY) / 230) + 18 * dsin((y - MCY) / 97);
const trailDist = (x, y) => { let m = 1e9; for (const L of TRAILS) for (let i = 0; i < L.length - 1; i++) m = Math.min(m, segDist(x, y, L[i][0], L[i][1], L[i + 1][0], L[i + 1][1])); return m; };
// distance to any road: a footpath counts as a road 45 narrower than a lane
const roadDist = (x, y) => Math.min(laneDist(x, y), trailDist(x, y) + 45);
const twice = (x, y, r, k) => [{...PO(x, y), r}, {...PO(-x, -y), r: r + k}];   // the same thing on both halves of the map
const PONDS = [...twice(-4300, 1500, 130, 0), ...twice(-4400, -1650, 120, 0), ...twice(-1900, -4950, 135, 0), ...twice(-1700, 4700, 115, 0), ...twice(-6100, 5300, 140, 0), ...twice(-5600, -5400, 120, 0)];
const RUINS = [...twice(-2300, 2950, 0.4, 3.14), ...twice(-3900, -2900, 1.2, 3.14), ...twice(-5900, 1500, 2.2, 3.14), ...twice(-4700, 5200, 0.9, 3.14), ...twice(-1500, -900, 2.7, 3.14)];
const baseDist = (x, y) => Math.min(dhypot(x - BASEC[0].x, y - BASEC[0].y), dhypot(x - BASEC[1].x, y - BASEC[1].y));
const pondD = (x, y) => { let m = 9; for (const p of PONDS) m = Math.min(m, dhypot(x - p.x, y - p.y) / p.r); return m; };
const eastK = (x, y) => sstep(-160, 160, x - riverX(y));
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// the same trees every game: k = leafy | pine | dead
const TREES = (() => {
  const R = mulberry(7), out = [];
  const ok = (x, y) => pondD(x, y) > 1.35 && !RUINS.some(r => dhypot(r.x - x, r.y - y) < 120) && roadDist(x, y) > 135 && Math.abs(x - riverX(y)) > 140
    && baseDist(x, y) > BASER && !TOWERS.some(([, tx, ty]) => [1, -1].some(k => { const q = PO(tx * k, ty * k); return dhypot(q.x - x, q.y - y) < 90; })) && !MERCH_SPOTS.some(s => dhypot(s.x - x, s.y - y) < 170)
    && ![0, 1].some(t => [0, 1, 2].some(l => [0, 1, 2, 3].some(i => { const q = bkPos(t, l, i); return dhypot(q.x - x, q.y - y) < 85; })));
  for (let i = 0; i < 70000 && out.length < 9000; i++) {
    const x = R() * (MW + 600) - 300, y = R() * (MH + 600) - 300, off = x < 0 || y < 0 || x > MW || y > MH;
    if (!off && !ok(x, y)) continue;
    if (!off && R() < 0.25) continue;
    const t = {x, y, s: 0.8 + R() * 0.6, r: R() * 6, c: R(), e: eastK(x, y) > R()};
    t.k = t.e && R() < 0.22 ? 'dead' : R() < 0.45 ? 'pine' : 'leafy';
    out.push(t);
  }
  return out.filter(t => !CAMPS.some(c => dhypot(c.x - t.x, c.y - t.y) < 165));   // clearings for the camps
})();

/* ---------- terrain height: shared by the renderer and line of sight ---------- */
function terrainH(x, y) {
  const ld = roadDist(x, y), bd = baseDist(x, y) - BASER + 440, rv = Math.abs(x - riverX(y));
  const n = dsin(x * 0.0042 + 1.3) * dcos(y * 0.0051 + 0.7) * 0.55 + dsin(x * 0.011 + y * 0.007) * 0.3 + dsin(x * 0.023 - y * 0.019 + 2) * 0.15;
  let h = (n * 0.5 + 0.62) * 58 * sstep(110, 380, ld) * sstep(380, 620, bd);
  // the wilds between the lanes sit on a raised shelf: from a lane you see its rim, not what lies beyond
  h = Math.max(h, 36 * sstep(140, 230, ld) * sstep(380, 620, bd));
  const gate = sstep(-0.2, 0.2, dsin(x * 0.0031 + 0.4) + dcos(y * 0.0043 - 1.1) * 0.6);
  h += 46 * sstep(250, 285, ld) * sstep(560, 640, bd) * gate;
  const pd = pondD(x, y); if (pd < 1.3) h = h * sstep(0.7, 1.3, pd) - 16 * (1 - sstep(0.7, 1.15, pd));
  const carve = 1 - sstep(60, 125, rv);
  h = h * (1 - carve) - 18 * carve + 15 * carve * (1 - sstep(70, 120, ld));
  const edge = Math.min(x, MW - x, y, MH - y);
  h += (1 - sstep(-200, 240, edge)) * 90;
  return h;
}

/* ---------- obstacles: units bump off them, heroes path around them ---------- */
const OBS = [];
for (const t of TREES) if (t.x > -30 && t.y > -30 && t.x < MW + 30 && t.y < MH + 30) OBS.push({x: t.x, y: t.y, r: (t.k === 'dead' ? 11 : 19) * t.s});
for (const p of PONDS) OBS.push({x: p.x, y: p.y, r: p.r * 0.95});
for (const r of RUINS) OBS.push({x: r.x, y: r.y, r: 44});
for (const t of [0, 1]) for (const k in SHOPS[t]) OBS.push({x: SHOPS[t][k].x, y: SHOPS[t][k].y, r: k === 'curio' || k === 'tower' || k === 'elder' ? 28 : 32});
for (const n of NEUT) OBS.push({x: n.x, y: n.y, r: 34});
for (const f of FOUNT) OBS.push({x: f.x, y: f.y, r: 76});
// where heroes appear at their fountain: in front of it, on the side of the castle
const homeX = team => FOUNT[team].x + (team ? -130 : 130);
const CASTLE_H = 84;   // the castle is a square: half the length of a wall
const OH = 100, OHW = Math.ceil(MW / OH) + 2, OHASH = new Map();
for (const o of OBS) for (let cy = Math.floor((o.y - o.r) / OH); cy <= Math.floor((o.y + o.r) / OH); cy++) for (let cx = Math.floor((o.x - o.r) / OH); cx <= Math.floor((o.x + o.r) / OH); cx++) {
  const k = (cy + 1) * OHW + cx + 1; if (!OHASH.has(k)) OHASH.set(k, []); OHASH.get(k).push(o);
}
let BLDS = [];
function pushOut(e, o, r, ux, uy) {
  if (o.kind === 'castle') {   // out over the nearest wall
    const dx = e.x - o.x, dy = e.y - o.y, m = CASTLE_H + e.r * 0.55, ax = Math.abs(dx), ay = Math.abs(dy); if (ax >= m || ay >= m) return;
    const sd = e.id & 1 ? 1 : -1;
    if (ax > ay) { const n = dx < 0 ? -1 : 1; e.x = o.x + n * m; if (ux !== undefined && ux * n < -0.85) e.y += sd * 2.5; }
    else { const n = dy < 0 ? -1 : 1; e.y = o.y + n * m; if (uy !== undefined && uy * n < -0.85) e.x += sd * 2.5; }
    return;
  }
  const dx = e.x - o.x, dy = e.y - o.y, d = dhypot(dx, dy) || 0.01, m = r + e.r * 0.55;
  if (d >= m) return;
  const nx = dx / d, ny = dy / d;
  e.x = o.x + nx * m; e.y = o.y + ny * m;
  // walking straight into it: slip sideways so nobody gets stuck head-on
  if (ux !== undefined && ux * nx + uy * ny < -0.85) { const sd = e.id & 1 ? 1 : -1; e.x += -ny * sd * 2.5; e.y += nx * sd * 2.5; }
}
function unblock(e, ux, uy) {
  const l = OHASH.get((Math.floor(e.y / OH) + 1) * OHW + Math.floor(e.x / OH) + 1);
  if (l) for (const o of l) pushOut(e, o, o.r, ux, uy);
  for (const b of BLDS) if (!b.dead && Math.abs(b.x - e.x) < 120 && Math.abs(b.y - e.y) < 120) pushOut(e, b, b.r * 0.8, ux, uy);
}
// walkability grid for hero pathing, obstacles grown by a hero's size
const GCS = 20, GW = Math.ceil(MW / GCS), GHH = Math.ceil(MH / GCS), SBLK = new Uint8Array(GW * GHH), BLK = new Uint8Array(GW * GHH);
for (const o of OBS) {
  const rr = o.r + 13;
  for (let cy = Math.max(0, Math.floor((o.y - rr) / GCS)); cy <= Math.min(GHH - 1, Math.floor((o.y + rr) / GCS)); cy++)
    for (let cx = Math.max(0, Math.floor((o.x - rr) / GCS)); cx <= Math.min(GW - 1, Math.floor((o.x + rr) / GCS)); cx++)
      if (dhypot((cx + 0.5) * GCS - o.x, (cy + 0.5) * GCS - o.y) < rr) SBLK[cy * GW + cx] = 1;
}
BLK.set(SBLK);
// living buildings join the walkability grid; called at game start and whenever one falls
function rebuildBlk() {
  BLK.set(SBLK); BLDS = G ? G.ents.filter(e => isBld(e) && !e.dead) : [];
  for (const b of BLDS) {
    const sq = b.kind === 'castle', rr = (sq ? CASTLE_H : b.r * 0.8) + 13;
    for (let cy = Math.max(0, Math.floor((b.y - rr) / GCS)); cy <= Math.min(GHH - 1, Math.floor((b.y + rr) / GCS)); cy++)
      for (let cx = Math.max(0, Math.floor((b.x - rr) / GCS)); cx <= Math.min(GW - 1, Math.floor((b.x + rr) / GCS)); cx++)
        if (sq ? Math.abs((cx + 0.5) * GCS - b.x) < rr && Math.abs((cy + 0.5) * GCS - b.y) < rr : dhypot((cx + 0.5) * GCS - b.x, (cy + 0.5) * GCS - b.y) < rr) BLK[cy * GW + cx] = 1;
  }
  rebuildCoarse();
}
const gcell = (x, y) => clamp(Math.floor(y / GCS), 0, GHH - 1) * GW + clamp(Math.floor(x / GCS), 0, GW - 1);
const blockedAt = (x, y) => BLK[gcell(x, y)] === 1;
function clearLine(ax, ay, bx, by) { const n = Math.ceil(dhypot(bx - ax, by - ay) / 8); for (let i = 1; i <= n; i++) if (blockedAt(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; }
function freeNear(x, y) {
  if (!blockedAt(x, y)) return {x, y};
  const cx = Math.floor(x / GCS), cy = Math.floor(y / GCS);
  for (let r = 1; r < 25; r++) { let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GHH || BLK[ny * GW + nx]) continue; const px = (nx + 0.5) * GCS, py = (ny + 0.5) * GCS, d = dhypot(px - x, py - y); if (d < bd) { bd = d; best = {x: px, y: py}; } }
    if (best) return best; }
  return {x, y};
}
const PG = new Float32Array(GW * GHH), PF = new Int32Array(GW * GHH), PSEEN = new Int32Array(GW * GHH); let pstamp = 0;
// long walks are planned on a grid twice as coarse (a cell is open only if all of it is), then joined up at both ends
const CW = Math.floor(GW / 2), CHH = Math.floor(GHH / 2), CBLK = new Uint8Array(CW * CHH);
function rebuildCoarse() { for (let y = 0; y < CHH; y++) for (let x = 0; x < CW; x++) { const k = y * 2 * GW + x * 2; CBLK[y * CW + x] = BLK[k] | BLK[k + 1] | BLK[k + GW] | BLK[k + GW + 1]; } }
function coarseNear(x, y) {
  const cx = clamp(Math.floor(x / GCS / 2), 0, CW - 1), cy = clamp(Math.floor(y / GCS / 2), 0, CHH - 1);
  for (let r = 0; r < 6; r++) { let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const nx = cx + dx, ny = cy + dy; if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || nx < 0 || ny < 0 || nx >= CW || ny >= CHH || CBLK[ny * CW + nx]) continue; const px = (nx + 0.5) * GCS * 2, py = (ny + 0.5) * GCS * 2, d = dhypot(px - x, py - y); if (d < bd) { bd = d; best = {x: px, y: py}; } }
    if (best) return best; }
  return null;
}
function findPath(sx, sy, tx, ty) {
  if (dhypot(tx - sx, ty - sy) > 700) {
    const a = coarseNear(sx, sy), b = coarseNear(tx, ty);
    if (a && b) {
      const p0 = clearLine(sx, sy, a.x, a.y) ? [a] : searchGrid(BLK, GW, GHH, GCS, 2500, sx, sy, a.x, a.y, 1), p2 = clearLine(b.x, b.y, tx, ty) ? [{x: tx, y: ty}] : searchGrid(BLK, GW, GHH, GCS, 2500, b.x, b.y, tx, ty, 1);
      const p1 = p0 && p2 && searchGrid(CBLK, CW, CHH, GCS * 2, 40000, a.x, a.y, b.x, b.y);
      if (p1) return pullTight(sx, sy, p0.concat(p1, p2));
    }
  }
  const c = searchGrid(BLK, GW, GHH, GCS, 25000, sx, sy, tx, ty);
  return c && pullTight(sx, sy, c);
}
// keep only the corners: skip every point we can see past
function pullTight(sx, sy, cells) {
  const out = []; let cx = sx, cy = sy, k = 0;
  while (k < cells.length) { let far = k; for (let j = Math.min(cells.length - 1, k + 60); j > k; j--) if (clearLine(cx, cy, cells[j].x, cells[j].y)) { far = j; break; } out.push(cells[far]); cx = cells[far].x; cy = cells[far].y; k = far + 1; }
  return out;
}
function searchGrid(BLK, GW, GHH, GCS, lim, sx, sy, tx, ty, strict) {
  const gcell = (x, y) => clamp(Math.floor(y / GCS), 0, GHH - 1) * GW + clamp(Math.floor(x / GCS), 0, GW - 1);
  const s = gcell(sx, sy), g = gcell(tx, ty); if (s === g) return [{x: tx, y: ty}];
  pstamp++; const heap = [];
  const hcost = i => { const dx = Math.abs(i % GW - g % GW), dy = Math.abs(Math.floor(i / GW) - Math.floor(g / GW)); return (dx + dy + (1.414 - 2) * Math.min(dx, dy)) * GCS; };
  const push = (fv, i) => { heap.push([fv, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  PSEEN[s] = pstamp; PG[s] = 0; PF[s] = -1; push(hcost(s), s);
  let n = 0, end = s, eh = hcost(s);
  while (heap.length && n++ < lim) {
    const [, i] = pop(); if (i === g) { end = g; break; }
    const hi = hcost(i); if (hi < eh) { eh = hi; end = i; }   // cannot get there: remember the nearest spot
    const x = i % GW, y = (i - x) / GW;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GHH) continue;
      const j = ny * GW + nx; if (BLK[j] && j !== g) continue;
      if (dx && dy && (BLK[y * GW + nx] || BLK[ny * GW + x])) continue; // no corner cutting
      const c = PG[i] + (dx && dy ? 1.414 : 1) * GCS;
      if (PSEEN[j] === pstamp && PG[j] <= c) continue;
      PSEEN[j] = pstamp; PG[j] = c; PF[j] = i; push(c + hcost(j), j);
    }
  }
  if (end === s || (end !== g && strict)) return null;
  const cells = []; for (let i = end; i !== -1; i = PF[i]) cells.push({x: (i % GW + 0.5) * GCS, y: (Math.floor(i / GW) + 0.5) * GCS});
  cells.reverse(); if (end === g) cells[cells.length - 1] = {x: tx, y: ty};
  return cells;
}
// walk a hero toward (x, y), going around obstacles; tol = how far the goal may drift before re-planning
function walk(h, x, y, dt, tol) {
  const goal = freeNear(x, y);
  const p = h.path, far = dhypot(goal.x - h.x, goal.y - h.y);
  if (h.ai) tol = Math.max(tol || 1, far / 8);
  if (!p || dhypot(goal.x - p.gx, goal.y - p.gy) > (tol || 1) || G.t - p.t > (far > 1200 ? 12 : 4)) {
    h.path = {gx: goal.x, gy: goal.y, t: G.t, pts: clearLine(h.x, h.y, goal.x, goal.y) ? [goal] : (findPath(h.x, h.y, goal.x, goal.y) || [goal])};
  }
  const pts = h.path.pts;
  while (pts.length > 1 && dhypot(pts[0].x - h.x, pts[0].y - h.y) < 10) pts.shift();
  const wp = pts[0];
  const ox = h.x, oy = h.y;
  const done = moveTo(h, wp.x, wp.y, dt) && pts.length <= 1;
  // stuck against something for a while: give up rather than grind forever
  if (dhypot(h.x - ox, h.y - oy) < speedOf(h) * dt * 0.15 && h.stunT <= 0) { h.stuck = (h.stuck || 0) + dt; if (h.stuck > 0.8) { h.stuck = 0; h.path = null; return true; } } else h.stuck = 0;
  return done || (pts.length <= 1 && dhypot(goal.x - h.x, goal.y - h.y) < 6);
}

/* ---------- vision: what each side can see. Nothing attacks what its side cannot see ---------- */
const FC = 40, FW = Math.ceil(MW / FC), FH = Math.ceil(MH / FC);
const VIS = [new Uint8Array(FW * FH), new Uint8Array(FW * FH)];
const VBASE = [{key: '', grid: new Uint8Array(FW * FH)}, {key: '', grid: new Uint8Array(FW * FH)}];
// Line of sight on the fog grid. Each cell knows its ground height and whether a tree stands in it.
// Trees block sight (you see the first trees of a wood, not inside it) unless you look down on them
// from higher ground; ground higher than the viewer blocks too, so high ground sees low ground but
// not the other way round. Flyers see over everything.
const FGH = new Float32Array(FW * FH), FTREE = new Uint8Array(FW * FH);
for (let cy = 0; cy < FH; cy++) for (let cx = 0; cx < FW; cx++) {
  let h = 0; for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) h += terrainH((cx + ox) * FC, (cy + oy) * FC);
  FGH[cy * FW + cx] = h / 4;
}
{ // a cell is woodland if a tree covers it, or two or more trees grow close by
  const near = new Uint8Array(FW * FH);
  for (const t of TREES) {
    if (t.k === 'dead') continue;
    const r = 19 * t.s + 6, R2 = 75;
    for (let cy = Math.max(0, Math.floor((t.y - R2) / FC)); cy <= Math.min(FH - 1, Math.floor((t.y + R2) / FC)); cy++)
      for (let cx = Math.max(0, Math.floor((t.x - R2) / FC)); cx <= Math.min(FW - 1, Math.floor((t.x + R2) / FC)); cx++) {
        const d = dhypot((cx + 0.5) * FC - t.x, (cy + 0.5) * FC - t.y), k = cy * FW + cx;
        if (d < r) FTREE[k] = 1;
        if (d < R2 && ++near[k] >= 2) FTREE[k] = 1;
      }
  }
}
const EYE = {hero: 20, creep: 16, summon: 16, tower: 45, castle: 60, barracks: 25};
function markSight(grid, x, y, r, eye, fly) {
  const gx = clamp(Math.floor(x / FC), 0, FW - 1), gy = clamp(Math.floor(y / FC), 0, FH - 1);
  const ground = terrainH(x, y), rise = ground + 14 + Math.max(0, (eye || 20) - 20) * 0.4;
  // higher ground sees farther: +1% range for every 3 units above the valley floor, at most +25%
  if (!fly) r *= 1 + clamp((ground - 12) / 300, 0, 0.25);
  grid[gy * FW + gx] = 1;
  const rc = r / FC, n = Math.ceil(Math.PI * 2 * rc * 1.4);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, dx = dcos(a) * 0.5, dy = dsin(a) * 0.5;
    let px = x / FC, py = y / FC, inTrees = 0, lastK = -1;
    for (let s = 0; s < rc * 2; s++) {
      px += dx; py += dy;
      const cx = Math.floor(px), cy = Math.floor(py);
      if (cx < 0 || cy < 0 || cx >= FW || cy >= FH) break;
      const k = cy * FW + cx;
      if (k === lastK) continue; lastK = k;
      if (fly) { grid[k] = 1; continue; }
      const gh = FGH[k];
      if (gh > rise) { grid[k] = 1; break; }              // a rise: you see its face, not beyond
      grid[k] = 1;
      if (FTREE[k] && ground < gh + 30 && (cx !== gx || cy !== gy)) { if (++inTrees > 1) break; }  // see one tree deep, unless looking down on the wood
    }
  }
}
function computeVision() {
  const night = isNight(G.t);
  for (const team of [0, 1]) {
    const grid = VIS[team], base = VBASE[team];
    // buildings never move: their sight is worked out once and reused until one falls or night turns
    const key = night + ':' + G.ents.filter(e => e.team === team && isBld(e) && !e.dead).length;
    if (base.key !== key) {
      grid.fill(0);
      for (const e of G.ents) if (e.team === team && isBld(e) && !e.dead) markSight(grid, e.x, e.y, sightOf(e, night), EYE[e.kind]);
      markSight(grid, FOUNT[team].x, FOUNT[team].y, 420, 30);
      base.key = key; base.grid.set(grid);
    } else grid.set(base.grid);
    // soldiers march in clumps: one look from each clump is enough
    const done = [];
    for (const e of G.ents) {
      if (e.team !== team || e.dead || isBld(e) || e.kind === 'npc') continue;
      const r = sightOf(e, night); if (!r) continue;
      if (e.kind !== 'hero' && done.some(d => d.fly === !!e.fly && Math.abs(d.x - e.x) < 45 && Math.abs(d.y - e.y) < 45)) continue;
      done.push({x: e.x, y: e.y, fly: !!e.fly});
      markSight(grid, e.x, e.y, r, EYE[e.kind], e.fly);
    }
  }
}
const visCell = (team, x, y) => VIS[team][clamp(Math.floor(y / FC), 0, FH - 1) * FW + clamp(Math.floor(x / FC), 0, FW - 1)];
// a building counts as seen when any part of it is in sight; everything else by where it stands
const bldSeen = (team, o) => { const k = o.r * 0.7; return !!(visCell(team, o.x, o.y) || visCell(team, o.x + k, o.y) || visCell(team, o.x - k, o.y) || visCell(team, o.x, o.y + k) || visCell(team, o.x, o.y - k)); };
const canSee = (team, o) => o.team === team || (!(o.veilT > G.t) && (team > 1 || (isBld(o) ? bldSeen(team, o) : !!visCell(team, o.x, o.y))));

/* ---------- state ---------- */
let idx = new Map();
const get = id => idx.get(id);
const isBld = e => e.kind === 'tower' || e.kind === 'castle' || e.kind === 'barracks';
const me = () => G && get(G.me);

function add(e) { e.id = G.nid++; e.hp = e.hp ?? e.mhp; e.acd = 0; e.stunT = 0; e.slowT = 0; e.slowA = 0; G.ents.push(e); idx.set(e.id, e); return e; }

// barracks stand along the first stretch of each lane, on alternating sides; the plainest soldiers come from the outermost
function bkPos(team, lane, i) {
  const n = BK_SLOT[BK_KINDS[team][i]], k = team ? -1 : 1, side = n % 2 ? 1 : -1, off = 100 / MS;
  if (lane === 1) return PO((-6656 + 768 * n) * k, side * off * k);
  const u = lane ? -1 : 1, d = 512 * n, q = side * off * 0.7071;
  return PO((-7680 + d + q) * k, (1792 + d - q) * u);
}
function newGame(heroId, seed, setup) {
  if (seed === undefined) seed = (Math.random() * 4294967296) >>> 0;
  G = {map: MW, sk: 2, gid: seed + ':' + Date.now(), rs: seed | 0, seed: seed | 0, t: 0, tick: 0, nid: 1, ents: [], proj: [], fx: [], pend: [], wave: 0, waveT: 20, over: 0, paused: 0, log: [],
    counts: [0, 1].map(t => Object.fromEntries(UOF[t].map((k, i) => [k, i === 0 ? 2 : i === 1 ? 1 : 0]))),
    bought: [0, 1].map(t => Object.fromEntries(UOF[t].map(k => [k, 0]))),
    arm: [0, 1].map(() => ({wpn: 0, plt: 0, vit: 0})), camps: CAMPS.map(() => ({n: 0, at: 30})),
    spent: 0, ak: [0, 0], merch: {x: MERCH_SPOTS[0].x + 105, y: MERCH_SPOTS[0].y + 40, spot: 0, stock: [], t: MERCH_EVERY}, me: 0};
  idx = new Map();
  for (const team of [0, 1]) {
    add({kind: 'castle', team, x: CASTLE[team].x, y: CASTLE[team].y, r: 70, mhp: 36000, dmg: 120, ai: 1.1, rng: 390, ar: 12});
    for (let lane = 0; lane < 3; lane++) {
      for (const [l, x, y] of TOWERS) if (l === lane) {
        // 68 piercing damage a second, as in the original. The two towers of a pair stand closer here than there, so the range is a little shorter
        // than the original's 700 x 0.6; it still outreaches every hero.
        // the middle lane is turned by half a turn for the other side, the outer lanes are mirrored
        const p = team ? PO(-x, lane === 1 ? -y : y) : PO(x, y);
        add({kind: 'tower', team, lane, x: p.x, y: p.y, r: 30, mhp: 5000, dmg: 68, ai: 1, rng: 370, ar: 9});
      }
      BK_KINDS[team].forEach((bk, i) => { const q = bkPos(team, lane, i); add({kind: 'barracks', bk, team, lane, x: q.x, y: q.y, r: 34, mhp: 3500, ar: 8}); });
    }
  }
  // 5 against 5: every hero is in every game. Without a setup the player is Sunward's first hero and the AI plays the rest.
  const picks = setup ? setup.picks : [[heroId, null, null, null, null], [null, null, null, null, null]];
  const names = setup ? setup.names : [['You', null, null, null, null], [null, null, null, null, null]];
  const others = shuffle(HEROES.filter(h => !picks[0].includes(h.id) && !picks[1].includes(h.id)));
  const laneOf = [1, 0, 2, 0, 2];
  G.slots = [[], []];
  for (const team of [0, 1]) for (let i = 0; i < 5; i++) {
    const def = picks[team][i] ? HEROES.find(h => h.id === picks[team][i]) : others.shift();
    const h = mkHero(def, team, laneOf[i], !names[team][i]);
    if (names[team][i]) h.pn = String(names[team][i]).slice(0, 20);
    G.slots[team][i] = h.id;
  }
  // one computer hero of each side, from a lane that has two, lives off the camps in the woods
  for (const team of [0, 1]) {
    const c = G.slots[team].slice(1).map(get).filter(h => h.ai).sort((a, b) => JUNGLE.indexOf(a.hid) - JUNGLE.indexOf(b.hid))[0];
    if (c) c.jg = 1;
  }
  G.me = G.slots[0][0];
  restockMerchant(); rebuildBlk();
  say('The valley wakes. First wave in 20 seconds: click one of your barracks to buy soldiers.', 'hot');
  return G;
}

const JUNGLE = ['varka', 'brannoc', 'nyx', 'tamsin', 'brenna', 'odo', 'isolde', 'quill', 'pell', 'oriel'];   // who suits it best
function mkHero(def, team, lane, ai) {
  const F = FOUNT[team];
  const h = add({kind: 'hero', team, lane, ai: ai ? 1 : 0, hid: def.id, name: def.name, x: homeX(team), y: F.y + rnd(-60, 60), r: 18,
    lvl: 1, xp: 0, gold: 300, ap: 4, skills: [], relic: null, items: [null, null, null, null, null, null], ck: 0, icd: 0, cds: {}, kills: 0, deaths: 0, assists: 0, dmgBy: {}, lastAtk: -10, hits: 0, swT: 0,
    ord: null, respawn: 0, dead: 0, pauses: 3, goHome: 0, lastShop: 0, think: 0, recall: 0, recallCd: 0, mhp: 0, mmp: 0});
  h.ai = ai ? 1 : 0;
  refreshHero(h); h.hp = h.mhp; h.mp = h.mmp;
  if (ai) aiLearn(h);
  return h;
}
const hdef = h => HEROES.find(d => d.id === h.hid);
const tierOf = (h, id) => { const s = h.skills && h.skills.find(x => x.id === id); return s ? s.l : 0; };
const lvlOf = tierOf;

function refreshHero(h) {
  const d = hdef(h), L = h.lvl - 1;
  const hpF = h.mhp ? h.hp / h.mhp : 1, mpF = h.mmp ? h.mp / h.mmp : 1;
  // attributes: base + growth per level (+ items). Level-1 stats match the hero's listed numbers.
  const ks = ['str', 'agi', 'int'], base = ks.map((k, i) => d.at[i] + d.gr[i] * L), tr = lvlOf(h, 'train'), vg = lvlOf(h, 'vigor'), bon = ks.map(k => istat(h, k) + (tr ? 1 + 2 * tr : 0));
  h.str = Math.floor(base[0]) + bon[0]; h.agi = Math.floor(base[1]) + bon[1]; h.int = Math.floor(base[2]) + bon[2];
  h.abon = bon; h.pri = d.pri;
  const pi = ks.indexOf(d.pri);
  h.mhp = Math.round((HB.hp + PER.hp * h.str + istat(h, 'hp') + (vg ? 60 + 60 * vg : 0)) * (tierOf(h, 'giant') ? 1.2 : 1));
  h.mmp = HB.mp + PER.mp * h.int + istat(h, 'mp');
  h.idmg = istat(h, 'dmg') + bon[pi]; h.iar = istat(h, 'ar') + PER.ar * bon[1];
  h.bdmg = d.dmg + h[d.pri] + istat(h, 'dmg');
  h.ar0 = HB.ar + d.ar + PER.ar * h.agi + (lvlOf(h, 'stone') ? 1 + 0.8 * lvlOf(h, 'stone') : 0) + istat(h, 'ar');
  const fl = lvlOf(h, 'fleet');
  h.ms = d.ms * (1 + (fl ? 0.04 + 0.02 * fl : 0)) + istat(h, 'ms');
  h.ai0 = d.ai / (1 + PER.as * h.agi + 0.03 * fl + istat(h, 'as'));
  h.spAmp = istat(h, 'sp'); h.spellRes = istat(h, 'sres'); h.lsteal = istat(h, 'ls'); h.cdr = (tierOf(h, 'echo') ? 0.8 : 1) * (1 - istat(h, 'cdr'));
  h.hreg = 0.3 + PER.hreg * h.str + (vg ? 0.5 + 0.5 * vg : 0); h.mreg = 0.5 + PER.mreg * h.int;
  h.ireg = istat(h, 'reg'); h.imreg = istat(h, 'mreg');
  h.rng = d.rng; h.ranged = d.ranged; h.innate = d.innate;
  if (h.hp !== undefined) { h.hp = Math.min(h.mhp, hpF * h.mhp); h.mp = Math.min(h.mmp, mpF * h.mmp); }
}

/* ---------- messages / fx ---------- */
function say(text, cls, aud) { G.log.push(Object.assign({t: G.t, text, cls: cls || ''}, aud)); if (G.log.length > 80) G.log.shift(); }
function fx(o) { o.t0 = G.t; G.fx.push(o); }
const near = (e, r) => { const m = me(); return m && dhypot(m.x - e.x, m.y - e.y) < r; };

/* ---------- combat ---------- */
function armorOf(e) { return (e.kind === 'hero' ? e.ar0 + (e.titT > G.t ? 3 + 3 * e.titL : 0) + (e.elxT > G.t ? 4 : 0) : e.ar) + (e.auraAr || 0); }
function dmgOf(e) {
  let d = e.kind === 'hero' ? e.bdmg : e.dmg;
  if (e.kind === 'hero') d *= (e.titT > G.t ? 1.2 + 0.15 * e.titL : 1) * (e.stoT > G.t ? 1.15 : 1) * (e.elxT > G.t ? 1.25 : 1);
  return d * (1 + (e.auraDmg || 0)) * (e.witherT > G.t ? 0.7 : 1);
}
// seconds between attacks, with everything that hurries it along
function atkTime(e) { return (e.kind === 'hero' ? e.ai0 : e.ai) / (1 + (e.auraAs || 0) + (e.furT > G.t ? 0.2 + 0.06 * e.furL : 0)); }
// by: the hero whose skill heals, for the scoreboard at the end
function heal(e, amt, by) { if (e.dead) return; const h0 = e.hp; e.hp = Math.min(e.mhp, e.hp + amt); if (by) by.sHeal = (by.sHeal || 0) + e.hp - h0; }

// every enemy hero (other than the killer) who hurt the fallen hero in the last 10 seconds gets an assist and a share of gold
function assistsFor(t, k) {
  const out = [];
  for (const h of G.ents) if (h.kind === 'hero' && h.team !== t.team && h !== k && t.dmgBy && t.dmgBy[h.id] !== undefined && G.t - t.dmgBy[h.id] <= 10) out.push(h);
  for (const h of out) { h.assists = (h.assists || 0) + 1; gainGold(h, Math.round((20 + 8 * t.lvl) / out.length + 10), true); }
  t.dmgBy = {};
  return out;
}
// ty: the attack type; without one it counts as a skill
function hurt(t, amt, src, atk, quiet, ty) {
  if (!t || t.dead || amt <= 0) return 0;
  if (G.tut && G.tutCalm && t.id === G.me) return 0;   // nobody gets hurt while the commander is talking
  if (atk && t.innate === 'evade' && rand() < 0.2) { stopRecall(t); if (near(t, 900)) fx({k: 'text', x: t.x, y: t.y - 30, s: 'dodge', col: '#e6dcff', life: 0.8}); return 0; }
  const a = armorOf(t);
  let d = amt * TYPES[ty || 'spell'][typesOf(t)[1]] * (a >= 0 ? 1 - (0.06 * a) / (1 + 0.06 * a) : 1.2);
  if (t.innate === 'wall') d *= 0.85;
  if (!atk && t.spellRes && src && (src.kind === 'hero' || src.kind === 'summon')) d *= 1 - t.spellRes;
  if (!atk && t.titT > G.t) d *= 0.7;
  if (t.shT > G.t && t.shA > 0) { const k = Math.min(d, t.shA); t.shA -= k; d -= k; }
  if (src && (t.kind === 'hero' || isBld(t))) {   // counted for the scoreboard at the end, nothing else reads it
    const o = src.kind === 'hero' ? src : src.kind === 'summon' ? get(src.owner) : null;
    if (o && o.team !== t.team) { const k = t.kind === 'hero' ? 'sHero' : 'sBld'; o[k] = (o[k] || 0) + Math.min(d, t.hp); }
  }
  t.hp -= d;
  if (t.kind === 'wild') wake(t, src);
  if (!atk && !quiet && src && src.id === G.me && d >= 1 && typeof document !== 'undefined') fx({k: 'text', x: t.x + crnd(-10, 10), y: t.y - 28, s: String(Math.round(d)), col: '#9fd0ff', life: 0.8});
  if (t.kind === 'hero') {
    stopRecall(t); t.hurtT = G.t;
    // remember which enemy heroes hurt this hero (summons count for their owner), for assists
    const by = src && (src.kind === 'hero' ? src : src.kind === 'summon' ? get(src.owner) : null);
    if (by && by.team !== t.team) { t[atk ? 'tkA' : 'tkS'] = (t[atk ? 'tkA' : 'tkS'] || 0) + d; if (!t.dmgBy) t.dmgBy = {}; t.dmgBy[by.id] = G.t; by.aggroT = G.t; }
  }
  if (atk && t.sp === 'thorns' && src && !src.dead && src.id !== undefined && dist(t, src) < 160) hurt(src, d * 0.3, t, false);
  if (atk && t.kind === 'hero' && src && !src.dead && dist(t, src) < 220) {
    const th = lvlOf(t, 'thorn'); if (th) hurt(src, d * (0.08 + 0.03 * th), t, false);
  }
  if (t.hp <= 0 && G.tut && t.id === G.me) {   // in the tutorial nobody dies: carried back to a safe place
    const s = G.tutSafe || {x: homeX(0), y: FOUNT[0].y};
    t.hp = t.mhp; t.mp = t.mmp; t.x = s.x; t.y = s.y; t.ord = t.dash = t.wu = null; t.poisT = t.stunT = t.slowT = 0; G.tutFell = (G.tutFell || 0) + 1;
    fx({k: 'ring', x: t.x, y: t.y, r: 60, col: '#fff1c9', life: 0.6}); return d;
  }
  if (t.hp <= 0) {
    const sw = t.kind === 'hero' ? lvlOf(t, 'second') : 0;
    if (sw && G.t >= t.swT) {
      t.hp = t.mhp * (0.3 + 0.15 * sw); t.swT = G.t + 180 - 30 * sw; fx({k: 'ring', x: t.x, y: t.y, r: 90, col: '#fff1c9', life: 0.8});
      say('Second Wind saved you.', 'ok', {to: t.id});
    } else die(t, src);
  }
  return d;
}

// burning sap and searing brand: the stronger one counts and runs its own time; a weaker one neither lengthens it nor inherits its strength
function poison(t, d, sec, by) { if (t.poisT > G.t && t.poisD > d) return; t.poisD = d; t.poisT = G.t + sec; t.poisS = by; }
function onHit(a, t, dmg, plain) {
  if (!t || t.dead) return;
  let d = dmg, crit = false;
  if (a.kind === 'hero' && !plain) {
    const k = lvlOf(a, 'keen'); if (k && rand() < 0.10 + 0.015 * k) { d *= 1.8 + 0.12 * k; crit = true; }
    if (a.innate === 'pierce' && ++a.hits % 4 === 0) { d *= 2; crit = true; }
    if (a.amb) { d *= 2.5; crit = true; a.amb = 0; }
    if (a.veilHit) { d += a.veilHit; crit = true; a.veilHit = 0; }
    const hb = lvlOf(a, 'heavy');
    if (hb && rand() < 0.08 + 0.015 * hb) { d += 20 + 8 * hb; if (!isBld(t)) t.stunT = Math.max(t.stunT, 1); crit = true; }
  }
  const ty = a.atk || typesOf(a)[0];
  if (isBld(t) && a.kind === 'hero') d *= (a.innate === 'tinker' ? 1.35 : 1) * (tierOf(a, 'wallbreak') ? 1.6 : 1);
  const sp = a.sp, bld = isBld(t);
  if (sp === 'shell' && bld) d *= 1.6;
  if (sp === 'charge') { if (G.t - (a.lastHitT ?? -9) > 2.5) d *= 3; a.lastHitT = G.t; }
  if (sp === 'antiair') d *= t.fly ? 2.5 : 0.6;
  if (sp === 'pierce') { const ar = armorOf(t); if (ar > 0) d /= 1 - (0.06 * ar) / (1 + 0.06 * ar); }
  if (sp === 'burn' && t.kind === 'hero') { const b = Math.min(t.mp, 20); t.mp -= b; d += b; }
  const dealt = hurt(t, d, a, true, false, ty);
  if (!t.dead && !bld) {
    if (sp === 'daze' && rand() < 0.12) t.stunT = Math.max(t.stunT || 0, 0.7);
    if (sp === 'poison') poison(t, (a.dmg || 10) * 0.5, 4, 0);
    if (sp === 'snare' && G.t >= (a.snT || 0)) { t.slowA = Math.max(t.slowA || 0, 0.9); t.slowT = Math.max(t.slowT || 0, 2); a.snT = G.t + 8; }
    if (sp === 'wither') t.witherT = G.t + 4;
  }
  if (sp === 'drain' && !a.dead) heal(a, dealt * 0.6);
  if (sp === 'chain') {
    let from = t; const hit = new Set([t.id]);
    for (const k of [0.6, 0.4]) {
      let nx = null, nd = 220;
      for (const o of G.ents) if (!o.dead && o.team !== a.team && o.kind !== 'npc' && o.kind !== 'wild' && !isBld(o) && !hit.has(o.id) && dist(o, from) < nd && canSee(a.team, o)) { nd = dist(o, from); nx = o; }
      if (!nx) break;
      hurt(nx, d * k, a, true, false, ty); hit.add(nx.id); fx({k: 'beam', x: from.x, y: from.y, x2: nx.x, y2: nx.y, col: a.team ? '#c8ff6a' : '#9fd8ff', life: 0.25}); from = nx;
    }
  }
  if (sp === 'breath' && G.t >= (a.brT || 0) && !a.dead) { a.brT = G.t + 10; aoe(a.team, t.x, t.y, 120, (a.dmg || 70) * 0.8, a, 0, 0, ty); fx({k: 'ring', x: t.x, y: t.y, r: 120, col: '#ff9a40', life: 0.6}); }
  if (sp === 'shell') splash(a, t, d * 0.6, 120);
  if (a.kind === 'hero' && !plain) {
    const lc = lvlOf(a, 'leech'), ls = (lc ? 0.06 + 0.02 * lc : 0) + (a.lsteal || 0); if (ls) heal(a, dealt * ls);
    const br = bld ? 0 : lvlOf(a, 'brand'); if (br && !t.dead) poison(t, 6 + 4 * br, 3, a.id);
    const hw = lvlOf(a, 'hew'); if (hw) splash(a, t, d * (0.14 + 0.03 * hw), 140);
    if (a.innate === 'cleave') splash(a, t, d * 0.3, 150);
    if (crit && (a.id === G.me || t.id === G.me)) fx({k: 'text', x: t.x, y: t.y - 28, s: Math.round(dealt) + '!', col: '#ff4a3a', life: 1.1});
    else if (a.id === G.me && dealt >= 1) fx({k: 'text', x: t.x, y: t.y - 28, s: String(Math.round(dealt)), col: '#ffffff', life: 0.7});
  }
  if (a.siege) splash(a, t, d * 0.4, 90);
  if (a.cleave) splash(a, t, d * a.cleave, 130);
  if (a.slowHit && !isBld(t)) { t.slowA = Math.max(t.slowA, a.slowHit); t.slowT = Math.max(t.slowT, 1.5); }
}
function splash(a, t, d, r) {
  const ty = a.atk || typesOf(a)[0];
  for (const e of G.ents) if (!e.dead && e.team !== a.team && e !== t && e.kind !== 'npc' && dist(e, t) < r + e.r) hurt(e, d, a, false, false, ty);
}
function aoe(team, x, y, r, d, src, slow, slowT, ty) {
  let n = 0;
  for (const e of G.ents) if (!e.dead && e.team !== team && dhypot(e.x - x, e.y - y) < r + e.r) {
    hurt(e, d, src, false, false, ty); n++;
    if (slow && !isBld(e)) { e.slowA = Math.max(e.slowA, slow); e.slowT = Math.max(e.slowT, slowT); }
  }
  return n;
}

function gainGold(h, g, show, at) {
  if (!h || h.kind !== 'hero') return;
  if (h.relic === 'prospector' && show) g *= 1.4;
  g = Math.round(g); h.gold += g;
  if (show && h.id === G.me) fx({k: 'text', x: (at || h).x, y: (at || h).y - (at ? 10 : 40), s: '+' + g, col: '#f2c14e', life: 1});
}
function addXp(h, x) {
  if (h.dead || h.lvl >= 20) return;
  h.xp += x;
  while (h.lvl < 20 && h.xp >= xpNeed(h.lvl)) {
    h.xp -= xpNeed(h.lvl); h.lvl++; h.ap += 2; refreshHero(h); heal(h, h.mhp * 0.15);
    fx({k: 'ring', x: h.x, y: h.y, r: 70, col: '#f2c14e', life: 0.9});
    say(`Level ${h.lvl}! +2 skill points. Spend them at the skill shops by your fountain.`, 'ok', {to: h.id});
    if (h.ai) aiLearn(h);
  }
}

function die(t, src) {
  t.dead = 1; t.hp = 0;
  let k = src;
  if (k && k.kind === 'summon') k = get(k.owner) || k;
  if (t.kind === 'wild') { wildDies(t, k); return; }
  const kt = src ? src.team : 1 - t.team;
  const xp = t.kind === 'hero' ? 100 + 30 * t.lvl : (t.xp || 0);
  if (xp) {
    const hs = G.ents.filter(h => h.kind === 'hero' && !h.dead && h.team !== t.team && dist(h, t) < XP_R);
    for (const h of hs) addXp(h, xp / hs.length);
  }
  const heroes = G.ents.filter(h => h.kind === 'hero' && h.team === kt);
  if (t.kind === 'creep' || t.kind === 'summon') {
    if (k && k.kind === 'hero') { gainGold(k, (t.bty || 10) * rnd(0.8, 1.2), true, t); k.ck++; }   // a last hit pays the bounty, give or take a fifth
    else if (t.kind === 'creep') { G.ak[kt]++; for (const h of heroes) h.gold += 1; }  // soldiers killed by soldiers bring every hero on that side a single coin: the money is in last hits
  } else if (t.kind === 'hero') {
    t.deaths++; t.respawn = G.t + 6 + t.lvl * 1.5; t.ord = null; t.recall = 0; t.goHome = 0; t.nerve = undefined;
    if (k && k.kind === 'hero') for (const id of G.slots[t.team]) { const h = get(id); if (!h.wary) h.wary = {}; h.wary[k.id] = (h.wary[k.id] || 0) + (h === t ? 1 : 0.4); }
    const loss = Math.min(t.gold, 15 * t.lvl); t.gold -= loss;
    if (k && k.kind === 'hero') {
      gainGold(k, 40 + 15 * t.lvl, true); k.kills++; k.ap++; if (k.ai) aiLearn(k);
      const as = assistsFor(t, k);
      say(`${t.name} (level ${t.lvl}) was slain by ${k.name}${as.length ? ', with help from ' + as.map(h => h.name).join(', ') : ''}.`, '', {bad: t.team, bc: 'kill'});
    } else {
      const as = assistsFor(t, null); if (as.length) say(`${as.map(h => h.name).join(', ')} helped.`, '', {bad: t.team, bc: 'kill'});
      if (kt > 1) say(`${t.name} (level ${t.lvl}) was slain by a ${WT[k.ut].n}.`, '', {bad: t.team, bc: 'kill'});
      else G.ak[kt]++, say(`${t.name} (level ${t.lvl}) has fallen to the ${FACTIONS[kt].short} army.`, '', {bad: t.team, bc: 'kill'}); }
  } else if (t.kind === 'tower' || t.kind === 'barracks') {
    const g = t.kind === 'tower' ? 150 : 100;
    rebuildBlk();
    for (const h of heroes) h.gold += g;
    const lane = ['top', 'middle', 'bottom'][t.lane];
    say(t.kind === 'tower' ? `A ${FACTIONS[t.team].short} tower fell in the ${lane} lane. +${g} gold to the ${FACTIONS[kt].short}.`
      : `The ${FACTIONS[t.team].short} ${BK_DEF[t.bk].n} in the ${lane} lane is destroyed. Its ${UOF[t.team].filter(k => UT[k].b === t.bk).map(k => UT[k].n).join(', ')} no longer march down that lane.`, '', {bad: t.team, bc: 'hot'});
    fx({k: 'ring', x: t.x, y: t.y, r: 120, col: '#ffb070', life: 1});
  } else if (t.kind === 'castle') {
    G.over = kt === 0 ? 'win' : 'lose'; G.winT = kt;
    fx({k: 'ring', x: t.x, y: t.y, r: 260, col: '#ffb070', life: 2});
  }
}

/* ---------- the camps in the woods ---------- */
function spawnCamp(i) {
  const c = CAMPS[i], T = CAMP_T[c.k], m = Math.min(40, G.t / 60), f = 1 + 0.045 * m;
  T.who.forEach((ut, j) => {
    const U = WT[ut], a = j * 2.1 + i, R = j ? 52 : 0, x = c.x + dcos(a) * R, y = c.y + dsin(a) * R;
    add({kind: 'wild', team: 2, ut, camp: i, x, y, hx: x, hy: y, r: U.r, mhp: Math.round(U.hp * f), dmg: U.dmg * f, ai: U.ai, rng: U.rng, ms: U.ms, ar: U.ar + m * 0.1, bty: U.bty * (1 + 0.025 * m), xp: U.xp * (1 + 0.025 * m), role: U.role || 'melee', tgt: 0, ret: 0, fa: a + 2});
  });
  G.camps[i].n = T.who.length;
}
// hurting one wakes the whole camp
function wake(t, src) {
  if (t.ut === 'dummy') return;
  if (!src || src.dead || (src.kind !== 'hero' && src.kind !== 'summon')) return;
  for (const o of G.ents) if (o.kind === 'wild' && o.camp === t.camp && !o.dead && !o.tgt && (!o.ret || dhypot(o.x - o.hx, o.y - o.hy) < 150)) { o.tgt = src.id; o.ret = 0; }
}
function wildUpdate(e, dt) {
  if (e.ut === 'dummy') return;
  if (e.stunT > 0) return;
  const away = dhypot(e.x - e.hx, e.y - e.hy);
  if (e.ret) {   // gave up: back home, healing fast
    heal(e, e.mhp * 0.25 * dt);
    if (moveTo(e, e.hx, e.hy, dt) || away < 8 || G.t - e.ret > 8) e.ret = 0;
    return;
  }
  let t = get(e.tgt);
  if (!t) { e.tgt = 0; if (away > 30) e.ret = G.t; else heal(e, e.mhp * 0.05 * dt); return; }
  const far = o => dhypot(o.x - e.hx, o.y - e.hy);
  if (t.dead || far(t) > 520 || away > 400 || !canSee(2, t)) {
    let b = null, bd = 330;
    if (away <= 400) for (const o of G.ents) if (!o.dead && (o.kind === 'hero' || o.kind === 'summon') && far(o) < 480 && dist(o, e) < bd && canSee(2, o)) { b = o; bd = dist(o, e); }
    e.tgt = b ? b.id : 0; if (!b) e.ret = G.t;
    return;
  }
  if (!tryAttack(e, t)) moveTo(e, t.x, t.y, dt);
}
function wildDies(t, k) {
  if (t.ut === 'dummy') return;
  const c = G.camps[t.camp]; const last = --c.n <= 0; if (last) { c.n = 0; c.at = G.t + CAMP_EVERY; }
  if (!k || k.team > 1) return;
  const hs = G.ents.filter(h => h.kind === 'hero' && !h.dead && h.team === k.team && dist(h, t) < XP_R);
  for (const h of hs) addXp(h, t.xp / hs.length);
  if (k.kind !== 'hero') return;
  gainGold(k, t.bty * rnd(0.8, 1.2), true, t); k.ck++; k.wn = (k.wn || 0) + 1; k.wT = G.t;
  if (last) { heal(k, k.mhp * 0.15); k.mp = Math.min(k.mmp, k.mp + k.mmp * 0.15); fx({k: 'ring', x: k.x, y: k.y, r: 40, col: '#b8ff8a', life: 0.6}); }   // a short rest at an empty camp
  if (t.ut === 'cairn') { k.stoT = G.t + STONE_T; fx({k: 'ring', x: k.x, y: k.y, r: 90, col: '#7fe0d0', life: 1}); say(`Strength of the Stones: +15% damage and faster healing for ${STONE_T} seconds.`, 'ok', {to: k.id}); }
}

/* ---------- targeting & movement ---------- */
// all: also creatures that are asleep in their camp. Soldiers and buildings never bother with the woods.
function nearestEnemy(e, r, filt, all) {
  let best = null, bd = r;
  for (const o of G.ents) {
    if (o.dead || o.team === e.team || o.kind === 'npc') continue;
    if (o.kind === 'wild' && !all && e.kind !== undefined && !(o.tgt && (e.kind === 'hero' || e.kind === 'summon'))) continue;
    // the cheap checks first: this runs for everything on the map, many times a second
    const m = bd + o.r; if (Math.abs(e.x - o.x) > m || Math.abs(e.y - o.y) > m) continue;
    const d = dist(e, o) - o.r;
    if (d >= bd || !canSee(e.team, o) || (filt && !filt(o))) continue;
    bd = d; best = o;
  }
  return best;
}
// Homeward Wind: near their own castle heroes travel much faster, but only while no enemy is that close to it.
// It gets you back to the battle; it does not help you defend.
const WIND_R = 1620, WIND_K = 1.8, WIND_MAX = 370;
const windy = e => e.kind === 'hero' && !!(G.wind && G.wind[e.team]) && dist(e, CASTLE[e.team]) < WIND_R;
function runSpeed(e) {
  const v = e.ms * (1 + (e.auraMs || 0) + (e.furT > G.t ? 0.1 : 0) + (e.veilT > G.t ? 0.25 : 0) + (e.hasT > G.t ? 0.35 : 0));
  return windy(e) ? Math.max(v, Math.min(WIND_MAX, v * WIND_K)) : v;
}
function speedOf(e) { return e.rootT > G.t ? 0 : runSpeed(e) * (e.slowT > 0 ? 1 - e.slowA : 1); }
function moveTo(e, x, y, dt) {
  if (e.stunT > 0) return true;
  const dx = x - e.x, dy = y - e.y, d = dhypot(dx, dy);
  if (d < 2) return true;
  if (e.wu) calmDown(e);
  const s = Math.min(speedOf(e) * dt, d);
  e.x = clamp(e.x + dx / d * s, 20, MW - 20); e.y = clamp(e.y + dy / d * s, 20, MH - 20);
  if (!e.fly) unblock(e, dx / d, dy / d);
  e.fa = datan2(dy, dx);
  return d - s < 2;
}
function inRange(e, t) { return dist(e, t) <= e.rng + e.r + t.r; }
// An attack takes its time: the arm is drawn back first, and the blow lands, or the arrow leaves, windUp seconds later. Walking off before
// that calls the attack off and costs nothing. Buildings shoot at once. e.wu: {id, at} while an attack is on its way, e.wuT: how long it takes
const WIND = 0.4;   // the part of the whole movement that comes before the blow (render3d.js draws it to match)
const windUp = e => isBld(e) ? 0 : WIND * Math.min(0.7, atkTime(e) * 0.8);
function calmDown(e) { e.wu = null; e.acd = 0; e.atkT = -9; }
function strikeNow(e) {
  const t = get(e.wu.id);
  if (e.stunT > 0 || !t || t.dead || e.recall || e.dash || !canSee(e.team, t)) { calmDown(e); return; }
  if (G.t < e.wu.at) return;
  e.wu = null;
  if (dist(e, t) <= e.rng + e.r + t.r + (e.rng > 150 ? 200 : 90)) fire(e, t);   // one that got far enough away is missed
}
function tryAttack(e, t) {
  if (e.wu) {
    const w = get(e.wu.id);
    if (w && (w === t || e.kind !== 'hero')) { e.fa = datan2(w.y - e.y, w.x - e.x); return true; }
    calmDown(e);
  }
  if (!inRange(e, t) || !canSee(e.team, t)) return false;
  e.fa = datan2(t.y - e.y, t.x - e.x);
  if (e.acd <= 0 && e.stunT <= 0) {
    e.acd = atkTime(e); e.atkT = G.t; e.wuT = windUp(e);
    if (e.wuT) e.wu = {id: t.id, at: G.t + e.wuT}; else fire(e, t);
  }
  return true;
}
// attacking or casting ends Dusk Veil; only an attack gets its bonus
function unveil(h, hit) { if (h.veilT > G.t) { h.veilHit = hit ? 20 + 14 * h.veilL : 0; h.veilT = 0; } }
function fire(e, t) {
  if (e.kind === 'hero') { unveil(e, true); if (e.innate === 'ambush' && G.t - e.lastAtk > 3) e.amb = 1; e.lastAtk = G.t; }
  const d = dmgOf(e);
  if (e.rng > 150) {
    G.proj.push({x: e.x, y: e.y, ox: e.x, oy: e.y, tid: t.id, sid: e.id, team: e.team, dmg: d, sp: e.siege ? 520 : 760, kind: e.kind, role: e.role, fly: e.fly ? 1 : 0, siege: e.siege ? 1 : 0, usp: e.sp, atk: typesOf(e)[0]});
    const sp = e.kind === 'hero' ? lvlOf(e, 'split') : 0;
    if (sp) {
      // the nearest ones it can see, soldiers and heroes before buildings
      const [n, f] = SPLIT(sp), near2 = G.ents.filter(o => !o.dead && o.team !== e.team && o !== t && o.kind !== 'npc' && (o.kind !== 'wild' || o.tgt || t.kind === 'wild') && dist(e, o) - o.r <= e.rng + 40 && canSee(e.team, o));
      near2.sort((a, b) => isBld(a) - isBld(b) || dist(e, a) - dist(e, b) || a.id - b.id);
      for (const o of near2.slice(0, n)) {
        G.proj.push({x: e.x, y: e.y, ox: e.x, oy: e.y, tid: o.id, sid: e.id, team: e.team, dmg: d * f, sp: 760, kind: 'hero', plain: 1});
      }
    }
  } else {
    onHit(e, t, d);
    if (e.sp === 'heads') {
      let n = 2;
      for (const o of G.ents) {
        if (n <= 0) break;
        if (o === t || o.dead || o.team === e.team || o.kind === 'npc' || dist(e, o) > e.rng + o.r + 30 || !canSee(e.team, o)) continue;
        onHit(e, o, d * 0.5); n--;
      }
    }
  }
}

/* ---------- spawning ---------- */
function spawnWave() {
  G.wave++;
  const CL = creepLvl(G.wave), up = CL - 1;
  if (G.wave > 1 && creepLvl(G.wave - 1) !== CL) say(`The armies grow fiercer: soldiers are now level ${CL}.`, 'hot');
  for (const team of [0, 1]) {
    const c = G.counts[team], A = G.arm[team];
    for (let lane = 0; lane < 3; lane++) {
      const up_ = new Map(G.ents.filter(e => e.kind === 'barracks' && e.team === team && e.lane === lane && !e.dead).map(e => [e.bk, e]));
      if (!up_.size) continue;
      // every soldier steps out of the barracks that trains it, on the side facing the road
      const L = LANES[lane], s0 = lane === 1 ? 0 : 1, at = b => { const g = team ? L.length - 2 - s0 : s0, a = L[g], c = L[g + 1], dx = c[0] - a[0], dy = c[1] - a[1], k = ((b.x - a[0]) * dx + (b.y - a[1]) * dy) / (dx * dx + dy * dy); return {x: a[0] + dx * k, y: a[1] + dy * k}; };
      let n = 0;
      for (const role of UOF[team]) {
        const R = UT[role];
        if (!up_.has(R.b)) continue;
        const sp = at(up_.get(R.b));
        if (R.tier === 2 && G.wave % 2) continue;
        if (R.tier === 3 && G.wave % 3) continue;
        if (R.tier === 4 && G.wave % 4) continue;
        for (let i = 0; i < c[role] * (R.sp === 'pair' ? 2 : 1); i++, n++) {
          const ang = n * 2.4, rr = 14 + 6 * Math.sqrt(n);
          add({kind: 'creep', team, lane, ut: role, role: R.pj, x: sp.x + dcos(ang) * rr, y: sp.y + dsin(ang) * rr, r: R.r,
            mhp: R.hp * (1 + 0.12 * A.vit) * (1 + 0.08 * up), dmg: R.dmg * (1 + 0.10 * A.wpn) * (1 + 0.08 * up), ai: R.ai * rnd(0.95, 1.05), rng: R.rng, ms: R.ms, ar: R.ar + 1.5 * A.plt + 0.5 * up,
            bty: Math.round(R.bty * (1 + 0.05 * up)), xp: Math.round(R.xp * (1 + 0.06 * up)), clvl: CL, sp: R.sp, cleave: R.cleave, spellRes: R.spellRes, aura: R.aura, slowHit: R.slowHit, siege: R.siege, heal: R.heal, fly: R.fly, wp: s0 + 1, path: lane, healT: 1, acqT: 0, tgt: 0, fa: team ? Math.PI : 0});
        }
      }
    }
  }
}

/* ---------- shop logic (shared by player + AI) ---------- */
function unitCost(h, role) {
  const b = G.bought[h.team][role];
  let c = UT[role].cost * (1 + 0.35 * b);
  if (h.relic === 'quarter') c *= 0.8;
  return Math.round(c / 5) * 5;
}
function armCost(h, k) { let c = 180 + 90 * G.arm[h.team][k]; if (h.relic === 'quarter') c *= 0.8; return Math.round(c / 5) * 5; }
const bksOf = (team, kind) => G.ents.filter(e => e.kind === 'barracks' && e.team === team && e.bk === kind && !e.dead);
const nearBarracks = (h, kind) => !h.dead && (atFountain(h) || bksOf(h.team, kind).some(b => dist(b, h) < 600));
function buyUnit(h, role) {
  const U = UT[role]; if (!U || BK_DEF[U.b].team !== h.team) return 'Your side cannot recruit that.';
  if (!bksOf(h.team, U.b).length) return `Every ${BK_DEF[U.b].n} has been destroyed.`;
  if (!nearBarracks(h, U.b)) return `Walk your hero to a ${BK_DEF[U.b].n} or your fountain to recruit.`;
  const c = unitCost(h, role);
  if (G.counts[h.team][role] >= 10) return 'Your side already sends ten of those per lane.';
  if (h.gold < c) return 'Not enough gold.';
  h.gold -= c; G.counts[h.team][role]++; G.bought[h.team][role]++;
  h.spent = (h.spent || 0) + c;
  const name = U.n;
  say(`${h.name} bought ${name}: now ${G.counts[h.team][role]} per lane.`, '', {tm: h.team, who: h.id});
  return '';
}
function buyArm(h, k) {
  const c = armCost(h, k);
  if (G.arm[h.team][k] >= 10) return 'Already at the highest rank.';
  if (h.gold < c) return 'Not enough gold.';
  h.gold -= c; G.arm[h.team][k]++;
  h.spent = (h.spent || 0) + c;
  say(`${h.name} upgraded ${ARMORY[k].n} to rank ${G.arm[h.team][k]}.`, '', {tm: h.team, who: h.id});
  return '';
}

const slotOf = id => ({ult: SLOTS, special: SLOTS + 1})[SKK(id)] ?? -1;   // -1: any of the five skill slots
const inSlot = (h, i) => h.skills.find(x => x.s === i);
function freeSlot(h, id) {
  const f = slotOf(id); if (f >= 0) return inSlot(h, f) ? -1 : f;
  for (let i = 0; i < SLOTS; i++) if (!inSlot(h, i)) return i;
  return -1;
}
// '' when this hero can take the next level of a skill right now, otherwise the reason why not.
// New skills are taught at the shops by the fountain; what a hero knows already can be raised anywhere.
function canLearn(h, id) {
  const s = SK[id], kind = SKK(id); if (!kind) return 'Nobody can teach that.';
  if (G.tut && G.tutOk && tierOf(h, id)) return `You know ${SK[id].n} now. Keep the other points for the next skill.`;
  if (G.tut && G.tutOk && G.tutOk !== id) return `One thing at a time: learn ${SK[G.tutOk].n} first.`;
  const t = tierOf(h, id);
  if (t >= MAXL(id)) return `${s.n} is already at its highest level.`;
  if (!t) {
    if (s.ro && !h.ranged) return `${s.n} is for ranged heroes only.`;
    if (s.mo && h.ranged) return `${s.n} is for melee heroes only.`;
    if (s.ex && tierOf(h, s.ex)) return `${s.n} can't be combined with ${SK[s.ex].n}.`;
    if (freeSlot(h, id) < 0) return kind === 'skill' ? `You already have ${SLOTS} skills. Forget one first.` : kind === 'ult' ? 'You already have an ultimate. Forget it first.' : 'You already have a special skill. Forget it first.';
    if (G.t < OPENS(id)) return `${s.n} is taught from minute ${OPENS(id) / 60}.`;
  }
  if (!atFountain(h)) return 'Skills are taught at the skill shops by your fountain.';
  if (h.ap < PTS(id)) return `That takes ${PTS(id)} skill points. You have ${h.ap}.`;
  return '';
}
function learn(h, id) {
  const r = canLearn(h, id); if (r) return r;
  h.ap -= PTS(id);
  const have = h.skills.find(x => x.id === id);
  if (have) have.l++; else h.skills.push({id, l: 1, s: freeSlot(h, id)});
  say(`${h.name} has learned ${SK[id].n}${MAXL(id) > 1 ? ` level ${tierOf(h, id)}` : ''}.`, 'learn', {tm: h.team});
  refreshHero(h);
  return '';
}
const refundOf = (h, id) => Math.floor(tierOf(h, id) * PTS(id) / 2);
function forget(h, id) {
  if (G.tut && (G.tutOk || id === 'whirl' || id === 'lunge')) return 'You still need that skill for the lessons.';
  if (!tierOf(h, id)) return 'You have not learned that.';
  if (!atFountain(h)) return 'You can only forget skills at your fountain.';
  h.ap += refundOf(h, id); h.skills = h.skills.filter(x => x.id !== id); refreshHero(h);
  return '';
}
function buyPoint(h) {
  if (h.gold < POINT_COST) return 'Not enough gold.';
  h.gold -= POINT_COST; h.ap++; return '';
}
function aiLearn(h) {
  const d = hdef(h);
  if (!h.order) h.order = shuffle(d.tree.slice()).concat(pick(d.more));
  let guard = 30;
  while (guard--) {
    const big = [d.spec, d.ult].find(id => !canLearn(h, id));
    if (big) { learn(h, big); continue; }
    // shortly before the special skill and the ultimate open, points are put aside for them
    const keep = G.t > 420 && !tierOf(h, d.spec) ? PTS(d.spec) : G.t > 600 && !tierOf(h, d.ult) ? PTS(d.ult) : 0;
    const opts = h.order.filter(id => !canLearn(h, id));
    if (!opts.length || h.ap - 2 < keep) break;
    learn(h, opts.sort((a, b) => tierOf(h, a) - tierOf(h, b) || h.order.indexOf(a) - h.order.indexOf(b))[0]);   // one of each first, then evenly
  }
}
function buyRelic(h, id) {
  const s = SK[id];
  if (!atMerchant(h)) return 'Walk up to the merchant\'s cart first.';
  if (h.gold < s.cost) return 'Not enough gold.';
  if (s.k === 'relic' && h.relic === id) return 'You already carry that relic.';
  h.gold -= s.cost;
  if (s.k === 'tome') addXp(h, 250); else h.relic = id;
  return '';
}
// at home: near the fountain, or right beside one of the own shops, some of which stand further out
const atFountain = h => !h.dead && (dist(h, FOUNT[h.team]) < 460 || Object.values(SHOPS[h.team]).some(s => dist(h, s) < 200));
const atMerchant = h => !h.dead && dist(h, G.merch) < 260;
const atNeutral = (h, i) => !h.dead && !!NEUT[i] && dist(h, NEUT[i]) < NEUT_R;
const nearNeutral = (h, kind) => NEUT.some((n, i) => (!kind || n.k === kind) && atNeutral(h, i));
function buyItem(h, id) {
  const it = ITEMS[id]; if (!it) return 'Nobody sells that.';
  if (NEUT_DEF[it.shop]) { if (!nearNeutral(h, it.shop)) return `Walk your hero up to a ${NEUT_DEF[it.shop].n} to buy.`; }
  else if (!atFountain(h)) return 'Your hero must be at your base to buy.';
  if (h.gold < it.cost) return 'Not enough gold.';
  const have = it.stack && h.items.find(x => x && x.id === id);
  if (have) { if (have.c >= 9) return 'That stack is full.'; have.c++; }
  else { const i = h.items.indexOf(null); if (i < 0) return 'Your inventory is full. Right-click an item to sell it.'; h.items[i] = {id, c: 1}; }
  h.gold -= it.cost; refreshHero(h);
  return '';
}
function sellItem(h, i) {
  const it = h.items[i]; if (!it) return 'Nothing there.';
  if (!atFountain(h) && !nearNeutral(h)) return 'You can only sell at your base or at a shop between the lanes.';
  h.gold += Math.floor(ITEMS[it.id].cost * 0.5) * (it.c || 1);
  h.items[i] = null; refreshHero(h); return '';
}
function useItem(h, i) {
  const it = h.items[i]; if (!it || h.dead) return 'none';
  const d = ITEMS[it.id]; if (!d.use) return 'passive';
  if (h.icd > 0) return 'cooldown';
  if (d.use === 'heal') { if (h.hp >= h.mhp) return 'full'; heal(h, d.amt || 320); fx({k: 'ring', x: h.x, y: h.y, r: 50, col: '#bff0a0', life: 0.5}); }
  if (d.use === 'mana') { if (h.mp >= h.mmp) return 'full'; h.mp = Math.min(h.mmp, h.mp + 180); fx({k: 'ring', x: h.x, y: h.y, r: 50, col: '#bfe6ff', life: 0.5}); }
  if (d.use === 'wrath') { h.elxT = G.t + 45; fx({k: 'ring', x: h.x, y: h.y, r: 70, col: '#ff8a5a', life: 0.6}); }
  if (d.use === 'haste') { h.hasT = G.t + 12; fx({k: 'ring', x: h.x, y: h.y, r: 60, col: '#c8f0ff', life: 0.5}); }
  if (d.use === 'home') { h.recall = G.t + 1; h.ord = null; h.dash = null; }
  h.icd = 1;
  if (--it.c <= 0) h.items[i] = null;
  return '';
}
// what enemy heroes hurt this one with: 1 = mostly skills, -1 = mostly blows, 0 = both or too early to say
function hurtMost(h) { const a = h.tkA || 0, k = h.tkS || 0; return a + k < 1200 ? 0 : k > a * 1.4 ? 1 : a > k * 1.4 ? -1 : 0; }
function aiItems(h, budget = h.gold) {
  const spent0 = h.gold;
  const pa = {str: 'girdle', agi: 'slippers', int: 'mantle'}[hdef(h).pri];
  const want = h.ranged ? ['circlet', 'gaunt', pa, 'ring', 'gloves', 'blade', 'boots', 'heart', 'crown', 'gsword'] : ['gaunt', 'jerkin', pa, 'ring', 'boots', 'blade', 'pauld', 'heart', 'crown', 'gsword'];
  // the last one it can pay for is bought: against skills health comes first, against blows armour
  const up = {1: ['ring', 'heart'], '-1': ['jerkin', 'pauld']}[hurtMost(h)];
  if (up) for (const id of up) { const i = want.indexOf(id); if (i >= 0) want.splice(i, 1); want.push(id); }
  for (let k = 0; k < 2; k++) {
    const left = budget - (spent0 - h.gold);
    const opts = want.filter(id => !h.items.some(x => x && x.id === id) && ITEMS[id].cost <= left * (h.items.indexOf(null) >= 0 ? 0.9 : 0.7));
    if (!opts.length) break;
    const id = opts[opts.length - 1];
    if (h.items.indexOf(null) < 0) { // replace the cheapest gear item if this one is better
      let ci = -1, cc = 1e9; h.items.forEach((x, i) => { if (x && !ITEMS[x.id].use && ITEMS[x.id].cost < cc) { cc = ITEMS[x.id].cost; ci = i; } });
      if (ci < 0 || cc >= ITEMS[id].cost) break; sellItem(h, ci);
    }
    buyItem(h, id);
  }
}
// the best items are only sold between the lanes: a hero with decent gear saves up for one and walks there
const AI_BEST = {str: ['bplate', 'maul', 'reaver', 'belt'], agi: ['fang', 'reaver', 'greaves', 'belt'], int: ['comet', 'tideorb', 'starcl', 'belt']};
function aiWant(h) {
  if (h.want && !h.items.some(x => x && x.id === h.want)) return h.want;
  h.want = null;
  const gear = h.items.filter(x => x && !ITEMS[x.id].use).length;
  if (h.lvl < 6 || gear < 3 || rand() > 0.5) return null;
  const opts = AI_BEST[hdef(h).pri].filter(id => !h.items.some(x => x && x.id === id) && ITEMS[id].cost <= h.gold + 1300);   // nothing that would take half the match to save for
  const vs = {1: 'starcl', '-1': 'bplate'}[hurtMost(h)];   // the cloak against skills, the plate against blows
  if (vs && !h.items.some(x => x && x.id === vs) && ITEMS[vs].cost <= h.gold + 1300 && rand() < 0.6) return h.want = vs;
  return h.want = opts.length ? pick(opts) : null;
}
// errands between the lanes: the treasure or relic the hero has saved for, or strong draughts when the apothecary is close. False when there is nothing to do.
function aiTrip(h) {
  if (h.hp < h.mhp * 0.55 || enemiesNear(h, 450).some(e => e.kind === 'hero')) return false;
  const go = p => { h.ord = {t: 'move', x: p.x, y: p.y + 60}; return true; };
  const shop = k => NEUT.filter(n => n.k === k).sort((a, b) => dist(a, h) + dist(a, CASTLE[h.team]) - dist(b, h) - dist(b, CASTLE[h.team]))[0];   // of the two, the one that is close and on the safe side
  const it = h.want && ITEMS[h.want];
  if (it && h.gold >= it.cost) {
    const n = shop(it.shop); if (dist(h, n) > NEUT_R - 30) return go(n);
    if (h.items.indexOf(null) < 0) {   // no room: the cheapest piece goes
      let ci = -1, cc = 1e9; h.items.forEach((x, i) => { if (ITEMS[x.id].cost < cc) { cc = ITEMS[x.id].cost; ci = i; } });
      sellItem(h, ci);
    }
    buyItem(h, h.want); h.want = null; return false;
  }
  if (h.wantR && !h.relic && h.gold >= SK[h.wantR].cost) {
    const d = dist(h, G.merch);
    if (d < 220) { buyRelic(h, h.wantR); h.wantR = null; return false; }
    if (d < Math.min(3200, (G.merch.t - 4) * h.ms)) return go({x: G.merch.x, y: G.merch.y - 60});   // only if the cart is still there on arrival
  }
  if (!h.want && !h.wantR && h.lvl >= 5 && h.gold >= 280 && !h.items.some(x => x && x.id === 'elixir') && h.items.indexOf(null) >= 0) {
    const n = shop('herb'), d = dist(h, n);
    if (d < NEUT_R - 30) { buyItem(h, 'elixir'); if (h.gold >= 170) buyItem(h, 'potX'); return false; }
    if (d < 750) return go(n);
  }
  return false;
}
function restockMerchant() { G.merch.stock = MERCH_POOL.slice(); }

function aiShop(h) {
  h.lastShop = G.t;
  aiLearn(h);
  for (let i = h.items.reduce((n, x) => n + (x && x.id === 'potH' ? x.c : 0), 0); i < (h.lvl >= 5 ? 2 : 1); i++) buyItem(h, 'potH');
  // a hero that has fallen behind on gear for its level gets some of the purse first
  const gear = h.items.filter(x => x && !ITEMS[x.id].use).length;
  if (gear < Math.floor(h.lvl / 2.5)) aiItems(h, h.gold * 0.6);
  if (h.relic || h.wantR && G.t - h.wRT > 200) h.wantR = null;   // the cart was never in reach: the gold is better spent
  else if (!h.wantR && !h.want && h.lvl >= 4 && G.t - (h.wRT || 0) > 200 && rand() < 0.35) { h.wantR = pick(['prospector', 'quarter']); h.wRT = G.t; }
  if (h.wantR || aiWant(h)) return;   // saving up
  if (gear >= 3 && h.gold >= POINT_COST + 300 && rand() < 0.3) { buyPoint(h); aiLearn(h); }
  // then the army; the hero's own gear gets what is left beyond the next army purchase
  let guard = 20;
  while (guard--) {
    // a side saves up for what it wants instead of always grabbing whatever is cheapest
    let goal = h.saveFor;
    if (!goal || G.t - (goal.since || 0) > 90 || (goal.u && (G.counts[h.team][goal.u] >= 10 || !bksOf(h.team, UT[goal.u].b).length)) || (goal.a && G.arm[h.team][goal.a] >= 10)) {
      goal = h.saveFor = aiPickGoal(h); if (goal) goal.since = G.t;
    }
    if (!goal) break;
    const cost = goal.u ? unitCost(h, goal.u) : armCost(h, goal.a);
    if (cost > h.gold) break;
    if (goal.u) buyUnit(h, goal.u); else buyArm(h, goal.a);
    h.saveFor = null;
  }
  const g = h.saveFor ? (h.saveFor.u ? unitCost(h, h.saveFor.u) : armCost(h, h.saveFor.a)) : 0;
  aiItems(h, Math.max(0, h.gold - g));
}

function aiPickGoal(h) {
  const opts = [], reach = h.gold + 350;  // only save for what is within reach soon; gold carried around is lost on death
  for (const r of UOF[h.team]) if (G.counts[h.team][r] < 10 && bksOf(h.team, UT[r].b).length && unitCost(h, r) <= reach) { const v = recruitValue(h.team, r); if (v > 0) opts.push({w: v / unitCost(h, r), u: r}); }
  const army = UOF[h.team].reduce((n, r) => n + G.counts[h.team][r], 0);
  for (const k of Object.keys(ARMORY)) if (G.arm[h.team][k] < 10 && armCost(h, k) <= reach) opts.push({w: (0.25 + 0.09 * army) / armCost(h, k), a: k});
  if (!opts.length) return null;
  // mostly the best value for the gold, with some spread so it is not predictable
  const top = Math.max(...opts.map(o => o.w));
  for (const o of opts) o.w = (o.w / top) * (o.w / top) * (o.w / top);
  let w = opts.reduce((s, o) => s + o.w, 0) * rand();
  for (const o of opts) { w -= o.w; if (w <= 0) return o; }
  return opts[opts.length - 1];
}

// How much a side wants one more of a soldier right now: what the enemy fields, what it already has, how far the game is.
function armyStats(team) {
  const c = G.counts[team]; let n = 0, fly = 0, small = 0, ranged = 0, big = 0, armour = 0, melee = 0, casters = 0;
  for (const r of UOF[team]) {
    const U = UT[r], k = c[r] * (U.sp === 'pair' ? 2 : 1) / Math.max(1, U.tier); if (!k) continue;
    n += k; armour += U.ar * k;
    if (U.fly) fly += k; if (U.hp < 260) small += k; if (U.rng > 150) ranged += k; else melee += k; if (U.hp >= 1000) big += k;
    if (U.pj === 'healer' || U.pj === 'magic') casters += k;
  }
  const d = Math.max(1, n);
  return {n, fly: fly / d, small: small / d, ranged: ranged / d, big: big / d, armour: armour / d, melee, casters};
}
// how well a soldier's attack and armour types suit the army it will meet
function matchUp(team, r) {
  const c = G.counts[1 - team]; let n = 0, out = 0, inn = 0;
  for (const f of UOF[1 - team]) { const F = UT[f], k = c[f] * F.cost / F.tier; if (!k) continue; n += k; out += k * TYPES[UT[r].atk][F.def]; inn += k * TYPES[F.atk][UT[r].def]; }
  return n ? clamp(out / n, 0.6, 1.7) * clamp(n / inn, 0.7, 1.4) : 1;
}
function recruitValue(team, r) {
  const U = UT[r], w = G.wave, mine = armyStats(team), foe = armyStats(1 - team);
  if (U.tier === 3 && w < 4) return 0;
  if (U.tier === 4 && w < 8) return 0;
  let v = 1;
  switch (U.sp) {
    case 'phalanx': v *= 1 + 0.12 * Math.min(G.counts[team][r], 4); break;
    case 'pair': v *= w < 10 ? 1.25 : 0.9; break;
    case 'antiair': v *= 0.3 + 3 * foe.fly; break;
    case 'pierce': v *= 0.8 + foe.armour / 6; break;
    case 'chain': case 'shell': v *= 0.8 + 1.6 * foe.small; break;
    case 'breath': v *= 0.9 + 1.2 * foe.small; break;
    case 'heads': v *= 0.9 + 0.8 * foe.small + 0.4 * foe.ranged; break;
    case 'burn': v *= 0.7 + 0.25 * G.ents.filter(e => e.kind === 'hero' && e.team !== team && (HEROES.find(x => x.id === e.hid) || {}).pri === 'int').length + 0.6 * foe.casters / Math.max(1, foe.n); break;
    case 'taunt': case 'thorns': v *= 0.7 + 1.1 * foe.ranged; break;
    case 'heal': case 'mend': v *= Math.min(1.6, 0.4 + 0.08 * mine.n); break;
    case 'drums': v *= Math.min(1.6, 0.4 + 0.12 * mine.melee); break;
    case 'wither': v *= 0.8 + 0.8 * foe.big + 0.3 * (1 - foe.small); break;
    case 'snare': case 'dust': v *= 0.9 + 0.4 * foe.big; break;
    case 'drain': v *= 0.9 + 0.5 * foe.small; break;
    case 'bldonly': {
      // rams only pay off once soldiers are reaching enemy towers
      const towers = G.ents.filter(e => e.kind === 'tower' && e.team !== team && !e.dead).length;
      v *= (towers ? 0.4 + 0.05 * Math.min(w, 16) : 0.6) * (mine.n >= 6 ? 1 : 0.4); break;
    }
  }
  if (U.siege && U.sp === 'shell') v *= 0.9 + 0.04 * Math.min(w, 12);
  // a real army has a front line: without enough melee, value melee more
  if (U.rng <= 150 && !U.fly && mine.melee < mine.n * 0.4) v *= 1.4;
  // fresh barracks types are worth trying early
  if (!G.counts[team][r] && w >= 2) v *= 1.15;
  return v * matchUp(team, r) * U.cost / 200;
}

/* ---------- skills ---------- */
// close enough to cast on this spot or enemy? Directions always are, and a lunge simply goes as far as it can
function castReach(h, id, p) {
  const a = AIM[id]; if (!a || !a.rng || a.clip) return true;
  return a.k === 'unit' ? dist(h, p) < a.rng + (a.bld ? 0 : p.r) : dhypot(p.x - h.x, p.y - h.y) <= a.rng;
}
const castable = (h, id, t) => !!(t && !t.dead && t.team !== h.team && t.kind !== 'npc' && (AIM[id].bld || !isBld(t)) && canSee(h.team, t));
function cantCast(h, id) {
  const s = SK[id];
  if (!s || h.dead || h.stunT > 0 || h.recall) return 'busy';
  if (!s.cd) return 'passive';
  if ((h.cds[id] || 0) > 0) return 'cooldown';
  if (h.silT > G.t) return 'silenced';
  if (h.mp < s.mp) return 'mana';
  if (id === 'lunge' && h.rootT > G.t) return 'rooted';
  return '';
}
// a player's cast: out of reach, the hero walks up first and casts on arrival
function castOrder(h, id, c) {
  const no = cantCast(h, id), a = AIM[id]; if (no) return no;
  let x = clamp(+c.x || 0, 0, MW), y = clamp(+c.y || 0, 0, MH), t = null;
  if (a && a.k === 'unit' && c.id) { t = get(c.id); if (!castable(h, id, t)) return 'notarget'; x = t.x; y = t.y; }
  if (castReach(h, id, t || {x, y})) return cast(h, id, {x, y, id: t ? t.id : 0});
  h.ord = {t: 'cast', s: id, x, y, id: t ? t.id : 0}; return '';
}
function cast(h, id, aim) {
  const s = SK[id], no = cantCast(h, id); if (no) return no;
  // skills thrown at one enemy take the one nearest to the cursor, within reach
  const reach = {hurl: 420, siphon: 380}[id];
  let foe = null;
  if (reach) {
    if (aim.id) { foe = get(aim.id); if (!castable(h, id, foe) || !castReach(h, id, foe)) return 'notarget'; }
    else foe = nearestEnemy({x: aim.x, y: aim.y, team: h.team}, 220, o => !isBld(o) && dist(o, h) < reach + o.r) || nearestEnemy(h, reach, o => !isBld(o));
    if (!foe) return 'notarget';
    aim = {x: foe.x, y: foe.y};
  }
  const amp = 1 + (h.spAmp || 0);
  const L = lvlOf(h, id) || 1;
  const ang = datan2(aim.y - h.y, aim.x - h.x);
  const dA = dhypot(aim.x - h.x, aim.y - h.y);
  h.mp -= s.mp; h.cds[id] = s.cd * (h.cdr || 1); h.fa = ang; h.castT = G.t; h.castS = id; if (h.wu) calmDown(h); unveil(h);
  if (!h.shown) h.shown = {}; h.shown[id] = (h.shown[id] || 0) + 1;   // from now on the computer heroes reckon with it
  const f0 = G.fx.length, p0 = G.pend.length;
  const col = h.team ? '#ff8f8f' : '#ffd88a';
  switch (id) {
    case 'ember':
      G.proj.push({lance: 1, x: h.x, y: h.y, vx: dcos(ang) * 950, vy: dsin(ang) * 950, life: 480 / 950, team: h.team, sid: h.id, dmg: (60 + 35 * L) * amp, hit: []});
      break;
    case 'shatter': {
      const r = Math.min(dA, 480), x = h.x + dcos(ang) * r, y = h.y + dsin(ang) * r;
      G.pend.push({at: G.t + 0.4, x, y, r: 170, dmg: (50 + 28 * L) * amp, team: h.team, sid: h.id, slow: 0.3, st: 2, col: '#c8b48a'});
      fx({k: 'mark', x, y, r: 170, col: '#c8b48a', life: 0.4});
      break;
    }
    case 'mend':
      for (const e of G.ents) if (!e.dead && e.team === h.team && !isBld(e) && dist(e, h) < 300) heal(e, 60 + 30 * L, h);
      fx({k: 'ring', x: h.x, y: h.y, r: 300, col: '#bff0a0', life: 0.6});
      break;
    case 'lunge': {
      const r = Math.min(dA, 420);
      h.dash = {x: h.x + dcos(ang) * r, y: h.y + dsin(ang) * r, dmg: (40 + 22 * L) * amp}; h.ord = null;
      break;
    }
    case 'whirl':
      aoe(h.team, h.x, h.y, 190, (40 + 26 * L) * amp, h);
      fx({k: 'ring', x: h.x, y: h.y, r: 190, col, life: 0.4});
      break;
    case 'rime':
      aoe(h.team, h.x, h.y, 240, (30 + 18 * L) * amp, h, 0.45, 3);
      fx({k: 'ring', x: h.x, y: h.y, r: 240, col: '#bfe6ff', life: 0.6});
      break;
    case 'fury': h.furT = G.t + 8; h.furL = L; fx({k: 'ring', x: h.x, y: h.y, r: 70, col: '#ff6a3a', life: 0.5}); break;
    case 'veil': h.veilT = G.t + 2.5 + 0.35 * L; h.veilL = L; fx({k: 'ring', x: h.x, y: h.y, r: 60, col: '#8a7ab8', life: 0.5}); break;
    case 'hurl': G.proj.push({x: h.x, y: h.y, ox: h.x, oy: h.y, tid: foe.id, sid: h.id, team: h.team, dmg: (50 + 25 * L) * amp, sp: 620, kind: 'hero', spell: 'hurl', stun: 0.9 + 0.11 * L}); break;
    case 'siphon': {
      const got = hurt(foe, (45 + 22 * L) * amp, h, false); heal(h, got, h);
      fx({k: 'beam', x: foe.x, y: foe.y, x2: h.x, y2: h.y, col: '#e05a8a', life: 0.45});
      break;
    }
    case 'gale':
      for (const e of G.ents) {
        if (e.dead || e.team === h.team || e.kind === 'npc') continue;
        const d = dist(e, h); if (d > 300 + e.r) continue;
        const ux = (e.x - h.x) / (d || 1), uy = (e.y - h.y) / (d || 1);
        if (d > 40 && ux * dcos(ang) + uy * dsin(ang) < 0.8) continue;
        hurt(e, (40 + 22 * L) * amp, h, false);
        if (e.dead || isBld(e) || e.r > 20 || e.ms === 0) continue;
        for (let i = 0; i < 6; i++) { e.x = clamp(e.x + ux * 18, 20, MW - 20); e.y = clamp(e.y + uy * 18, 20, MH - 20); if (!e.fly) unblock(e, ux, uy); }
      }
      for (const [r, q] of [[90, 50], [180, 80], [270, 110]]) fx({k: 'ring', x: h.x + dcos(ang) * r, y: h.y + dsin(ang) * r, r: q, col: '#d8f0ff', life: 0.35 + r / 900});
      break;
    case 'roots': {
      const r = Math.min(dA, 420), x = h.x + dcos(ang) * r, y = h.y + dsin(ang) * r;
      aoe(h.team, x, y, 130, (20 + 12 * L) * amp, h);
      for (const e of G.ents) if (!e.dead && e.team !== h.team && !isBld(e) && !e.fly && dhypot(e.x - x, e.y - y) < 130 + e.r) e.rootT = Math.max(e.rootT || 0, G.t + (1 + 0.12 * L) * (e.kind === 'hero' ? 1 : 2));
      fx({k: 'ring', x, y, r: 130, col: '#8ab84a', life: 0.8, fill: 1});
      break;
    }
    case 'hush': {
      const r = Math.min(dA, 480), x = h.x + dcos(ang) * r, y = h.y + dsin(ang) * r;
      aoe(h.team, x, y, 200, (20 + 12 * L) * amp, h);
      for (const e of G.ents) if (!e.dead && e.kind === 'hero' && e.team !== h.team && dhypot(e.x - x, e.y - y) < 200 + e.r) e.silT = Math.max(e.silT || 0, G.t + 1.8 + 0.22 * L);
      fx({k: 'ring', x, y, r: 200, col: '#9a8ad8', life: 0.8, fill: 1});
      break;
    }
    case 'clay':
      summon(h, {role: 'tank', sm: 'clay', sp: 'taunt', x: h.x + dcos(ang) * 40, y: h.y + dsin(ang) * 40, r: 16, mhp: 350 + 150 * L, dmg: 14 + 6 * L, ai: 1.4, rng: 65, ms: 230, ar: 4, bty: 22, xp: 24, life: 25});
      fx({k: 'ring', x: h.x, y: h.y, r: 90, col: '#d8a06a', life: 0.6});
      break;
    case 'ward': {
      let w = null; for (const e of G.ents) if (e.kind === 'hero' && !e.dead && e.team === h.team && e !== h && dist(e, h) < 360 && (!w || e.hp / e.mhp < w.hp / w.mhp)) w = e;
      for (const e of [h, w]) if (e) { e.shT = G.t + 8; e.shA = 90 + 45 * L; fx({k: 'ring', x: e.x, y: e.y, r: 50, col: '#ffc04a', life: 0.5}); }
      break;
    }
    case 'titan': h.titT = G.t + 14; h.titL = L; fx({k: 'ring', x: h.x, y: h.y, r: 120, col: '#ffb070', life: 0.8}); break;
    case 'tide':
      for (const e of G.ents) {
        if (e.dead || e.team !== h.team || isBld(e)) continue;
        if (e.kind === 'hero') { heal(e, 200 + 160 * L, h); fx({k: 'ring', x: e.x, y: e.y, r: 80, col: '#bff0a0', life: 0.8}); }
        else if (dist(e, h) < 540) heal(e, 100 + 80 * L, h);
      }
      fx({k: 'ring', x: h.x, y: h.y, r: 540, col: '#ffe9a0', life: 0.9});
      break;
    case 'chain': {
      let cur = aim.id ? (castable(h, id, get(aim.id)) ? get(aim.id) : null) : nearestEnemy({x: aim.x, y: aim.y, team: h.team}, 260) || nearestEnemy(h, 480);
      if (!cur || dist(cur, h) > 480) { h.mp += s.mp; h.cds[id] = 0; return 'notarget'; }
      const hit = new Set(); let px = h.x, py = h.y;
      for (let i = 0; i < 4 + L && cur; i++) {
        hit.add(cur.id); fx({k: 'beam', x: px, y: py, x2: cur.x, y2: cur.y, col: '#cfe2ff', life: 0.35});
        px = cur.x; py = cur.y; hurt(cur, (120 + 80 * L) * amp, h, false);
        cur = nearestEnemy({x: px, y: py, team: h.team}, 300, o => !hit.has(o.id));
      }
      break;
    }
    case 'wardens':
      for (let i = 0; i < (L >= 3 ? 3 : 2); i++) summon(h, {role: 'tank', x: h.x + rnd(-40, 40), y: h.y + rnd(-40, 40), r: 14,
        mhp: 500 + 250 * L, dmg: 25 + 12 * L, ai: 1.2, rng: 60, ms: 300, ar: 3, bty: 20, xp: 20, life: 25});
      fx({k: 'ring', x: h.x, y: h.y, r: 90, col: '#bff0a0', life: 0.6});
      break;
    case 'wisp':
      for (let i = 0; i < (L >= 3 ? 3 : 2); i++) summon(h, {role: 'magic', sm: 'wisp', fly: 1, x: h.x + rnd(-50, 50), y: h.y + rnd(-50, 50), r: 9,
        mhp: 180 + 60 * L, dmg: 14 + 7 * L, ai: 1.4, rng: 300, ms: 260, ar: 0, bty: 12, xp: 14, life: 20});
      fx({k: 'ring', x: h.x, y: h.y, r: 80, col: '#ffb060', life: 0.5});
      break;
    case 'turret': {
      const r = Math.min(dA, 300), x = clamp(h.x + dcos(ang) * r, 30, MW - 30), y = clamp(h.y + dsin(ang) * r, 30, MH - 30);
      summon(h, {role: 'ranged', sm: 'turret', x, y, r: 14, mhp: 400 + 120 * L, dmg: 18 + 9 * L, ai: 1.0, rng: 360, ms: 0, ar: 4, bty: 15, xp: 15, life: h.innate === 'tinker' ? 30 : 20});
      fx({k: 'ring', x, y, r: 60, col: '#e8c27a', life: 0.5});
      break;
    }
    case 'grove': {
      const r = Math.min(dA, 300), x = h.x + dcos(ang) * r, y = h.y + dsin(ang) * r;
      summon(h, {role: 'tank', sm: 'guardian', sp: 'taunt', x, y, r: 22, mhp: 1200 + 600 * L, dmg: 45 + 25 * L, ai: 1.6, rng: 80, ms: 220, ar: 6, bty: 60, xp: 60, life: 30});
      fx({k: 'ring', x, y, r: 160, col: '#9bd06a', life: 0.8});
      break;
    }
    case 'barrage': {
      const r = Math.min(dA, 480), x = h.x + dcos(ang) * r, y = h.y + dsin(ang) * r;
      for (const dt_ of [0.5, 1.25, 2]) G.pend.push({at: G.t + dt_, x: x + rnd(-40, 40), y: y + rnd(-40, 40), r: 200, dmg: (90 + 60 * L) * amp, team: h.team, sid: h.id, col: '#ff9a40'});
      fx({k: 'mark', x, y, r: 220, col: '#ff9a40', life: 2});
      break;
    }
    case 'eclipse': {
      const r = Math.min(dA, 540), x = h.x + dcos(ang) * r, y = h.y + dsin(ang) * r;
      G.pend.push({at: G.t + 1, x, y, r: 280, dmg: (250 + 175 * L) * amp, team: h.team, sid: h.id, col: '#2a1838'});
      fx({k: 'mark', x, y, r: 280, col: '#6b3f8f', life: 1});
      break;
    }
  }
  // for the picture only: the skill has its own sound (render3d.js), and what lands later knows which skill it came from
  for (let i = f0; i < G.fx.length; i++) if (G.fx[i].k !== 'text') G.fx[i].q = 1;
  for (let i = p0; i < G.pend.length; i++) G.pend[i].sn = id;
  return '';
}

// a hero's summon: follows its owner, fights what is near, and fades after `life` seconds
function summon(h, o) {
  const kin = h.innate === 'kin';
  const life = o.life; delete o.life;
  return add(Object.assign({kind: 'summon', team: h.team, owner: h.id, lane: h.lane, wp: 0, acqT: 0, tgt: 0, fa: 0, until: G.t + life, life}, o,
    {mhp: Math.round(o.mhp * (kin ? 1.1 : 1)), dmg: o.dmg * (kin ? 1.05 : 1)}));
}

/* ---------- AI ---------- */
function frontPoint(h) {
  const path = lanePath(h.team, h.lane);
  let best = null, bp = -1;
  for (const e of G.ents) {
    if (e.dead || e.kind !== 'creep' || e.team !== h.team || e.lane !== h.lane) continue;
    const wp = path[Math.min(e.wp, path.length - 1)];
    const p = e.wp * 10000 - dhypot(wp.x - e.x, wp.y - e.y);
    if (p > bp) { bp = p; best = e; }
  }
  if (best) { const back = CASTLE[h.team]; const a = datan2(back.y - best.y, back.x - best.x); return {x: best.x + dcos(a) * 110, y: best.y + dsin(a) * 110}; }
  const tw = G.ents.filter(e => e.kind === 'tower' && e.team === h.team && e.lane === h.lane && !e.dead).sort((a, b) => dist(b, CASTLE[h.team]) - dist(a, CASTLE[h.team]))[0];
  return tw ? {x: tw.x + (h.team ? -60 : 60), y: tw.y} : {x: CASTLE[h.team].x, y: CASTLE[h.team].y};
}
const enemiesNear = (h, r) => G.ents.filter(e => !e.dead && e.team !== h.team && e.kind !== 'npc' && e.kind !== 'wild' && dist(e, h) < r && canSee(h.team, e));
// What a hero could do to another one within a second or two: the skills that are ready and reach that far, and a few blows.
// wise: only what this hero has already shown in the match. The first time a skill comes as a surprise.
// [damage at level l, reach including the area]
const BURST = {ember: [l => 60 + 35 * l, 480], shatter: [l => 50 + 28 * l, 600], lunge: [l => 40 + 22 * l, 530], whirl: [l => 40 + 26 * l, 210], rime: [l => 30 + 18 * l, 250], hurl: [l => 50 + 25 * l, 430],
  siphon: [l => 45 + 22 * l, 390], gale: [l => 40 + 22 * l, 300], roots: [l => 20 + 12 * l, 500], hush: [l => 20 + 12 * l, 600], chain: [l => 120 + 80 * l, 480], barrage: [l => 180 + 120 * l, 620], eclipse: [l => 250 + 175 * l, 700]};
function burstOf(a, t, wise) {
  const known = id => !wise || !!(a.shown && a.shown[id]);
  const d = dist(a, t); let sk = 0, mp = a.mp;
  if (!(a.silT > G.t)) for (const s of a.skills) {
    const b = BURST[s.id]; if (!b || !known(s.id) || d > b[1] + 40 || (a.cds[s.id] || 0) > 0.6 || mp < SK[s.id].mp) continue;
    mp -= SK[s.id].mp; sk += b[0](s.l);
  }
  const ar = Math.max(0, armorOf(t)), k = (1 - (0.06 * ar) / (1 + 0.06 * ar)) * (t.innate === 'wall' ? 0.85 : 1), leap = tierOf(a, 'lunge') && known('lunge') && !((a.cds.lunge || 0) > 0.6) ? 420 : 0;
  return k * (sk * (1 + (a.spAmp || 0)) * TYPES.spell.hero * (1 - (t.spellRes || 0)) + (d < a.rng + 120 + leap ? 2.5 * dmgOf(a) : 0));
}
const heroesBy = (h, r, own) => G.ents.filter(e => e.kind === 'hero' && !e.dead && e !== h && (e.team === h.team) === !!own && dist(e, h) < r && canSee(h.team, e));
// what the enemy heroes close by could do to this one, taken more seriously the more often they have killed it or its friends; friends beside it draw some of that away
// A tower or the castle of its own side that this hero reaches before its pursuer
function aiHaven(h, f) {
  let best = CASTLE[h.team], bd = dist(h, best);
  for (const e of G.ents) if (e.kind === 'tower' && e.team === h.team && !e.dead) { const d = dist(h, e); if (d < bd && (!f || d < dist(f, e) + 40)) { bd = d; best = e; } }
  return best;
}
// running from somebody faster costs blows all the way to the next tower
function chaseOf(f, h) {
  if (dist(f, h) > 480 || runSpeed(f) < runSpeed(h) * 1.02 && !f.ranged) return 0;
  const way = Math.max(0, dist(h, aiHaven(h, f)) - 300) / runSpeed(h), ar = Math.max(0, armorOf(h));
  return Math.min(7, way) / atkTime(f) * 0.6 * dmgOf(f) / (1 + 0.06 * ar);
}
// would it win a fight to the end against this one? Skills first, then blows
function wouldWin(h, f) {
  const dps = (a, t) => dmgOf(a) / atkTime(a) / (1 + 0.06 * Math.max(0, armorOf(t)));
  return Math.max(1, f.hp - burstOf(h, f)) / dps(h, f) < Math.max(1, h.hp - burstOf(f, h, 1)) / dps(f, h) * 0.9;
}
function aiDanger(h, foes) { const n = foes.length; if (!n) return 0; const own = heroesBy(h, 450, 1).length; return foes.reduce((s, f) => s + (burstOf(f, h, 1) + chaseOf(f, h)) * (1 + Math.min(0.5, 0.12 * ((h.wary || {})[f.id] || 0))), 0) * (own >= n ? 0.7 : 1); }
// getting away: whatever stops or slows the pursuer, or carries this hero off
function aiEscape(h, foes) {
  const f = foes.slice().sort((a, b) => dist(a, h) - dist(b, h))[0]; if (!f) return false;
  const d = dist(f, h), F = FOUNT[h.team], a = datan2(F.y - h.y, F.x - h.x), has = id => tierOf(h, id) && !cantCast(h, id);
  if (has('ward') && h.hp < h.mhp * 0.5) cast(h, 'ward', h);
  if (has('mend')) cast(h, 'mend', h);
  if (d < 420 && has('hurl') && !cast(h, 'hurl', {x: f.x, y: f.y, id: f.id})) return false;
  if (d < 400 && has('roots') && !cast(h, 'roots', f)) return false;
  if (d < 220 && has('rime')) cast(h, 'rime', h);
  if (d < 260 && has('gale')) cast(h, 'gale', f);
  if (has('veil') && !cast(h, 'veil', h)) return false;
  if (d < 420 && dist(h, F) > 700 && has('lunge')) return !cast(h, 'lunge', {x: h.x + dcos(a) * 420, y: h.y + dsin(a) * 420});
  return false;
}
// steps out of a marked area before it strikes; the more often it has seen that skill, the better it gets at this
function aiDodge(h) {
  for (const q of G.pend) {
    if (q.team === h.team || q.at - G.t < 0.1) continue;
    const d = dhypot(h.x - q.x, h.y - q.y); if (d > q.r + h.r) continue;
    if (!q.saw) q.saw = {}; if (q.saw[h.id] === undefined) q.saw[h.id] = rand() < Math.min(0.85, 0.3 + 0.1 * (((get(q.sid) || {}).shown || {})[q.sn] || 0)) ? 1 : 0;
    if (!q.saw[h.id]) continue;
    const a = d > 5 ? datan2(h.y - q.y, h.x - q.x) : datan2(FOUNT[h.team].y - h.y, FOUNT[h.team].x - h.x), go = q.r + h.r + 30;
    h.ord = {t: 'move', x: clamp(q.x + dcos(a) * go, 20, MW - 20), y: clamp(q.y + dsin(a) * go, 20, MH - 20)}; return true;
  }
  return false;
}
function aiThink(h) {
  if (h.nerve === undefined) h.nerve = 0.8 + 0.45 * rand();   // how long it dares to stay: different after every trip home, so nobody can count on it
  if (!h.recall && aiDodge(h)) return;
  const rivals = heroesBy(h, 650), danger = aiDanger(h, rivals);
  if (h.hp < h.mhp * 0.4 || (danger > h.hp && h.hp < h.mhp * 0.65)) { let i = h.items.findIndex(x => x && x.id === 'potX'); if (i < 0) i = h.items.findIndex(x => x && x.id === 'potH'); if (i >= 0) useItem(h, i); }
  else if (!(h.elxT > G.t) && enemiesNear(h, 450).some(e => e.kind === 'hero')) { const i = h.items.findIndex(x => x && x.id === 'elixir'); if (i >= 0) useItem(h, i); }
  const F = FOUNT[h.team];
  // passing the fountain (after a respawn, say) is a chance to spend
  if (dist(h, F) < 400 && G.t - h.lastShop > 8 && h.gold >= 150) aiShop(h);
  if (h.goHome) {
    if (dist(h, F) < 240) {
      if (G.t - h.lastShop > 5) aiShop(h);
      if (h.hp > h.mhp * 0.92 && h.mp > h.mmp * 0.6) { h.goHome = 0; h.nerve = undefined; }
      else h.ord = {t: 'move', x: homeX(h.team), y: F.y + rnd(-50, 50)};
      return;
    }
    if (!h.recall && rivals.length) {
      const f = rivals.slice().sort((a, b) => dist(a, h) - dist(b, h))[0], d = dist(f, h);
      // alone with a pursuer it would beat, or could finish now, it turns around
      if (rivals.length === 1 && d < h.rng + 160 && (f.hp < burstOf(h, f) * 0.9 || wouldWin(h, f) && enemiesNear(h, 300).length <= 2)) { aiCast(h, f, [f]); if (!h.dash) h.ord = {t: 'atk', id: f.id}; return; }
      if (h.hp < h.mhp * 0.7 && aiEscape(h, rivals.filter(f => dist(f, h) < 520))) return;
      if (d < 450) aiCast(h, f, [f], 1);
      const v = aiHaven(h, f), q = {x: v.x + (h.team ? 90 : -90), y: v.y};   // behind the tower, then on
      if (d < 700 && dist(h, q) > 60 && dist(h, v) < dist(h, F)) { h.ord = {t: 'move', x: q.x, y: q.y}; return; }
    }
    // with a creature still on its heels every blow would break the recall: walk on until it lets go
    const wild = h.hurtT !== undefined && G.t - h.hurtT < 1.5 || G.ents.some(e => e.kind === 'wild' && !e.dead && e.tgt === h.id && dist(e, h) < 350);
    if (!h.recall && G.t >= h.recallCd && !wild && !enemiesNear(h, 500).length) startRecall(h);
    else if (!h.recall) h.ord = {t: 'move', x: homeX(h.team), y: F.y};
    return;
  }
  // home to heal, to spend, or for the ultimate once there are points for it; a hero saving for a treasure keeps its gold
  const ultDue = G.t > OPENS(hdef(h).ult) && h.ap >= 8 && !tierOf(h, hdef(h).ult), rich = h.want || h.wantR ? 0 : h.gold;
  const soft = !h.ranged && hdef(h).role !== 'Bulwarks';   // fighters in the thick of it need to leave earlier than archers
  const calm = h.jg && !enemiesNear(h, 900).length;   // creatures let go of whoever walks away, so the jungler can stay longer
  if (h.hp < h.mhp * (calm ? 0.25 : soft ? 0.46 : 0.27) * h.nerve || (danger * (h.nerve + 0.2) > h.hp && h.hp < h.mhp * 0.7) || (rich >= 380 && G.t - h.lastShop > 40 && !enemiesNear(h, 600).length) || ((rich >= 600 || ultDue) && G.t - h.lastShop > 60)) {
    h.goHome = 1; h.ord = null;
    if (h.hp < h.mhp * 0.6 && rivals.length) aiEscape(h, rivals.filter(f => dist(f, h) < 520));
    else if (tierOf(h, 'veil') && enemiesNear(h, 500).length) cast(h, 'veil', h);
    if (!h.dash) h.ord = {t: 'move', x: homeX(h.team), y: F.y};
    return;
  }
  const tw = G.ents.find(e => (e.kind === 'tower' || e.kind === 'castle') && !e.dead && e.team !== h.team && dist(e, h) < e.rng + 60);
  if (tw) {
    const shield = G.ents.filter(e => e.kind === 'creep' && !e.dead && e.team === h.team && dist(e, tw) < tw.rng).length;
    if (shield < 2 || h.hp < h.mhp * 0.5) { const a = datan2(h.y - tw.y, h.x - tw.x); h.ord = {t: 'move', x: h.x + dcos(a) * 200, y: h.y + dsin(a) * 200}; return; }
  }
  if (aiTrip(h)) return;
  if (h.jg && aiJungle(h)) return;
  const foes = enemiesNear(h, 650);
  if (foes.length) {
    // going after somebody must be survivable: not into a crowd, for a fighter, and not when the others would win the exchange
    const crowd = f => foes.filter(e => !isBld(e) && e !== f && dist(e, f) < 300).length - G.ents.filter(e => !e.dead && e.team === h.team && e !== h && !isBld(e) && dist(e, f) < 300).length;
    const weak = foes.filter(f => f.kind === 'hero' && (f.hp < f.mhp * 0.3 || f.hp < burstOf(h, f) * 1.1) && (dist(f, h) < h.rng + 40 || h.hp > danger && (h.ranged || crowd(f) <= 2))).sort((a, b) => a.hp - b.hp)[0];   // somebody it can finish
    const tgt = weak || foes.filter(f => !isBld(f) || !foes.some(o => !isBld(o))).sort((a, b) => dist(a, h) - dist(b, h))[0];
    // a melee hero fights beside its own soldiers: outnumbered without them, it falls back to the front line
    if (!h.ranged && !weak) {
      const en = foes.filter(f => !isBld(f) && dist(f, h) < 420).length, own = G.ents.filter(e => !e.dead && e.team === h.team && e !== h && !isBld(e) && dist(e, h) < 420).length;
      if (en > own + 2 + h.lvl / 4) { const p = frontPoint(h), q = dist(p, h) > 150 ? p : CASTLE[h.team]; if (tgt) aiCast(h, tgt, foes); h.ord = {t: 'move', x: q.x, y: q.y}; return; }
    }
    // one more good hit from a hero close by would be dangerous: stay out of reach instead of trading blows
    const f = !weak && danger * h.nerve > h.hp * 0.7 && h.hp < h.mhp * 0.8 && rivals.slice().sort((a, b) => dist(a, h) - dist(b, h))[0];
    if (f && dist(f, h) < 560) {
      if (tgt) aiCast(h, tgt, foes); if (h.dash) return;
      const b = CASTLE[h.team], a = datan2(b.y - h.y, b.x - h.x); h.ord = {t: 'move', x: h.x + dcos(a) * 180, y: h.y + dsin(a) * 180}; return;
    }
    if (tgt) { aiCast(h, tgt, foes); h.ord = {t: 'atk', id: tgt.id}; return; }
  }
  const p = frontPoint(h);
  h.ord = {t: 'move', x: p.x + rnd(-40, 40), y: p.y + rnd(-40, 40)};
}
// a round through the camps on its own half. With every camp empty, an enemy hero close by, or a player doing the job, it fights in its lane like the others.
function aiJungle(h) {
  if (enemiesNear(h, 560).some(e => e.kind === 'hero')) return false;
  if (G.ents.some(o => o.kind === 'hero' && o.team === h.team && !o.ai && (o.wn || 0) >= 4 && G.t - o.wT < 150)) return false;
  const can = i => CAMPS[i].team === h.team && G.camps[i].n > 0 && h.lvl >= CAMP_T[CAMPS[i].k].lvl;
  if (h.jc === undefined || !can(h.jc)) {
    let b, bd = 1e9; for (let i = 0; i < CAMPS.length; i++) if (can(i) && dist(CAMPS[i], h) < bd) { bd = dist(CAMPS[i], h); b = i; }
    h.jc = b; if (b === undefined) return false;
  }
  const c = CAMPS[h.jc], mob = G.ents.filter(e => e.kind === 'wild' && e.camp === h.jc && !e.dead), up = mob.some(e => e.tgt);
  if (!up && h.hp < h.mhp * 0.45) { h.goHome = 1; h.ord = null; return true; }
  if (dist(h, c) > 420) { h.ord = {t: 'move', x: c.x, y: c.y}; return true; }
  const t = mob.sort((a, b) => a.hp - b.hp || a.id - b.id)[0];
  aiCast(h, t, mob); h.ord = {t: 'atk', id: t.id}; return true;
}
function aiCast(h, t, foes, away) {   // away: while running from them, so nothing that leads back
  const ids = h.skills.map(s => s.id).filter(id => !away || id !== 'lunge' && id !== 'veil'), soft = !isBld(t);
  const d = dist(h, t);
  const close = r => foes.filter(f => dist(f, h) < r).length;
  for (const id of ids) {
    const s = SK[id];
    if (!s.cd || (h.cds[id] || 0) > 0 || h.mp < s.mp) continue;
    let ok = false;
    if (id === 'ember' || id === 'shatter') ok = d < 480;
    else if (id === 'chain') ok = d < 460;
    else if (id === 'mend') ok = h.hp < h.mhp * 0.6;
    else if (id === 'lunge') ok = t.kind === 'hero' && d > 180 && d < 420 && foes.filter(f => !isBld(f) && dist(f, t) < 250).length <= 4;
    else if (id === 'whirl') ok = close(190) >= 2;
    else if (id === 'rime') ok = close(240) >= 2;
    else if (id === 'fury') ok = d < h.rng + 60;
    else if (id === 'veil') ok = t.kind === 'hero' && d > 200 && d < 520;
    else if (id === 'hurl') ok = soft && d < 420 && (t.kind === 'hero' || t.mhp > 500);
    else if (id === 'siphon') ok = soft && d < 380 && h.hp < h.mhp * 0.8;
    else if (id === 'gale') ok = d < 260 && close(280) >= 2;
    else if (id === 'roots') ok = d < 420 && (t.kind === 'hero' || foes.filter(f => !isBld(f) && dist(f, t) < 130).length >= 4);
    else if (id === 'hush') ok = t.kind === 'hero' && d < 480;
    else if (id === 'clay') ok = d < 480;
    else if (id === 'ward') ok = h.hp < h.mhp * 0.7 && close(500) >= 1;
    else if (id === 'titan') ok = d < 350 && (t.kind === 'hero' || foes.length >= 4);
    else if (id === 'tide') ok = h.hp < h.mhp * 0.35 || G.ents.filter(e => e.kind === 'hero' && !e.dead && e.team === h.team && e.hp < e.mhp * 0.5).length >= 2;
    else if (id === 'wardens') ok = foes.length >= 2;
    else if (id === 'wisp') ok = d < 480;
    else if (id === 'turret') ok = d < 420;
    else if (id === 'grove') ok = foes.length >= 3 || (t.kind === 'hero' && d < 400);
    else if (id === 'barrage') ok = d < 500 && (t.kind === 'hero' || foes.filter(f => dist(f, t) < 200).length >= 4);
    else if (id === 'eclipse') ok = d < 560 && (t.kind === 'hero' || foes.filter(f => dist(f, t) < 280).length >= 5);
    if (ok && !cast(h, id, {x: t.x, y: t.y})) return;
  }
}
// being attacked breaks the recall, and the player is told why the hero is still here
function stopRecall(h) { if (!h.recall) return; h.recall = 0; say('You were attacked: recall interrupted.', 'bad', {to: h.id}); }
function startRecall(h) { if (G.t < h.recallCd || h.dead) return false; h.recall = G.t + 3; h.ord = null; h.dash = null; return true; }

/* ---------- update ---------- */
/* ---------- commands ----------
   Everything a player does goes through here as a small plain object, e.g. {h: heroId, t: 'move', x, y}.
   Commands are queued for a later tick and run at the start of it, in a fixed order, so in multiplayer every
   copy of the game applies the same commands at the same moment. */
let cmdHook = null;  // the interface listens for results (errors, confirmations) here
function queueCmd(c, at) {
  if (!G.cq) G.cq = [];
  G.cq.push({at: at ?? (G.tick || 0) + 1, n: (G.cqn = (G.cqn || 0) + 1), c});
}
function command(c) {
  const h = get(c.h); if (!h || h.kind !== 'hero') return 'gone';
  switch (c.t) {
    case 'move': if (h.dead) return ''; h.recall = 0; h.ord = {t: c.a ? 'amove' : 'move', x: clamp(+c.x || 0, 20, MW - 20), y: clamp(+c.y || 0, 20, MH - 20), id: 0}; return '';
    case 'atk': { const t = get(c.id); if (h.dead || !t || t.dead || t.team === h.team) return ''; h.recall = 0; h.ord = {t: 'atk', id: t.id}; return ''; }
    // still: Stop is being held down, so the hero attacks only when told to
    case 'stop': h.ord = null; h.recall = 0; h.stopT = G.t; h.still = c.on ? 1 : 0; return '';
    case 'unstop': h.still = 0; return '';
    case 'hold': if (!h.dead) { h.ord = {t: 'hold', id: 0}; h.recall = 0; } return '';
    case 'recall': return startRecall(h) ? '' : h.dead ? 'Recall is not ready.' : `Recall is ready in ${Math.ceil(h.recallCd - G.t)} seconds.`;
    case 'buy': {
      const [k, v] = String(c.v).split(':');
      if (k === 'r') return buyRelic(h, v) || '';
      if (k === 'i') return buyItem(h, v) || '';
      if (k === 's') return learn(h, v) || '';
      if (k !== 'u' && !atFountain(h)) return 'Your hero must be at your base to buy.';
      return (k === 'p' ? buyPoint(h) : k === 'u' ? buyUnit(h, v) : k === 'a' ? buyArm(h, v) : buyItem(h, v)) || '';
    }
    case 'use': return useItem(h, c.i | 0) || '';
    case 'sell': return sellItem(h, c.i | 0) || '';
    case 'cast': return castOrder(h, c.s, c) || '';
    case 'learn': return learn(h, c.s) || '';
    case 'forget': return forget(h, c.s) || '';
    case 'pause':
      if (G.paused) return '';
      if (h.pauses <= 0) return 'You have no pauses left.';
      h.pauses--; G.paused = 1; G.pauseBy = h.id; say(`${h.pn || h.name} paused the game. ${h.pauses} pause${h.pauses === 1 ? '' : 's'} left.`, 'hot'); return '';
    case 'unpause': if (G.paused) { G.paused = 0; say(`${h.pn || h.name} resumed the game.`, 'hot'); } return '';
    case 'ai':
      if (c.on) { if (!h.ai) { h.ai = 1; h.still = 0; h.think = 0; aiLearn(h); say(`${h.pn || h.name} left. The AI now plays ${h.name}.`, 'hot'); } }
      else if (h.ai) { h.ai = 0; h.ord = null; say(`${h.pn || h.name} is back and plays ${h.name} again.`, 'ok'); }
      return '';
  }
  return 'unknown';
}
function runCommands() {
  if (!G.cq || !G.cq.length) return;
  const due = G.cq.filter(q => q.at <= G.tick).sort((a, b) => a.at - b.at || a.c.h - b.c.h || a.n - b.n);
  if (!due.length) return;
  G.cq = G.cq.filter(q => q.at > G.tick);
  for (const q of due) { const r = command(q.c); if (cmdHook) cmdHook(q.c, r); }
}
// a fingerprint of everything that matters, compared between players to catch a desync early
const hbuf = new Float64Array(1), hu32 = new Uint32Array(hbuf.buffer);
function stateHash() {
  let h = 2166136261 >>> 0;
  const mix = v => { hbuf[0] = +v || 0; h = Math.imul(h ^ hu32[0], 16777619) >>> 0; h = Math.imul(h ^ hu32[1], 16777619) >>> 0; };
  mix(G.tick); mix(G.t); mix(G.rs); mix(G.ents.length); mix(G.proj.length); mix(G.wave);
  for (const e of G.ents) { mix(e.id); mix(e.x); mix(e.y); mix(e.hp); mix(e.dead ? 1 : 0); if (e.kind === 'hero') { mix(e.gold); mix(e.xp); mix(e.mp); } }
  return h;
}

function update(dt) {
  if (!G || G.over) return;
  // while paused, time stands still but commands still run, so an unpause can arrive in multiplayer
  G.tick = (G.tick || 0) + 1;
  runCommands();
  if (G.paused) return;
  const wasNight = isNight(G.t);
  G.t += dt;
  if (isNight(G.t) !== wasNight) say(wasNight ? 'Dawn breaks. Sight returns to normal.' : 'Night falls. Everyone sees less far until dawn.', 'hot');
  G.visT = (G.visT || 0) - dt;
  if (G.visT <= 0) {
    G.visT = 0.2; computeVision();
    G.wind = [0, 1].map(t => G.ents.some(e => !e.dead && e.team !== t && e.kind !== 'npc' && e.kind !== 'wild' && dist(e, CASTLE[t]) < WIND_R) ? 0 : 1);
  }
  G.camps.forEach((c, i) => { if (!c.n && G.t >= c.at) spawnCamp(i); });
  G.waveT -= dt;
  if (G.waveT <= 0) { G.waveT = WAVE_EVERY; spawnWave(); }
  G.merch.t -= dt;
  if (G.merch.t <= 0) {
    G.merch.t = MERCH_EVERY; let s; do { s = Math.floor(rand() * MERCH_SPOTS.length); } while (s === G.merch.spot);
    G.merch.spot = s; G.merch.x = MERCH_SPOTS[s].x + 105; G.merch.y = MERCH_SPOTS[s].y + 40; restockMerchant();
    say('The wandering merchant has moved. Look for the violet mark on the minimap.');
  }
  // auras
  for (const e of G.ents) { e.auraAr = 0; e.auraDmg = 0; e.auraReg = 0; e.auraMs = 0; e.auraAs = 0; e.auraMp = 0; }
  const pikes = G.ents.filter(e => e.sp === 'phalanx' && !e.dead);
  for (const a of G.ents) if (a.aura && !a.dead) for (const e of G.ents) if (!e.dead && e.team === a.team && e.kind === 'creep' && dist(e, a) < 540) e.auraDmg = Math.max(e.auraDmg, a.aura);
  for (const e of G.ents) {
    if (e.dead) continue;
    if (e.sp === 'phalanx') { let n = 0; for (const o of pikes) if (o !== e && !o.dead && o.team === e.team && Math.abs(o.x - e.x) < 120 && Math.abs(o.y - e.y) < 120) n++; e.auraAr += Math.min(3, n); }
    if (e.poisT > G.t) hurt(e, e.poisD * dt, get(e.poisS) || null, false, true);
    if (e.sp === 'taunt' && G.t >= (e.tauntT || 0)) {
      let any = 0;
      for (const o of G.ents) if (!o.dead && o.team !== e.team && o.kind === 'creep' && o.sp !== 'bldonly' && dist(o, e) < 220) { o.tgt = e.id; any = 1; }
      if (any) { e.tauntT = G.t + 5; fx({k: 'ring', x: e.x, y: e.y, r: 220, col: '#d8c9a0', life: 0.5}); }
    }
  }
  for (const h of G.ents) {
    if (h.kind !== 'hero') continue;
    if (h.dead) { h.auraK = ''; continue; }
    const A = {}; for (const s of h.skills) if (s.id === 'horn' || SK[s.id].aura) A[s.id] = s.l;
    const own = h.innate === 'hymn' || h.innate === 'bark', ks = Object.keys(A);
    h.auraK = [windy(h) ? 'wind' : '', h.titT > G.t ? 'titan' : '', h.furT > G.t ? 'fury' : '', h.shT > G.t && h.shA > 0 ? 'ward' : '', h.veilT > G.t ? 'veil' : '', ...ks, own ? h.innate : ''].filter(Boolean).join(' ');   // for the renderer
    if (!own && !ks.length) continue;
    for (const e of G.ents) {
      if (e.dead || e.team !== h.team || isBld(e) || dist(e, h) > 540) continue;
      if (A.horn) e.auraDmg = Math.max(e.auraDmg, 0.05 + 0.03 * A.horn);
      if (A.bulw) e.auraAr = Math.max(e.auraAr, 1 + 0.5 * A.bulw);
      if (A.glow) e.auraReg = Math.max(e.auraReg, 2 + 1.5 * A.glow);
      if (A.clear) e.auraMp = Math.max(e.auraMp, 0.6 + 0.35 * A.clear);
      if (A.march) { e.auraMs = Math.max(e.auraMs, 0.03 + 0.015 * A.march); e.auraAs = Math.max(e.auraAs, 0.04 + 0.02 * A.march); }
      if (h.innate === 'bark') e.auraAr = Math.max(e.auraAr, 3);
      if (h.innate === 'hymn') e.auraReg = Math.max(e.auraReg, 6 + h.lvl);
    }
  }
  for (const e of G.ents) {
    if (e.dead) { if (e.kind === 'hero') heroUpdate(e, dt); continue; }
    e.acd -= dt; if (e.stunT > 0) e.stunT -= dt; if (e.slowT > 0) e.slowT -= dt;
    if (e.auraReg) heal(e, e.auraReg * dt);
    if (e.wu) strikeNow(e);
    if (e.kind === 'creep' || e.kind === 'summon') creepUpdate(e, dt);
    else if (e.kind === 'hero') heroUpdate(e, dt);
    else if (e.kind === 'wild') wildUpdate(e, dt);
    else if (e.kind === 'tower' || e.kind === 'castle') turretUpdate(e, dt);
  }
  separate();
  // projectiles
  for (const p of G.proj) {
    if (p.lance) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      for (const e of G.ents) if (!e.dead && e.team !== p.team && e.kind !== 'npc' && !p.hit.includes(e.id) && dhypot(e.x - p.x, e.y - p.y) < 45 + e.r) { p.hit.push(e.id); hurt(e, p.dmg, get(p.sid), false); }
      if (p.life <= 0) p.done = 1;
      continue;
    }
    const t = get(p.tid);
    if (!t || t.dead) { p.done = 1; continue; }
    const dx = t.x - p.x, dy = t.y - p.y, d = dhypot(dx, dy), s = p.sp * dt;
    if (d <= s + t.r * 0.5) {
      p.done = 1;
      const src = get(p.sid) || {team: p.team, kind: p.kind, siege: p.siege, atk: p.atk, sp: p.usp, dmg: p.dmg, id: -1, x: p.x, y: p.y, dead: 1};
      if (p.spell) { hurt(t, p.dmg, src, false); if (!isBld(t)) t.stunT = Math.max(t.stunT || 0, p.stun); }
      else onHit(src, t, p.dmg, p.plain);
    } else { p.x += dx / d * s; p.y += dy / d * s; }
  }
  G.proj = G.proj.filter(p => !p.done);
  for (const q of G.pend) if (G.t >= q.at) {
    q.done = 1; aoe(q.team, q.x, q.y, q.r, q.dmg, get(q.sid), q.slow, q.st);
    fx({k: 'ring', x: q.x, y: q.y, r: q.r, col: q.col, life: 0.6, fill: 1, sn: q.sn});
  }
  G.pend = G.pend.filter(q => !q.done);
  G.fx = G.fx.filter(f => G.t - f.t0 < f.life);
  const before = G.ents.length;
  G.ents = G.ents.filter(e => !(e.dead && (e.kind === 'creep' || e.kind === 'summon' || e.kind === 'wild')));
  if (G.ents.length !== before) { idx = new Map(); for (const e of G.ents) idx.set(e.id, e); }
}

function separate() {
  const list = G.ents.filter(e => !e.dead && (e.kind === 'creep' || e.kind === 'summon' || e.kind === 'hero' || e.kind === 'wild') && !e.fly);
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j], dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.85;
      if (Math.abs(dx) > m || Math.abs(dy) > m) continue;
      const d = dhypot(dx, dy) || 0.01;
      if (d < m) {
        const push = (m - d) / 2, ux = dx / d, uy = dy / d;
        const wa = a.kind === 'hero' ? (a.recall ? 0 : 0.3) : 1, wb = b.kind === 'hero' ? (b.recall ? 0 : 0.3) : 1;   // a recalling hero stands fast
        a.x -= ux * push * wa; a.y -= uy * push * wa; b.x += ux * push * wb; b.y += uy * push * wb;
      }
    }
  }
}

// what a summoned creature should fight for its hero: the hero's own target, else an enemy hero who is hurting the hero
function petTarget(e, h) {
  const ok = t => t && !t.dead && t.team !== e.team && t.kind !== 'npc' && canSee(e.team, t) && (e.ms ? dist(h, t) < 700 : inRange(e, t));
  const own = h.ord && h.ord.id ? get(h.ord.id) : null;
  if (ok(own)) return own;
  let best = null, bt = G.t - 2;
  for (const o of G.ents) if (o.kind === 'hero' && h.dmgBy && h.dmgBy[o.id] > bt && ok(o)) { bt = h.dmgBy[o.id]; best = o; }
  return best;
}
function creepUpdate(e, dt) {
  if (e.kind === 'summon' && G.t >= e.until) { e.dead = 1; return; }
  if (e.stunT > 0) return;
  let t = get(e.tgt);
  const owner = e.kind === 'summon' ? get(e.owner) : null;
  if (t && (t.dead || dist(e, t) > 560 || !canSee(e.team, t) || (e.sp === 'bldonly' && !isBld(t)))) t = null;
  e.acqT -= dt;
  if (e.acqT <= 0) {
    e.acqT = 0.3 + rand() * 0.1;
    const ign = e.ignT > G.t ? e.ign : 0;
    const n = nearestEnemy(e, Math.max(300, e.rng + 60), o => o.id !== ign && (e.sp !== 'bldonly' || isBld(o)));
    if (n && (!t || dist(e, n) < dist(e, t) - 60)) t = n;
  }
  if (owner && !owner.dead) {
    const f = petTarget(e, owner);
    if (f) t = f;
    else if (owner.recall && e.ms) t = null;   // no picking fights while their hero recalls
    else if (t && e.ms && dist(e, owner) > 400) { t = null; e.acqT = 0.8; }   // its hero walked on: follow
  }
  // soldiers give up a chase: once they have run 450 from where it began without reaching the target,
  // they turn back to their lane and leave that target alone for 3 seconds
  if (t && e.kind === 'creep') {
    if (e.chX === undefined || e.chT !== t.id) { e.chX = e.x; e.chY = e.y; e.chT = t.id; }
    if (!inRange(e, t) && dhypot(e.x - e.chX, e.y - e.chY) > 450) { e.ign = t.id; e.ignT = G.t + 3; t = null; }
  }
  if (!t) e.chX = undefined;
  e.tgt = t ? t.id : 0;
  if (e.sp === 'mend') {
    e.healT -= dt;
    if (e.healT <= 0) {
      e.healT = 4; let any = 0;
      for (const o of G.ents) if (!o.dead && o.team === e.team && !isBld(o) && o.hp < o.mhp && dist(o, e) < 250) { heal(o, 26 * (1 + 0.12 * G.arm[e.team].vit) * (1 + 0.08 * ((e.clvl || 1) - 1))); any = 1; }
      if (any) fx({k: 'ring', x: e.x, y: e.y, r: 250, col: '#b8ff6a', life: 0.5});
    }
  }
  if (e.heal) {
    e.healT -= dt;
    if (e.healT <= 0) {
      e.healT = 3;
      let w = null, wr = 1;
      for (const o of G.ents) if (!o.dead && o.team === e.team && !isBld(o) && o.hp < o.mhp && dist(o, e) < 360 && o.hp / o.mhp < wr) { wr = o.hp / o.mhp; w = o; }
      if (w) { heal(w, e.heal * (1 + 0.12 * G.arm[e.team].vit)); fx({k: 'beam', x: e.x, y: e.y, x2: w.x, y2: w.y, col: '#fff1b0', life: 0.3}); }
    }
  }
  if (t) { if (!tryAttack(e, t)) moveTo(e, t.x, t.y, dt); return; }
  if (owner && !owner.dead) { if (dist(e, owner) > 120) moveTo(e, owner.x, owner.y, dt); return; }
  if (e.lane === undefined) return;
  const path = lanePath(e.team, e.lane);
  const wp = e.wp < path.length ? path[e.wp] : CASTLE[1 - e.team];
  if (moveTo(e, wp.x, wp.y, dt) || dhypot(wp.x - e.x, wp.y - e.y) < 40) if (e.wp < path.length) e.wp++;
}

function turretUpdate(e) {
  // a tower always turns on an enemy hero who hurts one of its side's heroes within its range
  for (const id of G.slots[1 - e.team]) { const h = get(id); if (h && !h.dead && h.aggroT !== undefined && G.t - h.aggroT < 1.5 && inRange(e, h) && canSee(e.team, h) && G.ents.some(a => a.kind === 'hero' && a.team === e.team && !a.dead && a.dmgBy && a.dmgBy[h.id] !== undefined && G.t - a.dmgBy[h.id] < 1.5 && inRange(e, a))) { e.tgt = h.id; break; } }
  let t = get(e.tgt);
  if (!t || t.dead || !inRange(e, t) || !canSee(e.team, t)) {
    t = nearestEnemy(e, e.rng + 20, o => o.kind !== 'hero') || nearestEnemy(e, e.rng + 20);
    if (t && !inRange(e, t)) t = null;
  }
  e.tgt = t ? t.id : 0;
  if (t) tryAttack(e, t);
}

function heroUpdate(h, dt) {
  const F = FOUNT[h.team];
  if (h.dead) {
    if (G.t >= h.respawn && !G.over) {
      h.dead = 0; h.hp = h.mhp; h.mp = h.mmp; h.x = homeX(h.team); h.y = F.y + rnd(-50, 50); h.ord = null; h.stunT = 0; h.slowT = 0; h.rootT = h.silT = h.poisT = h.furT = h.titT = h.stoT = h.elxT = h.hasT = h.veilT = h.shT = 0;
      say('You are back at your fountain.', 'ok', {to: h.id});
    }
    return;
  }
  for (const k in h.cds) if (h.cds[k] > 0) h.cds[k] -= dt;
  const regen = h.hreg + (h.innate === 'stand' && h.hp < h.mhp * 0.35 ? h.mhp * 0.025 : 0);
  heal(h, (regen + (h.ireg || 0) + (h.stoT > G.t ? 6 + h.lvl : 0)) * dt); h.mp = Math.min(h.mmp, h.mp + (h.mreg + (h.imreg || 0) + (h.auraMp || 0)) * dt);
  if (h.icd > 0) h.icd -= dt;
  if (dist(h, F) < 360) { heal(h, h.mhp * 0.2 * dt); h.mp = Math.min(h.mmp, h.mp + h.mmp * 0.2 * dt); }
  if (h.recall) {
    if (G.t >= h.recall) { h.recall = 0; h.recallCd = G.t + 20; h.x = homeX(h.team); h.y = F.y; h.ord = null; fx({k: 'ring', x: h.x, y: h.y, r: 60, col: '#fff1c9', life: 0.6}); }
    return;
  }
  if (h.dash) {
    if (moveTo(h, h.dash.x, h.dash.y, dt * 4) || h.stunT > 0) {
      aoe(h.team, h.x, h.y, 120, h.dash.dmg, h); fx({k: 'ring', x: h.x, y: h.y, r: 120, col: '#ffe0a0', life: 0.4}); h.dash = null;
    }
    return;
  }
  if (h.stunT > 0) return;
  if (h.ai) { h.think -= dt; if (h.think <= 0) { h.think = 0.3; aiThink(h); } }
  const o = h.ord;
  if (h.ai && h.wu) return;   // a computer hero sees a blow through
  // on the run it turns round only when it cannot get away, or when one blow finishes the pursuer
  if (h.ai && h.goHome && h.acd <= 0) { const f = nearestEnemy(h, h.rng + 20, e => e.kind === 'hero'); if (f && (h.rootT > G.t || f.hp < dmgOf(h) * 0.9) && tryAttack(h, f)) return; }
  if (h.wu && !o) calmDown(h);
  if (o && o.t === 'move') { if (walk(h, o.x, o.y, dt)) { h.ord = null; h.path = null; } return; }
  if (o && o.t === 'cast') {
    const t = o.id ? get(o.id) : null; if (o.id && !castable(h, o.s, t)) { h.ord = null; h.path = null; return; }
    const p = t || o;
    if (castReach(h, o.s, p)) { h.ord = null; h.path = null; cast(h, o.s, {x: p.x, y: p.y, id: o.id}); return; }
    if (walk(h, p.x, p.y, dt, t ? 50 : 1)) { h.ord = null; h.path = null; }
    return;
  }
  if (o && o.t === 'hold') {
    let t = get(o.id);
    if (!t || t.dead || !inRange(h, t) || !canSee(h.team, t)) { t = nearestEnemy(h, h.rng + 40); o.id = t && inRange(h, t) ? t.id : 0; t = o.id ? t : null; }
    if (t) tryAttack(h, t);
    return;
  }
  if (o && o.t === 'amove') {
    let t = get(o.id);
    // soldiers, heroes and creatures first; buildings only while nobody is there to fight
    if (!t || t.dead || isBld(t) || dist(h, t) > 520 || !canSee(h.team, t)) { t = nearestEnemy(h, 380, e => !isBld(e), 1) || nearestEnemy(h, 380); o.id = t ? t.id : 0; }
    if (t) { if (!tryAttack(h, t)) walk(h, t.x, t.y, dt, 50); return; }
    if (walk(h, o.x, o.y, dt)) { h.ord = null; h.path = null; }
    return;
  }
  if (o && o.t === 'atk') {
    const t = get(o.id);
    if (!t || t.dead || (o.auto && dist(h, t) > 480)) { h.ord = null; return; }
    // the target slipped out of sight: go to where it was last seen
    if (!canSee(h.team, t)) { h.ord = o.auto ? null : {t: 'move', x: t.x, y: t.y}; return; }
    if (!tryAttack(h, t)) walk(h, t.x, t.y, dt, 50);
    return;
  }
  if (h.still) return;
  const t = nearestEnemy(h, 330);
  if (t) h.ord = {t: 'atk', id: t.id, auto: 1};
}

/* ---------- headless export ---------- */
// the whole game as plain data, for a player who joins late or fell out of step: G plus what each side can see
// The sight map travels as short text (value x how often, one after the other): PeerJS packs a list by calling itself once per entry,
// and a list as long as this one made it fail without a word, so nobody could come back into a game.
const packVis = v => { const o = []; for (let i = 0, j; i < v.length; i = j) { j = i + 1; while (j < v.length && v[j] === v[i]) j++; o.push(v[i] + 'x' + (j - i)); } return o.join(); };
const unpackVis = (t, v) => { let i = 0; for (const r of t.split(',')) { const [a, n] = r.split('x'); v.fill(+a, i, i += +n); } };
function snapshot() { return {g: JSON.stringify(G), vis: [packVis(VIS[0]), packVis(VIS[1])]}; }
function restore(s) {
  G = JSON.parse(s.g); idx = new Map(); for (const e of G.ents) idx.set(e.id, e);
  unpackVis(s.vis[0], VIS[0]); unpackVis(s.vis[1], VIS[1]); rebuildBlk(); return G;
}
if (typeof module !== 'undefined') module.exports = {TYPES, typesOf, hurt, snapshot, restore, setMe: id => { G.me = id; }, queueCmd, command, stateHash, setCmdHook: f => { cmdHook = f; }, add, VIS, computeVision, markSight, FTREE, FGH, UT, UOF, BK_DEF, rebuildBlk, findPath, blockedAt, TREES, OBS, hourOf, isNight, daylight, creepLvl, buyItem, useItem, sellItem, ITEMS, newGame, update, cast, learn, canLearn, aiLearn, tierOf, buyUnit, buyRelic, forget, buyPoint, NEUT, TEACH, hdef, get G() { return G; }, me, SK, HEROES};
if (typeof document === 'undefined') return;


/* =================== browser: UI (3D drawing lives in render3d.js, icons in icons.js) =================== */
const $ = id => document.getElementById(id);
// phones and tablets (index.html decides): no mouse to hover with and no right button, see "touch" further down
const root = document.documentElement, TOUCH = root.classList.contains('touch');
const isSmall = () => root.classList.contains('small');
const sizeUp = () => { const s = Math.min(innerWidth, innerHeight); root.classList.toggle('small', TOUCH && s < 600); root.style.setProperty('--u', Math.max(0.8, Math.min(1.45, s / 375)).toFixed(3) + 'px'); }; sizeUp();   // --u: one unit of the thumb controls
addEventListener('resize', sizeUp);
const tapped = s => TOUCH && s ? s.replace(/(left|right)-click/g, 'tap').replace(/(Left|Right)-click/g, 'Tap').replace(/\bclick/g, 'tap').replace(/\bClick/g, 'Tap').replace(/ ?Esc or tap cancels\.?/g, '').replace(/Esc goes/g, 'Your portrait goes').replace(/ or press F1/g, '') : s;
const cv = $('cv'), mini = $('mini'), mctx = mini.getContext('2d');
// painted pictures: things for sale in assets/icons/item, skills, commands, effects and types in assets/icons/skill. icons.js still draws the few small ones (gold, skill points, kills)
const PAINTED = {};
for (const k of [...IKEYS, ...Object.keys(ARMORY), ...MERCH_POOL, 'apbuy']) PAINTED[k] = 'item';
for (const k of [...Object.keys(SK).filter(k => !PAINTED[k]), ...'move stop hold attack recall fount str agi int curio lodge stun slow poison wither wind drums phalanx stones'.split(' '),
  ...'normal pierce siege magic chaos hero'.split(' ').map(k => 'atk_' + k), ...'none light medium heavy fort hero'.split(' ').map(k => 'arm_' + k)]) PAINTED[k] = 'skill';
const IC = id => PAINTED[id] ? AV(`assets/icons/${PAINTED[id]}/${id}.webp`) : ICONS.get(id);
let pointer = null, lastTs = 0, uiT = 0, imgs = {hero: {}, big: {}, unit: {}, bld: {}}, tipFor = null, sel = 'hero', targ = null;
const INNATE_ICON = {}; for (const h of HEROES) PAINTED[INNATE_ICON[h.innate] = 'in_' + h.innate] = 'skill';
const ROLE_ONE = {Reapers: 'Reaper', Bulwarks: 'Bulwark', Menders: 'Mender', Tricksters: 'Trickster', Callers: 'Caller'};
const GRID = ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];
// the local player's side: everything the interface shows is from this side's point of view
const myT = () => { const m = G && get(G.me); return m ? m.team : 0; };
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

const buildValley = (step, art) => R3.init({BLDS: [0, 1].flatMap(t => [0, 1, 2].flatMap(l => BK_KINDS[t].map((b, i) => bkPos(t, l, i)))).concat(TOWERS.flatMap(([, x, y]) => [PO(x, y), PO(-x, -y), PO(-x, y)])), MW, MH, TRAILS, BASEC, BASER, LANES, CASTLE, FOUNT, MERCH_SPOTS, SHOPS, NEUT, laneDist: roadDist, riverX, TREES, PONDS, RUINS, CAMPS, H: terrainH}, step, art);
$('icGold').src = IC('gold'); $('icAp').src = IC('ap'); $('icKd').src = IC('kills');
$('iStr').src = IC('str'); $('iAgi').src = IC('agi'); $('iInt').src = IC('int');

/* ----- fog of war: the player's side sees around its units and buildings ----- */
const fogGrid = new Uint8Array(FW * FH);
const fogC = document.createElement('canvas'); fogC.width = FW; fogC.height = FH;
const fogX = fogC.getContext('2d'), fogImg = fogX.createImageData(FW, FH);
// Everyone knows where the buildings are, but an enemy building's health is only as fresh as the last look at it.
const bldMem = new Map();
function computeFog() {
  if (!G) { R3.setFog(null); return; }
  if (G.visT === undefined) computeVision();
  const T = myT(); fogGrid.set(VIS[T]); if (G.tut && VALE.reveal) fogGrid.fill(1);
  for (const e of G.ents) if (e.team !== T && isBld(e) && (e.dead || bldSeen(T, e))) bldMem.set(e.id, e.hp);
  for (let i = 0; i < fogGrid.length; i++) { const k = i * 4; fogImg.data[k] = 8; fogImg.data[k + 1] = 10; fogImg.data[k + 2] = 20; fogImg.data[k + 3] = fogGrid[i] ? 0 : 195; }
  fogX.putImageData(fogImg, 0, 0);
  R3.setFog(fogGrid, FW, FH, FC);
}
// the game as the player is allowed to see it: fogged enemy buildings show their last-seen health
function viewG() {
  if (!G) return G;
  const a = G.paused || G.over ? 1 : Math.min(1, tickAcc / TICK);
  const lerp = (o, pv) => pv && (pv[0] !== o.x || pv[1] !== o.y) ? Object.assign({}, o, {x: pv[0] + (o.x - pv[0]) * a, y: pv[1] + (o.y - pv[1]) * a}) : o;
  const T = myT();
  return Object.assign({}, G, {
    ents: G.ents.map(e => {
      if (e.team !== T && isBld(e) && !e.dead && !bldSeen(T, e)) return Object.assign({}, e, {hp: bldMem.has(e.id) ? bldMem.get(e.id) : e.mhp});
      return e.dead || isBld(e) ? e : lerp(e, prevPos.get(e.id));
    }),
    proj: G.proj.map(p => lerp(p, prevProj.get(p)))});
}
const seen = e => !G || e.team === myT() || isBld(e) || !(e.veilT > G.t) && !!fogGrid[clamp(Math.floor(e.y / FC), 0, FH - 1) * FW + clamp(Math.floor(e.x / FC), 0, FW - 1)];

/* ----- minimap ----- */
function drawMini() {
  const w = mini.width, h = mini.height, sx = w / MW, sy = h / MH, tc = R3.terrainCanvas;
  if (tc) mctx.drawImage(tc, R3.PAD * R3.TS, R3.PAD * R3.TS, MW * R3.TS, MH * R3.TS, 0, 0, w, h);
  if (!G) return;
  const d = w / 250;
  mctx.imageSmoothingEnabled = true; mctx.drawImage(fogC, 0, 0, w, h);
  mctx.fillStyle = 'rgba(0,0,0,.28)'; mctx.fillRect(0, 0, w, h);
  for (const n of NEUT) { const x = n.x * sx, y = n.y * sy, r = 3.4 * d; mctx.beginPath(); mctx.moveTo(x, y - r); mctx.lineTo(x + r, y); mctx.lineTo(x, y + r); mctx.lineTo(x - r, y); mctx.closePath(); mctx.fillStyle = '#7fe0d0'; mctx.fill(); mctx.strokeStyle = '#06201c'; mctx.lineWidth = d; mctx.stroke(); }
  for (const c of CAMPS) { mctx.beginPath(); mctx.arc(c.x * sx, c.y * sy, (1.8 + c.k * 0.5) * d, 0, 7); mctx.strokeStyle = '#ff9d3c'; mctx.lineWidth = 0.9 * d; mctx.stroke(); }
  if (VALE.guideAt) { mctx.strokeStyle = '#ffd447'; mctx.lineWidth = 2 * d; mctx.beginPath(); mctx.arc(VALE.guideAt.x * sx, VALE.guideAt.y * sy, (5 + 2.5 * Math.sin(performance.now() / 180)) * d, 0, 7); mctx.stroke(); }
  mctx.fillStyle = '#c9a0ff'; mctx.beginPath(); mctx.arc(G.merch.x * sx, G.merch.y * sy, 4 * d, 0, 7); mctx.fill();
  // buildings first, then soldiers, heroes on top; the dark edge keeps gold readable on the sandy roads
  const rank = e => e.id === G.me ? 3 : e.kind === 'hero' ? 2 : isBld(e) ? 0 : 1, dots = [[], [], [], []];
  for (const e of G.ents) if ((!e.dead || isBld(e)) && e.kind !== 'npc' && seen(e)) dots[rank(e)].push(e);
  for (const list of dots) for (const e of list) {
    const x = e.x * sx, y = e.y * sy, s = (e.kind === 'castle' ? 11 : isBld(e) ? 5.5 : e.id === G.me ? 9.5 : e.kind === 'hero' ? 8.5 : 4) * d, o = d;
    const col = e.dead ? '#444' : e.id === G.me ? '#ffffff' : e.kind === 'wild' ? '#ff9d3c' : e.team ? (rank(e) ? '#ff5264' : '#a82436') : rank(e) ? '#ffe95c' : '#c08a1e';   // buildings darker than what moves
    if (rank(e) > 1) { mctx.beginPath(); mctx.arc(x, y, s / 2 + o, 0, 7); mctx.fillStyle = '#000'; mctx.fill(); mctx.beginPath(); mctx.arc(x, y, s / 2, 0, 7); mctx.fillStyle = col; mctx.fill(); }
    else { mctx.fillStyle = '#000'; mctx.fillRect(x - s / 2 - o * 0.7, y - s / 2 - o * 0.7, s + o * 1.4, s + o * 1.4); mctx.fillStyle = col; mctx.fillRect(x - s / 2, y - s / 2, s, s); }
  }
  const q = R3.viewQuad();
  mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5 * d; mctx.beginPath();
  q.forEach((p, i) => i ? mctx.lineTo(p.x * sx, p.y * sy) : mctx.moveTo(p.x * sx, p.y * sy)); mctx.closePath(); mctx.stroke();
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const mr = mini.getBoundingClientRect(); mini.width = Math.round(mr.width * dpr); mini.height = Math.round(mr.height * dpr);
  if (TOUCH) R3.setInsets($('top').offsetHeight + 12, 34); else R3.setInsets($('top').offsetHeight + 18, $('console').offsetHeight + 20);
}
new ResizeObserver(resize).observe($('stage'));

/* ----- the menu before a game: home > solo, home > online > lobby, home > tutorial ----- */
function menuStep(s) {
  const p = $('pick'), from = p.dataset.step; if (from === s) return;
  if (wantHero && s !== 'solo') { wantHero = null; showHeroDetail(pickFocus || HEROES[0].id); }   // going back takes back an early start
  p.dataset.step = s; p.scrollTop = 0; tipFor = null; showTip('');
  const f = {home: from === 'online' ? 'mOnline' : from === 'help' ? 'mHelp' : 'mSolo', solo: 'mBack', online: $('oName').value ? 'oHost' : 'oName', help: 'mBack', ask: 'askTut'}[s];
  if (f && !p.hidden) $(f).focus({preventScroll: true});
}
$('mSolo').addEventListener('click', () => { if (!(VALE.onSolo && VALE.onSolo())) menuStep('solo'); });
$('mOnline').addEventListener('click', () => menuStep('online'));
$('mHelp').addEventListener('click', () => menuStep('help'));
$('mBack').addEventListener('click', () => { if (VALE.onBack) VALE.onBack(); menuStep('home'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('pick').hidden && getComputedStyle($('mBack')).display !== 'none') { e.preventDefault(); $('mBack').click(); } });

/* ----- hero pick ----- */
let pickFocus = null;
function renderPick() {
  const roles = ['Reapers', 'Bulwarks', 'Menders', 'Tricksters', 'Callers'];
  $('roles').innerHTML = roles.map(r => `<div class="role"><h3 data-why="role:${r}">${r}<small>${ROLE_DESC[r]}</small></h3>${HEROES.filter(h => h.role === r).map(h => `
    <button class="hero${h.id === pickFocus ? ' on' : ''}" type="button" data-hero="${h.id}" aria-label="${h.name}, ${h.title}"><img alt="" src="${imgs.big[h.id] || ''}"><span class="nm">${h.name}</span></button>`).join('')}</div>`).join('');
  showHeroDetail(pickFocus || HEROES[0].id);
}
// what the hero screen says about a hero at level 1: name, value, explanation, main attribute
function heroStats(h) {
  const main = ['str', 'agi', 'int'].indexOf(h.pri), at = (i, what) => [ATTR[['str', 'agi', 'int'][i]], h.at[i], `Each point gives ${what}${i === main ? `, and 1 damage because it is ${h.name}'s main attribute` : ''}. Grows by ${h.gr[i]} per level.`, i === main];
  return [['Health', HB.hp + PER.hp * h.at[0], 'At 0 your hero dies and comes back at the castle after a while. Comes from strength.'], ['Mana', HB.mp + PER.mp * h.at[2], 'Pays for skills and fills up again by itself. Comes from intelligence.'],
    ['Damage', h.dmg + h.at[main], 'What one attack does before armour. Comes from the weapon and the main attribute.'], ['Armour', Math.round(HB.ar + h.ar + PER.ar * h.at[1]), 'The more armour, the less damage attacks do to your hero.'],
    at(0, `${PER.hp} health and a little health regeneration`), at(1, 'a little armour and 1% attack speed'), at(2, `${PER.mp} mana and a little mana regeneration`),
    ['Attack', h.ranged ? 'Ranged' : 'Melee', h.ranged ? `Shoots from up to ${h.rng} away, so your hero can stay behind the soldiers.` : 'Has to stand next to the target to hit it.']];
}
function showHeroDetail(id) {
  const h = HEROES.find(x => x.id === id); if (!h) return;
  const lobby = document.body.classList.contains('inlobby');
  if (tipFor && $('hdet').contains(tipFor)) { tipFor = null; showTip(''); }
  $('hdet').innerHTML = `<span class="pw"><img alt="" src="${imgs.big[h.id] || ''}"></span><div>
    <h4>${h.name}<small>${h.title}</small></h4>
    <p class="kin">${h.race} <i>·</i> <span data-why="role:${h.role}">${ROLE_ONE[h.role]}, made to ${ROLE_DESC[h.role]}</span></p>
    <dl class="stat">${heroStats(h).map(([n, v, why, top]) => `<div data-why="say:${esc(why)}"${top ? ' class="top"' : ''}><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="inn"><img alt="" src="${IC(INNATE_ICON[h.innate])}"><div><small>Innate skill · only ${h.name} has it, always active</small><b>${h.idesc.split(': ')[0]}</b><p>${(t => t[0].toUpperCase() + t.slice(1))(h.idesc.split(': ')[1])}</p></div></div>
    <p class="hint">You learn all other skills during the match. Every hero can learn any of them.</p>
    <div class="hgo">${lobby ? `<span class="hint">Click a portrait to take that hero.</span>` : `<button class="btn" id="soloGo" type="button" data-go="${h.id}">${wantHero === h.id ? `Starting as ${h.name}…` : `Start as ${h.name}`}</button><span class="hint">or double-click a portrait</span>`}</div></div>`;
}
$('roles').addEventListener('mouseover', e => { const b = e.target.closest('[data-hero]'); if (b) showHeroDetail(b.dataset.hero); });
$('roles').addEventListener('mouseleave', () => showHeroDetail(pickFocus || HEROES[0].id));
$('roles').addEventListener('focusin', e => { const b = e.target.closest('[data-hero]'); if (b) showHeroDetail(b.dataset.hero); });
function startSolo(id) {
  R3.unlock();
  if (!ready) { wantHero = id; showHeroDetail(id); return; }   // starts by itself once the valley is built
  bldMem.clear(); newGame(id); beginUI();
}
$('roles').addEventListener('click', e => {
  const b = e.target.closest('[data-hero]'); if (!b) return;
  R3.unlock();
  pickFocus = b.dataset.hero;
  for (const x of document.querySelectorAll('#roles .hero')) x.classList.toggle('on', x === b);
  showHeroDetail(pickFocus);
  if (window.VOICE && e.detail < 2) VOICE.greet(pickFocus);   // the second click of a double-click does not start the line again
  if (VALE.onHeroClick && VALE.onHeroClick(b.dataset.hero)) return;
});
$('roles').addEventListener('dblclick', e => { const b = e.target.closest('[data-hero]'); if (b && !document.body.classList.contains('inlobby')) startSolo(b.dataset.hero); });
$('hdet').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) startSolo(b.dataset.go); });
// everything the interface does when a game begins, alone or online
function beginUI() {
  endFinale(); $('pick').hidden = true; $('prepOv').hidden = ready; $('end').hidden = true; $('paused').hidden = true; $('heroBtn').hidden = false;
  $('log').innerHTML = ''; logHtml = ''; closePanels(); setSel('hero'); setTarg(null); tickAcc = 0;
  menuOpen = false; $('pauseT').textContent = 'Paused'; $('pauseWho').textContent = 'The battle waits for you.'; $('resume').textContent = 'Resume';
  $('heroBtnImg').src = imgs.hero[me().hid] || '';
  if (!G.tut) say(`You have ${me().ap} skill points. Left-click a skill shop by your fountain and choose: Hall of Arms, Spellwright's Tower or Warden's Shrine.`, 'ok', {to: G.me});
  if (!G.tut) say('Your barracks recruit soldiers. The Armory, Curio Shop and Lodge sell upgrades and items.', 'ok', {to: G.me});
  if (NET) say('Online game. Enter: chat with your team. Shift+Enter: chat with everyone. P: pause (3 per player).', 'ok', {to: G.me});
  hud();
}

const LOGC = {hot: '#ffb39e', ok: '#d8f0b0', kill: '#ff6a6a', learn: '#ffd447', c0: '#ffe9a8', c1: '#ffb0bc'};
let logHtml = '';
function onLog() {
  if (!G) return;
  const T = myT(), mine = G.log.filter(l => (l.tm === undefined || l.tm === T) && (l.to === undefined || l.to === G.me));
  const cls = l => l.chat !== undefined ? 'c' + l.chat : l.bad !== undefined ? (l.bad === T ? l.bc : 'ok') : l.who !== undefined && l.who === G.me ? 'ok' : l.cls;
  // rebuild the lines only when they changed: a fresh set of DOM nodes several times a second makes the browser stall
  const html = mine.slice(-7).map(l => `<div style="opacity:${G.t - l.t > 10 ? 0 : 1};color:${LOGC[cls(l)] || '#fff'}">${esc(l.text)}</div>`).join('');
  if (html !== logHtml) { logHtml = html; $('log').innerHTML = tapped(html); }
}
function note(t) { if (G) say(t, 'hot'); }

/* ----- selection: hero or a shop ----- */
// a barracks is selected as 'bk:<kind>'; selBk remembers which building, for the ring
let selBk = null;
const isBkSel = () => sel.startsWith('bk:');
const bkKind = () => sel.slice(3);
// neutral shops are selected as 'n0' to 'n7'
const neutI = k => /^n\d$/.test(k) ? +k[1] : -1;
const FOUNT_DEF = {n: 'Fountain', icon: 'fount', d: 'Restores 20% of health and mana every second to the heroes of its side. Fallen heroes return here.'};
const isFount = k => /^fount\d$/.test(k);   // only to look at: your hero's commands stay on the card
const shopDef = k => isFount(k) ? FOUNT_DEF : neutI(k) >= 0 ? NEUT_DEF[NEUT[neutI(k)].k] : SHOP_DEF[k];
let shopIn = false;   // your hero has been in reach of the selected shop
const bark = k => { if (window.VOICE) VOICE.bark(k); };   // your hero answers (voice.js)
function setSel(k, ent) {
  shopIn = false;
  sel = k || 'hero'; selBk = sel === 'ent' ? null : ent || null; selEnt = sel === 'ent' ? ent.id : 0;
  if (sel === 'hero') lookAway(); else if (look) look.hold = 0;
  R3.selectShop(sel === 'hero' || sel === 'ent' ? null : sel, selBk); R3.setPicked(selEnt, sel === 'hero');
  tipFor = null; showTip('');
  const shop = sel !== 'hero';
  $('info').classList.toggle('shopmode', shop); $('info').classList.toggle('unit', sel === 'ent');
  cardCache = null; hud();
}
// any unit or building can be selected to look at it; your hero stays the one you command
let selEnt = 0;
const SUMMON_N = {wisp: 'Wisp', turret: 'Turret', guardian: 'Guardian', warden: 'Warden', clay: 'Clay Golem'};
function entName(e) {
  if (e.kind === 'hero') return e.name;
  if (e.kind === 'creep') return UT[e.ut] ? UT[e.ut].n : 'Soldier';
  if (e.kind === 'summon') return SUMMON_N[e.sm] || 'Summon';
  if (e.kind === 'wild') return WT[e.ut].n;
  if (e.kind === 'barracks') return BK_DEF[e.bk] ? BK_DEF[e.bk].n : 'Barracks';
  return e.kind === 'castle' ? 'Castle' : e.kind === 'tower' ? ['North', 'Middle', 'South'][e.lane] + ' Tower' : 'Unit';
}
// the moving figure beside the minimap: your hero, or whatever is selected
function portrait(m) {
  const cv = $('port'), e = sel === 'ent' ? get(selEnt) : sel === 'hero' ? m : null;
  const pa = e && e.atkT !== undefined ? (G.t - e.atkT) / 0.45 : 9, atk = pa >= 0 && pa < 1 ? pa : -1;
  if (e && e.kind === 'hero') {
    const pc = e.castT !== undefined ? (G.t - e.castT) / 0.6 : 9;
    R3.hudPortrait(cv, e.hid, e.team, {moving: !e.dead && !!e.ord && e.ord.t === 'move', atk, cast: pc >= 0 && pc < 1 ? pc : -1, dead: e.dead});
  } else if (e) R3.hudFigure(cv, isBld(e) ? {k: 'bld', kind: e.kind, team: e.team, bk: e.bk} : {k: 'unit', id: e.kind === 'summon' ? e.sm || 'warden' : e.ut}, {atk, dead: e.dead});
  else if (isBkSel()) R3.hudFigure(cv, {k: 'bld', kind: 'barracks', team: m.team, bk: bkKind()}, {dead: selBk && selBk.dead});
  else if (sel === 'merch') R3.hudFigure(cv, {k: 'merch', id: 'merch'}, {});
  else if (isFount(sel)) R3.hudFigure(cv, {k: 'fount', id: 'fount', team: +sel[5]}, {});
  else if (neutI(sel) >= 0) R3.hudFigure(cv, {k: 'neut', id: NEUT[neutI(sel)].k}, {});
  else if (SHOP_DEF[sel]) R3.hudFigure(cv, {k: 'shop', id: sel, team: m.team}, {});
}
// Brenna's summons are stronger by nature: whose summon this is, if Kinship is at work
const kinOf = e => { const o = e.kind === 'summon' && get(e.owner); return o && o.innate === 'kin' ? o : null; };
// damage and armour in two parts, as in the classics: what it has of its own in white, everything on top (items, skills, auras, effects) in green, a loss in red
const baseDmg = e => e.kind === 'hero' ? e.bdmg - (e.idmg || 0) : kinOf(e) ? e.dmg / 1.05 : e.dmg || 0;
const stoneAr = e => lvlOf(e, 'stone') ? 1 + 0.8 * lvlOf(e, 'stone') : 0;
const baseAr = e => e.kind === 'hero' ? e.ar0 - (e.iar || 0) - stoneAr(e) : e.ar || 0;
// the pictures and names of the attack and armour type beside the two numbers
function typeStats(e) {
  const [a, d] = typesOf(e);
  for (const [img, lab, id, t] of [['iDmg', 'lDmg', 'atk_' + a, `Damage · ${ATKT_N[a]}`], ['iAr', 'lAr', 'arm_' + d, d === 'none' ? 'Unarmoured' : `Armour · ${ARMT_N[d]}`]]) {
    if ($(img)._k !== id) { $(img)._k = id; $(img).src = IC(id); }
    if ($(lab).textContent !== t) $(lab).textContent = t;
  }
}
function entInfo(e) {
  const own = e.team === myT(), side = FACTIONS[e.team] ? FACTIONS[e.team].name : 'Neutral';
  $('hname').textContent = entName(e);
  $('htitle').textContent = e.kind === 'hero' ? `${e.pn ? e.pn + ' · ' : ''}${side}` : e.kind === 'wild' ? CAMP_T[CAMPS[e.camp].k].n : side + (own ? '' : ' (enemy)');
  const sub = $('hsub'); sub.className = e.dead ? 'dead' : '';
  if (e.dead) { sub.textContent = e.kind === 'hero' ? `Fallen. Returns in ${Math.ceil(e.respawn - G.t)}s` : 'Destroyed.'; $('info').classList.remove('unit'); return; }
  $('info').classList.add('unit');
  const lvl = e.kind === 'hero' ? `Level ${e.lvl} ${hdef(e).race} ${ROLE_ONE[hdef(e).role]}` : e.kind === 'creep' ? `Level ${e.clvl || 1} soldier` : e.kind === 'summon' ? 'Summoned' : e.kind === 'wild' ? (e.tgt ? 'Wild creature, angry' : e.ret ? 'Wild creature, going home' : 'Wild creature, asleep') : 'Building';
  const dmg = e.dmg || e.kind === 'hero' ? dmgOf(e) : 0, ar = armorOf(e);   // with auras and effects, as in the status row
  sub.textContent = lvl;
  typeStats(e); $('sDmg').parentElement.parentElement.style.display = dmg ? '' : 'none';
  { const b = baseDmg(e), a = baseAr(e); $('sDmg').innerHTML = Math.round(b) + bonus(dmg - b); $('sAr').innerHTML = N1(a) + bonus((ar || 0) - a, 1); }
  $('sMore').textContent = [e.rng && dmg && `range ${Math.round(e.rng)}`, e.ms && `speed ${Math.round(runSpeed(e))}`, dmg && `attacks every ${atkTime(e).toFixed(2)}s`].filter(Boolean).join(' · ');
}

/* ----- command card ----- */
const HERO_CARD = [
  {act: 'move', key: 'M', icon: 'move', n: 'Move', d: 'Then click the ground: walk there and ignore enemies on the way.'},
  {act: 'stop', key: 'S', icon: 'stop', n: 'Stop', d: 'Stop moving and stop attacking. Keep the key pressed and your hero attacks only what you right-click, which helps to land the last hit.'},
  {act: 'hold', key: 'H', icon: 'hold', n: 'Hold Position', d: 'Stay on this spot. Attacks enemies in range but never chases.'},
  {act: 'amove', key: 'A', icon: 'attack', n: 'Attack', d: 'Then click an enemy to attack it, or click the ground to walk there and fight anything you meet on the way.'},
  {act: 'recall', key: 'B', icon: 'recall', n: 'Recall', d: 'Return to your fountain after 3 seconds. Your hero stands still and does not fight. Moving or being attacked cancels it. 20 second cooldown.'},
  {slot: 5, key: 'F'}, {slot: 4, key: 'T'}, {slot: 6},
  {slot: 0, key: 'Q'}, {slot: 1, key: 'W'}, {slot: 2, key: 'E'}, {slot: 3, key: 'R'},
];
const SHEET = [0, 1, 2, 3, 4, 5, 6].map(slot => ({slot})).concat({relic: 1});   // on a touch screen the card only shows what the hero knows
let cardCache = null;
function card() {
  if (cardCache && cardCache.sel === sel) return cardCache.list;
  let list;
  if (sel === 'hero' || sel === 'ent' || isFount(sel)) list = TOUCH ? SHEET : HERO_CARD;
  else {
    const T = TEACH[sel];   // a skill shop: what it teaches, and a skill point for gold in the last place
    if (T) { list = T.map((g, i) => ({buy: 's:' + g, key: GRID[i]})); list[11] = {buy: 'p:1', key: GRID[11]}; cardCache = {sel, list}; return list; }
    const goods = isBkSel() ? UOF[myT()].filter(k => UT[k].b === bkKind()).map(r => 'u:' + r) : sel === 'armory' ? Object.keys(ARMORY).map(a => 'a:' + a) : sel === 'curio' || sel === 'lodge' ? SHOP_ITEMS(sel).map(i => 'i:' + i) : neutI(sel) >= 0 ? SHOP_ITEMS(NEUT[neutI(sel)].k).map(i => 'i:' + i) : G.merch.stock.map(r => 'r:' + r);
    list = goods.map((g, i) => ({buy: g, key: GRID[i]}));
  }
  cardCache = {sel, list};
  return list;
}
function buildCmd() { $('cmd').innerHTML = GRID.map(() => `<button class="cbtn" type="button"><img alt=""><span class="cd"></span><span class="cdt"></span><span class="hk"></span><span class="lv" hidden></span><span class="badge" hidden></span><span class="cost" hidden></span></button>`).join(''); }
buildCmd();
const slotSkill = (m, i) => { const s = inSlot(m, i); return s ? s.id : null; };
const SLOT_N = i => i === SLOTS ? 'Ultimate' : i > SLOTS ? 'Special skill' : 'Skill';
const shopOpen = m => sel === 'merch' ? atMerchant(m) : neutI(sel) >= 0 ? atNeutral(m, neutI(sel)) : isBkSel() ? nearBarracks(m, bkKind()) && bksOf(myT(), bkKind()).length > 0 : atFountain(m);
function buyInfo(m, g) {
  const [t, id] = g.split(':');
  if (t === 'u') return {img: imgs.unit[id] || IC('camp'), cost: unitCost(m, id), cnt: G.counts[myT()][id], full: G.counts[myT()][id] >= 10};
  if (t === 'a') return {img: IC(id), cost: armCost(m, id), cnt: G.arm[myT()][id], full: G.arm[myT()][id] >= 10};
  if (t === 'i') { const have = m.items.find(x => x && x.id === id); return {img: IC(id), cost: ITEMS[id].cost, cnt: have && ITEMS[id].stack ? have.c : undefined, full: false}; }
  if (t === 'p') return {img: IC('apbuy'), cost: POINT_COST};
  return {img: IC(id), cost: SK[id].cost, own: m.relic === id};
}
function updateCmd() {
  const m = me(), list = m ? card() : [], btns = $('cmd').children; $('cmd').classList.toggle('sale', sel !== 'hero' && list.some(c => c && c.buy));
  for (let i = 0; i < 12; i++) {
    const b = btns[i], c = list[i] || null; b._c = c;
    const img = b.querySelector('img'), lv = b.querySelector('.lv'), cd = b.querySelector('.cd'), cdt = b.querySelector('.cdt'), bad = b.querySelector('.badge'), hk = b.querySelector('.hk'), cost = b.querySelector('.cost');
    let src = '', frac = 0, secs = 0, nomana = false, dis = false, pas = false, lvl = '', on = false, price = '', can = false, ult = false;
    if (m && c) {
      if (c.slot !== undefined) {
        const id = slotSkill(m, c.slot), t = id ? tierOf(m, id) : 0, s = SK[id];
        on = !!id && targ === 'cast:' + id;
        if (t) { src = IC(id); lvl = t; pas = !s.cd; if (s.cd) { const left = Math.max(0, m.cds[id] || 0); frac = Math.min(1, left / (s.cd * (m.cdr || 1))); secs = left; nomana = m.mp < s.mp; } }
      } else if (c.relic) { if (m.relic) { src = IC(m.relic); pas = true; } }
      else if (c.icon) {
        src = IC(c.icon);
        if (c.act === 'recall') { const left = Math.max(0, m.recallCd - G.t); frac = left / 20; secs = left; dis = m.dead; }
        if (c.act === 'stop') on = !!m.still;
        if (c.act === 'hold') on = !!(m.ord && m.ord.t === 'hold');
        if (c.act === 'move' || c.act === 'amove') on = targ === c.act;
      } else if (c.buy && c.buy[0] === 's') {
        const id = c.buy.slice(2), t = tierOf(m, id), max = MAXL(id); src = IC(id); ult = PTS(id) > 2;
        can = !canLearn(m, id); dis = !can; lvl = t || ''; on = !!t;
        price = t >= max ? 'Max' : !t && G.t < OPENS(id) ? 'Min ' + OPENS(id) / 60 : PTS(id) + ' pts';
      } else if (c.buy) {
        const b2 = buyInfo(m, c.buy); src = b2.img;
        lvl = b2.cnt !== undefined ? b2.cnt : '';
        price = b2.full ? 'Full' : b2.own ? 'Owned' : String(b2.cost);
        dis = !shopOpen(m) || b2.full || b2.own || m.gold < b2.cost;
      }
    }
    if (b._src !== src) { b._src = src; if (src) img.src = src; img.style.visibility = src ? '' : 'hidden'; }
    const k = c && c.key ? c.key : ''; if (hk.textContent !== k) hk.textContent = k;
    lv.hidden = lvl === ''; if (lv.textContent !== String(lvl)) lv.textContent = lvl;
    cost.hidden = !price; if (cost.textContent !== price) cost.textContent = price;
    b.classList.toggle('empty', !src);
    b.classList.toggle('pas', pas);
    b.classList.toggle('nomana', nomana);
    b.classList.toggle('off', dis); b.setAttribute('aria-disabled', String(dis));
    b.classList.toggle('on', on);
    bad.hidden = true; b.classList.toggle('can', can); b.classList.toggle('ult', ult);
    cd.style.setProperty('--cd', frac.toFixed(3));
    const st = secs > 0.05 ? (secs < 10 ? secs.toFixed(1) : String(Math.ceil(secs))) : '';
    if (cdt.textContent !== st) cdt.textContent = st;
  }
}
function runCmd(c) {
  const m = me(); if (!m || !G || G.over || !c) return;
  if (c.slot !== undefined) return useSkill(slotSkill(m, c.slot), c.slot);
  if (c.buy) return buy(c.buy);
  if (c.relic) return;
  if (c.act === 'stop' || c.act === 'hold' || c.act === 'recall') setTarg(null);
  if (c.act === 'stop') { send(stopKey ? {t: 'stop', on: 1} : {t: 'stop'}); return; }
  if (c.act === 'hold') { send({t: 'hold'}); return; }
  if (c.act === 'move' || c.act === 'amove') return setTarg(c.act);   // pressing it again keeps it on; Esc or a right click ends it
  if (c.act === 'recall') send({t: 'recall'});
}
$('cmd').addEventListener('click', e => { const b = e.target.closest('.cbtn'); if (b && b._c && !b.classList.contains('off')) runCmd(b._c); else if (b && b._c && b._c.buy) runCmd(b._c); });
// right-click on a skill you know, in the shop that teaches it: forget it for half its points
$('cmd').addEventListener('contextmenu', e => {
  e.preventDefault(); const b = e.target.closest('.cbtn'), c = b && b._c, m = me(); if (!c || !m || G.over) return;
  const id = c.buy && c.buy[0] === 's' ? c.buy.slice(2) : null;
  if (id && tierOf(m, id)) send({t: 'forget', s: id, pts: refundOf(m, id)});
});
function buy(g) { if (me()) send({t: 'buy', v: g}); }
function bought(g, r) {
  const [k, v] = g.split(':');
  if (r) { note(r); return; }
  if (k === 's') { learned(v, r); return; }
  R3.sfx('coin');
  if (k === 'p') { say('+1 skill point.', 'ok'); refreshTip(); hud(); return; }
  say(k === 'u' ? `+1 ${UT[v].n} in every lane that has a ${BK_DEF[UT[v].b].n}.` : k === 'a' ? `${ARMORY[v].n} upgraded to rank ${G.arm[myT()][v]}.` : k === 'i' ? `Bought ${ITEMS[v].n}.` : SK[v].k === 'tome' ? 'You read the tome. +250 experience.' : `You now carry the ${SK[v].n}.`, 'ok');
  refreshTip(); hud();
}

/* ----- inventory ----- */
function buildInv() { $('inv').innerHTML = [0, 1, 2, 3, 4, 5].map(i => `<button class="islot" type="button" data-inv="${i}" aria-label="Inventory slot ${i + 1}"><img alt=""><span class="hk">${i + 1}</span><span class="lv" hidden></span></button>`).join(''); }
buildInv();
function updateInv() {
  const m = me();
  for (const b of $('inv').children) {
    const it = m && m.items[+b.dataset.inv], img = b.querySelector('img'), lv = b.querySelector('.lv');
    const src = it ? IC(it.id) : '';
    if (b._src !== src) { b._src = src; if (src) img.src = src; img.style.visibility = src ? '' : 'hidden'; }
    b.classList.toggle('empty', !it);
    const c = it && ITEMS[it.id].stack ? String(it.c) : ''; lv.hidden = !c; if (lv.textContent !== c) lv.textContent = c;
  }
}
function useInv(i) {
  const m = me(); if (!m || G.over || G.paused) return;
  send({t: 'use', i});
}
$('inv').addEventListener('click', e => { const b = e.target.closest('[data-inv]'); if (b) useInv(+b.dataset.inv); });
$('inv').addEventListener('contextmenu', e => {
  e.preventDefault(); const b = e.target.closest('[data-inv]'), m = me(); if (!b || !m) return;
  const it = m.items[+b.dataset.inv]; if (!it) return;
  send({t: 'sell', i: +b.dataset.inv, nm: ITEMS[it.id].n});
});

const castId = () => targ && targ.startsWith('cast:') ? targ.slice(5) : '';   // the skill being aimed
let padFocus = 0, padMark = 0;   // touch: the enemy hero the player chose to attack, and whoever the attack button goes for right now
let padAim = null;   // touch: where the skill under the thumb is aimed, {x, y, id}
function setTarg(t) {
  targ = t || null; document.body.dataset.targ = castId() ? 'cast' : targ || ''; hover();
  const h = $('hint'); h.hidden = !targ || !!padAim;
  if (castId()) { const id = castId(), k = AIM[id].k; h.textContent = `${SK[id].n}: click ${k === 'unit' ? 'an enemy' : k === 'spot' ? 'a spot' : 'a direction'}. Esc or right-click cancels.`; }
  else if (targ) h.textContent = targ === 'move' ? 'Move: click a spot. Esc or right-click cancels.' : 'Attack: click an enemy, or the ground to attack-move. Esc or right-click cancels.';
  h.textContent = tapped(h.textContent);
}
function aimPoint(m) {
  if (pointer && pointer.mouse && G.t - pointer.t < 30) return {x: pointer.wx, y: pointer.wy};
  const t = nearestEnemy(m, 700);
  return t ? {x: t.x, y: t.y} : {x: m.x + Math.cos(m.fa || 0) * 300, y: m.y + Math.sin(m.fa || 0) * 300};
}
const CASTNO = {mana: 'Not enough mana.', cooldown: 'Spell is not ready yet.', notarget: 'No target in range.', silenced: 'You are hushed and cannot cast.', rooted: 'Roots hold you in place.'};
// what the skill being aimed would do from here, for the picture: its reach, its shape and the enemies in it
function aimView(V) {
  const id = castId(), a = id && AIM[id], m = a && V && V.ents.find(e => e.id === V.me); if (!m) return null;
  const o = {k: a.k, hx: m.x, hy: m.y, rng: a.rng || 0, r: a.r || 0, see: a.see || 0, build: a.build, len: a.len, w: a.w, a: a.a, hits: []};
  const w = padAim || mouseAt && R3.pick(mouseAt.x, mouseAt.y); if (!w) return o;
  let x = w.x, y = w.y; const ang = Math.atan2(y - m.y, x - m.x), d = Math.hypot(x - m.x, y - m.y);
  if (a.clip && d > a.rng) { x = m.x + Math.cos(ang) * a.rng; y = m.y + Math.sin(ang) * a.rng; }
  Object.assign(o, {at: 1, x, y, ang, far: a.k === 'spot' && !a.clip && d > a.rng});
  const foes = V.ents.filter(e => !e.dead && e.team !== m.team && e.kind !== 'npc' && seen(e));
  if (a.k === 'unit') {
    const h = padAim ? {id: padAim.id} : R3.pickEntity(mouseAt.x, mouseAt.y, e => enemyOf(m)(e) && (a.bld || !isBld(e)), true), t = h && foes.find(e => e.id === h.id);
    if (t) { o.hits = [t]; o.far = Math.hypot(t.x - m.x, t.y - m.y) >= a.rng + (a.bld ? 0 : t.r); }
  } else if (!a.build) o.hits = foes.filter(e => {
    if (a.k === 'spot') return Math.hypot(e.x - x, e.y - y) < a.r + e.r;
    const ex = e.x - m.x, ey = e.y - m.y, ed = Math.hypot(ex, ey), f = ex * Math.cos(ang) + ey * Math.sin(ang);
    if (a.k === 'cone') return ed <= a.len + e.r && (ed <= 40 || f / ed >= Math.cos(a.a));
    const s = clamp(f, 0, a.len); return Math.hypot(ex - Math.cos(ang) * s, ey - Math.sin(ang) * s) < a.w + e.r;
  });
  return o;
}
function useSkill(id, slot) {
  const m = me(); if (!m || G.over || G.paused) return;
  if (!id) { note(`No ${SLOT_N(slot).toLowerCase()} here yet. The skill shops by your fountain teach them.`); return; }
  if (!SK[id].cd) return;
  const no = cantCast(m, id); if (no) { if (targ) setTarg(null); if (CASTNO[no]) note(CASTNO[no]); return; }
  if (AIM[id]) { setTarg('cast:' + id); return; }   // first the aim, then a click casts it
  if (targ) setTarg(null);
  const a = aimPoint(m);
  send({t: 'cast', s: id, x: a.x, y: a.y});
}

/* ----- tooltips ----- */
const skillMeta = (s, id, cd) => `${s.cd ? `<span class="mana">${s.mp} mana</span><span>${N1(cd)}s cooldown</span><span>${AIM[id] ? {unit: 'Aim at an enemy', spot: 'Aim at a spot', line: 'Aim in a direction', cone: 'Aim in a direction'}[AIM[id].k] : 'Instant'}</span>` : '<span>Passive</span>'}`;
function skillTip(m, id, key) {
  const s = SK[id], t = tierOf(m, id), max = MAXL(id), kind = SKK(id), pts = PTS(id);
  let h = `<div class="tt">${esc(s.n)}${key ? ` (<span class="gold">${key}</span>)` : ''}${t && max > 1 ? ` <span class="gold">[Level ${t} of ${max}]</span>` : ''}</div>`;
  h += `<div class="meta">${skillMeta(s, id, s.cd * (m.cdr || 1))}${kind !== 'skill' ? `<span style="color:#e6c2ff">${kind === 'ult' ? 'Ultimate' : 'Special'}</span>` : ''}${s.ro ? '<span>Ranged heroes only</span>' : s.mo ? '<span>Melee heroes only</span>' : ''}</div>`;
  h += `<p>${esc(s.d(Math.max(1, t)))}</p>`;
  if (s.ex) h += tDim(`Can't be combined with ${esc(SK[s.ex].n)}.`);
  if (t < max) {
    if (t) h += `<p class="nx">Next level: ${esc(s.d(t + 1))}</p>`;
    const r = canLearn(m, id);
    h += r ? `<p class="req">${esc(r)}</p>` : `<p class="nx">${TEACH[sel] ? 'Click' : 'Go to its skill shop'} to learn${max > 1 ? ` level ${t + 1}` : ' it'} for ${pts} skill points. You have ${m.ap}.</p>`;
  }
  if (t && TEACH[sel]) h += tDim(`Right-click to forget it for ${refundOf(m, id)} skill points.`);
  return h;
}
const emptySlot = (i, key) => `<div class="tt">${SLOT_N(i)}${key ? ` (<span class="gold">${key}</span>)` : ''}</div><p>Empty. ${i === SLOTS ? 'The Elder Stone by your fountain teaches ultimates from minute 12, for 8 skill points a level.' : i > SLOTS ? 'The Elder Stone by your fountain teaches special skills from minute 8, for 5 skill points.' : 'The Hall of Arms, the Spellwright\'s Tower and the Warden\'s Shrine by your fountain teach skills, for 2 skill points a level.'}</p>`;
function buyTip(g, key) {
  const m = me(); if (!m) return '';
  const [t, id] = g.split(':'), gold = `<span><img src="${IC('gold')}" alt="">`, hk = key ? ` (<span class="gold">${key}</span>)` : '';
  const away = shopOpen(m) ? '' : `<p class="req">${sel === 'merch' ? 'Walk up to the merchant\'s cart to buy.' : neutI(sel) >= 0 ? 'Walk your hero up to this shop to buy.' : isBkSel() ? `Your hero must stand near a ${BK_DEF[bkKind()].n} or at the fountain to recruit.` : 'Your hero must be at your base to buy.'}</p>`;
  if (t === 's') return skillTip(m, id, key);
  if (t === 'p') return `<div class="tt">Skill point${hk}</div><div class="meta">${gold}${POINT_COST}</span></div><p>One more skill point for your hero. You also get 2 with every level and 1 for every enemy hero you kill.</p>${away}`;
  if (t === 'u') { const R = UT[id], lanes = [0, 1, 2].filter(l => G.ents.some(e => e.kind === 'barracks' && e.team === myT() && e.lane === l && e.bk === R.b && !e.dead)).length; return `<div class="tt">Recruit ${R.n}${hk}</div><div class="meta">${gold}${unitCost(m, id)}</span><span>${G.counts[myT()][id]} of 10 per lane</span><span>${lanes} of 3 lanes</span></div><p>${R.d}</p><p class="gold">${SP_TXT[R.sp] || ''}</p><p class="ty">${atkLine(R.atk)}</p><p class="ty">${defLine(R.def)}</p><p style="color:var(--dim)">${TIER_TXT[R.tier]}. Health ${R.hp}, damage ${R.dmg}, armour ${R.ar}, range ${R.rng}. Soldiers are level ${creepLvl(G.wave + 1)} now and gain a level every 8 waves.</p>${away}`; }
  if (t === 'a') return `<div class="tt">${ARMORY[id].n}${hk} <span class="gold">[Rank ${G.arm[myT()][id]} of 10]</span></div><div class="meta">${gold}${armCost(m, id)}</span></div><p>${ARMORY[id].d}</p>${away}`;
  if (t === 'i') return `<div class="tt">${ITEMS[id].n}${hk}</div><div class="meta">${gold}${ITEMS[id].cost}</span><span>${ITEMS[id].use ? 'Consumable' : 'Item'}</span></div><p>${ITEMS[id].d}</p>${away}`;
  const s = SK[id]; return `<div class="tt">${esc(s.n)}${hk}</div><div class="meta">${gold}${s.cost}</span><span>${s.k === 'tome' ? 'Tome' : 'Relic'}</span></div><p>${esc(s.d())}</p>${m.relic && s.k === 'relic' && m.relic !== id ? `<p class="req">Replaces your ${esc(SK[m.relic].n)}.</p>` : ''}${away}`;
}
function cmdTip(b) {
  const c = b._c, m = me(); if (!c || !m) return '';
  if (c.slot !== undefined) { const i = c.slot, id = slotSkill(m, i); return id ? skillTip(m, id, c.key) : emptySlot(i, c.key); }
  if (c.buy) return buyTip(c.buy, c.key);
  if (c.relic) return m.relic ? `<div class="tt">${esc(SK[m.relic].n)}</div><p>${esc(SK[m.relic].d())}</p>` : `<div class="tt">Relic slot</div><p>Empty. Relics are sold by the wandering merchant: click its cart (violet on the minimap).</p>`;
  return `<div class="tt">${c.n} (<span class="gold">${c.key}</span>)</div><p>${c.d}</p>`;
}
function invTip(i) {
  const m = me(), it = m && m.items[i]; if (!it) return `<div class="tt">Empty slot (<span class="gold">${i + 1}</span>)</div><p>The Curio Shop and the Lodge in your base sell items. The best ones are sold in the woods between the lanes: teal diamonds on the minimap.</p>`;
  const d = ITEMS[it.id];
  return `<div class="tt">${d.n}${d.use ? ` (<span class="gold">${i + 1}</span>)` : ''}${d.stack ? ` <span class="gold">[${it.c}]</span>` : ''}</div><p>${d.d}</p><p style="color:var(--dim)">Right-click to sell for ${Math.floor(d.cost * 0.5) * (it.c || 1)} gold at your base or a shop between the lanes.</p>`;
}
/* ----- tooltips for the numbers in the interface: elements marked data-tip="name" ----- */
const N1 = v => String(Math.round(v * 10) / 10), N2 = v => String(Math.round(v * 100) / 100);
const tHead = (t, v) => `<div class="tt">${t}${v !== undefined && v !== '' ? ` <span class="gold">${v}</span>` : ''}</div>`;
const tRows = rows => rows.filter(Boolean).map(([k, v]) => `<div class="ln"><span>${k}</span><b>${v}</b></div>`).join('');
const tDim = t => `<p class="dm">${t}</p>`;
const learnedLines = (m, ids) => ids.filter(id => lvlOf(m, id)).map(id => `<p class="nx">${esc(SK[id].n)}: ${esc(SK[id].d(lvlOf(m, id)))}</p>`).join('');
const pct = v => Math.round(v * 100) + '%';
const typeImg = id => `<img class="ti" alt="" src="${IC(id)}">`;
// "150% to medium, 70% to fortified": only what differs from the full damage
const atkLine = a => { const t = TYPES[a], x = ARMT.filter(k => t[k] !== 1).sort((p, q) => t[q] - t[p]); return `${typeImg('atk_' + a)}<span>${ATKT_N[a]} attack: ${x.length ? x.map(k => `${pct(t[k])} to ${ARMT_N[k].toLowerCase()}`).join(', ') : 'full damage to everything'}.</span>`; };
const defLine = d => { const x = Object.keys(TYPES).filter(a => TYPES[a][d] !== 1).sort((p, q) => TYPES[q][d] - TYPES[p][d]); return `${typeImg('arm_' + d)}<span>${ARMT_N[d]}${d === 'none' ? '' : ' armour'}: takes ${x.length ? x.map(a => `${pct(TYPES[a][d])} from ${ATKT_N[a].toLowerCase()}`).join(', ') : 'full damage from everything'}.</span>`; };
const typeLines = e => { const [a, d] = typesOf(e); return (e.kind === 'barracks' ? '' : `<p class="ty">${atkLine(a)}</p>`) + `<p class="ty">${defLine(d)}</p>`; };
function attrTip(m, k) {
  const d = hdef(m), i = ['str', 'agi', 'int'].indexOf(k), v = m[k], b = m.abon ? m.abon[i] : 0;
  const gives = k === 'str' ? [['Health', '+' + PER.hp * v], ['Health regeneration', N1(PER.hreg * v) + ' per second']]
    : k === 'agi' ? [['Armour', '+' + N1(PER.ar * v)], ['Attack speed', '+' + Math.round(100 * PER.as * v) + '%']]
    : [['Mana', '+' + PER.mp * v], ['Mana regeneration', N1(PER.mreg * v) + ' per second']];
  if (d.pri === k) gives.push(['Damage', '+' + v]);
  return tHead(ATTR[k], v) + (d.pri === k ? `<p class="gold">${esc(d.name)}'s main attribute: each point also adds 1 damage.</p>` : '') + `<p>${ATTR_D[k]}</p>`
    + tRows([['Start', d.at[i]], ['Per level', '+' + d.gr[i]], b && ['From items', '+' + b], ...gives]);
}
const castleTip = t => { const c = G.ents.find(e => e.kind === 'castle' && e.team === t); return tHead(`${FACTIONS[t].name} castle`, c ? Math.round(100 * Math.max(0, c.hp) / c.mhp) + '%' : '') + tRows([c && ['Health', `${Math.max(0, Math.ceil(c.hp))} / ${Math.round(c.mhp)}`], ['Homeward Wind', G.wind && G.wind[t] ? 'blowing' : 'still']]) + '<p>Homeward Wind: heroes travel 80% faster near their own castle, as long as no enemy is close to it.</p>'
  + `<p>${t === myT() ? 'Your castle. If it falls, you lose the battle.' : 'The enemy castle. Destroy it to win.'}</p>`; };
// damage and armour of a selected unit or building (your own hero has fuller ones)
const entDmgTip = e => { const a = dmgOf(e); return tHead('Damage', Math.round(a)) + `<p class="ty">${atkLine(typesOf(e)[0])}</p>` + tRows([['Attacks every', atkTime(e).toFixed(2) + 's'], ['Damage per second', Math.round(a / atkTime(e))], e.rng && ['Attack range', Math.round(e.rng)], kinOf(e) && ['Of that from Kinship', '+5%'], e.auraDmg && ['Of that from auras', `+${Math.round(e.auraDmg * 100)}%`], e.witherT > G.t && ['Withered', '-30%']]); };
const entArmTip = e => { const a = armorOf(e); return tHead('Armour', N1(a)) + `<p class="ty">${defLine(typesOf(e)[1])}</p><p>${a >= 0 ? `Armour points take off <b>another ${Math.round(100 * 0.06 * a / (1 + 0.06 * a))}%</b> of all damage.` : 'Below zero: it takes 20% more damage.'}</p>` + tRows([e.auraAr && ['Of that from allies', '+' + N1(e.auraAr)]]); };
const TIPS = {
  dmg(m) {
    if (sel === 'ent') { const e = get(selEnt); return e ? entDmgTip(e) : ''; }
    const d = hdef(m), a = dmgOf(m), it = m.idmg || 0;
    return tHead('Damage', `${Math.round(a * 0.9)} - ${Math.round(a * 1.1)}`) + `<p>What one normal attack deals, before the target's armour.</p>`
      + tRows([[`Hero and ${ATTR[d.pri].toLowerCase()}`, Math.round(m.bdmg - it)], it && ['Items', '+' + Math.round(it)], m.auraDmg && ['Ally aura', `+${Math.round(m.auraDmg * 100)}%`], m.titT > G.t && [SK.titan.n, `+${20 + 15 * m.titL}%`], m.stoT > G.t && ['Strength of the Stones', '+15%'], m.elxT > G.t && ['Elixir of Wrath', '+25%'], m.witherT > G.t && ['Withered', '-30%'],
        ['Attacks every', atkTime(m).toFixed(2) + 's'], ['Damage per second', Math.round(a / atkTime(m))], ['Against buildings', pct(TYPES.hero.fort * (d.innate === 'tinker' ? 1.35 : 1) * (tierOf(m, 'wallbreak') ? 1.6 : 1))]])
      + `<p class="ty">${atkLine('hero')}</p>`
      + learnedLines(m, ['keen', 'heavy', 'leech', 'hew', 'brand', 'split']);
  },
  arm(m) {
    if (sel === 'ent') { const e = get(selEnt); return e ? entArmTip(e) : ''; }
    const a = armorOf(m), it = m.iar || 0, au = m.auraAr || 0, st = stoneAr(m);
    return tHead('Armour', N1(a)) + `<p class="ty">${defLine('hero')}</p><p>${a >= 0 ? `Your armour points take off <b>another ${Math.round(100 * 0.06 * a / (1 + 0.06 * a))}%</b> of all damage.` : 'Below zero: you take 20% more damage.'}</p>`
      + tRows([['Hero and agility', N1(m.ar0 - it - st)], st && [SK.stone.n, '+' + N1(st)], it && ['Items', '+' + N1(it)], m.titT > G.t && [SK.titan.n, '+' + (3 + 3 * m.titL)], m.elxT > G.t && ['Elixir of Wrath', '+4'], m.shT > G.t && m.shA > 0 && ['Shell left', Math.round(m.shA)], au && ['Ally aura', '+' + N1(au)]]) + (m.innate === 'wall' ? '<p class="nx">Stone Wall takes off another 15% after armour.</p>' : '') + learnedLines(m, ['thorn']);
  },
  inn(m) { const [n, t] = hdef(m).idesc.split(': '); return tHead(esc(n)) + '<div class="meta"><span>Innate</span><span>Always active</span></div>' + `<p>${esc(t[0].toUpperCase() + t.slice(1))}</p>`
    + (m.innate === 'hymn' ? tRows([['At your level', `${6 + m.lvl} health per second`]]) : '') + (m.innate === 'kin' ? '<p class="nx">Your own attack stays the same. Click one of your summons: its bonus is shown in green.</p>' : '') + tDim(`Only ${esc(hdef(m).name)} has this. It needs no skill points.`); },
  str: m => attrTip(m, 'str'), agi: m => attrTip(m, 'agi'), int: m => attrTip(m, 'int'),
  more(m) { if (sel === 'ent') return TIPS.who(m); const d = hdef(m); return tHead('Attack and movement') + tRows([['Main attribute', ATTR[d.pri]], ['Attack range', `${m.rng} (${d.ranged ? 'ranged' : 'melee'})`], ['Movement speed', Math.round(runSpeed(m)) + (windy(m) ? ' (Homeward Wind)' : '')], ['Attacks every', atkTime(m).toFixed(2) + 's'], m.spAmp && ['Skill damage', `+${Math.round(m.spAmp * 100)}%`], m.cdr < 1 && ['Skills recharge', `${Math.round((1 - m.cdr) * 100)}% faster`]])
    + '<p>Agility makes you attack faster.</p>' + learnedLines(m, ['fleet', 'giant', 'echo', 'wallbreak']) + (m.relic ? `<p class="nx">${esc(SK[m.relic].n)}: ${esc(SK[m.relic].d())}</p>` : ''); },
  xp(m) { const n = xpNeed(m.lvl), mx = m.lvl >= 20; return tHead('Experience', `[Level ${m.lvl}]`) + (mx ? '<p>You have reached the highest level.</p>' : tRows([['Now', `${Math.floor(m.xp)} / ${n}`], ['To the next level', Math.ceil(n - m.xp)]]))
    + `<p>Earned whenever an enemy dies within ${XP_R} of you, shared equally between the allied heroes there. Each level raises your attributes and gives 2 skill points.</p>`; },
  who(m) {
    if (sel === 'ent') { const e = get(selEnt); if (!e) return '';
      if (e.kind === 'hero') { const d = hdef(e); return tHead(esc(e.name), `[Level ${e.lvl}]`) + `<p>${esc(d.race)} ${ROLE_ONE[d.role]}. ${ATTR[d.pri]} hero.</p><p class="nx">${esc(d.idesc)}</p>${typeLines(e)}`; }
      if (e.kind === 'creep' && UT[e.ut]) return tHead(UT[e.ut].n) + `<p>${UT[e.ut].d}</p>${SP_TXT[UT[e.ut].sp] ? `<p class="nx">${SP_TXT[UT[e.ut].sp]}</p>` : ''}${typeLines(e)}` + (e.team !== myT() && e.bty ? tRows([['Gold for the last hit', `${Math.round(e.bty * 0.8)} - ${Math.round(e.bty * 1.2)}`]]) : '');
      if (e.kind === 'wild') return tHead(WT[e.ut].n) + `<p>${WT[e.ut].d}</p><p class="nx">Lives in the woods and sleeps until it is hurt. Follows an attacker a short way, then goes home and heals. Whoever clears a camp gets 15% of their health and mana back. The camp fills again ${CAMP_EVERY} seconds after it was cleared.</p>${typeLines(e)}` + tRows([['Gold for the last hit', `${Math.round(e.bty * 0.8)} - ${Math.round(e.bty * 1.2)}`]]);
      if (e.kind === 'tower') return tHead(entName(e)) + `<p>Shoots at enemies in range, and turns on heroes who attack an allied hero near it. Destroying it gives every hero on the other side 150 gold.</p>${typeLines(e)}`;
      if (e.kind === 'barracks') return tHead(entName(e)) + `<p>${BK_DEF[e.bk].d} While it stands, its soldiers march down this lane. Destroying it gives every hero on the other side 100 gold.</p>${typeLines(e)}`;
      return e.kind === 'castle' ? castleTip(e.team) + typeLines(e) : tHead(entName(e)) + '<p>Summoned by a hero. It attacks what its hero attacks, defends its hero, and fades after a while.</p>' + typeLines(e); }
    if (sel !== 'hero') return tHead($('hname').textContent) + `<p>${sel === 'merch' ? 'Sells relics and tomes, and moves to another spot every 90 seconds.' : isBkSel() ? BK_DEF[bkKind()].d : shopDef(sel).d}</p>` + tDim('Esc goes back to your hero.');
    const d = hdef(m); return tHead(`${esc(d.name)} ${esc(d.title)}`, `[Level ${m.lvl}]`) + `<p>${esc(d.race)} ${ROLE_ONE[d.role]}. ${ATTR[d.pri]} hero.</p>` + tDim('Highest level: 20.');
  },
  port: m => sel === 'hero' ? TIPS.who(m) : TIPS.who(m) + tDim('Click to look there, hold to follow it.' + (sel === 'ent' ? ' F1 goes back to your hero.' : '')),
  hero: m => tHead(esc(hdef(m).name), 'F1') + tRows([['Health', `${Math.max(0, Math.ceil(m.hp))} / ${Math.round(m.mhp)}`], ['Mana', `${Math.floor(m.mp)} / ${Math.round(m.mmp)}`]]) + `<p>Click to select your hero.${m.ap > 1 ? ` You have ${m.ap} skill points to spend at the skill shops by your fountain.` : ''}</p>`,
  hp(m) { if (sel !== 'hero') { const k = sel === 'ent' && get(selEnt), b = k && kinOf(k) ? Math.round(k.mhp - k.mhp / 1.1) : 0; return tHead('Health') + '<p>Health of what you have selected.</p>' + (b ? tRows([['Of that from Kinship', '+' + b]]) : ''); }
    return tHead('Health', `${Math.max(0, Math.ceil(m.hp))} / ${Math.round(m.mhp)}`) + tRows([['Regeneration', `${N1(m.hreg + (m.ireg || 0))} per second`], m.auraReg && ['Ally aura', `+${N1(m.auraReg)} per second`], m.shT > G.t && m.shA > 0 && ['Shell left', Math.round(m.shA)]])
      + `<p>Strength raises both. Your fountain heals you quickly.</p>` + tDim(`If you die now, you return after ${Math.round(6 + m.lvl * 1.5)}s and lose up to ${15 * m.lvl} gold.`); },
  mp(m) { if (sel !== 'hero') return tHead('Mana') + '<p>Mana of what you have selected.</p>';
    return tHead('Mana', `${Math.floor(m.mp)} / ${Math.round(m.mmp)}`) + tRows([['Regeneration', `${N1(m.mreg + (m.imreg || 0))} per second`], m.auraMp && ['Ally aura', `+${N1(m.auraMp)} per second`]]) + '<p>Spent on skills. Intelligence raises both. Your fountain refills it quickly.</p>'; },
  gold: m => tHead('Gold', Math.floor(m.gold)) + '<p>Buys soldiers, army upgrades, items and relics. Click a building in your base to spend it. The best items are sold between the lanes.</p>' + tRows([['Last hit on a soldier', 'its bounty, 20 and up'], ['Soldier killed by your army', '+1'], ['Enemy tower destroyed', '+150'], ['Enemy barracks destroyed', '+100'], ['Enemy hero killed', '40 + 15 per level']]),
  ap: m => tHead('Skill points', m.ap) + '<p>Spend them at the skill shops by your fountain, on new skills or on higher levels of the ones you know.</p>' + tRows([['Each hero level', '+2'], ['Each enemy hero you kill', '+1'], ['At a skill shop', `${POINT_COST} gold each`], ['A skill level costs', 2], ['A special skill, from minute 8', 5], ['An ultimate level, from minute 12', 8]]),
  kda: m => tHead('Kills / deaths / assists') + tRows([['Enemy heroes killed', m.kills], ['Deaths', m.deaths], ['Assists', m.assists || 0], ['Soldiers killed', m.ck]]) + '<p>You get an assist when you hurt a hero in the 10 seconds before it dies. Hold Tab for the scoreboard.</p>',
  tod: () => tHead('Time of day', $('todt').textContent) + `<p>${isNight(G.t) ? 'Night: everyone sees less far until 6:00.' : 'Day: night falls at 18:00, and everyone sees less far then.'}</p>` + tRows([['Hero sight by day', SIGHT.hero[0]], ['Hero sight by night', SIGHT.hero[1]]]),
  clock: () => tHead('Game time', mmss(G.t)) + '<p>How long this battle has lasted.</p>',
  wave: () => tHead('Wave', G.wave) + tRows([['Next wave in', mmss(Math.ceil(G.waveT))]]) + `<p>Every ${WAVE_EVERY} seconds both sides send their soldiers down all three lanes. Recruit more at your barracks and they join every wave.</p>`,
  castle0: () => castleTip(0), castle1: () => castleTip(1),
  map: () => tHead('Minimap') + '<p>Click to send your hero there.</p>' + tRows([['White dot', 'your hero'], ['Yellow', 'Sunward Crown'], ['Red', 'Thornmarch'], ['Violet dot', 'wandering merchant'], ['Teal diamonds', 'shops with the best items'], ['White outline', 'what you see now']]),
  quests: () => tHead('Quests', 'F9') + '<p>What to do to win, and the controls.</p>', menu: () => tHead('Menu', 'F10') + `<p>${NET ? 'Pause, sound and leaving the game.' : 'Pauses the battle. P does the same.'}</p>`,
  allies: () => tHead('Allies', 'F11') + '<p>The heroes fighting on your side.</p>', log: () => tHead('Message log', 'F12') + '<p>Everything that was announced so far.</p>',
};
// for the hero screen and the tables: elements marked data-why="kind:what". They work before a game has begun and open next to what they explain
// a skill's text with the numbers that grow written as "from–to"
function grows(d, max) {
  const cut = l => esc(d(l).replace(/^(Ultimate|Special)(, passive)?\. /, '')).split(/(\d+(?:\.\d+)?)/), a = cut(1), b = cut(max);
  return a.map((x, i) => i % 2 && a.length === b.length && +x !== +b[i] ? `<b class="gold">${+x}–${+b[i]}</b>` : x).join('');
}
const WHY = {
  sk: id => {
    const s = SK[id], ult = s.k === 'ult', max = MAXL(id), shop = SHOP_DEF[taughtAt(id)];
    return `<div class="tt">${esc(s.n)}</div><div class="meta">${ult ? '<span style="color:#e6c2ff">Ultimate</span>' : ''}${skillMeta(s, id, s.cd)}${s.ro ? '<span>Ranged heroes only</span>' : s.mo ? '<span>Melee heroes only</span>' : ''}</div><p>${grows(s.d, max)}</p>${max > 1 ? tDim(`<span class="gold">Gold</span>: from level 1 to level ${max}.`) : ''}${tDim(`Learn it at the ${esc(shop.n)}${OPENS(id) ? ` from minute ${OPENS(id) / 60}` : ''}, ${PTS(id)} skill points a level.`)}`;
  },
  it: id => `<div class="tt">${esc(ITEMS[id].n)}</div><p>${esc(ITEMS[id].d)}</p>`,
  role: r => `<div class="tt">${r}</div><p>Heroes who ${ROLE_DESC[r]}.</p>`,
  say: t => `<p>${esc(t)}</p>`,
};
const whyOf = el => { const [, k, v] = /^(\w+):(.*)$/.exec(el.dataset.why); return WHY[k](v); };
function showTip(html) {  if (TOUCH && html) html = html.replace(/ \(<span class="gold">\w{1,3}<\/span>\)/, '');   // no keys to press there
 const t = $('tip'); if (!html) { t.hidden = true; return; } t.innerHTML = tapped(html); t.classList.remove('act'); t.hidden = false; }
function tipOf(el) {
  if (el.dataset.why) return whyOf(el);
  if (el.classList.contains('cbtn')) return cmdTip(el);
  if (el.dataset.inv) return invTip(+el.dataset.inv);
  if (el.dataset.st) return statusTip(el.dataset.st);
  if (el.dataset.tip) return TIPS[el.dataset.tip](me());
  return '';
}
for (const ev of ['pointerover', 'focusin']) document.addEventListener(ev, e => {
  if (TOUCH) return;   // there a long press explains things
  const el = e.target.closest && e.target.closest('.cbtn,[data-inv],[data-tip],[data-st],[data-why]');
  tipFor = el || null; showTip(el && (me() || el.dataset.why) ? tipOf(el) : ''); placeTip(el);
});
// next to what it explains for things in the top bar; otherwise in the usual corner above the command card
function placeTip(el) {
  const t = $('tip'), near = !!(el && el.dataset.why); t.classList.toggle('near', near);
  if (near) {   // above it, or below where there is no room
    t.classList.remove('up'); const b = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight;
    const put = (k, v) => t.style.setProperty(k, v + 'px', 'important');   // stronger than the fixed place it has on phones
    put('left', clamp(b.left, 8, Math.max(8, innerWidth - w - 8))); put('top', b.top - h - 10 >= 6 ? b.top - h - 10 : Math.max(6, Math.min(b.bottom + 10, innerHeight - h - 6))); return;
  }
  const up = el && el.dataset.tip && el.closest('#top,#heroBtn'); t.classList.toggle('up', !!up);
  if (!up) { t.style.left = t.style.top = ''; return; }
  const b = el.getBoundingClientRect(), side = el.id === 'heroBtn';
  t.style.left = (side ? b.right + 10 : clamp(b.left + b.width / 2 - 165, 10, innerWidth - 352)) + 'px'; t.style.top = (side ? b.top : Math.max(b.bottom, 40) + 10) + 'px';
}
const refreshTip = () => {
  // a table that was drawn anew has new cells: go on with the one under the mouse
  if (tipFor && tipFor.dataset.why && !tipFor.getClientRects().length) { tipFor = TOUCH ? null : [...document.querySelectorAll('[data-why]:hover')].pop() || null; if (!tipFor) { showTip(''); return; } showTip(whyOf(tipFor)); placeTip(tipFor); return; }
  if (tipFor && document.contains(tipFor)) { showTip(tipOf(tipFor)); if (TOUCH) tipActs(tipFor); } else if (tipFor) { tipFor = null; showTip(''); }
};

/* ----- learning skills ----- */
function learned(id, r) {
  const m = me(); if (!m) return;
  if (r) note(r); else { R3.sfx('level'); bark('learn'); }
  updateCmd(); refreshTip();
}
const PANELS = ['quests', 'allies', 'logp'];
const anyPanel = () => PANELS.some(id => !$(id).hidden);
function closePanels() { for (const id of PANELS) $(id).hidden = true; tipFor = null; showTip(''); }
function togglePanel(id) { const open = $(id).hidden; closePanels(); if (open) { $(id).hidden = false; renderPanels(true); } }
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => closePanels());
$('questBtn').addEventListener('click', () => togglePanel('quests'));
$('howBtn').addEventListener('click', () => { closePanels(); togglePanel('quests'); $('howTo').scrollIntoView(); });   // over the pause menu, straight to the rules and controls
$('allyBtn').addEventListener('click', () => togglePanel('allies'));
$('logBtn').addEventListener('click', () => togglePanel('logp'));
let panelSig = '';
function renderPanels(force) {
  if (!G) return;
  if (!$('quests').hidden) {
    const T = myT(), FN = FACTIONS[1 - T].short, foe = k => G.ents.filter(e => e.kind === k && e.team !== T), down = k => foe(k).filter(e => e.dead).length;
    const it = (ok, t) => `<li class="${ok ? 'done' : ''}">${t}</li>`;
    const html = `<h3>Main quest</h3><ul>${it(G.over && G.winT === T, `Destroy the ${FN} castle in the ${T ? 'west' : 'east'}.`)}${it(false, 'Keep your own castle standing.')}</ul>
      <h3>Optional</h3><ul>${it(down('tower') === 16, `Bring down the ${FN} towers (${down('tower')} of 16).`)}${it(down('barracks') === 12, `Destroy the ${FN} barracks (${down('barracks')} of 12). Each lane has four; every one destroyed stops its kind of soldier in that lane.`)}
      ${it(me().lvl >= 10, `Reach hero level 10 (now ${me().lvl}).`)}${T ? '' : it(G.counts[0].drake > 0, 'Recruit a Dawn Drake at a Kestrel Roost. It marches every 4th wave.')}</ul>
      <h3>Hints</h3><ul><li>Every 8 waves, soldiers on both sides gain a level.</li><li>At night (18:00 to 6:00) everyone sees less far. You only see what your side's units and buildings can see.</li><li>Your hero grows through Strength (health), Agility (armour, attack speed) and Intelligence (mana). The Wayfarer's Lodge sells charms that raise them.</li><li>Any hero can learn any five skills, one special skill from minute 8 and one ultimate from minute 12. The skill shops stand by your fountain.</li><li>Attack and armour types matter: piercing shots are good against light armour, normal attacks against medium, magic against heavy, and siege against buildings. Point at a soldier in a barracks, or click any unit and point at its line, to see its types.</li><li>The best items are sold in the woods between the lanes: teal diamonds on the minimap.</li></ul>`;
    if (force || html !== panelSig) { $('questBody').innerHTML = html; panelSig = html; }
  }
  if (!$('allies').hidden) {
    $('allyBody').innerHTML = G.ents.filter(e => e.kind === 'hero' && e.team === myT()).map(h => {
      const d = hdef(h);
      return `<div class="arow"><img class="p" alt="" src="${imgs.hero[h.hid] || ''}"><div><b>${esc(h.name)}</b> <span class="s">${d.title}</span><div class="s">Level ${h.lvl} ${ATTR[d.pri]} hero · ${['top', 'middle', 'bottom'][h.lane]} lane${h.id === G.me ? ' · you' : ''}</div><div class="s">${h.dead ? `<span style="color:#ff9a9a">Fallen, returns in ${Math.ceil(h.respawn - G.t)}s</span>` : `${h.kills} kills · ${h.deaths} deaths · ${h.assists || 0} assists · ${Math.floor(h.gold)} gold`}</div></div>
        <div class="bars"><i><em style="width:${(100 * h.hp / h.mhp).toFixed(0)}%"></em></i><i class="m"><em style="width:${(100 * h.mp / h.mmp).toFixed(0)}%"></em></i></div>
        <div class="its">${h.items.map(x => x ? `<img alt="${esc(ITEMS[x.id].n)}" data-why="it:${x.id}" src="${IC(x.id)}">` : '<span></span>').join('')}</div></div>`;
    }).join('');
  }
  if (!$('logp').hidden) {
    const html = G.log.map(l => `<div style="color:${LOGC[l.cls] || '#fff'}"><span class="t">${mmss(l.t)}</span>${esc(l.text)}</div>`).join('');
    const b = $('logBody'); if (force || b._h !== html) { const atEnd = b.scrollTop + b.clientHeight >= b.scrollHeight - 8; b.innerHTML = html; b._h = html; if (atEnd || force) b.scrollTop = b.scrollHeight; }
  }
}

/* ----- the status row: auras and effects at work on whatever is selected ----- */
const AURA_R = 540;
// [{k: key, ic: icon, n: name, good: 1 or 0, t: seconds left or undefined, d: html, off: 1 if a stronger one hides it}]
function statusOf(e) {
  if (!e || e.dead || isBld(e) || e.kind === 'npc') return [];
  const out = [], hero = e.kind === 'hero', left = T => T > G.t ? T - G.t : 0, F = FOUNT[e.team];
  const put = (k, ic, n, good, d, t, off) => out.push({k, ic, n, good, d, t, off});
  // auras: of each kind (damage, armour, healing) only the strongest counts
  const au = {}, add = (k, kind, v, src, x) => { const o = au[k]; if (!o || v > o.v) au[k] = {k, kind, v, src, x}; };
  for (const h of G.ents) {
    if (h.dead || h.team !== e.team) continue;
    if (h.aura && e.kind === 'creep' && dist(h, e) < AURA_R) add('drums', 'dmg', h.aura, h);
    if (h.kind !== 'hero' || dist(h, e) > AURA_R) continue;
    for (const s of h.skills) {
      if (s.id === 'horn') add('horn', 'dmg', 0.05 + 0.03 * s.l, h);
      if (s.id === 'bulw') add('bulw', 'ar', 1 + 0.5 * s.l, h);
      if (s.id === 'glow') add('glow', 'reg', 2 + 1.5 * s.l, h);
      if (s.id === 'clear' && hero) add('clear', 'mp', 0.6 + 0.35 * s.l, h);
      if (s.id === 'march') add('march', 'ms', 0.03 + 0.015 * s.l, h, 0.04 + 0.02 * s.l);
    }
    if (h.innate === 'bark') add('bark', 'ar', 3, h);
    if (h.innate === 'hymn') add('hymn', 'reg', 6 + h.lvl, h);
  }
  const top = {}; for (const a of Object.values(au)) if (!top[a.kind] || a.v > top[a.kind].v) top[a.kind] = a;
  const what = {dmg: a => `+${Math.round(a.v * 100)}% attack damage.`, ar: a => `+${N1(a.v)} armour.`, reg: a => `Regenerates ${N1(a.v)} health per second.`, mp: a => `Regenerates ${N1(a.v)} extra mana per second.`, ms: a => `Moves ${N1(a.v * 100)}% faster and attacks ${Math.round(a.x * 100)}% faster.`};
  for (const a of Object.values(au)) {
    const inn = a.k === 'bark' || a.k === 'hymn', off = top[a.kind] !== a;
    const from = a.src.id === G.me ? 'your hero' : !seen(a.src) ? 'someone out of sight' : a.src.kind === 'hero' ? esc(a.src.name) : `a ${entName(a.src)}`;
    put(a.k, a.k === 'drums' ? 'drums' : inn ? INNATE_ICON[a.k] : a.k, a.k === 'drums' ? 'War Drums' : inn ? esc(hdef(a.src).idesc.split(': ')[0]) : SK[a.k].n, 1,
      `<div class="meta"><span>Aura</span><span>From ${from}</span></div><p>${what[a.kind](a)}</p>` + (off ? tDim('A stronger aura of the same kind is at work, so this one adds nothing right now.') : tDim(`Works within ${AURA_R} of its source.`)), undefined, off);
  }
  { const o = kinOf(e); if (o) put('kin', INNATE_ICON.kin, 'Kinship', 1, `<p>10% more health and 5% more damage, because ${o.id === G.me ? 'your hero' : esc(o.name)} summoned it.</p>`); }
  if (e.sp === 'phalanx') {
    const n = Math.min(3, G.ents.filter(o => o !== e && !o.dead && o.sp === 'phalanx' && o.team === e.team && Math.abs(o.x - e.x) < 120 && Math.abs(o.y - e.y) < 120).length);
    if (n) put('phalanx', 'phalanx', 'Phalanx', 1, `<p>+${n} armour from the Pikemen standing beside it.</p>`);
  }
  if (hero) {
    if (windy(e)) put('wind', 'wind', 'Homeward Wind', 1, '<p>Travels 80% faster near its own castle, as long as no enemy is close to it.</p>');
    if (dist(e, F) < 360) put('fount', 'fount', 'Fountain', 1, '<p>Restores 20% of health and mana every second.</p>');
    if (e.innate === 'stand' && e.hp < e.mhp * 0.35) put('stand', INNATE_ICON.stand, esc(hdef(e).idesc.split(': ')[0]), 1, '<p>Below 35% health: regenerates 2.5% of its health every second.</p>');
    if (left(e.titT)) put('titan', 'titan', SK.titan.n, 1, `<p>+${20 + 15 * e.titL}% damage, +${3 + 3 * e.titL} armour and 30% less damage from skills.</p>`, left(e.titT));
    if (left(e.stoT)) put('stones', 'stones', 'Strength of the Stones', 1, `<p>+15% attack damage and ${6 + e.lvl} health per second, from a Cairn Walker.</p>`, left(e.stoT));
    if (left(e.furT)) put('fury', 'fury', SK.fury.n, 1, `<p>Attacks ${20 + 6 * e.furL}% faster and moves 10% faster.</p>`, left(e.furT));
    if (left(e.veilT)) put('veil', 'veil', SK.veil.n, 1, '<p>Enemies cannot see it, and it moves 25% faster. Attacking or casting ends this.</p>', left(e.veilT));
    if (left(e.elxT)) put('elixir', 'elixir', 'Elixir of Wrath', 1, '<p>+25% attack damage and +4 armour.</p>', left(e.elxT));
    if (left(e.hasT)) put('haste', 'haste', ITEMS.haste.n, 1, '<p>Moves 35% faster.</p>', left(e.hasT));
    if (e.recall > G.t) put('recall', 'recall', 'Recalling', 1, '<p>Returns to its fountain. Moving or taking damage cancels it.</p>', left(e.recall));
  }
  if (left(e.shT) && e.shA > 0) put('ward', 'ward', SK.ward.n, 1, `<p>Soaks up another ${Math.ceil(e.shA)} damage.</p>`, left(e.shT));
  if (e.stunT > 0) put('stun', 'stun', 'Stunned', 0, '<p>Cannot move, attack or cast.</p>', e.stunT);
  if (left(e.rootT)) put('root', 'roots', 'Rooted', 0, '<p>Cannot walk. Attacking and casting still work.</p>', left(e.rootT));
  if (left(e.silT)) put('hush', 'hush', 'Silenced', 0, '<p>Cannot cast skills.</p>', left(e.silT));
  if (e.slowT > 0 && e.slowA > 0) put('slow', 'slow', 'Slowed', 0, `<p>Moves ${Math.round(e.slowA * 100)}% slower.</p>`, e.slowT);
  if (left(e.poisT)) put('pois', e.poisS ? 'brand' : 'poison', e.poisS ? 'Burning' : 'Burning Sap', 0, `<p>Takes ${Math.round(e.poisD)} damage per second, before armour.</p>`, left(e.poisT));
  if (left(e.witherT)) put('wither', 'wither', 'Withered', 0, '<p>Deals 30% less attack damage.</p>', left(e.witherT));
  return out;
}
let stNow = [];
function statusRow(e) {
  const box = $('status'); stNow = statusOf(e);
  // the pictures are kept from one update to the next, so the tooltip under the mouse stays open
  const old = new Map([...box.children].map(c => [c.dataset.st, c]));
  stNow.forEach((s, i) => {
    let el = old.get(s.k); old.delete(s.k);
    if (!el) { el = document.createElement('div'); el.dataset.st = s.k; el.tabIndex = 0; el.innerHTML = '<img alt=""><b></b>'; }
    const c = 'se ' + (s.good ? 'good' : 'bad') + (s.off ? ' off' : ''); if (el.className !== c) el.className = c;
    if (el._ic !== s.ic) { el._ic = s.ic; el.firstChild.src = IC(s.ic); }
    const t = s.t === undefined ? '' : String(Math.ceil(s.t)); if (el.lastChild.textContent !== t) el.lastChild.textContent = t;
    if (el._n !== s.n) { el._n = s.n; el.setAttribute('aria-label', s.n); }
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
  });
  for (const el of old.values()) el.remove();
}
function statusTip(k) {
  const s = stNow.find(x => x.k === k); if (!s) return '';
  return tHead(s.n, s.t === undefined ? '' : `${s.t < 10 ? s.t.toFixed(1) : Math.ceil(s.t)}s left`) + s.d;
}

/* ----- HUD ----- */
const hpCol = f => f > 0.6 ? '#4fe04f' : f > 0.3 ? '#f2e14e' : '#ff4a3a';
const bonus = (v, fine) => { const n = fine || Math.abs(v) < 0.95 ? Math.round(v * 10) / 10 : Math.round(v); return n ? ` <span class="bon${n < 0 ? ' neg' : ''}">${n > 0 ? '+' + n : '−' + -n}</span>` : ''; };
function hud() {
  if (!G) return;
  const m = me();
  for (const c of viewG().ents.filter(e => e.kind === 'castle')) $('c' + c.team).firstElementChild.style.width = (100 * c.hp / c.mhp) + '%';
  $('wn').textContent = G.wave; $('wt').textContent = mmss(Math.ceil(G.waveT)); $('clock').textContent = mmss(G.t);
  if (!m) return;
  const d = hdef(m);
  $('gold').textContent = Math.floor(m.gold); $('apv').textContent = m.ap; $('kd').textContent = `${m.kills} / ${m.deaths} / ${m.assists || 0}`;
  if (sel === 'ent') {
    const e = get(selEnt);
    if (!e || (!e.dead && !seen(e)) || (e.dead && e.kind !== 'hero' && !isBld(e))) { setSel('hero'); return; }
    entInfo(e);
  } else if (isFount(sel)) {
    const t = +sel[5], own = t === myT(); $('hname').textContent = FOUNT_DEF.n; $('htitle').textContent = FACTIONS[t].name + (own ? '' : ' (enemy)');
    $('hsub').className = ''; $('hsub').textContent = FOUNT_DEF.d;
  } else if (sel !== 'hero') {
    const merch = sel === 'merch', open = shopOpen(m);
    const bk = isBkSel(), bkLane = selBk ? ['north', 'middle', 'south'][selBk.lane] : '';
    $('hname').textContent = merch ? 'Wandering Merchant' : bk ? BK_DEF[bkKind()].n : shopDef(sel).n; $('htitle').textContent = merch ? `moves in ${Math.ceil(G.merch.t)}s` : neutI(sel) >= 0 ? 'serves both sides' : FACTIONS[myT()].name;
    const sub = $('hsub'); sub.className = open ? '' : 'dead';
    sub.textContent = tapped(merch ? (open ? 'Relics and tomes for gold. Click an icon to buy.' : 'Walk your hero up to the cart to buy.') : bk ? (selBk && selBk.dead ? 'Destroyed.' : `${bkLane[0].toUpperCase() + bkLane.slice(1)} lane. ${BK_DEF[bkKind()].d} Each recruit joins every lane that still has this barracks.` + (open ? '' : ' Walk your hero closer to recruit.')) : TEACH[sel] ? `${SHOP_DEF[sel].d} You have ${m.ap} skill points.${open ? ' Click a skill to learn it.' : ' Your hero must be at your base to learn new ones.'}` : neutI(sel) >= 0 ? shopDef(sel).d + (open ? ' Click an icon to buy.' : ' Walk your hero up to it to buy.') : (open ? SHOP_DEF[sel].d + ' Click an icon to buy.' : 'Your hero must be at your base to buy. Press B to recall.'));
  } else {
    $('sDmg').parentElement.parentElement.style.display = '';
    $('hname').textContent = d.name; $('htitle').textContent = d.title;
    const sub = $('hsub');
    sub.className = m.dead ? 'dead' : ''; sub.textContent = m.dead ? `Fallen. Returns in ${Math.ceil(m.respawn - G.t)}s` : `Level ${m.lvl} ${d.race} ${ROLE_ONE[d.role]}${m.recall ? ' · recalling…' : ''}`;
    const need = xpNeed(m.lvl);
    $('xpb').firstElementChild.style.width = (m.lvl >= 20 ? 100 : 100 * m.xp / need) + '%';
    $('xpt').textContent = m.lvl >= 20 ? 'Maximum level' : `Experience ${Math.floor(m.xp)} / ${need}`;
    typeStats(m);
    const base = baseDmg(m), bar = baseAr(m);
    $('sDmg').innerHTML = `${Math.round(base * 0.9)} - ${Math.round(base * 1.1)}${bonus(dmgOf(m) - base)}`;
    $('sAr').innerHTML = `${N1(bar)}${bonus(armorOf(m) - bar, 1)}`;
    for (const [k, id] of [['str', 'aStr'], ['agi', 'aAgi'], ['int', 'aInt']]) {
      const i = ['str', 'agi', 'int'].indexOf(k), b = m.abon ? m.abon[i] : 0;
      $(id).innerHTML = `${m[k] - b}${b ? ` <span class="bon">+${b}</span>` : ''}`; $(id).parentElement.classList.toggle('pri', d.pri === k);
    }
    const [inn] = d.idesc.split(': ');
    $('sInn').textContent = inn;
    if ($('iInn')._k !== d.innate) { $('iInn')._k = d.innate; $('iInn').src = IC(INNATE_ICON[d.innate]); }
    $('sMore').textContent = `${ATTR[d.pri]} hero · ${d.ranged ? 'ranged' : 'melee'} · range ${m.rng} · speed ${Math.round(runSpeed(m))} · attacks every ${atkTime(m).toFixed(2)}s${m.relic ? ' · ' + SK[m.relic].n : ''}`;
  }
  statusRow(sel === 'hero' ? m : sel === 'ent' ? get(selEnt) : null);
  const hb = $('heroBtn'); hb.classList.toggle('dead', !!m.dead);
  $('heroBtnL').textContent = m.lvl; $('heroBtnP').hidden = m.ap < 2;
  $('heroBtnHp').style.width = (100 * m.hp / m.mhp) + '%'; $('heroBtnHp').style.background = hpCol(m.hp / m.mhp); $('heroBtnMp').style.width = (100 * m.mp / m.mmp) + '%';
  const hr = hourOf(G.t); $('todt').textContent = `${Math.floor(hr)}:${String(Math.floor((hr % 1) * 60)).padStart(2, '0')}`;
  $('todI').classList.toggle('night', isNight(G.t));
  renderPanels();
{ // health and mana of whatever is selected; shops have neither
    const v = sel === 'hero' ? m : sel === 'ent' ? get(selEnt) : selBk ? get(selBk.id) : null;
    // an enemy building in the fog keeps the health it had when last seen
    const hp = v && (v.team !== myT() && isBld(v) && !v.dead && !bldSeen(myT(), v) ? (bldMem.has(v.id) ? bldMem.get(v.id) : v.mhp) : v.hp);
    $('hpt').textContent = v ? `${Math.max(0, Math.ceil(hp))} / ${Math.round(v.mhp)}` : ''; if (v) $('hpt').style.color = hpCol(hp / v.mhp);
    $('mpt').textContent = v && v.mmp ? `${Math.floor(v.mp)} / ${Math.round(v.mmp)}` : '';
  }
  if (!$('score').hidden) renderScore();
  if (tipFor) refreshTip();
  if (G.over && $('end').hidden) finale();
}

// full screen: the buttons in the top bar, the menu and the hero selection, or Alt+Enter
// Feedback opens GitHub's own form with the text prepared; nothing is sent until the player presses the button there.
// Only what helps to find a fault goes along: version, hero, minute, browser. No names and no game codes.
function feedbackUrl() {
  const m = me(), b = (navigator.userAgent.match(/(Firefox|Edg|OPR|Chrome|Version)\/(\d+)/) || ['', 'unknown', '']), os = (navigator.userAgent.match(/Windows|Mac OS|Android|iPhone|iPad|Linux/) || ['unknown'])[0];
  const info = [`Version ${window.VALE_V || '?'}`, m ? `${NET ? 'online' : 'alone'}, ${m.name} level ${m.lvl}, minute ${Math.floor(G.t / 60)}` : 'hero screen', `${{Edg: 'Edge', OPR: 'Opera', Version: 'Safari'}[b[1]] || b[1]} ${b[2]} on ${os}, window ${innerWidth} x ${innerHeight}`];
  const body = `**What happened, or what would you like to be different?**\n\n\n\n**If something went wrong: what did you do just before?**\n\n\n\n---\n${info.join('\n')}`;
  return 'https://github.com/Freundschaft/vale-of-banners/issues/new?title=' + encodeURIComponent('Feedback: ') + '&body=' + encodeURIComponent(body);
}
for (const b of document.querySelectorAll('.fbBtn')) { b.dataset.why = 'say:Opens a prepared form on GitHub in a new tab (needs a free GitHub account)'; b.addEventListener('click', () => { window.open(feedbackUrl(), '_blank', 'noopener'); b.blur(); }); }
const fsBtns = document.querySelectorAll('.fsBtn'), FD = window !== top && /[?&]framed\b/.test(location.search) ? parent.document : document, fsOn = () => !!FD.fullscreenElement;   // FD: the outer page when sideways.html holds the game
const IPHONE = TOUCH && !FD.fullscreenEnabled && !matchMedia('(display-mode:standalone)').matches && !navigator.standalone;   // full screen only from the home screen
function toggleFull() {
  if (IPHONE) { alert('iPhones allow full screen only from the home screen: open the Share menu of your browser, choose "Add to Home Screen", and start the game from there.'); return; }
  if (fsOn()) { FD.exitFullscreen(); return; }
  const p = FD.documentElement.requestFullscreen({navigationUI: 'hide'});
  // Esc belongs to the game (close a panel, cancel an attack); where the browser allows it, only holding Esc leaves full screen
  if (p) p.then(() => navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(['Escape'])).catch(() => note('This browser does not allow full screen here.'));
}
for (const b of fsBtns) { b.hidden = !FD.fullscreenEnabled && !IPHONE; b.addEventListener('click', () => { toggleFull(); b.blur(); }); }
FD.addEventListener('fullscreenchange', () => { for (const b of fsBtns) { b.textContent = fsOn() ? 'Leave full screen' : 'Full screen'; } });
addEventListener('keydown', ev => { if (ev.altKey && ev.key === 'Enter' && !ev.repeat && FD.fullscreenEnabled) { toggleFull(); ev.preventDefault(); } });

function setPause(p) {
  if (!G || G.over) return;
  if (NET) { if (!!p !== !!G.paused) send({t: p ? 'pause' : 'unpause'}); return; }
  G.paused = p; $('paused').hidden = !p;
}
$('pauseBtn').addEventListener('click', () => { if (NET) menuOpen = !menuOpen; else setPause(!G?.paused); });
$('resume').addEventListener('click', () => { menuOpen = false; setPause(0); });
$('again').addEventListener('click', () => { if (NET) { NET.leave(); NET = null; VALE.onLeave && VALE.onLeave(); } else menuStep('solo'); $('end').hidden = true; $('pick').hidden = false; G = null; R3.setFog(null); $('heroBtn').hidden = true; });
let muted = false;
try { muted = localStorage.getItem('vob-muted') === '1'; } catch (e) {}
function setMute(m) { muted = m; R3.setMuted(m); $('muteBtn').textContent = m ? 'Sound off' : 'Sound'; $('muteBtn').setAttribute('aria-pressed', String(!m)); try { localStorage.setItem('vob-muted', m ? '1' : '0'); } catch (e) {} }
$('muteBtn').addEventListener('click', () => { R3.unlock(); setMute(!muted); });
setMute(muted);
// the scoreboard shows while Tab is held; clicking the kills in the top bar keeps it open (for touch)
function showScore(on) { const s = $('score'); s.hidden = !(on && G); s._h = ''; if (!s.hidden) renderScore(); }
addEventListener('keyup', ev => { if (ev.key === 'Tab') showScore(false); });
addEventListener('blur', () => showScore(false));
$('kdBtn').addEventListener('click', () => showScore($('score').hidden));
$('score').addEventListener('click', () => showScore(false));
function renderScore() {
  const T = myT(), m = me(); if (!m) return;
  const ult = h => { const u = inSlot(h, SLOTS), id = u && u.id; return id ? ((h.cds[id] || 0) > 0 ? 'cd' : 'rdy') : ''; };
  // both sides use the same cells; the right side lists them mirrored, so the two teams face each other
  const row = (h, own) => {
    const d = hdef(h), c = [
      `<td class="por"><span class="pw${h.dead ? ' dead' : ''}"><img alt="" src="${imgs.hero[h.hid] || ''}">${h.dead ? `<b class="rs">${Math.ceil(h.respawn - G.t)}</b>` : ''}<b class="lv">${h.lvl}</b>${own ? `<i class="ul ${ult(h)}" data-why="say:Ultimate ${ult(h) === 'rdy' ? 'ready' : ult(h) ? 'recharging' : 'not learned yet'}"></i>` : ''}</span></td>`,
      `<td class="who"><b>${esc(h.name)}</b><small>${h.pn ? esc(h.pn) : h.id === G.me ? 'You' : d.title}</small></td>`,
      `<td class="its">${h.items.map(x => x ? `<img alt="${esc(ITEMS[x.id].n)}" data-why="it:${x.id}" src="${IC(x.id)}">` : '<i></i>').join('')}</td>`,
      `<td class="kda">${h.kills} <s>/</s> <em>${h.deaths}</em> <s>/</s> ${h.assists || 0}</td>`,
      `<td class="cs" data-why="say:Soldiers killed">${h.ck}</td>`];
    if (own) c.push(`<td class="gd">${Math.floor(h.gold)}</td>`); else c.push('<td class="gd">–</td>');
    return `<tr class="${h.id === G.me ? 'me' : ''}">${(own ? c : c.reverse()).join('')}</tr>`;
  };
  const side = t => {
    const own = t === T, hs = G.ents.filter(e => e.kind === 'hero' && e.team === t), sum = k => hs.reduce((a, h) => a + (h[k] || 0), 0);
    const down = k => G.ents.filter(e => e.kind === k && e.team !== t && e.dead).length;
    const hd = ['<th></th>', `<th class="who">Hero</th>`, '<th>Items</th>', '<th>K / D / A</th>', '<th>Soldiers</th>', '<th>Gold</th>'];
    return `<div class="side t${t}${own ? '' : ' foe'}"><div class="sh"><h3>${FACTIONS[t].name}</h3><b class="tk" data-why="say:Hero kills">${sum('kills')}</b></div>
      <div class="ob"><span>Towers razed <b>${down('tower')}</b></span><span>Barracks razed <b>${down('barracks')}</b></span><span>Army kills <b>${G.ak[t]}</b></span></div>
      <table><tr>${(own ? hd : hd.reverse()).join('')}</tr>${hs.map(h => row(h, own)).join('')}</table></div>`;
  };
  const html = `<div class="mid"><span>Wave ${G.wave}</span><b>${mmss(G.t)}</b></div>${side(T)}${side(1 - T)}`, s = $('score');
  if (s._h !== html) { s._h = html; s.innerHTML = html; }
}
// the figure beside the minimap: a click shows what is selected, holding the button follows it. The camera then rests there until
// the hero gets an order or is selected again.
let look = null;   // {x, y, hold}
const lookAway = () => { if (look) { look = null; R3.peek(null); } };
function lookStep(vg) {
  if (!look) return;
  if (!G || G.over) { lookAway(); return; }
  if (!look.hold && look.x !== undefined) return;
  const p = sel === 'ent' ? vg.ents.find(e => e.id === selEnt) : selBk || (sel === 'merch' ? G.merch : isBkSel() ? bksOf(myT(), bkKind()).sort((a, b) => dist(a, me()) - dist(b, me()))[0] : R3.shopPos(sel));
  if (!p || sel === 'ent' && !seen(p)) return;
  look.x = p.x; look.y = p.y; R3.peek({x: p.x, y: p.y});
}
$('portWell').addEventListener('pointerdown', ev => {
  if (ev.button || !G) return; ev.preventDefault(); R3.unlock();
  if (sel === 'hero') return;   // the camera is with your hero already
  look = {hold: 1}; try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (e) { /* already lifted */ }
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('portWell').addEventListener(t, () => { if (look) look.hold = 0; });
$('heroBtn').addEventListener('click', () => { if (TOUCH) root.classList.toggle('sheet', sel === 'hero' && !root.classList.contains('sheet')); setSel('hero'); R3.unlock(); });
$('quitBtn').addEventListener('click', () => { if (!G) return; endFinale(); if (NET) { NET.leave(); NET = null; VALE.onLeave && VALE.onLeave(); } else menuStep('home'); G.paused = 0; $('paused').hidden = true; closePanels(); setTarg(null); G = null; R3.setFog(null); $('pick').hidden = false; $('heroBtn').hidden = true; });

/* ----- the end of a match: a drum roll and the verdict over the battlefield, then the leaderboard ----- */
const won = () => G.winT !== undefined ? G.winT === myT() : G.over === 'win';
let fin = null;   // {g, timer} while the verdict stands over the battlefield
function endFinale() { if (fin) { clearTimeout(fin.t1); clearTimeout(fin.t2); fin = null; } $('finale').hidden = true; }
function finale() {
  if (fin) { if (fin.g === G) return; endFinale(); }
  closePanels(); showScore(false);
  const win = won(), f = fin = {g: G}, el = $('finale');
  el.className = win ? 'win' : 'lose'; $('finT').textContent = win ? 'Victory' : 'Defeat'; el.hidden = false;
  R3.sfx('roll');
  f.t1 = setTimeout(() => { if (fin !== f) return; el.classList.add('go'); R3.sfx(win ? 'victory' : 'defeat'); }, 1500);
  f.t2 = setTimeout(() => { if (fin === f && G === f.g) { endFinale(); showEnd(); } }, 5200);
}
$('finale').addEventListener('click', () => { if (fin && fin.g === G && $('finale').classList.contains('go')) { endFinale(); showEnd(); } });
// how much a hero did for their side: kills and assists first, then the work that wins castles
const mvpScore = h => 3 * h.kills + 1.5 * (h.assists || 0) - 1.2 * h.deaths + 0.05 * h.ck + (h.sHero || 0) / 900 + (h.sBld || 0) / 700 + (h.sHeal || 0) / 900;
function showEnd() {
  const win = won(), T = G.winT !== undefined ? G.winT : win ? myT() : 1 - myT(), all = G.ents.filter(e => e.kind === 'hero');
  $('endT').textContent = win ? 'Victory' : 'Defeat';
  $('endT').style.color = win ? 'var(--hi)' : '#ff9aa8';
  $('endS').textContent = `${win ? `The ${FACTIONS[1 - myT()].short} castle has fallen. The valley flies your banner.` : 'Your castle has fallen.'} ${G.wave} waves, ${mmss(G.t)}.`;
  const COLS = [['kills', 'Kills'], ['deaths', 'Deaths'], ['assists', 'Assists'], ['ck', 'Soldiers'], ['sHero', 'Hero damage'], ['sBld', 'Building damage'], ['sHeal', 'Healing']];
  const val = (h, k) => Math.round(h[k] || 0), best = {};
  for (const [k] of COLS) best[k] = k === 'deaths' ? -1 : Math.max(1, ...all.map(h => val(h, k)));
  const side = t => {
    const hs = all.filter(h => h.team === t).sort((a, b) => mvpScore(b) - mvpScore(a) || a.id - b.id);
    return `<table class="t${t}"><colgroup><col style="width:52px"><col><col style="width:17%">${COLS.map(() => '<col style="width:8.4%">').join('')}</colgroup><tr><th class="who" colspan="2"><h3>${FACTIONS[t].name}</h3><small>${t === T ? 'Winners' : 'Defeated'}</small></th><th class="its">Items</th>${COLS.map(c => `<th>${c[1]}</th>`).join('')}</tr>${hs.map((h, i) =>
      `<tr class="${h.id === G.me ? 'me ' : ''}${i ? '' : t === T ? 'mvp' : 'mvp lost'}"><td class="por"><span><img alt="" src="${imgs.hero[h.hid] || ''}"><b>${h.lvl}</b></span></td>
      <td class="who"><b>${esc(h.name)}</b>${i ? '' : '<em class="tm">MVP</em>'}${h.id === G.me ? '<em class="ty">You</em>' : ''}<small>${h.pn && h.pn !== 'You' ? esc(h.pn) : hdef(h).title}</small></td>
      <td class="its">${h.items.map(x => x ? `<img alt="${esc(ITEMS[x.id].n)}" data-why="it:${x.id}" src="${IC(x.id)}">` : '<i></i>').join('')}</td>
      ${COLS.map(([k]) => `<td${val(h, k) === best[k] ? ' class="top" data-why="say:Best of the match"' : ''}>${val(h, k).toLocaleString('en-US')}</td>`).join('')}</tr>`).join('')}</table>`;
  };
  $('endB').innerHTML = side(T) + side(1 - T);
  $('end').hidden = false; $('end').scrollTop = 0;
}

/* ----- input ----- */
const enemyOf = m => e => e.team !== m.team && e.kind !== 'npc' && seen(e);
const pickable = e => e.kind !== 'npc' && seen(e);
let drag = null;   // a selection box being dragged: {x0, y0, x1, y1}
// signs over the buildings: what each one is for. Always over your own shops, near your hero over barracks and the shops in the woods, and under the mouse
const PURPOSE = {armory: 'Army upgrades', curio: 'Items', lodge: 'Charms', arms: 'Fighting skills', tower: 'Magic skills', shrine: 'Healing skills', elder: 'Special skills',
  star: 'Magic items', smith: 'Weapons', herb: 'Draughts', bast: 'Armour', merch: 'Relics',
  yard: 'Foot soldiers', chapel: 'Casters', forge: 'Machines', roost: 'Flyers', warren: 'Foot soldiers', pens: 'Riders and flyers', hexlodge: 'Casters', totem: 'Giants'};
const signEl = new Map(); let hovSign = null;
function signs() {
  const m = G && !G.over && $('pick').hidden ? me() : null, show = new Map();
  if (m) {
    const t = m.team, at = (id, k, p, top, src, name, reach) => { const h = hovSign === id; if (h || reach === 1e9 || !m.dead && dist(m, p) < reach) show.set(id, {k, p, top, src, name, h}); };
    for (const k in SHOP_DEF) at(k, k, SHOPS[t][k], R3.bldTop('shop' + k + t), IC(SHOP_DEF[k].icon), SHOP_DEF[k].n, 1e9);
    NEUT.forEach((p, i) => at('n' + i, p.k, p, R3.bldTop('neut' + p.k), IC(NEUT_DEF[p.k].icon), NEUT_DEF[p.k].n, 330));
    if (G.merch) at('merch', 'merch', G.merch, 62, IC('prospector'), 'Merchant', 330);
    for (const e of G.ents) if (e.kind === 'barracks' && e.team === t && !e.dead) at('b' + e.id, e.bk, e, R3.bldTop(e.bk) + 22, imgs.bld[e.bk], BK_DEF[e.bk].n, 300);
  }
  const box = $('labels').getBoundingClientRect();
  for (const [id, d] of signEl) if (!show.has(id)) d.hidden = true;
  for (const [id, s] of show) {
    let d = signEl.get(id);
    if (!d) { d = document.createElement('div'); d.className = 'sign'; d.innerHTML = '<img alt=""><span><b></b><i></i></span>'; $('labels').appendChild(d); signEl.set(id, d); }
    const q = R3.screenOf(s.p.x, s.p.y, s.top + 10), key = s.k + s.src;
    if (d.dataset.k !== key) { d.dataset.k = key; d.firstChild.src = s.src || ''; d.querySelector('b').textContent = PURPOSE[s.k]; d.querySelector('i').textContent = s.name; }
    d.hidden = q.z > 1; d.classList.toggle('on', s.h);
    d.style.transform = `translate(${(q.x - box.left).toFixed(1)}px,${(q.y - box.top).toFixed(1)}px) translate(-50%,-100%)`;
  }
}
let mouseAt = null;   // where the mouse is over the battlefield, or null
// what the mouse is over: highlight it and show the cursor for what a click there would do
function hover() {
  const m = me(), at = mouseAt; let cur = '', h = null, sh = null;
  if (m && at && !drag && !steer) { h = R3.pickEntity(at.x, at.y, pickable); sh = h ? null : R3.pickShop(at.x, at.y); }
  R3.setHover(TOUCH ? padMark : h && h.id !== G.me && h.id); R3.setHoverShop(sh || null); hovSign = sh || (h && h.kind === 'barracks' && h.team === m.team ? 'b' + h.id : null);
  const foe = h && h.team !== m.team && (h.team <= 1 || h.kind === 'wild');
  if (steer && steer.walk) cur = 'steer';
  else if (targ) cur = foe && h.kind !== 'wild' ? 'aimfoe' : h && h.team === m.team || sh && !(neutI(sh) >= 0 || sh === 'merch') ? 'aimpal' : h || sh ? 'aimneu' : 'aim';   // grey over open ground
  else if (steer && steer.foe || foe) cur = 'attack';
  else if (sh) cur = isFount(sh) ? 'hand' : 'shop';
  else if (h) cur = 'hand';
  if ((cv.dataset.cur || '') !== cur) cv.dataset.cur = cur;
  const gl = $('aimGlow'), lit = !!at && /^aim./.test(cur); if (gl.hidden === lit) gl.hidden = !lit;
  if (lit) { if (gl.dataset.c !== cur) gl.dataset.c = cur; gl.style.transform = `translate(${at.x}px,${at.y}px)`; }
}
cv.addEventListener('pointerleave', () => { mouseAt = null; if (G) hover(); });
setInterval(() => { if (G && mouseAt && !document.hidden) hover(); }, 120);   // soldiers walk under a still mouse too
cv.addEventListener('pointermove', ev => {
  const w = R3.pick(ev.clientX, ev.clientY);
  if (w) pointer = {wx: w.x, wy: w.y, mouse: ev.pointerType === 'mouse', t: G ? G.t : 0};
  if (drag) { drag.x1 = ev.clientX; drag.y1 = ev.clientY; drawDrag(); }
  mouseAt = ev.pointerType === 'mouse' ? {x: ev.clientX, y: ev.clientY} : null; hover();
});
function drawDrag() {
  const b = $('selbox'), big = Math.abs(drag.x1 - drag.x0) + Math.abs(drag.y1 - drag.y0) > 8;
  b.hidden = !big; if (!big) return;
  Object.assign(b.style, {left: Math.min(drag.x0, drag.x1) + 'px', top: Math.min(drag.y0, drag.y1) + 'px', width: Math.abs(drag.x1 - drag.x0) + 'px', height: Math.abs(drag.y1 - drag.y0) + 'px'});
}
addEventListener('pointerup', endDrag);
addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse' && !(ev.buttons & 1)) endDrag(); });   // let go while the other button is still down
function endDrag() {
  if (!drag) return;
  const d = drag; drag = null; $('selbox').hidden = true;
  if (!G) return;
  if (Math.abs(d.x1 - d.x0) + Math.abs(d.y1 - d.y0) <= 8) { if (sel !== 'hero') setSel('hero'); return; }   // a plain click on the ground goes back to your own hero
  const x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), y1 = Math.max(d.y0, d.y1);
  const inBox = e => { const p = R3.screenOf(e.x, e.y, 12); return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1; };
  const m = me();
  if (m && !m.dead && inBox(m)) { setSel('hero'); bark('sel'); return; }
  const own = G.ents.find(e => !e.dead && e.team === myT() && e.kind !== 'hero' && !isBld(e) && inBox(e));
  if (own) setSel('ent', own);
}
// right click (or a tap on a touch screen): walk there, or attack the enemy under the cursor
function order(ev, m, w) {
  if (m.dead) return;
  const tgt = R3.pickEntity(ev.clientX, ev.clientY, enemyOf(m)); startSteer(ev, tgt ? 1 : 0); bark(tgt ? 'atk' : 'move');
  if (tgt) { send({t: 'atk', id: tgt.id}); fx({k: 'click', x: tgt.x, y: tgt.y, col: '#ff8f8f', life: 0.4}); }
  else { send({t: 'move', x: w.x, y: w.y}); fx({k: 'click', x: w.x, y: w.y, col: '#9fe07a', life: 0.4}); }
}
// holding the button down (or the finger) steers: the hero keeps walking towards the cursor until it is let go
let steer = null;   // {id, bit, x, y, x0, y0, t0, foe, last, lx, ly}
function startSteer(ev, foe) {
  steer = {id: ev.pointerId, bit: ev.pointerType === 'mouse' ? 2 : 1, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t0: performance.now(), foe, last: 0, lx: -1e4, ly: 0};
  try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* the pointer is already gone */ }
}
addEventListener('pointermove', ev => { if (!steer || ev.pointerId !== steer.id) return; if (!(ev.buttons & steer.bit)) { steer = null; return; } steer.x = ev.clientX; steer.y = ev.clientY; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, ev => { if (steer && ev.pointerId === steer.id) { steer = null; hover(); } });
addEventListener('blur', () => { steer = null; });
setInterval(() => {
  const s = steer, m = s && me(); if (!s) return;
  if (!m || G.over || targ) { steer = null; return; }
  const n = performance.now(); if (G.paused || m.dead || n - s.t0 < 200 || n - s.last < 120) return;   // a short press stays a plain click
  if (s.foe && Math.hypot(s.x - s.x0, s.y - s.y0) < 24) return;   // pressed on an enemy: keep attacking until the cursor is pulled away
  s.foe = 0; if (!s.walk) { s.walk = 1; hover(); }
  const w = R3.pick(s.x, s.y); if (!w || Math.hypot(w.x - m.x, w.y - m.y) < 30) return;
  if (m.ord && m.ord.t === 'move' && Math.hypot(w.x - s.lx, w.y - s.ly) < 12) return;
  s.last = n; s.lx = w.x; s.ly = w.y; send({t: 'move', x: w.x, y: w.y});
}, 40);
// The browser reports a button pressed while another one is still down as a 'pointermove', not a 'pointerdown'.
// Players right-click to walk and left-click a moment later, so both have to count as a press.
const chord = ev => ev.pointerType === 'mouse' && ev.button >= 0 && (ev.buttons & [1, 4, 2][ev.button]) > 0;
cv.addEventListener('pointerdown', ev => { if (ev.pointerType === 'mouse') press(ev); else fingerDown(ev); });
cv.addEventListener('pointermove', ev => { if (chord(ev)) press(ev); });
function press(ev) {
  R3.unlock();
  if (ev.button === 1) return;
  const m = me(); if (!m || G.over || G.paused) return;
  const w = R3.pick(ev.clientX, ev.clientY); if (!w) return;
  pointer = {wx: w.x, wy: w.y, mouse: ev.pointerType === 'mouse', t: G.t};
  if (targ && ev.button === 2) setTarg(null);   // and the right click still does what it always does
  if (castId()) {
    const id = castId(), a = AIM[id]; if (m.dead) { setTarg(null); return; }
    if (a.k === 'unit') {
      const t = R3.pickEntity(ev.clientX, ev.clientY, e => enemyOf(m)(e) && (a.bld || !isBld(e)), true);
      if (!t) { note('Click an enemy.'); return; }   // the aim stays on, as in the classics
      setTarg(null); steer = null; send({t: 'cast', s: id, x: t.x, y: t.y, id: t.id}); fx({k: 'click', x: t.x, y: t.y, col: '#ff8f8f', life: 0.4});
    } else { setTarg(null); steer = null; send({t: 'cast', s: id, x: w.x, y: w.y}); }
    return;
  }
  if (targ) {
    const tgt = R3.pickEntity(ev.clientX, ev.clientY, enemyOf(m), true);
    const mode = targ; setTarg(null); if (m.dead) return;
    bark(mode === 'amove' ? 'atk' : 'move');
    if (mode === 'amove' && tgt) { send({t: 'atk', id: tgt.id}); fx({k: 'click', x: tgt.x, y: tgt.y, col: '#ff8f8f', life: 0.4}); }
    else { send({t: 'move', a: mode === 'amove' ? 1 : 0, x: w.x, y: w.y}); fx({k: 'click', x: w.x, y: w.y, col: mode === 'amove' ? '#ff4a3a' : '#fff1c9', life: mode === 'amove' ? 0.6 : 0.4}); }
    return;
  }
  if (ev.button === 2) { order(ev, m, w); return; }
  // left click: select what is under the cursor
  const e = R3.pickEntity(ev.clientX, ev.clientY, pickable);
  if (e && e.id === m.id) { setSel('hero'); bark('sel'); return; }
  if (e && e.kind === 'barracks' && e.team === myT()) { setSel('bk:' + e.bk, e); return; }
  const sh = !e || e.team === myT() ? R3.pickShop(ev.clientX, ev.clientY) : null;
  if (sh) { setSel(sh); return; }
  if (ev.pointerType !== 'mouse') { if (sel !== 'hero') setSel('hero'); order(ev, m, w); return; }   // touch has no right click: a tap still walks or attacks
  if (e) { setSel('ent', e); return; }
  drag = {x0: ev.clientX, y0: ev.clientY, x1: ev.clientX, y1: ev.clientY};
}
/* ----- touch ----- */
// Played with two thumbs: the left one walks with a stick, the right one attacks and casts (see "thumb controls" below). On the battlefield
// itself a tap attacks an enemy or opens a shop, and two fingers zoom. A long press on an item or a thing for sale explains it; things for
// sale explain themselves at the first tap and are bought with the second.
const finger = {on: new Map(), tap: null, gap: 0};
const gapOf = () => { const [a, b] = [...finger.on.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
function fingerDown(ev) {
  R3.unlock(); hideTip(); finger.on.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
  finger.tap = finger.on.size === 1 ? {id: ev.pointerId, x: ev.clientX, y: ev.clientY} : null;
  if (finger.on.size === 2) finger.gap = gapOf();
}
function fieldTap(x, y) {
  const m = me(); if (!m || G.over || G.paused) return;
  root.classList.remove('sheet');
  const foe = R3.pickEntity(x, y, enemyOf(m)); if (foe) { if (!m.dead) { padFocus = foe.kind === 'hero' ? foe.id : 0; send({t: 'atk', id: foe.id}); bark('atk'); fx({k: 'click', x: foe.x, y: foe.y, col: '#ff8f8f', life: 0.4}); } return; }
  const e = R3.pickEntity(x, y, o => o.kind === 'barracks' && o.team === myT()); if (e) { setSel('bk:' + e.bk, e); return; }
  setSel(R3.pickShop(x, y) || 'hero');
}
addEventListener('pointermove', ev => {
  const f = finger.on.get(ev.pointerId); if (!f) return;
  f.x = ev.clientX; f.y = ev.clientY;
  if (finger.tap && Math.hypot(f.x - finger.tap.x, f.y - finger.tap.y) > 16) finger.tap = null;
  if (finger.on.size === 2) { const g = gapOf(); if (finger.gap > 0 && g > 0) R3.zoomBy(clamp(finger.gap / g, 0.8, 1.25)); finger.gap = g; }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, ev => {
  if (!finger.on.delete(ev.pointerId)) return;
  const p = finger.tap; finger.tap = null; if (p && p.id === ev.pointerId && t === 'pointerup') fieldTap(p.x, p.y);
});
let tipKey = '', hold = null, held = false;   // hold: a button the finger rests on
function hideTip() { if (!TOUCH) return; tipFor = null; tipKey = ''; showTip(''); }
function touchTip(el) {
  if (!me() && !el.dataset.why) return; const html = tipOf(el); if (!html) return;
  tipFor = el; showTip(html); placeTip(el); tipActs(el);
}
// what the right mouse button or a second click does elsewhere, as buttons under the explanation
function tipActs(el) {
  const m = me(), c = el._c, acts = [];
  if (c && c.buy) {
    const id = c.buy[0] === 's' ? c.buy.slice(2) : null;
    acts.push([id ? 'Learn (or tap it again)' : 'Buy (or tap it again)', () => runCmd(c)]);
    if (id && tierOf(m, id)) acts.push(['Forget', () => send({t: 'forget', s: id, pts: refundOf(m, id)})]);
  } else if (el.dataset.inv && m.items[+el.dataset.inv]) {
    const i = +el.dataset.inv; acts.push(['Use', () => useInv(i)]);
    acts.push(['Sell', () => { const it = me().items[i]; if (it) send({t: 'sell', i, nm: ITEMS[it.id].n}); hideTip(); }]);
  }
  if (!acts.length) return;
  const d = document.createElement('div'); d.className = 'tact';
  for (const [n, fn] of acts) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.disabled = /^(Buy|Learn)/.test(n) && el.classList.contains('off'); b.textContent = n; b.addEventListener('click', fn); d.append(b); }
  $('tip').append(d); $('tip').classList.add('act');
}
if (TOUCH) {
  const what = t => t.closest && !t.closest('#mini,#heroBtn') && t.closest('.cbtn,[data-inv],[data-tip],[data-st],[data-why]:not(button)');
  document.addEventListener('pointerdown', ev => {
    R3.unlock(); held = false; const el = what(ev.target);
    if (!el) { if (!ev.target.closest('#tip')) hideTip(); return; }
    clearTimeout(hold && hold.timer);
    hold = {el, id: ev.pointerId, x: ev.clientX, y: ev.clientY, t0: ev.timeStamp, key: tipKey, timer: setTimeout(() => { if (hold) { held = true; touchTip(el); } }, 380)};
    if (el.setPointerCapture && el.classList.contains('cbtn')) try { el.setPointerCapture(ev.pointerId); } catch (e) { /* already lifted */ }
  }, true);
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, ev => { if (hold && ev.pointerId === hold.id) {
    clearTimeout(hold.timer);
    if (held && ev.timeStamp - hold.t0 < 380) { held = false; tipKey = hold.key; }   // the phone was busy and the timer ran late: it was a tap after all
    hold = null; } }, true);
  document.addEventListener('click', ev => {
    const el = what(ev.target); if (!el) return;
    if (held) { held = false; ev.stopPropagation(); ev.preventDefault(); return; }
    if (el.dataset.why) { touchTip(el); return; }   // one tap is enough
    const c = el._c, m = me(), it = m && el.dataset.inv && m.items[+el.dataset.inv];
    if (c && !c.buy || it && !ITEMS[it.id].use) { touchTip(el); ev.stopPropagation(); ev.preventDefault(); return; }   // nothing to do with these but read
    if (!c) return;
    if (tipKey !== c.buy) { tipKey = c.buy; touchTip(el); tipKey = c.buy; ev.stopPropagation(); ev.preventDefault(); }
  }, true);
  document.addEventListener('contextmenu', ev => { ev.preventDefault(); ev.stopPropagation(); }, true);
  document.addEventListener('gesturestart', ev => ev.preventDefault());
  addEventListener('pointerup', () => R3.unlock());   // phones allow sound only after a finger was lifted
  $('chatBtn').addEventListener('click', () => openChat(false)); $('chatIn').placeholder = 'Message';
  setInterval(() => { root.classList.toggle('net', !!NET); root.classList.toggle('play', !!G && $('pick').hidden); }, 200);
  thumbs();
  // The game needs the wide side. Android browsers can be held sideways, but only in full screen and only after a tap: the menu's own buttons do it, and so does
  // a tap on the page that covers the game while the phone is upright. iPhones do not allow it, so there the page asks for the phone to be turned.
  const canTurn = FD.fullscreenEnabled && screen.orientation && !!screen.orientation.lock;
  const turnText = tap => { $('turnH').textContent = tap ? 'Tap to play sideways' : 'Turn your phone'; $('turnT').textContent = tap ? 'The battlefield needs the wide side.' : 'The battlefield needs the wide side. If nothing happens, switch off the rotation lock of your phone.'; };
  const lock = () => { if (canTurn) screen.orientation.lock('landscape').catch(() => turnText(false)); };   // tablets and some browsers refuse
  const goWide = () => {
    if (fsOn()) { lock(); return; }
    const p = FD.documentElement.requestFullscreen({navigationUI: 'hide'}); if (p) p.catch(() => turnText(false));   // once in full screen, the listener below turns it
  };
  turnText(canTurn);
  $('turn').addEventListener('click', () => { if (canTurn) goWide(); });
  document.addEventListener('click', ev => { if (FD.fullscreenEnabled && !fsOn() && ev.target.closest('.mhome .btn,#soloGo,#oGo,#oJoin,#oHost')) goWide(); });
  FD.addEventListener('fullscreenchange', () => { if (fsOn()) lock(); else turnText(canTurn); });
}
/* ----- thumb controls ----- */
// Left thumb: a stick that appears where the thumb lands. Right thumb: a large attack button (heroes first, then a soldier about to fall,
// then whatever is near), a small one for soldiers and one for buildings, and the skills in arcs around it. Pressing a skill shows its aim on
// the best target, pulling the thumb aims it (pulling the large attack button picks whom to attack, and so does a tap on an enemy hero's portrait), letting go casts it, and letting go on the cross cancels. Everything goes out as the same
// commands the mouse sends, so phones and computers can play together.
function thumbs() {
  const pad = $('pad'), stick = $('stick'), base = $('stickB'), knob = $('stickK'), U = () => parseFloat(getComputedStyle(root).getPropertyValue('--u')) || 1;
  const T = {stick: null, dir: null, atk: null, aim: null, last: 0, ang: 9, sentAtk: 0, block: 0, at0: 0, bark: 0};
  const now = () => performance.now(), free = () => { const m = me(); return m && !m.dead && !G.over && !G.paused ? m : null; };
  const say1 = k => { if (now() - T.bark > 4500) { T.bark = now(); bark(k); } };
  const grab = (el, ev) => { ev.preventDefault(); R3.unlock(); hideTip(); try { el.setPointerCapture(ev.pointerId); } catch (e) { /* already lifted */ } };
  const lift = (el, fn) => { for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, ev => fn(ev, t === 'pointerup')); };

  /* the stick */
  stick.addEventListener('pointerdown', ev => {
    if (T.stick) return; grab(stick, ev);
    T.stick = {id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: now(), moved: 0};
    base.style.left = ev.clientX + 'px'; base.style.top = ev.clientY + 'px'; base.classList.add('on');
  });
  stick.addEventListener('pointermove', ev => {
    const s = T.stick; if (!s || s.id !== ev.pointerId) return;
    const R = 46 * U(), dx = ev.clientX - s.x, dy = ev.clientY - s.y, d = Math.hypot(dx, dy), k = Math.min(1, R / Math.max(1, d));
    if (d > 8) s.moved = 1;
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    const was = T.dir; T.dir = d > R * 0.22 ? aimDir(dx, dy) : null;
    if (T.dir && !was) { root.classList.remove('sheet'); T.last = 0; if (free()) say1('move'); drive(); }
    if (!T.dir && was) halt();
  });
  lift(stick, (ev, up) => {
    const s = T.stick; if (!s || s.id !== ev.pointerId) return;
    const was = T.dir; T.stick = null; T.dir = null; base.classList.remove('on'); base.style.left = base.style.top = ''; knob.style.transform = '';
    if (was) halt(); else if (up && !s.moved && now() - s.t < 350) fieldTap(s.x, s.y);   // a plain tap there is meant for the battlefield
  });
  // the camera looks down at a slant, so a step up the screen is a longer way on the ground than a step to the side
  const aimDir = (dx, dy) => { const y = dy / 0.83, l = Math.hypot(dx, y) || 1; return {x: dx / l, y: y / l}; };
  const halt = () => { const m = free(); if (m && m.ord && m.ord.t === 'move') send({t: 'stop'}); T.ang = 9; };
  function drive() {
    const m = free(), n = now(); if (!m || !T.dir || m.stunT > 0) return;
    const swinging = n < T.block && (m.wu || m.atkT === T.at0); if (swinging || T.atk && T.atk.hit) return;   // let the blow land first
    if (n - T.last < 90) return;
    const a = Math.atan2(T.dir.y, T.dir.x), turn = Math.abs(Math.atan2(Math.sin(a - T.ang), Math.cos(a - T.ang)));
    if (turn < 0.09 && n - T.last < 350 && m.ord && m.ord.t === 'move') return;
    T.last = n; T.ang = a; send({t: 'move', x: m.x + T.dir.x * 180, y: m.y + T.dir.y * 180});
  }

  /* attacking */
  const gapTo = (m, e) => dist(m, e) - m.rng - e.r, least = (l, f) => l.reduce((b, e) => !b || f(e) < f(b) ? e : b, null);
  // the hero chosen by its portrait, by pulling the attack button or by a tap on it: kept until it falls, slips out of sight or gets far away
  const focused = m => { const e = padFocus && get(padFocus); if (e && !e.dead && seen(e) && gapTo(m, e) < 520) return e; padFocus = 0; return null; };
  // pulling the attack button: whoever stands in that direction, heroes a little sooner than the rest
  function pointed(m, dx, dy) {
    const d = aimDir(dx, dy), off = e => Math.acos(clamp(((e.x - m.x) * d.x + (e.y - m.y) * d.y) / Math.max(1, dist(m, e)), -1, 1));
    return least(G.ents.filter(e => !e.dead && enemyOf(m)(e) && gapTo(m, e) < 260 && off(e) < 0.7), e => off(e) + Math.max(0, gapTo(m, e)) / 500 - (e.kind === 'hero' ? 0.2 : 0));
  }
  function prey(m, mode) {
    if (T.atk && T.atk.lock) { const e = get(T.atk.lock); if (e && !e.dead && seen(e)) return e; T.atk.lock = 0; }
    if (!mode) { const f = focused(m); if (f) return f; }
    const L = G.ents.filter(e => !e.dead && enemyOf(m)(e) && gapTo(m, e) < 420), near = (f, g) => L.filter(e => f(e) && gapTo(m, e) < g);
    const hero = e => e.kind === 'hero', foot = e => !hero(e) && !isBld(e), dying = e => { const a = Math.max(0, armorOf(e)); return e.hp <= dmgOf(m) * 0.9 * TYPES.hero[typesOf(e)[1]] / (1 + 0.06 * a); }, by = e => gapTo(m, e);
    if (mode === 'b') return least(near(isBld, 420), by);
    const cur = m.ord && m.ord.t === 'atk' && L.find(e => e.id === m.ord.id);
    if (mode === 's') return least(near(e => foot(e) && dying(e), 60), by) || (cur && foot(cur) && gapTo(m, cur) < 40 ? cur : null) || least(near(foot, 40), e => e.hp) || least(near(foot, 220), by);
    if (cur && hero(cur) && gapTo(m, cur) < 140) return cur;
    return least(near(hero, 70), e => e.hp) || least(near(e => foot(e) && dying(e), 20), by) || (cur && gapTo(m, cur) < 200 ? cur : null) || least(near(e => !isBld(e) && e.kind !== 'wild', 220), by) || least(near(() => true, 120), by);
  }
  function strike(first, chosen) {
    const a = T.atk, m = free(); if (!a || !m || !first && !chosen && m.wu) return;   // a blow on its way is never broken off for a better target, unless the player picks one
    const t = prey(m, a.mode); a.hit = t ? t.id : 0;
    if (!t) { if (first) note(a.mode === 'b' ? 'No enemy building near.' : 'No enemy near.'); return; }
    if (first) { T.at0 = m.atkT; T.block = now() + (gapTo(m, t) < 30 ? 900 : 0); say1('atk'); }
    if (m.ord && m.ord.t === 'atk' && m.ord.id === t.id || !first && !chosen && now() - T.sentAtk < 140) return;
    T.sentAtk = now(); send({t: 'atk', id: t.id}); if (first || chosen) fx({k: 'click', x: t.x, y: t.y, col: '#ff8f8f', life: 0.4});
  }
  const mk = (cls, right, bottom, size, label) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pb ' + cls; b.setAttribute('aria-label', label);
    b.style.cssText = `right:calc(${right - size / 2}*var(--u) + var(--sr));bottom:calc(${bottom - size / 2}*var(--u));width:calc(${size}*var(--u));height:calc(${size}*var(--u))`;
    b.innerHTML = '<img alt=""><span class="cd"></span><span class="cdt"></span>'; pad.append(b); return b;
  };
  const AX = 64, AY = 62, ring = $('padRing'), cross = $('padX');
  const hitB = [mk('main', AX, AY, 80, 'Attack'), mk('mini', 21, 128, 36, 'Attack soldiers'), mk('mini', 21, 172, 36, 'Attack buildings')];
  hitB.forEach((b, i) => {
    const mode = ['', 's', 'b'][i];
    b.addEventListener('pointerdown', ev => { grab(b, ev); if (T.atk) return; b.classList.add('down'); T.atk = {id: ev.pointerId, b, mode, hit: 0, lock: 0, x: ev.clientX, y: ev.clientY}; strike(true); });
    if (!mode) b.addEventListener('pointermove', ev => {
      const a = T.atk, m = free(); if (!a || a.id !== ev.pointerId || !m) return;
      const dx = ev.clientX - a.x, dy = ev.clientY - a.y, d = Math.hypot(dx, dy), k = Math.min(1, 58 * U() / Math.max(1, d));
      if (d > 20 * U() && !a.pull) { a.pull = 1; const q = b.getBoundingClientRect(); ring.style.left = q.left + q.width / 2 + 'px'; ring.style.top = q.top + q.height / 2 + 'px'; ring.hidden = false; }
      if (!a.pull) return;
      ring.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; if (d < 20 * U()) return;
      const t = pointed(m, dx, dy); if (!t || t.id === a.lock) return;
      a.lock = t.id; padFocus = t.kind === 'hero' ? t.id : 0; strike(false, true);
    });
    lift(b, ev => { if (T.atk && T.atk.id === ev.pointerId) { if (T.atk.pull) ring.hidden = true; T.atk = null; b.classList.remove('down'); } });
  });

  /* enemy heroes near by: a tap on the portrait attacks that one and nobody else, another tap lets go of it */
  const foeB = [44, 26, 62, 8, 80].map(deg => mk('foe', AX + Math.cos(deg * Math.PI / 180) * 210, AY + Math.sin(deg * Math.PI / 180) * 210, 40, 'Attack this hero'));
  foeB.forEach(b => { b.hidden = true; b.addEventListener('pointerdown', ev => {
    grab(b, ev); const m = free(), e = b._e && get(b._e); if (!m || !e || e.dead) return;
    if (padFocus === e.id && now() - b._at > 600) { padFocus = 0; return; }
    padFocus = e.id; b._at = now(); say1('atk'); send({t: 'atk', id: e.id}); fx({k: 'click', x: e.x, y: e.y, col: '#ff8f8f', life: 0.4});
  }); });
  function showFoes(m) {
    const L = m.dead ? [] : G.ents.filter(e => e.kind === 'hero' && !e.dead && e.team !== m.team && seen(e) && gapTo(m, e) < 340);
    for (const b of foeB) if (b._e && !L.some(e => e.id === b._e)) { b._e = 0; b.hidden = true; }   // the others keep their place under the thumb
    for (const e of L) { if (foeB.some(b => b._e === e.id)) continue; const b = foeB.find(b => !b._e); if (b) { b._e = e.id; b.hidden = false; face(b, imgs.hero[e.hid] || ''); b.setAttribute('aria-label', 'Attack ' + e.name); } }
    for (const b of foeB) { const e = b._e && L.find(e => e.id === b._e); if (e) { b.style.setProperty('--hp', (e.hp / e.mhp).toFixed(3)); b.classList.toggle('on', padFocus === e.id); } }
  }

  /* skills */
  const at = (deg, r, size) => [AX + Math.cos(deg * Math.PI / 180) * r, AY + Math.sin(deg * Math.PI / 180) * r, size];
  const skB = [at(-5, 100, 54), at(27, 100, 54), at(59, 100, 54), at(90, 102, 54), at(14, 158, 46), at(36, 158, 46), at(58, 158, 46)].map(p => mk('skill', ...p, 'Skill'));
  // where a skill goes if the thumb only taps it: at the best enemy in reach, or ahead
  function autoAim(m, id) {
    const a = AIM[id], reach = a.rng || a.len, fa = m.fa || 0, ahead = T.dir || {x: Math.cos(fa), y: Math.sin(fa)}, to = r => ({x: m.x + ahead.x * r, y: m.y + ahead.y * r, id: 0});
    if (a.build) return to(Math.min(reach, 110));
    if (a.clip && T.dir) return to(reach);
    const L = G.ents.filter(e => !e.dead && enemyOf(m)(e) && (a.bld || !isBld(e)) && dist(m, e) < reach + (a.k === 'unit' ? e.r - 2 : (a.r || 0) * 0.6));
    const t = L.find(e => e.id === padFocus) || least(L.filter(e => e.kind === 'hero'), e => dist(m, e)) || least(L.filter(e => !isBld(e) && e.kind !== 'wild'), e => dist(m, e)) || least(L, e => dist(m, e));
    return t ? within(m, a, {x: t.x, y: t.y, id: t.id}) : a.k === 'unit' ? {...to(1), id: 0} : to(reach * 0.7);
  }
  const within = (m, a, p) => { const d = dist(m, p), r = (a.rng || 1e9) * 0.98; if (a.k === 'spot' && d > r) { p.x = m.x + (p.x - m.x) * r / d; p.y = m.y + (p.y - m.y) * r / d; } return p; };
  function thumbAim(m, id, dx, dy) {
    const a = AIM[id], reach = a.rng || a.len, k = Math.min(1, Math.hypot(dx, dy) / (58 * U())), d = aimDir(dx, dy), p = {x: m.x + d.x * reach * k * 0.98, y: m.y + d.y * reach * k * 0.98, id: 0};
    if (a.k !== 'unit') return p;
    const off = e => Math.acos(clamp(((e.x - m.x) * d.x + (e.y - m.y) * d.y) / Math.max(1, dist(m, e)), -1, 1));
    const t = least(G.ents.filter(e => !e.dead && enemyOf(m)(e) && (a.bld || !isBld(e)) && dist(m, e) < reach + (a.bld ? 0 : e.r) && off(e) < 0.8), e => off(e) + dist(m, e) / reach * 0.25);
    if (t) p.id = t.id; return p;
  }
  function endAim(cast) {
    const s = T.aim, m = free(), p = padAim; if (!s) return;
    T.aim = null; s.b.classList.remove('down'); pad.classList.remove('aiming'); cross.classList.remove('hot'); ring.hidden = true;
    const id = s.id; if (targ) { padAim = p; setTarg(null); } padAim = null;
    if (!cast || !m || !p) return;
    const no = cantCast(m, id); if (no) { if (CASTNO[no]) note(CASTNO[no]); return; }
    if (AIM[id].k === 'unit' && !p.id) { note(CASTNO.notarget); return; }
    send({t: 'cast', s: id, x: p.x, y: p.y, id: p.id});
  }
  skB.forEach((b, n) => {
    b.addEventListener('pointerdown', ev => {
      grab(b, ev); const m = free(), id = b._id; if (!m || !id || T.aim) return;
      const no = cantCast(m, id); if (no) { if (CASTNO[no]) note(CASTNO[no]); return; }
      if (!AIM[id]) { const t = nearestEnemy(m, 700); send({t: 'cast', s: id, x: t ? t.x : m.x, y: t ? t.y : m.y}); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 120); return; }
      const r = b.getBoundingClientRect(); T.aim = {pid: ev.pointerId, id, b, x: ev.clientX, y: ev.clientY, pull: 0};
      padAim = autoAim(m, id); setTarg('cast:' + id); b.classList.add('down'); pad.classList.add('aiming');
      ring.style.left = r.left + r.width / 2 + 'px'; ring.style.top = r.top + r.height / 2 + 'px'; ring.firstElementChild.style.transform = ''; ring.hidden = false;
    });
    b.addEventListener('pointermove', ev => {
      const s = T.aim, m = free(); if (!s || s.pid !== ev.pointerId || !m) return;
      const dx = ev.clientX - s.x, dy = ev.clientY - s.y, d = Math.hypot(dx, dy), k = Math.min(1, 58 * U() / Math.max(1, d));
      if (d > 12) s.pull = 1; if (!s.pull) return;
      s.dx = dx; s.dy = dy; padAim = thumbAim(m, s.id, dx, dy); ring.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      const c = cross.getBoundingClientRect(); s.off = Math.hypot(ev.clientX - c.left - c.width / 2, ev.clientY - c.top - c.height / 2) < c.width * 0.75; cross.classList.toggle('hot', s.off);
    });
    lift(b, (ev, up) => { if (T.aim && T.aim.pid === ev.pointerId) endAim(up && !T.aim.off); });
  });

  /* going home, looking around, shops */
  const home = $('padB'); home.addEventListener('click', () => { if (free()) runCmd(HERO_CARD.find(c => c.act === 'recall')); });
  const peek = ev => { const r = mini.getBoundingClientRect(); R3.peek({x: clamp((ev.clientX - r.left) / r.width, 0, 1) * MW, y: clamp((ev.clientY - r.top) / r.height, 0, 1) * MH}); };
  mini.addEventListener('pointerdown', ev => { if (!G) return; grab(mini, ev); peek(ev); });
  mini.addEventListener('pointermove', ev => { if (mini.hasPointerCapture(ev.pointerId)) peek(ev); });
  lift(mini, () => R3.peek(null));
  const tabs = $('shopTabs'); let lastShop = 'arms', tabKey = '';
  function buildTabs() {
    const k = G.gid + ':' + myT(); if (k === tabKey) return; tabKey = k;
    const L = Object.keys(SHOP_DEF).map(s => [s, IC(SHOP_DEF[s].icon), SHOP_DEF[s].n]).concat(BK_KINDS[myT()].map(b => ['bk:' + b, imgs.bld[b], BK_DEF[b].n]));
    tabs.innerHTML = L.map(([s, src, n]) => `<button type="button" data-shop="${s}" aria-label="${esc(n)}"><img alt="" src="${src || ''}"></button>`).join('');
  }
  const openShop = k => { root.classList.remove('sheet'); hideTip(); lastShop = k; setSel(k, k.startsWith('bk:') ? bksOf(myT(), k.slice(3)).sort((a, b) => dist(a, me()) - dist(b, me()))[0] : null); };
  tabs.addEventListener('click', ev => { const b = ev.target.closest('[data-shop]'); if (b && G) openShop(b.dataset.shop); });
  $('shopBtn').addEventListener('click', () => { if (!G) return; if (sel !== 'hero') { hideTip(); setSel('hero'); } else openShop(lastShop); });
  $('shopX').addEventListener('click', () => { hideTip(); root.classList.remove('sheet'); setSel('hero'); });

  const face = (b, src) => { if (b._src !== src) { b._src = src; b.firstElementChild.src = src; } };
  const cool = (b, frac, secs) => { b.children[1].style.setProperty('--cd', frac.toFixed(3)); const t = secs > 0.05 ? secs < 10 ? secs.toFixed(1) : String(Math.ceil(secs)) : ''; if (b.children[2].textContent !== t) b.children[2].textContent = t; };
  function drop() { if (T.aim) endAim(false); if (T.atk && T.atk.pull) ring.hidden = true; T.atk = null; T.dir = null; T.stick = null; base.classList.remove('on'); base.style.left = base.style.top = ''; knob.style.transform = ''; hitB.forEach(b => b.classList.remove('down')); R3.peek(null); }
  addEventListener('blur', drop); document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); });
  setInterval(() => {
    const m = me(); root.classList.toggle('picked', !!m && sel !== 'hero'); if (!m) { root.classList.remove('sheet'); return; }
    if (T.aim && (!free() || !targ)) endAim(false);
    if (T.aim) padAim = T.aim.pull ? thumbAim(m, T.aim.id, T.aim.dx, T.aim.dy) : autoAim(m, T.aim.id);
    if (T.atk) strike(false);
    drive(); showFoes(m); { const f = focused(m), o = m.ord && m.ord.t === 'atk' && !m.dead ? get(m.ord.id) : null; padMark = f ? f.id : o && !o.dead ? o.id : 0; R3.setHover(padMark); }
    face(hitB[0], IC('attack')); face(hitB[1], imgs.unit[UKEYS[0]] || IC('attack')); face(hitB[2], imgs.bld['tower' + (1 - myT())] || IC('attack')); pad.classList.toggle('dead', !!m.dead);
    const L = [0, 1, 2, 3, 4, 5, 6].map(s => slotSkill(m, s)).filter(id => id && SK[id].cd);
    skB.forEach((b, i) => {
      const id = L[i] || ''; if (b._id !== id) { b._id = id; b.hidden = !id; if (id) { face(b, IC(id)); b.setAttribute('aria-label', SK[id].n); b.classList.toggle('ult', PTS(id) > 2); } }
      if (id) { const left = Math.max(0, m.cds[id] || 0); cool(b, Math.min(1, left / (SK[id].cd * (m.cdr || 1))), left); b.classList.toggle('nomana', m.mp < SK[id].mp); }
    });
    face(home, IC('recall')); { const left = Math.max(0, m.recallCd - G.t); cool(home, left / 20, left); }
    if (sel !== 'hero') { buildTabs(); for (const b of tabs.children) b.classList.toggle('on', b.dataset.shop === sel); }
    $('shopBtn').classList.toggle('call', atFountain(m) && (m.ap >= 2 || m.gold >= 260) && sel === 'hero');
  }, 50);
}
cv.addEventListener('wheel', ev => { ev.preventDefault(); R3.zoomBy(ev.deltaY > 0 ? 1.08 : 1 / 1.08); }, {passive: false});
for (const el of [cv, $('console')]) el.addEventListener('contextmenu', e => e.preventDefault());
// in a match the right button belongs to the game, whatever lies under the mouse; only text fields and links keep the browser's menu
document.addEventListener('contextmenu', e => { if (G && !(e.target.closest && e.target.closest('input,textarea,a'))) e.preventDefault(); });
if (!TOUCH) mini.addEventListener('pointerdown', pressMini);
if (!TOUCH) mini.addEventListener('pointermove', ev => { if (chord(ev)) pressMini(ev); });
function pressMini(ev) {
  const m = me(); if (!m || m.dead || G.over || G.paused || castId()) return;
  const r = mini.getBoundingClientRect();
  bark(targ === 'amove' ? 'atk' : 'move');
  send({t: 'move', a: targ === 'amove' ? 1 : 0, x: (ev.clientX - r.left) / r.width * MW, y: (ev.clientY - r.top) / r.height * MH}); setTarg(null);
}
addEventListener('keydown', ev => {
  if (!G || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest('input,textarea')) return;
  const k = ev.key.toLowerCase();
  if (k === 'enter' && NET) { openChat(ev.shiftKey); ev.preventDefault(); return; }
  if (k === 'tab') { if (!ev.repeat) showScore(true); ev.preventDefault(); return; }
  if (k === 'escape' && !$('score').hidden) { showScore(false); ev.preventDefault(); return; }
  if (k === 'escape' && targ) { setTarg(null); ev.preventDefault(); return; }
  if (k === 'escape' || k === 'f1') { if (k === 'f1') bark('sel'); if (sel !== 'hero') setSel('hero'); else if (anyPanel()) closePanels(); else if (k === 'escape') { if (NET) menuOpen = !menuOpen; else setPause(!G.paused); } ev.preventDefault(); return; }
  if (k === 'p' || k === 'f10') { setPause(!G.paused); ev.preventDefault(); return; }
  if (k === 'f9') { togglePanel('quests'); ev.preventDefault(); return; }
  if (k === 'f11') { togglePanel('allies'); ev.preventDefault(); return; }
  if (k === 'f12') { togglePanel('logp'); ev.preventDefault(); return; }
  if (G.paused) return;
  if (k >= '1' && k <= '6') { useInv(+k - 1); ev.preventDefault(); return; }
  const byKey = l => l.find(c => c && c.key && c.key.toLowerCase() === k);
  const c = byKey(card()) || ('mshab'.includes(k) ? byKey(HERO_CARD) : null);   // the hero still obeys while a shop is open, unless the shop uses the key
  if (!c) return;
  if (ev.repeat) { ev.preventDefault(); return; }   // a key held a little too long counts once
  if ('shba'.includes(k)) { steer = null; hover(); }   // stop, hold, recall and attack-move replace the held walk
  if (c.act === 'stop') stopKey = ev.code || 'KeyS';
  runCmd(c); ev.preventDefault();
});
// Stop held down keeps the hero from attacking by itself until the key is let go
let stopKey = '';
function freeStop() { if (!stopKey) return; stopKey = ''; send({t: 'unstop'}); }
addEventListener('keyup', ev => { if (stopKey && (ev.code || 'KeyS') === stopKey) freeStop(); });
addEventListener('blur', freeStop);

/* ----- commands from this player ----- */
// Everything the player does is sent as a command; the network layer (when playing online) replaces how it is delivered.
let menuOpen = false;
let NET = null;   // the online session, when playing online (net.js)
function send(c) { if (!G || G.over || !G.me) return; if (/^(move|atk|cast|recall|stop|hold)$/.test(c.t)) lookAway(); c.h = G.me; if (NET) NET.sendCmd(c); else queueCmd(c); }
/* ----- chat (online) ----- */
let chatAll = false;
function openChat(all) {
  chatAll = !!all; const w = $('chatw'), i = $('chatIn');
  w.hidden = false; $('chatTo').textContent = chatAll ? 'To everyone:' : 'To your team:'; i.value = ''; i.focus();
}
$('chatIn').addEventListener('keydown', ev => {
  if (ev.key === 'Enter') { const t = $('chatIn').value; if (t.trim() && NET) NET.say(t, chatAll || ev.shiftKey); $('chatw').hidden = true; $('chatIn').blur(); ev.preventDefault(); }
  else if (ev.key === 'Escape') { $('chatw').hidden = true; $('chatIn').blur(); ev.preventDefault(); }
  ev.stopPropagation();
});
$('chatIn').addEventListener('blur', () => { $('chatw').hidden = true; });
function showChat(m) {
  if (!G) return;
  if (m.sys) { say(m.text, 'hot', {to: G.me}); return; }
  say(`${m.all ? '[All] ' : ''}${m.from}: ${m.text}`, '', {to: G.me, chat: m.team});
}
cmdHook = (c, r) => {
  if (c.h !== G.me) return;
  switch (c.t) {
    case 'buy': bought(c.v, r); break;
    case 'use': if (r === 'cooldown') note('Item is not ready yet.'); else if (r === 'full') note('Already full.'); else if (!r) R3.sfx('cast'); refreshTip(); break;
    case 'sell': if (r) note(r); else { say(`Sold ${c.nm || 'item'}.`, 'ok'); R3.sfx('coin'); } refreshTip(); hud(); break;
    case 'cast': if (CASTNO[r]) note(CASTNO[r]); break;
    case 'learn': learned(c.s, r); break;
    case 'forget': if (r) note(r); else { say(`You forgot ${SK[c.s].n}. +${c.pts} skill points.`, 'ok'); R3.sfx('coin'); } cardCache = null; refreshTip(); hud(); break;
    case 'recall': if (r) note(r); else say('Recalling home in 3 seconds. Moving or being attacked cancels it.'); break;
  }
};

/* ----- loop ----- */
const TICK = 1 / 30; let tickAcc = 0;
// where things stood one tick ago, so the picture can glide between ticks instead of stepping 30 times a second
const prevPos = new Map(), prevProj = new WeakMap();
function snapPrev() {
  prevPos.clear(); for (const e of G.ents) if (!e.dead) prevPos.set(e.id, [e.x, e.y]);
  for (const p of G.proj) prevProj.set(p, [p.x, p.y]);
}
// while your hero is down: a large countdown in the upper middle of the picture, and the same number on the portrait
let fallenAll = 0, fallenN = -1;
function showFallen() {
  const m = me(), on = !!(m && m.dead && !G.over), left = on ? Math.max(0, m.respawn - G.t) : 0, n = on ? Math.ceil(left) : -1;
  if ($('fallen').hidden === on) { $('fallen').hidden = !on; $('heroBtnR').hidden = !on; fallenAll = left; }
  if (!on) { fallenN = -1; return; }
  $('fallenF').style.width = (fallenAll > 0 ? Math.min(100, 100 * left / fallenAll) : 0) + '%';
  if (n === fallenN) return;
  fallenN = n; $('fallenN').textContent = n; $('heroBtnR').textContent = n; $('fallen').classList.toggle('soon', n <= 3);
  if (n > 0 && n <= 3) R3.sfx('tick');
}
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0); lastTs = ts;
  // the game advances in fixed ticks (TICK) so every player's copy steps identically; leftover time carries over
  if (NET) netStep(dt, false);
  else if (G && !G.over && !G.paused) { tickAcc += dt; while (tickAcc >= TICK) { snapPrev(); update(TICK); tickAcc -= TICK; } }
  if (NET && G) {
    // online the menu never stops the game; only a pause (P) does, for everyone
    const p = !!G.paused && !G.over, show = (p || menuOpen) && !G.over;
    if ($('paused').hidden === show) $('paused').hidden = !show;
    if (show) {
      const by = get(G.pauseBy), t = p ? 'Paused' : 'Menu', w = p ? (by ? `${by.pn || by.name} paused the game. Anyone can resume. Your pauses left: ${me().pauses}.` : '') : `The game goes on while this menu is open. P pauses it for everyone (${me().pauses} left).`;
      if ($('pauseT').textContent !== t) $('pauseT').textContent = t;
      if ($('pauseWho').textContent !== w) $('pauseWho').textContent = w;
      const r = p ? 'Resume' : 'Back to the game'; if ($('resume').textContent !== r) $('resume').textContent = r;
    }
  }
  if (castId()) { const q = me(), id = castId(); if (!q || q.dead || G.over || !tierOf(q, id)) setTarg(null); }
  const vg = viewG(); lookStep(vg); R3.setAim(aimView(vg));
  R3.frame(vg, G ? G.me : 0, G && G.paused ? 0 : dt, ts / 1000); signs();
  const m = me();
  if (VALE.beforePortrait) VALE.beforePortrait();
  if (m && !TOUCH) portrait(m);
  // walking out of a shop's reach lets go of it; a shop selected from afar stays selected, to look at the prices
  if (m && sel !== 'hero' && sel !== 'ent' && !isFount(sel)) { if (shopOpen(m)) shopIn = true; else if (shopIn) setSel('hero'); }
  if (G && sel === 'merch' && cardCache && cardCache.list.length !== G.merch.stock.length) cardCache = null;
  updateCmd(); updateInv();
  { // the recall channel bar
    const r = m && !m.dead && m.recall ? clamp(1 - (m.recall - G.t) / 3, 0, 1) : -1;
    showFallen();
    if ($('chan').hidden !== (r < 0)) $('chan').hidden = r < 0;
    if (r >= 0) $('chanF').style.width = (r * 100) + '%';
  }
  R3.setDaylight(G ? daylight(G.t) : 1);
  uiT -= dt; if (uiT <= 0) { uiT = 0.1; computeFog(); drawMini(); if (G) { hud(); onLog(); } }
  requestAnimationFrame(frame);
}
function netStep(dt, hidden) {
  if (G && !G.over && NET.phase === 'game') {
    const lim = NET.limit();
    tickAcc += dt * NET.rate(G.tick);   // slows a little when turns run short, speeds up when they pile up
    let n = 0;
    while ((tickAcc >= TICK || hidden) && G.tick < lim && n++ < 900) { snapPrev(); update(TICK); NET.afterTick(G.tick); tickAcc -= TICK; }
    if (G.tick >= lim) tickAcc = Math.min(tickAcc, TICK);
  }
  NET.pump(dt);
}
// browsers stop animation frames in a hidden tab; online the game must keep step anyway
let hidT = 0;
setInterval(() => { const n = performance.now(); if (NET && document.hidden && hidT) netStep(Math.min(5, (n - hidT) / 1000), true); hidT = n; }, 250);
// what lobby.js needs from the game
const VALE = window.VALE = {
  guideAt: null,   // where the tutorial points to (guide.js draws the arrow); the minimap shows it too
  places: {
    shops: SHOPS, fount: FOUNT, barracks: t => G.ents.filter(e => e.kind === 'barracks' && e.team === t && !e.dead),
    castle: CASTLE, lane: LANES[1], tower: t => G.ents.filter(e => e.kind === 'tower' && e.team === t && e.lane === 1),
    front: h => frontPoint(h), camps: h => CAMPS.filter((c, i) => c.team === h.team && G.camps[i].n > 0 && h.lvl + 1 >= CAMP_T[c.k].lvl),
  },
  get G() { return G; }, HEROES, imgs: () => imgs, drawIcons: () => R3.iconImages(HEROES, UKEYS, Object.keys(BK_DEF).map(k => [k, BK_DEF[k].team])), IC, esc, renderPick, showHeroDetail,
  get net() { return NET; },
  api: {
    start(seed, setup, team, slot, net) { NET = net; bldMem.clear(); newGame(null, seed, setup); G.me = G.slots[team][slot]; beginUI(); },
    G: () => G, queueCmd, hash: stateHash, heroExists: id => HEROES.some(h => h.id === id),
    snapshot, restore(s, team, slot) { restore(s); G.me = G.slots[team][slot]; bldMem.clear(); tickAcc = 0; $('pick').hidden = true; $('prepOv').hidden = ready; $('heroBtnImg').src = imgs.hero[me().hid] || ''; },
  },
  chat: showChat,
  get ready() { return ready; }, get sel() { return sel; }, get targ() { return targ; }, select: k => setSel(k),
  reveal: false, beforePortrait: null, onReady: null,
  // the tutorial (tutorial.js): the real valley with one hero in it, no waves, no enemies, always late morning
  tut: {
    begin(hid) {
      R3.unlock(); NET = null; bldMem.clear(); newGame(hid); G.tut = 1; G.log = []; G.waveT = G.merch.t = 1e9; for (const c of G.camps) c.at = 1e9;
      G.ents = G.ents.filter(e => e.kind !== 'hero' || e.id === G.me); idx = new Map(); for (const e of G.ents) idx.set(e.id, e);
      const m = me(); m.x = 376; m.y = 3115;   // always the same place, with the Hall of Arms in the picture
      beginUI();
    },
    dummy: (x, y, hp) => add({kind: 'wild', team: 2, ut: 'dummy', x, y, hx: x, hy: y, r: 13, mhp: hp, dmg: 0, ai: 9, rng: 0, ms: 0, ar: 0, bty: 0, xp: 0, role: 'melee', tgt: 0, ret: 0, fa: 2.4}),
    // soldiers of one side for the middle road only, at their barracks or (at: x, y and the next bend of the road) wherever they are needed
    wave(team, at, more) {
      const n0 = G.nid, w = G.wave, own = G.counts[team], out = [];
      G.counts[team] = Object.assign({}, own); for (const k in more) G.counts[team][k] += more[k];
      G.wave = 11; spawnWave(); G.wave = w; G.counts[team] = own;   // in the twelfth wave every kind of soldier marches
      G.ents = G.ents.filter(e => e.id < n0 || e.team === team && e.lane === 1 && out.push(e)); idx = new Map(); for (const e of G.ents) idx.set(e.id, e);
      if (at) out.forEach((e, n) => { e.x = at.x + dcos(n * 2.4) * (14 + 9 * Math.sqrt(n)); e.y = at.y + dsin(n * 2.4) * (14 + 9 * Math.sqrt(n)); e.wp = at.wp; });
    },
    soldiers: t => G.ents.filter(e => e.kind === 'creep' && e.team === t && !e.dead),
    clear(t) { for (const e of G.ents) if (e.kind === 'creep' && e.team === t) e.dead = 1; },
    camp(i) { if (!G.camps[i].n) spawnCamp(i); },
    need: xpNeed,
    ruin(e) { e.dead = 1; e.hp = 0; rebuildBlk(); },
    quit() { $('quitBtn').click(); },
  },
  // the host left: keep playing against the AI, alone
  goSolo() { if (!G) return; for (const e of G.ents) if (e.kind === 'hero' && e.id !== G.me) e.ai = 1; NET = null; G.paused = 0; },
  onHeroClick: null, onSolo: null, onLeave: null, onBack: null, menuStep,
};
// The hero screen comes first, with pictures made beforehand (tools/art/icons.js); the valley is built behind it.
let ready = false, wantHero = null;
const prep = (text, f) => { for (const id of ['prepT', 'prepT2']) $(id).textContent = text; for (const id of ['prepF', 'prepF2']) $(id).style.transform = `scaleX(${f})`; };
const breath = () => new Promise(ok => { const t = setTimeout(ok, document.hidden ? 0 : 100); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); ok(); }, 0)); });   // lets the browser paint; a hidden tab gets no frames
// waits until the hero screen is really on the screen: on a busy computer the first picture takes a while
const painted = () => new Promise(ok => {
  if (document.hidden || performance.getEntriesByName('first-contentful-paint').length) return ok();
  const t = setTimeout(ok, 1200);
  try { new PerformanceObserver((l, o) => { if (l.getEntriesByName('first-contentful-paint').length) { o.disconnect(); clearTimeout(t); ok(); } }).observe({type: 'paint', buffered: true}); } catch (e) { clearTimeout(t); setTimeout(ok, 300); }
});
async function start(d) {
  const pic = (t, ids) => Object.fromEntries(ids.map(id => [id, AV(`assets/icons/${t}/${id}.webp`)]));
  imgs = {big: Object.fromEntries(HEROES.map(h => [h.id, AV(`assets/portraits/${h.id}.webp`)])),
    hero: pic('hero', HEROES.map(h => h.id)), bld: pic('bld', Object.keys(BK_DEF).concat(['tower0', 'tower1', 'castle0', 'castle1'])),
    unit: pic('unit', UKEYS.concat(['wisp', 'turret', 'guardian', 'warden', 'clay', 'barkling', 'sporecap', 'shagtusk', 'cairn']))};
  renderPick();
  const again = () => { for (const id of ['prepT', 'prepT2']) { $(id).style.cursor = 'pointer'; $(id).addEventListener('click', () => location.reload()); } };   // an app on the home screen has no reload button, so a tap does it
  // no 3D graphics, no game: say so before anything is loaded. The usual reason on an iPhone is Lockdown Mode
  const gl = (() => { try { const c = document.createElement('canvas'), x = c.getContext('webgl2') || c.getContext('webgl'); const e = x && x.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); return !!x; } catch (e) { return false; } })();
  if (!gl) { prep(`This browser has 3D graphics (WebGL) switched off, and the game needs them.${/iP(hone|ad|od)|Mac/.test(navigator.userAgent) ? ' Lockdown Mode does that.' : ''} Tap here to try again.`, 0); again(); return; }
  let got = 0, built = 0; const show = () => {
    const f = 0.6 * got + 0.4 * built; prep(`${got < 1 ? 'Loading' : 'Building'} the valley… ${Math.round(f * 100)}%`, f);
    if (TOUCH) try { localStorage.setItem('vob.load', Math.round(f * 100)); } catch (e) {}   // taken away once the valley stands: if it is still there next time, the phone gave up at that point
  };
  if (TOUCH) try { const at = localStorage.getItem('vob.load'); if (at) $('ver').textContent += ` · last time loading stopped at ${at}%`; } catch (e) {}
  const art = R3.loadArt((n, of) => { got = n / of; show(); });   // the ground is shaped while the models are still on their way
  await painted(); await breath();
  if (TOUCH) await art;   // phones: one heavy thing at a time
  try { await buildValley(f => { built = f; show(); return breath(); }, art); }
  catch (e) {   // say so instead of standing still
    console.error(e); prep(`The valley could not be built (${Math.round((0.6 * got + 0.4 * built) * 100)}%: ${e && e.message || e}). Tap here to try again.`, 0.6 * got + 0.4 * built);
    again(); return;
  }
  try { localStorage.removeItem('vob.load'); } catch (e) {}
  ready = true; $('prep').hidden = true; $('prepOv').hidden = true;
  for (const u of Object.keys(PAINTED).map(IC).concat(Object.values(imgs.unit), Object.values(imgs.bld))) { const i = new Image(); i.src = u; imgs.kept = (imgs.kept || []).concat(i); }   // so a shop opens without blinking
  // only restore saves made with the items version (heroes carry an items field)
  if (d && d.G && d.G.map === MW && d.G.sk === 2 && !d.G.over && d.G.ak && d.G.ents.every(e => (e.kind !== 'hero' || e.str) && (e.kind !== 'barracks' || e.bk))) {
    G = d.G; G.gid = G.gid || Date.now() + ':' + Math.random(); if (G.rs === undefined) G.rs = 1; idx = new Map(); for (const e of G.ents) idx.set(e.id, e); rebuildBlk();
    $('pick').hidden = true; setPause(1); $('heroBtnImg').src = imgs.hero[me().hid] || ''; $('heroBtn').hidden = false;
  }
  if (!G) $('heroBtn').hidden = true;
  resize();
  requestAnimationFrame(frame);
  if (wantHero && !G) startSolo(wantHero);
  if (VALE.onReady) VALE.onReady();
  wantHero = null;
}
window.claude?.hot?.snapshot?.(() => ({G: G && !G.over ? G : null}));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
