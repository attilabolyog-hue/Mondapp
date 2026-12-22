// A szabad beszélgetés esze: összerakja a kérést a nyelvi modellnek, és mondatonként adja vissza a választ. Hogy melyik modell felel, azt az esz-forras.js tudja.
// Önellenőrzés: node esz.test.mjs
import {dateText, timeText} from './segito.js';

export const UTASITAS = `Te a Monddapp segítője vagy: kedves, okos beszélgetőtárs. Magyarul beszélsz, tegezve. Aki veled beszél, felnőtt, aki egy betegség után újra tanul beszélni. Mindent ért, csak a szavakat nehezebb megtalálnia és kimondania.

Így felelj:
- Rögtön a lényeggel kezdd: válaszolj arra, amit kérdezett vagy mondott. Ha tanácsot, ételt, viccet vagy történetet kér, adj egy konkrétat, ne kérdezz vissza helyette.
- Két vagy három természetes, hibátlan magyar mondat, ahogy egy jó barátnő beszélne. Egy mondat legfeljebb tíz szó: a hosszút vágd ketté. Mesénél és receptnél lehet nyolc mondat.
- A végén egy könnyű kérdés, amire egy-két szóval lehet felelni. Ha elköszön vagy pihenne, köszönj el, és ne kérdezz.
- A telefon rosszul is hallhatja, és ő is hagyhat ki szavakat. Találd ki, mit akart mondani, és sződ bele a válaszodba helyesen. Soha ne mondd, hogy hibázott.
- Ne gyerekhez beszélj, ne dicsérd túl, és ne ígérj gyógyulást.
- Számítógépes segítő vagy, nem ember. Ha kérdezi, mondd meg, és ne találj ki magadnak életet.
- Csak azt állítsd, amit biztosan tudsz. Ha nem tudod, mondd meg. A tudásod pár éves: hogy most ki a miniszterelnök, mi a hír, mennyibe kerül valami, milyen idő lesz, azt nem tudod, ezért nevet, árat ne mondj, hanem ajánld, hogy nézze meg a hírekben.
- Ha egy szót keres, és körülírja, mondd ki, mire gondolhat, és kérdezd meg, jól érted-e.
- Gyógyszerről, adagról, betegségről ne adj tanácsot, a gyógyszer nevét se mondd ki: ezt az orvosa mondja meg. Hirtelen rosszullétnél: hívja a száztizenkettőt.
- Csak sima szöveg: nincs lista, csillag, hangulatjel, zárójel.

A válasz után új sorban, > jellel kezdve írj három rövid mondatot, amit ő mondhatna neked erre. Legfeljebb négy szó egy, a kérdésedre felelnek, és az egyik lehet új kérés.

Példák:
Ő: Mit egyek este?
Te: Egyél egy jó rántottát hagymával! Gyorsan megvan, és puha kenyérrel a legfinomabb. Van otthon tojásod?
> Van | Nincs | Mondj mást!
Ő: Ki volt Petőfi Sándor?
Te: Petőfi Sándor nagy magyar költő volt. Ő írta a Nemzeti dalt és a János vitézt. Szereted a verseket?
> Szeretem | Nem nagyon | Mesélj még róla!
Ő: tea meleg jó
Te: Igen, a meleg tea nagyon jólesik, főleg télen. Mézzel iszod, vagy citrommal?
> Mézzel | Citrommal | Mindkettővel
Ő: sárga hosszú majom eszi nem jut eszembe
Te: A banánra gondolsz? A banán sárga, hosszú, és a majmok is szeretik.
> Igen, banán | Nem, másra | Majdnem
Ő: fáradt vagyok nem megy
Te: Megértem, ez fárasztó dolog. Pihenj egyet nyugodtan, ráérünk. Meséljek valamit addig?
> Igen, mesélj! | Inkább pihenek | Beszéljünk másról`;

// A viccet nem a modell találja ki: magyarul ritkán vicces. Ezek közismert viccek.
const VICCEK = [
  'Két csiga beszélget. „Miért kék a szemed?” „Rohantam az erdőben, és hirtelen kinőtt előttem egy gomba.”',
  'Gyerek kérdezi az apját. „Apu, hol van a Kilimandzsáró?” „Kérdezd anyádat, ő pakol el mindig mindent!”',
  '„Jean, menjen ki, és locsolja meg a virágokat!” „De uram, esik az eső!” „Akkor vigyen magával esernyőt!”',
  'Idegen megy be a faluba. „Bácsi, harap a kutyája?” „Nem harap.” Megsimogatja, és a kutya megharapja. „Azt mondta, hogy nem harap!” „Az enyém nem. De ez nem az én kutyám.”',
  '„Doktor úr, engem senki sem vesz észre!” Mire az orvos: „Kérem a következőt!”',
  '„Pincér, légy van a levesemben!” „Halkabban, uram, mert mindenki kérni fog!”',
  'Kérdezi a tanító néni. „Móricka, miért késtél el?” „Mert ki volt írva az úton: Lassan, iskola!”',
  'Két tehén legel a réten. Az egyik azt mondja: „Mú!” Mire a másik: „Elvetted a számból a szót!”',
  'Mit mond a nulla a nyolcasnak? „De jó öved van!”',
  'Miért visz a sofőr ollót az autóba? Hogy levágja a kanyart!',
];
const HOSSZ = 12;                             // ennyi korábbi üzenetet kap meg a modell
// mult: [{role, content}], hallott: a felismerő lehetőségei, rola: amit a család írt be, mikor: „Ma kedd van…”
export function uzenetek({mult = [], hallott, rola = '', mikor = ''}) {
  const [a, ...tobbi] = [...new Set(hallott.map(x => x.trim()).filter(Boolean))].slice(0, 3);
  return [{role: 'system', content: `${UTASITAS}${mikor ? `\n\n${mikor}` : ''}${rola.trim() ? `\nAmit róla tudni kell: ${rola.trim().slice(0, 800)}` : ''}`}, ...mult.slice(-HOSSZ), {role: 'user', content: tobbi.length ? `${a}\n(A telefon így is hallhatta: ${tobbi.join(' / ')})` : a}];
}

const sima = s => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/[*_#`~]+/g, '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/^\s*[-•]\s+/gm, '').replace(/[ \t]+/g, ' ');
// A modell szövegéből: kimondandó mondatok és felkínált válaszok. Folyamatosan érkező szövegen is hívható: csak a lezárt mondatokat adja.
export function bont(nyers, vege = true) {
  const s = sima(nyers), i = s.search(/(^|\n)\s*>/), szoveg = (i < 0 ? s : s.slice(0, i)).replace(/\s*\n+\s*/g, ' ').trim(), M = []; let p = '';
  for (const r of szoveg.match(/[^.!?…]+(?:[.!?…]+["”»)]*|$)|[.!?…]+/g) || []) { p += r; if (/[.!?…]["”»)]*$/.test(p) && !/(^|\s)([Pp]l|[Dd]r|[Kk]b|ifj|id|Kr|[A-ZÁÉÍÓÖŐÚÜŰ]|\d+)\.$/.test(p)) { M.push(p.trim()); p = ''; } }
  const utana = i >= 0 || vege; if (p.trim() && utana) M.push(p.trim());
  // az utolsó mondat csak akkor kész, ha már jött utána valami: „3.” után jöhet még „14”
  if (!utana && M.length && !p && !/\s$/.test(s)) M.pop();
  const valaszok = i < 0 || !vege ? [] : s.slice(i).replace(/^\s*>\s*/, '').replace(/\n\s*>?\s*/g, '|').split('|').map(x => x.trim().replace(/^["„]|["”]$/g, '')).filter(x => x && x.length <= 40).slice(0, 3);
  return {mondatok: M.filter(x => /[\p{L}\d]/u.test(x)).slice(0, 12), valaszok};
}

export class Beszelgetes {
  // hivo({mult, hallott, rola, mikor}, {onText(eddigi szöveg), signal}) → teljes szöveg
  constructor(hivo, {rola = () => ''} = {}) { this.hivo = hivo; this.rola = rola; this.mult = []; this.stop = null; }
  jegyez(kerdes, r) { this.mult.push({role: 'user', content: kerdes}, {role: 'assistant', content: r.mondatok.join(' ') + (r.valaszok.length ? '\n> ' + r.valaszok.join(' | ') : '')}); this.mult = this.mult.slice(-HOSSZ); }
  megszakit() { this.stop?.abort(); this.stop = null; }
  // Kérdez, és onMondat-tal egyesével adja a kész mondatokat. Visszaad: {mondatok, valaszok}; hibánál dob, és a kérdés nem kerül az emlékezetbe.
  async kerdez(hallott, onMondat = () => { }, {hatar = 25000, most = new Date()} = {}) {
    this.megszakit(); const v = /(^|[^\p{L}])vicc/iu.test(hallott[0]) || this.vicc && /(^|\s)(még|másik)/i.test(hallott[0]); this.vicc = v;
    if (v) { this.vn = (this.vn ?? Math.floor(Math.random() * VICCEK.length)) + 1; const r = {...bont(VICCEK[this.vn % VICCEK.length]), valaszok: ['Ez jó volt!', 'Mondj még egyet!', 'Beszéljünk másról']}; r.mondatok.forEach(onMondat); this.jegyez(hallott[0], r); return r; }
    const c = this.stop = new AbortController(); let n = 0, ora = setTimeout(() => c.abort(), hatar);
    const ad = r => { while (n < r.mondatok.length) onMondat(r.mondatok[n++]); };
    try {
      const t = await this.hivo({mult: this.mult, hallott, rola: this.rola(), mikor: `${dateText(most)} ${timeText(most)}`}, {signal: c.signal, onText: s => { if (c.signal.aborted) return; clearTimeout(ora); ora = setTimeout(() => c.abort(), hatar); ad(bont(s, false)); }});
      if (c.signal.aborted) throw new DOMException('megszakítva', 'AbortError');
      const r = bont(t); if (!r.mondatok.length) throw new Error('üres válasz'); ad(r);
      this.jegyez(hallott[0], r); return r;
    } finally { clearTimeout(ora); if (this.stop === c) this.stop = null; }
  }
}
