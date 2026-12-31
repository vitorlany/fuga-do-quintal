// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
'use strict';
// Play by link: at home through server.js, or over the internet through online.js, which stands in for the WebSocket. The host's browser runs the race; the guest sends controls and receives snapshots.
// Messages are text, first letter is the kind: h hello, s snapshot, a snapshot seen, i input, p/q ping, r set-up of the direct channel, - bye, ! from the server.
// Two roads: the WebSocket (TCP, through server.js) always works, but one lost packet holds back all that follow. The direct
// channel (WebRTC, UDP) lets a lost packet go and shows the next. The race takes the direct one whenever it is alive.
const Net = (() => {
  const T = { // milliseconds, except where noted
    ping: 1000, dead: 7000, open: 4000, openOnline: 30000, tick: 250, retry: [200, 500, 1000, 2000, 3000], poll: 3000,
    flight: 3, snapEvery: 33, carry: 120,          // snapshots allowed on the way (plus the trip time); one-off events carried over
    silent: 700, redo: [5000, 10000, 20000, 60000],   // the direct channel: given up after this silence; tried again
    baseMax: 60, evKeep: 1000,                        // snapshots: a full one when nothing was confirmed for this many; age of a lost sound
    slowOn: 200, slowOff: 120, still: 2500,
  };
  const VERSION = 3, now = () => performance.now();
  const N = { role: null, ready: false, online: false, on: false, link: '', ping: 0, via: 'TCP', note: '', input: null, onSnap: null, host, leave, join, sendInput, sendSnap, panel };
  let info = null, room = '', ws = null, open = false, stop = '', wait = '';   // stop: why it gave up; wait: why it keeps trying
  let warn = false, tries = 0, nextAt = 0, startAt = 0, rx = 0, pingAt = 0, pings = [], slow = false, snapAt = 0;
  let seq = 0, seen = 0, seenAt = 0, held = null, heldIn = null, timer = 0, worker = null, addr = 0, infoAt = 0;

  // ---- Snapshots: only what changed since the last one the guest confirmed --------------------------
  // A patch is a plain value (set it), [value] (replace with it) or an object (go inside; '-' lists what is gone)
  const many = v => v !== null && typeof v === 'object';
  function diff(a, b) {
    if (a === b) return undefined; if (!many(b)) return b;
    if (!many(a) || Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && a.length !== b.length)) return [b];
    let o; for (const k in b) if (b[k] !== undefined) { const d = k in a ? diff(a[k], b[k]) : many(b[k]) ? [b[k]] : b[k]; if (d !== undefined) (o ||= {})[k] = d; }
    if (!Array.isArray(b)) { const gone = Object.keys(a).filter(k => a[k] !== undefined && b[k] === undefined); if (gone.length) (o ||= {})['-'] = gone; }
    return o;
  }
  function patch(a, d) {
    if (d === undefined) return a; if (!many(d)) return d; if (Array.isArray(d)) return d[0];
    const o = Array.isArray(a) ? a.slice() : { ...a }; for (const k in d) { if (k === '-') { for (const g of d[k]) delete o[g]; } else o[k] = patch(o[k], d[k]); } return o;
  }
  const sent = new Map(), got = new Map(); let ev = [], evId = 0, evSeen = 0, last = 0, inQ = 0; // got: states the guest holds, never handed out themselves

  // ---- The direct channel ------------------------------------------------------------------------------
  let pc = null, dc = null, dcRx = 0, rtcAt = 0, rtcN = 0, rtcTries = 0, chain = Promise.resolve();
  const up = () => !!dc && dc.readyState === 'open' && now() - dcRx < T.silent;
  function rtcEnd() { if (dc) { dc.onmessage = dc.onopen = null; dc = null; } if (pc) { pc.onicecandidate = null; try { pc.close(); } catch {} pc = null; } dcRx = 0; }
  const sig = o => { if (ws && open) ws.send('r' + JSON.stringify(o)); };
  function rtcNew(n) {
    rtcEnd(); if (typeof RTCPeerConnection === 'undefined') return null; rtcN = n; rtcAt = now();
    const p = pc = new RTCPeerConnection(N.online ? { iceServers: Online.ICE } : undefined), c = dc = p.createDataChannel('corrida', { ordered: false, maxRetransmits: 0, negotiated: true, id: 1 });
    p.onicecandidate = e => { const k = e.candidate; if (k && k.candidate) sig({ n, c: k.candidate, m: k.sdpMid, l: k.sdpMLineIndex }); };
    c.onopen = () => { if (c === dc) c.send('p' + now().toFixed(1)); };
    c.onmessage = e => { if (c !== dc) return; dcRx = now(); rtcTries = 0; message(e.data, true); };
    return p;
  }
  function rtcStart() { // the host offers, the guest answers
    let p; try { p = rtcNew(rtcN + 1); } catch { return; } if (!p) return; const n = rtcN;
    chain = p.createOffer().then(async o => { await p.setLocalDescription(o); if (p === pc) sig({ n, o: o.sdp }); }).catch(() => {});
  }
  function rtcMessage(m) {
    if (N.role === 'guest' && typeof m.o === 'string') {
      let p; try { p = rtcNew(m.n); } catch { return; } if (!p) return;
      chain = p.setRemoteDescription({ type: 'offer', sdp: m.o }).then(() => p.createAnswer()).then(async a => { await p.setLocalDescription(a); if (p === pc) sig({ n: m.n, a: a.sdp }); }).catch(() => {});
    } else if (pc && m.n === rtcN) {
      const p = pc;
      if (N.role === 'host' && typeof m.a === 'string') chain = chain.then(() => p.setRemoteDescription({ type: 'answer', sdp: m.a })).catch(() => {});
      else if (typeof m.c === 'string') chain = chain.then(() => p.addIceCandidate({ candidate: m.c, sdpMid: m.m, sdpMLineIndex: m.l })).catch(() => {});
    }
  }
  function out(s) { if (up()) try { dc.send(s); return; } catch {} if (ws && ws.readyState === 1) ws.send(s); }

  // ---- Tokens: the same browser takes the same seat back after a reload ----
  function token(role) {
    const store = () => (role === 'host' ? sessionStorage : localStorage), key = 'fuga-' + role;
    let t = tokens[role];
    if (!t) try { t = store().getItem(key); } catch {}
    if (!/^[0-9a-f]{32}$/.test(t || '')) t = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    tokens[role] = t; try { store().setItem(key, t); } catch {}
    return t;
  }
  const tokens = {};
  const clean = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const far = code => typeof Online !== 'undefined' && Online.able() && code.length === Online.LEN; // a long code is a room on the internet

  // ---- Connection ----
  function connect() {
    drop(); startAt = now(); nextAt = 0;
    let s; try { s = N.online ? Online.open(N.role, room, token(N.role), VERSION) : new WebSocket(`ws://${location.host}/ws`); } catch { return again(); }
    ws = s;
    s.onopen = () => { rx = now(); s.send('h' + JSON.stringify({ v: VERSION, role: N.role, room, token: tokens[N.role] || token(N.role) })); };
    s.onmessage = e => { rx = now(); message(e.data); tick(); };
    s.onclose = e => { if (e.code === 4001) stop = 'replaced'; else if (e.code !== 4000) wait = ''; again(); };
  }
  function drop() { // forgets the socket without waiting for a dead network to answer
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch {} }
    ws = null; open = false; peer(false);
  }
  function again() {
    drop();
    if (N.role && !stop) { nextAt = now() + (wait === 'room' || wait === 'slow' || wait === 'direct' ? T.poll : T.retry[Math.min(tries++, T.retry.length - 1)]); clearTimeout(timer); timer = setTimeout(tick, nextAt - now() + 5); }
    refresh();
  }
  function peer(on) {
    seen = seq; seenAt = now(); held = heldIn = null; N.input = null; sent.clear(); got.clear(); ev = []; evSeen = last = inQ = 0; rtcEnd(); rtcTries = 0; pings = []; pingAt = 0; slow = false; snapAt = 0;
    N.on = on; warn = false; if (!on) N.ping = 0; if (on && N.role === 'host') rtcStart();
  }
  function message(d, fast) {
    if (typeof d !== 'string') return;
    const kind = d[0];
    if (kind === '!') {
      if (fast) return;
      let m; try { m = JSON.parse(d.slice(1)); } catch { return; }
      if (m.t === 'ok') { open = true; tries = 0; wait = ''; N.ready = true; room = m.room; if (N.role === 'host') { try { sessionStorage.setItem('fuga-sala', room); } catch {} if (!N.online) probe(); } peer(m.peer); }
      else if (m.t === 'peer') peer(m.on);
      else if (m.t === 'fail') warn = !N.on;
      else if (m.t === 'no') { if (/^(room|slow|direct|signal)$/.test(m.why)) wait = m.why; else stop = m.why; }
      refresh();
    } else if (kind === 's') {
      const i = d.indexOf('|'), j = d.indexOf('|', i + 1), n = +d.slice(1, i), b = +d.slice(i + 1, j); if (!(n > last)) return; // older than what is on the screen
      if (b && !got.has(b)) return; let m; try { m = JSON.parse(d.slice(j + 1)); } catch { return; }
      const o = patch(b ? got.get(b) : {}, m[0]); got.set(n, o); for (const k of got.keys()) if (k < n - 2 * T.baseMax) got.delete(k);
      last = n; snapAt = now(); out('a' + n);
      const f = m[1].filter(e => e[0] > evSeen); if (f.length) evSeen = f[f.length - 1][0];
      if (typeof N.onSnap === 'function') N.onSnap({ ...JSON.parse(JSON.stringify(o)), f: f.map(e => e[1]) });
    } else if (kind === 'a') { const n = +d.slice(1); if (n > seen && n <= seq) { seen = n; seenAt = now(); const s = sent.get(n); if (s) ev = ev.filter(e => e[0] > s.ev); for (const k of sent.keys()) if (k < n) sent.delete(k); } flush(); }
    else if (kind === 'i') { try { const o = JSON.parse(d.slice(1), (k, v) => (typeof v === 'number' && !isFinite(v) ? 0 : v)); if (o && typeof o === 'object' && !(o.q <= inQ)) { inQ = +o.q || 0; N.input = o; } } catch {} }
    else if (kind === 'r') { if (fast) return; try { const o = JSON.parse(d.slice(1)); if (o && typeof o === 'object') rtcMessage(o); } catch {} }
    else if (kind === 'p') { const s = 'q' + d.slice(1); if (fast) { try { dc.send(s); } catch {} } else ws.send(s); }
    else if (kind === 'q') {
      if (!!fast !== up()) return; const ms = now() - +d.slice(1); if (!(ms >= 0 && ms < 60000)) return;
      pings.push(ms); if (pings.length > 5) pings.shift();
      N.ping = Math.max(1, Math.round([...pings].sort((a, b) => a - b)[pings.length >> 1]));
      slow = N.ping > (slow ? T.slowOff : T.slowOn);
    }
  }
  function tick() {
    if (!N.role || stop) return;
    const t = now();
    if (!ws) { if (t >= nextAt) connect(); return; }
    if (!open) { if (t - startAt > (N.online ? T.openOnline : T.open)) again(); return; }
    if (ws.beat) { ws.beat(); if (!ws || !open) return; }
    if (t - rx > T.dead) return again();
    const v = up() ? 'UDP' : 'TCP'; if (v !== N.via) { N.via = v; pings = []; }
    if (N.on && dc && dc.readyState === 'open') try { dc.send('p' + t.toFixed(1)); } catch {}
    if (N.on && N.role === 'host' && v === 'TCP' && t - rtcAt > T.redo[Math.min(rtcTries, T.redo.length - 1)]) { rtcTries++; rtcStart(); }
    if (N.on && t - pingAt >= T.ping) { pingAt = t; ws.send('p' + t.toFixed(1)); }
    if (card && !card.hidden && !N.online && t - infoAt > 5000) { infoAt = t; probe().catch(() => {}); }
    flush(); refresh();
  }
  function wake() { if (N.role && !stop && !document.hidden && (!ws || (open && now() - rx > 3000))) { tries = 0; connect(); } }
  function begin(role) {
    N.role = role; stop = wait = ''; tries = 0; token(role); connect(); refresh();
    if (worker) return;
    worker = setInterval(tick, T.tick); // a Worker's clock is not slowed down while the page is hidden
    try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${T.tick})`]))); w.onmessage = tick; } catch {}
  }
  function probe() {
    return fetch('/api/info', { cache: 'no-store' }).then(r => (r.ok ? r.json() : Promise.reject(0)))
      .then(i => { if (i.game !== 'fuga-do-quintal') throw 0; info = i; N.ready = true; refresh(); });
  }

  // ---- What the game calls ----
  /** Opens a room (at home, only from the computer that runs the server). After a reload the same room opens again. */
  function host() {
    if (N.role === 'host' && !stop) return;
    if (!N.ready) { N.note = 'Para jogar em rede, abra o jogo pelo jogar.bat.'; return; }
    if (info && !info.host) { N.note = 'Só o computador que abriu o jogo cria a sala. Peça o link a ele.'; return; }
    try { room = clean(sessionStorage.getItem('fuga-sala')); } catch { room = ''; }
    if (N.online && !far(room)) room = Online.newCode();
    begin('host');
  }
  /** Joins a room as the guest. */
  function join(code) { room = clean(code); if (far(room)) N.online = N.ready = true; begin('guest'); }
  /** Leaves on purpose: the seat, or the whole room, is freed at once. */
  function leave() {
    if (ws && open) try { ws.send('-'); } catch {}
    N.role = null; drop(); clearTimeout(timer); stop = wait = ''; N.link = N.note = ''; panel(false);
  }
  function sendInput(o) {
    if (N.role !== 'guest' || !N.on) return;
    if (!up() && ws.bufferedAmount > 0) { if (!heldIn) setTimeout(flush, 8); heldIn = o; return; } // only the newest matters
    heldIn = null; out('i' + JSON.stringify(o));
  }
  function room4() { // is there room on the way for one more snapshot?
    if (up()) return dc.bufferedAmount < 16384;
    const trip = pings.length ? Math.min(...pings, 250) : 0;
    return (seq - seen < T.flight + Math.ceil(trip / T.snapEvery) && ws.bufferedAmount < 65536) || now() - seenAt > 1000;
  }
  function sendSnap(o) {
    if (N.role !== 'host' || !N.on) return;
    const t = now(); for (const f of o.f || []) ev.push([++evId, f, t]); ev = ev.filter(e => t - e[2] < T.evKeep).slice(-T.carry); // sounds and chips go again until one snapshot with them is confirmed
    held = { ...o }; delete held.f; flush();
  }
  function flush() {
    if (!N.on || !ws) return;
    if (held && room4()) {
      const b = sent.has(seen) && seq - seen < T.baseMax ? seen : 0, s = 's' + ++seq + '|' + b + '|' + JSON.stringify([diff(b ? sent.get(b).o : {}, held) ?? {}, ev.map(e => [e[0], e[1]])]);
      sent.set(seq, { o: held, ev: ev.length ? ev[ev.length - 1][0] : 0 }); for (const k of sent.keys()) if (k < seq - 2 * T.baseMax) sent.delete(k); held = null;
      if (seq - seen === 1 || now() - seenAt > 1000) seenAt = now();
      out(s);
    }
    if (heldIn) { const i = heldIn; heldIn = null; sendInput(i); }
  }

  // ---- Words ----
  function words() {
    if (!N.role) return N.note;
    const g = N.role === 'guest';
    if (stop) return { full: 'A sala já está cheia. Peça outro link ao seu colega.', replaced: 'O jogo foi aberto em outra aba. Continue por lá.', local: 'Só o computador que abriu o jogo cria a sala.', version: 'O jogo foi atualizado. Recarregue a página.', busy: 'Há salas demais abertas. Feche outras abas do jogo.' }[stop] || 'A conexão parou. Recarregue a página.';
    if (N.online && !open) {
      if (wait === 'direct') return 'As redes não deixaram ligar direto. Tente outra rede, como o mesmo Wi-Fi.';
      if (wait === 'signal') return 'O serviço de salas não respondeu. Tentando de novo...';
      if (!wait) return tries < 2 ? 'Conectando...' : 'Sem conexão. Tentando de novo... Confira a internet.';
    }
    if (!open) return wait ? 'A sala ainda não abriu. Esperando seu colega...' : tries < 2 ? 'Conectando...' : g ? 'Sem conexão. Tentando de novo... Confira o Wi-Fi.' : 'O servidor parou. Abra o jogar.bat de novo.';
    if (!N.on && warn) return 'Seu colega tentou entrar, mas as redes não deixaram. Tentem outra rede.';
    if (!N.on) return g ? 'O computador do seu colega caiu. Esperando voltar...' : 'Esperando seu colega abrir o link.';
    if (g && snapAt && now() - snapAt > T.still) return 'O jogo parou no computador do seu colega.';
    return slow ? 'A rede está lenta.' : '';
  }
  function refresh() {
    N.note = words();
    if (N.role === 'host' && open && N.online) N.link = new URL(`${I18n.lang === 'pt' ? 'convite' : 'invite'}.html?sala=${room}`, location.href).href; // a page with the invitation's banner, which goes on to the room
    else if (N.role === 'host' && open && info) {
      if (addr >= info.addresses.length) addr = 0;
      N.link = `http://${info.addresses[addr] || 'localhost'}:${info.port}/?sala=${room}`;
    }
    draw();
  }

  // ---- The host's card ----
  let card = null, el = {}, drawn = '';
  const X = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2 14 14M14 2 2 14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  const TIP = 'Não abriu no telefone? Libere o Node.js no firewall do Windows, em redes privadas e públicas.';
  const FAR = 'Deixe esta página aberta. Mande o link só a quem você conhece: os dois aparelhos se ligam direto, e cada um pode ver o endereço de internet do outro.';
  const BLOCKED = 'O firewall do Windows está bloqueando o Node.js: o telefone não vai abrir o link. Veja na janela do jogar.bat como liberar.';
  function build() {
    const css = document.getElementById('netc-css') || document.createElement('style'); css.id = 'netc-css';
    css.textContent = `
.netc{position:fixed;z-index:50;left:50%;top:50%;transform:translate(-50%,-50%);box-sizing:border-box;width:min(700px,calc(100vw - 20px));max-height:calc(100vh - 20px);overflow:auto;padding:24px 28px;border-radius:24px;border:4px solid #5a4f6e;background:#2b2438;color:#fff6df;font:17px/1.4 "Trebuchet MS",sans-serif;box-shadow:0 16px 48px rgba(20,14,30,.55);touch-action:manipulation}
.netc[hidden]{display:none}.netc *{box-sizing:border-box}
.netc h2{margin:0 48px 14px 0;font-size:27px;line-height:1.2;color:#ffe27a}
.netc p{margin:0}
.netc-row{display:flex;gap:24px;align-items:center}
.netc-side{flex:1;min-width:0}
.netc canvas{position:static;display:block;flex:none;border-radius:4px;background:#fff}
.netc-link{margin:6px 0 14px!important;font-size:23px;line-height:1.25;font-weight:bold;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}
.netc button{font:bold 17px "Trebuchet MS",sans-serif;cursor:pointer;border:0;border-radius:14px;padding:11px 20px;background:#ffe27a;color:#2b2438}
.netc button:hover{background:#fff0a8}.netc button:active{transform:translateY(2px)}
.netc button:focus-visible{outline:3px solid #fff6df;outline-offset:3px}
.netc button.netc-x{position:absolute;top:18px;right:18px;width:44px;height:44px;padding:0;display:grid;place-items:center;background:#5a4f6e;color:#fff6df}
.netc button.netc-x:hover{background:#73668b}
.netc button.netc-alt{margin-left:8px;background:#5a4f6e;color:#fff6df}
.netc-state{display:flex;align-items:center;gap:10px;margin-top:16px!important;font-weight:bold}
.netc-dot{flex:none;width:14px;height:14px;border-radius:50%;background:#ffe27a}
.netc-dot.ok{background:#7be08a}.netc-dot.bad{background:#ff7a6b}
.netc-tip{margin-top:16px!important;padding-top:12px;border-top:2px solid #5a4f6e;font-size:14px;color:#d9cfe6}.netc-tip.bad{font-size:16px;font-weight:bold;color:#ffe27a}
@media(max-width:560px){.netc{padding:18px}.netc-row{flex-direction:column;gap:14px}.netc-side{width:100%;text-align:center}.netc-state{justify-content:center}.netc h2{font-size:22px}.netc-link{font-size:20px}}
@media(max-height:430px){.netc{padding:14px 20px}.netc h2{font-size:20px;margin-bottom:8px}.netc-link{font-size:19px;margin-bottom:8px!important}.netc-state,.netc-tip{margin-top:8px!important}.netc-tip{padding-top:8px;font-size:13px}.netc-row .netc-side>p:first-child{padding-right:40px}}`;
    document.head.append(css);
    card = document.createElement('div');
    card.className = 'netc'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', I18n.tr('Jogar em rede'));
    card.innerHTML = `<h2>${I18n.tr('Chame um colega para correr')}</h2><button class="netc-x" type="button" aria-label="${I18n.tr('Fechar')}">${X}</button>
<div class="netc-row"><canvas role="img" aria-label="${I18n.tr('QR code do link')}"></canvas><div class="netc-side"><p>${I18n.tr(N.online ? 'Mande o link ou aponte a câmera do telefone:' : 'Na mesma rede Wi-Fi, aponte a câmera do telefone ou abra:')}</p><p class="netc-link"></p><button class="netc-copy" type="button">${I18n.tr('Copiar link')}</button><button class="netc-alt" type="button" hidden>${I18n.tr('Outro endereço')}</button><p class="netc-state" role="status"><span class="netc-dot"></span><span class="netc-say"></span></p></div></div>
<p class="netc-tip"></p>`;
    const q = s => card.querySelector(s);
    el = { x: q('.netc-x'), qr: q('canvas'), link: q('.netc-link'), copy: q('.netc-copy'), alt: q('.netc-alt'), dot: q('.netc-dot'), say: q('.netc-say'), tip: q('.netc-tip') };
    for (const e of ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchmove', 'touchend', 'wheel']) card.addEventListener(e, v => v.stopPropagation(), { passive: true });
    card.addEventListener('keydown', e => { // with the focus in the card only its own keys stay here
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); panel(false); } else if (/^(Enter|NumpadEnter|Space|Tab)$/.test(e.code) || e.ctrlKey || e.metaKey) e.stopPropagation();
    });
    const button = (b, f) => b.addEventListener('click', e => { f(); if (e.detail) b.blur(); }); // after a mouse click the keys go back to the game
    button(el.x, () => panel(false)); button(el.copy, copy); button(el.alt, () => { addr = (addr + 1) % info.addresses.length; refresh(); });
    document.body.append(card);
  }
  function copy() {
    const done = ok => { el.copy.textContent = I18n.tr(ok ? 'Link copiado' : 'Selecione o link e copie'); clearTimeout(el.t); el.t = setTimeout(() => { el.copy.textContent = I18n.tr('Copiar link'); }, 2000); };
    const old = () => { // works on plain http, where the clipboard API is missing
      const a = document.createElement('textarea'), had = document.activeElement; let ok = false;
      a.value = N.link; a.readOnly = true; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; card.append(a);
      a.focus({ preventScroll: true }); a.setSelectionRange(0, a.value.length);
      try { ok = document.execCommand('copy'); } catch {}
      a.remove(); if (card.contains(had)) had.focus({ preventScroll: true }); done(ok);
    };
    if (window.isSecureContext && navigator.clipboard) navigator.clipboard.writeText(N.link).then(() => done(true), old); else old();
  }
  function panel(show) {
    if (!show) { if (card && !card.hidden) { if (card.contains(document.activeElement)) document.activeElement.blur(); card.hidden = true; } return; }
    if (N.role !== 'host') return;
    if (!card) build();
    card.hidden = false; drawn = ''; refresh(); if (!N.online) probe().catch(() => {}); // the address or the firewall may have changed
  }
  I18n.onChange = () => { if (!card) return; const show = !card.hidden; panel(false); card.remove(); card = null; if (show) panel(true); }; // made again in the new language
  function draw() {
    if (!card || card.hidden) return;
    const say = I18n.tr(stop || !open ? N.note : N.on ? `Colega conectado${N.ping ? ` (${N.ping} ms)` : ''}` : N.note), dot = 'netc-dot' + (N.on ? ' ok' : stop || (!open && tries > 1) ? ' bad' : '');
    if (el.say.textContent !== say) el.say.textContent = say;
    el.dot.className = dot;
    const raw = N.online ? FAR : info && info.blocked ? BLOCKED : TIP, tip = I18n.tr(raw); if (el.tip.textContent !== tip) { el.tip.textContent = tip; el.tip.classList.toggle('bad', raw === BLOCKED); }
    const px = innerHeight < 430 ? 150 : 208, key = N.link + devicePixelRatio + px;
    if (key === drawn) return;
    drawn = key;
    el.link.textContent = N.link || I18n.tr('Criando a sala...'); el.copy.disabled = !N.link; el.alt.hidden = !(info && info.addresses.length > 1);
    if (!N.link) { el.qr.width = el.qr.height = 0; return; }
    const m = netQr(N.link), n = m.length + 8, u = Math.max(1, Math.floor(px * devicePixelRatio / n)), c = el.qr.getContext('2d'); // whole pixels, 4 modules of margin
    el.qr.width = el.qr.height = n * u; el.qr.style.width = el.qr.style.height = n * u / devicePixelRatio + 'px';
    c.fillStyle = '#fff'; c.fillRect(0, 0, n * u, n * u); c.fillStyle = '#1b1526';
    m.forEach((r, y) => r.forEach((v, x) => { if (v) c.fillRect((x + 4) * u, (y + 4) * u, u, u); }));
  }

  // ---- At load ----
  if (/^https?:$/.test(location.protocol)) {
    const code = clean(new URLSearchParams(location.search).get('sala'));
    if (code) join(code);
    if (!N.online) probe().catch(e => { // served by something else, like the site on the internet: rooms go through online.js
      if (e !== 0) return; if (N.role === 'guest' && !open) leave();
      if (typeof Online !== 'undefined' && Online.able()) N.online = N.ready = true;
    });
    addEventListener('visibilitychange', wake); addEventListener('pageshow', wake); addEventListener('online', wake);
  }
  return N;
})();

/** QR code of a text: byte mode, error correction M, versions 1 to 10, best of the 8 masks. Returns rows of booleans. */
function netQr(text) {
  const EC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5]; // level M, per version
  const data = new TextEncoder().encode(text);
  const total = v => { let r = (16 * v + 128) * v + 64; if (v > 1) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v > 6) r -= 36; } return r >> 3; };
  let ver = 1;
  while (ver <= 10 && total(ver) - EC[ver - 1] * BLOCKS[ver - 1] < data.length + (ver < 10 ? 2 : 3)) ver++; // header of 12 or 20 bits
  if (ver > 10) throw new RangeError('QR: text too long');
  // Data bits, then padding
  const bits = [], put = (v, n) => { while (n--) bits.push(v >> n & 1); };
  put(4, 4); put(data.length, ver < 10 ? 8 : 16); data.forEach(b => put(b, 8));
  const nb = BLOCKS[ver - 1], ec = EC[ver - 1], all = total(ver), room = all - ec * nb;
  put(0, Math.min(4, room * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const bytes = []; for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xec; bytes.length < room; p ^= 0xfd) bytes.push(p);
  // Reed-Solomon over GF(256), polynomial 0x11d
  const mul = (a, b) => { let z = 0; for (let i = 7; i >= 0; i--) { z = z << 1 ^ (z >> 7) * 0x11d; z ^= (b >> i & 1) * a; } return z; };
  const gen = Array(ec).fill(0); gen[ec - 1] = 1;
  for (let i = 0, root = 1; i < ec; i++, root = mul(root, 2)) for (let j = 0; j < ec; j++) gen[j] = mul(gen[j], root) ^ (gen[j + 1] || 0);
  const rest = d => { const r = Array(ec).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); gen.forEach((g, i) => { r[i] ^= mul(g, f); }); } return r; };
  const short = nb - all % nb, len = Math.floor(all / nb) - ec, blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = bytes.slice(k, k += len + (i < short ? 0 : 1)); blocks.push({ d, e: rest(d) }); }
  const out = [];
  for (let i = 0; i <= len; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < ec; i++) for (const b of blocks) out.push(b.e[i]);
  // Fixed patterns
  const n = 17 + 4 * ver, M = Array.from({ length: n }, () => Array(n).fill(false)), F = M.map(r => r.slice());
  const set = (x, y, v) => { M[y][x] = !!v; F[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const x = cx + dx, y = cy + dy, r = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && y >= 0 && x < n && y < n) set(x, y, r !== 2 && r !== 4);
  }
  const al = [];
  if (ver > 1) { const a = Math.floor(ver / 7) + 2, step = Math.floor((ver * 8 + a * 3 + 5) / (a * 4 - 4)) * 2; for (let i = 0, p = n - 7; i < a - 1; i++, p -= step) al.unshift(p); al.unshift(6); }
  al.forEach((cx, i) => al.forEach((cy, j) => {
    if ((!i && !j) || (!i && j === al.length - 1) || (i === al.length - 1 && !j)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const format = mask => { // level M is 00
    let r = mask; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537;
    const b = (mask << 10 | r) ^ 0x5412, g = i => b >> i & 1;
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1);
  };
  format(0);
  if (ver > 6) { let r = ver; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 0x1f25; const b = ver << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, b >> i & 1); set(c, a, b >> i & 1); } }
  // Data in zigzag, two columns at a time
  let k = 0;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) { const x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - v : v; if (!F[y][x] && k < out.length * 8) { M[y][x] = !!(out[k >> 3] >> 7 - (k & 7) & 1); k++; } }
  }
  const RULE = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && RULE[m](x, y) === 0) M[y][x] = !M[y][x]; };
  const score = () => {
    let s = 0, dark = 0;
    const lines = [...M, ...M.map((_, x) => M.map(r => r[x]))].map(r => r.map(v => (v ? 1 : 0)).join(''));
    for (const l of lines) {
      for (const run of l.match(/0+|1+/g)) if (run.length > 4) s += run.length - 2;
      for (let i = 0; i + 11 <= n; i++) { const w = l.slice(i, i + 11); if (w === '10111010000' || w === '00001011101') s += 40; }
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (M[y][x]) dark++; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) s += 3; }
    return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  };
  let best = 0, low = Infinity;
  for (let m = 0; m < 8; m++) { flip(m); format(m); const s = score(); if (s < low) { low = s; best = m; } flip(m); }
  flip(best); format(best);
  return M;
}
