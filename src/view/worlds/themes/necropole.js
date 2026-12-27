// Monde 9 — Nécropole : allée de pierre pâle, herbe argentée et lueurs vertes.
// Variantes : 0 cimetière, 1 catacombes d'ossements, 2 avenue des mausolées, 3 jardin des tombes.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import * as B from '../bords.js';
import { cielNuages, chaine, semer, PART } from './commun.js';

const PI1 = '#8e9aae', PI2 = '#c2ccda', PIE = { c: PI1, cc: PI2 }, SP = '#7ff0d0', FER = '#4a5670', HB = '#7ba082', HB2 = '#a4c69a', OSC = '#d6cbaa', OSC2 = '#f6eed6', CIR = '#ffd08a';
const herbe = [{ d: 0.9, y: -0.1, c: HB2, m: M.herbe }, { d: 2.2, y: 0.05, c: HB2, m: M.herbe }, { d: 6, y: 0, c: HB, m: M.herbe }, { d: 12, y: 0.4, c: HB2, m: M.herbe }, { d: 28, y: 1, c: HB, m: M.herbe }];
const parvis = (a, b) => [{ d: 0.9, y: -0.1, c: a, m: M.pave }, { d: 6, y: 0, c: b, m: M.pave }, { d: 28, y: 0, c: b, m: M.pave }];
const PF = [herbe, parvis('#b4ae9f', '#a39e94'), parvis('#aeb8c8', '#9ca8ba'), herbe];
// ---- flancs ----
const cierges = (k, x, z, n = 4) => { for (let i = 0; i < n; i++) { const a = i * 1.7, h = 0.2 + k.rng() * 0.3; k.cyl(x + Math.sin(a) * 0.2, 0, z + Math.cos(a) * 0.2, 0.08, h, 6, { c: '#e6dcc0', c2: '#fff6dc' }); k.add(G.cyl(4, 0), x + Math.sin(a) * 0.2, h, z + Math.cos(a) * 0.2, { sx: 0.05, sy: 0.18, sz: 0.05, c: '#ffb84a', c2: '#fff0b0', g: 1.2 }); } k.halo(x, 0.4, z, 1.8, CIR, 1, 0.03); };
const lieu = (plus) => (k, c) => { c.terrain(k, PF[c.v], { amp: c.v % 3 ? 0 : 0.4, ns: c.v % 3 ? 5 : 8, libre: true }); plus(k, c); };
const ys = (d) => d < 6 ? 0.04 : d < 12 ? (d - 6) * 0.06 : 0.4 + (d - 12) * 0.04;
const tombes = (k, c, n, d0, d1, top) => semer(k, n, d0, d1, 23, (d, z, i) => P.tombe(k, c.hw + d, ys(d) - 0.05, z, 1 + k.rng() * 0.3, i % 7 === 6 ? 3 : i % 3, { ry: -Math.PI / 2 + (k.rng() - 0.5) * 0.5, top, c: '#9aa6ba', c2: '#ccd6e2' }), 1.7);
const NOIR = { c: '#5e5a68', c2: '#8f8a98' }, CYP = { c: '#3a6e62', c2: '#7fb498' }, SAULE = { c: '#6f947a', c2: '#c0d8a8' };
const v0 = [
  lieu((k, c) => { tombes(k, c, 14, 1.9, 9); P.arbreMort(k, c.hw + 4.6, 0, -5, 1.5, { ...NOIR, prof: 2 }); for (const z of [2, 9]) P.cypres(k, c.hw + 7, 0.1, z, 1.5, CYP); }),
  lieu((k, c) => { P.crypte(k, c.hw + 4.8, 0, 1, 1.05, { ry: -Math.PI / 2, lueur: SP, c: '#9aa6ba', c2: '#ccd6e2' }); tombes(k, c, 5, 1.9, 2.8); for (const z of [-7, 8]) P.cypres(k, c.hw + 4.6, 0, z, 1.4, CYP); semer(k, 5, 8.5, 14, 22, (d, z) => P.cypres(k, c.hw + d, ys(d), z, 1.7, CYP), 2.6); }),
  lieu((k, c) => { k.cyl(c.hw + 3.8, -0.1, 0, 2, 0.24, 14, { c: PI1, c2: PI2, m: M.moellon }); P.ange(k, c.hw + 3.8, 0, 0, 1.15, { ry: -Math.PI / 2, c: '#aab6c8', c2: '#dce4ee' }); tombes(k, c, 5, 2, 9); cierges(k, c.hw + 2.4, 0.9, 5); cierges(k, c.hw + 2.4, -0.9, 5); P.arbreMort(k, c.hw + 6, 0.1, 8.4, 1.6, { ...NOIR, prof: 2 }); P.cypres(k, c.hw + 5, 0, -8.4, 1.4, CYP); }),
];
const murOs = (k, x, z0, l, h) => { k.boite(x, 0, z0, 1.6, h, l, { c: OSC, c2: OSC2, m: M.os, k: 0.8, sh: [0.6, 1] }); k.add(G.boite(0.15), x, h, z0, { sx: 1.9, sy: 0.35, sz: l + 0.2, c: PI1, c2: PI2, m: M.moellon }); };
const ogive = (k, x, y, z, s, o) => k.add(G.extrude('grandeogive', [[-1.25, 0], [1.25, 0], [1.25, 2.6], [0.85, 3.5], [0, 4.1], [-0.85, 3.5], [-1.25, 2.6]], 0.6, [[[-0.85, 0], [-0.85, 2.4], [-0.55, 3.05], [0, 3.45], [0.55, 3.05], [0.85, 2.4], [0.85, 0]].reverse()]), x, y, z, { s, ry: Math.PI / 2, c: PI1, c2: PI2, m: M.moellon, ...o });
const v1 = [
  lieu((k, c) => { murOs(k, c.hw + 3.2, 0, 23.6, 1.5); for (const z of [-8, 0, 8]) { k.boite(c.hw + 2.7, 0, z, 1.1, 2.2, 1.3, { c: PI1, c2: PI2, m: M.moellon }); P.crane(k, c.hw + 2.7, 2.2, z, 0.9, { ry: -1.35, oeil: SP }); k.halo(c.hw + 2, 2.6, z, 1.8, SP, 1, 0.05); } for (const z of [-7, 1, 8.6]) P.crypte(k, c.hw + 7, 0, z, 0.8, { ry: -1.57, c: '#a8a294', c2: '#dcd4c0' }); }),
  lieu((k, c) => { for (const z of [-8, -2.6, 2.8, 8.2]) ogive(k, c.hw + 2.9, 0, z, 0.75); k.boite(c.hw + 4.6, 0, 0, 0.8, 2.2, 23.6, { c: OSC, c2: OSC2, m: M.os }); k.boite(c.hw + 4.6, 2.2, 0, 1.1, 0.25, 23.8, { c: PI2 }); for (const z of [-5.3, 0.1, 5.5, 10.6]) { P.tombe(k, c.hw + 3, 0, z, 0.9, 3, { ry: 0, c: '#9aa6ba', c2: '#ccd6e2' }); cierges(k, c.hw + 2, z, 4); } P.pic(k, c.hw + 8, 0, 3, 2.2, 5, { c: '#8a94a6', c2: '#c0cad8' }); P.pic(k, c.hw + 8.6, 0, -6, 1.8, 4.2, { c: '#8a94a6', c2: '#c0cad8' }); }),
  lieu((k, c) => { P.crane(k, c.hw + 4.4, 0, 0, 2.4, { ry: -1.05, oeil: SP, fin: 1 }); k.halo(c.hw + 2.8, 2, 1.2, 3, SP, 1, 0.05); P.cotes(k, c.hw + 4.4, 0, 6.4, 1.8, { ry: 0.4 }); murOs(k, c.hw + 3, -8.4, 6, 1.4); for (let i = 0; i < 2; i++) P.crane(k, c.hw + 2 + i * 0.8, 0, -4 + i * 1.1, 0.6, { ry: -1.5 + i * 0.4 }); }),
];
const mausolee = (k, x, z, s, o = {}) => { const a = { c: '#a2aec0', c2: '#d6deea' }; k.push(x, 0, z, -Math.PI / 2, s); for (let i = 0; i < 3; i++) k.boite(0, i * 0.28, 0, 6.4 - i * 0.7, 0.3, 5.4 - i * 0.7, a); k.boite(0, 0.84, -0.4, 4, 3, 3, { ...a, m: M.moellon }); for (let i = 0; i < 4; i++) P.colonne(k, (i - 1.5) * 1.25, 0.84, 1.7, 3, 0.24, { c: '#c6d0de', cc: '#e2e8f0' }); k.boite(0, 3.84, 0.2, 5, 0.5, 4.2, a); if (o.dome) { k.cyl(0, 4.3, 0, 1.7, 0.7, 14, { ...a, m: M.moellon }); k.add(G.sphere(14, 5, 0.5), 0, 5, 0, { sx: 1.75, sy: 1.5, sz: 1.75, c: '#4f9a94', c2: '#a0dccc', m: M.cannelure }); k.cone(0, 6.4, 0, 0.12, 0.8, 5, { c: '#c9b06a' }); } else k.add(G.toit(), 0, 4.34, 0.2, { sx: 5.3, sy: 1.4, sz: 4.4, c: '#6c7f98', c2: '#a8b8cc', m: M.uni }); k.boite(0, 0.84, 1.12, 1.1, 2, 0.08, { c: SP, g: 0.55 }); k.halo(0, 1.9, 1.6, 4, SP, 1, 0.1); k.pop(); };
const v2 = [
  lieu((k, c) => { mausolee(k, c.hw + 5.4, 0, 1, { dome: true }); for (const z of [-7.8, 7.8]) { k.boite(c.hw + 3, 0, z, 1.8, 0.5, 1.8, { c: PI1, c2: PI2 }); P.ange(k, c.hw + 3, 0.4, z, 0.9, { ry: -Math.PI / 2, c: '#aab6c8', c2: '#dce4ee' }); } }),
  lieu((k, c) => { mausolee(k, c.hw + 5.2, -5, 0.85, {}); P.tombe(k, c.hw + 3.4, 0, 5, 1.8, 2, { ry: 0, c: '#a2aec0', c2: '#d6deea' }); for (const z of [2, 8]) P.cypres(k, c.hw + 3.2, 0, z, 1.2, CYP); mausolee(k, c.hw + 10, 6, 0.95, { dome: true }); }),
  lieu((k, c) => { for (let i = 0; i < 5; i++) P.colonne(k, c.hw + 2.8, 0, -8.8 + i * 4.4, 2.8, 0.34, { c: '#b4c0d0', cc: '#dce4ee' }); k.boite(c.hw + 2.8, 2.7, 0, 1.2, 0.5, 19.6, { c: '#a2aec0', c2: '#d6deea', m: M.moellon }); for (let i = 0; i < 4; i++) P.tombe(k, c.hw + 5, 0, -6.6 + i * 4.4, 1.2, 3, { ry: 0, c: '#9aa6ba', c2: '#ccd6e2' }); mausolee(k, c.hw + 9.4, 0, 0.9, {}); }),
];
const buis = (k, x, z, w, l) => k.add(G.boite(0.1), x, 0, z, { sx: w, sy: 0.8, sz: l, c: '#4a8058', c2: '#8fc07a', top: '#a4d08a', m: M.feuille, k: 1.3 });
const v3 = [
  lieu((k, c) => { for (const [d, z, s] of [[2.6, 9, 1.1], [2.6, 4.6, 1.25], [2.6, 0.2, 1.2], [2.6, -4.2, 1.3], [2.6, -8.6, 1.1], [7.4, 6, 1.7], [8, -2, 1.8]]) P.cypres(k, c.hw + d, 0.05, z, s, CYP); tombes(k, c, 8, 3.8, 7, '#a4c884'); }),
  lieu((k, c) => { k.cyl(c.hw + 4, 0, 0, 2.1, 0.6, 14, { c: PI1, c2: PI2, m: M.moellon }); k.cyl(c.hw + 4, 0.56, 0, 1.8, 0.06, 14, { c: '#6fd0cc', g: 0.12 }); P.ange(k, c.hw + 4, 0.5, 0, 0.95, { ry: -Math.PI / 2, c: '#aab6c8', c2: '#dce4ee' }); for (const [a, b] of [[2.8, 6], [6, 6], [2.8, -6], [6, -6]]) { buis(k, c.hw + a, b, 2.2, 3.4); P.cypres(k, c.hw + a, 0.4, b, 0.9, CYP); } saulePleur(k, c.hw + 8.4, 0.2, 1, 1.4); }),
  lieu((k, c) => { P.crypte(k, c.hw + 4.6, 0, -4, 0.95, { ry: -Math.PI / 2, lueur: CIR, top: '#a4c884', c: '#9aa6ba', c2: '#ccd6e2' }); saulePleur(k, c.hw + 3.6, 0, 5.4, 1.05); tombes(k, c, 5, 2, 2.8, '#a4c884'); buis(k, c.hw + 2.6, 10, 2, 2.6); P.feuillu(k, c.hw + 8, 0.2, 2, 1.6, SAULE); }),
];
function saulePleur(k, x, y, z, s) { k.poutre(x, y, z, x + 0.2 * s, y + 2.4 * s, z, 0.3 * s, 7, { ...NOIR, m: M.ecorce, k2: 0.6 }); k.add(G.roche(2, 1, 0.18, true), x + 0.2 * s, y + 3 * s, z, { sx: 1.5 * s, sy: 0.85 * s, sz: 1.5 * s, ...SAULE, m: M.feuille, sh: [0.5, 1.1] }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, d = (1.05 + k.rng() * 0.4) * s, l = (1.7 + k.rng() * 0.9) * s; k.add(G.cyl(3, 0), x + 0.2 * s + Math.sin(a) * d, y + 3 * s, z + Math.cos(a) * d, { sx: 0.24 * s, sy: -l, sz: 0.08 * s, ry: a, c: '#b0cc94', c2: '#7ba082', ag: 0.16 }); } }
// ---- lointain ----
function lointain(k, c) {
  const r = k.rng, v = c.v; k.voile = 0.68; chaine(k, -200, -9, 7, 95, 25, 24, { c: '#5b6678', c2: '#939eae' });
  k.voile = 0.5; for (let i = 0; i < 9; i++) { const x = -64 + i * 16 + r() * 5; k.push(x, -6, -172, 0, 2.6 + r()); mausoleeFace(k, i % 2); k.pop(); }
  k.voile = 0.36; for (let i = 0; i < 24; i++) { const x = (r() - 0.5) * 100; if (Math.abs(x) < 8) continue; if (i % 3) P.cypres(k, x, -4, -144 + r() * 10, 3.2 + r() * 1.4, CYP); else P.arbreMort(k, x, -4, -140 + r() * 10, 4 + r() * 1.5, { ...NOIR, prof: 1 }); }
  k.voile = 0.24;
  if (v === 0) { P.tourCarree(k, 0, -5, -142, 6, 17, { c: PI1, cc: PI2, toit: '#454e60', toit2: '#7a8496', ht: 12 }); k.boite(0, -5, -146, 11, 11, 16, { c: PI1, c2: PI2, m: M.moellon, k: 0.6 }); for (const s of [-1, 1]) P.tourCarree(k, s * 7, -5, -140, 2.6, 11, { c: PI1, cc: PI2, toit: '#454e60', toit2: '#7a8496', ht: 6 }); k.add(G.cyl(14, 1), 0, 6.6, -138.8, { sx: 1.7, sy: 0.3, sz: 1.7, rx: Math.PI / 2, c: SP, g: 0.7 }); }
  if (v === 1) { P.crane(k, 0, -1.2, -142, 11.5, { oeil: SP, fin: 1 }); for (const s of [-1, 1]) { k.halo(s * 2.4, 7.8, -132, 7, SP, 2); P.tourCarree(k, s * 15, -5, -138, 4, 15, { c: PI1, cc: PI2, toit: '#454e60', toit2: '#7a8496', ht: 8 }); k.boite(s * 11, -5, -139, 6, 8, 2, { c: OSC, c2: OSC2, m: M.os, k: 0.4 }); } }
  if (v === 2) { k.push(0, -4, -140, 0, 4); mausoleeFace(k, 1); k.pop(); for (const s of [-1, 1]) P.tombe(k, s * 17, -4, -132, 7, 2, { ry: 0, c: '#959daa', c2: '#c0c7d1' }); }
  if (v === 3) { P.ange(k, 0, -4, -138, 7.5, { c: '#9aa2ae', c2: '#d6dbe2' }); for (const s of [-1, 1]) { saulePleur(k, s * 13, -4, -132, 4.4); for (let i = 0; i < 3; i++) P.cypres(k, s * (20 + i * 5), -4, -132, 4, CYP); } }
}
function mausoleeFace(k, dome) { k.push(0, 0, 0, Math.PI / 2); mausolee(k, 0, 0, 1, { dome }); k.pop(); }
const spectre = (k, x, z) => { k.add(G.boite(0.1), x, 0, z, { sx: 1.05, sy: 1.3, sz: 1.05, c: PI1, c2: PI2, m: M.moellon }); k.cyl(x, 1.3, z, 0.24, 0.42, 6, { c: SP, g: 0.9, sh: [1, 1] }); k.cone(x, 1.72, z, 0.4, 0.4, 6, { c: FER, c2: '#7a88a4' }); k.halo(x - 0.15, 1.5, z, 2.8, SP, 1, 0.03); };
const cranes = (k, x, z, i) => { k.boite(x, 0, z, 1.1, 1.1, 1.1, { c: OSC, c2: OSC2, m: M.os }); if (i % 2) { P.crane(k, x, 1.08, z, 0.8, { ry: -1.2, oeil: SP }); k.halo(x - 0.4, 1.5, z, 2.2, SP, 1, 0.03); } else k.add(G.cyl(4, 0, true), x, 1.1, z, { sx: 0.85, sy: 0.5, sz: 0.85, ry: Math.PI / 4, c: OSC2 }); };
const vasque = (k, x, z) => { k.add(G.boite(0.12), x, 0, z, { sx: 1.2, sy: 1.05, sz: 1.2, c: PI1, c2: PI2, m: M.moellon }); P.brasero(k, x, 0.85, z, 0.85, { c: FER, lum: '#4fe0c0', lum2: '#e0fff4' }); };
const urne = (k, x, z) => { k.boite(x, 0, z, 0.95, 0.95, 0.95, { c: PI1, c2: PI2, m: M.moellon }); k.add(G.tour('urne', [[0.12, 0], [0.16, 0.1], [0.3, 0.35], [0.3, 0.5], [0.2, 0.62], [0.26, 0.7]], 9), x, 0.95, z, { s: 1.4, c: '#c0cada', c2: '#e6ecf4' }); for (let i = 0; i < 6; i++) k.boule(x + Math.sin(i) * 0.24, 1.95 + (i % 2) * 0.12, z + Math.cos(i) * 0.24, 0.16, { n: 4, c: i % 2 ? '#fbeef8' : '#dca4e0' }); k.halo(x - 0.2, 1.9, z, 2.2, CIR, 1, 0.03); };
export const necropole = {
  vallee: { y0: -2, y1: -8, f: 0 }, fluide: { type: 'brume', y: -1.4, rive: false, c: ['#8fb0b8', '#c4dcdc', '#e4f4f0'] },
  lointain, ciel: cielNuages({ n: 5, lune: 30, ly: 25, lx: 9, cl: '#e9f6e8', a: 0.8 }),
  brume: { n: 3, d0: 3.5, d1: 13, y: 0.4, dy: 0.7, t: 8, ap: 0.3, c: '#dff4ee', a: 0.26 },
  part: { jour: PART.poussiere(40, ['#dff0e0']), crepuscule: PART.lucioles(40, ['#ffd98a', '#a9ffd8']), nuit: PART.lucioles(80, ['#7ff0d0', '#c4ffe8']), tempete: PART.pluie(270) },
  variantes: [
    { bords: [B.ferronnerie(PIE, { fer: FER, pointe: '#c4d0e0', acc: spectre })], flancs: v0, sol: { motif: { type: 'dalle', s: 14 / 3, sz: 2.8, dec: 2 }, per: [14, 11.2], c: ['#c3c9d0', '#bac1c9', '#cbd0d6'], joint: '#8c98a4', jl: 0.026, biseau: 0.1, ecart: 0.08, fissures: 5, plaque: [0.74, 0.88, 0.8, 0.3], plaqueC: '#a8c49c' }, decals: [{ cel: DEC.touffe, c: '#a8c49c', a: 0.9, s: 0.9 }, { cel: DEC.feuilles, c: '#b8a884', a: 0.7, s: 1.1 }] },
    { bords: [B.pierresSeches({ c: '#c4bb9e', cc: '#f2ead2' }, { haut: 0.4, acc: cranes })], flancs: v1, sol: { motif: { type: 'opus', l0: 2, l1: 3.4, h: [2.4, 2] }, per: [12, 13.2], c: ['#cfc8b6', '#c7c0ac', '#d7d1c0'], joint: '#a0967e', jl: 0.026, biseau: 0.1, fissures: 6 }, decals: [{ cel: DEC.os, c: '#f8f2de', a: 0.95, s: 1.1 }] },
    { bords: [B.margelle(PIE, { h: 0.85, lisse: 0.16, acc: vasque })], flancs: v2, sol: { motif: { type: 'dalle', s: 2.8 }, per: [8.4, 8.4], c: ['#c8d0dc', '#c0c9d6', '#d0d7e2'], joint: '#8fa0b4', jl: 0.022, relief: 0.6, marbre: '#aebacb', bande: 0.8, bandeC: '#a4b6c6', filetC: '#6fb8a8' } },
    { bords: [B.haie(PIE, { c: '#3f7a52', c2: '#7fb870', top: '#96cc80', acc: urne })], flancs: v3, sol: { motif: { type: 'cellules', n: 8, dist: 0.04 }, per: [12, 12], c: ['#c8ccbe', '#c0c5b4', '#d1d4c8'], joint: '#96a68a', jl: 0.03, relief: 0.8, plaque: [0.7, 0.84, 0.9, 0.34], plaqueC: '#a8cc94' }, decals: [{ cel: DEC.petales, c: '#ecc4ee', a: 0.95, s: 1.3 }, { cel: DEC.touffe, c: '#a8c894', a: 0.9, s: 0.9 }] },
  ],
};
