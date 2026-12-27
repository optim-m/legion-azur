// Calcul des statistiques de la troupe à partir de l'équipement permanent.
import { HEROES, POWERS } from '../data/heroes.js';
import { RELICS, relicPower } from '../data/relics.js';
import { TECH } from '../data/tech.js';
import { WEAPONS, weaponPower } from '../data/weapons.js';

export function baseStats() {
  return { dmg: 1, rof: 1, range: 1, aoe: 1, crit: 0.05, critMul: 2, pierce: 0, multi: 0, burn: 0, slow: 0, freeze: 0, chain: 0, chainsAdd: 0,
    explodeKill: 0, execute: 0, start: 0 /* % de soldats en plus au départ */, gatePlus: 1, recruit: 1, gateGrow: 1, lifesteal: 0, loss: 1, trap: 1, shield: 0, thorns: 0, move: 1,
    combo: 0, lastStand: 0, bigArmy: 0, ult: 1, ultStart: 0, power: 1, gold: 1, elite: 1, crate: 1, luck: 0, reroll: 0, choices: 3, seeGhost: 0,
    offhand: 0, revive: 0, storm: 0, midas: 0, twin: 0, startPerk: 0, typeDmg: {}, famDmg: {} };
}
// Applique un effet { s, m|a } (k = nombre de niveaux / puissance).
export function applyFx(S, fx, k = 1) {
  for (const f of fx) {
    const kk = f.fixed ? 1 : k;
    const dot = f.s.indexOf('.');
    let o = S, key = f.s;
    if (dot > 0) { o = S[f.s.slice(0, dot)]; key = f.s.slice(dot + 1); if (o[key] === undefined) o[key] = 1; }
    if (f.m !== undefined) o[key] *= f.m; else o[key] += f.a * kk;
  }
  if (S.loss < 0.2) S.loss = 0.2; if (S.trap < 0.1) S.trap = 0.1;
  return S;
}
const RMAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));
export function computeStats(save, loadout = save.equip) {
  const S = baseStats();
  for (const t of TECH) { const l = save.tech[t.id] || 0; if (l) applyFx(S, t.fx, l); }
  const h = HEROES[loadout.hero] || HEROES.azur; applyFx(S, h.fx);
  for (const id of loadout.relics || []) if (id && RMAP[id] && save.relics[id]) applyFx(S, RMAP[id].fx, relicPower(save.relics[id].lvl));
  S.start = Math.round(S.start);
  return S;
}
// Puissance affichée : sert à comparer l'équipement au niveau conseillé.
export function powerScore(save, loadout = save.equip) {
  const S = computeStats(save, loadout);
  const w = loadout.weapons.map((id) => (id && WEAPONS[id] ? weaponPower(save.weapons[id]?.lvl || 1) * (save.weapons[id]?.evo ? 1.12 : 1) : 0));
  const wp = Math.max(...w, 1) * 0.75 + Math.min(...w) * 0.25;
  const off = S.dmg * S.rof * (1 + S.crit * (S.critMul - 1)) * wp * (0.6 + 0.4 * S.elite);
  const army = Math.sqrt(1 + S.start / 100) * Math.sqrt(S.gatePlus) / Math.sqrt(S.loss);
  return Math.round(100 * off * army);
}
export const relicById = (id) => RMAP[id];
export { HEROES, POWERS };
