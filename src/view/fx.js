// Effets : particules, traînées, éclairs, décalques au sol, panneaux de portes, débris, dômes. Tout est instancié et recyclé.
// Toutes les fonctions publiques prennent des coordonnées de SIM (x latéral, y hauteur, z vers l'avant).
// Les couleurs sont des triplets sRGB 0..1 envoyés tels quels à l'écran (alpha prémultiplié : additif et normal dans le même lot).
import * as THREE from 'three';
import { bend, BEND_GLSL } from './bend.js';

export const rgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
// Tuiles de l'atlas de particules
export const T = {
  LUEUR: 0,
  FUMEE: 1,
  RAYON: 2,
  TRAIT: 3,
  ETOILE: 4,
  ANNEAU: 5,
  FEU: 6,
  CRISTAL: 7,
  FLOCON: 8,
  CHEVRON: 9,
  COEUR: 10,
  ECLAT: 11,
  TROUNOIR: 12,
  BULLE: 13,
  SCINTILLE: 14,
  COPEAU: 15,
};
// Décalques au sol
export const D = {
  OMBRE: 0,
  ALERTE: 1,
  COULOIR: 2,
  ANNEAU: 3,
  LIGNE: 4,
  GEL: 5,
  FEU: 6,
  ACIDE: 7,
  VIDE: 8,
  BRULURE: 9,
  ONDE: 10,
  CERCLE: 11,
  LAVE: 12,
  POISON: 13,
  GLACE: 14,
  SABLE: 15,
  TROU: 16,
  AURA: 17,
  HALO: 18,
  VENT: 19,
  ABRI: 20,
};
// Palette par élément : [lueur, coeur clair, sombre]
export const PAL = {
  balle: [rgb('#ffc23a'), rgb('#fff1b8'), rgb('#b86a12')],
  percant: [rgb('#8fc4ff'), rgb('#f2f9ff'), rgb('#3c5f94')],
  explosif: [rgb('#ff7a1f'), rgb('#ffe08a'), rgb('#6a2408')],
  feu: [rgb('#ff5216'), rgb('#ffd04a'), rgb('#7a1a04')],
  givre: [rgb('#46c8ff'), rgb('#e6fbff'), rgb('#1a5fa8')],
  foudre: [rgb('#5a8cff'), rgb('#e8f0ff'), rgb('#2430a8')],
  acide: [rgb('#8be81e'), rgb('#e8ffa0'), rgb('#35660a')],
  arcane: [rgb('#d45cff'), rgb('#ffe2ff'), rgb('#5a1a96')],
};
export const palOf = (el) => PAL[el] || PAL.balle;

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p)*0.55 + vn(p*2.1+7.3)*0.3 + vn(p*4.3+1.7)*0.15; }
`;
const COMMON_V = /* glsl */ `
precision highp float;
uniform vec2 uFogR; varying float vFog;
${BEND_GLSL}
`;
const FOG_V = 'vFog = smoothstep(uFogR.x, uFogR.y, -mv.z);';

// Petit bruit JS pour dessiner l'atlas
const hsh = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vno = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y);
  let f = x - i,
    g = y - j;
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  const a = hsh(i, j),
    b = hsh(i + 1, j),
    c = hsh(i, j + 1),
    d = hsh(i + 1, j + 1);
  return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g;
};
const fb = (x, y) => vno(x, y) * 0.55 + vno(x * 2.1 + 5, y * 2.1) * 0.3 + vno(x * 4.3, y * 4.3 + 9) * 0.15;
const ss = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Atlas 4×4 : R = couverture, G = éclairage/variation, B = coeur blanc
function makeAtlas() {
  const N = 512,
    C = 128,
    px = new Uint8Array(N * N * 4);
  const arm = (d, w) => Math.exp(-(d * d) / (w * w));
  const tiles = [
    (x, y, d) => {
      const g = Math.max(0, 1 - d);
      return [g * g * (0.55 + 0.45 * g), 1, ss(0.72, 0.98, g)];
    }, // lueur
    (x, y, d) => {
      const n = fb(x * 2.3 + 11, y * 2.3 + 3),
        r = ss(1, 0.35, d + (n - 0.5) * 0.75);
      const l = 0.5 + 0.5 * (y * 0.75 - x * 0.25) + (n - 0.5) * 0.5;
      return [r * 0.95, Math.max(0, Math.min(1, l)), 0];
    }, // fumée
    (x) => {
      const a = Math.abs(x);
      return [Math.exp(-a * a * 9) * (1 - ss(0.85, 1, a)), 1, Math.exp(-a * a * 90)];
    }, // rayon
    (x, y) => {
      const t = (y + 1) / 2,
        w = 0.1 + 0.34 * Math.pow(t, 1.3),
        e = ss(1, 0.9, t),
        a = Math.abs(x) / w;
      return [Math.exp(-a * a * 1.7) * Math.pow(t, 1.5) * e, 1, Math.exp(-a * a * 14) * ss(0.35, 0.85, t) * e];
    }, // trait (tête en haut)
    (x, y, d) => {
      const f = Math.max(0, 1 - d),
        a = arm(x, 0.05 + 0.1 * f) * f + arm(y, 0.05 + 0.1 * f) * f,
        u = (x + y) * 0.707,
        v = (x - y) * 0.707;
      const b = (arm(u, 0.05) + arm(v, 0.05)) * Math.max(0, 1 - d * 1.6) * 0.7;
      const s = Math.min(1, a + b + f * f * f);
      return [s, 1, ss(0.55, 1, s)];
    }, // étoile
    (x, y, d) => {
      const a = Math.abs(d - 0.82);
      return [Math.exp(-a * a * 260) + Math.exp(-a * a * 40) * 0.4 * ss(1, 0.92, d), 1, Math.exp(-a * a * 900)];
    }, // anneau
    (x, y, d) => {
      const n = fb(x * 2.6 + 3, y * 2.6 + 21),
        m = fb(x * 5 + 31, y * 5);
      const r = Math.max(0, 1 - d * 0.98 - (n - 0.42) * 0.75 - (m - 0.5) * 0.25);
      return [Math.min(1, r * 1.55), n, 0];
    }, // feu (champ de température)
    (x, y) => {
      const a = Math.abs(x) * 2.6 + Math.abs(y) * 1.02;
      const e = ss(1, 0.9, a);
      return [e, x > 0 ? 0.55 : 1, e * (x < 0 ? ss(0.35, 0.05, Math.abs(x + 0.09) * 3) : 0) * 0.8];
    }, // cristal
    (x, y, d) => {
      const an = Math.atan2(y, x),
        s = Math.PI / 3,
        k = Math.abs((((an % s) + s) % s) - s / 2) * d;
      const e = ss(0.95, 0.8, d) * ss(0.09, 0.04, Math.abs(Math.sin(Math.PI / 6) * d - k) * 0.9);
      const br = ss(0.06, 0.02, Math.abs(d - 0.55 - k * 0.9)) * ss(0.28, 0.2, k);
      return [Math.min(1, e + br * 0.9), 1, 0.4 * e];
    }, // flocon
    (x, y) => {
      const c = (o) => ss(0.17, 0.11, Math.abs(y - o + Math.abs(x) * 0.62)) * ss(0.86, 0.8, Math.abs(x));
      return [Math.max(c(0.55), c(0.02)), 1, 0];
    }, // chevrons
    (x, y) => {
      const X = x * 1.25,
        Y = y * 1.25 + 0.12,
        q = X * X + (Y - Math.sqrt(Math.abs(X)) * 0.75) ** 2;
      return [ss(0.98, 0.86, q), 0.7 + 0.3 * y, ss(0.05, 0.0, (X + 0.4) ** 2 + (Y - 0.75) ** 2) * 0.7];
    }, // coeur
    (x, y, d) => {
      const an = Math.atan2(y, x),
        k = 0.42 + 0.5 * Math.pow(Math.abs(Math.sin(an * 3.5 + 0.6)), 3) + 0.12 * Math.sin(an * 5);
      const r = ss(1.15, 0.2, d / k);
      return [r, 1, ss(0.35, 0.9, r)];
    }, // éclat de tir
    (x, y, d) => [ss(1, 0.93, d), ss(0.62, 0.95, d), Math.exp(-((d - 0.7) ** 2) * 160)], // trou noir (teinté dans le shader)
    (x, y, d) => {
      const e = ss(1, 0.9, d);
      return [e, 0.55 + 0.45 * ss(0.3, 1, d), ss(0.24, 0.12, Math.hypot(x + 0.35, y - 0.35)) * 0.9];
    }, // bulle
    (x, y, d) => {
      const f = Math.max(0, 1 - d);
      const s = Math.min(1, arm(x, 0.02 + 0.09 * f * f) * f + arm(y, 0.02 + 0.09 * f * f) * f);
      return [s, 1, ss(0.4, 0.8, s)];
    }, // scintille
    (x, y) => [ss(0.34, 0.28, Math.abs(x)) * ss(0.92, 0.86, Math.abs(y)), 0.75 + 0.25 * Math.sin(x * 22), 0], // copeau
  ];
  for (let k = 0; k < 16; k++) {
    const ox = (k % 4) * C,
      oy = ((k / 4) | 0) * C;
    for (let j = 0; j < C; j++)
      for (let i = 0; i < C; i++) {
        const x = (((i + 0.5) / C) * 2 - 1) * 1.04,
          y = (((j + 0.5) / C) * 2 - 1) * 1.04,
          v = tiles[k](x, y, Math.hypot(x, y)),
          o = ((oy + j) * N + ox + i) * 4;
        px[o] = Math.max(0, Math.min(1, v[0])) * 255;
        px[o + 1] = Math.max(0, Math.min(1, v[1])) * 255;
        px[o + 2] = Math.max(0, Math.min(1, v[2])) * 255;
        px[o + 3] = 255;
      }
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const PREMUL = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendEquation: THREE.AddEquation,
};
// Lot instancié générique : écriture directe dans un Float32Array entrelacé (4 vec4 maximum).
export class Batch {
  constructor(scene, base, mat, cap, vecs, order) {
    this.stride = vecs * 4;
    this.cap = cap;
    this.data = new Float32Array(cap * this.stride);
    this.n = 0;
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    this.range = { start: 0, count: 0 };
    this.buf.updateRanges.push(this.range);
    this.buf.clearUpdateRanges = () => {};
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    if (base.index) g.setIndex(base.index);
    ['iA', 'iB', 'iC', 'iD'].slice(0, vecs).forEach((nm, i) => g.setAttribute(nm, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  begin() {
    this.n = 0;
  }
  next() {
    return this.n < this.cap ? this.n++ * this.stride : -1;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.range.count = this.n * this.stride;
    if (this.n) this.buf.needsUpdate = true;
  }
}

export function createFx(scene) {
  const shared = {
    uBend: bend.uBend,
    uTime: { value: 0 },
    uFogR: { value: new THREE.Vector2(60, 140) },
    uFogC: { value: new THREE.Vector3(0.8, 0.85, 0.9) },
    uSun: { value: new THREE.Vector3(0.3, 0.8, 0.4) },
    uSunC: { value: new THREE.Vector3(1, 0.95, 0.85) },
    uAmb: { value: new THREE.Vector3(0.45, 0.48, 0.55) },
  };
  const quad = new THREE.PlaneGeometry(1, 1);

  // ---------- 1. sprites, traînées, rayons : un seul appel de dessin
  const atlas = makeAtlas();
  const sprMat = new THREE.ShaderMaterial({
    ...PREMUL,
    uniforms: { ...shared, uTex: { value: atlas } },
    vertexShader: `${COMMON_V}
attribute vec4 iA, iB, iC; varying vec2 vUv; varying vec4 vC; varying float vAge, vAdd, vTile;
void main(){
  float m = iB.w, add = step(63.5, m); m -= 64.0 * add; float st = step(31.5, m), tile = m - 32.0 * st; vec2 c = position.xy; vec4 mv;
  if (st > 0.5) {
    vec4 a = viewMatrix * vec4(bendPos(iA.xyz), 1.0), b = viewMatrix * vec4(bendPos(iB.xyz), 1.0);
    vec3 d = b.xyz - a.xyz, mid = mix(a.xyz, b.xyz, c.y + 0.5), side = cross(mid, d);   // ordre choisi pour garder la face avant tournée vers la caméra
    mv = vec4(mid + side / max(1e-4, length(side)) * c.x * iA.w, 1.0); vAge = 0.0;
  } else {
    mv = viewMatrix * vec4(bendPos(iA.xyz), 1.0); float s = sin(iB.x), k = cos(iB.x); vec2 q = c * vec2(1.0, iB.y) * iA.w;
    mv.xy += vec2(q.x * k - q.y * s, q.x * s + q.y * k); mv.z += min(iA.w * 0.35, 0.6); vAge = iB.z;
  }
  gl_Position = projectionMatrix * mv; ${FOG_V}
  vUv = (vec2(mod(tile, 4.0), floor(tile / 4.0)) + 0.5 + c * 0.97) * 0.25; vC = iC; vAdd = add; vTile = tile;
}`,
    fragmentShader: `precision highp float;
uniform sampler2D uTex; uniform vec3 uFogC; varying vec2 vUv; varying vec4 vC; varying float vAge, vAdd, vTile, vFog;
void main(){
  vec4 t = texture2D(uTex, vUv); vec3 col; float a = t.r, cover = 1.0 - vAdd;
  if (vTile > 5.5 && vTile < 6.5) {              // feu : rampe de température, vire à la fumée en vieillissant
    float h = clamp(t.r * 1.12 - vAge * 0.72 + (t.g - 0.5) * 0.35, 0.0, 1.0); a = smoothstep(vAge * 0.7, vAge * 0.7 + 0.46, t.r);
    col = mix(mix(vec3(0.95, 0.30, 0.03), vec3(0.34, 0.22, 0.19), smoothstep(0.25, 0.7, vAge)), vec3(0.90, 0.20, 0.02), smoothstep(0.0, 0.16, h)); col = mix(col, vec3(1.0, 0.40, 0.02), smoothstep(0.12, 0.36, h)); col = mix(col, vec3(1.0, 0.72, 0.13), smoothstep(0.34, 0.62, h)); col = mix(col, vec3(1.0, 0.97, 0.70), smoothstep(0.62, 0.95, h));
    col *= vC.rgb; cover = mix(0.8, 0.95, vAge);
  } else if (vTile > 11.5 && vTile < 12.5) {     // trou noir : disque noir, couronne incandescente
    col = vC.rgb * t.g * 0.5 + mix(vC.rgb, vec3(1.0), 0.75) * t.b;
  } else {
    col = mix(vC.rgb * mix(1.0, 0.45 + 0.75 * t.g, cover), vec3(1.0), t.b * (vAdd > 0.5 ? 0.92 : 0.8));
  }
  a *= vC.a; if (a < 0.004) discard;
  if (vAdd > 0.5) cover = vTile < 0.5 ? 0.22 : 0.5;              // l'additif masque un peu le fond : sinon il disparaît sur un sol clair
  col = mix(col, uFogC, vFog * cover); if (vAdd > 0.5) a *= 1.0 - vFog * 0.7;
  gl_FragColor = vec4(col * a, a * cover);
}`,
  });
  const MAXP = 1000,
    MAXI = 1300;
  const spr = new Batch(scene, quad, sprMat, MAXP + MAXI, 3, 30);
  const sd = spr.data;

  function sprite(x, y, z, size, tile, c, a, add, rot = 0, aspect = 1, age = 0) {
    if (spr.n >= MAXI) return;
    const o = spr.n++ * 12;
    sd[o] = x;
    sd[o + 1] = y;
    sd[o + 2] = -z;
    sd[o + 3] = size;
    sd[o + 4] = rot;
    sd[o + 5] = aspect;
    sd[o + 6] = age;
    sd[o + 7] = tile + (add ? 64 : 0);
    sd[o + 8] = c[0];
    sd[o + 9] = c[1];
    sd[o + 10] = c[2];
    sd[o + 11] = a;
  }
  // Segment lumineux de (x1,y1,z1) vers la tête (x2,y2,z2)
  function seg(x1, y1, z1, x2, y2, z2, w, tile, c, a, add) {
    if (spr.n >= MAXI) return;
    const o = spr.n++ * 12;
    sd[o] = x1;
    sd[o + 1] = y1;
    sd[o + 2] = -z1;
    sd[o + 3] = w;
    sd[o + 4] = x2;
    sd[o + 5] = y2;
    sd[o + 6] = -z2;
    sd[o + 7] = tile + 32 + (add ? 64 : 0);
    sd[o + 8] = c[0];
    sd[o + 9] = c[1];
    sd[o + 10] = c[2];
    sd[o + 11] = a;
  }

  // ---------- particules simulées (tableau compact, suppression par échange avec la dernière)
  const PS = 24,
    P = new Float32Array(MAXP * PS);
  let pn = 0,
    budget = 1;
  function part(x, y, z, vx, vy, vz, dur, s0, s1, tile, c, a, add, grav = 0, drag = 0, rot = 0, vr = 0, stretch = 0, delay = 0) {
    let o;
    if (pn < MAXP) o = pn++ * PS;
    else o = ((Math.random() * MAXP) | 0) * PS;
    P[o] = x;
    P[o + 1] = y;
    P[o + 2] = z;
    P[o + 3] = vx;
    P[o + 4] = vy;
    P[o + 5] = vz;
    P[o + 6] = -delay;
    P[o + 7] = dur;
    P[o + 8] = s0;
    P[o + 9] = s1;
    P[o + 10] = c[0];
    P[o + 11] = c[1];
    P[o + 12] = c[2];
    P[o + 13] = a;
    P[o + 14] = add ? 1 : 0;
    P[o + 15] = tile;
    P[o + 16] = rot;
    P[o + 17] = vr;
    P[o + 18] = drag;
    P[o + 19] = grav;
    P[o + 20] = stretch;
  }
  function stepParts(dt) {
    for (let i = 0; i < pn; i++) {
      const o = i * PS;
      const t = (P[o + 6] += dt);
      if (t >= P[o + 7]) {
        pn--;
        if (i < pn) P.copyWithin(o, pn * PS, (pn + 1) * PS);
        i--;
        continue;
      }
      if (t < 0) continue;
      const k = Math.exp(-P[o + 18] * dt);
      P[o + 3] *= k;
      P[o + 4] = P[o + 4] * k - P[o + 19] * dt;
      P[o + 5] *= k;
      P[o] += P[o + 3] * dt;
      P[o + 1] += P[o + 4] * dt;
      P[o + 2] += P[o + 5] * dt;
      P[o + 16] += P[o + 17] * dt;
      if (P[o + 1] < 0.04 && P[o + 4] < 0) {
        P[o + 1] = 0.04;
        P[o + 4] *= -0.35;
        P[o + 3] *= 0.6;
        P[o + 5] *= 0.6;
      }
    }
  }
  function writeParts(add) {
    for (let i = 0; i < pn; i++) {
      const o = i * PS;
      if (P[o + 14] !== add || P[o + 6] < 0) continue;
      const q = spr.next();
      if (q < 0) return;
      const k = P[o + 6] / P[o + 7],
        size = P[o + 8] + (P[o + 9] - P[o + 8]) * (1 - (1 - k) * (1 - k)),
        tile = P[o + 15],
        st = P[o + 20];
      sd[q] = P[o];
      sd[q + 1] = P[o + 1];
      sd[q + 2] = -P[o + 2];
      sd[q + 3] = size;
      if (st > 0) {
        sd[q] = P[o] - P[o + 3] * st;
        sd[q + 1] = P[o + 1] - P[o + 4] * st;
        sd[q + 2] = -(P[o + 2] - P[o + 5] * st);
        sd[q + 4] = P[o];
        sd[q + 5] = P[o + 1];
        sd[q + 6] = -P[o + 2];
        sd[q + 7] = tile + 32 + 64 * add;
      } else {
        sd[q + 4] = P[o + 16];
        sd[q + 5] = 1;
        sd[q + 6] = k;
        sd[q + 7] = tile + 64 * add;
      }
      sd[q + 8] = P[o + 10];
      sd[q + 9] = P[o + 11];
      sd[q + 10] = P[o + 12];
      sd[q + 11] = P[o + 13] * (tile === T.FEU ? (k > 0.75 ? (1 - k) * 4 : 1) : k > 0.5 ? (1 - k) * 2 : 1);
    }
  }

  // ---------- 2. décalques au sol
  const ground = new THREE.PlaneGeometry(1, 1, 1, 10);
  const decMat = new THREE.ShaderMaterial({
    ...PREMUL,
    uniforms: shared,
    vertexShader: `${COMMON_V}
attribute vec4 iA, iB, iC, iD; varying vec2 vP; varying vec4 vB, vC, vD;
void main(){
  vec2 p = position.xy * iB.xy; float s = sin(iA.w), c = cos(iA.w);
  vec3 w = vec3(iA.x + p.x * c + p.y * s, iA.y, iA.z - (p.y * c - p.x * s));
  vec4 mv = viewMatrix * vec4(bendPos(w), 1.0); ${FOG_V} mv.xyz *= 1.0 - 0.22 / max(1.0, -mv.z);  // glisse vers la caméra : pas de clignotement avec le sol
  gl_Position = projectionMatrix * mv; vP = p; vB = iB; vC = iC; vD = iD;
}`,
    fragmentShader: `precision highp float;
uniform float uTime; uniform vec3 uFogC; varying vec2 vP; varying vec4 vB, vC, vD; varying float vFog;
${NOISE}
float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main(){
  int kind = int(vB.z + 0.5); float k = vB.w, t = uTime, r = vB.x * 0.5, d = length(vP); vec3 col = vC.rgb; float a = 0.0, cover = 1.0; vec2 p = vP, h = vB.xy * 0.5;
  float aa = fwidth(d) * 1.2 + 1e-4;
  if (kind == 0) { a = 0.5 * smoothstep(1.0, 0.15, length(vP / h)); }
  else if (kind == 1) { // alerte ronde : bord net, disque qui se remplit
    float R = r - 0.06, in_ = smoothstep(aa, -aa, d - R), rim = smoothstep(aa, -aa, abs(d - R + 0.07) - 0.07), fill = smoothstep(aa, -aa, d - R * k), pulse = 0.5 + 0.5 * sin(t * 9.0 + k * 14.0);
    float an = atan(p.y, p.x), tick = step(0.5, fract(an * 12.0 / 6.2832 + t * 0.25)) * smoothstep(aa, -aa, abs(d - R * 0.84) - 0.05);
    a = max(in_ * (0.34 + 0.08 * pulse), fill * 0.66); a = max(a, rim * 0.98); a = max(a, tick * 0.7 * in_); col = mix(col, vec3(1.0, 0.86, 0.8), rim * (0.08 + 0.4 * k * k * pulse) + smoothstep(aa * 2.0, 0.0, abs(d - R * k)) * 0.75 * in_);
  }
  else if (kind == 2) { // couloir : bord net, chevrons qui avancent, remplissage
    float e = box(p, h - 0.05), ae = fwidth(e) * 1.2 + 1e-4, in_ = smoothstep(ae, -ae, e), rim = smoothstep(ae, -ae, abs(e + 0.06) - 0.06), y01 = p.y / vB.y + 0.5, fill = step(1.0 - k, y01);
    float ch = fract(p.y * 0.45 + abs(p.x) * 0.45 + t * 1.6), chev = smoothstep(0.0, 0.06, ch) * smoothstep(0.42, 0.36, ch);
    a = in_ * (0.3 + 0.28 * fill + chev * 0.22); a = max(a, rim * 0.95); col = mix(col, vec3(1.0, 0.85, 0.8), rim * 0.1 + 0.25 * k * k * (0.5 + 0.5 * sin(t * 18.0)) * in_);
  }
  else if (kind == 3) { // onde de choc à esquiver
    float R = r * 0.94, q = d - R; a = smoothstep(aa, -aa, abs(q) - 0.14) * 0.98 + smoothstep(-1.8, 0.0, q) * step(q, 0.0) * 0.5; col = mix(col, vec3(1.0, 0.9, 0.75), smoothstep(0.2, 0.0, abs(q)) * 0.85); a = min(a, 1.0);
  }
  else if (kind == 4) { // ligne de balayage
    float e = box(p, h - 0.03), ae = fwidth(e) * 1.2 + 1e-4, u = abs(p.y) / h.y; a = smoothstep(ae, -ae, e) * (0.35 + 0.5 * smoothstep(1.0, 0.0, u)); a = max(a, smoothstep(ae, -ae, abs(e + 0.05) - 0.05)); col = mix(col, vec3(1.0, 0.92, 0.7), smoothstep(0.35, 0.0, u) * 0.85);
  }
  else if (kind == 5) { // zone de gel
    float n = fbm(p * 1.4 + vD.x), R = r * (0.9 + 0.1 * n), in_ = smoothstep(aa, -aa, d - R), cr = smoothstep(0.09, 0.0, abs(fract(n * 5.0) - 0.5) * 0.5 - 0.02), rim = smoothstep(0.34, 0.0, abs(d - R + 0.12));
    a = in_ * (0.4 + 0.25 * n + cr * 0.25); a = max(a, rim * in_ * 0.95); col = mix(col, vec3(0.93, 0.99, 1.0), rim * 0.7 + cr * 0.6); a *= min(1.0, 0.45 + k);
  }
  else if (kind == 6) { // flaque de feu
    float n = fbm(p * 1.6 + vec2(vD.x, -t * 1.5)), m = fbm(p * 3.1 + vec2(t * 0.6, -t * 2.2)), f = 1.0 - d / r, heat = clamp(f * 1.7 + (n - 0.5) * 1.1 + (m - 0.5) * 0.5, 0.0, 1.4);
    a = smoothstep(0.08, 0.35, heat); col = mix(vec3(0.7, 0.08, 0.02), vec3(1.0, 0.42, 0.05), smoothstep(0.2, 0.6, heat)); col = mix(col, vec3(1.0, 0.88, 0.4), smoothstep(0.65, 1.15, heat)); cover = 0.7;
  }
  else if (kind == 7 || kind == 13) { // acide (rond) et poison (rectangle arrondi) : bord organique, bulles
    float n = fbm(p * 1.1 + vD.x + t * 0.12), e = kind == 7 ? d - r * (0.78 + 0.34 * n) : box(p, h - 0.55) - 0.5 * n - 0.05, ae = fwidth(e) + 1e-4, in_ = smoothstep(ae, -ae, e), rim = smoothstep(-0.28, -0.02, e);
    vec2 g = p * 1.5 + vD.x, id = floor(g), f = fract(g) - 0.5; float hh = h21(id), ph = fract(t * (0.35 + hh * 0.5) + hh * 7.0), br = 0.34 * ph, bd = length(f - (vec2(h21(id + 3.0), h21(id + 9.0)) - 0.5) * 0.35), bub = smoothstep(0.05, 0.0, abs(bd - br)) * (1.0 - ph) * step(0.45, hh);
    a = in_ * (kind == 7 ? 0.86 : 0.8); col = mix(col * 0.55, col, n * 0.8 + 0.2); col = mix(col, vec3(0.95, 1.0, 0.7), rim * 0.55 + bub * 0.8 + smoothstep(0.62, 0.72, fbm(p * 2.0 - t * 0.2)) * 0.35);
  }
  else if (kind == 8) { // trou noir : spirale
    float u = d / r, an = atan(p.y, p.x), sw = 0.5 + 0.5 * sin(an * 3.0 + log(u + 0.05) * 7.0 + t * 9.0), f = smoothstep(1.0, 0.2, u); a = f * (0.35 + 0.55 * sw); a = max(a, smoothstep(0.36, 0.26, u)); col = mix(col * 0.35, mix(col, vec3(1.0), 0.45), sw * smoothstep(0.2, 0.55, u)); col *= smoothstep(0.2, 0.42, u); a = min(1.0, a);
  }
  else if (kind == 9) { float n = fbm(p * 1.8 + vD.x); a = smoothstep(1.0, 0.25, d / r + (n - 0.5) * 0.7) * 0.62; col = vec3(0.09, 0.07, 0.07); }
  else if (kind == 10) { float q = (d - r * 0.9) / r; a = smoothstep(0.1, 0.0, q) * smoothstep(-0.42, 0.0, q); col = mix(col, vec3(1.0), smoothstep(-0.1, 0.0, q) * 0.7); cover = 0.35; }
  else if (kind == 11) { float q = abs(d - r * 0.86) / r; a = smoothstep(0.075, 0.03, q) + smoothstep(0.3, 0.0, q) * 0.4 * step(d, r * 0.86); cover = 0.45; col = mix(col, vec3(1.0), smoothstep(0.05, 0.0, q) * 0.5); }
  else if (kind == 12) { // fissure de lave : croûte sombre qui s'ouvre avec k
    float n = fbm(p * 0.9 + vD.x), e = box(p, h - 0.35) - 0.3 * (n - 0.2), ae = fwidth(e) + 1e-4, in_ = smoothstep(ae, -ae, e), m = fbm(p * 1.7 + vec2(t * 0.25, vD.x)), cr = abs(m - 0.5) * 2.0, open = mix(0.1, 1.2, k), heat = smoothstep(open, open * 0.25, cr);
    a = in_; col = mix(vec3(0.17, 0.10, 0.09) + 0.08 * n, vec3(0.9, 0.16, 0.02), heat); col = mix(col, vec3(1.0, 0.62, 0.12), smoothstep(0.35, 0.85, heat + (n - 0.5) * 0.5) * heat); col = mix(col, vec3(1.0, 0.94, 0.55), smoothstep(0.75, 1.0, heat) * k * 0.8); col = mix(col, vec3(1.0, 0.45, 0.1), smoothstep(-0.16, 0.0, e) * (0.35 + 0.65 * k));
  }
  else if (kind == 14) { // glace
    float n = fbm(p * 0.8 + vD.x), e = box(p, h - 0.45) - 0.4 * n, ae = fwidth(e) + 1e-4, st = smoothstep(0.55, 0.62, vn(vec2(p.x * 0.8 + p.y * 1.4, p.y * 0.5 - p.x * 0.3) * 1.3 + vD.x)), cr = smoothstep(0.03, 0.0, abs(vn(p * 1.1 + 4.0 + vD.x) - 0.5)); a = smoothstep(ae, -ae, e) * 0.82; col = mix(vec3(0.42, 0.74, 0.95), vec3(0.78, 0.94, 1.0), n); col = mix(col, vec3(1.0), st * 0.5 + cr * 0.55 + smoothstep(-0.2, 0.0, e) * 0.7);
  }
  else if (kind == 15) { // sables mouvants : cercles concentriques aspirés
    float n = fbm(p * 0.9 + vD.x), u = length(p / h), e = box(p, h - 0.55) - 0.5 * n, ae = fwidth(e) + 1e-4, w = sin(u * 19.0 + t * 2.4 + n * 5.0); a = smoothstep(ae, -0.3, e) * 0.9; col = mix(vec3(0.56, 0.38, 0.19), vec3(0.88, 0.67, 0.36), 0.5 + 0.35 * w) * (0.62 + 0.38 * smoothstep(0.0, 0.9, u));
  }
  else if (kind == 16) { // trou : lèvre éclairée, paroi du fond, noir
    float n = vn(p * 2.2 + vD.x) * 0.22, e = box(p, h - 0.18) - n + 0.08, ae = fwidth(e) + 1e-4, in_ = smoothstep(ae, -ae, e), wall = smoothstep(h.y - 1.9, h.y - 0.1, p.y - n); a = in_; col = mix(vec3(0.015, 0.02, 0.05), vD.yzw * (0.55 + 0.3 * step(0.5, fract(p.x * 0.9 + 0.5 * floor(p.y * 2.2))) * 0.5), wall * wall); col = mix(col, vec3(0.0), smoothstep(-0.05, -0.5, e) * (1.0 - wall) * 0.6); float lip = smoothstep(ae, -ae, abs(e) - 0.07); a = max(a, lip); col = mix(col, vD.yzw * 1.5, lip * 0.75);
  }
  else if (kind == 17) { float an = atan(p.y, p.x) / 6.2832, q = abs(d - r * 0.88) / r, s = smoothstep(0.35, 0.4, abs(fract(an * 4.0 + t * 0.35) - 0.5) * 1.6); a = smoothstep(0.085, 0.045, q) * (0.35 + 0.65 * s) + smoothstep(1.0, 0.4, d / r) * 0.2; cover = 0.6; col = mix(col, vec3(1.0), smoothstep(0.04, 0.0, q) * 0.35); }
  else if (kind == 18) { float f = max(0.0, 1.0 - length(p / h)); a = f * f * (3.0 - 2.0 * f); cover = 0.12; }
  else if (kind == 19) { // vent : filets qui filent latéralement
    float v = vn(vec2(p.x * 0.35 - t * 5.0 * k, p.y * 2.6 + vD.x)), e = box(p, h - 0.1); a = smoothstep(0.62, 0.8, v) * 0.5 * smoothstep(0.0, -1.0, e); cover = 0.5; }
  else if (kind == 20) { // côté sûr : voie bleue, flèches qui montent
    float e = box(p, h - 0.05), ae = fwidth(e) * 1.2 + 1e-4, in_ = smoothstep(ae, -ae, e), rim = smoothstep(ae, -ae, abs(e + 0.09) - 0.09), l = min(h.x * 0.55, 1.5), ch = fract(p.y * 0.3 + abs(p.x) * 0.3 - t * 0.9);
    float fl = smoothstep(0.0, 0.05, ch) * smoothstep(0.34, 0.29, ch) * smoothstep(l + 0.04, l - 0.04, abs(p.x)); a = in_ * (0.34 + fl * 0.5); a = max(a, rim * 0.9); a *= smoothstep(0.0, 3.0, h.y - abs(p.y)); col = mix(col, vec3(0.86, 0.96, 1.0), max(fl * 0.85, rim * 0.5)); }
  a *= vC.a; if (a < 0.004) discard;
  col = mix(col, uFogC, vFog * cover); if (cover < 0.01) a *= 1.0 - vFog;
  gl_FragColor = vec4(col * a, a * cover);
}`,
  });
  const dec = new Batch(scene, ground, decMat, 2400, 4, 10),
    dd = dec.data;
  function decal(kind, x, z, w, l, yaw, c, a, k = 0, seed = 0, y = 0.02, e0 = 0, e1 = 0, e2 = 0) {
    const o = dec.next();
    if (o < 0) return;
    dd[o] = x;
    dd[o + 1] = y;
    dd[o + 2] = -z;
    dd[o + 3] = yaw;
    dd[o + 4] = w;
    dd[o + 5] = l;
    dd[o + 6] = kind;
    dd[o + 7] = k;
    dd[o + 8] = c[0];
    dd[o + 9] = c[1];
    dd[o + 10] = c[2];
    dd[o + 11] = a;
    dd[o + 12] = seed;
    dd[o + 13] = e0;
    dd[o + 14] = e1;
    dd[o + 15] = e2;
  }
  // décalques temporisés : brûlures, ondes, anneaux de recrue
  const SP = Array.from({ length: 56 }, () => ({ on: false, kind: 0, x: 0, z: 0, s0: 1, s1: 1, c: PAL.balle[0], a: 1, t: 0, dur: 1, seed: 0 }));
  let si = 0;
  function splat(kind, x, z, s0, s1, c, a, dur, delay = 0) {
    const s = SP[si];
    si = (si + 1) % SP.length;
    s.on = true;
    s.kind = kind;
    s.x = x;
    s.z = z;
    s.s0 = s0;
    s.s1 = s1;
    s.c = c;
    s.a = a;
    s.t = -delay;
    s.dur = dur;
    s.seed = Math.random() * 40;
  }

  // ---------- 3. panneaux verticaux (portes, voiles d'autel, écrans)
  const panGeo = new THREE.PlaneGeometry(1, 1, 6, 1);
  panGeo.translate(0, 0.5, 0);
  const panMat = new THREE.ShaderMaterial({
    ...PREMUL,
    side: THREE.DoubleSide,
    uniforms: shared,
    vertexShader: `${COMMON_V}
attribute vec4 iA, iB, iC, iD; varying vec2 vU, vS; varying vec4 vB, vC, vD;
void main(){ vec2 p = position.xy * iB.xy; vec3 w = vec3(iA.x + p.x * cos(iA.w), iA.y + p.y, iA.z + p.x * sin(iA.w)); vec4 mv = viewMatrix * vec4(bendPos(w), 1.0); gl_Position = projectionMatrix * mv; ${FOG_V} vU = position.xy + vec2(0.5, 0.0); vS = p; vB = iB; vC = iC; vD = iD; }`,
    fragmentShader: `precision highp float;
uniform float uTime; uniform vec3 uFogC; varying vec2 vU, vS; varying vec4 vB, vC, vD; varying float vFog;
${NOISE}
void main(){
  float y = vU.y, x = vU.x, hit = vB.w, t = uTime; vec3 c = vC.rgb, lo = mix(c * 1.12, vec3(1.0), 0.30), hi = c * vec3(0.55, 0.66, 0.95); float a, cover = 0.92;
  float ex = min(x, 1.0 - x) * vB.x, ey = min(y, 1.0 - y) * vB.y;
  if (vB.z < 0.5) {                                  // porte : lumineuse en bas, plus dense au centre
    vec3 col = mix(lo, hi, smoothstep(0.0, 0.75, y)); a = mix(0.96, 0.6, smoothstep(0.0, 1.0, y));
    float sheen = smoothstep(0.10, 0.0, abs(fract((vS.x + vS.y * 0.6) * 0.16 - t * 0.22 + vD.y) - 0.5)) * 0.22; col += sheen; a += sheen * 0.4;
    float edge = smoothstep(0.09, 0.0, ey) + smoothstep(0.10, 0.0, ex) * 0.6; col = mix(col, vec3(1.0), clamp(edge, 0.0, 1.0) * 0.55); a = max(a, edge * 0.9);
    float g = step(x, vD.x) * smoothstep(0.17, 0.15, vS.y); col = mix(col, vec3(1.0, 0.97, 0.7), g); a = max(a, g);   // jauge du prochain +1
    if (vD.z > 0.5) { float sw = fbm(vS * 1.3 + vec2(t * 0.3, -t * 0.4)); col = mix(col, vec3(0.93, 0.75, 1.0), smoothstep(0.5, 0.72, sw) * 0.55); }
    col = mix(col, vec3(1.0), hit * 0.75); a = max(a, hit * 0.95) * vC.a; gl_FragColor = vec4(mix(col, uFogC, vFog) * a, a * cover);
  } else {                                           // voile de lumière (autel, écran d'énergie)
    float n = fbm(vec2(vS.x * 1.1, vS.y * 0.5 - t * 1.1)), ray = 0.55 + 0.45 * sin(vS.x * 3.0 + sin(t * 0.7 + vS.x) * 2.0); a = (1.0 - y) * (0.35 + 0.5 * n) * ray + smoothstep(0.12, 0.0, y) * 0.6; vec3 col = mix(c, vec3(1.0, 0.98, 0.85), n * 0.6 + smoothstep(0.3, 0.0, y) * 0.3); a *= vC.a * smoothstep(0.0, 0.25, ex) * (1.0 - vFog * 0.6); gl_FragColor = vec4(col * a, a * 0.25);
  }
}`,
  });
  const pan = new Batch(scene, panGeo, panMat, 48, 4, 20),
    pd = pan.data;
  function panel(kind, x, y, z, w, h, c, a, hit = 0, grow = 0, seed = 0, special = 0, yaw = 0) {
    const o = pan.next();
    if (o < 0) return;
    pd[o] = x;
    pd[o + 1] = y;
    pd[o + 2] = -z;
    pd[o + 3] = yaw;
    pd[o + 4] = w;
    pd[o + 5] = h;
    pd[o + 6] = kind;
    pd[o + 7] = hit;
    pd[o + 8] = c[0];
    pd[o + 9] = c[1];
    pd[o + 10] = c[2];
    pd[o + 11] = a;
    pd[o + 12] = grow;
    pd[o + 13] = seed;
    pd[o + 14] = special;
    pd[o + 15] = 0;
  }

  // ---------- 4. débris 3D (éclats de bois, pierre, glace, fragments de soldats)
  const cube = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  cube.deleteAttribute('uv');
  const debMat = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `${COMMON_V}
attribute vec4 iA, iB, iC; varying vec3 vN, vCol, vV; varying float vE;
mat3 rot(vec3 a, float g){ float s = sin(g), c = cos(g), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
void main(){ vec3 ax = normalize(vec3(sin(iB.x), cos(iB.x * 1.7), sin(iB.x * 2.3 + 1.0))); mat3 R = rot(ax, iB.y); vec3 w = iA.xyz + R * (position * vec3(1.0, iB.z, 0.7) * iA.w); vN = R * normal; vec4 mv = viewMatrix * vec4(bendPos(w), 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; ${FOG_V} vCol = iC.rgb; vE = iC.w; }`,
    fragmentShader: `precision highp float;
uniform vec3 uSun, uSunC, uAmb, uFogC; varying vec3 vN, vCol, vV; varying float vE, vFog;
void main(){ vec3 n = normalize(vN); float l = max(0.0, dot(n, uSun)); vec3 c = vCol * (uAmb * (0.75 + 0.25 * n.y) + uSunC * l * 0.85); c += pow(l, 12.0) * 0.35; c = mix(c, mix(vCol, vec3(1.0), 0.35), vE); gl_FragColor = vec4(mix(c, uFogC, vFog), 1.0); }`,
  });
  const deb = new Batch(scene, cube, debMat, 420, 3, 0),
    bd = deb.data;
  const BS = 16,
    B = new Float32Array(420 * BS);
  let bn = 0;
  function debris(x, y, z, vx, vy, vz, size, stretch, c, emis = 0, dur = 1.1) {
    let o;
    if (bn < 420) o = bn++ * BS;
    else o = ((Math.random() * 420) | 0) * BS;
    B[o] = x;
    B[o + 1] = y;
    B[o + 2] = z;
    B[o + 3] = vx;
    B[o + 4] = vy;
    B[o + 5] = vz;
    B[o + 6] = 0;
    B[o + 7] = dur * (0.75 + Math.random() * 0.5);
    B[o + 8] = size;
    B[o + 9] = stretch;
    B[o + 10] = c[0];
    B[o + 11] = c[1];
    B[o + 12] = c[2];
    B[o + 13] = emis;
    B[o + 14] = Math.random() * 6.28;
    B[o + 15] = (Math.random() - 0.5) * 26;
  }
  function stepDebris(dt) {
    deb.begin();
    for (let i = 0; i < bn; i++) {
      const o = i * BS,
        t = (B[o + 6] += dt);
      if (t >= B[o + 7]) {
        bn--;
        if (i < bn) B.copyWithin(o, bn * BS, (bn + 1) * BS);
        i--;
        continue;
      }
      B[o + 4] -= 17 * dt;
      B[o] += B[o + 3] * dt;
      B[o + 1] += B[o + 4] * dt;
      B[o + 2] += B[o + 5] * dt;
      if (B[o + 1] < B[o + 8] * 0.5 && B[o + 4] < 0) {
        B[o + 1] = B[o + 8] * 0.5;
        B[o + 4] *= -0.38;
        B[o + 3] *= 0.55;
        B[o + 5] *= 0.55;
        B[o + 15] *= 0.4;
      }
      const q = deb.next(),
        k = t / B[o + 7],
        s = B[o + 8] * (k > 0.7 ? (1 - k) / 0.3 : 1);
      bd[q] = B[o];
      bd[q + 1] = B[o + 1];
      bd[q + 2] = -B[o + 2];
      bd[q + 3] = s;
      bd[q + 4] = B[o + 14];
      bd[q + 5] = B[o + 14] + B[o + 15] * t;
      bd[q + 6] = B[o + 9];
      bd[q + 7] = 0;
      bd[q + 8] = B[o + 10];
      bd[q + 9] = B[o + 11];
      bd[q + 10] = B[o + 12];
      bd[q + 11] = B[o + 13];
    }
    deb.end();
  }

  // ---------- 5. dômes (bouclier de la troupe, bouclier de boss)
  const domeGeo = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const domes = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(
      domeGeo,
      new THREE.ShaderMaterial({
        ...PREMUL,
        uniforms: { ...shared, uC: { value: new THREE.Vector4(0.3, 0.7, 1, 0) }, uHit: { value: 0 } },
        vertexShader: `${COMMON_V}
varying vec3 vN, vV, vO; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); w.xyz = bendPos(w.xyz); vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv; ${FOG_V} vN = normalMatrix * normal; vV = -mv.xyz; vO = position; }`,
        fragmentShader: `precision highp float; uniform vec4 uC; uniform float uTime, uHit; varying vec3 vN, vV, vO; varying float vFog;
float hex(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.866)), p.x); }
void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); vec2 u = vec2(atan(vO.z, vO.x) * 3.2, vO.y * 5.5); vec2 r = vec2(1.0, 1.732), h = r * 0.5; vec2 a = mod(u, r) - h, b = mod(u - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; float e = smoothstep(0.42, 0.49, hex(g)); float wave = smoothstep(0.12, 0.0, abs(vO.y - fract(uTime * 0.45) * 1.3)); float al = pow(f, 2.2) * 0.8 + e * (0.12 + 0.35 * f + wave * 0.5) + smoothstep(0.1, 0.0, vO.y) * 0.55 + uHit * 0.4; al *= uC.a; vec3 c = mix(uC.rgb, vec3(1.0), pow(f, 4.0) * 0.6 + uHit * 0.4); gl_FragColor = vec4(c * al, al * 0.35); }`,
      }),
    );
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 25;
    scene.add(m);
    return m;
  });
  function dome(i, x, y, z, rx, ry, rz, c, a, hit = 0) {
    const m = domes[i];
    if (a <= 0.01) {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.position.set(x, y, -z);
    m.scale.set(rx, ry, rz);
    m.material.uniforms.uC.value.set(c[0], c[1], c[2], a);
    m.material.uniforms.uHit.value = hit;
  }

  // ---------- 6. éclairs : lignes brisées redessinées ~20 fois par seconde
  const BOLTS = Array.from({ length: 26 }, () => ({ on: false, n: 0, p: new Float32Array(16 * 3), t: 0, dur: 0.2, w: 1, c: PAL.foudre, seed: 0 }));
  let bi = 0;
  function newBolt(dur, w, c) {
    const b = BOLTS[bi];
    bi = (bi + 1) % BOLTS.length;
    b.on = true;
    b.n = 0;
    b.t = 0;
    b.dur = dur;
    b.w = w;
    b.c = c;
    b.seed = Math.random() * 100;
    return b;
  }
  function boltPt(b, x, y, z) {
    if (b.n >= 16) return;
    const o = b.n++ * 3;
    b.p[o] = x;
    b.p[o + 1] = y;
    b.p[o + 2] = z;
  }
  function zig(x1, y1, z1, x2, y2, z2, w, amp, seed, c, a, depth) {
    const L = Math.hypot(x2 - x1, y2 - y1, z2 - z1),
      n = Math.max(2, Math.min(9, Math.ceil(L / 0.75)));
    let px = x1,
      py = y1,
      pz = z1;
    for (let i = 1; i <= n; i++) {
      const k = i / n,
        e = i === n ? 0 : amp * Math.min(1, L * 0.4),
        s = seed + i * 7.13;
      const nx = x1 + (x2 - x1) * k + (hsh(s, 1) - 0.5) * 2 * e,
        ny = y1 + (y2 - y1) * k + (hsh(s, 2) - 0.5) * 1.4 * e,
        nz = z1 + (z2 - z1) * k + (hsh(s, 3) - 0.5) * 2 * e;
      seg(px, py, pz, nx, ny, nz, w * 5.2, T.RAYON, c[0], a * 0.42, true);
      seg(px, py, pz, nx, ny, nz, w * 1.5, T.RAYON, c[1], a, true);
      if (depth > 0 && hsh(s, 4) < 0.34) {
        const an = (hsh(s, 5) - 0.5) * 6.28,
          r = 0.5 + hsh(s, 6) * 1.1;
        zig(
          nx,
          ny,
          nz,
          nx + Math.sin(an) * r,
          Math.max(0.1, ny + (hsh(s, 7) - 0.4) * 0.8),
          nz + Math.cos(an) * r,
          w * 0.5,
          amp * 0.7,
          s + 3,
          c,
          a * 0.75,
          0,
        );
      }
      px = nx;
      py = ny;
      pz = nz;
    }
  }
  function drawBolts(dt) {
    for (const b of BOLTS) {
      if (!b.on) continue;
      b.t += dt;
      const k = b.t / b.dur;
      if (k >= 1) {
        b.on = false;
        continue;
      }
      const a = k < 0.5 ? 1 : (1 - k) * 2,
        sd2 = b.seed + Math.floor(b.t * 22) * 3.7;
      for (let i = 0; i < b.n - 1; i++) {
        const o = i * 3;
        zig(b.p[o], b.p[o + 1], b.p[o + 2], b.p[o + 3], b.p[o + 4], b.p[o + 5], b.w * (0.7 + 0.3 * a), 0.36, sd2 + i * 31, b.c, a, 1);
      }
      for (let i = 0; i < b.n; i++) {
        const o = i * 3;
        sprite(b.p[o], b.p[o + 1], b.p[o + 2], 1.5 * b.w * 6 * (0.6 + 0.4 * a) * (i ? 1 : 0.7), T.LUEUR, b.c[0], a * 0.75, true);
      }
    }
  }
  // éclair entre points de la sim ([x,z])
  function bolt(pts, el, w = 0.12, dur = 0.2) {
    const b = newBolt(dur, w, palOf(el));
    const n = Math.min(16, pts.length);
    for (let i = 0; i < n; i++) boltPt(b, pts[i][0], i ? 0.6 : 0.75, pts[i][1]);
  }

  // ---------- recettes
  const R = Math.random,
    rs = (a) => (R() - 0.5) * 2 * a;
  const lite = () => budget;
  function ring(x, z, s0, s1, c, a = 0.9, dur = 0.4, delay = 0) {
    splat(D.ONDE, x, z, s0, s1, c, a, dur, delay);
  }
  function sparks(x, y, z, n, c, sp = 6, size = 0.14) {
    n = Math.ceil(n * lite());
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28,
        v = sp * (0.4 + R() * 0.8);
      part(
        x,
        y,
        z,
        Math.sin(a) * v,
        sp * (0.25 + R() * 0.7),
        Math.cos(a) * v,
        0.22 + R() * 0.28,
        size,
        size * 0.4,
        T.TRAIT,
        c,
        1,
        true,
        16,
        1.2,
        0,
        0,
        0.055,
      );
    }
  }
  function smoke(x, y, z, n, size, c, a = 0.5, dur = 0.8, spread = 0.5) {
    n = Math.ceil(n * lite());
    for (let i = 0; i < n; i++)
      part(
        x + rs(spread),
        y + R() * spread,
        z + rs(spread),
        rs(0.8),
        0.7 + R() * 1.1,
        rs(0.8),
        dur * (0.7 + R() * 0.6),
        size * 0.5,
        size * (1.1 + R() * 0.6),
        T.FUMEE,
        c,
        a,
        false,
        -0.4,
        1.4,
        R() * 6.28,
        rs(1),
      );
  }
  const SM_D = rgb('#8a7f7c'),
    POUSS = rgb('#d8c7a4'),
    CREME = rgb('#fff2cf'),
    FEUB = [1, 1, 1],
    BOIS = [rgb('#b8762f'), rgb('#8a531d'), rgb('#d99a4c')],
    FER = rgb('#5b6478'),
    PIERRE = [rgb('#cfc4ae'), rgb('#a99e89'), rgb('#e6dcc6')];
  const POUDRE = rgb('#cfc3ad');
  let foule = 0; // explosions récentes : plus il y en a, moins chacune est fournie. Les nombres et les portes restent lisibles.
  function explosion(x, z, r, el = 'explosif', big = false, y = 0.4) {
    const charge = foule,
      dens = lite() / (1 + charge * 0.5),
      p = palOf(el),
      S = Math.max(0.7, Math.min(2.6, r)) * (charge > 5 ? 0.82 : 1),
      fire = el === 'explosif' || el === 'feu' || el === 'balle';
    foule += big ? 1.4 : 1;
    ring(x, z, S * 0.7, S * (big ? 2.8 : 2.1), p[1], big ? 0.95 : 0.75, 0.34);
    if (charge > 9) return sparks(x, y + 0.3, z, 4, p[1], 7, 0.16); // au-delà d'une dizaine à la fois : une onde et des étincelles
    part(x, y + 0.5, z, 0, 0, 0, 0.1, S * 2, S * 2.6, T.LUEUR, p[0], 0.8, true);
    part(x, y + 0.4, z, 0, 0, 0, 0.09, S * 1.4, S * 1.8, T.ECLAT, p[1], 1, true, 0, 0, R() * 6);
    if (fire) {
      const n = Math.ceil((big ? 11 : 6) * dens);
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28,
          d = Math.sqrt(R()) * S * 0.6;
        part(
          x + Math.sin(a) * d,
          y + R() * S * 0.4,
          z + Math.cos(a) * d,
          Math.sin(a) * S,
          1.1 + R() * 2.2,
          Math.cos(a) * S,
          0.32 + R() * 0.3,
          S * 0.55,
          S * (0.9 + R() * 0.4),
          T.FEU,
          FEUB,
          1,
          false,
          -1,
          2.6,
          R() * 6.28,
          rs(2.4),
          0,
          R() * 0.05,
        );
      }
      if (big || R() < dens) smoke(x, y + S * 0.4, z, (big ? 3 : 1) * dens, S * 0.8, SM_D, 0.26, big ? 0.8 : 0.55, S * 0.4);
      if (big || R() < 0.4) splat(D.BRULURE, x, z, S * 1.3, S * 1.5, SM_D, big ? 0.4 : 0.24, big ? 3 : 1.5);
      for (let i = 0; i < (big ? 9 : 4) * dens; i++) debris(x, 0.4, z, rs(5 + S), 4 + R() * 6, rs(5 + S), 0.09 + R() * 0.12, 1 + R(), i % 2 ? SM_D : PIERRE[i % 3]);
    } else {
      const n = Math.ceil(7 * dens);
      for (let i = 0; i < n; i++)
        part(
          x + rs(S * 0.6),
          y + R() * 0.6,
          z + rs(S * 0.6),
          rs(2),
          1 + R() * 2.4,
          rs(2),
          0.35 + R() * 0.25,
          S * 0.35,
          S * 0.85,
          T.FUMEE,
          p[0],
          0.6,
          false,
          0,
          2,
          R() * 6,
        );
      if (el === 'givre') {
        shards(x, 0.4, z, 9 * dens, p[1], 0.85);
        for (let i = 0; i < 5 * dens; i++) part(x + rs(S), 0.5 + R(), z + rs(S), rs(1), 1 + R(), rs(1), 0.8, 0.35, 0.2, T.FLOCON, p[1], 0.95, true, 1.5, 1, R() * 6, rs(3));
      }
      if (el === 'acide') splash(x, 0.3, z, 8 * dens, p[0]);
    }
    sparks(x, y + 0.3, z, (big ? 14 : 7) * dens, p[1], 7 + S * 1.6, 0.17);
  }
  function shards(x, y, z, n, c, emis = 0.6) {
    n = Math.ceil(n * lite());
    for (let i = 0; i < n; i++)
      debris(x + rs(0.25), y + R() * 0.4, z + rs(0.25), rs(4.5), 2.5 + R() * 4.5, rs(4.5), 0.08 + R() * 0.12, 1.5 + R() * 1.6, c, emis, 0.8);
  }
  function splash(x, y, z, n, c) {
    for (let i = 0; i < n; i++)
      part(x, y, z, rs(3.6), 2 + R() * 3.4, rs(3.6), 0.5 + R() * 0.3, 0.2 + R() * 0.2, 0.08, T.BULLE, c, 0.95, false, 13, 0.4);
  }
  function wood(x, y, z, r) {
    const n = Math.ceil(20 * lite());
    for (let i = 0; i < n; i++)
      debris(x + rs(r), y + rs(r * 0.6), z + rs(r * 0.6), rs(5.5), 3 + R() * 5.5, rs(4) + 1, 0.12 + R() * 0.13, 2 + R() * 3, BOIS[i % 3], 0, 1.3);
    for (let i = 0; i < 5; i++) debris(x + rs(r), y, z, rs(4), 3 + R() * 4, rs(4), 0.15, 2.6, FER, 0, 1.3);
    smoke(x, y * 0.5, z, 6, r * 1.5, POUSS, 0.55, 0.7, r);
    part(x, y, z, 0, 0, 0, 0.12, r * 3, r * 4, T.LUEUR, CREME, 0.9, true);
    ring(x, z, r, r * 4, CREME, 0.7, 0.35);
  }
  function stone(x, y, z, n, w) {
    for (let i = 0; i < n; i++)
      debris(x + rs(w), y + R() * 1.4, z + rs(0.4), rs(4), 2 + R() * 5, rs(4) + 1.5, 0.14 + R() * 0.24, 1 + R() * 0.8, PIERRE[i % 3], 0, 1.4);
    smoke(x, 0.5, z, 5, 2.2, POUDRE, 0.6, 1, w * 0.6);
  }

  return {
    T,
    D,
    PAL,
    uniforms: shared,
    sprite,
    seg,
    part,
    decal,
    panel,
    debris,
    dome,
    bolt,
    newBolt,
    boltPt,
    explosion,
    ring,
    sparks,
    smoke,
    shards,
    wood,
    stone,
    setBudget(k) {
      budget = k;
    },
    get budget() {
      return budget;
    },
    begin() {
      spr.begin();
      dec.begin();
      pan.begin();
      for (const m of domes) m.visible = false;
    },
    end(dt, time) {
      shared.uTime.value = time % 1000;
      foule *= Math.exp(-3.5 * dt);
      stepParts(dt);
      drawBolts(dt);
      writeParts(0);
      writeParts(1);
      spr.end();
      for (const s of SP) {
        if (!s.on) continue;
        s.t += dt;
        if (s.t < 0) continue;
        const k = s.t / s.dur;
        if (k >= 1) {
          s.on = false;
          continue;
        }
        const e = 1 - (1 - k) * (1 - k),
          w = s.s0 + (s.s1 - s.s0) * e;
        decal(s.kind, s.x, s.z, w, w, 0, s.c, s.a * (s.kind === D.BRULURE ? Math.min(1, (1 - k) * 2) : 1 - k), k, s.seed);
      }
      dec.end();
      pan.end();
      stepDebris(dt);
    },
    clear() {
      pn = 0;
      bn = 0;
      foule = 0;
      for (const s of SP) s.on = false;
      for (const b of BOLTS) b.on = false;
    },
    dispose() {
      for (const b of [spr, dec, pan, deb]) {
        b.geo.dispose();
        b.mesh.material.dispose();
        scene.remove(b.mesh);
      }
      for (const m of domes) {
        m.material.dispose();
        scene.remove(m);
      }
      domeGeo.dispose();
      atlas.dispose();
    },
  };
}
