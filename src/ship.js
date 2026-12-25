// The ship, cut into moving parts, plus the frame that hides inside it.
// Ship frame: nose +X, dorsal +Y. Robot frame is the same one stood on its tail: up +X, front +Y.
import { T, V, parts, on, both, within, quad, tri, box, lathe, rod, pipe, ball, plate, skin, greebles, nozzle, reseed, centre, GREY, DARK, MIDG, OCHRE } from './film_lib.js';
const M4 = () => new T.Matrix4();
reseed(71);
const side = (n, s) => on(n + (s > 0 ? 'P' : 'M'));
const hullAt = [[14.2,.10,.02,.20,-.04,.32,-.12,.10,.26,.30,.12,.34],[12.7,.34,.26,.62,.10,1.0,-.10,.16,.72,.50,.35,.62],[9.6,.60,.70,1.12,.40,1.70,-.08,.24,1.25,.82,.65,1.02],[6.4,.85,1.10,1.52,.70,2.10,-.05,.34,1.6,1.05,.9,1.3],[2.4,1.05,1.45,1.82,.95,2.30,0,.45,1.8,1.15,1.1,1.5],[-2.2,1.2,1.6,2.0,1.05,2.35,.05,.5,1.9,1.2,1.2,1.55],[-6.6,1.2,1.5,1.9,1.0,2.2,.05,.5,1.75,1.1,1.1,1.4],[-8.9,1.0,1.2,1.5,.8,1.75,.05,.4,1.4,.9,.9,1.1]];
const hull = hullAt.map(([x,d,t,s,h,w,c,e,kb,ky,k,b]) => [V(x,t,0),V(x,t,d),V(x,h,s),V(x,c,w),V(x,c-e,w),V(x,-ky,kb),V(x,-b,k),V(x,-b,0)]);
const paint = p => p.x > 10.4 && p.x < 11.7 ? OCHRE : p.y < -.75 ? MIDG : p.x > 12.4 ? DARK : GREY;
const spine = [[4.4,.5,1.86,.85,1.5,1.05,1.0],[2,.5,2.3,.85,1.95,1.1,1.3],[-3,.55,2.5,.9,2.1,1.15,1.4],[-6,.5,2.25,.85,1.9,1.1,1.3],[-8.4,.35,1.6,.6,1.4,.8,1.1]].map(([x,d,t,s,h,w,b]) => [V(x,t,0),V(x,t,d),V(x,h,s),V(x,b,w)]);
const inside = (st, lo, hi) => { for (let i = 0; i < st.length - 1; i++) { const a = st[i], b = st[i + 1], q = [a[0], b[0], b[lo].clone(), a[lo].clone()]; quad('dark', q, V(0, 0, -1), DARK); const g = [q[0], q[1], q[2], q[3]]; greebles(g, V(0, 0, -1)); const m = centre(q); box('core', m.x, m.y, -.03, q[0].distanceTo(q[1]) * .8, .07, .06, .01); } };
const ring = (x, y, z, r, d = 1) => within(M4().makeTranslation(x, y, z), () => { lathe('core', d > 0 ? [[r, 0], [r, .05], [r * .86, .05], [r * .86, 0]] : [[r * .86, 0], [r * .86, -.05], [r, -.05], [r, 0]], 28); });
const axisZ = (x, y, z, r, l, mat = 'metal', col = MIDG) => within(M4().makeTranslation(x, y, z).multiply(M4().makeRotationY(-Math.PI / 2)), () => {
  lathe(mat, [[0, -l / 2], [r * .55, -l / 2], [r * .6, -l / 2 + .08], [r * .9, -l / 2 + .08], [r, -l / 2 + .16], [r, l / 2 - .16], [r * .9, l / 2 - .08], [r * .6, l / 2 - .08], [r * .55, l / 2], [0, l / 2]], 32, col);
  for (let k = 0; k < 8; k++) within(M4().makeRotationX(k * Math.PI / 4), () => { box('dark', 0, r * .98, 0, l * .7, .08, r * .22, .02, DARK); box('metal', l / 2 - .06, r * .74, 0, .06, .1, .1, .02, MIDG); });
});
const ax = y => s => V(s[0].x, y, 0);
const oct = (x, w, h, y, z, rake = 0, f = .48) => { const c = Math.min(w, h) * f; return [[w-c,h],[w,h-c],[w,-h+c],[w-c,-h],[-w+c,-h],[-w,-h+c],[-w,h-c],[-w+c,h]].map(([a,b]) => V(x + b * rake, y + b, z + a)); };
const block = (st, colour = GREY, len = .9) => skin(st, { closed: true, colour: () => colour, len });

both(s => { side('nose', s); skin(hull.slice(0, 4), { colour: paint, axis: ax(0) }); inside(hull.slice(0, 4), 7);
  box('frame', 14.3, -.14, .07, .5, .12, .12, .03);
  box('dark', 10.6, .28, 1.25, .5, .22, .3, .04, DARK);
  box('paint', 7.6, -1.28, .55, 2.6, .5, .5, .1, DARK);
  within(M4().makeTranslation(8.8, -1.32, .55), () => lathe('metal', [[.12,0],[.12,1],[.08,1.04],[.08,2.6],[.12,2.62],[.12,2.95],[.06,2.95],[.06,2.6]], 18));
});
both(s => { on('torso'); skin(hull.slice(3, 6), { colour: paint, axis: ax(0) });
  for (let i = 0; i < 9; i++) if (i !== 4) { const x = 5.2 - i * .42; box('frame', x, -.18, 2.2 + Math.min(.13, i * .022), .3, .19, .16, .03); box('window', x, -.18, 2.29 + Math.min(.13, i * .022), .2, .09, .02, .004); }
  box('dark', 3.6, .62, 2.12, .5, .22, .3, .04, DARK);
  pipe([V(1.8,1.5,1.38), V(-1,1.7,1.5), V(-2.0,1.72,1.5)], .07); pipe([V(1.4,1.46,1.52), V(-2.0,1.65,1.66)], .05, 'burnt');
  // collar and back rack, seen once the nose has gone
  box('metal', 6.3, .1, .95, .5, 1.5, .5, .1, MIDG); box('paint', 6.35, .0, 1.7, .45, 1.2, .6, .12, DARK); for (let i = 0; i < 5; i++) box('dark', 5.6 - i * 1.4, -1.6, .7, .9, .3, .8, .07, DARK);
});
ring(6.5, .1, 0, .62); ring(-2.25, 0, 0, 1.1, -1);
both(s => { side('pec', s); skin(spine.slice(0, 3), { colour: () => GREY, axis: ax(1), len: 1.0 }); inside(spine.slice(0, 3).map(r => [...r, V(r[0].x, 1.1, 0)]), 4); });
const can = [[9.5,.16,.74,.30,.66,.42,.5],[8.1,.40,1.30,.68,1.04,.90,.55],[6.7,.48,1.72,.84,1.36,1.08,.75],[5.4,.50,1.86,.88,1.48,1.12,.85],[4.3,.52,1.88,.88,1.5,1.1,.95]].map(([x,d,t,s,h,w,b]) => [V(x,t,0),V(x,t,d),V(x,h,s),V(x,b,w)]);
both(() => { on('canopy');
  for (let s = 0; s < 3; s++) for (let i = 0; i < 3; i++) { const q = [can[s][i], can[s+1][i], can[s+1][i+1], can[s][i+1]]; quad('glass', q, centre(q).sub(V(centre(q).x, .4, 0))); if (i) rod('frame', can[s][i], can[s+1][i], .045, 8); rod('frame', can[s+1][i], can[s+1][i+1], .055, 8); if (!s) rod('frame', can[0][i], can[0][i+1], .05, 8); if (i === 2) rod('frame', can[s][3], can[s+1][3], .08, 8); }
  skin(can.slice(3), { axis: ax(.4), caps: false, len: .8 });
  for (let i = 0; i < 4; i++) { const a = can[i], b = can[i + 1]; quad('dark', [V(a[3].x, a[3].y - .02, 0), V(b[3].x, b[3].y - .02, 0), b[3], a[3]], V(0, -1, 0), DARK); }
});
both(s => { side('thigh', s); skin(hull.slice(5), { colour: paint, axis: ax(0) }); inside(hull.slice(5), 7);
  skin(spine.slice(2), { colour: p => p.x < -5.2 ? DARK : GREY, axis: ax(1), len: 1.0 });
  nozzle(-8.9, .08, .86, .70); for (let i = 0; i < 3; i++) box(i % 2 ? 'dark' : 'paint', -3.2 - i * 1.6, -1.6, .55, 1.3, .3, .9, .09, i % 2 ? DARK : MIDG);
  if (s > 0) for (const [x, y, h] of [[-3.6,2.5,1.5],[-4.2,2.45,1.0]]) { rod('metal', V(x,y,.3), V(x-.15,y+h,.3), .022, 8); box('dark', x, y + .06, .3, .3, .16, .24, .03, DARK); }
});
const PZ = 4.25, PY = .1;
both(s => { side('shoulder', s);
  const pod = [oct(3.3,.98,.92,PY,PZ,.75), oct(1.6,1.22,1.2,PY,PZ,.2), oct(-1.6,1.32,1.34,PY,PZ)];
  skin(pod, { closed: true, caps: false, colour: p => p.x > 1.9 ? DARK : GREY });
  const a = pod[0], b = oct(3.36,.82,.76,PY,PZ,.75), c = oct(1.2,.74,.74,PY,PZ);
  for (let i = 0; i < 8; i++) { const j = (i+1)%8; quad('frame', [a[i],a[j],b[j],b[i]], V(1,0,0)); const q = [b[i],b[j],c[j],c[i]]; quad('inner', q, V(0,PY,PZ).sub(centre(q)).setX(0), DARK); tri('dark', pod[2][i], pod[2][j], V(-1.6,PY,PZ), V(-1,0,0), DARK); }
  within(M4().makeTranslation(1.3,PY,PZ), () => { lathe('inner', [[.9,0],[0,0]], 24, DARK); lathe('core', [[.5,.02],[.42,.02]], 24); lathe('metal', [[.24,0],[.2,.22],[.08,.42],[0,.46]], 24); for (let k = 0; k < 16; k++) within(M4().makeRotationX(k/16*6.28318).multiply(M4().makeRotationY(.6)), () => box('metal',.08,.46,0,.02,.5,.17,.006,MIDG)); });
  ring(-1.62, PY, PZ, .95, -1);
  side('shin', s);
  const leg = [oct(-1.6,1.32,1.34,PY,PZ), oct(-5.4,1.32,1.34,PY,PZ), oct(-7.6,1.16,1.16,PY,PZ), oct(-8.7,.98,.98,PY,PZ)];
  skin(leg, { closed: true, colour: p => p.x > -2.9 ? OCHRE : p.x < -7.4 ? DARK : GREY }); ring(-1.55, PY, PZ, .95);
  nozzle(-8.7, PY, PZ, .92);
  const foil = (x0,x1,t,y,z,up=V(0,1,0)) => { const L = x0-x1; return [[x0,.15],[x0-L*.14,1],[x1+L*.16,1],[x1,.2],[x1,-.2],[x1+L*.16,-1],[x0-L*.14,-1],[x0,-.15]].map(([x,k]) => V(x,y,z).addScaledVector(up,k*t)); };
  side('pylon', s); skin([foil(1.6,-6.6,.52,.1,1.9), foil(.6,-6.2,.44,.1,3.1)], { closed: true, colour: () => MIDG });
  const wn = V(0,1,.34).normalize(), w = [foil(-.4,-7.0,.34,.0,5.45,wn), foil(-2.4,-7.7,.24,-.62,7.3,wn), foil(-4.6,-8.5,.12,-1.35,9.5,wn)];
  const wc = p => p.z > 8.6 ? OCHRE : p.x < -6.7 ? DARK : GREY;
  side('wingA', s); skin(w.slice(0,2), { closed: true, colour: wc, len: 1 });
  side('wingB', s); skin(w.slice(1), { closed: true, colour: wc, len: 1 });
  side('fin', s); const fn = V(0,-.38,1).normalize();
  skin([foil(-3.9,-8.1,.22,1.35,4.55,fn), foil(-5.8,-8.9,.16,2.7,5.06,fn), foil(-7.4,-9.6,.08,4.0,5.55,fn)], { closed: true, colour: p => p.y > 3.2 ? OCHRE : p.x < -7.6 ? DARK : GREY, len: .9 });
  side('cannon', s);
  within(M4().makeTranslation(-5.6,-1.38,9.62), () => { box('paint',-.6,0,0,3.4,.42,.42,.1,DARK); box('paint',-.2,.05,0,1.2,.5,.5,.08,GREY); lathe('metal', [[.13,.9],[.13,2.1],[.09,2.15],[.09,3.5],[.14,3.52],[.14,3.95],[.08,3.97],[.07,3.5]], 20); for (let i = 0; i < 6; i++) lathe('metal', [[.13,1.15+i*.14],[.17,1.16+i*.14],[.17,1.22+i*.14],[.13,1.23+i*.14]], 20); lathe('core', [[.075,3.6],[0,3.6]], 14); });

  // ----- inner frame -----
  side('uparm', s);
  ball('metal', V(4.0,-.1,4.3), .85); block([oct(3.3,.55,.62,-.1,4.35), oct(1.0,.68,.74,-.1,4.4), oct(.5,.5,.6,-.1,4.42)], MIDG, .7);
  for (const y of [-.75,.55]) rod('metal', V(3.6,y,4.35), V(.1,y*.9,4.45), .11, 12);
  side('forearm', s);
  axisZ(-.1,-.1,4.45,.62,1.5);
  block([oct(-.5,.62,.7,-.1,4.5), oct(-1.3,.92,1.02,-.1,4.55), oct(-3.6,.86,.95,-.1,4.6), oct(-4.6,.56,.66,-.1,4.6)], GREY, .8);
  block([oct(-1.2,.6,.24,1.0,4.6), oct(-4.3,.42,.2,.92,4.6)], OCHRE, 1.4);
  axisZ(-4.85,-.1,4.6,.34,.9);
  side('hand', s);
  box('metal',-5.55,-.1,4.6,1.15,1.35,.5,.12,MIDG); box('paint',-5.5,-.1,4.92,.95,1.1,.16,.05,DARK);
  rod('metal', V(-5.3,.55,4.45), V(-5.95,.95,4.2), .17, 10); rod('metal', V(-5.95,.95,4.2), V(-6.5,.85,3.9), .14, 10); ball('dark', V(-5.95,.95,4.2), .19);
  for (let i = 0; i < 4; i++) { const y = -.6 + i * .34; side('fingA', s); ball('dark', V(-6.15,y,4.6), .17); box('metal',-6.6,y,4.6,.8,.27,.3,.05,MIDG); box('paint',-6.6,y,4.77,.55,.22,.07,.02,DARK);
    side('fingB', s); ball('dark', V(-7.05,y,4.6), .15); box('metal',-7.4,y,4.6,.7,.24,.26,.06,MIDG); }
  side('knee', s);
  axisZ(-11,0,2.35,.85,2.0); block([oct(-9.9,.62,.3,1.35,2.35), oct(-10.9,.95,.46,1.6,2.35), oct(-12.6,.6,.24,1.45,2.35)], OCHRE, 1.2);
  block([oct(-12.4,.7,.3,1.45,2.5), oct(-17.2,.52,.22,1.25,2.5)], DARK, 1.0);
  side('foot', s);
  axisZ(-18.35,0,2.5,.7,1.9);
  block([oct(-18.5,.85,.95,-.1,2.5), oct(-19.3,1.15,1.35,.1,2.5), oct(-20.2,1.25,1.6,.1,2.5)], MIDG, .9);
  for (const z of [1.85,3.15]) block([oct(-19.15,.5,.6,1.9,z), oct(-20.2,.58,1.7,2.4,z)], GREY, .9);
  box('paint',-19.8,-2.0,2.5,.75,1.4,1.0,.16,DARK);
  side('hip', s); ball('metal', V(-4.6,0,1.9), .95); block([oct(-3.0,.5,.35,1.35,1.75), oct(-6.2,.72,.3,1.75,1.95)], OCHRE, 1.1);
});
on('pelvis');
block([oct(-1.9,1.25,.95,0,0), oct(-3.2,1.55,1.15,0,0), oct(-4.6,1.35,1.0,0,0), oct(-5.6,.6,.7,0,0)], MIDG, .8);
block([oct(-2.9,.42,.24,1.25,0), oct(-6.0,.24,.16,1.35,0)], DARK, 1.2);
for (const z of [-.8,.8]) for (const y of [-.8,.8]) rod('metal', V(-1.4,y,z), V(-3.2,y,z*1.2), .13, 12);
// ----- head: narrow helm, one slit visor -----
on('neck'); for (let i = 0; i < 4; i++) within(M4().makeTranslation(6.55 + i * .24, .0, 0), () => lathe('metal', [[0,0],[.5,0],[.56,.05],[.56,.13],[.5,.18],[0,.18]], 24, MIDG));
both(() => rod('burnt', V(6.4,.5,.55), V(7.6,.3,.35), .07, 10));
on('head');
// a low wedge: swept crown, split visor that runs round to the temples, blade jaw
block([oct(7.3,.46,.55,.05,0,0,.4), oct(7.9,.74,.84,.02,0,0,.42), oct(8.7,.88,.98,-.12,0,0,.42), oct(9.2,.66,.86,-.42,0,0,.42)], DARK, .5);
skin([oct(8.80,.98,.62,.40,0,-.25,.42), oct(9.12,.86,.74,.10,0,-.2,.42), oct(9.42,.50,.72,-.42,0,0,.42)], { closed: true, colour: () => GREY, len: .5 });
skin([oct(9.2,.13,.9,-.1,0,.0,.3), oct(9.75,.08,.95,-.75,0,0,.3), oct(10.15,.03,.5,-1.6,0,0,.3)], { closed: true, colour: () => OCHRE, len: .6 });
box('inner', 8.45, .80, 0, .62, .42, 1.5, .08, DARK);
both(() => {
  within(M4().makeTranslation(8.40, 1.06, .05).multiply(M4().makeRotationX(.36)).multiply(M4().makeRotationY(-.26)), () => box('visor', 0, 0, .42, .17, .12, .80, .04));
  within(M4().makeTranslation(7.62, .66, .34).multiply(M4().makeRotationX(.5)).multiply(M4().makeRotationY(.28)), () => { box('paint', 0, .1, .05, 1.0, .5, .52, .12, GREY); box('dark', .1, .38, .1, .6, .05, .16, .02, DARK); });
  skin([oct(8.0,.14,.62,-.15,.95,0,.3), oct(8.9,.16,.72,-.55,1.05,0,.3), oct(9.5,.05,.5,-1.7,1.22,0,.3)], { closed: true, colour: p => p.y < -1.2 ? OCHRE : GREY, len: .6 });
  within(M4().makeTranslation(8.05,-.1,1.05), () => within(M4().makeRotationY(-Math.PI/2), () => lathe('metal', [[.30,-.1],[.30,.1],[.2,.16],[.2,.08],[0,.08]], 24, MIDG)));
});
box('paint', 7.32, .72, 0, .42, .42, .34, .1, OCHRE);

// ---------- where every part goes: [pivot, robot place, bone, turns, sideways arc, start, end] ----------
const q = (...r) => r.map(([x, y, z, a]) => [V(x, y, z).normalize(), a]);
const PI = Math.PI;
export const RIG = {
  torso:  { p: [0,0,0], b: 'torso' },
  nose:   { p: [6.4,-.3,1.0], to: [6.2,-3.1,2.5], b: 'torso', turn: q([0,0,1,-PI*.97],[0,1,0,.16]), via: [2.2,-2.2,2.6], t: [6.25,7.55] },
  pec:    { p: [0,1.6,.6], to: [1.5,2.05,2.1], sc: 1.28, b: 'torso', turn: q([0,1,0,-.17],[1,0,0,.25]), via: [0,1.6,.8], t: [6.75,7.35] },
  canopy: { p: [6.9,1.0,0], to: [3.3,2.25,0], sc: 1.12, b: 'torso', turn: q([0,0,1,.10]), via: [0,2.0,0], t: [7.0,7.65] },
  shoulder:{ p: [0,.1,4.25], to: [4.1,-.1,4.65], sc: 1.16, b: 'torso', turn: [], via: [0,0,1.6], t: [6.5,7.3] },
  wingA:  { p: [-3.7,-.3,6.3], to: [4.3,.0,6.55], b: 'torso', turn: q([1,0,0,PI*.44]), via: [0,-1,3.2], t: [6.55,7.6] },
  wingB:  { p: [-5.8,-1,8.4], to: [-2.2,-.2,5.75], b: 'elbow', turn: q([1,0,0,PI*.41]), via: [4,0,4.2], t: [6.6,7.7], t2: [8.75,9.45] },
  cannon: { p: [-5.6,-1.38,9.62], to: [-2.3,1.42,4.62], b: 'elbow', turn: q([0,0,1,-PI]), via: [3,1.5,4.4], t: [6.65,7.75], t2: [8.9,9.6] },
  fin:    { p: [-6,1.5,4.6], to: [5.4,-2.9,2.5], b: 'torso', basis: [[.68,-.1,-.73],[.72,-.15,.68]], via: [0,-2,3.4], t: [7.3,8.5] },
  shin:   { p: [-1.6,.1,4.25], to: [-10.9,0,2.5], b: 'knee', turn: [], via: [0,.6,1.6], t: [7.55,8.4] },
  thigh:  { p: [-2.2,0,0], to: [-4.7,0,.8], b: 'hip', turn: [], via: [0,0,.5], t: [7.5,8.2] },
  pylon:  { p: [-2,.1,2.5], to: [-6.2,-.1,2.95], b: 'hip', turn: [], via: [0,0,1.4], t: [7.65,8.3] },
  hip:    { p: [-4.6,0,1.9], from: [-3,0,1], b: 'hip', t: [7.8,8.3] },
  pelvis: { p: [-3,0,0], from: [0,0,0], b: 'pelvis', t: [7.45,7.95] },
  uparm:  { p: [4.0,-.1,4.3], from: [3.0,0,3.2], b: 'arm', t: [7.2,7.7] },
  forearm:{ p: [-.1,-.1,4.45], from: [2.8,0,4.3], b: 'elbow', t: [8.45,8.95] },
  hand:   { p: [-4.9,-.1,4.6], from: [-2.5,0,4.55], b: 'wrist', t: [8.95,9.3] },
  fingA:  { p: [-6.15,-.1,4.6], from: [-4.5,0,4.6], b: 'f1', t: [9.1,9.4] },
  fingB:  { p: [-7.05,-.1,4.6], from: [-5,0,4.6], b: 'f2', t: [9.2,9.5] },
  knee:   { p: [-11,0,2.35], from: [-9.5,0,2.3], b: 'knee', t: [8.1,8.55] },
  foot:   { p: [-18.35,0,2.5], from: [-16,0,2.5], sc: 1.1, b: 'ankle', t: [8.2,8.65] },
  neck:   { p: [6.6,0,0], from: [5,0,0], b: 'torso', t: [7.3,7.7] },
  head:   { p: [7.4,0,0], from: [4.6,0,0], sc: 1.3, b: 'head', t: [7.4,8.0] },
};
export const BONES = { pelvis: [[-4,0,0], null], torso: [[-2.6,0,0], 'pelvis'], head: [[7.3,0,0], 'torso'], arm: [[4.0,-.1,4.3], 'torso', 1], elbow: [[-.1,-.1,4.45], 'arm', 1], wrist: [[-4.85,-.1,4.6], 'elbow', 1], f1: [[-6.15,-.1,4.6], 'wrist', 1], f2: [[-7.05,-.1,4.6], 'f1', 1], hip: [[-4.6,0,1.9], 'pelvis', 1], knee: [[-11,0,2.35], 'hip', 1], ankle: [[-18.35,0,2.5], 'knee', 1] };
