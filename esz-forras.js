// Melyik nyelvi modell felel a beszélgetésben. forras() → hivo(kérés, {onText, signal}) vagy null, ha most nincs elérhető.
const FELHO = 'https://monddapp.monddapp.workers.dev';   // a felho/worker.js címe (üresen: nincs felhős ész)

// A Workers AI folyamatos válasza: „data: {…}” sorok, a szöveg a response vagy a choices[0].delta.content mezőben.
export function* sorok(darab, allapot) {
  allapot.p = (allapot.p || '') + darab; const l = allapot.p.split('\n'); allapot.p = l.pop();
  for (const s of l) { const m = s.match(/^data:\s*(\{.*)$/); if (m) { try { const j = JSON.parse(m[1]); const t = j.choices?.[0]?.delta?.content ?? j.response; if (t) yield String(t); } catch { } } }
}
// Hányadik kérdés ma (UTC szerint, mert a napi keret is akkor indul újra): a szerver ebből tudja, mikor kell takarékosabb modell.
const hanyadik = () => { const n = new Date().toISOString().slice(0, 10); let [d, k] = (localStorage.getItem('mondapp-esz') || '').split(' '); k = d === n ? +k + 1 : 1; localStorage.setItem('mondapp-esz', `${n} ${k}`); return k; };
async function felho(keres, {onText, signal}) {
  const r = await fetch(FELHO, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({...keres, hanyadik: hanyadik()}), signal}); if (!r.ok) throw new Error('felhő ' + r.status);
  const o = r.body.pipeThrough(new TextDecoderStream()).getReader(), a = {}; let s = '';
  for (;;) { const {done, value} = await o.read(); for (const t of sorok(done ? '\n' : value, a)) onText(s += t); if (done) return s;
    if (/(^|\n)\s*>.*\S.*\n/.test(s)) { o.cancel().catch(() => { }); return s; } }   // a felkínált válaszok után vége: néha tovább írná, és az a napi keretet fogyasztja
}
export const forras = () => window.ESZ_PROBA || (FELHO && navigator.onLine !== false ? felho : null);
