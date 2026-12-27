// Monde 2 — Forêt des Ronces : sentier de terre claire entre les arbres.
// Variantes : 0 sapinière profonde, 1 bois d'automne (bouleaux dorés), 2 forêt ancienne (arbres géants, menhirs, champignons), 3 camp retranché.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import * as B from '../bords.js';
import { cielNuages, chaine, semer, PART } from './commun.js';

const prof = (h1, h2, s) => [{ d: 0.9, y: -0.1, c: h1, m: M.herbe }, { d: 2, y: 0.05, c: h2, m: M.herbe }, { d: 4, y: 0, c: h1, m: M.herbe }, { d: 8, y: -0.4, c: s, m: M.herbe }, { d: 14, y: -1.8, c: h1, m: M.herbe }, { d: 28, y: -6.5, c: s, m: M.herbe }];
const PF = [prof('#5f9440', '#8cb650', '#4c7c3a'), prof('#c39f3f', '#dcb64c', '#a48a38'), prof('#5a9048', '#8dbb58', '#47784a'), prof('#86a04a', '#b0b45c', '#668a40')];
const sol = (d) => d < 4 ? 0 : d < 8 ? (4 - d) * 0.1 : d < 14 ? -0.4 - (d - 8) * 0.23 : -1.8 - (d - 14) * 0.336;
const pre = (k, c, amp = 0.5) => c.terrain(k, PF[c.v], { amp, libre: true });

// ---- flancs ----
const vert = [['#24603f', '#4d9a58'], ['#1f5538', '#418a50'], ['#2f6a44', '#66a85c']];
const sapins = (k, c, n, d0) => semer(k, n, d0, 15, 24, (d, z, i) => P.sapin(k, c.hw + d, sol(d) - 0.1, z, 1.15 + k.rng() * 0.5 + (d > 7 ? 0.35 : 0), { c: vert[i % 3][0], c2: vert[i % 3][1], n: d < 7 ? 3 : 2 }), 1.75);
const bois = (n, d0, plus) => (k, c) => { pre(k, c); if (plus) plus(k, c); sapins(k, c, n, d0); };
const v0 = [
  bois(24, 2.3),
  bois(16, 4.6, (k, c) => { const x = c.hw + 2.9; for (let i = 0; i < 5; i++) P.tronc(k, x + (i % 3) * 0.72 - 0.7 + (i > 2 ? 0.36 : 0), i > 2 ? 0.62 : 0, -5, 4, 0.36, 0, { top: '#8f6c46', branche: false }); for (const [d, z] of [[2.2, 0], [3.3, 1.6], [2.3, 3.6]]) P.souche(k, c.hw + d, 0, z, 0.9, { top: '#8fb04c' }); sapins(k, c, 3, 2.3); }),
  bois(17, 4.4, (k, c) => { for (let i = 0; i < 6; i++) k.roche(c.hw + 2 + k.rng() * 1.6, 0.1, -9 + i * 2.6, 0.6 + k.rng() * 0.6, { c: '#80857a', c2: '#b6b9a4', top: '#93b955', seuil: 0.6 }); for (const [d, z] of [[2, 7.4], [2.7, 8.6], [2.1, 9.8]]) P.champignon(k, c.hw + d, 0, z, 1.2, { c: '#c8432f', c2: '#ef6a45' }); }),
];
const auto = [['#cf8420', '#f8cc4c'], ['#d89422', '#fbdc62'], ['#b9942c', '#e8d254'], ['#c96c22', '#f3a83e']];
const boisDore = (n, d0, plus) => (k, c) => { pre(k, c); semer(k, n, d0, 15, 24, (d, z, i) => { const [a, b] = auto[Math.floor(k.rng() * 4)], y = sol(d) - 0.1; if (i % 6 === 5) P.sapin(k, c.hw + d, y, z, 1.35, { c: '#3f6a40', c2: '#7f9e50', n: 2 }); else if (i % 2) P.feuillu(k, c.hw + d, y, z, 1.15 + k.rng() * 0.3, { c: a, c2: b, n: 3 }); else P.bouleau(k, c.hw + d, y, z, 1.1 + k.rng() * 0.3, { c: a, c2: b }); }, 2.1); if (plus) plus(k, c); };
const v1 = [
  boisDore(14, 2.8),
  boisDore(9, 5.6, (k, c) => { const x = c.hw + 3.2; for (const [a, z] of [[0, -6], [0.5, -3.6], [-0.4, -1.2]]) k.add(G.cyl(12, 1), x + a, 0.75, z - 0.55, { sx: 0.8, sy: 1.2, sz: 0.8, rx: Math.PI / 2, c: '#deb54c', c2: '#f3d678', m: M.herbe }); P.chariot(k, x + 0.2, 0, 5, 1.3, { ry: 0.4, charge: '#ec8f35' }); for (let i = 0; i < 6; i++) k.add(G.roche(2, 1, 0.12, true), c.hw + 2 + (i % 2) * 1.1, 0.24, 7.4 + (i >> 1) * 0.95, { sx: 0.44, sy: 0.36, sz: 0.44, c: '#e2822a', c2: '#fbb04e' }); }),
  boisDore(10, 6, (k, c) => { P.moulin(k, c.hw + 3.8, 0, 1, 1.25, { ry: -Math.PI / 2, toit: '#b5532f', toit2: '#e08048' }); P.tronc(k, c.hw + 2.4, 0, -7, 3.6, 0.36, 0.3, { top: '#c79a4a' }); }),
];
function menhir(k, x, y, z, s, rune) { k.push(x, y, z, k.rng() * 0.8 - 0.4, s, 0, (k.rng() - 0.5) * 0.18); k.add(G.roche(Math.floor(k.rng() * 5), 1, 0.16), 0, 1.3, 0, { sx: 0.62, sy: 1.7, sz: 0.42, c: '#73786f', c2: '#a7ab9c', top: '#89a552', m: M.roche }); if (rune) { for (const [a, b, w, h] of [[-0.02, 1.9, 0.09, 0.5], [0.12, 1.65, 0.3, 0.08], [-0.1, 1.3, 0.09, 0.4], [0.05, 1.12, 0.26, 0.08]]) for (const f of [-1, 1]) k.boite(a, b, f * 0.44, w, h, 0.05, { c: rune, g: 1.1 }); for (const [b, w, h] of [[1.9, 0.09, 0.5], [1.6, 0.3, 0.08], [1.2, 0.09, 0.4]]) k.boite(-0.62, b, 0, 0.05, h, w, { c: rune, g: 1.1 }); k.halo(-0.6, 1.5, 0, 2.4, rune, 1, 0.05); } k.pop(); }
function geant(k, x, y, z, s) { const r = k.rng, q = { c: '#54402e', c2: '#7a6048', m: M.ecorce, k: 0.6 }; k.push(x, y, z, r() * 6, s); k.cyl(0, -0.3, 0, 1.15, 5.4, 11, { ...q, k2: 0.62, sh: [0.6, 1] }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.4; k.poutre(Math.sin(a) * 0.5, 1.5, Math.cos(a) * 0.5, Math.sin(a) * 2.5, -0.35, Math.cos(a) * 2.5, 0.42, 6, { ...q, k2: 0.4, top: '#7c9a48' }); } for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); k.poutre(0, 4.2 + i * 0.3, 0, Math.sin(a) * 2.2, 6 + r(), Math.cos(a) * 2.2, 0.32, 5, { ...q, k2: 0.5 }); k.add(G.roche(i, 1, 0.2, true), Math.sin(a) * 2.3, 6.4 + r() * 0.8, Math.cos(a) * 2.3, { sx: 2, sy: 1.35, sz: 2, c: '#2d5f3a', c2: '#79a84a', m: M.feuille, k: 0.7, sh: [0.45, 1.12], ag: 0.06 }); } k.add(G.roche(5, 1, 0.2, true), 0, 7.6, 0, { sx: 2.3, sy: 1.5, sz: 2.3, c: '#2d5f3a', c2: '#86b551', m: M.feuille, k: 0.7, sh: [0.45, 1.12], ag: 0.06 }); k.pop(); }
const fongs = (k, c, n) => { for (let i = 0; i < n; i++) P.champignon(k, c.hw + 1.9 + k.rng() * 2, 0, (k.rng() - 0.5) * 20, 1.1 + k.rng() * 1.1, i % 2 ? { c: '#2f9f94', c2: '#8ff0d8', g: 0.25 } : { c: '#c65a34', c2: '#f0915a' }); };
const vieux = (plus) => (k, c) => { pre(k, c, 0.6); plus(k, c); semer(k, 8, 8, 17, 24, (d, z) => P.sapin(k, c.hw + d, sol(d), z, 1.8, { c: '#27583f', c2: '#5a9a62', n: 2 }), 2.4); semer(k, 5, 1.7, 5, 24, (d, z) => P.fougere(k, c.hw + d, 0, z, 1.5), 1.8); };
const v2 = [
  vieux((k, c) => { geant(k, c.hw + 4.6, 0, 2, 0.85); fongs(k, c, 5); menhir(k, c.hw + 2.5, 0, -8, 0.95, '#7fe0c0'); }),
  vieux((k, c) => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; menhir(k, c.hw + 4.6 + Math.sin(a) * 2.3, 0, -1 + Math.cos(a) * 3, 0.95, i % 2 ? '#7fe0c0' : null); } k.cyl(c.hw + 4.6, -0.1, -1, 1.3, 0.35, 10, { c: '#a3a894', c2: '#c6cab4', m: M.moellon }); geant(k, c.hw + 6, -0.2, 8, 0.7); fongs(k, c, 3); }),
  vieux((k, c) => { geant(k, c.hw + 5, 0, -5, 0.8); const x = c.hw + 2.8; for (const z of [2.2, 6]) P.colonne(k, x, 0, z, 2.6, 0.36, { c: '#b9bda8', cc: '#d3d6c0' }); k.boite(x, 2.55, 4.1, 0.9, 0.5, 5, { c: '#b9bda8', c2: '#d3d6c0', top: '#93b955', m: M.moellon }); fongs(k, c, 4); }),
];
const feu = (k, x, z) => { for (let i = 0; i < 7; i++) k.roche(x + Math.sin(i * 0.9) * 0.62, 0, z + Math.cos(i * 0.9) * 0.62, 0.2, { c: '#77756b', c2: '#a09d90', d: 0 }); for (let i = 0; i < 4; i++) k.poutre(x + Math.sin(i * 1.57) * 0.5, 0, z + Math.cos(i * 1.57) * 0.5, x, 0.5, z, 0.08, 5, { c: '#4d3826' }); for (let i = 0; i < 4; i++) k.add(G.cyl(5, 0), x + Math.sin(i * 1.6) * 0.15, 0.2, z + Math.cos(i * 1.6) * 0.15, { sx: 0.2, sy: 0.75 + (i % 2) * 0.35, sz: 0.2, c: '#ff8a30', c2: '#ffe08a', g: 1.1, ag: 0.14 }); k.halo(x, 0.8, z, 4.4, '#ff9a3c', 2); k.halo(x, 0.7, z, 4, '#ff9a3c', 1, 0.05); };
const camp = (plus) => (k, c) => { pre(k, c, 0.3); plus(k, c); semer(k, 12, 7.5, 16, 24, (d, z, i) => P.sapin(k, c.hw + d, sol(d), z, 1.45 + k.rng() * 0.4, { c: vert[i % 3][0], c2: vert[i % 3][1], n: 2 }), 2); };
const v3 = [
  camp((k, c) => { for (const [d, z, ry] of [[3, 8, 1.3], [5.6, 4.6, 1.9], [3, -1.8, 1.5], [5.8, -5.4, 1.2]]) P.tente(k, c.hw + d, 0, z, 1.4, { ry, c: d > 4 ? '#d2452f' : '#f0dfb4', c2: d > 4 ? '#ee6a4a' : '#fff4d6' }); feu(k, c.hw + 3.4, 3); P.caisse(k, c.hw + 2.2, 0, -6.4, 0.9); P.fut(k, c.hw + 2.3, 0, -7.6, 0.8); }),
  camp((k, c) => { P.tourGuet(k, c.hw + 3.4, 0, -1, 1.2, { toit: '#a9743f', toit2: '#d09a58' }); P.banniere(k, c.hw + 2.2, 0, 4.4, 3, 0.95, '#d8a02c', {}); P.chariot(k, c.hw + 3.4, 0, 8, 1.25, { ry: 0.8 }); for (let i = 0; i < 5; i++) (i % 2 ? P.caisse : P.fut)(k, c.hw + 2.2 + (i % 3), 0, -7 - (i >> 1) * 1.1, 0.9); }),
  camp((k, c) => { P.maison(k, c.hw + 4, 0, -4, 3.6, 2, 6, { c: '#a87a4c', m: M.planche, toit: '#8c6a3c', toit2: '#b8905a' }); feu(k, c.hw + 3, 3); P.tronc(k, c.hw + 2.1, 0, 1, 2, 0.28, 0.2, { branche: false }); P.tente(k, c.hw + 3.6, 0, 7.6, 1.4, { ry: 1.8, c: '#f0dfb4', c2: '#fff4d6' }); }),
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

const terre = (c, o) => ({ motif: null, c, grain: 1.2, semis: [150, '#cbb588', 0.03, 0.085], plaque: [0.7, 0.8, 0.9, 0.36], plaqueC: '#a4ba62', ...o });
const lanternes = B.lampe('#ffc163', 1.6, { c: '#6b4a2c', demi: 1 });
export const foret = {
  vallee: { y0: -0.8, y1: -8, f: 0.45, mel: 0.7, c: '#b3d4b0' },
  fluide: { type: 'brume', y: -6, rive: false, c: ['#8fb7a0', '#c4dcc6', '#eaf4e6'] },
  lointain, ciel: cielNuages({ n: 5 }),
  part: { jour: PART.poussiere(30, ['#f4ffc0']), crepuscule: PART.lucioles(34), nuit: PART.lucioles(60), tempete: PART.pluie(220) },
  mobile: P.ailes,
  variantes: [
    { bords: [B.palissade({ acc: lanternes })], flancs: v0, sol: terre(['#dec898', '#d6bd8a', '#e6d3a8']), decals: [{ cel: DEC.touffe, c: '#8db052', a: 0.95, s: 1 }, { cel: DEC.cailloux, c: '#d8cfb4', a: 0.9, s: 0.9 }] },
    { bords: [B.barriere({ acc: lanternes })], flancs: v1, part: { jour: PART.feuilles(36, ['#f2bf45', '#e2922f']), crepuscule: PART.feuilles(36, ['#f6bf4a', '#e28a30']), tempete: { ...PART.feuilles(90, ['#e8b040', '#d4852f']), vit: [6, -2.4, 2] } }, sol: terre(['#e2c795', '#dabc86', '#e9d3a6'], { plaqueC: '#dcb552', semis: [130, '#d0b078', 0.03, 0.08] }), decals: [{ cel: DEC.feuilles, c: '#ecae3a', a: 0.95, s: 1.5 }, { cel: DEC.feuilles, c: '#d98a34', a: 0.9, s: 1.3 }] },
    { bords: [B.rocs({ c: '#8a907e', cc: '#c2c6b0', top: '#93b955' }, { acc: (k, x, z, i) => { if (i % 2) menhir(k, x, 0, z, 0.8, '#7fe0c0'); else P.champignon(k, x - 0.2, 0.4, z, 1.5, { c: '#2f9f94', c2: '#8ff0d8', g: 0.25 }); } })], flancs: v2, sol: { motif: { type: 'cellules', n: 8, dist: 0.04 }, per: [12, 12], c: ['#cbccb6', '#c2c4ab', '#d4d5c2'], joint: '#a3a886', jl: 0.03, relief: 0.8, plaque: [0.7, 0.82, 0.9, 0.36], plaqueC: '#a2bd68' }, decals: [{ cel: DEC.racines, c: '#8a7150', a: 0.8, s: 1.8 }, { cel: DEC.touffe, c: '#8bb054', a: 0.95, s: 1 }] },
    { bords: [B.grumes({ acc: B.lampe('#ffb85a', 1.8, { c: '#6b4a2c' }) })], flancs: v3, sol: { motif: { type: 'planches', n: 7 }, c: ['#d8bd8e', '#cfb282', '#e0c89c'], joint: '#a8875a', jl: 0.03, plaque: [0.78, 0.88, 0.7, 0.34], plaqueC: '#b3bd6c' }, decals: [{ cel: DEC.touffe, c: '#a2b45a', a: 0.9, s: 0.9 }] },
  ],
};
