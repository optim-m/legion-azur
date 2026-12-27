// Monde 5 — Volcan Carmin : dalles claires entre des lacs de lave.
// Variantes : 0 chaussée sur le lac de lave, 1 forge géante, 2 champ d'obsidienne et arbres calcinés, 3 temple au bord du cratère.
import { G, MAT as M } from '../kit.js';
import { DEC, SPR } from '../textures.js';
import * as P from '../props.js';
import * as B from '../bords.js';
import { cielNuages, chaine, semer, PART } from './commun.js';

const B1 = '#584d50', B2 = '#8a7c7b', B3 = '#b3a5a0', L1 = '#ff6a1e', L2 = '#ffb347', YL = -2.7;
const LV = { c: '#ff6414', c2: '#ff9a2c', g: 1.1, m: M.lave, sh: [1, 1] };
const RB = { c: B1, c2: B2, top: B3, seuil: 0.55 }, TP = { c: '#8c5f52', cc: '#c39a86' };
const PF = [
  [{ d: 0.8, y: -0.1, c: B2, m: M.roche }, { d: 1.5, y: 0, c: B3, m: M.roche }, { d: 2, y: -1.2, c: B1, m: M.roche }, { d: 2.8, y: -3.2, c: '#4a3836', m: M.roche }],
  [{ d: 0.8, y: -0.1, c: '#a0938e', m: M.pave }, { d: 9, y: 0, c: '#978a86', m: M.pave }, { d: 14, y: -0.2, c: B1, m: M.roche }, { d: 28, y: -2, c: B1, m: M.roche }],
  [{ d: 0.8, y: -0.1, c: '#ab9e98', m: M.uni }, { d: 2.4, y: 0.2, c: '#bbada6', m: M.uni }, { d: 5, y: 0, c: '#a0928d', m: M.uni }, { d: 10, y: 1, c: '#b3a59f', m: M.uni }, { d: 16, y: 0.2, c: '#978a86', m: M.uni }, { d: 28, y: 2.4, c: '#ab9e98', m: M.uni }],
];
PF.push([...PF[0], { d: 6.4, y: -3.4, c: '#4a3836', m: M.roche }, { d: 7.4, y: 0.4, c: B1, m: M.roche }, { d: 9, y: 2.6, c: B2, m: M.roche }, { d: 11, y: 5, c: B1, m: M.roche }, { d: 26, y: 7.6, c: B2, m: M.roche }]);
const flanc = (amp, plus) => (k, c) => { c.terrain(k, PF[c.v], { amp, libre: true }); plus(k, c); };
// roche fendue laissant voir le magma
const braise = (k, x, y, z, s) => { k.roche(x - 0.28 * s, y, z - 0.2 * s, 0.62 * s, RB); k.roche(x + 0.3 * s, y, z + 0.32 * s, 0.55 * s, RB); k.add(G.roche(2, 1, 0.2), x, y - 0.02 * s, z + 0.05 * s, { s: 0.52 * s, c: L1, c2: L2, g: 0.9, sh: [0.8, 1.1] }); };
function eclat(k, x, y, z, s) { for (let i = 0; i < 4; i++) { const a = k.rng() * 6.28, h = (i ? 0.8 + k.rng() * 0.8 : 2) * s; k.push(x, y - 0.1, z, a, 1, i ? 0.25 + k.rng() * 0.4 : 0.1, 0); k.add(G.cyl(5, 0, true), 0, 0, 0, { sx: h * 0.2, sy: h, sz: h * 0.13, c: '#39455e', c2: '#8fa6c8', sh: [0.8, 1.25] }); k.pop(); } }

// ---- flancs ----
const ile = (k, x, z, s, haut = 0.9) => { k.add(G.roche(Math.floor(k.rng() * 6), 1, 0.24), x, YL - 0.1, z, { sx: 2.4 * s, sy: haut * s, sz: 2.2 * s, ry: k.rng() * 6, ...RB, m: M.roche }); k.add(G.cyl(12, 1), x, YL + 0.03, z, { sx: 2.75 * s, sy: 0.03, sz: 2.55 * s, c: L2, g: 0.8 }); };
const v0 = [
  flanc(0.4, (k, c) => { ile(k, c.hw + 5.4, 1, 1.2); P.basaltes(k, c.hw + 5.4, YL + 0.6, 1, 2, { n: 12, h: 1.9, c: B1, c2: B2, top: B3 }); ile(k, c.hw + 4.4, -8, 0.7); braise(k, c.hw + 4.4, YL + 0.7, -8, 1.2); }),
  flanc(0.4, (k, c) => { ile(k, c.hw + 5.8, -3, 1.2, 1.4); k.add(G.cyl(9, 0.34), c.hw + 5.8, YL + 0.6, -3, { sx: 1.9, sy: 2.6, sz: 1.9, ...RB, m: M.roche }); k.cyl(c.hw + 5.8, YL + 3.15, -3, 0.6, 0.1, 9, { c: L2, g: 1.2 }); for (let i = 0; i < 3; i++) k.poutre(c.hw + 5.8 + Math.sin(i * 2.2) * 0.6, YL + 3.1, -3 + Math.cos(i * 2.2) * 0.6, c.hw + 5.8 + Math.sin(i * 2.2) * 1.9, YL + 0.8, -3 + Math.cos(i * 2.2) * 1.9, 0.14, 4, { c: L1, c2: L2, g: 1 }); ile(k, c.hw + 4.6, 6.5, 0.8); P.arbreMort(k, c.hw + 4.6, YL + 0.6, 6.5, 1.1, { c: '#4a3d3c', c2: '#7d6a66', prof: 1 }); }),
  flanc(0.4, (k, c) => { for (const z of [-6, 0, 6]) k.add(G.cyl(6, 0.8, true), c.hw + 4.6, YL - 0.5, z, { sx: 0.9, sy: 3.4, sz: 0.9, c: TP.c, c2: TP.cc, m: M.moellon }); k.boite(c.hw + 4.7, 0.3, -4.6, 1.6, 0.4, 6, { c: TP.c, top: TP.cc, m: M.moellon, ry: 0.12 }); k.boite(c.hw + 4.8, 0.3, 5, 1.6, 0.4, 3, { c: TP.c, top: TP.cc, m: M.moellon, ry: -0.2, rx: 0.12 }); ile(k, c.hw + 8, 1, 1); }),
];
const cuve = (k, x, y, z, s) => { k.push(x, y, z, 0, s); for (const d of [-1.15, 1.15]) { k.boite(0, 0, d, 0.4, 2.2, 0.3, { c: '#6e6a72', m: M.metal }); k.boite(0, 0, d, 1, 0.3, 0.6, { c: '#5a5660' }); } k.cyl(0, 0.8, 0, 0.62, 1.3, 12, { c: '#5e5a62', c2: '#958f94', m: M.metal, k2: 1.45 }); k.cyl(0, 2.05, 0, 0.84, 0.08, 12, { c: L2, g: 1.3 }); k.add(G.tore(0.09, 5, 14), 0, 2.1, 0, { s: 0.92, rx: Math.PI / 2, c: '#aca6a8' }); k.halo(0, 2.4, 0, 3.4, L1, 2); k.pop(); };
const canal = (k, x) => { k.boite(x, -0.1, 0, 1.7, 0.34, 24, { c: '#7a7074', top: '#a59a9a', m: M.moellon, jit: 0 }); k.boite(x, 0.06, 0, 1.1, 0.22, 24, { ...LV, jit: 0, k: 1.4 }); for (let i = 0; i < 4; i++) k.boite(x, 0.22, i * 6 - 9, 2, 0.16, 0.8, { c: '#8a8286', top: '#b9b0b2', m: M.metal }); };
const forge = (plus) => flanc(0.1, (k, c) => { canal(k, c.hw + 2.4); plus(k, c); });
const TT = { toit: '#8d3a30', toit2: '#c4604a' };
const v1 = [
  forge((k, c) => { cuve(k, c.hw + 4.6, 0, 5, 1.15); cuve(k, c.hw + 4.6, 0, -5.6, 1.15); P.maison(k, c.hw + 8.6, 0, 0, 5, 2.6, 11, { c: '#a08c82', m: M.moellon, ...TT, chem: false }); k.mobile(c.hw + 4.8, 1.8, 0, -Math.PI / 2, 1.4, 0.5); }),
  forge((k, c) => { P.cheminee(k, c.hw + 5, 0, -6.4, 5.4, 0.9, { c: '#a0604c', c2: '#c98a70', braise: true }); P.cheminee(k, c.hw + 5, 0, 8.4, 4.6, 0.8, { c: '#a0604c', c2: '#c98a70', braise: true }); P.maison(k, c.hw + 5.8, 0, 1, 3.8, 2, 6, { c: '#a08c82', m: M.moellon, ...TT }); for (let i = 0; i < 6; i++) k.boite(c.hw + 4 + (i % 3) * 0.62, 0.3 * Math.floor(i / 3), -3, 0.5, 0.26, 1.4, { c: '#b0adb4', c2: '#d6d3d8', m: M.metal }); }),
  forge((k, c) => { P.maison(k, c.hw + 5.8, 0, -3, 4, 2.4, 8, { c: '#a08c82', m: M.moellon, ...TT, fen: '#ff9a3c' }); P.reservoir(k, c.hw + 5, 0, 5.4, 1.4, 2, { c: '#8a8286', c2: '#bcb4b6', cer: '#e6a93a' }); P.reservoir(k, c.hw + 5, 0, 9, 1.2, 1.6, { c: '#8a8286', c2: '#bcb4b6', cer: '#e6a93a' }); }),
];
const brule = { c: '#4a3f3e', c2: '#7d6e6a', prof: 1 };
const v2 = [
  flanc(0.6, (k, c) => { semer(k, 6, 2.2, 10, 23, (d, z) => P.arbreMort(k, c.hw + d, 0, z, 1.3 + k.rng() * 0.4, brule), 3); eclat(k, c.hw + 3.6, 0, 3, 2); eclat(k, c.hw + 5.6, 0.2, -5, 2.4); }),
  flanc(0.6, (k, c) => { P.cotes(k, c.hw + 3.6, 0, 3, 1.7, { ry: 0.2, c: '#d3c4ac' }); P.cranegeant(k, c.hw + 3.2, 0.1, 8.4, 1.5, { ry: -0.6, c: '#dccdb4', oeil: '#ff8a30' }); eclat(k, c.hw + 4.6, 0.1, -6, 2.6); P.arbreMort(k, c.hw + 2.6, 0, -2.4, 1.3, brule); k.boite(c.hw + 7.6, 0.2, 0, 1.6, 0.36, 24, { ...LV, jit: 0 }); }),
  flanc(0.6, (k, c) => { for (let i = 0; i < 6; i++) eclat(k, c.hw + 2.6 + (i % 3) * 1.6, 0, -9 + i * 3.6, 1.4 + k.rng() * 1.4); braise(k, c.hw + 2.8, 0.2, 1, 1.7); P.basaltes(k, c.hw + 5.4, 0, 7, 1.9, { n: 11, h: 1.8, c: B1, c2: B2, top: B3 }); }),
];
const chute = (k, x, z, l) => { k.push(x, 0, z); k.add(G.drap(3, 5, 0), 0, 5, 0, { ry: -Math.PI / 2, sx: l, sy: 8, sz: 3, ...LV, ag: 0.05 }); k.halo(-0.6, -1.6, 0, 5, L1, 2); k.pop(); };
const v3 = [
  flanc(0.5, (k, c) => { chute(k, c.hw + 6.8, 0, 2.6); P.basaltes(k, c.hw + 4.6, YL, -7.4, 1.9, { n: 11, h: 2, c: B1, c2: B2, top: B3 }); braise(k, c.hw + 4.4, YL + 0.3, 7, 1.6); }),
  flanc(0.5, (k, c) => { for (const [z, y] of [[-6, 0], [5, 0]]) { ile(k, c.hw + 4.6, z, 0.9); k.add(G.cyl(4, 0.7, true), c.hw + 4.6, YL + 0.4, z, { sx: 1.7, sy: 2.6 + y, sz: 1.7, ry: Math.PI / 4, c: TP.c, c2: TP.cc, m: M.moellon }); P.brasero(k, c.hw + 4.6, YL + 3, z, 1.7); } }),
  flanc(0.5, (k, c) => { // temple dressé au-dessus de la lave
    k.boite(c.hw + 5.2, -3.2, 0, 4.6, 3.2, 11, { c: TP.c, top: TP.cc, m: M.moellon }); for (const z of [-4.4, -1.5, 1.5, 4.4]) P.colonne(k, c.hw + 3.6, 0, z, 2.8, 0.38, { c: TP.c, cc: TP.cc }); k.boite(c.hw + 5.4, 0, 0, 2.6, 2.7, 9, { c: TP.c, m: M.moellon }); k.push(c.hw + 5, 2.8, 0); k.boite(0, 0, 0, 4.4, 0.3, 10.6, { c: TP.cc }); k.add(G.cyl(4, 0.35, true), 0, 0.3, 0, { sx: 2.9, sy: 1.3, sz: 6.8, ry: 0, c: '#8d3a30', c2: '#c4604a', m: M.tuile }); k.pop(); P.brasero(k, c.hw + 3.6, 0, 7, 1.2); }),
];
// ---- lointain ----
function volcanGeant(k, x, z, r, h, coulees) {
  P.montagne(k, x, -10, z, r, h, { n: 16, c: '#4a3d40', c2: '#857473', conc: 0.86, crat: 0.2, m: M.roche });
  k.cyl(x, h - 10.6, z, r * 0.2, 0.5, 12, { c: L2, g: 1.2 }); const q = k.rng, R = (f) => r * Math.pow(1 - f, 0.86) + 0.2 * f * r + 0.75, S = Math.sin, C = Math.cos;
  for (let i = 0; i < coulees; i++) { // coulées continues qui serpentent et s'amincissent
    let a = (i / Math.max(1, coulees - 1) - 0.5) * 2.5 + (q() - 0.5) * 0.2, f0 = 1; const n = 4 + (i % 3), l0 = r * (0.026 + q() * 0.012); for (let j = 0; j < n; j++) { const f1 = f0 - 0.1 - q() * 0.06, a1 = a + (q() - 0.5) * 0.26, l = l0 * (1 - j / (n + 0.6));
      k.poutre(x + S(a) * R(f0), -10 + h * f0, z + C(a) * R(f0), x + S(a1) * R(f1), -10 + h * f1, z + C(a1) * R(f1), l, 6, { ...LV, k: 0.4, k2: 1 - 1 / (n + 0.6 - j) }); k.add(G.sphere(6, 4), x + S(a1) * R(f1), -10 + h * f1, z + C(a1) * R(f1), { s: l * (1 - 1 / (n + 0.6 - j)), ...LV, k: 0.4 }); f0 = f1; a = a1; }
  }
  k.halo(x, h - 7, z + 4, 38, L1, 2);
}
function lointain(k, c) {
  const r = k.rng, v = c.v; k.voile = 0.62; chaine(k, -200, -10, 7, 95, 24, 24, { c: '#5a4a4d', c2: '#96847f' });
  k.voile = 0.3; volcanGeant(k, [0, 14, -12, 0][v], -178, 40, [44, 40, 38, 30][v], 7); if (v !== 3) volcanGeant(k, [-46, -34, 40, 0][v], -186, 24, 24, 4);
  k.voile = 0.3; for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (15 + (i % 3) * 12 + r() * 5); P.pic(k, x, -8, -134 + r() * 10, 5 + r() * 2, 12 + r() * 8, RB); }
  k.voile = 0.2; if (v === 1) { for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 6.6; P.cheminee(k, x, -5, -140, 13 + (i % 3) * 4, 1.5, { c: '#5b4a48', c2: '#8d726c', braise: true }); } k.boite(0, -5, -138, 34, 9, 6, { c: '#5f5250', c2: '#857572', m: M.moellon, k: 0.6 }); k.boite(0, -5, -134.8, 7, 7, 0.3, { ...LV, k: 0.5 }); }
  if (v === 0) { for (const s of [-1, 1]) { P.tour(k, s * 6, -6, -136, 2.4, 17, { c: '#6a5f60', cc: '#978b89', toit: '#8d2f2c', toit2: '#c4553f', ht: 5 }); } k.boite(0, -6, -136, 10, 11, 3, { c: '#6a5f60', c2: '#8d8180', m: M.moellon, k: 0.6 }); k.boite(0, -4, -134.3, 4, 7, 0.2, { ...LV, k: 0.5 }); }
  if (v === 2) for (let i = 0; i < 7; i++) eclat(k, (i - 3) * 7 + r() * 3, -5, -136 + r() * 8, 9 + r() * 6);
  if (v === 3) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { P.montagne(k, s * (22 + i * 17), -10, -150 + i * 14, 17, 26 - i * 3, { c: '#4a3d40', c2: '#7d6d6c', conc: 0.8 }); if (i === 0) chuteLoin(k, s * 15, -138); }
}
const chuteLoin = (k, x, z) => { k.add(G.drap(2, 4, 0), x, 12, z, { sx: 3.4, sy: 20, sz: 4, ...LV, k: 0.4 }); k.halo(x, -3, z + 3, 16, L1, 2); };
const fumees = (c) => { const L = cielNuages({ n: 4, y: 28, teintes: { jour: '#d9b8a4', crepuscule: '#e08a5c', nuit: '#5b4460', tempete: '#6d5852' } })(c), x = [0, 14, -12, 0][c.v], h = [34, 30, 28, 20][c.v]; for (let i = 0; i < 5; i++) L.push({ x: x + i * 3.4, y: h + 8 + i * 9, z: -186, w: 26 + i * 10, h: 26 + i * 6, cel: i % 2 ? SPR.fumee : SPR.brume, c: c.nuit ? '#5c4a58' : '#6d5c5a', a: 0.85 }); L.push({ x, y: h + 5, z: -184, w: 44, h: 36, cel: SPR.halo, mode: 9, c: '#ff7a2a', a: 0.8 }); return L; };
const feu = (k, x, z) => { k.cyl(x, 0.6, z, 0.28, 0.4, 8, { c: '#5a4f54', k2: 1.7 }); for (let j = 0; j < 3; j++) k.add(G.cyl(5, 0), x + Math.sin(j * 2.1) * 0.15, 0.95, z + Math.cos(j * 2.1) * 0.15, { sx: 0.2, sy: 0.6 + j * 0.14, sz: 0.2, c: '#ff8a30', c2: '#ffe08a', g: 1.1, ag: 0.12 }); k.halo(x, 1.2, z, 2.6, L2, 2); k.halo(x, 1.2, z, 2.8, L2, 1, 0.03); };
const SOL = ['#c2bcbc', '#b9b2b3', '#ccc6c5'];
export const volcan = {
  tache: 0.35, vallee: { y0: -0.9, y1: -3.4, f: 0.4, mel: 0.1, c: '#ee7030', lueur: true },
  fluide: { type: 'lave', y: YL, rive: false, c: ['#7a3826', '#ff7a22', '#ffcf55'], voile1: 1.5 }, lointain, ciel: fumees,
  part: { jour: PART.braises(44), crepuscule: PART.braises(60), nuit: PART.braises(70), tempete: PART.cendres(130) },
  mobile: (k) => k.add(G.engrenage(12, 0.3), 0, 0, 0, { c: '#b0825a', c2: '#e6b070', m: M.metal }),
  variantes: [
    { bords: [B.orgues({ c: B1, cc: B2, top: '#a89a96' }, { acc: feu })], flancs: v0, sol: { motif: { type: 'hexa', s: 2.8 }, per: [14, 9.7], c: SOL, joint: '#8f8685', jl: 0.03 }, decals: [{ cel: DEC.cailloux, c: '#b9ada7', a: 0.9, s: 1 }] },
    { bords: [B.acier({ c: '#6e6a72', c2: '#8d8890', top: '#b0aab0', tube: '#c8c2c8', bande: '#e88a3a', acc: feu })], flancs: v1, fluide: null, vallee: null, sol: { motif: { type: 'dalle', s: 2.8 }, per: [8.4, 8.4], c: ['#c3c3c8', '#babac0', '#cdccd0'], joint: '#8c8a90', jl: 0.024 } },
    { bords: [B.rocs({ c: B1, cc: B2, top: '#c2b4ae' }, { acc: (k, x, z, i) => { if (i % 2) braise(k, x, 0.2, z, 1); else eclat(k, x, 0.2, z, 0.9); } })], flancs: v2, fluide: null, vallee: null, sol: { motif: { type: 'cellules', n: 8, dist: 0.05 }, per: [15, 15], c: SOL, joint: '#9a908e', jl: 0.026, relief: 0.8, plaque: [0.7, 0.86, 0.7, 0.34], plaqueC: '#b5a8a2' }, decals: [{ cel: DEC.os, c: '#efe4d0', a: 0.9, s: 0.9 }, { cel: DEC.eclats, c: '#75809a', a: 0.9, s: 0.8 }] },
    { bords: [B.parapet(TP, { acc: feu })], flancs: v3, sol: { motif: { type: 'dalle', s: 14 / 3, sz: 3.5, dec: 2 }, per: [14, 14], c: ['#d8c5b4', '#cfbba9', '#dfcebf'], joint: '#a98f7e', jl: 0.026, bande: 0.75, bandeC: '#c4a08c', filetC: '#9c7f70' } },
  ],
};
