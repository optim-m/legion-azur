// Point d'entrée : boucle de jeu, entrées tactiles, liaison entre simulation, rendu, interface, son et sauvegarde.
import css from './ui/style.css';
import lilita from '../node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2';
import rubik from '../node_modules/@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2';
import { Sim } from './sim/sim.js';
import { getLevel, endless } from './levels/gen.js';
import { WORLDS } from './data/worlds.js';
import { Save } from './meta/save.js';
import { createRenderer } from './view/renderer.js';
import { createUI } from './ui/ui.js';
import { createAudio } from './audio/audio.js';
import { clamp } from './sim/util.js';
import { surveillerEcran } from './ecran.js';

const st = document.createElement('style');
st.textContent = `@font-face{font-family:'Lilita One';src:url(${lilita}) format('woff2');font-display:block}@font-face{font-family:'Rubik Variable';src:url(${rubik}) format('woff2');font-weight:300 900;font-display:swap}\n${css}`;
document.head.appendChild(st);

const canvas = document.getElementById('jeu'), root = document.getElementById('ui'), splash = document.getElementById('chargement');
const STEP = 1 / 60;
const save = new Save();
const audio = createAudio();
let renderer, ui, sim = null, level = null, mode = 'menu', paused = false, acc = 0, last = 0, ended = 0, lastId = '1-1', menu = { world: 1, heroId: save.s.equip.hero, weaponId: save.s.equip.weapons[0], count: 24 }, wake = null, endlessSeed = 0;

const app = {
  save, audio, host: window.claude ? 'artifact' : 'web',
  get renderer() { return renderer; }, get sim() { return sim; },
  getLevel: (id) => (id === 'infini' ? (level && level.id === 'infini' && mode === 'jeu' ? level : endless(endlessSeed || (endlessSeed = (Date.now() / 1000) | 0), endlessTier())) : getLevel(id, clamp(save.wins(), 6, 110))),
  start(id) {
    lastId = id; level = id === 'infini' ? endless(endlessSeed || ((Date.now() / 1000) | 0), endlessTier()) : getLevel(id, clamp(save.wins(), 6, 110)); endlessSeed = 0;
    const s = save.s, campagne = /^\d+-\d+$/.test(id);
    sim = new Sim(level, { stats: save.stats(), equip: s.equip, weaponLv: s.weapons, diff: campagne ? s.settings.diff : 'normal', morale: campagne ? save.morale(id) : 0, seed: (Math.random() * 1e9) | 0 });
    renderer.setLevel(level); mode = 'jeu'; paused = false; acc = 0; ended = 0; lent = 0; drag = null; keys.clear();
    ui.show(null); ui.hud.show(sim); audio.resume(); audio.ui('ok'); audio.music(WORLDS[level.world - 1].music, { intensity: 0.35 }); audio.preload?.('boss'); awake(true);
  },
  pause() { if (mode !== 'jeu' || paused || ended) return; paused = true; drag = null; ui.show('pause', {}); audio.setIntensity(0.1); audio.pause(); },
  resume() { if (mode !== 'jeu') return; paused = false; last = 0; ui.show(sim && sim.phase === 'autel' ? 'autel' : null, sim && sim.phase === 'autel' ? { offer: sim.offer } : undefined); audio.resume(); audio.setIntensity(0.4); },
  stop() { if (mode === 'jeu') leave(); }, // partie effacée en cours de combat : rien n'est compté
  quit() { if (mode === 'jeu' && sim && !sim.result && level.id === 'infini') { paused = false; audio.resume(); ui.show(null); sim.finish(false); return; } const w = level ? level.world : 1, special = level && !/^\d+-\d+$/.test(level.id); leave(); ui.show(special ? 'defis' : 'carte', { world: w }); },
  retry() { app.start(lastId); },
  next() { const m = /^(\d+)-(\d+)$/.exec(lastId); const id = m ? save.nextLevel(+m[1], +m[2]) : null; const w = level ? level.world : 1; leave(); if (id) { ui.show('carte', { world: +id.split('-')[0] }); ui.show('mission', { id }); } else ui.show('carte', { world: w }); },
  cmd: {
    swap() { if (sim && !paused && sim.swap()) audio.ui('tap'); }, power() { if (sim && !paused) sim.usePower(); }, ult() { if (sim && !paused) sim.useUlt(); },
    pick(i) { if (!sim || sim.phase !== 'autel') return; if (sim.pick(i)) { audio.ui('carte'); drag = null; last = 0; if (sim.phase !== 'autel' && !paused) ui.show(null); } },
    reroll() { if (sim && sim.reroll()) ui.show('autel', { offer: sim.offer }); },
  },
  setSettings(p) { Object.assign(save.s.settings, p); applySettings(); save.commit(); },
  menuScene(p) { Object.assign(menu, p); if (p.world) audio.preload?.(WORLDS[p.world - 1].music); },
};
function endlessTier() { return clamp(save.wins() + 4, 8, 110); }
function leave() { mode = 'menu'; sim = null; paused = false; ended = 0; ui.hud.hide(); audio.resume(); audio.music('menu', { intensity: 0.5 }); awake(false); }
function applySettings() { const s = save.s.settings; audio.setVolumes({ sfx: s.sfx, music: s.music }); if (s.quality !== 'auto') renderer.setQuality(s.quality); else renderer.setQuality('auto'); renderer.setShake?.(s.shake); renderer.setNumbers?.(s.numbers); }
async function awake(on) { try { if (on && !wake) { wake = await navigator.wakeLock?.request('screen'); wake?.addEventListener?.('release', () => { wake = null; }); } else if (!on && wake) { await wake.release(); wake = null; } } catch { wake = null; } }

// ---------------------------------------------------------------- entrées : le pouce glisse n'importe où sur l'écran
let drag = null; const keys = new Set(), doigts = new Map(); // doigts posés sur la piste : le premier commande, puis la main passe à celui qui reste
const saisir = (id, x, y) => { drag = { id, x, y, ox: x, oy: y, base: sim.squad.x, tr: sim.squad.turned }; };
canvas.addEventListener('pointerdown', (e) => { audio.unlock(); if (e.isPrimary) { doigts.clear(); drag = null; } doigts.set(e.pointerId, [e.clientX, e.clientY]); if (mode !== 'jeu' || !sim || drag) return; saisir(e.pointerId, e.clientX, e.clientY); try { canvas.setPointerCapture(e.pointerId); } catch { /* sans gravité */ } });
canvas.addEventListener('pointermove', (e) => {
  if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, [e.clientX, e.clientY]);
  if (!drag && mode === 'jeu' && sim && !paused && sim.phase !== 'autel') saisir(e.pointerId, e.clientX, e.clientY); // doigt resté posé pendant l'autel ou la pause
  if (!drag || e.pointerId !== drag.id || !sim) return; const s = save.s.settings.sens;
  const q = sim.squad; if (drag.tr !== q.turned) { drag.tr = q.turned; drag.x = e.clientX; drag.base = q.x; } // volte-face : le geste repart de la position actuelle
  const k = ((sim.width * 1.3) / Math.min(canvas.clientWidth, canvas.clientHeight * 0.62)) * s * (q.turned ? -1 : 1); const lim = Math.max(0.5, sim.width / 2 - q.halfW); let t = drag.base + (e.clientX - drag.x) * k;
  if (t > lim || t < -lim) { t = clamp(t, -lim, lim); drag.x = e.clientX; drag.base = t; } // pas de zone morte quand on revient
  sim.setTarget(t);
});
const drop = (e) => { doigts.delete(e.pointerId); if (drag && e.pointerId === drag.id) { drag = null; const r = [...doigts].pop(); if (r && sim && mode === 'jeu') saisir(r[0], ...r[1]); } };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('lostpointercapture', drop);
addEventListener('keydown', (e) => { if (mode !== 'jeu' || e.repeat || e.target.closest?.('input,textarea')) return; keys.add(e.code); const c = app.cmd; if (e.code === 'Space') { c.ult(); e.preventDefault(); } else if (e.code === 'KeyE') c.power(); else if (e.code === 'KeyQ' || e.code === 'KeyA' && e.shiftKey) c.swap(); else if (e.code === 'Escape') paused ? app.resume() : app.pause(); else if (/^Digit[1-4]$/.test(e.code)) c.pick(+e.code[5] - 1); });
addEventListener('keyup', (e) => keys.delete(e.code));
function keyboard(dt) { if (!keys.size || !sim) return; const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0); if (x) sim.setTarget(clamp(sim.squad.tx + x * 18 * dt * (sim.squad.turned ? -1 : 1), -sim.width / 2, sim.width / 2)); }
for (const ev of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) document.addEventListener(ev, (e) => { if (ev !== 'contextmenu' || !e.target.closest?.('textarea')) e.preventDefault(); });
document.addEventListener('touchmove', (e) => { if (e.cancelable && (e.touches.length > 1 || e.target === canvas)) e.preventDefault(); }, { passive: false }); // les menus gardent leur défilement
addEventListener('pointerdown', () => audio.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'jeu' && sim && sim.result && ended < 100) { ended = 100; finish(); } app.pause(); audio.pause(); } else { audio.resume(); if (paused) audio.pause(); last = 0; if (mode === 'jeu') awake(true); } });

// ---------------------------------------------------------------- boucle
let shownOffer = null, lent = 0; // lent : secondes de ralenti restantes (contact avec la dernière armée, mort d'un boss)
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden) return; let dt = last ? Math.min(0.1, (t - last) / 1000) : STEP; last = t; if (Math.abs(dt - STEP) < 0.0015) dt = STEP; // Safari arrondit l'heure à la milliseconde
  try { mode === 'jeu' && sim ? play(dt) : ui.opaque?.() || renderer.renderMenu(dt, menu); apresImage(t, mode + ui.current()); veillerImage(dt); } catch (e) { fail(e); }
}
// iOS ne rend pas toujours l'image qu'il a reprise (mémoire) : après 8 s d'écran vide, la page repart d'elle-même, au plus une fois par minute. La partie enregistrée n'y perd rien.
let aveugle = 0; function veillerImage(dt) {
  aveugle = renderer.lost ? aveugle + dt : 0; if (aveugle < 8) return; aveugle = 0;
  try { if (Date.now() - (+window.sessionStorage.getItem('legion-image') || 0) < 60000) return; window.sessionStorage.setItem('legion-image', String(Date.now())); } catch { return; } location.reload();
}
let errs = 0; function fail(e) { if (errs++ < 3) console.error(e); }
function play(dt) {
  if (renderer.lost && !paused && !ended) app.pause(); // image perdue (mémoire du téléphone) : le combat attend
  if (!paused) {
    keyboard(dt); if (lent > 0) { lent -= dt; dt *= 0.38; } acc = Math.min(acc + dt, STEP * 5); while (acc >= STEP) { sim.step(STEP); acc -= STEP; }
    if (sim.phase === 'autel') { if (shownOffer !== sim.offer) { shownOffer = sim.offer; drag = null; if (ui.current() !== 'autel') ui.show('autel', { offer: sim.offer }); } acc = 0; } else shownOffer = null;
  }
  const ev = sim.events; try { renderer.render(sim, paused || sim.phase === 'autel' ? 1 : acc / STEP, paused ? 0 : dt); } catch (e) { fail(e); } ui.hud.update(sim, paused ? 0 : dt);
  if (!paused) audio.onEvents(ev, sim); if (ev.length) { ui.hud.onEvents(ev, sim); for (const x of ev) if (x.e === 'conseil') ui.toast(x.txt, 'conseil'); else if (x.e === 'bossarrive') audio.music('boss', { intensity: 0.9 }); else if (x.e === 'choc' && x.debut && x.finale && x.n > 8) lent = 0.45; else if (x.e === 'bossmort') { lent = 0.8; if (level.mode !== 'boss') audio.music(WORLDS[level.world - 1].music, { intensity: 0.5 }); } else if (x.e === 'ultpret' && !save.s.seen.ult) { save.s.seen.ult = 1; ui.toast('Ultime prêt : gardez-le pour une grosse armée rouge ou un boss', 'conseil'); } ev.length = 0; }
  if (!paused) { let n = sim.boss ? 0.95 : clamp(0.3 + sim.enemies.length / 160 + (sim.chaser ? 0.3 : 0), 0.3, 0.95); audio.setIntensity(n); }
  if ((sim.phase === 'gagne' || sim.phase === 'perdu') && !paused) { ended += dt; if (ended > (sim.phase === 'gagne' ? 1.7 : 1.3) && ended < 100) { ended = 100; finish(); } }
}
function finish() {
  const r = sim.result, reward = save.applyResult(level, r); audio.ui(r.win ? 'gagne' : 'perdu'); audio.music('menu', { intensity: 0.3 }); ui.hud.hide(); ui.show('resultat', { level, result: r, reward });
}

// ---------------------------------------------------------------- démarrage
let taille = ''; const size = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, d = Math.min(window.devicePixelRatio || 1, 2), c = [w, h, d].join(); if (w && h && c !== taille) { taille = c; renderer.resize(w, h, d); } };
let apresImage = () => {};
async function boot() {
  try { await Promise.race([Promise.all([document.fonts.load("40px 'Lilita One'"), document.fonts.load("16px 'Rubik Variable'")]), new Promise((r) => setTimeout(r, 2500))]); } catch { /* police de secours */ }
  try { renderer = createRenderer(canvas, { quality: save.s.settings.quality }); } catch (e) { console.error(e); splash.innerHTML = '<p>La 3D (WebGL) n’est pas disponible sur ce navigateur. Ouvrez le jeu dans Safari à jour.</p>'; return; }
  size(); addEventListener('resize', size); window.visualViewport?.addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250)); apresImage = surveillerEcran(canvas, size);
  ui = createUI(root, app); if (window.__TEST__) window.__ui = ui; applySettings(); menu.world = +save.suggested().split('-')[0]; ui.show('titre', {}); audio.music('menu', { intensity: 0.5 }); requestAnimationFrame(frame); splash.classList.add('fini'); setTimeout(() => splash.remove(), 600);
  mirror();
}
// Miroir de sauvegarde dans la base privée de l'artefact (survit à l'effacement du stockage Safari).
async function mirror() {
  if (!window.claude?.use) return;
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const doc = db.doc('data/users/' + id + '/sauvegarde'); let snap = null; for (let k = 1; !snap; k++) { try { snap = await doc.get(); } catch { if (k > 6) return; await new Promise((r) => setTimeout(r, 3000 * k)); } }
    while (mode !== 'menu') await new Promise((r) => setTimeout(r, 300)); // une bataille est en cours : on compare au retour au menu
    const got = snap && snap.exists ? snap.data() : null; if (got && got.json) { try { const o = JSON.parse(got.json), a = save.age(o), b = save.age(save.s), d = a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; if (o.levels && d > 0) { // la partie la plus avancée gagne, pas la plus récente
      save.s = save.sane(o); save.commit(); applySettings(); ui.refresh(); } } catch { /* sauvegarde illisible : on garde la locale */ } } else if (snap && snap.metadata && snap.metadata.fromCache) return;
    let tm = null, busy = false; const push = async () => { if (busy) { tm = setTimeout(push, 2000); return; } busy = true; try { await doc.set({ json: JSON.stringify(save.s), t: save.s.t }); } catch { /* prochaine fois */ } busy = false; }; save.mirror = () => { clearTimeout(tm); tm = setTimeout(push, 2500); }; document.addEventListener('visibilitychange', () => { if (document.hidden && tm) { clearTimeout(tm); tm = null; push(); } }); if (save.s.t && (!got || got.t !== save.s.t)) save.mirror();
  } catch { /* hors artefact */ }
}
if (window.__TEST__) window.__app = app;
boot();
