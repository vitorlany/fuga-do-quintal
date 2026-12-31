// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// One player per screen: the menus and the race display for phones and for computers in a networked
// race, and the touch controls. Loaded before game.js; its globals (ctx, text, panel, paw, time, tune,
// state, names, startAudio...) are used only when these functions run.
'use strict';
const Solo = (() => {
  const cv = document.getElementById('game');
  const coarse = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
  const YEL = '#ffe27a', CREAM = '#fff6df', SOFT = '#e6dff2', PURPLE = '#5b3f8c', INK = '#2b2438', GREEN = '#a8f0a0';
  const RANGE = 54, DEAD = 0.1; // thumb travel to full steer (CSS px), and the still part in the middle
  let touch = coarse, cur = '', stamp = -1e9, u = 1, w = 853, h = 480, LW = 1280, LH = 720;
  let sa = { l: 0, r: 0, t: 0, b: 0 }, mouse = null, langOpen = false, langAt = { x: 0, y: 0 };
  const regs = [], ptr = new Map(), edge = new Map(), actions = new Set();
  const now = () => performance.now(), calm = () => typeof CALM !== 'undefined' && CALM;
  const blink = f => (calm() ? 0.5 : (Math.sin(now() / 1000 * f) + 1) / 2);

  // ---- The page: no zoom, scroll, selection, long-press menu or pull to refresh -------------------
  const css = document.createElement('style');
  css.textContent = `html,body{overscroll-behavior:none;touch-action:none;-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent}
#gl,#game{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#solo-safe{position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}`;
  document.head.appendChild(css);
  const probe = document.createElement('div'); probe.id = 'solo-safe'; document.body.appendChild(probe);
  let inset = null;
  const insets = () => { if (!inset) { const s = getComputedStyle(probe), n = v => parseFloat(v) || 0; inset = { l: n(s.paddingLeft), r: n(s.paddingRight), t: n(s.paddingTop), b: n(s.paddingBottom) }; } return inset; };
  for (const e of ['touchstart', 'touchmove']) cv.addEventListener(e, ev => { if (ev.cancelable) ev.preventDefault(); }, { passive: false });
  for (const e of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(e, ev => ev.preventDefault(), { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ---- Pointers: each finger keeps the job it was given when it landed ------------------------------
  function release() { ptr.clear(); edge.clear(); }
  const live = () => now() - stamp < 1000; // screens that are no longer drawn take no taps
  function where(e) { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / (b.width || 1) * LW / u, y: (e.clientY - b.top) / (b.height || 1) * LH / u }; }
  function find(p) {
    if (!live()) return null;
    const off = g => (g.r ? Math.hypot(p.x - g.x, p.y - g.y) - g.r : Math.max(g.x - p.x, p.x - g.x - g.w, g.y - p.y, p.y - g.y - g.h));
    let best = null, bd = 1e9; for (const g of regs) { const d = off(g); if (d < (g.slop || 4) && d < bd) { bd = d; best = g; } }
    return best;
  }
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touch = true; else if (!coarse) touch = false; }, true);
  addEventListener('keydown', () => { langOpen = false; if (!coarse) touch = false; });
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button) return;
    const p = where(e), g = find(p); let job = g ? g.id : ''; if (!g) langOpen = false; // a tap outside closes the languages
    if (!job && cur === 'hud' && touch && live() && steerOn && p.x < w * 0.46 && p.y > sa.t + 78) job = 'steer';
    if (!job) return;
    if (g && g.ctl) edge.set(job, now()); // control buttons act as the finger lands
    if (job === 'steer') for (const [k, q] of ptr) if (q.job === 'steer') ptr.delete(k); // the newest thumb steers
    ptr.set(e.pointerId, { job, x: p.x, y: p.y, x0: p.x, ctl: job === 'steer' || !!(g && g.ctl), type: e.pointerType });
    try { cv.setPointerCapture(e.pointerId); } catch (_) { /* already gone */ }
  });
  cv.addEventListener('pointermove', e => {
    const p = where(e), q = ptr.get(e.pointerId);
    if (e.pointerType === 'mouse') { mouse = p; const g = find(p); cv.style.cursor = g ? 'pointer' : ''; }
    if (!q) return; q.x = p.x; q.y = p.y;
    if (q.job === 'steer') { const r = range(); if (p.x - q.x0 > r) q.x0 = p.x - r; if (q.x0 - p.x > r) q.x0 = p.x + r; } // the middle follows, so turning back answers at once
  });
  cv.addEventListener('pointerup', e => {
    const q = ptr.get(e.pointerId); if (!q) return; ptr.delete(e.pointerId);
    if (q.ctl) return; const g = find(where(e)); if (!g || g.id !== q.job) return;
    if (g.id === 'full') full(); else if (g.id === 'lang') langOpen = !langOpen; else if (g.lang) { I18n.set(g.lang); langOpen = false; } else actions.add(g.id); // full screen is only allowed inside the tap itself
  });
  const gone = e => ptr.delete(e.pointerId);
  cv.addEventListener('pointercancel', gone); cv.addEventListener('lostpointercapture', gone);
  addEventListener('pointerup', gone); addEventListener('pointercancel', gone);
  // Browsers let a touch end start sound, not a touch landing
  for (const e of ['pointerup', 'touchend']) addEventListener(e, () => { if (typeof startAudio === 'function') startAudio(); });
  // A lost "up" must not leave a button held: the browser's own list of fingers has the last word
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { if (!e.touches.length) for (const [k, q] of ptr) if (q.type === 'touch') ptr.delete(k); });
  cv.addEventListener('touchstart', e => { const t = [...ptr].filter(([, q]) => q.type === 'touch'); for (let i = 0; i < t.length - e.touches.length; i++) ptr.delete(t[i][0]); });
  for (const n of ['blur', 'pagehide', 'orientationchange']) addEventListener(n, release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  let wasTall = innerHeight > innerWidth;
  const turned = () => { inset = null; const t = innerHeight > innerWidth; if (t !== wasTall) { wasTall = t; release(); } };
  addEventListener('resize', turned); addEventListener('orientationchange', turned); document.addEventListener('fullscreenchange', turned);

  const range = () => RANGE * LW / Math.max(1, innerWidth) / u;
  const held = job => { for (const q of ptr.values()) if (q.job === job) return q; return null; };
  function take(job) { const t = edge.get(job); edge.delete(job); return t !== undefined && now() - t < 500; }
  function read() { // once a step: reading takes the edges. Menu taps come through actions only.
    const o = { steer: 0, gas: 0, brake: 0, drift: false, act: take('act'), back: take('back'), left: false, right: false, ok: false, no: false };
    if (!touch || tall()) return o; o.gas = 1; if (cur !== 'hud' || !live()) return o;
    const s = held('steer'); if (s) { const k = Math.max(-1, Math.min(1, (s.x - s.x0) / range())), a = Math.abs(k); o.steer = a < DEAD ? 0 : Math.sign(k) * ((a - DEAD) / (1 - DEAD)) ** 1.15; }
    if (held('brake')) { o.brake = 1; o.gas = 0; } o.drift = !!held('drift'); return o;
  }

  // ---- Full screen and landscape: where the browser has them ----------------------------------------
  const root = document.documentElement, fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const canFull = () => !!(root.requestFullscreen || root.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled) !== false;
  function full() {
    try {
      if (fsOn()) { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); return; }
      const p = root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen();
      Promise.resolve(p).then(() => (touch && screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : 0)).catch(() => {});
    } catch (_) { /* iPhone: no full screen for pages */ }
  }

  // ---- Size: 1 unit is 1 CSS px on touch screens; a computer keeps the game's 720 -----------------------
  const tall = () => touch && innerHeight > innerWidth && innerWidth < 600;
  function size() {
    const iw = Math.max(1, innerWidth), ih = Math.max(1, innerHeight);
    const H = touch ? ih : Math.max(720, 960 * ih / iw); return { W: H * iw / ih, H };
  }

  // ---- Drawing helpers, in a layout space about 390 (phone) to 480 (computer) high ----------------------
  function begin(W, H, mode) { // true: the phone is upright, and that screen was drawn instead
    regs.length = 0; LW = W; LH = H; stamp = now(); const up = tall(), m = up ? 'turn' : mode;
    if (m !== cur) { cur = m; langOpen = false; release(); }
    u = up ? W / 390 : touch ? Math.max(0.95, Math.min(1.6, H / 390, W / 640)) : H / 480; w = W / u; h = H / u;
    const s = insets(), k = W / Math.max(1, innerWidth) / u; sa = { l: s.l * k, r: s.r * k, t: s.t * k, b: s.b * k };
    ctx.save(); ctx.scale(u, u); if (up) { turnScreen(); ctx.restore(); } return up;
  }
  const wide = (s, z) => { ctx.font = `bold ${z}px ${FONT}`; return ctx.measureText(I18n.tr(s)).width; };
  function fit(s, x, y, z, c, max, align = 'center', line = 0) { const k = wide(s, z); text(s, x, y, k > max ? Math.max(12, z * max / k) : z, c, align, line); }
  function lines(s, z, max) { const out = ['']; for (const p of String(I18n.tr(s)).split(' ')) { const t = out[out.length - 1], n = t ? t + ' ' + p : p; if (t && wide(n, z) > max) out.push(p); else out[out.length - 1] = n; } return out; }
  function tag(s, x, y, z, c, max, bg) { // centred text on a dark panel, two lines when it must
    const l = lines(s, z, max - 24), k = Math.min(max, Math.max(...l.map(t => wide(t, z))) + 24), q = l.length * (z + 4) + 10;
    panel(x - k / 2, y - q / 2, k, q, bg, 10); l.forEach((t, i) => fit(t, x, y + (i - (l.length - 1) / 2) * (z + 4) + 1, z, c, max - 16)); return q;
  }
  const over = g => (!langOpen || g.id.startsWith('lang')) && mouse && !touch && mouse.x >= g.x && mouse.x <= g.x + g.w && mouse.y >= g.y && mouse.y <= g.y + g.h;
  function btn(id, x, y, bw, bh, label, o = {}) {
    const g = { id, x, y, w: bw, h: bh }, on = held(id), hot = !o.off && over(g); if (!o.off) regs.push(g);
    ctx.save(); if (o.off) ctx.globalAlpha = 0.5;
    panel(x, y, bw, bh, on ? CREAM : o.c || 'rgba(43,36,56,0.9)', 14, on || hot ? '#fff' : o.line);
    const c = on ? INK : o.ink || '#fff', cy = y + bh / 2;
    if (o.icon) o.icon(x + bw / 2, cy, c); else fit(label, x + bw / 2, cy + 1, o.z || 17, c, bw - 16);
    ctx.restore();
  }
  const stroke = (c, t) => { ctx.strokeStyle = c; ctx.lineWidth = t; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; };
  function tri(x, y, s, a, c) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, s * 0.75); ctx.lineTo(-s * 0.85, s * 0.75); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.restore(); }
  const ICON = {
    pause: (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x - 9, y - 10, 6, 20); ctx.fillRect(x + 3, y - 10, 6, 20); },
    mute: (x, y, c) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 12, y - 4); ctx.lineTo(x - 7, y - 4); ctx.lineTo(x, y - 10); ctx.lineTo(x, y + 10); ctx.lineTo(x - 7, y + 4); ctx.lineTo(x - 12, y + 4); ctx.fill(); stroke(c, 2.5); ctx.beginPath();
      if (muted) { ctx.moveTo(x + 5, y - 5); ctx.lineTo(x + 14, y + 5); ctx.moveTo(x + 14, y - 5); ctx.lineTo(x + 5, y + 5); } else { ctx.arc(x + 1, y, 6, -0.9, 0.9); ctx.moveTo(x + 1 + 12 * Math.cos(0.9), y - 12 * Math.sin(0.9)); ctx.arc(x + 1, y, 12, -0.9, 0.9); } ctx.stroke();
    },
    full: (x, y, c) => { const a = fsOn() ? 4 : 11, b = fsOn() ? 11 : 4; stroke(c, 2.5); ctx.beginPath(); for (const i of [-1, 1]) for (const j of [-1, 1]) { ctx.moveTo(x + i * a, y + j * b); ctx.lineTo(x + i * a, y + j * a); ctx.lineTo(x + i * b, y + j * a); } ctx.stroke(); },
    brake: (x, y, c) => { stroke(c, 3); ctx.beginPath(); ctx.moveTo(x - 8, y - 6); ctx.lineTo(x, y + 1); ctx.lineTo(x + 8, y - 6); ctx.moveTo(x - 9, y + 7); ctx.lineTo(x + 9, y + 7); ctx.stroke(); },
    back: (x, y, c) => { stroke(c, 3); ctx.beginPath(); ctx.arc(x, y + 1, 8, -2.2, 2.4); ctx.stroke(); tri(x - 8, y - 6, 5, -1.9, c); },
    lang: (x, y, c) => { flag(I18n.lang, x - 9, y, 30, 21); tri(x + 18, y, 5, langOpen ? 0 : Math.PI, c); },
    left: (x, y, c) => tri(x - 2, y, 14, -Math.PI / 2, c), right: (x, y, c) => tri(x + 2, y, 14, Math.PI / 2, c),
  };
  function toggles(x, y) { // language, sound, and full screen where there is one; right edge at x
    if (canFull()) { btn('full', x - 48, y, 48, 48, '', { icon: ICON.full }); x -= 56; } btn('mute', x - 48, y, 48, 48, '', { icon: ICON.mute }); langAt = { x: x - 116, y }; btn('lang', langAt.x, y, 60, 48, '', { icon: ICON.lang });
  }
  function flag(l, x, y, fw, fh) { // centre x, y
    const a = x - fw / 2, b = y - fh / 2, box = (c, X, Y, W, H) => { ctx.fillStyle = c; ctx.fillRect(X, Y, W, H); };
    ctx.save(); ctx.beginPath(); ctx.roundRect(a, b, fw, fh, 3); ctx.clip();
    if (l === 'pt') { // Brazil
      box('#009739', a, b, fw, fh); ctx.beginPath(); ctx.moveTo(x, b + fh * 0.09); ctx.lineTo(a + fw * 0.92, y); ctx.lineTo(x, b + fh * 0.91); ctx.lineTo(a + fw * 0.08, y); ctx.closePath(); ctx.fillStyle = '#fedd00'; ctx.fill();
      disc(x, y, fh * 0.25, '#012169'); ctx.beginPath(); ctx.arc(x, y, fh * 0.25, 0, 7); ctx.clip(); ctx.beginPath(); ctx.arc(x - fh * 0.08, y + fh * 0.52, fh * 0.53, 0, 7); ctx.lineWidth = fh * 0.07; ctx.strokeStyle = '#fff'; ctx.stroke();
    } else { // United States, with fewer stripes and stars than the real one so it reads this small
      for (let i = 0; i < 7; i++) box(i % 2 ? '#fff' : '#b22234', a, b + fh * i / 7, fw, fh / 7 + 0.5); box('#3c3b6e', a, b, fw * 0.45, fh * 4 / 7);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) disc(a + fw * (0.08 + i * 0.145), b + fh * (0.1 + j * 0.185), fh * 0.045, '#fff');
    }
    ctx.restore();
  }
  function langMenu() { // drawn last, over everything; while it is open only its own buttons take taps
    if (!langOpen) return; const all = Object.keys(I18n.NAMES), mw = 164, rh = 48, mh = all.length * rh + 8, x = Math.min(langAt.x, w - sa.r - mw - 10), y = langAt.y + 54 + mh > h ? langAt.y - mh - 6 : langAt.y + 54;
    regs.splice(0, regs.length, ...regs.filter(g => g.id === 'lang')); panel(x, y, mw, mh, INK, 14, SOFT);
    all.forEach((l, i) => {
      const g = { id: 'lang_' + l, lang: l, x: x + 4, y: y + 4 + i * rh, w: mw - 8, h: rh }, on = l === I18n.lang, cy = g.y + rh / 2; regs.push(g);
      if (on || over(g) || held(g.id)) panel(g.x, g.y, g.w, g.h, on ? PURPLE : '#4a3f5f', 10); flag(l, g.x + 27, cy, 33, 23); text(I18n.NAMES[l], g.x + 54, cy + 1, 17, '#fff', 'left');
    });
  }
  function turnScreen() {
    ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h); const x = w / 2, y = h * 0.38, t = calm() ? 1 : Math.min(1, Math.max(0, (now() / 1000 % 2.6 - 0.5) / 0.7)), k = t * t * (3 - 2 * t);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2 * k); panel(-38, -68, 76, 136, '#f4ead2', 14); panel(-31, -54, 62, 108, '#7dbb55', 5); ctx.rotate(Math.PI / 2 * k); paw(0, 2, 34, COL.p[0]); ctx.restore();
    stroke(YEL, 5); ctx.beginPath(); ctx.arc(x, y, 98, -0.35, -1.2, true); ctx.stroke(); tri(x + 98 * Math.cos(-1.25), y + 98 * Math.sin(-1.25), 11, -1.3, YEL);
    text('Vire o telefone', x, h * 0.62, 32, CREAM); text('A corrida usa a tela deitada.', x, h * 0.62 + 36, 17, SOFT);
    if (canFull()) btn('full', x - 110, h * 0.62 + 70, 220, 56, fsOn() ? 'Sair da tela cheia' : 'Abrir em tela cheia', { c: PURPLE });
  }

  // ---- Title ----------------------------------------------------------------------------------------
  // ---- Maps: a small picture of each, drawn once from its own track and colours --------------------------
  const thumbs = {};
  function thumb(m) {
    if (thumbs[m.id]) return thumbs[m.id]; const c = thumbs[m.id] = document.createElement('canvas'), g = c.getContext('2d'), W = c.width = 240, H = c.height = 132, T = m.track = m.track || Track.measure(m.points, m.smooth);
    const a = Math.min(...T.x), b = Math.max(...T.x), d = Math.min(...T.z), e = Math.max(...T.z), k = Math.min((W - 44) / (b - a), (H - 40) / (e - d)), q = i => [W / 2 + (T.x[i] - (a + b) / 2) * k, H / 2 + (T.z[i] - (d + e) / 2) * k];
    g.fillStyle = m.paint.ground; g.fillRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round';
    for (const [t, s] of [[22, 'rgba(30,22,44,0.55)'], [17, m.paint.line || '#f4ead2'], [11, m.paint.road]]) { g.beginPath(); for (let i = 0; i < T.N; i += 4) g.lineTo(...q(i)); g.closePath(); g.lineWidth = t; g.strokeStyle = s; g.stroke(); }
    const [x, y] = q(0); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = '#e5262b'; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); return c; // where the race starts
  }
  function card(m, x, y, cw, ch, on) { // a map to tap: its picture over its name
    const id = 'm_' + m.id, g = { id, x, y, w: cw, h: ch }, hot = over(g) || held(id), nh = 32, up = on ? 3 : 0; regs.push(g); y -= up;
    panel(x, y, cw, ch, on ? CREAM : 'rgba(43,36,56,0.92)', 12, on ? YEL : hot ? '#fff' : undefined);
    ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 4, cw - 8, ch - nh - 5, 8); ctx.clip(); ctx.fillStyle = m.paint.ground; ctx.fillRect(x, y, cw, ch); const t = thumb(m), k = Math.min((cw - 8) / 240, (ch - nh - 5) / 132) * 1.08; ctx.drawImage(t, x + cw / 2 - 120 * k, y + 4 + (ch - nh - 5) / 2 - 66 * k, 240 * k, 132 * k); ctx.restore();
    const l = lines(m.name, 12.5, cw - 8).slice(0, 2); l.forEach((s, i) => fit(s, x + cw / 2, y + ch - nh / 2 + (i - (l.length - 1) / 2) * 13.5, 12.5, on ? INK : '#fff', cw - 6));
  }
  function maps(sel, x0, x1, y, ch) {
    const gap = 8, cw = Math.min(124, (x1 - x0 - gap * (MAPS.length - 1)) / MAPS.length), m = MAPS.find(q => q.id === sel) || MAPS[0]; let x = (x0 + x1 - cw * MAPS.length - gap * (MAPS.length - 1)) / 2;
    tag(`${m.name}. ${m.line}`, (x0 + x1) / 2, y - 20, 14.5, YEL, x1 - x0); for (const q of MAPS) { card(q, x, y, cw, ch, q === m); x += cw + gap; }
  }

  function title(W, H, o = {}) {
    if (begin(W, H, 'title')) return; const cx = w / 2, bh = touch ? 56 : 48, by = h - sa.b - bh - 12, x0 = sa.l + 14, x1 = w - sa.r - 14;
    toggles(x1, sa.t + 10);
    fit('Fuga do quintal', cx, sa.t + 40, touch ? 44 : 60, CREAM, (x1 - (canFull() ? 184 : 128) - cx) * 2, 'center', 13); tag('3 voltas. O perigo da rua é a sua arma.', cx, sa.t + (touch ? 82 : 92), 16, YEL, 420);
    if (o.guest) {
      const dots = '.'.repeat(calm() ? 3 : 1 + Math.floor(now() / 500) % 3), y = h - sa.b - 100; panel(cx - 230, y, 460, 88, undefined, 14, COL.p[1]);
      text('Você entrou pelo link', cx, y + 22, 20, '#fff'); fit(o.note || 'Esperando quem convidou' + dots, cx, y + 49, 16, YEL, 430); text('Deixe esta página aberta.', cx, y + 72, 14, SOFT); langMenu(); ctx.restore(); return;
    }
    const list = [['solo', 'Jogar sozinho']]; if (!coarse) list.push(['split', '2 na mesma tela']); if (o.canHost) list.push(['host', 'Convidar pelo link']); // a phone has no two keyboards
    const gap = 12, bw = Math.min(250, (x1 - x0 - gap * (list.length - 1)) / list.length); let x = cx - (bw * list.length + gap * (list.length - 1)) / 2;
    for (const [id, s] of list) { btn(id, x, by, bw, bh, s, { c: id === 'solo' ? '#a34a00' : PURPLE, line: id === 'solo' ? COL.p[0] : undefined, z: 19 }); x += bw + gap; }
    maps(o.map, x0, x1, (touch ? by - 44 : by - 104) - 88, 84);
    if (touch) { tag(o.note || 'O cão corre sozinho. Polegar esquerdo vira, o direito derrapa e usa a habilidade.', cx, by - 24, 14, '#fff', x1 - x0); langMenu(); ctx.restore(); return; }
    const y = by - 96, c = [cx - 380, cx - 235, cx - 60, cx + 125, cx + 245]; panel(cx - 396, y, 792, 88);
    [['', 'Correr e virar', 'Derrapar', 'Habilidade', 'Voltar à pista'], ['Teclado esquerdo', 'W A S D', 'Espaço', 'E', 'R'], ['Teclado direito', 'Setas', 'Shift direito ou ponto', 'Enter', 'Backspace'], ['Controle', 'Gatilhos e analógico', 'A', 'X', 'Y']]
      .forEach((r, j) => r.forEach((s, i) => text(s, c[i], y + 15 + j * 20, 13.5, i ? (j ? '#fff' : SOFT) : ['#fff', '#ffc58a', '#a9ccff', YEL][j], 'left')));
    const n = o.note || (o.canHost ? '' : 'Para convidar pelo link, abra o jogo pelo arquivo jogar.bat.'); if (n) tag(n, cx, sa.t + 128, 14, '#fff', 640); langMenu();
    ctx.restore();
  }

  // ---- Breed selection: the demo and the eight faces on the left, everything about the choice on the right ------
  const side = () => Math.min(340, Math.max(262, w * 0.4));
  function stage(W, H) { const k = touch ? Math.max(0.95, Math.min(1.6, H / 390, W / 640)) : H / 480, r = insets().r * W / Math.max(1, innerWidth), sw = Math.min(340, Math.max(262, W / k * 0.4)); return W - r - (sw + 16) * k; } // width left for the 3D demo
  function select(W, H, o = {}) {
    if (begin(W, H, 'select')) return; const s = o.me || { breed: 0, st: 'pick' }, t = o.other, i = o.slot || 0, f = INFO[BREEDS[s.breed]], done = s.st === 'ready';
    const sw = side(), px = w - sa.r - sw - 8, x0 = sa.l + 10, lw = px - 18 - x0, y = sa.t + 8, b = h - sa.b - 8, ix = px + 12, iw = sw - 24;
    ctx.fillStyle = INK; ctx.fillRect(px - 8, 0, w - px + 8, h);
    for (const [n, q, c] of o.tags || []) { const X = q.x / u, Y = Math.max(sa.t + 78, q.y / u); panel(X - 30, Y - 24, 60, 22, c, 11); text(n, X, Y - 12, 14, '#fff'); }
    // way out, and the other player; an empty seat is the host's way back to the link
    btn(done ? 'no' : 'leave', x0, y, 84, 48, done ? 'Trocar' : 'Sair');
    const ot = !t || t.st === 'empty', rx = x0 + 92, mw = 84, rw = Math.min(250, lw - 92 - mw - 8), mx = rx + rw + 8, map = MAPS.find(m => m.id === o.map);
    if (map) { // the map of the race; whoever invited can change it without closing the link
      const own = i === 0 && !done, g = { id: 'map', x: mx, y, w: mw, h: 48 }; if (own) regs.push(g); panel(mx, y, mw, 48, undefined, 12, own ? (over(g) ? '#fff' : YEL) : undefined);
      ctx.save(); ctx.beginPath(); ctx.roundRect(mx + 3, y + 3, mw - 6, 42, 9); ctx.clip(); ctx.fillStyle = map.paint.ground; ctx.fillRect(mx, y, mw, 48); ctx.drawImage(thumb(map), mx + mw / 2 - 27, y + 1, 54, 29.7); ctx.fillStyle = 'rgba(43,36,56,0.85)'; ctx.fillRect(mx, y + 29, mw, 20); ctx.restore(); text(own ? 'Mudar mapa' : 'Mapa', mx + mw / 2, y + 38, 12, '#fff');
    }
    if (ot && o.online && i === 0) btn('host', rx, y, rw, 48, 'Mostrar o link ao rival', { c: PURPLE, line: COL.p[1], z: 16 });
    else {
      panel(rx, y, rw, 48, undefined, 14, COL.p[1 - i]); const z = !ot && o.faces && o.faces[BREEDS[t.breed]] ? 40 : 0; if (z) face(BREEDS[t.breed], rx + 4, y + 4, z, false, INK, true);
      fit(!ot ? 'Rival: ' + INFO[BREEDS[t.breed]].name : o.online ? 'Esperando o rival' : 'Contra o computador', rx + 10 + z, y + (ot ? 25 : 16), 15, '#fff', rw - z - 18, 'left');
      if (!ot) text(t.st === 'ready' ? 'Pronto!' : 'Ainda escolhendo', rx + 10 + z, y + 35, 13, t.st === 'ready' ? GREEN : SOFT, 'left');
    }
    // the eight breeds: tap one
    const gap = 4, z = Math.min(64, (lw - gap * (BREEDS.length - 1)) / BREEDS.length), fx = x0 + (lw - z * BREEDS.length - gap * (BREEDS.length - 1)) / 2, fy = b - z;
    BREEDS.forEach((n, k) => { const X = fx + k * (z + gap); face(n, X, fy, z, k === s.breed, COL.p[i]); if (!done) regs.push({ id: 'b' + k, x: X, y: fy - 4, w: z, h: z + 8 }); });
    tag(o.mapNews && map ? 'Mapa: ' + map.name : o.note || (done ? 'Toque em Trocar para mudar de raça' : touch ? 'Toque em uma raça para ver a habilidade' : 'Clique em uma raça, ou use as setas'), x0 + lw / 2, fy - 20, 14, YEL, lw);
    // the choice: name, strong point, and the ability told in three steps that light up with the demo
    panel(px, y, sw, b - y, '#3a3150', 16, COL.p[i]); fit(f.name, ix, y + 22, 24, '#fff', iw, 'left'); fit('Ponto forte: ' + f.trait.toLowerCase(), ix, y + 45, 14, SOFT, iw, 'left');
    fit(f.act, ix, y + 76, 23, YEL, iw * 0.5, 'left'); const aw = wide(f.act, 23); fit(o.key ? `${o.key}, com a barra cheia` : (iw - wide(f.act, 23) < 180 ? 'toque na pata' : 'toque na pata quando encher'), ix + aw + 10, y + 78, 13, SOFT, iw - aw - 10, 'left');
    const bh = 54, sy = y + 94, sh = Math.min(48, (b - bh - 16 - sy) / 3 - 4);
    f.steps.forEach((l, k) => {
      const Y = sy + k * (sh + 4), on = k === o.step; panel(px + 8, Y, sw - 16, sh, on ? PURPLE : 'rgba(43,36,56,0.6)', 10, undefined); disc(px + 26, Y + sh / 2, 11, on ? YEL : '#8d81a3'); text(k + 1, px + 26, Y + sh / 2 + 1, 15, INK);
      const a = lines(l, 15, sw - 66); a.forEach((q, n) => fit(q, px + 46, Y + sh / 2 + 1 + (n - (a.length - 1) / 2) * 17, 15, on ? '#fff' : SOFT, sw - 62, 'left'));
    });
    if (done) { panel(px + 8, b - bh - 8, sw - 16, bh, '#1f6b3a', 14, GREEN); fit(o.online && (ot || t.st !== 'ready') ? 'Pronto! Esperando o rival' : 'Largada!', px + sw / 2, b - bh / 2 - 7, 20, '#fff', sw - 36); }
    else btn('ok', px + 8, b - bh - 8, sw - 16, bh, 'Correr com esta raça', { c: '#a34a00', line: YEL, z: 20 });
    ctx.restore();
  }

  // ---- The race ----------------------------------------------------------------------------------------
  let steerOn = false, mapOf = null, mapId = '';
  function mapFn() { let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (let i = 0; i < Track.N; i++) { a = Math.min(a, Track.x[i]); b = Math.max(b, Track.x[i]); c = Math.min(c, Track.z[i]); e = Math.max(e, Track.z[i]); } const k = Math.min(108 / (b - a), 62 / (e - c)); return (x, z) => [(x - (a + b) / 2) * k, (z - (c + e) / 2) * k]; }
  function miniMap(x, y, me) { // centre x, y
    if (mapId !== Track.id) { mapId = Track.id; mapOf = mapFn(); } panel(x - 64, y - 39, 128, 78, undefined, 12); ctx.lineJoin = 'round';
    for (const [t, c] of [[6, '#6d6184'], [3, '#f4ead2']]) { ctx.beginPath(); for (let i = 0; i < Track.N; i += 5) { const q = mapOf(Track.x[i], Track.z[i]); ctx.lineTo(x + q[0], y + q[1]); } ctx.closePath(); ctx.lineWidth = t; ctx.strokeStyle = c; ctx.stroke(); }
    ctx.fillStyle = COL.danger; for (const z of state.haz) if (z.mode !== 'down') { const p = Track.at(z.s, 0), q = mapOf(p.x, p.z); ctx.fillRect(x + q[0] - 1.5, y + q[1] - 1.5, 3, 3); }
    for (const d of [state.dogs[1 - me], state.dogs[me]]) { const q = mapOf(d.x, d.z), r = d.i === me ? 7 : 5.5; ctx.beginPath(); ctx.arc(x + q[0], y + q[1], r, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.beginPath(); ctx.arc(x + q[0], y + q[1], r - 2, 0, 7); ctx.fillStyle = COL.p[d.i]; ctx.fill(); }
  }
  function touchHint(d) { // the lesson of the moment, in the names of the touch buttons
    if (d.fin || d.stun > 0) return ''; if (state.count > 0) return 'O cão corre sozinho. Vire com o polegar esquerdo';
    if (d.energy >= 1 && d.used < 2) return `Toque em ${INFO[d.breed].act}!`;
    if (state.race > 5 && Math.abs(d.v) < 1.5) return 'Preso? Toque em Pista para voltar';
    if (state.race < 5 && d.dist < 40) return 'Deslize o polegar esquerdo para virar';
    if (!d.drifts && state.race < 60 && (d.drift || Math.abs(Track.curvAt(d.s + 16)) > 0.026)) return d.drift ? 'Segure... e solte para dar impulso' : 'Na curva, vire e segure Derrapar';
    if (!d.nears && state.race < 50 && state.haz.some(z => z.mode === 'roam' && Track.wrap(z.s - d.s) > 8 && Track.wrap(z.s - d.s) < 45)) return 'Passe raspando no perigo para carregar'; return '';
  }
  function ring(x, y, r, k, c, t) { ctx.lineCap = 'butt'; ctx.lineWidth = t; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.strokeStyle = '#6d6184'; ctx.stroke(); if (k > 0.01) { ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.min(1, k) * 6.2832); ctx.strokeStyle = c; ctx.stroke(); } }
  function disc(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.fill(); }
  function controls(d) {
    const R = w - sa.r, B = h - sa.b, bg = 'rgba(43,36,56,0.72)';
    // steering: rests in the corner, moves under the thumb that lands
    const q = held('steer'), rg = range(), hw = rg + 30, sx = q ? Math.max(sa.l + hw + 2, q.x0) : sa.l + 14 + hw, sy = q ? Math.min(B - 34, q.y) : B - 58, k = q ? Math.max(-1, Math.min(1, (q.x - q.x0) / rg)) : 0;
    panel(sx - hw, sy - 28, hw * 2, 56, q ? 'rgba(43,36,56,0.6)' : bg, 28, q ? '#fff' : undefined); tri(sx - hw + 15, sy, 8, -Math.PI / 2, k < -DEAD ? YEL : '#fff'); tri(sx + hw - 15, sy, 8, Math.PI / 2, k > DEAD ? YEL : '#fff');
    disc(sx + k * rg, sy, 24, '#fff'); disc(sx + k * rg, sy, 20, COL.p[d.i]); if (!q) text('Virar', sx, sy + 1, 14, '#fff', 'center', 3);
    // drift
    const dx = R - 64, dy = B - 62, dr = held('drift'), c = d.drift ? d.charge : 0, some = c > tune.drift_small; regs.push({ id: 'drift', ctl: true, slop: 16, x: dx, y: dy, r: 48 });
    disc(dx, dy, 48, dr ? 'rgba(91,63,140,0.95)' : bg); ring(dx, dy, 44, c / tune.drift_big, c > tune.drift_big ? '#ffe14d' : some ? '#9be7ff' : '#fff', 7);
    stroke(dr ? YEL : '#fff', 4); ctx.beginPath(); for (const j of [-7, 7]) { ctx.moveTo(dx - 15 + j, dy + 2); ctx.quadraticCurveTo(dx - 10 + j, dy - 20, dx + 14 + j, dy - 23); } ctx.stroke(); text(some ? 'Solte!' : 'Derrapar', dx, dy + 17, 15, some ? YEL : '#fff');
    // ability
    const ax = R - 136, ay = B - 152, ok = d.energy >= 1, ho = held('act'); regs.push({ id: 'act', ctl: true, slop: 14, x: ax, y: ay, r: 45 });
    if (ok) { ctx.globalAlpha = 0.65 * (1 - blink(6)); disc(ax, ay, 47 + 9 * blink(6), YEL); ctx.globalAlpha = 1; }
    disc(ax, ay, 45, ok ? (ho ? '#fff' : YEL) : bg); if (ok) { stroke('#fff', 4); ctx.beginPath(); ctx.arc(ax, ay, 42, 0, 7); ctx.stroke(); } else ring(ax, ay, 41, d.energy, COL.p[d.i], 7);
    paw(ax, ay - 12, 26, ok ? INK : '#cfc8dd'); fit(INFO[d.breed].act, ax, ay + 17, 15, ok ? INK : '#fff', 74); if (ok) { panel(ax - 36, ay - 65, 72, 23, '#1f6b3a', 11); text('Pronto!', ax, ay - 53, 14, '#fff'); }
    // small ones, off the thumbs' way
    const small = (id, x, y, s, lit) => { const on = held(id); regs.push({ id, ctl: true, x, y, w: 62, h: 52 }); panel(x, y, 62, 52, on ? CREAM : lit ? '#8f1015' : bg, 14, lit ? '#fff' : undefined); ICON[id](x + 31, y + 18, on ? INK : '#fff'); text(s, x + 31, y + 40, 14, on ? INK : '#fff'); };
    small('brake', R - 208, B - 60, 'Freio'); small('back', R - 72, B - 186, 'Pista', d.wrong > 0.7);
  }
  function hud(d, W, H, o = {}) {
    steerOn = false; if (begin(W, H, 'hud')) return; const r = state.dogs[1 - d.i], cx = w / 2, x0 = sa.l + 10, x1 = w - sa.r - 10, y0 = sa.t + 8, B = h - sa.b, pl = d.fin ? d.place : d.dist >= r.dist ? 1 : 2;
    // the rival, in the picture or off it
    const p = o.project ? o.project(r.x, 2.9, r.z) : { on: false }, gap = Math.round(Math.abs(r.dist - d.dist)), away = Math.hypot(r.x - d.x, r.z - d.z);
    if (p.on && away > 5) { const y = Math.max(y0 + 176, Math.min(B - 110, p.y / u)), low = touch && !d.fin && y > B - 225, x = Math.max(x0 + 24, Math.min(low ? w - sa.r - 206 : x1 - 24, p.x / u)); /* clear of the buttons */ stroke('#fff', 4); ctx.beginPath(); ctx.moveTo(x - 9, y - 15); ctx.lineTo(x + 9, y - 15); ctx.lineTo(x, y - 1); ctx.closePath(); ctx.stroke(); ctx.fillStyle = COL.p[r.i]; ctx.fill(); text(`${gap} m`, x, y - 28, 16, '#fff', 'center', 5); }
    else if (!p.on) { // an arrow that turns towards it, seen from above
      const a = Math.atan2(-(r.x - d.x) * Math.cos(d.ch) + (r.z - d.z) * Math.sin(d.ch), (r.x - d.x) * Math.sin(d.ch) + (r.z - d.z) * Math.cos(d.ch)), s = `${gap} m ${r.dist < d.dist ? 'atrás' : 'à frente'}`, k = wide(s, 15) + 50, y = touch ? B - 24 : B - 88;
      panel(cx - k / 2, y - 15, k, 30, COL.pDark[r.i], 15); tri(cx - k / 2 + 20, y, 9, a, '#fff'); text(s, cx + 14, y + 1, 15, '#fff');
    }
    // place, lap, time; map; pause
    panel(x0, y0, 156, 62, undefined, 14, COL.p[d.i]); text(`${pl}.`, x0 + 34, y0 + 32, 42, pl === 1 ? YEL : '#fff'); text(`Volta ${Math.min(tune.laps, Math.max(1, Math.floor(d.dist / Track.L) + 1))}/${tune.laps}`, x0 + 68, y0 + 20, 17, '#fff', 'left'); text(time(d.fin || state.race), x0 + 68, y0 + 44, 17, SOFT, 'left');
    btn('pause', x1 - 48, y0, 48, 48, '', { icon: ICON.pause }); miniMap(x1 - 56 - 64, y0 + 39, d.i);
    const net = o.online ? o.note || (o.ping > 150 ? `Rede lenta: ${Math.round(o.ping)} ms` : '') : '';
    if (net) { const a = x0 + 164, b = x1 - 192; tag(net, (a + b) / 2, y0 + 24, 14, '#ffb3a6', b - a); }
    // one line for what matters now, then the short messages
    const y = y0 + 98, max = Math.min(460, x1 - x0);
    if (d.warnT > 0 && d.warn) { const k = Math.min(max, wide(d.warn, 22) + 40); panel(cx - k / 2, y - 20, k, 40, !calm() && Math.floor(d.warnT * 6) % 2 ? '#c4161c' : '#8f1015', 12, '#fff'); fit(d.warn, cx, y + 1, 22, '#fff', k - 20); }
    else if (d.wrong > 0.7) tag(`Contramão! ${touch ? 'Toque em Pista' : names(d.dev).back + ' volta'}`, cx, y, 18, '#fff', max, '#8f1015');
    else { const t = touch ? touchHint(d) : d.hint; if (t) tag(t, cx, y, 16, YEL, max); }
    if (d.msgT > 0 && d.msg) { ctx.globalAlpha = Math.min(1, d.msgT * 5); fit(d.msg, cx, y + 42, 28, d.msgC, max, 'center', 7); ctx.globalAlpha = 1; }
    if (state.count > 0) text(state.count > 3 ? 'Preparar' : String(Math.ceil(state.count)), cx, y + 66, state.count > 3 ? 42 : 76, YEL, 'center', 11);
    if (d.fin) { if (!r.fin) tag('Esperando o rival chegar', cx, B - 60, 17, '#fff', 320); }
    else if (touch) { steerOn = true; controls(d); }
    else { // a computer: the charge bar and its key
      const bw = 210, bx = cx - bw / 2, by = B - 62, ok = d.energy >= 1; panel(bx - 10, by, bw + 20, 54); text(INFO[d.breed].act, bx, by + 15, 15, '#fff', 'left'); text(names(d.dev).act, bx + bw, by + 15, 14, ok ? YEL : '#cfc8dd', 'right');
      ctx.fillStyle = '#5a4f6e'; ctx.beginPath(); ctx.roundRect(bx, by + 28, bw, 18, 9); ctx.fill(); if (d.energy > 0.05) { ctx.fillStyle = ok ? (blink(18) > 0.5 ? YEL : CREAM) : COL.p[d.i]; ctx.beginPath(); ctx.roundRect(bx, by + 28, Math.max(18, bw * Math.min(1, d.energy)), 18, 9); ctx.fill(); } paw(bx + 11, by + 37, 11, ok ? INK : '#fff');
    }
    ctx.restore();
  }

  // ---- Pause and results ---------------------------------------------------------------------------------
  const key = k => (touch ? '' : ` (${k})`);
  function pause(W, H, o = {}) {
    if (begin(W, H, 'pause')) return; ctx.fillStyle = 'rgba(43,36,56,0.45)'; ctx.fillRect(0, 0, w, h);
    const cx = w / 2, ph = 292, y = Math.max(sa.t + 8, (h - ph) / 2), x = cx - 170; panel(x, y, 340, ph, 'rgba(43,36,56,0.95)', 18, YEL); text('Pausa', cx, y + 30, 32, '#fff');
    if (o.note) lines(o.note, 14, 310).slice(0, 2).forEach((s, i, a) => fit(s, cx, y + 63 + (i - (a.length - 1) / 2) * 17, 14, '#ffb3a6', 316)); else if (o.online) text('A corrida para nos dois aparelhos.', cx, y + 63, 14, SOFT);
    if (o.line) text(o.line, cx, y + ph - 12, 12, SOFT);
    btn('resume', x + 20, y + 84, 300, 56, 'Continuar' + key('P'), { c: '#1f6b3a', line: GREEN, z: 21 }); btn('swap', x + 20, y + 150, 300, 52, 'Trocar de raça' + key('Q'), { c: PURPLE });
    btn('leave', x + 20, y + 218, canFull() ? 118 : 174, 48, 'Sair', { c: '#4a3f5f' }); toggles(x + 320, y + 218); langMenu();
    ctx.restore();
  }
  function results(W, H, o = {}) {
    if (begin(W, H, 'results')) return; const m = o.me || 0, a = state.dogs[m], b = state.dogs[1 - m], win = state.winner === m, x0 = sa.l + 12, x1 = w - sa.r - 12, by = h - sa.b - 66, off = state.over < 1.5;
    const pw = Math.min(400, (x1 - x0) * 0.54), px = x1 - pw, y = sa.t + 8, D = d => (d.fin ? time(d.fin) : 'não chegou'), best = d => (d.laps.length ? time(Math.min(...d.laps)) : '...');
    const rows = [['Tempo', D(a), D(b)], ['Melhor volta', best(a), best(b)], ['Rasteiras no rival', a.traps, b.traps], ['Habilidade usada', a.used, b.used], ['Trombadas', a.hits, b.hits], ['Passou raspando', a.nears, b.nears], ['Impulsos', a.drifts, b.drifts]];
    const step = Math.min(34, (by - 10 - y - 44) / rows.length), c = [px + pw - 154, px + pw - 54]; panel(px, y, pw, 44 + step * rows.length, undefined, 16);
    [[a, 'Você'], [b, o.online ? 'Rival' : 'Computador']].forEach(([d, s], i) => { panel(c[i] - 48, y + 8, 96, 28, COL.pDark[d.i], 10); fit(s, c[i], y + 23, 16, '#fff', 90); });
    rows.forEach((r, i) => { const q = y + 42 + step * (i + 0.5); fit(r[0], px + 14, q, 16, SOFT, pw - 222, 'left'); for (const k of [0, 1]) fit(String(r[k + 1]), c[k], q, i ? 17 : 19, '#fff', 88); });
    const lx = (x0 + px - 8) / 2, lw = px - 12 - x0; fit(win ? 'Você venceu!' : o.online ? 'O rival venceu!' : 'O computador venceu!', lx, y + 24, 34, win ? YEL : CREAM, lw, 'center', 10); fit(`com o ${INFO[(win ? a : b).breed].name}`, lx, y + 56, 18, '#fff', lw, 'center', 6);
    const g = 10, rw = (x1 - x0 - g * 2) * 0.4, sw = (x1 - x0 - g * 2) * 0.36, ew = x1 - x0 - g * 2 - rw - sw;
    btn('rematch', x0, by, rw, 56, 'Revanche' + key('Enter'), { c: '#a34a00', line: COL.p[0], z: 21, off }); btn('swap', x0 + rw + g, by, sw, 56, 'Trocar de raça' + key('Q'), { c: PURPLE, off }); btn('leave', x1 - ew, by, ew, 56, 'Sair', { off });
    ctx.restore();
  }

  return { get touch() { return touch; }, get portrait() { return tall(); }, size, read, actions, title, stage, select, hud, pause, results, full, release };
})();
