(function () {
'use strict';
const $ = i => document.getElementById(i), B = document.body, W = window.WORDS, C = window.CAST, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const MELT = 961.8, HOLD = 3.4, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, KEY = 'thcd-market-4';
const cv = $('gl'), stage = $('stage'), S = C.Stage(cv, 'oracle-env.jpg');
let cur = null, T = 0, last = 0, state = 'ask', heat = 0, over = 0, t0 = 0, rot = .1, vr = 0, drag = null, seen = true, moved = 0, held = 0;
const finger = { x: .5, y: .62, tx: .5, ty: .62, r: 0, r0: 0 };
const go = s => { state = s; B.dataset.s = s; };
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-'); };
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.day === today() ? v : null; } catch (e) { return null; } };
const store = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
let mem = read();
// thcd.monster/shop/market opens in Russian (the QR on the table), the shop menu links to /shop/market/?en
let lang = new URLSearchParams(location.search).has('en') ? 'en' : 'ru';
const mouse = matchMedia('(hover:hover) and (pointer:fine)'), t_ = k => mouse.matches && W.ui[lang][k + 'Mouse'] || W.ui[lang][k], num = s => lang === 'ru' ? s.replace('.', ',') : s;

function size() { const d = Math.min(devicePixelRatio || 1, 2.5), r = stage.getBoundingClientRect(); cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
let was = ''; addEventListener('resize', () => { const now = stage.clientWidth + 'x' + stage.clientHeight; if (now === was) return; was = now; size(); if (cur) { touch(); say(); } }); was = stage.clientWidth + 'x' + stage.clientHeight; size();
new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(stage);

/* ---- sound: a furnace, a hiss, small bells ---- */
let osc = [], ac = null, bus, drone, fl, hiss, on = true;
function wake() { if (ac || !on) { if (ac && ac.state === 'suspended') ac.resume(); return; } try {
  ac = new (window.AudioContext || window.webkitAudioContext)(); bus = ac.createGain(); bus.gain.value = .5; bus.connect(ac.destination);
  fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 80; drone = ac.createGain(); drone.gain.value = 0; fl.connect(drone); drone.connect(bus);
  osc = [41, 41.4, 61.7, 82.3].map(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(fl); o.start(); return { o, f }; });
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ac.createBufferSource(); n.buffer = b; n.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = .5; hiss = ac.createGain(); hiss.gain.value = 0; n.connect(bp); bp.connect(hiss); hiss.connect(bus); n.start();
} catch (e) { ac = null; } }
const ramp = (p, v, t) => ac && p.setTargetAtTime(v, ac.currentTime, t);
function bell(f, g, at) { if (!ac) return; const t = ac.currentTime + at; [1, 2.76, 5.4].forEach((k, i) => { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * k; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g / (1 + i * 1.6), t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + 1.9 / (1 + i)); o.connect(a); a.connect(bus); o.start(t); o.stop(t + 2); }); }
$('snd').onclick = e => { on = !on; label(); if (ac) ramp(bus.gain, on ? .5 : 0, .03); };
const label = () => { $('snd').innerHTML = t_('sound') + ' <b>' + t_(on ? 'on' : 'off') + '</b>'; $('snd').setAttribute('aria-pressed', on); };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

/* ---- bibliomancy: the figure lies on a page, its tips choose the lines ---- */
const CY = .385, ROT = .1, BOX = { cy: CY, boxH: .54, boxW: .88, tilt: .05 }, ROWS = 20, TOP = CY - BOX.boxH / 2;
const ABOUT = { ru: [], en: [] }; for (const l of ['ru', 'en']) fetch('about-' + l + '.txt').then(r => r.ok ? r.text() : Promise.reject()).then(t => { ABOUT[l] = t.trim().split('\n').map(x => { const i = x.indexOf('|'); return [+x.slice(0, i), x.slice(i + 1).trim()]; }); $('about').hidden = false; }).catch(() => {});
const BOOKS = {}, WIDTH = { ru: 42, en: 44 }; let BOOK = null;
const wrap = (t, n) => { const out = []; let l = ''; for (const w of t.split(' ')) if (l && l.length + 1 + w.length > n) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; out.push(l); return out; };
// one passage per line in both files, in the same order. A passage is never split between pages, and both languages turn the same pages
const load = () => Promise.all(['ru', 'en'].map(l => fetch('book-' + l + '.txt').then(r => r.text()).then(t => t.trim().split('\n').map(x => wrap(x.trim(), WIDTH[l]))))).then(([ru, en]) => {
  const pages = []; let g = [], a = 0, b = 0; ru.forEach((r, i) => { const x = r.length + 1, y = en[i].length + 1; if (g.length && Math.max(a + x, b + y) > ROWS + 1) { pages.push(g); g = []; a = b = 0; } g.push(i); a += x; b += y; }); pages.push(g);
  for (const [l, T] of [['ru', ru], ['en', en]]) BOOKS[l] = pages.flatMap(g => { const R = g.flatMap((i, k) => [...(k ? [[-1, '']] : []), ...T[i].map(x => [i, x])]), top = (ROWS - R.length) >> 1; return Array.from({ length: ROWS }, (_, k) => R[k - top] || [-1, '']); });
});
const ready = load().then(() => { BOOK = BOOKS[lang]; });
/* one figure, meshed again and again while it grows */
const A = .05; let wk = null, busy = false, wid = 0; try { wk = new Worker('worker.js'); wk.onerror = () => { wk = null; busy = false; }; } catch (e) {}
function mesh(caps, h, done) { if (!caps.length) return; busy = true; const id = ++wid; if (!wk) { done(C.meshFrom(caps, h * 1.25)); busy = false; return; } wk.onmessage = e => { busy = false; if (e.data.id === wid) done(e.data.m); }; wk.postMessage({ id, caps, h }); }
function reading(c) {
  const Z = [0, 0, 0, 0], pages = Math.floor(BOOK.length / ROWS), n = (c.page || 0) % pages;      // the page that was open when the finger let go
  return { n, pages, box: C.bounds(c.caps, Z, 0, 1e9), page: BOOK.slice(n * ROWS, n * ROWS + ROWS), no: 1000 + Math.floor(C.lengthOf(c.caps, Z, 0, 1e9) * 1e6) % 9000 };
}
function touch() {                                                 // where the tips of the figure lie: first the highest, the lowest and the widest one
  const w = cv.width, h = cv.height, c = cur.c; cur.pts = c.tips.map(t => t.p); const P = cur.pts.map((p, i) => { const [x, y] = C.project(p, cur.box, { ...BOX, rot: ROT }, w, h); return { i, x, y, row: clamp(Math.floor((y - TOP) / BOX.boxH * ROWS), 0, ROWS - 1) }; });
  const by = f => P.slice().sort((a, b) => f(b) - f(a)); cur.order = [by(q => -q.y), by(q => q.y), by(q => Math.abs(q.x - .5))];
}
const words = B => B.words || (B.words = B.flatMap((l, row) => l[1].split(' ').map((w, k) => ({ w, row, k, p: l[0] }))));
// the whole passage: it is always understandable by itself
function phrase(p) { const L = words(BOOK), a = L.findIndex(o => o.p === p); let b = a; while (L[b + 1] && L[b + 1].p === p) b++; return { t: L.slice(a, b + 1).map(o => o.w).join(' '), a, b }; }
function say() {
  if (!cur) return; const el = (t, s) => { const e = document.createElement(t); if (s != null) e.textContent = s; return e; };
  $('page').replaceChildren(...cur.page.map(l => { const p = el('p'); l[1].split(' ').forEach((w, k) => p.append(k ? ' ' : '', el('span', w))); return p; }));
  const r0 = stage.getBoundingClientRect(), hits = [], at = i => cur.page[i][0], near = (row, ok) => { let r = -1; cur.page.forEach((l, i) => { if (ok(l[0]) && (r < 0 || Math.abs(i - row) < Math.abs(r - row))) r = i; }); return r; };
  // one tip chooses the passage: the highest, the lowest or the widest one. The other tips that lie on it are marked too
  if (cur.pi == null || !cur.page.some(l => l[0] === cur.pi)) cur.pi = at(near(cur.order[cur.no % 3][0].row, p => p >= 0));
  const f = phrase(cur.pi), all = cur.order[0].map(t => ({ ...t, to: near(t.row, p => p === cur.pi) })), inside = all.filter(t => t.to === t.row), used = new Set();
  for (const t of inside.length ? inside : all.sort((a, b) => Math.abs(a.to - a.row) - Math.abs(b.to - b.row)).slice(0, 1)) {
    if (hits.length > 2 || used.has(t.to)) continue; used.add(t.to); const X = r0.left + t.x * r0.width; let bd = 1e9, k = 0; [...$('page').children[t.to].children].forEach((s, i) => { const r = s.getBoundingClientRect(), d = X < r.left ? r.left - X : X > r.right ? X - r.right : 0; if (d < bd) { bd = d; k = i; } }); hits.push({ ...t, row: t.to, k, f }); }
  cur.hits = hits.sort((a, b) => a.y - b.y); $('marks').replaceChildren(...cur.hits.map(t => { const i = el('i'); i.style.left = t.x * 100 + '%'; i.style.top = t.y * 100 + '%'; return i; })); if (state === 'read') cur.hits.forEach((t, i) => lit(t, i));
  cur.says = [f.t]; $('phrase').lang = lang; $('phrase').replaceChildren(...cur.says.map((t, i) => { const s = el('span', t); s.style.setProperty('--i', i); return s; }));
  $('addr').textContent = t_('page') + ' ' + (cur.n + 1) + ' ' + t_('of') + ' ' + cur.pages; fit();
}
// the sentence lights up on the page, the word under the tip is pink
function lit(t, i) { $('marks').children[i].className = 'on'; const L = words(BOOK), P = $('page').children, r0 = cur.n * ROWS; for (let j = t.f.a; j <= t.f.b; j++) { const p = P[L[j].row - r0]; const w = p && p.children[L[j].k]; if (w && !w.className) w.className = 'in'; } P[t.row].children[t.k].className = 'hit'; }
function fit() { const f = $('phrase'), top = $('page').getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 12; f.style.fontSize = ''; let z = parseFloat(getComputedStyle(f).fontSize); while (z > 13 && $('told').offsetTop < top) f.style.fontSize = --z + 'px'; }
function speak() {
  document.documentElement.lang = lang; document.title = t_('title'); stage.setAttribute('aria-label', t_('stage'));
  document.querySelectorAll('[data-t]').forEach(e => { e.innerHTML = t_(e.dataset.t); }); for (const i of ['lang', 'lang2']) { $(i).innerHTML = '<b>' + t_('other') + '</b>'; $(i).setAttribute('aria-label', t_('otherLabel')); } label(); if (cur) { BOOK = BOOKS[lang] || BOOK; Object.assign(cur, reading(cur.c)); touch(); say(); }
}
$('lang').onclick = $('lang2').onclick = () => { lang = lang === 'ru' ? 'en' : 'ru'; try { history.replaceState(null, '', location.pathname + (lang === 'en' ? '?en' : '')); } catch (e) {} if (BOOKS[lang]) { BOOK = BOOKS[lang]; speak(); } else ready.then(() => { BOOK = BOOKS[lang]; speak(); }); };
function fill(c) { cur = { ...reading(c), c }; if (S) { if (!cur.c.live) S.load(C.meshFrom(c.caps, .02)); } touch(); say(); }

/* ---- the gesture: the metal goes where the finger goes ---- */
const LEAF = .6, metal = { run: 0, page: 0, G: null, ph: [0, 1.7, 3.1, 4.4], shown: false, wait: 0 }, PX = .19, start = { x: .5, y: .5 };
const local = (x, y) => { const r = cv.width / cv.height; return [(x - start.x) * r / PX, (start.y - y) / PX]; };
function down(x, y) { if (state !== 'ask' || !BOOK || B.classList.contains('first')) return; wake(); const r = stage.getBoundingClientRect(); finger.x = finger.tx = clamp((x - r.left) / r.width, .06, .94); finger.y = finger.ty = clamp((y - r.top) / r.height, .08, .92); held = 0; metal.G = null; metal.shown = false; metal.run = metal.page = 0; go('hold'); buzz(8); }
function move(x, y) { if (state !== 'hold') return; const r = stage.getBoundingClientRect(); finger.tx = clamp((x - r.left) / r.width, .04, .96); finger.ty = clamp((y - r.top) / r.height, .06, .94); }
function up() {
  if (state !== 'hold') return; const M = metal;
  if (heat < 1 || !M.G || !M.shown || !M.G.ready()) { M.G = null; M.shown = false; go('ask'); ramp(drone && drone.gain, 0, .15); return; }
  const e = M.G.stop(M.ph, A), c = { page: M.page, caps: e.caps, tips: e.tips, g: e.g, held, live: 1 };          // it stops exactly here
  mem = mem ? { ...mem, c } : { day: today(), c }; store({ ...mem, c: { ...c, live: 0 } }); fill(c); go('fall'); t0 = T; vr = 0; finger.r0 = finger.r; const k = cv.height / cv.width;
  finger.fx = start.x + e.mid[0] * PX * k; finger.fy = start.y - e.mid[1] * PX; finger.bx = finger.x; finger.by = finger.y; M.fine = false; wid++; busy = false;
  if (S) { S.load(C.meshFrom(c.caps, .031)); if (wk) mesh(c.caps, .0165, q => { if (cur && cur.c === c) S.load(q); }); }
  if (ac) { ramp(drone.gain, 0, .25); ramp(hiss.gain, .4, .02); setTimeout(() => ramp(hiss.gain, 0, .4), 140); }
  buzz([20, 60, 45]);
}
stage.addEventListener('pointerdown', e => { if (e.target.closest('button,a')) return; if (state === 'read') { drag = { x: e.clientX, r: rot }; return; } try { stage.setPointerCapture(e.pointerId); } catch (_) {} down(e.clientX, e.clientY); });
stage.addEventListener('pointermove', e => { if (drag) { const n = drag.r + (e.clientX - drag.x) * .011; vr = n - rot; rot = n; if (Math.abs(e.clientX - drag.x) > 6) B.dataset.turn = 1; } else move(e.clientX, e.clientY); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => stage.addEventListener(t, () => { if (drag) { drag = null; return; } up(); }));
stage.addEventListener('touchstart', e => { if (state !== 'read' && !e.target.closest('button,a')) e.preventDefault(); }, { passive: false });
stage.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.code === 'Space' && state === 'ask' && !e.target.closest('button,a')) { e.preventDefault(); const r = stage.getBoundingClientRect(); down(r.left + r.width / 2, r.top + r.height * .55); } });
addEventListener('keyup', e => { if (e.code === 'Space') up(); }); addEventListener('blur', up);

/* ---- the clock of the ritual ---- */
const view = o => ({ fig: 1, ...BOX, box: cur && cur.box, warp: 0, time: T, rot, ...o }), SCAN = calm ? 1.2 : 2.9;
let tick = 0, ts = 0, melt = 0;
function step(dt) {
  T += dt;
  if (state === 'hold') { held += dt; if (heat >= 1) over += dt; heat = Math.min(1, heat + dt / 2.2); } else if (state === 'ask') heat = Math.max(0, heat - dt * 1.1);
  if (state === 'ask' || state === 'hold') {
    const h = heat * heat * (3 - 2 * heat), done = heat >= 1, M = metal, deg = done ? MELT + 24 + 13 * Math.sin(M.ph[0]) + 9 * Math.sin(M.ph[2] * 1.3) : 36.6 + (MELT - 36.6) * Math.pow(heat, 1.15);
    M.ph = M.ph.map((v, i) => v + dt * [1.1, -.84, .74, -1.2][i]);
    finger.x += (finger.tx - finger.x) * Math.min(1, dt * 14); finger.y += (finger.ty - finger.y) * Math.min(1, dt * 14);
    if (state === 'hold' && done) {
      if (!M.G) { M.G = C.Grow((Date.now() ^ finger.x * 1e6) >>> 0); start.x = finger.x; start.y = finger.y; M.shown = false; }
      const [lx, ly] = local(finger.x, finger.y), n0 = M.G.S.length; M.G.step(dt, lx, ly);
      for (const q of M.G.S) for (const c of q.caps) if (!c.ran && c.t1 <= M.G.now) { c.ran = 1; M.run += Math.hypot(c.a[0] - c.b[0], c.a[1] - c.b[1], c.a[2] - c.b[2]); } M.page = Math.floor(M.run / LEAF) % Math.floor(BOOK.length / ROWS);      // every new piece of silver turns a page
      if (M.G.S.length > n0) bell([196, 233, 261, 311, 392, 466][M.G.S.length % 6], .035, 0);
      M.wait -= dt; if (S && !busy && M.wait <= 0) { M.G.dirty = false; M.wait = .05; const G = M.G; const cs = G.caps(); mesh(cs, cs.length > 420 ? .031 : .026, q => { if (state === 'hold' && M.G === G) { S.load(q); M.shown = true; } }); }
    }
    const can = done && M.G && M.shown && M.G.ready();
    stage.style.setProperty('--h', heat.toFixed(3)); if (heat < 1) $('deg').textContent = Math.floor(deg) + '°'; else $('deg').innerHTML = (M.page + 1) + '<small>/' + Math.floor(BOOK.length / ROWS) + '</small>'; $('unit').textContent = heat < 1 ? '' : t_('page');
    $('phase').textContent = t_(can ? 'go' : done ? 'lead' : 'hold'); $('phase').style.color = can ? 'var(--pink)' : '';
    const sp = Math.min(1, Math.hypot(finger.tx - finger.x, finger.ty - finger.y) * 9);
    if (ac && state === 'hold') { ramp(drone.gain, .05 + h * .22 + sp * .14, .08); ramp(fl.frequency, 70 + h * 300 + (done ? sp * 900 + (1 - finger.y) * 260 : 0), .06); osc.forEach((o, i) => ramp(o.o.frequency, o.f * (1 + (done ? (.5 - finger.y) * .5 + (finger.x - .5) * .12 * (i - 1) : 0)), .08)); }
    if (done && !tick) { tick = 1; buzz([30, 40, 30]); bell(261, .09, 0); } if (!done) tick = 0;
    rot = 0; finger.r += (.13 * Math.pow(h, .6) * (M.shown ? .3 : 1) - finger.r) * Math.min(1, dt * 5);
    const blob = { x: finger.x, y: finger.y, r: finger.r, amp: .05 + .06 * h, heat: h * .5 };
    return S && S.draw(M.G && M.shown ? { fig: 1, free: { x: start.x, y: start.y, px: PX }, ph: M.ph, warp: A, g: M.G.now, rot: 0, tilt: 0, time: T, heat: .75, liq: 1, blob } : { time: T, blob });
  }
  const t = T - t0; if (!S) { if (state === 'fall') { go('read'); say(); } return; }
  if (state === 'melt') {                                          // again: the same silver goes back into a drop
    const k = clamp(t / 1.1, 0, 1), g = cur.c.g * (1 - ease(k)); S.draw(view({ g: Math.max(g, .01), heat: k * .8, liq: k, blob: { x: .5, y: CY, r: .05 * ease(k) * (1 - clamp((t - 1.1) / .5, 0, 1)), amp: .06, heat: .5 } }));
    if (t > 1.6) { heat = 0; finger.r = 0; metal.G = null; metal.shown = false; go('ask'); } return;
  }
  if (state === 'fall') {                                          // the shape is already decided, it only cools and comes to rest on the page
    const k = ease(t / .95), pl = C.place(cur.box, BOX, cv.width, cv.height), px1 = pl.fit[1] / 2, L = (a, b) => a + (b - a) * k; rot = L(0, ROT);
    const cool = clamp(1.05 - t / 1.5, 0, 1), r = finger.r0 * (1 - k), pose = k < 1 ? { free: { x: L(finger.fx, .5), y: L(finger.fy, CY), px: L(PX, px1), cy: L(0, pl.cy) }, tilt: BOX.tilt * k } : {};
    S.draw({ ...view({ g: cur.c.g, heat: cool * .8, liq: cool * cool, ripple: Math.max(0, t - .95) }), ...pose, blob: r > .003 ? { x: L(finger.bx, .5), y: L(finger.by, CY), r, amp: .05, heat: .4 } : null });
    if (t > 1.7) { rot = ROT; go('scan'); ts = T; } return;
  }
  if (state === 'scan') {
    const p = (T - ts - .5) / SCAN, y = TOP - .01 + (BOX.boxH + .02) * clamp(p, 0, 1), mk = $('marks').children; $('scan').style.transform = 'translateY(' + (y * stage.clientHeight).toFixed(1) + 'px)'; $('scan').style.opacity = p > 0 && p < 1 ? 1 : 0;
    cur.hits.forEach((h, i) => { if (y >= h.y && !mk[i].className) { lit(h, i); bell([392, 523, 659][i], .1, 0); buzz(18); } });
    if (p > 1.28) { $('scan').style.opacity = ''; go('read'); scrollTo(0, 0); }
  } else if (!drag) {
    vr *= Math.pow(.92, dt * 60); rot += vr; const d = ROT - rot, e = d - Math.round(d / 6.2832) * 6.2832;
    if (Math.abs(vr) < .004) { rot += e * Math.min(1, dt * 3); if (Math.abs(e) < .02) { rot = ROT; delete B.dataset.turn; } }
  }
  S.draw(view({ g: cur.c.g, ripple: t < 5 ? Math.max(0, t - .95) : 0 }));
}
let auto = true;
(function loop(n) { requestAnimationFrame(loop); if (!auto) return; const dt = Math.min(.05, (n - last) / 1000 || 0); last = n; if (seen || state !== 'read') step(dt); })(0);

/* ---- picture for stories, 1080 × 1920 ---- */
async function card() {
  const w = 1080, h = 1920, o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  await Promise.all(['300 60px Geist', '500 30px Geist', '400 28px "Geist Mono"'].map(f => document.fonts.load(f, 'AЖ')));
  const M = 72, bone = '#e9ecea', ash = '#8d9493', pink = '#e61e9c', B0 = { ...BOX, cy: .42, boxW: BOX.boxW * (cv.width / cv.height) / (w / h) }, y0 = (B0.cy - B0.boxH / 2) * h, rh = B0.boxH * h / ROWS, pg = cur.page, P = cur.pts.map(p => C.project(p, cur.box, { ...B0, rot: ROT }, w, h));
  // same tips, placed for the 9:16 picture
  const L_ = words(BOOK), hit = cur.hits.map(t => ({ x: P[t.i][0] * w, y: P[t.i][1] * h }));
  const on = new Set(), pinkW = new Set(cur.hits.map(t => t.row + '.' + t.k)); cur.hits.forEach(t => { for (let q = t.f.a; q <= t.f.b; q++) on.add((L_[q].row - cur.n * ROWS) + '.' + L_[q].k); });
  g.textBaseline = 'middle'; g.font = '300 36px Geist'; pg.forEach((l, i) => { const y = y0 + (i + .5) * rh; let x = M; l[1].split(' ').forEach((s, k) => { const id = i + '.' + k, me = pinkW.has(id); g.globalAlpha = me || on.has(id) ? 1 : .24; g.fillStyle = me ? pink : bone; g.fillText(s, x, y); x += g.measureText(s + ' ').width; }); }); g.globalAlpha = 1;
  if (S) { const a = cv.width, b = cv.height; cv.width = w; cv.height = h; S.draw({ ...view({ g: cur.c.g, rot: ROT }), ...B0 }); g.drawImage(cv, 0, 0); cv.width = a; cv.height = b; }
  g.strokeStyle = pink; g.lineWidth = 4; hit.forEach(q => { g.beginPath(); g.arc(q.x, q.y, 22, 0, 7); g.stroke(); });
  const L = $('logo'); g.drawImage(L, M - 10, 96, 230, 230 * L.naturalHeight / L.naturalWidth); g.textBaseline = 'alphabetic';
  // the answer: as large as fits between the page and the address
  let z = 52, lines; const wrap = () => { g.font = '300 ' + z + 'px Geist'; return cur.says.map(t => { const out = []; let l = ''; for (const x of t.split(' ')) { if (l && g.measureText(l + ' ' + x).width > w - M * 2) { out.push(l); l = x; } else l = l ? l + ' ' + x : x; } out.push(l); return out; }); }, high = () => lines.reduce((n, a) => n + a.length * z * 1.16, 0) + (lines.length - 1) * z * .5;
  g.fillStyle = bone; try { g.letterSpacing = '-1px'; } catch (e) {} for (lines = wrap(); z > 24 && high() > 390; ) { z -= 2; lines = wrap(); } let y = 1330 + z; for (const a of lines) { for (const l of a) { g.fillText(l, M, y); y += z * 1.16; } y += z * .5; }
  try { g.letterSpacing = '0px'; } catch (e) {} g.font = '400 30px "Geist Mono"'; g.fillStyle = pink; g.fillText('@th_c_d', M, 1780); g.textAlign = 'right'; g.fillStyle = ash; g.fillText('thcd.monster/shop/market', w - M, 1780);
  return o;
}
$('save').onclick = async () => {
  const o = await card(); $('cimg').src = o.toDataURL('image/jpeg', .93); $('card').classList.add('on');
  o.toBlob(b => { const f = new File([b], 'thcd-cast-' + cur.no + '.jpg', { type: 'image/jpeg' }), s = $('share'); let ok = false; try { ok = navigator.canShare && navigator.canShare({ files: [f] }); } catch (e) {} s.hidden = !ok; s.onclick = () => navigator.share({ files: [f] }).catch(() => {}); }, 'image/jpeg', .93);
};
/* the question mark under the answer: what Deleuze says here, in plain words */
let from = null; const help = e => { const q = cur && cur.pi != null && ABOUT[lang].filter(a => a[0] <= cur.pi).pop(); if (!q) return; $('said').textContent = cur.says[0]; $('ctxt').textContent = q[1]; from = e.currentTarget; $('help').classList.add('on'); $('help').firstElementChild.scrollTop = 0; $('helpx').focus({ preventScroll: true }); }, unhelp = () => { $('help').classList.remove('on'); if (from) from.focus({ preventScroll: true }); from = null; };
$('about').onclick = help; $('helpx').onclick = unhelp; addEventListener('keydown', e => { if (e.key === 'Escape' && $('help').classList.contains('on')) unhelp(); });
$('close').onclick = () => $('card').classList.remove('on');
$('again').onclick = () => { scrollTo(0, 0); delete B.dataset.turn; rot = ROT; t0 = T; go('melt'); if (!S) { heat = 0; go('ask'); } };

/* ---- the first screen: the account number, then the fortune telling. Without a number in pay.js the page opens on the fortune telling ---- */
const PAY = window.PAY || {}, iban = String(PAY.iban || '').replace(/\s+/g, ''), first = v => { B.classList.toggle('first', v); $('stage').inert = $('more').inert = v; scrollTo(0, 0); };
if (iban) { $('iban').textContent = iban.replace(/(.{4})(?=.)/g, '$1 '); $('payto').textContent = [PAY.name, PAY.bank].filter(Boolean).join(', '); $('topay').hidden = false; first(true); } $('tell').onclick = () => first(false); $('topay').onclick = () => { first(true); $('pay').scrollTop = 0; };
$('copy').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(iban); ok = true; } catch (e) { const q = getSelection(), n = document.createRange(); n.selectNodeContents($('iban')); q.removeAllRanges(); q.addRange(n); try { ok = document.execCommand('copy'); } catch (x) {} } const b = $('copy').firstElementChild; b.textContent = t_(ok ? 'copied' : 'select'); setTimeout(() => { b.textContent = t_('copy'); }, 2200); };

speak();
window.MARKET = { ready, metal, get cur() { return cur; }, get state() { return state; }, step, down, move, up, auto: v => { auto = v; }, show: c => { mem = mem || { day: today(), c }; go('read'); fill(c); rot = ROT; t0 = T - 20; } };
if (mem && mem.c) Promise.all([ready, document.fonts.ready]).then(() => { if (state === 'ask') { go('read'); fill(mem.c); rot = ROT; t0 = T - 20; } });
})();
