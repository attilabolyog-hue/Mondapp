// Haladás és adaptív szint. Tiszta logika, a mentés helye kívülről jön. Önellenőrzés: node motor.test.mjs
import {units, soundOf} from './nyelv.js';

export const TRACKS = ['hang', 'szotag', 'szo', 'kifejezes', 'mondat'];   // könnyűtől a nehézig
export const GOAL = 10;                       // napi cél: ennyi kimondott feladat
export const KNOWN = 3;                       // ettől a rekesztől "megy" egy elem
const GAP = [0, 1, 2, 4, 8, 16, 32];          // rekeszenként ennyi nap múlva jön vissza (bővülő ismétlés)
const UP = {n: 8, avg: .8}, DOWN = {n: 5, avg: .35};   // szintlépés: az utolsó n eredmény átlaga
const HARD = ['k', 't', 'l'];                 // induló nehéz hangok, amíg nincs saját adat

export const dayNo = (t = Date.now()) => { const d = new Date(t); return Math.floor((t - d.getTimezoneOffset() * 6e4) / 864e5); };

// A régi app mentése ({ok:{id:db}, day, n, streak, last}) is folytatható.
export function load(raw) {
  let s = {}; try { s = JSON.parse(raw) || {}; } catch { }
  if (s.v === 2) return s;
  const it = {}, d = dayNo();
  for (const [id, n] of Object.entries(s.ok || {})) it[id] = {b: Math.min(n, 3), due: d};
  const last = s.last ? dayNo(Date.parse(s.last + 'T12:00')) : 0;
  return {v: 2, it, lv: {}, run: {}, snd: {}, days: last ? {[last]: 10} : {}, streak: s.streak || 0, last, set: {}};
}

// Mai állás és sorozat. Egy kihagyott nap még nem töri meg a sorozatot (betegség, vizsgálat), kettő igen.
export const doneToday = (s, d = dayNo()) => s.days[d] || 0;
export const streak = (s, d = dayNo()) => d - s.last <= 2 ? s.streak : 0;

// Egy feladat pontja: elsőre, segítség nélkül 1; próbálkozás és súgás csökkenti; kihagyás 0.
export const score = ({skipped, tries = 1, cue = 0}) => skipped ? 0 : Math.max(.2, 1 - .15 * (tries - 1) - .2 * cue);

export function record(s, item, result, d = dayNo()) {
  const p = score(result), x = s.it[item.id] ??= {b: 0, due: d};
  x.b = p >= .8 ? Math.min(x.b + 1, GAP.length - 1) : p >= .5 ? Math.max(x.b, 1) : 0;
  x.due = d + (x.b ? GAP[x.b] : 1); x.n = (x.n || 0) + 1;
  if (!result.skipped) {
    if (s.last !== d) { s.streak = streak(s, d) + 1; s.last = d; }
    s.days[d] = (s.days[d] || 0) + 1;
  }
  let move = 0;
  if (item.track) {
    const r = s.run[item.track] ??= []; r.push(p); if (r.length > UP.n) r.shift();
    const avg = n => r.slice(-n).reduce((a, b) => a + b, 0) / n, lv = s.lv[item.track] || 1;
    if (r.length >= UP.n && avg(UP.n) >= UP.avg && lv < 4) move = 1;
    else if (r.length >= DOWN.n && avg(DOWN.n) <= DOWN.avg && lv > 1) move = -1;
    if (move) { s.lv[item.track] = lv + move; r.length = 0; }
  }
  return {score: p, move};
}

// Hangonkénti tapasztalat: a felismerő szerint mely hang csúszott el. Ebből lesz "a mai hang" és a súlyozás.
export function hearSounds(s, text, bad) {
  units(text.replace(/[^\p{L}]/gu, '')).forEach((u, i) => { const x = s.snd[soundOf(u)] ??= {n: 0, bad: 0}; x.n++; if (bad.includes(i)) x.bad++; });
}
export function hardSounds(s, k = 3) {
  const own = Object.entries(s.snd).filter(([, x]) => x.n >= 5 && x.bad / x.n >= .25).sort((a, b) => b[1].bad / b[1].n - a[1].bad / a[1].n).map(e => e[0]);
  return [...new Set([...own, ...HARD])].slice(0, k);
}

const shuffle = (a, rnd) => a.map(x => [rnd(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);

// n elem egy sávból: előbb az esedékes ismétlés, aztán új a mostani szinten; a nehéz hangos szavak előnyben.
export function choose(s, items, n, {d = dayNo(), rnd = Math.random, level} = {}) {
  const hard = hardSounds(s), lv = level || s.lv[items[0]?.track] || 1;
  const weight = i => units(i.t).some(u => hard.includes(soundOf(u))) ? 1 : 0;
  const due = shuffle(items.filter(i => s.it[i.id]?.n && s.it[i.id].due <= d && i.level <= lv + 1), rnd).sort((a, b) => s.it[a.id].b - s.it[b.id].b);
  const fresh = shuffle(items.filter(i => !s.it[i.id]?.n), rnd).sort((a, b) => Math.abs(a.level - lv) - Math.abs(b.level - lv) || weight(b) - weight(a));
  const rest = shuffle(items.filter(i => s.it[i.id]?.n && s.it[i.id].due > d), rnd).sort((a, b) => s.it[a.id].due - s.it[b.id].due);
  const half = Math.ceil(n / 2), out = due.slice(0, half);
  for (const list of [fresh, due.slice(half), rest]) for (const x of list) { if (out.length >= n) break; if (!out.includes(x)) out.push(x); }
  return out;
}

// A napi gyakorlás: könnyű kezdés, közepén a nehezebb, a végén biztos siker.
export function daily(s, pool, {d = dayNo(), rnd = Math.random} = {}) {
  const by = t => pool.filter(i => i.track === t), lv = s.lv.szo || 1, hard = hardSounds(s, 1)[0];
  const hang = by('hang').find(i => i.t === hard) || by('hang')[0];
  const mix = lv === 1 ? {szotag: 2, szo: 6, kifejezes: 1} : lv === 2 ? {szotag: 1, szo: 6, kifejezes: 2} : {szo: 5, kifejezes: 2, mondat: 2};
  const mid = Object.entries(mix).flatMap(([t, n]) => choose(s, by(t), n, {d, rnd}));
  const easy = mid.filter(i => i.track === 'szo').sort((a, b) => (s.it[b.id]?.b || 0) - (s.it[a.id]?.b || 0) || a.level - b.level)[0];
  return [hang, ...mid.filter(i => i !== easy), easy].filter(Boolean);
}
export const known = (s, i) => (s.it[i.id]?.b || 0) >= KNOWN;
