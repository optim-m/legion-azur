// Son de Légion Azur : tout est synthétisé, aucun fichier. Point d'entrée : createAudio().
//   effets.js (recettes) + instruments.js (orchestre) → fabrique.js (rendu par tranches) → voix.js / sequenceur.js (lecture)
//   partie.js : les événements du moteur → les effets ; ici le graphe, les volumes, l'interface, la musique et la vie du contexte sur iPhone.
import { EFFETS, ORDRE_UI, PRISES, rendrePrise, viderPrises } from './effets.js';
import { MIX, DEBITS, COMBAT, GAMMES } from './mixage.js';
import { Fabrique } from './fabrique.js';
import { Voix, Continu } from './voix.js';
import { creerPartie } from './partie.js';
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
  let ctx = null, N = null, voix = null, continus = null; // contexte, noeuds, voix, sons continus
  let vSfx = 0.8, vMus = 0.55, piste = null, monde = 0, enPause = false, cachee = false, minuteur = 0, ouvertLe = -1e9;
  let tFige = 0, ctPrec = -1, malade = 0; // surveillance iOS : contexte « running » mais horloge figée
  const maintenant = options.horloge || (() => ctx ? ctx.currentTime : 0);
  const dernier = new Map(), jetons = {}; for (const g in DEBITS) jetons[g] = { n: DEBITS[g][1], t: 0 };
  let graine = 12345; const alea = () => { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; };

  // ---------- Graphe : effets et musique → limiteur → arrondi final ----------
  function construire(c) {
    ctx = c; fab.ctx = c; const G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    N = { maitre: G(1.0), sfx: G(0), sfxH: G(1), combat: G(1), sfxEnvoi: G(0.3), mus: G(0), musRev: G(0), rev: null, retour: G(0.55), voile: c.createBiquadFilter(), air: c.createBiquadFilter(), lim: c.createDynamicsCompressor(), doux: c.createWaveShaper() };
    N.voile.type = 'lowpass'; N.voile.frequency.value = 18000; N.voile.Q.value = 0.3;
    N.air.type = 'highshelf'; N.air.frequency.value = 2600; N.air.gain.value = 3.5; // présence sur petit haut-parleur
    const L = N.lim; L.threshold.value = -9; L.knee.value = 8; L.ratio.value = 8; L.attack.value = 0.003; L.release.value = 0.16;
    const n = 1025, T = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 1.0, a = Math.abs(x); T[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); } N.doux.curve = T;
    N.combat.connect(N.sfx); N.sfxH.connect(N.sfx); N.sfxH.connect(N.sfxEnvoi); N.sfx.connect(N.maitre); N.mus.connect(N.air); N.air.connect(N.voile); N.voile.connect(N.maitre);
    N.maitre.connect(L); L.connect(N.doux); N.doux.connect(c.destination);
    fab.demander('salle' + c.sampleRate, () => ({ ch: reponseSalle(c.sampleRate, 1.9), sr: c.sampleRate }), 2); salle();
    voix = new Voix(c, [N.sfx, N.sfxH, N.combat]); mus.brancher(c, N.mus, N.musRev);
    const M = { pas: 0.2, tenue: 1, montee: 0.22, chute: 0.15 }; continus = { flammes: new Continu(c, N.combat), laser: new Continu(c, N.combat), melee: new Continu(c, N.sfx, { pas: 0.05, tenue: 0.17, montee: 0.012, chute: 0.025 }), horde: new Continu(c, N.sfx, M) }; for (const k of ['pas_0', 'pas_1', 'pas_2']) continus[k] = new Continu(c, N.sfx, M);
    dernier.clear(); for (const g in jetons) jetons[g].t = 0; esqFin = effFin = 0; effK = 1; suite.etoile.t = suite.compteur.t = -9; partie.remettre(); // l'horloge repart de zéro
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

  /** Tirs, impacts et explosions s'effacent (niveau k) derrière une multiplication ou un choc, puis reviennent. */
  let effK = 1, effFin = 0;
  function effacer(k, tenue) { if (!ctx) return; const t = maintenant(); effFin = Math.max(effFin, t + tenue); if (k < effK - 0.01) { effK = k; N.combat.gain.setTargetAtTime(k, t, 0.03); } }
  function relever(t) { if (effK < 1 && t >= effFin) { effK = 1; N.combat.gain.setTargetAtTime(1, t, 0.18); } }

  // ---------- Lecture d'un effet ----------
  const son = (k, prio) => { const c = 'e:' + k; if (!fab.pret(c) && EFFETS[k]) fab.demander(c, EFFETS[k], prio); return fab.prendre(c); }; // null si pas encore rendu
  const audible = () => ctx && vSfx > 0 && !cachee && (test || ctx.state === 'running' || performance.now() - ouvertLe < 400);
  /** nom : entrée de MIX ; cle : échantillon (par défaut le même nom). Rend true si le son part vraiment. */
  function jouer(nom, { vol = 1, taux = 1, pan = 0, cle = nom, retard = 0 } = {}) {
    const M = MIX[nom]; if (!M || !audible()) return false;
    const t = maintenant(); if (t - (dernier.get(nom) ?? -9) < (M.e || 0)) return false;
    const D = DEBITS[M.g], J = D && jetons[M.g]; if (J) { const [debit, res] = D; J.n = Math.min(res, J.n + (t - J.t) * debit); J.t = t; if (J.n < 1) return false; }
    const S = son(cle, 1); if (!S) return false;
    const v = voix.jouer(S, t + retard, M.v * vol, taux * (M.d ? 1 + (alea() * 2 - 1) * M.d : 1), pan, M.p, COMBAT.has(M.g) ? 2 : M.h ? 1 : 0, M.g, D ? D[2] : undefined); if (!v) return false;
    dernier.set(nom, t); if (J) J.n--; if (M.m) esquive(M.m[0], M.m[1]);
    return true;
  }

  /** Entretient un son continu ; le volume de base est celui de sa famille dans MIX. */
  function boucle(nom, cle, vol, taux = 1) { const S = son('boucle_' + cle, 1); if (S && audible()) continus[nom].tenir(S, maintenant(), (MIX['boucle_' + nom] || MIX.boucle_pas).v * vol, taux); }
  function arreter(nom, tau) { if (ctx) continus[nom].arreter(maintenant(), tau); }

  // ---------- Accord avec la musique : vitesses de lecture à partir d'un do ----------
  const gamme = () => GAMMES[mus.tonalite ? mus.tonalite.mode : 'maj'];
  /** Tonique de l'accord majeur le plus proche, entre -5 et +6 demi-tons. */
  function base() { const G = gamme(), b = ((mus.tonalite ? mus.tonalite.tonique : 0) + G.notes[G.grave]) % 12; return b > 6 ? b - 12 : b; }
  /** Degré i de la gamme pentatonique, compté depuis cette tonique. */
  function degre(i, octave = 0) { const G = gamme(), n = G.notes.length, j = i + G.grave, o = Math.floor(j / n); return Math.pow(2, (base() + G.notes[j - o * n] - G.notes[G.grave] + 12 * (o + octave)) / 12); }
  const majeur = () => Math.pow(2, base() / 12);
  /** Monte d'un ton (un degré de la gamme entière) à chaque pas. */
  const montee = (i) => Math.pow(2, (base() + gamme().pleine[i % 7] + 12 * Math.floor(i / 7)) / 12);
  const partie = creerPartie({ jouer, boucle, arreter, degre, majeur, montee, effacer, esquive });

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
    if (p !== 'boss') partie.quitter(); // menu ou nouveau niveau : l'ancienne partie ne marche plus ; la suivante se signale par onEvents
    if (p != null && p !== 'menu' && p !== 'boss') { p = Math.abs(Math.floor(Number(p) || 0)) % 10; monde = p; }
    if (intensity != null) regler(intensity); const change = (p ?? null) !== piste; piste = p ?? null; if (change) demanderPiste();
  }
  const regler = (x) => { mus.cible = borne(Number(x) || 0, 0, 1); };

  /** Marche, mêlée, fin des cascades : tout ce qui vit entre deux événements. */
  function suivre(t) { if (!enPause) try { partie.veiller(t); } catch (err) { if (test) throw err; } }

  // ---------- Battement : musique d'avance, sons continus, santé du contexte ----------
  function battre(horizon = HORIZON) {
    if (!ctx) return; const t = maintenant(); if (!test && ctx.state !== 'running') return;
    if (!N.rev) salle();
    mus.battre(t, horizon); suivre(t); relever(t); for (const k in continus) continus[k].veiller(t);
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
    for (const k in EFFETS) fab.demander('e:' + k, EFFETS[k], /^(tir|pop|mort|cascade_\d|porte_verre|porte_rouge|verrou|cran|craque|heurt|baril|belier|boucle)/.test(k) ? 5 : 7);
    fab.demander('j:fin', () => { viderPrises(); return VIDE; }, 99);
  }

  return {
    unlock,
    onEvents(events, sim) {
      if (!ctx) return; const t = maintenant();
      try { partie.regarder(sim, t); for (let i = 0; i < events.length; i++) partie.evenement(events[i]); } catch (err) { if (test) throw err; } // le son ne doit jamais arrêter le jeu
      suivre(t);
    },
    ui(nom) { if (!ctx) unlock(); try { ui(nom); } catch (err) { if (test) throw err; } },
    music(p, o) { musique(p, o || {}); },
    setIntensity: regler,
    setVolumes({ sfx, music } = {}) { const muet = vMus <= 0; if (sfx != null) vSfx = +sfx || 0; if (music != null) vMus = +music || 0; volumes(); if (muet !== vMus <= 0) demanderPiste(); if (vSfx <= 0 && voix) { voix.toutCouper(maintenant()); partie.silence(); } },
    /** Jeu en pause : armes, mêlée et marche coupées, musique voilée ; les sons d'interface restent. */
    pause() { if (enPause) return; enPause = true; if (!ctx) return; partie.silence(); volumes(0.12); },
    resume() { if (enPause) { enPause = false; volumes(0.2); } relancer(); },
    /** Prépare une piste à l'avance (écran de mission) : départ sans attente. */
    preload(p) { if (p != null) mus.preparer(p === 'menu' || p === 'boss' ? p : Math.abs(Math.floor(+p || 0)) % 10, p === 'boss' ? TRANSPO_BOSS[monde] : 0, 4); },
    /** Diagnostic. */
    etat() { const t = maintenant(); return { contexte: ctx ? ctx.state : 'aucun', piste, intensite: mus.I, voix: voix ? voix.actives(t) : 0, notes: ctx ? mus.pl[0].actifs(t) + mus.pl[1].actifs(t) : 0, enAttente: fab.enAttente, calcul: Math.round(fab.ms), erreur: fab.erreur || null }; },
    _test: test ? { battre, jouer, fab, mus, noeuds: () => N, voix: () => voix, continus: () => continus } : undefined,
  };
}
const VIDE = { ch: [new Float32Array(1)], sr: 44100 };
