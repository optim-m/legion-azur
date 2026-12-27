// Table de mixage : v volume · p priorité (haute = jamais coupée) · e écart minimal entre deux lectures (s) · g famille (débit et plafond de voix)
// d dispersion de hauteur · h réverbération (oui/non) · m [niveau de la musique, tenue] pour laisser passer les grands moments.
export const DEBITS = { // déclenchements par seconde, réserve, voix simultanées au plus
  tir: [11, 3, 4], impact: [7, 2, 3], mort: [12, 3, 5], matiere: [9, 2, 3], explosion: [6, 2, 3], butin: [8, 3, 3], cascade: [22, 2, 9], perte: [5, 2, 3], bois: [9, 2, 3],
};
/** Familles qui passent par le bus « combat », abaissé tout seul pendant une multiplication, un choc ou un grand moment. */
export const COMBAT = new Set(['tir', 'impact', 'explosion']);
export const MIX = {
  // armes
  tir_mousquet: { v: 0.47, p: 2, e: 0.07, g: 'tir', d: 0.05 }, tir_tromblon: { v: 0.65, p: 2, e: 0.1, g: 'tir', d: 0.05 }, tir_arbalete: { v: 0.52, p: 2, e: 0.09, g: 'tir', d: 0.05 },
  tir_roquette: { v: 0.56, p: 2, e: 0.11, g: 'tir', d: 0.06 }, tir_gatling: { v: 0.49, p: 2, e: 0.075, g: 'tir', d: 0.04 }, tir_givre: { v: 0.47, p: 2, e: 0.09, g: 'tir', d: 0.05 },
  tir_tesla: { v: 0.49, p: 2, e: 0.1, g: 'tir', d: 0.09 }, tir_boomerang: { v: 0.58, p: 2, e: 0.11, g: 'tir', d: 0.05 }, tir_mortier: { v: 0.67, p: 2, e: 0.12, g: 'tir', d: 0.05 },
  tir_acide: { v: 0.52, p: 2, e: 0.1, g: 'tir', d: 0.08 }, tir_essaim: { v: 0.49, p: 2, e: 0.12, g: 'tir', d: 0.07 }, tir_disques: { v: 0.49, p: 2, e: 0.09, g: 'tir', d: 0.06 },
  tir_rail: { v: 0.69, p: 4, e: 0.2, g: 'tir', d: 0.03 }, tir_vide: { v: 0.69, p: 4, e: 0.3, g: 'tir', d: 0.04 },
  boucle_flammes: { v: 0.27, p: 5 }, boucle_laser: { v: 0.30, p: 5 },
  // impacts
  touche_balle: { v: 0.32, p: 0, e: 0.07, g: 'impact', d: 0.12 }, touche_percant: { v: 0.35, p: 0, e: 0.07, g: 'impact', d: 0.1 }, touche_feu: { v: 0.32, p: 0, e: 0.12, g: 'impact', d: 0.12 },
  touche_givre: { v: 0.32, p: 0, e: 0.09, g: 'impact', d: 0.1 }, touche_foudre: { v: 0.32, p: 0, e: 0.09, g: 'impact', d: 0.12 }, touche_acide: { v: 0.35, p: 0, e: 0.1, g: 'impact', d: 0.12 },
  touche_arcane: { v: 0.32, p: 0, e: 0.1, g: 'impact', d: 0.1 }, touche_metal: { v: 0.35, p: 1, e: 0.09, g: 'impact', d: 0.1 }, touche_bois: { v: 0.36, p: 1, e: 0.08, g: 'impact', d: 0.08 },
  critique: { v: 0.38, p: 2, e: 0.14, d: 0.06 }, bloque: { v: 0.36, p: 1, e: 0.12, g: 'impact', d: 0.09 },
  // morts
  pop: { v: 0.60, p: 3, e: 0.045, g: 'mort', d: 0 }, mort_chair: { v: 0.38, p: 1, e: 0.07, g: 'matiere', d: 0.1 }, mort_nuee: { v: 0.40, p: 1, e: 0.08, g: 'matiere', d: 0.14 }, mort_metal: { v: 0.38, p: 2, e: 0.09, g: 'matiere', d: 0.1 },
  mort_os: { v: 0.42, p: 2, e: 0.08, g: 'matiere', d: 0.12 }, mort_gelee: { v: 0.42, p: 2, e: 0.09, g: 'matiere', d: 0.12 }, mort_spectre: { v: 0.40, p: 2, e: 0.14, g: 'matiere', d: 0.1, h: 1 }, mort_pierre: { v: 0.60, p: 4, e: 0.15, g: 'matiere', d: 0.08 }, mort_elite: { v: 0.66, p: 5, e: 0.12, d: 0.06 },
  // éléments
  explosion_p: { v: 0.56, p: 3, e: 0.07, g: 'explosion', d: 0.1 }, explosion: { v: 0.70, p: 4, e: 0.1, g: 'explosion', d: 0.08 }, explosion_g: { v: 0.86, p: 6, e: 0.22, d: 0.05, m: [0.6, 0.25] },
  gelbrise: { v: 0.46, p: 2, e: 0.12, g: 'explosion', d: 0.09 }, eclair: { v: 0.44, p: 3, e: 0.28, d: 0.09 },
  // soldats
  gain: { v: 0.62, p: 6, e: 0.09 }, perte: { v: 0.56, p: 4, e: 0.16, g: 'perte', d: 0.07 }, perte_g: { v: 0.78, p: 7, e: 0.3, d: 0.03, m: [0.65, 0.2] }, perte_piege: { v: 0.60, p: 5, e: 0.2, g: 'perte', d: 0.06 },
  // portes : impact, cascade de notes, accord final
  porte_verre: { v: 0.72, p: 9, e: 0.1, m: [0.55, 0.35] }, porte_cuivre: { v: 0.80, p: 9, e: 0.1 }, porte_or: { v: 0.72, p: 9, e: 0.15, m: [0.6, 0.4] }, porte_rouge: { v: 0.74, p: 9, e: 0.2, m: [0.6, 0.35] },
  cascade: { v: 0.95, p: 8, g: 'cascade' }, cascade_or: { v: 0.50, p: 7, e: 0.2 }, resolution: { v: 0.80, p: 9, e: 0.12, m: [0.45, 0.6] }, cran: { v: 0.42, p: 5, e: 0.06 },
  // embranchements
  verrou: { v: 0.40, p: 7, e: 0.2 }, bilan_bon: { v: 0.80, p: 8 }, bilan_mauvais: { v: 0.52, p: 8, e: 0.5 }, rival: { v: 0.66, p: 7, e: 0.4, m: [0.7, 0.5] },
  // barils et butin
  baril: { v: 0.95, p: 8, e: 0.12, d: 0.05, m: [0.65, 0.2] }, heurt_bois: { v: 0.70, p: 7, e: 0.1, d: 0.05 }, craque: { v: 0.46, p: 4, e: 0.09, g: 'bois', d: 0.08 }, arme: { v: 0.74, p: 8, e: 0.4, m: [0.45, 0.7] }, or: { v: 0.36, p: 2, e: 0.055, g: 'butin', d: 0.05 }, tresor: { v: 0.5, p: 5, e: 0.2, d: 0.05 },
  relique: { v: 0.76, p: 8, e: 0.6, m: [0.4, 1.2] }, coeur: { v: 0.5, p: 5, e: 0.2 },
  // commandes
  swap: { v: 0.62, p: 6, e: 0.08, d: 0.03 },
  // choc des armées
  choc: { v: 1.1, p: 9, e: 0.15, d: 0.03, m: [0.55, 0.3] }, boucle_melee: { v: 0.62 }, fanfare: { v: 0.74, p: 9, e: 0.6, m: [0.4, 0.8] }, belier: { v: 0.80, p: 8, e: 0.31, d: 0.02, m: [0.7, 0.2] },
  // foule
  boucle_pas: { v: 0.22 }, boucle_horde: { v: 0.36 }, clameur: { v: 1.05, p: 9, e: 2 },
  // alertes et moments
  alerte: { v: 0.42, p: 6, e: 0.4 }, bossarrive: { v: 0.81, p: 10, e: 2, m: [0.3, 2.3] }, bossphase: { v: 0.80, p: 9, e: 1, m: [0.4, 0.8] }, bossmort: { v: 0.82, p: 10, e: 2, m: [0.12, 2.6] },
  bossrecul: { v: 0.76, p: 8, e: 0.5, d: 0.03, m: [0.6, 0.4] }, alarme: { v: 0.66, p: 6, e: 2 }, volteface: { v: 0.88, p: 10, e: 2, m: [0.25, 1.9] }, chasse: { v: 0.62, p: 5, e: 1.7, d: 0.04 }, barricade: { v: 0.86, p: 8, e: 0.3, d: 0.04, m: [0.5, 0.4] },
  autel: { v: 0.74, p: 9, e: 1, m: [0.4, 1.6] }, protege: { v: 0.60, p: 6, e: 0.3, d: 0.03 }, bouclierbrise: { v: 0.56, p: 6, e: 0.2, d: 0.06 }, reveil: { v: 0.60, p: 7, e: 0.6 }, combo: { v: 0.60, p: 7, e: 0.4 }, ultpret: { v: 0.66, p: 8, e: 1.5, m: [0.65, 0.6] },
  // pouvoirs et ultimes
  pouvoir_grenade: { v: 0.60, p: 7, e: 0.2 }, pouvoir_bouclier: { v: 0.70, p: 7, e: 0.2 }, pouvoir_ruee: { v: 0.66, p: 7, e: 0.2 }, pouvoir_tourelle: { v: 0.66, p: 7, e: 0.2 }, pouvoir_clairon: { v: 0.72, p: 8, e: 0.2, m: [0.4, 1] }, pouvoir_leurre: { v: 0.60, p: 7, e: 0.2 },
  ult_bombardement: { v: 0.80, p: 9, e: 0.5, m: [0.5, 1.2] }, ult_barils: { v: 0.80, p: 9, e: 0.5, m: [0.5, 1.2] }, ult_blizzard: { v: 0.80, p: 9, e: 0.5, m: [0.4, 1.8] }, ult_phalange: { v: 0.76, p: 9, e: 0.5, m: [0.45, 1.2] }, ult_temps: { v: 0.76, p: 9, e: 0.5, m: [0.3, 1.8] }, ult_reveil: { v: 0.80, p: 9, e: 0.5, m: [0.35, 1.8] },
  // fins de partie
  gagne: { v: 0.81, p: 10, e: 4, m: [0, 3.4] }, perdu: { v: 0.84, p: 10, e: 4, m: [0, 3.2] },
  // interface
  ui_tap: { v: 0.55, p: 8, e: 0.03 }, ui_ok: { v: 0.58, p: 8, e: 0.05 }, ui_retour: { v: 0.52, p: 8, e: 0.05 }, ui_achat: { v: 0.62, p: 8, e: 0.08 }, ui_erreur: { v: 0.56, p: 8, e: 0.12 }, ui_etoile: { v: 0.74, p: 9, e: 0.08, m: [0.6, 0.4] },
  ui_carte: { v: 0.58, p: 8, e: 0.06, d: 0.04 }, carte_choisie: { v: 0.66, p: 8, e: 0.2 }, ui_deverrouille: { v: 0.76, p: 9, e: 0.3, m: [0.45, 1.1] }, ui_compteur: { v: 0.53, p: 6, e: 0.045 },
};
/** Matière de la mort selon l'ennemi (en plus du « pop »). */
export const MATIERE = {
  fantassin: 'mort_chair', archer: 'mort_chair', bombeur: 'mort_chair', chaman: 'mort_chair', mage: 'gelbrise', gobelin: 'tresor', brute: 'mort_chair',
  rat: 'mort_nuee', loup: 'mort_nuee', chauvesouris: 'mort_nuee', drake: 'mort_nuee', chevalier: 'mort_metal', bouclier: 'mort_metal', cavalier: 'mort_metal',
  gelee: 'mort_gelee', geleette: 'mort_gelee', spectre: 'mort_spectre', necro: 'mort_spectre', squelette: 'mort_os', golem: 'mort_pierre', tour: 'mort_pierre', baliste: 'mort_pierre',
};
export const IMPACT = { balle: 'touche_balle', percant: 'touche_percant', explosif: null, feu: 'touche_feu', givre: 'touche_givre', foudre: 'touche_foudre', acide: 'touche_acide', arcane: 'touche_arcane' };
/** Gammes des effets accordés sur la musique. notes : pentatonique sûre · grave : degré où tombe la tonique de l'accord majeur le plus proche · pleine : sept degrés à partir d'elle, pour monter d'un ton à la fois. */
export const GAMMES = {
  maj: { notes: [0, 2, 4, 7, 9], grave: 0, pleine: [0, 2, 4, 5, 7, 9, 11] }, min: { notes: [0, 3, 5, 7, 10], grave: 1, pleine: [0, 2, 4, 5, 7, 9, 11] }, hijaz: { notes: [0, 4, 5, 7, 10], grave: 0, pleine: [0, 1, 4, 5, 7, 8, 10] },
};
