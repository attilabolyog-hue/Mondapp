// A négy fül (Ma, Hangok, Szavak, Játék), egy hang 3D-ben, a gyakorlás, a kész-lap, Napjaim és Család.
import {h, $, $$, ik, esc, gombok, kep, emoji, szajSvg, H, S, save, opt, setOpt, goal, jegyez, kepernyok, nyit, vissza, csere, ful, lapozo, sorozat, mai, BETUK, SZOTEMAK, MONDATTEMAK, POOL, SOROK, SEG, mondja, egyet, mix, cap, keres, felvett, idb, var_} from './mag.js';
import {mondo, hangjai, szajsor} from './mondo.js';
import {choose, daily, dayNo, hardSounds, tired, known} from './motor.js';
import {soundOf, units, sample, isVowel} from './nyelv.js';
import {Spring, calm} from './rugo.js';
import {szajGorbe} from './szaj.js';
import {JATEKOK, jatekKep} from './jatek.js';

const NAP = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'], HO = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
export const napszaj = (n, w) => n ? szajSvg(n > 9 ? 'á' : n > 4 ? 'e' : 'é', w) : '<i class="vonal"></i>';
const BETUI = BETUK.map(b => b.t), NEHEZ = () => hardSounds(S);

// ---------- Ma ----------
let szajDb = 0;   // saját vágóazonosító kell: rejtett képernyő azonos nevű clipPath-ja elrontaná
const nagySzaj = (cim, al, hiv) => {
  const vag = `nszaj${szajDb++}`, be = szajGorbe(174, 74, 150, 50, 188, .05, .35), mb = hiv.length > 8 ? 28 : 34;
  return `<svg viewBox="0 0 348 288" aria-hidden="true"><path class="ajak" d="${szajGorbe(174, 74, 168, 72, 210, .09, .35)}"/><path class="nyilas" d="${be}"/><clipPath id="${vag}"><path d="${be}"/></clipPath><g clip-path="url(#${vag})"><path class="fog" d="M24 20H324V${74 - 50 + 14}Q174 ${74 - 50 + 39} 24 ${74 - 50 + 14}z"/><ellipse class="nyelv" cx="174" cy="268" rx="150" ry="116"/></g>
  <g class="felir"><text x="174" y="98" font-size="31" letter-spacing="-.46" fill="#fff">${cim}</text><text x="174" y="126" font-size="22" style="font-weight:600" fill="#fff">${al}</text><rect x="${174 - hiv.length * mb * .27 - 44}" y="171" width="${hiv.length * mb * .54 + 88}" height="62" rx="31" fill="var(--nyelv-el)"/><rect x="${174 - hiv.length * mb * .27 - 44}" y="165" width="${hiv.length * mb * .54 + 88}" height="62" rx="31" fill="#fff"/><use href="#play" x="${174 - hiv.length * mb * .27 - 26}" y="${206.5 - mb * .81}" width="${mb * .94}" height="${mb * .94}" style="color:var(--tinta)"/><text x="190" y="207" font-size="${mb}" letter-spacing="-.6" fill="var(--tinta)">${hiv}</text></g></svg>`;
};
kepernyok.ma = () => {
  const d = new Date(), n = mai(), g = goal(), marad = g - n, ma = dayNo(), het = (d.getDay() + 6) % 7;
  const el = h(`<div class="kep-er"><header class="sor fej"><div><h1>Ma ${NAP[d.getDay()]} van</h1><p>${HO[d.getMonth()]} ${d.getDate()}.</p></div><button class="kor" data-a="csalad" aria-label="Család és beállítások">${ik('csalad')}</button></header>
  <button class="nagy rug" data-a="kezd" aria-label="Mai gyakorlás indítása">${marad <= 0 ? nagySzaj('Mára kész vagy', `${n} szó megvolt`, 'Még tíz') : n ? nagySzaj('Mai gyakorlás', `${n} kész, ${marad} vár`, 'Folytassuk') : nagySzaj('Mai gyakorlás', `${g} szó vár`, 'Kezdjük')}</button>
  <button class="pir besz" data-a="beszel">${ik('ketto')}Beszélgessünk</button>
  <button class="het" data-a="napjaim"><em>${sorozat() > 1 ? `Napjaim: ${sorozat()} napja kitartasz` : 'Napjaim'}${ik('jobbra')}</em><div>${['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'].map((x, i) => { const k = ma - het + i; return `<span class="${i === het ? 'm' : ''}">${i > het ? '<i class="vonal"></i>' : napszaj(S.days[k] || 0, 40)}${x}</span>`; }).join('')}</div></button></div>`);
  gombok(el, {
    csalad: () => nyit('csalad'), beszel: () => nyit('beszel'), napjaim: () => nyit('napjaim'),
    kezd: b => { H.buzz('erint'); const r = $(b, 'svg'), innen = r.getBoundingClientRect(), k = marad > 0 ? marad : 10; nyit('gyak', {cim: 'nap', elemek: napi(k), innen, kepe: r.outerHTML}, null); },
  });
  return {el, szin: 'ma'};
};
const este = () => { const o = new Date().getHours(); return o >= 20 || o < 5; };
export function napi(n) {
  if (este()) { const jo = POOL.filter(i => i.track === 'szo' && S.it[i.id]?.n); if (jo.length >= n) return choose({...S, lv: {...S.lv, szo: 1}}, jo, n); }   // este csak ismerős szó
  const alap = daily(S, POOL), tobb = n > alap.length ? choose(S, POOL.filter(i => i.track === 'szo' && !alap.includes(i)), n - alap.length) : [];
  const l = [...alap.slice(0, -1), ...tobb, alap.at(-1)]; return n < l.length ? [...l.slice(l.length - n)] : l;
}

// ---------- Hangok ----------
// Felolvasva a lépésből kimarad a leírt hang („Fújj: fff.”): azt a végén a minta mondja.
export const felolvas = t => t.replace(/:\s*(?:(\p{L})\1{2,}|\p{L}{1,3}(?:-\p{L}{1,3})?)(?=[.!])/gu, '');
const LAPOK = [['a', 'g'], ['gy', 'o'], ['ó', 'ú'], ['ü', 'zs']].map(([a, b]) => ({nev: `${a}–${b}`, l: BETUI.slice(BETUI.indexOf(a), BETUI.indexOf(b) + 1)}));
kepernyok.hangok = () => {
  const nh = NEHEZ(), el = h('<div class="kep-er"><h1>Hangok</h1></div>');
  const l = lapozo(LAPOK.map(p => `<div class="racs">${p.l.map(x => `<button data-a="hang" data-k="${x}"${nh.includes(x) ? ' class="nehez"' : ''} aria-label="${x} hang">${szajSvg(x, 84)}<span>${x}</span></button>`).join('')}</div>`), {nevek: LAPOK.map(p => p.nev), i: opt('hanglap', 0), valt: i => setOpt('hanglap', i)});
  el.append(l.el, l.bar); gombok(el, {hang: b => nyit('hang', {kulcs: b.dataset.k})});
  return {el, szin: 'hang'};
};

// ---------- egy hang 3D-ben; szónál a szó hangjai egymás után ----------
kepernyok.hang = ({kulcs, szo}) => {
  const lista = szo ? hangjai(szo.t) : BETUI, S3 = window.Szaj3D; let i = szo ? 0 : lista.indexOf(kulcs), nezet = 'oldal', lassu = opt('lassu3d', false), lep = 0, fut = 0, c = null, nema = false;
  const el = h(`<div class="kep-er egy"><div class="ter"></div>
  <div class="sor"><button class="pir b" data-a="vissza">${ik('balra')}${szo ? esc(szo.t.length > 12 ? 'Vissza' : szo.t) : 'Hangok'}</button><button class="pir" data-a="nezet"></button></div><div class="rug" style="pointer-events:none"></div>
  <div class="sor lent"><button class="pir" data-a="ujra">${ik('play')}Újra</button><button class="pir${lassu ? ' be' : ''}" data-a="lassan" aria-pressed="${lassu}">${ik('teknos')}Lassan</button></div>
  <div class="lapos"><svg class="alap" viewBox="0 0 360 400" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--lap)" d="M0 32C64 32 92 4 138 4c18 0 26 10 42 10s24-10 42-10c46 0 74 28 138 28v368H0z"/></svg>
  <div class="sor betusor"><button class="kor" data-a="elozo"></button><button class="b" data-a="szol"></button><button class="kor" data-a="kovetkezo"></button></div>
  <div class="szamok">${[1, 2, 3].map(n => `<button data-a="lepes" data-i="${n - 1}" aria-label="${n}. lépés">${n}. lépés</button>`).join('')}</div><div class="lepes" aria-live="polite"></div>
  <button class="cta" data-a="mondd">${ik('mic')}Most te mondd</button></div></div>`);
  const ter = $(el, '.ter'), k = () => lista[i], kerdo = () => S3.steps(k()), hangja = () => sample(BETUI.includes(k()) ? k() : soundOf(k()));
  const jel = n => { lep = Math.max(0, n); $$(el, '.szamok button').forEach((b, j) => b.classList.toggle('be', j === lep)); $(el, '.lepes').textContent = kerdo()[lep] || ''; };
  const nez = () => { $(el, '[data-a=nezet]').innerHTML = `${ik({oldal: 'szajik', szemben: 'felul', fel: 'igy'}[nezet])}${{oldal: 'Szemből', szemben: 'Felülről', fel: 'Oldalról'}[nezet]}`; };
  const fej = () => {
    const a = $(el, '[data-a=elozo]'), b = $(el, '[data-a=kovetkezo]'); a.style.visibility = i ? '' : 'hidden'; b.style.visibility = i < lista.length - 1 ? '' : 'hidden';
    a.innerHTML = ik('balra') + (lista[i - 1] || ''); b.innerHTML = (lista[i + 1] || '') + ik('jobbra'); const n = $(el, '[data-a=szol]'); n.innerHTML = `${szajSvg(k(), 60)}<span${k().length < 2 ? ' class="par"' : ''}>${k().length < 2 ? cap(k()) + ' ' : ''}${k()}</span>`; n.setAttribute('aria-label', `${k()} hang meghallgatása`);
  };
  // A bemutató: a három lépés egymás után, mindegyiket fel is olvassa, a végén a hang. Bármilyen koppintás megszakítja.
  async function bemutat() {
    const t = ++fut, el_ = () => t === fut; H.hush();
    for (let n = 0; n < 3; n++) { jel(n); const m = c?.toStep(n, lassu), s = nema ? var_(1800) : H.speak(felolvas(kerdo()[n])); await Promise.all([m, s]); if (!el_()) return; await var_(lassu ? 700 : 350); if (!el_()) return; }
    await H.speak(hangja(), {rate: lassu ? .7 : 1});
  }
  const valt = n => { if (n < 0 || n >= lista.length) return; i = n; H.buzz('erint'); fej(); c?.setKey(k(), {play: false}); bemutat(); };
  gombok(el, {
    vissza: () => vissza(), nezet: () => { nezet = {oldal: 'szemben', szemben: 'fel', fel: 'oldal'}[nezet]; c?.setView(nezet); nez(); },
    ujra: () => bemutat(), lassan: b => { lassu = !lassu; setOpt('lassu3d', lassu); b.classList.toggle('be', lassu); b.setAttribute('aria-pressed', lassu); bemutat(); },
    elozo: () => valt(i - 1), kovetkezo: () => valt(i + 1), szol: () => { fut++; H.speak(hangja(), {rate: lassu ? .7 : 1}); c?.toStep(2, lassu); jel(2); },
    lepes: b => { fut++; const n = +b.dataset.i; jel(n); c?.toStep(n, lassu); H.speak(felolvas(kerdo()[n])); },
    mondd: () => { fut++; H.hush(); if (szo) return vissza('mondd'); nyit('gyak', {cim: k(), elemek: hanghoz(k())}); },
  });
  // húzásra elfordul, elengedve visszaugrik
  const sp = new Spring(0, x => c?.turn(x), {response: .5, damping: .85}); let d = null;
  ter.addEventListener('pointerdown', e => { d = {x: e.clientX, s: sp.x}; ter.setPointerCapture(e.pointerId); });
  ter.addEventListener('pointermove', e => { if (d) sp.set(Math.max(-40, Math.min(40, d.s + (e.clientX - d.x) * .4))); });
  for (const n of ['pointerup', 'pointercancel']) ter.addEventListener(n, () => { if (d) { d = null; sp.to(0); } });
  fej(); nez(); jel(0);
  // előbb a lap jelenik meg, a modell utána töltődik
  return {el, szin: 'hang', be() { ter.style.height = $(el, '.lapos').offsetTop + 40 + 'px'; if (c) return; requestAnimationFrame(() => setTimeout(() => { if (!el.isConnected || c) return; c = S3.mount(ter, k(), {autoplay: false, view: nezet}); ter.animate([{opacity: 0}, {}], {duration: 260}); bemutat(); }, 40)); }, szunet() { fut++; H.hush(); }, folytat() { jel(0); }, ki() { fut++; c?.destroy(); }};
};
// Egy hanghoz: előbb maga a hang, aztán rövid szavak, amelyek ezzel kezdődnek (vagy legalább benne van).
function hanghoz(k) {
  const b = BETUK.find(x => x.t === k) || BETUK.find(x => x.t === soundOf(k)), sz = POOL.filter(i => i.track === 'szo' && i.level < 3);
  const van = (i, elol) => { const u = hangjai(i.t); return elol ? u[0] === k : u.includes(k); }, el = sz.filter(i => van(i, true)), jo = [...choose(S, el, 5), ...choose(S, sz.filter(i => !van(i, true) && van(i)), 5)].slice(0, 5);
  return [b, ...jo];
}

// ---------- Szavak ----------
kepernyok.szavak = () => {
  let mod = opt('szomod', 0); const el = h(`<div class="kep-er"><h1>Szavak</h1><div class="valto"><button data-a="mod" data-i="0">Szavak</button><button data-a="mod" data-i="1">Mondatok</button></div><div class="rug" style="display:flex;flex-direction:column"></div></div>`), hely = $(el, '.rug');
  const rajz = () => {
    $$(el, '.valto button').forEach((b, i) => b.classList.toggle('be', i === mod)); const T = mod ? MONDATTEMAK : SZOTEMAK, lap = [], ma = opt('mai', {}), d = dayNo();
    T.forEach((t, i) => { (lap[i / 6 | 0] ??= []).push(`<button data-a="tema" data-i="${i}">${emoji(t.icon)}<span>${t.name}</span>${ma[t.name + mod] === d ? szajSvg('á', 34) : ''}</button>`); });
    const l = lapozo(lap.map(x => `<div class="temak">${x.join('')}</div>`), {i: Math.min(opt('szolap' + mod, 0), lap.length - 1), valt: i => setOpt('szolap' + mod, i)}); hely.replaceChildren(l.el, l.bar);
  };
  rajz();
  gombok(el, {
    mod: b => { mod = +b.dataset.i; setOpt('szomod', mod); H.buzz('erint'); rajz(); },
    tema: b => {
      const t = (mod ? MONDATTEMAK : SZOTEMAK)[+b.dataset.i]; setOpt('mai', {...opt('mai', {}), [t.name + mod]: dayNo()});
      let e; if (t.sorok) { const n = opt('sor', 0) % t.sorok.length; setOpt('sor', n + 1); e = t.sorok[n].items.map(x => ({...(keres(x) || {id: x, t: x, e: ''}), track: undefined})); } else e = choose(S, t.items, Math.min(10, t.items.length));
      nyit('gyak', {cim: t.name, elemek: e});
    },
  });
  return {el, szin: 'szo'};
};

// ---------- Játék ----------
kepernyok.jatek = () => {
  const el = h('<div class="kep-er"><h1>Játék</h1></div>'), lap = [];
  JATEKOK.forEach((j, i) => { (lap[i / 4 | 0] ??= []).push(`<button data-a="jatek" data-i="${i}"${j.cim.length > 13 ? ` class="k2${/\S{14}/.test(j.cim) ? ' k3' : ''}"` : ''} style="--b:var(--${j.szin})">${jatekKep(j)}<b>${j.nev || j.cim}</b></button>`); });
  const l = lapozo(lap.map(x => `<div class="folt">${x.join('')}</div>`), {i: opt('jateklap', 0), valt: i => setOpt('jateklap', i)}); el.append(l.el, l.bar);
  gombok(el, {jatek: b => nyit('jatekmenet', {jatek: JATEKOK[+b.dataset.i]})});
  return {el, szin: 'jatek'};
};

// ---------- gyakorlás: sorban az elemek; ami nem ment, még egyszer visszajön; fáradásnál szünetet ajánl ----------
export const keret = (szin, kihagy = true) => h(`<div class="kep-er gyak"><div class="sor"><button class="pir" data-a="vege">${ik('x')}Vége</button>${kihagy ? `<button class="pir csendes j" data-a="kihagy">Kihagyom${ik('kihagy')}</button>` : ''}</div><div class="halad"></div><div class="rug" style="display:flex;flex-direction:column;min-height:0"></div></div>`);
let dn = 0;
// Dicséret: hol szól, hol csak a pipa jelzi, hogy ne legyen szajkó. Nehéz siker után mindig.
export function dicser(item) {
  return r => {
    const P = SEG.praise, nehez = r.tries > 2 || r.cue > 1; if (!nehez && dn++ % 3) return;
    const u = hangjai(item.t), hang = NEHEZ().find(x => u.includes(x)), regi = S.it[item.id]?.b > 3;
    if (!nehez && regi) return H.speak(egyet(P.ismetles)); if (!nehez && r.tries === 1 && hang && Math.random() < .4) return H.speak(P.nehezhang[Math.random() < .5 ? 0 : 2]);
    return H.speak(egyet(r.cue > 1 ? P.sugassal : nehez ? P.kitartas : r.tries === 1 && Math.random() < .5 ? P.elsore : P.barmikor));
  };
}
kepernyok.gyak = ({cim, elemek, innen, kepe}) => {
  const el = keret('ma'), hely = $(el, '.rug'), hal = $(el, '.halad'), sor = elemek.map(i => ({i})), er = [], jo = []; let n = 0, m = null, kerdve = false, t0 = Date.now(), vege = false, svg = null;
  const jelol = () => { hal.innerHTML = sor.map((x, k) => `<i class="${x.r ? x.r.skipped ? 'h' : 'k' : k === n ? 'm' : ''}"></i>`).join(''); };
  const kih = $(el, '[data-a=kihagy]');
  async function kov() {
    if (vege) return; m?.stop(); m = null; if (n >= sor.length) return kesz(); jelol(); kih.classList.remove('fontos'); kih.hidden = false;
    if (!kerdve && (tired(er) || Date.now() - t0 > 25 * 6e4)) { kerdve = true; return pihen(); }
    const x = sor[n], ism = (S.it[x.i.id]?.n || 0) > 0;
    m = mondo(hely, x.i, {first: ism && !x.uj || !!x.i.elo, harmadik: () => kih.classList.add('fontos'), dicser: dicser(x.i), kesz: async r => {
      if (vege) return; x.r = r; const lep = jegyez(x.i, r); er.push({p: r.skipped ? 0 : Math.max(.2, 1 - .15 * (r.tries - 1) - .2 * r.cue), ms: r.ms, skipped: r.skipped});
      if (!r.skipped && !jo.includes(x.i)) jo.push(x.i);
      if ((r.skipped || r.cue >= 2) && !x.uj && x.i.track !== 'hang' && !SOROK.some(s => cim === 'Sorban')) sor.splice(Math.min(n + 5, sor.length), 0, {i: x.i, uj: true});
      n++; if (r.skipped) await H.speak(egyet(SEG.skip)); else if (lep > 0) await H.speak(egyet(SEG.praise.szint)); if (!vege) kov();
    }});
    if (n && !calm()) $(m.el, '.szo').animate([{opacity: 0, transform: 'translateX(24px)'}, {}], {duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)'});
  }
  function pihen() {
    kih.hidden = true; const s = egyet(SEG.tired.kerdes); hely.replaceChildren(h(`<div class="szunet rug"><p>${s}</p><button class="cta" data-a="eleg">Mára elég</button><button class="pir feher" data-a="tovabb">Folytassuk</button></div>`)); H.speak(s);
  }
  const kesz = () => { vege = true; csere('kesz', {jo, cim}); };
  gombok(el, {vege: () => vissza(), kihagy: () => m?.skip(), eleg: () => { H.speak(egyet(SEG.tired.vege)); kesz(); }, tovabb: () => { H.hush(); kov(); }});
  // a kezdőlap nagy szája lecsúszik, és ő lesz a mikrofon szája
  async function utazik() {
    if (calm()) return; const g = m.gomb, c = $(g.el, 'svg').getBoundingClientRect(), d = h('<div class="nagy" aria-hidden="true"></div>'); svg = d;
    d.style.cssText = `position:fixed;margin:0;left:${innen.left}px;top:${innen.top}px;width:${innen.width}px;height:${innen.height}px;transform-origin:0 0;z-index:4;pointer-events:none;will-change:transform`;
    d.innerHTML = kepe.replaceAll('nszaj', 'uszaj'); document.body.append(d); $(d, '.felir').animate([{opacity: 1}, {opacity: 0}], {duration: 120, fill: 'forwards'}); g.nyitva(); g.el.style.opacity = 0;
    for (const e of [...el.children].filter(e => !e.contains(m.el))) e.animate([{opacity: 0}, {}], {duration: 260}); $$(m.el, ':scope > :not(.alj)').forEach(e => e.animate([{opacity: 0, transform: 'translateY(16px)'}, {}], {duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)'}));
    await new Spring(0, x => { d.style.transform = `translate(${(c.left - innen.left) * x}px,${(c.top - innen.top) * x}px) scale(${1 + (c.width / innen.width - 1) * x},${1 + (c.height / innen.height - 1) * x})`; }, {response: .42, eps: .004}).to(1);
    g.el.style.opacity = ''; $(g.el, '.mik').animate([{scale: .6, opacity: 0}, {}], {duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)'}); g.enged(); d.remove();
  }
  return {el, szin: 'ma', be() { if (!m && !vege) { H.awake(true); kov(); if (innen) utazik(); } }, szunet() { }, folytat(r) { m?.resume(r); }, ki() { vege = true; svg?.remove(); m?.stop(); H.awake(false); }};
};

// ---------- kész ----------
kepernyok.kesz = ({jo, cim, mondat}) => {
  const n = mai(), g = goal(), nap = n >= g, u = jo.filter(i => !i.elo), txt = mondat || (jo.length ? `${jo.length} ${jo.every(i => i.track === 'hang') ? 'hang' : jo.every(i => i.track === 'szo' && !i.t.includes(' ')) ? 'szó' : 'feladat'} sikerült!` : 'Holnap is lesz nap. Pihenj egyet!');
  const el = h(`<div class="kep-er"><div class="nagy kis">${nagySzaj('', '', '').replace(/<g class="felir">.*<\/g>/s, '')}</div><h1>${nap ? 'Mára kész vagy.' : 'Megvan egy kör.'}</h1><p class="monda">${txt}${nap ? '' : ` Mára még ${g - n} maradt.`}</p>
  <div class="keszlista rug">${u.slice(0, 10).map(i => `<span>${i.t.length < 13 ? szajSvg(hangjai(i.t)[0], 34) : ''}${esc(i.t.length > 24 ? '' : i.t)}</span>`).join('')}</div>
  ${nap ? '<button class="pir feher" data-a="meg">Még tíz szó</button><button class="cta" data-a="kesz">Kész</button>' : '<button class="pir feher" data-a="kesz">Most ennyi elég</button><button class="cta" data-a="meg">Folytassuk</button>'}</div>`);
  gombok(el, {meg: () => csere('gyak', {cim: 'nap', elemek: napi(nap ? 10 : Math.max(3, g - n))}), kesz: () => vissza()});
  return {el, szin: 'ma', be() { H.buzz('jo'); H.speak(egyet(nap ? SEG.praise.nap : SEG.praise.kor)); }};
};

// ---------- Napjaim ----------
kepernyok.napjaim = () => {
  let ev = new Date().getFullYear(), ho = new Date().getMonth(); const el = h('<div class="kep-er"></div>');
  const rajz = () => {
    const most = new Date(), db = new Date(ev, ho + 1, 0).getDate(), el0 = (new Date(ev, ho, 1).getDay() + 6) % 7, n = k => S.days[dayNo(new Date(ev, ho, k, 12).getTime())] || 0, volt = Array.from({length: db}, (_, k) => n(k + 1)).filter(Boolean).length, s = sorozat(), nh = NEHEZ();
    const megy = Object.entries(S.snd).filter(([k, x]) => x.n >= 6 && x.bad / x.n < .15 && BETUI.includes(k) && !nh.includes(k)).sort((a, b) => a[1].bad / a[1].n - b[1].bad / b[1].n || b[1].n - a[1].n).slice(0, 3).map(e => e[0]);
    const hs = (c, l) => l.length ? `<div class="hsor"><span>${c}</span><div>${l.map(x => `<button data-a="hang" data-k="${x}">${szajSvg(x, 34)}${x}</button>`).join('')}</div></div>` : '';
    el.innerHTML = `<div class="sor"><button class="pir b" data-a="vissza">${ik('balra')}Ma</button><span class="sor"><button class="kor" data-a="b" aria-label="Előző hónap">${ik('balra')}</button><button class="kor" data-a="j" aria-label="Következő hónap"${ev === most.getFullYear() && ho === most.getMonth() ? ' disabled' : ''}>${ik('jobbra')}</button></span></div><h1>${cap(HO[ho])}</h1>
    <div class="honap rug">${['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'].map(x => `<em>${x}</em>`).join('')}${'<i></i>'.repeat(el0)}${Array.from({length: db}, (_, k) => `<span class="${k + 1 === most.getDate() && ho === most.getMonth() && ev === most.getFullYear() ? 'm' : n(k + 1) ? 'v' : ''}">${n(k + 1) ? napszaj(n(k + 1), 30) : ''}<b style="grid-row:2">${k + 1}</b></span>`).join('')}</div>
    <p class="monda">${volt ? `Ebben a hónapban ${volt} napon gyakoroltál.` : 'Ebben a hónapban még nem gyakoroltál.'}${s > 1 ? ` Most ${s} napja kitartasz.` : ''}</p>${hs('Jól megy', megy)}${hs('Ezt gyakoroljuk', nh)}`;
  };
  rajz(); gombok(el, {vissza: () => vissza(), b: () => { if (--ho < 0) { ho = 11; ev--; } rajz(); }, j: () => { if (++ho > 11) { ho = 0; ev++; } rajz(); }, hang: b => nyit('hang', {kulcs: b.dataset.k})});
  return {el, szin: 'ma', folytat() { rajz(); }};
};

// ---------- Család ----------
export const tema = () => { const t = opt('tema', 'auto'); document.body.classList.toggle('sotet', t === 'sotet' || t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); window.Nativ?.sotet?.(document.body.classList.contains('sotet')); };
kepernyok.csalad = () => {
  const BE = [['ai', 'Szabad beszélgetés', [[true, 'Be'], [false, 'Ki']], true, 'Mesterséges intelligencia felel, bármiről lehet kérdezni. Internet kell hozzá, és tévedhet. Kikapcsolva a kész párbeszédek maradnak.'], ['cel', 'Feladatok naponta', [[5, '5'], [10, '10'], [15, '15']], 10], ['tempo', 'A beszéd sebessége', [[.8, 'Lassú'], [1, 'Rendes']], 1], ['tema', 'Világos vagy sötét', [['auto', 'Telefon szerint'], ['vilagos', 'Világos'], ['sotet', 'Sötét']], 'auto'],
    ['elnezo', 'Elnézőbb felismerés', [[false, 'Ki'], [true, 'Be']], false, 'Ha a telefon gyakran nem fogadja el a jól kimondott szót: két próba után a majdnem jót is elfogadja.']];
  const el = h(`<div class="kep-er"><div class="sor"><button class="pir b" data-a="vissza">${ik('balra')}Ma</button></div><h1>Család</h1><div class="gorget rug"></div></div>`), hely = $(el, '.gorget');
  const rajz = () => {
    hely.innerHTML = `<button class="beal" data-a="felvesz">Családi hangok és videók<p>Mondjátok fel ti a szavakat: utána a ti hangotok szól a gép helyett. ${felvett.size ? `Eddig ${felvett.size} felvétel van.` : 'Még nincs felvétel.'}</p></button>
    <label class="beal">Miről szeret beszélgetni?<p>A segítő ezt figyelembe veszi. Például: „Két unokája van, Anna és Bence. Szeret főzni és kertészkedni.” Címet, telefonszámot, betegséget ne írjatok ide!</p><textarea data-k="rola" rows="3" maxlength="800">${esc(opt('rola', ''))}</textarea></label>
    ${BE.map(([k, c, v, d, m]) => `<div class="beal">${c}${m ? `<p>${m}</p>` : ''}<div class="val">${v.map(([x, n], i) => `<button class="pir${opt(k, d) === x ? ' be' : ''}" data-a="val" data-k="${k}" data-i="${i}">${n}</button>`).join('')}</div></div>`).join('')}
    <div class="beal">Mikrofon<p>Ha az app nem hall semmit, a mikrofon engedélye hiányzik. A beszéd felismeréséhez internet kell; nélküle felveszi és visszajátssza a hangot.</p>${window.Nativ?.beallitasok ? '<div class="val"><button class="pir" data-a="mikrofon">Engedélyek megnyitása</button></div>' : ''}</div>
    <div class="beal">Jó tudni<p>A Monddapp gyakorolni segít, nem helyettesíti az orvost és a logopédust. Hirtelen rosszullétnél, zsibbadásnál, romló beszédnél azonnal hívjátok a 112-t!</p><p>A haladás csak ezen a telefonon van meg. A kimondott szót a telefon beszédfelismerője dolgozza fel (általában a Google-é).</p><p>Szabad beszélgetésnél a leírt szöveg és az, amit fent beírtok róla, a Cloudflare szolgáltatásához megy, ott felel rá a mesterséges intelligencia. Hangfelvétel nem megy el, a Monddapp nem tárolja a beszélgetést, a Cloudflare pedig a szabályzata szerint nem tanít vele.</p><p>A beépített hang géppel készült (Supertonic 3).</p></div>
    <div class="beal">Források<p>Képek: Microsoft Fluent Emoji (MIT). Piktogramok: Sergio Palao, ARASAAC (arasaac.org), Aragónia kormánya, CC BY-NC-SA. Betűk: Atkinson Hyperlegible Next, Schibsted Grotesk (OFL). 3D: three.js (MIT). A minta és az élő hang géppel készült: Supertonic 3, Supertone Inc., kicsinyített változat (<a href="https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE">OpenRAIL-M</a>; a licenc tiltja többek közt a megtévesztő használatot és az orvosi tanácsadást). Futtató: ONNX Runtime (MIT).</p><p>${window.Nativ?.verzio ? 'Változat: ' + esc(window.Nativ.verzio()) : 'Webes változat'}</p></div>`;
  };
  el.addEventListener('input', e => { if (e.target.dataset.k === 'rola') setOpt('rola', e.target.value); });
  rajz(); gombok(el, {vissza: () => vissza(), felvesz: () => nyit('felvesz'), mikrofon: () => window.Nativ.beallitasok(), val: b => { const e = BE.find(x => x[0] === b.dataset.k); setOpt(e[0], e[2][+b.dataset.i][0]); H.buzz('erint'); H.setTempo(opt('tempo', 1)); tema(); const y = hely.scrollTop; rajz(); hely.scrollTop = y; }});
  return {el, szin: 'ma', folytat() { rajz(); }};
};
// Családi felvétel: a szó fent, a kamera képe, egy nagy piros gomb.
kepernyok.felvesz = () => {
  const L = [...choose(S, POOL.filter(i => i.track === 'szo'), 60), ...POOL.filter(i => i.track === 'kifejezes')].filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => felvett.has(a.id) - felvett.has(b.id)); let i = 0, st = null, r = null, uj = null;
  const el = h(`<div class="kep-er felvesz"><div class="sor"><button class="pir b" data-a="vissza">${ik('balra')}Család</button></div><div class="szo mondat" style="--m:46px"></div><div class="kepe rug"><video playsinline></video></div><div class="uz"></div><div class="sor"><button class="kor" data-a="b" aria-label="Előző szó">${ik('balra')}</button><button class="cta" data-a="fel" style="flex:1"></button><button class="kor" data-a="j" aria-label="Következő szó">${ik('jobbra')}</button></div><button class="pir feher" data-a="meg" hidden>Megtartom</button></div>`), v = $(el, 'video'), uz = $(el, '.uz'), go = $(el, '[data-a=fel]'), meg = $(el, '[data-a=meg]');
  const elo = () => { v.src = ''; v.removeAttribute('src'); v.srcObject = st; v.muted = true; v.controls = false; v.play().catch(() => { }); };
  const rajz = () => { uj = null; meg.hidden = true; $(el, '.szo').textContent = L[i].t; go.textContent = 'Felvétel'; uz.textContent = felvett.has(L[i].id) ? 'Ez már megvan. Újra is felvehetitek.' : 'Mondd lassan, a kamerába nézve!'; if (st) elo(); };
  const lep = d => { if (r) return; i = (i + d + L.length) % L.length; rajz(); };
  gombok(el, {
    vissza: () => vissza(), b: () => lep(-1), j: () => lep(1),
    fel: () => {
      if (r) return r.stop(); if (!st) return uz.textContent = 'A kamera nincs engedélyezve.'; if (uj) rajz(); const parts = []; r = new MediaRecorder(st, {videoBitsPerSecond: 600000}); r.ondataavailable = e => parts.push(e.data);
      r.onstop = () => { const t = r.mimeType; r = null; uj = new Blob(parts, {type: t}); v.srcObject = null; v.src = URL.createObjectURL(uj); v.muted = false; v.play().catch(() => { }); go.textContent = 'Újra'; meg.hidden = false; uz.textContent = 'Jó lett?'; };
      r.start(); go.textContent = 'Kész'; uz.textContent = 'Felvétel…'; setTimeout(() => r?.state === 'recording' && r.stop(), 8000);
    },
    meg: async () => { try { await idb('readwrite', s => s.put(uj, L[i].id)); felvett.add(L[i].id); navigator.storage?.persist?.(); lep(1); } catch { uz.textContent = 'Nem fért el. Szabadíts fel helyet a telefonon!'; } },
  });
  rajz();
  return {el, szin: 'ma', be() { navigator.mediaDevices?.getUserMedia({video: {facingMode: 'user', width: 480, height: 480}, audio: true}).then(s => { st = s; elo(); }).catch(() => { uz.textContent = 'A kamera nincs engedélyezve.'; }); }, ki() { if (r) { r.onstop = null; r.stop(); } st?.getTracks().forEach(t => t.stop()); }};
};
