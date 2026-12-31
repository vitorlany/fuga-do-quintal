// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
'use strict';
// LAN server: serves the game's own files and relays WebSocket messages between one host and one guest.
// No dependencies, no outgoing requests. Usage: node server.js [port] [--abrir]
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const crypto = require('crypto'), net = require('net'), dgram = require('dgram'), { isUtf8 } = require('buffer');

const LIM = {
  port: 8080, portTries: 20,
  rooms: 8, sockets: 96, socketsPerIp: 24, wsPerIp: 8,   // connection caps
  hostMsg: 128 * 1024, guestMsg: 4 * 1024,               // largest message, bytes
  msgRate: 300, msgBurst: 1200, byteRate: 4e6, byteBurst: 8e6,
  staleBytes: 256 * 1024, deadBytes: 1024 * 1024,        // unsent bytes: skip snapshots / drop the socket
  helloMs: 5000, beatMs: 2000, deadMs: 8000,
  seatMs: 45000, roomMs: 120000,                         // how long a gone guest / host keeps its place
  missPerMin: 40,                                        // wrong room codes per address
};
const VERSION = 3, GAME = 'fuga-do-quintal';
const ROOT = fs.realpathSync(__dirname);
const ID = crypto.createHash('sha1').update(ROOT).digest('hex').slice(0, 8);

let logs = 0;
function log(s) { if (logs++ < 30) console.log(s); }     // reset every 10 s: a noisy client cannot flood the window

// ---- Which address to share ---------------------------------------------------------------
const VIRTUAL_NAME = /radmin|hamachi|wsl|vethernet|hyper-?v|virtual|vbox|vmware|vmnet|docker|tailscale|zerotier|wireguard|openvpn|\bvpn|\btap\b|\btun\d*\b|utun|nordlynx|proton|\bppp|bluetooth|loopback|npcap|veth|virbr|^br-/i;
const VIRTUAL_MAC = /^(02:50:|7a:79:|0a:00:27|08:00:27|00:50:56|00:0c:29|00:05:69|00:15:5d|02:42:|00:ff:)/i;
const num = ip => ip.split('.').reduce((n, b) => n * 256 + +b, 0);
const sameNet = (a, b, mask) => ((num(a) & num(mask)) >>> 0) === ((num(b) & num(mask)) >>> 0);
const isPrivate = ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip);
const isLoop = ip => /^127\./.test(ip);

/** Ranks the PC's IPv4 addresses for sharing, best first. `route` is the default route's own address. */
function rankAddresses(ifaces, route) {
  const list = [];
  for (const name in ifaces) for (const a of ifaces[name]) {
    if ((a.family !== 'IPv4' && a.family !== 4) || a.internal) continue;
    const ip = a.address, virtual = VIRTUAL_NAME.test(name) || VIRTUAL_MAC.test(a.mac || '');
    let score = /^192\.168\./.test(ip) ? 30 : /^10\./.test(ip) ? 25 : /^169\.254\./.test(ip) ? -50 : isPrivate(ip) ? 20 : 0;
    if (virtual) score -= 200;
    if (ip === route) score += 15;
    if (/wi-?fi|wlan|ethernet|^en|^eth/i.test(name)) score += 5;
    list.push({ ip, mask: a.netmask, virtual, score });
  }
  return list.sort((a, b) => b.score - a.score);
}
let route = '', addrs = [], addrsAt = -1e9;
function addresses() {
  if (Date.now() - addrsAt > 3000) { addrs = rankAddresses(os.networkInterfaces(), route); addrsAt = Date.now(); }
  return addrs;
}
function shareable() {
  const all = addresses(), real = all.filter(a => !a.virtual);
  return (real.length ? real : all).map(a => a.ip);
}
// Asks the system which adapter the default route uses. A UDP connect sends no packet; 192.0.2.1 is reserved for documentation.
function findRoute(done) {
  const s = dgram.createSocket('udp4');
  let over = false;
  const end = () => { if (over) return; over = true; try { route = s.address().address; } catch { route = ''; } try { s.close(); } catch {} addrsAt = -1e9; done(); };
  s.on('error', end); setTimeout(end, 500).unref();
  try { s.connect(9, '192.0.2.1', end); } catch { end(); }
}
const isOwn = ip => isLoop(ip) || addresses().some(a => a.ip === ip);          // this very computer
function allowedPeer(ip) {                                                      // home network only: strangers on a VPN are cut
  if (!ip) return false;
  if (isOwn(ip) || isPrivate(ip)) return true;
  const ok = shareable();
  return addresses().some(a => ok.includes(a.ip) && sameNet(a.ip, ip, a.mask));
}
function goodHost(h) {                                                          // stops DNS rebinding
  const name = String(h || '').toLowerCase().replace(/:\d+$/, ''), me = os.hostname().toLowerCase();
  return name === 'localhost' || name === me || name === me + '.local' || (net.isIPv4(name) && isOwn(name));
}

// ---- Files ----------------------------------------------------------------------------------
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream', woff2: 'font/woff2', ttf: 'font/ttf' };
/** Turns a request target into a path relative to the game folder, or null when it is not on the allow-list. */
function allowedFile(url) {
  let p;
  try { p = decodeURIComponent(String(url).split(/[?#]/)[0]); } catch { return null; }
  if (p === '/' || p === '/index.html') return 'index.html';
  if (/^\/(?:maps\/)?[a-z0-9_-]+\.js$/i.test(p)) return p.toLowerCase() === '/server.js' ? null : p.slice(1);
  const m = /^\/(?:vendor|assets)(?:\/[a-z0-9_-][a-z0-9_ -]*)*\/[a-z0-9_-][a-z0-9_ .-]*\.([a-z0-9]+)$/i.exec(p);
  return m && !p.includes('..') && Object.hasOwn(TYPES, m[1].toLowerCase()) ? p.slice(1) : null;
}
const HEAD = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', 'Content-Security-Policy': "frame-ancestors 'self'" };
const TXT = 'text/plain; charset=utf-8';
function reply(req, res, code, type, body) {
  res.writeHead(code, { ...HEAD, 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) });
  res.end(req.method === 'HEAD' ? undefined : body);
}
async function onRequest(req, res) {
  res.on('error', () => {});
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Connection', 'close'); return reply(req, res, 405, TXT, 'Só GET.'); }
  if (!goodHost(req.headers.host)) return reply(req, res, 403, TXT, 'Endereço não reconhecido.');
  if (req.url === '/api/info') {
    return reply(req, res, 200, TYPES.json, JSON.stringify({ game: GAME, v: VERSION, id: ID, port, addresses: shareable(), ...(isOwn(req.socket.remoteAddress) ? { host: true, blocked } : { host: false }) }));
  }
  if (req.url === '/favicon.ico') { res.writeHead(204, HEAD); return res.end(); }
  const rel = allowedFile(req.url);
  if (!rel) return reply(req, res, 404, TXT, 'Não encontrado.');
  try {
    const real = await fs.promises.realpath(path.join(ROOT, rel));             // a link inside must not lead outside
    if (!real.startsWith(ROOT + path.sep) || path.basename(real).toLowerCase() === 'server.js') throw 0;
    reply(req, res, 200, TYPES[path.extname(rel).slice(1).toLowerCase()], await fs.promises.readFile(real));
  } catch { if (!res.headersSent) reply(req, res, 404, TXT, 'Não encontrado.'); }
}

// ---- WebSocket, RFC 6455 --------------------------------------------------------------------
const clients = new Set();
function frame(op, data) {
  const n = data.length, h = n < 126 ? 2 : n < 65536 ? 4 : 10, b = Buffer.allocUnsafe(h + n);
  b[0] = 0x80 | op;
  if (h === 2) b[1] = n; else if (h === 4) { b[1] = 126; b.writeUInt16BE(n, 2); } else { b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); }
  data.copy(b, h);
  return b;
}
const validCode = c => (c >= 1000 && c <= 1014 && c !== 1004 && c !== 1005 && c !== 1006) || (c >= 3000 && c <= 4999);
class Client {
  constructor(sock, ip) {
    this.sock = sock; this.ip = ip; this.role = null; this.room = null; this.over = false;
    this.buf = Buffer.alloc(0); this.parts = null; this.size = 0; this.max = LIM.guestMsg;
    this.rx = this.at = Date.now(); this.msgs = LIM.msgBurst; this.bytes = LIM.byteBurst;
  }
  write(op, data) {
    if (this.sock.destroyed || !this.sock.writable) return;
    this.sock.write(frame(op, data));
    if (this.sock.writableLength > LIM.deadBytes) this.sock.destroy();
  }
  tell(o) { this.write(1, Buffer.from('!' + JSON.stringify(o))); }
  close(code, why = '') {
    if (this.over) return false;
    this.over = true;
    const b = Buffer.alloc(2 + Buffer.byteLength(why)); b.writeUInt16BE(code); b.write(why, 2);
    this.write(8, b); this.sock.end();
    setTimeout(() => this.sock.destroy(), 1000).unref();
    return false;
  }
  data(chunk) {
    if (this.over) return;
    const now = Date.now(), dt = (now - this.at) / 1000;
    this.rx = this.at = now;
    this.msgs = Math.min(LIM.msgBurst, this.msgs + dt * LIM.msgRate);
    this.bytes = Math.min(LIM.byteBurst, this.bytes + dt * LIM.byteRate) - chunk.length;
    if (this.bytes < 0) return this.close(1008, 'rate');
    this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;
    while (!this.over && this.one());
  }
  one() {                                                                       // reads one frame; false when more bytes are needed
    const b = this.buf;
    if (b.length < 2) return false;
    const fin = b[0] & 0x80, op = b[0] & 15;
    let n = b[1] & 127, at = 2;
    if (b[0] & 0x70 || !(b[1] & 0x80) || (op > 2 && op < 8) || op > 10) return this.close(1002, 'frame');
    if (op >= 8 && (!fin || n > 125)) return this.close(1002, 'control');
    if (op === 2) return this.close(1003, 'text only');
    if ((op === 0 && !this.parts) || (op === 1 && this.parts)) return this.close(1002, 'fragment');
    if (n === 126) { if (b.length < 4) return false; n = b.readUInt16BE(2); at = 4; }
    else if (n === 127) { if (b.length < 10) return false; const l = b.readBigUInt64BE(2); if (l > 0x7fffffffn) return this.close(1009, 'size'); n = Number(l); at = 10; }
    if (op < 8 && n + this.size > this.max) return this.close(1009, 'size');    // refused before the bytes arrive
    if (b.length < at + 4 + n) return false;
    const m = b.subarray(at, at + 4), d = Buffer.allocUnsafe(n);
    for (let i = 0, s = at + 4; i < n; i++) d[i] = b[s + i] ^ m[i & 3];
    this.buf = b.subarray(at + 4 + n);
    if (--this.msgs < 0) return this.close(1008, 'rate');
    if (op === 8) return this.close(n === 0 ? 1000 : n >= 2 && validCode(d.readUInt16BE(0)) ? d.readUInt16BE(0) : 1002);
    if (op === 9) { this.write(10, d); return true; }
    if (op === 10) return true;
    (this.parts ||= []).push(d); this.size += n;
    if (fin) {
      const all = this.parts.length === 1 ? d : Buffer.concat(this.parts);
      this.parts = null; this.size = 0;
      if (!isUtf8(all)) return this.close(1007, 'utf8');
      onMessage(this, all);
    }
    return true;
  }
}

function onUpgrade(req, sock, head) {
  sock.on('error', () => sock.destroy());
  const no = (s, extra = '') => { sock.end(`HTTP/1.1 ${s}\r\nConnection: close\r\n${extra}Content-Length: 0\r\n\r\n`); setTimeout(() => sock.destroy(), 1000).unref(); };
  const h = req.headers, ip = sock.remoteAddress, key = h['sec-websocket-key'] || '';
  if (req.method !== 'GET' || req.url !== '/ws' || !/^websocket$/i.test(h.upgrade || '')) return no('404 Not Found');
  if (!goodHost(h.host) || String(h.origin).toLowerCase() !== 'http://' + h.host.toLowerCase()) return no('403 Forbidden');
  if (h['sec-websocket-version'] !== '13') return no('426 Upgrade Required', 'Sec-WebSocket-Version: 13\r\n');
  if (!/^[A-Za-z0-9+/]{22}==$/.test(key)) return no('400 Bad Request');
  if ([...clients].filter(c => c.ip === ip).length >= LIM.wsPerIp) return no('503 Service Unavailable');
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  sock.setNoDelay(true); sock.setTimeout(0);
  const c = new Client(sock, ip), read = d => { try { c.data(d); } catch (e) { log('Mensagem inválida: ' + e.message); sock.destroy(); } };
  clients.add(c);
  setTimeout(() => { if (!c.role) c.close(1008, 'hello'); }, LIM.helloMs).unref();
  sock.on('data', read);
  sock.on('end', () => sock.end());
  sock.on('close', () => { clients.delete(c); gone(c); });
  if (head.length) read(head);
}

// ---- Rooms ----------------------------------------------------------------------------------
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';                              // no I, L, O, 0, 1
const CODE = new RegExp(`^[${LETTERS}]{4}$`), TOKEN = /^[0-9a-f]{32}$/;
const rooms = new Map(), misses = new Map();
function newCode() {
  for (;;) { let s = ''; for (let i = 0; i < 4; i++) s += LETTERS[crypto.randomInt(LETTERS.length)]; if (!rooms.has(s)) return s; }
}
const firstCode = newCode();                                                    // printed at start, used by the first room
let printed = firstCode;
const linkOf = code => `http://${shareable()[0] || 'localhost'}:${port}/?sala=${code}`;
const PASS = { host: 'spqr', guest: 'iapqr' };                                   // message kinds each side may send
const other = c => c.room && c.room[c.role === 'host' ? 'guest' : 'host'];

function onMessage(c, data) {
  const kind = String.fromCharCode(data[0] || 0);
  if (!c.role) return kind === 'h' ? hello(c, data) : c.close(1008, 'hello');
  if (kind === '-') return leave(c);
  if (!PASS[c.role].includes(kind)) return;
  const to = other(c);
  if (!to || to.over) return;
  if (kind === 's' && to.sock.writableLength > LIM.staleBytes) return;          // very slow phone: skip, a newer one is coming
  if (kind === 'r') { const s = direct(c, to, data); if (s) to.write(1, Buffer.from(s)); return; }
  to.write(1, data);
}
// The two browsers set up a direct UDP channel through these messages. A browser hides its own address behind a
// ".local" name that Windows often cannot look up, so the address seen by this server takes its place. It is always
// written over: a page cannot point the other one at a third computer.
const plain = ip => String(ip || '').replace(/^::ffff:/, '');
function direct(c, to, data) {
  let m; try { m = JSON.parse(data.toString('utf8', 1)); } catch { return ''; }
  if (!m || typeof m !== 'object') return '';
  if (typeof m.c === 'string') {
    const f = m.c.split(' '), ip = /^127\./.test(plain(c.ip)) ? plain(to.sock.localAddress) : plain(c.ip);
    if (f.length < 8 || !/^udp$/i.test(f[2]) || f[7] !== 'host' || !net.isIPv4(ip)) return '';
    f[4] = ip; m.c = f.join(' ');
  }
  return 'r' + JSON.stringify(m);
}
function refuse(c, why) { c.tell({ t: 'no', why }); c.close(4000, why); }
function hello(c, data) {
  let m;
  try { m = JSON.parse(data.toString('utf8', 1)); } catch {}
  if (!m || typeof m !== 'object' || !TOKEN.test(m.token)) return c.close(1008, 'hello');
  if (m.v !== VERSION) return refuse(c, 'version');
  const want = CODE.test(m.room) ? m.room : '';
  let r = rooms.get(want);
  if (m.role === 'host') {
    if (!isOwn(c.ip)) return refuse(c, 'local');
    if (!r || r.hostToken !== m.token) {
      if (rooms.size >= LIM.rooms) { const old = [...rooms.values()].find(x => !x.host); if (!old) return refuse(c, 'busy'); shut(old); }
      const code = want && !r ? want : !rooms.has(firstCode) ? firstCode : newCode();
      r = { code, hostToken: m.token, host: null, hostLeft: 0, guest: null, guestToken: '', guestLeft: 0 };
      rooms.set(code, r);
      if (code !== printed) log(`  Link para o colega:   ${linkOf(code)}`);
      printed = code;
    }
    c.max = LIM.hostMsg;
  } else if (m.role === 'guest') {
    if ((misses.get(c.ip) || 0) >= LIM.missPerMin) return refuse(c, 'slow');
    if (!r) { misses.set(c.ip, (misses.get(c.ip) || 0) + 1); return refuse(c, 'room'); }
    if (r.guestToken && r.guestToken !== m.token && (r.guest || Date.now() - r.guestLeft < LIM.seatMs)) return refuse(c, 'full');
    if (r.guestToken !== m.token) log('  O colega entrou na sala.');
    r.guestToken = m.token;
  } else return c.close(1008, 'hello');
  const old = r[m.role];
  c.role = m.role; c.room = r; r[c.role] = c;
  if (old) { old.room = null; old.close(4001, 'replaced'); }
  const peer = other(c);
  c.tell({ t: 'ok', room: r.code, peer: !!peer });
  if (peer) peer.tell({ t: 'peer', on: true });
}
function shut(r) { rooms.delete(r.code); for (const c of [r.host, r.guest]) if (c) { c.room = null; refuse(c, 'room'); } }
function gone(c) {                                                              // socket died: the place stays kept for a while
  const r = c.room;
  if (!r || r[c.role] !== c) return;
  const peer = other(c);
  r[c.role] = null; r[c.role + 'Left'] = Date.now(); c.room = null;
  if (peer) peer.tell({ t: 'peer', on: false });
}
function leave(c) {                                                             // left on purpose: the place is free now
  const r = c.room;
  if (r) { gone(c); if (c.role === 'host') shut(r); else { r.guestToken = ''; log('  O colega saiu da sala.'); } }
  c.close(1000);
}
function beat() {
  const now = Date.now();
  for (const c of clients) {
    if (now - c.rx > LIM.deadMs) c.sock.destroy();
    else if (!c.over) { c.write(9, Buffer.alloc(0)); if (c.role) c.tell({ t: 'hb' }); }
  }
  for (const r of rooms.values()) if (!r.host && now - r.hostLeft > LIM.roomMs) shut(r);
}

// ---- Start ------------------------------------------------------------------------------------
let port = 0;
const perIp = new Map();
function probe(p, host) {                                                       // another program may own the port on one address only
  return new Promise(ok => {
    const s = net.connect({ port: p, host, timeout: 400 });
    s.on('connect', () => { s.destroy(); ok(true); }); s.on('error', () => ok(false)); s.on('timeout', () => { s.destroy(); ok(false); });
  });
}
function running(p) {                                                           // is this same game already being served there?
  return new Promise(ok => {
    const r = http.get({ host: '127.0.0.1', port: p, path: '/api/info', timeout: 800 }, res => {
      let s = ''; res.on('data', d => { s += d; if (s.length > 4096) r.destroy(); }); res.on('end', () => { try { ok(JSON.parse(s).id === ID); } catch { ok(false); } });
    });
    r.on('error', () => ok(false)); r.on('timeout', () => { r.destroy(); ok(false); }); r.on('close', () => ok(false));
  });
}
// Reads (never changes) the firewall: once node.exe was refused, Windows blocks it in silence and does not ask again.
let blocked = false;
function checkFirewall(first) {
  const ip = shareable()[0];
  if (process.platform !== 'win32' || !ip) return;
  const ps = `$c = [string](Get-NetIPAddress -IPAddress $env:FUGA_IP | ForEach-Object { Get-NetConnectionProfile -InterfaceIndex $_.InterfaceIndex }).NetworkCategory
Get-NetFirewallApplicationFilter -Program $env:FUGA_NODE | Get-NetFirewallRule | Where-Object { $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' -and $_.Action -eq 'Block' } | ForEach-Object { if ($_.Profile -eq 'Any' -or ([string]$_.Profile).Contains($c)) { 'BLOCKED' } }`;
  require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { env: { ...process.env, FUGA_IP: ip, FUGA_NODE: process.execPath }, timeout: 20000, windowsHide: true }, (e, out) => {
    const was = blocked;
    blocked = /BLOCKED/.test(out || '');
    if (blocked && first) console.log(`  ATENÇÃO: o firewall do Windows está bloqueando o Node.js nesta rede.
  O telefone não vai abrir o link, e o Windows não vai perguntar de novo.
  Para liberar, só se você confia nesta rede:
    1. No menu Iniciar, procure "Permitir um aplicativo pelo Firewall do Windows".
    2. Clique em "Alterar configurações" e ache "Node.js JavaScript Runtime".
    3. Marque a linha, com as caixas Privada e Pública, e clique em OK.
`);
    if (was && !blocked) console.log('  Firewall liberado. O telefone já pode abrir o link.');
  });
}
function openBrowser(p) {
  if (process.platform !== 'win32') return;
  require('child_process').spawn('cmd.exe', ['/c', 'start', '', `http://localhost:${p}/`], { stdio: 'ignore', windowsHide: true }).on('error', () => {});
}
async function main() {
  const args = process.argv.slice(2), open = args.includes('--abrir'), given = args.find(a => /^\d+$/.test(a));
  if (given && !(+given >= 1 && +given <= 65535)) { console.log('Porta inválida: use um número de 1 a 65535.'); process.exitCode = 1; return; }
  await new Promise(findRoute);
  const server = http.createServer({ headersTimeout: 10000, requestTimeout: 15000, keepAliveTimeout: 5000 }, (q, s) => { onRequest(q, s).catch(() => s.destroy()); });
  server.maxConnections = LIM.sockets;
  server.setTimeout(30000, s => s.destroy());
  server.on('connection', s => {
    const ip = s.remoteAddress, n = (perIp.get(ip) || 0) + 1;
    if (!allowedPeer(ip) || n > LIM.socketsPerIp) return s.destroy();
    perIp.set(ip, n);
    s.on('close', () => { const k = perIp.get(ip) - 1; if (k > 0) perIp.set(ip, k); else perIp.delete(ip); });
  });
  server.on('upgrade', (q, s, h) => { try { onUpgrade(q, s, h); } catch { s.destroy(); } });
  server.on('clientError', (e, s) => { if (s.writable) s.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); setTimeout(() => s.destroy(), 500).unref(); });
  const base = given ? +given : LIM.port, last = given ? base : base + LIM.portTries - 1;
  for (let p = base; p <= last && !port; p++) {
    if (await probe(p, '127.0.0.1') || await probe(p, '::1')) {
      if (!given && await running(p)) { console.log(`\n  O jogo já está aberto em outra janela: http://localhost:${p}/`); if (open) openBrowser(p); return; }
      continue;
    }
    await new Promise(ok => {
      const bad = () => ok();
      server.once('error', bad);
      server.listen(p, '0.0.0.0', () => { server.off('error', bad); port = p; ok(); });
    });
  }
  if (!port) { console.log(given ? `A porta ${given} já está em uso. Tente outra.` : `Nenhuma porta livre entre ${base} e ${last}.`); process.exitCode = 1; return; }
  server.on('error', e => log('Erro no servidor: ' + e.message));
  setInterval(beat, LIM.beatMs); setInterval(() => { logs = 0; }, 10000); setInterval(() => misses.clear(), 60000);
  setInterval(() => findRoute(() => {}), 30000);
  console.log(`
  FUGA DO QUINTAL

  Neste computador:     http://localhost:${port}/
  Link para o colega:   ${linkOf(firstCode)}

  1. No jogo, escolha jogar em rede. A sala abre com o link e um QR code.
  2. O colega abre o link no telefone, ligado na mesma rede Wi-Fi.

  Se o Windows perguntar sobre o firewall, permita o Node.js.
  Se o telefone não abrir o link, permita redes privadas E públicas,
  mas só em uma rede em que você confia, como a da sua casa.

  Deixe esta janela aberta enquanto joga. Para encerrar, feche a janela.
`);
  if (open) openBrowser(port);
  checkFirewall(true); setInterval(() => { if (blocked && ![...rooms.values()].some(r => r.guest)) checkFirewall(false); }, 60000); // never during a race
}
if (require.main === module) {
  process.on('uncaughtException', e => log('Erro: ' + (e && e.message)));
  process.on('unhandledRejection', e => log('Erro: ' + (e && e.message)));
  main();
} else module.exports = { rankAddresses, allowedFile };
