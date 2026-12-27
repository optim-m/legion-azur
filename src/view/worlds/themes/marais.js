// Monde 6 — Marais Toxique : passerelles claires au-dessus d'une eau verte.
// Variantes : 0 ponton et roseaux, 1 digue de pierre et palétuviers, 2 village sur pilotis, 3 ruines empoisonnées.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import * as B from '../bords.js';
import { cielNuages, chaine, semer, PART } from './commun.js';

const YM = -0.75, V1 = '#6f9444', V2 = '#a9c45a', BOU = '#7d7a4c', TOX = '#b4f04a', LAMP = '#ffc56a';
const BO = { c: '#94714a', c2: '#bd9562', m: M.planche }, MORT = { c: '#6b5a48', c2: '#9c8a70' };
const vase = [{ d: 0, y: -2, c: '#5d7046', m: M.uni }, { d: 28, y: -2.4, c: '#5d7046', m: M.uni }];
const berge = [{ d: 0.9, y: -0.1, c: V2, m: M.herbe }, { d: 1.9, y: 0.02, c: '#9dbb55', m: M.herbe }, { d: 3, y: -0.35, c: V1, m: M.herbe }, { d: 4.2, y: -1.4, c: BOU, m: M.uni }, { d: 28, y: -2.2, c: '#5d7046', m: M.uni }];
const PF = [vase, berge, vase, berge];
const nenuphars = (k, c, n, d0, d1) => semer(k, n, d0, d1, 23, (d, z, i) => { const s = 0.42 + k.rng() * 0.45; k.add(G.cyl(9, 1), c.hw + d, YM + 0.02, z, { sx: s, sy: 0.05, sz: s, ry: k.rng() * 6, c: i % 2 ? '#62a03f' : '#7fb84a', c2: '#b4dc66', top: '#a4d45a' }); if (i % 4 === 0) for (let j = 0; j < 5; j++) k.add(G.cyl(4, 0), c.hw + d, YM + 0.08, z, { sx: 0.07, sy: 0.3, sz: 0.04, rx: 0.7, ry: j * 1.256, c: '#f1c7d6', c2: '#fff0f4' }); }, 0.9);

// ---- flancs ----
const eau = (plus) => (k, c) => { c.terrain(k, PF[c.v], { amp: c.v % 2 ? 0.35 : 0, ns: c.v % 2 ? 8 : 4, libre: true }); plus(k, c); };
const saule = (k, x, y, z, s) => { k.poutre(x, y, z, x + 0.3 * s, y + 2.7 * s, z, 0.34 * s, 7, { ...MORT, m: M.ecorce, k2: 0.65 }); for (let i = 0; i < 4; i++) k.add(G.cyl(4, 0), x, y + 0.3 * s, z, { sx: 0.22 * s, sy: 1.5 * s, sz: 0.22 * s, rx: 1.9, ry: i * 1.6, ...MORT, m: M.ecorce }); k.add(G.roche(2, 1, 0.18, true), x + 0.3 * s, y + 3.3 * s, z, { sx: 1.7 * s, sy: 0.95 * s, sz: 1.7 * s, c: '#5f8a3c', c2: '#b2cf5e', m: M.feuille, sh: [0.5, 1.1], ag: 0.05 }); for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283, d = (1.15 + k.rng() * 0.4) * s, l = (1.3 + k.rng() * 1.1) * s; k.add(G.cyl(3, 0), x + 0.3 * s + Math.sin(a) * d, y + 3.2 * s, z + Math.cos(a) * d, { sx: 0.24 * s, sy: -l, sz: 0.09 * s, ry: a, c: '#9cc254', c2: '#6f9a42', ag: 0.16 }); } };
const paletuvier = (k, x, z, s) => { const y = YM + 1.3 * s; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + k.rng() * 0.4; k.poutre(x + Math.sin(a) * 1.15 * s, YM - 0.3, z + Math.cos(a) * 1.15 * s, x + Math.sin(a) * 0.55 * s, YM + 1 * s, z + Math.cos(a) * 0.55 * s, 0.09 * s, 5, { ...MORT, m: M.ecorce }); k.poutre(x + Math.sin(a) * 0.55 * s, YM + 1 * s, z + Math.cos(a) * 0.55 * s, x, y + 0.5 * s, z, 0.12 * s, 5, { ...MORT, m: M.ecorce }); } k.cyl(x, y, z, 0.27 * s, 1.7 * s, 7, { ...MORT, m: M.ecorce, k2: 0.7 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + k.rng(); k.add(G.roche(i, 1, 0.22, true), x + (i ? Math.sin(a) * 0.95 * s : 0), y + (i ? 1.8 : 2.4) * s, z + (i ? Math.cos(a) * 0.95 * s : 0), { sx: 1.1 * s, sy: 0.7 * s, sz: 1.1 * s, c: '#46783c', c2: '#97c452', m: M.feuille, sh: [0.45, 1.1], ag: 0.05 }); } };
const hutte = (k, x, z, s, ry) => { k.push(x, YM, z, ry, s); for (const a of [-1.2, 1.2]) for (const b of [-1.2, 1.2]) k.poutre(a * 1.12, -0.6, b * 1.12, a, 1.5, b, 0.12, 5, { ...MORT, m: M.ecorce }); k.boite(0, 1.45, 0.3, 3.4, 0.16, 4, { ...BO }); k.boite(0, 1.6, 0, 2.3, 1.5, 2.3, { c: '#a37c50', c2: '#c69c68', m: M.planche }); k.add(G.cyl(8, 0.12), 0, 2.95, 0, { sx: 2.15, sy: 1.7, sz: 2.15, c: '#b0924a', c2: '#ecd27c', m: M.herbe, sh: [0.6, 1.1] }); k.boite(0, 1.6, 1.16, 0.7, 1.15, 0.06, { c: '#3a2c1f' }); for (const s2 of [-0.8, 0.8]) k.boite(s2, 2.2, 1.16, 0.4, 0.4, 0.06, { c: LAMP, g: -1.4, sh: [0.4, 0.4] }); k.boule(1.35, 2.5, 1.7, 0.22, { n: 7, c: '#e88f3c', c2: '#ffd98a', g: -1.2 }); k.cyl(1.35, 1.6, 1.7, 0.04, 1, 4, BO); k.halo(1.35, 2.5, 1.7, 3, LAMP, 1, 0.05); k.poutre(0, 0, 2.6, 0, 1.5, 2.1, 0.06, 4, BO); k.pop(); };
const ilot = (k, x, z, s) => k.add(G.roche(3, 1, 0.2, true), x, YM - 0.2, z, { sx: 2 * s, sy: 0.55 * s, sz: 2 * s, c: BOU, c2: V2, top: V2, m: M.herbe });
const v0 = [
  eau((k, c) => { ilot(k, c.hw + 4.2, 3, 1); saule(k, c.hw + 4.2, YM + 0.1, 3, 1.05); nenuphars(k, c, 11, 1.4, 5); P.roseaux(k, c.hw + 2, YM, -7, 1.6, { n: 10 }); P.barque(k, c.hw + 2.6, YM - 0.12, -3, 1.2, { ry: 0.3 }); P.arbreMort(k, c.hw + 8, YM - 0.2, -7, 1.9, MORT); }),
  eau((k, c) => { P.arbreMort(k, c.hw + 4.6, YM - 0.2, -4, 1.7, MORT); P.tronc(k, c.hw + 2.8, YM - 0.15, 5.6, 4, 0.36, 0.5, { c: '#6b5a48', c2: '#9c8468' }); nenuphars(k, c, 15, 1.3, 6); for (const z of [-9, 1.5, 9.5]) P.roseaux(k, c.hw + 1.8 + k.rng(), YM, z, 1.5, { n: 9 }); saule(k, c.hw + 7.5, YM, 5, 1.1); }),
  eau((k, c) => { hutte(k, c.hw + 4.4, 0, 1, -Math.PI / 2); for (let i = 0; i < 3; i++) k.boite(c.hw + 0.95 + i * 0.7, -0.3, 0, 0.6, 0.12, 1.4, { ...BO, ry: (k.rng() - 0.5) * 0.08 }); nenuphars(k, c, 8, 1.4, 6); P.roseaux(k, c.hw + 2, YM, -6, 1.6, { n: 10 }); P.barque(k, c.hw + 2.4, YM - 0.12, 6, 1.2, { ry: -0.4 }); }),
];
const v1 = [
  eau((k, c) => { paletuvier(k, c.hw + 4.8, -5, 1.3); paletuvier(k, c.hw + 6, 4.6, 1.5); nenuphars(k, c, 8, 4, 8); P.fougere(k, c.hw + 1.8, 0, 0, 1.4); P.fougere(k, c.hw + 2, 0, 9, 1.3); }),
  eau((k, c) => { saule(k, c.hw + 2.9, -0.4, 0, 1.15); paletuvier(k, c.hw + 6.4, 8, 1.3); paletuvier(k, c.hw + 6, -7.6, 1.2); nenuphars(k, c, 7, 4, 8); P.fougere(k, c.hw + 1.9, 0, -8, 1.4); }),
  eau((k, c) => { ilot(k, c.hw + 5, 0, 1.4); P.tourCarree(k, c.hw + 5, YM + 0.3, 0, 1.9, 3.2, { c: '#a9ad92', cc: '#cfd2b8', toit: '#4f7f4a', toit2: '#8cb85e', ht: 2.2 }); paletuvier(k, c.hw + 5, -8, 1.2); P.barque(k, c.hw + 4.2, YM - 0.1, 6, 1.2, { ry: 1 }); nenuphars(k, c, 5, 4, 7); }),
];
const v2 = [
  eau((k, c) => { hutte(k, c.hw + 4, 5, 1, -Math.PI / 2); hutte(k, c.hw + 4.6, -5, 1.1, -Math.PI / 2 + 0.25); for (let i = 0; i < 9; i++) k.boite(c.hw + 4.6, 0.75, -2.6 + i * 0.62, 1.1, 0.1, 0.52, BO); P.barque(k, c.hw + 2.2, YM - 0.12, -10, 1.15, { ry: 0.2 }); nenuphars(k, c, 6, 1.4, 3); }),
  eau((k, c) => { k.boite(c.hw + 3.9, -0.35, 0, 5.4, 0.16, 10, { ...BO, jit: 0 }); for (const [a, b] of [[1.5, -4.6], [6.2, -4.6], [1.5, 4.6], [6.2, 4.6]]) k.cyl(c.hw + a, -1.8, b, 0.16, 2.2, 6, { ...MORT, m: M.ecorce }); for (const [d, z, a] of [[3, -2.8, '#e0a83c'], [4.2, 1.6, '#e07a3c']]) P.tente(k, c.hw + d, -0.2, z, 1.3, { ry: 1.57, c: a, c2: '#f7ecc4' }); for (let i = 0; i < 4; i++) P.fut(k, c.hw + 1.9 + (i % 2) * 0.9, -0.2, 3.6 + Math.floor(i / 2) * 0.85, 0.8, { c: '#a8804a' }); hutte(k, c.hw + 8.6, 1, 1.1, -Math.PI / 2); nenuphars(k, c, 6, 1.4, 5); }),
  eau((k, c) => { hutte(k, c.hw + 4.4, -2, 1.2, -Math.PI / 2); saule(k, c.hw + 5.4, YM, 7.6, 1.1); P.barque(k, c.hw + 2.2, YM - 0.1, 5, 1.2, {}); P.barque(k, c.hw + 2.6, YM - 0.1, 9, 1, { ry: 0.5 }); nenuphars(k, c, 6, 1.4, 4); }),
];
const cuveTox = (k, x, z, s) => { k.push(x, YM, z, 0, s); k.cyl(0, 0, 0, 1.3, 1.5, 12, { c: '#8d957c', c2: '#b9c0a2', m: M.metal, k2: 1.1 }); k.cyl(0, 1.42, 0, 1.3, 0.06, 12, { c: TOX, g: 0.9 }); for (let i = 0; i < 5; i++) k.boule(Math.sin(i * 1.4) * 0.8, 1.5, Math.cos(i * 1.4) * 0.8, 0.13 + (i % 3) * 0.06, { n: 6, c: '#dcff8a', g: 0.7 }); k.add(G.drap(2, 3, 0), -1.4, 1.35, 0.2, { ry: -Math.PI / 2, sx: 0.7, sy: 1.4, sz: 1, c: TOX, g: 0.8 }); k.halo(0, 2, 0, 5.4, TOX, 2); k.pop(); };
const FONGE = { c: '#6fae3a', c2: '#dcf77e', g: 0.15 }, OCRE = { c: '#c98a3c', c2: '#f5d684' }, RU = { c: '#a9ad92', cc: '#d0d3ba' };
const v3 = [
  eau((k, c) => { cuveTox(k, c.hw + 5, 1, 1); P.tuyau(k, [[c.hw + 5, 0.3, 2.3], [c.hw + 5, 1.1, 5], [c.hw + 5, 1.1, 12]], 0.26, { c: '#a0a688', c2: '#c4caa8' }); P.champignon(k, c.hw + 2.8, -0.3, -5.6, 2.4, FONGE); P.champignon(k, c.hw + 4.8, -0.8, -8.4, 2.4, OCRE); nenuphars(k, c, 5, 4, 7); }),
  eau((k, c) => { for (const [z, b] of [[-6, 0.4], [-2.4, 0], [1.2, 0.7], [4.8, 0]]) P.colonne(k, c.hw + 3.6, YM - 0.2, z, 3.4, 0.4, { ...RU, brisee: b }); P.statue(k, c.hw + 6, YM, 0, 1.3, { ry: -1.57, c: '#a9ad92', c2: '#d0d3ba', top: '#a9c45a', yeux: TOX }); P.cotes(k, c.hw + 2.8, -0.3, 8.8, 1.2, { ry: 0.4 }); nenuphars(k, c, 7, 4, 7); }),
  eau((k, c) => { for (const [d, z, s] of [[2.6, 6, 2.1], [5, 2.6, 3], [2.8, -4, 1.7], [5, -7.4, 2.7]]) P.champignon(k, c.hw + d, d < 3 ? -0.2 : YM - 0.1, z, s, z > 0 ? FONGE : OCRE); P.cranegeant(k, c.hw + 2.6, -0.1, 0.6, 1.1, { ry: -1.2, c: '#e2dcb8' }); nenuphars(k, c, 6, 4, 7); }),
];
// ---- lointain ----
function lointain(k, c) {
  const r = k.rng, v = c.v; k.voile = 0.74; chaine(k, -200, -8, 6, 92, 28, 14, { c: '#6f8067', c2: '#a3b08a', m: M.feuille });
  for (const [z, n, vo, s0] of [[-168, 18, 0.62, 4.6], [-146, 16, 0.44, 4], [-122, 12, 0.27, 3.2]]) { k.voile = vo; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * 110 - 55 + r() * 5; if (z > -150 && Math.abs(x) < 7) continue; if (i % 3 === 1) saule(k, x, -2.4, z + r() * 8, s0 * 0.72); else P.arbreMort(k, x, -2.4, z + r() * 8, s0 * (0.8 + r() * 0.4), { ...MORT, prof: 1 }); } }
  k.voile = 0.24;
  if (v === 0) { P.arbreMort(k, 0, -3, -140, 8.5, { ...MORT, prof: 3 }); P.arbreMort(k, -15, -3, -134, 5.5, { ...MORT, prof: 3 }); P.arbreMort(k, 14, -3, -132, 5, { ...MORT, prof: 3 }); }
  if (v === 1) { P.tour(k, 0, -4, -138, 2.6, 17, { c: '#7f8370', cc: '#a7aa8e', toit: '#4f5a3c', toit2: '#7c8a52', ht: 7 }); P.tour(k, 4, -4, -136, 1.4, 10, { c: '#7f8370', cc: '#a7aa8e', toit: '#4f5a3c', toit2: '#7c8a52', ht: 4 }); k.halo(0, 9, -134, 10, TOX, 2); }
  if (v === 2) for (let i = 0; i < 6; i++) hutte(k, (i - 2.5) * 8.4, -134 + (i % 2) * 6, 2.3 + (i % 3) * 0.4, (r() - 0.5) * 0.8);
  if (v === 3) { for (let i = 0; i < 4; i++) k.add(G.boite(0.05), 0, -3 + i * 3, -140, { sx: 22 - i * 5, sy: 3.1, sz: 16 - i * 4, c: '#7f836c', c2: '#a7aa8e', top: '#93a95a', m: M.moellon, k: 0.6 }); k.boite(0, 9, -140, 5, 3.6, 4, { c: '#7f836c', c2: '#a7aa8e', m: M.moellon }); k.boite(0, 9, -137.9, 1.7, 2.6, 0.1, { c: TOX, g: 0.9 }); k.halo(0, 10.4, -136, 14, TOX, 2); }
}
const EAU = { type: 'marais', y: YM, rive: false, c: ['#4d7f4e', '#8fbe58', '#e2f7a4'], amb: { nuit: ['#3f7f68', '#7fbf78', '#e4ffb0'], crepuscule: ['#6a7a48', '#b0b45a', '#ffe9ae'], tempete: ['#57806a', '#8fb274', '#e6f4c0'] } };
const planche = (c, joint) => ({ motif: { type: 'planches', n: 7 }, c, joint, jl: 0.03, plaque: [0.76, 0.88, 0.6, 0.3], plaqueC: '#a3b56a' });
const suspendue = B.lampe(LAMP, 1.7, { c: '#6b4a2c' });
const fongus = (k, x, z) => { P.champignon(k, x, 0.3, z, 1.5, FONGE); P.champignon(k, x + 0.5, 0, z + 0.8, 1.1, FONGE); };
export const marais = {
  vallee: { y0: -0.6, y1: -2, f: 0 }, fluide: EAU, lointain, ciel: cielNuages({ n: 5, a: 0.6 }),
  brume: { n: 3, d0: 4, d1: 15, y: 0.1, dy: 1, t: 9, ap: 0.32, c: '#e2f0c4', a: 0.26 },
  part: { jour: PART.poussiere(40, ['#e4f0a0']), crepuscule: PART.lucioles(60, ['#ffe28a', '#c9ff8a']), nuit: PART.lucioles(95, ['#d8ff7a', '#8affc4']), tempete: PART.pluie(260) },
  variantes: [
    { bords: [B.barriere({ c: '#8a6a44', c2: '#b48c58', acc: B.tour(suspendue, (k, x, z) => P.roseaux(k, x + 0.7, YM, z, 1.3, { n: 7 })) })], flancs: v0, sol: planche(['#cdbd92', '#c4b388', '#d6c79f'], '#93805a'), decals: [{ cel: DEC.touffe, c: '#a3bf5a', a: 0.9, s: 0.8 }] },
    { bords: [B.margelle({ c: '#a2a68a', cc: '#c6cbaa' }, { acc: suspendue })], flancs: v1, sol: { motif: { type: 'cellules', n: 8, dist: 0.04 }, per: [12, 12], c: ['#bfc6a6', '#b6be9c', '#c9cfb2'], joint: '#8f9b74', jl: 0.03, relief: 0.8, plaque: [0.68, 0.82, 0.9, 0.34], plaqueC: '#a6c062' }, decals: [{ cel: DEC.racines, c: '#8a7450', a: 0.8, s: 1.8 }, { cel: DEC.touffe, c: '#a3bf5a', a: 0.95, s: 1 }] },
    { bords: [B.palissade({ h: 0.8, c: '#8f8468', c2: '#b8ab88', t: '#dccda0', t2: '#f0e4bc', pied: '#9a8c6c', acc: (k, x, z, i) => { k.cyl(x, 0, z, 0.09, 2.5, 6, BO); k.boule(x - 0.35, 2.1, z, 0.3, { n: 8, c: i % 2 ? '#e8683c' : '#f0a83c', c2: '#ffe09a', g: -1.2 }); k.poutre(x, 2.45, z, x - 0.45, 2.45, z, 0.05, 4, BO); k.halo(x - 0.35, 2.1, z, 2.6, LAMP, 1, 0.03); } })], flancs: v2, sol: planche(['#c3bba0', '#bab296', '#ccc5ac'], '#8b8166') },
    { bords: [B.pierresSeches({ c: '#a5aa8c', cc: '#ccd0b4' }, { acc: fongus })], flancs: v3, fluide: { ...EAU, c: ['#5c8a34', '#a8d444', '#eeffa8'], amb: { nuit: ['#4a8a44', '#a0d850', '#f0ffa0'], crepuscule: ['#7a8a3c', '#bcc850', '#fff0a8'] } }, sol: { motif: { type: 'opus', l0: 1.8, l1: 3, h: [2.4] }, per: [12, 12], c: ['#c9ccb0', '#c0c4a6', '#d2d5bc'], joint: '#99a07c', jl: 0.026, relief: 0.8, biseau: 0.1, fissures: 5, plaque: [0.72, 0.86, 0.8, 0.3], plaqueC: '#b4cc6c' }, decals: [{ cel: DEC.os, c: '#f0ead0', a: 0.9, s: 1 }, { cel: DEC.touffe, c: '#b0cc5c', a: 0.95, s: 1 }] },
  ],
};
