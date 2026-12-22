# Az app összes rögzített szövegét felolvastatja, minden felvételt visszafelismertet, és a legpontosabb próbát tartja meg.
# python general.py <szovegek.json> <kimenet> <hang> <hányadik szelet> <szeletek száma>
# szovegek.json: [{"t": "amit az app kér", "m": "ahogy a gépnek le kell írni, ha más", "r": "a régi felvétel hibája, ha újra kell próbálni"}]
# Újrapróbálásnál több változatot készít, és csak akkor ad ki felvételt, ha jobb a réginél.
import hashlib, json, re, subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf

src, out, name, part, parts = sys.argv[1], Path(sys.argv[2]), sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
out.mkdir(parents=True, exist_ok=True)
items = json.loads(Path(src).read_text(encoding='utf-8'))[part::parts]
TRIES = 5

if name in ('anna', 'berta', 'imre'):
    from piper_tts import PiperVoice, SynthesisConfig
    subprocess.run([sys.executable, '-m', 'piper_tts.download_voices', f'hu_HU-{name}-medium'], check=True)
    v = PiperVoice.load(f'hu_HU-{name}-medium.onnx')
    def tts(t, k):   # a későbbi próbák nyugodtabbak: kevesebb véletlen a hangszínben és a ritmusban
        c = SynthesisConfig(length_scale=1.15, noise_scale=max(.3, .667 - .1 * k), noise_w_scale=max(.3, .8 - .15 * k), sentence_silence=.25)
        ch = list(v.synthesize(t, syn_config=c)); gap = np.zeros(int(ch[0].sample_rate * .25), np.float32)
        return np.concatenate([y for x in ch for y in (x.audio_float_array, gap)][:-1]), ch[0].sample_rate
else:
    from supertonic import TTS
    s = TTS(auto_download=True); st = s.get_voice_style(voice_name=name)
    def tts(t, k):
        if k > 4: t = t.rstrip('.') + '.!,'[k % 3]
        w, _ = s.synthesize(t, voice_style=st, lang='hu', total_steps=12, speed=(.9, .8, 1)[k // 5 % 3]); return np.asarray(w, np.float32).reshape(-1), s.sample_rate

import librosa
from sziszeg import hiba, SR as SZR
from faster_whisper import WhisperModel
asr = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8', cpu_threads=4)
num = {'0': 'nulla', '1': 'egy', '2': 'kettő', '3': 'három', '4': 'négy', '5': 'öt', '6': 'hat', '7': 'hét', '8': 'nyolc', '9': 'kilenc', '10': 'tíz'}
norm = lambda t: re.sub(r'[^a-záéíóöőúüű]', '', re.sub(r'\d+', lambda m: num.get(m[0], m[0]), t.lower()).replace('ly', 'j'))
def cer(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
def trim(x, sr):   # csend le a két végéről, rövid be- és kiúsztatás, egységes hangerő
    x, _ = librosa.effects.trim(x, top_db=42); x = np.concatenate([np.zeros(int(sr * .06)), x, np.zeros(int(sr * .14))]).astype(np.float32)
    act = librosa.feature.rms(y=x)[0]; act = act[act > act.max() * .1].mean(); x = x * min(.1 / max(act, 1e-4), .89 / max(1e-4, np.abs(x).max()))
    return x

lista, rep = {}, []
for it in items:
    t, say = it['t'], it.get('m') or it['t']
    say = say if say[-1] in '.!?,' else say + '.'
    best, old = None, it.get('r')
    for k in range(TRIES if old is None else 15):
        w, sr = tts(say, k); w = trim(w, sr)
        seg, _ = asr.transcribe(librosa.resample(w, orig_sr=sr, target_sr=16000), language='hu', beam_size=5, condition_on_previous_text=False, initial_prompt=None if old is None else 'Egy magyar szó következik.')
        h = ' '.join(q.text for q in seg).strip(); c = cer(norm(say), norm(h)) + hiba(t, librosa.resample(w, orig_sr=sr, target_sr=SZR))
        if best is None or c < best[0]: best = (c, h, w, sr)
        if c < .02: break
    if old is not None and best[0] >= old: continue
    f = hashlib.sha1((t if old is None else t + '#2').encode()).hexdigest()[:10]; sf.write(f'{f}.wav', best[2], best[3])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{f}.wav', '-ac', '1', '-c:a', 'libopus', '-b:a', '32k', '-application', 'voip', str(out / f'{f}.ogg')], check=True); Path(f'{f}.wav').unlink()
    lista[t] = f + '.ogg'; rep.append(dict(t=t, heard=best[1], cer=round(best[0], 2), tries=k + 1, sec=round(len(best[2]) / best[3], 2)))
(out / f'lista-{part}.json').write_text(json.dumps(lista, ensure_ascii=False), encoding='utf-8')
(out / f'jelentes-{part}.json').write_text(json.dumps(rep, ensure_ascii=False, indent=0), encoding='utf-8')
print(part, 'kész', len(rep), 'pontos', sum(r['cer'] == 0 for r in rep), 'gyanús', sum(r['cer'] > .25 for r in rep))
