(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const FONTS = [{ css: 'Geist', weight: 200 }, { css: 'Unbounded', weight: 200 }, { css: 'Comfortaa', weight: 300 }, { css: 'Marck Script', weight: 400 }, { css: 'Playfair Display', weight: 400 }, { css: 'Caveat', weight: 400 }, { css: 'UnifrakturMaguntia', weight: 400, note: 'latin only' }];
const BASE = { body: .042, claws: .5, length: .38, net: .3, drips: .2, depth: .07, rough: .4, track: .06 };
const st = { mode: 'type', text: 'THCD', font: 0, p: { ...BASE }, seed: 4, hand: [], turn: false }, KEY = 'thcd-silver';
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) { Object.assign(st, o); st.p = { ...BASE, ...o.p }; if (!FONTS[st.font]) st.font = 0; } } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ mode: st.mode, text: st.text, font: st.font < 7 ? st.font : 0, p: st.p, seed: st.seed, hand: st.hand.map(k => ({ ...k, pts: k.pts.map(q => q.map(v => +v.toFixed(3))) })) })); } catch (e) {} };

const cv = $('#gl'), stage = CAST.Stage(cv, 'env.jpg'); if (!stage) { $('#nogl').hidden = false; return; }
const view = { px: .4, cx: 0, cy: 0, w: 1.6, rot: 0, tilt: 0, goal: null, z: 1, sx: 0, sy: 0 }, Z = { z: 1, sx: 0, sy: 0 }, handview = (w, h) => w < h ? 3.1 : 2.3; let g = [0, 0], T = [0, 0], rate = 1, full = null, live = null, merged = 0, cur = null, awake = 0;
const say = (t, bad) => { $('#status').textContent = t; $('#status').classList.toggle('bad', !!bad); };

/* two workers: a quick one for the line being written, one for everything */
function Hand(done) { const w = new Worker('worker.js'); let busy = null, next = null, id = 0; const go = j => { busy = j; w.postMessage({ id: j.id = ++id, caps: j.caps, h: j.h, fine: j.fine, out: j.out }); }; w.onmessage = e => { const j = busy; busy = null; if (next) { const n = next; next = null; go(n); } if (e.data.error) { say('This one did not build: ' + e.data.error, 1); return; } (j.done || done)(e.data, j); }; w.onerror = () => { busy = null; say('The page could not start its worker.', 1); }; return { put(j) { busy ? next = j : go(j); }, get busy() { return !!busy; }, drop() { next = null; if (busy) busy.base = -1; } }; }
const quick = Hand((r, j) => { if (j.base !== merged) return; stage.load(r.m, 1); wake(); }), whole = Hand((r, j) => { if (j.stamp < shown) return; shown = j.stamp; stage.load(r.m, 0); $('#count').textContent = Math.round(r.m.data.length / 11000) + 'k vertices'; if (j.from != null) g[0] = j.from; T[0] = j.T; rate = Math.max(1, j.T / 5); if (j.hand) { merged = j.n; if (st.hand.length > merged || cur) livemesh(); else stage.load(null, 1); } else stage.load(null, 1); if (j.fit) fit(r.m); wake(); if (!j.fine && j.stamp === stamp) later(); }), saver = Hand(() => {});
let stamp = 0, shown = 0, tFine = 0, lastKeys = [];
const vol = caps => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of caps) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i], c.b[i]); hi[i] = Math.max(hi[i], c.a[i], c.b[i]); } return hi.reduce((v, x, i) => v * (x - lo[i] + .34), 1); }, step = (caps, h, max) => Math.max(h, Math.cbrt(vol(caps) / max));

async function strokes() { if (st.mode === 'hand') return st.hand.map((k, i) => ({ ...k, si: i })); return LETTERS.lay(st.text, FONTS[st.font], { track: st.p.track }); }
async function build(o = {}) {
  const me = ++stamp, S = await strokes(); if (me !== stamp) return; const hand = st.mode === 'hand';
  if (!S.length) { shown = me; stage.load(null, 0); if (!cur) stage.load(null, 1); full = null; merged = 0; lastKeys = []; $('#count').textContent = ''; $('#save').disabled = true; $('#hint').hidden = !hand; wake(); return; }
  $('#hint').hidden = true; full = SILVER.grow(S, st.p, st.seed); $('#save').disabled = false; let from = null;
  if (o.from === 'start') from = 0; else if (o.from === 'last' && hand) from = full.lines[full.lines.length - 1].caps.at(-1).t1 + .3;
  else if (o.from === 'new') { const K = S.map(s => s.key), n = K.findIndex((k, i) => k !== lastKeys[i]); from = n < 0 ? null : full.lines[n].caps[0].t0; }
  lastKeys = S.map(s => s.key); if (from == null) g[0] = Math.max(g[0], o.from ? 0 : full.T + 1); if (from == null && !o.from) from = full.T + 1;
  whole.put({ caps: full.caps, h: step(full.caps, .027, 1.6e6), stamp: me, from, T: full.T, hand, n: S.length, fit: !hand || o.fit });
}
const later = () => { clearTimeout(tFine); tFine = setTimeout(() => { if (cur || !full) return; whole.put({ caps: full.caps, h: step(full.caps, .0165, 5e6), fine: true, stamp, from: null, T: full.T, hand: st.mode === 'hand', n: st.hand.length, fit: st.mode !== 'hand' }); }, 260); };
function livemesh() { const S = st.hand.slice(merged).map((k, i) => ({ ...k, si: merged + i })); if (cur && cur.pts.length > 1) S.push({ ...cur, si: st.hand.length }); if (!S.length) return; live = SILVER.grow(S, { ...st.p, net: 0, drips: 0 }, st.seed); T[1] = live.lines.at(-1).caps.at(-1).t1 + .3; g[1] = Math.max(live.base === merged ? g[1] : 0, T[1]); quick.put({ caps: live.caps, h: .026, base: merged }); }

function fit(m) { const W = m.hi[0] - m.lo[0], H = m.hi[1] - m.lo[1]; view.goal = { px: 0, W, H, cx: (m.hi[0] + m.lo[0]) / 2, cy: (m.hi[1] + m.lo[1]) / 2, w: Math.max(W, H) / 2 }; if (!view.set) aim(1); }
function aim(k) { const w = cv.clientWidth || 1, h = cv.clientHeight || 1, a = st.mode === 'hand' ? { px: Math.min(w, h) / handview(w, h) / h, cx: 0, cy: 0, w: handview(w, h) * Math.max(w, h) / Math.min(w, h) / 2 } : view.goal ? { ...view.goal, px: Math.min(.86 * w / view.goal.W, .84 * h / view.goal.H, h * .62) / h } : view; let d = 0; for (const q of ['px', 'cx', 'cy', 'w']) { const e = a[q] - view[q]; d += Math.abs(e); view[q] += e * k; } for (const q in Z) { const e = Z[q] - view[q]; d += Math.abs(e); view[q] += e * k; } if (view.goal || st.mode === 'hand') view.set = 1; return d; }
function wake() { if (!awake) { awake = 1; last = performance.now(); requestAnimationFrame(tick); } }
let last = 0, flat = false;
function draw() { const r = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } stage.draw({ px: view.px * view.z, sx: view.sx, sy: view.sy, cx: view.cx, cy: view.cy, rot: view.rot, tilt: view.tilt, persp: Math.min(.16, .42 / view.w), g, time: 0 }, w, h); }
function tick(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; g[0] += dt * rate; g[1] += dt; const d = aim(1 - Math.exp(-dt * 9)); if (flat) { const k = 1 - Math.exp(-dt * 12); view.rot -= view.rot * k; view.tilt -= view.tilt * k; if (Math.abs(view.rot) + Math.abs(view.tilt) < .002) { view.rot = view.tilt = 0; flat = false; } } draw(); if (g[0] < T[0] + .5 || cur || g[1] < T[1] + .8 || d > .002 || flat || drag || pinch) requestAnimationFrame(tick); else awake = 0; }

/* the field: write or turn */
const mid = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - r.width / 2) / r.height, -(e.clientY - r.top - r.height / 2) / r.height]; };      // from the centre, in heights of the field
const at = e => { const [x, y] = mid(e), k = view.px * view.z; return [(x - view.sx) / k + view.cx, (y - view.sy) / k + view.cy]; }; let drag = null, pinch = null; const touch = new Map();
const writing = () => st.mode === 'hand' && !st.turn;
// zoom keeps the point under the cursor or between the fingers in place
function zoom(k, c = [0, 0], now) { const z = clamp(Z.z * k, .4, 8), q = z / Z.z; Z.sx = c[0] - (c[0] - Z.sx) * q; Z.sy = c[1] - (c[1] - Z.sy) * q; Z.z = z; if (now) Object.assign(view, Z); $('#zv').textContent = Math.round(z * 100) + '%'; wake(); }
function unzoom() { Object.assign(Z, { z: 1, sx: 0, sy: 0 }); $('#zv').textContent = '100%'; wake(); }
const two = () => { const [a, b] = [...touch.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || .001, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
cv.addEventListener('wheel', e => { e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1); zoom(Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .01 : .0022)), mid(e)); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') touch.set(e.pointerId, mid(e)); if (e.button === 1) e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  if (touch.size > 1) { if (cur) { cur = null; quick.drop(); st.hand.length > merged ? livemesh() : stage.load(null, 1); $('#hint').hidden = !!st.hand.length; } drag = null; pinch = two(); wake(); return; }
  if (e.button || !writing()) drag = { x: e.clientX, y: e.clientY, r: view.rot, t: view.tilt, sx: Z.sx, sy: Z.sy, pan: e.button === 2 || e.shiftKey };
  else { if (cur) return; if (view.rot || view.tilt) { view.rot = view.tilt = 0; } $('#hint').hidden = true; clearTimeout(tFine); Object.assign(Z, { z: view.z, sx: view.sx, sy: view.sy }); cur = { pts: [at(e)], raw: at(e), hand: true, open: true, id: e.pointerId }; g[1] = 0; } wake();
});
cv.addEventListener('pointermove', e => {
  if (touch.has(e.pointerId)) touch.set(e.pointerId, mid(e));
  if (pinch) { if (touch.size < 2) return; const n = two(); Z.sx += n.c[0] - pinch.c[0]; Z.sy += n.c[1] - pinch.c[1]; zoom(n.d / pinch.d, n.c, 1); pinch = n; return; }
  if (cur && e.pointerId === cur.id) { for (const q of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const p = at(q), r = cur.raw; r[0] += (p[0] - r[0]) * .55; r[1] += (p[1] - r[1]) * .55; const z = cur.pts.at(-1); if (Math.hypot(r[0] - z[0], r[1] - z[1]) > .05) { cur.pts.push([r[0], r[1]]); cur.dirty = 1; } } if (cur.dirty && !quick.busy) { cur.dirty = 0; livemesh(); } }
  else if (drag) { const h = cv.clientHeight; if (drag.pan) { Z.sx = view.sx = drag.sx + (e.clientX - drag.x) / h; Z.sy = view.sy = drag.sy - (e.clientY - drag.y) / h; } else { view.rot = drag.r + (e.clientX - drag.x) * .008; view.tilt = clamp(drag.t + (e.clientY - drag.y) * .006, -1.2, 1.2); } wake(); }
});
const end = e => { touch.delete(e.pointerId); if (pinch) { if (!touch.size) pinch = null; return; } drag = null; if (!cur || e.pointerId !== cur.id) return; const k = cur, p = at(e), z = k.pts.at(-1); if (e.type === 'pointerup' && Math.hypot(p[0] - z[0], p[1] - z[1]) > .03) k.pts.push(p); if (k.pts.length < 2) k.pts.push([k.pts[0][0] + .01, k.pts[0][1] - .06]); cur = null; st.hand.push({ pts: k.pts, hand: true }); livemesh(); keep(); buttons(); build({ from: 'last' }); };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

/* controls */
function buttons() { const h = st.mode === 'hand'; $$('[data-mode]').forEach(b => { b.classList.toggle('on', b.dataset.mode === st.mode); b.setAttribute('aria-pressed', b.dataset.mode === st.mode); }); $('#typed').hidden = h; $('#byhand').hidden = !h; $('#pens').hidden = !h; $('#w').classList.toggle('on', !st.turn); $('#r').classList.toggle('on', st.turn); $('#undo').hidden = $('#clear').hidden = !h; $('#undo').disabled = $('#clear').disabled = !st.hand.length; cv.style.touchAction = 'none'; cv.style.cursor = writing() ? 'crosshair' : 'grab'; document.body.classList.toggle('hand', h); $('#trackrow').hidden = $('#front').hidden = h; }
const fontsUI = () => { const el = $('#fonts'); el.textContent = ''; FONTS.forEach((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (i === st.font ? ' on' : ''); b.setAttribute('aria-pressed', i === st.font); b.style.fontFamily = `"${f.css}"`; b.style.fontWeight = f.weight || 400; b.textContent = f.name || f.css; if (f.note) b.title = f.note; b.onclick = () => { st.font = i; fontsUI(); keep(); build({ from: 'start' }); }; el.append(b); }); };
$$('[data-mode]').forEach(b => b.onclick = () => { if (st.mode === b.dataset.mode) return; st.mode = b.dataset.mode; merged = 0; view.rot = view.tilt = 0; unzoom(); lastKeys = []; stage.load(null, 0); stage.load(null, 1); buttons(); keep(); build({ from: 'start' }); });
$('#text').value = st.text; let tt = 0; $('#text').oninput = e => { st.text = e.target.value; if (Z.z !== 1) unzoom(); clearTimeout(tt); tt = setTimeout(() => { keep(); build({ from: 'new' }); }, 90); };
$('#own').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const css = 'own' + FONTS.length, ff = new FontFace(css, await f.arrayBuffer()); await ff.load(); document.fonts.add(ff); FONTS.push({ css, weight: 400, name: f.name.replace(/\.\w+$/, '').slice(0, 28) }); st.font = FONTS.length - 1; fontsUI(); build({ from: 'start' }); say(''); } catch (x) { say('This font file could not be read.', 1); } e.target.value = ''; };
$$('[data-p]').forEach(i => { i.value = st.p[i.dataset.p]; i.oninput = () => { st.p[i.dataset.p] = +i.value; keep(); clearTimeout(tFine); build(); }; });
$('#w').onclick = () => { st.turn = false; flat = true; buttons(); wake(); }; $('#r').onclick = () => { st.turn = true; buttons(); };
$('#undo').onclick = () => { st.hand.pop(); merged = Math.min(merged, st.hand.length); stage.load(null, 1); keep(); buttons(); build(); }; $('#clear').onclick = () => { st.hand = []; merged = 0; stage.load(null, 1); keep(); buttons(); build(); };
$('#replay').onclick = () => { g[0] = 0; wake(); }; $('#zin').onclick = () => zoom(1.35); $('#zout').onclick = () => zoom(1 / 1.35); $('#zv').onclick = unzoom; $('#front').onclick = () => { flat = true; wake(); };
$('#shuffle').onclick = () => { st.seed = 1 + Math.floor(Math.random() * 99999); keep(); build(); }; $('#reset').onclick = () => { st.p = { ...BASE }; $$('[data-p]').forEach(i => i.value = st.p[i.dataset.p]); keep(); build(); };

/* files */
const pick = (n, f) => { const B = $$(`[data-${n}]`); B.forEach(b => b.onclick = () => { B.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); f && f(b.dataset[n]); }); return () => B.find(b => b.classList.contains('on')).dataset[n]; };
const fmt = pick('fmt', v => { $('#growrow').hidden = v !== 'glb'; $('#how').textContent = { glb: 'Blender: File, Import, glTF 2.0. Comes with a silver material.', obj: 'Blender: File, Import, Wavefront. Mesh only.', stl: 'For 3D printing: lies flat, slicers read the height in millimetres.' }[v]; }), det = pick('det');
let sandbox = null; if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { sandbox = d; }).catch(() => {});
async function give(name, data, fmt) { if (sandbox) { const z = fmt !== 'stl'; await sandbox.save({ filename: z ? name.replace(/\.\w+$/, '.zip') : name, data: z ? SAVE.zip(name, data) : new Blob([data]) }); return z ? ' (in a .zip)' : ''; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return ''; }
$('#save').onclick = () => {
  if (!full) return; const f = fmt(), size = clamp(parseFloat(String($('#size').value).replace(',', '.')) || 1, .001, 10000), word = st.mode === 'hand' ? 'handwriting' : (st.text.trim().split('\n')[0].replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 24) || 'text'), h = step(full.caps, { low: .024, medium: .0145, high: .0095 }[det()], { low: 3e6, medium: 9e6, high: 2.6e7 }[det()]), b = $('#save'); b.disabled = true; say('Building the model…');
  saver.put({ caps: full.caps, h, fine: true, out: { format: f, size, name: 'silver_' + word.replace(/\s+/g, '_'), grow: f === 'glb' && $('#grow').checked, seconds: 5 }, done: async r => { b.disabled = false; const name = 'silver ' + word + '.' + f; try { const z = await give(name, r.file, f); say(`${name}${z} · ${Math.round(r.faces / 1000)}k triangles · ${(r.file.byteLength / 1048576).toFixed(1)} MB`); } catch (x) { say(x && x.code === 'declined' ? 'Not saved.' : 'Could not save the file here.', x && x.code !== 'declined'); } } });
  setTimeout(() => { b.disabled = !full; }, 60000);
};
new ResizeObserver(() => { wake(); }).observe(cv);
window.SILVERPAGE = { st, view, get g() { return g; }, get T() { return T; }, get full() { return full; }, get busy() { return whole.busy || quick.busy || saver.busy; }, build, draw };
fontsUI(); buttons(); build({ from: 'start' });
})();
