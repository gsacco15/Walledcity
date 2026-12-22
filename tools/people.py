"""Builds the 3D cast. argv: <ara3d-data assets dir> <portrait dir> [ids...]
Bodies, clothes, hair and skins come from the public domain MakeHuman data (CC0). Shapes are morphed, clothes fitted
and dyed, hidden skin removed, the skeleton cut to 61 bones and four face shapes kept. Output: assets/people/*.bin + *.webp"""
import sys, os, gzip, json, struct, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt
D = sys.argv[1].rstrip('/') + '/'; PH = sys.argv[2].rstrip('/') + '/'; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'people') + '/'
TY = dict(Float32Array='<f4', Uint32Array='<u4', Uint16Array='<u2', Uint8Array='u1')
def pack(f):
    b = gzip.decompress(open(D + f, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n
    return h['meta'], {a['name']: np.frombuffer(b, TY[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
BM, B = pack('base.pack'); TM, TT = pack('targets.pack'); P0 = B['positions'].reshape(-1, 3).astype(float); FV = B['faceVerts'].reshape(-1, 4); FT = B['faceUVs'].reshape(-1, 4); UV = B['uvs'].reshape(-1, 2); REG = B['regions']
def target(n):
    s, c, k = TM['targets'][n]; g = lambda q: (TT[q + 'lo'][s:s + c].astype(int) | TT[q + 'hi'][s:s + c].astype(int) << 8).cumsum().astype(np.int16) * k # values are stored as running differences
    d = np.zeros_like(P0); d[np.cumsum(TT['idx'][s:s + c].astype(int))] = np.stack([g('x'), g('y'), g('z')], 1); return d
# ---- skeleton: keep 61 bones, fold every other bone's weight into its nearest kept ancestor
ALL = [b['name'] for b in BM['bones']]; PAR = {b['name']: b['parent'] for b in BM['bones']}; HEADJ = {b['name']: b['head'] for b in BM['bones']}
KEEP = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'head', 'eye.L', 'eye.R'] + [n + s for s in ('.L', '.R') for n in ['clavicle', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist'] + [f'finger{i}-{j}' for i in range(1, 6) for j in (1, 2, 3)] + ['upperleg01', 'lowerleg01', 'foot', 'toe2-1']]
def kept(n):
    if n.startswith('toe') and n[3] != '2': n = 'toe2-1' + n[-2:]
    while n not in KEEP: n = PAR[n]
    return KEEP.index(n)
W = np.zeros((len(P0), len(KEEP)), np.float32); own = np.repeat(np.arange(len(P0)), np.diff(B['wOff'])); np.add.at(W, (own, np.array([kept(n) for n in ALL])[B['wBone']]), B['wVal']); W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
def body(c):
    P = P0.copy(); g = c['g']; a = c['age']; old = np.clip((a - 25) / 65, 0, 1); ages = [('young', 1 - old), ('old', old)]; tri = lambda v, n: [('min' + n, max(0, 1 - 2 * v)), ('average' + n, 1 - abs(2 * v - 1)), ('max' + n, max(0, 2 * v - 1))]
    for ag, wa in ages:
        P += target(f'macrodetails/asian-{g}-{ag}') * wa
        for m, wm in tri(c.get('muscle', .5), 'muscle'):
            for w, ww in tri(c.get('weight', .5), 'weight'):
                k = wa * wm * ww
                if k < .001: continue
                P += target(f'macrodetails/universal-{g}-{ag}-{m}-{w}') * k; q = c.get('prop', .3); P += target(f'macrodetails/proportions/{g}-{ag}-{m}-{w}-idealproportions') * k * q
    for n, w in c.get('t', {}).items():
        for m in ([n] if n in TM['targets'] else [n.replace('*', 'l'), n.replace('*', 'r')]): P += target(m) * w
    return P
def fit(m, a, P):
    s = np.array([abs(P[q[0]][k] - P[q[1]][k]) / q[2] for k, q in enumerate(m['scale'])]) if m.get('scale') else np.ones(3) * .1
    r = a['refs'].reshape(-1, 3); w = a['weights'].reshape(-1, 3); return (P[r] * w[:, :, None]).sum(1) + a['offsets'].reshape(-1, 3) * s
def fweights(a): r = a['refs'].reshape(-1, 3); w = np.abs(a['weights'].reshape(-1, 3)); w = w / w.sum(1, keepdims=True); return (W[r] * w[:, :, None]).sum(1)
def faces(a):
    n = a['faceSizes'].astype(int); o = np.concatenate([[0], np.cumsum(n)]); f = []; t = []
    for i, k in enumerate(n):
        v = a['faceVerts'][o[i]:o[i + 1]]; u = a['faceUVs'][o[i]:o[i + 1]]
        for j in range(1, k - 1): f.append((v[0], v[j], v[j + 1])); t.append((u[0], u[j], u[j + 1]))
    return np.array(f), np.array(t)
quad = lambda F: np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def normals(P, F): n = np.zeros_like(P); c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(n, F[:, i], c) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def comps(F, n): return connected_components(coo_matrix((np.ones(len(F) * 2), (np.repeat(F[:, 0], 2), F[:, 1:].ravel())), (n, n)), False)[1]
# ---- textures
def raster(F, T, uv, A, size, clip=None): # per-texel interpolation of vertex attribute A over a uv layout
    w, h = size; out = np.zeros((h, w, A.shape[1]), np.float32); hit = np.zeros((h, w), bool); q = np.stack([uv[:, 0] * w - .5, (1 - uv[:, 1]) * h - .5], 1)
    for f, t in zip(F, T):
        p = q[t]; x0, y0 = np.floor(p.min(0) - .8).astype(int); x1, y1 = np.ceil(p.max(0) + .8).astype(int); x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, w - 1); y1 = min(y1, h - 1)
        if x1 < x0 or y1 < y0: continue
        d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); b = ((X - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (Y - p[0, 1])) / d; c = ((p[1, 0] - p[0, 0]) * (Y - p[0, 1]) - (X - p[0, 0]) * (p[1, 1] - p[0, 1])) / d; a = 1 - b - c; e = .8 / max(1, np.sqrt(abs(d))); m = (a > -e) & (b > -e) & (c > -e)
        v = a[..., None] * A[f[0]] + b[..., None] * A[f[1]] + c[..., None] * A[f[2]]; out[Y[m], X[m]] = v[m]; hit[Y[m], X[m]] = True
    return out, hit
def spread(im, hit): i = distance_transform_edt(~hit, return_distances=False, return_indices=True); return im[tuple(i)]
def save(arr, n, q=82): Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(O + n + '.webp', quality=q, method=5)
load = lambda n, s=None: np.asarray((lambda i: i.resize(s, Image.LANCZOS) if s else i)(Image.open(D + 'textures/' + n).convert('RGB'))).astype(np.float32)
rng = np.random.default_rng(4)
def noise(s, w, h): a = gf(rng.standard_normal((h, w)), s, mode='wrap'); return a / a.std()
HU = None
def headpart(): # the head island of the skin layout, cropped so the face gets the pixels
    u = UV[FT]; c = u.mean(1); m = (c[:, 0] > .635) & (c[:, 1] > .17) & (c[:, 1] < .88) & np.isin(REG[FV], (0, 1)).all(1); q = u[m].reshape(-1, 2); return m, q.min(0) - .004, q.max(0) + .004
HM, H0, H1 = headpart()
# where the portrait's features are, in pixels of the 512 sheet of its crop box: eyes, nose tip, mouth middle and corners, chin, cheek edge left/right at eye and mouth height, brow middle
FACE = { 'keung': dict(box=(315, 24, 623, 332), eL=(240, 203), eR=(352, 187), n=(303, 262), m=(313, 321), mL=(260, 329), mR=(369, 311), ch=(320, 405), jL=(203, 330), jR=(428, 296), tL=(182, 212), tR=(436, 178), b=(290, 148), cut=()),
  'chan': dict(box=(338, 29, 605, 296), eL=(228, 199), eR=(350, 176), n=(297, 254), m=(312, 308), mL=(268, 316), mR=(350, 303), ch=(322, 383), jL=(196, 322), jR=(442, 292), tL=(167, 212), tR=(447, 165), b=(286, 150), cut=('mouth',)),
  'sze': dict(box=(381, 68, 670, 357), eL=(192, 192), eR=(308, 207), n=(240, 280), m=(232, 324), mL=(183, 316), mR=(280, 332), ch=(222, 412), jL=(103, 322), jR=(345, 338), tL=(80, 180), tR=(384, 215), b=(250, 158), fore=.46, cut=()),
  'mei': dict(box=(447, 47, 714, 315), eL=(114, 194), eR=(224, 202), n=(163, 268), m=(161, 318), mL=(116, 309), mR=(208, 316), ch=(156, 393), jL=(68, 322), jR=(255, 325), tL=(46, 192), tR=(296, 206), b=(170, 158), fore=.36, hl=.62, cut=('mouth',)) }
def lm3(P): # the same landmarks on the 3D head
    J = lambda n: P[BM['joints'][n]].mean(0); hv = np.unique(FV[HM]); H = P[hv]; eL, eR = J('eye.R____head'), J('eye.L____head'); mid = H[abs(H[:, 0]) < .06]; n = mid[mid[:, 2].argmax()]; up, lo = J('oris05____tail'), J('oris01____tail'); m = (up + lo) / 2; ch = J('jaw____tail')
    fr = H[(H[:, 2] > eL[2] - .1)]; edge = lambda y, s: (lambda q: q[(q[:, 0] * s).argmax()])(H[(abs(H[:, 1] - y) < .06) & (H[:, 2] > J('head____head')[2] + .28)]); mc = H[(abs(H[:, 1] - m[1]) < .05) & (H[:, 2] > m[2] - .35)]; w = abs(eL[0]) * .82; br = (eL + eR) / 2 + [0, .19, 0]
    return dict(eL=eL, eR=eR, n=n, m=m, mL=m + [-w, 0, 0], mR=m + [w, 0, 0], ch=ch, jL=edge(m[1], -1), jR=edge(m[1], 1), tL=edge(eL[1], -1), tR=edge(eL[1], 1), b=br)
def desat(mean): # the stock skins are very orange: pull colour towards grey, then set the overall tone
    k = .62 * np.eye(3) + .38 * np.array([[.35, .5, .15]] * 3); return np.diag(np.array((200, 160, 134)) / (k @ mean) * .55 + .45) @ k
def skin(c, P, N): # head texture: portrait projected from the front, MakeHuman skin, colour matched, everywhere else
    S = 1280; base = load(f"skin_{c['skin']}_bare.jpg"); full = Image.open(D + f"textures/skin_{c['skin']}.jpg").convert('RGB'); w, h = full.size; box = (H0[0] * w, (1 - H1[1]) * h, H1[0] * w, (1 - H0[1]) * h); im = np.asarray(full.resize((S, S), Image.LANCZOS, box=box)).astype(np.float32); bm = np.array(c.get('tone', (1, 1, 1)))
    F = quad(FV[HM]); T = quad(FT[HM]); uv = (UV - H0) / (H1 - H0); R, hit = raster(F, T, uv, np.concatenate([P, N], 1), (S, S)); f = FACE.get(c['id'])
    if f:
        L = lm3(P); K = [k for k in L]; a = np.array([L[k][:2] for k in K]); b0, b1, b2, b3 = f['box']; k = (b2 - b0) / 512; b = np.array([(b0 + f[q][0] * k, b1 + f[q][1] * k) for q in K]); warp = RBFInterpolator(a, b, kernel='thin_plate_spline', smoothing=.002); xy = warp(R[..., :2].reshape(-1, 2)).reshape(S, S, 2)
        ph = Image.open(PH + c['id'] + '.webp').convert('RGBA'); ph = np.asarray(ph).astype(np.float32); from scipy.ndimage import map_coordinates as mc
        g = np.stack([mc(ph[..., i], [xy[..., 1], xy[..., 0]], order=3, mode='nearest') for i in range(3)], -1).clip(0, 255)
        e = (L['eL'] + L['eR']) / 2; H = L['ch'][1] - e[1]; x, y, z = R[..., 0], R[..., 1], R[..., 2]; tw = L['tR'][0]; ov = np.sqrt((x / (tw * .93)) ** 2 + np.where(y > e[1], ((y - e[1]) / (abs(H) * f.get('fore', .62))) ** 2, ((y - e[1]) / (abs(H) * 1.0)) ** 2)); m = np.clip((1 - ov) / .2, 0, 1) * np.clip((R[..., 5] - .22) / .3, 0, 1) * hit * (z > L['tR'][2] - .05)
        md = np.median(g[m > .8], 0); c['lift'] = lift = (np.array(c.get('want', (206, 164, 138))) / md) ** .7; g = 255 * np.clip(g / 255 * lift, 0, 1) ** 1.0; md = md * lift; lum = g.mean(-1); hair = lum < md.mean() * f.get('hl', .5); hair &= y > e[1] + .3 * abs(H); m *= 1 - np.clip(gf(hair.astype(np.float32), 5) * 3, 0, 1)
        for q in ('eL', 'eR'): m *= 1 - np.exp(-(((x - L[q][0]) / .125) ** 2 + ((y - L[q][1]) / .045) ** 2) ** 2)
        if 'mouth' in f['cut']: m *= 1 - np.exp(-(((x - L['m'][0]) / (L['mR'][0] * 1.0)) ** 2 + ((y - L['m'][1]) / .06) ** 2) ** 2)
        m = gf(m, 6); sel = (m > .5); gain = np.median(g[sel], 0) / np.median(im[sel], 0); lo = np.stack([gf(im[..., i], 9) for i in range(3)], -1); im2 = im * gain; det = (im - lo) * .5; low = lambda a, s: np.stack([gf(a[..., i] * hit, s) for i in range(3)], -1) / np.maximum(gf(hit.astype(np.float32), s), 1e-3)[..., None]
        im = im2 * (1 - m[..., None]) + (g + det) * m[..., None]; c['gain'] = gain.tolist()
    if not f: k = desat(im[hit].mean(0)); im = im @ k.T; c['mat'] = k
    im = im * bm
    if c.get('hair'): # roots: the scalp darkens towards the hair in fine strands, so the hairline is not a hard edge
        from scipy.spatial import cKDTree
        m_, a_, V_, F_, T_, _ = proxy_for(c, P); V_ = np.concatenate([V_[F_[:, 0]], V_[F_[:, 1]], V_[F_[:, 2]], V_[F_].mean(1), (V_[F_[:, 0]] + V_[F_[:, 1]]) / 2, (V_[F_[:, 1]] + V_[F_[:, 2]]) / 2]); q = 4; d = cKDTree(V_).query(R[::q, ::q, :3].reshape(-1, 3))[0].reshape(S // q, S // q); d = np.asarray(Image.fromarray(d.astype(np.float32)).resize((S, S), Image.BICUBIC))
        rng = np.random.default_rng(5); st = gf(rng.standard_normal((S, S)), (7, .7)); st /= st.std(); y = R[..., 1]; eye = lm3(P)['eL'][1]; k = smooth(.13, .0, d + st * .03) * smooth(eye + .3, eye + .55, y) * .8 * hit; hc = (np.array(c['hc']) * 1.2) ** (1 / 2.2) * 255; im = im * (1 - k[..., None] * .86) + hc * k[..., None] * .86
    im = spread(im, hit); save(im, c['id'] + '_head', 84)
    small = np.asarray(full.resize((640, 640), Image.LANCZOS)).astype(np.float32) @ c.get('mat', np.eye(3)).T * bm * np.array(c.get('gain', (1, 1, 1))); save(small, c['id'] + '_skin', 76)
def proxy_for(c, P):
    m, a = pack('proxies/hair_' + c['hair'] + '.pack'); V = fit(m, a, P); F, T = faces(a); h = P[BM['joints'][HEADJ['head']]].mean(0) + [0, .9, .1]; return m, a, h + (V - h) * np.array(c.get('hs', (1, 1, 1))), F, T, None
def dye(c, V, F, T, uv, lab, m): # garment texture: neutral cloth times a colour and pattern per piece
    S = 1024; d = m['material']['diffuse']; st = os.path.splitext(d); sol = load(st[0] + '_solid' + st[1], (S, S)).mean(-1) if os.path.exists(D + 'textures/' + st[0] + '_solid' + st[1]) else None; neu = load(st[0] + '_dye' + st[1], (S, S)).mean(-1); out = np.full((S, S, 3), 60, np.float32); any_ = np.zeros((S, S), bool); wv = noise(.7, S, S) * .02 + noise(5, S, S) * .02 + noise(40, S, S) * .025
    for i, (col, pat) in c['dye'].items():
        sf = lab[F[:, 0]] == i; R, hit = raster(F[sf], T[sf], uv, V, (S, S)); col = np.array(col, float) * 255; x, y, z = R[..., 0], R[..., 1], R[..., 2]; a = np.arctan2(z - .3, x)
        k = np.ones((S, S)); base = neu if pat in ('jeans', 'cloth') else sol if sol is not None else neu; b = base / max(1, np.median(base[hit])); 
        if pat == 'cloth': b = np.clip(b, .6, 1.25)
        elif pat == 'jeans': b = b ** 1.1
        else: b = np.clip(gf(b, 1), .93, 1.07) if pat != 'plain' else np.ones_like(b)
        rgb = np.repeat((b * (1 + wv))[..., None], 3, 2) * col
        if pat == 'stripe': al = np.arctan2(z + .1, np.abs(x) - 1.0); rgb *= (1 - .30 * smooth(.1, .5, np.sin(al * 15)))[..., None] * np.array([1, 1, 1.04])
        if pat == 'check': q = (np.sin(y * 9) > .3).astype(float) + (np.sin(a * 22) > .3); rgb *= (1 - .2 * q)[..., None]
        if pat == 'knit': rgb *= (1 + .10 * np.sin(y * 62) + .05 * np.sin(a * 150))[..., None]
        if pat == 'floral':
            u = R[..., :3] / .34; q = np.floor(u); best = np.full((S, S), 9.); kind = np.zeros((S, S)) # small blossoms scattered through space, so the print never stretches or shows a seam
            for o in np.ndindex(3, 3, 3):
                n_ = q + np.array(o) - 1; h_ = [np.modf(np.abs(np.sin(n_ @ np.array(v)) * 43758.5453))[0] for v in ((12.9898, 78.233, 37.719), (39.346, 11.135, 83.155), (73.156, 52.235, 9.151))]; d3 = u - n_ - np.stack(h_, -1); d_ = np.sqrt((d3 ** 2).sum(-1)); r_ = d_ / (.36 + .09 * np.sin(5 * np.arctan2(d3[..., 1], d3[..., 0] + d3[..., 2]))); k_ = r_ < best; best = np.where(k_, r_, best); kind = np.where(k_, h_[0], kind)
            fl = smooth(1.05, .85, best)[..., None]; ce = smooth(.36, .24, best)[..., None]; pc = np.where((kind > .5)[..., None], np.array([.86, .80, .78]) * 255, col * .42); rgb = rgb * (1 - fl * .8) + pc * fl * .8; rgb = rgb * (1 - ce) + np.array([.55, .38, .16]) * 255 * ce
        g = c.get('grime', .25); gr = np.clip(noise(26, S, S) * .5 + noise(8, S, S) * .3 - .5, 0, 1) * g; rgb = rgb * (1 - gr[..., None] * np.array([.35, .42, .55])); out[hit] = rgb[hit]; any_ |= hit
    save(spread(out, any_), c['id'] + '_cloth', 80)
# ---- packing
def split(F, T): # one vertex per (position, uv) pair
    k = F.astype(np.int64).ravel() * 1000003 + T.ravel(); u, i, inv = np.unique(k, return_index=True, return_inverse=True); return F.ravel()[i], T.ravel()[i], inv.reshape(-1, 3)
class Out:
    def __init__(s): s.b = bytearray(); s.parts = []
    def add(s, a): a = np.ascontiguousarray(a); s.b += b'\0' * (-len(s.b) % 4); o = len(s.b); s.b += a.tobytes(); return o
    def part(s, name, mat, P, N, uv, w, idx, M=None, cut=None):
        n = len(P); j = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, j, 1); ww = ww / np.maximum(ww.sum(1, keepdims=True), 1e-6); wi = np.round(ww * 255).astype(int); wi[:, 0] += 255 - wi.sum(1); lo, hi = P.min(0), P.max(0); sc = np.maximum(hi - lo, 1e-6); d = dict(name=name, mat=mat, n=n, ni=idx.size, lo=lo.round(5).tolist(), sc=sc.round(6).tolist())
        d['pos'] = s.add(np.concatenate([np.round((P - lo) / sc * 65535).astype('<u2'), np.zeros((n, 1), '<u2')], 1)); d['nor'] = s.add(np.concatenate([np.round(N * 127).astype('i1'), np.zeros((n, 1), 'i1')], 1)); d['uv'] = s.add(uv.astype('<f2')); d['si'] = s.add(j.astype('u1')); d['sw'] = s.add(wi.astype('u1')); d['idx'] = s.add(idx.astype('<u2') if n < 65536 else idx.astype('<u4'))
        if M is not None: k = max(1e-5, np.abs(M).max()); d['ms'] = round(float(k), 6); d['m'] = [s.add(np.concatenate([np.round(q / k * 127).astype('i1'), np.zeros((n, 1), 'i1')], 1)) for q in M]
        if cut is not None: d['cut'] = s.add(cut.astype('<f4'))
        s.parts.append(d)
EX = 'expression/units/asian/'
MORPH = [[('mouth-open', 1)], [('eye-left-closure', 1), ('eye-right-closure', 1)], [('mouth-corner-puller', 1)], [('eyebrows-left-inner-up', .6), ('eyebrows-right-inner-up', .6), ('eyebrows-left-up', .5), ('eyebrows-right-up', .5)]]
MD = [sum(target(EX + n) * w for n, w in m) for m in MORPH]
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def build(c):
    P = body(c); J = np.array([P[BM['joints'][HEADJ[n]]].mean(0) for n in KEEP]); o = Out(); parts = []; dele = np.zeros(len(P), bool); lowest = P[:13380, 1].min(); bodyF = np.all(FV < 13380, 1)
    def proxy(f, morph=False, tr=None):
        m, a = pack('proxies/' + f + '.pack'); V = fit(m, a, P); F, T = faces(a); M = [fit(m, a, P + d) - V for d in MD] if morph else None; return m, a, V, F, T, M
    def emit(name, mat, V, F, T, uv, w, M=None, cut=None, N=None):
        N = normals(V, F) if N is None else N; vi, ti, ix = split(F, T); q = lambda A: A[vi]; vv.append((V, F)); parts.append((name, mat, q(V), q(N), uv[ti], q(w), ix, None if M is None else [q(m) for m in M], None if cut is None else q(cut)))
    vv = []
    # clothes
    if c.get('outfit'):
        m, a, V, F, T, _ = proxy('outfit_' + c['outfit']); lab = comps(F, len(V)); use = np.isin(lab[F[:, 0]], list(c['dye'])); top = lab; dv = a['deleteVerts']; tops = any(V[lab == i][:, 1].max() > 4 for i in c['dye']); bots = any(V[lab == i][:, 1].min() < -4 for i in c['dye']); r = REG[dv]; dv = dv[np.isin(r, ([2, 4, 5, 6] if tops else []) + ([3, 7, 8, 9] if bots else []))]; dele[dv] = True
        uv = a['uvs'].reshape(-1, 2); uv = uv - np.where((uv < -1e-3) | (uv > 1.001), np.floor(uv), 0); w = fweights(a); k = c.get('loose', 0); n = normals(V, F); V = V + n * k; dye(c, V, F[use], T[use], uv, lab, m); emit('cloth', dict(tex=c['id'] + '_cloth', nor=m['material'].get('normal', '').replace('.jpg', '') or None, ro=c.get('ro', .92), two=1), V, F[use], T[use], uv, w)
    if c.get('shoes'):
        m, a, V, F, T, _ = proxy('shoes_' + c['shoes']); dele[a['deleteVerts']] = True; t = load(m['material']['diffuse'], (512, 512)); g = c.get('shoecol'); t = t if g is None else np.repeat(np.clip(t.mean(-1, keepdims=True) / 90, .25, 1.6), 3, 2) * np.array(g) * 255; save(t, c['id'] + '_shoe', 78); emit('shoes', dict(tex=c['id'] + '_shoe', ro=.5), V, F, T, a['uvs'].reshape(-1, 2), fweights(a)); lowest = V[:, 1].min()
    N = normals(P[:13380], quad(FV[bodyF])); N = np.concatenate([N, np.zeros((len(P) - 13380, 3))]); torso = np.isin(REG, (1, 2, 3, 4, 7))
    # knitted vest and other close garments: a shell pushed off the skin, trimmed by a smooth cut line
    if c.get('singlet'):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; sh = J[KEEP.index('upperarm01.L')]; nk = J[KEEP.index('neck01')]; front = N[:, 2] > 0; arm = np.hypot((x - sh[0] * 1.02) / .9, (y - (sh[1] - .55)) / 1.2) - .72 ; col = np.where(front, np.hypot(x / .85, (y - nk[1] - .3) / 1.45), np.hypot(x / .85, (y - nk[1] - .3) / .95)) - 1.0; hem = y - (J[0][1] - .1); lim = sh[0] * .98 - x; cut = np.minimum.reduce([np.where(y > sh[1] - 1.9, arm, 1), col, hem, np.where((y > sh[1] - .7) | np.isin(REG, (4, 5)), lim, 1), nk[1] + .9 - y]) * .1
        fm = bodyF & np.isin(REG[FV], (0, 1, 2, 3, 4)).all(1) & (cut[FV].max(1) > -.02); f, t = quad(FV[fm]), quad(FT[fm]); V = P.copy(); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); n_ = np.maximum(np.bincount(e[:, 0], minlength=len(P)), 1)
        for _ in range(30): S_ = np.stack([np.bincount(e[:, 0], V[e[:, 1], i], len(P)) for i in range(3)], 1) / n_[:, None]; V = np.where((np.bincount(e[:, 0], minlength=len(P)) > 0)[:, None], V * .5 + S_ * .5, V)
        out_ = np.maximum(((P - V) * N).sum(1), 0) * .75; V = V + N * (out_ + .085 + .09 * smooth(sh[1] - 1.5, J[0][1], y))[:, None]; emit('vest', dict(col=c['singlet'], ro=.9, two=1, weave=1), V, f, t, UV * 14, W, cut=cut); dele |= (cut > .035) & torso & (y > J[0][1] + .3)
    # skirts of coats and aprons: rings hung round both legs, following the thighs
    if c.get('skirt'):
        s = c['skirt']; A = vv[0][0] if vv else P; y0, y1 = s['y0'], s['y1']; nr, na = 16, 48; arc = s.get('arc', 1); R, Wt, uvv = [], [], []; hp = J[KEEP.index('upperleg01.L')]; prev = None
        for i in range(nr + 1):
            k = i / nr; y = y0 + (y1 - y0) * k; q = A[(abs(A[:, 1] - y) < .3) & (abs(A[:, 0]) < 2.6)]; rx = np.abs(q[:, 0]).max(); zf, zb = q[:, 2].max(), q[:, 2].min(); e = np.array([rx, (zf - zb) / 2]); prev = e if prev is None else np.maximum(e, prev * .985); cz = (zf + zb) / 2
            for jn in range(na + 1):
                an = (jn / na - .5) * 2 * np.pi * arc; fold = 1 + k * s.get('flare', .1) + k * .035 * np.sin(an * 9 + 1) + k * .02 * np.sin(an * 17); p = prev + s.get('off', .1); sx, sz = np.sin(an), np.cos(an); sq = (abs(sx) ** 2.6 + abs(sz) ** 2.6) ** (-1 / 2.6); X = np.array([sx * sq * p[0] * fold, y, cz + sz * sq * p[1] * fold]); R.append(X); w = np.zeros(len(KEEP)); lg = smooth(hp[1] + .5, hp[1] - 1.2, y); l = smooth(-1.1, 1.1, X[0]); w[KEEP.index('upperleg01.L')] = lg * l * .92; w[KEEP.index('upperleg01.R')] = lg * (1 - l) * .92; w[0] = 1 - lg * .92; kn = J[KEEP.index('lowerleg01.L')][1]; lw = smooth(kn + .3, kn - 1.5, y) * .75
                for sd, q2 in (('.L', l), ('.R', 1 - l)): v = w[KEEP.index('upperleg01' + sd)] * lw; w[KEEP.index('upperleg01' + sd)] -= v; w[KEEP.index('lowerleg01' + sd)] += v
                Wt.append(w); uvv.append((jn / na * 6 * arc, k * 3))
        F = []; [F.extend([(a := i * (na + 1) + jn, a + na + 1, a + 1), (a + 1, a + na + 1, a + na + 2)]) for i in range(nr) for jn in range(na)]; F = np.array(F); R = np.array(R); emit('skirt', dict(col=s['col'], ro=s.get('ro', .9), two=1, weave=s.get('weave', 1)), R, F, F, np.array(uvv), np.array(Wt))
    # skin that still shows
    show = bodyF & ~dele[FV].all(1); M = [d for d in MD]
    f = show & HM; skin(c, P, N); emit('head', dict(tex=c['id'] + '_head', skin=1, ro=.52), P, quad(FV[f]), quad(FT[f]), (UV - H0) / (H1 - H0), W, M, N=N)
    f = show & ~HM; emit('body', dict(tex=c['id'] + '_skin', skin=1, ro=.58), P, quad(FV[f]), quad(FT[f]), UV, W, M, N=N)
    m, a, V, F, T, _ = proxy('eyes_low-poly'); w = np.zeros((len(V), len(KEEP))); w[V[:, 0] > 0, KEEP.index('eye.L')] = 1; w[V[:, 0] <= 0, KEEP.index('eye.R')] = 1; emit('eyes', dict(tex='eyes', eye=1, ro=.12), V, F, T, a['uvs'].reshape(-1, 2), w)
    m, a, V, F, T, M = proxy('eyelashes_eyelashes0' + str(c.get('lash', 1)), 1); emit('lashes', dict(tex='lash0' + str(c.get('lash', 1)), cut=1, two=1, ro=.8, col=[.03, .025, .02]), V, F, T, a['uvs'].reshape(-1, 2), fweights(a), M)
    if c['id'] not in FACE: m, a, V, F, T, M = proxy('eyebrows_eyebrow' + c.get('brow', '006')); M = [fit(m, a, P + d) - V for d in MD]; emit('brows', dict(tex='brow' + c.get('brow', '006'), cut=1, two=1, ro=.8, col=(np.array(c['hc']) * .6).tolist()), V, F, T, a['uvs'].reshape(-1, 2), fweights(a), M)
    if c.get('teeth'): m, a, V, F, T, M = proxy('teeth_teeth_base', 1); emit('teeth', dict(tex='teeth', ro=.35, col=[.82, .78, .68]), V, F, T, a['uvs'].reshape(-1, 2), fweights(a), M)
    if c.get('hair'): m, a, V, F, T, _ = proxy('hair_' + c['hair']); hn = os.path.splitext(m['material']['diffuse'])[0]; HAIR.add(hn); hw = fweights(a); hc_ = J[KEEP.index('head')] + [0, .9, .1]; V = hc_ + (V - hc_) * np.array(c.get('hs', (1, 1, 1))); emit('hair', dict(tex=hn, hair=1, cut=1, two=1, ro=.5, col=c['hc']), V, F, T, a['uvs'].reshape(-1, 2), hw)
    top = P[np.unique(FV[HM])][:, 1].max(); s = c['h'] / (top - lowest); tr = lambda V: (V - [0, lowest, 0]) * s
    for nm, mt, V, n, u, w, ix, M, cu in parts: o.part(nm, mt, tr(V), n, u, w, ix, None if M is None else [q * s for q in M], cu)
    j = tr(J); head = dict(id=c['id'], h=c['h'], bones=[[n, KEEP.index(PAR2[n]) if PAR2[n] else -1, *j[i].round(5).tolist()] for i, n in enumerate(KEEP)], parts=o.parts); hj = json.dumps(head, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4)
    open(O + c['id'] + '.bin', 'wb').write(struct.pack('<I', len(hj)) + hj + bytes(o.b)); print(c['id'], len(o.b) // 1024, 'KB', sum(p['ni'] for p in o.parts) // 3, 'tris', {p['name']: p['ni'] // 3 for p in o.parts}, flush=True)
PAR2 = {}
for n in KEEP:
    q = PAR[n]
    while q and q not in KEEP: q = PAR[q]
    PAR2[n] = q
HAIR = set()
from cast import CAST
if __name__ == '__main__':
    os.makedirs(O, exist_ok=True); ids = sys.argv[3:]; todo = [c for c in CAST if not ids or c['id'] in ids]
    for c in todo: build(c)
    t = D + 'textures/'
    def rgba(f, o, s=1024, grey=False):
        i = Image.open(t + f).convert('RGBA'); i.thumbnail((s, s), Image.LANCZOS); a = np.asarray(i).astype(np.float32)
        if grey: l = a[..., :3].mean(-1); k = a[..., 3] > 128; l = l / max(1, np.percentile(l[k], 80)) * 190; a = np.concatenate([np.repeat(l[..., None], 3, 2), a[..., 3:]], 2)
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(O + o + '.webp', quality=82, method=5, exact=True)
    rgba('eyes_brown.png', 'eyes', 512); rgba('teeth_teeth_base.png', 'teeth', 256)
    for n in {c.get('lash', 1) for c in CAST}: rgba(f'eyelashes_eyelashes0{n}.png', f'lash0{n}', 256)
    for n in {c.get('brow', '006') for c in CAST}: rgba(f'eyebrows_eyebrow{n}.png', f'brow{n}', 256)
    for n in HAIR: rgba(n + ('_dye.png' if os.path.exists(t + n + '_dye.png') else '.png'), n, 1024, True)
    for c in todo:
        if c.get('outfit') and os.path.exists(t + f"outfit_{c['outfit']}_normal.jpg"): Image.open(t + f"outfit_{c['outfit']}_normal.jpg").convert('RGB').resize((1024, 1024), Image.LANCZOS).save(O + f"outfit_{c['outfit']}_normal.webp", quality=84, method=5)
