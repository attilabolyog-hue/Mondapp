// A kimondás felülete: szó, szájsor, kép, Hallgasd, Így mondd, állapotsor és a száj a mikrofonnal. A menetet a gyakorlas.js viszi.
import {h, $, $$, ik, esc, gombok, kep, szajSvg, H, S, near, nyit, felvett, idb, cap, mix, opt} from './mag.js';
import {Proba} from './gyakorlas.js';
import {Spring, calm} from './rugo.js';
import {szajGorbe} from './szaj.js';
import {units, soundOf, syllables, isVowel} from './nyelv.js';

// ---------- a száj, benne a mikrofonnal ----------
const POZ = {var: [14, 106, 96], hallgat: [30, 142, 60], jo: [36, 148, 54]};
let sz = 0;
export class Szajgomb {
  constructor(tap) {
    const id = 'g' + sz++; this.poz = 'var'; this.v = 0;
    this.el = h(`<div class="alj"><svg viewBox="0 0 360 220" preserveAspectRatio="none" aria-hidden="true"><path class="ajak"/><path class="nyilas"/><clipPath id="${id}"><path/></clipPath><g clip-path="url(#${id})"><path class="fog"/><ellipse class="nyelv" cx="180" cy="190" rx="112" ry="84"/><g class="ivek"><path d="M112 102a74 74 0 0 0 0 68M248 102a74 74 0 0 1 0 68"/><path d="M90 88a104 104 0 0 0-8 62M270 88a104 104 0 0 1 8 62"/></g></g></svg><button class="mik" aria-label="Mikrofon"><svg class="ik"><use href="#mic"/></svg></button></div>`);
    const p = $$(this.el, 'svg > path'); this.p = [p[0], p[1], $(this.el, 'clipPath path'), $(this.el, '.fog')]; this.iv = $$(this.el, '.ivek path');
    this.q = POZ.var.slice(); let kell = false;
    const rajz = () => { if (!kell) { kell = true; queueMicrotask(() => { kell = false; this.rajzol(); }); } };
    this.r = this.q.map((x, i) => new Spring(x, v => { this.q[i] = v; rajz(); }, {response: .32, damping: .78, eps: .2}));
    $(this.el, '.mik').onclick = () => { H.buzz('erint'); tap(); }; this.rajzol(); this.ero(0);
  }
  rajzol() {
    const [U, L, cy] = this.q, u = U + this.v * 10, be = szajGorbe(180, cy, 152, u, L, .05, .35), fog = Math.max(0, Math.min(26, (u - 14) * 1.15));
    this.p[0].setAttribute('d', szajGorbe(180, cy, 168, u + 18, L + 18, .09, .35)); this.p[1].setAttribute('d', be); this.p[2].setAttribute('d', be);
    this.p[3].setAttribute('d', fog > 1 ? `M28 ${cy - u - 4}H332V${cy - u + fog * .55}Q180 ${cy - u + fog * 1.5} 28 ${cy - u + fog * .55}z` : '');
  }
  // var, hallgat, jo, nincs, szol (az app beszél), gondol (a segítő a választ keresi)
  allapot(a) {
    if (this.zar) { this.ker = a; return; } if (this.a === a) return; this.a = a; const m = $(this.el, '.mik'), poz = POZ[a] || POZ.var;
    m.classList.toggle('jo', a === 'jo'); m.classList.toggle('nincs', a === 'nincs'); m.classList.toggle('szol', a === 'szol' || a === 'gondol'); m.classList.toggle('gondol', a === 'gondol'); m.classList.toggle('hall', a === 'hallgat'); $(m, 'use').setAttribute('href', a === 'jo' ? '#pipa' : a === 'szol' ? '#hang' : a === 'gondol' ? '#gondolkodik' : a === 'nincs' ? '#mic-ki' : '#mic'); m.setAttribute('aria-pressed', a === 'hallgat');
    const lassu = POZ.var === poz; if (a !== 'hallgat') this.ero(0);
    this.r.forEach((r, i) => r.to(poz[i], lassu ? {response: .38, damping: 1} : {response: .32, damping: .78}));
  }
  // tágra nyitva vár, amíg a kezdőlap szája leér; utána beáll a kért állapotba
  nyitva() { this.zar = true; this.ker = this.a || 'var'; this.a = null; this.r.forEach((r, i) => { r.to(POZ.jo[i]); r.set(POZ.jo[i]); }); }
  enged() { this.zar = false; this.allapot(this.ker); }
  ero(v) { this.v = v > this.v ? this.v + (v - this.v) * .7 : this.v + (v - this.v) * .3; this.iv?.forEach((p, i) => { p.style.opacity = Math.max(0, Math.min(1, i ? (this.v - .35) * 1.6 : this.v * 1.4)); }); this.rajzol(); }
}

// ---------- a szó és a szájsor ----------
export const hangjai = t => units(t.toLowerCase().replace(/[^\p{L}]/gu, '')).map(soundOf);
export const szajsor = (t, w) => { const u = hangjai(t); w ||= u.length > 9 ? 0 : u.length > 7 ? 34 : 42; return w ? `<div class="csik" style="--koz:${w < 40 ? 3 : 6}px">${u.map(x => szajSvg(x, w)).join('')}</div>` : ''; };
const illeszt = el => { for (const m of [72, 60, 50, 42, 36]) { el.style.setProperty('--m', (innerHeight < 681 ? Math.round(m * .81) : m) + 'px'); if (el.scrollWidth <= el.parentElement.clientWidth) break; } };
const mondatMeret = n => (n < 18 ? 46 : n < 32 ? 38 : n < 48 ? 32 : 27) * (innerHeight < 681 ? .86 : 1);

// Egy elem kimondatása a host elemben. on.kesz(eredmény) a végén; vissza: {skip, stop, pause, resume}.
export function mondo(host, item, {first = false, kesz, harmadik = () => { }, dicser = null} = {}) {
  const hang = item.track === 'hang', cel = item.say || item.t, mondat = item.t.includes(' ') || !!item.elo, van = felvett.has(item.id);
  const masik = mondat ? `<button class="pir igy" data-a="lassan">${ik('teknos')}Lassan</button>` : `<button class="pir igy" data-a="igy">${ik('igy')}Így mondd</button>`;
  const nagy = !hang && !mondat && !kep(item) && !van, el = h(`<div class="mondo">
    <div class="szo${mondat ? ' mondat' : ''}"></div>${mondat || nagy ? '' : szajsor(hang ? cel : item.t)}
    <button class="kepe rug" data-a="hallgasd" aria-label="Hallgasd meg">${van ? '<video muted playsinline></video>' : hang ? kep({e: item.e, t: item.cap}) : nagy ? `<div class="tagok">${syllables(item.t).map(x => `<span>${szajSvg(hangjai(x).find(isVowel) || hangjai(x)[0], 84)}${esc(x)}</span>`).join('')}</div>` : kep(item)}</button>
    <div class="seg"><button class="pir" data-a="hallgasd">${ik('hang')}Hallgasd</button>${masik}</div>
    <div class="uz" aria-live="polite"></div></div>`);
  const szo = $(el, '.szo'), uz = $(el, '.uz'), csik = $(el, '.csik'), igy = $(el, '.igy'), seg = $(el, '.seg');
  let mod = 'ki', szol = false, sorT = 0, vege = false, m3 = null, dont = false, rejt = !!item.elo, ki = false;   // ki: már felkínálta a kihagyást
  const gomb = new Szajgomb(() => { if (vege) return; if (mod === 'tiltva' && H.native && window.Nativ.beallitasok) return window.Nativ.beallitasok(); if (szol) { H.hush(); p.pause(); } visszaSeg(); p.mic(); }); el.append(gomb.el);
  const ir = t => { uz.textContent = t; };
  const rajzSzo = syl => {
    if (item.elo) { szo.innerHTML = item.valasz ? `<span><small>${esc(item.elo)}</small><br>${rejt ? '…' : esc(item.t)}</span>` : `<span>${esc(item.elo)} ${rejt ? '…' : `<b>${esc(item.t)}</b>`}</span>`; szo.style.setProperty('--m', mondatMeret((item.elo + item.t).length) + 'px'); return; }
    if (hang) { szo.textContent = `${cap(item.t)} ${item.t}`; return; }
    if (syl === undefined || mondat) szo.textContent = item.t; else szo.innerHTML = '<span>' + syllables(item.t).map((s, i) => `<i class="${i === syl ? 'e' : ''}">${esc(s)}</i>`).join('<span class="p">·</span>') + '</span>';
    szo.classList.toggle('lassu', syl !== undefined && syl >= 0 && !mondat); if (mondat) szo.style.setProperty('--m', mondatMeret(item.t.length) + 'px');
  };
  // a szájsor és a videó együtt megy a mintával (becsült idővel, nem mérés)
  const sor = (lassu, syl) => {
    clearInterval(sorT); csik?.classList.remove('megy'); $$(el, '.csik .sz').forEach(x => x.classList.remove('e')); if (syl === null) return;
    const v = $(el, 'video'); if (v?.src) { v.currentTime = 0; v.playbackRate = lassu ? .7 : 1; v.play().catch(() => { }); }
    const m = $$(el, '.csik .sz'); if (!m.length) return; const c = $(el, '.csik'); c.classList.add('megy');
    if (syl >= 0) { const s = syllables(item.t), n0 = s.slice(0, syl).reduce((a, x) => a + hangjai(x).length, 0); m.forEach((x, i) => x.classList.toggle('e', i >= n0 && i < n0 + hangjai(s[syl]).length)); return; }
    let i = 0; const lep = () => { m.forEach((x, j) => x.classList.toggle('e', j === i)); if (i++ >= m.length) { clearInterval(sorT); c.classList.remove('megy'); } }; lep(); sorT = setInterval(lep, (lassu ? 210 : 120) + 200 / m.length);
  };
  const le3d = () => { m3?.destroy(); m3 = null; $(el, '.har')?.remove(); $$(el, '.kepe > :not(.har)').forEach(x => { x.style.opacity = ''; }); };
  const fel3d = () => { if (hang || mondat || !window.Szaj3D || m3) return; const d = h('<div class="har"></div>'); $(el, '.kepe').append(d); $$(el, '.kepe > :not(.har)').forEach(x => { x.style.opacity = 0; }); m3 = window.Szaj3D.mount(d, hangjai(item.t)[0], {autoplay: false, view: 'oldal'}); };
  const visszaSeg = () => { if (!dont) return; dont = false; el.classList.remove('valaszt'); seg.innerHTML = `<button class="pir" data-a="hallgasd">${ik('hang')}Hallgasd</button>${masik}`; };
  // nincs mikrofonengedély: legyen kiút
  const kikapcsolt = () => { dont = true; seg.innerHTML = `${window.Nativ?.beallitasok ? '<button class="pir" data-a="bekapcs">Bekapcsolom</button>' : ''}<button class="pir" data-a="tovabb">Tovább${ik('jobbra')}</button>`; };
  const UZ = {var: 'Figyelj!', figyel: 'Most te mondd!', beszel: 'Hallgatlak', pihen: 'Nyomd meg, ha kész vagy!', ki: 'Nyomd meg, és mondd!', tiltva: 'A mikrofon ki van kapcsolva.', nincs: 'Vedd fel, és hallgasd vissza!', net: 'Nincs net. Vedd fel, és hallgasd vissza!', felvesz: 'Most te mondd!', halk: 'Nem hallottam. Mondd hangosabban!', visszajatszas: 'Ezt te mondtad.'};
  const on = (e, d) => {
    if (e === 'mik') { if (vege) return; mod = d; gomb.allapot(['figyel', 'beszel', 'felvesz'].includes(d) ? 'hallgat' : d === 'tiltva' ? 'nincs' : szol || d === 'visszajatszas' || d === 'var' ? 'szol' : 'var'); if (d === 'tiltva') kikapcsolt(); if (!(hiba && (d === 'var' || d === 'figyel' && ki))) ir(d === 'var' && !szol ? 'Várj egy kicsit!' : UZ[d] || ''); if (['beszel', 'felvesz', 'ki'].includes(d)) { hiba = ''; } if (d === 'nincs' || d === 'net') gomb.allapot('var'); }
    else if (e === 'minta') {
      szol = !!d; $(seg, '[data-a=hallgasd]')?.classList.toggle('szol', szol); if (vege) return; if (d) { gomb.allapot('szol'); if (!hiba) ir('Figyelj!'); } rajzSzo(d && (d.slow || d.syl >= 0) && d.syl >= 0 ? d.syl : undefined); sor(d?.slow, d ? d.syl : null);
      if (d && m3 && d.syl <= 0) window.Szaj3D.playWord(item.t, {el: $(el, '.har'), slow: true});
      if (!d && m3) setTimeout(le3d, 900);
    }
    else if (e === 'ero') gomb.ero(d);
    else if (e === 'majdnem') { igy?.classList.add('ajanl'); }
    else if (e === 'segit') {
      if (rejt && d >= 2) { rejt = false; rajzSzo(); }
      ki = d === 5; hiba = [, 'Így kezdődik:', 'Lassan, részekben:', 'Nézd a szájat, mondjuk együtt!', 'Hallgasd meg kétszer!', 'Ezt most ki is hagyhatod.'][d]; ir(hiba);
      $(el, '.igy')?.classList.add('ajanl'); if (d === 3) fel3d(); if (d >= 3) harmadik();
    }
    else if (e === 'dontes') { dont = true; el.classList.add('valaszt'); seg.innerHTML = `<button class="pir" data-a="tovabb">${ik('pipa')}Igen</button><button class="pir" data-a="meg">${ik('mic')}Még egyszer</button>`; ir('Jól sikerült?'); }   // a kérdés a gombok fölé kerül, a mikrofon eltűnik: egy döntés egyszerre
    else if (e === 'kesz') {
      vege = true; clearInterval(sorT); szol = false; rejt = false; hiba = ''; rajzSzo(); sor(false, null); le3d();
      if (d.skipped) { gomb.allapot('var'); ir(''); return kesz?.(d); }
      gomb.allapot('jo'); ir(d.judged ? (item.t.length < 14 ? `Ez az! ${cap(item.t)}${/[.!?]$/.test(item.t) ? '' : '.'}` : 'Ez az!') : 'Jó. Menjünk tovább!'); el.classList.add('jo');
      const t = Date.now(); Promise.resolve(dicser?.(d)).then(() => setTimeout(() => kesz?.(d), Math.max(250, 1400 - (Date.now() - t))));
    }
  };
  let hiba = '';
  const p = new Proba(item, {speak: (t, o) => H.speak(t, o), listen: o => H.listen(o), stopListening: H.stopListening, recordOnce: H.recordOnce, playBlob: H.playBlob, canHear: H.canHear, buzz: H.buzz, hush: H.hush}, on, {first, near: near()});
  gombok(el, {
    hallgasd: () => { if (vege) return; hiba = ''; visszaSeg(); if (rejt) { p.pause(); szol = true; gomb.allapot('szol'); H.speak(item.elo).then(k => { szol = false; if (k && !vege) p.listen(); }); return; } p.sample(); },
    lassan: () => { if (vege) return; hiba = ''; visszaSeg(); if (rejt) { rejt = false; rajzSzo(); } p.sample(true); },
    igy: () => { if (vege) return; p.pause(); nyit('hang', hang ? {kulcs: item.t} : {szo: item}); },
    bekapcs: () => window.Nativ.beallitasok(), meg: () => { visszaSeg(); p.mic(); }, tovabb: () => p.accept(),
  });
  host.replaceChildren(el); rajzSzo(); if (!mondat && !hang) illeszt(szo);
  if (van) idb('readonly', s => s.get(item.id)).then(b => { const v = $(el, 'video'); if (b && v) v.src = URL.createObjectURL(b); }).catch(() => { });
  (async () => { if (item.elo) { szol = true; gomb.allapot('szol'); ir('Figyelj!'); const ok = await H.speak(item.elo); szol = false; if (!ok || vege) return; } p.start(); })();
  return {el, gomb, item, skip: () => p.skip(), stop() { vege = true; clearInterval(sorT); le3d(); p.stop(); const v = $(el, 'video'); if (v?.src) URL.revokeObjectURL(v.src); },
    pause: () => p.pause(), resume: r => { if (!vege) r === 'mondd' ? p.mic() : p.judge ? p.sample() : p.on('mik', 'ki'); }};
}
