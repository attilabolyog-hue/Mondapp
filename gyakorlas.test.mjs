import assert from 'node:assert/strict';
import {Proba} from './gyakorlas.js';
const tick = () => new Promise(r => setTimeout(r, 5));
const make = (item, opt = {}) => {
  const log = [], v = {said: [], canHear: () => opt.hear !== false, buzz() { }, hush() { }, stopListening() { v.ear = null; }, playBlob: async () => true,
    speak: async (t, o = {}) => { v.said.push(o.rate || 1); return true; }, listen: o => v.ear = o, recordOnce: async () => ({blob: 1, loud: opt.loud !== false})};
  const p = new Proba(item, v, (k, d) => log.push([k, d]), {sleep: async () => { }, first: opt.first, near: opt.near});
  return {p, v, log, of: k => log.filter(l => l[0] === k).map(l => l[1])};
};
const kutya = {id: 'kutya', t: 'kutya', track: 'szo', level: 1};
{ // elsőre jó
  const x = make(kutya); await x.p.start(); x.v.ear.onHeard(['a kutya'], false);
  const {ms, ...k} = x.of('kesz')[0]; assert.deepEqual(k, {tries: 1, cue: 0, bad: [], judged: true, close: false, skipped: false}); assert.ok(ms >= 0);
}
{ // lépcsős segítség: újra, lassan, száj, együtt; a végén siker; közben sosem léptet
  const x = make(kutya); await x.p.start();
  for (let i = 0; i < 5; i++) { x.v.ear.onHeard(['tutya'], true); await tick(); assert.equal(x.of('kesz').length, 0); assert.ok(x.v.ear, 'segítség után újra figyel'); }
  assert.deepEqual(x.of('segit'), [1, 2, 3, 4, 5]); assert.deepEqual(x.v.said, [1, 1, .7, .7, 1, 1, 1]);
  assert.deepEqual(x.of('majdnem')[0].bad, [0]);
  x.v.ear.onHeard(['kutya'], true); assert.equal(x.of('kesz')[0].tries, 6); assert.deepEqual(x.of('kesz')[0].bad, [0]);
}
{ // ismert szó: előbb ő próbálja, minta nélkül; szigorú alapból, elnézőbb csak kérésre
  const x = make(kutya, {first: true}); await x.p.start(); assert.equal(x.v.said.length, 0); assert.ok(x.v.ear);
  const y = make(kutya, {near: .6}); await y.p.start(); for (let i = 0; i < 3; i++) { y.v.ear.onHeard(['tutya'], true); await tick(); } assert.equal(y.of('kesz')[0].close, true);
}
{ // félkész hallás nem hiba; kihagyás mindig megy, egyszer
  const x = make(kutya); await x.p.start(); x.v.ear.onHeard(['ku'], false); assert.equal(x.of('majdnem').length, 0);
  x.p.skip(); x.p.skip(); assert.deepEqual(x.of('kesz').map(k => k.skipped), [true]); assert.equal(x.v.ear, null);
}
{ // betű: felvétel, visszahallgatás, döntés
  const x = make({id: 'b:k', t: 'k', track: 'hang', level: 1}); await x.p.start(); assert.equal(x.v.ear, undefined);
  assert.equal(x.of('dontes').length, 1); await x.p.mic(); assert.equal(x.of('dontes').length, 2); x.p.accept(); assert.equal(x.of('kesz')[0].skipped, false);
}
{ // elmegy a net: átvált felvételre; halk felvétel nem számít
  const x = make(kutya, {loud: false}); await x.p.start(); x.v.ear.onState('net'); await x.p.mic(); assert.equal(x.of('mik').at(-1), 'halk'); assert.equal(x.p.tries, 0);
}
{ // képernyőváltás közben semmi nem szól tovább
  const x = make(kutya); await x.p.start(); x.p.stop(); assert.equal(x.v.ear, null); x.p.heard(['kutya'], true); assert.equal(x.of('kesz').length, 0);
}
console.log('gyakorlas ok'); process.exit(0);
