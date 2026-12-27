// Passe tous les niveaux au robot et vérifie les règles du jeu à chaque pas : comptes exacts, positions finies, pas de blocage, un choix verrouillé, une porte jamais prise deux fois.
// Usage : node tools/scan.mjs [monde a-b | infini | defi] [mieux,bon,…] [graine]
import { campaign, endless, getLevel } from '../src/levels/gen.js'; import { Sim } from '../src/sim/sim.js'; import { Bot } from './bot.mjs'; import { loadoutFor } from './meta.mjs';
const quoi = process.argv[2] || '1-10', sks = (process.argv[3] || 'mieux').split(','), graine = +(process.argv[4] || 1), L = []; let pb = 0, V = 0, tot = 0;
if (quoi === 'infini') for (const s of [1, 2, 3, 4, 5]) L.push([endless(s * 77, [13, 30, 60, 90, 110][s - 1]), [13, 30, 60, 90, 110][s - 1]]); else if (quoi === 'defi') for (let j = 1; j <= 20; j++) { const n = 6 + j * 5; L.push([getLevel('defi-2027-01-' + String(j).padStart(2, '0'), n), n]); } else { const [a, b] = quoi.split('-').map(Number); for (let w = a; w <= b; w++) for (let i = 1; i <= 12; i++) L.push([campaign(w, i), 0]); }
for (const [lv, n] of L) for (const sk of sks) {
  const lo = loadoutFor(n || lv.n, lv), s = new Sim(lv, { ...lo, seed: graine, headless: false }), b = new Bot(s, sk, graine * 31 + 7); let t = 0, err = '', arret = 0, pire = 0, maxE = 0; const t0 = performance.now();
  while (!s.result && t < 60 * 300 && !err) {
    b.act(1 / 60); const c0 = s.squad.cote; const a = performance.now(); s.step(1 / 60); pire = Math.max(pire, performance.now() - a); t++; const q = s.squad; maxE = Math.max(maxE, s.enemies.length);
    if (q.count !== s.soldiers.length) err = `compte ${q.count} pour ${s.soldiers.length} soldats`; if (![q.x, q.z, q.len, q.halfW, s.stats.gold].every(Number.isFinite)) err = 'valeur non finie'; if (q.count > 2000) err = 'armée au-delà du plafond'; if (Math.abs(q.x) > s.width / 2) err = 'hors de la route';
    if (c0 && q.cote && c0 !== q.cote && s.walls.some((w) => q.z > w.z && q.z < w.z + w.len)) err = 'changement de voie derrière la pointe';
    for (const e of s.events) { if (e.e === 'perte' && !(e.n > 0)) err = 'perte nulle'; } s.events.length = 0; for (const f of s.forks) if (f.fini && !f.pris) err = 'choix non enregistré';
    if (q.vz < 0.05 && !q.turned && !(s.boss && s.boss.on) && !q.choc) { if (++arret > 60 * 14) err = 'armée bloquée à z ' + q.z.toFixed(0); } else arret = 0;
    if (t % 60 === 0) for (const p of s.soldiers) if (!Number.isFinite(p.x + p.z) || Math.abs(p.x) > 7.05) { err = 'soldat hors de la route ' + p.x.toFixed(2); break; }
  }
  if (!s.result && !err) err = 'TEMPS'; if (err) pb++; tot++; if (s.result?.win) V++; console.log(`${lv.id.padEnd(16)} ${lv.mode.padEnd(9)} ${sk.padEnd(6)} ${s.result ? (s.result.win ? 'V' : 'D') : '-'} ${(t / 60).toFixed(0).padStart(3)} s  arrivée ${String(s.squad.count).padStart(4)} max ${String(s.squad.maxCount).padStart(4)} à battre ${String(s.finale || (s.boss && s.boss.n0) || 0).padStart(4)} bons ${s.stats.bons}/${s.stats.choix} rouges max ${maxE} pas moyen ${((performance.now() - t0) / t).toFixed(2)} ms pire ${pire.toFixed(0)} ms ${err ? '  *** ' + err : ''}`);
}
console.log(`${V}/${tot} victoires, ${pb} anomalie(s)`); process.exit(pb ? 1 : 0);
