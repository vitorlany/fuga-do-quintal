// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
'use strict';
// ---- Built to be checked ----------------------------------------------------------------
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value }); // live: tune.accel is CONFIG.accel.value
const STEP = 1 / 60; let W = 1280, H = 720; // the split screen's size; one player per screen fills the window instead
const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const CHEAP = params.get('render') === 'cheap';
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed;
function rng() { // mulberry32; every gameplay random call reads this
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
let vs = 9; const vr = () => { vs = (vs * 16807) % 2147483647; return vs / 2147483647; }; // looks only
const events = [];
// Who plays where. split: two on this screen; solo: one against the computer; net: one here, one on another device
let mode = 'split', me = 0;
const guest = () => Net.role === 'guest', full = () => mode !== 'split' || scene === 'title';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const { at, wrap, mod, wrapA } = Track; let L = 0, zones = []; // L and zones: the loaded map's

// ---- Screen: the 3D canvas, with the panels drawn on a 2D canvas over it -------------------
const canvas = document.getElementById('game'), ctx = canvas.getContext('2d'), glc = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: !CHEAP });
renderer.shadowMap.enabled = !CHEAP; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setScissorTest(true);
renderer.shadowMap.autoUpdate = false;
let SC = 1, quality = Solo.touch ? 0.85 : 1, fitKey = '', odd = 0, fps = 60;
function fit() {
  const whole = scene !== 'figures' && full(), z = whole ? Solo.size() : { W: 1280, H: 720 }; W = z.W; H = z.H;
  SC = Math.min(innerWidth / W, innerHeight / H); const r = devicePixelRatio || 1, w = Math.round(W * SC), h = Math.round(H * SC);
  const r2 = Solo.touch ? Math.min(r, 2) : r; canvas.width = Math.round(w * r2); canvas.height = Math.round(h * r2);
  renderer.setPixelRatio(CHEAP ? 0.5 : Math.max(0.6, Math.min(r, Solo.touch ? 1.6 : 2) * quality)); renderer.setSize(w, h);
  for (const c of [canvas, glc]) { c.style.width = w + 'px'; c.style.height = h + 'px'; c.style.left = Math.floor((innerWidth - w) / 2) + 'px'; c.style.top = Math.floor((innerHeight - h) / 2) + 'px'; }
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}
function refit() { const k = [innerWidth, innerHeight, devicePixelRatio, scene === 'figures', full(), Solo.touch, quality].join(); if (k !== fitKey) { fitKey = k; fit(); } }
let slow = 0, tried = null; // a device that cannot keep up gets a softer picture, then no shadows
function pace(dt) {
  if (dt > 0 && dt < 0.5) fps += (1 / dt - fps) * 0.04;
  if (CHEAP || document.hidden || (scene !== 'play' && scene !== 'select')) return; slow = clamp(slow + (dt > 0.0215 ? dt : -dt * 1.5), -1.5, 3);
  if (slow > 1.1) { // about a second behind
    slow = -1.5; if (tried && fps < tried.fps * 1.06 && tried.n >= 2) { quality = tried.q; shadows(true); tried.n = 99; return; } // it did not help: the screen itself is limited (battery saver)
    if (tried && tried.n >= 99) return; if (!tried) tried = { fps, q: quality, n: 0 }; tried.n++;
    if (quality > 0.65) quality -= 0.15; else if (renderer.shadowMap.enabled) shadows(false); else if (quality > 0.5) quality = 0.5;
  }
}
function shadows(on) { if (renderer.shadowMap.enabled === on) return; renderer.shadowMap.enabled = on; world.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
function text(s, x, y, size, c, align = 'center', edge = 0) {
  s = I18n.tr(s); // the player's language, only here at the last moment
  ctx.font = `bold ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (edge) { ctx.lineJoin = 'round'; ctx.lineWidth = edge; ctx.strokeStyle = COL.ink; ctx.strokeText(s, x, y); }
  ctx.fillStyle = c; ctx.fillText(s, x, y);
}
function panel(x, y, w, h, c = 'rgba(43,36,56,0.86)', r = 14, line) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = c; ctx.fill();
  if (line) { ctx.lineWidth = 4; ctx.strokeStyle = line; ctx.stroke(); }
}

// ---- Input: keyboard halves and gamepads, one shape for all ---------------------------------
const down = new Set(), hit = new Set();
const pressed = code => hit.has(code);
const OURS = /^(Space|Arrow|Enter|Backspace|Tab|Period|Slash)/;
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); hit.add(e.code); }
  if (OURS.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('pointerdown', () => startAudio());
addEventListener('blur', () => { down.clear(); if (scene === 'play' && mode !== 'net') scene = 'pause'; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { down.clear(); if (scene === 'play' && mode !== 'net') scene = 'pause'; } });
const KEYS = {
  wasd: { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', drift: ['Space'], act: ['KeyE'], back: 'KeyR', ok: ['KeyE', 'Space'], names: { drift: 'Espaço', act: 'E', back: 'R', move: 'W A S D' } },
  arrows: { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', drift: ['ShiftRight', 'Period'], act: ['Enter', 'NumpadEnter'], back: 'Backspace', ok: ['Enter', 'NumpadEnter'], names: { drift: 'Shift dir. ou ponto', act: 'Enter', back: 'Backspace', move: 'setas' } },
};
const PADN = { drift: 'A', act: 'X', back: 'Y', move: 'gatilhos e analógico' };
const pads = {}; // index -> {now, was}
function pollPads() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < 4; i++) {
    const g = list[i];
    if (!g || !g.connected) { if (pads[i]) { delete pads[i]; if (scene === 'play' && mode !== 'net' && (mode === 'solo' ? lastDev === 'pad' + i : slots.some(s => s.dev === 'pad' + i))) { scene = 'pause'; state.note = 'Controle desconectado'; } } continue; }
    const b = k => !!(g.buttons[k] && g.buttons[k].pressed), v = k => (g.buttons[k] ? g.buttons[k].value : 0), ax = g.axes[0] || 0;
    const dead = Math.abs(ax) < 0.16 ? 0 : (ax - Math.sign(ax) * 0.16) / 0.84;
    const now = { steer: clamp(dead + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), -1, 1), gas: Math.max(v(7), b(12) ? 1 : 0), brake: Math.max(v(6), b(13) ? 1 : 0), a: b(0), x: b(2), y: b(3), bb: b(1), start: b(9), left: b(14) || ax < -0.6, right: b(15) || ax > 0.6 };
    pads[i] = { now, was: pads[i] ? pads[i].now : now };
  }
}
const padEdge = (p, k) => p.now[k] && !p.was[k];
const anyPad = k => Object.values(pads).some(p => padEdge(p, k));
const NONE = { steer: 0, gas: 0, brake: 0, drift: false, act: false, back: false, left: false, right: false, ok: false, no: false };
const EDGES = ['act', 'back', 'left', 'right', 'ok', 'no', 'pause'];
let lastDev = 'wasd', mine = NONE, theirs = NONE;
function readMe() { // every control on this device drives the one dog
  const o = { ...NONE, pause: false };
  for (const dev of ['wasd', 'arrows', ...Object.keys(pads).map(i => 'pad' + i), 'touch']) {
    const i = dev === 'touch' ? Solo.read() : read(dev); let on = false;
    for (const k in NONE) { if (i[k]) on = true; if (typeof NONE[k] === 'number') { if (Math.abs(i[k] || 0) > Math.abs(o[k])) o[k] = i[k]; } else o[k] = o[k] || !!i[k]; }
    if (on) lastDev = dev;
  }
  const A = Solo.actions; for (const k of ['left', 'right', 'ok', 'no']) if (A.has(k)) o[k] = true;
  if (A.has('rematch')) o.ok = true; if (A.has('swap')) o.no = true;
  o.pause = pressed('KeyP') || pressed('Escape') || anyPad('start') || A.has('pause') || A.has('resume'); return o;
}
let heard = null, seenIn = null, quiet = 0, qt = 0, heardB = 0; // the other device's input: presses come as running counts, so none is lost
function readNet() {
  const i = Net.input; if (!i || !Array.isArray(i.c)) { quiet = 999; return NONE; }
  quiet = i === seenIn ? quiet + 1 : 0; const qn = +i.q || 0;
  // qt: where this race stands on the guest's own count of steps. The quickest trips set it, and it runs on while a message is late.
  if (Math.abs(qn - qt) > 90) qt = qn; else if (quiet) qt += quiet < 45 ? 1 : 0; else qt = Math.max(qn, qt + 1 + (qn - qt - 1) * 0.03); seenIn = i; const n = v => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
  const o = { steer: n(i.steer), gas: Math.max(0, n(i.gas)), brake: Math.max(0, n(i.brake)), drift: !!i.drift };
  EDGES.forEach((k, e) => { o[k] = !!heard && i.c[e] > heard[e]; }); heard = i.c.slice();
  o.breed = i.bn > heardB && Number.isInteger(i.b) && i.b >= 0 && i.b < BREEDS.length ? i.b : -1; heardB = +i.bn || 0; return quiet > 45 ? { ...NONE } : o;
}
const absent = d => d.dev === 'net' && (!Net.on || quiet > 60); // the computer keeps a lost player's dog running
function read(dev) {
  if (dev === 'me') return mine; if (dev === 'net') return theirs;
  if (KEYS[dev]) {
    const k = KEYS[dev], on = c => (down.has(c) ? 1 : 0), any = a => a.some(c => hit.has(c));
    return { steer: on(k.r) - on(k.l), gas: on(k.u), brake: on(k.d), drift: k.drift.some(c => down.has(c)), act: any(k.act), back: hit.has(k.back), left: hit.has(k.l), right: hit.has(k.r), ok: any(k.ok), no: hit.has(k.d) || hit.has(k.back) };
  }
  const p = dev && pads[dev.slice(3)]; if (!p) return NONE;
  return { steer: p.now.steer, gas: p.now.gas, brake: p.now.brake, drift: p.now.a, act: padEdge(p, 'x'), back: padEdge(p, 'y'), left: padEdge(p, 'left'), right: padEdge(p, 'right'), ok: padEdge(p, 'a'), no: padEdge(p, 'bb') };
}
const names = dev => { const k = dev === 'me' ? lastDev : dev; return KEYS[k] ? KEYS[k].names : PADN; };
const keyed = dev => !!KEYS[dev === 'me' ? lastDev : dev];

// ---- Audio ---------------------------------------------------------------------------------
let audio = null, muted = false;
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume; out.connect(ac.destination); audio = { ac, out };
  }
  if (audio.ac.state !== 'running') audio.ac.resume();
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = m ? 0 : tune.volume; }
addEventListener('tune', () => setMuted(muted));
let ear = null, PRED = false, fx = []; // ear: whose device a sound is for (null: both). fx: what the other device must hear and see
function to(d, fn) { const was = ear; ear = d.i; fn(); ear = was; }
function tone(f, dur, type = 'square', vol = 0.2, to = f, wait = 0) {
  if (PRED || scene === 'title') return;
  if (Net.role === 'host') { if (ear !== me && fx.length < 80) fx.push(['t', Math.round(f), dur, type, vol, Math.round(to), wait]); if (ear !== null && ear !== me) return; }
  if (!audio || muted) return;
  const t = audio.ac.currentTime + wait, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}
const SFX = {
  paw: k => tone(90 + k * 70, 0.05, 'triangle', 0.1, 55), bump: () => tone(150, 0.12, 'square', 0.1, 70),
  hit: () => { tone(420, 0.35, 'sawtooth', 0.2, 90); tone(900, 0.12, 'square', 0.1, 300); tone(700, 0.3, 'triangle', 0.18, 330, 0.25); },
  boost: () => tone(300, 0.35, 'sawtooth', 0.11, 1100), near: () => { tone(900, 0.07, 'triangle', 0.2); tone(1350, 0.1, 'triangle', 0.2, 1350, 0.07); },
  full: () => [660, 880, 1320].forEach((f, i) => tone(f, 0.12, 'triangle', 0.2, f, i * 0.08)),
  warn: () => { tone(980, 0.09, 'square', 0.09); tone(980, 0.09, 'square', 0.09, 980, 0.16); },
  trap: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.11, f, i * 0.07)),
  beep: f => tone(f, 0.22, 'square', 0.15), lap: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.14, 'triangle', 0.22, f, i * 0.09)),
};
const TUNE_M = [0, 4, 7, 9, 7, 4, 2, 4, 0, 4, 7, 12, 9, 7, 4, 2, 5, 9, 12, 9, 7, 4, 7, 4, 2, 5, 9, 7, 4, 2, 0, -5], TUNE_B = [0, 0, -3, -3, 5, 0, 7, 0];
let beat = -1;
function music(t, fast) { // a small bouncy tune, on the step
  const n = Math.floor(t / (fast ? 0.17 : 0.205)); if (n === beat) return; beat = n;
  if (n % 2 === 0 || n % 8 === 3) tone(523 * 2 ** (TUNE_M[n % 32] / 12), 0.14, 'triangle', 0.055);
  if (n % 4 === 0) tone(131 * 2 ** (TUNE_B[Math.floor(n / 4) % 8] / 12), 0.2, 'triangle', 0.13);
}

// ---- The 3D world -----------------------------------------------------------------------------
const world = new THREE.Scene(), { sun, dome } = World.init(world); if (Solo.touch) sun.shadow.mapSize.set(1024, 1024);
const models = [{}, {}]; // made the first time they are seen
function idle(o) { const f = o.updateMatrixWorld; o.updateMatrixWorld = function (k) { if (this.visible) f.call(this, k); }; } // sixteen dogs of 28 bones: only those on the screen cost anything
function dogModel(slot, b) { return models[slot][b] || (models[slot][b] = (m => { m.root.visible = false; idle(m.root); world.add(m.root); return m; })(makeDog(b, slot))); }
const hazPool = { cat: [], mail: [], vac: [] };
function hazModel(type, i) { while (hazPool[type].length <= i) { const m = makeHaz(type); idle(m.root); world.add(m.root); hazPool[type].push(m); } return hazPool[type][i]; }
Abil.init();
const podium = group(world, STAGE.x, 0, STAGE.z); podium.visible = false;
part(podium, 'box', '#ffe27a', [1.5, 0.85, 0], [2.9, 1.7, 3]); part(podium, 'box', '#cfc8dd', [-1.7, 0.4, 0], [2.9, 0.8, 3]);
const cams = [0, 1].map(() => new THREE.PerspectiveCamera(66, 640 / 720, 0.3, 1200));
const wide = new THREE.PerspectiveCamera(50, W / H, 0.3, 1200);
// Particles: small tumbling chips (dust, letters, confetti, sparks)
const PN = 360, chips = new THREE.InstancedMesh(GEO.box, new THREE.MeshLambertMaterial({ color: '#fff' }), PN); chips.frustumCulled = false; world.add(chips);
const parts = Array.from({ length: PN }, () => ({ t: 0, d: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0, r: 0, flat: 0 })); let pi = 0;
const tmpC = new THREE.Color(), tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3();
for (let i = 0; i < PN; i++) chips.setColorAt(i, tmpC.set('#fff'));
function puff(x, y, z, c, n, sp, o = {}) {
  if (PRED) return; if (Net.role === 'host' && fx.length < 80) fx.push(['p', +x.toFixed(2), +y.toFixed(2), +z.toFixed(2), c, n, sp, o]);
  for (let k = 0; k < n; k++) {
    const p = parts[pi], a = vr() * 6.283, v = sp * (0.4 + vr() * 0.6);
    Object.assign(p, { t: o.d || 0.6, d: o.d || 0.6, x, y, z, vx: Math.sin(a) * v + (o.vx || 0), vz: Math.cos(a) * v + (o.vz || 0), vy: (o.up || 2) * (0.5 + vr()), s: (o.s || 0.22) * (0.6 + vr() * 0.8), g: o.g === undefined ? 5 : o.g, r: vr() * 6, flat: o.flat || 0 });
    chips.setColorAt(pi, tmpC.set(Array.isArray(c) ? c[Math.floor(vr() * c.length)] : c)); pi = (pi + 1) % PN;
  }
}
function stepChips() { for (const p of parts) if (p.t > 0) { p.t -= STEP; p.x += p.vx * STEP; p.z += p.vz * STEP; p.y += p.vy * STEP; p.vy -= p.g * STEP; if (p.y < 0.08) { p.y = 0.08; p.vx *= 0.9; p.vz *= 0.9; p.vy = 0; } } }
function drawChips() {
  let any = false; parts.forEach((p, i) => { if (p.t <= 0 && p.off) return; p.off = p.t <= 0; any = true; const k = p.t > 0 ? Math.min(1, p.t / p.d * 2) * p.s : 0; tmpE.set(p.r + p.t * 7, p.r * 2, p.t * 5); chips.setMatrixAt(i, tmpM.compose(tmpP.set(p.x, p.y, p.z), tmpQ.setFromEuler(tmpE), tmpS.set(k, p.flat ? k * 0.1 : k, k * (p.flat ? 1.4 : 1)))); });
  if (any) { chips.instanceMatrix.needsUpdate = true; chips.instanceColor.needsUpdate = true; }
}
function view(cam, x, y, w, h) { // a part of the 1280x720 screen
  const X = Math.round(x * SC), Yb = Math.round((H - y - h) * SC), WW = Math.round(w * SC), HH = Math.round(h * SC);
  renderer.setViewport(X, Yb, WW, HH); renderer.setScissor(X, Yb, WW, HH);
  cam.aspect = w / h; cam.updateProjectionMatrix(); dome.position.set(cam.position.x, 0, cam.position.z); renderer.render(world, cam);
  renderer.info.render.frame++; // the shadow pass marks the skeletons as done for the next view too: without this a second view shows the dogs of the first
}
function sunOn(x, z, r) { sun.position.set(x - 95, 105, z + 70); sun.target.position.set(x, 0, z); const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; c.updateProjectionMatrix(); if (!Solo.touch || odd++ % 2 === 0) renderer.shadowMap.needsUpdate = true; } // a phone redraws its shadows every other frame
const V3 = new THREE.Vector3();
function project(cam, x, y, z, vx, vw) { // world point to the 1280x720 screen
  V3.set(x, y, z).project(cam); return { x: vx + (V3.x + 1) / 2 * vw, y: (1 - V3.y) / 2 * H, on: V3.z < 1 && Math.abs(V3.x) < 1 && Math.abs(V3.y) < 1, behind: V3.z >= 1 };
}
function hideAll() {
  for (const m of models) for (const b in m) m[b].root.visible = false;
  for (const t of HAZ) for (const m of hazPool[t]) m.root.visible = false;
  Abil.hide(); podium.visible = false;
}

// ---- State ------------------------------------------------------------------------------------
let scene, state;
const PN_ = ['Laranja', 'Azul'];
const HN = { cat: 'gato', mail: 'carteiro', vac: 'aspirador' };
let slots = [{ dev: 'wasd', breed: 0, st: 'ready' }, { dev: null, breed: 1, st: 'empty' }];
function newDog(i) {
  const b = BREEDS[slots[i].breed], s = -7 - i * 1.5, l = i ? 2.6 : -2.6, p = at(s, l);
  return { i, breed: b, dev: slots[i].st === 'empty' ? null : slots[i].dev, x: p.x, z: p.z, px: p.x, pz: p.z, h: p.h, ph: p.h, va: p.h, v: 0, idx: Math.floor(mod(s) / Track.D), s: mod(s), l, dist: s,
    ch: p.h, pch: p.h, fov: 66, energy: tune.start_charge, drift: 0, charge: 0, boost: 0, stun: 0, stunMax: 1, stunKind: '', safe: 0, act: 0, phase: i, lean: 0, wrong: 0,
    laps: [], lapT: 0, fin: 0, place: i + 1, traps: 0, hits: 0, nears: 0, drifts: 0, used: 0, msg: '', msgT: 0, msgC: '#fff', hint: '', warn: '', warnT: 0, wait: 1, lane: 0, tick: 0 };
}
function reset() {
  seed = Number(params.get('seed')) || CONFIG.seed;
  state = { t: 0, count: 3.6, race: 0, lap: 1, dogs: [], haz: [], holes: [], rings: [], over: 0, winner: -1, gained: '', note: '' };
  state.dogs = [newDog(0), newDog(1)];
  parts.forEach(p => { p.t = 0; }); fillHaz(1);
}
function fillHaz(lap) { // the street fills up as the leader's laps go by
  const k = '_' + clamp(lap, 1, 3), want = { cat: tune['cats' + k], mail: tune['mail' + k], vac: tune['vac' + k] };
  for (const type of HAZ) for (let n = state.haz.filter(h => h.type === type).length; n < want[type]; n++) {
    let s = 0, ok = false; // far from the start, from each other and from the dogs
    for (let tries = 0; tries < 40 && !ok; tries++) {
      s = lap === 1 && type === 'cat' && n === 0 ? 62 : 45 + rng() * (L - 75);
      ok = state.haz.every(h => Math.abs(wrap(h.home - s)) > 17) && state.dogs.every(d => Math.abs(wrap(d.s - s)) > 45);
    }
    const side = rng() < 0.5 ? -1 : 1, l = type === 'cat' ? side * (HW + 1.6) : (rng() * 2 - 1) * 4;
    state.haz.push({ type, home: s, s, l, side, mode: 'roam', t: 0, a: rng() * 6, go: 0, dir: -1, own: -1, tgt: -1, off: 0, mv: 0, n, panic: 0, cd: [0, 0], near: [99, 99] });
  }
}
const say = (d, m, c = '#fff', t = 1.5) => { d.msg = m; d.msgC = c; d.msgT = t; };
const pos = d => (d.dist >= state.dogs[1 - d.i].dist ? 1 : 2);

function warn(d, m) { d.warn = m; d.warnT = 1.8; to(d, SFX.warn); }
function knock(d, kind, own, hole) { // a dog runs into something
  d.stunKind = hole ? 'hole' : 'fall'; d.stun = d.stunMax = hole ? tune.hole_stun : tune.tumble_time; d.safe = d.stun + tune.safe_time; d.v *= hole ? 0 : 0.35; d.drift = 0; d.charge = 0; d.boost = 0; d.hits++;
  SFX.hit(); puff(d.x, 0.8, d.z, ['#fff6df', '#ffe14d'], 16, 5, { up: 4 }); if (kind === 'mail') puff(d.x, 1.6, d.z, '#fffdf6', 18, 5, { up: 6, g: 4, d: 1.6, s: 0.5, flat: 1 });
  const t = { cat: 'O gato te derrubou!', mail: 'Trombou no carteiro!', vac: 'O aspirador te pegou!', '': 'Caiu no buraco!' }[kind];
  say(d, hole && kind ? `${HN[kind][0].toUpperCase() + HN[kind].slice(1)} no buraco!` : t, '#ffb3a6', 1.5);
  if (own >= 0 && own !== d.i) { const o = state.dogs[own]; o.traps++; say(o, 'Rasteira! ' + (kind ? HN[kind] : 'buraco') + ' no rival', '#ffe27a', 2); SFX.trap(); events.push('trap'); }
}

// ---- Hazards ------------------------------------------------------------------------------------
function stepHaz(h) {
  const dt = STEP; h.a += dt; h.t += dt; h.mv = 0; h.panic = Math.max(0, h.panic - dt);
  if (h.mode === 'down') { if (h.t > 5) { Object.assign(h, { mode: 'roam', s: h.home, l: h.type === 'cat' ? h.side * (HW + 1.6) : 0, own: -1, tgt: -1, go: 0, t: 0 }); if (state.dogs.some(d => Math.abs(wrap(d.s - h.s)) < 30)) { h.mode = 'down'; h.t = 4; } } return; }
  if (h.mode === 'roam') {
    if (h.type === 'cat') { // waits on the kerb and bolts across when a dog comes
      if (!h.go && h.t > 1.4 && state.dogs.some(d => { const k = wrap(h.s - d.s); return k > 12 && k < 13 + d.v * 1.25; })) { h.go = 1; h.t = 0; }
      if (h.go && h.t > 0.3) { h.mv = 1; h.l -= h.side * tune.cat_speed * dt; if (h.l * h.side < -(HW + 1.6)) { h.side *= -1; h.l = h.side * (HW + 1.6); h.go = 0; h.t = 0; } }
    } else if (h.type === 'mail') { // walks against the race; a dog close by scares him stiff
      if (state.dogs.some(d => { const k = wrap(h.s - d.s); return k > 0 && k < 15 && d.v > 5; })) h.panic = 0.7;
      if (!h.panic) { h.mv = 1; h.s = mod(h.s + h.dir * tune.mail_speed * dt); h.l = Math.sin(h.a * 0.35) * 5; const k = wrap(h.s - h.home); if (Math.abs(k) > 16) h.dir = -Math.sign(k); }
    } else { h.mv = 1; h.l = Math.sin(h.a * 0.8) * 5; h.s = mod(h.home + Math.sin(h.a * 0.5) * 5); } // sweeps the road and sucks dogs in
  } else {
    h.mv = 1; Abil.stepHaz(h);
  }
  const p = at(h.s, h.l);
  if (h.mode !== 'roam' && Math.floor(h.a * 60) % 5 === 0) puff(p.x, 0.2, p.z, '#e9d9c0', 1, 1, { d: 0.45, s: 0.35 });
  for (const o of state.holes) if (h.mode === 'roam' && !o.guest && o.wait <= 0 && Math.abs(wrap(o.s - h.s)) < 1.5 && Math.abs(o.l - h.l) < 1.5) { o.guest = h.type; drop(h); puff(p.x, 0.4, p.z, '#8a5636', 10, 3); return; }
  for (const d of state.dogs) {
    h.cd[d.i] = Math.max(0, h.cd[d.i] - dt);
    const q = Math.hypot(p.x - d.x, p.z - d.z), rad = h.type === 'vac' ? 1.75 : h.type === 'mail' ? 1.35 : 1.25;
    const live = h.mode === 'roam' || (h.own !== d.i && h.mode !== 'sent');
    if (h.type === 'vac' && h.mode !== 'sent' && live && q < tune.vac_reach && q > 1 && d.stun <= 0 && d.safe <= 0) { const f = tune.vac_pull * (1 - q / tune.vac_reach) * dt; d.x += (p.x - d.x) / q * f; d.z += (p.z - d.z) / q * f; }
    if (live && q < rad && d.stun <= 0 && d.safe <= 0 && !d.fin && !Abil.shielded(d, h)) { knock(d, h.type, h.own, false); drop(h); return; }
    // a near miss: it came close, and now it is going away
    if (live && d.stun <= 0 && d.v > 8 && !h.cd[d.i] && h.near[d.i] < tune.near_radius && q > h.near[d.i] + 0.25) {
      h.cd[d.i] = 4; if (d.safe <= 0 && !d.fin) { d.nears++; gain(d, tune.near_miss); say(d, 'Passou raspando!', '#b9f0ff', 0.9); to(d, SFX.near); }
    }
    h.near[d.i] = q;
  }
}
function drop(h) { const p = at(h.s, h.l); puff(p.x, 0.7, p.z, '#fff6df', 10, 4, { up: 3 }); h.mode = 'down'; h.t = 0; }
function gain(d, k) { const was = d.energy; d.energy = Math.min(1, d.energy + k); if (was < 1 && d.energy >= 1 && d.dev) to(d, SFX.full); }

// ---- Dogs -----------------------------------------------------------------------------------------
const mapK = k => (CONFIG[Track.id + '_' + k] ? tune[Track.id + '_' + k] : 1);
const zoneAt = (s, l) => zones.find(z => { const k = wrap(s - z.s); return k >= 0 && k < z.len && Math.abs(l - z.l) < z.w / 2; });
function loadMap(id) { // the race, the little map and the world all change together
  const m = World.load(id); L = Track.L; zones = m.zones; MAP = mapDraw(); return m;
}
let mapSel = '', mapAt = -1, mapNews = -9; // the map chosen; it is built a moment later, so running along the row never stutters
function chooseMap(id, mine = true) {
  if (!MAPS.some(m => m.id === id) || id === mapSel) return; mapSel = id; mapAt = clock.now() + 0.18; mapNews = clock.now(); if (mine) { SFX.paw(1); try { localStorage.setItem('mapa', id); } catch (e) { /* private window */ } }
}
const nextMap = d => chooseMap(MAPS[(MAPS.findIndex(m => m.id === mapSel) + d + MAPS.length) % MAPS.length].id);
function start() { if (Track.id !== mapSel) loadMap(mapSel); reset(); scene = 'play'; }
function think(d) { // the computer's dog
  let want = d.lane; d.tick -= STEP;
  if (d.tick <= 0) { d.tick = 0.5 + rng(); d.lane = clamp(Track.curvAt(d.s + 18) * 90 + (rng() * 2 - 1) * 2, -4.5, 4.5); }
  let best = 26;
  for (const h of state.haz) { if (h.mode === 'down' || h.mode === 'sent' || h.own === d.i) continue; const k = wrap(h.s - d.s); if (k > 0 && k < best && Math.abs(h.l - want) < 2.6) { best = k; want = h.l > 0 ? h.l - 4 : h.l + 4; } }
  for (const h of state.holes) { if (h.own === d.i) continue; const k = wrap(h.s - d.s); if (k > 0 && k < 11 && Math.abs(h.l - want) < 2.6) want = h.l > 0 ? h.l - 3.6 : h.l + 3.6; }
  for (const z of zones) { const k = wrap(z.s + z.len / 2 - d.s); if (k < 6 || k > 30) continue; if (z.kind === 'boost') { if (Math.abs(z.l - want) < 6 && best > 20) want = z.l; } else if (Math.abs(z.l - want) < z.w / 2 + 0.8) want = z.l + (z.l > 0 ? -1 : 1) * (z.w / 2 + 1.6); }
  want = Abil.dodge(d, want);
    const p = at(d.s + 9 + d.v * 0.25, clamp(want, -HW + 0.8, HW - 0.8)), e = wrapA(Math.atan2(p.x - d.x, p.z - d.z) - d.h);
  const c = Track.curvAt(d.s + 8); d.wait -= STEP;
  const act = d.energy >= 1 && d.wait <= 0 && state.race > 6; if (d.energy < 1) d.wait = rng() * tune.ai_wait;
  return { ...NONE, steer: clamp(-e * 3, -1, 1), gas: 1, drift: Math.abs(c) > 0.036 && Math.abs(e) > 0.12 && d.charge < tune.drift_big + 0.2, act };
}
function stepDog(d, forced) {
  const dt = STEP, B = k => tune[d.breed + '_' + k], r = state.dogs[1 - d.i], auto = !d.dev || d.fin || absent(d), inp = forced || (auto ? think(d) : read(d.dev));
  d.px = d.x; d.pz = d.z; d.ph = d.h; d.pch = d.ch; d.msgT = Math.max(0, d.msgT - dt); d.warnT = Math.max(0, d.warnT - dt); d.safe = Math.max(0, d.safe - dt); d.act = Math.max(0, d.act - dt); d.boost = Math.max(0, d.boost - dt);
  const gap = clamp((r.dist - d.dist) / tune.help_gap, 0, 1), grass = Math.abs(d.l) > HW + 0.4;
  const zone = d.stun > 0 ? null : zoneAt(d.s, d.l);
  if (zone && zone.kind === 'boost') { if (d.boost < tune.zone_boost - 0.1) { if (d.boost <= 0) { if (!auto) to(d, SFX.boost); puff(d.x, 0.4, d.z, ['#ffe14d', '#ff8a1f'], 10, 4); } d.boost = tune.zone_boost; } }
  let top = tune.top_speed * mapK('speed') * B('speed') * (1 + gap * tune.help_speed) * (auto ? tune.ai_speed : 1);
  if (d.boost > 0) top *= tune.boost_speed; else if (grass) top *= Math.min(1, tune.grass_speed * mapK('grass')); else if (zone && zone.kind === 'slow') { top *= tune.zone_slow; if (vr() < 0.25) puff(d.x, 0.2, d.z, zone.color || World.map.paint.slow, 1, 2, { d: 0.5 }); }
  if (d.fin) top *= 0.6;
  const M = Abil.mod(d, { top, turn: 1, grip: mapK('grip') * (zone && zone.kind === 'slick' ? tune.zone_slick : 1) }); top = M.top;
  if (d.stun > 0) { d.stun -= dt; d.v *= Math.exp(-2.2 * dt); d.lean = 0; if (d.stun <= 0 && d.stunKind === 'hole') puff(d.x, 0.3, d.z, '#8a5636', 12, 4, { up: 5 }); }
  else {
    if (inp.gas > 0 && d.v < top) d.v = Math.min(top, d.v + tune.accel * B('accel') * (d.boost > 0 ? 2 : 1) * inp.gas * dt);
    if (d.v > top) d.v = Math.max(top, d.v - (grass ? 26 : 12) * dt);
    if (inp.brake > 0) d.v = Math.max(-5, d.v - (d.v > 0 ? tune.brake : 9) * inp.brake * dt); else if (!inp.gas) d.v -= Math.sign(d.v) * Math.min(Math.abs(d.v), 7 * dt);
    if (!d.drift && inp.drift && Math.abs(inp.steer) > 0.2 && d.v > 9) { d.drift = Math.sign(inp.steer); d.charge = 0; }
    if (d.drift && (!inp.drift || d.v < 6)) { // letting go pays off
      if (d.charge > tune.drift_small && d.v >= 6) { d.boost = d.charge > tune.drift_big ? tune.boost_long : tune.boost_short; d.drifts++; if (!auto) to(d, SFX.boost); puff(d.x, 0.4, d.z, ['#ffe14d', COL.p[d.i]], 14, 4); }
      d.drift = 0; d.charge = 0;
    }
    const k = clamp(Math.abs(d.v) / 6, 0, 1) * Math.sign(d.v || 1); let turn = inp.steer * tune.turn_rate;
    if (d.drift) { d.charge += dt; turn = d.drift * tune.drift_turn * lerp(0.3, 1, (inp.steer * d.drift + 1) / 2); if (vr() < 0.5) puff(d.x - Math.sin(d.h), 0.15, d.z - Math.cos(d.h), d.charge > tune.drift_big ? '#ffe14d' : d.charge > tune.drift_small ? '#9be7ff' : '#e9d9c0', 1, 1.5, { d: 0.5, s: 0.4 }); }
    else turn *= lerp(1.3, 1, clamp(d.v / tune.top_speed, 0, 1)); // slower turns tighter
    d.h = wrapA(d.h - turn * B('turn') * M.turn * k * dt); d.lean = lerp(d.lean, d.drift ? d.drift * 1.3 : inp.steer * k, 1 - Math.exp(-9 * dt));
    if (inp.act && !PRED) Abil.use(d);
    if (inp.back) { const p = at(d.s, 0); d.x = d.px = p.x; d.z = d.pz = p.z; d.h = d.va = d.ph = p.h; d.v = 0; d.drift = 0; d.safe = 1; puff(p.x, 0.5, p.z, '#fff6df', 10, 3); }
  }
  d.va += wrapA(d.h - d.va) * (1 - Math.exp(-(d.drift ? tune.drift_grip : tune.grip) * M.grip * dt)); d.va = wrapA(d.va);
  d.x += Math.sin(d.va) * d.v * dt; d.z += Math.cos(d.va) * d.v * dt;
  let q = Track.project(d.x, d.z, d.idx); const lim = FENCE - 0.9;
  if (Math.abs(q.l) > lim) { // the fence: slide along it, lose a little
    const p = at(q.s, Math.sign(q.l) * lim); d.x = p.x; d.z = p.z; const e = wrapA(q.h - d.va), back = Math.abs(e) > Math.PI / 2, T = back ? q.h + Math.PI : q.h;
    d.va = wrapA(d.va + wrapA(T - d.va) * 0.25); d.h = wrapA(d.h + wrapA(T - d.h) * 0.12); if (Math.abs(d.v) > 9) { d.v *= 0.965; if (state.t % 0.25 < STEP) { SFX.bump(); puff(d.x, 0.8, d.z, COL.fence, 4, 3); } }
    q = { ...q, l: Math.sign(q.l) * lim };
  }
  const ds = wrap(q.s - d.s), lapWas = Math.floor(d.dist / L); d.dist += ds; d.s = q.s; d.l = q.l; d.idx = q.i;
  d.wrong = Math.cos(d.va - q.h) < -0.3 && d.v > 4 ? d.wrong + dt : 0;
  if (!d.fin) d.lapT += dt;
  if (!PRED && Math.floor(d.dist / L) > lapWas && d.dist > 1 && d.laps.length < Math.floor(d.dist / L)) lapDone(d);
  if (!d.fin) gain(d, dt / tune.charge_time * (gap > 0.15 ? tune.help_charge : 1));
  d.ch = wrapA(d.ch + wrapA(d.va - d.ch) * (1 - Math.exp(-5.5 * dt))); const sp = clamp(d.v / tune.top_speed, 0, 1.4);
  d.fov = lerp(d.fov, CALM ? 66 : 62 + sp * 11, 1 - Math.exp(-4 * dt));
  const was = d.phase; d.phase += (Math.abs(d.v) > 0.5 ? 5 + Math.abs(d.v) * 0.95 : 2.5) * dt;
  if (d.v > 2 && d.dev && Math.floor(d.phase / Math.PI) > Math.floor(was / Math.PI)) to(d, () => SFX.paw(sp));
  if (d.v > 12 && vr() < 0.12) puff(d.x, 0.15, d.z, grass ? '#7dbb55' : '#d9cfe4', 1, 1, { d: 0.4, s: 0.25 });
}
function lapDone(d) {
  d.laps.push(d.lapT); d.lapT = 0; const n = d.laps.length;
  if (n >= tune.laps) {
    d.fin = state.race; d.place = state.winner < 0 ? 1 : 2; if (state.winner < 0) state.winner = d.i;
    say(d, d.place === 1 ? 'Venceu!' : 'Chegou!', '#ffe27a', 3); SFX.trap(); for (let i = 0; i < 3; i++) puff(d.x, 2, d.z, ['#ffe14d', '#fffdf6', COL.p[d.i]], 20, 6, { up: 7, d: 1.8, flat: 1, s: 0.4 }); return;
  }
  say(d, n === tune.laps - 1 ? 'Última volta!' : `Volta ${n + 1}`, '#ffe27a', 1.8); if (d.dev) to(d, SFX.lap);
  if (n + 1 > state.lap) { state.lap = n + 1; fillHaz(state.lap); events.push('lap ' + state.lap); }
}
function hints(d) { // teach by doing: one short line, gone once it is done
  d.hint = ''; if (!d.dev || d.fin || d.stun > 0) return; const n = names(d.dev);
  if (state.race < 4 && d.dist < 14 && d.v < 9) d.hint = keyed(d.dev) ? `Corra: ${n.move}` : 'Corra: gatilho direito';
  else if (d.energy >= 1 && d.used < 2) d.hint = `${n.act}: ${INFO[d.breed].act.toLowerCase()}!`;
  else if (!d.drifts && state.race < 60 && (d.drift || Math.abs(Track.curvAt(d.s + 16)) > 0.026)) d.hint = d.drift ? 'Segure... e solte para dar impulso' : `Na curva, segure ${n.drift}`;
  else if (!d.nears && state.race < 50 && state.haz.some(h => h.mode === 'roam' && wrap(h.s - d.s) > 8 && wrap(h.s - d.s) < 45)) d.hint = 'Passe raspando no perigo para carregar';
}
function sim() {
  const dt = STEP; state.t += dt;
  if (state.count > 0) {
    const a = Math.ceil(state.count); state.count = Math.max(0, state.count - dt); const b = Math.ceil(state.count);
    if (a !== b) SFX.beep(b === 0 ? 1047 : 523); if (state.count > 0) { for (const d of state.dogs) { d.phase += dt * 2.5; d.hint = d.dev ? `Corra: ${names(d.dev).move}` : ''; } stepChips(); return; }
    for (const d of state.dogs) say(d, 'Já!', '#ffe27a', 0.9);
  }
  state.race += dt; to({ i: me }, () => music(state.race, state.lap >= 3));
  for (const d of state.dogs) { stepDog(d); hints(d); }
  const [a, b] = state.dogs, dx = b.x - a.x, dz = b.z - a.z, q = Math.hypot(dx, dz); // dogs shoulder each other
  if (q < 1.5 && q > 0.01) { const f = (1.5 - q) / 2 / q; a.x -= dx * f; a.z -= dz * f; b.x += dx * f; b.z += dz * f; if (state.t % 0.3 < STEP) SFX.bump(); }
  for (const h of state.haz) stepHaz(h);
  Abil.step();
  stepChips();
  if (state.winner >= 0) state.over += dt;
}

// ---- Drawing the race -------------------------------------------------------------------------------
const mid = (d, a) => ({ x: lerp(d.px, d.x, a), z: lerp(d.pz, d.z, a), h: d.ph + wrapA(d.h - d.ph) * a, ch: d.pch + wrapA(d.ch - d.pch) * a });
function placeDog(d, a) {
  const m = dogModel(d.i, d.breed), p = mid(d, a); m.root.visible = true; m.root.position.set(p.x, 0, p.z); m.root.rotation.y = p.h - d.lean * (d.drift ? 0.3 : 0.06);
  const u = d.stun > 0 ? d.stun / d.stunMax : 0, hole = d.stunKind === 'hole';
  poseDog(m, d.phase, Math.abs(d.v) / tune.top_speed, { lean: d.lean, tumble: hole ? 0 : u, sink: hole ? Math.min(1, u * 5, (1 - u) * 8 + 0.2) * (u > 0 ? 1 : 0) : 0, ...Abil.pose(d) });
  if (d.safe > 0 && d.stun <= 0 && Math.floor(state.t * 12) % 2) m.root.visible = false; // blinking: nothing can hit it yet
}
function placeWorld(a) {
  hideAll(); for (const d of state.dogs) placeDog(d, a);
  const n = { cat: 0, mail: 0, vac: 0 };
  for (const h of state.haz) {
    if (h.mode === 'down') continue; const m = hazModel(h.type, n[h.type]++), p = at(h.s, h.l), sent = h.mode !== 'roam';
    m.root.visible = true; m.root.position.set(p.x, 0, p.z);
    m.root.rotation.y = h.type === 'cat' && !sent ? p.h + h.side * Math.PI / 2 : h.type === 'mail' && !sent ? p.h + (h.dir < 0 ? Math.PI : 0) : h.mode === 'trap' ? p.h + Math.PI : h.type === 'vac' && !sent ? p.h + Math.PI + Math.sin(h.a * 0.8) * 0.6 : p.h;
    poseHaz(m, h.a, h.mv, { panic: h.panic > 0, angry: sent }); m.ring.visible = sent; if (sent) m.ring.material.color.set(h.mode === 'sent' ? '#ffb347' : '#ff3b30'); m.ring.scale.setScalar(1 + Math.sin(h.a * 14) * 0.1);
  }
  Abil.place(a); drawChips();
}
function chase(d, cam, a) {
  const p = mid(d, a), fx = Math.sin(p.ch), fz = Math.cos(p.ch); cam.fov = d.fov;
  cam.position.set(p.x - fx * tune.cam_dist, tune.cam_height, p.z - fz * tune.cam_dist); cam.lookAt(p.x + fx * 5, 1.1, p.z + fz * 5); cam.updateMatrixWorld();
}
function clearView(d, cam) { // whatever stands right in front of this camera is left out of its view
  const fx = Math.sin(d.ch), fz = Math.cos(d.ch), r = state.dogs[1 - d.i], out = [];
  const near = (o, m) => { if (o.visible && (o.position.x - cam.position.x) * fx + (o.position.z - cam.position.z) * fz < m) { o.visible = false; out.push(o); } };
  for (const t of HAZ) for (const m of hazPool[t]) near(m.root, 4.6); near(dogModel(r.i, r.breed).root, 3.4); return out;
}
function drawMine(hud) { // one dog, the whole window
  placeWorld(ALPHA); const d = state.dogs[me], cam = cams[me]; chase(d, cam, ALPHA); cam.fov = d.fov * 0.84; cam.updateMatrixWorld();
  sunOn(d.x + Math.sin(d.ch) * 24, d.z + Math.cos(d.ch) * 24, 60); const gone = clearView(d, cam); view(cam, 0, 0, W, H); gone.forEach(o => { o.visible = true; });
  ctx.clearRect(0, 0, W, H); if (hud) { Abil.screen(d, 0, 0, W, H); Solo.hud(d, W, H, { online: mode === 'net', ping: Net.ping, note: netNote(), project: (x, y, z) => project(cam, x, y, z, 0, W) }); }
}
const netNote = () => (mode !== 'net' ? '' : !Net.on ? (guest() ? Net.note || 'Procurando o computador do anfitrião...' : 'Seu colega caiu. O computador corre por ele.') : '');
function drawRace(hud) {
  if (full()) { drawMine(hud); return; }
  placeWorld(ALPHA);
  const [a, b] = state.dogs, far = Math.hypot(a.x - b.x, a.z - b.z) > 70;
  state.dogs.forEach((d, i) => { chase(d, cams[i], ALPHA); if (i === 0 || far) { const f = far ? d : { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, ch: d.ch }; sunOn(f.x + Math.sin(d.ch) * 22, f.z + Math.cos(d.ch) * 22, far ? 58 : 80); } const gone = clearView(d, cams[i]); view(cams[i], i * 640, 0, 640, H); gone.forEach(o => { o.visible = true; }); });
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = COL.ink; ctx.fillRect(637, 0, 6, H);
  if (hud) { state.dogs.forEach(d => { ctx.save(); ctx.beginPath(); ctx.rect(d.i * 640 + (d.i ? 3 : 0), 0, 637, H); ctx.clip(); Abil.screen(d, d.i * 640, 0, 640, H); ctx.restore(); drawHud(d); }); drawMap(); }
}
const time = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function paw(x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y + s * 0.25, s * 0.5, s * 0.4, 0, 0, 7); for (const [a, b] of [[-0.55, -0.15], [-0.2, -0.5], [0.2, -0.5], [0.55, -0.15]]) { ctx.moveTo(x + a * s, y + b * s); ctx.ellipse(x + a * s, y + b * s, s * 0.17, s * 0.24, 0, 0, 7); } ctx.fill(); }
function drawHud(d) {
  const X = d.i * 640, r = state.dogs[1 - d.i], edge = d.i ? X + 640 - 16 : X + 16, L_ = d.i === 0, cx = X + 320;
  // place, lap and time in the outer corner
  const px = L_ ? edge : edge - 196; panel(px, 14, 196, 84, undefined, 16, COL.p[d.i]);
  text(d.fin ? `${d.place}.` : `${pos(d)}.`, px + 44, 57, 58, pos(d) === 1 ? '#ffe27a' : '#fff'); text(`Volta ${Math.min(tune.laps, Math.max(1, Math.floor(d.dist / L) + 1))}/${tune.laps}`, px + 88, 40, 23, '#fff', 'left'); text(time(d.fin || state.race), px + 88, 72, 22, '#e6dff2', 'left');
  // the ability, bottom middle
  const full = d.energy >= 1, bw = 300, bx = cx - bw / 2, by = H - 62; panel(bx - 12, by - 34, bw + 24, 84);
  text(INFO[d.breed].act, bx, by - 14, 20, '#fff', 'left'); text(d.dev ? `${names(d.dev).act}` : 'computador', bx + bw, by - 14, 19, full ? '#ffe27a' : '#cfc8dd', 'right');
  ctx.fillStyle = '#5a4f6e'; ctx.beginPath(); ctx.roundRect(bx, by + 6, bw, 26, 13); ctx.fill();
  if (d.energy > 0.05) { ctx.fillStyle = full ? (Math.floor(state.t * 6) % 2 ? '#ffe27a' : '#fff6df') : COL.p[d.i]; ctx.beginPath(); ctx.roundRect(bx, by + 6, Math.max(26, bw * d.energy), 26, 13); ctx.fill(); }
  paw(bx + 14, by + 19, 15, full ? COL.ink : '#fff');
  // the rival: where, and how far
  const p = project(cams[d.i], r.x, 2.9, r.z, X, 640), gap = Math.round(Math.abs(r.dist - d.dist));
  if (p.on && gap > 5) { const y = clamp(p.y, 215, H - 150), x = clamp(p.x, X + 70, X + 570); ctx.fillStyle = COL.p[r.i]; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 13, y - 22); ctx.lineTo(x + 13, y - 22); ctx.lineTo(x, y - 2); ctx.closePath(); ctx.stroke(); ctx.fill(); text(`${gap} m`, x, y - 38, 20, '#fff', 'center', 5); }
  else if (!p.on && d.warnT <= 0) { const y = H - 122; panel(cx - 92, y - 17, 184, 34, COL.pDark[r.i], 17); text(`Rival ${gap} m ${r.dist < d.dist ? 'atrás' : 'à frente'}`, cx, y + 1, 18, '#fff'); }
  // a hunter behind the camera, or a hazard on its way
  if (d.warnT > 0) { const y = H - 134, on = Math.floor(d.warnT * 8) % 2; panel(cx - 160, y - 25, 320, 50, on ? '#c4161c' : '#8f1015', 14, '#fff'); text(d.warn, cx, y + 1, 25, '#fff'); }
  if (d.msgT > 0) { const k = d.msgT > 0 ? Math.min(1, d.msgT * 5) : 0; ctx.globalAlpha = k; text(d.msg, cx, 238, I18n.tr(d.msg).length > 22 ? 32 : 40, d.msgC, 'center', 9); ctx.globalAlpha = 1; }
  if (d.wrong > 0.7) { panel(cx - 150, 288, 300, 48, '#8f1015'); text(`Contramão! ${d.dev ? names(d.dev).back + ' volta' : ''}`, cx, 313, 23, '#fff'); }
  else if (d.hint) { ctx.font = `bold 21px ${FONT}`; const w = ctx.measureText(I18n.tr(d.hint)).width + 36; panel(cx - w / 2, 158, w, 40); text(d.hint, cx, 179, 21, '#ffe27a'); }
  if (state.count > 0) text(state.count > 3 ? 'Preparar' : String(Math.ceil(state.count)), cx, 330, state.count > 3 ? 56 : 110, '#ffe27a', 'center', 14);
}
const mapDraw = () => { let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (let i = 0; i < Track.N; i++) { a = Math.min(a, Track.x[i]); b = Math.max(b, Track.x[i]); c = Math.min(c, Track.z[i]); e = Math.max(e, Track.z[i]); } const k = Math.min(168 / (b - a), 108 / (e - c)); return (x, z) => [640 + (x - (a + b) / 2) * k, 74 + (z - (c + e) / 2) * k]; }; let MAP = null;
function drawMap() {
  panel(543, 10, 194, 128); ctx.lineJoin = 'round';
  for (const [w, c] of [[9, '#6d6184'], [5, '#f4ead2']]) { ctx.beginPath(); for (let i = 0; i < Track.N; i += 4) ctx.lineTo(...MAP(Track.x[i], Track.z[i])); ctx.closePath(); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); }
  for (const h of state.haz) if (h.mode !== 'down') { const p = at(h.s, 0), [x, y] = MAP(p.x, p.z); ctx.fillStyle = COL.danger; ctx.fillRect(x - 2.5, y - 2.5, 5, 5); }
  for (const d of [...state.dogs].reverse()) { const [x, y] = MAP(d.x, d.z); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); paw(x, y, 13, COL.p[d.i]); }
}

// ---- The stage: breeds shown at work, the podium, the figures ----------------------------------------
const SX = STAGE.x, SZ = STAGE.z;
const tagsOf = [[], []], shown = [{}, {}], touching = () => Solo.touch;
function demoT(i, breed) { const o = shown[i], t = clock.now(); if (o.breed !== breed) { o.breed = breed; o.at = t; } return t - o.at; } // a new choice starts its demo from the first step
function demoTags(cam, vx, vw) { return [['Você', project(cam, SX - Abil.meAt, 3, SZ, vx, vw), '#1f6b3a'], ['Rival', project(cam, SX - 2.5, 3, SZ, vx, vw), '#8f1015']]; }
function face(b, x, y, z, on, c, soft) { // one breed in the row of choices
  ctx.save(); ctx.globalAlpha = on || soft ? 1 : 0.82; ctx.beginPath(); ctx.roundRect(x, y, z, z, 10); ctx.fillStyle = '#bcd9ea'; ctx.fill(); ctx.save(); ctx.clip(); if (faces[b]) ctx.drawImage(faces[b], x, y, z, z); ctx.restore(); ctx.globalAlpha = 1;
  ctx.lineWidth = on ? 5 : 2; ctx.strokeStyle = on ? c : COL.ink; ctx.stroke(); if (on) { ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); } ctx.restore();
}
function setHaz(type, i, u, z, h, t, mv, o) { const m = hazModel(type, i); m.root.visible = true; m.root.position.set(SX - u, 0, SZ + z); m.root.rotation.y = h; poseHaz(m, t, mv, o); m.ring.visible = !!(o && o.angry); m.ring.material.color.set('#ff3b30'); m.ring.scale.setScalar(1); }
function setDog(slot, breed, u, z, h, phase, k, o, y = 0) { const m = dogModel(slot, breed); m.root.visible = true; m.root.position.set(SX - u, y, SZ + z); m.root.rotation.y = h; poseDog(m, phase, k, o); }
const R_ = -Math.PI / 2; // facing right on the stage's screen
function stageCam(cam, u, y, dist, ly, fov) { cam.fov = fov; cam.position.set(SX - u, y, SZ - dist); cam.lookAt(SX - u, ly, SZ); cam.updateMatrixWorld(); }
let ready = 0;
const scenes = {
  figures: {
    update(dt) { state.t += dt; },
    draw() {
      hideAll(); const t = state.t, q = [];
      BREEDS.forEach((b, i) => { const u = -6.3 + (i % 4) * 4.2, z = i < 4 ? 5.5 : 0; setDog(i % 2, b, u, z, R_ - 0.75, t * 9, 0, {}); q.push([INFO[b].name, u, z]); });
      HAZ.forEach((h, i) => { const u = -5 + i * 3.3; setHaz(h, 0, u, -5.5, Math.PI + 0.6, t, 0, { angry: false }); q.push([HN[h][0].toUpperCase() + HN[h].slice(1), u, -5.5]); });
      const h = holePool[0]; h.root.visible = true; h.root.position.set(SX - 5, 0.02, SZ - 5.5); h.root.scale.setScalar(1.4); for (const k of HAZ) h.guest[k].root.visible = false; q.push(['Buraco', 5, -5.5]);
      drawChips(); stageCam(wide, 0, 15, 15, -0.6, 44); sunOn(SX, SZ, 24); view(wide, 0, 0, W, H); ctx.clearRect(0, 0, W, H);
      for (const [n, u, z] of q) { const p = project(wide, SX - u, 0, SZ + z - 1.1, 0, W); panel(p.x - 92, p.y + 2, 184, 28); text(n, p.x, p.y + 17, 18, '#fff'); }
    },
  },
  title: {
    update() {
      const A = Solo.actions;
      if (!guest()) {
        if (A.has('host') && canHost()) { enter('net'); Net.host(); Net.panel(true); return; }
        if (A.has('solo') || (Solo.touch && A.has('ok'))) { enter('solo'); return; }
        if (A.has('split') || pressed('Enter') || pressed('Space') || pressed('KeyE') || anyPad('a') || anyPad('start')) { enter(Solo.touch ? 'solo' : 'split'); return; }
      }
      if (!guest()) { // the row of maps; the race behind shows the one chosen
        const t = MAPS.findIndex(m => A.has('m_' + m.id)); if (t >= 0) chooseMap(MAPS[t].id); else if (pressed('ArrowRight') || pressed('KeyD') || anyPad('right')) nextMap(1); else if (pressed('ArrowLeft') || pressed('KeyA') || anyPad('left')) nextMap(-1);
        if (Track.id !== mapSel && clock.now() > mapAt) { loadMap(mapSel); reset(); }
      }
      sim(); if (state.over > 2) reset(); // two computer dogs race behind the title
    },
    draw() {
      placeWorld(ALPHA); const [a, b] = state.dogs, d = a.dist > b.dist ? a : b, p = mid(d, ALPHA), w = p.ch + 2.5; // ahead of the leader, looking back
      wide.fov = 50; wide.position.set(p.x + Math.sin(w - 2.2) * 9, 3.4, p.z + Math.cos(w - 2.2) * 9); wide.lookAt(p.x - Math.sin(p.ch) * 1, 2.1, p.z - Math.cos(p.ch) * 1); wide.updateMatrixWorld(); sunOn(p.x, p.z, 60); view(wide, 0, 0, W, H);
      ctx.clearRect(0, 0, W, H); Solo.title(W, H, { canHost: canHost(), guest: guest(), note: Net.note, map: mapSel });
    },
  },
  select: {
    update(dt) {
      state.t += dt; if (mode !== 'split') { selectMine(dt); return; }
      const devs = ['wasd', 'arrows', ...Object.keys(pads).map(i => 'pad' + i)];
      for (const dev of devs) {
        const i = read(dev), mine = slots.find(s => s.dev === dev);
        if (!mine) { if (i.ok) { const pref = dev === 'arrows' ? [1, 0] : [0, 1], f = pref.map(k => slots[k]).find(s => s.st === 'empty'); if (f) { f.dev = dev; f.st = 'pick'; ready = 0; SFX.near(); } } continue; }
        if (mine.st === 'pick') { if (i.left || i.right) { mine.breed = (mine.breed + (i.right ? 1 : BREEDS.length - 1)) % BREEDS.length; SFX.paw(1); } if (i.ok) { mine.st = 'ready'; ready = 0; Abil.sound(BREEDS[mine.breed]); } else if (i.no) { mine.st = 'empty'; mine.dev = null; } }
        else if (mine.st === 'ready') { if (i.no) { mine.st = 'pick'; ready = 0; } else if (i.ok) ready = 99; }
      }
      if (pressed('Escape')) { scene = 'title'; slots = [{ dev: null, breed: 0, st: 'empty' }, { dev: null, breed: 1, st: 'empty' }]; reset(); return; }
      const n = slots.filter(s => s.st === 'ready').length, open = slots.some(s => s.st === 'pick'); ready = n && !open ? ready + dt : 0;
      if (ready > (n === 2 ? 0.7 : 6)) { slots.forEach((s, i) => { if (s.st === 'empty') s.breed = (slots[1 - i].breed + 1) % BREEDS.length; }); start(); }
    },
    draw() {
      if (full()) {
        const s = slots[me], T = demoT(me, s.breed), vw = Solo.stage(W, H); Abil.demo(me, BREEDS[s.breed], T); stageCam(wide, 0, 3.6, 13, 1.15, clamp(2 * Math.atan(5.3 / (vw / H) / 13) * 57.3, 30, 58)); sunOn(SX, SZ, 26); view(wide, 0, 0, vw, H);
        ctx.clearRect(0, 0, W, H); Solo.select(W, H, { faces, step: Abil.step3(T), key: touching() ? '' : names('me').act, tags: demoTags(wide, 0, vw), slot: me, me: s, other: slots[1 - me], ready, map: mapSel, mapNews: clock.now() - mapNews < 2.5, online: mode === 'net', note: mode === 'net' ? Net.note : '' }); return;
      }
      slots.forEach((s, i) => { Abil.demo(i, BREEDS[s.breed], demoT(i, s.breed)); stageCam(cams[i], 0, 3.3, 12.5, 0.3, 50); tagsOf[i] = demoTags(cams[i], i * 640, 640); if (i === 0) sunOn(SX, SZ, 26); view(cams[i], i * 640, 0, 640, H); });
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = COL.ink; ctx.fillRect(637, 0, 6, H);
      slots.forEach((s, i) => {
        const X = i * 640, cx = X + 320, f = INFO[BREEDS[s.breed]], alone = slots[1 - i].st === 'ready' && s.st === 'empty';
        panel(X + 60, 24, 520, 112, undefined, 18, COL.p[i]);
        if (s.st === 'empty') { text(alone ? 'O computador corre aqui' : 'Quem corre aqui?', cx, 60, 33, '#fff'); text(i ? 'Enter ou A no controle para entrar' : 'E, Espaço ou A no controle para entrar', cx, 104, 21, '#ffe27a'); }
        else { text(f.name, cx, 60, 40, '#fff'); text('Ponto forte: ' + f.trait.toLowerCase(), cx, 105, 19, '#e6dff2'); if (s.st === 'pick') for (const q of [-1, 1]) { ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(cx + q * 238, 60); ctx.lineTo(cx + q * 214, 44); ctx.lineTo(cx + q * 214, 76); ctx.fill(); } }
        for (const [n, q, c] of tagsOf[i]) { panel(q.x - 36, q.y - 28, 72, 26, c, 13); text(n, q.x, q.y - 14, 17, '#fff'); }
        BREEDS.forEach((b, k) => face(b, X + 67 + k * 64, 440, 58, k === s.breed && s.st !== 'empty', COL.p[i]));
        panel(X + 60, 512, 520, 190, undefined, 18, COL.p[i]); text(f.act, cx, 536, 27, '#ffe27a'); const on = Abil.step3(demoT(i, s.breed));
        f.steps.forEach((l, k) => { const y = 570 + k * 31; if (k === on) panel(X + 72, y - 15, 496, 30, '#5b3f8c', 10); ctx.beginPath(); ctx.arc(X + 92, y, 11, 0, 7); ctx.fillStyle = k === on ? '#ffe27a' : '#8d81a3'; ctx.fill(); text(k + 1, X + 92, y + 1, 15, COL.ink); text(l, X + 114, y + 1, 19, k === on ? '#fff' : '#cfc8dd', 'left'); });
        const ok = s.dev && KEYS[s.dev] ? names(s.dev).act : 'A'; let m = 'Exemplo de raça e habilidade', c = '#cfc8dd';
        if (s.st === 'pick') { m = `Esquerda e direita trocam de raça. ${ok} confirma.`; c = '#fff'; } if (s.st === 'ready') { m = slots[1 - i].st === 'empty' ? `Pronto! Largada em ${Math.max(1, Math.ceil(6 - ready))}. ${ok} larga já.` : 'Pronto!'; c = '#a8f0a0'; }
        text(m, cx, 680, 18, c);
      });
    },
  },
  play: {
    update() {
      if (mode === 'solo' && Solo.portrait) { scene = 'pause'; return; }
      if (mode === 'split' ? pressed('KeyP') || pressed('Escape') || anyPad('start') : mine.pause || theirs.pause) { scene = 'pause'; return; }
      sim(); const all = state.dogs.every(d => d.fin);
      if ((all && state.over > 2.6 && state.race - Math.max(...state.dogs.map(d => d.fin)) > 2.2) || state.over > 25) finish();
    },
    draw() { drawRace(true); },
  },
  pause: {
    update() {
      if (mode !== 'split') { if (mine.pause || theirs.pause) { scene = 'play'; state.note = ''; } else if (Solo.actions.has('swap') || pressed('KeyQ')) again(); else if (Solo.actions.has('leave')) leave(); return; }
      if (pressed('KeyP') || pressed('Escape') || anyPad('start')) { scene = 'play'; state.note = ''; } else if (pressed('KeyQ') || anyPad('bb')) { slots.forEach(s => { if (s.st === 'ready') s.st = 'pick'; }); ready = 0; reset(); scene = 'select'; }
    },
    draw() { drawRace(false); if (full()) { Solo.pause(W, H, { line: `${mode === 'net' ? `${Net.via} ${Net.ping} ms, ` : ''}${Math.round(fps)} quadros por segundo`, note: state.note || netNote(), online: mode === 'net' }); return; } panel(400, 250, 480, 210, 'rgba(43,36,56,0.95)', 20, '#ffe27a'); text('Pausa', 640, 298, 48, '#fff'); if (state.note) text(state.note, 640, 340, 20, '#ffb3a6'); text('P ou Start: continuar', 640, 376, 21, '#fff'); text('Q ou B: trocar de raça', 640, 405, 21, '#fff'); text(I18n.lang === 'pt' ? 'M: som      L: English' : 'M: som', 640, 434, 21, '#fff'); },
  },
  results: {
    update(dt) {
      state.t += dt; state.over += dt; stepChips(); if (vr() < 0.35) puff(SX + (vr() - 0.5) * 12, 7, SZ + 1, ['#ffe14d', '#fffdf6', '#f27f93', COL.p[state.winner]], 2, 1.5, { up: 0.2, g: 1.6, d: 3, s: 0.32, flat: 1 });
      if (state.over < 1.5) return; // a late key press never skips the podium
      if (mode !== 'split') { if (Solo.actions.has('leave')) leave(); else if (mine.ok || theirs.ok || pressed('Enter')) { start(); } else if (mine.no || theirs.no || pressed('KeyQ')) again(); return; }
      if (pressed('Enter') || pressed('Space') || anyPad('a') || anyPad('start')) { start(); }
      else if (pressed('KeyQ') || pressed('Escape') || anyPad('bb')) { slots.forEach(s => { if (s.st === 'ready') s.st = 'pick'; }); ready = 0; reset(); scene = 'select'; }
    },
    draw() {
      hideAll(); podium.visible = true; const w = state.dogs[state.winner], l = state.dogs[1 - state.winner], t = state.t;
      setDog(w.i, w.breed, -1.5, 0, Math.PI + 0.5, t * 8, 0, { howl: Math.max(0, Math.sin(t * 2.4)) }, 1.7 + Math.abs(Math.sin(t * 5)) * 0.35); setDog(l.i, l.breed, 1.7, 0, Math.PI - 0.4, t * 3, 0, {}, 0.8); drawChips();
      stageCam(wide, 2.6, 3.6, 11, 1.9, full() ? 38 : 44); sunOn(SX, SZ, 24); view(wide, 0, 0, W, H); ctx.clearRect(0, 0, W, H);
      if (full()) { Solo.results(W, H, { me, online: mode === 'net' }); return; }
      text(state.gained, 640, 62, 54, '#fff6df', 'center', 14); const x = 690, y = 126; panel(x, y, 550, 420, undefined, 20);
      const c = [x + 330, x + 470], line = (n, a, b, k, big) => { text(n, x + 26, y + k, 21, '#e6dff2', 'left'); text(a, c[0], y + k, big ? 25 : 21, '#fff'); text(b, c[1], y + k, big ? 25 : 21, '#fff'); };
      state.dogs.forEach((d, i) => { panel(c[i] - 62, y + 18, 124, 36, COL.pDark[i], 12); text(PN_[i], c[i], y + 37, 21, '#fff'); });
      const [a, b] = state.dogs, D = d => (d.fin ? time(d.fin) : 'não chegou'); line('Tempo', D(a), D(b), 84, true);
      for (let i = 0; i < Math.min(5, tune.laps); i++) line(`Volta ${i + 1}`, a.laps[i] ? time(a.laps[i]) : '...', b.laps[i] ? time(b.laps[i]) : '...', 122 + i * 34);
      const k = 122 + Math.min(5, tune.laps) * 34 + 14; line('Rasteiras no rival', a.traps, b.traps, k, true); line('Habilidade usada', a.used, b.used, k + 38); line('Trombadas', a.hits, b.hits, k + 72); line('Passou raspando', a.nears, b.nears, k + 106); line('Impulsos', a.drifts, b.drifts, k + 140);
      panel(330, 640, 620, 50, '#5b3f8c'); text('Enter ou A: revanche      Q ou B: trocar de raça', 640, 666, 22, '#fff');
    },
  },
};
function finish() {
  for (const d of state.dogs) if (!d.fin) d.place = 2;
  const w = state.dogs[state.winner]; state.gained = `${PN_[w.i]} venceu com o ${INFO[w.breed].name}!`; state.over = 0; parts.forEach(p => { p.t = 0; }); scene = 'results'; events.push('results');
}

// ---- One player per screen: against the computer, or by link ------------------------------
const canHost = () => Net.ready && (Net.online || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)); // at home, only the computer that opened the game invites
function enter(m) { // from the title to the choice of breed
  mode = m; me = 0; ready = 0; heard = null; theirs = NONE;
  slots = m === 'split' ? [{ dev: null, breed: 0, st: 'empty' }, { dev: null, breed: 1, st: 'empty' }] : [{ dev: 'me', breed: 0, st: 'pick' }, { dev: null, breed: 1, st: 'empty' }];
  reset(); scene = 'select';
}
function again() { slots.forEach(s => { if (s.st === 'ready') s.st = 'pick'; }); ready = 0; reset(); scene = 'select'; }
function leave() { if (Net.role) { Net.leave(); Net.panel(false); } mode = 'split'; me = 0; slots = [{ dev: null, breed: 0, st: 'empty' }, { dev: null, breed: 1, st: 'empty' }]; reset(); scene = 'title'; }
function pick(s, i) {
  if (s.st === 'pick') { if (i.breed >= 0 && i.breed !== s.breed) { s.breed = i.breed; SFX.paw(1); } if (i.left || i.right) { s.breed = (s.breed + (i.right ? 1 : BREEDS.length - 1)) % BREEDS.length; SFX.paw(1); } if (i.ok) { s.st = 'ready'; ready = 0; Abil.sound(BREEDS[s.breed]); return true; } }
  else if (s.st === 'ready' && i.no) { s.st = 'pick'; ready = 0; return true; }
  return false;
}
let wasOn = false;
const tapped = () => BREEDS.findIndex((_, k) => Solo.actions.has('b' + k));
function selectMine(dt) {
  const a = slots[me], b = slots[1 - me];
  if (mode === 'net') {
    if (Net.on !== wasOn) { wasOn = Net.on; Net.panel(!Net.on); }
    if (Net.on && b.st === 'empty') { b.dev = 'net'; b.st = 'pick'; heard = null; } else if (!Net.on && b.st !== 'empty') { b.st = 'empty'; b.dev = null; ready = 0; }
    if (Solo.actions.has('host')) Net.panel(true); pick(b, theirs);
  }
  if (Solo.actions.has('map')) { nextMap(1); ready = 0; }
  if (Solo.actions.has('leave') || (a.st === 'pick' && (pressed('Escape') || Solo.actions.has('no')))) { leave(); return; }
  pick(a, { ...mine, breed: tapped() }); const go = a.st === 'ready' && (mode === 'solo' || b.st === 'ready'); ready = go ? ready + dt : 0;
  if (ready > 0.7) { if (mode === 'solo') b.breed = (a.breed + 1 + Math.floor(state.t * 60) % (BREEDS.length - 1)) % BREEDS.length; start(); }
}
// The host runs the race and sends it about 30 times a second; the guest sends its controls and draws
const thin = o => (typeof o === 'number' ? Math.round(o * 1000) / 1000 : Array.isArray(o) ? o.map(thin) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, thin(v)])) : o);
let ticks = 0;
function share() { if (Net.role !== 'host') return; ticks++; if (ticks % 2 || !Net.on) { if (!Net.on) fx = []; return; } Net.sendSnap({ mp: mapSel, sc: scene, k: ticks, q: qt, s: thin(state), sl: thin(slots), r: ready, f: fx }); fx = []; }
const counts = EDGES.map(() => 0); let q = 0, hist = [], snaps = [], own = null, late = 0, gap = 0.06, rt = 0, rtAt = 0, wantB = -1, wantN = 0; const err = { x: 0, z: 0, h: 0, c: 0 };
function onSnap(m) {
  if (!m || !m.s || !Array.isArray(m.s.dogs)) return; const now = clock.now();
  if (m.mp) { if (m.mp !== mapSel) chooseMap(m.mp, false); if (m.sc === 'play' && Track.id !== mapSel) { loadMap(mapSel); own = null; hist = []; } }
  if (snaps.length && m.k < snaps[snaps.length - 1].k) snaps = []; // a new race host: start over
  mode = 'net'; me = 1; m.at = now; m.ht = m.k * STEP; snaps.push(m); if (snaps.length > 45) snaps.shift();
  late = Math.min(...snaps.map(s => s.at - s.ht)); // the quickest trip lately sets the shared clock
  const lags = snaps.map(s => s.at - s.ht - late).sort((a, b) => a - b); gap = clamp(lags[Math.floor((lags.length - 1) * 0.95)] + 0.036, 0.05, 0.24); // wait for the slow ones, no longer than needed
  if (scene !== m.sc) { scene = m.sc; own = null; hist = []; parts.forEach(p => { if (scene === 'results') p.t = 0; }); if (scene === 'play') beat = -1; }
  slots = m.sl.map((s, i) => ({ ...s, dev: i === me ? 'me' : 'net' })); ready = m.r;
  for (const f of m.f) { if (f[0] === 't') tone(...f.slice(1)); else if (f[0] === 'p') puff(...f.slice(1)); }
  // My dog runs ahead of the network: the host's word, plus the controls it has not seen yet
  const d = { ...m.s.dogs[me], dev: 'me' }; hist = hist.filter(h => h.q > m.q);
  if (m.sc === 'play' && m.s.count <= 0 && !d.fin) {
    state = { ...state, dogs: m.s.dogs, haz: m.s.haz, holes: m.s.holes, ice: m.s.ice, puds: m.s.puds }; PRED = true; for (const h of hist) stepDog(d, h.i); PRED = false;
    if (own) { const ex = own.x + err.x - d.x, ez = own.z + err.z - d.z, far = Math.hypot(ex, ez) > 5; err.x = far ? 0 : ex; err.z = far ? 0 : ez; err.h = far ? 0 : wrapA(own.h + err.h - d.h); err.c = far ? 0 : wrapA(own.ch + err.c - d.ch); }
    own = d;
  } else own = null;
}
function guestStep() {
  const tap = tapped(); if (tap >= 0) { wantB = tap; wantN++; }
  const i = mine; EDGES.forEach((k, e) => { if (i[k]) counts[e]++; }); q++;
  Net.sendInput({ q, steer: +i.steer.toFixed(3), gas: +i.gas.toFixed(2), brake: +i.brake.toFixed(2), drift: !!i.drift, c: counts.slice(), b: wantB, bn: wantN });
  if (Solo.actions.has('leave')) { leave(); return; }
  stepChips(); for (const k in err) err[k] *= Math.exp(-9 * STEP);
  if (own && scene === 'play' && Net.on) { const f = { ...i, act: false }; hist.push({ q, i: f }); if (hist.length > 60) hist.shift(); PRED = true; stepDog(own, f); PRED = false; }
  if (scene === 'play' && state.count <= 0) music(state.race, state.lap >= 3);
}
function guestState() { // the moment to draw: a little in the past for the others, now for my own dog
  if (!snaps.length) return; const now = clock.now(), dt = clamp(now - rtAt, 0, 0.1), off = now - late - gap - (rt + now - rtAt);
  rt = Math.abs(off) > 0.4 ? now - late - gap : rt + (now - rtAt) + clamp(off * 4 * dt, -0.1 * dt, 0.15 * dt); rtAt = now; const t = rt; // time never jumps: it hurries or waits a little
  let b = snaps.length - 1; while (b > 0 && snaps[b - 1].ht > t) b--; const B = snaps[b], A = snaps[Math.max(0, b - 1)], u = A === B ? 1 : clamp((t - A.ht) / (B.ht - A.ht), 0, 1 + 0.18 / (B.ht - A.ht)), same = A.sc === B.sc && A.s.haz.length <= B.s.haz.length;
  const dogs = B.s.dogs.map((d, i) => {
    const a = A.s.dogs[i], j = same && Math.hypot(a.x - d.x, a.z - d.z) < 6 ? u : 1, k = Math.min(j, 2.5); // over 1: nothing newer came, so it runs on in the same direction
    if (i === me && own) { const n = { ...own, px: own.px + err.x, pz: own.pz + err.z, x: own.x + err.x, z: own.z + err.z, h: own.h + err.h, ph: own.ph + err.h, ch: own.ch + err.c, pch: own.pch + err.c }; hints(n); return n; }
    const x = lerp(a.x, d.x, j), z = lerp(a.z, d.z, j), h = a.h + wrapA(d.h - a.h) * k, c = a.ch + wrapA(d.ch - a.ch) * k;
    return { ...d, dev: i === me ? 'me' : d.dev ? 'net' : null, x, z, px: x, pz: z, h, ph: h, ch: c, pch: c, phase: lerp(a.phase, d.phase, j) };
  });
  const haz = B.s.haz.map((h, i) => { const a = same && A.s.haz[i]; if (!a || a.mode !== h.mode || a.to !== h.to || Math.abs(wrap(h.s - a.s)) > 6) return h; return { ...h, s: mod(a.s + wrap(h.s - a.s) * u), l: lerp(a.l, h.l, Math.min(u, 2.5)), a: lerp(a.a, h.a, u) }; });
  state = { ...B.s, dogs, haz, t: lerp(A.s.t, B.s.t, same && B.s.t >= A.s.t ? Math.min(u, 1) : 1) };
}
Net.onSnap = onSnap;

// ---- Loop: fixed step, frame time clamped ---------------------------------------------------------------
function step() {
  pollPads(); if (pressed('KeyM')) { setMuted(!muted); hit.delete('KeyM'); }
  if (pressed('KeyL') || Solo.actions.has('lang')) I18n.toggle();
  mine = readMe(); if (Solo.actions.has('mute')) setMuted(!muted);
  if (guest()) { if (snaps.length) guestStep(); else scenes.title.update(); } else { theirs = mode === 'net' ? readNet() : NONE; scenes[scene].update(STEP); share(); }
  hit.clear(); Solo.actions.clear();
}
let last, acc = 0, ALPHA = 1;
function tick() {
  const now = clock.now(); pace(now - last); acc += Math.min(now - last, 0.25); last = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  ALPHA = acc / STEP; if (!document.hidden) drawFrame();
}
let built = 0;
function warmUp() { // the breeds are made one a frame behind the title, so choosing one never stutters
  if (built >= BREEDS.length * 2 || warmed++ % 3) return;
  const first = built < BREEDS.length, s = first ? me : 1 - me, b = BREEDS[built % BREEDS.length]; dogModel(s, b); if (first) faces[b] = portrait(s, b); built++;
}
let warmed = 0; const faces = {}, studio = new THREE.Scene(), lens = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
studio.background = new THREE.Color('#bcd9ea'); studio.add(new THREE.HemisphereLight('#ffffff', '#cfa9b8', 2.6)); { const l = new THREE.DirectionalLight('#fff0d0', 2.4); l.position.set(3, 4, 5); studio.add(l); }
function portrait(slot, b) { // the head of a breed, for the row of choices: drawn once in a corner of the 3D canvas and copied
  const m = dogModel(slot, b), r = m.root, was = [r.visible, r.position.clone(), r.rotation.y], c = document.createElement('canvas'), z = 120; c.width = c.height = 128;
  studio.add(r); r.visible = true; r.position.set(0, 0, 0); r.rotation.y = 0; poseDog(m, 0, 0, {}); r.updateMatrixWorld(true); const p = new THREE.Vector3().setFromMatrixPosition(m.head.matrixWorld), k = b === 'poodle' ? 0.28 : 0.1;
  lens.position.set(p.x + 2.3, p.y + 0.55, p.z + 4.2); lens.lookAt(p.x, p.y + k, p.z + 0.15); renderer.setViewport(0, 0, z, z); renderer.setScissor(0, 0, z, z); renderer.render(studio, lens);
  const q = Math.round(z * renderer.getPixelRatio()); c.getContext('2d').drawImage(glc, 0, glc.height - q, q, q, 0, 0, 128, 128);
  world.add(r); r.visible = was[0]; r.position.copy(was[1]); r.rotation.y = was[2]; return c;
}
function drawFrame() { refit(); if (guest()) guestState(); World.show(scene === 'select' || scene === 'results' || scene === 'figures'); World.tick(clock.now()); if (scene === 'title' || scene === 'select') warmUp(); scenes[scene].draw(); }
function frame() { tick(); requestAnimationFrame(frame); }
// A host that looks at another window still has a guest racing: a worker's clock is not slowed down in the background
if (!window.GAME_CLOCK && location.protocol !== 'file:') try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16)']))); w.onmessage = () => { if (document.hidden && Net.role === 'host' && last !== undefined) tick(); };
} catch (e) { /* no worker: the race waits for the window */ }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }
window.game = {
  get scene() { return scene; }, get state() { return state; },
  press(code) { hit.add(code); }, hold(code, on) { on ? down.add(code) : down.delete(code); },
  get events() { return events; },
  step(n = 1, draw = true, alpha = 1) { for (let i = 0; i < n; i++) step(); if (draw) { ALPHA = alpha; drawFrame(); } },
};
scene = params.get('scene') || 'title'; { let id = params.get('mapa'); try { id = id || localStorage.getItem('mapa'); } catch (e) { /* private window */ } mapSel = loadMap(id).id; } refit();
if (scene === 'title') slots = [{ dev: null, breed: 0, st: 'empty' }, { dev: null, breed: 1, st: 'empty' }];
reset(); last = clock.now();
if (params.get('manual') === '1') drawFrame(); else { requestAnimationFrame(frame); setInterval(timer, 50); }
