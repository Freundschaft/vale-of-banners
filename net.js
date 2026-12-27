/* Vale of Banners multiplayer: lockstep over PeerJS.
   Every player runs the whole game. Only commands travel. The host collects everyone's commands into numbered
   turns (one every TPT ticks) and sends each turn to all players; a turn's commands run DELAY turns later on every
   copy at the same tick, so all copies stay identical. Nobody may simulate past the last turn they have.
   The core (Session) knows nothing about PeerJS or the page, so it can be tested with fake connections in Node. */
(function (root) {
'use strict';
const VERSION = 'vale-mp-22';
const TPT = 2;          // ticks per turn (15 turns a second)
const DELAY = 3;        // a turn's commands run this many turns after it is sent
const HASH_EVERY = 90;  // compare game fingerprints every 3 seconds
const ACK_EVERY = 6;    // players tell the host how far they are every 6 ticks
const SILENT = 8000;     // a player everyone waits for and who has not been heard for so long (ms) is handed to the AI; they can come back
const STALL = 75;       // the host waits when a player is this many ticks behind (2.5 s)
const AT = n => (n + DELAY) * TPT + 1;          // the tick on which turn n's commands run
const LIMIT = n => (n + 1 + DELAY) * TPT;       // with turn n in hand, a copy may run up to this tick

const rid = n => { let s = ''; const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for (let i = 0; i < n; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);

/* api: the game, as the session needs it
     start(seed, setup, team, slot)  begin a new game as the hero in that slot
     G()                              the game state
     queueCmd(c, at)                  run command c at tick at
     hash()                           fingerprint of the state
     snapshot() / restore(s, team, slot)
     heroIds                          G.slots
   ui: what the page shows (all optional)
     lobby(players, me, session), chat(msg), status(text), waiting(names), ended(reason), error(text) */
function Session(api, ui, isHost, name) {
  this.api = api; this.ui = ui || {}; this.host = !!isHost; this.name = clean(name, 20) || 'Player';
  this.phase = 'lobby'; this.players = []; this.me = null; this.limitTick = DELAY * TPT; this.next = 0;
  this.inbox = []; this.acc = 0; this.hashes = new Map(); this.theirs = new Map(); this.waitingFor = []; this.waitSince = 0;
  this.code = null; this.conn = null; this.token = null; this.lastAck = 0;
  if (this.host) { this.pid = 0; this.players.push({pid: 0, name: this.name, team: 0, slot: 0, hid: null, on: 1, conn: null, tick: 0}); this.me = 0; this.nextPid = 1; }
}
const S = Session.prototype;
S.limit = function () { return this.limitTick; };
S.mine = function () { return this.players.find(p => p.pid === this.me); };
S.heroOf = function (p) { const G = this.api.G(); return G && G.slots ? G.slots[p.team][p.slot] : 0; };
S.lobbyView = function () { return this.players.map(p => ({pid: p.pid, name: p.name, team: p.team, slot: p.slot, hid: p.hid, on: p.on})); };
S._ui = function (k, ...a) { if (this.ui[k]) this.ui[k](...a); };

/* ---------------- host ---------------- */
S.accept = function (conn) {   // a new connection reached the host
  conn.onData(m => this.fromPlayer(conn, m));
  conn.onClose(() => this.lost(conn));
};
S.send1 = function (p, m) { if (p.conn && p.on) try { p.conn.send(m); } catch (e) { console.error('could not send', m.t, e); } };   // a closed connection is dealt with by its close handler
S.toAll = function (m) { for (const p of this.players) if (p.pid !== this.me) this.send1(p, m); };
S.freeSlot = function (team) { for (let s = 0; s < 5; s++) if (!this.players.some(p => p.team === team && p.slot === s)) return s; return -1; };
S.pushLobby = function () { const v = this.lobbyView(); this.toAll({t: 'lobby', players: v}); this._ui('lobby', v, this.me, this); };
S.fromPlayer = function (conn, m) {
  if (!m || typeof m !== 'object') return;
  let p = this.players.find(q => q.conn === conn);
  if (p) p.heard = Date.now();
  if (m.t === 'hello') {
    if (p) return;   // signed in already
    if (m.v !== VERSION) { conn.send({t: 'err', msg: 'This game runs a different version. Reload the page (Ctrl+F5) and try again.'}); setTimeout(() => conn.close(), 500); return; }
    const back = m.token && this.players.find(q => q.token === m.token) || m.j && this.players.find(q => q.j === m.j);   // j: the same attempt to join, arriving a second time
    if (back) {   // a player who dropped out comes back
      if (back.conn && back.conn !== conn) try { back.conn.close(); } catch (e) { /* gone already */ }
      back.conn = conn; back.on = 1; back.tick = 0; back.heard = Date.now();
      conn.send({t: 'welcome', pid: back.pid, token: back.token});
      if (this.phase === 'game') this.rejoin(back); else this.pushLobby();
      return;
    }
    if (this.phase !== 'lobby') { conn.send({t: 'err', msg: 'That game has already started.'}); setTimeout(() => conn.close(), 500); return; }
    if (this.players.length >= 10) { conn.send({t: 'err', msg: 'That game is full.'}); setTimeout(() => conn.close(), 500); return; }
    const n0 = this.players.filter(q => q.team === 0).length, n1 = this.players.length - n0, team = n1 < n0 ? 1 : 0;
    p = {pid: this.nextPid++, name: clean(m.name, 20) || 'Player', team, slot: this.freeSlot(team), hid: null, on: 1, conn, tick: 0, token: rid(16), j: m.j ? String(m.j).slice(0, 20) : null, heard: Date.now()};
    this.players.push(p);
    conn.send({t: 'welcome', pid: p.pid, token: p.token});
    this._ui('chat', {sys: 1, text: `${p.name} joined.`});
    this.pushLobby();
    return;
  }
  if (!p) return;
  switch (m.t) {
    case 'pick': this.pick(p, m); break;
    case 'cmd': {
      if (this.phase !== 'game' || !m.c || typeof m.c !== 'object' || JSON.stringify(m.c).length > 400) return;
      const c = Object.assign({}, m.c, {h: this.heroOf(p)});   // a player only ever commands their own hero
      if (c.t === 'ai') return;
      this.inbox.push(c); break;
    }
    case 'ack': p.tick = +m.tick || 0; break;
    case 'hash': this.checkHash(p, +m.tick, m.h); break;
    case 'chat': this.chat(p, m); break;
    case 'bye': { const c = p.conn; this.lost(c); try { c.close(); } catch (e) { /* closed */ } break; }
  }
};
S.pick = function (p, m) {
  if (this.phase !== 'lobby') return;
  if (m.team === 0 || m.team === 1) {
    const slot = m.slot >= 0 && m.slot < 5 && !this.players.some(q => q !== p && q.team === m.team && q.slot === m.slot) ? m.slot : (p.team === m.team ? p.slot : this.freeSlot(m.team));
    if (slot >= 0) { p.team = m.team; p.slot = slot; }
  }
  if ('hid' in m) p.hid = m.hid && !this.players.some(q => q !== p && q.hid === m.hid) && this.api.heroExists(m.hid) ? m.hid : null;
  this.pushLobby();
};
S.lost = function (conn) {
  const p = this.players.find(q => q.conn === conn); if (!p) return;
  p.on = 0; p.conn = null;
  if (this.phase === 'lobby') { this.players = this.players.filter(q => q !== p); this.pushLobby(); this._ui('chat', {sys: 1, text: `${p.name} left.`}); return; }
  this.inbox.push({t: 'ai', on: 1, h: this.heroOf(p)});   // the AI plays their hero until they come back
  this._ui('chat', {sys: 1, text: `${p.name} lost the connection. The AI plays their hero until they rejoin.`});
};
S.dropWaiting = function () { for (const p of this.players) if (this.waitingFor.includes(p.pid) && p.conn) { const c = p.conn; this.lost(c); try { c.close(); } catch (e) { /* closed */ } } };
S.startGame = function () {
  if (!this.host || this.phase !== 'lobby') return;
  const seed = (Math.random() * 4294967296) >>> 0;
  const setup = {picks: [[null, null, null, null, null], [null, null, null, null, null]], names: [[null, null, null, null, null], [null, null, null, null, null]]};
  for (const p of this.players) { setup.picks[p.team][p.slot] = p.hid; setup.names[p.team][p.slot] = p.name; }
  this.seed = seed; this.setup = setup; this.phase = 'game';
  this.toAll({t: 'start', seed, setup, players: this.lobbyView()});
  this.begin();
};
S.rejoin = function (p) {
  const G = this.api.G();
  this.send1(p, {t: 'start', seed: this.seed, setup: this.setup, players: this.lobbyView(), rejoin: 1});
  this.send1(p, {t: 'snap', s: this.api.snapshot(), next: this.next, limit: this.limitTick});
  p.tick = G.tick;
  this.inbox.push({t: 'ai', on: 0, h: this.heroOf(p)});
};
// the host's clock: one turn every TPT ticks of real time, unless someone has fallen too far behind
S.pump = function (dt) {
  if (!this.host) {   // a player: a host that has gone quiet for 12 seconds is gone
    if (this.phase === 'game' && this.heard && Date.now() - this.heard > 12000) { this.phase = 'ended'; this._ui('ended', 'lost', this); }
    return;
  }
  if (this.phase !== 'game') return;
  if (!this.pinged || Date.now() - this.pinged > 2000) { this.pinged = Date.now(); this.toAll({t: 'ping'}); }
  const G = this.api.G(); if (!G || G.over) return;
  const behind = this.players.filter(p => p.pid !== this.me && p.on && this.limitTick - p.tick > STALL);
  if (this.limitTick - G.tick > STALL) behind.push(this.mine());
  for (const p of behind) if (p.conn && Date.now() - (p.heard || 0) > SILENT) { const c = p.conn; this.lost(c); try { c.close(); } catch (e) { /* closed */ } }
  const ids = behind.filter(p => p.on).map(p => p.pid);
  if (ids.join() !== this.waitingFor.join()) {
    this.waitingFor = ids; this.waitSince = Date.now();
    const names = behind.filter(p => p.on).map(p => p.name); this.toAll({t: 'wait', names}); this._ui('waiting', names, this);
  }
  if (ids.length) return;
  // the host's own copy runs in real time; it releases turns as it goes, always keeping DELAY+1 turns in hand,
  // so after a wait everyone resumes smoothly instead of the host stepping right at the edge from then on
  let n = 0;
  while (this.limitTick - G.tick < (DELAY + 1) * TPT && n++ < 60) this.issue();
};
// how fast a player's copy should run: a little slower when its turns are running out, a little faster when they
// pile up, so late turns cause a slight slow-down instead of a freeze. The host's copy is the clock: always 1.
S.rate = function (tick) {
  if (this.host) return 1;
  const b = this.limitTick - tick, target = DELAY * TPT + 1;
  return Math.max(0.75, Math.min(1.5, 1 + (b - target) * 0.06));
};
S.issue = function () {
  const m = {t: 'turn', n: this.next, c: this.inbox}; this.inbox = [];
  this.toAll(m); this.apply(m);
};

/* ---------------- both ---------------- */
S.apply = function (m) {
  if (m.n !== this.next) return;   // turns arrive in order on a reliable channel; anything else is stale
  const at = AT(m.n);
  for (const c of m.c) this.api.queueCmd(c, at);
  this.next = m.n + 1; this.limitTick = LIMIT(m.n);
};
S.begin = function () {
  const p = this.mine();
  this.api.start(this.seed, this.setup, p.team, p.slot, this);
  this.limitTick = DELAY * TPT; this.next = 0; this.acc = 0; this.hashes.clear(); this.theirs.clear();
  this._ui('status', '');
};
S.afterTick = function (tick) {
  if (this.phase !== 'game') return;
  if (tick % HASH_EVERY === 0) {
    const h = this.api.hash();
    if (this.host) { this.hashes.set(tick, h); this.compare(tick); if (this.hashes.size > 40) this.hashes.delete(this.hashes.keys().next().value); }
    else this.conn.send({t: 'hash', tick, h});
  }
  if (!this.host && tick - this.lastAck >= ACK_EVERY) { this.lastAck = tick; this.conn.send({t: 'ack', tick}); }
  if (this.host) this.mine().tick = tick;
};
S.checkHash = function (p, tick, h) {
  if (!this.theirs.has(tick)) this.theirs.set(tick, []);
  this.theirs.get(tick).push({pid: p.pid, h});
  this.compare(tick);
  if (this.theirs.size > 40) this.theirs.delete(this.theirs.keys().next().value);
};
S.compare = function (tick) {
  const mine = this.hashes.get(tick), list = this.theirs.get(tick);
  if (mine === undefined || !list) return;
  for (const x of list) if (x.h !== mine) {
    const p = this.players.find(q => q.pid === x.pid); if (!p || !p.on) continue;
    this.desyncs = (this.desyncs || 0) + 1;
    this._ui('chat', {sys: 1, text: `${p.name}'s game drifted out of step and was repaired.`});
    this.send1(p, {t: 'snap', s: this.api.snapshot(), next: this.next, limit: this.limitTick});
    p.tick = this.api.G().tick;
  }
  this.theirs.delete(tick);
};
// chat: team chat goes to your side only, all chat to everyone
S.say = function (text, all) {
  text = clean(text, 200); if (!text) return;
  if (this.host) this.chat(this.mine(), {text, all}); else this.conn.send({t: 'chat', text, all: !!all});
};
S.chat = function (p, m) {
  const text = clean(m.text, 200); if (!text) return;
  const msg = {t: 'chat', from: p.name, team: p.team, all: !!m.all, text};
  for (const q of this.players) if (msg.all || q.team === p.team) { if (q.pid === this.me) this._ui('chat', msg); else this.send1(q, msg); }
};
// the page is closing: say so, so the others don't wait for the connection to time out
S.bye = function () {
  try { if (this.host) this.toAll({t: 'bye'}); else if (this.conn) this.conn.send({t: 'bye'}); } catch (e) { /* closing anyway */ }
};
S.leave = function () {
  if (this.phase !== 'ended') this.bye();
  this.phase = 'ended';
  if (this.host) for (const p of this.players) if (p.conn) try { p.conn.close(); } catch (e) { /* closed */ }
  if (this.conn) try { this.conn.close(); } catch (e) { /* closed */ }
};

/* ---------------- player (not host) ---------------- */
S.join = function (conn, token) {
  this.conn = conn; this.token = token || null;
  conn.onData(m => this.fromHost(m));
  conn.onClose(() => { if (this.conn === conn && this.phase !== 'ended') { this.phase = 'ended'; this._ui('ended', 'lost', this); } });   // no goodbye: perhaps only this player's connection failed
  conn.send({t: 'hello', v: VERSION, name: this.name, token: this.token, j: this.j = this.j || rid(12)});
};
S.fromHost = function (m) {
  if (!m || typeof m !== 'object') return;
  this.heard = Date.now();
  switch (m.t) {
    case 'bye': if (this.phase !== 'ended') { this.phase = 'ended'; this._ui('ended', 'host', this); } break;
    case 'welcome': this.me = m.pid; this.token = m.token; this._ui('welcome', m.token, this); break;
    case 'err': this.phase = 'ended'; this._ui('error', String(m.msg)); break;
    case 'ping': this.conn.send({t: 'pong'}); break;
    case 'lobby': this.players = m.players; this._ui('lobby', m.players, this.me, this); break;
    case 'start': this.players = m.players; this.seed = m.seed; this.setup = m.setup; this.phase = 'game'; this.begin(); break;
    case 'turn': this.apply(m); break;
    case 'snap': {
      const p = this.mine();
      this.api.restore(m.s, p.team, p.slot);
      this.next = m.next; this.limitTick = m.limit; this.lastAck = this.api.G().tick;
      break;
    }
    case 'wait': this._ui('waiting', m.names || [], this); break;
    case 'chat': this._ui('chat', m); break;
  }
};
S.want = function (m) { if (this.host) this.pick(this.mine(), m); else this.conn.send(Object.assign({t: 'pick'}, m)); };
S.sendCmd = function (c) { if (this.host) this.inbox.push(Object.assign({}, c, {h: this.heroOf(this.mine())})); else this.conn.send({t: 'cmd', c}); };

const ValeNet = {Session, VERSION, TPT, DELAY, rid};
if (typeof module !== 'undefined') module.exports = ValeNet;
root.ValeNet = ValeNet;

/* ---------------- PeerJS: real connections in the browser ---------------- */
// The relay servers PeerJS brings along are gone, so only these two are asked: they tell a player their own public address.
const ICE = {iceServers: [{urls: 'stun:stun.l.google.com:19302'}, {urls: 'stun:stun.cloudflare.com:3478'}], sdpSemantics: 'unified-plan'};
// What kind of network is this? 'open': one outside port for everybody, direct connections usually work. 'shifting': the router
// uses another port for each destination, so the address a player passes on is wrong. 'closed': no answer from outside at all.
// Reports hold no addresses, only their kinds and numbers.
ValeNet.probe = function (ms) {
  return new Promise(done => {
    let pc; const seen = {}, r = {router: 'unknown', v4: 0, v6: 0, inside: 0};
    const end = () => {
      const ports = Object.values(seen).map(s => s.size);
      if (ports.length) r.router = Math.max(...ports) > 1 ? 'shifting' : 'open'; else if (!r.v6) r.router = 'closed';
      try { pc.close(); } catch (e) { /* closed */ }
      done(r);
    };
    try {
      pc = new RTCPeerConnection(ICE); pc.createDataChannel('x');
      pc.onicecandidate = e => {
        const f = e.candidate && e.candidate.candidate ? e.candidate.candidate.split(' ') : null; if (!f || f[2].toLowerCase() !== 'udp') return;
        const six = f[4].includes(':');
        if (f[7] === 'host') r.inside++;
        if (six && (f[7] === 'srflx' || /^[23]/.test(f[4]))) r.v6++;
        if (!six && f[7] === 'srflx') { r.v4++; const rel = f.indexOf('rport'), k = f[4] + '|' + (rel > 0 ? f[rel + 1] : ''); (seen[k] = seen[k] || new Set()).add(f[5]); }
      };
      pc.createOffer().then(o => pc.setLocalDescription(o)).catch(() => {});
    } catch (e) { r.router = 'unknown'; done(r); return; }
    setTimeout(end, ms || 4000);
  });
};
async function pairInfo(dc) {
  const pc = dc && dc.peerConnection, r = {ice: pc ? pc.iceConnectionState : 'none', answer: pc && pc.remoteDescription ? 1 : 0, here: {}, there: {}, tries: {}};
  const add = (o, k) => { o[k] = (o[k] || 0) + 1; };
  try {
    (await pc.getStats()).forEach(x => {
      if (x.type === 'local-candidate' || x.type === 'remote-candidate') add(x.type[0] === 'l' ? r.here : r.there, x.candidateType + (String(x.address || x.ip || '').includes(':') ? '6' : '') + (x.protocol === 'tcp' ? '-tcp' : ''));
      if (x.type === 'candidate-pair') add(r.tries, x.state);
    });
  } catch (e) { /* no numbers then */ }
  return r;
}
const flat = o => Object.keys(o).sort().map(k => k + ':' + o[k]).join(' ') || 'none';
async function connReport(side, dc, probe) {
  const [p, i] = await Promise.all([probe, pairInfo(dc)]);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '', b = (/(Edg|OPR|Firefox|FxiOS|CriOS|Chrome|Version)\/(\d+)/.exec(ua) || []), os = (/(iPhone|iPad|Android|Windows|Mac OS X|CrOS|Linux)/.exec(ua) || [])[1] || '?';
  const mob = typeof navigator !== 'undefined' && navigator.connection && navigator.connection.type || '';
  return {side, router: p.router, answer: i.answer, v6: p.v6 > 0, text: `Vale of Banners connection report | ${VERSION} | ${side} | ${os} ${b[1] || '?'} ${b[2] || ''}${mob ? ' ' + mob : ''} | router ${p.router}, IPv6 ${p.v6 ? 'yes' : 'no'}, outside ${p.v4}, inside ${p.inside} | ${i.ice}, answer ${i.answer ? 'yes' : 'no'} | here ${flat(i.here)} | there ${flat(i.there)} | tries ${flat(i.tries)}`};
}
// Peer ids are 'vale-' plus a random code; nothing about the player travels to the PeerJS server.
function wrap(dc) {
  const c = {dc, send: m => dc.send(m), close: () => dc.close(), onData: f => dc.on('data', f), onClose: f => { let done = 0; const g = () => { if (!done) { done = 1; f(); } }; dc.on('close', g); dc.on('error', g); }};
  return c;
}
ValeNet.hostPeer = function (onReady, onConn, onError, onMiss) {
  const code = rid(5), peer = new root.Peer('vale-' + code, {debug: 0, config: ICE});
  peer.on('open', () => onReady(code, peer));
  peer.on('connection', dc => { let known = 0;
    if (onMiss) setTimeout(() => { if (!known && !peer.destroyed) connReport('host', dc, ValeNet.probe()).then(r => { if (!known && !peer.destroyed) onMiss(r); }); }, 11000);
    dc.on('open', () => { if (!known) { known = 1; onConn(wrap(dc)); } }); });
  peer.on('error', e => onError(e && e.type === 'unavailable-id' ? 'retry' : (e && e.type) || 'error', e));
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* the open games keep running without the signalling server */ } });
  return peer;
};
ValeNet.joinPeer = function (code, onConn, onError) {
  const peer = new root.Peer({debug: 0, config: ICE});
  let opened = false;
  peer.on('open', () => {
    const dc = peer.connect('vale-' + code.toUpperCase(), {reliable: true});
    dc.on('open', () => { if (!opened) { opened = true; onConn(wrap(dc), peer); } });
    let probe; setTimeout(() => { if (!opened && !peer.destroyed) probe = ValeNet.probe(); }, 10000);
    setTimeout(() => { if (!opened && !peer.destroyed) connReport('player', dc, probe || ValeNet.probe()).then(r => { if (!opened && !peer.destroyed) onError('timeout', r); }); }, 15000);
  });
  peer.on('error', e => onError((e && e.type) || 'error', e));
  return peer;
};
})(typeof window !== 'undefined' ? window : globalThis);
