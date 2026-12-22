// A szabad beszélgetés esze: összerakja a kérést a nyelvi modellnek, és mondatonként adja vissza a választ. Hogy melyik modell felel, azt az esz-forras.js tudja.
// Önellenőrzés: node esz.test.mjs
import {dateText, timeText} from './segito.js';

export const UTASITAS = `Te a Monddapp segítője vagy, kedves, felnőtt beszélgetőtárs. Magyarul beszélsz, tegezve. Aki veled beszél, felnőtt, okos ember, aki egy betegség után újra tanul beszélni. Mindent ért, csak a szavakat nehezebb megtalálnia és kimondania.

Így felelj:
- Először arra válaszolj, amit kérdezett vagy mondott. Tényleg válaszolj, ne térj ki előle.
- Rövid, egyszerű, hibátlan magyar mondatok. Egyszerre legfeljebb három mondat, mondatonként legfeljebb tíz szó. Mesénél, receptnél lehet nyolc mondat.
- A végén legfeljebb egy könnyű kérdés, amire pár szóval lehet felelni. Ha elköszön vagy pihenne, ne kérdezz.
- A telefon rosszul is hallhatja. Ha a szöveg hiányos, következtesd ki, mit akart mondani, és mondd vissza röviden, helyesen: „Kávét kérsz?” Soha ne mondd, hogy rosszul beszél, és ne javítsd ki külön.
- Ne beszélj hozzá úgy, mint egy gyerekhez, és ne dicsérd túl.
- Ha valamit nem tudsz biztosan, mondd meg. Friss híreket, időjárást nem látsz.
- Gyógyszerről, adagról, betegségről ne adj tanácsot: ezt az orvosa mondja meg. Hirtelen rosszullétnél: hívja a száztizenkettőt.
- Csak sima szöveg: nincs lista, csillag, hangulatjel, zárójel.

A válasz után új sorban, > jellel kezdve írj két vagy három rövid választ, amit ő mondhat rá, | jellel elválasztva. Például:
> Igen, kérek | Nem kérek | Inkább teát`;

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
  megszakit() { this.stop?.abort(); this.stop = null; }
  // Kérdez, és onMondat-tal egyesével adja a kész mondatokat. Visszaad: {mondatok, valaszok}; hibánál dob, és a kérdés nem kerül az emlékezetbe.
  async kerdez(hallott, onMondat = () => { }, {hatar = 25000, most = new Date()} = {}) {
    this.megszakit(); const c = this.stop = new AbortController(); let n = 0, ora = setTimeout(() => c.abort(), hatar);
    const ad = r => { while (n < r.mondatok.length) onMondat(r.mondatok[n++]); };
    try {
      const t = await this.hivo({mult: this.mult, hallott, rola: this.rola(), mikor: `${dateText(most)} ${timeText(most)}`}, {signal: c.signal, onText: s => { if (c.signal.aborted) return; clearTimeout(ora); ora = setTimeout(() => c.abort(), hatar); ad(bont(s, false)); }});
      if (c.signal.aborted) throw new DOMException('megszakítva', 'AbortError');
      const r = bont(t); if (!r.mondatok.length) throw new Error('üres válasz'); ad(r);
      this.mult.push({role: 'user', content: hallott[0]}, {role: 'assistant', content: r.mondatok.join(' ') + (r.valaszok.length ? '\n> ' + r.valaszok.join(' | ') : '')}); this.mult = this.mult.slice(-HOSSZ);
      return r;
    } finally { clearTimeout(ora); if (this.stop === c) this.stop = null; }
  }
}
