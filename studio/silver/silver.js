// THCD silver: meshes strands into one skin of metal and draws it (WebGL2, no libraries). Same engine as /shop/market/cast.js.
(function (root) {
'use strict';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- 1. field → surface nets → exact projection ---------- */
function meshFrom(caps, h = .0165, fine, K = 36) {
  const pad = .17; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const c of caps) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i], c.b[i]); hi[i] = Math.max(hi[i], c.a[i], c.b[i]); }
  const RM = caps.reduce((m, c) => Math.max(m, c.ra, c.rb), 0), far0 = .17 + RM; lo = lo.map(v => v - pad); hi = hi.map(v => v + pad);
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz);
  const groups = []; for (const c of caps) { c.d = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]]; c.l = 1 / (c.d[0] ** 2 + c.d[1] ** 2 + c.d[2] ** 2 + 1e-9); (groups[c.g] = groups[c.g] || []).push(c); }
  const G = groups.filter(Boolean).map(L => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of L) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i], c.b[i]); hi[i] = Math.max(hi[i], c.a[i], c.b[i]); } return { L, lo, hi, ml: L.reduce((m, c) => Math.max(m, Math.sqrt(1 / c.l)), .02) }; });
  const M = new Float32Array(F.length).fill(9), cell = (v, i, f) => clamp(f((v - lo[i]) / h), 0, N[i] - 1);
  for (const { L, lo: gl, hi: gh } of G) {
    const m = far0, b0 = gl.map((v, i) => cell(v - m, i, Math.floor)), b1 = gh.map((v, i) => cell(v + m, i, Math.ceil));
    for (const c of L) { const q = Math.max(c.ra, c.rb) + .15, a0 = [0, 1, 2].map(i => cell(Math.min(c.a[i], c.b[i]) - q, i, Math.floor)), a1 = [0, 1, 2].map(i => cell(Math.max(c.a[i], c.b[i]) + q, i, Math.ceil));
      for (let z = a0[2]; z <= a1[2]; z++) for (let y = a0[1]; y <= a1[1]; y++) for (let x = a0[0]; x <= a1[0]; x++) {
        const px = lo[0] + x * h - c.a[0], py = lo[1] + y * h - c.a[1], pz = lo[2] + z * h - c.a[2], t = clamp((px * c.d[0] + py * c.d[1] + pz * c.d[2]) * c.l, 0, 1), ex = px - c.d[0] * t, ey = py - c.d[1] * t, ez = pz - c.d[2] * t;
        const d = Math.sqrt(ex * ex + ey * ey + ez * ez) - c.ra - (c.rb - c.ra) * t, o = x + nx * (y + ny * z); if (d < M[o]) M[o] = d; } }
    for (let z = b0[2]; z <= b1[2]; z++) for (let y = b0[1]; y <= b1[1]; y++) for (let x = b0[0]; x <= b1[0]; x++) { const o = x + nx * (y + ny * z); if (M[o] < 9) { F[o] += Math.exp(-K * M[o]); M[o] = 9; } }
  }
  const id = new Int32Array(F.length).fill(-1), V = [], I = [], sx = 1, sy = nx, sz = nx * ny;
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Float32Array(8);
  const L = v => v < 1e-9 ? 1 : -Math.log(v) / K;
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const o = x + nx * (y + ny * z); let m = 0;
    for (let i = 0; i < 8; i++) { const v = F[o + (i & 1) * sx + (i >> 1 & 1) * sy + (i >> 2) * sz]; g[i] = v; if (v > 1) m |= 1 << i; }
    if (!m || m === 255) continue;
    let ax = 0, ay = 0, az = 0, n = 0;
    for (const [a, b] of E) { if ((m >> a & 1) === (m >> b & 1)) continue; const da = L(g[a]), db = L(g[b]), t = da / (da - db);
      ax += mix(a & 1, b & 1, t); ay += mix(a >> 1 & 1, b >> 1 & 1, t); az += mix(a >> 2, b >> 2, t); n++; }
    id[o] = V.length / 3; V.push(lo[0] + (x + ax / n) * h, lo[1] + (y + ay / n) * h, lo[2] + (z + az / n) * h);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const o = x + nx * (y + ny * z), s = F[o] > 1;
    if (s !== F[o + sx] > 1) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s);
    if (s !== F[o + sy] > 1) quad(id[o - sx - sz], id[o - sx], id[o], id[o - sz], s);
    if (s !== F[o + sz] > 1) quad(id[o - sx - sy], id[o - sy], id[o], id[o - sx], s);
  }
  // project on the true surface; keep normal, axis point (for growth), birth time, cavity
  const BW = .35, bins = Array.from({ length: Math.ceil((hi[0] - lo[0]) / BW) + 1 }, (_, i) => G.filter(g => g.hi[0] + far0 >= lo[0] + i * BW && g.lo[0] - far0 <= lo[0] + (i + 1) * BW));
  const n = V.length / 3, A = new Float32Array(n * 11), q = new Float64Array(8); let tmax = 0;
  function ev(x, y, z) {
    let S = 0, gx = 0, gy = 0, gz = 0, cx = 0, cy = 0, cz = 0, T = 0;
    for (const { L, lo: gl, hi: gh, ml } of bins[clamp(Math.floor((x - lo[0]) / BW), 0, bins.length - 1)]) {
      if (x < gl[0] - far0 || x > gh[0] + far0 || y < gl[1] - far0 || y > gh[1] + far0) continue; let bd = 9, bx = 0, by = 0, bz = 0, bl = 1, bt = 0;
      for (let q0 = 0; q0 < L.length; q0++) { const c = L[q0], px = x - c.a[0], py = y - c.a[1], far = px * px + py * py; if (far > (far0 + ml) ** 2) { q0 += Math.max(0, Math.floor((Math.sqrt(far) - far0 - ml * 2) / ml)); continue; } const pz = z - c.a[2], t = clamp((px * c.d[0] + py * c.d[1] + pz * c.d[2]) * c.l, 0, 1), ex = px - c.d[0] * t, ey = py - c.d[1] * t, ez = pz - c.d[2] * t, l = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-9, d = l - c.ra - (c.rb - c.ra) * t;
        if (d < bd) { bd = d; bx = ex; by = ey; bz = ez; bl = l; bt = c.t0 + (c.t1 - c.t0) * t; } }
      if (bd > .16) continue; const w = Math.exp(-K * bd); S += w; gx += w * bx / bl; gy += w * by / bl; gz += w * bz / bl; cx += w * (x - bx); cy += w * (y - by); cz += w * (z - bz); T += w * bt;
    }
    if (S < 1e-12) { q[0] = .3; return; }
    const k = 1 / (Math.hypot(gx, gy, gz) + 1e-12); q[0] = -Math.log(S) / K; q[1] = gx * k; q[2] = gy * k; q[3] = gz * k; q[4] = cx / S; q[5] = cy / S; q[6] = cz / S; q[7] = T / S;
  }
  for (let i = 0; i < n; i++) {
    let x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
    const lite = !fine && h > .022; for (let k = 0; k < (lite ? 1 : 2); k++) { ev(x, y, z); const d = clamp(q[0], -.02, .02); x -= q[1] * d; y -= q[2] * d; z -= q[3] * d; }
    ev(x, y, z); const [, nx1, ny1, nz1, cx, cy, cz, t] = q; let ao = 1; if (lite) { A.set([x, y, z, nx1, ny1, nz1, cx, cy, cz, t, .92], i * 11); continue; }
    ev(x + nx1 * .05, y + ny1 * .05, z + nz1 * .05); ao *= clamp(q[0] / .05, 0, 1); ev(x + nx1 * .17, y + ny1 * .17, z + nz1 * .17); ao *= .35 + .65 * clamp(q[0] / .17, 0, 1);
    A.set([x, y, z, nx1, ny1, nz1, cx, cy, cz, t, ao], i * 11); tmax = Math.max(tmax, t);
  }
  return { data: A, index: new Uint32Array(I), tmax, lo: lo.map(v => v + pad - .1), hi: hi.map(v => v - pad + .1) };
}

/* ---------- the fine skin: small bricks of grid only where there is metal ---------- */
// strands come as short straight pieces: put the curve back through them and divide it into beads, each about half a radius long
function beads(caps, rmin) {
  const out = [], near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6, cr = (a, b, c, d, u) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3); let i = 0;
  while (i < caps.length) { let j = i + 1; while (j < caps.length && caps[j].g === caps[i].g && near(caps[j].a, caps[j - 1].b)) j++; const L = caps.slice(i, j), P = [L[0].a, ...L.map(c => c.b)], r = [L[0].ra, ...L.map(c => c.rb)], T = [L[0].t0, ...L.map(c => c.t1)], n = P.length, ring = n > 4 && near(P[0], P[n - 1]), at = k => ring ? (k + n - 1) % (n - 1) : clamp(k, 0, n - 1);
    const X = [], M = 8; for (let k = 0; k < n - 1; k++) { const [a, b, c, d] = [at(k - 1), k, k + 1, at(k + 2)]; for (let u = k ? 1 : 0; u <= M; u++) { const v = u / M; X.push([cr(P[a][0], P[b][0], P[c][0], P[d][0], v), cr(P[a][1], P[b][1], P[c][1], P[d][1], v), cr(P[a][2], P[b][2], P[c][2], P[d][2], v), Math.max(1e-4, cr(r[a], r[b], r[c], r[d], v)), mix(T[b], T[c], v)]); } }
    const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), C = [0]; for (let k = 1; k < X.length; k++) C.push(C[k - 1] + len(X[k], X[k - 1]) / (.46 * Math.max(rmin, (X[k][3] + X[k - 1][3]) / 2))); const all = C[C.length - 1], m = Math.max(2, Math.ceil(all)); let k = 1; const spot = q => { while (k < C.length - 1 && C[k] < q) k++; const v = clamp((q - C[k - 1]) / (C[k] - C[k - 1] + 1e-12), 0, 1); return X[k].map((x, y) => mix(X[k - 1][y], x, v)); };
    let a = spot(0); for (let q = 0; q < m; q++) { const c = spot(all * (q + .5) / m), b = spot(all * (q + 1) / m); out.push({ a, b, n: c, ra: Math.max(a[3], rmin), rb: Math.max(b[3], rmin), rn: Math.max(c[3], rmin), q: Math.min(1, c[3] / rmin), t: c[4], ds: len(a, c) + len(c, b), g: caps[i].g }); a = b; }
    i = j; }
  return out;
}
function skin(raw, h, K = 36) {
  const caps = beads(raw, h * 1.5), R = Math.min(.17, 6.2 / K), B = 8, bs = B * h, half = bs * .87, swell = Math.min(.07, 2.8 / K);
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of caps) { c.dx = c.b[0] - c.a[0]; c.dy = c.b[1] - c.a[1]; c.dz = c.b[2] - c.a[2]; c.l = 1 / (c.dx ** 2 + c.dy ** 2 + c.dz ** 2 + 1e-12); c.dr = c.rb - c.ra; const r = Math.max(c.ra, c.rb); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i] - r, c.b[i] - r); hi[i] = Math.max(hi[i], c.a[i] + r, c.b[i] + r); } }
  const o = lo.map(v => v - .1 - h * 2), N = o.map((v, i) => Math.ceil((hi[i] + .1 - v) / bs) + 2), key = (x, y, z) => x + N[0] * (y + N[1] * z), bricks = new Map();
  const dist = (c, x, y, z) => { const px = x - c.a[0], py = y - c.a[1], pz = z - c.a[2]; let t = (px * c.dx + py * c.dy + pz * c.dz) * c.l; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - c.dx * t, ey = py - c.dy * t, ez = pz - c.dz * t; return Math.sqrt(ex * ex + ey * ey + ez * ez) - c.ra - c.dr * t; };
  // which bricks hold skin, then which strands each of them feels
  for (const c of caps) { const m = Math.max(c.ra, c.rb) + swell + h, b0 = [0, 1, 2].map(i => Math.floor((Math.min(c.a[i], c.b[i]) - m - o[i]) / bs)), b1 = [0, 1, 2].map(i => Math.floor((Math.max(c.a[i], c.b[i]) + m - o[i]) / bs)); for (let z = b0[2]; z <= b1[2]; z++) for (let y = b0[1]; y <= b1[1]; y++) for (let x = b0[0]; x <= b1[0]; x++) { const k = key(x, y, z); if (!bricks.has(k) && dist(c, o[0] + (x + .5) * bs, o[1] + (y + .5) * bs, o[2] + (z + .5) * bs) < half + swell + h) bricks.set(k, { x, y, z, L: [], D: [] }); } }
  for (const c of caps) { const m = Math.max(c.ra, c.rb) + R + h, b0 = [0, 1, 2].map(i => Math.max(0, Math.floor((Math.min(c.a[i], c.b[i]) - m - o[i]) / bs))), b1 = [0, 1, 2].map(i => Math.min(N[i] - 1, Math.floor((Math.max(c.a[i], c.b[i]) + m - o[i]) / bs))); for (let z = b0[2]; z <= b1[2]; z++) for (let y = b0[1]; y <= b1[1]; y++) for (let x = b0[0]; x <= b1[0]; x++) { const b = bricks.get(key(x, y, z)); if (!b) continue; const d = dist(c, o[0] + (x + .5) * bs, o[1] + (y + .5) * bs, o[2] + (z + .5) * bs); if (d < half + R + h) { b.L.push(c); b.D.push(d); } } }
  // of each strand keep only the pieces that can be the nearest one somewhere in the brick
  for (const b of bricks.values()) { const { L, D } = b, K2 = []; for (let i = 0; i < L.length;) { let j = i, m = 9; while (j < L.length && L[j].g === L[i].g) m = Math.min(m, D[j++]); for (; i < j; i++) if (D[i] <= m + 2 * half + 1.6 * L[i].rn) K2.push(L[i]); } b.L = K2; b.D = null; }
  // each strand counts once, by its nearest piece, and fades out completely at R: no steps anywhere
  const win = d => { if (d <= 0) return Math.exp(-K * d); const u = 1 - d * d / (R * R); return Math.exp(-K * d) * u * u; };
  // the pieces of each brick lie side by side in one flat array: this is where all the time goes
  const W = 17, pack = L => { const a = new Float64Array(L.length * W); L.forEach((c, i) => a.set([c.a[0], c.a[1], c.a[2], c.dx, c.dy, c.dz, c.l, c.ra, c.dr, c.g, c.n[0], c.n[1], c.n[2], c.rn, c.ds, c.t, c.q], i * W)); return a; };
  // rough: the nearest piece of each strand. Enough to find the bricks and cells the skin passes through
  const field = (L, x, y, z) => { let S = 0, g = -1, m = 9; for (let i = 0; i < L.length; i += W) { if (L[i + 9] !== g) { if (m < R) S += win(m); m = 9; g = L[i + 9]; } const px = x - L[i], py = y - L[i + 1], pz = z - L[i + 2], dx = L[i + 3], dy = L[i + 4], dz = L[i + 5]; let t = (px * dx + py * dy + pz * dz) * L[i + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, q = m + L[i + 7] + L[i + 8] * t, dd = ex * ex + ey * ey + ez * ez; if (q > 0 && dd < q * q) m = Math.sqrt(dd) - L[i + 7] - L[i + 8] * t; } return m < R ? S + win(m) : S; };
  const n1 = B + 1, F = new Float64Array(n1 * n1 * n1), V = [], I = [], cells = new Map(), CX = N[0] * B + 2, CY = N[1] * B + 2, ck = (x, y, z) => x + CX * (y + CY * z), signs = new Map(), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g8 = new Float64Array(8), Lg = v => v < 1e-12 ? R : -Math.log(v) / K, near = [], faces = [];
  for (const b of bricks.values()) {
    const L = pack(b.L), X = b.x * B, Y = b.y * B, Z = b.z * B; let any = 0, all = 1, q = 0;
    { const px = o[0] + (b.x + .5) * bs, py = o[1] + (b.y + .5) * bs, pz = o[2] + (b.z + .5) * bs; const S = field(L, px, py, pz); if (Math.abs(Lg(S)) > half * 1.6) continue; }      // the skin does not pass here
    for (let z = 0; z < n1; z++) for (let y = 0; y < n1; y++) for (let x = 0; x < n1; x++, q++) { const px = o[0] + (X + x) * h, py = o[1] + (Y + y) * h, pz = o[2] + (Z + z) * h; const S = field(L, px, py, pz); F[q] = S; S > 1 ? any = 1 : all = 0; }
    if (!any || all) continue;
    for (let z = 0; z < B; z++) for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const f = x + n1 * (y + n1 * z); let m = 0; for (let i = 0; i < 8; i++) { const v = F[f + (i & 1) + (i >> 1 & 1) * n1 + (i >> 2) * n1 * n1]; g8[i] = v; if (v > 1) m |= 1 << i; } if (!m || m === 255) continue;
      let ax = 0, ay = 0, az = 0, n = 0; for (const [p, r] of E) { if ((m >> p & 1) === (m >> r & 1)) continue; const da = Lg(g8[p]), db = Lg(g8[r]), t = da / (da - db); ax += mix(p & 1, r & 1, t); ay += mix(p >> 1 & 1, r >> 1 & 1, t); az += mix(p >> 2, r >> 2, t); n++; }
      cells.set(ck(X + x, Y + y, Z + z), V.length / 3); V.push(o[0] + (X + x + ax / n) * h, o[1] + (Y + y + ay / n) * h, o[2] + (Z + z + az / n) * h); near.push(L);
      const s = m & 1; if (s !== (m >> 1 & 1)) faces.push(X + x, Y + y, Z + z, 0, s); if (s !== (m >> 2 & 1)) faces.push(X + x, Y + y, Z + z, 1, s); if (s !== (m >> 4 & 1)) faces.push(X + x, Y + y, Z + z, 2, s); } }
  const quad = (a, b, c, d, f) => { if (a === undefined || b === undefined || c === undefined || d === undefined) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); }, at = (x, y, z) => cells.get(ck(x, y, z));
  for (let i = 0; i < faces.length; i += 5) { const [x, y, z, k, s] = [faces[i], faces[i + 1], faces[i + 2], faces[i + 3], faces[i + 4]]; if (k === 0) quad(at(x, y - 1, z - 1), at(x, y, z - 1), at(x, y, z), at(x, y - 1, z), s); else if (k === 1) quad(at(x - 1, y, z - 1), at(x - 1, y, z), at(x, y, z), at(x, y, z - 1), s); else quad(at(x - 1, y - 1, z), at(x, y - 1, z), at(x, y, z), at(x - 1, y, z), s); }
  // crumbs: closed bits of a few faces that belong to nothing
  { const up = Int32Array.from({ length: V.length / 3 }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < I.length; i += 3) { const a = root(I[i]); up[root(I[i + 1])] = a; up[root(I[i + 2])] = a; } const size = new Int32Array(up.length); for (let i = 0; i < up.length; i++) size[root(i)]++; let k = 0; for (let i = 0; i < I.length; i += 3) if (size[root(I[i])] > 60) { I[k++] = I[i]; I[k++] = I[i + 1]; I[k++] = I[i + 2]; } I.length = k; const to = new Int32Array(up.length).fill(-1), V2 = [], N2 = []; for (let i = 0; i < k; i++) { const v = I[i]; if (to[v] < 0) { to[v] = N2.length; V2.push(V[v * 3], V[v * 3 + 1], V[v * 3 + 2]); N2.push(near[v]); } I[i] = to[v]; } V.length = near.length = 0; for (const v of V2) V.push(v); for (const v of N2) near.push(v); }
  // onto the true surface; normal, axis point and birth time for the growth, cavities for the shading
  const AC = .22, shade = new Map(), sk = (x, y, z) => x + ',' + y + ',' + z; for (const c of raw) { const r = Math.max(c.ra, c.rb) + .17, b0 = [0, 1, 2].map(i => Math.floor((Math.min(c.a[i], c.b[i]) - r) / AC)), b1 = [0, 1, 2].map(i => Math.floor((Math.max(c.a[i], c.b[i]) + r) / AC)); if (!c.l || c.dx === undefined) { c.dx = c.b[0] - c.a[0]; c.dy = c.b[1] - c.a[1]; c.dz = c.b[2] - c.a[2]; c.l = 1 / (c.dx ** 2 + c.dy ** 2 + c.dz ** 2 + 1e-12); c.dr = c.rb - c.ra; } for (let z = b0[2]; z <= b1[2]; z++) for (let y = b0[1]; y <= b1[1]; y++) for (let x = b0[0]; x <= b1[0]; x++) { const k = sk(x, y, z); let l = shade.get(k); if (!l) shade.set(k, l = []); l.push(c); } }
  const open = (x, y, z) => { const l = shade.get(sk(Math.floor(x / AC), Math.floor(y / AC), Math.floor(z / AC))); let m = .17; if (l) for (const c of l) { const d = dist(c, x, y, z); if (d < m) m = d; } return m; };
  const n = V.length / 3, A = new Float32Array(n * 11), q = new Float64Array(9); let tmax = 0;
  // exact: a strand is the smooth sum of all its beads, so there is no nearest piece to jump between, on bends, corners and loops alike
  const ev = (L, x, y, z) => { let S = 0, gx = 0, gy = 0, gz = 0, cx = 0, cy = 0, cz = 0, T = 0, Q = 0;
    for (let i = 0, j; i < L.length; i = j) { const g = L[i + 9]; let m = 9, r = 1; for (j = i; j < L.length && L[j + 9] === g; j += W) { const px = x - L[j], py = y - L[j + 1], pz = z - L[j + 2], dx = L[j + 3], dy = L[j + 4], dz = L[j + 5]; let t = (px * dx + py * dy + pz * dz) * L[j + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, rt = L[j + 7] + L[j + 8] * t, d = Math.sqrt(ex * ex + ey * ey + ez * ez) - rt; if (d < m) { m = d; r = rt; } } if (m >= R) continue;
      const k = 4 / r; let A = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, bt = 0, bq = 0; for (let q = i; q < j; q += W) { const px = x - L[q + 10], py = y - L[q + 11], pz = z - L[q + 12], l = Math.sqrt(px * px + py * py + pz * pz) + 1e-12, e = (l - L[q + 13] - m) * k; if (e > 16) continue; const w = Math.exp(-e) * L[q + 14], v = w / l; A += w; ax += v * px; ay += v * py; az += v * pz; bx += w * L[q + 10]; by += w * L[q + 11]; bz += w * L[q + 12]; bt += w * L[q + 15]; bq += w * L[q + 16]; }
      const d = m - Math.log(A / (1.371 * r) + 1e-12) / k; if (d >= R) continue; const u = d > 0 ? 1 - d * d / (R * R) : 1, w = Math.exp(-K * d) * u * u, v = Math.exp(-K * d) * (u * u + (d > 0 ? 4 * d * u / (R * R * K) : 0)) / A, f = w / A; S += w; gx += v * ax; gy += v * ay; gz += v * az; cx += f * bx; cy += f * by; cz += f * bz; T += f * bt; Q += f * bq; }
    const k = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-12); S = S || 1e-12; q[0] = -Math.log(S) / K; q[1] = gx * k; q[2] = gy * k; q[3] = gz * k; q[4] = cx / S; q[5] = cy / S; q[6] = cz / S; q[7] = T / S; q[8] = Q / S; };
  const thin = new Float32Array(n); for (let i = 0; i < n; i++) { let x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2]; const L = near[i]; for (let k = 0; k < 4; k++) { ev(L, x, y, z); const d = clamp(q[0], -h * .6, h * .6); x -= q[1] * d; y -= q[2] * d; z -= q[3] * d; } ev(L, x, y, z);
    const ao = clamp(open(x + q[1] * .05, y + q[2] * .05, z + q[3] * .05) / .05, 0, 1) * (.35 + .65 * clamp(open(x + q[1] * .16, y + q[2] * .16, z + q[3] * .16) / .16, 0, 1)); const j = i * 11; A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = q[1]; A[j + 4] = q[2]; A[j + 5] = q[3]; A[j + 6] = q[4]; A[j + 7] = q[5]; A[j + 8] = q[6]; A[j + 9] = q[7]; A[j + 10] = ao; thin[i] = q[8]; tmax = Math.max(tmax, q[7]); }
  return { thin, data: A, index: new Uint32Array(I), tmax, lo, hi };
}

/* ---------- 2. drawing ---------- */
const LIGHT = `
uniform sampler2D uHead,uBack; uniform float uHeadAmt,uHeat,uExp,uMirror;
// whole numbers only: every phone gets the same value, so neighbouring cells always agree
float h3(vec3 p){uvec3 q=uvec3(ivec3(p)+8192)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;return float(n>>8)/16777216.;}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float box(vec3 d,vec3 c,vec3 u,vec3 v,vec2 s,float e){float w=dot(d,c);if(w<=0.)return 0.;vec2 p=vec2(dot(d,u),dot(d,v))/w;p=abs(p)-s;return smoothstep(e,-e,p.x)*smoothstep(e,-e,p.y);}
vec3 studio(vec3 d){
 float k=.02+.07*smoothstep(-.3,1.,d.y);
 k+=1.55*box(d,normalize(vec3(-.42,.72,.55)),normalize(vec3(.79,.0,.61)),normalize(vec3(-.46,-.69,.55)),vec2(.62,.36),.34);
 k+=1.05*box(d,normalize(vec3(.93,.2,.3)),vec3(0,0,1),vec3(0,1,0),vec2(.2,1.2),.26);
 k+=.45*box(d,normalize(vec3(-.92,-.05,-.3)),vec3(0,0,1),vec3(0,1,0),vec2(.3,1.),.34);
 k+=.20*smoothstep(-.2,-.95,d.y);
 k+=.07*smoothstep(.7,1.,d.z);
 vec2 u=d.xy/(1.+max(d.z,-.4))*.62+.5; float in01=step(0.,min(u.x,u.y))*step(max(u.x,u.y),1.);
 k+=uHeadAmt*in01*smoothstep(-.1,.4,d.z)*texture(uHead,u).r;
 if(uMirror>0.){vec2 m=.5+d.xy/(1.+abs(d.z))*.62;vec3 t=textureLod(uBack,m,2.5).rgb;float l=dot(t,vec3(.3,.59,.11));return mix(vec3(k),vec3(k)*mix(vec3(1),t/(l+.12),.8)*(.55+.5*l)+t*t*.3,uMirror);}   // the picture behind is seen in the metal
 return vec3(k);
}
vec3 silver(vec3 P,vec3 N,vec3 V,float ao,float rough){
 vec3 b=vec3(n3(P*11.),n3(P*11.+31.),n3(P*11.+57.))-.5, b2=vec3(n3(P*34.),n3(P*34.+11.),n3(P*34.+23.))-.5;
 N=normalize(N+(b*.26+b2*.06)*rough); float nv=max(dot(N,V),0.); vec3 r=reflect(-V,N);
 vec3 c=studio(r)*mix(vec3(.93,.94,.95),vec3(1.),pow(1.-nv,5.));
 c*=mix(.10,1.,ao); c+=.03*ao*(N.y*.5+.5);
 c+=vec3(.90,.12,.61)*uHeat*(.03+1.15*pow(1.-nv,3.4));
 c*=uExp; c=c/(1.+c*.32); c=pow(c,vec3(.4545)); return mix(c,c*c*(3.-2.*c),.6);
}`;
const VS = `#version 300 es
precision highp float; layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec2 aT;
uniform vec2 uShift,uFit;uniform vec4 uPh;uniform float uPersp,uRoll,uCx,uWarp,uRot,uTilt,uG,uFlip,uFloor,uCy,uTime,uLiq;out vec3 vP,vN,vW;out float vA,vS;
vec3 warp(vec3 p){vec4 f=uPh;p.x+=uWarp*(.5*(sin(p.y*2.1+f.x)-sin(f.x))+.24*(sin(p.y*4.6+f.y)-sin(f.y)));p.y+=uWarp*(.42*(sin(p.x*2.7+f.z)-sin(f.z))+.18*(sin(p.x*5.3+f.w)-sin(f.w)));p.z+=uWarp*.4*(sin(p.y*2.4+p.x*1.7+f.y)-sin(f.y));return p;}
void main(){float s=smoothstep(0.,.34,uG-aT.x),f=exp(-pow((uG-aT.x-.2)*6.,2.));vS=s;
 vec3 p=aC+(aP-aC)*s*(1.+f*.5);p+=aN*uLiq*.014*sin(aP.y*14.+aP.x*9.+uTime*7.);vP=aP;vA=mix(1.,aT.y,s);
 vec3 t1=normalize(abs(aN.y)<.9?cross(aN,vec3(0,1,0)):cross(aN,vec3(1,0,0))),t2=cross(aN,t1),w0=warp(p);vec3 N=normalize(cross(warp(p+t1*.01)-w0,warp(p+t2*.01)-w0));if(dot(N,aN)<0.)N=-N;p=w0;
 p.y-=uCy;p.x-=uCx;float c=cos(uRot),q=sin(uRot);mat3 M=mat3(c,0,-q,0,1,0,q,0,c);p=M*p;vec3 n=M*N;
 if(uFlip>.5){p.y=2.*uFloor-p.y;n.y=-n.y;}
 float ct=cos(uTilt),st=sin(uTilt);mat3 X=mat3(1,0,0,0,ct,st,0,-st,ct);p=X*p;n=X*n;vN=n;vW=p;
 float rc=cos(uRoll),rs=sin(uRoll);p.xy=vec2(p.x*rc-p.y*rs,p.x*rs+p.y*rc);float w=1.-p.z*uPersp;gl_Position=vec4(p.xy*uFit+uShift*w,-p.z*uPersp*.75*w,w);}`;
const FS = `#version 300 es
precision highp float;in vec3 vP,vN,vW;in float vA,vS;out vec4 o;uniform float uFlip,uFloor,uAlpha,uRough;${LIGHT}
void main(){if(vS<.03)discard;vec3 V=normalize(vec3(-vW.xy*.16,1.));vec3 c=silver(vP,normalize(vN),V,vA,uRough);float a=uAlpha;
 if(uFlip>.5){float d=clamp((uFloor-vW.y)/1.1,0.,1.);a*=.30*pow(1.-d,1.7);}o=vec4(c*a,a);}`;
function Stage(canvas, headURL) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const P = prog(VS, FS); gl.useProgram(P.p); gl.uniform1i(P.u.uBack, 3);
  const set = (q, o) => { gl.useProgram(q.p); for (const k in o) if (q.u[k]) Array.isArray(o[k]) ? (o[k].length > 2 ? gl.uniform4f(q.u[k], ...o[k]) : gl.uniform2f(q.u[k], o[k][0], o[k][1])) : gl.uniform1f(q.u[k], o[k]); };
  const buf = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const im = new Image(); im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); }; im.src = headURL;
  let fig = null; const layer = [null, null, null];
  function load(m, k = 0) { fig = layer[k]; if (!m) { if (fig) { gl.deleteVertexArray(fig.o); fig.b.forEach(x => gl.deleteBuffer(x)); } layer[k] = null; return; }
    if (fig) { gl.deleteVertexArray(fig.o); fig.b.forEach(x => gl.deleteBuffer(x)); }
    const o = gl.createVertexArray(); gl.bindVertexArray(o); const v = buf(gl.ARRAY_BUFFER, m.data), S = 44;
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([l, n, f]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, S, f); });
    const i = buf(gl.ELEMENT_ARRAY_BUFFER, m.index); fig = { o, b: [v, i], n: m.index.length, m }; layer[k] = fig;
  }
  function draw(s, w = canvas.width, h = canvas.height) {
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(s.over ? gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const k of s.layers || [0, 1]) { fig = layer[k]; if (!fig) continue;
      const fit = [s.px * 2 * h / w, s.px * 2], shift = [(s.sx || 0) * 2 * h / w, (s.sy || 0) * 2], floor = -9, cy = s.cy || 0;
      const c = { uShift: shift, uFit: fit, uRoll: s.roll || 0, uRot: s.rot || 0, uTilt: s.tilt || 0, uG: Array.isArray(s.g) ? s.g[k] : s.g, uFloor: floor, uPh: s.ph || [0, 0, 0, 0], uWarp: s.warp || 0, uCy: cy, uCx: s.cx || 0, uPersp: s.persp || .16, uTime: s.time, uLiq: s.liq || 0, uAlpha: s.alpha ?? 1, uRough: 1, uHeadAmt: .22, uHeat: s.heat || 0, uMirror: s.mirror || 0, uExp: 1.45 * (s.dim ?? 1) };
      gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(fig.o);
      // only the silver below gets darker: flat, so that every place is counted once
      if (s.over) { gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, q = .007; gl.clear(gl.DEPTH_BUFFER_BIT); set(P, { ...c, uFlip: 0, uPersp: 0, uAlpha: .25, uShift: [((s.sx || 0) + q * Math.cos(a)) * 2 * h / w, ((s.sy || 0) + q * Math.sin(a) - q * .8) * 2] }); gl.drawElements(gl.TRIANGLES, fig.n, gl.UNSIGNED_INT, 0); } gl.clear(gl.DEPTH_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      set(P, { ...c, uFlip: 0 }); gl.drawElements(gl.TRIANGLES, fig.n, gl.UNSIGNED_INT, 0);
    }
  }
  // the same drawing, small and aside: only its pixels are needed
  let aside = null; function pixels(s, w, h) {
    if (!aside) aside = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer(), w: 0, h: 0 }; gl.bindFramebuffer(gl.FRAMEBUFFER, aside.f);
    if (aside.w !== w || aside.h !== h) { Object.assign(aside, { w, h }); for (const [b, f, at] of [[aside.c, gl.RGBA8, gl.COLOR_ATTACHMENT0], [aside.d, gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b); } gl.bindRenderbuffer(gl.RENDERBUFFER, null); }
    draw(s, w, h); const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return a; }
  return { draw, load, pixels, gl, canvas };
}
root.CAST = { rng, meshFrom, skin, Stage };
})(typeof window !== 'undefined' ? window : self);
