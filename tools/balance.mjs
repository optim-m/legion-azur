// Calibrage automatique : pour chaque niveau, cherche le facteur de vie ennemie qui donne au robot « moyen » le taux de victoire visé,
// avec l'équipement attendu à ce stade. Écrit src/levels/tuning.js. Usage : node tools/balance.mjs [seeds] [iters] [filtre]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
const target = (n, i, mode) => (n <= 1 ? 0.98 : n <= 4 ? 0.9 : n <= 8 ? 0.82 : i === 12 ? 0.58 : i === 11 || mode === 'boss' ? 0.65 : 0.72);
if (isMainThread) {
  const N = +(process.argv[2] || 8), IT = +(process.argv[3] || 6), F = process.argv[4]; const ids = []; for (let w = 1; w <= 10; w++) for (let i = 1; i <= 12; i++) if (!F || F.split(',').some((f) => `${w}-${i}`.startsWith(f))) ids.push(`${w}-${i}`);
  const old = (await import('../src/levels/tuning.js')).default, out = { ...old }, K = Math.max(1, Math.min(ids.length, +(process.env.JOBS || os.cpus().length))); let k = 0, done = 0; const t0 = Date.now(), rows = [];
  await Promise.all(Array.from({ length: K }, () => new Promise((res) => { const w = new Worker(new URL(import.meta.url), { workerData: { N, IT } }); const next = () => { if (k < ids.length) w.postMessage(ids[k++]); else { w.terminate(); res(); } }; w.on('message', (m) => { out[m.id] = m.t; rows.push(m); done++; console.log(`${done}/${ids.length} ${m.line}`); next(); }); w.on('error', (e) => { console.error('ERREUR', e); res(); }); next(); })));
  const sorted = Object.fromEntries(Object.entries(out).sort((a, b) => { const [x, y] = a[0].split('-').map(Number), [z, t] = b[0].split('-').map(Number); return x - z || y - t; }));
  writeFileSync(new URL('../src/levels/tuning.js', import.meta.url), '// Réglages produits par tools/balance.mjs (difficulté, seuils d’étoiles). Ne pas modifier à la main.\nexport default ' + JSON.stringify(sorted).replace(/"(\w+)":/g, '$1:').replace(/},"/g, '},\n"') + ';\n'); console.log('terminé en', Math.round((Date.now() - t0) / 1000), 's');
} else {
  const { campaign } = await import('../src/levels/gen.js'), { play } = await import('./bot.mjs'), { loadoutFor } = await import('./meta.mjs'); const { N, IT } = workerData;
  parentPort.on('message', (id) => {
    const [wi, ix] = id.split('-').map(Number); let L = campaign(wi, ix, 1); const lo = loadoutFor(L.n, L), want = target(L.n, L.index, L.mode); const run = (hp, n, off = 0) => { L = campaign(wi, ix, hp); const R = []; for (let i = 0; i < n; i++) R.push(play(L, lo, 'moyen', 1 + i + off)); return R; }; const rate = (R) => R.filter((r) => r.win).length / R.length;
    let lo_ = Math.log(0.25), hi = Math.log(6), best = 1; for (let i = 0; i < IT; i++) { const m = (lo_ + hi) / 2; const p = rate(run(Math.exp(m), N, i * 50)); best = m; if (p >= want) lo_ = m; else hi = m; } best = (lo_ + hi) / 2; const hp = Math.round(Math.exp(best) * 100) / 100;
    const R = run(hp, N + 4, 900), W = R.filter((r) => r.win), med = (a) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(a.length / 2)] || 0; }; const sv = med(W.map((r) => r.survivors)), ls = med(W.map((r) => r.losses)), tl = med(W.map((r) => r.trapLosses)), cb = med(W.map((r) => r.bestCombo)), mx = med(W.map((r) => r.maxCount)); const nice = (v) => (v < 30 ? Math.max(5, Math.round(v)) : v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10); const causes = {}; for (const r of R) if (!r.win) causes[r.timeout ? 'TEMPS' : r.cause.slice(0, 12)] = (causes[r.timeout ? 'TEMPS' : r.cause.slice(0, 12)] || 0) + 1;
    parentPort.postMessage({ id, t: { d: hp, surv: nice(sv * 0.95), loss: nice(ls * 0.9), trap: nice(tl * 0.9), combo: nice(cb * 0.95), army: nice(mx) }, line: `${id} ${L.mode} d×${hp} victoires ${W.length}/${R.length} surv ${sv} max ${mx} pertes ${ls} pièges ${tl} série ${cb} or ${Math.round(med(R.map((r) => r.gold || 0)))} ${Math.round(med(R.map((r) => r.time)))}s ${JSON.stringify(causes)}` });
  });
}
