// Accessoires réutilisables par les thèmes. Chaque fonction ajoute sa géométrie à l'atelier k, base au sol.
import { G, MAT as M } from './kit.js';
const TAU = Math.PI * 2;

// ---------- végétation ----------
export function sapin(k, x, y, z, s = 1, o = {}) {
  const r = k.rng, c = o.c || '#1d4a34', c2 = o.c2 || '#3d7d4a', n = o.n || 3, h = (o.h || 3.4) * s, R = (o.r || 1.05) * s, dent = o.dent || 7;
  k.cyl(x, y, z, 0.13 * s, h * 0.3, 5, { c: '#4a3324', m: M.ecorce, k2: 0.8 });
  for (let i = 0; i < n; i++) { const f = i / n, rr = R * (1 - f * 0.72), hh = h * 0.92 / n * 1.55; k.add(G.jupe(dent), x, y + h * (0.16 + f * 0.7), z, { sx: rr, sy: hh, sz: rr, ry: r() * 6, rz: (r() - 0.5) * 0.06, c, c2, top: o.top, seuil: o.seuil ?? 0.5, m: M.feuille, k: 0.9, sh: [0.5, 1.1], ag: 0.035 * s * (i + 1) }); }
}
export function cypres(k, x, y, z, s = 1, o = {}) {
  k.cyl(x, y, z, 0.1 * s, 0.5 * s, 5, { c: '#3e2f24', m: M.ecorce });
  k.add(G.roche(Math.floor(k.rng() * 4), 1, 0.16, true), x, y + 1.9 * s, z, { sx: 0.48 * s, sy: 1.75 * s, sz: 0.48 * s, ry: k.rng() * 6, c: o.c || '#1c3b30', c2: o.c2 || '#47705a', top: o.top, m: M.feuille, sh: [0.5, 1.1], ag: 0.08 });
}
export function feuillu(k, x, y, z, s = 1, o = {}) {
  const r = k.rng, c = o.c || '#3f7a35', c2 = o.c2 || '#8dbd4e', h = (o.h || 1.7) * s, n = o.n || 4;
  k.cyl(x, y, z, 0.17 * s, h, 6, { c: o.tronc || '#5a3f2b', m: M.ecorce, k2: 0.65 });
  for (let i = 0; i < n; i++) { const a = i / n * TAU + r(), d = i === 0 ? 0 : 0.62 * s, rr = (i === 0 ? 1.02 : 0.72 + r() * 0.2) * s; k.add(G.roche(Math.floor(r() * 6), 1, 0.2, true), x + Math.sin(a) * d, y + h + (i === 0 ? 0.62 : 0.2 + r() * 0.4) * s, z + Math.cos(a) * d, { sx: rr, sy: rr * 0.82, sz: rr, ry: r() * 6, c, c2, top: o.top, m: M.feuille, sh: [0.48, 1.12], ag: 0.06 * s }); }
}
export function bouleau(k, x, y, z, s = 1, o = {}) {
  const r = k.rng, h = 3.1 * s; k.cyl(x, y, z, 0.11 * s, h, 6, { c: '#e4ddcf', m: M.ecorce, k2: 0.55, sh: [0.8, 1.05] });
  for (let i = 0; i < 4; i++) { const a = r() * 6.28, rr = (0.78 - i * 0.12) * s; k.add(G.roche(Math.floor(r() * 6), 1, 0.24, true), x + Math.sin(a) * 0.34 * s, y + h * (0.62 + i * 0.16), z + Math.cos(a) * 0.34 * s, { sx: rr, sy: rr * 0.86, sz: rr, ry: a, c: o.c || '#b9791f', c2: o.c2 || '#f0c04a', m: M.feuille, sh: [0.55, 1.12], ag: 0.07 * s }); }
}
export function arbreMort(k, x, y, z, s = 1, o = {}) { // branches effilées et tordues
  const r = k.rng, c = o.c || '#4a4038', c2 = o.c2 || '#6e6153', pmax = o.prof ?? 2;
  const br = (px, py, pz, ay, inc, l, ep, prof) => {
    const nx = px + Math.sin(ay) * Math.sin(inc) * l, ny = py + Math.cos(inc) * l, nz = pz + Math.cos(ay) * Math.sin(inc) * l, bout = prof >= pmax;
    k.poutre(px, py, pz, nx, ny, nz, ep, prof === 0 ? 7 : prof === 1 ? 5 : 3, { c, c2, m: M.ecorce, k2: bout ? 0 : 0.6, top: o.top, seuil: 0.35, sh: [0.75, 1] });
    if (bout) return; const n = prof === 0 ? 4 : 2, a0 = r() * 6; for (let i = 0; i < n; i++) br(nx, ny - (prof === 0 ? i * 0.12 * l : 0), nz, a0 + (i / n) * TAU + r() * 0.8, Math.min(1.35, 0.35 + (prof === 0 ? i * 0.16 : inc * 0.5) + r() * 0.45), l * (prof === 0 ? 0.85 - i * 0.07 : 0.72) * (0.85 + r() * 0.3), ep * (prof === 0 ? 0.6 - i * 0.05 : 0.6), prof + 1);
  };
  br(x, y, z, r() * 6, 0.05 + r() * 0.12, 1.3 * s, 0.2 * s, 0);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + r(); k.add(G.cyl(4, 0), x, y + 0.12 * s, z, { sx: 0.11 * s, sy: 0.75 * s, sz: 0.11 * s, rx: 1.85, ry: a, c, m: M.ecorce }); }
}
export function touffe(k, x, y, z, s = 1, o = {}) { // herbes en éventail
  const r = k.rng, n = o.n || 7; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.5, h = (0.45 + r() * 0.35) * s; k.add(G.cyl(3, 0), x + Math.sin(a) * 0.08 * s, y, z + Math.cos(a) * 0.08 * s, { sx: 0.05 * s, sy: h, sz: 0.022 * s, rx: 0.3 + r() * 0.45, ry: a, c: o.c || '#3f7032', c2: o.c2 || '#a4c555', sh: [0.6, 1.05], ag: 0.09 * s }); }
}
export function fougere(k, x, y, z, s = 1, o = {}) {
  const r = k.rng, n = 6; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.4; k.add(G.roche(i % 3, 0, 0.1, true), x + Math.sin(a) * 0.32 * s, y + 0.2 * s, z + Math.cos(a) * 0.32 * s, { sx: 0.1 * s, sy: 0.035 * s, sz: 0.4 * s, rx: -0.35 + r() * 0.2, ry: a, c: o.c || '#2f6a35', c2: o.c2 || '#6fae4a', m: M.feuille, k: 2, ag: 0.03 }); }
}
export function roseaux(k, x, y, z, s = 1, o = {}) {
  const r = k.rng, n = o.n || 6; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = r() * 0.34 * s, h = (1 + r() * 0.8) * s, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; k.add(G.cyl(3, 0.3), px, y, pz, { sx: 0.028 * s, sy: h, sz: 0.028 * s, rx: (r() - 0.5) * 0.24, rz: (r() - 0.5) * 0.24, c: o.c || '#5d6b34', c2: o.c2 || '#a5a655', ag: 0.09 * s }); if (i % 2 === 0) k.cyl(px, y + h * 0.82, pz, 0.065 * s, 0.32 * s, 5, { c: '#6b4022', ag: 0.09 * s, agb: 1 }); }
}
export function champignon(k, x, y, z, s = 1, o = {}) {
  k.cyl(x, y, z, 0.11 * s, 0.5 * s, 6, { c: '#d9ccb0', k2: 0.7, sh: [0.7, 1] });
  k.add(G.sphere(9, 4, 0.5), x, y + 0.4 * s, z, { sx: 0.4 * s, sy: 0.34 * s, sz: 0.4 * s, c: o.c || '#a8743a', c2: o.c2 || '#d9a55a', g: o.g || 0, sh: [0.6, 1.05] });
  if (o.pois !== false) for (let i = 0; i < 4; i++) { const a = i * 1.7; k.boule(x + Math.sin(a) * 0.22 * s, y + 0.64 * s, z + Math.cos(a) * 0.22 * s, 0.055 * s, { n: 4, c: '#f4ead2', g: (o.g || 0) * 1.4 }); }
}
export function souche(k, x, y, z, s = 1, o = {}) {
  k.cyl(x, y, z, 0.42 * s, 0.55 * s, 9, { c: '#5d4430', c2: '#7a5a3d', m: M.ecorce, k2: 0.86 }); k.cyl(x, y + 0.55 * s, z, 0.33 * s, 0.02, 9, { c: '#c9a26b' });
  for (let i = 0; i < 4; i++) k.add(G.cyl(4, 0), x, y + 0.14 * s, z, { sx: 0.13 * s, sy: 0.85 * s, sz: 0.13 * s, rx: 1.75, ry: i * 1.6 + 0.4, c: '#54402e', m: M.ecorce, top: o.top });
}
export function tronc(k, x, y, z, l, r0, ry, o = {}) { // tronc couché, axe selon z avant lacet
  k.push(x, y + r0 * 0.86, z, ry);
  k.add(G.cyl(9, 0.92), 0, 0, -l / 2, { sx: r0, sy: l, sz: r0, rx: Math.PI / 2, c: o.c || '#5f452f', c2: o.c2 || '#6e523a', top: o.top || '#6d8a3e', seuil: o.seuil ?? 0.62, m: M.ecorce, sh: [0.95, 1] });
  for (const [zz, f] of [[l / 2 + 0.005, 1], [-l / 2 - 0.005, -1]]) { k.add(G.cyl(9, 1), 0, 0, zz, { sx: r0 * 0.9, sy: 0.015, sz: r0 * 0.9, rx: f * Math.PI / 2, c: '#d2ab72', sh: [1, 1] }); k.add(G.cyl(9, 1), 0, 0, zz + f * 0.012, { sx: r0 * 0.45, sy: 0.015, sz: r0 * 0.45, rx: f * Math.PI / 2, c: '#b0854f', sh: [1, 1] }); }
  if (o.branche !== false) k.add(G.cyl(5, 0.6), 0, r0 * 0.6, l * 0.18, { sx: r0 * 0.24, sy: r0 * 1.5, sz: r0 * 0.24, rz: 0.7, c: '#5f452f', m: M.ecorce });
  k.pop();
}
export function cactus(k, x, y, z, s = 1, o = {}) {
  const c = '#4f7a45', c2 = '#86a85c', q = { c, c2, m: M.cannelure, k: 2.2, sh: [0.7, 1.05] }, r = k.rng, a = r() * 6;
  k.cyl(x, y, z, 0.24 * s, 1.9 * s, 8, q); k.add(G.sphere(8, 3, 0.5), x, y + 1.9 * s, z, { sx: 0.24 * s, sy: 0.2 * s, sz: 0.24 * s, c: c2 });
  for (const [d, h, l] of [[0, 0.75, 0.75], [Math.PI, 1.1, 0.55]]) { const ax = x + Math.sin(a + d) * 0.55 * s, az = z + Math.cos(a + d) * 0.55 * s; k.poutre(x, y + h * s, z, ax, y + (h + 0.12) * s, az, 0.15 * s, 7, q); k.cyl(ax, y + (h + 0.05) * s, az, 0.15 * s, l * s, 7, q); k.add(G.sphere(7, 3, 0.5), ax, y + (h + 0.05 + l) * s, az, { sx: 0.15 * s, sy: 0.14 * s, sz: 0.15 * s, c: c2 }); }
  if (o.fleur !== false) k.boule(x, y + 2.12 * s, z, 0.1 * s, { n: 5, c: '#f2c25a' });
}

// ---------- pierre ----------
export function creneaux(k, x, len, h, ep, o = {}) { // mur crénelé le long de z (centré), face intérieure vers x-
  const c = o.c || '#cdbf9f', cc = o.cc || '#e4d9bf', pas = o.pas || 1.5, m = o.m ?? M.moellon, hm = o.hm ?? 0.5, n = Math.max(1, Math.round(len / pas)), p = len / n, lm = p * (o.plein || 0.58);
  k.boite(x, o.y0 ?? -0.3, 0, ep, h + (o.y0 !== undefined ? -o.y0 : 0.3), len, { c, m, sh: [0.72, 1], jit: 0 });
  k.boite(x, h, 0, ep + 0.14, 0.12, len, { c: cc, jit: 0 });
  for (let i = 0; i < n; i++) { const z = (i + 0.5) * p - len / 2; if (o.saute && k.rng() < o.saute) { if (k.rng() < 0.6) k.boite(x, h + 0.12, z + 0.1, ep * 0.8, hm * 0.35, lm * 0.6, { c, m, rz: 0.1 }); continue; } k.boite(x, h + 0.12, z, ep, hm, lm, { c, m, sh: [0.9, 1.04], du: i * 0.13 }); k.add(G.boite(0.2), x, h + 0.12 + hm, z, { sx: ep + 0.12, sy: 0.12, sz: lm + 0.1, c: cc }); }
}
export function tour(k, x, y, z, r, h, o = {}) { // tour ronde : fût, encorbellement, créneaux ou toit conique
  const c = o.c || '#c9bb9b', cc = o.cc || '#e2d7bd', n = o.n || 12, m = o.m ?? M.moellon;
  k.cyl(x, y, z, r * 1.12, h * 0.12, n, { c, m, k2: 0.92, sh: [0.6, 0.8] }); k.cyl(x, y + h * 0.1, z, r, h * 0.78, n, { c, m, k2: 0.95, sh: [0.72, 1] });
  k.cyl(x, y + h * 0.86, z, r * 0.95, h * 0.07, n, { c: cc, k2: 1.24, sh: [0.65, 0.95] }); k.cyl(x, y + h * 0.93, z, r * 1.18, h * 0.07, n, { c, m });
  const H = y + h;
  if (o.toit) { k.cone(x, H - 0.02, z, r * 1.36, o.ht || r * 1.9, n, { c: o.toit, c2: o.toit2 || o.toit, m: M.tuile, k: 1, sh: [0.72, 1.1] }); k.cyl(x, H + (o.ht || r * 1.9) - 0.15, z, 0.045, 0.9, 4, { c: '#d9a93a' }); if (o.fanion) k.add(G.drap(3, 1, 0), x + 0.42, H + (o.ht || r * 1.9) + 0.72, z, { sx: 0.8, sy: 0.4, sz: 1, c: o.fanion, ag: 0.05, agb: 0 }); }
  else { const q = Math.max(5, Math.round(r * 5)); for (let i = 0; i < q; i++) { const a = (i + 0.5) / q * TAU; k.boite(x + Math.sin(a) * r * 1.06, H, z + Math.cos(a) * r * 1.06, r * TAU / q * 0.6, r * 0.42, r * 0.26, { ry: a, c: cc, m, sh: [0.88, 1.02] }); } }
  if (o.fen !== false) for (let i = 0; i < 3; i++) { const a = (o.af ?? 0) + i * 2.1, yy = y + h * (0.35 + i * 0.18); k.boite(x + Math.sin(a) * r * 0.94, yy, z + Math.cos(a) * r * 0.94, r * 0.22, r * 0.5, 0.1, { ry: a, c: '#ffcf7a', g: -1.3, sh: [0.35, 0.35], jit: 0 }); }
}
export function tourCarree(k, x, y, z, w, h, o = {}) {
  const c = o.c || '#c9bb9b', cc = o.cc || '#e2d7bd', m = o.m ?? M.moellon; k.push(x, y, z, o.ry || 0);
  k.boite(0, 0, 0, w * 1.1, h * 0.1, w * 1.1, { c, m, sh: [0.6, 0.85] }); k.boite(0, h * 0.08, 0, w, h * 0.84, w, { c, m, sh: [0.7, 1] });
  k.add(G.cyl(4, 1.2, true), 0, h * 0.88, 0, { sx: w * 0.707, sy: h * 0.05, sz: w * 0.707, ry: Math.PI / 4, c: cc }); k.boite(0, h * 0.92, 0, w * 1.2, h * 0.08, w * 1.2, { c, m });
  if (o.toit) { k.add(G.cyl(4, 0, true), 0, h, 0, { sx: w * 0.95, sy: o.ht || w * 1.1, sz: w * 0.95, ry: Math.PI / 4, c: o.toit, c2: o.toit2 || o.toit, m: M.tuile, sh: [0.75, 1.1] }); if (o.or !== false) k.cone(0, h + (o.ht || w * 1.1) - 0.1, 0, 0.09, 0.7, 5, { c: '#e0b040' }); }
  else for (let i = 0; i < 4; i++) { k.push(0, h, 0, i * Math.PI / 2); for (const u of [-0.5, 0, 0.5]) k.boite(u * w * 0.96, 0, w * 0.53, w * 0.27, w * 0.24, w * 0.14, { c: cc, m }); k.pop(); }
  if (o.fen !== false) for (let i = 0; i < 4; i++) { k.push(0, 0, 0, i * Math.PI / 2); k.boite(0, h * 0.56, w * 0.5, w * 0.17, h * 0.14, 0.05, { c: '#ffcf7a', g: -1.3, sh: [0.32, 0.32], jit: 0 }); k.pop(); }
  if (o.banniere) { k.push(0, h * 0.86, w * 0.53, 0); drapeau(k, 0, 0, 0, w * 0.5, h * 0.5, o.banniere); k.pop(); }
  k.pop();
}
export function drapeau(k, x, y, z, w, h, c, o = {}) { // tenture suspendue
  k.add(G.drap(2, 5, o.f ?? 0.16), x, y, z, { ry: o.ry || 0, sx: w, sy: h, sz: 1, c, sh: [0.82, 1.05], ag: o.ag ?? 0.07, agb: 1 });
  k.add(G.drap(2, 1, 0), x, y - 0.0, z + (o.dz ?? 0.02), { ry: o.ry || 0, sx: w * 1.02, sy: h * 0.08, sz: 1, c: '#e0b040' });
  if (o.emb !== false) { k.push(x, y - h * 0.4, z, o.ry || 0); for (const f of [0, Math.PI]) k.add(G.cyl(4, 1), 0, 0, 0, { sx: w * 0.24, sy: 0.05, sz: w * 0.24, rx: Math.PI / 2 * (f ? -1 : 1), ry: 0, c: o.emb || '#efc04a', ag: (o.ag ?? 0.07) * 0.4, sh: [1, 1] }); k.pop(); }
}
export function banniere(k, x, y, z, h, w, c, o = {}) { // mât + traverse + tenture
  k.push(x, y, z, o.ry || 0); k.cyl(0, 0, 0, 0.065, h, 6, { c: o.mat || '#3a2f2a' }); k.boule(0, h + 0.08, 0, 0.12, { n: 6, c: '#e6b63f' }); k.add(G.cyl(5, 1), -w * 0.58, h - 0.18, 0.09, { sx: 0.04, sy: w * 1.16, sz: 0.04, rz: -Math.PI / 2, c: '#d6a538' });
  drapeau(k, 0, h - 0.2, 0.1, w, o.hd || h * 0.6, c, o); k.pop();
}
export function colonne(k, x, y, z, h, r, o = {}) {
  const c = o.c || '#e2dac8', cc = o.cc || c; k.boite(x, y, z, r * 2.7, r * 0.5, r * 2.7, { c: cc }); k.cyl(x, y + r * 0.5, z, r * 1.2, r * 0.4, 10, { c: cc, k2: 0.85 });
  if (o.brisee) { k.cyl(x, y + r * 0.9, z, r, h * o.brisee, 10, { c, m: M.cannelure, k: 1.6, k2: 0.96, sh: [0.75, 1] }); k.roche(x, y + r * 0.9 + h * o.brisee, z, r * 0.9, { c, sy: 0.4 }); return; }
  k.cyl(x, y + r * 0.9, z, r, h - r * 2, 10, { c, m: M.cannelure, k: 1.6, k2: 0.86, sh: [0.75, 1] }); k.cyl(x, y + h - r * 1.1, z, r * 0.86, r * 0.6, 10, { c: cc, k2: 1.5 }); k.boite(x, y + h - r * 0.5, z, r * 3, r * 0.5, r * 3, { c: cc });
}
export function statue(k, x, y, z, s = 1, o = {}) { // garde de pierre, épée plantée devant lui ; regarde +z local
  const c = o.c || '#b9b2a4', c2 = o.c2 || '#d8d2c6'; k.push(x, y, z, o.ry || 0, s); const q = { c, c2, sh: [0.75, 1.05], m: M.uni, top: o.top };
  k.add(G.boite(0.08), 0, 0, 0, { sx: 1.5, sy: 0.35, sz: 1.5, ...q, m: M.moellon }); k.add(G.boite(0.05), 0, 0.35, 0, { sx: 1.15, sy: 0.75, sz: 1.15, ...q, m: M.moellon }); k.boite(0, 1.1, 0, 1.35, 0.14, 1.35, q);
  for (const d of [-0.2, 0.2]) k.cyl(d, 1.24, 0, 0.17, 0.9, 6, q);
  k.cyl(0, 2.0, 0, 0.34, 0.85, 8, { ...q, k2: 1.35 }); k.cyl(0, 1.95, -0.05, 0.5, 0.95, 8, { ...q, k2: 0.75, c: o.cape || c }); for (const d of [-0.5, 0.5]) { k.boule(d, 2.75, 0, 0.22, { n: 7, ...q }); k.poutre(d, 2.72, 0, d * 0.25, 2.2, 0.42, 0.12, 6, q); }
  k.boule(0, 3.12, 0, 0.25, { n: 8, ...q }); k.cone(0, 3.24, 0, 0.27, 0.36, 8, { ...q, c: o.casque || c }); k.boite(0, 3.04, 0.2, 0.3, 0.07, 0.12, { c: o.yeux || '#4a443c', g: o.yeux ? 1.4 : 0 });
  k.boite(0, 1.24, 0.46, 0.11, 1.15, 0.05, { ...q, c: o.lame || c2 }); k.boite(0, 2.3, 0.46, 0.44, 0.09, 0.09, { ...q, c: o.or || c }); k.cyl(0, 2.38, 0.46, 0.04, 0.24, 5, q);
  k.pop();
}
export function ange(k, x, y, z, s = 1, o = {}) {
  const c = o.c || '#8d93a0', c2 = o.c2 || '#c3c8d2'; k.push(x, y, z, o.ry || 0, s); const q = { c, c2, sh: [0.7, 1.05], top: o.top };
  k.add(G.boite(0.06), 0, 0, 0, { sx: 1.3, sy: 0.9, sz: 1.3, ...q, m: M.moellon }); k.boite(0, 0.9, 0, 1.5, 0.12, 1.5, q);
  k.cyl(0, 1.02, 0, 0.46, 1.5, 9, { ...q, k2: 0.5 }); k.boule(0, 2.75, 0.03, 0.2, { n: 7, ...q }); for (const d of [-1, 1]) { k.poutre(d * 0.2, 2.42, 0.05, d * 0.06, 2.2, 0.42, 0.075, 5, q); k.add(G.extrude('aile', [[0, 0], [0.35, 0.75], [0.95, 1.1], [0.88, 0.5], [0.74, 0.1], [0.55, -0.35], [0.3, -0.75], [0.08, -0.7]], 0.07), d * 0.12, 2.15, -0.2, { sx: d, sy: 1, sz: 1, ry: d * 0.35, ...q }); }
  k.pop();
}
export function tombe(k, x, y, z, s = 1, type = 0, o = {}) {
  const r = k.rng, c = o.c || '#7e8592', c2 = o.c2 || '#a7aebb', q = { c, c2, m: M.uni, sh: [0.62, 1.06], top: o.top, seuil: 0.7 };
  k.push(x, y, z, o.ry ?? (r() - 0.5) * 0.5, s, (r() - 0.5) * 0.16, (r() - 0.5) * 0.16);
  if (type === 0) { k.add(G.boite(0.2), 0, 0, 0, { sx: 0.95, sy: 0.18, sz: 0.42, ...q }); k.add(G.extrude('stele', [[-0.34, 0], [0.34, 0], [0.34, 0.75], [0.24, 0.98], [0, 1.1], [-0.24, 0.98], [-0.34, 0.75]], 0.18), 0, 0.15, 0, q); k.boite(0, 0.72, 0.085, 0.08, 0.34, 0.03, { c: '#5a606c' }); k.boite(0, 0.9, 0.085, 0.24, 0.07, 0.03, { c: '#5a606c' }); }
  else if (type === 1) { k.add(G.boite(0.15), 0, 0, 0, { sx: 0.7, sy: 0.25, sz: 0.55, ...q }); k.boite(0, 0.2, 0, 0.2, 1.35, 0.17, q); k.boite(0, 0.95, 0, 0.8, 0.2, 0.17, q); k.add(G.tore(0.16, 4, 10), 0, 1.05, 0, { s: 0.28, ...q }); }
  else if (type === 2) { k.add(G.boite(0.2), 0, 0, 0, { sx: 0.85, sy: 0.3, sz: 0.85, ...q }); k.add(G.cyl(4, 0.62, true), 0, 0.28, 0, { sx: 0.4, sy: 1.7, sz: 0.4, ry: Math.PI / 4, ...q }); k.add(G.cyl(4, 0, true), 0, 1.98, 0, { sx: 0.27, sy: 0.3, sz: 0.27, ry: Math.PI / 4, ...q }); }
  else { k.add(G.boite(0.15), 0, 0, 0, { sx: 1, sy: 0.4, sz: 2, ...q }); k.add(G.boite(0.4), 0, 0.4, 0, { sx: 1.16, sy: 0.18, sz: 2.16, ...q }); k.boite(0, 0.57, 0, 0.14, 0.05, 1.3, { c: c2 }); k.boite(0, 0.57, -0.3, 0.6, 0.05, 0.14, { c: c2 }); }
  k.pop();
}
export function crypte(k, x, y, z, s = 1, o = {}) {
  const c = o.c || '#7a8190', c2 = o.c2 || '#a3aab8', q = { c, c2, m: M.moellon, sh: [0.65, 1.02], top: o.top, seuil: 0.6 }; k.push(x, y, z, o.ry || 0, s);
  k.boite(0, 0, 0, 3.4, 0.3, 3.9, { ...q, m: M.uni }); k.boite(0, 0.3, 0.1, 2.9, 0.22, 3.4, { ...q, m: M.uni }); k.boite(0, 0.5, -0.2, 2.4, 2.1, 2.6, q);
  for (const d of [-1, 1]) { k.cyl(d * 1.02, 0.5, 1.45, 0.17, 1.95, 8, { ...q, m: M.cannelure }); k.boite(d * 1.02, 2.4, 1.45, 0.46, 0.16, 0.46, q); }
  k.boite(0, 2.55, 0.12, 2.8, 0.2, 3.3, { ...q, m: M.uni }); k.add(G.toit(), 0, 2.75, 0.12, { sx: 3.1, sy: 0.95, sz: 3.4, c: o.toit || '#5b6372', c2: o.toit || '#5b6372', m: M.tuile, top: o.top, seuil: 0.4 });
  k.add(G.extrude('porteogive', [[-0.45, 0], [0.45, 0], [0.45, 1.1], [0.3, 1.45], [0, 1.65], [-0.3, 1.45], [-0.45, 1.1]], 0.06), 0, 0.52, 1.12, { c: o.lueur || '#1f2430', g: o.lueur ? 1.1 : 0, sh: [0.9, 0.9] });
  k.add(G.tore(0.2, 4, 10), 0, 3.15, 1.86, { s: 0.22, c: c2 }); k.cone(0, 3.65, 1.7, 0.1, 0.7, 5, { c: c2 }); if (o.lueur) k.halo(0, 1.3, 1.6, 2.6, o.lueur, 1, 0.1); k.pop();
}
export function grille(k, x, len, h, o = {}) { // grille de fer le long de z
  const c = o.c || '#2b303c', n = Math.round(len / (o.pas || 0.42)); k.boite(x, 0, 0, 0.36, 0.28, len, { c: o.muret || '#8a909d', m: M.moellon, jit: 0 });
  for (const y of [0.42, h * 0.82]) k.boite(x, y, 0, 0.06, 0.06, len, { c, jit: 0 });
  for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2; k.cyl(x, 0.26, z, 0.028, h - 0.26, 4, { c }); k.cone(x, h, z, 0.065, 0.2, 4, { c }); }
}
export function cristaux(k, x, y, z, s = 1, o = {}) {
  const r = k.rng, n = o.n || 5; for (let i = 0; i < n; i++) { const a = i === 0 ? 0 : r() * 6.28, inc = i === 0 ? r() * 0.15 : 0.25 + r() * 0.45, h = (i === 0 ? 1.7 : 0.7 + r() * 0.7) * s, w = h * (0.17 + r() * 0.06); k.push(x, y - 0.1, z, a, 1, inc, 0); k.add(G.cyl(6, 0.82, true), 0, 0, 0, { sx: w, sy: h * 0.75, sz: w, c: o.c || '#5fb7dd', c2: o.c2 || '#d3f4ff', g: o.g || 0, sh: [0.6, 1] }); k.add(G.cyl(6, 0, true), 0, h * 0.75, 0, { sx: w * 0.82, sy: h * 0.32, sz: w * 0.82, c: o.c2 || '#d3f4ff', g: o.g || 0, sh: [0.95, 1.15] }); k.pop(); }
  if (o.halo) k.halo(x, y + 0.8 * s, z, 2.6 * s, o.halo, 1, y + 0.05);
}
export function basaltes(k, x, y, z, s = 1, o = {}) { // orgues hexagonaux
  const r = k.rng, n = o.n || 9; for (let i = 0; i < n; i++) { const a = i * 2.4, d = 0.3 * Math.sqrt(i) * s, h = (o.h || 1.8) * s * (1 - i / n * 0.6) * (0.75 + r() * 0.5); k.add(G.cyl(6, 0.96, true), x + Math.sin(a) * d, y - 0.3, z + Math.cos(a) * d, { sx: 0.29 * s, sy: h + 0.3, sz: 0.29 * s, c: o.c || '#4a464b', c2: o.c2 || '#6c666b', top: o.top || '#8b8589', m: M.uni, sh: [0.5, 1] }); }
}

// ---------- bois et constructions ----------
export function lanterne(k, x, y, z, h = 2.2, o = {}) {
  const c = o.c || '#2f2a2b', l = o.lum || '#ffc163', d = o.bras ?? 0; k.cyl(x, y, z, 0.13, 0.22, 6, { c, k2: 0.6 }); k.cyl(x, y, z, 0.055, h, 6, { c });
  let lx = x; if (d) { k.poutre(x, y + h - 0.1, z, x + d, y + h + 0.05, z, 0.035, 4, { c }); lx = x + d; }
  const ly = d ? y + h - 0.42 : y + h; k.cyl(lx, ly, z, 0.13, 0.32, 6, { c: l, k2: 1.25, g: -1.6, sh: [0.95, 1.05], plat: 1 }); k.cone(lx, ly + 0.32, z, 0.22, 0.2, 6, { c }); k.cyl(lx, ly - 0.05, z, 0.14, 0.06, 6, { c });
  k.halo(lx, ly + 0.16, z, o.t || 2.4, l, 1, o.sol ?? y);
}
export function brasero(k, x, y, z, s = 1, o = {}) {
  const c = o.c || '#33292a', l = o.lum || '#ff9a3c'; for (let i = 0; i < 3; i++) { const a = i * 2.094; k.poutre(x + Math.sin(a) * 0.34 * s, y, z + Math.cos(a) * 0.34 * s, x + Math.sin(a) * 0.16 * s, y + 0.95 * s, z + Math.cos(a) * 0.16 * s, 0.045 * s, 4, { c }); }
  k.cyl(x, y + 0.85 * s, z, 0.22 * s, 0.3 * s, 8, { c, k2: 1.8 }); for (let i = 0; i < 4; i++) k.add(G.cyl(5, 0), x + Math.sin(i * 1.57) * 0.12 * s, y + 1.1 * s, z + Math.cos(i * 1.57) * 0.12 * s, { sx: 0.14 * s, sy: (0.45 + (i % 2) * 0.25) * s, sz: 0.14 * s, c: l, c2: o.lum2 || '#ffe08a', g: 1.1, ag: 0.12 });
  k.halo(x, y + 1.35 * s, z, 3 * s, l, 2); k.halo(x, y + 1.2 * s, z, 3.4 * s, l, 1, o.sol ?? y);
}
export function caisse(k, x, y, z, s = 0.7, o = {}) { k.push(x, y, z, o.ry ?? k.rng() * 3, s); k.boite(0, 0, 0, 0.92, 0.92, 0.92, { c: o.c || '#a37742', m: M.planche, k: 1.6 }); for (const d of [-0.46, 0.46]) for (const h of [0, 0.86]) { k.boite(d, h, 0, 0.12, 0.12, 1.02, { c: '#7a5530' }); k.boite(0, h, d, 1.02, 0.12, 0.12, { c: '#7a5530' }); } k.pop(); }
export function fut(k, x, y, z, s = 0.6, o = {}) { k.push(x, y, z, 0, s); k.add(G.tour('fut', [[0.38, 0], [0.5, 0.35], [0.52, 0.6], [0.5, 0.85], [0.38, 1.2], [0, 1.2]], 10), 0, 0, 0, { c: o.c || '#9a6c3a', m: M.planche, k: 1.6 }); for (const h of [0.22, 0.92]) k.cyl(0, h, 0, 0.5, 0.09, 10, { c: '#4a4a52' }); k.pop(); }
export function maison(k, x, y, z, w, h, d, o = {}) { // corps + toit à deux pans + cheminée, façade vers +z local
  const c = o.c || '#e3d3b0', t = o.toit || '#b8552f', t2 = o.toit2 || '#d97a45', ht = o.ht || w * 0.52; k.push(x, y, z, o.ry || 0);
  k.boite(0, 0, 0, w, h, d, { c, m: o.m ?? M.uni, sh: [0.74, 1.02] }); k.add(G.toit(), 0, h, 0, { sx: w, sy: ht, sz: d * 0.98, c, m: o.m ?? M.uni }); // pignons
  for (const s of [-1, 1]) { const a = Math.atan2(ht, w / 2), l = Math.hypot(w / 2, ht) * 1.16; k.push(s * (w / 4 + 0.05), h + ht / 2, 0, 0, 1, 0, -s * a); k.add(G.boite(0), 0, 0, 0, { sx: l, sy: 0.14, sz: d + 0.5, c: t, c2: t2, top: o.top, seuil: 0.5, m: M.tuile, k: 1.1, tour: 1, sh: [0.85, 1.05] }); k.pop(); }
  k.boite(0, h + ht - 0.02, 0, 0.24, 0.2, d + 0.56, { c: t, top: o.top });
  if (o.colombage) { for (const u of [-0.5, 0, 0.5]) k.boite(u * w * 0.94, 0, d / 2, 0.12, h, 0.08, { c: '#5b3f2a' }); k.boite(0, h * 0.5, d / 2, w, 0.12, 0.08, { c: '#5b3f2a' }); k.boite(0, h - 0.06, d / 2, w, 0.12, 0.08, { c: '#5b3f2a' }); }
  const f = { c: o.fen || '#ffcf7a', g: -1.3, sh: [0.3, 0.3], jit: 0 }; for (const u of [-0.25, 0.25]) { k.boite(u * w, h * 0.55, d / 2, w * 0.15, h * 0.24, 0.06, f); k.boite(w / 2, h * 0.5, u * d * 1.1, 0.06, h * 0.24, d * 0.13, f); k.boite(-w / 2, h * 0.5, u * d * 1.1, 0.06, h * 0.24, d * 0.13, f); }
  k.boite(0, 0, d / 2, w * 0.18, h * 0.42, 0.08, { c: '#5a3c26', m: M.planche });
  if (o.chem !== false) { k.boite(w * 0.24, h + ht * 0.25, -d * 0.2, 0.34, ht * 0.95, 0.34, { c: '#9a7a62', m: M.moellon }); if (o.top) k.boite(w * 0.24, h + ht * 1.2, -d * 0.2, 0.42, 0.1, 0.42, { c: o.top }); }
  k.pop();
}
export function tente(k, x, y, z, s = 1, o = {}) {
  k.push(x, y, z, o.ry || 0, s); k.add(G.toit(), 0, 0, 0, { sx: 1.9, sy: 1.45, sz: 2.5, c: o.c || '#d9c69c', c2: o.c2 || '#efe2c0', sh: [0.72, 1.06], top: o.top, seuil: 0.4 }); for (const u of [-1.27, 1.27]) { k.cyl(0, 0, u, 0.04, 1.65, 5, { c: '#6b4a2e' }); }
  k.add(G.extrude('fente', [[-0.35, 0], [0.35, 0], [0, 1.05]], 0.03), 0, 0, 1.26, { c: '#6a5638' }); k.add(G.drap(2, 1, 0), 0.32, 1.72, 1.27, { sx: 0.6, sy: 0.3, sz: 1, c: o.fanion || '#c9a03a', ag: 0.05 }); k.pop();
}
export function palissade(k, x, len, h, o = {}) {
  const r = k.rng, n = Math.round(len / 0.46); for (let i = 0; i < n; i++) { const z = (i + 0.5) * len / n - len / 2, hh = h * (0.88 + r() * 0.2); k.cyl(x + (r() - 0.5) * 0.07, -0.1, z, 0.21, hh, 6, { c: o.c || '#7b5a3a', c2: o.c2 || '#9a734a', m: M.ecorce, sh: [0.6, 1] }); k.cone(x, hh - 0.1, z, 0.21, 0.36, 6, { c: '#c79a62', c2: '#e0b97e', top: o.top }); }
  for (const y of [h * 0.32, h * 0.72]) k.boite(x - 0.2, y, 0, 0.1, 0.14, len, { c: '#5d4229', jit: 0 });
}
export function tourGuet(k, x, y, z, s = 1, o = {}) {
  k.push(x, y, z, o.ry || 0, s); const b = { c: o.c || '#7b5836', c2: o.c2 || '#9b7448', m: M.ecorce }; for (const a of [-1, 1]) for (const c of [-1, 1]) k.poutre(a * 0.95, -0.2, c * 0.95, a * 0.7, 3.2, c * 0.7, 0.1, 5, b);
  for (const a of [-1, 1]) { k.poutre(a * 0.9, 0.5, -0.9, a * 0.75, 2.6, 0.75, 0.05, 4, b); k.poutre(-0.9, 0.5, a * 0.9, 0.75, 2.6, a * 0.75, 0.05, 4, b); }
  k.boite(0, 3.1, 0, 2, 0.16, 2, { c: '#94693d', m: M.planche }); for (let i = 0; i < 4; i++) { k.push(0, 3.26, 0, i * Math.PI / 2); k.boite(0, 0, 0.93, 1.95, 0.6, 0.1, { c: '#8a6239', m: M.planche }); k.pop(); }
  for (const a of [-1, 1]) for (const c of [-1, 1]) k.cyl(a * 0.85, 3.2, c * 0.85, 0.06, 1.5, 4, b); k.add(G.cyl(4, 0, true), 0, 4.65, 0, { sx: 1.75, sy: 1, sz: 1.75, ry: Math.PI / 4, c: o.toit || '#6b4c30', c2: o.toit2 || '#8f6a42', m: M.planche, top: o.top, seuil: 0.4 }); k.pop();
}
export function voilier(k, x, y, z, s = 1, o = {}) { // grand voilier d'axe z
  k.push(x, y, z, o.ry || 0, s); const b = { c: o.c || '#7a4f2d', c2: o.c2 || '#a06d3e', m: M.planche, tour: 1 };
  const coque = [[-0.05, -0.8], [0.7, -0.7], [1.15, 0.2], [1.25, 0.9], [-1.25, 0.9], [-1.15, 0.2], [-0.7, -0.7]];
  k.add(G.extrude('coque', coque, 5), 0, 0, 0, b); k.add(G.cyl(4, 0.001), 0, 0, 0, { s: 0.001 });
  k.push(0, 0.02, 2.5); k.add(G.cyl(3, 0, true), 0, 0, 0, { sx: 1.44, sy: 2.2, sz: 1.0, rx: Math.PI / 2, ry: 0, ...b }); k.pop();
  k.boite(0, 0.9, 0, 2.6, 0.12, 5.1, { c: '#caa068', m: M.planche, tour: 1 }); k.boite(0, 0.9, -1.9, 2.5, 0.8, 1.4, b); k.boite(0, 1.7, -1.9, 2.7, 0.1, 1.6, { c: '#d9b57c' }); for (const u of [-1.25, 1.25]) k.boite(u, 1, 0.4, 0.1, 0.3, 3.4, { c: '#5f3d22' });
  for (const [zz, h] of [[-1, 5.4], [1.1, 6.2]]) { k.cyl(0, 0.9, zz, 0.11, h, 6, { c: '#6b4a2c', k2: 0.6 }); for (const [yy, w, hh] of [[1.2, 3, 2], [3.4, 2.3, 1.7]]) { k.add(G.sphere(8, 4, 0.5), 0, yy + 0.9 + hh / 2, zz + 0.05, { sx: w / 2, sy: 0.5, sz: hh / 2, rx: Math.PI / 2, c: o.voile || '#e8dcc0', c2: o.voile2 || '#fbf4e2', ag: 0.04 }); k.boite(0, yy + 0.85 + hh, zz, w * 1.05, 0.09, 0.09, { c: '#6b4a2c' }); } k.add(G.drap(3, 1, 0.1), 0.45, h + 0.95, zz, { sx: 0.9, sy: 0.35, sz: 1, c: o.fanion || '#e0b040', ag: 0.1 }); }
  k.pop();
}
export function barque(k, x, y, z, s = 1, o = {}) {
  k.push(x, y, z, o.ry || 0, s); const b = { c: o.c || '#6a4a2f', c2: '#8a6440', m: M.planche, k: 1.6 };
  k.add(G.sphere(10, 5, 0.5), 0, 0.42, 0, { sx: 0.6, sy: -0.55, sz: 1.55, ...b, sh: [1, 0.7] }); k.add(G.tore(0.1, 4, 12), 0, 0.42, 0, { sx: 0.58, sy: 1.5, sz: 0.6, rx: Math.PI / 2, c: '#a07a4c' }); for (const u of [-0.5, 0.4]) k.boite(0, 0.32, u, 1, 0.07, 0.25, { c: '#a98253' }); k.poutre(0.1, 0.45, -0.6, 0.9, 0.7, 0.6, 0.03, 4, { c: '#a98253' }); k.pop();
}
export function chariot(k, x, y, z, s = 1, o = {}) {
  k.push(x, y, z, o.ry || 0, s); k.boite(0, 0.55, 0, 1.2, 0.14, 2, { c: '#8a6239', m: M.planche }); for (const u of [-0.58, 0.58]) { k.boite(u, 0.65, 0, 0.08, 0.42, 2, { c: '#7a5530', m: M.planche }); for (const v of [-0.6, 0.6]) { k.add(G.tore(0.12, 4, 12), u * 1.25, 0.42, v, { s: 0.38, ry: Math.PI / 2, c: '#4c3622' }); for (let i = 0; i < 3; i++) k.boite(u * 1.25, 0.39, v, 0.05, 0.06, 0.72, { rx: i * 1.047, c: '#6d5033' }); } }
  for (let i = 0; i < 4; i++) k.roche(-0.25 + (i % 2) * 0.5, 0.86, -0.5 + i * 0.33, 0.3, { c: o.charge || '#c9a86a', d: 0 }); k.poutre(0, 0.6, 1, 0, 0.3, 2.1, 0.05, 4, { c: '#6d5033' }); k.pop();
}
export function cranegeant(k, x, y, z, s = 1, o = {}) { // crâne de bête cornue, regarde +z local
  k.push(x, y, z, o.ry || 0, s, o.rx || 0); const q = { c: o.c || '#d8cba8', c2: o.c2 || '#f3ead0', sh: [0.65, 1.05] }, trou = { c: '#2a2220', c2: '#3a2f2a' };
  k.add(G.roche(1, 1, 0.08, true), 0, 0.82, 0, { sx: 0.62, sy: 0.58, sz: 0.78, ...q }); k.add(G.boite(0.16), 0, 0.72, 0.5, { sx: 0.98, sy: 0.3, sz: 0.5, ...q });
  k.push(0, 0.62, 0.45, 0, 1, 1.72); k.cyl(0, 0, 0, 0.46, 1.25, 7, { ...q, k2: 0.58, sh: [0.95, 1.05] }); k.pop(); k.boite(0, 0.08, 0.95, 0.42, 0.13, 1.2, q); // museau et mâchoire
  for (const d of [-1, 1]) {
    k.boule(d * 0.36, 0.72, 0.56, 0.2, { n: 7, ...trou }); if (o.oeil) k.boule(d * 0.42, 0.74, 0.68, 0.1, { n: 6, c: o.oeil, g: 1.2 }); k.boule(d * 0.12, 0.64, 1.62, 0.075, { n: 5, ...trou });
    let a = [d * 0.45, 1.12, 0]; for (const [b, r] of [[[d * 0.95, 1.32, -0.12], 0.17], [[d * 1.3, 1.62, 0.02], 0.125], [[d * 1.4, 2.05, 0.3], 0.085]]) { k.poutre(...a, ...b, r, 6, { c: '#8d7c62', c2: '#c4b48e', k2: 0.7 }); a = b; }
    for (let i = 0; i < 4; i++) k.cone(d * (0.3 - i * 0.035), 0.36, 0.75 + i * 0.24, 0.055, -0.2, 4, q);
  } k.pop();
}
export function crane(k, x, y, z, s = 1, o = {}) { // crâne humain, regarde +z local
  k.push(x, y, z, o.ry || 0, s); const q = { c: o.c || '#d3c8ab', c2: o.c2 || '#f2ead4' }, trou = { c: '#221d22', c2: '#352d33', sh: [0.9, 1] }, n = o.fin ? 14 : 7;
  const b = (x, y, z, a, b, c, m, e) => k.add(G.sphere(n, o.fin ? 9 : 5), x, y, z, { sx: a, sy: b, sz: c, ...m, ...e });
  b(0, 1.06, -0.12, 0.6, 0.54, 0.74, q, { sh: [0.7, 1.06] }); b(0, 0.62, 0.2, 0.45, 0.5, 0.5, q, { sh: [0.8, 1] }); // boîte crânienne, face
  for (const d of [-1, 1]) {
    b(d * 0.36, 0.52, 0.34, 0.17, 0.13, 0.24, q); b(d * 0.23, 1, 0.45, 0.25, 0.09, 0.2, q, { rz: d * 0.22 }); b(d * 0.215, 0.79, 0.53, 0.185, 0.18, 0.15, trou); // pommette, arcade, orbite
    if (o.oeil) k.add(G.sphere(o.fin ? 8 : 4, o.fin ? 5 : 3), d * 0.21, 0.78, 0.66, { sx: 0.075, sy: 0.075, sz: 0.05, c: o.oeil, g: 1.3 });
  }
  k.add(G.cyl(3, 0.05), 0, 0.46, 0.67, { sx: 0.1, sy: 0.2, sz: 0.09, ry: Math.PI, ...trou }); k.boite(0, 0.08, 0.26, 0.5, 0.26, 0.6, trou);
  k.add(G.boite(0.2), 0, -0.1, 0.24, { sx: 0.62, sy: 0.24, sz: 0.68, ...q, sh: [0.6, 0.9] }); for (let i = 0, m = o.fin ? 6 : 4; i < m; i++) { const l = 0.516 / m, u = (i - (m - 1) / 2) * l, z = 0.6 - u * u * 1.6; k.boite(u, 0.24, z, l * 0.86, 0.15, 0.06, DENT); if (o.fin) k.boite(u, 0.1, z - 0.02, l * 0.8, 0.1, 0.06, DENT); } k.pop();
}
const DENT = { c: '#e8dfc6', c2: '#fff8e6' };
export function cotes(k, x, y, z, s = 1, o = {}) { // cage thoracique à demi enfouie
  k.push(x, y, z, o.ry || 0, s); const q = { c: o.c || '#d5c7a2', c2: '#f0e6cb', sh: [0.7, 1.05] }; for (let i = 0; i < 5; i++) { const r0 = 1.1 - Math.abs(i - 1.5) * 0.14; for (const d of [-1, 1]) k.add(G.tore(0.075, 4, 7, 0.27), 0, 0, i * 0.62 - 1.2, { sx: d * r0, sy: r0 * 1.25, sz: 1, ...q }); } k.poutre(0, 1.32, -1.6, 0, 1.3, 1.7, 0.12, 5, q); k.pop();
}
export function pic(k, x, y, z, r, h, o = {}) { // aiguille rocheuse
  k.add(G.roche(Math.floor(k.rng() * 6), 1, 0.3), x, y + h * 0.35, z, { sx: r, sy: h * 0.66, sz: r, ry: k.rng() * 6, c: o.c || '#7d6f63', c2: o.c2 || '#a39384', top: o.top, seuil: o.seuil ?? 0.35, m: M.roche, sh: [0.6, 1.05], g: o.g || 0 });
}
export function mesa(k, x, y, z, r, h, o = {}) { // butte stratifiée
  const n = o.n || 11, q = k.rng, ry = q() * 6; const E = o.et || [[1, 0, 0.3], [0.86, 0.3, 0.3], [0.74, 0.6, 0.4]];
  E.forEach(([f, y0, dh], i) => { k.add(G.cyl(n, 0.9, true), x, y + h * y0, z, { sx: r * f * (1 + (i % 2) * 0.04), sy: h * dh, sz: r * f * (o.sz || 1), ry: ry + i * 0.2, c: (o.cs || ['#b5603a', '#c9784a', '#d9925c'])[i % 3], c2: (o.cs2 || ['#cf8150', '#dc9a62', '#ebb57c'])[i % 3], top: o.top || '#e6b880', m: M.roche, k: 0.6, sh: [0.66, 1.05] }); });
}
export function montagne(k, x, y, z, r, h, o = {}) { // cône ridé, neige au-dessus d'une altitude
  const n = o.n || 12, m = 5, rng = k.rng, ph = rng() * 9, P = [], c0 = o.c || '#5f6b7a', c1 = o.c2 || '#8b97a6', nei = o.neige, sn = o.hneige ?? 0.55;
  k.push(x, y, z, 0, 1);
  const col = [c0, c1, nei].map((q) => q && hexl(q));
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i % n) / n * TAU, f = j / m, rid = 1 + (Math.sin((i % n) * 2.6 + ph) * 0.17 + Math.sin((i % n) * 5.1 + ph * 2 + j) * 0.09) * (1 - f * 0.6), rr = r * Math.pow(1 - f, o.conc || 1.18) * rid + (o.crat || 0) * f * r; P.push([Math.sin(a) * rr, h * f * (1 + (j < m ? Math.sin((i % n) * 3.7 + j * 1.9 + ph) * 0.05 : 0)), Math.cos(a) * rr * (o.sz || 1), 0, 0]); }
  const at = (i, j) => j * (n + 1) + i, tri = (a, b, c) => {
    const A = P[a], B = P[b], C = P[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return; const N = [nx / l, ny / l, nz / l];
    const cc = (p) => { const f = p[1] / h, s = 0.72 + 0.36 * f, q = nei && f > sn + Math.sin(p[0] * 0.7 + ph) * 0.07 ? col[2] : null; return q ? q : [0, 1, 2].map((i) => (col[0][i] + (col[1][i] - col[0][i]) * f) * s); };
    const pr = (p) => [p[0], p[1], p[2], Math.abs(N[0]) > Math.abs(N[2]) ? p[2] * 0.3 : p[0] * 0.3, p[1] * 0.3]; k.tri(pr(A), pr(B), pr(C), N, N, N, cc(A), cc(B), cc(C), o.m ?? M.roche);
  };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { tri(at(i, j), at(i + 1, j), at(i + 1, j + 1)); tri(at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
  k.pop();
}
import { rvb } from './kit.js';
const hexl = (h) => rvb(h);
export function ileFlottante(k, x, y, z, r, h, o = {}) { // plateau herbeux sur un cône de roche renversé
  k.push(x, y, z, k.rng() * 6);
  k.add(G.roche(Math.floor(k.rng() * 6), 1, 0.26), 0, -h * 0.36, 0, { sx: r * 0.94, sy: h * 0.6, sz: r * 0.94, c: o.c || '#6f5a4c', c2: o.c2 || '#b09a80', m: M.roche, sh: [0.5, 1] });
  k.add(G.cyl(11, 0.62, true), 0, -h, 0, { sx: r * 0.3, sy: h * 0.5, sz: r * 0.3, rx: 0, c: o.c || '#5f4c42', m: M.roche, sh: [0.4, 0.8] });
  k.add(G.cyl(13, 0.95), 0, -0.35, 0, { sx: r, sy: 0.4, sz: r, c: o.h1 || '#5e8c3c', c2: o.h2 || '#9cc75a', m: M.herbe, top: o.h2 || '#9cc75a', sh: [0.6, 1] }); k.pop();
}
export function moulin(k, x, y, z, s = 1, o = {}) { // tour + ailes tournantes (mobile)
  k.push(x, y, z, o.ry || 0, s); k.cyl(0, 0, 0, 1.05, 3.1, 10, { c: o.c || '#e7dcc4', m: M.uni, k2: 0.72, sh: [0.72, 1.02] }); k.cyl(0, 0, 0, 1.12, 0.5, 10, { c: '#a59a86', m: M.moellon }); k.cone(0, 3.1, 0, 0.98, 1.15, 10, { c: o.toit || '#8e4a2f', c2: o.toit2 || '#c06b40', m: M.tuile, top: o.top });
  k.boite(0, 0, 1.0, 0.5, 0.95, 0.12, { c: '#5a3c26', m: M.planche }); k.boite(0, 1.75, 0.86, 0.32, 0.4, 0.1, { c: '#ffcf7a', g: -1.3, sh: [0.35, 0.35] }); k.add(G.cyl(6, 1), 0, 3.35, 0.75, { sx: 0.09, sy: 0.5, sz: 0.09, rx: Math.PI / 2, c: '#5a3c26' }); k.mobile(0, 3.35, 1.25, 0, 1, 0.7); k.pop();
}
export function ailes(k, o = {}) { // pièce tournante du moulin, axe z
  k.boule(0, 0, 0, 0.16, { n: 6, c: '#5a3c26' }); for (let i = 0; i < 4; i++) { k.push(0, 0, 0, 0, 1, 0, i * Math.PI / 2); k.boite(0, 0.1, 0, 0.09, 2.2, 0.08, { c: '#6b4a2c' }); k.boite(0.28, 0.5, 0.02, 0.5, 1.75, 0.03, { c: o.c || '#efe4c8', m: M.planche, k: 1.4, top: null }); k.pop(); }
}

// ---------- cité de fer ----------
export function immeuble(k, x, y, z, w, h, d, o = {}) {
  const c = o.c || '#6d5a50', c2 = o.c2 || '#8d776a', fw = Math.round(w * 2) / 2, fd = Math.round(d * 2) / 2; k.push(x, y, z, o.ry || 0);
  const corps = (yy, ww, hh, dd) => { k.boite(0, yy, 0, ww, hh, dd, { c, c2, m: M.fenetre, k: 2 * (o.kf || 0.5), g: -1.5, sh: [0.7, 1.05], jit: 0.16, du: Math.floor(k.rng() * 4) * 0.25 }); k.boite(0, yy + hh, 0, ww + 0.24, 0.24, dd + 0.24, { c: o.cor || '#4a4240' }); };
  corps(0, fw, h, fd); let H = h + 0.24; if (o.etages) { corps(H, fw * 0.72, h * 0.4, fd * 0.72); H += h * 0.4 + 0.24; if (o.etages > 1) { corps(H, fw * 0.44, h * 0.32, fd * 0.44); H += h * 0.32 + 0.24; k.cone(0, H, 0, 0.22, h * 0.32, 5, { c: '#8a8f98' }); k.boule(0, H + h * 0.32, 0, 0.12, { n: 5, c: '#ff5a3c', g: 1.8 }); } }
  else { const r = k.rng(); if (r < 0.35) { k.cyl(fw * 0.2, H, 0, 0.55, 0.9, 9, { c: '#7a5a42', m: M.planche }); k.cone(fw * 0.2, H + 0.9, 0, 0.62, 0.45, 9, { c: '#5b4a40' }); } else if (r < 0.7) { k.boite(-fw * 0.15, H, fd * 0.1, fw * 0.34, 0.5, fd * 0.3, { c: '#8a9098', m: M.metal }); k.cyl(fw * 0.26, H, -fd * 0.2, 0.16, 1.1, 6, { c: '#7d848c' }); } else for (let i = 0; i < 3; i++) k.add(G.toit(), (i - 1) * fw / 3, H, 0, { sx: fw / 3, sy: 0.7, sz: fd * 0.9, c: '#56606b', m: M.metal }); }
  k.pop();
}
export function cheminee(k, x, y, z, h, r, o = {}) {
  k.cyl(x, y, z, r * 1.25, h * 0.12, 10, { c: '#5a4a44', m: M.moellon }); k.cyl(x, y + h * 0.1, z, r, h * 0.9, 10, { c: o.c || '#8b5848', c2: o.c2 || '#a97360', m: M.moellon, k2: 0.74, sh: [0.72, 1] }); for (const f of [0.62, 0.8, 0.97]) k.cyl(x, y + h * f, z, r * (1.06 - f * 0.25), h * 0.03, 10, { c: f > 0.9 ? '#3a3436' : '#e4d8c4' });
  if (o.braise) { k.cyl(x, y + h, z, r * 0.62, 0.05, 8, { c: '#ff8a3c', g: 1.4 }); k.halo(x, y + h + 0.3, z, r * 6, '#ff8a3c', 2); }
}
export function reservoir(k, x, y, z, r, h, o = {}) { k.cyl(x, y, z, r, h, 12, { c: o.c || '#7c8791', c2: o.c2 || '#a5afb8', m: M.metal, k: 0.8, sh: [0.7, 1] }); k.add(G.sphere(12, 3, 0.5), x, y + h, z, { sx: r, sy: r * 0.35, sz: r, c: o.c2 || '#a5afb8', m: M.metal }); for (const f of [0.2, 0.75]) k.cyl(x, y + h * f, z, r * 1.04, 0.12, 12, { c: o.cer || '#c9a23a' }); }
export function tuyau(k, pts, r, o = {}) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; k.poutre(...a, ...b, r, 7, { c: o.c || '#a8643f', c2: o.c2, m: M.metal, k: 1.4 }); k.boule(...b, r * 1.12, { n: 6, c: o.j || '#8a5236' }); } }
export function grue(k, x, y, z, s = 1, o = {}) {
  k.push(x, y, z, o.ry || 0, s); const c = o.c || '#d9a227'; for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(a * 0.45, 0, b * 0.45, 0.09, 6.4, 4, { c }); for (let i = 0; i < 6; i++) for (const a of [-1, 1]) { k.poutre(-0.45, i * 1.05 + 0.2, a * 0.45, 0.45, i * 1.05 + 1.2, a * 0.45, 0.04, 3, { c }); k.poutre(a * 0.45, i * 1.05 + 0.2, 0.45, a * 0.45, i * 1.05 + 1.2, -0.45, 0.04, 3, { c }); }
  k.boite(0, 6.3, 0, 1.3, 0.9, 1.3, { c: '#59616a', m: M.metal }); k.boite(0, 6.55, 0.62, 0.8, 0.4, 0.1, { c: '#ffcf7a', g: -1.2, sh: [0.5, 0.5] }); k.boite(0, 7.2, 1.6, 0.4, 0.35, 5.4, { c, m: M.metal }); k.boite(0, 6.9, -1.6, 0.9, 0.7, 0.9, { c: '#4c535c' }); k.poutre(0, 7.2, 0, 0, 8.3, 0.2, 0.09, 4, { c }); k.poutre(0, 8.3, 0.2, 0, 7.5, 4.1, 0.03, 3, { c: '#3a3f46' }); k.poutre(0, 7.2, 3.9, 0, 4.4, 3.9, 0.025, 3, { c: '#2f3338' }); k.boite(0, 3.7, 3.9, 0.9, 0.7, 0.9, { c: '#9a6c3a', m: M.planche }); k.pop();
}
export function lampadaire(k, x, y, z, h, o = {}) { // potence de rue, tête vers x-
  const c = o.c || '#33383f', l = o.lum || '#ffd08a'; k.cyl(x, y, z, 0.16, 0.35, 8, { c, k2: 0.6 }); k.cyl(x, y, z, 0.07, h, 6, { c }); k.poutre(x, y + h - 0.1, z, x - 0.7, y + h + 0.2, z, 0.05, 5, { c }); k.cyl(x - 0.75, y + h - 0.02, z, 0.3, 0.2, 8, { c, k2: 0.4 }); k.cyl(x - 0.75, y + h - 0.08, z, 0.22, 0.07, 8, { c: l, g: -2.2 }); k.halo(x - 0.75, y + h - 0.1, z, 2.6, l, 1, 0.03);
}
