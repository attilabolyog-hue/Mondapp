# Az összerakott képek (k: "p"): óra, naptár, évszakok, nyíl, sok alma. Festett felület, a kész képek színeivel; ahol kell, a már kész képekből.
# python osszerak.py <lista.json> <kész képek mappája>
import sys, json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
L, D = json.load(open(sys.argv[1], encoding='utf8'))['kepek'], sys.argv[2]; CSAK = sys.argv[3].split(',') if len(sys.argv) > 3 else None; N = 960; r = np.random.default_rng(5)
BOR, PIROS, KREM, KORALL, KEK, OKKER = '#3e0e18', '#c8202c', '#fbf1df', '#f08a80', '#1e4e8c', '#e9a92b'
FONT = os.path.join(os.path.dirname(__file__), '../../font')
def zaj(sx, sy): return np.asarray(Image.fromarray((r.random((N // sy + 2, N // sx + 2)) * 255).astype('uint8')).resize((N, N), Image.BICUBIC), float) / 255 - .5
def uj(): return Image.new('RGBA', (N, N))
def fest(c, rajz, szin, ered=.10, el=5):
    m = Image.new('L', (N, N)); rajz(ImageDraw.Draw(m)); a = np.asarray(m.filter(ImageFilter.GaussianBlur(el)), float) / 255
    a = np.clip((a - .5 + zaj(26, 7) * .16 + zaj(7, 5) * .1) * el * 2.2 + .5, 0, 1); rgb = np.array([int(szin[i:i + 2], 16) for i in (1, 3, 5)], float)
    v = 1 + zaj(90, 6) * ered + zaj(240, 30) * ered * 1.3; k = np.clip(rgb * v[..., None] + (v[..., None] - 1) * 60, 0, 255)
    c.alpha_composite(Image.fromarray(np.dstack([k, a * 255]).astype('uint8'), 'RGBA'))
def ment(c, id):
    c = c.crop(c.getbbox()); s = 312 / max(c.size); c = c.resize((round(c.width * s), round(c.height * s)), Image.LANCZOS); o = Image.new('RGBA', (320, 320)); o.paste(c, ((320 - c.width) // 2, (320 - c.height) // 2)); o.save(f'{D}/{id}.webp', quality=82, alpha_quality=88, method=6)
def nyil(d, x, y, h, fok, v=70):
    a = math.radians(fok); R = lambda px, py: (x + px * math.cos(a) - py * math.sin(a), y + px * math.sin(a) + py * math.cos(a))
    d.polygon([R(-h / 2, -v / 2), R(h / 2 - v * 1.3, -v / 2), R(h / 2 - v * 1.3, -v * 1.35), R(h / 2, 0), R(h / 2 - v * 1.3, v * 1.35), R(h / 2 - v * 1.3, v / 2), R(-h / 2, v / 2)], fill=255)
def lapka(c, x, y, w, h, szin, kapocs=True):
    fest(c, lambda d: d.rounded_rectangle([x, y, x + w, y + h], 26, fill=255), BOR); fest(c, lambda d: d.rounded_rectangle([x + 9, y + 9, x + w - 9, y + h - 9], 19, fill=255), szin)
    if kapocs: fest(c, lambda d: d.rounded_rectangle([x + 9, y + 9, x + w - 9, y + h * .24], 15, fill=255), BOR if szin == KREM else KREM)
def kepe(w): return Image.open(f'{D}/{next(i for i, k in L.items() if w in k["w"])}.webp').convert('RGBA')
def betu(m): f = ImageFont.truetype(FONT + '/atkinson.woff2', m); f.set_variation_by_axes([800]); return f
def ora(c, ejjel):
    fest(c, lambda d: d.ellipse([60, 60, 900, 900], fill=255), BOR); fest(c, lambda d: d.ellipse([112, 112, 848, 848], fill=255), '#23386b' if ejjel else KREM); j = KREM if ejjel else BOR
    for i in range(12):
        a = math.radians(i * 30); b = 26 if i % 3 == 0 else 14; fest(c, lambda d: d.line([480 + 300 * math.sin(a), 480 - 300 * math.cos(a), 480 + 338 * math.sin(a), 480 - 338 * math.cos(a)], fill=255, width=b), j)
    if ejjel:
        fest(c, lambda d: (d.ellipse([560, 520, 720, 680], fill=255), d.ellipse([610, 495, 760, 645], fill=0)), OKKER)
        for x, y in [(300, 420), (350, 620), (640, 340)]: fest(c, lambda d: d.ellipse([x - 13, y - 13, x + 13, y + 13], fill=255), OKKER)
    elif ejjel is False: fest(c, lambda d: (d.ellipse([410, 590, 550, 730], fill=255), [d.line([480 + 88 * math.cos(t), 660 + 88 * math.sin(t), 480 + 118 * math.cos(t), 660 + 118 * math.sin(t)], fill=255, width=16) for t in np.arange(0, 6.28, .785)]), OKKER)
    fest(c, lambda d: d.line([480, 480, 480, 185], fill=255, width=26), j); fest(c, lambda d: d.line([480, 480, 480, 280] if ejjel is not None else [480, 480, 300, 560], fill=255, width=50), PIROS if ejjel is not None else j); fest(c, lambda d: d.ellipse([440, 440, 520, 520], fill=255), PIROS)
for id, k in L.items():
    if k['k'] != 'p' or CSAK and id not in CSAK: continue
    t, *p = k['s'].split(); c = uj()
    try:
        if t == 'ora' and p[1] == 'kesobb':   # az óramutató előre lép: később
            ora(c, None); fest(c, lambda d: (d.arc([210, 210, 750, 750], 275, 352, fill=255, width=50), d.polygon([(640, 430), (820, 430), (730, 560)], fill=255)), PIROS)
        elif t == 'ora': ora(c, p[1] == 'ejjel')
        elif t == 'nap':
            n = int(p[0]); db = 5 if abs(n) == 2 else 3; w = 900 // db - 24; h = int(w * 1.15); y = 420 if n else 330; X = lambda i: 30 + (i + db // 2) * (900 // db) + 12
            for i in range(-(db // 2), db // 2 + 1): lapka(c, X(i), y, w, h, PIROS if i == n else KREM)
            fest(c, lambda d: d.ellipse([X(0) + w / 2 - w * .17, y + h * .62 - w * .17, X(0) + w / 2 + w * .17, y + h * .62 + w * .17], fill=255), KREM if n == 0 else BOR)
            if n:
                x0, x1 = X(0) + w / 2, X(n) + w / 2; s = 1 if n > 0 else -1
                fest(c, lambda d: (d.arc([min(x0, x1), y - 190, max(x0, x1), y + 130], 180, 360, fill=255, width=36), d.rectangle([0, y - 25, N, N], fill=0), d.polygon([(x1 - 62, y - 75), (x1 + 62, y - 75), (x1, y - 8)], fill=255)), BOR)
        elif t == 'het':
            ny = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V']; w = 215
            for i, b in enumerate(ny):
                x, y = (20 + i * 233, 210) if i < 4 else (136 + (i - 4) * 233, 480); ki = str(i + 1) in p[0]; lapka(c, x, y, w, 235, PIROS if ki else KREM, False)
                fest(c, lambda d: d.text((x + w / 2, y + 118), b, 255, betu(112 if len(b) < 3 else 92), 'mm', stroke_width=3), KREM if ki else BOR, el=2)
        elif t == 'ev':
            n = int(p[0]); m = Image.new('L', (N, N)); ImageDraw.Draw(m).ellipse([95, 20, 865, 790] if n else [40, 40, 920, 920], fill=255); q = uj(); X, Y, Z = (95, 20, 385) if n else (40, 40, 440)
            fest(c, lambda d: d.ellipse([X - 26, Y - 26, X + 2 * Z + 26, Y + 2 * Z + 26], fill=255), BOR)
            for e, (x, y) in zip(['tavasz', 'nyár', 'ősz', 'tél'], [(0, 0), (1, 0), (1, 1), (0, 1)]): f = kepe(e); f = f.crop((34, 34, 286, 286)).resize((Z, Z), Image.LANCZOS); q.paste(f, (X + x * Z, Y + y * Z))
            q.putalpha(m); c.alpha_composite(q); fest(c, lambda d: (d.line([X + Z, Y, X + Z, Y + 2 * Z], fill=255, width=20), d.line([X, Y + Z, X + 2 * Z, Y + Z], fill=255, width=20)), KREM)
            if n: fest(c, lambda d: nyil(d, 480, 875, 420, 0 if n > 0 else 180, 62), PIROS)
        elif t == 'nyil': fest(c, lambda d: nyil(d, 480, 480, 880, {'0': 0, '180': 180, '90': 270, '270': 90}[p[0]], 200), PIROS)
        elif t == 'par':
            a, b = kepe(p[1]), kepe(p[2])
            if p[0] == 'nagy': c.alpha_composite(a.resize((900, 900), Image.LANCZOS), (0, 0)); c.alpha_composite(b.resize((190, 190), Image.LANCZOS), (770, 690))
            else: f = np.asarray(b.resize((900, 900), Image.LANCZOS)).copy(); f[..., :3] = f[..., :3] * .25 + np.array([251, 241, 223]) * .75; c.alpha_composite(Image.fromarray(f), (0, 0)); c.alpha_composite(a.resize((330, 330), Image.LANCZOS), (630, 560))
        elif t == 'sok':
            f, n = kepe(p[0]), int(p[1]); o = 3 if n == 6 else 4; s = N // o
            for i in range(n):
                sor = i // o; b = min(o, n - sor * o); c.alpha_composite(f.resize((s - 16, s - 16), Image.LANCZOS), (int((N - b * s) / 2 + (i % o) * s + 8), int(sor * s + 8)))
        elif t == 'kor': fest(c, lambda d: (d.ellipse([60, 60, 900, 900], fill=255), d.ellipse([190, 190, 770, 770], fill=0)), PIROS)
        elif t == 'pont': fest(c, lambda d: d.ellipse([200, 200, 760, 760], fill=255), BOR); fest(c, lambda d: d.point([(0, 0), (959, 959)], fill=255), BOR)
        elif t == 'vonal': fest(c, lambda d: d.line([30, 480, 930, 480], fill=255, width=90), BOR)
        elif t == 'korbe': fest(c, lambda d: (d.arc([130, 160, 830, 860], 330, 245, fill=255, width=120), d.polygon([(330, 60), (640, 175), (420, 400)], fill=255)), PIROS)
        ment(c, id); print(id, k['s'])
    except (StopIteration, FileNotFoundError) as e: print('KIMARAD', id, k['s'], repr(e)[:80])
