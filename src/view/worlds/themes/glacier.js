// Monde 4 — Glacier Hurlant : neige éclatante, glace turquoise, ombres bleues.
// Variantes : 0 crête enneigée et sapins, 1 lac gelé aux navires pris, 2 champ de cristaux, 3 village du Nord.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import * as B from '../bords.js';
import { cielNuages, chaine, semer, PART } from './commun.js';

const N1 = '#e3edf6', N2 = '#fbfdff', N3 = '#c6dbee', RC = '#7488a0', RC2 = '#a5b7ca', GL = '#8fd0ea', YL = -0.95;
const PF = [
  [{ d: 0.9, y: -0.1, c: N1, m: M.neige }, { d: 2, y: 0.2, c: N2, m: M.neige }, { d: 4.6, y: -0.3, c: N1, m: M.neige }, { d: 6.4, y: -2.6, c: RC2, m: M.roche }, { d: 9, y: -4, c: N1, m: M.neige }, { d: 15, y: -8, c: N3, m: M.neige }, { d: 28, y: -11, c: N1, m: M.neige }],
  [{ d: 0.9, y: -0.1, c: N2, m: M.neige }, { d: 1.7, y: 0, c: N1, m: M.neige }, { d: 2.4, y: -1.2, c: GL, m: M.neige }],
  [{ d: 0.9, y: -0.1, c: N1, m: M.neige }, { d: 3, y: 0.1, c: N2, m: M.neige }, { d: 4.6, y: 1, c: RC2, m: M.roche }, { d: 7, y: 2, c: N1, m: M.neige }, { d: 12, y: 5, c: RC2, m: M.roche }, { d: 26, y: 7, c: N1, m: M.neige }],
  [{ d: 0.9, y: -0.1, c: N1, m: M.neige }, { d: 3, y: 0.1, c: N2, m: M.neige }, { d: 8, y: 0, c: N1, m: M.neige }, { d: 15, y: 0.8, c: N2, m: M.neige }, { d: 28, y: 2.4, c: N1, m: M.neige }],
];
const RN = { c: RC, c2: RC2, top: N2, seuil: 0.42 }, PIN = { c: '#1f5f6e', c2: '#4e9a94', top: '#ffffff', seuil: 0.62, n: 3 };
const flanc = (amp, plus) => (k, c) => { c.terrain(k, PF[c.v], { amp, libre: true }); if (plus) plus(k, c); };

// ---- flancs ----
const y0 = (d) => d < 4.6 ? 0 : d < 6.4 ? -0.3 - (d - 4.6) * 1.27 : d < 9 ? -2.6 - (d - 6.4) * 0.54 : -4 - (d - 9) * 0.66;
const crete = (n, d0, plus) => flanc(0.5, (k, c) => { if (plus) plus(k, c); semer(k, n, d0, 14, 24, (d, z) => { if (d < 5 || d > 6.6) P.sapin(k, c.hw + d, y0(d) - 0.15, z, 1.15 + k.rng() * 0.5, PIN); }, 1.9); });
const v0 = [
  crete(20, 2.2),
  crete(12, 3.4, (k, c) => { P.pic(k, c.hw + 4, -0.6, -6, 1.5, 4, RN); P.pic(k, c.hw + 5.4, -2, -3.4, 1.3, 4.4, RN); P.pic(k, c.hw + 2.8, 0, 7, 1, 2.4, RN); P.tronc(k, c.hw + 2.4, 0, 1.6, 3.4, 0.34, 0.2, { top: N2, seuil: 0.4 }); }),
  crete(10, 6.8, (k, c) => { P.maison(k, c.hw + 3.6, 0, 1, 3.4, 1.8, 4.6, { c: '#9a6c46', m: M.planche, toit: '#7a5a42', top: N2 }); for (let i = 0; i < 3; i++) P.tronc(k, c.hw + 2.8, i === 2 ? 0.5 : 0, 6 + (i % 2) * 0.68 + (i === 2 ? 0.34 : 0), 2.6, 0.34, 1.57, { top: N2, seuil: 0.5, branche: false }); for (const [d, z] of [[2.6, -6], [3.8, -8.6], [2.5, 10]]) P.sapin(k, c.hw + d, 0, z, 1.4, PIN); }),
];
const bloc = (k, x, z, s) => k.add(G.boite(0.12), x, -1.3, z, { sx: 1.6 * s, sy: (1 + k.rng()) * s, sz: 1.5 * s, ry: k.rng() * 3, rz: (k.rng() - 0.5) * 0.4, rx: (k.rng() - 0.5) * 0.3, c: '#74c0e4', c2: '#d6f3fd', top: N2 });
const v1 = [
  flanc(0.2, (k, c) => { P.voilier(k, c.hw + 5, YL + 0.35, 0, 1.15, { ry: 0.3, voile: '#c3d2e0', voile2: '#eef4f9', c: '#7a5a44', c2: '#a37d5e', fanion: '#d9483a' }); semer(k, 6, 3.4, 11, 22, (d, z) => { if (Math.abs(z) > 4) bloc(k, c.hw + d, z, 0.9 + k.rng() * 0.6); }, 2.4); }),
  flanc(0.2, (k, c) => { for (const [d, z, r, h] of [[5.8, 0, 2.6, 4.6], [4.2, 6, 1.4, 2.8], [8.6, -6, 2.3, 4]]) k.add(G.roche(Math.floor(k.rng() * 6), 1, 0.36), c.hw + d, YL + h * 0.2, z, { sx: r, sy: h * 0.72, sz: r * 1.1, ry: k.rng() * 6, c: '#5cb2de', c2: '#dcf5fe', top: N2, seuil: 0.5, sh: [0.72, 1.06] }); semer(k, 4, 3.2, 5, 22, (d, z) => bloc(k, c.hw + d, z, 0.8), 2.4); }),
  flanc(0.2, (k, c) => { for (const [d, z, s] of [[4.4, 6, 1], [5, -5, 1.15]]) { k.add(G.sphere(10, 5, 0.5), c.hw + d, YL, z, { s: 1.5 * s, c: '#d2e3f1', c2: N2, m: M.moellon, k: 0.8 }); k.push(c.hw + d - 1.3 * s, YL, z, -Math.PI / 2, s); k.add(G.cyl(8, 1), 0, 0.35, 0, { sx: 0.62, sy: 0.9, sz: 0.62, rx: Math.PI / 2, c: '#eaf2f9' }); k.add(G.cyl(8, 1), 0, 0.35, 0.02, { sx: 0.45, sy: 0.92, sz: 0.45, rx: Math.PI / 2, c: '#35506e' }); k.pop(); } k.cyl(c.hw + 3.4, YL + 0.01, 0.4, 0.8, 0.04, 12, { c: '#1f6f98' }); P.barque(k, c.hw + 6.6, YL - 0.1, 1, 1.3, { ry: 0.7 }); semer(k, 3, 7, 12, 22, (d, z) => bloc(k, c.hw + d, z, 0.9), 2.6); }),
];
const BLEU = { c: '#36a9e2', c2: '#c4f4ff', g: 0.2 }, VIOL = { c: '#8a86ea', c2: '#ece6ff', g: 0.18 };
const v2 = [
  flanc(0.6, (k, c) => { P.cristaux(k, c.hw + 3.6, 0.2, 2, 2.4, { n: 7, ...BLEU, halo: '#9fe4ff' }); P.cristaux(k, c.hw + 2.6, 0, -6, 1.5, { n: 5, ...VIOL }); P.cristaux(k, c.hw + 6.4, 1.6, -8, 2.2, { n: 6, ...BLEU }); semer(k, 5, 5.4, 12, 22, (d, z) => P.sapin(k, c.hw + d, 1 + (d - 4.6) * 0.45, z, 1.4, PIN), 2.4); }),
  flanc(0.6, (k, c) => { P.pic(k, c.hw + 5, 0.8, 6.5, 1.6, 3.6, RN); P.pic(k, c.hw + 6, 1.4, -6, 1.8, 4.4, RN); P.cristaux(k, c.hw + 2.8, 0, 0, 1.9, { n: 7, ...VIOL, halo: '#cfc8ff' }); P.cristaux(k, c.hw + 2.5, 0, 9, 1.2, { n: 5, ...BLEU }); P.sapin(k, c.hw + 2.6, 0, -5, 1.4, PIN); P.sapin(k, c.hw + 3.6, 0, -9.6, 1.6, PIN); }),
  flanc(0.6, (k, c) => { for (let i = 0; i < 6; i++) P.cristaux(k, c.hw + 2.6 + (i % 3) * 1.7, i % 3 ? 0.4 : 0, -9.4 + i * 3.7, 1.3 + k.rng() * 0.8, { n: 5, ...(i % 2 ? BLEU : VIOL), halo: i % 3 === 0 ? '#b6dcff' : null }); }),
];
const longue = (k, x, z, ry, l) => { P.maison(k, x, 0, z, 3.6, 1.5, l, { ry, c: '#a0714a', m: M.planche, toit: '#7d5c43', top: N2, ht: 2.2 }); k.push(x, 0, z, ry); for (const s of [-1, 1]) for (const d of [-1, 1]) k.poutre(0, 3.5, s * (l / 2 + 0.2), d * 0.6, 4.4, s * (l / 2 + 0.5), 0.12, 4, { c: '#a8713f', c2: '#d99a58' }); k.pop(); };
const village = (plus) => flanc(0.3, (k, c) => { plus(k, c); semer(k, 9, 7.6, 18, 24, (d, z) => P.sapin(k, c.hw + d, 0, z, 1.6 + k.rng() * 0.4, PIN), 2.4); });
const v3 = [
  village((k, c) => { longue(k, c.hw + 4, 5.4, 0, 7); longue(k, c.hw + 4.4, -5.6, 0.12, 7.4); P.brasero(k, c.hw + 2.4, 0, -0.4, 1.2); }),
  village((k, c) => { P.voilier(k, c.hw + 4.4, 0.7, 5, 0.9, { ry: 0.3, voile: '#d9483a', voile2: '#f6e6ca' }); P.brasero(k, c.hw + 3, 0, -2, 1.5); P.maison(k, c.hw + 4, 0, -7, 3.2, 1.7, 4, { ry: -0.3, c: '#a0714a', m: M.planche, toit: '#7d5c43', top: N2 }); P.caisse(k, c.hw + 2.3, 0, 9.4, 0.9, { c: '#b98a54' }); P.fut(k, c.hw + 3.2, 0, 10, 0.9); }),
  village((k, c) => { longue(k, c.hw + 4.2, -4, 0, 7.4); P.tourGuet(k, c.hw + 3.6, 0, 4.4, 1.15, { top: N2 }); for (let i = 0; i < 5; i++) P.tronc(k, c.hw + 2.6, i > 2 ? 0.56 : 0, 7.6 + (i % 3) * 0.66 + (i > 2 ? 0.33 : 0), 2.2, 0.32, 1.57, { top: N2, seuil: 0.5, branche: false }); }),
];

// ---- lointain ----
function lointain(k, c) {
  const r = k.rng, v = c.v, m = { c: '#5f7899', c2: '#9fb4cc', neige: '#f5f9fd', conc: 1.05 };
  k.voile = 0.6; chaine(k, -200, -10, 7, 96, 26, 46, { ...m, hneige: 0.4 }); k.voile = 0.42; chaine(k, -176, -10, 6, 84, 20, 30, { ...m, hneige: 0.42 });
  k.voile = 0.26; for (const s of [-1, 1]) for (let i = 0; i < 2; i++) P.montagne(k, s * (17 + i * 17 + r() * 5), -10, -148 + r() * 8, 13, 19 + r() * 9, { ...m, hneige: 0.38 });
  k.voile = 0.2; for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 90; if (Math.abs(x) < 8) continue; P.sapin(k, x, -4, -116 - r() * 14, 2.4 + r() * 1.2, { ...PIN, dent: 5 }); }
  k.voile = 0.22;
  if (v === 0) { k.roche(0, -8, -146, 13, { ...RN, sy: 1 }); P.tour(k, -4, 3, -142, 2, 10, { c: '#93a5b8', cc: '#dfeaf4', toit: '#46688f', toit2: '#dfeaf4', ht: 4 }); P.tour(k, 4, 3, -142, 2, 13, { c: '#93a5b8', cc: '#dfeaf4', toit: '#46688f', toit2: '#dfeaf4', ht: 4 }); k.boite(0, 3, -142, 8, 6, 3, { c: '#93a5b8', c2: '#c6d5e4', m: M.moellon }); }
  if (v === 1) for (const [x0, z, s] of [[0, -146, 1], [-21, -138, 0.66], [20, -134, 0.6]]) for (const [dx, dz, w, h] of [[0, 0, 7, 25], [-7, 2, 5, 16], [6.4, 1, 5.4, 19], [2, 5, 4, 10], [-3.6, 5, 3.6, 12], [11, 4, 3.4, 9], [-11.6, 4, 3.6, 8]]) k.add(G.roche(Math.floor(r() * 6), 1, 0.34), x0 + dx * s, -5 + h * 0.3 * s, z + dz * s, { sx: w * s, sy: h * 0.62 * s, sz: w * s, ry: r() * 6, rz: (r() - 0.5) * 0.3, c: '#3f8fc4', c2: '#dcf4fd', top: N2, seuil: 0.55, sh: [0.62, 1.04] });
  if (v === 2) { P.cristaux(k, 0, -5, -142, 15, { n: 9, c: '#2f97d0', c2: '#b8f1ff', g: 0.3 }); k.halo(0, 8, -138, 44, '#7fdcff', 0); }
  if (v === 3) { P.maison(k, 0, -3, -138, 15, 5, 12, { c: '#7d5638', m: M.planche, toit: '#54412f', top: N2, ht: 10, chem: false }); for (const s of [-1, 1]) { P.maison(k, s * 13, -3, -132, 7, 3, 8, { c: '#7d5638', m: M.planche, toit: '#54412f', top: N2, ht: 5, chem: false }); P.tourGuet(k, s * 21, -3, -134, 3, { top: N2 }); } k.halo(0, 0, -130, 16, '#ffb35a', 0); }
}
const neige = [0.6, 0.78, 0.95, 0.42], torche = B.lampe('#ffbd66', 1.8, { c: '#7a5a42', demi: 1 });
export const glacier = {
  vallee: { y0: -2, y1: -11, f: 0.4, mel: 0.6, c: '#b9daf0' },
  fluide: { type: 'brume', y: -9, rive: false, c: ['#a6c8e4', '#d8e9f6', '#f8fbfe'] },
  lointain, ciel: cielNuages({ n: 5, aurore: true, teintes: { jour: '#ffffff', crepuscule: '#ffe0d6', nuit: '#6a8ac4', tempete: '#cbd8e4' } }),
  part: { jour: PART.neige(80, 0.5), crepuscule: PART.neige(80, 0.5), nuit: PART.neige(90, 0.4), tempete: PART.blizzard(220) },
  variantes: [
    { bords: [B.congere({ acc: B.tour(torche, (k, x, z) => { k.cyl(x, 0, z, 0.1, 2, 6, { c: '#8a6248' }); k.add(G.drap(1, 2, 0.3), x - 0.04, 1.9, z + 0.4, { ry: Math.PI / 2, sx: 0.8, sy: 0.7, sz: 1, c: '#f0a93c', ag: 0.1, agb: 1 }); }) })], flancs: v0, sol: { motif: { type: 'dalle', s: 2.8, dec: 2 }, per: [8.4, 11.2], c: ['#ccd6e0', '#c4cfdb', '#d5dee6'], joint: '#a9b8c8', jl: 0.026, plaque: neige, plaqueC: '#eef4fa' }, decals: [{ cel: DEC.voile, c: '#ffffff', a: 0.7, s: 2 }] },
    { bords: [B.congere({ bloc: '#6fc0e6', acc: torche })], flancs: v1, fluide: { type: 'glace', y: YL, rive: false, c: ['#4fa9d4', '#92d6ec', '#f0fafe'], amb: { nuit: ['#6fa8dc', '#aed2f2', '#f0f6ff'] } }, sol: { motif: { type: 'cellules', n: 4, dist: 0.1 }, per: [13, 13], c: ['#c6dfeb', '#bcd8e6', '#d2e7f0'], joint: '#eef9fe', jl: 0.03, relief: 0.4, grain: 0.6, taches: ['#aed0e0', 0.35], plaque: neige, plaqueC: '#f0f6fb' }, decals: [{ cel: DEC.voile, c: '#ffffff', a: 0.7, s: 2 }] },
    { bords: [B.congere({ acc: (k, x, z, i) => P.cristaux(k, x, 0.1, z, 1.05, { n: 5, ...(i % 2 ? BLEU : VIOL), halo: i % 2 ? '#9fe4ff' : null }) })], flancs: v2, sol: { motif: { type: 'hexa', s: 2.8 }, per: [14, 9.7], c: ['#d0d9e6', '#c6d1e0', '#dae2ec'], joint: '#a2b2cc', jl: 0.028, relief: 0.8, plaque: neige, plaqueC: '#f0f5fb' }, decals: [{ cel: DEC.eclats, c: '#c9f0ff', a: 0.9, s: 0.9 }, { cel: DEC.voile, c: '#ffffff', a: 0.7, s: 2 }] },
    { bords: [B.grumes({ c: '#8f6646', c2: '#a87a56', top: '#fbfdff', acc: B.lampe('#ffbd66', 1.8, { c: '#7a5a42' }) })], flancs: v3, fluide: null, vallee: null, sol: { motif: { type: 'planches', n: 7 }, c: ['#d8cbb8', '#cfc0ab', '#e0d5c4'], joint: '#a8957d', jl: 0.03, plaque: neige, plaqueC: '#f2f7fb' }, decals: [{ cel: DEC.voile, c: '#ffffff', a: 0.75, s: 2.2 }] },
  ],
};
