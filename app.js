// Belépő: méretek a rendszertől, hangok betöltése, téma, indulás. A képernyők a kepernyok.js, jatek.js, beszel.js fájlokban.
import {H, S, indul, opt, kepernyok, nyit, ful, vissza, felso, POOL, BETUK, SZOTEMAK, MONDATTEMAK, kep} from './mag.js';
import './kepernyok.js'; import './jatek.js'; import './beszel.js';
import {tema, felolvas} from './kepernyok.js';
import {JATEKOK} from './jatek.js';
import {units, soundOf} from './nyelv.js';

const N = window.Nativ, R = document.documentElement.style;
const szel = v => { if (Array.isArray(v)) { R.setProperty('--fel', v[0] + 'px'); R.setProperty('--also', v[2] + 'px'); } };
if (N) { try { szel(JSON.parse(N.szel())); } catch { } } else { R.setProperty('--fel', 'env(safe-area-inset-top,0px)'); R.setProperty('--also', 'env(safe-area-inset-bottom,0px)'); }
H.onNative(e => { if (e.t === 'szel') szel(e.v); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', tema);
tema(); H.setTempo(opt('tempo', 1)); H.loadClips();
indul(document.getElementById('app'));
if (!N && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });

// Önellenőrzés (az APK-teszt és a tools hívja): minden képernyő felépül-e, minden hanghoz van-e ábra, minden feladatnak van-e azonosítója.
window.onellenorzes = () => {
  const b = []; const id = new Set(); for (const i of POOL) { if (!i.id || !i.t) b.push('üres elem'); if (i.track === 'szo' && id.has(i.id)) b.push('kétszer: ' + i.id); if (i.track === 'szo') id.add(i.id); if (!(i.level >= 1 && i.level <= 4) && i.track !== 'hang') b.push('szint: ' + i.t); }
  for (const i of BETUK) if (!window.Szaj3D.has(i.t) || window.Szaj3D.steps(i.t).length !== 3) b.push('nincs ábra: ' + i.t);
  for (const j of JATEKOK) if (!j.items?.length || j.items.some(i => !i.id || !(i.level >= 1))) b.push('játék: ' + j.cim);
  for (const n of ['hangok', 'szavak', 'jatek', 'ma']) { try { ful(n); } catch (e) { b.push(n + ': ' + e.message); } }
  return b.length ? 'hiba: ' + b.slice(0, 8).join('; ') : `rendben: ${id.size} szó, ${POOL.length} feladat, ${BETUK.length} hang, ${JATEKOK.length} játék, ${JATEKOK.reduce((a, j) => a + j.items.length, 0)} játékfeladat`;
};
window.Mondapp = {felolvas, tema, nyit, ful, vissza, felso, S, JATEKOK, POOL, SZOTEMAK, MONDATTEMAK, H};
