// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-31
'use strict';
// Rooms over the internet, without server.js. The public PeerJS server only introduces the two browsers; after that they talk
// directly. Online.open() returns something that behaves like the WebSocket of net.js, and the host's browser keeps the seats.
// Nothing here touches the network until a room or an invitation is opened.
const Online = (() => {
  const T = { signal: 10000, direct: 15000, beat: 2000, dead: 8000, seat: 45000, redo: 5000, bye: 500 }; // milliseconds
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LEN = 8, PREFIX = 'fuga-do-quintal-';               // no I, L, O, 0, 1
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const GUEST = 'iapqr', HOST = 'spqr!', MAX = 4096, WAITING = 4;   // message kinds each side may send; largest guest message; doors open at once
  const TOKEN = /^[0-9a-f]{32}$/, now = () => performance.now();
  const able = () => typeof RTCPeerConnection !== 'undefined';

  /** A new room code, long enough not to be guessed on a server shared with other games. */
  function newCode() { let s = ''; while (s.length < LEN) for (const b of crypto.getRandomValues(new Uint8Array(LEN))) if (b < 248 && s.length < LEN) s += LETTERS[b % 31]; return s; }

  let lib = null;
  function load() {
    return lib ||= new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'vendor/peerjs.js';
      s.onload = () => ok(); s.onerror = () => { lib = null; s.remove(); no(new Error('peerjs')); }; document.head.append(s);
    });
  }

  class Link {
    constructor(role, room, token, version) {
      Object.assign(this, { role, room, token, version, readyState: 0, onopen: null, onmessage: null, onclose: null });
      this.over = false; this.peer = null; this.conn = null; this.rx = 0; this.guestToken = ''; this.left = -1e9;
      this.beatAt = this.redoAt = 0; this.doors = 0; this.renames = 0;
      this.timer = setTimeout(() => this.refuse('signal'), T.signal);
      this.away = () => { if (this.peer) this.peer.destroy(); }; addEventListener('pagehide', this.away);
      load().then(() => { if (!this.over) this[role](); }).catch(() => this.refuse('signal'));
    }
    get bufferedAmount() { const d = this.conn && this.conn.dataChannel; return d ? d.bufferedAmount : 0; }
    hear(s) { if (!this.over && this.onmessage) this.onmessage({ data: s }); }
    tell(o) { this.hear('!' + JSON.stringify(o)); }
    say(c, s) { if (c && c.open) try { c.send(s); } catch {} }
    refuse(why) { if (this.over) return; this.tell({ t: 'no', why }); this.end(4000); }
    end(code) { if (this.over) return; const f = this.onclose; this.close(); if (f) f({ code }); }
    close() { // a moment for the last words to leave
      if (this.over) return; this.over = true; this.readyState = 3; clearTimeout(this.timer); removeEventListener('pagehide', this.away);
      const p = this.peer; if (p) setTimeout(() => p.destroy(), T.bye);
    }
    ready() { clearTimeout(this.timer); this.readyState = 1; if (this.onopen) this.onopen(); }
    make(id, token) { return this.peer = new Peer(id, { ...(token ? { token } : {}), debug: 0, config: { iceServers: ICE } }); }

    // ---- The guest knocks on the room's name ----
    guest() {
      const p = this.make('fuga-visita-' + [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''));
      p.on('error', e => { if (!this.readyState) this.refuse(e.type === 'peer-unavailable' ? 'room' : e.type === 'webrtc' ? 'direct' : 'signal'); });
      p.on('open', () => {
        if (this.over || this.conn) return;
        clearTimeout(this.timer); this.timer = setTimeout(() => this.refuse('direct'), T.direct);
        const c = this.conn = p.connect(PREFIX + this.room, { reliable: true, serialization: 'raw' });
        const lost = () => { if (this.readyState) this.end(1006); else this.refuse('direct'); };
        c.on('open', () => { if (!this.over) this.ready(); }); c.on('close', lost); c.on('error', lost);
        c.on('data', d => {
          if (typeof d !== 'string' || !HOST.includes(d[0])) return;
          let m = null; if (d[0] === '!') try { m = JSON.parse(d.slice(1)); } catch { return; }
          if (m && m.t === 'bye') return this.end(4001);
          this.hear(d); if (m && m.t === 'no') this.end(4000);
        });
      });
    }

    // ---- The host opens the room and keeps the one seat ----
    host() {
      const p = this.make(PREFIX + this.room, this.token); // the same token takes the same name back after a reload
      p.on('open', () => { if (!this.over && !this.readyState) this.ready(); });
      p.on('error', e => {
        if (this.over || p !== this.peer) return;
        if (e.type === 'unavailable-id' && this.renames++ < 3) { p.destroy(); this.room = newCode(); this.host(); } else if (!this.readyState) this.refuse('signal');
      });
      p.on('connection', c => {
        if (this.over || this.doors >= WAITING) return c.close();
        let inside = true; const out = () => { if (inside) { inside = false; this.doors--; clearTimeout(late); } }; this.doors++;
        const late = setTimeout(() => { if (!c.open) this.tell({ t: 'fail' }); if (c !== this.conn) c.close(); out(); }, T.direct);
        c.on('data', d => { if (this.over || typeof d !== 'string' || d.length > MAX) return; if (c === this.conn) this.fromGuest(d); else if (d[0] === 'h') { out(); this.seat(c, d); } });
        c.on('close', () => { out(); this.gone(c); }); c.on('error', () => { out(); this.gone(c); });
      });
    }
    turnAway(c, why) { this.say(c, '!' + JSON.stringify({ t: 'no', why })); setTimeout(() => c.close(), T.bye); }
    seat(c, d) {
      let m; try { m = JSON.parse(d.slice(1)); } catch {}
      if (!m || typeof m !== 'object' || !TOKEN.test(m.token)) return c.close();
      if (m.v !== this.version) return this.turnAway(c, 'version');
      if (this.guestToken && this.guestToken !== m.token && (this.conn || now() - this.left < T.seat)) return this.turnAway(c, 'full');
      const old = this.conn; this.conn = c; this.guestToken = m.token; this.rx = now();
      if (old) { this.say(old, '!{"t":"bye"}'); setTimeout(() => old.close(), T.bye); }
      this.say(c, '!' + JSON.stringify({ t: 'ok', room: this.room, peer: true })); this.tell({ t: 'peer', on: true });
    }
    fromGuest(d) {
      this.rx = now();
      if (d[0] === '-') { const c = this.conn; this.gone(c); this.guestToken = ''; c.close(); } else if (GUEST.includes(d[0])) this.hear(d);
    }
    gone(c) { if (!c || c !== this.conn) return; this.conn = null; this.left = now(); this.tell({ t: 'peer', on: false }); } // the seat stays kept for a while

    send(s) {
      if (this.over) return;
      if (this.role === 'guest') return this.say(this.conn, s);
      if (s[0] === 'h') this.tell({ t: 'ok', room: this.room, peer: false });
      else if (s[0] === '-') this.say(this.conn, '!{"t":"no","why":"room"}');
      else this.say(this.conn, s);
    }
    /** Called often by net.js, whose clock keeps running in a hidden tab. */
    beat() {
      const t = now(); if (this.over || this.role !== 'host' || !this.readyState || t - this.beatAt < T.beat) return; this.beatAt = t;
      if (this.conn && t - this.rx > T.dead) { const c = this.conn; this.gone(c); c.close(); }
      const p = this.peer; if (p.disconnected && !p.destroyed && t - this.redoAt > T.redo) { this.redoAt = t; try { p.reconnect(); } catch {} } // a race goes on without the PeerJS server
      this.say(this.conn, '!{"t":"hb"}'); if (this.conn || !p.disconnected) this.tell({ t: 'hb' });
    }
  }
  return { able, newCode, LEN, ICE, open: (role, room, token, version) => new Link(role, room, token, version) };
})();
