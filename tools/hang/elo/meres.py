# Az élő beszéd mérése ugyanazzal, amivel a rögzített hangot választottuk: visszafelismerés (Whisper large-v3-turbo) és természetesség (UTMOS).
# python meres.py <szovegek.json> <kimenet> <modellmappa> <lépésszám> [viszonyítási modellmappa]      vagy: python meres.py <szovegek.json> <kimenet> --wav <mappa>
import json, sys, time, unicodedata
from pathlib import Path
import numpy as np, soundfile as sf, librosa
texts, out = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8')), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
SR = 44100

class Modell:
    def __init__(s, d, porog='0'):
        import onnxruntime as ort
        o = ort.SessionOptions(); o.intra_op_num_threads = 4; o.add_session_config_entry('session.intra_op.allow_spinning', porog); t = time.time(); d = Path(d)
        s.dp, s.te, s.ve, s.vo = (ort.InferenceSession(str(d / f'{f}.onnx'), o, providers=['CPUExecutionProvider']) for f in ('duration_predictor', 'text_encoder', 'vector_estimator', 'vocoder'))
        s.b = (d / 'betuk.txt').read_text(encoding='utf-8'); h = np.fromfile(d / 'hang.bin', '<f4'); s.ttl, s.dps = h[:12800].reshape(1, 50, 256), h[12800:].reshape(1, 8, 16); s.load = time.time() - t
    def __call__(s, text, steps, seed, speed=.9):   # ugyanaz, mint a Beszelo.java
        t0 = time.time(); ids = np.array([[i for i in map(s.b.find, '<hu>' + unicodedata.normalize('NFKD', text) + '</hu>') if i >= 0]], np.int64); tm = np.ones((1, 1, ids.shape[1]), np.float32)
        dur = float(s.dp.run(None, dict(text_ids=ids, style_dp=s.dps, text_mask=tm))[0][0]) / speed
        emb = s.te.run(None, dict(text_ids=ids, style_ttl=s.ttl, text_mask=tm))[0]
        n = int(np.ceil(dur * SR / 3072)); x = np.random.default_rng(seed).standard_normal((1, 144, n), np.float32); lm = np.ones((1, 1, n), np.float32)
        for k in range(steps): x = s.ve.run(None, dict(noisy_latent=x, text_emb=emb, style_ttl=s.ttl, text_mask=tm, latent_mask=lm, current_step=np.array([k], np.float32), total_step=np.array([steps], np.float32)))[0]
        w = s.vo.run(None, dict(latent=x))[0].reshape(-1)[:int(dur * SR)]; return w, time.time() - t0
mel = lambda w: np.log(librosa.feature.melspectrogram(y=w, sr=SR, n_mels=80) + 1e-5)

rows = []
if sys.argv[3] == '--wav':
    parts = {}   # az app próbaváltozata mondatonként menti a hangot: elo-<kérés>-<mondat>.f32
    for f in Path(sys.argv[4]).glob('elo-*.f32'): _, k, n = f.stem.split('-'); parts.setdefault(int(k), {})[int(n)] = np.fromfile(f, '<f4')
    for i, (t, k) in enumerate(zip(texts, sorted(parts))): w = np.concatenate([parts[k][n] for n in sorted(parts[k])]); sf.write(out / f'{i}.wav', w, SR); rows.append(dict(t=t, w=w, sr=SR))
    assert len(rows) == len(texts)
else:
    m, steps = Modell(sys.argv[3]), int(sys.argv[4]); ref = Modell(sys.argv[5]) if len(sys.argv) > 5 else None; m('Bemelegítés.', 2, 0)
    for i, t in enumerate(texts):
        for seed in (0, 1):
            w, sec = m(t, steps, 100 * i + seed); r = dict(t=t, w=w, sr=SR, rtf=round(sec * SR / len(w), 3))
            if ref: v, s0 = ref(t, steps, 100 * i + seed); r['rtf0'] = round(s0 * SR / len(v), 3); v = mel(v); a = mel(w); k = min(a.shape[1], v.shape[1]); r['mel'] = round(float(np.abs(a[:, :k] - v[:, :k]).mean()), 3)
            rows.append(r)
            if not seed: sf.write(out / f'{i:02d}.wav', w, SR)
    print('betöltés', round(m.load, 1), 's')
    for p in '10':   # ugyanezen a gépen: rövid és hosszú mondat ideje, pörgő és alvó szálakkal (a telefonon alvó)
        g = Modell(sys.argv[3], p); g('Bemelegítés.', 2, 0)
        for t in (texts[0][:14], texts[0], ' '.join(texts[5:7])): q = [g(t, steps, k) for k in range(5)]; print('idő: szálak', 'pörögnek' if p == '1' else 'alszanak', round(len(q[0][0]) / SR, 1), 'mp hang', round(float(np.median([x[1] for x in q])), 2), 'mp alatt')
import torch
from faster_whisper import WhisperModel
asr = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8', cpu_threads=4); mos = torch.hub.load('tarepan/SpeechMOS:v1.2.0', 'utmos22_strong', trust_repo=True, skip_validation=True)
for r in rows:
    x = librosa.resample(r.pop('w'), orig_sr=r.pop('sr'), target_sr=16000); seg, _ = asr.transcribe(x, language='hu', beam_size=5, condition_on_previous_text=False)
    r.update(h=' '.join(q.text for q in seg).strip(), mos=round(float(mos(torch.from_numpy(x).unsqueeze(0), 16000)), 2), sec=round(len(x) / 16000, 2))
(out / 'eredmeny.json').write_text(json.dumps(rows, ensure_ascii=False, indent=0), encoding='utf-8')
