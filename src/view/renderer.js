// Moteur de rendu : caméra, unités instanciées animées dans le vertex shader, portes, barils, pièges, projectiles, effets, vignettes.
// Lecture seule de la sim (voir CONTRACT.md). z de la sim vers l'avant ⇒ z three = -z.
import * as THREE from 'three';
import { bend, BEND_GLSL, applyBend, bendVec } from './bend.js';
import { buildSoldier, buildHero, buildEnemy, buildBoss, buildWeapon, buildProp } from './models.js';
import { buildWorld } from './worlds.js';
import { createFx, Batch, rgb, T, D, PAL, palOf } from './fx.js';
import { createLabels, STYLES } from './labels.js';
import { WEAPONS } from '../data/weapons.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { HEROES } from '../data/heroes.js';
import { WORLDS } from '../data/worlds.js';

const { sin, cos, abs, min, max, sqrt, atan2, floor, ceil, round, PI, exp } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - exp(-k * dt));
const rnd = (a) => (Math.random() - 0.5) * 2 * a;
const lin = (h) => {
  const c = new THREE.Color(h);
  return [c.r, c.g, c.b];
};
const PLUS = 43,
  FOIS = 215,
  MOINS = 0x2212,
  DIVISE = 247;

// Couleurs d'équipe (linéaires, pour les figurines) et teintes d'effets (sRGB)
const BLEU = lin('#2673ff'),
  ROUGE = lin('#e3202d'),
  GRIS = lin('#a3aebd'),
  VERT = lin('#4fd67e'),
  BLANC = [1, 1, 1];
const TEINTE = {
  fantassin: ROUGE,
  rat: lin('#c92230'),
  loup: lin('#d11a2b'),
  brute: lin('#cc1626'),
  bouclier: lin('#e0202e'),
  chevalier: lin('#b80f1f'),
  archer: lin('#f0353a'),
  bombeur: lin('#f04a24'),
  chaman: lin('#d81a4a'),
  chauvesouris: lin('#c81a3a'),
  drake: lin('#e02418'),
  gelee: lin('#ff2f45'),
  geleette: lin('#ff4a58'),
  spectre: lin('#ff5468'),
  squelette: lin('#d2262f'),
  necro: lin('#b8123c'),
  cavalier: lin('#c8141f'),
  mage: lin('#d02058'),
  golem: lin('#c4202a'),
  tour: ROUGE,
  baliste: ROUGE,
  gobelin: lin('#ff8a1c'),
};
const PAS = { rat: 24, loup: 15, brute: 7.5, golem: 5, cavalier: 13, chauvesouris: 17, drake: 7, geleette: 13, gelee: 9 };
const E = {
  bleu: rgb('#3f8cff'),
  azur: rgb('#2f7bff'),
  cyan: rgb('#7fe3ff'),
  rouge: rgb('#f3141f'),
  rougeV: rgb('#e3212f'),
  gelee: rgb('#46c832'),
  or: rgb('#ffc23a'),
  orV: rgb('#ffe9a8'),
  vert: rgb('#5fe08a'),
  violet: rgb('#a35cff'),
  blanc: [1, 1, 1],
  creme: rgb('#fff2cf'),
  noir: [0, 0, 0],
  fumee: rgb('#e6dccb'),
  gris: rgb('#aab4c2'),
  glace: rgb('#bfefff'),
  orange: rgb('#ff8a2a'),
  sombre: rgb('#4a4350'),
  rayon: rgb('#ff35c2'),
  balle: rgb('#ffa012'),
};
const PORTES = { bon: rgb('#1f9bff'), mauvais: rgb('#ff2f3c'), buff: rgb('#ffae1a'), cache: rgb('#8a46ff') };
const BUFFS = {
  cadence: ['Cadence', '+25 %'],
  degats: ['Dégâts', '+25 %'],
  portee: ['Portée', '+25 %'],
  bouclier: ['Bouclier', '+10'],
  arme: ['Armes', '+2 niv.'],
  ultime: ['Ultime', 'prêt'],
};
const CWEAPON = Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, rgb(w.color)]));

// ====================================================================== matière « jouet laqué »
const commun = {
  uTime: { value: 0 },
  uKey: { value: new THREE.Vector3(0.3, 0.85, 0.45).normalize() },
  uEnvHi: { value: new THREE.Color(1, 1, 1) },
  uFill: { value: 0 },
};
// Transformation d'une figurine : iA pos+échelle · iB lacet, phase, course, geste · iC teinte+flash · iD gel, effacement, brûlure, culbute
const UNIT_GLSL = /* glsl */ `
attribute vec4 iA, iB, iC, iD, aPiv; attribute float part, team; uniform float uTime;
vec3 uN;
vec3 unite(vec3 p, vec3 n){
  float ph = iB.y, run = iB.z, g = iB.w, s = sin(ph), hc = aPiv.w, H = hc * 2.0, a = 0.0; vec3 v = aPiv.xyz;
  if (part > 0.5 && part < 1.5) a = s * 0.95 * run;
  else if (part > 1.5 && part < 2.5) a = -s * 0.95 * run;
  else if (part > 2.5 && part < 3.5) { a = s * 0.07 * run + max(g, 0.0) * 0.16 + min(g, 0.0) * 1.25; p.z += max(g, 0.0) * 0.11 * H; }
  else if (part > 4.5 && part < 5.5) a = (0.14 + 0.1 * sin(ph * 0.9 + position.y * 4.0)) * (0.35 + run);
  if (a != 0.0) { float ca = cos(a), sa = sin(a); vec3 q = p - v; p = v + vec3(q.x, q.y * ca + q.z * sa, -q.y * sa + q.z * ca); n = vec3(n.x, n.y * ca + n.z * sa, -n.y * sa + n.z * ca); }
  if (part > 5.5) { float w = sign(position.x) * (0.25 + 0.75 * s), cw = cos(w), sw = sin(w); vec3 q = p - v; p = v + vec3(q.x * cw - q.y * sw, q.x * sw + q.y * cw, q.z); n = vec3(n.x * cw - n.y * sw, n.x * sw + n.y * cw, n.z); }
  if (part < 3.5 || part > 4.5) {                    // rebond et buste penché vers l'avant (le socle reste au sol)
    float up = smoothstep(0.25, 0.6, position.y / H); p.y += (abs(cos(ph)) * 0.075 * run + (1.0 - run) * 0.008 * sin(uTime * 2.6 + iA.x * 3.0 + iA.z)) * H;
    p.z -= up * p.y * 0.11 * run; p.x += up * s * 0.018 * run * H;
  }
  if (iD.w != 0.0) { float cs = cos(iD.w), sn = sin(iD.w); p.y -= hc; p = vec3(p.x, p.y * cs - p.z * sn, p.y * sn + p.z * cs); n = vec3(n.x, n.y * cs - n.z * sn, n.y * sn + n.z * cs); p.y += hc; }
  p *= iA.w; float c = cos(iB.x), t = sin(iB.x); uN = vec3(n.x * c + n.z * t, n.y, -n.x * t + n.z * c);
  return vec3(p.x * c + p.z * t, p.y, -p.x * t + p.z * c) + iA.xyz;
}`;
// Accessoire : iA pos + voile de couleur · iB quaternion · iC teinte+flash · iD échelle xyz + lueur
const PROP_GLSL = /* glsl */ `
attribute vec4 iA, iB, iC, iD; attribute float part, team;
vec3 uN; vec3 qrot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 unite(vec3 p, vec3 n){ uN = normalize(qrot(iB, n / iD.xyz)); return qrot(iB, p * iD.xyz) + iA.xyz; }`;
const FRAG_PARS = /* glsl */ `
varying vec4 vTint, vEtat; varying float vTeam; uniform float uTime, uFill; uniform vec3 uKey, uEnvHi;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

function laque(prop) {
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x3a3a3a, shininess: 42 });
  return applyBend(
    mat,
    (sh) => {
      Object.assign(sh.uniforms, commun);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${prop ? PROP_GLSL : UNIT_GLSL}\nvarying vec4 vTint, vEtat; varying float vTeam;`)
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 pMonde = unite(position, normal); vec3 objectNormal = uN; vTint = iC; vTeam = team; vEtat = ${prop ? 'vec4(0.0, 0.0, iD.w, iA.w)' : 'vec4(iD.xyz, 0.0)'};`,
        )
        .replace('#include <begin_vertex>', 'vec3 transformed = pMonde;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        if (vEtat.y > 0.01 && ign(gl_FragCoord.xy) < vEtat.y) discard;
        diffuseColor.rgb *= mix(vec3(1.0), vTint.rgb, vTeam);
        { float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb * (0.12 + lum * 2.1), vEtat.w); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.72, 1.0) * (0.45 + lum), vEtat.x * 0.85); }`,
        )
        .replace('#include <specularmap_fragment>', 'float specularStrength = mix(0.35, 1.0, max(vTeam, vEtat.x));')
        .replace(
          '#include <emissivemap_fragment>',
          `{
        vec3 V = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 3.0); vec3 rw = (vec4(reflect(-V, normal), 0.0) * viewMatrix).xyz, nw = (vec4(normal, 0.0) * viewMatrix).xyz;
        float gloss = mix(0.3, 1.0, max(vTeam, vEtat.x)), boite = smoothstep(0.88, 0.95, dot(rw, uKey));                 // reflet de « boîte à lumière » net, façon vernis
        totalEmissiveRadiance += uEnvHi * (boite * 0.5 + fr * 0.55 * smoothstep(-0.2, 0.8, nw.y + 0.35)) * gloss;
        totalEmissiveRadiance += diffuseColor.rgb * uEnvHi * uFill * (0.6 + 0.4 * max(0.0, dot(normal, V)));
        totalEmissiveRadiance += vec3(1.0, 0.33, 0.04) * vEtat.z * (0.55 + 0.45 * sin(uTime * 23.0 + vViewPosition.y * 9.0)) * (0.35 + fr);
        totalEmissiveRadiance += vec3(0.35, 0.8, 1.0) * vEtat.x * (fr * 0.9 + 0.08); }`,
        )
        .replace(
          '#include <opaque_fragment>',
          '{ float ec = clamp(vTint.a, 0.0, 1.0); outgoingLight = mix(outgoingLight * (1.0 + 1.6 * ec), vec3(1.0, 0.97, 0.92), ec * ec * ec * 0.82); }\n#include <opaque_fragment>',
        );
    },
    prop ? '-accessoire' : '-figurine',
  );
}
// Profondeur pour la carte d'ombre : même transformation, sans courbure (les ombres vivent dans l'espace droit)
function profondeur(prop) {
  const mat = new THREE.MeshDepthMaterial();
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = commun.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${prop ? PROP_GLSL : UNIT_GLSL}`)
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = unite(position, vec3(0.0, 1.0, 0.0));${prop ? '' : ' if (iD.y > 0.5) transformed.y = -50.0;'}`,
      );
  };
  mat.customProgramCacheKey = () => (prop ? 'ombre-accessoire' : 'ombre-figurine');
  return mat;
}

// Pivots d'articulation calculés une fois par géométrie : hanches (par patte), épaules, ailes, cape. w = mi-hauteur du corps.
function pivoter(g) {
  if (g.attributes.aPiv) return g;
  const pos = g.attributes.position,
    n = pos.count,
    u = g.userData || {};
  if (!g.boundingBox) g.computeBoundingBox();
  const part0 = g.attributes.part ? g.attributes.part.array : new Float32Array(n),
    part = new Float32Array(n);
  part.set(part0);
  const H = u.h || g.boundingBox.max.y,
    piv = new Float32Array(n * 4),
    hip = u.hip || H * 0.38;
  if (!g.attributes.team) g.setAttribute('team', new THREE.BufferAttribute(new Float32Array(n), 1));
  for (const P of [1, 2]) {
    // pattes avant et arrière séparées quand la part est longue (quadrupèdes)
    let z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < n; i++)
      if (part0[i] === P) {
        const z = pos.getZ(i);
        z0 = min(z0, z);
        z1 = max(z1, z);
      }
    if (z1 < z0) continue;
    const quad = z1 - z0 > H * 0.55,
      mid = (z0 + z1) / 2,
      sum = [0, 0],
      cnt = [0, 0];
    for (let i = 0; i < n; i++)
      if (part0[i] === P) {
        const k = quad && pos.getZ(i) > mid ? 1 : 0;
        if (pos.getY(i) > hip * 0.6) {
          sum[k] += pos.getZ(i);
          cnt[k]++;
        }
      }
    for (let i = 0; i < n; i++)
      if (part0[i] === P) {
        const k = quad && pos.getZ(i) > mid ? 1 : 0;
        piv[i * 4 + 1] = hip;
        piv[i * 4 + 2] = cnt[k] ? sum[k] / cnt[k] : 0;
      }
  }
  let yb = 0,
    zb = 0,
    cb = 0,
    x0 = 1e9,
    yw = 0; // cape : haut de la part ; ailes : attache au corps
  for (let i = 0; i < n; i++)
    if (part0[i] === 5) {
      yb = max(yb, pos.getY(i));
      x0 = min(x0, abs(pos.getX(i)));
    }
  for (let i = 0; i < n; i++)
    if (part0[i] === 5) {
      if (pos.getY(i) > yb * 0.88) {
        zb += pos.getZ(i);
        cb++;
      }
      if (abs(pos.getX(i)) < x0 + 0.05) yw = max(yw, pos.getY(i));
    }
  for (let i = 0; i < n; i++) {
    if (part0[i] === 3) {
      piv[i * 4 + 1] = H * 0.58;
    } else if (part0[i] === 5) {
      if (u.wings) {
        part[i] = 6;
        piv[i * 4] = (pos.getX(i) > 0 ? 1 : -1) * x0;
        piv[i * 4 + 1] = yw;
      } else {
        piv[i * 4 + 1] = yb;
        piv[i * 4 + 2] = cb ? zb / cb : 0;
      }
    }
    piv[i * 4 + 3] = H * 0.5;
  }
  g.setAttribute('part', new THREE.BufferAttribute(part, 1));
  g.setAttribute('aPiv', new THREE.BufferAttribute(piv, 4));
  return g;
}
// Géométrie de secours si un modèle manque : une simple quille colorée
function secours(h = 0.9, team = 1) {
  const g = new THREE.CapsuleGeometry(h * 0.24, h * 0.5, 3, 8).toNonIndexed();
  g.translate(0, h * 0.5, 0);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.9), 3));
  g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('team', new THREE.BufferAttribute(new Float32Array(n).fill(team), 1));
  g.userData = { h, hip: h * 0.35 };
  g.computeBoundingBox();
  return g;
}
const geos = new Map();
function geo(key, build) {
  let g = geos.get(key);
  if (!g) {
    try {
      g = build();
      if (!g || !g.attributes || !g.attributes.position) throw new Error('vide');
    } catch (err) {
      console.warn('Modèle indisponible :', key, err && err.message);
      g = secours();
    }
    if (!g.boundingBox) g.computeBoundingBox();
    geos.set(key, g);
  }
  return g;
}

export const NIVEAUX = {
  haute: [
    { pr: 2, sh: 2048 },
    { pr: 1.5, sh: 2048 },
    { pr: 1.25, sh: 1024 },
    { pr: 1.25, sh: 0 },
  ],
  moyenne: [
    { pr: 1.5, sh: 1024 },
    { pr: 1.25, sh: 1024 },
    { pr: 1.25, sh: 0 },
  ],
  basse: [
    { pr: 1.25, sh: 0 },
    { pr: 1, sh: 0 },
  ],
};

// Niveau factice pour les décors hors partie (menus, vignettes)
const fauxNiveau = (w, ambience = 'jour') => {
  const W = WORLDS[w - 1] || WORLDS[0];
  return {
    id: 'menu-' + W.id,
    world: W.id,
    index: 1,
    n: (W.id - 1) * 12 + 1,
    nom: W.nom,
    mode: 'assaut',
    seed: 4200 + W.id * 17,
    width: 10,
    length: 420,
    speed: 3,
    curve: [0, 0],
    ambience,
    theme: W.theme,
    rule: W.rule,
    variant: W.id % 4,
    mutators: [],
    boss: null,
    entities: [],
    intel: { fams: {}, enemies: [], reco: [] },
    objectives: [],
    power: 1,
  };
};

export function createRenderer(canvas, opts = {}) {
  const gl = new THREE.WebGLRenderer({
    canvas,
    antialias: opts.antialias !== false,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  gl.outputColorSpace = THREE.SRGBColorSpace;
  gl.toneMapping = THREE.NoToneMapping;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.info.autoReset = false;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe0ea, 50, 140);
  const camera = new THREE.PerspectiveCamera(40, 0.46, 1.5, 420);
  camera.rotation.order = 'YXZ';
  const sun = new THREE.DirectionalLight(0xffffff, 2.7),
    hemi = new THREE.HemisphereLight(0xffffff, 0x998877, 1.5);
  scene.add(sun, sun.target, hemi);
  sun.castShadow = true;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 1.4;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 130;
  sun.shadow.camera.up.set(0, 0, -1);
  const sunDir = new THREE.Vector3(0.5, 0.8, 0.3);

  // ---------- ciel
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, ecl: { value: 0 } },
      vertexShader:
        'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); gl_Position = p; }',
      fragmentShader:
        'uniform vec3 a, b, c; uniform float ecl; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 k = y > 0.0 ? mix(b, a, pow(smoothstep(0.0, 0.75, y), 0.7)) : mix(b, c, smoothstep(0.0, -0.35, y)); gl_FragColor = vec4(k + vec3(0.55, 0.62, 0.8) * ecl * (0.4 + max(y, 0.0)), 1.0);\n#include <colorspace_fragment>\n}',
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  scene.add(sky);

  // ---------- lots instanciés, créés à la demande
  const mU = laque(false),
    mP = laque(true),
    dU = profondeur(false),
    dP = profondeur(true);
  const batches = [];
  function lot(g, prop, cap, cast = true) {
    const b = new Batch(scene, g, prop ? mP : mU, cap, 4, 0);
    b.mesh.castShadow = cast;
    b.mesh.receiveShadow = true;
    b.mesh.customDepthMaterial = prop ? dP : dU;
    b.h = g.userData.h || (g.boundingBox ? g.boundingBox.max.y : 1);
    b.g = g;
    batches.push(b);
    return b;
  }
  const soldatsLot = new Map(),
    herosLot = new Map(),
    ennemisLot = new Map(),
    lointainLot = new Map(),
    bossLot = new Map(),
    propLot = new Map(),
    armesLot = new Map();
  const get = (map, id, mk) => {
    let b = map.get(id);
    if (!b) {
      b = mk(id);
      map.set(id, b);
    }
    return b;
  };
  const mkSoldat = (id) => lot(pivoter(geo('s:' + id, () => buildSoldier(id === 'nu' ? null : id))), false, 300);
  const mkHeros = (id) => lot(pivoter(geo('h:' + id, () => buildHero(id))), false, 4);
  const mkEnnemi = (id) => lot(pivoter(geo('e:' + id, () => buildEnemy(id))), false, 460),
    mkLointain = (id) => lot(pivoter(geo('e:' + id, () => buildEnemy(id))), false, 460, false);
  const mkBoss = (id) => lot(pivoter(geo('b:' + id, () => buildBoss(id))), false, 6);
  const mkArme = (id) =>
    lot(
      geo('a:' + id, () => {
        const g = buildWeapon(id);
        parts(g);
        return g;
      }),
      true,
      12,
    );
  const mkProp = (id) =>
    lot(
      geo('p:' + id, () => {
        const g = id === 'dalle' ? dalle() : buildProp(id);
        parts(g);
        return g;
      }),
      true,
      id === 'pic' || id === 'muret' ? 420 : id === 'carreau' || id === 'fleche' || id === 'missile' ? 220 : 90,
    );
  const parts = (g) => {
    const n = g.attributes.position.count;
    for (const k of ['part', 'team']) if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n), 1));
  };
  function dalle() {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    g.translate(0, 0.5, 0);
    g.deleteAttribute('uv');
    const n = g.attributes.position.count,
      c = lin('#565f70');
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = c[0];
      a[i * 3 + 1] = c[1];
      a[i * 3 + 2] = c[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }
  const P = (id) => get(propLot, id, mkProp);
  const masse = lot(pivoter(geo('e:fantassin', () => buildEnemy('fantassin'))), false, 420, false); // horde géante de la poursuite : trop serrée pour que ses ombres se voient

  // écriture d'une instance ; face : 0 = vers l'avant (+z sim)
  function putU(b, x, y, z, s, face, ph, run, gest, c, flash, gel = 0, ghost = 0, burn = 0, spin = 0) {
    const o = b.next();
    if (o < 0) return;
    const d = b.data;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = -z;
    d[o + 3] = s;
    d[o + 4] = -face;
    d[o + 5] = ph;
    d[o + 6] = run;
    d[o + 7] = gest;
    d[o + 8] = c[0];
    d[o + 9] = c[1];
    d[o + 10] = c[2];
    d[o + 11] = flash;
    d[o + 12] = gel;
    d[o + 13] = ghost;
    d[o + 14] = burn;
    d[o + 15] = spin;
  }
  function putP(b, x, y, z, sx, sy, sz, face = 0, pitch = 0, roll = 0, c = BLANC, flash = 0, voile = 0, lueur = 0) {
    const o = b.next();
    if (o < 0) return;
    const d = b.data,
      c1 = cos(pitch / 2),
      s1 = sin(pitch / 2),
      c2 = cos(-face / 2),
      s2 = sin(-face / 2),
      c3 = cos(roll / 2),
      s3 = sin(roll / 2);
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = -z;
    d[o + 3] = voile;
    d[o + 4] = s1 * c2 * c3 + c1 * s2 * s3;
    d[o + 5] = c1 * s2 * c3 - s1 * c2 * s3;
    d[o + 6] = c1 * c2 * s3 - s1 * s2 * c3;
    d[o + 7] = c1 * c2 * c3 + s1 * s2 * s3;
    d[o + 8] = c[0];
    d[o + 9] = c[1];
    d[o + 10] = c[2];
    d[o + 11] = flash;
    d[o + 12] = sx;
    d[o + 13] = sy;
    d[o + 14] = sz;
    d[o + 15] = lueur;
  }

  const fx = createFx(scene),
    lab = createLabels(scene);
  const S = STYLES;

  // ====================================================================== état du rendu
  let W = 390,
    H = 844,
    dpr = 2,
    world = null,
    level = null,
    time = 0,
    quality = 'haute',
    tier = 0,
    lost = false,
    disposed = false,
    A = 0,
    shakeOn = opts.shake !== false,
    ombres = true;
  const adaptatif = opts.adaptive !== false;
  let adaptive = adaptatif,
    menuKey = '',
    menuZ = 0,
    menuT = 0;
  const stats = { calls: 0, tris: 0, fps: 60, dpr: 2, tier: 0, geometries: 0, textures: 0 };
  const cam = { x: 0, z: 0, yaw: 0, pitch: 0.75, ndc: -0.52, D: 31, W: 11, trauma: 0, tLevel: 0, snap: true, orbit: 0, punch: 0 };
  const qs = { shown: 0, target: 0, pop: 0, flash: 0, good: true, loss: 0, lossT: 0, lx: 0, lz: 0, gold: 0, goldT: 0 };
  const recoil = new Float32Array(220);
  let tirI = 0,
    dome = 0,
    domeHit = 0,
    joie = 0;
  const bombes = []; // explosions différées (mort de boss, bombardement)
  const rails = Array.from({ length: 8 }, () => ({ t: 9, x1: 0, z1: 0, x2: 0, z2: 0, w: 1 }));
  let ri = 0;
  // la sim ne décrit un rayon continu que ~15 fois par seconde : on garde les faisceaux ici et on les fait glisser d'une origine à l'autre
  const faisceaux = Array.from({ length: 16 }, () => ({ t: 9, x1: 0, z1: 0, x2: 0, z2: 0, power: 1, el: 'arcane', w: 'laser' }));

  // ---------- cadavres : physique simple dans des tableaux fixes
  const NC = 110,
    C = { b: new Array(NC).fill(null), c: new Array(NC).fill(ROUGE), v: new Float32Array(NC * 12) };
  let ci = 0;
  function cadavre(b, x, y, z, vx, vy, vz, s, c) {
    const o = ci * 12;
    C.b[ci] = b;
    C.c[ci] = c;
    const v = C.v;
    v[o] = x;
    v[o + 1] = y;
    v[o + 2] = z;
    v[o + 3] = vx;
    v[o + 4] = vy;
    v[o + 5] = vz;
    v[o + 6] = Math.random() * 6.28;
    v[o + 7] = 0.01;
    v[o + 8] = (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 9);
    v[o + 9] = 0;
    v[o + 10] = s;
    v[o + 11] = 0;
    ci = (ci + 1) % NC;
  }
  function dessineCadavres(dt) {
    const v = C.v;
    for (let i = 0; i < NC; i++) {
      const b = C.b[i];
      if (!b) continue;
      const o = i * 12,
        t = (v[o + 9] += dt);
      if (t > 1.7) {
        C.b[i] = null;
        continue;
      }
      if (!v[o + 11]) {
        v[o + 4] -= 19 * dt;
        v[o] += v[o + 3] * dt;
        v[o + 1] += v[o + 4] * dt;
        v[o + 2] += v[o + 5] * dt;
        v[o + 7] += v[o + 8] * dt;
        if (v[o + 1] < 0 && v[o + 4] < 0) {
          v[o + 1] = 0;
          if (v[o + 4] < -5) {
            v[o + 4] *= -0.3;
            v[o + 3] *= 0.5;
            v[o + 5] *= 0.5;
          } else {
            v[o + 11] = 1;
            v[o + 8] = round((v[o + 7] - PI / 2) / PI) * PI + PI / 2;
          }
        }
      } else v[o + 7] = damp(v[o + 7], v[o + 8], 16, dt); // retombé : s'allonge au sol
      const k = smooth(1.05, 1.7, t),
        lie = v[o + 11] ? -b.h * 0.32 * v[o + 10] : 0;
      putU(
        b,
        v[o],
        v[o + 1] + lie - k * 0.7 * b.h * v[o + 10],
        v[o + 2],
        v[o + 10] * (1 - k * 0.25),
        v[o + 6],
        1.3,
        0.8,
        0,
        C.c[i],
        max(0, 0.7 - t * 5),
        0,
        0,
        0,
        v[o + 7],
      );
    }
  }

  // ====================================================================== décor et lumières
  const _c = new THREE.Color(),
    _v = new THREE.Vector3(),
    _v2 = new THREE.Vector3(),
    _ray = new THREE.Vector3();
  function mondeSecours(lv) {
    // sol de secours si worlds.js échoue
    const g = new THREE.Group(),
      m = applyBend(new THREE.MeshLambertMaterial({ color: '#cfc3ac' })),
      p = new THREE.Mesh(new THREE.PlaneGeometry(lv.width, lv.length + 100, 1, 60), m);
    p.rotation.x = -PI / 2;
    p.position.z = -lv.length / 2;
    p.receiveShadow = true;
    g.add(p);
    return {
      group: g,
      update() {},
      sky: { top: '#4f9ad8', horizon: '#cfe6f0', bottom: '#b8d8e6' },
      fog: { color: '#cfe6f0', near: 50, far: 135 },
      sun: { color: '#fff0d2', intensity: 2.7, dir: [0.6, 0.85, 0.2] },
      hemi: { sky: '#d6e8ff', ground: '#a89a86', intensity: 1.5 },
      bend: [lv.curve[0], lv.curve[1]],
      ground: { tint: '#cfc3ac' },
      dispose() {
        p.geometry.dispose();
        m.dispose();
      },
    };
  }
  function construire(lv) {
    try {
      return buildWorld(lv, quality);
    } catch (err) {
      console.warn('Décor indisponible :', err && err.message);
      return mondeSecours(lv);
    }
  }
  function appliquer(w) {
    // lumières, brume et ciel du monde
    sky.material.uniforms.a.value.set(w.sky.top);
    sky.material.uniforms.b.value.set(w.sky.horizon);
    sky.material.uniforms.c.value.set(w.sky.bottom || w.sky.horizon);
    scene.fog.color.set(w.fog.color);
    scene.fog.near = w.fog.near;
    scene.fog.far = w.fog.far;
    sun.color.set(w.sun.color);
    sun.intensity = w.sun.intensity;
    hemi.color.set(w.hemi.sky);
    hemi.groundColor.set(w.hemi.ground);
    hemi.intensity = w.hemi.intensity;
    const d = w.sun.dir;
    sunDir.set(d[0], abs(d[1]), d[2]).normalize();
    const U = fx.uniforms;
    _c.copy(scene.fog.color).convertLinearToSRGB();
    U.uFogC.value.set(_c.r, _c.g, _c.b);
    U.uFogR.value.set(w.fog.near, w.fog.far);
    U.uSun.value.copy(sunDir);
    _c.copy(sun.color)
      .multiplyScalar(sun.intensity / 3)
      .convertLinearToSRGB();
    U.uSunC.value.set(_c.r, _c.g, _c.b);
    _c.copy(hemi.color)
      .multiplyScalar(hemi.intensity / 3)
      .convertLinearToSRGB();
    U.uAmb.value.set(_c.r, _c.g, _c.b).multiplyScalar(0.85);
    commun.uEnvHi.value
      .copy(hemi.color)
      .lerp(sun.color, 0.5)
      .multiplyScalar(clamp(0.45 + sun.intensity * 0.2, 0.5, 1.05));
    commun.uKey.value.set(sunDir.x >= 0 ? 0.4 : -0.4, 0.82, 0.02).normalize(); // reflet placé pour être vu depuis la caméra de jeu
  }
  function viderDecor() {
    if (world) {
      scene.remove(world.group);
      try {
        world.dispose();
      } catch {
        /* sans gravité */
      }
      world = null;
    }
  }
  function raz() {
    aPreparer.length = 0;
    fx.clear();
    lab.clear();
    C.b.fill(null);
    recoil.fill(0);
    bombes.length = 0;
    for (const r of rails) r.t = 9;
    for (const f of faisceaux) f.t = 9;
    cam.snap = true;
    cam.trauma = 0;
    cam.orbit = 0;
    cam.tLevel = 0;
    cam.punch = 0;
    qs.shown = -1;
    qs.loss = qs.gold = 0;
    qs.pop = qs.flash = qs.vif = qs.haut = 0;
    passages.length = 0;
    dome = 0;
  }

  // Modèles du niveau construits un par image pendant l'intro : pas d'à-coup quand un piège ou une arme apparaît
  const aPreparer = [],
    PIEGES = {
      pics: ['pic', 'dalle'],
      scie: ['scie', 'dalle'],
      marteau: ['marteau', 'rondin'],
      rondins: ['rondin'],
      rondin: ['rondin'],
      laser: ['laserpoteau'],
      mine: ['mine'],
    };
  const TIRS = { arbalete: 'carreau', roquette: 'roquette', mortier: 'boulet', essaim: 'missile', boomerang: 'lame', disques: 'disque' };
  function prechauffer(lv) {
    const vus = new Set(),
      prevoir = (map, id, mk) => {
        if (!id || map.has(id) || vus.has(mk.name + id)) return;
        vus.add(mk.name + id);
        aPreparer.push(map, id, mk);
      },
      props = (l) => {
        for (const p of l) prevoir(propLot, p, mkProp);
      };
    aPreparer.length = 0;
    props(['baril', 'poteau', 'piece', 'fleche']);
    prevoir(soldatsLot, 'nu', mkSoldat);
    if (lv.boss) {
      const id = typeof lv.boss === 'string' ? lv.boss : lv.boss.id;
      if (BOSSES[id]) prevoir(bossLot, id, mkBoss);
      props(['rocher', 'epine']);
    }
    for (const e of lv.entities || []) {
      if (e.k === 'trap') props(PIEGES[e.type] || []);
      else if (e.k === 'wall') props(['muret']);
      else if (e.k === 'altar') props(['arche']);
      else if (e.k === 'bar') props([e.final ? 'barricadefinale' : 'barricade']);
      else if (e.k === 'crate' && e.content) {
        const id = e.content.t === 'arme' ? e.content.id : null;
        if (WEAPONS[id]) {
          prevoir(armesLot, id, mkArme);
          prevoir(soldatsLot, id, mkSoldat);
          if (TIRS[id]) props([TIRS[id]]);
        } else if (e.content.t === 'relique') props(['coffre']);
      }
    }
    for (const id of (lv.intel && lv.intel.enemies) || []) if (ENEMIES[id]) prevoir(ennemisLot, id, mkEnnemi);
  }
  function preparer() {
    if (!aPreparer.length) return;
    const mk = aPreparer.pop(),
      id = aPreparer.pop(),
      map = aPreparer.pop();
    get(map, id, mk);
  }

  function compiler(vieux) {
    try {
      gl.compile(scene, camera);
    } catch {
      /* compilation paresseuse ensuite */
    }
    if (vieux)
      try {
        vieux.dispose();
      } catch {
        /* sans gravité */
      }
  }
  function setLevel(lv) {
    menuKey = '';
    const vieux = world; // libéré après la compilation : les programmes communs restent en place
    world = null;
    if (vieux) scene.remove(vieux.group);
    level = lv;
    world = construire(lv);
    scene.add(world.group);
    appliquer(world);
    raz();
    prechauffer(lv);
    perf.hold = 1.2;
    compiler(vieux);
  }

  // ====================================================================== qualité adaptative : on descend, on ne remonte jamais
  const perf = { t: 0, n: 0, lents: 0, hold: 1, last: 0, lock: false, bloque: true };
  function appliquerPalier() {
    const L = NIVEAUX[quality],
      q = L[min(tier, L.length - 1)];
    const pr = min(dpr, q.pr);
    if (gl.getPixelRatio() !== pr) gl.setPixelRatio(pr);
    gl.setSize(W, H, false);
    ombres = q.sh > 0;
    if (sun.castShadow !== ombres) sun.castShadow = ombres;
    if (ombres && sun.shadow.mapSize.x !== q.sh) {
      sun.shadow.mapSize.set(q.sh, q.sh);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    fx.setBudget(quality === 'basse' ? 0.5 : tier > 1 ? 0.65 : quality === 'moyenne' ? 0.8 : 1);
    stats.dpr = pr;
    stats.tier = tier;
  }
  function mesurer(now, enJeu) {
    const d = perf.last ? (now - perf.last) / 1000 : 0;
    perf.last = now;
    if (d > 0.25) {
      // retour d'arrière-plan ou chargement : la mesure repart de zéro
      perf.hold = max(perf.hold, 1.5);
      perf.t = perf.n = perf.lents = 0;
      return;
    }
    if (d <= 0) return;
    stats.fps = stats.fps * 0.93 + (1 / d) * 0.07;
    if (!adaptive || perf.lock || !enJeu) return; // dans les menus, l'interface fausse la mesure
    if (perf.hold > 0) {
      perf.hold -= d;
      return;
    }
    perf.t += d;
    perf.n++;
    if (d > 0.0195) perf.lents++;
    if (perf.t < 2) return;
    const fps = perf.n / perf.t,
      lents = perf.lents / perf.n;
    perf.t = perf.n = perf.lents = 0;
    if (fps >= 50 || lents < 0.15) return; // quelques à-coups isolés ne disent rien du téléphone
    perf.bloque = perf.bloque && abs(fps - 30) < 1.6;
    if (tier >= NIVEAUX[quality].length - 1) {
      // toujours 30 i/s pile, même au plus bas : c'est le téléphone qui bride (mode économie). On rend la qualité, une fois pour toutes
      perf.lock = true;
      if (!perf.bloque) return;
      tier = 0;
      appliquerPalier();
      return;
    }
    tier++;
    perf.hold = 1;
    appliquerPalier();
  }

  // ====================================================================== caméra
  const tanV = Math.tan(((40 / 2) * PI) / 180);
  camera.fov = 40;
  // Place la caméra : escouade en (x,z) à la hauteur d'écran ndc, `large` unités visibles en largeur à ce niveau
  function poser(x, z, yaw, pitch, ndc, large) {
    const a = min(W / H, 0.62),
      dist = large / (2 * tanV * a),
      phi = Math.atan(-ndc * tanV),
      R = dist / cos(phi),
      up = R * sin(pitch + phi),
      back = R * cos(pitch + phi);
    camera.position.set(x + back * sin(yaw), up, -z + back * cos(yaw));
    camera.rotation.set(-pitch, yaw, 0);
  }
  // Hauteur d'écran (-1..1) d'un point au sol situé `b` unités derrière l'escouade, pour un cadrage donné
  function ndcSol(b, pitch, ndc, large) {
    const a = min(W / H, 0.62),
      phi = Math.atan(-ndc * tanV),
      R = large / (2 * tanV * a) / cos(phi);
    return -Math.tan(atan2(R * sin(pitch + phi), R * cos(pitch + phi) - b) - pitch) / tanV;
  }
  function cadrer(sim, dt) {
    const q = sim.squad,
      sx = q.px + (q.x - q.px) * A,
      sz = q.pz + (q.z - q.pz) * A,
      cz = sim.pcamZ + (sim.camZ - sim.pcamZ) * A,
      w = sim.width,
      mode = sim.mode,
      zoom = clamp((q.halfW - 2.2) * 0.35, 0, 1.4);
    let yaw = 0,
      pitch = 0.745,
      ndc = -0.52,
      large = w + 0.9 + zoom,
      tx = sx * 0.35,
      tz = cz,
      kx = 7;
    if (mode === 'arene') {
      pitch = 0.86;
      ndc = -0.16;
      large = 14.2 + zoom * 1.6;
      tx = sx;
      tz = sz;
      kx = 12;
    } else if (mode === 'defense') {
      pitch = 0.735;
      ndc = -0.55;
      large = w + 1.2;
    } else if (mode === 'poursuite') {
      if (q.turned) {
        yaw = PI;
        pitch = 0.72;
        ndc = -0.5;
      } else {
        const gap = sim.chaser ? clamp(q.z - zHorde(sim, sim.chaser.z, q.z), 3, 16) : 9;
        pitch = 0.84;
        large = w + 2.2;
        ndc = -0.45;
        for (let i = 0; i < 14 && ndcSol(gap + 2.2, pitch, ndc, large) < -0.87; i++) {
          if (ndc < -0.16) ndc += 0.07;
          else if (large < w + 4.6) large += 0.6;
        }
      }
    }
    if (sim.boss && sim.boss.on !== false) {
      large += 0.7 + clamp((W / H - 0.5) * 30, 0, 3.6); // écran court (barres de Safari) : la tête du boss reste sous sa barre de vie
      pitch -= 0.03;
    }
    if (sim.phase === 'gagne') {
      cam.orbit += dt * 0.32;
      pitch = 0.44;
      large = min(large, 3.4 + q.halfW * 1.9);
      ndc = -0.1;
      yaw += sin(min(cam.orbit, 1.4)) * 0.75;
      tx = sx;
    } else if (sim.phase === 'perdu') {
      pitch = 0.62;
      large *= 0.88;
      ndc = -0.3;
    }
    cam.tLevel += dt;
    if (cam.snap) {
      cam.snap = false;
      cam.x = tx;
      cam.yaw = yaw + 0.5;
      cam.pitch = 0.42;
      cam.ndc = -0.3;
      cam.W = 6.2;
      cam.z = tz;
    } // départ rapproché, puis montée en position de jeu
    const k = sim.phase === 'intro' || cam.tLevel < 1.4 ? 3.4 : 3;
    cam.x = damp(cam.x, tx, kx, dt);
    cam.z = mode === 'arene' ? damp(cam.z, tz, 12, dt) : tz;
    if (mode === 'poursuite' && q.turned && sim.phase === 'run') {
      cam.yaw = min(PI, cam.yaw + dt * (0.6 + 4.6 * sin(clamp(cam.yaw / PI, 0.02, 0.98) * PI)));
    } else cam.yaw = damp(cam.yaw, yaw, k, dt);
    cam.pitch = damp(cam.pitch, pitch, k, dt);
    cam.ndc = damp(cam.ndc, ndc, k, dt);
    cam.W = damp(cam.W, large, k, dt);
    cam.punch = damp(cam.punch, 0, 7, dt);
    poser(cam.x, cam.z, cam.yaw, cam.pitch, cam.ndc, cam.W * (1 - cam.punch * 0.05));
    cam.trauma = max(0, cam.trauma - dt * 1.7);
    if (shakeOn && cam.trauma > 0) {
      const s = cam.trauma * cam.trauma,
        t = time * 38;
      camera.position.x += 0.55 * s * sin(t * 1.1);
      camera.position.y += 0.4 * s * sin(t * 1.37 + 1);
      camera.rotation.z = 0.012 * s * sin(t * 0.93 + 2);
    }
    const flat = mode === 'arene' ? 0 : max(0, cos(cam.yaw));
    bend.uBend.value.set((world.bend[0] || 0) * flat, (world.bend[1] || 0) * flat, -cz, 6);
  }
  const secouer = (k) => {
    cam.trauma = min(1, max(cam.trauma, k));
  };
  function eclairer(x, z, demiL, demiW) {
    // boîte d'ombre calée sur les texels : pas de grésillement quand la caméra avance
    commun.uTime.value = time % 1000;
    if (!ombres) {
      sun.position.copy(sunDir).multiplyScalar(60);
      sun.target.position.set(0, 0, 0);
      return;
    }
    const c = sun.shadow.camera;
    if (c.right !== demiW || c.top !== demiL) {
      c.left = -demiW;
      c.right = demiW;
      c.top = demiL;
      c.bottom = -demiL;
      c.updateProjectionMatrix();
    }
    // la grille de la carte suit les axes de la lumière, pas ceux du monde
    const n = sun.shadow.mapSize.x,
      tx = (2 * demiW) / n,
      ty = (2 * demiL) / n,
      m = Math.hypot(sunDir.x, sunDir.y),
      rx = sunDir.y / m,
      ry = -sunDir.x / m,
      ux = (sunDir.z * sunDir.x) / m,
      uy = (sunDir.z * sunDir.y) / m,
      a = x * rx,
      b = x * ux + z * m,
      da = round(a / tx) * tx - a,
      db = round(b / ty) * ty - b;
    sun.target.position.set(x + rx * da + ux * db, ry * da + uy * db, -z - m * db);
    sun.position.copy(sunDir).multiplyScalar(60).add(sun.target.position);
  }
  function finCamera() {
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // ====================================================================== projection
  function project(x, y, z) {
    _v.set(x, y, -z);
    bendVec(_v);
    _v2.copy(_v).applyMatrix4(camera.matrixWorldInverse);
    const vis = _v2.z < -camera.near;
    _v.project(camera);
    return { x: (_v.x * 0.5 + 0.5) * W, y: (0.5 - _v.y * 0.5) * H, visible: vis && abs(_v.x) <= 1.05 && abs(_v.y) <= 1.05 };
  }
  function screenToGround(px, py) {
    _ray
      .set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    const o = camera.position;
    let h = 0,
      x = 0,
      z = 0;
    for (let i = 0; i < 5; i++) {
      const t = _ray.y < -1e-3 ? (h - o.y) / _ray.y : 400;
      x = o.x + _ray.x * t;
      z = o.z + _ray.z * t;
      _v.set(0, 0, z);
      bendVec(_v);
      h = _v.y;
      x -= _v.x;
    }
    return { x, z: -z };
  }

  // ====================================================================== dessin des éléments
  const NRJ = [0, 0, 0];
  function ombreRonde(x, z, r, a = 0.8) {
    if (!ombres) fx.decal(D.OMBRE, x + 0.08, z + 0.05, r * 2.5, r * 2.2, 0, E.noir, a);
  }

  function dessineEscouade(sim, dt) {
    const q = sim.squad,
      L = sim.soldiers,
      w = q.weapons[q.cur],
      b = get(soldatsLot, w ? w.id : 'nu', mkSoldat),
      gagne = sim.phase === 'gagne';
    joie = damp(joie, gagne ? 1 : 0, 6, dt);
    const mv = q.px === q.x && q.pz === q.z ? 0 : 1,
      vit = clamp((Math.hypot(q.x - q.px, q.z - q.pz) * 60) / 3, 0, 1);
    squadRun = damp(squadRun, sim.phase === 'run' || gagne ? max(vit, mv * 0.4) : 0, 9, dt);
    for (let i = 0; i < L.length; i++) {
      const s = L[i],
        x = s.px + (s.x - s.px) * A,
        z = s.pz + (s.z - s.pz) * A,
        h = (s.id * 0.618) % 1;
      let y = 0,
        sc = 1 + (h - 0.5) * 0.07,
        fl = 0,
        ph = time * 12.5 + h * 6.28,
        run = squadRun;
      const face = s.face + joie * (PI - cam.yaw);
      if (recoil[i] > 0) recoil[i] = max(0, recoil[i] - dt * 7);
      if (s.t < 0.34 && sim.time > 0.5) {
        // recrue : elle grandit en un petit bond, sans éclair
        const k = s.t / 0.34,
          e = 1 - (1 - k) * (1 - k) * (1 - k);
        y = sin(k * PI) * 0.28;
        sc *= 0.3 + 0.7 * e + 0.12 * sin(k * PI);
      }
      let teinte = BLEU;
      if (s.lum > 0) {
        // passage d'une porte : une seule lueur, qui s'éteint d'elle-même
        const u = s.lum * s.lum,
          c = LUMS[s.ton] || LUMS[1];
        for (let j = 0; j < 3; j++) teinteL[j] = BLEU[j] + (c[j] - BLEU[j]) * u;
        teinte = teinteL;
        fl = u * (s.ton === 3 ? 0.25 : 0.42);
      }
      if (gagne) {
        y = max(0, sin(time * 8 + h * 6.28)) * 0.55;
        run = 0.3;
      }
      if (s.hero) {
        const hb = get(herosLot, q.heroId, mkHeros);
        putU(hb, x, y, z, 1.22, face, ph * 0.9, run, recoil[i] * 0.6, BLEU, fl);
        fx.decal(D.AURA, x, z, 1.5, 1.5, 0, E.or, 0.85, 0);
        ombreRonde(x, z, 0.5);
      } else {
        putU(b, x, y, z, sc, face, ph, run, recoil[i], teinte, fl);
        ombreRonde(x, z, 0.36);
      }
    }
    if (!L.length) return;
    const sx = q.px + (q.x - q.px) * A,
      sz = q.pz + (q.z - q.pz) * A;
    fx.decal(D.HALO, sx, sz, q.halfW * 3 + 2, q.halfL * 3 + 2, 0, E.azur, 0.13);
    if (q.dash > 0) {
      fx.decal(D.HALO, sx, sz, q.halfW * 3 + 3, q.halfL * 3 + 4, 0, E.cyan, 0.5);
      for (let i = 0; i < 4; i++)
        fx.part(
          sx + rnd(q.halfW + 0.5),
          0.2 + Math.random(),
          sz + rnd(q.halfL),
          0,
          0,
          -12,
          0.3,
          0.3,
          0.2,
          T.TRAIT,
          E.cyan,
          1,
          true,
          0,
          0,
          0,
          0,
          0.14,
        );
    }
    if (sim.timeScale < 0.95) {
      // temps ralenti : cadran violet qui tourne sous la troupe, poussière suspendue
      const R = 13 + sin(time * 2) * 0.5;
      fx.decal(D.VIDE, sx, sz + 3, R * 2, R * 2, 0, E.violet, 0.4, 1, 3);
      fx.decal(D.CERCLE, sx, sz + 3, R * 2, R * 2, 0, E.violet, 0.8);
      fx.decal(D.CERCLE, sx, sz + 3, R * 1.3, R * 1.3, 0, E.violet, 0.5);
      if (Math.random() < dt * 24)
        fx.part(sx + rnd(5), Math.random() * 3, sz + Math.random() * 22, 0, 0.15, 0, 1.5, 0.3, 0.1, T.SCINTILLE, E.violet, 1, true);
    }
    // dôme : bouclier ou invulnérabilité
    const inv = q.invuln > 0,
      sh = q.shield > 0;
    dome = damp(dome, inv ? 1 : sh ? 0.42 : 0, 10, dt);
    domeHit = damp(domeHit, 0, 6, dt);
    if (dome > 0.02) fx.dome(0, sx, 0, sz, q.halfW + 1.1, 2.1, q.halfL + 1.4, inv ? E.or : E.bleu, dome, domeHit);
    // effectif : un seul nombre, qui défile au rythme des rangs et grossit tant qu'il change
    qs.net = (qs.net || 0) * Math.exp(-3 * dt);
    if (q.count !== qs.target) {
      const dn = q.count - qs.target; // la couleur suit la tendance, pas chaque recrue ni chaque morsure
      qs.net = qs.flash > 0.3 ? qs.net + dn : dn;
      if (qs.flash <= 0.3 || abs(qs.net) >= 3) qs.good = qs.net > 0;
      if (qs.shown < 0) qs.shown = q.count;
      else qs.vif = 0.16;
      qs.target = q.count;
    }
    qs.vif = max(0, qs.vif - dt);
    qs.shown = abs(q.count - qs.shown) < 1 ? q.count : damp(qs.shown, q.count, 16, dt);
    const change = qs.vif > 0 || abs(q.count - qs.shown) >= 1;
    qs.pop = damp(qs.pop, change ? (qs.good ? 0.3 : 0.12) : 0, change ? 16 : 7, dt);
    qs.flash = change ? 1 : max(0, qs.flash - dt * 4);
    let gene = !sim.free && sim.pass && sim.pass.t < 0.4 ? 1 : 0; // une porte juste devant : le compteur recule sur l'escouade et lui laisse la place
    const pres = qs.haut > 0.5 && !sim.free ? 13 : 7; // deux portes rapprochées : le compteur reste reculé, il ne fait pas l'aller-retour entre elles
    for (const g of sim.gates) {
      const d = (g.z - sz) * (q.turned ? -1 : 1) - q.halfL;
      if (!g.dead && d > -0.6 && d < pres && (!sim.free || abs(g.x - sx) < g.w / 2 + 1.1)) gene = max(gene, 1 - smooth(pres - 1.2, pres, d));
    }
    qs.haut = damp(qs.haut, gene, gene > qs.haut ? 15 : 7, dt);
    qs.x = sx;
    qs.y = 2.15;
    const f0 = q.halfL + 1.75,
      f = f0 + (min(-0.1 * q.halfL, q.halfL - 2.6) - f0) * qs.haut;
    qs.z = sz + (sim.free ? f : cos(q.heading) * f);
    lab.num(qs.x, qs.y, qs.z, round(qs.shown), 0, 1.55 * (1 + qs.pop), qs.flash > 0.3 ? (qs.good ? S.gain : S.perte) : S.escouade, 1, 60, 74);
  }
  let squadRun = 0;
  const teinteL = [0, 0, 0],
    LUMS = [BLEU, lin('#8fd8ff'), lin('#ffd98a'), lin('#ff5a52')]; // 1 porte bleue, 2 dorée, 3 rouge

  let tEnnemi = 0; // horloge d'animation des ennemis : ralentit avec eux
  function dessineEnnemis(sim, dt, z0, z1) {
    const L = sim.enemies;
    let feux = 0;
    tEnnemi += dt * (sim.timeScale === undefined ? 1 : sim.timeScale);
    for (let i = 0; i < L.length; i++) {
      const e = L[i],
        z = e.pz + (e.z - e.pz) * A;
      if (z < z0 || z > z1) continue;
      const x = e.px + (e.x - e.px) * A,
        h = (e.id * 0.618) % 1;
      if (e.boss) {
        dessineBoss(sim, e, x, z, dt);
        continue;
      }
      const loin = z > zOmbre,
        b = loin ? get(lointainLot, e.type, mkLointain) : get(ennemisLot, e.type, mkEnnemi),
        def = ENEMIES[e.type],
        fr = e.frozen > 0 ? 1 : 0,
        v = Math.hypot(e.x - e.px, e.z - e.pz) * 60,
        vt = min(1, (e.vt = (e.vt || 0) + dt * 3.2)), // un ennemi qui apparaît sous les yeux du joueur grandit au lieu de surgir
        sc = (e.r && def ? e.r / def.r : 1) * (1 + (h - 0.5) * 0.08) * (1 - (1 - vt) * (1 - vt) * 0.85);
      let run = fr ? 0 : clamp(v / 2.2, 0, 1),
        gest = 0,
        y = e.y || 0,
        fl = clamp(e.hit || 0, 0, 1) * (e.elite || e.r > 0.6 ? 0.36 : 0.75),
        dx = 0;
      const ph = fr ? h * 6 : tEnnemi * (PAS[e.type] || 12) + h * 6.28;
      if (y > 0) {
        run = 1;
        if (!fr) y += sin(time * 3 + h * 6) * 0.14;
      }
      if (e.state === 'attaque') gest = -abs(sin(time * 8 + h * 6));
      else if (e.state === 'prepare') {
        dx = sin(time * 55) * 0.05;
        fl = max(fl, 0.28 + 0.28 * sin(time * 22));
      } else if (e.state === 'etourdi') {
        run = 0;
        dx = sin(time * 6 + h * 6) * 0.05;
        if (Math.random() < dt * 5) fx.part(x + rnd(0.3), (e.h || 1) + 0.25, z, rnd(1), 0.4, rnd(1), 0.4, 0.3, 0.2, T.ETOILE, E.or, 1, true);
      }
      if (e.type === 'gelee' || e.type === 'geleette') run = 0.6;
      putU(
        b,
        x + dx,
        y,
        z,
        sc,
        e.face,
        ph,
        run,
        gest,
        TEINTE[e.type] || ROUGE,
        fl,
        fr || (e.slowT > 0 ? 0.35 : 0),
        e.ghost ? 0.62 : e.passe ? 0.5 : 0, // dépassé : il s'efface, il ne compte plus
        e.burnT > 0 ? 0.8 : 0,
      );
      if (!ombres || loin) fx.decal(D.OMBRE, x + 0.08, z + 0.05, e.r * 2.5, e.r * 2.2, 0, E.noir, y > 0 ? 0.5 : 0.7);
      else if (y > 0) fx.decal(D.OMBRE, x, z, e.r * 2.2, e.r * 2, 0, E.noir, 0.35);
      if (e.elite && !e.passe) {
        if (e.type === 'gobelin') {
          fx.sprite(x, 0.7, z, 2.6, T.LUEUR, E.or, 0.35, true);
          if (Math.random() < dt * 9)
            fx.part(x + rnd(0.4), 0.8 + Math.random() * 0.6, z + rnd(0.3), rnd(1), 1.5, rnd(1), 0.7, 0.26, 0.1, T.SCINTILLE, E.orV, 1, true, 3);
        } else fx.decal(D.AURA, x, z, e.r * 3.1, e.r * 3.1, 0, E.orange, 0.7);
        if (e.hp < e.maxHp * 0.995 && y > -1) lab.bar(x, y + (e.h || 1.5) + 0.42, z, 0.8 + e.r * 0.9, e.hp / e.maxHp);
      }
      if (e.burnT > 0 && feux < 26) {
        feux++;
        const a = (time * 1.7 + h) % 1;
        fx.sprite(x + sin(h * 40) * 0.12, y + 0.35 + a * 0.75, z, 0.62 * (e.h || 1) + 0.2, T.FEU, E.blanc, 1, false, h * 6 + a, 1, 0.12 + a * 0.75);
      }
      if (e.shield > 0 && e.hit > 0.4) fx.sprite(x, 0.6, z - 0.4, 1.0, T.ANNEAU, E.cyan, e.hit * 0.8, true);
      if (e.type === 'bombeur' && !fr && Math.random() < dt * 14)
        fx.part(x, 1.1, z, rnd(1.2), 1.5, rnd(1.2), 0.25, 0.14, 0.06, T.TRAIT, E.orV, 1, true, 5, 0, 0, 0, 0.05);
      if (e.type === 'chaman' && e.state === 'attaque')
        fx.decal(D.CERCLE, x, z, 10 * ((time * 0.8) % 1), 10 * ((time * 0.8) % 1), 0, E.vert, 0.5 * (1 - ((time * 0.8) % 1)));
    }
  }
  function dessineBoss(sim, e, x, z, dt) {
    const id = sim.boss && sim.boss.e === e ? sim.boss.id : e.type,
      def = BOSSES[id],
      b = def ? get(bossLot, id, mkBoss) : get(ennemisLot, e.type, mkEnnemi),
      sc = def && e.h ? e.h / def.h : 1,
      v = Math.hypot(e.x - e.px, e.z - e.pz) * 60,
      r = e.r || 1.5;
    let gest = 0,
      fl = clamp(e.hit || 0, 0, 1) * 0.2,
      y = e.y || 0,
      dx = 0;
    if (y > 0) y += sin(time * 2.2) * 0.2;
    if (e.state === 'attaque') gest = -abs(sin(time * 6));
    else if (e.state === 'prepare') {
      gest = -0.5 - 0.3 * sin(time * 16);
      dx = sin(time * 60) * 0.05;
      fl = max(fl, 0.15 + 0.15 * sin(time * 20));
    } else if (e.state === 'charge') {
      if (Math.random() < 0.8) fx.smoke(x, 0.2, z + r, 1, 1.6, E.fumee, 0.5, 0.6, r);
    }
    if (y < -1.2) {
      fx.smoke(x, 0.1, z, 1, 1.4, E.fumee, 0.6, 0.7, 1.2);
      fx.debris(x + rnd(1.2), 0.1, z + rnd(1.2), rnd(2), 3 + Math.random() * 3, rnd(2), 0.16, 1, E.fumee);
      return;
    }
    const ph3 = sim.boss ? sim.boss.phase : 1;
    putU(
      b,
      x + dx,
      y,
      z,
      sc,
      e.face,
      time * 5.2,
      clamp(v / 3, y > 0 ? 1 : 0.16, 1),
      gest,
      ROUGE,
      fl,
      e.frozen > 0 ? 0.8 : e.slowT > 0 ? 0.18 : 0,
      0,
      ph3 === 3 ? 0.24 : e.burnT > 0 ? 0.3 : 0.1,
    ); // léger liseré chaud : le boss se détache du sol
    fx.decal(D.OMBRE, x, z, r * 3, r * 2.6, 0, E.noir, ombres ? 0.4 : 0.9);
    fx.decal(D.AURA, x, z, r * 3.4, r * 3.4, 0, ph3 === 3 ? E.rouge : E.orange, 0.8);
    if (ph3 === 3 && Math.random() < dt * 20)
      fx.part(x + rnd(r), 0.4 + Math.random() * 2, z + rnd(r), 0, 2.2, 0, 0.7, 0.5, 0.2, T.LUEUR, E.rouge, 0.8, true);
    if (e.shield > 0) fx.dome(1, x, 0, z, r * 1.7, (e.h || 3) * 1.15, r * 1.7, E.cyan, 0.9, e.hit || 0);
  }

  // la horde poursuivante se dessine plus près qu'elle n'est, pour rester visible en bas de l'écran
  const zHorde = (sim, z, qz) => {
    const dos = qz - sim.squad.halfL - 0.5;
    return z < dos ? dos - (dos - z) * 0.45 : z;
  };
  function dessineChaser(sim, dt) {
    const c = sim.chaser;
    if (!c) return;
    const q = sim.squad,
      z0 = zHorde(sim, c.pz + (c.z - c.pz) * A, q.pz + (q.z - q.pz) * A),
      w = sim.width - 0.3,
      per = max(4, floor(w / 0.6)),
      n = min(400, max(c.n, 1));
    for (let i = 0; i < n; i++) {
      const r = floor(i / per),
        k = i % per,
        h = (i * 0.618) % 1,
        front = r === 0 ? 0.35 * sin(k * 1.7) : 0;
      putU(
        masse,
        (k - (per - 1) / 2) * (w / per) + (r % 2 ? 0.14 : -0.14) + (h - 0.5) * 0.12,
        0,
        z0 - r * 0.6 - front - 0.3,
        1 + (h - 0.5) * 0.1,
        0,
        time * 13 + h * 6.28,
        1,
        0,
        h < 0.18 ? TEINTE.chevalier : ROUGE,
        0,
      );
    }
    fx.decal(D.HALO, 0, z0 + 0.6, sim.width * 1.5, 5, 0, E.rouge, 0.5 + 0.2 * sin(time * 7));
    if (Math.random() < dt * 24) fx.smoke(rnd(w / 2), 0.1, z0 + 0.2, 1, 1.1, E.fumee, 0.35, 0.6, 0.3);
    let zn = z0 + 0.8,
      ya = 0;
    if (!sim.squad.turned)
      for (let i = 0; i < 24; i++) {
        // jamais derrière les boutons du bas (110 px + marge de sécurité de l'iPhone)
        _v.set(0, 2.2, -zn);
        bendVec(_v);
        _v.project(camera);
        const y = 170 - (0.5 + _v.y * 0.5) * H;
        if (y < 0) {
          if (i) zn += (0.5 * y) / (ya - y);
          break;
        }
        ya = y;
        zn += 0.5;
      }
    lab.num(0, 2.2, zn, c.n, 0, 1.7 * (1 + 0.04 * sin(time * 9)), S.rouge, 1, 60, 64);
  }

  const amas = Array.from({ length: 24 }, () => ({ id: 0, x: 0, z: 0, n: 0, r: 0, gris: false }));
  function dessineGroupes(sim, z0, z1) {
    let na = 0;
    for (const g of sim.groups.values()) {
      if (g.label === false || !(g.n >= 0.5) || g.z < z0 || g.z > z1 || (g.x === 0 && g.z === 0)) continue;
      /* (0,0) : centre pas encore calculé par la sim */ const gris = g.color === 'gris',
        r = min(2.6, 0.36 * sqrt(max(1, gris ? min(40, g.n) : g.n))),
        gx = g.px === undefined ? g.x : g.px + (g.x - g.px) * A,
        gz = g.pz === undefined ? g.z : g.pz + (g.z - g.pz) * A;
      // deux masses qui se touchent n'ont qu'un nombre, sinon ils se chevauchent
      let m = null;
      for (let i = 0; i < na && !m; i++) {
        const a = amas[i],
          lie = g.avec === a.id; // deux groupes déjà réunis se séparent un peu plus loin : le nombre ne clignote pas
        if (a.gris === gris && abs(a.x - gx) < (lie ? 3.6 : 2.6) && abs(a.z + a.r * 0.75 - gz - r * 0.75) < (lie ? 4.4 : 3.2)) m = a;
      }
      if (!m) {
        if (na >= amas.length) continue;
        m = amas[na++];
        m.id = g.id;
        g.avec = 0;
        m.x = gx;
        m.z = gz;
        m.n = g.n;
        m.r = r;
        m.gris = gris;
        continue;
      }
      g.avec = m.id;
      const t = m.n + g.n,
        k = g.n / t;
      m.x += (gx - m.x) * k;
      if (gz + r * 0.75 > m.z + m.r * 0.75) {
        m.z = gz;
        m.r = r;
      }
      m.n = t;
    }
    for (let i = 0; i < na; i++) {
      const g = amas[i],
        far = clamp((g.z - z0) / 60, 0, 1);
      let cache = 0; // une horde qui franchit une porte laisse lire la valeur de la porte
      for (const p of sim.gates) if (!p.dead && abs(p.x - g.x) < p.w / 2 + 1.2) cache = max(cache, 1 - smooth(1.4, 2.6, abs(p.z - g.z - g.r * 0.75)));
      lab.num(
        g.x,
        1.75,
        g.z + g.r * 0.75,
        max(1, round(g.n)),
        g.gris ? PLUS : 0,
        (g.gris ? 1.15 : 1.1 + min(0.55, g.n / 220)) * (1 + far * 0.25),
        g.gris ? S.gris : S.rouge,
        1 - 0.8 * cache,
        1.4,
        60,
      );
    }
    // arène : une flèche rouge au bord de l'escouade pour chaque horde encore hors de l'écran
    if (sim.free) {
      const q = sim.squad;
      for (const g of sim.groups.values()) {
        if (g.color === 'gris' || !(g.n >= 0.5) || (g.x === 0 && g.z === 0)) continue;
        _v.set(g.x, 0.6, -g.z).project(camera);
        if (abs(_v.x) < 0.96 && _v.y > -0.72 && _v.y < 0.94) continue;
        const dx = g.x - q.x,
          dz = g.z - q.z,
          d = Math.hypot(dx, dz) || 1,
          R = max(q.halfW, q.halfL) + 1.7 + 0.18 * sin(time * 8);
        fx.sprite(q.x + (dx / d) * R, 0.5, q.z + (dz / d) * R, 1.25, T.CHEVRON, E.rouge, 0.95 * clamp((26 - d) / 8, 0.35, 1), false, -atan2(dx, dz * 0.78));
      }
    }
    const N = sim.neutrals;
    for (let i = 0; i < N.length; i++) {
      const n = N[i],
        z = n.pz + (n.z - n.pz) * A,
        h = (n.id * 0.618) % 1;
      if (z < z0 || z > z1) continue;
      putU(
        get(soldatsLot, 'nu', mkSoldat),
        n.px + (n.x - n.px) * A,
        max(0, sin(time * 5 + h * 6.28)) * 0.1,
        z,
        0.97 + h * 0.06,
        sim.free ? h * 6 : PI + (h - 0.5) * 0.9,
        0,
        0,
        0,
        GRIS,
        0,
      );
      ombreRonde(n.x, z, 0.34);
    }
  }

  function dessinePortes(sim, z0, z1) {
    const G = sim.gates;
    for (let i = G.length - 1; i >= 0; i--) {
      const g = G[i];
      if (g.dead) continue;
      const z = g.pz === undefined ? g.z : g.pz + (g.z - g.pz) * A;
      if (z < z0 - 1 || z > z1) continue;
      const hit = clamp(g.hit || 0, 0, 1),
        x = g.px + (g.x - g.px) * A,
        w = g.w;
      // la porte dans l'axe de l'escouade s'avance, l'autre s'efface un peu : le choix se lit avant d'y être
      const q = sim.squad,
        pres = sim.free ? 0 : 1 - smooth(9, 15, z - q.z - q.halfL),
        axe = abs(q.x - g.x) <= w / 2 + (g.pair ? 0.16 : 0) ? 1 : -1;
      g.vs = damp(g.vs || 0, pres * axe, 10, dtImage);
      const pl = max(0, g.vs),
        mo = max(0, -g.vs),
        neg = g.op === '-' || g.op === '/';
      const c = g.hidden ? PORTES.cache : g.op === 'buff' ? PORTES.buff : neg ? PORTES.mauvais : PORTES.bon,
        ap = sim.free ? clamp(min(g.t / 0.25, g.ttl ? (g.ttl - g.t) / 0.3 : 1), 0, 1) : 1, // arène : la porte pousse, puis se retire
        h = (1.75 + pl * 0.16 + hit * 0.05) * ap,
        hp = (1 + pl * 0.09) * ap,
        po = P('poteau');
      putP(po, x - w / 2 + 0.08, 0, z, 1, hp, 1, 0, 0, 0, BLANC, hit * 0.25);
      putP(po, x + w / 2 - 0.08, 0, z, 1, hp, 1, 0, 0, 0, BLANC, hit * 0.25);
      fx.panel(0, x, 0.1, z, w - 0.3, h, c, (1 - mo * 0.35) * ap, hit * 0.45 + pl * 0.14, g.cost ? g.grow || 0 : 0, g.id * 0.37, g.hidden ? 1 : 0);
      fx.decal(D.HALO, x, z - 0.2, w * 1.35, 3.2, 0, c, (0.24 + pl * 0.3 + hit * 0.1) * ap);
      etiquette(sim, g, x, z, 1 + hit * 0.08 + pl * 0.08 - mo * 0.08, ap, 1);
    }
  }
  // valeur écrite sur une porte : le nombre affiché est celui que l'escouade recevra vraiment (héros et reliques compris)
  function etiquette(sim, g, x, z, pop, al, ky) {
    if (!g || al < 0.02) return;
    const w = g.w,
      st = g.hidden ? S.porteV : g.op === 'buff' ? S.porteOr : g.op === '-' || g.op === '/' ? S.porteR : S.porte;
    if (g.hidden) lab.text(x, 1.05 * ky, z, '?', 1.55 * pop, st, al, 0.5, 90);
    else if (g.op === 'buff') {
      const t = BUFFS[g.buff] || ['Bonus', ''];
      lab.text(x, 1.47 * ky, z, t[0], min(0.86, (w - 0.5) / (t[0].length * 0.52)) * pop, st, al, 0.5, 54);
      lab.text(x, 0.5 * ky, z, t[1], 0.72 * pop, st, al, 0.5, 44);
    } else {
      const v = g.op === '+' ? round(g.val * sim.S.gatePlus) * (sim.S.twin ? 2 : 1) : g.val,
        len = 1 + (v >= 1000 ? 4 : v >= 100 ? 3 : v >= 10 ? 2 : 1);
      lab.num(x, 1.02 * ky, z, v, g.op === '+' ? PLUS : g.op === 'x' ? FOIS : g.op === '-' ? MOINS : DIVISE, min(1.62, (w - 0.35) / (len * 0.56)) * pop, st, al, 0.5, 96);
    }
  }

  // Portes franchies ou refusées : la sim les a déjà oubliées, le rendu finit proprement leur mouvement.
  const passages = [];
  let dtImage = 0;
  function ouvrirPassage(e) {
    const st = e.op === 'buff' ? S.porteOr : e.good === false ? S.porteR : S.porte,
      c = e.op === 'buff' ? PORTES.buff : e.good === false ? PORTES.mauvais : PORTES.bon;
    for (const g of e.autres || [])
      passages.push({ g, x: g.x, z: g.z, vz: g.vz || 0, w: g.w, t: 0, fin: 0, pris: false, c: g.op === 'buff' ? PORTES.buff : g.op === '-' || g.op === '/' ? PORTES.mauvais : PORTES.bon });
    passages.push({ g: e.g, x: e.x, z: e.z, vz: (e.g && e.g.vz) || 0, w: e.g ? e.g.w : 3, t: 0, fin: -1, pris: true, c, st, e, vol: 0 });
  }
  function dessinePassages(sim, dt) {
    const po = P('poteau');
    for (let i = passages.length - 1; i >= 0; i--) {
      const p = passages[i];
      p.t += dt;
      p.z += p.vz * dt * (sim.timeScale === undefined ? 1 : sim.timeScale);
      if (p.pris && p.fin < 0 && (!sim.pass || sim.pass.g !== p.g || p.t > 1.7)) p.fin = 0;
      if (p.fin >= 0) p.fin += dt / (p.pris ? 0.32 : 0.24);
      const k = clamp(p.fin, 0, 1),
        r = k * k * (3 - 2 * k), // la porte descend dans le sol, sans éclat
        ec = p.pris ? Math.exp(-p.t * 7) : 0,
        voile = p.pris ? 1 - 0.55 * smooth(0, 0.22, p.t) : 1;
      if (k < 1) {
        const h = (p.pris ? 1.91 : 1.75) * (1 - r),
          y = -2.25 * r;
        putP(po, p.x - p.w / 2 + 0.08, y, p.z, 1, 1, 1, 0, 0, 0, BLANC, ec * 0.4);
        putP(po, p.x + p.w / 2 - 0.08, y, p.z, 1, 1, 1, 0, 0, 0, BLANC, ec * 0.4);
        if (h > 0.05) fx.panel(0, p.x, 0.1, p.z, p.w - 0.3, h, p.c, voile * (1 - r) * (p.pris ? 1 : 0.65), ec * 0.8, 0, p.g ? p.g.id * 0.37 : 0, 0);
        fx.decal(D.HALO, p.x, p.z - 0.1, p.w * (1.35 + ec * 0.5), 3.4 + ec * 2, 0, p.c, (p.pris ? 0.55 + ec * 0.4 : 0.3) * (1 - r));
        if (!p.pris) etiquette(sim, p.g, p.x, p.z, 0.92, 0.65 * (1 - r), 1 - r); // la valeur refusée s'efface avec son panneau
      }
      // la valeur de la porte rejoint le compteur : une seule information à suivre
      if (p.pris && p.vol < 1) {
        p.vol = min(1, p.t / 0.42);
        const u = p.vol,
          m = u * u * (3 - 2 * u) * 0.86, // s'éteint juste sous le compteur, sans le recouvrir
          e = p.e,
          x = p.x + (qs.x - p.x) * m,
          y = 1.05 + (qs.y + 1.3 * qs.haut - 1.05) * m + sin(u * PI) * 0.3,
          z = p.z + (qs.z + 1.4 * qs.haut - p.z) * m,
          al = 1 - smooth(0.6, 0.92, u);
        if (e.op === 'buff') {
          const t = BUFFS[e.buff] || ['Bonus', ''];
          lab.text(x, y + 0.45, z, t[0], 0.86 * (1 + 0.15 * sin(u * PI)), p.st, al, 62, 54);
          lab.text(x, y - 0.5, z, t[1], 0.72 * (1 + 0.15 * sin(u * PI)), p.st, al, 62, 44);
        } else if (al > 0.02) lab.num(x, y, z, e.op === '+' ? e.n : e.val, e.op === '+' ? PLUS : e.op === 'x' ? FOIS : e.op === '-' ? MOINS : DIVISE, 1.7 * (1 - 0.55 * m) * (1 + 0.12 * sin(min(1, u * 2.4) * PI)), p.st, al, 62, 96);
      }
      if (k >= 1 && (!p.pris || p.vol >= 1)) passages.splice(i, 1);
    }
  }

  function dessineBarils(sim, z0, z1, dt) {
    for (const c of sim.crates) {
      if (c.dead) continue;
      const z = c.pz + (c.z - c.pz) * A;
      if (z < z0 - 1 || z > z1) continue;
      const hit = clamp(c.hit || 0, 0, 1),
        x = c.px + (c.x - c.px) * A + sin(time * 60) * hit * 0.04,
        r = c.r,
        o = c.content || NRJ,
        bombe = o.t === 'bombe',
        near = 1 - smooth(20, 44, z - z0);
      putP(
        P('baril'),
        x,
        r * 0.98,
        z,
        r * (1 + hit * 0.03),
        r * (1 - hit * 0.03),
        r * (1 - hit * 0.03),
        0,
        -(c.rot || 0),
        0,
        bombe ? ROUGE : BLANC,
        hit * 0.4,
        bombe ? 0.82 : 0,
      );
      if (!ombres) fx.decal(D.OMBRE, x, z, r * 3, r * 2.6, 0, E.noir, 0.9);
      const n = c.n !== undefined ? c.n : ceil(c.hp);
      lab.num(x, r * 1.3, z - r * 0.72, n, 0, r * 1.28 * (1 + hit * 0.16), bombe ? S.bombe : S.baril, 1, 0.7, 92);
      // contenu flottant au-dessus
      const y = r * 2 + 0.62 + sin(time * 2.4 + c.id) * 0.09;
      if (o.t === 'arme') {
        const col = CWEAPON[o.id] || E.or;
        fx.sprite(x, y + 0.5, z + 2, 3.4, T.LUEUR, col, 0.85 * near, true);
        putP(get(armesLot, o.id, mkArme), x, y + 0.1, z, 2.05, 2.05, 2.05, time * 1.5, 0, 0.3, BLEU, 0.03, 0, 0);
        if (Math.random() < dt * 5) fx.part(x + rnd(0.9), y + rnd(0.5), z - 0.2, 0, 0.5, 0, 0.6, 0.4, 0.1, T.SCINTILLE, E.blanc, 1, true);
      } else if (o.t === 'soldats' || o.t === 'soin') {
        const soin = o.t === 'soin';
        fx.sprite(x, y + 0.4, z + 2, 3, T.LUEUR, soin ? E.vert : E.bleu, 0.5 * near, true);
        if (soin) fx.sprite(x - 0.72, y, z, 0.72, T.COEUR, rgb0, 1, false);
        else putU(get(soldatsLot, 'nu', mkSoldat), x - 0.75, r * 2 - 0.02, z, 0.95, PI, time * 3, 0, 0, BLEU, 0);
        lab.num(x + 0.3, y + 0.05, z, o.n, PLUS, 0.98, soin ? S.gain : S.escouade, 1, 0.8, 58);
      } else if (o.t === 'or') {
        fx.sprite(x, y + 0.4, z + 2, 3, T.LUEUR, E.or, 0.7 * near, true);
        for (let i = 0; i < 3; i++)
          putP(P('piece'), x + (i - 1) * 0.55, y + (i === 1 ? 0.2 : 0), z, 0.66, 0.66, 0.66, time * 2.4 + i, 0, 0, BLANC, 0, 0, 0.0);
      } else if (bombe) {
        const px = 0.5 + 0.5 * sin(time * 9);
        fx.sprite(x, r, z, r * 4.4, T.LUEUR, E.rouge, 0.22 + px * 0.2, true);
        fx.sprite(x, y - 0.35, z, 0.95 + px * 0.3, T.ETOILE, E.orV, 1, true, time * 3);
        if (Math.random() < dt * 22) fx.part(x, y - 0.35, z, rnd(2), 2, rnd(2), 0.3, 0.13, 0.05, T.TRAIT, E.orV, 1, true, 9, 0, 0, 0, 0.05);
      } else if (o.t === 'pouvoir') {
        fx.sprite(x, y, z, 2.6, T.LUEUR, E.cyan, 0.6 * near, true);
        fx.sprite(x, y, z, 1.5, T.ETOILE, E.cyan, 1, true, time);
        fx.sprite(x, y, z, 0.62, T.BULLE, E.bleu, 1, false);
      } else if (o.t === 'relique') {
        fx.sprite(x, y, z, 3, T.LUEUR, E.or, 0.7 * near, true);
        fx.sprite(x, y, z, 2.2, T.ETOILE, E.orV, 0.7, true, time * 0.6);
        putP(P('coffre'), x, y - 0.4, z, 0.95, 0.95, 0.95, time, 0, 0, BLANC);
      }
    }
  }
  const rgb0 = rgb('#ff4a6a');

  function dessinePieges(sim, z0, z1, dt) {
    for (const w of sim.walls) {
      // murets : blocs d'environ une unité, alternés
      if (w.z > z1 || w.z + w.len < z0) continue;
      const n = max(1, round(w.len / 1.05)),
        l = w.len / n,
        b = P('muret');
      for (let i = 0; i < n; i++) {
        const z = w.z + (i + 0.5) * l;
        if (z < z0 - 1 || z > z1) continue;
        const h = 1 + (((i * 7 + w.id) % 5) - 2) * 0.03,
          cap = i === 0 || i === n - 1 || i % 6 === 3;
        putP(b, w.x, 0, z, w.w * (cap ? 1.22 : 1), w.h * h * (cap ? 1.16 : 1), l * 1.01, i % 2 ? PI : 0, 0, 0, BLANC);
        if (!ombres && i % 2 === 0) fx.decal(D.OMBRE, w.x + 0.3, z, w.w * 2.6, 3, 0, E.noir, 0.7);
      }
    }
    for (const t of sim.traps) {
      const z = t.pz === undefined ? t.z : t.pz + (t.z - t.pz) * A;
      if (t.dead || z + t.l / 2 < z0 - 1 || z - t.l / 2 > z1) continue;
      const x = t.px + (t.x - t.px) * A,
        k = clamp(t.k || 0, 0, 1),
        s = t.id * 1.37;
      switch (t.type) {
        case 'pics': {
          const nx = max(2, round(t.w / 0.56)),
            nz = max(1, round(t.l / 0.6)),
            b = P('pic'),
            up = k * k * (3 - 2 * k);
          putP(P('dalle'), x, -0.02, z, t.w, 0.09, t.l, 0, 0, 0, BLANC);
          for (let j = 0; j < nz; j++)
            for (let i = 0; i < nx; i++)
              putP(b, x + ((i + 0.5) / nx - 0.5) * t.w, -0.88 + up * 0.92, z + ((j + 0.5) / nz - 0.5) * t.l, 1.02, 1.0, 1.02, i * 1.3, 0, 0, BLANC);
          if (up < 0.5) fx.decal(D.COULOIR, x, z, t.w + 0.2, t.l + 0.2, 0, E.rouge, 0.5 + 0.3 * sin(time * 8), 0, 0, 0.1);
          break;
        }
        case 'scie': {
          const r = t.w / 2,
            amp = t.amp || 0;
          if (amp) putP(P('dalle'), t.x0 !== undefined ? t.x0 : x, -0.02, z, amp * 2 + 0.6, 0.07, 0.24, 0, 0, 0, BLANC);
          putP(P('scie'), x, r * 0.42, z, r * 1.08, r * 1.08, r * 1.08, PI / 2, time * 15 * (t.side || 1), 0, BLANC);
          fx.decal(D.CERCLE, x, z, r * 2.5, r * 2.5, 0, E.rouge, 0.5);
          if (Math.random() < dt * 30)
            fx.part(
              x + rnd(r * 0.6),
              0.12,
              z - 0.1,
              rnd(5),
              2 + Math.random() * 3,
              -2 - Math.random() * 2,
              0.25,
              0.12,
              0.04,
              T.TRAIT,
              E.orV,
              1,
              true,
              14,
              0,
              0,
              0,
              0.05,
            );
          break;
        }
        case 'marteau': {
          const m = t.w / 1.7,
            y = 2.5 * m,
            a = (1 - k) * 1.75;
          putP(P('poteau'), x - t.w * 0.5 - 0.45, 0, z, 1.5, y / 2.2 + 0.05, 1.5);
          putP(P('poteau'), x + t.w * 0.5 + 0.45, 0, z, 1.5, y / 2.2 + 0.05, 1.5);
          putP(P('rondin'), x, y, z, t.w + 1.3, 0.26, 0.26);
          putP(P('marteau'), x, y, z, m, m, m, 0, -a, 0, BLANC);
          fx.decal(D.ALERTE, x, z, t.w * 1.05, t.w * 1.05, 0, E.rouge, k > 0 && !t.on ? 0.95 : 0.5, k);
          fx.decal(D.OMBRE, x, z + sin(a) * 2 * m, t.w * 1.1, t.w * 0.9, 0, E.noir, 0.5);
          break;
        }
        case 'rondins':
        case 'rondin':
          putP(P('rondin'), x, 0.5, z, t.w, 1, 1, 0, -(t.ang || 0), 0, BLANC);
          if (!ombres) fx.decal(D.OMBRE, x, z, t.w * 1.15, 1.8, 0, E.noir, 0.8);
          fx.decal(D.COULOIR, x, z - 3.6, t.w, 6, 0, E.rouge, 0.28, 0);
          if (t.vz && Math.random() < dt * 26) fx.smoke(x + rnd(t.w / 2), 0.1, z, 1, 0.9, E.fumee, 0.45, 0.5, 0.2);
          break;
        case 'lave':
          fx.decal(D.LAVE, x, z, t.w, t.l, 0, E.orange, 1, k, s);
          if (k > 0.3) {
            fx.decal(D.HALO, x, z, t.w * 1.6, t.l * 1.8, 0, E.orange, 0.4 * k);
            if (Math.random() < dt * 26 * k)
              fx.part(
                x + rnd(t.w * 0.45),
                0.1,
                z + rnd(t.l * 0.45),
                rnd(0.6),
                2 + Math.random() * 2.5,
                rnd(0.6),
                0.7,
                0.2,
                0.08,
                T.LUEUR,
                E.orange,
                1,
                true,
                1.5,
              );
            if (t.on && Math.random() < dt * 22)
              fx.part(x + rnd(t.w * 0.42), 0.25, z + rnd(t.l * 0.4), 0, 1.6, 0, 0.5, 0.8, 1.3, T.FEU, E.blanc, 1, false, 0, 1, rnd(3), rnd(2));
          }
          break;
        case 'poison':
          fx.decal(D.POISON, x, z, t.w, t.l, 0, rgbPoison, 1, 1, s);
          if (Math.random() < dt * 9)
            fx.part(
              x + rnd(t.w * 0.4),
              0.15,
              z + rnd(t.l * 0.4),
              rnd(0.3),
              0.8,
              rnd(0.3),
              1.2,
              0.5,
              1.5,
              T.FUMEE,
              rgbPoison,
              0.35,
              false,
              0,
              0.4,
              rnd(3),
              rnd(0.8),
            );
          break;
        case 'glace':
          fx.decal(D.GLACE, x, z, t.w, t.l, 0, E.glace, 1, 1, s);
          break;
        case 'sable':
          fx.decal(D.SABLE, x, z, t.w, t.l, 0, E.or, 1, 1, s);
          break;
        case 'trou':
          fx.decal(D.TROU, x, z, t.w, t.l, 0, E.noir, 1, 1, s, 0.02, solClair[0], solClair[1], solClair[2]);
          break;
        case 'laser': {
          const b = P('laserpoteau'),
            x1 = x - t.w / 2,
            x2 = x + t.w / 2,
            f = 0.85 + 0.15 * sin(time * 50);
          putP(b, x1, 0, z, 1, 1, 1);
          putP(b, x2, 0, z, 1, 1, 1);
          fx.sprite(x1 + 0.2, 1, z, 0.9 + k * 0.5, T.LUEUR, E.rouge, 0.4 + k * 0.6, true);
          fx.sprite(x2 - 0.2, 1, z, 0.9 + k * 0.5, T.LUEUR, E.rouge, 0.4 + k * 0.6, true);
          if (t.on) {
            fx.seg(x1, 1, z, x2, 1, z, 0.95 * f, T.RAYON, E.rouge, 1, true);
            fx.seg(x1, 1, z, x2, 1, z, 0.34, T.RAYON, E.creme, 1, true);
            fx.seg(x1, 0.4, z, x2, 0.4, z, 0.7 * f, T.RAYON, E.rouge, 0.9, true);
            fx.decal(D.HALO, x, z, t.w * 1.1, 2.6, 0, E.rouge, 0.75);
          } else if (k > 0) fx.seg(x1, 1, z, x2, 1, z, 0.12 + 0.12 * k, T.RAYON, E.rouge, 0.5 + 0.4 * sin(time * 40), true);
          fx.decal(D.COULOIR, x, z, t.w, max(0.7, t.l), 0, E.rouge, t.on ? 0.8 : 0.3 + k * 0.5, k);
          break;
        }
        case 'mine': {
          const f = 0.5 + 0.5 * sin(time * 7 + s);
          putP(P('mine'), x, 0, z, 0.95, 0.95, 0.95);
          fx.sprite(x, 0.36, z, 0.7 + f * 0.5, T.LUEUR, E.rouge, 0.45 + f * 0.55, true);
          fx.decal(D.CERCLE, x, z, 1.7, 1.7, 0, E.rouge, 0.3 + f * 0.35);
          break;
        }
        case 'vent': {
          const d = t.dir || t.side || 1;
          fx.decal(D.VENT, x, z, t.w, t.l, 0, E.blanc, 0.9, d, s);
          if (Math.random() < dt * 34)
            fx.part(
              x - d * t.w * 0.5,
              0.3 + Math.random() * 1.6,
              z + rnd(t.l / 2),
              d * (13 + Math.random() * 5),
              rnd(0.4),
              0,
              0.6,
              0.12,
              0.08,
              T.TRAIT,
              E.blanc,
              0.55,
              true,
              0,
              0,
              0,
              0,
              0.12,
            );
          break;
        }
        default:
          fx.decal(D.COULOIR, x, z, t.w, t.l, 0, E.rouge, 0.6, k);
      }
    }
  }
  const rgbPoison = rgb('#7fd018'),
    solClair = rgb('#a89c86');

  function dessineOuvrages(sim, z0, z1, dt) {
    for (const b of sim.barricades) {
      if (b.dead || b.z < z0 - 2 || b.z > z1 + 6) continue;
      const hit = clamp(b.hit || 0, 0, 1),
        k = clamp(b.hp / b.maxHp, 0, 1),
        fin = b.final,
        x = sin(time * 65) * hit * 0.05;
      putP(
        P(fin ? 'barricadefinale' : 'barricade'),
        x,
        0,
        b.z,
        sim.width + (fin ? 1.4 : 0.3),
        1,
        1,
        0,
        -(1 - k) * 0.05,
        0,
        ROUGE,
        hit * 0.3,
        (1 - k) * 0.12,
      );
      if (!ombres) fx.decal(D.OMBRE, 0, b.z, sim.width * 1.3, 2.6, 0, E.noir, 0.8);
      lab.num(0, fin ? 3.9 : 3.4, b.z - 0.5, ceil(b.hp / (sim.level.hpBase || 1)), 0, 1.7 * (1 + hit * 0.08), S.bombe, 1, 1.2, 84);
      if (k < 0.5 && Math.random() < dt * 14)
        fx.part(rnd(sim.width / 2), 0.6 + Math.random() * 1.5, b.z - 0.4, 0, 1.4, 0, 0.6, 0.7, 1.3, T.FEU, E.blanc, 1, false, 0, 1, rnd(3), rnd(2));
    }
    for (const a of sim.altars) {
      if (a.dead || a.z < z0 - 2 || a.z > z1 + 6) continue;
      const w = sim.width;
      putP(P('arche'), 0, 0, a.z, w, 1, 1, 0, 0, 0, BLANC, 0, 0, 0);
      fx.panel(1, 0, 0, a.z, w - 0.6, 3.6, E.or, 1);
      fx.decal(D.HALO, 0, a.z, w * 1.6, 7, 0, E.or, 0.6);
      fx.seg(0, 0, a.z, 0, 15, a.z, w * 0.9, T.RAYON, E.or, 0.2 + 0.05 * sin(time * 3), true);
      fx.sprite(0, 2.7, a.z, 5.5, T.ETOILE, E.orV, 0.55 + 0.2 * sin(time * 4), true, time * 0.3);
      if (Math.random() < dt * 16)
        fx.part(rnd(w / 2), 0.2, a.z + rnd(0.6), 0, 1.6 + Math.random() * 2, 0, 1.2, 0.28, 0.1, T.SCINTILLE, E.orV, 1, true);
    }
    for (const p of sim.pickups) {
      if (p.dead || p.z < z0 || p.z > z1) continue;
      const y = (p.y || 0) + 0.6 + sin(time * 4 + p.id) * 0.1;
      if (p.kind === 'or') putP(P('piece'), p.x, y, p.z, 0.7, 0.7, 0.7, time * 3 + p.id);
      else if (p.kind === 'coeur') fx.sprite(p.x, y, p.z, 0.85, T.COEUR, rgb0, 1, false);
      else {
        putP(P('coffre'), p.x, y - 0.4, p.z, 0.8, 0.8, 0.8, time);
        fx.sprite(p.x, y, p.z, 2, T.ETOILE, E.orV, 0.7, true, time);
      }
      fx.sprite(p.x, y, p.z, 1.6, T.LUEUR, p.kind === 'coeur' ? rgb0 : E.or, 0.5, true);
    }
    for (const a of sim.allies) {
      if (a.dead) continue;
      const x = a.px + (a.x - a.px) * A,
        z = a.pz + (a.z - a.pz) * A;
      if (a.type === 'tourelle') {
        putP(P('tourelle'), x, 0, z, 1.1, 1.1, 1.1, a.face || 0, 0, 0, BLEU, a.t < 0.2 ? 0.8 : 0);
        fx.decal(D.AURA, x, z, 1.8, 1.8, 0, E.bleu, 0.7);
      } else if (a.type === 'leurre') {
        const f = 0.5 + 0.5 * sin(time * (6 + a.t * 5));
        putP(P('leurre'), x, 0, z, 1.25, 1.25, 1.25, sin(time * 9) * 0.25, 0, sin(time * 11) * 0.08, BLEU, f * 0.25);
        fx.decal(D.CERCLE, x, z, 3 + f, 3 + f, 0, E.orange, 0.6);
      } else {
        const h = (a.id * 0.618) % 1;
        putU(
          get(ennemisLot, 'squelette', mkEnnemi),
          x,
          a.t < 0.4 ? -0.8 + a.t * 2 : 0,
          z,
          1,
          a.face || 0,
          time * 13 + h * 6,
          1,
          0,
          VERT,
          max(0, 0.6 - a.t),
        );
        if (h < 0.4) fx.sprite(x, 0.5, z, 1.4, T.LUEUR, E.vert, 0.3, true);
      }
    }
  }

  function dessineZones(sim, dt) {
    for (const z of sim.zones) {
      if (z.dead) continue;
      const k = clamp(z.k || 0, 0, 1),
        s = (z.id * 0.77) % 40,
        rot = z.ang || 0;
      switch (z.kind) {
        case 'alerte': {
          const c = z.then === 'gel' ? E.cyanD : E.rouge;
          fx.decal(D.ALERTE, z.x, z.z, z.r * 2.08, z.r * 2.08, 0, c, 0.95, k, s);
          if (z.then === 'boulet' && z.sx !== undefined) {
            const x = z.sx + (z.x - z.sx) * k,
              zz = z.sz + (z.z - z.sz) * k,
              y = 1.4 * (1 - k) + sin(k * PI) * 7;
            putP(P('rocher'), x, y, zz, 1.5, 1.5, 1.5, k * 4, k * 9);
            if (Math.random() < 0.6) fx.part(x, y, zz, 0, 0, 0, 0.4, 0.5, 0.9, T.FUMEE, E.sombre, 0.35, false);
          } else if (k > 0.72 && z.then !== 'gel' && z.then !== 'rien') {
            const h = (1 - (k - 0.72) / 0.28) * 13;
            fx.sprite(z.x, h + 0.4, z.z, 1.5, T.FEU, E.blanc, 1, false, h, 1, 0.15);
            fx.seg(z.x, h + 5, z.z, z.x, h, z.z, 0.9, T.TRAIT, E.orange, 0.9, true);
          }
          break;
        }
        case 'couloir':
          fx.decal(D.COULOIR, z.x, z.z, z.w, z.l, rot, E.rouge, 0.95, k, s);
          break;
        case 'anneau': {
          const e = z.dur ? z.r + k * 5 : z.r;
          fx.decal(D.ANNEAU, z.x, z.z, e * 2.1, e * 2.1, 0, E.orange, z.dur ? 1 - k : 1, k);
          break;
        }
        case 'ligne': {
          fx.decal(D.LIGNE, z.x, z.z, z.w, z.l * 1.5, rot, E.orange, 1, k);
          fx.decal(D.HALO, z.x, z.z, z.w * 1.15, 4, 0, E.orange, 0.7);
          const n = max(2, round(z.w / 0.75));
          for (let i = 0; i < n; i++) {
            const u = (time * 2.3 + i * 0.37 + s) % 1,
              x = z.x + ((i + 0.5) / n - 0.5) * z.w;
            fx.sprite(x + sin(i * 9 + time * 3) * 0.1, 0.55 + u * 1.1, z.z, 1.5 - u * 0.4, T.FEU, E.blanc, 1, false, i * 2 + u * 2, 1.25, u * 0.8);
          }
          break;
        }
        case 'gelzone':
          fx.decal(D.GEL, z.x, z.z, z.r * 2.1, z.r * 2.1, 0, E.cyan, 0.95, min(1, z.ttl === undefined ? k : z.ttl), s);
          if (Math.random() < dt * 12)
            fx.part(
              z.x + rnd(z.r),
              0.2,
              z.z + rnd(z.r),
              rnd(0.4),
              0.9,
              rnd(0.4),
              0.9,
              0.26,
              0.14,
              T.FLOCON,
              E.glace,
              0.9,
              true,
              0,
              0,
              rnd(3),
              rnd(2),
            );
          break;
        case 'feu': {
          fx.decal(D.FEU, z.x, z.z, z.r * 2.3, z.r * 2.3, 0, E.orange, k, 1, s);
          fx.decal(D.HALO, z.x, z.z, z.r * 4, z.r * 4, 0, E.orange, 0.35 * k);
          for (let i = 0; i < 3; i++) {
            const u = (time * 1.6 + i * 0.33 + s) % 1,
              a = s + i * 2.1 + floor(time * 1.6 + i * 0.33 + s);
            fx.sprite(z.x + sin(a) * z.r * 0.55, 0.3 + u * 0.9, z.z + cos(a) * z.r * 0.55, 1.0, T.FEU, E.blanc, k, false, a, 1.2, u * 0.85);
          }
          break;
        }
        case 'acide':
          fx.decal(D.ACIDE, z.x, z.z, z.r * 2.3, z.r * 2.3, 0, rgbAcide, k, 1, s);
          fx.decal(D.HALO, z.x, z.z, z.r * 3, z.r * 3, 0, rgbAcide, 0.18 * k);
          if (Math.random() < dt * 4)
            fx.part(z.x + rnd(z.r * 0.6), 0.1, z.z + rnd(z.r * 0.6), 0, 0.9, 0, 0.6, 0.16, 0.24, T.BULLE, rgbAcide, 0.9, false);
          break;
        case 'vide':
          fx.decal(D.VIDE, z.x, z.z, z.r * 2.2, z.r * 2.2, 0, E.violet, 0.95, k, s);
          break;
        default:
          fx.decal(D.ALERTE, z.x, z.z, (z.r || 1) * 2, (z.r || 1) * 2, 0, E.rouge, 0.8, k);
      }
    }
  }
  E.cyanD = rgb('#2fb4ff');
  const rgbAcide = rgb('#9bea20');

  // plusieurs pas de sim dans une même image : le rayon a déjà été effacé, on le reconstitue d'après ses impacts
  function rayonManque(sim, EV) {
    const L = sim.soldiers,
      n = min(4, L.length - 1);
    let k = 0;
    for (let i = 0; i < EV.length && k < n; i++) {
      const e = EV[i];
      if (e.e !== 'touche' || e.el !== 'arcane') continue;
      const f = faisceaux[k],
        s = L[1 + floor(((k + 0.5) * (L.length - 1)) / n)],
        neuf = f.t > 0.16;
      k++;
      if (neuf) {
        f.x1 = clamp(s.x, e.x - 0.9, e.x + 0.9);
        f.z1 = s.z;
        f.x2 = e.x;
        f.z2 = e.z;
        f.power = 1.3;
        f.el = 'arcane';
        f.w = 'laser';
      } else {
        f.x2 += (e.x - f.x2) * 0.5;
        f.z2 += (e.z - f.z2) * 0.5;
      }
      f.t = 0;
    }
    for (; k < n; k++) if (faisceaux[k].t < 0.16) faisceaux[k].t = 0;
  }
  let zEscouade = 0;
  function dessineRayon(b, a, dt) {
    const p = palOf(b.el),
      c = E.rayon,
      k = clamp(b.power, 1, 3.5),
      w = (0.42 + k * 0.2) * (0.88 + 0.12 * sin(time * 46)) * (0.4 + 0.6 * a),
      y = 0.66,
      dx = b.x2 - b.x1,
      dz = b.z2 - b.z1,
      L = Math.hypot(dx, dz) || 1;
    fx.seg(b.x1, y, b.z1, b.x2, y, b.z2, w * 2.6, T.RAYON, c, 0.42 * a, true);
    fx.seg(b.x1, y, b.z1, b.x2, y, b.z2, w * 1.15, T.RAYON, c, a, false);
    fx.seg(b.x1, y, b.z1, b.x2, y, b.z2, w * 0.36, T.RAYON, E.blanc, a, true);
    fx.sprite(b.x1, y, b.z1, w * 3, T.LUEUR, c, 0.9 * a, true);
    fx.sprite(b.x2, y, b.z2, w * 3.6 * (0.9 + 0.1 * sin(time * 60)), T.LUEUR, c, 0.85 * a, true);
    fx.sprite(b.x2, y, b.z2, w * 3, T.ETOILE, E.blanc, 0.8 * a, true, time * 9);
    fx.decal(D.HALO, (b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2, w * 5, L * 1.1, atan2(dx, dz), c, 0.35 * a);
    if (Math.random() < dt * 26 * fx.budget)
      fx.part(b.x2, y, b.z2, rnd(5), 2 + Math.random() * 3, rnd(5), 0.3, 0.16, 0.05, T.TRAIT, p[1], 1, true, 12, 0, 0, 0, 0.05);
  }
  function dessineTirs(sim, dt) {
    const L = sim.shots,
      q = sim.squad,
      dense = L.length > 160 ? 0.45 : 1;
    const P_ = (r) => Math.random() < dt * r * dense * fx.budget;
    for (let i = 0; i < L.length; i++) {
      const s = L[i];
      if (s.dead) continue;
      const x = s.px + (s.x - s.px) * A,
        z = s.pz + (s.z - s.pz) * A,
        y = s.y,
        v = Math.hypot(s.vx, s.vz) || 1,
        ux = s.vx / v,
        uz = s.vz / v,
        f = atan2(s.vx, s.vz),
        h = (s.id * 0.618) % 1,
        p = PAL[s.el] || PAL.balle;
      switch (s.kind) {
        case 'cone': {
          const a = clamp(s.max ? 1 - s.life / s.max : Math.hypot(x - q.x, z - q.z) / 9, 0, 1),
            sz = 0.28 + s.r * 0.9 + a * (0.2 + s.r * 0.75);
          fx.sprite(x, y + a * 0.35, z, sz, T.FEU, E.blanc, min(1, 0.35 + a * 3), false, h * 6.28 + a * 2.5, 1.15, a * 0.82);
          if (a < 0.7) fx.sprite(x, y, z, sz * 1.7, T.LUEUR, p[0], 0.3 * (1 - a), true);
          if (P_(2.2))
            fx.part(x, y + 0.2, z, ux * 4 + rnd(1.5), 1.5 + Math.random() * 2, uz * 4 + rnd(1.5), 0.5, 0.12, 0.05, T.LUEUR, p[1], 1, true, 0, 1);
          break;
        }
        case 'lob':
          if (s.el === 'acide') {
            fx.sprite(x, y, z, 0.62, T.BULLE, rgbAcide, 1, false, h * 6);
            fx.sprite(x, y, z, 1.4, T.LUEUR, rgbAcide, 0.5, true);
            if (P_(22)) fx.part(x, y, z, rnd(0.6), 0, rnd(0.6), 0.4, 0.2, 0.08, T.BULLE, rgbAcide, 0.9, false, 6);
          } else {
            putP(P('boulet'), x, y, z, 0.62, 0.62, 0.62, f, time * 8);
            fx.sprite(x, y + 0.25, z, 0.8, T.LUEUR, p[0], 0.9, true);
            if (P_(40)) fx.part(x, y + 0.1, z, rnd(0.4), 0.2, rnd(0.4), 0.45, 0.24, 0.55, T.FUMEE, E.sombre, 0.4, false);
            fx.decal(D.CERCLE, s.tx !== undefined ? s.tx : x, s.tz !== undefined ? s.tz : z, 1.3, 1.3, 0, E.orange, 0.35);
          }
          break;
        case 'homing':
          putP(P('missile'), x, y, z, 1.5, 1.5, 1.5, f, sin(time * 9 + h * 6) * 0.12, 0, BLANC);
          fx.seg(x - ux * 0.75, y, z - uz * 0.75, x - ux * 0.2, y, z - uz * 0.2, 0.34, T.TRAIT, p[0], 1, true);
          fx.sprite(x - ux * 0.32, y, z - uz * 0.32, 0.6, T.LUEUR, p[0], 0.8, true);
          if (P_(26)) fx.part(x - ux * 0.5, y, z - uz * 0.5, rnd(0.3), 0.3, rnd(0.3), 0.4, 0.18, 0.5, T.FUMEE, E.fumee, 0.42, false, 0, 1, rnd(3));
          break;
        case 'boomerang': {
          const sc = max(1.15, s.r * 3.2);
          putP(P('lame'), x, y, z, sc, sc, sc, time * 22 + h * 6, 0, 0, BLANC, 0.1);
          fx.sprite(x, y, z, sc * 1.35, T.ANNEAU, p[0], 0.35, true, 0, 0.72);
          fx.seg(x - ux * 1.5, y, z - uz * 1.5, x, y, z, sc * 0.55, T.TRAIT, p[0], 0.5, true);
          break;
        }
        case 'orb': {
          const R = WEAPONS.vide.aoe,
            g = min(1, s.t === undefined ? 1 : s.t * 4);
          fx.decal(D.VIDE, x, z, R * 2.1 * g, R * 2.1 * g, 0, E.violet, 0.9, 1, h * 40);
          fx.sprite(x, y + 0.35, z, 5.2 * g, T.LUEUR, E.violet, 0.55, true);
          fx.sprite(x, y + 0.35, z, 3.0 * g, T.ANNEAU, p[1], 0.5, true, time * 2, 0.45);
          fx.sprite(x, y + 0.35, z, (1.75 + 0.1 * sin(time * 20)) * g, T.TROUNOIR, E.violet, 1, false);
          if (P_(46)) {
            const a = Math.random() * 6.28,
              r = R * (0.6 + Math.random() * 0.5);
            fx.part(
              x + sin(a) * r,
              0.3 + Math.random() * 1.4,
              z + cos(a) * r,
              -sin(a) * r * 2.4 + cos(a) * 3,
              0.2,
              -cos(a) * r * 2.4 - sin(a) * 3 + s.vz,
              0.4,
              0.2,
              0.05,
              T.TRAIT,
              p[1],
              1,
              true,
              0,
              0,
              0,
              0,
              0.07,
            );
          }
          break;
        }
        case 'bounce':
          putP(P('disque'), x, y, z, 0.85, 0.85, 0.85, time * 26, 0, 0, BLANC);
          fx.seg(x - ux * 1.7, y, z - uz * 1.7, x, y, z, 0.5, T.TRAIT, CWEAPON.disques, 0.8, true);
          fx.sprite(x, y, z, 1.1, T.LUEUR, CWEAPON.disques, 0.45, true);
          break;
        default:
          if (s.w === 'arbalete') {
            putP(P('carreau'), x, y, z, 2.0, 2.0, 2.0, f, 0, 0, BLANC, 0.1);
            fx.seg(x - ux * 1.9, y, z - uz * 1.9, x - ux * 0.1, y, z - uz * 0.1, 0.2, T.TRAIT, p[0], 0.75, true);
          } else if (s.w === 'roquette') {
            putP(P('roquette'), x, y, z, 1.35, 1.35, 1.35, f, 0, time * 6, BLANC);
            fx.seg(x - ux * 1.5, y, z - uz * 1.5, x - ux * 0.3, y, z - uz * 0.3, 0.62, T.TRAIT, p[0], 1, true);
            fx.sprite(x - ux * 0.5, y, z - uz * 0.5, 1.3, T.LUEUR, p[0], 0.75, true);
            if (P_(50))
              fx.part(x - ux * 0.7, y, z - uz * 0.7, rnd(0.5), 0.4, rnd(0.5), 0.6, 0.35, 0.95, T.FUMEE, E.fumee, 0.55, false, 0, 1.5, rnd(3), rnd(1));
          } else if (s.w === 'givre' || s.el === 'givre') {
            fx.seg(x - ux * 0.5, y, z - uz * 0.5, x + ux * 0.35, y, z + uz * 0.35, 0.42, T.CRISTAL, p[1], 1, false);
            fx.sprite(x, y, z, 1.25, T.LUEUR, p[0], 0.6, true);
            fx.seg(x - ux * 1.8, y, z - uz * 1.8, x, y, z, 0.45, T.TRAIT, p[0], 0.55, true);
            if (P_(9)) fx.part(x, y, z, rnd(0.8), 0, rnd(0.8), 0.6, 0.24, 0.12, T.FLOCON, p[1], 0.9, true, 1.5, 0, rnd(3), rnd(4));
          } else {
            const court = s.w === 'tromblon',
              gr = court ? 0.75 : s.w === 'gatling' ? 1.5 : 1.25,
              c = s.el === 'balle' ? E.balle : p[0];
            if (dense === 1) fx.seg(x - ux * gr, y, z - uz * gr, x + ux * 0.2, y, z + uz * 0.2, 0.5, T.TRAIT, c, 0.9, true);
            fx.seg(x - ux * gr * 0.55, y, z - uz * gr * 0.55, x + ux * 0.12, y, z + uz * 0.12, court ? 0.24 : 0.28, T.RAYON, c, 1, false);
          }
      }
    }
    const B = sim.beams,
      dzs = clamp(q.z - zEscouade, -2, 2);
    zEscouade = q.z;
    for (let i = 0; i < faisceaux.length; i++) {
      // rayon solaire : trois épaisseurs qui pulsent
      const f = faisceaux[i],
        b = B[i];
      f.t += dt;
      f.z1 += dzs;
      f.z2 += dzs * 0.3;
      if (b) {
        const g = f.t > 0.16 ? 1 : 1 - exp(-16 * max(dt, 1 / 60));
        f.t = 0;
        f.w = b.w;
        f.el = b.el || 'arcane';
        f.power += ((b.power || 1) - f.power) * g;
        f.x1 += (b.x1 - f.x1) * g;
        f.z1 += (b.z1 - f.z1) * g;
        f.x2 += (b.x2 - f.x2) * g;
        f.z2 += (b.z2 - f.z2) * g;
      }
      if (f.t < 0.16) dessineRayon(f, clamp(1.3 - f.t / 0.12, 0, 1), dt);
    }
    for (const r of rails) {
      if (r.t > 0.42) continue;
      r.t += dt;
      const k = clamp(1 - r.t / 0.42, 0, 1),
        c = CWEAPON.rail;
      fx.seg(r.x1, 0.7, r.z1, r.x2, 0.7, r.z2, r.w * 4 * k, T.RAYON, c, 0.7 * k, true);
      fx.seg(r.x1, 0.7, r.z1, r.x2, 0.7, r.z2, r.w * 1.4 * (0.3 + 0.7 * k), T.RAYON, E.blanc, k, true);
      const dx = r.x2 - r.x1,
        dz = r.z2 - r.z1,
        n = 22,
        rr = 0.28 + r.t * 1.3;
      let ax = r.x1,
        ay = 0.7 + rr,
        az = r.z1;
      const l = Math.hypot(dx, dz) || 1;
      for (let i = 1; i <= n; i++) {
        const u = i / n,
          a = u * 30,
          nx = r.x1 + dx * u + sin(a) * rr * (dz / l),
          ny = 0.7 + cos(a) * rr,
          nz = r.z1 + dz * u - sin(a) * rr * (dx / l);
        fx.seg(ax, ay, az, nx, ny, nz, 0.14, T.RAYON, c, 0.8 * k, true);
        ax = nx;
        ay = ny;
        az = nz;
      }
    }
    for (const s of sim.eshots) {
      // tirs ennemis : toujours cernés de rouge pour rester lisibles
      if (s.dead) continue;
      const x = s.px + (s.x - s.px) * A,
        z = s.pz + (s.z - s.pz) * A,
        y = s.y || 0.7,
        f = atan2(s.x - s.px, s.z - s.pz),
        ux = sin(f),
        uz = cos(f);
      fx.decal(D.OMBRE, x, z, 0.7, 0.7, 0, E.noir, 0.6);
      if (s.type === 'fleche') {
        putP(P('fleche'), x, y, z, 1.6, 1.6, 1.6, f, 0, 0, BLANC);
        fx.seg(x - ux * 1.5, y, z - uz * 1.5, x, y, z, 0.24, T.TRAIT, E.rouge, 0.95, true);
      } else if (s.type === 'epine') {
        putP(P('epine'), x, y, z, 1.35, 1.35, 1.35, f, 0, time * 9, BLANC);
        fx.sprite(x, y, z, 1.4, T.LUEUR, E.rouge, 0.6, true);
      } else if (s.type === 'feu') {
        fx.sprite(x, y, z, 2.3, T.LUEUR, E.orange, 0.8, true);
        fx.sprite(x, y, z, 1.25, T.FEU, E.blanc, 1, false, time * 9, 1, 0.05);
        fx.seg(x - ux * 2, y, z - uz * 2, x, y, z, 0.9, T.TRAIT, E.orange, 0.8, true);
        if (P_(24)) fx.part(x, y, z, rnd(0.6), 0.5, rnd(0.6), 0.45, 0.6, 1, T.FEU, E.blanc, 1, false, 0, 1, rnd(3));
      } else {
        fx.sprite(x, y, z, 1.9, T.LUEUR, E.rouge, 0.85, true);
        fx.sprite(x, y, z, 0.74, T.BULLE, rgbBoule, 1, false);
        fx.seg(x - ux * 1.4, y, z - uz * 1.4, x, y, z, 0.6, T.TRAIT, E.rouge, 0.7, true);
      }
    }
  }
  const rgbBoule = rgb('#ff3a2a');

  // ====================================================================== événements
  function evenements(sim, dt) {
    let touches = 0,
      morts = 0;
    const q = sim.squad,
      EV = sim.events;
    for (let i = 0; i < EV.length; i++) {
      const e = EV[i];
      switch (e.e) {
        case 'tir': {
          const L = sim.soldiers,
            n = min(e.n || 1, 10),
            c = CWEAPON[e.w] || E.or,
            hx = sin(q.heading),
            hz = cos(q.heading),
            feu = e.w !== 'flammes' && e.w !== 'laser' && e.w !== 'boomerang' && e.w !== 'disques';
          if (e.w === 'laser' && !sim.beams.length) rayonManque(sim, EV);
          if (e.w === 'gatling' && n === 2 && e.x !== q.x) {
            fx.part(e.x, 0.95, e.z + 0.5, 0, 0, 0, 0.05, 0.8, 0.6, T.ECLAT, c, 1, true, 0, 0, rnd(3));
            break;
          }
          for (let k = 0; k < n && L.length; k++) {
            tirI = (tirI + 7) % L.length;
            const s = L[tirI];
            recoil[tirI] = 1;
            if (feu) {
              const x = s.x + hx * 0.55 + hz * 0.24,
                z = s.z + hz * 0.55 - hx * 0.24;
              fx.part(
                x,
                0.55,
                z,
                0,
                0,
                0,
                0.06,
                e.w === 'roquette' || e.w === 'mortier' || e.w === 'rail' ? 1.1 : 0.62,
                0.5,
                e.w === 'tesla' || e.w === 'givre' || e.w === 'vide' ? T.LUEUR : T.ECLAT,
                c,
                1,
                true,
                0,
                0,
                rnd(3),
              );
            }
          }
          break;
        }
        case 'touche': {
          if (e.dmg)
            lab.damage(e.x + (sim.boss ? rnd(1.3) : 0), (e.y || 0.6) + 0.5, e.z, max(1, round((e.dmg / (sim.level.hpBase || 1)) * 10)), !!e.crit);
          if (touches++ > 12) break;
          const p = palOf(e.el),
            y = e.y || 0.6;
          if (e.el === 'feu') fx.part(e.x, y, e.z, 0, 1, 0, 0.3, 0.5, 0.8, T.FEU, E.blanc, 1, false, 0, 0, rnd(3));
          else {
            fx.part(e.x, y, e.z - 0.2, 0, 0, 0, 0.09, e.crit ? 1.5 : 0.75, 0.4, e.crit ? T.ETOILE : T.LUEUR, p[1], 1, true, 0, 0, rnd(2));
            fx.sparks(e.x, y, e.z - 0.2, e.heavy || e.crit ? 5 : 2, p[0], 5, 0.12);
          }
          break;
        }
        case 'bloque':
          fx.sparks(e.x, 0.6, e.z - 0.4, 4, E.cyan, 5, 0.13);
          fx.part(e.x, 0.6, e.z - 0.45, 0, 0, 0, 0.14, 0.5, 1.2, T.ANNEAU, E.cyan, 0.9, true);
          break;
        case 'mort':
          mort(sim, e, morts++);
          break;
        case 'eclair':
          if (e.pts && e.pts.length > 1) fx.bolt(e.pts, e.el || 'foudre', 0.13, 0.19);
          break;
        case 'rail': {
          const r = rails[ri];
          ri = (ri + 1) % rails.length;
          r.t = 0;
          r.x1 = e.x;
          r.z1 = e.z1;
          r.x2 = e.x2 !== undefined ? e.x2 : e.x;
          r.z2 = e.z2;
          r.w = max(0.35, (e.w || 0.55) * 0.9);
          secouer(0.16);
          break;
        }
        case 'explosion':
          if (e.el === 'percant') {
            fx.smoke(e.x, 0.1, e.z, 7, 1.3, E.fumee, 0.6, 0.6, e.r);
            fx.ring(e.x, e.z, e.r, e.r * 3, E.creme, 0.9, 0.35);
            fx.stone(e.x, 0.1, e.z, 7, e.r);
            secouer(0.28);
            break;
          }
          if (sim.ult && sim.ult.active > 0 && e.big && (sim.ult.id === 'bombardement' || sim.ult.id === 'barils'))
            fx.part(e.x, 5, e.z, 0, -40, 0, 0.12, 0.8, 0.5, T.TRAIT, E.orV, 1, true, 0, 0, 0, 0, 0.12);
          fx.explosion(e.x, e.z, e.r || 1.5, e.el || 'explosif', !!e.big);
          secouer(e.big ? clamp(0.25 + (e.r || 1) * 0.09, 0, 0.62) : 0.12);
          break;
        case 'gelbrise':
          fx.shards(e.x, 0.4, e.z, 12, E.glace, 0.6);
          fx.part(e.x, 0.6, e.z, 0, 0, 0, 0.16, 1, 2, T.LUEUR, E.cyan, 0.8, true);
          break;
        case 'perte': {
          const L = e.pts && e.pts.length ? e.pts : [[e.x, e.z]];
          if (e.cause === 'porte') {
            // porte rouge : les soldats s'évaporent en la franchissant
            for (let k = 0; k < min(6, L.length); k++) fx.part(L[k][0], 0.5, L[k][1], 0, 1.4, 0, 0.38, 0.55, 0.15, T.LUEUR, E.rouge, 0.9, true);
            break;
          }
          const n = min(7, L.length),
            b = get(soldatsLot, 'nu', mkSoldat),
            dz = q.turned ? 1 : -1;
          for (let k = 0; k < n; k++) {
            const p = L[floor((k * L.length) / n)];
            cadavre(b, p[0], 0.2, p[1], rnd(2.6), 3 + Math.random() * 2.6, dz * (1.2 + Math.random() * 2.4), 1, BLEU);
            if (k < 4) fx.debris(p[0], 0.5, p[1], rnd(3), 2 + Math.random() * 3, rnd(3), 0.11, 1.1, E.azur);
          }
          fx.part(L[0][0], 0.6, L[0][1], 0, 0, 0, 0.14, 0.9, 1.5, T.LUEUR, E.rouge, 0.8, true);
          qs.loss += e.n || 1;
          qs.lx = e.x;
          qs.lz = e.z;
          secouer(clamp(0.05 + ((e.n || 1) / max(12, q.count)) * 1.5, 0, 0.6));
          domeHit = 1;
          break;
        }
        case 'gain': {
          const n = e.n || 1;
          if (e.cause === 'prisonnier') {
            fx.part(e.x, 0.8, e.z, 0, 0, 0, 0.18, 0.8, 2, T.ANNEAU, E.bleu, 0.9, true);
            fx.part(e.x, 0.8, e.z, 0, 2, 0, 0.5, 0.5, 0.3, T.CHEVRON, E.cyan, 1, true);
            break;
          }
          if (n < 3) break; // conversions à l'unité : le compteur suffit
          lab.note(q.x, 3.7, q.z + q.halfL + 1.7, n, PLUS, null, 1.05 + min(0.4, n / 120), S.gain, 0.85, true);
          fx.ring(q.x, q.z, 1.5, q.halfW * 2 + 2.4, E.bleu, 0.5, 0.4);
          break;
        }
        case 'porte':
          ouvrirPassage(e);
          if (e.good === false) secouer(0.16);
          break;
        case 'passe':
          // un reflet au sol par rang qui franchit la porte
          if (Math.random() < 0.6 * fx.budget)
            fx.part(e.x + rnd(0.5), 0.25, e.z + 0.2, 0, 1.6, 0, 0.42, 0.2, 0.05, T.LUEUR, e.ton === 2 ? E.orV : e.ton === 3 ? E.rouge : E.cyan, 0.85, true);
          break;
        case 'portegrandit':
          fx.part(e.x, 1.5, e.z - 0.1, 0, 1.1, 0, 0.34, 0.55, 0.7, T.CHEVRON, E.blanc, 0.85, true);
          break;
        case 'barilcasse':
          fx.wood(e.x, 0.9, e.z, 0.85);
          secouer(0.24);
          if (e.content && e.content.t === 'or') pieces(e.x, e.z, 12);
          if (e.content && e.content.t === 'arme') {
            fx.part(e.x, 1.8, e.z, 0, 0, 0, 0.3, 2, 5, T.ETOILE, CWEAPON[e.content.id] || E.or, 1, true, 0, 0, 0, 5);
          }
          break;
        case 'arme': {
          const c = CWEAPON[e.id] || E.or;
          fx.ring(q.x, q.z, 1.5, q.halfW * 2 + 7, c, 1, 0.55);
          for (let k = 0; k < 14; k++)
            fx.part(
              q.x + rnd(q.halfW),
              0.4,
              q.z + rnd(q.halfL),
              0,
              3 + Math.random() * 2,
              0,
              0.6,
              0.4,
              0.1,
              T.SCINTILLE,
              c,
              1,
              true,
              0,
              1,
              0,
              0,
              0,
              Math.random() * 0.2,
            );
          break;
        }
        case 'swap':
          fx.ring(q.x, q.z, 1, q.halfW * 2 + 3, E.cyan, 0.7, 0.35);
          recoil.fill(0.8);
          break;
        case 'forme':
          fx.splat(D.CERCLE, q.x, q.z, q.halfW * 2 + 4, q.halfW * 2 + 1, E.bleu, 0.9, 0.35);
          break;
        case 'pouvoir': {
          const c = e.id === 'clairon' ? E.or : e.id === 'ruee' ? E.cyan : E.bleu;
          fx.ring(e.x, e.z + 1.3, 1, 8, c, 0.9, 0.45);
          if (e.id === 'clairon') {
            fx.ring(e.x, e.z + 1.8, 1, 12, c, 0.7, 0.7, 0.12);
          }
          fx.part(e.x, 0.8, e.z, 0, 0, 0, 0.16, 3, 5, T.LUEUR, c, 0.8, true);
          break;
        }
        case 'ultime':
          ultime(sim, e);
          break;
        case 'or':
          qs.gold += e.n || 0;
          qs.gx = e.x;
          qs.gz = e.z;
          if (Math.random() < 0.6) fx.part(e.x, 0.6, e.z, rnd(1.5), 4 + Math.random() * 2, rnd(1.5), 0.6, 0.3, 0.24, T.BULLE, E.or, 1, false, 12);
          break;
        case 'relique':
          fx.part(e.x, 1, e.z, 0, 0, 0, 0.6, 2, 6, T.ETOILE, E.or, 1, true, 0, 0, 0, 3);
          fx.ring(e.x, e.z, 1, 7, E.or, 1, 0.6);
          break;
        case 'bossarrive':
          fx.ring(0, sim.boss ? sim.boss.e.z : q.z + 16, 2, 14, E.rouge, 1, 0.8);
          if (sim.boss) {
            const b = sim.boss.e;
            fx.smoke(b.x, 0.2, b.z, 10, 2.4, E.fumee, 0.6, 1.1, b.r * 1.5);
            fx.stone(b.x, 0.2, b.z, 14, b.r);
          }
          secouer(0.75);
          break;
        case 'bossphase':
          if (sim.boss) {
            const b = sim.boss.e;
            fx.explosion(b.x, b.z, b.r * 1.2, 'feu', true, 1);
            fx.ring(b.x, b.z, 2, 16, E.rouge, 1, 0.7);
          }
          secouer(0.7);
          break;
        case 'bossmort':
          for (let k = 0; k < 9; k++)
            bombes.push({ t: k * 0.13, x: e.x + rnd(1.8), z: e.z + rnd(1.6), r: 1.4 + Math.random(), y: 0.6 + Math.random() * 2, big: k % 3 === 0 });
          fx.ring(e.x, e.z, 2, 22, E.or, 1, 1);
          pieces(e.x, e.z, 26);
          secouer(1);
          break;
        case 'barricade': {
          const w = sim.width / 2;
          for (let k = -2; k <= 2; k++) {
            fx.wood(k * w * 0.42, 1, e.z, 0.9);
            fx.stone(k * w * 0.42, 0.3, e.z, 5, 0.9);
          }
          fx.explosion(0, e.z, 2.6, 'explosif', true);
          secouer(0.85);
          break;
        }
        case 'choc': {
          const x = e.x,
            z = e.z,
            n = min(3, 1 + floor((e.n || 1) / 6));
          for (let k = 0; k < n; k++) choc(x, z, q);
          if (Math.random() < 0.5) secouer(0.2);
          break;
        } // éclairs de mêlée entre les deux masses
        case 'bouclierbrise':
          if (e.ennemi) {
            fx.shards(e.x, 0.8, e.z, 4, E.cyan, 0.5);
            break;
          }
          fx.shards(e.x, 0.8, e.z, 16, E.cyan, 0.8);
          fx.ring(e.x, e.z, 1.5, 7, E.cyan, 1, 0.45);
          secouer(0.3);
          break;
        case 'chasse':
          secouer(0.45);
          break;
        case 'volteface':
          fx.ring(q.x, q.z, 2, 16, E.or, 1, 0.8);
          secouer(0.5);
          break;
        case 'reveil':
          for (const a of sim.allies)
            if (a.type === 'squelette') {
              fx.part(a.x, 0.4, a.z, 0, 2, 0, 0.6, 0.9, 1.6, T.FUMEE, E.vert, 0.7, false, 0, 1, rnd(3));
              fx.ring(a.x, a.z, 0.3, 1.8, E.vert, 0.8, 0.4);
            }
          break;
        case 'gagne':
          for (let k = 0; k < 60; k++)
            fx.debris(q.x + rnd(5), 7 + Math.random() * 4, q.z + rnd(5), rnd(2), Math.random() * 3, rnd(2), 0.16, 1.5, CONF[k % 5], 0.3, 2.4);
          fx.ring(q.x, q.z, 2, 18, E.or, 1, 0.9);
          break;
        case 'perdu':
          fx.smoke(q.x, 0.2, q.z, 12, 2, E.sombre, 0.5, 1.4, 1.5);
          secouer(0.8);
          break;
        case 'texte':
          if (e.txt) lab.note(e.x, 2.4, e.z, 0, 0, e.txt, 0.9, lab.styleFor(e.color), 1.3);
          break;
        default:
          break;
      }
    }
    // cumuls : une seule note toutes les ~0,3 s plutôt qu'une pluie de petits nombres
    if (qs.loss > 0 && (qs.lossT -= dt) <= 0) {
      const ec = qs.lx - qs.x,
        mi = 1.2 + 0.45 * String(q.count).length; // jamais sur le compteur : la perte s'écrit à côté
      lab.note(abs(qs.lz - qs.z) < 2.6 && abs(ec) < mi ? qs.x + (ec < 0 ? -mi : mi) : qs.lx, 1.9, qs.lz, qs.loss, MOINS, null, 0.9 + min(0.5, qs.loss / 50), S.perte, 0.7);
      qs.loss = 0;
      qs.lossT = 0.65;
    } else if (qs.loss <= 0) qs.lossT = 0;
    if (qs.gold > 0 && (qs.goldT -= dt) <= 0) {
      if (qs.gold >= 5) lab.note(qs.gx, 1.6, qs.gz, qs.gold, PLUS, null, 0.62, S.or, 0.8);
      qs.gold = 0;
      qs.goldT = 0.5;
    }
    for (let i = 0; i < bombes.length; i++) {
      const b = bombes[i];
      b.t -= dt;
      if (b.t <= 0) {
        fx.explosion(b.x, b.z, b.r, 'explosif', b.big, b.y);
        secouer(0.5);
        bombes.splice(i--, 1);
      }
    }
  }
  const CONF = [rgb('#2f7bff'), rgb('#ffc23a'), rgb('#ffffff'), rgb('#ff4a4a'), rgb('#5fe08a')];
  function pieces(x, z, n) {
    for (let k = 0; k < n * fx.budget; k++)
      fx.debris(x + rnd(0.6), 0.8, z + rnd(0.5), rnd(4), 4 + Math.random() * 5, rnd(4), 0.17, 0.3, E.or, 0.25, 1.2);
    for (let k = 0; k < 6; k++)
      fx.part(x + rnd(0.8), 0.6 + Math.random(), z, 0, 1.5, 0, 0.6, 0.45, 0.1, T.SCINTILLE, E.orV, 1, true, 0, 0, 0, 0, 0, Math.random() * 0.3);
  }
  function choc(x, z, q) {
    const b = fx.newBolt(0.16, 0.1, PAL.foudre),
      w = max(1.4, q.halfW),
      n = 4;
    for (let i = 0; i <= n; i++) fx.boltPt(b, x + (i / n - 0.5) * 2 * w + rnd(0.3), 0.75 + Math.random() * 0.4, z + rnd(0.5));
    fx.part(x + rnd(w), 0.7, z, 0, 0, 0, 0.12, 2.2, 3, T.LUEUR, PAL.foudre[0], 0.8, true);
    fx.sparks(x + rnd(w), 0.7, z, 5, PAL.foudre[1], 7, 0.15);
  }
  function mort(sim, e, rang) {
    const boss = e.boss,
      b = boss && BOSSES[e.type] ? get(bossLot, e.type, mkBoss) : get(ennemisLot, ENEMIES[e.type] ? e.type : 'fantassin', mkEnnemi),
      c = TEINTE[e.type] || ROUGE,
      q = sim.squad,
      dx = e.x - q.x,
      dz = e.z - q.z,
      l = Math.hypot(dx, dz) || 1,
      grand = e.elite || boss;
    if (rang < 26) {
      const p = e.el === 'explosif' ? 1.7 : e.el === 'percant' ? 1.25 : 1;
      if (e.type !== 'gelee' && e.type !== 'geleette' && e.type !== 'spectre')
        cadavre(
          b,
          e.x,
          (e.y || 0) + 0.05,
          e.z,
          (dx / l) * 2.2 * p + rnd(2.4),
          (grand ? 3.6 : 4.6) * p + Math.random() * 2.4,
          (dz / l) * 3.2 * p + rnd(1.4),
          1,
          c,
        );
    }
    const cs = e.type === 'squelette' ? E.creme : e.type === 'golem' ? E.gris : e.type === 'gobelin' ? E.or : e.type === 'gelee' || e.type === 'geleette' ? E.gelee : E.rougeV,
      n = ceil((grand ? 14 : rang < 8 ? 4 : 1) * fx.budget * (e.type === 'rat' || e.type === 'geleette' ? 0.6 : 1));
    for (let k = 0; k < n; k++)
      fx.debris(
        e.x + rnd(0.3),
        (e.y || 0) + 0.5,
        e.z + rnd(0.3),
        rnd(4.4),
        2.5 + Math.random() * 4.5,
        rnd(4.4),
        (grand ? 0.15 : 0.1) + Math.random() * 0.07,
        1 + Math.random(),
        cs,
        0.08,
      );
    if (rang < 12) {
      fx.part(e.x, (e.y || 0) + 0.5, e.z, 0, 0, 0, 0.12, 1.1, 1.8, T.LUEUR, palOf(e.el)[1], 0.7, true);
      if (rang < 6) fx.smoke(e.x, (e.y || 0) + 0.2, e.z, 1, 0.9, e.el === 'arcane' || e.type === 'spectre' ? E.violet : E.fumee, 0.4, 0.45, 0.2);
    }
    if (e.el === 'givre') fx.shards(e.x, 0.4, e.z, 5, E.glace);
    if (e.type === 'gelee' || e.type === 'geleette') fx.splash(e.x, 0.4, e.z, 8, E.gelee);
    if (e.type === 'gobelin') pieces(e.x, e.z, 22);
    if (grand && !boss) {
      fx.ring(e.x, e.z, 1, 6, E.orange, 0.9, 0.45);
      secouer(0.3);
    }
  }
  function ultime(sim, e) {
    const q = sim.squad,
      H_ = HEROES[q.heroId],
      c = H_ ? rgb(H_.color) : E.or;
    fx.ring(e.x, e.z, 2, 18, c, 0.6, 0.7);
    fx.part(e.x, 1, e.z, 0, 0, 0, 0.24, 4, 7, T.LUEUR, c, 0.7, true);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 6.28;
      fx.part(e.x + sin(a) * 1.5, 0.4, e.z + cos(a) * 1.5, sin(a) * 9, 3, cos(a) * 9, 0.6, 0.3, 0.1, T.TRAIT, c, 1, true, 3, 1.4, 0, 0, 0.08);
    }
    if (e.id === 'blizzard')
      for (let k = 0; k < 110 * fx.budget; k++)
        fx.part(
          rnd(sim.width * 0.7) + q.x,
          1 + Math.random() * 7,
          q.z + Math.random() * 30 - 2,
          rnd(2) + 3,
          -2 - Math.random() * 3,
          rnd(2),
          1.6 + Math.random() * 1.4,
          0.35 + Math.random() * 0.25,
          0.3,
          T.FLOCON,
          E.glace,
          0.95,
          true,
          0,
          0,
          rnd(3),
          rnd(3),
          0,
          Math.random() * 1.4,
        );
    secouer(0.4);
    cam.punch = 0.9;
  }

  // ====================================================================== image de jeu
  function debut() {
    for (let i = 0; i < batches.length; i++) batches[i].n = 0;
    fx.begin();
    lab.begin(cam.z, cos(cam.yaw) >= 0 ? 1 : -1);
  }
  function fin(dt) {
    for (let i = 0; i < batches.length; i++) batches[i].end();
    fx.end(dt, time);
    lab.end(dt, W, H, H / (2 * tanV));
    gl.info.reset();
    gl.render(scene, camera);
    stats.calls = gl.info.render.calls;
    stats.tris = gl.info.render.triangles;
    stats.geometries = gl.info.memory.geometries;
    stats.textures = gl.info.memory.textures;
  }
  function render(sim, alpha, dt) {
    if (lost || disposed || !sim) return;
    mesurer(performance.now(), true);
    if (!world || level !== sim.level) setLevel(sim.level);
    dt = clamp(dt || 0, 0, 0.05);
    A = clamp(alpha === undefined ? 1 : alpha, 0, 1);
    time += dt;
    commun.uFill.value = 0;
    preparer();
    cadrer(sim, dt);
    finCamera();
    const z = sim.pcamZ + (sim.camZ - sim.pcamZ) * A,
      tourne = 0.5 - 0.5 * cos(cam.yaw),
      libre = sim.mode === 'arene';
    z0V = libre ? z - 17 : z - 9 - (sim.mode === 'poursuite' ? 6 : 0) - tourne * 52;
    z1V = libre ? z + 30 : z + 62 - tourne * 46;
    zOmbre = libre || tourne > 0.1 ? 1e9 : z + 27;
    eclairer(libre ? cam.x : cam.x * 0.5, z + (libre ? 4 : 16 - tourne * 30), libre ? 22 : 31, libre ? 17 : max(9.5, sim.width * 0.5 + 6));
    if (world.update) world.update(z - tourne * 46, dt, time);
    const ec = world.eclair || 0;
    sky.material.uniforms.ecl.value = ec;
    hemi.intensity = world.hemi.intensity * (1 + ec * 1.1); // éclair d'orage
    debut();
    dessinePieges(sim, z0V, z1V, dt);
    dessineZones(sim, dt);
    dessineOuvrages(sim, z0V, z1V, dt);
    dtImage = dt;
    dessinePortes(sim, z0V, z1V);
    dessineBarils(sim, z0V, z1V, dt);
    dessineGroupes(sim, z0V, z1V);
    dessineChaser(sim, dt);
    dessineEnnemis(sim, dt, z0V, z1V);
    dessineEscouade(sim, dt);
    evenements(sim, dt);
    dessinePassages(sim, dt);
    dessineTirs(sim, dt);
    dessineCadavres(dt);
    fin(dt);
  }
  let z0V = 0,
    z1V = 60,
    zOmbre = 1e9; // bornes du champ visible ; au-delà de zOmbre, simple disque d'ombre

  // ====================================================================== diorama de menu : la troupe marche vers la caméra, héros en tête
  const MENU_V = 2.3,
    MENU_PAS = 9.5;
  function renderMenu(dt, o = {}) {
    if (lost || disposed) return;
    mesurer(performance.now());
    dt = clamp(dt || 0, 0, 0.05);
    time += dt;
    menuT += dt;
    A = 1;
    const w = clamp(o.world || 1, 1, WORLDS.length),
      key = 'm' + w;
    if (menuKey !== key) {
      const vieux = world;
      world = null;
      if (vieux) scene.remove(vieux.group);
      level = fauxNiveau(w);
      world = construire(level);
      scene.add(world.group);
      appliquer(world);
      raz();
      compiler(vieux);
      menuKey = key;
      menuZ = 340;
      menuT = 0;
      perf.hold = 1;
    }
    menuZ -= MENU_V * dt;
    if (menuZ < 60) menuZ = 340; // on recule dans le décor : il défile derrière la troupe
    const n = clamp(o.count || 24, 5, 60),
      hero = HEROES[o.heroId] ? o.heroId : 'azur',
      arme = WEAPONS[o.weaponId] ? o.weaponId : 'mousquet';
    // caméra basse, trois quarts face, qui respire lentement ; la troupe tient entre le titre et les boutons
    const lacet = -0.34 + 0.2 * sin(menuT * 0.16),
      large = 4.35 + 0.3 * sin(menuT * 0.11);
    cam.yaw = lacet;
    cam.z = menuZ;
    poser(0.1, menuZ - 0.6, lacet, 0.25 + 0.025 * sin(menuT * 0.21), -0.42, large);
    finCamera();
    bend.uBend.value.set(0, -0.0009, -menuZ, 6);
    commun.uFill.value = 0.12;
    eclairer(0, menuZ + 8, 24, 13);
    if (world.update) world.update(menuZ, dt, time);
    debut();
    putU(get(herosLot, hero, mkHeros), 0, 0, menuZ - 1.5, 1.3, PI + lacet * 0.5, time * MENU_PAS, 0.72, 0, BLEU, 0);
    fx.decal(D.AURA, 0, menuZ - 1.5, 1.8, 1.8, 0, E.or, 0.9);
    ombreRonde(0, menuZ - 1.5, 0.5);
    const b = get(soldatsLot, arme, mkSoldat);
    for (let i = 0; i < n; i++) {
      // coin de cinq de front derrière le héros
      const r = floor(i / 5),
        k = (i % 5) - 2,
        h = (i * 0.618) % 1,
        z = menuZ + r * 0.98 + abs(k) * 0.24,
        x = k * 0.92 + (r % 2 ? 0.16 : -0.16) + (z - menuZ + 1.5) * 0.3;
      putU(b, x, 0, z, 1 + (h - 0.5) * 0.05, PI, time * MENU_PAS + r * 0.5 + h * 0.6, 0.72, 0, BLEU, 0);
      ombreRonde(x, z, 0.36);
    }
    if (Math.random() < dt * 10)
      fx.part(rnd(4), Math.random() * 3, menuZ + rnd(5), rnd(0.3), 0.25, rnd(0.3), 2.6, 0.12, 0.05, T.LUEUR, E.orV, 0.55, true);
    if (Math.random() < dt * 9) fx.smoke(rnd(1.6), 0.05, menuZ + Math.random() * 3, 1, 0.5, E.fumee, 0.22, 0.6, 0.2);
    fin(dt);
  }

  // ====================================================================== vignettes : rendu hors écran, fond transparent
  let snap = null;
  function atelier() {
    if (snap) return snap;
    const sc = new THREE.Scene(),
      cle = new THREE.DirectionalLight('#fff2dc', 2.9),
      contre = new THREE.DirectionalLight('#8fc0ff', 1.7),
      h = new THREE.HemisphereLight('#dfeaff', '#8d7a6a', 1.55);
    cle.position.set(-2.2, 3.4, 3);
    contre.position.set(3, 2, -3.4);
    sc.add(cle, contre, h, cle.target, contre.target);
    const cv = document.createElement('canvas'),
      quad = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          depthTest: false,
          depthWrite: false,
          uniforms: { t: { value: null } },
          vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader:
            'uniform sampler2D t; varying vec2 u; void main(){ vec4 c = texture2D(t, u); vec3 l = clamp(c.rgb / max(c.a, 1e-3), 0.0, 1.0); l = mix(l * 12.92, 1.055 * pow(max(l, vec3(1e-5)), vec3(0.41666)) - 0.055, step(0.0031308, l)); gl_FragColor = vec4(l, c.a); }',
        }),
      );
    quad.frustumCulled = false;
    const s2 = new THREE.Scene();
    s2.add(quad);
    snap = {
      sc,
      cv,
      quad,
      s2,
      cam: new THREE.OrthographicCamera(),
      c2: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      key: commun.uKey.value.clone(),
      bend: new THREE.Vector4(),
      mode: null,
    };
    return snap;
  }
  // Rend `sc` depuis `ca` dans un PNG w×h. fond : couleur ou null (transparent)
  function photo(sc, ca, w, h, fond) {
    const s = atelier();
    perf.last = 0; // une vignette ne doit pas compter comme une image lente
    w = round(w);
    h = round(h);
    const k = max(w, h) <= 256 ? 2 : 1.5,
      A1 = new THREE.WebGLRenderTarget(round(w * k), round(h * k), { type: THREE.HalfFloatType, samples: 4, depthBuffer: true }),
      A2 = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false });
    const old = gl.getRenderTarget(),
      ca0 = gl.getClearAlpha();
    gl.getClearColor(_c);
    const cc = _c.getHex();
    let url = null;
    try {
      gl.setRenderTarget(A1);
      gl.setClearColor(fond || 0x000000, fond ? 1 : 0);
      gl.clear();
      gl.render(sc, ca);
      s.quad.material.uniforms.t.value = A1.texture;
      gl.setRenderTarget(A2);
      gl.setClearColor(0, 0);
      gl.clear();
      gl.render(s.s2, s.c2);
      const px = new Uint8Array(w * h * 4);
      gl.readRenderTargetPixels(A2, 0, 0, w, h, px);
      s.cv.width = w;
      s.cv.height = h;
      const g = s.cv.getContext('2d'),
        im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      g.putImageData(im, 0, 0);
      url = s.cv.toDataURL('image/png');
    } catch (err) {
      console.warn('Vignette impossible :', err && err.message);
    }
    gl.setRenderTarget(old);
    gl.setClearColor(cc, ca0);
    A1.dispose();
    A2.dispose();
    return url;
  }
  // Cadre serré sur une géométrie tournée de `lacet`, vue plongeante de `plongee`
  function vignette(g, prop, taille, lacet, plongee, teinte, roulis = 0, marge = 1.1) {
    if (lost || disposed) return null;
    const s = atelier(),
      b = new Batch(s.sc, prop ? g : pivoter(g), prop ? mP : mU, 1, 4, 0);
    b.begin();
    if (prop) putP(b, 0, 0, 0, 1, 1, 1, -lacet, 0, roulis, teinte);
    else putU(b, 0, 0, 0, 1, -lacet, 0.9, 0.42, 0, teinte, 0);
    b.end();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, lacet, roulis, 'YXZ')),
      pos = g.attributes.position;
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9,
      zz = 0;
    const cp = cos(plongee),
      sp = sin(plongee);
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyQuaternion(q);
      const X = _v.x,
        Y = _v.y * cp - _v.z * sp;
      if (X < x0) x0 = X;
      if (X > x1) x1 = X;
      if (Y < y0) y0 = Y;
      if (Y > y1) y1 = Y;
      zz = max(zz, abs(_v.z), abs(_v.y), abs(_v.x));
    }
    const r = (max(x1 - x0, y1 - y0) / 2) * marge,
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      c = s.cam;
    c.left = -r;
    c.right = r;
    c.top = r;
    c.bottom = -r;
    c.near = 0.1;
    c.far = 40;
    c.position.set(0, 20 * sp, 20 * cp);
    c.rotation.set(-plongee, 0, 0);
    c.translateX(cx);
    c.translateY(cy);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    s.bend.copy(bend.uBend.value);
    bend.uBend.value.set(0, 0, 0, 6);
    const key = _v2.copy(commun.uKey.value).clone();
    commun.uKey.value.set(-0.45, 0.62, 0.64).normalize();
    const f = commun.uFill.value;
    commun.uFill.value = 0.1;
    const hi = commun.uEnvHi.value.clone();
    commun.uEnvHi.value.set(0.95, 0.97, 1);
    const url = photo(s.sc, c, taille, taille, null);
    bend.uBend.value.copy(s.bend);
    commun.uKey.value.copy(key);
    commun.uFill.value = f;
    commun.uEnvHi.value.copy(hi);
    s.sc.remove(b.mesh);
    b.geo.dispose();
    return url;
  }
  const snapshotWeapon = (id, size = 160) =>
    vignette(
      geo('a:' + id, () => {
        const g = buildWeapon(id);
        parts(g);
        return g;
      }),
      true,
      size,
      -PI / 2 - 0.5,
      0.42,
      BLEU,
      0.0,
      1.08,
    );
  const snapshotEnemy = (id, size = 160) =>
    BOSSES[id]
      ? vignette(
          geo('b:' + id, () => buildBoss(id)),
          false,
          size,
          PI - 0.5,
          0.3,
          ROUGE,
        )
      : vignette(
          geo('e:' + id, () => buildEnemy(id)),
          false,
          size,
          PI - 0.5,
          0.32,
          TEINTE[id] || ROUGE,
        );
  const snapshotHero = (id, size = 200) =>
    vignette(
      geo('h:' + id, () => buildHero(id)),
      false,
      size,
      PI - 0.42,
      0.2,
      BLEU,
    );
  function snapshotWorld(id, w = 320, h = 200) {
    if (lost || disposed) return null;
    let monde = null,
      url = null;
    const avant = world,
      etat = { pos: camera.position.clone(), rot: camera.rotation.clone(), asp: camera.aspect, b: bend.uBend.value.clone(), W, H };
    const vis = [];
    for (const c of scene.children)
      if (c.isMesh && c !== sky && c.visible) {
        vis.push(c);
        c.visible = false;
      }
    try {
      const lv = fauxNiveau(id);
      lv.length = 200;
      monde = construire(lv);
      if (avant) avant.group.visible = false;
      scene.add(monde.group);
      appliquer(monde);
      bend.uBend.value.set(0, 0, -40, 6);
      W = w;
      H = h;
      const z = 40;
      if (monde.update) monde.update(z, 0.016, 12);
      camera.position.set(-3, 6.4, -z + 12);
      camera.rotation.set(-0.17, -0.2, 0);
      if (w / h < 1) {
        camera.position.y = 13;
        camera.rotation.x = -0.45;
      }
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      eclairer(0, z + 14, 31, 16);
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
      url = photo(scene, camera, w, h, monde.fog.color);
    } catch (err) {
      console.warn('Vignette de monde impossible :', err && err.message);
    }
    if (monde) {
      scene.remove(monde.group);
      try {
        monde.dispose();
      } catch {
        /* sans gravité */
      }
    }
    W = etat.W;
    H = etat.H;
    if (avant) {
      avant.group.visible = true;
      appliquer(avant);
    }
    for (const c of vis) c.visible = true;
    bend.uBend.value.copy(etat.b);
    camera.position.copy(etat.pos);
    camera.rotation.copy(etat.rot);
    camera.aspect = etat.asp;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return url;
  }

  // ====================================================================== taille, qualité, contexte
  function resize(w, h, d) {
    W = max(1, w);
    H = max(1, h);
    dpr = d || (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
    appliquerPalier();
  }
  // 'auto' : qualité haute qui descend seule si l'appareil peine ; un niveau choisi par le joueur est respecté tel quel
  function setQuality(q) {
    const auto = !NIVEAUX[q];
    quality = auto ? 'haute' : q;
    adaptive = auto && adaptatif;
    tier = 0;
    perf.t = perf.n = perf.lents = 0;
    perf.bloque = true;
    perf.lock = false;
    perf.hold = 1;
    appliquerPalier();
  }
  const perdu = (e) => {
      e.preventDefault();
      lost = true;
    },
    rendu = () => {
      lost = false;
      sun.shadow.map = null;
      perf.last = 0;
      perf.hold = 1.5;
      for (const b of batches) b.buf.needsUpdate = true;
    };
  canvas.addEventListener('webglcontextlost', perdu, false);
  canvas.addEventListener('webglcontextrestored', rendu, false);
  setQuality(opts.quality);
  resize(canvas.clientWidth || W, canvas.clientHeight || H, opts.dpr);

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', perdu);
    canvas.removeEventListener('webglcontextrestored', rendu);
    viderDecor();
    fx.dispose();
    lab.dispose();
    for (const b of batches) b.geo.dispose();
    for (const m of [mU, mP, dU, dP, sky.material]) m.dispose();
    sky.geometry.dispose();
    if (sun.shadow.map) sun.shadow.map.dispose();
    gl.dispose();
  }

  return {
    setLevel,
    render,
    renderMenu,
    resize,
    setQuality,
    project,
    screenToGround,
    snapshotWeapon,
    snapshotEnemy,
    snapshotHero,
    snapshotWorld,
    setShake: (b) => {
      shakeOn = !!b;
    },
    setNumbers: (b) => lab.setNumbers(b),
    setAdaptive: (b) => {
      adaptive = !!b;
    },
    stats,
    dispose,
    get lost() {
      return lost;
    },
    get yaw() {
      return cam.yaw;
    },
    _debug: { gl, scene, camera, fx, lab, cam, batches },
  };
}
