// Instanced façade parts (local space: x along wall, y up, z out of wall) and the visibility grid,
// shared by the game and the baker.
import { World } from './kit.js';
export function buildProtos() {
  const mk = f => { const W = new World(); W.batch = function (mat) { const k = mat; let b = this.batches.get(k); if (!b) this.batches.set(k, b = { mat, lm: false, pos: [], nor: [], uv: [], luv: [], col: [], h: [], idx: [], n: 0 }); return b; }; f(W); return [...W.batches.values()]; };
  return {
    cage: mk(W => { // unit window cage, 0.55 m deep, basket at the bottom
      const c = [1, 1, 1], D = .55, n = 9, r = .0065; for (let i = 0; i <= n; i++) { const x = -.5 + i / n; W.beam('flat', [x, 0, D], [x, 1, D], r, c, 3); W.beam('flat', [x, 0, 0], [x, 0, D], r, c, 3); }
      for (const y of [0, .32, .66, 1]) { W.beam('flat', [-.5, y, D], [.5, y, D], r * 1.3, c, 3); for (const x of [-.5, .5]) W.beam('flat', [x, y, 0], [x, y, D], r * 1.3, c, 3); }
      for (const x of [-.5, .5]) for (let i = 1; i < 5; i++) W.beam('flat', [x, 0, D * i / 5], [x, 1, D * i / 5], r, c, 3); for (let i = 1; i < 6; i++) W.beam('flat', [-.5, 1, D * i / 6], [.5, 1, D * i / 6], r, c, 3); W.box('corr', -.5, -.004, .02, .5, .004, D, { lm: 0, c: [.7, .7, .7] }); }),
    awn: mk(W => { W.quad('corr', [-.5, -.22, .75], [1, 0, 0], [0, .24, -.75], { rot: 1, lm: 0, n: [0, .95, .3] }); W.quad('rcorr', [.5, -.225, .75], [-1, 0, 0], [0, .24, -.75], { rot: 1, lm: 0, n: [0, -.95, -.3] }); for (const x of [-.45, .45]) W.beam('flat', [x, -.22, .72], [x, -.25, 0], .008, [.3, .3, .28], 3); }),
    ac: mk(W => { W.box('flat', -.38, 0, .06, .38, .5, .36, { c: [.62, .61, .55] }); W.box('flat', -.33, .05, .36, .33, .45, .365, { c: [.12, .12, .12], f: 'S' }); for (let i = 0; i < 9; i++) W.box('flat', -.33, .06 + i * .043, .36, .33, .075 + i * .043, .375, { c: [.55, .54, .48], f: 'SUD' }); for (const x of [-.3, .3]) { W.beam('rust', [x, -.02, 0], [x, -.02, .4], .014); W.beam('rust', [x, -.25, 0], [x, -.02, .35], .012); } W.beam('rubber', [.3, 0, .2], [.36, -.7, .03], .012); }),
  };
}
export const INST_ORDER = ['cage', 'awn', 'ac'];
export const VOL = { x: 5, y: .25, z: 4.6, s: .5, nx: 57, ny: 44, nz: 80 };
const CX = 1.5, CY = 1.4, NX = 17, NY = 14, NZ = 27, X0 = 5.5, Z0 = 4.2;
export function cellKey(x, eye, z) { const i = Math.floor((x - X0) / CX), j = Math.round((eye - 1.6) / CY), k = Math.floor((z - Z0) / CX); return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? -1 : i + NX * (j + NY * k); }
export function cells(W) { // cells a player can stand in
  const map = new Map(), pos = [], N = 5; for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const seen = new Map(); for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const x = X0 + (i + (a + .5) / N) * CX, z = Z0 + (k + (b + .5) / N) * CX; for (const f of W.floors) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue; const y = f.y0 + (f.y1 - f.y0) * (z - f.z0) / (f.z1 - f.z0); if (W.cols.some(c => x > c[0] && x < c[3] && z > c[2] && z < c[5] && y + 1 > c[1] && y + .5 < c[4])) continue; const j = Math.round(y / CY), d = (a - 2) ** 2 + (b - 2) ** 2, o = seen.get(j); if (j >= 0 && j < NY && (!o || d < o[0])) seen.set(j, [d, x, y + 1.6, z]); } }
    for (const [j, o] of [...seen].sort((p, q) => p[0] - q[0])) { map.set(i + NX * (j + NY * k), pos.length / 3); pos.push(o[1], o[2], o[3]); } }
  return { map, pos, dx: [1, -1, NX, -NX, NX * NY, -NX * NY] };
}
export function modelMatrix(m) { const c = Math.cos(m.ry), s = Math.sin(m.ry), a = Math.cos(m.rx), b = Math.sin(m.rx), k = m.s; return [c * k, 0, -s * k, 0, s * b * k, a * k, c * b * k, 0, s * a * k, -b * k, c * a * k, 0, m.x, m.y, m.z, 1]; } // T·Ry·Rx·S, column major
export function instMatrix(o) { const { p, r, n } = o; return [r[0] * o.sx, 0, r[2] * o.sx, 0, 0, o.sy, 0, 0, n[0], 0, n[2], 0, p[0], p[1], p[2], 1]; }
