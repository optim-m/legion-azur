// Robot de test. Cinq façons de choisir : mieux (toujours le bon côté), bon (8 fois sur 10), hasard, centre (ne touche à rien), pire.
import { Sim } from '../src/sim/sim.js';
import { getLevel, endless } from '../src/levels/gen.js';
import { makeRng } from '../src/core/rng.js';
import { WEAPONS } from '../src/data/weapons.js';
import { MULT } from '../src/data/elements.js';
import { gainRival, POIDS_RIVAL } from '../src/sim/calcul.js';

export const SKILLS = { mieux: { dt: 0.12, noise: 0.15, juste: 1, esquive: 1, power: 0.9 }, bon: { dt: 0.24, noise: 0.4, juste: 0.8, esquive: 0.85, power: 0.6 }, hasard: { dt: 0.24, noise: 0.4, juste: 0.5, esquive: 0.7, power: 0.5 }, centre: { dt: 1, noise: 0, juste: -1, esquive: 0, power: 0.3 }, pire: { dt: 0.24, noise: 0.4, juste: 0, esquive: 0.7, power: 0.5 } };
const PERK_RANK = ['midas', 'tempete', 'phenix', 'levee', 'fourche', 'renforts', 'berserk', 'arsenal', 'maitre_arme', 'jumeaux', 'recruteur', 'legion', 'cadence', 'calibre', 'cuirasse', 'cadavres', 'conversion', 'egide', 'critique', 'traverse', 'braise', 'arc', 'chasseur', 'cruaute', 'perceur'];
export class Bot {
  constructor(sim, skill, seed) { this.s = sim; this.k = SKILLS[skill]; this.r = makeRng(seed); this.t = 0; this.voie = {}; }
  act(dt) {
    const s = this.s; if (s.phase === 'autel') { const C = s.offer.cards; let b = 0, bs = 1e9; C.forEach((c, i) => { let k = PERK_RANK.indexOf(c.id); if (k < 0) k = 30; k += this.r() * (this.k.juste >= 0.8 ? 14 : 30); if (k < bs) { bs = k; b = i; } }); s.pick(b); return; }
    if (s.phase !== 'run' || (this.t -= dt) > 0) return; this.t = this.k.dt * (0.7 + 0.6 * this.r()); const q = s.squad, B = s.boss && s.boss.on;
    let thr = 0; for (const g of s.groups.values()) if (g.color === 'rouge' && !g.passe && !s.bloque(g) && Math.abs(g.z - q.z) < 16) thr += g.n; if (this.r() < this.k.power) { if (thr > q.count * 0.25 || B) s.usePower(); if (s.ult.charge >= 100 && (thr > q.count * 0.35 || B)) s.useUlt(); }
    if (q.weapons[1] && this.r() < 0.4 * this.k.power) { const f = this.famille(); if (f) { const a = this.eff(0, f), b = this.eff(1, f); if ((q.cur === 0 ? b / a : a / b) > 1.15) s.swap(); } }
    if (this.k.juste < 0) { s.setTarget(0); return; } this.route();
  }
  famille() { const c = {}; for (const e of this.s.enemies) if (!e.passe && Math.abs(e.z - this.s.squad.z) < 30) c[e.fam] = (c[e.fam] || 0) + e.hp; let b = null, m = 0; for (const f in c) if (c[f] > m) { m = c[f]; b = f; } return b; }
  eff(i, fam) { const w = this.s.squad.weapons[i], d = WEAPONS[w.id]; return (fam === 'boss' || fam === 'structure' ? d.phiB : d.phi) * ((MULT[d.el][fam] || 1) / (MULT[d.el].leger || 1)) * (1 + 0.09 * w.lvl); }
  route() {
    const s = this.s, q = s.squad, lim = s.width / 2 - q.halfW, k = this.k;
    for (const f of s.forks) { // le choix se fait une fois, en approchant du muret
      if (f.pris || f.z - q.z > 26) continue; if (f.z - q.z > 5 && s.traps.some((t) => t.part > 0 && t.z > q.z - 0.5 && t.z < f.z - 3)) break; /* un piège d'abord, le choix ensuite */ if (this.voie[f.id] === undefined) { let g = s.prevoir(f.G), d = s.prevoir(f.D); if (s.rival) { g -= gainRival(s.rival.n, f.D) * POIDS_RIVAL; d -= gainRival(s.rival.n, f.G) * POIDS_RIVAL; } this.voie[f.id] = (this.r() < k.juste ? g >= d : g < d) ? -1 : 1; } s.setTarget(this.voie[f.id] * 3.7 + (this.r() - 0.5) * k.noise); return;
    }
    if (q.cote) { s.setTarget(q.cote * 3.75); return; }
    let best = -1e9, bx = q.x; for (let i = 0; i < 13; i++) {
      const x = -lim + (2 * lim * i) / 12, lo = x - q.halfW, hi = x + q.halfW, L = hi - lo + 0.1, ov = (c, w) => Math.max(0, Math.min(hi, c + w) - Math.max(lo, c - w)) / L; let v = -Math.abs(x - q.x) * 0.06 - Math.abs(x) * 0.02;
      for (const t of s.traps) { if (!(t.part > 0) && !t.nappe) continue; const dz = t.z - q.z, vu = 9 + (t.vz ? 9 : 0); if (dz < -(q.cr || 0) - 0.5 || dz > vu || (t.nappe && t.w > 12)) continue; if (dz < -0.5) continue; let cx = t.x; if (t.amp) { const dt = dz / s.level.speed; cx = t.x0 + Math.sin(((s.time + t.ph + dt) / t.per) * 6.283) * t.amp; } if (((t.id * 37) % 100) / 100 < k.esquive) v -= ov(cx, t.w / 2) * (t.nappe ? 6 : 30 * t.part); }
      for (const z of s.zones) { if (['feu', 'acide', 'anneau', 'gelzone'].includes(z.kind)) continue; const w = z.w ? z.w / 2 : z.r, l = z.l ? z.l / 2 : z.r; if (z.z + l + (z.vz ? 11 : 1) < q.z - q.len || z.z - l - (z.vz ? 11 : 1) > q.z) continue; if (((z.id * 37) % 100) / 100 < k.esquive) v -= ov(z.x, w) * 20; }
      for (const c of s.crates) { const dz = c.z - q.z; if (dz < 0 || dz > 24) continue; const o = ov(c.x, c.hw); if (o > 0) v += (c.n > q.count * 0.75 ? -8 : c.content.t === 'arme' ? 3 : (c.content.n || 0) > c.n * 0.6 ? 4 : -2) * o; }
      for (const g of s.groups.values()) { if (g.color === 'gris') { const dz = g.z - q.z; if (dz > -1 && dz < 14 && ov(g.x, g.l) > 0.1) v += 7; } else if (!g.passe && !g.finale && !g.suit && g.z > q.z - 1 && g.z - q.z < 28) v -= ov(g.x, g.l) * 14; }
      for (const g of s.gates) { const dz = g.z - q.z; if (g.ouvert || dz < 0 || dz > 26 || Math.abs(x - g.x) > g.w / 2) continue; const n = q.count; v += clampV((g.op === '+' ? g.val / n : g.op === 'x' ? g.val - 1 : g.op === '-' ? -g.val / n : g.op === '/' ? -0.5 : 0.18) * 14); }
      for (const o of s.eshots) if (o.boss) { const t = (o.z - q.z) / -o.vz; if (t > 0 && t < 1 && Math.abs(o.x + o.vx * t - x) < q.halfW + 0.3) v -= 1.5; }
      if (s.boss) v -= Math.abs(s.boss.e.x - x) * 0.04; if (v > best) { best = v; bx = x; }
    }
    s.setTarget(bx + (this.r() - 0.5) * 2 * k.noise);
  }
}
const clampV = (v) => Math.max(-14, Math.min(14, v));
export function play(level, opts, skill = 'bon', seed = 1, maxT = 260) {
  const sim = new Sim(level, { ...opts, headless: true, seed }), bot = new Bot(sim, skill, seed * 31 + 7), dt = 1 / 60; let t = 0; const trace = [];
  while (sim.phase !== 'gagne' && sim.phase !== 'perdu' && t < maxT) { bot.act(dt); sim.step(dt); t += dt; if (opts.trace && Math.floor(t) !== Math.floor(t - dt) && Math.floor(t) % 2 === 0) trace.push(`${Math.floor(t)}s z${Math.round(sim.squad.z)} n${sim.squad.count} e${sim.enemies.length}`); }
  const fin = { entree: sim.entree || sim.squad.count, sim, trace }; if (sim.phase !== 'gagne' && sim.phase !== 'perdu') return { win: false, timeout: true, time: t, survivors: sim.squad.count, maxCount: sim.squad.maxCount, cause: 'TEMPS', ...fin }; return { ...sim.result, ...fin };
}
export { getLevel, endless };
if (process.argv[1]?.endsWith('bot.mjs')) {
  const { loadoutFor } = await import('./meta.mjs'), ids = process.argv[2] ? process.argv[2].split(',') : ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7'], K = +(process.argv[4] || 8), med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  for (const id of ids) { const L = getLevel(id); console.log(`${id} ${L.mode} « ${L.nom} » départ ${L.start} visé ${L.best} final ${L.finale}`); for (const sk of Object.keys(SKILLS)) { const R = [], t0 = performance.now(); for (let i = 1; i <= K; i++) R.push(play(L, { ...loadoutFor(L.n, L, i % 2 === 0), trace: process.argv[3] === 't' && i === 1 }, sk, i)); const ms = (performance.now() - t0) / K; if (R[0].trace.length) console.log(R[0].trace.join(' | ')); const c = {}; for (const r of R) if (!r.win) { const m = r.cause.slice(0, 22) + '@' + Math.round((r.sim.squad.z / L.length) * 10) * 10 + '%'; c[m] = (c[m] || 0) + 1; } console.log(`   ${sk.padEnd(7)} ${R.filter((r) => r.win).length}/${K} arrivée ${med(R.map((r) => (r.sim.entree ? r.entree : 0)))} survivants ${med(R.map((r) => r.survivors))} max ${med(R.map((r) => r.maxCount))} bons ${med(R.map((r) => r.bons ?? 0))}/${L.forks} ${Math.round(med(R.map((r) => r.time)))}s ${Math.round(ms)}ms`, JSON.stringify(c)); } }
}
