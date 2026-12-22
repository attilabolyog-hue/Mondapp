// Szabad licencű képek: Microsoft Fluent Emoji 3D (MIT) a szavak emojijához, ARASAAC (CC BY-NC-SA) ahhoz, amihez nincs emoji.
// node tools/kepek-szabad.mjs <a @lobehub/fluent-emoji-3d csomag assets mappája>      → img/*.webp és img/lista.js
// Új szó képe: írd be a tools/arasaac.json-ba az arasaac.org képszámát (szó: szám) vagy egy emojit (szó: "🌳").
import fs from 'node:fs'; import vm from 'node:vm'; import {execFileSync} from 'node:child_process';
const A = process.argv[2].replace(/\/?$/, '/'), root = new URL('../', import.meta.url), R = f => new URL(f, root), ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['words.js', 'jatekok.js', 'tartalom.js', 'jatekok2.js']) vm.runInContext(fs.readFileSync(R(f), 'utf8') + (f === 'words.js' ? ';window.GROUPS=GROUPS' : ''), ctx);
const have = new Map(fs.readdirSync(A).map(f => [f.replace('.webp', '').replace(/-fe0f/g, ''), f])), code = e => [...e].map(c => c.codePointAt(0).toString(16).padStart(4, '0')).filter(c => c !== 'fe0f').join('-');
const pick = JSON.parse(fs.readFileSync(R('tools/arasaac.json'), 'utf8')), e = {}, w = {}; fs.mkdirSync(R('img'), {recursive: true});
const emoji = x => { const f = have.get(code(x)); if (!f) return null; fs.copyFileSync(A + f, R(`img/${code(x)}.webp`)); return e[x] = code(x); };
for (const x of new Set(JSON.stringify([ctx.GROUPS, ctx.TARTALOM, ctx.JATEKOK2]).match(/\p{RGI_Emoji}/gv))) if (!emoji(x)) console.log('nincs kép:', x);
for (const [t, id] of Object.entries(pick)) {
  if (typeof id === 'string') { w[t] = emoji(id) || console.log('nincs kép:', t, id); continue; }
  const out = R(`img/a${id}.webp`); w[t] = 'a' + id; if (fs.existsSync(out)) continue;
  const r = await fetch(`https://static.arasaac.org/pictograms/${id}/${id}_300.png`); if (!r.ok) { console.log('hiba', t, id); continue; }
  const tmp = R(`img/${id}.png`); fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp.pathname.slice(1), '-vf', 'scale=256:-1', '-c:v', 'libwebp', '-quality', '82', out.pathname.slice(1)].map(decodeURIComponent)); fs.unlinkSync(tmp);
}
fs.writeFileSync(R('img/lista.js'), `// Készítette: tools/kepek-szabad.mjs. e: emoji → fájl, w: szó → fájl\nwindow.KEPEK=${JSON.stringify({e, w})};\n`);
console.log('emoji', Object.keys(e).length, 'szó', Object.keys(w).length);
