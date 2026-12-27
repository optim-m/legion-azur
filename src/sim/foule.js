// Foules : une figurine par unité, rangs serrés, largeur bornée. Sert à l'armée bleue et aux groupes rouges.
import { clamp } from './util.js';

export const ARMEE_MAX = 2000;
// Écart entre deux figurines : une petite troupe est aérée, une grande se tasse (et les figurines rapetissent un peu).
export const espace = (n) => clamp(1.25 * Math.pow(Math.max(1, n), -0.19), 0.28, 0.8);
export const echelle = (n) => clamp(0.34 + 1.05 * espace(n), 0.62, 1.16);

export const nouvelleForme = () => ({ n: 0, hw: 0.4, len: 0.8, s: 0.8, m: 0, dz: 0.7, w: new Float32Array(400), c: new Int16Array(400) });
// Disque tant que la troupe est petite, puis colonne aux bouts arrondis dès qu'elle atteint la largeur permise.
export function former(F, n, hwMax, s) {
  const area = Math.max(1, n) * 0.866 * s * s, R = Math.sqrt(area / Math.PI); let hw = R, cap = R, len = 2 * R;
  if (R > hwMax) { hw = hwMax; cap = hw * (0.5 + (0.5 * Math.PI * hw * hw) / area); len = (area - Math.PI * hw * cap) / (2 * hw) + 2 * cap; }
  const m = clamp(Math.round(len / (0.866 * s)), 1, 400), dz = len / m; let tot = 0;
  for (let r = 0; r < m; r++) { const d = (r + 0.5) * dz, u = d < cap ? (cap - d) / cap : d > len - cap ? (d - len + cap) / cap : 0; F.w[r] = hw * Math.sqrt(Math.max(0.02, 1 - u * u)); tot += F.w[r]; }
  let cum = 0, avant = 0; for (let r = 0; r < m; r++) { cum += F.w[r]; const k = r === m - 1 ? n : Math.round((n * cum) / tot); F.c[r] = k - avant; avant = k; }
  F.n = n; F.hw = hw; F.len = len; F.s = s; F.m = m; F.dz = dz; return F;
}
// Demi-largeur de la forme à la profondeur d (0 = premier rang).
export const largeurA = (F, d) => (d < -0.2 || d > F.len + 0.2 ? 0 : F.w[clamp(Math.floor(d / F.dz), 0, F.m - 1)]);

// Donne à chaque unité la place la plus proche de la sienne : tri par profondeur, puis par côté dans chaque rang.
// o.fx = décalage latéral, o.fd = profondeur derrière le premier rang. A ressort triée du premier au dernier rang.
export function ranger(A, F, prof) {
  const n = A.length; for (let i = 0; i < n; i++) A[i].o = prof(A[i]); A.sort((a, b) => a.o - b.o);
  let i = 0; for (let r = 0; r < F.m && i < n; r++) {
    const c = r === F.m - 1 ? n - i : Math.min(F.c[r], n - i); if (c <= 0) continue; const fin = i + c;
    for (let a = i + 1; a < fin; a++) { const x = A[a]; let b = a - 1; while (b >= i && A[b].x > x.x) { A[b + 1] = A[b]; b--; } A[b + 1] = x; }
    const pas = Math.min(F.s * 1.2, (2 * F.w[r]) / c), dec = c > 2 ? (r & 1 ? 0.25 : -0.25) * pas : 0, d = (r + 0.5) * F.dz;
    for (let j = 0; j < c; j++) { const o = A[i + j]; o.fx = (j - (c - 1) / 2) * pas + dec + (o.jx || 0) * F.s; o.fd = d + (o.jz || 0) * F.s; }
    i = fin;
  }
}
