import { T, V, rnd, rr, smooth, parts, plumes, surfaces, reseed } from './film_lib.js';
import { TBONES, FLY, shipParts } from './robot.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
const Q = new URLSearchParams(location.search), W = +(Q.get('w') || 1080), H = +(Q.get('h') || 1920);
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const M4 = () => new T.Matrix4(), PI = Math.PI;
const mech = x => { x = clamp(x); const e = x * x * x * (x * (6 * x - 15) + 10); return e + Math.sin(PI * clamp((x - .55) / .45)) * .035; };
const track = (t, ...k) => { for (let i = 0; i < k.length - 1; i++) if (t < k[i + 1][0]) return lerp(k[i][1], k[i + 1][1], smooth(k[i][0], k[i + 1][0], t)); return k.at(-1)[1]; };
const wob = (t, s) => Math.sin(t * 17.3 + s) * .5 + Math.sin(t * 31.7 + s * 2.1) * .3 + Math.sin(t * 53.9 + s * 3.7) * .2;
export const CUTS = [0, 2.2, 3.9, 5.3, 6.4, 7.6, 9.5, 11.7, 14.2], BANG = 4.35, LOCK = 7.28, HIT = 8.1, STOPT = 9.25, SLAM = 13.35;
const STOP = V(-640, 0, 0), VEL = 125;
const shotOf = t => { let i = 0; while (i < CUTS.length - 2 && t >= CUTS[i + 1]) i++; return i; };

// ---------- renderer + scene ----------
const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.toneMapping = T.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.append(renderer.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, W / H, .3, 2600);
const SUN = V(1, .17, -.16).normalize();
reseed(5);
// sky painted once: storm dusk with a low sun; it also lights the metal
const sky = (() => {
  const w = 1536, h = 768, N = 256, g = new Float32Array(N * N).map(() => rnd());
  const n = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), G = (i, j) => g[((j % N + N) % N) * N + (i % N + N) % N]; return lerp(lerp(G(X, Y), G(X + 1, Y), u), lerp(G(X, Y + 1), G(X + 1, Y + 1), u), v); };
  const f = (x, y) => { let s = 0, a = .5; for (let i = 0; i < 6; i++) { s += a * n(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .52; } return s; };
  const d = new Float32Array(w * h * 4), v = V(0, 0, 0);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const ph = (i + .5) / w * 2 * PI, y = ((j + .5) / h - .5) * PI; v.set(-Math.cos(ph) * Math.cos(y), Math.sin(y), Math.sin(ph) * Math.cos(y));
    // three's equirect convention: u = atan(z, x) / 2pi + .5
    v.set(Math.cos((i + .5) / w * 2 * PI - PI) * Math.cos(y), Math.sin(y), Math.sin((i + .5) / w * 2 * PI - PI) * Math.cos(y));
    const up = Math.max(0, v.y), s = Math.max(0, v.dot(SUN)), k = 1 / (up + .13), c = smooth(.44, .72, f(v.x * k * 1.5 + 40, v.z * k * 1.5 + 40)), c2 = f(v.x * k * 4 + 90, v.z * k * 4 + 20);
    const hz = Math.exp(-up * 5.5), glow = Math.pow(s, 6) * .9 + Math.pow(s, 60) * 2.2;
    let r = lerp(.018, .20, hz) + glow * .75 * (.35 + hz), gg = lerp(.034, .115, hz) + glow * .33 * (.35 + hz), b = lerp(.062, .10, hz) + glow * .10 * (.35 + hz);
    const lit = .35 + 1.7 * Math.pow(s, 3) * hz + .25 * c2; r = lerp(r, .06 * lit * 1.6 + glow * .5 * c2, c * .8); gg = lerp(gg, .062 * lit * 1.3 + glow * .19 * c2, c * .8); b = lerp(b, .078 * lit * 1.1 + glow * .06 * c2, c * .8);
    const disc = smooth(.99935, .9998, s) * 26; r += disc; gg += disc * .62; b += disc * .28;
    if (v.y < 0) { const q = smooth(0, -.12, v.y) || clamp(-v.y * 9); r = lerp(r, .035, q); gg = lerp(gg, .028, q); b = lerp(b, .028, q); }
    const o = (j * w + i) * 4; d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 1;
  }
  const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t;
})();
scene.background = sky;
{ const e = new T.Scene(); e.background = sky; const soft = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  soft(-26, 26, 14, 30, 10, 0xcfe2ff, 3.2); soft(-30, 6, -26, 8, 34, 0x9cc4ff, 2.6); soft(4, 34, -6, 34, 8, 0xe8f0ff, 2.4); soft(30, 7, 22, 7, 30, 0xffa35c, 7); soft(30, 6, -26, 10, 26, 0xff8a40, 7);
  const p = new T.PMREMGenerator(renderer); scene.environment = p.fromScene(e, .01).texture; scene.environmentIntensity = 1.25; }
scene.fog = new T.FogExp2(new T.Color(.135, .088, .078), .0021);
const light = (c, k, size, S) => { const l = new T.DirectionalLight(c, k); l.castShadow = true; l.shadow.mapSize.setScalar(S); Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 420 }); l.shadow.bias = -.0005; l.shadow.normalBias = .04; scene.add(l, l.target); return l; };
const key = light(0xd6e6ff, 2.5, 24, 2048), sun = light(0xff8f45, 7.5, 24, 2048);
const KEYD = V(-.62, .62, .48).normalize();

// ---------- materials ----------
const tx = surfaces(1024), nv = v => new T.Vector2(v, v), std = o => new T.MeshStandardMaterial({ vertexColors: true, ...o }), lamp = (c, k) => { const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), fog: false }); m.userData.base = m.color.clone(); return m; };
const mats = {
  paint: std({ map: tx.a, normalMap: tx.n, normalScale: nv(.8), roughnessMap: tx.r, metalnessMap: tx.r, metalness: 1, roughness: .95 }),
  dark: std({ map: tx.a, normalMap: tx.n, normalScale: nv(.6), roughnessMap: tx.r2, roughness: 1.3, metalness: .45 }),
  metal: std({ color: 0xa4a9af, normalMap: tx.n, normalScale: nv(.25), roughnessMap: tx.r2, roughness: .95, metalness: 1 }),
  burnt: std({ color: 0x5a534e, map: tx.a, roughnessMap: tx.r2, roughness: 1.1, metalness: 1 }), inner: std({ map: tx.a, roughness: 1, metalness: 0, envMapIntensity: .12 }),
  frame: std({ color: 0x23272b, roughnessMap: tx.r2, roughness: 1.1, metalness: .9 }),
  glass: new T.MeshPhysicalMaterial({ color: 0x04080c, roughness: .38, clearcoat: 0, specularIntensity: .35, envMapIntensity: 1.3 }),
  glow: lamp(0x8cc8ff, 4.2), window: lamp(0xffd9a0, 2.4), core: lamp(0x37b6ff, 5), visor: lamp(0x46c8ff, 9)
};
const boxUV = (p, n) => { const uv = new Float32Array(p.length / 3 * 2); let a = 0; for (let i = 0; i < p.length; i += 9) { const twin = i && p[i] === p[i-9] && p[i+1] === p[i-8] && p[i+2] === p[i-7] && n[i]*n[i-9] + n[i+1]*n[i-8] + n[i+2]*n[i-7] > .95; if (!twin) { const x = Math.abs(n[i]), y = Math.abs(n[i+1]), z = Math.abs(n[i+2]); a = y >= x && y >= z ? 1 : z >= x ? 2 : 0; } for (let j = 0; j < 3; j++) { const o = i + j * 3, u = (i / 3 + j) * 2; uv[u] = (a === 2 ? p[o] : p[o+2]) / 4; uv[u+1] = (a === 1 ? p[o] : p[o+1]) / 4; } } return uv; };


// ---------- bones of the heavy robot ----------
const rig = new T.Group(); rig.matrixAutoUpdate = false; const bones = {};
for (const [n, [p, par, two]] of Object.entries(TBONES)) for (const s of two ? [1, -1] : [1]) { const o = new T.Object3D(), k = n + (two ? (s > 0 ? 'P' : 'M') : ''), pk = par && (bones[par] ? par : par + (s > 0 ? 'P' : 'M')); o.rest = V(p[0], p[1], p[2] * s); o.position.copy(o.rest); if (pk) { o.position.sub(bones[pk].rest); bones[pk].add(o); } else rig.add(o); bones[k] = o; }
const carrier = new T.Group(); carrier.matrixAutoUpdate = false; scene.add(carrier); let tris = 0;
const mesh = (by, piv, g) => { for (const [k, { p, n, c }] of Object.entries(by)) { if (!mats[k]) throw Error('mat ' + k); const geo = new T.BufferGeometry(), q = new Float32Array(p), uv = boxUV(p, n); for (let i = 0; i < q.length; i += 3) { q[i] -= piv.x; q[i+1] -= piv.y; q[i+2] -= piv.z; } geo.setAttribute('position', new T.BufferAttribute(q, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); const m = new T.Mesh(geo, mats[k]); m.castShadow = m.receiveShadow = !mats[k].isMeshBasicMaterial; m.frustumCulled = false; g.add(m); tris += p.length / 9; } };
const middle = by => { const b = new T.Box3(), v = V(0, 0, 0); for (const { p } of Object.values(by)) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i], p[i+1], p[i+2])); return b.getCenter(V(0, 0, 0)); };
const SHIPM = M4().makeBasis(V(-1, 0, 0), V(0, 1, 0), V(0, 0, -1)).setPosition(1.5, 15, 0), CORE = V(0, 15.5, 0), split = m => { const p = V(0, 0, 0), q = new T.Quaternion(), s = V(0, 0, 0); m.decompose(p, q, s); return { p, q, s: s.x }; };

// ---------- acting: joint = [fore-aft, sideways] ----------
const STAND = { torso: [.14, 0], head: [-.06, 0], armP: [-.08, .20], armM: [-.08, .20], elbowP: [-.45, -.10], elbowM: [-.45, -.10], f1P: [0, -1.25], f1M: [0, -1.25], f2P: [0, -1.45], f2M: [0, -1.45], hipP: [-.22, .20], hipM: [-.02, .24], kneeP: [.34, 0], kneeM: [.26, 0] };
const DASH = { ...STAND, torso: [.10, 0], head: [-.42, 0], armP: [.42, .42], armM: [.30, .46], elbowP: [-.75, 0], elbowM: [-.9, 0], hipP: [-.45, .12], hipM: [.28, .12], kneeP: [.95, 0], kneeM: [.55, 0] };
const DROP = { ...STAND, torso: [.0, 0], head: [-.1, 0], armP: [-.4, .8], armM: [.1, .9], elbowP: [-.7, 0], elbowM: [-.7, 0], hipP: [-.75, .22], hipM: [-.30, .22], kneeP: [.85, 0], kneeM: [.75, 0] };
const SKID = { ...STAND, torso: [.62, 0], head: [-.42, 0], armP: [-.72, .30], armM: [.55, .85], elbowP: [-.35, 0], elbowM: [-.45, 0], hipP: [-1.42, .34], hipM: [-.20, .34], kneeP: [1.50, 0], kneeM: [1.45, 0] };
const KNEEL = { ...SKID, torso: [.86, 0], head: [-.55, 0], armP: [-.98, .10], elbowP: [-.10, 0], armM: [.62, .55], hipP: [-1.50, .28], kneeP: [1.68, 0], hipM: [-.14, .24], kneeM: [1.72, 0] };
const RAISE = { ...STAND, torso: [-.16, 0], head: [.02, 0], armP: [-2.72, .10], armM: [-2.72, .10], elbowP: [-.62, 0], elbowM: [-.62, 0], hipP: [-.30, .24], hipM: [-.12, .26], kneeP: [.45, 0], kneeM: [.40, 0] };
const SMASH = { ...STAND, torso: [.98, 0], head: [-.62, 0], armP: [-1.20, -.10], armM: [-1.20, -.10], elbowP: [-.22, 0], elbowM: [-.22, 0], hipP: [-1.18, .30], hipM: [-1.05, .32], kneeP: [1.52, 0], kneeM: [1.44, 0] };
const POSES = [[7.45, DASH], [7.95, DROP], [8.09, DROP], [8.24, SKID], [9.0, SKID], [9.35, KNEEL], [10.15, KNEEL], [11.35, STAND], [12.1, STAND], [12.85, RAISE], [13.03, RAISE], [13.35, SMASH], [30, SMASH]];
const poseAt = t => { let i = 0; if (t <= POSES[0][0]) return DASH; while (i < POSES.length - 2 && t >= POSES[i + 1][0]) i++; const [a, A] = POSES[i], [b, B] = POSES[i + 1], u = clamp((t - a) / (b - a)), k = i === 10 ? u * u : smooth(0, 1, u), o = {}; for (const j in STAND) o[j] = [lerp(A[j][0], B[j][0], k), lerp(A[j][1], B[j][1], k)]; return o; };
function setBones(t) {
  const p = poseAt(t), br = t > 9.4 ? Math.sin(t * 2.6) * .016 : Math.sin(t * 9) * .02, lean = track(t, [6.2, .62], [7.4, .50], [7.95, .12], [8.2, 0]);
  const set = (b, z, y) => bones[b].quaternion.setFromEuler(new T.Euler(0, y, z, 'YZX')); set('torso', p.torso[0] + br, 0); set('head', p.head[0] - br, 0); if (t > 11.3 && t < 12.4) bones.head.quaternion.multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), track(t, [11.3, 0], [11.55, .28], [11.9, -.22], [12.2, 0])));
  for (const c of 'PM') { const s = c === 'P' ? 1 : -1; for (const j of ['arm', 'elbow', 'hip', 'knee', 'f1', 'f2']) set(j + c, p[j + c][0], s * p[j + c][1]); const flat = -(p['hip' + c][0] + p['knee' + c][0]); set('ankle' + c, t < 7.9 ? .5 : c === 'M' ? lerp(flat, .95, smooth(1.3, 1.65, p.kneeM[0])) : flat, -s * p['hip' + c][1]); }
  rig.matrix.makeBasis(V(0, 1, 0), V(-1, 0, 0), V(0, 0, 1)).premultiply(M4().makeRotationZ(lean)).setPosition(0, 15.4, 0); rig.updateMatrixWorld(true);
}
const soleY = () => Math.min(...['ankleP', 'ankleM'].flatMap((n, i) => (i && bones.kneeM.quaternion.z > .62 ? [] : [[-15.86, 5.2], [-15.86, -3.4]]).map(([x, y]) => V(x, y, i ? -3.3 : 3.3).sub(bones[n].rest).applyMatrix4(bones[n].matrixWorld).y)));

// ---------- pieces: ship seat -> open cloud -> robot seat ----------
reseed(7); const pieces = [];
for (const q of FLY) { const by = shipParts[q.part], c = middle(by), g = new T.Group(); mesh(by, c, g); carrier.add(g); const b = bones[q.bone]; pieces.push({ g, c, part: q.part, b, bn: q.bone, loc: M4().makeTranslation(b.rest.clone().negate()).multiply(q.m).multiply(M4().makeTranslation(c)), ship: split(SHIPM.clone().multiply(M4().makeTranslation(c))), hull: 1 }); }
setBones(6.2);
for (const [n, by] of Object.entries(parts)) { const bn = n.split('#')[0], b = bones[bn], c = middle(by), g = new T.Group(); mesh(by, c, g); carrier.add(g); const loc = M4().makeTranslation(b.rest.clone().negate()).multiply(M4().makeTranslation(c)), bot = split(b.matrixWorld.clone().multiply(loc)); pieces.push({ g, c, b, bn, loc, bone: !n.includes('#'), ship: { p: V(-(bot.p.y - 14) * .36 + 1, 15 + rr(-.4, .4), bot.p.z * .10), q: bot.q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), PI / 2)), s: .2 } }); }
// the beat: each blow locks one region of the body
const BEAT = e => { const x = e.c.x, n = e.bn, P = n.endsWith('P'); if (e.part) { if (/^wing|^cannon/.test(e.part)) return 6.98; if (/^shin/.test(e.part)) return 6.86; if (/^shoulder/.test(e.part)) return P ? 6.62 : 6.76; if (/^nose/.test(e.part)) return P ? 6.42 : 6.56; if (/^canopy/.test(e.part)) return 6.90; if (/^fin/.test(e.part)) return 5.72; if (/^thigh|^pylon/.test(e.part)) return 5.92; return 6.0; }
  if (/^ankle/.test(n)) return P ? 5.42 : 5.50; if (/^knee/.test(n)) return P ? 5.54 : 5.62; if (/^hip/.test(n)) return 5.80; if (n === 'pelvis') return 5.92; if (n === 'torso') return x < 1.2 ? 6.02 : 6.20; if (/^(wrist|f1|f2)/.test(n)) return P ? 6.36 : 6.50; if (/^elbow/.test(n)) return P ? 6.38 : 6.52; if (/^arm/.test(n)) return P ? 6.56 : 6.70; return 7.14; };
for (const e of pieces) {
  const bot = split(e.b.matrixWorld.clone().multiply(e.loc)), o = bot.p.clone().sub(CORE), far = o.length(), d = o.clone().normalize(); e.bs = bot.s;
  e.off = d.multiplyScalar(e.bone ? .6 + far * .05 : 1.6 + far * .13 + rr(0, .9)).add(V(e.bone ? .6 : rr(.4, 5.5), rr(-.4, .6), 0)); // the slipstream drags loose parts behind
  const u = e.ship.p.clone().sub(V(1.5, 15, 0)); u.x *= .42; u.y *= 2.2; const n = u.length() > .1 ? u.normalize() : V(1, 0, 0); e.exS = e.ship.p.clone().addScaledVector(n, e.hull ? rr(2.0, 3.2) : 0).add(V(e.hull ? rr(0, 1.6) : 0, 0, 0));
  e.spin = new T.Quaternion().setFromAxisAngle(V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), e.bone ? .1 : rr(.25, .7)); e.lock = BEAT(e) + (e.bone ? -.14 : rr(-.03, .06)); e.dur = .24; e.ph = rnd() * 6;
}
const flameMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 } },
  vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: 'uniform float t,k;varying float h;varying vec3 n,v;void main(){float q=clamp(h,0.,1.);float f=pow(min(1.,abs(dot(normalize(n+1e-5),normalize(v)))+1e-4),2.);float d=.75+.25*sin(q*46.-t*90.);float a=f*pow(1.0001-q,1.7)*d*k;gl_FragColor=vec4(mix(vec3(.10,.32,1.),vec3(.8,.93,1.),pow(1.0001-q,3.))*a*3.4,1.);}' });
const flames = plumes.map(([nm, x, y, z, r]) => { const e = pieces.find(q => q.part === nm); if (!e) return null; const s = nm.endsWith('M') ? -1 : 1, mat = flameMat(), grp = new T.Group(); grp.position.set(x - e.c.x, y - e.c.y, z * s - e.c.z); for (const [w, l] of [[.78, 9], [.42, 6]]) { const g = new T.CylinderGeometry(r * w * .3, r * w, r * l, 28, 10, true); g.rotateZ(PI / 2); g.translate(-r * l / 2, 0, 0); const m = new T.Mesh(g, mat); m.frustumCulled = false; grp.add(m); } e.g.add(grp); return { grp, mat, main: r < .8 }; }).filter(Boolean);
const tether = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(pieces.length * 6), 3)), new T.LineBasicMaterial({ color: new T.Color(.6, 1.8, 3.8), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); tether.frustumCulled = false; carrier.add(tether);
const orb = new T.Mesh(new T.SphereGeometry(1, 32, 16), new T.MeshBasicMaterial({ color: new T.Color(3, 7, 12), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); carrier.add(orb);
function setPieces(t) {
  setBones(t); const out = 1 - Math.pow(1 - clamp((t - BANG) / .30), 4), drift = smooth(BANG + .22, 5.45, t), grow = smooth(BANG + .22, 5.25, t), L = tether.geometry.attributes.position.array; CORE.set(0, 15.5, 0);
  pieces.forEach((e, i) => {
    const k = clamp((t - (e.lock - e.dur)) / e.dur), snap = k * k * k, u = t - e.lock, bot = split(e.b.matrixWorld.clone().multiply(e.loc));
    const cloud = bot.p.clone().add(e.off).add(V(Math.sin(t * 7 + e.ph) * .22, Math.sin(t * 9 + e.ph * 2) * .22, Math.cos(t * 8 + e.ph) * .22)), p = e.ship.p.clone().lerp(e.exS, out).lerp(cloud, drift).lerp(bot.p, snap); if (u > 0 && u < .5) p.addScaledVector(e.off, Math.exp(-u * 18) * .07);
    const q = e.ship.q.clone().slerp(bot.q, smooth(.05, 1, drift)); q.multiply(new T.Quaternion().slerp(e.spin, out * (1 - snap) * (1 + .3 * Math.sin(t * 6 + e.ph)))); e.g.position.copy(p); e.g.quaternion.copy(q); e.g.scale.setScalar(e.hull ? lerp(e.ship.s, bot.s, drift) : lerp(e.ship.s, bot.s, grow)); e.g.visible = e.hull || t > BANG;
    const on = out * (1 - snap); L.set(on > .02 ? [CORE.x, CORE.y, CORE.z, p.x, p.y, p.z] : [0, -99, 0, 0, -99, 0], i * 6);
  });
  tether.geometry.attributes.position.needsUpdate = true;
}

// ---------- the path ----------
const landX = STOP.x + VEL * (STOPT - HIT) * .36;
function carrierAt(t, shot) {
  let x, y, z = 0, bank = 0, pitch = 0, yaw = 0;
  if (shot === 0) { x = -500 + (t - 1.62) * 190; const m = M4().makeTranslation(x, 13 + (t - 1.62) ** 2 * 5, 3 + Math.sin(t * 1.4) * 3).multiply(M4().makeRotationY(PI)).multiply(M4().makeRotationX(-.32 * Math.sin(t * 2.4 + 2.2))); return m.multiply(M4().makeTranslation(-1.5, -15, 0)); }
  if (t < HIT) x = landX + VEL * (HIT - t); else { const k = clamp((t - HIT) / (STOPT - HIT)); x = STOP.x + (landX - STOP.x) * Math.pow(1 - k, 2.78); }
  y = track(t, [2.2, -1], [3.6, 0], [4.3, -2], [5.4, 7], [6.8, 5.5], [7.55, 9]); bank = track(t, [2.2, .34], [3.1, -.26], [3.9, .14], [4.35, 0], [5.2, .16], [6.3, -.12], [7.4, 0]);
  if (t > 7.55) { const k = clamp((t - 7.55) / (HIT - 7.55)); setBones(HIT); const g1 = -soleY(); setBones(t); y = t < HIT ? lerp(9, g1, k * k) + Math.sin(PI * k) * 4 : -soleY(); }
  if (t > 9.4) yaw = -.10;
  return M4().makeTranslation(x, y, z).multiply(M4().makeTranslation(0, 15, 0)).multiply(M4().makeRotationY(yaw)).multiply(M4().makeRotationX(bank)).multiply(M4().makeTranslation(0, -15, 0));
}
const midAt = (t, shot) => V(0, 15, 0).applyMatrix4(carrierAt(t, shot));
function camAt(t, shot) {
  const C = midAt(t, shot), u = (t - CUTS[shot]) / (CUTS[shot + 1] - CUTS[shot]); let p, l, f = 46, roll = 0, sh = 0; const beat = Math.max(0, ...[5.5, 5.62, 5.86, 6.1, 6.4, 6.54, 6.66, 6.8, 6.95, LOCK].map(b => t > b ? Math.exp(-(t - b) * 16) : 0));
  if (shot === 0) { p = V(-500, 2.4, -1.5); l = V(1.5, 15, 0).applyMatrix4(carrierAt(t - .035, 0)); f = lerp(26, 62, smooth(.9, 1.6, t)); sh = 1.1 * Math.exp(-(((t - 1.66) / .28) ** 2)); }
  else if (shot === 1) { p = C.clone().add(V(track(t, [2.2, -27], [3.9, -15]), track(t, [2.2, 1.6], [3.9, 5]), track(t, [2.2, 10], [3.9, 15]))); l = C.clone().add(V(track(t, [2.2, -2], [3.9, -4]), .3, 0)); f = track(t, [2.2, 52], [3.9, 38]); roll = track(t, [2.2, -.15], [3.9, .10]); sh = .12; }
  else if (shot === 2) { p = C.clone().add(V(lerp(-46, -42, u), lerp(-7, 3, u), lerp(17, 4, u))); l = C.clone().add(V(0, lerp(0, .5, u), 0)); f = 50; roll = lerp(.08, -.05, u); sh = .14 + (t > BANG ? 1.8 * Math.exp(-(t - BANG) * 6) : 0); }
  else if (shot === 3) { p = C.clone().add(V(lerp(-24, -31, u), lerp(-13, -9, u), lerp(33, 25, u))); l = C.clone().add(V(0, lerp(-3, -1, u), 0)).add(V(lerp(2.5, 0, u), 0, 0)); f = 60; roll = lerp(-.10, .02, u); sh = .14 + beat * .9; }
  else if (shot === 4) { const z = smooth(.45, 1, u); p = C.clone().add(V(lerp(-43, -25, z), lerp(-9, 1.5, z), lerp(-15, -7, z))); l = C.clone().add(V(-2.5, lerp(-1, 5.5, z), 0)); f = 50; roll = lerp(.10, -.04, u); sh = .14 + beat * 1.0; }
  else if (shot === 5) { p = STOP.clone().add(V(-45, 3.0, -12)); l = V(C.x, lerp(C.y, 11, smooth(8.0, 9.2, t)), 0); f = lerp(38, 50, smooth(7.8, 9.0, t)); roll = .03; sh = t > HIT ? 2.4 * Math.exp(-(t - HIT) * 3) + .5 * smooth(HIT, 8.3, t) * (1 - smooth(8.7, 9.3, t)) : .06; }
  else if (shot === 6) { p = STOP.clone().add(V(lerp(-34, -30, u), 2.6, lerp(13, 8.5, u))); l = STOP.clone().add(V(0, lerp(9.5, 15.2, smooth(10.1, 11.2, t)), 0)); f = 52; sh = .05; }
  else { const z = smooth(11.7, 13.0, t); p = STOP.clone().add(V(lerp(-42, -47, z), lerp(5, 3.2, z), lerp(-12, -8, z))); l = STOP.clone().add(V(0, track(t, [11.7, 14], [12.9, 17.5], [13.15, 17.5], [13.45, 10.5]), 0)); f = 52; roll = lerp(-.05, .02, z); sh = t > SLAM ? 3.4 * Math.exp(-(t - SLAM) * 2.6) : .04; }
  p.add(V(wob(t, 1), wob(t, 4), wob(t, 7)).multiplyScalar(sh * .35)); roll += wob(t, 9) * sh * .012; p.y = Math.max(p.y, 1.1); return { m: M4().lookAt(p, l, V(0, 1, 0)).multiply(M4().makeRotationZ(roll)).setPosition(p), f };
}
// ---------- ground ----------
let ROCK;
reseed(23);
const hill = (x, z) => { const d = Math.hypot(x, z), a = Math.sin(x * .021 + 1) * Math.cos(z * .027) * 2.2 + Math.sin(x * .083 + z * .05) * .5 + Math.sin(x * .19 - z * .23) * .16; return a * smooth(35, 130, Math.min(d, Math.abs(z) + 60)) * smooth(4, 60, Math.abs(z) + (d < 60 ? 0 : 4)); };
{ const S = 1024, d = surfaces(512); const g = new T.PlaneGeometry(1700, 1700, 340, 340); g.rotateX(-PI / 2); g.translate(-350, 0, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#7d7168'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const r = rr(1, 9) ** 1.25, v = rr(-26, 22) | 0; x.fillStyle = `rgba(${115 + v},${103 + v},${95 + v},.5)`; const X = rnd() * S, Y = rnd() * S; for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) if (X + a > -40 && X + a < S + 40 && Y + b > -40 && Y + b < S + 40) { x.beginPath(); x.ellipse(X + a, Y + b, r * 1.4, r, 0, 0, 7); x.fill(); } }
  x.strokeStyle = 'rgba(30,24,22,.65)'; for (let i = 0; i < 60; i++) { let X = rr(60, S - 60), Y = rr(60, S - 60), a = rnd() * 7; x.lineWidth = rr(1, 3.2); x.beginPath(); x.moveTo(X, Y); for (let j = 0; j < 16; j++) { a += rr(-.7, .7); X = clamp(X + Math.cos(a) * 14, 4, S - 4); Y = clamp(Y + Math.sin(a) * 14, 4, S - 4); x.lineTo(X, Y); } x.stroke(); }
  const I = x.getImageData(0, 0, S, S).data, N = new ImageData(S, S), h = (a, b) => I[(((b + S) % S) * S + (a + S) % S) * 4] / 255; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = (h(i - 1, j) - h(i + 1, j)) * 5, dy = (h(i, j - 1) - h(i, j + 1)) * 5, l = Math.hypot(dx, dy, 1), o = (j * S + i) * 4; N.data[o] = 127 + 127 * dx / l; N.data[o + 1] = 127 - 127 * dy / l; N.data[o + 2] = 127 + 127 / l; N.data[o + 3] = 255; }
  const nc = document.createElement('canvas'); nc.width = nc.height = S; nc.getContext('2d').putImageData(N, 0, 0);
  const tex = (cv, s) => { const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1700 / 34, 1700 / 34); t.anisotropy = 8; if (s) t.colorSpace = T.SRGBColorSpace; return t; };
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex(c, 1), normalMap: tex(nc), normalScale: nv(1.1), roughness: .93, color: 0x8f8079, envMapIntensity: .6 })); m.receiveShadow = true; scene.add(m);
  // rocks and far spires
  const rock = new T.IcosahedronGeometry(1, 4), q = rock.attributes.position; for (let i = 0; i < q.count; i++) { const v = V(q.getX(i), q.getY(i), q.getZ(i)); v.multiplyScalar(.75 + .3 * Math.sin(v.x * 4.1 + 1) * Math.sin(v.y * 3.7) + .14 * Math.sin(v.z * 8.3 + v.x * 3) + .07 * Math.sin(v.x * 17 + v.y * 13) * Math.sin(v.z * 15)); q.setXYZ(i, v.x, v.y, v.z); } const rk = rock; ROCK = rk; rk.computeVertexNormals();
  const rm = new T.MeshStandardMaterial({ map: tex(c, 1), normalMap: tex(nc), roughness: .95, color: 0x6b5f59, envMapIntensity: .5 }); rm.map.repeat.set(2, 2); rm.normalMap.repeat.set(2, 2);
  const inst = (n, f) => { const o = new T.InstancedMesh(rk, rm, n), d = new T.Object3D(); for (let i = 0; i < n; i++) { f(d, i); d.updateMatrix(); o.setMatrixAt(i, d.matrix); } o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o; };
  inst(1000, d => { let x, z; do { x = rr(-1100, 420); z = rr(-1, 1) ** 3 * 380; } while (Math.hypot(x, z) < 26 || (x > -725 && x < -520 && Math.abs(z) < 24) || Math.hypot(x + 640, z) < 40 || (Math.abs(z) < 7 && x > -640) || Math.hypot(x + 500, z + 1.5) < 17 || Math.abs(z) < 3 && x < -60); const s = rr(.3, 1) ** 2.4 * 3.2; d.position.set(x, hill(x, z) + s * .15, z); d.scale.set(s * rr(.8, 1.5), s * rr(.5, .9), s * rr(.8, 1.4)); d.rotation.set(rnd(), rnd() * 6, rnd()); });
  inst(70, d => { const x = rr(-1100, 780), sg = rnd() < .5 ? -1 : 1, z = sg * rr(150, 420), h = rr(24, 105); d.position.set(x, h * .3, z); d.scale.set(rr(16, 46), h, rr(16, 40)); d.rotation.set(0, rnd() * 6, rr(-.08, .08)); });
}

// ---------- particles: closed-form motion, so any frame can be drawn alone ----------
const puffTex = (() => { const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); for (let i = 0; i < 90; i++) { const a = rnd() * 7, d = rnd() ** .7 * 36, r = rr(8, 24), X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); } return new T.CanvasTexture(c); })();
function system(max, frag, blending, stretch) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3)); g.setIndex([0,1,2,0,2,3]);
  const A = new Float32Array(max * 4), B = new Float32Array(max * 4), C = new Float32Array(max * 4), at = a => new T.InstancedBufferAttribute(a, 4); const aa = at(A), ab = at(B), ac = at(C); g.setAttribute('A', aa); g.setAttribute('B', ab); g.setAttribute('C', ac);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { map: { value: puffTex }, sunV: { value: V(0, 0, 0) } },
    vertexShader: 'attribute vec4 A,B,C;varying vec2 q;varying vec4 c;varying float rot;void main(){q=position.xy;c=C;rot=B.w;vec4 p=modelViewMatrix*vec4(A.xyz,1.);' + (stretch ? 'vec4 e=modelViewMatrix*vec4(A.xyz+B.xyz,1.);vec2 d=e.xy-p.xy;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);p.xy+=d*(position.x*(l*.5+A.w))+vec2(-d.y,d.x)*position.y*A.w;' : 'float s=sin(B.w),k=cos(B.w);p.xy+=mat2(k,s,-s,k)*position.xy*A.w;') + 'gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform sampler2D map;uniform vec3 sunV;varying vec2 q;varying vec4 c;varying float rot;void main(){' + frag + '}' });
  const o = new T.Mesh(g, m); o.frustumCulled = false; scene.add(o); const list = [];
  return { o, m, list, add: e => list.push(e), draw(t, shot) { let n = 0; for (const e of list) { const u = t - e.t; if (u < 0 || u > e.life || (e.shot !== undefined && e.shot !== shot) || n >= max) continue; const w = u / e.life, d = e.drag || 1e-3, k = (1 - Math.exp(-d * u)) / d, vx = Math.exp(-d * u);
      let y = e.p.y + e.v.y * k - .5 * (e.g || 0) * u * u; if (e.floor !== undefined && y < e.floor) y = e.floor;
      const i = n++ * 4, size = lerp(e.s0, e.s1, 1 - (1 - w) ** 2.2), al = e.a * Math.min(1, u / (e.in || .05)) * (1 - w) ** (e.pw || 1.4);
      A[i] = e.p.x + e.v.x * k + (e.wind || 0) * u; A[i+1] = y; A[i+2] = e.p.z + e.v.z * k; A[i+3] = size; B[i] = e.v.x * vx * .03; B[i+1] = (e.v.y * vx - (e.g || 0) * u) * .03; B[i+2] = e.v.z * vx * .03; B[i+3] = stretch ? 0 : e.r + u * e.rv; C[i] = e.c[0]; C[i+1] = e.c[1]; C[i+2] = e.c[2]; C[i+3] = al; }
    g.instanceCount = n; aa.needsUpdate = ab.needsUpdate = ac.needsUpdate = true; } };
}
const dust = system(1500, 'float a=texture2D(map,q*.5+.5).a;a*=smoothstep(1.,.55,length(q));if(a*c.a<.004)discard;float s=sin(rot),k=cos(rot);vec2 d=mat2(k,s,-s,k)*q;float l=.45+.75*clamp(dot(normalize(sunV.xy+1e-4),d)*.7+.35,0.,1.)*(1.2-a*.6);gl_FragColor=vec4(c.rgb*l,a*c.a);', T.NormalBlending);
const spark = system(2600, 'float a=smoothstep(1.,0.,abs(q.y))*smoothstep(1.,.2,abs(q.x));gl_FragColor=vec4(c.rgb*a*c.a,1.);', T.AdditiveBlending, 1);
const flare = system(90, 'float r=length(q);float a=exp(-r*r*7.)*.55+exp(-r*r*70.)*1.6+exp(-abs(q.y)*70.)*exp(-abs(q.x)*4.5)*.8;a*=smoothstep(1.,.6,r);gl_FragColor=vec4(c.rgb*a*c.a,1.);', T.AdditiveBlending);
const dir = (up = 0) => { const a = rnd() * 2 * PI, y = rr(-1, 1), k = Math.sqrt(1 - y * y); return V(Math.cos(a) * k, Math.abs(y) * up + y * (1 - up), Math.sin(a) * k); };
const puff = (t, p, v, o) => dust.add({ t, p: p.clone(), v, life: 2, drag: 2, s0: 1, s1: 5, a: .3, c: t >= 8.05 ? [.66, .44, .31] : [.36, .26, .21], r: rnd() * 6, rv: rr(-.4, .4), ...o });
const zap = (t, p, v, o) => spark.add({ t, p: p.clone(), v, life: rr(.25, .8), drag: 1.4, g: 22, s0: .05, s1: .015, a: 1, c: [9, 3.6, 1.0], pw: .7, in: .001, ...o });
reseed(99);
// flyby: the ground answers after the ship has passed
for (let i = 0; i < 170; i++) { const t = rr(.55, 2.3), x = -500 + (t - 1.62) * 190 - 8; puff(t + .05, V(x + rr(-9, 9), rr(.2, 1.5), rr(-12, 14)), V(rr(10, 44), rr(1, 9), rr(-13, 13)), { life: rr(1.2, 2.2), s0: rr(1.5, 3), s1: rr(6, 13), a: rr(.10, .30), shot: 0, wind: 5 }); }
for (let i = 0; i < 120; i++) { const t = rr(1.5, 2.1); zap(t, V(-500 + rr(-10, 26), rr(.2, 2), rr(-9, 9)), V(rr(20, 90), rr(4, 26), rr(-14, 14)), { shot: 0, s0: .05, c: [.5, .38, .3], life: rr(.4, 1) }); }

// slipstream: dust torn off the desert under the machine, sparks and steam on every blow
for (let i = 0; i < 420; i++) { const t = rr(2.0, HIT), x = landX + VEL * (HIT - t) + rr(4, 26); puff(t, V(x, rr(.2, 1.6), rr(-13, 13)), V(rr(-34, -6), rr(1, 8), rr(-14, 14)), { life: rr(.8, 1.7), s0: rr(1.2, 2.6), s1: rr(5, 11), a: rr(.08, .24) }); }
for (let i = 0; i < 240; i++) { const t = rr(2.2, 7.6); spark.add({ t, p: V(landX + VEL * (HIT - t) - rr(40, 80), rr(.5, 34), rr(-32, 32)), v: V(rr(4, 14), 0, 0), life: .9, g: 0, drag: .01, s0: .035, s1: .035, a: 1, c: [.55, .42, .36], pw: .1, in: .1 }); }
const seat = (e, t) => { const m = carrierAt(t, shotOf(t)); setPieces(t); return e.g.position.clone().applyMatrix4(m); };
const FWD = V(-VEL, 0, 0), dg = 2.2;
for (const e of pieces) { if (e.bone) continue; const p = seat(e, e.lock); for (let i = 0; i < 13; i++) zap(e.lock + rr(-.01, .03), p.clone().addScaledVector(dir(), rr(.2, 1.4)), dir(.2).multiplyScalar(rr(8, 30)).add(FWD.clone().multiplyScalar(rr(.75, 1))), { life: rr(.18, .5), drag: dg, g: 14, s0: .06 }); for (let i = 0; i < 2; i++) puff(e.lock, p.clone().addScaledVector(dir(), 1), dir().multiplyScalar(rr(5, 12)).add(FWD.clone().multiplyScalar(.97)), { life: rr(.3, .6), drag: 1.0, s0: .4, s1: rr(1.8, 3.4), a: .17, c: [.60, .66, .74] }); if (rnd() < .4) flare.add({ t: e.lock - .01, p, v: FWD, life: .13, drag: .01, s0: 4.5, s1: 2, a: 1.2, c: [1.0, 1.9, 3.2], r: 0, rv: 0, in: .001 }); }
{ const p = V(1.5, 15, 0).applyMatrix4(carrierAt(BANG, 2)); flare.add({ t: BANG - .015, p, v: FWD, life: .42, drag: .01, s0: 24, s1: 8, a: 1.7, c: [1.0, 2.0, 3.6], r: 0, rv: 0, in: .001 }); for (let i = 0; i < 300; i++) zap(BANG + rr(0, .04), p.clone().addScaledVector(dir(), rr(1, 4)), dir().multiplyScalar(rr(12, 62)).add(FWD), { life: rr(.25, .8), drag: 1.0, g: 4, s0: .07, c: rnd() < .55 ? [2, 5, 11] : [9, 3.8, 1.1] }); for (let i = 0; i < 26; i++) puff(BANG, p.clone().addScaledVector(dir(), 3), dir().multiplyScalar(rr(8, 24)).add(FWD), { life: rr(.4, .8), drag: 1.6, s0: 1.2, s1: rr(4, 7), a: .16, c: [.5, .62, .8] }); }
// the sneeze: steam bursts from neck and shoulders as the last lock closes
{ const C = midAt(LOCK, 4); for (let i = 0; i < 110; i++) { const s = rnd() < .5 ? 1 : -1, up = rnd() < .45; puff(LOCK + rr(0, .22), C.clone().add(up ? V(rr(-3, 0), 7.5, s * rr(1, 2)) : V(rr(-2, 2), rr(3, 6), s * rr(5, 7))), V(rr(-16, 6), up ? rr(10, 26) : rr(-4, 8), s * rr(16, 44)).add(FWD.clone().multiplyScalar(.98)), { life: rr(.35, .85), drag: 1.7, s0: .5, s1: rr(2.4, 5), a: rr(.16, .34), c: [.86, .90, .96] }); } flare.add({ t: LOCK, p: C.clone().add(V(-6, 6.5, 0)), v: FWD, life: .22, drag: .01, s0: 7, s1: 2.5, a: .8, c: [.8, 1.9, 3.6], r: 0, rv: 0, in: .001 }); }
// touchdown and the long skid
const ringAt = (T0, P, n, v0, v1, k = 1) => { for (let i = 0; i < n; i++) { const a = rnd() * 2 * PI, q = rnd(), v = lerp(v0, v1, q); puff(T0 + rr(0, .06), P.clone().add(V(Math.cos(a) * rr(1, 6), rr(.3, 1.4), Math.sin(a) * rr(1, 6))), V(Math.cos(a) * v, rr(1, 15) * (1.25 - q), Math.sin(a) * v), { life: rr(1.6, 3.6), drag: rr(1.9, 2.7), s0: rr(1.2, 2.6), s1: rr(6, 13), a: rr(.34, .72) * k, wind: -1.5, in: .02 }); } };
const L0 = V(landX, 0, 0); ringAt(HIT, L0, 150, 22, 80); for (let i = 0; i < 330; i++) { const t = HIT + rr(0, 1.05) ** 1.15, x = carrierAt(t, 5).elements[12], w = 1 - (t - HIT) / 1.2, s = rnd() < .5 ? 1 : -1; puff(t, V(x + rr(-5, 3), rr(.2, 1.4), s * rr(2.5, 6.5)), V(-rr(10, 70) * w, rr(4, 26) * w, s * rr(4, 36) * w), { life: rr(1.0, 2.6), drag: 2.2, s0: rr(1, 2.2), s1: rr(5, 11), a: rr(.32, .70) }); zap(t, V(x - 3, .4, s * rr(2, 5)), V(-rr(20, 95) * w, rr(4, 34) * w, s * rr(0, 26)), { life: rr(.3, 1.0), g: 34, drag: .6, s0: .09, s1: .03, floor: .05, c: rnd() < .6 ? [9, 3.6, 1] : [.4, .3, .25] }); }
flare.add({ t: HIT - .01, p: L0.clone().add(V(-3, 2.5, 0)), v: V(-60, 0, 0), life: .28, s0: 34, s1: 20, a: .8, c: [2.6, 1.6, 1.0], r: 0, rv: 0, in: .001 });
for (let i = 0; i < 95; i++) puff(rr(8.6, 11.2), STOP.clone().add(V(rr(-18, 26), rr(.5, 3), rr(-28, 28))), V(rr(-3, 0), rr(.6, 3), rr(-1, 1)), { life: rr(2.6, 4.6), drag: .5, s0: rr(3, 5), s1: rr(8, 14), a: rr(.07, .18), in: .9 });
for (let i = 0; i < 340; i++) zap(rr(8.6, 13.6), STOP.clone().add(V(rr(-32, 16), rr(-1, 25), rr(-18, 18))), V(rr(-3, 1), rr(.4, 3.4), rr(-1.6, 1.6)), { life: rr(1.6, 3.2), g: 0, drag: .2, s0: rr(.03, .075), s1: .02, c: [5, 1.9, .5], in: .5 });
// steam from the shoulders while he breathes in
for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1; puff(rr(11.25, 11.7), STOP.clone().add(V(rr(-1, 1), 19.5, s * 7)), V(rr(-4, 2), rr(6, 16), s * rr(8, 20)), { life: rr(.5, 1.1), drag: 2.4, s0: .4, s1: rr(1.8, 3.6), a: rr(.12, .24), c: [.75, .78, .84] }); }
// both fists into the ground
const S0 = STOP.clone().add(V(-11.5, 0, 0)); ringAt(SLAM, S0, 330, 34, 130, 1.15); for (let i = 0; i < 90; i++) { const a = rnd() * 2 * PI; puff(SLAM + rr(0, .15), S0.clone().add(V(Math.cos(a) * rr(2, 9), 1, Math.sin(a) * rr(2, 9))), V(Math.cos(a) * rr(4, 16) - 8, rr(18, 58), Math.sin(a) * rr(4, 16)), { life: rr(1.2, 2.6), drag: 2, s0: 1.5, s1: rr(6, 12), a: rr(.35, .75) }); }
for (let i = 0; i < 520; i++) { const a = rnd() * 2 * PI, k = rnd(); zap(SLAM + rr(0, .05), S0.clone().add(V(Math.cos(a) * 3, .4, Math.sin(a) * 3)), V(Math.cos(a) * rr(10, 84) - 10, rr(8, 66) * (1 - k * .5), Math.sin(a) * rr(10, 70)), { life: rr(.5, 1.6), g: 38, drag: .7, s0: .11, s1: .03, floor: .05, c: k < .6 ? [9, 3.6, 1] : [2, 5, 10] }); }
flare.add({ t: SLAM - .01, p: S0.clone().add(V(-3, 2, 0)), v: V(0, 0, 0), life: .34, s0: 46, s1: 28, a: .8, c: [2.4, 1.9, 1.6], r: 0, rv: 0, in: .001 });
const eyeLight = new T.PointLight(0x4fb8ff, 0, 60, 1.6), blast = new T.PointLight(0xffb070, 0, 170, 1.4), hoverL = new T.PointLight(0x5aa8ff, 0, 60, 1.6); scene.add(eyeLight, blast, hoverL);
// flying rocks
const makeDeb = (T0, P, n, k) => { const g = ROCK, o = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0x5c4f48, roughness: .95 }), n), a = []; for (let i = 0; i < n; i++) { const w = rnd() * 2 * PI; a.push({ x: Math.cos(w) * 4, z: Math.sin(w) * 4, v: V(Math.cos(w) * rr(6, 40) * k, rr(12, 46) * k, Math.sin(w) * rr(6, 40) * k), s: rr(.12, 1) ** 2.6 * .75 + .06, r: V(rr(-9, 9), rr(-9, 9), rr(-9, 9)) }); } o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return { o, a, T0, P }; };
const debs = [makeDeb(HIT, L0, 90, .9), makeDeb(SLAM, S0, 190, 1.45)];
function setDebris(t) { for (const deb of debs) { const u = t - deb.T0, d = new T.Object3D(); deb.o.visible = u > 0; if (u > 0) deb.a.forEach((e, i) => { const tl = 2 * e.v.y / 40, k = Math.min(u, tl); d.position.set(deb.P.x + e.x + e.v.x * k, Math.max(e.s * .3, e.v.y * k - 20 * k * k), e.z + e.v.z * k); d.rotation.set(e.r.x * k, e.r.y * k, e.r.z * k); d.scale.set(e.s, e.s * .75, e.s * 1.15); d.updateMatrix(); deb.o.setMatrixAt(i, d.matrix); }); deb.o.instanceMatrix.needsUpdate = true; } }
const shock = new T.Mesh(new T.RingGeometry(.82, 1, 96, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying float r;void main(){r=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying float r;void main(){float a=smoothstep(.82,.97,r)*smoothstep(1.,.985,r);gl_FragColor=vec4(vec3(1.6,.95,.55)*a*k,1.);}' })); shock.rotation.x = -PI / 2; shock.position.y = .5; scene.add(shock);

// ---------- post ----------
const RT = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: +(Q.get('aa') || 4), depthTexture: new T.DepthTexture(W, H) });
const FULL = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const blur = new ShaderPass(new T.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, src: { value: RT.texture }, z: { value: RT.depthTexture }, inv: { value: M4() }, prev: { value: M4() }, prevShip: { value: M4() }, c: { value: V(0, 0, 0) }, rad: { value: 20 }, zoom: { value: 0 }, zc: { value: new T.Vector2(.5, .5) } }, vertexShader: FULL,
  fragmentShader: `uniform sampler2D src,z;uniform mat4 inv,prev,prevShip;uniform vec3 c;uniform float rad,zoom;uniform vec2 zc;varying vec2 u;
  void main(){float d=texture2D(z,u).r;vec4 w=inv*vec4(vec3(u,d)*2.-1.,1.);w/=w.w;vec4 p=(distance(w.xyz,c)<rad&&w.y>.25?prevShip:prev)*vec4(w.xyz,1.);vec2 v=(u-(p.xy/p.w*.5+.5))*.55;if(p.w<=0.)v=vec2(0.);v+=(u-zc)*zoom;float l=length(v);v*=min(1.,.09/max(l,1e-5));
  vec3 s=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);int n=l>.0012?9:1;for(int i=0;i<9;i++){if(i>=n)break;float k=n==1?0.:(float(i)+j)/9.-.5;s+=min(texture2D(src,u+v*k).rgb,vec3(40.));}gl_FragColor=vec4(s/float(n),1.);}` }));
blur.material.uniforms.src.value = RT.texture; blur.material.uniforms.z.value = RT.depthTexture; // ShaderPass keeps the material as given
const comp = new EffectComposer(renderer, new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType })); comp.setPixelRatio(1); comp.setSize(W, H);
const bloom = new UnrealBloomPass(new T.Vector2(W / 2, H / 2), .42, .62, 1.0);
const grade = new ShaderPass(new T.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, sp: { value: new T.Vector3() }, t: { value: 0 }, flash: { value: 0 }, black: { value: 0 }, ca: { value: .0012 }, expo: { value: 1 }, wave: { value: new T.Vector4(.5, .5, 0, 0) }, asp: { value: W / H } }, vertexShader: FULL,
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 sp;uniform float t,flash,black,ca,expo,asp;uniform vec4 wave;varying vec2 u;
  vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
  void main(){vec2 q=u;vec2 e=(q-wave.xy)*vec2(asp,1.);float r=length(e);float w=exp(-pow((r-wave.z)*14.,2.))*wave.w;q-=normalize(e+1e-5)*w*.05/vec2(asp,1.);
  vec2 d=(q-.5)*(dot(q-.5,q-.5)+.15)*(ca*18.);vec3 c=vec3(texture2D(tDiffuse,q+d).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-d).b);
  if(sp.z>.001){vec2 s=(sp.xy-q)/22.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 g=vec3(0.);float k=1.;vec2 p=q+s*j;for(int i=0;i<20;i++){g+=max(vec3(0.),min(texture2D(tDiffuse,p).rgb,vec3(1.9))-.75)*k;k*=.945;p+=s;}c+=g*.034*sp.z*vec3(1.,.72,.5);}
  c=aces(c*expo*1.12);c=pow(c,vec3(1./2.2));float L=dot(c,vec3(.3,.6,.1));c=mix(vec3(L),c,1.10);c+=mix(vec3(-.012,.006,.020),vec3(.022,.006,-.018),smoothstep(.1,.7,L));c=mix(c,c*c*(3.-2.*c),.28);
  vec2 v=(u-.5)*vec2(.9,.85);c*=1.-smoothstep(.12,.62,dot(v,v)*1.6)*.55;c+=(fract(sin(dot(gl_FragCoord.xy+t*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.032*(1.-L*.6);
  c=mix(c,vec3(.93,.97,1.),flash);gl_FragColor=vec4(c*(1.-black),1.);}` }));
comp.addPass(blur); comp.addPass(bloom); comp.addPass(grade); grade.renderToScreen = true;


const VP = (m, f) => { const c = cam.clone(); c.fov = f; c.updateProjectionMatrix(); return c.projectionMatrix.clone().multiply(m.clone().invert()); };
const decay = (t, a, k) => t > a ? Math.exp(-(t - a) * k) : 0;
export function render(t) {
  const shot = shotOf(t), dt = 1 / 30, C = camAt(t, shot), C0 = camAt(t - dt, shot), R0 = carrierAt(t - dt, shot), R = carrierAt(t, shot); setPieces(t);
  carrier.matrix.copy(R); carrier.updateMatrixWorld(true); C.m.decompose(cam.position, cam.quaternion, cam.scale); cam.fov = C.f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); const c = V(0, 15, 0).applyMatrix4(R);
  sun.position.copy(c).addScaledVector(SUN, 120); sun.target.position.copy(c); key.position.copy(c).addScaledVector(KEYD, 120); key.target.position.copy(c); key.intensity = track(t, [2.1, 4.2], [2.3, 5.4], [7.5, 5.6], [8.2, 4.6], [9.5, 4.2], [11.7, 5.6]);
  const en = smooth(BANG - .12, BANG + .03, t) * (1 - smooth(6.7, 7.2, t)), fb = decay(t, BANG, 6), fl = decay(t, LOCK, 6), live = t < BANG ? 0 : 1;
  mats.core.color.copy(mats.core.userData.base).multiplyScalar(.25 + .9 * en + 2.0 * fl + .55 * smooth(LOCK, LOCK + .1, t) + 1.6 * smooth(12.2, 13.2, t)); const eye = t < 7.2 ? .05 : t < 8.05 ? 1 + .8 * fl : t < 10.25 ? .12 : (Math.sin(t * 90) > -.2 || t > 10.7 ? 1 : .1) + .9 * smooth(12.2, 13, t); mats.visor.color.copy(mats.visor.userData.base).multiplyScalar(eye * .55);
  tether.material.opacity = .16 * en * (.65 + .35 * Math.sin(t * 61)); orb.position.set(0, 15.5, 0); orb.scale.setScalar(.01 + en * (.75 + .12 * Math.sin(t * 50)) + fb * 3.4); orb.material.opacity = clamp(en * .7 + fb); orb.visible = en > .01 || fb > .02;
  const thr = t < 3.9 ? 1 : track(t, [3.9, 1.1], [4.3, 1.7], [4.4, .5], [5.6, .5], [6.9, 1.0], [7.5, 1.25], [8.0, .5], [8.15, 0]); mats.glow.color.copy(mats.glow.userData.base).multiplyScalar(t < 8.1 ? clamp(thr, .15, 1) : .10);
  flames.forEach(q => { const k = q.main && t > BANG ? 0 : thr; q.grp.visible = k > .02; q.grp.scale.set(k * (1 + .06 * wob(t * 3, 2)), 1, 1); q.mat.uniforms.k.value = Math.min(1.2, k * 1.1); q.mat.uniforms.t.value = t; });
  hoverL.position.copy(en > .02 ? V(-1, 15.5, 0).applyMatrix4(R) : V(14, 15, 0).applyMatrix4(R)); hoverL.intensity = en * 900 + fb * 3200 + (t < BANG || (t > 6.9 && t < 8.1) ? 200 * thr : 0);
  eyeLight.position.copy(V(-7.5, 21, 0).applyMatrix4(R)); eyeLight.intensity = eye * 26 + 260 * fl; blast.position.copy(t < 12 ? L0.clone().add(V(-4, 3, 0)) : S0.clone().add(V(-4, 3, 0))); blast.intensity = 4500 * decay(t, HIT, 5) + (t > SLAM ? 5200 * decay(t, SLAM, 5) : 0);
  setDebris(t); const T1 = t > 12 ? SLAM : HIT, su = t - T1; shock.visible = su > 0 && su < .9; if (shock.visible) { shock.position.copy(T1 === HIT ? L0 : S0); shock.position.y = .5; shock.scale.setScalar(4 + 105 * (1 - (1 - su / .9) ** 2)); shock.material.uniforms.k.value = (1 - su / .9) ** 2 * 1.4; }
  const vm = cam.matrixWorldInverse, sv = SUN.clone().transformDirection(vm); dust.m.uniforms.sunV.value.copy(sv); dust.draw(t, shot); spark.draw(t, shot); flare.draw(t, shot);
  renderer.setRenderTarget(RT); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
  const vp = cam.projectionMatrix.clone().multiply(vm), p0 = VP(C0.m, C0.f), B = blur.material.uniforms; B.inv.value.copy(vp).invert(); B.prev.value.copy(p0); B.prevShip.value.copy(p0).multiply(R0).multiply(R.clone().invert()); B.c.value.copy(c); B.rad.value = 25; B.zoom.value = .13 * fb + .025 * fl + .09 * decay(t, HIT, 7) + .16 * decay(t, SLAM, 6);
  const U = grade.material.uniforms, s = cam.position.clone().addScaledVector(SUN, 1000).project(cam), front = sv.z < 0; U.sp.value.set(s.x * .5 + .5, s.y * .5 + .5, front ? clamp(1.5 - Math.max(Math.abs(s.x), Math.abs(s.y)) * .6) : 0);
  U.t.value = Math.round(t * 30) % 97; U.ca.value = .0011 + .006 * fb + .004 * fl + .006 * decay(t, HIT, 5) + .010 * decay(t, SLAM, 4); U.flash.value = .30 * decay(t, BANG, 16) + .22 * decay(t, HIT, 12) + .28 * decay(t, SLAM, 14); U.black.value = Math.max(1 - smooth(0, .25, t), smooth(13.98, 14.16, t));
  U.expo.value = [1.35, 1.2, 1.15, 1.2, 1.15, 1.15, 1.2, 1.15][shot]; const bigT = t > 12 ? SLAM : t > 7.9 ? HIT : BANG, iw = t - bigT, wp = (bigT === BANG ? c.clone() : bigT === HIT ? L0.clone().add(V(0, 4, 0)) : S0.clone().add(V(0, 4, 0))).project(cam); U.wave.value.set(wp.x * .5 + .5, wp.y * .5 + .5, iw > 0 ? iw * 1.9 : 0, iw > 0 && iw < .5 ? 1 - iw / .5 : 0); comp.render();
}
window.film = { render, tris, cam, hits: pieces.map(e => [e.lock, e.bone ? 0 : 1, e.ship.p.z, e.bs]), jpg: q => renderer.domElement.toDataURL('image/jpeg', q || .92).split(',')[1] };
