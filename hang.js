// Hang be és ki. Kimenet: családi felvétel > beépített felvétel > élő hang (ugyanaz a hang, a telefon számolja) > a telefon magyar hangja.
// Bemenet: a natív app felismerője (window.Nativ), böngészőben a Web Speech. A kettő sosem megy egyszerre.
import {kimond} from './kimond.js';
const N = window.Nativ;
export const native = !!N;

// ---------- kimenet ----------
let clips = {};                               // szöveg → fájlnév (hang/lista.json, a tools/hang készíti)
export const loadClips = () => fetch('hang/lista.json').then(r => r.ok ? r.json() : {}).then(j => { clips = j; }).catch(() => { });
let family = async () => null;                // szöveg-azonosító → Blob; az app adja meg
export const setFamily = fn => { family = fn; };
const key = t => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
const audio = new Audio(); let blobUrl = null, token = 0, ended = null;

function voiceWeb() { return window.speechSynthesis?.getVoices().find(v => v.lang.replace('_', '-').startsWith('hu')); }
export const recorded = t => !!clips[key(t)];
const elo = () => (N?.eloHang?.() || 'nincs') !== 'nincs';
export const canSpeak = t => !!clips[key(t)] || elo() || (N ? N.vanHang() : !!voiceWeb());
export const eloMelegit = () => { if (elo()) N.mondElo('', 1, ''); };   // előre betölti az élő hangot, hogy az első válasz ne várjon rá; beszélgetés nyitásakor hívd
export const elore = (text, rate = 1) => { if (elo() && !recorded(text)) N.mondElore(kimond(text), rate * tempo); };   // a következő mondat elkészül, amíg az előző szól; a speak() ugyanezzel a szöveggel azonnal kezdi

const viaTts = (text, rate) => new Promise(res => {
  const limit = setTimeout(res, 3000 + 170 * text.length / rate);   // ha a telefon nem jelzi a végét
  ended = () => { clearTimeout(limit); res(); };
  if (N) { ttsId = String(Date.now()); N.mond(text, .85 * rate, ttsId); return; }
  if (!window.speechSynthesis) return ended();
  const u = new SpeechSynthesisUtterance(text), v = voiceWeb(); u.lang = 'hu-HU'; u.rate = .85 * rate; if (v) u.voice = v;
  u.onend = u.onerror = ended; speechSynthesis.speak(u);
});
// Bármilyen mondat, net nélkül. 'hiba', ha ezen a telefonon nem megy.
const viaElo = (text, rate) => new Promise(res => {
  if (!elo()) return res('hiba');
  const limit = setTimeout(() => { N.csend(); res('hiba'); }, 20000 + 500 * text.length / rate);
  ended = h => { clearTimeout(limit); res(h); }; ttsId = String(Date.now()); N.mondElo(kimond(text), rate, ttsId);
});
const viaAudio = (src, rate) => new Promise(res => { ended = res; audio.src = src; audio.defaultPlaybackRate = audio.playbackRate = rate; audio.onended = res; audio.onerror = () => res('hiba'); audio.play().catch(() => res('hiba')); });
let ttsId = '', tempo = 1; export const setTempo = x => { tempo = x; };   // a család lassabb beszédet kérhet

// Kimondja a szöveget. rate: 1 rendes, .7 lassú. part: a felvételnek csak az eleje (0..1), sub: ugyanez szövegként, ha nincs felvétel. Igaz, ha végigért; hamis, ha közben mást kértek vagy elhallgattatták.
export async function speak(text, {rate = 1, id, part, sub} = {}) {
  hush(); const t = token; ear?.hold(); rate *= tempo;
  const own = id ? await family(id).catch(() => null) : null, file = clips[key(text)];
  if (t !== token) return false;
  if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
  const cut = part && setInterval(() => { const left = audio.duration * part + .06 - audio.currentTime; if (left < .06) audio.volume = Math.max(0, left / .06); if (left <= 0) { audio.pause(); ended?.(); } }, 15);
  if (own) await viaAudio(blobUrl = URL.createObjectURL(own), rate);
  else if ((!file || await viaAudio('hang/' + file, rate) === 'hiba') && t === token && await viaElo(sub || text, rate) === 'hiba' && t === token) await viaTts(sub || text, rate);
  if (cut) clearInterval(cut); audio.volume = 1;
  ended = null;
  if (t !== token) return false;
  ear?.go(); return true;
}
export function hush() {
  token++; ttsId = ''; audio.pause(); if (N) N.csend(); else window.speechSynthesis?.cancel();
  const e = ended; ended = null; e?.();
}

// ---------- bemenet ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canHear = () => native || !!SR;
let ear = null;                               // az egyetlen élő figyelés

// Figyel, amíg le nem állítják; beszéd közben szünetel, a felismerő megszakadásait magától újraindítja.
// onHeard(lehetőségek[], végleges?)  onLevel(0..1)  onState('var'|'figyel'|'beszel'|'pihen'|'tiltva'|'net'|'nincs')
export function listen({words = [], onHeard, onLevel = () => { }, onState = () => { }, limit = 120000}) {
  stopListening();
  let on = true, held = false, rec = null, timer = 0, fails = 0, last = Date.now();
  const me = ear = {
    hold() { held = true; clearTimeout(timer); halt(); onState('var'); },
    go() { held = false; last = Date.now(); start(250); },
    stop() { on = false; clearTimeout(timer); halt(); onLevel(0); if (ear === me) ear = null; },
    setWords(w) { words = w; last = Date.now(); },
    native: handle,
  };
  const halt = () => { if (N) N.elhallgat(); else if (rec) { const r = rec; rec = null; r.onend = r.onresult = r.onerror = null; r.abort(); } };
  const end = state => { me.stop(); onState(state); };
  function start(ms) {
    clearTimeout(timer); if (!on || held) return;
    if (Date.now() - last > limit) return end('pihen');
    timer = setTimeout(() => { if (on && !held) N ? N.hallgat(JSON.stringify({szavak: words})) : web(); }, ms);
  }
  function heard(alts, fin) { alts = alts.filter(a => a?.trim()); if (alts.length) { fails = 0; last = Date.now(); onHeard(alts, fin); } }
  function handle(e) {                        // a natív app eseményei
    if (!on || held) return;
    if (e.t === 'kesz') onState('figyel'); else if (e.t === 'kezdi') onState('beszel');
    else if (e.t === 'ero') onLevel(Math.max(0, Math.min(1, (e.v + 2) / 12)));
    else if (e.t === 'resz') heard(e.alt, false);
    else if (e.t === 'vege') { heard(e.alt, true); start(120); }
    else if (e.t === 'hiba') {
      if (e.kod === 9) end('tiltva'); else if (e.kod === -1) end('nincs');
      else if ([1, 2, 4, 12, 13].includes(e.kod)) { if (++fails > 1) end('net'); else start(600); }
      else start(e.kod === 8 ? 700 : 200);    // csend, nem értette, foglalt: újra
    }
  }
  function web() {
    const r = rec = new SR(); r.lang = 'hu-HU'; r.interimResults = true; r.maxAlternatives = 5;
    r.onstart = () => onState('figyel'); r.onspeechstart = () => onState('beszel');
    r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) heard([...e.results[i]].map(a => a.transcript), e.results[i].isFinal); };
    r.onerror = e => { if (/not-allowed/.test(e.error)) end('tiltva'); else if (e.error === 'network' && ++fails > 1) end('net'); };
    r.onend = () => { if (rec === r) { rec = null; start(250); } };
    try { r.start(); } catch { rec = null; start(600); }
  }
  if (!canHear()) { on = false; ear = null; onState('nincs'); return me; }
  onState('var'); start(0);
  return me;
}
export const stopListening = () => ear?.stop();
export const listening = () => !!ear;

// Betűkhöz, szótagokhoz és net nélkül: felveszi, és visszaadja a hangot, hogy összehasonlíthassa a mintával.
export async function recordOnce(ms = 3000, onLevel = () => { }) {
  stopListening(); hush();
  const st = await navigator.mediaDevices.getUserMedia({audio: true}), mr = new MediaRecorder(st), parts = [];
  const ctx = new AudioContext(), an = ctx.createAnalyser(), buf = new Float32Array(an.fftSize = 1024); ctx.createMediaStreamSource(st).connect(an);
  let raf = 0, peak = 0; const meter = () => { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const l = Math.min(1, Math.sqrt(s / buf.length) * 8); peak = Math.max(peak, l); onLevel(l); raf = requestAnimationFrame(meter); };
  return new Promise(res => {
    mr.ondataavailable = e => parts.push(e.data);
    mr.onstop = () => { cancelAnimationFrame(raf); onLevel(0); st.getTracks().forEach(t => t.stop()); ctx.close(); res({blob: new Blob(parts, {type: mr.mimeType}), loud: peak > .06}); };
    mr.start(); meter(); setTimeout(() => mr.state === 'recording' && mr.stop(), ms);
  });
}
export const playBlob = async b => { hush(); const t = token, u = URL.createObjectURL(b); await viaAudio(u, 1); URL.revokeObjectURL(u); return t === token; };

// ---------- natív események, rezgés, ébrenlét ----------
const other = new Set(); export const onNative = fn => other.add(fn);
window.nativ = e => {
  if (e.t === 'mondta') { if (e.id && e.id === ttsId) { const f = ended; ended = null; f?.(e.hiba && 'hiba'); } }
  else if (e.t === 'hatter') { hush(); stopListening(); for (const f of other) f(e); }
  else if (['szel', 'offline', 'eloter', 'tts-nincs'].includes(e.t)) for (const f of other) f(e);
  else ear?.native(e);
};
export const buzz = kind => { if (N) N.rezeg(kind); else navigator.vibrate?.(kind === 'jo' ? [12, 60, 24] : kind === 'nem' ? 30 : 8); };
export const awake = on => N?.ebren(on);
