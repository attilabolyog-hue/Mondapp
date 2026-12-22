"""A száj geometriája: ICT-FaceKit fej (MIT) + saját nyelv, szájpadlás, garat és metszeti felület.
Világ: cm, x = a beteg bal oldala, y = fel, z = előre. A hangkepzes.js 2D egységei a_z / a_y szerint kerülnek ide (1 egység = 0,058 cm).
Blendertől független (numpy, scipy, opencv, numba), így helyben is kipróbálható."""
import collections, json, os
import numpy as np, numba as nb, cv2
from scipy import sparse, ndimage
from scipy.sparse.linalg import spsolve

E = .058
a_z = lambda x: 10.6 - (x - 68.5) * E
a_y = lambda y: -3.534 - (y - 128.3) * E
def A(P): P = np.asarray(P, float); return np.stack([a_z(P[..., 0]), a_y(P[..., 1])], -1)      # 2D egység -> (z, y) cm
PIV = np.array([1.82, -.547])                                                                    # állkapocsízület (z, y), az ICT jawOpen-ből visszafejtve
JAWDEG = 25.334                                                                                  # ennyi fok az ICT jawOpen = 1
sst = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))
def rotzy(P, deg):                                                                               # nyitás: az elülső pontok lefelé
    P = np.asarray(P, float); a = np.radians(np.asarray(deg, float)); c, s = np.cos(a), np.sin(a); d = P - PIV
    return np.stack([PIV[0] + d[..., 0] * c + d[..., 1] * s, PIV[1] - d[..., 0] * s + d[..., 1] * c], -1)

RESZ = {'arc': (0, 9409), 'fej': (9409, 11248), 'zsak': (11248, 13294), 'iny': (14062, 17039), 'fog': (17039, 21451)}
FOG_U1, FOG_L1 = (18143, 18219), None
SHAPES = ['jawOpen', 'jawForward', 'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthPress', 'mouthRollLower', 'mouthRollUpper', 'mouthSmile', 'mouthStretch', 'mouthLowerDown', 'mouthUpperUp', 'mouthShrugLower', 'mouthShrugUpper', 'mouthDimple']
PAROS = {'mouthPress', 'mouthSmile', 'mouthStretch', 'mouthLowerDown', 'mouthUpperUp', 'mouthDimple'}

def _obj(f, faces=False):
    V, F, FT, UV = [], [], [], []
    for l in open(f):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif faces and l.startswith('vt '): UV.append([float(x) for x in l.split()[1:3]])
        elif faces and l.startswith('f '):
            p = [q.split('/') for q in l.split()[1:]]; F.append([int(q[0]) - 1 for q in p]); FT.append([int(q[1]) - 1 for q in p])
    return (np.array(V), F, FT, np.array(UV)) if faces else np.array(V)

class Ict:
    def __init__(s, mappa):
        s.V, s.F, s.FT, s.UV = _obj(f'{mappa}/generic_neutral_mesh.obj', True); s.D = {}
        for n in SHAPES:
            D = sum(_obj(f'{mappa}/{m}.obj') - s.V for m in ([n + '_L', n + '_R'] if n in PAROS else [n])); s.D[n] = D
        s.V[np.abs(s.V[:, 0]) < 1e-3, 0] = 0
        s.R = {k: [i for i, f in enumerate(s.F) if a <= f[0] < b] for k, (a, b) in RESZ.items()}
        # az állkapocs merev forgásának súlya pontonként (a lineáris alakváltozás helyett, hogy a fogív ne torzuljon)
        zy = s.V[:, [2, 1]]; full = rotzy(zy, JAWDEG) - zy; d = s.D['jawOpen'][:, [2, 1]]
        s.jw = np.clip((d * full).sum(1) / ((full ** 2).sum(1) + 1e-9), 0, 1); s.jw[(full ** 2).sum(1) < .05] = 0
        s.jr = s.D['jawOpen'].copy(); s.jr[:, [2, 1]] -= s.jw[:, None] * full
        full_w = rotzy(zy, JAWDEG * s.jw) - zy; s.jr = s.D['jawOpen'].copy(); s.jr[:, [2, 1]] -= full_w
        L = np.zeros(len(s.V), bool); a, b = RESZ['fog']; L[19247:b] = True; g0, g1 = RESZ['iny']; L[g0:g1] = s.jw[g0:g1] > .5; s.lower = L
        # saját alakváltozás: az ajakzugok behúzása az erősen kerekített magánhangzókhoz (az ICT csücsörítése szélességben kevés, előretolásban sok)
        x, y, z = s.V.T; n = np.arange(len(x)); k = ((n < 9409) | ((n >= RESZ['zsak'][0]) & (n < RESZ['zsak'][1]))) * sst(7.5, 9., z); D = np.zeros_like(s.V); D[:, 0] = -.36 * x * np.exp(-(x / 3.1) ** 2 - ((y + 3.4) / 1.5) ** 2) * k; D[:, 2] = -.26 * np.exp(-(x / 1.7) ** 2 - ((y + 3.4) / 1.1) ** 2) * k; also_ = np.clip(s.jw * 1.6 - .3, 0, 1); D[:, 1] = (.13 * (1 - also_) - .19 * also_) * np.exp(-((np.abs(x) - .85) / .62) ** 2 - ((y + 3.4) / .9) ** 2) * k; D[:, 1] -= .17 * np.exp(-(x / 1.9) ** 2 - ((y + 3.4) / 1.25) ** 2) * k; s.D['kerek'] = D      # a rés legyen kerek, ne ék alakú, és a felső ajak takarja a metszőket
        # rágás: az ICT élharapása helyett 2 mm túlharapás a metszőknél (a hangkepzes.js metszete szerint)
        k = np.clip((s.V[:, 2] - 5) / 5.4, 0, 1) * L * np.where(np.arange(len(s.V)) >= a, 1, s.jw); s.V0 = s.V.copy(); s.V[:, 2] -= .20 * k; s.V[:, 1] += .15 * k
        s._padlas()
        s.lanc = {k: s._lancok(*RESZ[k]) for k in ('arc', 'zsak', 'iny')}
        kezd = {'arc': [(10.82, -2.75), (4.1, -16.79)], 'zsak': [(10.56, -4.06)], 'iny': [(9.83, -5.58), (10.41, -1.17)]}      # a láncok sorrendje és iránya
        for k, KK in kezd.items():
            tav = lambda i, q: np.hypot(*(s.V0[i][[2, 1]] - q)); L = []
            for q in KK: c = min(s.lanc[k], key=lambda c: min(tav(c[0], q), tav(c[-1], q))); L.append(c if tav(c[0], q) < tav(c[-1], q) else c[::-1])
            s.lanc[k] = L
    def _padlas(s):
        """Az ICT szájpadlását a középvonalon pontosan a ROOF görbére illeszti."""
        a, b = RESZ['iny']; V = s.V; idx = np.arange(a, b); up = idx[(s.jw[a:b] < .3)]
        P = V[up]; ora = (P[:, 2] < 10.0) & (P[:, 2] > 4.6) & (P[:, 1] > -2.75) & (np.abs(P[:, 0]) < 2.0)
        m = up[ora & (np.abs(P[:, 0]) < 1e-3)]; m = m[np.argsort(V[m, 2])]; zz, yy = V[m, 2].copy(), V[m, 1].copy()
        q = up[ora]; z = V[q, 2]; d = roof_y(z) - np.interp(z, zz, yy); V[q, 1] += d * np.exp(-(V[q, 0] / 1.15) ** 2) * sst(4.6, 5.2, z) * (1 - sst(9.75, 9.95, z))
    def _lancok(s, a, b):
        adj = collections.defaultdict(set)
        for f in s.F:
            if a <= f[0] < b:
                for p, q in zip(f, f[1:] + f[:1]):
                    if s.V[p, 0] == 0 and s.V[q, 0] == 0: adj[p].add(q); adj[q].add(p)
        out, seen = [], set()
        for st in [p for p in adj if len(adj[p]) == 1]:
            if st in seen: continue
            c = [st]; seen.add(st)
            while (n := [q for q in adj[c[-1]] if q not in seen]): c.append(n[0]); seen.add(n[0])
            out.append(c)
        return out
    def poz(s, w, jaw):
        """w: ajaksúlyok, jaw: fok. A teljes háló pontjai."""
        X = s.V + sum(v * s.D[k] for k, v in w.items() if v and k in s.D); X = X + s.jr * (jaw / JAWDEG)
        X[:, [2, 1]] = rotzy(X[:, [2, 1]], jaw * s.jw); return X
    def tris(s, nev, felul=None):
        T = []
        for i in s.R[nev]:
            f = s.F[i]
            if felul is not None and not felul(f): continue
            for k in range(1, len(f) - 1): T.append((f[0], f[k], f[k + 1]))
        return np.array(T)

# ---------- 2D középvonal (hangkepzes.js / szaj3d.js) ----------
ROOF = np.array([[68.5, 128.3], [71, 124], [73, 119], [76, 114], [78.5, 110], [81, 104.5], [85, 102.5], [89, 99], [96, 93.5], [118, 87.5], [145, 88.5], [161, 93.5], [176, 97], [186, 99]])
_R = A(ROOF)[::-1]
roof_y = lambda z: np.interp(z, _R[:, 0], _R[:, 1])
FLOOR = [[176, 198, 0], [162, 200, .4], [135, 190, .7], [106, 180, .9], [97, 163, 1]]
VEL_UP = np.array([[159, 81.6], [176, 79.5], [189, 83.5], [196.8, 91], [192, 97.5], [186, 99.5], [176, 97], [159, 92.9]])
VEL_DOWN = np.array([[159, 81.6], [173, 88], [181, 102], [185.5, 117], [182.5, 125.5], [177, 119], [170, 105], [159, 92.9]])
WALL = np.array([[191, 79], [196, 92], [198, 125], [198, 165], [196.5, 205], [194.5, 232], [193.5, 300]])

def crw(t): a, b = t * t, t ** 3; return np.stack([(-t + 2 * a - b) / 2, (2 - 5 * a + 3 * b) / 2, (t + 4 * a - 3 * b) / 2, (b - a) / 2], -1)
def cr(P, u, closed=False):
    P = np.asarray(P, float); n = len(P); u = np.asarray(u, float); k = np.floor(u).astype(int)
    if not closed: k = np.clip(k, 0, n - 2)
    w = crw(u - k); g = (lambda i: P[i % n]) if closed else (lambda i: P[np.clip(i, 0, n - 1)])
    return sum(w[..., m, None] * g(k + m - 1) for m in range(4))
def smooth(P, k=8, closed=False): n = len(P); return cr(P, np.arange(0, n if closed else n - 1 + 1e-9, 1 / k), closed)

# ---------- raszteres segédtérképek a nyelv érintkezéséhez ----------
@nb.njit(cache=True)
def _low(P, T, W, H, out):                                       # képpontonként a legkisebb P[:,2]
    for t in range(T.shape[0]):
        a, b, c = T[t]; x0, y0, z0 = P[a]; x1, y1, z1 = P[b]; x2, y2, z2 = P[c]; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for j in range(max(0, int(min(y0, y1, y2))), min(H - 1, int(max(y0, y1, y2)) + 1) + 1):
            for i in range(max(0, int(min(x0, x1, x2))), min(W - 1, int(max(x0, x1, x2)) + 1) + 1):
                w1 = ((i - x0) * (y2 - y0) - (x2 - x0) * (j - y0)) / d; w2 = ((x1 - x0) * (j - y0) - (i - x0) * (y1 - y0)) / d
                if w1 < -1e-6 or w2 < -1e-6 or w1 + w2 > 1 + 1e-6: continue
                z = z0 + w1 * (z1 - z0) + w2 * (z2 - z0)
                if z < out[j, i]: out[j, i] = z

RS = 40.                                                          # képpont / cm
def fel_terkep(X, T):                                             # H(x, z): a felső íny, szájpadlás és fogak legalsó pontja
    W, H = int(3.6 * RS), int(8 * RS); o = np.full((H, W), 9.); P = np.stack([np.abs(X[:, 0]) * RS, (X[:, 2] - 4) * RS, X[:, 1]], 1); _low(P, T, W, H, o)
    return o
def oldal_terkep(X, T):                                           # Xmax(y, z): a középvonaltól az első fal
    T = T[np.abs(X[T][:, :, 0]).mean(1) > .95]                     # a metszőket az eleje_terkep kezeli
    W, H = int(8 * RS), int(7 * RS); o = np.full((H, W), 9.); P = np.stack([(X[:, 2] - 3) * RS, (X[:, 1] + 7) * RS, np.abs(X[:, 0])], 1); _low(P, T, W, H, o)
    return ndimage.minimum_filter(o, 3)
def eleje_terkep(X, T):                                          # Zmax(x, y): a fogak és az íny nyelv felőli oldala elöl
    c = X[T].mean(1); T = T[(c[:, 2] > 8.3)]; W, H = int(2.6 * RS), int(7 * RS); o = np.full((H, W), 99.); P = np.stack([np.abs(X[:, 0]) * RS, (X[:, 1] + 7) * RS, X[:, 2]], 1); _low(P, T, W, H, o)
    o[:, :int(.3 * RS)] = o[:, :int(.3 * RS)].min(1, keepdims=True); o = ndimage.minimum_filter(o, 3)
    y = np.arange(H) / RS - 7; k = (sst(-3.36, -3.26, y) * sst(-1.35, -1.55, y))[:, None] * sst(.75, .35, np.arange(W) / RS)[None]; q = np.argsort(_R[-9:, 1]); return np.where(k > 0, np.minimum(o, 12) * (1 - k) + (np.interp(y, _R[-9:, 1][q], _R[-9:, 0][q])[:, None] + .02) * k, o)      # középen a ROOF görbe a mérce: ott pontosan odaér a nyelv
def elore(P, ZL, r=.10):                                          # a nyelv pontjai nem mehetnek a fogakba: lágy korlát
    y, x, z = P[..., 1], np.abs(P[..., 0]), P[..., 2]; lim = _minta(ZL, x * RS, (y + 7) * RS); lim = np.where(lim > 20, 99., lim) - .03; d = lim - z; P = P.copy(); P[..., 2] = np.where(d < r, lim - r * np.exp(np.clip(d / r - 1, -30, 0)), z); return P
def _minta(M, u, v): return ndimage.map_coordinates(M, [np.clip(v, 0, M.shape[0] - 1), np.clip(u, 0, M.shape[1] - 1)], order=1)

# ---------- a nyelv ----------
NA, NK = 72, 56                                                   # bordák a hegytől a gyökig, pontok körben
def szeles(l, tip):                                                # félszélesség (cm) a hegytől mért ívhossz szerint: lekerekített hegy, legszélesebb a zápfogaknál
    a = 1.9 / max(tip, .5); return np.where(l < a, 1.62 * np.sqrt(np.clip(1 - (1 - l / a) ** 2, 0, 1)), 1.62 + np.interp(l, [a, a + 2.2, 7, 8.6, 10.5], [0, .30, .32, .1, -.2]))
EDGE = np.array([[0, .5], [.5, .5], [1.2, .42], [2.2, .30], [3.4, .26], [5, .27], [6, .32], [7, .4]])   # a nyelv pereme: a felszíntől mért mélység aránya
def nyelv_kozep(v, ZL=None):
    """A középvonal felső és alsó görbéje bordánként, (z, y) cm."""
    jaw = v[0]; P = [rotzy(A(v[10 + i * 3:12 + i * 3]), jaw * v[12 + i * 3]) for i in range(8)]
    F = [rotzy(A(f[:2]), jaw * f[2]) for f in FLOOR]; loop = np.array(P[:7] + F + [P[7]])
    s = np.linspace(0, 1, NA); u = 7 * s ** 1.45; uu = np.linspace(0, 13, 1301); C = cr(loop, uu, True)       # sűrű zárt körvonal
    # a hegy lekerekítése: simítás az ívhossz mentén, csak a hegy körül, a hegy helyét megtartva
    d = np.minimum(uu, 13 - uu); w = np.exp(-(d / .34) ** 2)[:, None]; G = ndimage.gaussian_filter1d(C[:-1], 17, axis=0, mode='wrap'); G = np.vstack([G, G[:1]])
    ki = loop[0] - G[0]; C = C * (1 - w) + (G + ki) * w
    at = lambda q: np.stack([np.interp(q, uu, C[:, k]) for k in (0, 1)], -1); a, b = at(u), at(13 - 6 * s ** 1.12)
    # felemelt hegynél a szabad nyelvpenge valódi vastagságú (kb. 7-9 mm), nem lemez
    if v[12] < 1:
        q = ((1 - sst(2., 3., u)) * (1 - v[12]))[:, None]; a = a * (1 - q) + cr(np.array(P[:7]), np.minimum(u, 6)) * q; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]; r = .34; m = np.where(l < r, 2 * np.sqrt(np.clip(r * r - (r - l) ** 2, 0, None)), 2 * r + .50 * (l - r)); aa = ndimage.gaussian_filter1d(a, 2., axis=0, mode='nearest'); t = np.gradient(aa, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
        no = np.stack([-t[:, 1], t[:, 0]], -1); k = ((1 - sst(.9, 2.9, l)) * (1 - v[12]))[:, None]; b = b * (1 - k) + (a + no * m[:, None]) * k                # az alsó felszín a fonetikai felső görbe párhuzamosa, lekerekített heggyel
        for _ in range(4): b[1:-1] = (b[:-2] + 2 * b[1:-1] + b[2:]) / 4
        w = (sst(.15, .6, l) * (1 - sst(2.2, 3.2, l)))[:, None]; b = b * (1 - w) + ndimage.gaussian_filter1d(b, 4., axis=0, mode='nearest') * w
    if ZL is not None:
        Q = np.vstack([b[::-1], a[1:]]); M3 = lambda q: np.stack([np.zeros(len(q)), q[:, 1], q[:, 0]], -1)
        for _ in range(3): d = elore(M3(Q), ZL)[:, 2] - Q[:, 0]; Q[:, 0] += np.minimum(d, ndimage.gaussian_filter1d(d, 2.5))       # csak az eltolást simítjuk, a hegy vastagsága megmarad
        b, a = Q[:NA][::-1], Q[NA - 1:]
    return u, a, b

def nyelv(v, H=None, XM=None, ZL=None, kozel=1.):
    """A nyelv zárt hálója: (pontok, UV) rács [NA, NK]. kozel: a néző felőli oldal szélessége (oldalnézetben keskenyebb)."""
    side, gr, tip = v[8], v[7], v[9]; u, a, b = nyelv_kozep(v, ZL); L = np.linalg.norm(b - a, axis=1); n = (a - b) / (L[:, None] + 1e-9)
    n[0] = n[1]; W = szeles(np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))], tip); e = np.interp(u, EDGE[:, 0], EDGE[:, 1])
    if v[12] < 1: W = W * (1 - (.34 if side < 0 else .14) * (1 - v[12]) * (1 - sst(.4, 3.4, np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))])))      # a felemelt nyelvhegy keskenyebb; az l-nél a két oldala szabad
    if side < 0: W = W * (1 + .16 * side * np.exp(-((u - 1.6) / 1.6) ** 2))
    ph = np.arange(NK) / NK * 2 * np.pi                            # 0 fent középen, pi/2 közeli (+x) perem, pi lent, 3pi/2 távoli perem
    sn, cs = np.sin(ph), np.cos(ph); top = cs >= 0
    ex = np.where(top, 2 / 2.5, 2 / 1.9); X = np.sign(sn) * np.abs(sn) ** ex * np.ones((NA, 1)); kozel = kozel if kozel >= .99 else kozel * (1 - .97 * sst(5.6, 6.9, u))[:, None]; X = X * W[:, None] * np.where(sn > 0, kozel, 1.); felv = np.ndim(kozel) > 0
    alj = np.ones((NA, NK))
    if felv:                                                        # metszetben a közeli fél csak a szabad nyelvtest: alul visszahajlik a síkba, alatta az izom metszete látszik
        ph2 = np.where((ph > np.pi / 2) & (ph < np.pi), np.pi / 2 + (ph - np.pi / 2) * (NK / 4) / (NK / 4 - 1), ph); sn, cs = np.sin(ph2), np.cos(ph2); kz = (ph > 0) & (ph < np.pi - 1e-6)
        X[:, kz] = ((np.abs(sn) ** ex)[None] * W[:, None] * kozel)[:, kz]; alj[:, kz] = np.interp(u, [0, .5, 1.3, 2.2, 3.6, 5, 6, 7], [1, 1, .86, .62, .50, .50, .55, .7])[:, None]; X[:, NK // 2 - 1] = -.02
    dep = np.where(top, e[:, None] * (1 - np.abs(cs) ** (2 / 2.2)), e[:, None] + (alj - e[:, None]) * np.abs(cs)) * L[:, None]
    P = np.empty((NA, NK, 3)); P[..., 0] = X; P[..., 2] = a[:, None, 0] - n[:, None, 0] * dep; P[..., 1] = a[:, None, 1] - n[:, None, 1] * dep
    ax = np.abs(X); far = (X <= 0) | (not felv); tw = sst(-.25, .35, cs)      # tw: mennyire felső felszín
    # középbarázda (enyhe, mindig) és oldalsó perem
    mid = np.exp(-(ax / .16) ** 2); body = np.interp(u, [.6, 1.6, 4.6, 6], [0, 1, 1, .4])[:, None]
    P[..., 1] += .035 * body * tw * (1 - mid) * np.exp(-(ax / .7) ** 2)
    if H is not None:
        z = P[..., 2]; hm = _minta(H, ax * RS, (z - 4) * RS); hr = roof_y(z) - np.clip(ax / 1.9, 0, 1.2) ** 2.6 * .95
        k = 1 - sst(4.7, 5.3, z); hm = np.where(hm > 5, hr, hm); q = sst(9.4, 9.6, z) * sst(.8, .4, ax); hm = hm * (1 - q) + np.maximum(hm, roof_y(z)) * q; roof = hm * (1 - k) + hr * k          # hátul a lágy szájpad
        zone = np.interp(u, [0, .15, .6, 4.4, 5.6] if tip > .99 else [0, .9, 2.0, 4.4, 5.6], [0, .6, 1, 1, 0])[:, None]
        g0, gw = (.55 * (1 - gr) + .14 * gr, .30) if gr > 0 else (.75, .75)                        # vályú: a perem már a közép mellett felér
        if side > 0:
            kont = sst(g0, g0 + gw, ax) * tw * zone * far * min(1, side); gap = roof - .015 - P[..., 1]
            P[..., 1] += gap * kont * (1 - sst(.9, 1.6, gap))
        if side < 0: P[..., 1] += side * .42 * sst(.35, 1.1, ax) * tw * np.interp(u, [0, .5, 3, 4.5], [.3, 1, 1, 0])[:, None]
        lim = roof - .012; P[..., 1] = np.where(tw > .02, np.minimum(P[..., 1], lim), P[..., 1])
    if XM is not None:
        m = _minta(XM, (P[..., 2] - 3) * RS, (P[..., 1] + 7) * RS); m = np.where(m > 5, 2.4, np.maximum(m - .03, .25)); ok = (P[..., 2] > 4.6) & (ax > .3)
        P[..., 0] = np.where(ok & far, np.sign(X) * np.minimum(ax, m), P[..., 0])
    if v[12] < 1:                                                   # felemelt hegynél látszik a nyelvfék: keskeny redő az alsó felszín közepén
        fek = .17 * (1 - v[12]) * np.interp(u, [.35, .9, 2.2, 3.2], [0, 1, 1, 0])[:, None] * np.exp(-(X / .20) ** 2) * (cs < -.5); P[..., 1] -= n[:, None, 1] * fek; P[..., 2] -= n[:, None, 0] * fek
    if ZL is not None: P = elore(P, ZL)
    # simítás a rácson (a középvonal felső pontjai rögzítve: ez a fonetikai mérce)
    fix = P[:, 0].copy(); hf = P[:, NK // 2].copy(); hk = (1 - v[12]) * np.interp(u, [0, 1.4, 2.4], [1, 1, 0])[:, None] if v[12] < 1 else 0.
    for _ in range(6):
        Q = P.copy(); Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; Q = (np.roll(Q, 1, 1) + 2 * Q + np.roll(Q, -1, 1)) / 4; Q[0] = P[0]; P = Q
        P[:, 0, 1] = fix[:, 1]; P[:, 0, 2] = fix[:, 2]; P[:, 0, 0] = 0; P[:, NK // 2] = P[:, NK // 2] * (1 - hk) + hf * hk
        if felv: P[:, NK // 2 - 1, 0] = -.02
        if H is not None: P[:, 0, 1] = np.minimum(P[:, 0, 1], roof_y(P[:, 0, 2]) - .012)
    # UV: ívhossz a középvonalon és oldalra, cm (a nyelvvel együtt mozgó mintázathoz)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]; l = l / l[-1] * 9.6; U = np.repeat(l[:, None], NK, 1); r = np.linspace(-1, 1, NK, endpoint=False)
    VV = np.where(ph <= np.pi, ph, ph - 2 * np.pi) / np.pi * np.interp(l, [0, .3, 1.2, 4], [.6, 2.2, 3.4, 4.4])[:, None]
    return P, np.stack([U, VV], -1)
def racs_lapok(n, k): i, j = np.meshgrid(np.arange(n - 1), np.arange(k), indexing='ij'); a = i * k + j; b = i * k + (j + 1) % k; return np.stack([a, b, b + k, a + k], -1).reshape(-1, 4)
def racs(n, k): i, j = np.meshgrid(np.arange(n - 1), np.arange(k - 1), indexing='ij'); a = i * k + j; return np.stack([a, a + 1, a + k + 1, a + k], -1).reshape(-1, 4)

# ---------- metszeti felület (a fej középsíkja) ----------
KR, KZ, KY = 110, 13.8, 2.6                                       # képpont/cm; a vászon bal felső sarka (z, y)
KW, KH = int(12.6 * KR), int(14.4 * KR)
def px(P): P = np.asarray(P, float); return np.stack([(KZ - P[..., 0]) * KR, (KY - P[..., 1]) * KR], -1)
def polg(*Q, w=KW, h=KH, s=1.):
    m = np.zeros((h, w), np.uint8)
    for P in Q: cv2.fillPoly(m, [np.round(np.clip(px(P) * s, -200, w + 200) * 16).astype(np.int32)], 1, cv2.LINE_8, 4)
    return m
def sdf(m): return (cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)) / KR        # cm, belül +
def vonal(P, k=8): return smooth(P, k)
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255

# a gége, a gerinc és az orrüreg cm-ben, az ICT nyakához igazítva
GEGE_E = np.array([[4.36, -7.62], [4.52, -7.95], [4.62, -8.35], [4.66, -8.8], [4.62, -9.2], [4.40, -9.42], [4.58, -9.62], [4.62, -10.1], [4.52, -10.7], [4.40, -11.3], [4.3, -12.4]])       # légút eleje a gégefedő tövétől
EPI = np.array([[4.40, -8.05], [4.42, -7.5], [4.22, -7.0], [3.92, -6.62], [3.80, -6.66], [3.98, -7.05], [4.12, -7.5], [4.18, -8.0], [4.28, -8.3]])
ARY = np.array([[3.35, -8.9], [3.62, -9.05], [3.72, -9.35], [3.62, -9.6], [3.5, -10.2], [3.42, -11.3], [3.4, -12.4]])                                                                      # hátsó fal a gégénél
ORR = np.array([[11.92, -.72], [12.18, -.30], [12.02, .22], [11.45, .72], [10.6, 1.12], [9.4, 1.42], [7.9, 1.5], [6.4, 1.3], [5.2, .85], [4.1, .15], [3.55, -.5]])                              # orrüreg teteje elölről az orrgaratig
PADLO = np.array([[11.75, -.86], [11.2, -.98], [10.2, -.92], [9.2, -.86], [7.6, -.74], [5.9, -.70], [5.25, -.72]])

def hatar(P): Q = P.copy(); Q[1:-1] = (P[:-2] + 4 * P[1:-1] + P[2:]) / 6; return Q                 # a felosztott háló széle (B-spline), hogy a vágás pontosan illeszkedjen
def felso_lanc(ict, X):
    a, b = ict.lanc['arc'][0], ict.lanc['arc'][1]; return X[a][:, [2, 1]], X[b][:, [2, 1]]
def metszet(ict, X, v, ZL=None):
    """Szín + magasság + maszk a középsíkra; az áttetsző rész a légút. Visszaad: rgb (0..1), alfa, magasság (cm), légút-maszk."""
    jaw, vel = v[0], v[6]; J = lambda P, w=1.: rotzy(P, jaw * w)
    up, lo = felso_lanc(ict, X); zs = X[ict.lanc['zsak'][0]][:, [2, 1]]; g1, g2 = (X[c][:, [2, 1]] for c in ict.lanc['iny'])
    up, lo, zs, g1, g2 = map(hatar, (up, lo, zs, g1, g2))
    iu, il = up[:20, 1].argmin(), len(lo) - 25 + lo[-25:, 1].argmax()                          # az ajkak élei
    fejp = np.vstack([smooth(np.vstack([up[iu:]])[::-1], 4), smooth(lo[:il + 1][::-1], 4), [[-6, -17], [-6, 12]]])
    # a szájüreg körvonala: felső ajak belül -> felső íny -> szájpadlás -> lágy szájpad -> garat -> gége -> szájfenék -> alsó íny -> alsó ajak
    ku = int(np.argmin(np.abs(zs[-12:, 1] - g2[0, 1])) + len(zs) - 12); kl = int(np.argmin(np.hypot(*(zs[:12] - g1[0]).T)))
    crest = 9; pal = np.vstack([g2[:crest + 1], g2[crest + 1:][(g2[crest + 1:, 0] > 5.35) & (np.arange(len(g2) - crest - 1) < 14)]])
    V8 = A(VEL_UP) * (1 - vel) + A(VEL_DOWN) * vel; vu, vl = smooth(V8[[0, 1, 2, 3]], 8), smooth(V8[[7, 6, 5, 4, 3]], 8)
    wall = smooth(A(WALL)[:6], 6); wall = wall[wall[:, 1] > -8.6]
    talp = J(A(np.array(FLOOR)[:, :2]), np.array(FLOOR)[:, 2]); talp = smooth(talp, 6)
    g1f = g1[:19]                                                   # labialis íny -> él -> lingualis íny
    also = np.vstack([smooth(ARY, 5), smooth(GEGE_E[1:], 5)[::-1], smooth(EPI[1:][::-1], 5), [[4.50, -7.70]], talp])
    szaj = np.vstack([up[:iu + 1][::-1], zs[ku:][::-1], pal, vl, [V8[3]], wall, also, g1f[::-1], zs[:kl + 1][::-1], lo[il:][::-1]])
    orr = np.vstack([smooth(ORR, 6), [[3.45, -1.0]], wall[(wall[:, 1] < -.9) & (wall[:, 1] > V8[3, 1])], vu[::-1], PADLO[::-1]])
    ny = [szaj, orr]
    if vel > .02: ny.append(np.vstack([wall, [V8[4]], vl[::-1][:3], V8[[3]], vu[::-1][:14], [[3.5, -.8]]]))
    fej = polg(fejp); ureg = polg(*ny); velm = polg(np.vstack([vu, vl[::-1]])); ureg[velm > 0] = 0; epm = polg(smooth(EPI, 6, True)); ureg[epm > 0] = 0
    ny_ = nyelv_kozep(v, ZL); b_ = ny_[2]; b_ = b_[(b_[:, 1] < g1f[-1, 1] + .05) & (b_[:, 0] > 7.2)]                     # szájfenék: a nyelv töve és az állcsont között nem maradhat rés
    if len(b_) > 1: ureg[polg(np.vstack([g1f[-1:], b_, talp[talp[:, 0] > b_[-1, 0]]])) > 0] = 0
    szov = fej & (1 - ureg); return dict(ny=ny_, iu=iu, il=il, szaj=szaj, orr=orr, fejp=fejp, fej=fej, ureg=ureg, szov=szov, velm=velm, epm=epm, talp=talp, up=up, lo=lo, V8=V8, pal=pal, g1f=g1f)

# ---------- a metszeti felület festése (nyugodt, tompa színek) ----------
SZIN = dict(bor='#e2ab8d', zsir='#f1d2b6', izom='#cd8c80', csont='#f4e8cf', kereg='#dcc59c', nyh='#bf625f', nyelvh='#b64a55', nyelvi='#d98683', porc='#dbe3e4', fog='#fcfbf5', dentin='#f3e7cb', bel='#d99a86', korong='#d9d6c4', ajak='#c4605f', velum='#d58b83')
SZIN = {k: rgb(v) for k, v in SZIN.items()}
BONE = np.array([[66.5, 95], [78, 92], [92, 88.2], [120, 82.6], [148, 82], [159, 83.6], [160.5, 87], [158, 90.6], [145, 86.6], [118, 85.6], [97, 91.2], [90, 96.8], [86, 100.4], [81.5, 102.4], [76, 102.5], [70, 101.5], [67, 99]])
ALLCS = np.array([[10.30, -4.35], [10.16, -4.9], [10.02, -5.4], [10.10, -5.95], [10.34, -6.5], [10.24, -7.1], [9.82, -7.5], [9.2, -7.52], [8.78, -7.1], [8.68, -6.4], [8.78, -5.7], [9.12, -5.05], [9.50, -4.62], [9.80, -4.35]])
CSONTOK = [np.array(p, float) for p in (
    [[9.6, 1.78], [7.9, 1.86], [6.3, 1.66], [5.0, 1.16], [3.85, .42], [3.15, -.42], [2.6, -.72], [2.1, -.4], [2.5, .7], [3.6, 1.9], [5.2, 2.9], [9.4, 3.1]],            # koponyaalap
    [[11.75, 1.55], [11.35, 1.35], [10.6, 1.75], [10.2, 2.9], [10.9, 3.1]],                                                                                            # orrcsont
    [[2.78, -1.62], [2.86, -1.95], [2.74, -2.3], [2.46, -2.36], [2.3, -2.0], [2.4, -1.62]],                                                                            # C1 elülső ív
    [[1.95, -1.2], [2.12, -1.9], [2.2, -2.7], [2.62, -3.3], [2.72, -4.0], [2.62, -4.6], [1.9, -4.7], [1.05, -4.62], [1.1, -3.4], [1.3, -2.2], [1.45, -1.25]],          # C2 a foggal
    [[2.66, -4.96], [2.58, -5.6], [2.70, -6.22], [1.9, -6.34], [1.02, -6.24], [1.06, -5.6], [1.0, -4.96], [1.9, -5.02]],
    [[2.70, -6.58], [2.60, -7.2], [2.70, -7.84], [1.9, -7.96], [1.0, -7.86], [1.04, -7.2], [1.0, -6.58], [1.9, -6.66]],
    [[2.68, -8.2], [2.58, -8.8], [2.66, -9.44], [1.9, -9.56], [.98, -9.46], [1.0, -8.8], [.98, -8.2], [1.9, -8.28]],
    [[2.64, -9.8], [2.54, -10.4], [2.6, -11.0], [1.9, -11.1], [.96, -11.0], [.98, -10.4], [.96, -9.8], [1.9, -9.88]])]
KORONG = [np.array([[2.66, y], [2.66, y - .30], [1.0, y - .28], [1.0, y - .02]]) for y in (-4.66, -6.28, -7.9, -9.5)]
NYCS = np.array([[5.62, -7.86], [5.60, -8.2], [5.36, -8.42], [5.16, -8.28], [5.2, -7.96], [5.4, -7.78]])
PORC = [np.array(p, float) for p in ([[5.02, -8.8], [5.16, -9.25], [5.06, -9.75], [4.86, -10.1], [4.78, -9.7], [4.82, -9.2]], [[3.36, -9.3], [3.44, -9.9], [3.3, -10.9], [3.05, -10.8], [3.06, -9.7]], [[12.72, -.02], [12.62, .5], [12.28, .72], [12.4, .2], [12.42, -.28]])]
_rng = np.random.default_rng(7)
def zaj(sig, seed=0): g = np.random.default_rng(seed).standard_normal((KH // 2, KW // 2)); g = ndimage.gaussian_filter(g, sig / 2); g = cv2.resize(g, (KW, KH), interpolation=cv2.INTER_CUBIC); return g / g.std()
_Z = {}
def Zz(s, k=0): return _Z.setdefault((s, k), zaj(s, k + 11))
YY, ZZ = np.mgrid[0:KH, 0:KW]; ZZ = KZ - ZZ / KR; YY = KY - YY / KR

LAB = np.array([[0, .035], [.03, .075], [.10, .125], [.20, .18], [.32, .225], [.42, .24], [.55, .215], [.70, .165], [.85, .105], [.95, .05], [1, 0]])
LIN = np.array([[.96, -.05], [.86, -.115], [.72, -.19], [.60, -.25], [.50, -.30], [.43, -.315], [.36, -.28], [.27, -.18], [.17, -.105], [.08, -.07], [.02, -.045]])
def metszofog(el, cs, sl=1.12, sn=1.12):
    """Metszőfog hosszmetszete a rágóéltől a gyökércsúcsig: körvonal, dentin, fogbél (z, y)."""
    t = cs - el; L = np.linalg.norm(t); n = np.array([t[1], -t[0]]) / L; n = n if n[0] > 0 else -n; f = lambda q: smooth(el + t * q[:, :1] + n * q[:, 1:] * np.where(q[:, 1:] > 0, sl, sn), 6, True)
    zs = lambda q: q[:, 1] - np.sign(q[:, 1]) * np.minimum(np.abs(q[:, 1]) * .8, .085 * np.clip((.47 - q[:, 0]) / .16, 0, 1)); a, b = LAB.copy(), LIN.copy(); a[:, 1] = zs(LAB); b[:, 1] = zs(LIN); a[:, 0] = np.maximum(a[:, 0], .055); b[:, 0] = np.maximum(b[:, 0], .065)
    w = np.array([[.20, .004], [.28, .04], [.42, .05], [.62, .034], [.80, .022], [.97, .010]]); k = np.interp(w[:, 0], LAB[:, 0], LAB[:, 1]) * .5 + np.interp(w[:, 0], LIN[::-1, 0], LIN[::-1, 1]) * .5
    return f(np.vstack([LAB, LIN])), f(np.vstack([a[1:], b[:-1]])), f(np.vstack([np.c_[w[:, 0], k + w[:, 1]], np.c_[w[:, 0], k - w[:, 1]][::-1]]))
def fest(ict, X, v, m, vagott=True, T_fog=None):
    """rgb, alfa, magasság a metszeti síkra. m: metszet(...) eredménye. vagott: a nyelv is metszetben."""
    jaw = v[0]; szov = m['szov'].copy(); J = lambda P: rotzy(P, jaw)
    u, a, b = m['ny']; nyp = np.vstack([a, b[::-1]]); nym = polg(nyp) & m['fej']
    fogm, dent, belm = np.zeros_like(szov), np.zeros_like(szov), np.zeros_like(szov)
    for fel in (0, 1):                                                # a két középső metsző
        q = X[np.unique(T_fog[(ict.jw[T_fog[:, 0]] < .5) == bool(fel)])][:, [2, 1]]; o = q[:, 1].argsort(); n7 = max(3, len(q) // 9); el, cs = (q[o[:n7]].mean(0), q[o[-n7:]].mean(0))[::1 if fel else -1]; t = cs - el; L = np.linalg.norm(t); t /= L; el = el - t * max(0, -((q - el) @ t).min()); nn = np.array([t[1], -t[0]]); nn = nn if nn[0] > 0 else -nn; e_ = (q - el) @ nn
        k1, k2, k3 = metszofog(el, el + t * L * (.86 if fel else .96), e_.max() / .24 * .94, -e_.min() / .315 * .94); fogm |= polg(k1); dent |= polg(k2); belm |= polg(k3)
    nym[fogm > 0] = 0
    talpm = np.zeros_like(szov); mask = szov | fogm | (nym if vagott else talpm); lyuk = cv2.morphologyEx(szov | nym, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)) & (YY < -5.3) & (ZZ > 4.6) & (ZZ < 9.6); szov |= lyuk.astype(np.uint8) & (1 - nym); mask |= szov
    ds = sdf(szov); C = np.ones((KH, KW, 3)) * SZIN['zsir']; h = np.zeros((KH, KW))
    def rak(C, d, col, w=.012, a=1.): k = (sst(-w, w, d) * a)[..., None]; return C * (1 - k) + col * k
    # bőr: a külső körvonal mentén; nyálkahártya: a légút mentén
    dfej = sdf(m['fej']); dl = sdf(m['ureg'] & (1 - nym) & (1 - fogm) & (1 - lyuk.astype(np.uint8))); C *= (1 + .012 * Zz(7) + .010 * Zz(26))[..., None]
    izomaj = sst(.20, .34, ds) * sst(10.7, 11.0, ZZ) * sst(-1.0, -1.7, YY) * sst(-5.1, -4.5, YY); C = C * (1 - .55 * izomaj[..., None]) + SZIN['izom'] * .55 * izomaj[..., None]
    gh = sdf(polg(smooth(np.vstack([J([[8.76, -6.75], [8.72, -7.2]]), rotzy([[7.0, -7.72]], jaw * .5), [[5.62, -8.12], [5.6, -7.86]], rotzy([[7.0, -7.22]], jaw * .5)]), 6, True))); C = rak(C, gh, SZIN['izom'] * (1 + .03 * np.sin((YY + .25 * ZZ) * 70))[..., None], .05, .75)
    pv = sdf(polg(np.array([[3.1, -1.0], [2.9, -3], [2.86, -6], [2.86, -9], [2.8, -12], [2.62, -12], [2.66, -6], [2.7, -3], [2.86, -1.2]]))); C = rak(C, pv, SZIN['izom'], .05, .6)
    # a bőr alatti réteg
    k = (sst(.085, .045, dfej))[..., None]; C = C * (1 - k) + SZIN['bor'] * k
    # csontok, porcok
    for P in [A(BONE), J(ALLCS)] + CSONTOK + [NYCS]:
        d = sdf(polg(smooth(P, 6, True)) & szov); C = rak(C, d, SZIN['kereg']); C = rak(C, d - .075, SZIN['csont'] * (1 + .013 * Zz(4, 3))[..., None], .03); h += .022 * sst(0, .06, d)
    for P in KORONG: d = sdf(polg(P)); C = rak(C, d, SZIN['korong'], .03); h += .01 * sst(0, .05, d)
    for P in PORC + [EPI]: d = sdf(polg(smooth(P, 6, True)) & szov); d = d - (.055 if P is EPI else 0); C = rak(C, d, SZIN['porc'], .02); h += .015 * sst(0, .05, d)
    dv = sdf(m['velm']); C = rak(C, dv, SZIN['velum'] * (1 + .015 * Zz(9, 5))[..., None], .03)
    if vagott:                                                        # a nyelv metszete: legyezőszerű izomrost, sötétebb nyálkahártya
        dn = sdf(nym); q = J(np.array([8.74, -6.5])); an = np.arctan2(YY - q[1], ZZ - q[0]) + .03 * Zz(30, 2); r = np.hypot(YY - q[1], ZZ - q[0])
        rost = np.sin(an * 84) * .5 + np.sin(an * 47 + 1) * .5; f = 1 + .030 * rost * sst(.5, 1.6, r) + .012 * Zz(6, 9)
        nc = SZIN['nyelvi'] * f[..., None]; C = rak(C, dn, nc, .02)
        k = sst(.17, .07, dn) * nym * sst(-.0, .3, YY - (np.interp(ZZ, [4.2, 6, 8.9, 9.4], [-7.6, -7.2, -5.6, -5.2])))
        C = C * (1 - k[..., None]) + SZIN['nyelvh'] * k[..., None]; h += .035 * sst(0, .12, dn)
        # a szájfenék és a nyelvgyök felé elhalványul a határ
        ds = sdf(szov | nym)
    k = (sst(.115, .06, -dl) * sst(-.02, .0, -dl) * (1 - fogm) * (1 - nym * vagott))[..., None]; C = C * (1 - k) + SZIN['nyh'] * k
    # ajakpír a metszet szélén
    pir = sst(.10, .055, dfej) * sst(10.75, 11.0, ZZ) * np.maximum(sst(.95, .75, np.hypot(ZZ - m['up'][m['iu'], 0] - .15, YY - m['up'][m['iu'], 1] - .45)), sst(1.0, .8, np.hypot(ZZ - m['lo'][m['il'], 0] - .2, YY - m['lo'][m['il'], 1] + .5)))
    C = C * (1 - pir[..., None]) + SZIN['ajak'] * pir[..., None]
    # fogak: zománc, dentin, fogbél
    if fogm.any():
        df = sdf(fogm); C = rak(C, df, SZIN['fog'], .012); C = rak(C, sdf(dent & fogm), SZIN['dentin'], .016); C = rak(C, sdf(belm), SZIN['bel'], .016, .75); h = h * (1 - sst(-.01, .02, df)) + (.03 + .03 * sst(0, .06, df)) * sst(-.01, .02, df)
    dm = sdf(mask.astype(np.uint8)); h += .05 * sst(0, .07, dm); al = sst(-.6 / KR, .6 / KR, dm)
    return np.clip(C, 0, 1), al, h

# ---------- a túlsó fél: garat, orrüreg, lágy szájpad ----------
WS = .26                                                          # a felfújt fal felbontása a vászonhoz képest
def fal(ict, m, v, X=None, T=None):
    """A légút túlsó oldalfala: Poisson-felfújás, amely a metszet szélén pontosan a síkba simul. Rács + szín."""
    M = polg(m['szaj'], m['orr'], w=int(KW * WS), h=int(KH * WS), s=WS) | cv2.resize(m['ureg'] | m['velm'] | m['epm'], (int(KW * WS), int(KH * WS)), interpolation=cv2.INTER_AREA); M0 = M; M = cv2.dilate(M, np.ones((3, 3), np.uint8)); M[[0, -1]] = 0; M[:, [0, -1]] = 0
    n = int(M.sum()); I = -np.ones(M.shape, int); I[M > 0] = np.arange(n); y, x = np.nonzero(M); d = 1 / (KR * WS); r, c, w = [np.arange(n)], [np.arange(n)], [np.full(n, 4.)]
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): j = I[y + dy, x + dx]; k = j >= 0; r.append(np.arange(n)[k]); c.append(j[k]); w.append(np.full(k.sum(), -1.))
    u = spsolve(sparse.csc_matrix((np.concatenate(w), (np.concatenate(r), np.concatenate(c))), (n, n)), np.full(n, 2. * d * d)); D = np.zeros(M.shape); D[y, x] = np.sqrt(np.maximum(u, 0)) * 1.55; D = 2.1 * np.tanh(D / 2.1)
    sd = cv2.resize(sdf(((m['ureg'] | m['velm'] | m['epm'] | polg(m['szaj'], m['orr'])) > 0).astype(np.uint8)).astype(np.float32), (int(KW * WS), int(KH * WS)), interpolation=cv2.INTER_AREA); D *= np.sqrt(np.clip(sd / .24, 0, 1))     # a szélen pontosan a metszet vonalán simul a síkba
    H, W = M.shape; yy, zz = np.mgrid[0:H, 0:W]; zz = KZ - zz * d; yy = KY - yy * d
    if X is not None:                                               # elöl a szájüreg valódi falához simul
        H0, W0 = M.shape; o = np.full((H0, W0), 99.); q = X[T].mean(1); Q = T[(q[:, 2] > 5.0) & (q[:, 2] < 7.2)]; _low(np.stack([(KZ - X[:, 2]) / d, (KY - X[:, 1]) / d, -X[:, 0]], 1), Q, W0, H0, o)
        c0, c1 = int((KZ - 5.75) / d), int((KZ - 5.35) / d); s5 = np.where(o[:, c0:c1] < 50, o[:, c0:c1], np.nan); van = (~np.isnan(s5)).any(1); s5 = np.array([np.nanmean(r_) if t_ else 0 for r_, t_ in zip(s5, van)]); g = lambda q_: ndimage.gaussian_filter1d(q_.astype(float), 3); wv = g(van); s5 = g(s5 * van) / np.maximum(wv, 1e-3)
        cel = np.where((zz > 5.55) & (o < 50), o, s5[:, None]) + .03; k = sst(4.0, 5.5, zz) * sst(.5, 1., wv)[:, None] * (zz < 7.2); D = np.where(k > 0, D * (1 - k) + cel * k, D)
    D *= 1 - .38 * sst(-1.3, -.8, yy) * sst(3.6, 5.2, zz)               # az orrüreg fele kb. 1,3 cm mély
    def redo(P, r0, h0): Q = smooth(np.array(P, float), 60); dd = np.full(M.shape, 9.); [np.minimum(dd, np.hypot(zz - a, yy - b), out=dd) for a, b in Q]; return h0 * np.exp(-(dd / r0) ** 2)
    kagylo = redo([[10.5, -.36], [9.4, -.24], [7.6, -.20], [6.1, -.28]], .24, .62) + redo([[9.7, .28], [8.4, .42], [6.9, .38], [6.0, .22]], .22, .6) + redo([[7.8, .98], [6.9, .94], [6.1, .74]], .16, .4); kagylo *= sst(5.5, 7.4, zz) * sst(11.2, 10.2, zz)
    vel = v[6]; ivek = redo([[5.1, -1.7 - .3 * vel], [4.75, -2.7 - .3 * vel], [4.8, -3.8], [5.2, -4.9]], .20, .50) + redo([[4.6, -1.9 - .4 * vel], [4.0, -3.0 - .2 * vel], [3.75, -4.4], [3.7, -6.0]], .18, .42) + redo([[4.45, -3.2], [4.4, -3.9]], .34, .28)
    hang = redo([[4.5, -9.42], [3.6, -9.42]], .09, .5) + redo([[4.45, -9.02], [3.65, -8.98]], .11, .35)
    M = cv2.dilate(M0, np.ones((13, 13), np.uint8)); X = -np.maximum(D - (kagylo + ivek + hang) * np.clip(D / 1.0, 0, 1), 0) - .004; X = np.where(sd < 0, -.012, X); M = M & cv2.erode(cv2.resize(m['fej'], (W, H), interpolation=cv2.INTER_AREA), np.ones((3, 3), np.uint8)); P = np.stack([X, yy, zz], -1)
    orr = sst(-1.0, -.5, yy) * sst(3.4, 4.2, zz); c = np.array(rgb('#c08480')) * (1 - orr[..., None]) + np.array(rgb('#d6aaa2')) * orr[..., None]
    k = np.clip(hang / .5, 0, 1)[..., None]; c = c * (1 - k) + rgb('#ecd9cc') * k; c = np.clip(c + (ivek * .10)[..., None], 0, 1)
    F = racs(H, W); F = F[(M.reshape(-1)[F]).all(1)]; q = P.reshape(-1, 3)[F[:, 0]]; F = F[(q[:, 2] < 6.4) | (q[:, 1] > -1.0)]; fal.racs = (X, d); return P.reshape(-1, 3), F, c.reshape(-1, 3)
def lagyszaj(m, v, nx=26, k=10):
    """A lágy szájpad túlsó fele és a nyelvcsap."""
    V8 = m['V8']; vel = v[6]; top = smooth(V8[[0, 1, 2, 3]], k); bot = smooth(V8[[7, 6, 5, 4, 3]], k); top = cr(V8[[0, 1, 2, 3]], np.linspace(0, 3, 4 * k + 1)); L = np.vstack([top, bot[::-1][1:]]); n = len(L)
    s = np.r_[np.linspace(0, 1, 4 * k + 1), np.linspace(1, 0, len(bot))[1:]]; xs = 1.95 * np.linspace(0, 1, nx) ** 1.2; P = np.empty((nx, n, 3)); mid = lambda t: (cr(V8[[0, 1, 2, 3]], 3 * np.minimum(t, 1)) + cr(V8[[7, 6, 5, 4, 3]], 4 * np.minimum(t, 1))) / 2
    for i, x in enumerate(xs):
        csap = sst(.12, .55, x); s2 = s * (1 - (.20 + .12 * vel) * csap); a = L.copy(); M0, M1 = mid(s), mid(s2); a = a + (M1 - M0) * csap; a[:, 1] -= (x / 1.95) ** 2.4 * (.55 + 1.1 * s2 ** 1.5); a[:, 0] += (x / 1.95) ** 2 * .35 * s2; P[i, :, 0] = -x; P[i, :, 1] = a[:, 1]; P[i, :, 2] = a[:, 0]
    return P.reshape(-1, 3), racs(nx, n)
