// A megszólalás sorrendje utánzott telefonnal: felvétel, aztán élő hang, és csak hiba esetén a telefon hangja.
import assert from 'node:assert/strict';
const napló = []; let allapot = 'kesz', eloHiba = false, vegigmond = true;
const vege = (id, hiba) => setTimeout(() => window.nativ({t: 'mondta', id, ...(hiba && {hiba})}), 5);
globalThis.window = {Nativ: {vanHang: () => true, csend() { }, eloHang: () => allapot,
  mondElo(t, r, id) { napló.push('élő: ' + t); if (vegigmond) vege(id, eloHiba); }, mondElore: t => napló.push('előre: ' + t), mond(t, r, id) { napló.push('telefon: ' + t); vege(id); }}};
globalThis.Audio = class { play() { napló.push('felvétel: ' + this.src); setTimeout(() => this.onended?.(), 5); return Promise.resolve(); } pause() { } };
globalThis.fetch = async () => ({ok: true, json: async () => ({'jó reggelt': 'a.ogg'})});
const H = await import('./hang.js'); await H.loadClips();
const kell = async (t, v, sorok) => { napló.length = 0; assert.equal(await H.speak(t), v, t); assert.deepEqual(napló, sorok); };
await kell('Jó reggelt!', true, ['felvétel: hang/a.ogg']);
await kell('Kérek 2 almát.', true, ['élő: Kérek két almát.']);
eloHiba = true; await kell('Kérek 2 almát.', true, ['élő: Kérek két almát.', 'telefon: Kérek 2 almát.']);
allapot = 'nincs'; await kell('Kérek 2 almát.', true, ['telefon: Kérek 2 almát.']);
allapot = 'kesz'; eloHiba = false; vegigmond = false; napló.length = 0; const p = H.speak('Hosszú mondat.'); await new Promise(r => setTimeout(r, 5)); H.hush(); assert.equal(await p, false); assert.deepEqual(napló, ['élő: Hosszú mondat.']);
napló.length = 0; H.elore('Van 3 alma.'); H.elore('Jó reggelt!'); assert.deepEqual(napló, ['előre: Van három alma.']);
allapot = 'tolt'; assert.ok(H.canSpeak('bármi'));
console.log('hang.js rendben'); process.exit(0);
