// Szájforma: a hang szája szemből, az app hangkepzes.js adataiból.
//   g: ajaknyílás, p: csücsörítés, s: széthúzás (mosoly), ld: alsó ajak a felső fog alatt, f: látszanak az összezárt fogak, n: nyelv fent
// A függőleges nyílás szándékosan túlzott (24 px-en is olvasható legyen); a sorrend és a jelleg az adaté.
export const SZAJ = (() => {
  const d = (g, p = 0, s = 0, x = {}) => ({g, p, s, ...x});
  const F = {f: 1};
  const t = {a: d(20, 2.5), á: d(27, 0, .25), e: d(18, 0, .6), é: d(10, 0, .9), i: d(7, 0, 1), o: d(13, 5.5), ö: d(10.5, 5.5), u: d(7.5, 7.5), ü: d(6.5, 7.5),
    p: d(0, .5), b: d(0, .5), m: d(0), f: d(4, 0, 0, {ld: 1}), v: d(4, 0, 0, {ld: 1}), t: d(8, 0, .2), l: d(15, 0, 0, {n: 1}), r: d(15, 0, 0, {n: 1}),
    sz: d(9, 0, 1, F), c: d(9, 0, 1, F), s: d(9, 6, 0, F), cs: d(9, 6, 0, F), j: d(5.5, 0, .8), ty: d(8), k: d(8), h: d(11)};
  const same = {í: 'i', ó: 'o', ő: 'ö', ú: 'u', ű: 'ü', d: 't', n: 't', z: 'sz', dz: 'c', zs: 's', dzs: 'cs', g: 'k', gy: 'ty', ny: 'ty', ly: 'j', y: 'i', w: 'v', q: 'k', x: 'k'};
  return h => t[h] || t[same[h]] || t.a;
})();
const n2 = v => Math.round(v * 100) / 100;
// zárt görbe: bal sarok, felső él (dip: a felső ajak közepének behúzása), jobb sarok, alsó él
export function szajGorbe(cx, cy, hw, U, L, dip, sarok) {
  const P = (a, b) => `${n2(cx + a)} ${n2(cy + b)}`, k = hw * (1 - .16 * sarok), ku = .5 * (1 - .55 * sarok), kl = .58 * (1 - .35 * sarok);
  return `M${P(-hw, 0)}C${P(-k, -U * ku)} ${P(-hw * .64, -U)} ${P(-hw * .3, -U)}C${P(-hw * .17, -U)} ${P(-hw * .1, -U * (1 - dip))} ${P(0, -U * (1 - dip))}`
    + `C${P(hw * .1, -U * (1 - dip))} ${P(hw * .17, -U)} ${P(hw * .3, -U)}C${P(hw * .64, -U)} ${P(k, -U * ku)} ${P(hw, 0)}`
    + `C${P(k, L * kl)} ${P(hw * .56, L)} ${P(0, L)}C${P(-hw * .56, L)} ${P(-k, L * kl)} ${P(-hw, 0)}Z`;
}
// {ajak, nyilas, fog, nyelv} útvonalak egy W széles dobozba; W a legszélesebb száj az ajkakkal együtt
export function szaj(x, W = 64, cx = W / 2, cy = W * .36) {
  const o = typeof x === 'string' ? SZAJ(x) : x, r = Math.min(1, o.p / 7.5), e = W / 72, zart = o.g <= .4;
  const hw = (24 + 5 * o.s - 11 * r) * e, op = zart ? 1.6 * e : (o.g / 27 * 36 * (1 + .75 * r)) * e;
  const U = op * (zart ? .5 : .38 + .1 * r), L = op - U, sarok = zart ? 1 : 1 - r;
  const tu = (6 + (zart ? 1.4 : 0) + 2.5 * r - 1.2 * o.s) * e, tl = (7.6 + (zart ? 2 : 0) + 2 * r - 1.2 * o.s) * e, to = (4.6 + 2.2 * r) * e;
  return {ajak: szajGorbe(cx, cy, hw + to, U + tu, L + tl, .2 * tu / (U + tu) * 1.5, .85 * sarok + .1),
    nyilas: szajGorbe(cx, cy, hw, U, L, zart ? -.6 : .06 * (1 - r), sarok), hw, U, L, cx, cy, e, o};
}
let szajId = 0;
export function szajSvg(h, w, cls = '') {
  const m = szaj(h, w), id = 'sz' + szajId++, {cx, cy, hw, U, L, o} = m, H = n2(w * .82);
  let belso = '';
  if (o.f) belso = `<rect x="${n2(cx - hw)}" y="${n2(cy - U)}" width="${n2(2 * hw)}" height="${n2(U + L)}" class="fog"/><path d="M${n2(cx - hw)} ${n2(cy + (L - U) / 2)}h${n2(2 * hw)}" class="res"/>`;
  else if (o.ld) belso = `<rect x="${n2(cx - hw * .7)}" y="${n2(cy - U)}" width="${n2(hw * 1.4)}" height="${n2(U + L)}" rx="${n2(U)}" class="fog"/>`;
  else if (o.n) { const x = hw * .42, a = cy - U * .5, b = cy + L * 1.1;   // felfelé álló nyelvhegy: alul széles, fent kerek hegy
    belso = `<path class="nyelv" d="M${n2(cx - x * 1.5)} ${n2(b)}C${n2(cx - x * 1.1)} ${n2(cy + L * .2)} ${n2(cx - x * .75)} ${n2(a)} ${n2(cx)} ${n2(a)}C${n2(cx + x * .75)} ${n2(a)} ${n2(cx + x * 1.1)} ${n2(cy + L * .2)} ${n2(cx + x * 1.5)} ${n2(b)}Z"/>`; }
  else if (o.g > 16) belso = `<ellipse cx="${n2(cx)}" cy="${n2(cy + L * 1.02)}" rx="${n2(hw * .62)}" ry="${n2(L * .5)}" class="nyelv"/>`;
  return `<svg class="sz ${cls}" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true"><path class="ajak" d="${m.ajak}"/><path class="nyilas" d="${m.nyilas}"/>${belso ? `<clipPath id="${id}"><path d="${m.nyilas}"/></clipPath><g clip-path="url(#${id})">${belso}</g>` : ''}</svg>`;
}
