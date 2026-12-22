// Vale of Banners: the list of open online games.
// PeerJS's free server cannot list who is online, so hosts post their game code to a free public
// MQTT broker every 20 seconds, and at once whenever someone opens the list and asks. When a host's
// page closes, the broker posts an empty message for it (the MQTT "last will"), which removes the game;
// the host also removes it when the game starts or the lobby closes.
// Only the game code, the host's chosen name and the number of players are posted.
(function () {
'use strict';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();

function str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
function len(n) { const out = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0); return out; }
function packet(type, body) { return new Uint8Array([type, ...len(body.length), ...body]); }

// A tiny MQTT 3.1.1 client over WebSocket: connect (with an optional last will), subscribe, publish at QoS 0.
function Client(onMsg, will, onUp) {
  let ws = null, bi = 0, ping = null, closed = false, retry = null, pid = 1;
  const subs = [];
  const id = 'vale-' + Math.random().toString(36).slice(2, 12);
  function open() {
    if (closed) return;
    const url = BROKERS[bi % BROKERS.length];
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { later(); return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      let flags = 0x02; const pay = [...str(id)];
      if (will) { flags |= 0x04; pay.push(...str(will.topic), ...str(will.msg || '')); }
      ws.send(packet(0x10, [...str('MQTT'), 4, flags, 0, 60, ...pay]));
    };
    let buf = new Uint8Array(0);
    ws.onmessage = ev => {
      const add = new Uint8Array(ev.data), nb = new Uint8Array(buf.length + add.length); nb.set(buf); nb.set(add, buf.length); buf = nb;
      for (;;) {
        if (buf.length < 2) return;
        let n = 0, mul = 1, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) * mul; mul *= 128; } while (b & 128);
        if (buf.length < i + n) return;
        handle(buf[0], buf.subarray(i, i + n)); buf = buf.slice(i + n);
      }
    };
    ws.onclose = ws.onerror = () => { if (ping) clearInterval(ping); ping = null; if (ws) { ws.onclose = ws.onerror = ws.onmessage = null; ws = null; bi++; later(); } };
  }
  function later() { if (!closed && !retry) retry = setTimeout(() => { retry = null; open(); }, 3000); }
  function handle(h, body) {
    const t = h >> 4;
    if (t === 2) {   // CONNACK
      if (body[1] !== 0) { ws.close(); return; }
      ping = setInterval(() => { if (ws && ws.readyState === 1) ws.send(new Uint8Array([0xc0, 0])); }, 30000);
      for (const s of subs) sendSub(s);
      if (onUp) onUp();
    } else if (t === 3) {   // PUBLISH
      const tl = (body[0] << 8) | body[1], topic = dec.decode(body.subarray(2, 2 + tl));
      let p = 2 + tl; if ((h >> 1) & 3) p += 2;
      onMsg(topic, dec.decode(body.subarray(p)));
    }
  }
  function sendSub(f) { const k = pid++ & 0xffff || 1; ws.send(packet(0x82, [k >> 8, k & 255, ...str(f), 0])); }
  open();
  return {
    sub(f) { subs.push(f); if (ws && ws.readyState === 1 && ping) sendSub(f); },
    pub(topic, msg, retain) { if (ws && ws.readyState === 1 && ping) { ws.send(packet(0x30 | (retain ? 1 : 0), [...str(topic), ...enc.encode(msg)])); return true; } return false; },
    ready: () => !!(ws && ws.readyState === 1 && ping),
    close() { closed = true; if (retry) clearTimeout(retry); if (ping) clearInterval(ping); if (ws) { try { ws.send(new Uint8Array([0xe0, 0])); } catch (e) { /* closing */ } ws.onclose = ws.onerror = null; ws.close(); ws = null; } },
  };
}

function GameList(version) {
  const root = 'vale-of-banners/' + version + '/', base = root + 'games/', ASK = root + 'ask';
  let browser = null, hostC = null, hostTopic = '', cur = null, ref = 0;
  const games = new Map();
  let onChange = () => {};
  const api = {
    // watch the list; cb gets an array of {c: code, n: host name, p: players}
    browse(cb) {
      onChange = cb || onChange;
      if (browser) return;
      games.clear();
      browser = Client((topic, msg) => {
        if (!topic.startsWith(base)) return;
        const code = topic.slice(base.length);
        if (!/^[A-Z0-9]{5}$/.test(code)) return;
        let g = null; try { g = msg ? JSON.parse(msg) : null; } catch (e) { g = null; }
        if (g && typeof g.n === 'string' && Number.isFinite(g.p)) games.set(code, {c: code, n: g.n.slice(0, 20), p: Math.max(1, Math.min(10, g.p | 0)), seen: Date.now()});
        else games.delete(code);
        onChange(api.list());
      }, null, () => { browser.pub(ASK, '1', false); onChange(api.list()); });   // on (re)connect: ask every host to speak up
      browser.sub(base + '+');
    },
    stopBrowsing() { if (browser) browser.close(); browser = null; games.clear(); },
    // hosts repeat their post every 20 seconds; a game not heard from for a minute is gone
    list() { const now = Date.now(); return [...games.values()].filter(g => now - g.seen < 60000).sort((a, b) => a.c < b.c ? -1 : 1).slice(0, 40); },
    connected: () => !!(browser && browser.ready()),
    // a host announces its game; call again with new numbers to update, or with null to take it off the list
    announce(code, name, players) {
      if (!code) {
        clearInterval(ref); cur = null;
        if (hostC) { hostC.pub(hostTopic, '', false); const c = hostC; setTimeout(() => c.close(), 300); }
        hostC = null; hostTopic = ''; return;
      }
      const msg = JSON.stringify({n: String(name || 'Host').slice(0, 20), p: players}), changed = msg !== cur;
      cur = msg;
      if (hostTopic !== base + code) {
        api.announce(null); cur = msg; hostTopic = base + code;
        // the broker posts an empty message for us if this page vanishes without saying goodbye
        hostC = Client(t => { if (t === ASK) send(); }, {topic: hostTopic, msg: ''}, send);
        hostC.sub(ASK);
        clearInterval(ref); ref = setInterval(send, 20000);
      } else if (changed) send();
    },
  };
  function send() { if (hostC && cur) hostC.pub(hostTopic, cur, false); }
  return api;
}
window.ValeGameList = GameList;
})();
