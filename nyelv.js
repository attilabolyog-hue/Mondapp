// Magyar nyelvi segédek: hangokra és szótagokra bontás, felismerés-egyeztetés. Önellenőrzés: node nyelv.test.mjs
const DI = ['dzs', 'cs', 'dz', 'gy', 'ly', 'ny', 'sz', 'ty', 'zs'];
const LONG = {ccs: 'cs', ddzs: 'dzs', ddz: 'dz', ggy: 'gy', lly: 'ly', nny: 'ny', ssz: 'sz', tty: 'ty', zzs: 'zs'};
const VOWELS = 'aáeéiíoóöőuúüű';
export const isVowel = u => u.length === 1 && VOWELS.includes(u.toLowerCase());

// Betűkre (hangjelölő egységekre) bont; az egységek összefűzve mindig az eredeti szót adják.
// "ssz", "ggy"... egy hosszú egység. "zs" nem egy hang az igazság, község, házszám típusú szavakban.
export function units(w) {
  const lw = w.toLowerCase(), out = [];
  for (let i = 0; i < w.length;) {
    const two = lw.startsWith('zs', i) && (/^zs[áé]g/.test(lw.slice(i)) || lw.startsWith('zsz', i));
    const long = Object.keys(LONG).find(d => lw.startsWith(d, i));
    const n = two ? 1 : (long || DI.find(d => lw.startsWith(d, i)) || ' ').length;
    out.push(w.substr(i, n)); i += n;
  }
  return out;
}
// A hang kulcsa az egységhez: "Ssz" → "sz", "tt" kétszer "t" marad.
export const soundOf = u => LONG[u.toLowerCase()] || u.toLowerCase();

// Szótagok: minden szótagban egy magánhangzó; két magánhangzó közt az utolsó mássalhangzó megy át.
export function syllables(word) {
  return word.split(/(\s+)/).filter(p => p.trim()).flatMap(p => {
    const us = [];
    for (const u of units(p)) { const s = LONG[u.toLowerCase()]; if (s) us.push(u[0] === u[0].toUpperCase() ? s[0].toUpperCase() + s.slice(1) : s, s); else us.push(u); }
    const v = us.map((u, i) => isVowel(u) ? i : -1).filter(i => i >= 0);
    if (/^(au|eu)/i.test(p) && v[1] === 1) v.splice(0, 1);   // au-tó, eu-ró
    const cuts = [];
    for (let k = 1; k < v.length; k++) cuts.push(v[k] - v[k - 1] > 1 ? v[k] - 1 : v[k]);
    const out = []; let a = 0;
    // ami nem vált szét szótaghatáron, az marad hosszú: "meggy", nem "megygy"
    for (const c of [...cuts, us.length]) { out.push(us.slice(a, c).join('').replace(/(cs|dzs|dz|gy|ly|ny|sz|ty|zs)\1/gi, (m, d) => m[0] + d.toLowerCase())); a = c; }
    return out;
  });
}

// Becsült nehézség 1–4: szótagszám és mássalhangzó-torlódás.
export function difficulty(text) {
  const us = units(text.replace(/[^\p{L} ]/gu, '')), n = us.filter(isVowel).length;
  let cl = 0; for (let i = 1; i < us.length; i++) if (us[i] !== ' ' && us[i - 1] !== ' ' && !isVowel(us[i]) && !isVowel(us[i - 1]) && us[i] !== us[i - 1]) cl++;
  const p = (n - 1) + cl;
  return p <= 0 ? 1 : p === 1 ? (us.length <= 4 ? 1 : 2) : p === 2 ? 2 : p === 3 ? 3 : 4;
}

// ---- számok: a felismerő számjegyet is írhat ("3" = három) ----
const E = ['nulla', 'egy', 'kettő', 'három', 'négy', 'öt', 'hat', 'hét', 'nyolc', 'kilenc'];
const T = ['', 'tizen', 'huszon', 'harminc', 'negyven', 'ötven', 'hatvan', 'hetven', 'nyolcvan', 'kilencven'];
export function numWord(n) {
  if (n < 10) return E[n];
  if (n === 10) return 'tíz'; if (n === 20) return 'húsz';
  if (n < 100) return T[n / 10 | 0] + (n % 10 ? E[n % 10] : '');
  if (n < 1000) return (n < 200 ? '' : E[n / 100 | 0]) + 'száz' + (n % 100 ? numWord(n % 100) : '');
  if (n < 1e4) return (n < 2000 ? '' : E[n / 1000 | 0] + '') + 'ezer' + (n % 1000 ? numWord(n % 1000) : '');
  return String(n);
}

// Egységes alak: kisbetű, írásjel nélkül, számjegy helyett szó, ly = j (kiejtésben azonos).
export const norm = s => String(s).toLowerCase().replace(/\d+/g, d => ` ${numWord(+d)} `).replace(/[^a-záéíóöőúüű]+/g, ' ').trim().replace(/lly/g, 'jj').replace(/ly/g, 'j');
const FILL = new Set(['a', 'az', 'egy', 'és', 'is', 'meg', 'hát', 'ő', 'öö', 'na']);

// Elhangzott-e a cél? Szó: egész szóként szerepel. 4+ szavas mondat: a névelő kimaradhat, 5+ tartalmas szónál egy hiányozhat.
export function said(target, heard) {
  const t = norm(target), h = ` ${norm(heard)} `;
  if (!t) return false;
  if (h.includes(` ${t} `)) return true;
  const tw = t.split(' ');
  if (tw.length < 4) return tw.length > 1 && h.replace(/ /g, '') === tw.join('');   // "jóreggelt"
  const need = tw.filter(w => !FILL.has(w)), hw = h.trim().split(' ');
  let got = 0, from = 0; for (const w of need) { const j = hw.indexOf(w, from); if (j >= 0) { got++; from = j + 1; } }
  return got >= need.length - (need.length >= 5 ? 1 : 0);
}

// A szó hány százalékánál ér véget az első szótag (a rögzített hangból ennyit játszunk le súgásnak).
export function firstPart(t) {
  const w = u => u.reduce((a, x) => a + (/[áéíóőúű]/.test(x) ? 1.7 : isVowel(x) ? 1.15 : .8), 0), s = syllables(t);
  return s.length < 2 ? .6 : w(units(s[0])) / w(units(s.join('')));
}

// A célhoz legközelebbi hallott rész, és hogy a cél mely hangjai csúsztak el.
// Visszaad: {sim: 0..1, heard, bad: [egység-indexek a célban]}
export function closeness(target, heard) {
  const clean = target.replace(/[^\p{L} ]/gu, ''), tu = units(clean).map(x => soundOf(x) === 'ly' ? 'j' : soundOf(x));
  const words = norm(heard).split(' ').filter(Boolean), k = clean.trim().split(/\s+/).length;
  let best = {sim: 0, heard: '', bad: []};
  for (let i = 0; i + 1 <= words.length; i++) {
    const seg = words.slice(i, i + k).join(' '), hu = units(seg).map(soundOf);
    const m = tu.length, n = hu.length, d = Array.from({length: m + 1}, (_, a) => Array.from({length: n + 1}, (_, b) => a ? b ? 0 : a : b));
    for (let a = 1; a <= m; a++) for (let b = 1; b <= n; b++) d[a][b] = Math.min(d[a - 1][b] + 1, d[a][b - 1] + 1, d[a - 1][b - 1] + (tu[a - 1] === hu[b - 1] ? 0 : 1));
    const sim = 1 - d[m][n] / Math.max(m, n);
    if (sim <= best.sim) continue;
    const bad = []; let a = m, b = n;
    while (a > 0) {
      if (b > 0 && d[a][b] === d[a - 1][b - 1] + (tu[a - 1] === hu[b - 1] ? 0 : 1)) { if (tu[a - 1] !== hu[b - 1]) bad.unshift(a - 1); a--; b--; }
      else if (d[a][b] === d[a - 1][b] + 1) { bad.unshift(a - 1); a--; } else b--;
    }
    best = {sim, heard: seg, bad};
  }
  return best;
}

// Amit egy betűnél hallani kell: magánhangzó önmagában, mássalhangzó „a”-val (k → ka). A betű nevét (ká) nem mondjuk, az félrevezet.
export const sample = l => { const s = l.toLowerCase(); return isVowel(s) ? s : {y: 'i', q: 'kva', w: 'va', x: 'iksz', ly: 'ja'}[s] || s + 'a'; };
