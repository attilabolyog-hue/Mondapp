"""Egy hang klipjének idővonala: nyugalom -> 1. lépés (ajak, állkapocs) -> 2. lépés (nyelv) -> 3. lépés (a hang: tartás vagy felpattanás) -> nyugalom."""
import numpy as np
N = 35; AJ_ = list(range(0, 6)) + [34]; LGY = [6]; NYE = list(range(7, 34))
puha = lambda t: np.where(t <= 0, 0., np.where(t >= 1, 1., t * t * t * (t * (6 * t - 15) + 10)))
def kozt(K, t):
    if t <= K[0][0]: return K[0][1], K[0][1], 0.
    for (a, p), (b, q) in zip(K, K[1:]):
        if t <= b: u = float(puha((t - a) / (b - a))); return p, q, u
    return K[-1][1], K[-1][1], 0.
def _ert(K, t, f):
    return f(*kozt(K, t))
vm = lambda p, q, u: p + (q - p) * u
wm = lambda p, q, u: {k: p.get(k, 0) * (1 - u) + q.get(k, 0) * u for k in set(p) | set(q)}
def felpattan(v, s):
    """A zár kinyílik (a szaj3d.js released() szabálya)."""
    v = v.copy()
    if s.get('place') == 'lips': v[1] = 12; v[0] += 1; return v
    c = sum(s['roof']) / 2; v[1] += 3; v[0] += .8; ry = 100.
    for i in range(8):
        k = 10 + i * 3
        if v[k + 2]: continue
        d = np.hypot(v[k] - c, (v[k + 1] - ry) * .8); v[k + 1] += 13 * max(0, 1 - d / 44)
    return v
def klip(nev, allas, s, fps=25):
    R, rw = allas('rest'); P, pw = allas(nev); ajk = s.get('place') in ('lips', 'ld')
    # idők mp-ben: 1. lépés vége, 2. lépés vége, a hang vége, nyugalom
    a, b, c, d = .72, 1.44, 2.16, 2.76
    if ajk: Q, qw = allas(nev, 'pre'); aj = [(0, (R, rw)), (a, (Q, qw)), (b, (P, pw))]; ny = [(0, R), (a, P)]; lg = [(0, R), (a, P)]
    else: aj = [(0, (R, rw)), (a, (P, pw))]; ny = [(a - .06, R), (b, P)]; lg = [(0, R), (a, P)]
    if s['m'] == 'stop': F = felpattan(P, s); aj += [(b + .12, (P, pw)), (b + .28, (F, pw)), (c, (F, pw))]; ny += [(b + .12, P), (b + .28, F), (c, F)]
    elif s['m'] == 'aff': F, fw = allas(nev, 'pose2'); aj += [(b + .12, (P, pw)), (b + .34, (F, fw)), (c, (F, fw))]; ny += [(b + .12, P), (b + .34, F), (c, F)]
    else: aj.append((c, (P, pw))); ny.append((c, P))
    lg.append((c, P)); aj.append((d, (R, rw))); ny.append((d, R)); lg.append((d, R)); n = int(round(d * fps)) + 1; ki = []
    for i in range(n):
        t = i / fps; v = np.zeros(N); L = _ert(aj, t, lambda p, q, u: (vm(p[0], q[0], u), wm(p[1], q[1], u))); v[AJ_] = L[0][AJ_]; v[LGY] = _ert(lg, t, vm)[LGY]; v[NYE] = _ert(ny, t, vm)[NYE]
        # az állkapoccsal mozgó pontok súlya végig az eredeti; a felemelt hegynél fokozatosan válik le
        ki.append((v, {k: x for k, x in L[1].items() if x > 1e-4}))
    return dict(fps=fps, db=n, kockak=ki, lepes=[round(x * fps) for x in (a, b, c)], tartas=[round(b * fps), round(c * fps)])
