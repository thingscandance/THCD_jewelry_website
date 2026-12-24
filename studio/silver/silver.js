// THCD silver: meshes strands into one skin of metal and draws it (WebGL2, no libraries). Same engine as /shop/market/cast.js.
(function (root) {
'use strict';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- 1. field → surface nets → exact projection ---------- */
function meshFrom(caps, h = .0165, fine) {
  const K = 36, pad = .17; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const c of caps) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i], c.b[i]); hi[i] = Math.max(hi[i], c.a[i], c.b[i]); }
  lo = lo.map(v => v - pad); hi = hi.map(v => v + pad);
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz);
  const groups = []; for (const c of caps) { c.d = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]]; c.l = 1 / (c.d[0] ** 2 + c.d[1] ** 2 + c.d[2] ** 2 + 1e-9); (groups[c.g] = groups[c.g] || []).push(c); }
  const G = groups.filter(Boolean).map(L => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of L) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.a[i], c.b[i]); hi[i] = Math.max(hi[i], c.a[i], c.b[i]); } return { L, lo, hi, ml: L.reduce((m, c) => Math.max(m, Math.sqrt(1 / c.l)), .02) }; });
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

/* ---------- 2. drawing ---------- */
const LIGHT = `
uniform sampler2D uHead; uniform float uHeadAmt,uHeat,uExp;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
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
uniform vec2 uShift,uFit;uniform vec4 uPh;uniform float uPersp,uCx,uWarp,uRot,uTilt,uG,uFlip,uFloor,uCy,uTime,uLiq;out vec3 vP,vN,vW;out float vA,vS;
vec3 warp(vec3 p){vec4 f=uPh;p.x+=uWarp*(.5*(sin(p.y*2.1+f.x)-sin(f.x))+.24*(sin(p.y*4.6+f.y)-sin(f.y)));p.y+=uWarp*(.42*(sin(p.x*2.7+f.z)-sin(f.z))+.18*(sin(p.x*5.3+f.w)-sin(f.w)));p.z+=uWarp*.4*(sin(p.y*2.4+p.x*1.7+f.y)-sin(f.y));return p;}
void main(){float s=smoothstep(0.,.34,uG-aT.x),f=exp(-pow((uG-aT.x-.2)*6.,2.));vS=s;
 vec3 p=aC+(aP-aC)*s*(1.+f*.5);p+=aN*uLiq*.014*sin(aP.y*14.+aP.x*9.+uTime*7.);vP=aP;vA=mix(1.,aT.y,s);
 vec3 t1=normalize(abs(aN.y)<.9?cross(aN,vec3(0,1,0)):cross(aN,vec3(1,0,0))),t2=cross(aN,t1),w0=warp(p);vec3 N=normalize(cross(warp(p+t1*.01)-w0,warp(p+t2*.01)-w0));if(dot(N,aN)<0.)N=-N;p=w0;
 p.y-=uCy;p.x-=uCx;float c=cos(uRot),q=sin(uRot);mat3 M=mat3(c,0,-q,0,1,0,q,0,c);p=M*p;vec3 n=M*N;
 if(uFlip>.5){p.y=2.*uFloor-p.y;n.y=-n.y;}
 float ct=cos(uTilt),st=sin(uTilt);mat3 X=mat3(1,0,0,0,ct,st,0,-st,ct);p=X*p;n=X*n;vN=n;vW=p;
 float w=1.-p.z*uPersp;gl_Position=vec4(p.xy*uFit+uShift*w,-p.z*uPersp*.75*w,w);}`;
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
  const P = prog(VS, FS);
  const set = (q, o) => { gl.useProgram(q.p); for (const k in o) if (q.u[k]) Array.isArray(o[k]) ? (o[k].length > 2 ? gl.uniform4f(q.u[k], ...o[k]) : gl.uniform2f(q.u[k], o[k][0], o[k][1])) : gl.uniform1f(q.u[k], o[k]); };
  const buf = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const im = new Image(); im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); }; im.src = headURL;
  let fig = null; const layer = [null, null];
  function load(m, k = 0) { fig = layer[k]; if (!m) { if (fig) { gl.deleteVertexArray(fig.o); fig.b.forEach(x => gl.deleteBuffer(x)); } layer[k] = null; return; }
    if (fig) { gl.deleteVertexArray(fig.o); fig.b.forEach(x => gl.deleteBuffer(x)); }
    const o = gl.createVertexArray(); gl.bindVertexArray(o); const v = buf(gl.ARRAY_BUFFER, m.data), S = 44;
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([l, n, f]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, S, f); });
    const i = buf(gl.ELEMENT_ARRAY_BUFFER, m.index); fig = { o, b: [v, i], n: m.index.length, m }; layer[k] = fig;
  }
  function draw(s, w = canvas.width, h = canvas.height) {
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (let k = 0; k < 2; k++) { fig = layer[k]; if (!fig) continue;
      const fit = [s.px * 2 * h / w, s.px * 2], shift = [(s.sx || 0) * 2 * h / w, (s.sy || 0) * 2], floor = -9, cy = s.cy || 0;
      const c = { uShift: shift, uFit: fit, uRot: s.rot || 0, uTilt: s.tilt || 0, uG: Array.isArray(s.g) ? s.g[k] : s.g, uFloor: floor, uPh: s.ph || [0, 0, 0, 0], uWarp: s.warp || 0, uCy: cy, uCx: s.cx || 0, uPersp: s.persp || .16, uTime: s.time, uLiq: s.liq || 0, uAlpha: s.alpha ?? 1, uRough: 1, uHeadAmt: .22, uHeat: s.heat || 0, uExp: 1.45 };
      gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(fig.o);
      set(P, { ...c, uFlip: 0 }); gl.drawElements(gl.TRIANGLES, fig.n, gl.UNSIGNED_INT, 0);
    }
  }
  return { draw, load, gl, canvas };
}
root.CAST = { rng, meshFrom, Stage };
})(typeof window !== 'undefined' ? window : self);
