// Armes (vignettes, barils) et accessoires de décor / pièges / projectiles, entièrement procéduraux.
// Ce fichier contient aussi l'Atelier : une extension de Kit (boîtes chanfreinées, volumes galbés, tubes, occlusion cuite)
// réutilisée par bosses.js.
import * as THREE from 'three';
import { Kit } from './kit.js';

/* ------------------------------------------------------------------ Outils */

const TAU = Math.PI * 2;
export const h1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const h3 = (x, y, z) => h1(Math.round(x * 97) + Math.round(y * 89) * 57.31 + Math.round(z * 83) * 131.73);
const _a = new THREE.Color(), _b = new THREE.Color(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const v3 = (p) => (p.isVector3 ? p.clone() : V(p[0], p[1], p[2]));
export const mix = (a, b, f) => '#' + _a.set(a).lerp(_b.set(b), f).getHexString();
const lerpTo = (c, hex, f) => c.lerp(_b.set(hex), Math.max(0, Math.min(1, f)));

// Palette commune
export const P = {
  azur: '#1f6bff', azurF: '#0b3fbf', carmin: '#e3212f', carminF: '#8f0f1e', laiton: '#f2b63c', laitonF: '#b87a1c',
  acier: '#c3ccd8', acierF: '#8f9bad', fer: '#626d80', ferF: '#414a5b', noir: '#262a35', encre: '#141a33',
  bois: '#b87333', boisF: '#7f4a22', boisC: '#d19a4c', cuir: '#7a4526', os: '#efe4c8', pierre: '#d8cdb8', pierreF: '#a89a82',
};

class Brut { // tampon de triangles non indexés avec normales et coordonnées (t le long, u autour)
  constructor() { this.p = []; this.n = []; this.t = []; this.u = []; }
  v(p, n, t = 0, u = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.t.push(t); this.u.push(u); }
  // triangle orienté automatiquement vers « dehors » (somme des normales)
  tri(a, na, b, nb, c, nc) {
    _d.subVectors(b, a); _u.subVectors(c, a); _w.crossVectors(_d, _u);
    if (_w.x * (na.x + nb.x + nc.x) + _w.y * (na.y + nb.y + nc.y) + _w.z * (na.z + nb.z + nc.z) < 0) { this.v(a, na); this.v(c, nc); this.v(b, nb); } else { this.v(a, na); this.v(b, nb); this.v(c, nc); }
  }
  geo() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('t', F(this.t, 1)); g.setAttribute('u', F(this.u, 1)); return g;
  }
}

// Surface réglée : rows[r][c] = points. Normales lissées sauf arêtes vives (angle > seuil). Rows « vers le haut », colonnes de x vers z.
function grille(rows, { ferme = true, cos = 0.72, capA = false, capB = false } = {}) {
  const R = rows.length - 1, N = rows[0].length, M = ferme ? N : N - 1, B = new Brut(), fn = [];
  const at = (r, c) => rows[r][ferme ? ((c % N) + N) % N : c];
  for (let r = 0; r < R; r++) { fn.push([]); for (let c = 0; c < M; c++) {
    const a = at(r, c), b = at(r, c + 1), d = at(r + 1, c), e = at(r + 1, c + 1);
    const nn = new THREE.Vector3().subVectors(e, a).cross(V(b.x - d.x, b.y - d.y, b.z - d.z)); // aire comprise
    fn[r].push(nn);
  } }
  const lisse = (r, c, vr, vc) => {
    const own = fn[r][c], ol = own.length() || 1e-9, out = V(0, 0, 0);
    for (let i = vr - 1; i <= vr; i++) for (let j = vc - 1; j <= vc; j++) {
      if (i < 0 || i >= R) continue; let k = j; if (ferme) k = (j + M) % M; else if (j < 0 || j >= M) continue;
      const f = fn[i][k], fl = f.length(); if (fl < 1e-10) continue;
      if (f.dot(own) / (fl * ol) > cos) out.add(f);
    }
    return out.lengthSq() < 1e-16 ? out.copy(own).normalize() : out.normalize();
  };
  const same = (a, b) => a.distanceToSquared(b) < 1e-10;
  for (let r = 0; r < R; r++) for (let c = 0; c < M; c++) {
    const a = at(r, c), b = at(r, c + 1), d = at(r + 1, c), e = at(r + 1, c + 1);
    const na = lisse(r, c, r, c), nb = lisse(r, c, r, c + 1), nd = lisse(r, c, r + 1, c), ne = lisse(r, c, r + 1, c + 1);
    const t0 = r / R, t1 = (r + 1) / R, u0 = c / M, u1 = (c + 1) / M;
    if (!same(d, e)) { B.v(a, na, t0, u0); B.v(d, nd, t1, u0); B.v(e, ne, t1, u1); }
    if (!same(a, b)) { B.v(a, na, t0, u0); B.v(e, ne, t1, u1); B.v(b, nb, t0, u1); }
  }
  const cap = (r, sgn) => {
    const row = rows[r], n = V(0, 0, 0); if (same(row[0], row[1])) return;
    for (let i = 1; i < N - 1; i++) n.add(V().subVectors(row[i], row[0]).cross(V().subVectors(row[i + 1], row[0])));
    n.normalize(); if (sgn < 0) for (let i = 1; i < N - 1; i++) { B.v(row[0], n, r / R, 0); B.v(row[i], n, r / R, i / N); B.v(row[i + 1], n, r / R, (i + 1) / N); }
    else { n.negate(); for (let i = 1; i < N - 1; i++) { B.v(row[0], n, r / R, 0); B.v(row[i + 1], n, r / R, (i + 1) / N); B.v(row[i], n, r / R, i / N); } }
  };
  if (capA) cap(0, -1); if (capB) cap(R, 1);
  return B.geo();
}

// Directions réparties pour l'occlusion
const DIRS = []; for (let i = 0; i < 22; i++) { const y = 1 - (2 * i + 1) / 22, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]); }

export class Atelier extends Kit {
  // o.paint(c, i) : retouche de la couleur par sommet, i = {x,y,z,nx,ny,nz,t,u} ; o.rough : bosses (monde), o.bosse : bosses locales avant normales plates ; o.vary : variation par facette
  add(geo, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, s0 = this.pos.length / 3;
    if (o.bosse) { const p = g.attributes.position, d = o.graine || 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = h3(x + d, y, z) * 50, e = o.bosse; p.setXYZ(i, x + (h1(k) - 0.5) * e, y + (h1(k + 7) - 0.5) * e, z + (h1(k + 13) - 0.5) * e); } }
    super.add(g, o);
    const n = this.pos.length / 3 - s0;
    if (o.rough) for (let i = s0 * 3; i < this.pos.length; i += 3) {
      const x = this.pos[i], y = this.pos[i + 1], z = this.pos[i + 2], k = h3(x, y, z) * 50;
      this.pos[i] += (h1(k) - 0.5) * o.rough; this.pos[i + 1] += (h1(k + 7) - 0.5) * o.rough; this.pos[i + 2] += (h1(k + 13) - 0.5) * o.rough;
    }
    if (o.vary) for (let t = 0; t < n; t += 3) { const f = 1 + (h1(t * 3.3 + s0) - 0.5) * o.vary; for (let k = (s0 + t) * 3; k < (s0 + t) * 3 + 9; k++) this.col[k] *= f; }
    if (o.paint) {
      const T = g.attributes.t, U = g.attributes.u, inf = {}, c = new THREE.Color();
      const flip = this._flip;
      for (let i = 0; i < n; i++) {
        const j = s0 + i, k = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i;
        inf.x = this.pos[j * 3]; inf.y = this.pos[j * 3 + 1]; inf.z = this.pos[j * 3 + 2]; inf.nx = this.nor[j * 3]; inf.ny = this.nor[j * 3 + 1]; inf.nz = this.nor[j * 3 + 2];
        inf.t = T ? T.getX(k) : 0; inf.u = U ? U.getX(k) : 0;
        c.setRGB(this.col[j * 3], this.col[j * 3 + 1], this.col[j * 3 + 2], THREE.LinearSRGBColorSpace); o.paint(c, inf);
        this.col[j * 3] = c.r; this.col[j * 3 + 1] = c.g; this.col[j * 3 + 2] = c.b;
      }
    }
    return this;
  }
  get _flip() { return this.stack[this.stack.length - 1].determinant() < 0; }
  // repère miroir gauche/droite (à refermer avec pop)
  mirror() { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(new THREE.Matrix4().makeScale(-1, 1, 1))); return this; }
  // exécute fn à droite (côté +1) puis en miroir à gauche (-1)
  deux(fn) { fn(1); this.mirror(); fn(-1); this.pop(); return this; }
  // repère d'échelle libre
  scaled(x, y, z) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(new THREE.Matrix4().makeScale(x, y, z))); return this; }

  // Boîte chanfreinée à reflets doux (44 triangles). top:[x,z] rétrécit le haut ; bias:[x,z] décale le haut.
  rbox(w, h, d, b = 0.04, o = {}) {
    const H = [w / 2, h / 2, d / 2], B = new Brut(), top = o.top || [1, 1], bias = o.bias || [0, 0]; b = Math.min(b, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95);
    const N = [[V(-1, 0, 0), V(1, 0, 0)], [V(0, -1, 0), V(0, 1, 0)], [V(0, 0, -1), V(0, 0, 1)]];
    const pt = (ax, s) => { const q = [0, 1, 2].map((i) => (i === ax ? H[i] : H[i] - b) * s[i]); const f = (q[1] / h) + 0.5; return V(q[0] * (1 + (top[0] - 1) * f) + bias[0] * f, q[1], q[2] * (1 + (top[1] - 1) * f) + bias[1] * f); };
    const nn = (ax, s) => N[ax][s[ax] > 0 ? 1 : 0], S = [-1, 1];
    for (let a = 0; a < 3; a++) { const i = (a + 1) % 3, j = (a + 2) % 3;
      for (const sa of S) { // face
        const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const s = []; s[a] = sa; s[i] = x; s[j] = y; return pt(a, s); }), n = N[a][sa > 0 ? 1 : 0];
        B.tri(q[0], n, q[1], n, q[2], n); B.tri(q[0], n, q[2], n, q[3], n);
      }
      for (const si of S) for (const sj of S) { // arête parallèle à l'axe a
        const s0 = [], s1 = []; s0[a] = -1; s1[a] = 1; s0[i] = s1[i] = si; s0[j] = s1[j] = sj;
        const p = pt(i, s0), q = pt(i, s1), r = pt(j, s1), t = pt(j, s0), ni = nn(i, s0), nj = nn(j, s0);
        B.tri(p, ni, q, ni, r, nj); B.tri(p, ni, r, nj, t, nj);
      }
    }
    for (const x of S) for (const y of S) for (const z of S) { const s = [x, y, z]; B.tri(pt(0, s), nn(0, s), pt(1, s), nn(1, s), pt(2, s), nn(2, s)); }
    return this.add(B.geo(), o);
  }
  // Volume galbé : sections de bas en haut [y, rx, rz, x=0, z=0, e=2 (2 ellipse, 4+ rectangle arrondi)]. o.arc:[a0,a1] pour une coque ouverte.
  loft(sec, n, o = {}) {
    const arc = o.arc, m = arc ? n + 1 : n, off = o.off ?? (n === 4 ? 0 : 0.5);
    const rows = sec.map(([y, rx, rz, x = 0, z = 0, e = 2]) => { const row = []; for (let i = 0; i < m; i++) {
      const a = arc ? arc[0] + (arc[1] - arc[0]) * i / n : (i + off) / n * TAU, c = Math.cos(a), s = Math.sin(a), k = 2 / e;
      row.push(V(x + Math.sign(c) * Math.abs(c) ** k * rx, y, z + Math.sign(s) * Math.abs(s) ** k * rz));
    } return row; });
    return this.add(grille(rows, { ferme: !arc, cos: o.cos ?? 0.6, capA: o.capA ?? !arc, capB: o.capB ?? !arc }), { shade: [1, 1], ...o });
  }
  // Pièce tournée autour de y : profil [r, y] de bas en haut, arêtes vives respectées
  tour(prof, n, o = {}) { return this.loft(prof.map(([r, y]) => [y, r, r]), n, { capA: false, capB: false, off: 0, cos: 0.75, ...o }); }
  // Même chose autour de z, d = distance vers l'avant (-z)
  tourz(prof, n, o = {}) { return this.tour(prof, n, { ...o, rx: -Math.PI / 2 + (o.rx || 0) }); }
  // Tube le long d'une courbe : rad = rayon(s) (nombre, tableau, ou fonction t), n côtés, o.seg pas, o.plat = aplatissement selon la 2e direction
  tube(pts, rad, n, o = {}) {
    const P3 = pts.map(v3), seg = o.seg ?? (P3.length - 1) * 3, cur = P3.length > 2 ? new THREE.CatmullRomCurve3(P3, false, 'centripetal') : new THREE.LineCurve3(P3[0], P3[1]);
    const rf = typeof rad === 'function' ? rad : Array.isArray(rad) ? (t) => { const f = t * (rad.length - 1), i = Math.min(rad.length - 2, Math.floor(f)); return rad[i] + (rad[i + 1] - rad[i]) * (f - i); } : () => rad;
    const rows = []; let U = null; const T = V(0, 0, 0), W = V(0, 0, 0);
    for (let s = 0; s <= seg; s++) { const t = s / seg, p = cur.getPoint(t); cur.getTangent(t, T);
      if (!U) { U = o.up ? v3(o.up) : Math.abs(T.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0); }
      U.addScaledVector(T, -U.dot(T)).normalize(); W.crossVectors(U, T); const r = rf(t), row = [];
      for (let i = 0; i < n; i++) { const a = (i + (o.off || 0)) / n * TAU, k = o.prof ? o.prof(i / n, t) : 1; row.push(p.clone().addScaledVector(U, Math.cos(a) * r * k).addScaledVector(W, Math.sin(a) * r * k * (o.plat ?? 1))); }
      rows.push(row); }
    return this.add(grille(rows, { cos: o.cos ?? 0.45, capA: o.capA ?? true, capB: o.capB ?? true }), { shade: [1, 1], ...o });
  }
  // Tissu / membrane recto verso à partir de rangées de points [[x,y,z],...]
  drap(rows, o = {}) {
    const R = rows.map((r) => r.map(v3)), e = o.ep ?? 0.02;
    this.add(grille(R, { ferme: false, cos: o.cos ?? 0.2 }), { shade: [1, 1], ...o });
    const B = R.map((r) => r.map((p) => p.clone()).reverse()), g = grille(B, { ferme: false, cos: o.cos ?? 0.2 }), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * e, p.getY(i) + n.getY(i) * e, p.getZ(i) + n.getZ(i) * e);
    const pb = o.paintB || o.paint; return this.add(g, { shade: [1, 1], ...o, c: o.cb || o.c, paint: pb && ((c, i) => { i.u = 1 - i.u; pb(c, i); }) });
  }
  // Lame ou volume fermé donné par ses sections (anneaux de points)
  drapLame(rows, o = {}) { return this.add(grille(rows.map((r) => r.map(v3)), { cos: o.cos ?? 0.9 }), { shade: [1, 1], ...o }); }
  // Plaque découpée à bords biseautés, centrée en z
  plaque(pts, ep, bis, o = {}) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: ep - 2 * bis, bevelEnabled: bis > 0, bevelThickness: bis, bevelSize: bis, bevelOffset: -bis, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -(ep - 2 * bis) / 2); return this.add(g, { flat: true, shade: [1, 1], ...o });
  }
  // Rivet (tête bombée) dont l'axe est y local
  rivet(r, o) { return this.tour([[r, 0], [r * 0.72, r * 0.55], [0, r * 0.75]], 5, { c: P.acier, ...o }); }
  // Occlusion ambiante cuite : grille de voxels + rayons courts. o : {res, force, sol, mini}
  ao({ res = 40, force = 0.75, sol = true, mini = 0 } = {}) {
    const p = this.pos, n = this.nor, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < mn[k]) mn[k] = p[i]; if (p[i] > mx[k]) mx[k] = p[i]; }
    const cell = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / res, D = [0, 1, 2].map((k) => Math.ceil((mx[k] - mn[k]) / cell) + 2), G = new Uint8Array(D[0] * D[1] * D[2]);
    const id = (x, y, z) => { const a = Math.floor((x - mn[0]) / cell) + 1, b = Math.floor((y - mn[1]) / cell) + 1, c = Math.floor((z - mn[2]) / cell) + 1; return a < 0 || b < 0 || c < 0 || a >= D[0] || b >= D[1] || c >= D[2] ? -1 : a + D[0] * (b + D[1] * c); };
    for (let i = 0; i < p.length; i += 9) {
      const e = Math.max(Math.hypot(p[i] - p[i + 3], p[i + 1] - p[i + 4], p[i + 2] - p[i + 5]), Math.hypot(p[i] - p[i + 6], p[i + 1] - p[i + 7], p[i + 2] - p[i + 8]), Math.hypot(p[i + 3] - p[i + 6], p[i + 4] - p[i + 7], p[i + 5] - p[i + 8]));
      const m = Math.min(24, Math.ceil(e / cell));
      for (let a = 0; a <= m; a++) for (let b = 0; b <= m - a; b++) { const u = a / m, v = b / m, w = 1 - u - v; const q = id(p[i] * w + p[i + 3] * u + p[i + 6] * v, p[i + 1] * w + p[i + 4] * u + p[i + 7] * v, p[i + 2] * w + p[i + 5] * u + p[i + 8] * v); if (q >= 0) G[q] = 1; }
    }
    const L = [2.1, 3.2, 4.6, 6.4, 8.5];
    for (let i = 0; i < p.length; i += 3) {
      if (this.col[i] > 1.02 || this.col[i + 1] > 1.02 || this.col[i + 2] > 1.02) continue; // parties lumineuses
      let occ = 0, tot = 0;
      for (const d of DIRS) { const c = d[0] * n[i] + d[1] * n[i + 1] + d[2] * n[i + 2]; if (c < 0.34) continue; tot += c;
        for (let k = 0; k < L.length; k++) { const r = L[k] * cell, y = p[i + 1] + d[1] * r; const q = id(p[i] + d[0] * r, y, p[i + 2] + d[2] * r); if ((q >= 0 && G[q]) || (sol && y < -0.01)) { occ += c * (1 - k * 0.17); break; } } }
      const f = Math.max(mini, 1 - force * (tot ? occ / tot : 0)); this.col[i] *= f * (0.5 + 0.5 * f); this.col[i + 1] *= f * (0.45 + 0.55 * f); this.col[i + 2] *= f * (0.45 + 0.55 * f); // ombre un peu chaude
    }
    return this;
  }
}

// Lueur : couleur > 1 pour que la pièce brille même à l'ombre
export const LUM = { shade: [1.9, 1.9] };
const vif = (k) => ({ shade: [k, k] });
const metalVieux = (c, i) => { const f = 0.9 + 0.2 * h3(i.x * 0.6, i.y * 0.6, i.z * 0.6); c.multiplyScalar(f); };

/* ------------------------------------------------------------------ Armes */
// Repère : canon vers -z, y vers le haut, ~1 unité de long, centré.

const bois = (c, i) => c.multiplyScalar(0.88 + 0.24 * h1(Math.round(i.z * 14) * 3.1 + Math.round(i.y * 30)));
// crosse galbée : part de z0 vers l'arrière et descend légèrement
const crosse = (a, y, z, len, w, h, o = {}) => a.push(0, y, z, 0.2).loft([[0, w * 0.42, h * 0.34, 0, 0, 3], [len * 0.4, w * 0.4, h * 0.28, 0, 0.01, 3], [len, w * 0.52, h * 0.56, 0, 0.05, 3]], 6, { rx: Math.PI / 2, c: P.bois, paint: bois, ...o }).box(w * 1.06, h * 1.14, 0.028, { y: -0.05, z: len, c: o.plaque || P.laiton }).pop();
const poignee = (a, z, y, c = P.boisF) => a.loft([[-0.16, 0.03, 0.036, 0, 0.055, 3], [0.01, 0.026, 0.04, 0, 0, 3]], 6, { y, z, c, capB: false });
const pontet = (a, z, y, r = 0.045) => a.tube([[0, y, z - r], [0, y - r, z - r * 0.5], [0, y - r, z + r * 0.5], [0, y, z + r]], 0.009, 3, { seg: 4, c: P.laiton, capA: false, capB: false });
// bague : anneau plein autour de l'axe z, épaisseur e
const bague = (a, r, e, z, y, n = 8, c = P.laiton, o = {}) => a.tourz([[r - 0.012, 0], [r, 0.006], [r, e - 0.006], [r - 0.012, e]], n, { y, z, c, cos: 0.9, ...o });

const ARMES = {
  mousquet(a) {
    a.tourz([[0.04, 0], [0.038, 0.56], [0.05, 0.565], [0.05, 0.61], [0.026, 0.61], [0.022, 0.55]], 8, { y: 0.055, z: 0.12, c: '#9aa6b7', paint: (c, i) => { if (i.t > 0.9) c.multiplyScalar(0.25); } });
    a.loft([[0, 0.046, 0.042, 0, 0, 3], [0.36, 0.042, 0.038, 0, 0, 3], [0.46, 0.026, 0.022, 0, 0.0, 3]], 6, { rx: -Math.PI / 2, y: 0.01, z: 0.02, c: P.bois, paint: bois, capA: false });
    a.rbox(0.088, 0.115, 0.25, 0.022, { y: 0.02, z: 0.1, c: P.bois, paint: bois }); a.rbox(0.102, 0.062, 0.15, 0.012, { y: 0.035, z: 0.08, c: P.laiton });
    crosse(a, 0.01, 0.19, 0.34, 0.115, 0.19);
    bague(a, 0.058, 0.04, -0.12, 0.04); bague(a, 0.056, 0.036, -0.32, 0.04);
    a.box(0.024, 0.1, 0.032, { x: 0.058, y: 0.095, z: 0.13, rx: 0.5, c: P.fer }); a.box(0.03, 0.035, 0.055, { x: 0.06, y: 0.075, z: 0.03, c: P.fer });
    pontet(a, 0.1, -0.035); a.box(0.014, 0.028, 0.022, { y: 0.115, z: -0.46, c: P.laiton });
    a.loft([[0, 0.012, 0.022], [0.06, 0.013, 0.027], [0.24, 0.0, 0.0]], 4, { rx: -Math.PI / 2, y: 0.02, z: -0.44, c: '#eef3fa', cos: 0.9, capA: false }); // baïonnette
  },
  tromblon(a) {
    a.tourz([[0.062, 0], [0.058, 0.2], [0.075, 0.36], [0.115, 0.46], [0.17, 0.52], [0.178, 0.55], [0.15, 0.548], [0.075, 0.42], [0.03, 0.3]], 12, { y: 0.05, z: 0.06, c: P.laiton, paint: (c, i) => { if (i.t > 0.72) lerpTo(c, '#4a230b', (i.t - 0.72) * 3.2); } });
    bague(a, 0.078, 0.042, 0.0, 0.05, 10, P.acierF); bague(a, 0.08, 0.042, -0.2, 0.05, 10, P.acierF);
    a.loft([[0, 0.054, 0.05, 0, 0, 3], [0.2, 0.054, 0.048, 0, 0, 3], [0.29, 0.036, 0.03, 0, 0.0, 3]], 6, { rx: -Math.PI / 2, y: -0.005, z: 0.05, c: P.bois, paint: bois, capA: false });
    a.rbox(0.12, 0.15, 0.21, 0.03, { y: 0.02, z: 0.12, c: P.boisF, paint: bois }); a.box(0.134, 0.075, 0.13, { y: 0.045, z: 0.1, c: P.acier });
    crosse(a, 0.01, 0.2, 0.29, 0.145, 0.24);
    a.box(0.03, 0.12, 0.036, { x: 0.075, y: 0.12, z: 0.14, rx: 0.55, c: P.fer }); a.box(0.04, 0.05, 0.06, { x: 0.075, y: 0.105, z: 0.03, c: P.fer });
    pontet(a, 0.13, -0.05, 0.055);
  },
  arbalete(a) {
    a.rbox(0.08, 0.09, 0.72, 0.02, { y: 0, z: -0.02, c: P.bois, paint: bois }); a.box(0.052, 0.02, 0.56, { y: 0.05, z: -0.1, c: P.acier });
    crosse(a, -0.005, 0.3, 0.2, 0.12, 0.19, { plaque: P.acierF });
    a.deux(() => { a.tube([[0, 0.03, -0.36], [0.2, 0.035, -0.4], [0.37, 0.03, -0.31], [0.47, 0.02, -0.15]], [0.055, 0.05, 0.038, 0.02], 6, { seg: 5, plat: 0.6, c: '#aebbce', up: [0, 1, 0], capA: false });
      a.tube([[0.455, 0.028, -0.175], [0.0, 0.066, 0.12]], 0.009, 3, { seg: 1, c: '#f7efd8', capA: false, capB: false }); a.box(0.05, 0.08, 0.055, { x: 0.455, y: 0.02, z: -0.18, ry: 0.5, c: P.laiton }); });
    a.rbox(0.14, 0.13, 0.11, 0.02, { y: 0.01, z: -0.36, c: P.fer }); a.tour([[0.03, 0], [0.02, 0.02], [0, 0.025]], 6, { y: 0.072, z: -0.36, c: P.laiton });
    a.tube([[-0.05, 0, -0.41], [-0.05, 0, -0.48], [0.05, 0, -0.48], [0.05, 0, -0.41]], 0.012, 3, { seg: 5, c: P.acierF, capA: false, capB: false });
    a.tourz([[0.014, 0], [0.014, 0.46]], 4, { y: 0.08, z: 0.11, c: '#ecd9ab' }); a.loft([[0, 0.04, 0.022], [0.13, 0, 0]], 4, { rx: -Math.PI / 2, y: 0.08, z: -0.34, c: '#f6faff', cos: 0.9 });
    a.box(0.1, 0.008, 0.1, { y: 0.084, z: 0.06, c: P.carmin }); a.rbox(0.09, 0.055, 0.055, 0.012, { y: 0.06, z: 0.155, c: P.laiton }); a.box(0.02, 0.09, 0.03, { y: -0.075, z: 0.18, rx: -0.4, c: P.fer });
  },
  flammes(a) {
    a.tourz([[0.05, 0], [0.05, 0.38], [0.032, 0.42], [0.032, 0.5], [0.075, 0.56], [0.095, 0.7], [0.075, 0.7], [0.03, 0.58]], 8, { y: 0.05, z: 0.16, c: P.acierF, paint: (c, i) => { if (i.t > 0.8) lerpTo(c, '#2a120a', 0.7); else if (i.t > 0.6) lerpTo(c, '#8a4527', 0.55); } });
    a.tourz([[0.0, 0], [0.05, 0.03], [0.034, 0.08], [0.0, 0.17]], 6, { y: 0.05, z: -0.46, c: '#ffa526', shade: [2.2, 1.6] });
    for (let i = 0; i < 2; i++) bague(a, 0.07, 0.04, 0.0 - i * 0.09, 0.05);
    a.rbox(0.11, 0.13, 0.26, 0.025, { y: 0.03, z: 0.22, c: P.fer }); poignee(a, 0.24, -0.02); poignee(a, -0.05, 0.02, P.fer);
    a.deux(() => { a.tourz([[0, 0], [0.056, 0.012], [0.074, 0.06], [0.074, 0.27], [0.05, 0.32], [0, 0.33]], 7, { x: 0.08, y: -0.075, z: 0.42, c: P.carmin }); a.tourz([[0.08, 0], [0.08, 0.035]], 7, { x: 0.08, y: -0.075, z: 0.31, c: P.laiton }); });
    a.tube([[0.07, -0.02, 0.1], [0.12, 0.0, 0.02], [0.045, 0.05, -0.1]], 0.015, 4, { seg: 4, c: P.fer, capA: false, capB: false });
    a.tour([[0.036, 0], [0.036, 0.034], [0, 0.036]], 6, { y: 0.09, z: 0.24, c: P.laiton });
  },
  roquette(a) {
    a.tourz([[0.12, 0], [0.09, 0.1], [0.086, 0.62], [0.104, 0.64], [0.104, 0.7], [0.08, 0.7]], 10, { y: 0.06, z: 0.42, c: P.azur, paint: (c, i) => { if (i.t < 0.3 || i.t > 0.5) lerpTo(c, P.fer, 0.92); } });
    a.tourz([[0, 0.0], [0.116, 0.0]], 10, { y: 0.06, z: 0.418, c: '#101218' }); // culasse sombre
    bague(a, 0.1, 0.045, 0.24, 0.06, 10); bague(a, 0.098, 0.045, -0.1, 0.06, 10);
    a.tourz([[0.05, 0], [0.062, 0.05], [0.092, 0.1], [0.092, 0.15], [0.06, 0.25], [0.018, 0.32], [0, 0.325]], 10, { y: 0.06, z: -0.24, c: P.carmin, paint: (c, i) => { if (i.t > 0.8) lerpTo(c, '#ffe7c0', 0.9); else if (i.t < 0.3) lerpTo(c, '#7c1019', 0.7); } });
    a.box(0.07, 0.07, 0.22, { y: -0.045, z: 0.06, c: P.fer }); poignee(a, 0.13, -0.06); poignee(a, -0.05, -0.05); a.box(0.06, 0.1, 0.12, { y: -0.05, z: 0.3, c: P.cuir });
    a.box(0.03, 0.06, 0.05, { x: 0.03, y: 0.17, z: 0.0, c: P.fer }); a.tourz([[0.03, 0], [0.038, 0.12], [0.028, 0.12], [0, 0.118]], 8, { x: 0.03, y: 0.21, z: 0.06, c: P.fer, capA: true, paint: (c, i) => { if (i.t > 0.6) c.set('#8fe0ff').multiplyScalar(1.4); } });
  },
  gatling(a) {
    for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.tourz([[0.027, 0], [0.027, 0.52], [0, 0.515]], 5, { x: Math.cos(t) * 0.062, y: 0.05 + Math.sin(t) * 0.062, z: -0.03, c: '#a3afc0', paint: (c, k) => { if (k.t > 0.9) c.multiplyScalar(0.18); } }); }
    bague(a, 0.1, 0.045, -0.12, 0.05, 10); bague(a, 0.102, 0.045, -0.44, 0.05, 10);
    a.tourz([[0.0, 0], [0.095, 0.0], [0.112, 0.03], [0.112, 0.24], [0.08, 0.28], [0, 0.28]], 10, { y: 0.05, z: 0.22, c: P.azur, paint: (c, i) => { if (i.t < 0.3 || i.t > 0.75) lerpTo(c, P.fer, 0.9); } });
    bague(a, 0.12, 0.045, 0.12, 0.05, 10);
    a.tour([[0, -0.07], [0.11, -0.07], [0.12, 0.0], [0.11, 0.07], [0, 0.07]], 10, { rz: Math.PI / 2, x: -0.12, y: -0.08, z: 0.1, c: P.fer }); a.tour([[0.06, 0], [0, 0.02]], 6, { rz: Math.PI / 2, x: -0.19, y: -0.08, z: 0.1, c: P.laiton });
    a.box(0.05, 0.05, 0.26, { y: 0.02, z: 0.33, c: P.fer }); a.box(0.05, 0.21, 0.055, { y: 0.02, z: 0.46, c: P.bois }); poignee(a, 0.22, -0.05);
    a.tube([[-0.1, -0.02, 0.04], [-0.08, 0.1, 0.02], [0.02, 0.17, 0.05]], 0.024, 4, { seg: 3, c: P.laiton, capA: false, capB: false });
  },
  givre(a) {
    a.tourz([[0.0, 0], [0.075, 0.01], [0.095, 0.06], [0.095, 0.24], [0.062, 0.3], [0.062, 0.4], [0.11, 0.5], [0.12, 0.56], [0.09, 0.56], [0, 0.47]], 10, { y: 0.04, z: 0.24, c: '#e8f0f8', paint: (c, i) => { if (i.t > 0.72) lerpTo(c, '#1f9fe0', 0.85); } });
    a.tourz([[0, 0], [0.066, 0.02], [0.066, 0.2], [0, 0.22]], 8, { y: 0.168, z: 0.24, c: '#4fd0ff', cos: 0.5, ...vif(1.4) }); bague(a, 0.076, 0.035, 0.235, 0.168, 8, P.acierF); bague(a, 0.076, 0.035, 0.055, 0.168, 8, P.acierF);
    for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + 0.52, l = i % 2 ? 0.2 : 0.29; a.push(Math.cos(t) * 0.098, 0.04 + Math.sin(t) * 0.098, -0.27, 0, 0, t - Math.PI / 2); a.push(0, 0, 0, -Math.PI / 2 + 0.36); a.loft([[-0.05, 0.02, 0.02], [l * 0.4, 0.045, 0.045], [l, 0, 0]], 4, { c: '#9fe8ff', cos: 0.95, capA: false, paint: (c, k) => { c.multiplyScalar(0.95 + k.t * 0.6); } }); a.pop(); a.pop(); }
    a.ico(0.055, 0, { y: 0.04, z: -0.29, c: '#d9fbff', ...LUM });
    a.rbox(0.095, 0.1, 0.22, 0.025, { y: -0.04, z: 0.19, c: P.azur }); poignee(a, 0.24, -0.07, P.azurF); poignee(a, -0.0, -0.02, P.azurF);
    a.deux(() => { a.box(0.05, 0.075, 0.09, { x: 0.092, y: 0.04, z: 0.1, c: P.laiton }); });
  },
  tesla(a) {
    const pr = []; for (let i = 0; i < 5; i++) { const r = 0.125 - i * 0.013, z = i * 0.07; pr.push([r * 0.55, z], [r, z + 0.035]); } pr.push([0.03, 0.35], [0.03, 0.42]);
    a.tourz(pr, 8, { y: 0.05, z: 0.05, c: '#ff9a55', cos: 0.55, paint: (c, i) => { if (Math.round(i.t * 11) % 2 === 0) lerpTo(c, '#5a2412', 0.85); } });
    a.sph(0.092, 8, 5, { y: 0.05, z: -0.42, c: '#a9bcff', ...vif(1.55) }); bague(a, 0.115, 0.04, -0.31, 0.05);
    a.tourz([[0, 0], [0.09, 0], [0.125, 0.03], [0.125, 0.18], [0.09, 0.21], [0.07, 0.21]], 9, { y: 0.05, z: 0.27, c: P.azur, paint: (c, i) => { if (i.t > 0.7) lerpTo(c, P.laiton, 0.9); } });
    a.box(0.08, 0.1, 0.16, { y: -0.01, z: 0.35, c: P.fer }); poignee(a, 0.24, -0.06);
    a.deux(() => { a.tube([[0.1, 0.05, 0.2], [0.185, 0.05, 0.0], [0.13, 0.05, -0.36]], [0.022, 0.02, 0.006], 4, { seg: 4, c: P.laiton, capA: false, capB: false }); a.add(new THREE.OctahedronGeometry(0.03), { flat: true, x: 0.13, y: 0.05, z: -0.37, c: '#dfe6ff', ...LUM }); });
    a.tour([[0.05, 0], [0.05, 0.07], [0, 0.1]], 7, { y: 0.16, z: 0.18, c: '#8fa8ff', ...vif(1.5) });
  },
  boomerang(a) {
    a.push(0, 0, 0.06, -0.55); glaive(a, 1, 6); a.pop();
  },
  mortier(a) {
    a.push(0, -0.08, 0.06, 0.72); // tube incliné vers le ciel
    a.tourz([[0, -0.08], [0.095, -0.07], [0.145, 0.02], [0.13, 0.12], [0.122, 0.4], [0.15, 0.42], [0.15, 0.5], [0.112, 0.5], [0.1, 0.38]], 11, { z: 0.14, c: P.fer, paint: (c, i) => { if (i.t > 0.8) lerpTo(c, '#15161d', 0.75); else if (i.t > 0.35 && i.t < 0.55) lerpTo(c, P.azur, 0.92); } });
    bague(a, 0.142, 0.045, 0.02, 0, 11); bague(a, 0.138, 0.045, -0.17, 0, 11);
    a.tourz([[0.085, 0], [0.095, 0.07], [0.06, 0.15], [0, 0.2]], 9, { z: -0.27, c: P.carmin, paint: (c, i) => { if (i.t > 0.8) lerpTo(c, '#ffd27a', 0.8); } });
    a.pop();
    a.rbox(0.42, 0.055, 0.38, 0.02, { y: -0.25, z: 0.16, c: P.fer });
    a.deux(() => { a.tube([[0.09, -0.02, -0.0], [0.19, -0.26, -0.24]], 0.024, 5, { seg: 1, c: P.acier, capA: false, capB: false }); a.box(0.1, 0.028, 0.11, { x: 0.19, y: -0.262, z: -0.25, c: P.fer }); a.box(0.055, 0.2, 0.15, { x: 0.155, y: -0.14, z: 0.13, c: P.bois }); a.tour([[0.05, 0], [0.05, 0.02], [0, 0.03]], 7, { x: 0.18, y: -0.08, z: 0.13, rz: -Math.PI / 2, c: P.laiton }); });
  },
  laser(a) {
    a.tourz([[0.0, 0], [0.055, 0.01], [0.092, 0.06], [0.092, 0.2], [0.05, 0.28], [0.046, 0.46], [0.07, 0.52]], 9, { y: 0.03, z: 0.3, c: '#fbf4e4', paint: (c, i) => { if (i.t > 0.6) lerpTo(c, P.laiton, 0.9); } });
    a.push(0, 0.03, -0.24); a.tourz([[0.12, -0.015], [0.155, -0.012], [0.155, 0.012], [0.12, 0.015], [0.12, -0.015]], 12, { c: P.laiton }); // couronne solaire
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.push(Math.cos(t) * 0.15, Math.sin(t) * 0.15, 0, 0, 0, t - Math.PI / 2); a.loft([[0, 0.034, 0.02], [i % 2 ? 0.085 : 0.15, 0, 0]], 4, { c: i % 2 ? '#e0962a' : '#ffcf4e', cos: 0.95, capA: false }); a.pop(); }
    a.pop();
    a.loft([[-0.07, 0, 0], [0, 0.075, 0.075], [0.2, 0.048, 0.048], [0.32, 0, 0]], 6, { rx: -Math.PI / 2, y: 0.03, z: -0.2, c: '#ff6fd8', cos: 0.97, ...vif(1.55) }); // cristal
    for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + 0.78; a.tube([[Math.cos(t) * 0.05, 0.03 + Math.sin(t) * 0.05, 0.0], [Math.cos(t) * 0.12, 0.03 + Math.sin(t) * 0.12, -0.1], [Math.cos(t) * 0.135, 0.03 + Math.sin(t) * 0.135, -0.23]], 0.015, 3, { seg: 2, c: P.laiton, capA: false, capB: false }); }
    a.dome(0.055, 7, 3, { y: 0.115, z: 0.2, c: '#ff9fe6', ...vif(1.6) }); a.tour([[0.066, 0], [0.066, 0.03], [0.05, 0.035]], 8, { y: 0.095, z: 0.2, c: P.laiton });
    a.box(0.07, 0.09, 0.18, { y: -0.04, z: 0.24, c: P.azur }); poignee(a, 0.25, -0.07, '#8a2f76'); a.rbox(0.065, 0.17, 0.09, 0.03, { y: -0.0, z: 0.35, c: '#fbf4e4', top: [1, 0.7] });
  },
  acide(a) {
    a.sph(0.13, 9, 6, { y: 0.17, z: 0.16, c: '#8fe326', shade: [0.8, 1.5] }); // bonbonne
    a.tour([[0.128, 0], [0.142, 0.008], [0.142, 0.036], [0.128, 0.044]], 9, { y: 0.15, z: 0.16, c: P.laiton }); a.tour([[0.052, 0], [0.052, 0.04], [0, 0.05]], 7, { y: 0.28, z: 0.16, c: P.acierF });
    for (const [x, y, z, r] of [[0.07, 0.235, 0.07, 0.022], [-0.04, 0.22, 0.045, 0.03]]) a.add(new THREE.OctahedronGeometry(r), { flat: true, x, y, z, c: '#e9ffad', ...vif(1.4) });
    a.rbox(0.12, 0.12, 0.34, 0.03, { y: 0.0, z: 0.2, c: '#6b8038' });
    a.tourz([[0.054, 0], [0.036, 0.2], [0.036, 0.32], [0.07, 0.37], [0.13, 0.48], [0.13, 0.5], [0.1, 0.49], [0, 0.38]], 10, { y: 0.0, z: 0.04, c: '#d08a24', paint: (c, i) => { if (i.t > 0.78) lerpTo(c, '#9dfb2f', 1); } }); bague(a, 0.068, 0.04, -0.02, 0, 8, P.acierF);
    a.tube([[0.0, 0.29, 0.22], [0.13, 0.26, 0.3], [0.16, 0.08, 0.24], [0.045, 0.0, -0.05]], 0.021, 4, { seg: 6, c: '#4f9a22', capA: false, capB: false });
    a.box(0.07, 0.07, 0.13, { y: -0.075, z: -0.08, c: P.bois }); poignee(a, 0.24, -0.05); a.box(0.07, 0.17, 0.05, { y: -0.02, z: 0.39, c: '#6b8038' });
    a.add(new THREE.OctahedronGeometry(0.032), { flat: true, y: -0.11, z: -0.42, c: '#b8ff4a', ...vif(1.6), sy: 1.7 });
  },
  essaim(a) {
    a.rbox(0.36, 0.28, 0.4, 0.045, { y: 0.06, z: -0.0, c: P.azur }); a.rbox(0.378, 0.298, 0.055, 0.02, { y: 0.06, z: 0.1, c: P.laiton }); a.box(0.32, 0.24, 0.03, { y: 0.06, z: -0.205, c: P.fer });
    for (let i = 0; i < 6; i++) { const x = ((i % 3) - 1) * 0.105, y = 0.06 + (i < 3 ? 0.06 : -0.06); a.tourz([[0.05, 0], [0.05, 0.03], [0.036, 0.03]], 6, { x, y, z: -0.215, c: P.acier }); a.tourz([[0.036, 0], [0.034, 0.05], [0, 0.15]], 6, { x, y, z: -0.225, c: i % 2 ? '#ffb84a' : P.carmin, cos: 0.4 }); }
    a.box(0.09, 0.08, 0.32, { y: -0.12, z: 0.14, c: P.fer }); poignee(a, 0.18, -0.14); poignee(a, -0.02, -0.14); a.rbox(0.13, 0.13, 0.13, 0.035, { y: -0.07, z: 0.31, c: P.cuir }); a.tourz([[0.1, 0], [0.12, 0.09]], 8, { y: 0.06, z: 0.27, c: P.fer, capA: true });
    a.box(0.05, 0.07, 0.13, { x: 0.13, y: 0.225, z: -0.05, c: P.fer }); a.ico(0.028, 0, { x: 0.13, y: 0.23, z: -0.12, c: '#ff4a3a', ...LUM });
  },
  disques(a) {
    a.rbox(0.16, 0.065, 0.78, 0.02, { y: -0.02, z: -0.01, c: P.fer }); a.deux(() => a.box(0.03, 0.04, 0.72, { x: 0.075, y: 0.03, z: -0.05, c: '#4fe8ba', ...vif(1.15) }));
    a.push(0, 0.075, -0.3, 0, 0.2); roue(a, 10, 0.2, 0.145, 0.045, 0.03, { c: '#e4edf6' }); a.tour([[0.055, 0.0], [0.055, 0.03], [0, 0.045]], 7, { c: P.laiton }); a.pop(); // disque engagé
    a.tour([[0.17, 0], [0.17, 0.05], [0.14, 0.065]], 10, { y: 0.02, z: 0.14, c: P.laiton });
    a.tour([[0.1, 0], [0.15, 0.02], [0.1, 0.04], [0.15, 0.062], [0.1, 0.084], [0.15, 0.106], [0.06, 0.13], [0.05, 0.17], [0, 0.18]], 10, { y: 0.08, z: 0.14, c: '#cfdae6', cos: 0.9, paint: (c, i) => { const j = Math.round(i.t * 8); if (j > 5) lerpTo(c, P.azur, 0.95); else if (j % 2 === 0) lerpTo(c, '#1f8f74', 0.8); } });
    a.box(0.12, 0.1, 0.2, { y: -0.06, z: 0.2, c: P.azurF }); poignee(a, 0.2, -0.09); poignee(a, -0.1, -0.04, P.fer); a.rbox(0.085, 0.16, 0.1, 0.03, { y: -0.03, z: 0.4, c: P.azur, top: [1, 0.7] });
  },
  rail(a) {
    a.deux(() => { a.rbox(0.046, 0.1, 0.74, 0.014, { x: 0.058, y: 0.03, z: -0.18, c: '#4a5468' }); a.box(0.052, 0.03, 0.72, { x: 0.058, y: 0.092, z: -0.17, c: '#e8eff7' }); a.loft([[0, 0.032, 0.07], [0.1, 0.008, 0.02, -0.01]], 4, { off: 0.5, rx: -Math.PI / 2, x: 0.058, y: 0.03, z: -0.55, c: '#e8eff7', capA: false }); });
    a.box(0.06, 0.05, 0.72, { y: 0.045, z: -0.17, c: '#52e6ff', ...vif(1.7) });
    for (let i = 0; i < 4; i++) a.rbox(0.21, 0.16, 0.055, 0.02, { y: 0.02, z: 0.02 - i * 0.145, c: i % 2 ? P.azur : P.fer });
    a.rbox(0.18, 0.19, 0.28, 0.04, { y: 0.02, z: 0.22, c: P.azur }); a.box(0.188, 0.04, 0.2, { y: 0.03, z: 0.22, c: '#52e6ff', ...vif(1.4) }); a.box(0.08, 0.05, 0.22, { y: 0.13, z: 0.2, c: P.laiton });
    a.rbox(0.1, 0.17, 0.16, 0.035, { y: -0.01, z: 0.41, c: P.fer, top: [1, 0.8] }); poignee(a, 0.24, -0.07); poignee(a, -0.05, -0.05);
  },
  vide(a) {
    a.sph(0.135, 9, 6, { y: 0.04, z: -0.24, c: '#2a0c4a', shade: [1, 1], paint: (c, i) => lerpTo(c, '#9a45ff', Math.max(0, i.ny + 0.2) * 0.4) });
    const cercle = (r, e, c, k) => a.tour([[r - e, 0], [r, e], [r + e, 0], [r, -e], [r - e, 0]].reverse(), 12, { c, ...vif(k) });
    a.push(0, 0.04, -0.24, 0.5, 0, 0.35); cercle(0.175, 0.018, '#c58bff', 1.7); a.pop();
    for (let i = 0; i < 3; i++) { const t = i / 3 * TAU + Math.PI / 2, q = (r, z) => [Math.cos(t) * r, 0.04 + Math.sin(t) * r, z]; a.tube([q(0.06, 0.06), q(0.2, -0.06), q(0.245, -0.24), q(0.15, -0.42), q(0.05, -0.47)], [0.034, 0.04, 0.038, 0.026, 0.0], 4, { seg: 6, c: '#6d55a0', cos: 0.6, capA: false, paint: (c, k) => { if (k.t > 0.6) lerpTo(c, P.laiton, 0.9); } }); }
    a.tourz([[0, 0], [0.075, 0.01], [0.105, 0.05], [0.105, 0.18], [0.07, 0.22], [0.1, 0.3], [0.04, 0.31]], 9, { y: 0.04, z: 0.32, c: '#54408a', paint: (c, i) => { if (i.t > 0.62) lerpTo(c, P.laiton, 0.9); } });
    a.tourz([[0.112, 0], [0.112, 0.025]], 9, { y: 0.04, z: 0.25, c: '#b46bff', ...vif(1.6) }); a.tourz([[0.112, 0], [0.112, 0.025]], 9, { y: 0.04, z: 0.19, c: '#b46bff', ...vif(1.6) });
    poignee(a, 0.24, -0.05); a.box(0.075, 0.14, 0.12, { y: 0.02, z: 0.39, c: '#54408a' });
  },
};

// Boomerang d'acier à deux branches, à plat (axe y), pointe vers -z, envergure s ; det = finesse des branches
function glaive(a, s, det) {
  a.push(0, 0, -0.05 * s, 0, 0, 0, s);
  a.deux(() => { // branche : tranchant extérieur cyan, dos épais
    const rows = [], N = det; for (let i = 0; i <= N; i++) { const t = i / N, x = 0.5 * t ** 0.95, zc = -0.16 + 0.42 * t ** 1.45, w = i === N ? 0 : 0.105 - 0.035 * t, e = i === N ? 0 : 0.034 - 0.014 * t, q = 0.75 * t; // q : inclinaison de la branche
      const nx = Math.sin(q), nz = -Math.cos(q), at = (k, y) => V(x + nx * k, y, zc + nz * k); rows.push([at(w, 0), at(w * 0.45, e), at(-w * 0.8, e * 0.8), at(-w, 0), at(-w * 0.8, -e * 0.8), at(w * 0.45, -e)]); }
    a.add(grille(rows, { cos: 0.9 }), { shade: [1, 1], c: '#c9d4e2', paint: (c, i) => { if (i.u < 0.01 || i.u > 0.99) c.set('#8df0ff').multiplyScalar(1.15); else if (i.t > 0.62 && i.t < 0.7) lerpTo(c, P.laiton, 1); } });
  });
  a.rbox(0.17, 0.095, 0.25, 0.035, { z: -0.155, c: P.azur }); a.deux(() => a.rbox(0.04, 0.09, 0.225, 0.015, { x: 0.13, z: -0.145, ry: -0.28, c: P.laiton }));
  a.tour([[0.075, 0.03], [0.07, 0.062], [0.045, 0.07]], 8, { z: -0.155, c: P.laiton }); a.ico(0.05, 0, { y: 0.062, z: -0.155, c: '#7feaff', ...vif(1.6) });
  a.pop(); return a;
}

// Couronne dentée dans le plan xz (axe y), épaisseur affinée vers les dents
function roue(a, n, R, r0, ep, r1, o = {}) {
  const B = new Brut(), up = V(0, 1, 0), dn = V(0, -1, 0);
  const pt = (r, t, y) => V(Math.cos(t) * r, y, Math.sin(t) * r);
  for (let i = 0; i < n; i++) {
    const t0 = i / n * TAU, t1 = (i + 1) / n * TAU, tip = t0 + (t1 - t0) * 0.78, e = ep / 2;
    for (const s of [1, -1]) { const N = s > 0 ? up : dn, y = e * s;
      const a0 = pt(r1, t0, y), a1 = pt(r1, t1, y), b0 = pt(r0, t0, y), b1 = pt(r0, t1, y), T = pt(R, tip, 0), nt = V(Math.cos(tip) * 0.55, s * 0.83, Math.sin(tip) * 0.55);
      B.tri(a0, N, b0, N, b1, N); B.tri(a0, N, b1, N, a1, N); B.tri(b0, N, T, nt, b1, N); }
    const q0 = pt(r0, t0, e), q1 = pt(r0, t0, -e), k0 = pt(r0, t1, e), k1 = pt(r0, t1, -e), T = pt(R, tip, 0), m = V(Math.sin(t0), 0, -Math.cos(t0)), m2 = V(-Math.sin(t1), 0, Math.cos(t1));
    B.tri(q0, m, q1, m, T, m); B.tri(k0, m2, k1, m2, T, m2);
  }
  return a.add(B.geo(), { shade: [1, 1], ...o });
}

/* ------------------------------------------------------------------ Accessoires */

const LARG = 10; // barricades et arche : dessinées pour une piste de 10 de large, ramenées à une largeur de 1
const facade = (a) => { a.scaled(1 / LARG, 1, 1); a.push(0, 0, 0, 0, Math.PI, 0); }; // dessinées face à -z, retournées : le joueur les voit du côté +z
const finFacade = (a, res) => { a.pop(); a.pop(); a.resAo = res; };

const PROPS = {
  // Gros tonneau couché : axe x, rayon 1 au ventre, longueur 2
  baril(a) {
    const R = (x) => 0.8 + 0.2 * Math.cos(x * 1.45) ** 1.1 - 0.024, N = 14, X = [-1, -0.7, -0.36, 0, 0.36, 0.7, 1];
    a.push(0, 0, 0, 0, 0, -Math.PI / 2);
    for (let i = 0; i < N; i++) { const a0 = i / N * TAU, w = TAU / N, d = 0.065, tint = h1(i * 7.7), rows = X.map((x) => [[0, -0.04], [d, 0], [1 - d, 0], [1, -0.04]].map(([f, e]) => { const t = a0 + w * f, r = R(x) + e; return V(Math.cos(t) * r, x, Math.sin(t) * r); }));
      a.add(grille(rows, { ferme: false, cos: 0.35 }), { shade: [1, 1], c: mix('#c07f30', '#f0bb5e', 0.2 + tint * 0.7), paint: (c, k) => { const j = Math.round(k.t * 6); c.multiplyScalar(0.95 + 0.1 * h1(i * 13.1 + j * 3.7) + 0.12 * (h1(i * 5.3 + Math.round(k.u * 3) * 9.1) - 0.5)); if (k.t < 0.01 || k.t > 0.99) c.multiplyScalar(0.8); if (k.u < 0.01 || k.u > 0.99) lerpTo(c, '#4a230c', 0.76); } }); }
    // cerclages
    for (const [x, w] of [[-0.88, 0.17], [-0.36, 0.15], [0.36, 0.15], [0.88, 0.17]]) { const r0 = R(x - w / 2), r1 = R(x + w / 2);
      a.tour([[r0 - 0.03, x - w / 2], [r0 + 0.042, x - w / 2 + 0.012], [r1 + 0.042, x + w / 2 - 0.012], [r1 - 0.03, x + w / 2]], 20, { c: '#6b7483', cos: 0.8, paint: (c, k) => { if (k.t < 0.01 || k.t > 0.99) lerpTo(c, P.noir, 0.6); else c.multiplyScalar(0.85 + 0.3 * h1(Math.round(k.u * 20) * 1.7 + x)); } });
      for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5 * TAU + (x > 0 ? 0.3 : 0), rr = R(x) + 0.04; a.push(Math.cos(t) * rr, x, Math.sin(t) * rr, 0, -t, -Math.PI / 2); a.rivet(0.045, { c: '#b9c3d0' }); a.pop(); } }
    // fonds en planches, en retrait
    for (const s of [-1, 1]) { a.push(0, 0, 0, s > 0 ? 0 : Math.PI, 0, 0);
      a.tour([[R(1) - 0.004, 1], [R(1) - 0.13, 1.0], [R(1) - 0.15, 0.88], [0, 0.875]], N, { off: 0, c: '#a5682a', paint: (c, k) => { if (k.t > 0.5) c.multiplyScalar(0.3); } });
      const r = R(1) - 0.145, M = 5; for (let j = 0; j < M; j++) { const y0 = -r + 2 * r * j / M, y1 = -r + 2 * r * (j + 1) / M, B = new Brut(), pts = [], n = V(0, 1, 0), g = 0.008; for (let q = 0; q <= 2; q++) { const y = y0 + g + (y1 - y0 - 2 * g) * q / 2; pts.push(V(Math.sqrt(Math.max(0, r * r - y * y)), 0.885, y)); } for (let q = 2; q >= 0; q--) { const y = y0 + g + (y1 - y0 - 2 * g) * q / 2; pts.push(V(-Math.sqrt(Math.max(0, r * r - y * y)), 0.885, y)); }
        for (let q = 1; q < 5; q++) B.tri(pts[0], n, pts[q], n, pts[q + 1], n); a.add(B.geo(), { shade: [1, 1], c: mix('#b0702e', '#dba04e', h1(j * 3.3 + s)) }); }
      a.rbox(0.13, 0.05, 1.12, 0.015, { y: 0.9, c: '#7a4719' }); a.pop(); }
    a.pop(); a.sansAo = true;
  },
  // Cage de prisonniers : 1.2 de côté, 1.35 de haut, posée au sol
  cage(a) {
    a.rbox(1.3, 0.14, 1.3, 0.035, { y: 0.07, c: P.boisF }); a.rbox(1.18, 0.05, 1.18, 0.015, { y: 0.155, c: P.bois });
    for (const x of [-0.56, 0.56]) for (const z of [-0.56, 0.56]) a.rbox(0.12, 1.12, 0.12, 0.03, { x, y: 0.7, z, c: P.fer });
    for (let s = 0; s < 4; s++) { a.push(0, 0, 0, 0, s * Math.PI / 2, 0); for (let i = 0; i < 4; i++) a.tour([[0.028, 0.15], [0.028, 1.22]], 5, { x: -0.36 + i * 0.24, z: -0.56, c: P.acierF }); a.rbox(1.02, 0.07, 0.05, 0.015, { y: 0.66, z: -0.56, c: P.fer }); a.pop(); }
    a.rbox(1.3, 0.12, 1.3, 0.035, { y: 1.28, c: P.ferF }); a.loft([[1.33, 0.56, 0.56], [1.52, 0.12, 0.12]], 4, { off: 0.5, c: P.carminF, cos: 0.9 });
    a.add(new THREE.TorusGeometry(0.08, 0.022, 5, 10), { y: 1.6, c: P.laiton }); a.rbox(0.2, 0.2, 0.08, 0.03, { y: 0.66, z: -0.62, c: P.laiton }); a.add(new THREE.TorusGeometry(0.06, 0.018, 4, 6, Math.PI), { y: 0.75, z: -0.62, c: P.acier }); a.rbox(0.03, 0.07, 0.02, 0.005, { y: 0.65, z: -0.665, c: P.noir });
  },
  // Poteau de porte, 2.2 de haut
  poteau(a) {
    a.tour([[0.17, 0], [0.17, 0.07], [0.13, 0.12], [0.085, 0.14], [0.075, 0.2], [0.072, 1.88], [0.09, 1.9]], 8, { c: '#262b3a', cos: 0.8, paint: (c, i) => { if (i.y < 0.13) lerpTo(c, '#3c4356', 0.8); } });
    for (const y of [0.24, 1.0, 1.76]) a.tour([[0.074, y - 0.045], [0.096, y - 0.03], [0.096, y + 0.03], [0.074, y + 0.045]], 8, { c: P.laiton });
    a.tour([[0.09, 1.88], [0.12, 1.92], [0.12, 1.97], [0.07, 2.0], [0.095, 2.06], [0.075, 2.12], [0, 2.2]], 8, { c: P.laiton, cos: 0.6 });
  },
  // Pique d'acier : base 0.5, hauteur 1
  pic(a) {
    a.rbox(0.56, 0.09, 0.56, 0.02, { y: 0.045, c: '#3a4150' }); a.loft([[0.08, 0.3, 0.3], [0.17, 0.27, 0.27]], 4, { off: 0.5, c: '#545d6e', cos: 0.9 });
    a.loft([[0.1, 0.28, 0.28], [0.2, 0.235, 0.235], [0.72, 0.09, 0.09], [1, 0, 0]], 4, { off: 0.5, cos: 0.97, c: '#93a0b3', paint: (c, i) => { if (i.t > 0.6) lerpTo(c, '#ffffff', 0.8); else if (i.t < 0.1) c.multiplyScalar(0.6); if (i.nx < -0.3 || i.nz > 0.6) c.multiplyScalar(0.82); } });
    a.sansAo = true;
  },
  // Disque denté : rayon 1, à plat dans le plan yz (axe x)
  scie(a) {
    a.push(0, 0, 0, 0, 0, Math.PI / 2);
    roue(a, 18, 1, 0.8, 0.075, 0.16, { c: '#b9c4d2', paint: (c, i) => { const r = Math.hypot(i.y, i.z); if (r > 0.95) lerpTo(c, '#ffffff', 0.8); else c.multiplyScalar(0.9 + 0.2 * h1(Math.atan2(i.y, i.z) * 3)); } });
    for (const s of [0, Math.PI]) { a.push(0, 0, 0, s);
      a.tour([[0.7, 0.03], [0.68, 0.055], [0.56, 0.06], [0.54, 0.03]], 20, { c: P.carmin }); // bague rouge
      a.tour([[0.3, 0.03], [0.3, 0.08], [0.25, 0.1], [0.13, 0.1], [0.12, 0.15], [0.09, 0.17], [0, 0.17]], 14, { c: P.fer, paint: (c, i) => { if (i.t > 0.6) lerpTo(c, P.laiton, 0.95); } });
      for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.rivet(0.034, { x: Math.cos(t) * 0.2, y: 0.095, z: Math.sin(t) * 0.2 }); a.loft([[0.036, 0.06, 0.035], [0.042, 0.052, 0.028]], 6, { x: Math.cos(t) * 0.44, z: Math.sin(t) * 0.44, ry: -t, c: '#39404e' }); }
      a.pop(); }
    a.pop(); a.sansAo = true;
  },
  // Maillet géant : pivot à l'origine, manche vers le bas, tête à y = -2 (axe x, longueur 1.5, rayon 0.5)
  marteau(a) {
    a.tour([[0.14, -0.1], [0.16, -0.08], [0.16, 0.08], [0.14, 0.1]], 10, { rz: Math.PI / 2, c: P.fer, capA: true, capB: true }); a.tour([[0.06, -0.2], [0.06, 0.2]], 8, { rx: Math.PI / 2, c: P.laiton, capA: true, capB: true });
    a.loft([[-1.7, 0.085, 0.085], [-0.1, 0.07, 0.07]], 8, { c: P.bois, paint: (c, i) => c.multiplyScalar(0.85 + 0.3 * h1(i.u * 40)) }); for (const y of [-0.35, -0.95, -1.4]) a.tour([[0.084, y - 0.05], [0.104, y - 0.04], [0.104, y + 0.04], [0.084, y + 0.05]], 8, { c: P.fer });
    a.push(0, -2, 0, 0, 0, Math.PI / 2);
    a.tour([[0.45, -0.52], [0.5, -0.3], [0.5, 0.3], [0.45, 0.52]], 14, { c: P.bois, cos: 0.5, paint: (c, i) => c.multiplyScalar(0.8 + 0.4 * h1(Math.round(i.u * 14) * 2.3)) });
    for (const s of [0, Math.PI]) { a.push(0, 0, 0, s); a.tour([[0.45, 0.44], [0.54, 0.46], [0.54, 0.66], [0.47, 0.75], [0, 0.75]], 14, { c: '#7d8797' }); a.tour([[0.5, 0.18], [0.525, 0.19], [0.525, 0.27], [0.5, 0.28]], 14, { c: P.laiton });
      for (let i = 0; i < 5; i++) { const t = i / 5 * TAU + 0.3; a.loft([[0.74, 0.09, 0.09], [0.93, 0, 0]], 4, { x: Math.cos(t) * 0.27, z: Math.sin(t) * 0.27, c: '#dfe6ef', cos: 0.95 }); a.push(Math.cos(t) * 0.535, 0.56, Math.sin(t) * 0.535, 0, -t, -Math.PI / 2); a.rivet(0.045, { c: '#c9d2dd' }); a.pop(); }
      a.loft([[0.74, 0.12, 0.12], [1.0, 0, 0]], 4, { c: P.carmin, cos: 0.95 }); a.pop(); }
    a.pop(); a.rbox(0.34, 0.16, 0.34, 0.04, { y: -1.5, c: P.fer }); a.rbox(0.3, 0.12, 0.3, 0.04, { y: -2.51, c: P.fer });
    a.solAo = false;
  },
  // Rondin : axe x, longueur 1, rayon 0.5
  rondin(a) {
    a.push(0, 0, 0, 0, 0, -Math.PI / 2);
    const N = 12, rr = (i, j) => 0.455 + 0.045 * h1(i * 3.7 + j * 11.3) + (i % 2 ? 0 : -0.035), rows = [-0.5, -0.2, 0.14, 0.5].map((y, j) => Array.from({ length: N }, (_, i) => { const t = i / N * TAU; return V(Math.cos(t) * rr(i, j), y, Math.sin(t) * rr(i, j)); }));
    a.add(grille(rows, { cos: 0.8 }), { shade: [1, 1], c: '#7a4a26', paint: (c, i) => { c.multiplyScalar(0.72 + 0.55 * h1(Math.round(i.u * 12) % 12 * 5.3)); if (i.nz + i.ny > 1.1) lerpTo(c, '#5f7a35', 0.3); } });
    for (const s of [0, Math.PI]) { a.push(0, 0, 0, s); const q = (r, y) => [y, r, r]; a.loft([q(0.45, 0.48), q(0.41, 0.505), q(0.4, 0.5), q(0.27, 0.503), q(0.13, 0.506), q(0, 0.508)], N, { capA: false, c: '#e0b277', paint: (c, i) => { const j = Math.round(i.t * 5); if (j === 0) lerpTo(c, '#5b3216', 0.9); else if (j === 3) lerpTo(c, '#b67b3e', 0.6); else if (j === 5) lerpTo(c, '#8a5426', 0.8); } }); a.pop(); }
    for (const [t, y, r] of [[0.6, 0.16, 0.08], [2.7, -0.2, 0.095], [4.6, 0.05, 0.07]]) { a.push(Math.cos(t) * 0.45, y, Math.sin(t) * 0.45, 0, -t, -Math.PI / 2); a.tour([[r * 1.25, 0], [r, 0.12], [0, 0.12]], 6, { c: '#6b3f1f', paint: (c, i) => { if (i.t > 0.4) lerpTo(c, '#d9a868', 0.9); } }); a.pop(); }
    a.pop(); a.sansAo = true;
  },
  // Mine : rayon 0.5, posée au sol
  mine(a) {
    a.tour([[0.5, 0], [0.5, 0.05], [0.42, 0.13], [0.3, 0.2], [0.28, 0.2]], 14, { c: '#4b5262' }); a.tour([[0.29, 0.18], [0.29, 0.23], [0.2, 0.29], [0, 0.31]], 12, { c: P.carmin });
    a.tour([[0.505, 0.03], [0.53, 0.045], [0.505, 0.06]], 14, { c: P.laiton }); a.tour([[0.09, 0.28], [0.09, 0.33], [0.05, 0.38], [0, 0.385]], 8, { c: '#ff5a3c', ...LUM });
    for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.push(Math.cos(t) * 0.36, 0.14, Math.sin(t) * 0.36, 0, -t, -0.75); a.loft([[0, 0.05, 0.05], [0.16, 0, 0]], 4, { c: '#d8e0ea', cos: 0.95 }); a.pop(); }
  },
  // Borne à laser, 1.5 de haut, lentille à 1.0, faisceau selon x (lentilles des deux côtés)
  laserpoteau(a) {
    a.rbox(0.62, 0.16, 0.62, 0.05, { y: 0.08, c: P.ferF }); a.rbox(0.44, 0.5, 0.44, 0.06, { y: 0.38, c: P.fer, top: [0.78, 0.78] }); a.rbox(0.5, 0.06, 0.5, 0.02, { y: 0.3, c: P.laiton });
    a.tour([[0.15, 0.6], [0.13, 0.74]], 10, { c: P.noir }); a.rbox(0.42, 0.44, 0.42, 0.09, { y: 0.98, c: P.carmin }); a.rbox(0.44, 0.07, 0.44, 0.02, { y: 1.2, c: P.fer }); a.loft([[1.22, 0.22, 0.22], [1.36, 0.1, 0.1]], 8, { c: P.fer }); a.tour([[0.03, 1.34], [0.02, 1.5], [0, 1.52]], 6, { c: P.laiton }); a.sph(0.045, 6, 5, { y: 1.52, c: '#ff5a4a', ...LUM });
    for (const s of [1, -1]) { a.push(s * 0.2, 0.98, 0, 0, 0, -s * Math.PI / 2); a.tour([[0.17, 0], [0.17, 0.07], [0.12, 0.09], [0.1, 0.05]], 12, { c: P.acierF }); a.tour([[0.12, 0.05], [0.06, 0.1], [0, 0.115]], 10, { c: '#ff3a34', ...vif(1.9) }); a.pop(); }
    a.deux(() => { for (let i = 0; i < 3; i++) a.rbox(0.26, 0.025, 0.03, 0.006, { y: 0.88 + i * 0.09, z: 0.215 , x: 0, c: P.noir }); }); a.deux(() => a.rbox(0.05, 0.42, 0.05, 0.015, { x: 0.23, y: 0.36, z: -0.23, rz: 0.1, c: P.laitonF }));
  },
  // Bloc de muret 1×1×1 : pierres appareillées, à répéter selon z (ou x)
  muret(a) {
    const st = (w, h, d, x, y, z, c, g) => { const b = 0.05, X = w / 2, Z = d / 2; a.loft([[-h / 2, X - b, Z - b, 0, 0, 14], [-h / 2 + b, X, Z, 0, 0, 14], [h / 2 - b, X, Z, 0, 0, 14], [h / 2, X - b * 1.2, Z - b * 1.2, 0, 0, 14]], 8, { x, y, z, c, flat: true, bosse: 0.03, graine: g, paint: (k, i) => { k.multiplyScalar(0.93 + 0.12 * h3(i.nx, i.ny, i.nz + g)); if (i.y < 0.05) k.multiplyScalar(0.75); if (i.ny > 0.7) lerpTo(k, '#fff3da', 0.3); } }); };
    st(0.96, 0.5, 0.62, 0, 0.25, -0.19, '#d0c2a4', 1); st(0.95, 0.5, 0.37, 0, 0.25, 0.315, '#bfae8d', 2); // assise
    st(0.97, 0.34, 0.4, 0.0, 0.66, -0.3, '#c6b796', 3); st(0.96, 0.34, 0.59, 0, 0.66, 0.205, '#d9cbae', 4);
    st(1.0, 0.2, 0.52, 0, 0.9, -0.24, '#e3d7bd', 5); st(1.0, 0.19, 0.48, 0, 0.895, 0.26, '#d6c8a9', 6); // couverte
    a.sansAo = false;
  },
  // Palissade ferrée : dessinée pour 10 de large, ramenée à 1 ; 2.3 de haut
  barricade(a) {
    facade(a); const n = 20;
    for (let i = 0; i < n; i++) { const x = -4.75 + i * 0.5, porte = i >= 6 && i < 14, h = (porte ? 1.95 : 1.7) + h1(i * 4.1) * 0.26, r = 0.25, c = mix('#a2672f', '#d9a055', h1(i * 9.7));
      a.tour([[r * 0.97, 0], [r, 0.5], [r * 0.96, h - 0.3], [r * 0.7, h - 0.22], [0, h + 0.1]], 7, { x, z: (h1(i * 2.2) - 0.5) * 0.07, ry: h1(i) * 3, c, cos: 0.8, paint: (k, q) => { k.multiplyScalar(0.8 + 0.4 * h1(Math.round(q.u * 7) % 7 * 3.1 + i)); if (q.y > h - 0.25) lerpTo(k, '#e9c48c', 0.75); if (q.y < 0.1) k.multiplyScalar(0.55); } }); }
    for (const z of [-0.29, 0.29]) { for (const y of [0.5, 1.35]) { a.rbox(10, 0.2, 0.09, 0.025, { y, z, c: '#59616f', paint: metalVieux }); if (z < 0) for (let i = 0; i < 10; i++) { a.push(-4.5 + i, y, z - 0.045, -Math.PI / 2); a.rivet(0.07, { c: '#c0cad6' }); a.pop(); } } }
    a.deux(() => { a.rbox(0.42, 2.45, 0.42, 0.07, { x: 4.75, y: 1.22, z: -0.12, c: P.boisF }); a.loft([[2.4, 0.3, 0.3, 4.75, -0.12], [2.75, 0, 0, 4.75, -0.12]], 4, { off: 0.5, c: '#aab4c2', cos: 0.95 }); a.rbox(0.48, 0.14, 0.48, 0.03, { x: 4.75, y: 2.1, z: -0.12, c: P.fer });
      a.rbox(0.24, 2.2, 0.12, 0.03, { x: 2.05, y: 0.98, z: -0.36, rz: 0, c: P.boisF }); a.rbox(2.45, 0.2, 0.1, 0.03, { x: 1.05, y: 0.94, z: -0.37, rz: 0.36, c: P.bois });
      for (const x of [2.9, 3.9]) { a.push(x, 0.92, -0.3, -Math.PI / 2 - 0.25); a.loft([[0, 0.1, 0.1], [0.62, 0, 0]], 5, { c: '#d6dde6', cos: 0.9 }); a.pop(); a.rbox(0.3, 0.3, 0.09, 0.03, { x, y: 0.92, z: -0.29, c: P.fer }); } });
    a.push(0, 1.0, -0.44); ecusson(a, 0.52); a.pop(); finFacade(a, 74); a.forceAo = 0.55;
  },
  // Grande porte de forteresse : deux battants rouge et noir, piliers de pierre, pointes ; 3.6 de haut
  barricadefinale(a) {
    facade(a); const top = (x) => 2.45 + 0.5 * Math.exp(-(x * x) / 1.6) , pr = '#59606b';
    a.deux((s) => {
      // pilier appareillé et créneau pointu
      for (let j = 0; j < 5; j++) for (let k = 0; k < 2; k++) { const w = (j + k) % 2 ? 0.78 : 0.5; a.rbox(w, 0.56, 1.0, 0.05, { x: 4.36 + (k ? 0.32 + (0.64 - w / 2) - 0.32 : -0.64 + w / 2) + 0.0, y: 0.3 + j * 0.57, z: 0.05, c: mix('#5d646f', '#7b828d', h1(j * 3 + k * 7 + 1)), rough: 0.02 }); }
      a.rbox(1.5, 0.22, 1.2, 0.06, { x: 4.33, y: 3.02, z: 0.05, c: '#6e7580' }); a.rbox(1.42, 0.3, 1.14, 0.06, { x: 4.33, y: 0.15, z: 0.05, c: '#4d545f' });
      a.loft([[3.12, 0.66, 0.6, 4.33, 0.05], [3.36, 0.66, 0.6, 4.33, 0.05], [4.05, 0, 0, 4.33, 0.05]], 4, { off: 0.5, c: '#4d545f', cos: 0.95 });
      a.rbox(0.2, 0.7, 0.05, 0.03, { x: 4.36, y: 1.95, z: -0.49, c: P.noir }); a.rbox(0.5, 0.24, 0.12, 0.03, { x: 4.36, y: 2.35, z: -0.5, c: P.laiton });
      // battant : fond noir + cadre + lattes rouges
      const pts = [[0.03, 0.06]]; pts.push([3.62, 0.06]); for (let i = 0; i <= 6; i++) { const x = 3.62 - (3.59 * i) / 6; pts.push([x, top(x)]); }
      a.plaque(pts, 0.26, 0.03, { z: 0.02, c: '#343947' });
      for (let j = 0; j < 6; j++) { const y = 0.48 + j * 0.335; a.rbox(2.7, 0.2, 0.12, 0.035, { x: 1.9, y, z: -0.14, c: P.carmin, paint: (c, i) => { c.multiplyScalar(0.86 + 0.2 * h1(j * 3.1 + Math.round(i.x * 9))); } }); }
      a.rbox(0.42, 2.72, 0.2, 0.05, { x: 0.24, y: 1.44, z: -0.13, c: '#474e5e' }); a.rbox(0.42, 2.38, 0.2, 0.05, { x: 3.4, y: 1.26, z: -0.13, c: '#474e5e' }); a.rbox(3.5, 0.26, 0.2, 0.05, { x: 1.82, y: 0.2, z: -0.13, c: '#474e5e' });
      // traverse haute qui suit l'arc
      for (let i = 0; i < 4; i++) { const x0 = 0.05 + i * 0.9, x1 = x0 + 0.92, y0 = top(x0), y1 = top(x1); a.rbox(Math.hypot(x1 - x0, y1 - y0) + 0.04, 0.24, 0.24, 0.05, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 0.06, z: -0.12, rz: Math.atan2(y1 - y0, x1 - x0), c: '#4d5566' });
        const xs = x0 + 0.45; a.loft([[0, 0.14, 0.13], [0.09, 0.15, 0.14], [0.5, 0, 0]], 4, { off: 0.5, x: xs, y: top(xs) + 0.03, z: -0.05, c: '#8a94a3', cos: 0.95, paint: (c, q) => { if (q.t > 0.8) lerpTo(c, '#ffffff', 0.5); } }); }
      for (const y of [0.55, 1.95]) { a.rbox(1.2, 0.16, 0.08, 0.03, { x: 2.95, y, z: -0.25, c: '#6a7280' }); for (const x of [2.6, 3.3]) { a.push(x, y, -0.29, -Math.PI / 2); a.rivet(0.07, { c: P.laiton }); a.pop(); } }
      for (const y of [0.35, 0.8, 1.85, 2.3]) { a.push(0.24, y, -0.23, -Math.PI / 2); a.rivet(0.075, { c: P.laiton }); a.pop(); }
    });
    // barre de verrou et tête de bélier
    a.rbox(3.0, 0.3, 0.2, 0.07, { y: 1.32, z: -0.32, c: '#454c5a' }); a.deux(() => a.rbox(0.24, 0.5, 0.3, 0.05, { x: 1.2, y: 1.32, z: -0.3, c: P.laitonF }));
    a.push(0, 1.36, -0.46); ecusson(a, 0.62); a.pop(); finFacade(a, 80);
  },
  // Pioche de mineur, 1 de haut, centrée
  pioche(a) {
    a.loft([[-0.5, 0.04, 0.032], [-0.42, 0.034, 0.028], [0.34, 0.03, 0.026], [0.44, 0.036, 0.03]], 8, { c: P.bois, paint: (c, i) => c.multiplyScalar(0.85 + 0.3 * h1(i.u * 31)) });
    a.deux(() => a.tube([[0, 0.36, 0], [0.18, 0.37, 0], [0.34, 0.3, 0], [0.46, 0.17, 0]], [0.062, 0.056, 0.042, 0.004], 4, { seg: 6, off: 0.5, plat: 0.75, cos: 0.9, c: '#aab5c4', paint: (c, i) => { if (i.t > 0.75) lerpTo(c, '#ffffff', 0.7); } }));
    a.rbox(0.13, 0.15, 0.12, 0.025, { y: 0.36, c: P.fer }); a.rbox(0.09, 0.06, 0.08, 0.02, { y: 0.45, c: P.laiton }); for (let i = 0; i < 3; i++) a.tour([[0.038, 0], [0.043, 0.012], [0.038, 0.024]], 8, { y: -0.42 + i * 0.05, c: P.azur }); a.solAo = false;
  },
  // Coffre entrouvert plein d'or : 1.2 × 0.8 × 0.95, ouverture vers -z
  coffre(a) {
    a.loft([[0, 0.54, 0.35, 0, 0, 9], [0.42, 0.6, 0.4, 0, 0, 9]], 12, { c: P.bois, cos: 0.8, paint: (c, i) => c.multiplyScalar(0.82 + 0.3 * h1(Math.round(i.t * 1) + Math.round(i.u * 12) * 2.1)), capB: false });
    a.rbox(1.22, 0.09, 0.84, 0.025, { y: 0.4, c: P.laiton }); a.rbox(1.16, 0.09, 0.78, 0.03, { y: 0.045, c: P.laitonF });
    a.deux(() => { for (const z of [-0.33, 0.33]) a.rbox(0.13, 0.42, 0.15, 0.03, { x: 0.52, y: 0.22, z, c: P.laiton }); a.rbox(0.11, 0.38, 0.05, 0.02, { x: 0.2, y: 0.22, z: -0.39, c: P.laiton }); });
    // tas d'or
    a.loft([[0.4, 0.52, 0.32], [0.5, 0.42, 0.25], [0.58, 0.2, 0.13], [0.6, 0, 0]], 10, { c: '#ffc93a', cos: 0.99, vary: 0.4, rough: 0.03, shade: [1.1, 1.1] });
    for (let i = 0; i < 9; i++) { const t = i * 2.4, r = 0.12 + 0.24 * h1(i * 3); a.tour([[0.075, -0.012], [0.075, 0.012]], 8, { x: Math.cos(t) * r * 1.4, y: 0.52 + 0.06 * h1(i) - r * 0.12, z: Math.sin(t) * r * 0.8 - 0.02, rx: h1(i * 7) * 1.2 - 0.6, rz: h1(i * 5) * 1.2 - 0.6, c: '#ffd75a', shade: [1.15, 1.15], capA: true, capB: true }); }
    a.ico(0.075, 0, { x: 0.2, y: 0.6, z: -0.12, c: P.carmin, ...vif(1.3) }); a.ico(0.065, 0, { x: -0.24, y: 0.58, z: -0.1, c: '#39b6ff', ...vif(1.3) });
    // couvercle bombé basculé vers l'arrière
    a.push(0, 0.44, 0.4, 1.0); const arc = (r, x0, x1, o) => { const rows = [x0, x1].map((x) => Array.from({ length: 9 }, (_, i) => { const t = Math.PI * i / 8; return V(x, Math.sin(t) * r * 0.86, -0.4 + Math.cos(t) * r); })); a.drap(rows, { ep: 0.001, ...o }); return rows; };
    arc(0.4, -0.58, 0.58, { c: P.bois, cb: '#5a3114', paint: (c, i) => c.multiplyScalar(0.8 + 0.35 * h1(Math.round(i.u * 8) * 1.9)) });
    for (const x of [-0.56, -0.2, 0.2, 0.56]) { const rows = [[0.4, -0.065], [0.435, -0.055], [0.435, 0.055], [0.4, 0.065]].map(([r, dx]) => Array.from({ length: 9 }, (_, i) => { const t = Math.PI * i / 8; return V(x + dx, Math.sin(t) * r * 0.86, -0.4 + Math.cos(t) * r); })); a.add(grille(rows, { ferme: false }), { shade: [1, 1], c: P.laiton }); }
    a.deux(() => { const B = new Brut(), n = V(1, 0, 0); for (let i = 0; i < 8; i++) { const p = (k) => V(0.58, Math.sin(Math.PI * k / 8) * 0.34, -0.4 + Math.cos(Math.PI * k / 8) * 0.4); B.tri(V(0.58, 0, -0.4), n, p(i), n, p(i + 1), n); B.tri(V(0.56, 0, -0.4), V(-1, 0, 0), p(i), V(-1, 0, 0), p(i + 1), V(-1, 0, 0)); } a.add(B.geo(), { c: P.boisF }); });
    a.rbox(1.2, 0.07, 0.05, 0.02, { y: 0.01, z: -0.8, c: P.laiton }); a.rbox(0.2, 0.2, 0.07, 0.03, { y: 0.04, z: -0.83, c: P.laiton }); a.pop();
    a.rbox(0.24, 0.24, 0.07, 0.03, { y: 0.3, z: -0.43, c: P.laiton }); a.rbox(0.05, 0.09, 0.03, 0.01, { y: 0.29, z: -0.46, c: P.noir });
  },
  // Pièce d'or : rayon 0.5, face vers -z
  piece(a) {
    a.push(0, 0, 0, Math.PI / 2); a.tour([[0, -0.045], [0.38, -0.045], [0.4, -0.075], [0.47, -0.075], [0.5, -0.05], [0.5, 0.05], [0.47, 0.075], [0.4, 0.075], [0.38, 0.045], [0, 0.045]], 18, { c: '#ffc52e', shade: [1.05, 1.05], paint: (c, i) => { const r = Math.hypot(i.x, i.y); if (r < 0.39) lerpTo(c, '#e08e12', 0.55); } }); a.pop();
    const e = []; for (let i = 0; i < 10; i++) { const t = -Math.PI / 2 + i / 10 * TAU, r = i % 2 ? 0.12 : 0.29; e.push([Math.cos(t) * r, -Math.sin(t) * r]); } a.plaque(e, 0.15, 0.02, { c: '#ffe27a', shade: [1.15, 1.15] }); a.sansAo = true;
  },
  // Tourelle alliée : 1.15 de haut, canons vers -z
  tourelle(a) {
    for (let i = 0; i < 3; i++) { const t = i / 3 * TAU + Math.PI / 2; a.tube([[Math.cos(t) * 0.1, 0.42, Math.sin(t) * 0.1], [Math.cos(t) * 0.33, 0.3, Math.sin(t) * 0.33], [Math.cos(t) * 0.42, 0.04, Math.sin(t) * 0.42]], [0.055, 0.05, 0.035], 5, { seg: 4, c: P.fer }); a.tour([[0.1, 0], [0.1, 0.03], [0.05, 0.07]], 8, { x: Math.cos(t) * 0.42, z: Math.sin(t) * 0.42, c: P.laiton, capB: true }); }
    a.tour([[0.09, 0.34], [0.14, 0.42], [0.14, 0.52], [0.24, 0.55], [0.26, 0.6], [0.2, 0.63]], 12, { c: P.acierF });
    a.loft([[0.6, 0.24, 0.27, 0, 0, 3], [0.7, 0.31, 0.35, 0, 0, 3], [0.9, 0.29, 0.32, 0, 0.02, 3], [1.03, 0.17, 0.2, 0, 0.05, 3]], 12, { c: P.azur }); a.loft([[0.755, 0.318, 0.358, 0, 0, 3], [0.81, 0.318, 0.355, 0, 0.004, 3]], 12, { c: P.laiton, capA: false, capB: false });
    a.deux(() => { a.tourz([[0.07, 0], [0.07, 0.12], [0.05, 0.13], [0.05, 0.46], [0.068, 0.47], [0.068, 0.55], [0.036, 0.55], [0.03, 0.45]], 9, { x: 0.13, y: 0.78, z: -0.22, c: P.fer, paint: (c, i) => { if (i.t < 0.35) lerpTo(c, P.laiton, 0.9); else if (i.t > 0.9) c.multiplyScalar(0.3); } }); a.tour([[0.12, 0], [0.13, 0.03], [0.1, 0.12], [0, 0.13]], 9, { x: 0.29, y: 0.78, z: 0.06, rz: -Math.PI / 2, c: P.azurF }); });
    a.sph(0.062, 8, 6, { y: 0.94, z: -0.27, c: '#8fe8ff', ...LUM }); a.tour([[0.05, 1.0], [0.05, 1.06], [0.02, 1.08], [0.015, 1.2], [0, 1.2]], 6, { z: 0.06, c: P.fer }); a.sph(0.035, 6, 5, { y: 1.21, z: 0.06, c: P.carmin, ...vif(1.4) });
  },
  // Leurre : mannequin de paille casqué avec cible, 1.25 de haut, face à -z
  leurre(a) {
    a.rbox(0.56, 0.07, 0.1, 0.02, { y: 0.035, c: P.boisF }); a.rbox(0.1, 0.07, 0.56, 0.02, { y: 0.04, c: P.boisF }); a.tour([[0.045, 0.05], [0.04, 0.5]], 6, { c: P.bois }); a.tube([[-0.42, 0.74, 0], [0.42, 0.74, 0]], 0.034, 6, { seg: 1, c: P.bois });
    const paille = (c, i) => c.multiplyScalar(0.72 + 0.5 * h1(Math.round(i.u * 10) % 10 * 7.7)); a.loft([[0.36, 0.13, 0.11], [0.42, 0.17, 0.15], [0.6, 0.2, 0.17], [0.78, 0.19, 0.16], [0.86, 0.09, 0.09]], 10, { c: '#e3b64f', paint: paille });
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.push(Math.cos(t) * 0.12, 0.4, Math.sin(t) * 0.1, Math.sin(t) * 0.4 + Math.PI, 0, Math.cos(t) * -0.4); a.loft([[0, 0.04, 0.03], [0.14, 0, 0]], 3, { c: '#d19c36' }); a.pop(); }
    a.deux(() => { a.loft([[0, 0.055, 0.055], [0.12, 0.075, 0.075], [0.17, 0.05, 0.05]], 7, { x: 0.25, y: 0.74, rz: -Math.PI / 2, c: '#e3b64f', paint: paille }); for (let i = 0; i < 4; i++) a.loft([[0, 0.022, 0.022], [0.12, 0, 0]], 3, { x: 0.4, y: 0.72 + 0.02 * i, z: (i - 1.5) * 0.025, rz: -Math.PI / 2 + (i - 1.5) * 0.25, c: '#f0cb6c' }); });
    a.tour([[0.185, 0.52], [0.21, 0.53], [0.21, 0.57], [0.185, 0.58]], 10, { c: P.cuir }); a.sph(0.13, 10, 7, { y: 0.98, c: '#efcf8a' }); a.dome(0.165, 12, 4, { y: 1.0, c: P.azur, shade: [0.8, 1.05] }); a.tour([[0.16, 0.985], [0.2, 0.99], [0.2, 1.015], [0.16, 1.03]], 12, { c: P.laiton }); a.tour([[0.025, 1.15], [0.03, 1.2], [0, 1.26]], 6, { c: P.laiton });
    a.deux(() => { a.rbox(0.05, 0.015, 0.012, 0.004, { x: 0.05, y: 0.965, z: -0.13, rz: 0.7, c: P.noir }); a.rbox(0.05, 0.015, 0.012, 0.004, { x: 0.05, y: 0.965, z: -0.13, rz: -0.7, c: P.noir }); });
    a.push(0, 0.64, -0.185, -Math.PI / 2 - 0.05); for (const [r, y, c] of [[0.15, 0, '#fff6e6'], [0.11, 0.012, P.carmin], [0.07, 0.024, '#fff6e6'], [0.035, 0.036, P.carmin]]) a.tour([[r, y - 0.01], [r, y + 0.01], [0, y + 0.011]], 12, { c }); a.pop();
  },
  // Autel : arche dorée sur toute la largeur (dessinée pour 10, ramenée à 1) ; 4.4 de haut
  arche(a) {
    facade(a); const or = (c, i) => { c.multiplyScalar(0.92 + 0.14 * h3(i.x, i.y, i.z)); };
    a.deux(() => { a.push(4.45, 0, 0);
      a.rbox(1.0, 0.24, 1.0, 0.06, { y: 0.12, c: '#efe5d0' }); a.rbox(0.82, 0.22, 0.82, 0.05, { y: 0.34, c: '#e2d5ba' }); a.tour([[0.36, 0.44], [0.4, 0.5], [0.36, 0.58], [0.3, 0.62]], 12, { c: P.laiton, cos: 0.4 });
      const R = []; for (let i = 0; i < 20; i++) R.push(i % 2 ? 1 : 0.86); const rows = [[0.6, 0.27], [1.5, 0.285], [2.6, 0.24]].map(([y, r]) => R.map((k, i) => V(Math.cos(i / 20 * TAU) * r * k, y, Math.sin(i / 20 * TAU) * r * k))); a.add(grille(rows, { cos: 0.9 }), { shade: [1, 1], c: '#fbf3e2', paint: (c, i) => { if (Math.round(i.u * 20) % 2 === 0) lerpTo(c, '#d8a24a', 0.55); } });
      a.tour([[0.24, 2.58], [0.31, 2.62], [0.3, 2.7], [0.25, 2.74], [0.34, 2.9], [0.42, 2.98]], 12, { c: P.laiton, cos: 0.6 }); a.rbox(0.9, 0.16, 0.9, 0.04, { y: 3.05, c: P.laiton }); a.tour([[0.285, 1.42], [0.33, 1.46], [0.33, 1.56], [0.285, 1.6]], 12, { c: P.laiton });
      a.push(0, 3.13, 0); a.tour([[0.2, 0], [0.12, 0.12], [0.28, 0.24], [0.34, 0.4], [0.28, 0.4], [0.12, 0.34]], 10, { c: P.laiton }); a.loft([[0.3, 0.2, 0.2], [0.5, 0.25, 0.25], [0.72, 0.13, 0.13, 0.03], [1.0, 0, 0, -0.03]], 6, { c: '#ffc24a', shade: [1.7, 1.7], cos: 0.8 }); a.loft([[0.4, 0.1, 0.1], [0.55, 0.13, 0.13], [0.78, 0, 0]], 5, { z: -0.12, c: '#fff4c2', ...LUM }); a.pop(); a.pop(); });
    // arc
    const N = 18, sec = (r0, r1, z, o) => { const rows = []; for (let i = 0; i <= N; i++) { const t = Math.PI * i / N, c = -Math.cos(t), s = Math.sin(t), f = (r) => [4.45 * c * (r / 4.45), 3.05 + s * (r - 3.25)]; const [x0, y0] = f(r0), [x1, y1] = f(r1); rows.push([V(x0, y0, -z), V(x0, y0, z), V(x1, y1, z), V(x1, y1, -z)]); } a.add(grille(rows, { cos: 0.8 }), { shade: [1, 1], ...o }); };
    sec(4.25, 4.62, 0.26, { c: '#fbf3e2', paint: or }); sec(4.6, 4.76, 0.34, { c: P.laiton, paint: or }); sec(4.16, 4.27, 0.32, { c: P.laiton, paint: or });
    for (let i = 1; i < 12; i++) { if (i === 6) continue; const t = Math.PI * i / 12; a.push(-Math.cos(t) * 4.44, 3.05 + Math.sin(t) * 1.19, -0.27, -Math.PI / 2); a.tour([[0.09, 0], [0.09, 0.02], [0, 0.09]], 6, { c: i % 2 ? '#ffd75a' : '#5fd0ff', ...vif(1.4) }); a.pop(); }
    // soleil en clef de voûte
    a.push(0, 4.42, -0.34); a.push(0, 0, 0, -Math.PI / 2); a.tour([[0.44, -0.12], [0.5, 0], [0.42, 0.1], [0.36, 0.08], [0.3, 0.14], [0, 0.22]], 16, { c: P.laiton, paint: (c, i) => { if (i.t > 0.7) c.set('#fff0a8').multiplyScalar(1.7); }, capA: true }); a.pop();
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; a.push(Math.cos(t) * 0.46, Math.sin(t) * 0.46, 0, 0, 0, t - Math.PI / 2); a.loft([[0, 0.1, 0.06], [i % 2 ? 0.28 : 0.5, 0, 0]], 4, { c: i % 2 ? P.laitonF : '#ffd15a', cos: 0.95, shade: [1.15, 1.15] }); a.pop(); }
    a.pop(); finFacade(a, 80);
  },
  // Pavois azur : 1 de haut, centré, bombé vers -z
  bouclier(a) {
    const W = (y) => (y > 0 ? 0.38 : 0.38 * Math.sqrt(Math.max(0, 1 - (y / 0.5) ** 2 * 0.98))), Y = [-0.5, -0.4, -0.2, 0.0, 0.25, 0.46], nC = 8;
    const nappe = (k, dz, o) => { const rows = Y.map((y) => Array.from({ length: nC + 1 }, (_, i) => { const x = (2 * i / nC - 1); return V(x * W(y) * k, y * k, -0.13 * (1 - x * x) * Math.min(1, W(y) / 0.3) + dz); })); a.drap(rows, { ep: 0.03, ...o }); };
    nappe(1, 0.02, { c: P.laiton, cb: P.boisF }); nappe(0.88, -0.022, { c: P.azur, ep: 0.001 });
    a.push(0, 0.06, -0.15, -Math.PI / 2); a.tour([[0.13, 0], [0.15, 0.02], [0.11, 0.06], [0, 0.09]], 12, { c: P.laiton }); a.pop();
    a.rbox(0.06, 0.8, 0.03, 0.01, { y: -0.0, z: -0.145, c: P.laiton }); a.rbox(0.62, 0.06, 0.03, 0.01, { y: 0.06, z: -0.1, c: P.laiton }); a.sansAo = true;
  },
  /* Projectiles : pointe vers -z, centrés */
  fleche(a) { a.tourz([[0.014, 0], [0.014, 0.62]], 4, { z: 0.36, c: '#d9b77e' }); a.loft([[0, 0.012, 0.012], [0.02, 0.045, 0.022], [0.16, 0, 0]], 4, { rx: -Math.PI / 2, z: -0.26, c: '#e6edf5', cos: 0.95 }); for (let i = 0; i < 3; i++) { a.push(0, 0, 0.3, 0, 0, i / 3 * TAU + Math.PI / 2); a.box(0.075, 0.008, 0.15, { x: 0.036, c: P.carmin }); a.pop(); } a.sansAo = true; },
  carreau(a) { a.tourz([[0.02, 0], [0.024, 0.44]], 5, { z: 0.28, c: '#8a5a2c', capA: true }); a.loft([[0, 0.022, 0.022], [0.03, 0.06, 0.035], [0.2, 0, 0]], 4, { rx: -Math.PI / 2, z: -0.16, c: '#eef4fb', cos: 0.95, shade: [1.1, 1.3] }); a.tourz([[0.032, 0], [0.032, 0.04]], 6, { z: -0.12, c: P.laiton }); for (let i = 0; i < 3; i++) { a.push(0, 0, 0.22, 0, 0, i / 3 * TAU + Math.PI / 2); a.box(0.07, 0.012, 0.13, { x: 0.045, c: P.azur }); a.pop(); } a.sansAo = true; },
  roquette(a) {
    a.tourz([[0.06, 0], [0.1, 0.03], [0.1, 0.34], [0.115, 0.345], [0.115, 0.42], [0.075, 0.54], [0.0, 0.62]], 10, { z: 0.27, c: '#eef1f5', capA: true, paint: (c, i) => { if (i.t > 0.45) lerpTo(c, P.carmin, 0.95); else if (i.t < 0.2) lerpTo(c, P.fer, 0.8); } }); a.tourz([[0.103, 0], [0.103, 0.04]], 10, { z: 0.12, c: P.azur });
    for (let i = 0; i < 4; i++) { a.push(0, 0, 0.21, 0, 0, i / 4 * TAU + Math.PI / 4); a.box(0.1, 0.018, 0.16, { x: 0.13, c: P.carmin }); a.pop(); } a.tourz([[0.06, 0], [0.045, -0.06], [0, -0.16]].reverse(), 8, { z: 0.27, c: '#ffb02e', ...LUM }); a.sansAo = true;
  },
  missile(a) { a.tourz([[0.035, 0], [0.055, 0.02], [0.055, 0.2], [0.055, 0.21], [0.03, 0.35], [0, 0.39]], 7, { z: 0.18, c: P.azur, capA: true, paint: (c, i) => { if (i.t > 0.55) lerpTo(c, '#ffc04a', 0.95); } }); for (let i = 0; i < 3; i++) { a.push(0, 0, 0.13, 0, 0, i / 3 * TAU + Math.PI / 2); a.box(0.07, 0.014, 0.1, { x: 0.075, c: P.fer }); a.pop(); } a.tourz([[0, -0.12], [0.034, -0.02], [0.03, 0]], 6, { z: 0.18, c: '#ffd27a', ...LUM }); a.sansAo = true; },
  // Boulet : rayon 0.5
  boulet(a) { a.sph(0.48, 14, 10, { c: '#3a4150', shade: [0.75, 1.15] }); a.tour([[0.475, -0.06], [0.5, -0.045], [0.5, 0.045], [0.475, 0.06]], 14, { rz: 0.5, c: P.laiton }); for (let i = 0; i < 4; i++) { const t = i / 4 * TAU; a.push(0, 0, 0, 0, 0, 0.5); a.push(Math.cos(t) * 0.49, 0, Math.sin(t) * 0.49, 0, -t, -Math.PI / 2); a.rivet(0.06, { c: '#ffe39a' }); a.pop(); a.pop(); } a.sansAo = true; },
  // Lame boomerang : rayon 0.5, à plat (axe y)
  lame(a) { a.push(0, 0, 0.02); glaive(a, 1, 4); a.pop(); a.sansAo = true; },
  // Disque ricochet : rayon 0.5, à plat (axe y)
  disque(a) { roue(a, 12, 0.5, 0.39, 0.07, 0.1, { c: '#d9e4ee' }); for (const s of [0, Math.PI]) { a.push(0, 0, 0, s); a.tour([[0.34, 0.034], [0.32, 0.05], [0.24, 0.05], [0.22, 0.034]], 14, { c: '#4dffc8', ...vif(1.35) }); a.tour([[0.12, 0.03], [0.12, 0.06], [0.07, 0.085], [0, 0.09]], 8, { c: P.laiton }); a.pop(); } a.sansAo = true; },
  // Rocher : rayon 0.5
  rocher(a) { const g = new THREE.IcosahedronGeometry(0.46, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.24 * h3(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.94, p.getZ(i) * k); } a.add(g, { flat: true, c: '#8d8577', vary: 0.22, shade: [0.75, 1.1] }); a.sansAo = true; },
  // Épine : longueur 0.8, pointe vers -z
  epine(a) { a.tube([[0, 0, 0.36], [0, 0.03, 0.08], [0, 0, -0.44]], [0.09, 0.06, 0], 5, { seg: 4, cos: 0.7, c: '#4f7a2c', paint: (c, i) => { if (i.t > 0.4) lerpTo(c, '#d8303a', (i.t - 0.4) * 1.6); } }); for (const [z, t] of [[0.2, 0.4], [0.05, 2.6], [0.12, 4.5]]) { a.push(0, 0.01, z, 0, 0, t); a.loft([[0.04, 0.025, 0.025], [0.17, 0, 0]], 3, { rx: -0.5, c: '#c22a35' }); a.pop(); } a.sansAo = true; },
};

// Écusson à tête de bélier (portes, boss) : centré, face vers -z, rayon s
export function ecusson(a, s, leger = false) {
  a.push(0, 0, 0, 0, 0, 0, s); const n = leger ? 12 : 16;
  a.push(0, 0, 0, -Math.PI / 2); a.tour(leger ? [[1, 0], [0.96, 0.15], [0.8, 0.12], [0, 0.16]] : [[1, 0], [1, 0.08], [0.9, 0.16], [0.82, 0.12], [0, 0.16]], n, { c: P.laiton, paint: (c, i) => { if (i.t > (leger ? 0.6 : 0.7)) lerpTo(c, P.carminF, 0.95); } }); a.pop();
  a.loft([[-0.55, 0.16, 0.14, 0, -0.32], ...(leger ? [] : [[-0.3, 0.2, 0.2, 0, -0.32]]), [0.1, 0.3, 0.22, 0, -0.26], [0.42, 0.24, 0.16, 0, -0.22]], leger ? 6 : 8, { c: P.laiton });
  a.deux(() => { a.tube([[0.18, 0.34, -0.24], [0.5, 0.52, -0.22], [0.76, 0.2, -0.24], [0.6, -0.16, -0.32], [0.38, -0.02, -0.36]], [0.16, 0.15, 0.12, 0.08, 0.02], leger ? 4 : 6, { seg: leger ? 6 : 9, c: '#ffd777', cos: 0.4, capA: false, capB: false }); a.box(0.14, 0.07, 0.05, { x: 0.16, y: 0.1, z: -0.47, rz: 0.3, c: P.noir }); });
  a.pop();
}

/* ------------------------------------------------------------------ API */

const finir = (a, ao) => {
  if (!a.sansAo) a.ao({ res: a.resAo || 40, sol: a.solAo !== false, force: a.forceAo || 0.8, ...ao }); return a.build();
};
export function buildWeapon(id) {
  const a = new Atelier(); (ARMES[id] || ARMES.mousquet)(a);
  const g = finir(a, { sol: false, res: 44, force: 0.7 }); g.computeBoundingBox(); return g;
}
export function buildProp(name) {
  const a = new Atelier(), f = PROPS[name]; if (!f) { console.warn('buildProp : accessoire inconnu', name); a.box(0.5, 0.5, 0.5, { y: 0.25, c: '#ff00ff' }); return a.build(); }
  f(a); const g = finir(a); g.computeBoundingBox(); return g;
}
export const PROP_NAMES = Object.keys(PROPS);
