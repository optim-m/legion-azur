// Composition d'un groupe rouge : une force totale exacte (le nombre affiché) répartie entre plusieurs types d'ennemis.
import { ENEMIES } from '../data/enemies.js';
export const FIGURANTS = 1000; // au-delà, une partie des petits est remplacée par des brutes, puis des golems : le nombre affiché ne change pas
// Ramène une composition à `max` figurines sans changer sa force totale.
export function condenser(comp, max = FIGURANTS) {
  const out = new Map(comp); let nb = 0; for (const n of out.values()) nb += n; if (nb <= max) return comp;
  for (const [t, n] of comp) { const f = ENEMIES[t].force; if (nb <= max || f >= 8 || 8 % f) continue; const p = 8 / f, k = Math.min(Math.floor(n / p), Math.ceil((nb - max) / (p - 1))); out.set(t, n - k * p); out.set('brute', (out.get('brute') || 0) + k); nb -= k * (p - 1); }
  if (nb > max) { const b = out.get('brute') || 0, k = Math.min(Math.floor(b / 5), Math.ceil((nb - max) / 3)); out.set('brute', b - k * 5); out.set('golem', (out.get('golem') || 0) + k * 2); }
  return [...out].filter(([, n]) => n > 0);
}
// pool : [[type, poids]]. Les gros (force ≥ 3) ne prennent jamais plus de la moitié de la force.
export function composer(v, pool, rng, o = {}) {
  v = Math.max(1, Math.round(v)); const gros = pool.filter(([t]) => ENEMIES[t].force >= 3), petits = pool.filter(([t]) => ENEMIES[t].force > 0 && ENEMIES[t].force < 3), out = new Map(); let r = v; const ajoute = (t, n) => { if (n > 0) { out.set(t, (out.get(t) || 0) + n); r -= n * ENEMIES[t].force; } };
  if (gros.length && v >= 12) { const nb = o.gros ?? (v >= 60 ? 2 : 1); for (let i = 0; i < nb; i++) { const [t] = gros[Math.floor(rng() * gros.length)], f = ENEMIES[t].force; if (f * 2 > r) continue; ajoute(t, Math.max(1, Math.floor((v * (o.partGros ?? rng.range(0.1, 0.24))) / f))); } }
  const L = petits.length ? petits.slice() : [['fantassin', 1]]; const k = Math.min(L.length, o.sortes ?? (v < 14 ? 1 : v < 70 ? 2 : 3)), pris = []; while (pris.length < k) { const e = rng.weighted(L.map((x) => [x, x[1]])); L.splice(L.indexOf(e), 1); pris.push(e[0]); }
  const parts = pris.map((_, i) => (i ? rng.range(0.18, 0.4) : 1)), S = parts.reduce((a, b) => a + b, 0), base = r; for (let i = pris.length - 1; i > 0; i--) ajoute(pris[i], Math.floor((base * parts[i]) / S / ENEMIES[pris[i]].force));
  const f0 = ENEMIES[pris[0]].force; ajoute(pris[0], Math.floor(r / f0)); if (r > 0) ajoute(f0 === 1 ? pris[0] : 'fantassin', r);
  return condenser([...out].filter(([, n]) => n > 0));
}
export const forceDe = (comp) => comp.reduce((s, [t, n]) => s + n * ENEMIES[t].force, 0);
// Fragilité au tir du groupe entier : moyenne des fragilités mesurées, pondérée par la force.
export const fragilite = (comp) => { let f = 0, s = 0; for (const [t, n] of comp) { const d = ENEMIES[t]; f += n * d.force * (d.frag ?? 1); s += n * d.force; } return s ? f / s : 1; };
