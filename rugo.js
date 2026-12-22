// Rugós mozgás: bármikor megszakítható, a pillanatnyi helyről és sebességgel folytatja. response: mp, damping: 1 = nem leng túl.
const live = new Set(); let raf = 0, prev = 0;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(now) {
  const dt = Math.min(.05, (now - prev) / 1000 || .016); prev = now;
  for (const s of live) s.step(dt);
  raf = live.size ? requestAnimationFrame(frame) : 0;
}
export class Spring {
  constructor(x, draw, {response = .38, damping = 1, eps = .3} = {}) { Object.assign(this, {x, v: 0, goal: x, draw, response, damping, eps}); }
  set(x) { this.x = this.goal = x; this.v = 0; live.delete(this); this.draw(x); this.done?.(); this.done = null; return this; }
  to(goal, {v, response, damping} = {}) {
    this.goal = goal; if (v !== undefined) this.v = v; if (response) this.response = response; if (damping) this.damping = damping;
    if (calm()) { this.set(goal); return Promise.resolve(); }
    live.add(this); if (!raf) { prev = performance.now(); raf = requestAnimationFrame(frame); }
    this.done?.(); return new Promise(r => { this.done = r; });
  }
  step(dt) {
    const w = 2 * Math.PI / this.response, k = w * w, c = 2 * this.damping * w, n = Math.ceil(dt / .004), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (-k * (this.x - this.goal) - c * this.v) * h; this.x += this.v * h; }
    if (Math.abs(this.x - this.goal) < this.eps && Math.abs(this.v) < this.eps * 12) { this.x = this.goal; this.v = 0; live.delete(this); this.draw(this.x); const d = this.done; this.done = null; d?.(); } else this.draw(this.x);
  }
}
// Hol állna meg magától egy meglendített elem (px, px/mp).
export const project = (v, rate = .998) => v / 1000 * rate / (1 - rate);
export const rubber = (over, size, c = .55) => over * size * c / (size + c * Math.abs(over));
