// Az emulátoron futó appban a hang.js-en át három olyan mondatot kér, amihez nincs felvétel; méri az időt, és megnézi, hogy a leállítás azonnali-e.
// node tools/elo-teszt.mjs <szovegek.json: a kiírt mondatok ide kerülnek>
import {writeFileSync} from 'node:fs';
import {kimond} from '../kimond.js';
const M = ['Szia, örülök, hogy itt vagy! Ma 2026. december 22-e van.', 'Szeretnél inkább a kertről vagy a főzésről mesélni?', 'Zsuzsa 14:35-kor indul Szegedre, és 3 szál gyönyörű őszirózsát visz.'];
const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(p => p.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const w = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); w.get(m.id)?.(m); };
const ev = x => new Promise(r => { w.set(++id, m => r(m.result?.result?.value ?? m.result?.exceptionDetails?.exception?.description)); ws.send(JSON.stringify({id, method: 'Runtime.evaluate', params: {expression: `(async () => { const H = await import('./hang.js'); ${x} })()`, awaitPromise: true, returnByValue: true}})); });
let R = 0; const baj = s => { R = 1; console.log('HIBA:', s); };
const all = await ev('return Nativ.eloHang()'); console.log('állapot induláskor:', all); if (all !== 'tolt') baj('nincs hangmodell az appban');
await ev('H.eloMelegit()'); for (let i = 0; i < 60 && await ev('return Nativ.eloHang()') === 'tolt'; i++) await new Promise(r => setTimeout(r, 500));
console.log('betöltés után:', await ev('return Nativ.eloHang()'));
for (const m of M) {
  const r = JSON.parse(await ev(`const t = performance.now(), felv = H.recorded(${JSON.stringify(m)}), jo = await H.speak(${JSON.stringify(m)}); return JSON.stringify({felv, jo, mp: (performance.now() - t) / 1000, all: Nativ.eloHang()})`));
  console.log(m, r); if (!r.jo || r.felv || r.all !== 'kesz') baj('nem élő hang szólt');
}
const s = JSON.parse(await ev(`const p = H.speak(${JSON.stringify(M.join(' '))}); await new Promise(r => setTimeout(r, 4000)); const t = performance.now(); H.hush(); const jo = await p; const ms = performance.now() - t; const t2 = performance.now(), jo2 = await H.speak('Most már ezt mondom.'); return JSON.stringify({jo, ms, jo2, mp2: (performance.now() - t2) / 1000})`));
console.log('leállítás:', s); if (s.jo !== false || s.ms > 100 || s.jo2 !== true) baj('a leállítás vagy az utána kért mondat nem jó');
const g = JSON.parse(await ev(`const k = 'Holnap reggel sütünk egy finom almás pitét a kertben.', mer = async f => { const p = H.speak('Most először ezt a mondatot mondom el.'); if (f) H.elore(k); await p; const t = performance.now(); await H.speak(k); return (performance.now() - t) / 1000; }; return JSON.stringify({nelkule: await mer(false), elore: await mer(true)})`));
console.log('következő mondat előre kérve:', g); if (!(g.elore < g.nelkule - .3)) baj('az előre kért mondat nem gyorsabb');
writeFileSync(process.argv[2], JSON.stringify(M.map(kimond))); ws.close(); process.exit(R);
