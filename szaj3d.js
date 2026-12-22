// szaj3d.js — valós idejű 3D száj: hogyan képezzük a magyar beszédhangokat (ES-modul, window.Szaj3D is).
//   const c = Szaj3D.mount(el, 'sz', {slow: false, view: 'oldal', theme: {}, onStep: i => {}});
//   c.play(true); c.stop(); c.setKey('l'); c.setView('szemben'); c.destroy();
//   Szaj3D.has('ly'); Szaj3D.steps('l'); Szaj3D.playWord(['k','a','p','a'])
// Minden geometria és anyag kódból készül. A lib/three.module.min.js az első mount-kor töltődik be (offline is).
// Koordináták: a hangkepzes.js balra néző metszete (x jobbra, y lefelé, 1 egység ≈ 0,58 mm) + z: a néző felé.
// Vágás: a fej a középsíkban (z = 0) van elvágva, a túlsó fele látszik. A nyelv nincs elvágva: a sziluettje a középvonal,
// így a szájpadlástól mért rés pontos, de a nyelv domború, egész nyelvnek látszik.

const LIB = new URL('./lib/three.module.min.js', import.meta.url).href;

// ---------- Segédek ----------
const PX = 215, PY = 72, RAD = Math.PI / 180;              // állkapocsízület
const CX = 118, CY = 140;                                   // a jelenet origója 2D-ben
const {sin, cos, abs, min, max, sqrt, exp, PI, hypot} = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const sst = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
const rot = (x, y, a) => { const c = cos(a * RAD), s = sin(a * RAD), dx = x - PX, dy = y - PY; return [PX + dx * c + dy * s, PY - dx * s + dy * c]; };
const tab = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; };
const crw = t => { const a = t * t, b = a * t; return [(-t + 2 * a - b) / 2, (2 - 5 * a + 3 * b) / 2, (t + 4 * a - 3 * b) / 2, (b - a) / 2]; };
// Catmull–Rom sűrítés
function dense(P, closed, k = 8) {
  const n = P.length, g = i => closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)], out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < k; j++) {
    const w = crw(j / k), a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    out.push([w[0] * a[0] + w[1] * b[0] + w[2] * c[0] + w[3] * d[0], w[0] * a[1] + w[1] * b[1] + w[2] * c[1] + w[3] * d[1]]);
  }
  if (!closed) out.push(P[n - 1].slice(0, 2));
  return out;
}

// ---------- Rögzített anatómia (2D középvonal) ----------
const ROOF = [[68.5, 128.3], [71, 124], [73, 119], [76, 114], [78.5, 110], [81, 104.5], [85, 102.5], [89, 99], [96, 93.5], [118, 87.5], [145, 88.5], [161, 93.5], [176, 97], [186, 99]];
const roofY = x => tab(ROOF, x);
const FACE = [[92, -60], [88, -10], [84, 14], [74, 30], [66, 42], [60, 55], [50.5, 67], [41.5, 76], [37.8, 82], [39.2, 88], [44.5, 92], [51, 94.2], [56.5, 97.5], [55.5, 104], [52, 112],
  [53, 139.5], [60, 147], [58.2, 156], [58.6, 167], [63.5, 176.5], [74, 182.5], [90, 185.5], [110, 188.5], [123, 194], [130, 206], [133.5, 222], [137, 240], [139, 262], [140, 340]];
const FACE_D = dense(FACE, false, 10).map(p => [p[1], p[0]]);
for (let i = 1; i < FACE_D.length; i++) FACE_D[i][0] = max(FACE_D[i][0], FACE_D[i - 1][0] + .01);
const profX = y => tab(FACE_D, y);
const BASE_X = [[-60, 96], [20, 88], [42, 78], [60, 71], [80, 64.5], [97.5, 56.5]];               // az arc síkja orr nélkül
const WALL = [[191, 79], [196, 92], [198, 125], [198, 165], [196.5, 205], [194.5, 232], [193.5, 340]];
const NASAL_TOP = [[46, 92.6], [47, 86], [53, 77], [66, 67], [88, 58], [118, 53], [150, 54], [176, 61], [188, 70], [191, 79]];
const FLOORN = [[56.5, 93.5], [64, 92.5], [78, 89.5], [92, 86], [120, 80.5], [150, 80], [162, 81.5]];
const BONE = [[66.5, 95], [78, 92], [92, 88.2], [120, 82.6], [148, 82], [159, 83.6], [160.5, 87], [158, 90.6], [145, 86.6], [118, 85.6], [97, 91.2], [90, 96.8], [86, 100.4], [81.5, 102.4], [76, 102.5], [70, 101.5], [67, 99]];
const VEL_UP = [[159, 81.6], [176, 79.5], [189, 83.5], [196.8, 91], [192, 97.5], [186, 99.5], [176, 97], [159, 92.9]];
const VEL_DOWN = [[159, 81.6], [173, 88], [181, 102], [185.5, 117], [182.5, 125.5], [177, 119], [170, 105], [159, 92.9]];
const UP_TOOTH = [[68.2, 128.6], [66, 125.5], [66.2, 118], [67.6, 110], [69.6, 103.5], [72, 96], [75.5, 89.5], [79.5, 86.5], [82.2, 89], [82.6, 95], [81.6, 102.5], [79, 109], [75, 115], [72, 121], [69.8, 127]];
const LO_TOOTH = [[71.8, 124], [73.8, 123.8], [75.8, 127.5], [78, 133], [80.6, 139], [83, 145], [84.6, 154], [84.4, 163], [82.4, 169.5], [79.6, 166], [76.4, 157], [73.6, 147], [72, 138], [71.2, 130]];
const MAND = [[73.6, 148], [76, 157], [74, 166], [69.5, 172.5], [71.5, 179], [81, 182.5], [93, 181], [93.5, 172], [90, 162], [86, 152], [82.6, 146.5]];
const NOSE_FLOW = [[184, 330], [184.5, 280], [187, 240], [190, 206], [191, 176], [192, 140], [192.5, 113], [189, 92], [181, 79], [164, 71], [138, 67], [108, 68], [82, 74], [62, 82], [51.5, 91], [43, 101], [33, 110], [22, 117]];
const GLOT = [183, 232];                                       // hangrés

// ---------- Hangok: pózok a hangkepzes.js normái szerint ----------
const J = (x, y) => [x, y, 1], R0 = REST_T => REST_T;
const TG = {   // T0 hegy … T6 gyök, T7 a hegy alja. J: az állkapoccsal együtt mozog
  rest: [J(77, 131), J(86, 124), [102, 114], [127, 107], [151, 111], [169, 127], [176, 157], J(83, 141)],
  i:   [J(77, 130), J(84, 120), [93, 102], [115, 95.6], [142, 100.5], [163, 119], [173, 155], J(83, 141)],
  ii:  [J(77, 130), J(84, 119.5), [92.5, 100], [114, 93], [141, 98], [162, 118], [172, 155], J(83, 141)],
  ee:  [J(77, 130), J(84, 121), [95, 104], [118, 98.5], [145, 104], [165, 123], [174, 156], J(83, 141)],
  oe:  [J(77, 130), J(84.5, 122), [97, 106.5], [120, 101], [146, 106], [165, 124], [174, 156], J(83, 141)],
  e:   [J(77, 130), J(85, 123), [98, 111], [121, 107], [147, 112], [166, 127], [175, 158], J(83, 141)],
  aa:  [J(77, 131), J(87, 127), [110, 135], [135, 126.5], [156, 126], [170, 138], [175, 162], J(84, 142)],
  a:   [J(77, 131), J(87, 127), [110, 134], [133, 124], [155, 117], [173, 128], [179, 152], J(84, 142)],
  o:   [J(78, 131), J(87, 125), [102, 120], [127, 111], [151, 103], [168, 116], [176, 150], J(84, 141)],
  oo:  [J(78, 131), J(87, 125), [102, 119], [127, 109.5], [151, 101.5], [168.5, 115], [176.5, 150], J(84, 141)],
  u:   [J(79, 131), J(88, 125), [102, 119.5], [127, 108], [153, 98.4], [170, 109], [176, 146], J(85, 141)],
  uu:  [J(80, 131), J(89, 125), [103, 119], [128, 106.5], [153.5, 96.6], [170.5, 107.5], [176.5, 146], J(86, 141)],
  t:   [[73.8, 119.2], [80.8, 105.2], [93, 99.6], [120, 102.5], [148, 110], [167, 127], [176, 157], [82, 127]],
  l:   [[80, 107], [89, 105.5], [101, 110], [125, 113], [149, 116], [167, 129], [176, 158], [87, 120]],
  r:   [[84, 104.6], [92.5, 107.5], [104, 111], [127, 111], [150, 114], [168, 128], [176, 158], [90, 119]],
  sz:  [J(77, 129.5), [79.6, 113.5], [87.5, 102.6], [112, 97.5], [143, 104], [166, 124], [175, 157], J(83, 140)],
  c:   [J(77, 129.5), [77.6, 111], [87, 100.6], [110, 97.5], [143, 104], [166, 124], [175, 157], J(83, 140)],
  s:   [[87, 107], [96.5, 96.2], [110, 95.5], [130, 100.5], [151, 108], [168, 126], [176, 157], [90, 122]],
  cs:  [[84, 104.5], [95.5, 94.2], [110, 95], [130, 100.5], [151, 108], [168, 126], [176, 157], [88, 121]],
  j:   [J(77, 130), J(84, 119), [92, 100], [114, 91.4], [140, 97], [162, 118], [173, 155], J(83, 141)],
  ty:  [J(77, 130), J(84, 118), [93, 96.2], [115, 88.4], [140, 95], [162, 117], [173, 155], J(83, 141)],
  k:   [J(78, 131), J(87, 125), [102, 116], [130, 105], [155, 92.6], [170, 96.5], [176, 140], J(84, 141)],
  h:   [J(77, 130), J(85, 123), [99, 112], [123, 108], [148, 113], [167, 128], [175, 158], J(83, 141)],
};
// vektor: 0 állkapocs, 1 ajaknyílás, 2 nyílás félszélessége, 3 csücsörítés, 4 széthúzás, 5 alsó ajak a fog alatt, 6 lágy szájpad (1 = lent),
//         7 középső vályú, 8 oldalsó perem (+ a fogsorhoz emelve, − leengedve), 9 hegy szélessége, 10–33: 8 nyelvpont (x, y, állkapocssúly)
const N = 34;
const ur = jaw => jaw * .3;                                     // nyitáskor a felső ajak is kicsit emelkedik
const natGap = (jaw, p) => rot(58 - p * .6, 124, jaw)[1] - (124 - ur(jaw));
function pose(jaw, l, tg, o = {}) {
  const p = l.p || 0, s = l.s || 0, v = new Float32Array(N);
  v[0] = jaw; v[1] = l.g ?? natGap(jaw, p); v[2] = l.w ?? 43 + 6 * s - 3 * p; v[3] = p; v[4] = s; v[5] = l.ld || 0; v[6] = o.vel || 0;
  v[7] = o.gr || 0; v[8] = o.side || 0; v[9] = o.tip || 1;
  TG[tg].forEach((q, i) => { v[10 + i * 3] = q[0]; v[11 + i * 3] = q[1]; v[12 + i * 3] = q[2] || 0; });
  return v;
}
const REST = pose(1.5, {g: 0}, 'rest', {vel: 1});

// m: v magánhangzó, stop zárhang, fric réshang, app közelítő (j), aff zár-rés, nas orrhang, lat oldalsó, tril pergetett, h
// roof: [x1, x2] a szájpadlás céltartománya; at: a nyelv aktív része (0 = hegy … 6 = gyök) és szórása; tip: a hegy az alsó fogak mögött támaszkodik
const S = {};
const def = (keys, o) => { for (const k of keys.split(' ')) S[k] = o; };
const vow = (keys, len, p, at) => def(keys, {m: 'v', v: 1, len, pose: p, at});
vow('a', 1, pose(8, {p: 2.5, w: 37}, 'a'), [4.3, .9]);
vow('á', 2, pose(10, {s: .25}, 'aa', {side: -.1}), null);
vow('e', 1, pose(7, {s: .6}, 'e', {side: .2}), [2.6, .9]);
vow('é', 2, pose(4.5, {s: .9, g: 8}, 'ee', {side: .5}), [2.6, .8]);
vow('i', 1, pose(3.2, {s: .9, g: 7.5}, 'i', {side: .8}), [2.7, .8]);
vow('í', 2, pose(2.8, {s: 1.1, g: 7}, 'ii', {side: .9}), [2.7, .8]);
vow('o', 1, pose(5, {p: 5.2, g: 10, w: 20}, 'o'), [4.1, .8]);
vow('ó', 2, pose(4.6, {p: 5.8, g: 9, w: 18}, 'oo'), [4.1, .8]);
vow('ö', 1, pose(4.6, {p: 5.2, g: 8.5, w: 19}, 'oe', {side: .4}), [2.6, .8]);
vow('ő', 2, pose(4.2, {p: 5.8, g: 7.5, w: 17}, 'ee', {side: .5}), [2.6, .8]);
vow('u', 1, pose(3.2, {p: 7, g: 6, w: 13.5}, 'u'), [4.2, .8]);
vow('ú', 2, pose(2.8, {p: 7.6, g: 5, w: 12}, 'uu'), [4.2, .8]);
vow('ü', 1, pose(3.2, {p: 7, g: 6, w: 13.5}, 'i', {side: .8}), [2.7, .8]);
vow('ű', 2, pose(2.8, {p: 7.6, g: 5, w: 12}, 'ii', {side: .9}), [2.7, .8]);
const LIPS = {place: 'lips', pose: pose(1.5, {g: 0, p: .5}, 'rest'), pre: pose(3.4, {g: 9}, 'rest')};
def('p', {m: 'stop', v: 0, ...LIPS});
def('b', {m: 'stop', v: 1, ...LIPS});
def('m', {m: 'nas', v: 1, ...LIPS, pose: pose(1.5, {g: 0}, 'rest', {vel: 1}), pre: pose(3.4, {g: 9}, 'rest', {vel: 1})});
const LD = {place: 'ld', pose: pose(1.5, {ld: 1, g: 5}, 'rest'), pre: pose(3.4, {g: 11}, 'rest')};
def('f', {m: 'fric', v: 0, ...LD});
def('v', {m: 'fric', v: 1, ...LD});
const T = {pose: pose(2.8, {g: 9, s: .2}, 't', {side: 1}), roof: [73.4, 90], at: [.55, .75]};
def('t', {m: 'stop', v: 0, ...T});
def('d', {m: 'stop', v: 1, ...T});
def('n', {m: 'nas', v: 1, ...T, pose: pose(2.8, {g: 9, s: .2}, 't', {side: 1, vel: 1})});
def('l', {m: 'lat', v: 1, pose: pose(5.5, {g: 17}, 'l', {side: -1, tip: .72}), roof: [77.5, 86], at: [.15, .5]});
def('r', {m: 'tril', v: 1, pose: pose(5.5, {g: 17}, 'r', {side: .7, tip: .72}), roof: [80.8, 89.5], at: [.1, .45]});
const SZ = {pose: pose(1.4, {g: 10, s: 1}, 'sz', {gr: 1, side: 1}), roof: [80.8, 93], at: [1.6, .55], gap: 1, tip: 1};
def('sz', {m: 'fric', v: 0, ...SZ});
def('z', {m: 'fric', v: 1, ...SZ});
const C = {m: 'aff', pose: pose(1.4, {g: 10, s: 1}, 'c', {side: 1}), pose2: SZ.pose, roof: [76.5, 90], at: [1.45, .6], tip: 1};
def('c', {v: 0, ...C});
def('dz', {v: 1, ...C});
const SS = {pose: pose(2, {g: 11, p: 5.6, w: 29}, 's', {gr: .9, side: 1}), roof: [89.5, 104], at: [1.1, .55], gap: 1};
def('s', {m: 'fric', v: 0, ...SS});
def('zs', {m: 'fric', v: 1, ...SS});
const CS = {m: 'aff', pose: pose(2, {g: 11, p: 5.6, w: 29}, 'cs', {side: 1}), pose2: SS.pose, roof: [85, 101], at: [.9, .6]};
def('cs', {v: 0, ...CS});
def('dzs', {v: 1, ...CS});
def('j', {m: 'app', v: 1, pose: pose(2.6, {g: 6.5, s: .8}, 'j', {side: 1}), roof: [102, 126], at: [2.9, .7], gap: 1});
const TY = {pose: pose(2.8, {g: 9}, 'ty', {side: 1}), roof: [92, 124], at: [2.6, .75]};
def('ty', {m: 'stop', v: 0, ...TY});
def('gy', {m: 'stop', v: 1, ...TY});
def('ny', {m: 'nas', v: 1, ...TY, pose: pose(2.8, {g: 9}, 'ty', {side: 1, vel: 1})});
const K = {pose: pose(3, {g: 9}, 'k', {side: .8}), roof: [148, 173], at: [4.35, .7]};
def('k', {m: 'stop', v: 0, ...K});
def('g', {m: 'stop', v: 1, ...K});
def('x', {m: 'aff', v: 0, ...K, pose2: SZ.pose, two: 1});
def('h', {m: 'h', v: 0, pose: pose(5, {g: 13}, 'h'), place: 'throat'});

const ALIAS = {ly: 'j', y: 'i', w: 'v', q: 'k'};
const norm = u => { const k = String(u || '').toLowerCase().trim(), s = ALIAS[k] || k; return S[s] ? s : null; };

export {TG, S, REST, norm, pose, roofY};
