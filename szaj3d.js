// szaj3d.js — valós idejű 3D száj: hogyan képezzük a magyar beszédhangokat (ES-modul, window.Szaj3D is).
//   const c = Szaj3D.mount(el, 'sz', {slow: false, view: 'oldal', theme: {}, onStep: i => {}});
//   c.play(true); c.stop(); c.setKey('l'); c.setView('szemben'); c.destroy();
//   Szaj3D.has('ly'); Szaj3D.steps('l'); Szaj3D.playWord(['k','a','p','a'])
// Minden geometria és anyag kódból készül. A lib/three.module.min.js az első mount-kor töltődik be (offline is).
// A lib fájl (three 0.188.0, MIT, licenc: lib/three.LICENSE.txt) előállítása egy üres mappában:
//   npm i three@0.188.0 esbuild@0.28.2; entry.js tartalma: export {WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, Mesh,
//   ShaderMaterial, DataTexture, Vector3, Color, ShapeUtils, DoubleSide, FrontSide, GreaterDepth, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter,
//   RGBAFormat, SRGBColorSpace, DynamicDrawUsage, Group, REVISION} from 'three';
//   npx esbuild entry.js --bundle --format=esm --minify --legal-comments=eof --target=es2020 --outfile=lib/three.module.min.js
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
const BASE_X = dense([[96, -60], [88, 20], [79, 42], [71, 60], [64.5, 80], [59.5, 97], [58, 115], [58.5, 135], [60, 155], [64, 170], [69.5, 178], [78, 186], [92, 192], [120, 200]], false, 8).map(p => [p[1], p[0]]);               // az arc síkja orr nélkül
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
const J = (x, y) => [x, y, 1];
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
  t:   [[73.8, 119.2], [80.8, 105.2], [93, 99.6], [120, 102.5], [148, 110], [167, 127], [176, 157], [91, 127]],
  l:   [[80, 107], [89, 105.5], [101, 110], [125, 113], [149, 116], [167, 129], [176, 158], [99, 124]],
  r:   [[84, 104.6], [92.5, 107.5], [104, 111], [127, 111], [150, 114], [168, 128], [176, 158], [102, 123]],
  sz:  [J(77, 129.5), [79.6, 113.5], [87.5, 102.6], [112, 97.5], [143, 104], [166, 124], [175, 157], J(83, 140)],
  c:   [J(77, 129.5), [77.6, 111], [87, 100.6], [110, 97.5], [143, 104], [166, 124], [175, 157], J(83, 140)],
  s:   [[87, 107], [96.5, 96.2], [110, 95.5], [130, 100.5], [151, 108], [168, 126], [176, 157], [102, 123]],
  cs:  [[84, 104.5], [95.5, 94.2], [110, 95], [130, 100.5], [151, 108], [168, 126], [176, 157], [100, 122]],
  j:   [J(77, 130), J(84, 119), [92, 100], [114, 91.4], [140, 97], [162, 118], [173, 155], J(83, 141)],
  ty:  [J(77, 130), J(84, 118), [93, 96.2], [115, 88.4], [140, 95], [162, 117], [173, 155], J(83, 141)],
  k:   [J(78, 131), J(87, 125), [102, 116], [130, 105], [155, 92.6], [170, 96.5], [176, 140], J(84, 141)],
  h:   [J(77, 130), J(85, 123), [99, 112], [123, 108], [148, 113], [167, 128], [175, 158], J(83, 141)],
};
// vektor: 0 állkapocs, 1 ajaknyílás, 2 nyílás félszélessége, 3 csücsörítés, 4 széthúzás, 5 alsó ajak a fog alatt, 6 lágy szájpad (1 = lent),
//         7 középső vályú, 8 oldalsó perem (+ a fogsorhoz emelve, − leengedve), 9 hegy szélessége, 10–33: 8 nyelvpont (x, y, állkapocssúly)
const N = 35;                                                   // 34: felső ajak emelése (tanító nézet: látszódjon a felső fogak mögé emelt nyelvhegy)
const ur = jaw => jaw * .3;                                     // nyitáskor a felső ajak is kicsit emelkedik
const natGap = (jaw, p, s = 0) => rot(58 - p * .6, 124, jaw)[1] - (124 - ur(jaw)) + 2.6 * s;
function pose(jaw, l, tg, o = {}) {
  const p = l.p || 0, s = l.s || 0, v = new Float32Array(N);
  v[0] = jaw; v[1] = l.g ?? natGap(jaw, p, s); v[2] = l.w ?? 43 + 6 * s - 3 * p; v[3] = p; v[4] = s; v[5] = l.ld || 0; v[6] = o.vel || 0;
  v[7] = o.gr || 0; v[8] = o.side || 0; v[9] = o.tip || 1; v[34] = o.lift || 0;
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
vow('o', 1, pose(5, {p: 5.2, g: 12.5, w: 17}, 'o'), [4.1, .8]);
vow('ó', 2, pose(4.6, {p: 5.8, g: 11.5, w: 15.5}, 'oo'), [4.1, .8]);
vow('ö', 1, pose(4.6, {p: 5.2, g: 10.5, w: 17}, 'oe', {side: .4}), [2.6, .8]);
vow('ő', 2, pose(4.2, {p: 5.8, g: 9.5, w: 15.5}, 'ee', {side: .5}), [2.6, .8]);
vow('u', 1, pose(3.2, {p: 7, g: 7.5, w: 10.5}, 'u'), [4.2, .8]);
vow('ú', 2, pose(2.8, {p: 7.6, g: 6.5, w: 9.5}, 'uu'), [4.2, .8]);
vow('ü', 1, pose(3.2, {p: 7, g: 7.5, w: 10.5}, 'i', {side: .8}), [2.7, .8]);
vow('ű', 2, pose(2.8, {p: 7.6, g: 6.5, w: 9.5}, 'ii', {side: .9}), [2.7, .8]);
const LIPS = {place: 'lips', pose: pose(1.5, {g: 0, p: .5}, 'rest'), pre: pose(3.4, {g: 9}, 'rest')};
def('p', {m: 'stop', v: 0, ...LIPS});
def('b', {m: 'stop', v: 1, ...LIPS});
def('m', {m: 'nas', v: 1, ...LIPS, pose: pose(1.5, {g: 0}, 'rest', {vel: 1}), pre: pose(3.4, {g: 9}, 'rest', {vel: 1})});
const LD = {place: 'ld', pose: pose(1.5, {ld: 1, g: 5}, 'rest'), pre: pose(3.4, {g: 11}, 'rest')};
def('f', {m: 'fric', v: 0, ...LD});
def('v', {m: 'fric', v: 1, ...LD});
const T = {pose: pose(4.4, {g: 19, s: .2}, 't', {side: 1, lift: 4.5}), roof: [73.4, 90], at: [.55, .75]};
def('t', {m: 'stop', v: 0, ...T});
def('d', {m: 'stop', v: 1, ...T});
def('n', {m: 'nas', v: 1, ...T, pose: pose(4.4, {g: 19, s: .2}, 't', {side: 1, vel: 1, lift: 4.5})});
def('l', {m: 'lat', v: 1, pose: pose(6.6, {g: 25.5}, 'l', {side: -1, tip: .66, lift: 5}), roof: [77.5, 86], at: [.15, .5]});
def('r', {m: 'tril', v: 1, pose: pose(6.6, {g: 25.5}, 'r', {side: 1, tip: .85, lift: 5}), roof: [80.8, 89.5], at: [.1, .45]});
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


// ---------- A szájpadlás mint felület: y(x, z) ----------
const ARCH_U = {x0: 75.5, A: 69, Z: 43, k: 2.25}, ARCH_L = {x0: 78, A: 68, Z: 41, k: 2.25};
const innerW = x => x < 160 ? max(1, ARCH_U.Z * max(0, (x - ARCH_U.x0 - 2) / ARCH_U.A) ** .444 - 9.5) : 33;
const roof2 = (x, z) => { const r = roofY(x); return r + max(0, 107 - r) * min(1, abs(z) / innerW(x)) ** 2.6; };

// ---------- A nyelv ----------
const NA = 50, NR = 36, FLOOR = [[176, 198, 0], [162, 200, .4], [135, 190, .7], [106, 180, .9], [97, 163, 1]];
const RIB = Array.from({length: NA}, (_, i) => {
  const s = i / (NA - 1), at = u => { const k = min(12, Math.floor(u)); return {k, w: crw(u - k)}; };
  const u = 7 * s ** 1.35;
  return {s, u, a: at(min(u, 6.9999)), b: at(max(13 - 6 * s ** 1.1, 7) - (s ? 0 : 1e-6))};
});
const W_FAR = [[0, 0], [.04, 5], [.14, 9.5], [.4, 15], [.9, 21], [1.6, 27], [2.4, 32], [3.4, 35], [4.6, 35], [6, 30], [7, 25]];
const W_NEAR = [[0, 0], [.04, 3.5], [.14, 6], [.4, 8.5], [.9, 11], [1.6, 13], [2.4, 15], [3.4, 16.5], [4.6, 16], [6, 13], [7, 9]];
const loop = new Float64Array(26);
function tongueLoop(v) {      // a 13 kontrollpont (x, y) az aktuális állkapocsállásnál
  const put = (i, x, y, w) => { if (w) [x, y] = rot(x, y, v[0] * w); loop[i * 2] = x; loop[i * 2 + 1] = y; };
  for (let i = 0; i < 7; i++) put(i, v[10 + i * 3], v[11 + i * 3], v[12 + i * 3]);
  for (let i = 0; i < 5; i++) put(7 + i, ...FLOOR[i]);
  put(12, v[31], v[32], v[33]);
  return loop;
}
const onLoop = (c, d) => { let s = 0; for (let m = 0; m < 4; m++) s += c.w[m] * loop[((c.k + m + 12) % 13) * 2 + d]; return s; };
const topLine = new Float64Array(NA * 2), botLine = new Float64Array(NA * 2);
function tongueLines(v) {
  tongueLoop(v);
  for (let i = 0; i < NA; i++) { const r = RIB[i]; topLine[i * 2] = onLoop(r.a, 0); topLine[i * 2 + 1] = onLoop(r.a, 1); botLine[i * 2] = i ? onLoop(r.b, 0) : topLine[0]; botLine[i * 2 + 1] = i ? onLoop(r.b, 1) : topLine[1]; }
}
const topAt = x => { let best = null; for (let i = 1; i < NA; i++) { const x0 = topLine[i * 2 - 2], x1 = topLine[i * 2]; if ((x0 - x) * (x1 - x) <= 0 && x0 !== x1) { const y = lerp(topLine[i * 2 - 1], topLine[i * 2 + 1], (x - x0) / (x1 - x0)); if (best === null || y < best) best = y; } } return best; };
const topU = u => { let i = 0; while (i < NA - 2 && RIB[i + 1].u < u) i++; const t = clamp((u - RIB[i].u) / (RIB[i + 1].u - RIB[i].u)); return [lerp(topLine[i * 2], topLine[i * 2 + 2], t), lerp(topLine[i * 2 + 1], topLine[i * 2 + 3], t)]; };

// ---------- Az ajkak ----------
const NL = 17, KE = 7, NC = 88, HC = NC / 2;                  // sorok a szájpitvartól az ajakpír széléig; KE: az ajak éle; oszlopok a száj körül
const samp = (P, n) => { const m = P.length - 1, out = []; for (let i = 0; i < n; i++) { const u = i / (n - 1) * m, k = min(m - 1, Math.floor(u)), w = crw(u - k), g = q => P[clamp(q, 0, m)]; out.push([0, 1].map(d => w[0] * g(k - 1)[d] + w[1] * g(k)[d] + w[2] * g(k + 1)[d] + w[3] * g(k + 2)[d])); } return out; };
function lipMid(v) {          // a két ajak középvonali kontúrja
  const [jaw, g, , p, s, ld] = v, l = ur(jaw) + 3.5 * ld + 2.6 * s - .4 * p * (1 - sst(18, 28, v[2])) + v[34];
  const U = [[67.4, 100], [69.4, 108], [67 - p * .45, 118 - l * .5], [59 - p * .6 + s * 1.6, 124 - l], [52.6 - p * .9 + s * 1.5, 121.8 - l], [49.6 - p + s * 1.2, 116.5 - l], [52 - p * .75 + s, 111.6 - l * .6]];
  let L = [[72.5, 146], [71.6 - p * .4, 136], [68.6 - p * .5, 128], [59 - p * .6 + s * 1.6, 124], [52 - p * .9 + s * 1.5, 126.4], [49.8 - p + s * 1.2, 132], [53.4 - p * .7 + s * .6, 139.5]].map(q => rot(q[0], q[1], jaw));
  const W = [0, .45, 1, 1, 1, .7, .35], dy = U[3][1] + g - L[3][1];
  L = L.map((q, i) => [q[0], q[1] + dy * W[i]]);
  if (ld > 0) { const G = [null, [71.5, 137], [68.8, 129.6], [62.5, 126.4], [55, 126.6], [51.4, 132.4], null]; L = L.map((q, i) => G[i] ? [lerp(q[0], G[i][0], ld), lerp(q[1], G[i][1], ld)] : q); }
  return [samp(U, NL), samp(L, NL)];
}
// az ajakfelület egy pontja: q ∈ [0, 2]: 0 fent középen, 1 szájzug, 2 lent középen; k: sor
const lipC = {};
function lipSetup(v) {
  const [U, L] = lipMid(v), [jaw, g, w, p, s, ld] = v, r = clamp(p / 7), eU = U[KE][1], eL = L[KE][1];
  Object.assign(lipC, {U, L, w, r, s, ld, xc: 75.5 - 1.45 * p + 1.5 * s, yc: ld > 0 ? lerp((eU + eL) / 2, 125.5, ld) : lerp(eU, eL, .52), ei: lerp(1.75, 1, r), eo: lerp(1.3, .95, r), open: g});
}
function lipPt(q, k, o) {
  const {U, L, w, r, xc, yc, ei, eo} = lipC, up = q <= 1, f = up ? q : 2 - q, M = up ? U[k] : L[k], c = cos(f * PI / 2), sn = sin(f * PI / 2);
  const ti = k < KE ? (KE - k) / KE : 0, to = k > KE ? (k - KE) / (NL - 1 - KE) : 0;
  const zk = w + 5 * ti + (3 + 13 * r) * to, xk = xc + 15 * ti - (.9 + 6 * r) * sin(PI * to ** .8) + (1.2 - 3 * r) * to;
  const e = lerp(ei, eo, to), S = c ** e;
  let y = yc + (M[1] - yc) * S, x = xk + (M[0] - xk) * (1 - sn ** 2.3);
  const z = zk * sn;
  if (up && to > .35) y += (to - .35) * 2.2 * (exp(-((z / 4.2) ** 2)) * 1.1 - exp(-(((z - 9) / 6) ** 2)) * .9);        // Ámor íve
  o[0] = x; o[1] = y; o[2] = z;
}

// ---------- Az arc felülete (nyugalmi háló + ajak/állkapocs követése) ----------
const NSK = 34, SK_ROWS = NL + NSK;
const faceW = y => tab([[-60, 112], [40, 110], [90, 108], [130, 103], [160, 90], [182, 80], [200, 76], [240, 76], [340, 80]], y);
const gau = (y, z, y0, z0, sy, sz) => exp(-(((y - y0) / sy) ** 2 + ((z - z0) / sz) ** 2) / 2);
function faceX(y, z) {        // z ≥ 0
  const W = faceW(y), t = min(.985, z / W), sd = y < 186 ? tab(BASE_X, y) : profX(y), base = lerp(sd, lerp(profX(y), sd, sst(5, 32, z)), sst(94, 100, y)), R = y > 190 ? 70 : lerp(108, 70, sst(168, 200, y));
  let x = base + R * (1 - sqrt(1 - t * t)) + lerp(11, 14, sst(135, 165, y)) * (1 - exp(-((z / lerp(34, 27, sst(135, 165, y))) ** 2))) * sst(60, 105, y) * (1 - sst(186, 205, y));
  if (y < 100) {                // orr
    const nw = tab([[-60, 9], [42, 9.5], [55, 10], [68, 12], [78, 15.5], [86, 18], [92, 17.5], [98, 14]], y);
    x -= max(0, base - profX(y)) * exp(-((z / nw) ** 3)) * (1 - sst(95, 99.5, y));
    x -= 6.5 * gau(y, z, 86.5, 17.5, 5.5, 4.2) - 2.2 * gau(y, z, 82, 26, 7, 3.5);
  }
  x += 1 * gau(y, z, 104, 0, 7, 2.4) - .9 * gau(y, z, 105, 6, 7, 2.4);                                     // orrbarázda
  const fd = (z - (24 + (y - 92) * .72)) / 3.4; x += 1.9 * exp(-fd * fd) * sst(88, 97, y) * (1 - sst(118, 136, y));       // orr-ajak redő
  x -= 5 * gau(y, z, 106, 66, 24, 20) - 1.6 * gau(y, z, 146, 22, 5, 14);
  return x;
}

// ---------- Színek ----------
const PAL = ['skin', 'lip', 'cut', 'bone', 'tooth', 'gum', 'tongue', 'cavity', 'mucosa', 'mark', 'cart', 'rim'];
const [SKIN, LIP, CUT, BON, TOOTH, GUM, TONGUE, CAV, MUC, MARK, CART, RIM] = PAL.map((_, i) => i);
const THEME = {skin: '#e8b495', lip: '#c8625f', cut: '#efc0a3', bone: '#f6ead2', tooth: '#fffdf5', gum: '#d9777a', tongue: '#e2566b', cavity: '#5c1826', mucosa: '#dd8582', mark: '#ffc52e',
  cart: '#cfd8df', rim: '#fff0e2', air: '#4aa8f5', voice: '#7a4de0'};

const VERT = `
attribute vec4 aPal; attribute vec4 aMat;
uniform vec3 uPal[12]; uniform float uDeep, uDark, uLip, uIn; uniform vec3 uCut;
varying vec3 vC, vN, vP; varying vec4 vM; varying vec2 vU; varying float vS, vQ;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vC = mix(uPal[int(aPal.x + .5)], uPal[int(aPal.y + .5)], aPal.z); vec4 wp = modelMatrix * vec4(position, 1.); float dk = smoothstep(-50., -6., wp.x); vC *= mix(vec3(1.), vec3(1., .74, .68), dk * uDeep); vS = aPal.w * mix(1., mix(1., uDark, dk) * uIn * mix(.52, 1., smoothstep(-1., 8., uLip - wp.y)), uDeep);
  vN = normalMatrix * normal; vP = -mv.xyz; vM = aMat; vU = uv; vQ = min(uCut.x * (wp.y - 68.) - uCut.y * (wp.x - 97.) + 56.5, wp.x + 53.);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform sampler2D uTex; uniform vec3 uMark; uniform float uHot, uTouch, uClip; varying float vQ;
varying vec3 vC, vN, vP; varying vec4 vM; varying vec2 vU; varying float vS;
void main() {
  if (uClip > .5 && vQ > 0.) discard;
  vec3 n = normalize(vN), v = normalize(vP);
  if (!gl_FrontFacing) n = -n;
  vec3 t = texture2D(uTex, vU).xyz * 2. - 1.;
  n = normalize(n + vM.y * vec3(t.xy, 0.));
  const vec3 K = vec3(-.46, .62, .635), F = vec3(.80, .16, .58);
  float hot = clamp(vM.z * uHot + vM.w * uTouch, 0., 1.);
  vec3 base = mix(vC * vS, uMark, hot * .92);
  float d = clamp((dot(n, K) + .42) / 1.42, 0., 1.);
  vec3 amb = mix(vec3(.40, .31, .31), vec3(.62, .62, .66), n.y * .5 + .5);
  vec3 c = base * (amb + vec3(.78, .74, .69) * d * d + vec3(.13, .14, .17) * max(dot(n, F), 0.));
  c += base * base * vec3(.30, .10, .07) * (1. - d) * vS;                      // meleg áttűnés az árnyékos oldalon
  vec3 h = normalize(K + v), h2 = normalize(F + v);
  float g = vM.x, sh = mix(12., 90., g);
  float s = pow(max(dot(n, h), 0.), sh) * g + .35 * pow(max(dot(n, h2), 0.), sh * .7) * g;
  float fr = pow(1. - max(dot(n, v), 0.), 4.);
  c += vec3(1., .97, .95) * (s * .62 + fr * .16 * (g + .25)) * vS * (1. - .6 * hot);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
// szalagok: levegő, hangrezgés, célterület, út. aLine: u (hossz), v (−1…1), mód, fázis
const LVERT = `
attribute vec4 aCol, aLine; varying vec4 vCol, vL;
void main() { vCol = aCol; vL = aLine; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LFRAG = `
varying vec4 vCol, vL;
void main() {
  vec4 c = vCol; float m = vL.z, v = abs(vL.y);
  float w = fwidth(vL.y) + 1e-4, edge = 1. - smoothstep(1. - w * 1.5, 1., v);
  if (m < .5) {                       // áramlás: halvány sáv + mozgó nyilak
    float f = fract((vL.x - vL.w) / 13. + v * .22);
    float k = fwidth(vL.x) / 13. * 1.3;
    float dash = smoothstep(.0, k, f) * (1. - smoothstep(.30 - k, .30, f));
    c.rgb = mix(c.rgb, vec3(1.), dash * .92); c.a *= mix(.78, 1., dash);
  } else if (m < 1.5) {               // pontsor
    vec2 q = vec2((fract(vL.x / 7.) - .5) * 7. / vL.w, vL.y); float r = length(q), a = fwidth(r);
    c.a *= 1. - smoothstep(1. - a, 1., r); edge = 1.;
  } else if (m < 2.5) c.rgb = mix(c.rgb, c.rgb * vec3(.86, .56, .25), smoothstep(.62, .80, v));   // célfolt sötétebb szegéllyel
  c.a *= edge;
  if (c.a < .01) discard;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`;

// ---------- Statikus háló gyűjtő ----------
class Bag {
  constructor(T) { this.T = T; this.p = []; this.uv = []; this.c = []; this.m = []; this.i = []; }
  get n() { return this.p.length / 3; }
  v(x, y, z, pal, mat, u = x * .021, w = y * .021) { this.p.push(x - CX, CY - y, z); this.uv.push(u, w); this.c.push(...pal); this.m.push(...mat); return this.n - 1; }
  grid(nu, nv, fn) {          // fn(i, j) → [x, y, z, pal, mat, u?, v?]
    const o = this.n;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) this.v(...fn(i, j));
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = o + i * nv + j; this.i.push(a, a + nv, a + 1, a + 1, a + nv, a + nv + 1); }
  }
  poly(P, z, pal, mat = [0, .02, 0, 0]) { const o = this.n; for (const q of P) this.v(q[0], q[1], z, pal, mat); for (const t of tri(this.T, P)) this.i.push(o + t[0], o + t[1], o + t[2]); }
  mirror(from, i0) {          // a közeli fél: z tükrözve
    const o = this.n - from, e = this.i.length;
    for (let k = from, to = this.n; k < to; k++) { const q = k * 3; this.p.push(this.p[q], this.p[q + 1], -this.p[q + 2]); this.uv.push(this.uv[k * 2], this.uv[k * 2 + 1]); this.c.push(...this.c.slice(k * 4, k * 4 + 4)); this.m.push(...this.m.slice(k * 4, k * 4 + 4)); }
    for (let k = i0; k < e; k += 3) this.i.push(this.i[k] + o, this.i[k + 2] + o, this.i[k + 1] + o);
  }
  geo() {
    const {T} = this, g = new T.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), s));
    A('position', this.p, 3); A('uv', this.uv, 2); A('aPal', this.c, 4); A('aMat', this.m, 4);
    g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}
const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const V2 = [];
function tri(T, P) { while (V2.length < P.length) V2.push(new T.Vector3()); const c = P.map((q, i) => { V2[i].set(q[0], -q[1], 0); return V2[i]; }); return T.ShapeUtils.triangulateShape(c, []); }
// a vágott perem fénylő szegélye: kívül világosabb réteg, befelé a vágás színébe olvad
function rim(P, w, z, pal, sign = 1, mat = [.1, 0, 0, 0]) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = P[max(0, i - 1)], b = P[min(n - 1, i + 1)]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = hypot(nx, ny) || 1; nx *= sign / l; ny *= sign / l;
    out.push([P[i][0], P[i][1], nx, ny]);
  }
  return (i, j) => { const [x, y, nx, ny] = out[i], t = [0, .62, .66, 1][j]; return [x + nx * w * t, y + ny * w * t, z, j < 2 ? [pal[0], pal[0], 0, pal[2] ?? 1] : [pal[1], pal[1], 0, pal[3] ?? 1], mat]; };
}

// ---------- Fogak ----------
// típus, szélesség, vastagság, magasság a nyaktól az élig (0,58 mm-es egység), rágóél y
const UPPER = [['i', 14.2, 11, 23, 128.3], ['i', 11, 10, 20.5, 127.2], ['c', 12, 12, 22, 128.6], ['p', 11.4, 14, 17.5, 127.2], ['p', 11.2, 14, 16.5, 126.8], ['m', 16.5, 17, 15, 126.4], ['m', 15.5, 16.5, 14, 125.8]];
const LOWER = [['i', 9.2, 9.6, 18.5, 124], ['i', 9.8, 10, 18.5, 124], ['c', 11, 11.4, 19, 123.8], ['p', 11.6, 12.6, 17, 125], ['p', 11.8, 13, 16, 126], ['m', 17.6, 16, 14, 127.2], ['m', 16.6, 15.5, 13, 128]];
const RINGS = {
  i: [[-.3, .6, .6, 0], [0, .74, .84, 0], [.16, .84, .96, .02], [.36, .94, .9, .05], [.58, .99, .68, .1], [.78, 1, .46, .15], [.9, .985, .32, .18], [.965, .93, .22, .19], [.995, .80, .11, .19], [1, 0, 0, .19]],
  c: [[-.3, .6, .6, 0], [0, .74, .84, 0], [.16, .86, .98, .02], [.36, .96, .96, .05], [.58, 1, .8, .08], [.76, 1, .58, .11], [.88, .95, .42, .14], [.95, .84, .30, .16], [.99, .64, .17, .17], [1, 0, 0, .17]],
  p: [[-.3, .66, .66, 0], [0, .76, .84, 0], [.2, .9, .96, 0], [.5, 1, 1, 0], [.76, .98, .96, 0], [.92, .86, .82, 0], [.99, .66, .6, 0], [.95, .34, .3, 0], [.9, 0, 0, 0]],
  m: [[-.3, .74, .74, 0], [0, .82, .86, 0], [.2, .94, .97, 0], [.5, 1, 1, 0], [.76, .98, .97, 0], [.92, .89, .87, 0], [1, .72, .7, 0], [.95, .4, .38, 0], [.88, 0, 0, 0]],
};
function arch({x0, A, Z, k}) {     // a fogív pontjai ívhossz szerint (távoli fél, z ≤ 0)
  const P = []; let L = 0;
  for (let i = 0; i <= 200; i++) { const z = Z * sin(i / 200 * PI / 2) ** .8, x = x0 + A * (z / Z) ** k; if (i) L += hypot(x - P[i - 1][0], z - P[i - 1][1]); P.push([x, z, L]); }
  return l => { let i = 1; while (i < 200 && P[i][2] < l) i++; const a = P[i - 1], b = P[i], t = (l - a[2]) / (b[2] - a[2] || 1); let tx = b[0] - a[0], tz = -(b[1] - a[1]); const n = hypot(tx, tz) || 1; tx /= n; tz /= n;
    return {x: lerp(a[0], b[0], t), z: -lerp(a[1], b[1], t), tx, tz, ox: tz, oz: -tx}; };
}
function teeth(bag, SET, at, dir) {          // dir: +1 felső (lefelé nő), −1 alsó
  let l = dir > 0 ? -.6 : -.3; const pos = [];
  SET.forEach(([type, w, d, h, edge], n) => {
    const c = l + w / 2; l += w + .15; const F = at(c), f0 = at(max(0, c - w / 2)), f1 = at(c + w / 2), cu = Math.acos(clamp(f0.tx * f1.tx + f0.tz * f1.tz, -1, 1)) / w, R = RINGS[type], NAA = 18, front = n < 3 ? 1 : 0, tilt = dir > 0 ? [6.4, 6, 4, 1.5, .5, 0, -.5][n] : [5.2, 5, 3.5, 1, 0, -1, -1.5][n], ex = type === 'm' ? 3.4 : type === 'p' ? 2.5 : 2.4;
    pos.push({c, w, d});
    bag.grid(R.length, NAA + 1, (i, j) => {
      const [hh, sw, sd, sh] = R[i], a = j / NAA * 2 * PI, ca = cos(a), sa = sin(a), q = (abs(ca) ** ex + abs(sa) ** ex) ** (-1 / ex);
      let ta = ca * q * w / 2 * sw * (1 + max(0, tilt) * max(0, hh) * cu), tb = sa * q * d / 2 * sd + sh * d;
      let y = hh * h;
      if (type === 'c' && hh > .7) y += h * .012 - (abs(ta) / w) ** 1.5 * h * .16;
      if (type === 'p' && hh > .9) y += h * .06 * (abs(sa) - .5) * (i < R.length - 1 ? 1 : 0);
      if (type === 'm' && hh > .9) y += h * .07 * (abs(sin(2 * a)) - .5) * (i < R.length - 1 ? 1 : 0);
      if (type === 'i' && hh > .95) y -= (abs(ta) / w) ** 3 * h * .28;
      const o = tb + tilt * (y / h - .1), yy = edge - dir * (h - y);
      const sh2 = lerp(.80, 1, sst(-.05, .5, hh)) * lerp(1, .86, front ? 0 : 1);
      return [F.x + F.tx * ta + F.ox * o, yy, F.z + F.tz * ta + F.oz * o, [TOOTH, BON, 1 - sst(0, .55, hh), sh2], [.75, .02, 0, 0]];
    });
  });
  return pos;
}
function gumArch(bag, SET, pos, at, dir, inner) {   // fogíny: a külső áthajlástól a fognyakon át a belső oldalig (inner folytatja középig)
  const NS = 72, end = pos[pos.length - 1].c + 14, NJ = 9 + inner.n;
  bag.grid(NS, NJ, (i, j) => {
    const l = i / (NS - 1) * end, F = at(l); let k = 0; while (k < pos.length - 1 && l > pos[k].c + pos[k].w / 2) k++;
    const q = pos[k], [, , d, h, edge] = SET[k], ph = clamp(abs(l - q.c) / (q.w / 2)), past = l > q.c + q.w / 2 ? 1 : 0;
    const neck = edge - dir * h, pap = past ? -1 : ph ** 3 * 4.2 - .6, dd = lerp(d, 13, past);
    const O = [[dd / 2 + 4.5, -13], [dd / 2 + 4, -9], [dd / 2 + 2.6, -5], [dd / 2 + 1.5, -1.8], [dd / 2 * .8 - .2, pap], [0, pap + .4], [-dd / 2 * .8, pap - .4], [-dd / 2 - 1.4, -2.4], [-dd / 2 - 2.6, -5.5]];
    if (j < 9) { const [o, y] = O[j]; return [F.x + F.ox * o, neck + dir * y, F.z + F.oz * o, [GUM, MUC, j > 6 ? .5 : 0, .96], [.55, .05, 0, 0]]; }
    const [o, y] = O[8]; return inner.fn(F.x + F.ox * o, neck + dir * y, F.z + F.oz * o, (j - 8) / inner.n, i / (NS - 1));
  });
}

// ---------- Motor: egyetlen közös WebGL-környezet ----------
const VIEWS = {
  oldal:   {yaw: 27, pitch: 7, x: 101, y: 149, z: -4, h: 188, w: 188},
  szemben: {yaw: 85, pitch: 0, x: 62, y: 130, z: 0, h: 102, w: 104},
  fel:     {yaw: 80, pitch: 52, x: 106, y: 128, z: 0, h: 142, w: 142},
};
const FOV = 15;
function createEngine(T) {
  const canvas = document.createElement('canvas');
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'default', stencil: false});
  renderer.setClearColor(0, 0); renderer.info.autoReset = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 60, 2400);
  const E = {T, canvas, renderer, scene, cam, lost: false, onrestore: null, stats: {}};
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); E.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { E.lost = false; E.onrestore?.(); });

  // finom felületi zaj (normáltérkép), kódból
  const TS = 128, H = new Float32Array(TS * TS), px = new Uint8Array(TS * TS * 4);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [n, a] of [[8, .5], [16, .8], [32, 1], [64, .7]]) { const G = Array.from({length: n * n}, rnd); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const u = x / TS * n, v = y / TS * n, i = u | 0, j = v | 0, f = u - i, g = v - j, q = (a, b) => G[(b % n) * n + a % n], s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g); H[y * TS + x] += a * lerp(lerp(q(i, j), q(i + 1, j), s), lerp(q(i, j + 1), q(i + 1, j + 1), s), t); } }
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const h = (a, b) => H[((y + b + TS) % TS) * TS + (x + a + TS) % TS], k = (y * TS + x) * 4; px[k] = clamp(128 + (h(-1, 0) - h(1, 0)) * 220, 0, 255); px[k + 1] = clamp(128 + (h(0, -1) - h(0, 1)) * 220, 0, 255); px[k + 2] = px[k + 3] = 255; }
  const tex = new T.DataTexture(px, TS, TS, T.RGBAFormat); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;

  const uni = {uTex: {value: tex}, uPal: {value: PAL.map(() => new T.Vector3())}, uMark: {value: new T.Vector3()}, uDeep: {value: 0}, uDark: {value: .3}, uLip: {value: 0}, uIn: {value: 1}, uClip: {value: 0}, uCut: {value: new T.Vector3(1, 0, 0)}};
  const mat = o => new T.ShaderMaterial({vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide, uniforms: {...uni, uHot: {value: 0}, uTouch: {value: 0}}, ...o});
  const flesh = mat(), tongueMat = mat(), skinMat = mat({uniforms: {...uni, uDeep: {value: 0}, uClip: {value: 0}, uHot: {value: 0}, uTouch: {value: 0}}});
  const lineMat = new T.ShaderMaterial({vertexShader: LVERT, fragmentShader: LFRAG, side: T.DoubleSide, transparent: true, depthWrite: false});
  const add = (g, m) => { const o = new T.Mesh(g, m); o.frustumCulled = false; scene.add(o); return o; };
  const col = new T.Color(), lin = h => { col.set(h); return [col.r, col.g, col.b]; };

  // ----- fix felső rész -----
  const up = new Bag(T), jaw = new Bag(T);
  const flat = (p, sh = 1) => [p, p, 0, sh], M0 = [.06, .03, 0, 0];
  const skinTop = []; for (let y = -58; y < 92; y += y < 60 ? 6 : 1.5) skinTop.push([profX(y), y]);
  skinTop.push([44.5, 92]);
  const A = [...skinTop, ...NASAL_TOP, ...dense(WALL, false, 4).slice(1), [420, 340], [420, -58]];
  up.poly(A, 0, flat(CUT), M0);
  up.grid(skinTop.length, 4, rim(skinTop, 3, .2, [RIM, CUT], -1));
  const wallD = dense(WALL, false, 5); up.grid(wallD.length, 4, rim(wallD, 2.6, .2, [MUC, CUT], 1));
  const nasD = dense(NASAL_TOP, false, 5); up.grid(nasD.length, 4, rim(nasD, 2.2, .2, [MUC, CUT], 1));
  for (let i = 0; i < 9; i++) {      // nyakcsigolyák: csak halvány jelzés
    const y0 = 74 + i * 29, P = dense([[207, y0], [222, y0 - 1.5], [238, y0], [239.5, y0 + 11], [238, y0 + 23], [222, y0 + 22], [207, y0 + 23], [208.5, y0 + 11]], true, 4);
    up.poly(P, .25, [BON, CUT, .38, 1], M0);
  }
  up.poly(dense(BONE, true, 4), .3, flat(BON), M0);
  up.poly(dense(UP_TOOTH, true, 4), .5, flat(TOOTH, .97), [.5, .02, 0, 0]);
  const caps = up.i.length, farFrom = up.n;
  // üregek hátsó fala (távoli fél)
  const shell = (bag, top, bot, dep, sh, cup) => bag.grid(26, 15, (i, j) => { const a = top[i], b = bot[i], f = j / 14 * PI / (cup ? 2 : 1), c = cup ? sin(f) : (1 - cos(f)) / 2, X = lerp(a[0], b[0], c), Y = lerp(a[1], b[1], c), z = -min(dep(i / 25) * max(0, cup ? cos(f) : sin(f)) ** .7, zLim(X, Y)); return [X, Y, z, [CAV, MUC, sh(i / 25, c), 1 - .1 * sin(f)], [.3, .10, 0, 0]]; });
  const zLim = (x, y) => { if (y > 184) return 60; let a = 0, b = faceW(y) * .98; if (profX(y) > x - 5) return 0; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (faceX(y, m) < x - 5) a = m; else b = m; } return a; };      // meddig fér el az arcbőr mögött
  const re = (P, n) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return Array.from({length: n}, (_, i) => { const l = i / (n - 1) * L[L.length - 1]; let k = 1; while (k < P.length - 1 && L[k] < l) k++; const t = (l - L[k - 1]) / (L[k] - L[k - 1] || 1); return [lerp(P[k - 1][0], P[k][0], t), lerp(P[k - 1][1], P[k][1], t)]; }); };
  shell(up, re([[79, 100], [118, 80], [182, 80]], 26), re([[79, 158], [96, 176], [118, 192], [182, 206]], 26), u => lerp(41, 55, sst(0, .3, u)) * lerp(1, .36, sst(.72, 1, u)), (u, c) => .05 + .2 * u * (1 - c));      // szájüreg
  shell(up, re([[204, 70], [204, 340]], 26), re([[160, 84], [172, 200], [166, 340]], 26), u => 27, (u, c) => .16 + .22 * exp(-(((c - .3) / .25) ** 2)));       // garat, gége
  up.grid(40, 26, (i, j) => {                                                      // orrüreg az orrkagylókkal
    const u = i / 39, w = j / 25, x = lerp(51, 198, u), y0 = tab([[42, 92], [54, 74], [68, 63], [90, 54], [120, 49], [152, 50], [178, 57], [198, 70]], x), y1 = tab([[42, 94], [64, 95], [92, 90], [120, 85], [160, 86], [198, 92]], x), y = lerp(y0, y1, w);
    const con = sst(.12, .3, u) * (1 - sst(.70, .86, u)), wv = w * 3 + .1 - .35 * u, b = max(0, sin((wv - Math.floor(wv)) * PI)) ** .6;
    const z = -20 * sin(clamp(w * 1.02) * PI) ** .5 * sin(clamp(u * .9 + .08) * PI) ** .35 + con * b * 7;
    return [x, y, z - .5, [CAV, MUC, .34 + .5 * con * b, 1], [.35, .10, 0, 0]];
  });
  up.grid(5, 15, (i, j) => { const a = j / 14 * 2 * PI, q = i / 4, y = 90.8 + sin(a) * 2.1 * q - cos(a) * q * .7, z = 9 + cos(a) * 5 * q; return [faceX(y, z) - .5 - .4 * (1 - q), y, -z, [CAV, SKIN, q ** 4, .8], [.05, .05, 0, 0]]; });      // orrlyuk
  const auf = arch(ARCH_U), alf = arch(ARCH_L);
  const upPos = teeth(up, UPPER, auf, 1);
  gumArch(up, UPPER, upPos, auf, 1, {n: 13, fn: (x, y, z, r, a) => {
    const xs = lerp(83, 162, a ** 1.05), X = lerp(x, xs, r), Z = lerp(z, 0, r), yy = lerp(y, roof2(X, Z), sst(0, .3, r)) + sst(.25, .5, r) * .5 * sin(X * .8) * exp(-(((X - 94) / 9) ** 2));
    return [X, yy, Z, [MUC, GUM, .5 * (1 - r), lerp(.96, .86, a)], [.5, .10, 0, 0]];
  }});
  const farTo = up.i.length; up.mirror(farFrom, caps);
  const upM = add(up.geo(), flesh); upM.userData = {caps, farTo, all: up.i.length};

  // ----- állkapocs (merev, forog) -----
  const cupZ = u => lerp(40, 53, sst(0, .3, u)) * lerp(1, .6, sst(.75, 1, u));
  jaw.poly(dense(MAND, true, 4), .3, flat(BON), M0);
  jaw.poly(dense(LO_TOOTH, true, 4), .5, flat(TOOTH, .97), [.5, .02, 0, 0]);
  const jc = jaw.i.length, jn = jaw.n, loPos = teeth(jaw, LOWER, alf, -1);
  gumArch(jaw, LOWER, loPos, alf, -1, {n: 7, fn: (x, y, z, r, a) => { const xs = lerp(90, 170, a), X = lerp(x, xs, r), Z = lerp(z, 0, r); return [X, y + 26 * sin(r * PI / 2) ** .8, Z, [MUC, CAV, .7 * r, .92], [.5, .08, 0, 0]]; }});
  shell(jaw, re([[80, 128], [118, 128], [180, 128]], 26), re([[80, 172], [92, 180], [125, 184], [180, 204]], 26), u => cupZ(u), (u, c) => .05 + .1 * c, 1);      // alsó áthajlás
  const jf = jaw.i.length; jaw.mirror(jn, jc);
  const neckB = new Bag(T); neckB.grid(2, 25, (i, j) => { const a = (j / 24 - .5) * PI * .96; return [188 - 66 * cos(a), i ? 345 : 170 - 95 * sst(.55, .8, abs(sin(a))), 98 * sin(a), [SKIN, LIP, .12, .74], [.05, .08, 0, 0], j * .3, i * 5]; });
  const neck = add(neckB.geo(), skinMat);                       // nyak hátul: csak szemből kell
  const plB = new Bag(T), PLY = 128.5;
  plB.grid(40, 5, (i, j) => { const u = i / 39, w = j / 4, xi = lerp(80, 180, u), zi = min(cupZ(u), zLim(xi, 128)), zo = u < .5 ? lerp(47, 103, (u * 2) ** .7) : 103, xo = u < .5 ? faceX(PLY, zo) + .6 : lerp(faceX(PLY, 103), 205, u * 2 - 1); return [lerp(xi, xo, w), PLY, -lerp(zi, zo, w), [CUT, j === 4 ? RIM : j ? CUT : MUC, 1, 1], M0]; });
  plB.mirror(0, 0); const plate = add(plB.geo(), flesh); plate.position.set(PX - CX, CY - PY, 0); plate.geometry.translate(CX - PX, PY - CY, 0);
  const jawM = add(jaw.geo(), flesh); jawM.position.set(PX - CX, CY - PY, 0); jawM.geometry.translate(CX - PX, PY - CY, 0); jawM.userData = {caps: jc, farTo: jf, all: jaw.i.length};

  // ----- mozgó hálók -----
  const dyn = (nv, ni, material) => { const g = new T.BufferGeometry(), a = (n, s) => { const b = new T.BufferAttribute(new Float32Array(nv * s), s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    const o = {pos: a('position', 3), nor: a('normal', 3), uv: a('uv', 2), pal: a('aPal', 4), mat: a('aMat', 4)}; o.idx = new T.BufferAttribute(new Uint16Array(ni), 1); o.idx.setUsage(T.DynamicDrawUsage); g.setIndex(o.idx); o.g = g; o.mesh = add(g, material); return o; };
  const gridIdx = (o, nu, nv) => { const A = o.idx.array; let k = 0; for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j; A[k++] = a; A[k++] = a + nv; A[k++] = a + 1; A[k++] = a + 1; A[k++] = a + nv; A[k++] = a + nv + 1; } };
  // rácsháló normálisai: du × dv
  function normals(o, nu, nv, wrapU, wrapV, i0 = 0, i1 = nu) {
    const P = o.pos.array, Q = o.nor.array;
    for (let i = i0; i < i1; i++) for (let j = 0; j < nv; j++) {
      const ia = i ? i - 1 : wrapU ? nu - 2 : 0, ib = i < nu - 1 ? i + 1 : wrapU ? 1 : i, ja = j ? j - 1 : wrapV ? nv - 2 : 0, jb = j < nv - 1 ? j + 1 : wrapV ? 1 : j;
      const a = (ia * nv + j) * 3, b = (ib * nv + j) * 3, c = (i * nv + ja) * 3, d = (i * nv + jb) * 3, q = (i * nv + j) * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = sqrt(x * x + y * y + z * z) || 1; Q[q] = x / l; Q[q + 1] = y / l; Q[q + 2] = z / l;
    }
  }
  const setPal = (o, k, p, m, u = 0, v = 0) => { o.pal.array.set(p, k * 4); o.mat.array.set(m, k * 4); o.uv.array[k * 2] = u; o.uv.array[k * 2 + 1] = v; };

  // arc: oszlopok (NC + 1) × sorok (SK_ROWS)
  const skin = dyn((NC + 1) * SK_ROWS, NC * (SK_ROWS - 1) * 6, skinMat); gridIdx(skin, NC + 1, SK_ROWS);
  const RS = new Float32Array((NC + 1) * SK_ROWS * 5);          // nyugalmi x, y, z, állkapocssúly, ajakkövetés
  const pt = [0, 0, 0];
  const wJaw = (y, z) => sst(lerp(119, 104, sst(20, 70, z)), lerp(143, 168, sst(20, 70, z)), y) * (1 - sst(184, 230, y));
  {
    const v0 = pose(0, {g: 0}, 'rest'); lipSetup(v0);
    for (let c = 0; c <= NC; c++) {
      const far = c <= HC, q = far ? c / HC * 2 : (NC - c) / HC * 2, sg = far ? -1 : 1;
      lipPt(q, NL - 1, pt);
      const y0 = pt[1], z0 = pt[2], a = q * PI / 2, up1 = q <= 1;
      const yo = 118 - (up1 ? 158 * max(0, cos(a)) ** .6 : -215 * max(0, -cos(a)) ** .6), zo = faceW(yo) * .985 * sin(a) ** .45;
      const X0 = faceX(y0, z0), line = []; let L = 0;
      for (let i = 0; i <= 240; i++) { const t = i / 240, y = lerp(y0, yo, t), z = lerp(z0, zo, t), x = faceX(y, z); if (i) { const p = line[i - 1]; L += hypot(x - p[0], y - p[1], z - p[2]); } line.push([x, y, z, L]); }
      let k = 0;
      for (let r = 0; r < NSK; r++) {
        const u = (r + 1) / NSK, s = L * (.34 * u + .66 * u * u); while (k < 239 && line[k + 1][3] < s) k++;
        const A0 = line[k], B0 = line[k + 1], t = clamp((s - A0[3]) / (B0[3] - A0[3] || 1)), y = lerp(A0[1], B0[1], t), z = lerp(A0[2], B0[2], t), d = s;
        const bl = exp(-((d / 5) ** 2)), x = lerp(A0[0], B0[0], t) + (pt[0] - X0) * bl;
        const fix = lerp(sst(86, 108, y), 1, sst(12, 56, z)), fall = exp(-((d / 24) ** 2)) * fix;
        const o = (c * SK_ROWS + NL + r) * 5; RS[o] = x; RS[o + 1] = y; RS[o + 2] = z * sg; RS[o + 3] = wJaw(y, z); RS[o + 4] = fall;
        const red = .16 * exp(-((d / 16) ** 2)) + .10 * gau(y, z, 84, 8, 10, 14) + .07 * gau(y, z, 110, 70, 22, 24);
        setPal(skin, c * SK_ROWS + NL + r, [SKIN, LIP, red, 1 - .26 * gau(y, 0, 190, 0, 11, 1)], [.16, .10, 0, 0], z * .03, y * .03);
      }
      const o = (c * SK_ROWS + NL - 1) * 5; RS[o] = pt[0]; RS[o + 1] = pt[1]; RS[o + 2] = pt[2] * sg; RS[o + 3] = wJaw(pt[1], pt[2]); RS[o + 4] = 1;
      for (let r = 0; r < NL; r++) { const t = r / (NL - 1); setPal(skin, c * SK_ROWS + r, r <= KE - 2 ? [CAV, MUC, .3 + .5 * r / KE, .9] : [LIP, SKIN, .55 * sst(.90, 1.01, t), lerp(.86, 1, sst(.35, .6, t))], [r < KE - 1 ? .4 : lerp(.5, .2, sst(.5, 1, t)), r < KE - 1 ? .08 : .14, exp(-(((r - KE - .6) / 1.7) ** 2)) * (1 - sst(.55, .95, up1 ? q : 2 - q)), up1 ? 0 : exp(-(((r - KE - .8) / 1.7) ** 2)) * (1 - sst(.4, .75, 2 - q))], c * .33, r * .028); }
    }
  }
  function updateSkin(v, full) {
    lipSetup(v); const P = skin.pos.array, jw = v[0], end = full ? NC : HC;
    for (let c = 0; c <= end; c++) {
      const far = c <= HC, q = far ? c / HC * 2 : (NC - c) / HC * 2, sg = far ? -1 : 1, b0 = c * SK_ROWS;
      for (let r = 0; r < NL; r++) { lipPt(q, r, pt); const k = (b0 + r) * 3; P[k] = pt[0] - CX; P[k + 1] = CY - pt[1]; P[k + 2] = pt[2] * sg; }
      const o = (b0 + NL - 1) * 5, [bx, by] = rot(RS[o], RS[o + 1], jw * RS[o + 3]), dx = pt[0] - bx, dy = pt[1] - by, dz = pt[2] * sg - RS[o + 2];
      for (let r = 0; r < NSK; r++) {
        const m = (b0 + NL + r) * 5, w = RS[m + 3], f = RS[m + 4], k = (b0 + NL + r) * 3; let x = RS[m], y = RS[m + 1];
        if (w > .001) [x, y] = rot(x, y, jw * w);
        P[k] = x + dx * f - CX; P[k + 1] = CY - y - dy * f; P[k + 2] = RS[m + 2] + dz * f;
      }
    }
    if (full) { const a = NC * SK_ROWS * 3; for (let i = 0; i < SK_ROWS * 3; i++) P[a + i] = P[i]; }
    normals(skin, NC + 1, SK_ROWS, full, false, 0, end + 1);
    if (!full) for (const c of [0, HC]) for (let r = 0; r < SK_ROWS; r++) skin.nor.array[(c * SK_ROWS + r) * 3 + 2] *= .1;
    skin.pos.needsUpdate = skin.nor.needsUpdate = true;
  }

  // vágott lapok: felső sziget (ajak + szájpad) és alsó rész (ajak + áll + nyak)
  const cap = dyn(900, 4200, flesh);
  function updateCaps(v) {
    const P = skin.pos.array, at = (c, r) => { const k = (c * SK_ROWS + r) * 3; return [P[k] + CX, CY - P[k + 1]]; };
    const bag = new Bag(T), jw = v[0], jr = (q, w = 1) => rot(q[0], q[1], jw * w);
    const edge = (E, sg) => { const f = rim(E, 2.8, .2, [RIM, CUT], sg); bag.grid(E.length, 4, (i, j) => { const q = f(i, j), l = 1 - sst(NL - KE + 1, NL - KE + 5, i); if (j < 2) q[3] = [RIM, LIP, l, 1]; return q; }); };
    const upO = []; for (let r = 0; r < SK_ROWS; r++) { const q = at(0, r); if (r >= NL && q[1] < 98) break; upO.push(q); }
    const roof = ROOF.slice(5, 12), B = [...upO, [56.2, 94.6], ...FLOORN, [162, 93.4], ...roof.slice(0, -1).reverse(), [77, 106.5], [70, 105]];
    bag.poly(B, 0, flat(CUT), M0);
    const ext = upO.slice(KE - 3); edge(ext, 1);
    const roofD = dense([[78.5, 108.5], ...roof], false, 5); bag.grid(roofD.length, 4, rim(roofD, 3, .4, [MUC, BON], -1, [.4, .05, 0, 0]));
    const loO = []; for (let r = 0; r < SK_ROWS; r++) loO.push(at(HC, r));
    const back = [[166, 345], [167, 262], [168.5, 238], [168, 222], [172, 208]];
    const under = [[168, 196], [150, 188], [128, 178]].map((q, i) => jr(q, [.2, .5, .7][i])), inn = [[100, 168], [88, 155], [83.5, 146.5], [79, 141], [73, 143.5]].map(q => jr(q));
    bag.poly([...loO, ...back, ...under, ...inn], 0, flat(CUT), M0);
    const lx = loO.slice(KE - 3); edge(lx, -1);
    const bk = dense(back, false, 4); bag.grid(bk.length, 4, rim(bk, 2.6, .2, [MUC, CUT], -1));
    // gégefő: pajzsporc, gyűrűporc, gégefedő
    bag.poly(dense([[152, 214], [158, 211], [161, 224], [161.5, 238], [156.5, 243], [151, 230]], true, 5), .3, flat(CART), M0);
    bag.poly(dense([[158, 250], [163, 247.5], [165, 254], [163.5, 262], [158.5, 262]], true, 5), .3, flat(CART), M0);
    cap.pos.array.set(bag.p); cap.uv.array.set(bag.uv); cap.pal.array.set(bag.c); cap.mat.array.set(bag.m); cap.idx.array.set(bag.i);
    const Q = cap.nor.array; for (let i = 0; i < bag.n; i++) { Q[i * 3] = 0; Q[i * 3 + 1] = 0; Q[i * 3 + 2] = 1; }
    cap.g.setDrawRange(0, bag.i.length); for (const k of ['pos', 'nor', 'uv', 'pal', 'mat', 'idx']) cap[k].needsUpdate = true;
  }

  // nyelv: bordák (NA) × gyűrű (NR + 1), 0 = felső középvonal, NR/2 = alsó középvonal, előbb a távoli fél
  const tng = dyn(NA * (NR + 1), (NA - 1) * NR * 6, tongueMat); gridIdx(tng, NA, NR + 1);
  // szemből: a nyelv érintkező része átdereng a fogakon (a bőr utána rajzolódik, az eltakarja)
  const xray = add(tng.g, new T.ShaderMaterial({vertexShader: 'attribute vec4 aMat; varying float h, u; void main() { h = aMat.z; u = uv.y / 1.3; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 uMark, uTng; uniform float uA; varying float h, u; void main() { float k = smoothstep(.02, .55, h); gl_FragColor = vec4(mix(uTng, uMark, k), max(k * .82, .24 * (1. - smoothstep(.8, 1.6, u))) * uA);\n#include <colorspace_fragment>\n}', uniforms: {uMark: uni.uMark, uTng: {value: uni.uPal.value[TONGUE]}, uA: {value: 0}}, blending: 5, blendSrcAlpha: 201, blendDstAlpha: 205, depthWrite: false, depthFunc: T.GreaterDepth, side: T.FrontSide}));
  xray.renderOrder = 1; skin.mesh.renderOrder = 2; neck.renderOrder = 2;
  let area0 = 0;
  function updateTongue(v, full, act) {
    tongueLines(v);
    const P = tng.pos.array, C = tng.pal.array, Mt = tng.mat.array, gr = v[7], side = v[8], tw = v[9];
    let ar = 0; for (let i = 1; i < NA; i++) ar += abs((topLine[i * 2] - botLine[i * 2 - 2]) * (topLine[i * 2 + 1] - botLine[i * 2 - 1]) - 0) * 0 + hypot(topLine[i * 2] - botLine[i * 2], topLine[i * 2 + 1] - botLine[i * 2 + 1]);
    if (!area0) area0 = ar; const vol = clamp(area0 / ar, .86, 1.14);         // állandó térfogat: laposabb nyelv szélesebb
    for (let i = 0; i < NA; i++) {
      const u = RIB[i].u, ax = topLine[i * 2], ay = topLine[i * 2 + 1], bx = botLine[i * 2], by = botLine[i * 2 + 1], mx = (ax + bx) / 2, my = (ay + by) / 2, hx = (ax - bx) / 2, hy = (ay - by) / 2, h = hypot(hx, hy) || 1e-3, nx = hx / h, ny = hy / h;
      const slim = lerp(tw, 1, sst(.8, 2.4, u)), wf = tab(W_FAR, u) * vol * slim, wn = tab(W_NEAR, u) * lerp(slim, 1, .5);
      const fs = sst(.3, 1.2, u) * (1 - sst(4.4, 5.6, u)), fg = sst(.35, 1.1, u) * (1 - sst(2.6, 4.2, u)), body = sst(1.2, 2.4, u);
      for (let j = 0; j <= NR; j++) {
        const f = j / NR * 2 * PI, c = cos(f), sn = sin(f), nearS = sn < -1e-6, k = (i * (NR + 1) + j), s = abs(sn), k3 = k * 3, k4 = k * 4;
        const wide = !nearS || full; let e = 0;
        if (c > 0 && wide) {
          const drop = h * (1 - c);
          if (side > 0) e += min(drop, 16) * side * .9 * fs * (1 - sst(.93, 1, s) * .5);
          else e += side * 8 * sst(.15, .95, s) * fs;
          e += gr * 5 * sst(.05, .62, s) * fg;
          e -= .9 * exp(-((s / .12) ** 2)) * sst(.4, 1.4, u) * (1 - sst(5, 6, u)) * (full ? 1 : 0);      // középső barázda
        }
        let x = mx + hx * c + nx * e, y = my + hy * c + ny * e, z = wide ? -(nearS ? -1 : 1) * wf * s ** .86 : wn * s ** .8;
        if (!wide) z *= lerp(1, sst(-1.02, -.1, c), body);
        let touch = 0;
        if (c > -.2 && wide && x > 74 && x < 172) { const r = roof2(x, z); if (y < r + .3) y = r + .3; touch = (1 - sst(.5, 2.4, y - r)) * (x > 76 ? 1 : 0); }
        P[k3] = x - CX; P[k3 + 1] = CY - y; P[k3 + 2] = z + (nearS ? .25 : 0);
        const melt = body * sst(.15, -.92, -0) * 0 + body * (1 - sst(-.95, -.15, c)) * .92;
        C[k4] = TONGUE; C[k4 + 1] = CUT; C[k4 + 2] = melt; C[k4 + 3] = lerp(1, .8, sst(8, 34, -z)) * lerp(1, .9, sst(5, 7, u)) * lerp(lerp(.80, .94, sst(1.5, 3, u)), 1, sst(-.45, .25, c));
        Mt[k4] = lerp(lerp(lerp(.12, .5, sst(1.6, 3, u)), .62, sst(-.1, .45, c)), .1, melt); Mt[k4 + 1] = lerp(.075, .03, melt); Mt[k4 + 2] = act ? exp(-(((u - act[0]) / act[1]) ** 2) / 2 * 1.4) * (full ? sst(-.3, .45, c) * (1 - .85 * sst(.72, .97, s)) : sst(-.25, .35, c)) : 0; Mt[k4 + 3] = touch;
      }
    }
    if (full) { const R = NR + 1; for (let pass = 0; pass < 2; pass++) for (let i = 1; i < NA - 1; i++) for (let j = 1; j < NR; j++) { const k = (i * R + j) * 4 + 3; Mt[k] = (Mt[k] * 2 + Mt[k - 4] + Mt[k + 4] + Mt[k - R * 4] + Mt[k + R * 4]) / 6; } }
    normals(tng, NA, NR + 1, false, true);
    if (!full) for (let k = 0, Q = tng.nor.array; k < NA * (NR + 1); k++) { const m = C[k * 4 + 2]; if (P[k * 3 + 2] > .2 && m > .01) { Q[k * 3] *= 1 - m; Q[k * 3 + 1] *= 1 - m; Q[k * 3 + 2] = lerp(Q[k * 3 + 2], 1, m); } }
    const Q = tng.nor.array; const tx = P[0] - P[(NR + 1) * 6], ty = P[1] - P[(NR + 1) * 6 + 1], tl = hypot(tx, ty) || 1; for (let j = 0; j <= NR; j++) { Q[j * 3] = tx / tl * .7; Q[j * 3 + 1] = ty / tl * .7; Q[j * 3 + 2] = .7 * -Math.sign(sin(j / NR * 2 * PI)); }
    for (const k of ['pos', 'nor', 'pal', 'mat']) tng[k].needsUpdate = true;
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j <= NR; j++) { const k = (i * (NR + 1) + j) * 2; tng.uv.array[k] = j / NR * 9; tng.uv.array[k + 1] = RIB[i].u * 1.3; }

  // lágy szájpad (ínyvitorla)
  const NVI = 18, NVJ = 17, vel = dyn(NVI * NVJ, (NVI - 1) * (NVJ - 1) * 6, flesh); gridIdx(vel, NVI, NVJ);
  for (let i = 0; i < NVI; i++) for (let j = 0; j < NVJ; j++) setPal(vel, i * NVJ + j, [MUC, CUT, .0, 1], [.5, .10, 0, 0], j * .2, i * .09);
  function updateVelum(t, full) {
    const Q = VEL_UP.map((a, i) => { const b = VEL_DOWN[i]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }), a = samp(Q.slice(0, 4), NVI), b = samp([Q[7], Q[6], Q[5], Q[4]], NVI), P = vel.pos.array;
    for (let i = 0; i < NVI; i++) { const s = i / (NVI - 1), th = sqrt(max(0, 1 - max(0, (s - .72) / .28) ** 2)), mx = (a[i][0] + b[i][0]) / 2, my = (a[i][1] + b[i][1]) / 2;
      for (let j = 0; j < NVJ; j++) { const f = j / (NVJ - 1) * 2 * PI, c = cos(f), sn = sin(f), w = sn > 0 || full ? lerp(33, 25, s) * lerp(1, .55, sst(.5, 1, s * t)) : 4.5, k = (i * NVJ + j) * 3;
        P[k] = mx + (a[i][0] - mx) * c * th - CX; P[k + 1] = CY - my - (a[i][1] - my) * c * th - (sn > 0 || full ? abs(sn) * 3 * t : 0); P[k + 2] = -sn * w * (sn > 0 || full ? 1 : th) + .3; } }
    normals(vel, NVI, NVJ, false, true); vel.pos.needsUpdate = vel.nor.needsUpdate = true;
  }

  // gégefedő és hangszalag
  const NEI = 10, NEJ = 13, epi = dyn(NEI * NEJ * 2, (NEI - 1) * (NEJ - 1) * 12, mat()); { gridIdx(epi, NEI, NEJ); const n = (NEI - 1) * (NEJ - 1) * 6, o = NEI * NEJ; for (let i = 0; i < n; i++) epi.idx.array[n + i] = epi.idx.array[i] + o; }
  for (let i = 0; i < NEI * NEJ; i++) { setPal(epi, i, [MUC, CUT, .25, 1], [.45, .06, 0, 0], i * .03, i * .01); setPal(epi, i + NEI * NEJ, [CART, RIM, .5, 1], [.5, .03, 1, 0], i * .03, i * .01); }
  function updateLarynx(rootX, voiced, open, wob) {
    const P = epi.pos.array, dx = clamp((rootX - 176) * .8, -2, 5), a = samp([[171.5, 212], [173 + dx * .4, 202], [177 + dx, 191], [182.5 + dx, 182.5]], NEI), b = samp([[176, 212], [178.5 + dx * .4, 202], [182 + dx, 192], [185 + dx, 184]], NEI);
    for (let i = 0; i < NEI; i++) for (let j = 0; j < NEJ; j++) { const f = j / (NEJ - 1) * 2 * PI, c = cos(f), sn = sin(f), s = i / (NEI - 1), mx = (a[i][0] + b[i][0]) / 2, my = (a[i][1] + b[i][1]) / 2, k = (i * NEJ + j) * 3; P[k] = mx + (a[i][0] - mx) * c - CX; P[k + 1] = CY - my - (a[i][1] - my) * c; P[k + 2] = sn > 0 ? -sn * 16 * sin(PI * lerp(.3, .85, s)) : -sn * 3 + .3; }
    // hangszalag: a túlsó oldali redő; zöngésnél középre zár és rezeg, zöngétlennél oldalra nyílik
    const z0 = -lerp(2.5, 13, open);
    for (let i = 0; i < NEI; i++) for (let j = 0; j < NEJ; j++) { const f = j / (NEJ - 1) * 2 * PI, s = i / (NEI - 1), k = (NEI * NEJ + i * NEJ + j) * 3, r = 3.6 * (.75 + .25 * sin(PI * s)); P[k] = lerp(167, 196, s) - CX; P[k + 1] = CY - GLOT[1] - r * cos(f) + wob * sin(PI * s) * 2.2; P[k + 2] = z0 - 9 * (1 - sin(f)) * .5 + (sin(f) > 0 ? 0 : 0); }
    normals(epi, NEI, NEJ, false, true);
    const o2 = {pos: {array: P.subarray(NEI * NEJ * 3)}, nor: {array: epi.nor.array.subarray(NEI * NEJ * 3)}}; normals(o2, NEI, NEJ, false, true);
    epi.pos.needsUpdate = epi.nor.needsUpdate = true;
  }

  // ----- szalagok -----
  const LV = 2600, lg = new T.BufferGeometry(), la = (n, s) => { const b = new T.BufferAttribute(new Float32Array(LV * s), s); b.setUsage(T.DynamicDrawUsage); lg.setAttribute(n, b); return b; };
  const lp = la('position', 3), lc = la('aCol', 4), ll = la('aLine', 4), li = new T.BufferAttribute(new Uint16Array(LV * 6), 1); li.setUsage(T.DynamicDrawUsage); lg.setIndex(li);
  const lines = add(lg, lineMat); lines.renderOrder = 5; let ln = 0, lk = 0;
  const camD = new T.Vector3(); { const V = VIEWS.oldal, a = V.yaw * RAD, b = V.pitch * RAD; camD.set(-sin(a) * cos(b), sin(b), cos(a) * cos(b)); }
  const lv = (x, y, z, c, a, u, v, m, ph) => { lp.array.set(plane ? [plane - CX, CY - y, x] : [x - CX + lift * camD.x, CY - y + lift * camD.y, z + lift * camD.z], ln * 3); lc.array.set([c[0], c[1], c[2], a], ln * 4); ll.array.set([u, v, m, ph], ln * 4); return ln++; };
  // szalag a pontokon át: P: [x, y, z?], W: félszélesség (szám vagy tömb), a vágás síkjában fekszik
  let lift = 0;                                                   // eltolás a kamera felé (nincs parallaxis)
  let plane = 0;                                                  // 0: a vágás síkja, >0: szemközti sík ennél az x-nél ([z, y] pontok)
  function strip(P, W, c, a, mode, ph, z = 2) {
    let u = 0; const n = P.length; if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const A = P[max(0, i - 1)], B = P[min(n - 1, i + 1)], l = hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / l, ny = (B[0] - A[0]) / l, w = Array.isArray(W) ? W[i] : W, al = Array.isArray(a) ? a[i] : a;
      if (i) u += hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const zz = P[i][2] ?? z, k = lv(P[i][0] + nx * w, P[i][1] + ny * w, zz, c, al, u, 1, mode, ph); lv(P[i][0] - nx * w, P[i][1] - ny * w, zz, c, al, u, -1, mode, ph);
      if (i) li.array.set([k - 2, k - 1, k, k, k - 1, k + 1], (lk += 6) - 6);
    }
  }
  // áramlás szalag tömör nyílheggyel a végén
  function airStrip(P, _, c, al, ph, W, noHead, noFade, hs = 1) {
    let n = P.length, cut = n - 1, L = 0; if (!noHead) while (cut > 1 && L < 9 * hs) { L += hypot(P[cut][0] - P[cut - 1][0], P[cut][1] - P[cut - 1][1]); cut--; }
    const B = P.slice(0, cut + 1); strip(B, W.slice(0, cut + 1), c, B.map((_, i) => al * (noFade ? 1 : clamp(i / 14))), 0, ph);
    if (!noHead) { const a = P[cut], b = P[n - 1]; strip([a, [lerp(a[0], b[0], .5), lerp(a[1], b[1], .5), a[2]], [b[0], b[1], a[2]]], [5.6 * hs, 2.9 * hs, .05], c, al, 2.9, 0); }
  }
  const colAir = [0, 0, 0], colVoice = [0, 0, 0], colMark = [0, 0, 0];
  const smooth = (P, k = 5) => dense(P, false, k);
  // levegő: a nyelv és a szájpadlás közti valódi rés közepén, a rés szélességével
  function airPath(v, blockAt) {
    const pts = [[184, 330], [184.5, 280], [185, 250], [185.5, 232]], W = [3.6, 3.6, 3.4, 2.8];
    for (const y of [214, 200, 184, 170, 156, 142]) { let r = 0; for (let i = 1; i < NA; i++) { const a = topLine[i * 2 - 1], b = topLine[i * 2 + 1]; if ((a - y) * (b - y) <= 0) r = max(r, topLine[i * 2]); } r = max(r || 176, y > 184 ? 184 : 0); const w = tab([[79, 191], [92, 196], [205, 196.5]], y); pts.push([(r + w) / 2, y]); W.push(clamp((w - r) * .26, 1.2, 3.6)); }
    const xs = [178, 169, 160, 150, 139, 128, 117, 107, 98, 91, 85, 80, 76]; let shut = false;
    for (const x of xs) { const ry = roofY(x), ty = topAt(x); if (blockAt && x < blockAt) { shut = true; break; } if (ty === null) continue; const g = ty - ry; if (g < .9) { shut = true; break; } const n = clamp(g * .32, .95, 3.6); pts.push([x, ry + min(g / 2, 9)]); W.push(n); }
    return {pts, W, shut};
  }
  function drawLines(st, v, th) {
    ln = lk = 0; const {snd: s, view, time} = st, side = view === 'oldal', ph = time * 34;
    if (st.view === 'fel') { lines.visible = false; return; }
    lines.visible = true;
    const lipU = lipC.U[KE], lipL = lipC.L[KE], ly = (lipU[1] + lipL[1]) / 2, gap = lipL[1] - lipU[1], front = min(lipU[0], lipL[0]);
    if (side) {
      const oral = st.air, nasal = st.nose;
      if (nasal > .02) {
        const P = smooth(NOSE_FLOW, 5), n = P.length, W = P.map(() => 3);
        airStrip(P, 3.4, colAir, nasal, ph, W);
      }
      if (oral > .02 || st.press > .02) {
        const a = airPath(v), al = max(oral, st.press); let {pts, W} = a;
        if ((!a.shut || s?.m === 'lat') && gap > .6 && oral > .02) {
          if (s && s.m === 'lat') { const i = pts.findIndex(q => q[0] < 155); pts = pts.slice(0, i); W = W.slice(0, i).map(w => min(w, 4)); }
          else {
            pts.push([70.5, lerp(roofY(72) + 4, ly, .5)]); W.push(clamp(gap * .22, 1, 4));
            if (v[5] > .5) { pts.push([64, 126.2], [54, 125.2], [40, 126], [24, 127]); W.push(1, 1.6, 2.6, 3.2); }
            else { pts.push([58, ly], [front - 6, ly + .5], [front - 18, ly + 1], [front - 30, ly + 1.5]); W.push(clamp(gap * .24, .9, 3.6), clamp(gap * .26, 1.2, 3.6), clamp(gap * .26, 1.7, 3.6), clamp(gap * .28, 2.2, 3.6)); }
          }
        }
        if (s?.place === 'lips' && oral < .02) { pts.push([70, 125.5], [63.5, ly]); W.push(1.6, 1.2); }
        let P = smooth(pts.map(q => [q[0], q[1]]), 4), n = P.length, w2 = P.map((_, i) => { const k = i / 4, a0 = min(W.length - 1, Math.floor(k)); return lerp(W[a0], W[min(W.length - 1, a0 + 1)], k - a0); });
        const out = oral > .02 && !a.shut && gap > .6 && s?.m !== 'lat';
        airStrip(P, 0, colAir, al, st.press > oral ? time * 10 : ph, w2, !out);
        if (s && s.m === 'lat' && oral > .02) {      // l: a levegő a nyelv széle mellett, oldalt jön ki
          const L0 = P[n - 1], Q = smooth([L0, [138, 107], [120, 116], [102, 123], [86, 127], [70, 129], [54, 131], [38, 133], [24, 134.5]], 5), z = i => tab([[0, 2], [5, 14], [10, 21], [15, 22], [20, 20], [25, 14], [40, 8]], i), m = Q.length;
          airStrip(Q.map((q, i) => [q[0], q[1], z(i)]), 0, colAir, oral, ph, Q.map(() => 2.6), false, 1);
        }
      }
      if (st.burst > .02) { const b = st.burst, r = (1 - b) * 22; for (const a of [-.42, 0, .42]) { const x0 = front - 5 - r * .8, L = 13, P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([x0 - cos(a) * (L * t + 4), ly + sin(a) * (L * t + 4 + r * .7)]); } strip(P, P.map((_, i) => i < 1 ? 1.2 : 2.6 * (1 - ((i - 1) / 5) ** 3)), colAir, min(1, b * 1.6), 2.9, 0); } }
      // zönge: hanghullám a gége előtt
      if (st.voice > .02) for (let k = 0; k < 3; k++) { const q = (time * 1.5 + k / 3) % 1, r = 9 + (st.still ? k * 8 + 2 : q * 25), al = st.voice * (st.still ? 1 - k * .22 : min(1, q * 5) * (1 - q) ** .8 * 1.2), P = []; for (let i = 0; i <= 14; i++) { const a = lerp(-.62, .62, i / 14); P.push([134 - cos(a) * r, GLOT[1] - 3 + sin(a) * r * 1.25]); } strip(P, P.map((_, i) => 1.7 * sqrt(max(0, 1 - ((i - 7) / 7.4) ** 2)) + .1), colVoice, min(1, al), 2.9, 0, 6); }
    }
    if (view === 'szemben') {
      plane = 40;
      if (st.nose > .02) for (const g of [-1, 1]) airStrip(smooth([[9.5 * g, 92], [10.5 * g, 98], [12 * g, 104], [14 * g, 111]], 6), 0, colAir, st.nose, ph, Array(19).fill(1.8), false, 1, .72);
      if (s?.m === 'lat' && st.air > .02) for (const g of [-1, 1]) airStrip(smooth([[21 * g, ly - 2], [28 * g, ly], [35 * g, ly + 4], [41 * g, ly + 11], [44 * g, ly + 21]], 6), 0, colAir, st.air, ph, Array(25).fill(1.8), false, 1, .72);
      if (s?.m === 'tril' && st.air > .02) for (const g of [-1, 1]) for (const k of [0, 1]) { const ym = (lipU[1] + lipL[1]) / 2 - 1; const P = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1; P.push([g * (7.5 + k * 4 + (1 - t * t) * 2.6 + (st.still ? 0 : sin(time * 44) * .8)), ym + t * (5 + k * 1.8)]); } strip(P, P.map((_, i) => 1.05 * sqrt(max(.02, 1 - ((i - 6) / 6.3) ** 2))), colMark, st.air, 2.9, 0); }
      if (s?.roof && s.at[0] < .7 && st.mark > .02 && !(s.m === 'stop' && st.burst > .02)) {      // nyelvhegy fel: a felső fogak mögé
        const y0 = lipL[1] - 6, y1 = lipU[1] + 2.5, k = (y0 - y1) * .5; strip([[0, y0 - 1], [0, y1 + k]], 1.5, colMark, st.mark, 2.9, 0); strip([[0, y1 + k + .5], [0, y1 + k * .5], [0, y1]], [5, 2.6, .05], colMark, st.mark, 2.9, 0);
      }
      plane = 0;
    }
    if (side && s?.m === 'tril' && st.air > .02) for (const k of [0, 1]) { const [tx, ty] = topU(0), P = []; for (let i = 0; i <= 10; i++) { const a = lerp(.35, 1.5, i / 10), R = 11 + k * 5; P.push([tx + 9 - cos(a) * R * 1.05, ty + 1 + sin(a) * R]); } strip(P, P.map((_, i) => 1.1 * sqrt(max(.02, 1 - ((i - 5) / 5.3) ** 2))), colMark, st.air, 2.9, 0, 4); }
    // célfolt
    if (st.mark > .02 && s && side) {
      lift = 24;
      const pul = 1 + .16 * st.pulse;
      const roofPad = (x1, x2, al) => { const P = []; for (let i = 0; i <= 16; i++) { const x = lerp(x1, x2, i / 16), a = roofY(x - .5), b = roofY(x + .5), n = hypot(1, b - a), e = 1.1; P.push([x - (b - a) / n * -e, a / 2 + b / 2 + 1 / n * e * -.2]); } strip(P, P.map((_, i) => 2.7 * pul * sqrt(max(.02, 1 - ((i - 8) / 8.2) ** 2 * .8))), colMark, al, 2, 0, 3); };
      if (s.roof) roofPad(...(st.second && s.pose2 ? (S.sz.pose === s.pose2 ? S.sz.roof : S.s.roof) : s.roof), st.mark);
      if (s.tip && !st.second) { }
      if (s.place === 'lips') { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([lerp(lipU[0] - 6, lipU[0] + 5, t), lipU[1]]); } strip(P, 2.4 * pul, colMark, st.mark, 2, 0, 3); if (gap > 3) { const Q = P.map(q => [q[0] - lipU[0] + lipL[0], lipL[1]]); strip(Q, 2.4 * pul, colMark, st.mark, 2, 0, 3); } }
      if (s.place === 'ld') { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([lerp(lipL[0] - 6, lipL[0] + 8, t), lipL[1] + .8 + 1.2 * abs(t - .5)]); } strip(P, 2.4 * pul, colMark, st.mark, 2, 0, 3); }
      if (s.place === 'throat') strip([[170, GLOT[1]], [183, GLOT[1]], [194, GLOT[1]]], 2.2 * pul, colMark, st.mark, 2, 0, 3);
    }
    lift = st.path > .02 ? 24 : 0;
    if (st.path > .02 && s?.at && side) {   // út: a nyelv aktív részétől a célig
      const [ax, ay] = topU(s.at[0]), [bx, by] = st.goal, mx = (ax + bx) / 2 - 5, my = (ay + by) / 2;
      const P = []; for (let i = 0; i <= 14; i++) { const t = i / 14, q = 1 - t; P.push([q * q * ax + 2 * q * t * mx + t * t * bx, q * q * ay + 2 * q * t * my + t * t * by]); }
      strip(P, 1.5, colMark, st.path, 1, 1.5, 3);
    }
    lift = 0;
    lp.needsUpdate = lc.needsUpdate = ll.needsUpdate = li.needsUpdate = true; lg.setDrawRange(0, lk);
  }

  // ----- egy képkocka -----
  let key = '';
  E.render = (st, W, H, theme) => {
    const v = st.pose, full = st.view !== 'oldal', top = st.view === 'fel', t0 = performance.now();
    const k2 = full + '|' + (st.snd?.id || '') + '|' + v.join();
    if (k2 !== key) {
      key = k2; updateSkin(v, full); cap.mesh.visible = !full; if (!full) updateCaps(v);
      updateTongue(v, full, st.snd?.at); updateVelum(v[6], full); jawM.rotation.z = v[0] * RAD;
    }
    updateLarynx(topU(6)[0], st.voice, 1 - st.vfold, st.wob);
    PAL.forEach((n, i) => uni.uPal.value[i].set(...lin(theme[n]))); uni.uMark.value.set(...lin(theme.mark)); colMark.splice(0, 3, ...lin(theme.mark)); colAir.splice(0, 3, ...lin(theme.air)); colVoice.splice(0, 3, ...lin(theme.voice));
    tongueMat.uniforms.uHot.value = st.view === 'szemben' && st.snd?.m === 'v' ? 0 : st.hot; tongueMat.uniforms.uTouch.value = st.view === 'fel' ? st.touch : 0; 
    uni.uDeep.value = st.view === 'szemben' ? 1 : 0; uni.uDark.value = lerp(.08, .20, clamp(v[1] * v[2] / 760)); uni.uIn.value = lerp(.30, 1, sst(60, 420, v[1] * v[2])); uni.uLip.value = CY - lipC.U[KE][1];
    skinMat.uniforms.uHot.value = st.snd?.place === 'lips' ? st.mark : 0; skinMat.uniforms.uTouch.value = st.snd?.place === 'ld' ? st.mark : 0; epi.mesh.visible = !full; neck.visible = st.view === 'szemben'; xray.visible = neck.visible && st.mark > .02 && !!st.snd?.roof; xray.material.uniforms.uA.value = st.hot * (st.near ?? 1); plate.visible = top; plate.rotation.z = v[0] * RAD; skinMat.uniforms.uClip.value = top ? 1 : 0; uni.uCut.value.set(cos(v[0] * RAD), sin(v[0] * RAD), 0); 
    const u = upM.userData, j = jawM.userData;
    upM.visible = !top; if (full) { upM.geometry.setDrawRange(u.caps, u.all - u.caps); jawM.geometry.setDrawRange(j.caps, j.all - j.caps); } else { upM.geometry.setDrawRange(0, u.farTo); jawM.geometry.setDrawRange(0, j.farTo); }
    vel.mesh.visible = !top;
    const per = (SK_ROWS - 1) * 6; skin.g.setDrawRange(top ? (NC / 4) * per : 0, (full ? top ? NC / 2 : NC : HC) * per);
    drawLines(st, v, theme);
    // kamera
    const V = {...VIEWS[st.view], ...st.cam}, asp = W / H, hh = max(V.h / 2, V.w / 2 / asp), D = hh / Math.tan(FOV / 2 * RAD), yw = V.yaw * RAD, pt2 = V.pitch * RAD;
    cam.aspect = asp; const tx = V.x - CX, ty = CY - V.y; cam.position.set(tx - D * sin(yw) * cos(pt2), ty + D * sin(pt2), V.z + D * cos(yw) * cos(pt2)); cam.lookAt(tx, ty, V.z); cam.updateProjectionMatrix();
    if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    renderer.info.reset(); renderer.render(scene, cam);
    E.stats = {tris: renderer.info.render.triangles, calls: renderer.info.render.calls, ms: performance.now() - t0};
  };
  return E;
}

// ---------- Idővonal ----------
for (const [id, s] of Object.entries(S)) s.id = id;
// felpattanás: a zár kinyílik (ajkaknál vagy a nyelvnél)
function released(s) {
  const v = s.pose.slice();
  if (s.place === 'lips') { v[1] = 12; v[0] += 1; return v; }
  const c = (s.roof[0] + s.roof[1]) / 2; v[1] += 3; v[0] += .8;
  for (let i = 0; i < 8; i++) { const k = 10 + i * 3; if (v[k + 2]) continue; const d = hypot(v[k] - c, (v[k + 1] - roofY(c)) * .8), f = max(0, 1 - d / 44); v[k + 1] += 13 * f; }
  return v;
}
for (const s of Object.values(S)) if (s.m === 'stop') s.rel = released(s);
const CH = {lip: [0, 6], vel: [6, 7], ton: [7, 34], lift: [34, 35]};
const evs = (s, a, b) => s.m === 'nas' ? ['nose', a, b] : ['air', a, b];
// egy hang teljes menete: nyugalom, felkészülés (célfolt előre), odaérés, tartás ~1 mp, elengedés/hang, nyugalom
function single(s, start) {
  const lipS = s.place === 'lips' || s.place === 'ld', vow = s.m === 'v', K = {lip: [[0, start]], vel: [[0, start]], ton: [[0, start]]}, ev = [], P = s.pose;
  let t1;
  if (lipS) { K.lip.push([.3, start], [.8, s.pre], [1.35, s.pre], [1.8, P]); K.vel.push([.3, start], [.8, P]); K.ton.push([.3, start], [.8, P]); t1 = 1.8; ev.push(['mark', .75, 1e9]); }
  else { K.lip.push([.3, start], [.9, P]); K.vel.push([.3, start], [.9, P]); const a = vow || s.m === 'h' ? 1.05 : 1.55; K.ton.push([a, start], [a + .6, P]); t1 = a + .6; ev.push(['mark', s.place === 'throat' ? 1.2 : .8, 1e9]); if (!vow && s.at) ev.push(['path', .95, a + .35]); }
  const h = t1 + (vow ? .55 : 1.05), D = vow ? (s.len > 1 ? 2 : .9) : s.m === 'aff' ? 1 : 1.4;
  const steps = [[.2, 0], [lipS ? t1 : .95, 1], [h, 2]];
  let end;
  if (s.m === 'stop') { K.lip.push([h, P], [h + .13, s.rel], [h + .75, s.rel]); K.ton.push([h, P], [h + .13, s.rel], [h + .75, s.rel]); ev.push(['press', t1 + .15, h + .02], ['burst', h + .04, h + .6]); if (s.v) ev.push(['voice', h - .45, h + .6]); end = h + .75; }
  else if (s.m === 'aff') { ev.push(['press', t1 + .15, h], ['second', h + .06, 1e9], ['air', h + .14, h + .14 + D]); K.lip.push([h, P], [h + .2, s.pose2], [h + .2 + D, s.pose2]); K.ton.push([h, P], [h + .2, s.pose2], [h + .2 + D, s.pose2]); if (s.v) ev.push(['voice', h - .35, h + .2 + D]); end = h + .2 + D; }
  else { ev.push(evs(s, h, h + D)); if (s.v) ev.push(['voice', h, h + D]); end = h + D; K.lip.push([end, P]); K.ton.push([end, P]); }
  K.vel.push([end, P]);
  for (const e of ev) if (e[2] === 1e9) e[2] = end + .1;
  for (const c in K) K[c].push([end + .55, REST]);
  const holds = [[0, .1], [.7, lipS ? 1.3 : t1 - .62], [t1 - .2, t1 + .3], [h, h + (s.m === 'stop' ? .22 : .5)], [end + .3, end + 1]];
  return {K, ev, holds, steps: [...steps, [end + .2, -1]], snd: [[0, s]], end: end + 1.1, h, t1, len: vow ? [h, h + D, s.len] : null};
}
// ha épp nem nyugalomban van (pl. újrajátszás a tartott pózból), előbb fél mp alatt visszatér nyugalomba
function fromPose(sc, start) {
  if (!start.some((x, i) => abs(x - REST[i]) > .6)) return sc;
  const d = .5, {K, ev, steps, holds, len} = sc; for (const c in K) { for (const f of K[c]) f[0] += d; K[c].unshift([0, start]); }
  for (const e of ev) { e[1] += d; e[2] += d; } for (const a of steps) a[0] += d; for (const a of holds) { a[0] += d; a[1] += d; } holds[0][0] = 0; if (len) { len[0] += d; len[1] += d; }
  sc.end += d; sc.h += d; sc.t1 += d; return sc;
}
// szó: hangok egymás után, az ajak kicsit előre dolgozik (koartikuláció)
function wordScore(list, start) {
  const K = {lip: [[0, start], [.25, start]], vel: [[0, start], [.25, start]], ton: [[0, start], [.25, start]]}, ev = [], steps = [], snd = [[0, list[0]]]; let t = .25;
  list.forEach((s, i) => {
    const tr = .2, a = t + tr, L = s.m === 'v' ? (s.len > 1 ? .52 : .3) : s.m === 'stop' ? .2 : s.m === 'aff' ? .16 : .24, b = a + L, P = s.pose;
    K.lip.push([max(t + .02, a - .07), P], [b - .04, P]); K.vel.push([a - .03, P], [b, P]); K.ton.push([a, P], [b, P]); steps.push([t + .08, i]); snd.push([t + .06, s]); ev.push(['mark', t + .06, b + .05]);
    t = b;
    if (s.m === 'stop') { K.ton.push([b + .07, s.rel]); if (s.place === 'lips') K.lip.push([b + .05, s.rel]); ev.push(['burst', b + .01, b + .22]); t += .07; if (s.v) ev.push(['voice', a, t]); }
    else if (s.m === 'aff') { K.lip.push([b + .06, s.pose2], [b + .22, s.pose2]); K.ton.push([b + .06, s.pose2], [b + .22, s.pose2]); ev.push(['second', b, b + .24], ['air', b + .03, b + .24]); if (s.v) ev.push(['voice', a, b + .24]); t += .24; }
    else { ev.push(evs(s, a - .08, b + .06)); if (s.v) ev.push(['voice', a - .1, b + .06]); }
  });
  for (const c in K) K[c].push([t + .1, K[c][K[c].length - 1][1]], [t + .55, REST]);
  const holds = [[0, .1], ...steps.map(([a]) => [a, a + .24]), [t + .3, t + .9]];
  return {K, ev, holds, steps: [...steps, [t + .3, -1]], snd, end: t + 1, word: 1};
}
const chan = (kf, t, out, [a, b]) => { let i = 0; while (i < kf.length - 1 && kf[i + 1][0] <= t) i++; const A = kf[i], B = kf[min(i + 1, kf.length - 1)], u = A === B ? 0 : ease((t - A[0]) / (B[0] - A[0])); for (let k = a; k < b; k++) out[k] = lerp(A[1][k], B[1][k], u); };
const env = (sc, name, t, f = .12) => { let r = 0; for (const [n, a, b] of sc.ev) if (n === name && t > a && t < b + f) r = max(r, min(1, (t - a) / f, (b + f - t) / f)); return r; };
function goalOf(s) { const v = s.pose; tongueLines(v); return topU(s.at[0]); }

// ---------- Beépítés ----------
const DEV = {dpr: 2};
let engP = null, eng = null, dead = false, raf = 0;
const mounts = new Set(), RM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : {matches: false};
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) { for (const m of mounts) m.dirty = true; wake(); } });
const hasGL = () => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } };
let glOK = null; const ready = () => glOK ??= hasGL();
function load() { return engP ||= import(LIB).then(T => { eng = createEngine(T); eng.onrestore = () => { for (const m of mounts) m.dirty = true; wake(); }; wake(); return eng; }).catch(e => { console.warn('szaj3d:', e); dead = true; for (const m of [...mounts]) m.fallback(); }); }
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
function tick(now) { raf = 0; let on = false; for (const m of mounts) on = m.frame(now) || on; if (on) wake(); }

const CSS = '.szaj3d{position:relative;display:block;width:100%;height:100%;min-height:0;overflow:hidden}.szaj3d>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.szaj3d-len{position:absolute;left:12px;bottom:12px;height:10px;border-radius:5px;overflow:hidden;background:color-mix(in srgb,var(--c) 26%,#fff)}.szaj3d-len i{display:block;height:100%;width:100%;border-radius:5px;background:var(--c);transform-origin:0 50%}';
class Szaj {
  constructor(el, key, o) {
    this.el = el; this.o = o; this.view = VIEWS[o.view] ? o.view : 'oldal'; this.slow = o.slow ? 2.5 : 1; this.theme = {...THEME, ...o.theme}; this.id = norm(key); this.pose = REST.slice(); this.step = -1;
    this.st = {}; this.dirty = true; this.vis = true;
    if (!document.getElementById('szaj3d-css')) { const c = document.createElement('style'); c.id = 'szaj3d-css'; c.textContent = CSS; document.head.append(c); }
    el.__szaj3d?.destroy(); el.__szaj3d = this;
    this.box = document.createElement('div'); this.box.className = 'szaj3d'; this.box.setAttribute('role', 'img'); this.cv = document.createElement('canvas'); this.box.append(this.cv); this.cx = this.cv.getContext('2d'); this.len = document.createElement('div'); this.len.className = 'szaj3d-len'; this.len.innerHTML = '<i></i>'; this.box.append(this.len); el.replaceChildren(this.box); this.label();
    if (!el.clientHeight) this.box.style.aspectRatio = '1.09';
    this.ro = new ResizeObserver(() => { this.dirty = true; wake(); }); this.ro.observe(this.box);
    this.io = new IntersectionObserver(e => { this.vis = e[e.length - 1].isIntersecting; this.dirty = true; wake(); }); this.io.observe(this.box);
    this.mode = 'poster'; mounts.add(this); load();
    if (o.autoplay !== false) this.play(o.slow);
  }
  get still() { return this.o.still ?? RM.matches; }
  label() { this.box.setAttribute('aria-label', 'Hogyan képezd: ' + steps(this.id).join(' ')); }
  // --- vezérlés ---
  play(slow, word = null) {
    this.word = word; this.hq = null;
    this.slow = slow ?? this.o.slow ? 2.5 : 1;
    this.until = 0; this.done?.(); this.score = this.word ? wordScore(this.word, this.pose.slice()) : fromPose(single(S[this.id], REST), this.pose.slice()); this.mode = 'play'; this.t = 0; this.last = 0; this.goal = null; this.dirty = true; wake();
    return new Promise(r => this.done = r);
  }
  stop() { this.word = null; this.mode = 'poster'; this.from = null; this.done?.(); this.done = null; this.emit(-1); this.dirty = true; wake(); }
  setKey(key, o = {}) { const id = norm(key); if (!id) return; this.word = null; this.id = id; this.label(); if (o.play === false && this.still) { this.stop(); this.snap(); } else if (o.play === false) { this.done?.(); this.done = null; this.from = this.pose.slice(); this.mt = 0; this.mode = 'poster'; this.dirty = true; wake(); } else return this.play(o.slow); }
  setView(v) { if (!VIEWS[v] || v === this.view) return; this.snap(); this.view = v; this.cam = null; this.dirty = true; wake(); }
  setTheme(t) { this.theme = {...this.theme, ...t}; this.dirty = true; wake(); }
  seek(t) { this.score = single(S[this.id], REST); this.goal = null; this.t = t; this.mode = 'seek'; this.dirty = true; wake(); }
  // egyetlen lépés mozgása (0, 1, 2), a végén megáll a pózban; a 3. lépés végigmegy
  toStep(i, slow) { if (!this.score || this.word) this.pose.set(REST); this.word = null; this.done?.(); this.slow = slow ? 2.5 : 1.4; const sc = this.score = single(S[this.id], REST); this.goal = null; this.t = i ? sc.steps[i][0] - .15 : 0; this.until = i < 2 ? sc.holds[i + 1][1] : 0; this.mode = 'play'; this.last = 0; this.hq = null; this.dirty = true; wake(); return new Promise(r => this.done = r); }
  // elforgatás a nézethez képest (fok)
  turn(yaw) { const v = VIEWS[this.view]; this.cam = {yaw: v.yaw + yaw}; this.dirty = true; wake(); }
  destroy() { mounts.delete(this); this.ro.disconnect(); this.io.disconnect(); this.done?.(); this.done = null; if (this.el.__szaj3d === this) { this.el.__szaj3d = null; this.el.replaceChildren(); } }
  fallback() { const {el, o, id} = this; this.destroy(); Object.setPrototypeOf(this, null); this.alt = flatMount(el, id, o); for (const k of ['play', 'stop', 'setKey', 'setView', 'setTheme', 'toStep', 'turn', 'destroy']) this[k] = (...a) => this.alt[k](...a); }
  emit(i) { if (i === this.step) return; this.step = i; const key = this.word?.[i]?.id || this.id; this.o.onStep?.(i, key); this.el.dispatchEvent(new CustomEvent('szaj3d:step', {detail: {key, step: i}, bubbles: true})); }
  snap() { if (!this.cv.width) return; const c = this.ghost ||= document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; c.getContext('2d').drawImage(this.cv, 0, 0); this.fade = performance.now(); }
  // --- állapot egy időpontban ---
  poster(s) { const hold = 1; return {air: s.m === 'nas' || s.m === 'stop' || s.m === 'aff' ? 0 : 1, nose: s.m === 'nas' ? 1 : 0, press: s.m === 'stop' || s.m === 'aff' ? .9 : 0, burst: 0, voice: s.v ? 1 : 0, mark: hold, path: 0, second: 0}; }
  frame(now) {
    if (!eng || eng.lost || !this.vis || document.hidden) return false;
    if (!this.box.isConnected) { if (this.was) this.destroy(); return false; } this.was = 1;
    const r = this.box.getBoundingClientRect(), dpr = min(window.devicePixelRatio || 1, DEV.dpr), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (W < 2 || H < 2) return false;
    const dt = this.last ? min(.05, (now - this.last) / 1000) : 0; let s = this.word && this.mode === 'play' ? null : S[this.id], st;
    if (this.mode === 'poster' && !this.dirty && !this.from && now - this.last < 32) return true;      // tartáskor elég 30 kép/mp
    this.last = now; const time = this.freeze ?? now / 1000;
    if (this.mode === 'play' || this.mode === 'seek') {
      const sc = this.score; if (this.mode === 'play') this.t += dt / this.slow; if (this.until && this.t >= this.until) { this.t = this.until; this.until = 0; this.mode = 'seek'; const d = this.done; this.done = null; d?.(); } let t = this.t;
      if (t >= sc.end && this.mode === 'play') { this.mode = 'poster'; if (this.still) this.snap(); else { this.from = this.pose.slice(); this.mt = 0; } this.word = null; const d = this.done; this.done = null; d?.(); this.o.onEnd?.(); }
      if (this.still && this.mode === 'play') {      // csökkentett mozgás: álló képek rövid átúszással
        let q = sc.holds[0]; for (const h of sc.holds) if (t >= h[0]) q = h; if (q !== this.hq) { this.hq = q; this.snap(); } t = q[1];
      }
      for (const c in CH) chan(sc.K[c === 'lift' ? 'lip' : c], t, this.pose, CH[c]);
      if (!s) for (const [a, q] of sc.snd) if (t >= a) s = q;
      st = {}; for (const k of ['air', 'nose', 'press', 'voice', 'mark', 'path', 'second']) st[k] = env(sc, k, t, k === 'mark' ? .2 : .1);
      let b = 0; for (const [n, a, e] of sc.ev) if (n === 'burst' && t > a && t < e) b = 1 - (t - a) / (e - a); st.burst = b; st.second = st.second > .5;
      if (st.path > 0 && !this.goal) { this.goal = goalOf(s); }
      let stp = -1; for (const [a, i] of sc.steps) if (this.t >= a) stp = i; this.emit(stp);
    } else {
      st = this.poster(s); const tgt = s.pose;
      if (this.from) { this.mt = min(1, this.mt + dt / .6); const u = ease(this.mt); for (let i = 0; i < N; i++) this.pose[i] = lerp(this.from[i], tgt[i], u); for (const k of ['air', 'nose', 'press', 'voice', 'mark']) st[k] *= sst(.7, 1, this.mt); if (this.mt >= 1) this.from = null; }
      else this.pose.set(tgt);
    }
    let pose = this.pose, tap = 1; const sc = this.mode === 'poster' ? null : this.score, near = !sc ? 1 : this.word ? 0 : sst(sc.t1 - .12, sc.t1 + .1, this.t), live = !this.still && this.freeze === undefined;
    if (s.m === 'tril' && st.air > .3 && live) { const w = (sin(time * 2 * PI * 7) + 1) / 2 * st.air; pose = pose.slice(); pose[10] += .8 * w; pose[11] += 6.5 * w; pose[14] += 2.6 * w; pose[32] += 2 * w; tap = 1 - .75 * w; }
    Object.assign(st, {pose, snd: s, view: this.view, cam: this.cam, time: live ? time : 0, still: !live, vfold: st.voice, wob: st.voice * (live ? sin(time * 2 * PI * 9) : 0), pulse: live ? sin(time * 2 * PI * 1.4) : 0, hot: st.mark * tap, near, touch: st.mark, goal: this.goal || [0, 0], cam: this.cam, apart: 0});
    // hosszúság: rövid magánhangzó rövid sáv, hosszú magánhangzó háromszor olyan hosszú, a hang közben telik meg
    const ln = s.m === 'v' && !this.word && this.o.length !== false, L = this.len; L.hidden = !ln;
    if (ln) { L.style.setProperty('--c', this.theme.voice); L.style.width = s.len > 1 ? '84px' : '28px'; const q = this.score?.len; L.firstChild.style.transform = `scaleX(${this.mode === 'poster' ? 1 : q ? clamp((this.t - q[0]) / (q[1] - q[0])) : 0})`; }
    eng.render(st, W, H, this.theme);
    const {cv, cx} = this; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } else cx.clearRect(0, 0, W, H);
    cx.drawImage(eng.canvas, 0, 0);
    if (this.fade) { const a = 1 - (now - this.fade) / 260; if (a > 0) { cx.globalAlpha = a; cx.drawImage(this.ghost, 0, 0, W, H); cx.globalAlpha = 1; } else this.fade = 0; }
    this.dirty = false; this.n = (this.n || 0) + 1;
    return this.mode === 'play' || (this.mode === 'seek' && live) || !!this.from || !!this.fade || (this.mode === 'poster' && live);
  }
}
// tartalék WebGL nélkül: a 2D metszet (hangkepzes.js)
function flatMount(el, id, o) {
  let c = window.Artic?.mount(el, id, {slow: o.slow}); const re = k => { id = norm(k) || id; c = window.Artic?.mount(el, id, {slow: o.slow}); };
  return {play: s => { c?.play(s); return Promise.resolve(); }, stop: () => c?.stop(), setKey: re, setView() {}, setTheme() {}, turn() {}, toStep: () => { c?.play(true); return Promise.resolve(); }, destroy() { c?.stop(); el.replaceChildren(); }, flat: true};
}
const mount = (el, key, o = {}) => !norm(key) ? (el.replaceChildren(), {play: () => Promise.resolve(), stop() {}, setKey() {}, setView() {}, setTheme() {}, turn() {}, toStep: () => Promise.resolve(), destroy() {}}) : ready() && !dead ? new Szaj(el, key, o) : flatMount(el, norm(key), o);
// a lépések szövege a hangkepzes.js-ből (ott nincs külön függvény rá: egy leválasztott elembe rajzoltatjuk és kiolvassuk)
const stepC = {};
function steps(key) { const k = norm(key); if (!k) return []; if (stepC[k]?.length) return stepC[k]; if (!window.Artic) return []; const d = document.createElement('div'); window.Artic.mount(d, k)?.stop(); return stepC[k] = [...d.querySelectorAll('.artic-steps li span')].map(e => e.textContent); }
// szó hangjai egymás után; el nélkül a legutóbbi mountot használja
function playWord(list, o = {}) {
  const q = (Array.isArray(list) ? list : split(list)).map(k => S[norm(k)]).filter(Boolean), m = o.el?.__szaj3d || [...mounts].pop(); if (!q.length || !m) return Promise.resolve();
  if (o.onStep) m.o.onStep = o.onStep; return m.play(o.slow, q);
}
// magyar írott szó → hangok (kétjegyűek, hosszú kettőzött kétjegyűek: ssz → sz sz)
function split(w) { const out = []; w = String(w).toLowerCase().replace(/(c)cs/g, 'cscs').replace(/ssz/g, 'szsz').replace(/zzs/g, 'zszs').replace(/ggy/g, 'gygy').replace(/lly/g, 'lyly').replace(/nny/g, 'nyny').replace(/tty/g, 'tyty'); for (let i = 0; i < w.length;) { const g = ['dzs', 'cs', 'dz', 'gy', 'ly', 'ny', 'sz', 'ty', 'zs'].find(x => w.startsWith(x, i)) || w[i]; if (norm(g)) out.push(g); i += g.length; } return out; }

const Szaj3D = {mount, has: k => !!norm(k), key: norm, steps, playWord, split, theme: THEME, views: Object.keys(VIEWS), get stats() { return eng?.stats; }, _: {S, VIEWS, DEV, mounts, get eng() { return eng; }}};
if (typeof window !== 'undefined') window.Szaj3D = Szaj3D;
export default Szaj3D;
