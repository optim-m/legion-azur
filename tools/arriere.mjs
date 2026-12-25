// Mesure, niveau par niveau, la part des pertes de mêlée venues de derrière l'escouade (marches) ou d'ennemis hors de l'écran (arènes).
// Usage : node tools/arriere.mjs <monde a>-<monde b> [talent]
import { campaign } from '../src/levels/gen.js'; import { Sim } from '../src/sim/sim.js'; import { Bot } from './bot.mjs'; import { loadoutFor } from './meta.mjs';
const [a, b] = process.argv[2].split('-').map(Number), sk = process.argv[3] || 'moyen', T = {};
for (let w = a; w <= b; w++) for (let i = 1; i <= 12; i++) {
  const L = campaign(w, i), s = new Sim(L, { ...loadoutFor(L.n, L), headless: true, seed: 3 }), bot = new Bot(s, sk, 100); let arr = 0, cote = 0, av = 0, autre = 0, ch = 0, pire = 0, fen = 0; const lose = s.lose.bind(s);
  s.lose = (n, cause, x, z, raw) => { const q = s.squad, k = lose(n, cause, x, z, raw); if (cause === 'porte' || !k) return k; const c = Math.cos(q.heading), dz = (z - q.z) * (q.turned ? -1 : 1), av0 = s.chaser && cause === 'melee' && Math.abs(z - (q.z - q.halfL)) < 0.01; void c; if (av0) ch += k; else if (cause === 'melee' && z !== undefined && !s.free) { if (dz < -q.halfL * 0.35) { arr += k; fen += k; } else if (dz < q.halfL * 0.5) cote += k; else av += k; } else autre += k; return k; };
  for (let t = 0; s.phase !== 'gagne' && s.phase !== 'perdu' && t < 260; t += 1 / 60) { bot.act(1 / 60); s.step(1 / 60); if (Math.floor(t) !== Math.floor(t - 1 / 60)) { pire = Math.max(pire, fen); fen = 0; } }
  const tot = arr + cote + av + autre + ch; const M = (T[L.mode] ||= { n: 0, arr: 0, cote: 0, av: 0, autre: 0, ch: 0, tot: 0 }); M.n++; M.arr += arr; M.cote += cote; M.av += av; M.autre += autre; M.ch += ch; M.tot += tot;
  if (process.argv[4]) console.log(L.id.padEnd(5), L.mode.padEnd(9), s.phase.padEnd(6), `pertes ${Math.round(tot)} : arrière ${Math.round(arr)} côté ${Math.round(cote)} avant ${Math.round(av)} poursuivants ${Math.round(ch)} autre ${Math.round(autre)} ; pire seconde arrière ${Math.round(pire)}`);
}
for (const m in T) { const t = T[m], p = (v) => Math.round((100 * v) / Math.max(1, t.tot)) + ' %'; console.log(m, t.n, 'niveaux : arrière', p(t.arr), 'côté', p(t.cote), 'avant', p(t.av), 'poursuivants', p(t.ch), 'tirs, pièges, boss', p(t.autre)); }
