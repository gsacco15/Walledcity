// Modular kit: primitives shared by the browser game and the offline light baker.
// Everything here must be deterministic (seeded RNG, no Math.random).
import { SIGNS } from './signs.js';

export const H = 2.8;            // storey height
export const LM_SIZE = 2048, LM_K = 1.75;
// name: [texture set, metres per tile, grime 0..1, wetness-prone]
export const MATS = {
  plaster: ['worn_plaster_wall', 3, .8], plaster2: ['painted_plaster_wall', 2.5, 1], damaged: ['damaged_plaster', 2.6, .8], mossy: ['worn_mossy_plasterwall', 3, .7],
  block: ['concrete_wall_004', 1.6, 1], blue: ['blue_plaster_weathered', 2.4, .9], wtile: ['long_white_tiles', 1.5, .9], concrete: ['dirty_concrete', 3, .9],
  brick: ['rough_plaster_brick_02', 2.4, .6], floorA: ['concrete_floor_damaged_01', 3, .5], floorB: ['worn_tile_floor', 1.6, .5], floorC: ['interior_tiles', 1.3, .8], floorR: ['dirty_tiles', 2, .6],
  floorW: ['old_wood_floor', 2, .6], asphalt: ['concrete_floor_worn_001', 3, .8], gmetal: ['green_metal_rust', 1.5, .5], rust: ['rusty_metal_02', 1, .4], corr: ['corrugated_iron_02', 1.6, .8],
  rcorr: ['rusty_corrugated_iron', 1.6, .5], shutter: ['painted_metal_shutter', 1.8, .9], rshutter: ['rusty_metal_shutter', 1.8, .8], plate: ['metal_plate', 1, .3], wood: ['plywood', 1.4, .7],
  pwood: ['wood_peeling_paint_weathered', 1.4, .4], pipe: ['rusty_metal_02', .8, .3], flat: [null, 1, .5], rubber: [null, 1, .2], chrome: [null, 1, .3],
  cloth: ['@laundry', 1, 0], sign: ['@signs', 0, .35], emit: [null, 1, 0], signE: ['@signs', 0, 0], glass: [null, 1, 0],
};
const VOLONLY = new Set(['pipe', 'flat', 'rubber', 'chrome', 'cloth', 'sign', 'emit', 'signE', 'glass']);

export function rng(s) { let a = s >>> 0; const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + (b - a) * f(); f.i = (a, b) => Math.floor(f.r(a, b + 1)); f.pick = l => l[Math.floor(f() * l.length)]; f.ch = p => f() < p; return f; }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, rnd = v => Math.round(v * 1e4) / 1e4;
export const V3 = { sub, add, mul, cross, len, norm };

export class World {
  constructor() { this.batches = new Map(); this.charts = []; this.lights = []; this.models = []; this.inst = {}; this.cols = []; this.floors = []; this.R = rng(1987); this.dens = 14; this.spots = {}; this.chars = []; this.gear = []; this.strug = []; this.noocc = false; }
  batch(mat, lm, p) {
    const k = mat + (lm ? '|L' : '|V') + (this.noocc ? '|n' : '|o') + '|' + Math.floor((p[0] + 60) / 14) + '|' + Math.floor((p[1] + 1) / 8.4) + '|' + Math.floor((p[2] + 60) / 14);
    let b = this.batches.get(k); if (!b) this.batches.set(k, b = { mat, lm, noocc: this.noocc, pos: [], nor: [], uv: [], luv: [], col: [], h: [], idx: [], n: 0 }); return b;
  }
  vert(b, p, n, u, v, c, h0, h1) { b.pos.push(p[0], p[1], p[2]); b.nor.push(n[0], n[1], n[2]); b.uv.push(u, v); b.col.push(c[0], c[1], c[2], c[3] ?? 1); b.h.push(h0, h1); if (b.lm) b.luv.push(0, 0); return b.n++; }
  // o origin, u/v edges, normal = u x v
  quad(mat, o, u, v, q = {}) {
    const n = q.n || norm(cross(u, v)), lm = !VOLONLY.has(mat) && q.lm !== 0, b = this.batch(mat, lm, add(o, mul(add(u, v), .5))), s = (MATS[mat][1] || 1) * (q.s || 1), c = q.c || [1, 1, 1];
    const P = [o, add(o, u), add(add(o, u), v), add(o, v)], ul = norm(u), vl = norm(v), yb = q.yb ?? Math.min(P[0][1], P[2][1]), yt = q.yt ?? Math.max(P[0][1], P[2][1]), i0 = b.n;
    P.forEach((p, i) => { let t; if (q.uv) t = q.uv[i]; else { const a = p[0] * ul[0] + p[1] * ul[1] + p[2] * ul[2], e = p[0] * vl[0] + p[1] * vl[1] + p[2] * vl[2]; t = q.rot ? [e / s, a / s] : [a / s, e / s]; if (q.off) t = [t[0] + q.off, t[1]]; }
      this.vert(b, p, n, t[0], t[1], c, q.hv ? q.hv[i][0] : q.h ? q.h[0] : p[1] - yb, q.hv ? q.hv[i][1] : q.h ? q.h[1] : yt - p[1]); });
    b.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    if (lm) { const d = (q.d || this.dens) * LM_K, w = Math.min(500, Math.max(2, Math.ceil(rnd(len(u)) * d))), h = Math.min(500, Math.max(2, Math.ceil(rnd(len(v)) * d))); this.charts.push({ o, u, v, n, w, h, b, i0, id: this.charts.length }); }
  }
  poly(mat, P, c, uv, h) { const n = norm(cross(sub(P[1], P[0]), sub(P[3], P[0]))), b = this.batch(mat, false, P[0]), i = b.n; P.forEach((p, k) => this.vert(b, p, n, uv[k][0], uv[k][1], c, h[k][0], h[k][1])); b.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  box(mat, x0, y0, z0, x1, y1, z1, q = {}) {
    const f = q.f || 'NSEWUD', X = x1 - x0, Y = y1 - y0, Z = z1 - z0, k = { ...q, yb: q.yb ?? y0, yt: q.yt ?? y1 };
    if (f.includes('S')) this.quad(mat, [x0, y0, z1], [X, 0, 0], [0, Y, 0], k); if (f.includes('N')) this.quad(mat, [x1, y0, z0], [-X, 0, 0], [0, Y, 0], k);
    if (f.includes('E')) this.quad(mat, [x1, y0, z1], [0, 0, -Z], [0, Y, 0], k); if (f.includes('W')) this.quad(mat, [x0, y0, z0], [0, 0, Z], [0, Y, 0], k);
    if (f.includes('U')) this.quad(mat, [x0, y1, z0], [0, 0, Z], [X, 0, 0], k); if (f.includes('D')) this.quad(mat, [x0, y0, z0], [X, 0, 0], [0, 0, Z], k);
    if (q.solid) this.solid(x0, y0, z0, x1, y1, z1);
  }
  // oriented thin beam between two points (square section)
  beam(mat, a, b, r, c = [1, 1, 1], seg = 4, caps = false, h) {
    const d = sub(b, a), L = len(d), t = norm(d), up = Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0], x = norm(cross(up, t)), y = cross(t, x), B = this.batch(mat, false, mul(add(a, b), .5)), i0 = B.n, s = MATS[mat][1] || 1;
    for (let i = 0; i <= seg; i++) { const g = i / seg * Math.PI * 2 + (seg == 4 ? Math.PI / 4 : 0), n = add(mul(x, Math.cos(g)), mul(y, Math.sin(g))); this.vert(B, add(a, mul(n, r)), n, i / seg * r * 6.3 / s, 0, c, h ? h[0] : 1, h ? h[1] : 1); this.vert(B, add(b, mul(n, r)), n, i / seg * r * 6.3 / s, L / s, c, h ? h[0] : 1, h ? h[1] : 1); }
    for (let i = 0; i < seg; i++) { const k = i0 + i * 2; B.idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1); }
    if (caps) for (const [p, n, o] of [[b, t, 1], [a, mul(t, -1), 0]]) { const j = B.n; for (let i = 0; i < seg; i++) { const g = i / seg * Math.PI * 2 * (o ? 1 : -1) + (seg == 4 ? Math.PI / 4 : 0), e = add(mul(x, Math.cos(g)), mul(y, Math.sin(g))); this.vert(B, add(p, mul(e, r)), n, Math.cos(g) * r, Math.sin(g) * r, c, h ? h[0] : 1, h ? h[1] : 1); } for (let i = 1; i < seg - 1; i++) B.idx.push(j, j + i, j + i + 1); }
  }
  pipe(pts, r, c = [.8, .8, .78], mat = 'pipe') {
    for (let i = 1; i < pts.length; i++) { this.beam(mat, pts[i - 1], pts[i], r, c, 8); const L = len(sub(pts[i], pts[i - 1])), t = norm(sub(pts[i], pts[i - 1])); for (let k = .9; k < L; k += 2.1) { const m = add(pts[i - 1], mul(t, k)); this.beam(mat, m, add(m, mul(t, .09)), r * 1.28, mul(c, .8), 8); }
      if (i < pts.length - 1) this.ball(mat, pts[i], r * 1.22, c); }
  }
  ball(mat, p, r, c = [1, 1, 1], sy = 1, h, nx = 8, ny = 5) {
    const B = this.batch(mat, false, p), i0 = B.n; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx * Math.PI * 2, e = j / ny * Math.PI, n = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)]; this.vert(B, [p[0] + n[0] * r, p[1] + n[1] * r * sy, p[2] + n[2] * r], n, i / nx, j / ny, c, h ? h[0] : 1, h ? h[1] : 1); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = i0 + j * (nx + 1) + i, b = a + nx + 1; B.idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  cyl(mat, x, y, z, r, h, c = [1, 1, 1], seg = 12, r2 = r) { // vertical lathe
    const B = this.batch(mat, false, [x, y, z]), i0 = B.n; for (let i = 0; i <= seg; i++) { const g = i / seg * Math.PI * 2, n = [Math.cos(g), 0, Math.sin(g)]; this.vert(B, [x + n[0] * r, y, z + n[2] * r], n, i / seg * 2, 0, c, 0, h); this.vert(B, [x + n[0] * r2, y + h, z + n[2] * r2], n, i / seg * 2, h, c, h, 0); }
    for (let i = 0; i < seg; i++) { const k = i0 + i * 2; B.idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const j = B.n; for (let i = 0; i < seg; i++) { const g = -i / seg * Math.PI * 2; this.vert(B, [x + Math.cos(g) * r2, y + h, z + Math.sin(g) * r2], [0, 1, 0], Math.cos(g) * r2, Math.sin(g) * r2, c, h, 0); } for (let i = 1; i < seg - 1; i++) B.idx.push(j, j + i, j + i + 1);
  }
  cable(a, b, sag, r = .012, c = [.05, .05, .055]) { let p = a; const N = 8; for (let i = 1; i <= N; i++) { const t = i / N, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; this.beam('rubber', p, q, r, c, 3); p = q; } }
  solid(x0, y0, z0, x1, y1, z1) { this.cols.push([x0, y0, z0, x1, y1, z1]); }
  floor(x0, z0, x1, z1, y, kind = 'dry') { this.floors.push({ x0, z0, x1, z1, y0: y, y1: y, kind }); }
  ramp(x0, z0, x1, z1, y0, y1) { this.floors.push({ x0, z0, x1, z1, y0, y1, kind: 'dry' }); } // slope along +z
  // ---------- lights
  light(a, b, I, o = {}) { this.lights.push({ a, b, I, n: o.n || null, layer: o.always ? 0 : 1 }); }
  emit(f) { const o = this.noocc; this.noocc = true; f(); this.noocc = o; }
  tube(p, along, L, col, I, o = {}) { // fluorescent batten hanging under p
    const d = along == 'x' ? [L / 2, 0, 0] : [0, 0, L / 2], a = sub(p, d), b = add(p, d), id = o.box ? 1000 + this.strug.length : this.lights.length; if (o.box) this.strug.push({ a, b, I: mul(col, I * 2.2), box: o.box });
    this.emit(() => { this.beam('emit', a, b, .017, col, 8, true, [I * 7 / Math.max(L, .5), id]); const w = .04; along == 'x' ? this.box('flat', a[0] - .04, p[1] + .025, p[2] - w, b[0] + .04, p[1] + .075, p[2] + w, { c: [.75, .76, .72] }) : this.box('flat', p[0] - w, p[1] + .025, a[2] - .04, p[0] + w, p[1] + .075, b[2] + .04, { c: [.75, .76, .72] });
      for (const e of [a, b]) this.ball('flat', e, .026, [.7, .7, .65]); });
    if (!o.box) this.light(a, b, mul(col, I * 2.2), o);
  }
  bulb(p, col, I, cord = .3, o = {}) { const id = this.lights.length; this.emit(() => { this.ball('emit', p, .035, col, 1.25, [I * 26, o.always ? -id - 1 : id]); this.cyl('flat', p[0], p[1] + .035, p[2], .02, .05, [.12, .1, .08], 8); if (cord) this.beam('rubber', add(p, [0, .08, 0]), add(p, [0, cord, 0]), .005, [.05, .05, .05], 3); }); this.light(p, p, mul(col, I * 2.2), o); }
  // ---------- wall frames: work in (along, height, distance-out-of-wall)
  fr(side, plane) { const k = { N: [0, [1, 0, 0], [0, 0, 1]], S: [0, [-1, 0, 0], [0, 0, -1]], W: [1, [0, 0, -1], [1, 0, 0]], E: [1, [0, 0, 1], [-1, 0, 0]] }[side], s = k[2][0] + k[2][2]; return { side, plane, r: k[1], n: k[2], sg: k[1][0] + k[1][2], p: (a, y, d) => k[0] ? [plane + s * d, y, a] : [a, y, plane + s * d] }; }
  fbox(F, mat, a0, a1, y0, y1, d0, d1, q = {}) { const p = F.p(a0, y0, d0), r = F.p(a1, y1, d1); const x0 = Math.min(p[0], r[0]), x1 = Math.max(p[0], r[0]), z0 = Math.min(p[2], r[2]), z1 = Math.max(p[2], r[2]); this.box(mat, x0, Math.min(y0, y1), z0, x1, Math.max(y0, y1), z1, q); }
  fquad(F, mat, a0, a1, y0, y1, d, q = {}) { const L = a1 - a0, s = F.sg; this.quad(mat, F.p(s > 0 ? a0 : a1, y0, d), mul(F.r, L), [0, y1 - y0, 0], q); }
  sign(F, id, a, y, h, d = .02, q = {}) { const r = SIGNS[id], w = h * r[2] / r[3] * (q.sx || 1), S = 2048, u0 = r[0] / S, u1 = (r[0] + r[2]) / S, v1 = 1 - r[1] / S, v0 = 1 - (r[1] + r[3]) / S; this.fquad(F, q.E ? 'signE' : 'sign', a - w / 2, a + w / 2, y - h / 2, y + h / 2, d, { uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], c: q.c, h: q.E ? [q.E, this.lights.length] : undefined }); return w; }
  boxSign(F, id, a, y, h, d = .16, E = 1.4, col = [1, .9, .8], I = .5) { let w; this.emit(() => { w = this.sign(F, id, a, y, h, d, { E }); this.fbox(F, 'flat', a - w / 2 - .02, a + w / 2 + .02, y - h / 2 - .02, y + h / 2 + .02, .02, d - .004, { c: [.2, .2, .2] }); }); this.light(F.p(a - w * .35, y - h * .3, d + .04), F.p(a + w * .35, y + h * .3, d + .04), mul(col, I * 2.2), { n: F.n }); }
  hangSign(F, id, a, y, h, off = .15, E = 1.4, col = [1, .9, .8], I = .5) { // projecting, two faces
    const r = SIGNS[id], w = h * r[2] / r[3], T = .1, c = off + w / 2; this.emit(() => { this.fbox(F, 'flat', a - T / 2, a + T / 2, y - h / 2, y + h / 2, off, off + w, { c: [.25, .25, .25] });
      for (const s of [1, -1]) { const c0 = F.p(a + s * (T / 2 + .006), y - h / 2, off), c1 = F.p(a + s * (T / 2 + .006), y - h / 2, off + w), n = mul(sub(F.p(1, 0, 0), F.p(0, 0, 0)), s); let o = c0, e = sub(c1, c0); if (cross(e, [0, 1, 0])[0] * n[0] + cross(e, [0, 1, 0])[2] * n[2] < 0) { o = c1; e = mul(e, -1); } const S = 2048, u0 = r[0] / S, u1 = (r[0] + r[2]) / S, v1 = 1 - r[1] / S, v0 = 1 - (r[1] + r[3]) / S; this.quad('signE', o, e, [0, h, 0], { uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], h: [E, this.lights.length] }); } });
    for (const s of [1, -1]) { const p = F.p(a + s * .12, y - h * .3, c), q = F.p(a + s * .12, y + h * .3, c); this.light(p, q, mul(col, I * 1.6), { n: mul(sub(F.p(1, 0, 0), F.p(0, 0, 0)), s) }); }
    this.beam('chrome', F.p(a, y + h / 2 + .03, 0), F.p(a, y + h / 2 + .03, off + w), .012, [.2, .2, .2]); }
  model(name, x, y, z, ry = 0, s = 1, o = {}) { this.models.push({ name, x, y, z, ry, s, c: o.c || [1, 1, 1], rx: o.rx || 0, noocc: o.noocc }); if (o.solid) this.solid(x - o.solid, y, z - o.solid, x + o.solid, y + (o.sh || 1), z + o.solid); }
  put(kind, F, a, y, d, sx = 1, sy = 1, c = [1, 1, 1]) { (this.inst[kind] ||= []).push({ p: F.p(a, y, d), r: F.r, n: F.n, sx, sy, c }); }
  // ---------- rooms and alleys as voids
  space(o) {
    const { x0, x1, z0, z1, y0 = 0, y1 = y0 + H } = o, sides = { N: [x0, x1, z0], S: [x0, x1, z1], W: [z0, z1, x0], E: [z0, z1, x1] };
    for (const s of 'NSWE') { if (o.skip?.includes(s)) continue; const [a, b, pl] = sides[s], F = this.fr(s, pl), ops = (o.op?.[s] || []).slice().sort((p, q) => p[0] - q[0]), w = o['wall' + s] || o.wall, c = o['tint' + s] || o.tint || [1, 1, 1];
      const piece = (a0, a1, ya, yb) => { if (a1 - a0 < .005 || yb - ya < .005) return; const cuts = o.dado && ya < y0 + o.dado[1] && yb > y0 + o.dado[1] ? [ya, y0 + o.dado[1], yb] : [ya, yb]; for (let i = 1; i < cuts.length; i++) { const D = o.dado && cuts[i] <= y0 + o.dado[1] + .001; let n = Math.ceil((a1 - a0) / 6), L = (a1 - a0) / n, m = Math.ceil((cuts[i] - cuts[i - 1]) / 6), M = (cuts[i] - cuts[i - 1]) / m; for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) this.fquad(F, D ? o.dado[0] : w, a0 + k * L, a0 + (k + 1) * L, cuts[i - 1] + j * M, cuts[i - 1] + (j + 1) * M, 0, { c: D ? (o.dado[2] || c) : c, yb: y0, yt: y1, d: o.d }); } };
      let cur = a; for (const [p, q, top = 2.1, bot = 0, t = .2, jm] of ops) { piece(cur, p, y0, y1); piece(p, q, y0 + top, y1); piece(p, q, y0, y0 + bot); cur = q;
        if (t) { const j = jm || w, k = { c, d: o.d, yb: y0, yt: y1 }, B = (a0, a1, ya, yb, f) => this.fbox(F, j, a0, a1, ya, yb, -t, 0, { ...k, f }); const inv = { N: 'EW', S: 'EW', W: 'NS', E: 'NS' }[s]; const lo = inv == 'EW' ? 'E' : 'S', hi = inv == 'EW' ? 'W' : 'N';
          B(p - .01, p, y0 + bot, y0 + top, lo); B(q, q + .01, y0 + bot, y0 + top, hi); B(p, q, y0 + top, y0 + top + .01, 'D'); if (bot) B(p, q, y0 + bot - .01, y0 + bot, 'U'); else if (o.floor) B(p, q, y0 - .01, y0, 'U'); } }
      piece(cur, b, y0, y1);
      if (o.col !== 0) { const T = .16, W = (p, q, yb, yt) => { if (q - p < .01) return; const e = F.p(p, yb, -T), g = F.p(q, yt, 0); this.solid(Math.min(e[0], g[0]), yb, Math.min(e[2], g[2]), Math.max(e[0], g[0]), yt, Math.max(e[2], g[2])); }; let c0 = a - .1; for (const [p, q, , bot = 0] of ops) { W(c0, p, y0, y1); if (bot) W(p, q, y0, y1); c0 = q; } W(c0, b + .1, y0, y1); } }
    const tile = (m, y, up, c) => { const nx = Math.ceil((x1 - x0) / 6), nz = Math.ceil((z1 - z0) / 6), X = (x1 - x0) / nx, Z = (z1 - z0) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const p = [x0 + i * X, y, z0 + j * Z]; up ? this.quad(m, p, [0, 0, Z], [X, 0, 0], { c, yb: y, yt: y + 9, d: o.d }) : this.quad(m, p, [X, 0, 0], [0, 0, Z], { c, yb: y - 9, yt: y, d: o.d }); } };
    if (o.floor) { tile(o.floor, y0, true, o.ftint || [1, 1, 1]); this.floor(x0 - .2, z0 - .2, x1 + .2, z1 + .2, y0, o.kind || 'dry'); }
    if (o.ceil) for (const [a, b, c, d] of o.ceilRects || [[x0, z0, x1, z1]]) { const X = c - a, Z = d - b, nx = Math.ceil(X / 6), nz = Math.ceil(Z / 6); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) this.quad(o.ceil, [a + i * X / nx, y1, b + j * Z / nz], [X / nx, 0, 0], [0, 0, Z / nz], { c: o.ctint || [.8, .8, .78], yb: y1 - 9, yt: y1, d: o.d }); }
  }
  finish() { // pack lightmap charts: tallest first on shelves
    const S = LM_SIZE, L = this.charts.slice().sort((a, b) => b.h - a.h || b.w - a.w || a.id - b.id); let x = 0, y = 0, rh = 0;
    for (const c of L) { const w = c.w + 2, h = c.h + 2; if (x + w > S) { x = 0; y += rh; rh = 0; } c.x = x; c.y = y; x += w; rh = Math.max(rh, h); const u0 = (c.x + 1) / S, u1 = (c.x + 1 + c.w) / S, v0 = (c.y + 1) / S, v1 = (c.y + 1 + c.h) / S; [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach((t, i) => { c.b.luv[(c.i0 + i) * 2] = t[0]; c.b.luv[(c.i0 + i) * 2 + 1] = t[1]; }); }
    this.lmUsed = y + rh; if (this.lmUsed > S) console.warn('lightmap overflow', this.lmUsed); return this;
  }
}
