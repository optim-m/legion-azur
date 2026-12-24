// Les 10 boss. Avant vers -z, pieds à y = 0, hauteur ≈ BOSSES[id].h, ≤ 4000 triangles.
// part : 0 corps, 1 / 2 jambe gauche / droite, 3 bras, arme ou cous (tout ce qui frappe), 5 ailes, cape. Couleurs propres (team = 0).
// geometry.userData = { tris, type, h, r, hip (hauteur du pivot des jambes), epaule:[y,z] (pivot de la part 3), dos:[y,z] (pivot de la part 5), wings, cape }
import * as THREE from 'three';
import { BOSSES } from '../../data/enemies.js';
import { Atelier, P, LUM, h1, mix, ecusson } from './props.js';

const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, min, max, round, floor } = Math;
const _k = new THREE.Color();
const vers = (c, hex, f) => c.lerp(_k.set(hex), max(0, min(1, f)));
const vif = (k) => ({ shade: [k, k] });
const L3 = (a, b, f) => a + (b - a) * f;

/* ---------------------------------------------------------------- Motifs partagés */

// Corne ou croc : tube effilé, stries sombres, pointe claire
const corne = (a, pts, r, n = 6, seg = 8, c = P.os, o = {}) => a.tube(pts, (t) => r * (1 - t) ** 0.75, n, { seg, c, capA: false, cos: 0.3, paint: (k, i) => { const j = round(i.t * seg); if (o.stries !== 0 && j % 2) k.multiplyScalar(0.74); if (o.bout && i.t > 0.6) vers(k, o.bout, (i.t - 0.6) * 2.4); }, ...o });
// Pointe à 4 pans posée sur (x,y,z), orientée par rx / rz
const pointe = (a, x, y, z, r, h, o = {}) => a.loft([[0, r, r], [h, 0, 0]], o.n || 4, { x, y, z, c: P.acier, cos: 0.95, capA: false, paint: (k, i) => { if (i.t > 0.5) k.lerp(_k.set(o.bout || '#ffffff'), 0.45); }, ...o });
const oeil = (a, x, y, z, r, c, o = {}) => a.add(new THREE.IcosahedronGeometry(r, 0), { x, y, z, c, ...vif(2), ...o });
// Épaulière bombée à bord roulé ; rayon s, axe y local
function epauliere(a, x, y, z, s, rz, c, bord, o = {}) {
  a.push(x, y, z, o.rx || 0, 0, rz, s); a.loft([[-0.2, 1, 1.0], [0.16, 0.96, 0.97], [0.5, 0.64, 0.66], [0.66, 0, 0]], o.n || 10, { c, capA: false, capB: false, paint: (k, i) => k.multiplyScalar(0.72 + 0.34 * min(1, i.t * 1.4)) });
  a.tour([[0.96, -0.27], [1.1, -0.22], [0.98, -0.08]], (o.n || 10) + 1, { c: bord, cos: 0.5 }); if (o.plus) o.plus(); a.pop();
}
// Poing fermé : paume, quatre doigts, pouce
function poing(a, x, y, z, s, c, o = {}) {
  a.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, s); a.rbox(0.9, 0.8, 0.8, 0.2, { c });
  for (let i = 0; i < 4; i++) a.rbox(0.24, 0.42, 0.34, 0.09, { x: -0.36 + i * 0.24, y: -0.08, z: -0.42, c: o.c2 || c }); a.rbox(0.26, 0.5, 0.26, 0.09, { x: (o.pouce || -1) * 0.44, y: 0.05, z: -0.26, rz: 0.4, c: o.c2 || c }); a.pop();
}
// Cape recto verso : bord haut (largeur w0 à y0), bord bas (w1 à y1), ondulée ; ourlet coloré
function cape(a, { w0, w1, y0, y1, z0, z1, n = 8, m = 5, plis = 3, amp = 0.09, c, ourlet, dents = 0, bombe = 0.25, x = 0 }) {
  m += 1; const rows = []; for (let j = 0; j <= m; j++) { const t = j === m ? 1 : j === m - 1 ? 0.925 : j / (m - 2) * 0.92, w = L3(w0, w1, t ** 0.8), row = []; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; const d = dents && j === m ? (i % 2 ? dents : -dents * 0.4) : 0;
    row.push([x + u * w, L3(y0, y1, t) + d - (1 - t) * u * u * 0.12, L3(z0, z1, t ** 1.4) + sin(t * PI) * bombe - u * u * 0.32 * (1 - t * 0.6) + cos(u * plis * PI) * amp * t]); } rows.push(row); }
  const pt = (k, i) => { k.multiplyScalar(0.78 + 0.3 * cos((i.u * 2 - 1) * plis * PI) * 0.5 + 0.16 * (1 - i.t)); if (ourlet && i.t > 1 - 1.01 / m) k.set(ourlet); };
  return a.drap(rows, { c, cb: mix(c, '#000000', 0.12), paint: pt, part: 5, ep: 0.03 });
}
// Lame d'épée : base en y=0, pointe en haut
const lame = (a, L, w, e, c, o = {}) => a.loft([[0, w * 0.8, e], [L * 0.12, w, e], [L * 0.8, w * 0.72, e * 0.8], [L, 0, 0]], 4, { c, cos: 0.95, capA: false, ...o });
// Crâne : centré, face vers -z, rayon ~s
function crane(a, x, y, z, s, o = {}) {
  a.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, s); const c = o.c || P.os, n = o.n || 8;
  a.loft([[-0.42, 0.42, 0.4, 0, -0.18, 2.6], [-0.1, 0.62, 0.6, 0, -0.12, 2.4], [0.25, 0.78, 0.84, 0, 0.02], [0.6, 0.66, 0.74, 0, 0.08], [0.86, 0.32, 0.38, 0, 0.1], [0.94, 0, 0, 0, 0.1]], n, { c });
  a.deux(() => { a.sph(0.23, 6, 4, { x: 0.29, y: 0.12, z: -0.66, sz: 0.5, c: '#160d14', shade: [1, 1] }); oeil(a, 0.29, 0.12, -0.76, 0.12, o.oeil || '#ff5a3c'); a.rbox(0.36, 0.13, 0.2, 0.05, { x: 0.3, y: 0.36, z: -0.72, rz: 0.22, c }); });
  a.loft([[0, 0.1, 0.06], [0.2, 0, 0.02]], 3, { y: -0.2, z: -0.72, c: '#160d14' });
  a.rbox(0.62, 0.24, 0.42, 0.08, { y: -0.62 - (o.bouche || 0), z: -0.36, c, part: o.partM }); for (let i = 0; i < 5; i++) a.box(0.1, 0.16, 0.05, { x: -0.24 + i * 0.12, y: -0.43, z: -0.58, c: '#fffaf0' }); a.pop();
}

/* ---------------------------------------------------------------- Boss */

const FAB = {
  // Colosse en armure rouge, heaume de bélier, masse-bélier et pavois
  capitaine(a) {
    const R = '#d3202f', RF = '#8f1220', B = P.laiton, F = '#59637a';
    a.deux((s) => { const o = { part: s > 0 ? 2 : 1 };
      a.loft([[0.42, 0.24, 0.26, 0.4, 0.02], [0.75, 0.3, 0.32, 0.4, 0], [1.2, 0.33, 0.34, 0.34, 0]], 8, { c: '#4a2f2a', ...o });
      a.loft([[0.14, 0.27, 0.3, 0.42, 0.02, 3], [0.36, 0.29, 0.31, 0.42, 0.0, 3], [0.7, 0.33, 0.36, 0.41, -0.02, 3]], 8, { c: R, ...o }); a.loft([[0.68, 0.35, 0.38, 0.41, -0.02, 3], [0.76, 0.35, 0.38, 0.41, -0.02, 3]], 8, { c: B, ...o });
      a.push(0.41, 0.78, -0.3, -PI / 2); a.tour([[0.2, 0], [0.18, 0.08], [0, 0.16]], 8, { c: B, ...o }); a.pop();
      a.rbox(0.56, 0.24, 0.86, 0.09, { x: 0.44, y: 0.12, z: -0.14, c: F, top: [0.86, 0.8], ...o }); a.rbox(0.46, 0.15, 0.24, 0.05, { x: 0.44, y: 0.17, z: -0.5, c: B, ...o }); });
    // jupe de plates
    for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8 * TAU; a.push(sin(t) * 0.62, 1.08, cos(t) * 0.56, 0, t); a.rbox(0.44, 0.56, 0.1, 0.04, { rx: -0.22, c: i % 2 ? RF : R }); a.box(0.46, 0.09, 0.12, { y: -0.25, z: 0.06, rx: -0.22, c: B }); a.pop(); }
    a.loft([[1.18, 0.66, 0.58, 0, 0, 2.4], [1.5, 0.72, 0.62, 0, 0, 2.4], [1.95, 0.92, 0.7, 0, 0.02, 2.6], [2.22, 0.74, 0.56, 0, 0.06, 2.4], [2.36, 0.36, 0.34, 0, 0.04]], 14, { c: R });
    a.loft([[1.24, 0.72, 0.64, 0, 0, 2.4], [1.42, 0.75, 0.66, 0, 0, 2.4]], 14, { c: '#5b3524', capA: true }); a.rbox(0.36, 0.28, 0.14, 0.05, { y: 1.33, z: -0.66, c: B }); oeil(a, 0, 1.33, -0.75, 0.075, '#ffb02e');
    a.push(0, 1.86, -0.72, 0.12); ecusson(a, 0.33, true); a.pop();
    // épaulières à pointes
    a.deux(() => { epauliere(a, 0.98, 2.02, 0.02, 0.56, -0.5, R, B, { plus: () => { for (const [x, z, h] of [[0.0, 0, 0.75], [0.45, -0.32, 0.6], [0.45, 0.32, 0.6]]) pointe(a, x, 0.5 - x * 0.45, z, 0.17, h, { rz: -x * 1.4, rx: z * 1.0, c: '#c9d2de' }); } }); a.loft([[-0.3, 0.42, 0.42], [0.1, 0.44, 0.44]], 8, { x: 1.14, y: 1.68, z: 0, rz: -0.35, c: RF, capA: false, capB: false }); });
    // heaume de bélier
    a.push(0, 2.5, -0.12);
    a.loft([[-0.28, 0.3, 0.3, 0, 0.04], [0, 0.38, 0.42, 0, 0, 2.4], [0.24, 0.37, 0.42, 0, 0.02, 2.2], [0.42, 0.24, 0.28, 0, 0.06], [0.5, 0, 0, 0, 0.08]], 10, { c: R });
    a.loft([[-0.2, 0.15, 0.1, 0, -0.52, 2.6], [-0.06, 0.22, 0.2, 0, -0.42, 2.6], [0.2, 0.22, 0.24, 0, -0.28, 2.4], [0.36, 0.14, 0.14, 0, -0.26]], 8, { c: B }); // chanfrein
    a.deux(() => { a.box(0.27, 0.15, 0.1, { x: 0.23, y: 0.08, z: -0.345, rz: 0.16, ry: -0.62, c: '#140a10' }); a.box(0.2, 0.06, 0.1, { x: 0.235, y: 0.075, z: -0.365, rz: 0.24, ry: -0.62, c: '#ffc22e', ...vif(2.2) }); a.rbox(0.34, 0.08, 0.14, 0.03, { x: 0.24, y: 0.18, z: -0.36, rz: 0.3, ry: -0.6, c: RF }); a.box(0.08, 0.05, 0.05, { x: 0.08, y: -0.13, z: -0.61, c: '#3a1a12' });
      corne(a, [[0.28, 0.28, 0.02], [0.58, 0.46, 0.12], [0.86, 0.24, 0.12], [0.86, -0.1, -0.06], [0.62, -0.22, -0.24], [0.5, -0.04, -0.34], [0.62, 0.1, -0.38]], 0.21, 6, 12, '#f0dfb4', { bout: '#8a5a2c' }); });
    a.plaque([[-0.42, 0.18], [-0.3, 0.6], [0.02, 0.72], [0.38, 0.6], [0.62, 0.26], [0.56, -0.1], [0.4, 0.22], [0.2, 0.42], [-0.2, 0.4]], 0.15, 0.03, { ry: -PI / 2, z: 0.05, y: 0.06, c: '#ff3b30', paint: (k, i) => k.multiplyScalar(0.8 + 0.4 * h1(round(i.z * 9))) }); a.pop();
    cape(a, { w0: 0.72, w1: 1.15, y0: 2.2, y1: 0.18, z0: 0.62, z1: 1.05, c: '#b5162a', ourlet: B, n: 8, m: 4 });
    // bras droit et masse-bélier
    a.setPart(3); a.tube([[1.02, 1.9, 0], [1.28, 1.52, -0.06], [1.2, 1.26, -0.46]], [0.24, 0.22, 0.2], 7, { seg: 3, c: '#4a2f2a' }); a.tube([[1.29, 1.48, -0.1], [1.19, 1.24, -0.5]], [0.29, 0.24], 8, { seg: 1, c: R }); a.tube([[1.29, 1.5, -0.06], [1.27, 1.42, -0.18]], 0.31, 8, { seg: 1, c: B });
    poing(a, 1.18, 1.22, -0.62, 0.36, F, { rx: 0.2 });
    a.push(1.18, 1.22, -0.64, -0.24, 0, -0.1); a.tour([[0.075, -0.95], [0.075, 1.45]], 7, { c: '#7a4a26' }); a.tour([[0.1, -1.05], [0.13, -0.98], [0.1, -0.88]], 7, { c: B, capA: true }); a.tour([[0.09, 0.6], [0.12, 0.65], [0.09, 0.7]], 7, { c: B });
    a.push(0, 1.55, 0); a.tourz([[0.3, -0.62], [0.35, -0.3], [0.35, 0.3], [0.3, 0.5]], 10, { c: '#9a5f30', capA: true, cos: 0.5, paint: (k, i) => k.multiplyScalar(0.8 + 0.4 * h1(round(i.u * 12) * 3.1)) }); for (const z of [0.46, 0.02, -0.4]) a.tourz([[0.33, 0], [0.385, 0.0], [0.385, 0.13], [0.33, 0.13]], 10, { z, c: '#7b879e' });
    a.loft([[0.0, 0.32, 0.3, 0, 0, 2.6], [0.3, 0.3, 0.3, 0, 0, 2.6], [0.56, 0.2, 0.19, 0, -0.05, 2.6], [0.72, 0.14, 0.12, 0, -0.08, 2.6]], 8, { rx: -PI / 2, z: -0.48, c: B }); a.deux(() => { corne(a, [[0.2, 0.2, -0.62], [0.44, 0.3, -0.55], [0.56, 0.06, -0.6], [0.44, -0.16, -0.76], [0.32, -0.02, -0.86]], 0.12, 5, 7, '#e9eef5'); a.box(0.09, 0.05, 0.05, { x: 0.17, y: 0.12, z: -0.98, c: '#4a1810' }); }); a.pop(); a.pop();
    // bras gauche et pavois
    a.tube([[-1.02, 1.9, 0], [-1.26, 1.5, -0.1], [-1.05, 1.3, -0.52]], [0.24, 0.22, 0.2], 7, { seg: 3, c: '#4a2f2a' }); a.tube([[-1.27, 1.48, -0.12], [-1.06, 1.3, -0.5]], [0.29, 0.24], 8, { seg: 1, c: R });
    a.push(-1.12, 1.28, -0.66, 0.06, 0.24, 0.04); a.loft([[-0.06, 0.62, 0.86, 0, 0, 3], [0.03, 0.66, 0.9, 0, 0, 3], [0.09, 0.6, 0.84, 0, 0, 3]], 12, { rx: -PI / 2, c: B, capB: false }); a.loft([[0.06, 0.57, 0.8, 0, 0, 3], [0.13, 0.5, 0.72, 0, 0, 3], [0.21, 0, 0]], 12, { rx: -PI / 2, c: R, cos: 0.4 });
    a.push(0, 0.08, -0.13); ecusson(a, 0.4, true); a.pop(); for (const [x, y] of [[0.42, 0.62], [-0.42, 0.62], [0.42, -0.62], [-0.42, -0.62]]) { a.push(x, y, -0.09, -PI / 2); a.rivet(0.06, { c: '#fff0c0' }); a.pop(); } a.pop();
    return { hip: 1.15, epaule: [1.95, 0], dos: [2.2, 0.5], cape: true };
  },

  // Tréant : tronc noueux à visage braisé, ramure, griffes d'épines
  sylve(a) {
    const E = '#8e633d', EF = '#5e3d26', V1 = '#3f7a2e', V2 = '#5f9a38', RG = '#c4312f';
    const ecorce = (k, i) => { const j = round(i.u * 12) % 12; if (j % 2) k.multiplyScalar(0.55); k.multiplyScalar(0.86 + 0.28 * h1(j * 3.1 + round(i.t * 9) * 5.7)); if (i.ny > 0.45) vers(k, '#6f9440', 0.6); };
    const nerf = (u) => 1 + (round(u * 12) % 2 ? -0.13 : 0.06);
    // jambes racines
    a.deux((s) => { const o = { part: s > 0 ? 2 : 1 }; a.tube([[0.44, 1.35, 0.05], [0.62, 0.85, 0], [0.66, 0.35, -0.02], [0.7, 0.08, -0.04]], [0.42, 0.36, 0.33, 0.44], 12, { seg: 5, c: E, prof: nerf, paint: ecorce, ...o });
      for (const [x, z] of [[0.66, -0.85], [1.15, -0.5], [1.2, 0.35], [0.5, 0.65]]) a.tube([[0.7, 0.24, -0.04], [L3(0.7, x, 0.6), 0.16, z * 0.6], [x, 0.02, z]], [0.2, 0.15, 0.02], 5, { seg: 3, c: EF, capA: false, ...o }); });
    // tronc
    a.tube([[0, 1.0, 0.1], [0, 1.5, 0.08], [0.02, 2.05, 0], [0, 2.5, -0.02], [0, 2.95, 0.05], [0.0, 3.2, 0.08]], [0.62, 0.72, 0.88, 0.84, 0.66, 0.4], 24, { seg: 8, c: E, prof: (u) => 1 + 0.07 * cos(u * TAU * 12) + 0.05 * sin(u * TAU * 3 + 1), paint: (k, i) => { const j = round(i.u * 24) % 24; k.multiplyScalar(j % 2 ? 0.5 : 0.95 + 0.2 * h1(j)); if (i.ny > 0.5) vers(k, '#6f9440', 0.7); } });
    // visage : arcades, yeux, nez, gueule braisée
    a.deux(() => { a.sph(0.24, 7, 5, { x: 0.33, y: 2.5, z: -0.74, sz: 0.5, c: '#1c0f0a', shade: [1, 1] }); oeil(a, 0.32, 2.49, -0.86, 0.125, '#ffb52e'); a.tube([[0.06, 2.55, -0.94], [0.34, 2.72, -0.96], [0.68, 2.98, -0.72]], [0.09, 0.14, 0.02], 5, { seg: 4, c: EF });
      for (let i = 0; i < 3; i++) pointe(a, 0.12 + i * 0.17, 1.82 + i * 0.045, -0.93 + i * 0.05, 0.065, 0.2, { rx: 0.1, c: '#e8d9b0', n: 4 }); for (let i = 0; i < 3; i++) pointe(a, 0.1 + i * 0.16, 2.12 + i * 0.03, -0.96 + i * 0.06, 0.06, -0.17, { c: '#e8d9b0' }); });
    a.loft([[-0.2, 0.3, 0.12], [-0.02, 0.56, 0.16, 0, 0.02], [0.18, 0.64, 0.16, 0, 0.06], [0.24, 0.5, 0.1, 0, 0.06]], 10, { y: 1.94, z: -0.78, c: '#ff7a1e', ...vif(1.7), paint: (k, i) => { if (abs(i.t - 0.5) > 0.4) k.multiplyScalar(0.2); } });
    a.tube([[0, 2.66, -0.88], [0.03, 2.42, -1.08], [0, 2.24, -1.2]], [0.08, 0.14, 0.07], 5, { seg: 3, c: E });
    // barbe de mousse
    for (let i = 0; i < 13; i++) { const u = i / 12 * 2 - 1, L = 0.75 - u * u * 0.35 + 0.18 * h1(i); a.loft([[0, 0.12, 0.08], [-L * 0.4, 0.13, 0.08], [-L, 0, 0]], 4, { x: u * 0.68, y: 1.86 + u * u * 0.3, z: -0.9 + u * u * 0.36, rx: -0.08, rz: u * 0.22, c: mix(V1, V2, h1(i * 3)), cos: 0.95, capA: false, paint: (k, q) => { if (q.t > 0.6) vers(k, '#a9c94a', 0.6); } }); }
    // ramure
    a.deux((s) => { a.tube([[0.3, 2.95, 0.05], [0.62, 3.25, 0.1], [1.0, 3.4, -0.05], [1.3, 3.85, -0.12]], [0.2, 0.17, 0.12, 0.02], 6, { seg: 6, c: EF }); a.tube([[0.72, 3.28, 0.08], [0.78, 3.62, 0.0], [0.62, 3.98, -0.1]], [0.12, 0.09, 0.01], 5, { seg: 3, c: EF }); a.tube([[1.0, 3.4, -0.04], [1.32, 3.35, -0.25], [1.62, 3.5, -0.42]], [0.1, 0.07, 0.01], 5, { seg: 3, c: EF });
      a.tube([[0.2, 3.05, 0.1], [0.26, 3.4, 0.16], [0.18, 3.75, 0.2]], [0.13, 0.09, 0.01], 5, { seg: 3, c: EF }); });
    const touffe = (x, y, z, r, c, p = 0) => { a.add(new THREE.IcosahedronGeometry(r, 1), { flat: true, x, y, z, c, bosse: r * 0.5, graine: x * 3 + y, vary: 0.3, sy: 0.75, part: p, shade: [0.55, 1.15] }); };
    for (const [x, y, z, r, c] of [[0.98, 2.98, 0.22, 0.46, V1], [-0.98, 2.98, 0.22, 0.48, V2], [0.4, 3.25, 0.38, 0.42, V2], [-0.42, 3.3, 0.36, 0.4, V1], [0, 2.75, 0.78, 0.55, V1], [0.62, 2.2, 0.72, 0.42, V2], [-0.62, 2.15, 0.72, 0.42, V1], [0.95, 3.38, 0.32, 0.27, '#d9822b'], [-0.92, 3.42, 0.3, 0.3, RG]]) touffe(x, y, z, r, c);
    // champignons
    for (const [x, y, z, s] of [[0.72, 2.92, -0.42, 1], [0.92, 2.78, -0.34, 0.7], [-0.7, 1.55, -0.52, 0.8]]) { a.tour([[0.05, -0.05], [0.04, 0.12]], 5, { x, y, z, s, c: '#f0e4c8' }); a.tour([[0.06, 0.1], [0.17, 0.1], [0.14, 0.2], [0, 0.26]], 7, { x, y, z, s, c: '#e33a2c', cos: 0.5 }); }
    // bras (branches), griffes d'épines, ronces
    a.setPart(3); a.deux((s) => {
      a.tube([[0.78, 2.55, 0.05], [1.36, 2.3, 0.05], [1.62, 1.6, -0.2], [1.5, 1.05, -0.62]], [0.32, 0.26, 0.24, 0.3], 12, { seg: 7, c: E, prof: nerf, paint: ecorce });
      a.sph(0.33, 7, 5, { x: 1.48, y: 0.98, z: -0.7, c: EF });
      for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.2; a.tube([[1.48 + u * 0.7, 1.0, -0.86], [1.46 + u * 1.7, 0.84, -1.2], [1.42 + u * 1.9, 0.42, -1.36]], [0.115, 0.1, 0], 5, { seg: 4, c: EF, capA: false, paint: (k, q) => { if (q.t > 0.55) vers(k, '#e8453a', (q.t - 0.5) * 2.4); } }); }
      a.tube([[1.2, 0.92, -0.7], [1.04, 0.74, -0.95], [1.1, 0.46, -1.08]], [0.11, 0.09, 0], 5, { seg: 3, c: EF, capA: false, paint: (k, q) => { if (q.t > 0.55) vers(k, '#e8453a', (q.t - 0.5) * 2.4); } });
      const rp = []; for (let i = 0; i <= 8; i++) { const t = i / 8, an = t * TAU * 1.7 + 1, bx = L3(1.05, 1.62, min(1, t * 1.5)) - max(0, t - 0.7) * 0.3, by = L3(2.5, 1.2, t), bz = L3(0.05, -0.5, t * t); rp.push([bx + cos(an) * 0.31, by + sin(an) * 0.1, bz + sin(an) * 0.33]); } a.tube(rp, 0.05, 4, { seg: 14, c: '#8f1f2c' });
      for (let i = 1; i < 8; i++) { const p = rp[i]; pointe(a, p[0], p[1], p[2], 0.05, 0.24, { rz: -0.9 * (p[0] > 1.4 ? 1 : -1), rx: p[2] > -0.1 ? 0.6 : -0.9, n: 3, c: '#ff5a4a' }); }
      for (const [x, y, z] of [[1.5, 2.4, 0.05], [1.2, 2.58, 0.05], [1.76, 1.9, -0.05]]) pointe(a, x, y - 0.04, z, 0.1, 0.42, { rz: -0.55, n: 5, c: EF, bout: '#ff5a4a' }); });
    return { hip: 1.3, epaule: [2.5, 0.05], dos: [2.6, 0.5] };
  },

  // Ver géant dressé hors du sable, gueule ronde cerclée de crocs
  ver(a) {
    const C = '#c98a4a', CF = '#8a3a26', V0 = '#f0d3a0';
    a.loft([[-0.02, 1.55, 1.45, 0, 0.35], [0.12, 1.32, 1.2, 0, 0.35], [0.3, 1.02, 0.92, 0.02, 0.35], [0.36, 0.7, 0.7, 0, 0.35]], 16, { c: '#e2bb78', rough: 0.09, cos: 0.4, capA: false, capB: false });
    for (let i = 0; i < 9; i++) { const t = i * 0.7 + 0.3, r = 1.12 + 0.3 * h1(i); a.ico(0.1 + 0.13 * h1(i * 3), 0, { x: cos(t) * r, y: 0.1, z: 0.35 + sin(t) * r * 0.9, rx: i, c: mix('#b98a58', '#8e6844', h1(i * 7)) }); }
    // corps annelé : u = 0 sur le dos, 0.5 sous le ventre
    const S = 11, ann = (t) => { const f = t * S, q = f - floor(f + 1e-6); return (0.78 - 0.16 * sin(min(1, t * 1.25) * PI) + 0.06 * t) * (q < 0.02 && t < 0.99 ? 0.9 : 1.03 - q * 0.08); };
    const pts = [[0, -0.15, 0.4], [0, 0.7, 0.75], [0, 1.55, 0.82], [0, 2.25, 0.45], [0, 2.46, -0.2], [0, 2.36, -0.85]], crv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    a.tube(pts, ann, 16, { seg: S * 2, c: C, up: [0, 0, 1], cos: 0.72, capA: false, capB: false, paint: (k, i) => { const d = abs(((i.u + 0.5) % 1) - 0.5) * 2; const j = round(i.t * S * 2); vers(k, d < 0.55 ? CF : V0, d < 0.55 ? 0.85 : (d - 0.55) * 2.2); k.multiplyScalar(j % 2 ? 1.08 : 0.62); if (d < 0.3 && j % 2) vers(k, '#d8653a', 0.35); } });
    // épines dorsales et crochets latéraux
    const T = new THREE.Vector3(), p = new THREE.Vector3(); for (let i = 1; i < S; i++) { const t = (i + 0.45) / S, h = 0.32 + 0.3 * sin(t * PI); crv.getPoint(t, p); crv.getTangent(t, T); const r = ann(t), ny = -T.z, nz = T.y; // (ny, nz) : direction du dos
      a.push(0, p.y + ny * r * 0.93, p.z + nz * r * 0.93, Math.atan2(nz, ny)); a.loft([[-0.05, 0.1, 0.17], [h, 0, 0, 0, 0.16]], 4, { c: '#6b2418', cos: 0.95, capA: false, paint: (k, q) => { if (q.t > 0.5) vers(k, '#ffb45a', 0.8); } }); a.pop();
      if (i > 1) a.deux(() => { corne(a, [[r * 0.93, p.y, p.z], [r + 0.2, p.y - 0.03, p.z - 0.08], [r + 0.26, p.y - 0.22, p.z - 0.26]], 0.085, 4, 3, '#5c2016', { stries: 0, bout: '#f5d9a0' }); }); }
    // gueule
    a.push(0, 2.355, -0.9, 0, 0, 0); a.push(0, 0, 0, Math.atan2(-0.97, -0.17)); // axe y local = sortie de la gueule (avant, un peu bas)
    a.loft([[-0.32, 0.84, 0.84], [-0.1, 0.96, 0.96], [0.1, 0.94, 0.94], [0.22, 0.84, 0.84], [0.2, 0.66, 0.66], [0.02, 0.56, 0.56], [-0.32, 0.4, 0.4], [-0.55, 0.0, 0.0]], 16, { capA: false, capB: false, cos: 0.5, c: '#a8452c', paint: (k, i) => { if (i.t > 0.95) k.set('#ffd05a').multiplyScalar(2); else if (i.t > 0.8) k.set('#ff5a1e').multiplyScalar(1.5); else if (i.t > 0.66) k.set('#c22a1e'); else if (i.t > 0.35) vers(k, V0, 0.6); else if (i.t < 0.1) k.multiplyScalar(0.6); } });
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.push(cos(t) * 0.74, 0.17, sin(t) * 0.74, 0, -t, 0.85); a.loft([[0, 0.055, 0.07], [0.34, 0, 0]], 4, { c: '#fff3d6', cos: 0.95, capA: false }); a.pop(); }
    for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12 * TAU; a.push(cos(t) * 0.54, 0.0, sin(t) * 0.54, 0, -t, 0.95); a.loft([[0, 0.05, 0.06], [0.25, 0, 0]], 4, { c: '#ffe0ae', cos: 0.95, capA: false }); a.pop(); }
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * TAU, q = (r, y) => [cos(t) * r, y, sin(t) * r]; corne(a, [q(0.8, 0), q(1.16, 0.26), q(1.12, 0.66), q(0.72, 0.92)], 0.17, 6, 6, '#7a2c1c', { stries: 0, bout: '#ffe3ae' }); }
    a.pop(); a.pop();
    a.deux(() => { for (const [x, y, z, r] of [[0.56, 2.98, -0.62, 0.1], [0.76, 2.7, -0.58, 0.08], [0.3, 3.14, -0.58, 0.075]]) { a.sph(r * 1.5, 6, 4, { x, y, z, c: '#4a1810' }); oeil(a, x * 1.05, y + 0.03, z - r * 0.9, r, '#ffd23c'); } });
    // queue qui ressort
    a.tube([[1.0, -0.1, 1.15], [1.15, 0.5, 1.4], [1.0, 1.0, 1.75], [0.7, 1.2, 1.6]], [0.3, 0.26, 0.16, 0.0], 8, { seg: 10, c: C, cos: 0.6, prof: (u, t) => (round(t * 10) % 2 ? 1.1 : 0.88), paint: (k, i) => { k.multiplyScalar(round(i.t * 10) % 2 ? 1 : 0.6); if (i.t > 0.75) vers(k, '#5c2016', 0.9); } });
    return { hip: 0.5, epaule: [2, 0], dos: [2, 0.6] };
  },

  // Yéti couronné, dos hérissé de glace, massue de givre
  yeti(a) {
    const F0 = '#f6fbff', F1 = '#cfe2f4', PO = '#6d92bd', PF = '#4a6b94', GL = '#7fe0ff', OR = P.laiton;
    // mèche de fourrure : pyramide plate qui tombe
    let sd = 1; const meche = (x, y, z, nx, nz, L, w, o = {}) => { sd++; const t = Math.atan2(nx, nz); a.push(x, y, z, 0, t, 0); a.loft([[0.06, w * 0.5, w * 0.3, 0, -0.03], [-L * 0.35, w * 0.55, w * 0.32, 0, 0.05], [-L, 0, 0, (h1(sd) - 0.5) * w * 0.6, 0.06]], 4, { rx: -(o.pli ?? 0.3), c: mix(F0, F1, h1(sd * 3) * 0.6), cos: 0.95, capA: false, capB: false, paint: (k, i) => { k.multiplyScalar(i.t > 0.9 ? 1.12 : i.t < 0.1 ? 0.86 : 1); } }); a.pop(); };
    const couronne = (cx, y, cz, rx, rz, n, L, w, o = {}) => { for (let i = 0; i < n; i++) { const t = (i + (o.d || 0)) / n * TAU; if (o.avant && -cos(t) > o.avant) continue; meche(cx + sin(t) * rx, y + (h1(i + y * 9) - 0.5) * 0.1, cz + cos(t) * rz, sin(t) * rz, cos(t) * rx, L * (0.8 + 0.4 * h1(i * 7 + y)), w, o); } };
    a.deux((s) => { const o = { part: s > 0 ? 2 : 1 }; a.setPart(o.part); a.loft([[0.16, 0.3, 0.32, 0.6, 0], [0.6, 0.4, 0.42, 0.6, 0.05], [1.2, 0.46, 0.46, 0.5, 0.1]], 9, { c: F1 }); couronne(0.6, 0.72, 0.03, 0.4, 0.42, 8, 0.5, 0.36);
      a.rbox(0.66, 0.24, 0.92, 0.1, { x: 0.64, y: 0.12, z: -0.16, c: PO, top: [0.85, 0.85] }); for (let i = 0; i < 3; i++) a.loft([[0, 0.09, 0.08], [0.24, 0, 0]], 4, { x: 0.44 + i * 0.2, y: 0.1, z: -0.58, rx: -PI / 2 - 0.15, c: '#22334a', cos: 0.9, capA: false }); a.setPart(0); });
    // tronc voûté
    a.loft([[0.95, 0.72, 0.62, 0, 0.12], [1.35, 0.96, 0.82, 0, 0.12], [1.9, 1.08, 0.88, 0, 0.12], [2.5, 1.16, 0.8, 0, 0.2], [2.95, 0.86, 0.62, 0, 0.18], [3.12, 0.4, 0.4, 0, 0.12]], 14, { c: F0, paint: (k, i) => { if (i.nz < -0.5 && i.y < 2.4 && abs(i.x) < 0.75) vers(k, PO, 0.8); } });
    a.deux(() => { a.sph(0.42, 8, 5, { x: 0.38, y: 2.16, z: -0.52, sz: 0.5, sy: 0.7, c: PO }); a.sph(0.24, 6, 4, { x: 0.2, y: 1.62, z: -0.66, sz: 0.4, sy: 1.1, c: PO }); });
    couronne(0, 2.75, 0.18, 0.98, 0.68, 16, 0.62, 0.5, { avant: 0.8, pli: 0.5 }); couronne(0, 2.2, 0.14, 1.1, 0.86, 16, 0.62, 0.52, { avant: 0.55, d: 0.5 }); couronne(0, 1.65, 0.12, 1.04, 0.87, 16, 0.6, 0.5, { avant: 0.55 });
    // ceinture et pagne carmin
    a.loft([[1.02, 0.9, 0.78, 0, 0.12], [1.2, 0.97, 0.85, 0, 0.12]], 14, { c: '#5b3524' }); a.push(0, 1.12, -0.74, -PI / 2); a.tour([[0.24, 0], [0.26, 0.06], [0.18, 0.12], [0, 0.14]], 10, { c: OR }); a.pop(); oeil(a, 0, 1.12, -0.89, 0.08, GL);
    a.drap([[[-0.34, 1.05, -0.68], [0, 1.05, -0.76], [0.34, 1.05, -0.68]], [[-0.36, 0.52, -0.69], [0, 0.36, -0.81], [0.36, 0.52, -0.69]]], { c: P.carmin }); a.drap([[[-0.37, 0.53, -0.7], [0, 0.37, -0.82], [0.37, 0.53, -0.7]], [[-0.35, 0.42, -0.67], [0, 0.24, -0.79], [0.35, 0.42, -0.67]]], { c: OR });
    // glace sur le dos
    for (const [x, y, z, r, h, rx, rz] of [[0, 2.85, 0.62, 0.24, 1.25, 0.6, 0], [0.45, 2.75, 0.55, 0.2, 1.0, 0.6, -0.45], [-0.45, 2.75, 0.55, 0.2, 1.05, 0.6, 0.45], [0.82, 2.6, 0.35, 0.16, 0.75, 0.4, -0.75], [-0.82, 2.6, 0.35, 0.16, 0.7, 0.4, 0.75], [0.2, 2.35, 0.9, 0.18, 0.8, 1.1, -0.15], [-0.25, 2.3, 0.9, 0.17, 0.75, 1.1, 0.2]]) a.loft([[-0.15, r * 0.7, r * 0.7], [h * 0.5, r, r], [h, 0, 0]], 5, { x, y, z, rx, rz, c: GL, cos: 0.95, capA: false, shade: [1, 1], paint: (k, i) => k.multiplyScalar(0.8 + i.t * 0.75) });
    // tête
    a.push(0, 2.86, -0.52); a.loft([[-0.38, 0.32, 0.26, 0, -0.1, 2.4], [-0.1, 0.46, 0.4, 0, -0.06, 2.4], [0.2, 0.44, 0.42, 0, 0, 2.4], [0.46, 0.3, 0.3, 0, 0.06], [0.58, 0, 0, 0, 0.08]], 10, { c: PO }); a.rbox(0.8, 0.18, 0.26, 0.07, { y: 0.17, z: -0.38, rx: 0.15, c: PF }); a.rbox(0.26, 0.2, 0.2, 0.07, { y: -0.03, z: -0.47, c: PF, top: [0.6, 0.8] });
    a.deux(() => { a.box(0.24, 0.13, 0.06, { x: 0.2, y: 0.05, z: -0.4, rz: 0.2, c: '#152238' }); a.box(0.17, 0.06, 0.06, { x: 0.2, y: 0.045, z: -0.425, rz: 0.25, c: '#9ff4ff', ...vif(2.2) }); corne(a, [[0.34, 0.28, 0.02], [0.72, 0.36, 0.0], [0.94, 0.62, -0.14], [0.86, 0.92, -0.3]], 0.16, 7, 9, '#6f86a3', { bout: '#e6fbff' }); corne(a, [[0.21, -0.3, -0.42], [0.27, -0.12, -0.56], [0.24, 0.06, -0.58]], 0.06, 5, 3, '#fff6e0', { stries: 0 }); });
    a.rbox(0.56, 0.17, 0.26, 0.06, { y: -0.27, z: -0.36, c: '#241423' }); for (let i = 0; i < 5; i++) a.box(0.07, 0.08, 0.05, { x: -0.18 + i * 0.09, y: -0.2, z: -0.49, c: '#fff6e0' }); a.rbox(0.62, 0.15, 0.3, 0.06, { y: -0.39, z: -0.36, c: PO });
    for (let i = 0; i < 7; i++) { const u = i / 6 * 2 - 1; meche(u * 0.36, -0.36, -0.34 + u * u * 0.24, u * 0.6, -1, 0.44 - u * u * 0.12, 0.2, { pli: 0.15 }); }
    a.tour([[0.4, 0], [0.43, 0.02], [0.43, 0.13], [0.4, 0.15], [0.37, 0.13]], 12, { y: 0.4, z: 0.05, rx: -0.12, c: OR }); for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + PI; a.push(sin(t) * 0.42, 0.5, cos(t) * 0.42 + 0.05, 0, t); a.loft([[0, 0.12, 0.03], [0.3 + (i === 0 ? 0.14 : 0), 0, 0]], 4, { rx: 0.1, c: OR, cos: 0.95 }); if (i % 2 === 0) a.add(new THREE.OctahedronGeometry(0.06), { flat: true, y: 0.02, z: 0.04, c: i ? P.carmin : GL, ...vif(1.5) }); a.pop(); } a.pop();
    // bras énormes
    a.setPart(3); a.deux(() => { a.tube([[0.95, 2.6, 0.12], [1.5, 2.15, 0.05], [1.62, 1.45, -0.25], [1.5, 0.92, -0.62]], [0.46, 0.4, 0.36, 0.32], 9, { seg: 6, c: F0 });
      couronne(1.12, 2.66, 0.12, 0.44, 0.46, 9, 0.6, 0.42, { pli: 0.6 }); couronne(1.5, 2.12, 0.04, 0.4, 0.4, 9, 0.6, 0.4); couronne(1.62, 1.55, -0.2, 0.38, 0.38, 9, 0.62, 0.38); a.tube([[1.53, 1.02, -0.54], [1.5, 0.88, -0.66]], [0.36, 0.34], 9, { seg: 1, c: OR }); });
    poing(a, 1.5, 0.72, -0.78, 0.56, PO, { rx: -0.35, c2: PF }); poing(a, -1.5, 0.72, -0.78, 0.56, PO, { rx: -0.35, c2: PF, pouce: 1 });
    // massue de givre (main droite)
    a.push(1.5, 0.74, -0.84, -0.42, 0.0, -0.2); a.tour([[0.1, -0.55], [0.12, 0.7]], 7, { c: '#7a4a2a', capA: true }); a.tour([[0.13, 0.5], [0.17, 0.55], [0.17, 0.68], [0.13, 0.72]], 8, { c: OR });
    a.loft([[0.62, 0.16, 0.16], [0.9, 0.34, 0.34], [1.5, 0.38, 0.38], [1.95, 0, 0]], 6, { c: GL, cos: 0.95, shade: [1, 1], paint: (k, i) => k.multiplyScalar(0.8 + i.t * 0.6) }); for (let i = 0; i < 7; i++) { const t = i * 2.3; a.push(sin(t) * 0.24, 1.0 + (i % 3) * 0.24, cos(t) * 0.24, 0, t); a.loft([[0, 0.12, 0.12], [0.42, 0, 0]], 4, { rx: 1.1, c: '#c9f6ff', cos: 0.95, capA: false, shade: [1.2, 1.2] }); a.pop(); } a.pop();
    return { hip: 1.15, epaule: [2.55, 0.1], dos: [2.6, 0.5], ao: 0.5, mini: 0.68 };
  },

  // Cinq têtes sur un corps de basalte fissuré de lave
  hydre(a) {
    const RO = '#5a4c56', RC = '#85707a', LA = '#ff6a1a', LJ = '#ffc23c';
    const roc = (k, i) => k.multiplyScalar(0.78 + 0.45 * h1(round(i.x * 6) + round(i.y * 6) * 3.3 + round(i.z * 6) * 7.1));
    // écailles : dalles sombres sur un corps incandescent
    const dalle = (x, y, z, nx, ny, nz, w, h) => { const l = Math.hypot(nx, ny, nz), pit = Math.acos(ny / l), yaw = Math.atan2(nx, nz); a.push(x, y, z, 0, yaw, 0); a.push(0, 0, 0, pit); a.loft([[-0.05, w, h, 0, 0, 3], [0.12, w * 0.74, h * 0.74, 0, 0.02, 3]], 6, { c: mix(RO, RC, h1(x * 7 + z * 3)), cos: 0.85, capA: false, paint: roc }); a.pop(); a.pop(); };
    a.tube([[0, 1.05, -1.0], [0, 1.08, -0.9], [0, 1.12, -0.4], [0, 1.15, 0.3], [0, 0.9, 1.0], [0.25, 0.5, 1.6], [0.8, 0.3, 1.95], [1.4, 0.35, 1.9]], [0.45, 0.78, 0.95, 1.02, 0.72, 0.4, 0.22, 0.04], 11, { seg: 12, c: LA, shade: [1.25, 1.25], paint: (k, i) => { if (i.ny < -0.35) vers(k, '#5a1a10', 0.85); else if (i.t > 0.58 && round(i.t * 12) % 2) k.set(RO); else if (h1(round(i.x * 5) + round(i.z * 5) * 3) > 0.5) vers(k, LJ, 0.5); } });
    for (let j = 0; j < 5; j++) { const z = -0.58 + j * 0.4, rr = [0.82, 0.96, 1.02, 0.96, 0.74][j], cy = [1.1, 1.13, 1.15, 1.07, 0.9][j]; const nD = 6; for (let i = 0; i < nD; i++) { const t = (i - (nD - 1) / 2 + (j % 2 ? 0.25 : -0.25)) * 0.56; dalle(sin(t) * rr, cy + cos(t) * rr, z, sin(t), cos(t), 0.05, 0.27, 0.2); } if (j) pointe(a, 0, cy + rr + 0.04, z + 0.1, 0.13, 0.46 - abs(j - 3) * 0.05, { rx: 0.5, c: '#322a35', bout: LA }); }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - (j % 2); i++) { const az = (i - (j % 2 ? 1 : 1.5)) * 0.46, el = 0.62 - j * 0.52, X = sin(az) * cos(el), Y = sin(el), Z = -cos(az) * cos(el); dalle(X * 1.0, 1.08 + Y * 0.9, -0.42 + Z * 0.74, X, Y, Z, 0.22, 0.175); } // plastron
    for (let i = 0; i < 6; i++) { const t = i / 5; const x = [0.12, 0.3, 0.55, 0.85, 1.1, 1.3][i], z = [1.35, 1.6, 1.8, 1.92, 1.94, 1.9][i], y = [0.98, 0.76, 0.6, 0.5, 0.46, 0.42][i]; pointe(a, x, y - 0.1, z, 0.15 - t * 0.07, 0.34 - t * 0.12, { rx: 0.4, c: RO, bout: LA }); }
    // quatre pattes trapues (diagonales alternées)
    for (const [sx, z, part] of [[1, -0.45, 2], [-1, -0.45, 1], [1, 0.75, 1], [-1, 0.75, 2]]) { const x = sx * 0.95; a.setPart(part); a.tube([[sx * 0.62, 1.0, z], [x, 0.78, z - 0.02], [x * 1.05, 0.2, z - 0.05]], [0.42, 0.36, 0.28], 8, { seg: 3, c: RO, cos: 0.7, paint: roc }); a.tube([[x * 1.02, 0.36, z - 0.03], [x * 1.03, 0.29, z - 0.03]], 0.315, 8, { seg: 1, c: LA, ...vif(1.5) }); a.rbox(0.62, 0.24, 0.66, 0.09, { x: x * 1.05, y: 0.12, z: z - 0.12, c: RO, top: [0.8, 0.8] }); for (let i = 0; i < 3; i++) a.loft([[0, 0.08, 0.08], [0.26, 0, 0]], 4, { x: x * 1.05 + (i - 1) * 0.19, y: 0.09, z: z - 0.4, rx: -PI / 2 - 0.1, c: '#f2d9b0', cos: 0.95, capA: false }); dalle(x * 1.18, 0.75, z, sx, 0.35, -0.1, 0.24, 0.24); }
    // cous et têtes
    a.setPart(3);
    const tete = (base, mid, haut, reg, s) => { const n = 7; a.tube([base, [L3(base[0], mid[0], 0.6), L3(base[1], mid[1], 0.5), mid[2] + 0.12], mid, haut], (t) => (0.34 - 0.13 * t) * s * (round(t * n * 2) % 2 ? 1.12 : 0.8), 7, { seg: n * 2, c: RO, cos: 0.75, capA: false, paint: (k, i) => { if (round(i.t * n * 2) % 2 === 0) k.set(LA).multiplyScalar(1.45); else { roc(k, i); if (i.nz < -0.5) vers(k, '#8a5a4a', 0.4); } } });
      a.push(haut[0], haut[1], haut[2], reg[0], reg[1], 0, s * 1.12); // tête : regarde vers -z
      a.loft([[-0.12, 0.2, 0.18, 0, 0.0, 2.4], [0.08, 0.31, 0.25, 0, 0.03, 2.4], [0.4, 0.24, 0.17, 0, 0.03, 2.6], [0.78, 0.17, 0.12, 0, 0.0, 2.8], [0.84, 0.1, 0.07, 0, -0.01, 2.8]], 8, { rx: -PI / 2, c: RC, paint: roc });
      a.loft([[-0.02, 0.2, 0.07, 0, -0.2, 2.6], [0.34, 0.19, 0.075, 0, -0.29, 2.6], [0.7, 0.1, 0.05, 0, -0.36, 2.6]], 6, { rx: -PI / 2, c: RO }); a.loft([[-0.05, 0.17, 0.1, 0, -0.12], [0.3, 0.17, 0.1, 0, -0.17], [0.52, 0.06, 0.04, 0, -0.18]], 6, { rx: -PI / 2, c: LJ, ...vif(1.8) });
      a.deux(() => { a.add(new THREE.OctahedronGeometry(0.085), { x: 0.21, y: 0.19, z: -0.31, sz: 1.5, sy: 0.75, rz: -0.6, c: LJ, ...vif(2.2) }); a.add(new THREE.OctahedronGeometry(0.035), { x: 0.07, y: 0.115, z: -0.78, sz: 1.5, c: LA, ...vif(2) }); a.box(0.09, 0.09, 0.34, { x: 0.15, y: 0.275, z: -0.25, rz: -0.35, ry: 0.12, c: '#322a35' }); corne(a, [[0.17, 0.2, 0.02], [0.32, 0.42, 0.24], [0.28, 0.62, 0.52]], 0.1, 4, 4, '#2c2530', { stries: 0, bout: LA }); for (let i = 0; i < 1; i++) a.loft([[0, 0.045, 0.045], [-0.19, 0, 0]], 3, { capA: false, x: 0.15 - i * 0.02, y: -0.08, z: -0.74 + i * 0.22, c: '#fff1d0', cos: 0.95 }); a.loft([[0, 0.034, 0.034], [0.14, 0, 0]], 3, { x: 0.1, y: -0.3, z: -0.6, c: '#fff1d0', cos: 0.95 }); });
      pointe(a, 0, 0.24, -0.1, 0.075, 0.26, { rx: 0.6, c: '#322a35', bout: LA }); a.pop(); };
    tete([0, 1.9, 0.0], [0, 2.75, -0.1], [0, 3.22, -0.72], [-0.28, 0], 1.12);
    tete([0.32, 1.85, -0.05], [0.95, 2.35, -0.35], [0.98, 2.62, -1.05], [-0.22, -0.18], 0.96); tete([-0.32, 1.85, -0.05], [-0.95, 2.4, -0.35], [-0.98, 2.75, -1.0], [-0.22, 0.18], 0.96);
    tete([0.5, 1.75, -0.1], [1.5, 1.85, -0.6], [1.62, 1.72, -1.4], [-0.1, -0.35], 0.84); tete([-0.5, 1.75, -0.1], [-1.5, 1.78, -0.6], [-1.62, 1.6, -1.4], [-0.1, 0.35], 0.84);
    return { hip: 1.0, epaule: [1.95, 0], dos: [2, 0.3] };
  },

  // Reine crapaud : gueule immense, couronne, cape d'hermine, pustules d'acide
  crapaud(a) {
    const V0 = '#5f9a34', VF = '#356a28', JA = '#e6dc8a', AC = '#b6ff3a', OR = P.laiton;
    // corps large, ventre clair
    a.loft([[0.05, 1.15, 1.05, 0, 0.25], [0.35, 1.5, 1.35, 0, 0.2], [0.85, 1.62, 1.42, 0, 0.15], [1.3, 1.45, 1.3, 0, 0.1], [1.72, 1.12, 1.05, 0, 0.12], [2.0, 0.7, 0.72, 0, 0.1], [2.08, 0, 0, 0, 0.1]], 18, { c: V0, paint: (k, i) => { if (i.nz < -0.2 && i.y < 1.0) vers(k, JA, min(1, (-0.2 - i.nz) * 3)); k.multiplyScalar(0.9 + 0.2 * h1(round(i.x * 5) + round(i.z * 5) * 3)); if (i.ny > 0.55 && h1(round(i.x * 4) * 5 + round(i.z * 4)) > 0.55) vers(k, VF, 0.6); } });
    // mâchoires : babine haute, gueule sombre, lèvre basse
    a.loft([[1.02, 1.24, 0.86, 0, -0.48, 2.4], [1.18, 1.36, 0.96, 0, -0.48, 2.4], [1.42, 1.26, 0.88, 0, -0.44, 2.3], [1.74, 0.86, 0.62, 0, -0.28], [1.86, 0.4, 0.3, 0, -0.18]], 16, { c: V0, paint: (k, i) => { if (i.t < 0.3) vers(k, '#8fbf4a', 0.6); } });
    a.loft([[0.8, 1.14, 0.8, 0, -0.42, 2.4], [1.04, 1.18, 0.84, 0, -0.44, 2.4]], 16, { c: '#5a0f24', capB: false, capA: false }); a.loft([[0.42, 0.86, 0.58, 0, -0.42], [0.66, 1.18, 0.84, 0, -0.46, 2.4], [0.84, 1.24, 0.9, 0, -0.48, 2.4], [0.9, 1.12, 0.78, 0, -0.46, 2.4]], 16, { c: '#d9cf7c', capA: false, capB: true, paint: (k, i) => { if (i.t > 0.6) vers(k, '#8fbf4a', 0.7); if (i.t > 0.99) k.set('#8a1a34'); } });
    // langue pendante
    a.tube([[0, 0.95, -0.9], [0.1, 0.98, -1.38], [0.2, 0.78, -1.62], [0.24, 0.4, -1.62], [0.32, 0.22, -1.78]], [0.2, 0.22, 0.2, 0.19, 0.08], 8, { seg: 8, plat: 1, c: '#ff6d8a', paint: (k, i) => k.multiplyScalar(0.85 + 0.25 * i.t) });
    a.deux(() => { for (let i = 0; i < 3; i++) a.loft([[0, 0.055, 0.055], [-0.17, 0, 0]], 4, { x: 0.35 + i * 0.27, y: 1.06, z: -1.28 + i * i * 0.085, c: '#fff3d0', cos: 0.95, capA: false }); a.sph(0.045, 5, 4, { x: 0.2, y: 1.52, z: -1.22, c: '#24451a' }); });
    // yeux de reine
    a.deux(() => { a.sph(0.4, 8, 6, { x: 0.68, y: 2.0, z: -0.48, c: V0 }); a.sph(0.35, 10, 7, { x: 0.71, y: 2.07, z: -0.66, c: '#ffc21e', ...vif(1.35) }); a.sph(0.13, 6, 5, { x: 0.725, y: 1.99, z: -0.97, sx: 0.6, sy: 1.15, sz: 0.4, c: '#140a10', shade: [1, 1] }); a.ico(0.05, 0, { x: 0.81, y: 2.05, z: -0.99, c: '#ffffff', ...LUM });
      a.push(0.7, 2.1, -0.6, 0.1, 0, -0.2); a.dome(0.42, 9, 3, { y: 0.04, c: '#c04a86', shade: [0.85, 1.1] }); a.tour([[0.38, 0.0], [0.45, 0.04], [0.4, 0.09]], 9, { c: '#8a2560' }); a.pop(); for (let i = 0; i < 3; i++) { const t = 0.35 + i * 0.4; a.loft([[-0.03, 0.045, 0.03], [0.27, 0, 0, 0.03]], 4, { x: 0.7 + sin(t) * 0.44, y: 2.1 - t * 0.07, z: -0.6 - cos(t) * 0.44, ry: PI - t, rx: 1.15, c: '#3a1530', capA: false }); } });
    // couronne
    a.push(0, 2.0, 0.0, -0.1); a.tour([[0.38, -0.06], [0.44, 0], [0.42, 0.14], [0.46, 0.2]], 14, { c: OR }); for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + PI, h = i === 0 ? 0.74 : 0.52; a.push(sin(t) * 0.44, 0.16, cos(t) * 0.44, 0, t); a.loft([[0, 0.17, 0.045], [h * 0.45, 0.1, 0.04], [h, 0, 0]], 4, { rx: 0.16, c: OR, cos: 0.95, capA: false }); a.add(new THREE.OctahedronGeometry(0.065), { flat: true, y: h + 0.02, z: h * 0.17, c: i % 2 ? '#fff0c0' : '#ff3b4e', ...vif(1.4) }); if (i % 2 === 0) a.add(new THREE.OctahedronGeometry(0.075), { flat: true, y: -0.06, z: 0.04, c: '#ff3b6e', ...vif(1.4) }); a.pop(); } a.dome(0.36, 10, 3, { y: 0.1, c: P.carminF }); a.pop();
    // col d'hermine, broche, cape
    for (let i = 0; i < 13; i++) { const t = (i / 12 - 0.5) * 4.4; a.sph(0.24, 6, 4, { x: sin(t) * 1.2, y: 1.52 - abs(t) * 0.12, z: 0.18 + cos(t) * 1.05, c: i % 3 === 1 ? '#3a3038' : '#fff7ea' }); }
    cape(a, { w0: 1.05, w1: 1.85, y0: 1.6, y1: 0.1, z0: 1.25, z1: 2.0, c: '#c2183a', ourlet: '#fff3df', n: 10, m: 4, plis: 4, amp: 0.12, bombe: 0.3 });
    // pustules d'acide
    for (const [x, y, z, r] of [[1.25, 1.4, -0.3, 0.17], [-1.3, 1.36, -0.2, 0.15], [1.48, 1.0, -0.42, 0.13], [-1.5, 0.95, -0.4, 0.16], [0.32, 1.86, -0.62, 0.09], [-0.3, 1.84, -0.66, 0.1], [1.5, 0.95, 0.35, 0.18], [-1.52, 1.0, 0.3, 0.14], [1.02, 1.58, 0.0, 0.11], [-1.06, 1.6, -0.05, 0.12]]) a.sph(r, 6, 4, { x, y, z, c: AC, shade: [0.75, 1.5] });
    // cuisses repliées (parts 1, 2) et mains palmées (part 3)
    a.deux((s) => { a.setPart(s > 0 ? 2 : 1); a.sph(0.68, 9, 6, { x: 1.42, y: 0.62, z: 0.52, sx: 0.72, sz: 1.02, sy: 0.95, c: VF }); a.tube([[1.55, 0.5, 0.9], [1.8, 0.2, 0.6], [1.78, 0.1, 0.2]], [0.3, 0.24, 0.16], 7, { seg: 3, c: VF }); for (let i = 0; i < 3; i++) a.tube([[1.78, 0.1, 0.25], [1.62 + i * 0.22, 0.07, -0.18 + abs(i - 1) * 0.1]], [0.13, 0.07], 5, { seg: 1, c: V0 }); for (let i = 0; i < 3; i++) a.ico(0.1, 0, { x: 1.62 + i * 0.22, y: 0.09, z: -0.22 + abs(i - 1) * 0.1, c: JA });
      a.setPart(3); a.tube([[1.05, 0.95, -0.55], [1.36, 0.62, -0.95], [1.12, 0.2, -1.2]], [0.32, 0.25, 0.2], 8, { seg: 5, c: V0 }); a.tour([[0.21, 0], [0.27, 0.03], [0.27, 0.12], [0.21, 0.15]], 9, { x: 1.16, y: 0.24, z: -1.16, rx: 0.3, rz: 0.3, c: OR }); for (let i = 0; i < 3; i++) { const x = 0.86 + i * 0.26, z = -1.62 + abs(i - 1) * 0.1; a.tube([[1.12, 0.14, -1.2], [x, 0.07, z]], [0.13, 0.07], 5, { seg: 1, c: V0 }); a.ico(0.105, 0, { x, y: 0.09, z, c: JA }); } a.setPart(0); });
    return { hip: 0.7, epaule: [0.9, -0.4], dos: [1.6, 1.0], cape: true };
  },

  // Automate géant : fourneau dans la poitrine, canon rotatif, pince, cheminées
  colosse(a) {
    const F = '#6a7488', FF = '#434c5e', R = '#cf1f2e', RF = '#8b1220', B = P.laiton, FE = '#ff8a24';
    const tole = (k, i) => k.multiplyScalar(0.9 + 0.2 * h1(round(i.x * 3) + round(i.y * 3) * 3.1 + round(i.z * 3) * 5.7));
    const riv = (x, y, z, rx, r = 0.05, rz = 0) => { a.push(x, y, z, rx, 0, rz); a.rivet(r, { c: '#d5dce6' }); a.pop(); };
    a.deux((s) => { a.setPart(s > 0 ? 2 : 1); a.rbox(0.92, 0.34, 1.3, 0.1, { x: 0.68, y: 0.17, z: -0.08, c: FF, top: [0.88, 0.84] }); a.rbox(0.82, 0.2, 0.36, 0.06, { x: 0.68, y: 0.26, z: -0.6, c: B }); a.rbox(0.64, 0.74, 0.72, 0.1, { x: 0.68, y: 0.66, z: 0.0, c: R, top: [1.12, 1.1], paint: tole }); a.rbox(0.72, 0.14, 0.8, 0.04, { x: 0.68, y: 0.42, z: 0, c: B });
      a.tour([[0.2, -0.44], [0.3, -0.4], [0.3, 0.4], [0.2, 0.44]], 12, { x: 0.68, y: 1.12, z: -0.02, rz: PI / 2, c: FF, capA: true, capB: true }); a.push(0.68, 1.12, -0.32, -PI / 2); a.tour([[0.2, 0], [0.2, 0.06], [0, 0.1]], 8, { c: B }); a.pop(); a.rbox(0.5, 0.56, 0.56, 0.08, { x: 0.62, y: 1.44, z: 0.02, c: F }); for (const x of [0.46, 0.9]) riv(x, 0.72, -0.37, -PI / 2, 0.055); a.tube([[0.98, 0.6, 0.2], [1.0, 1.3, 0.2]], 0.07, 6, { seg: 1, c: '#d5dce6' }); a.setPart(0); });
    a.rbox(1.35, 0.42, 0.95, 0.12, { y: 1.72, z: 0.02, c: FF }); a.rbox(0.5, 0.5, 0.2, 0.06, { y: 1.62, z: -0.46, c: B, top: [1.2, 1] });
    // tronc blindé
    a.loft([[1.86, 0.74, 0.58, 0, 0, 4], [2.2, 1.12, 0.84, 0, 0, 4], [3.0, 1.32, 0.96, 0, 0.02, 4], [3.42, 1.1, 0.8, 0, 0.06, 4], [3.52, 0.8, 0.6, 0, 0.06, 4]], 16, { c: R, cos: 0.8, paint: tole }); a.loft([[2.16, 1.14, 0.86, 0, 0, 4], [2.3, 1.2, 0.9, 0, 0, 4]], 16, { c: B }); a.loft([[3.02, 1.345, 0.985, 0, 0.02, 4], [3.14, 1.31, 0.96, 0, 0.03, 4]], 16, { c: B });
    // fourneau
    a.push(0, 2.62, -0.94); a.rbox(1.26, 0.66, 0.16, 0.1, { c: FF }); a.box(1.02, 0.46, 0.08, { z: -0.06, c: FE, shade: [2.2, 1.3] }); for (let i = 0; i < 6; i++) a.box(0.07, 0.52, 0.09, { x: -0.44 + i * 0.176, z: -0.11, c: '#2c313c' }); for (const x of [-0.57, 0.57]) for (const y of [-0.26, 0.26]) riv(x, y, -0.08, -PI / 2, 0.055); a.pop();
    a.push(0, 3.2, -0.95, -0.12); ecusson(a, 0.3, true); a.pop(); a.deux(() => { for (let i = 0; i < 4; i++) riv(0.5 + i * 0.19, 2.24, -0.86 + i * i * 0.022, -PI / 2, 0.05); a.rbox(0.42, 0.34, 0.08, 0.04, { x: 0.96, y: 2.62, z: -0.86, ry: -0.35, c: RF }); });
    // tête
    a.push(0, 3.72, -0.28); a.loft([[-0.22, 0.42, 0.4, 0, 0, 3], [0.1, 0.44, 0.44, 0, 0, 3], [0.34, 0.34, 0.36, 0, 0.02, 2.6], [0.5, 0, 0, 0, 0.04]], 12, { c: F }); a.rbox(0.66, 0.15, 0.14, 0.03, { y: 0.06, z: -0.38, c: '#14161d' }); a.box(0.54, 0.065, 0.05, { y: 0.06, z: -0.45, c: '#ffb52e', ...LUM }); a.rbox(0.5, 0.2, 0.2, 0.05, { y: -0.14, z: -0.36, c: B }); for (let i = 0; i < 4; i++) a.box(0.045, 0.14, 0.03, { x: -0.15 + i * 0.1, y: -0.14, z: -0.47, c: '#2c313c' });
      a.plaque([[-0.48, 0], [-0.4, 0.42], [0.1, 0.6], [0.5, 0.4], [0.5, 0.1], [0.1, 0.3]], 0.12, 0.03, { ry: -PI / 2, y: 0.2, z: 0.04, c: R }); a.deux(() => { a.tour([[0.16, 0], [0.16, 0.06], [0.08, 0.1], [0, 0.1]], 8, { x: 0.42, rz: -PI / 2, y: 0.04, c: B }); }); a.pop();
    // chaudière et cheminées
    a.tour([[0, 2.0], [0.62, 2.0], [0.72, 2.12], [0.72, 3.3], [0.6, 3.44], [0, 3.5]], 12, { z: 0.95, c: FF }); for (const y of [2.3, 3.1]) a.tour([[0.71, y], [0.76, y + 0.02], [0.76, y + 0.12], [0.71, y + 0.14]], 12, { z: 0.95, c: B });
    a.deux(() => { a.tour([[0.2, 3.2], [0.19, 4.05], [0.27, 4.12], [0.27, 4.36], [0.2, 4.36], [0.18, 4.25], [0, 4.24]], 10, { x: 0.62, z: 0.72, c: F, paint: (k, i) => { if (i.t > 0.8) k.set(FE).multiplyScalar(1.7); else if (i.t > 0.3 && i.t < 0.6) vers(k, B, 0.95); } }); });
    // épaules-tambours
    a.deux(() => { a.push(1.52, 3.05, 0.02, 0, 0, -0.22); a.tour([[0.4, -0.42], [0.56, -0.36], [0.6, -0.1], [0.6, 0.24], [0.48, 0.38], [0, 0.42]], 12, { rz: -PI / 2, c: R, paint: tole }); a.tour([[0.6, -0.06], [0.65, -0.03], [0.65, 0.1], [0.6, 0.13]], 12, { rz: -PI / 2, c: B }); a.push(0.42, 0, 0, 0, 0, -PI / 2); a.tour([[0.22, 0], [0.22, 0.07], [0, 0.12]], 8, { c: B }); a.pop(); for (const z of [-0.3, 0, 0.3]) pointe(a, 0.02, 0.56 - abs(z) * 0.3, z, 0.12, 0.42, { rx: z * 1.3, c: '#d5dce6' }); a.pop(); });
    a.setPart(3);
    // bras droit : canon rotatif
    a.tube([[1.6, 2.8, 0.02], [1.78, 2.2, 0.05]], [0.3, 0.27], 8, { seg: 1, c: FF }); a.push(1.78, 1.98, -0.1); a.tourz([[0.3, -0.5], [0.42, -0.42], [0.44, 0.1], [0.36, 0.2]], 12, { c: R, capA: true, paint: tole }); a.tourz([[0.44, -0.16], [0.48, -0.14], [0.48, 0.0], [0.44, 0.02]], 12, { c: B }); for (let i = 0; i < 5; i++) { const t = i / 5 * TAU + 0.3; a.tourz([[0.115, 0], [0.115, 0.85], [0.07, 0.85], [0.0, 0.7]], 6, { x: cos(t) * 0.22, y: sin(t) * 0.22, z: -0.1, c: F, paint: (k, q) => { if (q.t > 0.9) k.set(FE).multiplyScalar(1.4); } }); } for (const z of [-0.36, -0.78]) a.tourz([[0.3, 0], [0.38, 0.015], [0.38, 0.1], [0.3, 0.115]], 12, { z, c: B }); a.pop();
    // bras gauche : pince
    a.tube([[-1.6, 2.8, 0.02], [-1.8, 2.15, -0.05]], [0.3, 0.27], 8, { seg: 1, c: FF }); a.push(-1.8, 1.72, -0.22, 0.4); a.rbox(0.72, 0.86, 0.72, 0.12, { c: R, top: [0.86, 0.86], paint: tole }); a.rbox(0.8, 0.16, 0.8, 0.05, { y: -0.28, c: B }); a.tour([[0.34, -0.62], [0.34, -0.42]], 10, { c: FF, capA: true }); a.tube([[0.3, 0.4, 0.28], [0.3, -0.4, 0.28]], 0.06, 6, { seg: 1, c: '#d5dce6' });
      for (let i = 0; i < 3; i++) { const t = i / 3 * TAU + PI / 2 + PI / 3; a.push(0, -0.56, 0, 0, -t, 0); a.tube([[0.18, 0, 0], [0.5, -0.2, 0], [0.5, -0.62, 0], [0.18, -0.95, 0]], [0.15, 0.17, 0.14, 0], 4, { seg: 6, off: 0.5, cos: 0.8, c: '#9aa5b6', paint: (k, q) => { if (q.t > 0.8) vers(k, '#ffffff', 0.5); } }); a.pop(); } oeil(a, 0, -0.64, 0, 0.13, FE); a.pop();
    return { hip: 1.5, epaule: [2.95, 0], dos: [3, 0.9] };
  },

  // Griffon d'orage : grandes ailes ardoise, tête d'aigle, éclairs
  griffon(a) {
    const AR = '#66748f', AF = '#3c4764', BL = '#f3efe6', FA = '#b98a52', OR = P.laiton, EC = '#8fe9ff';
    let sd = 3; const plume = (x, y, z, rx, ry, rz, L, w, c, bout, o = {}) => { a.push(x, y, z, rx, ry, rz); a.loft([[0, w * 0.35, 0.02], [L * 0.45, w * 0.52, 0.032], [L * 0.82, w * 0.42, 0.024], [L, 0, 0, w * 0.12]], 4, { c, cos: 0.93, capA: false, capB: false, paint: (k, i) => { k.multiplyScalar(0.86 + 0.25 * h1(++sd)); if (bout && i.t > 0.6) vers(k, bout, o.f ?? 0.9); }, ...o }); a.pop(); };
    // corps : avant plumé, arrière léonin
    a.tube([[0, 1.36, 1.42], [0, 1.38, 1.22], [0, 1.42, 0.8], [0, 1.42, 0.2], [0, 1.6, -0.4], [0, 2.05, -0.72], [0, 2.42, -0.86]], [0.06, 0.36, 0.5, 0.48, 0.58, 0.44, 0.34], 12, { seg: 12, c: FA, paint: (k, i) => { vers(k, AR, (i.t - 0.35) * 4); if (i.ny < -0.2) vers(k, BL, 0.35); } });
    // jabot blanc
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const u = (i - 2.5 + (j % 2) * 0.5) / 2.5, y = 2.2 - j * 0.24; plume(u * (0.31 + j * 0.05), y, -1.17 + u * u * 0.24 + j * 0.05, PI + 0.1, 0, u * 0.3, 0.44, 0.27, mix(BL, '#c9d2e4', h1(i + j * 7) * 0.7), '#ffffff', { f: 0.5 }); }
    // plastron carmin
    a.push(0, 1.4, -1.06, -0.2); a.loft([[-0.32, 0.12, 0.06, 0, 0.12], [-0.1, 0.36, 0.14, 0, 0.1, 2.6], [0.16, 0.4, 0.14, 0, 0.06, 2.6]], 10, { c: P.carmin }); a.loft([[0.13, 0.43, 0.17, 0, 0.06, 2.6], [0.21, 0.42, 0.16, 0, 0.06, 2.6]], 10, { c: OR }); a.add(new THREE.OctahedronGeometry(0.1), { flat: true, y: 0.02, z: -0.09, c: EC, ...vif(1.6) }); a.pop();
    // tête d'aigle
    a.push(0, 2.62, -0.98); a.loft([[-0.32, 0.36, 0.36, 0, 0.12], [0, 0.36, 0.42, 0, 0, 2.3], [0.24, 0.27, 0.34, 0, 0.0], [0.38, 0, 0, 0, 0.04]], 10, { c: BL });
    a.loft([[-0.02, 0.2, 0.19, 0, 0.02, 2.4], [0.24, 0.15, 0.17, 0, 0.02, 2.4], [0.46, 0.08, 0.11, 0, -0.08], [0.56, 0, 0, 0, -0.26]], 8, { rx: -PI / 2, z: -0.32, c: '#ffb41e', paint: (k, i) => { if (i.t > 0.7) vers(k, '#8a4a10', 0.55); } }); a.loft([[0, 0.14, 0.05, 0, -0.17], [0.2, 0.1, 0.05, 0, -0.22], [0.36, 0, 0, 0, -0.24]], 6, { rx: -PI / 2, z: -0.3, c: '#e0901a' });
    a.deux(() => { oeil(a, 0.27, 0.08, -0.27, 0.07, '#ffe04a'); a.rbox(0.12, 0.07, 0.34, 0.03, { x: 0.24, y: 0.17, z: -0.26, ry: 0.2, rz: -0.3, c: AF }); plume(0.2, 0.2, 0.05, 0.9, 0, -0.45, 0.62, 0.2, AR, OR); plume(0.1, 0.26, 0.0, 0.75, 0, -0.16, 0.7, 0.2, AF, EC); plume(0.28, 0.05, 0.16, 1.3, 0, -0.6, 0.55, 0.22, AR, AF); }); a.pop();
    // ailes déployées : trois rangs de plumes
    a.setPart(5); a.deux(() => { const os = [[0.38, 1.95, -0.2], [1.1, 2.5, -0.05], [1.85, 2.72, -0.12], [2.3, 2.98, -0.02]]; a.tube(os, [0.2, 0.17, 0.12, 0.04], 7, { seg: 7, c: AR, capB: true });
      const crv = new THREE.CatmullRomCurve3(os.map((p) => new THREE.Vector3(...p))), q = new THREE.Vector3();
      const rang = (n, t0, t1, L0, L1, w, dz, dy, c, bout, a0, a1, pli) => { for (let i = 0; i < n; i++) { const t = L3(t0, t1, i / (n - 1)); crv.getPoint(t, q); const an = L3(a0, a1, (i / (n - 1)) ** 1.2), L = L3(L0, L1, sin(min(1, i / (n - 1) * 1.15) * PI / 2)); plume(q.x, q.y + dy, q.z + dz, pli, 0.1, an, L, w, c, bout); } };
      rang(11, 0.12, 1, 1.25, 1.75, 0.36, 0.08, -0.02, AF, '#dfe8f5', PI + 0.1, 1.9 * PI - 0.65 - PI / 2 + 0.05 + PI * 0.06 - 0.35, 0.28);
      rang(9, 0.08, 0.95, 0.85, 1.05, 0.34, 0.0, 0.02, AR, OR, PI + 0.05, PI * 1.28, 0.2); rang(8, 0.05, 0.92, 0.5, 0.55, 0.3, -0.08, 0.05, '#7486a8', BL, PI, PI * 1.24, 0.12);
      // nervures d'éclair
      a.tube([[0.6, 2.18, -0.34], [0.95, 2.16, -0.3], [1.02, 2.42, -0.3], [1.5, 2.36, -0.3], [1.58, 2.62, -0.3], [2.1, 2.72, -0.2]], 0.035, 4, { seg: 10, c: EC, ...vif(1.9) }); });
    // serres avant (part 3), pattes arrière (1, 2)
    a.deux((s) => { a.setPart(3); a.tube([[0.34, 1.35, -0.55], [0.48, 0.95, -0.72], [0.46, 0.5, -0.98]], [0.24, 0.17, 0.1], 7, { seg: 3, c: AR }); a.tube([[0.46, 0.56, -0.95], [0.46, 0.24, -1.02]], [0.1, 0.09], 6, { seg: 1, c: OR }); for (const [dx, dz] of [[-0.16, -0.24], [0.02, -0.32], [0.2, -0.22], [0.02, 0.24]]) a.tube([[0.46, 0.26, -1.02], [0.46 + dx * 0.8, 0.2, -1.02 + dz * 0.9], [0.46 + dx * 1.15, 0.0, -1.02 + dz * 1.35]], [0.08, 0.065, 0], 5, { seg: 3, c: OR, capA: false, paint: (k, i) => { if (i.t > 0.6) vers(k, '#2a1c14', 0.9); } });
      a.setPart(s > 0 ? 2 : 1); a.sph(0.4, 8, 6, { x: 0.36, y: 1.16, z: 0.85, sx: 0.65, sy: 1.1, c: FA }); a.tube([[0.4, 0.95, 0.9], [0.44, 0.6, 1.1], [0.42, 0.22, 0.92]], [0.22, 0.14, 0.11], 7, { seg: 4, c: FA }); a.rbox(0.3, 0.18, 0.42, 0.07, { x: 0.42, y: 0.12, z: 0.8, c: '#a57543' }); for (let i = 0; i < 3; i++) a.loft([[0, 0.04, 0.04], [0.14, 0, 0]], 3, { x: 0.33 + i * 0.09, y: 0.08, z: 0.6, rx: -PI / 2 - 0.3, c: '#2a1c14' }); a.setPart(0); });
    // queue-éclair
    a.tube([[0, 1.42, 1.25], [0.1, 1.3, 1.65], [0.35, 1.65, 2.0], [0.3, 2.1, 2.05]], [0.11, 0.08, 0.07, 0.06], 6, { seg: 6, c: FA }); a.plaque([[-0.05, 0], [0.22, 0.3], [0.08, 0.3], [0.26, 0.74], [-0.16, 0.24], [0.0, 0.24]], 0.09, 0.02, { x: 0.28, y: 2.05, z: 2.05, ry: 0.4, c: EC, ...vif(1.8) });
    return { hip: 1.15, epaule: [1.4, -0.55], dos: [2.0, -0.15], wings: true };
  },

  // Impératrice liche : robe en lambeaux, col en éventail, faux d'âmes
  liche(a) {
    const RO = '#6a1430', RN = '#3a1024', OR = P.laiton, AM = '#4dffc0', OS = '#efe6cc';
    // robe
    const N = 24, robe = (k, i) => { const j = round(i.u * N) % 2; if (j) k.multiplyScalar(0.62); if (i.t < 0.02) vers(k, AM, 0.45); else if (i.t < 0.15 && i.t > 0.08) k.set(OR).multiplyScalar(j ? 0.6 : 1); };
    a.tube([[0, 0.02, 0.18], [0, 0.22, 0.16], [0, 0.42, 0.12], [0, 0.95, 0.05], [0, 1.45, 0], [0, 1.85, 0]], [1.22, 1.14, 1.04, 0.72, 0.42, 0.33], N, { seg: 8, up: [1, 0, 0], c: RO, cos: 0.5, prof: (u, t) => 1 + (round(u * N) % 2 ? -0.09 : 0.05) * (1 - t) + (t < 0.02 ? (h1(round(u * N)) - 0.5) * 0.22 : 0), paint: robe, capA: false });
    a.tube([[0, 0.1, 0.17], [0, 0.03, 0.17]], [0.95, 0.6], 9, { seg: 1, up: [1, 0, 0], c: AM, ...vif(1.6), capA: false }); // lueur sous l'ourlet
    // tablier d'or gravé
    a.drap([[[-0.2, 1.72, -0.36], [0, 1.72, -0.42], [0.2, 1.72, -0.36]], [[-0.27, 1.2, -0.58], [0, 1.2, -0.66], [0.27, 1.2, -0.58]], [[-0.34, 0.6, -0.92], [0, 0.58, -1.0], [0.34, 0.6, -0.92]], [[-0.3, 0.28, -1.1], [0, 0.08, -1.2], [0.3, 0.28, -1.1]]], { c: '#efe0b4', paint: (k, i) => { if (i.u < 0.01 || i.u > 0.99) k.set(OR); } }); for (let i = 0; i < 3; i++) a.add(new THREE.OctahedronGeometry(0.085 + i * 0.02), { flat: true, y: 1.4 - i * 0.42, z: -0.6 - i * 0.2, sz: 0.5, c: AM, ...vif(1.6) });
    // buste : corset, cage thoracique, coeur d'âme
    a.loft([[1.62, 0.38, 0.33], [1.82, 0.35, 0.3], [1.98, 0.42, 0.34]], 12, { c: OR }); a.loft([[1.95, 0.3, 0.2, 0, 0.06], [2.5, 0.36, 0.2, 0, 0.1], [2.62, 0.2, 0.16, 0, 0.08]], 10, { c: '#22101c' }); a.sph(0.15, 8, 6, { y: 2.22, z: -0.2, c: AM, ...LUM });
    for (let j = 0; j < 4; j++) a.deux(() => { const y = 2.06 + j * 0.14, r = 0.34 + j * 0.03 - (j === 3 ? 0.04 : 0); a.tube([[0.05, y - 0.03, -0.34 - j * 0.01], [r * 0.7, y, -0.3], [r, y + 0.05, -0.04], [r * 0.7, y + 0.08, 0.22]], 0.04, 4, { seg: 4, c: OS }); }); a.rbox(0.09, 0.56, 0.07, 0.025, { y: 2.26, z: -0.36, c: OS });
    // épaulières-crânes
    a.deux(() => { epauliere(a, 0.56, 2.52, 0.05, 0.36, -0.42, RN, OR, { n: 9 }); crane(a, 0.66, 2.64, -0.24, 0.2, { ry: -0.35, oeil: AM, n: 7, c: OS }); for (let i = 0; i < 3; i++) pointe(a, 0.6 + i * 0.14, 2.72 - i * 0.07, 0.08, 0.055, 0.5 - i * 0.08, { rz: -0.3 - i * 0.35, rx: 0.2, c: OR }); });
    // col en éventail
    { const rows = [[0.36, 2.5, 0.2], [0.66, 2.86, 0.4], [0.98, 3.12, 0.5]].map(([r, y, z], j) => Array.from({ length: 11 }, (_, i) => { const t = (i / 10 - 0.5) * 2.7, p = j === 2 && i % 2 === 0 ? 1.14 : 1; return [sin(t) * r * p, y + (cos(t) - 0.4) * r * 0.62 * p, z - (1 - cos(t)) * r * 0.55]; })); a.drap(rows, { c: '#b3183a', cb: '#b3183a', paint: (k, i) => { if (i.t > 0.99) k.set(OR); else if (round(i.u * 10) % 2) k.multiplyScalar(0.62); } }); }
    // tête et couronne
    a.tour([[0.1, 2.55], [0.09, 2.86]], 6, { z: 0.02, c: OS }); crane(a, 0, 3.0, -0.1, 0.32, { oeil: AM, n: 10, c: OS, bouche: 0.1 }); a.push(0, 3.2, -0.06, -0.08); a.tour([[0.25, -0.05], [0.29, 0], [0.27, 0.1], [0.3, 0.14]], 12, { c: OR }); for (let i = 0; i < 9; i++) { const t = i / 9 * TAU + PI, h = i === 0 ? 0.62 : i % 2 ? 0.34 : 0.46; a.push(sin(t) * 0.285, 0.1, cos(t) * 0.285, 0, t); a.loft([[0, 0.085, 0.03], [h, 0, 0]], 4, { rx: 0.2, c: OR, cos: 0.95, capA: false }); a.pop(); } a.add(new THREE.OctahedronGeometry(0.085), { flat: true, y: 0.1, z: -0.31, sy: 1.4, c: AM, ...LUM }); a.pop();
    cape(a, { w0: 0.55, w1: 1.35, y0: 2.55, y1: 0.12, z0: 0.42, z1: 1.35, c: RN, ourlet: AM, n: 12, m: 4, plis: 4, amp: 0.12, dents: 0.16 });
    // bras d'os et manches
    a.setPart(3); const bras = (s, coude, main) => { a.tube([[s * 0.55, 2.42, 0], coude], 0.06, 5, { seg: 1, c: OS }); a.tube([coude, main], [0.055, 0.045], 5, { seg: 1, c: OS }); const m = [L3(coude[0], main[0], 0.62), L3(coude[1], main[1], 0.62), L3(coude[2], main[2], 0.62)]; a.tube([[s * 0.52, 2.5, 0.02], coude, m], [0.17, 0.2, 0.36], 10, { seg: 4, c: RO, cos: 0.4, capB: false, paint: (k, i) => { if (i.t > 0.99) k.set(OR); else if (round(i.u * 10) % 2) k.multiplyScalar(0.72); } }); a.tube([[L3(coude[0], main[0], 0.6), L3(coude[1], main[1], 0.6), L3(coude[2], main[2], 0.6)], [L3(coude[0], main[0], 0.3), L3(coude[1], main[1], 0.3), L3(coude[2], main[2], 0.3)]], [0.34, 0.1], 10, { seg: 1, c: '#2a0c1a', capA: false });
      for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.055; a.tube([main, [main[0] + u, main[1] + (s < 0 ? 0.1 : 0.02), main[2] - 0.1], [main[0] + u * 1.8, main[1] + (s < 0 ? 0.24 : -0.05), main[2] - 0.12]], [0.03, 0.026, 0.012], 4, { seg: 2, c: OS }); } };
    bras(1, [0.95, 1.95, -0.05], [1.12, 1.8, -0.62]); bras(-1, [-0.98, 2.0, -0.05], [-1.12, 2.14, -0.62]);
    // faux d'âmes
    a.push(1.12, 1.78, -0.68, -0.12, 0, -0.08); a.tube([[0, -1.55, 0], [0.03, -0.5, 0], [-0.03, 0.6, 0], [0, 1.62, 0]], 0.05, 6, { seg: 6, c: '#4a2b22' }); for (const y of [-1.5, -0.2, 0.25, 1.3]) a.tour([[0.05, y - 0.05], [0.08, y - 0.03], [0.08, y + 0.03], [0.05, y + 0.05]], 7, { c: OR }); a.add(new THREE.OctahedronGeometry(0.17), { flat: true, y: 1.8, sy: 1.5, c: AM, ...LUM }); a.deux(() => a.tube([[0.03, 1.5, 0], [0.24, 1.72, 0], [0.12, 2.04, 0]], [0.045, 0.04, 0], 5, { seg: 4, c: OR }));
      { const rows = []; for (let i = 0; i <= 8; i++) { const t = i / 8, an = 1.2 + t * 1.75, r = 1.0, w = 0.2 * (1 - t) ** 0.7 + 0.0, cx = -0.12, cy = 0.62, V = (rr, z) => new THREE.Vector3(cx + cos(an) * rr, cy + sin(an) * rr, z); rows.push([[r, 0], [r - w * 0.7, 0.03 * (1 - t)], [r - w * 1.7, 0], [r - w * 0.7, -0.03 * (1 - t)]].map(([rr, z]) => V(rr, z).toArray())); }
        a.drapLame(rows, { c: '#d8f5ea', paint: (k, i) => { if (i.u > 0.45 && i.u < 0.55) k.set(AM).multiplyScalar(1.6); } }); } a.pop();
    // flamme d'âme dans la main gauche
    a.loft([[0, 0.05, 0.05], [0.14, 0.15, 0.15], [0.34, 0.1, 0.1, 0.03], [0.62, 0, 0, -0.03]], 7, { x: -1.16, y: 2.36, z: -0.76, c: AM, cos: 0.4, ...vif(1.7) }); a.setPart(0);
    // âmes errantes
    for (const [x, y, z, s] of [[-0.95, 0.75, -0.95, 0.15], [1.05, 0.6, -0.7, 0.13], [-1.2, 1.35, 0.3, 0.12]]) { a.loft([[-0.6, 0.62, 0.62], [0.2, 0.8, 0.8], [0.7, 0.5, 0.5], [2.2, 0, 0, 0.3, 0.5]], 6, { x, y, z, s, rx: 0.5, c: '#a8ffe0', cos: 0.3, ...vif(1.25) }); for (const e of [-0.3, 0.3]) a.add(new THREE.OctahedronGeometry(0.2), { x: x + e * s, y: y + 0.12 * s, z: z - 0.85 * s, s, c: '#0c2a24', shade: [1, 1] }); }
    return { hip: 1.0, epaule: [2.45, 0], dos: [2.5, 0.4], cape: true };
  },

  // Empereur : armure noire et carmin, auréole d'épées, espadon de braise
  empereur(a) {
    const N0 = '#5f5864', NF = '#433c48', R = '#e0202f', RF = '#a01424', B = P.laiton, BR = '#ff7a22';
    // auréole d'épées
    a.push(0, 2.75, 0.62); for (let i = 0; i < 9; i++) { const t = (i - 4) * 0.36, L = 1.5 - abs(i - 4) * 0.05; a.push(sin(t) * 0.55, cos(t) * 0.55, 0, 0.1, 0, -t); a.box(0.36, 0.09, 0.12, { c: B }); lame(a, L * 0.86, 0.105, 0.04, i % 2 ? '#c6d0de' : '#eef3fa', { paint: (k, q) => { if (q.t > 0.9) vers(k, '#ff5a3a', 0.65); } }); a.pop(); }
    { a.tour([[0.5, -0.05], [0.62, -0.04], [0.62, 0.04], [0.5, 0.05]].reverse(), 12, { rx: -PI / 2, c: B }); } a.pop();
    // jambes
    a.deux((s) => { a.setPart(s > 0 ? 2 : 1); a.loft([[0.6, 0.29, 0.31, 0.5, 0.02], [1.0, 0.36, 0.38, 0.5, 0], [1.6, 0.4, 0.42, 0.42, 0]], 8, { c: NF }); a.loft([[0.18, 0.31, 0.34, 0.54, 0.02, 3], [0.5, 0.34, 0.37, 0.53, 0, 3], [0.94, 0.4, 0.43, 0.52, -0.02, 3]], 9, { c: N0 }); a.loft([[0.92, 0.42, 0.45, 0.52, -0.02, 3], [1.02, 0.41, 0.44, 0.52, -0.02, 3]], 9, { c: B });
      a.push(0.53, 1.02, -0.4, -PI / 2); a.tour([[0.24, 0], [0, 0.16]], 7, { c: R }); a.pop(); 
      a.rbox(0.62, 0.28, 1.0, 0.1, { x: 0.56, y: 0.14, z: -0.14, c: N0, top: [0.86, 0.8] }); a.rbox(0.5, 0.16, 0.26, 0.05, { x: 0.56, y: 0.2, z: -0.56, c: B }); a.setPart(0); });
    // jupe de guerre
    for (let i = 0; i < 7; i++) { const t = (i + 0.0) / 7 * TAU; a.push(sin(t) * 0.7, 1.42, cos(t) * 0.62, 0, t); a.rbox(0.58, 0.78, 0.11, 0.04, { rx: -0.24, c: i % 2 ? R : N0, top: [0.82, 1] }); a.box(0.6, 0.1, 0.13, { y: -0.36, z: 0.09, rx: -0.24, c: B }); a.pop(); }
    a.drap([[[-0.26, 1.72, -0.68], [0, 1.72, -0.74], [0.26, 1.72, -0.68]], [[-0.29, 1.2, -0.86], [0, 1.2, -0.94], [0.29, 1.2, -0.86]], [[-0.3, 0.72, -0.92], [0, 0.52, -1.02], [0.3, 0.72, -0.92]]], { c: R }); a.drap([[[-0.36, 1.7, -0.64], [0, 1.7, -0.7], [0.36, 1.7, -0.64]], [[-0.4, 0.62, -0.88], [0, 0.4, -0.98], [0.4, 0.62, -0.88]]], { c: B });
    // buste
    a.loft([[1.6, 0.7, 0.6, 0, 0, 2.6], [1.9, 0.72, 0.6, 0, 0, 2.6], [2.5, 1.02, 0.76, 0, 0.02, 2.8], [2.85, 0.86, 0.64, 0, 0.06, 2.6], [3.02, 0.42, 0.4, 0, 0.04]], 12, { c: N0 }); a.loft([[1.64, 0.77, 0.67, 0, 0, 2.6], [1.84, 0.78, 0.67, 0, 0, 2.6]], 12, { c: B, capA: false }); a.push(0, 1.74, -0.66, -PI / 2); a.tour([[0.26, 0], [0.28, 0.1], [0.16, 0.14], [0, 0.2]], 8, { c: B, paint: (k, i) => { if (i.t > 0.6) k.set(BR).multiplyScalar(1.7); } }); a.pop();
    a.loft([[2.02, 0.2, 0.1], [2.3, 0.56, 0.18, 0, 0.02, 2.4], [2.72, 0.66, 0.2, 0, 0.06, 2.4], [2.84, 0.5, 0.14, 0, 0.1]], 10, { z: -0.7, c: R }); a.push(0, 2.45, -0.92); a.add(new THREE.OctahedronGeometry(0.2), { flat: true, sy: 1.35, sz: 0.55, c: BR, ...LUM }); a.tour([[0.2, -0.03], [0.27, -0.04], [0.27, 0.04], [0.2, 0.03]], 10, { rx: PI / 2, sz: 1.3, c: B }); a.pop(); a.deux(() => a.tube([[0.2, 2.52, -0.92], [0.45, 2.68, -0.88], [0.7, 2.62, -0.72]], [0.055, 0.05, 0.01], 4, { seg: 3, c: B }));
    // épaulières à gueule de dragon
    a.deux(() => { epauliere(a, 1.18, 2.68, 0.02, 0.68, -0.38, N0, B, { n: 11, plus: () => { for (const [x, z, h] of [[-0.1, 0.1, 0.85], [0.35, 0.0, 0.95], [0.68, 0.0, 0.75]]) corne(a, [[x, 0.42 - x * x * 0.4, z], [x + 0.18, 0.42 + h * 0.5, z + 0.06], [x + 0.12, 0.42 + h, z + 0.16]], 0.18, 5, 3, R, { stries: 0, bout: '#ffd27a' }); a.push(0.05, 0.12, -0.98, -0.2, 0, 0.1); a.plaque([[-0.34, 0.16], [0, 0.34], [0.34, 0.16], [0.18, -0.22], [0, -0.4], [-0.18, -0.22]], 0.16, 0.05, { c: R }); a.add(new THREE.OctahedronGeometry(0.11), { flat: true, z: -0.08, y: 0.02, c: '#ffc22e', ...vif(1.9) }); a.pop(); } }); a.loft([[-0.42, 0.44, 0.46], [0.1, 0.5, 0.52]], 7, { x: 1.34, y: 2.3, z: 0, rz: -0.3, c: RF, capA: false, capB: false }); });
    // heaume couronné
    a.push(0, 3.36, -0.16); a.loft([[-0.36, 0.3, 0.3, 0, 0.02], [-0.05, 0.38, 0.42, 0, 0, 2.5], [0.26, 0.37, 0.42, 0, 0.02, 2.3], [0.48, 0.2, 0.24, 0, 0.06], [0.56, 0, 0, 0, 0.08]], 10, { c: N0 });
    a.rbox(0.6, 0.2, 0.16, 0.05, { y: 0.08, z: -0.36, c: '#120c14' }); a.loft([[-0.52, 0, 0, 0, -0.36], [-0.3, 0.2, 0.1, 0, -0.38, 3], [-0.02, 0.3, 0.12, 0, -0.36, 3]], 8, { c: NF, cos: 0.8 }); for (let i = 0; i < 3; i++) a.box(0.26 - i * 0.05, 0.03, 0.05, { y: -0.12 - i * 0.09, z: -0.49 + i * 0.01, c: '#ff6a1e', ...vif(1.5) }); // mentonnière ajourée
    a.loft([[-0.1, 0.02, 0.05, 0, -0.42], [0.1, 0.05, 0.08, 0, -0.42], [0.34, 0.09, 0.08, 0, -0.38]], 4, { c: B, cos: 0.9 }); // nasal
    a.deux(() => { a.box(0.23, 0.075, 0.06, { x: 0.17, y: 0.07, z: -0.44, rz: 0.24, ry: -0.2, c: BR, ...vif(2.3) }); a.rbox(0.34, 0.07, 0.12, 0.03, { x: 0.18, y: 0.18, z: -0.42, rz: 0.26, ry: -0.2, c: B }); a.plaque([[0, 0.1], [0.3, 0.06], [0.24, -0.34], [0.02, -0.5]], 0.08, 0.02, { x: 0.2, y: -0.04, z: -0.38, ry: -0.85, c: R }); corne(a, [[0.3, 0.26, 0], [0.7, 0.32, 0.02], [0.92, 0.66, -0.06], [0.78, 1.1, -0.2]], 0.18, 6, 8, NF, { stries: 0, bout: '#ff5a2a' }); });
    a.tour([[0.37, 0], [0.42, 0.02], [0.42, 0.12], [0.37, 0.14]], 14, { y: 0.24, z: 0.02, rx: -0.12, sz: 1.08, c: B }); for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + PI, h = i ? 0.3 : 0.52; a.push(sin(t) * 0.41, 0.33, cos(t) * 0.44 + 0.02, 0, t); a.loft([[0, 0.12, 0.035], [h, 0, 0]], 4, { rx: 0.12, c: B, cos: 0.95 }); a.pop(); } a.add(new THREE.OctahedronGeometry(0.09), { flat: true, y: 0.36, z: -0.46, sy: 1.3, c: '#ff3040', ...vif(1.8) }); a.pop();
    cape(a, { w0: 1.0, w1: 1.75, y0: 2.8, y1: 0.12, z0: 0.72, z1: 1.55, c: '#c0142a', ourlet: B, n: 10, m: 4, plis: 4, amp: 0.13 });
    // espadon de braise (main droite)
    a.setPart(3); a.tube([[1.2, 2.45, 0], [1.55, 1.95, -0.05], [1.45, 1.7, -0.62]], [0.28, 0.26, 0.23], 8, { seg: 4, c: NF }); a.tube([[1.56, 1.94, -0.1], [1.45, 1.7, -0.62]], [0.35, 0.28], 9, { seg: 1, c: N0 }); a.tube([[1.565, 1.96, -0.04], [1.54, 1.9, -0.2]], 0.37, 9, { seg: 1, c: B }); poing(a, 1.44, 1.66, -0.76, 0.42, NF, { rx: 0.2 });
    a.push(1.44, 1.66, -0.8, -0.35, 0, -0.16); a.tour([[0.075, -0.55], [0.075, 0.35]], 7, { c: RF }); a.ico(0.15, 0, { y: -0.62, c: B }); a.rbox(0.92, 0.15, 0.2, 0.05, { y: 0.4, c: B }); a.deux(() => corne(a, [[0.42, 0.4, 0], [0.62, 0.5, 0], [0.64, 0.74, 0]], 0.1, 5, 3, B, { stries: 0 })); a.add(new THREE.OctahedronGeometry(0.14), { flat: true, y: 0.42, z: -0.08, c: BR, ...LUM });
      a.loft([[0.46, 0.2, 0.07], [0.8, 0.26, 0.075], [1.9, 0.22, 0.06], [2.5, 0, 0]], 4, { c: '#4a4f63', cos: 0.95, paint: (k, i) => { if (i.u < 0.01 || i.u > 0.99 || abs(i.u - 0.5) < 0.01) k.set(BR).multiplyScalar(1.9); } }); for (let i = 0; i < 3; i++) a.add(new THREE.OctahedronGeometry(0.075), { flat: true, y: 0.95 + i * 0.36, sz: 1.25, c: '#ffd23c', ...LUM }); a.pop();
    // main gauche : globe de feu
    a.tube([[-1.2, 2.45, 0], [-1.58, 1.98, -0.05], [-1.42, 1.95, -0.66]], [0.28, 0.26, 0.23], 8, { seg: 4, c: NF }); a.tube([[-1.58, 1.98, -0.1], [-1.42, 1.94, -0.64]], [0.35, 0.28], 9, { seg: 1, c: N0 }); a.tube([[-1.59, 1.99, -0.04], [-1.55, 1.98, -0.2]], 0.37, 9, { seg: 1, c: B });
    a.push(-1.4, 1.96, -0.86); a.rbox(0.4, 0.16, 0.44, 0.06, { c: NF }); for (let i = 0; i < 4; i++) a.tube([[(i - 1.5) * 0.12, 0, -0.18], [(i - 1.5) * 0.16, 0.1, -0.36], [(i - 1.5) * 0.17, 0.32, -0.38]], [0.06, 0.055, 0.02], 5, { seg: 3, c: N0 }); a.tube([[0.18, 0, 0], [0.36, 0.1, -0.06], [0.36, 0.3, -0.08]], [0.07, 0.06, 0.02], 5, { seg: 3, c: N0 });
      a.ico(0.25, 0, { y: 0.42, z: -0.1, c: '#ff9a2e', ...vif(1.8), paint: (k, i) => { if (h1(round(i.x * 14) + round(i.y * 14) * 3) > 0.5) k.multiplyScalar(0.6); } }); for (let i = 0; i < 5; i++) { const t = i / 5 * TAU; a.loft([[0, 0.1, 0.1], [0.42, 0, 0, 0.05]], 4, { x: cos(t) * 0.12, y: 0.5, z: -0.1 + sin(t) * 0.12, rz: -cos(t) * 0.35, rx: sin(t) * 0.35, c: '#ff5a1e', cos: 0.5, ...vif(1.7) }); } a.pop();
    return { hip: 1.55, epaule: [2.5, 0], dos: [2.8, 0.65], cape: true };
  },
};

export function buildBoss(id) {
  const def = BOSSES[id] || BOSSES.capitaine, a = new Atelier(), inf = (FAB[id] || FAB.capitaine)(a);
  a.ao({ res: 46, force: inf.ao ?? 0.72, mini: inf.mini ?? 0.3 }); delete inf.ao; delete inf.mini; const g = a.build(); g.computeBoundingBox();
  Object.assign(g.userData, { type: id, h: def.h, r: def.r, wings: false, cape: false }, inf); return g;
}
