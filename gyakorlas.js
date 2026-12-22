// Egy feladat menete, képernyő nélkül: minta, figyelés, lépcsős segítség, siker vagy kihagyás. Önellenőrzés: node gyakorlas.test.mjs
// A hangot (speak, listen, recordOnce, playBlob, canHear, buzz) és az időt kívülről kapja, így próbálható.
import {said, closeness, syllables, firstPart} from './nyelv.js';

// Hányadik eltévesztés után mit ad: az első hang, szótagonként lassan, együtt a száj képével, kétszer meghallgatva, végül barátságosan továbbléphet.
// Új szónál előbb a minta szól; amit már tud (first), azt előbb magától próbálja. (cook/research/terapia.md 4.5)
export const HELP = ['', 'eleje', 'lassan', 'egyutt', 'ismetel', 'elenged'];
const wait = ms => new Promise(r => setTimeout(r, ms));

// on(esemény, adat):
//   'minta'  {slow, syl}      szól a minta; syl: a kiemelt szótag sorszáma lassú mondásnál (-1: egyben)
//   'mik'    állapot          'var'|'figyel'|'beszel'|'pihen'|'tiltva'|'nincs'|'felvesz'|'visszajatszas'|'ki'
//   'ero'    0..1             'resz' szöveg (amit épp hall)
//   'majdnem' {heard, sim, bad}   nem ez a szó; bad: a cél elcsúszott hangjai
//   'segit'  fok (1..5)       'dontes'  a saját hangját visszahallgatta: Még egyszer vagy Tovább
//   'kesz'   {tries, cue, skipped, bad}
export class Proba {
  constructor(item, voice, on, {judge = item.track !== 'hang' && item.track !== 'szotag', sleep = wait, quiet = 12000, first = false, near = 0} = {}) {
    Object.assign(this, {item, voice, on, sleep, quiet, first, near, judge: judge && voice.canHear(), tries: 0, cue: 0, bad: [], over: false, turn: 0});
    this.syl = syllables(item.say || item.t);
  }
  get target() { return this.item.say || this.item.t; }
  async start() { this.t0 = Date.now(); if (this.first && this.judge) this.listen(); else await this.sample(); }

  // Minta, utána magától figyel. A lassú: szótagonként kiemelve, a hang végig egyben szól.
  async sample(slow = false) {
    const t = ++this.turn; this.quietStop(); this.on('mik', 'var');
    if (slow && this.syl.length > 1) this.walk(t); else this.on('minta', {slow, syl: -1});
    await this.voice.speak(this.target, {rate: slow ? .7 : 1, id: this.item.id});
    if (t !== this.turn || this.over) return;
    this.on('minta', null);
    if (this.judge) this.listen(); else if (!this.mirrored) { this.mirrored = true; await this.mirror(); } else this.on('mik', 'ki');   // betűnél az első felvétel magától indul
  }
  async walk(t) { const step = 260 + 90 * this.target.length / this.syl.length; for (let i = 0; i < this.syl.length && t === this.turn; i++) { this.on('minta', {slow: true, syl: i}); await this.sleep(step); } }

  // A nagy gomb. Szónál: figyelés be és ki. Betűnél, szótagnál vagy net nélkül: felvétel, visszahallgatás, minta.
  mic() { if (this.over) return; if (!this.judge) return this.mirror(); if (this.ear) { this.quietStop(); this.on('mik', 'ki'); } else { this.turn++; this.listen(); } }
  listen() {
    if (this.over) return; this.quietStop();
    this.ear = this.voice.listen({
      words: [this.target, ...(this.item.near || [])],
      onLevel: v => this.on('ero', v),
      onState: s => { if (['pihen', 'tiltva', 'nincs', 'net'].includes(s)) { this.ear = null; clearTimeout(this.timer); } if (s === 'net' || s === 'nincs') this.judge = false; this.on('mik', s); },   // felismerő nélkül felvétel és visszahallgatás marad
      onHeard: (alts, fin) => this.heard(alts, fin),
    });
    this.nudge();
  }
  quietStop() { clearTimeout(this.timer); if (this.ear) { this.ear = null; this.voice.stopListening(); } }
  // Hosszú csend: nem hiba, csak újra megszólal a minta (legfeljebb kétszer).
  nudge() { clearTimeout(this.timer); if ((this.nudged || 0) < 2) this.timer = setTimeout(() => { this.nudged = (this.nudged || 0) + 1; this.nudged > 1 || !this.first ? this.sample() : this.help(); }, this.quiet); }

  heard(alts, fin) {
    if (this.over || !this.ear) return; this.nudge();
    this.ms ??= Date.now() - this.t0;
    if (alts.some(a => [this.target, ...(this.item.accept || [])].some(t => said(t, a)))) return this.win();
    this.on('resz', alts[0]);
    if (!fin) return;
    this.tries++;
    const best = alts.map(a => closeness(this.target, a)).sort((a, b) => b.sim - a.sim)[0];
    if (best.sim >= .4) this.bad = best.bad;   // csak ha tényleg ezt próbálta: idegen beszédből nem tanul
    if (this.near && this.tries > 2 && best.sim >= this.near) { this.close = true; return this.win(); }   // csak ha a család az elnézőbb felismerést kérte
    this.on('majdnem', best); this.voice.buzz('nem'); this.help();
  }
  async help() {
    this.cue = Math.min(this.cue + 1, HELP.length - 1); const t = ++this.turn, live = () => t === this.turn && !this.over, k = HELP[this.cue];
    this.quietStop(); this.on('mik', 'var'); this.on('segit', this.cue);
    await this.sleep(700); if (!live()) return;
    if (k === 'eleje') { this.on('minta', {slow: false, syl: 0}); await this.voice.speak(this.target, {id: this.item.id, part: firstPart(this.target), sub: this.syl[0]}); if (!live()) return; this.on('minta', null); return this.listen(); }
    if (k === 'egyutt') { await this.sleep(900); if (!live()) return; }
    if (k === 'ismetel') { await this.voice.speak(this.target, {id: this.item.id}); if (!live()) return; await this.sleep(500); if (!live()) return; }
    await this.sample(k === 'lassan' || k === 'egyutt');
  }

  async mirror() {
    const t = ++this.turn; this.on('mik', 'felvesz');
    let r; try { r = await this.voice.recordOnce(this.item.track === 'mondat' ? 5000 : 3000, v => this.on('ero', v)); } catch { return this.on('mik', 'tiltva'); }
    if (t !== this.turn || this.over) return;
    if (!r.loud) return this.on('mik', 'halk');
    this.tries++; this.on('mik', 'visszajatszas'); await this.voice.playBlob(r.blob);
    if (t !== this.turn) return; this.on('minta', {slow: false, syl: -1}); await this.voice.speak(this.target, {id: this.item.id});
    if (t !== this.turn) return; this.on('minta', null); this.on('mik', 'ki'); this.on('dontes');
  }
  accept() { this.win(); }                    // önértékelés: „Jó lett"

  win() { if (this.over) return; this.end({skipped: false}); this.voice.buzz('jo'); }
  skip() { this.end({skipped: true}); }
  end(r) { if (this.over) return; this.over = true; this.turn++; this.quietStop(); this.on('mik', 'ki'); this.on('kesz', {tries: this.tries + (this.judge && !r.skipped ? 1 : 0), cue: this.judge ? Math.max(0, this.cue - 1) : 1, bad: this.bad, judged: !!this.judge, ms: this.ms, close: !!this.close, ...r}); }
  pause() { this.turn++; this.quietStop(); this.voice.hush?.(); this.on('minta', null); this.on('mik', 'ki'); }
  stop() { this.over = true; this.turn++; this.quietStop(); this.voice.hush?.(); }
}
