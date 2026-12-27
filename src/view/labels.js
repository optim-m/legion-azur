// Étiquettes du monde (nombres et petits textes) : quads instanciés, toujours face caméra, atlas de glyphes dessiné au démarrage.
// Un seul appel de dessin pour tous les nombres. Atlas : R = intérieur du glyphe, G = intérieur + contour, B = halo flou.
import * as THREE from 'three';
import { bend, BEND_GLSL } from './bend.js';

const AT = 1024; // côté de l'atlas
const EM_BIG = 118,
  EM_SMALL = 58; // corps de police : chiffres et signes en grand, lettres en petit
const BIG = '0123456789+−×÷?%!kM.,>=';
const SMALL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÀÂÇÉÈÊÎÔÛàâçéèêëîïôöùûœ’\'-:/()"';
export const CHEVRONS = '\u0002'; // double chevron vers le haut, dessiné à la main dans l'atlas : lab.text(…, CHEVRONS, …)
const STRIDE = 16;
const MAX_GLYPHS = 1400,
  MAX_Q = 160,
  MAX_FLOAT = 24,
  MAX_NOTE = 14;

const hex = (h) => parseInt(h.slice(1), 16);
// Styles : intérieur, contour, halo (couleur + force)
export const STYLES = {
  escouade: { fill: hex('#1c55ff'), line: hex('#ffffff'), halo: hex('#0a2a8a'), glow: 0.55 },
  rouge: { fill: hex('#e02531'), line: hex('#ffffff'), halo: hex('#4a0610'), glow: 0.5 },
  gris: { fill: hex('#8f9bac'), line: hex('#ffffff'), halo: hex('#2a3240'), glow: 0.5 },
  touchee: { fill: hex('#1c55ff'), line: hex('#ffffff'), halo: hex('#ff1f2e'), glow: 1 }, // l'armée perd des hommes : toujours bleue, cernée de rouge
  montee: { fill: hex('#1f6bff'), line: hex('#ffffff'), halo: hex('#1b7dff'), glow: 0.9 }, // l'effectif qui grimpe à une porte
  ancien: { fill: hex('#39b4ff'), line: hex('#ffffff'), halo: hex('#0b4bb8'), glow: 0.55 }, // l'effectif d'avant, sous le chevron
  chevron: { fill: hex('#8fdcff'), line: hex('#ffffff'), halo: hex('#1b7dff'), glow: 0.6 },
  horde: { fill: hex('#d81e2b'), line: hex('#ffffff'), halo: hex('#5a0610'), glow: 0.8 },
  baril: { fill: hex('#fff4cf'), line: hex('#a4561a'), halo: hex('#5a2a08'), glow: 0.6 },
  bombe: { fill: hex('#ffffff'), line: hex('#8f0f1e'), halo: hex('#3a0208'), glow: 0.6 },
  porte: { fill: hex('#ffffff'), line: hex('#1246b8'), halo: hex('#0b2c86'), glow: 0.7 },
  porteR: { fill: hex('#ffffff'), line: hex('#9c0f1f'), halo: hex('#5c0611'), glow: 0.7 },
  porteOr: { fill: hex('#ffffff'), line: hex('#a8640a'), halo: hex('#5c3300'), glow: 0.7 },
  porteV: { fill: hex('#ffffff'), line: hex('#5a1fa8'), halo: hex('#2c0a5c'), glow: 0.7 },
  gain: { fill: hex('#35d06a'), line: hex('#ffffff'), halo: hex('#0a4a22'), glow: 0.5 },
  perte: { fill: hex('#ff3b46'), line: hex('#ffffff'), halo: hex('#4a0610'), glow: 0.5 },
  or: { fill: hex('#ffc93c'), line: hex('#6b3a05'), halo: hex('#3a1e00'), glow: 0.4 },
  degat: { fill: hex('#ffffff'), line: hex('#2a3350'), halo: hex('#10162c'), glow: 0.25 },
  crit: { fill: hex('#ffdf4a'), line: hex('#a11a08'), halo: hex('#ff5a1a'), glow: 0.7 },
  texte: { fill: hex('#ffffff'), line: hex('#141a33'), halo: hex('#141a33'), glow: 0.5 },
};
const styleCache = new Map();
// Style à la volée pour l'événement « texte » (couleur libre), mis en cache.
function styleFor(color) {
  if (!color) return STYLES.texte;
  let s = styleCache.get(color);
  if (!s) {
    let c;
    try {
      c = new THREE.Color(color).getHex();
    } catch {
      c = 0xffffff;
    }
    s = { fill: c, line: 0x141a33, halo: 0x141a33, glow: 0.5 };
    styleCache.set(color, s);
  }
  return s;
}

const VERT = /* glsl */ `
precision highp float;
attribute vec4 iA, iB, iC, iD;
uniform vec2 uView; uniform float uFocal, uSplit, uEmBig, uEmSmall;
varying vec2 vUv; varying vec3 vFill, vLine, vHalo; varying float vA, vGlow, vTop, vMode;
${BEND_GLSL}
vec3 unpack(float c){ return vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0; }
void main(){
  vec4 mv = viewMatrix * vec4(bendPos(iA.xyz), 1.0);
  // iA.w : rapprochement vers la caméra, pour passer devant l'objet étiqueté sans traverser ce qui est plus proche
  float d = max(0.5, -mv.z);
  float haut = floor(iB.w), px = min(max(iB.z * uFocal / d, (iB.w - haut) * 256.0), haut); // iB.w : corps maximal, et corps minimal dans la partie décimale
  vec4 clip = projectionMatrix * mv;
  vec4 near = projectionMatrix * vec4(mv.xy, mv.z + min(iA.w, d * 0.85), 1.0);
  float em = iC.y > uSplit ? uEmSmall : uEmBig;
  vec2 q = (iC.zw - iC.xy) * ${AT}.0 / em;
  vec2 off = iB.xy + position.xy * q;
  clip.xy += off * px * 2.0 / uView * clip.w;
  clip.z = near.z / near.w * clip.w;
  gl_Position = clip;
  vec2 t = position.xy + 0.5;
  vUv = vec2(mix(iC.x, iC.z, t.x), mix(iC.w, iC.y, t.y));
  vTop = t.y;
  vFill = unpack(iD.x); vLine = unpack(iD.y); vHalo = unpack(iD.w); vMode = floor(iD.z / 1024.0); float z = iD.z - vMode * 1024.0; vA = floor(z) / 250.0; vGlow = fract(z);
}`;
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
varying vec2 vUv; varying vec3 vFill, vLine, vHalo; varying float vA, vGlow, vTop, vMode;
void main(){
  vec4 t = texture2D(uTex, vUv);
  if (vMode > 0.5) {                        // second passage : l'intérieur, par-dessus tous les contours de l'étiquette
    if (t.r < 0.01) discard;
    gl_FragColor = vec4(vFill * mix(0.84, 1.08, smoothstep(0.25, 0.7, vTop)), 1.0) * t.r * vA; return;
  }
  vec3 c = vLine;
  float halo = t.b * vGlow * (1.0 - t.g);
  float a = t.g + halo;
  if (a < 0.01) discard;
  gl_FragColor = vec4((c * t.g + vHalo * halo) * vA, a * vA);   // alpha prémultiplié
}`;

export function createLabels(scene) {
  // --- atlas
  const cv = document.createElement('canvas');
  cv.width = cv.height = AT;
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 2;
  // métriques par code de caractère : u0,v0,u1,v1, avance (em)
  const G = new Float32Array(9000 * 5);
  let split = 0.5;
  const uni = {
    uTex: { value: tex },
    uView: { value: new THREE.Vector2(390, 844) },
    uFocal: { value: 800 },
    uSplit: { value: 0.5 },
    uEmBig: { value: EM_BIG },
    uEmSmall: { value: EM_SMALL },
    uBend: bend.uBend,
  };

  function drawAtlas() {
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = c.height = AT;
      return c.getContext('2d', { willReadFrequently: true });
    };
    const a = mk(),
      b = mk(),
      h = mk();
    const fam = "'Lilita One', 'Arial Rounded MT Bold', 'Arial Black', Impact, sans-serif";
    let x = 0,
      y = 0;
    const row = (chars, em) => {
      const pad = Math.round(em * 0.2),
        H = Math.round(em * 1.32);
      for (const g of [a, b, h]) {
        g.font = `400 ${em}px ${fam}`;
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.fillStyle = '#fff';
        g.strokeStyle = '#fff';
      }
      for (const ch of chars) {
        const adv = a.measureText(ch).width,
          W = Math.ceil(adv + pad * 2);
        if (x + W > AT) {
          x = 0;
          y += H + 2;
        }
        const cx = x + pad,
          cy = y + H * 0.52;
        a.fillText(ch, cx, cy);
        b.lineWidth = em * 0.17;
        b.strokeText(ch, cx, cy);
        b.fillText(ch, cx, cy);
        h.save();
        h.beginPath();
        h.rect(x, y, W, H);
        h.clip();
        h.filter = 'none';
        // halo : contours successifs de plus en plus larges (ctx.filter absent de Safari)
        for (let i = 6; i >= 1; i--) {
          h.globalAlpha = 0.17;
          h.lineWidth = em * (0.12 + i * 0.05);
          h.strokeText(ch, cx, cy);
        }
        h.globalAlpha = 1;
        h.restore();
        const o = ch.codePointAt(0) * 5;
        G[o] = (x + 0.5) / AT;
        G[o + 1] = (y + 0.5) / AT;
        G[o + 2] = (x + W - 0.5) / AT;
        G[o + 3] = (y + H - 0.5) / AT;
        G[o + 4] = adv / em;
        x += W + 1;
      }
      x = 0;
      y += H + 2;
    };
    // Deux chevrons larges empilés, au même corps que les chiffres
    const chevrons = () => {
      const em = EM_SMALL,
        pad = Math.round(em * 0.2),
        W = Math.round(em * 1.5) + pad * 2,
        H = Math.round(em * 1.32),
        cx = x + W / 2,
        cy = y + H / 2,
        l = em * 0.75;
      if (y + H > AT) return;
      const trace = (g) => {
        g.beginPath();
        for (const o of [-0.17, 0.2]) {
          g.moveTo(cx, cy + em * (o - 0.2));
          g.lineTo(cx + l, cy + em * (o + 0.09));
          g.lineTo(cx + l, cy + em * (o + 0.25));
          g.lineTo(cx, cy + em * (o - 0.03));
          g.lineTo(cx - l, cy + em * (o + 0.25));
          g.lineTo(cx - l, cy + em * (o + 0.09));
          g.closePath();
        }
      };
      trace(a);
      a.fill();
      trace(b);
      b.lineWidth = em * 0.13;
      b.stroke();
      b.fill();
      trace(h);
      for (let i = 4; i >= 1; i--) {
        h.globalAlpha = 0.2;
        h.lineWidth = em * (0.1 + i * 0.05);
        h.stroke();
      }
      h.globalAlpha = 1;
      const o = CHEVRONS.charCodeAt(0) * 5;
      G[o] = (x + 0.5) / AT;
      G[o + 1] = (y + 0.5) / AT;
      G[o + 2] = (x + W - 0.5) / AT;
      G[o + 3] = (y + H - 0.5) / AT;
      G[o + 4] = 1.5;
      y += H + 2;
    };
    row(BIG, EM_BIG);
    split = (y - 1) / AT;
    row(SMALL, EM_SMALL);
    chevrons();
    // tuile pleine (barres de vie) : code 1
    const sx = AT - 20,
      sy = AT - 20;
    for (const g of [a, b]) {
      g.fillRect(sx, sy, 16, 16);
    }
    const s = 5;
    G[s] = (sx + 6) / AT;
    G[s + 1] = (sy + 6) / AT;
    G[s + 2] = (sx + 10) / AT;
    G[s + 3] = (sy + 10) / AT;
    G[s + 4] = 1;
    for (const c of [32, 160, 8239]) G[c * 5 + 4] = 0.26;
    const A = a.getImageData(0, 0, AT, AT),
      B = b.getImageData(0, 0, AT, AT).data,
      C = h.getImageData(0, 0, AT, AT).data,
      D = A.data;
    for (let i = 0; i < D.length; i += 4) {
      const r = D[i + 3];
      D[i] = r;
      D[i + 1] = Math.max(r, B[i + 3]);
      D[i + 2] = Math.max(B[i + 3], C[i + 3]);
      D[i + 3] = 255;
    }
    cv.getContext('2d').putImageData(A, 0, 0);
    uni.uSplit.value = split;
    tex.needsUpdate = true;
  }
  drawAtlas();
  if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
    document.fonts
      .load("64px 'Lilita One'", '0123×')
      .then(() => {
        if (!dead) drawAtlas();
      })
      .catch(() => {});
  }
  let dead = false;

  // --- maillage instancié
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const data = new Float32Array(MAX_GLYPHS * STRIDE);
  const buf = new THREE.InstancedInterleavedBuffer(data, STRIDE, 1);
  buf.setUsage(THREE.DynamicDrawUsage);
  const range = { start: 0, count: 0 };
  buf.updateRanges.push(range);
  buf.clearUpdateRanges = () => {};
  ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendEquation: THREE.AddEquation,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 50;
  scene.add(mesh);
  let n = 0;

  function glyph(code, ax, ay, az, pull, ox, oy, size, maxPx, st, alpha, mode) {
    if (n >= MAX_GLYPHS) return;
    const g = code * 5,
      o = n * STRIDE;
    data[o] = ax;
    data[o + 1] = ay;
    data[o + 2] = az;
    data[o + 3] = pull;
    data[o + 4] = ox;
    data[o + 5] = oy;
    data[o + 6] = size;
    data[o + 7] = maxPx;
    data[o + 8] = G[g];
    data[o + 9] = G[g + 1];
    data[o + 10] = G[g + 2];
    data[o + 11] = G[g + 3];
    data[o + 12] = st.fill;
    data[o + 13] = st.line;
    data[o + 14] = mode * 1024 + Math.round(Math.min(1, alpha) * 250) + Math.min(0.98, st.glow);
    data[o + 15] = st.halo;
    n++;
  }

  // --- file d'attente : chaque étiquette est triée de la plus lointaine à la plus proche avant écriture
  const Q = {
    x: new Float32Array(MAX_Q),
    y: new Float32Array(MAX_Q),
    z: new Float32Array(MAX_Q),
    v: new Float64Array(MAX_Q),
    size: new Float32Array(MAX_Q),
    a: new Float32Array(MAX_Q),
    pull: new Float32Array(MAX_Q),
    max: new Float32Array(MAX_Q),
    dx: new Float32Array(MAX_Q),
    dy: new Float32Array(MAX_Q),
    key: new Float32Array(MAX_Q),
    pre: new Uint16Array(MAX_Q),
    txt: new Array(MAX_Q).fill(null),
    st: new Array(MAX_Q).fill(null),
  };
  const order = new Uint16Array(MAX_Q);
  let q = 0,
    refZ = 0,
    sign = 1;
  const digits = new Uint16Array(24);
  // Convertit un nombre en codes de glyphes sans allocation. Au-delà de 9 999 : « 12,4k ».
  function toDigits(v, pre) {
    let k = 0,
      neg = v < 0;
    v = Math.abs(v);
    let suf = 0,
      dec = -1;
    if (v >= 1e6) {
      suf = 77;
      v = v / 1e6;
    } else if (v >= 1e4) {
      suf = 107;
      v = v / 1e3;
    }
    if (suf) {
      if (v < 100) {
        dec = Math.floor(v * 10) % 10;
      }
      v = Math.floor(v);
    } else if (v < 10 && v % 1 > 0.04) {
      dec = Math.round((v % 1) * 10);
      if (dec > 9) {
        dec = -1;
        v += 1;
      }
      v = Math.floor(v);
    } else v = Math.round(v);
    if (suf) {
      digits[k++] = suf;
    }
    if (dec > 0) {
      digits[k++] = 48 + dec;
      digits[k++] = 44;
    }
    do {
      digits[k++] = 48 + (v % 10);
      v = Math.floor(v / 10);
    } while (v > 0 && k < 16);
    if (pre) digits[k++] = pre;
    else if (neg) digits[k++] = 0x2212;
    for (let i = 0, j = k - 1; i < j; i++, j--) {
      const t = digits[i];
      digits[i] = digits[j];
      digits[j] = t;
    }
    return k;
  }
  function push(x, y, z, v, pre, txt, size, st, alpha, pull, maxPx, minPx = 0, dx = 0, dy = 0) {
    if (q >= MAX_Q || alpha <= 0.01 || size <= 0) return;
    z = -z;
    Q.x[q] = x;
    Q.y[q] = y;
    Q.z[q] = z; // z de la sim → z three
    Q.v[q] = v;
    Q.pre[q] = pre;
    Q.txt[q] = txt;
    Q.size[q] = size;
    Q.st[q] = st;
    Q.a[q] = alpha;
    Q.pull[q] = pull;
    Q.max[q] = Math.round(maxPx) + Math.min(250, minPx) / 256;
    Q.dx[q] = dx;
    Q.dy[q] = dy;
    Q.key[q] = z * sign - (pull > 20 ? -200 : 0); // les étiquettes « toujours devant » passent en dernier
    order[q] = q;
    q++;
  }
  function writeRun(i) {
    const st = Q.st[i],
      size = Q.size[i],
      txt = Q.txt[i],
      x = Q.x[i],
      y = Q.y[i],
      z = Q.z[i],
      a = Q.a[i],
      pull = Q.pull[i],
      mx = Q.max[i],
      dy = Q.dy[i];
    const track = -0.012;
    let w = 0,
      len;
    if (txt !== null) {
      len = txt.length;
      for (let k = 0; k < len; k++) w += G[txt.charCodeAt(k) * 5 + 4] + track;
    } else {
      len = toDigits(Q.v[i], Q.pre[i]);
      for (let k = 0; k < len; k++) w += G[digits[k] * 5 + 4] + track;
    }
    for (let mode = 0; mode < 2; mode++)
      for (let k = 0, ox = Q.dx[i] - w / 2; k < len; k++) {
        const c = txt !== null ? txt.charCodeAt(k) : digits[k];
        if (c >= 9000) continue;
        const adv = G[c * 5 + 4];
        if (G[c * 5 + 2] > 0) glyph(c, x, y, z, pull, ox + adv / 2, dy, size, mx, st, a, mode);
        ox += adv + track;
      }
  }

  // --- nombres flottants (dégâts) et notes (+12, −3, textes)
  const F = Array.from({ length: MAX_FLOAT }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, t: 0, v: 0, crit: false }));
  const N = Array.from({ length: MAX_NOTE }, () => ({
    on: false,
    x: 0,
    y: 0,
    z: 0,
    t: 0,
    dur: 1,
    v: 0,
    pre: 0,
    txt: null,
    size: 1,
    st: STYLES.texte,
    suit: false,
  }));
  let numbers = true,
    grosse = false,
    fi = 0,
    ni = 0;

  // barres de vie d'élites, écrites à la fin
  const bars = new Float32Array(48 * 6);
  let nb = 0;
  const BAR_BG = { fill: 0x1a0a10, line: 0x1a0a10, halo: 0, glow: 0 },
    BAR_FG = { fill: 0xff4a3c, line: 0xff4a3c, halo: 0, glow: 0 };

  return {
    mesh,
    STYLES,
    styleFor,
    begin(zRef, dirSign) {
      q = 0;
      n = 0;
      nb = 0;
      refZ = zRef;
      sign = dirSign;
    },
    // Toutes les positions sont en coordonnées sim (z vers l'avant). Nombre : prefix = code du signe (0 = aucun).
    // maxPx, minPx : corps extrêmes en px CSS ; dx, dy : décalage à l'écran en corps de l'étiquette (dy > 0 : vers le haut), pour empiler plusieurs étiquettes sur un même point.
    num(x, y, z, v, prefix, size, st, alpha = 1, pull = 0.8, maxPx = 200, minPx = 0, dx = 0, dy = 0) {
      push(x, y, z, v, prefix, null, size, st, alpha, pull, maxPx, minPx, dx, dy);
    },
    text(x, y, z, txt, size, st, alpha = 1, pull = 0.8, maxPx = 200, minPx = 0, dx = 0, dy = 0) {
      push(x, y, z, 0, 0, txt, size, st, alpha, pull, maxPx, minPx, dx, dy);
    },
    bar(x, y, z, w, k) {
      if (nb >= 48) return;
      const o = nb * 6;
      bars[o] = x;
      bars[o + 1] = y;
      bars[o + 2] = -z;
      bars[o + 3] = w;
      bars[o + 4] = Math.max(0, Math.min(1, k));
      nb++;
    },
    setNumbers(b) {
      numbers = !!b;
      if (!b) for (const f of F) f.on = false;
    },
    // Les dégâts ne s'écrivent que sur ce qui porte un gros nombre à user (boss) : sur la foule, ce serait un fouillis. Réglé par foule.js à chaque impact.
    viser(b) {
      grosse = !!b;
    },
    damage(x, y, z, v, crit) {
      if (!numbers || !grosse || !(v > 0)) return;
      // dégâts groupés : si un nombre voisin vient d'apparaître, on l'additionne
      for (let i = 0; i < MAX_FLOAT; i++) {
        const f = F[i];
        if (f.on && f.t < 0.2 && f.crit === crit && Math.abs(f.x - x) < 1.3 && Math.abs(f.z - z) < 1.5) {
          f.v += v;
          return;
        }
      }
      const f = F[fi];
      if (!crit && f.on && Math.random() < 0.6) return; // mêlée dense : on éclaircit, les critiques passent toujours
      fi = (fi + 1) % MAX_FLOAT;
      if (f.on && f.t < 0.25 && !crit) return;
      f.on = true;
      f.x = x + (Math.random() - 0.5) * 0.5;
      f.y = y;
      f.z = z;
      f.vx = (Math.random() - 0.5) * 1.6;
      f.t = 0;
      f.v = v;
      f.crit = crit;
    },
    // suit : la note reste accrochée à la troupe (z relatif à refZ, fourni à begin)
    note(x, y, z, v, prefix, txt, size, st, dur = 1.1, suit = false) {
      const f = N[ni];
      ni = (ni + 1) % MAX_NOTE;
      f.on = true;
      f.x = x;
      f.y = y;
      f.suit = suit;
      f.z = suit ? z - refZ : z;
      f.v = v;
      f.pre = prefix;
      f.txt = txt;
      f.size = size;
      f.st = st;
      f.t = 0;
      f.dur = dur;
    },
    clear() {
      for (const f of F) f.on = false;
      for (const f of N) f.on = false;
    },
    end(dt, cssW, cssH, focal) {
      for (let i = 0; i < MAX_FLOAT; i++) {
        const f = F[i];
        if (!f.on) continue;
        f.t += dt;
        const dur = f.crit ? 0.8 : 0.55,
          k = f.t / dur;
        if (k >= 1) {
          f.on = false;
          continue;
        }
        const pop = f.t < 0.08 ? 0.6 + (f.t / 0.08) * 0.6 : Math.max(1, 1.2 - (f.t - 0.08) * 2.5);
        push(
          f.x + f.vx * f.t,
          f.y + 1.9 * f.t - 1.4 * f.t * f.t,
          f.z,
          f.v,
          0,
          null,
          (f.crit ? 0.8 : 0.52) * pop,
          f.crit ? STYLES.crit : STYLES.degat,
          k > 0.65 ? (1 - k) / 0.35 : 1,
          40,
          f.crit ? 28 : 18,
        );
        if (q) Q.key[q - 1] = -1e6; // toujours derrière les effectifs
      }
      for (let i = 0; i < MAX_NOTE; i++) {
        const f = N[i];
        if (!f.on) continue;
        f.t += dt;
        const k = f.t / f.dur;
        if (k >= 1) {
          f.on = false;
          continue;
        }
        const pop = f.t < 0.14 ? 0.3 + 1.0 * (f.t / 0.14) : 1 + 0.3 * Math.exp(-(f.t - 0.14) * 9);
        push(
          f.x,
          f.y + 1.6 * (1 - Math.pow(1 - k, 2)),
          f.suit ? f.z + refZ : f.z,
          f.v,
          f.pre,
          f.txt,
          f.size * pop,
          f.st,
          k > 0.7 ? (1 - k) / 0.3 : 1,
          60,
          90,
        );
      }
      // tri par insertion (presque trié d'une image à l'autre)
      for (let i = 1; i < q; i++) {
        const v = order[i],
          kv = Q.key[v];
        let j = i - 1;
        while (j >= 0 && Q.key[order[j]] > kv) {
          order[j + 1] = order[j];
          j--;
        }
        order[j + 1] = v;
      }
      // barres d'abord : fond puis remplissage, en tuiles pleines étirées
      for (let i = 0; i < nb; i++) {
        const o = i * 6,
          w = bars[o + 3],
          h = 0.17;
        tile(bars[o], bars[o + 1], bars[o + 2], w + 0.1, h + 0.1, 0, BAR_BG, 0.85);
        tile(bars[o], bars[o + 1], bars[o + 2], w * bars[o + 4], h, (-w * (1 - bars[o + 4])) / 2, BAR_FG, 1);
      }
      for (let i = 0; i < q; i++) writeRun(order[i]);
      geo.instanceCount = n;
      mesh.visible = n > 0;
      range.count = n * STRIDE;
      if (n) buf.needsUpdate = true;
      uni.uView.value.set(cssW, cssH);
      uni.uFocal.value = focal;
    },
    get count() {
      return n;
    },
    dispose() {
      dead = true;
      geo.dispose();
      mat.dispose();
      tex.dispose();
      scene.remove(mesh);
    },
  };
  // Tuile pleine w×h unités : on triche avec un chapelet de glyphes « plein » carrés, sans nouvel attribut.
  function tile(x, y, z, w, h, dx, st, a) {
    const cell = 4 / EM_SMALL,
      m = Math.max(1, Math.ceil(w / h));
    if (w <= 0.001) return;
    const size = h / cell; // un em-tuile donne un carré de côté h
    for (let i = 0; i < m; i++) {
      const u = m === 1 ? 0 : -w / 2 + h / 2 + (w - h) * (i / (m - 1));
      glyph(1, x, y, z, 1.2, (u + dx) / size, 0, size, 4000, st, a, 1);
    }
  }
}
