// Összegyűjti, mit mond ki az app rögzített hangon.  node tools/hang/szovegek.mjs [kimenet.json]
// Összefűzés a generálás után:                       node tools/hang/szovegek.mjs --osszefuz <mappa>
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import {sample} from '../../nyelv.js';
const root = new URL('../../', import.meta.url), src = f => fs.readFileSync(new URL(f, root), 'utf8');
export const key = t => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();      // ugyanaz, mint a hang.js-ben

if (process.argv[2] === '--osszefuz') {
  const dir = process.argv[3], js = p => fs.readdirSync(dir).filter(f => f.startsWith(p)).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const lista = {}; for (const l of js('lista-')) for (const [t, f] of Object.entries(l)) lista[key(t)] = f;
  const out = new URL('hang/', root); fs.mkdirSync(out, {recursive: true});
  for (const f of Object.values(lista)) fs.copyFileSync(path.join(dir, f), new URL(f, out));
  let old = {}; try { old = JSON.parse(fs.readFileSync(new URL('lista.json', out), 'utf8')); } catch { }
  fs.writeFileSync(new URL('lista.json', out), JSON.stringify({...old, ...lista}));
  const rep = js('jelentes-').flat(), bad = rep.filter(r => r.cer > 0).sort((a, b) => b.cer - a.cer);
  fs.writeFileSync(path.join(dir, 'gyanus.json'), JSON.stringify(bad, null, 0).replace(/\},/g, '},\n'));
  console.log('felvétel', rep.length, 'pontosan visszaértett', rep.length - bad.length, 'eltér', bad.length, 'erősen eltér (>25%)', bad.filter(r => r.cer > .25).length);
  process.exit(0);
}

const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['words.js', 'jatekok.js', 'tartalom.js', 'jatekok2.js', 'hangkepzes.js']) vm.runInContext(src(f) + (f === 'words.js' ? ';window.GROUPS=GROUPS' : ''), ctx);
const T = ctx.TARTALOM, out = new Map(), add = (...a) => { for (const t of a.flat(9)) if (typeof t === 'string' && /\p{L}/u.test(t) && !t.includes('_')) for (const p of t.split(/\{\w+\}/)) if (/\p{L}/u.test(p)) out.set(key(p), out.get(key(p)) || p.trim()); };
for (const c of ctx.GROUPS.flatMap(g => g.cats)) for (const i of c.items) c.kind === 'letter' ? add(sample(i.t), i.cap) : c.kind === 'game' ? add(i.q, i.t, i.a, i.opts) : add(i.t);
for (const c of ctx.GROUPS.flatMap(g => g.cats)) if (c.hint) add(c.hint);
for (const c of [...T.words, ...T.phrases]) add(c.items.map(i => i.t));
for (const v of T.verbs) add(v.qWho, v.qWhat, v.wrong, v.pairs.map(p => [p.who, p.what, p.s]), v.full);
for (const p of T.pairs.flatMap(p => p.items)) add(p.a, p.b, p.ha, p.hb);
for (const s of T.auto.series) add(s.items); for (const r of [...T.auto.replies, ...T.auto.proverbs, ...T.auto.songs]) add(r.say, r.start, r.model);
for (const s of T.scripts) add(s.intro, s.outro, s.turns.map(t => [t.say, t.model, t.reply, t.choices || [], (t.on || []).map(o => o.reply)]));
(function walk(o) { typeof o === 'string' ? add(o) : o && typeof o === 'object' && Object.values(o).forEach(walk); })(T.assistant);
for (const g of ctx.JATEKOK2) { add(g.how); for (const i of g.items) add(i.say, i.q, i.clue, i.a, i.opts, i.steps, (i.words || []).map(w => [w.w, w.clue]), (i.pairs || []).map(p => p.filter(x => /\p{L}/u.test(x)))); }
for (const s of Object.values(ctx.Artic.sounds)) add(s.steps);
try { add(JSON.parse(src('tools/hang/felulet.json'))); } catch { }       // a felület saját mondatai

const say = t => t.replace(/[„”"]/g, '').replace(/\s*…[.!?]*$/, ',').replace(/\s*…\s*/g, ', ').replace(/^, /, '').replace(/\b112\b/g, 'száztizenkettő').replace(/\bWC\b/g, 'vécé').replace(/[:;]+$/, ',').trim();
let have = {}; try { have = JSON.parse(src('hang/lista.json')); } catch { }
const csakUjra = /csak ujra/.test(src('tools/hang/keres.txt'));        // keres.txt: „csak ujra” → csak az ujra.json, az új szövegek nem
const list = [...out].filter(([k]) => !csakUjra && !have[k] && !/^[bcdfghjklmnpqrstvwxz]$/.test(k)).map(([, t]) => ({t, ...(say(t) !== t && {m: say(t)})}));
try { for (const x of JSON.parse(src('tools/hang/ujra.json'))) list.push({...x, ...(say(x.t) !== x.t && {m: say(x.t)})}); } catch { }   // gyengén sikerült felvételek újra
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(list));
console.log('szöveg', out.size, 'új', list.length, 'betű', list.reduce((a, x) => a + x.t.length, 0));
