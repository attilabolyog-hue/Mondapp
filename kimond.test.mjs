import assert from 'node:assert/strict';
import {kimond, szam, sorszam} from './kimond.js';
const P = [
  ['A 2 alma 350 Ft volt.', 'A két alma háromszázötven forint volt.'],
  ['Kettő meg 2 az 4.', 'Kettő meg kettő az négy.'],
  ['14:30-kor kezdődik, 8:00-kor nyit.', 'tizennégy óra harminc perckor kezdődik, nyolc órakor nyit.'],
  ['Délután 3-kor vagy 4-kor.', 'Délután háromkor vagy négykor.'],
  ['Ma 2026. december 22-én esik.', 'Ma kétezer huszonhat december huszonkettedikén esik.'],
  ['Ma 2026. december 22. van.', 'Ma kétezer huszonhat december huszonkettedike van.'],
  ['Született: 1951.03.08.', 'Született: ezerkilencszázötvenegy március nyolcadika.'],
  ['Május 1-jén és május 3-tól 5-ig.', 'Május elsején és május harmadikától ötig.'],
  ['márc. 15-én', 'március tizenötödikén'],
  ['A 3. emeleten lakik.', 'A harmadik emeleten lakik.'],
  ['Kérek 3-at, a 7-es busz jön, 5-ös.', 'Kérek hármat, a hetes busz jön, ötös.'],
  ['36,6 °C, este -5 °C-ra hűl.', 'harminchat egész hat tized Celsius-fok, este mínusz öt Celsius-fokra hűl.'],
  ['Ez 20%-kal kevesebb, 500 Ft-ot spórol.', 'Ez húsz százalékkal kevesebb, ötszáz forintot spórol.'],
  ['Vegyél 1,5 kg krumplit, 2 dl tejet, 0,5 liter vizet!', 'Vegyél másfél kilogramm krumplit, két deciliter tejet, fél liter vizet!'],
  ['37,5 fok, 2,25 méter, pi = 3,14.', 'harminchét és fél fok, két egész huszonöt század méter, pi egyenlő három egész tizennégy század.'],
  ['Az út 12 500 lépés, kb. 10-15 perc.', 'Az út tizenkétezer ötszáz lépés, körülbelül tíz-tizenöt perc.'],
  ['Gyümölcs, pl. alma, körte stb.', 'Gyümölcs, például alma, körte satöbbi.'],
  ['Dr. Kovács vár, hívd a 112-t!', 'Doktor Kovács vár, hívd a száztizenkettőt!'],
  ['Hívd: 06 30 123 4567!', 'Hívd: nulla hat, harminc, százhuszonhárom, negyvenöt hatvanhét!'],
  ['IV. Béla és a II. világháború', 'negyedik Béla és a második világháború'],
  ['1848-ban, 2026-ban', 'ezernyolcszáznegyvennyolcban, kétezer huszonhatban'],
  ['**Fontos:** igyál *vizet*! 😊', 'Fontos: igyál vizet!'],
  ['Kell:\n1. Kenyér\n2. Tej', 'Kell: Első, Kenyér. Második, Tej'],
  ['- alma\n- körte', 'alma. körte'],
  ['1/2 liter, 3/4 óra', 'fél liter, háromnegyed óra'],
  ['3 x 4 = 12', 'háromszor négy egyenlő tizenkettő'], ['2 + 2 = 4', 'kettő plusz kettő egyenlő négy'],
  ['A TV és az OTP (a bank) zárva.', 'A tévé és az ótépé, a bank, zárva.'],
  ['Azt mondta: „Jó reggelt!”', 'Azt mondta: Jó reggelt!'],
  ['Mikor jössz? Ő is ott lesz.', 'Mikor jössz? Ő is ott lesz.'],
  ['Fő u. 5.', 'Fő utca öt.'],
  ['2-es, 2-en, 2-et, 10-kor, 3-ért, 0-s, 7-en', 'kettes, ketten, kettőt, tízkor, háromért, nullás, heten'],
  ['5 dkg-ot, 3 h-ig', 'öt dekát, három óráig'], ['5 kg-mal, 3 km-re', 'öt kilogrammal, három kilométerre'],
  ['Ha 2-szer 2 az 4: 1,2,3.', 'Ha kétszer kettő az négy: egy, kettő, három.'], ['Nyitva: 8:00-16:30.', 'Nyitva: nyolc órától tizenhat óra harminc percig.'],
  ['12:00-ig, 7.30-kor', 'tizenkét óráig, hét óra harminc perckor'],
];
let rossz = 0; for (const [be, ki] of P) { const k = kimond(be); if (k !== ki) { rossz++; console.log(`HIBA\n  be:   ${be}\n  lett: ${k}\n  kell: ${ki}`); } }
assert.equal(rossz, 0);
assert.equal(szam(2345678), 'kétmillió háromszáznegyvenötezer hatszázhetvennyolc'); assert.equal(szam(1000), 'ezer'); assert.equal(szam(200), 'kétszáz'); assert.equal(szam(1002), 'ezerkettő');
assert.equal(sorszam(42), 'negyvenkettedik'); assert.equal(sorszam(50), 'ötvenedik'); assert.equal(sorszam(60), 'hatvanadik'); assert.equal(sorszam(13), 'tizenharmadik'); assert.equal(sorszam(1000), 'ezredik');
for (const [be] of P) assert.doesNotMatch(kimond(be), /[\d*„”%°€$]/);
console.log('kimond.js rendben');
