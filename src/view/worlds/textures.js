// Textures procédurales : bruit, couches de matière (tableau de textures), sols, décalques, sprites. Tout est généré une fois puis gardé en cache.
import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';

// ---------- bruits répétables (tuile 256×256) ----------
const T = 256, TM = T - 1;
const lerp = (a, b, t) => a + (b - a) * t, borne = (x) => x < 0 ? 0 : x > 1 ? 1 : x, doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function fbm(graine, freq, octaves, gain = 0.5) {
  const out = new Float32Array(T * T), rng = makeRng(graine); let amp = 1, somme = 0;
  for (let o = 0; o < octaves; o++) {
    const f = Math.min(T, freq << o), g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = rng();
    const pas = f / T; somme += amp;
    for (let y = 0; y < T; y++) {
      const v = y * pas, y0 = Math.floor(v), fy = v - y0, sy = fy * fy * (3 - 2 * fy), a = (y0 % f) * f, b = ((y0 + 1) % f) * f;
      for (let x = 0; x < T; x++) { const u = x * pas, x0 = Math.floor(u), fx = u - x0, sx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % f; out[y * T + x] += amp * lerp(lerp(g[a + x0], g[a + x1], sx), lerp(g[b + x0], g[b + x1], sx), sy); }
    }
    amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= somme;
  return out;
}
// Worley : d1 (distance au germe), bord (d2-d1), id
function worley(graine, n, gigue = 0.85) {
  const rng = makeRng(graine), px = new Float32Array(n * n), py = new Float32Array(n * n), d1 = new Float32Array(T * T), bord = new Float32Array(T * T), id = new Uint16Array(T * T);
  for (let i = 0; i < n * n; i++) { px[i] = 0.5 + (rng() - 0.5) * gigue; py[i] = 0.5 + (rng() - 0.5) * gigue; }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const u = x / T * n, v = y / T * n, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9, k = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = cx + i, gy = cy + j, q = ((gy + n) % n) * n + ((gx + n) % n), dx = gx + px[q] - u, dy = gy + py[q] - v, d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; k = q; } else if (d < b) b = d;
    }
    const o = y * T + x; d1[o] = Math.sqrt(a); bord[o] = Math.sqrt(b) - Math.sqrt(a); id[o] = k;
  }
  return { d1, bord, id };
}
let _b = null;
function bruits() {
  if (!_b) _b = { gros: fbm(11, 4, 5), moyen: fbm(23, 8, 5), fin: fbm(37, 32, 4, 0.7), grain: fbm(51, 128, 2, 0.8), w4: worley(61, 4), w8: worley(71, 8), w16: worley(83, 16), w24: worley(97, 24) };
  return _b;
}
// échantillonnage bilinéaire (u, v en tours de tuile)
function ech(t, u, v) {
  const x = u * T, y = v * T, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, a = (y0 & TM) * T, b = ((y0 + 1) & TM) * T, i = x0 & TM, j = (x0 + 1) & TM;
  return lerp(lerp(t[a + i], t[a + j], fx), lerp(t[b + i], t[b + j], fx), fy);
}
const hache = (i) => { let h = Math.imul((i | 0) + 0x9e37, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------- bruit RGBA partagé par les shaders : R gros fbm, G moyen fbm, B bord de cellules, A fin ----------
let _bruitTex = null;
export function texBruit() {
  if (_bruitTex) return _bruitTex;
  const b = bruits(), d = new Uint8Array(T * T * 4);
  // étalement du contraste : les fbm se tassent autour de 0,5
  const et = (x) => borne((x - 0.5) * 1.9 + 0.5) * 255;
  for (let i = 0; i < T * T; i++) { d[i * 4] = et(b.gros[i]); d[i * 4 + 1] = et(b.moyen[i]); d[i * 4 + 2] = borne(b.w8.bord[i] * 1.6) * 255; d[i * 4 + 3] = et(b.fin[i]); }
  const t = new THREE.DataTexture(d, T, T, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (_bruitTex = t);
}

// ---------- couches de matière : R = multiplicateur de couleur (0,5 = neutre), G = masque de lueur ----------
let _couches = null;
export function texCouches() {
  if (_couches) return _couches;
  const b = bruits(), NC = 15, d = new Uint8Array(T * T * NC * 2);
  const f = [
    // 0 uni : enduit mat
    (x, y, i) => [0.5 + (b.moyen[i] - 0.5) * 0.16 + (b.grain[i] - 0.5) * 0.06, 1],
    // 1 moellon : assises décalées, joints creusés
    (x, y, i) => {
      const r = Math.floor(y / 32), n = 4 + (hache(r * 7) > 0.5 ? 1 : 0), dec = hache(r * 13) * T; let u = ((x + dec) % T) / T * n, c = Math.floor(u); u -= c;
      const L = T / n, ex = Math.min(u, 1 - u) * L, ey = Math.min(y % 32, 32 - (y % 32)), e = Math.min(ex, ey) + (b.fin[i] - 0.5) * 3, id = hache(r * 31 + c * 7);
      const jo = doux(0.6, 2.6, e), li = (y % 32 > 25 ? 0.1 : y % 32 < 6 ? -0.07 : 0) * jo;
      return [lerp(0.27, 0.47 + id * 0.13 + (b.moyen[i] - 0.5) * 0.24 + li, jo), 1];
    },
    // 2 planches verticales
    (x, y) => { const c = Math.floor(x / 32), e = Math.min(x % 32, 32 - (x % 32)), id = hache(c * 17), g = ech(b.fin, x / T * 1.0 + id, y / T * 0.12 + id), v = Math.sin((x % 32) * 0.55 + g * 9) * 0.035; return [lerp(0.2, 0.42 + id * 0.15 + (g - 0.5) * 0.3 + v, doux(0.2, 2.2, e)), 1]; },
    // 3 tuiles en écailles
    (x, y, i) => {
      const H = 32, r = Math.floor(y / H), u = ((x + (r & 1) * 16) % T), c = Math.floor(u / 32), fx = (u % 32) / 32 - 0.5, fy = (y % H) / H, cour = fy - 0.32 * (4 * fx * fx), id = hache(r * 19 + c * 5);
      const om = cour < 0.06 ? 0.26 : 1; return [om * (0.38 + id * 0.12 + 0.22 * (1 - Math.abs(fx) * 1.7) + (cour < 0.18 && om === 1 ? 0.1 : 0) - fy * 0.1 + (b.fin[i] - 0.5) * 0.12), 1];
    },
    // 4 feuillage : touffes éclairées par le haut
    (x, y, i) => { const a = b.w16, h = 1 - a.d1[i] * 1.05, id = hache(a.id[i] * 3), up = ech(a.d1, x / T, y / T + 0.018) - a.d1[i], g = 1 - ech(b.w24.d1, x / T, y / T); return [0.2 + h * 0.24 + g * 0.16 + up * 0.7 + (id - 0.5) * 0.14 + (b.moyen[i] - 0.5) * 0.3, 1]; },
    // 5 roche : strates et fissures
    (x, y, i) => { const w = (b.moyen[i] - 0.5) * 0.24, s = ech(b.fin, x / T * 0.12, y / T * 0.9 + w), c = ech(b.w8.bord, x / T + w * 0.5, y / T * 1 + w * 0.5); return [0.5 + (s - 0.5) * 0.44 + (b.moyen[i] - 0.5) * 0.3 - (1 - doux(0, 0.07, c)) * 0.13, 1]; },
    // 6 métal riveté
    (x, y, i) => { const u = x % 128, v = y % 128, e = Math.min(u, 128 - u, v, 128 - v), id = hache(Math.floor(x / 128) + Math.floor(y / 128) * 9); const ru = Math.min(Math.abs(u - 12), Math.abs(u - 116)), rv = Math.min(Math.abs((v % 26) - 13), 20), ri = Math.hypot(ru, rv); return [(e < 2 ? 0.28 : e < 4 ? 0.62 : 0.47 + id * 0.08) + (ri < 3.2 ? 0.16 : ri < 5 ? -0.12 : 0) + (ech(b.fin, x / T * 1.2, y / T * 0.1) - 0.5) * 0.14 + (b.gros[i] - 0.5) * 0.22, 1]; },
    // 7 herbe
    (x, y, i) => { const g = ech(b.fin, x / T * 1.6, y / T * 0.55), h = ech(b.grain, x / T, y / T * 0.35); return [0.5 + (g - 0.5) * 0.5 + (h - 0.5) * 0.3 + (b.gros[i] - 0.5) * 0.34, 1]; },
    // 8 neige
    (x, y, i) => [0.5 + (b.gros[i] - 0.5) * 0.14 + (b.grain[i] > 0.74 ? 0.05 : 0) - (1 - doux(0, 0.03, b.w4.bord[i])) * 0.03, 1],
    // 9 fenêtres (cellule 0,5 u) : façade + vitres, une partie éclairée
    (x, y, i) => {
      const u = x % 64, v = y % 64, id = hache(Math.floor(x / 64) * 7 + Math.floor(y / 64) * 131 + 5), dans = u > 17 && u < 47 && v > 14 && v < 50, cadre = !dans && u > 13 && u < 51 && v > 9 && v < 54, crois = Math.abs(u - 32) < 1.6 || Math.abs(v - 34) < 1.6;
      if (dans) return crois ? [0.3, 0] : [0.13 + (v - 14) / 36 * 0.1, id > 0.42 ? 0.6 + id * 0.4 : 0.04]; return [cadre ? 0.62 : 0.48 + (b.moyen[i] - 0.5) * 0.24 - (v < 5 ? 0.12 : 0), 0];
    },
    // 10 écorce
    (x, y) => { const g = ech(b.fin, x / T * 0.9, y / T * 0.14), r = ech(b.moyen, x / T * 2, y / T * 0.3); return [0.22 + g * 0.36 + r * 0.28, 1]; },
    // 11 pavés / galets
    (x, y, i) => { const w = b.w8, e = w.bord[i], id = hache(w.id[i] * 3 + 1); return [lerp(0.26, 0.4 + id * 0.16 + (1 - w.d1[i]) * 0.14 + (b.moyen[i] - 0.5) * 0.16, doux(0.04, 0.16, e)), 1]; },
    // 12 ossements empilés
    (x, y, i) => { const w = b.w16, h = Math.sqrt(Math.max(0, 1 - w.d1[i] * w.d1[i] * 1.5)), id = hache(w.id[i]), n = T / 16, ox = Math.abs(((x + id * 6) % n) - n / 2), oy = Math.abs((y % n) - n * 0.45), trou = id > 0.35 && Math.hypot(ox - 3, oy) < 1.9; return [trou ? 0.16 : 0.2 + h * 0.42 + (id - 0.5) * 0.1, 1]; },
    // 13 cannelures
    (x, y, i) => { const c = Math.cos(x / 16 * Math.PI * 2); return [0.5 + c * 0.12 + (b.moyen[i] - 0.5) * 0.14, 1]; },
    // 14 lave en fusion : croûte sombre et veines vives (défile dans le shader)
    (x, y, i) => { const w = (b.gros[i] - 0.5) * 0.9, v = (b.moyen[i] - 0.5) * 0.35, e = ech(b.w4.bord, x / T + w, y / T + v), f = borne((b.gros[(i + 9001) & (T * T - 1)] - 0.5) * 2.4 + 0.5), croute = doux(0.04, 0.5, e) * doux(0.35, 0.8, f); return [0.6 - croute * 0.42 + (f - 0.5) * 0.2, 1 - croute * 0.6]; },
  ];
  for (let c = 0; c < NC; c++) { const F = f[c]; let o = c * T * T * 2; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const r = F(x, y, y * T + x); d[o++] = borne(r[0]) * 255; d[o++] = r[1] * 255; } }
  const t = new THREE.DataArrayTexture(d, T, T, NC); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (_couches = t);
}

// ---------- sols ----------
// Une tuile couvre `per` unités (8 × 8 par défaut). Le dessin reste calme : dalles nettes, joints fins, chanfrein éclairé, nuances douces.
const srgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
// Découpe la tuile en rectangles ; renvoie [{x,y,w,h}] en unités
function decoupe(motif, LX, LZ, rng) {
  const R = [];
  if (motif.type === 'dalle') { const s = motif.s, sz = motif.sz || s, n = Math.round(LX / s), m = Math.round(LZ / sz); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) R.push({ x: (i + (motif.dec ? (j % motif.dec) / motif.dec : 0)) * s, y: j * sz, w: s, h: sz }); }
  else if (motif.type === 'opus') { // rangées de hauteurs et de largeurs variables
    let y = 0; const H = motif.h, tot = H.reduce((a, c) => a + c, 0);
    for (const h0 of H) { const h = h0 / tot * LZ; let x = rng() * 2; const fin = x + LX; while (x < fin - 0.01) { let w = rng.range(motif.l0, motif.l1); if (fin - x - w < motif.l0) w = fin - x; R.push({ x, y, w, h }); x += w; } y += h; }
  } else if (motif.type === 'planches') { const n = motif.n, h = LZ / n; for (let j = 0; j < n; j++) R.push({ x: 0, y: j * h, w: LX, h, bout: false }); } // planches d'un seul tenant en travers de la route
  return R;
}
const cacheSol = new Map(), MAX_SOLS = 5;
// spec : { cle, per:[x,z], motif:{type,…}|null, c:[hex…] couleurs, joint, jl (demi-largeur du joint), relief, biseau, grain, taches:[hex, force], semis:[nombre, hex, r0, r1] (gravillons), fissures (nombre), rides, marbre }
export function texSol(spec, taille = 1024) {
  const cle = spec.cle + '_' + taille; let tx = cacheSol.get(cle);
  if (tx) { cacheSol.delete(cle); cacheSol.set(cle, tx); return tx; }
  tx = new THREE.DataTexture(peindreSol(spec, taille), taille, taille, THREE.RGBAFormat);
  tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.anisotropy = 8; tx.needsUpdate = true;
  cacheSol.set(cle, tx); if (cacheSol.size > MAX_SOLS) { const [k0, t0] = cacheSol.entries().next().value; cacheSol.delete(k0); t0.dispose(); }
  return tx;
}
function peindreSol(spec, N) {
  const b = bruits(), rng = makeRng('sol' + spec.cle), [LX, LZ] = spec.per || [8, 8], ux = LX / N, uz = LZ / N, out = new Uint8Array(N * N * 4), m = spec.motif || {};
  const E = new Float32Array(N * N).fill(9), ID = new Uint16Array(N * N), DIR = new Float32Array(N * N); // distance au joint (unités), numéro de dalle, éclairage du chanfrein (-1..1)
  if (m.type === 'hexa') { // dalles hexagonales
    const nx = Math.round(LX / m.s), ny = Math.round(LZ / (m.s * 0.866)) & ~1, sx = LX / nx, sy = LZ / ny;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x + 0.5) * ux / sx, v = (y + 0.5) * uz / sy; let a = 9, c = 9, k = 0, dy1 = 0, dx1 = 0;
      for (let j = Math.floor(v); j <= Math.floor(v) + 1; j++) { const dec = (j & 1) * 0.5; for (let i = Math.floor(u - dec); i <= Math.floor(u - dec) + 1; i++) { const dx = u - (i + dec), dy = (v - j) * 0.866, d = dx * dx + dy * dy; if (d < a) { c = a; a = d; k = ((j + ny) % ny) * 40 + ((i + nx) % nx); dx1 = dx; dy1 = dy; } else if (d < c) c = d; } }
      const o = y * N + x; E[o] = (Math.sqrt(c) - Math.sqrt(a)) * 0.5 * sx; ID[o] = k + 1; DIR[o] = borne((dy1 + dx1 * 0.6) * 1.6 + 0.5) * 2 - 1;
    }
  } else if (m.type === 'cellules') { // grandes pierres irrégulières ; m.n cellules par tuile (4, 8 ou 16)
    const w = b['w' + m.n], dist = m.dist ?? 0.03, ech0 = LX / m.n;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, U = u + (ech(b.moyen, u * 2, v * 2) - 0.5) * dist, V = v + (ech(b.moyen, u * 2 + 0.37, v * 2 + 0.61) - 0.5) * dist, o = y * N + x;
      E[o] = ech(w.bord, U, V) * 0.5 * ech0; ID[o] = w.id[((Math.floor(V * T) & TM) * T) + (Math.floor(U * T) & TM)] + 1;
    }
    const p = N >> 8, W = N - 1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = y * N + x; if (E[o] < 0.25) DIR[o] = borne((E[((y - p) & W) * N + ((x - p) & W)] - E[((y + p) & W) * N + ((x + p) & W)]) * 9 + 0.5) * 2 - 1; } // pente vers le joint
  } else decoupe(m, LX, LZ, rng).forEach((r, id) => {
    const x0 = Math.round(r.x / ux), x1 = Math.round((r.x + r.w) / ux), y0 = Math.round(r.y / uz), y1 = Math.round((r.y + r.h) / uz), sansBout = r.bout === false;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const l = sansBout ? 9 : (x - x0 + 0.5) * ux, d = sansBout ? 9 : (x1 - x - 0.5) * ux, h = (y - y0 + 0.5) * uz, g = (y1 - y - 0.5) * uz, e = Math.min(l, d, h, g), o = (y % N) * N + (x % N);
      E[o] = e; ID[o] = id + 1; DIR[o] = e === g || e === d ? 1 : -1; // lumière du haut à droite (loin)
    }
  });
  const C = spec.c.map(srgb), nc = C.length, J = srgb(spec.joint || '#8f8672'), tac = spec.taches ? srgb(spec.taches[0]) : null, tf = spec.taches ? spec.taches[1] : 0, gr = spec.grain ?? 1, ma = spec.marbre ? srgb(spec.marbre) : null, bois = m.type === 'planches';
  const jl = spec.jl ?? 0.03, bi = spec.biseau ?? 0.09, relief = (spec.relief ?? 1) * 0.11, rides = spec.rides || 0, d0 = Math.log2(N / T); // d0 : pas entre la texture et les bruits de 256
  let maxId = 0; for (let i = 0; i < ID.length; i++) if (ID[i] > maxId) maxId = ID[i]; const H1 = new Float32Array(maxId + 1), H2 = new Float32Array(maxId + 1); for (let i = 0; i <= maxId; i++) { H1[i] = hache(i * 3 + 1); H2[i] = hache(i * 7 + 5); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x, u = x / N, v = y / N, id = ID[o], h1 = H1[id], h2 = H2[id], t0 = (y >> d0) * T + (x >> d0), a = b.gros[t0], f = b.fin[((y >> d0 - 1) & TM) * T + ((x >> d0 - 1) & TM)], g = b.grain[((y * 2) & TM) * T + ((x * 2) & TM)], e = E[o] + (bois ? 0 : (f - 0.5) * 0.03);
    const c0 = C[(h1 * nc) | 0], c1 = C[(h2 * nc) | 0], mel = id ? h2 * 0.5 : doux(0.35, 0.65, a);
    let r = lerp(c0[0], c1[0], mel), V = lerp(c0[1], c1[1], mel), B = lerp(c0[2], c1[2], mel);
    let k = 1 + (a - 0.5) * 0.1 + (f - 0.5) * 0.08 * gr + (g - 0.5) * 0.07 * gr;
    if (bois) { const s = ech(b.fin, u * 0.16 + h1, v * 5 + h2), n = ech(b.moyen, u * 0.6 + h2, v * 7 + h1); k *= 0.93 + (h1 - 0.5) * 0.07 + s * 0.12 + Math.sin(n * 30) * 0.018; }
    if (rides) k += Math.sin((v * 9 + (a - 0.5) * 3 + (ech(b.moyen, u, v) - 0.5) * 1.6) * 6.2832) * 0.022 * rides;
    if (tac) { const q = doux(0.5, 0.75, ech(b.moyen, u + 0.4, v + 0.2) * 0.6 + a * 0.4) * tf; r = lerp(r, tac[0], q); V = lerp(V, tac[1], q); B = lerp(B, tac[2], q); }
    if (ma) { const w = (ech(b.gros, u + h1 * 3, v + h2 * 3) - 0.5) * 1.1, n = Math.abs(ech(b.moyen, u * 0.8 + w * 0.35 + h2, v * 0.8 + w * 0.2 + h1) - 0.5), q = (1 - doux(0, 0.045, n)) * 0.3 + (1 - doux(0, 0.012, n)) * 0.2; r = lerp(r, ma[0], q); V = lerp(V, ma[1], q); B = lerp(B, ma[2], q); }
    if (id) { const jo = doux(jl * 0.35, jl * 1.15, e), ch = (1 - doux(jl, jl + bi, e)) * jo, q = 0.94 + f * 0.12; k *= 1 + ch * DIR[o] * relief; r = lerp(J[0] * q, r * k, jo); V = lerp(J[1] * q, V * k, jo); B = lerp(J[2] * q, B * k, jo); } else { r *= k; V *= k; B *= k; }
    const q = o * 4; out[q] = r > 255 ? 255 : r; out[q + 1] = V > 255 ? 255 : V; out[q + 2] = B > 255 ? 255 : B; out[q + 3] = 255;
  }
  // touches posées après coup : gravillons éclairés, fines fissures
  const teinte = (px, py, f, c) => { const q = ((py + N) % N * N + (px + N) % N) * 4; for (let i = 0; i < 3; i++) out[q + i] = Math.min(255, c ? lerp(out[q + i], c[i], f) : out[q + i] * f); };
  if (spec.semis) {
    const [n, hex, r0, r1] = spec.semis, c0 = srgb(hex);
    for (let i = 0; i < n; i++) { const cx = rng() * N, cy = rng() * N, R = rng.range(r0, r1) / ux, s = 0.86 + rng() * 0.28, c = c0.map((z) => z * s), k = Math.ceil(R * 1.5); for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x++) { const d = Math.hypot(x, y * 1.2) / R, om = Math.hypot(x + R * 0.45, y * 1.2 + R * 0.4) / R, px = Math.floor(cx + x), py = Math.floor(cy + y); if (d < 1) teinte(px, py, 0.85, c.map((z) => z * (1 + (x + y) / R * 0.1))); else if (om < 1) teinte(px, py, 0.84); } }
  }
  for (let i = 0; i < (spec.fissures || 0); i++) { let px = rng() * N, py = rng() * N, a = rng() * 6.28; const l = rng.int(40, 90) * N / 1024; for (let j = 0; j < l; j++) { a += rng.range(-0.35, 0.35); px += Math.cos(a) * 1.6; py += Math.sin(a) * 1.6; const x = Math.floor(px), y = Math.floor(py); teinte(x, y, 0.7); teinte(x + 1, y, 0.82); teinte(x, y + 1, 1.06); } }
  return out;
}

// ---------- atlas canvas ----------
function toile(n, m = n) { const c = document.createElement('canvas'); c.width = n; c.height = m; return [c, c.getContext('2d')]; }
function versTexture(c, srgbOui = true) { const t = new THREE.CanvasTexture(c); if (srgbOui) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; }
// Décalques 4×2, blancs ou gris, teintés par instance : petites touches le long des bords.
export const DEC = { feuilles: 0, touffe: 1, cailloux: 2, eclats: 3, petales: 4, os: 5, voile: 6, racines: 7 };
let _dec = null;
export function texDecalques() {
  if (_dec) return _dec;
  const S = 192, [c, x] = toile(S * 4, S * 2), rng = makeRng('decalques'), H = S / 2;
  const cel = (i, f) => { x.save(); x.beginPath(); x.rect((i % 4) * S, Math.floor(i / 4) * S, S, S); x.clip(); x.translate((i % 4) * S + H, Math.floor(i / 4) * S + H); f(); x.restore(); };
  const floue = (px, py, r, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.6})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
  cel(0, () => { for (let i = 0; i < 46; i++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * H * 0.86, g = rng.int(150, 255); x.save(); x.translate(Math.cos(a) * d, Math.sin(a) * d); x.rotate(rng() * 6.28); x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.ellipse(0, 0, rng.range(6, 9), rng.range(3, 4.5), 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(80,80,80,.7)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-7, 0); x.lineTo(9, 0); x.stroke(); x.restore(); } });
  cel(1, () => { for (let i = 0; i < 260; i++) { const a = rng() * 6.28, d = Math.pow(rng(), 0.7) * H * 0.72, g = rng.int(120, 255), l = rng.range(10, 22), b = a + rng.range(-0.8, 0.8); x.strokeStyle = `rgb(${g},${g},${g})`; x.lineWidth = rng.range(1.6, 3.4); x.beginPath(); x.moveTo(Math.cos(a) * d, Math.sin(a) * d); x.lineTo(Math.cos(a) * d + Math.cos(b) * l, Math.sin(a) * d + Math.sin(b) * l); x.stroke(); } });
  cel(2, () => { for (let i = 0; i < 34; i++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * H * 0.82, r = rng.range(3, 9), px = Math.cos(a) * d, py = Math.sin(a) * d; x.fillStyle = 'rgba(30,30,30,.45)'; x.beginPath(); x.ellipse(px - r * 0.35, py + r * 0.4, r * 1.1, r * 0.8, 0, 0, 7); x.fill(); const g = rng.int(150, 235); x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.ellipse(px, py, r, r * 0.75, rng() * 3, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(px + r * 0.25, py - r * 0.25, r * 0.5, r * 0.3, 0, 0, 7); x.fill(); } });
  cel(3, () => { for (let i = 0; i < 30; i++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * 72, r = rng.range(4, 13); x.save(); x.translate(Math.cos(a) * d, Math.sin(a) * d); x.rotate(rng() * 6.28); const g = rng.int(140, 255); x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.moveTo(-r, r * 0.4); x.lineTo(0, -r); x.lineTo(r, r * 0.5); x.fill(); x.restore(); } });
  cel(4, () => { for (let i = 0; i < 40; i++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * 78, g = rng.int(190, 255); x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.ellipse(Math.cos(a) * d, Math.sin(a) * d, rng.range(3, 5.5), rng.range(2, 3.4), rng() * 3, 0, 7); x.fill(); } });
  cel(5, () => { x.lineCap = 'round'; for (let i = 0; i < 7; i++) { const a = rng() * 6.28, px = rng.range(-50, 50), py = rng.range(-50, 50), l = rng.range(16, 28); x.strokeStyle = '#eee'; x.lineWidth = 6; x.beginPath(); x.moveTo(px - Math.cos(a) * l, py - Math.sin(a) * l); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); x.fillStyle = '#fff'; for (const s of [-1, 1]) for (const t of [-0.5, 0.5]) { x.beginPath(); x.arc(px + Math.cos(a) * l * s + Math.cos(a + 1.57) * 5 * t * 2, py + Math.sin(a) * l * s + Math.sin(a + 1.57) * 5 * t * 2, 4.6, 0, 7); x.fill(); } } x.fillStyle = '#fff'; x.beginPath(); x.arc(6, 0, 17, 0, 7); x.fill(); x.fillRect(-3, 8, 18, 15); x.fillStyle = '#222'; for (const s of [-6.5, 6.5]) { x.beginPath(); x.arc(6 + s, 1, 4.6, 0, 7); x.fill(); } });
  cel(6, () => { for (let i = 0; i < 26; i++) { x.save(); x.translate(rng.range(-30, 30), rng.range(-58, 58)); x.scale(1, 0.24); floue(0, 0, rng.range(26, 56), 0.34); x.restore(); } });
  cel(7, () => { x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { let px = -H * 0.9, py = rng.range(-60, 60), w = rng.range(5, 11); for (let j = 0; j < 14; j++) { x.lineWidth = w; const nx = px + 12, ny = py + rng.range(-8, 8); x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; w *= 0.88; } } });
  return (_dec = versTexture(c, true));
}
// Sprites 4×4 : bouffées de brume, nuages, lune, soleil, halo, éclair, fumée, aurore, étoiles
export const SPR = { brume: 0, nuage: 1, nuage2: 2, lune: 3, soleil: 4, halo: 5, eclair: 6, fumee: 7, aurore: 8, nuage3: 10, etoiles: 11 };
let _spr = null;
export function texSprites() {
  if (_spr) return _spr;
  const S = 160, [c, x] = toile(S * 4), rng = makeRng('sprites'), H = 128, b = bruits();
  const org = (i) => [(i % 4) * S, Math.floor(i / 4) * S];
  const cel = (i, f) => { const [ox, oy] = org(i); x.save(); x.beginPath(); x.rect(ox + 1, oy + 1, S - 2, S - 2); x.clip(); x.translate(ox + S / 2, oy + S / 2); x.scale(S / 256, S / 256); f(); x.restore(); };
  const pixels = (i, f) => { const im = x.createImageData(S, S); for (let q = 0; q < S * S; q++) { const r = f((q % S) / S * 2 - 1, Math.floor(q / S) / S * 2 - 1); im.data[q * 4] = r[0]; im.data[q * 4 + 1] = r[1]; im.data[q * 4 + 2] = r[2]; im.data[q * 4 + 3] = r[3]; } const [ox, oy] = org(i); x.putImageData(im, ox, oy); };
  pixels(0, (u, v) => { const n = ech(b.gros, u * 0.3 + 0.1, v * 0.3 + 0.2) * 0.7 + ech(b.moyen, u * 0.3, v * 0.3) * 0.3, d = Math.hypot(u, v), a = doux(1, 0.1, d) * doux(0.3, 0.68, n + (1 - d) * 0.22); return [255, 255, 255, a * 235]; });
  // cumulus : boules empilées éclairées par le haut
  const nuage = (i, n, larg, gr) => { const r = makeRng(gr), P = []; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n * 2 - 1, h = (1 - u * u); P.push([u * larg, 0.42 - h * 0.34 * r.range(0.5, 1.25), 0.13 + h * 0.2 * r.range(0.7, 1.2)]); if (h > 0.4) P.push([u * larg * 0.8, 0.36 - h * 0.5 * r.range(0.6, 1.1), 0.12 + h * 0.14]); }
    pixels(i, (u, v) => { let hx = 0, z = -9; for (const [px, py, R] of P) { const dx = u - px, dy = v - py, d = dx * dx + dy * dy, R2 = R * R; if (d < R2 * 1.06) { const h = Math.sqrt(Math.max(0, R2 - d)) + R * 0.2, l = -dy / R * 0.62 + dx / R * 0.22 + 0.35; if (h > z) { z = h; hx = l; } } }
      if (z < -5) return [255, 255, 255, 0]; const n2 = ech(b.moyen, u * 0.5, v * 0.5) - 0.5, l = borne(0.62 + hx * 0.38 + n2 * 0.2), a = doux(0.02, 0.09, z) * (1 - doux(0.4, 0.62, v)); return [lerp(158, 255, l), lerp(176, 254, l), lerp(208, 252, l), a * 255]; }); };
  nuage(1, 7, 0.66, 'n1'); nuage(2, 5, 0.6, 'n2'); nuage(10, 9, 0.74, 'n3');
  pixels(3, (u, v) => { const d = Math.hypot(u, v) / 0.62, cr = ech(b.w8.d1, u * 0.5 + 0.2, v * 0.5 + 0.1), n = ech(b.gros, u * 0.5, v * 0.5); if (d < 1) { const l = 0.8 + (n - 0.5) * 0.7 - (cr < 0.24 ? 0.12 : 0); return [255 * borne(l + 0.1), 250 * borne(l + 0.08), 228 * borne(l + 0.06), 255 * doux(1, 0.97, d)]; } return [255, 246, 220, 90 * Math.pow(borne(1 - (d - 1) / 0.6), 2)]; });
  pixels(4, (u, v) => { const d = Math.hypot(u, v); return [255, 255, 255, 255 * borne(Math.pow(borne(1 - d), 2.4) * 0.8 + doux(0.24, 0.2, d))]; });
  pixels(5, (u, v) => { const d = Math.hypot(u, v); return [255, 255, 255, 255 * Math.pow(borne(1 - d), 2.2)]; });
  cel(6, () => { const g = (px, py, a, l, w) => { x.lineCap = 'round'; for (let i = 0; i < l; i++) { const nx = px + rng.range(-14, 14) + a * 6, ny = py + 17; for (const [ww, al] of [[w * 5, 0.13], [w * 2.4, 0.3], [w, 1]]) { x.strokeStyle = `rgba(255,255,255,${al})`; x.lineWidth = ww; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); } px = nx; py = ny; if (w > 2 && rng() < 0.3) g(px, py, rng.range(-2, 2), 5, w * 0.5); } }; g(0, -H + 10, 0, 13, 4); });
  pixels(7, (u, v) => { const r = 0.24 + (1 - v) * 0.32, w = (ech(b.gros, 0.4, v * 0.35) - 0.5) * 0.7, n = ech(b.moyen, u * 0.35, v * 0.35) * 0.6 + ech(b.gros, u * 0.4 + 0.3, v * 0.4) * 0.4, d = Math.abs(u + w * (1 - v) * 0.5) / r, a = doux(1, 0.3, d + (0.5 - n) * 1.2) * doux(1, 0.85, v) * doux(-1, -0.5, v), l = borne(0.42 + n * 0.62 - d * 0.16); return [255 * l, 255 * l, 255 * l, a * 240]; });
  pixels(8, (u, v) => { const w = Math.sin(u * 3.4 + 0.6) * 0.2 + (ech(b.gros, u * 0.3, 0.3) - 0.5) * 0.5, h = v - w, r = ech(b.fin, u * 0.5, 0.2) * 0.6 + 0.4, a = h < 0.45 ? Math.exp(-(0.45 - h) * 2.4) * doux(0.45, 0.38, h) * r * doux(-1, -0.7, v) * doux(1, 0.6, Math.abs(u)) : 0, k = borne((0.45 - h) * 0.9); return [lerp(110, 150, k), lerp(255, 120, k), lerp(190, 255, k), a * 235]; });
  cel(11, () => { for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,255,255,${rng.range(0.4, 1)})`; x.beginPath(); x.arc(rng.range(-H, H), rng.range(-H, H), rng.range(0.8, 2.4), 0, 7); x.fill(); } });
  return (_spr = versTexture(c, true));
}
