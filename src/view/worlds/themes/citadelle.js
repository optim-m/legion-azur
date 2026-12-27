// Monde 10 — Citadelle Carmin : dalles d'ivoire, toits rouges et or.
// Variantes : 0 cour aux bannières, 1 colonnade des gardes, 2 remparts au-dessus des douves de lave, 3 avenue du trône.
import { G, MAT as M } from '../kit.js';
import { DEC } from '../textures.js';
import * as P from '../props.js';
import * as B from '../bords.js';
import { cielNuages, chaine, PART } from './commun.js';

const CA = '#b8242f', CA2 = '#e8514c', OR = '#e2b04a', OR2 = '#ffe08e', NO = '#6a5c66', FEU = '#ffa24a', IV = '#e2d4c4', IV2 = '#fbf2e4';
const MU = { c: '#a88e86', c2: '#d0b8ac', m: M.moellon }, CC = '#e8d6c6', TO = { toit: '#b02c32', toit2: '#ea6450' };
const TR = { c: '#a88e86', cc: CC, m: M.moellon, ...TO };
const pavage = [{ d: 0.9, y: -0.1, c: '#d0bba8', m: M.pave }, { d: 6, y: 0, c: '#c4ae9c', m: M.pave }, { d: 28, y: 0, c: '#b09c8e', m: M.pave }];
const parois = [{ d: 0.8, y: -0.1, c: '#a88e86', m: M.moellon }, { d: 1.5, y: -0.4, c: '#a88e86', m: M.moellon }, { d: 1.7, y: -4, c: '#7a5c56', m: M.moellon }];
const flamme = (k, x, y, z, s) => { k.cyl(x, y, z, 0.22 * s, 0.28 * s, 8, { c: OR, c2: OR2, k2: 1.8 }); for (let j = 0; j < 3; j++) k.add(G.cyl(5, 0), x + Math.sin(j * 2.1) * 0.13 * s, y + 0.2 * s, z + Math.cos(j * 2.1) * 0.13 * s, { sx: 0.17 * s, sy: (0.55 + j * 0.14) * s, sz: 0.17 * s, c: '#ff8a30', c2: '#ffe08a', g: 1.1, ag: 0.14 }); };
// ---- flancs ----
const cour = (plus) => (k, c) => { c.terrain(k, pavage, { amp: 0, ns: 4, libre: true }); plus(k, c); };
function muraille(k, x, z, l, h, o = {}) { k.push(x, 0, z); k.boite(0, 0, 0, 1.6, h, l, { ...MU, k: 0.8, sh: [0.66, 1] }); k.boite(-0.1, h, 0, 2, 0.24, l, { c: CC }); const n = Math.round(l / 1.7); for (let i = 0; i < n; i++) k.boite(-0.6, h + 0.24, (i + 0.5) * l / n - l / 2, 0.5, 0.6, l / n * 0.58, { ...MU }); if (o.ban) for (let i = 0; i < o.ban; i++) P.drapeau(k, -0.88, h - 0.4, (i + 0.5) * l / o.ban - l / 2, 1.3, h * 0.72, CA, { ry: -Math.PI / 2 }); k.pop(); }
function caserne(k, x, z, l) { P.maison(k, x, 0, z, 4, 2.6, l, { c: '#d8c2ae', m: M.moellon, toit: TO.toit, toit2: TO.toit2, chem: true }); }
const canon = (k, x, y, z, ry, s) => { k.push(x, y, z, ry, s); k.boite(0, 0.2, 0, 0.6, 0.35, 1.4, { c: '#7b5836', m: M.planche }); k.push(0, 0.72, 0.1, 0, 1, Math.PI / 2 - 0.2); k.cyl(0, -0.8, 0, 0.27, 1.9, 10, { c: '#6d7480', c2: '#a8b0bc', k2: 0.75 }); k.cyl(0, 1.02, 0, 0.26, 0.14, 10, { c: OR }); k.cyl(0, -0.3, 0, 0.29, 0.1, 10, { c: OR }); k.pop(); for (const u of [-0.4, 0.4]) k.add(G.cyl(10, 1), u, 0.38, 0.1, { sx: 0.38, sy: 0.12, sz: 0.38, rz: Math.PI / 2, c: '#5d4229' }); k.pop(); };
const ROUGE = { c: '#cc5a50', cc: OR }, GARDE = { c: '#cdbcac', c2: IV2, cape: '#c03a3c', casque: OR, or: OR, lame: '#eef1f4' }, IDOLE = { c: '#d8b062', c2: '#ffecb4', cape: '#c03a3c', casque: OR, or: OR, lame: '#eef1f4', yeux: '#ffb35a' };
const v0 = [
  cour((k, c) => { muraille(k, c.hw + 5.4, 0, 24, 2.8, { ban: 3 }); for (const z of [4.4, 1]) canon(k, c.hw + 2.8, 0, z, -Math.PI / 2, 1.3); for (let i = 0; i < 4; i++) k.boule(c.hw + 2.4 + (i % 2) * 0.4, 0.22 + (i > 2 ? 0.32 : 0), -1.6 + (i % 3) * 0.4, 0.24, { n: 7, c: '#5d6470', c2: '#8d95a2' }); P.tour(k, c.hw + 5, 0, -8.6, 1.5, 4.4, { ...TR, ht: 2.8 }); P.tente(k, c.hw + 2.9, 0, 8.6, 1.3, { ry: 1.57, c: CA, c2: CA2, fanion: OR }); }),
  cour((k, c) => { caserne(k, c.hw + 4.4, 0, 9); for (const [z, a] of [[-8.4, 0], [8, 1]]) P.tente(k, c.hw + 3.2, 0, z, 1.4, { ry: 1.57, c: a ? CA : '#ecdcc4', c2: a ? CA2 : IV2, fanion: OR }); muraille(k, c.hw + 9, 0, 24, 4, { ban: 2 }); for (let i = 0; i < 3; i++) P.caisse(k, c.hw + 1.9, 0, -5 + i * 1.05, 0.85); }),
  cour((k, c) => { P.tourCarree(k, c.hw + 4.8, 0, 0, 3, 4.6, { ...TR, ht: 3.4, banniere: CA }); muraille(k, c.hw + 5.8, -7.6, 8.6, 2.8, { ban: 1 }); muraille(k, c.hw + 5.8, 7.6, 8.6, 2.8, { ban: 1 }); for (const z of [5, 6.2]) P.fut(k, c.hw + 2.2, 0, z, 0.9); P.brasero(k, c.hw + 2.4, 0, -4.4, 1.3); P.statue(k, c.hw + 3, 0, -8.6, 0.9, { ry: -Math.PI / 2, ...GARDE }); }),
];
const v1 = [
  cour((k, c) => { for (let i = 0; i < 5; i++) P.colonne(k, c.hw + 2.9, 0, -9.6 + i * 4.8, 3.2, 0.46, ROUGE); k.boite(c.hw + 2.9, 3.1, 0, 1.5, 0.55, 24, { c: IV, c2: IV2, jit: 0 }); k.boite(c.hw + 5.4, 0, 0, 1.2, 3.6, 24, { c: IV, c2: IV2, m: M.moellon, k: 0.8, jit: 0 }); k.boite(c.hw + 5.4, 3.6, 0, 1.5, 0.25, 24, { c: OR, jit: 0 }); for (let i = 0; i < 4; i++) P.drapeau(k, c.hw + 4.7, 3.3, -7.2 + i * 4.8, 1.5, 2.4, CA, { ry: -Math.PI / 2 }); caserne(k, c.hw + 9.4, 0, 20); }),
  cour((k, c) => { k.cyl(c.hw + 4.2, -0.1, 0, 2.6, 0.35, 16, { c: IV, c2: IV2 }); P.statue(k, c.hw + 4.2, 0.2, 0, 1.45, { ry: -Math.PI / 2, ...IDOLE }); for (const z of [-3.6, 3.6]) P.brasero(k, c.hw + 2.8, 0, z, 1.3); for (const z of [-8, 8]) P.statue(k, c.hw + 3, 0, z, 1, { ry: -Math.PI / 2, ...GARDE }); muraille(k, c.hw + 8, 0, 24, 3.6, { ban: 4 }); }),
  cour((k, c) => { for (let i = 0; i < 5; i++) k.boite(c.hw + 2.4 + i * 0.7, 0, 0, 0.72, 0.3 + i * 0.3, 9, { c: IV, c2: IV2 }); k.boite(c.hw + 2.7, 0.62, 0, 1.6, 0.04, 2.6, { c: CA, rz: 0.4 }); k.boite(c.hw + 7.4, 0, 0, 4, 1.7, 9.4, { c: IV, c2: IV2, m: M.moellon }); P.tour(k, c.hw + 7, 1.5, 0, 1.7, 3.4, { ...TR, ht: 3, fanion: OR }); for (const z of [-7.8, 7.8]) P.tourCarree(k, c.hw + 4, 0, z, 2.2, 3.4, { ...TR, ht: 2.6, banniere: CA }); }),
];
const douve = (plus) => (k, c) => { c.terrain(k, parois, { amp: 0, ns: 4, libre: true }); plus(k, c); };
const YL = -3.4, NOIR = { c: '#6e6066', c2: '#a89a98' };
const v2 = [
  douve((k, c) => { P.tour(k, c.hw + 5.4, YL - 1, 0, 1.9, 6.6, { ...TR, ht: 3.4, fanion: OR }); k.boite(c.hw + 2.6, -0.5, 0, 3.4, 0.4, 1.7, MU); for (const s of [-0.75, 0.75]) k.boite(c.hw + 2.6, -0.1, s, 3.2, 0.4, 0.2, { c: CC }); P.pic(k, c.hw + 4.6, YL, 8, 1.3, 3.4, NOIR); P.pic(k, c.hw + 7, YL, -7.4, 1.6, 3.8, NOIR); }),
  douve((k, c) => { muraille(k, c.hw + 6.4, 0, 24, 1.6, { ban: 0 }); k.boite(c.hw + 6.4, YL - 1, 0, 1.6, 4.4, 24, { ...MU, jit: 0 }); for (const z of [-5, 2, 8]) { k.add(G.drap(2, 5, 0), c.hw + 5.5, 0.6, z, { ry: -Math.PI / 2, sx: 1.6, sy: 4, sz: 2, c: '#ff8a2c', c2: '#ffbc50', g: 1.1, m: M.lave }); k.halo(c.hw + 5, YL + 1, z, 4, '#ff7a2a', 2); } P.tour(k, c.hw + 6.6, YL - 1, -9.6, 1.6, 6.6, { ...TR, ht: 2.8 }); }),
  douve((k, c) => { for (const [d, z, s] of [[3.6, 5, 0.9], [5.4, -2, 1.25], [3.8, -8, 0.85]]) { P.pic(k, c.hw + d, YL, z, 1.3 * s, 3.6 * s, NOIR); k.add(G.cyl(12, 1), c.hw + d, YL + 0.03, z, { sx: 1.6 * s, sy: 0.03, sz: 1.6 * s, c: '#ffc460', g: 0.8 }); } P.tour(k, c.hw + 7.4, YL - 1, 2, 1.7, 6.2, { ...TR, ht: 3 }); }),
];
const vitrail = ['#ff8a4a', '#ffd06a', '#ff6a5a', '#ffd06a'];
const nef = (k, x, z) => { k.push(x, 0, z, -Math.PI / 2, 0.82); k.boite(0, 0, -2, 9, 3.6, 4, { c: IV, c2: IV2, m: M.moellon }); k.add(G.toit(), 0, 3.6, -2, { sx: 4.4, sy: 2.4, sz: 9.4, ry: Math.PI / 2, c: TO.toit, c2: TO.toit2, m: M.tuile }); for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 2.2; k.add(G.extrude('vitrail', [[-0.45, 0], [0.45, 0], [0.45, 1.9], [0.25, 2.5], [0, 2.8], [-0.25, 2.5], [-0.45, 1.9]], 0.08), u, 0.6, 0.04, { c: vitrail[i], c2: '#fff0b0', g: 0.45 }); k.boite(u + 1.1, 0, 0.3, 0.5, 3.2, 0.8, { c: CC, c2: IV2, m: M.moellon }); k.cone(u + 1.1, 3.2, 0.3, 0.32, 1.1, 4, { c: OR, plat: 1 }); } k.halo(0, 2, 1.2, 6, FEU, 1, 0.05); k.pop(); };
const v3 = [
  cour((k, c) => { nef(k, c.hw + 3.4, 0); for (const z of [-8.2, 8.2]) P.tourCarree(k, c.hw + 4, 0, z, 2.4, 4.4, { ...TR, ht: 3.4, banniere: CA }); }),
  cour((k, c) => { for (let i = 0; i < 3; i++) { const z = -8 + i * 8; k.add(G.boite(0.06), c.hw + 3, 0, z, { sx: 1.8, sy: 0.8, sz: 1.8, c: NO, c2: '#94848e' }); k.add(G.cyl(4, 0.6, true), c.hw + 3, 0.8, z, { sx: 0.75, sy: 3, sz: 0.75, ry: Math.PI / 4, c: '#e8bc60', c2: '#fff0c0', m: M.moellon, k: 0.7 }); k.add(G.cyl(4, 0, true), c.hw + 3, 3.8, z, { sx: 0.48, sy: 0.7, sz: 0.48, ry: Math.PI / 4, c: CA, c2: CA2 }); } for (const z of [-4, 4]) P.statue(k, c.hw + 3, 0, z, 0.95, { ry: -Math.PI / 2, ...GARDE }); muraille(k, c.hw + 6.4, 0, 24, 3.2, { ban: 5 }); }),
  cour((k, c) => { for (const z of [-5, 5]) P.statue(k, c.hw + 3.8, 0, z, 1.35, { ry: -Math.PI / 2, ...IDOLE }); k.boite(c.hw + 5.4, 0, 0, 2, 3.6, 5, { c: IV, c2: IV2, m: M.moellon }); P.drapeau(k, c.hw + 4.34, 3.4, 0, 2.6, 3, CA, { ry: -Math.PI / 2 }); muraille(k, c.hw + 7, 0, 24, 3.2, {}); for (const z of [-9.4, 9.4]) P.brasero(k, c.hw + 2.6, 0, z, 1.3); }),
];
// ---- lointain : forteresse géante étagée ----
function forteresse(k, x, y, z, s, v) {
  const m = { ...MU, k: 0.4 }; k.push(x, y, z, 0, s);
  const T = (tx, tz, r, h, ht, o) => P.tour(k, tx, 0, tz, r, h, { ...TR, ht, ...o });
  k.boite(0, 0, 0, 46, 7, 4, m); for (let i = 0; i < 24; i++) k.boite((i - 11.5) * 1.95, 7, 1.9, 1.1, 0.9, 0.7, { c: CC }); k.boite(0, 6.7, 0, 46.4, 0.35, 4.4, { c: CC });
  for (const u of [-1, 1]) { T(u * 23, 1, 2.6, 11, 5); T(u * 13.5, 1, 2, 10, 4); T(u * 5, 1.4, 1.9, 11, 4.6, { fanion: OR }); T(u * 17, -7, 2.4, 17, 6); T(u * 8.6, -8, 2.2, 21, 7); for (const a of [9.2, 18.2]) P.drapeau(k, u * a, 6.2, 2.2, 1.9, 4.8, CA, {}); }
  k.boite(0, 0, 1.6, 7.6, 8.6, 2.4, m); k.add(G.extrude('porteogive', [[-0.45, 0], [0.45, 0], [0.45, 1.1], [0.3, 1.45], [0, 1.65], [-0.3, 1.45], [-0.45, 1.1]], 0.06), 0, 0, 2.86, { s: 3.6, c: '#5a3030', g: 0 }); for (let i = 0; i < 5; i++) k.boite((i - 2) * 0.6, 0, 3, 0.12, 4.6, 0.12, { c: OR });
  k.boite(0, 0, -8, 24, 12, 7, m); k.boite(0, 12, -8, 24.4, 0.4, 7.4, { c: CC }); k.boite(0, 12, -9, 14, 7, 5.6, m); k.add(G.toit(), 0, 19, -9, { sx: 6.4, sy: 4.6, sz: 14.6, ry: Math.PI / 2, c: TO.toit, c2: TO.toit2, m: M.tuile, k: 0.5 });
  P.tourCarree(k, 0, 12, -9, 5, 17, { ...TR, ht: v === 3 ? 13 : 9 }); for (const u of [-1, 1]) P.tour(k, u * 4.4, 14, -7, 1.3, 11, { ...TR, ht: 5 }); k.boite(0, 13, -6.1, 5, 4.4, 0.2, { c: '#ff9a4a', c2: '#ffe08a', g: 0.8 });
  P.drapeau(k, 0, 27, -6.3, 3, 8, CA, {}); k.halo(0, 15, -4, 22, FEU, 2); k.pop();
}
function lointain(k, c) {
  const r = k.rng, v = c.v; k.voile = 0.62; chaine(k, -204, -10, 7, 96, 26, 38, { c: '#8a7480', c2: '#c4aca8' });
  k.voile = 0.46; for (let i = 0; i < 9; i++) { const x = -68 + i * 17 + r() * 5; P.tour(k, x, -8, -178, 3 + r() * 1.4, 20 + r() * 12, { ...TR, ht: 9 }); k.boite(x + 7, -8, -179, 14, 13, 3, { ...MU, k: 0.4 }); }
  k.voile = 0.24; forteresse(k, 0, -6, -146, [1, 1.05, 0.95, 1.12][v], v);
  if (v === 2) for (const s of [-1, 1]) { k.add(G.drap(2, 4, 0), s * 9, 1, -141, { sx: 3, sy: 9, sz: 3, c: '#ff7a24', c2: '#ffa83c', g: 1.1, m: M.lave, k: 0.5 }); k.halo(s * 9, -5, -136, 16, '#ff7a2a', 2); }
}
const etendard = (k, x, z) => { B.pile({ c: '#a88e86', cc: CC, toit: TO.toit, toit2: TO.toit2 }, 1.2)(k, x, z); P.drapeau(k, x - 0.68, 1.15, z, 0.8, 1.1, CA, { ry: -Math.PI / 2, dz: 0 }); };
const torchere = (k, x, z) => { k.add(G.boite(0.1), x, 0, z, { sx: 1.1, sy: 1.2, sz: 1.1, ...MU, top: CC }); flamme(k, x, 1.2, z, 1.4); k.halo(x - 0.2, 1.8, z, 3.2, FEU, 1, 0.03); };
const veilleur = (k, x, z) => P.statue(k, x, 0.3, z, 0.62, { ry: -Math.PI / 2, ...GARDE });
const DALLE = { motif: { type: 'dalle', s: 2.8 }, per: [8.4, 8.4], jl: 0.022, biseau: 0.09 };
export const citadelle = {
  vallee: { y0: -2, y1: -8, f: 0 }, lointain, fluide: null,
  ciel: cielNuages({ n: 5, teintes: { jour: '#fff0e6', crepuscule: '#ffb896', nuit: '#5f5a92', tempete: '#8b7a80' }, soleil: '#ff7a4a' }),
  part: { jour: PART.poussiere(40, ['#ffe2c0']), crepuscule: PART.braises(70), nuit: PART.braises(80), tempete: PART.pluie(280) },
  variantes: [
    { bords: [B.parapet({ c: '#a88e86', cc: CC }, { pasAcc: 8, acc: B.tour(etendard, torchere) })], flancs: v0, sol: { ...DALLE, c: ['#d9ccc0', '#d1c3b6', '#e0d5ca'], joint: '#a8968a', ecart: 0.08, taches: ['#c8b4a4', 0.25] } },
    { bords: [B.margelle({ c: IV, cc: IV2 }, { h: 0.55, lisse: 0.14, pasAcc: 8, acc: B.tour(veilleur, torchere) })], flancs: v1, sol: { motif: { type: 'dalle', s: 14 / 3, sz: 3.5, dec: 2 }, per: [14, 14], c: ['#ddd3c4', '#d6cbba', '#e4dbce'], joint: '#c8a058', jl: 0.022, relief: 0.6, marbre: '#cbb8a8', bande: 0.8, bandeC: '#ecdcc0', filetC: OR }, decals: [{ cel: DEC.petales, c: '#f08a84', a: 0.8, s: 1.2 }] },
    { bords: [B.parapet({ c: '#8f7a78', cc: '#c8b4aa' }, { h: 0.4, hm: 0.55, pas: 1.71, acc: B.tour(torchere, B.fanion(CA, 2.4)) })], flancs: v2, fluide: { type: 'lave', y: YL, rive: false, c: ['#7a3a30', '#ff7a24', '#ffcf5a'], voile1: 1.5 }, vallee: { y0: -1.2, y1: -4, f: 0.3, mel: 0.1, c: '#f08040', lueur: true }, sol: { motif: { type: 'opus', l0: 1.8, l1: 3.2, h: [2.2, 1.8, 2.4] }, per: [12, 12.8], c: ['#cfc4c0', '#c6bab6', '#d7cdc9'], joint: '#96847e', jl: 0.026, biseau: 0.1, fissures: 6 }, decals: [{ cel: DEC.cailloux, c: '#bcaea8', a: 0.8, s: 0.9 }] },
    { bords: [B.balustrade({ c: '#c8a89a', cc: IV2 }, { boule: OR2, pasAcc: 8, acc: B.tour(torchere, etendard) })], flancs: v3, sol: { ...DALLE, c: ['#e0d2c8', '#d8c9be', '#e6dad1'], joint: '#b49484', marbre: '#ccb0a6', bande: 0.8, bandeC: '#b4605a', filetC: OR } },
  ],
};
