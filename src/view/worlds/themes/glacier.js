// Monde 4 — Glacier Hurlant.
// Variantes : 0 crête enneigée et sapins, 1 lac gelé aux navires pris, 2 champ de cristaux, 3 village du Nord.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import { cielNuages, chaine, semer, PART } from './commun.js';

const N1 = '#dfe9f2', N2 = '#f4f8fc', N3 = '#c3d5e6', RC = '#6d7d90', RC2 = '#97a7b8', GL = '#8fc6e2';
const PF = [
  [{ d: 0, y: 0, c: N1, m: M.neige }, { d: 0.9, y: 0.36, c: N2, m: M.neige }, { d: 2.6, y: 0.2, c: N1, m: M.neige }, { d: 5, y: -0.6, c: N2, m: M.neige }, { d: 7.6, y: -3, c: RC2, m: M.roche }, { d: 10, y: -4.4, c: N1, m: M.neige }, { d: 15, y: -8, c: N3, m: M.neige }, { d: 28, y: -11, c: N1, m: M.neige }],
  [{ d: 0, y: 0, c: N1, m: M.neige }, { d: 0.9, y: 0.3, c: N2, m: M.neige }, { d: 1.8, y: 0, c: N1, m: M.neige }, { d: 2.6, y: -1.2, c: GL, m: M.neige }],
  [{ d: 0, y: 0, c: N1, m: M.neige }, { d: 1, y: 0.3, c: N2, m: M.neige }, { d: 3.4, y: 0.1, c: N3, m: M.neige }, { d: 5.4, y: 1.4, c: RC2, m: M.roche }, { d: 8, y: 3, c: N1, m: M.neige }, { d: 12, y: 5, c: RC2, m: M.roche }, { d: 26, y: 7, c: N1, m: M.neige }],
  [{ d: 0, y: 0, c: N1, m: M.neige }, { d: 1, y: 0.22, c: N2, m: M.neige }, { d: 8, y: 0.1, c: N1, m: M.neige }, { d: 15, y: 0.8, c: N2, m: M.neige }, { d: 28, y: 2.4, c: N1, m: M.neige }],
];
const RN = { c: RC, c2: RC2, top: N2, seuil: 0.42 };
const congere = (k, x, z, s) => k.add(G.roche(Math.floor(k.rng() * 6), 1, 0.14, true), x, 0.02, z, { sx: 0.62 * s, sy: 0.42 * s, sz: 1.15 * s, ry: (k.rng() - 0.5) * 0.4, c: '#c9d9e8', c2: N2, m: M.neige, sh: [0.86, 1.04] });
const neigeBord = (k, c, len, n) => { for (let i = 0; i < n; i++) congere(k, c.hw + 0.55 + (k.rng() - 0.5) * 0.2, (i + 0.5) * len / n - len / 2, 0.8 + k.rng() * 0.45); };

// ---- bords ----
function bordNeige(k, c, len) { neigeBord(k, c, len, Math.round(len / 1.7)); const n = Math.round(len / 4); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; k.cyl(c.hw + 0.4, 0, z, 0.09, 1.7, 6, { c: '#5b4432', c2: '#7d6048', m: M.ecorce }); k.add(G.sphere(6, 3, 0.5), c.hw + 0.4, 1.68, z, { s: 0.14, c: N2 }); k.add(G.drap(1, 2, 0.3), c.hw + 0.36, 1.5, z + 0.24, { ry: Math.PI / 2, sx: 0.42, sy: 0.5, sz: 1, c: i % 2 ? '#e0a83c' : '#3f7fc4', ag: 0.12, agb: 1 }); if (i % 3 === 1) k.roche(c.hw + 0.7, 0.2, z + 1.7, 0.6, RN); if (i % 4 === 2) P.lanterne(k, c.hw + 0.55, 0.1, z + 0.9, 1.7, { bras: -0.4 }); } }
function bordGlace(k, c, len) { neigeBord(k, c, len, Math.round(len / 2.6)); const n = Math.round(len / 3); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; if (i % 2) k.add(G.boite(0.14), c.hw + 0.6, -0.2, z, { sx: 0.9 + k.rng() * 0.4, sy: 0.7 + k.rng() * 0.6, sz: 1.3 + k.rng() * 0.6, ry: k.rng(), rz: (k.rng() - 0.5) * 0.3, c: '#7fbfe0', c2: '#cdeefb', top: N2 }); else P.cristaux(k, c.hw + 0.65, 0, z, 0.72, { n: 4, c: '#69b4da', c2: '#dcf6ff' }); } P.lanterne(k, c.hw + 0.4, 0.05, 0, 2, { bras: -0.4 }); }
function bordCristaux(k, c, len) { neigeBord(k, c, len, Math.round(len / 3)); const n = Math.round(len / 3.4); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; if (i % 3 === 0) P.cristaux(k, c.hw + 0.75, 0, z, 1.05, { n: 5, c: '#3fa6d8', c2: '#c2f4ff', g: 0.28, halo: '#7fdcff' }); else { k.roche(c.hw + 0.7, 0.2, z, 0.55 + k.rng() * 0.3, RN); P.cristaux(k, c.hw + 0.4, 0, z + 1.1, 0.4, { n: 3, c: '#6a8fe0', c2: '#dbe6ff', g: 0.25 }); } } }
function bordVillage(k, c, len) { // clôture à têtes sculptées, bûchers, lanternes
  neigeBord(k, c, len, Math.round(len / 3)); const n = Math.round(len / 2), b = { c: '#6b4a33', c2: '#8f6a48', m: M.planche }; for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; k.boite(c.hw + 0.45, 0, z, 0.2, 1.05, 0.2, { ...b, top: N2 }); for (const y of [0.35, 0.75]) k.boite(c.hw + 0.45, y, z + 1, 0.09, 0.16, 2, { ...b, tour: 1, top: N2 }); if (i % 5 === 1) { k.boite(c.hw + 0.5, 0, z, 0.42, 2, 0.42, b); k.add(G.roche(2, 1, 0.12), c.hw + 0.35, 2.15, z, { sx: 0.48, sy: 0.34, sz: 0.3, c: '#8a5a34', c2: '#b9814c', top: N2 }); k.cone(c.hw + 0.55, 2.35, z, 0.1, 0.4, 5, { c: '#e6c26a' }); } if (i % 5 === 4) P.lanterne(k, c.hw + 0.45, 1, z, 0.9, { c: '#4a3626', sol: 0.03 }); }
}

// ---- flancs ----
const PIN = { c: '#21506a', c2: '#4f8a94', top: '#eef5fa', seuil: 0.3 };
const y0 = (d) => d < 5 ? 0.1 - Math.max(0, d - 2.6) * 0.3 : d < 7.6 ? -0.6 - (d - 5) * 0.92 : d < 10 ? -3 - (d - 7.6) * 0.58 : -4.4 - (d - 10) * 0.7;
const crete = (n, plus) => (k, c) => { c.terrain(k, PF[0], { amp: 0.7 }); if (plus) plus(k, c); semer(k, n, 2, 15, 24, (d, z) => { if (d > 6.4 && d < 8.6) return; P.sapin(k, c.hw + d, y0(d) - 0.15, z, 1 + k.rng() * 0.7, PIN); }, 1.9); };
const v0 = [
  crete(15),
  crete(8, (k, c) => { P.pic(k, c.hw + 5, -0.6, -4, 1.7, 5.4, RN); P.pic(k, c.hw + 7, -2, -1.5, 1.4, 5, RN); P.pic(k, c.hw + 3.8, 0, 6, 1.1, 3, RN); P.tronc(k, c.hw + 2.4, 0.1, 1.6, 3.4, 0.32, 0.2, { top: N2, seuil: 0.4 }); }),
  crete(7, (k, c) => { P.maison(k, c.hw + 4, 0, 1, 3, 1.8, 3.6, { ry: -Math.PI / 2, c: '#7a553a', m: M.planche, toit: '#5c4636', top: N2 }); for (let i = 0; i < 3; i++) P.tronc(k, c.hw + 2.6, i === 2 ? 0.45 : 0, 5 + (i % 2) * 0.62 + (i === 2 ? 0.3 : 0), 2.4, 0.3, 1.57, { top: N2, seuil: 0.5, branche: false }); }),
];
const lac = (plus) => (k, c) => { c.terrain(k, PF[1], { amp: 0.25 }); plus(k, c); };
const bloc = (k, x, z, s) => k.add(G.boite(0.12), x, -1.3, z, { sx: 1.6 * s, sy: (1 + k.rng()) * s, sz: 1.5 * s, ry: k.rng() * 3, rz: (k.rng() - 0.5) * 0.5, rx: (k.rng() - 0.5) * 0.4, c: '#6fb3d8', c2: '#c9ebf9', top: N2 });
const YL = -0.95;
const v1 = [
  lac((k, c) => { P.voilier(k, c.hw + 6.4, YL + 0.35, 0, 1.25, { ry: 0.5, voile: '#aebfce', voile2: '#d6e2ec', c: '#4d4038', c2: '#6f5c4c', fanion: '#c9d6e2' }); semer(k, 7, 4, 13, 22, (d, z) => { if (Math.abs(z) > 4) bloc(k, c.hw + d, z, 0.8 + k.rng() * 0.7); }, 2.4); }),
  lac((k, c) => { for (const [d, z, r, h] of [[8, 0, 3.4, 6.2], [5.6, 5.6, 1.7, 3.6], [11.5, -6, 2.6, 5]]) k.add(G.roche(Math.floor(k.rng() * 6), 1, 0.36), c.hw + d, YL + h * 0.2, z, { sx: r, sy: h * 0.72, sz: r * 1.1, ry: k.rng() * 6, c: '#5fa8d2', c2: '#d6f1fc', top: N2, seuil: 0.5, sh: [0.66, 1.04] }); semer(k, 4, 3.4, 6, 22, (d, z) => bloc(k, c.hw + d, z, 0.7), 2.4); }),
  lac((k, c) => { for (const [d, z, s] of [[5, 5, 1], [6.5, -4, 1.15]]) { k.add(G.sphere(10, 5, 0.5), c.hw + d, YL, z, { s: 1.5 * s, c: '#c6daea', c2: N2, m: M.moellon, k: 0.8 }); k.push(c.hw + d - 1.3 * s, YL, z, -Math.PI / 2, s); k.add(G.cyl(8, 1), 0, 0.35, 0, { sx: 0.62, sy: 0.9, sz: 0.62, rx: Math.PI / 2, c: '#dfeaf4' }); k.add(G.cyl(8, 1), 0, 0.35, 0.02, { sx: 0.45, sy: 0.92, sz: 0.45, rx: Math.PI / 2, c: '#2c3e55' }); k.pop(); k.halo(c.hw + d - 2.2 * s, 0, z, 2, '#ffb35a', 1, YL + 0.03); } k.cyl(c.hw + 4, YL + 0.01, 0.4, 0.7, 0.04, 12, { c: '#1f4f78' }); k.poutre(c.hw + 4.6, YL, 0.4, c.hw + 4, YL + 1.2, 0.4, 0.04, 4, { c: '#7d6048' }); P.barque(k, c.hw + 9, YL - 0.2, 1, 1.2, { ry: 0.7 }); semer(k, 4, 8, 14, 22, (d, z) => bloc(k, c.hw + d, z, 0.9), 2.6); }),
];
const champ = (plus) => (k, c) => { c.terrain(k, PF[2], { amp: 0.8 }); plus(k, c); };
const v2 = [
  champ((k, c) => { P.cristaux(k, c.hw + 4.4, 0.4, 2, 3, { n: 7, c: '#2f97d0', c2: '#b8f1ff', g: 0.3, halo: '#7fdcff' }); P.cristaux(k, c.hw + 3, 0, -6, 1.6, { n: 5, c: '#6a8fe0', c2: '#dbe6ff', g: 0.28 }); P.cristaux(k, c.hw + 8, 2.8, -8, 2.4, { n: 6, c: '#2f97d0', c2: '#b8f1ff', g: 0.3 }); semer(k, 4, 6.5, 13, 22, (d, z) => P.sapin(k, c.hw + d, 1.4 + (d - 5.4) * 0.5, z, 1.4, PIN), 2.4); }),
  champ((k, c) => { // arche de glace
    k.add(G.tore(0.2, 6, 12, 0.5), c.hw + 4.6, 0, 0, { sx: 2.8, sy: 4.2, sz: 3, ry: 0.5, c: '#5fb0da', c2: '#dcf5ff', sh: [0.7, 1.05] }); for (let i = 0; i < 5; i++) k.add(G.cyl(5, 0), c.hw + 3.6 + i * 0.5, 3.5 + Math.sin(i / 4 * 3.14) * 0.5, -0.5 + i * 0.2, { sx: 0.12, sy: -(0.6 + k.rng() * 0.8), sz: 0.12, c: '#bfeaff' }); P.pic(k, c.hw + 7, 1.6, 6.5, 1.7, 5, RN); P.pic(k, c.hw + 8, 2, -6, 2, 6.4, RN); P.cristaux(k, c.hw + 2.6, 0, 7.6, 1.1, { n: 5, c: '#3fa6d8', c2: '#c2f4ff', g: 0.3, halo: '#7fdcff' }); }),
  champ((k, c) => { for (let i = 0; i < 6; i++) P.cristaux(k, c.hw + 3 + k.rng() * 6, i % 2 ? 0.3 : 1.2, -9 + i * 3.6, 1.1 + k.rng() * 1.3, { n: 5, c: i % 2 ? '#3fa6d8' : '#7a86e0', c2: i % 2 ? '#c2f4ff' : '#e4e0ff', g: 0.26, halo: i % 3 === 0 ? '#8fd4ff' : null }); P.cotes(k, c.hw + 3, 0, -1, 1.2, { c: '#a9c2d6' }); }),
];
const longue = (k, x, z, ry, l) => { P.maison(k, x, 0.1, z, 3.4, 1.5, l, { ry, c: '#7d5638', m: M.planche, toit: '#54412f', top: N2, ht: 2.6, fen: '#ffcf7a' }); k.push(x, 0.1, z, ry); for (const s of [-1, 1]) for (const d of [-1, 1]) k.poutre(0, 4, s * (l / 2 + 0.2), d * 0.6, 5, s * (l / 2 + 0.5), 0.1, 4, { c: '#8a5a34', c2: '#b9814c' }); k.halo(0, 1, l / 2 + 0.6, 2.8, '#ffb35a', 1, 0.05); k.pop(); };
const village = (plus) => (k, c) => { c.terrain(k, PF[3], { amp: 0.4 }); plus(k, c); semer(k, 6, 10, 20, 24, (d, z) => P.sapin(k, c.hw + d, 0.4, z, 1.5 + k.rng() * 0.6, PIN), 2.4); };
const v3 = [
  village((k, c) => { longue(k, c.hw + 4.6, 4.6, -Math.PI / 2, 6); longue(k, c.hw + 6, -5.4, -Math.PI / 2 + 0.25, 7); P.brasero(k, c.hw + 2.5, 0.1, -0.6, 1); }),
  village((k, c) => { // place : totem, feu, drakkar
    k.boite(c.hw + 3.4, 0, -6, 0.7, 4.4, 0.7, { c: '#7a4f30', c2: '#a8713f', m: M.planche }); for (let i = 0; i < 3; i++) { k.boite(c.hw + 3.02, 0.9 + i * 1.25, -6, 0.12, 0.7, 0.9, { c: ['#c98a3c', '#3f7fc4', '#c98a3c'][i] }); for (const s of [-0.2, 0.2]) k.boule(c.hw + 2.94, 1.35 + i * 1.25, -6 + s, 0.09, { n: 5, c: '#f4ead2' }); } k.poutre(c.hw + 3.4, 3.7, -7.2, c.hw + 3.4, 3.7, -4.8, 0.16, 5, { c: '#8a5a34', top: N2 }); k.boite(c.hw + 3.4, 4.4, -6, 0.8, 0.14, 0.8, { c: N2 }); P.brasero(k, c.hw + 3.6, 0.1, -1.6, 1.4); P.voilier(k, c.hw + 6, 0.8, 5, 0.95, { ry: 1.2, voile: '#c94f43', voile2: '#ecdcc0' }); P.caisse(k, c.hw + 2.4, 0.1, 9, 0.8); P.fut(k, c.hw + 3.2, 0.1, 9.6, 0.8); }),
  village((k, c) => { longue(k, c.hw + 5, -3, 0.1, 7); P.tourGuet(k, c.hw + 4, 0, 6, 1.25, { top: N2 }); for (let i = 0; i < 6; i++) P.tronc(k, c.hw + 2.3, 0.1 + (i > 2 ? 0.5 : 0), 1.2 + (i % 3) * 0.55 + (i > 2 ? 0.28 : 0), 1.8, 0.27, 1.57, { top: N2, seuil: 0.5, branche: false }); P.brasero(k, c.hw + 2.4, 0.1, 9.4, 1); }),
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
export const glacier = {
  mur: { c: '#9fb2c6', cc: '#f1f6fb' }, rempartToit: '#46688f', sec: true, tache: 0.32,
  coin: (k, c) => (c.v === 2 || c.v === 1 ? P.cristaux(k, 0.6, 0, -0.6, 2.4, { n: 7, c: '#3fa6d8', c2: '#c2f4ff', g: 0.25, halo: '#7fdcff' }) : P.tourGuet(k, 0.6, 0, -0.6, 1.2, { top: N2 })),
  vallee: { y0: -2, y1: -11, f: 0.5, mel: 0.6, c: '#a9cbe6' },
  fluide: { type: 'brume', y: -9, rive: false, c: ['#8fb4d4', '#cfe2f0', '#f4f9fd'] },
  lointain, ciel: cielNuages({ n: 5, aurore: true, teintes: { jour: '#ffffff', crepuscule: '#ffd6cc', nuit: '#4a6aa4', tempete: '#b9c8d6' } }),
  brume: { n: 1, d0: 5, d1: 14, y: -0.4, dy: 1, t: 9, ap: 0.34, c: '#eef5fb', a: 0.26 },
  part: { jour: PART.neige(120, 0.5), crepuscule: PART.neige(120, 0.5), nuit: PART.neige(130, 0.4), tempete: PART.blizzard(320) },
  solAmb: (c) => (c.tempete ? { souffle: 0.6, flaque: 0 } : null),
  variantes: [
    { bords: [bordNeige], flancs: v0, profil: PF[0], sol: { motif: { type: 'opus', l0: 1.2, l1: 2.8, h: [1.8, 1.3, 1.6, 1.4, 1.9] }, c: ['#c4cdd6', '#b9c4cf', '#ced6dd'], joint: '#8d9cab', jl: 0.045, erode: 1.8, fissures: 0.5, taches: ['#dfe7ee', 0.6], plaque: [0.42, 0.56, 0.95, 0.4], plaqueC: '#dde5ed' }, decals: [{ cel: DEC.voile, c: '#ffffff', a: 0.8, s: 3.4 }, { cel: DEC.griffures, c: '#a9b9c9', a: 0.5, s: 2.4 }, { cel: DEC.cailloux, c: '#aab8c6', a: 0.85, s: 1.2 }, { cel: DEC.tache, c: '#ffffff', a: 0.6, s: 2.8 }] },
    { bords: [bordGlace], flancs: v1, profil: PF[1], fluide: { type: 'glace', y: YL, rive: false, c: ['#4d93bd', '#8fc6de', '#e6f4fb'], amb: { nuit: ['#5f93cc', '#9fc4e8', '#e6f2ff'] } }, sol: { motif: { type: 'cellules', w: 'w4', n: 4, dist: 0.12 }, c: ['#c3dce9', '#b5d2e2', '#d2e6ef'], joint: '#eef8fd', jl: 0.04, relief: 0.5, erode: 1.2, fissures: 0.9, taches: ['#a3c6da', 0.5], plaque: [0.54, 0.7, 0.85, 0.3], plaqueC: '#dfe8f0' }, decals: [{ cel: DEC.fissure, c: '#f4fbff', a: 0.9, s: 3 }, { cel: DEC.fissure, c: '#7fb0cc', a: 0.6, s: 2.2 }, { cel: DEC.voile, c: '#ffffff', a: 0.7, s: 3.2 }] },
    { bords: [bordCristaux], flancs: v2, profil: PF[2], sol: { motif: { type: 'hexa', s: 1.6 }, c: ['#c6d0dc', '#bac6d4', '#d2dae4'], joint: '#7f93ab', jl: 0.04, relief: 1.1, fissures: 0.5, taches: ['#dde6ef', 0.5], veines: { c: '#7fdcff', l: 0.06, f0: 0.6, f1: 0.72 }, veineC: '#5fd0ff', plaque: [0.52, 0.66, 0.9, 0.3], plaqueC: '#dde5ed' }, decals: [{ cel: DEC.eclats, c: '#bfeaff', a: 0.9, s: 1.3, g: 0.15 }, { cel: DEC.voile, c: '#ffffff', a: 0.75, s: 3.2 }, { cel: DEC.runes, c: '#8fdcff', a: 0.5, s: 3, axe: 1, g: 0.4 }] },
    { bords: [bordVillage], flancs: v3, profil: PF[3], mur: { c: '#7d5638', cc: '#eef4f9', m: M.planche }, fluide: null, vallee: { y0: -2, y1: -8, f: 0 }, sol: { motif: { type: 'planches', n: 14 }, c: ['#b9a791', '#ab9982', '#c5b49e', '#b3a28c'], joint: '#5c4c3f', jl: 0.03, clous: 1, plaque: [0.4, 0.56, 0.96, 0.4], plaqueC: '#dde5ed' }, decals: [{ cel: DEC.voile, c: '#ffffff', a: 0.85, s: 3.4 }, { cel: DEC.tache, c: '#ffffff', a: 0.7, s: 3 }, { cel: DEC.griffures, c: '#9fb0c2', a: 0.5, s: 2.4 }] },
  ],
};
