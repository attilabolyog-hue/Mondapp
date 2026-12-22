// A hangok pózait a szaj3d.js-ből (a hangkepzes.js fonetikai normái) a renderelőnek JSON-ba írja.  node tools/szaj/pozok.mjs > tools/szaj/pozok.json
import {pathToFileURL} from 'node:url';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const semmi = () => ({matches: false, addEventListener() {}});
globalThis.window ??= globalThis; globalThis.matchMedia ??= semmi; globalThis.document ??= {addEventListener() {}, createElement: () => ({getContext: () => null, style: {}}), head: {append() {}}, hidden: false};
globalThis.addEventListener ??= () => {};
await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '../../szaj3d.js')));
const S = window.Szaj3D._.S, r = v => Array.from(v, x => Math.round(x * 1000) / 1000), ki = {};
for (const [k, s] of Object.entries(S)) ki[k] = {m: s.m, v: s.v, pose: r(s.pose), ...(s.pose2 && {pose2: r(s.pose2)}), ...(s.pre && {pre: r(s.pre)}), roof: s.roof, at: s.at, gap: s.gap, place: s.place};
process.stdout.write('{\n' + Object.entries(ki).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
