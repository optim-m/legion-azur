// Équipement normal d'un joueur qui arrive au niveau n : bonus au départ, tir, recrues, pertes. Mesuré sur une partie simulée (tools/meta.mjs).
// Les niveaux sont composés pour cette armée ; mieux équipé, on finit plus nombreux.
const courbe = (T) => (n) => { let i = 1; while (i < T.length - 1 && T[i][0] < n) i++; const [a, x] = T[i - 1], [b, y] = T[i], u = Math.max(0, Math.min(1, (n - a) / (b - a))); return x + (y - x) * u; };
const DEPART = courbe([[1, 1], [2, 1.04], [4, 1.08], [10, 1.14], [14, 1.24], [22, 1.3], [42, 1.34], [60, 1.4], [90, 1.5], [120, 1.5]]);
const TIR = courbe([[1, 1.1], [6, 1.3], [12, 1.4], [36, 1.45], [42, 1.3], [70, 1.25], [90, 1.08], [120, 0.9]]);
const PLUS = courbe([[1, 1.15], [5, 1.15], [8, 1.06], [14, 1.12], [30, 1.24], [50, 1.36], [80, 1.45], [120, 1.45]]);
const RECRUE = courbe([[1, 1], [5, 1], [8, 1.06], [14, 1.12], [30, 1.24], [50, 1.36], [80, 1.45], [120, 1.45]]);
const PERTE = courbe([[1, 1], [10, 0.98], [26, 0.93], [30, 0.86], [50, 0.88], [80, 0.85], [120, 0.85]]);
export const reference = (n) => ({ depart: DEPART(n), phi: TIR(n), phiB: 1, plus: PLUS(n), recrue: RECRUE(n), perte: PERTE(n), piege: PERTE(n) * 0.92, bite: 1 });
