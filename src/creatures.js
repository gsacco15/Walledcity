import { image } from './assets.js';
import * as THREE from 'three';
import { World } from './kit.js';
import { ROOF } from './city.js';
const V = THREE.Vector3;
// small mesh sketchpad on top of the kit's vertex format
class Pad extends World {
  batch(mat) { let b = this.batches.get(mat); if (!b) this.batches.set(mat, b = { mat, lm: false, pos: [], nor: [], uv: [], luv: [], col: [], h: [], idx: [], n: 0 }); return b; }
  egg(c, r, col, o = {}) { const B = this.batch(o.mat || 'flat'), i0 = B.n, nx = o.nx || 12, ny = o.ny || 8, t = o.tilt || 0, ct = Math.cos(t), st = Math.sin(t); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx * Math.PI * 2, e = j / ny * Math.PI, n = [Math.sin(e) * Math.cos(a), Math.sin(e) * Math.sin(a), Math.cos(e)], q = [n[0] * r[0], n[1] * r[1], n[2] * r[2]], m = [n[0] / r[0], n[1] / r[1], n[2] / r[2]], l = Math.hypot(...m), R = v => [v[0], v[1] * ct + v[2] * st, v[2] * ct - v[1] * st], C = typeof col == 'function' ? col(n) : col, p = R(q); this.vert(B, [c[0] + p[0], c[1] + p[1], c[2] + p[2]], R(m.map(v => v / l)), 0, 0, C, o.h ? o.h[0] : 1, o.h ? o.h[1] : 1); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = i0 + j * (nx + 1) + i, b = a + nx + 1; B.idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  slab(P, th, c, mat = 'flat') { const up = [0, th, 0], T = P.map(p => V3add(p, up)); const f = (A, h = [1, 1]) => this.poly(mat, A, c, [[0, 0], [1, 0], [1, 1], [0, 1]], [h, h, h, h]); f([T[0], T[1], T[2], T[3]]); f([P[3], P[2], P[1], P[0]]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f([P[i], P[j], T[j], T[i]]); } }
}
const V3add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const pad = f => { const p = new Pad(); f(p); return [...p.batches.values()]; };
export function meshes(eng, batches, matf) { const g = new THREE.Group(); for (const b of batches) { const m = new THREE.Mesh(eng.geo(b), matf ? matf(b.mat) : eng.matFor(b.mat, false)); g.add(m); } return g; }

const birdBody = white => pad(p => {
  const G = white ? [.86, .85, .82] : [.33, .36, .41], D = white ? [.8, .79, .77] : [.2, .22, .27], N = white ? [.88, .87, .84] : [.13, .24, .2], F = [.62, .2, .16];
  p.egg([0, .085, 0], [.046, .052, .105], n => n[1] < -.2 ? G.map(v => v * .95) : G, { tilt: .22 }); p.egg([0, .128, .075], [.03, .05, .036], N, { tilt: -.3 }); p.egg([0, .175, .092], [.0235, .025, .03], white ? G : [.24, .27, .32]); p.egg([0, .17, .127], [.006, .006, .015], [.16, .14, .13], { nx: 6, ny: 4 }); p.egg([0, .178, .114], [.008, .006, .008], [.85, .84, .8], { nx: 6, ny: 4 });
  for (const s of [-1, 1]) { p.egg([s * .0205, .179, .102], [.004, .0055, .0055], [.75, .28, .06], { nx: 6, ny: 4 }); p.egg([s * .0235, .179, .1025], [.002, .003, .003], [.01, .01, .01], { nx: 5, ny: 3 }); p.beam('flat', [s * .018, .045, .0], [s * .02, .004, .01], .004, F, 5); for (const a of [-.5, 0, .5]) p.beam('flat', [s * .02, .004, .01], [s * .02 + Math.sin(a) * .025, .003, .01 + Math.cos(a) * .027], .0028, F, 4); }
  p.slab([[-.02, .068, -.09], [-.034, .05, -.19], [.034, .05, -.19], [.02, .068, -.09]].reverse(), .008, D); if (white) p.beam('chrome', [.0185, .02, .004], [.019, .029, .002], .0075, [.95, .72, .3], 10, true);
});
const birdWing = (s, white) => pad(p => { // pivot at shoulder, spreads along +x*s
  const a = white ? [.87, .86, .83] : [.38, .41, .46], b = white ? [.8, .79, .76] : [.17, .18, .22], q = (x0, z0, z1, x1, z2, z3, c) => { const P = [[s * x0, 0, z0], [s * x1, 0, z2], [s * x1, 0, z3], [s * x0, 0, z1]]; p.slab(s > 0 ? P : P.reverse(), .004, c); }; q(0, .05, -.075, .09, .065, -.07, a); q(.09, .065, -.07, .17, .045, -.075, white ? a : [.24, .26, .3]); q(.17, .045, -.075, .275, -.06, -.1, b);
});
export const birdModel = eng => { const f = m => eng.mats['bird' + m] ||= eng.material(['TWO'], { mat: m == 'chrome' ? [0, .25, 1, 1] : [.05, .55, 0, 1], side: THREE.DoubleSide }), g = meshes(eng, birdBody(false), f); for (const s of [1, -1]) { const w = meshes(eng, birdWing(s, false), f); w.rotation.set(.12, s * 1.32, s * -.22, 'ZYX'); w.scale.set(.62, 1, .8); w.position.set(s * .04, .118, .035); g.add(w); } return g; };
export class Birds {
  constructor(eng, spots) {
    const mk = (w, n) => { const f = m => eng.mats['bird' + m] ||= eng.material(['TWO'], { mat: m == 'chrome' ? [0, .25, 1, 1] : [.05, .55, 0, 1], side: THREE.DoubleSide }); const parts = [birdBody(w), birdWing(1, w), birdWing(-1, w)].map(bs => bs.map(b => { const m = new THREE.InstancedMesh(eng.geo(b), f(b.mat), n); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.frustumCulled = false; eng.scene.add(m); eng.dyn.push(m); return m; })); return parts; };
    this.g = mk(false, 34); this.w = mk(true, 1); this.b = []; const R = Math.random; for (let i = 0; i < 34; i++) { const fly = i < 20; let h = null; if (!fly) { const k = i - 20; h = k < 6 ? new V(9.05 + (k & 1) * .25, ROOF + (k < 3 ? .56 : 1.22), 25.6 + k * .5) : k < 9 ? new V(9 + R() * .4, ROOF + 1.96, 25.6 + R() * 2.6) : new V(10.2 + R() * 1.6, ROOF, 26.2 + R() * 2.4); } this.b.push({ fly, h, p: h ? h.clone() : new V(12, ROOF + 6, 22), v: new V(), ph: R() * 9, r: 7 + R() * 6, y: R() * 3.4, k: .9 + R() * .25, yaw: R() * 6, t: R() * 5, ground: i >= 29, air: 0, c: .8 + R() * .5 }); }
    this.white = { p: new V(...spots.white), yaw: 2, ph: 1, air: 0, t: 0, from: null, to: null, vis: true, scale: 1 }; this.M = new THREE.Matrix4(); this.scare = 0;
    this.b.forEach((b, i) => this.g.flat().forEach(m => m.setColorAt(i, new THREE.Color(b.c, b.c, b.c))));
  }
  put(set, i, p, yaw, pitch, roll, flap, air, s = 1) {
    const A = this.M, e = new THREE.Euler(pitch, yaw, roll, 'YXZ'), base = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(e), new V(s, s, s)); set[0].forEach(m => m.setMatrixAt(i, base)); for (const k of [1, 2]) { const sg = k == 1 ? 1 : -1; const w = air ? new THREE.Matrix4().makeRotationZ(sg * flap) : new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.12, sg * 1.32, sg * -.22, 'ZYX')).scale(new V(.62, 1, .8)); w.setPosition(sg * (air ? .03 : .04), .118, air ? .02 : .035); A.multiplyMatrices(base, w); set[k].forEach(m => m.setMatrixAt(i, A)); }
  }
  flyTo(b, to, dur = 1.6) { b.from = b.p.clone(); b.to = to.clone(); b.t = 0; b.dur = dur; }
  update(dt, t, eye, on) {
    for (const m of [...this.g.flat(), ...this.w.flat()]) m.visible = on; if (!on) return; this.scare = Math.max(0, this.scare - dt * .12);
    this.b.forEach((b, i) => {
      if (b.fly) { const a = t * .42 * b.k + b.ph * .13 + Math.sin(t * .2 + b.ph) * .3, r = b.r + this.scare * 6, cx = 16 + Math.sin(t * .07) * 3, cz = 21, x = cx + Math.cos(a) * r * 1.25, z = cz + Math.sin(a) * r, y = ROOF + 5.5 + b.y + Math.sin(a * 2 + b.ph) * 1.3 + this.scare * 5, da = -a; b.p.set(x, y, z); const gl = Math.sin(t * .5 + b.ph) > .55; this.put(this.g, i, b.p, da + Math.PI, -.08, .38, gl ? .28 : Math.sin(t * 27 * b.k + b.ph) * .95 + .15, true, 1.15); return; }
      if (b.to) { b.t += dt / b.dur; const k = Math.min(1, b.t), s = k * k * (3 - 2 * k); b.p.lerpVectors(b.from, b.to, s); b.p.y += Math.sin(k * Math.PI) * 1.1; b.yaw = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z); if (k >= 1) { b.to = null; b.t = 2 + Math.random() * 5; } this.put(this.g, i, b.p, b.yaw, -.3, 0, Math.sin(t * 34 + b.ph) * 1.05, true); return; }
      b.t -= dt; if (b.ground) { const d = Math.hypot(eye.x - b.p.x, eye.z - b.p.z); if (d < 1.5 && eye.y < ROOF + 3 && eye.y > ROOF) { const a = Math.random() * 6; this.flyTo(b, new V(9 + Math.random() * .5, ROOF + 1.97, 25.5 + Math.random() * 2.8)); b.perch = 1; void a; } else if (b.t < 0) { if (b.perch) { if (d > 4) { this.flyTo(b, new V(10.2 + Math.random() * 1.8, ROOF, 26 + Math.random() * 2.6)); b.perch = 0; } b.t = 4; } else { b.yaw += (Math.random() - .5) * 2; b.t = 1 + Math.random() * 3; b.go = .5; } } if (!b.perch && b.go > 0) { b.go -= dt; const x = b.p.x + Math.sin(b.yaw) * dt * .3, z = b.p.z + Math.cos(b.yaw) * dt * .3; if (x > 9.9 && x < 12.2 && z > 25.8 && z < 29) { b.p.x = x; b.p.z = z; } else b.yaw += 2; } } else if (b.t < 0) { b.yaw += (Math.random() - .5) * 1.4; b.t = 2 + Math.random() * 6; }
      const peck = b.ground && !b.perch ? Math.max(0, Math.sin(t * 1.1 + b.ph) - .6) * 2 : 0; this.put(this.g, i, b.p, b.yaw, peck * .8, 0, 0, false); });
    const w = this.white; if (w.to) { w.t += dt / w.dur; const k = Math.min(1, w.t), s = k * k * (3 - 2 * k); w.p.lerpVectors(w.from, w.to, s); w.p.y += Math.sin(k * Math.PI) * 1.3; w.yaw = Math.atan2(w.to.x - w.from.x, w.to.z - w.from.z); if (k >= 1) w.to = null; this.put(this.w, 0, w.p, w.yaw, -.3, 0, Math.sin(t * 33) * 1.05, true, 1.1); } else this.put(this.w, 0, w.p, w.yaw + (w.held ? 0 : Math.sin(t * .7) * .3), Math.sin(t * 2.3) * .04, 0, 0, false, 1.1); this.w.flat().forEach(m => m.visible = on && w.vis);
    for (const m of [...this.g.flat(), ...this.w.flat()]) m.instanceMatrix.needsUpdate = true;
  }
}
// ---- the jumbo on finals for runway 13 (nose +z, metres)
export class Plane {
  constructor(eng) {
    const W = [.82, .82, .8], GR = [.16, .4, .26], S = [.5, .52, .54], prof = [[35, .15], [34, 1.1], [32, 2.1], [29, 2.9], [25, 3.25], [-14, 3.25], [-22, 2.8], [-29, 1.7], [-35, .35]];
    const bs = pad(p => { const B = p.batch('flat'), N = 20; prof.forEach(([z, r], k) => { for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), up = z < -14 ? (-14 - z) * .11 : 0; p.vert(B, [x * r, y * r + up, z], [x, y, 0], 0, 0, y > .1 && y < .42 ? GR : y < -.35 ? S : W, 1, 1); if (k && i) { const q = B.n - 1; B.idx.push(q, q - N - 1, q - 1, q - 1, q - N - 1, q - N - 2); } } });
      p.egg([0, 2.6, 20], [2.5, 2.7, 10.5], W, { nx: 16, ny: 12 });
      for (const s of [-1, 1]) { const P = (l, th, c) => { l = l.map(v => [v[0] * s, v[1], v[2]]); p.slab(s < 0 ? l : l.slice().reverse(), th, c); }; P([[2, -1.6, 9], [30, 1.4, -13], [30, 1.4, -17], [2, -1.6, -7]], .55, S); P([[5, -1.9, -4.5], [19, -.5, -11], [19, -1.3, -13.4], [5, -2.9, -8]], .2, W); P([[1, 2, -27], [11, 2.8, -34], [11, 2.8, -37], [1, 2, -33.5]], .3, S);
        for (const [x, z, y] of [[11.5, 3, -2.7], [20.5, -4, -1.8]]) { p.egg([s * x, y, z], [1.35, 1.35, 3.4], W, { nx: 14 }); p.egg([s * x, y, z + 2.9], [1.05, 1.05, .6], [.05, .05, .05]); p.beam('flat', [s * x, y + .8, z - 1], [s * x, y + 2.1, z - 3], .35, S); }
        for (const [x, z] of [[1.9, 0], [5.4, -2]]) { p.beam('flat', [s * x, -2.4, z], [s * x, -5.4, z], .2, [.3, .3, .3], 6); for (const d of [-.9, .9]) p.egg([s * x, -5.7, z + d], [.7, .62, .62], [.04, .04, .04]); }
        const E = (c, r, col, h) => p.egg(c, [r, r, r], col, { mat: 'emit', h: [h, -1], nx: 6, ny: 4 }); E([s * 30, 1.6, -14], .3, s < 0 ? [.1, 1, .2] : [1, .08, .05], 14); E([s * 3.2, -1, 9.2], .55, [1, .95, .85], 60); for (let z = -24; z < 29; z += 1.35) p.egg([s * 3.2, .75, z], [.1, .24, .17], [1, .86, .6], { mat: 'emit', h: [1.6, -1], nx: 5, ny: 3 }); }
      p.slab([[-.3, 3, -23], [-.3, 14, -33], [-.3, 14, -37], [-.3, 3, -33]].map(v => v), .01, GR); for (const x of [-.25, .25]) { const l = [[x, 3, -22], [x, 14.5, -33], [x, 14.5, -37.5], [x, 3, -33.5]]; p.poly('flat', x > 0 ? l : l.slice().reverse(), GR, [[0, 0], [1, 0], [1, 1], [0, 1]], [[1, 1], [1, 1], [1, 1], [1, 1]]); } p.beam('flat', [0, -3, 26], [0, -5.6, 26], .2, [.3, .3, .3], 6); for (const x of [-.4, .4]) p.egg([x, -5.8, 26], [.3, .55, .55], [.04, .04, .04]); p.egg([0, -3.3, 3], [.3, .3, .3], [1, .06, .04], { mat: 'emit', h: [20, -1], nx: 6, ny: 4 }); });
    const m = eng.material(['SKYLIT', 'TWO'], { mat: [0, .4, 0, 1], side: THREE.DoubleSide }); this.o = meshes(eng, bs, k => k == 'emit' ? eng.matFor('emit') : m); this.o.traverse(o => o.frustumCulled = false); this.o.visible = false; this.o.rotation.order = 'YXZ'; eng.scene.add(this.o); eng.dyn.push(this.o); this.t = -1; this.path = new THREE.CatmullRomCurve3([new V(-520, 150, -200), new V(-250, 96, -95), new V(12, 54, 21), new V(270, 28, 130), new V(560, 8, 250)]);
  }
  start() { this.t = 0; this.o.visible = true; }
  update(dt) { if (this.t < 0) return 0; this.t += dt; const T = 17, u = this.t / T; if (u >= 1) { this.t = -1; this.o.visible = false; return 0; } const p = this.path.getPointAt(u), q = this.path.getTangentAt(u); this.o.position.copy(p); this.o.rotation.set(-Math.asin(q.y) - .05, Math.atan2(q.x, q.z), .1 * (1 - u)); return Math.max(0, 1 - Math.abs(this.t - T * .5) / 3.4); }
}
