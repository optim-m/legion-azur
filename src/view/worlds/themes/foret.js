// Monde 2 — Forêt des Ronces.
// Variantes : 0 sapinière profonde, 1 bois d'automne (bouleaux dorés), 2 forêt ancienne (arbres géants, menhirs, champignons), 3 camp retranché.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import { cielNuages, chaine, semer, PART } from './commun.js';

const prof = (h1, h2, sol = '#5c7a3a') => [{ d: 0, y: -0.02, c: '#8a7a52', m: M.herbe }, { d: 0.9, y: 0.16, c: h2, m: M.herbe }, { d: 2.6, y: 0.1, c: h1, m: M.herbe }, { d: 7, y: -0.4, c: sol, m: M.herbe }, { d: 14, y: -1.8, c: h1, m: M.herbe }, { d: 28, y: -6.5, c: sol, m: M.herbe }];
const PF = [prof('#4f7a3b', '#7fa148', '#3f6433'), prof('#9a8438', '#b39a48', '#7e7434'), prof('#456f3c', '#7d9d4a', '#355a36'), prof('#6f7d42', '#98934f', '#4f6a38')];
const sol = (d) => d < 2.6 ? 0.1 : d < 7 ? 0.1 - (d - 2.6) * 0.114 : d < 14 ? -0.4 - (d - 7) * 0.2 : -1.8 - (d - 14) * 0.336;

// ---- bords ----
const herbes = (k, c, len, n, o) => { for (let i = 0; i < n; i++) { const z = (k.rng() - 0.5) * len; P.touffe(k, c.hw + 0.05 + k.rng() * 0.5, 0.02, z, 0.7 + k.rng() * 0.5, o); } };
const cailloux = (k, c, len, n, col = {}) => { for (let i = 0; i < n; i++) k.roche(c.hw + 0.1 + k.rng() * 0.45, 0.06, (i + k.rng()) * len / n - len / 2, 0.16 + k.rng() * 0.26, { c: '#7f8272', c2: '#b0b19c', top: '#8fa85a', seuil: 0.75, ...col }); };
function bordTroncs(k, c, len) { cailloux(k, c, len, Math.round(len)); herbes(k, c, len, 9); const n = Math.round(len / 8); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; P.tronc(k, c.hw + 0.85, 0.1, z, 4.6, 0.36, (k.rng() - 0.5) * 0.14); P.fougere(k, c.hw + 0.7, 0.1, z + 3.2, 1.1); P.champignon(k, c.hw + 0.35, 0.02, z - 2.9, 0.62); P.champignon(k, c.hw + 0.62, 0.02, z - 3.3, 0.42); } }
function bordSouches(k, c, len) { cailloux(k, c, len, Math.round(len * 1.2)); herbes(k, c, len, 10); const n = Math.round(len / 6); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; if (i % 2) P.souche(k, c.hw + 0.9, 0.05, z, 0.9, { top: '#7f9a48' }); else { P.lanterne(k, c.hw + 0.65, 0.05, z, 1.9, { c: '#5a3f28', bras: -0.45 }); k.roche(c.hw + 1.1, 0.2, z + 0.8, 0.6, { c: '#767a68', c2: '#a5a78f', top: '#89a552' }); } P.fougere(k, c.hw + 0.9, 0.1, z + 1.7, 1); } }
function bordCloture(k, c, len) { // barrière rustique
  herbes(k, c, len, 12, { c: '#8d7a2c', c2: '#d9b64c' }); cailloux(k, c, len, 12, { top: '#c79a3c' }); const n = Math.round(len / 2.4), b = { c: '#6e5236', c2: '#927049', m: M.ecorce }; for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; k.cyl(c.hw + 0.5, -0.1, z, 0.1, 1.15 + k.rng() * 0.15, 6, b); for (const y of [0.4, 0.8]) k.poutre(c.hw + 0.5, y + (k.rng() - 0.5) * 0.1, z - 1.25, c.hw + 0.5, y + (k.rng() - 0.5) * 0.1, z + 1.25, 0.06, 5, b); if (i % 5 === 2) { k.add(G.roche(2, 1, 0.12, true), c.hw + 0.62, 0.28, z + 0.6, { sx: 0.42, sy: 0.34, sz: 0.42, c: '#d9822b', c2: '#f0a544', sh: [0.6, 1.05] }); k.cyl(c.hw + 0.62, 0.55, z + 0.6, 0.05, 0.16, 5, { c: '#5b6b2c' }); } if (i % 5 === 4) P.lanterne(k, c.hw + 0.5, 0.9, z, 0.9, { c: '#4a3626', sol: 0.02 }); }
}
function bordRacines(k, c, len) { // racines noueuses et pierres dressées
  cailloux(k, c, len, Math.round(len * 0.8), { top: '#7f9d4a' }); herbes(k, c, len, 8); const n = Math.round(len / 5); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2, q = { c: '#54422f', c2: '#77604a', m: M.ecorce, top: '#7c9a48', seuil: 0.6 }; let y = 0.05, zz = z - 2, x = c.hw + 0.9; for (let j = 0; j < 4; j++) { const ny = 0.05 + Math.sin((j + 1) / 4 * Math.PI) * 0.55, nx = c.hw + 0.5 + k.rng() * 0.5; k.poutre(x, y, zz, nx, ny, zz + 1, 0.2 - j * 0.02, 6, q); x = nx; y = ny; zz += 1; } if (i % 2) menhir(k, c.hw + 1.1, 0, z + 2.3, 0.62, '#7fe0c0'); else P.champignon(k, c.hw + 0.55, 0.02, z + 2.2, 0.9, { c: '#3f9a8c', c2: '#8ff0d8', g: 0.35 }); }
}
function menhir(k, x, y, z, s, rune) { k.push(x, y, z, k.rng() * 0.8 - 0.4, s, 0, (k.rng() - 0.5) * 0.18); k.add(G.roche(Math.floor(k.rng() * 5), 1, 0.16), 0, 1.3, 0, { sx: 0.62, sy: 1.7, sz: 0.42, c: '#73786f', c2: '#a7ab9c', top: '#89a552', m: M.roche }); if (rune) { for (const [a, b, w, h] of [[-0.02, 1.9, 0.09, 0.5], [0.12, 1.65, 0.3, 0.08], [-0.1, 1.3, 0.09, 0.4], [0.05, 1.12, 0.26, 0.08]]) for (const f of [-1, 1]) k.boite(a, b, f * 0.44, w, h, 0.05, { c: rune, g: 1.1 }); for (const [b, w, h] of [[1.9, 0.09, 0.5], [1.6, 0.3, 0.08], [1.2, 0.09, 0.4]]) k.boite(-0.62, b, 0, 0.05, h, w, { c: rune, g: 1.1 }); k.halo(-0.6, 1.5, 0, 2.4, rune, 1, 0.05); } k.pop(); }
function bordPalissade(k, c, len) { P.palissade(k, c.hw + 0.55, len, 1.55); const n = Math.max(1, Math.round(len / 8)); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; k.boite(c.hw + 0.5, 0, z, 0.5, 2.1, 0.5, { c: '#6b4a2c', m: M.planche }); k.cyl(c.hw + 0.5, 2.1, z, 0.1, 0.5, 6, { c: '#3b2c20' }); k.add(G.cyl(5, 0), c.hw + 0.5, 2.45, z, { sx: 0.13, sy: 0.5, sz: 0.13, c: '#ff9a3c', c2: '#ffe08a', g: 1.1, ag: 0.12 }); k.halo(c.hw + 0.4, 2.6, z, 2.6, '#ff9a3c', 1, 0.03); // écus cloués
    for (const d of [-2.4, 2.4]) { k.add(G.cyl(9, 1), c.hw + 0.3, 1, z + d, { sx: 0.42, sy: 0.07, sz: 0.42, rz: Math.PI / 2, c: '#9a7a45' }); k.boule(c.hw + 0.22, 1, z + d, 0.12, { n: 6, c: '#c9c4b4' }); } } herbes(k, c, len, 6); for (let i = 0; i < len / 4; i++) { const z = (i + 0.3) * 4 - len / 2; k.poutre(c.hw + 0.5, 0.1, z, c.hw - 0.12, 0.62, z, 0.07, 5, { c: '#a5804f', k2: 0.2 }); } }

// ---- flancs ----
const vert = [['#1f5038', '#3f8450'], ['#1b4630', '#357545'], ['#28583a', '#569152']];
const bois = (n, d0, pave) => (k, c) => { c.terrain(k, PF[c.v], { amp: 0.7 }); semer(k, n, d0, 17, 24, (d, z, i) => { const [a, b] = vert[i % 3]; P.sapin(k, c.hw + d, sol(d) - 0.1, z, 1.05 + k.rng() * 0.75 + (d > 8 ? 0.4 : 0), { c: a, c2: b, n: d < 6 ? 4 : 3 }); }, 1.7); if (pave) pave(k, c); };
const v0 = [
  bois(20, 2.4, (k, c) => { P.souche(k, c.hw + 2.1, 0.05, 6, 0.8, { top: '#7f9a48' }); P.fougere(k, c.hw + 1.9, 0.1, -4, 1.3); }),
  bois(12, 5.2, (k, c) => { const x = c.hw + 3.2; for (let i = 0; i < 6; i++) P.tronc(k, x + (i % 3) * 0.62 - 0.6 + (i > 2 ? 0.3 : 0), i > 2 ? 0.55 : 0, -5, 3.2, 0.31, 0, { top: '#6e523a', branche: false }); P.souche(k, x + 0.2, 0, 0, 0.9); k.boite(x + 0.35, 0.5, 0, 0.05, 0.75, 0.08, { rz: -0.6, c: '#a5804f' }); k.add(G.boite(0), x + 0.6, 0.95, 0, { sx: 0.1, sy: 0.22, sz: 0.42, c: '#aab2ba' }); P.maison(k, x + 1.7, 0, 6.6, 3.2, 1.7, 3.4, { ry: -Math.PI / 2, c: '#8a6440', m: M.planche, toit: '#5d6b3c', toit2: '#8a9a50', top: '#8fa653' }); }),
  bois(13, 4.6, (k, c) => { const x = c.hw; for (let i = 0; i < 5; i++) { k.roche(x + 2.2 + k.rng() * 2, 0.2, -6 + i * 2.8, 0.6 + k.rng() * 0.8, { c: '#6f7465', c2: '#a0a38c', top: '#7f9d4a', seuil: 0.6 }); } P.tronc(k, x + 3, 0.2, 8, 5, 0.45, 1.1); P.champignon(k, x + 2, 0, 9.6, 1); }),
];
const auto = [['#b9791f', '#f0c04a'], ['#c48a1c', '#f6d35c'], ['#a8882a', '#dcc64e'], ['#b5651f', '#e8a13c']];
const boisDore = (n, d0, plus) => (k, c) => { c.terrain(k, PF[1], { amp: 0.7 }); semer(k, n, d0, 16, 24, (d, z, i) => { const [a, b] = auto[Math.floor(k.rng() * 4)], y = sol(d) - 0.1; if (i % 5 === 4) P.sapin(k, c.hw + d, y, z, 1.4, { c: '#36583a', c2: '#6d8c4a' }); else if (i % 3 === 0) P.feuillu(k, c.hw + d, y, z, 1.15 + k.rng() * 0.4, { c: a, c2: b }); else P.bouleau(k, c.hw + d, y, z, 1.05 + k.rng() * 0.4, { c: a, c2: b }); }, 2); if (plus) plus(k, c); };
const v1 = [
  boisDore(14, 2.6),
  boisDore(9, 5.6, (k, c) => { const x = c.hw + 3.6; for (const [a, z] of [[0, -5], [0.4, -2.4], [-0.3, 0.2]]) { k.add(G.cyl(12, 1), x + a, 0.75, z - 0.55, { sx: 0.75, sy: 1.1, sz: 0.75, rx: Math.PI / 2, c: '#cfa444', c2: '#e8c869', m: M.herbe }); } P.chariot(k, x + 0.2, 0, 5.4, 1.15, { ry: 0.4, charge: '#e08a30' }); }),
  boisDore(10, 4.8, (k, c) => { P.moulin(k, c.hw + 5.2, 0, 1, 1.35, { ry: -Math.PI / 2 }); P.tronc(k, c.hw + 2.2, 0.1, -7, 3.6, 0.34, 0.3, { top: '#b38d3c' }); }),
];
function geant(k, x, y, z, s) { const r = k.rng, q = { c: '#54402e', c2: '#7a6048', m: M.ecorce, k: 0.6 }; k.push(x, y, z, r() * 6, s); k.cyl(0, -0.3, 0, 1.15, 5.4, 11, { ...q, k2: 0.62, sh: [0.6, 1] }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.4; k.poutre(Math.sin(a) * 0.5, 1.5, Math.cos(a) * 0.5, Math.sin(a) * 2.5, -0.35, Math.cos(a) * 2.5, 0.42, 6, { ...q, k2: 0.4, top: '#7c9a48' }); } for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); k.poutre(0, 4.2 + i * 0.3, 0, Math.sin(a) * 2.2, 6 + r(), Math.cos(a) * 2.2, 0.32, 5, { ...q, k2: 0.5 }); k.add(G.roche(i, 1, 0.2, true), Math.sin(a) * 2.3, 6.4 + r() * 0.8, Math.cos(a) * 2.3, { sx: 2, sy: 1.35, sz: 2, c: '#2d5f3a', c2: '#79a84a', m: M.feuille, k: 0.7, sh: [0.45, 1.12], ag: 0.06 }); } k.add(G.roche(5, 1, 0.2, true), 0, 7.6, 0, { sx: 2.3, sy: 1.5, sz: 2.3, c: '#2d5f3a', c2: '#86b551', m: M.feuille, k: 0.7, sh: [0.45, 1.12], ag: 0.06 }); k.pop(); }
const fongs = (k, c, n) => { for (let i = 0; i < n; i++) P.champignon(k, c.hw + 1.7 + k.rng() * 2.6, 0, (k.rng() - 0.5) * 20, 0.8 + k.rng() * 1.3, i % 2 ? { c: '#3f9a8c', c2: '#8ff0d8', g: 0.35 } : { c: '#a8743a', c2: '#e0b064' }); };
const vieux = (plus) => (k, c) => { c.terrain(k, PF[2], { amp: 0.8 }); plus(k, c); semer(k, 7, 8, 18, 24, (d, z) => P.sapin(k, c.hw + d, sol(d), z, 1.7 + k.rng() * 0.6, { c: '#1f4a38', c2: '#4b8458' }), 2.4); semer(k, 6, 1.6, 6, 24, (d, z) => P.fougere(k, c.hw + d, 0.05, z, 1.3), 1.6); };
const v2 = [
  vieux((k, c) => { geant(k, c.hw + 5.4, 0, 2, 1); fongs(k, c, 5); menhir(k, c.hw + 2.6, 0, -8, 0.9, '#7fe0c0'); }),
  vieux((k, c) => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; menhir(k, c.hw + 5.2 + Math.sin(a) * 2.9, 0, Math.cos(a) * 3.4, 1.05, i % 2 ? '#7fe0c0' : null); } k.cyl(c.hw + 5.2, -0.1, 0, 1.3, 0.35, 10, { c: '#868b7c', c2: '#a9ad9a', m: M.moellon }); k.add(G.cyl(10, 1), c.hw + 5.2, 0.25, 0, { sx: 0.9, sy: 0.04, sz: 0.9, c: '#7fe0c0', g: 0.7 }); k.halo(c.hw + 5.2, 0.8, 0, 6, '#7fe0c0', 1, 0.3); geant(k, c.hw + 7.5, -0.3, 9, 0.75); fongs(k, c, 3); }),
  vieux((k, c) => { geant(k, c.hw + 6.2, 0, -5, 0.92); const x = c.hw + 3.4; for (const z of [2.2, 6]) { P.colonne(k, x, 0, z, 3, 0.36, { c: '#8f9483', cc: '#a5a994' }); } k.boite(x, 2.95, 4.1, 0.9, 0.6, 5, { c: '#8f9483', c2: '#a9ad9a', top: '#89a552', m: M.moellon }); P.colonne(k, x + 0.3, 0, 9, 3, 0.36, { c: '#8f9483', brisee: 0.5 }); fongs(k, c, 5); }),
];
const camp = (plus) => (k, c) => { c.terrain(k, PF[3], { amp: 0.4 }); plus(k, c); semer(k, 11, 8.5, 18, 24, (d, z, i) => P.sapin(k, c.hw + d, sol(d), z, 1.3 + k.rng() * 0.6, { c: vert[i % 3][0], c2: vert[i % 3][1] }), 1.9); };
const feu = (k, x, z) => { for (let i = 0; i < 7; i++) k.roche(x + Math.sin(i * 0.9) * 0.62, 0, z + Math.cos(i * 0.9) * 0.62, 0.2, { c: '#77756b', c2: '#a09d90', d: 0 }); for (let i = 0; i < 4; i++) k.poutre(x + Math.sin(i * 1.57) * 0.5, 0, z + Math.cos(i * 1.57) * 0.5, x, 0.5, z, 0.08, 5, { c: '#4d3826' }); for (let i = 0; i < 4; i++) k.add(G.cyl(5, 0), x + Math.sin(i * 1.6) * 0.15, 0.2, z + Math.cos(i * 1.6) * 0.15, { sx: 0.2, sy: 0.75 + (i % 2) * 0.35, sz: 0.2, c: '#ff8a30', c2: '#ffe08a', g: 1.1, ag: 0.14 }); k.halo(x, 0.8, z, 4.4, '#ff9a3c', 2); k.halo(x, 0.7, z, 4, '#ff9a3c', 1, 0.05); };
const v3 = [
  camp((k, c) => { for (const [d, z, ry] of [[3.4, 7, 1.3], [6.4, 4, 1.9], [3.6, -1.6, 1.5], [6.6, -6, 1.2]]) P.tente(k, c.hw + d, 0.02, z, 1.25, { ry, c: d > 5 ? '#c9b07a' : '#d6c394' }); feu(k, c.hw + 4, 2.7); P.caisse(k, c.hw + 2.6, 0.05, -5.4, 0.8); P.fut(k, c.hw + 2.7, 0.05, -6.6, 0.7); }),
  camp((k, c) => { P.tourGuet(k, c.hw + 4, 0, 0, 1.35, {}); P.banniere(k, c.hw + 2.4, 0, 6, 3.4, 0.95, '#a8842c', {}); P.chariot(k, c.hw + 4.4, 0, 8, 1.1, { ry: 0.8 }); for (let i = 0; i < 5; i++) (i % 2 ? P.caisse : P.fut)(k, c.hw + 2.6 + (i % 3), 0.05, -6 - i * 0.8, 0.8); }),
  camp((k, c) => { P.maison(k, c.hw + 5, 0, -3, 4, 2.2, 6, { ry: 0, c: '#8a6440', m: M.planche, toit: '#6b5a34', toit2: '#96824c' }); feu(k, c.hw + 3.6, 5.6); for (let i = 0; i < 5; i++) { k.poutre(c.hw + 2.6, 0, 8.6 + i * 0.35, c.hw + 2.4, 1.9, 8.6 + i * 0.35, 0.035, 4, { c: '#8a6440' }); k.cone(c.hw + 2.4, 1.85, 8.6 + i * 0.35, 0.07, 0.3, 4, { c: '#b9c0c6' }); } P.tente(k, c.hw + 6.8, 0, 7.5, 1.3, { ry: 1.8 }); }),
];

// ---- lointain ----
function lointain(k, c) {
  const r = k.rng, v = c.v, au = v === 1;
  k.voile = 0.68; chaine(k, -200, -8, 7, 95, 30, 26, { c: '#6b8794', c2: '#a7bcbf', neige: '#eef3f2', hneige: 0.66 });
  k.voile = 0.52; chaine(k, -178, -8, 7, 85, 24, 14, { c: au ? '#8f7a3e' : '#4b7558', c2: au ? '#c9a95a' : '#86a878', m: M.feuille });
  k.voile = 0.38; chaine(k, -158, -8, 6, 70, 20, 9, { c: au ? '#8a6e2c' : '#33623f', c2: au ? '#cfa045' : '#6c9a58', m: M.feuille });
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 118, z = -112 - r() * 34; k.voile = 0.2 + (-z - 112) / 34 * 0.16; const s = 2.1 + r() * 1.5; if (Math.abs(x) < 7) continue; if (au && i % 3) P.bouleau(k, x, -2.6, z, s * 1.2, { c: auto[i % 4][0], c2: auto[i % 4][1] }); else P.sapin(k, x, -2.6, z, s * 1.25, { c: '#24523c', c2: '#4f8a56', dent: 5 }); }
  k.voile = 0.24;
  if (v === 0) { const s = r() < 0.5 ? 1 : -1; k.roche(s * 11, -4, -136, 10, { c: '#6c7263', c2: '#9ca089', top: '#6f9448', sy: 0.6 }); P.tour(k, s * 11, 1.4, -136, 2.2, 12, { c: '#a3a494', cc: '#bdbeac', toit: '#4c6b45', toit2: '#7d9c5c', ht: 4 }); k.boite(s * 11 - 4, 1, -136, 6, 4, 1, { c: '#a3a494', m: M.moellon }); }
  if (v === 1) { P.maison(k, 0, -2, -138, 12, 6, 8, { c: '#d9c49a', toit: '#8c4a26', toit2: '#c27a40', colombage: true }); P.maison(k, -9, -2, -134, 6, 4, 6, { c: '#e3d2aa', toit: '#8c4a26', toit2: '#c27a40' }); P.tourCarree(k, 8.6, -2, -138, 4, 11, { c: '#d9c49a', toit: '#8c4a26', toit2: '#c27a40' }); }
  if (v === 2) { geant(k, 0, -3, -140, 3.4); for (const s of [-1, 1]) menhir(k, s * 9, -2, -128, 4, '#7fe0c0'); }
  if (v === 3) { for (let i = -9; i <= 9; i++) { k.cyl(i * 1.5, -3, -134, 0.85, 7 + (i & 1) * 0.5, 6, { c: '#7b5a3a', c2: '#9a734a', m: M.ecorce }); k.cone(i * 1.5, 4 + (i & 1) * 0.5, -134, 0.85, 1.4, 6, { c: '#c79a62' }); } for (const s of [-1, 1]) { P.tourGuet(k, s * 15, -3, -133, 3, {}); drap(k, s * 5); } }
}
const drap = (k, x) => P.drapeau(k, x, 3.4, -132.9, 2.4, 4.6, '#a8842c');

const terre = (c, joint, o) => ({ motif: { type: 'terre' }, c, joint, galets: 0.2, pierres: 0.16, ornieres: [2.7, 5.3], grain: 1.5, ...o });
export const foret = {
  mur: { c: '#7b5a3a', cc: '#a5804f', m: M.planche }, rempartToit: '#5d6b3c',
  coin: (k, c) => (c.v === 2 ? menhir(k, 0.4, 0, -0.4, 1.5, '#7fe0c0') : c.v === 3 ? P.tourGuet(k, 0.6, 0, -0.6, 1.2) : P.feuillu(k, 0.8, -0.2, -0.8, 1.9, c.v === 1 ? { c: '#b9791f', c2: '#f0c04a' } : {})),
  vallee: { y0: -0.8, y1: -8, f: 0.55, mel: 0.7, c: '#9fc0a0' },
  fluide: { type: 'brume', y: -6, rive: false, c: ['#7fa593', '#b9d2bd', '#e6f1e2'] },
  lointain, ciel: cielNuages({ n: 5 }),
  brume: { n: 1, d0: 6, d1: 16, y: -0.2, dy: 1, t: 9, ap: 0.36, c: '#dcebe0', a: 0.3 },
  part: { jour: PART.poussiere(40, ['#f4ffc0']), crepuscule: PART.lucioles(44), nuit: PART.lucioles(80), tempete: PART.pluie(260) },
  mobile: P.ailes,
  variantes: [
    { bords: [bordTroncs, bordSouches], flancs: v0, profil: PF[0], sol: terre(['#cdb98f', '#c2ad82', '#d6c49c'], '#8a7a52', { taches: ['#a88f62', 0.5], plaque: [0.56, 0.72, 0.85, 0.24], plaqueC: '#98a86a' }), decals: [{ cel: DEC.racines, c: '#7d6240', a: 0.7, s: 2.6, bord: 1 }, { cel: DEC.touffe, c: '#8db052', a: 0.95, s: 1.2, bord: 1 }, { cel: DEC.cailloux, c: '#c9c0a4', a: 0.9, s: 1.2 }, { cel: DEC.feuilles, c: '#9a9350', a: 0.7, s: 1.6 }] },
    { bords: [bordCloture], flancs: v1, profil: PF[1], part: { jour: PART.feuilles(60, ['#e9b53c', '#d98a2b']), crepuscule: PART.feuilles(60, ['#f0b540', '#d9822b']), tempete: { ...PART.feuilles(130, ['#e0a838', '#c97a2b']), vit: [6, -2.4, 2] } }, sol: terre(['#d6c39b', '#cab68c', '#ddcca6'], '#93804f', { cle: 'or', taches: ['#b89a5f', 0.45], plaque: [0.6, 0.74, 0.7, 0.2], plaqueC: '#c9a552' }), decals: [{ cel: DEC.feuilles, c: '#e0a93a', a: 0.95, s: 2 }, { cel: DEC.feuilles, c: '#c98a34', a: 0.9, s: 1.7 }, { cel: DEC.griffures, c: '#a08758', a: 0.4, s: 2.6 }, { cel: DEC.touffe, c: '#c0a544', a: 0.95, s: 1, bord: 1 }] },
    { bords: [bordRacines], flancs: v2, profil: PF[2], mur: { c: '#8f9483', cc: '#a9ad9a' }, sol: { motif: { type: 'cellules', w: 'w8', n: 8, dist: 0.05 }, c: ['#b7b8a4', '#aaac97', '#c3c4b1', '#b0ae98'], joint: '#6f7f4c', jl: 0.09, erode: 2.4, relief: 1.3, taches: ['#94a06f', 0.5], fissures: 0.4, plaque: [0.52, 0.66, 0.7, 0.16], plaqueC: '#87a052' }, decals: [{ cel: DEC.runes, c: '#8fe8cc', a: 0.6, s: 3, axe: 1, g: 0.5 }, { cel: DEC.racines, c: '#6b543a', a: 0.8, s: 2.8, bord: 1 }, { cel: DEC.touffe, c: '#86aa4e', a: 0.95, s: 1.2, bord: 1 }, { cel: DEC.feuilles, c: '#8d9a52', a: 0.8, s: 1.5 }] },
    { bords: [bordPalissade], flancs: v3, profil: PF[3], sol: terre(['#cfb88e', '#c4ab80', '#d8c49c'], '#8a744e', { cle: 'camp', galets: 0.1, taches: ['#a98d60', 0.6], plaque: [0.62, 0.74, 0.6, 0.12], plaqueC: '#9da35c' }), decals: [{ cel: DEC.griffures, c: '#8f734a', a: 0.55, s: 3 }, { cel: DEC.tache, c: '#8c6f45', a: 0.45, s: 3 }, { cel: DEC.cailloux, c: '#cfc3a2', a: 0.9, s: 1.2 }, { cel: DEC.touffe, c: '#98aa54', a: 0.9, s: 1, bord: 1 }] },
  ],
};
