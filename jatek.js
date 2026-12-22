// A 16 játék: a tábla megoldása után a szót vagy mondatot ki is kell mondani. Rossz választás csak elhalványul, büntetés nincs.
import {h, $, $$, ik, esc, gombok, kep, kepFajl, szajSvg, H, S, jegyez, kepernyok, vissza, csere, mix, egyet, var_, keres, szoElem, SEG, SZOLAS, opt} from './mag.js';
import {mondo, Szajgomb, szajsor} from './mondo.js';
import {keret, dicser} from './kepernyok.js';
import {choose} from './motor.js';
import {Proba} from './gyakorlas.js';
import {said, difficulty, units, norm} from './nyelv.js';

// ---------- a játékok ----------
const regi = GROUPS.flatMap(g => g.cats).filter(c => c.kind === 'game'), uj = Object.fromEntries(JATEKOK2.map(g => [g.id, g]));
const R = (nev, szin, kepe, extra = {}) => { const g = regi.find(x => x.name === nev), id = 'r:' + nev; return {id, cim: nev, how: g.hint, szin, kepe, tipus: 'kviz', kor: 5, items: g.items.map(i => ({...i, say: i.t, track: 'j:' + id, level: difficulty(i.t)})), ...extra}; };
const U = (id, szin, kor, extra = {}) => { const g = uj[id]; return {id, cim: g.title, how: g.how, szin, kepe: id, tipus: id, kor, items: g.items.map(i => ({...i, t: [].concat(i.say)[0], track: 'j:' + id})), ...extra}; };
export const JATEKOK = [
  U('beturako', 'szo', 5), U('memoria', 'ma', 2), U('kereszt', 'hang', 1), R('Kakukktojás', 'jatek2', 'kakukk'),
  R('Fejezd be!', 'hang', 'fejezd'), R('Ellentétek', 'jatek2', 'ellentet'), R('Igaz vagy hamis?', 'szo', 'igaz'), U('talalos', 'ma', 5, {tipus: 'kviz'}),
  U('virag', 'jatek2', 3), R('Hiányzó betű', 'ma', 'hianyzo'), U('sorrend', 'hang', 3), U('hallod', 'szo', 5),
  U('mondatrako', 'ma', 4), R('Kérdés–válasz', 'szo', 'kerdes'), U('ritmus', 'jatek2', 5), {id: 'szolas', cim: 'Közmondások', how: 'Fejezd be a mondást!', szin: 'hang', kepe: 'szolas', tipus: 'csakmondd', kor: 5, items: SZOLAS.map(i => ({...i, track: 'j:szolas'}))},
];

// ---------- a játék képe maga a tábla ----------
const g = (x, y, b, s = 1, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${b}</g>`;
const im = (e, x, y, w, r = 0) => { const f = kepFajl({e, t: ''}); return f ? `<image href="img/${f}.webp" x="${x}" y="${y}" width="${w}" height="${w}"${r ? ` transform="rotate(${r} ${x + w / 2} ${y + w / 2})"` : ''}/>` : ''; };
const tx = (x, y, s, t, c = 'var(--tinta)') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${s}" font-weight="800" fill="${c}">${t}</text>`;
const lap = (x, y, b, o = {}) => g(x, y, `<rect width="${o.w || 50}" height="50" rx="12" fill="${o.u ? 'none' : '#fff'}" ${o.u ? 'stroke="var(--iras)" stroke-width="3" stroke-dasharray="7 6"' : ''}/>${tx((o.w || 50) / 2, o.s ? 33 : 37, o.s || 36, b)}`, 1, o.r);
const kart = (x, y, e, r) => g(x, y, `<rect width="66" height="72" rx="16" fill="${e ? '#fff' : 'var(--tinta)'}"/>${e ? im(e, 9, 12, 48) : g(10, 17, szajSvg('á', 46).replace(/<\/?svg[^>]*>/g, ''))}`, 1, r);
const kocka = (o, s, b) => g(8 + o * 42, 24 + s * 42, `<rect width="40" height="40" rx="8" fill="${b ? '#fff' : 'none'}" ${b ? '' : 'stroke="var(--iras)" stroke-width="3" stroke-dasharray="6 5"'}/>${tx(20, 30, 29, b)}`);
const szirom = (n, w = 1) => Array.from({length: n}, (_, i) => `<path d="M0 -14C-22 -26 -22 -62 0 -66C22 -62 22 -26 0 -14z" fill="oklch(72% .17 ${350 + i * 6})" transform="rotate(${i * 360 / n}) scale(${w})"/>`).join('');
const TABLA = {
  beturako: () => g(16, 6, lap(0, 26, 't') + lap(57, 26, 'e') + lap(114, 26, '', {u: 1}) + lap(98, 102, 'j', {r: -8}) + lap(16, 96, 'l', {r: 8}), .92),
  memoria: () => kart(18, 18, '🍎', -4) + kart(98, 14, 0, 4) + kart(20, 100, 0, 3) + kart(98, 102, '🍎', -3),
  kereszt: () => g(9, 0, [...'kávé'].map((b, i) => kocka(i, 0, b)).join('') + kocka(2, 1, 'í') + kocka(2, 2, ''), .92),
  kakukk: () => im('🍎', 16, 14, 66) + im('🍐', 98, 14, 66) + im('🍊', 16, 94, 66) + im('🔑', 100, 94, 64, 12),
  fejezd: () => [1, 2, 3].map((n, i) => lap(12 + i * 53, 24, n)).join('') + lap(65, 94, '?', {u: 1}),
  ellentet: () => im('🐘', 6, 14, 118) + im('🐭', 118, 104, 50),
  igaz: () => g(12, 30, `<circle cx="38" cy="38" r="38" fill="var(--jo)"/><path d="m22 39 12 12 22-26" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`) + g(92, 80, `<circle cx="38" cy="38" r="38" fill="#fff"/><path d="m25 25 26 26M51 25 25 51" fill="none" stroke="var(--tinta)" stroke-width="8" stroke-linecap="round"/>`),
  talalos: () => im('💡', 24, 10, 92, -8) + tx(136, 142, 104, '?', 'var(--iras)'),
  virag: () => `<path d="M90 90V172" stroke="oklch(55% .13 150)" stroke-width="8" stroke-linecap="round"/><g transform="translate(90 78)">${szirom(6)}<circle r="17" fill="oklch(86% .16 90)"/></g>`,
  hianyzo: () => im('🐶', 52, 4, 80) + lap(9, 98, 'k') + lap(65, 98, '', {u: 1}) + lap(121, 98, 't'),
  sorrend: () => [['🥚', 10, 14], ['🐣', 62, 58], ['🐓', 108, 98]].map(([e, x, y], i) => im(e, x, y, 62) + `<circle cx="${x + 6}" cy="${y + 8}" r="15" fill="#fff"/>${tx(x + 6, y + 15, 20, i + 1)}`).join(''),
  hallod: () => im('👂', 44, 0, 88) + lap(10, 104, 'kép', {w: 74, s: 27, r: -4}) + lap(98, 104, 'tép', {w: 74, s: 27, r: 4}),
  mondatrako: () => lap(12, 18, 'Kérek', {w: 100, s: 27, r: -3}) + lap(60, 72, 'egy', {w: 76, s: 27, r: 3}) + lap(26, 124, 'teát.', {w: 92, s: 27, r: -2}),
  kerdes: () => g(14, 10, `<path d="M0 22a22 22 0 0 1 22-22h70a22 22 0 0 1 22 22v34a22 22 0 0 1-22 22H40L18 98V78A22 22 0 0 1 0 56z" fill="#fff"/>${tx(57, 62, 62, '?')}`) + g(78, 104, `<path d="M0 18A18 18 0 0 1 18 0h54a18 18 0 0 1 18 18v20a18 18 0 0 1-18 18v14L56 56H18A18 18 0 0 1 0 38z" fill="var(--tinta)"/><path d="M22 28h.1M45 28h.1M68 28h.1" stroke="#fff" stroke-width="11" stroke-linecap="round"/>`),
  ritmus: () => im('🥁', 40, 6, 100) + [0, 1, 2].map(i => `<circle cx="${48 + i * 42}" cy="142" r="${i ? 13 : 20}" fill="var(--iras)"/>`).join(''),
  szolas: () => im('🌅', 14, 8, 84) + im('🪙', 92, 76, 74),
};
export const jatekKep = j => `<svg viewBox="0 0 180 176" aria-hidden="true">${(TABLA[j.kepe] || TABLA.fejezd)()}</svg>`;

// ---------- táblák: mindegyik visszaadja, hány tévesztés volt: k.kesz(tévesztés, {mondta}) ----------
const gombsor = (o, a) => o.length === 4 ? 'negy' : o.length === 2 ? 'ketto' : '';
const B = {
  // Választós kérdés; koppintani és kimondani is lehet.
  kviz(k, i) {
    const betu = i.q.includes('_'), ell = k.j.kepe === 'ellentet', kakukk = k.j.kepe === 'kakukk', yn = i.opts.includes('igen'), O = yn ? i.opts : mix(i.opts); let miss = 0, kesz = false;
    const kepes = O.every(o => kepFajl({...(keres(o) || {}), t: o}) || /^\d+$/.test(keres(o)?.e || ''));   // kép csak akkor, ha mindegyik válasznak van
    k.kerd(betu || ell ? k.j.how : i.q, betu ? null : ell ? i.q : i.q); const f = i.e && !kakukk ? kep({e: i.e}) : '';
    k.tabla.innerHTML = `${betu || yn ? `<div class="tkep">${kep({t: betu ? i.t : '', e: i.e})}</div>` : i.id.startsWith('j2:') || !f || k.j.kepe === 'fejezd' ? '' : ''}${betu ? `<div class="nagyszo">${i.q.replace('_', '<span style="border-bottom:6px solid;display:inline-block;width:.8em;margin:0 .06em">&nbsp;</span>')}</div>` : ell ? `<div class="nagyszo">${esc(i.q)}</div>` : ''}<div class="valaszok ${betu ? '' : gombsor(O)}"${betu ? ' style="grid-template-columns:repeat(3,1fr)"' : ''}>${O.map(o => `<button data-a="v" data-v="${esc(o)}">${betu ? '' : yn ? ik(o === 'igen' ? 'pipa' : 'x') : kepes ? kep({...(keres(o) || {}), t: o}) : ''}<span>${yn ? {igen: 'Igaz', nem: 'Hamis'}[o] && k.j.kepe === 'igaz' ? (o === 'igen' ? 'Igen' : 'Nem') : o : esc(o)}</span></button>`).join('')}</div>`;
    const v = (o, mondta) => {
      if (kesz) return; const b = $$(k.tabla, '[data-v]').find(x => x.dataset.v === o); if (b.classList.contains('rossz')) return;
      if (o === i.a) { kesz = true; b.classList.add('jol'); b.classList.remove('sugall'); H.stopListening(); H.buzz('jo'); if (betu) $(k.tabla, '.nagyszo').textContent = i.t; k.uz(''); k.kesz(miss, {mondta}); }
      else { miss++; b.classList.add('rossz'); k.uz('Nem ez az. Nézd a többit!'); if (miss > 1 || O.length < 4) $$(k.tabla, '[data-v]').find(x => x.dataset.v === i.a).classList.add('sugall'); }
    };
    k.fn.v = b => v(b.dataset.v); k.uz(betu || !H.canHear() ? 'Koppints a jóra!' : 'Koppints rá, vagy mondd ki!');
    k.szol().then(ok => { if (ok && !kesz && k.el() && !betu && H.canHear()) H.listen({words: O, onHeard: (a, fin) => { const o = O.find(o => a.some(x => said(o, x))); if (o === i.a || i.accept?.some(z => a.some(x => said(z, x)))) v(i.a, true); else if (o && fin) v(o); }}); });
  },
  memoria(k, i) {
    const n = i.pairs.length * 2, C = mix(i.pairs.flatMap(([a, b], p) => [{p, t: a}, /\p{L}/u.test(b) ? {p, t: b} : {p, e: b, t: a, kep: 1}])); let nyitva = [], jo = 0, lep = 0, zar = true;
    k.kerd('Keresd meg a párokat!');
    k.tabla.innerHTML = `<div class="kartyak" style="--o:${n === 8 ? 2 : 3}">${C.map((c, x) => `<button class="kartya" data-a="k" data-i="${x}" aria-label="${x + 1}. kártya"><span><i class="h">${szajSvg('á', 46)}</i><i class="e" style="font-style:normal;font-size:${c.kep ? 0 : c.t.length > 9 ? 17 : c.t.length > 7 ? 20 : 24}px">${c.kep ? kep({e: c.e}) : esc(c.t)}</i></span></button>`).join('')}</div>`;
    const L = $$(k.tabla, '.kartya');
    k.szol().then(async () => { if (!k.el()) return; if (i.level < 4) { L.forEach(x => x.classList.add('fel')); k.uz('Nézd meg jól!'); await var_(2200 + n * 250); if (!k.el()) return; L.forEach(x => x.classList.remove('fel')); } k.uz('Fordíts fel kettőt!'); zar = false; });
    k.fn.k = async b => {
      const x = +b.dataset.i; if (zar || nyitva.includes(x) || b.classList.contains('kesz')) return; H.buzz('erint'); b.classList.add('fel'); nyitva.push(x); if (nyitva.length < 2) return;
      lep++; const [p, q] = nyitva; nyitva = []; zar = true;
      if (C[p].p === C[q].p) { jo++; H.buzz('jo'); await var_(350); const pr = i.pairs[C[p].p]; await H.speak(pr[0]); if (/\p{L}/u.test(pr[1]) && k.el()) await H.speak(pr[1]); [p, q].forEach(z => L[z].classList.add('kesz')); }
      else { await var_(1200); if (!k.el()) return; [p, q].forEach(z => L[z].classList.remove('fel')); }
      zar = false; if (jo === i.pairs.length && k.el()) k.kesz(Math.max(0, Math.floor((lep - n * .9) / 3)));
    };
  },
  virag(k, i) {
    const egyedi = [...new Set(i.letters)], tobb = mix('a e i o á é k t l s n r m b sz g d'.split(' ').filter(x => !egyedi.includes(x))).slice(0, Math.max(3, 10 - egyedi.length)), T = mix([...egyedi, ...tobb]), van = new Set(); let miss = 0;
    k.kerd(i.clue);
    k.tabla.innerHTML = `<svg class="viragk" viewBox="-90 -80 180 172" aria-hidden="true"><path d="M0 0V92" stroke="oklch(55% .13 150)" stroke-width="8" stroke-linecap="round"/>${szirom(egyedi.length).replace(/<path /g, '<path class="szi" ')}<circle r="17" fill="oklch(86% .16 90)"/></svg>
      <div class="lapkak" style="gap:6px">${i.letters.map(() => '<span class="hely" style="min-width:40px;padding:0 6px"></span>').join('')}</div><div class="betuk">${T.map(t => `<button data-a="b" data-v="${t}">${t}</button>`).join('')}</div>`;
    const hely = $$(k.tabla, '.hely'), szi = $$(k.tabla, '.szi'); k.uz(i.level < 3 ? `${i.letters.length} betűből áll.` : 'Koppints egy betűre!'); k.szol();
    k.fn.b = b => {
      const v = b.dataset.v; b.classList.remove('sugall');
      if (egyedi.includes(v)) { b.classList.add('jol'); b.disabled = true; szi[van.size].classList.add('nyit'); van.add(v); H.buzz('erint'); i.letters.forEach((l, x) => { if (l === v) { hely[x].textContent = l; hely[x].classList.add('tele'); } }); k.uz(van.size < egyedi.length ? 'Jó betű!' : ''); if (van.size === egyedi.length) { H.buzz('jo'); k.kesz(Math.floor(miss / 2)); } }
      else { miss++; b.classList.add('rossz'); k.uz('Ez nincs benne.'); if (miss % 2 === 0) $$(k.tabla, '[data-v]').find(x => egyedi.includes(x.dataset.v) && !van.has(x.dataset.v))?.classList.add('sugall'); }
    };
  },
  // Keresztrejtvény: a meghatározásra kimondja a szót, a betűk maguktól beíródnak. A súgás itt betű.
  async kereszt(k, i) {
    const cella = {}; for (const w of i.words) [...w.w].forEach((b, x) => { const c = `${w.r + (w.d === 'f' ? x : 0)},${w.c + (w.d === 'v' ? x : 0)}`; (cella[c] ??= {b, w: []}).w.push(w); });
    const kesz = new Set(); let akt = null, sug = 0, miss = 0;
    k.tabla.innerHTML = `<div class="rug" style="display:grid;place-items:center"><div class="keresztr" style="--c:${i.cols};--k:min(${Math.floor(320 / i.cols) - 4}px,${(innerHeight < 681 ? 25 : 32) / i.rows}vh,50px)"></div></div><div class="mondo" style="flex:none"><div class="uz" aria-live="polite"></div></div>`;
    const uz = $(k.tabla, '.uz'), racs = $(k.tabla, '.keresztr');
    const rajz = () => { racs.innerHTML = Object.entries(cella).map(([c, x]) => { const [r, o] = c.split(',').map(Number), n = akt && x.w.includes(akt) ? [...akt.w].findIndex((_, z) => (akt.r + (akt.d === 'f' ? z : 0)) === r && (akt.c + (akt.d === 'v' ? z : 0)) === o) : -1, lat = x.w.some(w => kesz.has(w)) || n >= 0 && n < sug; return `<i class="${akt && x.w.includes(akt) ? 'a' : x.w.some(w => kesz.has(w)) ? 'v' : ''}" style="grid-area:${r + 1}/${o + 1}">${lat ? x.b : ''}</i>`; }).join(''); };
    for (const w of i.words) {
      if (!k.el()) return; akt = w; sug = i.level < 3 ? 1 : 0; const alap = sug; rajz(); k.kerd(w.clue, w.clue, kep({e: w.e}));
      const r = await new Promise(kov => {
        const gomb = new Szajgomb(() => p.mic()), e = {...szoElem(w.w), track: undefined}; $(k.tabla, '.alj')?.remove(); $(k.tabla, '.mondo').append(gomb.el);
        const p = new Proba(e, {speak: H.speak, listen: H.listen, stopListening: H.stopListening, recordOnce: H.recordOnce, playBlob: H.playBlob, canHear: H.canHear, buzz: H.buzz, hush: H.hush}, (ev, d) => {
          if (ev === 'mik') { gomb.allapot(['figyel', 'beszel', 'felvesz'].includes(d) ? 'hallgat' : d === 'var' ? 'szol' : 'var'); uz.textContent = {figyel: 'Mondd ki a választ!', beszel: 'Hallgatlak', felvesz: 'Mondd most!', ki: 'Nyomd meg, és mondd!', pihen: 'Nyomd meg, ha kész vagy!', net: 'Nincs net. Vedd fel a hangod!', nincs: 'Vedd fel a hangod!', tiltva: 'A mikrofon ki van kapcsolva.'}[d] || 'Figyelj!'; }
          else if (ev === 'ero') gomb.ero(d); else if (ev === 'segit') { miss++; sug = d >= 4 ? w.w.length : Math.min(w.w.length, d + alap); rajz(); if (d > 2) k.fontos(); } else if (ev === 'dontes') p.accept();
          else if (ev === 'kesz') { gomb.allapot(d.skipped ? 'var' : 'jo'); kov(d); }
        }, {first: true});
        k.szolo = p; H.speak(w.clue).then(() => k.el() && p.start());
      });
      if (!k.el()) return; kesz.add(w); akt = null; rajz(); uz.textContent = r.skipped ? '' : `${w.w[0].toUpperCase() + w.w.slice(1)}!`; if (r.skipped) await H.speak(w.w); await var_(700);
    }
    k.kesz(Math.floor(miss / 2), {mondta: true});
  },
  sorrend(k, i) {
    const I = mix(i.steps.map((s, x) => ({s, x}))); let n = 0, miss = 0; k.kerd('Mi jön előbb? Koppints sorban!');
    k.tabla.innerHTML = `<div class="tkep" style="height:min(110px,14vh)">${kep({e: i.e})}</div><div class="lepesek">${I.map(o => `<button data-a="l" data-i="${o.x}"><b></b><span>${esc(o.s)}</span></button>`).join('')}</div>`; k.uz('Melyik az első?'); k.szol();
    k.fn.l = b => {
      const x = +b.dataset.i; if (b.classList.contains('tele')) return;
      if (x === n) { n++; b.classList.add('tele'); b.classList.remove('sugall'); $(b, 'b').textContent = n; H.buzz('erint'); if (n === i.steps.length) { H.buzz('jo'); k.uz(''); k.kesz(miss); } else { k.uz('Jó. És utána?'); H.speak(i.steps[x]); } }
      else { miss++; k.uz(i.need[x] ? `Ehhez előbb kell: ${i.need[x]}.` : 'Ez később jön.'); b.animate([{opacity: .3}, {opacity: 1}], 900); if (miss > 1) $$(k.tabla, '[data-i]').find(z => +z.dataset.i === n).classList.add('sugall'); }
    };
  },
  rako(k, i, {mind, acc, koz, kerd, hang, cls}) {
    const T = mix(mind.map((t, x) => ({t, x}))); let fel = [], miss = 0; if (T.length > 2 && T.every((t, x) => t.x === x)) T.reverse(); k.kerd(kerd, hang);
    k.tabla.innerHTML = `${i.e || i.word ? `<div class="tkep">${kep({t: i.word || '', e: i.e})}</div>` : ''}<div class="lapkak ki">${mind.map(() => `<span class="hely ${cls}"></span>`).join('')}</div><div class="lapkak be" style="margin-top:14px">${T.map(t => `<button class="lapka ${cls}" data-a="t" data-i="${t.x}">${esc(t.t)}</button>`).join('')}</div>`;
    const hely = $$(k.tabla, '.hely'); k.uz('Koppints sorban!'); k.szol(); const jo = l => acc.some(a => norm(a).replace(/ /g, '').startsWith(norm(l.join('')).replace(/ /g, '')) && (l.length < mind.length || norm(a).replace(/ /g, '') === norm(l.join('')).replace(/ /g, '')));
    k.fn.t = b => {
      const t = mind[+b.dataset.i]; b.classList.remove('sugall');
      if (jo([...fel, t])) {
        const c = hely[fel.length], r = b.getBoundingClientRect(); fel.push(t); c.textContent = t; c.classList.add('tele'); const q = c.getBoundingClientRect(); c.animate([{transform: `translate(${r.left - q.left}px,${r.top - q.top}px)`}, {}], {duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)'}); b.style.visibility = 'hidden'; H.buzz('erint');
        if (fel.length === mind.length) { H.buzz('jo'); k.uz(''); k.kesz(miss); }
      } else { miss++; b.animate([{opacity: .25}, {opacity: 1}], 900); k.uz('Ez még nem jön. Próbálj másikat!'); if (miss > 1) $$(k.tabla, '.lapka').find(z => z.style.visibility !== 'hidden' && jo([...fel, mind[+z.dataset.i]]))?.classList.add('sugall'); }
    };
  },
  mondatrako(k, i) { B.rako(k, i, {mind: i.tiles, acc: i.accept, kerd: 'Rakd sorba a szavakat!', cls: 'mondatos'}); },
  beturako(k, i) { B.rako(k, i, {mind: i.tiles, acc: [i.word], kerd: i.clue || 'Rakd össze a szót!', cls: ''}); },
  hallod(k, i) {
    const cel = Math.random() < .5 ? 'a' : 'b', kepes = ['a', 'b'].every(x => kepFajl({t: i[x], e: i['e' + x]})); let miss = 0;   // kép csak akkor, ha mindkettőnek van; különben a száj segít
    k.kerd('Melyiket hallod?', i[cel]);
    k.tabla.innerHTML = `<div class="valaszok ketto" style="flex:1 1 0;max-height:300px">${['a', 'b'].map(x => `<button data-a="v" data-v="${x}" style="height:100%;border-radius:32px;flex-direction:column">${kepes ? kep({t: i[x], e: i['e' + x]}).replace('class="kp', 'style="height:min(96px,14vh);width:min(96px,14vh)" class="kp') : szajsor(i[x], 38)}<span style="font-size:36px">${esc(i[x])}</span><small style="font-size:18px;font-weight:500">${esc(i['h' + x])}</small></button>`).join('')}</div>`; k.uz('Hallgasd, és koppints arra!');
    H.speak('Melyiket hallod?').then(ok => ok && k.szol());
    k.fn.v = b => { if (b.dataset.v === cel) { b.classList.add('jol'); H.buzz('jo'); k.uz(''); k.kesz(miss); } else { miss++; k.uz('Hallgasd meg még egyszer!'); b.animate([{opacity: .3}, {opacity: 1}], 900); H.speak(i[cel], {rate: .7}); } };
  },
  ritmus(k, i) {
    let n = 0, kor = 0; k.kerd('Koppints, és mondd is!', i.t);
    k.tabla.innerHTML = `<div class="tkep">${kep({t: i.t, e: i.e})}</div><div class="utem">${i.beats.map(([s, e], x) => `<button class="${e ? 'eros' : ''}" data-a="u" data-i="${x}">${esc(s)}</button>`).join('')}</div>`; k.uz('A nagyot mondd erősebben!'); k.szol(); const L = $$(k.tabla, '.utem button');
    k.fn.u = b => { if (+b.dataset.i !== n) { L[n].classList.add('sugall'); return; } b.classList.remove('sugall'); b.classList.add('volt'); H.buzz(i.beats[n][1] ? 'jo' : 'erint'); if (++n < L.length) return; n = 0; if (++kor > 1) { k.uz(''); return k.kesz(0); } k.uz('Jó! Most még egyszer!'); setTimeout(() => L.forEach(x => x.classList.remove('volt')), 500); };
  },
  csakmondd(k) { k.kesz(0); },
};

// ---------- egy kör ----------
kepernyok.jatekmenet = ({jatek: j}) => {
  const el = keret(j.szin), hely = $(el, '.rug'), hal = $(el, '.halad'), kih = $(el, '[data-a=kihagy]'), kor = choose(S, j.items, j.kor), er = [], jo = []; let n = 0, k = null, m = null, vege = false;
  const jelol = () => { hal.innerHTML = kor.map((_, x) => `<i class="${er[x] ? er[x].skipped ? 'h' : 'k' : x === n ? 'm' : ''}"></i>`).join(''); };
  const zar = r => { er[n] = r; jegyez(kor[n], r); n++; m?.stop(); m = null; k = null; if (!vege) setTimeout(kovetkezo, r.skipped ? 0 : 150); };
  function kovetkezo() {
    if (vege) return; H.stopListening(); if (n >= kor.length) { vege = true; const db = er.filter(r => !r.skipped).length; return csere('kesz', {jo, cim: j.cim, mondat: db ? `${j.cim}: ${db} feladat sikerült.` : 'Ez most nehéz volt. Legközelebb könnyebb jön.'}); }
    const i = kor[n]; let mit = ''; jelol(); kih.classList.remove('fontos'); hely.className = 'rug'; hely.style.cssText = 'display:flex;flex-direction:column;min-height:0;gap:10px';
    hely.innerHTML = `<div class="kerd" style="margin-top:12px"><button class="kor" data-a="ujra" aria-label="Felolvassa">${ik('hang')}</button><span></span></div><div class="tabla rug"></div><div class="also-uz" aria-live="polite" style="margin-bottom:calc(var(--also) + 10px)"></div>`;
    const en = k = {j, tabla: $(hely, '.tabla'), fn: {}, el: () => !vege && k === en, uz: t => { $(hely, '.also-uz').textContent = t; if (j.tipus === 'kereszt') $(hely, '.also-uz').hidden = true; }, fontos: () => kih.classList.add('fontos'),
      kerd: (t, hang = t, p = '') => { mit = hang === null ? t : hang; $(hely, '.kerd span').innerHTML = p ? `<span style="display:flex;align-items:center;gap:10px">${esc(t)}${p.replace('class="kp', 'style="height:56px;flex:none" class="kp')}</span>` : esc(t); }, szol: () => H.speak(mit),
      ujra: () => H.speak(mit), kesz: async (miss, {mondta} = {}) => { if (!en.el()) return; if (mondta) { jo.push(...[].concat(i.say).map(szoElem)); en.zart = true; await var_(900); return en.el() && zar({tries: 1 + miss, cue: 0, skipped: false}); } if (j.tipus !== 'csakmondd') await var_(900); if (en.el()) kimondat(i, miss); }};
    if (j.tipus === 'kereszt') en.uz(''); B[j.tipus](en, i);
  }
  // A megoldás kimondása; listánál legfeljebb három.
  async function kimondat(i, miss) {
    const L = j.tipus === 'csakmondd' ? [i] : [].concat(i.say).slice(0, 3).map(t => { const v = keres(t); return {...(v || {id: t}), t, e: i.e || v?.e || '', track: undefined}; }); let tries = 1 + miss, cue = 0, ki = 0; k = {kimond: true}; H.stopListening();
    hely.style.gap = '0';
    for (const x of L) {
      const r = await new Promise(kesz => { m?.stop(); m = mondo(hely, x, {first: !!x.elo || j.tipus === 'kviz', harmadik: () => kih.classList.add('fontos'), dicser: x === L.at(-1) ? dicser(x) : null, kesz}); });
      if (vege) return; if (r.skipped) ki++; else jo.push(x); tries += Math.max(0, r.tries - 1); cue = Math.max(cue, r.cue); kih.classList.remove('fontos');
    }
    zar(ki === L.length && j.tipus === 'csakmondd' ? {skipped: true} : {tries: tries + ki * 2, cue, skipped: false});
  }
  gombok(el, {vege: () => vissza(), kihagy: () => { if (m) return m.skip(); if (k?.szolo) return k.szolo.skip(); H.hush(); zar({skipped: true}); }, ujra: () => k?.ujra?.()});
  hely.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && k?.fn && !k.zart && !b.disabled) k.fn[b.dataset.a]?.(b); });
  return {el, szin: j.szin, be() { if (!k && !m) { H.awake(true); kovetkezo(); } }, szunet() { }, folytat(r) { m?.resume(r); }, ki() { vege = true; k?.szolo?.stop(); m?.stop(); H.awake(false); }};
};
