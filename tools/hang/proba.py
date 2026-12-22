# Hangpróba: ugyanazokat a szövegeket legenerálja egy hanggal, és méri az érthetőséget (visszafelismerés) és a természetességet (UTMOS).
# python proba.py <hang> <kimeneti mappa>      hang: anna|berta|imre|F1..F5|M1..M5
import json, re, subprocess, sys, unicodedata
from pathlib import Path
import numpy as np, soundfile as sf

name, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
TEXTS = ['ló', 'tej', 'kutya', 'labda', 'szék', 'kettő', 'templom', 'gyümölcs', 'asszony', 'hűtő', 'Jó reggelt!', 'Kérek vizet.', 'Kérek egy pohár vizet.',
         'Hol van a telefonom?', 'Köszönöm, jól vagyok.', 'A nyelved hegye a felső fogaid mögött van.', 'Ez nagyon szépen sikerült!', 'Most te jössz.',
         'Ma kedd van, december huszonkettedike.', 'Szia! Örülök, hogy itt vagy. Miről beszélgessünk ma?']

if name in ('anna', 'berta', 'imre'):
    import wave
    from piper_tts import PiperVoice, SynthesisConfig
    subprocess.run([sys.executable, '-m', 'piper_tts.download_voices', f'hu_HU-{name}-medium'], check=True)
    v = PiperVoice.load(f'hu_HU-{name}-medium.onnx')
    def tts(t, f):
        with wave.open(f, 'wb') as w: v.synthesize_wav(t, w, syn_config=SynthesisConfig(length_scale=1.15))
else:
    from supertonic import TTS
    s = TTS(auto_download=True); st = s.get_voice_style(voice_name=name)
    def tts(t, f):
        w, _ = s.synthesize(t if t[-1] in '.!?' else t + '.', voice_style=st, lang='hu', total_steps=12, speed=.9); s.save_audio(w, f)

import torch, librosa
from faster_whisper import WhisperModel
asr = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8', cpu_threads=4)
mos = torch.hub.load('tarepan/SpeechMOS:v1.2.0', 'utmos22_strong', trust_repo=True)
norm = lambda t: re.sub(r'[^a-záéíóöőúüű ]', '', t.lower()).strip()
def cer(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
rows = []
for i, t in enumerate(TEXTS):
    wav = str(out / f'{i:02d}.wav'); tts(t, wav)
    x, sr = librosa.load(wav, sr=16000)
    seg, _ = asr.transcribe(x, language='hu', beam_size=5, condition_on_previous_text=False)
    h = ' '.join(q.text for q in seg).strip()
    rows.append(dict(text=t, heard=h, cer=round(cer(norm(t), norm(h)), 3), mos=round(float(mos(torch.from_numpy(x).unsqueeze(0), 16000)), 2), sec=round(len(x) / 16000, 2)))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libopus', '-b:a', '32k', wav[:-3] + 'ogg'], check=True); Path(wav).unlink()
(out / 'eredmeny.json').write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf-8')
print(name, 'CER', round(np.mean([r['cer'] for r in rows]), 3), 'MOS', round(np.mean([r['mos'] for r in rows]), 2), 'tökéletes', sum(r['cer'] == 0 for r in rows), '/', len(rows))
for r in rows: print(' ', r)
