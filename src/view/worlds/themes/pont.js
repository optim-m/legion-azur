// Monde 1 — Pont Royal : tablier de pierre au-dessus de la mer.
// Variantes : 0 pont clair et voiliers, 1 pont gris du port, 2 ville basse aux toits orangés, 3 pont en ruine entre les falaises.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import { cielNuages, PART } from './commun.js';

const MER = -4.2;
const CL = { c: '#d2c4a2', cc: '#eadfc6' }, GR = { c: '#8d9298', cc: '#b9bdc0' }, OCRE = { c: '#dcc69a', cc: '#efe2c2' }, VIEUX = { c: '#a9a48f', cc: '#c4c0aa' };
const ecume = (k, x, z, r) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; k.add(G.sphere(6, 2, 0.5), x + Math.sin(a) * r, MER + 0.02, z + Math.cos(a) * r, { sx: 0.5 + k.rng() * 0.4, sy: 0.1, sz: 0.5 + k.rng() * 0.4, c: '#eef8f6', sh: [0.95, 1.05] }); } };

// ---- bords ----
function contrefort(k, x, z, m) { k.boite(x + 0.75, -5, z, 1.3, 5.1, 1.7, { c: m.c, m: M.moellon, sh: [0.45, 0.95] }); k.add(G.boite(0.18), x + 0.75, 0.05, z, { sx: 1.55, sy: 0.4, sz: 1.95, c: m.cc }); }
const parapet = (m, lampe) => (k, c, len) => {
  const x = c.hw + 0.3; k.boite(c.hw + 0.28, -0.3, 0, 1.1, 0.42, len, { c: m.cc, sh: [0.8, 1], jit: 0 }); P.creneaux(k, x + 0.06, len, 0.72, 0.56, m);
  const n = Math.max(1, Math.round(len / 12)); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; contrefort(k, x + 0.2, z, m); if (lampe && (i + lampe) % 2) P.lanterne(k, x + 0.85, 0.4, z, 2.3, { sol: 0.02, bras: -0.5 }); else { k.add(G.boite(0.12), x + 0.8, 0.45, z, { sx: 1.0, sy: 1.15, sz: 1.2, c: m.c, m: M.moellon }); k.add(G.cyl(4, 0, true), x + 0.8, 1.6, z, { sx: 0.82, sy: 0.55, sz: 0.95, ry: Math.PI / 4, c: m.cc }); k.boule(x + 0.8, 2.2, z, 0.16, { n: 7, c: '#d9ab3e' }); } }
};
function muretPort(k, c, len) { // rampe basse, bollards et chaînes
  const x = c.hw + 0.32; k.boite(x, -0.4, 0, 0.75, 0.78, len, { c: GR.c, m: M.moellon, jit: 0, sh: [0.7, 1] }); k.add(G.boite(0.2), x, 0.38, 0, { sx: 0.95, sy: 0.16, sz: len, c: GR.cc, jit: 0 });
  const n = Math.round(len / 3); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; k.cyl(x, 0.5, z, 0.14, 0.75, 7, { c: '#3c4350', k2: 0.85 }); k.boule(x, 1.3, z, 0.17, { n: 7, c: '#4b5463' }); for (let j = 0; j < 4; j++) { const f = (j + 0.5) / 4; k.add(G.tore(0.28, 3, 6), x, 1.02 - Math.sin(f * Math.PI) * 0.26, z + (f) * len / n, { s: 0.13, rx: 0, ry: j % 2 ? 1.57 : 0, sx: 0.7, c: '#4b5463' }); } }
  contrefort(k, x, 0, GR); P.lanterne(k, x + 0.7, 0.4, 0, 2.6, { bras: -0.6, sol: 0.02 });
}
function balustrade(k, c, len) { // balustres, jardinières et vasques
  const x = c.hw + 0.3; k.boite(x, -0.4, 0, 0.7, 0.62, len, { c: OCRE.c, m: M.moellon, jit: 0 }); k.add(G.boite(0.2), x, 0.92, 0, { sx: 0.6, sy: 0.18, sz: len, c: OCRE.cc, jit: 0 });
  const n = Math.round(len / 0.6); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; if (i % 10 === 0) { k.boite(x, 0.2, z, 0.62, 0.95, 0.62, { c: OCRE.c, m: M.moellon }); k.add(G.boite(0.2), x, 1.15, z, { sx: 0.78, sy: 0.14, sz: 0.78, c: OCRE.cc }); if (i % 20 === 0) { k.cyl(x, 1.28, z, 0.2, 0.36, 8, { c: '#b9714a', k2: 1.5 }); k.roche(x, 1.78, z, 0.36, { m: M.feuille, c: '#4c8238', c2: '#9ac552', lisse: true }); for (let j = 0; j < 4; j++) k.boule(x + Math.sin(j * 1.7) * 0.26, 1.86 + (j % 2) * 0.12, z + Math.cos(j * 1.7) * 0.26, 0.075, { n: 4, c: '#ffd9e0' }); } else { k.boule(x, 1.42, z, 0.2, { n: 8, c: OCRE.cc }); } } else k.add(G.tour('bal', [[0.1, 0], [0.15, 0.2], [0.07, 0.42], [0.12, 0.74]], 6), x, 0.2, z, { c: OCRE.cc, sh: [0.75, 1] }); }
  contrefort(k, x, 0, OCRE); P.banniere(k, x + 0.75, 0.4, 0, 3.7, 1, '#2a5fb8', { ry: Math.PI / 2 * 0 });
}
function ruine(k, c, len) { // parapet ébréché, lierre, échafaudage
  const x = c.hw + 0.35, r = k.rng; P.creneaux(k, x, len, 0.62, 0.6, { ...VIEUX, saute: 0.45 }); k.boite(c.hw + 0.25, -0.3, 0, 1, 0.4, len, { c: VIEUX.cc, jit: 0 });
  for (let i = 0; i < 5; i++) { const z = (r() - 0.5) * len * 0.9; k.roche(x + 0.1 + r() * 0.5, 0.5 + r() * 0.4, z, 0.3 + r() * 0.25, { m: M.feuille, c: '#3c6b35', c2: '#86b04a', lisse: true, sy: 0.7, sz: 1.6 }); k.roche(c.hw - 0.05 - r() * 0.3, 0.06, z + 1, 0.16 + r() * 0.14, { c: '#b1ab95' }); P.touffe(k, c.hw - 0.05, 0, z + 0.4, 0.7); }
  contrefort(k, x, 3, VIEUX); for (const z of [-7, -4.6]) { k.cyl(x + 0.75, -1, z, 0.07, 4.2, 5, { c: '#8a6238' }); k.cyl(x + 1.9, -1, z, 0.07, 4.2, 5, { c: '#8a6238' }); } for (const y of [0.9, 2.5]) k.boite(x + 1.3, y, -5.8, 1.5, 0.1, 3.2, { c: '#b58a55', m: M.planche }); k.poutre(x + 0.75, -0.5, -7, x + 0.75, 2.6, -4.6, 0.05, 4, { c: '#8a6238' }); P.fut(k, x + 1.3, 1, -6.2, 0.5);
}
// ---- flancs ----
const grandVoilier = (z, d, o) => (k, c) => { P.voilier(k, c.hw + d, MER + 0.55, z, 1.35, { ry: 0.12, ...o }); ecume(k, c.hw + d, z, 2.6); P.barque(k, c.hw + d + 6, MER - 0.05, z - 8, 1.1, { ry: 1 }); balise(k, c.hw + 4.2, 8); };
function balise(k, x, z) { k.cyl(x, MER - 0.2, z, 0.5, 0.5, 8, { c: '#d8443a', k2: 0.8 }); k.cyl(x, MER + 0.3, z, 0.12, 1.1, 6, { c: '#f1ead8' }); k.boule(x, MER + 1.55, z, 0.2, { n: 6, c: '#ffd079', g: -2 }); k.halo(x, MER + 1.6, z, 2, '#ffd079', 0); }
const tourPile = (m, toit) => (k, c) => { const x = c.hw + 3.1; k.boite(c.hw + 1.4, -0.5, 0, 2.4, 0.5, 2.2, { c: m.cc, m: M.moellon }); P.tour(k, x, MER - 0.5, 0, 1.75, 9.2, { ...m, toit, toit2: '#5a86c4', ht: 3.1, fanion: '#e6b43f', af: -1.57 }); ecume(k, x, 0, 2.3); k.roche(x + 1.8, MER, 2.4, 1.1, { c: '#7d8076', c2: '#a9a998' }); k.roche(x + 2.2, MER, -1.8, 0.8, { c: '#7d8076', c2: '#a9a998' }); P.barque(k, x + 6.5, MER, 7, 1.1, { ry: 0.5 }); };
function ilot(k, c) { const x = c.hw + 7.5; k.roche(x, MER - 0.2, 0, 3.4, { c: '#7f7d6c', c2: '#b3ad92', top: '#8fae57', sy: 0.75, sz: 1.5, seuil: 0.5 }); k.roche(x - 2.8, MER - 0.2, 4.2, 1.3, { c: '#7f7d6c', c2: '#b3ad92' }); for (const [a, b, s] of [[0.6, 1.5, 1.2], [-0.8, -1.4, 1], [1.5, -2.8, 0.85]]) P.cypres(k, x + a, MER + 2, b, s); P.maison(k, x + 0.3, MER + 1.9, -0.2, 2, 1.3, 2.3, { ry: -1.2 }); ecume(k, x - 1, 0, 4.2); ecume(k, x - 2.8, 4.2, 1.5); P.barque(k, x - 4, MER, -8, 1, { ry: 2.6 }); }
function mouillage(k, c) { for (const [d, z, s, ry] of [[5, 7, 0.75, 0.3], [9, -1, 0.9, -0.4], [5.4, -8, 0.7, 0.1]]) P.voilier(k, c.hw + d, MER + 0.4, z, s, { ry, voile: d > 6 ? '#e9c9b0' : '#e8dcc0' }); balise(k, c.hw + 3.6, 0.5); }
// quai : esplanade basse le long du pont
function quai(k, c, y = -1.6) { k.boite(c.hw + 7, y - 4, 0, 11.8, 4, 24, { c: '#9b9c98', m: M.moellon, top: '#b7b3a6', jit: 0, sh: [0.6, 1] }); }
const TOITS = ['#b9532e', '#c4663a', '#a8482c', '#c97a45'], MURS = ['#ecdcb8', '#e6c9a0', '#f1e6cf', '#dfb793'];
const rang = (k, c, x, y, n, len, o = {}) => { let z = -len / 2; for (let i = 0; i < n; i++) { const w = len / n, r = k.rng; P.maison(k, x + r() * 0.5, y, z + w / 2, w * 0.92, 1.9 + r() * 1.5, 3 + r() * 0.8, { ry: -Math.PI / 2, c: MURS[Math.floor(r() * 4)], toit: TOITS[Math.floor(r() * 4)], toit2: '#e28f57', colombage: o.colombage && r() < 0.6 }); z += w; } };
function portMaisons(k, c) { quai(k, c); rang(k, c, c.hw + 8, -1.6, 5, 23.5, {}); for (let i = 0; i < 6; i++) (i % 2 ? P.caisse : P.fut)(k, c.hw + 2.4 + k.rng() * 2.2, -1.6, -10 + i * 4, 0.75); P.lampadaire(k, c.hw + 4.6, -1.6, -3, 3.2); k.boite(c.hw + 3, -1.6, 6, 1.6, 1.3, 2, { c: '#b9905c', m: M.planche }); }
function portGrue(k, c) { quai(k, c); P.grue(k, c.hw + 5.4, -1.6, 0, 0.95, { ry: Math.PI / 2 + 0.4, c: '#8d6237' }); for (let i = 0; i < 9; i++) { const a = i % 3, b = Math.floor(i / 3); (i % 4 === 3 ? P.fut : P.caisse)(k, c.hw + 2.4 + a * 1.1, -1.6, 6 + b * 1.2, 0.95); } P.caisse(k, c.hw + 3, -0.75, 7, 0.8); P.voilier(k, c.hw + 16.5, MER + 0.5, 2, 1.1, {}); P.tente(k, c.hw + 4, -1.6, -8, 1.3, { ry: 1.57, c: '#c7503a', c2: '#e9d9b6' }); P.lampadaire(k, c.hw + 4.4, -1.6, -4, 3.2); }
function villeA(k, c) { k.boite(c.hw + 13, -7, 0, 24, 4.2, 24, { c: '#b4a88c', m: M.pave, jit: 0, sh: [0.8, 1] }); rang(k, c, c.hw + 4.6, -2.8, 5, 23.8, { colombage: true }); rang(k, c, c.hw + 11, -2.8, 4, 23.8, {}); P.feuillu(k, c.hw + 7.8, -2.8, 3, 1.1); P.cypres(k, c.hw + 7.8, -2.8, -8, 1.3); }
function villeEglise(k, c) { k.boite(c.hw + 13, -7, 0, 24, 4.2, 24, { c: '#b4a88c', m: M.pave, jit: 0, sh: [0.8, 1] }); P.tourCarree(k, c.hw + 5.6, -2.8, -2.4, 2.6, 7.4, { ...OCRE, toit: '#a8482c', toit2: '#d9764a', ht: 3.4 }); P.maison(k, c.hw + 6.2, -2.8, 3.4, 4, 3.2, 8, { c: '#efe2c2', toit: '#b9532e', toit2: '#dd8a52', chem: false }); rang(k, c, c.hw + 13, -2.8, 5, 23.8, {}); P.cypres(k, c.hw + 3, -2.8, 8.6, 1.3); P.cypres(k, c.hw + 3, -2.8, 10.4, 1.1); P.feuillu(k, c.hw + 3.6, -2.8, -8.5, 1.3); }
function villePlace(k, c) { k.boite(c.hw + 13, -7, 0, 24, 4.2, 24, { c: '#c0b291', m: M.pave, jit: 0, sh: [0.8, 1] }); k.cyl(c.hw + 5, -2.8, 0, 2.1, 0.55, 14, { c: '#d9ccb0', m: M.moellon }); k.cyl(c.hw + 5, -2.3, 0, 1.8, 0.08, 14, { c: '#58b2c9' }); P.colonne(k, c.hw + 5, -2.3, 0, 2.8, 0.32); k.boule(c.hw + 5, 0.75, 0, 0.35, { c: '#d9ab3e' }); for (const [z, a] of [[-7, '#c7503a'], [-4.6, '#e0b04a'], [6, '#4f8d57'], [8.4, '#c7503a']]) P.tente(k, c.hw + 3.4, -2.8, z, 1.15, { ry: 1.57, c: a, c2: '#efe4c8' }); rang(k, c, c.hw + 11.4, -2.8, 4, 23.8, { colombage: true }); P.feuillu(k, c.hw + 7.6, -2.8, -8.4, 1.2); P.feuillu(k, c.hw + 7.6, -2.8, 8, 1.4); }
const FAL = [{ d: 0, y: -4.4, c: '#8a8672', m: M.roche }, { d: 2.6, y: -3.4, c: '#8f8b74', m: M.roche }, { d: 4, y: -1, c: '#a49d82', m: M.roche }, { d: 5.6, y: 0.6, c: '#8aa553', m: M.herbe }, { d: 10, y: 1.4, c: '#7d9b4b', m: M.herbe }, { d: 14, y: 3.8, c: '#8f9a62', m: M.roche }, { d: 26, y: 5.4, c: '#7d9b4b', m: M.herbe }];
function falaiseCypres(k, c) { c.terrain(k, FAL, { amp: 0.9 }); for (const [d, z, s] of [[6.5, 8, 1.4], [8, 5, 1.7], [6.6, -3, 1.3], [9, -7, 1.8], [12, 1, 1.5]]) P.cypres(k, c.hw + d, d > 11 ? 2.2 : 0.7, z, s); P.feuillu(k, c.hw + 7, 0.8, -10, 1.4); for (let i = 0; i < 6; i++) P.touffe(k, c.hw + 5.4 + k.rng() * 2, 0.6, k.rng() * 20 - 10, 1.1); }
function cascade(k, c) { c.terrain(k, FAL, { amp: 0.9 }); const x = c.hw + 4.6; k.push(x, 0, 0); k.add(G.drap(3, 5, 0), -0.3, 1.1, 0, { ry: -Math.PI / 2, sx: 2.6, sy: 5.2, sz: 3, c: '#e8f7fa', c2: '#bfe6ee', g: 0.12, ag: 0.05 }); k.pop(); ecume(k, c.hw + 2.6, 0, 1.6); k.boite(c.hw + 9, 1.0, 0, 9, 0.22, 2.4, { c: '#7cc4d4' }); for (const z of [-2, 2.1]) k.roche(x + 0.5, 0.8, z, 1.1, { c: '#8a8672', c2: '#b1ab90', top: '#8aa553' }); P.feuillu(k, c.hw + 7.6, 0.8, 6.5, 1.6); P.cypres(k, c.hw + 6.4, 0.6, -6, 1.5); P.cypres(k, c.hw + 7.6, 0.6, -8, 1.8); }
function tourBrisee(k, c) { c.terrain(k, FAL, { amp: 0.9 }); P.tour(k, c.hw + 7.4, 0.2, 0, 1.6, 3.4, { ...VIEUX, fen: false }); k.roche(c.hw + 7.6, 3.9, 0.4, 1, { c: VIEUX.c, top: '#8aa553' }); for (let i = 0; i < 6; i++) k.roche(c.hw + 5.5 + k.rng() * 2, 0.8, 2.5 + k.rng() * 4, 0.4 + k.rng() * 0.4, { c: VIEUX.c, c2: VIEUX.cc }); P.colonne(k, c.hw + 6.4, 0.6, -6, 2.6, 0.34, { c: '#c4c0aa', brisee: 0.6 }); P.colonne(k, c.hw + 6.4, 0.6, -8.6, 2.6, 0.34, { c: '#c4c0aa', brisee: 0.9 }); P.cypres(k, c.hw + 10, 1.4, 7, 1.7); }

// ---- lointain ----
export function chateau(k, x, y, z, s, o = {}) {
  const m = { c: o.c || '#cfc4ab', cc: o.cc || '#e9e0cb', m: M.moellon }, t = { toit: o.toit || '#2f5fa8', toit2: o.toit2 || '#5f8fd0', fen: true }; k.push(x, y, z, o.ry || 0, s);
  for (const u of [-1, 1]) { k.boite(u * 5.5, 0, 3.4, 8, 3.6, 1, { ...m }); for (let i = 0; i < 6; i++) k.boite(u * 5.5 + (i - 2.5) * 1.35, 3.6, 3.4, 0.75, 0.6, 1.1, { c: m.cc }); P.tour(k, u * 9.8, -0.5, 3.4, 1.5, 6.4, { ...m, ...t, ht: 2.8 }); P.tour(k, u * 2.1, -0.5, 3.8, 1.2, 6, { ...m, ...t, ht: 2.2 }); P.tour(k, u * 6.6, 0, -1.6, 1.3, 9, { ...m, ...t, ht: 3.2 }); }
  k.boite(0, 0, 3.4, 3.4, 4.2, 1.4, m); k.add(G.extrude('porteogive', [[-0.45, 0], [0.45, 0], [0.45, 1.1], [0.3, 1.45], [0, 1.65], [-0.3, 1.45], [-0.45, 1.1]], 0.06), 0, 0, 4.15, { s: 1.7, c: '#4a3524' });
  k.boite(0, 0, -1.6, 8.4, 7.2, 5, { ...m }); k.add(G.toit(), 0, 7.2, -1.6, { sx: 5.4, sy: 2.6, sz: 8.6, ry: Math.PI / 2, c: t.toit, c2: t.toit2, m: M.tuile }); P.tourCarree(k, 0, 5, -2.4, 3, 8.4, { ...m, ...t, ht: 4.4 }); P.tour(k, 3.4, 4, -3.4, 0.9, 7, { ...m, ...t, ht: 2.4 }); P.tour(k, -3.4, 4, -3.4, 0.9, 8.6, { ...m, ...t, ht: 2.6 }); k.pop();
}
function lointain(k, c) {
  const r = k.rng, v = c.v, cote = r() < 0.5 ? 1 : -1, cx = [0, cote * 13, cote * -9, 0][v];
  // chaîne de montagnes au fond
  k.voile = 0.66; for (let i = 0; i < 7; i++) P.montagne(k, -78 + i * 26 + r() * 8, -7, -196 - r() * 12, 26 + r() * 9, 17 + r() * 11 + (c.sv === i % 3 ? 6 : 0), { c: '#6f86a4', c2: '#a9bccf', neige: '#eef4fa', hneige: 0.62 });
  k.voile = 0.5; for (let i = 0; i < 6; i++) P.montagne(k, -62 + i * 25 + r() * 8, -7, -172 - r() * 8, 19, 8 + r() * 5, { c: '#5e7d55', c2: '#93ab6c', m: M.feuille });
  // île et château
  k.voile = 0.24; const D = v === 2 ? -120 : -138; k.roche(cx, -6, D - 2, 19, { c: '#77766a', c2: '#a6a38c', top: '#86a656', sy: 0.52, sz: 0.62, seuil: 0.62 }); k.roche(cx - 13, -6.4, D + 5, 8, { c: '#77766a', c2: '#a6a38c', top: '#86a656', sy: 0.5 }); k.roche(cx + 14, -6.4, D + 3, 9, { c: '#77766a', c2: '#a6a38c', top: '#86a656', sy: 0.45 });
  chateau(k, cx, 1.2, D, v === 1 ? 1.05 : 1.3, v === 1 ? { c: '#a7abae', cc: '#cbced0', toit: '#7a3a30', toit2: '#b0604a' } : v === 3 ? { c: '#bdb7a0', toit: '#4b6b57', toit2: '#7da283' } : {});
  for (let i = 0; i < 9; i++) P.cypres(k, cx + (r() - 0.5) * 34, -0.6, D + 8 + r() * 4, 1.6 + r());
  // ville ou phare sur les côtés
  for (const s of [-1, 1]) { const x = s * (26 + r() * 6); k.voile = 0.36; k.roche(x, -6, -122, 11, { c: '#77766a', c2: '#a6a38c', top: '#86a656', sy: 0.42, sz: 0.8, seuil: 0.6 }); if (s === cote) { P.tour(k, x, -1.6, -120, 1.5, 11, { c: '#efe6d4', cc: '#d3574a', toit: '#c14a3c', ht: 2 }); k.halo(x, 9.4, -118, 9, '#ffe2a0', 0); } else for (let i = 0; i < 6; i++) P.maison(k, x - 6 + i * 2.6, -1.8 + (i % 2) * 0.8, -119 + (i % 3) * 1.6, 2.3, 1.8 + r(), 2.4, { toit: TOITS[i % 4], toit2: '#e08c55', c: MURS[i % 4], chem: false }); }
  k.voile = 0.28; for (let i = 0; i < 4; i++) P.voilier(k, (i - 1.5) * 15 + r() * 6, MER + 0.4, -78 - r() * 30, 0.9 + r() * 0.5, { ry: r() * 3 });
}
const dalles = { motif: { type: 'opus', l0: 0.9, l1: 2.1, h: [1.3, 0.9, 1.5, 1.1, 1.6, 0.8, 1.3], coupe: 0.25 }, c: ['#ddd0b3', '#d5c7a7', '#e4d9c0', '#d0c2a2', '#dccba8'], joint: '#a8997b', jl: 0.03, taches: ['#c3b189', 0.4], fissures: 0.45 };
export const pont = {
  mur: CL, rempartToit: '#2f5fa8',
  vallee: { y0: -3.4, y1: -9, f: 0.35, c: '#3f7f93' },
  fluide: { type: 'eau', y: MER, c: ['#1d6f8f', '#38a6b4', '#d9f5ee'], amb: { crepuscule: ['#24607f', '#7a9aa0', '#ffe3c2'], nuit: ['#1c4a8a', '#3a7ab8', '#bcdcff'], tempete: ['#2f5663', '#557f88', '#d3e2e2'] } },
  lointain, ciel: cielNuages(),
  part: { tempete: PART.pluie(), nuit: PART.lucioles(36, ['#ffd98a']), crepuscule: PART.poussiere(46, ['#ffdca8']) },
  variantes: [
    { bords: [parapet(CL, 1), parapet(CL, 0)], flancs: [grandVoilier(0, 6.2), tourPile(CL, '#2f5fa8'), ilot, mouillage], sol: dalles, decals: [{ cel: DEC.fissure, c: '#6f6247', a: 0.55, s: 2 }, { cel: DEC.tache, c: '#8f805f', a: 0.35, s: 3 }, { cel: DEC.cailloux, c: '#c5b796', a: 0.8, s: 1.1, bord: 1 }, { cel: DEC.rosace, c: '#b19c70', a: 0.5, s: 3.2, axe: 1 }] },
    { bords: [muretPort], mur: GR, flancs: [portMaisons, portGrue, grandVoilier(2, 6.4, { voile: '#d9b9a0' }), mouillage], gauche: [0, 1, 0, 1, 2], droite: [2, 3, 2, 3, 1], sol: { motif: { type: 'dalle', s: 2 }, c: ['#b7babb', '#aeb2b4', '#c0c2c1', '#b3b4b0'], joint: '#7c8084', jl: 0.03, taches: ['#9a9d97', 0.45], fissures: 0.5, grain: 1.2 }, decals: [{ cel: DEC.fissure, c: '#4f5459', a: 0.5, s: 2 }, { cel: DEC.tache, c: '#6b7075', a: 0.35, s: 3 }, { cel: DEC.grille, c: '#6d737a', a: 0.9, s: 1.1, bord: 1 }, { cel: DEC.cailloux, c: '#c2c4c2', a: 0.8, s: 1, bord: 1 }] },
    { bords: [balustrade], mur: OCRE, rempartToit: '#a8482c', flancs: [villeA, villeEglise, villePlace], sol: { motif: { type: 'cellules', w: 'w16', dist: 0.02, n: 16 }, c: ['#dfd1b0', '#d7c8a6', '#e6dbc2', '#d0c09d'], joint: '#a5936f', jl: 0.03, relief: 1.2, taches: ['#c7ad78', 0.35] }, fluide: null, vallee: { y0: -2, y1: -8, f: 0.3, c: '#8a7a5c' }, decals: [{ cel: DEC.petales, c: '#ffd3da', a: 0.9, s: 1.6 }, { cel: DEC.tache, c: '#a38a58', a: 0.3, s: 3 }, { cel: DEC.rosace, c: '#b58d4c', a: 0.55, s: 3.4, axe: 1 }, { cel: DEC.touffe, c: '#8aa04c', a: 0.9, s: 0.8, bord: 1 }] },
    { bords: [ruine], mur: VIEUX, rempartToit: '#4b6b57', flancs: [falaiseCypres, cascade, tourBrisee, falaiseCypres], profil: FAL, sol: { motif: { type: 'opus', l0: 1, l1: 2.6, h: [1.6, 1.1, 1.4, 2, 1.9] }, c: ['#c9c5b2', '#bfbaa4', '#d2cfbe', '#b8b39c'], joint: '#7f8463', jl: 0.05, erode: 2, taches: ['#a7ad86', 0.55], fissures: 0.8, plaque: [0.6, 0.72, 0.6, 0.12], plaqueC: '#93a662' }, decals: [{ cel: DEC.fissure, c: '#57543f', a: 0.7, s: 2.2 }, { cel: DEC.touffe, c: '#8fae52', a: 0.95, s: 1.1, bord: 1 }, { cel: DEC.eclats, c: '#b9b49c', a: 0.9, s: 1.2 }, { cel: DEC.feuilles, c: '#a9b25c', a: 0.8, s: 1.4 }] },
  ],
};
