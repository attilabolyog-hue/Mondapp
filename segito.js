// A hangsegéd megértő része: a hallott mondatból kitalálja, mit kér a beszélő. Net nélkül működik. Önellenőrzés: node segito.test.mjs
import {numWord} from './nyelv.js';

const NAMES = {á: 'á', a: 'a', bé: 'b', be: 'b', cé: 'c', ce: 'c', csé: 'cs', cse: 'cs', dé: 'd', de: 'd', dzé: 'dz', dzsé: 'dzs', é: 'é', e: 'e', ef: 'f', eff: 'f', gé: 'g', ge: 'g', gyé: 'gy', há: 'h', ha: 'h', i: 'i', í: 'í', jé: 'j', je: 'j', ká: 'k', ka: 'k',
  el: 'l', ell: 'l', em: 'm', emm: 'm', en: 'n', enn: 'n', eny: 'ny', enny: 'ny', o: 'o', ó: 'ó', ö: 'ö', ő: 'ő', pé: 'p', pe: 'p', er: 'r', err: 'r', es: 's', ess: 's', esz: 'sz', té: 't', te: 't', tyé: 'ty', u: 'u', ú: 'ú', ü: 'ü', ű: 'ű', vé: 'v', ve: 'v', zé: 'z', ze: 'z', zsé: 'zs'};
export const letterFrom = w => { w = w.toLowerCase().replace(/[^\p{L}]/gu, ''); return /^(dzs|dz|cs|gy|ly|ny|sz|ty|zs|[a-záéíóöőúüű])$/.test(w) ? w : NAMES[w] || null; };

const DAYS = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
const ORD = {1: 'elseje', 2: 'másodika', 3: 'harmadika', 4: 'negyedike', 5: 'ötödike', 6: 'hatodika', 7: 'hetedike', 8: 'nyolcadika', 9: 'kilencedike', 10: 'tizedike', 20: 'huszadika', 30: 'harmincadika'};
const ordinal = n => ORD[n] || (n < 20 ? 'tizen' : n < 30 ? 'huszon' : 'harminc') + (n % 10 === 1 ? 'egyedike' : n % 10 === 2 ? 'kettedike' : ORD[n % 10]);
export const timeText = d => `${cap(numWord(d.getHours()))} óra${d.getMinutes() ? ` ${numWord(d.getMinutes())} perc` : ''} van.`;
export const dateText = d => `Ma ${DAYS[d.getDay()]} van, ${MONTHS[d.getMonth()]} ${ordinal(d.getDate())}.`;
const cap = s => s[0].toUpperCase() + s.slice(1);

// Visszaad: {do, arg, say}. A do értékei: mondd, hang, gyakorlas, tema, jatek, beszel, haladas, ido, datum, baj, faradt, segits, szia, koszonom, ujra, lassan, ismeretlen
export function understand(text, {topics = [], games = [], now = new Date()} = {}) {
  const t = text.toLowerCase().replace(/[.,!?„”"]/g, ' ').replace(/\s+/g, ' ').trim();
  const pick = (list, n = 5) => list.find(x => t.includes(x.toLowerCase().slice(0, Math.max(n, x.length - 2))));
  let m;
  // Biztonság mindenek előtt.
  if (/(^| )mentő|száztizenkettő|\b112\b|rosszul vagyok|rosszul érzem|nem kapok levegőt|elzsibbadt|zsibbad|szédülök|elestem|baj van|fáj a (mell|szív)/.test(t)) return {do: 'baj', say: 'Ha baj van, szólj valakinek, vagy hívd a száztizenkettőt.'};
  if ((m = t.match(/(?:^| )(\S+) (?:betű|hang)(?:ot|t|ját)?(?: |$)/)) && !/^(a|az|melyik|milyen|minden|egy|ezt a|másik)$/.test(m[1]) && letterFrom(m[1])) return {do: 'hang', arg: letterFrom(m[1])};
  if ((m = t.match(/(?:^| )az? (á|a|e|é|i|o|ó|ö|ő|u|ü) (?:betű|hang)/))) return {do: 'hang', arg: m[1]};
  if ((m = t.match(/hogy(?:an)? (?:kell |lehet )?(?:ki)?(?:mond\S*|ejt\S*)(?: ki)?(?: azt)?(?: a szót)?(?: hogy)? (?:az? )?(.+)$/)) || (m = t.match(/(?:^| )mond(?:d|jad)(?: ki)?(?: nekem)?(?: azt| ezt)?(?: hogy)? (?:az? )?(.+)$/)) || (m = t.match(/hogy(?:an)? van az(?: hogy)? (.+)$/))) {
    const x = m[1].replace(/ (szót|szó|szavat|kifejezést|mondatot)$/, '').replace(/^(ki|azt|hogy) /, '').trim();
    if (letterFrom(x) && x.length <= 3 && x.length > 1 || x.length === 1) return {do: 'hang', arg: letterFrom(x)};
    if (x && !/^(újra|megint|még egyszer|lassabban|valamit|ki)$/.test(x)) return {do: 'mondd', arg: x};
  }
  if (/hány óra|mennyi az idő|mennyi idő van/.test(t)) return {do: 'ido', say: timeText(now)};
  if (/milyen nap|hányadika|hanyadika|mi a dátum|melyik nap/.test(t)) return {do: 'datum', say: dateText(now)};
  if (/lassabban|lassan mond|túl gyors/.test(t)) return {do: 'lassan'};
  if (/még ?egyszer|ismételd|mondd újra|megint mondd|nem értettem/.test(t)) return {do: 'ujra'};
  if (/fáradt|elfárad|pihen|elég volt|abbahagy/.test(t)) return {do: 'faradt'};
  const g = pick(games); if (g && /játs[sz]|játék/.test(t) || g && t.split(' ').length <= 3) return {do: 'jatek', arg: g};
  if (/játs[sz]|játék/.test(t)) return {do: 'jatek'};
  if (/beszélges|beszéljünk|meséljünk|mesélj|dumál/.test(t)) return {do: 'beszel'};
  const c = pick(topics); if (c && /gyakorol|tanul|szeretn|mutas|jöhet|kérem|legyen/.test(t)) return {do: 'tema', arg: c};
  if (/gyakorol|gyakorlás|kezdjük|kezdhetjük|tanuljunk|napi feladat|mai feladat/.test(t)) return {do: 'gyakorlas'};
  if (/haladás|hol tartok|mennyit gyakoroltam|eredmény/.test(t)) return {do: 'haladas'};
  if (/segíts|segítség|nem megy|nem sikerül|nem tudom|mit tudsz|mit csinál/.test(t)) return {do: 'segits'};
  if (/^(szia|sziasztok|szervusz|helló|hello|hahó|jó reggelt|jó napot|jó estét|üdv)/.test(t)) return {do: 'szia'};
  if (/köszönöm|köszi|kösz\b/.test(t)) return {do: 'koszonom'};
  return {do: 'ismeretlen', arg: text.trim()};
}
