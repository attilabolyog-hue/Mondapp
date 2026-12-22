// Közös alap: mentés, tananyag, képek, képernyők egymásra nyitása, lapozás.
import * as H from './hang.js';
import {load, record, hearSounds, streak, doneToday} from './motor.js';
import {difficulty, sample, norm} from './nyelv.js';
import {Spring, calm, project, rubber} from './rugo.js';
import {szajSvg} from './szaj.js';
export {szajSvg};

// ---------- mentés ----------
export const S = load(localStorage.mondapp);
export const save = () => { try { localStorage.mondapp = JSON.stringify(S); } catch { } };
export const opt = (k, d) => S.set[k] ?? d;
export const setOpt = (k, v) => { S.set[k] = v; save(); };
export const goal = () => opt('cel', 10);
export const near = () => opt('elnezo', false) ? .6 : 0;
// Egy feladat eredményének mentése. Visszaadja a szintváltást: 1, -1 vagy 0.
export function jegyez(item, r) {
  if (r.judged) hearSounds(S, item.t, r.bad || []);
  const m = record(S, item, r); if (r.close) S.close = (S.close || 0) + 1; save(); return m;
}

// ---------- apró segédek ----------
export const h = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
export const $ = (el, q) => el.querySelector(q), $$ = (el, q) => [...el.querySelectorAll(q)];
export const ik = (n, c = '') => `<svg class="ik ${c}"${n === 'teknos' ? ' style="width:37px"' : ''}><use href="#${n}"/></svg>`;
export const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
export const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
export const egyet = a => a[Math.random() * a.length | 0];
export const var_ = ms => new Promise(r => setTimeout(r, ms));
export const cap = s => s[0].toUpperCase() + s.slice(1);
// A gombnyomásokat egy helyen figyeli: data-a="név" → tennivaló[név](elem)
export const gombok = (el, fns) => { el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && el.contains(b) && !b.disabled) fns[b.dataset.a]?.(b, e); }); return el; };

// ---------- tananyag ----------
const G = GROUPS.flatMap(g => g.cats), T = TARTALOM;
export const BETUK = G.find(c => c.kind === 'letter').items.map(i => ({id: i.id, t: i.t, say: sample(i.t), e: i.e, cap: i.cap, track: 'hang', level: 1}));
const words = new Map();                      // témák név szerint összevonva
const put = (name, icon, items) => { const t = words.get(name) || {name, icon, items: []}; t.items.push(...items); words.set(name, t); };
put('Szótagok', '🗣️', G.filter(c => c.kind === 'syll').flatMap(c => c.items).map(i => ({...i, track: 'szotag', level: difficulty(i.t)})));
for (const c of G.filter(c => c.kind === 'word' && c.name !== 'Rövid mondatok')) put(c.name.replace(', emberek', ''), c.icon, c.items.map(i => ({...i, track: 'szo', level: difficulty(i.t)})));
for (const c of T.words) put(c.name === 'Emberek' ? 'Család' : c.name.replace('Idő, hónapok', 'Idő, ünnepek'), c.icon, c.items);
const RENDJE = ['Fontos szavak', 'Család', 'Étel', 'Ital', 'Test', 'Otthon', 'Szótagok', 'Hasznos szavak'];
export const SZOTEMAK = [...words.values()].sort((a, b) => ((RENDJE.indexOf(a.name) + 99) % 99 + 1 || 99) - ((RENDJE.indexOf(b.name) + 99) % 99 + 1 || 99));
const rovid = G.find(c => c.name === 'Rövid mondatok');
export const IGEK = T.verbs.flatMap(v => v.items.map(i => ({...i, e: v.e})));
export const SZOLAS = [...T.auto.proverbs, ...T.auto.songs].map(p => ({id: p.id, t: p.end, elo: p.start, accept: [...p.accept, p.say], egesz: p.say, e: '', level: p.level, track: 'szolas'}));
const VALASZ = T.auto.replies.map(r => ({id: r.id, t: r.model, elo: r.say, accept: r.accept, valasz: true, e: '', level: r.level, track: 'valasz'}));
export const MONDATTEMAK = [
  ...T.phrases.map(p => ({name: p.name === 'Otthon' ? 'Otthon' : p.name, icon: p.icon, items: p.items})),
  {name: rovid?.name || 'Rövid mondatok', icon: '📝', items: (rovid?.items || []).map(i => ({...i, track: 'kifejezes', level: difficulty(i.t)}))},
  {name: 'Ki mit csinál?', icon: '🏃', items: IGEK},
  {name: 'Sorban', icon: '🔢', sorok: T.auto.series, items: []},
  {name: 'Közmondások, dalok', icon: '🎵', items: SZOLAS},
  {name: 'Mit felelsz?', icon: '💬', items: VALASZ},
];
export const POOL = [...BETUK, ...SZOTEMAK.flatMap(t => t.items), ...MONDATTEMAK.flatMap(t => t.items)].filter(i => !i.elo);
const byText = new Map(POOL.filter(i => i.track !== 'hang').map(i => [norm(i.t), i]));
export const keres = t => byText.get(norm(t));
export const szoElem = t => keres(t) || {id: 'x:' + t, t, e: '', level: difficulty(t)};
export const SOROK = T.auto.series;

// ---------- képek ----------
const K = window.KEPEK || {e: {}, w: {}};
export const kepFajl = i => (i.t && K.w[i.t]) || K.e[i.e] || (i.t && K.e[keres(i.t)?.e]) || null;
export const kep = i => { if (/^\d+$/.test(i.e || '')) return `<b class="szam">${i.e}</b>`; const f = kepFajl(i); return f ? `<img class="kp${f[0] === 'a' ? ' rajz' : ''}" src="img/${f}.webp" alt="" draggable="false">` : ''; };
export const emoji = e => kep({e});

// ---------- hang ----------
export {H};
// Szöveg {hely}ekkel: a részek külön felvételek. pl. mondja('Így mondjuk: {szo}.', {szo: 'kenyér'})
export async function mondja(tpl, v = {}) {
  for (const p of tpl.split(/(\{\w+\})/)) {
    const m = p.match(/^\{(\w+)\}$/), s = m ? v[m[1]] : p; if (!s || !/[\p{L}\d]/u.test(s)) continue;
    if (m?.[1] === 'szotagok') { if (!await H.speak(v.szo || s, {rate: .7})) return false; continue; }
    const db = H.recorded(s) ? [s] : s.match(/[^.!?]+[.!?]*/g).filter(x => /\p{L}/u.test(x));   // ha egyben nincs felvétel, de mondatonként van
    for (const x of db.every(H.recorded) ? db : [s]) if (!await H.speak(x.trim())) return false;
  }
  return true;
}
export const SEG = T.assistant;

// Családi felvételek (a régi app adatbázisa, ugyanaz a név és szerkezet).
const db = new Promise((res, rej) => { const r = indexedDB.open('mondapp', 1); r.onupgradeneeded = () => r.result.createObjectStore('vid'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export const idb = (mode, fn) => db.then(d => new Promise((res, rej) => { const q = fn(d.transaction('vid', mode).objectStore('vid')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
export const felvett = new Set();
idb('readonly', s => s.getAllKeys()).then(k => k.forEach(x => felvett.add(x))).catch(() => { });
H.setFamily(async id => felvett.has(id) ? idb('readonly', s => s.get(id)) : null);

// ---------- képernyők ----------
// kepernyok[név](args) → {el, szin, szunet?, folytat?, ki?, be?}. A verem tetejét látjuk; visszalépéskor az alatta lévő él tovább.
export const kepernyok = {}, FULEK = ['ma', 'hangok', 'szavak', 'jatek'];
const SZIN = {ma: 'ma', hangok: 'hang', szavak: 'szo', jatek: 'jatek'};
const verem = []; let app, sav;
export const felso = () => verem.at(-1);
const mozdul = (el, x, be, ms = 280) => el.animate(calm() ? [{opacity: be ? 0 : 1}, {opacity: be ? 1 : 0}] : [{opacity: be ? 0 : 1, transform: `translateX(${be ? x : 0}px)`}, {opacity: be ? 1 : 0, transform: `translateX(${be ? 0 : x}px)`}], {duration: be ? ms : 140, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards'});
function mutat(k, x) {
  app.style.setProperty('--f', `var(--${k.inst.szin})`); sav.classList.toggle('el', verem.length > 1); app.classList.toggle('ful', verem.length === 1);
  k.inst.el.hidden = false; if (!k.inst.el.isConnected) app.insertBefore(k.inst.el, sav);
  if (x !== null) mozdul(k.inst.el, x, true); k.inst.be?.();
}
export function nyit(nev, args = {}, x = 28) {
  const r = felso(); r?.inst.szunet?.(); if (r) r.inst.el.hidden = true;
  const k = {nev, args, inst: kepernyok[nev](args)}; verem.push(k); if (!H.native) history.pushState(null, ''); mutat(k, x); return k.inst;
}
let sajat = 0;                                // ennyi böngésző-visszalépést mi magunk kértünk
function le(eredmeny) {
  const k = verem.pop(); k.inst.ki?.(); H.hush(); H.stopListening(); k.inst.el.remove();
  const r = felso(); if (r.inst.folytat) { mutat(r, -28); r.inst.folytat(eredmeny); } else { r.inst.ki?.(); r.inst.el.remove(); r.inst = kepernyok[r.nev](r.args); mutat(r, -28); }
}
// Igaz, ha az app kezelte; hamis a kezdőlapon (a natív app ilyenkor háttérbe megy).
export function vissza(eredmeny) {
  if (verem.length < 2) { if (felso().nev !== 'ma') { ful('ma'); return true; } return false; }
  if (!H.native) { sajat++; history.back(); } le(eredmeny); return true;
}
// A felső képernyőt cseréli (pl. gyakorlás → kész).
export function csere(nev, args = {}) { const k = verem.pop(); k.inst.ki?.(); k.inst.el.remove(); const n = {nev, args, inst: kepernyok[nev](args)}; verem.push(n); mutat(n, 28); }
export function ful(nev, x = 0) {
  while (verem.length) { const k = verem.pop(); k.inst.ki?.(); k.inst.el.remove(); }
  H.hush(); H.stopListening(); verem.push({nev, args: {}, inst: null}); felso().inst = kepernyok[nev]({});
  mutat(felso(), x); const i = FULEK.indexOf(nev); kapsz.to(i);
  $$(sav, 'button').forEach((b, j) => j === i ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}
let kapsz;
export function indul(el) {
  app = el; sav = $(el, '#also');
  const c = $(sav, '.kapszula'); kapsz = new Spring(0, x => { c.style.transform = `translateX(${x * 100}%)`; }, {eps: .002});
  gombok(sav, {ful: b => { H.buzz('erint'); if (felso()?.nev !== b.dataset.n) ful(b.dataset.n); }});
  window.vissza = () => vissza(); if (!H.native) addEventListener('popstate', () => { if (sajat) sajat--; else if (verem.length > 1) le(); });
  ful('ma', null);                            // induláskor nincs áttűnés: a tartalom az első kockán ott van
}
export const szinek = SZIN;

// ---------- lapozó: ujjal 1:1, elengedéskor a lendület dönt; nyíl és pötty is van ----------
export function lapozo(lapok, {nevek = lapok.map((_, i) => String(i + 1)), i = 0, valt = () => { }} = {}) {
  const el = h(`<div class="lapok rug"><div class="palya">${lapok.map(l => `<div>${l}</div>`).join('')}</div></div>`), p = $(el, '.palya');
  const bar = h(`<div class="sor lapoz"><button class="kor" data-a="b" aria-label="Előző oldal">${ik('balra')}</button><span class="p">${nevek.map(n => `<b>${n}</b>`).join('')}</span><button class="kor" data-a="j" aria-label="Következő oldal">${ik('jobbra')}</button></div>`);
  if (lapok.length < 2) bar.hidden = true;
  const W = () => el.clientWidth || 360, sp = new Spring(0, x => { p.style.transform = `translateX(${x}px)`; }, {response: .35});
  const jel = () => { $$(bar, 'b').forEach((b, k) => b.classList.toggle('be', k === i)); $(bar, '[data-a=b]').disabled = !i; $(bar, '[data-a=j]').disabled = i === lapok.length - 1; [...p.children].forEach((d, k) => { d.inert = k !== i; }); };
  const megy = (k, v) => { k = Math.max(0, Math.min(lapok.length - 1, k)); if (k !== i) { i = k; H.buzz('erint'); valt(i); } jel(); sp.to(-i * W(), v === undefined ? {damping: 1} : {v, damping: .82}); };
  gombok(bar, {b: () => megy(i - 1), j: () => megy(i + 1)});
  let d = null, huz = false;
  el.addEventListener('pointerdown', e => { d = {x: e.clientX, y: e.clientY, s: sp.x, h: [[e.timeStamp, e.clientX]]}; huz = false; });
  el.addEventListener('pointermove', e => {
    if (!d) return; const dx = e.clientX - d.x; d.h.push([e.timeStamp, e.clientX]); if (d.h.length > 6) d.h.shift();
    if (!huz) { if (Math.abs(dx) < 10 || Math.abs(e.clientY - d.y) > Math.abs(dx)) return; huz = true; el.setPointerCapture(e.pointerId); d.x = e.clientX; d.s = sp.x; return; }
    let x = d.s + e.clientX - d.x; const min = -(lapok.length - 1) * W(); if (x > 0) x = rubber(x, W()); if (x < min) x = min + rubber(x - min, W()); sp.set(x);
  });
  const fel = e => {
    if (!d) return; const o = d; d = null; if (!huz) return;
    const [t0, x0] = o.h[0], [t1, x1] = o.h.at(-1), v = t1 > t0 && e.timeStamp - t1 < 80 ? (x1 - x0) / (t1 - t0) * 1000 : 0, cel = Math.round(-(sp.x + project(v)) / W());
    megy(Math.max(i - 1, Math.min(i + 1, cel)), v);
  };
  el.addEventListener('pointerup', fel); el.addEventListener('pointercancel', fel);
  el.addEventListener('click', e => { if (huz) { e.stopPropagation(); e.preventDefault(); huz = false; } }, true);
  new ResizeObserver(() => { if (!d) sp.set(-i * W()); }).observe(el); jel();
  return {el, bar, megy, get i() { return i; }};
}
export const sorozat = () => streak(S), mai = () => doneToday(S);
