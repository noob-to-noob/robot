import * as T from 'three';
// ---------- random + vectors ----------
let seed = 1;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const V = (x, y, z) => new T.Vector3(x, y, z);
const mix = (a, b, t) => a.clone().lerp(b, t);
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// ---------- geometry builder: one mesh per material ----------
const parts = {}; let node = 'torso'; const on = n => { node = n; };
let M = new T.Matrix4();
const MIRROR = new T.Matrix4().makeScale(1, 1, -1);
const both = f => { const s = seed, keep = M; f(1); seed = s; M = MIRROR.clone().multiply(keep); f(-1); M = keep; };
const within = (m, f) => { const keep = M; M = keep.clone().multiply(m); f(); M = keep; };
const WHITE = [1, 1, 1];
function tri(mat, a, b, c, out, col = WHITE, ns) {
  const p = (parts[node] ??= {})[mat] ??= { p: [], n: [], c: [] };
  a = a.clone().applyMatrix4(M); b = b.clone().applyMatrix4(M); c = c.clone().applyMatrix4(M);
  const o = out.clone().transformDirection(M);
  const n = b.clone().sub(a).cross(c.clone().sub(a));
  if (n.lengthSq() < 1e-12) return;
  n.normalize();
  let N = ns && ns.map(v => v.clone().transformDirection(M));
  if (n.dot(o) < 0) { [b, c] = [c, b]; n.negate(); if (N) N = [N[0], N[2], N[1]]; }
  N ??= [n, n, n];
  [a, b, c].forEach((v, i) => { p.p.push(v.x, v.y, v.z); p.n.push(N[i].x, N[i].y, N[i].z); p.c.push(...col); });
}
const quad = (mat, q, out, col, ns) => { tri(mat, q[0], q[1], q[2], out, col, ns && [ns[0], ns[1], ns[2]]); tri(mat, q[0], q[2], q[3], out, col, ns && [ns[0], ns[2], ns[3]]); };

// quad helpers: corners in ring order
const at = (q, u, v) => mix(mix(q[0], q[1], u), mix(q[3], q[2], u), v);
const cell = (q, u0, u1, v0, v1) => [at(q, u0, v0), at(q, u1, v0), at(q, u1, v1), at(q, u0, v1)];
const lift = (q, n, h) => q.map(p => p.clone().addScaledVector(n, h));
const centre = q => q[0].clone().add(q[1]).add(q[2]).add(q[3]).multiplyScalar(.25);
const inset = (q, g) => q.map((p, i) => {
  const a = q[(i + 1) % 4].clone().sub(p), b = q[(i + 3) % 4].clone().sub(p);
  return p.clone().addScaledVector(a.normalize(), g).addScaledVector(b.normalize(), g);
});
const minEdge = q => Math.min(...q.map((p, i) => p.distanceTo(q[(i + 1) % 4])));

function plate(mat, q, n, h, gap, bev, col) {
  if (minEdge(q) < gap * 2 + bev * 2 + .02) return null;
  const c = centre(q), g = inset(q, gap);
  const lo = lift(g, n, -.03), mid = lift(g, n, h - bev), top = lift(inset(g, bev), n, h);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, o = mix(g[i], g[j], .5).sub(c).normalize();
    quad(mat, [lo[i], lo[j], mid[j], mid[i]], o, col);
    quad(mat, [mid[i], mid[j], top[j], top[i]], o.clone().add(n), col);
  }
  quad(mat, top, n, col);
  return top;
}
function box(mat, x, y, z, lx, ly, lz, c = .03, col) {
  const s = [lx / 2, ly / 2, lz / 2], C = V(x, y, z);
  c = Math.min(c, ...s.map(v => v * .45));
  const P = (sg, ax) => V(...sg.map((k, i) => k * (s[i] - (i === ax ? 0 : c)))).add(C);
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, d = (a + 2) % 3;
    for (const i of [-1, 1]) {
      const g = (j, k) => { const v = []; v[a] = i; v[b] = j; v[d] = k; return v; };
      const o = V(0, 0, 0).setComponent(a, i);
      quad(mat, [P(g(-1, -1), a), P(g(1, -1), a), P(g(1, 1), a), P(g(-1, 1), a)], o, col);
      for (const j of [-1, 1]) quad(mat, [P(g(j, -1), a), P(g(j, 1), a), P(g(j, 1), b), P(g(j, -1), b)], o.clone().setComponent(b, j), col);
    }
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) tri(mat, P([i, j, k], 0), P([i, j, k], 1), P([i, j, k], 2), V(i, j, k), col);
}
// revolve [r, x] outline around the X axis; outline runs +x on outer faces
function lathe(mat, pts, seg = 36, col) {
  const R = (r, x, a) => V(x, r * Math.cos(a), r * Math.sin(a));
  for (let i = 0; i < pts.length - 1; i++) {
    const [r0, x0] = pts[i], [r1, x1] = pts[i + 1], l = Math.hypot(r1 - r0, x1 - x0) || 1, nr = (x1 - x0) / l, nx = -(r1 - r0) / l;
    for (let k = 0; k < seg; k++) {
      const a = k / seg * 6.28318, b = (k + 1) / seg * 6.28318, na = R(nr, nx, a), nb = R(nr, nx, b);
      quad(mat, [R(r0, x0, a), R(r1, x1, a), R(r1, x1, b), R(r0, x0, b)], na.clone().add(nb), col, [na, na, nb, nb]);
    }
  }
}
function rod(mat, a, b, r, seg = 10, col) {
  const d = b.clone().sub(a), L = d.length();
  const m = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(1, 0, 0), d.normalize())).setPosition(a);
  within(m, () => lathe(mat, [[0, 0], [r, 0], [r, L], [0, L]], seg, col));
}
const pipe = (pts, r, mat = 'metal') => { for (let i = 0; i < pts.length - 1; i++) { rod(mat, pts[i], pts[i + 1], r); if (i) ball(mat, pts[i], r); } };
function ball(mat, p, r, col) { const o = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; o.push([r * Math.sin(a), -r * Math.cos(a)]); } within(new T.Matrix4().makeTranslation(p), () => lathe(mat, o, 14, col)); }

// ---------- armour: covers every facet of a loft with real plates ----------
const GREY = [.135, .150, .168], DARK = [.040, .045, .052], MIDG = [.078, .086, .095], OCHRE = [.24, .036, .012];
const tint = (c, k) => c.map(v => v * k);
function greebles(q, n) {
  const W = q[0].distanceTo(q[3]), L = q[0].distanceTo(q[1]), nu = Math.max(2, Math.round(L / .17)), nv = Math.max(2, Math.round(W / .17));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if (rnd() < .82) {
    const w = rnd() < .25 ? 2 : 1;
    plate(rnd() < .5 ? 'metal' : 'dark', cell(q, i / nu, Math.min(1, (i + w) / nu), j / nv, (j + 1) / nv), n, rr(.02, .13), .014, .012, tint(MIDG, rr(.6, 1.3)));
  }
}
function dress(q, n, colour) {
  const L = q[0].distanceTo(q[1]), W = q[0].distanceTo(q[3]), r = rnd();
  if (Math.min(L, W) > .4 && r < .13) return greebles(inset(q, .06), n);
  const col = tint(colour(centre(q)), rr(.86, 1.07)), h = rr(.045, .10);
  const top = plate('paint', q, n, h, .018, .02, col);
  if (!top || Math.min(L, W) < .36) return;
  const k = rnd();
  if (k < .22) { const t = plate('paint', cell(top, .12, rr(.45, .85), .16, .84), n, .04, .01, .014, tint(col, rr(.8, 1.05))); if (t && rnd() < .5) plate('dark', cell(t, .1, .3, .2, .8), n, .02, .01, .008, MIDG); }
  else if (k < .40) { const v = cell(top, .15, .85, .22, .78), c = Math.max(3, Math.round(L * .7 / .09)); plate('dark', v, n, .008, 0, .004, DARK); for (let i = 0; i < c; i++) plate('metal', cell(v, i / c, (i + .55) / c, .04, .96), n, .035, .004, .01, MIDG); }
  else if (k < .56) { plate('dark', cell(top, .3, .7, .25, .75), n, .012, 0, .008, DARK); plate('paint', cell(top, .32, .68, .28, .72), n, .03, .004, .012, tint(col, .9)); }
  const b = .055 / L, c = .055 / W;
  for (const u of [b, 1 - b * 2]) for (const v of [c, 1 - c * 2]) plate('metal', cell(top, u, u + b, v, v + c), n, .014, .006, .006, MIDG);
}
function skin(st, { closed = false, colour = () => GREY, len = 1.1, caps = true, under = 'dark', axis } = {}) {
  const N = st[0].length, mid = st.map(s => axis ? axis(s) : s.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(N));
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const j = (i + 1) % N;
    for (let s = 0; s < st.length - 1; s++) {
      const q = [st[s][i], st[s + 1][i], st[s + 1][j], st[s][j]];
      let n = q[2].clone().sub(q[0]).cross(q[3].clone().sub(q[1])).normalize();
      if (n.dot(centre(q).sub(mix(mid[s], mid[s + 1], .5))) < 0) n.negate();
      quad(under, q, n, DARK);
      const L = (q[0].distanceTo(q[1]) + q[3].distanceTo(q[2])) / 2, W = (q[0].distanceTo(q[3]) + q[1].distanceTo(q[2])) / 2;
      if (W < .07 || L < .1) continue;
      const nv = Math.max(1, Math.round(W / .86));
      for (let v = 0; v < nv; v++) {
        const nu = Math.max(1, Math.round(L / len * rr(.75, 1.3)));
        let u = 0;
        for (let k = 0; k < nu; k++) { const e = k === nu - 1 ? 1 : (k + 1 + rr(-.25, .25)) / nu; dress(cell(q, u, e, v / nv, (v + 1) / nv), n, colour); u = e; }
      }
    }
  }
  if (caps) for (const [s, t] of [[0, 1], [st.length - 1, st.length - 2]]) {
    const o = mid[s].clone().sub(mid[t]);
    for (let i = 0; i < N; i++) tri(under, st[s][i], st[s][(i + 1) % N], mid[s], o, DARK);
  }
}

// nozzle: opens towards -X
function nozzle(x, y, z, r) {
  within(new T.Matrix4().makeTranslation(x, y, z), () => {
    lathe('burnt', [[r * .62, -.1], [r * .70, -.5], [r * .93, -1.55 * r - .2], [r, -1.55 * r - .2], [r * 1.02, -1.2 * r - .1], [r * .94, -.35], [r * 1.06, -.3], [r * 1.06, .1], [r * .8, .25]], 48);
    lathe('glow', [[r * .74, -.6], [0, -.6]].reverse().map(p => p), 40);
    for (let i = 0; i < 5; i++) { const f = .2 + i * .17, R = r * (.72 + .19 * f), X = -.35 - f * 1.35 * r; lathe('metal', [[R, X + .03], [R - .035, X + .015], [R - .035, X - .015], [R, X - .03]], 40, MIDG); }
    for (let k = 0; k < 18; k++) within(new T.Matrix4().makeRotationX(k / 18 * 6.28318), () => {
      box('burnt', -.82 * r - .15, r * 1.02, 0, 1.15 * r, .07, r * .22, .025);
      if (k % 3 === 0) box('metal', -.12, r * 1.13, 0, .3, .12, .16, .03, MIDG);
    });
  });
  plumes.push([node, x - .2, y, z, r]);
}
const plumes = [];
// ---------- surface textures (tileable, generated) ----------
function surfaces(S) {
  const lat = () => { const g = new Float32Array(65536); for (let i = 0; i < 65536; i++) g[i] = rnd(); return g; };
  const noise = (fx, fy, oct) => {
    const o = new Float32Array(S * S); let amp = 1, sum = 0;
    for (let k = 0; k < oct; k++) {
      const g = lat(), nx = Math.min(256, fx << k), ny = Math.min(256, fy << k);
      for (let y = 0; y < S; y++) { const Y = y / S * ny, y0 = Y | 0, b = Y - y0, v = b * b * (3 - 2 * b), r0 = y0 * 256, r1 = (y0 + 1) % ny * 256;
        for (let x = 0; x < S; x++) { const X = x / S * nx, x0 = X | 0, a = X - x0, u = a * a * (3 - 2 * a), x1 = (x0 + 1) % nx; const p = g[r0 + x0], q = g[r1 + x0]; const t = p + (g[r0 + x1] - p) * u; o[y * S + x] += amp * (t + (q + (g[r1 + x1] - q) * u - t) * v); } }
      sum += amp; amp *= .55;
    }
    for (let i = 0; i < o.length; i++) o[i] /= sum; return o;
  };
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }), k = S / 1024;
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 2 * k;
  const cut = (x, y, w, h, d) => {
    if (d && Math.max(w, h) > 90 * k) { const t = rr(.35, .65); if (w > h) { cut(x, y, w * t, h, d - 1); cut(x + w * t, y, w * (1 - t), h, d - 1); } else { cut(x, y, w, h * t, d - 1); cut(x, y + h * t, w, h * (1 - t), d - 1); } return; }
    g.strokeRect(x, y, w, h);
    if (rnd() < .35) for (let a = 12 * k; a < w - 8 * k; a += 22 * k) { g.fillRect(x + a, y + 7 * k, 3 * k, 3 * k); g.fillRect(x + a, y + h - 10 * k, 3 * k, 3 * k); }
  };
  cut(0, 0, S, S, 6);
  const line = g.getImageData(0, 0, S, S).data;
  const sm = document.createElement('canvas'); sm.width = sm.height = S / 16; const s2 = sm.getContext('2d'); s2.imageSmoothingQuality = 'high'; s2.drawImage(cv, 0, 0, S / 16, S / 16);
  g.imageSmoothingQuality = 'high'; g.drawImage(sm, 0, 0, S, S); const near = g.getImageData(0, 0, S, S).data;
  const big = noise(3, 3, 5), fine = noise(24, 24, 5), streak = noise(40, 3, 4), H = new Float32Array(S * S);
  const mk = () => new ImageData(S, S), A = mk(), R = mk(), N = mk(), R2 = mk();
  for (let i = 0; i < S * S; i++) {
    const L = line[i * 4] / 255, e = near[i * 4] / 255, f = fine[i], b = big[i], s = streak[i];
    const chip = smooth(.735, .765, f * .72 + e * .55 + b * .22), dirt = smooth(.42, .72, b * .72 + s * .28);
    H[i] = -L * 1.0 - chip * .35 + (f - .5) * .22;
    const c = (1 - dirt * .42 - L * .5 - (f - .5) * .16) * (1 - chip * .45), j = i * 4;
    A.data[j] = 255 * Math.min(1, c * (1 - dirt * .02)); A.data[j + 1] = 255 * Math.min(1, c * (1 - dirt * .03)); A.data[j + 2] = 255 * Math.min(1, c * (1 - dirt * .05)); A.data[j + 3] = 255;
    R.data[j + 1] = 255 * Math.min(1, Math.max(.2, .46 + dirt * .24 + (f - .5) * .5 - chip * .14)); R.data[j + 2] = 255 * (.12 + chip * .8); R.data[j + 3] = 255;
    R2.data[j + 1] = 255 * Math.min(1, Math.max(.16, .36 + (s - .5) * .6 + (f - .5) * .3 + dirt * .15)); R2.data[j + 2] = 255; R2.data[j + 3] = 255;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const h = (a, b) => H[(b + S) % S * S + (a + S) % S], dx = (h(x - 1, y) - h(x + 1, y)) * 1.3, dy = (h(x, y - 1) - h(x, y + 1)) * 1.3, l = Math.hypot(dx, dy, 1), j = (y * S + x) * 4;
    N.data[j] = 127.5 + dx / l * 127.5; N.data[j + 1] = 127.5 - dy / l * 127.5; N.data[j + 2] = 127.5 + 127.5 / l; N.data[j + 3] = 255;
  }
  const tex = (d, srgb) => { const c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  return { a: tex(A, 1), r: tex(R), r2: tex(R2), n: tex(N) };
}

export { T, rnd, rr, V, mix, smooth, parts, on, both, within, quad, tri, box, lathe, rod, pipe, ball, plate, skin, greebles, nozzle, plumes, surfaces, centre, GREY, DARK, MIDG, OCHRE };
export const reseed = n => { seed = n; };
