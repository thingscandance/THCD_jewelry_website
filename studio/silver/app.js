(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const FONTS = [{ css: 'Geist', weight: 200 }, { css: 'Unbounded', weight: 200 }, { css: 'Comfortaa', weight: 300 }, { css: 'Marck Script', weight: 400 }, { css: 'Playfair Display', weight: 400 }, { css: 'Caveat', weight: 400 }, { css: 'UnifrakturMaguntia', weight: 400, note: 'latin only' }];
// starting shapes for text: the first one is the default
const LOOKS = { thcd: { body: .048, claws: .5, length: .4, curl: 0, net: 0, drips: .12, holes: 0, depth: .05, rough: .34, track: .12, fine: .85 }, clean: { body: .05, claws: .28, length: .32, curl: 0, net: 0, drips: 0, holes: 0, depth: .03, rough: .15, track: .14, fine: .6 }, claws: { body: .042, claws: .5, length: .4, curl: 0, net: 0, drips: 0, holes: 0, depth: .03, rough: .2, track: .18, fine: .55 }, curls: { body: .038, claws: .4, length: .34, curl: .55, net: 0, drips: 0, holes: 0, depth: .03, rough: .15, track: .18, fine: .62 }, drips: { body: .052, claws: .25, length: .28, curl: 0, net: 0, drips: .5, holes: 0, depth: .03, rough: .2, track: .2, fine: .5 }, wild: { body: .042, claws: .5, length: .38, curl: 0, net: .3, drips: .2, holes: 0, depth: .07, rough: .4, track: .06, fine: 1 } };
const BASE = { type: LOOKS.thcd, sigil: { body: .03, claws: .5, length: .42, curl: .7, net: 0, drips: 0, holes: .6, depth: .04, rough: .25, track: 0 } };
// text and handwriting share their shape settings, the sigil has its own
const st = { mode: 'type', text: 'Silver', font: 0, seeds: { type: 4, sigil: 4 }, get seed() { return this.seeds[this.kind]; }, set seed(v) { this.seeds[this.kind] = v; }, turn: false, axes: 1, shapes: { type: { ...BASE.type }, sigil: { ...BASE.sigil } }, lines: { hand: [], sigil: [] }, get kind() { return this.mode === 'sigil' ? 'sigil' : 'type'; }, get p() { return this.shapes[this.kind]; }, get hand() { return this.lines[this.mode === 'sigil' ? 'sigil' : 'hand']; }, set hand(v) { this.lines[this.mode === 'sigil' ? 'sigil' : 'hand'] = v; } }, KEY = 'thcd-silver-2', drawn = () => st.mode !== 'type', sym = () => st.mode === 'sigil' ? st.axes : 0;
try { let o = JSON.parse(localStorage.getItem(KEY)); if (!o && (o = JSON.parse(localStorage.getItem('thcd-silver')))) { delete o.p; delete o.shapes; } if (o) { if (o.seed) st.seeds.type = o.seed; Object.assign(st.seeds, o.seeds); for (const k of ['mode', 'text', 'font', 'axes']) if (o[k] != null) st[k] = o[k]; Object.assign(st.shapes.type, o.p, o.shapes && o.shapes.type); Object.assign(st.shapes.sigil, o.shapes && o.shapes.sigil); st.lines.hand = o.lines ? o.lines.hand : o.hand || []; st.lines.sigil = o.lines ? o.lines.sigil : []; if (!FONTS[st.font]) st.font = 0; } } catch (e) {}
const short = L => L.map(k => ({ ...k, pts: k.pts.map(q => q.map(v => +v.toFixed(3))) })), keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ mode: st.mode, text: st.text, font: st.font < 7 ? st.font : 0, seeds: st.seeds, axes: st.axes, shapes: st.shapes, lines: { hand: short(st.lines.hand), sigil: short(st.lines.sigil) } })); } catch (e) {} };

const cv = $('#gl'), stage = CAST.Stage(cv, 'env.jpg'); if (!stage) { $('#nogl').hidden = false; return; }
const view = { px: .4, cx: 0, cy: 0, w: 1.6, rot: 0, tilt: 0, goal: null, z: 1, sx: 0, sy: 0, bx: 0, by: 0 }, Z = { z: 1, sx: 0, sy: 0 }, handview = (w, h) => w < h ? st.mode === 'sigil' ? 2.4 : 3.1 : st.mode === 'sigil' ? 2.6 : 2.3; let g = [0, 0], T = [0, 0], rate = 1, full = null, live = null, merged = 0, cur = null, awake = 0;
// the scene, filled in further down
let S = null, back = null, lab = null, clock = 0, show = null, filming = null, freeze = false, broken = '', shots = [], on = () => false, moving = () => false, post = () => null, scene = null;
const say = (t, bad) => { $('#status').textContent = t; $('#status').classList.toggle('bad', !!bad); };

/* two workers: a quick one for the line being written, one for everything */
function Hand(done) { const w = new Worker('worker.js'); let busy = null, next = null, id = 0; const go = j => { busy = j; w.postMessage({ id: j.id = ++id, caps: j.caps, h: j.h, fine: j.fine, out: j.out, finer: j.finer, k: st.mode === 'sigil' ? 80 : 36 }); }; w.onmessage = e => { const j = busy; busy = null; if (next) { const n = next; next = null; go(n); } if (e.data.error) { say('This one did not build: ' + e.data.error, 1); return; } (j.done || done)(e.data, j); }; w.onerror = () => { busy = null; say('The page could not start its worker.', 1); }; return { put(j) { busy ? next = j : go(j); }, get busy() { return !!busy; }, drop() { next = null; if (busy) busy.base = -1; } }; }
const quick = Hand((r, j) => { if (j.base !== merged) return; stage.load(r.m, 1); wake(); }), whole = Hand((r, j) => { if (j.stamp < shown) return; shown = j.stamp; stage.load(screen = r.m, 0); $('#count').textContent = Math.round(r.m.data.length / 11000) + 'k vertices'; if (j.from != null) g[0] = j.from; T[0] = j.T; rate = Math.max(1, j.T / 5); if (j.hand) { merged = j.n; if (st.hand.length > merged || cur) livemesh(); else stage.load(null, 1); } else stage.load(null, 1); if (j.fit) fit(r.m); if (j.whole) enter(r.m); wake(); if (!j.fine && j.stamp === stamp) later(); }), saver = Hand(() => {});
let screen = null, stamp = 0, shown = 0, tFine = 0;
const vol = caps => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of caps) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i], c.b[i]); hi[i] = Math.max(hi[i], c.a[i], c.b[i]); } return hi.reduce((v, x, i) => v * (x - lo[i] + .34), 1); }, step = (caps, h, max) => Math.max(h, Math.cbrt(vol(caps) / max));

// grid step of the fine skin: the long figures get a slightly wider one, so the wait stays the same
const fineness = h => { let a = 0; for (const c of full.caps) a += Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]) * (c.ra + c.rb) * 3.2; return h * Math.max(1, Math.sqrt(a / 9)); };
async function strokes() { if (drawn()) return st.hand.map((k, i) => ({ ...k, si: i })); const L = post(), text = L && S.stack && !L.box.roll ? POST.stack(st.text, L.box.w, L.box.h) : st.text; return LETTERS.lay(text, FONTS[st.font], { track: st.p.track, lead: L ? 1.2 : 0 }); }
async function build(o = {}) {
  const me = ++stamp, S = await strokes(); if (me !== stamp) return; const hand = drawn();
  if (!S.length) { shown = me; stage.load(screen = null, 0); $('#png').disabled = true; if (!cur) stage.load(null, 1); full = null; merged = 0; $('#count').textContent = ''; $('#save').disabled = true; $('#hint').hidden = !hand; wake(); return; }
  $('#hint').hidden = true; full = SILVER.grow(S, st.p, st.seed, sym()); $('#save').disabled = $('#png').disabled = false; let from = null;
  if (o.from === 'last' && hand) from = full.lines[full.lines.length - 1].caps.at(-1).t1 + .3;
  else from = full.T + 1;      // it is there at once; the growth plays on the button
  whole.put({ caps: full.caps, h: step(full.caps, .027, 1.6e6), stamp: me, from, T: full.T, hand, n: S.length, fit: !hand, whole: o.whole });
}
const later = () => { clearTimeout(tFine); tFine = setTimeout(() => { if (cur || !full) return; whole.put({ caps: full.caps, h: fineness(.0115), fine: true, stamp, from: null, T: full.T, hand: drawn(), n: st.hand.length, fit: !drawn() }); }, 260); };
function livemesh() { const S = st.hand.slice(merged).map((k, i) => ({ ...k, si: merged + i })); if (cur && cur.pts.length > 1) S.push({ ...cur, si: st.hand.length }); if (!S.length) return; live = SILVER.grow(S, { ...st.p, net: 0, drips: 0, holes: 0 }, st.seed, sym()); T[1] = live.lines.at(-1).caps.at(-1).t1 + .3; g[1] = Math.max(live.base === merged ? g[1] : 0, T[1]); quick.put({ caps: live.caps, h: step(live.caps, .026, 9e5), base: merged }); }

function fit(m) { const W = m.hi[0] - m.lo[0], H = m.hi[1] - m.lo[1]; view.goal = { px: 0, W, H, cx: (m.hi[0] + m.lo[0]) / 2, cy: (m.hi[1] + m.lo[1]) / 2, w: Math.max(W, H) / 2 }; if (!view.set) aim(1); }
// a figure that came out larger than the field is shown whole
function enter(m) { const w = cv.clientWidth, h = cv.clientHeight, s = Math.min(w, h) / handview(w, h) / h, k = Math.min(1, .47 / s / Math.max(m.hi[1], -m.lo[1]), .47 * w / h / s / Math.max(m.hi[0], -m.lo[0])); unzoom(); if (k < 1) zoom(k); }
function aim(k) { const w = cv.clientWidth || 1, h = cv.clientHeight || 1, L = post(), b = L && L.box, G = view.goal; let a = view;
  if (drawn()) { const n = b ? Math.min(b.roll ? b.h * 1.5 : b.w, b.roll ? b.w : b.h * 1.25) : Math.min(w, h) / h; a = { px: n / handview(w, h), cx: 0, cy: 0, w: handview(w, h) * Math.max(w, h) / Math.min(w, h) / 2 }; }
  else if (G) a = { ...G, px: b ? Math.min(b.w / G.W, b.h / G.H) : Math.min(.86 * w / G.W, .84 * h / G.H, h * .62) / h };
  let d = 0; a = { px: a.px, cx: a.cx, cy: a.cy, w: a.w, bx: b ? b.x : 0, by: b ? b.y : 0 }; for (const q in a) { const e = a[q] - view[q]; d += Math.abs(e); view[q] += e * k; } for (const q in Z) { const e = Z[q] - view[q]; d += Math.abs(e); view[q] += e * k; } if (G || drawn()) view.set = 1; return d; }
// one frame that fails must not stop the ones after it
function wake() { if (!awake) { awake = 1; last = performance.now(); requestAnimationFrame(tick); } }
function tick(t) { try { step1(t); } catch (e) { awake = 0; console.warn(e); } }
let last = 0, flat = false;
function draw(still) {
  const live = !still && on(); let r = Math.min(2, devicePixelRatio || 1); const cw = cv.clientWidth, ch = cv.clientHeight; if (live) r = Math.min(r, 1280 / Math.max(cw, ch, 1)); const w = Math.max(2, Math.round(cw * r)), h = Math.max(2, Math.round(ch * r)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  if (live) scene(w, h, clock, show ? (clock - show.t0) % S.sec / S.sec : null); else stage.draw({ px: view.px * view.z, sx: view.sx + view.bx, sy: view.sy + view.by, cx: view.cx, cy: view.cy, rot: view.rot, tilt: view.tilt, persp: Math.min(.16, .42 / view.w), g, time: 0 }, w, h); guides();
}
// the mirror axes over the field
function guides() { const el = $('#axes'), lines = st.mode === 'sigil' && !st.turn && !view.rot && !view.tilt && !show && !filming; el.style.opacity = lines ? 1 : 0; if (lines) { const w = cv.clientWidth, h = cv.clientHeight, n = st.axes; el.setAttribute('viewBox', `${-w / 2} ${-h / 2} ${w} ${h}`); const key = [w, h, n, (view.sx + view.bx).toFixed(4), (view.sy + view.by).toFixed(4)].join(); if (el.dataset.k !== key) { el.dataset.k = key; el.innerHTML = Array.from({ length: n }, (_, i) => `<line x1="0" y1="-3000" x2="0" y2="3000" transform="translate(${(view.sx + view.bx) * h} ${-(view.sy + view.by) * h}) rotate(${180 * i / n})"/>`).join(''); } } }
function step1(t) { if (filming) { awake = 0; return; } const dt = Math.min(.05, (t - last) / 1000); last = t; if (moving()) clock += dt; g[0] += dt * rate; g[1] += dt; const d = aim(1 - Math.exp(-dt * 9)); if (flat) { const k = 1 - Math.exp(-dt * 12); view.rot -= view.rot * k; view.tilt -= view.tilt * k; if (Math.abs(view.rot) + Math.abs(view.tilt) < .002) { view.rot = view.tilt = 0; flat = false; } } draw(); if (g[0] < T[0] + .5 || cur || g[1] < T[1] + .8 || d > .002 || flat || drag || pinch || moving()) requestAnimationFrame(tick); else awake = 0; }

/* near an axis the line sticks to it, so the halves meet cleanly */
function magnet(q) { const n = sym(); if (!n) return q; let b = null, bd = .075; for (let i = 0; i < n; i++) { const a = Math.PI * i / n, dx = Math.sin(a), dy = Math.cos(a), d = q[0] * dy - q[1] * dx; if (Math.abs(d) < bd) { bd = Math.abs(d); b = [dx, dy, d]; } } if (!b) return q; const u = clamp((bd - .035) / .04, 0, 1), k = 1 - u * u * (3 - 2 * u); return [q[0] - b[1] * b[2] * k, q[1] + b[0] * b[2] * k]; }

/* the field: write or turn */
const mid = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - r.width / 2) / r.height, -(e.clientY - r.top - r.height / 2) / r.height]; };      // from the centre, in heights of the field
const at = e => { const [x, y] = mid(e), k = view.px * view.z; return [(x - view.sx - view.bx) / k + view.cx, (y - view.sy - view.by) / k + view.cy]; }; let drag = null, pinch = null; const touch = new Map();
const writing = () => drawn() && !st.turn;
// zoom keeps the point under the cursor or between the fingers in place
function zoom(k, c = [0, 0], now) { const z = clamp(Z.z * k, .4, 8), q = z / Z.z; Z.sx = c[0] - (c[0] - Z.sx) * q; Z.sy = c[1] - (c[1] - Z.sy) * q; Z.z = z; if (now) Object.assign(view, Z); $('#zv').textContent = Math.round(z * 100) + '%'; $('#field').classList.toggle('zoomed', Math.abs(z - 1) > .01); wake(); }
function unzoom() { Object.assign(Z, { z: 1, sx: 0, sy: 0 }); $('#zv').textContent = '100%'; $('#field').classList.remove('zoomed'); wake(); }
const two = () => { const [a, b] = [...touch.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || .001, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
cv.addEventListener('wheel', e => { e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1); zoom(Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .01 : .0022)), mid(e)); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (filming) return;
  if (e.pointerType === 'touch') touch.set(e.pointerId, mid(e)); if (e.button === 1) e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  if (touch.size > 1) { if (cur) { cur = null; quick.drop(); st.hand.length > merged ? livemesh() : stage.load(null, 1); $('#hint').hidden = !!st.hand.length; } drag = null; pinch = two(); wake(); return; }
  if (e.button || !writing()) drag = { x: e.clientX, y: e.clientY, r: view.rot, t: view.tilt, sx: Z.sx, sy: Z.sy, pan: e.button === 2 || e.shiftKey };
  else { if (cur) return; if (view.rot || view.tilt) { view.rot = view.tilt = 0; } $('#hint').hidden = true; clearTimeout(tFine); Object.assign(Z, { z: view.z, sx: view.sx, sy: view.sy }); cur = { pts: [magnet(at(e))], raw: at(e), hand: true, open: true, id: e.pointerId }; g[1] = 0; } wake();
});
cv.addEventListener('pointermove', e => {
  if (touch.has(e.pointerId)) touch.set(e.pointerId, mid(e));
  if (pinch) { if (touch.size < 2) return; const n = two(); Z.sx += n.c[0] - pinch.c[0]; Z.sy += n.c[1] - pinch.c[1]; zoom(n.d / pinch.d, n.c, 1); pinch = n; return; }
  if (cur && e.pointerId === cur.id) { for (const q of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const p = at(q), r = cur.raw; r[0] += (p[0] - r[0]) * .55; r[1] += (p[1] - r[1]) * .55; const z = cur.pts.at(-1); if (Math.hypot(r[0] - z[0], r[1] - z[1]) > .05) { cur.pts.push(magnet([r[0], r[1]])); cur.dirty = 1; } } if (cur.dirty && !quick.busy) { cur.dirty = 0; livemesh(); } }
  else if (drag) { const h = cv.clientHeight; if (drag.pan) { Z.sx = view.sx = drag.sx + (e.clientX - drag.x) / h; Z.sy = view.sy = drag.sy - (e.clientY - drag.y) / h; } else { view.rot = drag.r + (e.clientX - drag.x) * .008; view.tilt = clamp(drag.t + (e.clientY - drag.y) * .006, -1.2, 1.2); } wake(); }
});
const end = e => { touch.delete(e.pointerId); if (pinch) { if (!touch.size) pinch = null; return; } drag = null; if (!cur || e.pointerId !== cur.id) return; const k = cur, p = magnet(at(e)), z = k.pts.at(-1); if (e.type === 'pointerup' && Math.hypot(p[0] - z[0], p[1] - z[1]) > .03) k.pts.push(p); if (k.pts.length < 2) k.pts.push([k.pts[0][0] + .01, k.pts[0][1] - .06]); cur = null; st.hand.push({ pts: k.pts, hand: true }); livemesh(); keep(); buttons(); build({ from: 'last' }); };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

/* controls */
function buttons() { const h = drawn(); $$('[data-mode]').forEach(b => { b.classList.toggle('on', b.dataset.mode === st.mode); b.setAttribute('aria-pressed', b.dataset.mode === st.mode); }); $('#typed').hidden = h; $('#byhand').hidden = st.mode !== 'hand'; $('#sigil').hidden = $('#holesrow').hidden = st.mode !== 'sigil'; $('#looks').hidden = st.mode === 'sigil'; $$('[data-axes]').forEach(b => { b.classList.toggle('on', +b.dataset.axes === st.axes); b.setAttribute('aria-pressed', +b.dataset.axes === st.axes); }); $('#hint').textContent = st.mode === 'sigil' ? 'draw one side of the dashed line, the other side repeats it' : 'write here with a finger, a pen or a mouse'; $('#pens').hidden = !h; $('#w').classList.toggle('on', !st.turn); $('#r').classList.toggle('on', st.turn); $('#undo').hidden = $('#clear').hidden = !h; $('#undo').disabled = $('#clear').disabled = !st.hand.length; cv.style.touchAction = 'none'; cv.style.cursor = writing() ? 'crosshair' : 'grab'; document.body.classList.toggle('hand', h); $('#trackrow').hidden = $('#front').hidden = h; }
const sliders = () => { $$('[data-p]').forEach(i => { i.value = st.p[i.dataset.p]; }); const on = Object.keys(LOOKS).find(k => Object.keys(LOOKS[k]).every(q => Math.abs((st.shapes.type[q] ?? 1) - LOOKS[k][q]) < 1e-6)); $$('[data-look]').forEach(b => { b.classList.toggle('on', b.dataset.look === on); b.setAttribute('aria-pressed', b.dataset.look === on); }); };
$$('[data-look]').forEach(b => b.onclick = () => { Object.assign(st.shapes.type, LOOKS[b.dataset.look]); sliders(); keep(); build(); });
const fontsUI = () => { const el = $('#fonts'); el.textContent = ''; FONTS.forEach((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (i === st.font ? ' on' : ''); b.setAttribute('aria-pressed', i === st.font); b.style.fontFamily = `"${f.css}"`; b.style.fontWeight = f.weight || 400; b.textContent = f.name || f.css; if (f.note) b.title = f.note; b.onclick = () => { st.font = i; fontsUI(); keep(); build({ from: 'start' }); }; el.append(b); }); };
$$('[data-mode]').forEach(b => b.onclick = () => { if (st.mode === b.dataset.mode) return; st.mode = b.dataset.mode; merged = 0; view.rot = view.tilt = 0; unzoom(); stage.load(null, 0); stage.load(null, 1); sliders(); buttons(); keep(); build({ from: 'start' }); });
$('#text').value = st.text; let tt = 0; $('#text').oninput = e => { st.text = e.target.value; if (Z.z !== 1) unzoom(); clearTimeout(tt); tt = setTimeout(() => { keep(); build({ from: 'new' }); }, 90); };
$('#own').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const css = 'own' + FONTS.length, ff = new FontFace(css, await f.arrayBuffer()); await ff.load(); document.fonts.add(ff); FONTS.push({ css, weight: 400, name: f.name.replace(/\.\w+$/, '').slice(0, 28) }); st.font = FONTS.length - 1; fontsUI(); build({ from: 'start' }); say(''); } catch (x) { say('This font file could not be read.', 1); } e.target.value = ''; };
$$('[data-p]').forEach(i => { i.oninput = () => { st.p[i.dataset.p] = +i.value; sliders(); keep(); clearTimeout(tFine); build(); }; });
$('#w').onclick = () => { st.turn = false; flat = true; buttons(); wake(); }; $('#r').onclick = () => { st.turn = true; buttons(); };
$('#undo').onclick = () => { st.hand.pop(); merged = Math.min(merged, st.hand.length); stage.load(null, 1); keep(); buttons(); build(); }; $('#clear').onclick = () => { st.hand = []; merged = 0; stage.load(null, 1); keep(); buttons(); build(); };
$('#replay').onclick = () => { g[0] = 0; wake(); }; $('#zin').onclick = () => zoom(1.35); $('#zout').onclick = () => zoom(1 / 1.35); $('#zv').onclick = unzoom; $('#front').onclick = () => { flat = true; wake(); };
$('#shuffle').onclick = () => { st.seed = 1 + Math.floor(Math.random() * 99999); keep(); build(); }; $('#reset').onclick = () => { Object.assign(st.p, BASE[st.kind]); sliders(); keep(); build(); };

/* sigil: number of axes, and a figure to start from */
const redo = o => { merged = 0; stage.load(null, 1); keep(); buttons(); build(o); };
$$('[data-axes]').forEach(b => b.onclick = () => { st.axes = +b.dataset.axes; redo(); });
$('#random').onclick = () => {
  const rr = (a, b) => a + (b - a) * Math.random(), n = st.axes, L = [], line = f => { const P = []; for (let i = 0; i <= 26; i++) P.push(f(i / 26)); L.push({ pts: P, hand: true }); }, up = (a, b) => line(u => [0, a + (b - a) * u]);
  // an outline from the axis and back to it: flat or pointed, widest at m
  const leaf = (y0, y1, w, m) => { line(u => [w * Math.sin(Math.PI * u ** m) ** .8, y0 + (y1 - y0) * (u - .06 * Math.sin(u * Math.PI * 2))]); }, hook = (x, y, a, len, turn) => { const P = [[x, y]]; let q = [x, y]; for (let i = 0; i < 22; i++) { const v = i / 22; a += turn / 22 * (.2 + 2.4 * v * v); q = [q[0] + Math.cos(a) * len / 22 * (1.35 - .8 * v), q[1] + Math.sin(a) * len / 22 * (1.35 - .8 * v)]; P.push(q); } L.push({ pts: P, hand: true }); };
  if (n === 1) { const a = rr(.5, .66), b = rr(.02, .16), c = rr(-.1, -.02) + b - .06, d = rr(-.72, -.5), w = rr(.5, .72), v = rr(.3, .5); up(a, a + rr(.2, .32)); leaf(a, b, w, rr(.7, 1.1)); up(b, c); leaf(c, d, v, rr(.6, .95)); up(d, d - rr(.18, .3)); hook(w * .82, (a + b) / 2 + .1, rr(.7, 1.2), rr(.45, .7), rr(3.4, 5)); hook(w * .9, (a + b) / 2 - .06, rr(-1.3, -.7), rr(.5, .75), -rr(2.6, 4.4)); hook(v * .8, (c * .4 + d * .6), rr(-.9, -.2), rr(.45, .7), Math.random() < .5 ? rr(3, 4.6) : -rr(3, 4.6)); }
  else { const t = Math.tan(Math.PI / n / 2), a = rr(.12, .24), b = rr(.55, .72), w = Math.min(.34, (a + b) / 2 * Math.min(1, t) * rr(.75, 1)); leaf(a, b, w, rr(.75, 1.3)); up(b, b + rr(.14, .28)); if (n < 4) up(0, a); const s = Math.PI / n, e = Math.PI / 2 - s, r = rr(.3, .42), o = n < 4 ? 0 : a * .9; if (n > 3) line(u => { const q = Math.PI / n * u; return [Math.sin(q) * a, Math.cos(q) * a]; }); L.push({ pts: Array.from({ length: 12 }, (_, i) => { const l = o + (r - o) * i / 11; return [Math.cos(e) * l, Math.sin(e) * l]; }), hand: true }); hook(Math.cos(e) * r, Math.sin(e) * r, e + s * .35, rr(.4, .6), rr(3, 4.6)); }
  st.hand = L.map(k => ({ ...k, pts: k.pts.map(magnet) })); st.seed = 1 + Math.floor(Math.random() * 99999); redo({ from: 'start', whole: true });
};

/* files */
const pick = (n, f) => { const B = $$(`[data-${n}]`); B.forEach(b => b.onclick = () => { B.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); f && f(b.dataset[n]); }); return () => B.find(b => b.classList.contains('on')).dataset[n]; };
const fmt = pick('fmt', v => { $('#growrow').hidden = v !== 'glb'; $('#how').textContent = { glb: 'Blender: File, Import, glTF 2.0. Comes with a silver material.', obj: 'Blender: File, Import, Wavefront. Mesh only.', stl: 'For 3D printing: lies flat, slicers read the height in millimetres.' }[v]; }), det = pick('det');
let sandbox = null; if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { sandbox = d; }).catch(() => {});
const MIME = { png: 'image/png', mp4: 'video/mp4', webm: 'video/webm' };
async function give(name, data, fmt) { if (sandbox) { const z = fmt === 'glb' || fmt === 'obj'; await sandbox.save({ filename: z ? name.replace(/\.\w+$/, '.zip') : name, data: z ? SAVE.zip(name, data) : new Blob([data]) }); return z ? ' (in a .zip)' : ''; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: MIME[fmt] || 'application/octet-stream' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return ''; }
const named = () => drawn() ? st.mode === 'sigil' ? 'sigil' : 'handwriting' : (st.text.trim().split('\n')[0].replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 24) || 'text');
$('#save').onclick = () => {
  if (!full) return; const f = fmt(), size = clamp(parseFloat(String($('#size').value).replace(',', '.')) || 1, .001, 10000), word = named(), h = fineness({ low: .015, medium: .0105, high: .0072 }[det()]), b = $('#save'); b.disabled = true; say('Building the model…');
  saver.put({ caps: full.caps, h, fine: true, out: { format: f, size, name: 'silver_' + word.replace(/\s+/g, '_'), grow: f === 'glb' && $('#grow').checked, seconds: 5 }, done: async r => { b.disabled = false; const name = 'silver ' + word + '.' + f; try { const z = await give(name, r.file, f); say(`${name}${z} · ${Math.round(r.faces / 1000)}k triangles · ${(r.file.byteLength / 1048576).toFixed(1)} MB`); } catch (x) { say(x && x.code === 'declined' ? 'Not saved.' : 'Could not save the file here.', x && x.code !== 'declined'); } } });
  setTimeout(() => { b.disabled = !full; }, 60000);
};
/* a picture without the background: the whole word at the angle it has on the field, cropped to its edges */
const wide = pick('wide'), tell = (t, bad) => { $('#pngstatus').textContent = t; $('#pngstatus').classList.toggle('bad', !!bad); };
function picture(m, side) {
  const gl = stage.gl, look = { cx: view.cx, cy: view.cy, rot: view.rot, tilt: view.tilt, persp: Math.min(.16, .42 / view.w), g: [1e6, -1], time: 0, mirror: back ? S.mirror : 0 }; stage.load(m, 0);
  try {
    // a small pass to find the edges, then the real one: tile by tile at double size, so the edges come out smooth and a phone can manage it
    const n = 1024, px = .5 / (view.w * 2.6 + 1), a = new Uint8Array(n * n * 4); cv.width = cv.height = n; stage.draw({ ...look, px }, n, n); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, a);
    let x0 = n, x1 = -1, y0 = n, y1 = -1; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (a[(y * n + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return Promise.reject(Error('empty'));
    const u = v => (v / n - .5) / px, X = [u(x0 - 1), u(x1 + 2)], Y = [u(y0 - 1), u(y1 + 2)], pad = Math.max(X[1] - X[0], Y[1] - Y[0]) * .03, W = X[1] - X[0] + pad * 2, H = Y[1] - Y[0] + pad * 2, k = side / Math.max(W, H), w = Math.round(W * k), h = Math.round(H * k), t = 1024;
    const out = document.createElement('canvas'), c2 = out.getContext('2d'); out.width = w; out.height = h; if (!c2) return Promise.reject(Error('too large')); c2.imageSmoothingQuality = 'high'; cv.width = cv.height = t * 2;
    for (let y = 0; y < h; y += t) for (let x = 0; x < w; x += t) { stage.draw({ ...look, px: k / t, sx: (w / 2 - x - t / 2 - (X[0] + X[1]) / 2 * k) / t, sy: (y + t / 2 - h / 2 - (Y[0] + Y[1]) / 2 * k) / t }, t * 2, t * 2); c2.drawImage(cv, x, y, t, t); }
    return new Promise((ok, no) => out.toBlob(b => { out.width = out.height = 0; b ? ok({ b, w, h }) : no(Error('too large')); }, 'image/png'));
  } finally { stage.load(screen, 0); draw(); }
}
$('#png').onclick = () => {
  if (!full) return; const side = +wide(), name = 'silver ' + named() + '.png', b = $('#png'), big = side > 3000; b.disabled = true; tell('Drawing the picture…'); const free = setTimeout(() => { b.disabled = !full; }, 60000);
  saver.put({ caps: full.caps, h: fineness(big ? .0068 : .0082), fine: true, finer: 1, done: async r => { try { const p = await picture(r.m, side); await give(name, p.b, 'png'); tell(`${name} · ${p.w} × ${p.h} px · ${(p.b.size / 1048576).toFixed(1)} MB`); } catch (x) { tell(x && x.code === 'declined' ? 'Not saved.' : side > 2048 ? 'Could not save this size here, try 2048.' : 'Could not save the picture here.', !(x && x.code === 'declined')); } clearTimeout(free); b.disabled = !full; } });
};

/* the scene: a photo or a video behind the silver, effects, and the film of it */
// on the silver tab a look touches the silver alone, and it is stronger there than inside a look for the whole scene
const ALONE = { panels: { panels: .4, blocks: .3, ghost: .3, glow: .35 }, film: { frames: .5, ghost: .35, contrast: .45, grey: 1, lines: .25 }, negative: { grey: 1, contrast: .6, negative: 1 }, melt: { melt: .7, glow: .35 }, broken: { blocks: .65, lines: .4, ghost: .45, glow: .2 } };
const LOOKS2 = {
  none: {},
  stones: { back: { stones: .8, glow: .15 }, silver: {}, whole: { grain: .12, labels: .9 } },
  panels: { back: { panels: .8, glow: .15 }, silver: {}, whole: { grain: .12, labels: .9 } },
  film: { back: { frames: .85, grey: 1, contrast: .45 }, silver: { grey: 1, contrast: .3, ghost: .2, frames: .2 }, whole: { scratches: .6, grain: .5, flicker: .5, cold: .6, edges: .6 } },
  negative: { back: { frames: .4, grey: 1, contrast: .85, negative: 1 }, silver: { grey: 1, contrast: .5 }, whole: { scratches: .5, grain: .45, flicker: .4, cold: .5, edges: .4 } },
  melt: { back: { melt: .85, grey: .5, contrast: .25 }, silver: { melt: .55, glow: .35 }, whole: { grain: .25, edges: .3 } },
  broken: { back: { blocks: .85, lines: .5, contrast: .2 }, silver: { blocks: .5, lines: .35, ghost: .45, glow: .2 }, whole: { grain: .25, flicker: .35 } } };
const RATIO = { free: 0, '9:16': 9 / 16, '4:5': 4 / 5, '1:1': 1, '16:9': 16 / 9 }, KEY2 = 'thcd-silver-scene', zero = () => ({ back: Object.fromEntries([...FX.LAYER, 'stones'].map(k => [k, 0])), silver: Object.fromEntries(FX.LAYER.map(k => [k, 0])), whole: Object.fromEntries(FX.WHOLE.map(k => [k, 0])) });
S = { fx: zero(), fmt: 'free', cover: { zoom: 1, x: 0, y: 0, drift: .3, dim: 0 }, tone: [0, 0, 0, 0, 0, 0], match: false, mirror: .35, mode: 'normal', op: 1, seed: 7, post: 'cover', paper: null, type: 'thin', head: null, size: 1, big: null, small: null, caps: false, grid: true, tl: 'THCD', tr: 'thcd.monster', info: null, cuts: 'slow', stack: true, grow: 'in', sec: 8, high: true, sound: true }; S.fx.whole.shadow = .5;
try { const o = JSON.parse(localStorage.getItem(KEY2)); if (o) { for (const k in S.fx) Object.assign(S.fx[k], o.fx && o.fx[k]); for (const k of ['fmt', 'mirror', 'mode', 'op', 'seed', 'grow', 'sec', 'high', 'sound', 'post', 'paper', 'type', 'size', 'big', 'small', 'caps', 'grid', 'head', 'tl', 'tr', 'info', 'cuts', 'stack', 'tone', 'match']) if (o[k] != null) S[k] = o[k]; if (!POST.HEADS[S.type]) S.type = 'thin'; const v = S.fx.silver; /* panels used to leave these two on the silver */ if (FX.LAYER.every(k => v[k] === (k === 'ghost' ? .15 : k === 'glow' ? .25 : 0))) v.ghost = v.glow = 0; if (!FX.MODES.includes(S.mode)) S.mode = 'normal'; if (o.caps == null) S.caps = o.head != null || o.info != null; } } catch (e) {}
const keep2 = () => { try { localStorage.setItem(KEY2, JSON.stringify({ ...S, cover: undefined })); } catch (e) {} };
freeze = matchMedia('(prefers-reduced-motion: reduce)').matches;
const amounts = () => { const f = [...FX.LAYER.map(k => k === 'panels' ? Math.max(S.fx.back.panels, S.fx.back.stones) : S.fx.back[k]), ...FX.LAYER.map(k => cur ? 0 : S.fx.silver[k])]; return [new Float32Array(f), new Float32Array(FX.WHOLE.map(k => S.fx.whole[k]))]; };
const touched = () => FX.LAYER.some(k => S.fx.silver[k] || back && S.fx.back[k]) || back && S.fx.back.stones || FX.WHOLE.some(k => k !== 'shadow' && S.fx.whole[k]);
post = () => S.fmt === 'free' ? null : POST.layout(S.post, RATIO[S.fmt], !S.caps, S.grid);
on = () => !!(back || show || filming || touched() || post()); moving = () => on() && (!!show || !freeze && (touched() || shots.some(q => q.video) || back && S.cover.drift > 0));
const today = new Date(), two2 = v => String(v).padStart(2, '0'), head = () => S.head ?? `${two2(today.getDate())}.${two2(today.getMonth() + 1)}`, info = () => S.info ?? [named(), full ? `${full.lines.length} strokes` : '', `seed ${String(st.seed).padStart(4, '0')}`, frameSize().join(' × ')].filter(Boolean).join('\n');
// a caption font is loaded when it is chosen, then the frame is drawn again
let faces = 0; const face = () => Promise.all([POST.HEADS[S.type].replace('1em', '40px'), '400 40px "Geist Mono"'].map(f => document.fonts.load(f, 'Aя0' + head()).catch(() => {}))).then(() => { faces++; wake(); });
const ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// one moment of the scene. part: how far the film has run, 0…1, or null when it only stands on the field
scene = (w, h, t, part) => {
  if (!lab) try { lab = FX.make(stage.gl, CAST.rng); } catch (e) { broken = String(e.message || e).slice(0, 120); on = moving = () => false; setTimeout(() => { sceneUI(); draw(); }, 0); throw e; }
  const c = S.cover, rot = view.rot, tilt = view.tilt; let G = g; for (const q of shots) { q.dimmed = clamp(c.dim + (S.match ? 0 : q.auto - back.auto), 0, .9); q.mul = q.add = null; if (S.match && q !== back) { q.mul = q.sd.map((v, i) => 1 + .75 * (clamp(back.sd[i] / Math.max(v, .02), .6, 1.45) - 1)); q.add = q.mean.map((v, i) => .75 * (back.mean[i] - v * q.mul[i]) + .25 * v * (1 - q.mul[i])); const peak = Math.max(...q.mul.map((v, i) => v + q.add[i])); if (peak > 1.06) { const f = .06 / (peak - 1); q.mul = q.mul.map(v => 1 + (v - 1) * f); q.add = q.add.map(v => v * f); } } if (!q.ready || q.video) lab.load(q); }
  if (part != null) { const end = T[0] + .6; G = [S.grow === 'off' ? 1e6 : S.grow === 'in' ? ease(part / .6) * end : Math.min(ease(part / .42), ease((1 - part) / .3)) * end, -1]; if (part >= .6 && S.grow === 'in') G[0] = 1e6; }
  const k = part ?? t / S.sec, a = w / h, L = post(), px = view.px * view.z, sx = view.sx + view.bx, sy = view.sy + view.by, m = screen, [f, whole] = amounts(), roll = L && L.box.roll && !drawn() ? L.box.roll : 0, paper = S.paper || L && L.paper || 'black', neg = f[8] > .98;
  const set = POST.planes({ a, t, k, sec: S.sec, seed: S.seed, shots, rects: L ? L.pics : [[0, 0, a / 2, .5]], cover: c, frames: f[0], panels: f[1], stones: S.fx.back.stones > S.fx.back.panels, cuts: part == null ? 'off' : S.cuts }, CAST.rng), bright = q => clamp((S.match ? back.lv : q.lv) * 2 ** S.tone[0], 0, 1) ** (1 + q.dimmed * 2.2) * (1 - .65 * q.dimmed), low = f[0] > 0 && set.list[0] ? shots[set.list[0].s] : back, top = f[0] > 0 && set.list[2] && L && L.pics.length < 3 ? shots[set.list[2].s] : back, lit = low ? bright(low) : POST.LIGHT[paper], lit2 = top ? bright(top) : lit, dark = '#0a0a0b', ink = v => f[1] > 0 ? '#fff' : v > .46 ? dark : '#fff', pic = ink(lit), pap = POST.LIGHT[paper] > .5 ? dark : '#fff', flip = q => neg ? q === '#fff' ? dark : '#fff' : q;
  let tags = null; if (whole[6] > 0) { const items = set.list.filter(q => q.screen === 1).map(q => { const P = POST.pose(q, set), [u, v] = q.f; return { at: [P.at([-u, -v]), P.at([u, -v]), P.at([u, v])], tall: v > u, size: [u * 200, v * 200] }; }); tags = { alpha: whole[6], ink: S.small || (f[1] > 0 ? '#fff' : flip(L && !L.onpic ? pap : ink(lit))), items, key: [S.seed, whole[6], px.toFixed(3), S.small, named()].join(), size: m ? [(m.hi[0] - m.lo[0]) * px * 100, (m.hi[1] - m.lo[1]) * px * 100] : null, box: m && !rot && !tilt && !roll ? [(m.lo[0] - view.cx) * px + sx, (m.lo[1] - view.cy) * px + sy, (m.hi[0] - view.cx) * px + sx, (m.hi[1] - view.cy) * px + sy] : null }; }
  const rgb = POST.PAPER[paper].match(/\w\w/g).map(q => parseInt(q, 16) / 255);
  lab.frame({ w, h, t, still: part == null && freeze, seed: S.seed, f, whole, shots, planes: set, grade: S.tone, paper: rgb, mode: back || L ? S.mode : 'normal', op: S.op, mid: back ? back.mid : .42, type: { L: S.caps ? L : null, kind: S.post, P: { head: head(), type: S.type, size: S.size, tl: S.tl, tr: S.tr }, info: info(), allpic: f[1] > 0 && S.post === 'sheet', fonts: faces, big: S.big, small: S.small, ink: flip(pap), inkhead: flip(pic), inkpic: flip(ink(lit2)), hud: tags },
    silver: (w, h) => stage.draw({ px, sx, sy, cx: view.cx, cy: view.cy, rot, tilt, roll, persp: Math.min(.16, .42 / view.w), g: G, time: 0, mirror: back ? S.mirror : 0 }, w, h) });
};
// the field takes the shape of the frame
const fieldEl = $('#field'); function layout() { const W = fieldEl.clientWidth, H = fieldEl.clientHeight, q = RATIO[S.fmt]; let w = W, h = H; if (q) { h = Math.min(H, W / q); w = h * q; } for (const el of [cv, $('#axes')]) Object.assign(el.style, { width: w + 'px', height: h + 'px', left: (W - w) / 2 + 'px', top: (H - h) / 2 + 'px', right: 'auto', bottom: 'auto' }); fieldEl.classList.toggle('framed', !!q); wake(); }
new ResizeObserver(layout).observe(fieldEl);

let tab = 'back'; const WHAT = { back: 'Change only the picture behind.', silver: 'Change only the silver.', whole: 'Lie over the whole frame.' }; const NAMES = { edges: 'dark edges', labels: 'measures' };
function sceneUI() {
  // the number on a tab is how many effects are on there
  $$('button[data-tab]').forEach(b => { const k = b.dataset.tab, n = Object.keys(S.fx[k]).filter(q => q !== 'shadow' && S.fx[k][q] > 0).length, m = b.querySelector('b') || b.appendChild(document.createElement('b')); m.textContent = n || ''; b.classList.toggle('on', k === tab); b.setAttribute('aria-pressed', k === tab); });
  const bare = tab === 'back' && !back; $('#fxnote').textContent = broken ? 'Effects do not run on this device: ' + broken : bare ? 'There is no picture behind the silver yet. Add one, then its effects open here.' : WHAT[tab];
  const el = $('#fxs'); el.hidden = $('#scenes').hidden = bare; $('#nopic').hidden = !bare; if (el.dataset.of !== tab) { el.dataset.of = tab; el.textContent = ''; for (const k of tab === 'whole' ? FX.WHOLE : tab === 'back' ? ['frames', 'panels', 'stones', ...FX.LAYER.slice(2)] : FX.LAYER) { const l = document.createElement('label'), n = document.createElement('span'), i = document.createElement('input'); n.textContent = NAMES[k] || k; Object.assign(i, { type: 'range', min: 0, max: 1, step: .05 }); i.dataset.fx = k; i.oninput = () => { S.fx[tab][k] = +i.value; changed(); }; l.append(n, i); el.append(l); } }
  $$('[data-fx]').forEach(i => { i.value = S.fx[tab][i.dataset.fx]; }); $$('[data-c]').forEach(i => { i.value = i.dataset.c === 'mirror' ? S.mirror : S.cover[i.dataset.c]; });
  const like = (L, l) => Object.keys(S.fx[L]).every(k => k === 'shadow' || Math.abs(S.fx[L][k] - ((l || {})[k] || 0)) < 1e-6), same = Object.keys(LOOKS2).find(n => tab === 'whole' ? ['back', 'silver', 'whole'].every(L => like(L, LOOKS2[n][L])) : like(tab, LOOKS2[n][tab]) || tab === 'silver' && like(tab, ALONE[n]));
  for (const [n, v] of [['scene', same], ['fmt2', S.fmt], ['post', S.fmt === 'free' ? 'off' : S.post], ['paper', S.paper || (POST.layout(S.post, 1) || {}).paper || 'black'], ['cuts', S.cuts], ['grow', S.grow], ['sec', String(S.sec)], ['high', S.high ? '1' : '0']]) $$(`[data-${n}]`).forEach(b => { const x = b.dataset[n] === v; b.classList.toggle('on', x); b.setAttribute('aria-pressed', x); });
  $('#backset').hidden = $('#toneset').hidden = $('#unback').hidden = !back; $$('[data-tone]').forEach(i => { i.value = S.tone[+i.dataset.tone]; }); $('#match').checked = S.match; $('#matchrow').hidden = shots.length < 2; $('#untone').hidden = !S.tone.some(v => v); $('#backnote').hidden = !bare; $('#soundrow').hidden = !shots.some(q => q.video); $('#posted').hidden = $('#paperrow').hidden = !post(); $('#blendset').hidden = !back && !post(); for (const b of $('#blend').children) { const x = b.textContent === S.mode; b.classList.toggle('on', x); b.setAttribute('aria-pressed', x); } $('#op').value = S.op; for (const b of $('#types').children) { const x = b.dataset.type === S.type; b.classList.toggle('on', x); b.setAttribute('aria-pressed', x); } $('#caps').checked = S.caps; $('#grid').checked = S.grid; $('#gridrow').hidden = S.fmt !== '9:16'; $('#capset').hidden = !S.caps; $('#stack').checked = S.stack; $('#stackrow').hidden = drawn() || !post() || !!post().box.roll; $('#psize').value = S.size; for (const k of ['big', 'small']) { $(`[data-dot=${k}]`).style.background = S[k] || ''; $(`[data-auto=${k}]`).hidden = !S[k]; if (S[k]) $('#own' + k).value = S[k]; } for (const [i, v] of [['head', head()], ['tl', S.tl], ['tr', S.tr], ['info', info()]]) { const e = $('#p' + i); if (document.activeElement !== e) e.value = v; } $('#sound').checked = S.sound; $('#hold').hidden = !moving() && !(freeze && (back || touched())); $('#hold').textContent = freeze ? 'unfreeze' : 'freeze'; $('#play').textContent = show ? 'stop' : 'play'; $('#play').classList.toggle('on', !!show);
}
function changed() { sceneUI(); keep2(); for (const q of shots) if (q.video) moving() && !filming ? q.video.play().catch(() => {}) : q.video.pause(); wake(); }
// down to the sliders of the chosen layer; the field stays above them
$('#tosliders').onclick = () => { const st = $('.stagewin'), one = innerWidth <= 900; scrollTo({ top: scrollY + $('#fxwin').getBoundingClientRect().top - (one ? st.offsetHeight : 0) - 10, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
$$('button[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; sceneUI(); });
$$('[data-scene]').forEach(b => b.onclick = () => { const n = b.dataset.scene, sh = S.fx.whole.shadow, z = zero(); for (const L of tab === 'whole' ? ['back', 'silver', 'whole'] : [tab]) S.fx[L] = Object.assign(z[L], tab === 'silver' && ALONE[n] || LOOKS2[n][L]); S.fx.whole.shadow = sh;
  // the pieces of the background come with their marks, and take them away again
  if (tab === 'back') { if ((n === 'panels' || n === 'stones') && !S.fx.whole.labels) { S.fx.whole.labels = .9; S.marked = true; } else if (n !== 'panels' && n !== 'stones' && S.marked) { S.fx.whole.labels = 0; S.marked = false; } } else S.marked = false; changed(); });
$$('[data-c]').forEach(i => i.oninput = () => { i.dataset.c === 'mirror' ? S.mirror = +i.value : S.cover[i.dataset.c] = +i.value; changed(); });
$$('[data-fmt2]').forEach(b => b.onclick = () => { S.fmt = b.dataset.fmt2; layout(); if (drawn() && screen) enter(screen); changed(); redraw(); });
// a layout decides how the word breaks, so the letters are built again
const redraw = () => { if (!drawn()) build(); };
$$('[data-post]').forEach(b => b.onclick = () => { S.post = b.dataset.post; S.paper = null; if (S.post !== 'off' && S.fmt === 'free') { S.fmt = '4:5'; layout(); } unzoom(); changed(); redraw(); });
for (const k of ['paper', 'cuts']) $$(`[data-${k}]`).forEach(b => b.onclick = () => { S[k] = b.dataset[k]; changed(); });
for (const k of ['head', 'tl', 'tr', 'info']) $('#p' + k).oninput = e => { S[k] = e.target.value; changed(); };
for (const k of ['big', 'small']) { $(`[data-auto=${k}]`).onclick = () => { S[k] = null; changed(); }; $('#own' + k).oninput = e => { S[k] = e.target.value; changed(); }; }
$('#psize').oninput = e => { S.size = +e.target.value; changed(); };
for (const m of FX.MODES) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = m; b.onclick = () => { S.mode = m; changed(); }; $('#blend').append(b); }
$('#op').oninput = e => { S.op = +e.target.value; changed(); };
const typeUI = () => { const el = $('#types'); el.textContent = ''; for (const n in POST.HEADS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.dataset.type = b.textContent = n; b.style.font = POST.HEADS[n].replace('1em', n === 'condensed' || n === 'dots' || n === 'pixel' ? '19px' : '15px'); b.onclick = () => { S.type = n; changed(); face(); }; el.append(b); } }; typeUI(); face();
$('#ownhead').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const l = e.target.parentElement.firstChild; try { const css = 'head' + Object.keys(POST.HEADS).length, ff = new FontFace(css, await f.arrayBuffer()); await ff.load(); document.fonts.add(ff); const n = f.name.replace(/\.\w+$/, '').slice(0, 24); POST.HEADS[n] = `400 1em "${css}", sans-serif`; S.type = n; typeUI(); changed(); face(); l.textContent = 'your font file'; } catch (x) { l.textContent = 'this font did not open, try another'; } };
$$('[data-tone]').forEach(i => i.oninput = () => { S.tone[+i.dataset.tone] = +i.value; changed(); }); $('#untone').onclick = () => { S.tone = [0, 0, 0, 0, 0, 0]; changed(); }; $('#match').onchange = e => { S.match = e.target.checked; changed(); };
$('#grid').onchange = e => { S.grid = e.target.checked; changed(); redraw(); };
$('#caps').onchange = e => { S.caps = e.target.checked; changed(); redraw(); };
$('#stack').onchange = e => { S.stack = e.target.checked; changed(); redraw(); };
for (const k of ['grow', 'sec']) $$(`[data-${k}]`).forEach(b => b.onclick = () => { S[k] = k === 'sec' ? +b.dataset[k] : b.dataset[k]; if (show) show.t0 = clock; changed(); });
$$('[data-high]').forEach(b => b.onclick = () => { S.high = b.dataset.high === '1'; changed(); }); $('#sound').onchange = e => { S.sound = e.target.checked; keep2(); };
$('#fxseed').onclick = () => { S.seed = 1 + Math.floor(Math.random() * 9999); changed(); }; $('#hold').onclick = () => { freeze = !freeze; changed(); };
$('#play').onclick = () => { show = show ? null : { t0: clock }; if (show) for (const q of shots) if (q.video) q.video.currentTime = 0; changed(); };

const bsay = (t, bad) => { $('#backstatus').textContent = t; $('#backstatus').classList.toggle('bad', !!bad); };
// silver disappears on a light picture, so a light one starts darker
const light = b => { try { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b.el, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let m = 0; for (let i = 0; i < d.length; i += 4) m += (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 65280; return m; } catch (e) { return .4; } };
// the average colour of a picture and how far it spreads, to match pictures to each other
const stats = el => { try { const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(el, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data, mean = [0, 0, 0], sd = [0, 0, 0]; for (let i = 0; i < d.length; i++) if (i % 4 < 3) mean[i % 4] += d[i] / 255 / 576; for (let i = 0; i < d.length; i++) if (i % 4 < 3) sd[i % 4] += (d[i] / 255 - mean[i % 4]) ** 2 / 576; return { mean, sd: sd.map(Math.sqrt) }; } catch (e) { return { mean: [.4, .4, .4], sd: [.2, .2, .2] }; } };
const MOST = 8; function remove(q) { if (q.video) { q.video.pause(); URL.revokeObjectURL(q.video.src); } if (lab) lab.drop(q); shots = shots.filter(z => z !== q); back = shots[0] || null; if (!back) bsay(''); thumbs(); changed(); }
async function open(file) {
  let b; if (file.type.startsWith('video') || /\.(mp4|mov|webm|m4v)$/i.test(file.name)) {
    const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto' }); v.setAttribute('playsinline', ''); v.src = URL.createObjectURL(file);
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(Error('video')); setTimeout(() => no(Error('slow')), 20000); }); if (!v.videoWidth) throw Error('video'); b = { el: v, video: v, w: v.videoWidth, h: v.videoHeight, file };
  } else { const im = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, (shots.length ? 1600 : 2560) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); im.close(); b = { el: c, w: c.width, h: c.height }; }
  b.lv = light(b); if (b.video) { b.lv = 0; for (const q of [.1, .6, .85, .35]) { await seek(b.video, b.video.duration * q); b.lv += light(b) / 4; } }
  Object.assign(b, stats(b.el)); b.spots = POST.spots(b.el); b.thumb = document.createElement('canvas'); b.thumb.width = b.thumb.height = 96; const k = Math.max(96 / b.w, 96 / b.h); b.thumb.getContext('2d').drawImage(b.el, (96 - b.w * k) / 2, (96 - b.h * k) / 2, b.w * k, b.h * k); if (b.video) b.video.currentTime = 0;
  b.name = file.name; b.tag = file.name.replace(/\.\w+$/, '').replace(/\s+/g, '_').slice(0, 14); b.auto = Math.round(clamp((b.lv - .3) * .95, 0, .6) * 20) / 20; const dm = b.auto; b.mid = clamp(b.lv ** (1 + dm * 2.2) * (1 - .65 * dm) * .95, .1, .5); return b;
}
async function setback(files) {
  const L = [...(files instanceof File ? [files] : files || [])]; if (!L.length) return; bsay('Opening…'); let bad = 0, first = !back;
  for (const f of L) { if (shots.length >= MOST) break; try { const q = await open(f); shots = [...shots, q]; back = shots[0]; } catch (x) { bad++; } }
  back = shots[0] || null; thumbs(); if (!back) { bsay('This file did not open. Photos: jpg, png, webp. Video: mp4 or webm.', 1); return; }
  if (first) { tab = 'back'; Object.assign(S.cover, { zoom: 1, x: 0, y: 0, dim: back.auto });
    // the frame takes the shape closest to the picture
    if (S.fmt === 'free') { const q = Math.log(back.w / back.h); S.fmt = Object.keys(RATIO).slice(1).sort((m, n) => Math.abs(Math.log(RATIO[m]) - q) - Math.abs(Math.log(RATIO[n]) - q))[0]; layout(); } }
  bsay(bad ? `${bad} did not open. Photos: jpg, png, webp. Video: mp4 or webm.` : shots.length < 2 ? 'Add more pictures: panels, film and the cuts in the video mix them.' : `${shots.length} of ${MOST}. The first one is the main picture, press another to make it the main one.`, bad); changed(); redraw();
}
function thumbs() { const el = $('#thumbs'); el.textContent = ''; el.hidden = !shots.length; shots.forEach((q, i) => { const d = document.createElement('span'), b = document.createElement('button'), x = document.createElement('button'); d.className = 'thumb' + (i ? '' : ' on'); b.type = x.type = 'button'; b.append(q.thumb); b.setAttribute('aria-label', `make ${q.name} the main picture`); b.onclick = () => { shots = [q, ...shots.filter(z => z !== q)]; back = q; S.cover.dim = q.auto; thumbs(); changed(); }; x.textContent = '×'; x.setAttribute('aria-label', `remove ${q.name}`); x.onclick = () => remove(q); d.append(b, x); el.append(d); }); }
$('#backfile').onchange = $('#backfile2').onchange = $('#backfile3').onchange = e => { const L = [...e.target.files]; e.target.value = ''; setback(L); }; $('#unback').onclick = () => { for (const q of [...shots]) remove(q); };
fieldEl.addEventListener('dragover', e => { e.preventDefault(); }); fieldEl.addEventListener('drop', e => { e.preventDefault(); setback(e.dataTransfer.files); });

/* the film */
const vsay = (t, bad) => { $('#vstatus').textContent = t; $('#vstatus').classList.toggle('bad', !!bad); }, even = v => Math.round(v / 2) * 2;
function frameSize() { const q = RATIO[S.fmt] || cv.clientWidth / cv.clientHeight, short = S.high ? 1080 : 720; let w = q < 1 ? short : short * q, h = q < 1 ? short / q : short; const k = Math.min(1, short * 16 / 9 / Math.max(w, h)); return [even(w * k), even(h * k)]; }
const seek = (v, t) => new Promise(ok => { if (Math.abs(v.currentTime - t) < 1e-3 && v.readyState > 1) return ok(); const z = setTimeout(end, 4000); function end() { clearTimeout(z); v.removeEventListener('seeked', end); ok(); } v.addEventListener('seeked', end); v.currentTime = t; });
async function track(sec) { const back = shots.find(q => q.video); if (!back || !S.sound) return null; try { const x = new OfflineAudioContext(2, Math.round(sec * 48000), 48000), b = await x.decodeAudioData(await back.file.arrayBuffer()), n = x.createBufferSource(); n.buffer = b; n.loop = true; n.loopEnd = Math.min(b.duration, back.video.duration); n.connect(x.destination); n.start(); return await x.startRendering(); } catch (e) { return null; } }
const fine = () => new Promise((ok, no) => { const z = setTimeout(() => no(Error('slow')), 90000); saver.put({ caps: full.caps, h: fineness(.0115), fine: true, finer: 1, done: r => { clearTimeout(z); ok(r.m); } }); });
async function studio(work) { const V = shots.filter(q => q.video).map(q => [q.video, q.video.currentTime]), m = await fine(); for (const [v] of V) v.pause(); show = null; filming = { off: false }; const keepz = { ...view }; stage.load(m, 0); stage.load(null, 1); const [w, h] = frameSize(); try { return await work(w, h); } finally { Object.assign(view, keepz); filming = null; stage.load(screen, 0); for (const [v, at] of V) v.currentTime = at; changed(); draw(); } }
$('#film').onclick = async () => {
  if (filming) { filming.off = true; return; } if (!full || saver.busy) return; const b = $('#film'), t0 = performance.now(); b.textContent = 'cancel'; $('#shot').disabled = true; vsay('Preparing the silver…');
  try {
    const sec = S.sec, { film, FPS } = await import('./video.js'), audio = await track(sec), n = sec * FPS;
    const r = await studio(async (w, h) => { cv.width = w; cv.height = h; const V = shots.filter(q => q.video).map(q => q.video), res = await film({ n, w, h, audio, stop: () => filming.off, on: p => { const s = (performance.now() - t0) / 1000; vsay(`${Math.round(p * 100)}% · about ${Math.max(1, Math.round(s / p - s))} s left. Keep this page open.`); }, paint: async i => { const t = i / FPS; await Promise.all(V.map(v => { const L = Math.max(.1, v.duration - .02); return seek(v, Math.min(t % L + .001, L)); })); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } scene(w, h, t, i / n); return cv; } }); return res && { ...res, w, h }; });
    if (!r) vsay('Cancelled.'); else { const name = `silver ${named()}.${r.type}`; vsay('Saving…'); await give(name, r.blob, r.type); vsay(`${name} · ${r.w} × ${r.h} · ${sec} s · ${(r.blob.size / 1048576).toFixed(1)} MB${r.silent ? ' · no sound, this browser cannot encode it' : ''}`); }
  } catch (x) { vsay(x && x.code === 'declined' ? 'Not saved.' : S.high ? 'The video did not come out here, try 720.' : 'The video did not come out in this browser.', !(x && x.code === 'declined')); }
  b.textContent = 'save video'; $('#shot').disabled = false;
};
$('#shot').onclick = async () => { if (filming || !full || saver.busy) return; const b = $('#shot'); b.disabled = $('#film').disabled = true; vsay('Drawing the frame…'); const t = clock, part = show ? (clock - show.t0) % S.sec / S.sec : null; try { const r = await studio(async (w, h) => { cv.width = w; cv.height = h; scene(w, h, t, part); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, 0, 0); return new Promise((ok, no) => c.toBlob(q => q ? ok({ q, w, h }) : no(Error('large')), 'image/png')); }), name = `silver ${named()} frame.png`; await give(name, r.q, 'png'); vsay(`${name} · ${r.w} × ${r.h}`); } catch (x) { vsay(x && x.code === 'declined' ? 'Not saved.' : 'Could not save the frame here.', !(x && x.code === 'declined')); } b.disabled = $('#film').disabled = false; };
new ResizeObserver(() => { wake(); }).observe(cv);
window.SILVERPAGE = { S, setback, get shots() { return shots; }, get clock() { return clock; }, set clock(v) { clock = v; }, set freeze(v) { freeze = v; changed(); }, st, view, get g() { return g; }, get T() { return T; }, get full() { return full; }, get busy() { return whole.busy || quick.busy || saver.busy; }, build, draw };
fontsUI(); sliders(); buttons(); layout(); sceneUI(); build({ from: 'start' });
})();
