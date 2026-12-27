// Ce qui est posé sur la route : portes, barils, muret central et flèches de choix, pièges, forteresses, autels, alliés posés.
// Panneaux, flèches, bandes et icônes passent par un seul lot instancié (« signes ») ; le reste est en accessoires instanciés.
import * as THREE from 'three';
import { Batch, T, D, rgb } from './fx.js';
import { BEND_GLSL } from './bend.js';
import { sin, cos, abs, min, max, floor, round, PI, clamp, smooth, damp, rnd, PLUS, FOIS, MOINS, DIVISE, BLEU, ROUGE, VERT, BLANC, E, PORTES, BUFFS, CWEAPON } from './commun.js';

const NAPPES = { sable: 'Ralentit', glace: 'Glissant', vent: 'Vent', poison: 'Poison' };
const VOIE = 3.72, // centre d'une voie
  H_PORTE = 2.45, // hauteur d'un panneau
  COTES = [-1, 1],
  PENCHE = 0.5; // panneaux et poteaux basculés vers l'arrière : la caméra plonge, le nombre lui fait face
// Genres de signes
const PORTE = 0,
  RIDEAU = 1,
  ICONE = 2,
  FLECHE = 3,
  TEINTE = 4,
  HACHURES = 5,
  LIGNE = 6;
// Icônes de l'atlas
const IC = { cadence: 0, degats: 1, portee: 2, bouclier: 3, arme: 4, ultime: 5, coche: 6, croix: 7, cible: 8 };

const SOMMET = /* glsl */ `
precision highp float;
uniform vec2 uFogR; attribute vec4 iA, iB, iC, iD; varying vec2 vU; varying vec4 vB, vC, vD; varying float vFog;
${BEND_GLSL}
void main(){
  vec2 c = position.xy; vec3 w = iA.xyz; vec4 mv; float g = iB.z; vU = c + 0.5; vB = iB; vC = iC; vD = iD;
  if (g < 1.5) {                                  // dressé, basculé de iA.w
    float y = vU.y * iB.y; w += vec3(c.x * iB.x, y * cos(iA.w), -y * sin(iA.w)); mv = viewMatrix * vec4(bendPos(w), 1.0);
  } else if (g < 2.5) {                           // face à la caméra
    float s = sin(iA.w), k = cos(iA.w); vec2 q = c * iB.xy; mv = viewMatrix * vec4(bendPos(w), 1.0); mv.xy += vec2(q.x * k - q.y * s, q.x * s + q.y * k); mv.xyz *= 1.0 - iB.w / max(1.0, -mv.z);
  } else {
    if (g < 3.5) {                                // flèche : ruban le long d'une courbe, de iA.xz à iD.xy
      vec2 a = iA.xz, b = iD.xy, m = vec2(b.x, mix(a.y, b.y, 0.42)), d = normalize(mix(m - a, b - m, vU.y) + vec2(0.0, -1e-4)), p = mix(mix(a, m, vU.y), mix(m, b, vU.y), vU.y); w.xz = p + vec2(-d.y, d.x) * c.x * iB.x;
    } else w.xz += vec2(c.x * iB.x, -c.y * iB.y);  // à plat
    mv = viewMatrix * vec4(bendPos(w), 1.0); mv.xyz *= 1.0 - 0.25 / max(1.0, -mv.z);
  }
  vFog = smoothstep(uFogR.x, uFogR.y, -mv.z); gl_Position = projectionMatrix * mv;
}`;
const FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime; uniform vec3 uFogC; uniform sampler2D uIcones; varying vec2 vU; varying vec4 vB, vC, vD; varying float vFog;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main(){
  int g = int(vB.z + 0.5); float t = uTime, a = 0.0, cover = 1.0, k = vB.w; vec3 c = vC.rgb, col = c; vec2 u = vU, m = u * vB.xy;
  if (g == 0) {                                   // porte. k : éclat ; iD : dissolution, genre (-1 simple, -2 cachée, 0..1 grossit), abscisse du passage, gris
    float y = u.y, ex = min(u.x, 1.0 - u.x) * vB.x, ey = min(y, 1.0 - y) * vB.y;
    vec3 bas = mix(c * mix(vec3(1.0, 1.05, 1.0), vec3(0.8, 1.32, 1.05), step(c.r, 0.3)), vec3(1.0), 0.12), haut = mix(c * 0.82, vec3(0.8, 0.9, 1.0), 0.1);
    col = mix(bas, haut, smoothstep(0.0, 0.62, y)); a = mix(0.97, 0.58, smoothstep(0.25, 1.0, y));
    float rais = vn(vec2(m.x * 1.7 + vD.z * 3.0, t * 0.5)), reflet = smoothstep(0.12, 0.0, abs(fract((m.x + m.y * 0.7) * 0.13 - t * 0.2) - 0.5));
    col += (rais - 0.4) * 0.14 * (1.0 - y) + reflet * 0.16; a += reflet * 0.08;
    float pied = smoothstep(0.2, 0.0, m.y); col = mix(col, vec3(1.0), pied * 0.75); a = max(a, pied);
    float bord = smoothstep(0.07, 0.0, ey) * 0.7; col = mix(col, vec3(1.0), bord * 0.6); a = max(a, bord * 0.75);
    if (vD.y > -0.5) {                            // elle grossit sous les tirs : cadre à crans, chevrons qui montent, jauge du prochain gain
      float v = (m.y + abs(m.x - vB.x * 0.5) * 0.5) * 1.05 - t * 1.3, f = fract(v), ch = smoothstep(0.0, 0.05, f) * smoothstep(0.46, 0.41, f); col = mix(col * mix(0.82, 1.0, ch), vec3(1.0), ch * 0.5); a = max(a, 0.62 + ch * 0.25);
      float cr = step(0.5, fract((ex < ey ? m.y : m.x) * 1.75)), l = 0.1 + 0.16 * cr, cadre = smoothstep(l + 0.03, l, min(ex, ey)); col = mix(col, vec3(1.0, 0.8, 0.22), cadre); a = max(a, cadre);
      float j = step(u.x, vD.y) * smoothstep(0.36, 0.33, m.y) * smoothstep(0.1, 0.13, m.y); col = mix(col, vec3(1.0, 1.0, 0.75), j); a = max(a, j);
    } else if (vD.y < -1.5) { float sw = vn(m * 1.2 + vec2(t * 0.4, -t * 0.5)) * 0.6 + vn(m * 2.6 - t * 0.3) * 0.4; col = mix(col, vec3(0.93, 0.78, 1.0), smoothstep(0.5, 0.72, sw) * 0.5); }
    col = mix(col, vec3(1.0), clamp(k, 0.0, 1.0) * 0.7); a = max(a, k * 0.9);
    float lum = dot(col, vec3(0.3, 0.5, 0.2)); col = mix(col, vec3(0.5, 0.54, 0.6) * (0.55 + lum * 0.6), vD.w); a *= 1.0 - 0.25 * vD.w;
    if (vD.x > 0.0) {                             // dissolution : part du point de passage et monte
      float n = vn(m * 2.6 + 7.0) * 0.6 + vn(m * 6.0) * 0.4, s = vD.x * 2.3 - abs(u.x - 0.5 - vD.z) * 0.9 - y * 0.25 - 0.1, vif = smoothstep(s + 0.3, s, n) * step(s, n); a = a * step(s, n); col = mix(col, vec3(1.0), clamp(vif + vD.x * 0.6, 0.0, 1.0)); a = max(a, vif); cover = 1.0 - 0.6 * vD.x;
    }
  } else if (g == 1) {                            // rideau d'énergie qui reste entre les poteaux pendant le passage
    float n = vn(vec2(m.x * 2.2, u.y * 1.5 - t * 3.0)); a = pow(1.0 - u.y, 2.2) * (0.35 + 0.75 * n) + smoothstep(0.1, 0.0, u.y) * 0.8; col = mix(c, vec3(1.0), 0.35 + 0.5 * k + 0.3 * smoothstep(0.3, 0.0, u.y)); cover = 0.3;
  } else if (g == 2) {                            // icône : rouge = intérieur, alpha = contour compris
    vec2 q = (vec2(mod(vD.x, 4.0), floor(vD.x / 4.0)) + vec2(u.x, 1.0 - u.y)) * 0.25; vec4 x = texture2D(uIcones, q); a = x.a; col = mix(vD.yzw, c * mix(0.82, 1.08, u.y), x.r);
  } else if (g == 3) {                            // flèche. k : vivacité
    float L = vB.y, l = u.y * L, s = abs(u.x - 0.5) * vB.x, demi = vB.x * 0.5, tete = vB.x * 0.86, h = l > L - tete ? demi * (L - l) / tete : demi * mix(0.1, 0.5, smoothstep(0.0, L - tete, l)), e = s - h, aa = fwidth(s) + 1e-4;
    a = smoothstep(aa, -aa, e); float liseret = smoothstep(-0.13 - aa, -0.13 + aa, e), onde = fract(l * 0.24 - t * 1.25), p = smoothstep(0.55, 1.0, onde) * k;
    col = mix(c * mix(0.72, 1.06, u.y), vec3(1.0), p * 0.5); col = mix(col, vec3(1.0), liseret * smoothstep(0.1, 0.5, u.y)); a *= smoothstep(0.0, 0.42, u.y);
  } else if (g == 4) {                            // teinte d'une voie. k : bande de lumière qui court ; iD.x : opacité (1 : ombre, 0 : lumière)
    vec2 b = min(u, 1.0 - u) * vB.xy; a = smoothstep(0.0, 0.3, b.x) * smoothstep(0.0, 2.4, b.y); float f = u.y - k, onde = k > 0.0 ? smoothstep(-0.34, 0.0, f) * smoothstep(0.03, 0.0, f) : 0.0; a += onde * vD.y * a; col = mix(c, vec3(1.0), onde * 0.5); cover = vD.x;
  } else if (g == 5) {                            // bande de danger : hachures, bords nets
    float e = min(min(m.x, vB.x - m.x), min(m.y, vB.y - m.y)), f = fract((m.x + m.y) * 0.72), aa = fwidth((m.x + m.y) * 0.72) + 1e-4, r = smoothstep(0.5 - aa, 0.5 + aa, f) * smoothstep(1.0, 1.0 - aa, f);
    col = mix(vec3(0.13, 0.11, 0.14), c, r); col = mix(col, c, smoothstep(0.1, 0.07, e)); a = smoothstep(0.0, 0.03, e) * 0.9;
  } else {                                        // ligne de lumière au sol
    float y = abs(u.y - 0.5) * 2.0, x = min(u.x, 1.0 - u.x) * vB.x; a = (exp(-y * y * 9.0) * 0.65 + smoothstep(0.22, 0.1, y)) * smoothstep(0.0, 0.3, x); col = mix(c, vec3(1.0), smoothstep(0.3, 0.0, y) * (0.6 + 0.4 * k)); cover = 0.55;
  }
  a = min(a, 1.0) * vC.a; if (a < 0.004) discard; col = mix(col, uFogC, vFog * cover); if (cover < 0.5) a *= 1.0 - vFog;
  gl_FragColor = vec4(min(col, vec3(1.0)) * a, a * cover);
}`;

// Atlas 4×4 des icônes : intérieur en rouge, contour en noir
function atlasIcones() {
  const C = 128, cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.width = cv.height = C * 4;
  g.lineJoin = g.lineCap = 'round';
  const poly = (P) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const etoile = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const a = (i * PI) / n - PI / 2, d = i % 2 ? r : R; return [cos(a) * d, sin(a) * d]; });
  // chaque dessin est tracé deux fois : contour large, puis intérieur ; les tracés « fins » sont des traits épais
  const plein = (P) => ({ P }), trait = (P, l) => ({ P, l }), rond = (x, y, r, l) => ({ x, y, r, l });
  const dessins = [
    [plein([[8, -46], [-26, 6], [-4, 6], [-10, 46], [28, -12], [4, -12], [18, -46]])], // cadence : éclair
    [plein([[-6, -48], [6, -48], [10, 14], [-10, 14]]), plein([[-24, 14], [24, 14], [24, 24], [-24, 24]]), plein([[-6, 24], [6, 24], [6, 46], [-6, 46]])], // dégâts : épée
    [rond(0, 0, 32, 11), rond(0, 0, 7), trait([[0, -48], [0, -22]], 10), trait([[0, 48], [0, 22]], 10), trait([[-48, 0], [-22, 0]], 10), trait([[48, 0], [22, 0]], 10)], // portée : viseur
    [plein([[0, -46], [38, -32], [36, 6], [20, 32], [0, 47], [-20, 32], [-36, 6], [-38, -32]])], // bouclier
    [plein([[-48, -14], [40, -14], [40, -2], [4, -2], [-2, 10], [-14, 10], [-22, 34], [-40, 34], [-32, 6], [-48, 2]]), plein([[14, 26], [30, 8], [46, 26], [36, 26], [36, 44], [24, 44], [24, 26]])], // arme
    [plein(etoile(5, 48, 21))], // ultime
    [trait([[-34, 4], [-10, 28], [36, -26]], 22)], // coche
    [trait([[-28, -28], [28, 28]], 22), trait([[28, -28], [-28, 28]], 22)], // croix
    [plein([[0, -40], [34, -6], [14, -6], [14, 38], [-14, 38], [-14, -6], [-34, -6]])], // cible à nourrir : flèche montante
  ];
  dessins.forEach((L, i) => {
    g.save();
    g.beginPath();
    g.rect((i % 4) * C, floor(i / 4) * C, C, C);
    g.clip();
    g.translate(((i % 4) + 0.5) * C, (floor(i / 4) + 0.5) * C);
    for (const bord of [16, 0]) {
      g.strokeStyle = g.fillStyle = bord ? '#000' : '#f00';
      for (const f of L) {
        if (f.r) { g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); }
        else if (f.l) { g.beginPath(); f.P.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); }
        else poly(f.P);
        g.lineWidth = (f.l || 0) + bord;
        if (!f.l) g.fill();
        if (g.lineWidth > 0 && (f.l || bord)) g.stroke();
      }
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const BOIS_FENDU = [0.08, 0.035, 0.015],
  NOIR_BLEU = rgb('#0a1030'),
  ROUGE_PIEGE = rgb('#f0222c'),
  POISON = rgb('#a02ff0'),
  COEUR = rgb('#ff4a6a'),
  VERT_OK = rgb('#2fd464'),
  ROUGE_NON = rgb('#ff3a44'),
  BORD_VERT = rgb('#ffffff'),
  BORD_OR = rgb('#7a4304'),
  SOL_CLAIR = rgb('#a89c86'),
  ACIER_CLAIR = rgb('#b9c3d0');
// Accessoires à construire avant qu'ils n'entrent dans le champ
const BESOINS = { fork: ['muretpointe', 'muret'], crate: ['baril', 'douve', 'cercle'], altar: ['arche'], bar: ['barricade'], barFinale: ['barricadefinale', 'courtine', 'pilier', 'tasdor'], pics: ['pic'], scie: ['scie'], marteau: ['marteau', 'rondin'], rondins: ['rondin'], laser: ['laserpoteau'], mine: ['mine'] };
const DISCRETS = ['muretpointe', 'pic', 'douve', 'cercle', 'tasdor', 'laserpoteau', 'mine']; // ombre invisible ou négligeable : un appel de dessin de moins chacun

export function creerTerrain(R) {
  const { fx, lab, S, P, putP, putU, get, lots, mk, secouer } = R;

  // ---------------------------------------------------------------- lot des signes
  const quad = new THREE.PlaneGeometry(1, 1, 1, 16);
  quad.deleteAttribute('normal');
  quad.deleteAttribute('uv');
  const matiere = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, uniforms: { ...fx.uniforms, uIcones: { value: atlasIcones() } }, vertexShader: SOMMET, fragmentShader: FRAGMENT });
  const signes = new Batch(P('poteau').mesh.parent, quad, matiere, 160, 4, 12), sg = signes.data;
  function signe(g, x, y, z, rot, w, h, k, c, a, p0 = 0, p1 = 0, p2 = 0, p3 = 0) {
    const o = a > 0.004 ? signes.next() : -1;
    if (o < 0) return;
    sg[o] = x;
    sg[o + 1] = y;
    sg[o + 2] = -z;
    sg[o + 3] = rot;
    sg[o + 4] = w;
    sg[o + 5] = h;
    sg[o + 6] = g;
    sg[o + 7] = k;
    sg[o + 8] = c[0];
    sg[o + 9] = c[1];
    sg[o + 10] = c[2];
    sg[o + 11] = a;
    sg[o + 12] = p0;
    sg[o + 13] = p1;
    sg[o + 14] = p2;
    sg[o + 15] = p3;
  }
  const icone = (i, x, y, z, t, c, bord, a = 1, pull = 0.8, rot = 0) => signe(ICONE, x, y, z, rot, t, t, pull, c, a, i, bord[0], bord[1], bord[2]);

  // ---------------------------------------------------------------- état d'image attaché aux objets de la partie (qui restent en lecture seule)
  let etats = new WeakMap(), niveau = null;
  const vu = (o) => {
    let v = etats.get(o);
    if (!v) etats.set(o, (v = { t: 0, gris: 0, fin: 0, pouls: 0, ombre: 0, eclat: 0, val: null, txt: '' }));
    return v;
  };
  const aFaire = [];
  function preparer(sim) {
    if (niveau !== sim.level) {
      niveau = sim.level;
      aFaire.length = 0;
      for (const e of niveau.entities || []) for (const n of BESOINS[e.k === 'trap' ? e.type : e.k === 'bar' && e.final ? 'barFinale' : e.k] || []) if (!aFaire.includes(n)) aFaire.push(n);
    }
    if (aFaire.length) {
      const n = aFaire.pop(), b = P(n);
      if (DISCRETS.includes(n)) b.mesh.castShadow = false;
    }
  }

  // ---------------------------------------------------------------- morceaux qui volent : douves, cercles, vantaux, pierres
  const M = Array.from({ length: 72 }, () => ({ on: false, prop: '', c: BLANC, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, r: 0, va: 0, vb: 0, vr: 0, sx: 1, sy: 1, sz: 1, bas: 0, t: 0, dur: 1 }));
  let mi = 0;
  function morceau(prop, x, y, z, vx, vy, vz, sx, sy, sz, a, vr, bas, dur, face = 0) {
    const m = M[mi];
    mi = (mi + 1) % M.length;
    Object.assign(m, { on: true, prop, x, y, z, vx, vy, vz, sx, sy, sz, a, b: face, r: 0, va: vr, vb: rnd(abs(vr) * 0.3), vr: rnd(abs(vr) * 0.4), bas, t: 0, dur });
  }
  function dessineMorceaux(dt) {
    for (const m of M) {
      if (!m.on) continue;
      m.t += dt;
      if (m.t >= m.dur) { m.on = false; continue; }
      m.vy -= 18 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      m.a += m.va * dt;
      m.b += m.vb * dt;
      m.r += m.vr * dt;
      if (m.y < m.bas && m.vy < 0) { m.y = m.bas; m.vy *= -0.32; m.vx *= 0.5; m.vz *= 0.5; m.va *= 0.35; m.vb *= 0.35; m.vr *= 0.35; }
      const k = 1 - smooth(0.72, 1, m.t / m.dur);
      putP(P(m.prop), m.x, m.y, m.z, m.sx * k, m.sy * k, m.sz * k, m.b, m.a, m.r, BLANC);
    }
  }

  // ---------------------------------------------------------------- embranchements : muret, flèches, teinte des voies
  const guide = { a: 0, k: 0, f: null }, // flèches du prochain choix
    verrou = { cote: 0, z1: 0 }; // voie prise, tant que la troupe longe le muret
  // Couleur de ce que l'on rencontre en premier : bleu pour des troupes, doré pour un baril ou un renfort, rouge pour ce qui coûte. Au joueur de calculer la suite.
  function couleurVoie(L, cache) {
    const o = L[0];
    if (cache || !o) return E.azur;
    if (o.k === 'r' || o.k === 'p' || o.k === '-' || o.k === '/' || (o.k === 't' && o.v < 0)) return E.rougeV;
    return o.k === 'b' || o.k === 'buff' ? E.or : E.azur;
  }
  function dessineVoies(sim, z0, z1, dt) {
    const q = sim.squad, L = sim.forks;
    if (q.turned) { verrou.cote = 0; guide.a = 0; return; } // volte-face : il n'y a plus de voie, la route est nue
    let suivant = null;
    verrou.cote = 0;
    for (const f of L) {
      if (!f.pris && f.z > q.z - 2 && (!suivant || f.z < suivant.z)) suivant = f;
      if (f.z1 < z0 - 2 || f.z > z1) continue;
      const v = vu(f), pris = f.pris ? (f.pris === 'D' ? 1 : -1) : q.cote && q.z > f.z - 1.4 && q.z < f.z1 ? q.cote : 0, l = f.z1 - f.z, zm = (f.z + f.z1) / 2;
      if (pris && q.z < f.z1 + 1) { verrou.cote = pris; verrou.z1 = f.z1; }
      v.ombre = damp(v.ombre, pris ? 1 : 0, 6, dt);
      if (v.ombre > 0.01) signe(TEINTE, -pris * VOIE, 0.025, zm + 1, 0, 6.5, l + 2, 0, NOIR_BLEU, 0.33 * v.ombre, 1);
      if (v.eclat > 0) { v.eclat = max(0, v.eclat - dt * 1.5); signe(TEINTE, pris * VOIE, 0.03, zm + 1, 0, 6.4, l + 2, 1.05 - v.eclat * 1.05, E.azur, 0.34 * min(1, v.eclat * 2.5), 0.4, 1.1); }
    }
    // flèches : suivent la troupe, s'effacent dès que la voie est verrouillée
    const libre = suivant && sim.phase === 'run' && !(q.cote && q.z > suivant.z - 1.4);
    if (libre && guide.a < 0.03) { guide.f = suivant; guide.k = 0; }
    const f = guide.f;
    if (!f) return;
    guide.a = damp(guide.a, libre && f === suivant ? smooth(33, 27, f.z - q.z) : 0, 9, dt);
    if (guide.a < 0.01) return;
    guide.k = damp(guide.k, clamp((q.cote || 0) * 2 + q.x / 1.1, -1, 1), 10, dt);
    const cache = sim.level.mutators.includes('masque'), x = q.px + (q.x - q.px) * R.A, z = q.pz + (q.z - q.pz) * R.A, zf = z + 9.2;
    for (const s of COTES) {
      const vif = 0.5 + 0.5 * guide.k * s, xf = s * VOIE, xd = x + s * min(q.halfW * 0.75, max(0.35, s * (xf - x) - 0.5)), zd = z + (abs(xf - xd) < 1.2 ? 1.5 : 0.35), c = couleurVoie(s < 0 ? f.G : f.D, cache);
      signe(FLECHE, xd, 0.05, zd, 0, 1.5 + 0.5 * vif, abs(xf - xd) * 0.62 + zf - zd, vif, c, guide.a * (0.5 + 0.5 * vif), xf, -zf);
      if (vif > 0.02) signe(TEINTE, xf, 0.02, (f.z + f.z1) / 2, 0, 6.4, f.z1 - f.z + 2, 0, c, 0.2 * vif * guide.a, 0.7);
    }
  }
  function dessineMurets(sim, z0, z1) {
    const b = P('muret'), p = P('muretpointe');
    for (const w of sim.walls) {
      if (w.z > z1 || w.z + w.len < z0) continue;
      const n = max(1, round((w.len - 1.45) / 1.12)), l = (w.len - 1.45) / n;
      putP(p, w.x, 0, w.z + 0.98, w.w * 1.06, w.h * 1.1, 0.98, 0, 0, 0, BLANC);
      for (let i = 0; i < n; i++) {
        const z = w.z + 1.45 + (i + 0.5) * l, h = (i * 7 + w.id) % 5;
        if (z < z0 - 1 || z > z1) continue;
        putP(b, w.x + (h - 2) * 0.012, 0, z, w.w * (0.97 + h * 0.012), w.h * (0.95 + ((i * 3 + w.id) % 4) * 0.022), l, i % 2 ? PI : 0, 0, 0, BLANC);
        if (!R.ombres && i % 2 === 0) fx.decal(D.OMBRE, w.x + 0.3, z, w.w * 2.6, 3, 0, E.noir, 0.7);
      }
    }
  }

  // ---------------------------------------------------------------- portes
  const signeOp = (op) => (op === '+' ? PLUS : op === 'x' ? FOIS : op === '-' ? MOINS : DIVISE);
  const teintePorte = (g) => (g.hidden ? PORTES.cache : g.op === 'buff' ? PORTES.buff : g.op === '-' || g.op === '/' ? PORTES.mauvais : PORTES.bon);
  const fins = Array.from({ length: 5 }, () => ({ t: 9, x: 0, z: 0, c: E.cyan })); // lignes qui s'éteignent après le dernier rang
  let fi = 0;
  // Au ras du bandeau, deux rangées se touchent à l'écran : le nombre de la plus lointaine n'apparaît que lorsqu'il a la place de se lire
  const proche = (dz) => smooth(55, 47, dz);
  // L'arche d'un autel se dresse entre la troupe et la suite : ce qui est écrit derrière elle passe devant ses poutres
  const devantArche = (sim, z) => { for (const a of sim.altars) if (!a.dead && a.z < z && a.z > sim.squad.z - 1) return 22; return 0; };
  // Le nombre quitte le panneau par le haut quand le premier rang arrive : il ne croise jamais celui de l'armée.
  function etiquette(sim, g, x, z, dz, pop, al) {
    al = min(1, al) * proche(dz);
    if (al < 0.02) return;
    const w = g.w - 0.55, m = 1 - smooth(0.6, 3.9, dz), h = H_PORTE * 0.5, y = h * cos(PENCHE) + 1.7 * m, zz = z + h * sin(PENCHE) + 1.7 * m, loin = 1 + 0.3 * smooth(16, 46, dz), avant = max(1, devantArche(sim, z));
    if (g.hidden) lab.text(x, y, zz, '?', 2.3 * pop * loin, S.porteV, al, avant, 130);
    else if (g.op === 'buff') {
      icone(IC[g.buff] ?? IC.ultime, x, y + 0.52, zz + 0.2, 1.55 * pop, BLANC, BORD_OR, al, 1);
      const t = (BUFFS[g.buff] || ['Bonus'])[0];
      lab.text(x, y - 0.62, zz - 0.3, t, min(1.15, w / (t.length * 0.52)) * pop, S.porteOr, al, avant, 64);
    } else {
      const v = sim.valeur(g), len = 1 + (v >= 1000 ? 4 : v >= 100 ? 3 : v >= 10 ? 2 : 1);
      lab.num(x, y, zz, v, signeOp(g.op), min(2.3 * loin, w / (len * 0.56)) * pop, g.op === '-' || g.op === '/' ? S.porteR : S.porte, al, avant, 130);
    }
  }
  function dessinePortes(sim, z0, z1) {
    const G = sim.gates, q = sim.squad, dt = R.dt, po = P('poteau');
    for (let i = G.length - 1; i >= 0; i--) {
      const g = G[i];
      if (g.dead) continue;
      const z = g.pz + (g.z - g.pz) * R.A, x = g.px + (g.x - g.px) * R.A;
      if (z < z0 - 1 || z > z1) continue;
      const v = vu(g), c = teintePorte(g), hit = clamp(g.hit || 0, 0, 1), dz = z - q.z, perdue = !g.ouvert && !!g.rate, ailleurs = verrou.cote && z < verrou.z1 + 1 && abs(x) > 1 && x * verrou.cote < 0;
      v.gris = damp(v.gris, perdue ? 1 : ailleurs ? 0.45 : 0, 10, dt);
      if (perdue) v.fin = min(1, v.fin + dt / 0.38);
      if (g.ouvert) v.t += dt;
      v.pouls = max(0, v.pouls - dt * 5);
      const e = g.ouvert ? Math.exp(-v.t * 6) : 0, ferme = v.fin * v.fin * (3 - 2 * v.fin), dis = g.ouvert ? clamp(v.t / 0.46, 0.001, 1) : 0, h = H_PORTE * (1 - ferme * 0.86), teinte = v.gris > 0.6 ? ACIER_CLAIR : c;
      for (const s of COTES) putP(po, x + s * (g.w / 2 - 0.12), 0, z, 1, 1 - ferme * 0.45, 1, 0, -PENCHE, 0, teinte, max(e * 0.7, hit * 0.2));
      if (dis < 1) signe(PORTE, x, 0.06, z, PENCHE, g.w - 0.36, h * (1 + 0.12 * e), max(hit * 0.35, e * 0.9, v.pouls * 0.4), c, 1 - 0.45 * ferme - (ailleurs ? 0.15 : 0), dis, g.hidden ? -2 : g.cost ? clamp(g.grow || 0, 0, 1) : -1, clamp((q.x - x) / g.w, -0.45, 0.45), v.gris);
      if (g.ouvert) { // le passage reste ouvert tant que la colonne défile
        const a = smooth(0, 0.14, v.t);
        signe(LIGNE, x, 0.05, z, 0, g.w - 0.3, 1.5 + v.pouls * 0.5, v.pouls, c, a);
        signe(RIDEAU, x, 0.05, z, PENCHE, g.w - 0.4, 1.15 + v.pouls * 0.5, v.pouls, c, a * 0.75);
        fx.decal(D.HALO, x, z, g.w * 1.3, 4.5, 0, c, 0.45 * a + 0.2 * v.pouls);
      } else fx.decal(D.HALO, x, z - 0.3, g.w * 1.25, 3.6, 0, c, 0.4 * (1 - v.gris));
      if (g.cost && !g.ouvert && !perdue) for (const s of COTES) icone(IC.cible, x + s * (g.w / 2 - 0.85), H_PORTE * 0.62 + 0.12 * sin(R.time * 6), z + 0.8, 0.85 + 0.35 * v.pouls, E.or, BORD_OR, 1 - v.gris);
      if (!g.ouvert) etiquette(sim, g, x, z, dz, 1 + hit * 0.06 + v.pouls * 0.3, perdue ? 1 - v.fin * 1.3 : smooth(0, 1.1, dz) + (ailleurs ? smooth(1.5, 5, dz) : 0));
    }
  }
  function dessinePassages(sim, dt) { // appelée après les événements : lignes qui s'éteignent, bilans, morceaux
    for (const p of fins) {
      if (p.t > 0.5) continue;
      p.t += dt;
      const k = clamp(1 - p.t / 0.5, 0, 1), po = P('poteau');
      signe(LIGNE, p.x, 0.05, p.z, 0, 5.8 * k, 1.4 * k, 1, p.c, k);
      for (const s of COTES) putP(po, p.x + s * 2.93, -2.4 * (1 - k), p.z, 1, 1, 1, 0, -PENCHE, 0, p.c);
    }
    dessineBilan(sim, dt);
    dessineRuines(sim, dt);
    dessineMorceaux(dt);
    signes.end();
  }

  // ---------------------------------------------------------------- bilan d'un choix : coche ou croix au bout du muret (l'interface dit ce que donnait l'autre côté)
  const bilan = { t: 9, x: 0, z: 0, ok: true };
  function dessineBilan(sim, dt) {
    if (bilan.t > 1.7) return;
    bilan.t += dt;
    bilan.z += max(0, sim.squad.z - sim.squad.pz) * 0.85; // le signe accompagne la troupe et ne glisse que lentement vers le bas
    const t = bilan.t, a = (1 - smooth(1.25, 1.7, t)) * smooth(0, 0.08, t), p = (t < 0.16 ? 0.4 + (t / 0.16) * 0.85 : 1 + 0.25 * Math.exp(-(t - 0.16) * 10));
    icone(bilan.ok ? IC.coche : IC.croix, bilan.x, 2, bilan.z + 1.1, 1.7 * p, bilan.ok ? VERT_OK : ROUGE_NON, BORD_VERT, a, 6);
  }

  // ---------------------------------------------------------------- barils
  function dessineContenu(c, o, x, haut, z, dt, dz) { // ce que l'on gagne flotte au-dessus, dans sa lueur
    const y = haut + 0.45 + sin(R.time * 2.4 + c.id) * 0.1, loin = 1 + 0.2 * smooth(18, 46, dz);
    if (o.t === 'arme') {
      const col = CWEAPON[o.id] || E.or, t = 3.1 * loin;
      fx.sprite(x, y + 0.45, z + 0.8, 4.8, T.LUEUR, col, 0.8, false);
      fx.sprite(x, y + 0.45, z + 0.9, 4.4, T.ETOILE, E.blanc, 0.3, true, R.time * 0.5);
      putP(get(lots.armes, o.id, mk.arme), x, y + 0.5, z, t, t, t, -PI / 2 + sin(R.time * 1.3 + c.id) * 0.35, 0.12, 0.45, BLEU, 0.06);
      if (Math.random() < dt * 6) fx.part(x + rnd(1.6), y + 0.4 + rnd(0.6), z - 0.2, 0, 0.5, 0, 0.6, 0.5, 0.1, T.SCINTILLE, E.blanc, 1, true);
    } else if (o.t === 'soldats' || o.t === 'soin') { // « +60 » entre des silhouettes qui attendent sur le baril
      const soin = o.t === 'soin';
      fx.sprite(x, y + 0.3, z + 0.8, 4.4, T.LUEUR, soin ? E.vert : E.bleu, 0.6, false);
      for (const i of [-2, -1.2, 1.2, 2]) if (soin) { if (abs(i) > 1.5) fx.sprite(x + i, y + 0.2, z, 0.9, T.COEUR, COEUR, 1, false); } else putU(get(lots.soldats, 'nu', mk.soldat), x + i, haut - 0.05 * i * i + max(0, sin(R.time * 7 + i * 2.1)) * 0.16, z, 1, PI, R.time * 3 + i, 0, 0, BLEU, 0.06);
      lab.num(x, y + 0.35, z + 0.3, o.n, PLUS, 1.5 * loin, soin ? S.gain : S.escouade, proche(dz), 2, 84);
    } else if (o.t === 'or') {
      fx.sprite(x, y + 0.5, z + 1, 4.4, T.LUEUR, E.or, 0.85, true);
      for (let i = 0; i < 5; i++) putP(P('piece'), x + (i - 2) * 0.74, y + 0.45 + 0.3 * (1 - abs(i - 2) * 0.5), z + (i % 2) * 0.2, 1.05, 1.05, 1.05, R.time * 2.4 + i * 0.7, 0, 0, BLANC, 0.05);
    } else if (o.t === 'bombe') { // mèche allumée
      const px = 0.5 + 0.5 * sin(R.time * 9);
      fx.sprite(x, haut / 2, z, haut * 2.2, T.LUEUR, E.rouge, 0.22 + px * 0.2, true);
      fx.seg(x, haut - 0.1, z, x + 0.35, haut + 0.75, z, 0.2, T.COPEAU, E.sombre, 1, false);
      fx.sprite(x + 0.35, haut + 0.8, z, 1.3 + px * 0.5, T.ETOILE, E.orV, 1, true, R.time * 3);
      if (Math.random() < dt * 24) fx.part(x + 0.35, haut + 0.8, z, rnd(2), 2.4, rnd(2), 0.35, 0.15, 0.05, T.TRAIT, E.orV, 1, true, 9, 0, 0, 0, 0.05);
    } else if (o.t === 'pouvoir') {
      fx.sprite(x, y + 0.6, z, 3.4, T.LUEUR, E.cyan, 0.7, true);
      icone(IC.cadence, x, y + 0.7, z, 2, E.cyan, NOIR_BLEU);
    } else if (o.t === 'relique') {
      fx.sprite(x, y + 0.5, z, 3.6, T.ETOILE, E.orV, 0.8, true, R.time * 0.6);
      putP(P('coffre'), x, y - 0.1, z, 1.6, 1.6, 1.6, sin(R.time) * 0.5, 0, 0, BLANC);
    }
  }
  const FISSURE = [1, 1, 1], VIDE = { t: 'or', n: 0 };
  function dessineBarils(sim, z0, z1, dt) {
    const q = sim.squad;
    for (const c of sim.crates) {
      if (c.dead) continue;
      const z = c.pz + (c.z - c.pz) * R.A;
      if (z < z0 - 2 || z > z1) continue;
      const v = vu(c), o = c.content || VIDE, bombe = o.t === 'bombe', r = c.r * 1.2, hit = clamp(c.hit || 0, 0, 1), dz = z - q.z;
      v.pouls = c.choc ? 1 : max(0, v.pouls - dt * 6); // secousse au contact
      const tremble = hit * 0.035 + v.pouls * 0.07, x = c.px + (c.x - c.px) * R.A + sin(R.time * 61) * tremble, y = r * 0.99 + abs(sin(R.time * 47)) * tremble, use = 1 - c.n / max(1, c.n0), k = smooth(0.04, 0.55, use);
      if (hit > 0.92 && Math.random() < dt * 12) fx.debris(x + rnd(c.hw * 0.8), r * 1.7, z - r * 0.7, rnd(3), 2.5 + Math.random() * 3, -1.5 - Math.random() * 2, 0.12, 2.6, E.orange, 0, 0.7);
      for (let i = 0; i < 3; i++) FISSURE[i] = 1 + (BOIS_FENDU[i] - 1) * k;
      putP(P('baril'), x, y, z, c.hw, r * (1 + hit * 0.02), r * (1 + hit * 0.02), 0, -(c.rot || 0) + sin(R.time * 53) * v.pouls * 0.03, sin(R.time * 43) * tremble * 0.12, bombe ? ROUGE : FISSURE, hit * 0.24, bombe ? 0.86 : 0);
      if (!R.ombres) fx.decal(D.OMBRE, x, z, c.hw * 2.6, r * 3, 0, E.noir, 0.9);
      const m = 1 - smooth(2.4, 6.5, dz); // au contact, le nombre remonte vers la crête : celui de l'armée passe devant
      lab.num(x, r * (1.36 + 0.5 * m), z - r * (0.68 - 0.5 * m), c.n, 0, min(2.15, (c.hw * 1.6) / ((c.n >= 1000 ? 4 : c.n >= 100 ? 3 : 2) * 0.52)) * (1 + hit * 0.07) * (1 + 0.2 * smooth(18, 46, dz)), bombe ? S.bombe : S.baril, proche(dz), max(1.4, devantArche(sim, z)), 130);
      dessineContenu(c, o, x, r * 2, z, dt, dz);
    }
  }
  function casserBaril(e) {
    const o = e.content || VIDE, r = 1.5, hw = 2.45;
    for (let i = 0; i < 18; i++) { // les douves s'ouvrent comme une corolle
      const a = (i / 18) * 2 * PI, y = r + cos(a) * r * 0.9, dy = cos(a), dz = sin(a), v = 3.2 + Math.random() * 3.4;
      morceau('douve', e.x + rnd(0.9), y, e.z + dz * r * 0.9, rnd(3.4), 3.4 + dy * 2.6 + Math.random() * 3, dz * v + 1.2, hw * (0.75 + Math.random() * 0.35), 1.15, 1.35, a, (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 7), 0.1, 0.95 + Math.random() * 0.45, rnd(0.4));
    }
    for (const s of [-1, 0, 1]) morceau('cercle', e.x + s * 1.7, r, e.z, s * 3.4 + rnd(1), 4.5 + Math.random() * 3, 1.5 + rnd(2), 1.3, r * (s ? 0.86 : 1), r * (s ? 0.86 : 1), 0, 6 + Math.random() * 5, 0.5, 1.25, rnd(0.8));
    fx.wood(e.x, 1.4, e.z, 1.7);
    fx.part(e.x, 1.5, e.z, 0, 0, 0, 0.16, 5, 8, T.ECLAT, E.creme, 0.9, true, 0, 0, rnd(3));
    fx.ring(e.x, e.z, 2, 10, E.creme, 0.9, 0.42);
    secouer(0.38);
    if (o.t === 'or') pieces(e.x, e.z, 18);
    else if (o.t === 'arme') {
      const c = CWEAPON[o.id] || E.or;
      fx.part(e.x, 3, e.z, 0, 0, 0, 0.4, 3, 8, T.ETOILE, c, 1, true, 0, 0, 0, 5);
      envoi('arme', o.id, e.x, 3.6, e.z, 0);
    } else if (o.t === 'soldats') {
      fx.ring(e.x, e.z, 1, 7, E.bleu, 1, 0.5);
      for (let i = 0; i < 5; i++) envoi('soldat', '', e.x + (i - 2) * 0.95, 3, e.z, i * 0.03);
      for (let k = 0; k < 14 * fx.budget; k++) fx.part(e.x + rnd(2.2), 0.4 + Math.random() * 2, e.z + rnd(1.2), rnd(1), 3 + Math.random() * 3, rnd(1), 0.6, 0.45, 0.1, T.SCINTILLE, E.cyan, 1, true, 0, 1);
    }
  }
  // Le contenu saute du baril jusque dans les rangs
  const envois = Array.from({ length: 10 }, () => ({ t: 9, genre: '', id: '', x: 0, y: 0, z: 0 }));
  let ei = 0;
  function envoi(genre, id, x, y, z, retard) {
    Object.assign(envois[ei], { t: -retard, genre, id, x, y, z });
    ei = (ei + 1) % envois.length;
  }
  function dessineEnvois(sim, dt) {
    const q = sim.squad;
    for (const e of envois) {
      if (e.t > 0.5) continue;
      e.t += dt;
      const k = clamp(e.t / 0.5, 0, 1), u = k * k * (3 - 2 * k), x = e.x + (q.x + (e.x - q.x) * 0.25 - e.x) * u, z = e.z + (q.z - min(1.5, q.len * 0.4) - e.z) * u, y = e.y * (1 - u) + sin(k * PI) * 1.7;
      if (e.genre === 'arme') {
        putP(get(lots.armes, e.id, mk.arme), x, y + 0.4, z, 3.3 - 1.6 * u, 3.3 - 1.6 * u, 3.3 - 1.6 * u, -PI / 2 + e.t * 12, 0, 0.4, BLEU, 0.2);
        fx.sprite(x, y + 0.4, z, 3.4 - u, T.LUEUR, CWEAPON[e.id] || E.or, 0.9, true);
      } else putU(get(lots.soldats, 'nu', mk.soldat), x, y, z, 1, PI * (1 - u), R.time * 14, 1, 0, BLEU, 0.35 * (1 - k));
    }
  }

  // ---------------------------------------------------------------- pièges
  const perte = (sim, t) => { // part réellement fauchée, équipement compris
    const v = vu(t), n = round(100 * min(0.95, t.part * sim.S.trap * sim.biteK));
    if (v.val !== n) { v.val = n; v.txt = `−${n} %`; }
    return v.txt;
  };
  function dessinePieges(sim, z0, z1, dt) { // première fonction appelée de l'image
    signes.begin();
    preparer(sim);
    dessineVoies(sim, z0, z1, dt);
    dessineMurets(sim, z0, z1);
    dessineEnvois(sim, dt);
    const q = sim.squad;
    for (const t of sim.traps) {
      const z = t.pz + (t.z - t.pz) * R.A;
      if (t.dead || z + t.l / 2 < z0 - 1 || z - t.l / 2 > z1) continue;
      const x = t.px + (t.x - t.px) * R.A, k = clamp(t.k || 0, 0, 1), s = t.id * 1.37, cx = t.amp ? t.x0 : x, cw = t.amp ? t.amp * 2 + t.w : t.w;
      if (t.part > 0) { // bande hachurée devant, part fauchée au-dessus
        const dz = z - q.z, av = t.vz ? 3.4 : t.l / 2 + 0.75;
        signe(HACHURES, cx, 0.03, z - av, 0, min(cw + 0.2, 13.9), t.vz ? 2.2 : 0.95, 0, ROUGE_PIEGE, 0.95);
        const m = 1 - smooth(1.5, 5.5, dz);
        // de loin, posé plus bas : il ne mord pas sur la rangée suivante
        lab.text(x, 2 - 1.05 * smooth(14, 30, dz) + 1.4 * m, z + 0.5 + m, perte(sim, t), 1.75 * (1 + 0.12 * smooth(16, 46, dz)), S.perte, (1 - smooth(-0.5, -3, dz)) * proche(dz), 2.5, 84);
      }
      else if (NAPPES[t.type]) { // nappe : ce qu'elle fait, en un mot
        const dz = z - t.l / 2 - q.z;
        if (t.type === 'poison') signe(HACHURES, x, 0.03, z - t.l / 2 - 0.55, 0, t.w, 0.7, 0, ROUGE_PIEGE, 0.95);
        lab.text(x, 0.5, z - t.l * 0.2, NAPPES[t.type], 1.15, S.texte, 1 - smooth(1.5, -0.5, dz), 1, 52);
      }
      dessinePiege(t, x, z, k, s, dt);
    }
  }
  function dessinePiege(t, x, z, k, s, dt) {
    switch (t.type) {
      case 'pics': {
        const n = max(3, round(t.w / 0.74)), b = P('pic');
        putP(P('dalle'), x, -0.02, z, t.w, 0.1, 1.5, 0, 0, 0, BLANC);
        for (let j = 0; j < 2; j++)
          for (let i = 0; i < n + j; i++) {
            const g = (i + j) % 2 ? 0.86 : 1.12;
            putP(b, x + ((i + 0.5 - j * 0.5) / n - 0.5) * (t.w - 0.5 + j * 0.02) , 0.04, z + (j ? 0.4 : -0.34), g, g * (1.02 + 0.22 * k), g, i * 1.3, 0, 0, BLANC);
          }
        break;
      }
      case 'scie': {
        const n = t.w > 4 ? 3 : 1, r = n > 1 ? t.w / 5.4 : t.w / 2, b = P('scie');
        if (t.amp) putP(P('dalle'), t.x0, -0.02, z, t.amp * 2 + 1.4, 0.07, 0.34, 0, 0, 0, BLANC);
        else putP(P('dalle'), x, -0.02, z, t.w, 0.08, 0.9, 0, 0, 0, BLANC);
        for (let i = 0; i < n; i++) {
          const xs = x + (i - (n - 1) / 2) * r * 1.84, sens = i % 2 ? -1 : 1;
          putP(b, xs, r * 0.34, z, r * 1.08, r * 1.08, r * 1.08, PI / 2, R.time * 13 * sens, -0.22, BLANC);
          if (Math.random() < dt * 16) fx.part(xs + rnd(r * 0.6), 0.12, z - 0.1, rnd(5), 2 + Math.random() * 3, -2 - Math.random() * 2, 0.25, 0.14, 0.04, T.TRAIT, E.orV, 1, true, 14, 0, 0, 0, 0.05);
        }
        break;
      }
      case 'marteau': {
        const n = t.w > 4 ? 2 : 1, m = 1.35, h = 3.4, po = P('poteau');
        for (const c of COTES) putP(po, x + c * (t.w / 2), 0, z, 2, h / 2.45, 2, 0, 0, 0, ROUGE);
        putP(P('rondin'), x, h, z, t.w + 0.5, 0.42, 0.42, 0, 0, 0, BLANC);
        for (let i = 0; i < n; i++) {
          const xm = x + (i - (n - 1) / 2) * t.w * 0.5, a = sin(R.time * 3.1 + s + i * PI) * 0.62;
          putP(P('marteau'), xm, h, z, m, m, m, 0, 0, a, BLANC);
          fx.decal(D.OMBRE, xm + sin(a) * 2 * m, z, 2.6, 1.8, 0, E.noir, 0.55);
        }
        break;
      }
      case 'rondins':
        putP(P('rondin'), x, 0.72, z, t.w, 1.5, 1.5, 0, -(t.ang || 0), 0, BLANC);
        if (!R.ombres) fx.decal(D.OMBRE, x, z, t.w * 1.15, 2.4, 0, E.noir, 0.8);
        if (Math.random() < dt * 22) fx.smoke(x + rnd(t.w / 2), 0.1, z + 0.4, 1, 1, E.fumee, 0.45, 0.5, 0.2);
        break;
      case 'lave':
        fx.decal(D.LAVE, x, z, t.w, t.l + 1, 0, E.orange, 1, 0.26 + 0.3 * k, s);
        fx.decal(D.HALO, x, z, t.w * 1.5, 6, 0, E.orange, 0.5);
        if (Math.random() < dt * 22) fx.part(x + rnd(t.w * 0.45), 0.1, z + rnd(t.l * 0.45), rnd(0.6), 2 + Math.random() * 2.5, rnd(0.6), 0.7, 0.24, 0.08, T.LUEUR, E.orange, 1, true, 1.5);
        if (Math.random() < dt * 16) fx.part(x + rnd(t.w * 0.42), 0.25, z + rnd(t.l * 0.4), 0, 1.6, 0, 0.5, 0.9, 1.4, T.FEU, E.blanc, 1, false, 0, 1, rnd(3), rnd(2));
        break;
      case 'laser': {
        const b = P('laserpoteau'), x1 = x - t.w / 2 + 0.2, x2 = x + t.w / 2 - 0.2, f = 0.85 + 0.15 * sin(R.time * 50);
        putP(b, x1, 0, z, 1.4, 1.4, 1.4);
        putP(b, x2, 0, z, 1.4, 1.4, 1.4);
        for (const y of [0.55, 1.38]) {
          fx.seg(x1, y, z, x2, y, z, 1 * f, T.RAYON, E.rouge, 1, true);
          fx.seg(x1, y, z, x2, y, z, 0.36, T.RAYON, E.creme, 1, true);
        }
        fx.sprite(x1 + 0.3, 1.38, z, 1.8, T.LUEUR, E.rouge, 1, true);
        fx.sprite(x2 - 0.3, 1.38, z, 1.8, T.LUEUR, E.rouge, 1, true);
        fx.decal(D.HALO, x, z, t.w * 1.2, 3.4, 0, E.rouge, 0.8);
        break;
      }
      case 'mine': {
        const f = 0.5 + 0.5 * sin(R.time * 7 + s), n = max(1, round(t.w / 1.35)), b = P('mine');
        for (let i = 0; i < n; i++) {
          const xm = x + ((i + 0.5) / n - 0.5) * t.w, zm = z + (i % 2 ? 0.42 : -0.42);
          putP(b, xm, 0, zm, 1.25, 1.4, 1.25);
          fx.sprite(xm, 0.6, zm, 0.9 + f * 0.6, T.LUEUR, E.rouge, 0.5 + f * 0.5, true);
        }
        break;
      }
      case 'trou':
        fx.decal(D.TROU, x, z, t.w, t.l, 0, E.noir, 1, 1, s, 0.02, SOL_CLAIR[0], SOL_CLAIR[1], SOL_CLAIR[2]);
        break;
      case 'poison':
        fx.decal(D.POISON, x, z, t.w, t.l, 0, POISON, 1, 1, s);
        if (Math.random() < dt * 9) fx.part(x + rnd(t.w * 0.4), 0.15, z + rnd(t.l * 0.4), rnd(0.3), 0.8, rnd(0.3), 1.2, 0.5, 1.5, T.FUMEE, POISON, 0.35, false, 0, 0.4, rnd(3), rnd(0.8));
        break;
      case 'glace':
        fx.decal(D.GLACE, x, z, t.w, t.l, 0, E.glace, 1, 1, s);
        break;
      case 'sable':
        fx.decal(D.SABLE, x, z, t.w, t.l, 0, E.or, 1, 1, s);
        break;
      case 'vent': {
        const d = t.dir || 1;
        fx.decal(D.VENT, x, z, t.w, t.l, 0, E.blanc, 0.9, d, s);
        if (Math.random() < dt * 34) fx.part(x - d * t.w * 0.5, 0.3 + Math.random() * 1.6, z + rnd(t.l / 2), d * (13 + Math.random() * 5), rnd(0.4), 0, 0.6, 0.12, 0.08, T.TRAIT, E.blanc, 0.55, true, 0, 0, 0, 0, 0.12);
        break;
      }
      default:
    }
  }

  // ---------------------------------------------------------------- portes de forteresse, autels, alliés posés
  const ruines = Array.from({ length: 4 }, () => ({ on: false, z: 0 })); // forteresses enfoncées : il en reste les piliers et l'or
  let ri = 0;
  const X_VANTAIL = 2.28, X_PILIER = 5.16, X_MUR = 7.3, X_BOUT = 9.5; // vantaux agrandis de 1,3 en largeur, 1,18 en hauteur
  function tasDor(sim, z, dt) {
    const k = 1 - smooth(-3.5, 1, sim.squad.z - z);
    if (k < 0.02) return;
    putP(P('tasdor'), 0, -0.1, z, 1.35 * (0.6 + 0.4 * k), 1.6 * k, 1.2, 0, 0, 0, BLANC);
    fx.sprite(0, 2.2, z + 1.5, 9, T.LUEUR, E.or, 0.5 * k, true);
    if (Math.random() < dt * 14) fx.part(rnd(2.6), 0.8 + Math.random() * 1.8, z - 0.6, 0, 0.3, 0, 0.6, 0.9, 0.15, T.SCINTILLE, E.orV, k, true);
  }
  function bouts(z) { for (const s of COTES) putP(P('pilier'), s * X_BOUT, 0, z, 1.25, 1.15, 1.2, 0, 0, 0, BLANC); }
  function dessineRuines(sim, dt) {
    for (const r of ruines) {
      if (!r.on) continue;
      if (r.z < sim.squad.z - sim.squad.len - 14) { r.on = false; continue; }
      bouts(r.z);
      tasDor(sim, r.z + 5, dt);
    }
  }
  function dessineOuvrages(sim, z0, z1, dt) {
    const q = sim.squad;
    for (const b of sim.barricades) {
      if (b.dead || b.z < z0 - 2 || b.z > z1 + 6) continue;
      const v = vu(b), hit = clamp(b.hit || 0, 0, 1), k = clamp(b.n / max(1, b.n0), 0, 1), dz = b.z - q.z, m = 1 - smooth(1.6, 7, dz);
      v.pouls = b.choc ? 1 : max(0, v.pouls - dt * 6);
      const x = sin(R.time * 59) * (hit * 0.02 + v.pouls * 0.06), cede = (1 - k) * 0.1 + v.pouls * 0.03 * (1 + sin(R.time * 37)); // elle plie avant de céder
      if (b.final) {
        for (const s of COTES) {
          putP(P('barricadefinale'), x + s * X_VANTAIL, 0, b.z, 1.3, 1.18, 1.1, s > 0 ? 0 : PI, -cede * s, 0, BLANC, hit * 0.2);
          putP(P('pilier'), s * X_PILIER, 0, b.z, 1, 1, 1, 0, 0, 0, BLANC, hit * 0.08);
          putP(P('courtine'), s * X_MUR, 0, b.z + 0.1, 1, 1, 1, 0, 0, 0, BLANC, hit * 0.08);
        }
        bouts(b.z);
        tasDor(sim, b.z + 5, dt);
      } else for (let i = 0; i < 4; i++) putP(P('barricade'), x + (i - 1.5) * 3.5, 0, b.z, 1, 1, 1, i < 2 ? 0 : PI, -cede * (i < 2 ? 1 : -1), 0, BLANC, hit * 0.2);
      if (!R.ombres) fx.decal(D.OMBRE, 0, b.z, sim.width * 1.3, 2.6, 0, E.noir, 0.8);
      lab.num(0, (b.final ? 1.9 : 1.25) + (b.final ? 2.7 : 2.1) * m, b.z - 0.5 + m, b.n, 0, (b.final ? 3 : 2.4) * (1 + hit * 0.07) * (1 + 0.15 * smooth(18, 46, dz)), S.bombe, 1, 2.5, 150);
      if (k < 0.6 && Math.random() < dt * 14) fx.part(rnd(5), 0.6 + Math.random() * 1.5, b.z - 0.4, 0, 1.4, 0, 0.6, 0.8, 1.4, T.FEU, E.blanc, 1, false, 0, 1, rnd(3), rnd(2));
    }
    for (const a of sim.altars) {
      if (a.dead || a.z < z0 - 2 || a.z > z1 + 6) continue;
      const w = sim.width;
      putP(P('arche'), 0, 0, a.z, w, 1, 1, 0, 0, 0, BLANC);
      fx.panel(1, 0, 0, a.z, w - 0.6, 3.6, E.or, 1);
      fx.decal(D.HALO, 0, a.z, w * 1.6, 7, 0, E.or, 0.6);
      fx.seg(0, 0, a.z, 0, 15, a.z, w * 0.9, T.RAYON, E.or, 0.2 + 0.05 * sin(R.time * 3), true);
      fx.sprite(0, 2.7, a.z, 5.5, T.ETOILE, E.orV, 0.55 + 0.2 * sin(R.time * 4), true, R.time * 0.3);
      if (Math.random() < dt * 16) fx.part(rnd(w / 2), 0.2, a.z + rnd(0.6), 0, 1.6 + Math.random() * 2, 0, 1.2, 0.28, 0.1, T.SCINTILLE, E.orV, 1, true);
    }
    for (const a of sim.allies) {
      if (a.dead) continue;
      const x = a.px + (a.x - a.px) * R.A, z = a.pz + (a.z - a.pz) * R.A;
      if (a.type === 'tourelle') {
        putP(P('tourelle'), x, 0, z, 1.4, 1.4, 1.4, a.face || 0, 0, 0, BLEU, a.t < 0.2 ? 0.8 : 0);
        fx.decal(D.AURA, x, z, 2.2, 2.2, 0, E.bleu, 0.7);
      } else if (a.type === 'leurre') {
        const f = 0.5 + 0.5 * sin(R.time * (6 + a.t * 5));
        putP(P('leurre'), x, 0, z, 1.7, 1.7, 1.7, sin(R.time * 9) * 0.25, 0, sin(R.time * 11) * 0.08, BLEU, f * 0.25);
        fx.decal(D.CERCLE, x, z, 3 + f, 3 + f, 0, E.orange, 0.6);
      } else {
        const h = (a.id * 0.618) % 1;
        putU(get(lots.ennemis, 'squelette', mk.ennemi), x, a.t < 0.4 ? -0.8 + a.t * 2 : 0, z, 1, a.face || 0, R.time * 13 + h * 6, 1, 0, VERT, max(0, 0.6 - a.t));
        if (h < 0.4) fx.sprite(x, 0.5, z, 1.4, T.LUEUR, E.vert, 0.3, true);
      }
    }
  }
  function enfoncer(sim, e) { // la porte cède : vantaux soufflés, murs qui s'écroulent
    const z = e.z;
    if (e.final) {
      for (const s of COTES) {
        morceau('barricadefinale', s * X_VANTAIL, 0.3, z, s * 2.6, 7.5, 9, 1.3, 1.18, 1.1, 0, -s * 3.4, 0.15, 1.5, s > 0 ? 0 : PI);
        morceau('courtine', s * X_MUR, 0, z + 0.1, s * 1.2, 1.5, 3, 1, 1, 1, 0, -1.5, -1.6, 1.1);
        morceau('pilier', s * X_PILIER, 0, z, s * 1.6, 2.5, 2.6, 1, 1, 1, 0, -1.7, -1.4, 1.2);
      }
      Object.assign(ruines[ri], { on: true, z });
      ri = (ri + 1) % ruines.length;
      fx.explosion(0, z, 4, 'explosif', true);
      for (const s of COTES) fx.explosion(s * 4.6, z + 0.5, 2.4, 'explosif', false);
      for (let k = -2; k <= 2; k++) fx.stone(k * 2.9, 0.6, z, 9, 1.2);
      fx.ring(0, z, 4, 26, E.or, 1, 0.8);
      pieces(0, z + 4, 40);
      secouer(1);
    } else {
      for (let i = 0; i < 4; i++) morceau('barricade', (i - 1.5) * 3.5, 0.2, z, (i - 1.5) * 1.9, 5 + Math.random() * 3, 7 + Math.random() * 3, 1, 1, 1, 0, (i < 2 ? -1 : 1) * (3 + Math.random() * 3), 0.15, 1.3, i < 2 ? 0 : PI);
      for (let k = -2; k <= 2; k++) fx.wood(k * 2.7, 1, z, 1.1);
      fx.explosion(sim.squad.x, z, 2.6, 'explosif', true);
      secouer(0.75);
    }
  }

  function pieces(x, z, n) {
    for (let k = 0; k < n * fx.budget; k++) fx.debris(x + rnd(1.2), 1, z + rnd(0.6), rnd(4.5), 4 + Math.random() * 6, rnd(4), 0.2, 0.3, E.or, 0.25, 1.2);
    for (let k = 0; k < 8; k++) fx.part(x + rnd(1.4), 0.6 + Math.random() * 1.4, z, 0, 1.5, 0, 0.6, 0.6, 0.1, T.SCINTILLE, E.orV, 1, true, 0, 0, 0, 0, 0, Math.random() * 0.3);
  }

  function raz() {
    etats = new WeakMap();
    niveau = null;
    aFaire.length = 0;
    guide.a = 0;
    guide.f = null;
    bilan.t = 9;
    for (const m of M) m.on = false;
    for (const p of fins) p.t = 9;
    for (const e of envois) e.t = 9;
    for (const r of ruines) r.on = false;
    signes.begin();
    signes.end();
  }

  // Événements qui concernent ce qui est posé sur la route. Renvoie true si l'événement est entièrement traité.
  const trouver = (L, id) => { for (const o of L) if (o.id === id) return o; return null; };
  function evenement(sim, e) {
    switch (e.e) {
      case 'porte': {
        const c = e.op === 'buff' ? E.orV : e.good === false ? E.rouge : E.cyan;
        for (let k = 0; k < 22 * fx.budget; k++) fx.part(e.x + rnd(2.8), 0.2 + Math.random() * 2, e.z + 0.3, rnd(0.8), 2.4 + Math.random() * 3.4, 1.5 + rnd(1), 0.45 + Math.random() * 0.25, 0.42, 0.08, k % 3 ? T.LUEUR : T.SCINTILLE, k % 3 ? c : E.blanc, 0.95, true, 0, 1.5);
        fx.part(sim.squad.x, 1, e.z, 0, 0, 0, 0.14, 4, 6.5, T.LUEUR, c, 0.7, true);
        if (e.good === false) secouer(0.2);
        return true;
      }
      case 'passe': {
        const g = trouver(sim.gates, e.id);
        if (g) vu(g).pouls = 1;
        if (Math.random() < 0.7 * fx.budget) fx.part(e.x + rnd(0.5), 0.25, e.z + 0.2, 0, 2.2, 0, 0.42, 0.24, 0.05, T.LUEUR, e.ton === 2 ? E.orV : e.ton === 3 ? E.rouge : E.cyan, 0.85, true);
        return true;
      }
      case 'portefin':
        Object.assign(fins[fi], { t: 0, x: e.x, z: e.z, c: e.ton === 2 ? PORTES.buff : e.ton === 3 ? PORTES.mauvais : PORTES.bon });
        fi = (fi + 1) % fins.length;
        return true;
      case 'portegrandit': {
        const g = trouver(sim.gates, e.id);
        if (g) vu(g).pouls = 1;
        fx.part(e.x + rnd(2), 1.6, e.z + 0.6, 0, 2.2, 0, 0.34, 0.6, 0.85, T.CHEVRON, E.orV, 0.95, true);
        return true;
      }
      case 'heurt':
        for (let k = 0; k < 9 * fx.budget; k++) fx.debris(e.x + rnd(2), 0.8 + Math.random() * 1.6, e.z - 1.3, rnd(3.5), 2.5 + Math.random() * 3.5, -1 - Math.random() * 3, 0.13, 2.4, e.porte ? E.sombre : E.orange, 0, 0.8);
        fx.smoke(e.x, 0.3, e.z - 1.2, 5, 1.6, E.fumee, 0.5, 0.6, 1.6);
        secouer(0.32);
        return true;
      case 'barilcasse':
        casserBaril(e);
        return true;
      case 'barricade':
        enfoncer(sim, e);
        return true;
      case 'choix':
        for (const f of sim.forks) if (f.pris && !f.fini) vu(f).eclat = 1;
        return false;
      case 'bilan':
        // sur la moitié de route que la troupe laisse libre
        Object.assign(bilan, { t: 0, x: abs(e.x) > 1 ? (e.x > 0 ? -3.1 : 3.1) : e.cote === 'D' ? -3.1 : 3.1, z: e.z - 4, ok: e.bon || e.egal });
        return false;
      default:
        return false;
    }
  }
  return { evenement, raz, dessinePortes, dessinePassages, dessineBarils, dessinePieges, dessineOuvrages, pieces };
}
