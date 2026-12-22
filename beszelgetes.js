// Vezetett párbeszéd menete (logika). Egy forduló: {say, expect[], hint, model, reply, choices[]}.
// Sosem akad el: súgás, aztán választható válaszok, végül közösen mondott minta után megy tovább. Önellenőrzés: node beszelgetes.test.mjs
import {said, closeness, norm} from './nyelv.js';

export class Talk {
  constructor(script) { this.script = script; this.i = 0; this.miss = 0; this.good = 0; }
  get turn() { return this.script.turns[this.i]; }
  get over() { return this.i >= this.script.turns.length; }
  get help() { return ['', 'sugas', 'valasztas', 'minta'][Math.min(3, this.miss)]; }
  words() { const t = this.turn; return t ? [...(t.choices || []), ...(t.expect || []), t.model].filter(Boolean) : []; }
  // Elfogadott válasz: várt szó vagy választás elhangzott; mintánál elég a minta nagyobbik fele.
  accepts(heard) {
    const t = this.turn, h = norm(heard); if (!h) return false;
    if (!(t.expect || []).length || t.expect.includes('*')) return true;
    if ([...t.expect, ...(t.quiz ? [] : t.choices || [])].some(e => said(e, heard))) return true;   // quiz: csak egy jó válasz van
    if (this.miss < 2 || !t.model || t.quiz && !t.expect.some(e => said(e, t.model))) return false;
    const need = norm(t.model).split(' ').filter(w => w.length > 2), got = need.filter(w => h.includes(w)).length;
    return got >= Math.ceil(need.length / 2) || closeness(t.model, heard).sim >= .5;
  }
  hear(alts) {
    if (alts.some(a => this.accepts(a))) { const reply = this.turn.reply || ''; if (this.miss < 2) this.good++; this.next(); return {ok: true, reply}; }
    this.miss++; return {ok: false, help: this.help};
  }
  choose(c) { if (this.turn.quiz && c && !this.turn.expect.some(e => said(e, c))) { this.miss++; return {ok: false, help: this.help}; } const reply = this.turn.reply || ''; this.next(); return {ok: true, reply}; }
  next() { this.i++; this.miss = 0; }
}
