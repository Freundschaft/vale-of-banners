// The music: three layers of the same piece that run side by side (tools/music/make.py), faded in and out by what
// happens around your hero. Display only: nothing in here touches the rules.
(function () {
const LEN = 24 * 4 * 60 / 88, LEAD = 0.125;   // the files hold a quarter second more on both ends; any window of this length loops without a seam
const L = {bed: null, tune: null, war: null};
let vol = 0.5, out = null, state = '', t0 = 0, hot = 0, hotT = -99;
try { const s = localStorage.getItem('vob-music'); if (s !== null && s !== '' && isFinite(+s)) vol = Math.min(1, Math.max(0, +s)); } catch (e) { /* storage is off */ }
const loud = () => R3.isMuted() ? 0 : vol * 1.1;
function begin(ac) {
  state = 'loading';
  Promise.all(Object.keys(L).map(k => fetch('assets/music/' + k + '.mp3?v=' + (window.VALE_V || '')).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => ac.decodeAudioData(b)).then(b => [k, b])))
    .then(all => {
      out = ac.createGain(); out.gain.value = loud(); out.connect(ac.destination); t0 = ac.currentTime + 0.1;
      for (const [k, b] of all) {
        const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + LEN; g.gain.value = 0; s.connect(g); g.connect(out); s.start(t0, LEAD); L[k] = g;
      }
      state = 'on';
    }).catch(() => { state = 'none'; });   // no music is no reason to stop the game
}
// 0 = quiet, 0.55 = fighting soldiers or creatures, 1 = heroes at each other's throats or the own castle in danger
function heat() {
  const G = window.VALE && VALE.G; if (!G || G.over) return 0;
  const m = G.ents.find(e => e.id === G.me); if (!m || m.dead) return 0;
  const now = performance.now() / 1000, busy = G.t - (m.atkT ?? -99) < 2.5 || G.t - (m.hurtT ?? -99) < 2.5; let h = 0;
  if (busy) h = G.ents.some(e => e.kind === 'hero' && !e.dead && e.team !== m.team && Math.hypot(e.x - m.x, e.y - m.y) < 650 && R3.visAt(e.x, e.y)) ? 1 : 0.55;
  const c = G.ents.find(e => e.kind === 'castle' && e.team === m.team); if (c && c.hp < c.mhp * 0.35) h = Math.max(h, 0.8);
  if (h >= hot) { hot = h; hotT = now; } else if (now - hotT > 7) { hot = h; hotT = now; }   // the drums do not stop at every pause for breath
  return hot;
}
setInterval(() => {
  const ac = R3.audio(); if (!ac || ac.state !== 'running') return;
  if (!state && vol > 0 && !R3.isMuted()) begin(ac);
  if (state !== 'on') return;
  const G = window.VALE && VALE.G, h = heat(), round = Math.floor((ac.currentTime - t0) / LEN), set = (g, v, s) => g.gain.setTargetAtTime(v, ac.currentTime, s);
  const hush = G && G.over && document.getElementById('end').hidden ? 0 : G && G.paused ? 0.4 : 1;   // silence for the drum roll at the end
  out.gain.setTargetAtTime(loud() * hush, ac.currentTime, hush ? 0.4 : 0.12);
  set(L.war, h, h ? 0.7 : 1.8); set(L.bed, 1 - 0.55 * h, 1);
  set(L.tune, h > 0 ? 0 : G && round % 3 === 2 ? 0 : 0.9, h ? 0.5 : 2);   // the flute rests every third time around
}, 250);
addEventListener('pointerdown', () => R3.unlock(), {once: true});   // browsers allow sound only after the first click
const sl = document.getElementById('musicVol');
if (sl) { sl.value = Math.round(vol * 100); sl.addEventListener('input', () => { vol = sl.value / 100; try { localStorage.setItem('vob-music', String(vol)); } catch (e) { /* storage is off */ } }); }
window.MUSIC = {get state() { return {state, vol, hot, gains: Object.fromEntries(Object.entries(L).map(([k, g]) => [k, g ? +g.gain.value.toFixed(2) : null]))}; }};
})();
