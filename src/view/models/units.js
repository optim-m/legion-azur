// Figurines-jouets : soldats, héros, ennemis. Une BufferGeometry fusionnée par type (voir CONTRACT.md, section Modèles).
// Repère : pieds à y=0, l'avant regarde vers -z, la main droite est en +x.
// Chaque géométrie porte userData = { tris, type, h, hip, wings, cape } : hip = hauteur du pivot des jambes (parts 1 et 2),
// wings / cape = ce que désigne la part 5 pour ce modèle.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { ENEMIES } from '../../data/enemies.js';
import { WEAPONS } from '../../data/weapons.js';

const TAU = Math.PI * 2, { sin, cos, PI } = Math;
const SIDES = [-1, 1];
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- palette
const T1 = '#ffffff', T2 = '#d3dae6', T3 = '#9aa6bd'; // tons teintables (team 1) : clair, moyen, sombre
const STEEL = '#aeb9cb', IRON = '#5d6880', INK = '#1c2036', BRASS = '#f2b63c', GOLD = '#ffcf4a';
const SKIN = '#f0b48a', HAIR = '#5a3420', LEATHER = '#7a4a28', DLEATHER = '#4a2d1e', WOOD = '#a8703a', DWOOD = '#6e4524';
const BONE = '#f1e7cd', CLOTH = '#d9c39a';

// ---------------------------------------------------------------- vecteurs (tableaux simples : construction hors boucle de jeu)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];

// Accumulateur de triangles : jette les dégénérés et oriente la face d'après ses normales.
class Tris {
  constructor() { this.P = []; this.N = []; }
  tri(a, b, c, na, nb, nc) {
    const g = cross(sub(b, a), sub(c, a));
    if (Math.hypot(g[0], g[1], g[2]) < 1e-8) return;
    if (dot(g, na) + dot(g, nb) + dot(g, nc) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; }
    this.P.push(...a, ...b, ...c); this.N.push(...na, ...nb, ...nc);
  }
  quad(a, b, c, d, na, nb, nc, nd) { this.tri(a, b, c, na, nb, nc); this.tri(a, c, d, na, nc, nd); }
  fan(pts, n) { for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], n, n, n); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3));
    return g;
  }
}

// ---------------------------------------------------------------- atelier : primitives économes (pas de faces cachées, normales lissées)
class Unit extends Kit {
  constructor() { super(); this.lit = []; }
  // o.glow : couleur poussée au-delà de 1 (partie lumineuse), épargnée par l'occlusion finale.
  add(geo, o = {}) {
    const i0 = this.col.length / 3;
    super.add(geo, o.glow ? { ...o, shade: [o.glow, o.glow] } : o);
    if (o.glow) this.lit.push([i0, this.col.length / 3]);
    return this;
  }
  // Solide de révolution. pts : [rayon, y, arêteVive?] de bas en haut. a0..a1 : secteur (0 = devant).
  rev(pts, n, o = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, t = new Tris(), S = [];
    for (let i = 0; i < pts.length - 1; i++) { const dr = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dy) || 1; S.push([dy / l, -dr / l]); }
    const nrm = (i, s) => { // normale (radiale, y) du point i vue du segment s
      const e = i === s ? s - 1 : s + 1;
      if (pts[i][2]) return S[s];
      if (pts[i][0] < 1e-4) return [0, Math.sign(S[s][1]) || 1];
      if (e < 0 || e >= S.length) return S[s];
      const x = S[s][0] + S[e][0], y = S[s][1] + S[e][1], l = Math.hypot(x, y) || 1; return [x / l, y / l];
    };
    const at = (i, a) => [sin(a) * pts[i][0], pts[i][1], -cos(a) * pts[i][0]], na = (q, a) => [sin(a) * q[0], q[1], -cos(a) * q[0]];
    for (let s = 0; s < S.length; s++) {
      const q0 = nrm(s, s), q1 = nrm(s + 1, s);
      for (let j = 0; j < n; j++) {
        const u = a0 + (a1 - a0) * j / n, v = a0 + (a1 - a0) * (j + 1) / n, m = (u + v) / 2;
        const tip = pts[s + 1][0] < 1e-4 && pts[s + 1][2], bot = pts[s][0] < 1e-4 && pts[s][2];
        t.quad(at(s, u), at(s, v), at(s + 1, v), at(s + 1, u), na(q0, bot ? m : u), na(q0, bot ? m : v), na(q1, tip ? m : v), na(q1, tip ? m : u));
      }
    }
    return this.add(t.geo(), o);
  }
  // Tube suivant une ligne brisée. pts : [x,y,z,rayon]. ref : direction de la largeur (w), t : autre axe. cap : 'a', 'b', 'ab'. hide : côté caché à omettre.
  limb(pts, n, o = {}) {
    const w = o.w ?? 1, h = o.t ?? 1, ph = o.ph ?? 0, t = new Tris(), R = [], NR = [], TG = [];
    for (let i = 0; i < pts.length; i++) {
      const T = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
      let ref = o.ref || (Math.abs(T[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0]);
      const S = norm(mad(ref, T, -dot(ref, T))), U = cross(T, S), r = pts[i][3], a = [], b = [];
      const k0 = Math.max(i - 1, 0), k1 = Math.min(i + 1, pts.length - 1), dl = Math.hypot(...sub(pts[k1], pts[k0])) || 1, sl = (pts[k0][3] - pts[k1][3]) / dl;
      for (let j = 0; j < n; j++) {
        const an = ph + j / n * TAU, c = cos(an), s = sin(an);
        a.push(mad(mad(pts[i], S, c * r * w), U, s * r * h));
        b.push(norm(mad(norm(mad(mad([0, 0, 0], S, c / w), U, s / h)), T, sl)));
      }
      R.push(a); NR.push(b); TG.push(T);
    }
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { if (j === o.hide) continue; const l = (j + 1) % n; t.quad(R[i][j], R[i][l], R[i + 1][l], R[i + 1][j], NR[i][j], NR[i][l], NR[i + 1][l], NR[i + 1][j]); }
    const cap = o.cap || '', e = pts.length - 1;
    if (cap.includes('a')) t.fan(R[0], mad([0, 0, 0], TG[0], -1));
    if (cap.includes('b')) t.fan(R[e], TG[e]);
    return this.add(t.geo(), o);
  }
  // Bloc à sommet rétréci (tx, tz) ou décalé (ox, oz). skip : faces omises parmi l r d u f b.
  block(w, h, d, o = {}) {
    const tx = (o.tx ?? 1) * w / 2, tz = (o.tz ?? 1) * d / 2, ox = o.ox || 0, oz = o.oz || 0, sk = o.skip || '', t = new Tris(), x = w / 2, y = h / 2, z = d / 2;
    const b = [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]], u = [[ox - tx, y, oz - tz], [ox + tx, y, oz - tz], [ox + tx, y, oz + tz], [ox - tx, y, oz + tz]];
    const face = (a, c, e, f, dir) => { const n = norm(cross(sub(e, a), sub(f, c))), m = dot(n, dir) < 0 ? [-n[0], -n[1], -n[2]] : n; t.quad(a, c, e, f, m, m, m, m); };
    if (!sk.includes('f')) face(b[0], b[1], u[1], u[0], [0, 0, -1]);
    if (!sk.includes('b')) face(b[2], b[3], u[3], u[2], [0, 0, 1]);
    if (!sk.includes('l')) face(b[3], b[0], u[0], u[3], [-1, 0, 0]);
    if (!sk.includes('r')) face(b[1], b[2], u[2], u[1], [1, 0, 0]);
    if (!sk.includes('u')) face(u[0], u[1], u[2], u[3], [0, 1, 0]);
    if (!sk.includes('d')) face(b[0], b[1], b[2], b[3], [0, -1, 0]);
    return this.add(t.geo(), o);
  }
  // Nappe : grille de points rows[i][j], face tournée vers dir. back : couleur du revers (nappe doublée).
  sheet(rows, dir, o = {}) {
    const R = rows.length, C = rows[0].length, N = rows.map((r) => r.map(() => [0, 0, 0]));
    const acc = (i, j, n) => { N[i][j] = mad(N[i][j], n, 1); };
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      let n = cross(sub(rows[i + 1][j + 1], rows[i][j]), sub(rows[i + 1][j], rows[i][j + 1])); if (dot(n, dir) < 0) n = [-n[0], -n[1], -n[2]];
      acc(i, j, n); acc(i + 1, j, n); acc(i, j + 1, n); acc(i + 1, j + 1, n);
    }
    const lay = (sg, off) => {
      const t = new Tris(), P = (i, j) => mad(rows[i][j], norm(N[i][j]), off), M = (i, j) => { const n = norm(N[i][j]); return [n[0] * sg, n[1] * sg, n[2] * sg]; };
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) t.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), M(i, j), M(i, j + 1), M(i + 1, j + 1), M(i + 1, j));
      return t.geo();
    };
    this.add(lay(1, 0), o);
    if (o.back) this.add(lay(-1, -0.006), { ...o, c: o.back, team: o.backTeam ?? 0 });
    return this;
  }
  // Cimier : arête en toit suivant pts [y, z, demi-largeur] ; deux versants bien exposés à la lumière.
  comb(pts, o = {}) {
    const t = new Tris(), top = pts.map(([y, z]) => [0, y, z]);
    for (const s of SIDES) { const n = norm([s * 0.8, 1, 0]), low = pts.map(([y, z, w]) => [s * w, y - w * 1.15, z]); for (let i = 0; i < pts.length - 1; i++) t.quad(top[i], top[i + 1], low[i + 1], low[i], n, n, n, n); }
    return this.add(t.geo(), o);
  }
  // Petit aplat convexe (yeux, fentes, marques), face vers dir.
  mark(pts, dir, o = {}) { const t = new Tris(); t.fan(pts, norm(dir)); return this.add(t.geo(), o); }
  // Étoile plate à n branches dans le plan x,y, tournée vers +z ou -z (sg).
  star(R, r, n, z, sg, o) { const t = new Tris(), p = star(R, r, n), N = [0, 0, sg]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; t.tri([0, 0, z], [...a, z], [...b, z], N, N, N); }); return this.add(t.geo(), o); }
  // Paire d'yeux inclinés posés sur la face avant : x écart, w/h demi-tailles, tilt > 0 = air méchant.
  eyes(x, y, z, w, h, tilt, o) { for (const s of SIDES) this.mark([[s * (x - w), y - h * 0.4 - tilt, z], [s * (x + w), y - h + tilt, z + w * 0.35], [s * (x + w), y + h + tilt, z + w * 0.35], [s * (x - w), y + h * 0.7 - tilt, z]], [0, 0.1, -1], o); return this; }
  // Octaèdre étiré : gemmes, étincelles, gants.
  gem(r, h, o = {}) { return this.rev([[0, -h, 1], [r, 0, 1], [0, o.up ?? h, 1]], o.n || 4, { flat: true, ...o }); }
  // Plaque découpée (contour 2D x,y) d'épaisseur e, centrée en z.
  plate(pts, e, o = {}) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: e, bevelEnabled: false }); g.translate(0, 0, -e / 2); return this.add(g, { flat: true, ...o }); }
  // Occlusion douce : bas plus sombre, dessous assombris ; puis métadonnées.
  done(type, h, meta = {}) {
    const lit = new Uint8Array(this.col.length / 3); for (const [a, b] of this.lit) lit.fill(1, a, b);
    for (let i = 0; i < lit.length; i++) {
      if (lit[i] || this.part[i] === 4) continue;
      const v = Math.min(1, Math.max(0, this.pos[i * 3 + 1] / (h * 0.62))), ny = this.nor[i * 3 + 1];
      const f = lerp(0.66, 1, v * (2 - v)) * (1 + 0.14 * Math.min(0, ny));
      this.col[i * 3] *= f; this.col[i * 3 + 1] *= f; this.col[i * 3 + 2] *= f;
    }
    const g = this.build(); Object.assign(g.userData, { type, h, hip: 0.36, wings: false, cape: false }, meta); g.computeBoundingBox(); return g;
  }
}
const tm = (c = T1, o) => ({ c, team: 1, ...o }); // matière teintée par l'équipe

// ---------------------------------------------------------------- morceaux communs aux humanoïdes
function legs(k, o = {}) {
  const hip = o.hip ?? 0.36, gap = o.gap ?? 0.088, r = o.r ?? 0.066, b = o.boot || [0.125, 0.1, 0.21], n = o.n || 4;
  for (const s of SIDES) {
    const part = s < 0 ? 1 : 2;
    k.limb([[s * gap, hip, 0, r], [s * (gap + 0.006), b[1] * 0.8, 0.012, r * 0.84]], n, { c: T2, team: 1, ph: PI / 4, ...o.leg, part });
    k.block(b[0], b[1], b[2], { x: s * (gap + 0.008), y: b[1] / 2, z: -b[2] * 0.14, tx: 0.78, tz: 0.72, oz: b[2] * 0.08, skip: 'd', c: INK, ...o.bootO, part });
  }
}
function pauldrons(k, x, y, r, n = 5, o = {}) { for (const s of SIDES) k.rev([[r, -r * 0.42], [r * 0.86, r * 0.42], [0, r * 0.86]], n, tm(T1, { x: s * x, y, rz: -s * (o.tilt ?? 0.42), a0: PI / n, a1: TAU + PI / n, sz: 1.08, shade: [0.66, 1.14], ...o })); }
function arm(k, a, b, r = 0.05, o = {}) { return k.limb([[...a, r], [...b, r * 0.86]], o.n || 4, tm(T2, { part: 3, ph: PI / 4, ...o })); }

// ================================================================ SOLDAT
function trooper(k, armed, hn) {
  legs(k);
  k.rev([[0.188, 0.285], [0.148, 0.41]], 7, tm(T2, { sz: 0.86, a0: PI / 7, a1: TAU + PI / 7 }));             // tassette
  k.rev([[0.165, 0.39], [0.236, 0.53], [0.1, 0.665]], 7, tm(T1, { sz: 0.94, a0: PI / 7, a1: TAU + PI / 7, shade: [0.58, 1.02] })); // plastron bombé, large carrure
  k.rev([[0.09, 0.62], [0.112, 0.74]], 5, { c: SKIN, a0: PI / 5, a1: TAU + PI / 5 });                        // tête
  k.push(0, 0.735, 0.004, 0.15, 0, 0, 0.83);                                                                        // petit casque à rebord, un peu relevé
  k.rev([[0.244, -0.014], [0.174, 0.036, 1], [0.143, 0.15], [0, 0.225]], hn, tm(T1, { shade: [0.56, 1.24] })); // rebord sombre, sommet clair : chaque tête se détache de la masse
  k.comb([[0.05, -0.2, 0], [0.205, -0.142, 0.038], [0.268, 0, 0.044], [0.205, 0.142, 0.038], [0.05, 0.2, 0]], tm(T1, { shade: [1.05, 1.3] })); // cimier clair : une foule reste franchement bleue
  k.pop();
  pauldrons(k, 0.25, 0.562, 0.12);
  if (!armed) for (const q of SIDES) arm(k, [q * 0.225, 0.55, 0], [q * 0.25, 0.36, -0.05]);
}
const grip = (k, o = {}) => { arm(k, [0.225, 0.55, 0], o.r || [0.25, 0.43, -0.14]); arm(k, [-0.215, 0.55, -0.02], o.l || [0.16, 0.44, -0.33]); };
const pack = (k, o = {}) => { // sac à dos à rabat
  k.block(0.215, 0.185, 0.12, { y: 0.495, z: 0.205, tx: 0.84, tz: 0.7, oz: -0.018, skip: 'fd', c: T3, team: o.c ? 0 : 1, ...o });
  if (!o.bare) k.mark([[-0.08, 0.505, 0.258], [0, 0.472, 0.263], [0.08, 0.505, 0.258], [0.084, 0.588, 0.234], [-0.084, 0.588, 0.234]], [0, 0.25, 1], o.flap ? { c: o.flap } : tm(T2));
};

// Une fonction par arme : l'objet tenu (part 3) et ce qui se porte sur le dos (part 0), très visible depuis la caméra arrière.
const GX = 0.255, GY = 0.465; // axe de l'arme tenue au côté droit
const SOLDIER_WEAPONS = {
  mousquet(k) {
    grip(k); pack(k); k.limb([[-0.135, 0.625, 0.2, 0.05], [0.135, 0.625, 0.2, 0.05]], 5, tm(T2, { cap: 'ab' }));
    k.block(0.05, 0.085, 0.36, { x: GX, y: GY - 0.02, z: -0.06, c: WOOD, part: 3, rx: 0.1, skip: 'd' });
    k.limb([[GX, GY + 0.02, -0.12, 0.028], [GX, GY + 0.05, -0.68, 0.024]], 4, { c: IRON, part: 3, cap: 'b', ph: PI / 4 });
  },
  tromblon(k) {
    grip(k, { l: [0.18, 0.44, -0.28] }); pack(k);
    k.block(0.06, 0.1, 0.26, { x: GX, y: GY - 0.02, z: -0.02, c: WOOD, part: 3, skip: 'd' });
    k.limb([[GX, GY + 0.02, -0.12, 0.04], [GX, GY + 0.03, -0.36, 0.048], [GX, GY + 0.035, -0.5, 0.115]], 6, { c: BRASS, part: 3 });
    k.limb([[GX, GY + 0.035, -0.495, 0.112], [GX, GY + 0.03, -0.4, 0.0]], 6, { c: INK, part: 3 });
  },
  arbalete(k) {
    grip(k); pack(k, { sx: 0.7, bare: 1 });
    k.block(0.055, 0.075, 0.5, { x: GX, y: GY, z: -0.2, c: WOOD, part: 3, skip: 'db' });
    k.limb([[GX - 0.27, GY + 0.04, -0.28, 0.012], [GX, GY + 0.04, -0.46, 0.034], [GX + 0.27, GY + 0.04, -0.28, 0.012]], 4, { c: STEEL, part: 3, ref: [0, 1, 0] });
    k.sheet([[[GX - 0.26, GY + 0.045, -0.29], [GX, GY + 0.055, -0.12], [GX + 0.26, GY + 0.045, -0.29]], [[GX - 0.26, GY + 0.045, -0.275], [GX, GY + 0.055, -0.095], [GX + 0.26, GY + 0.045, -0.275]]], [0, 1, 0], { c: BONE, part: 3 });
    k.limb([[GX, GY + 0.06, -0.12, 0.018], [GX, GY + 0.06, -0.58, 0.018]], 3, { c: '#ffffff', part: 3 });
    for (const s of SIDES) k.block(0.035, 0.13, 0.035, { x: s * 0.04, y: 0.65, z: 0.2, c: s > 0 ? BONE : STEEL, skip: 'dfl' });
  },
  flammes(k) {
    grip(k, { l: [0.18, 0.44, -0.3] });
    for (const s of SIDES) { k.rev([[0.062, 0.38], [0.074, 0.57]], 5, tm(T2, { x: s * 0.08, z: 0.2 })); k.rev([[0.074, 0.57], [0, 0.66]], 5, { x: s * 0.08, z: 0.2, c: '#ff7a2a' }); }
    k.limb([[GX, GY, 0.0, 0.045], [GX, GY + 0.01, -0.5, 0.034]], 4, { c: IRON, part: 3, ph: PI / 4 });
    k.gem(0.05, 0.05, { x: GX, y: GY + 0.02, z: -0.53, rx: -PI / 2, up: 0.14, c: '#ffb02e', glow: 1.25, part: 3 });
  },
  roquette(k) {
    grip(k, { r: [0.27, 0.5, -0.14], l: [0.2, 0.52, -0.3] }); pack(k);
    k.limb([[0.27, 0.68, 0.27, 0.112], [0.27, 0.68, 0.14, 0.078], [0.27, 0.68, -0.36, 0.078]], 6, { c: '#76839f', part: 3 });
    k.limb([[0.27, 0.68, 0.262, 0.108], [0.27, 0.68, 0.16, 0]], 6, { c: INK, part: 3 });
    k.limb([[0.27, 0.68, -0.33, 0.104], [0.27, 0.68, -0.55, 0]], 6, { c: '#ff6a1f', part: 3, cap: 'a' });
  },
  gatling(k) {
    grip(k, { l: [0.2, 0.5, -0.24] }); pack(k, { c: '#8d6a2c', flap: BRASS });
    k.limb([[GX, GY, 0.08, 0.085], [GX, GY, -0.14, 0.085]], 6, { c: BRASS, part: 3, cap: 'ab' });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.limb([[GX + cos(a) * 0.055, GY + sin(a) * 0.055, -0.14, 0.03], [GX + cos(a) * 0.055, GY + sin(a) * 0.055, -0.64, 0.03]], 3, { c: i ? IRON : STEEL, part: 3 }); }
  },
  givre(k) {
    grip(k); k.rev([[0.09, 0.38], [0.115, 0.5], [0.06, 0.64], [0, 0.66]], 6, { z: 0.2, c: '#9fe9ff', shade: [0.8, 1.15] });
    k.limb([[GX, GY, 0.08, 0.075], [GX, GY, -0.22, 0.075], [GX, GY, -0.5, 0.05]], 4, { c: '#eef6ff', part: 3, ph: PI / 4 });
    k.gem(0.075, 0.03, { x: GX, y: GY, z: -0.5, rx: -PI / 2, up: 0.26, c: '#4fd0ff', glow: 1.25, part: 3 });
  },
  tesla(k) {
    grip(k, { l: [0.18, 0.44, -0.28] });
    k.limb([[0, 0.38, 0.21, 0.07], [0, 0.86, 0.26, 0.04]], 4, { c: '#b3622c', ph: PI / 4 });
    for (const [y, r] of [[0.52, 0.12], [0.7, 0.1]]) k.rev([[r, 0], [r * 0.3, 0.05]], 6, { y, z: 0.225 + (y - 0.5) * 0.1, c: BRASS });
    k.gem(0.095, 0.085, { y: 0.94, z: 0.265, c: '#4f86ff', glow: 1.15 });
    k.limb([[GX, GY, 0.04, 0.045], [GX, GY, -0.42, 0.03]], 4, { c: IRON, part: 3, ph: PI / 4 });
    k.gem(0.05, 0.05, { x: GX, y: GY, z: -0.46, c: '#4f86ff', glow: 1.15, part: 3 });
  },
  boomerang(k) {
    arm(k, [0.225, 0.55, 0], [0.32, 0.7, -0.1]); arm(k, [-0.225, 0.55, 0], [-0.24, 0.4, -0.14]);
    const L = [[-0.25, 0.02], [0, 0.17], [0.25, 0.02], [0, 0.055]];
    k.plate(L, 0.03, { y: 0.44, z: 0.2, c: '#d8f4ff', rx: 0.08, s: 0.95 }); k.plate(L, 0.03, { y: 0.66, z: 0.225, rz: PI, c: '#59c9ee', s: 0.95 });
    k.plate(L, 0.035, { x: 0.36, y: 0.8, z: -0.16, rx: -1.15, rz: 0.5, c: '#d8f4ff', part: 3, s: 1.08 });
  },
  mortier(k) {
    grip(k, { r: [0.2, 0.42, -0.2], l: [-0.06, 0.42, -0.24] });
    k.limb([[0, 0.36, 0.25, 0.12], [0, 0.8, 0.205, 0.12]], 7, { c: '#76839f' }); k.limb([[0, 0.8, 0.205, 0.122], [0, 0.9, 0.195, 0.148]], 7, { c: BRASS });
    k.limb([[0, 0.9, 0.195, 0.143], [0, 0.78, 0.2, 0.04]], 7, { c: INK });
    k.gem(0.1, 0.08, { x: 0.09, y: 0.45, z: -0.27, n: 5, up: 0.12, c: '#ff8a2c', part: 3 });
  },
  laser(k) {
    grip(k); pack(k, { c: IRON, bare: 1 }); k.mark([[-0.06, 0.45, 0.262], [0.06, 0.45, 0.262], [0.06, 0.56, 0.258], [-0.06, 0.56, 0.258]], [0, 0, 1], { c: '#ff7be0', glow: 1.15 });
    k.limb([[GX, GY, 0.1, 0.055], [GX, GY, -0.3, 0.035]], 4, { c: '#fff3dc', part: 3, ph: PI / 4 });
    k.limb([[GX, GY, -0.26, 0.03], [GX, GY, -0.38, 0.14]], 7, { c: GOLD, part: 3 }); k.limb([[GX, GY, -0.375, 0.138], [GX, GY, -0.3, 0]], 7, { c: '#ffe9a0', part: 3 });
    k.gem(0.05, 0.06, { x: GX, y: GY, z: -0.42, rx: -PI / 2, up: 0.2, c: '#ff5fd2', glow: 1.15, part: 3, n: 3 });
  },
  acide(k) {
    grip(k, { l: [0.18, 0.44, -0.28] });
    k.rev([[0.09, 0.36], [0.138, 0.51], [0.06, 0.67]], 6, { z: 0.21, c: '#a6f03c', shade: [1.2, 0.85] }); k.rev([[0.066, 0.655], [0.055, 0.73, 1], [0, 0.73]], 4, { z: 0.21, c: BRASS });
    k.limb([[GX, GY, 0.06, 0.05], [GX, GY, -0.36, 0.035], [GX, GY, -0.48, 0.075]], 4, { c: '#5f9a30', part: 3, ph: PI / 4 });
  },
  essaim(k) {
    grip(k, { r: [0.18, 0.42, -0.2], l: [-0.1, 0.42, -0.22] });
    k.push(0, 0.72, 0.23, -0.45); k.block(0.37, 0.2, 0.22, { c: '#65748f', skip: 'd' }); // nacelle : ogives devant, tuyères derrière
    for (const x of [-0.12, 0, 0.12]) { k.gem(0.052, 0.0, { x, y: 0.03, z: -0.105, rx: -PI / 2, up: 0.16, c: '#ff6a1f' }); k.mark([[x - 0.045, 0], [x, -0.05], [x + 0.045, 0], [x, 0.05]].map(([a, y]) => [a, y, 0.116]), [0, 0, 1], { c: '#ffab3d', glow: 1.1 }); }
    k.pop(); k.block(0.17, 0.08, 0.07, { x: 0.05, y: 0.44, z: -0.25, c: BRASS, part: 3, skip: 'd' });
  },
  disques(k) {
    grip(k);
    k.rev([[0.165, 0], [0.12, 0.04, 1], [0, 0.04, 1]], 7, { y: 0.5, z: 0.185, rx: PI / 2 - 0.12, c: '#12b98a', flat: true }); k.mark([[0, 0.45, 0.236], [0.05, 0.5, 0.23], [0, 0.55, 0.224], [-0.05, 0.5, 0.23]], [0, 0, 1], { c: '#eafff7' });
    k.block(0.07, 0.07, 0.42, { x: GX, y: GY - 0.02, z: -0.12, c: IRON, part: 3, skip: 'db' });
    k.rev([[0.18, 0], [0.13, 0.045, 1], [0, 0.045]], 7, { x: GX, y: GY + 0.03, z: -0.36, c: '#22dba5', part: 3, flat: true });
  },
  rail(k) {
    grip(k); pack(k, { c: IRON, bare: 1 }); k.mark([[-0.075, 0.47, 0.262], [0.075, 0.47, 0.262], [0.075, 0.52, 0.26], [-0.075, 0.52, 0.26]], [0, 0, 1], { c: '#8ff4ff', glow: 1.2 });
    k.block(0.09, 0.12, 0.26, { x: GX, y: GY - 0.01, z: 0.02, c: '#eef3fb', part: 3, skip: 'd' });
    for (const s of SIDES) k.block(0.028, 0.075, 0.74, { x: GX + s * 0.042, y: GY + 0.02, z: -0.46, c: IRON, part: 3, skip: 'db', tz: 0.94 });
    k.sheet([[[GX - 0.028, GY + 0.04, -0.12], [GX + 0.028, GY + 0.04, -0.12]], [[GX - 0.028, GY + 0.04, -0.8], [GX + 0.028, GY + 0.04, -0.8]]], [0, 1, 0], { c: '#8ff4ff', glow: 1.25, part: 3 });
  },
  vide(k) {
    grip(k); pack(k, { c: '#4a3380', flap: '#7a55c4' });
    k.limb([[GX, GY, 0.1, 0.075], [GX, GY, -0.24, 0.06]], 5, { c: '#6a49ad', part: 3 });
    for (let i = 0; i < 3; i++) { const a = PI / 2 + i / 3 * TAU, c = cos(a), s = sin(a); k.limb([[GX + c * 0.05, GY + s * 0.05, -0.2, 0.026], [GX + c * 0.15, GY + s * 0.15, -0.36, 0.022], [GX + c * 0.09, GY + s * 0.09, -0.56, 0]], 3, { c: BRASS, part: 3 }); }
    k.gem(0.1, 0.1, { x: GX, y: GY, z: -0.4, c: '#a24dff', glow: 1.15, part: 3 });
  },
};
const SOLDIER_MAX = 260;
// detail : 0 complète, 1 moyenne (≤ 120 triangles), 2 simple (≤ 60). Mêmes hauteurs, carrures et tons : le passage de l'une à l'autre ne se voit pas dans une foule.
export function buildSoldier(weaponId, detail = 0) {
  const w = SOLDIER_WEAPONS[weaponId];
  if (detail) { const k = new Unit(); trouper(k, w ? '#' + new THREE.Color(STEEL).lerp(new THREE.Color(WEAPONS[weaponId].color), 0.4).getHexString() : STEEL, detail > 1, DOS[weaponId]); return k.done(w ? weaponId : 'soldat', 0.95); }
  // On affine le casque tant que le budget de triangles le permet.
  for (let hn = 12; ; hn--) {
    const k = new Unit(); trooper(k, !!w, hn);
    if (w) w(k); else pack(k);
    if (k.pos.length / 9 <= SOLDIER_MAX || hn <= 8) return k.done(w ? weaponId : 'soldat', 0.95);
  }
}

// ================================================================ FIGURINES DE FOULE (détail 1 et 2)
// Le casque est clair, le corps plus sombre : dans une masse serrée, chaque tête se détache encore.
const jambes = (k, o = {}) => { for (const s of SIDES) k.limb([[s * (o.gap ?? 0.09), o.hip ?? 0.36, 0, o.r ?? 0.085], [s * (o.gap ?? 0.09) * 1.05, 0, -0.01, (o.r ?? 0.085) * 0.95]], 3, { c: T3, team: 1, ph: -PI / 2, shade: [0.55, 0.9], ...o.mat, part: s < 0 ? 1 : 2 }); };
const epaules = (k, x, y, r, o = {}) => { for (const s of SIDES) k.rev([[r, -r * 0.42], [r * 0.8, r * 0.5], [0, r * 0.9]], 4, tm(T1, { x: s * x, y, rz: -s * 0.42, a0: PI / 4, a1: TAU + PI / 4, shade: [0.62, 1.16], ...o })); };
const pique = (k, a, b, r, o = {}) => k.limb([[...a, r], [...b, 0]], 3, { c: '#e6edf8', part: 3, ph: PI / 2, ...o }); // lame ou hampe : trois faces
// Buste d'une figurine simple : sombre en bas, clair à la carrure, et deux épaules à facettes.
const carrure = (k, n, m, o = {}) => {
  k.rev([[0.17, 0.26], [0.245, 0.55], [0, 0.74]], n, tm(T1, { sz: 0.9, shade: [0.4, 1.02], ...o }));
  for (const s of SIDES) k.rev([[0.185, -0.09], [0, 0.11]], m, tm(T1, { x: s * 0.23, y: 0.575, sz: 0.95, flat: true, shade: [0.5, 1.15] })); // facettes en diagonale : aucune n'accroche le reflet du ciel
};
// Ce que chaque arme met dans le dos, repris en une touche de couleur sur les modèles légers : l'armée garde ses accents quand elle grossit.
const DOS = { flammes: '#ff7a2a', gatling: '#8d6a2c', givre: '#9fe9ff', tesla: '#b3622c', boomerang: '#8edcf4', mortier: '#76839f', laser: '#ff7be0', acide: '#a6f03c', essaim: '#65748f', disques: '#12b98a', rail: '#8ff4ff', vide: '#5f43a6' };
function trouper(k, arme, simple, dos) {
  jambes(k);
  if (simple) {
    carrure(k, 6, 4);
    k.rev([[0.168, 0.7], [0.142, 0.8], [0, 0.93]], 6, tm(T1, { rx: 0.1, a0: PI / 6, a1: TAU + PI / 6, shade: [0.56, 1.36] }));
    k.limb([[GX, GY, 0.02, 0.045], [GX, GY + 0.05, -0.62, 0]], 3, { c: arme, part: 3, ph: PI / 2 });
    if (dos) k.mark([[-0.1, 0.6, 0.232], [0.1, 0.6, 0.232], [0, 0.4, 0.25]], [0, 0.25, 1], { c: dos });
    return;
  }
  k.rev([[0.185, 0.285], [0.236, 0.53], [0.1, 0.665]], 6, tm(T1, { sz: 0.94, shade: [0.52, 0.98] }));
  k.push(0, 0.735, 0.004, 0.12, 0, 0, 0.83); k.rev([[0.244, -0.014], [0.176, 0.04, 1], [0.143, 0.15], [0, 0.225]], 8, tm(T1, { shade: [0.56, 1.3] })); k.pop();
  epaules(k, 0.25, 0.562, 0.122);
  k.block(0.215, 0.185, 0.12, { y: 0.495, z: 0.205, tx: 0.84, tz: 0.7, oz: -0.018, skip: 'fd', c: T3, team: 1 });
  if (dos) k.mark([[-0.085, 0.505, 0.268], [0.085, 0.505, 0.268], [0.085, 0.58, 0.246], [-0.085, 0.58, 0.246]], [0, 0.25, 1], { c: dos });
  k.limb([[GX, GY - 0.01, 0.1, 0.045], [GX, GY + 0.05, -0.66, 0.028]], 3, { c: arme, part: 3, ph: PI / 2 });
}

// ================================================================ ENNEMIS
// Le joueur les voit de face, en plongée : visages, yeux et emblèmes sont orientés vers l'avant et le haut.
const EYE = '#ffe066', DARK = '#231626';
const cuirass = (k, n = 7, o = {}) => { k.rev([[0.19, 0.285], [0.15, 0.41]], n, tm(T3, { sz: 0.86, a0: PI / n, a1: TAU + PI / n, ...o.low })); k.rev([[0.165, 0.39], [0.232, 0.535], [0.1, 0.655]], n, tm(T1, { sz: 0.92, a0: PI / n, a1: TAU + PI / n, shade: [0.74, 1.06], ...o })); };
// Lame plate effilée de a vers b, dos dans la direction ref.
const blade = (k, a, b, w, o = {}) => k.limb([[...a, w], [...a.map((v, i) => lerp(v, b[i], 0.72)), w * 0.9], [...b, 0]], 4, { c: '#e6edf8', part: 3, t: 0.3, ...o });
const horn = (k, pts, n = 5, o = {}) => { for (const s of SIDES) k.limb(pts.map(([x, y, z, r]) => [s * x, y, z, r]), n, { c: BONE, ...o }); };
// Disque bombé tourné vers -z (petits boucliers, boulons).
const disc = (k, x, y, z, r, h, n, o = {}) => { k.rev([[r, 0], [r * 0.82, h * 0.6, 1], [0, h]], n, { x, y, z, rx: -PI / 2, ...o }); k.mark(Array.from({ length: n }, (_, i) => [x + sin(i / n * TAU) * r, y + cos(i / n * TAU) * r, z]), [0, 0, 1], { c: DWOOD, part: o.part }); };

// Gelée : goutte lisse, plus claire vers le sol pour imiter la translucidité ; la grande porte un casque volé.
function slime(k, r, h, n, c, helm) {
  k.rev([[r * 0.8, 0], [r, h * 0.16], [r * 0.93, h * 0.5], [r * 0.62, h * 0.86], [0, h]], n, { c, shade: [1.35, 0.92] });
  const on = (a, y, d = 0) => { const q = y / h, rr = r * (q < 0.5 ? lerp(1, 0.93, (q - 0.16) / 0.34) : q < 0.86 ? lerp(0.93, 0.62, (q - 0.5) / 0.36) : lerp(0.62, 0, (q - 0.86) / 0.14)) * 0.99 + d; return [sin(a) * rr, y, -cos(a) * rr]; };
  const blob = (a, y, w, v, d, o) => k.mark(Array.from({ length: 6 }, (_, i) => { const t = i / 6 * TAU + 0.5; return on(a + cos(t) * w / r, y + sin(t) * v, d); }), [sin(a), 0.35, -cos(a)], o);
  for (const s of SIDES) {
    k.push(...on(s * 0.4, h * 0.55, -r * 0.03), 0.22, -s * 0.3); const e = r * 0.23;
    k.rev([[e, 0], [e * 0.78, e * 0.34], [0, e * 0.5]], 8, { rx: -PI / 2, sz: 1.2, c: '#ffffff', glow: 1.08 });
    k.mark([0, 1, 2, 3, 4, 5].map((i) => [cos(i / 6 * TAU) * e * 0.48 - s * e * 0.2, sin(i / 6 * TAU) * e * 0.66 - e * 0.1, -e * 0.56]), [0, 0, -1], { c: '#102a16' });
    k.mark([[-s * e * 0.12, e * 0.12], [-s * e * 0.12 + e * 0.2, e * 0.12], [-s * e * 0.12 + e * 0.2, e * 0.36], [-s * e * 0.12, e * 0.36]].map(([x, y]) => [x, y, -e * 0.6]), [0, 0, -1], { c: '#ffffff', glow: 1.1 }); k.pop();
  }
  k.mark([on(-0.15, h * 0.2, r * 0.03), on(0.15, h * 0.2, r * 0.03), on(0.3, h * 0.31, r * 0.03), on(-0.3, h * 0.31, r * 0.03)], [0, 0.2, -1], { c: '#102a16' });
  for (const s of SIDES) k.mark([on(s * 0.05, h * 0.305, r * 0.04), on(s * 0.17, h * 0.305, r * 0.04), on(s * 0.11, h * 0.24, r * 0.04)], [0, 0.2, -1], { c: '#ffffff', glow: 1.05 });
  blob(-0.95, h * 0.66, r * 0.13, h * 0.09, r * 0.03, { c: '#e9ffd9' }); blob(-0.62, h * 0.79, r * 0.06, h * 0.05, r * 0.03, { c: '#e9ffd9' });   // reflets
  for (const [a, y, q] of [[1.5, 0.35, 0.09], [2.4, 0.6, 0.12], [3.5, 0.3, 0.1], [4.3, 0.55, 0.08]]) blob(a, h * y, r * q, h * q, r * 0.025, { c: '#c4ff9a' }); // bulles
  if (helm) { k.push(0.1, h * 0.93, 0.04, -0.12, 0, -0.26); k.rev([[0.24, -0.03], [0.17, 0.02, 1], [0.14, 0.13], [0, 0.21]], 9, tm(T1)); k.comb([[0.04, -0.192, 0], [0.185, -0.138, 0.036], [0.25, 0, 0.042], [0.185, 0.138, 0.036], [0.04, 0.192, 0]], { c: BRASS, shade: [0.9, 1.08] }); k.pop(); }
}

const FOES = {
  fantassin(k) {
    legs(k, { leg: { c: T3 }, bootO: { c: '#33202a' } }); cuirass(k); pauldrons(k, 0.248, 0.56, 0.115);
    k.push(0, 0.61, 0, 0.12, 0, 0, 0.9); // barbute pointue inclinée vers l'arrière : le regard reste visible d'en haut
    k.rev([[0.155, -0.02], [0.182, 0.12], [0.135, 0.26], [0, 0.385, 1]], 8, tm(T1, { a0: PI / 8, a1: TAU + PI / 8, shade: [0.85, 1.05] }));
    k.mark([[-0.075, -0.015, -0.158], [0.075, -0.015, -0.158], [0.092, 0.12, -0.18], [0.06, 0.165, -0.172], [-0.06, 0.165, -0.172], [-0.092, 0.12, -0.18]], [0, 0, -1], { c: DARK });
    k.mark([[-0.016, 0.02, -0.19], [0.016, 0.02, -0.19], [0.02, 0.175, -0.184], [-0.02, 0.175, -0.184]], [0, 0, -1], { c: STEEL }); for (const s of SIDES) k.mark([[s * 0.022, 0.08, -0.185], [s * 0.078, 0.095, -0.186], [s * 0.074, 0.138, -0.186], [s * 0.022, 0.105, -0.185]], [0, 0, -1], { c: EYE, glow: 1.15 });
    k.pop();
    arm(k, [0.225, 0.55, 0], [0.31, 0.56, -0.17]); arm(k, [-0.225, 0.55, 0], [-0.22, 0.42, -0.17]);
    blade(k, [0.315, 0.6, -0.18], [0.39, 1.06, -0.36], 0.04); k.block(0.15, 0.03, 0.05, { x: 0.317, y: 0.605, z: -0.185, rz: -0.15, c: BRASS, part: 3, skip: 'd' });
    disc(k, -0.23, 0.42, -0.2, 0.15, 0.05, 7, { c: '#c9d2e2', part: 3, flat: true });
  },
  rat(k) {
    const F = '#7d6a66';
    k.limb([[0, 0.19, 0.27, 0.03], [0, 0.22, 0.15, 0.135], [0, 0.2, -0.05, 0.12], [0, 0.235, -0.19, 0.108], [0, 0.18, -0.4, 0.026]], 6, { c: F, w: 1.12 });
    k.gem(0.03, 0.03, { y: 0.185, z: -0.41, c: '#ff8fa0' });
    for (const s of SIDES) {
      k.rev([[0.085, 0], [0, 0.03]], 6, { x: s * 0.105, y: 0.335, z: -0.14, rx: -1.1, rz: -s * 0.45, c: '#ff9fae' }); k.rev([[0, 0.0], [0.088, -0.02]].reverse(), 6, { x: s * 0.105, y: 0.337, z: -0.13, rx: -1.1, rz: -s * 0.45, c: F });
      k.block(0.045, 0.14, 0.09, { x: s * 0.095, y: 0.068, z: -0.15, skip: 'ud', tx: 1.5, tz: 0.9, oz: 0.02, c: '#6a5653', part: s < 0 ? 1 : 2 }); k.block(0.05, 0.15, 0.13, { x: s * 0.11, y: 0.073, z: 0.12, skip: 'ud', tx: 1.7, tz: 1.1, oz: 0.03, c: '#6a5653', part: s < 0 ? 2 : 1 });
      k.mark([[s * 0.03, 0.262, -0.293], [s * 0.075, 0.285, -0.265], [s * 0.07, 0.32, -0.235], [s * 0.026, 0.3, -0.262]], [s * 0.35, 0.6, -1], { c: '#ffd23e', glow: 1.15 });
    }
    k.limb([[0, 0.17, 0.26, 0.032], [0.05, 0.1, 0.42, 0.026], [-0.06, 0.16, 0.56, 0.016], [0.02, 0.28, 0.66, 0]], 4, { c: '#ff9fae' });
    k.sheet([-0.1, 0.06, 0.2].map((z, i) => [-1.15, -0.45, 0.45, 1.15].map((a) => { const r = [0.15, 0.168, 0.14][i]; return [sin(a) * r * 1.14, 0.215 + cos(a) * r, z]; })), [0, 1, 0], tm(T1));
    for (const z of [-0.03, 0.1]) k.gem(0.028, 0.01, { y: 0.37, z, up: 0.09, c: STEEL });
    k.mark([[-0.022, 0.165, -0.402], [0.022, 0.165, -0.402], [0.016, 0.12, -0.395], [-0.016, 0.12, -0.395]], [0, 0, -1], { c: '#fff6dc' });
  },
  loup(k) {
    const F = '#5e3440', M = '#dfe4ee';
    k.limb([[0, 0.38, 0.4, 0.07], [0, 0.41, 0.27, 0.15], [0, 0.39, 0.02, 0.14], [0, 0.42, -0.18, 0.19], [0, 0.48, -0.32, 0.12]], 6, { c: F, w: 0.95 });
    k.rev([[0.235, -0.15], [0.205, 0.02], [0.1, 0.13]], 8, tm(T1, { y: 0.47, z: -0.2, rx: -1.0, flat: true }));                                 // crinière
    k.push(0, 0.565, -0.38, 0.05); // tête large, museau clair
    k.limb([[0, 0.01, 0.12, 0.11], [0, 0.01, -0.02, 0.145], [0, -0.03, -0.13, 0.085], [0, -0.06, -0.27, 0.05]], 6, { c: F, w: 1.08, cap: 'b' });
    k.gem(0.036, 0.034, { y: -0.035, z: -0.275, c: INK }); k.block(0.095, 0.045, 0.18, { y: -0.115, z: -0.17, c: M, skip: 'bu' });
    for (const s of SIDES) {
      k.limb([[s * 0.085, 0.09, 0.03, 0.06], [s * 0.125, 0.27, 0.05, 0]], 3, { c: F, ph: PI / 2 });
      k.mark([[s * 0.025, 0.055, -0.137], [s * 0.1, 0.075, -0.096], [s * 0.106, 0.135, -0.055], [s * 0.032, 0.09, -0.112]], [s * 0.3, 0.6, -1], { c: '#ffd23e', glow: 1.15 });
      k.mark([[s * 0.018, -0.092, -0.262], [s * 0.05, -0.092, -0.25], [s * 0.034, -0.14, -0.258]], [0, 0, -1], { c: '#ffffff' });
    }
    k.pop();
    for (const s of SIDES) {
      k.limb([[s * 0.115, 0.38, -0.18, 0.08], [s * 0.125, 0.19, -0.15, 0.05], [s * 0.125, 0.0, -0.2, 0.062]], 4, { c: F, ph: PI / 4, part: s < 0 ? 1 : 2 });
      k.limb([[s * 0.11, 0.38, 0.27, 0.09], [s * 0.125, 0.18, 0.33, 0.048], [s * 0.125, 0.0, 0.27, 0.06]], 4, { c: F, ph: PI / 4, part: s < 0 ? 2 : 1 });
    }
    k.limb([[0, 0.42, 0.38, 0.05], [0, 0.55, 0.54, 0.1], [0, 0.72, 0.64, 0]], 5, tm(T1));
    k.sheet([-0.06, 0.1, 0.28].map((z, i) => [-1.35, -0.45, 0.45, 1.35].map((a) => { const r = [0.182, 0.168, 0.172][i]; return [sin(a) * r * 0.98, 0.405 + cos(a) * r, z]; })), [0, 1, 0], tm(T1));
  },
  brute(k) {
    const S = '#e0a070', S2 = '#c98455';
    legs(k, { hip: 0.62, gap: 0.24, r: 0.18, n: 6, boot: [0.36, 0.22, 0.5], leg: { c: S2, team: 0 }, bootO: { c: '#3b2a33' } });
    for (const s of SIDES) k.rev([[0.2, 0.24], [0.21, 0.4]], 7, tm(T2, { x: s * 0.245, part: s < 0 ? 1 : 2 }));
    k.rev([[0.36, 0.52], [0.5, 0.86], [0.47, 1.12]], 11, { c: S, sz: 0.88, z: -0.02 });                                      // ventre
    k.rev([[0.47, 0.66], [0.515, 0.8]], 11, { c: DLEATHER, sz: 0.9, z: -0.02 }); k.block(0.2, 0.17, 0.06, { y: 0.74, z: -0.475, c: BRASS, skip: 'b' });
    k.sheet([[-0.17, 0.17].map((x) => [x, 0.68, -0.46]), [-0.13, 0.13].map((x) => [x, 0.3, -0.42])], [0, 0, -1], tm(T1, { back: T3, backTeam: 1 }));
    k.rev([[0.5, 1.02], [0.54, 1.18], [0.22, 1.49]], 11, tm(T1, { sz: 0.86 }));                                              // poitrail d'acier
    k.mark([[-0.16, 1.12, -0.475], [0, 1.02, -0.48], [0.16, 1.12, -0.475], [0, 1.3, -0.43]], [0, 0.2, -1], { c: BRASS });
    for (const s of SIDES) {
      k.push(s * 0.6, 1.34, 0, 0, 0, -s * 0.35); k.rev([[0.33, -0.12], [0.31, 0.09], [0, 0.32]], 8, tm(T1)); k.rev([[0.345, -0.15], [0.335, -0.06]], 8, { c: STEEL });
      for (const [a, b] of [[0, 0], [0.6, 0.55], [0.6, -0.55]]) k.limb([[s * a * 0.32, 0.27 - a * 0.1, -b * 0.35, 0.055], [s * a * 0.6, 0.52 - a * 0.16, -b * 0.62, 0]], 4, { c: BONE }); k.pop();
    }
    // bras droit levé avec la massue cloutée, poing gauche serré
    k.limb([[0.66, 1.22, 0, 0.17], [0.86, 1.0, -0.12, 0.15], [0.82, 1.08, -0.42, 0.13]], 6, { c: S, part: 3, cap: 'b' });
    k.limb([[-0.66, 1.22, 0, 0.17], [-0.84, 0.92, -0.06, 0.16], [-0.72, 0.68, -0.3, 0.15]], 6, { c: S, part: 3, cap: 'b' });
    k.limb([[-0.83, 0.88, -0.08, 0.175], [-0.745, 0.72, -0.25, 0.165]], 6, { c: IRON, part: 3 });
    k.limb([[0.8, 0.88, -0.42, 0.06], [0.84, 1.24, -0.46, 0.075], [0.9, 1.52, -0.52, 0.18], [0.96, 1.86, -0.58, 0.21], [0.97, 1.93, -0.595, 0.13]], 7, { c: WOOD, part: 3, cap: 'b' });
    k.limb([[0.91, 1.56, -0.527, 0.205], [0.925, 1.65, -0.545, 0.215]], 7, { c: IRON, part: 3 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, y = i % 2 ? 1.78 : 1.5, r = 0.17, cx = 0.94 - (1.8 - y) * 0.16, cz = -0.56 + (1.78 - y) * 0.16; k.limb([[cx + cos(a) * r, y, cz + sin(a) * r, 0.05], [cx + cos(a) * (r + 0.17), y + 0.03, cz + sin(a) * (r + 0.17), 0]], 4, { c: STEEL, part: 3 }); }
    // petite tête enfoncée dans les épaules
    k.push(0, 1.52, -0.3, 0.26, 0, 0, 1.12);
    k.rev([[0.12, -0.14], [0.19, -0.03], [0.18, 0.1]], 8, { c: S }); k.block(0.3, 0.13, 0.16, { y: -0.1, z: -0.1, c: S2, tx: 0.9, skip: 'b' });
    k.rev([[0.2, 0.06], [0.175, 0.18], [0, 0.28]], 8, tm(T1)); k.rev([[0.215, 0.05], [0.21, 0.1]], 8, { c: BRASS });
    k.eyes(0.075, 0.03, -0.2, 0.04, 0.022, 0.012, { c: EYE, glow: 1.2 }); k.block(0.07, 0.08, 0.07, { y: -0.01, z: -0.205, c: S2, tx: 0.6, skip: 'b' });
    for (const s of SIDES) k.limb([[s * 0.1, -0.1, -0.18, 0.032], [s * 0.115, 0.03, -0.215, 0]], 4, { c: BONE });
    horn(k, [[0.17, 0.12, 0, 0.065], [0.32, 0.17, 0, 0.05], [0.38, 0.34, -0.04, 0]], 5); k.pop();
  },
  bouclier(k) {
    legs(k, { leg: { c: T3 }, bootO: { c: '#33202a' } }); cuirass(k, 6); pauldrons(k, 0.25, 0.56, 0.115);
    k.push(0, 0.62, 0, 0.1);
    k.rev([[0.15, -0.02], [0.175, 0.13], [0.13, 0.28], [0, 0.345]], 8, tm(T1, { a0: PI / 8, a1: TAU + PI / 8 }));
    k.mark([[-0.1, 0.1, -0.172], [0.1, 0.1, -0.172], [0.095, 0.165, -0.168], [-0.095, 0.165, -0.168]], [0, 0, -1], { c: DARK });
    for (const s of SIDES) k.mark([[s * 0.022, 0.112, -0.178], [s * 0.075, 0.12, -0.178], [s * 0.072, 0.152, -0.176], [s * 0.022, 0.136, -0.176]], [0, 0, -1], { c: EYE, glow: 1.15 });
    k.pop();
    // grand écu : cadre de laiton, champ rouge, croix claire et umbo d'acier
    const X = [-1, -0.5, 0, 0.5, 1], sh = (w, y0, y1, z, o) => k.sheet([y1, y0].map((y) => X.map((u) => [u * w, y + (y === y1 ? 0.07 : -0.05) * (1 - u * u), z + u * u * 0.14])), [0, 0, -1], o);
    sh(0.36, 0.09, 0.74, -0.34, { c: BRASS, part: 3, back: DWOOD }); sh(0.31, 0.135, 0.695, -0.362, tm(T1, { part: 3, shade: [0.8, 1.05] }));
    k.mark([[-0.035, 0.11, -0.37], [0.035, 0.11, -0.37], [0.035, 0.75, -0.37], [-0.035, 0.75, -0.37]], [0, 0, -1], { c: '#fff4e0', part: 3 });
    k.sheet([0.5, 0.42].map((y) => X.map((u) => [u * 0.3, y, -0.368 + u * u * 0.132])), [0, 0, -1], { c: '#fff4e0', part: 3 });
    disc(k, 0, 0.455, -0.36, 0.1, 0.085, 6, { c: STEEL, part: 3 });
    arm(k, [0.225, 0.55, 0], [0.34, 0.5, -0.1]); k.limb([[0.36, 0.2, -0.08, 0.02], [0.36, 1.08, -0.16, 0.02]], 3, { c: WOOD, part: 3 }); blade(k, [0.36, 1.05, -0.16], [0.36, 1.3, -0.183], 0.05);
  },
  chevalier(k) {
    k.push(0, 0, 0, 0, 0, 0, 1.12);
    legs(k, { r: 0.078, leg: { c: STEEL, team: 0 }, bootO: { c: IRON }, boot: [0.14, 0.11, 0.23] });
    k.rev([[0.215, 0.27], [0.155, 0.42]], 7, tm(T1, { sz: 0.88, a0: PI / 7, a1: TAU + PI / 7 })); k.rev([[0.158, 0.4], [0.222, 0.545], [0.11, 0.66]], 7, { c: STEEL, sz: 0.9, a0: PI / 7, a1: TAU + PI / 7 });
    k.sheet([[-0.075, 0.075].map((x) => [x, 0.6, -0.168]), [-0.09, 0.09].map((x) => [x, 0.5, -0.215]), [-0.1, 0.1].map((x) => [x, 0.2, -0.225])], [0, 0, -1], tm(T1));
    pauldrons(k, 0.245, 0.58, 0.135, 6, { tilt: 0.5 });
    k.push(0, 0.64, 0, 0.08); // grand heaume : fente et croix de laiton
    k.rev([[0.15, -0.03], [0.172, 0.12], [0.16, 0.24, 1], [0, 0.3]], 8, { c: '#c6cfde', a0: PI / 8, a1: TAU + PI / 8 });
    k.mark([[-0.028, -0.01, -0.166], [0.028, -0.01, -0.166], [0.024, 0.235, -0.158], [-0.024, 0.235, -0.158]], [0, 0, -1], { c: BRASS }); k.mark([[-0.1, 0.11, -0.168], [0.1, 0.11, -0.168], [0.096, 0.155, -0.165], [-0.096, 0.155, -0.165]], [0, 0, -1], { c: DARK });
    k.limb([[0, 0.25, -0.13, 0.0], [0, 0.35, -0.08, 0.085], [0, 0.4, 0.09, 0.095], [0, 0.22, 0.24, 0.07], [0, 0.0, 0.29, 0]], 4, tm(T1, { w: 0.6 })); k.pop();
    arm(k, [0.25, 0.56, 0], [0.33, 0.54, -0.18], 0.06, { c: STEEL, team: 0 }); arm(k, [-0.25, 0.56, 0], [-0.24, 0.43, -0.2], 0.06, { c: STEEL, team: 0 });
    blade(k, [0.335, 0.56, -0.19], [0.42, 1.12, -0.42], 0.052); k.block(0.2, 0.035, 0.05, { x: 0.337, y: 0.585, z: -0.2, rz: -0.15, c: BRASS, part: 3, skip: 'd' });
    k.pop();
  },
  archer(k) {
    legs(k, { leg: { c: '#8a6a4a', team: 0 }, bootO: { c: DLEATHER } });
    k.rev([[0.2, 0.27], [0.15, 0.42]], 7, tm(T2, { sz: 0.86, a0: PI / 7, a1: TAU + PI / 7 })); k.rev([[0.152, 0.4], [0.185, 0.53], [0.09, 0.64]], 7, { c: LEATHER, sz: 0.9, a0: PI / 7, a1: TAU + PI / 7 });
    k.rev([[0.245, 0.52], [0.16, 0.64]], 7, tm(T1, { a0: PI / 7, a1: TAU + PI / 7 })); // capeline
    k.limb([[0, 0.6, 0.0, 0.15], [0, 0.73, -0.02, 0.182], [0, 0.88, 0.05, 0.125], [0, 0.96, 0.2, 0.05], [0, 0.93, 0.29, 0]], 7, tm('#b4bdcf', { ph: PI / 14 * 3 }));
    k.push(0, 0.72, -0.02, 0.2); k.mark([[-0.075, -0.09, -0.18], [0.075, -0.09, -0.18], [0.112, 0.01, -0.187], [0, 0.1, -0.188], [-0.112, 0.01, -0.187]], [0, 0, -1], { c: DARK });
    for (const s of SIDES) k.mark([[s * 0.018, -0.012, -0.192], [s * 0.078, 0.0, -0.192], [s * 0.074, 0.04, -0.192], [s * 0.018, 0.018, -0.192]], [0, 0, -1], { c: EYE, glow: 1.15 }); k.pop();
    arm(k, [-0.2, 0.54, 0], [-0.12, 0.52, -0.36], 0.05, { c: '#8a6a4a', team: 0 }); arm(k, [0.2, 0.54, 0], [0.1, 0.54, -0.12], 0.05, { c: '#8a6a4a', team: 0 });
    // arc incliné : lisible de face comme de haut
    const B = (u, z) => [-0.1 + u * 0.4, 0.53 + u * 0.3, z];
    k.limb([[...B(-1, -0.18), 0.012], [...B(-0.55, -0.36), 0.03], [...B(0, -0.41), 0.034], [...B(0.55, -0.36), 0.03], [...B(1, -0.18), 0.012]], 4, { c: '#d99a4e', part: 3, ref: [0, 0, 1] });
    const st = (u) => k.sheet([[B(u, -0.18), [-0.1, 0.545, -0.08]], [mad(B(u, -0.18), [0, 0, 1], 0.018), [-0.1, 0.545, -0.06]]], [0, 1, -0.2], { c: BONE, part: 3 }); st(-1); st(1);
    k.limb([[-0.1, 0.55, -0.06, 0.014], [-0.1, 0.55, -0.56, 0.014]], 3, { c: BONE, part: 3 }); k.gem(0.035, 0.01, { x: -0.1, y: 0.55, z: -0.55, rx: -PI / 2, up: 0.1, c: STEEL, part: 3 });
    k.block(0.12, 0.3, 0.1, { x: 0.09, y: 0.52, z: 0.18, rz: -0.35, c: DLEATHER, skip: 'df', tx: 1.15 });
    for (const x of [0.11, 0.17]) k.block(0.03, 0.12, 0.05, { x, y: 0.72, z: 0.18, rz: -0.35, c: '#fff4e0', skip: 'dlr' });
  },
  bombeur(k) {
    k.push(0, 0, 0, 0, 0, 0, 0.86);
    legs(k, { hip: 0.2, gap: 0.08, r: 0.06, boot: [0.13, 0.08, 0.2], leg: { c: '#8a6a4a', team: 0 }, bootO: { c: '#33202a' } });
    k.rev([[0.14, 0.15], [0.175, 0.25], [0.1, 0.38]], 7, tm(T1, { a0: PI / 7, a1: TAU + PI / 7 }));
    k.push(0, 0.42, -0.05, 0.34); // tête ronde, bonnet et grosses lunettes
    k.rev([[0.09, -0.08], [0.135, 0.03]], 7, { c: SKIN, a0: PI / 7, a1: TAU + PI / 7 }); k.rev([[0.146, 0.02], [0.125, 0.1], [0, 0.16]], 7, tm(T1, { a0: PI / 7, a1: TAU + PI / 7 }));
    const hex = (r) => [0, 1, 2, 3, 4, 5].map((i) => [cos(i / 6 * TAU) * r, sin(i / 6 * TAU) * r]);
    for (const s of SIDES) { k.mark(hex(0.066).map(([x, y]) => [s * 0.066 + x, 0.03 + y, -0.143]), [0, 0, -1], { c: BRASS }); k.mark(hex(0.042).map(([x, y]) => [s * 0.066 + x, 0.03 + y, -0.149]), [0, 0, -1], { c: '#a8f4ff', glow: 1.05 }); }
    k.mark([[-0.045, -0.062, -0.118], [0.045, -0.062, -0.118], [0.05, -0.036, -0.126], [-0.05, -0.036, -0.126]], [0, 0, -1], { c: '#fff6e8' }); k.pop();
    for (const s of SIDES) k.limb([[s * 0.15, 0.34, 0, 0.048], [s * 0.24, 0.52, -0.02, 0.045], [s * 0.18, 0.66, -0.03, 0.05]], 4, { c: SKIN, part: 3, ph: PI / 4 });
    // la bombe portée à bout de bras, mèche allumée
    k.rev([[0.11, -0.2], [0.22, -0.07], [0.185, 0.12], [0.06, 0.21]], 9, { y: 0.77, z: -0.02, c: '#2b2f45', part: 3, shade: [0.8, 1.15] }); k.rev([[0.075, 0.175], [0.066, 0.225, 1], [0, 0.225]], 5, { y: 0.77, z: -0.02, c: '#8b97ad', part: 3 });
    k.gem(0.1, 0.05, { x: 0.01, y: 1.05, z: -0.03, up: 0.17, c: '#ff6a10', glow: 1.25, part: 3 }); k.gem(0.062, 0.02, { x: 0.01, y: 1.05, z: -0.085, up: 0.12, c: '#ffe04a', glow: 1.3, part: 3 });
    k.pop();
  },
  chaman(k) {
    const FE = ['#ffb02e', '#2fc79a', '#ff6a2a', '#2fc79a', '#ffb02e'];
    for (const s of SIDES) k.block(0.13, 0.08, 0.2, { x: s * 0.1, y: 0.04, z: -0.15, tz: 0.7, skip: 'd', c: DLEATHER, part: s < 0 ? 1 : 2 });
    k.rev([[0.3, 0.05], [0.2, 0.34], [0.19, 0.56], [0.1, 0.7]], 12, tm(T1));                                      // robe
    k.rev([[0.325, 0.03], [0.285, 0.12]], 12, { c: DLEATHER }); k.rev([[0.292, 0.12], [0.272, 0.17]], 12, { c: BONE });
    k.rev([[0.215, 0.36], [0.205, 0.42]], 10, { c: BRASS }); k.rev([[0.3, 0.5], [0.24, 0.6], [0.1, 0.72]], 10, { c: '#8a6a4a', flat: true });   // ceinture, fourrure
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.33; k.limb([[sin(a) * 0.23, 0.5, -cos(a) * 0.23, 0.028], [sin(a) * 0.27, 0.43, -cos(a) * 0.27, 0]], 3, { c: BONE }); }   // collier de crocs
    k.push(0, 0.78, -0.06, 0.16); // masque de bois peint
    k.rev([[0.12, -0.12], [0.16, 0.05], [0.1, 0.2], [0, 0.24]], 8, { c: DLEATHER, z: 0.06 });
    const M = [[0.09, -0.2, -0.15], [0.155, -0.05, -0.15], [0.17, 0.12, -0.15], [0.12, 0.27, -0.12]];
    k.sheet(M.map(([w, y, z]) => [-1, -0.4, 0.4, 1].map((u) => [u * w, y, z + u * u * 0.11])), [0, 0, -1], { c: '#c98238', back: DWOOD, shade: [0.8, 1.1] });
    for (const s of SIDES) {
      k.mark([[s * 0.028, 0.03, -0.178], [s * 0.115, 0.055, -0.128], [s * 0.115, 0.12, -0.122], [s * 0.035, 0.085, -0.176]], [0, 0, -1], { c: INK }); k.mark([[s * 0.045, 0.045, -0.184], [s * 0.1, 0.066, -0.146], [s * 0.1, 0.1, -0.142], [s * 0.048, 0.075, -0.182]], [0, 0, -1], { c: '#5dff7a', glow: 1.2 });
      k.mark([[s * 0.05, -0.04, -0.168], [s * 0.135, 0.0, -0.09], [s * 0.128, -0.04, -0.092], [s * 0.05, -0.08, -0.166]], [s * 0.5, 0, -1], { c: '#fff4e0' });
    }
    k.gem(0.03, 0.06, { y: -0.01, z: -0.165, c: '#a5632a' }); k.block(0.12, 0.045, 0.03, { y: -0.125, z: -0.15, c: INK, skip: 'b' }); for (const x of [-0.035, 0, 0.035]) k.mark([[x - 0.013, -0.108, -0.168], [x + 0.013, -0.108, -0.168], [x, -0.142, -0.168]], [0, 0, -1], { c: '#fff4e0' });
    horn(k, [[0.11, 0.22, -0.02, 0.05], [0.25, 0.25, 0.0, 0.045], [0.34, 0.37, 0.0, 0.03], [0.32, 0.5, -0.03, 0]], 6);
    FE.forEach((c, i) => { const a = (i - 2) * 0.4; k.block(0.075, 0.27, 0.02, { x: sin(a) * 0.23, y: 0.22 + cos(a) * 0.17, z: 0.0, rz: -a, tx: 0.45, c, skip: 'd' }); }); k.pop();
    arm(k, [0.2, 0.6, -0.02], [0.36, 0.6, -0.2], 0.055, { c: SKIN, team: 0, n: 5 }); arm(k, [-0.2, 0.6, -0.02], [-0.34, 0.68, -0.22], 0.055, { c: SKIN, team: 0, n: 5 });
    k.rev([[0.05, -0.05], [0.055, 0.03], [0, 0.06]], 5, { x: -0.35, y: 0.7, z: -0.25, c: SKIN, part: 3 });
    // bâton noueux à orbe vert
    k.limb([[0.36, 0.02, -0.2, 0.03], [0.38, 0.45, -0.22, 0.032], [0.36, 0.8, -0.23, 0.028], [0.38, 0.98, -0.24, 0.045]], 5, { c: WOOD, part: 3 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.limb([[0.38 + cos(a) * 0.03, 0.96, -0.24 + sin(a) * 0.03, 0.026], [0.38 + cos(a) * 0.12, 1.08, -0.24 + sin(a) * 0.12, 0.02], [0.38 + cos(a) * 0.07, 1.22, -0.24 + sin(a) * 0.07, 0]], 3, { c: DWOOD, part: 3 }); }
    k.ico(0.088, 1, { x: 0.38, y: 1.1, z: -0.24, c: '#3dff6e', glow: 1.15, part: 3 });
  },
  chauvesouris(k) {
    const F = '#5a3b78';
    k.rev([[0, 0.02], [0.12, 0.1], [0.145, 0.24], [0, 0.4]], 8, { c: F, z: 0.02 }); k.rev([[0.03, 0.05], [0.09, 0.13], [0.09, 0.19], [0, 0.24]], 5, { z: -0.045, c: '#a57fc4', flat: true, a0: -1.2, a1: 1.2 });
    for (const s of SIDES) {
      k.limb([[s * 0.075, 0.33, 0.01, 0.06], [s * 0.15, 0.52, 0.0, 0]], 4, { c: F, t: 0.6 }); k.mark([[s * 0.05, 0.36, -0.035], [s * 0.115, 0.35, -0.03], [s * 0.137, 0.47, -0.012]], [0, 0.2, -1], { c: '#ff8fb8' });
      k.mark([[s * 0.018, 0.25, -0.118], [s * 0.078, 0.262, -0.098], [s * 0.08, 0.325, -0.072], [s * 0.02, 0.29, -0.1]], [s * 0.2, 0.3, -1], { c: '#ffe066', glow: 1.15 });
      k.mark([[s * 0.012, 0.215, -0.135], [s * 0.042, 0.215, -0.13], [s * 0.027, 0.155, -0.14]], [0, 0, -1], { c: '#ffffff' });
      // aile : bord d'attaque osseux, bord de fuite festonné
      const top = [[0.09, 0.27, 0.0], [0.3, 0.4, -0.06], [0.44, 0.37, -0.02], [0.6, 0.27, 0.05], [0.72, 0.14, 0.1]], bot = [[0.08, 0.14, 0.05], [0.24, 0.08, 0.1], [0.36, 0.17, 0.08], [0.5, 0.05, 0.13], [0.72, 0.13, 0.1]], m = (p) => [s * p[0], p[1], p[2]];
      k.sheet([top.map(m), bot.map(m)], [0, 0.2, -1], { c: T1, team: 1, back: T3, backTeam: 1, part: 5, shade: [0.75, 1.1] });
      k.limb([m([0.08, 0.27, -0.01]), m([0.3, 0.41, -0.065]), m([0.72, 0.14, 0.095])].map((p, i) => [...p, [0.028, 0.024, 0][i]]), 3, { c: F, part: 5 });
      k.limb([[s * 0.05, 0.08, 0, 0.02], [s * 0.06, 0.0, -0.03, 0.0]], 3, { c: INK });
    }
    k.rev([[0.125, 0.09], [0.15, 0.13]], 8, tm(T1, { z: 0.02 }));                                                 // collier d'équipe
  },
  drake(k) {
    const S = '#3f3560', S2 = '#5a4c86', B = '#ffa53a', W = '#ff7a24';
    k.limb([[0, 0.78, 0.98, 0], [0, 0.62, 0.78, 0.045], [0, 0.5, 0.52, 0.09], [0, 0.52, 0.24, 0.19], [0, 0.56, -0.04, 0.24], [0, 0.66, -0.26, 0.17], [0, 0.86, -0.42, 0.105], [0, 0.98, -0.5, 0.11]], 9, { c: S, ph: PI / 2 });
    k.gem(0.09, 0.02, { y: 0.79, z: 1.0, rx: 0.9, up: 0.16, c: B });                                                // pointe de queue
    k.sheet([[0, 0.31, 0.24], [0, 0.31, -0.05], [0, 0.46, -0.34], [0, 0.73, -0.51]].map(([, y, z], i) => [-1, 0, 1].map((u) => [u * [0.12, 0.15, 0.12, 0.07][i], y + u * u * 0.03, z - (i > 1 ? 0.03 * (1 - u * u) : 0)])), [0, -0.6, -1], { c: B });   // ventre
    k.push(0, 1.02, -0.52, 0.22); // tête
    k.rev([[0.11, -0.08], [0.15, 0.02], [0.1, 0.12], [0, 0.15]], 8, { c: S2 }); k.block(0.17, 0.1, 0.24, { y: 0.0, z: -0.2, c: S2, tx: 0.75, tz: 0.85, oz: 0.02, skip: 'b' }); k.block(0.14, 0.045, 0.2, { y: -0.075, z: -0.17, c: B, skip: 'b' });
    for (const s of SIDES) { k.mark([[s * 0.04, 0.045, -0.155], [s * 0.115, 0.05, -0.1], [s * 0.12, 0.1, -0.06], [s * 0.045, 0.085, -0.11]], [s * 0.6, 0.6, -1], { c: '#ffe94a', glow: 1.2 }); k.limb([[s * 0.055, -0.045, -0.29, 0.018], [s * 0.055, -0.11, -0.29, 0]], 3, { c: '#ffffff' }); k.gem(0.02, 0.012, { x: s * 0.035, y: 0.052, z: -0.28, c: INK }); }
    horn(k, [[0.08, 0.1, 0.02, 0.042], [0.14, 0.19, 0.12, 0.032], [0.13, 0.2, 0.27, 0]], 5); k.pop();
    for (let i = 0; i < 6; i++) { const z = -0.3 + i * 0.16, y = [0.9, 0.86, 0.78, 0.7, 0.62, 0.62][i], q = [0.8, 1, 1, 0.9, 0.7, 0.5][i]; k.limb([[0, y - 0.05, z, 0.055 * q], [0, y + 0.1 * q, z + 0.07, 0]], 4, { c: B, w: 0.5 }); }   // épines dorsales
    for (const s of SIDES) {
      const m = (p) => [s * p[0], p[1], p[2]];
      const top = [[0.14, 0.72, -0.1], [0.5, 1.06, -0.26], [0.74, 0.98, -0.16], [0.98, 0.84, -0.02], [1.2, 0.6, 0.12]], bot = [[0.12, 0.62, 0.22], [0.4, 0.6, 0.42], [0.6, 0.72, 0.28], [0.82, 0.52, 0.42], [1.2, 0.58, 0.13]], mid = top.map((p, i) => p.map((v, a) => (v + bot[i][a]) / 2 + (a === 1 ? 0.05 : 0)));
      k.sheet([top.map(m), mid.map(m), bot.map(m)], [0, 1, -0.4], { c: W, back: '#d9541a', part: 5, shade: [0.8, 1.15] });
      k.limb([[...m([0.12, 0.72, -0.1]), 0.05], [...m([0.5, 1.07, -0.27]), 0.042], [...m([0.9, 0.9, -0.08]), 0.026], [...m([1.24, 0.6, 0.12]), 0]], 4, { c: S2, part: 5 }); k.limb([[...m([0.5, 1.07, -0.27]), 0.02], [...m([0.48, 1.2, -0.36]), 0]], 3, { c: BONE, part: 5 });
      for (const [q, e] of [[top[2], bot[1]], [top[3], bot[3]]]) k.limb([[...m(mad(q, [0, 1, 0], 0.012)), 0.018], [...m(mad(e, [0, 1, 0], 0.012)), 0.006]], 3, { c: S2, part: 5 });
      k.limb([[s * 0.17, 0.5, 0.16, 0.085], [s * 0.2, 0.3, 0.1, 0.05], [s * 0.2, 0.17, 0.2, 0.05]], 5, { c: S, part: s < 0 ? 1 : 2 }); k.block(0.12, 0.05, 0.15, { x: s * 0.2, y: 0.14, z: 0.15, c: B, tz: 0.7, part: s < 0 ? 1 : 2 });
      k.limb([[s * 0.13, 0.52, -0.24, 0.055], [s * 0.18, 0.38, -0.36, 0.035], [s * 0.13, 0.34, -0.46, 0]], 4, { c: S });
    }
    k.sheet([0.2, 0.0, -0.2].map((z, i) => [-1.2, -0.6, 0, 0.6, 1.2].map((a) => { const r = [0.225, 0.262, 0.225][i], y = [0.525, 0.565, 0.625][i]; return [sin(a) * r, y + cos(a) * r, z]; })), [0, 1, 0], tm(T1));   // selle d'armure rouge
    k.limb([[0, 0.76, -0.345, 0.15], [0, 0.82, -0.395, 0.135]], 8, tm(T1));
  },
  gelee(k) { slime(k, 0.55, 0.62, 13, '#46c832', true); },
  geleette(k) { slime(k, 0.29, 0.4, 9, '#8fe02e', false); },
  spectre(k) {
    const C1 = '#ffffff', C2 = '#dcd2d8';
    // drapé sans jambes, ourlet déchiré qui flotte au-dessus du sol ; teinté comme les autres : pâle mais rouge, jamais pris pour l'un des vôtres
    const N = 12, rows = [[0.33, 0.1, 0.12], [0.24, 0.32, 0.04], [0.19, 0.55, 0], [0.13, 0.72, 0]];
    const t = new Tris(), P = (i, j) => { const [r, y, z] = rows[i], a = j / N * TAU, q = i === 0 && j % 2; return [sin(a) * r * (q ? 0.86 : 1.06), y + (q ? 0.13 : -0.04), -cos(a) * r * (q ? 0.86 : 1.06) + z]; }, M = (i, j) => { const a = j / N * TAU; return norm([sin(a), i > 2 ? 0.8 : 0.3, -cos(a)]); };
    for (let i = 0; i < 3; i++) for (let j = 0; j < N; j++) t.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), M(i, j), M(i, j + 1), M(i + 1, j + 1), M(i + 1, j));
    k.add(t.geo(), tm(C2, { shade: [0.72, 1.3] }));
    k.limb([[0, 0.62, 0.0, 0.16], [0, 0.78, -0.03, 0.205], [0, 0.95, 0.03, 0.15], [0, 1.04, 0.16, 0]], 8, tm(C1, { ph: PI / 8 }));
    k.push(0, 0.78, -0.03, 0.12); k.mark([[-0.07, -0.13, -0.2], [0.07, -0.13, -0.2], [0.125, 0.0, -0.205], [0.075, 0.12, -0.19], [-0.075, 0.12, -0.19], [-0.125, 0.0, -0.205]], [0, 0, -1], { c: '#2a1230' });
    for (const s of SIDES) k.mark([[s * 0.022, -0.012, -0.212], [s * 0.09, -0.03, -0.212], [s * 0.1, 0.04, -0.21], [s * 0.03, 0.075, -0.21]], [0, 0, -1], { c: '#ffe9a8', glow: 1.25 }); k.mark([[-0.028, -0.1, -0.21], [0.028, -0.1, -0.21], [0.034, -0.05, -0.212], [0, -0.03, -0.212], [-0.034, -0.05, -0.212]], [0, 0, -1], { c: '#ffe9a8', glow: 1.1 }); k.pop();
    for (const s of SIDES) { // manches tendues et griffes
      k.limb([[s * 0.14, 0.6, -0.02, 0.07], [s * 0.27, 0.6, -0.2, 0.075], [s * 0.29, 0.55, -0.36, 0.1]], 5, tm(C2, { part: 3, shade: [0.8, 1.2] }));
      for (const q of [-1, 0, 1]) k.limb([[s * 0.29 + q * 0.04, 0.58, -0.33, 0.026], [s * 0.29 + q * 0.065, 0.55, -0.52, 0]], 3, { c: '#fff3ea', part: 3 });
    }
  },
  squelette(k) {
    for (const s of SIDES) { const part = s < 0 ? 1 : 2; k.limb([[s * 0.075, 0.36, 0, 0.034], [s * 0.085, 0.2, -0.03, 0.026], [s * 0.085, 0.03, 0.01, 0.034]], 4, { c: BONE, part, ph: PI / 4 }); k.block(0.09, 0.05, 0.17, { x: s * 0.09, y: 0.025, z: -0.04, tz: 0.6, skip: 'db', c: BONE, part }); }
    k.block(0.2, 0.08, 0.12, { y: 0.37, c: BONE, tx: 0.75, skip: 'd' }); k.limb([[0, 0.4, 0.02, 0.032], [0, 0.6, 0.02, 0.028]], 4, { c: '#d8caa4' });
    for (const [y, r] of [[0.445, 0.12], [0.515, 0.15], [0.585, 0.135]]) k.rev([[r * 0.9, -0.024], [r, 0.024]], 6, { y, sz: 0.8, c: BONE });
    k.limb([[-0.2, 0.62, 0, 0.03], [0.2, 0.62, 0, 0.03]], 4, { c: BONE });
    k.push(0, 0.78, -0.02, 0.18); k.rev([[0.1, -0.09], [0.155, 0.01], [0.13, 0.12], [0, 0.185]], 7, { c: BONE, a0: PI / 7, a1: TAU + PI / 7 }); k.block(0.13, 0.07, 0.1, { y: -0.115, z: -0.055, c: BONE, tx: 1.1, skip: 'bu' });
    for (const s of SIDES) k.mark([[s * 0.02, -0.02, -0.14], [s * 0.09, -0.03, -0.142], [s * 0.095, 0.045, -0.142], [s * 0.03, 0.04, -0.144]], [0, 0, -1], { c: DARK }); k.mark([[-0.014, -0.065, -0.132], [0.014, -0.065, -0.132], [0, -0.03, -0.14]], [0, 0, -1], { c: DARK });
    for (const s of SIDES) k.mark([[s * 0.045, 0.0, -0.148], [s * 0.07, 0.0, -0.148], [s * 0.07, 0.024, -0.148], [s * 0.045, 0.024, -0.148]], [0, 0, -1], { c: '#ff5a3c', glow: 1.25 }); k.pop();
    k.rev([[0.115, -0.05], [0.1, 0.05], [0, 0.1]], 5, tm(T1, { x: -0.22, y: 0.605, rz: 0.4 })); // une seule épaulière rouge, de récupération
    k.sheet([[-1, 1].map((u) => [u * 0.09, 0.4, -0.075]), [-1, 1].map((u) => [u * 0.07, 0.2, -0.09])], [0, 0, -1], tm(T1));
    k.limb([[0.22, 0.58, 0, 0.028], [0.31, 0.52, -0.16, 0.026]], 4, { c: BONE, part: 3 }); k.limb([[-0.22, 0.58, 0, 0.028], [-0.24, 0.42, -0.16, 0.026]], 4, { c: BONE, part: 3 });
    blade(k, [0.31, 0.54, -0.17], [0.38, 1.0, -0.35], 0.042, { c: '#b98f6a' }); k.block(0.13, 0.03, 0.05, { x: 0.312, y: 0.55, z: -0.175, rz: -0.15, c: IRON, part: 3, skip: 'd' });
    disc(k, -0.25, 0.42, -0.19, 0.14, 0.05, 6, { c: WOOD, part: 3, flat: true });
  },
  necro(k) {
    const R1 = '#3b2a5c', R2 = '#2a1d44', G = '#3dffa0';
    k.push(0, 0, 0, 0, 0, 0, 0.92); for (const s of SIDES) k.block(0.13, 0.07, 0.2, { x: s * 0.1, y: 0.035, z: -0.2, tz: 0.7, skip: 'd', c: '#1b1230', part: s < 0 ? 1 : 2 });
    k.rev([[0.34, 0.03], [0.22, 0.42], [0.2, 0.66], [0.11, 0.84]], 12, { c: R1 }); k.rev([[0.352, 0.02], [0.32, 0.11]], 12, tm(T1));                  // robe, ourlet rouge
    k.sheet([[0.83, 0.07, -0.13], [0.62, 0.075, -0.225], [0.42, 0.085, -0.245], [0.12, 0.1, -0.335]].map(([y, w, z]) => [-w, w].map((x) => [x, y, z])), [0, 0.2, -1], tm(T1)); // étole
    k.mark([[0, 0.52, -0.247], [0.045, 0.46, -0.252], [0, 0.4, -0.258], [-0.045, 0.46, -0.252]], [0, 0, -1], { c: GOLD });
    k.rev([[0.34, 0.6], [0.3, 0.72], [0.12, 0.88]], 10, { c: R2, flat: true });                                                                // mantelet
    for (const s of SIDES) { k.push(s * 0.3, 0.75, 0, 0, 0, -s * 0.35); k.rev([[0.105, -0.05], [0.115, 0.03], [0, 0.12]], 7, { c: BONE }); for (const q of SIDES) k.mark([[q * 0.02, 0.0, -0.118], [q * 0.06, 0.0, -0.11], [q * 0.06, 0.045, -0.1], [q * 0.02, 0.045, -0.108]], [0, 0, -1], { c: DARK }); k.limb([[0, 0.08, 0, 0.035], [s * 0.05, 0.24, 0, 0]], 4, { c: IRON }); k.pop(); }
    // capuchon haut et crâne aux yeux verts
    k.limb([[0, 0.84, 0.03, 0.15], [0, 0.98, 0.0, 0.215], [0, 1.16, 0.05, 0.16], [0, 1.27, 0.15, 0.07], [0, 1.28, 0.27, 0]], 10, { c: R1, ph: PI / 10 }); k.rev([[0.165, -0.02], [0.205, 0.02]], 10, tm(T1, { y: 0.875, z: 0.01 }));
    k.push(0, 0.98, -0.06, 0.16); k.rev([[0.085, -0.13], [0.15, -0.01], [0.145, 0.09], [0.06, 0.16]], 8, { c: BONE, a0: -1.5, a1: 1.5 });
    for (const s of SIDES) { k.mark([[s * 0.018, -0.035, -0.152], [s * 0.085, -0.03, -0.135], [s * 0.095, 0.05, -0.125], [s * 0.028, 0.035, -0.15]], [0, 0, -1], { c: DARK }); k.mark([[s * 0.036, -0.012, -0.16], [s * 0.074, -0.01, -0.145], [s * 0.076, 0.026, -0.142], [s * 0.04, 0.016, -0.158]], [0, 0, -1], { c: G, glow: 1.25 }); }
    k.mark([[-0.014, -0.065, -0.146], [0.014, -0.065, -0.146], [0, -0.03, -0.156]], [0, 0, -1], { c: DARK }); k.mark([[-0.05, -0.115, -0.115], [0.05, -0.115, -0.115], [0.055, -0.092, -0.126], [-0.055, -0.092, -0.126]], [0, 0, -1], { c: DARK }); k.pop();
    for (const s of SIDES) k.limb([[s * 0.22, 0.72, 0, 0.06], [s * 0.34, 0.62, -0.14, 0.075], [s * 0.38, 0.62, -0.27, 0.095]], 6, { c: R1, part: 3 });
    k.gem(0.05, 0.05, { x: 0.39, y: 0.63, z: -0.3, c: BONE, part: 3 }); k.gem(0.05, 0.05, { x: -0.38, y: 0.63, z: -0.3, c: BONE, part: 3 });
    // grande faux à lame verte
    k.limb([[0.36, 0.03, -0.28, 0.022], [0.41, 0.7, -0.31, 0.026], [0.42, 1.52, -0.33, 0.022]], 5, { c: DWOOD, part: 3 });
    const O = [[0.06, 0.05], [-0.14, 0.13], [-0.36, 0.1], [-0.54, -0.04], [-0.62, -0.2]], I = [[-0.46, -0.07], [-0.3, 0.0], [-0.14, 0.02], [0.05, -0.04]];
    const out = (a) => a.map(([x, y]) => [-x * 0.92, y]), bl = { x: 0.42, y: 1.44, z: -0.335, part: 3, ry: 0.55, rz: 0.14 }; // lame tournée vers l'extérieur
    k.plate(out([...O, ...I]), 0.028, { ...bl, c: '#dcefe8' }); k.plate(out([[0.05, -0.045], [-0.14, 0.015], [-0.3, -0.005], [-0.46, -0.075], [-0.62, -0.205], [-0.45, -0.105], [-0.3, -0.045], [-0.14, -0.025], [0.05, -0.085]]), 0.034, { ...bl, c: G, glow: 1.1 });
    k.block(0.06, 0.12, 0.06, { x: 0.42, y: 1.45, z: -0.335, c: BRASS, part: 3 });
    // flamme d'âme dans la main gauche
    k.gem(0.085, 0.06, { x: -0.38, y: 0.79, z: -0.32, up: 0.2, n: 5, c: G, glow: 1.2, part: 3 }); k.pop();
  },
  cavalier(k) {
    const H = '#6b4a3a', H2 = '#4a3129';
    // cheval : corps, encolure, tête sous chanfrein d'acier
    k.limb([[0, 0.68, 0.6, 0.1], [0, 0.68, 0.42, 0.2], [0, 0.72, -0.32, 0.215]], 7, { c: H }); k.limb([[0, 0.74, -0.3, 0.2], [0, 0.98, -0.5, 0.15], [0, 1.18, -0.6, 0.115]], 6, { c: H, w: 0.8 });
    k.limb([[0, 1.24, -0.52, 0.1], [0, 1.18, -0.68, 0.115], [0, 1.0, -0.92, 0.07]], 6, { c: H, w: 0.85, cap: 'b' });
    k.sheet([[-0.08, 1.3, -0.62], [-0.062, 1.155, -0.83], [-0.045, 1.05, -0.965]].map(([w, y, z]) => [w, 0, -w].map((x) => [x, y + (x ? -0.02 : 0.02), z])), [0, 0.6, -1], { c: STEEL });
    for (const s of SIDES) { k.limb([[s * 0.06, 1.28, -0.55, 0.04], [s * 0.08, 1.42, -0.54, 0]], 3, { c: H, ph: PI / 2 }); k.mark([[s * 0.092, 1.16, -0.76], [s * 0.1, 1.2, -0.7], [s * 0.09, 1.24, -0.7], [s * 0.082, 1.2, -0.77]], [s, 0.3, -0.7], { c: '#ff6a3a', glow: 1.2 }); }
    k.limb([[0, 1.4, -0.5, 0.0], [0, 1.28, -0.4, 0.09], [0, 1.02, -0.3, 0.1], [0, 0.88, -0.14, 0.0]], 4, { c: H2, w: 0.5 }); k.limb([[0, 0.84, 0.58, 0.05], [0, 0.72, 0.8, 0.09], [0, 0.34, 0.84, 0]], 4, { c: H2 });
    for (const s of SIDES) for (const [z, q] of [[-0.28, 1], [0.38, -1]]) k.limb([[s * 0.13, 0.62, z, 0.085], [s * 0.14, 0.3, z - 0.03 * q, 0.052], [s * 0.14, 0.0, z + 0.02, 0.066]], 4, { c: H2, ph: PI / 4, part: s * q < 0 ? 1 : 2 });
    // caparaçon rouge galonné de laiton
    const skirt = (r0, y0, r1, y1, o) => k.rev([[r0, y0], [r1, y1]], 10, { sz: 2, z: 0.05, ...o });
    k.rev([[0.315, 0.42], [0.275, 0.8], [0.2, 0.93], [0, 0.96]], 10, tm(T1, { sz: 2, z: 0.05 })); skirt(0.323, 0.38, 0.316, 0.45, { c: BRASS });
    k.limb([[0, 0.8, -0.38, 0.215], [0, 0.97, -0.5, 0.165]], 7, tm(T1, { w: 0.85 }));
    // cavalier
    k.push(0, 0.62, 0.1); k.rev([[0.19, 0.24], [0.145, 0.4], [0.2, 0.54], [0.1, 0.65]], 7, tm(T1, { sz: 0.9 })); pauldrons(k, 0.22, 0.58, 0.115, 5, { c: STEEL, team: 0 });
    for (const s of SIDES) { k.limb([[s * 0.15, 0.3, -0.05, 0.085], [s * 0.3, 0.2, -0.12, 0.07], [s * 0.31, -0.04, -0.02, 0.055]], 4, { c: STEEL, ph: PI / 4 }); }
    k.push(0, 0.64, 0, 0.05); k.rev([[0.14, -0.03], [0.165, 0.11], [0.12, 0.24], [0, 0.3]], 8, { c: STEEL, a0: PI / 8, a1: TAU + PI / 8 }); k.mark([[-0.1, 0.09, -0.162], [0.1, 0.09, -0.162], [0.094, 0.14, -0.158], [-0.094, 0.14, -0.158]], [0, 0, -1], { c: DARK });
    k.limb([[0, 0.24, -0.12, 0], [0, 0.35, -0.02, 0.07], [0, 0.3, 0.15, 0.075], [0, 0.08, 0.28, 0]], 4, tm(T1, { w: 0.6 })); k.pop();
    arm(k, [0.24, 0.56, 0], [0.36, 0.38, -0.12], 0.06, { c: STEEL, team: 0 }); arm(k, [-0.24, 0.56, 0], [-0.3, 0.4, -0.2], 0.06, { c: STEEL, team: 0 });
    k.limb([[0.37, 0.4, 0.42, 0.03], [0.37, 0.4, -0.1, 0.032], [0.3, 0.42, -1.2, 0.022]], 5, { c: '#fff1dc', part: 3 }); k.limb([[0.375, 0.4, -0.2, 0.1], [0.37, 0.4, -0.34, 0.03]], 6, { c: BRASS, part: 3 }); k.limb([[0.302, 0.42, -1.16, 0.05], [0.288, 0.424, -1.42, 0]], 4, { c: STEEL, part: 3 });
    k.mark([[0.325, 0.44, -0.82], [0.312, 0.44, -1.02], [0.34, 0.68, -0.86]], [1, 0, -0.4], tm(T1, { part: 3 })); k.mark([[0.325, 0.44, -0.82], [0.312, 0.44, -1.02], [0.34, 0.68, -0.86]], [-1, 0, 0.4], tm(T1, { part: 3 }));
    k.sheet([[0.5, 0.14], [0.36, 0.13], [0.16, 0.0]].map(([y, w]) => [-1, 0, 1].map((u) => [-0.31 + u * w, y, -0.29 + u * u * 0.05])), [0, 0, -1], tm(T1, { back: DWOOD, part: 3 })); k.mark([[-0.33, 0.24, -0.297], [-0.29, 0.24, -0.297], [-0.29, 0.49, -0.297], [-0.33, 0.49, -0.297]], [0, 0, -1], { c: '#fff4e0', part: 3 }); k.pop();
  },
  mage(k) {
    const R = '#fff1dc', I = '#52d6ff';
    for (const s of SIDES) k.block(0.12, 0.07, 0.2, { x: s * 0.09, y: 0.035, z: -0.16, tz: 0.7, skip: 'db', c: '#8a5a3a', part: s < 0 ? 1 : 2 });
    k.rev([[0.3, 0.04], [0.19, 0.36], [0.18, 0.55]], 8, { c: R, shade: [0.72, 1.05] }); k.rev([[0.318, 0.03], [0.285, 0.11]], 8, tm(T1));
    k.rev([[0.26, 0.48], [0.1, 0.66]], 8, tm(T1));                                       // mantelet rouge
    k.rev([[0.13, 0.62], [0.13, 0.78]], 6, { c: '#f2c3a0' });
    k.limb([[0, 0.72, -0.12, 0.09], [0, 0.56, -0.2, 0.085], [0, 0.36, -0.24, 0]], 5, { c: '#ffffff', w: 1.15 });          // barbe
    for (const s of SIDES) k.mark([[s * 0.03, 0.735, -0.135], [s * 0.085, 0.725, -0.115], [s * 0.085, 0.765, -0.11], [s * 0.03, 0.755, -0.132]], [0, 0, -1], { c: '#0f6fd0', glow: 1.1 });
    k.push(0, 0.775, 0, 0.14, 0, 0.05); k.rev([[0.28, -0.03], [0.15, 0.03, 1]], 9, tm(T1)); k.limb([[0, 0.03, 0, 0.16], [0, 0.2, 0.02, 0.1], [0.03, 0.34, 0.09, 0.05], [0.1, 0.38, 0.17, 0]], 6, tm(T1)); k.rev([[0.168, 0.02], [0.15, 0.095]], 7, { c: '#ffc94a' }); k.pop();
    for (const s of SIDES) { k.gem(0.055, 0.02, { x: s * 0.25, y: 0.58, z: 0.02, rz: -s * 0.55, up: 0.24, c: I, glow: 1.1 }); }
    arm(k, [0.2, 0.55, 0], [0.33, 0.56, -0.22], 0.06, { c: R, team: 0 }); arm(k, [-0.2, 0.55, 0], [-0.32, 0.6, -0.24], 0.06, { c: R, team: 0 });
    k.limb([[0.34, 0.03, -0.22, 0.022], [0.35, 0.95, -0.25, 0.024]], 4, { c: '#dfe9f7', part: 3 });
    k.gem(0.095, 0.1, { x: 0.35, y: 1.04, z: -0.25, up: 0.18, n: 5, c: I, glow: 1.2, part: 3 }); k.gem(0.07, 0.07, { x: -0.33, y: 0.72, z: -0.27, c: '#a8efff', glow: 1.15, part: 3 });
  },
  golem(k) {
    const S1 = '#a39a8b', S2 = '#857b70', S3 = '#6a615c', L = '#ff7a1e';
    const rune = (pts, z, o) => k.mark(pts.map(([x, y]) => [x, y, z]), [0, 0, -1], { c: L, glow: 1.25, ...o });
    // jambes en blocs
    for (const s of SIDES) { const part = s < 0 ? 1 : 2; k.block(0.46, 0.42, 0.5, { x: s * 0.36, y: 0.66, z: 0, c: S3, tx: 1.05, part }); k.block(0.6, 0.46, 0.72, { x: s * 0.38, y: 0.23, z: -0.06, c: S2, tx: 0.82, tz: 0.78, skip: 'd', part }); rune([[s * 0.33, 0.12], [s * 0.45, 0.16], [s * 0.4, 0.36], [s * 0.34, 0.34]], -0.41, { part, rx: 0 }); }
    k.ico(0.52, 0, { y: 1.2, c: L, glow: 1.15 });                                                                  // coeur de lave entre les blocs
    k.block(0.86, 0.36, 0.62, { y: 0.98, c: S3, tx: 1.12, tz: 1.1 });
    k.push(0, 1.56, 0, 0.12); k.block(0.74, 0.74, 0.86, { x: -0.4, y: 0, c: S1, tx: 0.86, tz: 0.72, rz: 0.03 }); k.block(0.74, 0.7, 0.88, { x: 0.41, y: 0.0, c: S2, tx: 0.84, tz: 0.74, rz: -0.05 });
    // rune de poitrine fissurée
    const f = -0.45; for (const q of [[[-0.1, -0.22], [0.02, -0.3], [0.06, 0.0], [-0.03, 0.04]], [[-0.03, 0.04], [0.06, 0.0], [0.26, 0.2], [0.2, 0.24]], [[-0.03, 0.04], [0.02, 0.02], [-0.24, 0.24], [-0.3, 0.18]], [[-0.1, -0.22], [-0.05, -0.12], [-0.36, -0.06], [-0.36, -0.12]], [[0.05, -0.1], [0.05, -0.18], [0.36, -0.2], [0.34, -0.13]]]) k.mark(q.map(([x, y]) => [x, y, f + y * 0.16 + 0.0]), [0, 0.2, -1], { c: L, glow: 1.3 }); k.pop();
    k.block(1.1, 0.34, 0.56, { y: 1.95, z: 0.12, c: S1, tx: 0.7, tz: 0.7 });
    // tête basse : mâchoire de pierre, yeux de braise
    k.push(0, 2.14, -0.36, 0.22); k.block(0.52, 0.36, 0.46, { y: 0.1, c: S1, tx: 0.84, tz: 0.82 }); k.block(0.56, 0.12, 0.2, { y: 0.17, z: -0.17, c: S2, tz: 0.8 }); k.block(0.42, 0.16, 0.44, { y: -0.13, z: -0.03, c: S3, tx: 1.1 });
    for (const s of SIDES) k.mark([[s * 0.05, 0.02, -0.242], [s * 0.19, 0.04, -0.242], [s * 0.19, 0.11, -0.238], [s * 0.05, 0.08, -0.238]], [0, 0, -1], { c: '#ffd23a', glow: 1.35 }); k.mark([[-0.16, -0.09, -0.256], [0.16, -0.09, -0.256], [0.13, -0.045, -0.254], [-0.13, -0.045, -0.254]], [0, 0, -1], { c: L, glow: 1.25 });
    k.block(0.2, 0.2, 0.2, { x: 0.1, y: 0.34, z: 0.05, c: '#6f8f4a', rz: 0.4, ry: 0.4, tx: 0.6, tz: 0.6 }); k.pop();
    // épaules, bras et poings démesurés
    for (const s of SIDES) {
      k.block(0.66, 0.52, 0.74, { x: s * 0.86, y: 1.9, z: 0.02, rz: -s * 0.2, c: s < 0 ? S2 : S1, tx: 0.74, tz: 0.74, part: 3 }); k.block(0.62, 0.09, 0.7, { x: s * 0.91, y: 2.15, z: 0.02, rz: -s * 0.2, c: '#6f8f4a', tx: 0.7, tz: 0.7, part: 3, skip: 'd' });   // mousse
      k.ico(0.24, 0, { x: s * 0.95, y: 1.5, z: -0.04, c: L, glow: 1.15, part: 3 }); k.block(0.36, 0.42, 0.42, { x: s * 0.97, y: 1.32, z: -0.08, c: S3, part: 3, rx: 0.25 });
      k.block(0.56, 0.6, 0.64, { x: s * 0.97, y: 0.86, z: -0.24, rx: 0.3, c: s < 0 ? S1 : S2, tx: 0.78, tz: 0.8, part: 3 }); for (const q of [-0.17, 0, 0.17]) k.block(0.15, 0.24, 0.2, { x: s * 0.97 + q, y: 0.62, z: -0.5, rx: 0.3, c: S3, part: 3, skip: 'b' });
      k.push(s * 0.97, 0.9, -0.27, 0.42); k.mark([[-0.05, -0.12, -0.335], [0.04, -0.16, -0.335], [0.05, 0.12, -0.3], [-0.02, 0.16, -0.29]], [0, 0, -1], { c: L, glow: 1.3, part: 3 }); k.mark([[0.03, 0.02, -0.318], [0.04, -0.05, -0.325], [0.17, 0.06, -0.31], [0.15, 0.1, -0.305]], [0, 0, -1], { c: L, glow: 1.3, part: 3 }); k.pop();
      for (const [z, h] of [[0.18, 0.3], [-0.08, 0.2]]) k.limb([[s * 0.95, 2.1, z, 0.11], [s * 1.08, 2.1 + h, z + 0.05, 0]], 4, { c: S3, flat: true, part: 3 });
    }
  },
  tour(k) {
    const P = '#cfc3ab', P2 = '#a89c86';
    k.rev([[0.8, 0.0], [0.72, 0.16, 1], [0.66, 0.16, 1], [0.56, 1.5]], 8, { c: P, flat: true, shade: [0.75, 1] });                                 // fût de pierre
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.39, y = 0.32 + i * 0.125, r = lerp(0.655, 0.57, (y - 0.16) / 1.34), q = Math.round((a / TAU) * 8) / 8 * TAU + TAU / 16; k.block(0.2, 0.1, 0.06, { x: sin(q) * r * 0.925, y, z: -cos(q) * r * 0.925, ry: -q, c: i % 2 ? P2 : '#e4dac5', skip: 'bd' }); }
    k.push(0, 0, 0, 0, -TAU / 16); k.block(0.32, 0.56, 0.08, { y: 0.4, z: -0.61, c: P2, tx: 0.8, skip: 'db' }); k.block(0.24, 0.5, 0.05, { y: 0.38, z: -0.645, c: DWOOD, tx: 0.8, skip: 'db' }); k.pop();
    // hourd de bois en encorbellement
    k.rev([[0.55, 1.42], [0.76, 1.66]], 8, { c: DWOOD, flat: true }); k.rev([[0.76, 1.66], [0.78, 2.0, 1], [0.66, 2.0, 1], [0.66, 1.86]], 8, { c: WOOD, flat: true }); k.rev([[0.785, 1.79], [0.79, 1.87]], 8, { c: IRON, flat: true });
    k.rev([[0.66, 1.86, 1], [0, 1.88]], 8, { c: DWOOD, flat: true });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; k.block(0.3, 0.2, 0.13, { x: sin(a) * 0.665, y: 2.1, z: -cos(a) * 0.665, ry: -a, c: P, skip: 'd' }); }                                                       // créneaux
    // bannières d'équipe à l'avant, mât central et drapeau
    for (const s of SIDES) { const a = s * TAU / 16; k.push(0, 0, 0, 0, -a); k.sheet([[-0.15, 0.15].map((x) => [x, 1.84, -0.74]), [-0.15, 0.15].map((x) => [x, 1.3, -0.72])], [0, 0, -1], tm(T1)); k.mark([[-0.15, 1.3, -0.72], [0.15, 1.3, -0.72], [0, 1.14, -0.7]], [0, 0, -1], tm(T1)); k.mark([[0, 1.44, -0.735], [0.07, 1.56, -0.738], [0, 1.68, -0.742], [-0.07, 1.56, -0.738]], [0, 0, -1], { c: GOLD }); k.pop(); }
    k.limb([[0, 1.86, 0.1, 0.035], [0, 2.86, 0.1, 0.025]], 5, { c: WOOD }); k.gem(0.05, 0.05, { y: 2.88, z: 0.1, c: GOLD });
    k.sheet([[0, 0.24, 0.48].map((x, i) => [x + 0.02, 2.8, 0.1 + (i === 1 ? 0.05 : 0)]), [0, 0.24, 0.42].map((x, i) => [x + 0.02, 2.52 + i * 0.03, 0.1 + (i === 1 ? 0.05 : 0)])], [0, 0, -1], tm(T1, { back: T2, backTeam: 1, part: 5 }));
    // trois guetteurs
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [0, 0.42]]) { k.push(x, 1.88, z, 0, -Math.atan2(x, -z) * 0.7); k.rev([[0.15, 0], [0.17, 0.2], [0.07, 0.3]], 6, tm(T2)); k.push(0, 0.28, 0, 0.1); k.rev([[0.12, -0.02], [0.14, 0.09], [0, 0.32, 1]], 6, tm(T1)); k.mark([[-0.07, 0.0, -0.13], [0.07, 0.0, -0.13], [0.075, 0.09, -0.132], [-0.075, 0.09, -0.132]], [0, 0, -1], { c: DARK }); for (const s of SIDES) k.mark([[s * 0.015, 0.04, -0.138], [s * 0.055, 0.05, -0.138], [s * 0.052, 0.075, -0.138], [s * 0.015, 0.06, -0.138]], [0, 0, -1], { c: EYE, glow: 1.15 }); k.pop();
      if (z < 0) k.limb([[-0.22, 0.2, -0.16, 0], [-0.13, 0.2, -0.27, 0.022], [0.13, 0.2, -0.27, 0.022], [0.22, 0.2, -0.16, 0]], 4, { c: '#d99a4e', part: 3, ref: [0, 1, 0] }); k.pop(); }
  },
  baliste(k) {
    const W1 = '#b57a3e', W2 = '#8f5c2c';
    // châssis, roues cerclées
    for (const s of SIDES) {
      k.block(0.14, 0.16, 1.5, { x: s * 0.42, y: 0.42, c: W1 }); k.limb([[s * 0.42, 0.46, 0.42, 0.06], [s * 0.4, 1.02, -0.02, 0.055]], 4, { c: W2, ph: PI / 4 }); k.limb([[s * 0.42, 0.46, -0.46, 0.06], [s * 0.4, 1.02, -0.06, 0.055]], 4, { c: W2, ph: PI / 4 });
      for (const z of [-0.5, 0.5]) { k.push(s * 0.58, 0.3, z, 0, 0, -s * PI / 2); k.rev([[0.3, -0.06, 1], [0.3, 0.06, 1], [0.23, 0.07, 1]], 10, { c: IRON }); k.rev([[0.235, 0.055, 1], [0.07, 0.065, 1], [0.06, 0.12, 1], [0, 0.13]], 8, { c: W2 }); k.pop(); }
    }
    for (const z of [-0.66, 0, 0.66]) k.block(0.72, 0.12, 0.13, { y: 0.42, z, c: W2, skip: 'lr' }); k.limb([[-0.46, 0.98, -0.04, 0.07], [0.46, 0.98, -0.04, 0.07]], 6, { c: IRON, cap: 'ab' });
    // bouclier d'équipe à l'avant
    k.sheet([[0.9, -0.6], [0.24, -0.86]].map(([y, z]) => [-0.38, 0, 0.38].map((x) => [x, y, z - (x ? 0 : 0.07)])), [0, 0.2, -1], { c: BRASS, back: W2 }); k.sheet([[0.85, -0.632], [0.29, -0.853]].map(([y, z]) => [-0.32, 0, 0.32].map((x) => [x, y, z - (x ? 0.01 : 0.068)])), [0, 0.2, -1], tm(T1));
    k.push(0, 0.6, -0.835, 0.37); for (const s of SIDES) k.mark([[s * 0.015, -0.17, -0.004], [s * 0.2, 0.0, 0.04], [s * 0.2, 0.14, 0.04], [s * 0.015, -0.03, -0.004]], [0, 0, -1], { c: '#fff4e0' }); k.pop();
    // bras de tir armé vers l'arrière, cuillère et rocher
    k.push(0, 0.98, -0.04); k.limb([[0, -0.3, -0.36, 0.075], [0, 0, 0, 0.075], [0, 0.42, 0.5, 0.055]], 5, { c: W1, part: 3 }); k.block(0.4, 0.34, 0.3, { y: -0.36, z: -0.4, c: IRON, tx: 0.85, part: 3 }); k.limb([[0, 0.1, 0.12, 0.09], [0, 0.17, 0.2, 0.085]], 6, { c: CLOTH, part: 3 });
    k.push(0, 0.46, 0.58, 0.55); k.rev([[0.08, -0.12], [0.24, 0.04], [0.25, 0.09, 1], [0.21, 0.09, 1], [0.05, -0.05]], 8, { c: W2, part: 3 }); k.ico(0.23, 0, { y: 0.13, c: '#8d8a88', part: 3, rx: 0.4, ry: 0.5 }); k.pop(); k.pop();
    k.limb([[0.3, 0.5, 0.7, 0.03], [0.3, 1.28, 0.74, 0.022]], 4, { c: WOOD }); k.sheet([[0, 0.17, 0.34].map((x, i) => [0.31 + x, 1.27, 0.74 + (i === 1 ? 0.04 : 0)]), [0, 0.17, 0.3].map((x, i) => [0.31 + x, 1.02 + i * 0.02, 0.73 + (i === 1 ? 0.04 : 0)])], [0, 0, -1], tm(T1, { back: T2, backTeam: 1, part: 5 }));
  },
  gobelin(k) {
    const S = '#76c13c', S2 = '#5a9c2c', SK = '#c9924e', SK2 = '#a87236';
    legs(k, { hip: 0.26, gap: 0.095, r: 0.055, n: 6, boot: [0.14, 0.09, 0.25], leg: { c: S, team: 0 }, bootO: { c: DLEATHER } });
    k.rev([[0.16, 0.18], [0.17, 0.27], [0.13, 0.42], [0.07, 0.5]], 9, { c: LEATHER, z: -0.03 }); k.rev([[0.178, 0.25], [0.17, 0.3]], 9, { c: BRASS, z: -0.03 }); k.rev([[0.2, 0.15], [0.165, 0.25]], 9, tm(T1, { z: -0.03 }));
    k.push(0, 0.54, -0.13, 0.12); // tête : grandes oreilles, long nez, sourire
    k.rev([[0.08, -0.11], [0.165, 0.0], [0.15, 0.1], [0, 0.17]], 10, { c: S, sx: 1.12 }); k.limb([[0, 0.02, -0.14, 0.04], [0, 0.0, -0.25, 0.036], [0, -0.03, -0.32, 0]], 5, { c: S2 });
    for (const s of SIDES) {
      k.sheet([[[s * 0.15, 0.07, 0.02], [s * 0.27, 0.12, 0.03], [s * 0.44, 0.17, 0.07]], [[s * 0.16, -0.05, 0.0], [s * 0.27, -0.01, 0.02], [s * 0.44, 0.17, 0.07]]], [0, 0, -1], { c: '#a9dc6c', back: S2 });
      k.mark([[s * 0.03, 0.02, -0.158], [s * 0.115, 0.03, -0.128], [s * 0.125, 0.095, -0.108], [s * 0.035, 0.085, -0.142]], [0, 0, -1], { c: '#fff27a', glow: 1.1 }); k.mark([[s * 0.045, 0.03, -0.165], [s * 0.075, 0.035, -0.152], [s * 0.075, 0.07, -0.143], [s * 0.045, 0.066, -0.156]], [0, 0, -1], { c: INK });
      k.mark([[s * 0.02, 0.092, -0.15], [s * 0.13, 0.115, -0.11], [s * 0.13, 0.14, -0.1], [s * 0.02, 0.112, -0.143]], [0, 0, -1], { c: S2 });
      k.gem(0.022, 0.025, { x: s * 0.19, y: -0.06, z: 0.0, c: GOLD });
    }
    k.mark([[-0.07, -0.085, -0.112], [0.07, -0.085, -0.112], [0.115, -0.03, -0.135], [-0.115, -0.03, -0.135]], [0, 0, -1], { c: DARK }); for (const x of [-0.055, 0, 0.055]) k.mark([[x - 0.02, -0.035, -0.142], [x + 0.02, -0.035, -0.142], [x, -0.075, -0.128]], [0, 0, -1], { c: '#ffffff' });
    k.limb([[0, 0.07, 0.0, 0.163], [0, 0.17, 0.02, 0.1], [0.03, 0.21, 0.14, 0.05], [0.05, 0.14, 0.23, 0]], 8, tm(T1, { w: 1.08 })); k.pop();
    // énorme sac d'or
    k.rev([[0.12, 0.17], [0.29, 0.3], [0.31, 0.48], [0.2, 0.68], [0.09, 0.755], [0.15, 0.83]], 11, { c: SK, z: 0.27, shade: [0.72, 1.08] }); k.rev([[0.108, 0.725], [0.108, 0.785]], 8, { c: '#e0483a', z: 0.27 });
    k.block(0.16, 0.15, 0.03, { x: -0.13, y: 0.4, z: 0.555, ry: -0.42, rx: 0.02, rz: 0.12, c: SK2, skip: 'f' });
    k.push(0.09, 0.52, 0.55, -0.24, 0.3); k.rev([[0.1, 0], [0.085, 0.02, 1], [0, 0.02]], 9, { rx: PI / 2, c: GOLD, glow: 1.0 }); k.pop();
    k.gem(0.13, 0.03, { y: 0.83, z: 0.27, up: 0.06, n: 7, c: GOLD });
    for (const [x, y, z, a, b] of [[-0.07, 0.88, 0.22, 0.6, 0.3], [0.08, 0.88, 0.3, -0.5, -0.4], [0.02, 0.91, 0.24, 0.1, 0.9], [0.0, 0.88, 0.36, -1.1, 0.2]]) k.rev([[0, -0.012, 1], [0.065, -0.012, 1], [0.065, 0.012, 1], [0, 0.012, 1]], 6, { x, y, z, rx: a, rz: b, c: '#ffd75e', glow: 1.08 });
    k.limb([[0.15, 0.42, -0.04, 0.042], [0.25, 0.5, 0.02, 0.038], [0.16, 0.68, 0.14, 0.042]], 5, { c: S, part: 3 }); k.limb([[-0.15, 0.42, -0.04, 0.042], [-0.27, 0.36, -0.12, 0.038], [-0.27, 0.45, -0.27, 0.045]], 5, { c: S, part: 3, cap: 'b' });
    k.rev([[0, -0.014, 1], [0.075, -0.014, 1], [0.075, 0.014, 1], [0, 0.014, 1]], 9, { x: -0.27, y: 0.52, z: -0.29, rx: -PI / 2, c: '#ffd75e', glow: 1.1, part: 3 });
  },
};

// ================================================================ HÉROS
// Bâtis sur le gabarit du soldat puis agrandis ×1,35. Vus surtout de dos : la cape, la coiffe et l'arme font la silhouette.
const HERO_S = 1.35;
// Cape bombée (part 5). w0/w1 : demi-largeurs haut/bas, z : recul haut/bas, jag : bas déchiré, trim : galon.
function cape(k, o) {
  const { w0, w1, y0, y1, z0, z1, c, back, trim, team = 0, jag = 0, rows = 5, cols = 7, th = 0.055 } = o;
  const at = (v, u, off = 0) => { const w = lerp(w0, w1, v ** 0.8), f = 0.026 * v * cos(u * PI * 3.0); return [u * w, lerp(y0, y1, v) - (jag && v > 0.99 ? jag * Math.abs(sin(u * 9 + 1)) : 0) * -1, lerp(z0, z1, v ** 1.25) - u * u * lerp(0.12, 0.16, v) + f + off]; };
  const grid = (va, vb, n, off) => Array.from({ length: n }, (_, i) => Array.from({ length: cols }, (_, j) => at(lerp(va, vb, i / (n - 1)), -1 + 2 * j / (cols - 1), off)));
  const cut = trim ? 1 - th / (y0 - y1) * 1.6 : 1;
  k.sheet(grid(0, cut, rows, 0), [0, 0.2, 1], { c, team, back, part: 5, shade: [0.72, 1.05] });
  if (trim) k.sheet(grid(cut, 1, 2, 0), [0, 0.2, 1], { c: trim, back: back && trim, part: 5 });
  return at;
}
// Corps commun : jambes articulées, tassette, cuirasse, ceinture, visage expressif.
function heroBody(k, o = {}) {
  k.rev([[0.35, 0], [0.305, 0.045]], 16, { c: BRASS, part: 4, shade: [0.9, 1.1] }); k.rev([[0.308, 0.024], [0.27, 0.036]], 16, tm(T1, { part: 4 }));
  for (const s of SIDES) {
    const part = s < 0 ? 1 : 2, x = s * 0.092;
    k.limb([[x, 0.37, 0, 0.076], [x, 0.2, -0.008, 0.062], [x, 0.07, 0.012, 0.058]], 5, { c: T2, team: 1, ...o.leg, part }); k.rev([[0.078, 0.075], [0.072, 0.17]], 5, { x, z: 0.004, c: o.boot || INK, part }); k.gem(0.046, 0.04, { x, y: 0.21, z: -0.052, c: o.metal || BRASS, part });
    k.block(0.135, 0.09, 0.22, { x: s * 0.098, y: 0.045, z: -0.03, tx: 0.8, tz: 0.72, oz: 0.02, skip: 'd', c: o.boot || INK, part });
  }
  if (!o.noTorso) {
    k.rev([[0.2, 0.275], [0.155, 0.41]], 10, tm(T2, { sz: 0.88, ...o.skirt })); k.rev([[0.166, 0.375], [0.164, 0.415]], 10, { c: o.metal || BRASS, sz: 0.9 });
    k.rev([[0.155, 0.4], [0.205, 0.53], [0.185, 0.6], [0.09, 0.655]], 10, tm(T1, { sz: 0.9, ...o.chest }));
  }
  if (o.noFace) return;
  k.rev([[0.09, 0.62], [0.138, 0.71], [0.11, 0.87]], 9, { c: o.skin || SKIN, z: -0.012 });
  if (o.veil) return;
  for (const s of SIDES) {
    k.mark([[s * 0.03, 0.752, -0.153], [s * 0.078, 0.752, -0.137], [s * 0.08, 0.795, -0.134], [s * 0.032, 0.795, -0.151]], [0, 0, -1], { c: '#ffffff', glow: 1.05 }); k.mark([[s * 0.036, 0.754, -0.158], [s * 0.062, 0.754, -0.15], [s * 0.063, 0.793, -0.148], [s * 0.037, 0.793, -0.156]], [0, 0, -1], { c: o.eye || '#1b2a55' });
    k.mark([[s * 0.022, 0.8, -0.156], [s * 0.088, 0.808, -0.136], [s * 0.088, 0.828, -0.132], [s * 0.022, 0.818, -0.154]], [0, 0, -1], { c: o.brow || HAIR });
  }
  k.gem(0.018, 0.022, { y: 0.745, z: -0.158, c: o.nose || '#e39c70' });
}
const heroPauldrons = (k, x, y, r, o = {}) => { for (const s of SIDES) { k.push(s * x, y, 0, 0, 0, -s * 0.42); k.rev([[r, -r * 0.45], [r * 0.88, r * 0.35], [0, r * 0.88]], 8, tm(T1, o)); k.rev([[r * 1.08, -r * 0.5], [r * 1.05, -r * 0.18]], 8, { c: o.rim || BRASS }); k.pop(); } };
const heroArm = (k, a, m, b, o = {}) => { // manche, gantelet, poing
  k.limb([[...a, 0.058], [...m, 0.05]], 5, tm(T2, { part: 3, ...o })); k.limb([[...m.map((v, i) => lerp(v, a[i], 0.12)), 0.06], [...b, 0.056]], 5, { c: o.glove || LEATHER, part: 3 }); k.gem(0.06, 0.055, { x: b[0], y: b[1], z: b[2], c: o.hand || o.glove || LEATHER, part: 3 });
};
function star(R, r, n = 5) { return Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU, q = i % 2 ? r : R; return [sin(a) * q, cos(a) * q]; }); }

const LEGENDS = {
  // Le meneur : casque doré à grand panache blanc, cape bleu roi à étoile d'or, sabre pointé vers l'ennemi.
  azur(k) {
    heroBody(k, { boot: '#23305c' });
    heroPauldrons(k, 0.225, 0.585, 0.125); k.rev([[0.125, 0.62], [0.15, 0.675]], 9, { c: BRASS });
    k.plate(star(0.06, 0.026), 0.02, { y: 0.53, z: -0.19, rx: 0.12, c: GOLD });
    k.push(0, 0.835, 0.005, 0.14); k.rev([[0.2, -0.035], [0.172, 0.0, 1], [0.16, 0.09], [0, 0.2]], 11, { c: '#ffc83d' }); k.rev([[0.18, 0.0], [0.177, 0.045]], 11, tm(T1)); k.block(0.05, 0.1, 0.04, { y: 0.0, z: -0.178, c: BRASS, tx: 0.5, skip: 'b' });
    k.limb([[0, 0.08, -0.2, 0.0], [0, 0.24, -0.14, 0.07], [0, 0.31, 0.02, 0.1], [0, 0.24, 0.2, 0.1], [0, 0.04, 0.32, 0.08], [0, -0.16, 0.34, 0]], 6, { c: '#ffffff', w: 0.55, shade: [0.8, 1.08] }); k.pop();
    cape(k, { w0: 0.17, w1: 0.31, y0: 0.64, y1: 0.09, z0: 0.15, z1: 0.36, c: '#12349c', back: '#c8202e', trim: BRASS });
    k.push(0, 0.38, 0.296, -0.22); k.star(0.125, 0.055, 5, 0.012, 1, { c: GOLD, glow: 1.05, part: 5 }); k.pop();
    heroArm(k, [0.235, 0.58, 0], [0.33, 0.54, -0.14], [0.31, 0.62, -0.3], { glove: '#fff4e0' }); heroArm(k, [-0.235, 0.58, 0], [-0.32, 0.46, -0.06], [-0.23, 0.44, -0.22], { glove: '#fff4e0' });
    k.limb([[0.31, 0.63, -0.33, 0.034], [0.32, 0.76, -0.62, 0.036], [0.3, 0.96, -0.9, 0]], 4, { c: '#eef4ff', part: 3, w: 0.4, shade: [0.9, 1.1] }); k.rev([[0.075, 0], [0.05, 0.03]], 7, { x: 0.31, y: 0.63, z: -0.32, rx: -PI / 2 + 0.3, c: BRASS, part: 3 });
    k.limb([[-0.23, 0.46, -0.2, 0.026], [-0.22, 0.49, -0.42, 0.024]], 5, { c: IRON, part: 3, cap: 'b' }); k.block(0.045, 0.11, 0.06, { x: -0.23, y: 0.42, z: -0.2, c: WOOD, part: 3 });
  },
  // L'artificière : haut-de-forme à lunettes, chignons roux, tonnelet de poudre et fusées dans le dos, canon à main.
  boum(k) {
    const O = '#ff8a3c', D = '#4a2a35';
    heroBody(k, { boot: '#5a3327', skirt: { c: O, team: 0 }, brow: '#b8431c', eye: '#2f6b3a' });
    k.rev([[0.235, 0.24], [0.205, 0.31]], 9, { c: '#fff0dc', flat: true, sz: 0.9 }); heroPauldrons(k, 0.22, 0.58, 0.105);
    for (const s of SIDES) k.rev([[0.0, -0.1], [0.1, 0.0], [0, 0.1]], 7, { x: s * 0.165, y: 0.76, z: 0.05, c: '#e8491d' }); k.rev([[0.12, -0.12], [0.15, -0.02], [0.1, 0.1]], 8, { y: 0.77, z: 0.05, c: '#e8491d' });
    k.mark([[-0.032, 0.7, -0.142], [0.032, 0.7, -0.142], [0.024, 0.718, -0.147], [-0.024, 0.718, -0.147]], [0, 0, -1], { c: '#c2283a' });
    k.push(0.012, 0.865, 0.01, 0.1, 0, -0.12); k.rev([[0.24, 0.0], [0.23, 0.02, 1], [0.13, 0.02, 1], [0.16, 0.27, 1], [0, 0.275]], 11, { c: D, shade: [0.95, 1.25] }); k.rev([[0.137, 0.02], [0.146, 0.09]], 11, { c: O });
    for (const s of SIDES) { k.push(s * 0.06, 0.075, -0.142); k.rev([[0.056, 0], [0.044, 0.035, 1], [0, 0.03]], 6, { rx: -PI / 2, c: BRASS }); k.mark([0, 1, 2, 3, 4, 5].map((i) => [cos(i / 6 * TAU) * 0.034, sin(i / 6 * TAU) * 0.034, -0.038]), [0, 0, -1], { c: '#8ff0ff', glow: 1.05 }); k.pop(); }
    k.pop();
    // mantelet court, tonnelet et fusées
    cape(k, { w0: 0.18, w1: 0.26, y0: 0.63, y1: 0.33, z0: 0.14, z1: 0.22, c: D, trim: O, rows: 3, cols: 6, th: 0.03 });
    k.push(0, 0.5, 0.31, 0, 0, PI / 2); k.rev([[0, -0.165, 1], [0.09, -0.165, 1], [0.12, 0], [0.09, 0.165, 1], [0, 0.165, 1]], 8, { c: WOOD }); for (const y of [-0.1, 0.075]) k.rev([[0.113, y], [0.113, y + 0.03]], 8, { c: IRON, sx: 1.03, sz: 1.03 }); k.pop();
    for (const [x, c] of [[-0.11, '#e3212f'], [0.0, '#ffd24a'], [0.11, '#e3212f']]) { k.limb([[x, 0.6, 0.3, 0.034], [x * 1.25, 0.82, 0.32, 0.034]], 4, { c }); k.limb([[x * 1.25, 0.815, 0.32, 0.05], [x * 1.35, 0.93, 0.33, 0]], 4, { c: '#fff4e0' }); }
    for (const a of [-1.0, 1.25]) k.rev([[0, -0.05], [0.052, 0], [0, 0.055]], 5, { x: sin(a) * 0.2, y: 0.36, z: -cos(a) * 0.18, c: '#2b2f45' });   // grenades à la ceinture
    // canon à main de laiton
    heroArm(k, [0.23, 0.57, 0], [0.32, 0.46, -0.05], [0.28, 0.45, -0.18], { glove: DLEATHER }); heroArm(k, [-0.23, 0.57, 0], [-0.18, 0.44, -0.2], [0.12, 0.45, -0.36], { glove: DLEATHER });
    k.limb([[0.27, 0.5, 0.06, 0.07], [0.26, 0.5, -0.08, 0.1], [0.24, 0.52, -0.4, 0.085], [0.23, 0.53, -0.58, 0.13]], 7, { c: BRASS, part: 3, cap: 'a' }); k.limb([[0.23, 0.53, -0.575, 0.12], [0.235, 0.52, -0.42, 0]], 7, { c: INK, part: 3 });
  },
  // La gardienne : couronne et épaules de glace, tresse blonde, col de fourrure, lance et écu de givre.
  eira(k) {
    const I = '#5fdcff', F = '#f4fbff', HB = '#fff0b8';
    heroBody(k, { boot: '#e8f3fb', metal: '#cfe3f5', brow: '#d9c27a', eye: '#1479c9', skin: '#f8cdb0' });
    k.rev([[0.27, 0.565], [0.265, 0.65], [0.15, 0.7]], 10, { c: F, flat: true, shade: [0.85, 1.08] });                              // fourrure
    k.rev([[0.13, 0.7], [0.168, 0.85]], 8, { c: HB, z: 0.02, a0: 0.75, a1: TAU - 0.75 }); k.rev([[0.165, 0.85], [0.125, 0.92], [0, 0.957]], 9, { c: HB, z: 0.012 });
    k.limb([[0, 0.8, 0.17, 0.07], [0, 0.64, 0.28, 0.078], [0, 0.45, 0.335, 0.062], [0, 0.3, 0.355, 0]], 6, { c: HB }); k.rev([[0.076, -0.022], [0.076, 0.022]], 6, { y: 0.47, z: 0.33, c: I });
    k.rev([[0.178, 0.835], [0.172, 0.885]], 10, { c: '#dcecfb', z: 0.012 }); for (let i = -3; i <= 3; i++) { const a = i * 0.42; k.gem(0.034, 0.02, { x: sin(a) * 0.165, y: 0.89, z: 0.008 - cos(a) * 0.165, rx: cos(a) * -0.2, rz: -sin(a) * 0.3, up: 0.2 - Math.abs(i) * 0.035, c: I, glow: 1.15 }); }
    for (const s of SIDES) { k.gem(0.06, 0.03, { x: s * 0.27, y: 0.63, rz: -s * 0.75, up: 0.22, n: 5, c: I, glow: 1.1 }); k.gem(0.045, 0.02, { x: s * 0.27, y: 0.62, z: 0.1, rz: -s * 1.0, rx: 0.4, up: 0.16, c: '#a9efff', glow: 1.1 }); }
    cape(k, { w0: 0.2, w1: 0.33, y0: 0.62, y1: 0.07, z0: 0.16, z1: 0.35, c: '#8fdcf5', back: '#3f8fc4', trim: F, th: 0.07 });
    heroArm(k, [0.235, 0.57, 0], [0.34, 0.5, -0.1], [0.33, 0.52, -0.26], { glove: '#e8f3fb' }); heroArm(k, [-0.235, 0.57, 0], [-0.33, 0.48, -0.08], [-0.26, 0.45, -0.24], { glove: '#e8f3fb' });
    k.limb([[0.33, 0.1, -0.2, 0.02], [0.33, 1.02, -0.32, 0.02]], 5, { c: '#dfeaf5', part: 3 }); k.gem(0.075, 0.09, { x: 0.33, y: 1.05, z: -0.325, rx: -0.13, up: 0.3, c: I, glow: 1.2, part: 3 }); for (const s of SIDES) k.gem(0.03, 0.02, { x: 0.33 + s * 0.05, y: 1.02, z: -0.32, rz: -s * 1.0, up: 0.13, c: '#c9f5ff', glow: 1.1, part: 3 });
    k.push(-0.27, 0.44, -0.3, 0, 0.12); k.rev([[0.18, 0.02], [0, 0.065]], 10, { rx: -PI / 2, c: '#c3ecfb', part: 3, flat: true }); k.rev([[0, -0.03, 1], [0.225, -0.025, 1], [0.21, 0.026, 1], [0.175, 0.024]], 10, { rx: -PI / 2, c: '#eef6fd', part: 3 }); k.star(0.155, 0.05, 6, -0.07, -1, { c: '#35c6f4', glow: 1.1, part: 3 }); k.pop();
  },
  // Le rempart : armure massive, heaume crénelé comme un donjon, pavois géant et marteau de guerre.
  titus(k) {
    const G = '#9fb0c4', G2 = '#74859c', ST = '#d8cdb8';
    heroBody(k, { noTorso: true, noFace: true, boot: '#3d485c', metal: '#c8d4e2', leg: { c: G2, team: 0 } });
    k.rev([[0.255, 0.24], [0.2, 0.42]], 9, tm(T1)); k.rev([[0.212, 0.38], [0.21, 0.44]], 9, { c: BRASS }); k.rev([[0.2, 0.42], [0.27, 0.56], [0.22, 0.65], [0.11, 0.69]], 10, { c: G, sz: 0.92 });
    k.sheet([[0.6, 0.09, -0.225], [0.5, 0.1, -0.25], [0.26, 0.115, -0.262]].map(([y, w, z]) => [-w, 0, w].map((x) => [x, y, z - (x ? 0 : 0.012)])), [0, 0, -1], tm(T1)); k.plate([[-0.05, -0.05], [0.05, -0.05], [0.05, 0.045], [0.025, 0.045], [0.025, 0.02], [-0.025, 0.02], [-0.025, 0.045], [-0.05, 0.045]], 0.02, { y: 0.48, z: -0.265, c: GOLD });
    for (const s of SIDES) { k.push(s * 0.3, 0.63, 0, 0, 0, -s * 0.3); k.rev([[0.17, -0.09], [0.16, 0.05], [0.12, 0.11, 1], [0, 0.12]], 7, { c: G, flat: true }); k.rev([[0.182, -0.1], [0.18, -0.045]], 7, tm(T1)); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI; k.block(0.065, 0.075, 0.05, { x: sin(a) * 0.105, y: 0.14, z: -cos(a) * 0.105, ry: -a, c: G2, skip: 'd' }); } k.pop(); }
    // heaume-donjon
    k.push(0, 0.69, -0.01, 0.06); k.rev([[0.165, -0.04], [0.18, 0.06], [0.175, 0.19, 1], [0.208, 0.24, 1], [0, 0.265]], 9, { c: G, flat: true, a0: PI / 9, a1: TAU + PI / 9 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.block(0.09, 0.08, 0.055, { x: sin(a) * 0.17, y: 0.305, z: -cos(a) * 0.17, ry: -a, c: G, skip: 'd' }); }
    k.rev([[0.187, 0.15], [0.184, 0.19]], 10, { c: BRASS }); k.mark([[-0.115, 0.075, -0.178], [0.115, 0.075, -0.178], [0.112, 0.125, -0.178], [-0.112, 0.125, -0.178]], [0, 0, -1], { c: INK }); k.mark([[-0.02, -0.03, -0.172], [0.02, -0.03, -0.172], [0.024, 0.08, -0.181], [-0.024, 0.08, -0.181]], [0, 0, -1], { c: INK });
    for (const s of SIDES) k.mark([[s * 0.035, 0.085, -0.185], [s * 0.085, 0.085, -0.182], [s * 0.085, 0.115, -0.182], [s * 0.035, 0.115, -0.185]], [0, 0, -1], { c: '#8fd8ff', glow: 1.2 }); k.pop();
    cape(k, { w0: 0.23, w1: 0.34, y0: 0.63, y1: 0.13, z0: 0.2, z1: 0.33, c: '#4a5a73', back: '#2f3a4e', trim: ST, th: 0.05 });
    // marteau de guerre levé, pavois côté gauche
    heroArm(k, [0.31, 0.6, 0], [0.43, 0.5, -0.1], [0.42, 0.55, -0.26], { c: G2, team: 0, glove: G }); heroArm(k, [-0.31, 0.6, 0], [-0.42, 0.48, -0.06], [-0.34, 0.44, -0.22], { c: G2, team: 0, glove: G });
    k.limb([[0.41, 0.36, -0.22, 0.026], [0.45, 1.0, -0.36, 0.026]], 5, { c: DWOOD, part: 3 }); k.block(0.2, 0.19, 0.36, { x: 0.455, y: 1.03, z: -0.37, rx: 0.2, rz: -0.06, c: ST, part: 3 }); for (const z of [-0.12, 0.12]) k.block(0.22, 0.21, 0.05, { x: 0.455, y: 1.03 + z * 0.2, z: -0.37 + z, rx: 0.2, rz: -0.06, c: IRON, part: 3 });
    const X = [-1, -0.45, 0.45, 1], pav = (w, y0, y1, z, o) => k.sheet([y1, y0].map((y) => X.map((u) => [-0.4 + u * w, y, z + u * u * 0.08])), [0, 0, -1], { part: 3, ...o });
    pav(0.235, 0.1, 0.84, -0.33, { c: G, back: '#5d6880' }); pav(0.19, 0.15, 0.79, -0.345, tm(T1)); for (const q of [-0.17, 0, 0.17]) k.block(0.1, 0.08, 0.05, { x: -0.4 + q, y: 0.87, z: -0.3 + Math.abs(q) * 0.2, c: G, skip: 'd', part: 3 });
    k.push(-0.4, 0.46, -0.355); k.plate([[-0.09, -0.12], [0.09, -0.12], [0.09, 0.12], [0.045, 0.12], [0.045, 0.07], [-0.045, 0.07], [-0.045, 0.12], [-0.09, 0.12]], 0.03, { c: GOLD, part: 3 }); k.pop();
  },
  // L'oracle : grand croissant de lune doré derrière la tête, voile violet, cape de nuit semée d'étoiles, bâton astral.
  selene(k) {
    const V = '#8a4fd6', V2 = '#5b2fa3', N = '#2a1b5e';
    heroBody(k, { veil: true, boot: '#4b2a86', skirt: { c: V, team: 0 }, metal: GOLD, brow: '#5b2fa3', eye: '#7a2fd0', skin: '#f3c3a4' });
    k.rev([[0.27, 0.1], [0.215, 0.27], [0.165, 0.4]], 9, { c: V, sz: 0.95, a0: 0.45, a1: TAU - 0.45 }); k.rev([[0.28, 0.08], [0.262, 0.135]], 9, { c: GOLD, sz: 0.95, a0: 0.45, a1: TAU - 0.45 });
    heroPauldrons(k, 0.215, 0.58, 0.1, { rim: GOLD }); k.rev([[0.15, 0.6], [0.1, 0.68]], 10, { c: GOLD });
    k.limb([[0, 0.66, 0.055, 0.14], [0, 0.8, 0.03, 0.185], [0, 0.92, 0.035, 0.12], [0, 0.965, 0.04, 0]], 9, { c: V2, ph: PI / 2 }); k.rev([[0.12, -0.115], [0.146, 0.0], [0.146, 0.06]], 5, { y: 0.78, z: -0.052, c: '#f3c3a4', a0: -0.95, a1: 0.95 }); k.rev([[0.17, 0.045], [0.166, 0.105], [0.13, 0.115]], 7, { y: 0.78, z: -0.045, c: GOLD, a0: -1.3, a1: 1.3 });
    k.push(0, 0, -0.045); for (const s of SIDES) { k.mark([[s * 0.026, 0.752, -0.153], [s * 0.078, 0.752, -0.135], [s * 0.08, 0.798, -0.13], [s * 0.03, 0.798, -0.149]], [0, 0, -1], { c: '#ffffff', glow: 1.05 }); k.mark([[s * 0.034, 0.754, -0.158], [s * 0.062, 0.754, -0.148], [s * 0.063, 0.796, -0.145], [s * 0.036, 0.796, -0.155]], [0, 0, -1], { c: '#7a2fd0' }); } k.gem(0.03, 0.04, { y: 0.85, z: -0.165, c: '#ff6ae6', glow: 1.15 }); for (const s of SIDES) k.mark([[s * 0.026, 0.806, -0.152], [s * 0.086, 0.816, -0.131], [s * 0.086, 0.828, -0.128], [s * 0.026, 0.82, -0.15]], [0, 0, -1], { c: V2 }); k.mark([[-0.026, 0.7, -0.142], [0.026, 0.7, -0.142], [0.019, 0.716, -0.146], [-0.019, 0.716, -0.146]], [0, 0, -1], { c: '#b8407a' }); k.pop();
    // croissant de lune
    const O = [], I = []; for (let i = 0; i <= 10; i++) { const a = -2.35 + 4.7 * i / 10; O.push([sin(a) * 0.33, -cos(a) * 0.33]); } for (let i = 9; i >= 1; i--) { const a = -2.35 + 4.7 * i / 10; I.push([sin(a) * 0.25, -cos(a) * 0.225 + 0.045]); }
    k.push(0, 0.87, 0.17, -0.1); k.plate([...O, ...I], 0.035, { c: GOLD, glow: 1.02 }); k.pop();
    const at = cape(k, { w0: 0.18, w1: 0.34, y0: 0.6, y1: 0.06, z0: 0.15, z1: 0.38, c: N, back: V, trim: GOLD, th: 0.045 });
    for (const [v, u, q] of [[0.25, 0.1, 0.034], [0.42, -0.45, 0.042], [0.5, 0.42, 0.03], [0.68, 0.02, 0.046], [0.76, -0.62, 0.03], [0.74, 0.62, 0.038]]) { const c = at(v, u, 0.014); k.mark([[0, q * 1.3], [q * 0.8, 0], [0, -q * 1.3], [-q * 0.8, 0]].map(([x, y]) => [c[0] + x, c[1] + y, c[2] - y * 0.36 + 0.004]), [0, 0.3, 1], { c: '#ffe58a', glow: 1.12, part: 5 }); }
    heroArm(k, [0.225, 0.57, 0], [0.34, 0.52, -0.1], [0.33, 0.55, -0.26], { c: V, team: 0, glove: V2, hand: '#f3c3a4' }); heroArm(k, [-0.225, 0.57, 0], [-0.33, 0.52, -0.1], [-0.33, 0.62, -0.26], { c: V, team: 0, glove: V2, hand: '#f3c3a4' });
    k.limb([[0.33, 0.06, -0.22, 0.02], [0.34, 0.98, -0.3, 0.02]], 5, { c: '#fff1cf', part: 3 }); k.push(0.34, 1.1, -0.31); k.plate([[-0.02, -0.13], [0.09, -0.09], [0.125, 0.02], [0.07, 0.12], [0.09, 0.02], [0.05, -0.05], [-0.05, -0.05], [-0.09, 0.02], [-0.07, 0.12], [-0.125, 0.02], [-0.09, -0.09]], 0.035, { c: GOLD, part: 3 }); k.gem(0.055, 0.065, { y: 0.045, n: 5, c: '#d66bff', glow: 1.2, part: 3 }); k.pop();
    k.gem(0.06, 0.06, { x: -0.33, y: 0.76, z: -0.28, n: 5, c: '#e9a0ff', glow: 1.15, part: 3 });
  },
  // La nécromancienne : ramure d'os, capuche noire, épaules-crânes, cape verte en lambeaux, faux à lame d'âme.
  morwen(k) {
    const D = '#26313a', D2 = '#36505a', G = '#4dff8c', GV = '#1f7a4c';
    heroBody(k, { veil: true, boot: '#1c2429', skirt: { c: D2, team: 0 }, metal: BONE, brow: '#1c2429', eye: '#1fbf5a', skin: '#cfe3cf', nose: '#b7d0b9' });
    k.sheet([[0.4, 0.075, -0.165], [0.26, 0.09, -0.2], [0.09, 0.07, -0.21]].map(([y, w, z]) => [-w, w].map((x) => [x, y, z])), [0, 0, -1], { c: GV, back: D }); for (const [y, w] of [[0.47, 0.1], [0.53, 0.12], [0.585, 0.1]]) for (const s of SIDES) k.mark([[s * 0.015, y, -0.196], [s * w, y + 0.012, -0.165], [s * w, y + 0.034, -0.163], [s * 0.015, y + 0.026, -0.194]], [s * 0.3, 0, -1], { c: BONE });
    k.limb([[0, 0.64, 0.045, 0.145], [0, 0.79, 0.03, 0.195], [0, 0.94, 0.05, 0.13], [0, 1.0, 0.15, 0.05], [0, 0.97, 0.23, 0]], 10, { c: D, ph: PI / 10 }); k.rev([[0.1, -0.115], [0.142, 0.0], [0.125, 0.07]], 6, { y: 0.775, z: -0.062, c: '#cfe3cf', a0: -0.95, a1: 0.95 });
    k.push(0, -0.005, -0.055); for (const s of SIDES) { k.mark([[s * 0.026, 0.752, -0.153], [s * 0.08, 0.76, -0.135], [s * 0.08, 0.798, -0.13], [s * 0.028, 0.785, -0.15]], [0, 0, -1], { c: G, glow: 1.2 }); k.mark([[s * 0.022, 0.79, -0.154], [s * 0.092, 0.806, -0.134], [s * 0.092, 0.824, -0.13], [s * 0.022, 0.806, -0.152]], [0, 0, -1], { c: '#1c2429' }); } k.mark([[-0.03, 0.695, -0.13], [0.03, 0.695, -0.13], [0.022, 0.71, -0.135], [-0.022, 0.71, -0.135]], [0, 0, -1], { c: '#2f8f5a' }); k.pop();
    // ramure
    for (const s of SIDES) { k.limb([[s * 0.1, 0.89, 0.02, 0.036], [s * 0.2, 0.99, 0.03, 0.032], [s * 0.3, 1.02, 0.02, 0.026], [s * 0.35, 1.16, 0.0, 0]], 5, { c: BONE }); k.limb([[s * 0.2, 0.98, 0.03, 0.026], [s * 0.2, 1.13, 0.05, 0]], 4, { c: BONE }); k.limb([[s * 0.29, 1.02, 0.02, 0.022], [s * 0.42, 1.03, 0.04, 0]], 4, { c: BONE }); }
    for (const s of SIDES) { k.push(s * 0.245, 0.6, -0.01, 0, 0, -s * 0.35); k.rev([[0.1, -0.055], [0.12, 0.02], [0.08, 0.09], [0, 0.12]], 8, { c: BONE }); for (const q of SIDES) k.mark([[q * 0.018, -0.005, -0.124], [q * 0.065, -0.005, -0.112], [q * 0.062, 0.042, -0.106], [q * 0.02, 0.036, -0.118]], [0, 0, -1], { c: INK }); k.pop(); }
    cape(k, { w0: 0.18, w1: 0.34, y0: 0.63, y1: 0.03, z0: 0.21, z1: 0.38, c: GV, back: D, jag: 0.16, cols: 10, rows: 4 });
    k.push(0, 0.4, 0.318, -0.2); k.mark([[-0.075, 0.0], [-0.045, 0.085], [0.045, 0.085], [0.075, 0.0], [0.04, -0.05], [-0.04, -0.05]].map(([x, y]) => [x, y, 0.012]), [0, 0, 1], { c: BONE, part: 5 }); k.block(0.07, 0.04, 0.012, { y: -0.065, z: 0.008, c: BONE, part: 5, skip: 'f' }); for (const s of SIDES) k.mark([[s * 0.014, 0.0], [s * 0.05, 0.01], [s * 0.048, 0.045], [s * 0.016, 0.035]].map(([x, y]) => [x, y, 0.02]), [0, 0, 1], { c: G, glow: 1.15, part: 5 }); k.pop();
    heroArm(k, [0.23, 0.58, 0], [0.34, 0.5, -0.1], [0.33, 0.54, -0.26], { c: D2, team: 0, glove: D, hand: '#cfe3cf' }); heroArm(k, [-0.23, 0.58, 0], [-0.33, 0.5, -0.08], [-0.3, 0.5, -0.24], { c: D2, team: 0, glove: D, hand: '#cfe3cf' });
    k.limb([[0.32, 0.1, -0.2, 0.02], [0.35, 0.6, -0.27, 0.023], [0.34, 1.16, -0.31, 0.02]], 5, { c: '#4a3a30', part: 3 });
    k.plate([[0.05, 0.04], [-0.12, 0.11], [-0.32, 0.08], [-0.48, -0.06], [-0.4, -0.07], [-0.27, -0.0], [-0.12, 0.02], [0.04, -0.04]].map(([x, y]) => [-x, y]), 0.03, { x: 0.34, y: 1.14, z: -0.31, ry: 0.75, c: G, glow: 1.08, part: 3 }); k.gem(0.04, 0.06, { x: 0.34, y: 1.16, z: -0.31, c: BONE, part: 3 });
    // lanterne d'âmes
    k.block(0.09, 0.12, 0.09, { x: -0.3, y: 0.37, z: -0.26, c: G, glow: 1.15, part: 3 }); for (const [y, h] of [[0.44, 0.03], [0.3, 0.025]]) k.block(0.12, h, 0.12, { x: -0.3, y, z: -0.26, c: BRASS, part: 3 });
  },
};

const CAPED = { drake: { wings: true }, chauvesouris: { wings: true }, tour: { cape: true }, baliste: { cape: true } };
const HIPS = { brute: 0.62, loup: 0.38, rat: 0.14, bombeur: 0.17, cavalier: 0.62, golem: 0.85, drake: 0.5, gobelin: 0.26, chevalier: 0.4, chaman: 0.3, mage: 0.3, necro: 0.3 };
// Ennemis courants en foule. Un guerrier est décrit par son casque, sa carrure et ce qu'il tient ; les bêtes ont leur propre silhouette.
const guerrier = (o) => (k, simple) => {
  const leger = simple && !!(o.plus || o.bouclier === 'ecu'), n = leger ? 5 : simple ? 6 : 7; if (o.s) k.push(0, 0, 0, 0, 0, 0, o.s);
  jambes(k, { mat: o.jambes });
  if (simple) carrure(k, 5, leger ? 3 : 4, o.torse); else k.rev([[0.19, 0.285], [0.232, 0.535], [0.1, 0.655]], 6, tm(T1, { sz: 0.92, shade: [0.6, 1.04], ...o.torse }));
  k.rev((simple && o.casqueS) || o.casque || [[0.145, 0.6], [0.165, 0.74], [0, 0.96]], n, tm(T1, { rx: 0.09, a0: PI / n, a1: TAU + PI / n, shade: [0.62, 1.28], ...o.tete }));
  if (!simple) epaules(k, 0.248, 0.56, 0.118, o.epaules);
  const z = -0.19; k.mark([[-0.08, 0.675, z], [0.08, 0.675, z], [0.07, 0.765, z + 0.015], [-0.07, 0.765, z + 0.015]], [0, 0.2, -1], { c: DARK }); // fente du casque
  if (o.arme !== null) pique(k, [0.31, 0.5, -0.12], o.arme || [0.4, 1.08, -0.37], simple ? 0.045 : 0.05, o.lame);
  if (o.bouclier === 'rond' && !simple) k.rev([[0.155, 0], [0, 0.055]], 6, { x: -0.23, y: 0.42, z: -0.2, rx: -PI / 2, c: '#c9d2e2', part: 3, flat: true, ...o.ecu });
  if (o.bouclier === 'ecu') { // grand écu rouge à croix claire
    k.sheet([[0.76, -0.36], [0.05, -0.36]].map(([y, z0]) => [-0.34, 0, 0.34].map((x) => [x, y, z0 + x * x * 1.2])), [0, 0, -1], tm(T1, { part: 3, shade: [0.8, 1.08] }));
    k.mark([[-0.04, 0.09, -0.372], [0.04, 0.09, -0.372], [0.04, 0.74, -0.372], [-0.04, 0.74, -0.372]], [0, 0, -1], { c: '#fff4e0', part: 3 });
    if (!simple) k.sheet([0.51, 0.42].map((y) => [-0.32, 0, 0.32].map((x) => [x, y, -0.374 + x * x * 1.2])), [0, 0, -1], { c: '#fff4e0', part: 3 });
  }
  if (o.plus) o.plus(k, simple); if (o.s) k.pop();
};
const goutte = (r, h, n, c) => (k, simple) => {
  const m = simple ? n - 2 : n; k.rev([[r * 0.8, 0], [r, h * 0.2], [r * 0.86, h * 0.6], [0, h]], m, { c, shade: [1.3, 0.95] });
  for (const s of SIDES) k.mark([[s * r * 0.12, h * 0.42, -r * 1.02], [s * r * 0.5, h * 0.42, -r * 0.9], [s * r * 0.44, h * 0.7, -r * 0.74], [s * r * 0.12, h * 0.7, -r * 0.84]], [0, 0.3, -1], { c: '#ffffff', glow: 1.05 });
};
const SIMPLES = {
  fantassin: guerrier({ bouclier: 'rond', jambes: { c: T3 } }),
  bouclier: guerrier({ bouclier: 'ecu', casque: [[0.17, 0.58], [0.175, 0.76], [0, 0.965]], arme: [0.36, 1.3, -0.18], lame: { c: WOOD } }),
  chevalier: guerrier({ s: 1.12, casque: [[0.16, 0.6], [0.172, 0.86], [0, 0.95]], tete: { c: '#c6cfde', team: 0 }, epaules: { sx: 1.25, sy: 1.25, sz: 1.25 }, jambes: { c: STEEL, team: 0 }, plus: (k, simple) => k.limb([[0, 0.86, -0.12, 0], [0, 1.0, 0.0, 0.085], [0, 0.72, 0.28, 0]], simple ? 3 : 4, tm(T1, { w: 0.7 })) }),
  archer: guerrier({ casque: [[0.24, 0.53], [0.18, 0.74], [0, 0.96]], torse: { c: '#9a6238', team: 0 }, jambes: { c: '#8a6a4a', team: 0 }, epaules: { sx: 0.8, sy: 0.8, sz: 0.8 }, arme: null, plus: (k) => { const B = (u, z) => [-0.1 + u * 0.4, 0.53 + u * 0.3, z]; k.limb([[...B(-1, -0.18), 0], [...B(0, -0.42), 0.04], [...B(1, -0.18), 0]], 3, { c: '#d99a4e', part: 3, ref: [0, 0, 1] }); } }),
  squelette: guerrier({ bouclier: 'rond', ecu: { c: WOOD }, casque: [[0.12, 0.64], [0.16, 0.79], [0, 0.965]], tete: { c: BONE, team: 0 }, torse: { c: '#d8caa4', team: 0, sx: 0.82 }, jambes: { c: BONE, team: 0, r: 0.05 }, epaules: { sx: 0.8, sy: 0.8, sz: 0.8 }, lame: { c: '#b98f6a' }, plus: (k, simple) => { if (simple) k.rev([[0.13, -0.05], [0, 0.1]], 4, tm(T1, { x: -0.2, y: 0.6 })); } }),
  bombeur: guerrier({ s: 0.86, casque: [[0.15, 0.36], [0.15, 0.48], [0, 0.6]], casqueS: [[0.17, 0.36], [0, 0.62]], arme: null, plus: (k, simple) => { k.rev([[0.1, 0.57], [0.22, 0.74], [0, 0.98]], simple ? 4 : 7, { c: '#2b2f45', part: 3, shade: [0.8, 1.2] }); k.gem(0.09, 0, { y: 1.02, z: -0.03, up: 0.17, n: 3, c: '#ff8a1c', glow: 1.25, part: 3 }); } }),
  spectre(k, simple) {
    const n = simple ? 6 : 8; k.rev([[0.35, 0.06], [0.2, 0.52], [0.13, 0.7]], n, tm('#dcd2d8', { shade: [0.72, 1.3] })); k.rev([[0.17, 0.62], [0.205, 0.78], [0.13, 0.95], [0, 1.03]], n, tm('#ffffff', { rx: 0.05 }));
    k.mark([[-0.09, 0.66, -0.225], [0.09, 0.66, -0.225], [0.09, 0.86, -0.215], [-0.09, 0.86, -0.215]], [0, 0.2, -1], { c: '#2a1230' });
    if (!simple) for (const s of SIDES) { k.limb([[s * 0.14, 0.6, -0.02, 0.07], [s * 0.29, 0.55, -0.38, 0.09]], 4, tm('#dcd2d8', { part: 3, shade: [0.8, 1.2] })); k.mark([[s * 0.022, 0.75, -0.232], [s * 0.08, 0.74, -0.232], [s * 0.08, 0.81, -0.228], [s * 0.022, 0.8, -0.228]], [0, 0, -1], { c: '#ffe9a8', glow: 1.25 }); }
  },
  rat(k, simple) {
    const F = '#7d6a66', n = simple ? 4 : 6; k.limb([[0, 0.2, 0.28, 0.04], [0, 0.22, 0.12, 0.14], [0, 0.22, -0.16, 0.115], [0, 0.18, -0.4, 0]], n, { c: F, w: 1.1, ph: PI / n });
    k.sheet([[0.2, 0.14], [0.02, 0.17], [-0.1, 0.15]].slice(0, simple ? 2 : 3).map(([z, r]) => [-1.1, 0, 1.1].map((a) => [sin(a) * r * 1.16, 0.22 + cos(a) * r, z])), [0, 1, 0], tm(T1));
    for (const s of SIDES) { k.mark([[s * 0.05, 0.3, -0.13], [s * 0.18, 0.31, -0.13], [s * 0.13, 0.42, -0.12]], [0, 0.3, -1], { c: '#ff9fae' }); for (const [z, q] of [[-0.15, 1], [0.13, -1]]) k.limb([[s * 0.1, 0.16, z, 0.045], [s * 0.11, 0, z - 0.02, 0.03]], 3, { c: '#6a5653', part: s * q < 0 ? 1 : 2 }); }
    k.limb([[0, 0.18, 0.26, 0.035], [0.02, 0.2, 0.64, 0]], 3, { c: '#ff9fae' });
  },
  loup(k, simple) {
    const F = '#5e3440', n = simple ? 4 : 6; k.limb([[0, 0.4, 0.38, 0.09], [0, 0.4, 0.1, 0.15], [0, 0.44, -0.2, 0.19]], n, { c: F, ph: PI / n });
    if (!simple) k.rev([[0.235, -0.15], [0.2, 0.04], [0, 0.16]], 7, tm(T1, { y: 0.47, z: -0.2, rx: -1.0 }));
    k.limb([[0, 0.6, -0.26, 0.13], [0, 0.56, -0.46, 0.1], [0, 0.5, -0.66, 0]], n, { c: F, ph: PI / n });
    for (const s of SIDES) { k.mark([[s * 0.04, 0.68, -0.3], [s * 0.13, 0.66, -0.29], [s * 0.12, 0.84, -0.28]], [0, 0.2, -1], { c: '#ffd23e' }); for (const [z, q] of [[-0.17, 1], [0.28, -1]]) k.limb([[s * 0.11, 0.38, z, 0.075], [s * 0.125, 0, z - 0.02, simple ? 0 : 0.05]], 3, { c: F, part: s * q < 0 ? 1 : 2 }); }
    k.limb([[0, 0.44, 0.36, 0.07], [0, 0.7, 0.64, 0]], 3, tm(T1)); k.sheet([0.28, -0.06].map((z) => [-1.3, 0, 1.3].map((a) => [sin(a) * 0.18, 0.41 + cos(a) * 0.19, z])), [0, 1, 0], tm(T1));
  },
  chauvesouris(k, simple) {
    k.rev([[0, 0.02], [0.145, 0.2], [0, 0.42]], simple ? 5 : 7, { c: '#5a3b78', z: 0.02 }); if (!simple) k.rev([[0.13, 0.08], [0.155, 0.14]], 7, tm(T1, { z: 0.02 }));
    for (const s of SIDES) {
      k.mark([[s * 0.02, 0.24, -0.125], [s * 0.085, 0.25, -0.11], [s * 0.08, 0.32, -0.09], [s * 0.02, 0.29, -0.11]], [0, 0.3, -1], { c: '#ffe066', glow: 1.15 }); k.mark([[s * 0.04, 0.32, 0], [s * 0.14, 0.3, 0], [s * 0.15, 0.52, 0]], [0, 0.2, -1], { c: '#8b4fb0' });
      k.sheet([[[0.09, 0.27, 0], [0.4, 0.4, -0.05], [0.72, 0.14, 0.1]], [[0.08, 0.13, 0.05], [0.36, 0.1, 0.1], [0.7, 0.12, 0.1]]].map((r) => r.map(([x, y, z]) => [s * x, y, z])), [0, 0.2, -1], { c: T1, team: 1, back: T3, backTeam: 1, part: 5, shade: [0.75, 1.1] });
    }
  },
  chaman(k, simple) {
    const n = simple ? 5 : 7; k.rev(simple ? [[0.31, 0.04], [0.12, 0.68]] : [[0.3, 0.04], [0.25, 0.5], [0.1, 0.7]], n, tm(T1, { shade: [0.62, 1.1] }));
    if (!simple) k.rev([[0.29, 0.5], [0.12, 0.72]], n, { c: '#8a6a4a' });
    k.push(0, 0.78, -0.06, 0.16); k.rev([[0.12, -0.18], [0.18, 0.06], [0, 0.26]], n, { c: '#c98238', shade: [0.8, 1.15] });
    for (const q of SIDES) k.mark([[q * 0.03, 0.02, -0.19], [q * 0.12, 0.05, -0.15], [q * 0.11, 0.12, -0.14], [q * 0.03, 0.09, -0.18]], [0, 0, -1], { c: '#5dff7a', glow: 1.2 });
    ['#ffb02e', '#2fc79a', '#ff6a2a', '#2fc79a', '#ffb02e'].forEach((c, i) => { const a = (i - 2) * 0.42, x = sin(a), y = cos(a); k.mark([[x * 0.13 - y * 0.05, 0.14 + y * 0.08, -0.08], [x * 0.13 + y * 0.05, 0.14 + y * 0.08, -0.08], [x * 0.34, 0.16 + y * 0.32, -0.02]], [0, 0.3, -1], { c }); }); // plumes
    k.pop(); if (!simple) { arm(k, [0.2, 0.6, -0.02], [0.36, 0.6, -0.2], 0.055, { c: SKIN, team: 0, n: 3 }); horn(k, [[0.11, 0.98, -0.06, 0.05], [0.32, 1.04, -0.06, 0.04], [0.33, 1.24, -0.08, 0]], 3); }
    k.limb([[0.37, 0.05, -0.24, 0.03], [0.38, 1.05, -0.24, 0.03]], 3, { c: WOOD, part: 3 }); k.gem(0.09, 0.07, { x: 0.38, y: 1.1, z: -0.24, n: simple ? 3 : 4, c: '#38e04f', glow: 1.15, part: 3 });
  },
  gelee: goutte(0.55, 0.66, 9, '#46c832'),
  geleette: goutte(0.29, 0.4, 7, '#8fe02e'),
  cavalier(k, simple) {
    const H = '#6b4a3a', H2 = '#4a3129', n = simple ? 4 : 6;
    k.limb([[0, 0.7, 0.62, 0.12], [0, 0.72, 0.1, 0.27], [0, 0.76, -0.4, 0.2]], n, tm(T1, { ph: PI / n, shade: [0.7, 1.05] })); k.limb([[0, 0.8, -0.34, 0.17], [0, 1.24, -0.6, 0.12], [0, 1.02, -0.94, 0]], n - 1, { c: H, w: 0.85, ph: PI / (n - 1) });
    for (const s of SIDES) for (const [z, q] of [[-0.28, 1], [0.38, -1]]) k.limb([[s * 0.13, 0.62, z, 0.085], [s * 0.14, 0, z, 0]], 3, { c: H2, part: s * q < 0 ? 1 : 2 });
    k.rev([[0.17, 0.9], [0.25, 1.14], [0, 1.32]], n - 1, tm(T2, { z: 0.1, sz: 0.8 })); k.rev([[0.15, 1.24], [0.16, 1.38], [0, 1.6]], n - 1, { c: STEEL, z: 0.1 });
    pique(k, [0.36, 1.02, 0.4], [0.28, 1.05, -1.3], 0.05, { c: '#fff1dc' }); if (!simple) epaules(k, 0.23, 1.2, 0.12, { z: 0.1 });
  },
  brute(k, simple) {
    const P = '#e0a070', n = simple ? 5 : 6; jambes(k, { hip: 0.62, gap: 0.24, r: 0.21, mat: { c: T2 } });
    if (!simple) k.rev([[0.4, 0.5], [0.5, 0.86], [0.48, 1.05]], n, { c: P, sz: 0.88 });
    k.rev(simple ? [[0.42, 0.5], [0.6, 1.16], [0.2, 1.52]] : [[0.5, 1.0], [0.55, 1.18], [0.2, 1.5]], n, tm(T1, { sz: 0.86, shade: [0.72, 1.05] }));
    if (!simple) for (const s of SIDES) k.rev([[0.35, -0.13], [0.31, 0.09], [0, 0.32]], 5, tm(T1, { x: s * 0.6, y: 1.34, rz: -s * 0.35 }));
    k.rev([[0.2, 1.42], [0.2, 1.64], [0, 1.86]], n - (simple ? 1 : 2), tm(T1, { z: -0.28, shade: [0.9, 1.2] })); k.mark([[-0.13, 1.5, -0.5], [0.13, 1.5, -0.5], [0.12, 1.6, -0.49], [-0.12, 1.6, -0.49]], [0, 0.2, -1], { c: DARK });
    k.limb([[0.8, 0.9, -0.42, 0.07], [0.96, 1.86, -0.58, 0.24]], simple ? 3 : 4, { c: WOOD, part: 3, cap: 'b' }); if (!simple) k.limb([[0.66, 1.2, 0, 0.17], [0.8, 1.0, -0.4, 0.13]], 3, { c: P, part: 3 });
  },
};

// Les ennemis rares n'ont qu'un modèle : detail est alors sans effet.
export const allegeable = (type) => !!SIMPLES[type];
export function buildEnemy(type, detail = 0) {
  const t = FOES[type] ? type : 'fantassin', k = new Unit(); if (detail && SIMPLES[t]) SIMPLES[t](k, detail > 1); else FOES[t](k);
  return k.done(t, ENEMIES[t].h, { hip: HIPS[t] ?? 0.36, ...CAPED[t] });
}
export function buildHero(heroId) {
  const id = LEGENDS[heroId] ? heroId : 'azur', k = new Unit(); k.push(0, 0, 0, 0, 0, 0, HERO_S); LEGENDS[id](k); k.pop();
  return k.done(id, 0.95 * HERO_S, { hip: 0.36 * HERO_S, cape: true });
}
