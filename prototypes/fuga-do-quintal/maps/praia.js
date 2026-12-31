// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The seafront: a plank boardwalk round a headland, the sea on the outside. The fastest map.
'use strict';
{
  // Small shapes of this map only. tris: a flat list of [x, y, z] corners, three to a triangle; both: seen from both sides.
  const shape = (tris, both) => {
    const p = tris.flat(); if (both) for (let i = 0; i < tris.length; i += 3) p.push(...tris[i], ...tris[i + 2], ...tris[i + 1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  };
  let geos = null; // made once, the first time the map is built
  const shapes = () => geos || (geos = (() => {
    const leaf = [], R = [[0, 0, 0, 0.1], [0, 0.32, 1.1, 0.42], [0, 0, 2.2, 0.36], [0, -0.85, 3, 0]]; // a drooping, folded palm leaf
    for (let i = 0; i < 3; i++) for (const q of [-1, 1]) {
      const a = R[i], b = R[i + 1], A = [q * a[3], a[1] - a[3] * 0.4, a[2]], B = [q * b[3], b[1] - b[3] * 0.4, b[2]];
      leaf.push(a.slice(0, 3), A, b.slice(0, 3)); if (b[3]) leaf.push(A, B, b.slice(0, 3));
    }
    const wedge = odd => { const t = []; for (let i = odd; i < 8; i += 2) { const p = k => [Math.sin(k * Math.PI / 4), -0.42, Math.cos(k * Math.PI / 4)]; t.push([0, 0, 0], p(i), p(i + 1)); } return shape(t); };
    const top = [[-0.5, 1, -1.1], [-0.5, 1, 0.3], [0, 1.12, 1.4], [0.5, 1, 0.3], [0.5, 1, -1.1]], low = [[-0.3, 0, -0.95], [-0.3, 0, 0.3], [0, 0.1, 1], [0.3, 0, 0.3], [0.3, 0, -0.95]], hull = [];
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; hull.push(top[i], low[i], top[j], low[i], low[j], top[j]); if (i && i < 4) hull.push(top[0], top[i], top[i + 1]); }
    return {
      leaf: shape(leaf), odd: wedge(1), even: wedge(0), hull: shape(hull, true), sail: shape([[0, 0, 0], [0, 1, 0], [0, 0, 1]], true),
      wing: shape([[0, 0, -0.3], [0, 0, 0.3], [1, 0, 0]], true), post: new THREE.CylinderGeometry(0.4, 0.5, 1, 5, 1, true),
      drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 8), tower: new THREE.CylinderGeometry(0.46, 0.5, 1, 16, 1, true), board: new THREE.SphereGeometry(0.5, 6, 5), ball: new THREE.SphereGeometry(0.5, 8, 6),
    };
  })());
  const PASTEL = ['#ff9f8a', '#7fd0c4', '#ffd76e', '#8fc1ee', '#f5a8c4', '#b9dd8a'], WHITE = '#fffaf0';

  addMap({
    id: 'praia', name: 'Praia', line: 'Rápida, com retas longas e poças',
    points: [[-92, -60], [-35, -60], [20, -60], [62, -55], [96, -30], [120, 8], [136, 46], [132, 80], [106, 97], [78, 84], [62, 52], [36, 24],
      [-4, 12], [-60, 14], [-115, 18], [-152, 8], [-168, -20], [-156, -48], [-126, -60]],
    env: { sky: ['#dff3f5', '#4ea9e6'], fog: ['#d8eff3', 150, 430], hemi: ['#ffffff', '#f0d8b4', 2.2], sun: ['#fff0cf', 2.7] },
    paint: { ground: '#eed7a0', verge: ['#f3deaa', '#efd8a1'], kerb: '#fff6e4', road: '#cfaf8f', line: '#fff3dc', fence: WHITE, sign: ['#1f8a94', '#fff1a8'], gate: ['#1f8a94', '#fff6df'], slow: '#8a5c34', slick: '#bfeeff' },
    zones: [
      { kind: 'boost', s: 48, l: 3, len: 14, w: 4.5 }, { kind: 'slick', s: 108, l: -3.8, len: 13, w: 5.5 }, { kind: 'boost', s: 206, l: -3, len: 12, w: 4.5 },
      { kind: 'slow', s: 256, l: 4, len: 14, w: 6 }, { kind: 'boost', s: 398, l: 2, len: 12, w: 4.5 }, { kind: 'slick', s: 452, l: 4, len: 12, w: 5.5 },
      { kind: 'boost', s: 508, l: -3, len: 14, w: 4.5 }, { kind: 'slow', s: 566, l: 4, len: 14, w: 6 }, { kind: 'boost', s: 738, l: 0, len: 12, w: 4.5 },
    ],
    edgeStep: 3.1,
    edge(c, p, side, s, i) { // painted railing: post, board, rope
      const q = c.at(s + 3.1, side * c.FENCE), w = Math.hypot(q.x - p.x, q.z - p.z), h = Math.atan2(q.x - p.x, q.z - p.z), x = (p.x + q.x) / 2, z = (p.z + q.z) / 2;
      c.up.add('box', '#c58f5c', [p.x, 0.62, p.z], [0.3, 1.24, 0.3], [0, p.h, 0]); c.up.add('box', WHITE, [p.x, 1.3, p.z], [0.42, 0.16, 0.42], [0, p.h, 0]);
      c.up.add('box', i % 2 ? WHITE : '#6cc3c4', [x, 0.52, z], [0.12, 0.5, w], [0, h, 0]); c.up.add('box', '#e9c98f', [x, 1.02, z], [0.1, 0.1, w], [0, h, 0]);
    },
    build(c) {
      const { up, flat, glow, r, at, T, vec, FENCE } = c, G = shapes(), pick = a => a[Math.floor(r() * a.length)];
      const frame = (x, z, h) => (lx, y, lz) => [x + Math.cos(h) * lx + Math.sin(h) * lz, y, z - Math.sin(h) * lx + Math.cos(h) * lz];

      // ---- Planks on the road
      const wood = ['#d3b494', '#c7a585', '#d8bb9c', '#ccab8b', '#d0b090']; c.ribbon(-HW, HW, 0.067, s => wood[Math.round(s / 1.3) * 2 % 5], 0, T.L, 1.3);

      // ---- The sea: outside the loop from the west end of the first straight to the far bend, and on in a straight line at both ends
      const S0 = -22, S1 = 285, gap = s => 28 + 2.5 * Math.sin(s * 0.09) + 34 * Math.exp(-(((s - 166) / 24) ** 2)); // metres of beach; the headland is the bump
      const coast = (u, k = 0) => { const s = Math.min(S1, Math.max(S0, u)), p = at(s, -gap(s) - k), d = u - s; return { x: p.x + Math.sin(p.h) * d, z: p.z + Math.cos(p.h) * d, h: p.h }; };
      const us = [S0 - 420, S0 - 280, S0 - 160, S0 - 80, S0 - 30]; for (let u = S0; u < S1; u += 6) us.push(u); us.push(S1, S1 + 40, S1 + 100, S1 + 200, S1 + 420);
      const wave = u => 1.1 * Math.sin(u * 0.33) + 0.7 * Math.sin(u * 0.71);
      const band = (a, b, y, col, wa = 0, wb = 0) => { for (let i = 1; i < us.length; i++) { const v = (u, k, w) => { const p = coast(u, k + wave(u) * w); return vec(p.x, y, p.z); }; flat.quad(v(us[i - 1], a, wa), v(us[i], a, wa), v(us[i], b, wb), v(us[i - 1], b, wb), col); } };
      band(-4.5, 1, 0.03, '#d9b981', 1, 1); band(0, 2.4, 0.045, '#fbfffb', 1, 1); band(2.4, 15, 0.045, '#8fe3dc', 1, 0); band(15, 44, 0.045, '#4fc3d6'); band(44, 520, 0.045, '#2f9fd0'); band(9, 10, 0.06, '#d5f7f2', 1.6, 2.2); band(21, 21.8, 0.06, '#9fe2e6', 2, 1.4);
      const edgePts = us.map(u => coast(u, -3)).concat(us.map(u => coast(u, 520)).reverse());
      const wet = (x, z) => { let k = false; for (let i = 0, j = edgePts.length - 1; i < edgePts.length; j = i++) { const a = edgePts[i], b = edgePts[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) k = !k; } return k; };

      // ---- Where things may stand: clear of the fence, of the sea and of each other
      const taken = [];
      const room = (x, z, k, past = k) => { if (T.distTo(x, z) < FENCE + past || wet(x, z) || taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + k)) return false; taken.push([x, z, k]); return true; };
      const put = (s, l, k, fn, turn = 0) => { const p = at(s, l); if (room(p.x, p.z, k)) fn(p.x, p.z, p.h + turn); };

      // ---- Pieces
      const palm = (x, z, k = 1) => {
        const a = r() * 6.28, lean = 0.5 + r() * 0.9, n = 4, H = 1.75 * k, P = i => [x + Math.sin(a) * lean * k * (i / n) ** 2 * 1.6, z + Math.cos(a) * lean * k * (i / n) ** 2 * 1.6];
        for (let i = 0; i < n; i++) { const p = P(i), q = P(i + 1), d = Math.hypot(q[0] - p[0], q[1] - p[1]), w = (0.72 - i * 0.09) * k; up.add(G.post, i % 2 ? '#b98a5e' : '#a67a50', [(p[0] + q[0]) / 2, (i + 0.5) * H, (p[1] + q[1]) / 2], [w, H * 1.05, w], [Math.atan2(d, H), a, 0]); }
        const p = P(n), g = pick(['#4fae62', '#5cb85a', '#3f9f68']); for (let i = 0; i < 8; i++) up.add(G.leaf, i % 2 ? g : '#7cc862', [p[0], n * H - 0.05, p[1]], [k * 1.25, k, k * (0.95 + r() * 0.2)], [i % 2 ? 0.12 : -0.22, a + i * Math.PI / 4, 0]);
        for (const q of [0, 2.1]) up.add('ico', '#8a5a38', [p[0] + Math.sin(q) * 0.3 * k, n * H - 0.35 * k, p[1] + Math.cos(q) * 0.3 * k], [0.45 * k, 0.45 * k, 0.45 * k]);
      };
      const shade = (x, z, k = 1) => {
        const h = r() * 6.28, col = pick(PASTEL), f = frame(x, z, h), t = 0.12 + r() * 0.12; up.add(G.post, WHITE, f(0, 1.25 * k, 0), [0.16, 2.5 * k, 0.16], [t, h, 0]);
        const o = f(0, 2.65 * k, 0.3 * k); up.add(G.odd, col, o, [2 * k, 1.7 * k, 2 * k], [t, h, 0]); up.add(G.even, WHITE, o, [2 * k, 1.7 * k, 2 * k], [t, h, 0]);
        for (const q of [-1.1, 1.1]) { const d = pick(PASTEL); up.add('box', d, f(q, 0.07, 0.7), [1.1, 0.1, 2.3], [0, h, 0]); up.add('box', WHITE, f(q, 0.08, 1.2), [1.12, 0.12, 0.3], [0, h, 0]); }
        if (r() < 0.45) up.add(G.ball, pick(PASTEL), f(2.6, 0.38, -0.6), [0.76, 0.76, 0.76]);
      };
      const hut = (x, z, h, i) => { // front towards +z of its own frame
        const f = frame(x, z, h), a = PASTEL[i % 6], b = PASTEL[(i + 2) % 6]; up.add('box', '#c58f5c', f(0, 0.2, 0.4), [3.7, 0.3, 4.6], [0, h, 0]); up.add('box', a, f(0, 1.6, 0), [3.1, 2.6, 3.4], [0, h, 0]);
        for (const q of [-1.2, -0.4, 0.4, 1.2]) up.add('box', WHITE, f(q, 1.6, 0), [0.38, 2.6, 3.48], [0, h, 0]);
        up.add('prism', b, f(0, 3.45, 0), [3.9, 2, 4.1], [0, h, 0]); up.add('box', b, f(0, 1.35, 1.74), [1.15, 2, 0.12], [0, h, 0]); up.add('ico', '#ffe9a0', f(0.35, 1.35, 1.84), [0.2, 0.2, 0.2]);
      };
      const board = (x, y, z, h, i, k = 1) => { up.add(G.board, PASTEL[i % 6], [x, y + 1.35 * k, z], [0.75 * k, 2.9 * k, 0.16], [-0.14, h, 0]); up.add('box', WHITE, [x, y + 1.35 * k, z], [0.1, 2.5 * k, 0.2], [-0.14, h, 0]); };
      const rack = (x, z, h) => { const f = frame(x, z, h); for (const q of [0.7, 1.7]) up.add('box', '#a8774a', f(0, q, -0.2), [5.4, 0.14, 0.14], [0, h, 0]); for (const q of [-2.6, 2.6]) up.add('box', '#a8774a', f(q, 1, -0.2), [0.18, 2, 0.18], [0, h, 0]); for (let i = 0; i < 5; i++) { const p = f(-2 + i, 0, 0.1); board(p[0], 0, p[2], h, i); } };
      const rock = (x, z, k) => { for (let i = 0; i < 3; i++) { const a = r() * 6.28, d = i ? k * 0.7 : 0, w = k * (i ? 0.9 : 1.6); up.add('ico', pick(['#b8a99a', '#a99b92', '#c6b8a4']), [x + Math.sin(a) * d, w * 0.25, z + Math.cos(a) * d], [w, w * 0.85, w * 1.1], [r(), r() * 6, r()]); } };
      const tuft = (x, z, k = 1) => { for (let i = 0; i < 4; i++) up.add('cone4', pick(['#9dbb62', '#86ad5c', '#b5c873']), [x + (r() - 0.5) * k, 0.5 * k, z + (r() - 0.5) * k], [0.3 * k, (0.9 + r() * 0.5) * k, 0.3 * k], [(r() - 0.5) * 0.7, r() * 6, (r() - 0.5) * 0.7]); };
      const boat = (x, y, z, h, i, sail) => { const f = frame(x, z, h); up.add(G.hull, PASTEL[i % 6], f(0, y, 0), [2.4, 1.2, 2.4], [0, h, 0]); up.add('box', WHITE, f(0, y + 1.16, -1.1), [2.5, 0.14, 3.1], [0, h, 0]); if (sail) { up.add(G.post, '#a8774a', f(0, y + 4.2, 0.4), [0.2, 6.4, 0.2]); up.add(G.sail, WHITE, f(0, y + 2, 0.2), [1, 5, -3.2], [0, h, 0]); up.add(G.sail, PASTEL[(i + 2) % 6], f(0, y + 2, 0.6), [1, 3.8, 2], [0, h, 0]); } };
      const castle = (x, z, k) => { // a sand castle, k metres to the edge
        const a = '#e2bd78', b = '#d4aa63', cone = '#c99b55'; up.add(G.drum, b, [x, 0.12 * k, z], [2.2 * k, 0.24 * k, 2.2 * k]);
        const tw = (dx, dz, w, H) => { up.add(G.drum, a, [x + dx * k, (0.2 + H / 2) * k, z + dz * k], [w * k, H * k, w * k]); up.add(G.drum, b, [x + dx * k, (0.2 + H) * k, z + dz * k], [w * 1.22 * k, 0.1 * k, w * 1.22 * k]); up.add('cone', cone, [x + dx * k, (0.42 + H) * k, z + dz * k], [w * k, 0.4 * k, w * k]); };
        for (const [q, w] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) tw(q * 0.62, w * 0.62, 0.42, 0.55); tw(0, 0, 0.62, 0.95);
        for (const q of [-1, 1]) { up.add('box', a, [x, 0.4 * k, z + q * 0.62 * k], [1.2 * k, 0.4 * k, 0.16 * k]); up.add('box', a, [x + q * 0.62 * k, 0.4 * k, z], [0.16 * k, 0.4 * k, 1.2 * k]); }
        up.add('box', WHITE, [x, 1.85 * k, z], [0.04 * k, 0.5 * k, 0.04 * k]); up.add('box', '#3fb6b2', [x + 0.17 * k, 1.98 * k, z], [0.32 * k, 0.2 * k, 0.03 * k]);
      };
      const guard = (x, z, h) => { // the lifeguard's tower
        const f = frame(x, z, h); for (const a of [-1.1, 1.1]) for (const b of [-1.1, 1.1]) up.add('box', '#c58f5c', f(a, 1.3, b), [0.24, 2.6, 0.24], [0, h, 0]);
        up.add('box', '#c58f5c', f(0, 2.6, 0.3), [3.4, 0.2, 3.8], [0, h, 0]); up.add('box', '#ffd76e', f(0, 3.7, -0.2), [2.5, 2, 2.4], [0, h, 0]); up.add('box', '#3d7f94', f(0, 3.95, 1.02), [1.7, 0.9, 0.1], [0, h, 0]); up.add('box', WHITE, f(0, 4.85, 0.1), [3.3, 0.22, 3.6], [0.1, h, 0]); up.add('box', '#c58f5c', f(0, 1.3, 2.8), [1, 0.14, 3.6], [0.78, h, 0]);
      };
      const hotel = (x, z, h, i) => { const n = 3 + Math.floor(r() * 3), w = 13 + r() * 6, f = frame(x, z, h), a = ['#ffe3c4', '#d9efe8', '#ffd9d2', '#e3e6f7', '#fff0c2'][i % 5]; up.add('box', a, f(0, n * 1.7, 0), [w, n * 3.4, 9], [0, h, 0]); for (let k = 0; k < n; k++) { up.add('box', '#7fb6cc', f(0, k * 3.4 + 1.9, 0), [w + 0.16, 1.5, 9.16], [0, h, 0]); up.add('box', WHITE, f(0, k * 3.4 + 0.75, 4.9), [w * 0.94, 0.8, 1.1], [0, h, 0]); } up.add('box', PASTEL[i % 6], f(0, n * 3.4 + 0.3, 0.2), [w + 0.9, 0.7, 10.2], [0, h, 0]); };

      // ---- Landmark: the striped lighthouse on the headland, with the keeper's house and rocks
      {
        const p = at(166, -39), x = p.x, z = p.z; taken.push([x, z, 9]);
        for (const [k, col] of [[21, '#c9cf86'], [17, '#a9c673']]) { const o = vec(x, k > 20 ? 0.032 : 0.05, z), q = i => { const a = i / 20 * Math.PI * 2, d = k * (0.94 + 0.06 * Math.sin(a * 5)); return vec(x + Math.sin(a) * d, o.y, z + Math.cos(a) * d); }; for (let i = 0; i < 20; i++) flat.quad(o, q(i), q(i + 1), o, col); }
        up.add(G.drum, '#cbbda8', [x, 0.8, z], [13, 1.6, 13]); up.add(G.drum, '#ded2bd', [x, 1.8, z], [10.5, 0.8, 10.5]);
        for (let i = 0; i < 7; i++) { const w = 7.6 - i * 0.6; up.add(G.tower, i % 2 ? WHITE : '#ee6a50', [x, 4 + i * 3.6, z], [w, 3.6, w]); }
        up.add(G.drum, '#1f8a94', [x, 27.6, z], [5.4, 0.5, 5.4]); for (let i = 0; i < 8; i++) up.add('box', WHITE, [x + Math.sin(i * 0.785) * 2.5, 28.4, z + Math.cos(i * 0.785) * 2.5], [0.14, 1.2, 0.14]); up.add('tor', WHITE, [x, 29, z], [5, 5, 1.4], [Math.PI / 2, 0, 0]);
        glow.add(G.drum, '#fff0a0', [x, 29.2, z], [2.5, 2.8, 2.5]); up.add('cone', '#ee6a50', [x, 31.6, z], [4, 2.2, 4]); up.add(G.ball, WHITE, [x, 32.9, z], [0.7, 0.7, 0.7]);
        const f = frame(x, z, p.h + Math.PI / 2); up.add('box', '#6b8fa3', f(0, 3.3, 3.75), [1.4, 2.4, 0.5], [0, p.h + Math.PI / 2, 0]);
        const k = at(186, -34); hut(k.x, k.z, k.h + Math.PI / 2, 3); taken.push([k.x, k.z, 3]);
        for (let s = 128; s < 208; s += 5) { const q = coast(s, 1 + r() * 2); rock(q.x, q.z, 1.8 + r() * 2.4); }
      }
      // ---- The pier, with a round pavilion at its end
      {
        const p = at(84, -gap(84) + 5), h = p.h + Math.PI / 2, f = (o, y, k) => { const a = frame(p.x, p.z, h)(o, y, k); return a; };
        taken.push([p.x, p.z, 4]); const len = 62; up.add('box', '#c99a68', f(0, 1, len / 2), [4.6, 0.3, len], [0, h, 0]); up.add('box', '#c99a68', f(0, 0.5, -1.6), [4.6, 0.25, 4], [-0.27, h, 0]);
        for (let k = 1; k < len; k += 6) for (const q of [-2.1, 2.1]) up.add('box', '#9a6d45', f(q, 0.95, k), [0.36, 2.1, 0.36], [0, h, 0]); for (const q of [-2.1, 2.1]) up.add('box', WHITE, f(q, 1.95, len / 2), [0.16, 0.18, len], [0, h, 0]);
        up.add(G.drum, '#c99a68', f(0, 0.98, len + 5), [15, 0.4, 15]); for (let i = 0; i < 8; i++) up.add('box', WHITE, f(Math.sin(i * 0.785) * 5, 2.9, len + 5 + Math.cos(i * 0.785) * 5), [0.35, 3.6, 0.35]);
        const o = f(0, 7.6, len + 5); up.add(G.odd, '#3fb6b2', o, [6.6, 7, 6.6]); up.add(G.even, WHITE, o, [6.6, 7, 6.6]);
      }
      // ---- Inside the loop: a row of huts, a volleyball court, the big sand castle
      for (let i = 0; i < 13; i++) put(6 + i * 7.6, 19, 2.3, (x, z, h) => hut(x, z, h, i), -Math.PI / 2);
      put(258, 26.5, 7, (x, z) => castle(x, z, 4.6));
      for (const [s, l] of [[230, 20], [283, 19], [300, 24]]) put(s, l, 1.6, (x, z) => castle(x, z, 1.1));
      {
        const x = -118, z = -22; taken.push([x, z, 9]); const q = (a, b, d, e, y, col) => flat.quad(vec(x + a, y, z + b), vec(x + d, y, z + b), vec(x + d, y, z + e), vec(x + a, y, z + e), col);
        q(-9, -5, 9, 5, 0.03, '#f8e8bd'); for (const [a, b, d, e] of [[-9, -5, 9, -4.7], [-9, 4.7, 9, 5], [-9, -5, -8.7, 5], [8.7, -5, 9, 5]]) q(a, b, d, e, 0.05, '#3fb6b2');
        for (const k of [-5.6, 5.6]) up.add('box', '#ffd76e', [x, 1.5, z + k], [0.22, 3, 0.22]); for (const y of [1.9, 2.3, 2.7]) up.add('box', WHITE, [x, y, z], [0.06, 0.12, 11.2]); up.add(G.ball, '#ffd76e', [x + 4, 0.45, z + 2], [0.9, 0.9, 0.9]);
      }
      { // a paddling pool with swim rings, and a slide into it
        const x = 34, z = -17, o = vec(x, 0.03, z); if (room(x, z, 10)) {
          for (const [k, y, col] of [[1, 0.03, WHITE], [0.92, 0.045, '#5fd0dc'], [0.6, 0.06, '#8fe6e6']]) { o.y = y; const q = i => { const a = i / 20 * Math.PI * 2, d = k * (0.94 + 0.08 * Math.sin(a * 2 + 1)); return vec(x + Math.sin(a) * 11 * d, y, z + Math.cos(a) * 8 * d); }; for (let i = 0; i < 20; i++) flat.quad(o.clone(), q(i), q(i + 1), o.clone(), col); }
          [[-5, 2], [0, -3], [5, 3]].forEach(([a, b], i) => { for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4; up.add('box', k % 2 ? WHITE : PASTEL[i], [x + a + Math.sin(q) * 0.9, 0.25, z + b + Math.cos(q) * 0.9], [0.8, 0.42, 0.5], [0, q, 0]); } });
          up.add('box', '#3fb6b2', [x + 7.6, 1.5, z - 1], [5.6, 0.22, 1.7], [0, 0, 0.52]); for (const q of [-0.85, 0.85]) up.add('box', WHITE, [x + 7.6, 1.75, z - 1 + q], [5.6, 0.5, 0.16], [0, 0, 0.52]); for (const q of [-0.7, 0.7]) up.add('box', '#ffd76e', [x + 10.2, 1.6, z - 1 + q], [0.24, 3.2, 0.24]);
          for (const [a, b] of [[-12, 4], [-13, -3], [3, 11]]) { shade(x + a, z + b, 1.05); taken.push([x + a, z + b, 2.4]); }
        }
      }
      // ---- The land side: kiosk, ice-cream stand, surf racks, beached boats, palms, hotels
      const kiosk = (x, z, h) => {
        const f = frame(x, z, h); up.add(G.drum, '#c58f5c', f(0, 0.7, 0), [5.4, 1.4, 5.4]); up.add(G.drum, WHITE, f(0, 1.48, 0), [6, 0.2, 6]); up.add(G.drum, '#a8774a', f(0, 2.2, 0), [0.8, 4.4, 0.8]);
        up.add('cone', '#d9b25f', f(0, 4.7, 0), [8.6, 2.4, 8.6]); up.add('cone', '#e8c778', f(0, 5.6, 0), [5.4, 1.8, 5.4]); for (let i = 0; i < 5; i++) up.add(G.drum, PASTEL[i], f(Math.sin(i * 1.25) * 3.9, 0.45, Math.cos(i * 1.25) * 3.9), [0.8, 0.9, 0.8]);
      };
      const cream = (x, z, h) => { // a cone as tall as a house
        const f = frame(x, z, h); up.add('box', '#f5a8c4', f(-3.4, 1.5, 0), [4, 3, 3.4], [0, h, 0]); up.add('box', WHITE, f(-3.4, 3.15, 0.5), [4.6, 0.3, 4.6], [0, h, 0]); up.add('box', '#6b8fa3', f(-3.4, 1.9, 1.72), [2.8, 1.1, 0.12], [0, h, 0]);
        up.add('cone', '#e0a95e', f(1.4, 2.6, 0), [2.9, 5.2, 2.9], [Math.PI, 0, 0]); up.add(G.ball, '#f5a8c4', f(1.4, 5.7, 0), [3.3, 2.9, 3.3]); up.add(G.ball, '#fff3d2', f(1.4, 7.5, 0), [2.6, 2.4, 2.6]); up.add(G.ball, '#7fd0c4', f(1.4, 9, 0), [1.8, 1.7, 1.8]);
      };
      const out = -Math.PI / 2 * -1; // faces the road from its left side
      put(438, -20, 5, kiosk, out); put(520, -19, 5, cream, out); put(610, -20, 5, kiosk, out);
      for (const s of [418, 480, 556]) put(s, -16, 2.6, rack, out);
      for (const s of [344, 366]) put(s, -20, 3, (x, z, h) => boat(x, 0, z, h + 0.9, s, false), 0);
      put(330, -19, 3.4, (x, z, h) => guard(x, z, h), out);
      [629, 651, 672, 684, 706].forEach((s, i) => put(s, -18.5 - i % 2 * 2, 3, (x, z, h) => boat(x, 0, z, h + 0.5, i, i % 2 === 0)));
      for (let i = 0; i < 5; i++) put(496 + i * 8, -31, 2.4, (x, z, h) => hut(x, z, h, i + 1), out);
      let hn = 0; for (let x = -150; x < 40; x += 23) { const z = 74 + r() * 12; if (room(x, z, 10, 14)) hotel(x, z, Math.PI, hn++); }
      [[628, -30, 11], [648, -36, 13], [676, -31, 11], [700, -33, 12], [350, -34, 11], [386, -33, 10], [462, -36, 9]].forEach(([s, l, k]) => { const p = at(s, l); if (T.distTo(p.x, p.z) < FENCE + k * 0.7 || wet(p.x, p.z)) return; // dunes with grass on top
        up.add(G.ball, '#e9cf94', [p.x, 0, p.z], [k * 1.5, k * 0.42, k], [0, p.h + Math.PI / 2 + 0.3, 0]); taken.push([p.x, p.z, k * 0.7]); for (let i = 0; i < 4; i++) { const a = i * 1.6, d = i ? 1.6 : 0; const y = k * 0.17; for (const q of [0, 0.5]) up.add('cone4', q ? '#86ad5c' : '#9dbb62', [p.x + Math.sin(a) * d + q, y + 0.3, p.z + Math.cos(a) * d], [0.5, 1.9, 0.5], [q * 0.6 - 0.15, a, 0.2]); } });
      for (const s of [618, 640, 662, 693, 716]) put(s, -(FENCE + 3.6), 1.2, (x, z) => palm(x, z, 0.95 + r() * 0.3));
      for (let s = 382; s < 620; s += 15) put(s, -(FENCE + 3.4), 1.2, (x, z) => palm(x, z, 0.95 + r() * 0.3));
      for (let s = 402; s < 600; s += 24) put(s, FENCE + 4, 1.2, (x, z) => palm(x, z, 0.9 + r() * 0.2));
      for (const [s, l] of [[-30, -17], [-24, -20], [30, -16], [36, -19], [72, -16], [118, -17], [122, -21], [196, -17], [202, -20], [244, -17], [250, -20], [310, -18]]) put(s, l, 1.2, (x, z) => palm(x, z, 1 + r() * 0.35));

      // ---- The beach between the railing and the water
      put(56, -17.5, 2.6, guard, -Math.PI / 2); put(226, -18, 2.6, guard, -Math.PI / 2);
      for (const [s, l] of [[14, -16.5], [100, -16.5], [212, -16]]) put(s, l, 2.6, rack, out);
      for (let s = -34; s < 300; s += 4.4) if (s < 124 || s > 192) put(s, -(FENCE + 3.6 + r() * 8), 2.4, (x, z) => shade(x, z, 0.95 + r() * 0.2));
      for (let s = -28; s < 300; s += 41) { const p = coast(s, 12 + r() * 6); up.add(G.ball, '#ffd76e', [p.x, 0.3, p.z], [1.5, 1.2, 1.5]); up.add('cone', WHITE, [p.x, 1.2, p.z], [0.6, 1.2, 0.6]); }
      [[-60, 34], [-10, 40], [40, 50], [58, 30], [114, 32], [232, 36], [262, 52], [300, 38]].forEach(([u, k], i) => { const p = coast(u, k); boat(p.x, -0.3, p.z, p.h + 0.6 + r(), i, true); });
      // ---- Far and in between: palms, parasols, dune grass, rocks
      for (let i = 0; i < 260; i++) {
        const [a, b, d, e] = c.box, x = a - 60 + r() * (b - a + 110), z = d - 20 + r() * (e - d + 90), t = r(), near = T.distTo(x, z) < FENCE + 10;
        if (t < 0.3 && !near) { if (room(x, z, 2.5, 5)) palm(x, z, 1 + r() * 0.5); } else if (t < 0.42) { if (room(x, z, 2.6)) shade(x, z); } else if (t < 0.9) { if (room(x, z, 1.2)) tuft(x, z, 1 + r() * 0.9); } else if (room(x, z, 2.4)) rock(x, z, 1 + r());
      }
      // ---- Two lines of little flags high over the road
      for (const s of [424, 604]) for (const side of [-1, 1]) {
        const a = at(s, side * (FENCE + 0.9)), b = at(s, 0); up.add('box', '#1f8a94', [a.x, 4.6, a.z], [0.36, 9.2, 0.36], [0, a.h, 0]); up.add('ico', '#ffd76e', [a.x, 9.4, a.z], [0.8, 0.8, 0.8]);
        for (let i = 0; i < 8; i++) { const k = (i + 0.5) / 8, x = b.x + (a.x - b.x) * k, z = b.z + (a.z - b.z) * k, y = 7.7 + 1.3 * k * k; up.add(G.sail, PASTEL[(i + (side > 0 ? 3 : 0)) % 6], [x, y, z], [1, -1, 1.1], [0, a.h + Math.PI / 2, 0]); up.add('box', WHITE, [x, y + 0.03, z], [1.6, 0.07, 0.07], [0, a.h, 0]); }
      }

      // ---- What moves (11): waves rolling in, sailing boats, gulls
      const mesh = (g, geo, col, pos, size, rot) => { const m = new THREE.Mesh(geo, mat(col)); m.position.set(...pos); m.scale.set(...size); if (rot) m.rotation.set(...rot); g.add(m); return m; };
      const waves = [-30, 12, 52, 262].map((u, i) => { const g = c.group(), m = part(g, 'box', '#effffb', [0, 0, 0], [0.7, 0.16, 30], null, true); m.castShadow = false; return [g, u, i]; });
      const boats = [[-70, 75], [30, 105], [142, 95], [240, 85]].map(([u, k], i) => {
        const g = c.group(); mesh(g, G.hull, PASTEL[(i * 2 + 1) % 6], [0, -0.4, 0], [3.4, 1.7, 3.4]); mesh(g, G.post, '#a8774a', [0, 5.6, 0.4], [0.3, 9, 0.3]); mesh(g, G.sail, WHITE, [0, 2, 0.1], [1, 8, -4.6]); mesh(g, G.sail, PASTEL[(i * 2) % 6], [0, 2, 0.8], [1, 6, 3]); return [g, u, k, i];
      });
      const gulls = [[40, 30, 0], [150, 42, 2], [270, 26, 4]].map(([u, k, o]) => { const g = c.group(); mesh(g, G.ball, WHITE, [0, 0, 0], [0.45, 0.4, 1.3]); return { g, p: coast(u, k), o, w: [-1, 1].map(q => mesh(g, G.wing, '#e8edf2', [0, 0.1, 0], [q * 1.7, 1, 1.3])) }; });
      c.live(t => {
        for (const [g, u, i] of waves) { const f = (t * 0.11 + i * 0.29) % 1, p = coast(u, 17 - 15 * f); g.position.set(p.x, 0.07, p.z); g.rotation.y = p.h; g.scale.set(0.6 + f, 1, Math.max(0.01, Math.sin(f * Math.PI))); }
        for (const [g, u, k, i] of boats) { const p = coast(u + Math.sin(t * 0.05 + i * 2) * 22, k); g.position.set(p.x, Math.sin(t * 1.1 + i) * 0.14, p.z); g.rotation.set(0, p.h + 0.25, Math.sin(t * 0.8 + i) * 0.07); }
        for (const { g, p, o, w } of gulls) { const a = t * 0.3 + o; g.position.set(p.x + Math.sin(a) * 15, 13 + Math.sin(t * 0.7 + o) * 1.5, p.z + Math.cos(a) * 15); g.rotation.set(0, a + Math.PI / 2, 0.25); const q = Math.sin(t * 5 + o) * 0.45; w[0].rotation.z = -q; w[1].rotation.z = q; }
      });
    },
  });
}
