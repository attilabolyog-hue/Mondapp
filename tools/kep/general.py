# Képek készítése a listából egy nyílt képmodellel (FLUX.2 klein 4B, OpenVINO int8), aztán a háttér levágása (BiRefNet), kész WebP.
# python general.py <lista.json> <ki mappa> <n> <hány részre> [csak ezek: azonosító[:mag],…] ; a futtatón minden n. rész külön gépen megy.
# lista.json: {alap, stilus:{név:{t,e,j}}, kepek:{azonosító:{s:"angol leírás", k:"t|e|j|p", w:[szavak], e:[emojik], m:[mondatok], st?:stílus, r?:magvető}}}
#   k: t = tárgy, e = ember (mindkettő levágott háttérrel), j = jelenet ecsetszélű foltban, p = osszerak.py rakja össze
import sys, json, time, hashlib, os, gc
from PIL import Image
L, ki, n, db = json.load(open(sys.argv[1], encoding='utf8')), sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
csak = dict((x.split(':') + [None])[:2] for x in sys.argv[5].split(',')) if len(sys.argv) > 5 and sys.argv[5] else None
os.makedirs(ki + '/nyers', exist_ok=True); os.makedirs(ki + '/kesz', exist_ok=True); os.makedirs(ki + '/maszk', exist_ok=True)
en = [k for k in L['kepek'] if L['kepek'][k]['k'] != 'p' and (csak is None or k in csak)][n::db]; ido = {}; M = L.get('meret', 512)
if en:
    import openvino_genai as g
    cso = g.Text2ImagePipeline('ov', 'CPU')
    for id in en:
        k = L['kepek'][id]; p = L['stilus'][k.get('st') or L['alap']][k['k']].replace('{s}', k['s']); t = time.time()
        mag = int((csak or {}).get(id) or k.get('r') or int(hashlib.md5(id.encode()).hexdigest()[:6], 16))
        im = Image.fromarray(cso.generate(p, width=M, height=M, num_inference_steps=L.get('lepes', 4), rng_seed=mag).data[0]).convert('RGB')
        im.save(f'{ki}/nyers/{id}.jpg', quality=90); ido[id] = [round(time.time() - t, 1)]; print(id, *ido[id], flush=True)
    del cso; gc.collect()
    from vag import kivag, maszk
    for id in en:
        t = time.time(); f = f'{ki}/kesz/{id}.webp'; im = Image.open(f'{ki}/nyers/{id}.jpg'); fajta = L['kepek'][id]['k']; m = None if fajta == 'j' else maszk(im)
        if m: m.save(f'{ki}/maszk/{id}.png')   # így a vágás gépi maszk nélkül, bárhol megismételhető
        o = kivag(im, fajta, id, m)
        for q in (80, 72, 64, 56):   # cél: legfeljebb 15 KB
            o.save(f, quality=q, alpha_quality=80, method=6)
            if os.path.getsize(f) <= 15000: break
        ido[id] += [round(time.time() - t, 1), os.path.getsize(f)]; print('vágás', id, *ido[id][1:], flush=True)
json.dump(ido, open(f'{ki}/ido-{n}.json', 'w'))
