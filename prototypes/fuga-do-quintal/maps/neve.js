// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The snowy mountain: a ski village on slippery snow. A long straight towards the peak, then a wide slalom back down.
'use strict';
{
  const cone = new THREE.ConeGeometry(0.5, 1, 7, 1, true), trunk = new THREE.CylinderGeometry(0.4, 0.5, 1, 5, 1, true), ball = new THREE.IcosahedronGeometry(0.5, 1);
  const pole = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1, true), dome = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const SNOW = '#f4f9ff', SHADE = '#d5e3f4', WOOD = '#a8683c', DARK = '#7a4a30';
  const PEAK = { x: -52, z: -238, R: 88, H: 96 };

  addMap({
    id: 'neve', name: 'Montanha nevada', line: 'Escorregadia: freie antes da curva',
    points: [[-84, 62], [-86, 20], [-84, -25], [-77, -68], [-56, -104], [-16, -121], [28, -117], [52, -94], [42, -66], [12, -50], [-6, -26],
      [8, 0], [42, 10], [60, 36], [46, 62], [14, 74], [4, 98], [-10, 124], [-38, 136], [-66, 124], [-79, 98]],
    env: { sky: ['#dcecf8', '#5fa3e0'], fog: ['#d6e7f5', 150, 560], hemi: ['#dcebff', '#a9b9d6', 2.0], sun: ['#fff1d8', 2.5] },
    paint: { ground: '#e3edf8', verge: ['#d9e6f4', '#e6eff9'], kerb: '#b4c5de', road: '#7288ac', line: '#dfeaf8', fence: WOOD,
      sign: ['#2f6b62', '#ffe27a'], gate: ['#8a5434', '#fff6df'], slow: '#435680', slick: '#c2e8f8' },
    zones: [
      { kind: 'slick', s: 76, l: 3.4, len: 14, w: 6 }, { kind: 'boost', s: 110, l: -3.6, len: 10, w: 5 },
      { kind: 'slick', s: 176, l: -3.4, len: 14, w: 6 }, { kind: 'slow', s: 226, l: 4.2, len: 12, w: 5.5 },
      { kind: 'boost', s: 346, l: 2.6, len: 9, w: 4.5 }, { kind: 'boost', s: 436, l: -3.4, len: 10, w: 5 },
      { kind: 'slick', s: 568, l: 3.2, len: 13, w: 6 }, { kind: 'slow', s: 688, l: 4.2, len: 13, w: 5.5 },
    ],
    edgeStep: 3.2,
    edge(c, p, side, s, i) { // two warm planks and a post, snow lying on top
      const q = c.at(s + 3.2, side * c.FENCE), x = (p.x + q.x) / 2, z = (p.z + q.z) / 2, h = Math.atan2(q.x - p.x, q.z - p.z), n = Math.hypot(q.x - p.x, q.z - p.z) + 0.06;
      c.up.add('box', DARK, [p.x, 0.65, p.z], [0.3, 1.3, 0.3], [0, p.h, 0]);
      c.up.add('box', i % 2 ? WOOD : '#b87545', [x, 0.42, z], [0.14, 0.42, n], [0, h, 0]);
      c.up.add('box', i % 2 ? '#b87545' : WOOD, [x, 0.98, z], [0.14, 0.36, n], [0, h, 0]);
      c.up.add('box', SNOW, [x, 1.22, z], [0.32, 0.16, n], [0, h, 0]);
    },

    build(c) {
      const { up, flat, glow, r, at, T, vec } = c, TAU = Math.PI * 2, was = [];
      const local = (x, z, h) => (a, y, b) => [x + Math.cos(h) * a + Math.sin(h) * b, y, z - Math.sin(h) * a + Math.cos(h) * b]; // a: right, b: front
      const room = (x, z, k) => c.free(x, z, k) && !was.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + k);
      const inner = (x, z, k) => { // on the inside of a bend, so near that a tall thing would hide the way ahead
        for (let s = 0; s < T.L; s += 4) { const v = T.curvAt(s); if (Math.abs(v) < 0.018) continue; const p = at(s), dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < c.FENCE + 10 + k && (dz * Math.sin(p.h) - dx * Math.cos(p.h)) * v > 0) return true; }
        return false;
      };
      const put = (x, z, k, fn, tall) => { if (!room(x, z, k) || (tall && inner(x, z, k))) return false; was.push([x, z, k]); fn(x, z); return true; };
      const by = (s, l) => { const p = at(s, l); return [p.x, p.z, p.h + (l > 0 ? -1 : 1) * Math.PI / 2]; }; // the heading looks at the road
      const rod = (a, b, w, col, o = up) => { const d = vec().subVectors(b, a), n = d.length(); o.add('box', col, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], [w, w, n], [-Math.asin(d.y / n), Math.atan2(d.x, d.z), 0]); };

      // ---- pieces
      const pine = (x, z, k) => {
        const g = ['#2f6e63', '#3b7f66', '#2c6170', '#4a8a6a'][Math.floor(r() * 4)], a = r() * 3;
        up.add(trunk, '#6b4a3c', [x, 0.8 * k, z], [0.7 * k, 1.6 * k, 0.7 * k]);
        for (let i = 0; i < 3; i++) {
          const w = (4 - i * 1.05) * k, y = (2.3 + i * 1.45) * k;
          up.add(cone, g, [x, y, z], [w, 2.4 * k, w], [0, a + i, 0]); up.add(cone, SNOW, [x, y + 0.52 * k, z], [w * 0.66, 1.5 * k, w * 0.66], [0, a + i, 0]);
        }
      };
      const cabin = (x, z, h, k = 1) => {
        const f = local(x, z, h), w = (8 + r() * 2) * k, d = (7 + r() * 1.5) * k, H = (3.4 + r() * 1.4) * k, wall = ['#a86a40', '#94583a', '#b57a4a'][Math.floor(r() * 3)], door = ['#3f7d6c', '#8a5a9a', '#d9a23c'][Math.floor(r() * 3)];
        up.add('box', wall, f(0, H / 2, 0), [w, H, d], [0, h, 0]);
        for (let y = 0.7 * k; y < H; y += 1.1 * k) up.add('box', DARK, f(0, y, 0), [w + 0.24, 0.24 * k, d + 0.24], [0, h, 0]);
        for (const a of [-1, 1]) for (const b of [-1, 1]) up.add('box', DARK, f(a * w / 2, H / 2, b * d / 2), [0.6 * k, H, 0.6 * k], [0, h, 0]);
        up.add('prism', wall, f(0, H + w * 0.15, 0), [w * 1.04, w * 0.52, d * 1.02], [0, h, 0]);
        for (const a of [-1, 1]) { // a thick quilt of snow on boards
          up.add('box', DARK, f(a * w * 0.31, H + w * 0.2, 0), [w * 0.86, 0.3 * k, d * 1.24], [0, h, -a * 0.68]);
          up.add('box', SNOW, f(a * w * 0.31, H + w * 0.2 + 0.5 * k, 0), [w * 0.88, 0.62 * k, d * 1.28], [0, h, -a * 0.68]);
        }
        up.add('box', SNOW, f(0, H + w * 0.48 + 0.55 * k, 0), [1.3 * k, 0.6 * k, d * 1.28], [0, h, 0]);
        up.add('box', '#8d93a8', f(w * 0.26, H + w * 0.5, -d * 0.2), [1.2 * k, 3 * k, 1.2 * k], [0, h, 0]); up.add('box', SNOW, f(w * 0.26, H + w * 0.5 + 1.6 * k, -d * 0.2), [1.5 * k, 0.35 * k, 1.5 * k], [0, h, 0]);
        up.add('box', door, f(-w * 0.22, 1.2 * k, d / 2 + 0.1), [1.5 * k, 2.4 * k, 0.24], [0, h, 0]); up.add('box', SHADE, f(-w * 0.22, 0.14, d / 2 + 1), [2.6 * k, 0.28, 1.8], [0, h, 0]);
        for (const [a, y, s] of [[w * 0.2, H * 0.52, 1], [0, H + w * 0.2, 0.8]]) {
          up.add('box', '#fff3da', f(a, y, d / 2 + 0.12), [2.1 * k * s, 1.7 * k * s, 0.2], [0, h, 0]); glow.add('box', '#ffd070', f(a, y, d / 2 + 0.2), [1.6 * k * s, 1.2 * k * s, 0.16], [0, h, 0]);
          up.add('box', '#fff3da', f(a, y, d / 2 + 0.3), [0.14, 1.2 * k * s, 0.06], [0, h, 0]);
        }
        for (const a of [-1, 1]) glow.add('box', '#ffcf73', f(a * (w / 2 + 0.06), H * 0.52, 0), [0.14, 1.2 * k, 1.7 * k], [0, h, 0]);
        return f(w * 0.26, H + w * 0.5 + 2.2 * k, -d * 0.2);
      };
      const snowman = (x, z, h, k = 1) => {
        const f = local(x, z, h), col = ['#3f9a7a', '#8a63b8', '#e0a63a'][Math.floor(r() * 3)];
        up.add(ball, SNOW, f(0, 0.95 * k, 0), [2.4 * k, 2.1 * k, 2.4 * k]); up.add(ball, SNOW, f(0, 2.35 * k, 0), [1.75 * k, 1.6 * k, 1.75 * k]); up.add(ball, SNOW, f(0, 3.45 * k, 0), [1.3 * k, 1.25 * k, 1.3 * k]);
        up.add('cyl', col, f(0, 2.95 * k, 0), [1.25 * k, 0.3 * k, 1.25 * k]); up.add('box', col, f(0.35 * k, 2.5 * k, 0.78 * k), [0.3 * k, 0.9 * k, 0.16 * k], [0.15, h, 0]);
        up.add(cone, col, f(0, 4.25 * k, 0), [1.15 * k, 0.9 * k, 1.15 * k], [0, h, 0]); up.add('ico', SNOW, f(0, 4.7 * k, 0), [0.42 * k, 0.42 * k, 0.42 * k]);
        up.add(cone, '#f0913a', f(0, 3.4 * k, 0.85 * k), [0.24 * k, 0.75 * k, 0.24 * k], [Math.PI / 2, h, 0]);
        for (const a of [-1, 1]) { up.add('ico', '#3a3348', f(a * 0.25 * k, 3.65 * k, 0.58 * k), [0.17 * k, 0.17 * k, 0.17 * k]); up.add('box', DARK, f(a * 1.2 * k, 2.6 * k, 0), [1.2 * k, 0.12 * k, 0.12 * k], [0, h, a * 0.5]); }
      };
      const rock = (x, z, k) => { const a = r() * 3; up.add('ico', '#8391ab', [x, 0.5 * k, z], [2.4 * k, 1.9 * k, 2 * k], [0, a, 0.2]); up.add('ico', SNOW, [x, 0.98 * k, z], [2.1 * k, 1.2 * k, 1.75 * k], [0, a, 0.2]); };
      const drift = (x, z, k) => up.add(ball, r() < 0.5 ? SNOW : '#e9f2fc', [x, 0, z], [(4 + r() * 3) * k, (1.4 + r()) * k, (3 + r() * 2) * k], [0, r() * 3, 0]);
      const sledge = (x, z, h, tip) => {
        const f = local(x, z, h), col = ['#3f9a7a', '#d9a23c', '#8a63b8'][Math.floor(r() * 3)];
        for (const a of [-0.4, 0, 0.4]) up.add('box', col, f(a, 0.62, 0), [0.34, 0.12, 2.4], [tip, h, 0]);
        for (const a of [-0.45, 0.45]) { up.add('box', DARK, f(a, 0.2, 0), [0.12, 0.14, 2.8], [tip, h, 0]); up.add('box', DARK, f(a, 0.55, 1.45), [0.12, 0.8, 0.14], [-0.5, h, 0]); for (const b of [-0.8, 0.8]) up.add('box', DARK, f(a, 0.4, b), [0.1, 0.4, 0.1], [0, h, 0]); }
      };
      const igloo = (x, z, h, k = 1) => {
        const f = local(x, z, h); up.add(dome, '#e4effb', [x, 0, z], [3.6 * k, 3.2 * k, 3.6 * k], [0, h, 0]);
        for (const [y, w] of [[0.95, 3.5], [1.9, 2.95]]) up.add('tor', '#a9c0de', [x, y * k, z], [w * 2 * k, w * 2 * k, 1.1 * k], [Math.PI / 2, 0, 0]);
        up.add('cyl', '#cfdff1', f(0, 0.55 * k, 3.7 * k), [2.7 * k, 2.6 * k, 2.7 * k], [Math.PI / 2, h, 0]); up.add('cyl', '#46597f', f(0, 0.5 * k, 5 * k), [1.9 * k, 0.12 * k, 1.9 * k], [Math.PI / 2, h, 0]);
      };
      const flag = (x, z, h, col) => { up.add(pole, '#fdfaf0', [x, 1.7, z], [0.16, 3.4, 0.16]); const f = local(x, z, h); up.add('box', col, f(0.75, 2.75, 0), [1.4, 1.05, 0.08], [0, h, 0]); up.add('box', '#fff6df', f(0.75, 2.75, 0), [1.42, 0.24, 0.1], [0, h, 0]); };

      // ---- mountains: rings of points, white on top and on the ledges, blue rock on the steep faces
      const mount = (X, Z, R, H, n, rock1, rock2) => {
        const rings = [[1, 0], [0.7, 0.16], [0.47, 0.38], [0.27, 0.62], [0.11, 0.86]].map(([q, y], k) => Array.from({ length: n }, (_, i) => { const a = (i + k * 0.5) / n * TAU, j = R * q * (0.88 + r() * 0.24); return vec(X + Math.cos(a) * j, H * (k ? y + (r() - 0.5) * 0.07 : -0.01), Z + Math.sin(a) * j); }));
        const top = vec(X, H, Z);
        const face = (a, b, d, k) => { const e = r(); up.quad(a, b, d, d, k > 2 ? SNOW : e < (k === 0 ? 0.12 : 0.36) ? (e < 0.15 ? rock2 : rock1) : e < 0.66 ? '#e6f0fb' : SNOW); };
        for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = rings[k], B = rings[k + 1]; face(A[i], A[j], B[i], k); face(A[j], B[j], B[i], k); }
        for (let i = 0; i < n; i++) face(rings[4][i], rings[4][(i + 1) % n], top, 4);
      };
      mount(PEAK.x, PEAK.z, PEAK.R, PEAK.H, 15, '#8fa3c4', '#7489b0');
      mount(-128, -222, 58, 52, 11, '#9db0ce', '#8fa3c4'); mount(34, -262, 62, 58, 11, '#9db0ce', '#8fa3c4');
      for (const [a, d, R, H] of [[0.1, 250, 62, 46], [0.55, 270, 74, 60], [1.0, 255, 60, 40], [1.5, 275, 80, 58], [2.05, 260, 62, 44], [2.6, 262, 76, 62], [3.1, 250, 60, 42], [-0.45, 265, 70, 56]]) mount(-14 + Math.cos(a) * d, 6 + Math.sin(a) * d, R, H, 9, '#adbfd9', '#9fb3d1');

      // ---- the chair lift, up the face that looks at the track
      {
        const dx = 0.62, dz = 0.785, P = (d, y, o = 0) => vec(PEAK.x + dx * d + dz * o, y, PEAK.z + dz * d - dx * o), h = Math.atan2(dx, dz);
        const lo = 94, hi = 18, y0 = 8, y1 = 84, Y = d => y0 + (lo - d) / (lo - hi) * (y1 - y0);
        for (const o of [-2.6, 2.6]) rod(P(lo, y0, o), P(hi, y1, o), 0.16, '#4b587a');
        for (const d of [80, 56, 34]) { const y = Y(d), p = P(d, 0); up.add(trunk, '#2f6b62', [p.x, y / 2, p.z], [1.4, y + 0.6, 1.4]); up.add('box', '#ffd15c', [p.x, y + 0.2, p.z], [6.2, 0.6, 0.8], [0, h, 0]); }
        const s = P(lo + 3, 0), f = local(s.x, s.z, h); was.push([s.x, s.z, 9]); // the station below
        for (const a of [-4.2, 4.2]) for (const b of [-2.6, 2.6]) up.add('box', DARK, f(a, 3.4, b), [0.7, 6.8, 0.7], [0, h, 0]);
        up.add('box', '#2f6b62', f(0, 7.2, 0), [10.4, 1.3, 7.4], [0, h, 0]); up.add('box', SNOW, f(0, 8.1, 0), [11, 0.7, 8], [0, h, 0]); up.add('box', '#ffd15c', f(0, 7.2, 3.8), [7, 0.7, 0.2], [0, h, 0]);
        up.add('box', WOOD, f(-2.6, 1.6, -0.6), [3.2, 3.2, 3.4], [0, h, 0]); glow.add('box', '#ffd070', f(-2.6, 2, 1.2), [1.8, 1.2, 0.1], [0, h, 0]); up.add('cyl', '#4b587a', f(0, 6.1, 0), [5.4, 0.4, 5.4]);
        const e = P(hi - 3, 0), g = local(e.x, e.z, h); up.add('box', WOOD, g(0, y1 - 2, 0), [8, 7, 5], [0, h, 0]); up.add('box', SNOW, g(0, y1 + 1.8, 0), [9, 0.8, 6], [0, h, 0]);
        const chairs = Array.from({ length: 8 }, (_, i) => {
          const q = c.group(), col = ['#ffd15c', '#8a63b8', '#3f9a7a', '#ef8fb0'][i % 4]; q.rotation.y = h;
          part(q, 'box', '#4b587a', [0, -1.2, 0], [0.18, 2.4, 0.18], [0, 0, 0], true); part(q, 'box', col, [0, -2.7, 0.3], [2.8, 0.35, 1.3], [0, 0, 0], true); part(q, 'box', col, [0, -2, -0.35], [2.8, 1.2, 0.3], [0, 0, 0], true); return q;
        });
        c.live(t => chairs.forEach((q, i) => { const u = (t / 44 + i / 8) % 1, v = u < 0.5 ? u * 2 : 2 - u * 2, d = lo - 2 + (hi + 4 - lo) * v, p = P(d, Y(d), u < 0.5 ? 2.6 : -2.6); q.position.copy(p); q.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.05; }));
      }

      // ---- the frozen lake in the arm of the slalom, with a fishing hole
      const lake = (X, Z, A, B) => {
        const n = 26, ring = (k, y) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, j = k * (0.93 + 0.07 * Math.sin(i * 1.9)); return vec(X + Math.cos(a) * A * j, y, Z + Math.sin(a) * B * j); });
        for (const [k, y, col] of [[1.08, 0.03, '#c3d5ea'], [1, 0.05, '#8cc4e6'], [0.7, 0.07, '#a5d6f0']]) { const q = ring(k, y), o = vec(X, y, Z); for (let i = 0; i < n; i++) flat.quad(o, q[i], q[(i + 1) % n], q[(i + 1) % n], col); }
        for (let i = 0; i < 7; i++) { const a = r() * TAU, x = X + (r() - 0.5) * A, z = Z + (r() - 0.5) * B, u = Math.cos(a), v = Math.sin(a), m = 1.6 + r() * 2.4; flat.quad(vec(x - u * m, 0.09, z - v * m), vec(x + v * 0.14, 0.09, z - u * 0.14), vec(x + u * m, 0.09, z + v * m), vec(x - v * 0.14, 0.09, z + u * 0.14), '#e9f8ff'); }
        const hole = (k, y, col) => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, o = vec(X - 3, y, Z + 1); flat.quad(o, vec(o.x + Math.cos(a) * k, y, o.z + Math.sin(a) * k), vec(o.x + Math.cos(b) * k, y, o.z + Math.sin(b) * k), o, col); } };
        hole(2.1, 0.093, '#eefaff'); hole(1.5, 0.1, '#2c4f78');
        up.add('cyl', WOOD, [X - 0.4, 0.5, Z + 1.6], [1, 0.9, 1]); rod(vec(X - 0.6, 1, Z + 1.4), vec(X - 2.8, 2.5, Z + 1), 0.1, DARK); up.add('cyl', '#d9a23c', [X - 1, 0.4, Z + 3.4], [0.8, 0.8, 0.8]);
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + r() * 0.2, x = X + Math.cos(a) * A * 1.08, z = Z + Math.sin(a) * B * 1.08; if (c.free(x, z, 2)) (i % 4 ? drift : rock)(x, z, 0.55 + r() * 0.3); }
        was.push([X, Z, Math.max(A, B) + 1]);
      };
      lake(42, -28, 17, 13); lake(-38, 36, 14, 19);

      // ---- the village along the straight, warm smoke over two roofs
      const smoke = [];
      for (const [s, l, k] of [[706, -25, 1], [2, -24, 1.15], [22, -26, 1], [42, -24, 1.1], [63, -25, 1], [84, -24, 1.15], [106, -26, 1], [30, 25, 0.85], [92, 25, 0.9], [160, -27, 1], [262, -26, 1.1], [316, -25, 1.05], [446, -25, 1.1], [470, -26, 1], [556, -25, 1], [600, 25, 0.95], [640, -25, 1.1], [662, -26, 1]]) {
        const [x, z, h] = by(s, l); put(x, z, 5.6, () => { const q = cabin(x, z, h, k); if (s === 42 || s === 316) smoke.push(q); }, l > 0);
      }
      smoke.forEach((q, n) => { const puffs = [0, 1].map(() => { const g = c.group(); part(g, 'ico', '#ffffff', [0, 0, 0], [1.6, 1.4, 1.6], [0.4, 0.5, 0], true).castShadow = false; return g; }); c.live(t => puffs.forEach((g, i) => { const u = (t / 5 + i / 2 + n * 0.3) % 1; g.position.set(q[0] + u * 1.6, q[1] + u * 5.5, q[2] + u); g.scale.setScalar(0.35 + Math.sin(u * Math.PI) * 0.85); })); });

      // ---- the great fir of the village green, dressed in lamps
      put(-42, -34, 8, (x, z) => {
        up.add('taper', '#6b4a3c', [x, 1.5, z], [2.4, 3, 2.4]);
        for (let i = 0; i < 5; i++) {
          const w = 13 - i * 2.4, y = 4.6 + i * 3.5; up.add('cone', i % 2 ? '#2f7464' : '#2a6a5d', [x, y, z], [w, 5.6, w], [0, i, 0]); up.add('cone', SNOW, [x, y + 1.5, z], [w * 0.55, 3.1, w * 0.55], [0, i, 0]);
          for (let j = 0, n = 10 - i; j < n; j++) { const a = (j / n + i * 0.13) * TAU; glow.add('ico', ['#ffd45c', '#ff9ec4', '#9df0c8'][(i + j) % 3], [x + Math.cos(a) * w * 0.46, y - 2.3, z + Math.sin(a) * w * 0.46], [0.8, 0.8, 0.8]); }
        }
        for (const a of [0, 1.05]) glow.add('box', '#ffe27a', [x, 23.4, z], [2.6, 0.7, 0.5], [0, 0.4, a]); glow.add('box', '#ffe27a', [x, 23.4, z], [2.6, 0.7, 0.5], [0, 0.4, 2.1]);
      });

      // ---- friendly company: snowmen, igloos, sledges, all facing the road
      for (const [s, l, k] of [[136, -18.5, 1.3], [146, -20, 0.95], [298, -18.5, 1.3], [392, 18, 0.7], [401, -19, 1.25], [489, -19, 1.35], [500, -20, 1], [622, -19, 1.3], [52, 18.5, 1], [716, 18.5, 0.95]]) { const [x, z, h] = by(s, l); put(x, z, 1.6, () => snowman(x, z, h, k)); }
      for (const [s, l, k] of [[186, 22, 0.8], [372, -23, 1.1], [520, -22, 1.1], [580, 21, 0.85], [124, 22, 0.9]]) { const [x, z, h] = by(s, l); put(x, z, 4.6, () => igloo(x, z, h + 0.3, k)); }
      for (const [s, l] of [[14, 17], [74, 16.5], [150, 16], [238, -16.5], [246, -17], [350, -16], [452, 16], [534, 16.5], [612, 16], [676, -16.5], [690, 17]]) { const [x, z, h] = by(s, l); put(x, z, 1.4, () => sledge(x, z, h + 0.9 + r(), 0)); }

      // ---- slalom flags along the wavy half; a banner opens and closes it
      const FLAG = ['#ffd15c', '#3fae86', '#b07ad6'];
      for (let s = 304, i = 0; s < 606; s += 13, i++) for (const side of [-1, 1]) { const p = at(s, side * (c.FENCE + 1.7)); if (c.free(p.x, p.z, 1.2)) { was.push([p.x, p.z, 0.8]); flag(p.x, p.z, p.h + (side > 0 ? 0 : Math.PI), FLAG[Math.floor(i / 2) % 3]); } }
      for (const s of [292, 612]) { // well above the dogs
        const a = at(s, -13), b = at(s, 13), m = at(s, 0);
        for (const p of [a, b]) { up.add('box', DARK, [p.x, 4.6, p.z], [0.8, 9.2, 0.8], [0, p.h, 0]); up.add(cone, SNOW, [p.x, 9.7, p.z], [1.6, 1.1, 1.6]); }
        up.add('box', '#2f6b62', [m.x, 8.3, m.z], [25.4, 1.5, 0.4], [0, m.h, 0]); up.add('box', SNOW, [m.x, 9.15, m.z], [25.6, 0.3, 0.8], [0, m.h, 0]);
        const f = local(m.x, m.z, m.h); for (let i = -5; i <= 5; i++) up.add('cone4', FLAG[(i + 6) % 3], f(i * 2.2, 8.3, -0.24), [1, 1.1, 0.16], [0, m.h, 0]);
      }

      // ---- lamps along the village straight
      for (let s = -6; s < 130; s += 17) for (const side of [-1, 1]) { const p = at(s + (side > 0 ? 8 : 0), side * (c.FENCE + 1.5)); was.push([p.x, p.z, 0.6]); up.add(pole, '#3d5670', [p.x, 2.2, p.z], [0.26, 4.4, 0.26]); glow.add('ico', '#ffdb85', [p.x, 4.6, p.z], [0.95, 1.1, 0.95]); up.add(cone, SNOW, [p.x, 5.2, p.z], [1.4, 0.6, 1.4]); }

      // ---- the wood: thick to the outside, thin in the middle; drifts and rocks by the fence
      c.along(9, 4.5, 3, 5, (x, z) => { const e = r(); if (e < 0.42) put(x, z, 1.7, () => pine(x, z, 0.85 + r() * 0.4), true) || put(x, z, 1.2, () => drift(x, z, 0.6)); else if (e < 0.62) put(x, z, 1.4, () => rock(x, z, 0.8 + r() * 0.6)); else put(x, z, 1.6, () => drift(x, z, 0.8)); });
      c.scatter(430, 6, 0, (x, z) => { const mid = x > -72 && x < -10 && z > -100 && z < 110; if (mid && r() < 0.55) return; if (Math.hypot(x - PEAK.x, z - PEAK.z) < 78) return; const k = 1 + r() * 0.75; put(x, z, 1.9, () => pine(x, z, k), true); }, 52);
    },
  });
}
