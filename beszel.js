// Beszélgetés a segítővel. Ha van elérhető nyelvi modell (esz-forras.js), bármiről lehet beszélni; ha nincs, a vezetett párbeszédek (beszelgetes.js) maradnak.
// Az app kezelését (játék, gyakorlás, „hogyan mondjam”) mindkét esetben a segito.js érti meg.
import {h, $, $$, ik, esc, cap, gombok, kep, emoji, szajSvg, H, S, save, opt, setOpt, jegyez, kepernyok, nyit, vissza, csere, ful, mondja, egyet, mix, var_, keres, szoElem, SEG, SZOTEMAK, MONDATTEMAK, sorozat} from './mag.js';
import {Szajgomb, szajsor} from './mondo.js';
import {JATEKOK} from './jatek.js';
import {napi} from './kepernyok.js';
import {understand} from './segito.js';
import {Talk} from './beszelgetes.js';
import {Beszelgetes} from './esz.js';
import {forras} from './esz-forras.js';
import {choose, dayNo} from './motor.js';
import {sample, syllables} from './nyelv.js';

const SC = TARTALOM.scripts;
const INDITO = ['Mesélj valamit!', 'Mit főzzek ma?', 'Kérdezz tőlem valamit!', 'Mondj egy érdekességet!', 'Mesélj a régi Budapestről!', 'Mondj egy viccet!', 'Milyen virágot ültessek?', 'Beszélgessünk az állatokról!', 'Hogyan süssek palacsintát?'];
const napszak = () => SEG.times.find(([o]) => new Date().getHours() < o)[1];
kepernyok.beszel = () => {
  const el = h(`<div class="kep-er gyak beszel"><div class="sor"><button class="pir" data-a="vege">${ik('x')}Vége</button><button class="pir" data-a="ujra">${ik('hang')}Ismételd</button></div><div class="szoveg rug" aria-live="polite"></div><div class="ajanlat"></div><div class="mondo"><div class="uz"></div></div></div>`);
  const sz = $(el, '.szoveg'), aj = $(el, '.ajanlat'), uz = $(el, '.uz'), gomb = new Szajgomb(() => mik()); $(el, '.mondo').append(gomb.el);
  let vege = false, tk = null, mit = '', fut = 0, utolso = '', lap = 0, figyel = false, tilt = false, sor = [], valasz = null, gyakorlo = false;
  const esz = new Beszelgetes((m, o) => forras()(m, o), {rola: () => opt('rola', '')}), szabadon = () => opt('ai', true) && !!forras() && !gyakorlo;
  const elo = t => t === fut && !vege;
  // Kiírja és kimondja; utána figyel (ha kell).
  async function mond(txt, {v, te, hallgat = true, kiir = txt} = {}) {
    const t = ++fut; esz.megszakit(); H.stopListening(); mit = txt; sz.style.removeProperty('--m'); sz.innerHTML = `${te ? `<p class="te">Te: ${esc(te[0].toUpperCase() + te.slice(1))}</p>` : ''}<p>${esc(kiir.replace(/\{(\w+)\}/g, (_, k) => v?.[k] ?? ''))}</p>`; gomb.allapot('szol'); uz.textContent = 'Figyelj!';
    const ok = await mondja(txt, v); if (!elo(t)) return false; if (hallgat) hallg(); else gomb.allapot('var'); return ok;
  }
  function hallg() {
    if (vege) return; if (tilt || !H.canHear()) { gomb.allapot(tilt ? 'nincs' : 'var'); uz.textContent = tilt ? 'A mikrofon ki van kapcsolva.' : 'Koppints egy válaszra!'; return; } figyel = true;
    H.listen({words: tk?.turn ? tk.words() : [], onLevel: x => gomb.ero(x), onHeard: hall, onState: s => {
      if (vege) return; if (s === 'figyel' || s === 'beszel') { gomb.allapot('hallgat'); uz.textContent = s === 'figyel' ? 'Most te mondd!' : 'Hallgatlak'; }
      else if (s === 'tiltva') { tilt = true; gomb.allapot('nincs'); uz.textContent = 'A mikrofon ki van kapcsolva.'; } else if (s === 'net' || s === 'nincs') { gomb.allapot('var'); uz.textContent = 'Nincs net: koppints egy válaszra!'; } else if (s === 'pihen') { gomb.allapot('var'); uz.textContent = 'Nyomd meg, ha kész vagy!'; }
    }});
  }
  function mik() { if (tilt && window.Nativ?.beallitasok) return window.Nativ.beallitasok(); fut++; esz.megszakit(); H.hush(); if (H.listening()) { H.stopListening(); gomb.allapot('var'); uz.textContent = 'Nyomd meg, és mondd!'; } else { tilt = false; hallg(); } }
  function hall(alts, fin) { if (vege) return; tk ? parbeszed(alts, fin) : fin && kihez(alts); }

  // ---- szabad beszélgetés: a modell mondatonként felel, minden mondatot azonnal kimond ----
  const APP = ['mondd', 'hang', 'gyakorlas', 'tema', 'jatek', 'haladas', 'ido', 'datum', 'ujra', 'lassan'];
  // Az app kezelése csak rövid kérés lehet; „Mondd el, hogyan kell…” már a modellé.
  // Beszélgetés közben a „társasjáték” vagy az „állatok” lehet egyszerű válasz is: játékot, témát csak határozott kérésre nyit.
  const KERO = {jatek: /játss?z(unk|anék|hatunk)|játszani (szeretnék|akarok)|(szeretnék|akarok) játszani/i, tema: /gyakorol(junk|ni|nék)|mutasd|nyisd/i, gyakorlas: /gyakorol(junk|ni|nék)/i};
  function kihez(alts) {
    if (!szabadon()) return keres_(alts);
    const us = alts.map(a => understand(a, {topics: [...SZOTEMAK, ...MONDATTEMAK].map(t => t.name), games: JATEKOK.map(j => j.cim)}));
    if (us.some(u => u.do === 'baj')) return keres_(alts.filter((_, i) => us[i].do === 'baj'));
    const u = us[0], app = APP.includes(u.do) && (!KERO[u.do] || KERO[u.do].test(alts[0])) && alts[0].trim().split(/\s+/).length < 8 && !(u.do === 'mondd' && /^(el|meg)( |$)/.test(u.arg));
    app ? keres_(alts) : szabad(alts);
  }
  // a hosszabb válasz kisebb betűvel fér ki; ha úgy sem, a régebbi mondat marad el
  const befer = () => { for (;;) { for (const m of ['', '25px', '22px', '20px']) { sz.style.setProperty('--m', m); if (sz.scrollHeight <= sz.clientHeight + 1) return; } if (sz.children.length < 2) return; sz.firstChild.remove(); } };
  async function szabad(alts) {
    const t = ++fut, te = alts[0], Q = [], volt = []; let kesz = false, jelez = () => { }; esz.megszakit(); H.stopListening(); tk = null; aj.innerHTML = '';
    const mutat = m => { sz.innerHTML = `${volt.length < 2 ? `<p class="te">Te: ${esc(cap(te))}</p>` : ''}${m.map(x => `<p>${esc(x)}</p>`).join('')}`; befer(); };
    mutat([]); gomb.allapot('gondol'); uz.textContent = 'Gondolkodom…';
    const beszed = (async () => {
      for (;;) {
        while (Q.length) { const m = Q.shift(); if (!elo(t)) return false; volt.push(m); mutat(volt.slice(-2)); gomb.allapot('szol'); uz.textContent = 'Figyelj!'; const p = mondja(m); if (Q[0]) H.elore(Q[0]); if (!await p || !elo(t)) return false; }
        if (kesz) return true; if (volt.length) gomb.allapot('gondol'); await new Promise(r => { jelez = r; });
      }
    })();
    let r = null; try { r = await esz.kerdez(alts, m => { Q.push(m); if (volt.length && Q.length === 1) H.elore(m); jelez(); }); } catch { } kesz = true; jelez();
    if (!await beszed || !elo(t)) return;
    if (!r && !volt.length) { temak(); return mond(navigator.onLine === false ? 'Most nincs internet. Válassz egy témát!' : 'Most nem tudok felelni. Próbáld újra, vagy válassz egy témát!', {te}); }
    mit = utolso = volt.join(' '); aj.innerHTML = valaszGombok(r?.valaszok || []); befer(); hallg();
  }
  const valaszGombok = (v, kiemel) => v.slice(0, 3).map(c => `<button data-a="val" data-v="${esc(c)}"${kiemel === c ? ' class="be"' : ''}>${esc(c)}${ik('hang')}</button>`).join('') + (kiemel ? `<button data-a="tovabb" style="background:none">Tovább${ik('jobbra')}</button>` : '');

  // ---- kezdőlap: három téma, és bármit kérhet ----
  const ajanlott = () => { const lv = S.lv.beszel || 1, volt = i => S.it['d:' + i.id]?.n || 0; return [...SC].filter(s => s.id !== 'este' || napszak() === 'este' || napszak() === 'ejjel').sort((a, b) => volt(a) - volt(b) || Math.abs(a.level - lv) - Math.abs(b.level - lv)); };
  function temak() {
    if (szabadon()) {
      const n = innerHeight < 681 ? 2 : 3; aj.innerHTML = [0, 1, 2].slice(0, n).map(i => INDITO[(lap * n + i) % INDITO.length]).map(s => `<button data-a="ind" data-v="${esc(s)}">${esc(s)}${ik('jobbra')}</button>`).join('') + `<button data-a="gyakorlo" style="background:none">Gyakorló párbeszédek${ik('jobbra')}</button>`; return;
    }
    const L = sor.length ? sor : sor = ajanlott(), n = innerHeight < 681 ? 2 : 3, r = [0, 1, 2].slice(0, n).map(i => L[(lap * n + i) % L.length]);
    aj.innerHTML = r.map(s => `<button data-a="tema" data-id="${s.id}">${emoji(s.icon)}${esc(s.title)}${ik('jobbra')}</button>`).join('') + `<button data-a="mas" style="background:none">Más témák${ik('jobbra')}</button>`;
  }
  async function kezd(txt, te) {
    tk = null; temak(); $(el, '[data-a=vege]').innerHTML = `${ik('x')}Vége`;
    if (txt) return mond(txt, {te}); if (!opt('ismer', false)) { setOpt('ismer', true); return mond(SEG.first + ' Miről beszélgessünk?', {kiir: 'Szia! Én a segítőd vagyok. Miről beszélgessünk?'}); }
    const g = egyet(S.last && dayNo() - S.last > 3 ? SEG.back : SEG.greet[napszak()]); const t = fut + 1; if (await mond(g, {hallgat: false}) && fut === t) mond('Miről beszélgessünk?', {kiir: g + ' Miről beszélgessünk?'});
  }
  // ---- kérések: „Hogyan mondjam, hogy kenyér?”, „Játsszunk!”, „Hány óra van?” ----
  async function keres_(alts) {
    const temaN = [...SZOTEMAK, ...MONDATTEMAK].map(t => t.name), jatekN = JATEKOK.map(j => j.cim), cim = SC.find(s => alts.some(a => a.toLowerCase().includes(s.title.toLowerCase().replace(/[?!]/g, '').slice(0, 7)))); let u = null; for (const a of alts) { u = understand(a, {topics: temaN, games: jatekN}); if (u.do !== 'ismeretlen') break; }
    const te = alts[0]; if (u.do === 'ismeretlen' && cim) return indit(cim);
    const megy = async (s, f) => { const t = fut + 1; await mond(s, {te, hallgat: false}); if (fut === t && !vege) f(); };
    switch (u.do) {
      case 'baj': aj.innerHTML = ''; return mond(SEG.help.danger, {te});
      case 'mondd': return szot(u.arg, te);
      case 'hang': return megy('Megmutatom, hogyan áll a száj és a nyelv.', () => nyit('hang', {kulcs: u.arg}));
      case 'ido': case 'datum': return mond(u.say, {te});
      case 'gyakorlas': return megy('Rendben. Kezdjük!', () => csere('gyak', {cim: 'nap', elemek: napi(10)}));
      case 'tema': { const t = [...SZOTEMAK, ...MONDATTEMAK].find(x => x.name === u.arg); return megy('Rendben. Kezdjük!', () => csere('gyak', {cim: t.name, elemek: choose(S, t.items, 10)})); }
      case 'jatek': { const j = JATEKOK.find(x => x.cim === u.arg) || egyet(JATEKOK.slice(0, 8)); return megy('Jó, játsszunk!', () => csere('jatekmenet', {jatek: j})); }
      case 'beszel': return indit(ajanlott()[0]);
      case 'haladas': { const n = S.days[dayNo()] || 0; return mond(n ? 'Ma már gyakoroltál. Szépen haladsz.' : 'Ma még nem gyakoroltál. Kezdhetjük, ha szeretnéd.', {te, kiir: n ? `Ma ${n} feladat megvolt.${sorozat() > 1 ? ` ${sorozat()} napja kitartasz.` : ''}` : undefined}); }
      case 'faradt': return mond(egyet(SEG.tired.vege), {te, hallgat: false});
      case 'ujra': return mond(utolso || mit); case 'lassan': return mond(utolso || mit);
      case 'szia': return mond('Szia! Miről beszélgessünk?', {te}); case 'koszonom': return mond('Szívesen! Miben segíthetek még?', {te});
      case 'segits': return mond(SEG.help.main, {te});
      default: return mond(SEG.unknown[0], {te});
    }
  }
  // Egy szó kimondása kérésre: nagy betűkkel, szájsorral, és gyakorolható is.
  async function szot(w, te) {
    const e = szoElem(w); aj.innerHTML = `<button data-a="gyak">Most én mondom${ik('mic')}</button><button data-a="igy">Mutasd a szájat${ik('igy')}</button>`; valasz = e; const t = fut + 1;
    sz.innerHTML = ''; const p = mond(SEG.howTo.answer[0], {v: {szo: e.t}, te, hallgat: false}); sz.append(h(`<div>${szajsor(e.t)}</div>`)); await p; if (fut !== t || vege) return; gomb.allapot('szol'); await H.speak(e.t, {rate: .7}); if (fut !== t || vege) return; hallg();
  }
  // ---- vezetett párbeszéd ----
  async function indit(s) { tk = new Talk(s); tk.s = s; tk.k = 0; aj.innerHTML = ''; $(el, '[data-a=vege]').innerHTML = `${ik('balra')}Témák`; const t = fut + 1; if (s.intro) await mond(s.intro, {hallgat: false}); if (fut === t && !vege) fordulo(); }
  function valaszt(kiemel) { aj.innerHTML = valaszGombok(tk ? tk.turn.choices || [] : $$(aj, '[data-a=val]').map(b => b.dataset.v), kiemel); }
  function fordulo(elotte, te) { if (tk.over) return zar(elotte, te); utolso = tk.turn.say; valaszt(); mond(tk.turn.say, {te, kiir: elotte ? `${elotte} ${tk.turn.say}` : tk.turn.say}); }
  async function parbeszed(alts, fin) {
    const t = tk.turn, nyitott = !(t.expect || []).length || t.expect.includes('*'); if (!t || !fin && (nyitott || !alts.some(a => tk.accepts(a)))) return;
    H.stopListening(); gomb.allapot('var'); const r = tk.hear(alts);
    if (r.ok) { H.buzz('jo'); gomb.allapot('jo'); jegyez({id: 'd:' + tk.s.id, t: '', track: 'beszel'}, {tries: 1, cue: 0}); return felel(TARTALOM.react(t, alts) || r.reply, alts[0]); }
    const n = ++fut;
    if (r.help === 'sugas') { await mond(egyet(SEG.retry.mas), {te: alts[0], hallgat: false, kiir: t.hint || t.say}); if (vege || !tk) return; if (fut === n + 1) mond(t.say, {kiir: t.hint ? `${t.say} ${t.hint}` : t.say}); }
    else if (r.help === 'valasztas') { valaszt(t.choices?.[0]); mond('Válassz egyet, és mondd ki!', {kiir: t.say}); }
    else { valaszt(t.model); const c = fut + 1; await mond('Mondd utánam!', {hallgat: false}); if (fut === c) mond(t.model); }
  }
  async function felel(s, te) { if (s) { const t = fut + 1; await mond(s, {te, hallgat: false}); if (fut !== t || vege) return; await var_(250); if (fut !== t || vege) return; } fordulo(null, null); }
  async function zar() { const s = tk.s; tk = null; sor = []; lap = 0; temak(); mond((s.outro ? s.outro + ' ' : '') + 'Jó volt veled beszélgetni. Jöhet egy másik téma?'); }
  gombok(el, {
    vege: () => { if (tk || gyakorlo) { if (!tk) gyakorlo = false; fut++; H.hush(); H.stopListening(); return kezd('Miről beszélgessünk?'); } vissza(); }, ujra: () => mit && mond(mit), tema: b => indit(SC.find(s => s.id === b.dataset.id)), mas: () => { lap++; H.buzz('erint'); temak(); },
    gyak: () => nyit('gyak', {cim: valasz.t, elemek: [{...valasz, track: valasz.track === 'szo' ? 'szo' : undefined}]}), igy: () => nyit('hang', {szo: valasz}),
    val: async b => { const t = ++fut; H.stopListening(); valaszt(b.dataset.v); gomb.allapot('szol'); uz.textContent = 'Figyelj, és mondd te is!'; await H.speak(b.dataset.v); if (elo(t)) hallg(); },
    ind: b => szabad([b.dataset.v]), gyakorlo: () => { gyakorlo = true; sor = []; lap = 0; H.buzz('erint'); kezd('Miről beszélgessünk?'); },
    tovabb: () => { const v = $(aj, '.be')?.dataset.v; if (!tk) return szabad([v]); const t = tk.turn, r = tk.choose(v); if (!r.ok) return mond(t.model, {kiir: t.model}).then(() => { }); felel(TARTALOM.react(t, [v]) || r.reply, v); },
  });
  return {el, szin: 'ma', be() { if (!mit) { H.awake(true); if (szabadon()) H.eloMelegit(); kezd(); } }, szunet() { fut++; esz.megszakit(); H.hush(); H.stopListening(); }, folytat() { gomb.allapot('var'); uz.textContent = 'Nyomd meg, és mondd!'; }, ki() { vege = true; fut++; esz.megszakit(); H.awake(false); }};
};
