// Page d'essai : moteur + image + robot, sans interface. Pilotée par tools/vue.mjs.
import { Sim } from '../src/sim/sim.js'; import { getLevel, endless } from '../src/levels/gen.js'; import { createRenderer } from '../src/view/renderer.js'; import { loadoutFor } from './meta.mjs'; import { Bot } from './bot.mjs';
import lilita from '../node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2';
const st = document.createElement('style'); st.textContent = `@font-face{font-family:'Lilita One';src:url(${lilita}) format('woff2')}html,body{margin:0;height:100%;background:#0a1540;overflow:hidden}canvas{position:fixed;inset:0;width:100%;height:100%;display:block}#info{position:fixed;left:6px;top:6px;font:12px monospace;color:#fff;background:#0008;padding:2px 5px}`; document.head.append(st);
const cv = document.createElement('canvas'), info = document.createElement('div'); info.id = 'info'; document.body.append(cv, info); let R, sim, bot, level, T0 = 0;
async function init(q) { await document.fonts.load("40px 'Lilita One'"); R = createRenderer(cv, { quality: q || 'haute' }); R.setQuality(q || 'haute'); R.resize(innerWidth, innerHeight, devicePixelRatio); }
let reco = null, chrono_ = []; // chrono_ : événements de la partie, connus d'avance grâce à une première partie jouée sans image (même graine)
function creer(id, o) { const m = /^(\d+)-(\d+)$/.exec(id), n = m ? (+m[1] - 1) * 12 + +m[2] : 40; level = id === 'infini' ? endless(o.seed || 7, n) : getLevel(id, n); const M = loadoutFor(n, level); const s = new Sim(level, { stats: M.stats, equip: M.equip, weaponLv: M.weaponLv, seed: o.seed || 1, effectif: o.effectif }); return [s, new Bot(s, o.skill || 'mieux', o.seed || 1)]; }
function niveau(id, o = {}) {
  let t = 0; chrono_ = []; const [a, b] = creer(id, o); while (t++ < 60000) { b.act(1 / 60); a.step(1 / 60); for (const e of a.events) chrono_.push([e.e, a.time]); a.events.length = 0; if (a.phase === 'gagne' || a.phase === 'perdu') break; } reco = a;
  [sim, bot] = creer(id, o); T0 = 0; R.setLevel(level); return { mode: level.mode, monde: level.world, longueur: level.length, depart: sim.depart, finale: sim.finale, fin: a.phase, duree: +a.time.toFixed(1), arrivee: a.squad.count, max: a.squad.maxCount };
}
function pas() { bot.act(1 / 60); sim.step(1 / 60); }
const cherche = (spec) => { const m = /^([a-z]*)(?:#(\d+))?([+-]?[\d.]*)$/.exec(spec); return { ev: m[1], n: +(m[2] || 1), d: +(m[3] || 0) }; };
const fini = () => (sim.phase === 'gagne' || sim.phase === 'perdu') && (T0 += 1 / 60) > 4;
const attendre = () => { const g = cv.getContext('webgl2'); if (g) g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); }; // vide la file du rendu logiciel
// Avance jusqu'à l'instant voulu : secondes, ou « evenement#n+delai » ; image seulement dans la dernière `elan` seconde (animations établies).
function avance(spec, elan = 1.4) {
  const c = cherche(spec); let but = c.d, g = 0; if (c.ev) { const L = chrono_.filter((x) => x[0] === c.ev); if (!L.length) throw new Error('événement absent : ' + c.ev + ' ; présents : ' + [...new Set(chrono_.map((x) => x[0]))].join(' ')); but = L[Math.min(c.n, L.length) - 1][1] + c.d; }
  while (sim.time < but - elan && !fini() && g++ < 60000) { pas(); sim.events.length = 0; }
  let s = 0; const t1 = sim.time; while (sim.time < but - 1e-6 && !fini() && s++ < 400) { pas(); if (sim.time < but) pas(); R.render(sim, 1, 1 / 30); sim.events.length = 0; if (s % 4 === 0) attendre(); } void t1;
  R.render(sim, 1, 1 / 60); sim.events.length = 0; attendre(); return etat();
}
const photo = () => { R.render(sim, 1, 0); return cv.toDataURL('image/png'); };
function image(dt) { const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i++) pas(); R.render(sim, 1, n / 60); sim.events.length = 0; return etat(); }
function etat() { const q = sim.squad, s = R.stats; const t = `t=${sim.time.toFixed(2)} n=${q.count} rouges=${sim.enemies.length}${sim.boss ? ' boss=' + sim.boss.n : ''}${sim.rival ? ' rival=' + sim.rival.n : ''}${sim.chaser ? ' horde=' + sim.chaser.n : ''} ${sim.phase} | ${s ? JSON.stringify(s) : ''}`; info.textContent = `${level.id} ${t}`.slice(0, 90); return t; }
function menu(o, d = 2) { for (let i = 0; i < d * 30; i++) { R.renderMenu(1 / 30, o); if (i % 4 === 0) attendre(); } return cv.toDataURL('image/png'); }
function chrono(n = 30) { const t0 = performance.now(); for (let i = 0; i < n; i++) { pas(); R.render(sim, 1, 1 / 60); sim.events.length = 0; attendre(); } return ((performance.now() - t0) / n).toFixed(1) + ' ms/image (rendu logiciel)'; }
window.__vue = { init, niveau, avance, image, photo, etat, menu, chrono, vus: () => chrono_.map((v) => v[1].toFixed(2) + ' ' + v[0]), get sim() { return sim; }, get R() { return R; } }; void reco;
