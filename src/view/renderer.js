// Moteur de rendu : caméra, lumières, boucle d'image, tirs, boss, zones annoncées, qualité adaptative, scène de menu et vignettes.
// Les foules sont dans foule.js, ce qui est posé sur la route dans terrain.js. Lecture seule de la sim (voir CONTRACT.md) : z vers l'avant ⇒ z three = -z.
import * as THREE from 'three';
import { bend, applyBend, bendVec } from './bend.js';
import { buildSoldier, buildHero, buildEnemy, buildBoss, buildWeapon, buildProp } from './models.js';
import { buildWorld } from './worlds.js';
import { createFx, Batch, rgb, T, D, PAL, palOf } from './fx.js';
import { createLabels, STYLES } from './labels.js';
import { WEAPONS } from '../data/weapons.js';
import { BOSSES } from '../data/enemies.js';
import { HEROES } from '../data/heroes.js';
import { WORLDS } from '../data/worlds.js';
import { sin, cos, tan, abs, min, max, atan, atan2, floor, round, hypot, PI, exp, clamp, smooth, damp, rnd, lin, MOINS, BLEU, ROUGE, BLANC, TEINTE, E, CWEAPON } from './commun.js';
import { creerTerrain } from './terrain.js';
import { creerFoule } from './foule.js';

// ====================================================================== étalonnage : couleurs franches et lumière claire, pour toutes les matières de la scène
const ETALONNAGE = /* glsl */ `
vec3 etalonner(vec3 c){
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(vec3(0.0), mix(vec3(l), c, 1.16));
  c *= 0.86 + 0.24 * smoothstep(0.02, 0.4, l);                                 // un peu de contraste : les ombres se creusent, les clairs montent
  return mix(c, 0.78 + 0.22 * (1.0 - exp((0.78 - c) / 0.22)), step(0.78, c));   // les blancs s'arrondissent au lieu de brûler
}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, `${ETALONNAGE}\nvec3 CustomToneMapping( vec3 color ) { return etalonner( toneMappingExposure * color ); }`);

// ====================================================================== matière « jouet laqué »
const commun = { uTime: { value: 0 }, uKey: { value: new THREE.Vector3(0.3, 0.85, 0.45).normalize() }, uEnvHi: { value: new THREE.Color(1, 1, 1) }, uFill: { value: 0 } };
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
  return applyBend(mat, (sh) => {
    Object.assign(sh.uniforms, commun);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${prop ? PROP_GLSL : UNIT_GLSL}\nvarying vec4 vTint, vEtat; varying float vTeam;`)
      .replace('#include <beginnormal_vertex>', `vec3 pMonde = unite(position, normal); vec3 objectNormal = uN; vTint = iC; vTeam = team; vEtat = ${prop ? 'vec4(0.0, 0.0, iD.w, iA.w)' : 'vec4(iD.xyz, 0.0)'};`)
      .replace('#include <begin_vertex>', 'vec3 transformed = pMonde;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vEtat.y > 0.01 && ign(gl_FragCoord.xy) < vEtat.y) discard;
        diffuseColor.rgb *= mix(vec3(1.0), vTint.rgb, vTeam);
        { float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb * (0.12 + lum * 2.1), vEtat.w); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.72, 1.0) * (0.45 + lum), vEtat.x * 0.85); }`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = mix(0.35, 1.0, max(vTeam, vEtat.x));')
      .replace('#include <emissivemap_fragment>', `{
        vec3 V = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 3.0); vec3 rw = (vec4(reflect(-V, normal), 0.0) * viewMatrix).xyz, nw = (vec4(normal, 0.0) * viewMatrix).xyz;
        float gloss = mix(0.3, 1.0, max(vTeam, vEtat.x)), boite = smoothstep(0.88, 0.95, dot(rw, uKey));                 // reflet de « boîte à lumière » net, façon vernis
        totalEmissiveRadiance += uEnvHi * (boite * 0.5 + fr * 0.55 * smoothstep(-0.2, 0.8, nw.y + 0.35)) * gloss;
        totalEmissiveRadiance += diffuseColor.rgb * uEnvHi * uFill * (0.6 + 0.4 * max(0.0, dot(normal, V)));
        totalEmissiveRadiance += vec3(1.0, 0.33, 0.04) * vEtat.z * (0.55 + 0.45 * sin(uTime * 23.0 + vViewPosition.y * 9.0)) * (0.35 + fr);
        totalEmissiveRadiance += vec3(0.35, 0.8, 1.0) * vEtat.x * (fr * 0.9 + 0.08); }`)
      .replace('#include <opaque_fragment>', '{ float ec = clamp(vTint.a, 0.0, 1.0); outgoingLight = mix(outgoingLight * (1.0 + 1.6 * ec), vec3(1.0, 0.97, 0.92), ec * ec * ec * 0.82); }\n#include <opaque_fragment>');
  }, prop ? '-accessoire' : '-figurine');
}
// Profondeur pour la carte d'ombre : même transformation, sans courbure (les ombres vivent dans l'espace droit)
function profondeur(prop) {
  const mat = new THREE.MeshDepthMaterial();
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = commun.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${prop ? PROP_GLSL : UNIT_GLSL}`)
      .replace('#include <begin_vertex>', `vec3 transformed = unite(position, vec3(0.0, 1.0, 0.0));${prop ? '' : ' if (iD.y > 0.5) transformed.y = -50.0;'}`);
  };
  mat.customProgramCacheKey = () => (prop ? 'ombre-accessoire' : 'ombre-figurine');
  return mat;
}

// Pivots d'articulation calculés une fois par géométrie : hanches (par patte), épaules, ailes, cape. w = mi-hauteur du corps.
function pivoter(g) {
  if (g.attributes.aPiv) return g;
  const pos = g.attributes.position, n = pos.count, u = g.userData || {};
  if (!g.boundingBox) g.computeBoundingBox();
  const part0 = g.attributes.part ? g.attributes.part.array : new Float32Array(n), part = new Float32Array(n);
  part.set(part0);
  const H = u.h || g.boundingBox.max.y, piv = new Float32Array(n * 4), hip = u.hip || H * 0.38;
  if (!g.attributes.team) g.setAttribute('team', new THREE.BufferAttribute(new Float32Array(n), 1));
  for (const P of [1, 2]) { // pattes avant et arrière séparées quand la part est longue (quadrupèdes)
    let z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) if (part0[i] === P) { const z = pos.getZ(i); z0 = min(z0, z); z1 = max(z1, z); }
    if (z1 < z0) continue;
    const quad = z1 - z0 > H * 0.55, mid = (z0 + z1) / 2, sum = [0, 0], cnt = [0, 0];
    for (let i = 0; i < n; i++) if (part0[i] === P && pos.getY(i) > hip * 0.6) { const k = quad && pos.getZ(i) > mid ? 1 : 0; sum[k] += pos.getZ(i); cnt[k]++; }
    for (let i = 0; i < n; i++) if (part0[i] === P) { const k = quad && pos.getZ(i) > mid ? 1 : 0; piv[i * 4 + 1] = hip; piv[i * 4 + 2] = cnt[k] ? sum[k] / cnt[k] : 0; }
  }
  let yb = 0, zb = 0, cb = 0, x0 = 1e9, yw = 0; // cape : haut de la part ; ailes : attache au corps
  for (let i = 0; i < n; i++) if (part0[i] === 5) { yb = max(yb, pos.getY(i)); x0 = min(x0, abs(pos.getX(i))); }
  for (let i = 0; i < n; i++) if (part0[i] === 5) { if (pos.getY(i) > yb * 0.88) { zb += pos.getZ(i); cb++; } if (abs(pos.getX(i)) < x0 + 0.05) yw = max(yw, pos.getY(i)); }
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (part0[i] === 3) piv[o + 1] = H * 0.58;
    else if (part0[i] === 5 && u.wings) { part[i] = 6; piv[o] = (pos.getX(i) > 0 ? 1 : -1) * x0; piv[o + 1] = yw; }
    else if (part0[i] === 5) { piv[o + 1] = yb; piv[o + 2] = cb ? zb / cb : 0; }
    piv[o + 3] = H * 0.5;
  }
  g.setAttribute('part', new THREE.BufferAttribute(part, 1));
  g.setAttribute('aPiv', new THREE.BufferAttribute(piv, 4));
  return g;
}
// Géométrie de secours si un modèle manque : une simple quille colorée
function secours() {
  const h = 0.9, g = new THREE.CapsuleGeometry(h * 0.24, h * 0.5, 3, 8).toNonIndexed();
  g.translate(0, h * 0.5, 0);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.9), 3));
  g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('team', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  g.userData = { h, hip: h * 0.35 };
  g.computeBoundingBox();
  return g;
}
const geos = new Map();
function geo(key, build) {
  let g = geos.get(key);
  if (!g) {
    try { g = build(); if (!g || !g.attributes || !g.attributes.position) throw new Error('vide'); } catch (err) { console.warn('Modèle indisponible :', key, err && err.message); g = secours(); }
    if (!g.boundingBox) g.computeBoundingBox();
    geos.set(key, g);
  }
  return g;
}
// Les accessoires passent dans la même matière que les figurines : il leur faut les mêmes attributs
function parts(g) {
  const n = g.attributes.position.count;
  for (const k of ['part', 'team']) if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}
function dalle() {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), n = g.attributes.position.count, c = lin('#565f70'), a = new Float32Array(n * 3);
  g.translate(0, 0.5, 0);
  g.deleteAttribute('uv');
  for (let i = 0; i < n; i++) a.set(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// Paliers de qualité : la résolution baisse d'abord, puis les ombres, puis les particules, puis les détails du décor. Jamais le nombre de figurines.
// pr : densité de pixels · sh : côté de la carte d'ombre · fx : part des particules · decor : version demandée à worlds.js au niveau suivant
const NIVEAUX = {
  haute: [{ pr: 2, sh: 2048, fx: 1, decor: 'haute' }, { pr: 1.6, sh: 2048, fx: 1, decor: 'haute' }, { pr: 1.3, sh: 2048, fx: 1, decor: 'haute' }, { pr: 1.3, sh: 1024, fx: 0.85, decor: 'haute' }, { pr: 1.3, sh: 0, fx: 0.7, decor: 'moyenne' }, { pr: 1.15, sh: 0, fx: 0.45, decor: 'moyenne' }, { pr: 1, sh: 0, fx: 0.35, decor: 'basse' }],
  moyenne: [{ pr: 1.5, sh: 1024, fx: 0.8, decor: 'moyenne' }, { pr: 1.25, sh: 1024, fx: 0.7, decor: 'moyenne' }, { pr: 1.25, sh: 0, fx: 0.55, decor: 'moyenne' }, { pr: 1, sh: 0, fx: 0.4, decor: 'basse' }],
  basse: [{ pr: 1.25, sh: 0, fx: 0.5, decor: 'basse' }, { pr: 1, sh: 0, fx: 0.35, decor: 'basse' }],
};

// Niveau factice pour les décors hors partie (menus, vignettes)
const fauxNiveau = (w, length = 420) => {
  const W = WORLDS[w - 1] || WORLDS[0];
  return { id: 'menu-' + W.id, world: W.id, index: 1, nom: W.nom, mode: 'assaut', seed: 4200 + W.id * 17, width: 14, length, curve: [0, 0], ambience: 'jour', theme: W.theme, rule: W.rule, variant: W.id % 4, mutators: [], boss: null, entities: [], intel: { fams: {}, enemies: [], reco: [] } };
};

export function createRenderer(canvas, opts = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: opts.antialias !== false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  gl.outputColorSpace = THREE.SRGBColorSpace;
  gl.toneMapping = THREE.CustomToneMapping;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.info.autoReset = false;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe0ea, 60, 150);
  const FOV = 58, tanV = tan((FOV / 2) * (PI / 180)), camera = new THREE.PerspectiveCamera(FOV, 0.46, 1.5, 420);
  camera.rotation.order = 'YXZ';
  const sun = new THREE.DirectionalLight(0xffffff, 2.7), hemi = new THREE.HemisphereLight(0xffffff, 0x998877, 1.5), sunDir = new THREE.Vector3(0.5, 0.8, 0.3);
  scene.add(sun, sun.target, hemi);
  sun.castShadow = true;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 1.2;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 130;
  sun.shadow.camera.up.set(0, 0, -1);

  // ---------- ciel
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, ecl: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); gl_Position = p; }',
      fragmentShader: 'uniform vec3 a, b, c; uniform float ecl; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 k = y > 0.0 ? mix(b, a, pow(smoothstep(0.0, 0.75, y), 0.7)) : mix(b, c, smoothstep(0.0, -0.35, y)); gl_FragColor = vec4(k + vec3(0.55, 0.62, 0.8) * ecl * (0.4 + max(y, 0.0)), 1.0);\n#include <colorspace_fragment>\n}',
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  scene.add(sky);

  // ---------- lots instanciés, créés à la demande
  const mU = laque(false), mP = laque(true), dU = profondeur(false), dP = profondeur(true), batches = [];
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
  const lots = { soldats: new Map(), ennemis: new Map(), armes: new Map(), props: new Map(), boss: new Map() };
  const get = (map, id, mk) => { let b = map.get(id); if (!b) map.set(id, (b = mk(id))); return b; };
  const geoArme = (id) => geo('a:' + id, () => parts(buildWeapon(id))), geoProp = (id) => geo('p:' + id, () => parts(id === 'dalle' ? dalle() : buildProp(id))), geoBoss = (id) => geo('b:' + id, () => buildBoss(id));
  const mk = {
    soldat: (id) => lot(pivoter(geo('s:' + id, () => buildSoldier(id === 'nu' ? null : id))), false, 2300),
    ennemi: (id) => lot(pivoter(geo('e:' + id, () => buildEnemy(id))), false, id === 'fantassin' ? 2300 : 1300),
    boss: (id) => lot(pivoter(geoBoss(id)), false, 3),
    arme: (id) => lot(geoArme(id), true, 12),
    prop: (id) => lot(geoProp(id), true, id === 'pic' || id === 'muret' ? 420 : id === 'carreau' || id === 'fleche' || id === 'missile' ? 220 : 90),
  };
  const P = (id) => get(lots.props, id, mk.prop);

  // écriture d'une instance ; face : 0 = vers l'avant (+z sim)
  let axeX = 0, axeZ = 1, bord = -1e9; // une figurine passée sous le bord bas de l'écran n'est pas envoyée au processeur graphique (voir cadrer)
  function putU(b, x, y, z, s, face, ph, run, gest, c, flash, gel = 0, ghost = 0, burn = 0, spin = 0) {
    if (x * axeX + z * axeZ < bord) return;
    const o = b.next();
    if (o < 0) return;
    const d = b.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = -z; d[o + 3] = s;
    d[o + 4] = -face; d[o + 5] = ph; d[o + 6] = run; d[o + 7] = gest;
    d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = flash;
    d[o + 12] = gel; d[o + 13] = ghost; d[o + 14] = burn; d[o + 15] = spin;
  }
  function putP(b, x, y, z, sx, sy, sz, face = 0, pitch = 0, roll = 0, c = BLANC, flash = 0, voile = 0, lueur = 0) {
    const o = b.next();
    if (o < 0) return;
    const d = b.data, c1 = cos(pitch / 2), s1 = sin(pitch / 2), c2 = cos(-face / 2), s2 = sin(-face / 2), c3 = cos(roll / 2), s3 = sin(roll / 2);
    d[o] = x; d[o + 1] = y; d[o + 2] = -z; d[o + 3] = voile;
    d[o + 4] = s1 * c2 * c3 + c1 * s2 * s3; d[o + 5] = c1 * s2 * c3 - s1 * c2 * s3; d[o + 6] = c1 * c2 * s3 - s1 * s2 * c3; d[o + 7] = c1 * c2 * c3 + s1 * s2 * s3;
    d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = flash;
    d[o + 12] = sx; d[o + 13] = sy; d[o + 14] = sz; d[o + 15] = lueur;
  }

  const fx = createFx(scene), lab = createLabels(scene), S = STYLES;

  // ====================================================================== état du rendu
  let W = 390, H = 844, dpr = 2, world = null, level = null, time = 0, quality = 'haute', tier = 0, lost = false, disposed = false, A = 0, shakeOn = opts.shake !== false, nombres = true, ombres = true, decor = 'haute';
  const adaptatif = opts.adaptive !== false;
  let adaptive = adaptatif, menuKey = '', menuZ = 0, menuT = 0;
  const stats = { calls: 0, tris: 0, fps: 60, js: 0, dpr: 2, tier: 0, geometries: 0, textures: 0 };
  // x, z : point visé (le premier rang) · dz : rattrapage après un saut du premier rang · recul : visée ramenée vers le milieu de la colonne · yaw, pitch, ndc, W : voir poser() · trauma : secousse · coup, punch : zoom bref
  const cam = { x: 0, z: 0, dz: 0, recul: 0, yaw: 0, pitch: 0.8, ndc: -0.2, W: 13, trauma: 0, coup: 0, punch: 0, snap: true, demi: 0, orbite: 0, zq: 0 };
  // la sim ne décrit un rayon continu que ~15 fois par seconde : on garde les faisceaux ici et on les fait glisser d'une origine à l'autre
  const faisceaux = Array.from({ length: 16 }, () => ({ t: 9, x1: 0, z1: 0, x2: 0, z2: 0, power: 1, el: 'arcane', w: 'laser' }));
  const rails = Array.from({ length: 8 }, () => ({ t: 9, x1: 0, z1: 0, x2: 0, z2: 0, w: 1 }));
  let ri = 0, eclats = 0; // eclats : éclairs de bouche déjà posés dans l'image en cours

  // ====================================================================== décor et lumières
  const _c = new THREE.Color(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _ray = new THREE.Vector3();
  function mondeSecours(lv) { // sol de secours si worlds.js échoue
    const g = new THREE.Group(), m = applyBend(new THREE.MeshLambertMaterial({ color: '#cfc3ac' })), p = new THREE.Mesh(new THREE.PlaneGeometry(lv.width, lv.length + 100, 1, 60), m);
    p.rotation.x = -PI / 2;
    p.position.z = -lv.length / 2;
    p.receiveShadow = true;
    g.add(p);
    return {
      group: g, update() {}, sky: { top: '#4f9ad8', horizon: '#cfe6f0', bottom: '#b8d8e6' }, fog: { color: '#cfe6f0', near: 50, far: 135 }, sun: { color: '#fff0d2', intensity: 2.7, dir: [0.6, 0.85, 0.2] }, hemi: { sky: '#d6e8ff', ground: '#a89a86', intensity: 1.5 },
      bend: [lv.curve[0], lv.curve[1]], ground: { tint: '#cfc3ac' }, dispose() { p.geometry.dispose(); m.dispose(); },
    };
  }
  function construire(lv) {
    try { return buildWorld(lv, decor); } catch (err) { console.warn('Décor indisponible :', err && err.message); return mondeSecours(lv); }
  }
  const clarte = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  let gain = 1, nuit = 0; // gain : remontée de la lumière dans les ambiances sombres, qui gardent leurs teintes · nuit 0..1
  function appliquer(w) { // lumières, brume et ciel du monde
    sky.material.uniforms.a.value.set(w.sky.top);
    sky.material.uniforms.b.value.set(w.sky.horizon);
    sky.material.uniforms.c.value.set(w.sky.bottom || w.sky.horizon);
    scene.fog.color.set(w.fog.color);
    scene.fog.near = max(58, w.fog.near); // la brume commence après le troisième rang d'obstacles
    scene.fog.far = max(w.fog.far, scene.fog.near + 64);
    const d = w.sun.dir;
    sunDir.set(d[0], abs(d[1]), d[2]).normalize();
    sun.color.set(w.sun.color);
    hemi.color.set(w.hemi.sky);
    hemi.groundColor.set(w.hemi.ground);
    const recue = clarte(sun.color) * w.sun.intensity * sunDir.y + clarte(hemi.color) * w.hemi.intensity * 0.8;
    gain = clamp(Math.pow(2.75 / max(0.5, recue), 0.62), 0.92, 1.5);
    nuit = clamp((gain - 1) / 0.4, 0, 1);
    sun.intensity = w.sun.intensity * gain;
    hemi.intensity = w.hemi.intensity * gain;
    const U = fx.uniforms;
    _c.copy(scene.fog.color).convertLinearToSRGB();
    U.uFogC.value.set(_c.r, _c.g, _c.b);
    U.uFogR.value.set(scene.fog.near, scene.fog.far);
    U.uSun.value.copy(sunDir);
    _c.copy(sun.color).multiplyScalar(sun.intensity / 3).convertLinearToSRGB();
    U.uSunC.value.set(_c.r, _c.g, _c.b);
    _c.copy(hemi.color).multiplyScalar(hemi.intensity / 3).convertLinearToSRGB();
    U.uAmb.value.set(_c.r, _c.g, _c.b).multiplyScalar(0.85);
    commun.uEnvHi.value.copy(hemi.color).lerp(sun.color, 0.5).multiplyScalar(clamp(0.45 + sun.intensity * 0.2, 0.5, 1.05));
    commun.uKey.value.set(sunDir.x >= 0 ? 0.4 : -0.4, 0.82, 0.02).normalize(); // reflet placé pour être vu depuis la caméra de jeu
  }
  function raz() {
    aPreparer.length = 0;
    fx.clear();
    lab.clear();
    bombes.length = 0;
    mourant.t = 9;
    saut.t = 9;
    for (const r of rails) r.t = 9;
    for (const f of faisceaux) f.t = 9;
    cam.snap = true;
    foule.raz();
    terrain.raz();
  }

  // Modèles du niveau construits un par image pendant l'intro : pas d'à-coup quand un piège ou une arme apparaît. Les figurines sont préparées par foule.js.
  const aPreparer = [], PIEGES = { pics: ['pic', 'dalle'], scie: ['scie', 'dalle'], marteau: ['marteau', 'rondin'], rondins: ['rondin'], laser: ['laserpoteau'], mine: ['mine'] };
  const TIRS = { arbalete: 'carreau', roquette: 'roquette', mortier: 'boulet', essaim: 'missile', boomerang: 'lame', disques: 'disque' };
  function prechauffer(lv) {
    const vus = new Set(), prevoir = (map, id, fab) => { if (!vus.has(id) && !map.has(id)) { vus.add(id); aPreparer.push(map, id, fab); } }, props = (l) => { for (const p of l) prevoir(lots.props, p, mk.prop); };
    props(['baril', 'poteau', 'piece', 'fleche']);
    if (lv.boss) { prevoir(lots.boss, typeof lv.boss === 'string' ? lv.boss : lv.boss.id, mk.boss); props(['rocher', 'epine']); }
    for (const e of lv.entities || []) {
      if (e.k === 'trap') props(PIEGES[e.type] || []);
      else if (e.k === 'wall') props(['muret']);
      else if (e.k === 'altar') props(['arche']);
      else if (e.k === 'bar') props([e.final ? 'barricadefinale' : 'barricade']);
      else if (e.k === 'crate' && e.content && e.content.t === 'relique') props(['coffre']);
      else if (e.k === 'crate' && e.content && e.content.t === 'arme' && WEAPONS[e.content.id]) { prevoir(lots.armes, e.content.id, mk.arme); if (TIRS[e.content.id]) props([TIRS[e.content.id]]); }
    }
    if (foule.prechauffer) foule.prechauffer(lv);
  }
  function preparer() {
    if (!aPreparer.length) return;
    const fab = aPreparer.pop(), id = aPreparer.pop(), map = aPreparer.pop();
    get(map, id, fab);
  }
  // Change de décor. L'ancien est libéré après la compilation du nouveau : les programmes communs restent en place.
  function installer(lv) {
    const vieux = world;
    if (vieux) scene.remove(vieux.group);
    level = lv;
    decor = NIVEAUX[quality][min(tier, NIVEAUX[quality].length - 1)].decor;
    world = construire(lv);
    scene.add(world.group);
    appliquer(world);
    raz();
    try { gl.compile(scene, camera); } catch { /* compilation paresseuse ensuite */ }
    if (vieux) try { vieux.dispose(); } catch { /* sans gravité */ }
  }
  // Distance à voir devant la troupe : un choix se lit en entier 2,5 s avant d'être fait (2 s quand une voie compte trois rangées). On s'engage 5 avant la pointe du muret.
  let loin = 42;
  function porteeVue(lv) {
    let fond = 20;
    for (const f of lv.entities || []) if (f.k === 'fork') for (const e of lv.entities) if (e.z > f.z && e.z <= f.z + f.len + 1 && abs(e.x || 0) > 1.5) fond = max(fond, e.z - f.z);
    return clamp(5 + fond + (fond > 24 ? 2 : 2.5) * (lv.speed || 6.6), 40, 50);
  }
  function setLevel(lv) {
    menuKey = '';
    loin = porteeVue(lv);
    installer(lv);
    prechauffer(lv);
    perf.hold = 1.2;
  }

  // ====================================================================== qualité adaptative : on descend, on ne remonte jamais
  const perf = { t: 0, n: 0, lents: 0, hold: 1, last: 0, lock: false, bloque: true };
  function appliquerPalier() {
    const L = NIVEAUX[quality], q = L[min(tier, L.length - 1)], pr = min(dpr, q.pr);
    if (gl.getPixelRatio() !== pr) gl.setPixelRatio(pr);
    gl.setSize(W, H, false);
    ombres = q.sh > 0;
    if (sun.castShadow !== ombres) sun.castShadow = ombres;
    if (ombres && sun.shadow.mapSize.x !== q.sh) {
      sun.shadow.mapSize.set(q.sh, q.sh);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    fx.setBudget(q.fx);
    stats.dpr = pr;
    stats.tier = tier;
  }
  function mesurer(now, enJeu) {
    const d = perf.last ? (now - perf.last) / 1000 : 0;
    perf.last = now;
    if (d > 0.25) { // retour d'arrière-plan ou chargement : la mesure repart de zéro
      perf.hold = max(perf.hold, 1.5);
      perf.t = perf.n = perf.lents = 0;
      return;
    }
    if (d <= 0) return;
    stats.fps = stats.fps * 0.93 + (1 / d) * 0.07;
    if (!adaptive || perf.lock || !enJeu) return; // dans les menus, l'interface fausse la mesure
    if (perf.hold > 0) { perf.hold -= d; return; }
    perf.t += d;
    perf.n++;
    if (d > 0.0195) perf.lents++;
    if (perf.t < 1.5) return;
    const fps = perf.n / perf.t, lents = perf.lents / perf.n, fin = NIVEAUX[quality].length - 1;
    perf.t = perf.n = perf.lents = 0;
    if (fps >= 50 || lents < 0.15) return; // quelques à-coups isolés ne disent rien du téléphone
    perf.bloque = perf.bloque && abs(fps - 30) < 1.6;
    if (tier >= fin) { // toujours 30 i/s pile, même au plus bas : c'est le téléphone qui bride (mode économie). On rend la qualité, une fois pour toutes
      perf.lock = true;
      if (!perf.bloque) return;
      tier = 0;
    } else {
      tier = min(fin, tier + (fps < 36 ? 2 : 1));
      perf.hold = 0.8;
    }
    appliquerPalier();
  }

  // ====================================================================== caméra
  const etroit = () => min(W / H, 0.62);
  // Place la caméra : le point visé (x, z) apparaît à la hauteur d'écran `ndc` (-1 bas, 1 haut), et `large` unités tiennent en largeur à ce niveau
  function poser(x, z, yaw, pitch, ndc, large) {
    const phi = atan(-ndc * tanV), r = large / (2 * tanV * etroit()) / cos(phi), up = r * sin(pitch + phi), back = r * cos(pitch + phi);
    camera.position.set(x + back * sin(yaw), up, -z + back * cos(yaw));
    camera.rotation.set(-pitch, yaw, 0);
  }
  // Hauteur d'écran à donner au premier rang pour qu'un point du sol situé `b` unités derrière lui se trouve à `marge` pixels du bas
  function ndcPour(b, pitch, large, marge) {
    const g = atan((1 - (2 * marge) / H) * tanV);
    return (b * sin(pitch + g) * 2 * tanV * etroit()) / (large * cos(g)) / tanV - tan(g) / tanV;
  }
  // Largeur nécessaire pour la même chose quand le premier rang ne peut pas monter plus haut que `ndc`
  function largePour(b, pitch, ndc, marge) {
    const g = atan((1 - (2 * marge) / H) * tanV);
    return (b * sin(pitch + g) * 2 * tanV * etroit()) / (cos(g) * (tan(g) + ndc * tanV));
  }
  // Plongée qui laisse voir, juste sous le bandeau de l'interface, le haut d'un panneau planté `loin` devant le premier rang
  const BANDEAU = 0.19; // part de l'écran prise par le bandeau du haut (encoche comprise)
  function plongeePour(loin, ndc, large) {
    const b = atan((1 - 2 * BANDEAU) * tanV), phi = atan(-ndc * tanV), r = large / (2 * tanV * etroit()) / cos(phi);
    return b + Math.asin(clamp((r * sin(phi + b) - 2) / loin, 0.12, 0.7));
  }
  // Contexte partagé avec terrain.js et foule.js. A (interpolation), time, dt, ombres, zOmbre et tier sont remis à jour à chaque image.
  const R = { fx, lab, S, P, putP, putU, get, cam, commun, stats, camera, project: (x, y, z) => project(x, y, z), lots, mk, lot, geo, pivoter, secouer: (k) => secouer(k), zoomer: (k) => zoomer(k), A: 0, time: 0, dt: 0, ombres: true, zOmbre: 1e9, tier: 0, quality: 'haute' };
  const terrain = creerTerrain(R), foule = creerFoule(R);
  R.qs = foule.qs;
  function cadrer(sim, dt) {
    const q = sim.squad, sx = q.px + (q.x - q.px) * A, sz = q.pz + (q.z - q.pz) * A, C = sim.chaser, dos = q.turned ? PI : 0;
    const grand = 1 - exp(-max(0, q.len - 2.5) / 11); // 0 : une poignée d'hommes, 1 : une colonne de 2 000
    const bas = H * 0.075;
    let yaw = dos, large = (11.8 + 2 * smooth(1.2, 2.7, q.halfW) + 3.6 * grand) * (1 + 0.8 * (etroit() - 0.46)), k = 2.2, tx = clamp(sx * 0.15, -0.6, 0.6), recul = 0, pitch = 0.62, ndc = -0.2;
    if (sim.boss && sim.boss.on) large += 1;
    if (C) large += 1.6;
    const b = C ? q.len + 8 + 0.45 * clamp(C.room - 3, 0, 13) : min(q.len, 22) + 0.6; // ce qui doit rester en vue derrière le premier rang : la colonne et, en poursuite, la tête de la horde
    for (let i = 0; i < 4; i++) {
      pitch = plongeePour(loin, ndc, large);
      ndc = clamp(ndcPour(b, pitch, large, C ? bas : 40), -0.3, C ? 0.16 : -0.06);
    }
    if (C && ndc >= 0.16) large = min(26, max(large, largePour(b, pitch, 0.16, bas)));
    if (C) k = 1.6;
    if (sim.phase === 'gagne') { // la caméra descend et tourne lentement autour de la foule en joie
      cam.orbite += dt;
      pitch = 0.5;
      large = clamp(7.5 + q.len * 0.42, 9, 17);
      ndc = -0.16;
      yaw += 0.52 * sin(cam.orbite * 0.5);
      recul = min(q.len, 24) * 0.42;
      tx = sx;
      k = 1.9;
    } else if (sim.phase === 'perdu') large *= 0.92;
    if (cam.snap) { // départ au ras de la troupe, puis montée en position de jeu
      Object.assign(cam, { snap: false, x: sx, dz: 0, recul: 0, yaw: 0.45, pitch: 0.45, ndc: -0.3, W: 8.5, trauma: 0, coup: 0, punch: 0, demi: 0, orbite: 0, zq: sz });
    }
    if (q.turned && cam.demi < 1) { // volte-face : demi-tour en 0,85 s autour de la troupe, qui a changé de premier rang
      if (cam.demi === 0) { cam.dz = cam.zq - sz; cam.x = tx; }
      cam.demi = min(1, cam.demi + dt / 0.85);
      cam.yaw = PI * smooth(0, 1, cam.demi);
      large += 3 * sin(cam.demi * PI);
      k = 6;
    } else cam.yaw = damp(cam.yaw, yaw, k, dt);
    cam.zq = sz;
    cam.dz = damp(cam.dz, 0, 5, dt);
    cam.recul = damp(cam.recul, recul, 2.4, dt);
    cam.x = damp(cam.x, tx, 6, dt);
    cam.z = sz + cam.dz - cam.recul * q.dir;
    cam.pitch = damp(cam.pitch, pitch, k, dt);
    cam.ndc = damp(cam.ndc, ndc, k, dt);
    cam.W = damp(cam.W, large, k, dt);
    cam.coup = damp(cam.coup, 0, 4.5, dt);
    cam.punch = damp(cam.punch, cam.coup, 20, dt);
    poser(cam.x, cam.z, cam.yaw, cam.pitch, cam.ndc, cam.W * (1 - cam.punch * 0.07));
    cam.trauma = max(0, cam.trauma - dt * 1.9);
    if (shakeOn && cam.trauma > 0) {
      const s = cam.trauma * cam.trauma, t = time * 38;
      camera.position.x += 0.42 * s * sin(t * 1.1);
      camera.position.y += 0.34 * s * sin(t * 1.37 + 1);
      camera.rotation.z = 0.01 * s * sin(t * 0.93 + 2);
    }
    const angle = cam.pitch + (FOV / 2) * (PI / 180), pied = angle < 1.5 ? camera.position.y / tan(angle) : 0;
    axeX = -sin(cam.yaw);
    axeZ = cos(cam.yaw);
    bord = camera.position.x * axeX - camera.position.z * axeZ + pied - 4; // 4 : la taille et l'ombre d'une grosse unité
    const plat = max(0, cos(cam.yaw)); // la route reste presque droite : les deux voies doivent se lire jusqu'au bout
    bend.uBend.value.set((world.bend[0] || 0) * 0.5 * plat, (world.bend[1] || 0) * plat, -sz, 8);
  }
  const secouer = (k) => { cam.trauma = min(1, max(cam.trauma, k)); }, zoomer = (k) => { cam.coup = min(1, max(cam.coup, k)); };
  function eclairer(x, z, demiL, demiW) { // boîte d'ombre calée sur les texels : pas de grésillement quand la caméra avance
    commun.uTime.value = time % 1000;
    if (!ombres) { sun.position.copy(sunDir).multiplyScalar(60); sun.target.position.set(0, 0, 0); return; }
    const c = sun.shadow.camera;
    if (c.right !== demiW || c.top !== demiL) { c.left = -demiW; c.right = demiW; c.top = demiL; c.bottom = -demiL; c.updateProjectionMatrix(); }
    // la grille de la carte suit les axes de la lumière, pas ceux du monde
    const n = sun.shadow.mapSize.x, tx = (2 * demiW) / n, ty = (2 * demiL) / n, m = hypot(sunDir.x, sunDir.y), rx = sunDir.y / m, ry = -sunDir.x / m, ux = (sunDir.z * sunDir.x) / m, uy = (sunDir.z * sunDir.y) / m;
    const a = x * rx, b = x * ux + z * m, da = round(a / tx) * tx - a, db = round(b / ty) * ty - b;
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
    _ray.set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    const o = camera.position;
    let h = 0, x = 0, z = 0;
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

  // ====================================================================== boss
  const ECH_BOSS = 1.95, ECH_MINI = 2.2; // un boss domine la foule : dessiné plus grand que son emprise au sol
  const mourant = { t: 9, id: '', x: 0, y: 0, z: 0, s: 1, r: 1, h: 3, face: 0 }, saut = { t: 9 }; // agonie du boss abattu · bond en arrière en fin de manche
  const bombes = []; // explosions différées de l'agonie
  let choqueT = 0, nVu = 0, nT = 0; // corps à corps en cours : le nombre du boss palpite · dernier nombre annoncé par une note
  // Hauteur ramenée assez bas pour qu'un nombre de `demi` pixels de demi-corps reste sous le bandeau de l'interface
  function sousBandeau(x, y, z, demi) {
    const haut = project(x, y, z).y, sol = project(x, 0, z).y, but = H * BANDEAU + demi;
    return haut >= but || sol <= haut ? y : y * clamp((sol - but) / (sol - haut), 0, 1);
  }
  const grossi = (e) => (e.mini ? ECH_MINI : ECH_BOSS);
  function dessineBoss(sim, dt) {
    const B = sim.boss, e = B.e, id = B.id, k = grossi(e), r = e.r * k, h = e.h * k, sc = h / BOSSES[id].h, x = e.px + (e.x - e.px) * A, z = e.pz + (e.z - e.pz) * A + (r - e.r) * 0.75, v = hypot(e.x - e.px, e.z - e.pz) * 60, rage = B.phase === 3;
    let gest = 0, fl = clamp(e.hit || 0, 0, 1) * 0.16, y = e.y > 0 ? e.y * k : e.y || 0, dx = 0, spin = 0;
    choqueT = max(0, choqueT - dt);
    saut.t += dt;
    if (saut.t < 0.75) { const u = saut.t / 0.75; y += sin(u * PI) * 2.6; spin = sin(u * PI) * 0.28; if (u + dt / 0.75 >= 1) { fx.smoke(x, 0.2, z, 7, 2, E.fumee, 0.5, 0.8, r); fx.ring(x, z, 2, 9, E.creme, 0.7, 0.4); secouer(0.4); } }
    if (e.y > 0) y += sin(time * 2.2) * 0.2;
    if (e.state === 'attaque') gest = -abs(sin(time * 7));
    else if (e.state === 'prepare') { gest = -0.5 - 0.3 * sin(time * 16); dx = sin(time * 60) * 0.06; fl = max(fl, 0.12 + 0.12 * sin(time * 20)); }
    else if (e.state === 'charge' && Math.random() < 0.8) fx.smoke(x, 0.2, z + r, 1, 1.8, E.fumee, 0.45, 0.6, r);
    if (e.y < -1.2) { // sous terre
      fx.smoke(x, 0.1, z, 1, 1.4, E.fumee, 0.6, 0.7, 1.2);
      fx.debris(x + rnd(1.2), 0.1, z + rnd(1.2), rnd(2), 3 + Math.random() * 3, rnd(2), 0.16, 1, E.fumee);
      return;
    }
    // léger liseré chaud : le boss se détache du sol
    putU(get(lots.boss, id, mk.boss), x + dx, y, z, sc, e.face, time * 5.2, clamp(v / 3, e.y > 0 ? 1 : 0.16, 1), gest, ROUGE, fl, e.frozen > 0 ? 0.8 : e.slowT > 0 ? 0.18 : 0, 0, rage ? 0.24 : e.burnT > 0 ? 0.3 : 0.1, spin);
    mourant.id = id; mourant.x = x; mourant.y = max(0, y); mourant.z = z; mourant.s = sc; mourant.r = r; mourant.h = h; mourant.face = e.face; // s'il tombe, son agonie part de là
    fx.decal(D.OMBRE, x, z, r * 2.7, r * 2.4, 0, E.noir, ombres ? 0.4 : 0.9);
    fx.decal(D.AURA, x, z, r * 3, r * 3, 0, rage ? E.rouge : E.orange, 0.8);
    if (rage && Math.random() < dt * 20) fx.part(x + rnd(r), 0.4 + Math.random() * h * 0.6, z + rnd(r), 0, 2.2, 0, 0.7, 0.5, 0.2, T.LUEUR, E.rouge, 0.8, true);
    if (e.shield > 0) fx.dome(1, x, 0, z, r * 1.6, h * 1.1, r * 1.6, E.cyan, 0.9, e.hit || 0);
    if (nVu < B.n || B.choc) nVu = B.n;
    if ((nT += dt) > 0.55 && nVu > B.n) { if (nombres) lab.note(x + rnd(r), h * 0.45, z - r, nVu - B.n, MOINS, null, 0.95, S.perte, 0.8); nVu = B.n; nT = 0; } // ce que les tirs viennent de lui retirer
    if (B.on) lab.num(x, sousBandeau(x, h + 1.9 + y, z, 34), z, B.n, 0, 3.9 * (1 + 0.12 * min(1, choqueT * 4) * (0.6 + 0.4 * sin(time * 30))), S.rouge, 1, 60, 130);
  }
  // Abattu, il chancelle sous les explosions, part à la renverse loin devant la troupe et éclate en gerbe d'or.
  const AGONIE = 1.15;
  function dessineMourant(sim, dt) {
    const m = mourant;
    if (m.t > AGONIE + 0.3) return;
    m.t += dt;
    const u = clamp(m.t / AGONIE, 0, 1), v = smooth(0.3, 1, u), z = max(m.z, sim.squad.z + m.r) + v * 8;
    if (m.t < AGONIE) {
      putU(get(lots.boss, m.id, mk.boss), m.x + sin(time * 55) * 0.12 * (1 - v), m.y * (1 - v) + sin(v * PI) * 3 - v * m.h * 0.2, z, m.s, m.face + sin(time * 9) * 0.1, time * 9, 0.5, -0.6, ROUGE, 0.15 + 0.25 * abs(sin(time * 24)), 0, 0, 0.5, v * 1.5);
      fx.decal(D.OMBRE, m.x, z, m.r * 3, m.r * 3, 0, E.noir, 0.5);
    } else if (m.t - dt < AGONIE) {
      fx.explosion(m.x, z, 2.6, 'feu', true, 1);
      fx.ring(m.x, z, 3, 24, E.or, 1, 0.8);
      fx.part(m.x, 1.5, z, 0, 0, 0, 0.3, 5, 9, T.LUEUR, E.orV, 0.8, true);
      terrain.pieces(m.x, z, 40);
      secouer(0.9);
      zoomer(0.8);
    }
    for (let i = 0; i < bombes.length; i++) {
      const b = bombes[i];
      if ((b.t -= dt) > 0) continue;
      fx.explosion(b.x, z + b.z, b.r, 'explosif', false, b.y);
      secouer(0.4);
      bombes.splice(i--, 1);
    }
  }

  // ====================================================================== zones annoncées
  const CYAN = rgb('#2fb4ff'), ACIDE = rgb('#9bea20'), BOULE = rgb('#ff3a2a'), SUR = rgb('#2f8cff');
  // Une zone annoncée sous l'armée serait cachée par la foule : on la remonte à hauteur de casque, sur la ligne de visée, elle garde donc sa place à l'écran.
  function annoncer(sim, kind, x, z, w, l, rot, c, a, k, s) {
    const q = sim.squad, z0 = min(q.z, q.z - q.dir * q.len), z1 = max(q.z, q.z - q.dir * q.len), C = camera.position;
    if (z + l / 2 < z0 || z - l / 2 > z1 || abs(x - q.x) > w / 2 + q.halfW + 1.5) return fx.decal(kind, x, z, w, l, rot, c, a, k, s);
    const y = 1.15 * q.ech, u = y / C.y;
    fx.decal(kind, x + (C.x - x) * u, z + (-C.z - z) * u, w * (1 - u), l * (1 - u), rot, c, a * 0.85, k, s, y);
  }
  function dessineZones(sim, dt) {
    for (const z of sim.zones) {
      if (z.dead) continue;
      const k = clamp(z.k || 0, 0, 1), s = (z.id * 0.77) % 40, rot = z.ang || 0;
      switch (z.kind) {
        case 'alerte': {
          annoncer(sim, D.ALERTE, z.x, z.z, z.r * 2.08, z.r * 2.08, 0, z.then === 'gel' ? CYAN : E.rouge, 0.95, k, s);
          if (z.then === 'boulet' && z.sx !== undefined) {
            const x = z.sx + (z.x - z.sx) * k, zz = z.sz + (z.z - z.sz) * k, y = 1.4 * (1 - k) + sin(k * PI) * 7;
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
          annoncer(sim, D.COULOIR, z.x, z.z, z.w, z.l, rot, E.rouge, 0.95, k, s);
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
            const u = (time * 2.3 + i * 0.37 + s) % 1, x = z.x + ((i + 0.5) / n - 0.5) * z.w;
            fx.sprite(x + sin(i * 9 + time * 3) * 0.1, 0.55 + u * 1.1, z.z, 1.5 - u * 0.4, T.FEU, E.blanc, 1, false, i * 2 + u * 2, 1.25, u * 0.8);
          }
          break;
        }
        case 'gelzone':
          fx.decal(D.GEL, z.x, z.z, z.r * 2.1, z.r * 2.1, 0, E.cyan, 0.95, min(1, z.ttl === undefined ? k : z.ttl), s);
          if (Math.random() < dt * 12) fx.part(z.x + rnd(z.r), 0.2, z.z + rnd(z.r), rnd(0.4), 0.9, rnd(0.4), 0.9, 0.26, 0.14, T.FLOCON, E.glace, 0.9, true, 0, 0, rnd(3), rnd(2));
          break;
        case 'feu':
          fx.decal(D.FEU, z.x, z.z, z.r * 2.3, z.r * 2.3, 0, E.orange, k, 1, s);
          fx.decal(D.HALO, z.x, z.z, z.r * 3.4, z.r * 3.4, 0, E.orange, 0.3 * k);
          for (let i = 0; i < 2; i++) {
            const u = (time * 1.6 + i * 0.5 + s) % 1, a = s + i * 2.1 + floor(time * 1.6 + i * 0.5 + s);
            fx.sprite(z.x + sin(a) * z.r * 0.55, 0.3 + u * 0.9, z.z + cos(a) * z.r * 0.55, 0.9, T.FEU, E.blanc, k, false, a, 1.2, u * 0.85);
          }
          break;
        case 'acide':
          fx.decal(D.ACIDE, z.x, z.z, z.r * 2.3, z.r * 2.3, 0, ACIDE, k, 1, s);
          if (Math.random() < dt * 4) fx.part(z.x + rnd(z.r * 0.6), 0.1, z.z + rnd(z.r * 0.6), 0, 0.9, 0, 0.6, 0.16, 0.24, T.BULLE, ACIDE, 0.9, false);
          break;
        default:
          fx.decal(D.ALERTE, z.x, z.z, (z.r || 1) * 2, (z.r || 1) * 2, 0, E.rouge, 0.8, k);
      }
    }
    if (sim.boss && sim.boss.on) dessineAbris(sim, dt);
  }
  // Côté sûr pendant une attaque de boss : la route est découpée en cases ; celles qu'aucune menace ne couvre forment un couloir bleu fléché.
  const CASES = 28, menace = new Uint8Array(CASES), abri = { x: 0, w: 0, a: 0 };
  function menacer(x, w, L) {
    const c = L / CASES, a = max(0, round((x - w / 2 + L / 2) / c)), b = min(CASES, round((x + w / 2 + L / 2) / c));
    for (let i = a; i < b; i++) menace[i] = 1;
  }
  function dessineAbris(sim, dt) {
    const q = sim.squad, L = sim.width, besoin = q.halfW * 2 + 0.4;
    let vu = false, zl = 1e9;
    menace.fill(0);
    for (const z of sim.zones) {
      if (z.dead) continue;
      if (z.kind === 'couloir') { menacer(z.x, z.w, L); vu = true; } else if (z.kind === 'ligne' && z.z > q.z - 0.5) zl = min(zl, z.z);
    }
    for (const z of sim.zones) if (!z.dead && z.kind === 'ligne' && abs(z.z - zl) < 0.4) { menacer(z.x, z.w, L); vu = true; }
    for (const s of sim.eshots) if (s.boss && s.vz < 0 && s.z > q.z) { menacer(s.x + s.vx * ((q.z - s.z) / s.vz), 1.2, L); vu = true; }
    let bx = 0, bw = 0;
    if (vu) for (let i = 0, d = -1; i <= CASES; i++) { // la plus proche des brèches assez larges pour la troupe
      if (i < CASES && !menace[i]) { if (d < 0) d = i; continue; }
      if (d < 0) continue;
      const w = ((i - d) * L) / CASES, x = ((i + d) / 2 / CASES - 0.5) * L;
      if (w >= min(besoin, 5) && (!bw || abs(x - q.x) < abs(bx - q.x))) { bx = x; bw = w; }
      d = -1;
    }
    if (bw && bw < L - 0.5) {
      if (abri.a < 0.05) { abri.x = bx; abri.w = bw; }
      abri.x = damp(abri.x, bx, 14, dt);
      abri.w = damp(abri.w, bw, 14, dt);
    }
    abri.a = damp(abri.a, bw && bw < L - 0.5 ? 1 : 0, 9, dt);
    if (abri.a > 0.03) fx.decal(D.ABRI, abri.x, q.z + 5 - q.len / 2, abri.w - 0.2, q.len + 20, 0, SUR, abri.a, 0, 0, 0.025);
  }

  // ====================================================================== tirs
  // plusieurs pas de sim dans une même image : le rayon a déjà été effacé, on le reconstitue d'après ses impacts
  function rayonManque(sim, EV) {
    const L = sim.soldiers, n = min(4, L.length - 1);
    let k = 0;
    for (let i = 0; i < EV.length && k < n; i++) {
      const e = EV[i];
      if (e.e !== 'touche' || e.el !== 'arcane') continue;
      const f = faisceaux[k], s = L[1 + floor((k + 0.5) * (min(24, L.length - 1) / n))], neuf = f.t > 0.16;
      k++;
      if (neuf) Object.assign(f, { x1: clamp(s.x, e.x - 0.9, e.x + 0.9), z1: s.z, x2: e.x, z2: e.z, power: 1.3, el: 'arcane', w: 'laser' });
      else { f.x2 += (e.x - f.x2) * 0.5; f.z2 += (e.z - f.z2) * 0.5; }
      f.t = 0;
    }
    for (; k < n; k++) if (faisceaux[k].t < 0.16) faisceaux[k].t = 0;
  }
  let zEscouade = 0;
  function dessineRayon(b, a, dt) {
    const p = palOf(b.el), c = E.rayon, w = (0.42 + clamp(b.power, 1, 3.5) * 0.17) * (0.88 + 0.12 * sin(time * 46)) * (0.4 + 0.6 * a), y = 0.66;
    fx.seg(b.x1, y, b.z1, b.x2, y, b.z2, w * 2.4, T.RAYON, c, 0.4 * a, true);
    fx.seg(b.x1, y, b.z1, b.x2, y, b.z2, w * 1.1, T.RAYON, c, a, false);
    fx.seg(b.x1, y, b.z1, b.x2, y, b.z2, w * 0.36, T.RAYON, E.blanc, a, true);
    fx.sprite(b.x1, y, b.z1, w * 2.4, T.LUEUR, c, 0.8 * a, true);
    fx.sprite(b.x2, y, b.z2, w * 3.2 * (0.9 + 0.1 * sin(time * 60)), T.LUEUR, c, 0.8 * a, true);
    fx.sprite(b.x2, y, b.z2, w * 2.6, T.ETOILE, E.blanc, 0.8 * a, true, time * 9);
    if (Math.random() < dt * 22 * fx.budget) fx.part(b.x2, y, b.z2, rnd(5), 2 + Math.random() * 3, rnd(5), 0.3, 0.16, 0.05, T.TRAIT, p[1], 1, true, 12, 0, 0, 0, 0.05);
  }
  // Plus il y a de projectiles, moins chacun laisse de traînée : les nombres et les portes passent avant.
  function dessineTirs(sim, dt) {
    const L = sim.shots, q = sim.squad, dense = L.length > 90, trace = dt * fx.budget * min(1, 60 / max(1, L.length));
    for (let i = 0; i < L.length; i++) {
      const s = L[i];
      if (s.dead) continue;
      const x = s.px + (s.x - s.px) * A, z = s.pz + (s.z - s.pz) * A, y = s.y, v = hypot(s.vx, s.vz) || 1, ux = s.vx / v, uz = s.vz / v, f = atan2(s.vx, s.vz), h = (s.id * 0.618) % 1, p = PAL[s.el] || PAL.balle;
      switch (s.kind) {
        case 'cone': {
          const a = clamp(s.max ? 1 - s.life / s.max : hypot(x - q.x, z - q.z) / 9, 0, 1), sz = 0.28 + s.r * 0.9 + a * (0.15 + s.r * 0.7);
          fx.sprite(x, y + a * 0.35, z, sz, T.FEU, E.blanc, min(1, 0.35 + a * 3), false, h * 6.28 + a * 2.5, 1.15, a * 0.82);
          if (a < 0.7 && !dense) fx.sprite(x, y, z, sz * 1.6, T.LUEUR, p[0], 0.25 * (1 - a), true);
          if (Math.random() < trace * 2.2) fx.part(x, y + 0.2, z, ux * 4 + rnd(1.5), 1.5 + Math.random() * 2, uz * 4 + rnd(1.5), 0.5, 0.12, 0.05, T.LUEUR, p[1], 1, true, 0, 1);
          break;
        }
        case 'lob':
          if (s.el === 'acide') {
            fx.sprite(x, y, z, 0.6, T.BULLE, ACIDE, 1, false, h * 6);
            fx.sprite(x, y, z, 1.2, T.LUEUR, ACIDE, 0.45, true);
            if (Math.random() < trace * 20) fx.part(x, y, z, rnd(0.6), 0, rnd(0.6), 0.4, 0.2, 0.08, T.BULLE, ACIDE, 0.9, false, 6);
          } else {
            putP(P('boulet'), x, y, z, 0.62, 0.62, 0.62, f, time * 8);
            fx.sprite(x, y + 0.25, z, 0.7, T.LUEUR, p[0], 0.8, true);
            if (Math.random() < trace * 30) fx.part(x, y + 0.1, z, rnd(0.4), 0.2, rnd(0.4), 0.4, 0.22, 0.45, T.FUMEE, E.sombre, 0.35, false);
            fx.decal(D.CERCLE, s.tx !== undefined ? s.tx : x, s.tz !== undefined ? s.tz : z, 1.2, 1.2, 0, E.orange, 0.35);
          }
          break;
        case 'homing':
          putP(P('missile'), x, y, z, 1.4, 1.4, 1.4, f, sin(time * 9 + h * 6) * 0.12);
          fx.seg(x - ux * 0.75, y, z - uz * 0.75, x - ux * 0.2, y, z - uz * 0.2, 0.3, T.TRAIT, p[0], 1, true);
          if (!dense) fx.sprite(x - ux * 0.32, y, z - uz * 0.32, 0.5, T.LUEUR, p[0], 0.7, true);
          if (Math.random() < trace * 20) fx.part(x - ux * 0.5, y, z - uz * 0.5, rnd(0.3), 0.3, rnd(0.3), 0.35, 0.16, 0.4, T.FUMEE, E.fumee, 0.35, false, 0, 1, rnd(3));
          break;
        case 'boomerang': {
          const sc = max(1.1, s.r * 3);
          putP(P('lame'), x, y, z, sc, sc, sc, time * 22 + h * 6, 0, 0, BLANC, 0.1);
          fx.sprite(x, y, z, sc * 1.3, T.ANNEAU, p[0], 0.32, true, 0, 0.72);
          fx.seg(x - ux * 1.4, y, z - uz * 1.4, x, y, z, sc * 0.5, T.TRAIT, p[0], 0.45, true);
          break;
        }
        case 'orb': {
          const G = WEAPONS.vide.aoe, g = min(1, s.t === undefined ? 1 : s.t * 4);
          fx.decal(D.VIDE, x, z, G * 2 * g, G * 2 * g, 0, E.violet, 0.85, 1, h * 40);
          fx.sprite(x, y + 0.35, z, 4.2 * g, T.LUEUR, E.violet, 0.45, true);
          fx.sprite(x, y + 0.35, z, 2.8 * g, T.ANNEAU, p[1], 0.5, true, time * 2, 0.45);
          fx.sprite(x, y + 0.35, z, (1.75 + 0.1 * sin(time * 20)) * g, T.TROUNOIR, E.violet, 1, false);
          if (Math.random() < trace * 40) {
            const a = Math.random() * 6.28, r = G * (0.6 + Math.random() * 0.5);
            fx.part(x + sin(a) * r, 0.3 + Math.random() * 1.4, z + cos(a) * r, -sin(a) * r * 2.4 + cos(a) * 3, 0.2, -cos(a) * r * 2.4 - sin(a) * 3 + s.vz, 0.4, 0.2, 0.05, T.TRAIT, p[1], 1, true, 0, 0, 0, 0, 0.07);
          }
          break;
        }
        case 'bounce':
          putP(P('disque'), x, y, z, 0.85, 0.85, 0.85, time * 26);
          fx.seg(x - ux * 1.6, y, z - uz * 1.6, x, y, z, 0.45, T.TRAIT, CWEAPON.disques, 0.75, true);
          if (!dense) fx.sprite(x, y, z, 1, T.LUEUR, CWEAPON.disques, 0.4, true);
          break;
        default:
          if (s.w === 'arbalete') {
            putP(P('carreau'), x, y, z, 1.9, 1.9, 1.9, f, 0, 0, BLANC, 0.1);
            fx.seg(x - ux * 1.8, y, z - uz * 1.8, x - ux * 0.1, y, z - uz * 0.1, 0.18, T.TRAIT, p[0], 0.7, true);
          } else if (s.w === 'roquette') {
            putP(P('roquette'), x, y, z, 1.3, 1.3, 1.3, f, 0, time * 6);
            fx.seg(x - ux * 1.4, y, z - uz * 1.4, x - ux * 0.3, y, z - uz * 0.3, 0.55, T.TRAIT, p[0], 1, true);
            fx.sprite(x - ux * 0.5, y, z - uz * 0.5, 1, T.LUEUR, p[0], 0.65, true);
            if (Math.random() < trace * 36) fx.part(x - ux * 0.7, y, z - uz * 0.7, rnd(0.4), 0.4, rnd(0.4), 0.5, 0.28, 0.7, T.FUMEE, E.fumee, 0.42, false, 0, 1.5, rnd(3), rnd(1));
          } else if (s.w === 'givre' || s.el === 'givre') {
            fx.seg(x - ux * 0.5, y, z - uz * 0.5, x + ux * 0.35, y, z + uz * 0.35, 0.4, T.CRISTAL, p[1], 1, false);
            if (!dense) fx.sprite(x, y, z, 1.1, T.LUEUR, p[0], 0.5, true);
            fx.seg(x - ux * 1.7, y, z - uz * 1.7, x, y, z, 0.4, T.TRAIT, p[0], 0.5, true);
            if (Math.random() < trace * 8) fx.part(x, y, z, rnd(0.8), 0, rnd(0.8), 0.6, 0.24, 0.12, T.FLOCON, p[1], 0.9, true, 1.5, 0, rnd(3), rnd(4));
          } else {
            const court = s.w === 'tromblon', gr = court ? 0.7 : s.w === 'gatling' ? 1.4 : 1.2, c = s.el === 'balle' ? E.balle : p[0];
            if (!dense) fx.seg(x - ux * gr, y, z - uz * gr, x + ux * 0.2, y, z + uz * 0.2, 0.44, T.TRAIT, c, 0.85, true);
            fx.seg(x - ux * gr * 0.55, y, z - uz * gr * 0.55, x + ux * 0.12, y, z + uz * 0.12, court ? 0.22 : 0.26, T.RAYON, c, 1, false);
          }
      }
    }
    const B = sim.beams, dzs = clamp(q.z - zEscouade, -2, 2);
    zEscouade = q.z;
    for (let i = 0; i < faisceaux.length; i++) { // rayon solaire : trois épaisseurs qui pulsent
      const f = faisceaux[i], b = B[i];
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
      const k = clamp(1 - r.t / 0.42, 0, 1), c = CWEAPON.rail, dx = r.x2 - r.x1, dz = r.z2 - r.z1, l = hypot(dx, dz) || 1, n = 22, rr = 0.28 + r.t * 1.1;
      fx.seg(r.x1, 0.7, r.z1, r.x2, 0.7, r.z2, r.w * 3.4 * k, T.RAYON, c, 0.6 * k, true);
      fx.seg(r.x1, 0.7, r.z1, r.x2, 0.7, r.z2, r.w * 1.3 * (0.3 + 0.7 * k), T.RAYON, E.blanc, k, true);
      let ax = r.x1, ay = 0.7 + rr, az = r.z1;
      for (let i = 1; i <= n; i++) {
        const u = i / n, a = u * 30, nx = r.x1 + dx * u + sin(a) * rr * (dz / l), ny = 0.7 + cos(a) * rr, nz = r.z1 + dz * u - sin(a) * rr * (dx / l);
        fx.seg(ax, ay, az, nx, ny, nz, 0.13, T.RAYON, c, 0.75 * k, true);
        ax = nx;
        ay = ny;
        az = nz;
      }
    }
    for (const s of sim.eshots) { // tirs ennemis : toujours cernés de rouge pour rester lisibles
      if (s.dead) continue;
      const x = s.px + (s.x - s.px) * A, z = s.pz + (s.z - s.pz) * A, y = s.y || 0.7, f = atan2(s.x - s.px, s.z - s.pz), ux = sin(f), uz = cos(f), gros = s.boss ? 1.5 : 1;
      fx.decal(D.OMBRE, x, z, 0.8 * gros, 0.8 * gros, 0, E.noir, 0.6);
      if (s.type === 'fleche') {
        putP(P('fleche'), x, y, z, 1.6, 1.6, 1.6, f);
        fx.seg(x - ux * 1.5, y, z - uz * 1.5, x, y, z, 0.24, T.TRAIT, E.rouge, 0.95, true);
      } else if (s.type === 'epine') {
        putP(P('epine'), x, y, z, 1.35 * gros, 1.35 * gros, 1.35 * gros, f, 0, time * 9);
        fx.sprite(x, y, z, 1.4 * gros, T.LUEUR, E.rouge, 0.6, true);
      } else if (s.type === 'feu') {
        fx.sprite(x, y, z, 2, T.LUEUR, E.orange, 0.7, true);
        fx.sprite(x, y, z, 1.25, T.FEU, E.blanc, 1, false, time * 9, 1, 0.05);
        fx.seg(x - ux * 2, y, z - uz * 2, x, y, z, 0.9, T.TRAIT, E.orange, 0.8, true);
        if (Math.random() < dt * 20 * fx.budget) fx.part(x, y, z, rnd(0.6), 0.5, rnd(0.6), 0.45, 0.5, 0.9, T.FEU, E.blanc, 1, false, 0, 1, rnd(3));
      } else {
        fx.sprite(x, y, z, 1.8 * gros, T.LUEUR, E.rouge, 0.8, true);
        fx.sprite(x, y, z, 0.74 * gros, T.BULLE, BOULE, 1, false);
        fx.seg(x - ux * 1.4, y, z - uz * 1.4, x, y, z, 0.6 * gros, T.TRAIT, E.rouge, 0.7, true);
      }
    }
  }

  // ====================================================================== événements
  // Réactions de la caméra aux grands moments, dosées sur leur importance. Vues avant que foule.js et terrain.js ne traitent l'événement.
  function reagir(sim, e) {
    switch (e.e) {
      case 'porte': {
        const k = e.op === 'buff' ? 0.25 : (e.n || 0) / max(1, e.before || 1);
        if (e.good === false) secouer(0.2);
        else { zoomer(clamp(0.2 + 0.32 * k, 0, 1)); if (k > 0.8) secouer(clamp(0.12 + 0.08 * k, 0, 0.34)); }
        break;
      }
      case 'choc':
        if (e.debut) { zoomer(clamp(0.45 + e.n / 600, 0, 1)); secouer(clamp(0.26 + e.n / 900, 0, 0.55)); }
        if (e.boss) choqueT = 0.25;
        break;
      case 'barilcasse': zoomer(0.35); break;
      case 'barricade': zoomer(0.8); break;
      case 'bossrecul': saut.t = 0; zoomer(0.5); secouer(0.45); fx.smoke(e.x, 0.2, e.z, 8, 2, E.fumee, 0.5, 0.8, 2); break;
      case 'volteface': secouer(0.3); break;
      default: break;
    }
  }
  function evenements(sim, dt) {
    const q = sim.squad, EV = sim.events;
    let touches = 0;
    eclats = 0;
    for (let i = 0; i < EV.length; i++) {
      const e = EV[i];
      reagir(sim, e);
      if (foule.evenement(sim, e) || terrain.evenement(sim, e)) continue;
      switch (e.e) {
        case 'tir': { // éclairs de bouche : au premier rang, une douzaine par image au plus
          if (e.w === 'laser' && !sim.beams.length) rayonManque(sim, EV);
          if (e.w === 'flammes' || e.w === 'laser' || e.w === 'boomerang' || e.w === 'disques') break;
          const L = sim.soldiers, n = min(e.n || 1, 6, 12 - eclats), c = CWEAPON[e.w] || E.or, hx = sin(q.heading), hz = cos(q.heading), rang = min(L.length, 26), gros = e.w === 'roquette' || e.w === 'mortier' || e.w === 'rail' ? 0.95 : 0.55;
          if (e.w === 'gatling' && e.n === 2 && e.x !== q.x) { fx.part(e.x, 0.95, e.z + 0.5, 0, 0, 0, 0.05, 0.8, 0.6, T.ECLAT, c, 1, true, 0, 0, rnd(3)); break; } // tourelle posée
          for (let k = 0; k < n && rang; k++, eclats++) {
            const s = L[floor(((k + Math.random()) * rang) / n) % rang];
            fx.part(s.x + (hx * 0.55 + hz * 0.24) * q.ech, 0.55 * q.ech, s.z + (hz * 0.55 - hx * 0.24) * q.ech, 0, 0, 0, 0.06, gros, gros * 0.8, e.w === 'tesla' || e.w === 'givre' || e.w === 'vide' ? T.LUEUR : T.ECLAT, c, 1, true, 0, 0, rnd(3));
          }
          break;
        }
        case 'touche': {
          if (touches++ > 8) break;
          const p = palOf(e.el), y = e.y || 0.6;
          if (e.el === 'feu') fx.part(e.x, y, e.z, 0, 1, 0, 0.3, 0.45, 0.7, T.FEU, E.blanc, 1, false, 0, 0, rnd(3));
          else {
            fx.part(e.x, y, e.z - 0.2, 0, 0, 0, 0.09, e.crit ? 1.3 : 0.65, 0.4, e.crit ? T.ETOILE : T.LUEUR, p[1], 1, true, 0, 0, rnd(2));
            fx.sparks(e.x, y, e.z - 0.2, e.heavy || e.crit ? 4 : 2, p[0], 5, 0.12);
          }
          break;
        }
        case 'bloque':
          fx.sparks(e.x, 0.6, e.z - 0.4, 4, E.cyan, 5, 0.13);
          fx.part(e.x, 0.6, e.z - 0.45, 0, 0, 0, 0.14, 0.5, 1.2, T.ANNEAU, E.cyan, 0.9, true);
          break;
        case 'eclair':
          if (e.pts && e.pts.length > 1) fx.bolt(e.pts, e.el || 'foudre', 0.13, 0.19);
          break;
        case 'rail':
          Object.assign(rails[ri], { t: 0, x1: e.x, z1: e.z1, x2: e.x2 !== undefined ? e.x2 : e.x, z2: e.z2, w: max(0.35, (e.w || 0.55) * 0.9) });
          ri = (ri + 1) % rails.length;
          secouer(0.14);
          break;
        case 'explosion':
          if (e.el === 'percant') { // une porte de forteresse qui cède sous le bélier
            fx.smoke(e.x, 0.1, e.z, 6, 1.2, E.fumee, 0.5, 0.6, e.r);
            fx.ring(e.x, e.z, e.r, e.r * 3, E.creme, 0.9, 0.35);
            fx.stone(e.x, 0.1, e.z, 7, e.r);
            secouer(0.25);
            break;
          }
          if (sim.ult && sim.ult.active > 0 && e.big && (sim.ult.id === 'bombardement' || sim.ult.id === 'barils')) fx.part(e.x, 5, e.z, 0, -40, 0, 0.12, 0.8, 0.5, T.TRAIT, E.orV, 1, true, 0, 0, 0, 0, 0.12);
          fx.explosion(e.x, e.z, e.r || 1.5, e.el || 'explosif', !!e.big);
          secouer(e.big ? clamp(0.22 + (e.r || 1) * 0.07, 0, 0.5) : 0.1);
          break;
        case 'gelbrise':
          fx.shards(e.x, 0.4, e.z, 12, E.glace, 0.6);
          fx.part(e.x, 0.6, e.z, 0, 0, 0, 0.16, 1, 2, T.LUEUR, E.cyan, 0.8, true);
          break;
        case 'arme': {
          const c = CWEAPON[e.id] || E.or;
          fx.ring(q.x, q.z - (q.dir * q.len) / 2, 1.5, q.halfW * 2 + 7, c, 1, 0.55);
          for (let k = 0; k < 14; k++) fx.part(q.x + rnd(q.halfW), 0.4, q.z - q.dir * Math.random() * min(q.len, 8), 0, 3 + Math.random() * 2, 0, 0.6, 0.4, 0.1, T.SCINTILLE, c, 1, true, 0, 1, 0, 0, 0, Math.random() * 0.2);
          break;
        }
        case 'swap': fx.ring(q.x, q.z - q.dir * q.halfW, 1, q.halfW * 2 + 3, E.cyan, 0.7, 0.35); break;
        case 'pouvoir': {
          const c = e.id === 'clairon' ? E.or : e.id === 'ruee' ? E.cyan : E.bleu;
          fx.ring(e.x, e.z + 1.3, 1, 8, c, 0.9, 0.45);
          if (e.id === 'clairon') fx.ring(e.x, e.z + 1.8, 1, 12, c, 0.7, 0.7, 0.12);
          fx.part(e.x, 0.8, e.z, 0, 0, 0, 0.16, 2.4, 4, T.LUEUR, c, 0.7, true);
          break;
        }
        case 'ultime': ultime(sim, e); break;
        case 'or':
          foule.qs.gold += e.n || 0;
          foule.qs.gx = e.x;
          foule.qs.gz = e.z;
          if (Math.random() < 0.4) fx.part(e.x, 0.6, e.z, rnd(1.5), 4 + Math.random() * 2, rnd(1.5), 0.6, 0.28, 0.22, T.BULLE, E.or, 1, false, 12);
          break;
        case 'bossarrive':
          if (sim.boss) {
            const b = sim.boss.e;
            fx.ring(b.x, b.z, 2, 16, E.rouge, 1, 0.8);
            fx.smoke(b.x, 0.2, b.z, 10, 2.6, E.fumee, 0.5, 1.1, b.r * 2);
            fx.stone(b.x, 0.2, b.z, 14, b.r * 1.5);
          }
          secouer(0.7);
          zoomer(0.6);
          break;
        case 'bossphase':
          if (sim.boss) {
            const b = sim.boss.e;
            fx.explosion(b.x, b.z, b.r * 1.2, 'feu', true, 1);
            fx.ring(b.x, b.z, 2, 16, E.rouge, 1, 0.7);
          }
          secouer(0.6);
          break;
        case 'bossmort':
          mourant.t = 0;
          for (let k = 0; k < 9; k++) bombes.push({ t: 0.05 + k * 0.13, x: e.x + rnd(2.4), z: -Math.random() * 1.5, r: 1.2 + Math.random() * 0.7, y: 0.8 + Math.random() * 3.4 });
          fx.ring(e.x, e.z, 2, 13, E.creme, 0.6, 0.5);
          zoomer(1);
          secouer(0.8);
          break;
        case 'reveil':
          for (const a of sim.allies) if (a.type === 'squelette') {
            fx.part(a.x, 0.4, a.z, 0, 2, 0, 0.6, 0.7, 1.2, T.FUMEE, E.vert, 0.6, false, 0, 1, rnd(3));
            fx.ring(a.x, a.z, 0.3, 1.8, E.vert, 0.8, 0.4);
          }
          break;
        case 'gagne': confettis(q, 70); fx.ring(q.x, q.z, 2, 18, E.or, 1, 0.9); break;
        case 'perdu':
          fx.smoke(q.x, 0.2, q.z, 12, 2, E.sombre, 0.5, 1.4, 1.5);
          secouer(0.7);
          break;
        case 'texte':
          if (e.txt) lab.note(e.x, 2.4, e.z, 0, 0, e.txt, 0.9, lab.styleFor(e.color), 1.3);
          break;
        default: break;
      }
    }
    foule.cumuls(sim, dt);
    if (sim.phase === 'gagne' && Math.random() < dt * 3) confettis(q, 9);
  }
  const CONF = [rgb('#2f7bff'), rgb('#ffc23a'), rgb('#ffffff'), rgb('#ff4a4a'), rgb('#5fe08a')];
  function confettis(q, n) {
    const l = min(q.len, 16), zc = q.z - (q.dir * l) / 2;
    for (let k = 0; k < n * fx.budget; k++) fx.debris(q.x + rnd(5.5), 6 + Math.random() * 5, zc + rnd(3 + l / 2), rnd(2), Math.random() * 3, rnd(2), 0.16, 1.5, CONF[k % 5], 0.3, 2.4);
  }
  function ultime(sim, e) {
    const q = sim.squad, H_ = HEROES[q.heroId], c = H_ ? rgb(H_.color) : E.or;
    fx.ring(e.x, e.z, 2, 18, c, 0.7, 0.7);
    fx.part(e.x, 1, e.z, 0, 0, 0, 0.24, 3.5, 6, T.LUEUR, c, 0.6, true);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 6.28;
      fx.part(e.x + sin(a) * 1.5, 0.4, e.z + cos(a) * 1.5, sin(a) * 9, 3, cos(a) * 9, 0.6, 0.3, 0.1, T.TRAIT, c, 1, true, 3, 1.4, 0, 0, 0.08);
    }
    if (e.id === 'blizzard') for (let k = 0; k < 100 * fx.budget; k++) fx.part(rnd(sim.width * 0.7), 1 + Math.random() * 7, q.z + q.dir * (Math.random() * 34 - 2), rnd(2) + 3, -2 - Math.random() * 3, rnd(2), 1.6 + Math.random() * 1.4, 0.35 + Math.random() * 0.25, 0.3, T.FLOCON, E.glace, 0.95, true, 0, 0, rnd(3), rnd(3), 0, Math.random() * 1.4);
    secouer(0.35);
    zoomer(0.9);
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
    const t0 = performance.now();
    mesurer(t0, true);
    if (!world || level !== sim.level) setLevel(sim.level);
    dt = clamp(dt || 0, 0, 0.1);
    A = clamp(alpha === undefined ? 1 : alpha, 0, 1);
    time += dt;
    commun.uFill.value = 0.1 * nuit;
    preparer();
    cadrer(sim, dt);
    finCamera();
    const q = sim.squad, z = q.pz + (q.z - q.pz) * A, tourne = 0.5 - 0.5 * cos(cam.yaw), arriere = q.len + 9 + (sim.chaser ? 46 : 0), z0 = z - (tourne > 0.02 ? 64 : arriere), z1 = z + (tourne < 0.98 ? 64 : arriere); // bornes du champ visible
    R.A = A; R.time = time; R.dt = dt; R.ombres = ombres; R.tier = tier; R.quality = quality; R.zOmbre = z + 34;
    eclairer(cam.x * 0.5, z + (sim.chaser ? 8 : 13) * (1 - 2 * tourne), 32, sim.width * 0.5 + 5);
    if (world.update) world.update(z - tourne * 46, dt, time);
    const ec = world.eclair || 0;
    sky.material.uniforms.ecl.value = ec;
    hemi.intensity = world.hemi.intensity * gain * (1 + ec * 0.8); // éclair d'orage
    debut();
    terrain.dessinePieges(sim, z0, z1, dt);
    dessineZones(sim, dt);
    terrain.dessineOuvrages(sim, z0, z1, dt);
    terrain.dessinePortes(sim, z0, z1);
    terrain.dessineBarils(sim, z0, z1, dt);
    foule.dessineGroupes(sim, z0, z1);
    foule.dessineChaser(sim, dt);
    foule.dessineEnnemis(sim, dt, z0, z1);
    if (sim.boss && !sim.boss.e.dead) dessineBoss(sim, dt);
    foule.dessineEscouade(sim, dt);
    evenements(sim, dt);
    dessineMourant(sim, dt);
    terrain.dessinePassages(sim, dt);
    dessineTirs(sim, dt);
    foule.dessineCadavres(dt);
    stats.js += (performance.now() - t0 - stats.js) * 0.1; // temps passé en JavaScript avant l'envoi au processeur graphique
    fin(dt);
  }

  // ====================================================================== écran de menu : la troupe marche vers la caméra dans le décor du monde
  const MENU_V = 2.3, MENU_PAS = 9.5, MENU_RANGS = 24;
  function renderMenu(dt, o = {}) {
    if (lost || disposed) return;
    mesurer(performance.now());
    dt = clamp(dt || 0, 0, 0.1);
    time += dt;
    menuT += dt;
    bord = -1e9;
    A = 1;
    const w = clamp(o.world || 1, 1, WORLDS.length), key = 'm' + w;
    if (menuKey !== key) {
      installer(fauxNiveau(w));
      menuKey = key;
      menuZ = 340;
      menuT = 0;
      perf.hold = 1;
    }
    menuZ -= MENU_V * dt;
    if (menuZ < 60) menuZ = 340; // on recule dans le décor : il défile derrière la troupe
    const arme = WEAPONS[o.weaponId] ? o.weaponId : 'mousquet';
    // affiche : de face, à peine de biais, le premier rang juste au-dessus des boutons, la foule qui remplit la largeur jusque derrière le logo
    const lacet = -0.17 + 0.07 * sin(menuT * 0.16), H0 = 0.27 + 0.012 * sin(menuT * 0.21);
    cam.yaw = lacet;
    cam.z = menuZ;
    poser(sin(lacet) * 4, menuZ, lacet, H0, -0.44, (5.2 + 0.2 * sin(menuT * 0.11)) * (1 + 0.8 * (etroit() - 0.46)));
    finCamera();
    bend.uBend.value.set(0, -0.0009, -menuZ, 6);
    commun.uFill.value = 0.2;
    R.A = 1; R.time = time; R.dt = dt; R.ombres = ombres; R.tier = tier; R.quality = quality; R.zOmbre = 1e9;
    eclairer(0, menuZ + 8, 24, 13);
    if (world.update) world.update(menuZ, dt, time);
    debut();
    const pres = foule.lotSoldat(arme, 0), loin = foule.lotSoldat(arme, 1); // les premiers rangs en modèle complet, le reste en modèle moyen
    for (let r = 0, i = 0; r < MENU_RANGS; r++) { // des rangs de plus en plus larges, jusqu'aux parapets ; personne ne marche devant
      const c = min(13, 6 + floor(r * 0.7)), e = min(1.02, 0.86 + r * 0.02);
      for (let j = 0; j < c; j++, i++) {
        const h = (i * 0.618) % 1, g = (i * 0.755) % 1, u = j - (c - 1) / 2, x = u * e + (h - 0.5) * 0.2 + (r % 2 - 0.5) * 0.4, z = menuZ + r * 0.96 + u * u * 0.03 + (g - 0.5) * 0.24;
        putU(r < 7 ? pres : loin, x, 0, z, 1 + (h - 0.5) * 0.08, PI + (g - 0.5) * 0.12, time * MENU_PAS + r * 0.5 + h * 0.8, 0.72, 0, BLEU, 0);
        if (!ombres) foule.ombre(x, z, 0.36);
      }
    }
    if (Math.random() < dt * 10) fx.part(rnd(4), Math.random() * 3, menuZ + rnd(5), rnd(0.3), 0.25, rnd(0.3), 2.6, 0.12, 0.05, T.LUEUR, E.orV, 0.55, true);
    if (Math.random() < dt * 9) fx.smoke(rnd(2), 0.05, menuZ + Math.random() * 5, 1, 0.5, E.fumee, 0.22, 0.6, 0.2);
    fin(dt);
  }

  // ====================================================================== vignettes : rendu hors écran, fond transparent
  let snap = null;
  function atelier() {
    if (snap) return snap;
    const sc = new THREE.Scene(), cle = new THREE.DirectionalLight('#fff2dc', 2.9), contre = new THREE.DirectionalLight('#8fc0ff', 1.7), h = new THREE.HemisphereLight('#dfeaff', '#8d7a6a', 1.55), s2 = new THREE.Scene();
    cle.position.set(-2.2, 3.4, 3);
    contre.position.set(3, 2, -3.4);
    sc.add(cle, contre, h, cle.target, contre.target);
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, toneMapped: false,
        uniforms: { t: { value: null } },
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `uniform sampler2D t; varying vec2 u; ${ETALONNAGE}
void main(){ vec4 c = texture2D(t, u); vec3 l = clamp(etalonner(c.rgb / max(c.a, 1e-3)), 0.0, 1.0); l = mix(l * 12.92, 1.055 * pow(max(l, vec3(1e-5)), vec3(0.41666)) - 0.055, step(0.0031308, l)); gl_FragColor = vec4(l, c.a); }`,
      }),
    );
    quad.frustumCulled = false;
    s2.add(quad);
    return (snap = { sc, s2, quad, cv: document.createElement('canvas'), cam: new THREE.OrthographicCamera(), c2: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) });
  }
  // Rend `sc` depuis `ca` dans un PNG w×h. fond : couleur ou null (transparent)
  function photo(sc, ca, w, h, fond) {
    const s = atelier();
    perf.last = 0; // une vignette ne doit pas compter comme une image lente
    w = round(w);
    h = round(h);
    const k = max(w, h) <= 256 ? 2 : 1.5, A1 = new THREE.WebGLRenderTarget(round(w * k), round(h * k), { type: THREE.HalfFloatType, samples: 4, depthBuffer: true }), A2 = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false });
    const old = gl.getRenderTarget(), ca0 = gl.getClearAlpha(), cc = gl.getClearColor(_c).getHex();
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
      const g = s.cv.getContext('2d'), im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      g.putImageData(im, 0, 0);
      url = s.cv.toDataURL('image/png');
    } catch (err) { console.warn('Vignette impossible :', err && err.message); }
    gl.setRenderTarget(old);
    gl.setClearColor(cc, ca0);
    A1.dispose();
    A2.dispose();
    return url;
  }
  // Cadre serré sur une géométrie tournée de `lacet`, vue plongeante de `plongee`
  function vignette(g, prop, taille, lacet, plongee, teinte, marge = 1.1) {
    if (lost || disposed) return null;
    const s = atelier(), b = new Batch(s.sc, prop ? g : pivoter(g), prop ? mP : mU, 1, 4, 0);
    b.begin();
    if (prop) putP(b, 0, 0, 0, 1, 1, 1, -lacet, 0, 0, teinte);
    else putU(b, 0, 0, 0, 1, -lacet, 0.9, 0.42, 0, teinte, 0);
    b.end();
    const pos = g.attributes.position, cp = cos(plongee), sp = sin(plongee), cl = cos(lacet), sl = sin(lacet), c = s.cam;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), pz = pos.getZ(i), X = px * cl + pz * sl, Y = pos.getY(i) * cp - (pz * cl - px * sl) * sp;
      x0 = min(x0, X);
      x1 = max(x1, X);
      y0 = min(y0, Y);
      y1 = max(y1, Y);
    }
    const r = (max(x1 - x0, y1 - y0) / 2) * marge;
    c.left = -r;
    c.right = r;
    c.top = r;
    c.bottom = -r;
    c.near = 0.1;
    c.far = 40;
    c.position.set(0, 20 * sp, 20 * cp);
    c.rotation.set(-plongee, 0, 0);
    c.translateX((x0 + x1) / 2);
    c.translateY((y0 + y1) / 2);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    const avant = [bend.uBend.value.clone(), commun.uKey.value.clone(), commun.uFill.value, commun.uEnvHi.value.clone()];
    bend.uBend.value.set(0, 0, 0, 6);
    commun.uKey.value.set(-0.45, 0.62, 0.64).normalize();
    commun.uFill.value = 0.1;
    commun.uEnvHi.value.set(0.95, 0.97, 1);
    const url = photo(s.sc, c, taille, taille, null);
    bend.uBend.value.copy(avant[0]);
    commun.uKey.value.copy(avant[1]);
    commun.uFill.value = avant[2];
    commun.uEnvHi.value.copy(avant[3]);
    s.sc.remove(b.mesh);
    b.geo.dispose();
    return url;
  }
  const snapshotWeapon = (id, size = 160) => vignette(geoArme(id), true, size, -PI / 2 - 0.5, 0.42, BLEU, 1.08);
  const snapshotEnemy = (id, size = 160) => (BOSSES[id] ? vignette(geoBoss(id), false, size, PI - 0.5, 0.3, ROUGE) : vignette(geo('e:' + id, () => buildEnemy(id)), false, size, PI - 0.5, 0.32, TEINTE[id] || ROUGE));
  const snapshotHero = (id, size = 200) => vignette(geo('h:' + id, () => buildHero(id)), false, size, PI - 0.42, 0.2, BLEU);
  function snapshotWorld(id, w = 320, h = 200) {
    if (lost || disposed) return null;
    const avant = world, etat = { pos: camera.position.clone(), rot: camera.rotation.clone(), b: bend.uBend.value.clone(), W, H }, vis = scene.children.filter((c) => c.isMesh && c !== sky && c.visible);
    let monde = null, url = null;
    for (const c of vis) c.visible = false;
    if (avant) avant.group.visible = false;
    try {
      const z = 40;
      monde = construire(fauxNiveau(id, 200));
      scene.add(monde.group);
      appliquer(monde);
      bend.uBend.value.set(0, 0, -z, 6);
      W = w;
      H = h;
      if (monde.update) monde.update(z, 0.016, 12);
      camera.position.set(-3.4, w / h < 1 ? 13 : 7.4, -z + 11);
      camera.rotation.set(w / h < 1 ? -0.45 : -0.24, -0.24, 0);
      finCamera();
      eclairer(0, z + 14, 31, 16);
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
      url = photo(scene, camera, w, h, monde.fog.color);
    } catch (err) { console.warn('Vignette de monde impossible :', err && err.message); }
    if (monde) { scene.remove(monde.group); try { monde.dispose(); } catch { /* sans gravité */ } }
    W = etat.W;
    H = etat.H;
    if (avant) { avant.group.visible = true; appliquer(avant); }
    for (const c of vis) c.visible = true;
    bend.uBend.value.copy(etat.b);
    camera.position.copy(etat.pos);
    camera.rotation.copy(etat.rot);
    finCamera();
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
    Object.assign(perf, { t: 0, n: 0, lents: 0, bloque: true, lock: false, hold: 1 });
    appliquerPalier();
  }
  const perdu = (e) => { e.preventDefault(); lost = true; };
  const rendu = () => {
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
    if (world) { scene.remove(world.group); try { world.dispose(); } catch { /* sans gravité */ } world = null; }
    fx.dispose();
    lab.dispose();
    for (const b of batches) b.geo.dispose();
    for (const m of [mU, mP, dU, dP, sky.material]) m.dispose();
    sky.geometry.dispose();
    if (sun.shadow.map) sun.shadow.map.dispose();
    gl.dispose();
  }

  return {
    setLevel, render, renderMenu, resize, setQuality, project, screenToGround, snapshotWeapon, snapshotEnemy, snapshotHero, snapshotWorld, stats, dispose,
    setShake: (b) => { shakeOn = !!b; },
    setNumbers: (b) => { nombres = !!b; },
    get lost() { return lost; },
    _debug: { gl, scene, camera, fx, lab, cam, batches },
  };
}
