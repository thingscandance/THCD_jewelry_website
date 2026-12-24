importScripts('silver.js', 'export.js');
// tips are built a little thicker than they are, so the grid can hold them, and then drawn in to their real thickness
function point(m) { const D = m.data; for (let v = 0; v < m.thin.length; v++) { const s = m.thin[v]; if (s < .999) for (let q = 0; q < 3; q++) D[v * 11 + q] = D[v * 11 + 6 + q] + (D[v * 11 + q] - D[v * 11 + 6 + q]) * s; } }
// Loop subdivision: each triangle into four, on a smooth surface. The normals go through the same weights, or highlights get teeth
function finer(m) {
  const D = m.data, I = m.index, n = D.length / 11, F = I.length / 3, E = new Map(), op = [], ends = [], id = new Uint32Array(F * 3);
  for (let i = 0; i < F; i++) for (let k = 0; k < 3; k++) { const a = I[i * 3 + k], b = I[i * 3 + (k + 1) % 3], c = I[i * 3 + (k + 2) % 3], key = a < b ? a * n + b : b * n + a; let e = E.get(key); if (e === undefined) { E.set(key, e = ends.length / 2); ends.push(a, b); op.push(c, -1); } else op[e * 2 + 1] = op[e * 2 + 1] === -1 ? c : -2; id[i * 3 + k] = e; }
  const N = ends.length / 2, O = new Float32Array((n + N) * 11), S = new Float32Array(n * 7), C = new Uint16Array(n); O.set(D);
  for (let e = 0; e < N; e++) { const a = ends[e * 2] * 11, b = ends[e * 2 + 1] * 11, c = op[e * 2] * 11, d = op[e * 2 + 1], o = (n + e) * 11; for (let q = 0; q < 11; q++) O[o + q] = (D[a + q] + D[b + q]) / 2; for (let k = 0; k < 7; k++) { const q = k < 6 ? k : 10; if (d >= 0) O[o + q] = (D[a + q] + D[b + q]) * .375 + (D[c + q] + D[d * 11 + q]) * .125; S[a / 11 * 7 + k] += D[b + q]; S[b / 11 * 7 + k] += D[a + q]; } const l = Math.hypot(O[o + 3], O[o + 4], O[o + 5]) || 1; O[o + 3] /= l; O[o + 4] /= l; O[o + 5] /= l; C[a / 11]++; C[b / 11]++; }
  for (let v = 0; v < n; v++) { const k = C[v]; if (k < 3) continue; const w = (.625 - (.375 + .25 * Math.cos(Math.PI * 2 / k)) ** 2) / k; for (let j = 0; j < 7; j++) { const q = j < 6 ? j : 10; O[v * 11 + q] = D[v * 11 + q] * (1 - k * w) + S[v * 7 + j] * w; } const o = v * 11, l = Math.hypot(O[o + 3], O[o + 4], O[o + 5]) || 1; O[o + 3] /= l; O[o + 4] /= l; O[o + 5] /= l; }
  const J = new Uint32Array(F * 12); for (let i = 0; i < F; i++) { const [a, b, c] = [I[i * 3], I[i * 3 + 1], I[i * 3 + 2]], x = n + id[i * 3], y = n + id[i * 3 + 1], z = n + id[i * 3 + 2]; J.set([a, x, z, x, b, y, z, y, c, x, y, z], i * 12); } return { ...m, thin: null, data: O, index: J };
}
// the second layer goes behind the first or in front of it, touching it
function join(a, b, o) {
  const A = a.data, B = b.data, span = D => { let lo = 1e9, hi = -1e9; for (let i = 2; i < D.length; i += 11) { if (D[i] < lo) lo = D[i]; if (D[i] > hi) hi = D[i]; } return [lo, hi]; }, [al, ah] = span(A), [bl, bh] = span(B), z = o.front ? ah - bl * o.r - .02 : al - bh * o.r + .02, data = new Float32Array(A.length + B.length), index = new Uint32Array(a.index.length + b.index.length), n = A.length / 11; data.set(A); data.set(B, A.length); index.set(a.index);
  for (let i = A.length; i < data.length; i += 11) for (const q of [0, 6]) { data[i + q] = data[i + q] * o.r + o.x; data[i + q + 1] = data[i + q + 1] * o.r + o.y; data[i + q + 2] = data[i + q + 2] * o.r + z; }
  for (let i = 0; i < b.index.length; i++) index[a.index.length + i] = b.index[i] + n; return { ...a, data, index, thin: null, tmax: Math.max(a.tmax || 0, b.tmax || 0) };
}
onmessage = e => {
  const { id, caps, h, fine, out, k, more } = e.data;
  try {
    if (!fine) for (const c of caps) { c.ra = Math.max(c.ra, h * .6); c.rb = Math.max(c.rb, h * .6); }      // tips thinner than the grid would break into crumbs
    let m = fine ? CAST.skin(caps, h, k) : CAST.meshFrom(caps, h, false, k); if (fine) { point(m); for (let q = 0; q < (e.data.finer || 0); q++) m = finer(m); } if (!out) return postMessage({ id, m }, [m.data.buffer, m.index.buffer]);
    if (more) { const n = CAST.skin(more.caps, more.h, more.k); point(n); m = join(m, n, more); }
    const file = SAVE[out.format](m, out); postMessage({ id, file, verts: m.data.length / 11, faces: m.index.length / 3 }, [file.buffer]);
  } catch (err) { postMessage({ id, error: String(err) }); }
};
