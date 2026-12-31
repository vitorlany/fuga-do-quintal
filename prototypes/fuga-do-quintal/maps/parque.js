// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The funfair: a long straight, a big ring round the ferris wheel, then a zigzag full of boost arrows under the roller coaster.
'use strict';
addMap({
  id: 'parque', name: 'Parque de diversões', line: 'Cheia de setas de impulso e zigue-zagues',
  points: [[-70, 36], [-30, 36], [10, 36], [50, 37], [88, 36], [123, 21], [138, -14], [123, -49], [88, -64], [53, -52], [34, -26],
    [12, -6], [-14, -14], [-34, -44], [-61, -46], [-78, -14], [-104, -8], [-120, -32], [-143, -32], [-154, -6], [-138, 24], [-104, 36]],
  zones: [
    { kind: 'boost', s: 34, l: -3.4, len: 12, w: 4.5 },
    { kind: 'boost', s: 92, l: 3.4, len: 12, w: 4.5 },
    { kind: 'slick', s: 148, l: 4.2, len: 11, w: 5 },    // spilled soda
    { kind: 'boost', s: 198, l: -3.6, len: 10, w: 4.5 },
    { kind: 'slow', s: 246, l: -4.4, len: 11, w: 5 },    // sawdust on the short way round the ring
    { kind: 'boost', s: 296, l: 3.4, len: 10, w: 4.5 },
    { kind: 'boost', s: 450, l: 3.6, len: 9, w: 4.5 },
    { kind: 'boost', s: 514, l: -3.4, len: 9, w: 4.5 },
    { kind: 'slow', s: 662, l: 4, len: 10, w: 5 },
  ],
  env: { sky: ['#ffc6cf', '#a08fe6'], fog: ['#fcc3d0', 130, 380], hemi: ['#f3e2ff', '#d3b0c4', 2.3], sun: ['#ffd2b8', 2.6] },
  paint: { ground: '#9ccb8a', verge: ['#b4dba0', '#a7d294'], kerb: '#f1dde6', road: '#84b0b0', line: '#f7f1df', fence: '#fff2d8', sign: ['#6a4796', '#ffe27a'], gate: ['#6a4796', '#fff6df'], slow: '#6b4527', slick: '#ffdff0' },
  edgeStep: 2.2,
  edge(c, p, side, s, i) { // low boards with round tops, pink and cream by turns
    if (!c.board) { // only the faces that show: front, back and the round top
      const o = [[1.12, 0], ...[0, 1, 2, 3, 4].map(k => [1.12 * Math.cos(k * Math.PI / 4), 0.85 + 0.45 * Math.sin(k * Math.PI / 4)]), [-1.12, 0]], v = [];
      for (let k = 1; k < 6; k++) for (const [z, i, j] of [[0.1, k, k + 1], [-0.1, k + 1, k]]) v.push(...o[0], z, ...o[i], z, ...o[j], z);
      for (let k = 1; k < 5; k++) { const [a, b] = [o[k], o[k + 1]]; v.push(...a, 0.1, ...a, -0.1, ...b, -0.1, ...a, 0.1, ...b, -0.1, ...b, 0.1); }
      c.board = new THREE.BufferGeometry(); c.board.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    }
    const k = Math.max(0.35, 1 - c.T.curvAt(s) * side * c.FENCE); // wider outside a bend, so the wall has no gaps
    c.up.add(c.board, i % 2 ? '#f2a3c3' : '#fff2d8', [p.x, 0, p.z], [k * 1.03, 1, 1], [0, p.h + side * Math.PI / 2, 0]);
  },
  build(c) {
    const { up, flat, glow, r, T, at, vec, FENCE } = c, PI = Math.PI, S = Math.sin, C = Math.cos;
    const PINK = '#ee86b1', CREAM = '#fff2d8', LILAC = '#a78be0', MINT = '#7fd3b6', BUTTER = '#ffd56e', PLUM = '#6a4796', BULB = '#fff0b0', GAY = [PINK, BUTTER, MINT, LILAC];
    const pick = a => a[Math.floor(r() * a.length)], ball = new THREE.IcosahedronGeometry(0.5, 1), bulb = new THREE.OctahedronGeometry(0.5), trunk = new THREE.CylinderGeometry(0.32, 0.5, 1, 5, 1, true);

    // ---- helpers
    const local = (B, x, z, h) => (geo, col, p, size, rot = [0, 0, 0]) => B.add(geo, col, [x + C(h) * p[0] + S(h) * p[2], p[1], z - S(h) * p[0] + C(h) * p[2]], size, [rot[0], h + rot[1], rot[2]]);
    const beam = (B, a, b, w, col) => { const d = vec().subVectors(b, a), n = d.length(); B.add('box', col, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], [w, w, n], [-Math.asin(d.y / n), Math.atan2(d.x, d.z), 0]); };
    const drum = (B, x, z, y0, r0, y1, r1, n, cols) => { // a striped wall or roof, without lids
      const q = (i, R, y) => vec(x + S(i / n * PI * 2) * R, y, z + C(i / n * PI * 2) * R);
      for (let i = 0; i < n; i++) B.quad(q(i, r0, y0), q(i + 1, r0, y0), q(i + 1, r1, y1), q(i, r1, y1), cols[i % cols.length]);
    };
    const disc = (B, x, z, R, y, col, n = 28) => { const o = vec(x, y, z), q = i => vec(x + S(i / n * PI * 2) * R, y, z + C(i / n * PI * 2) * R); for (let i = 0; i < n; i++) B.quad(o, q(i), q(i + 1), o, col); };
    const single = () => { const b = new Bake(), q = b.at(0, 0); b.at = () => q; return b; };
    const mover = (p, fill) => { // baked in world coordinates, hung on a group that turns about p
      const g = c.group(p.x, p.y, p.z), a = single(), b = single(), na = a.at(), nb = b.at(); fill(a, b);
      for (const [B, q, cast, m] of [[a, na, true, VERT], [b, nb, false, GLOW]]) if (q.p.length) { const o = B.meshes(cast, m)[0]; o.matrix.makeTranslation(-p.x, -p.y, -p.z); g.add(o); }
      return g;
    };
    const taken = []; // [x, z, radius]: nothing is built twice on one spot
    const clear = (x, z, R) => T.distTo(x, z) > FENCE + R && !taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + R);
    const claim = (x, z, R) => taken.push([x, z, R]);
    const put = (s, l, R, fn) => { const p = at(s, l); if (!clear(p.x, p.z, R)) return false; claim(p.x, p.z, R); fn(p.x, p.z, p.h + Math.sign(l) * PI / 2); return true; }; // fn's heading faces the road

    // ---- the ferris wheel, in the middle of the ring
    {
      const W = vec(87, 26, -14), R = 21, h = Math.atan2(-155, 56), n = vec(S(h), 0, C(h)), e = vec(C(h), 0, -S(h));
      const pt = (a, d, o) => vec(W.x + e.x * C(a) * d + n.x * o, W.y + S(a) * d, W.z + e.z * C(a) * d + n.z * o);
      const rim = new THREE.TorusGeometry(R, 0.42, 4, 32), rim2 = new THREE.TorusGeometry(R * 0.55, 0.25, 4, 24);
      const wheel = mover(W, (B, G) => {
        for (const o of [-2.1, 2.1]) {
          const q = pt(0, 0, o); B.add(rim, PINK, [q.x, q.y, q.z], [1, 1, 1], [0, h, 0]); B.add(rim2, CREAM, [q.x, q.y, q.z], [1, 1, 1], [0, h, 0]);
          for (let i = 0; i < 8; i++) { const a = i * PI / 4, m = pt(a, R / 2, o); B.add('box', i % 2 ? CREAM : BUTTER, [m.x, m.y, m.z], [R, 0.45, 0.3], [0, h, a]); }
          for (let i = 0; i < 24; i++) { const m = pt((i + 0.5) * PI / 12, R, o * 1.24); G.add(bulb, i % 2 ? BULB : '#ffd0e4', [m.x, m.y, m.z], [0.75, 0.75, 0.75]); }
        }
        for (let i = 0; i < 8; i++) beam(B, pt(i * PI / 4, R, -2.1), pt(i * PI / 4, R, 2.1), 0.3, PLUM);
        B.add('cyl', PLUM, [W.x, W.y, W.z], [4, 6, 4], [PI / 2, h, 0]);
        for (const o of [-3.1, 3.1]) { const m = pt(0, 0, o); G.add(bulb, BULB, [m.x, m.y, m.z], [2.4, 2.4, 1]); }
      });
      const cabins = Array.from({ length: 8 }, (_, i) => mover(W, B => {
        const col = [PINK, BUTTER, MINT, LILAC][i % 4];
        drum(B, W.x, W.z, W.y - 3.5, 1.15, W.y - 2.1, 1.6, 8, [col]); disc(B, W.x, W.z, 1.15, W.y - 3.5, col, 8); disc(B, W.x, W.z, 1.5, W.y - 2.5, PLUM, 8);
        drum(B, W.x, W.z, W.y - 0.5, 1.9, W.y + 0.5, 0.01, 8, [col, CREAM]);
        for (const q of [-1.3, 1.3]) B.add('box', CREAM, [W.x + e.x * q, W.y - 1.3, W.z + e.z * q], [0.16, 1.8, 0.16]);
      }));
      c.live(t => {
        const a = t * 0.13; wheel.quaternion.setFromAxisAngle(n, a);
        cabins.forEach((g, i) => { const b = a + i * PI / 4; g.position.set(W.x + e.x * C(b) * R, W.y + S(b) * R, W.z + e.z * C(b) * R); g.rotation.y = 0; });
      });
      for (const o of [-3.6, 3.6]) for (const q of [-12, 12]) beam(up, vec(W.x + n.x * o * 1.5 + e.x * q, 0, W.z + n.z * o * 1.5 + e.z * q), pt(0, 0, o), 1.1, LILAC);
      disc(flat, W.x, W.z, 21, 0.03, '#e9d6cf', 36); disc(flat, W.x, W.z, 17, 0.045, '#f3e4d8', 36);
      const u = local(up, W.x, W.z, h); u('box', PLUM, [0, 0.4, 0], [14, 0.8, 8]); u('box', PINK, [0, 0.95, 0], [12, 0.3, 6.6]);
      claim(W.x, W.z, 17);
    }

    // ---- the roller coaster, along the back of the zigzag
    {
      const K = new THREE.CatmullRomCurve3([[30, 5, -100], [2, 9, -84], [-24, 23, -88], [-44, 8, -100], [-66, 17, -98], [-88, 6, -88], [-112, 14, -80], [-140, 20, -92], [-138, 12, -120], [-104, 5, -128], [-72, 21, -132], [-40, 7, -130], [-10, 15, -134], [22, 8, -126]].map(p => vec(...p)), true, 'centripetal');
      const N = 150, P = K.getSpacedPoints(N).slice(0, N), side = (i, l, y) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N], m = Math.hypot(b.x - a.x, b.z - a.z), p = P[i % N]; return vec(p.x - (b.z - a.z) / m * l, p.y + y, p.z + (b.x - a.x) / m * l); };
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        for (const l of [-1, 1]) { up.quad(side(i, l - 0.22, 0), side(j, l - 0.22, 0), side(j, l + 0.22, 0), side(i, l + 0.22, 0), PINK); up.quad(side(i, l, 0.1), side(j, l, 0.1), side(j, l, -0.45), side(i, l, -0.45), PINK); }
        beam(up, side(i, -1.1, -0.35), side(i, 1.1, -0.35), 0.3, CREAM);
        if (i % 4 === 0) { const a = side(i, -0.9, -0.4), b = side(i, 0.9, -0.4), o = side(i, -2.4, 0), q = side(i, 2.4, 0); o.y = q.y = 0; beam(up, o, a, 0.42, CREAM); beam(up, q, b, 0.42, CREAM); claim(P[i].x, P[i].z, 4); }
      }
      const cum = [0]; for (let i = 0; i < N; i++) cum.push(cum[i] + P[i].distanceTo(P[(i + 1) % N]) / (4 + Math.sqrt(12 * (24.5 - P[i].y)))); // fast below, slow on top
      const o = P[0], train = mover(o, B => {
        for (let k = -1; k <= 1; k++) { const z = o.z + k * 2.7, col = [MINT, BUTTER, LILAC][k + 1]; B.add('box', col, [o.x, o.y + 0.75, z], [1.9, 1.1, 2.3]); B.add('box', PLUM, [o.x, o.y + 1.35, z], [1.4, 0.2, 1.7]); B.add('box', col, [o.x, o.y + 1.7, z - 0.95], [1.9, 1, 0.35]); for (const q of [-0.4, 0.4]) B.add('ico', CREAM, [o.x + q, o.y + 1.8, z], [0.65, 0.75, 0.65]); }
      });
      train.rotation.order = 'YXZ';
      c.live(t => {
        const w = t % cum[N]; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (cum[m] <= w) a = m; else b = m; }
        const f = (w - cum[a]) / (cum[a + 1] - cum[a]), p = P[a], q = P[(a + 1) % N], v = P[(a + 2) % N], u = P[(a + N - 1) % N];
        const dx = (q.x - u.x) * (1 - f) + (v.x - p.x) * f, dy = (q.y - u.y) * (1 - f) + (v.y - p.y) * f, dz = (q.z - u.z) * (1 - f) + (v.z - p.z) * f;
        train.position.lerpVectors(p, q, f); train.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
      });
    }

    // ---- the carousel, beside the first straight
    put(84, 24, 8.5, (x, z) => {
      drum(up, x, z, 0, 8, 0.6, 7.6, 20, [PLUM]); disc(up, x, z, 7.6, 0.6, '#d9b7e6', 20);
      const g = mover(vec(x, 0, z), (B, G) => {
        drum(B, x, z, 0.65, 1.5, 6, 1.5, 10, [CREAM, PINK]); drum(B, x, z, 6.9, 7.2, 10, 0.05, 20, [PINK, CREAM]); drum(B, x, z, 5.9, 7.4, 7, 7.2, 20, [BUTTER, LILAC]);
        B.add('ico', BUTTER, [x, 10.5, z], [1.3, 1.3, 1.3]);
        for (let i = 0; i < 20; i++) { const a = i * PI / 10; G.add(bulb, BULB, [x + S(a) * 7.5, 5.8, z + C(a) * 7.5], [0.42, 0.42, 0.42]); }
        for (let i = 0; i < 8; i++) { // small dogs to ride on
          const a = i * PI / 4, u = local(B, x + S(a) * 5.4, z + C(a) * 5.4, a + PI / 2), col = [CREAM, '#e7c39a', '#c9b2ea', '#f6bfd4'][i % 4], y = 1.9 + (i % 2) * 0.7;
          u('box', BUTTER, [0, 3.3, 0], [0.14, 5.4, 0.14]); u('box', col, [0, y, 0], [0.8, 0.8, 1.9]); u('box', col, [0, y + 0.75, 1], [0.7, 0.75, 0.75]); u('box', col, [0, y + 0.6, 1.5], [0.4, 0.35, 0.5]);
          for (const q of [-1, 1]) { u('box', PLUM, [q * 0.36, y + 0.95, 0.85], [0.14, 0.6, 0.35]); u('box', col, [0, y - 0.6, q * 0.65], [0.6, 0.6, 0.25], [q * 0.5, 0, 0]); }
          u('box', PINK, [0, y + 0.42, -0.1], [0.86, 0.14, 0.7]); u('box', col, [0, y + 0.5, -1.05], [0.18, 0.7, 0.18], [-0.5, 0, 0]);
        }
      });
      c.live(t => { g.rotation.y = t * 0.45; });
    });

    // ---- the big top and its small sisters
    const tent = (x, z, R, H, a, b) => {
      drum(up, x, z, 0, R, H * 0.38, R, 24, [a, b]); drum(up, x, z, H * 0.38, R * 1.08, H * 0.62, R * 0.55, 24, [a, b]); drum(up, x, z, H * 0.62, R * 0.55, H, 0.1, 24, [a, b]);
      drum(up, x, z, H * 0.38 - R * 0.09, R * 1.1, H * 0.385, R * 1.08, 24, [b, a]);
      up.add('box', PLUM, [x, H + R * 0.12, z], [0.25, R * 0.3, 0.25]); up.quad(vec(x, H + R * 0.27, z), vec(x + R * 0.3, H + R * 0.2, z), vec(x, H + R * 0.12, z), vec(x, H + R * 0.27, z), BUTTER);
    };
    const door = (x, z, R, H, h) => { const u = local(up, x, z, h), f = local(glow, x, z, h); u('box', PLUM, [0, H / 2, R], [H * 0.95, H, 0.5]); f('box', '#ffdf94', [0, H * 0.45, R + 0.2], [H * 0.66, H * 0.86, 0.3]); };
    { const x = -46, z = -4; tent(x, z, 13, 17, '#b08be2', CREAM); door(x, z, 13, 4.6, 0); door(x, z, 13, 4.6, PI); claim(x, z, 15); disc(flat, x, z, 17, 0.03, '#e9d6cf', 32); }
    put(262, 29, 9, (x, z, h) => { tent(x, z, 8, 11, PINK, CREAM); door(x, z, 8, 3.2, h); });
    put(284, 24, 6.5, (x, z, h) => { tent(x, z, 5.6, 8.5, MINT, CREAM); door(x, z, 5.6, 2.8, h); });
    put(238, 25, 6.5, (x, z, h) => { tent(x, z, 5.6, 8.5, BUTTER, CREAM); door(x, z, 5.6, 2.8, h); });

    { const x = -98, z = 14; tent(x, z, 5.6, 9, BUTTER, PINK); door(x, z, 5.6, 2.8, PI); claim(x, z, 6.5); }

    // ---- the slide tower, straight ahead when the zigzag starts
    put(484, 27, 8, (x, z) => {
      const H = 17, n = 60, rad = y => 4.4 - y / H * 1.7; drum(up, x, z, 0, 4.4, H, 2.7, 14, [LILAC, CREAM]); drum(up, x, z, H, 3.6, H + 4.4, 0.05, 14, [PINK, CREAM]); drum(up, x, z, H - 0.8, 3.7, H, 3.6, 14, [BUTTER]);
      const q = (i, o, up1 = 0) => { const y = 14.6 - i / n * 13.8, a = i / n * PI * 5; return vec(x + S(a) * (rad(y) + o), y + up1, z + C(a) * (rad(y) + o)); };
      for (let i = 0; i < n; i++) { up.quad(q(i, -0.2), q(i + 1, -0.2), q(i + 1, 1.7), q(i, 1.7), BUTTER); up.quad(q(i, 1.7, -0.35), q(i + 1, 1.7, -0.35), q(i + 1, 1.8, 0.6), q(i, 1.8, 0.6), PINK); }
      for (let i = 0; i < 12; i++) { const a = i * PI / 6; glow.add(bulb, BULB, [x + S(a) * 3.8, H - 0.4, z + C(a) * 3.8], [0.5, 0.5, 0.5]); }
    });

    // ---- the giant bone, ahead when the zigzag ends
    put(604, 25, 6, (x, z, h) => {
      const u = local(up, x, z, h), k = 0.35, B = '#fff4de'; drum(up, x, z, 0, 5.4, 1.6, 4.8, 12, [PLUM]); disc(up, x, z, 4.8, 1.6, LILAC, 12);
      u('cyl', B, [0, 8, 0], [2.5, 9, 2.5], [0, 0, k]); for (const e of [-1, 1]) for (const q of [-1, 1]) u(ball, B, [-S(k) * e * 5 + C(k) * q * 1.45, 8 + C(k) * e * 5 + S(k) * q * 1.45, 0], [3.9, 3.9, 3.3]);
      const g = local(glow, x, z, h); for (const q of [-3, 0, 3]) g('box', BULB, [q, 1.75, 3.2], [0.8, 0.35, 0.5]);
    });

    // ---- a giant bucket of popcorn, on the far side of the ring
    const popcorn = (x, z, R, y, k) => { for (let i = 0; i < 14; i++) { const a = i * 2.4, d = R * Math.sqrt(i / 14); up.add('ico', i % 3 ? '#fff3c4' : '#ffe08a', [x + S(a) * d, y + (1 - d / R) * k * 0.9, z + C(a) * d], [k, k * 0.85, k], [i, i * 2, 0]); } };
    put(186, 22, 5, (x, z) => { drum(up, x, z, 0, 3, 7, 4.4, 16, [PINK, CREAM]); disc(up, x, z, 4.3, 6.8, '#ffe08a', 16); popcorn(x, z, 3.9, 7.2, 2.4); });

    // ---- stalls, ticket booths, carts, balloons, teacups
    const stall = (x, z, h, i) => {
      const u = local(up, x, z, h), g = local(glow, x, z, h), a = GAY[i % 4], b = GAY[(i + 1) % 4];
      u('box', CREAM, [0, 1.7, -1.7], [5.4, 3.4, 0.3]); u('box', a, [0, 0.65, 1.2], [5.6, 1.3, 0.9]); u('box', CREAM, [0, 1.36, 1.2], [5.9, 0.16, 1.2]);
      for (const q of [-1, 1]) { u('box', PLUM, [q * 2.75, 1.8, 1.4], [0.22, 3.6, 0.22]); u('box', b, [q * 2.75, 1.7, -0.3], [0.2, 3.4, 2.8]); }
      for (let k = 0; k < 7; k++) u('box', k % 2 ? CREAM : a, [(k - 3) * 0.9, 3.75, 0.35], [0.9, 0.2, 5], [0.24, 0, 0]);
      g('box', '#ffe6a0', [0, 2.35, -1.5], [4.6, 1.5, 0.1]); u('box', PLUM, [0, 2.0, -1.35], [4.6, 0.14, 0.5]);
      for (let k = 0; k < 4; k++) { u(bulb, GAY[(k + i) % 4], [k * 1.2 - 1.8, 2.45, -1.3], [0.8, 0.8, 0.6]); g(bulb, BULB, [k * 1.6 - 2.4, 2.95, 2.75], [0.34, 0.34, 0.34]); }
      for (const k of [-1.4, 1.2]) u(bulb, GAY[(i + 2) % 4], [k, 1.75, 1.2], [0.6, 0.6, 0.6]);
    };
    const booth = (x, z, h, i) => {
      const a = GAY[i % 4], u = local(up, x, z, h), g = local(glow, x, z, h);
      drum(up, x, z, 0, 1.6, 3, 1.6, 8, [a, CREAM]); drum(up, x, z, 2.9, 2.3, 4.7, 0.05, 8, [PLUM, a]); up.add('ico', BUTTER, [x, 4.9, z], [0.6, 0.6, 0.6]);
      g('box', '#ffe6a0', [0, 1.9, 1.5], [1.4, 1, 0.3]); u('box', PLUM, [0, 1.25, 1.75], [1.8, 0.18, 0.6]);
    };
    const cart = (x, z, h) => {
      const u = local(up, x, z, h), g = local(glow, x, z, h); u('box', PINK, [0, 0.95, 0], [2.4, 0.9, 1.4]); g('box', '#fff0bd', [0, 1.85, 0], [2.1, 0.9, 1.1]); u('box', CREAM, [0, 2.4, 0], [2.7, 0.2, 1.8]); u('box', PINK, [0, 2.6, 0], [2, 0.25, 1.2]);
      for (const q of [-1, 1]) { u('cyl', PLUM, [q * 0.75, 0.5, 0.78], [1, 0.14, 1], [PI / 2, 0, 0]); u('box', CREAM, [q * 1.1, 1.85, 0.6], [0.12, 1, 0.12]); }
      for (let k = 0; k < 6; k++) u('ico', '#fff8dc', [k * 0.36 - 0.9, 2.05 + (k % 2) * 0.12, 0.5], [0.42, 0.38, 0.3], [k, 0, 0]);
    };
    const balloons = (x, z, k = 1) => {
      up.add('box', PLUM, [x, 0.3, z], [0.9, 0.6, 0.9]); up.add('box', PLUM, [x, 2.8 * k, z], [0.2, 4.6 * k, 0.2]);
      for (let i = 0; i < 6; i++) { const a = i * 2.4, d = i ? 1.35 : 0, p = vec(x + S(a) * d * k, (4.6 + (i ? (i % 3) * 0.75 : 2)) * k, z + C(a) * d * k); up.add(ball, GAY[i % 4], [p.x, p.y, p.z], [1.45 * k, 1.75 * k, 1.45 * k]); up.quad(vec(x - 0.06, 2.4, z), vec(x + 0.06, 2.4, z), vec(p.x + 0.06, p.y - 0.8 * k, p.z), vec(p.x - 0.06, p.y - 0.8 * k, p.z), CREAM); }
    };
    const cup = (B, x, z, col, a) => { disc(B, x, z, 2, 0.42, CREAM, 12); drum(B, x, z, 0.42, 0.8, 1.7, 1.5, 10, [col]); disc(B, x, z, 1.35, 1.45, PLUM, 10); B.add('tor', col, [x + S(a) * 1.55, 1.1, z + C(a) * 1.55], [0.9, 0.9, 1.4], [0, a + PI / 2, 0]); };
    { // teacups that turn: the pocket inside the last bend, kept low
      const x = -127, z = 0; claim(x, z, 8); disc(flat, x, z, 9, 0.03, '#e9d6cf', 28); drum(up, x, z, 0, 7, 0.3, 6.8, 24, [LILAC, CREAM]);
      const g = mover(vec(x, 0, z), B => { disc(B, x, z, 6.8, 0.33, '#d9b7e6', 24); for (let i = 0; i < 5; i++) { const a = i * PI * 0.4; cup(B, x + S(a) * 4.4, z + C(a) * 4.4, [PINK, BUTTER, MINT, LILAC, PINK][i], a); } B.add('taper', PLUM, [x, 1, z], [1.4, 1.5, 1.4]); B.add(ball, BUTTER, [x, 2.1, z], [1.3, 1.3, 1.3]); });
      c.live(t => { g.rotation.y = -t * 0.35; });
    }
    for (const [i, s] of [[0, 14], [1, 14], [2, -14], [3, -14]]) put(s, (i % 2 ? -1 : 1) * 15.2, 2, (x, z, h) => booth(x, z, h, i));
    let n = 0; for (const s of [30, 40, 50, 108, 118, 128, 160, 170, 210, 220, 306, 318, 328, 350, 360, 372, 384, 440, 452, 506, 518, 530, 632, 644, 655, 680, 692, 703]) put(s, 17.2, 3.4, (x, z, h) => stall(x, z, h, n++)); // outside, so they never hide a bend
    for (const s of [26, 62, 74, 100, 406, 426]) put(s, -16.5, 3.2, (x, z, h) => stall(x, z, h, n++));
    for (const s of [140, 215, 300, 345, 480, 582, 640, 690]) put(s, -14.2, 1.7, (x, z, h) => cart(x, z, h));
    for (const [s, l] of [[22, 15], [66, 15], [152, 15], [200, 15], [340, 15], [396, 15], [460, 16], [545, -18], [560, -16], [622, 15], [668, 15], [716, 15], [728, -15], [84, -15]]) put(s, l, 1.6, (x, z) => balloons(x, z, 0.9 + r() * 0.3));

    // ---- lamps on strings: along the outside, and across the road
    const string = (a, b, sag, k, flags) => {
      const q = i => { const u = i / k, p = vec().lerpVectors(a, b, u); p.y -= sag * 4 * u * (1 - u); return p; }, d = vec(b.x - a.x, 0, b.z - a.z).normalize();
      for (let i = 0; i < k; i++) {
        const p = q(i), e = q(i + 1), m = p.clone().lerp(e, 0.5); up.quad(p, e, vec(e.x, e.y - 0.09, e.z), vec(p.x, p.y - 0.09, p.z), PLUM);
        if (i) glow.add(bulb, i % 3 ? BULB : '#ffc4de', [p.x, p.y - 0.25, p.z], [0.44, 0.5, 0.44]);
        if (flags) up.quad(vec(m.x - d.x * 0.5, m.y - 0.05, m.z - d.z * 0.5), vec(m.x + d.x * 0.5, m.y - 0.05, m.z + d.z * 0.5), vec(m.x, m.y - 1.05, m.z), vec(m.x, m.y - 1.05, m.z), GAY[i % 4]);
      }
    };
    const V = (s, l, y) => { const p = at(s, l); return vec(p.x, y, p.z); };
    for (const [s0, s1] of [[-66, 134], [146, 386], [476, 512], [590, 676]]) for (let s = s0; s < s1; s += 12) { const a = V(s, FENCE + 1.3, 4.6); up.add('box', PLUM, [a.x, 2.35, a.z], [0.2, 4.7, 0.2]); if (s + 12 < s1) string(a, V(s + 12, FENCE + 1.3, 4.6), 0.8, 7); }
    for (const s of [58, 176, 312, 458, 522, 650]) {
      for (const q of [-1, 1]) { const a = V(s, q * (FENCE + 1), 0); up.add('box', PLUM, [a.x, 5.2, a.z], [0.5, 10.4, 0.5]); up.add('ico', BUTTER, [a.x, 10.7, a.z], [1.1, 1.1, 1.1]); }
      string(V(s, -FENCE - 1, 10.2), V(s, FENCE + 1, 10.2), 1.7, 15, true);
    }

    // ---- flower beds inside the ring, then trees
    for (let i = 0; i < 9; i++) { const a = i * PI * 2 / 9 + 0.2, x = 87 + S(a) * 27, z = -14 + C(a) * 27; if (!clear(x, z, 2.6)) continue; claim(x, z, 2.6); up.add('cyl', '#6fae6a', [x, 0.3, z], [5, 0.6, 5]); for (let k = 0; k < 9; k++) up.add('ico', GAY[(k + i) % 4], [x + S(k * 2.4) * 0.72 * Math.sqrt(k), 0.8, z + C(k * 2.4) * 0.72 * Math.sqrt(k)], [0.8, 0.7, 0.8], [k, k, 0]); }
    const greens = ['#6db57c', '#7cc086', '#5da683', '#8ccb8a'];
    const round = (x, z, k) => { up.add(trunk, '#8a6478', [x, 1.4 * k, z], [0.7 * k, 2.8 * k, 0.7 * k]); up.add(ball, r() < 0.2 ? '#f0a8c8' : pick(greens), [x, 4 * k, z], [3.8 * k, 3.8 * k, 3.8 * k]); };
    c.scatter(340, 6, 6, (x, z) => { const k = 0.8 + r() * 0.6; if (Math.hypot(x - 87, z + 14) < 48 || !clear(x, z, 2.4)) return; if (r() < 0.5) round(x, z, k); else Kit.tree(up, r, x, z, k, greens); }, 60);
  },
});
