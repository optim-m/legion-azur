// Réglage automatique : pour chaque niveau, cherche la dernière armée (ou le nombre du boss, ou l'armée rivale de départ) qui donne au robot « bon » (8 choix justes sur 10)
// le taux de victoire visé, sans que le hasard suffise. Si le tirage du niveau ne récompense pas assez les bons choix, essaie d'autres tirages (g). Fixe aussi les deux paliers d'étoiles.
// Écrit src/levels/tuning.js au fil de l'eau. Usage : node tools/balance.mjs [parties par essai] [filtre 3-,4-7] ; TIRAGES=3 pour le nombre de tirages essayés
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
const vise = (n, i, mode) => (n <= 1 ? 0.88 : n <= 4 ? 0.85 : n <= 12 ? 0.76 : i === 12 ? 0.6 : mode === 'boss' ? 0.66 : n < 60 ? 0.7 : 0.65);
if (isMainThread) {
  const N = +(process.argv[2] || 14), F = process.argv[3], ids = []; for (let w = 1; w <= 10; w++) for (let i = 1; i <= 12; i++) if (!F || F.split(',').some((f) => (f.endsWith('-') ? `${w}-${i}`.startsWith(f) : `${w}-${i}` === f))) ids.push(`${w}-${i}`);
  const old = (await import('../src/levels/tuning.js')).default, out = { ...old }, K = Math.max(1, Math.min(ids.length, +(process.env.JOBS || os.cpus().length))); let k = 0, done = 0; const t0 = Date.now();
  const ecrire = () => { const tri = Object.fromEntries(Object.entries(out).sort((a, b) => { const [x, y] = a[0].split('-').map(Number), [z, t] = b[0].split('-').map(Number); return x - z || y - t; })); writeFileSync(new URL('../src/levels/tuning.js', import.meta.url), '// Réglages produits par tools/balance.mjs : f = dernière armée, r = armée rivale au départ, h = nombre du boss / armée attendue, g = tirage retenu, s2 et s3 = paliers d’étoiles. Ne pas modifier à la main.\nexport default ' + JSON.stringify(tri).replace(/"(\w+)":/g, '$1:').replace(/},"/g, '},\n"') + ';\n'); };
  await Promise.all(Array.from({ length: K }, () => new Promise((res) => { const w = new Worker(new URL(import.meta.url), { workerData: { N, G: +(process.env.TIRAGES || 3) } }); const next = () => { if (k < ids.length) w.postMessage(ids[k++]); else { w.terminate(); res(); } }; w.on('message', (m) => { out[m.id] = m.t; done++; console.log(`${done}/${ids.length} ${m.line}`); ecrire(); next(); }); w.on('error', (e) => { console.error('ERREUR', e); res(); }); next(); })));
  console.log('terminé en', Math.round((Date.now() - t0) / 1000), 's');
} else {
  const { campaign, rond } = await import('../src/levels/gen.js'), { play } = await import('./bot.mjs'), { loadoutFor } = await import('./meta.mjs'), { N, G } = workerData, med = (a) => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1] || 0; }, taux = (R) => R.filter((r) => r.win).length / R.length;
  const regler = (id, g) => {
    const [wi, ix] = id.split('-').map(Number), g0 = g ? { g } : {}, L0 = campaign(wi, ix, g0), los = [loadoutFor(L0.n, L0), loadoutFor(L0.n, L0, true)], clef = L0.mode === 'boss' ? 'h' : L0.mode === 'duel' ? 'r' : 'f';
    const jouer = (T, sk, n, off = 0) => { const L = campaign(wi, ix, { ...g0, ...T }), R = []; for (let i = 0; i < n; i++) R.push(play(L, los[(i + off) % 2], sk, 1 + i + off)); return R; };
    const but = vise(L0.n, L0.index, L0.mode), T = (x) => ({ [clef]: clef === 'h' ? +x.toFixed(2) : clef === 'f' ? Math.min(4500, Math.max(5, rond(x))) : Math.max(1, Math.round(x)) });
    // plancher : la dernière armée reste impressionnante, même quand les défaites viennent du chemin
    const A = med(jouer(T(clef === 'h' ? 1 : clef === 'r' ? 10 : 20), 'mieux', 7, 300).map((r) => r.entree)), bas = clef === 'h' ? 0.6 : clef === 'r' ? 3 : Math.max(5, A * 0.4);
    let lo = bas, hi = clef === 'h' ? 12 : clef === 'r' ? 2600 : 4500; for (let k = 0; k < 7; k++) { const m = Math.sqrt(lo * hi); if (taux(jouer(T(m), 'bon', N, k * 40)) >= but) lo = m; else hi = m; } let x = Math.sqrt(lo * hi);
    // deux garde-fous : bien choisir partout doit gagner presque toujours, choisir au hasard doit perdre le plus souvent
    for (let k = 0; k < 6 && x > bas && taux(jouer(T(x), 'mieux', 10, 500 + k * 10)) < 0.9; k++) x = Math.max(bas, x * 0.88); let hs = taux(jouer(T(x), 'hasard', 14, 700)); for (let k = 0; k < 4 && hs > (L0.n === 1 ? 0.45 : 0.35) && taux(jouer(T(x * 1.12), 'mieux', 10, 800 + k * 10)) >= 0.9; k++) { x *= 1.12; hs = taux(jouer(T(x), 'hasard', 14, 700)); }
    const t = { ...g0, ...T(x) }, B = jouer(t, 'bon', 20, 900), M = jouer(t, 'mieux', 12, 900), H = jouer(t, 'hasard', 14, 900), b = taux(B), m = taux(M), h = taux(H), note = Math.max(0, 0.92 - m) * 3 + Math.max(0, h - (L0.n === 1 ? 0.55 : 0.36)) * 1.5 + Math.max(0, but - 0.12 - b) * 1.5 + Math.max(0, b - but - 0.15) * 0.5; return { t, B, M, H, b, m, h, note, L0, jouer };
  };
  parentPort.on('message', (id) => {
    let R = null; for (let g = 0; g < (id === '1-1' ? 1 : G); g++) { const r = regler(id, g); if (!R || r.note < R.note) R = r; if (R.note < 0.05) break; }
    const { t, B, M, b, m, h, L0, jouer } = R, C = jouer(t, 'centre', 8, 900), sB = med(B.filter((r) => r.win).map((r) => r.survivors)), sM = med(M.filter((r) => r.win).map((r) => r.survivors)); t.s2 = Math.max(2, rond(Math.min(sB, sM) * 0.75)); t.s3 = Math.max(t.s2 + 1, rond(sM * 0.88)); const causes = {}; for (const r of B) if (!r.win) { const c = (r.timeout ? 'TEMPS' : r.cause.slice(0, 11)) + Math.round((r.sim.squad.z / L0.length) * 10) * 10 + '%'; causes[c] = (causes[c] || 0) + 1; }
    parentPort.postMessage({ id, t, line: `${id} ${L0.mode} ${JSON.stringify(t)} note ${R.note.toFixed(2)} visé ${L0.best} | mieux ${Math.round(m * 100)}% (arr ${med(M.map((r) => r.entree))} max ${med(M.map((r) => r.maxCount))}) bon ${Math.round(b * 100)}% hasard ${Math.round(h * 100)}% centre ${Math.round(taux(C) * 100)}% ${Math.round(med(M.map((r) => r.time)))}s ${JSON.stringify(causes)}` });
  });
}
