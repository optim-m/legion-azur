// Captures du vrai jeu, interface comprise, au format iPhone. Un robot joue ; le temps est tenu à la main (voir test-entry.js), les images sont donc justes malgré le rendu logiciel.
// Usage : node tools/shot.mjs <niveau|infini|defi-AAAA-MM-JJ> <moments> [dossier] [option=valeur…]
//         node tools/shot.mjs menu <écrans> [dossier] [option=valeur…]
//   moments : secondes ou « evenement#n+delai » (porte+0.3, bilan+0.4, bossarrive+1), « intro+0.5 », « autel+0.6 », « gagne+0.8 », « fin+2 » (résultat) ; suffixe « !pause » pour ouvrir la pause
//   écrans : titre, carte:3, mission:1-4, arsenal:tesla, armee:commandants… ; suffixe « >action » pour toucher un bouton (mission:1-4>slotCommandant)
//   options : taille=430x932,390x844,375x667  victoires=60  robot=mieux|bon|hasard|centre|pire  effectif=900  graine=1  ultime=1  film=8x0.1  dpr=1  controle=1 (défauts de mise en page)  chrono=1 (liste des événements)  js=<code avant la capture>
import { createRequire } from 'node:module'; import { build } from 'esbuild'; import { readFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import http from 'node:http';
const { chromium } = createRequire('/opt/node-tools/')('playwright'), args = process.argv.slice(2), O = Object.fromEntries(args.filter((x) => /^[a-z]+=/.test(x)).map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)])), [id = '1-1', liste = '4', dir = 'shots'] = args.filter((x) => !/^[a-z]+=/.test(x));
const ZONES = { '430x932': [59, 34], '390x844': [47, 34], '393x852': [59, 34], '375x667': [20, 0] }, film = O.film ? O.film.split('x').map(Number) : null; mkdirSync(dir, { recursive: true });
const r = await build({ entryPoints: ['tools/test-entry.js'], bundle: true, write: false, format: 'esm', target: ['safari16.4'], define: { 'process.argv': '["",""]' }, loader: { '.css': 'text', '.woff2': 'dataurl', '.svg': 'text' }, logLevel: 'error' }), html = readFileSync('src/index.html', 'utf8').replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'));
const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(html); }).listen(0), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const taille of (O.taille || '430x932').split(',')) {
  const [W, H] = taille.split('x').map(Number), [haut, bas] = ZONES[taille] || [0, 0], ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(O.dpr || 1), isMobile: true, hasTouch: true }), p = await ctx.newPage(); let err = 0;
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && err++ < 12) console.log(m.type(), m.text().slice(0, 500)); }); p.on('pageerror', (e) => { if (err++ < 12) console.log('ERREUR', (e.stack || e.message).slice(0, 700)); });
  await (await ctx.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: haut, topMax: haut, bottom: bas, bottomMax: bas, left: 0, right: 0 } });
  await p.goto(`http://localhost:${srv.address().port}/#pas`); await p.waitForFunction(() => window.__ui?.current(), null, { timeout: 30000 }).catch(() => { console.log('démarrage raté'); process.exit(1); });
  const cadre = O.taille?.includes(',') ? '-' + taille : '', photo = async (nom) => {
    if (O.js) console.log(await p.evaluate(O.js)); const f = `${dir}/${nom.replace(/[^\w.+-]/g, '_')}${cadre}`;
    if (!film) await p.screenshot({ path: f + '.png' }); else { const L = []; for (let i = 0; i < film[0]; i++) { if (i) await p.evaluate((d) => window.__essai.avancer(d, d), film[1]); L.push(`${f}-f${i}.png`); await p.screenshot({ path: L[i] }); } execFileSync('montage', [...L, '-tile', `${Math.min(4, film[0])}x`, '-geometry', '+3+3', f + '-film.png']); execFileSync('rm', L); }
    if (O.controle) for (const x of await p.evaluate(() => window.__essai.controle())) console.log('  ', x);
  };
  try {
    if (O.victoires) await p.evaluate((n) => { window.__essai.avance(n); window.__ui.show('titre'); }, +O.victoires);
    if (id === 'menu') for (const e of liste.split(',')) {
      const [, nom, arg, action] = /^([a-z]+)(?::([^>]+))?(?:>(.+))?$/.exec(e); console.log(taille, e);
      await p.evaluate(([n, a, x]) => { window.__ui.show(n, a ? { id: a, world: parseInt(a) || 1, weapon: a, vue: a } : {}); window.__essai.avancer(1.6, 0.6); if (x) { document.querySelector(`#ui [data-a="${x}"], #ui [data-id="${x}"]`).click(); window.__essai.avancer(0.8, 0.2); } }, [nom, arg, action]); await p.waitForTimeout(60); await p.evaluate(() => window.__essai.avancer(0.1, 0.1)); await photo('menu-' + e);
    } else {
      console.log(taille, id, await p.evaluate(([i, o]) => window.__essai.jouer(i, o), [id, { robot: O.robot, effectif: +O.effectif || 0, graine: +O.graine || 1, ultime: !!O.ultime }])); if (O.chrono) console.log((await p.evaluate(() => window.__essai.chrono())).filter((x) => !/ (tir|touche|mort|passe|or|perte|choc|explosion|portegrandit|eclair|bloque)$/.test(x)).join(' | '));
      for (const m of liste.split(',')) { const [spec, suite] = m.split('!'); console.log(' ', m, '→', await p.evaluate(([x, e]) => window.__essai.jusqua(x, e), [spec, O.elan ? +O.elan : undefined])); if (suite) await p.evaluate((s) => { window.__app[s](); window.__essai.avancer(0.6, 0.1); }, suite); await photo(`${id}-${m}`); if (suite) await p.evaluate(() => window.__app.resume()); }
    }
  } catch (e) { console.log('ÉCHEC', e.message.slice(0, 900)); } await ctx.close();
}
await b.close(); srv.close();
