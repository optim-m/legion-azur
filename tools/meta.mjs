// Profil d'équipement attendu d'un joueur qui arrive au niveau n (économie simulée).
globalThis.localStorage ??= { getItem() { return null; }, setItem() {} };
const { Save, freshState } = await import('../src/meta/save.js');
const { WEAPONS } = await import('../src/data/weapons.js');
const { TECH } = await import('../src/data/tech.js');
const { RELICS } = await import('../src/data/relics.js');
const { makeRng } = await import('../src/core/rng.js');
import { getLevel } from '../src/levels/gen.js';
import { MULT } from '../src/data/elements.js';
export const goldAt = (n, K = 1) => Math.round((250 + 72 * n + 0.25 * n * n) * K);
const memo = [];
// Valeur réelle de chaque arme, mesurée par le robot : un joueur garde celles qui gagnent.
const FORCE = { rail: 1.15, mortier: 1.15, arbalete: 1.1, roquette: 1.1, flammes: 1.05, boomerang: 1.05, essaim: 1.05, givre: 1, acide: 1, laser: 0.95, disques: 0.95, tesla: 0.9, vide: 0.9, gatling: 0.9, tromblon: 0.8, mousquet: 0.7 };
export function metaFor(n) {
  if (memo[n]) return structuredClone(memo[n]); const sv = new Save(); sv.s = freshState(); const r = makeRng(99); sv.commit = () => {}; const s = sv.s;
  const buy = () => { for (let guard = 0; guard < 80; guard++) { const main = [...Object.keys(s.weapons)].sort((a, b) => s.weapons[b].lvl - s.weapons[a].lvl || FORCE[b] - FORCE[a]); const opts = [];
      for (const [k, id] of main.slice(0, 3).entries()) { const c = sv.weaponUpCost(id); if (c) opts.push([c * [0.62, 0.8, 1.3][k], c, () => { sv.upgradeWeapon(id); if (sv.canEvolve(id) && !s.weapons[id].evo) sv.evolve(id, r() < 0.5 ? 'A' : 'B'); }]); }
      for (const t of TECH) { const c = sv.techUpCost(t.id); const w = { effectif: 0.8, poudrerie: 0.75, cadence: 0.85, armurerie: 1.1, recrutement: 1, precision: 1.2, geometrie: 1.7, commerce: 1.3, magie: 1.6, logistique: 1.7, fortune: 2, relance: 2 }[t.id]; if (c) opts.push([c * w, c, () => sv.upgradeTech(t.id)]); }
      opts.sort((a, b) => a[0] - b[0]); const o = opts[0]; if (!o || o[1] > s.or) return; o[2](); } };
  for (let j = 1; j <= n; j++) { memo[j] = structuredClone(s); for (const [id, w] of Object.entries(WEAPONS)) if (w.unlock && w.unlock < j && !s.weapons[id]) s.weapons[id] = { lvl: Math.max(1, Math.min(4, 1 + Math.floor(j / 12))), evo: null }; if (j % 4 === 0) sv.grantRelic(r); memo[j] = structuredClone(s); s.or += goldAt(j); buy(); }
  return structuredClone(memo[n]);
}
const order = ['azur', 'boum', 'eira', 'titus', 'selene', 'morwen'];
export function loadoutFor(n, level, second = false) { // équipement choisi selon la fiche de mission ; second : la paire suivante, un peu moins améliorée
  const s = metaFor(n), sv = new Save(); sv.s = s; const own = Object.keys(s.weapons), sc = (id) => { const w = WEAPONS[id], m = Object.entries(level.intel.fams).reduce((a, [f, p]) => a + p * (MULT[w.el][f] || 1), 0); return m * (1 + 0.09 * s.weapons[id].lvl) * FORCE[id]; };
  own.sort((a, b) => sc(b) - sc(a)); s.equip.weapons = [own[0], own.find((x) => WEAPONS[x].el !== WEAPONS[own[0]].el) || own[1]]; if (second) { const reste = own.filter((x) => !s.equip.weapons.includes(x)), top = Math.max(...own.map((x) => s.weapons[x].lvl)); s.equip.weapons = [reste[0], reste.find((x) => WEAPONS[x].el !== WEAPONS[reste[0]].el) || reste[1]]; s.equip.weapons.forEach((x, k) => { const w = s.weapons[x]; w.lvl = Math.max(w.lvl, top - 1); if (!w.evo && sv.canEvolve(x)) w.evo = 'AB'[(k + n) % 2]; }); } const U = [0, 6, 15, 27, 42, 60]; const h = order.filter((_, i) => U[i] < n); s.equip.hero = h[h.length - 1] || 'azur'; s.equip.power = n > 4 ? 'bouclier' : 'grenade'; const rar = { l: 4, e: 3, r: 2, c: 1 }; s.equip.relics = Object.keys(s.relics).sort((a, b) => rar[RELICS.find((x) => x.id === b).r] - rar[RELICS.find((x) => x.id === a).r]).slice(0, 3); while (s.equip.relics.length < 3) s.equip.relics.push(null);
  return { stats: sv.stats(), equip: s.equip, weaponLv: s.weapons, power: sv.power() };
}
if (process.argv[1]?.endsWith('meta.mjs')) for (const n of [1, 5, 10, 20, 40, 60, 80, 100, 120]) { const l = loadoutFor(n, getLevel('1-1')); const s = metaFor(n); console.log(n, 'puissance', l.power, 'dmg', l.stats.dmg.toFixed(2), 'rof', l.stats.rof.toFixed(2), 'crit', l.stats.crit.toFixed(2), 'start', l.stats.start, 'loss', l.stats.loss.toFixed(2), 'armes', Object.entries(s.weapons).map(([k, w]) => k + w.lvl).join(' ')); }
