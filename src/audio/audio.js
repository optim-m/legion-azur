// Son de Légion Azur : tout est synthétisé, aucun fichier. Point d'entrée : createAudio().
//   effets.js (recettes) + instruments.js (orchestre) → fabrique.js (rendu par tranches) → voix.js / sequenceur.js (lecture)
import { EFFETS, ORDRE_UI, PRISES, rendrePrise, viderPrises } from './effets.js';
import { MIX, DEBITS, MATIERE, IMPACT, GAMMES } from './mixage.js';
import { Fabrique } from './fabrique.js';
import { Voix, Continu } from './voix.js';
import { Musique } from './sequenceur.js';
import { TRANSPO_BOSS } from './partitions.js';
import { reponseSalle } from './dsp.js';

const HORIZON = 0.35, BATTEMENT = 60; // s programmées d'avance, ms entre deux passages
const courbe = (v) => Math.pow(Math.min(1, Math.max(0, v)), 1.6); // curseur → gain
const borne = (x, a, b) => x < a ? a : x > b ? b : x;

/**
 * options (tests) : { contexte : AudioContext/OfflineAudioContext injecté, horloge : () => s, synchrone : rendu immédiat des échantillons }
 */
export function createAudio(options = {}) {
  const fab = new Fabrique({ synchrone: !!options.synchrone }), mus = new Musique(fab), test = !!options.contexte;
  let ctx = null, N = null, voix = null, continus = null; // contexte, noeuds, voix, armes continues
  let vSfx = 0.8, vMus = 0.55, piste = null, intensite = 0.5, monde = 0, enPause = false, cachee = false, minuteur = 0, ouvertLe = -1e9;
  let tFige = 0, ctPrec = -1, malade = 0; // surveillance iOS : contexte « running » mais horloge figée
  const maintenant = options.horloge || (() => ctx ? ctx.currentTime : 0);
  const dernier = new Map(), jetons = {}; for (const g in DEBITS) jetons[g] = { n: DEBITS[g][1], t: 0 };
  let graine = 12345; const alea = () => { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; };

  // ---------- Graphe : effets et musique → limiteur → arrondi final ----------
  function construire(c) {
    ctx = c; fab.ctx = c; const G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    N = { maitre: G(1.0), sfx: G(0), sfxH: G(1), sfxEnvoi: G(0.3), mus: G(0), musRev: G(0), rev: null, retour: G(0.55), voile: c.createBiquadFilter(), air: c.createBiquadFilter(), lim: c.createDynamicsCompressor(), doux: c.createWaveShaper() };
    N.voile.type = 'lowpass'; N.voile.frequency.value = 18000; N.voile.Q.value = 0.3;
    N.air.type = 'highshelf'; N.air.frequency.value = 2600; N.air.gain.value = 3.5; // présence sur petit haut-parleur
    const L = N.lim; L.threshold.value = -9; L.knee.value = 8; L.ratio.value = 8; L.attack.value = 0.003; L.release.value = 0.16;
    const n = 1025, T = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 1.0, a = Math.abs(x); T[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); } N.doux.curve = T;
    N.sfxH.connect(N.sfx); N.sfxH.connect(N.sfxEnvoi); N.sfx.connect(N.maitre); N.mus.connect(N.air); N.air.connect(N.voile); N.voile.connect(N.maitre);
    N.maitre.connect(L); L.connect(N.doux); N.doux.connect(c.destination);
    fab.demander('salle' + c.sampleRate, () => ({ ch: reponseSalle(c.sampleRate, 1.9), sr: c.sampleRate }), 2); salle();
    voix = new Voix(c, N.sfx, N.sfxH); continus = { flammes: new Continu(c, N.sfx), laser: new Continu(c, N.sfx) }; mus.brancher(c, N.mus, N.musRev);
    dernier.clear(); for (const g in jetons) jetons[g].t = 0; esqFin = 0; tMort = tTesla = tPasse = tics.t = suite.etoile.t = suite.compteur.t = -9; // l'horloge repart de zéro
    volumes(0); demanderPiste();
  }
  /** Réverbération commune : branchée dès que sa réponse est calculée. */
  function salle() {
    const S = !N.rev && fab.prendre('salle' + ctx.sampleRate); if (!S) return;
    try { const R = ctx.createConvolver(); R.normalize = false; R.buffer = S.buf; N.sfxEnvoi.connect(R); N.musRev.connect(R); R.connect(N.retour); N.retour.connect(N.maitre); N.rev = R; } catch { N.rev = N.retour; /* sans réverbération */ }
  }
  const gMus = () => courbe(vMus) * 0.82 * (enPause ? 0.45 : 1);
  function volumes(tau = 0.05) {
    if (!ctx) return; const t = maintenant();
    const poser = (p, v) => { p.cancelScheduledValues(t); if (tau) p.setTargetAtTime(v, t, tau); else p.setValueAtTime(v, t); };
    poser(N.sfx.gain, courbe(vSfx) * 1.55); N.sfxEnvoi.gain.value = 0.3 * courbe(vSfx) * 1.55; poser(N.mus.gain, gMus()); poser(N.musRev.gain, gMus()); poser(N.voile.frequency, enPause ? 750 : 18000);
  }
  /** Baisse la musique à k pendant « tenue » secondes pour laisser passer un grand moment. */
  let esqFin = 0, esqK = 1;
  function esquive(k, tenue) {
    const t = maintenant(), g = gMus(); if (vMus <= 0) return; if (t < esqFin && k > esqK) return; esqFin = t + tenue; esqK = k;
    for (const p of [N.mus.gain, N.musRev.gain]) { p.cancelScheduledValues(t); p.setTargetAtTime(g * k, t, 0.05); p.setTargetAtTime(g, t + tenue, 0.35); }
  }

  // ---------- Lecture d'un effet ----------
  const son = (k, prio) => { const c = 'e:' + k; if (!fab.pret(c) && EFFETS[k]) fab.demander(c, EFFETS[k], prio); return fab.prendre(c); }; // null si pas encore rendu
  const audible = () => ctx && vSfx > 0 && !cachee && (test || ctx.state === 'running' || performance.now() - ouvertLe < 400);
  /** nom : entrée de MIX ; cle : échantillon (par défaut le même nom). Rend true si le son part vraiment. */
  function jouer(nom, { vol = 1, taux = 1, pan = 0, cle = nom, retard = 0 } = {}) {
    const M = MIX[nom]; if (!M || !audible()) return false;
    const t = maintenant(); if (t - (dernier.get(nom) ?? -9) < (M.e || 0)) return false;
    const J = M.g && jetons[M.g]; if (J) { const [debit, res] = DEBITS[M.g]; J.n = Math.min(res, J.n + (t - J.t) * debit); J.t = t; if (J.n < 1) return false; }
    const S = son(cle, 1); if (!S) return false;
    const v = voix.jouer(S, t + retard, M.v * vol, taux * (M.d ? 1 + (alea() * 2 - 1) * M.d : 1), pan, M.p, M.h); if (!v) return false;
    dernier.set(nom, t); if (J) J.n--; if (M.m) esquive(M.m[0], M.m[1]);
    return true;
  }

  // ---------- Accord avec la musique ----------
  /** Vitesse de lecture pour jouer le degré « i » de la gamme en cours à partir d'un do. */
  function degre(i, base = 0) { const P = mus.tonalite, G = GAMMES[P ? P.mode : 'maj'], n = G.notes.length, o = Math.floor(i / n); let s = (P ? P.tonique : 0) + G.notes[i - o * n] + 12 * (o + base); if ((P ? P.tonique : 0) > 6) s -= 12; return Math.pow(2, s / 12); }
  function voisinMajeur() { const P = mus.tonalite; if (!P) return 1; let s = (P.tonique + GAMMES[P.mode].voisin) % 12; if (s > 5) s -= 12; return Math.pow(2, s / 12); }

  // ---------- Événements de la simulation ----------
  let cx = 0, larg = 10, zq = 0, comboLocal = 0, tMort = -9, tTesla = -9, tPasse = -9; const tics = { id: -1, n: 0, t: -9 };
  const pan = (x) => borne(((x ?? cx) - cx) / larg * 1.1, -0.7, 0.7);
  const loin = (z) => z == null ? 1 : 1 / (1 + Math.max(0, z - zq - 4) * 0.022); // plus loin = plus doux
  function ev(e, sim) {
    const t = maintenant();
    switch (e.e) {
      case 'tir': {
        const n = Math.max(1, e.n || 1), force = 0.62 + 0.38 * Math.min(1, Math.log2(n) / 3.6), w = e.w;
        if (continus[w]) { const S = son('boucle_' + w, 1); if (S && audible()) continus[w].tenir(S, t, MIX['boucle_' + w].v * force, w === 'laser' ? Math.pow(2, ((((mus.tonalite?.tonique ?? 0) + 15) % 12) - 6) / 12) : 0.94 + force * 0.1); break; }
        if (w === 'tesla') tTesla = t;
        if (MIX['tir_' + w]) jouer('tir_' + w, { cle: `tir_${w}_${n >= 6 ? 1 : 0}`, vol: force, pan: pan(e.x) * 0.5 }); break; }
      case 'rail': jouer('tir_rail', { cle: 'tir_rail_1', pan: pan(e.x) * 0.5 }); break;
      case 'touche': {
        if (e.crit) jouer('critique', { vol: loin(e.z), pan: pan(e.x) });
        const k = e.fam === 'structure' ? 'touche_bois' : (e.fam === 'blinde' && e.el !== 'feu' && e.el !== 'givre') ? 'touche_metal' : IMPACT[e.el]; if (k) jouer(k, { vol: loin(e.z) * (e.heavy ? 1.35 : 1), pan: pan(e.x) }); break; }
      case 'bloque': jouer('bloque', { vol: loin(e.z), pan: pan(e.x) }); break;
      case 'mort': {
        if (e.boss) break; const l = loin(e.z), p = pan(e.x);
        if (e.elite) { jouer('mort_elite', { vol: l, pan: p }); const m = MATIERE[e.type]; if (m && m !== 'mort_chair') jouer(m, { vol: l, pan: p, retard: 0.03 }); break; }
        comboLocal = t - tMort < 1.6 ? comboLocal + 1 : 0; tMort = t; const c = sim?.stats?.combo ?? comboLocal; // la gamme monte avec le combo, puis scintille en haut
        const i = c < 40 ? Math.floor(c / 4) : 7 + ((c * 3) % 4); if (jouer('pop', { cle: c & 1 ? 'pop_1' : 'pop_0', taux: degre(i + (alea() < 0.3 ? 1 : 0), -1), vol: l * (0.86 + alea() * 0.14), pan: p })) { const m = MATIERE[e.type] || 'mort_chair'; jouer(m, { vol: l * 0.9, pan: p }); } break; }
      case 'eclair': if (t - tTesla > 0.35) jouer('eclair', { vol: 0.8 }); break;
      case 'explosion': {
        const l = loin(e.z), p = pan(e.x); if (e.el === 'givre') { jouer('gelbrise', { vol: l, pan: p }); break; }
        if (e.big) jouer('explosion_g', { vol: Math.max(0.7, l), pan: p * 0.6 }); else if ((e.r || 1) > 1.5) jouer('explosion', { vol: l, pan: p, taux: borne(2.1 / (e.r + 0.4), 0.8, 1.1) }); else jouer('explosion_p', { vol: l * borne(0.55 + (e.r || 1) * 0.3, 0.6, 1), pan: p }); break; }
      case 'gelbrise': jouer('gelbrise', { vol: loin(e.z), pan: pan(e.x) }); break;
      case 'perte': { if (e.cause === 'porte') break; const n = e.n || 1, p = pan(e.x); if (e.cause === 'vide') jouer('chute', { pan: p }); if (n >= 12) jouer('perte_g', { pan: p, vol: borne(0.8 + n / 200, 0.8, 1.1) }); else if (e.cause === 'piege') jouer('perte_piege', { pan: p, vol: 0.65 + Math.min(0.35, n * 0.05) }); else if (e.cause !== 'porte') jouer('perte', { pan: p, vol: 0.55 + Math.min(0.45, n * 0.06), taux: 1.06 - Math.min(0.2, n * 0.018) }); break; }
      case 'gain': { const n = e.n || 1; if (n < 3) { jouer('gain', { cle: 'gain_1', vol: 0.5, taux: voisinMajeur(), pan: pan(e.x) }); break; } jouer('gain', { cle: n < 10 ? 'gain_1' : n < 30 ? 'gain_2' : n < 100 ? 'gain_3' : 'gain_4', taux: voisinMajeur(), vol: 0.85 + Math.min(0.25, n / 600), pan: pan(e.x) * 0.5, retard: e.cause === 'porte' ? 0.09 : 0 }); break; }
      case 'porte': jouer(!e.good ? 'porte_mauvaise' : e.op === 'x' || e.op === 'buff' ? 'porte_multi' : 'porte_bonne', { taux: e.good ? voisinMajeur() : 1, pan: pan(e.x) * 0.5 }); break;
      case 'passe': if (e.ton !== 3 && t - tPasse > 0.06) { tPasse = t; jouer('porte_tic', { taux: degre(Math.round(e.k * 14), -1), vol: 0.5 + e.k * 0.3, pan: pan(e.x) * 0.5 }); } break;
      case 'portefin': if (e.good && e.n > 0) jouer('gain', { cle: e.n < 10 ? 'gain_1' : e.n < 30 ? 'gain_2' : e.n < 100 ? 'gain_3' : 'gain_4', taux: voisinMajeur(), vol: 0.7 }); else if (!e.good && e.n >= 12) jouer('perte_g', { vol: 0.8 }); break;
      case 'portegrandit': { if (tics.id !== e.id || t - tics.t > 1.5) { tics.id = e.id; tics.n = 0; } if (jouer('porte_tic', { taux: degre(Math.min(12, tics.n), -1), vol: 0.75 + Math.min(0.25, tics.n * 0.03), pan: pan(e.x) })) tics.n++; tics.t = t; break; }
      case 'barilcasse': { jouer('baril', { vol: Math.max(0.75, loin(e.z)), pan: pan(e.x) }); const c = e.content && e.content.t; if (c === 'or') jouer('tresor', { retard: 0.1, pan: pan(e.x) }); else if (c === 'soin') jouer('coeur', { retard: 0.12 }); else if (c === 'pouvoir') jouer('coeur', { retard: 0.12, taux: 1.2 }); break; }
      case 'arme': jouer('arme', { retard: 0.06 }); break;
      case 'swap': jouer('swap', { taux: e.cur ? 1.06 : 0.97 }); break;
      case 'forme': jouer('forme', { taux: e.form === 'serre' ? 1.14 : 0.95 }); break;
      case 'pouvoir': jouer('pouvoir_' + e.id); break;
      case 'ultime': jouer('ult_' + e.id); break;
      case 'ultpret': jouer('ultpret'); break;
      case 'or': if ((e.n || 1) >= 40) jouer('tresor', { pan: pan(e.x) }); else jouer('or', { pan: pan(e.x), taux: degre(Math.floor(alea() * 3)) > 1.3 ? 1.12 : 1 }); break;
      case 'relique': jouer('relique'); break;
      case 'combo': { const i = Math.min(5, Math.floor(Math.log2(Math.max(1, e.n / 25)))); jouer('combo', { taux: voisinMajeur() * [1, 1.122, 1.26, 1.335, 1.498, 1.682][Math.max(0, i)] }); break; }
      case 'alerte': jouer('alerte', { pan: pan(e.x) }); break;
      case 'bossarrive': jouer('bossarrive', { vol: e.mini ? 0.8 : 1, taux: e.mini ? 1.12 : 1 }); break;
      case 'bossphase': jouer('bossphase', { taux: 1.08 - (e.n || 2) * 0.05 }); break;
      case 'bossmort': jouer('bossmort'); break;
      case 'vague': jouer('vague', { taux: e.boss || e.n === e.total ? 0.94 : 1 }); break;
      case 'barricade': jouer('barricade', { pan: 0 }); break;
      case 'choc': jouer('choc', { vol: 0.6 + Math.min(0.4, (e.n || 1) * 0.03), pan: pan(e.x) }); break;
      case 'autel': jouer('autel'); break;
      case 'carte': jouer('carte_choisie'); break;
      case 'bouclierbrise': jouer('bouclierbrise', { pan: pan(e.x), vol: e.ennemi ? 0.4 : 1 }); break;
      case 'reveil': jouer('reveil'); break;
      case 'chasse': jouer('chasse', { vol: borne(1.15 - (e.gap || 0) * 0.04, 0.6, 1.1) }); break;
      case 'embuscade': jouer('chasse', { vol: 1 }); break;
      case 'volteface': jouer('volteface'); break;
      case 'gagne': case 'perdu': jouer(e.e); break;
    }
  }

  // ---------- Interface ----------
  const suite = { etoile: { n: 0, t: -9 }, compteur: { n: 0, t: -9 } };
  function ui(nom) {
    if (nom === 'coffre') nom = 'deverrouille'; const t = maintenant();
    if (nom === 'gagne' || nom === 'perdu') return void jouer(nom);
    if (nom === 'etoile') { const s = suite.etoile; if (t - s.t > 3.5 || s.n > 2) s.n = 0; if (jouer('ui_etoile', { taux: [1, 1.26, 1.498][s.n] })) s.n++; s.t = t; return; }
    if (nom === 'compteur') { const s = suite.compteur; if (t - s.t > 0.35) s.n = 0; if (jouer('ui_compteur', { taux: 0.8 + Math.min(0.9, s.n * 0.022) })) s.n++; s.t = t; return; }
    if (MIX['ui_' + nom]) jouer('ui_' + nom);
  }

  // ---------- Musique ----------
  function demanderPiste() { if (vMus <= 0 || piste == null) mus.demander(null); else mus.demander(piste, piste === 'boss' ? TRANSPO_BOSS[monde] : 0); }
  function musique(p, { intensity } = {}) {
    if (p != null && p !== 'menu' && p !== 'boss') { p = Math.abs(Math.floor(Number(p) || 0)) % 10; monde = p; }
    if (intensity != null) regler(intensity); const change = (p ?? null) !== piste; piste = p ?? null; if (change) demanderPiste();
  }
  const regler = (x) => { intensite = borne(Number(x) || 0, 0, 1); mus.cible = intensite; };

  // ---------- Battement : musique d'avance, armes continues, santé du contexte ----------
  function battre(horizon = HORIZON) {
    if (!ctx) return; const t = maintenant(); if (!test && ctx.state !== 'running') return;
    if (!N.rev) salle();
    mus.battre(t, horizon); continus.flammes.veiller(t); continus.laser.veiller(t);
    if (test) return;
    const p = performance.now(); if (ctx.currentTime !== ctPrec) { ctPrec = ctx.currentTime; tFige = p; malade = 0; }
    else if (p - tFige > 1500) { tFige = p; if (malade++ === 0) ctx.suspend().then(() => ctx.resume()).catch(() => {}); } // horloge figée (retour d'appel, AirPods…)
  }
  function cadencer(oui) { if (oui && !minuteur) { tFige = performance.now(); minuteur = setInterval(battre, BATTEMENT); } else if (!oui && minuteur) { clearInterval(minuteur); minuteur = 0; } }

  // ---------- Cycle de vie du contexte (iOS) ----------
  function relancer() {
    if (!ctx || test || cachee) return;
    if (ctx.state === 'closed' || malade > 1) return refaire();
    if (ctx.state !== 'running') { try { ctx.resume()?.catch?.(() => {}); } catch { /* attendra le prochain geste */ } } // 'suspended' ou 'interrupted'
    cadencer(true);
  }
  function refaire() { const vieux = ctx; ctx = null; malade = 0; cadencer(false); try { vieux?.close?.()?.catch?.(() => {}); } catch { /* déjà fermé */ } unlock(); } // les échantillons sont conservés
  function unlock() {
    if (test) { if (!ctx) construire(options.contexte); return; }
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* non pris en charge */ } // respecte l'interrupteur silencieux et la musique du joueur
      try { construire(new AC({ latencyHint: 'interactive' })); } catch { ctx = null; return; }
      ouvertLe = performance.now(); ctx.onstatechange = () => { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !cachee) setTimeout(relancer, 250); };
      try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch { /* facultatif */ } // réveille la sortie sur iOS
    }
    relancer();
  }
  function visibilite() { cachee = document.visibilityState === 'hidden'; if (cachee) { cadencer(false); try { ctx?.suspend?.()?.catch?.(() => {}); } catch { /* rien */ } } else relancer(); }
  if (!test && typeof document !== 'undefined') {
    const geste = () => { if (!ctx || ctx.state !== 'running' || malade > 1) unlock(); };
    for (const n of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(n, geste, { capture: true, passive: true });
    document.addEventListener('visibilitychange', visibilite); addEventListener('pageshow', visibilite); addEventListener('pagehide', () => { cadencer(false); try { ctx?.suspend?.()?.catch?.(() => {}); } catch { /* rien */ } });
  }

  // ---------- Préparation des échantillons en tâche de fond : interface, menu, puis tout le reste ----------
  if (!options.synchrone) {
    ORDRE_UI.forEach((k) => fab.demander('e:' + k, EFFETS[k], 1));
    for (const i in PRISES) for (const m of PRISES[i]) fab.demander(`j:${i}${m}`, () => { rendrePrise(i, m); return VIDE; }, 6);
    for (const k in EFFETS) fab.demander('e:' + k, EFFETS[k], k.startsWith('tir_') || k.startsWith('pop') || k.startsWith('mort') ? 5 : 7);
    fab.demander('j:fin', () => { viderPrises(); return VIDE; }, 99);
  }

  return {
    unlock,
    onEvents(events, sim) {
      if (!ctx || !events.length) return;
      if (sim) { const q = sim.squad; larg = Math.max(4, sim.width || 10); zq = q ? q.z : 0; cx = sim.mode === 'arene' && q ? q.x : 0; }
      try { for (let i = 0; i < events.length; i++) ev(events[i], sim); } catch (err) { if (test) throw err; } // le son ne doit jamais arrêter le jeu
    },
    ui(nom) { if (!ctx) unlock(); try { ui(nom); } catch (err) { if (test) throw err; } },
    music(p, o) { musique(p, o || {}); },
    setIntensity: regler,
    setVolumes({ sfx, music } = {}) { const muet = vMus <= 0; if (sfx != null) vSfx = +sfx || 0; if (music != null) vMus = +music || 0; volumes(); if (muet !== vMus <= 0) demanderPiste(); if (vSfx <= 0 && voix) { const t = maintenant(); voix.toutCouper(t); continus.flammes.arreter(t); continus.laser.arreter(t); } },
    /** Jeu en pause : armes coupées, musique voilée ; les sons d'interface restent. */
    pause() { if (enPause) return; enPause = true; if (!ctx) return; const t = maintenant(); continus.flammes.arreter(t); continus.laser.arreter(t); volumes(0.12); },
    resume() { if (enPause) { enPause = false; volumes(0.2); } relancer(); },
    /** Prépare une piste à l'avance (écran de mission) : départ sans attente. */
    preload(p) { if (p != null) mus.preparer(p === 'menu' || p === 'boss' ? p : Math.abs(Math.floor(+p || 0)) % 10, p === 'boss' ? TRANSPO_BOSS[monde] : 0, 4); },
    /** Diagnostic. */
    etat() { const t = maintenant(); return { contexte: ctx ? ctx.state : 'aucun', piste, intensite: mus.I, voix: voix ? voix.actives(t) : 0, notes: ctx ? mus.pl[0].actifs(t) + mus.pl[1].actifs(t) : 0, enAttente: fab.enAttente, calcul: Math.round(fab.ms), erreur: fab.erreur || null }; },
    _test: test ? { battre, jouer, fab, mus, noeuds: () => N, voix: () => voix } : undefined,
  };
}
const VIDE = { ch: [new Float32Array(1)], sr: 44100 };
