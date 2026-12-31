// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The look: the track, the world around it and every figure, all drawn in code. No game rules here.
// Each map is a file in maps/ that calls addMap(); World loads one at a time, and Track is always the loaded map's track.
'use strict';
const BREEDS = ['collie', 'beagle', 'dachs', 'husky', 'bulldog', 'poodle', 'golden', 'dalmata'];
const HW = 7.5;            // half the road, m
const FENCE = 11.5;        // fence, m from the centre line
const COL = {
  p: ['#ff8a1f', '#2f7dff'], pDark: ['#a34a00', '#12429c'],
  grass: '#7dbb55', grass2: '#8cc963', road: '#8f86a3', line: '#f4ead2', kerb: '#d9cfc4',
  fence: '#f6e9cd', danger: '#e5262b', ink: '#2b2438', sky: '#f7c89a',
};

// ---- Track: the loaded map's closed curve, sampled about every metre ------------------------
const Track = (() => {
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), M = 700;
  const curve = pts => { const c = new THREE.CatmullRomCurve3(pts, true, 'centripetal'); c.arcLengthDivisions = 2000; return c; };
  function measure(points, smooth = 90) { // points: [x, z] round the loop, in the direction of the race
    let c = curve(points.map(p => new THREE.Vector3(p[0], 0, p[1]))), q = c.getSpacedPoints(M).slice(0, M);
    let X = q.map(p => p.x), Z = q.map(p => p.z);
    for (let k = 0; k < smooth; k++) { // round off the tight bends
      const f = A => A.map((v, i) => (A[(i + M - 1) % M] + A[(i + 1) % M] + 2 * v) / 4); X = f(X); Z = f(Z);
    }
    c = curve(X.map((v, i) => new THREE.Vector3(v, 0, Z[i])).filter((_, i) => i % 7 === 0));
    const L = c.getLength(), N = Math.round(L), D = L / N; q = c.getSpacedPoints(N).slice(0, N);
    const x = q.map(p => p.x), z = q.map(p => p.z), tx = [], tz = [], curv = [];
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, dx = x[b] - x[a], dz = z[b] - z[a], m = Math.hypot(dx, dz); tx.push(dx / m); tz.push(dz / m); }
    for (let i = 0; i < N; i++) { const a = (i + N - 4) % N, b = (i + 4) % N; curv.push(-wrapA(Math.atan2(tx[b], tz[b]) - Math.atan2(tx[a], tz[a])) / (8 * D)); } // rad per metre, right turns positive
    return { L, N, D, x, z, tx, tz, curv };
  }
  let L, N, D, x, z, tx, tz, curv;
  const mod = s => ((s % L) + L) % L;
  const wrap = d => { d = mod(d); return d > L / 2 ? d - L : d; };   // shortest signed way round
  function at(s, l = 0) { // world point l metres right of the centre line
    s = mod(s); const f = s / D, i = Math.floor(f) % N, j = (i + 1) % N, u = f - Math.floor(f);
    const TX = tx[i] + (tx[j] - tx[i]) * u, TZ = tz[i] + (tz[j] - tz[i]) * u;
    return { x: x[i] + (x[j] - x[i]) * u - TZ * l, z: z[i] + (z[j] - z[i]) * u + TX * l, h: Math.atan2(TX, TZ) };
  }
  function project(px, pz, near) { // near: the last index, so a lap is never skipped
    let best = 1e9, bi = near;
    for (let k = -10; k <= 10; k++) { const i = (near + k + N) % N, d = (px - x[i]) ** 2 + (pz - z[i]) ** 2; if (d < best) { best = d; bi = i; } }
    const dx = px - x[bi], dz = pz - z[bi];
    return { i: bi, s: mod(bi * D + dx * tx[bi] + dz * tz[bi]), l: -dx * tz[bi] + dz * tx[bi], h: Math.atan2(tx[bi], tz[bi]) };
  }
  const curvAt = s => curv[Math.floor(mod(s) / D) % N];
  const distTo = (px, pz) => { let b = 1e9; for (let i = 0; i < N; i += 2) b = Math.min(b, (px - x[i]) ** 2 + (pz - z[i]) ** 2); return Math.sqrt(b); };
  const T = { at, project, curvAt, wrap, mod, wrapA, distTo, measure, id: '',
    load(id, m) { ({ L, N, D, x, z, tx, tz, curv } = m); Object.assign(T, m, { id }); } };
  return T;
})();

// ---- Building blocks ---------------------------------------------------------------------
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(0.5, 16, 12), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new THREE.ConeGeometry(0.5, 1, 10), cone4: new THREE.ConeGeometry(0.5, 1, 4), cap: new THREE.CapsuleGeometry(0.5, 1, 5, 14),
  ico: new THREE.IcosahedronGeometry(0.5, 0), taper: new THREE.CylinderGeometry(0.32, 0.5, 1, 8), tor: new THREE.TorusGeometry(0.5, 0.09, 6, 20),
  prism: (() => { const g = new THREE.CylinderGeometry(0.577, 0.577, 1, 3); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); return g; })(),
};
const mats = {};
function mat(c, flat) {
  const k = c + (flat ? 'f' : '');
  return mats[k] || (mats[k] = new THREE.MeshLambertMaterial({ color: c, flatShading: !!flat }));
}
function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
function part(parent, geo, c, pos, size, rot, flat) {
  const m = new THREE.Mesh(GEO[geo], mat(c, flat));
  m.position.set(...pos); m.scale.set(...size); if (rot) m.rotation.set(...rot);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const VERT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
class Bake { // many still pieces in a few meshes, one per square of the ground, so what is off the screen costs nothing
  constructor(cell = 80) { this.cell = cell; this.k = new Map(); }
  at(x, z) { const k = Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell); let b = this.k.get(k); if (!b) this.k.set(k, b = { p: [], n: [], c: [] }); return b; }
  /** One piece. geo: a name in GEO or a geometry; rot: [x, y, z], y is the heading. */
  add(geo, color, pos, size = [1, 1, 1], rot = [0, 0, 0]) {
    const src = typeof geo === 'string' ? GEO[geo] : geo, g = src.index ? src.toNonIndexed() : src.clone(), b = this.at(pos[0], pos[2]);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')), new THREE.Vector3(...size)));
    g.computeVertexNormals();
    const col = new THREE.Color(color), P = g.attributes.position.array, M = g.attributes.normal.array;
    for (let i = 0; i < P.length; i++) { b.p.push(P[i]); b.n.push(M[i]); }
    for (let i = 0; i < P.length / 3; i++) b.c.push(col.r, col.g, col.b);
    g.dispose();
  }
  /** A flat four-cornered piece; corners are THREE.Vector3. */
  quad(a, b, c, d, color) {
    const col = new THREE.Color(color), o = this.at(a.x, a.z);
    const u = new THREE.Vector3().subVectors(b, a), v = new THREE.Vector3().subVectors(c, a), n = u.cross(v).normalize();
    for (const q of [a, b, c, a, c, d]) { o.p.push(q.x, q.y, q.z); o.n.push(n.x, n.y, n.z); o.c.push(col.r, col.g, col.b); }
  }
  meshes(cast = true, m = VERT) {
    const out = [];
    for (const b of this.k.values()) {
      const g = new THREE.BufferGeometry();
      for (const [n, a] of [['position', b.p], ['normal', b.n], ['color', b.c]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
      const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = m !== GLOW; o.matrixAutoUpdate = false; o.userData.baked = true; out.push(o);
    }
    this.k.clear(); return out;
  }
  into(parent, cast, m) { for (const o of this.meshes(cast, m)) parent.add(o); }
  mesh(cast) { return this.meshes(cast)[0]; } // everything in one: use with a single cell
}

// ---- Pieces more than one map uses ---------------------------------------------------------
const Kit = {
  house(up, r, x, z, h, k = 1) {
    const walls = ['#f3c9a5', '#bfe0d6', '#f2e3a0', '#c9c4ec', '#f0b9b4', '#dfe8c0'], roofs = ['#8a5a6e', '#5f6f9a', '#94694a', '#5d8577', '#7a5b94'];
    const w = (8 + r() * 3) * k, d = (7 + r() * 2) * k, H = (4 + r() * 2.4) * k, wc = walls[Math.floor(r() * 6)], rc = roofs[Math.floor(r() * 5)];
    const f = (lx, y, lz) => [x + Math.cos(h) * lx + Math.sin(h) * lz, y, z - Math.sin(h) * lx + Math.cos(h) * lz];
    up.add('box', wc, f(0, H / 2, 0), [w, H, d], [0, h, 0]);
    up.add('prism', rc, f(0, H + w * 0.2, 0), [w * 1.16, w * 0.8, d * 1.14], [0, h, 0]);
    up.add('box', '#b06a4c', f(w * 0.28, H + w * 0.42, -d * 0.2), [0.9, 2.2, 0.9], [0, h, 0]);
    up.add('box', '#6b4a3a', f(-w * 0.22, 1.15, d / 2), [1.4, 2.3, 0.2], [0, h, 0]);
    up.add('box', COL.fence, f(-w * 0.22, 0.12, d / 2 + 0.8), [2.4, 0.24, 1.6], [0, h, 0]);
    for (const [lx, y] of [[w * 0.2, 1.8], ...(H > 5 ? [[w * 0.2, H - 1.2], [-w * 0.22, H - 1.2]] : [])]) {
      up.add('box', '#fff6df', f(lx, y, d / 2), [1.9, 1.5, 0.16], [0, h, 0]);
      up.add('box', '#ffd873', f(lx, y, d / 2 + 0.06), [1.5, 1.1, 0.16], [0, h, 0]); // lamps already lit
    }
  },
  tree(up, r, x, z, k, greens = ['#5c9c4c', '#6fae4e', '#4d8a58', '#e0a04a']) {
    const g = greens[Math.floor(r() * greens.length)];
    up.add('taper', '#7b5a48', [x, 1.1 * k, z], [0.7 * k, 2.2 * k, 0.7 * k]);
    if (r() < 0.4) for (let i = 0; i < 3; i++) up.add('cone', g, [x, (2.6 + i * 1.3) * k, z], [(3.6 - i * 0.9) * k, 2.2 * k, (3.6 - i * 0.9) * k], [0, r() * 3, 0]);
    else { up.add('ico', g, [x, 3.5 * k, z], [3.6 * k, 3.4 * k, 3.6 * k], [r(), r(), 0]); up.add('ico', g, [x + k, 4.6 * k, z + 0.5 * k], [2.3 * k, 2.3 * k, 2.3 * k], [r(), r(), 0]); }
  },
  pickets(up, x, z, h, c, turn = 0) { // one picket, h: heading of the fence line
    up.add('box', c, [x, 0.55, z], [0.16, 1.1, 0.95], [0, h + turn, 0]); up.add('cone4', c, [x, 1.27, z], [0.22, 0.34, 1.3], [0, h + turn, 0]);
  },
};

// ---- Maps ----------------------------------------------------------------------------------
const MAPS = []; // in the order of the menu
const DAY = { sky: ['#ffd7a3', '#7fb2e6'], fog: ['#fbd3a6', 110, 330], hemi: ['#dfe6ff', '#cfa9b8', 2.3], sun: ['#ffdca8', 2.7] };
const PAINT = { ground: COL.grass, verge: [COL.grass, COL.grass2], kerb: COL.kerb, road: COL.road, line: COL.line, fence: COL.fence, sign: ['#5b3f8c', '#ffe27a'], gate: ['#5b3f8c', '#fff6df'], slow: '#7a5236', slick: '#c9f1ff' };
/** Adds a map to the game. What a map holds is told in maps/bairro.js, the example. */
function addMap(m) { MAPS.push({ zones: [], smooth: 90, ...m, env: { ...DAY, ...m.env }, paint: { ...PAINT, ...m.paint } }); }

const STAGE = { x: 0, z: 620 }; // a yard far off: the choice of breed, the podium, the figures
const World = (() => {
  let scene, home, ground, dome, sun, hemi, land = null, yard = null, onStage = null, ticks = [], skyKey = '';
  const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; // scenery only: always the same
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  function init(s) {
    scene = s; ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ color: '#fff' })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const sky = new THREE.SphereGeometry(900, 16, 12); sky.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(sky.attributes.position.count * 3), 3));
    dome = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })); scene.add(dome);
    scene.fog = new THREE.Fog('#fff', 110, 330); hemi = new THREE.HemisphereLight('#fff', '#fff', 2.3); sun = new THREE.DirectionalLight('#fff', 2.7);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target);
    yard = group(scene); stageYard(yard); yard.visible = false; return { sun, dome };
  }
  function light(e, g) {
    const key = JSON.stringify([e, g]); if (key === skyKey) return; skyKey = key;
    const p = dome.geometry.attributes.position, c = dome.geometry.attributes.color, a = new THREE.Color(e.sky[0]), b = new THREE.Color(e.sky[1]), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { k.copy(a).lerp(b, THREE.MathUtils.clamp(p.getY(i) / 480, 0, 1)); c.setXYZ(i, k.r, k.g, k.b); } c.needsUpdate = true;
    scene.fog.color.set(e.fog[0]); scene.fog.near = e.fog[1]; scene.fog.far = e.fog[2]; hemi.color.set(e.hemi[0]); hemi.groundColor.set(e.hemi[1]); hemi.intensity = e.hemi[2]; sun.color.set(e.sun[0]); sun.intensity = e.sun[1]; ground.material.color.set(g);
  }
  function show(stage) { // the race's map, or the yard of the menus
    if (stage !== onStage) { onStage = stage; yard.visible = stage; if (land) land.visible = !stage; }
    if (stage) light(DAY, PAINT.ground); else light(W.map.env, W.map.paint.ground);
  }
  function load(id) {
    const m = MAPS.find(q => q.id === id) || MAPS[0]; if (W.map === m) return m;
    if (land) { land.traverse(o => { if (o.userData.baked) o.geometry.dispose(); }); scene.remove(land); }
    m.track = m.track || Track.measure(m.points, m.smooth); Track.load(m.id, m.track); W.map = m; ticks = [];
    land = group(scene); land.visible = !onStage; build(m, land); if (onStage !== null) show(onStage); return m;
  }
  function build(m, root) {
    const T = Track, P = m.paint, r = seeded(77 + m.id.length * 1000 + m.id.charCodeAt(0)), flat = new Bake(), up = new Bake(), glow = new Bake(), at = T.at;
    const V = (s, l, y) => { const p = at(s, l); return vec(p.x, y, p.z); };
    const ribbon = (a, b, y, c, s0 = 0, s1 = T.L, st = T.D * 2) => { for (let s = s0; s < s1 - 0.01; s += st) { const e = Math.min(s + st, s1); flat.quad(V(s, a, y), V(s, b, y), V(e, b, y), V(e, a, y), typeof c === 'function' ? c(s) : c); } };
    const blob = (s, l, len, w, y, c, k = 1) => { const n = 18, q = i => { const a = i / n * Math.PI * 2, j = k * (0.9 + 0.1 * Math.sin(i * 2.6)); return V(s + Math.cos(a) * len / 2 * j, l + Math.sin(a) * w / 2 * j, y); }, o = V(s, l, y); for (let i = 0; i < n; i++) flat.quad(o, q(i), q((i + 1) % n), o, c); };
    ribbon(-FENCE, FENCE, 0.02, s => P.verge[Math.floor(s / 8) % 2]); ribbon(-HW - 0.9, HW + 0.9, 0.04, P.kerb); ribbon(-HW, HW, 0.06, P.road);
    if (P.line) for (let s = 6; s < T.L - 6; s += 8) ribbon(-0.16, 0.16, 0.075, P.line, s, s + 3.6, 1.2);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) ribbon(-HW + i * HW / 6, -HW + (i + 1) * HW / 6, 0.08, (i + j) % 2 ? COL.ink : COL.line, j * 0.9, (j + 1) * 0.9, 1); // the start line
    for (const z of m.zones) { // looks the same on every map: chevrons push, a pale sheen slides, a dark patch drags
      if (z.kind === 'boost') {
        ribbon(z.l - z.w / 2, z.l + z.w / 2, 0.085, '#ff8a1f', z.s, z.s + z.len, 1.5);
        for (let s = z.s + 0.5; s < z.s + z.len - 1.4; s += 2) for (const q of [-1, 1]) flat.quad(V(s + 1.3, z.l, 0.1), V(s, z.l + q * z.w * 0.4, 0.1), V(s + 0.8, z.l + q * z.w * 0.4, 0.1), V(s + 2.1, z.l, 0.1), '#ffe27a');
      } else { const c = z.color || P[z.kind], s = z.s + z.len / 2; blob(s, z.l, z.len, z.w, 0.085, c); blob(s, z.l, z.len, z.w, 0.092, new THREE.Color(c).lerp(new THREE.Color(z.kind === 'slick' ? '#ffffff' : '#000000'), z.kind === 'slick' ? 0.45 : 0.16), 0.72); }
    }
    const c = { map: m, up, flat, glow, r, T, at, V, ribbon, blob, HW, FENCE, paint: P, root, vec, Kit,
      free: (x, z, k = 3) => T.distTo(x, z) > FENCE + k, // k metres clear of the fence
      box: [Math.min(...T.x), Math.max(...T.x), Math.min(...T.z), Math.max(...T.z)],
      scatter(n, margin, gap, fn, pad = 45) { const [a, b, d, e] = c.box, was = []; for (let i = 0; i < n; i++) { const x = a - pad + r() * (b - a + pad * 2), z = d - pad + r() * (e - d + pad * 2); if (!c.free(x, z, margin) || was.some(q => Math.hypot(q[0] - x, q[1] - z) < gap)) continue; was.push([x, z]); fn(x, z, i); } },
      along(step, off, margin, gap, fn, taken = []) { for (let s = 5; s < T.L; s += step) for (const side of [-1, 1]) { const p = at(s + r() * step * 0.3, side * (FENCE + off + r() * 3)); if (T.distTo(p.x, p.z) < FENCE + margin || taken.some(b => Math.hypot(b[0] - p.x, b[1] - p.z) < gap)) continue; taken.push([p.x, p.z]); fn(p.x, p.z, p.h - side * Math.PI / 2, side, s); } return taken; },
      group: (x = 0, y = 0, z = 0) => group(root, x, y, z), live: fn => ticks.push(fn) };
    const step = m.edgeStep || 1.55; // the fence line on both sides
    for (const side of [-1, 1]) for (let s = 0, i = 0; s < T.L; s += step, i++) { const p = at(s, side * FENCE); if (m.edge) m.edge(c, p, side, s, i); else Kit.pickets(up, p.x, p.z, p.h, P.fence); }
    for (let s = 0; s < T.L; s += 7) { // chevrons outside a sharp bend
      const k = T.curvAt(s); if (Math.abs(k) < 0.03) continue; const side = k > 0 ? -1 : 1, p = at(s, side * (FENCE - 0.5)), q = at(s, side * (FENCE - 0.66)), fx = Math.sin(p.h), fz = Math.cos(p.h);
      up.add('box', P.sign[0], [p.x, 1.55, p.z], [0.18, 1.5, 2.6], [0, p.h, 0]);
      for (const o of [-0.6, 0.35]) for (const a of [-1, 1]) (m.env.night ? glow : up).add('box', P.sign[1], [q.x + fx * o, 1.55 + a * 0.27, q.z + fz * o], [0.08, 0.2, 0.78], [a * 0.78, p.h, 0]);
    }
    for (const side of [-1, 1]) { const p = at(1.3, side * (HW + 1.4)); up.add('box', P.gate[0], [p.x, 3.3, p.z], [0.7, 6.6, 0.7], [0, p.h, 0]); for (const o of [-0.5, 0.5]) up.add('ico', P.gate[1], [p.x, 6.7 + o * 1.1, p.z], [1.7, 1.5, 1.4]); } // the start arch: a bone on two posts
    { const p = at(1.3, 0); up.add('box', P.gate[1], [p.x, 6.7, p.z], [(HW + 1.4) * 2, 1, 0.8], [0, p.h, 0]); }
    m.build(c); flat.into(root, false); up.into(root); glow.into(root, false, GLOW);
  }
  function stageYard(root) {
    const flat = new Bake(1e4), up = new Bake(1e4), X = STAGE.x, Z = STAGE.z, r = seeded(77);
    flat.quad(...[[-60, -3], [-60, 4], [60, 4], [60, -3]].map(p => vec(X + p[0], 0.04, Z + p[1])), COL.road);
    for (let x = -60; x < 60; x += 4) flat.quad(...[[x, 0.4], [x, 0.7], [x + 2, 0.7], [x + 2, 0.4]].map(p => vec(X + p[0], 0.06, Z + p[1])), COL.line);
    for (let x = -45; x < 45; x += 1.55) Kit.pickets(up, X + x, Z + 8, Math.PI / 2, COL.fence);
    for (let x = -40; x <= 40; x += 13) { Kit.house(up, r, X + x, Z + 20, Math.PI, 1); Kit.tree(up, r, X + x + 6.5, Z + 14, 1); }
    flat.into(root, false); up.into(root);
  }
  const W = { init, load, show, map: null, tick(t) { if (!onStage) for (const f of ticks) f(t); } };
  return W;
})();

// ---- Hazards: angular, red accents, three outlines ---------------------------------------------
const HAZ = ['cat', 'mail', 'vac'];
function makeHaz(type) {
  const root = group(), b = group(root), F = true, m = { root, b, type, limbs: [] };
  if (type === 'cat') { // low, arched, tail straight up
    b.position.y = 0.72; const c = '#6f6a86', k = '#4c4763';
    part(b, 'box', c, [0, 0.12, 0], [0.52, 0.55, 0.62], [0, 0, 0], F); part(b, 'box', c, [0, -0.02, 0.4], [0.46, 0.5, 0.5], [0.35, 0, 0], F); part(b, 'box', c, [0, -0.02, -0.4], [0.5, 0.5, 0.5], [-0.35, 0, 0], F);
    for (const z of [-0.3, 0, 0.3]) part(b, 'box', k, [0, 0.38 - Math.abs(z) * 0.3, z], [0.4, 0.08, 0.13], [0, 0, 0], F);
    const h = m.head = group(b, 0, 0.32, 0.72); part(h, 'box', c, [0, 0, 0], [0.56, 0.46, 0.44], [0, 0, 0], F); part(h, 'box', '#e8e2ee', [0, -0.1, 0.23], [0.26, 0.17, 0.1], [0, 0, 0], F);
    for (const s of [-1, 1]) { part(h, 'cone4', k, [s * 0.18, 0.34, 0], [0.26, 0.34, 0.2], [0, 0.78, 0], F); part(h, 'box', '#ffe14d', [s * 0.14, 0.05, 0.225], [0.13, 0.11, 0.04], [0, 0, s * 0.4], F); }
    part(b, 'box', COL.danger, [0, 0.14, 0.52], [0.56, 0.13, 0.42], [0.5, 0, 0], F);
    m.tail = group(b, 0, 0.18, -0.6); part(m.tail, 'box', c, [0, 0.42, 0], [0.16, 0.95, 0.16], [0, 0, 0], F); part(m.tail, 'box', k, [0, 1.0, 0], [0.22, 0.34, 0.22], [0, 0, 0], F);
    for (const [x, z] of [[-0.17, 0.45], [0.17, 0.45], [-0.17, -0.45], [0.17, -0.45]]) { const g = group(b, x, -0.15, z); part(g, 'box', k, [0, -0.28, 0], [0.14, 0.58, 0.16], [0, 0, 0], F); m.limbs.push(g); }
  } else if (type === 'mail') { // tall, upright, bag and cap
    const u = '#34548f';
    b.position.y = 1.0; part(b, 'box', u, [0, 0.5, 0], [0.8, 1.0, 0.46], [0, 0, 0], F); part(b, 'box', '#e9ddc4', [0, 0.72, 0.22], [0.26, 0.5, 0.08], [0, 0, 0], F);
    const h = m.head = group(b, 0, 1.3, 0); part(h, 'box', '#d99b72', [0, 0, 0], [0.5, 0.55, 0.48], [0, 0, 0], F); part(h, 'box', '#d99b72', [0, -0.03, 0.3], [0.14, 0.18, 0.16], [0, 0, 0], F);
    part(h, 'box', '#4b2f22', [0, -0.15, 0.25], [0.36, 0.09, 0.08], [0, 0, 0], F);
    for (const s of [-1, 1]) part(h, 'box', '#1d1822', [s * 0.12, 0.08, 0.245], [0.08, 0.12, 0.04], [0, 0, 0], F);
    part(h, 'box', COL.danger, [0, 0.35, 0], [0.58, 0.24, 0.56], [0, 0, 0], F); part(h, 'box', '#a3151d', [0, 0.26, 0.38], [0.54, 0.07, 0.34], [0, 0, 0], F);
    part(b, 'box', COL.danger, [-0.62, 0.05, -0.02], [0.34, 0.66, 0.8], [0, 0, 0], F); part(b, 'box', '#fff6df', [-0.62, 0.42, 0], [0.22, 0.3, 0.6], [0.1, 0, 0], F); part(b, 'box', '#a3151d', [0, 0.52, 0.02], [0.14, 1.35, 0.52], [0, 0, 0.75], F);
    m.arms = [-1, 1].map(s => { const g = group(b, s * 0.48, 0.9, 0); part(g, 'box', u, [0, -0.36, 0], [0.22, 0.78, 0.26], [0, 0, 0], F); part(g, 'box', '#d99b72', [0, -0.8, 0], [0.18, 0.18, 0.2], [0, 0, 0], F); return g; });
    m.limbs = [-1, 1].map(s => { const g = group(b, s * 0.2, 0, 0); part(g, 'box', '#22355e', [0, -0.42, 0], [0.28, 0.9, 0.32], [0, 0, 0], F); part(g, 'box', '#2b2438', [0, -0.92, 0.08], [0.3, 0.16, 0.5], [0, 0, 0], F); return g; });
  } else { // a wide, low mouth, a slanted handle and a bag
    b.position.y = 0; part(b, 'box', COL.danger, [0, 0.3, 0.35], [1.7, 0.42, 0.8], [0, 0, 0], F); part(b, 'box', '#2b2438', [0, 0.14, 0.78], [1.5, 0.2, 0.14], [0, 0, 0], F);
    for (let i = -2; i <= 2; i++) part(b, 'cone4', '#fff6df', [i * 0.3, 0.2, 0.86], [0.2, 0.22, 0.14], [Math.PI, 0.78, 0], F);
    part(b, 'box', '#ffe14d', [-0.4, 0.58, 0.45], [0.34, 0.16, 0.3], [0, 0, 0.25], F); part(b, 'box', '#ffe14d', [0.4, 0.58, 0.45], [0.34, 0.16, 0.3], [0, 0, -0.25], F);
    const h = m.head = group(b, 0, 0.45, 0); h.rotation.x = -0.5; part(h, 'box', '#c9c3d6', [0, 0.85, 0], [0.75, 1.3, 0.55], [0, 0, 0], F); part(h, 'box', '#a3151d', [0, 0.95, 0.27], [0.5, 0.85, 0.16], [0, 0, 0], F);
    part(h, 'box', '#4c4763', [0, 1.95, 0], [0.14, 1.0, 0.14], [0, 0, 0], F); part(h, 'box', COL.danger, [0, 2.45, 0.1], [0.5, 0.16, 0.2], [0, 0, 0], F);
    for (const s of [-1, 1]) part(b, 'cyl', '#2b2438', [s * 0.8, 0.2, -0.15], [0.4, 0.16, 0.4], [0, 0, Math.PI / 2], F);
  }
  m.ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.6, 24), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.9, depthWrite: false }));
  m.ring.rotation.x = -Math.PI / 2; m.ring.position.y = 0.1; m.ring.visible = false; root.add(m.ring);
  return m;
}
// t: seconds; mv: moving; o.panic: a scared postman; o.angry: sent at a rival
function poseHaz(m, t, mv, o = {}) {
  const S = Math.sin, f = o.angry ? 22 : 11;
  if (m.type === 'cat') {
    m.b.position.y = 0.72 + (mv ? Math.abs(S(t * f)) * 0.22 : 0); m.b.rotation.x = mv ? S(t * f) * 0.14 : 0;
    m.limbs.forEach((g, i) => { g.rotation.x = mv ? S(t * f + (i < 2 ? 0 : 2.4)) * 0.9 : 0; }); m.tail.rotation.set(mv ? -0.7 : 0, 0, S(t * 3) * 0.22); m.head.rotation.z = mv ? 0 : S(t * 1.7) * 0.15;
  } else if (m.type === 'mail') {
    const g = o.panic ? 0 : mv ? 1 : 0; m.b.position.y = 1.0 + Math.abs(S(t * f * 0.5)) * 0.09 * g + (o.panic ? Math.abs(S(t * 18)) * 0.12 : 0);
    m.limbs.forEach((l, i) => { l.rotation.x = S(t * f * 0.55 + i * Math.PI) * 0.75 * g; }); m.b.rotation.z = o.panic ? S(t * 26) * 0.07 : 0;
    m.arms.forEach((a, i) => { const s = i ? 1 : -1; if (o.panic || o.angry) a.rotation.set(0, 0, s * (2.6 + S(t * 20 + i) * 0.3)); else a.rotation.set(-S(t * f * 0.55 + i * Math.PI) * 0.7 * g, 0, s * 0.08); });
  } else { m.b.position.y = Math.abs(S(t * 30)) * 0.05; m.b.rotation.z = S(t * 24) * 0.025; m.head.rotation.x = -0.5 + S(t * (o.angry ? 12 : 4)) * 0.12; }
}
function makeHole() {
  const root = group(); root.visible = false;
  const pit = new THREE.Mesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ color: '#2a1712' })); pit.rotation.x = -Math.PI / 2; pit.position.y = 0.13; root.add(pit);
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, k = 0.42 + (i * 7 % 5) * 0.05; part(root, 'ico', i % 2 ? '#8a5636' : '#a56a43', [Math.sin(a) * 1.05, 0.12, Math.cos(a) * 1.05], [k, 0.42, k], [i, i * 2, 0], true); }
  const guest = {}; for (const t of HAZ) { const h = makeHaz(t); h.root.scale.setScalar(0.62); h.root.position.y = -0.75; h.root.visible = false; root.add(h.root); guest[t] = h; }
  return { root, guest };
}
