// Monde 1 — Pont Royal : route de pierre entre la mer, le port et la vieille ville.
// Variantes : 0 pont clair en pleine mer, 1 quais gris du port, 2 ville antique aux toits orangés, 3 grand viaduc au-dessus de la vallée.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import * as B from '../bords.js';
import { cielNuages, PART, semer } from './commun.js';

const MER = -4.2;
const CL = { c: '#d8c9a4', cc: '#f1e7cf', toit: '#3a6fc0', toit2: '#6d9ee0' }, GR = { c: '#7f878d', cc: '#aeb6ba' };
const TOITS = ['#cf5f33', '#d9733f', '#c2512f', '#dc8047'], MURS = ['#f3e4c2', '#edd2a8', '#f7edd8', '#e8c29a'];
const ecume = (k, x, z, r) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; k.add(G.sphere(6, 2, 0.5), x + Math.sin(a) * r, MER + 0.02, z + Math.cos(a) * r, { sx: 0.5 + k.rng() * 0.4, sy: 0.1, sz: 0.5 + k.rng() * 0.4, c: '#f2fbfa', sh: [0.95, 1.05] }); } };
const contrefort = (k, x, z, m, h = 5) => { k.boite(x + 0.35, -h, z, 1.4, h + 0.1, 2, { c: m.c, m: M.moellon, sh: [0.45, 0.95] }); k.add(G.boite(0.18), x + 0.35, 0.05, z, { sx: 1.6, sy: 0.4, sz: 2.2, c: m.cc }); };
const pilier = (m) => (k, x, z) => { contrefort(k, x, z, m); B.pile(m, 1.2)(k, x + 0.25, z); };
const phare = (m, lum) => (k, x, z) => { contrefort(k, x, z, m); P.lanterne(k, x + 0.3, 0.4, z, 2.2, { lum, sol: 0.03 }); };

// ---- mer ----
function balise(k, x, z) { k.cyl(x, MER - 0.2, z, 0.6, 0.5, 8, { c: '#e2473a', k2: 0.8 }); k.cyl(x, MER + 0.3, z, 0.14, 1.1, 6, { c: '#f7f0dd' }); k.boule(x, MER + 1.55, z, 0.24, { n: 6, c: '#ffd079', g: -2 }); k.halo(x, MER + 1.6, z, 2, '#ffd079', 0); }
const recif = (k, x, z, s) => { k.roche(x, MER - 0.3, z, 1.7 * s, { c: '#8d8a76', c2: '#c2bb9c', top: '#9cbd5f', sy: 0.8, sz: 1.4, seuil: 0.5 }); k.roche(x + 1.6 * s, MER - 0.3, z + 1.9 * s, 0.9 * s, { c: '#8d8a76', c2: '#c2bb9c' }); ecume(k, x, z, 2.3 * s); };
const grandVoilier = (z, d, o) => (k, c) => { P.voilier(k, c.hw + d, MER + 0.55, z, 1.2, { ry: 0.12, ...o }); ecume(k, c.hw + d, z, 2.3); recif(k, c.hw + 4.4, z + 10, 0.7); balise(k, c.hw + 3.4, z - 7.5); };
const tourPile = (k, c) => { const x = c.hw + 3.2; k.boite(c.hw + 1.5, -0.5, 0, 2.2, 0.5, 2.2, { c: CL.cc, m: M.moellon }); P.tour(k, x, MER - 0.5, 0, 1.7, 7.4, { ...CL, toit: CL.toit, toit2: CL.toit2, ht: 2.8, fanion: '#f0c04a', af: -1.57 }); ecume(k, x, 0, 2.2); recif(k, x + 1.6, -8, 0.9); P.barque(k, x + 2, MER, 7.5, 1.2, { ry: 0.5 }); };
function ilot(k, c) { const x = c.hw + 5.4; k.roche(x, MER - 0.2, 0, 3.2, { c: '#8d8a76', c2: '#c2bb9c', top: '#9cbd5f', sy: 0.7, sz: 1.5, seuil: 0.5 }); for (const [a, b, s] of [[0.4, 2.6, 1.1], [-0.8, -2.4, 0.95], [1.3, -3.4, 0.85]]) P.cypres(k, x + a, MER + 1.5, b, s); P.maison(k, x + 0.2, MER + 1.8, 0, 2.2, 1.3, 2.4, { ry: -1.2, toit: TOITS[0], toit2: '#ef9a62' }); ecume(k, x - 0.8, 0, 3.8); P.barque(k, x - 2.4, MER, -9, 1.1, { ry: 2.6 }); }
function mouillage(k, c) { for (const [d, z, s, ry] of [[4.6, 7, 0.75, 0.3], [6.4, -1.5, 0.85, -0.4], [4.4, -9, 0.7, 0.1]]) { P.voilier(k, c.hw + d, MER + 0.4, z, s, { ry, voile: d > 5 ? '#f3cdb0' : '#f3e8cc' }); } balise(k, c.hw + 3.2, 2.2); }

// ---- port ----
const quai = (k, c, w = 24, y = -0.9) => k.boite(c.hw + 0.9 + w / 2, y - 5, 0, w, 5, 24, { c: '#b9ad94', m: M.moellon, top: '#e2cfa4', jit: 0, sh: [0.6, 1] });
const rang = (k, x, y, n, len, o = {}) => { let z = -len / 2; for (let i = 0; i < n; i++) { const w = len / n, r = k.rng, t = Math.floor(r() * 4); P.maison(k, x + r() * 0.5, y, z + w / 2, w * 0.9, (o.h || 1.9) + r(), 3.6 + r() * 0.8, { ry: -Math.PI / 2, c: MURS[Math.floor(r() * 4)], toit: TOITS[t], toit2: '#f0a05f', colombage: o.colombage }); z += w; } };
const marche = (k, x, y, z) => { for (let i = 0; i < 5; i++) (i % 2 ? P.caisse : P.fut)(k, x + (i % 3) * 0.95, y, z + Math.floor(i / 3) * 1.05, 0.85); };
function portMaisons(k, c) { quai(k, c); rang(k, c.hw + 6, -0.9, 4, 23.6); rang(k, c.hw + 13, -0.9, 4, 23.6, { h: 2.6 }); marche(k, c.hw + 2, -0.9, -9); marche(k, c.hw + 2, -0.9, 4); }
function portMarche(k, c) { quai(k, c); for (const [z, a, d] of [[-8, '#d94f3f', 3], [-4.4, '#f0b94a', 3.3], [2.6, '#4f9e62', 3], [6.2, '#e9824a', 3.3]]) P.tente(k, c.hw + d, -0.9, z, 1.25, { ry: 1.57, c: a, c2: '#fbeed2' }); marche(k, c.hw + 2, -0.9, 9); marche(k, c.hw + 4.4, -0.9, -1); rang(k, c.hw + 8.6, -0.9, 4, 23.6); }
function ponton(k, c) { const x = c.hw + 3.4; k.boite(x, MER + 0.5, 0, 2, 0.24, 20, { c: '#b98a54', top: '#d6ab72', m: M.planche }); for (let i = 0; i < 6; i++) for (const d of [-1, 1]) k.cyl(x + d * 0.95, MER - 0.6, -9 + i * 3.6, 0.14, 1.9, 6, { c: '#7d5a38', c2: '#a67c4e' }); P.barque(k, x - 1.9, MER, -5, 1.15, { ry: 0.1 }); P.barque(k, x + 2.1, MER, 3, 1.2, { ry: 0.05 }); P.barque(k, x + 2.2, MER, -8, 1.1, { ry: -0.1 }); marche(k, x - 0.5, MER + 0.74, 5); }
function portVoilier(k, c) { P.voilier(k, c.hw + 5, MER + 0.55, -1, 1.15, { ry: 0.05, voile: '#f0d2b2', c: '#8a5a34' }); ecume(k, c.hw + 5, -1, 2.2); P.barque(k, c.hw + 3, MER, 8.4, 1.2, { ry: 0.7 }); balise(k, c.hw + 3, -9); }

// ---- ville antique ----
const PLACE = [{ d: 0.8, y: -0.25, c: '#dcbc82' }, { d: 2.5, y: -0.1, c: '#e3c48b' }, { d: 6, y: -0.2, c: '#dcb87c' }, { d: 12, y: 0.1, c: '#d4b075' }, { d: 26, y: 0.4, c: '#cfab70' }];
const place = (k, c) => c.terrain(k, PLACE, { amp: 0.35, libre: true });
const blocs = (k, c, n, d0, d1) => semer(k, n, d0, d1, 23, (d, z) => k.add(G.boite(0.12), c.hw + d, -0.3, z, { sx: 0.6 + k.rng() * 0.7, sy: 0.4 + k.rng() * 0.4, sz: 0.6 + k.rng() * 0.6, ry: k.rng() * 3, c: '#d8c49a', top: '#efe0bd', m: M.roche }), 1.3);
export function temple(k, x, y, z, lx, lz, h, o = {}) { // temple à colonnes, faîte le long de la route
  const m = { c: '#e6d5ae', cc: '#f6ebd0' }; k.boite(x, y - 0.3, z, lx + 1.2, 0.6, lz + 1.2, { c: m.c, top: m.cc, m: M.moellon }); k.boite(x, y + 0.3, z, lx + 0.5, 0.25, lz + 0.5, { c: m.c, top: m.cc });
  k.boite(x, y + 0.5, z, lx * 0.6, h - 0.5, lz * 0.8, { c: '#e3c795', m: M.moellon }); const n = Math.round(lz / 1.7); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) k.cyl(x + s * lx / 2 * 0.92, y + 0.55, z - lz / 2 * 0.94 + i * lz * 0.94 / n, 0.24, h - 0.55, 7, { c: m.cc, m: M.cannelure, k2: 0.88 });
  k.boite(x, y + h, z, lx + 0.2, 0.36, lz + 0.2, { c: m.cc }); k.push(x, y + h + 0.36, z); k.add(G.toit(), 0, 0, 0, { sx: lx, sy: lx * 0.3, sz: lz, c: m.c }); for (const s of [-1, 1]) { const a = Math.atan2(lx * 0.3, lx / 2), l = Math.hypot(lx / 2, lx * 0.3) * 1.14; k.push(s * lx / 4 * 1.04, lx * 0.15, 0, 0, 1, 0, -s * a); k.boite(0, 0, 0, l, 0.16, lz + 0.7, { c: o.toit || '#cf6434', c2: o.toit2 || '#ee9356', m: M.tuile, tour: 1, k: 0.9, sh: [0.9, 1.04] }); k.pop(); } k.boite(0, lx * 0.3, 0, 0.3, 0.24, lz + 0.8, { c: '#b9522c' }); k.pop();
}
function villeTemple(k, c) { place(k, c); temple(k, c.hw + 4.6, 0, -1, 4.6, 12, 3); blocs(k, c, 7, 1.6, 6); P.cypres(k, c.hw + 2.6, 0, 8.6, 1.2); P.cypres(k, c.hw + 4.4, 0, 9.8, 1.4); rang(k, c.hw + 12, 0, 4, 23.6); }
function villeRuines(k, c) { place(k, c); for (const [z, h] of [[-9, 0.8], [-6.4, 0.45], [-3.8, 0]]) P.colonne(k, c.hw + 2.4, 0, z, 2.6, 0.32, { c: '#f0e2c0', brisee: h || undefined }); k.boite(c.hw + 4.4, -0.3, -6.4, 5.6, 0.36, 7.6, { c: '#d9c59c', top: '#ecdcb6', m: M.moellon }); blocs(k, c, 12, 1.6, 7); P.maison(k, c.hw + 5, 0, 4.4, 4, 2.2, 5, { ry: Math.PI, c: MURS[1], toit: TOITS[1], toit2: '#f0a05f', chem: false }); P.cypres(k, c.hw + 2.4, 0, 9.4, 1.3); P.feuillu(k, c.hw + 2.8, 0, 0.6, 1, { c: '#6f8f3c', c2: '#b9cb6a' }); rang(k, c.hw + 12, 0, 3, 23.6); }
function villeMaisons(k, c) { place(k, c); for (const [d, z, w, l, t] of [[4.4, -7.4, 4.2, 6.4, 0], [4.8, 0.6, 3.8, 6, 2], [4.2, 8, 4, 5.6, 1]]) P.maison(k, c.hw + d, 0, z, w, 2.1, l, { ry: Math.PI, c: MURS[t], toit: TOITS[t], toit2: '#f2a868' }); blocs(k, c, 5, 1.5, 2.4); P.cypres(k, c.hw + 2, 0, 4.4, 1.05); rang(k, c.hw + 12, 0, 4, 23.6, { h: 2.4 }); }

// ---- viaduc ----
const VAL = -11, VALLEE = [{ d: 0, y: VAL, c: '#8fae57', m: M.herbe }, { d: 6, y: VAL, c: '#9aba5f', m: M.herbe }, { d: 11, y: VAL + 0.4, c: '#8bab52', m: M.herbe }, { d: 18, y: VAL + 2.5, c: '#a2b968', m: M.herbe }, { d: 34, y: VAL + 6, c: '#88a656', m: M.herbe }];
const arche = (k, c) => { k.boite(c.hw - 1, VAL, 0, 3.6, -VAL - 0.4, 3.2, { c: CL.c, m: M.moellon, sh: [0.6, 0.95] }); k.boite(c.hw - 0.8, VAL, 0, 4.6, 1.6, 4.4, { c: CL.c, top: CL.cc, m: M.moellon }); };
const hameau = (k, c, L) => { for (const [d, z, t, s] of L) P.maison(k, c.hw + d, VAL, z, 3 * s, 2 * s, 4.2 * s, { ry: k.rng() * 1.2 - 0.6, c: MURS[t], toit: TOITS[t], toit2: '#f0a05f', chem: false }); };
function valVillage(k, c) { c.terrain(k, VALLEE); arche(k, c); hameau(k, c, [[4, -7, 0, 1], [8, -3.5, 2, 1.1], [5, 6, 1, 1], [9.5, 8, 3, 1]]); for (const [d, z] of [[3, 1.4], [6.4, 0.6], [2.6, 10], [11, 2]]) P.feuillu(k, c.hw + d, VAL, z, 1.3); }
function valRiviere(k, c) { c.terrain(k, VALLEE); arche(k, c); k.boite(c.hw + 14, VAL + 0.02, -1, 30, 0.12, 4.6, { c: '#2f9ec4', c2: '#45b4d2', jit: 0, sh: [1, 1] }); for (const z of [-3.7, 1.7]) k.boite(c.hw + 14, VAL, z, 30, 0.2, 0.9, { c: '#e3d3a4', jit: 0 }); semer(k, 9, 2, 13, 22, (d, z) => { if (Math.abs(z + 1) > 4.6) P.sapin(k, c.hw + d, VAL, z, 1.4, { n: 2, c: '#2f6b45', c2: '#63a35a' }); }, 2.4); }
function valCamp(k, c) { c.terrain(k, VALLEE); arche(k, c); for (const [d, z, a] of [[3.4, -6, '#d8483c'], [6.8, -3, '#efe0bd'], [4.6, 4, '#d8483c'], [8.4, 6.4, '#e8b04a']]) P.tente(k, c.hw + d, VAL, z, 1.7, { ry: k.rng() * 3, c: a, c2: '#fbeed2' }); hameau(k, c, [[11, -8, 1, 1.1]]); for (const [d, z] of [[2.8, 9.6], [9, 0.6], [7, 10]]) P.feuillu(k, c.hw + d, VAL, z, 1.4); }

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
const pierre = { motif: { type: 'dalle', s: 14 / 3, sz: 3.5, dec: 2 }, per: [14, 14], c: ['#d9cfb8', '#d3c8ae', '#dfd6c1'], joint: '#b8ab8e', jl: 0.022, biseau: 0.12, ecart: 0.05, relief: 0.7, taches: ['#c9bc9c', 0.3], bande: 0.75, bandeC: '#e8dfca', filetC: '#b3a688' };
const gris = { motif: { type: 'dalle', s: 2.8 }, per: [8.4, 8.4], c: ['#b2b8b7', '#aab0b0', '#babfbc'], joint: '#838a8a', jl: 0.022, biseau: 0.09, ecart: 0.1, taches: ['#9da39f', 0.25] };
export const pont = {
  vallee: { y0: -3.4, y1: -9, f: 0.35, c: '#4f9db0' },
  fluide: { type: 'eau', y: MER, c: ['#1f86ae', '#3fbfca', '#e8fbf6'], amb: { crepuscule: ['#3380a0', '#8bb3b4', '#ffeccf'], nuit: ['#2a62ac', '#4f9ad8', '#d4eaff'], tempete: ['#467a8c', '#74a4ac', '#e6f2f2'] } },
  lointain, ciel: cielNuages(),
  part: { tempete: PART.pluie(), nuit: PART.lucioles(24, ['#ffd98a']), crepuscule: PART.poussiere(34, ['#ffdca8']) },
  variantes: [
    { bords: [B.parapet(CL, { acc: B.tour(pilier(CL), phare(CL, '#ffc96a')) })], flancs: [grandVoilier(0, 5.2), tourPile, ilot, mouillage], sol: pierre },
    { bords: [B.margelle(GR, { acc: B.tour((k, x, z) => P.lanterne(k, x, 0.7, z, 1.7, { sol: 0.03, lum: '#ffd079' }), B.pile(GR, 1.05)) })], flancs: [portMaisons, portMarche, ponton, portVoilier], gauche: [2, 3], droite: [0, 1], sol: gris },
    { bords: [B.pierresSeches({ c: '#c9b48a', cc: '#f0e2c0' })], flancs: [villeTemple, villeMaisons, villeRuines], sol: { motif: { type: 'cellules', n: 8, dist: 0.03 }, per: [11, 11], c: ['#dcc592', '#d6be8a', '#e2cd9e'], joint: '#c0a56f', jl: 0.024, relief: 0.8, biseau: 0.12, plaque: [0.72, 0.86, 0.6, 0.3], plaqueC: '#dfbf84' }, fluide: null, vallee: null, decals: [{ cel: DEC.cailloux, c: '#e2d1a8', s: 1 }, { cel: DEC.touffe, c: '#b3b765', a: 0.9, s: 0.7 }] },
    { bords: [B.parapet({ ...CL, c: '#cbbd9f' }, { pas: 1.71, h: 0.45, hm: 0.7 })], flancs: [valVillage, valRiviere, valCamp], sol: { ...pierre, cle: 0 }, fluide: null, vallee: { y0: -5, y1: -14, f: 0.24, c: '#cfe0b8', mel: 0.2 } },
  ],
};
