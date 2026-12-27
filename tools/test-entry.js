// Page d'essai du jeu complet : le vrai main.js, avec un robot aux commandes. Pilotée par tools/shot.mjs, et par tools/tactile.mjs pour les essais au doigt.
// Avec « #pas » dans l'adresse, le temps est tenu à la main : jeu, animations et minuteries avancent du même pas, quelle que soit la lenteur du rendu logiciel.
import { nid } from '../src/sim/commun.js';

window.__TEST__ = true;
const manuel = location.hash === '#pas'; let t = 0, num = 0, images = [], dessine = true; const attente = new Map();
if (manuel) {
  performance.now = () => t; Object.defineProperty(Event.prototype, 'timeStamp', { get: () => t });
  window.requestAnimationFrame = (f) => { images.push([++num, f]); return num; }; window.cancelAnimationFrame = (id) => { images = images.filter((x) => x[0] !== id); };
  window.setTimeout = (f, ms = 0, ...a) => { attente.set(++num, { f, a, t: t + ms }); return num; }; window.clearTimeout = (id) => { attente.delete(id); };
}
import('../src/main.js');
let Bot; if (manuel) import('./bot.mjs').then((m) => { ({ Bot } = m); }); // le robot ne sert qu'au temps tenu à la main
const app = () => window.__app, ui = () => window.__ui, vus = new WeakSet();
function animations(ms) {
  for (const a of document.getAnimations()) {
    if (!vus.has(a)) { vus.add(a); a.pause(); a.currentTime = 0; continue; } a.currentTime += ms;
    if (a.currentTime >= a.effect.getComputedTiming().endTime) { const f = a.onfinish; a.onfinish = null; a.finish(); f?.call(a); }
  }
}
function pas(ms = 1000 / 60) {
  t += ms; for (const [id, m] of [...attente].sort((a, b) => a[1].t - b[1].t)) if (m.t <= t && attente.delete(id)) m.f(...m.a);
  const L = images; images = []; for (const [, f] of L) f(t); animations(ms);
}
// Le rendu 3D n'est utile que juste avant la capture.
function brancher() { const R = app().renderer; if (R.__vrai) return; R.__vrai = [R.render, R.renderMenu]; const [r, m] = R.__vrai; R.render = (...a) => dessine && r(...a); R.renderMenu = (...a) => dessine && m(...a); }
const vider = () => { const g = document.getElementById('jeu').getContext('webgl2'); if (g) g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); };
function avancer(s, img = 0.4) { // s secondes, dont les `img` dernières dessinées (30 images par seconde) ; img négatif : rien n'est dessiné
  brancher(); const n = Math.round(s * 60), m = Math.max(0, Math.min(n, Math.round(img * 60))); dessine = false; for (let i = 0; i < n - m; i++) pas();
  if (img < 0) return; dessine = true; for (let i = 0; i < m; i += 2) { pas(1000 / 30); if (i % 8 === 0) vider(); } pas(1); vider();
}

let chrono = [], opts = {};
function lancer(id) { // même hasard à chaque lancement : la partie se rejoue à l'identique
  while (nid() % 100); // le robot se sert des numéros d'objets
  const alea = Math.random; Math.random = () => (opts.graine || 1) / 97; app().start(id); Math.random = alea;
  const s = app().sim, bot = new Bot(s, opts.robot || 'mieux', opts.graine || 1), step = s.step.bind(s), pick = s.pick.bind(s); let ici = 0;
  if (opts.effectif) { while (s.squad.count < opts.effectif) s.recrue(0, 0); s.formation(true); for (const p of s.soldiers) { p.x = p.px = p.fx; p.z = p.pz = -p.fd; p.t = 1; } }
  if (opts.ultime) s.ult.charge = 100;
  s.pick = (i) => { const r = pick(i); if (r && s.phase !== 'autel') ui().show(null); return r; };
  s.step = (dt) => { if (s.phase !== 'autel') { ici = 0; bot.act(dt); } else if (s.sec || ici++ > 50) bot.act(dt); step(dt); };
  return s;
}
function jouer(id, o) {
  opts = o; chrono = []; let s = lancer(id); s.sec = true; while (s.phase !== 'gagne' && s.phase !== 'perdu' && s.time < 400) { s.step(1 / 60); for (const e of s.events) chrono.push([e.e, s.time]); s.events.length = 0; }
  const r = `${s.mode} « ${s.level.nom} » ${s.depart} soldats, ${s.finale || s.rival?.n} à battre : ${s.phase} en ${s.time.toFixed(0)} s, ${s.squad.count} soldats`; s = lancer(id); return r;
}
// « 12 », « porte#2+0.3 », « intro+0.4 » (bandeau du départ), « autel+0.5 », « fin+2 » (écran de résultat)
function jusqua(spec, elan = 1.4) {
  brancher(); const m = /^([a-z]*)(?:#(\d+))?([+-]?[\d.]*)$/.exec(spec), d = +(m[3] || 0), s = app().sim; let but = d, g = 0;
  const terme = { fin: () => ui().current() === 'resultat', autel: () => ui().current() === 'autel', gagne: () => s.phase === 'gagne', perdu: () => s.phase === 'perdu' }[m[1]]; if (m[1] === 'intro') { avancer(d, d); return etat(); } if (terme) { dessine = false; while (!terme() && ui().current() !== 'resultat' && g++ < 40000) pas(); avancer(d, Math.min(d, m[1] === 'autel' ? 0.5 : 1)); return etat(); }
  if (m[1]) { const L = chrono.filter((x) => x[0] === m[1]); if (!L.length) return 'événement absent ; présents : ' + [...new Set(chrono.map((x) => x[0]))].join(' '); but = L[Math.min(+(m[2] || 1), L.length) - 1][1] + d; }
  dessine = false; while (s.time < but - elan && ui().current() !== 'resultat' && g++ < 60000) pas();
  dessine = true; g = 0; while (s.time < but - 1e-6 && ui().current() !== 'resultat' && g++ < 400) { pas(1000 / 30); if (g % 4 === 0) vider(); } vider(); return etat();
}
function etat() { const s = app().sim; return s ? `t=${s.time.toFixed(1)} ${s.phase} ${s.squad.count} soldats, ${s.enemies.length} rouges${s.boss ? ', boss ' + s.boss.n : ''}${s.rival ? ', rival ' + s.rival.n : ''}${s.chaser ? ', horde ' + s.chaser.n : ''} ; écran ${ui().current()}` : 'écran ' + ui().current(); }
function avance(victoires) { // sauvegarde d'un joueur avancé
  const s = app().save, e = s.s; e.or = 50000; e.gemmes = 300; e.stats.runs = victoires * 2; e.stats.kills = victoires * 900; e.stats.maxArmy = Math.min(2000, 100 + victoires * 20);
  for (let w = 1, k = 0; w <= 10; w++) for (let i = 1; i <= 12 && k < victoires; i++, k++) e.levels[w + '-' + i] = { st: [7, 3, 5, 1][k % 4], best: 100, time: 60, tries: 1 };
  if (victoires > 20) { for (const w of ['gatling', 'givre', 'tesla', 'laser', 'rail', 'vide', 'mortier', 'essaim']) e.weapons[w] = { lvl: 6, evo: 'A' }; e.tech = { effectif: 6, poudrerie: 4, armurerie: 2 }; e.relics = { corne: { lvl: 2 }, etendard: { lvl: 1 }, coeur: { lvl: 3 } }; e.equip.relics = ['corne', 'etendard', null]; } s.commit();
}
// Contrôle de la mise en page : textes de moins de 13 px, cibles de moins de 44 px, éléments qui sortent de l'écran ou du cadre qui les coupe.
function controle() {
  const R = document.getElementById('ui'), W = innerWidth, L = new Set(), nom = (n) => (n.className?.baseVal ?? n.className ?? n.tagName).toString().slice(0, 34) + ' « ' + n.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) + ' »', hors = (n, dir) => { for (let p = n.parentElement; p && p !== R; p = p.parentElement) { const o = getComputedStyle(p); if (dir === 'x' ? /auto|scroll/.test(o.overflowX) && p.scrollWidth > p.clientWidth + 1 : /auto|scroll/.test(o.overflowY)) return true; } return false; };
  for (const n of R.querySelectorAll('*')) {
    const c = getComputedStyle(n), b = n.getBoundingClientRect(); if (!b.width || !b.height || c.visibility === 'hidden' || n.closest('svg') || !n.checkVisibility?.({ opacityProperty: true })) continue;
    const texte = [...n.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim());
    if (texte) { if (parseFloat(c.fontSize) < 13) L.add(`petit ${c.fontSize} ${nom(n)}`); if (!hors(n, 'x') && (b.left < -1 || b.right > W + 1)) L.add(`hors écran ${nom(n)}`); if (n.scrollWidth > n.clientWidth + 2 && c.display !== 'inline' && c.overflowX !== 'visible') L.add(`coupé ${nom(n)}`); if (!hors(n, 'y') && (b.top < -1 || b.bottom > innerHeight + 1)) L.add(`hors écran (haut ou bas) ${nom(n)}`); }
    if ((n.matches('button,input') || n.dataset.a) && c.pointerEvents !== 'none' && (b.width < 43.5 || b.height < 43.5)) L.add(`cible ${Math.round(b.width)}×${Math.round(b.height)} ${nom(n)}`);
    if (n.children.length && n.textContent.trim() && !n.matches('.onglet-ic,.grille4,.cmdt-g,.mondes,.chemin,.foes,.res-corps,.res-etoiles') && !hors(n, 'x') && !n.matches('.la-hud,.la-hud *,.la-coffre,.la-coffre *') && n.scrollWidth > n.clientWidth + 2 && c.display !== 'inline') L.add(`déborde de ${n.scrollWidth - n.clientWidth} px ${nom(n)}`);
  }
  return [...L];
}
// Le robot regarde et dit où il irait, ce qu'il presserait ; il ne touche à rien. tools/flux.mjs en fait des gestes de doigt.
let guide = null;
function conseiller(robot, dt) {
  const s = app().sim; if (!s) return null;
  if (guide?.s !== s) { const g = guide = { s, x: 0, doigts: [] }, note = { setTarget: (x) => { g.x = x; }, usePower: () => g.doigts.push('pouvoir'), useUlt: () => g.doigts.push('ult'), swap: () => g.doigts.push('arme') }; g.bot = new Bot(new Proxy(s, { get: (o, k) => note[k] || (typeof o[k] === 'function' ? o[k].bind(o) : o[k]) }), robot, 1); }
  guide.doigts.length = 0; if (s.phase === 'run') guide.bot.act(dt);
  return { ecran: ui().current(), phase: s.phase, t: s.time, x: guide.x, tx: s.squad.tx, sq: s.squad.x, n: s.squad.count, tourne: s.squad.turned, cote: s.squad.cote, largeur: s.width, doigts: guide.doigts.slice(), pret: { pouvoir: s.power.cd <= 0, ult: s.ult.charge >= 100 } };
}
window.__essai = { conseiller, avancer, jouer, jusqua, avance, controle, etat, chrono: () => chrono.map(([e, x]) => x.toFixed(1) + ' ' + e) };
