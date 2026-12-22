# Háttér levágása és méretre hozás. t, e: BiRefNet maszk + a háttér színének kivonása a szélekről; j: ecsetszélű folt.
import numpy as np
from PIL import Image, ImageFilter
M = 320; _s = None
def maszk(im):
    global _s
    from rembg import remove, new_session
    _s = _s or new_session('birefnet-general-lite')
    return remove(im, session=_s, only_mask=True).convert('L')
def folt(size, id):
    # szabálytalan, ecsettel húzott szélű lekerekített folt
    import hashlib
    r = np.random.default_rng(int(hashlib.md5(id.encode()).hexdigest()[:8], 16)); W, H = size; y, x = np.mgrid[0:H, 0:W] / np.array([H, W]).reshape(2, 1, 1) * 2 - 1
    a = np.arctan2(y, x); R = (np.abs(x) ** 3.4 + np.abs(y) ** 3.4) ** (1 / 3.4)
    hullam = sum(r.normal(0, .006) * np.cos(k * a + r.uniform(0, 6.28)) for k in range(2, 9))
    z = Image.fromarray((r.random((H // 2, W // 20)) * 255).astype('uint8')).resize((W, H), Image.BICUBIC); z = (np.asarray(z, float) / 255 - .5)
    m = np.clip((.965 + hullam + z * .035 * (np.abs(x) > .55) - R) * 60, 0, 1)
    return Image.fromarray((m * 255).astype('uint8'))
def kivag(im, kind, id):
    if kind == 'j': im = im.convert('RGBA'); im.putalpha(folt(im.size, id))
    else:
        a = np.asarray(maszk(im), float) / 255; a = np.clip((a - .08) / .84, 0, 1); rgb = np.asarray(im, float)
        szel = np.concatenate([rgb[:6].reshape(-1, 3), rgb[-6:].reshape(-1, 3), rgb[:, :6].reshape(-1, 3), rgb[:, -6:].reshape(-1, 3)]); bg = np.median(szel, 0)
        q = np.clip(a, .25, 1)[..., None]; tiszta = np.clip((rgb - (1 - q) * bg) / q, 0, 255)
        rgb = np.where((a > .02)[..., None] & (a < .98)[..., None], tiszta, rgb)
        im = Image.fromarray(np.dstack([rgb, a * 255]).astype('uint8'), 'RGBA')
    b = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox() or (0, 0, *im.size); im = im.crop(b)
    s = (M - 8) / max(im.size); im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    c = Image.new('RGBA', (M, M)); c.paste(im, ((M - im.width) // 2, (M - im.height) // 2)); return c
