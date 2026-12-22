# Ugyanaz a próba a telefonra szánt .litertlm fájllal, a LiteRT-LM Python csomagjával: litert.py <név> <modell.litertlm>
import json, os, sys, time, inspect
sys.path.insert(0, os.path.dirname(__file__))
import kerdesek as K
import litert_lm as L

nev, modell = sys.argv[1:3]
print([x for x in dir(L) if not x.startswith('_')])
try: print(inspect.signature(L.Engine.__init__)); print(inspect.signature(L.Engine.create_conversation)); print(inspect.signature(L.SamplerConfig))
except Exception as e: print('?', e)
t0 = time.time()
motor = L.Engine(modell, backend=L.Backend.CPU(), max_num_tokens=4096)
betoltes = time.time() - t0
minta = L.SamplerConfig(top_k=40, top_p=0.9, temperature=0.3, seed=1)
ki = []
for valt in os.environ.get('VALTOZAT', 'A,B').split(','):
    for b in K.BESZELGETESEK:
        u = [L.Message.system(getattr(K, valt))]
        for k, v in getattr(K, valt + '_MINTA', []): u += [L.Message.user(k), L.Message.model(v)]
        with motor.create_conversation(messages=u, sampler_config=minta) as c:
            for mondat in b:
                t = time.time(); elso = None; s = ''; n = 0
                for d in c.send_message_async(mondat):
                    for i in d.get('content', []):
                        if i.get('type') == 'text': elso = elso or time.time() - t; s += i['text']; n += 1
                ki.append({'valtozat': valt, 'mag': 1, 'kerdes': mondat, 'valasz': s.strip(), 'mp': round(time.time() - t, 2), 'elso_mp': round(elso or 0, 2),
                           'ki_db': n, 'ki_tps': round((n - 1) / max(.001, time.time() - t - (elso or 0)), 1)})
mem = {s.split(':')[0]: int(s.split()[1]) // 1024 for s in open('/proc/self/status') if s.startswith(('VmHWM', 'RssAnon', 'RssFile'))}
h = [x['ki_tps'] for x in ki if x['ki_db'] > 8]
ossz = {'nev': nev, 'fajl_GB': round(os.path.getsize(modell) / 1e9, 2), 'betoltes_mp': round(betoltes, 1), 'memoria_MB': mem, 'ki_tps': round(sum(h) / max(1, len(h)), 1),
        'elso_mp': round(sum(x['elso_mp'] for x in ki) / len(ki), 2)}
json.dump({'ossz': ossz, 'valaszok': ki}, open(f'eredmeny-{nev}.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(ossz))
