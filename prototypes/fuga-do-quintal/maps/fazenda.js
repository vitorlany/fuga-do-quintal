// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The farm: a boot-shaped dirt road at harvest time, with a hairpin round the barn and the windmill.
'use strict';
{
  const PI = Math.PI, BALL = new THREE.SphereGeometry(0.5, 8, 5), BEAD = new THREE.SphereGeometry(0.5, 6, 4), DOT = new THREE.OctahedronGeometry(0.5), DISC = new THREE.CylinderGeometry(0.5, 0.5, 1, 8), ROLL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  /** Only what is seen: a four-sided spike with no floor, a bar with no ends, a face with no back. */
  const shape = v => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(2), 3)); g.computeVertexNormals(); return g; };
  const RIM = n => Array.from({ length: n + 1 }, (_, i) => [Math.sin(i / n * PI * 2) / 2, 0, Math.cos(i / n * PI * 2) / 2]);
  const SPIKE = shape(RIM(4).slice(1).map((p, i) => [[RIM(4)[i][0], -0.5, RIM(4)[i][2]], [p[0], -0.5, p[2]], [0, 0.5, 0]]));
  const FACE = shape(RIM(8).slice(1).map((p, i) => [RIM(8)[i], p, [0, 0, 0]]));
  const BAR = (() => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), a = [...g.attributes.position.array]; return shape([a.slice(0, 72)]); })();
  const HILL = new THREE.SphereGeometry(0.5, 16, 5, 0, PI * 2, 0, PI / 2);
  const GABLE = (() => { // the barn's end wall, pulled along z
    const s = new THREE.Shape(); [[-5.5, 0], [5.5, 0], [5.5, 5.2], [3.7, 8.6], [0, 10.4], [-3.7, 8.6], [-5.5, 5.2]].forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g;
  })();
  const WOOD = '#8b6547', CREAM = '#f3e6c8', HAY = '#dfb552', BARN = '#87503f', LEAF = ['#7f9a45', '#93a84a', '#6d8c4b', '#c9a044'];
  let models = null; // the moving figures' shapes, made once and kept
  /** One figure as a single shape round its own origin. */
  function solid(fn) {
    const b = new Bake(1e6); fn((geo, c, p, size, rot) => b.add(geo, c, [p[0] + 500, p[1], p[2] + 500], size, rot));
    const g = b.mesh(true).geometry; g.translate(-500, 0, -500); return g;
  }
  function makeModels() {
    return {
      sails: solid(add => {
        add(DISC, WOOD, [0, 0, 0.1], [1.7, 1.2, 1.7], [PI / 2, 0, 0]);
        for (let i = 0; i < 4; i++) {
          const a = i * PI / 2, C = Math.cos(a), S = Math.sin(a), q = (x, y, z) => [x * C - y * S, x * S + y * C, z];
          add('box', WOOD, q(0, 4.5, 0.3), [0.34, 9, 0.3], [0, 0, a]);
          add('box', '#fff7e2', q(1.05, 5.4, 0.3), [1.8, 6.8, 0.12], [0, 0, a]);
          for (let k = 0; k < 4; k++) add('box', WOOD, q(1.05, 2.6 + k * 1.9, 0.3), [2, 0.16, 0.24], [0, 0, a]);
        }
      }),
      duck: solid(add => {
        add(BALL, '#fffaf0', [0, 0.35, 0], [0.8, 0.65, 1.2]); add(BALL, '#fffaf0', [0, 0.5, -0.55], [0.4, 0.35, 0.5], [0.6, 0, 0]);
        add(BALL, '#fffaf0', [0, 0.92, 0.42], [0.5, 0.52, 0.5]); add('box', '#e9a63a', [0, 0.88, 0.74], [0.24, 0.1, 0.26]);
        for (const s of [-1, 1]) add('box', '#3a3340', [s * 0.2, 1, 0.56], [0.08, 0.1, 0.08]);
      }),
      tractor: solid(add => {
        const G = '#4f8f6a', D = '#3d3a45', Y = '#efcf6a';
        add('box', G, [0, 1.6, 1.3], [1.3, 1.1, 2.6]); add('box', G, [0, 1.5, -0.7], [1.7, 0.9, 1.8]); add('box', '#e8dcc0', [0, 1.6, 2.65], [1, 0.8, 0.12]);
        for (const x of [-0.8, 0.8]) for (const z of [-1.4, 0.1]) add('box', D, [x, 2.8, z], [0.14, 1.9, 0.14]);
        add('box', CREAM, [0, 3.8, -0.65], [2.1, 0.2, 2.1]); add('cyl', D, [0.4, 2.8, 1.8], [0.2, 1.4, 0.2]);
        for (const s of [-1, 1]) {
          add(ROLL, D, [s * 1.25, 1.15, -0.9], [2.3, 0.7, 2.3], [0, 0, PI / 2]); add(DISC, Y, [s * 1.3, 1.15, -0.9], [1.2, 0.72, 1.2], [0, 0, PI / 2]);
          add(ROLL, D, [s * 0.95, 0.65, 1.9], [1.3, 0.5, 1.3], [0, 0, PI / 2]); add(DISC, Y, [s * 1, 0.65, 1.9], [0.7, 0.52, 0.7], [0, 0, PI / 2]);
        }
        add('box', WOOD, [0, 0.9, -3.2], [3.4, 0.24, 0.4]); add('box', D, [0, 0.9, -2.4], [0.2, 0.2, 1.6]);
        for (let i = -2; i <= 2; i++) add('cone4', D, [i * 0.75, 0.45, -3.2], [0.4, 0.8, 0.4], [PI, 0, 0]);
      }),
    };
  }

  addMap({
    id: 'fazenda', name: 'Fazenda', line: 'Estrada de terra, lama e curvas largas',
    points: [[-66, 72], [-20, 73], [40, 72], [88, 68], [116, 56], [122, 38], [108, 20], [82, 14], [50, 10], [24, -8], [14, -42], [8, -82],
      [-18, -110], [-60, -112], [-94, -88], [-100, -44], [-92, -6], [-110, 28], [-106, 57]],
    edgeStep: 3.7,
    env: { sky: ['#ffe0a0', '#86b8dc'], fog: ['#fbdca2', 120, 360], hemi: ['#fff0d2', '#c4a878', 2.2], sun: ['#ffd692', 2.8] },
    paint: { ground: '#a9b456', verge: ['#a3b354', '#adbb5c'], kerb: '#cdbb92', road: '#af9a86', line: null, fence: '#f0e1bf', sign: ['#6b4a34', '#ffe9a8'], gate: ['#7a5236', '#fff6df'], slow: '#573b29', slick: '#bfe0f5' },
    zones: [
      { kind: 'boost', s: 88, l: -3.2, len: 10, w: 4 }, { kind: 'slow', s: 128, l: 3.6, len: 13, w: 6 },
      { kind: 'slick', s: 262, l: -3.6, len: 12, w: 5 }, { kind: 'boost', s: 350, l: 3.4, len: 10, w: 4 },
      { kind: 'slow', s: 390, l: -3.6, len: 13, w: 6 }, { kind: 'slick', s: 470, l: 3.6, len: 12, w: 5 },
      { kind: 'boost', s: 532, l: -3.4, len: 10, w: 4 }, { kind: 'slow', s: 555, l: 3.8, len: 12, w: 5.5 },
    ],
    edge(c, p, side, s) { // a post and two rails to the next post
      const { up, T } = c, F = c.paint.fence, q = T.at(Math.min(s + 3.7, T.L), side * c.FENCE), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), h = Math.atan2(dx, dz);
      up.add('box', F, [p.x, 0.72, p.z], [0.32, 1.44, 0.32], [0, h, 0]);
      for (const y of [0.55, 1.1]) up.add(BAR, F, [(p.x + q.x) / 2, y, (p.z + q.z) / 2], [0.14, 0.3, d], [0, h, 0]);
    },
    build(c) {
      const { up, flat, r, T, vec } = c, taken = [];
      /** A piece-placer turned by h round (x, z); k: scale. */
      const put = (x, z, h = 0, k = 1) => { const C = Math.cos(h), S = Math.sin(h); return (geo, col, p, size, rot = [0, 0, 0]) => up.add(geo, col, [x + (C * p[0] + S * p[2]) * k, p[1] * k, z + (C * p[2] - S * p[0]) * k], size.map(v => v * k), [rot[0], rot[1] + h, rot[2]]); };
      const busy = (x, z, k) => taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + k), claim = (x, z, k) => { taken.push([x, z, k]); };
      /** A field in stripes; squares that would touch the fence are left out. fn(x, z) puts a plant on each row step. */
      const field = (x0, x1, z0, z1, colours, row, step, fn) => {
        for (let x = x0, i = 0; x < x1; x += row, i++) for (let z = z0; z < z1; z += 4) {
          const e = Math.min(x + row, x1); if (![[x, z], [e, z], [x, z + 4], [e, z + 4]].every(q => c.free(q[0], q[1], 1.6))) continue;
          flat.quad(vec(x, 0.05, z), vec(x, 0.05, z + 4), vec(e, 0.05, z + 4), vec(e, 0.05, z), colours[i % colours.length]); taken.push([x + row / 2, z + 2, 3]);
          if (fn) for (let k = 0; k < 4 - 0.01; k += step) fn(x + row / 2 + (r() - 0.5) * 0.4, z + k + step / 2);
        }
      };
      const oval = (x, z, a, b, y, col, k = 1) => { const n = 28, o = vec(x, y, z), q = i => { const u = i / n * PI * 2, j = k * (0.92 + 0.08 * Math.sin(u * 3 + 1)); return vec(x + Math.cos(u) * a * j, y, z + Math.sin(u) * b * j); }; for (let i = 0; i < n; i++) flat.quad(o, q(i + 1), q(i), o, col); };

      // The track's paint: two faint wheel ruts, then the hills far away
      for (const l of [-2.1, 2.1]) c.ribbon(l - 0.6, l + 0.6, 0.072, '#a48f7b', 0, T.L, 4);
      for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2 + r() * 0.2, d = 285 + r() * 40; flat.add(HILL, ['#a8b45e', '#b9b862', '#98a95a'][i % 3], [Math.cos(a) * d, -3, Math.sin(a) * d], [150 + r() * 50, 34 + r() * 30, 90 + r() * 30], [0, PI / 2 - a, 0]); }

      // The barn, the silo and the windmill inside the hairpin
      {
        const b = put(78, 43, PI / 2), RF = '#6b5650';
        b(GABLE, BARN, [0, 0, 0], [1, 1, 15]);
        for (const s of [-1, 1]) {
          b('box', RF, [s * 4.75, 6.95, 0], [0.4, 4.3, 16.4], [0, 0, s * 0.487]); b('box', RF, [s * 1.95, 9.6, 0], [0.4, 4.5, 16.4], [0, 0, s * 1.107]);
          b('box', CREAM, [0, 2, s * 7.55], [4.4, 4, 0.14]); b('box', '#74432f', [0, 1.95, s * 7.62], [3.9, 3.5, 0.14]);
          for (const q of [-1, 1]) b('box', CREAM, [0, 1.95, s * 7.7], [0.3, 5, 0.1], [0, 0, q * 0.83]);
          b('box', CREAM, [0, 7, s * 7.55], [2, 2, 0.14]); b('box', '#4d382f', [0, 7, s * 7.62], [1.5, 1.5, 0.14]);
          for (const z of [-4.5, 0, 4.5]) { b('box', CREAM, [s * 5.5, 2.9, z], [0.16, 1.7, 1.7]); b('box', '#ffd873', [s * 5.56, 2.9, z], [0.16, 1.2, 1.2]); }
          for (const q of [-1, 1]) b('box', CREAM, [q * 5.4, 2.6, s * 7.5], [0.4, 5.2, 0.4]);
        }
        const o = put(61.5, 45); o(ROLL, '#cfc8b6', [0, 6, 0], [5.4, 12, 5.4]); o(HILL, '#9a8f86', [0, 12, 0], [5.6, 4.6, 5.6]);
        for (const y of [2.5, 5.5, 8.5, 11.4]) o(ROLL, '#a9a08f', [0, y, 0], [5.6, 0.3, 5.6]);
        claim(78, 43, 11); claim(61.5, 45, 4);
        const w = put(40, 41); w(new THREE.CylinderGeometry(0.31, 0.5, 1, 12), '#f0dfba', [0, 7.5, 0], [8.4, 15, 8.4]); w(ROLL, '#a98a63', [0, 0.5, 0], [9, 1, 9]);
        w(ROLL, WOOD, [0, 5.4, 0], [8.6, 0.3, 8.6]); w('cone', '#7c5848', [0, 16.6, 0], [6.6, 3.8, 6.6]); claim(40, 41, 7);
        const door = put(40, 41, -PI / 2); door('box', WOOD, [0, 1.6, 4], [1.7, 3, 0.8]); door('box', '#ffd873', [0, 8.2, 3.2], [1.1, 1.4, 0.6]);
      }
      models = models || makeModels();
      const mover = (geo, x, y, z) => { const g = c.group(x, y, z), m = new THREE.Mesh(geo, VERT); m.castShadow = m.receiveShadow = true; g.add(m); return { g, m }; };
      const mill = mover(models.sails, 40, 15.2, 41); mill.g.rotation.y = -PI / 2 - 0.25; mill.m.position.z = 4;

      // The yard along the first straight: house, well, vegetable beds
      Kit.house(up, r, -40, 45, 0, 1.05); claim(-40, 45, 8);
      { const w = put(-22, 50); w(ROLL, '#b9ad9c', [0, 0.6, 0], [2.6, 1.2, 2.6]); w(ROLL, '#5d8ea6', [0, 1.18, 0], [2, 0.1, 2]); for (const s of [-1, 1]) w('box', WOOD, [s * 1.2, 1.7, 0], [0.24, 3, 0.24]); w('prism', '#7c5848', [0, 3.6, 0], [3.4, 1.4, 2.6]); w('cyl', WOOD, [0, 2.6, 0], [0.24, 2.4, 0.24], [0, 0, PI / 2]); claim(-22, 50, 3); }
      for (let i = 0; i < 5; i++) {
        const x = -13 + i * 7.4, z = 50, b = put(x, z); b('box', WOOD, [0, 0.25, 0], [5, 0.5, 9]); b('box', '#6f4c36', [0, 0.32, 0], [4.6, 0.5, 8.6]); claim(x, z, 5);
        for (let k = 0; k < 10; k++) { const p = [(k % 2 ? 1 : -1) * 1.15, 0.8, -3.4 + Math.floor(k / 2) * 1.7]; if (i % 3 === 0) b('ico', '#8fbf62', p, [1.3, 0.9, 1.3]); else if (i % 3 === 1) { b('ico', '#d99a45', p, [1.3, 0.95, 1.3]); b('box', '#6d8c4b', [p[0], 1.35, p[2]], [0.16, 0.35, 0.16]); } else b(SPIKE, '#7fae55', [p[0], 1.1, p[2]], [1, 1.4, 1]); }
      }

      // The pond with ducks inside the top of the boot
      oval(-42, -52, 25, 19, 0.05, '#d8c492'); oval(-42, -52, 25, 19, 0.075, '#7fb8c4', 0.88); oval(-42, -52, 25, 19, 0.09, '#98cbd0', 0.6); claim(-42, -52, 24);
      for (let i = 0; i < 34; i++) { const a = r() * PI * 2, x = -42 + Math.cos(a) * 22.5, z = -52 + Math.sin(a) * 17; for (let k = 0; k < 3; k++) up.add(SPIKE, '#7d9a4c', [x + r() * 1.6, 0.9, z + r() * 1.6], [0.3, 1.8 + r(), 0.3]); }
      const ducks = [0, 1, 2].map(() => mover(models.duck, 0, 0.05, 0));

      // Crops
      const corn = (x, z) => { const k = 0.85 + r() * 0.3; up.add(SPIKE, r() < 0.5 ? '#86a046' : '#769640', [x, 1.25 * k, z], [1.5, 2.5 * k, 1.5], [0, r() * 3, 0]); if (r() < 0.6) up.add(SPIKE, '#e6c766', [x, 2.5 * k, z], [0.5, 1 * k, 0.5]); };
      const wheat = ['#dcb65a', '#d2aa4e'];
      field(-64, 62, 88, 108, ['#94813f', '#a08c47'], 3.7, 1.34, corn);
      field(-164, -124, 0, 56, ['#94813f', '#a08c47'], 4.2, 1.34, corn);
      field(-172, -112, -120, -12, wheat, 6);
      field(52, 128, -84, -10, ['#9b7451', '#8d6847'], 3);
      field(66, 160, 88, 130, wheat, 6);
      const sunflower = h => (x, z) => { // a patch all turns to the same light
        const H = 1.7 + r() * 0.5; up.add(SPIKE, '#6f9446', [x, H / 2, z], [0.4, H * 1.3, 0.4]); up.add(SPIKE, '#7fa24c', [x, 0.7, z], [1, 1, 1]);
        up.add(FACE, '#f6cd3f', [x, H, z], [1.35, 0.14, 1.35], [1.15, h, 0]); up.add(FACE, '#6b4630', [x + 0.03, H + 0.04, z + 0.08], [0.75, 0.16, 0.75], [1.15, h, 0]);
      }, SOIL = ['#8c8a45', '#98964d'];
      field(-74, -22, 0, 26, SOIL, 3.6, 2, sunflower(0.5));
      field(-70, 6, -140, -124, SOIL, 3.6, 2, sunflower(0.4));
      field(27, 48, -88, -34, ['#8b6a4d', '#97755a'], 3.5, 2, (x, z) => up.add('ico', r() < 0.5 ? '#8fbf62' : '#a3c873', [x, 0.45, z], [1.4, 1, 1.4], [0, r() * 3, 0])); // cabbages
      for (let i = 0; i < 6; i++) { const p = T.at(494 + i * 5, 17 + (i % 2) * 1.6), b = put(p.x, p.z, p.h - PI / 2); if (!c.free(p.x, p.z, 2)) continue; b('box', ['#f4e3bd', '#a9cfc4', '#e9c9d6'][i % 3], [0, 1, 0], [1.5, 1.3, 1.3]); b('box', CREAM, [0, 1.75, 0], [1.8, 0.22, 1.6]); b('box', WOOD, [0, 0.2, 0], [1.3, 0.4, 1.1]); b('box', '#4d382f', [0, 0.65, 0.68], [0.8, 0.14, 0.06]); claim(p.x, p.z, 2.5); } // beehives
      { const s = put(8, 116, PI); // the scarecrow, deep behind the corn
        s('box', WOOD, [0, 1.8, 0], [0.24, 3.6, 0.24]); s('box', WOOD, [0, 3, 0], [3.8, 0.2, 0.2]); s('box', '#8a78a6', [0, 2.7, 0], [1.3, 1.5, 0.6]); for (const q of [-1, 1]) { s('box', '#8a78a6', [q * 1.1, 3, 0], [1.2, 0.5, 0.5]); s(SPIKE, HAY, [q * 1.95, 3, 0], [0.5, 0.6, 0.5], [0, 0, q * PI / 2]); }
        s(BALL, '#ead2a0', [0, 4, 0], [1, 1, 1]); s(ROLL, '#a8824e', [0, 4.4, 0], [1.9, 0.12, 1.9]); s('cone', '#a8824e', [0, 4.8, 0], [1.1, 1, 1.1]); claim(8, 116, 4); }

      // Round bales: stacks by the bends, singles on the cut wheat
      const bale = (x, z, h, y = 0, k = 1) => { const b = put(x, z, h, k); b(ROLL, HAY, [0, 1.15 + y, 0], [2.3, 1.7, 2.3], [0, 0, PI / 2]); for (const q of [-1, 1]) { b(FACE, '#ecca74', [q * 0.88, 1.15 + y, 0], [1.75, 1, 1.75], [0, 0, -q * PI / 2]); b(FACE, '#c99c42', [q * 0.92, 1.15 + y, 0], [0.8, 1, 0.8], [0, 0, -q * PI / 2]); } };
      const bales = (s, l, n) => { const p = T.at(s, l); if (!c.free(p.x, p.z, 1.6)) return; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 2.4; bale(p.x + Math.sin(p.h) * o, p.z + Math.cos(p.h) * o, p.h + PI / 2); if (i) bale(p.x + Math.sin(p.h) * (o - 1.2), p.z + Math.cos(p.h) * (o - 1.2), p.h + PI / 2, 1.95); } claim(p.x, p.z, n * 1.5); };
      bales(190, 16, 3); bales(212, 16.5, 2); bales(236, 16, 3); bales(172, -15.5, 1); bales(300, -15.5, 2); bales(428, 15.5, 3); bales(610, -15.5, 2); bales(655, 16, 3);
      for (let i = 0; i < 18; i++) { const e = i % 2, x = e ? 70 + r() * 85 : -168 + r() * 52, z = e ? 92 + r() * 34 : -116 + r() * 100; if (c.free(x, z, 4) && !taken.some(q => q[2] === 2.2 && Math.hypot(q[0] - x, q[1] - z) < 9)) { bale(x, z, r() * 3); claim(x, z, 2.2); } }

      // Animals, well behind the fence
      const cow = (x, z, h) => { const b = put(x, z, h, 1.15), W = '#fff6e6', B = '#7a5a4a'; b(BALL, W, [0, 1.45, 0], [1.5, 1.45, 2.6]); b('ico', B, [0.35, 1.75, 0.35], [1.1, 1, 1.1]); b('ico', B, [-0.35, 1.7, -0.75], [1, 1, 0.9]);
        b(BEAD, W, [0, 1.95, 1.5], [0.95, 0.95, 1]); b('box', '#eebfae', [0, 1.75, 1.95], [0.75, 0.55, 0.5]); for (const s of [-1, 1]) { b(DOT, B, [s * 0.6, 2.2, 1.4], [0.6, 0.28, 0.3]); b(DOT, '#3a3340', [s * 0.3, 2.1, 1.93], [0.12, 0.16, 0.1]); for (const q of [-0.8, 0.8]) b(BAR, W, [s * 0.42, 0.45, q], [0.32, 0.32, 0.95], [PI / 2, 0, 0]); } claim(x, z, 2.5); };
      const sheep = (x, z, h) => { const b = put(x, z, h, 1.1), W = '#fdf3df', D = '#6b5a58'; b(BALL, W, [0, 1.05, 0], [1.4, 1.3, 1.8]); b(BEAD, W, [0, 1.45, -0.3], [1.1, 0.9, 1.1]); b('ico', D, [0, 1.35, 1], [0.6, 0.7, 0.7]); b('ico', W, [0, 1.7, 0.85], [0.7, 0.45, 0.6]);
        for (const s of [-1, 1]) { b(DOT, D, [s * 0.4, 1.45, 0.9], [0.4, 0.2, 0.24]); for (const q of [-0.5, 0.5]) b(BAR, D, [s * 0.35, 0.3, q], [0.2, 0.2, 0.6], [PI / 2, 0, 0]); } claim(x, z, 2); };
      const herd = (n, fn, x0, x1, z0, z1, k) => { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (c.free(x, z, 5) && !busy(x, z, k)) fn(x, z, r() * 6.28); } };
      herd(12, cow, 22, 62, -136, -94, 2.6); herd(8, cow, -76, -16, -26, -4, 2.6); herd(14, sheep, -112, -66, -156, -126, 2); herd(12, sheep, -12, 26, 14, 36, 2); herd(7, cow, -28, 0, -100, -74, 2.6);

      // The orchard outside the hairpin, with crates of apples
      const apple = (x, z, k) => { const b = put(x, z, r() * 3, k), g = r() < 0.5 ? '#74974a' : '#83a350'; b('taper', '#7d5c46', [0, 1, 0], [0.8, 2, 0.8]); b('ico', g, [0, 3.2, 0], [4, 3.2, 4], [0.3, 0, 0]); b('ico', g, [0.6, 4.4, 0.3], [2.6, 2, 2.6]); for (let i = 0; i < 6; i++) { const a = i * 1.05; b(DOT, '#efc95a', [Math.cos(a) * 1.85, 2.7 + (i % 3) * 0.55, Math.sin(a) * 1.85], [0.46, 0.46, 0.46]); } claim(x, z, 3); };
      for (let x = 100; x < 180; x += 8.5) for (let z = -2; z < 84; z += 8.5) if (c.free(x, z, 6) && T.distTo(x, z) < 40 && !busy(x, z, 1)) apple(x + r() * 1.5, z + r() * 1.5, 0.95 + r() * 0.25);

      // Loose trees, bushes and wild flowers
      for (let z = -112; z < 60; z += 9) if (c.free(-178, z, 4)) { up.add('taper', '#7d5c46', [-178, 1, z], [0.8, 2, 0.8]); up.add(BEAD, '#6f8f48', [-178, 7.5, z], [3.4, 12, 3.4]); }
      c.scatter(230, 7, 9, (x, z) => { const inside = Math.abs(x) < 95 && z > -100 && z < 62 && x < 10; if (!busy(x, z, 4) && !(inside && r() < 0.6)) Kit.tree(up, r, x, z, 0.85 + r() * 0.6, LEAF); }, 60);
      c.along(8, 2.2, 1.6, 5, (x, z) => { if (busy(x, z, 0.5)) return; const k = 0.8 + r() * 0.5; up.add(BEAD, r() < 0.5 ? '#8ba34b' : '#98ac52', [x, 0.5 * k, z], [2.2 * k, 1.5 * k, 2.2 * k], [0, r() * 3, 0]); for (let i = 0; i < 2; i++) up.add(DOT, ['#fff3cf', '#f6d767', '#d9b6dc'][Math.floor(r() * 3)], [x + (r() - 0.5) * 1.6 * k, (0.95 + r() * 0.25) * k, z + (r() - 0.5) * 1.6 * k], [0.34, 0.34, 0.34]); });

      const tractor = mover(models.tractor, 0, 0, 0);
      c.live(t => {
        mill.m.rotation.z = -t * 0.55;
        ducks.forEach((d, i) => { const a = t * 0.16 + i * 0.42, k = 1 - i * 0.05; d.g.position.set(-42 + Math.cos(a) * 14 * k, 0.05 + Math.sin(t * 2 + i) * 0.04, -52 + Math.sin(a) * 9 * k); d.g.rotation.y = Math.atan2(-Math.sin(a) * 14, Math.cos(a) * 9); });
        const a = t * 0.12; tractor.g.position.set(90 + Math.cos(a) * 26, 0.05, -47 + Math.sin(a) * 20); tractor.g.rotation.y = Math.atan2(-Math.sin(a) * 26, Math.cos(a) * 20);
      });
    },
  });
}
