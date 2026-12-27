// Son de la partie : traduit les événements du moteur (liste dans CONTRACT.md) en effets, et tient les sons qui durent (mêlée, marche, horde, armes continues).
import { MATIERE, IMPACT } from './mixage.js';

const borne = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const taille = (n) => n < 10 ? 'gain_1' : n < 30 ? 'gain_2' : n < 100 ? 'gain_3' : 'gain_4';
const SOMMETS = [13, 15, 15, 18], FIGURE = [0, 2, 1, 3]; // dernières notes possibles d'une cascade (degrés de la gamme), dessin des longues montées
const IMAGE = 0.017; // s : les événements arrivent par image, les notes se posent sur une grille exacte

/**
 * o : { jouer(nom, réglages), boucle(nom, clé, volume, vitesse), arreter(nom, tau), degre(i, octave), majeur(), montee(i), effacer(k, tenue), esquive(k, tenue) }
 * Rend { evenement(e), regarder(sim), veiller(t), silence(), quitter(), remettre() }.
 */
export function creerPartie({ jouer, boucle, arreter, degre, majeur, montee, effacer, esquive }) {
  let sim = null, t = 0, alea = 12345; const hasard = () => { alea = (alea * 1103515245 + 12345) & 0x7fffffff; return alea / 0x7fffffff; };
  let zq = 0, larg = 14, sens = 1, combo = 0, tMort, tTesla, tMarche, tEcu, tVolte; // position de l'armée, derniers instants utiles
  let cas = null, noteLe, gris = null, serie = 0, bois = null, cran; const forces = new Map(), melees = new Map(); // cascade en cours, ralliement, bons choix d'affilée, obstacle enfoncé
  function remettre() { tMort = tTesla = tMarche = tEcu = tVolte = noteLe = -9; cas = gris = bois = null; cran = { id: -1, n: 0, t: -9 }; forces.clear(); melees.clear(); }
  remettre();
  const pan = (x) => borne(((x || 0) * sens) / larg * 1.1, -0.7, 0.7);
  const loin = (z) => z == null ? 1 : 1 / (1 + Math.max(0, (z - zq) * sens - 4) * 0.022); // plus loin = plus doux

  // ---------- Multiplication : verre et cuivre, cascade de notes, accord ----------
  /** Note de la cascade : degré i de la gamme compté depuis le do grave, sur l'échantillon le plus proche. */
  function note(i, vol, retard, p, or) {
    const r = degre(i, -1), k = r < 1.42 ? 0 : r < 2.83 ? 1 : 2; noteLe = t + retard; jouer('cascade', { cle: 'cascade_' + k, taux: r / (1 << k), vol, retard, pan: p });
    if (or) { let o = r; while (o > 1.42) o /= 2; while (o < 0.71) o *= 2; jouer('cascade_or', { taux: o, vol: or, retard, pan: -p }); }
  }
  /** Prochain instant libre de la grille, en retard sur maintenant, ou -1 s'il est trop tôt. */
  const creneau = (S, pas) => { if (t < S.prochain - IMAGE) return -1; const q = Math.max(t, S.prochain); S.prochain = q + pas; return q - t; };
  function porte(e) {
    const p = pan(e.x) * 0.5; if (!e.good) { jouer('porte_rouge', { pan: p }); effacer(0.45, 0.35); return; }
    const q = sim && sim.squad, or = e.op === 'buff', n = e.n || 0, f = or ? 0.3 : borne(0.3 * Math.log2(1 + n / Math.max(1, e.before || 1)) + 0.15 * Math.log10(1 + n)); // ampleur : rapport du gain à l'armée, puis nombre
    const sommet = SOMMETS[Math.round(f * 3)], montee_ = Math.min(sommet, Math.round(5 + 10 * f)), duree = q ? (q.len || 1) / Math.max(3, q.vz || 7) : 0.5;
    cas = { id: e.id, f, or, bas: sommet - montee_, haut: montee_, long: duree / 0.05 > montee_ * 1.4, i: 0, vu: t, prochain: Math.max(t + 0.05, noteLe + 0.046), musique: t }; if (forces.size > 30) forces.clear(); forces.set(e.id, f);
    if (or) jouer('porte_or', { taux: majeur(), pan: p }); else { jouer('porte_verre', { taux: majeur(), vol: 0.75 + 0.25 * f, pan: p }); jouer('porte_cuivre', { taux: majeur(), vol: 0.3 + 0.7 * f, pan: p }); }
    effacer(0.3, 0.4);
  }
  function passe(e) {
    if (!cas || cas.id !== e.id || e.ton === 3) return; cas.vu = t; const k = borne(e.k || 0), r = creneau(cas, cas.or ? 0.09 : cas.long ? 0.078 - 0.026 * k + 0.16 * Math.max(0, 0.45 - cas.f) : 0.05); if (r < 0) return; // jamais plus d'une note toutes les 50 ms, quel que soit le flot ; clairsemé si le gain est maigre
    const i = cas.i++, d = cas.long ? Math.floor(k * (cas.haut - 3) + 1e-6) + FIGURE[i & 3] : Math.round(k * cas.haut), vol = (0.4 + 0.3 * k + 0.3 * cas.f) * (i & 3 ? 0.8 : 1) * (cas.or ? 0.6 : 1);
    note(cas.bas + d, vol, r, pan(e.x) * 0.4, cas.long && !cas.or && cas.f > 0.45 && i % 8 === 0 ? 0.35 + 0.65 * k : 0); effacer(0.3, 0.3); if (t > cas.musique) { cas.musique = t + 0.3; esquive(0.55, 0.45); }
  }
  function portefin(e) {
    const f = forces.get(e.id) ?? 0.3, n = e.n || 0; forces.delete(e.id); if (cas && cas.id === e.id) cas = null; if (!e.good) return; if (e.ton === 2 || !n) { jouer('resolution', { cle: 'resolution_0', taux: majeur(), vol: 0.5 }); return; }
    jouer('resolution', { cle: n >= 250 || (f > 0.68 && n >= 60) ? 'resolution_2' : n >= 30 || f > 0.55 ? 'resolution_1' : 'resolution_0', taux: majeur(), vol: 0.75 + 0.25 * f }); effacer(0.35, 0.35);
  }
  /** Recrues grises : une note de plus à chaque rang qui se rallie. */
  function rallier(e) {
    if (!gris) gris = { i: 0, n: 0, vu: t, prochain: Math.max(t, noteLe + 0.046) }; gris.n += e.n || 1; gris.vu = t; if (cas) return; const r = creneau(gris, 0.065); if (r < 0) return;
    note(5 + Math.min(10, gris.i++), 0.62, r, pan(e.x) * 0.4, 0); effacer(0.4, 0.25);
  }

  // ---------- Choc des armées ----------
  function choc(e) {
    const p = pan(e.x) * 0.6; if (e.dos) { jouer('choc', { cle: 'choc_0', taux: 0.86, pan: 0 }); jouer('perte_g', { vol: 0.8 }); return; } // la horde mord les derniers rangs
    if (e.debut) {
      const m = Math.max(1, Math.min(e.n || 1, e.nous || 1)), k = m < 12 ? 0 : m < 70 ? 1 : 2; melees.set(e.id, { n: e.n || 1, m, nous: e.nous || 1, finale: e.finale, boss: e.boss, vu: t });
      jouer('choc', { cle: 'choc_' + k, vol: 0.45 + 0.55 * borne(Math.log10(1 + m) / 2.4), pan: p }); effacer(0.45, 0.4); return;
    }
    const M = melees.get(e.id); if (M) M.vu = t; const m = M ? M.m : 20; boucle('melee', m >= 40 ? 'melee_1' : 'melee_0', 0.45 + 0.55 * borne(Math.log10(1 + m) / 2.4)); effacer(0.5, 0.25);
  }
  function finMelees() { // le dernier rouge est tombé : silence net, puis cuivres si le groupe était gros
    for (const [id, M] of melees) {
      const G = sim && sim.groups && sim.groups.get(id), fini = M.boss ? t - M.vu > 0.2 : !G || G.n <= 0; if (!fini && t - M.vu < 0.6) continue; melees.delete(id); if (!melees.size) arreter('melee', 0.012);
      if (fini && !M.boss && !M.finale && M.n >= 20 && M.nous > M.n && sim && sim.phase === 'run') jouer('fanfare', { taux: majeur(), vol: 0.65 + 0.35 * borne(M.n / 150) });
    }
  }
  /** Baril ou porte de forteresse : le contact, puis des coups tant que l'obstacle tient. */
  function heurt(e) { bois = { porte: !!e.porte, vu: t, i: 1, x: e.x }; const m = borne(Math.log10(1 + (e.n || 1)) / 2.3); if (e.porte) jouer('belier', { vol: 0.75 + 0.25 * m }); else jouer('heurt_bois', { vol: 0.65 + 0.35 * m, taux: 1.1 - 0.2 * m, pan: pan(e.x) * 0.6 }); effacer(0.5, 0.4); }

  // ---------- Marche : trois densités fondues l'une dans l'autre selon l'effectif ----------
  function marche() {
    if (t - tMarche < 0.1) return; tMarche = t; const q = sim.squad, V = (sim.level && sim.level.speed) || 7, v = borne(Math.abs(q.vz || 0) / V, 0, 1.25), x = borne(Math.log10(Math.max(1, q.count)) - 1, 0, 2), n = borne(q.count / 8, 0.35, 1) * (cas ? 0.5 : 1); // plus discret pendant une multiplication
    for (let k = 0; k < 3; k++) boucle('pas_' + k, 'pas_' + k, Math.sqrt(borne(1 - Math.abs(x - k))) * n * (0.62 + 0.19 * x) * (0.12 + 0.88 * Math.min(1, v)), 0.9 + 0.1 * v);
    const C = sim.chaser; if (C) boucle('horde', 'pas_2', borne(Math.log10(Math.max(1, C.n)) / 3, 0.3, 1) * (1 - 0.7 * borne((C.room ?? 10) / (C.gap || 15))), 0.84);
  }
  const silence = () => { for (const k of ['pas_0', 'pas_1', 'pas_2', 'horde', 'melee', 'flammes', 'laser']) arreter(k, 0.03); };

  function evenement(e) {
    switch (e.e) {
      // --- armes ---
      case 'tir': {
        const n = Math.max(1, e.n || 1), force = 0.62 + 0.38 * Math.min(1, Math.log2(n) / 3.6), w = e.w;
        if (w === 'flammes') boucle(w, w, force, 0.94 + force * 0.1); else if (w === 'laser') boucle(w, w, force, degre(0, 0) * 0.84); // boucle en mi bémol : ramenée sur la tonique
        else { if (w === 'tesla') tTesla = t; jouer('tir_' + w, { cle: `tir_${w}_${n >= 6 ? 1 : 0}`, vol: force, pan: pan(e.x) * 0.5 }); } break; }
      case 'rail': jouer('tir_rail', { cle: 'tir_rail_1', pan: pan(e.x) * 0.5 }); break;
      case 'touche': {
        if (e.crit) jouer('critique', { vol: loin(e.z), pan: pan(e.x) });
        const k = e.fam === 'structure' ? 'touche_bois' : (e.fam === 'blinde' && e.el !== 'feu' && e.el !== 'givre') ? 'touche_metal' : IMPACT[e.el]; if (k) jouer(k, { vol: loin(e.z) * (e.heavy ? 1.35 : 1), pan: pan(e.x) }); break; }
      case 'bloque': jouer('bloque', { vol: loin(e.z), pan: pan(e.x) }); break;
      case 'eclair': if (t - tTesla > 0.35) jouer('eclair', { vol: 0.8 }); break;
      case 'explosion': {
        const l = loin(e.z), p = pan(e.x), r = e.r || 1; if (e.el === 'givre') { jouer('gelbrise', { vol: l, pan: p }); break; }
        if (e.big && r > 2.4) jouer('explosion_g', { vol: Math.max(0.7, l), pan: p * 0.6 }); else if (r > 1.5) jouer('explosion', { vol: l, pan: p, taux: borne(2.1 / (r + 0.4), 0.8, 1.1) }); else jouer('explosion_p', { vol: l * borne(0.55 + r * 0.3, 0.6, 1), pan: p }); break; }
      case 'gelbrise': jouer('gelbrise', { vol: loin(e.z), pan: pan(e.x) }); break;
      case 'mort': {
        if (e.boss) break; const l = loin(e.z) * (cas ? 0.4 : 1), p = pan(e.x), m = MATIERE[e.type] || 'mort_chair';
        if (e.elite) { jouer('mort_elite', { vol: l, pan: p }); if (m !== 'mort_chair') jouer(m, { vol: l, pan: p, retard: 0.03 }); break; }
        combo = t - tMort < 1.6 ? combo + 1 : 0; tMort = t; const c = sim?.stats?.combo ?? combo, i = c < 40 ? Math.floor(c / 4) : 7 + ((c * 3) % 4); // la gamme monte avec le combo, puis scintille en haut
        if (jouer('pop', { cle: c & 1 ? 'pop_1' : 'pop_0', taux: degre(i + (hasard() < 0.3 ? 1 : 0), -1), vol: l * (0.86 + hasard() * 0.14), pan: p })) jouer(m, { vol: l * 0.9, pan: p }); break; }
      // --- embranchements ---
      case 'choix': jouer('verrou', { pan: e.cote === 'G' ? -0.35 : 0.35 }); break;
      case 'bilan': if (e.egal) break; if (!e.bon) { serie = 0; jouer('bilan_mauvais', { taux: majeur() }); break; } jouer('bilan_bon', { taux: montee(serie), vol: 0.85 }); jouer('bilan_bon', { taux: montee(serie + 2), retard: 0.11 }); if (serie < 7) serie++; break;
      case 'rival': { const d = e.d || 0, f = borne(Math.log10(1 + Math.abs(d)) / 2.4); jouer('rival', { vol: d < 0 ? 0.35 : 0.5 + 0.5 * f, taux: 1.12 - 0.2 * f, pan: pan(e.x), retard: 0.12 }); break; }
      // --- portes ---
      case 'porte': porte(e); break;
      case 'passe': passe(e); break;
      case 'portefin': portefin(e); break;
      case 'portegrandit': if (cran.id !== e.id || t - cran.t > 1.5) { cran.id = e.id; cran.n = 0; } if (jouer('cran', { taux: degre(Math.min(12, cran.n), -1), vol: 0.75 + Math.min(0.25, cran.n * 0.03), pan: pan(e.x) })) cran.n++; cran.t = t; break;
      // --- effectif ---
      case 'gain': { const n = e.n || 1; if (e.cause === 'prisonnier') { rallier(e); break; } if (n < 3) { jouer('gain', { cle: 'gain_1', vol: 0.45, taux: majeur(), pan: pan(e.x) }); break; } jouer('gain', { cle: taille(n), taux: majeur(), vol: 0.85 + Math.min(0.25, n / 600), pan: pan(e.x) * 0.5, retard: e.cause === 'baril' ? 0.13 : 0 }); effacer(0.4, 0.5); break; }
      case 'perte': {
        const n = e.n || 1, p = pan(e.x), c = e.cause; if (c === 'porte') break;
        if (bois && t - bois.vu < 0.6 && (c === 'baril' || (bois.porte && c === 'melee'))) { bois.vu = t; if (!bois.porte) { if (jouer('craque', { taux: 0.88 + Math.min(0.4, bois.i * 0.035), pan: pan(bois.x) * 0.6 })) bois.i++; } else if (jouer('belier', { taux: 1 + Math.min(0.16, bois.i * 0.03), vol: 0.85 })) bois.i++; break; }
        if (melees.size && c === 'melee') break; // la mêlée le dit déjà
        if (n >= 12) jouer('perte_g', { pan: p, vol: borne(0.8 + n / 200, 0.8, 1.1) }); else if (c === 'piege') jouer('perte_piege', { pan: p, vol: 0.65 + Math.min(0.35, n * 0.05) }); else jouer('perte', { pan: p, vol: 0.55 + Math.min(0.45, n * 0.06), taux: 1.06 - Math.min(0.2, n * 0.018) }); break; }
      // --- choc ---
      case 'alarme': { if (t - tVolte < 1) break; /* le grand cor vient de sonner */ const n = Math.max(1, e.n || 1); jouer('alarme', { taux: degre(borne(6 - Math.round(Math.log2(n) * 0.7), 0, 5), -1), vol: (0.65 + 0.35 * borne(Math.log10(n) / 2.5)) * (cas ? 0.5 : 1), pan: pan(e.x) * 0.7 }); break; }
      case 'ruee': if (t - tVolte > 4) jouer('alarme', { taux: degre(0, -1), vol: 1, pan: 0 }); break; // la dernière armée charge
      case 'choc': choc(e); break;
      case 'heurt': heurt(e); break;
      case 'barilcasse': { bois = null; jouer('baril', { vol: Math.max(0.75, loin(e.z)), taux: 1.1 - 0.18 * borne(Math.log10(1 + (e.n || 1)) / 2.3), pan: pan(e.x) * 0.8 }); const c = e.content && e.content.t; if (c === 'or') jouer('tresor', { retard: 0.1, pan: pan(e.x) }); else if (c === 'relique') jouer('relique', { retard: 0.12 }); else if (c === 'soin' || c === 'pouvoir') jouer('coeur', { retard: 0.12, taux: c === 'soin' ? 1 : 1.2 }); break; }
      case 'barricade': bois = null; jouer('barricade', { taux: e.final ? 0.92 : 1 }); effacer(0.5, 0.5); break;
      case 'bossrecul': melees.clear(); arreter('melee', 0.012); jouer('bossrecul', { pan: pan(e.x) * 0.5 }); break;
      case 'chasse': jouer('chasse', { vol: borne(1.15 - (e.gap || 0) * 0.04, 0.6, 1.1) }); break;
      case 'volteface': tVolte = t; jouer('volteface', { taux: majeur() }); effacer(0.4, 1.4); break;
      // --- commandes et bonus ---
      case 'arme': jouer('arme', { retard: 0.06 }); break;
      case 'swap': jouer('swap', { taux: e.cur ? 1.06 : 0.97 }); break;
      case 'pouvoir': if (e.id === 'bouclier') tEcu = t; jouer('pouvoir_' + e.id); break;
      case 'ultime': tEcu = t; jouer('ult_' + e.id); break;
      case 'ultpret': jouer('ultpret'); break;
      case 'protege': if (t - tEcu > 0.2) jouer('protege', { vol: e.auto ? 0.55 : 1 }); break;
      case 'bouclierbrise': jouer('bouclierbrise', { pan: pan(e.x), vol: e.ennemi ? 0.4 : 1 }); break;
      case 'or': if ((e.n || 1) >= 40) jouer('tresor', { pan: pan(e.x) }); else jouer('or', { pan: pan(e.x), vol: cas ? 0.4 : 1, taux: hasard() < 0.4 ? 1.12 : 1 }); break;
      case 'combo': jouer('combo', { taux: majeur() * [1, 1.122, 1.26, 1.335, 1.498, 1.682][borne(Math.floor(Math.log2(Math.max(1, (e.n || 1) / 25))), 0, 5)] }); break;
      case 'reveil': jouer('reveil'); break;
      case 'releve': jouer('reveil', { vol: 0.5 * loin(e.z), pan: pan(e.x) }); break;
      // --- boss et déroulé ---
      case 'alerte': jouer('alerte', { pan: pan(e.x) }); break;
      case 'bossarrive': jouer('bossarrive', { vol: e.mini ? 0.8 : 1, taux: e.mini ? 1.12 : 1 }); break;
      case 'bossphase': jouer('bossphase', { taux: 1.08 - (e.n || 2) * 0.05 }); break;
      case 'bossmort': melees.clear(); jouer('bossmort'); break;
      case 'autel': jouer('autel'); break;
      case 'carte': jouer('carte_choisie'); break;
      case 'gagne': { jouer('gagne'); const n = (sim && sim.squad && sim.squad.count) || 1; jouer('clameur', { cle: n < 50 ? 'clameur_0' : 'clameur_1', vol: 0.25 + 0.75 * borne(Math.log10(n) / 3), taux: n < 50 ? 1.05 : 1.04 - 0.08 * borne(n / 1000), retard: 0.12 }); break; }
      case 'perdu': jouer('perdu'); break;
    }
  }
  return {
    /** À chaque image si possible : la partie dont on suit l'effectif, la vitesse et la phase. */
    regarder(s, now) { t = now; if (s !== sim) { if (sim) silence(); remettre(); sim = s; serie = 0; } const q = sim && sim.squad; if (q) { zq = q.z; larg = Math.max(4, sim.width || 14); sens = q.turned ? -1 : 1; } },
    evenement,
    /** Sons qui durent : à appeler régulièrement, même sans événement. */
    veiller(now) {
      t = now; if (melees.size) finMelees(); if (gris && t - gris.vu > 0.2) { if (gris.n >= 4) jouer('resolution', { cle: 'resolution_0', taux: majeur(), vol: 0.6 }); gris = null; } if (cas && t - cas.vu > 1) cas = null;
      if (sim && sim.squad && sim.phase === 'run') marche(); else silence();
    },
    silence, remettre, quitter() { silence(); sim = null; remettre(); },
  };
}
