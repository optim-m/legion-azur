// Robot de test : joue comme un humain moyen à bon (décisions toutes les ~0,2 s, bruit, erreurs de choix).
import { Sim } from '../src/sim/sim.js';
import { getLevel, endless } from '../src/levels/gen.js';
import { makeRng } from '../src/core/rng.js';
import { WEAPONS } from '../src/data/weapons.js';
import { firepower } from '../src/sim/util.js';

export const SKILLS = { faible: { dt: 0.4, noise: 0.9, err: 0.3, form: 0.25, power: 0.35 }, moyen: { dt: 0.24, noise: 0.45, err: 0.12, form: 0.7, power: 0.75 }, fort: { dt: 0.12, noise: 0.12, err: 0.02, form: 1, power: 1 } };
const PERK_RANK = ['midas', 'tempete', 'phenix', 'levee', 'fourche', 'arsenal', 'berserk', 'maitre_arme', 'jumeaux', 'cadavres', 'legion', 'renforts', 'cadence', 'calibre', 'recruteur', 'conversion', 'critique', 'traverse', 'cuirasse', 'braise', 'arc', 'chasseur', 'egide', 'cruaute', 'perceur'];

export class Bot {
  constructor(sim, skill, seed) { this.s = sim; this.k = SKILLS[skill]; this.r = makeRng(seed); this.t = 0; this.prefer = {}; }
  gateGain(g) { const n = this.s.squad.count, S = this.s.S; switch (g.op) { case '+': return g.val * S.gatePlus; case 'x': return n * (g.val - 1); case '-': return -g.val; case '/': return -(n - n / g.val); default: return n * 0.22 + 4; } }
  act(dt) {
    const s = this.s; if (s.phase === 'autel') { const C = s.offer.cards; let b = 0, bs = 1e9; C.forEach((c, i) => { let k = PERK_RANK.indexOf(c.id); if (k < 0) k = 30; k += this.r() * 14; if (k < bs) { bs = k; b = i; } }); s.pick(b); return; }
    if (s.phase !== 'run') return; if ((this.t -= dt) > 0) return; this.t = this.k.dt * (0.7 + 0.6 * this.r());
    const q = s.squad; let close = 0, thr = 0; for (const e of s.enemies) { const d = Math.hypot(e.x - q.x, e.z - q.z); if (d < 13) { close++; thr += e.bite; } }
    if (this.r() < this.k.power) { if (thr > q.count * 0.25 || close > 14 || (s.boss && s.boss.on)) { s.usePower(); } if (s.ult.charge >= 100 && (close > 18 || thr > q.count * 0.35 || (s.boss && s.boss.on))) s.useUlt(); }
    if (q.weapons[1] && this.r() < 0.3 * this.k.power) { const el = this.nearFam(); if (el) { const a = this.eff(0, el), b = this.eff(1, el); if ((q.cur === 0 ? b / a : a / b) > 1.15) s.swap(); } }
    if (s.free) return this.arena(); this.lane();
  }
  nearFam() { const c = {}; for (const e of this.s.enemies) if (Math.abs(e.z - this.s.squad.z) < 22) c[e.fam] = (c[e.fam] || 0) + e.hp; let b = null, m = 0; for (const f in c) if (c[f] > m) { m = c[f]; b = f; } return b; }
  eff(i, fam) { const w = this.s.squad.weapons[i], d = WEAPONS[w.id]; const M = MULTS[d.el][fam] || 1, grp = this.s.enemies.length > 20 ? (d.aoe ? 1.6 : d.pierce ? 1.5 : 1) : 1; return d.dps * M * grp * (1 + 0.09 * w.lvl) * (d.range < 12 ? 0.8 : 1); }
  lane() {
    const s = this.s, q = s.squad, W = s.width / 2, sp = q.blocked ? 0 : s.level.speed, N = 15; let best = -1e9, bx = q.x, danger = false; const lim = W - Math.min(q.halfW * 0.72, W - 0.8);
    const fp = firepower(q.count);
    for (let i = 0; i < N; i++) {
      const x = -lim + (2 * lim * i) / (N - 1); let v = -Math.abs(x - q.x) * 0.25; const lo = x - q.halfW, hi = x + q.halfW;
      const pairs = {}; for (const g of s.gates) { const dz = g.z - q.z - q.halfL * 0.9, t = dz / Math.max(1, sp - (g.vz || 0)); if (dz < 0 || t > 2.6) continue; const key = g.pair || g.id; (pairs[key] ||= []).push([g, t]); }
      for (const k in pairs) for (const [g, t] of pairs[k]) if (Math.abs(x - g.x) < g.w / 2) { let gain = g.hidden ? 0 : this.gateGain(g); if (this.k.err && ((g.id * 7919) % 100) / 100 < this.k.err) gain *= 0.3; v += ((gain / Math.max(10, q.count)) * 26) / (0.6 + t * 0.5); if (g.cost && t > 0.7) v += 2; }
      for (const t of s.traps) { const dz = t.z - q.z; const reach = t.l / 2 + q.halfL + 5; if (dz < -t.l / 2 - q.halfL || dz > reach + (t.vz ? 6 : 0)) continue; if (t.type === 'glace' || t.type === 'vent') continue; const cx = t.type === 'scie' ? t.x : t.x, ov = Math.max(0, Math.min(hi, cx + t.w / 2) - Math.max(lo, cx - t.w / 2)) / (hi - lo + 0.1); if (ov > 0) { v -= ov * (t.type === 'sable' ? 3 : 24) * (t.on || t.k > 0 ? 1 : 0.55); } if (dz < 7) danger = true; }
      for (const z of s.zones) { if (['feu', 'acide', 'vide', 'anneau'].includes(z.kind)) continue; const w = z.w ? z.w / 2 : z.r, l = z.l ? z.l / 2 : z.r; if (Math.abs(z.z - q.z) > l + q.halfL + (z.vz ? 9 : 2)) continue; const ov = Math.max(0, Math.min(hi, z.x + w) - Math.max(lo, z.x - w)) / (hi - lo + 0.1); if (ov > 0) v -= 30 * ov; danger = true; }
      for (const c of s.crates) { const dz = c.z - q.z; if (dz < 0 || dz > 20) continue; const inl = Math.abs(x - c.x) < q.halfW + c.r; const can = c.hp < fp * s.S.dmg * 0.6 * (dz / Math.max(2, sp + 1)); if (inl) { if (can || dz > 9) v += c.content.t === 'arme' || c.content.t === 'relique' ? 6 : 4; else v -= 14; } }
      for (const n of s.neutrals) { const dz = n.z - q.z; if (dz > -1 && dz < 11 && Math.abs(n.x - x) < q.halfW + 0.5) v += (n.each / Math.max(10, q.count)) * 28; }
      for (const e of s.enemies) { const dz = e.z - q.z; if (dz < -1 || dz > 22) continue; const a = Math.abs(e.x - x); if (a < q.halfW + 0.6) v += dz > 5 ? 0.12 * Math.min(6, e.bite) : 0.05; if (e.boss && a < q.halfW + 1) v += 5; if (e.elite && !e.boss && dz < 4 && a < q.halfW + e.r) v -= 5; }
      for (const o of s.eshots) if (o.boss) { const t = (o.z - q.z) / -o.vz; if (t > 0 && t < 0.9 && Math.abs(o.x + o.vx * t - x) < q.halfW + 0.3) v -= 1.2; }
      if (v > best) { best = v; bx = x; }
    }
    s.setTarget(bx + (this.r() - 0.5) * 2 * this.k.noise); if (this.r() < this.k.form) s.setForm(danger || (s.boss && s.boss.on) ? 'serre' : 'large');
  }
  arena() {
    const s = this.s, q = s.squad; let best = -1e9, bm = [0, 0]; for (let i = 0; i <= 12; i++) { const a = (i / 12) * 6.283, mx = i === 12 ? 0 : Math.sin(a), mz = i === 12 ? 0 : Math.cos(a), x = q.x + mx * 3.6, z = q.z + mz * 3.6; let v = -0.02 * Math.hypot(x, z) - (Math.abs(x) > s.arenaR - 2 || Math.abs(z) > s.arenaR - 2 ? 9 : 0);
      for (const e of s.enemies) { const d = Math.hypot(e.x - x, e.z - z); if (d < 8) v -= ((8 - d) / 8) * Math.min(6, e.bite) * 0.5; } for (const z2 of s.zones) { if (['feu', 'acide', 'vide', 'anneau'].includes(z2.kind)) continue; const d = z2.w ? (Math.abs((x - z2.x) * Math.cos(z2.ang || 0) - (z - z2.z) * Math.sin(z2.ang || 0)) < z2.w / 2 + q.halfW ? 0 : 9) : Math.hypot(x - z2.x, z - z2.z) - z2.r - q.halfW * 0.6; if (d < 0.5) v -= 14; }
      for (const t of s.traps) if (Math.abs(x - t.x) < t.w / 2 + q.halfW * 0.7 && Math.abs(z - t.z) < t.l / 2 + q.halfW * 0.7) v -= 12;
      for (const g of s.gates) { const d = Math.hypot(g.x - x, g.z - z), gain = (this.gateGain(g) / Math.max(10, q.count)) * 16; if (gain > 0) v += gain * Math.max(0, 1 - d / 16); } for (const n of s.neutrals) { const d = Math.hypot(n.x - x, n.z - z); v += (n.each / Math.max(10, q.count)) * 14 * Math.max(0, 1 - d / 14); }
      for (const c of s.crates) { const d = Math.hypot(c.x - x, c.z - z); if (d < 3) v -= 8; else v += 0.8 * Math.max(0, 1 - d / 14); }
      if (v > best) { best = v; bm = [mx, mz]; } }
    s.setMove(bm[0] + (this.r() - 0.5) * this.k.noise * 0.5, bm[1] + (this.r() - 0.5) * this.k.noise * 0.5);
  }
}
import { MULT as MULTS } from '../src/data/elements.js';
export function play(level, opts, skill = 'moyen', seed = 1, maxT = 420) {
  const sim = new Sim(level, { ...opts, headless: true, seed }); const bot = new Bot(sim, skill, seed * 31 + 7), dt = 1 / 60; let t = 0; const trace = [];
  while (sim.phase !== 'gagne' && sim.phase !== 'perdu' && t < maxT) { bot.act(dt); sim.step(dt); t += dt; if (opts.trace && Math.floor(t) !== Math.floor(t - dt) && Math.floor(t) % 3 === 0) trace.push(`${Math.floor(t)}s z${Math.round(sim.squad.z)} n${sim.squad.count} e${sim.enemies.length}`); }
  if (sim.phase !== 'gagne' && sim.phase !== 'perdu') return { win: false, timeout: true, time: t, survivors: sim.squad.count, sim, trace }; return { ...sim.result, sim, trace };
}
export { getLevel, endless };
if (typeof process !== "undefined" && process.argv[1] && process.argv[1].endsWith('bot.mjs')) {
  const ids = process.argv[2] ? process.argv[2].split(',') : ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7'];
  for (const id of ids) for (const sk of ['faible', 'moyen', 'fort']) { const L = getLevel(id); let w = 0, sv = 0, tt = 0, mx = 0, out = []; const t0 = performance.now(); for (let i = 1; i <= 6; i++) { const r = play(L, { trace: process.argv[3] === 't' && i === 1, equip: { weapons: ['mousquet', 'roquette'], hero: 'azur', power: 'grenade' } }, sk, i); w += r.win ? 1 : 0; sv += r.survivors; tt += r.time; mx = Math.max(mx, r.maxCount || 0); if (r.timeout) out.push('TIMEOUT'); if (r.trace.length) console.log(r.trace.join(' | ')); if (!r.win) out.push(`${r.cause}@${Math.round(r.time)}s m${r.sim.stats.meleeLosses} t${r.sim.stats.trapLosses} s${r.sim.stats.shotLosses} b${r.sim.stats.bossLosses}`); } console.log(id, L.mode, sk, `victoires ${w}/6 survivants~${Math.round(sv / 6)} temps~${Math.round(tt / 6)}s max ${mx} (${Math.round((performance.now() - t0) / 6)} ms/partie)`, out.slice(0, 3).join(' ; ')); }
}
