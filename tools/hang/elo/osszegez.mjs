// Az élő beszéd mérésének két végén: szövegek kiírva a modellnek, aztán a felismert szöveg hibája betűben.
// node osszegez.mjs --szoveg <mondatok.json> <ki.json>     node osszegez.mjs <név> <eredmeny.json> [megengedett hiba]
import {readFileSync, writeFileSync} from 'node:fs';
import {kimond} from '../../../kimond.js';
const be = f => JSON.parse(readFileSync(f, 'utf8')), [a, b, c] = process.argv.slice(2);
if (a === '--szoveg') writeFileSync(c, JSON.stringify(be(b).map(kimond)));
else {
  const n = t => kimond(t).toLowerCase().replace(/[^a-záéíóöőúüű]/g, '').replace(/ly/g, 'j');
  const cer = (x, y) => { let d = [...Array(y.length + 1).keys()]; for (let i = 1; i <= x.length; i++) { const e = [i]; for (let j = 1; j <= y.length; j++) e[j] = Math.min(d[j] + 1, e[j - 1] + 1, d[j - 1] + (x[i - 1] !== y[j - 1])); d = e; } return d.at(-1) / x.length; };
  const s = be(b).map(r => ({...r, cer: cer(n(r.t), n(r.h))})), atl = k => s.some(r => k in r) ? (s.reduce((o, r) => o + r[k], 0) / s.length).toFixed(3) : '-';
  for (const r of s.filter(r => r.cer)) console.log(`   ${r.cer.toFixed(2)}  ${r.t}  →  ${r.h}`);
  console.log(`## ${a}: betűhiba ${atl('cer')}, hibátlan ${s.filter(r => !r.cer).length}/${s.length}, UTMOS ${atl('mos')}, valós idő aránya ${atl('rtf')} (az eredetié ugyanezen a gépen ${atl('rtf0')}), eltérés az eredetitől ${atl('mel')}`);
  if (c && atl('cer') > +c) process.exit(1);
}
