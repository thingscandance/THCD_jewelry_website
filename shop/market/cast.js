// THCD market: grows a silver figure from a seed, meshes it and draws it (WebGL2, no libraries).
(function (root) {
'use strict';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- 1. the metal follows the finger: a trunk, claws that lean where it goes, a net between them ---------- */
const D3 = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
function Grow(seed) {
  const R = rng(seed), rr = (a, b) => a + (b - a) * R(), V = 1.35, SILVER = 32, BODY = 9, w0 = R() * TAU;      // V: speed of the metal. SILVER: how much of it there is
  const G = { S: [], now: 0, dirty: true, dir: [0, 0], n: 0 }; let trunk = null, head = [0, 0, 0], run = 0, nextBud = .16, still = 0, side = R() < .5 ? 1 : -1, id = 0, links = 0;
  const prof = { claw: k => .043 * (.7 + .85 * Math.exp(-k * 9) + .2 * clamp((k - .7) * 3.4, 0, 1)), net: k => .027 * (.7 + .95 * Math.abs(k * 2 - 1) ** 3) };
  function add(kind, P, t, from) {                                 // P: control points, smoothed here
    const n = P.length, at = i => P[clamp(i, 0, n - 1)], Q = [], w = R() * TAU, s = { id: ++id, kind, caps: [], from, born: G.now, len: 0 };
    for (let i = 0; i < n - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), m = Math.max(2, Math.ceil(D3(b, c) / .035)); for (let k = i ? 1 : 0; k <= m; k++) { const u = k / m; Q.push([0, 1, 2].map(x => .5 * (2 * b[x] + (c[x] - a[x]) * u + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * u * u + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * u ** 3))); } }
    const f = k => prof[kind](k) * (1 + .09 * Math.sin(k * n * 2.3 + w) + .05 * Math.sin(k * n * 5 + w * 3)); let L = 0; const N = Q.length - 1;
    for (let i = 0; i < N; i++) { const l = D3(Q[i], Q[i + 1]); s.caps.push({ a: Q[i], b: Q[i + 1], ra: f(i / N), rb: f((i + 1) / N), t0: t + L / V, t1: t + (L + l) / V, g: s.id }); L += l; } s.len = L; G.S.push(s); G.dirty = true; return s;
  }
  function claw(p, ang, len, curl, t, from, tine) {
    const N = 6, P = [p]; let a = ang, q = p; const dz = rr(-.45, .45); for (let i = 0; i < N; i++) { a += curl / N; q = [q[0] + Math.cos(a) * len / N, q[1] + Math.sin(a) * len / N, clamp(q[2] + dz * len / N, -.3, .3)]; P.push(q); }
    const s = add('claw', P, t, from); if (tine) claw(P[3], ang + curl * .4 - Math.sign(curl || 1) * .95, len * rr(.4, .6), curl * 1.3, t + len * .5 / V, s.id, false); return s;
  }
  const open = s => s.caps.length && s.caps[s.caps.length - 1].t1 < G.now;
  function net(s, at) {                                                // tie the end of a new claw, or its middle, to a neighbour
    const e = s.caps[Math.floor((s.caps.length - 1) * at)], from = e.b; let best = null, bd = .8; for (const o of G.S) { if (o.id === s.id || o.id === s.from || o.from === s.id || o.kind === 'net') continue; for (let i = 3; i < o.caps.length; i += 3) { const d = D3(from, o.caps[i].b); if (d > .2 && d < bd && o.caps[i].t1 < G.now) { bd = d; best = [o, o.caps[i].b]; } } }
    if (!best) return; const b = best[1], m = [(from[0] + b[0]) / 2 + rr(-.04, .04), (from[1] + b[1]) / 2 - bd * rr(.06, .22), (from[2] + b[2]) / 2 + rr(-.05, .05)], k = add('net', [from, m, b], Math.max(G.now, e.t1), s.id); k.to = best[0].id; links++;
  }
  function bud(p, ang, from, big) { side = -side; const s = claw(p, ang + side * rr(.85, 1.35), rr(.4, .74) * (big ? 1.4 : 1), -side * rr(.5, 1.5), G.now, from, R() < .34); s.tie = G.now + .34; return s; }
  G.step = (dt, x, y) => {                                         // x, y: where the finger is, in the figure's own units
    G.now += dt; const dx = x - head[0], dy = y - head[1], d = Math.hypot(dx, dy);
    if (d > .045) {
      const st = Math.min(d, dt * 3.4), ux = dx / d, uy = dy / d, k = Math.min(1, st * 7); G.dir = [mix(G.dir[0], ux, k), mix(G.dir[1], uy, k)];
      const q = [head[0] + ux * st, head[1] + uy * st, .09 * Math.sin((run + st) * 2.6 + w0)]; still = 0;
      if (!trunk) { trunk = { id: ++id, kind: 'trunk', caps: [], from: 0, born: G.now, len: 0, last: head.slice() }; G.S.unshift(trunk); }
      if (D3(trunk.last, q) > .04) { const c = trunk.caps, f = u => .048 * (1 + .2 * Math.sin(u * 5.3 + w0) + .1 * Math.sin(u * 13 + w0 * 2)), l = D3(trunk.last, q); c.push({ a: trunk.last, b: q, ra: f(run), rb: f(run + l), t0: Math.max(G.now, c.length ? c[c.length - 1].t1 : 0), t1: 0, g: trunk.id }); const z = c[c.length - 1]; z.t1 = z.t0 + l / 5; trunk.last = q; trunk.len += l; G.dirty = true; }
      head = q; run += st; if (run > nextBud) { nextBud = run + rr(.17, .34); bud(trunk.last, Math.atan2(G.dir[1], G.dir[0]), trunk.id, R() < .25); }
    } else { still += dt; if (still > .16) { still = -rr(.16, .4) - Math.min(.5, G.S.length * .008);   // a finger that waits: the metal goes on by itself, away from where it already is
      let best = null, sc = -9; const all = G.S.filter(s => s.kind !== 'net' && open(s)); for (let k = 0; k < 10; k++) { let p = head, from = trunk ? trunk.id : 0; if (all.length && R() < .75) { const s = all[Math.floor(R() * all.length)], c = s.caps[Math.floor(rr(.25, 1) * (s.caps.length - 1))]; p = c.b; from = s.id; }
        const a = R() * TAU, e = [p[0] + Math.cos(a) * .62, p[1] + Math.sin(a) * .62, 0]; let m = 1; for (const s of G.S) for (let i = 0; i < s.caps.length; i += 4) m = Math.min(m, D3(e, s.caps[i].b)); m += .25 * (Math.cos(a) * G.dir[0] + Math.sin(a) * G.dir[1]) - .16 * Math.hypot(e[0], e[1]) + R() * .1; if (m > sc) { sc = m; best = [p, a, from]; } }
      bud(best[0], best[1], best[2], R() < .3); } }
    for (const s of G.S) if (s.tie && G.now > s.tie) { s.tie = 0; if (R() < .62) net(s, rr(.3, .5)); if (R() < .72) net(s, rr(.66, .85)); if (R() < .4) net(s, 1); }
    // the amount of silver is fixed: what is new is taken from what is oldest
    // so it crawls: the tail of the trunk goes back into the head, with whatever hung on it
    const uses = () => { const u = new Set(); G.S.forEach(s => { u.add(s.from); if (s.to) u.add(s.to); }); return u; };
    const pop = o => { const c = o.caps.pop(), l = D3(c.a, c.b); o.len -= l; G.dirty = true; if (!o.caps.length) G.S.splice(G.S.indexOf(o), 1); return l; };
    const leafOf = o => { for (let k = 0; k < 12; k++) { const n = G.S.find(s => s.from === o.id || s.to === o.id); if (!n) return o; o = n; } return o; };
    if (trunk && trunk.len > BODY) { let cut = dt * (.35 + (trunk.len - BODY) * 1.6); while (cut > 0 && trunk.caps.length > 3) { const p = trunk.caps[0], on = G.S.find(s => s.from === trunk.id && s !== trunk && s.caps.length && (D3(s.caps[0].a, p.a) < .06 || D3(s.caps[0].a, p.b) < .06)); if (on) cut -= pop(leafOf(on)) * .45; else { const c = trunk.caps.shift(), l = D3(c.a, c.b); trunk.len -= l; cut -= l; G.dirty = true; } } }
    let L = G.S.reduce((m, s) => m + s.len, 0), cut = L > SILVER ? dt * (.5 + (L - SILVER) * .7) : 0;
    while (cut > 0) { const u = uses(), o = G.S.filter(s => s.kind !== 'trunk' && !u.has(s.id)).sort((a, b) => a.born - b.born)[0]; if (!o || !o.caps.length) break; cut -= pop(o); }
  };
  G.caps = () => { const out = []; for (const s of G.S) for (const c of s.caps) { if (c.t0 > G.now + .16) break; out.push(c); } return out; };
  G.tips = () => G.S.filter(s => s.kind !== 'net' && s.caps.length).map(s => ({ p: s.caps[s.caps.length - 1].b, up: 1 })).concat(trunk && trunk.caps.length ? [{ p: trunk.caps[0].a, up: 1, root: 1 }] : []);
  G.ready = () => { let n = 0, L = 0; for (const s of G.S) { let any = 0; for (const c of s.caps) if (c.t0 < G.now - .17) { L += D3(c.a, c.b); any = 1; } if (s.kind === 'claw') n += any; } return n >= 4 && L > 1.7; };
  // it stops: only the metal that has already run is kept, bent as it was at that moment, and centred
  G.stop = (f, A) => { const F = G.now - .17, caps = [], tips = []; for (const s of G.S) { let l = null; for (const c of s.caps) { if (c.t0 >= F) break; const k = clamp((F - c.t0) / (c.t1 - c.t0 + 1e-6), .05, 1), b = [0, 1, 2].map(i => mix(c.a[i], c.b[i], k)); l = { a: warp(c.a, f, A), b: warp(b, f, A), ra: c.ra, rb: c.rb, t0: c.t0, t1: c.t0 + (c.t1 - c.t0) * k, g: c.g }; caps.push(l); } if (l && s.kind !== 'net') tips.push({ p: l.b }); }
    if (trunk && trunk.caps.length) tips.push({ p: warp(trunk.caps[0].a, f, A) }); const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const c of caps) for (const q of [c.a, c.b]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i]); hi[i] = Math.max(hi[i], q[i]); }
    const m = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0], sh = q => q.map((v, i) => +(v - m[i]).toFixed(4)); const T0 = Math.min(...caps.map(c => c.t0)), rd = v => +v.toFixed(4); return { mid: m, caps: caps.map(c => ({ a: sh(c.a), b: sh(c.b), ra: rd(c.ra), rb: rd(c.rb), t0: rd(c.t0 - T0), t1: rd(c.t1 - T0), g: c.g })), tips: tips.map(t => ({ p: sh(t.p) })), g: G.now - T0 + 1 }; };
  return G;
}

/* ---------- modulation: one continuous bend, driven by the finger; same maths in the shader ---------- */
function warp(p, f, A) {
  const S = Math.sin; let [x, y, z] = p;
  x += A * (.5 * (S(y * 2.1 + f[0]) - S(f[0])) + .24 * (S(y * 4.6 + f[1]) - S(f[1])));
  y += A * (.42 * (S(x * 2.7 + f[2]) - S(f[2])) + .18 * (S(x * 5.3 + f[3]) - S(f[3])));
  z += A * .4 * (S(y * 2.4 + x * 1.7 + f[1]) - S(f[1])); return [x, y, z];
}
const front = g => g - .17;                                        // how far the metal has run when it stops
function bounds(caps, f, A, g) {
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const c of caps) if (c.t0 < front(g)) for (const q of [c.a, c.b]) { const p = warp(q, f, A); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - .06); hi[i] = Math.max(hi[i], p[i] + .06); } } return { lo, hi };
}
function lengthOf(caps, f, A, g) { let s = 0; for (const c of caps) if (c.t0 < front(g)) { const a = warp(c.a, f, A), b = warp(c.b, f, A); s += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } return s; }

/* ---------- 2. field → surface nets → exact projection ---------- */
function meshFrom(caps, h = .0165, fine) {
  const K = 36, pad = .17; let lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const c of caps) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i], c.b[i]); hi[i] = Math.max(hi[i], c.a[i], c.b[i]); }
  lo = lo.map(v => v - pad); hi = hi.map(v => v + pad);
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz);
  const groups = []; for (const c of caps) { c.d = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]]; c.l = 1 / (c.d[0] ** 2 + c.d[1] ** 2 + c.d[2] ** 2 + 1e-9); (groups[c.g] = groups[c.g] || []).push(c); }
  const G = groups.filter(Boolean).map(L => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const c of L) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i], c.b[i]); hi[i] = Math.max(hi[i], c.a[i], c.b[i]); } return { L, lo, hi, ml: L.reduce((m, c) => Math.max(m, Math.sqrt(1 / c.l)), .02) }; });
  const M = new Float32Array(F.length).fill(9), cell = (v, i, f) => clamp(f((v - lo[i]) / h), 0, N[i] - 1);
  for (const { L, lo: gl, hi: gh } of G) {
    const m = .17, b0 = gl.map((v, i) => cell(v - m, i, Math.floor)), b1 = gh.map((v, i) => cell(v + m, i, Math.ceil));
    for (const c of L) { const q = Math.max(c.ra, c.rb) + .11, a0 = [0, 1, 2].map(i => cell(Math.min(c.a[i], c.b[i]) - q, i, Math.floor)), a1 = [0, 1, 2].map(i => cell(Math.max(c.a[i], c.b[i]) + q, i, Math.ceil));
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
  const BW = .35, bins = Array.from({ length: Math.ceil((hi[0] - lo[0]) / BW) + 1 }, (_, i) => G.filter(g => g.hi[0] + .22 >= lo[0] + i * BW && g.lo[0] - .22 <= lo[0] + (i + 1) * BW));
  const n = V.length / 3, A = new Float32Array(n * 11), q = new Float64Array(8); let tmax = 0;
  function ev(x, y, z) {
    let S = 0, gx = 0, gy = 0, gz = 0, cx = 0, cy = 0, cz = 0, T = 0;
    for (const { L, lo: gl, hi: gh, ml } of bins[clamp(Math.floor((x - lo[0]) / BW), 0, bins.length - 1)]) {
      if (x < gl[0] - .22 || x > gh[0] + .22 || y < gl[1] - .22 || y > gh[1] + .22) continue; let bd = 9, bx = 0, by = 0, bz = 0, bl = 1, bt = 0;
      for (let q0 = 0; q0 < L.length; q0++) { const c = L[q0], px = x - c.a[0], py = y - c.a[1], far = px * px + py * py; if (far > .06 + ml * ml) { q0 += Math.max(0, Math.floor((Math.sqrt(far) - .25 - ml) / ml)); continue; } const pz = z - c.a[2], t = clamp((px * c.d[0] + py * c.d[1] + pz * c.d[2]) * c.l, 0, 1), ex = px - c.d[0] * t, ey = py - c.d[1] * t, ez = pz - c.d[2] * t, l = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-9, d = l - c.ra - (c.rb - c.ra) * t;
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

/* ---------- 3. drawing ---------- */
const LIGHT = `
uniform sampler2D uHead; uniform float uHeadAmt,uHeat,uExp;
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
uniform vec2 uShift,uFit;uniform vec4 uPh;uniform float uWarp,uRot,uTilt,uG,uFlip,uFloor,uCy,uTime,uLiq;out vec3 vP,vN,vW;out float vA,vS;
vec3 warp(vec3 p){vec4 f=uPh;p.x+=uWarp*(.5*(sin(p.y*2.1+f.x)-sin(f.x))+.24*(sin(p.y*4.6+f.y)-sin(f.y)));p.y+=uWarp*(.42*(sin(p.x*2.7+f.z)-sin(f.z))+.18*(sin(p.x*5.3+f.w)-sin(f.w)));p.z+=uWarp*.4*(sin(p.y*2.4+p.x*1.7+f.y)-sin(f.y));return p;}
void main(){float s=smoothstep(0.,.34,uG-aT.x),f=exp(-pow((uG-aT.x-.2)*6.,2.));vS=s;
 vec3 p=aC+(aP-aC)*s*(1.+f*.5);p+=aN*uLiq*.014*sin(aP.y*14.+aP.x*9.+uTime*7.);vP=aP;vA=mix(1.,aT.y,s);
 vec3 t1=normalize(abs(aN.y)<.9?cross(aN,vec3(0,1,0)):cross(aN,vec3(1,0,0))),t2=cross(aN,t1),w0=warp(p);vec3 N=normalize(cross(warp(p+t1*.01)-w0,warp(p+t2*.01)-w0));if(dot(N,aN)<0.)N=-N;p=w0;
 p.y-=uCy;float c=cos(uRot),q=sin(uRot);mat3 M=mat3(c,0,-q,0,1,0,q,0,c);p=M*p;vec3 n=M*N;
 if(uFlip>.5){p.y=2.*uFloor-p.y;n.y=-n.y;}
 float ct=cos(uTilt),st=sin(uTilt);mat3 X=mat3(1,0,0,0,ct,st,0,-st,ct);p=X*p;n=X*n;vN=n;vW=p;
 float w=1.-p.z*.16;gl_Position=vec4(p.xy*uFit+uShift*w,-p.z*.12*w,w);}`;
const FS = `#version 300 es
precision highp float;in vec3 vP,vN,vW;in float vA,vS;out vec4 o;uniform float uFlip,uFloor,uAlpha,uRough;${LIGHT}
void main(){if(vS<.03)discard;vec3 V=normalize(vec3(-vW.xy*.16,1.));vec3 c=silver(vP,normalize(vN),V,vA,uRough);float a=uAlpha;
 if(uFlip>.5){float d=clamp((uFloor-vW.y)/1.1,0.,1.);a*=.30*pow(1.-d,1.7);}o=vec4(c*a,a);}`;
const BVS = `#version 300 es
precision highp float;layout(location=0)in vec3 aP;uniform vec2 uShift,uFit;uniform float uR,uTime,uAmp,uStr;out vec3 vP,vN;
float f(vec3 d){return 1.+uAmp*(sin(d.x*3.1+uTime*2.3)*sin(d.y*2.7-uTime*1.9)+.6*sin(d.z*4.3+uTime*3.1+d.x*2.)+.35*sin(d.y*7.-uTime*4.+d.x*5.));}
vec3 g(vec3 d){d=normalize(d);vec3 p=d*uR*f(d);float k=smoothstep(-.1,1.,d.y);p.y*=1.+uStr*1.5*k*k;p.xz*=1.-uStr*(.12+.62*k);return p;}
void main(){vec3 u=normalize(abs(aP.y)<.9?cross(aP,vec3(0,1,0)):cross(aP,vec3(1,0,0))),v=cross(aP,u);vec3 p=g(aP);vN=normalize(cross(g(aP+u*.02)-p,g(aP+v*.02)-p));if(dot(vN,aP)<0.)vN=-vN;vP=p;gl_Position=vec4(p.xy*uFit+uShift,-p.z*.1,1.);}`;
const BFS = `#version 300 es
precision highp float;in vec3 vP,vN;out vec4 o;uniform float uAlpha;${LIGHT}
void main(){vec3 c=silver(vP*.6,normalize(vN),vec3(0,0,1),1.,.12);o=vec4(c*uAlpha,uAlpha);}`;
const WVS = `#version 300 es
layout(location=0)in vec3 aP;uniform vec2 uShift,uFit;uniform float uFloor;out vec2 v;void main(){v=aP.xy*2.;gl_Position=vec4(vec2(v.x,v.y*.2+uFloor)*uFit+uShift,.9,1.);}`;
const WFS = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform float uT,uAlpha;void main(){float r=length(v),a=exp(-r*r*1.6)*.10;
 if(uT>0.){for(int i=0;i<3;i++){float q=uT*.95-float(i)*.28;if(q>0.)a+=.42*exp(-pow((r-q)*22.,2.))*exp(-q*2.1);}}a*=uAlpha*smoothstep(1.95,1.2,r);o=vec4(vec3(.86,.88,.88)*a,a);}`;

// natural size: small castings stay small, so their tips land on different lines of the page
function place(m, s, w, h) {
  if (s.free) { const px = s.free.px * h; return { fit: [px * 2 / w, px * 2 / h], shift: [s.free.x * 2 - 1, 1 - 2 * s.free.y], floor: -9, cy: s.free.cy || 0 }; }
  const H = m.hi[1] - m.lo[1], wd = 2 * Math.max(Math.abs(m.lo[0]), m.hi[0]), px = Math.min(s.boxH * h / H, s.boxW * w / wd, .25 * h);
  return { fit: [px * 2 / w, px * 2 / h], shift: [0, 1 - 2 * s.cy], floor: -H / 2 - .02, cy: (m.hi[1] + m.lo[1]) / 2 };
}
function project(p, m, s, w, h) {                                 // same maths as the vertex shader → 0…1 of the screen
  const q = place(m, s, w, h), c = Math.cos(s.rot), n = Math.sin(s.rot), ct = Math.cos(s.tilt), st = Math.sin(s.tilt);
  const x = c * p[0] + n * p[2], z = -n * p[0] + c * p[2], y0 = p[1] - q.cy, y = ct * y0 - st * z, k = 1 - (st * y0 + ct * z) * .16;
  return [(x * q.fit[0] / k + q.shift[0]) * .5 + .5, .5 - (y * q.fit[1] / k + q.shift[1]) * .5];
}
function Stage(canvas, headURL) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const P = prog(VS, FS), B = prog(BVS, BFS), W = prog(WVS, WFS);
  const set = (q, o) => { gl.useProgram(q.p); for (const k in o) if (q.u[k]) Array.isArray(o[k]) ? (o[k].length > 2 ? gl.uniform4f(q.u[k], ...o[k]) : gl.uniform2f(q.u[k], o[k][0], o[k][1])) : gl.uniform1f(q.u[k], o[k]); };
  const buf = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const im = new Image(); im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); }; im.src = headURL;
  // sphere for the melt, quad for the water
  const sv = [], si = [], a = 72, b = 48; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const u = i / a * TAU, v = j / b * Math.PI; sv.push(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)); }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const k = j * (a + 1) + i; si.push(k, k + a + 1, k + 1, k + 1, k + a + 1, k + a + 2); }
  const simple = (v, i) => { const o = gl.createVertexArray(); gl.bindVertexArray(o); buf(gl.ARRAY_BUFFER, new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(i)); return { o, n: i.length }; };
  const ball = simple(sv, si), pond = simple([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]);
  let fig = null;
  function load(m) {
    if (fig) { gl.deleteVertexArray(fig.o); fig.b.forEach(x => gl.deleteBuffer(x)); }
    const o = gl.createVertexArray(); gl.bindVertexArray(o); const v = buf(gl.ARRAY_BUFFER, m.data), S = 44;
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([l, n, f]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, S, f); });
    const i = buf(gl.ELEMENT_ARRAY_BUFFER, m.index); fig = { o, b: [v, i], n: m.index.length, m };
  }
  function draw(s, w = canvas.width, h = canvas.height) {
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, tex);
    if (s.fig && fig) {
      const { fit, shift, floor, cy } = place(s.box || fig.m, s, w, h);
      const c = { uShift: shift, uFit: fit, uRot: s.rot || 0, uTilt: s.tilt || 0, uG: s.g, uFloor: floor, uPh: s.ph || [0, 0, 0, 0], uWarp: s.warp || 0, uCy: cy, uTime: s.time, uLiq: s.liq || 0, uAlpha: s.alpha ?? 1, uRough: 1, uHeadAmt: .22, uHeat: s.heat || 0, uExp: 1.45 };
      if (!s.free) { gl.disable(gl.DEPTH_TEST); set(W, { uShift: shift, uFit: fit, uFloor: floor, uT: s.ripple || 0, uAlpha: c.uAlpha }); gl.bindVertexArray(pond.o); gl.drawElements(gl.TRIANGLES, pond.n, gl.UNSIGNED_INT, 0); }
      gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(fig.o);
      if (!s.free) { set(P, { ...c, uFlip: 1 }); gl.drawElements(gl.TRIANGLES, fig.n, gl.UNSIGNED_INT, 0); gl.clear(gl.DEPTH_BUFFER_BIT); }
      set(P, { ...c, uFlip: 0 }); gl.drawElements(gl.TRIANGLES, fig.n, gl.UNSIGNED_INT, 0);
    }
    if (s.blob && s.blob.r > .002) {
      const q = s.blob; gl.enable(gl.DEPTH_TEST); if (!s.free) gl.clear(gl.DEPTH_BUFFER_BIT);
      set(B, { uShift: [q.x * 2 - 1, 1 - 2 * q.y], uFit: [2 * h / w, 2].map((v, i) => i ? 2 : 2 * h / w), uR: q.r, uTime: s.time, uAmp: q.amp, uStr: q.str || 0, uAlpha: q.a ?? 1, uHeadAmt: .95 * (1 - (q.str || 0)), uHeat: q.heat, uExp: 1.15 });
      gl.bindVertexArray(ball.o); gl.drawElements(gl.TRIANGLES, ball.n, gl.UNSIGNED_INT, 0);
    }
  }
  return { draw, load, gl, canvas };
}
root.CAST = { warp, bounds, lengthOf, rng, Grow, meshFrom, place, project, Stage };
})(typeof window !== 'undefined' ? window : self);
