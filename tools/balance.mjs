// Calibrage automatique : pour chaque niveau, cherche le facteur de vie ennemie qui donne au robot « moyen » le taux de victoire visé,
// avec l'équipement attendu à ce stade. Écrit src/levels/tuning.js. Usage : node tools/balance.mjs [seeds] [iters] [filtre]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
const target = (n, i, mode) => (n <= 1 ? 0.98 : n <= 4 ? 0.9 : n <= 8 ? 0.82 : i === 12 ? 0.58 : i === 11 || mode === 'boss' ? 0.65 : 0.72);
if (isMainThread) {
  const N = +(process.argv[2] || 8), IT = +(process.argv[3] || 6), F = process.argv[4]; const ids = []; for (let w = 1; w <= 10; w++) for (let i = 1; i <= 12; i++) if (!F || F.split(',').some((f) => (f.includes('-') ? `${w}-${i}` === f : `${w}-${i}`.startsWith(f)))) ids.push(`${w}-${i}`);
  const old = (await import('../src/levels/tuning.js')).default, out = { ...old }, K = Math.max(1, Math.min(ids.length, +(process.env.JOBS || os.cpus().length))); let k = 0, done = 0; const t0 = Date.now(), rows = [];
  await Promise.all(Array.from({ length: K }, () => new Promise((res) => { const w = new Worker(new URL(import.meta.url), { workerData: { N, IT } }); const next = () => { if (k < ids.length) w.postMessage(ids[k++]); else { w.terminate(); res(); } }; w.on('message', (m) => { out[m.id] = m.t; rows.push(m); done++; console.log(`${done}/${ids.length} ${m.line}`); next(); }); w.on('error', (e) => { console.error('ERREUR', e); res(); }); next(); })));
  const sorted = Object.fromEntries(Object.entries(out).sort((a, b) => { const [x, y] = a[0].split('-').map(Number), [z, t] = b[0].split('-').map(Number); return x - z || y - t; }));
  writeFileSync(new URL('../src/levels/tuning.js', import.meta.url), '// Réglages produits par tools/balance.mjs (difficulté, seuils d’étoiles). Ne pas modifier à la main.\nexport default ' + JSON.stringify(sorted).replace(/"(\w+)":/g, '$1:').replace(/},"/g, '},\n"') + ';\n'); console.log('terminé en', Math.round((Date.now() - t0) / 1000), 's');
} else {
  const { campaign } = await import('../src/levels/gen.js'), { play } = await import('./bot.mjs'), { loadoutFor } = await import('./meta.mjs'); const { N, IT } = workerData; const TUNE = (await import('../src/levels/tuning.js')).default, clampD = (v) => Math.min(14, Math.max(0.3, v));
  parentPort.on('message', (id) => {
    const [wi, ix] = id.split('-').map(Number); let L = campaign(wi, ix, 1); const los = [loadoutFor(L.n, L), loadoutFor(L.n, L, true)], // une partie sur deux avec la deuxième paire d'armes : un niveau ne doit pas exiger l'équipement parfait
      want = target(L.n, L.index, L.mode); const run = (hp, n, off = 0) => { L = campaign(wi, ix, hp); const R = []; for (let i = 0; i < n; i++) R.push(play(L, los[(i + off) % 2], 'moyen', 1 + i + off)); return R; }; const rate = (R) => R.filter((r) => r.win).length / R.length;
    // approximation stochastique : une victoire durcit le niveau, une défaite l'adoucit, dans la proportion du taux visé
    let x = Math.log(clampD((TUNE[id] || {}).d || 1)), sum = 0, cnt = 0; const G = N * IT; for (let i = 0; i < G; i++) { const r = run(Math.exp(x), 1, i)[0], st = 1.1 / (1 + i * 0.1); x += r.win ? st * (1 - want) : -st * want; x = Math.min(Math.log(14), Math.max(Math.log(0.3), x)); if (i >= G * 0.45) { sum += x; cnt++; } } const hp = Math.round(Math.exp(sum / cnt) * 100) / 100;
    const R = run(hp, 12, 900), W = R.filter((r) => r.win), med = (a) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(a.length / 2)] || 0; }; const sv = med(W.map((r) => r.survivors)), ls = med(W.map((r) => r.losses)), tl = med(W.map((r) => r.trapLosses)), cb = med(W.map((r) => r.bestCombo)), mx = med(W.map((r) => r.maxCount)); const nice = (v) => (v < 30 ? Math.max(5, Math.round(v)) : v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10); const causes = {}; for (const r of R) if (!r.win) causes[r.timeout ? 'TEMPS' : r.cause.slice(0, 12)] = (causes[r.timeout ? 'TEMPS' : r.cause.slice(0, 12)] || 0) + 1;
    parentPort.postMessage({ id, t: { d: hp, surv: nice(sv * 0.95), loss: nice(ls * 0.9), trap: nice(tl * 0.9), combo: nice(cb * 0.95), army: nice(mx) }, line: `${id} ${L.mode} d×${hp} victoires ${W.length}/${R.length} surv ${sv} max ${mx} pertes ${ls} pièges ${tl} série ${cb} or ${Math.round(med(R.map((r) => r.gold || 0)))} ${Math.round(med(R.map((r) => r.time)))}s ${JSON.stringify(causes)}` });
  });
}
