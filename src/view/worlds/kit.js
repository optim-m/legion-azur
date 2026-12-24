// Atelier de décor : assemble des primitives texturées en UNE géométrie entrelacée.
// Par sommet : position(3) normale(3) couleur(3) aux(4 = u, v, couche de matière, lueur) agite(1 = balancement au vent, ou voile d'altitude au loin).
// Lueur > 0 : toujours allumé (lave, cristaux) ; lueur < 0 : seulement quand il fait sombre (fenêtres, lampes).
// Repère local des primitives : base posée en y = 0, centrée en x/z.
import * as THREE from 'three';
const PAS = 14, VIDE = {};
// Couches de matière (voir textures.js)
export const MAT = { uni: 0, moellon: 1, planche: 2, tuile: 3, feuille: 4, roche: 5, metal: 6, herbe: 7, neige: 8, fenetre: 9, ecorce: 10, pave: 11, os: 12, cannelure: 13 };

const cacheCouleur = new Map(), _c = new THREE.Color();
export function rvb(hex) {
  let c = cacheCouleur.get(hex);
  if (!c) { _c.set(hex); c = [_c.r, _c.g, _c.b]; cacheCouleur.set(hex, c); }
  return c;
}

// ---------- gabarits (mis en cache) : { p, n, a (fraction d'angle, -1 = projection plane), r (rayon moyen), nb } ----------
const gabarits = new Map();
const memo = (cle, f) => { let g = gabarits.get(cle); if (!g) { g = f(); gabarits.set(cle, g); } return g; };
class Tri { // petit tampon de triangles
  constructor() { this.p = []; this.n = []; this.a = []; }
  t(a, b, c, na, nb, nc, ua = -1, ub = -1, uc = -1) {
    if (!na) { const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]; const n = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2], l = Math.hypot(...n) || 1; na = nb = nc = [n[0] / l, n[1] / l, n[2] / l]; }
    this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc); this.a.push(ua, ub, uc);
  }
  q(a, b, c, d, na, nb, nc, nd, ua, ub, uc, ud) { this.t(a, b, c, na, nb, nc, ua, ub, uc); this.t(a, c, d, na, nc, nd, ua, uc, ud); }
  fin(r = 1) { return { p: new Float32Array(this.p), n: new Float32Array(this.n), a: new Float32Array(this.a), r, nb: this.p.length / 3 }; }
}
export const G = {
  // boîte unité ; biseau = chanfrein haut (fraction) pour accrocher la lumière
  boite: (biseau = 0) => memo('boite' + biseau, () => {
    const T = new Tri(), h = 0.5, b = h - biseau, y = 1 - biseau;
    const c = (r, yy) => [[-r, yy, r], [r, yy, r], [r, yy, -r], [-r, yy, -r]];
    const B = c(h, 0), H = c(h, y), S = c(b, 1);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; T.q(B[i], B[j], H[j], H[i]); if (biseau) T.q(H[i], H[j], S[j], S[i]); }
    T.q(S[0], S[1], S[2], S[3]); return T.fin();
  }),
  // cylindre / tronc de cône de rayon bas 1, rayon haut k, hauteur 1
  cyl: (n = 10, k = 1, plat = false, bas = false) => memo(`cyl${n}_${k}_${plat}_${bas}`, () => {
    const T = new Tri(), pt = (i, r, y) => { const a = i / n * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    const l = Math.hypot(1, 1 - k), no = (i) => { const a = i / n * Math.PI * 2; return [Math.sin(a) / l, (1 - k) / l, Math.cos(a) / l]; };
    for (let i = 0; i < n; i++) {
      const A = pt(i, 1, 0), B = pt(i + 1, 1, 0), C = pt(i + 1, k, 1), D = pt(i, k, 1), u = i / n, v = (i + 1) / n;
      if (plat) { const m = no(i + 0.5); k > 0 ? T.q(A, B, C, D, m, m, m, m, u, v, v, u) : T.t(A, B, D, m, m, m, u, v, (u + v) / 2); }
      else k > 0 ? T.q(A, B, C, D, no(i), no(i + 1), no(i + 1), no(i), u, v, v, u) : T.t(A, B, D, no(i), no(i + 1), no(i + 0.5), u, v, (u + v) / 2);
      if (k > 0) T.t([0, 1, 0], D, C);
      if (bas) T.t([0, 0, 0], B, A);
    }
    return T.fin((1 + k) / 2);
  }),
  // jupe de conifère : cône à bord dentelé, retombant
  jupe: (n = 9) => memo('jupe' + n, () => {
    const T = new Tri(), m = n * 2;
    const pt = (i) => { const a = i / m * Math.PI * 2, d = i % 2; return [Math.sin(a) * (d ? 0.74 : 1), d ? 0.16 : 0, Math.cos(a) * (d ? 0.74 : 1)]; };
    const no = (i) => { const a = i / m * Math.PI * 2; return [Math.sin(a) * 0.8, 0.6, Math.cos(a) * 0.8]; };
    for (let i = 0; i < m; i++) T.t(pt(i), pt(i + 1), [0, 1, 0], no(i), no(i + 1), [0, 1, 0], i / m, (i + 1) / m, (i + 0.5) / m);
    return T.fin(0.8);
  }),
  sphere: (w = 10, h = 7, haut = 1) => memo(`sph${w}_${h}_${haut}`, () => { // sphère (haut<1 : calotte) centrée en 0
    const T = new Tri(), pt = (i, j) => { const a = i / w * Math.PI * 2, b = j / h * Math.PI * haut; return [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)]; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const A = pt(i, j + 1), B = pt(i + 1, j + 1), C = pt(i + 1, j), D = pt(i, j), u = i / w, v = (i + 1) / w;
      if (j === 0) T.t(A, B, D, A, B, D, u, v, u); else if (j === h - 1 && haut === 1) T.t(A, C, D, A, C, D, u, v, u); else T.q(A, B, C, D, A, B, C, D, u, v, v, u);
    }
    return T.fin(0.8);
  }),
  // rocher : icosaèdre cabossé ; graine = forme, lisse = normales adoucies (feuillage)
  roche: (graine = 0, d = 1, force = 0.34, lisse = false) => memo(`roc${graine}_${d}_${force}_${lisse}`, () => {
    const g = new THREE.IcosahedronGeometry(1, d), P = g.attributes.position, T = new Tri();
    const dep = (x, y, z) => { const s = Math.sin(x * 2.9 + graine * 1.7) * Math.sin(y * 3.3 + graine * 2.3 + 1) * Math.sin(z * 3.1 + graine * 0.9 + 2) + 0.5 * Math.sin(x * 6.1 - y * 5.3 + z * 4.7 + graine * 3.1); return 1 + s * force; };
    const v = (i) => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = dep(x, y, z); return [x * k, y * k, z * k]; };
    const nn = (i) => [P.getX(i), P.getY(i), P.getZ(i)];
    for (let i = 0; i < P.count; i += 3) lisse ? T.t(v(i), v(i + 1), v(i + 2), nn(i), nn(i + 1), nn(i + 2)) : T.t(v(i), v(i + 1), v(i + 2));
    return T.fin();
  }),
  tore: (t = 0.2, a = 5, b = 14, arc = 1) => memo(`tore${t}_${a}_${b}_${arc}`, () => depuis(new THREE.TorusGeometry(1, t, a, b, Math.PI * 2 * arc))),
  // toit à deux pans : largeur 1 (x), hauteur 1, profondeur 1 (z), pignons compris
  toit: () => memo('toit', () => {
    const T = new Tri(), a = [-0.5, 0, 0.5], b = [0.5, 0, 0.5], c = [0, 1, 0.5], d = [-0.5, 0, -0.5], e = [0.5, 0, -0.5], f = [0, 1, -0.5];
    T.t(a, b, c); T.t(e, d, f); T.q(b, e, f, c); T.q(d, a, c, f); return T.fin();
  }),
  // profil tourné (rayon, hauteur)
  tour: (cle, pts, n = 12) => memo('lathe' + cle + n, () => depuis(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n))),
  // contour extrudé en z, centré en profondeur
  extrude: (cle, pts, ep, trous) => memo('ext' + cle, () => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    if (trous) for (const t of trous) s.holes.push(new THREE.Path(t.map(([x, y]) => new THREE.Vector2(x, y))));
    return depuis(new THREE.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false }).translate(0, 0, -ep / 2), true);
  }),
  // roue dentée d'axe z
  engrenage: (n = 12, trou = 0.3) => memo(`eng${n}_${trou}`, () => {
    const pts = []; for (let i = 0; i < n; i++) for (const [f, r] of [[0, 0.82], [0.28, 0.82], [0.36, 1], [0.64, 1], [0.72, 0.82]]) { const a = (i + f) / n * Math.PI * 2; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const tr = []; for (let k = 0; k < 5; k++) { const t = []; for (let i = 0; i < 6; i++) { const a = k / 5 * Math.PI * 2 + (i < 3 ? i - 1 : 4 - i) * 0.24, r = i < 3 ? 0.68 : trou + 0.08; t.push([Math.cos(a) * r, Math.sin(a) * r]); } tr.push(t); }
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const t of tr) s.holes.push(new THREE.Path(t.map(([x, y]) => new THREE.Vector2(x, y))));
    return depuis(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }).translate(0, 0, -0.12), true);
  }),
  // drap subdivisé (x = largeur, y vers le bas de 0 à -1) ; fourche = queue d'aronde
  drap: (nx = 2, ny = 5, fourche = 0.18) => memo(`drap${nx}_${ny}_${fourche}`, () => {
    const T = new Tri(), pt = (i, j) => { const x = i / nx - 0.5, y = j / ny; return [x, -y - (j === ny ? fourche * Math.abs(x) * 2 - fourche : 0), 0.05 * Math.sin(y * 5 + x * 3)]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { T.q(pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j)); T.q(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)); }
    return T.fin();
  }),
};
function depuis(geo, plat) {
  let g = geo.index ? geo.toNonIndexed() : geo; if (plat) g.computeVertexNormals();
  const nb = g.attributes.position.count; return { p: new Float32Array(g.attributes.position.array), n: new Float32Array(g.attributes.normal.array), a: new Float32Array(nb).fill(-1), r: 1, nb };
}

const _r = new Float64Array(9), _a = new Float64Array(9), _k = new Float64Array(9), _P = new Float64Array(9), _L = new Float64Array(9);
function euler(out, rx, ry, rz) { // R = Ry · Rx · Rz (lacet en dernier)
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  out[0] = cy * cz + sy * sx * sz; out[1] = -cy * sz + sy * sx * cz; out[2] = sy * cx;
  out[3] = cx * sz; out[4] = cx * cz; out[5] = -sx;
  out[6] = -sy * cz + cy * sx * sz; out[7] = sy * sz + cy * sx * cz; out[8] = cy * cx;
}
export class Decor {
  constructor(rng) {
    this.rng = rng || Math.random; this.buf = new Float32Array(PAS * 12000); this.n = 0;
    this.m = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); this.tx = this.ty = this.tz = 0; this.ech = 1; this.pile = [];
    this.halos = []; this.mobiles = []; this.voile = -1; // voile ≥ 0 : fondu fixe vers la brume (arrière-plan)
  }
  get tris() { return this.n / 3; }
  // repère imbriqué (translation, lacet, échelle uniforme, tangage, roulis)
  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
    const m = this.m; this.pile.push([m, this.tx, this.ty, this.tz, this.ech]);
    this.tx += m[0] * x + m[1] * y + m[2] * z; this.ty += m[3] * x + m[4] * y + m[5] * z; this.tz += m[6] * x + m[7] * y + m[8] * z;
    euler(_r, rx, ry, rz); const o = new Float64Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = (m[i * 3] * _r[j] + m[i * 3 + 1] * _r[3 + j] + m[i * 3 + 2] * _r[6 + j]) * s;
    this.m = o; this.ech *= s; return this;
  }
  pop() { [this.m, this.tx, this.ty, this.tz, this.ech] = this.pile.pop(); return this; }
  monde(x, y, z) { const m = this.m; return [this.tx + m[0] * x + m[1] * y + m[2] * z, this.ty + m[3] * x + m[4] * y + m[5] * z, this.tz + m[6] * x + m[7] * y + m[8] * z]; }
  reserve(nb) { if ((this.n + nb) * PAS > this.buf.length) { const b = new Float32Array(Math.max(this.buf.length * 2, (this.n + nb) * PAS)); b.set(this.buf.subarray(0, this.n * PAS)); this.buf = b; } }
  // o : { s|sx,sy,sz, rx,ry,rz, c couleur basse, c2 couleur haute, top couleur des faces tournées vers le ciel, seuil, m matière, k échelle de matière,
  //       tour (matière tournée de 90°), sh:[bas,haut] occlusion, g lueur, ag agitation (croît avec la hauteur ; agb = depuis le bas) }
  add(gab, x, y, z, o = VIDE) {
    const s = o.s ?? 1, sx = (o.sx ?? 1) * s, sy = (o.sy ?? 1) * s, sz = (o.sz ?? 1) * s, M = this.m;
    euler(_r, o.rx || 0, o.ry || 0, o.rz || 0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) _a[i * 3 + j] = (M[i * 3] * _r[j] + M[i * 3 + 1] * _r[3 + j] + M[i * 3 + 2] * _r[6 + j]) * (j === 0 ? sx : j === 1 ? sy : sz);
    const tx = this.tx + M[0] * x + M[1] * y + M[2] * z, ty = this.ty + M[3] * x + M[4] * y + M[5] * z, tz = this.tz + M[6] * x + M[7] * y + M[8] * z;
    // cofacteurs pour les normales
    _k[0] = _a[4] * _a[8] - _a[5] * _a[7]; _k[1] = _a[5] * _a[6] - _a[3] * _a[8]; _k[2] = _a[3] * _a[7] - _a[4] * _a[6];
    _k[3] = _a[2] * _a[7] - _a[1] * _a[8]; _k[4] = _a[0] * _a[8] - _a[2] * _a[6]; _k[5] = _a[1] * _a[6] - _a[0] * _a[7];
    _k[6] = _a[1] * _a[5] - _a[2] * _a[4]; _k[7] = _a[2] * _a[3] - _a[0] * _a[5]; _k[8] = _a[0] * _a[4] - _a[1] * _a[3];
    const det = _a[0] * _k[0] + _a[1] * _k[1] + _a[2] * _k[2], sg = det < 0 ? -1 : 1;
    const jit = o.jit === 0 ? 1 : 1 + (this.rng() - 0.5) * (o.jit ?? 0.1);
    const c = rvb(o.c || '#ffffff'), c2 = o.c2 ? rvb(o.c2) : c, top = o.top ? rvb(o.top) : null, seuil = o.seuil ?? 0.55;
    const h0 = o.sh ? o.sh[0] : 0.8, h1 = o.sh ? o.sh[1] : 1.04, couche = o.m ?? 0, k = (o.k ?? 1) * 0.5, g = o.g || 0, ag = o.ag || 0;
    const p = gab.p, no = gab.n, an = gab.a, e = this.ech, nb = gab.nb, du = o.du || 0;
    if (gab.y0 === undefined) { let a = 1e9, b = -1e9; for (let i = 1; i < p.length; i += 3) { if (p[i] < a) a = p[i]; if (p[i] > b) b = p[i]; } gab.y0 = a; gab.dy = Math.max(1e-5, b - a); }
    this.reserve(nb); const B = this.buf; let w = this.n * PAS;
    for (let t = 0; t < nb; t += 3) {
      const i0 = t * 3;
      // normale de face (locale, à l'échelle) pour choisir le plan de projection
      const ax = p[i0] * sx, ay = p[i0 + 1] * sy, az = p[i0 + 2] * sz, bx = p[i0 + 3] * sx - ax, by = p[i0 + 4] * sy - ay, bz = p[i0 + 5] * sz - az, dx = p[i0 + 6] * sx - ax, dy = p[i0 + 7] * sy - ay, dz = p[i0 + 8] * sz - az;
      const fx = Math.abs(by * dz - bz * dy), fy = Math.abs(bz * dx - bx * dz), fz = Math.abs(bx * dy - by * dx);
      const rond = an[t] >= 0, plan = fy > fx && fy > fz ? 1 : fx > fz ? 0 : 2;
      for (let q = 0; q < 3; q++) {
        const i = (t + (sg < 0 ? (3 - q) % 3 : q)), j = i * 3, X = p[j], Y = p[j + 1], Z = p[j + 2];
        B[w] = tx + _a[0] * X + _a[1] * Y + _a[2] * Z; B[w + 1] = ty + _a[3] * X + _a[4] * Y + _a[5] * Z; B[w + 2] = tz + _a[6] * X + _a[7] * Y + _a[8] * Z;
        const nx = no[j], ny = no[j + 1], nz = no[j + 2];
        let mx = (_k[0] * nx + _k[1] * ny + _k[2] * nz) * sg, my = (_k[3] * nx + _k[4] * ny + _k[5] * nz) * sg, mz = (_k[6] * nx + _k[7] * ny + _k[8] * nz) * sg;
        const l = 1 / (Math.sqrt(mx * mx + my * my + mz * mz) || 1); mx *= l; my *= l; mz *= l;
        B[w + 3] = mx; B[w + 4] = my; B[w + 5] = mz;
        const f = (Y - gab.y0) / gab.dy, occ = (h0 + (h1 - h0) * f) * jit;
        let r = c[0] + (c2[0] - c[0]) * f, v = c[1] + (c2[1] - c[1]) * f, b = c[2] + (c2[2] - c[2]) * f;
        if (top && my > seuil) { const a = Math.min(1, (my - seuil) * 5); r += (top[0] - r) * a; v += (top[1] - v) * a; b += (top[2] - b) * a; }
        B[w + 6] = r * occ; B[w + 7] = v * occ; B[w + 8] = b * occ;
        let U, V;
        if (rond) { U = an[i] * 6.2832 * gab.r * (sx + sz) * 0.5 * e; V = Y * sy * e; }
        else if (plan === 1) { U = X * sx * e; V = Z * sz * e; } else if (plan === 0) { U = Z * sz * e; V = Y * sy * e; } else { U = X * sx * e; V = Y * sy * e; }
        if (o.tour) { const a = U; U = V; V = a; }
        B[w + 9] = U * k + du; B[w + 10] = V * k; B[w + 11] = couche; B[w + 12] = g;
        B[w + 13] = this.voile >= 0 ? this.voile : ag * (o.agb ? 1 - f : f);
        w += PAS;
      }
    }
    this.n += nb; return this;
  }
  // triangle direct avec couleurs par sommet (terrains, voiles…)
  tri(a, b, c, na, nb, nc, ca, cb, cc, couche, k = 0.5, g = 0) {
    this.reserve(3); const B = this.buf, M = this.m; let w = this.n * PAS;
    for (let q = 0; q < 3; q++) {
      const P = q === 0 ? a : q === 1 ? b : c, N = q === 0 ? na : q === 1 ? nb : nc, C = q === 0 ? ca : q === 1 ? cb : cc;
      B[w] = this.tx + M[0] * P[0] + M[1] * P[1] + M[2] * P[2]; B[w + 1] = this.ty + M[3] * P[0] + M[4] * P[1] + M[5] * P[2]; B[w + 2] = this.tz + M[6] * P[0] + M[7] * P[1] + M[8] * P[2];
      const e = 1 / this.ech; B[w + 3] = (M[0] * N[0] + M[1] * N[1] + M[2] * N[2]) * e; B[w + 4] = (M[3] * N[0] + M[4] * N[1] + M[5] * N[2]) * e; B[w + 5] = (M[6] * N[0] + M[7] * N[1] + M[8] * N[2]) * e;
      B[w + 6] = C[0]; B[w + 7] = C[1]; B[w + 8] = C[2];
      B[w + 9] = P[3] * k; B[w + 10] = P[4] * k; B[w + 11] = couche; B[w + 12] = g; B[w + 13] = this.voile >= 0 ? this.voile : 0; w += PAS;
    }
    this.n += 3;
  }
  // raccourcis (base en y)
  boite(x, y, z, w, h, d, o) { return this.add(G.boite(o && o.bis ? 0.12 : 0), x, y, z, { ...o, sx: w, sy: h, sz: d }); }
  cyl(x, y, z, r, h, n = 10, o) { return this.add(G.cyl(n, o && o.k2 !== undefined ? o.k2 : 1, !!(o && o.plat)), x, y, z, { ...o, sx: r, sy: h, sz: r }); }
  cone(x, y, z, r, h, n = 10, o) { return this.add(G.cyl(n, 0, !!(o && o.plat)), x, y, z, { ...o, sx: r, sy: h, sz: r }); }
  boule(x, y, z, r, o) { return this.add(G.sphere(o && o.n ? o.n : 8, o && o.n ? Math.ceil(o.n * 0.6) : 6), x, y, z, { ...o, sx: r * ((o && o.sx) || 1), sy: r * ((o && o.sy) || 1), sz: r * ((o && o.sz) || 1) }); }
  roche(x, y, z, r, o) { return this.add(G.roche(Math.floor(this.rng() * 6), o && o.d !== undefined ? o.d : 1, o && o.force ? o.force : 0.3, !!(o && o.lisse)), x, y, z, { ry: this.rng() * 6.28, m: MAT.roche, ...o, sx: r * ((o && o.sx) || 1), sy: r * ((o && o.sy) || 1), sz: r * ((o && o.sz) || 1) }); }
  // poutre entre deux points
  poutre(x1, y1, z1, x2, y2, z2, r, n = 5, o) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, l = Math.hypot(dx, dy, dz), h = Math.hypot(dx, dz);
    return this.add(G.cyl(n, o && o.k2 !== undefined ? o.k2 : 1), x1, y1, z1, { ...o, sx: r, sy: l, sz: r, rx: Math.atan2(h, dy), ry: h > 1e-4 ? Math.atan2(dx, dz) : 0 });
  }
  // source de lumière : halo additif + tache chaude au sol (type 0 halo, 1 halo + tache, 2 halo permanent même de jour)
  halo(x, y, z, taille, hex, type = 1, sol = 0) { const p = this.monde(x, y, z), q = type === 1 ? this.monde(x, sol, z) : p, c = rvb(hex); this.halos.push({ x: p[0], y: p[1], z: p[2], ys: q[1], t: taille * this.ech, r: c[0], g: c[1], b: c[2], type }); return this; }
  // pièce tournante (moulin, engrenage) : type choisi par le thème
  mobile(x, y, z, ry, s, vit) { const p = this.monde(x, y, z); this.mobiles.push({ x: p[0], y: p[1], z: p[2], ry: ry + Math.atan2(this.m[2], this.m[8]), s: s * this.ech, vit }); return this; }
  fin() {
    const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(this.buf.slice(0, this.n * PAS), PAS), A = (n, o) => new THREE.InterleavedBufferAttribute(ib, n, o);
    g.setAttribute('position', A(3, 0)); g.setAttribute('normal', A(3, 3)); g.setAttribute('color', A(3, 6)); g.setAttribute('aux', A(4, 9)); g.setAttribute('agite', A(1, 13));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); g.userData.tris = this.n / 3; return g;
  }
}

// ---------- terrain latéral ----------
// prof : [{ d, y, c, m }] de la piste vers l'extérieur ; s ∈ [-len/2, len/2] le long de la piste ; déplacements nuls aux deux bouts pour un raccord parfait.
export function terrain(k, x0, len, prof, o = {}) {
  const ns = o.ns || Math.max(4, Math.round(len / 3)), nc = prof.length, amp = o.amp ?? 0.5, ph = o.phase ?? k.rng() * 50, P = [], C = [], N = [];
  for (let j = 0; j <= ns; j++) for (let i = 0; i < nc; i++) {
    const p = prof[i], s = (j / ns - 0.5) * len, w = Math.sin(j / ns * Math.PI), a = (p.a ?? 1) * amp * w, f = i === 0 && !o.libre ? 0 : 1;
    const nx = Math.sin(s * 0.9 + p.d * 1.3 + ph) * 0.6 + Math.sin(s * 1.9 - p.d * 0.7 + ph * 2) * 0.4, ny = Math.sin(s * 0.7 + p.d * 0.9 + ph * 1.7) * 0.6 + Math.sin(s * 1.6 + p.d * 1.7 + ph * 0.6) * 0.4;
    const x = x0 + p.d + nx * a * f, y = p.y + ny * a * 0.6 * f;
    P.push([x, y, s, p.d + Math.abs(p.y) * 0.8, s]); const c = rvb(p.c), q = 1 + (Math.sin(s * 2.3 + i * 5 + ph) * 0.05) * w; C.push([c[0] * q, c[1] * q, c[2] * q]);
  }
  const at = (i, j) => j * nc + i;
  for (let j = 0; j <= ns; j++) for (let i = 0; i < nc; i++) {
    const a = P[at(Math.max(0, i - 1), j)], b = P[at(Math.min(nc - 1, i + 1), j)], c = P[at(i, Math.max(0, j - 1))], d = P[at(i, Math.min(ns, j + 1))];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = j === 0 || j === ns ? 0 : d[1] - c[1], vz = d[2] - c[2];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.hypot(nx, ny, nz) || 1; N.push([nx / l, ny / l, nz / l]);
  }
  for (let j = 0; j < ns; j++) for (let i = 0; i < nc - 1; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), mt = prof[i + 1].m ?? 0;
    k.tri(P[a], P[d], P[c], N[a], N[d], N[c], C[a], C[d], C[c], mt); k.tri(P[a], P[c], P[b], N[a], N[c], N[b], C[a], C[c], C[b], mt);
  }
}
// Même profil en anneau, pour les arènes (polygone de rayon variable rayon(angle)).
export function terrainAnneau(k, rayon, prof, o = {}) {
  const n = o.n || 40, nc = prof.length, amp = o.amp ?? 0.5, P = [], C = [], N = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i < nc; i++) {
    const p = prof[i], th = (j % n) / n * Math.PI * 2, r = rayon(th) + p.d + (i ? (Math.sin(th * 7 + p.d) * 0.6 + Math.sin(th * 13 - p.d) * 0.4) * amp * (p.a ?? 1) : 0), y = p.y + (i ? Math.sin(th * 9 + p.d * 0.9) * amp * 0.5 * (p.a ?? 1) : 0);
    P.push([Math.sin(th) * r, y, Math.cos(th) * r, p.d + Math.abs(p.y) * 0.8, j / n * 6.283 * 18]); C.push(rvb(p.c));
  }
  const at = (i, j) => j * nc + i;
  for (let j = 0; j <= n; j++) for (let i = 0; i < nc; i++) {
    const a = P[at(Math.max(0, i - 1), j)], b = P[at(Math.min(nc - 1, i + 1), j)], c = P[at(i, j === 0 ? n - 1 : j - 1)], d = P[at(i, j === n ? 1 : j + 1)];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
    const nx = vz * uy - vy * uz, ny = vx * uz - vz * ux, nz = vy * ux - vx * uy, l = Math.hypot(nx, ny, nz) || 1; N.push([nx / l, ny / l, nz / l]);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < nc - 1; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), mt = prof[i + 1].m ?? 0;
    k.tri(P[a], P[c], P[d], N[a], N[c], N[d], C[a], C[c], C[d], mt); k.tri(P[a], P[b], P[c], N[a], N[b], N[c], C[a], C[b], C[c], mt);
  }
}
