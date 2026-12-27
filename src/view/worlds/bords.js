// Bords de route : une fabrique par matière. Chaque fabrique rend une pièce (k, c, len) continue d'un bout à l'autre du tronçon, côté droit, face intérieure vers x-.
// Hauteur modeste (0,6 à 1,3) : rien ne cache la route. Options communes : acc(k, x, z, i) pose un ornement tous les 12.
import { G, MAT as M } from './kit.js';
import * as P from './props.js';
const suite = (len, pas, f) => { const n = Math.max(1, Math.round(len / pas)), p = len / n; for (let i = 0; i < n; i++) f((i + 0.5) * p - len / 2, p, i); };
const ornements = (k, x, len, o) => { if (o.acc) suite(len, o.pasAcc || 12, (z, p, i) => o.acc(k, x, z, i)); };

// Parapet de pont : assise, mur, merlons (captures 3 et 5)
export const parapet = (m, o = {}) => (k, c, len) => {
  const x = c.hw + 0.5, h = o.h ?? 0.6; k.boite(c.hw + 0.4, -0.4, 0, 0.85, 0.54, len, { c: m.cc, sh: [0.8, 0.98], jit: 0 });
  P.creneaux(k, x + 0.12, len, h, 0.64, { ...m, pas: o.pas || 2, plein: 0.58, hm: o.hm ?? 0.5, saute: o.saute });
  ornements(k, x + 0.35, len, o);
};
// Bordure de pierre large et plate, chanfreinée, en longs blocs (captures 1 et 4)
export const margelle = (m, o = {}) => (k, c, len) => {
  const l = o.l || 1.15, h = o.h || 0.72, x = c.hw + 0.05 + l / 2; k.boite(x, -0.5, 0, l - 0.1, 0.6, len, { c: m.c, m: M.moellon, jit: 0, sh: [0.7, 0.8] });
  suite(len, o.pas || 4, (z, p) => k.add(G.boite(0.2), x, 0, z, { sx: l, sy: h, sz: p - 0.05, c: m.c, top: m.cc, seuil: 0.9, sh: [0.72, 1.02], jit: 0.06, m: o.m ?? M.uni }));
  if (o.lisse) k.add(G.boite(0.25), x + l * 0.18, h, 0, { sx: l * 0.42, sy: o.lisse, sz: len, c: m.c, top: m.cc, seuil: 0.9, jit: 0 });
  ornements(k, x, len, o);
};
// Mur de pierres sèches : deux assises de blocs inégaux (capture 7)
export const pierresSeches = (m, o = {}) => (k, c, len) => {
  const r = k.rng, x = c.hw + 0.5; k.boite(x, -0.4, 0, 0.8, 0.62, len, { c: m.c, sh: [0.6, 0.7], jit: 0 });
  let z = -len / 2; while (z < len / 2 - 0.05) { let l = 0.6 + r() * 0.65; if (len / 2 - z - l < 0.5) l = len / 2 - z; k.add(G.boite(0.24), x + (r() - 0.5) * 0.12, 0, z + l / 2, { sx: 0.86 + r() * 0.22, sy: 0.46 + r() * 0.2, sz: l - 0.04, c: m.c, top: m.cc, seuil: 0.45, m: M.roche, jit: 0.24, sh: [0.68, 1.02], ry: (r() - 0.5) * 0.1 }); if (r() < (o.haut ?? 0.55)) k.add(G.boite(0.26), x + (r() - 0.5) * 0.2, 0.46, z + l / 2, { sx: 0.6 + r() * 0.2, sy: 0.32 + r() * 0.16, sz: l * 0.86, c: m.c, top: m.cc, seuil: 0.45, m: M.roche, jit: 0.24, sh: [0.8, 1.04], ry: (r() - 0.5) * 0.24 }); z += l; }
  ornements(k, x + 0.2, len, o);
};
// Palissade de rondins dressés, taillés en pointe
export const palissade = (o = {}) => (k, c, len) => {
  const r = k.rng, x = c.hw + 0.42, h = o.h || 1; k.boite(x + 0.1, -0.3, 0, 0.7, 0.36, len, { c: o.pied || '#8a6a44', jit: 0 });
  suite(len, 0.6, (z) => { const hh = h * (0.86 + r() * 0.24); k.cyl(x + (r() - 0.5) * 0.08, 0, z, 0.27, hh, 6, { c: o.c || '#7d5834', c2: o.c2 || '#a77a48', m: M.ecorce, sh: [0.62, 1.05], jit: 0.2 }); k.cone(x, hh, z, 0.27, 0.34, 6, { c: o.t || '#d6ac70', c2: o.t2 || '#f0cf98', top: o.top }); });
  k.boite(x - 0.27, h * 0.5, 0, 0.12, 0.16, len, { c: '#6b4a2c', jit: 0 }); ornements(k, x + 0.4, len, o);
};
// Grumes couchées bout à bout, calées par des piquets
export const grumes = (o = {}) => (k, c, len) => {
  const r = k.rng, x = c.hw + 0.55, q = { c: o.c || '#7a5836', c2: o.c2 || '#8f6a42', top: o.top || '#b08a58', seuil: 0.35, m: M.ecorce, sh: [0.92, 1], jit: 0.16 };
  suite(len, 6, (z, p, i) => {
    for (const [dx, y, dz, R] of [[-0.12, 0.34, 0, 0.36], [0.5, 0.32, 0.4, 0.34], [0.18, 0.86, i % 2 ? 0.7 : -0.6, 0.3]]) { const l = p - 0.08 - (y > 0.5 ? 1.2 : 0); k.add(G.cyl(8, 0.94), x + dx, y, z + dz * (y > 0.5 ? 1 : 0) - l / 2, { sx: R, sy: l, sz: R, rx: Math.PI / 2, ...q }); for (const s of [-1, 1]) k.add(G.cyl(8, 1), x + dx, y, z + dz * (y > 0.5 ? 1 : 0) + s * l / 2, { sx: R * 0.9, sy: 0.02, sz: R * 0.9, rx: s * Math.PI / 2, c: '#e0b880', sh: [1, 1] }); }
    k.cyl(x - 0.5, 0, z - p / 2, 0.11, 1.05 + r() * 0.2, 6, { c: '#8a6238', c2: '#c79a62', m: M.ecorce });
  }); ornements(k, x + 0.7, len, o);
};
// Barrière de bois : poteaux et deux lisses, sur une longrine
export const barriere = (o = {}) => (k, c, len) => {
  const r = k.rng, x = c.hw + 0.38, h = o.h || 1.05, q = { c: o.c || '#8a6238', c2: o.c2 || '#b98a54', m: M.planche, jit: 0.12 };
  k.boite(x, -0.35, 0, 0.62, 0.5, len, { c: o.pied || '#9a7448', top: o.pied2 || '#b98f5e', m: M.planche, tour: 1, jit: 0 });
  suite(len, 2.4, (z) => { k.add(G.boite(0.12), x, 0, z, { sx: 0.3, sy: h * (0.96 + r() * 0.1), sz: 0.3, ...q, top: o.top || '#d8b07a', ry: (r() - 0.5) * 0.12 }); });
  for (const [y, e] of [[h * 0.78, 0.2], [h * 0.42, 0.16]]) suite(len, 8, (z, p, i) => k.boite(x - 0.12, y + (i % 2) * 0.03, z, 0.14, e, p + 0.1, { ...q, top: o.top || '#d8b07a', tour: 1 }));
  ornements(k, x + 0.4, len, o);
};
// Balustrade : socle, balustres, main courante
export const balustrade = (m, o = {}) => (k, c, len) => {
  const x = c.hw + 0.42, B = G.tour('bal', [[0.1, 0], [0.17, 0.16], [0.08, 0.36], [0.13, 0.56]], 6); k.boite(x, -0.4, 0, 0.8, 0.62, len, { c: m.c, top: m.cc, jit: 0 });
  suite(len, 0.8, (z, p, i) => { if (i % 5 === 0) { k.add(G.boite(0.1), x, 0.2, z, { sx: 0.62, sy: 0.92, sz: 0.62, c: m.c, top: m.cc }); if (o.boule && i % 10 === 0) k.boule(x, 1.3, z, 0.24, { n: 8, c: o.boule }); } else k.add(B, x, 0.2, z, { c: m.cc, sh: [0.72, 1] }); });
  k.add(G.boite(0.2), x, 0.76, 0, { sx: 0.56, sy: 0.18, sz: len, c: m.cc, jit: 0 }); ornements(k, x + 0.5, len, o);
};
// Garde-corps d'acier : poutre basse, montants, tube ; o.bande = liseré peint
export const acier = (o = {}) => (k, c, len) => {
  const x = c.hw + 0.45, q = { c: o.c || '#6d7883', c2: o.c2 || '#8e99a4', m: M.metal, jit: 0 }; k.add(G.boite(0.2), x, -0.1, 0, { sx: 0.9, sy: 0.62, sz: len, ...q, top: o.top || '#aeb8c0', seuil: 0.9 });
  if (o.bande) k.boite(x - 0.3, 0.5, 0, 0.16, 0.05, len, { c: o.bande, jit: 0 });
  suite(len, 3, (z) => k.boite(x + 0.1, 0.5, z, 0.2, 0.62, 0.24, q)); k.poutre(x + 0.1, 1.12, -len / 2, x + 0.1, 1.12, len / 2, 0.11, 6, { c: o.tube || '#c8d0d6', jit: 0 }); ornements(k, x + 0.4, len, o);
};
// Haie taillée dans un bac de pierre
export const haie = (m, o = {}) => (k, c, len) => {
  const x = c.hw + 0.55; k.add(G.boite(0.15), x, -0.2, 0, { sx: 1, sy: 0.5, sz: len, c: m.c, top: m.cc, seuil: 0.9, jit: 0 });
  suite(len, 4, (z, p, i) => { k.add(G.boite(0.2), x, 0.2, z, { sx: 0.8, sy: 0.72 + (i % 2) * 0.06, sz: p - 0.3, c: o.c || '#3f7a35', c2: o.c2 || '#7fb84a', top: o.top || '#8fc857', seuil: 0.9, m: M.feuille, k: 1.3, sh: [0.62, 1.04] }); }); ornements(k, x, len, o);
};
// Muret bas et grille de fer
export const ferronnerie = (m, o = {}) => (k, c, len) => {
  const x = c.hw + 0.45, f = o.fer || '#3d4456', h = o.h || 1.25; k.add(G.boite(0.16), x, -0.2, 0, { sx: 0.9, sy: 0.68, sz: len, c: m.c, top: m.cc, seuil: 0.9, jit: 0, m: M.uni });
  suite(len, 0.6, (z) => { k.cyl(x, 0.45, z, 0.045, h - 0.45, 4, { c: f }); k.cone(x, h, z, 0.1, 0.22, 4, { c: o.pointe || '#c9a23a' }); }); k.boite(x, h - 0.2, 0, 0.09, 0.09, len, { c: f, jit: 0 });
  suite(len, 6, (z) => { k.add(G.boite(0.1), x, 0, z, { sx: 0.8, sy: h + 0.05, sz: 0.8, c: m.c, top: m.cc, m: M.moellon }); k.add(G.cyl(4, 0, true), x, h + 0.05, z, { sx: 0.62, sy: 0.34, sz: 0.62, ry: Math.PI / 4, c: m.cc }); }); ornements(k, x + 0.3, len, o);
};
// Congère continue, coiffée de blocs de neige ou de glace
export const congere = (o = {}) => (k, c, len) => {
  const r = k.rng, x = c.hw + 0.7, q = { c: o.c || '#c4d8ea', c2: o.c2 || '#f6fbff', top: '#ffffff', seuil: 0.4, m: M.neige, sh: [0.78, 1.02], jit: 0.04 };
  k.boite(x + 0.2, -0.5, 0, 1.5, 0.62, len, { ...q, jit: 0 }); suite(len, 2, (z, p, i) => k.add(G.roche(i % 6, 1, 0.12, true), x + (r() - 0.5) * 0.16, 0.1, z, { sx: 0.72 + r() * 0.14, sy: 0.56 + r() * 0.24, sz: p * 0.72, ...q }));
  if (o.bloc) suite(len, 3.4, (z) => { if (r() < 0.7) k.add(G.boite(0.14), x + 0.35 + r() * 0.2, 0.2, z, { sx: 0.7 + r() * 0.3, sy: 0.7 + r() * 0.35, sz: 0.9 + r() * 0.5, ry: r() * 0.8 - 0.4, c: o.bloc, c2: o.bloc2 || '#e2f6ff', sh: [0.8, 1.05] }); }); ornements(k, x + 0.4, len, o);
};
// Rocs naturels en file serrée
export const rocs = (m, o = {}) => (k, c, len) => {
  const r = k.rng, x = c.hw + 0.7; k.boite(x + 0.1, -0.5, 0, 1.2, 0.64, len, { c: m.c, m: M.roche, sh: [0.7, 0.9], jit: 0 });
  suite(len, 1.6, (z, p, i) => k.add(G.roche(i % 6, 1, 0.26), x + (r() - 0.5) * 0.2, 0.16, z, { sx: 0.62 + r() * 0.16, sy: 0.5 + r() * (o.h ?? 0.34), sz: p * (0.62 + r() * 0.16), ry: r() * 0.5, c: m.c, c2: m.cc, top: m.top || m.cc, seuil: 0.5, m: M.roche, sh: [0.66, 1.04], jit: 0.16 })); ornements(k, x + 0.5, len, o);
};
// Orgues de basalte serrées
export const orgues = (m, o = {}) => (k, c, len) => {
  const r = k.rng, x = c.hw + 0.46; for (const [dx, h0] of [[0, 0.5], [0.62, 0.8]]) suite(len, 0.72, (z) => k.add(G.cyl(6, 0.96, true), x + dx, -0.5, z + (dx ? 0.36 : 0), { sx: 0.41, sy: 0.5 + h0 + r() * 0.4, sz: 0.41, c: m.c, c2: m.cc, top: m.top || m.cc, seuil: 0.8, m: M.uni, sh: [0.5, 1], jit: 0.16 })); ornements(k, x + 0.7, len, o);
};

// ---------- ornements ----------
export const pile = (m, h = 1.25) => (k, x, z) => { k.add(G.boite(0.1), x, -0.3, z, { sx: 1.3, sy: h + 0.3, sz: 1.3, c: m.c, top: m.cc, m: M.moellon }); k.add(G.boite(0.2), x, h, z, { sx: 1.5, sy: 0.2, sz: 1.5, c: m.cc }); k.add(G.cyl(4, 0, true), x, h + 0.2, z, { sx: 0.92, sy: 0.6, sz: 0.92, ry: Math.PI / 4, c: m.toit || m.cc, c2: m.toit2 || m.toit || m.cc }); };
export const lampe = (lum, h = 1.9, o = {}) => (k, x, z, i) => { if (!o.demi || i % 2 === 0) P.lanterne(k, x, 0.3, z, h, { lum, sol: 0.03, ...o }); };
export const fanion = (c, h = 2.6, o = {}) => (k, x, z) => P.banniere(k, x + 0.2, 0.2, z, h, 0.95, c, o);
export const tour = (...f) => (k, x, z, i) => f[i % f.length](k, x, z, 0); // alterne plusieurs ornements
