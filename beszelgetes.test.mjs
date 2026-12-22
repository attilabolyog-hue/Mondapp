import assert from 'node:assert/strict';
import {Talk} from './beszelgetes.js';
const t = new Talk({turns: [{say: 'Hogy vagy?', expect: ['jól', 'rosszul', 'fáradt vagyok'], hint: 'Jó…', model: 'Köszönöm, jól vagyok.', reply: 'Örülök!', choices: ['Jól', 'Fáradt vagyok']}, {say: 'Mit reggeliztél?', expect: ['*'], reply: 'Finom!'}]});
assert.equal(t.hear(['ma jól vagyok']).reply, 'Örülök!'); assert.equal(t.i, 1); assert.ok(t.hear(['kenyeret']).ok); assert.ok(t.over);
const k = new Talk({turns: [t.script.turns[0]]});
assert.equal(k.hear(['bla']).help, 'sugas'); assert.equal(k.hear(['bla']).help, 'valasztas'); assert.equal(k.hear(['bla']).help, 'minta'); assert.ok(k.hear(['köszönöm vagyok']).ok); assert.equal(k.good, 0);
console.log('beszelgetes.js rendben');
