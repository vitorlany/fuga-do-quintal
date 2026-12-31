// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The dogs: every breed's figure and how it moves. No game rules here.
// A dog is one skinned mesh: a body grown from blended shapes (distance field, meshed once), plus lofted ears, tail
// and tufts. The coat is cut into the triangles, so its edges stay crisp. +x is the dog's left; the left half is
// modelled and mirrored.
'use strict';
const { makeDog, poseDog } = (() => {
const BN = ['body', 'trunk', 'chest', 'rump', 'neck', 'head', 'jaw', 'lids', 'tongue', 'earL', 'earL2', 'earR', 'earR2', 'tail', 'tail2', 'tail3',
  'fl1', 'fl2', 'fl3', 'fr1', 'fr2', 'fr3', 'hl1', 'hl2', 'hl3', 'hr1', 'hr2', 'hr3'];
const BI = {}; BN.forEach((n, i) => { BI[n] = i; }); const NB = BN.length;
const FLIP = BN.map(n => BI[n.replace(/^(ear)([LR])/, (_, a, b) => a + (b === 'L' ? 'R' : 'L')).replace(/^([fh])([lr])(\d)/, (_, a, b, c) => a + (b === 'l' ? 'r' : 'l') + c)]);
const PARENT = [-1, 0, 1, 1, 2, 4, 5, 5, 6, 5, 9, 5, 11, 3, 13, 14, 2, 16, 17, 2, 19, 20, 3, 22, 23, 3, 25, 26];
const V3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
const wob = (x, y, z, f = 9) => Math.sin(x * f + z * f * 0.7) * 0.5 + Math.sin(y * f * 1.3 - z * f * 0.9 + 1.7) * 0.5;

// ---- Distance field -------------------------------------------------------------------------
// One blended shape: a ball stretched on three axes (e) or a cone with round ends (c), tied to a bone
const ell = (b, x, y, z, rx, ry, rz, k = 0.1, tilt = 0) => ({ e: true, b: BI[b], ax: x, ay: y, az: z, bx: rx, by: ry, bz: rz, r: Math.cos(tilt), s: Math.sin(tilt), l: 1, k, cut: false });
const con = (b, p, q, r, s, k = 0.08) => { const d = V3.sub(q, p); return { e: false, b: BI[b], ax: p[0], ay: p[1], az: p[2], bx: d[0], by: d[1], bz: d[2], r, s, l: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-6, k, cut: false }; };
function dist1(q, x, y, z) {
  const X = x - q.ax, Y = y - q.ay, Z = z - q.az;
  if (q.e) {
    const u = Y * q.r + Z * q.s, v = Z * q.r - Y * q.s, a = X / q.bx, b = u / q.by, c = v / q.bz, k0 = Math.sqrt(a * a + b * b + c * c);
    if (k0 < 1e-4) return -Math.min(q.bx, q.by, q.bz);
    const d = a / q.bx, e = b / q.by, f = c / q.bz; return k0 * (k0 - 1) / Math.sqrt(d * d + e * e + f * f);
  }
  let t = (X * q.bx + Y * q.by + Z * q.bz) / q.l; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const a = X - q.bx * t, b = Y - q.by * t, c = Z - q.bz * t; return Math.sqrt(a * a + b * b + c * c) - q.r - (q.s - q.r) * t;
}
function field(P, x, y, z) {
  if (x < 0) x = -x; let d = 9;
  for (let i = 0; i < P.length; i++) {
    const q = P[i], e = dist1(q, x, y, z), k = q.k;
    if (q.cut) { const h = Math.max(k - Math.abs(d + e), 0) / k; d = Math.max(d, -e) + h * h * k / 4; }
    else { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k / 4; }
  }
  return d;
}
function weigh(P, x, y, z, w, o) { // how much each bone pulls a point: by nearness to the shapes tied to it
  let m = 9; const D = weigh.d; for (let i = 0; i < P.length; i++) { D[i] = P[i].cut ? 9 : dist1(P[i], x, y, z); if (D[i] < m) m = D[i]; }
  let s = 0; for (let i = 0; i < P.length; i++) { const e = 1 - (D[i] - m) / 0.17; if (e <= 0) continue; const j = o + P[i].b, v = e * e * e; if (v > w[j]) { s += v - w[j]; w[j] = v; } }
  for (let i = 0; i < NB; i++) w[o + i] /= s;
}
weigh.d = new Float32Array(80);

// ---- Pieces of mesh: points with a normal, a shade and bone weights; triangles with a colour --------
class Piece {
  constructor() { this.p = []; this.n = []; this.a = []; this.w = []; this.t = []; this.c = []; this.uv = null; this.still = []; this.from = new Map(); }
  get size() { return this.a.length; }
  bone(...pairs) { return this.weights(w => { for (const [b, v] of pairs) w[BI[b]] = v; }); }
  weights(f) { const w = this.w = new Float32Array(this.size * NB); for (let i = 0; i < this.size; i++) f(w.subarray(i * NB, i * NB + NB), this.uv ? this.uv[i * 2] : 0); return this; }
  smooth() { // normals from the faces
    const { p, t } = this, n = this.n = new Array(p.length).fill(0);
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const j of [a, b, c]) { n[j] += x; n[j + 1] += y; n[j + 2] += z; }
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return this;
  }
  mirror() {
    const m = new Piece(); m.p = this.p.map((v, i) => (i % 3 ? v : -v)); m.n = this.n.map((v, i) => (i % 3 ? v : -v)); m.a = this.a.slice(); m.c = this.c.slice(); m.uv = this.uv;
    for (let i = 0; i < this.t.length; i += 3) m.t.push(this.t[i], this.t[i + 2], this.t[i + 1]);
    m.w = new Float32Array(this.w.length); for (let i = 0; i < this.size; i++) for (let j = 0; j < NB; j++) m.w[i * NB + FLIP[j]] = this.w[i * NB + j]; return m;
  }
  // Colours whatever lies where f(point) > 0, before the points get their bones. Points near the edge slide onto it, other triangles are cut along it.
  // on: only over this colour; lift: thickness of cloth
  paint(f, name, { on = null, lift = 0, slide = 0.36 } = {}) {
    const col = lift ? '*' : name; // only what is painted now is raised
    const { p, n, a, uv, still, from } = this, N = this.size, F = new Float32Array(N), T = this.t, C = this.c, nt = [], nc = [], cut = new Map();
    for (let i = 0; i < N; i++) { const v = f(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0); F[i] = Math.abs(v) < 1e-5 ? 0 : v; }
    const mix = (A, s, i, j, t, k) => { for (let q = 0; q < s; q++) A[k * s + q] = A[i * s + q] + (A[j * s + q] - A[i * s + q]) * t; };
    for (let i = 0; i < T.length; i++) {
      if (on !== null && C[i / 3 | 0] !== on) continue; const u = T[i], v = T[i % 3 === 2 ? i - 2 : i + 1]; if (F[u] * F[v] >= 0) continue;
      const t = F[u] / (F[u] - F[v]), k = t < slide && !still[u] ? u : t > 1 - slide && !still[v] ? v : -1; if (k < 0) continue;
      const g = k === u ? t : 1 - t, o = k === u ? v : u; mix(p, 3, k, o, g, k); mix(n, 3, k, o, g, k); mix(a, 1, k, o, g, k); if (uv) mix(uv, 2, k, o, g, k); F[k] = 0; still[k] = 1;
    }
    const mid = (i, j) => {
      const lo = Math.min(i, j), hi = Math.max(i, j), key = lo * 65536 + hi; let k = cut.get(key); if (k !== undefined) return k;
      const t = Math.max(0.03, Math.min(0.97, F[lo] / (F[lo] - F[hi]))); k = this.size; cut.set(key, k); a.push(0); mix(p, 3, lo, hi, t, k); mix(n, 3, lo, hi, t, k); mix(a, 1, lo, hi, t, k); if (uv) mix(uv, 2, lo, hi, t, k); still[k] = 1; return k;
    };
    const put = (c, ...v) => { nt.push(...v); nc.push(c); };
    for (let i = 0; i < C.length; i++) {
      const v0 = T[i * 3], v1 = T[i * 3 + 1], v2 = T[i * 3 + 2], f0 = F[v0], f1 = F[v1], f2 = F[v2], up = (f0 > 0) + (f1 > 0) + (f2 > 0), dn = (f0 < 0) + (f1 < 0) + (f2 < 0);
      if (!up || !dn || (on !== null && C[i] !== on)) { nt.push(v0, v1, v2); nc.push(up && !dn && (on === null || C[i] === on) ? col : C[i]); continue; }
      const v = [v0, v1, v2], g = [Math.sign(f0), Math.sign(f1), Math.sign(f2)];
      if (up + dn === 2) { let r = 0; while (g[r]) r++; const O = v[r], A = v[(r + 1) % 3], B = v[(r + 2) % 3], m = mid(A, B), ha = g[(r + 1) % 3] > 0; put(ha ? col : C[i], O, A, m); put(ha ? C[i] : col, O, m, B); continue; }
      const s = up === 1 ? 1 : -1; let r = 0; while (g[r] !== s) r++;
      const A = v[r], B = v[(r + 1) % 3], D = v[(r + 2) % 3], ab = mid(A, B), ad = mid(A, D), ca = s > 0 ? col : C[i], cb = s > 0 ? C[i] : col; put(ca, A, ab, ad); put(cb, ab, B, D); put(cb, ab, D, ad);
    }
    this.t = nt; this.c = nc;
    if (lift) { // the cloth: its own points, raised, with a hem down to the coat
      const up = new Map(), edge = new Set(), raise = (i, k) => { const key = i * 2 + k; let j = up.get(key); if (j !== undefined) return j; j = this.size; up.set(key, j); a.push(a[i] * (k ? 0.75 : 1)); still[j] = still[i];
        for (let q = 0; q < 3; q++) { p[j * 3 + q] = p[i * 3 + q] + n[i * 3 + q] * lift; n[j * 3 + q] = n[i * 3 + q]; } from.set(j, i); if (uv) for (let q = 0; q < 2; q++) uv[j * 2 + q] = uv[i * 2 + q]; return j; };
      for (let i = 0; i < nt.length; i++) if (nc[i / 3 | 0] === col) edge.add(nt[i] * 65536 + nt[i % 3 === 2 ? i - 2 : i + 1]);
      for (let i = 0; i < nc.length; i++) if (nc[i] === col) for (let q = 0; q < 3; q++) nt[i * 3 + q] = raise(nt[i * 3 + q], 0);
      for (const e of edge) { const x = e / 65536 | 0, y = e % 65536; if (edge.has(y * 65536 + x)) continue; const X = raise(x, 1), Y = raise(y, 1); nt.push(x, y, X, y, Y, X); nc.push(col, col); }
      for (let i = 0; i < nc.length; i++) if (nc[i] === col) nc[i] = name;
    }
    return this;
  }
}
// The body's skin: the field meshed on a grid that is finer at the head and the paws
function skinField(P, res) {
  const axis = bands => { const o = []; for (const [a, b, h] of bands) { const n = Math.max(1, Math.round((b - a) / h)); for (let i = 0; i < n; i++) o.push(a + (b - a) * i / n); } o.push(bands[bands.length - 1][1]); return o; };
  const X = axis(res.x), Y = axis(res.y), Z = axis(res.z); X.unshift(-X[1]); X[1] = X[2] * 0.34; X[0] = -X[1];
  const nx = X.length, ny = Y.length, nz = Z.length, D = new Float32Array(nx * ny * nz), id = (i, j, k) => (i * ny + j) * nz + k, S = 4, near = [], bl = new Map(), bk = (i, j, k) => ((i / S | 0) * 64 + (j / S | 0)) * 64 + (k / S | 0);
  for (let i = 0; i < nx; i += S) for (let j = 0; j < ny; j += S) for (let k = 0; k < nz; k += S) { // skip the blocks the surface cannot reach
    const i2 = Math.min(i + S, nx - 1), j2 = Math.min(j + S, ny - 1), k2 = Math.min(k + S, nz - 1), cx = (X[i] + X[i2]) / 2, cy = (Y[j] + Y[j2]) / 2, cz = (Z[k] + Z[k2]) / 2;
    const R = Math.hypot(X[i2] - X[i], Y[j2] - Y[j], Z[k2] - Z[k]) / 2, d = field(P, cx, cy, cz), far = Math.abs(d) > R * 1.5 + 0.02; let Q = null;
    if (!far) { Q = P.filter(q => q.cut || dist1(q, Math.abs(cx), cy, cz) < Math.abs(d) + R * 2.4 + q.k + 0.1); bl.set(bk(i, j, k), Q); }
    for (let a = i; a < Math.min(i + S, nx); a++) for (let b = j; b < Math.min(j + S, ny); b++) for (let c = k; c < Math.min(k + S, nz); c++) D[id(a, b, c)] = far ? d : field(Q, X[a], Y[b], Z[c]);
  }
  const m = new Piece(), cell = new Int32Array(nx * ny * nz).fill(-1), C = [0, 1, 2, 3, 4, 5, 6, 7].map(c => [c & 1, c >> 1 & 1, c >> 2]), E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7], v = new Float32Array(8);
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    let g = 0; for (let c = 0; c < 8; c++) { v[c] = D[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) g++; }
    if (!g || g === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (let q = 0; q < 24; q += 2) { const a = E[q], b = E[q + 1]; if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]), A = C[a], B = C[b]; x += X[i + A[0]] + (X[i + B[0]] - X[i + A[0]]) * t; y += Y[j + A[1]] + (Y[j + B[1]] - Y[j + A[1]]) * t; z += Z[k + A[2]] + (Z[k + B[2]] - Z[k + A[2]]) * t; n++; }
    x /= n; y /= n; z /= n; const Q = bl.get(bk(i, j, k)) || P, e = 0.012, f0 = field(Q, x, y, z);
    let gx = field(Q, x + e, y, z) - (i ? f0 : field(Q, x - e, y, z)), gy = field(Q, x, y + e, z) - f0, gz = field(Q, x, y, z + e) - f0; if (!i) { gx = 0; x = 0; }
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const o = Math.max(-0.03, Math.min(0.03, f0)); x -= gx * o; y -= gy * o; z -= gz * o;
    cell[id(i, j, k)] = m.size; m.p.push(x, Math.max(0, y), z); m.n.push(gx, gy, gz); m.a.push(Math.max(0, Math.min(1, field(Q, x + gx * 0.15, y + gy * 0.15, z + gz * 0.15) / 0.13)));
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) m.t.push(a, b, c, a, c, d); else m.t.push(a, c, b, a, d, c); };
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) {
    const s = D[id(i, j, k)] < 0, c = (a, b, q) => cell[id(i - a, j - b, k - q)];
    if (s !== D[id(i + 1, j, k)] < 0) quad(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), s);
    if (s !== D[id(i, j + 1, k)] < 0) quad(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), s);
    if (s !== D[id(i, j, k + 1)] < 0) quad(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), s);
  }
  // the other half: points on the middle plane are shared
  const N = m.size, to = new Int32Array(N); for (let i = 0; i < N; i++) {
    if (m.p[i * 3] === 0) { to[i] = i; continue; }
    to[i] = m.size; m.p.push(-m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]); m.n.push(-m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]); m.a.push(m.a[i]);
  }
  const T = m.t.length; for (let i = 0; i < T; i += 3) m.t.push(to[m.t[i]], to[m.t[i + 2]], to[m.t[i + 1]]);
  m.c = new Array(m.t.length / 3).fill('base'); return m;
}
// A closed shape along a line of points [x, y, z, half width, half thickness]; side: which way the width lies
function loft(pts, col, { side = [1, 0, 0], rings = 7, sides = 8, cup = 0, soft = null } = {}) {
  const m = new Piece(), n = pts.length - 1; m.uv = [];
  const at = (u, q) => { const f = Math.min(u * n, n - 1e-6), i = f | 0, t = f - i, a = pts[Math.max(0, i - 1)][q], b = pts[i][q], c = pts[i + 1][q], d = pts[Math.min(n, i + 2)][q]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  for (let r = 0; r <= rings; r++) {
    const u = r / rings, c = [at(u, 0), at(u, 1), at(u, 2)], h = 0.02, T = V3.norm(V3.sub([at(Math.min(1, u + h), 0), at(Math.min(1, u + h), 1), at(Math.min(1, u + h), 2)], [at(Math.max(0, u - h), 0), at(Math.max(0, u - h), 1), at(Math.max(0, u - h), 2)]));
    const N = V3.norm(V3.cross(side, T)), S = V3.cross(T, N), w = Math.max(0.002, at(u, 3)), t = Math.max(0.002, at(u, 4));
    for (let s = 0; s < sides; s++) { const a = s / sides * Math.PI * 2, C = Math.cos(a), q = V3.mad(V3.mad(c, S, w * C), N, t * Math.sin(a) + cup * w * C * C); m.p.push(...q); m.a.push(1); m.uv.push(u, Math.sin(a)); }
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < sides; s++) { const a = r * sides + s, b = r * sides + (s + 1) % sides, c = a + sides, d = b + sides; m.t.push(a, c, b, b, c, d); m.c.push(col, col); }
  for (const r of [0, rings]) for (let s = 1; s < sides - 1; s++) { const o = r * sides; if (r) m.t.push(o, o + s + 1, o + s); else m.t.push(o, o + s, o + s + 1); m.c.push(col); }
  m.smooth(); if (soft) for (let i = 0; i < m.size; i++) { const q = V3.norm([m.n[i * 3] + soft[0], m.n[i * 3 + 1] + soft[1], m.n[i * 3 + 2] + soft[2]]); m.n[i * 3] = q[0]; m.n[i * 3 + 1] = q[1]; m.n[i * 3 + 2] = q[2]; }
  return m;
}
// Part of a ball round dir, out to an angle: eyeballs, irises, lids, noses
function cap(c, dir, r, ang, col, rings = 4, sides = 12, sq = [1, 1, 1]) {
  const m = new Piece(), d = V3.norm(dir), s = V3.norm(V3.cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), t = V3.cross(d, s);
  const put = (a, b) => { const q = V3.mad(V3.mad([d[0] * Math.cos(a), d[1] * Math.cos(a), d[2] * Math.cos(a)], s, Math.sin(a) * Math.cos(b)), t, Math.sin(a) * Math.sin(b)); m.p.push(c[0] + q[0] * r * sq[0], c[1] + q[1] * r * sq[1], c[2] + q[2] * r * sq[2]); m.n.push(...V3.norm([q[0] / sq[0], q[1] / sq[1], q[2] / sq[2]])); m.a.push(1); };
  put(0, 0); for (let i = 1; i <= rings; i++) for (let j = 0; j < sides; j++) put(ang * i / rings, j / sides * Math.PI * 2);
  for (let j = 0; j < sides; j++) { m.t.push(0, 1 + j, 1 + (j + 1) % sides); m.c.push(col); }
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const a = 1 + i * sides + j, b = 1 + i * sides + (j + 1) % sides; m.t.push(a, a + sides, b, b, a + sides, b + sides); m.c.push(col, col); }
  return m;
}
// A ball of curls: bumps on a ball, darker between them
function curls(c, r, col, det, bumps, seed = 0) {
  const g = new THREE.IcosahedronGeometry(1, det), q = g.attributes.position, m = new Piece(), map = new Map(), B = [];
  for (let i = 0; i < bumps; i++) { const y = 1 - 2 * (i + 0.5) / bumps, a = i * 2.39996 + seed, s = Math.sqrt(1 - y * y); B.push([s * Math.cos(a), y, s * Math.sin(a)]); }
  const e = Math.sqrt(12.57 / bumps) * 0.62;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), key = Math.round(x * 500) + ',' + Math.round(y * 500) + ',' + Math.round(z * 500); let j = map.get(key);
    if (j === undefined) { j = m.size; map.set(key, j); let b = 0; for (const o of B) { const k = 1 - ((x - o[0]) ** 2 + (y - o[1]) ** 2 + (z - o[2]) ** 2) / (e * e); if (k > b) b = k; } const h = 0.86 + 0.17 * Math.sqrt(b); m.p.push(c[0] + x * r[0] * h, c[1] + y * r[1] * h, c[2] + z * r[2] * h); m.a.push(0.35 + 0.65 * Math.min(1, b * 1.6)); }
    m.t.push(j);
  }
  m.c = new Array(m.t.length / 3).fill(col); g.dispose(); return m.smooth();
}

// ---- The breeds --------------------------------------------------------------------------------
// Metres, standing. chest, mid, rump: [y, z, rx, ry, rz]. Legs: x, then the joints [y, z] shoulder or hip A, elbow or knee B, wrist or hock C, toes F;
// r: thickness at each. neck: [y, z, y, z, r, r]. head: [y, z, size]; everything on the head is measured from there, before size.
const INK = '#1d1822', CREAM = '#fff6e9', TONGUE = '#f27f93', MOUTH = '#7a2f43';
const STD = {
  chest: [1.0, 0.4, 0.3, 0.38, 0.4], mid: [1.05, -0.05, 0.28, 0.3, 0.48], rump: [1.08, -0.48, 0.27, 0.28, 0.34],
  F: { x: 0.19, A: [1.0, 0.44], B: [0.7, 0.32], C: [0.24, 0.42], F: [0, 0.52], r: [0.16, 0.105, 0.075], paw: [0.1, 0.085, 0.15] },
  H: { x: 0.19, A: [1.02, -0.48], B: [0.66, -0.32], C: [0.36, -0.7], F: [0, -0.56], r: [0.19, 0.115, 0.068], paw: [0.095, 0.08, 0.15] },
  neck: [1.18, 0.56, 1.52, 0.82, 0.25, 0.2], head: [1.55, 0.86, 1.2],
  skull: [0.12, 0.08, 0.26, 0.24, 0.26], muz: [0.0, 0.28, -0.03, 0.54, 0.13, 0.095, 0.03], cheek: [0.13, -0.01, 0.16, 0.12, 0.13, 0.16], brow: 0.05,
  eye: [0.128, 0.135, 0.268, 0.074, 0.42], iris: '#6b3a1c', nose: [0.03, 0.62, 0.07, 0.05, 0.05], jaw: [0.09, 0.045],
  gait: { f: 1, A: 0.52, B: 0.58, lift: 0.3, hop: 0.16, flex: 0.3, ear: 1, tail: 1 },
};

// k holds the tools of the dog being built: see buildDog
const straightVest = (k, zb, zf, low) => { // the racing coat: the player's colour, white bands, a paw on the back
  k.paint((x, y, z) => Math.min(z - zb, zf - z, y - low(z)), 'P', { lift: 0.022 });
  k.paint((x, y, z) => zb + 0.075 - z, CREAM, { on: 'P' });
  k.paint((x, y, z) => low(z) + 0.075 - y, 'D', { on: 'P' });
};
const pawMark = (k, z, s = 1) => { // on the back, toes towards the head
  const y = k.cast([0, k.o.mid[0], z], [0, 1, 0]).p[1] - k.o.mid[0];
  const dot = (x, dz, r) => { const h = k.cast([x * s, k.o.mid[0], z + dz * s], [0, 1, 0]); const c = cap(V3.mad(h.p, h.n, 0.012), h.n, 1, Math.PI / 2, CREAM, 2, 9, [r * s, 0.03, r * s]); k.add(k.near(c)); };
  dot(0, -0.05, 0.075); for (const [x, dz] of [[-0.095, 0.025], [-0.036, 0.075], [0.036, 0.075], [0.095, 0.025]]) dot(x, dz, 0.034);
};
const collar = (k, u, w = 0.045) => { // a strap round the neck, u of the way up, with a gold tag
  const [y0, z0, y1, z1] = k.o.neck, ax = V3.norm([0, y1 - y0, z1 - z0]), c = [0, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u], fr = V3.cross([1, 0, 0], ax), pts = [];
  for (let i = 0; i <= 17; i++) { const a = i / 16 * Math.PI * 2, h = k.cast(c, V3.mad([Math.sin(a), 0, 0], fr, -Math.cos(a))); pts.push([...V3.mad(h.p, h.n, 0.014), w, 0.03]); }
  k.add(k.near(loft(pts, 'P', { side: ax, rings: 17, sides: 4 }))); const h = k.cast(V3.mad(c, ax, -0.05), fr); k.add(k.near(cap(V3.mad(V3.mad(h.p, h.n, 0.03), ax, -w), h.n, 0.055, Math.PI, '#ffd34d', 4, 8, [1, 1, 0.5])));
};
const bandana = (k, top, len, w) => { k.paint((x, y, z) => Math.min(z - k.o.chest[1] - 0.12, top - y, w * (1 - (top - y) / len) - Math.abs(x)), 'P', { lift: 0.026 }); };

const DOG = {
  collie: {
    base: '#2b2935', jawc: CREAM, iris: '#9a5a22', o: { earUp: true },
    paint(k) {
      k.paint((x, y, z) => Math.max(0.6 - y + (z > 0 ? 0.08 : -0.22) + wob(x, y, z, 14) * 0.03, z - 0.52 + (y - 1.2) * 0.25), CREAM);
      k.paint((x, y, z) => { const t = (y - 1.2) * 0.62 + (z - 0.55) * 0.75; return Math.min(t + 0.2 + wob(x, y, z, 12) * 0.03, 0.12 - t); }, CREAM);
      k.head((x, y, z) => Math.min(z + 0.1, y + 0.2, Math.abs(x) - 0.03 - 0.17 * Math.max(0, Math.min(1, (z - 0.2) / 0.16)) * Math.max(0, Math.min(1, (0.16 - y) / 0.14)), 0.5), k.o.base);
      k.head((x, y, z) => Math.min(-0.13 - y + z * 0.12, z + 0.02), CREAM);
      straightVest(k, -0.53, 0.3, () => 0.93); collar(k, 0.55, 0.045); pawMark(k, -0.16);
    },
    dress(k) {
      k.ear([[0.15, 0.27, 0.03, 0.1, 0.035], [0.19, 0.42, 0.03, 0.095, 0.03], [0.225, 0.54, 0.07, 0.07, 0.026], [0.235, 0.54, 0.17, 0.045, 0.02], [0.235, 0.46, 0.22, 0.004, 0.004]], k.o.base, '#c98f86', { side: [0.93, -0.2, -0.3], cup: -0.1 });
      const c = k.o.base; k.tail([[0, 1.16, -0.66, 0.07], [0, 1.08, -0.92, 0.12], [0, 0.99, -1.18, 0.155], [0, 1.04, -1.44, 0.14], [0, 1.2, -1.62, 0.02]], c, [[0.68, CREAM]]);
      for (let i = 0; i < 7; i++) k.tailTuft(0.12 + i * 0.13, i > 4 ? CREAM : c, 0.3 - i * 0.012, 0.085);
      for (const [a, y, z, l] of [[0, 0.98, 0.5, 0.34], [0.5, 1.0, 0.5, 0.34], [1.0, 1.05, 0.48, 0.32], [1.45, 1.1, 0.44, 0.3], [0.25, 1.16, 0.55, 0.3], [0.8, 1.2, 0.55, 0.3], [1.3, 1.24, 0.52, 0.28], [0, 0.82, 0.45, 0.28], [0.55, 0.84, 0.44, 0.26]]) k.tuft([0, y, z], [Math.sin(a), -0.05, Math.cos(a)], [Math.sin(a) * 0.35, -1, Math.cos(a) * 0.3], l, 0.1, CREAM);
      for (const [y, x, l] of [[1.0, 0.1, 0.3], [0.88, 0.16, 0.3], [0.76, 0.15, 0.26], [0.92, 0.05, 0.3], [0.8, 0.07, 0.26]]) k.tuft([x, y, -0.5], [0.25, 0, -1], [0.1, -1, -0.45], l, 0.09, c);
      for (const z of [0.2, 0.0, -0.2]) k.tuft([0.08, 0.95, z], [0.3, -1, 0], [0.1, -0.8, -0.8], 0.24, 0.09, CREAM);
      for (const y of [0.72, 0.58, 0.45]) k.tuft([0.19, y, 0.34], [0.1, 0, -1], [0.05, -1, -0.5], 0.2, 0.05, CREAM);
      k.htuft([0.17, -0.02, 0.05], [1, 0, -0.1], [0.35, -1, -0.5], 0.22, 0.09, c); k.htuft([0.12, -0.1, 0.05], [1, -0.4, 0], [0.3, -1, -0.4], 0.2, 0.08, CREAM);
    },
  },
  beagle: {
    grid: 0.92,
    base: '#c67d3a', jawc: CREAM, iris: '#5d3216',
    o: {
      chest: [0.9, 0.34, 0.29, 0.34, 0.36], mid: [0.94, -0.02, 0.27, 0.28, 0.42], rump: [0.95, -0.36, 0.26, 0.26, 0.3],
      F: { x: 0.18, A: [0.88, 0.38], B: [0.6, 0.28], C: [0.2, 0.35], F: [0, 0.45], r: [0.15, 0.1, 0.082], paw: [0.105, 0.085, 0.15] },
      H: { x: 0.18, A: [0.9, -0.36], B: [0.58, -0.22], C: [0.3, -0.53], F: [0, -0.4], r: [0.19, 0.115, 0.072], paw: [0.1, 0.08, 0.15] },
      neck: [1.05, 0.46, 1.36, 0.66, 0.23, 0.19], head: [1.4, 0.7, 1.25], muz: [-0.01, 0.28, -0.03, 0.47, 0.13, 0.105, 0.04], nose: [0.045, 0.56, 0.075, 0.055, 0.05], eye: [0.13, 0.13, 0.262, 0.08, 0.4],
    },
    paint(k) {
      k.paint((x, y, z) => Math.min(y - 0.86 - Math.max(0, z) * 0.35 + wob(x, y, z, 10) * 0.03, 0.42 - z), '#2e2527');
      k.paint((x, y, z) => Math.max(0.5 + (z > 0.1 ? 0.12 : -0.12) - y + wob(x, y, z, 11) * 0.04, Math.min(z - 0.46 - Math.abs(x) * 0.5, 1.32 - y), 0.72 - y - Math.abs(x) * 0.6), CREAM);
      k.head((x, y, z) => Math.min(z - 0.16, Math.max(0.032 + Math.max(0, 0.18 - y) * 0.1 - Math.abs(x), Math.min(0.095 - y - Math.max(0, 0.3 - z) * 1.1, z - 0.2))), CREAM);
      straightVest(k, -0.4, 0.28, () => 0.84); collar(k, 0.45); bandana(k, 1.12, 0.42, 0.26); pawMark(k, -0.1, 0.95);
    },
    dress(k) {
      k.ear([[0.17, 0.2, 0.04, 0.09, 0.03], [0.275, 0.12, 0.06, 0.13, 0.034], [0.3, -0.06, 0.08, 0.155, 0.034], [0.295, -0.23, 0.1, 0.14, 0.03], [0.28, -0.33, 0.11, 0.05, 0.015]], '#8e4f24', '#d99a86', { side: [0, 0.1, 1], flip: true, cup: 0.12 });
      k.tail([[0, 1.02, -0.56, 0.075], [0, 1.22, -0.72, 0.068], [0, 1.46, -0.78, 0.06], [0, 1.68, -0.74, 0.056], [0, 1.82, -0.66, 0.02]], '#2e2527', [[0.6, CREAM]]);
    },
  },
  dachs: {
    grid: 0.86,
    base: '#8f4020', jawc: '#c97f42', iris: '#3f2312',
    o: {
      chest: [0.55, 0.72, 0.27, 0.29, 0.36], mid: [0.57, 0.0, 0.235, 0.225, 0.85], rump: [0.58, -0.76, 0.24, 0.235, 0.3],
      F: { x: 0.17, A: [0.5, 0.74], B: [0.34, 0.66], C: [0.15, 0.72], F: [0, 0.82], r: [0.13, 0.1, 0.085], paw: [0.115, 0.075, 0.15] },
      H: { x: 0.16, A: [0.54, -0.76], B: [0.35, -0.66], C: [0.19, -0.86], F: [0, -0.75], r: [0.17, 0.105, 0.072], paw: [0.105, 0.075, 0.14] },
      neck: [0.68, 0.86, 1.04, 1.08, 0.2, 0.155], head: [1.1, 1.12, 1.15],
      skull: [0.11, 0.07, 0.235, 0.215, 0.26], muz: [0.0, 0.26, -0.05, 0.68, 0.12, 0.07, 0.022], cheek: [0.11, -0.01, 0.16, 0.11, 0.11, 0.18], eye: [0.122, 0.125, 0.25, 0.074, 0.45], nose: [-0.012, 0.76, 0.058, 0.045, 0.045], jaw: [0.065, 0.036],
      gait: { f: 1.5, A: 0.25, B: 0.27, lift: 0.17, hop: 0.09, flex: 0.22, ear: 1.1, tail: 1 },
    },
    paint(k) {
      k.paint((x, y, z) => Math.max(0.2 - y + wob(x, y, z, 12) * 0.02, Math.min(z - 0.86 - Math.abs(Math.abs(x) - 0.1) * 1.4, 0.7 - y)), '#cf8a49');
      k.head((x, y, z) => Math.min(z - 0.24, 0.035 - y - (z - 0.25) * 0.12), '#cf8a49');
      k.head((x, y, z) => 0.036 - Math.hypot(Math.abs(x) - 0.085, y - 0.235, z - 0.27), '#cf8a49');
      straightVest(k, -0.62, 0.56, z => 0.5); k.paint((x, y, z) => 0.03 - z, 'W', { on: 'P' }); k.paint((x, y, z) => -0.08 - z, 'P', { on: 'W' }); collar(k, 0.5); pawMark(k, -0.34, 0.95);
    },
    dress(k) {
      k.ear([[0.15, 0.2, 0.02, 0.07, 0.03], [0.245, 0.13, 0.03, 0.115, 0.034], [0.27, -0.04, 0.05, 0.135, 0.034], [0.265, -0.18, 0.06, 0.12, 0.03], [0.255, -0.27, 0.06, 0.045, 0.014]], '#5e2811', '#c77e68', { side: [0, 0.1, 1], flip: true, cup: 0.12 });
      k.tail([[0, 0.64, -0.96, 0.085], [0, 0.68, -1.2, 0.064], [0, 0.78, -1.46, 0.047], [0, 0.92, -1.68, 0.032], [0, 1.02, -1.8, 0.012]], k.o.base, []);
    },
  },
  husky: {
    base: '#4b5164', jawc: '#ffffff', iris: '#8fd6ff', lid: '#4b5164',
    o: { earUp: true, tailUp: true,
      chest: [1.02, 0.4, 0.33, 0.39, 0.42], mid: [1.07, -0.05, 0.3, 0.31, 0.48], rump: [1.08, -0.46, 0.29, 0.29, 0.34],
      F: { x: 0.2, A: [1.0, 0.44], B: [0.7, 0.32], C: [0.24, 0.42], F: [0, 0.52], r: [0.17, 0.115, 0.09], paw: [0.115, 0.09, 0.16] },
      H: { x: 0.2, A: [1.02, -0.48], B: [0.66, -0.32], C: [0.36, -0.7], F: [0, -0.56], r: [0.21, 0.13, 0.08], paw: [0.108, 0.085, 0.155] },
      neck: [1.2, 0.54, 1.54, 0.78, 0.3, 0.26], head: [1.58, 0.84, 1.22], skull: [0.11, 0.07, 0.265, 0.235, 0.26], muz: [-0.01, 0.27, -0.03, 0.5, 0.125, 0.09, 0.026], cheek: [0.16, -0.03, 0.1, 0.13, 0.14, 0.17],
    },
    paint(k) {
      const zig = (x, y, z) => (Math.abs(((z * 7 + 40) % 1) - 0.5) - 0.25) * 0.09;
      k.paint((x, y, z) => Math.max(0.93 - y - (z < -0.3 ? 0.14 : 0) + zig(x, y, z), z - 0.62 + (y - 1.2) * 0.4), '#ffffff');
      k.head((x, y, z) => Math.min(z + 0.3, y + 0.5), k.o.base);
      k.head((x, y, z) => { const a = Math.abs(x), t = Math.min(1, a / 0.1); return Math.min(z + 0.1 + zig(0, 0, y * 1.5), (a < 0.1 ? -0.06 + 0.31 * t * t * (3 - 2 * t) : 0.25 - (a - 0.1) * 1.0) - y); }, '#ffffff'); // a dark peak between white brows
            straightVest(k, -0.5, 0.32, () => 0.93); collar(k, 0.5, 0.055); pawMark(k, 0.06);
    },
    dress(k) {
      k.ear([[0.155, 0.24, 0.04, 0.115, 0.04], [0.175, 0.4, 0.04, 0.1, 0.035], [0.19, 0.53, 0.045, 0.055, 0.028], [0.198, 0.61, 0.05, 0.006, 0.006]], k.o.base, '#f3c9bd', { side: [0.96, -0.12, -0.25], cup: -0.12 });
      k.tail([[0, 1.2, -0.68, 0.1], [0.06, 1.46, -0.84, 0.155], [0.17, 1.7, -0.7, 0.175], [0.28, 1.68, -0.42, 0.15], [0.33, 1.46, -0.28, 0.03]], k.o.base, [[0.62, '#ffffff']]);
      for (let i = 0; i < 8; i++) k.tailTuft(0.16 + i * 0.105, i > 3 ? '#ffffff' : k.o.base, 0.24, 0.09, i % 2 ? 0.5 : -0.5, true);
      for (const [y, x, l] of [[0.88, 0.1, 0.24], [0.78, 0.16, 0.24], [0.8, 0.06, 0.24]]) k.tuft([x, y, -0.5], [0.25, 0, -1], [0.1, -1, -0.4], l, 0.09, '#ffffff');
      for (const [a, y, l] of [[0, 0.95, 0.24], [0.5, 0.98, 0.24], [0, 1.14, 0.24], [0.6, 1.16, 0.24], [1.1, 1.1, 0.24]]) k.tuft([0, y, 0.5], [Math.sin(a), 0, Math.cos(a)], [Math.sin(a) * 0.3, -1, Math.cos(a) * 0.3], l, 0.1, '#ffffff');
      k.htuft([0.16, -0.02, 0.04], [1, 0, -0.1], [0.3, -0.9, -0.6], 0.2, 0.1, '#ffffff'); k.htuft([0.16, 0.06, 0.0], [1, 0, -0.2], [0.35, -0.7, -0.8], 0.18, 0.09, k.o.base);
    },
  },
  bulldog: {
    grid: 0.93,
    base: '#d5a273', jawc: '#4a3634', iris: '#3f2616',
    o: { earUp: true,
      chest: [0.72, 0.3, 0.4, 0.38, 0.38], mid: [0.76, -0.06, 0.33, 0.31, 0.38], rump: [0.76, -0.36, 0.29, 0.29, 0.28],
      F: { x: 0.3, A: [0.68, 0.32], B: [0.44, 0.25], C: [0.18, 0.3], F: [0, 0.38], r: [0.18, 0.13, 0.1], paw: [0.125, 0.09, 0.15] },
      H: { x: 0.21, A: [0.7, -0.34], B: [0.46, -0.22], C: [0.25, -0.46], F: [0, -0.34], r: [0.19, 0.125, 0.085], paw: [0.115, 0.085, 0.145] },
      neck: [0.86, 0.38, 1.12, 0.5, 0.33, 0.29], head: [1.2, 0.56, 1.5],
      skull: [0.1, 0.06, 0.27, 0.215, 0.23], muz: [-0.03, 0.2, -0.035, 0.27, 0.105, 0.1, 0.075], cheek: [0.17, -0.05, 0.1, 0.12, 0.13, 0.15], brow: 0.055, eye: [0.165, 0.105, 0.2, 0.07, 0.55], nose: [0.045, 0.355, 0.062, 0.042, 0.032], jaw: [0.13, 0.05],
      gait: { f: 1.15, A: 0.27, B: 0.3, lift: 0.2, hop: 0.2, flex: 0.18, ear: 0.35, tail: 1 },
    },
    shape: b => [ell('head', b(0.085), b(-0.095, 1), b(0.25, 2), 1.5 * 0.085, 1.5 * 0.1, 1.5 * 0.09, 0.06), con('head', [0, b(0.085, 1), b(0.315, 2)], [b(0.075), b(0.08, 1), b(0.285, 2)], 0.04, 0.03, 0.03)],
    paint(k) {
      k.paint((x, y, z) => Math.min(z - 0.42 - Math.abs(x) * 0.6 + wob(x, y, z, 9) * 0.03, 0.98 - y), CREAM);
      k.head((x, y, z) => Math.min(0.185 - x * x * 2.2 - y, z - 0.15, 0.12 - Math.abs(x)), '#96684a'); k.head((x, y, z) => Math.min(0.165 - x * x * 2.2 - y, z - 0.15, 0.13 - Math.abs(x)), k.o.base);
      k.head((x, y, z) => Math.min(z - 0.17, 0.115 - y - Math.abs(x) * 0.45 + wob(x, y, z, 16) * 0.006, 0.18 - Math.abs(x)), '#4a3634');
      straightVest(k, -0.36, 0.26, () => 0.66); collar(k, 0.42, 0.06); pawMark(k, -0.06, 1.05);
    },
    dress(k) {
      k.ear([[0.17, 0.2, 0.02, 0.1, 0.035], [0.225, 0.33, 0.03, 0.115, 0.032], [0.26, 0.45, 0.035, 0.085, 0.028], [0.275, 0.525, 0.04, 0.02, 0.012]], k.o.base, '#f0b3a6', { side: [0.93, -0.33, -0.15], cup: -0.18 });
      k.tail([[0, 0.92, -0.56, 0.085], [0, 0.95, -0.66, 0.075], [0, 1.0, -0.73, 0.055], [0, 1.03, -0.75, 0.015]], k.o.base, []);
    },
  },
  poodle: {
    grid: 1.06,
    base: '#f7e6dc', jawc: '#f7e6dc', iris: '#3b2417', lid: '#f7e6dc',
    o: {
      chest: [1.12, 0.36, 0.24, 0.32, 0.34], mid: [1.14, -0.06, 0.2, 0.23, 0.44], rump: [1.15, -0.42, 0.21, 0.23, 0.27],
      F: { x: 0.16, A: [1.1, 0.4], B: [0.78, 0.3], C: [0.27, 0.38], F: [0, 0.46], r: [0.13, 0.075, 0.062], paw: [0.082, 0.07, 0.13] },
      H: { x: 0.16, A: [1.1, -0.44], B: [0.74, -0.28], C: [0.42, -0.64], F: [0, -0.5], r: [0.16, 0.09, 0.06], paw: [0.08, 0.07, 0.13] },
      neck: [1.3, 0.48, 1.68, 0.64, 0.19, 0.15], head: [1.72, 0.68, 1.12], skull: [0.1, 0.07, 0.21, 0.2, 0.24], muz: [0.0, 0.26, -0.03, 0.62, 0.095, 0.066, 0.018], cheek: [0.1, -0.01, 0.15, 0.1, 0.1, 0.15], eye: [0.112, 0.115, 0.235, 0.07, 0.45], nose: [0.02, 0.69, 0.055, 0.045, 0.042], jaw: [0.06, 0.034],
      gait: { f: 1, A: 0.48, B: 0.5, lift: 0.46, hop: 0.16, flex: 0.18, ear: 0.8, tail: 1 },
    },
    paint(k) { straightVest(k, -0.56, 0.12, () => 0.98); k.paint((x, y, z) => 0.05 - Math.abs(y - 1.72 - (z - 0.6) * 0.1) - (z > 0.2 ? 0 : 9), k.o.base); pawMark(k, -0.24, 0.85); },
    dress(k) {
      k.drop((x, y, z) => 0.62 - Math.hypot(x / 0.42, (y - 1.16) / 0.48, (z - 0.4) / 0.4)); const c = '#fffaf4', w = (...b) => m => m.bone(...b);
      k.add(k.near(curls([0, 1.16, 0.4], [0.42, 0.48, 0.4], c, 5, 60)));
      k.add(w(['head', 1])(curls(k.H(0, 0.37, 0.0), [0.34, 0.32, 0.33], c, 4, 32, 1)));
      const band = loft([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = i / 8 * Math.PI * 2, q = k.H(Math.sin(a) * 0.2, 0.2 + Math.cos(a) * 0.03, 0.05 + Math.cos(a) * 0.2); return [...q, 0.05, 0.035]; }), 'P', { side: [0, 1, 0], rings: 16, sides: 4 }); k.add(band.bone(['head', 1]));
      for (const s of [1, -1]) for (const a of [0.5, -0.35]) { const q = k.H(s * 0.05, 0.62, -0.22), e = k.H(s * 0.24, 0.62 + a * 0.24, -0.24); k.add(loft([[...q, 0.03, 0.03], [(q[0] + e[0]) / 2, (q[1] + e[1]) / 2 + 0.01, q[2], 0.085, 0.04], [...e, 0.1, 0.03]], 'P', { side: [0, 1, 0], rings: 4, sides: 6 }).bone(['head', 1])); }
      k.add(cap(k.H(0, 0.62, -0.23), [0, 0, -1], 0.06, Math.PI, CREAM, 5, 8).bone(['head', 1]));
      k.ear([[0.15, 0.17, 0.02, 0.08, 0.05], [0.24, 0.06, 0.03, 0.12, 0.075], [0.265, -0.1, 0.04, 0.15, 0.085], [0.265, -0.25, 0.04, 0.15, 0.08], [0.26, -0.36, 0.04, 0.05, 0.03]], c, null, { side: [0, 0.1, 1], cup: 0 });
      k.both(curls([0.16, 0.2, 0.42], [0.145, 0.15, 0.15], c, 3, 22, 2).bone(['fl3', 0.45], ['fl2', 0.55])); k.both(curls([0.16, 0.36, -0.62], [0.15, 0.17, 0.16], c, 3, 22, 3).bone(['hl3', 0.75], ['hl2', 0.25]));
      k.both(curls([0.17, 1.13, -0.56], [0.17, 0.2, 0.2], c, 3, 22, 4).bone(['rump', 0.75], ['hl1', 0.25]));
      k.tail([[0, 1.3, -0.6, 0.045], [0, 1.48, -0.7, 0.036], [0, 1.66, -0.76, 0.034], [0, 1.8, -0.78, 0.03]], k.o.base, []); k.add(curls([0, 1.92, -0.79], [0.2, 0.2, 0.2], c, 4, 26, 5).bone(['tail3', 1]));
    },
  },
  golden: {
    grid: 1.05,
    base: '#e2ab5e', jawc: '#f5d7a3', iris: '#4a2812',
    o: {
      chest: [1.0, 0.42, 0.34, 0.4, 0.42], mid: [1.05, -0.05, 0.31, 0.32, 0.5], rump: [1.07, -0.5, 0.3, 0.3, 0.35],
      F: { x: 0.2, A: [1.0, 0.44], B: [0.7, 0.32], C: [0.24, 0.42], F: [0, 0.52], r: [0.17, 0.12, 0.092], paw: [0.118, 0.092, 0.165] },
      H: { x: 0.2, A: [1.02, -0.5], B: [0.66, -0.34], C: [0.36, -0.72], F: [0, -0.58], r: [0.21, 0.13, 0.082], paw: [0.11, 0.088, 0.16] },
      neck: [1.16, 0.56, 1.5, 0.82, 0.29, 0.25], head: [1.54, 0.86, 1.28], skull: [0.12, 0.07, 0.28, 0.245, 0.26], muz: [0.0, 0.28, -0.02, 0.5, 0.145, 0.115, 0.045], cheek: [0.15, -0.02, 0.14, 0.13, 0.14, 0.17], nose: [0.055, 0.6, 0.075, 0.055, 0.05], jaw: [0.115, 0.05],
    },
    paint(k) {
      const c = '#f7dba6';
      k.paint((x, y, z) => Math.max(0.78 - y + wob(x, y, z, 10) * 0.04 - (z < -0.2 ? 0.3 : 0), Math.min(z - 0.58 + (y - 1.1) * 0.3, 1.4 - y)), c);
      k.head((x, y, z) => Math.min(z - 0.24, 0.05 - y - Math.max(0, 0.34 - z) * 0.5 + (Math.abs(x) < 0.05 ? 0.02 : 0)), c);
      straightVest(k, -0.55, 0.34, () => 0.92); collar(k, 0.5, 0.055); pawMark(k, -0.16);
    },
    dress(k) {
      const c = k.o.base, f = '#f7dba6';
      k.ear([[0.17, 0.22, 0.03, 0.09, 0.034], [0.275, 0.17, 0.05, 0.125, 0.038], [0.305, 0.03, 0.08, 0.135, 0.038], [0.3, -0.1, 0.1, 0.1, 0.03], [0.29, -0.19, 0.11, 0.02, 0.012]], '#c98a3e', '#e8ab8c', { side: [0, 0.15, 1], flip: true, cup: 0.12 });
      k.tail([[0, 1.18, -0.7, 0.085], [0, 1.2, -0.98, 0.085], [0, 1.26, -1.28, 0.085], [0, 1.4, -1.56, 0.07], [0, 1.54, -1.74, 0.012]], c, []);
      for (let i = 0; i < 10; i++) k.tailTuft(0.06 + i * 0.09, f, 0.46 - Math.abs(i - 4) * 0.03, 0.14, 0, false, true);
      for (const [a, y, z, l] of [[0, 0.96, 0.52, 0.34], [0.5, 0.98, 0.5, 0.32], [1.0, 1.02, 0.48, 0.3], [0.25, 1.16, 0.55, 0.3], [0.8, 1.18, 0.55, 0.3], [0, 0.82, 0.45, 0.28], [0.55, 0.84, 0.44, 0.26]]) k.tuft([0, y, z], [Math.sin(a), -0.05, Math.cos(a)], [Math.sin(a) * 0.35, -1, Math.cos(a) * 0.3], l, 0.1, f);
      for (const [y, x, l] of [[1.0, 0.1, 0.3], [0.88, 0.16, 0.32], [0.76, 0.15, 0.28], [0.92, 0.05, 0.32], [0.8, 0.07, 0.28]]) k.tuft([x, y, -0.5], [0.25, 0, -1], [0.1, -1, -0.5], l, 0.09, f);
      for (const z of [0.2, 0.0, -0.2]) k.tuft([0.1, 0.95, z], [0.3, -1, 0], [0.1, -0.9, -0.8], 0.26, 0.09, f);
      for (const y of [0.74, 0.62, 0.5, 0.38]) k.tuft([0.2, y, 0.34], [0.1, 0, -1], [0.05, -1, -0.6], 0.22, 0.055, f);
      k.htuft([0.12, -0.1, 0.05], [1, -0.5, 0], [0.3, -1, -0.4], 0.2, 0.09, f);
    },
  },
  dalmata: {
    grid: 0.93,
    base: '#fffdf8', jawc: '#fffdf8', iris: '#5b3a1d', lid: '#fffdf8',
    o: {
      chest: [1.08, 0.4, 0.26, 0.37, 0.38], mid: [1.14, -0.04, 0.22, 0.25, 0.48], rump: [1.15, -0.48, 0.23, 0.25, 0.31],
      F: { x: 0.165, A: [1.08, 0.44], B: [0.76, 0.32], C: [0.26, 0.42], F: [0, 0.51], r: [0.14, 0.088, 0.066], paw: [0.09, 0.08, 0.145] },
      H: { x: 0.165, A: [1.1, -0.48], B: [0.72, -0.3], C: [0.39, -0.7], F: [0, -0.55], r: [0.18, 0.1, 0.06], paw: [0.086, 0.075, 0.14] },
      neck: [1.28, 0.54, 1.64, 0.78, 0.2, 0.155], head: [1.68, 0.82, 1.15], skull: [0.11, 0.07, 0.235, 0.22, 0.26], muz: [0.0, 0.27, -0.03, 0.55, 0.125, 0.095, 0.03], cheek: [0.11, -0.01, 0.15, 0.11, 0.12, 0.16], eye: [0.122, 0.125, 0.258, 0.074, 0.42],
    },
    paint(k) {
      let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647, S = [], m = k.m;
      for (let i = 0; i < 900 && S.length < 85; i++) { const j = (r() * m.size | 0) * 3, x = m.p[j], y = m.p[j + 1], z = m.p[j + 2], hd = y > 1.5 && z > 0.6, q = (hd || y < 0.6 ? 0.036 : 0.05) + r() * (hd || y < 0.6 ? 0.016 : 0.045);
        if (y < 0.1 || (hd && Math.hypot(Math.abs(x) - 0.14, y - 1.824, z - 1.117) < 0.17)) continue; if (y > 1.05 && z > -0.44 && z < 0.27) continue; if (S.every(o => Math.hypot(o[0] - x, o[1] - y, o[2] - z) > o[3] + q + 0.045)) S.push([x, y, z, q]); }
      k.paint((x, y, z) => { let b = -1; for (const o of S) { const a = x - o[0], c = y - o[1], e = z - o[2]; if (a < 0.2 && a > -0.2 && c < 0.2 && c > -0.2 && e < 0.2 && e > -0.2) { const d = o[3] * (1 + 0.14 * Math.sin(Math.atan2(c, a + e) * 3 + o[0] * 40)) - Math.sqrt(a * a + c * c + e * e); if (d > b) b = d; } } return b; }, '#24212b', { slide: 0.18 });
      straightVest(k, -0.5, 0.32, () => 0.98); collar(k, 0.42); bandana(k, 1.32, 0.42, 0.24); pawMark(k, -0.16, 0.95);
    },
    dress(k) {
      k.ear([[0.16, 0.235, 0.0, 0.08, 0.03], [0.245, 0.265, 0.02, 0.105, 0.03], [0.3, 0.17, 0.05, 0.115, 0.03], [0.3, 0.04, 0.08, 0.075, 0.024], [0.285, -0.05, 0.1, 0.012, 0.01]], '#24212b', '#e8b0a4', { side: [0, 0.2, 1], flip: true, cup: 0.12 });
      k.tail([[0, 1.24, -0.7, 0.06], [0, 1.26, -0.98, 0.048], [0, 1.36, -1.24, 0.04], [0, 1.54, -1.44, 0.03], [0, 1.68, -1.52, 0.01]], k.o.base, [[-1, '#24212b', u => 0.035 - Math.abs(((u * 4.3 + 0.3) % 1) - 0.5) * 0.16]]);
    },
  },
};

// ---- Building ------------------------------------------------------------------------------------
const built = {};
function buildDog(breed) {
  const spec = DOG[breed], o = { ...STD, ...spec.o, base: spec.base }, P = [], hs = o.head[2], H = (x, y, z) => [x * hs, o.head[0] + y * hs, o.head[1] + z * hs], pieces = [], F = o.F, R = o.H;
  P.push(ell('chest', 0, o.chest[0], o.chest[1], ...o.chest.slice(2)), ell('trunk', 0, o.mid[0], o.mid[1], ...o.mid.slice(2), 0.16), ell('rump', 0, o.rump[0], o.rump[1], ...o.rump.slice(2), 0.16));
  P.push(con('neck', [0, o.neck[0], o.neck[1]], [0, o.neck[2], o.neck[3]], o.neck[4], o.neck[5], 0.16));
  P.push(ell('head', ...H(0, o.skull[0], o.skull[1]), ...o.skull.slice(2).map(v => v * hs), 0.1));
  P.push(con('head', H(o.muz[6], o.muz[0], o.muz[1]), H(o.muz[6] * 0.7, o.muz[2], o.muz[3]), o.muz[4] * hs, o.muz[5] * hs, 0.09), ell('head', ...H(o.cheek[0], o.cheek[1], o.cheek[2]), ...o.cheek.slice(3).map(v => v * hs), 0.1));
  P.push(ell('head', ...H(o.eye[0] - 0.01, o.eye[1] + 0.085, o.eye[2] - 0.05), 0.09 * hs, o.brow * hs, 0.07 * hs, 0.05));
  if (spec.shape) P.push(...spec.shape((v, a = 0) => (a ? o.head[a - 1] : 0) + v * hs));
  const leg = (L, n) => {
    const x = L.x, [r0, r1, r2] = L.r, j = q => [x, L[q][0], L[q][1]], paw = L.paw, fore = n === 'f';
    P.push(fore ? ell(n + 'l1', x * 0.9, L.A[0] - r0 * 0.4, L.A[1] - 0.02, r0 * 0.85, r0 * 1.35, r0 * 1.15, 0.12) : ell(n + 'l1', x * 0.92, L.A[0] - r0 * 0.45, L.A[1] + 0.02, r0 * 0.8, r0 * 1.35, r0 * 1.2, 0.12));
    P.push(con(n + 'l1', [x * 0.95, L.A[0], L.A[1]], j('B'), r0 * 0.75, r1, 0.08), con(n + 'l2', j('B'), j('C'), r1, r2, 0.05));
    const py = paw[1] * 0.8, z = L.F[1] - paw[2] * 0.45; P.push(con(n + 'l3', j('C'), [x, py + 0.02, z - paw[2] * 0.2], r2, r2 * 0.98, 0.04), ell(n + 'l3', x, py, z, paw[0] * 0.92, paw[1], paw[2], 0.05));
    for (const [t, f] of [[-0.62, 0.5], [-0.21, 0.72], [0.21, 0.72], [0.62, 0.5]]) P.push(ell(n + 'l3', x + t * paw[0], py * 0.8, z + paw[2] * f, paw[0] * 0.27, paw[1] * 0.68, paw[2] * 0.42, 0.018));
  };
  leg(F, 'f'); leg(R, 'h');
  const top = o.head[0] + 0.46 * hs, zn = H(0, 0, o.muz[3] + 0.16)[2], hx = 0.36 * hs, hz = H(0, 0, -0.12)[2], G = spec.grid || 1;
  const m = skinField(P, { x: [[0, 0.36, 0.056 * G], [0.36, 0.6, 0.075 * G]], y: [[-0.13, 0.19, 0.054 * G], [0.19, o.head[0] - 0.24 * hs, 0.1 * G], [o.head[0] - 0.24 * hs, top, 0.052 * G]], z: [[o.rump[1] - o.rump[4] - 0.1, hz, 0.082 * G], [hz, zn, 0.052 * G]] });
 
  const cast = (from, dir) => { const d = V3.norm(dir); let t = 0; for (let i = 0; i < 40; i++) { const f = field(P, ...V3.mad(from, d, t)); if (Math.abs(f) < 0.001) break; t -= f * 0.6; } const p = V3.mad(from, d, t), f = field(P, ...p), e = 0.01; return { p, n: V3.norm([field(P, p[0] + e, p[1], p[2]) - f, field(P, p[0], p[1] + e, p[2]) - f, field(P, p[0], p[1], p[2] + e) - f]) }; };
  const k = {
    o, P, H, cast, m, paint: (f, c, opt) => m.paint(f, c, opt), head: (f, c) => m.paint((x, y, z) => { const X = x / hs, Y = (y - o.head[0]) / hs, Z = (z - o.head[1]) / hs; return Math.min(f(X, Y, Z), Y + 0.45, Z + 0.35); }, c),
    drop: f => { const t = [], c = []; for (let i = 0; i < m.c.length; i++) if (![0, 1, 2].every(j => { const v = m.t[i * 3 + j] * 3; return f(m.p[v], m.p[v + 1], m.p[v + 2]) > 0; })) { t.push(m.t[i * 3], m.t[i * 3 + 1], m.t[i * 3 + 2]); c.push(m.c[i]); } m.t = t; m.c = c; },
    add: q => { pieces.push(q); return q; }, both: q => { pieces.push(q, q.mirror()); },
    near: q => { // bones by nearness; the middle belongs to both sides, cloth moves with the skin under it
      const w = new Float32Array(NB), n = q.size; q.w = new Float32Array(n * NB);
      for (let i = 0; i < n; i++) { let c = i; while (q.from.has(c)) c = q.from.get(c); const x = q.p[c * 3]; w.fill(0); weigh(P, Math.abs(x), q.p[c * 3 + 1], q.p[c * 3 + 2], w, 0); for (let j = 0; j < NB; j++) if (w[j]) { const a = i * NB; if (x > 1e-5) q.w[a + j] = w[j]; else if (x < -1e-5) q.w[a + FLIP[j]] = w[j]; else { q.w[a + j] += w[j] / 2; q.w[a + FLIP[j]] += w[j] / 2; } } }
      return q; },
    lock(p, n, flow, len, w, col, wf) { const d = V3.norm(V3.mad(V3.norm(flow), n, 0.32)), e = V3.norm(V3.mad(V3.norm(flow), n, 0.02)), s = V3.norm(V3.cross(d, n)), a = V3.mad(p, n, -w * 0.45), b = V3.mad(a, d, len * 0.42), c = V3.mad(b, e, len * 0.58);
      return loft([[...a, w * 0.75, w * 0.4], [...b, w, w * 0.42], [...V3.mad(b, e, len * 0.32), w * 0.6, w * 0.28], [...c, 0.003, 0.003]], col, { side: s, rings: 3, sides: 4, soft: n }).weights((() => { let v0 = null; return v => { if (v0) v.set(v0); else { wf(v); v0 = v; } }; })()); },
    tuft(from, dir, flow, len, w, col) { const h = cast(from, dir), q = k.lock(h.p, h.n, flow, len, w, col, v => weigh(P, ...h.p, v, 0)); if (from[0] === 0 && dir[0] === 0) k.add(q); else k.both(q); },
    htuft(at, dir, flow, len, w, col) { const h = cast(H(...at), dir); k.both(k.lock(h.p, h.n, flow, len * hs, w * hs, col, v => { v[BI.head] = 1; })); },
    ear(pts, col, inner, { side, flip = false, cup = 0 }) { const q = loft(pts.map(a => [...H(a[0], a[1], a[2]), a[3] * hs, a[4] * hs]), col, { side, rings: 8, sides: 10, cup }); 
      if (inner) q.paint((x, y, z, u, s) => Math.min((flip ? -s : s) - 0.45, 0.86 - u, u - 0.1), inner); q.weights((w, u) => { const t = Math.max(0, Math.min(1, (u - 0.3) / 0.35)); w[BI.earL] = 1 - t; w[BI.earL2] = t; }); k.both(q); o.earAt = H(pts[0][0], pts[0][1], pts[0][2]); const e = pts[pts.length >> 1]; o.earMid = H(e[0], e[1], e[2]); },
    tail(pts, col, marks) { o.tailPts = pts; const q = loft(pts.map(a => [a[0], a[1], a[2], a[3], a[3]]), col, { side: [1, 0, 0], rings: 11, sides: 8 }); for (const [u0, c, f] of marks) q.paint((x, y, z, u) => (f ? f(u) : u - u0 + Math.sin(Math.atan2(y - 1, x * 3) * 5) * 0.02), c); q.weights((w, u) => k.tw(w, u)); k.add(q); },
    tw(w, u) { const a = Math.max(0, Math.min(2, u * 3 - 0.35)); if (a < 1) { w[BI.tail] = 1 - a; w[BI.tail2] = a; } else { w[BI.tail2] = 2 - a; w[BI.tail3] = a - 1; } },
    tailTuft(u, col, len, w, sx = 0, out = false, one = false) { const T = o.tailPts, f = Math.min(u, 0.999) * (T.length - 1), i = f | 0, t = f - i, L = q => T[i][q] + (T[i + 1][q] - T[i][q]) * t, p = [L(0), L(1), L(2)], d = V3.norm(V3.sub(T[i + 1], T[i])), r = L(3);
      const down = V3.norm(V3.cross(d, [1, 0, 0])), wf = v => k.tw(v, u); // down: under the tail
      const put = (n, fl) => k.add(k.lock(V3.mad(p, n, r * (one ? 1 : 0.7)), n, fl, len, w, col, wf));
      if (one) { for (const s of [-1, 1]) put(V3.norm([s * 0.35, down[1] < 0 ? down[1] : -down[1], down[1] < 0 ? down[2] : -down[2]]), [s * 0.1, -0.5 + d[1] * 0.6, d[2] * 1.2]); return; }
      if (out) { for (const s of [-1, 1]) put(V3.norm([s, sx * down[1], sx * down[2]]), [d[0] + s * 0.45, d[1], d[2]]); return; }
      for (const s of [-1, 1]) put(V3.norm([s * 0.8, -0.5, 0]), [d[0] + s * 0.18, d[1] - 0.45, d[2]]); put([0, 0.3, 0], [0, d[1] + 0.12, d[2]]); },
  };
  spec.paint(k); k.paint((x, y, z) => 0.012 - y, '#4d3b42'); // the last one: pads
  // Face: dark rims, eyes with a light in them, lids, nose, jaw and tongue
  const [ex, ey, ez, er, ya] = o.eye, E = H(ex, ey, ez), r = er * hs, look = [Math.sin(ya), 0.04, Math.cos(ya)], hd = q => q.bone(['head', 1]);
  k.paint((x, y, z) => r * 1.2 - Math.hypot(Math.abs(x) - E[0], y - E[1], z - E[2]), INK);
  const iris = spec.iris, turn = (a, b) => V3.norm([Math.sin(ya + a), b, Math.cos(ya + a)]);
  k.both(hd(cap(E, look, r, 1.6, '#fffdf6', 3, 12))); k.both(hd(cap(E, look, r * 1.012, 0.98, INK, 2, 14))); k.both(hd(cap(E, look, r * 1.022, 0.86, iris, 2, 14))); k.both(hd(cap(E, look, r * 1.034, breed === 'husky' ? 0.42 : 0.56, '#120e16', 2, 12)));
  for (const s of [1, -1]) { const e = [E[0] * s, E[1], E[2]], g = (a, b) => { const q = turn(a * s, b); return [q[0] * s, q[1], q[2]]; }; k.add(hd(cap(e, g(-0.32, 0.42), r * 1.04, 0.24, '#ffffff', 1, 8))); k.add(hd(cap(e, g(0.3, -0.28), r * 1.04, 0.12, '#ffffff', 1, 6))); }
  k.both(cap(E, [look[0] * 0.1, 1, -0.55], r * 1.1, 1.2, spec.lid || o.base, 3, 11).bone(['lids', 1]));
  const [ny, nz, nw, nh, nl] = o.nose, no = H(0, ny, nz); k.add(hd(cap(no, [0, 0, 1], hs, Math.PI, INK, 6, 10, [nw, nh, nl]))); k.add(hd(cap(V3.mad(no, [0, nh * 0.55 * hs, nl * 0.62 * hs], 1), [0, 0.8, 0.6], hs, 1.5, '#8d8798', 2, 8, [nw * 0.35, nh * 0.22, nl * 0.25])));
  const [jw, jt] = o.jaw, mz = o.muz, jy = mz[2] - mz[5] - 0.012, jz = mz[3] + mz[5] * 0.42;
  const jaw = loft([[0, -0.07, 0.12, jw * 0.9, jt], [0, jy + 0.01, mz[1], jw * 1.05, jt], [0, jy, (mz[1] + jz) / 2, jw, jt], [0, jy + 0.005, jz - 0.02, jw * 0.8, jt * 0.9], [0, jy + 0.01, jz + 0.02, jw * 0.3, jt * 0.4]].map(a => [...H(a[0], a[1], a[2]), a[3] * hs, a[4] * hs]), spec.jawc, { rings: 8, sides: 10 });
  jaw.paint((x, y, z, u, s) => -s - 0.35, MOUTH); k.add(jaw.bone(['jaw', 1]));
  const tz = jz - 0.03; k.add(loft([[0, jy + 0.03, tz - 0.2, 0.05, 0.012], [0, jy + 0.045, tz - 0.03, 0.055, 0.014], [0.012, jy + 0.04, tz + 0.06, 0.055, 0.014], [0.02, jy - 0.03, tz + 0.1, 0.056, 0.014], [0.022, jy - 0.13, tz + 0.1, 0.03, 0.01]].map(a => [...H(a[0], a[1], a[2]), a[3] * hs * (0.6 + jw * 4), a[4] * hs]), TONGUE, { rings: 9, sides: 8 }).weights((w, u) => { w[BI.jaw] = u < 0.25 ? 1 : 0; w[BI.tongue] = u < 0.25 ? 0 : 1; }));
  k.near(m); spec.dress(k); pieces.push(m);
  // Joints
  const T = o.tailPts, tp = u => { const f = u * (T.length - 1), i = Math.min(T.length - 2, f | 0), t = f - i; return [0, 1, 2].map(q => T[i][q] + (T[i + 1][q] - T[i][q]) * t); }, by = o.mid[0], J = new Array(NB), S = (n, p) => { J[BI[n]] = p; };
  S('body', [0, by, 0]); S('trunk', [0, by, 0]); S('chest', [0, by + 0.04, 0.1]); S('rump', [0, by + 0.04, -0.12]); S('neck', [0, o.neck[0] - 0.02, o.neck[1] - 0.08]); S('head', H(0, 0, 0)); S('jaw', H(0, -0.06, 0.14)); S('lids', [0, E[1], E[2]]); S('tongue', H(0, jy + 0.04, tz - 0.02));
  S('earL', o.earAt); S('earL2', o.earMid); S('tail', tp(0.03)); S('tail2', tp(0.36)); S('tail3', tp(0.68));
  for (const [n, L] of [['fl', F], ['hl', R]]) { S(n + '1', [L.x, ...L.A]); S(n + '2', [L.x, ...L.B]); S(n + '3', [L.x, ...L.C]); }
  for (let i = 0; i < NB; i++) if (!J[i]) { const q = J[FLIP[i]]; J[i] = [-q[0], q[1], q[2]]; }
  // One geometry; a point shared by two colours is doubled
  const pos = [], nor = [], si = [], sw = [], sh = [], cs = [], idx = [], pal = [], pi = new Map();
  for (const q of pieces) {
    const seen = new Int32Array(q.size * 24).fill(-1), w = q.w;
    for (let i = 0; i < q.c.length; i++) {
      let c = pi.get(q.c[i]); if (c === undefined) { c = pal.length; pal.push(q.c[i] === 'base' ? o.base : q.c[i]); pi.set(q.c[i], c); }
      for (let j = 0; j < 3; j++) {
        const v = q.t[i * 3 + j], key = v * 24 + c; let g = seen[key];
        if (g < 0) {
          g = cs.length; seen[key] = g; cs.push(c); sh.push(0.6 + 0.4 * q.a[v]); pos.push(q.p[v * 3], q.p[v * 3 + 1], q.p[v * 3 + 2]); nor.push(q.n[v * 3], q.n[v * 3 + 1], q.n[v * 3 + 2]);
          const at = si.length, o4 = v * NB; si.push(0, 0, 0, 0); sw.push(0, 0, 0, 0); // the four strongest bones
          for (let n = 0; n < NB; n++) { let e = w[o4 + n]; if (e <= sw[at + 3]) continue; let b = 3; while (b > 0 && sw[at + b - 1] < e) { sw[at + b] = sw[at + b - 1]; si[at + b] = si[at + b - 1]; b--; } sw[at + b] = e; si[at + b] = n; }
          const s = sw[at] + sw[at + 1] + sw[at + 2] + sw[at + 3] || 1; for (let b = 0; b < 4; b++) sw[at + b] /= s;
        }
        idx.push(g);
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx);
  // Numbers the legs' reach needs, all in the plane the dog runs in: [y, z]
  const limb = (L, q) => { const a = (u, v) => [L[v][0] - L[u][0], L[v][1] - L[u][1]], p = J[BI[q]], u = a('A', 'B'), v = a('B', 'C'), d = a('A', 'C'), A = w => Math.atan2(w[1], w[0]); let s = A(u) - A(d); s = Math.atan2(Math.sin(s), Math.cos(s));
    return { x: L.x, oy: L.A[0] - p[1], oz: L.A[1] - p[2], l1: Math.hypot(...u), l2: Math.hypot(...v), a1: A(u), a2: A(v), bend: s < 0 ? -1 : 1, fy: L.F[0], fz: L.F[1], cy: L.C[0] - L.F[0], cz: L.C[1] - L.F[1] }; };
  return { o, g, J, cs, sh, pal, fore: limb(F, 'chest'), hind: limb(R, 'rump'), py: J[BI.chest][1] - by, cz: J[BI.chest][2], rz: J[BI.rump][2], by, reach: 0 };
}
const furMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const starGeo = (() => { const b = new Bake(Infinity); for (let i = 0; i < 4; i++) for (const s of [0, Math.PI]) b.add('cone4', '#ffe14d', [Math.sin(i * 1.57) * 0.75, s ? -0.1 : 0.1, Math.cos(i * 1.57) * 0.75], [0.24, 0.24, 0.24], [s, 0, 0]); return b.mesh().geometry; })();
/** A dog of this breed in this player's colours; its feet stand at root's height and it looks along +z. */
function makeDog(breed, slot) {
  const B = built[breed] || (built[breed] = buildDog(breed)), g = new THREE.BufferGeometry(), root = group(), C = B.pal.map(c => new THREE.Color(c === 'W' ? CREAM : c === 'P' ? COL.p[slot] : c === 'D' ? COL.pDark[slot] : c)), col = new Float32Array(B.cs.length * 3);
  for (let i = 0; i < B.cs.length; i++) { const c = C[B.cs[i]], s = B.sh[i]; col[i * 3] = c.r * s; col[i * 3 + 1] = c.g * s * (0.94 + 0.06 * s); col[i * 3 + 2] = c.b * s; }
  for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(n, B.g.attributes[n]); g.setIndex(B.g.index); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const b = BN.map((n, i) => { const q = new THREE.Bone(), a = B.J[i], p = PARENT[i] < 0 ? [0, 0, 0] : B.J[PARENT[i]]; q.name = n; q.rotation.order = 'YXZ'; q.position.set(a[0] - p[0], a[1] - p[1], a[2] - p[2]); return q; });
  b.forEach((q, i) => (PARENT[i] < 0 ? root : b[PARENT[i]]).add(q)); root.updateMatrixWorld(true);
  const mesh = new THREE.SkinnedMesh(g, furMat); mesh.castShadow = mesh.receiveShadow = true; mesh.bind(new THREE.Skeleton(b)); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 4); root.add(mesh);
  const stars = group(root, 0, 2, 0); stars.add(new THREE.Mesh(starGeo, furMat)); stars.visible = false;
  const j = {}; BN.forEach((n, i) => { j[n] = b[i]; });
  return { root, body: j.body, head: j.head, ears: [j.earR, j.earL], tail: j.tail, tongue: j.tongue, legs: [j.fr1, j.fl1, j.hr1, j.hl1], stars, mesh, j, B, breed, base: B.by, legJ: [[j.fr1, j.fr2, j.fr3], [j.fl1, j.fl2, j.fl3], [j.hr1, j.hr2, j.hr3], [j.hl1, j.hl2, j.hl3]] };
}

// ---- Movement --------------------------------------------------------------------------------------
const NOPOSE = {};
// Bends one leg so its toes reach (fy, fz); hy, hz: its top joint; up: the turn of what it hangs from; heel: how far the heel is lifted
function reachLeg(L, J, hy, hz, up, fy, fz, heel, splay) {
  const c = Math.cos(heel), s = Math.sin(heel), Y = fy + L.cy * c - L.cz * s - hy, Z = fz + L.cy * s + L.cz * c - hz, a = Math.atan2(Z, Y);
  const d = Math.max(Math.abs(L.l1 - L.l2) + 0.02, Math.min((L.l1 + L.l2) * 0.997, Math.sqrt(Y * Y + Z * Z)));
  const k = a + L.bend * Math.acos(Math.max(-1, Math.min(1, (L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d))));
  const t1 = k - L.a1, t2 = Math.atan2(d * Math.sin(a) - L.l1 * Math.sin(k), d * Math.cos(a) - L.l1 * Math.cos(k)) - L.a2;
  J[0].rotation.set(t1 - up, 0, splay); J[1].rotation.x = t2 - t1; J[2].rotation.x = heel - t2;
}
/** Poses a dog. phase: gallop in radians; k: speed 0 to about 1.3; o: lean -1.3..1.3, tumble 1 to 0, sink 0..1, and howl, dig, bark, ram, prance, shake, slip 0..1. */
function poseDog(m, phase, k, o = NOPOSE) {
  const S = Math.sin, C = Math.cos, B = m.B, G = B.o.gait, j = m.j, run = Math.min(1, k * 1.5), still = 1 - run, p = phase * (1 + (G.f - 1) * run), q = phase; // q: slow clock when the dog stands
  const lean = o.lean || 0, howl = o.howl || 0, dig = o.dig || 0, bark = o.bark || 0, ram = o.ram || 0, pr = o.prance || 0, slip = o.slip || 0, sink = o.sink || 0, t = o.tumble || 0, now = performance.now() * 0.001;
  const u = 1 - t, roll = t > 0 ? Math.min(1, u * 1.7) : 1, air = t > 0 ? S(roll * Math.PI) : 0, shake = Math.max(o.shake || 0, t > 0 && u > 0.6 ? Math.min(1, (u - 0.6) * 8, t * 6) : 0), sh = S(now * 42) * shake;
  const fast = run * (0.75 + 0.25 * Math.min(1.3, k)), hop = G.hop * fast * (1 - ram * 0.6) * (1 - slip * 0.8), arc = C(p); // arc 1: gathered, -1: stretched
  // Back: bends under when gathered, hollows when stretched
  const flex = arc * G.flex * fast * (1 - 0.6 * pr), low = 0.06 * fast + 0.08 * ram + 0.14 * slip + 0.05 * dig, breath = S(q * 1.2) * 0.008 * still;
  const pitch = S(p + 0.5) * 0.045 / (B.fore.oz + B.cz) * fast + dig * 0.34 + ram * 0.1 - howl * 0.06 - bark * 0.05 - pr * 0.05, cp = flex * 0.75 + ram * 0.06 - howl * 0.12, rp = -flex, ty = hop * (0.5 - 0.5 * C(2 * p - 0.7)) - low * B.by + breath + (B.fore.oz * S(cp) + B.hind.oz * S(rp)) * 0.5; // the arch lifts the back, not lowers the ends
  const lz = lean * 0.2 + sh * 0.2 + S(p * 0.5) * 0.12 * slip;
  j.body.rotation.set(0, 0, lz); j.body.position.set(-B.by * S(lz), B.by * C(lz), 0);
  if (t > 0) { j.body.position.y += air * 1.35; j.body.rotation.x = roll * Math.PI * 2; }
  if (sink) { j.body.position.y -= sink * (B.by + 0.1) * 0.82; j.body.rotation.x -= 0.7 * sink; }
  j.trunk.position.y = ty; j.trunk.rotation.set(pitch, sh * 0.12, 0); j.chest.rotation.set(cp, -lean * 0.1 + S(p * 0.5) * 0.16 * slip, sh * 0.12); j.rump.rotation.set(rp, lean * 0.12 - S(p * 0.5) * 0.2 * slip + dig * S(q * 3) * 0.08, -sh * 0.2);
  // Legs
  const cy = C(pitch), sy = S(pitch);
  for (let i = 0; i < 4; i++) {
    const fore = i < 2, L = fore ? B.fore : B.hind, sx = i % 2 ? 1 : -1, w = pitch + (fore ? cp : rp), pz = fore ? B.cz : B.rz, a = B.py + L.oy * C(w - pitch) - L.oz * S(w - pitch), b = pz + L.oy * S(w - pitch) + L.oz * C(w - pitch);
    const hy = B.by + ty + a * cy - b * sy, hz = a * sy + b * cy;
    const f = p + (fore ? Math.PI : 0) + sx * (0.28 + pr * (fore ? 1.2 : 1.0)) * (fore ? 1 : 0.7) - 0.25, amp = (fore ? G.A : G.B) * fast * (1 - 0.35 * pr), sw = Math.max(0, 0.3 - S(f)) / 1.3;
    let fz = L.fz + C(f) * amp * (fore ? 1.05 : 1) - (fore ? 0.02 : -0.04) * fast, fy = L.fy + sw * G.lift * fast * (1 + 0.9 * pr), heel = Math.max(0, S(-f - (fore ? 0.5 : 0.1))) * (fore ? 1.2 : 1) * fast * (1 - 0.2 * pr), spl = 0;
    if (dig && fore) { const e = S(q * (still > 0.5 ? 9 : 1.3) + sx * 1.57); fz += (L.fz + 0.08 + e * 0.2 - fz) * dig; fy += (L.fy + 0.1 + C(q * (still > 0.5 ? 9 : 1.3) + sx * 1.57) * 0.12 - fy) * dig; heel += (0.35 - heel) * dig; }
    if (slip) { const e = S(p * 0.5 + i * 2.1); fz += ((fore ? 0.2 : -0.16) * B.by + L.fz + e * 0.12 - fz) * slip * 0.85; fy *= 1 - 0.8 * slip; heel *= 1 - slip; spl = sx * (0.34 + 0.14 * e) * slip; }
    if (t > 0) { const e = air * 0.85; fz += (hz + (fore ? 0.22 : -0.02) + S(now * 17 + i * 1.7) * 0.12 - fz) * e; fy += (hy - (L.l1 + L.l2) * 0.62 - fy) * e; heel += (0.9 - heel) * e; }
    if (sink) { const e = S(q * 5 + sx * 1.57) * 0.1; fy += (hy - (fore ? 0.1 : 0.55) * (L.l1 + L.l2) + e - fy) * sink; fz += (hz + (fore ? 0.75 * (L.l1 + L.l2) : 0.1) - e - fz) * sink; heel *= 1 - sink; }
    fy += sx * L.x * Math.tan(lz) * -1 * (t > 0 || sink ? 0 : 1); // the ground stays flat under a leaning dog
    reachLeg(L, m.legJ[i], hy, hz, w, fy, fz, heel, spl);
  }
  // Head: stays level while the back works
  const nod = S(p + 0.9) * 0.07 * fast, yap = bark * Math.abs(S(q * (still > 0.5 ? 6 : 1.1))), level = -(pitch + cp) * 0.6;
  j.neck.rotation.set(level + 0.28 * fast * (1 - pr) + nod - howl * 0.5 + ram * 0.45 * Math.min(1, B.o.head[0] / 1.5) - yap * 0.18 - pr * 0.18 + dig * 0.15 + S(q * 0.8) * 0.02 * still, -lean * 0.16, sh * 0.1);
  j.head.rotation.set(level * 0.6 - 0.16 * fast - nod * 0.6 - howl * 0.62 + ram * 0.2 - yap * 0.15 + pr * 0.05 + dig * 0.2 + sink * 0.3, -lean * 0.24 + S(q * 0.23) * 0.22 * still * (1 - howl) * (1 - ram) + sh * 0.25, lean * -0.08 + S(q * 0.31 + 1) * 0.1 * still + sh * 0.45);
  j.jaw.rotation.x = 0.1 + run * 0.24 + S(q * (run > 0.3 ? 1 : 3)) * 0.04 + howl * 0.12 + yap * 0.5 + (t > 0 ? 0.2 : 0) - ram * 0.28;
  const out = Math.min(1.2, 0.85 + run * 0.35) * (1 - howl * 0.6) * (1 - 0.6 * ram); j.tongue.scale.set(1, 1, 1).multiplyScalar(out); j.tongue.rotation.set(-run * 0.55 + S(p + 0.6) * 0.3 * run, S(p * 0.5) * 0.3 * run, 0);
  const bl = q * 0.13 % 1, blink = bl > 0.95 ? S((bl - 0.95) * 20 * Math.PI) : 0; j.lids.rotation.x = Math.max(still * blink * 1.25, howl * 1.1, shake * 1.15, ram * 0.42, 0.1 * fast, t > 0 ? 0.35 : 0);
  const up = B.o.earUp, wind = fast * G.ear;
  for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, e = i ? j.earL : j.earR, e2 = i ? j.earL2 : j.earR2, fl = S(p + 2.4 + i * 0.4) * wind;
    if (up) { e.rotation.set(-0.35 * wind - ram * 0.6 - howl * 0.3 + fl * 0.1 + dig * 0.1, 0, -s * (0.05 * S(q * 0.7 + i * 2) * still) + sh * 0.2); e2.rotation.set(-0.22 * wind + fl * 0.22, 0, sh * 0.3); }
    else { e.rotation.set(0.45 * wind + fl * 0.2 + howl * 0.35 + ram * 0.3, 0, s * (0.5 * wind + fl * 0.32 + 0.08 + 0.7 * Math.abs(sh)) - lean * 0.12); e2.rotation.set(0.25 * wind + S(p + 1.5) * 0.2 * wind, 0, s * (0.3 * wind + S(p + 1.4) * 0.38 * wind) + sh * 0.5); } }
  const wag = S(q * (still > 0.5 ? 3.4 : 0.5)) * (0.42 * still + 0.16) * (1 - ram * 0.7) + dig * S(q * 6) * 0.4, tl = G.tail;
  j.tail.rotation.set((S(p + 0.4) * 0.16 * fast - 0.05 + 0.1 * howl + 0.25 * pr * (B.o.tailUp ? 0 : 1) - level * 0.4) * tl, wag * tl, 0); j.tail2.rotation.set(S(p - 0.5) * 0.16 * fast * tl, wag * 0.6 * tl + S(q * 0.5 - 0.7) * 0.1, 0); j.tail3.rotation.set(S(p - 1.3) * 0.2 * fast * tl, wag * 0.6 * tl, 0);
  m.stars.visible = t > 0 || sink > 0; m.stars.rotation.y = phase * 0.5 + t * 9; m.stars.position.y = B.o.head[0] + 0.55;
}
return { makeDog, poseDog };
})();
