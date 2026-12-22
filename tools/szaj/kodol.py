"""A renderelt kockák utómunkája: puha szél (a kép beleolvad az app hátterébe) és VP9 + alfa klip, kulcskockával minden lépés határán.
python kodol.py <kockák mappája> <nezet> <hang> <ki.webm> [--crf 34] [--meret 660]   |   python kodol.py --kep <be.png> <ki.png> <nezet>"""
import argparse, json, os, subprocess, sys
import cv2, numpy as np
KEREK = False
puha = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
def maszk(nezet, n):
    y, x = np.mgrid[0:n, 0:n] / (n - 1.)
    if nezet == 'oldal': return puha(y / .085) * puha((1 - y) / .085) * puha((1 - x) / .10)          # az arc éle szabadon marad, a fej és a nyak elhalványul
    return np.ones((n, n)) if not KEREK else puha((1 - ((np.abs(x - .5) / .5) ** 3.2 + (np.abs(y - .5) / .5) ** 3.2) ** (1 / 3.2)) / .012)                     # szemből: tiszta élű, lekerekített ablak; klipben ezt az app CSS-e adja, a videó átlátszatlan
def simit(I, nezet):
    """RGBA kép: alfa a maszkkal, az átlátszó rész alá kihúzott szín, hogy a tömörítés ne hagyjon szegélyt."""
    I = I.astype(np.float32); a = I[..., 3:] / 255; al = a[..., 0] * maszk(nezet, I.shape[0]); w = (a > .98).astype(np.float32); c = I[..., :3] * w; k = w.copy(); kit = np.where(a > .5, I[..., :3], 0)
    for s in (3, 9, 27, 81):
        q = cv2.GaussianBlur(k[..., 0], (0, 0), s)[..., None]; t = cv2.GaussianBlur(c, (0, 0), s) / np.maximum(q, 1e-4); kit = np.where((kit.sum(-1, keepdims=True) == 0) & (q > .02), t, kit)
    ures = kit.sum(-1, keepdims=True) == 0; kit = np.where(ures, (c.sum((0, 1)) / max(k.sum(), 1)), kit); return np.dstack([kit, al * 255]).clip(0, 255).round().astype(np.uint8)
def main():
    global KEREK; KEREK = sys.argv[1] == '--kep'
    if KEREK: I = cv2.imdecode(np.fromfile(sys.argv[2], np.uint8), cv2.IMREAD_UNCHANGED); cv2.imencode('.png', simit(I, sys.argv[4]))[1].tofile(sys.argv[3]); return
    p = argparse.ArgumentParser(); [p.add_argument(x) for x in ('be', 'nezet', 'hang', 'ki')]; p.add_argument('--crf', default='34'); p.add_argument('--meret', type=int, default=0); g = p.parse_args()
    J = json.load(open(f'{g.be}/{g.nezet}-{g.hang}.json')); F = [f'{g.be}/{g.nezet}-{g.hang}-{k:04d}.png' for k in J['terkep']]; assert all(map(os.path.exists, F)), 'hiányzó kocka'
    n = g.meret or cv2.imdecode(np.fromfile(F[0], np.uint8), cv2.IMREAD_UNCHANGED).shape[0]; k = ','.join('%.4f' % (i / J['fps']) for i in [0] + J['lepes'])
    q = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{n}x{n}', '-r', str(J['fps']), '-i', '-', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p' if g.nezet == 'oldal' else 'yuv420p', '-b:v', '0', '-crf', g.crf, '-deadline', 'good', '-cpu-used', '1', '-row-mt', '1', '-g', '240', '-force_key_frames', k, '-auto-alt-ref', '0', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-an', g.ki], stdin=subprocess.PIPE)
    kesz = {}
    for f in F:
        if f not in kesz: I = simit(cv2.imdecode(np.fromfile(f, np.uint8), cv2.IMREAD_UNCHANGED), g.nezet); kesz[f] = (I if I.shape[0] == n else cv2.resize(I, (n, n), interpolation=cv2.INTER_AREA)).tobytes()
        q.stdin.write(kesz[f])
    q.stdin.close(); assert q.wait() == 0; print(g.ki, os.path.getsize(g.ki), 'bajt', J)
if __name__ == '__main__': main()
