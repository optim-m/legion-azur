// Monde 3 — Canyon Brûlé : sable et grès au grand soleil.
// Variantes : 0 crête au-dessus de la rivière, 1 gorge encaissée, 2 oasis et ruines du désert, 3 fort minier.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import * as B from '../bords.js';
import { cielNuages, semer, PART } from './commun.js';

const O1 = '#c9743f', O2 = '#e39a5c', O3 = '#f4c586', SAB = '#edcf92', SAB2 = '#e2bd78', SAB3 = '#f5dca6';
const PF = [
  [{ d: 0.9, y: -0.1, c: SAB, m: M.roche }, { d: 1.8, y: -0.5, c: O3, m: M.roche }, { d: 2.4, y: -3.2, c: O1, m: M.roche }, { d: 4, y: -3.8, c: O3, m: M.roche }, { d: 5, y: -7.6, c: O1, m: M.roche }, { d: 7.4, y: -9.6, c: O2, m: M.roche }, { d: 10, y: -13, c: O1, m: M.roche }],
  [{ d: 0.9, y: -0.1, c: SAB, m: M.uni }, { d: 1.7, y: 0.2, c: SAB, m: M.uni }, { d: 2.1, y: 1.9, c: O2, m: M.roche }, { d: 3.4, y: 2.2, c: O3, m: M.roche }, { d: 3.9, y: 4, c: O1, m: M.roche }, { d: 6.4, y: 4.4, c: O3, m: M.roche }, { d: 7, y: 6.2, c: O2, m: M.roche }, { d: 13, y: 6.8, c: O3, m: M.roche }, { d: 26, y: 7.2, c: O2, m: M.roche }],
  [{ d: 0.8, y: -0.1, c: SAB, m: M.uni }, { d: 2.4, y: 0.25, c: SAB3, m: M.uni }, { d: 5, y: -0.1, c: SAB2, m: M.uni }, { d: 8, y: 0.7, c: SAB3, m: M.uni }, { d: 13, y: -0.4, c: SAB2, m: M.uni }, { d: 19, y: 1.6, c: SAB3, m: M.uni }, { d: 28, y: -1, c: SAB2, m: M.uni }],
  [{ d: 0.8, y: -0.1, c: SAB2, m: M.uni }, { d: 3, y: 0, c: SAB, m: M.uni }, { d: 7.5, y: 0.1, c: SAB2, m: M.uni }, { d: 9, y: 1.6, c: O2, m: M.roche }, { d: 11, y: 3.6, c: O1, m: M.roche }, { d: 15, y: 4, c: O3, m: M.roche }, { d: 17, y: 6.5, c: O2, m: M.roche }, { d: 28, y: 7, c: O3, m: M.roche }],
];
const R0 = { c: O1, c2: O2, top: O3, seuil: 0.5 };

// ---- flancs ----
const flanc = (amp, plus) => (k, c) => { c.terrain(k, PF[c.v], { amp, libre: true }); plus(k, c); };
const v0 = [
  flanc(0.7, (k, c) => { P.mesa(k, c.hw + 7.6, -13, 3, 3, 11.4, { et: [[1.2, 0, 0.4], [0.92, 0.4, 0.3], [0.8, 0.7, 0.3]] }); P.cactus(k, c.hw + 7.2, -1.7, 3.4, 1.5); P.pic(k, c.hw + 4.8, -7, -7, 1.3, 6.4, R0); P.cactus(k, c.hw + 3.2, -3.6, -2.4, 1.4); }),
  flanc(0.7, (k, c) => { for (const [d, z, r, h] of [[5.8, 6, 1.6, 10.6], [8, -1.5, 2.3, 12], [5.4, -8.6, 1.5, 8.6]]) P.mesa(k, c.hw + d, -12, z, r, h, { et: [[1.25, 0, 0.5], [0.9, 0.5, 0.36], [1.12, 0.86, 0.14]], n: 9 }); }),
  flanc(0.7, (k, c) => { // pont de corde vers une butte voisine
    P.mesa(k, c.hw + 9.4, -13, 0, 3.4, 12.8, { et: [[1.1, 0, 0.45], [0.94, 0.45, 0.35], [0.86, 0.8, 0.2]] }); for (let i = 0; i < 12; i++) { const f = i / 11, y = -Math.sin(f * Math.PI) * 0.8 - 0.1; k.boite(c.hw + 1.6 + f * 4.8, y, 0, 0.36, 0.09, 1.5, { c: '#c2925a', m: M.planche }); if (i < 11) for (const s of [-0.75, 0.75]) { const g = (i + 1) / 11; k.poutre(c.hw + 1.6 + f * 4.8, y + 0.75, s, c.hw + 1.6 + g * 4.8, -Math.sin(g * Math.PI) * 0.8 + 0.65, s, 0.05, 3, { c: '#e0bd80' }); } } P.tente(k, c.hw + 8.6, -0.3, 0.8, 1.3, { ry: 1.2, c: '#d9483a', c2: '#f3dfb0' }); P.cactus(k, c.hw + 8.4, -0.3, -2, 1.1); }),
];
const v1 = [
  flanc(0.45, (k, c) => { for (const [d, y, z, s] of [[2.8, 2, 5, 1.3], [5.2, 4.2, -6, 1.6], [4.8, 4.2, 9, 1.2]]) P.cactus(k, c.hw + d, y, z, s); semer(k, 6, 2.6, 6, 23, (d, z) => k.roche(c.hw + d, d < 3.6 ? 2.1 : 4.3, z, 0.5 + k.rng() * 0.5, R0), 2.4); }),
  flanc(0.45, (k, c) => { P.cotes(k, c.hw + 5, 4.2, -5, 1.5, { ry: 0.3 }); P.cranegeant(k, c.hw + 5, 4.3, -8.6, 1.2, { ry: -0.6 }); P.pic(k, c.hw + 4.8, 4, 4, 1.3, 4, R0); P.pic(k, c.hw + 5.8, 4, 7, 1, 3, R0); P.cactus(k, c.hw + 2.8, 2, 0, 1.1); }),
  flanc(0.45, (k, c) => { for (let i = 0; i < 4; i++) { const z = -8 + i * 5; k.add(G.boite(0.06), c.hw + 3.6, 2, z, { sx: 2.4, sy: 1.8 + (i % 2) * 0.5, sz: 3, c: '#edc08a', top: '#fbe2b4' }); k.boite(c.hw + 2.38, 2.1, z, 0.08, 1, 0.7, { c: '#7a4a2c' }); for (const u of [-0.9, 0, 0.9]) k.poutre(c.hw + 2, 3.5, z + u, c.hw + 2.6, 3.5, z + u, 0.08, 4, { c: '#8a5f38' }); k.boite(c.hw + 3.7, 3.8 + (i % 2) * 0.5, z, 1.4, 0.12, 1.8, { c: ['#d9483a', '#f0b94a', '#3f8f8a', '#e0824a'][i] }); } }),
];
const palmier = (k, x, y, z, s) => { let px = x, py = y; for (let i = 0; i < 4; i++) { const nx = px + 0.16 * s * (i + 1) * 0.6, ny = py + 0.85 * s; k.poutre(px, py, z, nx, ny, z, (0.17 - i * 0.022) * s, 6, { c: '#8a6a44', c2: '#a98a5c', m: M.ecorce }); px = nx; py = ny; } for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; for (const [r0, y0, l, inc] of [[0.5, 0.12, 0.55, -0.15], [1.25, -0.16, 0.5, 0.75]]) k.add(G.roche(i % 3, 0, 0.05, true), px + Math.sin(a) * r0 * s, py + y0 * s, z + Math.cos(a) * r0 * s, { sx: 0.16 * s, sy: 0.04 * s, sz: l * s, rx: inc, ry: a, c: '#4c9040', c2: '#9fd05c', m: M.feuille, k: 2, ag: 0.07 * s }); } };
const obelisque = (k, x, y, z, s) => { k.push(x, y, z, 0.2, s, 0, 0.04); k.boite(0, -0.2, 0, 1.5, 0.6, 1.5, { c: '#d9bd88', m: M.moellon }); k.add(G.cyl(4, 0.66, true), 0, 0.4, 0, { sx: 0.68, sy: 4.4, sz: 0.68, ry: Math.PI / 4, c: '#e2c896', c2: '#f3dfb4', m: M.moellon, k: 0.8 }); k.add(G.cyl(4, 0, true), 0, 4.8, 0, { sx: 0.46, sy: 0.6, sz: 0.46, ry: Math.PI / 4, c: '#e8b84a', c2: '#ffe08a' }); k.pop(); };
const v2 = [
  flanc(0.6, (k, c) => { k.add(G.sphere(12, 3, 0.5), c.hw + 4.6, 0.02, 3, { sx: 2.6, sy: 0.1, sz: 4.4, c: '#35b3c4', c2: '#5fd2d6', sh: [0.95, 1.05] }); for (const [d, z, s] of [[2.6, 7.4, 1.3], [6.6, 6, 1.5], [2.5, -0.8, 1.2], [6.8, -0.6, 1.4]]) palmier(k, c.hw + d, 0.1, z, s); for (let i = 0; i < 5; i++) P.touffe(k, c.hw + 2.6 + (i % 2) * 4, 0.1, i * 1.8 - 0.6, 1.6, { c: '#5f9a42', c2: '#b8dc6a' }); P.tente(k, c.hw + 3.6, 0.1, -7, 1.6, { ry: 1.4, c: '#d9483a', c2: '#f8e6bc' }); }),
  flanc(0.6, (k, c) => { for (let i = 0; i < 4; i++) P.colonne(k, c.hw + 2.8, -0.1, -8 + i * 3, 3, 0.4, { c: '#efd6a2', cc: '#fbeac2', brisee: i === 2 ? 0.45 : 0 }); k.boite(c.hw + 2.8, 2.8, -6.5, 1.1, 0.5, 4.6, { c: '#efd6a2', c2: '#fbeac2', m: M.moellon }); obelisque(k, c.hw + 4.4, 0, 5, 0.9); palmier(k, c.hw + 2.7, 0.1, 9, 1.25); semer(k, 4, 4.4, 9, 20, (d, z) => k.roche(c.hw + d, 0.1, z, 0.6, R0), 3); }),
  flanc(0.6, (k, c) => { k.add(G.cyl(4, 0, true), c.hw + 6.2, 0, 0, { sx: 5.6, sy: 4.4, sz: 5.6, ry: Math.PI / 4, c: '#e2bd7e', c2: '#fae6b8', m: M.moellon, k: 0.6 }); for (const s of [-7.6, 7.8]) palmier(k, c.hw + 2.8, 0.1, s, 1.25); P.cactus(k, c.hw + 2.4, 0.1, 10.2, 1.1); P.statue(k, c.hw + 2.6, 0, -4.6, 0.7, { ry: -Math.PI / 2, c: '#e0c38e', c2: '#fae6be' }); }),
];
const rails = (k, x, len) => { for (const u of [-0.42, 0.42]) k.boite(x + u, 0.14, 0, 0.08, 0.1, len, { c: '#8d9299', jit: 0 }); for (let i = 0; i < len / 0.9; i++) k.boite(x, 0.06, (i + 0.5) * 0.9 - len / 2, 1.3, 0.1, 0.3, { c: '#7a5a3a' }); };
const wagonnet = (k, x, z, col) => { k.push(x, 0.15, z); k.add(G.cyl(4, 1.35, true), 0, 0.25, 0, { sx: 0.6, sy: 0.7, sz: 0.85, ry: Math.PI / 4, c: '#6a7078', c2: '#8d949c', m: M.metal }); for (let i = 0; i < 5; i++) k.roche((k.rng() - 0.5) * 0.6, 0.98, (k.rng() - 0.5) * 0.8, 0.28, { c: col, c2: '#ffe9b0', d: 0, m: M.uni }); for (const a of [-0.42, 0.42]) for (const b of [-0.45, 0.45]) k.add(G.cyl(8, 1), a, 0.18, b, { sx: 0.18, sy: 0.08, sz: 0.18, rz: Math.PI / 2, c: '#3c4046' }); k.pop(); };
const mine = (plus) => flanc(0.4, (k, c) => { rails(k, c.hw + 2.3, 24); plus(k, c); });
const v3 = [
  mine((k, c) => { wagonnet(k, c.hw + 2.3, 5, '#f0c040'); wagonnet(k, c.hw + 2.3, 2.9, '#f0c040'); P.maison(k, c.hw + 5.4, 0, 5, 3.4, 2, 5, { c: '#b98a54', m: M.planche, toit: '#a8623a', toit2: '#d58a54' }); P.maison(k, c.hw + 5.6, 0, -5.6, 3.6, 2.2, 5.4, { c: '#c69a62', m: M.planche, toit: '#8d7a62', toit2: '#b8a388' }); for (let i = 0; i < 4; i++) P.caisse(k, c.hw + 3.8 + (i % 2), i > 1 ? 0.8 : 0, -0.6 + (i % 2) * 0.3, 0.9); }),
  mine((k, c) => { P.moulin(k, c.hw + 5, 0, -5, 1.1, { ry: -Math.PI / 2, c: '#e0b880', toit: '#a8623a', toit2: '#d58a54' }); k.push(c.hw + 5, 0, 5); for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) k.poutre(a * 1.2, 0, b * 1.2, a, 2.2, b, 0.12, 5, { c: '#8a6038' }); k.cyl(0, 2.2, 0, 1.15, 1.5, 12, { c: '#b98a54', c2: '#d9ad74', m: M.planche }); k.cone(0, 3.7, 0, 1.3, 0.8, 12, { c: '#a8623a', c2: '#d58a54' }); k.pop(); P.cactus(k, c.hw + 4, 0, 0, 1.3); }),
  mine((k, c) => { P.tourGuet(k, c.hw + 5, 0, 3, 1.2, { toit: '#a8623a', toit2: '#d58a54' }); wagonnet(k, c.hw + 2.3, -6, '#e08a4a'); for (let i = 0; i < 5; i++) k.roche(c.hw + 4.6 + k.rng() * 2.4, 0.2, -8 + k.rng() * 4, 0.6 + k.rng() * 0.6, { c: '#d98a50', c2: '#f3bd84' }); P.chariot(k, c.hw + 4.2, 0, -2, 1.2, { ry: 1.2, charge: '#f0c040' }); P.fut(k, c.hw + 3.8, 0, 8.4, 0.9); P.fut(k, c.hw + 4.8, 0, 9, 0.9); }),
];

// ---- lointain ----
function lointain(k, c) {
  const r = k.rng, v = c.v, cs = ['#a8674a', '#bb7a55', '#cb9068'], cs2 = ['#bd7d57', '#cc9268', '#dfae82'];
  k.voile = 0.66; for (let i = 0; i < 8; i++) P.mesa(k, -88 + i * 25 + r() * 8, -9, -196 - r() * 10, 10 + r() * 8, 20 + r() * 12, { cs, cs2, n: 10 });
  k.voile = 0.46; for (let i = 0; i < 7; i++) { const x = -66 + i * 22 + r() * 8; P.mesa(k, x, -9, -168 - r() * 8, 6 + r() * 6, 13 + r() * 9, { cs, cs2 }); }
  k.voile = 0.26; for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (14 + (i % 3) * 13 + r() * 5); P.mesa(k, x, -10, -132 - r() * 12, 4 + r() * 4, 13 + r() * 8, { et: [[1.2, 0, 0.45], [0.86, 0.45, 0.35], [1, 0.8, 0.2]] }); }
  k.voile = 0.22;
  if (v === 0) { // arche naturelle au bout de la piste
    for (const s of [-1, 1]) P.mesa(k, s * 9.5, -10, -138, 4.4, 22, { et: [[1.2, 0, 0.5], [0.9, 0.5, 0.5]] }); k.add(G.tore(0.24, 7, 12, 0.5), 0, 9.5, -138, { sx: 9.4, sy: 7.5, sz: 9, c: O1, c2: O2, top: O3, m: M.roche, k: 0.5 }); }
  if (v === 1) { for (const s of [-1, 1]) { k.boite(s * 11, -4, -136, 14, 15, 8, { c: O1, c2: O2, m: M.roche, k: 0.5 }); P.tour(k, s * 5, -4, -133, 2.2, 14, { c: '#d9a774', cc: '#edc391' }); } k.boite(0, -4, -136, 8, 9, 3, { c: '#d9a774', c2: '#edc391', m: M.moellon, k: 0.6 }); k.boite(0, -4, -134.4, 3.6, 6.4, 0.3, { c: '#5a3423', m: M.planche }); }
  if (v === 2) { for (const [x, z, s] of [[-7, -142, 17], [13, -150, 14], [-24, -152, 11]]) k.add(G.cyl(4, 0, true), x, -5, z, { sx: s, sy: s * 1.02, sz: s, ry: Math.PI / 4 + 0.1, c: '#d8b57c', c2: '#f3dcab', m: M.moellon, k: 0.35 }); for (const s of [-1, 1]) { obelisque(k, s * 7, -4, -122, 2.4); palmier(k, s * 15, -3, -118, 3); } }
  if (v === 3) { for (let i = -7; i <= 7; i++) k.boite(i * 1.9, -3, -135, 1.8, 8 + (i & 1), 0.9, { c: '#8a6038', c2: '#b0834f', m: M.planche }); for (const s of [-1, 1]) P.tourGuet(k, s * 15, -3, -133, 3.2, {}); P.moulin(k, 22, -4, -140, 3.4, {}); k.voile = 0.22; }
}
const sable = (c, o) => ({ motif: null, c, grain: 1.5, rides: 0.35, semis: [230, '#c79a5c', 0.02, 0.06], ecart: 0, ...o });
const torche = B.lampe('#ffc163', 1.7, { c: '#7a4f2c', demi: 1 });
export const canyon = {
  vallee: { y0: -2, y1: -13, f: 0.35, mel: 0.6, c: '#f0b98a' },
  lointain, ciel: cielNuages({ n: 4, y: 26, teintes: { jour: '#fff6e8', crepuscule: '#ffd2a8', nuit: '#7c82bc', tempete: '#dcbc92' } }),
  part: { jour: PART.poussiere(34, ['#fff0cc']), crepuscule: PART.poussiere(34, ['#ffd9a0']), nuit: PART.lucioles(24, ['#ffd98a']), tempete: PART.sable(190) },
  mobile: (k) => P.ailes(k, { c: '#f5e2b8' }), fluide: null,
  variantes: [
    { bords: [B.rocs({ c: '#cf8a54', cc: '#f3c890', top: '#fbdcaa' }, { acc: torche })], flancs: v0, fluide: { type: 'eau', y: -12, rive: false, c: ['#2fa0a8', '#5fd0c4', '#f0fbea'], amb: { nuit: ['#3a72ac', '#66a0d0', '#d0e6ff'], crepuscule: ['#4f98a4', '#d4b08e', '#ffeccf'], tempete: ['#86988c', '#bab28c', '#f0e4c0'] } }, sol: { motif: { type: 'cellules', n: 4, dist: 0.07 }, per: [11, 11], c: ['#e8d0a4', '#e1c696', '#eed9b2'], joint: '#c6a473', jl: 0.03, relief: 0.8, biseau: 0.14, plaque: [0.72, 0.86, 0.7, 0.34], plaqueC: '#f0d29a' }, decals: [{ cel: DEC.cailloux, c: '#e8c288', a: 0.95, s: 1.1 }] },
    { bords: [B.rocs({ c: '#c97a48', cc: '#eab578', top: '#f6cf98' }, { h: 0.6, acc: torche })], flancs: v1, sol: sable(['#e6cb99', '#dfc18c', '#ebd4a8']), decals: [{ cel: DEC.cailloux, c: '#e0ae74', a: 0.95, s: 1.2 }, { cel: DEC.voile, c: '#f8e2b2', a: 0.6, s: 2.2 }] },
    { bords: [B.pierresSeches({ c: '#d9b478', cc: '#fae3b4' }, { haut: 0.4, acc: (k, x, z, i) => P.colonne(k, x, 0, z, 2.4, 0.34, { c: '#efd6a2', cc: '#fbeac2', brisee: i % 2 ? 0.35 : 0 }) })], flancs: v2, sol: { motif: { type: 'dalle', s: 2.8, sz: 2.8, dec: 2 }, per: [8.4, 11.2], c: ['#ebdab4', '#e4d0a6', '#f0e2c2'], joint: '#c9ac7a', jl: 0.026, relief: 0.8, plaque: [0.66, 0.84, 0.85, 0.4], plaqueC: '#f1d49c' }, decals: [{ cel: DEC.voile, c: '#fbe8bc', a: 0.6, s: 2.2 }] },
    { bords: [B.barriere({ c: '#a06a3a', c2: '#cf9a5c', pied: '#b07c48', pied2: '#d3a06a', top: '#e8bd84', acc: torche })], flancs: v3, sol: { motif: { type: 'planches', n: 7 }, c: ['#dcbc8c', '#d3b07e', '#e5c99c'], joint: '#ac8558', jl: 0.03, plaque: [0.72, 0.86, 0.85, 0.36], plaqueC: '#eccc92' }, decals: [{ cel: DEC.cailloux, c: '#e0b880', a: 0.95, s: 1 }] },
  ],
};
