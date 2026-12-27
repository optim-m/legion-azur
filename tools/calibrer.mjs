// Mesure la part de l'armée abattue par les tirs avant le contact (φ), arme par arme et taille par taille. Doit rester proche de PHI et PHI_BARIL (src/sim/calcul.js).
import { Sim } from '../src/sim/sim.js';
import { baseStats } from '../src/meta/stats.js';
import { WEAPON_IDS } from '../src/data/weapons.js';
const niveau = (entities) => ({ mode: 'assaut', width: 14, seed: 5, speed: 7, hpBase: 1, length: 110, world: 1, entities });
function essai(arme, n, ent, seed) { const S = baseStats(); const s = new Sim(niveau(ent), { headless: true, effectif: n, stats: S, seed, equip: { weapons: [arme, null], hero: 'azur', power: 'grenade' } }); let t = 0; while (!s.result && t++ < 3600) { s.setTarget(3.7); s.step(1 / 60); } return n - s.squad.count; }
export function phi(arme, n, quoi, seeds = 3) {
  const v = Math.round(n * 0.95); let p = 0; for (let k = 0; k < seeds; k++) { const mur = { k: 'fork', id: 1, z: 40, len: 60, G: [], D: [] };
    const e = quoi === 'baril' ? [mur, { k: 'crate', x: 3.72, z: 66, n: v, content: { t: 'or', n: 1 } }] : quoi === 'porte' ? [{ k: 'bar', z: 80, n: v }] : quoi === 'ouvert' ? [{ k: 'horde', x: 0, z: 80, comp: [['fantassin', v]], hw: 5, suit: 3, marche: 14 }] : [mur, { k: 'horde', x: 3.72, z: 66, comp: [[quoi, v]], hw: 2.7 }]; p += (v - essai(arme, n, e, k + 1)) / n; } return p / seeds;
}
if (process.argv[1]?.endsWith('calibrer.mjs')) { const L = process.argv[2] ? process.argv[2].split(',') : WEAPON_IDS, N = [30, 120, 500, 1500]; console.log('arme'.padEnd(11), N.map((n) => `voie ${n}`.padStart(9)).join(''), '  ouvert500 baril120 baril1500 porte500'); for (const a of L) console.log(a.padEnd(11), N.map((n) => phi(a, n, 'fantassin').toFixed(2).padStart(9)).join(''), phi(a, 500, 'ouvert').toFixed(2).padStart(10), phi(a, 120, 'baril').toFixed(2).padStart(8), phi(a, 1500, 'baril').toFixed(2).padStart(9), phi(a, 500, 'porte').toFixed(2).padStart(8)); }
