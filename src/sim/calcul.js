// Le calcul mental du jeu : ce que devient une troupe de n soldats après une suite d'obstacles. Partagé par la fabrication des niveaux, la partie et l'interface.
// Une opération : { k:'+', v } { k:'x', v } { k:'-', v } { k:'/', v } { k:'g', v } gris · { k:'r', v, f } rouges, f = fragilité au tir · { k:'b', v, s, a } baril : v à payer, s soldats, a arme · { k:'p', v } piège, part perdue · { k:'t', v, c } porte qui grossit quand on tire dessus (c = maximum) · { k:'buff' }
import { ARMEE_MAX } from './foule.js';
export const PHI = 0.3; // part de l'effectif abattue par les tirs avant le contact, à équipement normal
export const PHI_BARIL = 0.5;
export const POIDS_RIVAL = 0.45; // en duel, un rouge de plus à la fin vaut un peu moins d'un demi-soldat au moment du choix
// Les tirs commencent avant l'obstacle : une porte juste avant un choc ne renforce que la fin du tir, et une deuxième cible à la suite reçoit moins de tirs.
export function issue(n, ops, P) {
  const phi = P?.phi ?? 1, phiB = P?.phiB ?? phi, bite = P?.bite ?? 1, plus = P?.plus ?? 1, rec = P?.recrue ?? 1, perte = P?.perte ?? 1, piege = P?.piege ?? 1; let bonus = 1, avant = n, tir = 1;
  for (const o of ops) {
    const n0 = n, feu = (0.6 * avant + 0.4 * n) * tir; let cible = false;
    switch (o.k) {
      case '+': n += Math.round(o.v * plus); break;
      case 'g': n += Math.round(o.v * rec); break;
      case 't': n += Math.min(o.c, Math.round(o.v + PHI_BARIL * phiB * feu)); cible = true; break;
      case 'x': n = Math.round(n * o.v); break;
      case '-': n = Math.max(1, n - o.v); break;
      case '/': n = Math.max(1, Math.ceil(n / o.v)); break;
      case 'p': n = Math.max(1, Math.round(n * (1 - Math.min(0.95, o.v * piege * bite)))); break;
      case 'r': n -= Math.max(0, Math.round((o.v * bite - PHI * phi * (o.f ?? 1) * feu) * perte)); cible = true; break;
      case 'b': n -= Math.max(0, Math.round((o.v * bite - PHI_BARIL * phiB * feu) * perte)); if (n > 0) { n += Math.round((o.s || 0) * rec); if (o.a) bonus *= 1.18; } cible = true; break;
      case 'buff': bonus *= 1.12; break;
    }
    if (n <= 0) return 0; if (n > ARMEE_MAX) n = ARMEE_MAX; avant = cible ? n : n0; tir = cible ? 0.42 : 1;
  }
  return n * bonus;
}
// Duel : ce que l'armée rouge gagne sur le côté refusé : portes, recrues grises et contenu des barils (les rouges qui le gardaient restent sur place).
export function gainRival(R, ops) {
  for (const o of ops) { if (o.k === '+' || o.k === 'g' || o.k === 't') R = Math.max(1, R + o.v); else if (o.k === 'x') R = Math.round(R * o.v); else if (o.k === '-') R = Math.max(1, R - o.v); else if (o.k === '/') R = Math.max(1, Math.ceil(R / o.v)); else if (o.k === 'b') R += o.s || 0; else if (o.k === 'p') R = Math.max(1, Math.round(R * (1 - o.v))); }
  return Math.min(5000, R); // elle peut dépasser votre maximum : au-delà, ses figurines sont des brutes et des golems
}
