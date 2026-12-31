// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The city centre at night: blocks, right-angle corners, neon, a clock tower in the square and a giant bone on a roof.
'use strict';
addMap({
  id: 'noite', name: 'Centro à noite', line: 'Quarteirões, curvas fechadas e neon',
  points: [[-54, 65], [26, 65], [36, 55], [36, 30], [46, 20], [83, 20], [93, 10], [93, -55], [83, -65], [35, -65], [25, -55],
    [25, -27], [15, -17], [-20, -17], [-30, -27], [-30, -55], [-40, -65], [-88, -65], [-98, -55], [-98, 55], [-88, 65]],
  smooth: 60, edgeStep: 2.6,
  env: { night: true, sky: ['#7a63b8', '#1b1850'], fog: ['#6c59a8', 100, 360], hemi: ['#d3d2ff', '#a08cc4', 2.6], sun: ['#cfd6ff', 1.5] },
  paint: { ground: '#59527f', verge: ['#a48bb0', '#9c84a9'], kerb: '#d6cbe2', road: '#827a9e', line: '#e9e2f5', fence: '#b9b2d4', sign: ['#35256b', '#ffd95e'], gate: ['#5b3f8c', '#fff6df'], slow: '#3f3040', slick: '#b4dcff' },
  zones: [
    { kind: 'boost', s: 22, l: 3.6, len: 10, w: 3.6 }, { kind: 'slick', s: 198, l: 3.4, len: 12, w: 5 }, { kind: 'boost', s: 222, l: -4.2, len: 9, w: 3.4 },
    { kind: 'boost', s: 277, l: 4.2, len: 9, w: 3.4 }, { kind: 'boost', s: 379, l: -4.4, len: 9, w: 3.4 }, { kind: 'slow', s: 467, l: -3.8, len: 10, w: 5 },
    { kind: 'slow', s: 534, l: 3.6, len: 11, w: 6 }, { kind: 'slick', s: 562, l: -3.4, len: 13, w: 5.5 }, { kind: 'boost', s: 586, l: 4.2, len: 10, w: 3.4 }],
  edge(c, p, side, s, i) { // a low street barrier: solid foot, pale rail, small amber reflectors
    const len = 2.6 * (1 - side * c.T.curvAt(s) * c.FENCE) + 0.12, sx = Math.sin(p.h), cz = Math.cos(p.h);
    c.up.add('box', i % 2 ? '#8279ad' : '#9087ba', [p.x, 0.42, p.z], [0.5, 0.84, len], [0, p.h, 0]);
    c.up.add('box', '#ddd6f0', [p.x, 1.08, p.z], [0.26, 0.24, len], [0, p.h, 0]);
    if (i % 2) return;
    c.up.add('box', '#4d4380', [p.x, 0.95, p.z], [0.3, 0.3, 0.3], [0, p.h, 0]);
    const q = c.at(s, side * (c.FENCE - 0.27)), v = (a, y) => c.vec(q.x + sx * a, y, q.z + cz * a);
    c.glow.quad(v(-0.3, 0.45), v(0.3, 0.45), v(0.3, 0.62), v(-0.3, 0.62), '#ffbe55');
  },
  build(c) {
    const { up, flat, glow, r, at, T, vec, HW, FENCE } = c, PI = Math.PI, pick = a => a[Math.floor(r() * a.length)];
    /** A local frame: x to the right of the front, y up, z out of the front. */
    const frame = (x, z, h) => (lx, y, lz) => [x + Math.cos(h) * lx + Math.sin(h) * lz, y, z - Math.sin(h) * lx + Math.cos(h) * lz];
    const face = (f, x0, x1, y0, y1, z, col, b = glow) => b.quad(vec(...f(x0, y0, z)), vec(...f(x1, y0, z)), vec(...f(x1, y1, z)), vec(...f(x0, y1, z)), col);
    const floor = (x0, x1, z0, z1, y, col) => flat.quad(vec(x0, y, z0), vec(x0, y, z1), vec(x1, y, z1), vec(x1, y, z0), col);
    const disc = (x, z, R, y, col, n = 28) => { const q = i => vec(x + Math.cos(i / n * 2 * PI) * R, y, z + Math.sin(i / n * 2 * PI) * R); for (let i = 0; i < n; i += 2) flat.quad(vec(x, y, z), q(i + 2), q(i + 1), q(i), col); };

    // ---- Neon: every sign is a few bent tubes, in a square of -1..1 ----
    const ring = (x, y, a, b = a, n = 9) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * 2 * PI) * a, y + Math.sin(i / n * 2 * PI) * b]);
    const SHAPES = {
      bone: [[[-0.55, 0.2], [0.55, 0.2], [0.6, 0.48], [0.82, 0.5], [0.95, 0.28], [0.84, 0], [0.95, -0.28], [0.82, -0.5], [0.6, -0.48], [0.55, -0.2], [-0.55, -0.2], [-0.6, -0.48], [-0.82, -0.5], [-0.95, -0.28], [-0.84, 0], [-0.95, 0.28], [-0.82, 0.5], [-0.6, 0.48], [-0.55, 0.2]]],
      paw: [ring(0, -0.3, 0.46, 0.38), ring(-0.62, 0.18, 0.17, 0.22, 7), ring(-0.23, 0.55, 0.17, 0.23, 7), ring(0.23, 0.55, 0.17, 0.23, 7), ring(0.62, 0.18, 0.17, 0.22, 7)],
      fish: [[[0.3, 0], [0.9, 0.42], [0.9, -0.42], [0.3, 0], [0, 0.36], [-0.45, 0.4], [-0.9, 0], [-0.45, -0.4], [0, -0.36], [0.3, 0]], ring(-0.5, 0.1, 0.07, 0.07, 5)],
      arrow: [[[0.22, 0.75], [0.22, -0.05], [0.6, -0.05], [0, -0.75], [-0.6, -0.05], [-0.22, -0.05], [-0.22, 0.75], [0.22, 0.75]]], // down, at the door: a sideways one would lie about the next bend
      cup: [[[-0.6, 0.2], [0.4, 0.2], [0.25, -0.7], [-0.45, -0.7], [-0.6, 0.2]], [[0.38, 0.08], [0.78, 0.02], [0.7, -0.38], [0.3, -0.36]], [[-0.35, 0.4], [-0.22, 0.6], [-0.35, 0.8]], [[0.08, 0.4], [0.2, 0.6], [0.08, 0.8]]],
    };
    const tubes = (kind, k, w, fn) => { for (const line of SHAPES[kind]) for (let i = 0; i + 1 < line.length; i++) { // fn gets the four corners of each tube
      const [a, b] = [line[i], line[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy), nx = -dy / m * w, ny = dx / m * w, ex = dx / m * w * 0.6, ey = dy / m * w * 0.6;
      fn([a[0] * k - ex + nx, a[1] * k - ey + ny], [a[0] * k - ex - nx, a[1] * k - ey - ny], [b[0] * k + ex - nx, b[1] * k + ey - ny], [b[0] * k + ex + nx, b[1] * k + ey + ny]);
    } };
    const neon = (f, kind, x, y, z, k, col, w = 0.1) => tubes(kind, k, w, (...q) => glow.quad(...q.map(p => vec(...f(x + p[0], y + p[1], z))), col));
    let blinkers = 0;
    const blink = (f, h, kind, x, y, z, k, col, w = 0.1) => { // a sign of its own, so that it can go on and off
      const P = [], g = c.group(...f(x, y, z)); g.rotation.y = h; tubes(kind, k, w, (a, b, d, e) => { for (const q of [a, b, d, a, d, e]) P.push(q[0], q[1], 0); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.userData.baked = true; g.add(m);
      const on = m.material.color.clone(), off = on.clone().lerp(new THREE.Color('#3a2f6b'), 0.75), o = blinkers++ * 1.7;
      c.live(t => { m.material.color.copy((t * 0.8 + o) % 3 > 2.5 && (t * 5) % 1 < 0.6 ? off : on); });
    };

    // ---- Where things may stand ----
    const taken = [], bends = []; for (let i = 0; i < T.N; i += 3) if (Math.abs(T.curv[i]) > 0.02) bends.push(i);
    const take = (x, z, a, b) => taken.push([x - a, x + a, z - b, z + b]);
    const hits = (x, z, a, b) => taken.some(q => x + a > q[0] && x - a < q[1] && z + b > q[2] && z - b < q[3]);
    const rim = (x, z, a, b) => [[-a, -b], [0, -b], [a, -b], [a, 0], [a, b], [0, b], [-a, b], [-a, 0]].map(q => [x + q[0], z + q[1]]);
    const clear = (x, z, a, b, k) => rim(x, z, a, b).every(q => T.distTo(q[0], q[1]) > FENCE + k);
    const sight = (x, z) => bends.some(i => { const dx = x - T.x[i], dz = z - T.z[i]; return dx * dx + dz * dz < 506 && (-dx * T.tz[i] + dz * T.tx[i]) * T.curv[i] > 0; }); // inside a bend, within 11 m of the fence

    // ---- Pieces ----
    const WALLS = ['#6f66a8', '#8a62a0', '#5a7fa6', '#97688f', '#5f8f98', '#7a74b8', '#a27396'], TRIM = ['#a79fd6', '#c3a5d0', '#9dbcd8', '#cfa9c4', '#a0c8c8', '#b3aee2', '#d6b0c8'];
    const LIT = ['#ffd77a', '#ffe6a8', '#ffc466', '#ffd77a', '#9fe4ff'], TUBE = ['#ff6fb5', '#5ff0e0', '#ffe066', '#8dff9a', '#c79bff'], AWN = ['#e06a9a', '#3fb3a8', '#e6b23f', '#7a68d8', '#5aa862'];
    const KINDS = ['bone', 'paw', 'fish', 'cup', 'arrow'];
    let shops = 0;
    function building(x, z, h, w, d, H, shop, back) {
      const f = frame(x, z, h), n = Math.floor(r() * WALLS.length), rot = [0, h, 0], base = shop ? 4.4 : 1.2;
      up.add('box', WALLS[n], f(0, H / 2, 0), [w, H, d], rot); up.add('box', TRIM[n], f(0, H + 0.2, 0), [w + 0.7, 0.7, d + 0.7], rot);
      up.add('box', '#4a4278', f(0, H + 0.6, 0), [w - 0.8, 0.2, d - 0.8], rot);
      if (shop) up.add('box', TRIM[n], f(0, base, 0), [w + 0.4, 0.35, d + 0.4], rot);
      const wall = (g, W, z0) => { const nx = Math.max(1, Math.floor((W - 1) / 2.9)), ny = Math.floor((H - base - 0.9) / 3.1); // windows: lit or asleep
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const cx = (i - (nx - 1) / 2) * (W - 1) / nx, y = base + 1 + j * 3.1; face(g, cx - 0.75, cx + 0.75, y, y + 1.75, z0, r() < 0.55 ? pick(LIT) : '#39386b'); } };
      wall(f, w, d / 2 + 0.05); wall(frame(x, z, h + PI / 2), d, w / 2 + 0.05); wall(frame(x, z, h - PI / 2), d, w / 2 + 0.05); if (back) wall(frame(x, z, h + PI), w, d / 2 + 0.05);
      const top = r(); // what stands on the roof
      if (top < 0.22 && H < 26) { // a water tower
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) up.add('box', '#4a3f63', f(a * 1.1, H + 1.7, b * 1.1), [0.25, 2.6, 0.25], rot);
        up.add('cyl', '#a9775f', f(0, H + 4.4, 0), [3.5, 3, 3.5], rot); up.add('cyl', '#6d4a58', f(0, H + 4.4, 0), [3.62, 0.3, 3.62], rot); up.add('cone', '#5c4a86', f(0, H + 6.6, 0), [4.1, 1.6, 4.1], rot);
      } else if (top < 0.5) { up.add('box', '#8f88b8', f(w * 0.2, H + 1.2, 0), [2.4, 1.4, 2], rot); up.add('box', '#6d669a', f(-w * 0.22, H + 1, -d * 0.2), [1.6, 1.1, 1.6], rot); } else if (top < 0.65) {
        up.add('box', '#8f88b8', f(0, H + 3, 0), [0.18, 5, 0.18], rot); up.add('box', '#8f88b8', f(0, H + 4.2, 0), [1.8, 0.14, 0.14], rot); glow.add('ico', '#ff8fa8', f(0, H + 5.6, 0), [0.6, 0.6, 0.6]);
      } else if (top < 0.8) up.add('box', TRIM[n], f(0, H + 1.6, 0), [w * 0.6, 2.4, d * 0.6], rot);
      if (!shop) return;
      const k = shops++, a = pick(AWN), z0 = d / 2, m = Math.round(w / 1.15), u = (w - 0.8) / m, col = TUBE[k % 5]; // the shop: window, door, awning, sign
      face(f, -w / 2 + 0.7, w / 2 - 2.6, 0.7, 2.9, z0 + 0.06, pick(['#ffe3a0', '#ffd98a', '#c9f4f0', '#ffd0e0'])); face(f, w / 2 - 2.1, w / 2 - 0.7, 0.15, 2.7, z0 + 0.06, '#ffc76a');
      for (let i = 1; i < 3; i++) up.add('box', '#4a4278', f(-w / 2 + 0.7 + i * (w - 3.3) / 3, 1.8, z0 + 0.1), [0.14, 2.2, 0.14], rot);
      for (let i = 0; i < m; i++) { const x0 = -w / 2 + 0.4 + i * u, q = i % 2 ? '#fff3df' : a; // striped cloth
        up.quad(vec(...f(x0, 3.9, z0)), vec(...f(x0, 3.05, z0 + 1.7)), vec(...f(x0 + u, 3.05, z0 + 1.7)), vec(...f(x0 + u, 3.9, z0)), q); face(f, x0, x0 + u, 2.65, 3.05, z0 + 1.7, q, up); }
      flat.quad(vec(...f(-w / 2 + 0.5, 0.03, z0)), vec(...f(-w / 2 - 0.2, 0.03, z0 + 2.6)), vec(...f(w / 2 + 0.2, 0.03, z0 + 2.6)), vec(...f(w / 2 - 0.5, 0.03, z0)), '#a58fa6'); // light on the pavement
      const y = Math.min(H - 1.4, 6.3), s = 1.65; up.add('box', '#2c2358', f(0, y, z0 + 0.25), [s * 2.3, s * 1.75, 0.3], rot);
      if (k % 6 === 2 && blinkers < 5) blink(f, h, KINDS[k % 5], 0, y, z0 + 0.5, s, col); else neon(f, KINDS[k % 5], 0, y, z0 + 0.46, s, col);
    }
    function car(x, z, h, col) { // parked
      const f = frame(x, z, h), rot = [0, h, 0];
      up.add('box', col, f(0, 0.72, 0), [1.8, 0.75, 4], rot); up.add('box', '#dcd8f0', f(0, 1.35, -0.2), [1.5, 0.62, 2.1], rot); up.add('box', col, f(0, 1.7, -0.2), [1.56, 0.14, 1.9], rot);
      for (const o of [-1.25, 1.25]) up.add('box', '#2f2850', f(0, 0.36, o), [1.9, 0.7, 0.75], rot);
      for (const o of [-0.6, 0.6]) face(f, o - 0.22, o + 0.22, 0.7, 0.92, 2.02, '#fff0b8');
    }
    const planter = (x, z, h, k = 1) => { up.add('box', '#9a8fc0', [x, 0.45, z], [2, 0.9, 2], [0, h, 0]); up.add('box', '#c3bade', [x, 0.92, z], [2.2, 0.16, 2.2], [0, h, 0]); c.Kit.tree(up, r, x, z, k, ['#4aa38c', '#5bb088', '#8f6fc0', '#d083b0']); };
    const bush = (x, z, h, w = 3) => { up.add('box', '#9a8fc0', [x, 0.35, z], [w, 0.7, 1.3], [0, h, 0]); for (let i = -1; i <= 1; i++) { const f = frame(x, z, h); up.add('ico', i ? '#4aa38c' : '#e08ab8', f(i * w * 0.3, 0.95, 0), [w * 0.42, 1.1, 1.3], [i, i * 2, 0]); } };
    function lamp(s, side) {
      const p = at(s, side * (FENCE + 0.75)), h = p.h + side * PI / 2, f = frame(p.x, p.z, h), rot = [0, h, 0]; if (T.distTo(p.x, p.z) < FENCE + 0.6 || hits(p.x, p.z, 0.3, 0.3)) return;
      up.add('box', '#4d4380', f(0, 0.4, 0), [0.6, 0.8, 0.6], rot); up.add('box', '#5d5394', f(0, 3.7, 0), [0.24, 7.4, 0.24], rot); up.add('box', '#5d5394', f(0, 7.3, 1.2), [0.2, 0.2, 2.6], rot); up.add('box', '#4d4380', f(0, 7.2, 2.4), [0.9, 0.3, 1.3], rot);
      glow.add('box', '#fff0b4', f(0, 6.98, 2.4), [0.7, 0.18, 1.1], rot);
      const pool = (a, b, y, R, col) => { for (let i = -6; i < 6; i++) { const q = o => { const u = Math.max(0.03, Math.sqrt(1 - (o / 6) ** 2)) * R; return [side * Math.max(a, 9.6 - u), side * Math.min(b, 9.6 + u)]; }, [m, n] = q(i), [e, g] = q(i + 1), v = (o, l) => { const w = at(s + o * 0.85, l); return vec(w.x, y, w.z); };
        if (Math.abs(n) > Math.abs(m) && Math.abs(g) > Math.abs(e)) flat.quad(v(i, m), v(i, n), v(i + 1, g), v(i + 1, e), col); } };
      pool(HW + 0.9, FENCE - 0.25, 0.032, 5, '#c4aeb4'); pool(2, HW, 0.068, 5, '#8f86a8');
    }

    // ---- The square with the clock tower, the landmark ----
    const CX = -32, CZ = 24, FX = -4, FZ = 24; taken.push([-54, 14, -4, 53]);
    floor(-54, 18, -2, 50, 0.04, '#70679a'); disc(CX, CZ, 13, 0.07, '#8a80b0'); disc(CX, CZ, 9.5, 0.1, '#6d6496'); disc(FX, FZ, 10, 0.07, '#8a80b0');
    up.add('box', '#8f7fb8', [CX, 1, CZ], [12, 2, 12]); up.add('box', '#7d6cb0', [CX, 12, CZ], [8, 22, 8]); up.add('box', '#b8a6da', [CX, 9, CZ], [8.8, 0.7, 8.8]); up.add('box', '#b8a6da', [CX, 21.6, CZ], [9.6, 1, 9.6]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { up.add('box', '#9a89c8', [CX + a * 4, 12, CZ + b * 4], [1.3, 21, 1.3]); up.add('cone4', '#4f9aa8', [CX + a * 5, 33.6, CZ + b * 5], [2.2, 3.4, 2.2], [0, PI / 4, 0]); }
    up.add('box', '#8877bd', [CX, 27, CZ], [10.4, 10, 10.4]); up.add('box', '#c9b8e6', [CX, 32, CZ], [11.8, 0.9, 11.8]); up.add('cone4', '#4f9aa8', [CX, 37.6, CZ], [14.4, 10.5, 14.4], [0, PI / 4, 0]); glow.add('ico', '#ffe58a', [CX, 43.6, CZ], [2, 2.6, 2]);
    for (let q = 0; q < 4; q++) {
      const f = frame(CX, CZ, q * PI / 2), dial = (R, z, col) => { const e = ring(0, 27, R, R, 20); for (let i = 0; i < 20; i += 2) glow.quad(vec(...f(0, 27, z)), ...[e[i], e[i + 1], e[i + 2]].map(p => vec(...f(p[0], p[1], z))), col); };
      dial(4.5, 5.25, '#ff9d5c'); dial(4, 5.32, '#fff2c4');
      for (let i = 0; i < 12; i++) { const a = i * PI / 6, x = Math.sin(a) * 3.4, y = 27 + Math.cos(a) * 3.4, k = i % 3 ? 0.16 : 0.32; face(f, x - k, x + k, y - k, y + k, 5.4, '#4a3578'); }
      for (const [a, len, w] of [[-1.05, 2.1, 0.26], [1.05, 3, 0.18]]) { const s = Math.sin(a), k = Math.cos(a); glow.quad(...[[-w, -0.4], [w, -0.4], [w, len], [-w, len]].map(p => vec(...f(p[0] * k + p[1] * s, 27 - p[0] * s + p[1] * k, 5.45))), '#3a2868'); }
      for (const y of [5, 11, 15.5]) face(f, -0.8, 0.8, y, y + 2.6, 4.06, '#ffd77a');
    }
    for (const [R, y, H, col] of [[9.4, 0.4, 0.8, '#a79bcc'], [3.4, 1.3, 2.6, '#a79bcc'], [4.8, 2.6, 0.5, '#c3bade'], [1.2, 3.6, 2, '#a79bcc']]) up.add('cyl', col, [FX, y, FZ], [R, H, R]); // the fountain
    glow.add('cyl', '#6fd6ee', [FX, 0.78, FZ], [8.5, 0.12, 8.5]); glow.add('cyl', '#9beaf7', [FX, 2.86, FZ], [4.2, 0.08, 4.2]); glow.add('cone', '#c4f6ff', [FX, 5.2, FZ], [0.9, 1.8, 0.9]);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; glow.add('box', '#b4f1fb', [FX + Math.sin(a) * 2.6, 1.9, FZ + Math.cos(a) * 2.6], [0.16, 2, 0.16], [-0.35, a, 0]); }
    for (const [x, z] of [[-48, 8], [-48, 42], [-18, 6], [-18, 42], [9, 10], [9, 40]]) planter(x, z, 0, 1.1);
    for (const x of [-40, -25, -10, 4]) for (const z of [2, 47]) bush(x, z, 0, 3.4);

    // ---- The giant bone on the roof at the end of the start straight ----
    { const h = -PI / 2, x = 62, z = 65, f = frame(x, z, h), rot = [0, h, 0]; take(x, z, 9.5, 9.5); building(x, z, h, 18, 16, 13, true, true);
      for (const o of [-5, 0, 5]) up.add('box', '#4a4278', f(o, 16, 4), [0.4, 6, 0.4], rot);
      up.add('box', '#3a2c70', f(0, 20, 4.1), [15.6, 7.6, 0.5], rot); glow.add('box', '#fff1d6', f(0, 20, 4.9), [9, 2.3, 0.8], rot);
      for (const a of [-1, 1]) for (const b of [-1, 1]) glow.add('ico', '#fff1d6', f(a * 5, 20 + b * 1.25, 4.9), [3.1, 2.9, 1.4], rot);
      const edge = [[-7.6, 16.4], [7.6, 16.4], [7.6, 23.6], [-7.6, 23.6], [-7.6, 16.4]]; for (let i = 0; i < 4; i++) { const [a, b] = [edge[i], edge[i + 1]]; glow.add('box', '#ff7fc0', f((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 4.5), [Math.abs(a[0] - b[0]) + 0.35, Math.abs(a[1] - b[1]) + 0.35, 0.3], rot); } }

    // ---- The tram avenue in the west, the traffic street in the south: neither touches the race ----
    const TX = -119, SZ = -88; taken.push([-126, -112, -80, 160], [-108, 134, -94, -81]); take(-117, SZ, 10, 8); take(143, SZ, 10, 8); taken.push([-19, 14, -82, -28]);
    floor(-125, -113, -80, 170, 0.03, '#4e4775'); for (const o of [-1.1, 1.1]) floor(TX + o - 0.12, TX + o + 0.12, -80, 170, 0.05, '#b3abd6');
    floor(-108, 134, SZ - 5, SZ + 5, 0.03, '#4e4775'); for (let x = -104; x < 132; x += 7) floor(x, x + 3, SZ - 0.12, SZ + 0.12, 0.05, '#cfc8e8');
    for (const [x, q] of [[-117, 1], [143, -1]]) { up.add('box', '#7a6aa8', [x, 6, SZ], [18, 12, 15]); up.add('box', '#b8a6da', [x, 12.2, SZ], [19, 0.8, 16]); const f = frame(x, SZ, q * PI / 2); face(f, -5, 5, 0.05, 5, 9.05, '#1d1840'); face(f, -5.4, 5.4, 5, 5.5, 9.08, '#5ff0e0'); neon(f, 'paw', 0, 8.5, 9.1, 2, '#ffe066', 0.12); } // garages: cars come out of one and go into the other
    { const g = c.group(TX, 0, 0), P = (...a) => part(g, ...a, [0, 0, 0], true), shine = new THREE.MeshBasicMaterial({ color: '#ffe6a0' }); // the tram
      P('box', '#3fb3a8', [0, 1.5, 0], [2.7, 1.7, 14]); P('box', '#fff0d8', [0, 3.4, 0], [2.6, 0.7, 14]); P('box', '#2f2850', [0, 0.45, 0], [2.2, 0.6, 12]); P('box', '#8f88b8', [0, 4.1, 0], [1.4, 0.7, 6]);
      const w = new THREE.Mesh(GEO.box, shine); w.position.set(0, 2.7, 0); w.scale.set(2.62, 1, 13.4); g.add(w); for (const z of [-3.5, 0, 3.5]) P('box', '#fff0d8', [0, 2.7, z], [2.72, 1.05, 0.5]);
      c.live(t => { g.position.z = 20 + 78 * Math.sin(t * 0.13); });
      ['#e6b23f', '#5fc0b0', '#e8dff5'].forEach((col, i) => { const q = -1 + 2 * (i % 2), a = c.group(0, 0, SZ + q * 2.4), A = (...b) => part(a, ...b, [0, 0, 0], true); a.rotation.y = -q * PI / 2 + PI; // cars
        A('box', col, [0, 0.8, 0], [1.9, 0.9, 4.2]); A('box', '#dcd8f0', [0, 1.55, -0.2], [1.6, 0.75, 2.2]); A('box', '#2f2850', [0, 0.35, 0], [1.95, 0.6, 3.2]);
        const m = new THREE.Mesh(GEO.box, shine); m.position.set(0, 0.85, 2.12); m.scale.set(1.5, 0.26, 0.1); a.add(m); c.live(t => { const u = (t * (9 + i) + i * 97) % 246; a.position.x = q > 0 ? -111 + u : 137 - u; }); }); }

    // ---- The little park in the crook of the south side, open to the street ----
    floor(-15, 10, -80, -32, 0.04, '#5f8f8c'); floor(-4, -1, -80, -32, 0.08, '#a399c4');
    for (const [x, z] of [[-10, -40], [5, -46], [-11, -54], [5, -60], [-10, -68], [6, -74]]) planter(x, z, 0, 1.15);
    for (const z of [-47, -61]) for (const x of [-6.5, 1.5]) { up.add('box', '#c08a70', [x, 0.6, z], [0.9, 0.2, 3]); up.add('box', '#c08a70', [x + Math.sign(x + 2.5) * 0.45, 1.1, z], [0.2, 0.8, 3]); }

    // ---- The bus stop on the start straight ----
    { const p = at(44, FENCE + 3.6), h = p.h + PI / 2, f = frame(p.x, p.z, h), rot = [0, h, 0]; take(p.x, p.z, 5, 2);
      up.add('box', '#3fb3a8', f(0, 3.1, 0.2), [8, 0.3, 3], rot); for (const o of [-3.7, 3.7]) up.add('box', '#5d5394', f(o, 1.5, -0.9), [0.2, 3, 0.2], rot); up.add('box', '#a9c9e6', f(-0.8, 1.7, -1), [5.6, 2.2, 0.1], rot); up.add('box', '#c08a70', f(-0.8, 0.65, -0.4), [4.6, 0.2, 0.9], rot);
      face(f, 2.3, 3.6, 0.5, 2.8, -0.8, '#ffb3d6'); neon(f, 'paw', 2.95, 1.7, -0.7, 0.55, '#6a3a9a', 0.05); glow.add('box', '#d8fff8', f(0, 2.9, 0.2), [7, 0.1, 0.4], rot); }

    const MARKETS = [[-64, -37], [59, -37]]; for (const [x, z] of MARKETS) take(x, z, 10.5, 10.5);

    // ---- City blocks: shops shoulder to shoulder along the pavement, taller houses behind ----
    const row = (gap, wide, tall, shop, step = 2) => { for (const side of [1, -1]) for (let s = 0; s < T.L; s += step) {
      const o = at(s, 0), n = Math.round(o.h / (PI / 2)), bend = Math.abs(T.wrapA(o.h - n * PI / 2)); if (bend > 0.22) continue;
      const w = wide[0] + r() * wide[1], d = 9 + r() * 3, H = tall[0] + r() * tall[1], p = at(s, side * (FENCE + gap + d / 2)), h = n * PI / 2 + side * PI / 2, turn = n % 2 !== 0, a = (turn ? d : w) / 2, b = (turn ? w : d) / 2;
      if (hits(p.x, p.z, a + 0.15, b + 0.15) || !clear(p.x, p.z, a, b, Math.min(gap, 5) - 0.3) || rim(p.x, p.z, a, b).some(q => sight(q[0], q[1]))) continue;
      take(p.x, p.z, a, b); building(p.x, p.z, h, w, d, side < 0 ? Math.min(H, 13) : H, shop, side < 0); } };
    row(4.6, [9, 4.5], [7.5, 11], true); row(9, [9, 4], [9, 10], true); row(18, [10, 5], [14, 14], false, 5); row(32, [11, 6], [20, 16], false, 9);

    // ---- Night market in the two southern crooks: low stalls, so the bend stays in sight ----
    for (const [X, Z] of MARKETS) { disc(X, Z, 13, 0.04, '#8a80b0'); disc(X, Z, 10.5, 0.08, '#70679a');
      for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + 0.3, x = X + Math.sin(a) * 7.6, z = Z + Math.cos(a) * 7.6, f = frame(x, z, a), rot = [0, a, 0], col = AWN[i];
        up.add('box', '#c08a70', f(0, 0.5, 0), [3, 1, 1.6], rot); glow.add('box', '#ffe3a0', f(0, 1.06, 0), [2.8, 0.1, 1.4], rot); for (const o of [-1.4, 1.4]) up.add('box', '#fff6df', f(o, 1.3, -0.7), [0.12, 2.6, 0.12], rot);
        for (let j = 0; j < 6; j++) { const x0 = -1.8 + j * 0.6, q = j % 2 ? '#fff3df' : col; for (const [z0, z1] of [[-1.3, 0], [1.3, 0]]) up.quad(vec(...f(x0, 2.2, z0)), vec(...f(x0 + 0.6, 2.2, z0)), vec(...f(x0 + 0.6, 2.85, z1)), vec(...f(x0, 2.85, z1)), q); } }
      up.add('box', '#5d5394', [X, 2.4, Z], [0.24, 4.8, 0.24]); glow.add('ico', '#fff0b4', [X, 5.1, Z], [1.3, 1.3, 1.3]);
      for (let i = 0; i < 5; i++) for (let j = 1; j < 6; j++) { const a = (i + 0.5) / 5 * 2 * PI + 0.3, q = j / 5, y = 4.7 - q * 1.7 - Math.sin(q * PI) * 0.6; glow.add('ico', TUBE[(i + j) % 5], [X + Math.sin(a) * 9 * q, y, Z + Math.cos(a) * 9 * q], [0.34, 0.34, 0.34]); } }

    // ---- The pavement ----
    for (let s = 4, i = 0; s < T.L - 4; s += 19, i++) lamp(s, i % 2 ? 1 : -1);
    const PAINTS = ['#e6b23f', '#5fc0b0', '#e8dff5', '#b98ad6', '#8cc46a'];
    for (let s = 12, i = 0; s < T.L; s += 7.3, i++) for (const side of [1, -1]) {
      const p = at(s, side * (FENCE + 2.5)); if (hits(p.x, p.z, 1.3, 1.3) || T.distTo(p.x, p.z) < FENCE + 2.2) continue;
      if (Math.abs(T.curvAt(s)) < 0.006 && r() < 0.5) { if (T.distTo(at(s, side * (FENCE + 3.4)).x, at(s, side * (FENCE + 3.4)).z) > FENCE + 3) car(p.x, p.z, p.h + (r() < 0.5 ? PI : 0), pick(PAINTS)); }
      else if (sight(p.x, p.z) || r() < 0.4) bush(p.x, p.z, p.h + PI / 2); else planter(p.x, p.z, p.h, 0.85 + r() * 0.3);
    }
    c.scatter(140, 4, 9, (x, z) => { if (!hits(x, z, 2, 2) && !sight(x, z)) planter(x, z, 0, 0.9 + r() * 0.5); }, 20);
    for (const [s, l] of [[531, 9.9], [535, 9.9], [539, 9.9], [543, 9.9], [547, 9.9], [466, -9.9], [470, -9.9], [474, -9.9], [478, -9.9]]) { const p = at(s, l); up.add('box', '#5d5394', [p.x, 0.16, p.z], [0.8, 0.16, 0.8], [0, p.h, 0]); up.add('cone', '#f2c230', [p.x, 0.75, p.z], [0.62, 1.15, 0.62]); up.add('cyl', '#fff6df', [p.x, 0.78, p.z], [0.4, 0.2, 0.4]); } // cones by the roadworks

    // ---- The sky and the far city: past the fog, so drawn without it ----
    const P = [], C = [], tri = (a, b, d, col) => { const k = new THREE.Color(col); for (const q of [a, b, d]) { P.push(...q); C.push(k.r, k.g, k.b); } };
    const far = (az, R, x, y, col, pts) => { const o = pts.map(q => [Math.sin(az) * R + Math.cos(az) * (x + q[0]), y + q[1], Math.cos(az) * R - Math.sin(az) * (x + q[0])]); for (let i = 1; i + 1 < o.length; i++) tri(o[0], o[i], o[i + 1], col); };
    const sq = (a, b) => [[-a, 0], [a, 0], [a, b], [-a, b]];
    for (const az of [-0.2]) { far(az, 760, 0, 158, '#8d7fd0', ring(0, 0, 43, 43, 24)); far(az, 755, 0, 158, '#fff3cf', ring(0, 0, 35, 35, 24)); for (const [x, y, k] of [[-13, 10, 9], [12, -8, 7], [6, 19, 5], [-9, -17, 5]]) far(az, 750, x, 158 + y, '#eadbb4', ring(0, 0, k, k, 10)); }
    for (let i = 0; i < 90; i++) { const k = 1 + r() * 1.5; far(r() * 2 * PI, 780, 0, 95 + r() * 340, pick(['#fff6d8', '#d8e2ff', '#ffe0f0']), [[-k, 0], [0, -k], [k, 0], [0, k]]); }
    for (const [R, n, col, lo, hi] of [[520, 58, '#5f4f9c', 28, 38], [440, 52, '#4d4088', 14, 30]]) for (let i = 0; i < n; i++) { const az = (i + r() * 0.5) / n * 2 * PI, H = lo + r() * hi, w = 16 + r() * 16; far(az, R, 0, 0, col, sq(w, H)); for (let j = 0; j < 9; j++) if (R < 500) far(az, R - 4, (r() - 0.5) * w * 1.6, 8 + r() * (H - 12), '#e8b878', sq(1, 2.4)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); m.userData.baked = true; c.group().add(m);
  },
});
