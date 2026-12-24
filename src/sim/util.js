export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = (v) => (v < 0 ? -1 : 1);
export const hyp = (x, z) => Math.sqrt(x * x + z * z);
export function angLerp(a, b, t) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; }
// Puissance de feu d'une escouade de n soldats : linéaire jusqu'à 40, puis rendements décroissants.
export const firepower = (n) => (n <= 40 ? n : 40 * Math.pow(n / 40, 0.8));
// Nombre de soldats dessinés pour un effectif donné (150 au plus, l'effectif réel est le nombre affiché).
export const visCount = (n) => (n <= 100 ? n : Math.min(150, Math.round(100 + (n - 100) * 0.25)));
// Dégâts moyens attendus par soldat au niveau n (progression permanente), sert d'échelle de vie des ennemis.
export const expectedPower = (n) => 1 + 0.042 * n + 0.00028 * n * n;
export const expectedStart = (n) => 10 + 0.4 * n;
