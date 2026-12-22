// tools/kep/forras/*.txt → tools/kep/lista.json (futtatás a repó gyökeréből: node tools/kep/epit.mjs)
import fs from 'node:fs'; import vm from 'node:vm';
const F='tools/kep/forras/', ctx={}; ctx.window=ctx; vm.createContext(ctx);
for (const f of ['words.js','jatekok.js','tartalom.js','jatekok2.js']) vm.runInContext(fs.readFileSync(f,'utf8')+(f==='words.js'?';window.GROUPS=GROUPS':''),ctx);
const M=JSON.parse(fs.readFileSync(F+'szereplok.json','utf8'));
const mac=s=>s.replace(/\{(\w+)\}/g,(m,k)=>M[k]??(()=>{throw Error('makró '+m)})());
const kepek={},id={}; const slug=w=>'k-'+w.replace('#','_').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9_]+/g,'-');
for (const f of fs.readdirSync(F).filter(f=>/^\d\.txt$/.test(f)).sort()) for (const l of fs.readFileSync(F+f,'utf8').split('\n')) {
  if(!l.trim()||l.startsWith('# '))continue; let [w,k,s]=l.split('|'); let mm=null; if(w[0]==='='){mm=w.slice(1).split(';').filter(Boolean); w='#m-'+mm[0].replace(/[^\p{L} ]/gu,'').split(' ').join('-').slice(0,40);} w=w.split(',');
  let i=slug(w[0]); while(kepek[i]) i+='2';
  s=s.replace(/^SWATCHW (.*)/,'one thick square patch of pure white gouache paint with visible brush strokes and rough dry-brush edges, on a mid-grey background').replace(/^SWATCH (.*)/,'one thick square patch of $1 paint, a single flat colour, visible brush strokes and rough dry-brush edges');
  if(k==='t'&&/\bhands?\b|finger/.test(s.replace(/hand (torch|brush|wheel|bell)/g,'')))k='e';
  kepek[i]={s:mac(s),k,w:w.filter(x=>x[0]!=='#'),...(mm&&{m:mm})}; w.forEach(x=>id[x]=i);
}
const ID=x=>id[x]||(()=>{throw Error('nincs '+x)})(), add=(i,k,v)=>((kepek[i][k]??=[]).includes(v)||kepek[i][k].push(v));
const e=new Map(fs.readFileSync(F+'emoji.txt','utf8').trim().split('\n').map(l=>l.split(' ')));
const words=[...ctx.GROUPS.flatMap(g=>g.cats).filter(c=>c.kind==='word').flatMap(c=>c.items),...ctx.TARTALOM.words.flatMap(c=>c.items)];
for (const i of words) if(i.e&&id[i.t]&&!/^\d+$/.test(i.e)&&!e.has(i.e)) e.set(i.e,i.t);
for (const [em,w] of e) add(ID(w),'e',em);
const mind=new Set(JSON.stringify([ctx.GROUPS,ctx.TARTALOM,ctx.JATEKOK2]).match(/\p{RGI_Emoji}/gv)); const hi=[...mind].filter(x=>!e.has(x)); if(hi.length)console.log('emoji kép nélkül:',hi.join(' '));
for (const l of fs.readFileSync(F+'mondat.txt','utf8').trim().split('\n')) {const [t,w]=l.split('='); add(ID(w),'m',t);}
const van=new Set(Object.values(kepek).flatMap(k=>k.m||[])); for (const v of ctx.TARTALOM.verbs) for (const i of v.items) if(!van.has(i.t)) console.log('ige kép nélkül',i.t);
const mondatok=new Set([...ctx.TARTALOM.phrases,...ctx.TARTALOM.verbs,...ctx.GROUPS.flatMap(g=>g.cats).filter(c=>c.kind==='sent')].flatMap(p=>p.items.map(i=>i.t))); for(const m of van) if(!mondatok.has(m)) console.log('nincs ilyen mondat',m);
const L={...JSON.parse(fs.readFileSync(F+'stilus.json','utf8')),kepek};
fs.writeFileSync('tools/kep/lista.json',JSON.stringify(L,null,0).replace(/("k-[^"]+":\{)/g,'\n$1')+'\n');
const n=k=>Object.values(kepek).filter(x=>x.k===k).length; console.log('kép',Object.keys(kepek).length,{t:n('t'),e:n('e'),j:n('j'),p:n('p')});
