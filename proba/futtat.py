# Egy GGUF modell próbája a llama-serverrel: futtat.py <név> <modell.gguf> <llama-server> [magok]
import json, subprocess, sys, time, urllib.request, os
sys.path.insert(0, os.path.dirname(__file__))
import kerdesek as K

nev, modell, szerver = sys.argv[1:4]
szalak = sys.argv[4] if len(sys.argv) > 4 else '4'
magok = [int(x) for x in os.environ.get('MAGOK', '1').split(',')]
valtozatok = os.environ.get('VALTOZAT', 'A,B').split(',')
URL = 'http://127.0.0.1:8099'
naplo = open('szerver.log', 'w')
t0 = time.time()
p = subprocess.Popen([szerver, '-m', modell, '-t', szalak, '-c', '4096', '-np', '1', '--cache-ram', '0', '--jinja', '--port', '8099'], stdout=naplo, stderr=naplo)
for _ in range(900):
    if p.poll() is not None: print(open('szerver.log').read()[-3000:]); sys.exit('a szerver leállt')
    try:
        if urllib.request.urlopen(URL + '/health', timeout=2).status == 200: break
    except Exception: time.sleep(1)
betoltes = time.time() - t0
gondolkodo = 'gpt-oss' in nev

def kerdez(uzenetek, mag):
    test = {'messages': uzenetek, 'temperature': 0.3, 'top_p': 0.9, 'min_p': 0.05, 'seed': mag, 'max_tokens': 700 if gondolkodo else 220,
            'chat_template_kwargs': {'reasoning_effort': 'low'} if gondolkodo else {'enable_thinking': False}}
    r = urllib.request.Request(URL + '/v1/chat/completions', json.dumps(test).encode(), {'Content-Type': 'application/json'})
    v = json.load(urllib.request.urlopen(r, timeout=900))
    m = v['choices'][0]['message']
    return (m.get('content') or '').strip(), (m.get('reasoning_content') or ''), v.get('timings', {})

ki = []
for valt in valtozatok:
    for mag in magok:
        for b in K.BESZELGETESEK:
            u = [{'role': 'system', 'content': getattr(K, valt)}]
            for k, v in getattr(K, valt + '_MINTA', []): u += [{'role': 'user', 'content': k}, {'role': 'assistant', 'content': v}]
            for mondat in b:
                u.append({'role': 'user', 'content': mondat})
                t = time.time(); valasz, gond, idok = kerdez(u, mag)
                u.append({'role': 'assistant', 'content': valasz})
                ki.append({'valtozat': valt, 'mag': mag, 'kerdes': mondat, 'valasz': valasz, 'gondolat': len(gond), 'mp': round(time.time() - t, 2),
                           'be_db': idok.get('prompt_n'), 'be_tps': idok.get('prompt_per_second'), 'ki_db': idok.get('predicted_n'), 'ki_tps': idok.get('predicted_per_second')})
mem = {s.split(':')[0]: int(s.split()[1]) // 1024 for s in open(f'/proc/{p.pid}/status') if s.startswith(('VmHWM', 'RssAnon', 'RssFile'))}
p.terminate()
hossz = [x['ki_tps'] for x in ki if x['ki_tps'] and x['ki_db'] and x['ki_db'] > 8]
be = [x for x in ki if x['be_db'] and x['be_db'] > 100]
ossz = {'nev': nev, 'fajl_GB': round(os.path.getsize(modell) / 1e9, 2), 'betoltes_mp': round(betoltes, 1), 'memoria_MB': mem,
        'ki_tps': round(sum(hossz) / max(1, len(hossz)), 1), 'be_tps': round(sum(x['be_tps'] for x in be) / max(1, len(be)), 1)}
json.dump({'ossz': ossz, 'valaszok': ki}, open(f'eredmeny-{nev}.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(ossz))
