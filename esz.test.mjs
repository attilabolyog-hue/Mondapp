import assert from 'node:assert/strict';
import {bont, uzenetek, Beszelgetes} from './esz.js';
const eq = assert.deepEqual;
eq(bont('Szia! Örülök neked. Kérsz kávét?\n> Igen, kérek | Nem kérek | Inkább teát'), {mondatok: ['Szia!', 'Örülök neked.', 'Kérsz kávét?'], valaszok: ['Igen, kérek', 'Nem kérek', 'Inkább teát']});
eq(bont('**Párizs** 😊 a fővárosa. Dr. Kovács mondta, kb. 3. alkalommal…').mondatok, ['Párizs a fővárosa.', 'Dr. Kovács mondta, kb. 3. alkalommal…']);
eq(bont('Tojás. Liszt. Te', false).mondatok, ['Tojás.', 'Liszt.']); eq(bont('A pi értéke 3.', false).mondatok, []); eq(bont('Jó. ', false).mondatok, ['Jó.']); eq(bont('Jó.\n> Ig', false), {mondatok: ['Jó.'], valaszok: []});
eq(bont('<think>hm. hm.</think>Jó napot').mondatok, ['Jó napot']); eq(bont('Jó?\n> Igen\n> Nem').valaszok, ['Igen', 'Nem']); eq(bont('  \n').mondatok, []);
const u = uzenetek({hallott: ['kávé kér', 'kávét kér', 'kávé kér'], rola: 'Kertje van.', most: new Date(2026, 11, 22, 15, 20)});
assert.match(u[0].content, /kedd/); assert.match(u[0].content, /Kertje van/); assert.equal(u.at(-1).content, 'kávé kér\n(A telefon így is hallhatta: kávét kér)');
// folyamatos válasz: minden mondat egyszer, sorrendben
const T = 'Jó napot! A leves finom. Szereted?\n> Igen | Nem', ki = [];
const b = new Beszelgetes(async (m, {onText}) => { for (let i = 1; i <= T.length; i++) onText(T.slice(0, i)); return T; });
const r = await b.kerdez(['leves'], x => ki.push(x)); eq(ki, ['Jó napot!', 'A leves finom.', 'Szereted?']); eq(r.valaszok, ['Igen', 'Nem']); assert.equal(b.mult.length, 2);
for (let i = 0; i < 20; i++) await b.kerdez(['x' + i]); assert.equal(b.mult.length, 12); assert.equal(b.mult[0].role, 'user');
// hiba, időtúllépés: dob, és nem jegyzi meg
const rossz = new Beszelgetes(async () => { throw new Error('net'); }); await assert.rejects(rossz.kerdez(['a'])); assert.equal(rossz.mult.length, 0);
const lassu = new Beszelgetes((m, {signal}) => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('idő'))))); await assert.rejects(lassu.kerdez(['a'], undefined, {hatar: 30}));
console.log('esz.js rendben');
