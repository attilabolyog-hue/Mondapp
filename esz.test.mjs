import assert from 'node:assert/strict';
import {bont, uzenetek, Beszelgetes} from './esz.js';
const eq = assert.deepEqual;
eq(bont('Szia! Örülök neked. Kérsz kávét?\n> Igen, kérek | Nem kérek | Inkább teát'), {mondatok: ['Szia!', 'Örülök neked.', 'Kérsz kávét?'], valaszok: ['Igen, kérek', 'Nem kérek', 'Inkább teát']});
eq(bont('**Párizs** 😊 a fővárosa. Dr. Kovács mondta, kb. 3. alkalommal…').mondatok, ['Párizs a fővárosa.', 'Dr. Kovács mondta, kb. 3. alkalommal…']);
eq(bont('Tojás. Liszt. Te', false).mondatok, ['Tojás.', 'Liszt.']); eq(bont('A pi értéke 3.', false).mondatok, []); eq(bont('Jó. ', false).mondatok, ['Jó.']); eq(bont('Jó.\n> Ig', false), {mondatok: ['Jó.'], valaszok: []});
eq(bont('<think>hm. hm.</think>Jó napot').mondatok, ['Jó napot']); eq(bont('Jó?\n> Igen\n> Nem').valaszok, ['Igen', 'Nem']); eq(bont('  \n').mondatok, []);
const u = uzenetek({hallott: ['kávé kér', 'kávét kér', 'kávé kér'], rola: 'Kertje van.', mikor: 'Ma kedd van.'});
assert.match(u[0].content, /kedd/); assert.match(u[0].content, /Kertje van/); assert.equal(u.at(-1).content, 'kávé kér\n(A telefon így is hallhatta: kávét kér)');
// folyamatos válasz: minden mondat egyszer, sorrendben
const T = 'Jó napot! A leves finom. Szereted?\n> Igen | Nem', ki = [];
const b = new Beszelgetes(async (m, {onText}) => { for (let i = 1; i <= T.length; i++) onText(T.slice(0, i)); return T; });
const r = await b.kerdez(['leves'], x => ki.push(x)); eq(ki, ['Jó napot!', 'A leves finom.', 'Szereted?']); eq(r.valaszok, ['Igen', 'Nem']); assert.equal(b.mult.length, 2);
for (let i = 0; i < 20; i++) await b.kerdez(['x' + i]); assert.equal(b.mult.length, 12); assert.equal(b.mult[0].role, 'user');
// vicc: a saját gyűjteményből, modell nélkül; a „még egyet” is
const vb = new Beszelgetes(async () => 'Modell.'), v1 = await vb.kerdez(['mondj egy viccet']), v2 = await vb.kerdez(['Mondj még egyet!'.replace('Mondj ', '')]); assert.ok(v1.mondatok.length > 0 && v1.valaszok.length === 3); assert.notDeepEqual(v1.mondatok, v2.mondatok); assert.equal(vb.mult.length, 4); eq((await vb.kerdez(['jó volt'])).mondatok, ['Modell.']);
// hiba, időtúllépés: dob, és nem jegyzi meg
const rossz = new Beszelgetes(async () => { throw new Error('net'); }); await assert.rejects(rossz.kerdez(['a'])); assert.equal(rossz.mult.length, 0);
const lassu = new Beszelgetes((m, {signal}) => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('idő'))))); await assert.rejects(lassu.kerdez(['a'], undefined, {hatar: 30}));
let kert; await new Beszelgetes(async k => { kert = k; return 'Jó.'; }).kerdez(['a'], undefined, {most: new Date(2026, 11, 22, 15, 20)}); assert.equal(kert.mikor, 'Ma kedd van, december huszonkettedike. Tizenöt óra húsz perc van.');
// a felhő szűrője és a folyamatos válasz olvasása
const {rendez, default: worker} = await import('./felho/worker.js'), {sorok} = await import('./esz-forras.js');
assert.equal(rendez({hallott: [' ', 5]}), null); eq(rendez({hallott: ['a'.repeat(999)], mult: [{role: 'system', content: 'x'}, {role: 'user', content: 'y', z: 1}], rola: 7}), {hallott: ['a'.repeat(400)], mult: [{role: 'user', content: 'y'}], rola: '', mikor: '', hanyadik: 1});
const al = {}, ki2 = [...sorok('data: {"response":"Szi', al), ...sorok('a"}\n\ndata: {"choices":[{"delta":{"content":"!"}}]}\ndata: [DONE]\n', al)]; eq(ki2, ['Szia', '!']);
const O = 'https://appassets.androidplatform.net', post = (b, origin = O) => new Request('https://x/', {method: 'POST', headers: {origin, 'content-type': 'application/json'}, body: JSON.stringify(b)});
let hivott = []; const env = {AI: {run: async (m, o) => { hivott.push([m, o]); if (m.includes('llama')) throw new Error('nincs'); return new Response('data: {"response":"Jó."}\n').body; }}};
const v = await worker.fetch(post({hallott: ['szia']}), env); assert.equal(v.status, 200); assert.match(await v.text(), /Jó/); assert.equal(hivott.length, 2); assert.equal(hivott[1][1].messages[0].role, 'system'); assert.equal(hivott[1][1].chat_template_kwargs.enable_thinking, false);
hivott = []; await worker.fetch(post({hallott: ['szia'], hanyadik: 101}), env); assert.match(hivott[0][0], /gemma/);   // a nap végén a takarékos modell jön
assert.equal((await worker.fetch(post({hallott: ['szia']}, 'https://mas.hu'), env)).status, 403); assert.equal((await worker.fetch(post({}), env)).status, 400);
assert.equal((await worker.fetch(post({hallott: ['a']}), {AI: {run: async () => { throw new Error('4006: you have used up your daily free allocation of 10,000 neurons'); }}})).status, 429);
let st = 200; for (let i = 0; i < 25; i++) st = (await worker.fetch(post({hallott: ['a']}), env)).status; assert.equal(st, 429);
console.log('esz.js rendben');
