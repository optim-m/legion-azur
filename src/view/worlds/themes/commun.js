// Éléments partagés entre thèmes : ciels, chaînes de montagnes, particules types, petites aides de placement.
import { SPR } from '../textures.js';
import * as P from '../props.js';

// Ciel standard : bancs de nuages, lune et étoiles la nuit, soleil bas au crépuscule. t : teintes par ambiance.
export function cielNuages(o = {}) {
  return (c) => {
    const L = [], r = c.rng, t = (o.teintes || {})[c.amb] || { jour: '#ffffff', crepuscule: '#ffd2b0', nuit: '#4a5f9c', tempete: '#7c8b98' }[c.amb], n = o.n ?? 6;
    if (c.nuit) L.push({ x: 0, y: 34, z: -209, w: 110, h: 40, cel: SPR.etoiles, c: '#dfe8ff', a: 0.9 }, { x: (o.lx ?? 16) * (c.v % 2 ? -1 : 1), y: o.ly ?? 26, z: -207, w: o.lune ?? 15, h: o.lune ?? 15, cel: SPR.lune, c: o.cl || '#fff6dc', a: 1 });
    if (c.crep) L.push({ x: c.v % 2 ? 20 : -18, y: 7, z: -208, w: 62, h: 62, cel: SPR.soleil, mode: 1, c: o.soleil || '#ff9a4a', a: 0.7 });
    if (c.nuit && o.aurore) for (let i = 0; i < 3; i++) L.push({ x: -30 + i * 30, y: 24 + i * 3, z: -208, w: 62, h: 34, cel: SPR.aurore, mode: 1, c: ['#7dffc4', '#8fd8ff', '#c6a2ff'][i], a: 0.85 });
    for (let i = 0; i < n; i++) L.push({ x: -70 + i * 140 / n + r() * 12, y: (o.y ?? 22) + r() * 16, z: -205, w: 44 + r() * 20, h: 20 + r() * 6, cel: [SPR.nuage, SPR.nuage2, SPR.nuage3][i % 3], c: t, a: o.a ?? 0.9 });
    return L;
  };
}
// Rangée de montagnes en arrière-plan
export function chaine(k, z, y, n, larg, r, h, o) { const g = k.rng; for (let i = 0; i < n; i++) P.montagne(k, -larg + (i + 0.5) * 2 * larg / n + (g() - 0.5) * larg / n, y, z - g() * 10, r * (0.8 + g() * 0.5), h * (0.7 + g() * 0.7), o); }
// Semis aléatoire : f(k, d, z, i) avec d entre d0 et d1, espacement minimal
export function semer(k, n, d0, d1, len, f, ec = 1.4) {
  const r = k.rng, pts = []; for (let i = 0, t = 0; i < n && t < n * 12; t++) { const d = d0 + r() * (d1 - d0), z = (r() - 0.5) * (len - 1.6); if (pts.some(([a, b]) => (a - d) ** 2 + (b - z) ** 2 < ec * ec)) continue; pts.push([d, z]); f(d, z, i++); }
}
// Particules types
export const PART = {
  pluie: (n = 260) => ({ n, boite: [26, 16, 46], vit: [-2.4, -19, 1.5], taille: 0.035, long: 0.75, forme: 2, c: ['#dbe8f2'], alpha: 0.5 }),
  neige: (n = 170, vx = 0.6) => ({ n, boite: [26, 13, 46], vit: [vx, -1.5, 0.3], derive: 0.6, taille: 0.13, c: ['#ffffff', '#dcebfa'], alpha: 0.95 }),
  blizzard: (n = 300) => ({ n, boite: [28, 13, 46], vit: [-9, -4, 3], derive: 0.5, taille: 0.12, c: ['#ffffff', '#e4eef8'], alpha: 0.9 }),
  lucioles: (n = 50, c = ['#ffe28a', '#c9ff8a']) => ({ n, boite: [26, 5, 54], bas: 0.3, vit: [0.2, 0.1, 0], derive: 1.3, taille: 0.2, c, alpha: 0.9, add: true, clign: 1.7 }),
  poussiere: (n = 46, c = ['#ffe6b8']) => ({ n, boite: [28, 9, 56], bas: 0.2, vit: [0.5, 0.08, 0], derive: 0.9, taille: 0.1, c, alpha: 0.5, add: true, clign: 0.7 }),
  feuilles: (n, c) => ({ n, boite: [26, 11, 48], vit: [1.1, -1.1, 0.5], derive: 0.9, taille: 0.26, tourne: true, forme: 1, c, alpha: 1 }),
  cendres: (n = 130) => ({ n, boite: [26, 13, 48], vit: [0.5, -0.8, 0.3], derive: 0.7, taille: 0.13, tourne: true, forme: 1, c: ['#5b5355', '#8b8080'], alpha: 0.85 }),
  braises: (n = 90) => ({ n, boite: [26, 10, 48], vit: [0.7, 1.7, 0.2], derive: 0.8, taille: 0.11, c: ['#ffb04a', '#ff6a2a'], alpha: 1, add: true, clign: 2.4 }),
  sable: (n = 260) => ({ n, boite: [30, 7, 46], vit: [13, -0.4, 2], taille: 0.05, long: 0.9, forme: 2, c: ['#ffe3ae', '#e9bf83'], alpha: 0.55 }),
};
