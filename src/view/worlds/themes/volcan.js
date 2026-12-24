// Monde 5 — Volcan Carmin.
// Variantes : 0 chaussée sur le lac de lave, 1 forge géante, 2 champ d'obsidienne et arbres calcinés, 3 cratère aux chutes de lave.
import { G, MAT as M } from '../kit.js';
import { DEC, SPR } from '../textures.js';
import * as P from '../props.js';
import { cielNuages, chaine, semer, PART } from './commun.js';

const B1 = '#4b4447', B2 = '#756b6c', B3 = '#978c8a', L1 = '#ff6a1e', L2 = '#ffb347';
const LV = { c: '#ff6414', c2: '#ff9a2c', g: 1.1, m: M.lave, sh: [1, 1] };
const RB = { c: B1, c2: B2, top: B3, seuil: 0.55 };
const PF = [
  [{ d: 0, y: -0.02, c: B2, m: M.roche }, { d: 1.1, y: 0.1, c: B2, m: M.roche }, { d: 1.9, y: -1.2, c: B1, m: M.roche }, { d: 2.8, y: -3.2, c: '#3a2c2c', m: M.roche }],
  [{ d: 0, y: -0.02, c: '#7d7472', m: M.pave }, { d: 9, y: 0, c: '#746a69', m: M.pave }, { d: 14, y: -0.2, c: B1, m: M.roche }, { d: 28, y: -2, c: B1, m: M.roche }],
  [{ d: 0, y: -0.02, c: '#8a807e', m: M.uni }, { d: 1.6, y: 0.4, c: '#968b88', m: M.uni }, { d: 5, y: 0, c: '#7c7271', m: M.uni }, { d: 10, y: 1, c: '#8f8482', m: M.uni }, { d: 16, y: 0.2, c: '#756b6a', m: M.uni }, { d: 28, y: 2.4, c: '#8a807e', m: M.uni }],
  [{ d: 0, y: -0.02, c: B2, m: M.roche }, { d: 1.1, y: 0.1, c: B2, m: M.roche }, { d: 1.8, y: -1.4, c: B1, m: M.roche }, { d: 2.6, y: -3.2, c: '#3a2c2c', m: M.roche }, { d: 5.4, y: -3.4, c: '#3a2c2c', m: M.roche }, { d: 6.6, y: 1, c: B1, m: M.roche }, { d: 8.6, y: 3.4, c: B2, m: M.roche }, { d: 11, y: 6, c: B1, m: M.roche }, { d: 26, y: 8.6, c: B2, m: M.roche }],
];
const YL = -2.7;
// roche fendue laissant voir le magma
const braise = (k, x, y, z, s) => { k.roche(x - 0.28 * s, y, z - 0.2 * s, 0.62 * s, RB); k.roche(x + 0.3 * s, y, z + 0.32 * s, 0.55 * s, RB); k.add(G.roche(2, 1, 0.2), x, y - 0.02 * s, z + 0.05 * s, { s: 0.52 * s, c: L1, c2: L2, g: 0.9, sh: [0.8, 1.1] }); };
const chaine2 = (k, x, z0, z1, y) => { for (let j = 0; j < 7; j++) { const f = (j + 0.5) / 7; k.add(G.tore(0.3, 3, 6), x, y - Math.sin(f * Math.PI) * 0.36, z0 + (z1 - z0) * f, { s: 0.13, sx: 0.7, ry: j % 2 ? 1.57 : 0, c: '#5a5557' }); } };

// ---- bords ----
function bordLave(k, c, len) { const n = Math.round(len / 1.6); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; if (i % 5 === 2) braise(k, c.hw + 0.6, 0.1, z, 0.95); else k.roche(c.hw + 0.5 + k.rng() * 0.3, 0.06, z, 0.4 + k.rng() * 0.42, RB); } const m = Math.round(len / 6); for (let i = 0; i < m; i++) { const z = (i + 0.5) * len / m - len / 2; P.basaltes(k, c.hw + 0.75, 0, z, 0.62, { n: 6, h: 2.6 }); chaine2(k, c.hw + 0.7, z, z + len / m, 1.35); if (i % 2) k.halo(c.hw + 0.5, 0.3, z + 1, 2.4, L1, 1, 0.03); } }
function bordForge(k, c, len) { // muret blindé, tuyaux de cuivre, braseros
  const x = c.hw + 0.4; k.boite(x, -0.2, 0, 0.6, 0.75, len, { c: '#6a6466', m: M.metal, jit: 0 }); k.add(G.boite(0.2), x, 0.55, 0, { sx: 0.76, sy: 0.16, sz: len, c: '#8f8a8b', jit: 0 }); P.tuyau(k, [[x + 0.62, 0.3, -len / 2], [x + 0.62, 0.3, len / 2]], 0.2, { c: '#b0683c', c2: '#d98f56' });
  const n = Math.round(len / 4); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; k.boite(x, 0, z, 0.8, 1.3, 0.7, { c: '#575154', m: M.metal }); k.cyl(x + 0.62, 0.06, z + 1.1, 0.28, 0.5, 8, { c: '#8a5236' }); if (i % 3 === 1) { k.cyl(x, 1.3, z, 0.24, 0.3, 8, { c: '#3c3638', k2: 1.7 }); for (let j = 0; j < 3; j++) k.add(G.cyl(5, 0), x + Math.sin(j * 2.1) * 0.13, 1.5, z + Math.cos(j * 2.1) * 0.13, { sx: 0.17, sy: 0.55 + j * 0.12, sz: 0.17, c: '#ff8a30', c2: '#ffe08a', g: 1.1, ag: 0.14 }); k.halo(x - 0.2, 1.8, z, 3, L2, 2); k.halo(x, 1.6, z, 3, L2, 1, 0.03); } else k.cone(x, 1.3, z, 0.28, 0.6, 4, { c: '#8f8a8b', plat: 1 }); }
}
function eclat(k, x, y, z, s) { for (let i = 0; i < 4; i++) { const a = k.rng() * 6.28, h = (i ? 0.8 + k.rng() * 0.8 : 2) * s; k.push(x, y - 0.1, z, a, 1, i ? 0.25 + k.rng() * 0.4 : 0.1, 0); k.add(G.cyl(5, 0, true), 0, 0, 0, { sx: h * 0.2, sy: h, sz: h * 0.13, c: '#232a38', c2: '#6f86a6', sh: [0.8, 1.25] }); k.pop(); } }
function bordObsidienne(k, c, len) { const n = Math.round(len / 2.2); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; if (i % 3 === 0) eclat(k, c.hw + 0.65, 0, z, 0.85); else if (i % 3 === 1) k.roche(c.hw + 0.6, 0.05, z, 0.42 + k.rng() * 0.3, { ...RB, top: '#a59a97' }); else { k.add(G.roche(i % 6, 1, 0.12, true), c.hw + 0.6, 0, z, { sx: 0.7, sy: 0.32, sz: 1.2, c: '#867b79', c2: '#a89d99', sh: [0.8, 1.05] }); } if (i % 5 === 3) { braise(k, c.hw + 0.75, 0.05, z, 0.8); k.halo(c.hw + 0.5, 0.3, z, 2.2, L1, 1, 0.03); } } }
function bordCrocs(k, c, len) { // crocs de pierre et vasques
  const x = c.hw + 0.4; k.boite(x, -0.3, 0, 0.7, 0.62, len, { c: '#6a5f60', c2: '#857a79', m: M.moellon, jit: 0 }); const n = Math.round(len / 2.4); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; if (i % 4 === 0) { k.boite(x + 0.1, 0.2, z, 0.8, 1.2, 0.8, { c: '#6a5f60', c2: '#978b89', m: M.moellon }); P.cranegeant(k, x - 0.1, 1.3, z, 0.42, { ry: -Math.PI / 2, c: '#c9bca6', oeil: '#ff8a30' }); k.halo(x - 0.5, 1.6, z, 2.2, L2, 1, 0.03); } else { k.push(x + 0.05, 0.2, z, 0, 1, 0, 0.16); k.cone(0, 0, 0, 0.3, 1.25 + (i % 2) * 0.3, 6, { c: '#5b5153', c2: '#a59a97', plat: 1 }); k.pop(); } }
}
// ---- flancs ----
const ile = (k, x, z, s, haut = 0.9) => { k.add(G.roche(Math.floor(k.rng() * 6), 1, 0.24), x, YL - 0.1, z, { sx: 2.4 * s, sy: haut * s, sz: 2.2 * s, ry: k.rng() * 6, ...RB, m: M.roche }); k.add(G.cyl(12, 1), x, YL + 0.03, z, { sx: 2.75 * s, sy: 0.03, sz: 2.55 * s, c: L2, g: 0.8 }); };
const lac = (plus) => (k, c) => { c.terrain(k, PF[0], { amp: 0.45 }); plus(k, c); };
const v0 = [
  lac((k, c) => { ile(k, c.hw + 6.4, 1, 1.5); P.basaltes(k, c.hw + 6.4, YL + 0.8, 1, 2.3, { n: 14, h: 2.7 }); ile(k, c.hw + 5, -8, 0.8); braise(k, c.hw + 5, YL + 0.9, -8, 1.3); ile(k, c.hw + 10, 8, 1.1); }),
  lac((k, c) => { ile(k, c.hw + 7, -3, 1.4, 1.4); k.add(G.cyl(9, 0.34), c.hw + 7, YL + 0.6, -3, { sx: 2.1, sy: 3, sz: 2.1, ...RB, m: M.roche }); k.cyl(c.hw + 7, YL + 3.55, -3, 0.62, 0.1, 9, { c: L2, g: 1.2 }); for (let i = 0; i < 3; i++) k.poutre(c.hw + 7 + Math.sin(i * 2.2) * 0.6, YL + 3.5, -3 + Math.cos(i * 2.2) * 0.6, c.hw + 7 + Math.sin(i * 2.2) * 2.05, YL + 0.8, -3 + Math.cos(i * 2.2) * 2.05, 0.13, 4, { c: L1, c2: L2, g: 1 }); k.halo(c.hw + 7, YL + 4.2, -3, 5, L1, 2); ile(k, c.hw + 4.8, 6.5, 0.9); P.arbreMort(k, c.hw + 4.8, YL + 0.7, 6.5, 1.1, { c: '#2f2829', c2: '#5a4f4e' }); }),
  lac((k, c) => { for (const z of [-6, 0, 6]) { k.add(G.cyl(6, 0.8, true), c.hw + 5.6 + Math.abs(z) * 0.2, YL - 0.5, z, { sx: 0.8, sy: 3.6, sz: 0.8, c: '#5b5153', c2: '#8f8482', m: M.moellon }); } k.boite(c.hw + 6.2, 0.4, -4.6, 1.6, 0.4, 6, { c: '#6a5f60', c2: '#978b89', m: M.moellon, ry: 0.18 }); k.boite(c.hw + 6.4, 0.4, 5, 1.6, 0.4, 3, { c: '#6a5f60', c2: '#978b89', m: M.moellon, ry: -0.2, rx: 0.12 }); ile(k, c.hw + 9.4, 1, 1.2); P.pic(k, c.hw + 9.4, YL, 1, 1.4, 4.6, RB); }),
];
const cuve = (k, x, y, z, s) => { k.push(x, y, z, 0, s); for (const d of [-1.15, 1.15]) { k.boite(0, 0, d, 0.4, 2.6, 0.3, { c: '#5b5558', m: M.metal }); k.boite(0, 0, d, 1, 0.3, 0.6, { c: '#46414a' }); } k.cyl(0, 1.15, 0, 0.62, 1.3, 12, { c: '#4b4548', c2: '#7a7376', m: M.metal, k2: 1.45 }); k.cyl(0, 2.4, 0, 0.82, 0.08, 12, { c: L2, g: 1.3 }); k.add(G.tore(0.08, 5, 14), 0, 2.45, 0, { s: 0.92, rx: Math.PI / 2, c: '#8f8a8b' }); k.halo(0, 2.8, 0, 4, L1, 2); k.halo(0, 2.6, 0, 4, L1, 1, -y / s + 0.03); k.pop(); };
const forge = (plus) => (k, c) => { c.terrain(k, PF[1], { amp: 0.15 }); plus(k, c); };
const canal = (k, x, len) => { k.boite(x, -0.1, 0, 1.5, 0.3, len, { c: '#5b5558', m: M.moellon, jit: 0 }); k.boite(x, 0.03, 0, 1, 0.2, len, { ...LV, jit: 0, k: 1.4 }); for (let i = 0; i < 4; i++) k.boite(x, 0.18, i * 6 - 9, 1.8, 0.14, 0.7, { c: '#6a6466', m: M.metal }); };
const v1 = [
  forge((k, c) => { canal(k, c.hw + 2.6, 24); cuve(k, c.hw + 5.4, 0, 5, 1.15); cuve(k, c.hw + 5.4, 0, -5.6, 1.15); P.maison(k, c.hw + 9.6, 0, 0, 7, 3.4, 11, { ry: 0, c: '#6d5f5c', m: M.moellon, toit: '#4a4547', toit2: '#6f686a', chem: false }); P.cheminee(k, c.hw + 8.6, 4, -2, 5.4, 0.7, { c: '#5b4a48', c2: '#7d6560', braise: true }); k.mobile(c.hw + 5.9, 2.2, 0, -Math.PI / 2, 1.5, 0.5); }),
  forge((k, c) => { canal(k, c.hw + 2.6, 24); k.boite(c.hw + 5, 0, 0, 1.8, 0.9, 1.1, { c: '#5a3f2c', m: M.planche }); k.add(G.extrude('enclume', [[-0.35, 0], [0.35, 0], [0.24, 0.35], [0.5, 0.5], [0.5, 0.78], [-0.9, 0.78], [-0.5, 0.5], [-0.24, 0.35]], 0.5), c.hw + 5, 0.9, 0, { s: 1.4, ry: Math.PI / 2, c: '#4c5058', c2: '#8d949c' }); k.boite(c.hw + 5, 2, 0.2, 0.2, 0.12, 1.3, { c: L2, g: 1.1 }); k.halo(c.hw + 5, 2.1, 0.2, 2.6, L2, 1, 0.03); for (let i = 0; i < 6; i++) k.boite(c.hw + 4.4 + (i % 3) * 0.62, 0.3 * Math.floor(i / 3), 5.4, 0.5, 0.26, 1.4, { c: '#8d8a90', c2: '#b9b6ba', m: M.metal }); P.brasero(k, c.hw + 4.4, 0, -4.4, 1.5); P.cheminee(k, c.hw + 8.8, 0, -6, 9, 1, { c: '#5b4a48', c2: '#7d6560', braise: true }); P.cheminee(k, c.hw + 8.8, 0, 3, 7.4, 0.85, { c: '#5b4a48', c2: '#7d6560', braise: true }); P.reservoir(k, c.hw + 6.8, 0, 8.6, 1.3, 2.4, { c: '#6a6466', c2: '#9a9496', cer: '#b0683c' }); }),
  forge((k, c) => { canal(k, c.hw + 2.6, 24); P.maison(k, c.hw + 7, 0, -2, 5.4, 3, 8, { ry: 0, c: '#6d5f5c', m: M.moellon, toit: '#4a4547', toit2: '#6f686a', fen: '#ff9a3c' }); k.boite(c.hw + 4.22, 0, -2, 0.1, 2, 2.2, LV); k.halo(c.hw + 3.6, 1, -2, 4.6, L1, 1, 0.03); P.grue(k, c.hw + 6, 0, 7, 0.75, { ry: -Math.PI / 2, c: '#8a8286' }); k.mobile(c.hw + 4.15, 3.1, 2.6, -Math.PI / 2, 0.95, -0.7); }),
];
const cendre = (plus) => (k, c) => { c.terrain(k, PF[2], { amp: 0.7 }); plus(k, c); };
const brule = { c: '#2a2526', c2: '#5a5150' };
const v2 = [
  cendre((k, c) => { semer(k, 6, 2.2, 14, 24, (d, z) => P.arbreMort(k, c.hw + d, 0.1, z, 1.2 + k.rng() * 0.6, brule), 3); eclat(k, c.hw + 4.6, 0, 3, 2.2); eclat(k, c.hw + 7, 0.3, -5, 2.8); }),
  cendre((k, c) => { P.cotes(k, c.hw + 4.6, 0, 3, 2, { ry: 0.3, c: '#8f8378' }); P.cranegeant(k, c.hw + 3.2, 0.2, 8.4, 1.7, { ry: -0.9, c: '#a89a88', oeil: '#ff8a30' }); k.halo(c.hw + 3, 1.6, 9.4, 3, L1, 0); eclat(k, c.hw + 6, 0.2, -6, 3); P.arbreMort(k, c.hw + 3, 0.1, -3, 1.4, brule); k.boite(c.hw + 9, 0.6, 0, 1.6, 0.36, 24, { ...LV, jit: 0 }); }),
  cendre((k, c) => { for (let i = 0; i < 7; i++) eclat(k, c.hw + 2.8 + k.rng() * 8, 0, -9 + i * 3 + k.rng(), 1.3 + k.rng() * 2.2); braise(k, c.hw + 3, 0.3, 0, 1.8); k.halo(c.hw + 2.6, 0.6, 0, 3.4, L1, 1, 0.05); P.basaltes(k, c.hw + 6.5, 0, 6, 2, { n: 12, h: 2.2 }); }),
];
const cratere = (plus) => (k, c) => { c.terrain(k, PF[3], { amp: 0.7 }); plus(k, c); };
const chute = (k, x, z, l) => { k.push(x, 0, z); k.add(G.drap(3, 5, 0), 0, 6.4, 0, { ry: -Math.PI / 2, rz: 0, sx: l, sy: 9.4, sz: 3, ...LV, ag: 0.05 }); k.halo(-0.6, -1.6, 0, 6, L1, 2); k.pop(); };
const v3 = [
  cratere((k, c) => { chute(k, c.hw + 6, 0, 2.4); k.add(G.roche(1, 1, 0.3), c.hw + 7, 6.2, 0, { sx: 1.4, sy: 0.8, sz: 1.9, ...RB, m: M.roche }); P.basaltes(k, c.hw + 7.6, 1.2, -7, 2.4, { n: 12, h: 2.4 }); P.pic(k, c.hw + 9, 3.6, 7, 1.6, 5, RB); }),
  cratere((k, c) => { P.basaltes(k, c.hw + 7, 0.6, 4, 2.8, { n: 15, h: 2.3 }); P.basaltes(k, c.hw + 8, 2, -5, 2.5, { n: 13, h: 2.5 }); braise(k, c.hw + 4.2, YL + 0.3, -1, 1.5); braise(k, c.hw + 4, YL + 0.3, 8, 1.2); }),
  cratere((k, c) => { // temple creusé dans la paroi
    for (const z of [-3.2, 3.2]) P.colonne(k, c.hw + 6.2, 0, z, 4.4, 0.5, { c: '#6a5f60', cc: '#978b89' }); k.boite(c.hw + 6.6, 4.4, 0, 1.8, 0.7, 8.6, { c: '#6a5f60', c2: '#978b89', m: M.moellon }); k.boite(c.hw + 6.6, -3, 0, 2.2, 3.1, 8.2, { c: '#5b5153', c2: '#857a79', m: M.moellon }); k.boite(c.hw + 6.9, 0.1, 0, 0.2, 3.4, 3, LV); k.halo(c.hw + 6, 1.8, 0, 6, L1, 2); P.pic(k, c.hw + 9, 4, -7, 1.6, 4.4, RB); }),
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
const B = ['#aea6a1', '#a49b97', '#b9b1ab', '#a9a19e'], VE = { veines: { c: '#ff7a24', l: 0.075, f0: 0.56, f1: 0.68 }, veineC: '#ff5a14' };
const LAVE = { type: 'lave', y: YL, rive: false, c: ['#4a2a26', '#ff6a1a', '#ffc24a'], voile1: 1.5 };
export const volcan = {
  mur: { c: '#6a5f60', cc: '#978b89' }, rempartToit: '#7a2f2c', sec: true, tache: 0.45,
  coin: (k, c) => (c.v === 1 ? P.cheminee(k, 0.6, 0, -0.6, 7, 1, { c: '#5b4a48', c2: '#7d6560', braise: true }) : c.v === 2 ? eclat(k, 0.6, 0, -0.6, 3) : P.basaltes(k, 0.8, 0, -0.8, 2.2, { n: 13, h: 2.4 })),
  vallee: { y0: -0.9, y1: -3.4, f: 0.5, mel: 0.1, c: '#e8622a', lueur: true },
  fluide: LAVE, lointain, ciel: fumees,
  part: { jour: PART.braises(70), crepuscule: PART.braises(100), nuit: PART.braises(120), tempete: PART.cendres(190) },
  mobile: (k) => k.add(G.engrenage(12, 0.3), 0, 0, 0, { c: '#8d6a4a', c2: '#c4935c', m: M.metal }),
  variantes: [
    { bords: [bordLave], flancs: v0, profil: PF[0], sol: { motif: { type: 'hexa', s: 1.6 }, c: B, joint: '#5f4d48', jl: 0.04, relief: 1.3, erode: 1.4, fissures: 0.35, taches: ['#8f8682', 0.4], ...VE }, decals: [{ cel: DEC.fissure, c: '#ff8a3a', a: 0.6, s: 1.7, g: 0.6 }, { cel: DEC.cailloux, c: '#9a918d', a: 0.9, s: 1.2 }, { cel: DEC.tache, c: '#6b605e', a: 0.4, s: 3 }] },
    { bords: [bordForge], flancs: v1, profil: PF[1], fluide: null, vallee: { y0: -2, y1: -8, f: 0 }, sol: { motif: { type: 'dalle', s: 2, sy: 1.6, dec: 2 }, c: ['#c2bdba', '#b7b2b0', '#ccc7c3'], joint: '#5f5654', jl: 0.035, relief: 1.2, fissures: 0.25, taches: ['#8d8582', 0.5], bande: [0.35, 0.85, 0.9, 1], bandeC: '#e6a93a', filetC: '#6d6360' }, decals: [{ cel: DEC.grille, c: '#8d8789', a: 0.95, s: 1.2 }, { cel: DEC.tache, c: '#5b5250', a: 0.45, s: 3 }, { cel: DEC.griffures, c: '#6b605e', a: 0.5, s: 2.2 }] },
    { bords: [bordObsidienne], flancs: v2, profil: PF[2], fluide: null, vallee: { y0: -2, y1: -8, f: 0 }, sol: { motif: { type: 'cellules', w: 'w8', n: 8, dist: 0.07 }, c: B, joint: '#6a5b57', jl: 0.05, erode: 2.2, relief: 1.1, taches: ['#c2bab4', 0.4], fissures: 0.5, ...VE, plaque: [0.52, 0.7, 0.8, 0.3], plaqueC: '#a89f9b' }, decals: [{ cel: DEC.voile, c: '#c4bbb6', a: 0.7, s: 3.2 }, { cel: DEC.eclats, c: '#4d566a', a: 0.9, s: 1.2 }, { cel: DEC.os, c: '#ded2c0', a: 0.9, s: 1.2, bord: 1 }, { cel: DEC.fissure, c: '#ff8a3a', a: 0.6, s: 1.7, g: 0.6 }] },
    { bords: [bordCrocs], flancs: v3, profil: PF[3], sol: { motif: { type: 'opus', l0: 1, l1: 2.4, h: [1.4, 1.1, 1.6, 1.2, 1.5, 1.2] }, c: ['#b4a9a3', '#a99d98', '#bfb4ad'], joint: '#6a5049', jl: 0.04, erode: 1.8, relief: 1.2, fissures: 0.7, taches: ['#92857f', 0.4], ...VE }, decals: [{ cel: DEC.runes, c: '#ff9a4a', a: 0.6, s: 3.2, axe: 1, g: 0.6 }, { cel: DEC.fissure, c: '#5b4a46', a: 0.6, s: 2.2 }, { cel: DEC.cailloux, c: '#9a918d', a: 0.9, s: 1.2 }] },
  ],
};
