# Sziszegők mérése: az sz, z, c zöreje magas (8300 Hz fölötti súlypont), az s, zs, cs mélyebb. A szövegfelismerő ezt rövid szónál nem veszi észre.
# hiba(szó, hang 24 kHz-en) → 0: rendben, 0,5 körül: hallhatóan másik hang. Csak egyszavas szövegnél, a szó elején és végén mér.
# Önállóan: python sziszeg.py <mappa a lista.json-nal>  → {szó: hiba} a szabványos kimenetre (ffmpeg kell)
import json, re, subprocess, sys
import numpy as np
SR = 24000; FEL = {'s': 6500, 'zs': 6500, 'cs': 7400, 'ts': 7400, 'dzs': 7400}; LE = {'sz': 8250, 'z': 8250, 'c': 8250, 'dz': 8250}
HANG = r'(dzs|dz|cs|ts|sz|zs|[scz])'

def sulypont(x, vege):   # a szó eleji vagy végi zörej energiával súlyozott közepe, vagy None
    n, h = 480, 240; w = np.hanning(n); f = np.fft.rfftfreq(n, 1 / SR); m = (f > 1000) & (f < 11000)
    P = np.array([np.abs(np.fft.rfft(x[i:i + n] * w)) ** 2 for i in range(0, len(x) - n, h)])
    if vege: P = P[::-1]
    if len(P) < 5: return None
    e = P.sum(1); c = (P[:, m] * f[m]).sum(1) / (P[:, m].sum(1) + 1e-12); z = (e > e.max() * 1e-4) & (P[:, f < 900].sum(1) / (e + 1e-12) < .35) & (c > 2300)
    i = np.flatnonzero(z[:45])
    if len(i) < 3: return None
    a = b = i[0]
    while b + 1 < len(z) and z[b + 1]: b += 1
    return float((c[a:b + 1] * e[a:b + 1]).sum() / e[a:b + 1].sum()) if b - a > 2 else None

def hiba(szo, x):
    k = re.sub(r'[^a-záéíóöőúüű ]', '', szo.lower()).strip(); r = 0.
    if ' ' in k or len(k) < 2: return r
    for g, vege in ((re.match(HANG, k), False), (re.search(HANG + '$', k), True)):
        s = g and sulypont(x, vege)
        if s: r += max(0, s - FEL[g[1]]) / 2500 if g[1] in FEL else max(0, LE[g[1]] - s) / 2500
    return r

if __name__ == '__main__':
    from concurrent.futures import ThreadPoolExecutor
    d = sys.argv[1]; L = json.load(open(d + '/lista.json', encoding='utf-8'))
    def egy(k):
        if ' ' in k or not (re.match(HANG, k) or re.search(HANG + '$', k)): return k, 0
        return k, hiba(k, np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{d}/{L[k]}', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32))
    with ThreadPoolExecutor(6) as ex: sys.stdout.buffer.write(json.dumps({k: round(v, 2) for k, v in ex.map(egy, L) if v > .02}, ensure_ascii=False).encode())
