# Képek készítése a listából egy nyílt képmodellel (stable-diffusion.cpp), háttér levágása (BiRefNet), kész WebP.
# python general.py <lista.json> <ki mappa> <n> <hány részre> ; a futtatón minden n. rész külön gépen megy.
# lista.json: {stilus:{név:{targy,jelenet,ember}}, kepek:{azonosító:{s:"angol leírás", k:"t|j|e", st?:stílus, m?:magvető, x?:[szél,mag]}}}
#   k: t = tárgy, levágott háttér; e = ember, levágott háttér; j = jelenet, a teljes kép ecsetszélű foltba vágva
import sys, json, io, base64, time, subprocess, urllib.request, hashlib, os
from PIL import Image
L, ki, n, db = json.load(open(sys.argv[1], encoding='utf8')), sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
os.makedirs(ki + '/nyers', exist_ok=True); os.makedirs(ki + '/kesz', exist_ok=True)
csak = set(L.get('csak') or L['kepek'])
en = [k for k in L['kepek'] if k in csak][n::db]
lepes = int(os.environ.get('LEPES', '4')); PORT = 1234
srv = subprocess.Popen(['sd/sd-server', '--diffusion-model', 'm/dit.gguf', '--llm', 'm/llm.gguf', '--vae', 'm/vae.safetensors', '--diffusion-fa', '-t', str(os.cpu_count()), '--listen-port', str(PORT), '-l', '127.0.0.1'], stdout=open(ki + '/szerver.log', 'w'), stderr=subprocess.STDOUT)
for _ in range(120):
    try: urllib.request.urlopen(f'http://127.0.0.1:{PORT}/sdcpp/v1/capabilities', timeout=5); break
    except Exception:
        if srv.poll() is not None: sys.exit(open(ki + '/szerver.log').read()[-3000:])
        time.sleep(2)
from vag import kivag
ido = {}
for id in en:
    k = L['kepek'][id]; st = L['stilus'][k.get('st') or L['alap']]; kind = k.get('k', 't')
    p = st[kind].replace('{s}', k['s']); w, h = k.get('x', [512, 512])
    mag = k.get('m', int(hashlib.md5(id.encode()).hexdigest()[:6], 16)); t = time.time()
    r = urllib.request.Request(f'http://127.0.0.1:{PORT}/sdapi/v1/txt2img', json.dumps(dict(prompt=p, width=w, height=h, steps=lepes, cfg_scale=1.0, seed=mag)).encode(), {'Content-Type': 'application/json'})
    try: im = Image.open(io.BytesIO(base64.b64decode(json.load(urllib.request.urlopen(r, timeout=3000))['images'][0]))).convert('RGB')
    except Exception as e: print('HIBA', id, e, flush=True); continue
    t1 = time.time(); im.save(f'{ki}/nyers/{id}.jpg', quality=90)
    out = kivag(im, kind, id); out.save(f'{ki}/kesz/{id}.webp', quality=80, alpha_quality=85, method=6)
    ido[id] = [round(t1 - t, 1), round(time.time() - t1, 1), os.path.getsize(f'{ki}/kesz/{id}.webp')]; print(id, *ido[id], flush=True)
json.dump(ido, open(f'{ki}/ido-{n}.json', 'w')); srv.terminate()
