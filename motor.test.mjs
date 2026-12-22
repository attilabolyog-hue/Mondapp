import assert from 'node:assert/strict';
import {tired, load, record, choose, daily, streak, doneToday, dayNo, hearSounds, hardSounds, known, score} from './motor.js';
const D = 20000, W = Array.from({length: 40}, (_, i) => ({id: 'w' + i, t: ['ló', 'kéz', 'hó', 'méz'][i % 4], track: 'szo', level: 1 + (i / 10 | 0)}));
let s = load('{"ok":{"kutya":2,"b:a":5},"day":"2026-12-20","n":3,"streak":4,"last":"2026-12-20"}');
assert.equal(s.it.kutya.b, 2); assert.equal(s.it['b:a'].b, 3); assert.equal(s.streak, 4);
assert.equal(load('szemét').v, 2); assert.equal(load(JSON.stringify(s)).streak, 4);
s = load(null);
for (let i = 0; i < 8; i++) record(s, W[i], {tries: 1}, D);
assert.equal(s.lv.szo, 2); assert.equal(doneToday(s, D), 8); assert.equal(streak(s, D), 1);
for (let i = 10; i < 15; i++) record(s, W[i], {skipped: true}, D);
assert.equal(s.lv.szo, 1); assert.equal(doneToday(s, D), 8);
record(s, W[0], {tries: 1}, D + 1); assert.equal(streak(s, D + 1), 2); assert.equal(streak(s, D + 3), 2); assert.equal(streak(s, D + 4), 0);
assert.ok(score({tries: 1}) === 1 && score({tries: 9, cue: 4}) === .2);
s = load(null); const c = choose(s, W, 10, {d: D, rnd: () => .5}); assert.equal(c.length, 10); assert.ok(c.every(i => i.level === 1)); assert.ok(/[kl]/.test(c[0].t));
record(s, W[0], {tries: 8, cue: 3}, D); assert.equal(choose(s, W, 4, {d: D + 1})[0].id, 'w0');
for (let i = 0; i < 10; i++) hearSounds(s, 'róka', [0]); assert.equal(hardSounds(s)[0], 'r');
for (let i = 0; i < 3; i++) record(s, W[5], {tries: 1}, D); assert.ok(known(s, W[5]));
const pool = [...W, ...['a', 'k', 'r'].map(t => ({id: 'b:' + t, t, track: 'hang', level: 1})), {id: 's:ka', t: 'ka', track: 'szotag', level: 1}, {id: 'p1', t: 'Kérek vizet.', track: 'kifejezes', level: 1}];
const day = daily(s, pool, {d: D}); assert.equal(day[0].t, 'r'); assert.equal(new Set(day).size, day.length); assert.equal(day.at(-1).track, 'szo');
assert.equal(dayNo(new Date(2026, 11, 22, 0, 30).getTime()), dayNo(new Date(2026, 11, 22, 23, 30).getTime()));
{ // fáradás: két jel kell hozzá
  const jo = Array(6).fill({p: 1, ms: 2000}), rossz = Array(5).fill({p: .4, ms: 4000});
  assert.ok(tired([...jo, ...rossz])); assert.ok(!tired([...jo, ...jo])); assert.ok(!tired([...jo, ...Array(5).fill({p: .4, ms: 2000})]));
}
console.log('motor.js rendben');
