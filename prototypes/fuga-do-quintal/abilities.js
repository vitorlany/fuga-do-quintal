// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The abilities: what each breed does with the street's hazards. Loaded before game.js; everything
// here runs later, so it may use game.js's globals (state, tune, puff, knock, warn, say, tone...).
// Whatever a drawing needs is in state (hazard and dog fields, state.holes/rings/ice/puds): a guest has nothing else.
'use strict';
const INFO = {
  collie: { name: 'Border Collie', act: 'Pastorear', steps: ['Você late para os perigos', 'Eles correm para a frente do rival', 'O rival bate e cai'], trait: 'Corre mais no fim da reta' },
  beagle: { name: 'Beagle', act: 'Uivar', steps: ['Você uiva', 'Os perigos perseguem o rival', 'Quem é alcançado cai'], trait: 'Retoma a corrida mais rápido' },
  dachs: { name: 'Dachshund', act: 'Cavar', steps: ['Você cava', 'Um buraco abre na frente do rival', 'O rival cai dentro'], trait: 'Faz as curvas mais fechadas' },
  husky: { name: 'Husky Siberiano', act: 'Congelar', steps: ['Você uiva', 'Gelo cobre a pista do rival', 'O rival escorrega e fica lento'], trait: 'Perde menos velocidade na grama' },
  bulldog: { name: 'Buldogue Francês', act: 'Trombar', steps: ['Você dispara e nada derruba você', 'O perigo que você toca sai voando', 'Ele acerta o rival'], trait: 'Levanta mais rápido do tombo' },
  poodle: { name: 'Poodle', act: 'Encantar', steps: ['Os perigos dançam em volta de você', 'Cada um protege você de uma batida', 'No fim, um deles voa no rival'], trait: 'Derrapa sem perder a linha' },
  golden: { name: 'Golden Retriever', act: 'Buscar', steps: ['Você joga a bola', 'Um perigo rouba a carga do rival', 'A carga vem para você'], trait: 'Recarrega a habilidade mais rápido' },
  dalmata: { name: 'Dálmata', act: 'Enlamear', steps: ['Você abre uma poça de lama', 'Um perigo pula nela e espirra', 'A lama suja a tela do rival'], trait: 'O impulso da derrapagem rende mais' },
};
let holePool; // game.js shows one on the figures screen
const Abil = (() => {
const cap1 = s => s[0].toUpperCase() + s.slice(1), foe = d => state.dogs[1 - d.i], ICE_N = 14;
let howlRings, FX; // meshes only: no rule may read them

// ---- Helpers ------------------------------------------------------------------------------------
function nearest(d, count) { // the free hazards nearest this dog; with none in reach, the nearest there is
  const list = m => state.haz.filter(h => h.mode === m).map(h => ({ h, k: Math.abs(wrap(h.s - d.s)) })).sort((a, b) => a.k - b.k);
  const all = list('roam'), close = all.filter(o => o.k < tune.ability_reach).slice(0, count);
  return (close.length ? close : (all.length ? all : list('down')).slice(0, 1)).map(o => o.h); // one that is resting, if none is free
}
function order(h, d, mode, o) { // puts a hazard under this dog's orders; o.to says where a 'sent' one is going
  const p = at(h.s, h.l); puff(p.x, 0.6, p.z, '#fff6df', 6, 2.5);
  Object.assign(h, { mode, to: '', own: d.i, tgt: 1 - d.i, t: 0, off: 0, panic: 0, gs: 0, gl: 0, n2: 0, aim: 0, loot: 0 }, o);
}
function travel(h, s, l) { // on the way to a point: harmless; a long way off it hurries. True on arrival
  const e = wrap(s - h.s), v = Math.max(tune.send_speed, Math.abs(e) * 4) * STEP;
  h.s = mod(h.s + clamp(e, -v, v)); h.l += clamp(l - h.l, -16 * STEP, 16 * STEP); return Math.abs(e) < 1.6 && Math.abs(l - h.l) < 1;
}
const leadOn = (r, more) => 5 + Math.max(9, r.v) * (tune.trap_lead + more); // m ahead of the rival: time to see it and dodge
const escorts = d => state.haz.filter(h => h.mode === 'orbit' && h.own === d.i);
function guard(d) { // an escort takes the knock instead
  const e = escorts(d)[0]; if (!e) return false;
  drop(e); say(d, 'O par te salvou!', '#ffc2e6', 1.1); to(d, () => tone(700, 0.16, 'triangle', 0.18, 1200)); return true;
}
function land(d) { events.push('land ' + d.breed); }
function chaseDog(h, r) { // catches up fast, then runs at a dog's pace. False: it lost the trail
  const dt = STEP, k = wrap(h.s - r.s), close = k > 0 ? k < 26 : k > -9;
  if (!close) { h.s = mod(h.s - Math.sign(k) * Math.max(tune.send_speed, Math.abs(k)) * dt); h.t = 0; h.gl = r.l; return true; }
  const side = (h.to === 'rob' ? tune.fetch_side : tune.chase_side) * dt; h.s = mod(h.s + (k > 0 ? -5 : tune.top_speed * tune.chase_speed) * dt); h.l += clamp(r.l + h.off * 0.45 - h.l, -side, side);
  h.gl += (r.l - h.gl) * Math.min(1, dt * 2); // where the rival was half a second ago
  if (h.t > 0.35 && k < 1 && (Math.abs(r.l - h.gl) > tune.dodge_side || r.boost > tune.boost_short * 0.7)) { say(r, 'Despistou!', '#b9f0ff', 0.9); return false; }
  return h.t < tune.chase_time && r.stun <= 0 && !r.fin;
}
function rob(h, r) { // the ball's catcher reached the rival: half the charge goes
  const d = state.dogs[h.own]; h.loot = r.energy * tune.fetch_rob; r.energy -= h.loot; r.v *= tune.fetch_slow; r.drift = 0; r.safe = Math.max(r.safe, 0.6);
  h.mode = 'sent'; h.to = 'bring'; h.t = 0; puff(r.x, 1.2, r.z, ['#ffe27a', '#d8f03c'], 16, 4, { up: 4 }); say(r, `${cap1(HN[h.type])} roubou sua carga!`, '#ffb3a6', 1.5); say(d, 'Pegou! Está trazendo', '#ffe27a', 1.2);
  tone(800, 0.25, 'square', 0.12, 260); land(d);
}
function fling(h, d) { order(h, d, 'fling', { off: wrap(h.s - foe(d).s) < 0 ? 1 : -1 }); }

// ---- The breeds: go(d, r, ahead) starts it (false: nothing to use, the charge is kept) ------------
const herd = d => { const list = nearest(d, tune.ability_count); list.forEach((h, k) => order(h, d, d.breed === 'collie' ? 'sent' : 'hunt', { off: (k - (list.length - 1) / 2) * tune.herd_gap, gl: foe(d).l })); return list; };
const KIT = {
  collie: {
    go(d, r) {
      const list = herd(d), n = list.length; if (!n) return false;
      warn(r, n > 1 ? `${n} perigos vindo!` : `${cap1(HN[list[0].type])} vindo!`);
    },
    sound() { tone(340, 0.1, 'sawtooth', 0.28, 200); tone(380, 0.12, 'sawtooth', 0.28, 210, 0.16); },
    pose: a => ({ bark: a }),
    demo(D) {
      const { t, go } = D; setHaz('cat', 0, lerp(-1.2, 3.9, go), lerp(-2, 0.4, go), go < 1 ? R_ : -R_, t, go > 0 && go < 1, { angry: go > 0 }); setHaz('mail', 0, lerp(-0.4, 4.4, go), lerp(2, 1.8, go), go < 1 ? R_ : -R_, t, go < 1, { angry: go > 0 });
      return { me: { bark: D.act } };
    },
  },
  beagle: {
    go(d, r, ahead) {
      const list = herd(d), n = list.length; if (!n) return false;
      for (let k = 0; k < 3; k++) state.rings.push({ x: d.x, z: d.z, t: -k * 0.16 });
      warn(r, !ahead ? (n > 1 ? `${n} perigos vindo!` : `${cap1(HN[list[0].type])} vindo!`) : n > 1 ? `Fuja! ${n} atrás de você` : `Fuja! ${cap1(HN[list[0].type])} atrás`);
    },
    sound() { tone(310, 0.4, 'sawtooth', 0.2, 620); tone(620, 0.8, 'sawtooth', 0.2, 380, 0.38); },
    pose: a => ({ howl: a }),
    demo(D) {
      const { t, p, go } = D; setHaz('cat', 0, lerp(-3.8, 0.9, go), -1.8 + go * 1.6, R_, t, 1, { angry: go > 0 }); setHaz('vac', 0, lerp(-4.2, -0.1, go), 1.9 - go * 0.6, R_, t, 1, { angry: go > 0 });
      for (let i = 0; i < 3; i++) { const q = p * 3.4 - 0.4 - i * 0.16; if (q > 0 && q < 0.8) { const m = howlRings[i]; m.visible = true; m.position.set(SX + 1.6, 1.4, SZ); m.scale.set(1 + q * 9, 1 + q * 9, 4); m.material.opacity = 1 - q / 0.8; } }
      return { me: { howl: D.act } };
    },
  },
  dachs: {
    go(d, r, ahead) {
      const guest = nearest(d, 1).find(h => h.mode === 'roam'), s = ahead ? mod(r.s + leadOn(r, 0.35)) : mod(d.s - 3.5), l = clamp(ahead ? r.l : d.l, -HW + 1.5, HW - 1.5);
      state.holes.push({ s, l, own: d.i, t: 0, wait: ahead ? 0.5 : 0.15, guest: guest ? guest.type : '', kill: 0 }); if (state.holes.length > 6) state.holes.shift();
      if (guest) { guest.mode = 'down'; guest.t = 2.5; const p = at(guest.s, guest.l); puff(p.x, 0.5, p.z, '#8a5636', 12, 3); }
      puff(d.x, 0.3, d.z, ['#8a5636', '#a56a43'], 22, 4, { up: 4 });
      warn(r, 'Buraco na pista!');
    },
    sound() { for (let i = 0; i < 6; i++) tone(130 + i * 14, 0.06, 'square', 0.13, 60, i * 0.07); },
    pose: a => ({ dig: a }),
    demo(D) {
      const { t, p, fall } = D;
      if (p > 0.34) { const h = holePool[0]; h.root.visible = true; h.root.position.set(SX - 2.7, 0.02, SZ); h.root.scale.setScalar(1.5); for (const k of HAZ) { h.guest[k].root.visible = k === 'mail' && !fall; h.guest[k].root.rotation.y = Math.PI; if (k === 'mail') poseHaz(h.guest[k], t, 0, { panic: true }); } }
      else setHaz('mail', 0, 0.4, 1.4, Math.PI, t, 0, { panic: p > 0.15 });
      return { me: { dig: D.act }, foe: { sink: fall ? Math.min(1, fall * 5, (1 - fall) * 8 + 0.2) : 0 } };
    },
  },
  husky: { // a sheet of ice ahead of the rival, one side of the road left open; frozen hazards slide on it
    go(d, r) {
      const w = tune.ice_width / 2, s = mod(r.s + leadOn(r, 0.45) + tune.ice_length / 2), l = clamp(r.l * 0.8, w - HW, HW - w), list = nearest(d, tune.ice_blocks);
      state.ice.push({ s, l, own: d.i, t: 0, wait: 0.5, hit: 0 }); if (state.ice.length > 4) state.ice.shift();
      list.forEach((h, k) => order(h, d, 'sent', { to: 'block', gs: mod(s + (k - (list.length - 1) / 2) * 6 + 2), gl: l, n2: k * 2.4 }));
      puff(d.x, 1, d.z, ['#e8fbff', '#9be7ff'], 20, 5, { up: 3 }); warn(r, l > 0.4 ? 'Gelo! Passe à esquerda' : l < -0.4 ? 'Gelo! Passe à direita' : 'Gelo na pista!');
    },
    sound() { [1760, 1320, 1980, 1480, 2200].forEach((f, i) => tone(f, 0.18, 'triangle', 0.13, f * 0.8, i * 0.07)); tone(240, 0.5, 'sawtooth', 0.09, 480); },
    pose: a => ({ howl: a * 0.6, bark: a }),
    demo(D) {
      const { t, p, go, fall } = D, on = clamp((p - 0.26) / 0.12, 0, 1);
      if (on > 0) stageIce(0, 3.1, 0.4, 3.7 * on, 2.7 * on);
      const u = lerp(-0.6, 4.9, go), z = go < 1 ? lerp(1.9, 0.6, go) : 0.6 + Math.sin((p - 0.52) * 9) * 0.8; setHaz('cat', 0, u, z, R_, 1, 0, { angry: go > 0 }); if (p > 0.16) block(0, SX - u, SZ + z, R_, 'cat');
      return { me: { howl: D.act * 0.6, bark: D.act }, foe: { slip: fall ? 1 : 0, lean: fall ? Math.sin(t * 9) : 0 }, foeTurn: fall ? Math.sin((1 - fall) * Math.PI * 2) * 0.9 : 0 };
    },
  },
  bulldog: { // head down: nothing stops him, and what he touches flies at the rival
    go(d, r, ahead) {
      d.ram = tune.ram_time; nearest(d, 1).forEach(h => order(h, d, 'sent', { to: 'bowl' }));
      puff(d.x, 0.3, d.z, ['#ffe14d', '#e9d9c0'], 22, 5, { up: 3 }); warn(r, ahead && r.dist - d.dist < 45 ? 'Buldogue vindo! Desvie' : 'Vem perigo voando!');
    },
    sound() { tone(110, 0.5, 'sawtooth', 0.26, 190); tone(75, 0.6, 'square', 0.13, 150, 0.1); for (let i = 0; i < 4; i++) tone(95, 0.05, 'square', 0.15, 50, 0.3 + i * 0.09); },
    pose: () => ({}),
    demo(D) {
      const { t, p } = D, ram = p > 0.12 && p < 0.6 ? 1 : 0, u = -3.4 + clamp((p - 0.14) / 0.16, 0, 1) * 1.9 - clamp((p - 0.62) / 0.3, 0, 1) * 1.9, f = clamp((p - 0.31) / 0.21, 0, 1);
      if (p < 0.53) { setHaz('mail', 0, lerp(-0.4, 2.3, f), 0, f ? R_ + f * 12 : -R_, t, 0, { panic: !f, angry: f > 0 }); hazPool.mail[0].root.position.y = Math.sin(f * Math.PI) * 1.5; }
      if (ram) trail(SX - u, SZ - 0.3, R_, D.slot, t);
      return { u, me: { ram } };
    },
  },
  poodle: { // the hazards dance round her: each takes one knock, the rival who touches one falls
    go(d, r) {
      const list = nearest(d, tune.ability_count); if (!list.length) return false;
      list.forEach((h, k) => order(h, d, 'sent', { to: 'escort', n2: k / list.length }));
      puff(d.x, 1, d.z, ['#ff9bd2', '#fff6df', '#ffe27a'], 24, 4, { up: 4 }); warn(r, Math.abs(r.dist - d.dist) < 25 ? 'Não encoste no Poodle!' : 'O Poodle armou a dança!');
    },
    sound() { [523, 659, 784, 659, 1047].forEach((f, i) => tone(f, 0.17, 'triangle', 0.2, f, i * 0.1)); },
    pose: a => ({ prance: a }),
    demo(D) {
      const { t, p } = D, q = clamp((p - 0.12) / 0.16, 0, 1);
      HAZ.forEach((k, i) => {
        const a = t * 3.4 + i * 2.094, x = -2.4 + Math.cos(a) * 2.1 * q, z = Math.sin(a) * 1.9 * q, f = i === 0 ? clamp((p - 0.4) / 0.13, 0, 1) : 0; if (f >= 1 || p > 0.9) return;
        const u0 = lerp([-0.2, -4.6, -4.4][i], x, q), z0 = lerp([1.8, 2.2, -1.8][i], z, q); setHaz(k, 0, lerp(u0, 2.4, f), lerp(z0, 0, f), R_ + (f ? f * 9 : 0), t, 1, { angry: q > 0 }); if (f) hazPool[k][0].root.position.y = Math.sin(f * Math.PI) * 1.3;
      });
      if (q > 0.5 && p < 0.9) dance(0, SX + 2.4, SZ, t, 2.2);
      return { me: { prance: q > 0 && p < 0.9 ? 1 : 0 } };
    },
  },
  golden: { // the hazard nearest the rival fetches the ball, and half of the rival's charge with it
    go(d, r) {
      const h = nearest(r, 1)[0]; if (!h) return false;
      if (h.mode === 'down') h.s = mod(r.s + 20); order(h, d, 'sent', { to: 'catch', gs: d.x, gl: d.z }); warn(r, `${cap1(HN[h.type])} quer sua carga!`);
    },
    sound() { tone(420, 0.22, 'triangle', 0.24, 1300); tone(1300, 0.3, 'triangle', 0.12, 500, 0.22); tone(330, 0.1, 'sawtooth', 0.2, 220, 0.04); },
    pose: a => ({ bark: a }),
    demo(D) {
      const { t, p } = D, f = clamp((p - 0.12) / 0.16, 0, 1), a = clamp((p - 0.3) / 0.14, 0, 1), b = clamp((p - 0.48) / 0.3, 0, 1), u = lerp(lerp(3.9, 3.2, a), -1.1, b), z = lerp(lerp(-2.4, -1.3, a), -0.9, b);
      setHaz('cat', 0, u, z, a ? (b ? -R_ : Math.PI) : R_, t, a > 0 && b < 1, { angry: p > 0.28 && b < 1 });
      if (p > 0.1) { if (f < 1) ball(0, SX - lerp(-1.4, u, f), 1.2 + Math.sin(f * Math.PI) * 2, SZ + lerp(0, z, f), t); else ball(0, SX - u, 1.85, SZ + z, t); }
      gauge(0, SX - 2.5, SZ, p < 0.46 ? 0.9 : 0.45); gauge(1, SX + 2.5, SZ, b < 1 ? 0.12 : 0.6); // the charges, as bars over the dogs: the rival's drops, the golden's grows
      return { me: { bark: D.act, prance: b >= 1 ? 1 : 0 }, foe: { shake: a >= 1 && !b ? 1 : 0 }, run: 0.9 };
    },
  },
  dalmata: { // a puddle beside the rival's line; the hazard in it splashes whoever passes near
    go(d, r) {
      const h = nearest(d, 1)[0]; if (!h) return false; const side = r.l > 0 ? -1 : 1; // on the side with more road
      const s = mod(r.s + leadOn(r, 0.55)), l = clamp(r.l + side * 2.8, -HW + 1.5, HW - 1.5);
      state.puds.push({ s, l, own: d.i, t: 0, hit: 0 }); if (state.puds.length > 4) state.puds.shift(); order(h, d, 'sent', { to: 'mud', gs: s, gl: l });
      puff(d.x, 0.3, d.z, ['#6b4426', '#8a5a34'], 18, 4, { up: 4 }); warn(r, side > 0 ? 'Lama! Passe à esquerda' : 'Lama! Passe à direita');
    },
    sound() { for (let i = 0; i < 5; i++) tone(240 - i * 22, 0.13, 'sine', 0.28, 70, i * 0.09); tone(420, 0.1, 'sawtooth', 0.2, 260); },
    pose: a => ({ bark: a }),
    demo(D) {
      const { t, p, go } = D, wet = p > 0.52 && p < 0.92; if (p > 0.16) puddle(0, SX - 2.4, SZ - 1.7, 1.25);
      if (p < 0.62) { const hop = p > 0.46 ? Math.sin((p - 0.46) / 0.16 * Math.PI) * 1.2 : 0; setHaz('mail', 0, lerp(-0.6, 2.4, go), lerp(2, -1.7, go), go < 1 ? R_ : Math.PI, t, go < 1, { angry: go > 0 }); hazPool.mail[0].root.position.y = hop; }
      if (p > 0.5 && p < 0.66) splash(0, SX - 2.4, SZ - 1.5, (p - 0.5) / 0.16); if (wet) spots(1 - D.slot, SX - 2.5, SZ, R_, 1);
      return { me: { bark: D.act }, foe: { shake: wet && p > 0.62 ? 1 : 0 }, run: wet ? 0.35 : 0.9 };
    },
  },
};
function useAbility(d) {
  const r = foe(d); if (d.energy < 1 || d.stun > 0 || d.ram > 0 || r.fin) return;
  state.ice = state.ice || []; state.puds = state.puds || [];
  if (KIT[d.breed].go(d, r, r.dist > d.dist) === false) { say(d, 'Nenhum perigo livre', '#cfc8dd', 0.8); d.wait = 1; return; }
  d.energy = 0; d.act = 0.9; d.used++; Abil.sound(d.breed); events.push('ability ' + d.breed);
  say(d, INFO[d.breed].act + '!', '#ffe27a', 1);
}

// ---- Drawn effects: each call shows one mesh of a small pool; the same calls in a race and on the stage -----
function buildFX() {
  const see = (c, o) => new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }), glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const pool = (n, make) => Array.from({ length: n }, (_, i) => { const g = make(i); g.visible = false; world.add(g); return g; });
  const flat = (g, r, c, y, x = 0, z = 0) => { const a = new THREE.Mesh(new THREE.CircleGeometry(r, 18), new THREE.MeshBasicMaterial({ color: c })); a.rotation.x = -Math.PI / 2; a.position.set(x, y, z); g.add(a); return a; };
  FX = {
    ice: pool(4, () => { // a strip that follows the road: white rim, blue inside
      const g = new THREE.BufferGeometry(), col = [], idx = [], a = new THREE.Color('#ffffff'), b = new THREE.Color('#8fdcf8'), c = new THREE.Color('#c9f3ff');
      for (let i = 0; i <= ICE_N; i++) for (const k of [a, i % 3 ? b : c, i % 3 === 1 ? c : b, a]) { const q = i === 0 || i === ICE_N ? a : k; col.push(q.r, q.g, q.b); }
      for (let i = 0; i < ICE_N; i++) for (let j = 0; j < 3; j++) { const n = i * 4 + j; idx.push(n, n + 1, n + 5, n, n + 5, n + 4); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ICE_N + 1) * 12), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; return m;
    }),
    block: pool(6, () => { const g = group(), m = new THREE.Mesh(GEO.box, see('#a5e8ff', 0.5)); m.position.y = 0.5; g.add(m); for (const [x, y, z, k] of [[-0.42, 0.95, 0.4, 0.3], [0.4, 0.1, 0.45, 0.35], [0.45, 0.98, -0.4, 0.24]]) part(g, 'ico', '#f2fdff', [x, y, z], [k, k * 0.7, k], [x, z, 0], true); return g; }),
    trail: pool(2, slot => {
      const g = group(); g.userData.s = []; for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(GEO.box, glow(i % 2 ? '#fff2b0' : COL.p[slot], 0.75)); m.position.set((i - 3) * 0.33, 0.35 + (i * 3 % 4) * 0.35, -2); g.add(m); g.userData.s.push(m); }
      const nose = new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 8, 0, Math.PI * 2, 0, 1.15), glow('#ffe14d', 0.38)); nose.material.side = THREE.DoubleSide; nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.8, 0.75); g.add(nose); return g;
    }),
    dance: pool(2, () => { const g = group(), t = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.028, 6, 40), glow('#ff7ac4', 0.85)); t.rotation.x = Math.PI / 2; g.add(t); for (let i = 0; i < 10; i++) { const a = i * 0.6283; part(g, 'cone4', i % 2 ? '#fff6df' : '#ff9bd2', [Math.sin(a) * 0.5, 0.1, Math.cos(a) * 0.5], [0.09, 0.3, 0.09]); } return g; }),
    ball: pool(4, () => { const g = group(); part(g, 'sph', '#d8f03c', [0, 0, 0], [0.62, 0.62, 0.62]); part(g, 'tor', '#ffffff', [0.05, 0, 0], [0.6, 0.6, 0.5], [0, 0.9, 0]); return g; }),
    puddle: pool(4, () => { const g = group(); for (const [x, z, r] of [[0, 0, 1], [0.75, 0.35, 0.6], [-0.7, 0.3, 0.65], [0.2, -0.65, 0.6]]) { flat(g, r + 0.12, '#9a6a3f', 0.1, x, z); flat(g, r, '#5a3820', 0.115, x, z); } flat(g, 0.34, '#a98360', 0.125, -0.3, 0.1).scale.set(1.5, 0.6, 1); return g; }),
    splash: pool(2, () => { const g = group(); for (let i = 0; i < 14; i++) part(g, 'ico', i % 3 ? '#6b4426' : '#8a5a34', [0, 0, 0], [0.3 + i % 3 * 0.12, 0.42, 0.3], null, true); return g; }),
    spots: pool(2, () => { const g = group(); for (const [x, y, z, k] of [[0.3, 0.95, 0.35, 0.5], [-0.32, 1.05, -0.2, 0.52], [0.28, 1.15, -0.5, 0.46], [-0.3, 0.9, 0.5, 0.46], [0.05, 1.42, -0.35, 0.5], [0.15, 1.6, 0.95, 0.4]]) part(g, 'ico', '#5a3820', [x, y, z], [k, k * 0.7, k], [x, z, 0], true); return g; }),
    gauge: pool(2, () => { const g = group(); part(g, 'box', COL.ink, [0, 0, 0.03], [2.1, 0.42, 0.06]); g.userData.bar = part(g, 'box', '#ffe27a', [0, 0, -0.04], [1.9, 0.26, 0.06]); return g; }),
  };
}
function strip(i, f, k = 1) { // f(u, side): u -1..1 along, side -1..1 across; k: 0..1 as it spreads
  const m = FX.ice[i]; if (!m) return; m.visible = true; const P = m.geometry.attributes.position; let n = 0;
  for (let r = 0; r <= ICE_N; r++) { const u = r / ICE_N * 2 - 1, w = Math.pow(1 - Math.pow(Math.abs(u), 5), 0.5) * (0.88 + (r * 7 % 5) * 0.03) + 0.02; for (const q of [-1, -0.86, 0.86, 1]) { const p = f(u * k, q * w * k); P.setXYZ(n++, p.x, Math.abs(q) < 1 ? 0.13 : 0.1, p.z); } }
  P.needsUpdate = true;
}
const stageIce = (i, u, z, a, b) => strip(i, (p, q) => ({ x: SX - u - p * a, z: SZ + z + q * b }));
const BLOCK = { cat: [1.3, 1.75, 2.1], mail: [1.7, 2.9, 1.5], vac: [2.1, 2.7, 1.9] };
function put(name, i, x, y, z, h = 0) { const m = FX[name][i]; if (!m) return null; m.visible = true; m.position.set(x, y, z); m.rotation.y = h; return m; }
function block(i, x, z, h, type) { const m = put('block', i, x, 0.06, z, h); if (m) m.scale.set(...BLOCK[type]); }
function trail(x, z, h, slot, t) { const m = put('trail', slot, x, 0, z, h); if (m) m.userData.s.forEach((s, k) => { const n = 1.4 + (Math.sin(t * 21 + k * 2.3) + 1) * 1.1; s.scale.set(0.11, 0.11, n); s.position.z = -1.1 - n / 2; }); }
function dance(i, x, z, t, r) { const m = put('dance', i, x, 0.22, z, t * 2.2); if (m) m.scale.set(r * 2, 1.6 + Math.sin(t * 9) * 0.5, r * 2); }
function ball(i, x, y, z, t) { const m = put('ball', i, x, y, z, t * 6); if (m) m.rotation.x = t * 5; }
function puddle(i, x, z, r) { const m = put('puddle', i, x, 0, z); if (m) m.scale.set(r, 1, r); }
function splash(i, x, z, p) { const m = put('splash', i, x, 0, z); if (m) m.children.forEach((c, k) => { const a = k * 2.4, v = 1.4 + k % 4 * 0.8; c.position.set(Math.sin(a) * v * p, 0.2 + (3 + k % 3) * p * (1 - p) * 2.2, Math.cos(a) * v * p); }); }
function spots(i, x, z, h, k) { const m = put('spots', i, x, 0, z, h); if (m) m.scale.setScalar(0.6 + 0.4 * k); }
function gauge(i, x, z, v) { const m = put('gauge', i, x, 3.1, z); if (m) { const b = m.userData.bar; b.scale.x = 1.9 * v; b.position.x = (1 - v) * 0.95; } }

return {
  init() { // meshes of its own
    holePool = Array.from({ length: 6 }, () => { const h = makeHole(); world.add(h.root); return h; });
    howlRings = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(GEO.tor, new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true })); m.rotation.x = Math.PI / 2; m.visible = false; world.add(m); return m; });
    buildFX();
  },
  use(d) { useAbility(d); },
  sound(breed) { KIT[breed].sound(); },
  step3: t => { const p = (t % 5.2) / 5.2; return p < 0.2 ? 0 : p < 0.52 ? 1 : 2; }, // which of the three steps the demo is showing
  demo(slot, breed, t) { // five seconds of the ability, over and over, slow enough to read along
    hideAll(); const p = (t % 5.2) / 5.2, rb = breed === 'collie' ? 'beagle' : 'collie', fall = p > 0.52 && p < 0.86 ? 1 - (p - 0.52) / 0.34 : 0, ph = t * 17;
    const D = { slot, t, p, fall, go: clamp((p - 0.2) / 0.32, 0, 1), act: p > 0.1 && p < 0.34 ? 1 : 0 }, o = KIT[breed].demo(D);
    Abil.meAt = o.u === undefined ? -2.5 : o.u;
    setDog(slot, breed, o.u === undefined ? -2.5 : o.u, breed === 'poodle' ? 0 : -0.3, R_, ph, 0.9, o.me || {});
    setDog(1 - slot, rb, 2.5, 0, R_ + (o.foeTurn || 0), ph + 1, o.run || (fall && !o.foeTurn ? 0 : 0.9), o.foe || { tumble: fall }); drawChips();
  },
  stepHaz(h) { // a hazard under a dog's orders (any mode but roam and down)
    const dt = STEP, r = state.dogs[h.tgt], d = state.dogs[h.own], k = wrap(h.s - r.s);
    if (h.mode === 'sent') { // on an errand: harmless until it gets there
      if (h.t > 9) { drop(h); return; }
      if (h.to === 'block') { h.a -= dt; if (h.t < 2 * dt) h.a = (Math.floor(h.a * 12) + 0.5) / 12; if (travel(h, h.gs, h.gl)) { h.mode = 'block'; h.t = 0; } }
      else if (h.to === 'bowl') { if (!(d.ram > 0)) drop(h); else travel(h, d.s + Math.max(0, 8 - h.t * 7) + d.v * dt, d.l); }
      else if (h.to === 'escort') { if (travel(h, d.s, d.l)) { h.mode = 'orbit'; h.t = 0; } }
      else if (h.to === 'catch') { h.mv = 0; if (h.t > tune.ball_time) { h.mode = 'hunt'; h.to = 'rob'; h.t = 0; h.gl = r.l; const p = at(h.s, h.l); puff(p.x, 1, p.z, '#d8f03c', 8, 3); } }
      else if (h.to === 'bring') { if (travel(h, d.s, d.l)) { gain(d, h.loot + tune.fetch_bonus); if (d.stun <= 0) d.boost = Math.max(d.boost, tune.fetch_boost); say(d, 'Bom garoto! Carga e impulso', '#ffe27a', 1.2); to(d, () => tone(660, 0.12, 'triangle', 0.2, 990)); drop(h); } }
      else if (h.to === 'mud') { if (travel(h, h.gs, h.gl)) { h.mode = 'splash'; h.t = 0; } }
      else { // herded: runs past the rival, then blocks the road ahead
        const goal = 5 + Math.max(8, r.v) * tune.trap_lead, e = goal - k;
        h.s = mod(h.s + clamp(e, -1, 1) * tune.send_speed * dt); const tl = clamp(r.l + h.off, -HW + 1, HW - 1); h.l += clamp(tl - h.l, -14 * dt, 14 * dt);
        if (Math.abs(e) < 1.6 && h.t > 0.35) { h.mode = 'trap'; h.t = 0; h.n2 = h.off; h.off = h.l; }
      }
    } else if (h.mode === 'trap') { if (k > 9) h.off += clamp(r.l + h.n2 - h.off, -tune.herd_follow * dt, tune.herd_follow * dt); h.l = clamp(h.off + Math.sin(h.t * 3) * 0.8, -HW, HW); h.mv = 0; if (h.t > tune.trap_time) drop(h); }
    else if (h.mode === 'block') { h.a -= dt; h.mv = 0; h.l = clamp(h.gl + Math.sin(h.t * 1.9 + h.n2) * Math.min(1, h.t * 2) * (tune.ice_width / 2 - 1.4), -HW, HW); if (h.t > tune.ice_time) drop(h); } // it slides; frozen, it does not move a limb
    else if (h.mode === 'splash') { h.mv = 0; if (h.t > tune.mud_wait) drop(h); }
    else if (h.mode === 'hunt') { if (!chaseDog(h, r)) drop(h); }
    else if (h.mode === 'orbit') {
      const a = state.t * tune.escort_spin + h.n2 * Math.PI * 2, R = tune.escort_radius * Math.min(1, 0.35 + h.t * 2); h.s = mod(d.s + Math.cos(a) * R); h.l = clamp(d.l + Math.sin(a) * R, -FENCE + 0.6, FENCE - 0.6);
      if (h.t > tune.escort_time || d.fin) { if (!d.fin && escorts(d).length <= tune.escort_throw) { fling(h, d); tone(500, 0.2, 'triangle', 0.16, 1100); } else drop(h); } // the dance ends: the last one out is thrown at the rival
    } else if (h.mode === 'fling') { // flies along the road; near the rival it holds the lane they had: change lane to dodge
      const dir = h.off, far = -k * dir; h.mv = 0;
      if (!h.aim && far < tune.fling_aim) { h.aim = 1; h.gl = clamp(r.l, -HW, HW); warn(r, dir > 0 ? 'Atrás! Mude de lado' : 'Vem voando! Desvie'); }
      h.s = mod(h.s + (r.v + dir * (h.aim ? tune.fling_speed : Math.max(tune.send_speed, far))) * dt); h.l += clamp((h.aim ? h.gl : r.l) - h.l, -12 * dt, 12 * dt);
      if (far < -7 || h.t > 7 || r.fin) drop(h);
    }
  },
  step() { // once a step, after dogs and hazards
    const dt = STEP; state.ice = state.ice || []; state.puds = state.puds || [];
    for (const o of state.holes) {
      o.t += dt; const was = o.wait; o.wait = Math.max(0, o.wait - dt); if (was > 0 && !o.wait) { const p = at(o.s, o.l); puff(p.x, 0.3, p.z, ['#8a5636', '#a56a43'], 20, 4, { up: 5 }); }
      if (!o.wait) for (const d of state.dogs) if (d.i !== o.own && !d.fin && d.stun <= 0 && d.safe <= 0 && !(d.ram > 0) && !o.kill) {
        const p = at(o.s, o.l); if (Math.hypot(p.x - d.x, p.z - d.z) < tune.hole_radius * (o.guest ? 1.2 : 1)) { if (!guard(d)) { d.x = p.x; d.z = p.z; knock(d, o.guest, o.own, true); } o.kill = 1.4; }
      }
      if (o.kill) o.kill -= dt;
    }
    state.holes = state.holes.filter(o => !(o.kill < 0) && o.t < tune.hole_time);
    for (const r of state.rings) r.t += dt; state.rings = state.rings.filter(r => r.t < 0.9);
    for (const o of state.ice) {
      o.t += dt; o.wait = Math.max(0, o.wait - dt); if (o.wait) continue; const d = state.dogs[1 - o.own];
      if (d.fin || d.stun > 0 || d.safe > 0 || Math.abs(wrap(d.s - o.s)) > tune.ice_length / 2 || Math.abs(d.l - o.l) > tune.ice_width / 2) continue;
      if (!o.hit) { o.hit = 1; say(d, 'Escorregou no gelo!', '#b9f0ff', 1.2); say(state.dogs[o.own], 'O rival escorregou!', '#ffe27a', 1.3); tone(1500, 0.45, 'triangle', 0.16, 420); land(state.dogs[o.own]); }
      d.slip = tune.slip_time; if (vr() < 0.4) puff(d.x, 0.2, d.z, ['#e8fbff', '#9be7ff'], 1, 2.5, { d: 0.5, s: 0.3 });
    }
    state.ice = state.ice.filter(o => o.t < tune.ice_time);
    for (const o of state.puds) {
      o.t += dt; if (o.hit) continue; const r = state.dogs[1 - o.own], k = wrap(o.s - r.s), h = state.haz.find(q => q.mode === 'splash' && q.own === o.own && Math.abs(wrap(q.s - o.s)) < 2);
      if (!h || r.fin || r.stun > 0 || k > 3 || k < -2) continue;
      if (Math.abs(r.l - o.l) < tune.mud_reach) {
        o.hit = o.t; r.mud = tune.mud_time; r.mudN = (r.mudN || 0) + 1; const p = at(o.s, o.l); puff(p.x, 0.4, p.z, ['#6b4426', '#8a5a34'], 26, 6, { up: 6, s: 0.4 });
        say(r, 'Lama na cara!', '#ffcf9e', 1.2); say(state.dogs[o.own], 'O rival está enlameado!', '#ffe27a', 1.4); for (let i = 0; i < 3; i++) tone(210 - i * 40, 0.16, 'sine', 0.3, 60, i * 0.06); land(state.dogs[o.own]); drop(h);
      } else if (k < -1) { say(r, 'Escapou da lama!', '#b9f0ff', 0.9); o.hit = -1; drop(h); }
    }
    state.puds = state.puds.filter(o => o.t < tune.mud_wait + 1.5);
    for (const d of state.dogs) {
      const r = foe(d); d.slip = Math.max(0, (d.slip || 0) - dt); d.mud = Math.max(0, (d.mud || 0) - dt * (d.boost > 0 ? tune.mud_shake : 1)); // a drift boost shakes the mud off sooner
      if (d.breed === 'bulldog' && d.stun > 0.1) d.stun -= dt * tune.bulldog_rise;
      if (d.breed === 'golden' && !d.fin) gain(d, dt / tune.charge_time * tune.golden_charge);
      const was = d.ram || 0; d.ram = Math.max(0, was - dt); if (d.fin || !d.ram) continue;
      if (vr() < 0.5) puff(d.x - Math.sin(d.h), 0.2, d.z - Math.cos(d.h), ['#e9d9c0', '#ffe14d'], 1, 2, { d: 0.5, s: 0.4 });
      for (const h of state.haz) if (h.mode !== 'down' && !(h.mode === 'fling' && h.own === d.i) && !(h.mode === 'sent' && h.own !== d.i)) {
        const p = at(h.s, h.l); if (Math.hypot(p.x - d.x, p.z - d.z) < tune.ram_reach) { puff(p.x, 1, p.z, ['#fff6df', '#ffe14d'], 14, 5, { up: 4 }); fling(h, d); say(d, `${cap1(HN[h.type])} arremessado!`, '#ffe27a', 1); tone(170, 0.18, 'square', 0.2, 60); tone(400, 0.4, 'triangle', 0.14, 1200, 0.06); }
      }
      if (!r.fin && r.stun <= 0 && r.safe <= 0 && !(r.ram > 0) && Math.hypot(r.x - d.x, r.z - d.z) < tune.ram_reach && !guard(r)) { knock(r, '', d.i, false); say(r, 'O buldogue te atropelou!', '#ffb3a6', 1.5); say(d, 'Trombada no rival!', '#ffe27a', 2); }
    }
  },
  pose(d) { // what this dog is doing, for poseDog
    const o = KIT[d.breed].pose(Math.min(1, d.act * 3));
    if (d.ram > 0) o.ram = Math.min(1, d.ram * 4); if (d.slip > 0) o.slip = Math.min(1, d.slip * 2); if (d.mud > 0) o.shake = d.mud > tune.mud_time - 0.7 ? 1 : 0;
    if (d.breed === 'poodle' && escorts(d).length) o.prance = 1; return o;
  },
  mod(d, m) { // m = { top, turn, grip }: what a trait or an effect does to a dog's run. Pure: the guest's phone calls it to predict
    if (d.breed === 'husky' && !(d.boost > 0) && Math.abs(d.l) > HW + 0.4) m.top *= tune.husky_grass; if (d.breed === 'dalmata' && d.boost > 0) m.top *= tune.dalmata_boost; if (d.breed === 'poodle' && d.drift) m.grip *= tune.poodle_drift;
    if (d.ram > 0) { m.top *= tune.ram_speed; m.turn *= tune.ram_turn; }
    if (d.slip > 0) { m.top *= tune.slip_speed; m.turn *= tune.slip_turn; m.grip *= tune.slip_grip; }
    if (d.mud > 0) { m.top *= tune.mud_speed; m.grip *= tune.mud_grip; }
    return m;
  },
  shielded(d, h) { // this hazard just touched this dog. True: no knock (called once per touch)
    if (d.ram > 0 || h.mode === 'splash') return true;
    if (guard(d)) { drop(h); return true; }
    if (h.to === 'rob' && h.mode === 'hunt') { rob(h, d); return true; }
    return false;
  },
  dodge(d, want) { // the computer's dog: where to run, given the ice and the mud ahead
    const pass = (s, l, half, reach) => { const k = wrap(s - d.s); if (k > -4 && k < reach && Math.abs(want - l) < half) want = l > 0 ? l - half - 0.6 : l + half + 0.6; };
    for (const o of state.ice || []) if (o.own !== d.i) pass(o.s, o.l, tune.ice_width / 2, tune.ice_length / 2 + tune.ai_sight);
    for (const o of state.puds || []) if (o.own !== d.i && !o.hit) pass(o.s, o.l, tune.mud_reach, tune.ai_sight);
    return want;
  },
  hide() { for (const h of holePool) h.root.visible = false; for (const r of howlRings) r.visible = false; for (const k in FX) for (const m of FX[k]) m.visible = false; },
  place(a) { // its meshes, from state alone
    state.holes.forEach((o, i) => { if (i > 5) return; const m = holePool[i], p = at(o.s, o.l), k = o.wait > 0 ? 0.35 : 1; m.root.visible = true; m.root.position.set(p.x, 0.02, p.z); m.root.scale.setScalar(tune.hole_radius * 0.72 * k * (o.guest ? 1.2 : 1)); for (const t of HAZ) { const g = m.guest[t]; g.root.visible = t === o.guest && !o.wait; g.root.rotation.y = p.h + Math.PI; if (g.root.visible) poseHaz(g, state.t, 0, { panic: true, angry: true }); } });
    (state.rings || []).forEach((r, i) => { if (i > 7 || r.t < 0) return; const m = howlRings[i], k = 1 + r.t * 34; m.visible = true; m.position.set(r.x, 0.9, r.z); m.scale.set(k, k, 6); m.material.opacity = 1 - r.t / 0.9; });
    (state.ice || []).forEach((o, i) => strip(i, (u, q) => at(o.s + u * tune.ice_length / 2, o.l + q * tune.ice_width / 2), Math.max(0.01, Math.min(1, 0.25 + o.t * 1.5, (tune.ice_time - o.t) * 2))));
    let np = 0; (state.puds || []).forEach((o, i) => { const p = at(o.s, o.l); puddle(i, p.x, p.z, 1.5 * Math.min(1, 0.3 + o.t * 2)); if (o.hit > 0 && o.t - o.hit < 0.6) splash(np++, p.x, p.z, (o.t - o.hit) / 0.6); });
    const n = { cat: 0, mail: 0, vac: 0 }; let nb = 0, nl = 0;
    for (const h of state.haz) { // the same count game.js makes, to reach each hazard's model
      if (h.mode === 'down') continue; const m = hazPool[h.type][n[h.type]++], p = at(h.s, h.l); if (!m || h.mode === 'roam') continue;
      if (h.mode === 'block' || (h.mode === 'sent' && h.to === 'block')) { block(nb++, p.x, p.z, p.h, h.type); m.ring.visible = h.mode === 'block'; }
      else if (h.mode === 'fling') { m.root.position.y = 0.15 + Math.abs(Math.sin(h.t * 6)) * 1.1; m.root.rotation.y = h.t * 11; }
      else if (h.mode === 'splash') { m.root.position.y = Math.abs(Math.sin(h.t * 7)) * 0.8; m.root.rotation.y = p.h + Math.PI; }
      else if (h.mode === 'sent' && h.to === 'catch') { const f = Math.min(1, h.t / tune.ball_time); ball(nl++, lerp(h.gs, p.x, f), 1 + Math.sin(f * Math.PI) * 5, lerp(h.gl, p.z, f), h.t); }
      else if (h.to === 'rob' || h.to === 'bring') ball(nl++, p.x, h.type === 'cat' ? 1.95 : 3.3, p.z, h.t); // held high, seen from behind
    }
    for (const d of state.dogs) {
      const p = mid(d, a); if (d.ram > 0) trail(p.x, p.z, p.h, d.i, state.t); if (d.mud > 0) spots(d.i, p.x, p.z, p.h, Math.min(1, d.mud));
      if (d.breed === 'poodle' && escorts(d).length) dance(d.i, p.x, p.z, state.t, tune.escort_radius);
    }
  },
  screen(d, x, y, w, h) { // mud over this player's view, under the HUD: blobs that drip and clear one by one
    if (!(d.mud > 0)) return; const left = d.mud / tune.mud_time, el = Math.max(0, tune.mud_time - d.mud), S = Math.min(w, h * 0.9), n = 11; let q = 131 + (d.mudN || 1) * 977 + d.i * 311;
    const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    for (let i = 0; i < n; i++) { // most of them round the edge, two near the middle, which clear first
      const inner = i < 2, a = i * 2.4 + rnd() * 0.8, R = inner ? 0.16 + rnd() * 0.06 : 0.36 + rnd() * 0.12, r0 = S * (inner ? 0.06 + rnd() * 0.02 : 0.085 + rnd() * 0.045), end = inner ? 0.5 + i * 0.12 : (i - 2) / n * 0.6, k = clamp((left - end) / 0.14, 0, 1), jag = Array.from({ length: 22 }, (_, j) => (j % 2 ? 1.12 + rnd() * 0.6 : 0.74 + rnd() * 0.16)), drops = Array.from({ length: 5 }, () => [rnd() * 6.283, 1.75 + rnd() * 0.7, 0.07 + rnd() * 0.1]), drips = [rnd(), rnd(), rnd()];
      if (!k) continue; const pop = Math.min(1, 0.4 + el * 7), r = r0 * pop * (0.55 + 0.45 * k), cx = x + w / 2 + Math.cos(a) * R * w, cy = y + h * 0.47 + Math.sin(a) * R * h + el * el * h * 0.006; ctx.globalAlpha = Math.min(1, k * 1.4) * 0.95;
      for (const [c, g, oy] of [['#4a2d18', 1.07, 2], ['#6b4426', 0.97, -1]]) {
        ctx.fillStyle = c; ctx.beginPath(); const pt = j => { const b = j / 22 * Math.PI * 2, f = jag[j % 22] * r * g; return [cx + Math.cos(b) * f, cy + oy + Math.sin(b) * f]; };
        for (let j = 0; j < 22; j++) { const A = pt(j), B = pt(j + 1); if (!j) { const Z = pt(21); ctx.moveTo((Z[0] + A[0]) / 2, (Z[1] + A[1]) / 2); } ctx.quadraticCurveTo(A[0], A[1], (A[0] + B[0]) / 2, (A[1] + B[1]) / 2); } ctx.fill();
        for (const [b, f, z] of drops) { ctx.beginPath(); ctx.arc(cx + Math.cos(b) * f * r, cy + oy + Math.sin(b) * f * r, z * r * g, 0, 7); ctx.fill(); }
        drips.forEach((v, j) => { const dx = cx + (j - 1) * r * 0.52, len = r * (0.7 + v * 0.6) + el * h * (0.02 + v * 0.045), dw = r * (0.12 + v * 0.07) * g; ctx.beginPath(); ctx.roundRect(dx - dw, cy, dw * 2, len, dw); ctx.fill(); ctx.beginPath(); ctx.arc(dx, cy + len - dw * 0.6, dw * 1.35, 0, 7); ctx.fill(); });
      }
      ctx.fillStyle = '#94683f'; ctx.beginPath(); ctx.ellipse(cx - r * 0.35, cy - r * 0.4, r * 0.26, r * 0.11, -0.6, 0, 7); ctx.fill();
    }
    ctx.restore();
  },
};
})();
