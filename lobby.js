/* The online lobby: host or join a game, pick seats and heroes, then hand over to the game.
   Names and chat come from other players: they are only ever set as text, never as markup. */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const V = window.VALE, N = window.ValeNet;
let sess = null, peer = null, code = '', drops = 0;
const GL = window.ValeGameList ? window.ValeGameList(N.VERSION) : null;
const store = {
  get(k, ss) { try { return (ss ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } },
  set(k, v, ss) { try { (ss ? sessionStorage : localStorage).setItem(k, v); } catch (e) { /* private mode */ } },
  del(k, ss) { try { (ss ? sessionStorage : localStorage).removeItem(k); } catch (e) { /* private mode */ } },
};
let report = '';
const msg = t => { $('oMsg').textContent = t || ''; $('oFail').hidden = true; };
// nobody can fix a router from in here, so say what is going on and what helps
function noWay(r) {
  msg('Found the game, but could not connect to the host.');
  $('oWhy').textContent = r.router === 'shifting' ? 'Your network changes its address for every connection, so the host cannot reach you. This is common on mobile data and in offices.'
    : r.router === 'closed' ? 'Your network blocks the direct connections this game needs. This is common at work and at school.'
    : !r.answer ? 'The host did not answer. Their game may be closed, or asleep in the background.'
    : 'We found no problem with your network. It may be the host\'s, or one of the two blocks the connection in a way we cannot see.';
  report = r.text; $('oTips').hidden = false; $('oReport').textContent = 'Copy connection report'; $('oFail').hidden = false;
}
function missed(r) {
  msg('Somebody found your game, but could not connect to you.');
  $('oWhy').textContent = r.router === 'open' ? 'We found no problem with your network, so it may be theirs. They can try another network. If nobody can join, let someone else host.' : 'Your network makes it hard for others to reach you. Let someone else host the game.';
  report = r.text; $('oTips').hidden = true; $('oReport').textContent = 'Copy connection report'; $('oFail').hidden = false;
}
const myName = () => ($('oName').value.trim() || 'Player').slice(0, 20);

function ui() {
  return {
    welcome(token) { store.set('vale-rejoin', JSON.stringify({code, token, name: myName()}), true); },
    lobby(players, me) { drawLobby(players, me); },
    chat(m) {
      if (V.G && sess && sess.phase === 'game') V.chat(m);
      else if (m.sys) msg(m.text);
    },
    waiting(names) {
      const show = names.length > 0 && sess && sess.phase === 'game';
      $('waitOv').hidden = !show;
      if (!show) return;
      $('waitWho').textContent = `Waiting for ${names.join(', ')} to catch up. Their connection or computer is slow.`;
      $('waitDrop').hidden = true;
      if (sess.host) { clearTimeout(drops); drops = setTimeout(() => { if (!$('waitOv').hidden) $('waitDrop').hidden = false; }, 10000); }
    },
    ended(why) {
      $('waitOv').hidden = true;
      // host: the host said goodbye. lost: silence, so the game may well go on without this player, who can come back
      if (why === 'host') store.del('vale-rejoin', true);
      if (V.G && !V.G.over && sess) {
        const back = why === 'lost' && !!store.get('vale-rejoin', true);
        $('goneH').textContent = back ? 'Connection lost' : 'The host left';
        $('goneT').textContent = back ? 'The others may still be playing, and the AI looks after your hero. You can go back in, or finish this battle alone against the AI.' : 'The online game has ended. You can finish this battle against the AI.';
        $('goBack').hidden = !back; $('hostGone').hidden = false;
      } else { resetLobby(); msg(why === 'host' ? 'The host closed the game.' : 'The connection to the host was lost.'); }
      showRejoin();
    },
    error(t) { resetLobby(); msg(t); },
    status(t) { if (t) msg(t); },
  };
}

function drawLobby(players, me) {
  if (!document.body.classList.contains('inlobby')) { document.body.classList.add('inlobby'); V.showHeroDetail(document.querySelector('#roles .hero.on')?.dataset.hero || V.HEROES[0].id); }
  V.menuStep('lobby'); $('oTitle').textContent = 'Game lobby'; $('oList').hidden = true;
  if (GL && sess && sess.host) GL.announce(sess.phase === 'lobby' && !$('oPriv').checked && players.length < 10 ? code : null, myName(), players.length);
  $('oStart').hidden = true; $('oLobby').hidden = false; $('oHelp').textContent = 'Pick your hero, or leave it to chance. Click an open seat to move. Empty seats are played by the AI.';
  $('oCodeShow').textContent = code;
  const imgs = V.imgs(), mine = players.find(p => p.pid === me);
  for (const t of [0, 1]) {
    const ol = $('oT' + t); ol.textContent = '';
    for (let s = 0; s < 5; s++) {
      const p = players.find(q => q.team === t && q.slot === s), li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'oseat' + (p && p.pid === me ? ' you' : '') + (p && !p.on ? ' off' : '');
      b.disabled = !!p; b.dataset.team = t; b.dataset.slot = s;
      const hd = p && p.hid && V.HEROES.find(h => h.id === p.hid);
      if (hd && imgs.hero[hd.id]) { const im = document.createElement('img'); im.alt = ''; im.src = imgs.hero[hd.id]; b.append(im); }
      else { const ph = document.createElement('span'); ph.className = 'ph'; ph.textContent = p ? '?' : 'AI'; b.append(ph); }
      const tx = document.createElement('span'), nm = document.createElement('b'), sm = document.createElement('small');
      if (!p) b.classList.add('open');
      nm.textContent = p ? p.name + (p.pid === me ? ' (you)' : '') + (p.pid === 0 ? ' · host' : '') : 'Computer';
      sm.textContent = p ? (hd ? hd.name : 'Random hero') : 'click to sit here';
      tx.append(nm, sm); b.append(tx); li.append(b); ol.append(li);
    }
  }
  for (const b of document.querySelectorAll('#roles [data-hero]')) {
    const id = b.dataset.hero;
    b.classList.toggle('mine', !!mine && mine.hid === id);
    b.classList.toggle('taken', players.some(p => p.hid === id && p.pid !== me));
  }
  $('oGo').hidden = !(sess && sess.host);
}
function showRejoin() {
  let c = ''; try { c = JSON.parse(store.get('vale-rejoin', true)).code || ''; } catch (e) { /* none */ }
  for (const id of ['oRejoin', 'mRejoin']) { $(id).hidden = !c; $(id).textContent = 'Rejoin game ' + c; }
}
function resetLobby() {
  if (sess) { try { sess.leave(); } catch (e) { /* gone */ } }
  if (peer) { try { peer.destroy(); } catch (e) { /* gone */ } }
  sess = null; peer = null; code = '';
  if (GL) GL.announce(null);
  $('oTitle').textContent = 'Multiplayer'; $('oList').hidden = !GL;
  if ($('pick').dataset.step === 'lobby') V.menuStep('online');
  document.body.classList.remove('inlobby'); if (V.showHeroDetail) V.showHeroDetail(document.querySelector('#roles .hero.on')?.dataset.hero || V.HEROES[0].id);
  $('oStart').hidden = false; $('oLobby').hidden = true; $('oHelp').textContent = 'Host a game, join one from the list, or enter a code a friend sent you.';
  for (const b of document.querySelectorAll('#roles [data-hero]')) b.classList.remove('mine', 'taken');
  showRejoin();
}
const ERR = {
  'peer-unavailable': 'No game with that code. Check the code with the host.',
  network: 'Could not reach the matchmaking server. Check your internet connection.',
  'server-error': 'The matchmaking server is not answering. Try again in a minute.',
  'browser-incompatible': 'This browser cannot play online. Try a current Chrome, Firefox, Edge or Safari.',
};
const errText = t => ERR[t] || 'Something went wrong with the connection (' + t + '). Try again.';

function host(tries) {
  if (!window.Peer) { msg('Online play could not load. Reload the page.'); return; }
  resetLobby(); store.set('vale-name', myName()); msg('Opening a game…');
  sess = new N.Session(V.api, ui(), true, myName());
  const s = sess;
  // a host with a difficult router keeps nearly everybody out, so say so before friends try in vain
  const warn = () => N.probe().then(r => { if (sess === s && s.phase === 'lobby' && r.router !== 'open' && r.router !== 'unknown' && !r.v6 && s.players.filter(p => p.conn).length === 0 && $('oFail').hidden) msg('Careful: most players will not be able to join you, because of the network you are on. Better let someone else host.'); });
  peer = N.hostPeer((c) => { code = c; msg(''); sess.pushLobby(); warn(); },
    conn => sess && sess.accept(conn),
    t => { if (t === 'retry' && (tries || 0) < 3) host((tries || 0) + 1); else { msg(errText(t)); if (!code) resetLobby(); } },
    r => { if (sess && sess.host && sess.phase !== 'game') missed(r); });
}
function join(c, token) {
  if (!window.Peer) { msg('Online play could not load. Reload the page.'); return; }
  c = String(c || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{5}$/.test(c)) { msg('A game code has 5 letters and digits.'); $('oCode').focus(); return; }
  resetLobby(); store.set('vale-name', myName()); msg('Joining ' + c + '…'); code = c;
  sess = new N.Session(V.api, ui(), false, myName());
  const s = sess;
  peer = N.joinPeer(c, conn => { if (sess !== s) return; msg(''); s.join(conn, token); }, (t, r) => { if (sess !== s) return; resetLobby(); if (t === 'timeout') noWay(r); else msg(errText(t)); });
}

// runs once at load (game.js has already drawn the hero list by now)
function onLoad() {
  $('oName').value = store.get('vale-name') || '';
  watchList();
  const q = new URLSearchParams(location.search).get('join');
  if (q) { V.menuStep('online'); $('oCode').value = q.toUpperCase().slice(0, 5); msg('You were invited to an online game. Enter your name and press Join.'); $('oName').focus(); }
  showRejoin();
  // back into a game after a lost connection: once the valley stands, because everyone waits for a player who is still loading
  if (store.get('vale-back', true)) { store.del('vale-back', true); const t = setInterval(() => { if ($('prep').hidden) { clearInterval(t); if (!sess && !$('mRejoin').hidden) $('mRejoin').click(); } }, 200); }
}
// the list of open games: watched only in the multiplayer menu
function drawGames(list) {
  const ul = $('oGames'); ul.textContent = '';
  for (const g of list) {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), p = document.createElement('span');
    b.type = 'button'; b.className = 'ogame'; b.dataset.code = g.c;
    n.textContent = g.n + "'s game"; p.textContent = g.p + ' of 10 players · ' + g.c;
    b.append(n, p); li.append(b); ul.append(li);
  }
  $('oNone').hidden = list.length > 0;
  $('oNone').textContent = GL && GL.connected() ? 'No open games right now. Host one and invite friends.' : 'Looking for open games…';
}
function watchList() {
  if (!GL) { $('oList').hidden = true; return; }
  const want = !$('pick').hidden && $('pick').dataset.step === 'online' && !sess;
  if (want && !browsing) { browsing = true; GL.browse(drawGames); drawGames(GL.list()); }
  else if (!want && browsing) { browsing = false; GL.stopBrowsing(); }
  else if (browsing) drawGames(GL.list());
}
let browsing = false;
setInterval(watchList, 2000);
$('oGames').addEventListener('click', e => { const b = e.target.closest('.ogame'); if (b) join(b.dataset.code); });
$('oRefresh').addEventListener('click', () => { if (browsing) { GL.stopBrowsing(); browsing = false; } watchList(); });
$('oPriv').addEventListener('change', () => { if (sess && sess.host && sess.phase === 'lobby') sess.pushLobby(); });
V.onHeroClick = hid => {
  if (!sess) return false;
  if (sess.phase === 'lobby') { const m = sess.mine(); sess.want({hid: m && m.hid === hid ? null : hid}); }
  return true;
};
V.onLeave = () => { store.del('vale-rejoin', true); $('waitOv').hidden = true; resetLobby(); };

$('oHost').addEventListener('click', () => host(0));
$('oJoin').addEventListener('click', () => join($('oCode').value));
$('oCode').addEventListener('keydown', e => { if (e.key === 'Enter') join($('oCode').value); });
$('oRejoin').addEventListener('click', () => { try { const r = JSON.parse(store.get('vale-rejoin', true)); if (r.name) $('oName').value = r.name; join(r.code, r.token); } catch (e) { store.del('vale-rejoin', true); showRejoin(); } });
$('mRejoin').addEventListener('click', () => { V.menuStep('online'); $('oRejoin').click(); });
$('mOnline').addEventListener('click', () => { msg(''); watchList(); });
V.onBack = () => { if (sess) resetLobby(); msg(''); };   // also stops an attempt to join
$('oReport').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(report); $('oReport').textContent = 'Copied'; } catch (e) { window.prompt('Copy this report:', report); }
});
$('oLeave').addEventListener('click', () => { store.del('vale-rejoin', true); resetLobby(); msg(''); });
$('oGo').addEventListener('click', () => { if (sess && sess.host) { sess.startGame(); if (GL) GL.announce(null); } });
$('oCopy').addEventListener('click', async () => {
  const url = location.origin + location.pathname + '?join=' + code;
  try { await navigator.clipboard.writeText(url); msg('Invite link copied. Send it to your friends.'); }
  catch (e) { msg('Invite link: ' + url); }
});
for (const t of [0, 1]) $('oT' + t).addEventListener('click', e => { const b = e.target.closest('.oseat'); if (b && !b.disabled && sess) sess.want({team: +b.dataset.team, slot: +b.dataset.slot}); });
$('waitDrop').addEventListener('click', () => { if (sess && sess.host) sess.dropWaiting(); $('waitDrop').hidden = true; });
$('goBack').addEventListener('click', () => { store.set('vale-back', '1', true); location.reload(); });
$('goSolo').addEventListener('click', () => { store.del('vale-rejoin', true); $('hostGone').hidden = true; V.goSolo(); sess = null; resetLobby(); });
$('goMenu').addEventListener('click', () => { store.del('vale-rejoin', true); $('hostGone').hidden = true; $('quitBtn').click(); });
addEventListener('pagehide', () => { if (sess) sess.bye(); });
onLoad();
})();
