// Captures du jeu sans interface : moteur + image + robot. Avance vite, puis dessine le moment voulu.
// Usage : node tools/vue.mjs <niveau|menu> <moments> <dossier> [option=valeur…]
//   moments : secondes ou « evenement#n+delai », séparés par des virgules. Ex. : 4,porte+0.3,choc#2+0.5,bossarrive+2,gagne+1
//   options : skill=mieux|bon|hasard|centre|pire  effectif=800  seed=1  qualite=haute|moyenne|basse  taille=430x932  dpr=1  film=8x0.08 (8 images espacées de 0,08 s après chaque moment, montées en planche)  js=<code après chaque capture>
import { createRequire } from 'node:module'; import { build } from 'esbuild'; import { mkdirSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import http from 'node:http';
const { chromium } = createRequire('/opt/node-tools/')('playwright'); const [id = '1-1', moments = '4', dir = 'vues', ...reste] = process.argv.slice(2), O = Object.fromEntries(reste.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)])); const [W, H] = (O.taille || '430x932').split('x').map(Number); mkdirSync(dir, { recursive: true });
const r = await build({ entryPoints: ['tools/vue-entry.js'], bundle: true, write: false, format: 'esm', target: ['safari16.4'], define: { 'process.argv': '["",""]' }, loader: { '.css': 'text', '.woff2': 'dataurl', '.svg': 'text' }, logLevel: 'error' }); const html = '<!doctype html><meta charset=utf-8><body><script type=module>' + r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--') + '</script>';
const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(html); }).listen(0), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(O.dpr || 1) })).newPage(); let err = 0;
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && err++ < 12) console.log(m.type(), m.text().slice(0, 700)); }); p.on('pageerror', (e) => { if (err++ < 12) console.log('ERREUR', (e.stack || e.message).slice(0, 900)); });
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.__vue, null, { timeout: 20000 }).catch(() => { console.log('démarrage raté'); process.exit(1); });
const ecrire = (f, u) => writeFileSync(f, Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')), photo = async (f) => ecrire(f, await p.evaluate(() => window.__vue.photo()));
try {
  await p.evaluate((q) => window.__vue.init(q), O.qualite || 'haute');
  if (id === 'menu') { for (const w of moments.split(',')) { ecrire(`${dir}/menu-${w}.png`, await p.evaluate((w) => window.__vue.menu({ world: +w, weaponId: 'gatling', count: 40 }), w)); } }
  else {
    console.log(id, JSON.stringify(await p.evaluate(([id, o]) => window.__vue.niveau(id, o), [id, { skill: O.skill, seed: +(O.seed || 1), effectif: O.effectif ? +O.effectif : undefined }]))); const film = O.film ? O.film.split('x').map(Number) : null;
    for (const m of moments.split(',')) { const nom = `${dir}/${id}-${m.replace(/[^\w.+-]/g, '_')}`; console.log(m, '→', await p.evaluate((m) => window.__vue.avance(m), m)); if (O.js) console.log(await p.evaluate(O.js));
      if (!film) await photo(nom + '.png'); else { const L = []; for (let i = 0; i < film[0]; i++) { if (i) await p.evaluate((d) => window.__vue.image(d), film[1]); L.push(`${nom}-f${i}.png`); await photo(L[i]); } execFileSync('montage', [...L, '-tile', `${Math.min(4, film[0])}x`, '-geometry', '+3+3', nom + '-film.png']); execFileSync('rm', L); } }
    if (O.chrono) console.log(await p.evaluate(() => window.__vue.chrono(30)));
  }
} catch (e) { console.log('ÉCHEC', e.message.slice(0, 900)); }
await b.close(); srv.close();
