// Felolvasáshoz kiírja, amit a hangmodell nem tud magától: számok, idő, dátum, mértékegységek, rövidítések. Önellenőrzés: node kimond.test.mjs
const E = ['nulla', 'egy', 'kettő', 'három', 'négy', 'öt', 'hat', 'hét', 'nyolc', 'kilenc'];
const T = ['', 'tizen', 'huszon', 'harminc', 'negyven', 'ötven', 'hatvan', 'hetven', 'nyolcvan', 'kilencven'];
const kis = n => n < 10 ? E[n] : n === 10 ? 'tíz' : n === 20 ? 'húsz' : n < 100 ? T[n / 10 | 0] + (n % 10 ? E[n % 10] : '') : (n < 200 ? '' : jelzo(E[n / 100 | 0])) + 'száz' + (n % 100 ? kis(n % 100) : '');
const jelzo = s => s.replace(/kettő$/, 'két');   // két alma, de: kettő
// 2000 fölött az ezresek külön szóba kerülnek, így lélegzik a hosszú szám.
export function szam(n) {
  n = Math.round(n); if (n < 1000) return kis(n); if (n >= 1e12) return [...String(n)].map(c => E[c]).join(' ');
  const [h, nev] = n < 1e6 ? [1e3, 'ezer'] : n < 1e9 ? [1e6, 'millió'] : [1e9, 'milliárd'], a = n / h | 0, b = n % h;
  return (a === 1 && h === 1e3 ? '' : jelzo(szam(a))) + nev + (b ? (n < 2000 ? '' : ' ') + szam(b) : '');
}
// Tőszámnévből sorszámnév: a végződés az utolsó tagon változik.
const SOR = [['nulla', 'nulladik'], ['egy', 'egyedik'], ['kettő', 'kettedik'], ['három', 'harmadik'], ['négy', 'negyedik'], ['öt', 'ötödik'], ['hat', 'hatodik'], ['hét', 'hetedik'], ['nyolc', 'nyolcadik'], ['kilenc', 'kilencedik'], ['tíz', 'tizedik'], ['húsz', 'huszadik'],
  ['harminc', 'harmincadik'], ['száz', 'századik'], ['ezer', 'ezredik'], ['millió', 'milliomodik'], ['milliárd', 'milliárdodik'], ['ven', 'venedik'], ['van', 'vanadik']];
export const sorszam = n => { if (n === 1) return 'első'; if (n === 2) return 'második'; const s = szam(n), [v, u] = SOR.find(([v]) => s.endsWith(v)); return s.slice(0, -v.length) + u; };
const nap = n => n === 1 ? 'elseje' : sorszam(n).slice(0, -1) + (/[aáoóuú][^aáoóuúeéiíöőüű]*ik$/.test(sorszam(n)) ? 'ka' : 'ke');
const HO = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
const HOR = {jan: 0, feb: 1, febr: 1, márc: 2, ápr: 3, máj: 4, jún: 5, júl: 6, aug: 7, szept: 8, okt: 9, nov: 10, dec: 11};
const NAGY = '[A-ZÁÉÍÓÖŐÚÜŰ]', KIS = '[a-záéíóöőúüű]', VEG = '(?![\\p{L}\\d])';
// Rag a szám vagy mértékegység végére: 3-at = hármat, 7-es = hetes, 2-en = ketten, 6-kor = hatkor.
function rag(szo, r) {
  if (!r) return szo;
  if (/^[aeoö]/.test(r)) szo = szo.replace(/három$/, 'hárm').replace(/hét$/, 'het').replace(/ezer$/, 'ezr').replace(/kettő$/, r === 'et' ? 'kettő' : 'kett');
  if (szo.endsWith('kettő')) { if (/^(szer|féle|felé)/.test(r)) szo = jelzo(szo); r = r.replace(/^et$/, 't'); } else if (/[ae]$/.test(szo) && !r.startsWith('kor')) { szo = szo.slice(0, -1) + (szo.endsWith('a') ? 'á' : 'é'); r = r.replace(/^[aáeéoöő](?=[tsn])/, ''); }
  return (szo + r).replace(/([bcdfghjklmnprstvz])\1\1/, '$1$1');
}
// Napra ragozva: 22-én = huszonkettedikén, 3-tól = harmadikától, 1-jén = elsején.
const napRag = (n, r = '') => { const s = nap(n); r = r.replace(/^j?[ae](?=i?$)|^j?[áé](?=[nr])|^j?[áé](?=[tbhig])/, ''); return !r ? s : r === 'i' ? s.slice(0, -1) + 'i' : r === 'n' || !/^i$/.test(r) ? s.slice(0, -1) + (s.endsWith('a') ? 'á' : 'é') + r : s; };
const EGYS = {Ft: 'forint', ft: 'forint', HUF: 'forint', '€': 'euró', EUR: 'euró', '$': 'dollár', '%': 'százalék', '‰': 'ezrelék', '°C': 'Celsius-fok', '℃': 'Celsius-fok', '°': 'fok', 'km/h': 'kilométer per óra', 'm/s': 'méter per másodperc', km: 'kilométer', 'm²': 'négyzetméter', m2: 'négyzetméter', 'm³': 'köbméter', m3: 'köbméter', m: 'méter', dm: 'deciméter', cm: 'centiméter', mm: 'milliméter', kg: 'kilogramm', dkg: 'deka', dag: 'deka', g: 'gramm', mg: 'milligramm', l: 'liter', dl: 'deciliter', cl: 'centiliter', ml: 'milliliter', kcal: 'kilokalória', kWh: 'kilowattóra', kW: 'kilowatt', W: 'watt', V: 'volt', GB: 'gigabájt', MB: 'megabájt', db: 'darab', mp: 'másodperc', p: 'perc', h: 'óra'};
const EGY = Object.keys(EGYS).sort((a, b) => b.length - a.length).map(k => k.replace(/[$]/g, '\\$&')).join('|');
const ROV = {pl: 'például', stb: 'satöbbi', kb: 'körülbelül', dr: 'doktor', ún: 'úgynevezett', ill: 'illetve', ti: 'tudniillik', vö: 'vesd össze', krt: 'körút', max: 'maximum', min: 'minimum', ifj: 'ifjabb', id: 'idősebb', özv: 'özvegy', bp: 'Budapest', tel: 'telefon', old: 'oldal', szd: 'szerda', csüt: 'csütörtök', szül: 'született', ker: 'kerület', em: 'emelet'};
const BETU = {A: 'á', Á: 'á', B: 'bé', C: 'cé', D: 'dé', E: 'é', É: 'é', F: 'ef', G: 'gé', H: 'há', I: 'i', J: 'jé', K: 'ká', L: 'el', M: 'em', N: 'en', O: 'ó', P: 'pé', Q: 'kú', R: 'er', S: 'es', T: 'té', U: 'ú', V: 'vé', W: 'duplavé', X: 'iksz', Y: 'ipszilon', Z: 'zé'};
const elott = /^ (?!(?:és|vagy|meg|plusz|mínusz|egyenlő|is|volt|van|lesz|a|az)(?!\p{L}))\p{Ll}/u;   // jelzőként áll: két alma, de: kettő meg kettő
const TORT = {'1/2': 'fél', '1/3': 'egyharmad', '2/3': 'kétharmad', '1/4': 'negyed', '3/4': 'háromnegyed', '½': 'fél', '¼': 'negyed', '¾': 'háromnegyed'};
const tizedes = (a, b) => `${jelzo(szam(+a))} egész ${szam(+b)} ${['', 'tized', 'század', 'ezred'][b.length] || 'milliomod'}`;
const felesen = s => { const m = s.match(/^(\d+)[.,]5$/); return !m ? '' : m[1] === '0' ? 'fél' : m[1] === '1' ? 'másfél' : jelzo(szam(+m[1])) + ' és fél'; };   // 1,5 kg: másfél kiló, ahogy mondani szokás
const romai = s => [...s].reduce((o, c, i, a) => { const v = {I: 1, V: 5, X: 10, L: 50, C: 100}, x = v[c]; return o + (x < (v[a[i + 1]] || 0) ? -x : x); }, 0);
const ora = (o, p, r) => +p ? `${jelzo(szam(+o))} óra ${jelzo(szam(+p))} ${rag('perc', r)}` : `${jelzo(szam(+o))} ${rag('óra', r)}`;
const szor = n => { const s = szam(n); return s === 'három' ? 'háromszor' : (s === 'kettő' ? 'két' : s) + (/(egy|két|kettő|négy|hét|kilenc|tíz|ezer|ven)$/.test(s) ? 'szer' : /öt$/.test(s) ? 'ször' : 'szor'); };

export function kimond(t) {
  const c = (re, f) => { t = t.replace(re, f); };
  // ---- formázás, jelek ----
  t = t.normalize('NFC').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/\r/g, '');
  c(/\[([^\]]+)\]\([^)]*\)/g, '$1'); c(/https?:\/\/\S+|www\.\S+/g, 'a honlapon'); c(/^\s*(?:[-*•–]|#+)\s+/gm, ''); c(/[*_`#~|<>{}[\]\\^]+/g, ' '); c(/[„”“"»«]/g, '');
  c(/[\p{Extended_Pictographic}\u200d\ufe0f\u{1f3fb}-\u{1f3ff}]/gu, ''); c(/\s*\(([^)]*)\)/g, ', $1,'); c(/,\s*(?=[.,!?;:])/g, '');
  c(/^\s*(\d{1,2})[.)]\s+(?=[A-ZÁÉÍÓÖŐÚÜŰ])/gm, (_, n) => sorszam(+n)[0].toUpperCase() + sorszam(+n).slice(1) + ', ');
  c(/([^\s.!?:;,])[ \t]*\n+/g, '$1.\n'); c(/\s+/g, ' ');
  // ---- rövidítések ----
  c(/(^|\P{L})d\. ?[ue]\.(?!\p{L})/giu, (m, e) => e + (/u/i.test(m) ? 'délután' : 'délelőtt')); c(/(\d(?:-kor)?) du\.?(?!\p{L})/g, '$1 délután'); c(/(\d(?:-kor)?) de\./g, '$1 délelőtt');
  c(/(^|\P{L})i\. ?(e|sz)\. /gu, (_, e, m) => `${e}időszámításunk ${m === 'e' ? 'előtt' : 'szerint'} `); c(/(\p{L}) u\.(?= ?\d|,|$)/gu, '$1 utca');
  c(/(?<!\p{L})(jan|febr?|márc|ápr|máj|jún|júl|aug|szept|okt|nov|dec)\.? ?(?=\d)/giu, (_, h) => HO[HOR[h.toLowerCase()]] + ' ');
  c(/(?<!\p{L})(\p{L}{2,4})\.(?= (\S)|[,;)]|$)/gu, (m, r, k) => { const x = ROV[r.toLowerCase()]; return !x ? m : (r[0] !== r[0].toLowerCase() ? x[0].toUpperCase() + x.slice(1) : x) + (/^(stb|old|em)$/i.test(r) && (!k || k !== k.toLowerCase()) ? '.' : ''); });
  // ---- telefonszám, dátum, idő ----
  c(/(\+36|\b06)[ /-]?(\d{1,2})[ /-]?(\d{3})[ -]?(\d{2})(\d?)[ -]?(\d{1,2})(?!\d)/g, (_, e, k, a, b, x, d) => `${e === '06' ? 'nulla hat' : 'plusz harminchat'}, ${szam(+k)}, ${kiir(a)}, ${kiir(x ? b[0] + b[1] : b)} ${kiir(x + d)}`);
  const RG = '(?:-(j?[a-záéíóöőúüű]{1,4}))?';
  c(new RegExp(`(?<!\\d)([12]\\d{3})(?:\\. ?|-)(0?[1-9]|1[0-2])(?:\\. ?|-)(0?[1-9]|[12]\\d|3[01])(?!\\d)(\\.(?!$)|)${RG}`, 'g'), (_, e, h, n, p, r) => `${szam(+e)} ${HO[h - 1]} ${napRag(+n, r)}`);
  c(new RegExp(`(?:([12]\\d{3})\\. ?)?(${HO.join('|')}) ([12]?\\d|3[01])(?!\\d|[.,:]\\d|\\s?(?:${EGY})${VEG})(?:${RG.slice(3, -2)}|(\\.)(?= ?[a-záéíóöőúüű,])|)`, 'giu'), (m, e, h, n, r) => `${e ? szam(+e) + ' ' : ''}${h} ${napRag(+n, r)}`);
  c(/(\d?\d:[0-5]\d) ?[-–] ?(\d?\d:[0-5]\d)/g, (_, a, b) => `${a}-${a.endsWith(':00') ? 'tól' : 'től'} ${b}-ig`);
  c(/(?<![\d.,:])([01]?\d|2[0-4]):([0-5]\d)(?::\d\d)?(?![\d:])(?:-([a-záéíóöőúüű]{2,4}))?/g, (_, o, p, r) => ora(o, p, r)); c(/(?<![\d.,:])([01]?\d|2[0-4])\.([0-5]\d)-(kor|tól|től|ig)/g, (_, o, p, r) => ora(o, p, r));
  // ---- számok ----
  c(/\d+(?:,\d+){2,}/g, m => m.replace(/,/g, ', '));
  c(/(?<![\d,.])(\d{1,3})((?:[ .]\d{3})+)(?![\d]|,\d{3})/g, (_, a, b) => a + b.replace(/\D/g, '')); c(/(?<!\d|\/)([123]\/[234])(?!\d|\/)|[½¼¾]/g, m => TORT[m] || m.replace('/', ' per '));
  c(/(^|[ (])[-−–](?=\d)/g, '$1mínusz '); c(/(\d+) ?[x×] ?(\d+)/g, (_, a, b) => `${szor(+a)} ${b}`); c(/(\d+)x(?!\p{L})/gu, (_, a) => szor(+a));
  c(/ ?\+ ?/g, ' plusz '); c(/ ?= ?/g, ' egyenlő '); c(/(\d) [-−–] (?=\d+ egyenlő)/g, '$1 mínusz '); c(/ ?& ?/g, ' és '); c(/@/g, ' kukac ');
  const SZ = '\\d+(?:[.,]\\d+)?', R = `(?:-(${KIS}{1,6}))?`, olvas = s => { const m = s.match(/^(\d+)[.,](\d+)$/); return m ? tizedes(m[1], m[2]) : /^0\d/.test(s) ? kiir(s) : szam(+s); };
  c(new RegExp(`(?<![\\d,.])(\\d+) ?[-–] ?(?=\\d+(?![\\d]| egyenlő))`, 'g'), (_, a) => `${jelzo(szam(+a))}-`);   // 2-3 alma: két-három alma
  c(new RegExp(`([€$]) ?(${SZ})`, 'g'), '$2 $1');
  c(new RegExp(`(${SZ}) ?(${EGY})${VEG}${R}`, 'gu'), (_, n, e, r) => `${felesen(n) || jelzo(olvas(n))} ${rag(EGYS[e], r)}`);
  c(/(?<!\p{L})([IVXLC]{1,7})\.(?= \S)/gu, (m, r, i, s) => r.length > 1 || r === 'I' || /^ [a-záéíóöőúüű]/.test(s.slice(i + m.length)) ? sorszam(romai(r)) : m);
  c(new RegExp(`(?<![\\d,.])(\\d+)\\.(?= ${KIS})`, 'g'), (_, n) => sorszam(+n));
  c(new RegExp(`(${SZ})(?:-(${KIS}{1,6}))?`, 'g'), (m, n, r, i, s) => r ? /^[áé]n$|^j[ée]/.test(r) && +n < 32 ? napRag(+n, r) : rag(olvas(n), r) : elott.test(s.slice(i + m.length)) ? felesen(n) || jelzo(olvas(n)) : olvas(n));
  // ---- betűszavak ----
  c(new RegExp(`(?<!\\p{L})(${NAGY}{2,5})(?!\\p{L})`, 'gu'), m => /[AÁEÉIÍOÓÖŐUÚÜŰ]/.test(m) && !/^(OTP|EU|USA|AI|OEP|ENSZ)$/.test(m) || m.length < 2 ? m : m === 'ENSZ' ? 'ensz' : [...m].map(x => BETU[x] || x).join(''));
  c(/ ?\/ ?/g, ' per '); c(/§/g, 'paragrafus'); c(/ ([,.!?;:])/g, '$1'); c(/,(?=[.,!?])/g, ''); c(/ {2,}/g, ' ');
  return t.trim();
}
const kiir = s => { const z = s.match(/^0*/)[0].length; return [...Array(z).fill('nulla'), ...(s.length > z ? [szam(+s.slice(z))] : [])].join(' '); };   // vezető nullák külön
