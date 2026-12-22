"""Az ajakállások illesztése: a hangkepzes.js/szaj3d.js céljaihoz (nyílás, szélesség, csücsörítés) ICT-alakváltozásokat keres.  python ajak.py <ict mappa>  ->  ajak.json"""
import json, sys, os
import numpy as np
from scipy.optimize import minimize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import anat
IDE = os.path.dirname(os.path.abspath(__file__)); RF = 40
class Mero:
    def __init__(s, ict):
        s.ict = ict; V = ict.V; T = ict.tris('arc'); c = V[T].mean(1); s.T = T[(np.abs(c[:, 0]) < 4) & (c[:, 1] < -1.2) & (c[:, 1] > -7.5) & (c[:, 2] > 8)]; s.r0 = None; s.r0 = s.mer({}, 0)
    def mer(s, w, jaw):
        """nyílás középen, nyílás félszélessége, felső ajak éle, alsó ajak éle, előretolás, zug x (cm)"""
        X = s.ict.poz(w, jaw); W, H = int(3.4 * RF), int(6.4 * RF); o = np.full((H, W), 99.); P = np.stack([np.abs(X[:, 0]) * RF, (-1.2 - X[:, 1]) * RF, -X[:, 2]], 1); anat._low(P, s.T, W, H, o)
        nyit = (o > 90); nyit[:int(.8 * RF)] = False; h = np.zeros(W)
        for i in range(W):
            y = np.nonzero(nyit[:, i])[0]; y = y[(y > 1.0 * RF) & (y < 5 * RF)]; h[i] = len(y) / RF
        k = np.nonzero(h < .05)[0]; fw = (k[0] if len(k) else W) / RF
        a, b = s.ict.lanc['arc'][0][:20], s.ict.lanc['arc'][1][-25:]; yu = X[a, 1].min(); yl = X[b, 1].max(); pr = max(X[a, 2].max(), X[b, 2].max())
        return np.array([yu - yl, fw, yu, yl, pr])
NEVEK = ['mouthClose', 'mouthPucker', 'mouthFunnel', 'mouthSmile', 'mouthStretch', 'mouthLowerDown', 'mouthUpperUp', 'mouthRollLower', 'mouthRollUpper', 'mouthPress', 'mouthShrugUpper', 'mouthDimple', 'kerek']
def illeszt(M, v):
    jaw, g, w, p, s, ld = v[:6]; lift = v[34]; E = anat.E; cel_g = g * E; cel_w = (w * E * .86 if g > 0 else None); cel_p = p * E * .9; r = np.clip(p / 7, 0, 1); s = min(1.1, s)
    # kiinduló súlyok (prior) a hang jellege szerint; az illesztő csak kis eltérést enged
    pr = dict(mouthClose=0, mouthPucker=.95 * r, mouthFunnel=.42 * r, mouthSmile=.42 * s, mouthStretch=.12 * s, mouthLowerDown=.38 * s, mouthUpperUp=.10 * s + .05 * lift, mouthRollLower=.75 * ld, mouthRollUpper=0, mouthPress=0, mouthShrugUpper=0, mouthDimple=0, kerek=.45 * r)
    su = dict(mouthClose=.03, mouthPucker=.12, mouthFunnel=.18, mouthSmile=.08, mouthStretch=.10, mouthLowerDown=.22, mouthUpperUp=.12, mouthRollLower=.05, mouthRollUpper=.03, mouthPress=.03, mouthShrugUpper=.03, mouthDimple=.02, kerek=.12)
    er = r > .45 and w * E < 1.2                                      # erősen kerekített magánhangzó (o, ö, u, ü)
    if er: pr.update(mouthPucker=.62 * r, mouthFunnel=.58 * r, kerek=1.1 * r, mouthClose=.2); su.update(mouthPucker=.05, mouthFunnel=.08, kerek=.05, mouthClose=.15, mouthSmile=.02, mouthStretch=.02)
    if g == 0: su['mouthClose'] = .3; pr['mouthClose'] = jaw / anat.JAWDEG
    x0 = np.array([pr[n] for n in NEVEK]); sg = np.array([su[n] for n in NEVEK]); lo = np.zeros(len(NEVEK)); hi = np.array([.6, 1.1, .9, .9, .6, .9, .8, 1, .4, .5, .4, .4, 1.15])
    def f(x):
        m = M.mer(dict(zip(NEVEK, x)), jaw); c = ((m[0] - max(cel_g, -.02)) / .02) ** 2 + ((m[4] - M.r0[4] - cel_p) / (.5 if er else .14)) ** 2 + (((x - x0) / sg) ** 2).sum() * .6
        if cel_w is not None: c += ((m[1] - cel_w) / (.12 if er else .05)) ** 2
        if g == 0: c = ((m[0] + .015) / .012) ** 2 + ((m[4] - M.r0[4] - cel_p) / .05) ** 2 + (((x - x0) / sg) ** 2).sum() * .6
        if ld: c = (((x - x0) / sg) ** 2).sum() + ((m[3] + 3.50) / .03) ** 2 + ((m[2] + 3.05) / .05) ** 2          # f, v: az alsó ajak a felső fog éléhez ér
        return c
    x = np.clip(x0, lo, hi)
    for _ in range(2): x = minimize(f, x, method='Powell', bounds=list(zip(lo, hi)), options=dict(maxiter=6, xtol=3e-3, ftol=1e-3)).x
    return {n: round(float(q), 3) for n, q in zip(NEVEK, x) if q > .004}, M.mer(dict(zip(NEVEK, x)), jaw)
if __name__ == '__main__':
    ict = anat.Ict(sys.argv[1]); M = Mero(ict); Z = json.load(open(IDE + '/pozok.json', encoding='utf8')); csak = sys.argv[2:]; ki = {}; f = os.environ.get('AJAK_KI', IDE + '/ajak.json')
    if csak and os.path.exists(f): ki = json.load(open(f, encoding='utf8'))
    kesz = {}
    for k, s in Z.items():
        for q in ('pose', 'pre', 'pose2'):
            if q not in s or (csak and k not in csak): continue
            v = s[q]; kulcs = json.dumps(v[:6] + [v[34]])
            if kulcs not in kesz: kesz[kulcs] = illeszt(M, v); m = kesz[kulcs][1]; print(k, q, 'cél g %.2f w %.2f p %.2f' % (v[1] * .058, v[2] * .058, v[3] * .052), 'mért g %.2f w %.2f p %.2f' % (m[0], m[1], m[4] - M.r0[4]), kesz[kulcs][0], flush=True)
            ki.setdefault(k, {})[q] = kesz[kulcs][0]
    json.dump(ki, open(f, 'w', encoding='utf8'), ensure_ascii=False, indent=0)
