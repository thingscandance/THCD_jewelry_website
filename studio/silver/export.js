// mesh → GLB / OBJ / STL, all written by hand; the GLB can carry the growth as shape keys
(function (root) {
'use strict';
// letters stand on the floor; size = height of a capital letter in Blender units
function shape(m, size) {
  const n = m.data.length / 11, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), T = new Float32Array(n); let lo = 1e9; for (let i = 0; i < n; i++) lo = Math.min(lo, m.data[i * 11 + 1]);
  for (let i = 0; i < n; i++) { const o = i * 11, d = m.data; for (let k = 0; k < 3; k++) { const y = k === 1 ? lo : 0; P[i * 3 + k] = (d[o + k] - y) * size; N[i * 3 + k] = d[o + 3 + k]; C[i * 3 + k] = (d[o + 6 + k] - y) * size; } const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] /= l; T[i] = d[o + 9]; }
  return { n, P, N, C, T, I: m.index };
}
const box = A => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < A.length; i++) { const k = i % 3; if (A[i] < lo[k]) lo[k] = A[i]; if (A[i] > hi[k]) hi[k] = A[i]; } return { min: lo.map(Math.fround), max: hi.map(Math.fround) }; };
// who grows from whom: walk the skin from the oldest metal to the newest
function tree(s) {
  const n = s.n, I = s.I, deg = new Uint32Array(n + 1); for (let i = 0; i < I.length; i++) deg[I[i] + 1] += 2; for (let i = 0; i < n; i++) deg[i + 1] += deg[i]; const to = new Uint32Array(deg[n]), at = deg.slice(0, n); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const v = I[i + k]; to[at[v]++] = I[i + (k + 1) % 3]; to[at[v]++] = I[i + (k + 2) % 3]; }
  const pred = new Int32Array(n).fill(-1), born = new Float32Array(n), done = new Uint8Array(n), order = new Uint32Array(n), H = [], key = v => s.T[v]; let m = 0;
  const push = (v, p) => { let i = H.length; H.push([key(v), v, p]); while (i) { const q = i - 1 >> 1; if (H[q][0] <= H[i][0]) break; [H[q], H[i]] = [H[i], H[q]]; i = q; } }, pop = () => { const r = H[0], z = H.pop(); if (H.length) { H[0] = z; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[i], H[c]] = [H[c], H[i]]; i = c; } } return r; };
  for (const r of Uint32Array.from({ length: n }, (_, i) => i).sort((a, b) => s.T[a] - s.T[b])) { if (done[r]) continue; push(r, -1); while (H.length) { const [t, v, p] = pop(); if (done[v]) continue; done[v] = 1; pred[v] = p; born[v] = p < 0 ? t : Math.max(t, born[p]); order[m++] = v; for (let i = deg[v]; i < deg[v + 1]; i++) if (!done[to[i]]) push(to[i], v); } }
  return { order, pred, born };
}
function glb(m, o) {
  const s = shape(m, o.size), parts = [], views = [], acc = []; let off = 0;
  const view = (a, target) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); parts.push(b); views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); off += b.length; const p = (4 - off % 4) % 4; if (p) { parts.push(new Uint8Array(p)); off += p; } return views.length - 1; };
  const add = a => acc.push(a) - 1;
  const pos = add({ bufferView: view(s.P, 34962), componentType: 5126, count: s.n, type: 'VEC3', ...box(s.P) }), nor = add({ bufferView: view(s.N, 34962), componentType: 5126, count: s.n, type: 'VEC3' }), idx = add({ bufferView: view(s.I, 34963), componentType: 5125, count: s.I.length, type: 'SCALAR' });
  const mesh = { name: o.name, primitives: [{ attributes: { POSITION: pos, NORMAL: nor }, indices: idx, material: 0 }] }, node = { mesh: 0, name: o.name };
  const doc = { asset: { version: '2.0', generator: 'THCD silver' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [node], meshes: [mesh], materials: [{ name: 'silver', pbrMetallicRoughness: { baseColorFactor: [.9, .9, .89, 1], metallicFactor: 1, roughnessFactor: .16 } }] };
  if (o.grow) {
    // shape keys are moments of the growth. Metal that is not there yet waits, folded to a point, at the place it will grow from
    const K = 32, W = m.tmax * 2 / K + .12, end = m.tmax + W, { order, pred, born } = tree(s), anc = new Int32Array(s.n), targets = [];
    for (let k = 0; k < K; k++) {
      const t = end * k / K, ids = [], D = []; for (const v of order) { const p = pred[v]; anc[v] = born[v] <= t || p < 0 ? v : anc[p]; let u = born[v] <= t ? (t - born[v]) / W : 0; if (u >= 1) continue; u = u * u * (3 - 2 * u); const c = anc[v] * 3, q = v * 3; ids.push(v); for (let j = 0; j < 3; j++) D.push((s.C[c + j] - s.P[q + j]) * (1 - u)); }
      if (!ids.length) { ids.push(0); D.push(0, 0, 0); } const o1 = ids.map((v, i) => i).sort((a, b) => ids[a] - ids[b]), I = Uint32Array.from(o1, i => ids[i]), V = new Float32Array(D.length); o1.forEach((i, j) => { for (let q = 0; q < 3; q++) V[j * 3 + q] = D[i * 3 + q]; }); const b = box(V), all = I.length === s.n;
      targets.push({ POSITION: add({ componentType: 5126, count: s.n, type: 'VEC3', min: b.min.map(v => all ? v : Math.min(0, v)), max: b.max.map(v => all ? v : Math.max(0, v)), sparse: { count: I.length, indices: { bufferView: view(I), componentType: 5125 }, values: { bufferView: view(V) } } }) });
    }
    mesh.primitives[0].targets = targets; mesh.weights = Array(K).fill(0); mesh.extras = { targetNames: targets.map((_, k) => 'grow_' + String(k).padStart(2, '0')) };
    const M = K + 1, time = Float32Array.from({ length: M }, (_, i) => i * (o.seconds || 5) / K), WT = new Float32Array(M * K); for (let i = 0; i < K; i++) WT[i * K + i] = 1;
    doc.animations = [{ name: 'grow', samplers: [{ input: add({ bufferView: view(time), componentType: 5126, count: M, type: 'SCALAR', min: [0], max: [time[M - 1]] }), output: add({ bufferView: view(WT), componentType: 5126, count: WT.length, type: 'SCALAR' }), interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: 0, path: 'weights' } }] }];
  }
  doc.accessors = acc; doc.bufferViews = views; doc.buffers = [{ byteLength: off }];
  let js = new TextEncoder().encode(JSON.stringify(doc)); const jl = Math.ceil(js.length / 4) * 4, out = new Uint8Array(12 + 8 + jl + 8 + off), v = new DataView(out.buffer); v.setUint32(0, 0x46546C67, true); v.setUint32(4, 2, true); v.setUint32(8, out.length, true); v.setUint32(12, jl, true); v.setUint32(16, 0x4E4F534A, true); out.fill(32, 20, 20 + jl); out.set(js, 20); let p = 20 + jl; v.setUint32(p, off, true); v.setUint32(p + 4, 0x004E4942, true); p += 8; for (const a of parts) { out.set(a, p); p += a.length; } return out;
}
function obj(m, o) {
  const s = shape(m, o.size), f = v => +v.toFixed(5), L = [`# THCD silver`, `o ${o.name}`]; for (let i = 0; i < s.n; i++) L.push(`v ${f(s.P[i * 3])} ${f(s.P[i * 3 + 1])} ${f(s.P[i * 3 + 2])}`); for (let i = 0; i < s.n; i++) L.push(`vn ${s.N[i * 3].toFixed(4)} ${s.N[i * 3 + 1].toFixed(4)} ${s.N[i * 3 + 2].toFixed(4)}`); L.push('s 1');
  for (let i = 0; i < s.I.length; i += 3) { const [a, b, c] = [s.I[i] + 1, s.I[i + 1] + 1, s.I[i + 2] + 1]; L.push(`f ${a}//${a} ${b}//${b} ${c}//${c}`); } return new TextEncoder().encode(L.join('\n') + '\n');
}
function stl(m, o) {                                               // lies flat, ready for a slicer
  const s = shape(m, o.size), n = s.I.length / 3, out = new Uint8Array(84 + n * 50), v = new DataView(out.buffer); let z = 1e9; for (let i = 2; i < s.P.length; i += 3) z = Math.min(z, s.P[i]); v.setUint32(80, n, true); let p = 84;
  for (let i = 0; i < s.I.length; i += 3) { const q = [0, 1, 2].map(k => { const j = s.I[i + k] * 3; return [s.P[j], s.P[j + 1], s.P[j + 2] - z]; }), [a, b, c] = q, u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1; for (const x of N) { v.setFloat32(p, x / l, true); p += 4; } for (const r of q) for (const x of r) { v.setFloat32(p, x, true); p += 4; } p += 2; } return out;
}
function zip(name, data) {                                         // one file, stored
  let t = zip.t; if (!t) { t = zip.t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; t[i] = c; } } let c = -1; for (let i = 0; i < data.length; i++) c = t[(c ^ data[i]) & 255] ^ c >>> 8; c = ~c >>> 0;
  const nm = new TextEncoder().encode(name), d = new Date(), tm = d.getHours() << 11 | d.getMinutes() << 5, dt = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), A = new DataView(new ArrayBuffer(30)), B = new DataView(new ArrayBuffer(46)), E = new DataView(new ArrayBuffer(22)), n = data.length;
  [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [10, tm, 2], [12, dt, 2], [14, c, 4], [18, n, 4], [22, n, 4], [26, nm.length, 2]].forEach(([o, v, s]) => s === 4 ? A.setUint32(o, v, true) : A.setUint16(o, v, true));
  [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [12, tm, 2], [14, dt, 2], [16, c, 4], [20, n, 4], [24, n, 4], [28, nm.length, 2]].forEach(([o, v, s]) => s === 4 ? B.setUint32(o, v, true) : B.setUint16(o, v, true));
  [[0, 0x06054b50, 4], [8, 1, 2], [10, 1, 2], [12, 46 + nm.length, 4], [16, 30 + nm.length + n, 4]].forEach(([o, v, s]) => s === 4 ? E.setUint32(o, v, true) : E.setUint16(o, v, true)); return new Blob([A, nm, data, B, nm, E], { type: 'application/zip' });
}
root.SAVE = { glb, obj, stl, zip };
})(typeof window !== 'undefined' ? window : self);
