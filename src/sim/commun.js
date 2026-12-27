// Constantes et compteur partagés par les modules du moteur.
export const VUE = 62;          // distance d'apparition devant l'armée
export const CELL = 1.6;        // taille de case de la grille de collision
export const GX = 24, GZ = 60;  // grille
// Vie d'une unité de force, de coût de baril, de coût de porte. Règle la part abattue avant le contact : voir PHI dans calcul.js et tools/calibrer.mjs.
export const PV = 20.5, PV_BARIL = 9.5, PV_PORTE = 7;
let suivant = 1; export const nid = () => suivant++;
