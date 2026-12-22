# Áttekintő lap: python lap.py <mappa> <ki.png> [px=200] [oszlop=8] [azonosítók fájlja (azonosító|felirat)] ; a négy mezőszínen felváltva
import sys, os
from PIL import Image, ImageDraw, ImageFont
d, ki, px, o = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 200, int(sys.argv[4]) if len(sys.argv) > 4 else 8
SZIN = ['#94d8fc', '#fcb3b7', '#fcd757', '#8debb4']
if len(sys.argv) > 5: ids = [l.rstrip('\n').split('|') for l in open(sys.argv[5], encoding='utf8') if l.strip()]
else: ids = [[f[:-5]] * 2 for f in sorted(os.listdir(d)) if f.endswith('.webp')]
f = ImageFont.truetype('arial.ttf' if os.name == 'nt' else 'DejaVuSans.ttf', max(11, px // 11)); h = px + (px // 6 + 4)
L = Image.new('RGB', (o * px, -(-len(ids) // o) * h), 'white'); g = ImageDraw.Draw(L)
for i, (id, c) in enumerate(ids):
    x, y = i % o * px, i // o * h; g.rectangle([x, y, x + px, y + h], fill=SZIN[(i % o + i // o) % 4])
    p = f'{d}/{id}.webp'
    if os.path.exists(p): k = Image.open(p).convert('RGBA').resize((px - px // 12,) * 2, Image.LANCZOS); L.paste(k, (x + px // 24, y + px // 24), k)
    g.text((x + 4, y + px), c, fill='#3e0e18', font=f)
L.save(ki); print(ki, L.size)
