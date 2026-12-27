// Décors du jeu : 10 thèmes × 4 variantes × 4 ambiances. Voir CONTRACT.md (section Décors).
// Principe : chaque pièce (bord, flanc) est une géométrie fusionnée, instanciée par tronçon de 24 unités et recyclée devant la caméra.
// En jeu la caméra plonge d'environ 33° : l'horizon et le lointain ferment le haut de l'image, au-dessus du bandeau de l'interface. Les tout derniers tronçons
// ne servent qu'aux vues basses (menus, vignettes) ; en vue très plongeante, le lointain n'est pas dessiné non plus (voir Cadre).
import * as THREE from 'three';
import { makeRng, hashStr } from '../core/rng.js';
import { WORLDS } from '../data/worlds.js';
import { bend } from './bend.js';
import { Decor, terrain, rvb } from './worlds/kit.js';
import { texSol } from './worlds/textures.js';
import { uniformes, matDecor, matSol, matDecalque, matFluide, matSprites, matParticules } from './worlds/materiaux.js';
import { ambiance } from './worlds/ambiances.js';
import { THEMES } from './worlds/themes.js';

const LT = 24; // longueur d'un tronçon
const PRES = 7; // tronçons dessinés quand la caméra plonge : de 31 derrière l'armée à 113 devant au moins, là où la brume finit de tout couvrir
const OMBRES = 4; // tronçons dans la carte d'ombre, qui s'arrête à 45 devant l'armée
const REGLAGES = { haute: { n: 9, tex: 1024, part: 1, dec: 3, ombres: true }, moyenne: { n: 8, tex: 1024, part: 0.6, dec: 2, ombres: true }, basse: { n: 7, tex: 512, part: 0.35, dec: 0, ombres: false } };
const mod = (a, n) => ((a % n) + n) % n;
const hache = (a, b, c) => { let h = Math.imul((a | 0) + 0x51ed, 0x9e3779b1) ^ Math.imul((b | 0) + 0x27d4, 0x85ebca6b) ^ Math.imul((c | 0) + 0x1656, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };

// Nœud prévenu par three de la caméra utilisée, avant le tri de ses enfants : règle le nombre de tronçons et cache le lointain en vue plongeante.
class Cadre extends THREE.Object3D {
  constructor(pieces) { super(); this.isLOD = true; this.autoUpdate = true; this.pieces = pieces; this.fond = []; }
  update(camera) { const plonge = camera.matrixWorld.elements[9]; for (const p of this.pieces) p.mesh.count = plonge > 0.45 ? p.pres : p.n; for (const m of this.fond) m.visible = plonge < 0.74; } // sinus de la plongée
}

export function buildWorld(level, quality = 'haute') {
  level = level || {};
  const nomTheme = THEMES[level.theme] ? level.theme : (WORLDS[(level.world || 1) - 1] || WORLDS[0]).theme, theme = THEMES[nomTheme], Q = REGLAGES[quality] || REGLAGES.moyenne;
  const v = mod(level.variant || 0, 4), amb = level.ambience || 'jour', hw = (level.width || 14) / 2, longueur = level.length || 400;
  const graine = (typeof level.seed === 'number' ? level.seed : hashStr(String(level.seed ?? level.id ?? nomTheme + v))) >>> 0, rng = makeRng(graine ^ 0x5bd1e995);
  const A = ambiance(nomTheme, amb, (level.mutators || []).includes('brume'));
  // contexte transmis aux thèmes ; sv = sous-variante tirée de la graine (accessoires, teintes)
  const c = { v, sv: rng.int(0, 2), amb, nuit: amb === 'nuit', tempete: amb === 'tempete', crep: amb === 'crepuscule', hw, len: LT, rng, A };
  c.terrain = (k, prof, o) => terrain(k, hw, LT, prof, o);
  const V = theme.variantes[v], val = (x) => typeof x === 'function' ? x(c) : x;

  // ---------- uniformes, matériaux ----------
  const U = uniformes(); U.uNuit.value = A.nuit; U.uVent.value = A.vent; U.uLum.value.set(...A.lum); const hz = rvb(A.ciel[1]); U.uCiel.value.set(hz[0], hz[1], hz[2]);
  const vallee = val(V.vallee === undefined ? theme.vallee : V.vallee);
  if (vallee) { // voile qui noie le bas des vallées, teinté entre sa couleur et celle de l'horizon
    const q = vallee.c ? rvb(vallee.c) : hz, m = vallee.mel ?? 0.5; U.uVallee.value.set(vallee.y0, vallee.y1, vallee.f, 0);
    U.uValleeC.value.set(q[0] * (1 - m) + hz[0] * m, q[1] * (1 - m) + hz[1] * m, q[2] * (1 - m) + hz[2] * m); if (vallee.c && !vallee.lueur) U.uValleeC.value.multiply(U.uLum.value.clone().lerp(new THREE.Vector3(1, 1, 1), m));
  }
  U.uFondu.value.set(A.brume[1] * 0.7, A.brume[1] * 0.98);
  const group = new THREE.Group(), pieces = [], cadre = new Cadre(pieces); group.name = 'decor-' + nomTheme; group.add(cadre);
  const aJeter = [], suivre = (x) => { aJeter.push(x); return x; }, mDecor = suivre(matDecor(U)), atelier = () => new Decor(makeRng(rng.int(1, 1e9)));
  const poserMaille = (m, o) => { m.frustumCulled = false; m.castShadow = !!o.ombre && Q.ombres; m.receiveShadow = o.recoit !== false; m.renderOrder = o.ordre || 0; m.name = o.nom || ''; cadre.add(m); return m; };
  const jeterOmbre = (p) => { let n = 0; p.mesh.onBeforeShadow = () => { n = p.mesh.count; p.mesh.count = Math.min(n, p.ombre); }; p.mesh.onAfterShadow = () => { p.mesh.count = n; }; };
  const maille = (geo, mat, cap, o = {}) => { const m = new THREE.InstancedMesh(suivre(geo), mat, cap); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return poserMaille(m, o); };
  const fixe = (geo, mat, o = {}) => poserMaille(new THREE.Mesh(suivre(geo), mat), o);
  const lot = (mesh, p = {}) => { const q = { mesh, halos: [], mobiles: [], n: 0, pres: 0, ombre: 0, ...p }; pieces.push(q); if (mesh.castShadow) jeterOmbre(q); return q; };

  // ---------- pièces latérales ----------
  const NT = Math.min(Q.n, Math.ceil((A.brume[1] + 64) / LT)); // inutile d'aller au-delà de la brume
  const piece = (f, nom) => { const k = atelier(); f(k, c, LT); return lot(maille(k.fin(), mDecor, NT * 2, { ombre: true, nom }), { halos: k.halos, mobiles: k.mobiles }); };
  const bords = V.bords.map((f) => piece(f, 'bord')), flancs = V.flancs.map((f) => piece(f, 'flanc'));
  // ordre des pièces de chaque côté : sac mélangé, jamais deux voisines identiques
  const sac = (n, poids) => { const s = []; let der = -1; for (let i = 0; i < 12; i++) { let t = 0, x; do { x = poids ? rng.pick(poids) : rng.int(0, n - 1); } while (n > 1 && (x === der || (i === 11 && x === s[0])) && t++ < 30); s.push(x); der = x; } return s; };
  const g0 = V.gauche || null, d0 = V.droite || null, miroir = rng() < 0.5, sacG = sac(flancs.length, miroir ? d0 : g0), sacD = sac(flancs.length, miroir ? g0 : d0), sacB = [sac(bords.length), sac(bords.length)];

  // ---------- sol ----------
  const spec = { ...val(V.sol) }; spec.teinte = A.sol;
  const sol = lot(maille(geoPiste(hw), suivre(matSol(U, texSol({ ...spec, cle: nomTheme + '_' + (spec.cle ?? v) }, Q.tex), spec)), NT, { nom: 'sol' }));

  // ---------- décalques : quelques touffes, cailloux ou feuilles le long des bords, jamais au milieu ----------
  const decs = V.decals || theme.decals || [], nDec = decs.length ? Q.dec : 0; let dec = null, celA = null;
  if (nDec) {
    const g = new THREE.PlaneGeometry(1, 1), n = NT * nDec; g.rotateX(-Math.PI / 2); celA = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('cel', celA);
    dec = lot(maille(g, suivre(matDecalque(U)), n, { ordre: 1, nom: 'decalques' })); dec.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  }

  // ---------- fluide ----------
  const F = val(V.fluide === undefined ? theme.fluide : V.fluide); let nappe = null;
  if (F) { nappe = fixe(geoFluide(F.vague ? 24 : 2), suivre(matFluide(U, F.type, F.amb && F.amb[amb] ? F.amb[amb] : F.c, { soleil: A.soleil[0], rive: F.rive === false ? 1e4 : hw + (F.rive ?? 1.2), vague: F.vague || 0, voile0: F.voile0, voile1: F.voile1 })), { recoit: false, nom: 'fluide' }); nappe.position.y = F.y; }

  // ---------- lointain et ciel ----------
  const fond = (m) => { m.matrixAutoUpdate = false; cadre.fond.push(m); return m; };
  const kl = atelier(); kl.voile = 0.3; (V.lointain || theme.lointain)(kl, c); if (kl.n) fond(fixe(kl.fin(), suivre(matDecor(U, true)), { recoit: false, nom: 'lointain' }));
  const listeCiel = [...((V.ciel || theme.ciel) ? (V.ciel || theme.ciel)(c) : [])]; for (const h of kl.halos) listeCiel.push({ x: h.x, y: h.y, z: h.z, w: h.t, h: h.t, cel: 5, mode: 1 + (h.type === 2 ? 8 : 4), c: [h.r, h.g, h.b], a: 0.8 });
  if (c.tempete) for (let i = 0; i < 3; i++) listeCiel.push({ x: rng.range(-34, 34), y: 17, z: -165, w: 20, h: 40, cel: 6, mode: 1, c: '#e4ecff', a: 1 });
  if (listeCiel.length) { const m = fond(fixe(geoSprites(listeCiel.length), suivre(matSprites(U, true)), { recoit: false, ordre: 2, nom: 'ciel' })); listeCiel.forEach((s, i) => ecrire(m.geometry, i, s.x, s.y, s.z, s.ph ?? rng(), s.w, s.h, s.cel, s.mode || 0, s.c, s.a ?? 1)); m.geometry.instanceCount = listeCiel.length; }

  // ---------- halos et brumes au ras du sol (réécrits à chaque recyclage) ----------
  const br = val(V.brume === undefined ? theme.brume : V.brume), nBr = br ? Math.round(br.n * (quality === 'basse' ? 0.5 : 1)) : 0; let maxH = 0; for (const p of pieces) maxH = Math.max(maxH, p.halos.length * 2); const capH = Math.min(500, NT * (4 * maxH + nBr));
  const halos = capH ? fixe(geoSprites(capH), suivre(matSprites(U)), { recoit: false, ordre: 3, nom: 'halos' }) : null; let nH = 0;
  function poserHalo(h, a, o) { // a, o : matrice de la pièce (Float32Array, décalage)
    if (nH + 2 > capH) return; const x = a[o] * h.x + a[o + 8] * h.z + a[o + 12], y = h.y + a[o + 13], z = a[o + 2] * h.x + a[o + 10] * h.z + a[o + 14], ph = mod(x * 0.37 + z * 0.13, 1);
    ecrireRvb(halos.geometry, nH++, x, y, z, ph, h.t, h.t, 5, h.type === 2 ? 9 : 13, h.r, h.g, h.b, h.type === 2 ? 0.45 : 0.55);
    if (h.type === 1) ecrireRvb(halos.geometry, nH++, x - a[o] * 1.4, h.ys + 0.05, z - a[o + 2] * 1.4, ph, h.t * 2.6, h.t * 2.6, 5, 14, h.r, h.g, h.b, theme.tache ?? 0.3); // tache tirée vers la piste
  }

  // ---------- pièces tournantes ----------
  let mobiles = null, nM = 0; const mob = V.mobile || theme.mobile, tM = [];
  if (mob && flancs.some((p) => p.mobiles.length)) { const k = atelier(); mob(k, c); mobiles = maille(k.fin(), mDecor, 24, { nom: 'mobiles' }); for (let i = 0; i < 24; i++) tM.push({ x: 0, y: 0, z: 0, ry: 0, s: 1, v: 0 }); }

  // ---------- particules ----------
  const P = (V.part && V.part[amb]) || (theme.part && theme.part[amb]);
  if (P) { const n = Math.round(P.n * Q.part), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); for (let i = 0; i < a.length; i++) a[i] = rng(); g.setAttribute('graine', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; fixe(g, suivre(matParticules(U, P)), { recoit: false, ordre: 4, nom: 'particules' }); }

  // ---------- recyclage ----------
  function poser(p, z, sens) { // sens 1 : côté droit ; -1 : même pièce tournée d'un demi-tour pour le côté gauche. Écrit directement dans la matrice d'instance
    const a = p.mesh.instanceMatrix.array, o = p.n++ * 16; a.fill(0, o, o + 16); a[o] = a[o + 10] = sens; a[o + 5] = a[o + 15] = 1; a[o + 14] = z;
    for (let i = 0; i < p.halos.length; i++) poserHalo(p.halos[i], a, o);
    if (mobiles) for (let i = 0; i < p.mobiles.length && nM < 24; i++) { const q = p.mobiles[i], t = tM[nM++]; t.x = sens * q.x; t.y = q.y; t.z = sens * q.z + z; t.ry = q.ry + (sens < 0 ? Math.PI : 0); t.s = q.s; t.v = q.vit; }
  }
  function decalque(i, j, zc) {
    const d = decs[Math.floor(hache(i, j, 7 + graine) * decs.length) % decs.length], r = hache(i, j, 11) * 6.283, s = (d.s || 1) * (0.75 + hache(i, j, 13) * 0.5), a = dec.mesh.instanceMatrix.array, n = dec.n++, o = n * 16, cs = Math.cos(r) * s, sn = Math.sin(r) * s, q = rvb(d.c), e = dec.mesh.instanceColor.array;
    a.fill(0, o, o + 16); a[o] = a[o + 10] = cs; a[o + 2] = -sn; a[o + 8] = sn; a[o + 5] = a[o + 15] = 1; a[o + 12] = (hache(i, j, 3) < 0.5 ? -1 : 1) * (hw - 0.3 - hache(i, j, 17) * 0.8); a[o + 13] = 0.012 + (n % 5) * 0.0015; a[o + 14] = zc + (hache(i, j, 5) - 0.5) * LT;
    e[n * 3] = q[0]; e[n * 3 + 1] = q[1]; e[n * 3 + 2] = q[2]; celA.array[n * 2] = d.cel; celA.array[n * 2 + 1] = d.a ?? 0.8;
  }
  function brumes(i, zc) { for (let j = 0; j < nBr && nH < capH; j++) { const s = hache(i, j, 31) < 0.5 ? -1 : 1, d = br.d0 + hache(i, j, 37) * (br.d1 - br.d0), t = br.t * (0.7 + hache(i, j, 41) * 0.7); ecrire(halos.geometry, nH++, s * (hw + d), br.y + hache(i, j, 43) * (br.dy || 1), zc + (hache(i, j, 47) - 0.5) * LT, hache(i, j, 53), t, t * (br.ap || 0.45), br.cel || 0, 0, br.c, br.a); } }
  let i0 = NaN;
  function recycler(debut) {
    i0 = debut; nH = nM = 0; for (const p of pieces) p.n = p.pres = p.ombre = 0;
    for (let t = 0; t < NT; t++) {
      const i = debut + t, zc = -(i + 0.5) * LT; poser(sol, zc, 1);
      poser(bords[sacB[0][mod(i, 12)]], zc, 1); poser(bords[sacB[1][mod(i + 5, 12)]], zc, -1); poser(flancs[sacD[mod(i, 12)]], zc, 1); poser(flancs[sacG[mod(i + 3, 12)]], zc, -1);
      for (let j = 0; j < nDec; j++) decalque(i, j, zc);
      brumes(i, zc); if (t < PRES) for (const p of pieces) p.pres = p.n; if (t < OMBRES) for (const p of pieces) p.ombre = p.n;
    }
    for (const p of pieces) { p.mesh.count = p.n; p.mesh.instanceMatrix.needsUpdate = true; }
    if (dec) dec.mesh.instanceColor.needsUpdate = celA.needsUpdate = true;
    if (halos) { const g = halos.geometry; g.instanceCount = nH; halos.visible = nH > 0; g.attributes.iPos.needsUpdate = g.attributes.iTai.needsUpdate = g.attributes.iCol.needsUpdate = true; } if (mobiles) { mobiles.count = nM; mobiles.visible = nM > 0; }
  }

  // ---------- lointain calé sur l'horizon : la courbure ferait plonger un bloc aussi éloigné sous le sol ----------
  const H = 11, DL = 130, UL = DL - 6;
  function caler(camZ) {
    const b = bend.uBend.value, by = b.y; let u = UL, py = by * UL * UL / DL, oy = 0;
    if (by < -1e-5) { const t = -6 + Math.sqrt(36 + H / -by); if (t < UL) { u = t; py = 2 * by * t; oy = H; } }
    const px = Math.max(-0.13, Math.min(0.13, b.x * u * u / (u + 6))), z0 = -camZ + Math.min(1, Math.max(0, camZ / longueur)) * 22, zc = -camZ + 9; // le lointain se rapproche au fil du niveau
    for (const m of cadre.fond) { const e = m.matrix.elements; e[8] = -px; e[9] = -py; e[12] = px * (zc - z0); e[13] = oy + py * (zc - z0); e[14] = z0; m.matrixWorldNeedsUpdate = true; }
  }

  // ---------- mise à jour ----------
  let eclairT = 3 + rng() * 5, eclairV = 0;
  const monde = {
    group,
    update(camZ, dt, time) {
      U.uTemps.value = time % 3600; U.uCam.value = -camZ;
      const d = Math.floor((camZ - 31) / LT); if (d !== i0) recycler(d);
      if (nappe) nappe.position.z = -camZ; caler(camZ);
      if (mobiles) { const a = mobiles.instanceMatrix.array; for (let i = 0; i < nM; i++) { const t = tM[i], w = time * t.v + i, cw = Math.cos(w) * t.s, sw = Math.sin(w) * t.s, cy = Math.cos(t.ry), sy = Math.sin(t.ry), o = i * 16; a[o] = cy * cw; a[o + 1] = sw; a[o + 2] = -sy * cw; a[o + 4] = -cy * sw; a[o + 5] = cw; a[o + 6] = sy * sw; a[o + 8] = sy * t.s; a[o + 9] = 0; a[o + 10] = cy * t.s; a[o + 12] = t.x; a[o + 13] = t.y; a[o + 14] = t.z; a[o + 3] = a[o + 7] = a[o + 11] = 0; a[o + 15] = 1; } mobiles.instanceMatrix.needsUpdate = true; }
      if (c.tempete) { eclairT -= dt; if (eclairT < 0) { eclairT = 6 + hache(Math.floor(time * 10), 3, graine) * 9; eclairV = 1; } eclairV = Math.max(0, eclairV - dt * 2.6); monde.eclair = U.uEclair.value = eclairV > 0.55 ? 0.7 : eclairV > 0.4 ? 0.15 : eclairV * 1.2; }
    },
    sky: { top: A.ciel[0], horizon: A.ciel[1], bottom: A.ciel[2] },
    fog: { color: A.ciel[1], near: A.brume[0], far: A.brume[1] },
    sun: { color: A.soleil[0], intensity: A.soleil[1], dir: [miroir ? -A.dir[0] : A.dir[0], A.dir[1], A.dir[2]] },
    hemi: { sky: A.hemi[0], ground: A.hemi[1], intensity: A.hemi[2] },
    bend: [(level.curve || [0, 0])[0], (level.curve || [0, 0])[1]],
    ground: { tint: spec.c[0] },
    eclair: 0, // 0..1 pendant un éclair d'orage (le rendu éclaircit le ciel et la lumière)
    dispose() { for (const x of aJeter) x.dispose(); for (const p of pieces) p.mesh.dispose(); if (mobiles) mobiles.dispose(); cadre.clear(); group.clear(); if (group.parent) group.parent.remove(group); },
  };
  monde.update(0, 0, 0);
  return monde;
}

// ---------- géométries de base ----------
function geoPiste(hw) { // bande subdivisée en z (courbure) ; attribut bord = distance au bord
  const xs = [-hw - 0.4, -hw, -hw + 1, 0, hw - 1, hw, hw + 0.4], nz = 12, P = [], B = [], I = [], n = xs.length;
  for (let j = 0; j <= nz; j++) for (const x of xs) { P.push(x, 0, (0.5 - j / nz) * LT); B.push(hw - Math.abs(x)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(), nb = B.length, N = new Float32Array(nb * 3); for (let i = 0; i < nb; i++) N[i * 3 + 1] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nb * 2), 2)); g.setAttribute('bord', new THREE.Float32BufferAttribute(B, 1)); g.setIndex(I); return g;
}
function geoFluide(nx) { // nappe qui suit la caméra, mailles serrées près d'elle
  const nz = 56, P = [], I = []; for (let j = 0; j <= nz; j++) { const f = j / nz, z = 75 - 385 * Math.pow(f, 1.4); for (let i = 0; i <= nx; i++) P.push((i / nx - 0.5) * 420, 0, z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
function geoSprites(n) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
  for (const a of ['iPos', 'iTai', 'iCol']) { const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, t); }
  g.instanceCount = 0; return g;
}
function ecrireRvb(g, i, x, y, z, ph, w, h, cel, mode, r, v, b, a) {
  const p = g.attributes.iPos.array, t = g.attributes.iTai.array, q = g.attributes.iCol.array, o = i * 4;
  p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = ph; t[o] = w; t[o + 1] = h; t[o + 2] = cel; t[o + 3] = mode; q[o] = r; q[o + 1] = v; q[o + 2] = b; q[o + 3] = a;
}
function ecrire(g, i, x, y, z, ph, w, h, cel, mode, c, a) { const q = typeof c === 'string' ? rvb(c) : c; ecrireRvb(g, i, x, y, z, ph, w, h, cel, mode, q[0], q[1], q[2], a); }
