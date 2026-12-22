// A beszélgetés felhős esze: Cloudflare Worker a Workers AI ingyenes napi keretén. Nincs benne kulcs: a modellt az AI kötés adja.
// A kérést (mit hallott a telefon, előzmény) itt alakítja a modell nyelvére, ezért másra nem használható. Semmit nem tárol és nem naplóz.
// Kitelepítés: a felho mappában  npx wrangler deploy
import {uzenetek} from '../esz.js';

// Magyar próbán (2026-12-22, 43 kérdés) a Llama írt a legtermészetesebben, de egy válasza kb. 45 egység a napi 10 000-ből; a Gemma kb. 9, viszont néha rossz szót ír.
const JO = '@cf/meta/llama-3.3-70b-instruct-fp8-fast', KOZEP = '@cf/qwen/qwen3.8-27b', OLCSO = '@cf/google/gemma-4-26b-a4b-it';
const sorrend = hanyadik => hanyadik <= 100 ? [JO, KOZEP, OLCSO] : [OLCSO, JO];
const NEMGONDOL = {chat_template_kwargs: {enable_thinking: false}};   // a Qwen és a Gemma különben fél percig magában gondolkodik
const idore = (p, ms) => { let t; return Promise.race([p, new Promise((_, r) => { t = setTimeout(r, ms, new Error('lassú')); })]).finally(() => clearTimeout(t)); };
const HONNAN = /^https:\/\/(appassets\.androidplatform\.net|attilabolyog-hue\.github\.io)$|^http:\/\/localhost:\d+$/;
const PERC = 20, NAP = 600, volt = new Map();   // címenként ennyi kérés. ponytail: a számláló gépenként külön él; ha visszaélés lenne, Durable Object kell

function sok(ip, most = Date.now()) {
  const l = (volt.get(ip) || []).filter(t => most - t < 864e5); if (volt.size > 5000) volt.clear();
  if (l.length >= NAP || l.filter(t => most - t < 6e4).length >= PERC) return true; l.push(most); volt.set(ip, l); return false;
}
const szo = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
// Csak azt engedi át, amit vár: rövid szövegek, ismert szerepek.
export function rendez(b) {
  const hallott = (Array.isArray(b?.hallott) ? b.hallott : []).map(x => szo(x, 400)).filter(x => x.trim()).slice(0, 3); if (!hallott.length) return null;
  const mult = (Array.isArray(b.mult) ? b.mult : []).slice(-12).filter(m => m && /^(user|assistant)$/.test(m.role) && szo(m.content, 1)).map(m => ({role: m.role, content: szo(m.content, 1200)}));
  return {hallott, mult, rola: szo(b.rola, 800), mikor: szo(b.mikor, 90), hanyadik: Math.max(1, +b.hanyadik || 1)};
}

export default {
  async fetch(q, env) {
    const o = q.headers.get('origin') || '', H = {'access-control-allow-origin': HONNAN.test(o) ? o : 'null', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin'};
    const ki = (hiba, status) => Response.json({hiba}, {status, headers: H});
    if (q.method === 'OPTIONS') return new Response(null, {headers: H}); if (q.method !== 'POST' || !HONNAN.test(o)) return ki('innen nem', 403);
    if (+q.headers.get('content-length') > 40000) return ki('túl hosszú', 413); if (sok(q.headers.get('cf-connecting-ip') || '?')) return ki('túl sok kérés', 429);
    let k; try { k = rendez(await q.json()); } catch { } if (!k) return ki('hibás kérés', 400);
    for (const m of sorrend(k.hanyadik)) {
      try {
        const s = await idore(env.AI.run(m, {messages: uzenetek(k), stream: true, max_tokens: 500, temperature: .3, ...(m !== JO && NEMGONDOL)}), 8000);
        return new Response(s, {headers: {...H, 'content-type': 'text/event-stream', 'cache-control': 'no-store'}});
      } catch (e) { if (/neuron|4006|daily/i.test(e?.message)) return ki('elfogyott a mai keret', 429); }
    }
    return ki('a modell nem felel', 503);
  },
};
