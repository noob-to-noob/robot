// Hard-surface kit: convex armour blocks with bevelled edges and split panels
import { T, V, rnd, rr, tri, quad, box, lathe, within, plate, GREY, DARK, MIDG, OCHRE } from './film_lib.js';
export const area = (p, n) => { const s = V(0, 0, 0); for (let i = 1; i < p.length - 1; i++) s.add(p[i].clone().sub(p[0]).cross(p[i + 1].clone().sub(p[0]))); return s.dot(n) / 2; };
const mid = p => p.reduce((a, b) => a.add(b), V(0, 0, 0)).divideScalar(p.length);
export function insetPoly(p, n, g) {
  const N = p.length, out = [];
  for (let i = 0; i < N; i++) { const a = p[(i + N - 1) % N], b = p[i], c = p[(i + 1) % N], d1 = b.clone().sub(a).normalize(), d2 = c.clone().sub(b).normalize(), n1 = n.clone().cross(d1), n2 = n.clone().cross(d2), k = 1 + n1.dot(n2); if (k < .08) return null; out.push(b.clone().addScaledVector(n1.add(n2), g / k)); }
  const A = area(out, n); if (A <= .004 || A > area(p, n)) return null;
  for (let i = 0; i < N; i++) if (out[(i + 1) % N].clone().sub(out[i]).dot(p[(i + 1) % N].clone().sub(p[i])) <= 0) return null; return out;
}
const fan = (mat, p, n, col) => { for (let i = 1; i < p.length - 1; i++) tri(mat, p[0], p[i], p[i + 1], n, col); };
export function polyPlate(mat, p, n, h, gap, bev, col) {
  const a = insetPoly(p, n, gap); if (!a) return null; const b = insetPoly(a, n, bev); if (!b) return null; const c = mid(a), up = (q, k) => q.map(v => v.clone().addScaledVector(n, k)), lo = up(a, -.02), md = up(a, h - bev * .8), tp = up(b, h);
  a.forEach((_, i) => { const j = (i + 1) % a.length, o = a[i].clone().add(a[j]).multiplyScalar(.5).sub(c).normalize(); quad(mat, [lo[i], lo[j], md[j], md[i]], o, col); quad(mat, [md[i], md[j], tp[j], tp[i]], o.add(n), col); }); fan(mat, tp, n, col); return tp;
}
const split = (p, n, k, along) => { // cut a convex polygon in two, across or along its long side
  const ref = Math.abs(n.x) > .8 ? V(0, 0, 1) : V(1, 0, 0), u = ref.addScaledVector(n, -ref.dot(n)).normalize(), w = n.clone().cross(u), ext = q => { const t = p.map(v => v.dot(q)); return Math.max(...t) - Math.min(...t); }; let d = ext(u) > ext(w) ? u : w; if (along) d = d === u ? w : u; // seams follow the body axes
  const t = p.map(v => v.dot(d)), lo = Math.min(...t), hi = Math.max(...t), c = lo + (hi - lo) * k, A = [], B = []; p.forEach((v, i) => { const j = (i + 1) % p.length; (t[i] < c ? A : B).push(v); if ((t[i] < c) !== (t[j] < c)) { const m = v.clone().lerp(p[j], (c - t[i]) / (t[j] - t[i])); A.push(m); B.push(m.clone()); } }); return [A, B]; };
const tint = (c, k) => c.map(v => v * k);
export function solid(pts, { mat = 'paint', col = GREY, bev = .07, panel = 1, big = 1.5, eps = .012 } = {}) {
  const P = pts.map(p => p.isVector3 ? p : V(...p)), C = mid(P), faces = [], seen = new Set();
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) for (let k = j + 1; k < P.length; k++) {
    const n = P[j].clone().sub(P[i]).cross(P[k].clone().sub(P[i])); if (n.length() < 1e-4) continue; n.normalize(); if (n.dot(C.clone().sub(P[i])) > 0) n.negate(); const w = n.dot(P[i]); const on = []; let ok = 1; P.forEach((p, q) => { const e = n.dot(p) - w; if (e > eps) ok = 0; else if (e > -eps) on.push(q); }); if (!ok) continue; const key = on.join(); if (seen.has(key)) continue; seen.add(key);
    const m = mid(on.map(q => P[q])), u = P[on[0]].clone().sub(m).normalize(), v = n.clone().cross(u); on.sort((a, b) => { const f = q => { const d = P[q].clone().sub(m); return Math.atan2(d.dot(v), d.dot(u)); }; return f(a) - f(b); }); faces.push({ n, id: on, p: on.map(q => P[q]) });
  }
  for (const f of faces) f.in = insetPoly(f.p, f.n, bev) || f.p.map(p => p.clone().lerp(mid(f.p), .3));
  const edge = {}, vert = {};
  for (const f of faces) f.id.forEach((a, i) => { const b = f.id[(i + 1) % f.id.length]; (vert[a] ??= []).push([f.in[i], f.n]); const o = edge[b + '_' + a]; if (o) quad(mat, [f.in[i], f.in[(i + 1) % f.id.length], o.a, o.b], f.n.clone().add(o.n), col); edge[a + '_' + b] = { a: f.in[i], b: f.in[(i + 1) % f.id.length], n: f.n }; });
  for (const k in vert) { const L = vert[k]; if (L.length < 3) continue; const n = L.reduce((a, b) => a.add(b[1]), V(0, 0, 0)).normalize(), m = mid(L.map(x => x[0])), u = L[0][0].clone().sub(m).normalize(), v = n.clone().cross(u); L.sort((a, b) => { const f = x => { const d = x[0].clone().sub(m); return Math.atan2(d.dot(v), d.dot(u)); }; return f(a) - f(b); }); fan(mat, L.map(x => x[0]), n, col); }
  for (const f of faces) {
    fan(mat, f.in, f.n, col); if (!panel) continue; const A = area(f.in, f.n); if (A < big * .45) continue;
    const go = (p, d) => { const a = area(p, f.n); if (a > big && d) { const [x, y] = split(p, f.n, rr(.36, .64), rnd() < .3); go(x, d - 1); go(y, d - 1); return; }
      if (rnd() < .12) return; const t = polyPlate(mat, p, f.n, rr(.03, .065), .045, .022, tint(col, rr(.84, 1.1))); if (!t) return; const r = rnd();
      if (t.length === 4 && r < .2) { const L = t[0].distanceTo(t[1]), W = t[0].distanceTo(t[3]), at = (u, v) => t[0].clone().lerp(t[1], u).lerp(t[3].clone().lerp(t[2], u), v), c = Math.max(3, Math.round(L * .6 / .13)); if (Math.min(L, W) > .4) for (let i = 0; i < c; i++) plate('dark', [at(.2 + .6 * i / c, .25), at(.2 + .6 * (i + .6) / c, .25), at(.2 + .6 * (i + .6) / c, .75), at(.2 + .6 * i / c, .75)], f.n, .03, .004, .012, DARK); }
      else if (r < .42) { const q = insetPoly(t, f.n, Math.sqrt(a) * .17); if (q) polyPlate(mat, q, f.n, .035, .01, .016, tint(col, rr(.7, .95))); }
      if (rnd() < .5) { const q = insetPoly(t, f.n, .09); if (q) q.forEach(c => { const u = f.n.clone().cross(V(.3, .9, .2)).normalize(), w = f.n.clone().cross(u), s = .032; plate('metal', [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.clone().addScaledVector(u, a * s).addScaledVector(w, b * s)), f.n, .022, 0, .008, MIDG); }); } };
    go(f.in, 3);
  }
}
// tapered block: [x, yBack, yFront, zIn, zOut] at each end
export const tb = (...r) => r.flatMap(([x, a, b, c, d]) => [[x, a, c], [x, b, c], [x, b, d], [x, a, d]]);
