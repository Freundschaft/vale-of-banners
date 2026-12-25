// The heroes' voices. Display only: nothing in here touches the rules, so online games stay in step.
// assets/voice/<hero>.mp3 holds all lines of one hero in a row, lines.json says where each begins (tools/voice).
(function () {
const V = () => '?v=' + (window.VALE_V || '');
let lines = null, vol = 0.8, out = null, cur = null, lastOrder = -99, lastBy = {}, seen = new Map(), seenG = null;
const bufs = {}, lastLine = {};
try { const s = localStorage.getItem('vob-voice'); if (s !== null && s !== '' && isFinite(+s)) vol = Math.min(1, Math.max(0, +s)); } catch (e) { /* storage is off */ }

function gain() { const ac = R3.audio(); if (!ac) return null; if (!out) { out = ac.createGain(); out.gain.value = vol; out.connect(ac.destination); } return out; }
function load(hid) {
  const ac = R3.audio(); if (!ac || bufs[hid]) return;
  bufs[hid] = 'loading';
  const list = lines ? Promise.resolve() : fetch('assets/voice/lines.json' + V()).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => { lines = j; });
  list.then(() => fetch('assets/voice/' + hid + '.mp3' + V())).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
    .then(b => ac.decodeAudioData(b)).then(b => { bufs[hid] = b; }).catch(() => { bufs[hid] = 'none'; }).then(() => { if (wish === hid) greet(hid); });   // no voice is no reason to stop the game
}
// say one line of this kind; loud: 0..1; over: cut off what is being said
function say(hid, kind, loud, over) {
  const ac = R3.audio(), g = gain(), b = bufs[hid];
  if (!ac || !g || ac.state !== 'running' || R3.isMuted() || vol <= 0) return false;
  if (!b) { load(hid); return false; }
  if (typeof b === 'string' || !lines || !lines[hid]) return false;
  if (cur && !over) return false;
  const all = lines[hid].filter(l => l[0] === kind); if (!all.length) return false;
  const k = hid + kind, fresh = all.length > 1 ? all.filter(l => l !== lastLine[k]) : all, l = fresh[Math.floor(Math.random() * fresh.length)];
  lastLine[k] = l;
  if (cur) { try { cur.stop(); } catch (e) { /* already over */ } }
  const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = b; v.gain.value = loud; s.connect(v); v.connect(g);
  if (!ear) { ear = ac.createAnalyser(); ear.fftSize = 1024; } v.connect(ear); who = hid;
  s.onended = () => { if (cur === s) cur = null; }; s.start(0, l[1], l[2] + 0.12); cur = s; return true;
}
// how far the speaking hero's mouth is open, 0..1 (for the portrait beside the map)
let ear = null, who = '', wave = null;
function mouth(hid) {
  if (!cur || who !== hid || !ear) return 0;
  wave = wave || new Float32Array(ear.fftSize); ear.getFloatTimeDomainData(wave); let e = 0; for (const x of wave) e += x * x;
  return Math.min(1, Math.max(0, Math.sqrt(e / wave.length) * 4.2 - 0.25));
}
// on the hero selection: the hero you click introduces themselves; if the voice is still loading, as soon as it is there
let wish = null;
function greet(hid) {
  R3.unlock(); wish = null; const ac = R3.audio(), b = bufs[hid]; if (!ac) return;
  if (window.VALE && VALE.G) return;   // the battle has begun
  if (cur) { try { cur.stop(); } catch (e) { /* already over */ } cur = null; }
  if (!b || b === 'loading') { wish = hid; load(hid); return; }
  if (ac.state !== 'running') { ac.resume().then(() => { if (!(window.VALE && VALE.G)) say(hid, 'sel', 1, true); }); return; }
  say(hid, 'sel', 1, true);
}
const now = () => performance.now() / 1000;
const mine = () => { const G = VALE.G; return G && G.ents.find(e => e.id === G.me); };
// your own hero answers your orders, with a short breath in between so quick clicking does not turn into chatter
function bark(kind) {
  const m = mine(); if (!m || m.dead) return;
  const t = now(), wait = kind === 'learn' ? 4 : 2.5;
  if (t - Math.max(kind === 'learn' ? 0 : lastOrder, lastBy[kind] || -99) < wait) return;
  if (say(m.hid, kind, 1)) lastOrder = lastBy[kind] = t;
}
// kills, deaths and returns are read off the battle itself
setInterval(() => {
  const G = window.VALE && VALE.G; if (!G || !G.me || !R3.audio()) return;
  if (seenG !== G) { seenG = G; seen = new Map(); }
  const m = mine(); if (!m) return;
  load(m.hid);
  for (const h of G.ents) {
    if (h.kind !== 'hero') continue;
    if (bufs[m.hid] !== 'loading') load(h.hid);   // yours first, then everyone else's
    const was = seen.get(h.id), is = {k: h.kills, d: h.dead ? 1 : 0}; seen.set(h.id, is);
    if (!was || G.over) continue;
    const own = h.id === m.id, d = Math.hypot(h.x - m.x, h.y - m.y), loud = own ? 1 : 0.55 * Math.max(0, 1 - d / 1100);
    if (!own && (loud < 0.1 || !R3.visAt(h.x, h.y))) continue;   // others are only heard close by, and never from the fog
    if (is.d && !was.d) say(h.hid, 'die', loud, own);
    else if (!is.d && was.d && own) say(h.hid, 'back', 1, true);
    else if (is.k > was.k) say(h.hid, 'kill', loud, own);
  }
}, 200);

const sl = document.getElementById('voiceVol');
if (sl) { sl.value = Math.round(vol * 100); sl.addEventListener('input', () => { vol = sl.value / 100; if (out) out.gain.value = vol; try { localStorage.setItem('vob-voice', String(vol)); } catch (e) { /* storage is off */ } });
  sl.addEventListener('change', () => { const m = mine(); R3.unlock(); if (m) say(m.hid, 'sel', 1, true); }); }
const fxv = document.getElementById('sfxVol');
if (fxv) { fxv.value = Math.round(R3.sfxVol * 100); fxv.addEventListener('input', () => R3.setSfxVol(fxv.value / 100)); fxv.addEventListener('change', () => { R3.unlock(); R3.sfx('clang'); }); }
window.VOICE = {bark, greet, say, load, mouth, get state() { return {vol, bufs: Object.fromEntries(Object.entries(bufs).map(([k, b]) => [k, typeof b === 'string' ? b : +b.duration.toFixed(1)])), last: Object.assign({}, lastLine), playing: !!cur}; }};
})();
