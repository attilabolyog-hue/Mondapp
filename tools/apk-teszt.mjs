// Az emulátoron futó WebView-hoz csatlakozik (adb forward tcp:9222), és megnézi, él-e az app és a natív híd.
const off = process.argv[2] === 'offline';
const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(p => p.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const w = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); w.get(m.id)?.(m); };
const ev = x => new Promise(r => { w.set(++id, m => r(m.result?.result?.value ?? m.result?.exceptionDetails?.exception?.description)); ws.send(JSON.stringify({id, method: 'Runtime.evaluate', params: {expression: x, awaitPromise: true, returnByValue: true}})); });
const info = {
  cim: await ev('document.title'), url: await ev('location.href'), szoveg: await ev('document.body.innerText.slice(0,200)'),
  hid: await ev('typeof Nativ'), szel: await ev('Nativ.szel()'), hang: await ev('Nativ.vanHang()'), online: await ev('Nativ.online()'), verzio: await ev('Nativ.verzio()'),
  webgl: await ev('!!document.createElement("canvas").getContext("webgl2")'), ua: await ev('navigator.userAgent'), teszt: await ev('window.onellenorzes ? window.onellenorzes() : "nincs"'),
};
console.log(JSON.stringify(info, null, 1)); ws.close();
if (info.hid !== 'object' || !info.szoveg || /hiba/i.test(info.teszt || '') || (off && info.online)) { console.log('HIBA'); process.exit(1); }
