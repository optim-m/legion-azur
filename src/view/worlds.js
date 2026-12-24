// Décors du jeu : 10 thèmes × 4 variantes × 4 ambiances. Voir CONTRACT.md (section Rendu).
// Principe : chaque pièce (bord, flanc) est une géométrie fusionnée, instanciée par tronçon de 24 unités et recyclée devant la caméra.
// Le lointain est un bloc unique qui suit la caméra, calé sur la ligne d'horizon courbée.
import * as THREE from 'three';
import { makeRng, hashStr } from '../core/rng.js';
import { WORLDS } from '../data/worlds.js';
import { bend } from './bend.js';
import { Decor, G, MAT, terrain, terrainAnneau, rvb } from './worlds/kit.js';
import { texSol } from './worlds/textures.js';
import { uniformes, matDecor, matSol, matDecalque, matFluide, matSprites, matParticules } from './worlds/materiaux.js';
import { ambiance } from './worlds/ambiances.js';
import { THEMES } from './worlds/themes.js';
import { creneaux, tourCarree } from './worlds/props.js';

const LT = 24; // longueur d'un tronçon
const REGLAGES = { haute: { n: 9, tex: 1024, part: 1, dec: 6, ombres: true }, moyenne: { n: 8, tex: 1024, part: 0.6, dec: 4, ombres: true }, basse: { n: 7, tex: 512, part: 0.35, dec: 2, ombres: false } };
const mod = (a, n) => ((a % n) + n) % n;
const hache = (a, b, c) => { let h = Math.imul((a | 0) + 0x51ed, 0x9e3779b1) ^ Math.imul((b | 0) + 0x27d4, 0x85ebca6b) ^ Math.imul((c | 0) + 0x1656, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };

export function buildWorld(level, quality = 'haute') {
  level = level || {};
  const nomTheme = THEMES[level.theme] ? level.theme : (WORLDS[(level.world || 1) - 1] || WORLDS[0]).theme, theme = THEMES[nomTheme], Q = REGLAGES[quality] || REGLAGES.moyenne;
  const v = mod(level.variant || 0, 4), amb = level.ambience || 'jour', mode = level.mode || 'assaut', arene = mode === 'arene', larg = level.width || 10, longueur = level.length || 400;
  const graine = (typeof level.seed === 'number' ? level.seed : hashStr(String(level.seed ?? level.id ?? nomTheme + v))) >>> 0, rng = makeRng(graine ^ 0x5bd1e995);
  const A = ambiance(nomTheme, amb, (level.mutators || []).includes('brume'));
  const R = arene ? larg * 1.6 + 0.7 : 0, hw = arene ? R : larg / 2;
  // contexte transmis aux thèmes ; sv = sous-variante tirée de la graine (accessoires, teintes)
  const c = { v, sv: rng.int(0, 2), amb, nuit: amb === 'nuit', tempete: amb === 'tempete', crep: amb === 'crepuscule', hw, len: LT, arene, mode, rng, R, A, haute: quality !== 'basse' };
  c.terrain = (k, prof, o) => { if (!arene) terrain(k, hw, c.len, prof, o); };
  const V = theme.variantes[v], val = (x) => typeof x === 'function' ? x(c) : x;

  // ---------- uniformes, matériaux ----------
  const U = uniformes(); U.uNuit.value = A.nuit; U.uVent.value = A.vent; U.uLum.value.set(...A.lum); const hz = rvb(A.ciel[1]); U.uCiel.value.set(hz[0], hz[1], hz[2]);
  const vallee = val(V.vallee ?? theme.vallee); if (vallee) { U.uVallee.value.set(vallee.y0, vallee.y1, vallee.f, 0); const q = vallee.c ? rvb(vallee.c) : hz, m = vallee.mel ?? 0.5; U.uValleeC.value.set(q[0] * (1 - m) + hz[0] * m, q[1] * (1 - m) + hz[1] * m, q[2] * (1 - m) + hz[2] * m); if (vallee.c && !vallee.lueur) U.uValleeC.value.multiply(U.uLum.value.clone().lerp(new THREE.Vector3(1, 1, 1), m)); }
  if (!arene) U.uFondu.value.set(A.brume[1] * 0.7, A.brume[1] * 0.98);
  const group = new THREE.Group(); group.name = 'decor-' + nomTheme;
  const aJeter = [], suivre = (x) => { aJeter.push(x); return x; };
  const mDecor = suivre(matDecor(U)), geos = [];
  const maille = (geo, mat, cap, o = {}) => { const m = new THREE.InstancedMesh(suivre(geo), mat, cap); m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = !!o.ombre && Q.ombres; m.receiveShadow = o.recoit !== false; m.renderOrder = o.ordre || 0; group.add(m); return m; };
  const fixe = (geo, mat, o = {}) => { const m = new THREE.Mesh(suivre(geo), mat); m.frustumCulled = false; m.castShadow = !!o.ombre && Q.ombres; m.receiveShadow = o.recoit !== false; m.renderOrder = o.ordre || 0; group.add(m); return m; };
  const atelier = () => new Decor(makeRng(rng.int(1, 1e9)));

  // ---------- pièces latérales ----------
  const NT = arene ? 0 : Math.min(Q.n, Math.ceil((A.brume[1] + 64) / LT)), /* inutile d'aller au-delà de la brume */ cap = arene ? 12 : NT * 2;
  const piece = (f, len, ombre) => { const k = atelier(); c.len = len; f(k, c, len); c.len = LT; const geo = k.fin(); geos.push(geo.userData.tris); return { mesh: maille(geo, mDecor, cap, { ombre }), halos: k.halos, mobiles: k.mobiles, n: 0 }; };
  const lBord = arene ? 2 * R : LT, bords = V.bords.map((f) => piece(f, lBord, true));
  const flancs = V.flancs.map((f) => piece(f, LT, true));
  // ordre des pièces de chaque côté : sac mélangé, jamais deux voisines identiques
  const sac = (n, poids) => { const s = []; let der = -1; for (let i = 0; i < 12; i++) { let t = 0, x; do { x = poids ? rng.pick(poids) : rng.int(0, n - 1); } while (n > 1 && (x === der || (i === 11 && x === s[0])) && t++ < 30); s.push(x); der = x; } return s; };
  const g0 = V.gauche || null, d0 = V.droite || null, miroir = rng() < 0.5, sacG = sac(flancs.length, miroir ? d0 : g0), sacD = sac(flancs.length, miroir ? g0 : d0), sacB = [sac(bords.length), sac(bords.length)];

  // ---------- sol ----------
  const spec = { ...val(V.sol) }, ambSol = theme.solAmb ? theme.solAmb(c) : null; if (ambSol) Object.assign(spec, ambSol);
  if (c.tempete && spec.flaque === undefined && !theme.sec) spec.flaque = 0.9;
  spec.clair = (spec.clair || 1) * A.clair;
  const tex = texSol({ ...spec, cle: nomTheme + '_' + (spec.cle ?? v) }, Q.tex), mSol = suivre(matSol(U, tex, spec));
  let sol; const nSol = arene ? 1 : NT;
  if (arene) { sol = maille(geoArene(R), mSol, 1); sol.setMatrixAt(0, new THREE.Matrix4()); sol.count = 1; }
  else sol = maille(geoPiste(hw), mSol, nSol);

  // ---------- décalques ----------
  const decs = V.decals || theme.decals || [], nDec = arene ? Math.round(Q.dec * 5) : Q.dec, capDec = arene ? nDec : NT * nDec; let mDec = null, celA = null;
  if (decs.length && capDec) { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); celA = new THREE.InstancedBufferAttribute(new Float32Array(capDec * 3), 3); g.setAttribute('cel', celA); mDec = maille(g, suivre(matDecalque(U)), capDec, { ordre: 1 }); mDec.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capDec * 3), 3); }

  // ---------- arène : anneau de terrain, coins, et défense : rempart ----------
  const statique = atelier();
  if (arene) {
    const prof = val(V.profil), ray = (t) => R / Math.max(Math.abs(Math.sin(t)), Math.abs(Math.cos(t))); if (prof) terrainAnneau(statique, ray, prof, { n: 48 });
    const coin = V.coin || theme.coin; for (const s of [-1, 1]) for (const t of [-1, 1]) { statique.push(s * (R + 0.6), 0, t * (R + 0.6), 0, 1); if (t < 0) coin ? coin(statique, c) : tourCarree(statique, 0, -0.3, 0, 2, 4.4, { ...c.mur }); else { statique.boite(0, -0.4, 0, 1.7, 1.5, 1.7, { m: MAT.moellon, ...mur(V, theme) }); statique.boite(0, 1.1, 0, 1.95, 0.16, 1.95, { c: mur(V, theme).cc }); } statique.pop(); }
  }
  if (mode === 'defense') rempart(statique, hw, mur(V, theme), theme.rempartToit);
  if (V.unique) V.unique(statique, c);
  const haloFixes = statique.halos.length; if (statique.n) fixe(statique.fin(), mDecor, { ombre: true });

  // ---------- fluide ----------
  const F = val(V.fluide ?? theme.fluide);
  if (F) { const cf = F.amb && F.amb[amb] ? F.amb[amb] : F.c, m = suivre(matFluide(U, F.type, cf, { soleil: A.soleil[0], rive: arene ? 1e4 : F.rive === false ? 1e4 : hw + 1.2, vague: F.vague || 0, voile0: F.voile0, voile1: F.voile1 })); const f = fixe(geoFluide(F.vague ? 24 : 2), m, { recoit: false }); f.position.y = F.y; f.userData.suit = true; }
  const nappe = group.children.find((x) => x.userData.suit) || null;

  // ---------- lointain et ciel ----------
  const kl = atelier(); kl.voile = 0.3; (V.lointain || theme.lointain)(kl, c); const loin = kl.n ? fixe(kl.fin(), suivre(matDecor(U, true)), { recoit: false }) : null; if (loin) loin.matrixAutoUpdate = false;
  const listeCiel = [...((V.ciel || theme.ciel) ? (V.ciel || theme.ciel)(c) : [])]; for (const h of kl.halos) listeCiel.push({ x: h.x, y: h.y, z: h.z, w: h.t, h: h.t, cel: 5, mode: 1 + (h.type === 2 ? 8 : 4), c: [h.r, h.g, h.b], a: 0.8 });
  if (c.tempete) for (let i = 0; i < 3; i++) listeCiel.push({ x: rng.range(-34, 34), y: 17, z: -165, w: 20, h: 40, cel: 6, mode: 1, c: '#e4ecff', a: 1 });
  let ciel = null; if (listeCiel.length) { ciel = fixe(geoSprites(listeCiel.length), suivre(matSprites(U, true)), { recoit: false, ordre: 0 }); listeCiel.forEach((s, i) => ecrire(ciel.geometry, i, s.x, s.y, s.z, s.ph ?? rng(), s.w, s.h, s.cel, s.mode || 0, s.c, s.a ?? 1)); ciel.geometry.instanceCount = listeCiel.length; ciel.matrixAutoUpdate = false; ciel.renderOrder = 2; }

  // ---------- halos et brumes au ras du sol (réécrits à chaque recyclage) ----------
  const br = val(V.brume ?? theme.brume), nBr = br ? Math.round(br.n * (quality === 'basse' ? 0.5 : 1)) : 0; let maxH = haloFixes * 2 + 8; for (const p of [...bords, ...flancs]) maxH = Math.max(maxH, p.halos.length * 2); const capH = Math.min(700, haloFixes * 2 + cap * 2 * maxH + (NT || 8) * nBr);
  const halos = fixe(geoSprites(capH), suivre(matSprites(U)), { recoit: false, ordre: 3 }); let nH = 0;
  function poserHalo(h, m) { // m : matrice de la pièce (Float32Array, décalage o)
    if (nH + 2 > capH) return; const o = m.o, a = m.a, x = a[o] * h.x + a[o + 8] * h.z + a[o + 12], y = h.y + a[o + 13], z = a[o + 2] * h.x + a[o + 10] * h.z + a[o + 14], ph = mod(x * 0.37 + z * 0.13, 1);
    ecrireRvb(halos.geometry, nH++, x, y, z, ph, h.t, h.t, 5, h.type === 2 ? 9 : 13, h.r, h.g, h.b, h.type === 2 ? 0.5 : 0.62);
    if (h.type === 1) ecrireRvb(halos.geometry, nH++, x - a[o] * 1.1, h.ys + 0.05, z - a[o + 2] * 1.1, ph, h.t * 2.5, h.t * 2.5, 5, 14, h.r, h.g, h.b, (theme.tache ?? 0.55)); // tache tirée vers la piste
  }

  // ---------- pièces tournantes ----------
  let mobiles = null, nM = 0; const mob = V.mobile || theme.mobile, tM = [];
  const aMob = [...bords, ...flancs].some((p) => p.mobiles.length) || statique.mobiles.length;
  if (mob && aMob) { const k = atelier(); mob(k, c); mobiles = maille(k.fin(), mDecor, 48, { ombre: false }); for (let i = 0; i < 48; i++) tM.push({ x: 0, y: 0, z: 0, ry: 0, s: 1, v: 0 }); }

  // ---------- particules ----------
  const P = (V.part && V.part[amb]) || (theme.part && theme.part[amb]); let part = null;
  if (P) { const n = Math.round(P.n * Q.part), g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rng(); g.setAttribute('graine', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; part = fixe(g, suivre(matParticules(U, P)), { recoit: false, ordre: 4 }); }

  // ---------- recyclage ----------
  const CH = { a: null, o: 0 };
  function poser(p, x, z, cos, sin) { // rotation d'axe y + translation, écrite directement dans la matrice d'instance
    const a = p.mesh.instanceMatrix.array, o = p.n * 16; a[o] = cos; a[o + 1] = 0; a[o + 2] = -sin; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = sin; a[o + 9] = 0; a[o + 10] = cos; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = 0; a[o + 14] = z; a[o + 15] = 1; p.n++;
    CH.a = a; CH.o = o; for (let i = 0; i < p.halos.length; i++) poserHalo(p.halos[i], CH);
    if (mobiles) for (let i = 0; i < p.mobiles.length && nM < 48; i++) { const q = p.mobiles[i], t = tM[nM++]; t.x = cos * q.x + sin * q.z + x; t.y = q.y; t.z = -sin * q.x + cos * q.z + z; t.ry = q.ry + (cos < 0 ? Math.PI : 0) + Math.atan2(sin, Math.abs(cos)); t.s = q.s; t.v = q.vit; }
  }
  const ID = { a: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), o: 0 };
  function clore(p) { p.mesh.count = p.n; p.mesh.visible = p.n > 0; p.mesh.instanceMatrix.needsUpdate = true; }
  const decsA = decs.filter((d) => !d.axe), axes = decs.filter((d) => d.axe); // grands motifs d'axe : un par tronçon au plus (deux tronçons sur trois), un seul en arène
  function decalque(n, x, z, i, j) {
    const L = axes.length && !j && (arene || !decsA.length || mod(i, 3) < 2) ? axes : decsA.length ? decsA : decs, d = L[Math.floor(hache(i, j, 7 + graine) * L.length) % L.length], r = d.axe ? 0 : hache(i, j, 11) * 6.283, s = (d.s || 1.6) * (d.axe ? (arene ? 2 : 1) : 0.7 + hache(i, j, 13) * 0.6), a = mDec.instanceMatrix.array, o = n * 16, cs = Math.cos(r) * s, sn = Math.sin(r) * s;
    const px = d.axe ? 0 : d.bord ? (x < 0 ? -1 : 1) * (hw - 0.45 - Math.abs(hache(i, j, 17)) * 0.9) : x; a[o] = cs; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = cs; a[o + 11] = 0; a[o + 12] = px; a[o + 13] = 0.012 + (n % 5) * 0.0015; a[o + 14] = !d.axe ? z : arene ? 0 : -(i + 0.5) * LT; a[o + 15] = 1;
    const q = rvb(d.c), e = n * 3; mDec.instanceColor.array[e] = q[0]; mDec.instanceColor.array[e + 1] = q[1]; mDec.instanceColor.array[e + 2] = q[2]; celA.array[e] = d.cel; celA.array[e + 1] = d.a ?? 0.8; celA.array[e + 2] = d.g || 0;
  }
  function brumes(i, zc) { for (let j = 0; j < nBr && nH < capH; j++) { const s = hache(i, j, 31) < 0.5 ? -1 : 1, d = br.d0 + hache(i, j, 37) * (br.d1 - br.d0), t = br.t * (0.7 + hache(i, j, 41) * 0.7); ecrire(halos.geometry, nH++, s * (hw + d), br.y + hache(i, j, 43) * (br.dy || 1), zc + (hache(i, j, 47) - 0.5) * LT, hache(i, j, 53), t, t * (br.ap || 0.45), br.cel || 0, 0, br.c, br.a); } }
  function fin() { const g = halos.geometry; g.instanceCount = nH; g.attributes.iPos.needsUpdate = g.attributes.iTai.needsUpdate = g.attributes.iCol.needsUpdate = true; if (mDec) { mDec.instanceMatrix.needsUpdate = mDec.instanceColor.needsUpdate = celA.needsUpdate = true; } if (mobiles) { mobiles.count = nM; mobiles.visible = nM > 0; } }
  let i0 = NaN;
  function recycler(debut) {
    i0 = debut; nH = nM = 0; for (const p of bords) p.n = 0; for (const p of flancs) p.n = 0;
    for (let i = 0; i < haloFixes; i++) poserHalo(statique.halos[i], ID);
    const a = sol.instanceMatrix.array; let nd = 0;
    for (let t = 0; t < NT; t++) {
      const i = debut + t, zc = -(i + 0.5) * LT, o = t * 16; for (let q = 0; q < 16; q++) a[o + q] = q % 5 === 0 ? 1 : 0; a[o + 14] = zc;
      poser(bords[sacB[0][mod(i, 12)]], 0, zc, 1, 0); poser(bords[sacB[1][mod(i + 5, 12)]], 0, zc, -1, 0);
      poser(flancs[sacD[mod(i, 12)]], 0, zc, 1, 0); poser(flancs[sacG[mod(i + 3, 12)]], 0, zc, -1, 0);
      if (mDec) for (let j = 0; j < nDec; j++) decalque(nd++, (hache(i, j, 3) * 2 - 1) * (hw - 0.8), zc + (hache(i, j, 5) - 0.5) * LT, i, j);
      brumes(i, zc);
    }
    sol.count = NT; sol.instanceMatrix.needsUpdate = true; if (mDec) mDec.count = nd; for (const p of bords) clore(p); for (const p of flancs) clore(p); fin();
  }
  function poserArene() { // 4 côtés : le fond et les flancs sont décorés, l'arrière reste bas pour la caméra
    for (let i = 0; i < haloFixes; i++) poserHalo(statique.halos[i], ID); const CS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    CS.forEach(([cs, sn], i) => poser(bords[i % bords.length], 0, 0, cs, sn));
    let q = 0; for (let i = 0; i < 3; i++) { const [cs, sn] = CS[i]; for (const u of i === 1 ? [-1, 0, 1] : [-0.5, 0.5]) { const d = u * LT; poser(flancs[(q++ + c.sv) % flancs.length], sn * d, cs * d, cs, sn); } }
    if (mDec) { for (let j = 0; j < nDec; j++) decalque(j, (hache(1, j, 3) * 2 - 1) * (R - 1.5), (hache(2, j, 5) * 2 - 1) * (R - 1.5), 9, j); mDec.count = nDec; }
    for (let i = -4; i < 1; i++) brumes(i, i * 10); for (const p of bords) clore(p); for (const p of flancs) clore(p); fin();
  }
  if (arene) poserArene();

  // ---------- lointain calé sur l'horizon : la courbure ferait plonger un bloc aussi éloigné sous le sol ----------
  const enfonce = arene && F && !F.vague ? Math.min(0, F.y + 2) - 7 : 0, /* arène plate : le pied du lointain passe sous le fluide */ mL = new THREE.Matrix4(), H = 11, DL = 130, UL = DL - 6;
  function caler(camZ) {
    const b = bend.uBend.value, bx = b.x, by = b.y; let u = UL, py = by * UL * UL / DL, oy = 0;
    if (by < -1e-5) { const t = -6 + Math.sqrt(36 + H / -by); if (t < UL) { u = t; py = 2 * by * t; oy = H; } }
    let px = bx * u * u / (u + 6); if (px > 0.13) px = 0.13; else if (px < -0.13) px = -0.13;
    const app = arene ? 0 : Math.min(1, Math.max(0, camZ / longueur)) * 22, e = mL.elements; // le décor lointain se rapproche au fil du niveau
    const z0 = -(arene ? camZ * 0.8 : camZ) + app, zc = -camZ + 9; // D = zc - z_monde
    e[8] = -px; e[9] = -py; e[12] = px * (zc - z0); e[13] = oy + py * (zc - z0) + enfonce; e[14] = z0;
    if (loin) { loin.matrix.copy(mL); loin.matrixWorldNeedsUpdate = true; } if (ciel) { ciel.matrix.copy(mL); ciel.matrixWorldNeedsUpdate = true; }
  }

  // ---------- mise à jour ----------
  let eclairT = 3 + rng() * 5, eclairV = 0;
  const monde = {
    group,
    update(camZ, dt, time) {
      U.uTemps.value = time % 3600; U.uCam.value = -camZ;
      if (!arene) { const d = Math.floor((camZ - 31) / LT); if (d !== i0) recycler(d); }
      if (nappe) nappe.position.z = -camZ; caler(camZ);
      if (mobiles) { const a = mobiles.instanceMatrix.array; for (let i = 0; i < nM; i++) { const t = tM[i], w = time * t.v + i, cw = Math.cos(w) * t.s, sw = Math.sin(w) * t.s, cy = Math.cos(t.ry), sy = Math.sin(t.ry), o = i * 16; a[o] = cy * cw; a[o + 1] = sw; a[o + 2] = -sy * cw; a[o + 4] = -cy * sw; a[o + 5] = cw; a[o + 6] = sy * sw; a[o + 8] = sy * t.s; a[o + 9] = 0; a[o + 10] = cy * t.s; a[o + 12] = t.x; a[o + 13] = t.y; a[o + 14] = t.z; a[o + 3] = a[o + 7] = a[o + 11] = 0; a[o + 15] = 1; } mobiles.instanceMatrix.needsUpdate = true; }
      if (c.tempete) { eclairT -= dt; if (eclairT < 0) { eclairT = 5 + hache(Math.floor(time * 10), 3, graine) * 9; eclairV = 1; } eclairV = Math.max(0, eclairV - dt * 2.6); U.uEclair.value = eclairV > 0.55 ? 1 : eclairV > 0.4 ? 0.2 : eclairV * 1.6; monde.eclair = U.uEclair.value; }
    },
    sky: { top: A.ciel[0], horizon: A.ciel[1], bottom: A.ciel[2] },
    fog: { color: A.ciel[1], near: A.brume[0], far: A.brume[1] },
    sun: { color: A.soleil[0], intensity: A.soleil[1], dir: [miroir ? -A.dir[0] : A.dir[0], A.dir[1], A.dir[2]] },
    hemi: { sky: A.hemi[0], ground: A.hemi[1], intensity: A.hemi[2] },
    bend: arene ? [0, 0] : [(level.curve || [0, 0])[0], (level.curve || [0, 0])[1]],
    ground: { tint: spec.c ? spec.c[0] : '#cfc4ac' },
    eclair: 0, // supplément : 0..1 pendant un éclair d'orage (le rendu peut éclaircir le ciel)
    arena: arene ? { x: 0, z: 0, half: R } : null,
    stats: { pieces: geos },
    dispose() { for (const x of aJeter) x.dispose(); for (const m of group.children) if (m.isInstancedMesh) m.dispose(); group.clear(); if (group.parent) group.parent.remove(group); },
  };
  monde.update(0, 0, 0);
  return monde;
}

const mur = (V, theme) => V.mur || theme.mur || { c: '#cdbf9f', cc: '#e4d9bf' };

// ---------- géométries de base ----------
function geoPiste(hw) { // bande subdivisée en z (courbure) ; attribut bord = distance au bord
  const xs = [-hw - 0.4, -hw, -hw + 1, 0, hw - 1, hw, hw + 0.4], nz = 12, P = [], B = [], I = [], n = xs.length;
  for (let j = 0; j <= nz; j++) for (const x of xs) { P.push(x, 0, (0.5 - j / nz) * LT); B.push(hw - Math.abs(x)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  return geoSol(P, B, I);
}
function geoArene(R) {
  const n = 22, e = R + 0.5, P = [], B = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * e, z = (1 - j / n * 2) * e; P.push(x, 0, z); B.push(R - Math.max(Math.abs(x), Math.abs(z))); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } return geoSol(P, B, I);
}
function geoSol(P, B, I) {
  const g = new THREE.BufferGeometry(), nb = B.length, N = new Float32Array(nb * 3), UV = new Float32Array(nb * 2); for (let i = 0; i < nb; i++) N[i * 3 + 1] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('bord', new THREE.Float32BufferAttribute(B, 1)); g.setIndex(I); return g;
}
function geoFluide(nx) { // nappe qui suit la caméra, mailles serrées près d'elle
  const nz = 56, P = [], I = []; for (let j = 0; j <= nz; j++) { const f = j / nz, z = 45 - 355 * Math.pow(f, 1.5); for (let i = 0; i <= nx; i++) P.push((i / nx - 0.5) * 420, 0, z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g;
}
function geoSprites(n) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
  for (const a of ['iPos', 'iTai', 'iCol']) { const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, t); }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); g.instanceCount = 0; return g;
}
function ecrireRvb(g, i, x, y, z, ph, w, h, cel, mode, r, v, b, a) {
  const p = g.attributes.iPos.array, t = g.attributes.iTai.array, q = g.attributes.iCol.array, o = i * 4;
  p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = ph; t[o] = w; t[o + 1] = h; t[o + 2] = cel; t[o + 3] = mode; q[o] = r; q[o + 1] = v; q[o + 2] = b; q[o + 3] = a;
}
function ecrire(g, i, x, y, z, ph, w, h, cel, mode, c, a) { const q = typeof c === 'string' ? rvb(c) : c; ecrireRvb(g, i, x, y, z, ph, w, h, cel, mode, q[0], q[1], q[2], a); }

// Rempart du mode défense : mur bas crénelé en travers de la piste (z = 2) et deux tours d'angle.
function rempart(k, hw, m, toit) {
  k.push(0, 0, -6.6, Math.PI / 2); creneaux(k, 0, hw * 2 + 0.4, 0.5, 0.62, { ...m, pas: 1.15, hm: 0.34 }); k.pop();
  for (const s of [-1, 1]) { tourCarree(k, s * (hw + 1.35), -0.4, -6.65, 1.9, 4.3, { ...m, toit, banniere: '#2456b8' }); k.boite(s * (hw + 0.2), -0.2, -6.65, 0.7, 1.5, 1.2, { ...m, m: m.m ?? MAT.moellon }); }
}
