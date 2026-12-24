// Turns any glyph of any font into its centre lines: draw it, thin it to one pixel, walk the pixels.
(function () {
'use strict';
const EM = 230, cache = new Map();
function thin(a, w, h) {                                           // Zhang-Suen
  let more = true; const del = []; const at = (x, y) => a[y * w + x];
  while (more) { more = false; for (let s = 0; s < 2; s++) { del.length = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { if (!at(x, y)) continue; const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)]; let n = 0, c = 0; for (let i = 0; i < 8; i++) { n += p[i]; if (!p[i] && p[(i + 1) % 8]) c++; }
    if (n < 2 || n > 6 || c !== 1) continue; if (s ? (p[0] * p[2] * p[6] || p[0] * p[4] * p[6]) : (p[0] * p[2] * p[4] || p[2] * p[4] * p[6])) continue; del.push(y * w + x); } if (del.length) more = true; for (const i of del) a[i] = 0; } }
}
function trace(a, w, h, minLen) {
  const N8 = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]], on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[y * w + x], nb = (x, y) => N8.map(([i, j]) => [x + i, y + j]).filter(([x, y]) => on(x, y));
  const node = new Int32Array(w * h).fill(-1), C = [], px = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) px.push([x, y]);
  const isNode = (x, y) => { const p = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].map(([i, j]) => on(x + i, y + j) ? 1 : 0); let c = 0; for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) c++; return c !== 2; };
  const cand = px.filter(([x, y]) => isNode(x, y) || nb(x, y).length > 2 && isNode(x, y)); const cs = new Set(cand.map(([x, y]) => y * w + x));
  for (const [x, y] of cand) { if (node[y * w + x] >= 0) continue; const id = C.length, q = [[x, y]], all = []; node[y * w + x] = id; while (q.length) { const [u, v] = q.pop(); all.push([u, v]); for (const [i, j] of nb(u, v)) if (cs.has(j * w + i) && node[j * w + i] < 0) { node[j * w + i] = id; q.push([i, j]); } } C.push({ x: all.reduce((s, p) => s + p[0], 0) / all.length, y: all.reduce((s, p) => s + p[1], 0) / all.length, px: all }); }
  const used = new Uint8Array(w * h), E = [];
  const walk = (from, sx, sy) => { const P = [[C[from].x, C[from].y], [sx, sy]]; used[sy * w + sx] = 1; let x = sx, y = sy, px0 = -1; for (;;) { const nx = nb(x, y); const e = nx.find(([i, j]) => node[j * w + i] >= 0 && (node[j * w + i] !== from || P.length > 6)); if (e) { const id = node[e[1] * w + e[0]]; P.push([C[id].x, C[id].y]); return { P, a: from, b: id }; } const n = nx.find(([i, j]) => !used[j * w + i] && node[j * w + i] < 0); if (!n) return { P, a: from, b: -1 }; [x, y] = n; used[y * w + x] = 1; P.push([x, y]); } };
  C.forEach((c, id) => { for (const [x, y] of c.px) for (const [i, j] of nb(x, y)) { if (node[j * w + i] >= 0 && node[j * w + i] !== id && node[j * w + i] > id) { E.push({ P: [[c.x, c.y], [C[node[j * w + i]].x, C[node[j * w + i]].y]], a: id, b: node[j * w + i] }); } if (node[j * w + i] < 0 && !used[j * w + i]) E.push(walk(id, i, j)); } });
  for (const [x, y] of px) if (!used[y * w + x] && node[y * w + x] < 0) { const P = [[x, y]]; used[y * w + x] = 1; let u = x, v = y; for (;;) { const n = nb(u, v).find(([i, j]) => !used[j * w + i] && node[j * w + i] < 0); if (!n) break; [u, v] = n; used[v * w + u] = 1; P.push([u, v]); } if (P.length > 5) { P.push(P[0].slice()); E.push({ P, a: -2, b: -2 }); } else if (P.length > 0 && px.length < 12) E.push({ P: [P[0], [P[0][0], P[0][1] + 3]], a: -3, b: -3 }); }
  const len = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; }, deg = id => E.reduce((n, e) => n + (e.a === id) + (e.b === id), 0);
  for (let k = 0; k < 2; k++) for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; if (e.a < 0 || e.b < 0 || E.length < 2) continue; if ((deg(e.a) === 1) !== (deg(e.b) === 1) && len(e.P) < minLen) E.splice(i, 1); }
  // through a crossing the pen goes straight on
  const dir = (P, end) => { const n = Math.min(P.length - 1, 9), a = end ? P[P.length - 1] : P[0], b = end ? P[P.length - 1 - n] : P[n], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let id = 0; id < C.length; id++) for (;;) { const ends = []; E.forEach((e, i) => { if (e.a === id) ends.push([i, 0]); if (e.b === id) ends.push([i, 1]); }); let best = null, bd = ends.length === 2 ? .2 : -.8; for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) { if (ends[i][0] === ends[j][0]) continue; const u = dir(E[ends[i][0]].P, ends[i][1]), v = dir(E[ends[j][0]].P, ends[j][1]), d = u[0] * v[0] + u[1] * v[1]; if (d < bd) { bd = d; best = [ends[i], ends[j]]; } }
    if (!best) break; const [[i, ei], [j, ej]] = best, A = E[i], B = E[j], Pa = ei ? A.P : A.P.slice().reverse(), Pb = ej ? B.P.slice().reverse() : B.P, m = { P: Pa.concat(Pb.slice(1)), a: ei ? A.a : A.b, b: ej ? B.a : B.b }; E.splice(Math.max(i, j), 1); E.splice(Math.min(i, j), 1); E.push(m); }
  return E.map(e => e.P);
}
function smooth(P, step) {
  const closed = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 2 && P.length > 12; let Q = P;
  for (let k = 0; k < 3; k++) { const n = Q.length; Q = Q.map((p, i) => { if (!closed && (i === 0 || i === n - 1)) return p; let x = 0, y = 0, m = 0; for (let j = -4; j <= 4; j++) { let q = i + j; if (closed) q = (q + n - 1) % (n - 1); else q = Math.max(0, Math.min(n - 1, q)); x += Q[q][0]; y += Q[q][1]; m++; } return [x / m, y / m]; }); if (closed) Q[n - 1] = Q[0].slice(); }
  const out = [Q[0]]; let d = 0; for (let i = 1; i < Q.length; i++) { d += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); if (d >= step || i === Q.length - 1) { out.push(Q[i]); d = 0; } } if (out.length > 2 && !closed) { const a = out[out.length - 1], b = out[out.length - 2]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < step * .4) out.splice(out.length - 2, 1); } return out;
}
function glyph(ch, font) {
  const key = font.css + '|' + ch; if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), f = `${font.weight || 200} ${EM}px ${font.css}`; g.font = f; const m = g.measureText(ch), cap = g.measureText('H').actualBoundingBoxAscent || EM * .7, l = Math.ceil(m.actualBoundingBoxLeft) + 6, w = Math.max(8, l + Math.ceil(m.actualBoundingBoxRight) + 6), up = Math.ceil(m.actualBoundingBoxAscent) + 6, h = Math.max(8, up + Math.ceil(m.actualBoundingBoxDescent) + 6);
  c.width = w; c.height = h; g.font = f; g.fillStyle = '#000'; g.fillText(ch, l, up); const d = g.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  for (let x = 0; x < w; x++) a[x] = a[(h - 1) * w + x] = 0; for (let y = 0; y < h; y++) a[y * w] = a[y * w + w - 1] = 0;
  let S = []; if (ch.trim()) { thin(a, w, h); S = trace(a, w, h, cap * .085).map(P => smooth(P, cap * .055).map(([x, y]) => [(x - l) / cap, (up - y) / cap])); }
  S.sort((A, B) => Math.min(...A.map(p => p[0])) - Math.min(...B.map(p => p[0]))); const r = { S, adv: m.width / cap }; cache.set(key, r); return r;
}
window.LETTERS = {
  // text → strokes, one unit is the height of a capital letter
  async lay(text, font, o) {
    try { await document.fonts.load(`${font.weight || 200} 60px ${font.css}`, text || 'A'); } catch (e) {}
    const lines = text.replace(/\r/g, '').split('\n'), out = [], lead = o.lead || 1.75; lines.forEach((ln, li) => { const G = [...ln].map(c => glyph(c, font)), W = G.reduce((s, q) => s + q.adv + o.track, 0) - o.track; let x = -W / 2; const y = ((lines.length - 1) / 2 - li) * lead - .5; const C = [...ln]; G.forEach((q, k) => { q.S.forEach(P => out.push({ pts: P.map(([a, b]) => [x + a, y + b]), key: li + '.' + k + '.' + C[k] + '.' + font.css })); x += q.adv + o.track; }); }); return out;
  }
};
})();
