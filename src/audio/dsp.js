// Synthèse par calcul direct : ici aucun WebAudio, seulement des Float32Array.
// Tout le son du jeu (effets et instruments) est « peint » une fois sur une Toile, puis rejoué en AudioBuffer.
export const SR = 44100;
const TAU = Math.PI * 2;

// ---------- Bruit blanc partagé (table de 2^17 échantillons) ----------
const NB = 1 << 17;
let _bruit = null;
export function tableBruit() {
  if (_bruit) return _bruit;
  _bruit = new Float32Array(NB);
  let s = 0x9E3779B9 | 0;
  for (let i = 0; i < NB; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; _bruit[i] = s / 2147483648; }
  return _bruit;
}
// ---------- Sinus tabulé (4096 points) ----------
const NS = 4096;
let _sinus = null;
function tableSinus() {
  if (_sinus) return _sinus;
  _sinus = new Float32Array(NS + 1);
  for (let i = 0; i <= NS; i++) _sinus[i] = Math.sin(TAU * i / NS);
  return _sinus;
}
export const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

/** Surface de travail mono : chaque méthode AJOUTE un son, `fin()` met au niveau et rend le Float32Array. */
export class Toile {
  constructor(sec, sr = SR, graine = 7) {
    this.sr = sr; this.n = Math.ceil(sec * sr); this.d = new Float32Array(this.n); this.g = (graine * 2654435761) | 1;
  }
  /** Aléa déterministe 0..1 (même son à chaque lancement). */
  alea(a = 0, b = 1) { let s = this.g; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.g = s; return a + (b - a) * ((s >>> 0) / 4294967296); }

  /** Oscillateur à glissando exponentiel f→f2 (constante tf), attaque linéaire, tenue puis chute exponentielle. */
  osc({ t = 0, d = 0.2, f = 440, f2 = f, tf = d * 0.3, a = 1, att = 0.002, tenue = 0, dec = d * 0.25, forme = 'sin', vf = 0, va = 0, ph = 0 }) {
    const { sr, d: out } = this, i0 = Math.round(t * sr), n = Math.min(this.n - i0, Math.round(d * sr));
    const kf = Math.exp(-1 / (tf * sr)), kd = Math.exp(-1 / (dec * sr)), na = Math.max(1, att * sr), nt = na + tenue * sr, nf = Math.min(n * 0.25, 0.006 * sr);
    const sin = tableSinus();
    let gl = f - f2, env = 1, p = ph, v = 0;
    const dv = vf / sr;
    for (let i = 0; i < n; i++) {
      let fi = f2 + gl; gl *= kf;
      if (va) { v += dv; if (v >= 1) v -= 1; fi *= 1 + va * sin[(v * NS) | 0]; }
      const dp = fi / sr; p += dp; if (p >= 1) p -= p | 0;
      let y;
      if (forme === 'sin') y = sin[(p * NS) | 0];
      else if (forme === 'tri') y = 4 * Math.abs(p - 0.5) - 1;
      else if (forme === 'scie') { y = 2 * p - 1; y -= blep(p, dp); }
      else { y = p < 0.5 ? 1 : -1; y += blep(p, dp) - blep(p < 0.5 ? p + 0.5 : p - 0.5, dp); } // carré
      let e = a; if (i < na) e *= i / na; else if (i > nt) { env *= kd; e *= env; }
      if (i > n - nf) e *= (n - i) / nf;
      out[i0 + i] += y * e;
    }
    return this;
  }

  /** Bruit filtré (filtre à variable d'état), fréquence glissant de f à f2. mode : 'pb' | 'ph' | 'bande'. am : modulation d'amplitude (Hz). */
  bruit({ t = 0, d = 0.2, a = 1, att = 0.001, tenue = 0, dec = d * 0.25, mode = 'bande', f = 1000, f2 = f, tf = d * 0.4, q = 0.8, am = 0, amP = 0.9, amPh = 0 }) {
    const { sr, d: out } = this, i0 = Math.round(t * sr), n = Math.min(this.n - i0, Math.round(d * sr)), b = tableBruit(), sin = tableSinus();
    const na = Math.max(1, att * sr), nt = na + tenue * sr, kd = Math.exp(-1 / (dec * sr)), nf = Math.min(n * 0.25, 0.008 * sr), kf = Math.exp(-16 / (tf * sr)), fmax = sr * 0.45;
    let j = (this.alea() * NB) | 0, s1 = 0, s2 = 0, gl = f - f2, env = 1, a1 = 0, a2 = 0, a3 = 0, pam = amPh;
    const k = 1 / q, m = mode === 'pb' ? 0 : mode === 'ph' ? 1 : 2, dam = am / sr;
    for (let i = 0; i < n; i++) {
      if ((i & 15) === 0) { const g = Math.tan(Math.PI * Math.min(fmax, Math.max(20, f2 + gl)) / sr); gl *= kf; a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
      const x = b[j = (j + 1) & (NB - 1)];
      const v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      let y = m === 0 ? v2 : m === 1 ? x - k * v1 - v2 : v1 * k;
      if (am) { pam += dam; if (pam >= 1) pam -= 1; y *= 1 - amP * (0.5 + 0.5 * sin[(pam * NS) | 0]); }
      let e = a; if (i < na) e *= i / na; else if (i > nt) { env *= kd; e *= env; }
      if (i > n - nf) e *= (n - i) / nf;
      out[i0 + i] += y * e;
    }
    return this;
  }

  /** Synthèse modale : somme de sinus amortis (bois, métal, verre, peaux). r : rapports, g : gains, d : temps de chute (s, à 1/e). */
  modes({ t = 0, f = 400, r = [1], g = [1], d = [0.1], a = 1, flou = 0 }) {
    const { sr, d: out } = this, i0 = Math.round(t * sr);
    for (let k = 0; k < r.length; k++) {
      const fr = f * r[k] * (1 + flou * (this.alea() - 0.5)), w = TAU * fr / sr; if (fr > sr * 0.45) continue;
      const dk = d[k] ?? d[d.length - 1], ro = Math.exp(-1 / (dk * sr)), n = Math.min(this.n - i0, Math.round(dk * 7 * sr));
      const c1 = 2 * ro * Math.cos(w), c2 = -ro * ro; let y1 = 0, y2 = -Math.sin(w) / ro * (a * (g[k] ?? 1)); // y[0]=0, montée naturelle
      for (let i = 0; i < n; i++) { const y = c1 * y1 + c2 * y2; y2 = y1; y1 = y; out[i0 + i] += y; }
    }
    return this;
  }

  /** Corde pincée (Karplus-Strong accordée). d : durée de chute, brill : 0 mat … 1 clair, pos : point d'attaque. */
  corde({ t = 0, f = 220, a = 1, d = 1.2, brill = 0.5, pos = 0.22, dur = 0 }) {
    const { sr, d: out } = this, i0 = Math.round(t * sr), b = tableBruit(), P = sr / f, s = 0.5 * (1 - brill);
    const L = Math.floor(P - s - 0.3), frac = P - s - L, ap = (1 - frac) / (1 + frac); // retard entier + passe-tout
    const lig = new Float32Array(L), off = (this.alea() * NB) | 0; let m = 0, lp = 0;
    const kl = 0.25 + 0.7 * brill;
    for (let i = 0; i < L; i++) { lp += kl * (b[(off + i) & (NB - 1)] - lp); lig[i] = lp; }
    const dp = Math.max(1, Math.round(L * pos)); const tmp = lig.slice();
    for (let i = 0; i < L; i++) { lig[i] = tmp[i] - tmp[(i - dp + L) % L]; m += lig[i]; } m /= L;
    let cr = 0; for (let i = 0; i < L; i++) { lig[i] -= m; cr = Math.max(cr, Math.abs(lig[i])); }
    const ga = a / (cr || 1), ro = Math.pow(0.001, 1 / (d * 2.2 * f)), n = Math.min(this.n - i0, Math.round((dur || d * 2.4) * sr)), nf = 0.02 * sr;
    let j = 0, prec = 0, ax = 0, ay = 0;
    for (let i = 0; i < n; i++) {
      const x = lig[j], y = ro * ((1 - s) * x + s * prec); prec = x;
      const z = ap * y + ax - ap * ay; ax = y; ay = z; lig[j] = z; if (++j >= L) j = 0;
      out[i0 + i] += x * ga * (i > n - nf ? (n - i) / nf : 1);
    }
    return this;
  }

  /** Modulation de fréquence : cloches, zaps, métal chantant. idx→idx2 (constante ti). */
  fm({ t = 0, d = 0.3, f = 440, f2 = f, tf = d * 0.3, r = 1.4, idx = 3, idx2 = 0, ti = d * 0.2, a = 1, att = 0.002, tenue = 0, dec = d * 0.25 }) {
    const { sr, d: out } = this, i0 = Math.round(t * sr), n = Math.min(this.n - i0, Math.round(d * sr)), sin = tableSinus();
    const kf = Math.exp(-1 / (tf * sr)), ki = Math.exp(-1 / (ti * sr)), kd = Math.exp(-1 / (dec * sr)), na = Math.max(1, att * sr), nt = na + tenue * sr, nf = Math.min(n * 0.25, 0.006 * sr);
    let gl = f - f2, gi = idx - idx2, env = 1, p = 0, q = 0;
    for (let i = 0; i < n; i++) {
      const fi = f2 + gl, I = idx2 + gi; gl *= kf; gi *= ki;
      p += fi / sr; q += fi * r / sr; if (p >= 1) p -= p | 0; if (q >= 1) q -= q | 0;
      let ph = p + I * sin[(q * NS) | 0] / TAU; ph -= Math.floor(ph);
      let e = a; if (i < na) e *= i / na; else if (i > nt) { env *= kd; e *= env; }
      if (i > n - nf) e *= (n - i) / nf;
      out[i0 + i] += sin[(ph * NS) | 0] * e;
    }
    return this;
  }

  // ---------- Traitements sur toute la toile ----------
  filtre(mode, f, q = 0.707) {
    const { sr, d: o } = this, g = Math.tan(Math.PI * Math.min(sr * 0.45, f) / sr), k = 1 / q, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2; let s1 = 0, s2 = 0;
    for (let i = 0; i < this.n; i++) {
      const x = o[i], v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      o[i] = mode === 'pb' ? v2 : mode === 'ph' ? x - k * v1 - v2 : v1 * k;
    }
    return this;
  }
  /** Bosse / creux d'égalisation : gain linéaire g autour de f. */
  bosse(f, q, g) {
    const { sr, d: o } = this, w = Math.tan(Math.PI * f / sr), k = 1 / q, a1 = 1 / (1 + w * (w + k)), a2 = w * a1, a3 = w * a2; let s1 = 0, s2 = 0;
    for (let i = 0; i < this.n; i++) { const x = o[i], v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; o[i] = x + (g - 1) * k * v1; }
    return this;
  }
  /** Saturation douce : épaissit et rend les graves audibles sur un haut-parleur de téléphone. */
  sature(k = 2) { const o = this.d; let c = 1e-6; for (let i = 0; i < this.n; i++) c = Math.max(c, Math.abs(o[i])); for (let i = 0; i < this.n; i++) o[i] = Math.tanh(o[i] / c * k); return this; }
  /** Échos discrets [[retard, gain], …]. */
  echo(prises) { const src = this.d.slice(); for (const [t, g] of prises) { const k = Math.round(t * this.sr); for (let i = k; i < this.n; i++) this.d[i] += src[i - k] * g; } return this; }
  /** Petite salle de Schroeder intégrée au son (pour les jingles et les gros impacts). */
  salle(mix = 0.25, rt = 0.9, mat = 0.35) {
    const { sr, n, d } = this, src = d.slice(), hum = new Float32Array(n);
    for (const ms of [29.7, 37.1, 41.1, 43.7]) {
      const L = Math.round(ms * sr / 1000), l = new Float32Array(L), g = Math.pow(0.001, ms / 1000 / rt); let j = 0, lp = 0;
      for (let i = 0; i < n; i++) { const y = l[j]; lp = y * (1 - mat) + lp * mat; l[j] = src[i] + lp * g; if (++j >= L) j = 0; hum[i] += y * 0.25; }
    }
    for (const ms of [5, 1.7]) {
      const L = Math.round(ms * sr / 1000), l = new Float32Array(L); let j = 0;
      for (let i = 0; i < n; i++) { const y = l[j], x = hum[i] + y * -0.7; l[j] = x; hum[i] = y + x * 0.7; if (++j >= L) j = 0; }
    }
    for (let i = 0; i < n; i++) d[i] += hum[i] * mix;
    return this;
  }
  /** Mélange un autre échantillon (Float32Array) à l'instant t, avec vitesse r. */
  colle(x, t = 0, a = 1, r = 1) {
    const i0 = Math.round(t * this.sr), m = Math.min(this.n - i0, Math.floor((x.length - 2) / r));
    for (let i = 0; i < m; i++) { const p = i * r, k = p | 0, u = p - k; this.d[i0 + i] += a * (x[k] * (1 - u) + x[k + 1] * u); }
    return this;
  }
  /** Rend le son bouclable sans clic : la queue est fondue sur le début. */
  boucle(fondu = 0.15) {
    const X = Math.round(fondu * this.sr), m = this.n - X, o = this.d.slice(0, m);
    for (let i = 0; i < X; i++) { const u = i / X; o[i] = this.d[i] * Math.sqrt(u) + this.d[m + i] * Math.sqrt(1 - u); }
    this.d = o; this.n = m; return this;
  }
  /** Mise au niveau perçu + anti-continu + fondu de fin. */
  fin(force = 0.2, fondu = 0.012) {
    const { sr, d, n } = this, k = Math.exp(-TAU * 22 / sr); let x1 = 0, y1 = 0;
    for (let i = 0; i < n; i++) { const y = d[i] - x1 + k * y1; x1 = d[i]; y1 = y; d[i] = y; }
    if (fondu) { const nf = Math.min(n, Math.round(fondu * sr)); for (let i = 0; i < nf; i++) d[n - 1 - i] *= i / nf; const na = 24; for (let i = 0; i < na && i < n; i++) d[i] *= i / na; }
    return niveau(d, sr, force);
  }
}
function blep(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }

/** Force perçue : maximum de l'efficace sur 50 ms, graves < 180 Hz atténués (oreille + petit haut-parleur). */
export function mesureForce(d, sr) {
  const k = 1 - Math.exp(-TAU * 180 / sr), W = Math.max(1, Math.round(sr * 0.05)); let lp = 0, s = 0, mx = 0, c = 0;
  for (let i = 0; i < d.length; i++) { lp += k * (d[i] - lp); const y = d[i] - lp * 0.75; s += y * y; if (++c === W) { if (s > mx) mx = s; s *= 0.5; c = W >> 1; } }
  return Math.sqrt(Math.max(mx, s) / W);
}
/** Amène d à la force voulue ; au-delà de la crête permise, arrondit au lieu d'écrêter. */
export function niveau(d, sr, force, crete = 0.94) {
  const g = force / (mesureForce(d, sr) || 1); let c = 0;
  for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i] *= g); if (v > c) c = v; }
  if (c > crete) { const s = 0.55 * crete, m = crete - s; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > s) d[i] = Math.sign(d[i]) * (s + m * Math.tanh((v - s) / m)); } }
  return d;
}

// ---------- Instruments à son tenu (cordes, cuivres, voix, vents, orgue) ----------
const NT = 2048;
/** Table d'onde : somme d'harmoniques d'amplitude spectre(n, fréquence). */
function table(f, spectre, fmax, phases) {
  const sin = tableSinus(), T = new Float32Array(NT + 1), N = Math.max(1, Math.floor(fmax / f)); let e = 0;
  for (let n = 1; n <= N; n++) {
    const a = spectre(n, n * f); if (a < 0.0004) continue; e += a * a; const p0 = (phases[n & 255] * NS) | 0, pas = n * NS / NT;
    for (let i = 0; i < NT; i++) T[i] += a * sin[(p0 + i * pas) & (NS - 1)];
  }
  const g = 1 / Math.sqrt(e / 2 || 1); for (let i = 0; i < NT; i++) T[i] *= g; T[NT] = T[0]; return T;
}
/**
 * Son tenu bouclable. o : { voix, cents, vibF, vibA (demi-tons), vibR (retard), doux, vif (spectres), eclat(t)->0..1, att,
 *   souffle:{a,f,q}, stereo, ls (début de boucle), le (fin), fondu, fmax, trem (Hz), phase (0 alignées … 1 dispersées) }
 * Rend { ch:[Float32Array…], sr, ls, le }.
 */
export function tenu(sr, f, o) {
  const voix = o.voix || 1, nc = o.stereo ? 2 : 1, ls = o.ls ?? 0.8, X = o.fondu ?? 0.3, fmax = Math.min(o.fmax || 10000, sr * 0.44);
  let le = o.le ?? 2.3, vibF = o.vibF || 5.2;
  if (voix === 1) { const k = Math.max(1, Math.round((le - ls) * vibF)); const per = Math.max(1, Math.round((k / vibF) * f)); le = ls + per / f; vibF = k / (le - ls); } // boucle exacte en phase
  const n = Math.round(le * sr), sin = tableSinus(), ch = [], T = new Toile(0.01, sr, Math.round(f * 7) + voix), ph = new Float32Array(256);
  for (let i = 0; i < 256; i++) ph[i] = T.alea() * (o.phase ?? 1);
  const A = table(f, o.doux, fmax, ph), B = o.vif ? table(f, o.vif, fmax, ph) : A, ecl = o.eclat || (() => 0.5), BL = 32;
  const E = new Float32Array(Math.ceil(n / BL) + 2); for (let i = 0; i < E.length; i++) E[i] = ecl(i * BL / sr);
  const vibA = (o.vibA ?? 0.12) * 0.0578, vibR = o.vibR ?? 0.25, na = Math.max(8, (o.att ?? 0.05) * sr);
  for (let c = 0; c < nc; c++) {
    const d = new Float32Array(n);
    for (let v = 0; v < voix; v++) {
      const ec = voix > 1 ? (v / (voix - 1) * 2 - 1) * (o.cents ?? 8) + T.alea(-1, 1) : 0, fv = f * Math.pow(2, ec / 1200), fvb = voix > 1 ? vibF * T.alea(0.86, 1.14) : vibF, ga = (voix > 2 ? 1.3 - 0.6 * Math.abs(v / (voix - 1) * 2 - 1) : 1) / Math.sqrt(voix); // la voix centrale fixe la justesse
      let p = voix > 1 ? T.alea() * NT : 0, pv = voix > 1 ? T.alea() : 0; const ret = voix > 1 ? T.alea(0, (o.att ?? 0.05) * 0.5) * sr : 0;
      for (let i = 0; i < n; i += BL) {
        const t = i / sr, prof = vibA * Math.min(1, t / vibR), inc = fv * (1 + prof * sin[((pv % 1) * NS) | 0]) * NT / sr; pv += fvb * BL / sr;
        const e0 = E[i / BL], de = (E[i / BL + 1] - e0) / BL, m = Math.min(BL, n - i);
        for (let k = 0; k < m; k++) {
          const j = p | 0, u = p - j, e = e0 + de * k, a = A[j] + u * (A[j + 1] - A[j]), b = B[j] + u * (B[j + 1] - B[j]); p += inc; if (p >= NT) p -= NT;
          const q = i + k - ret, at = q <= 0 ? 0 : q < na ? q / na : 1;
          d[i + k] += (a + e * (b - a)) * ga * at;
        }
      }
    }
    if (o.souffle) { const S = new Toile(n / sr, sr, 31 + c); S.bruit({ d: n / sr, a: o.souffle.a, att: o.souffle.att ?? 0.02, tenue: 99, mode: 'bande', f: o.souffle.f || f * 2, q: o.souffle.q || 1.2 }); if (o.souffle.pic) S.bruit({ d: 0.09, a: o.souffle.pic, att: 0.004, dec: 0.025, mode: 'bande', f: o.souffle.fpic || 2500, q: 0.7 }); for (let i = 0; i < n && i < S.n; i++) d[i] += S.d[i]; }
    if (o.trem) for (let i = 0; i < n; i++) d[i] *= 0.62 + 0.38 * sin[((i * o.trem / sr + c * 0.3) % 1 * NS) | 0];
    const nx = Math.round(X * sr), saut = Math.round((le - ls) * sr), unis = voix === 1; // fondu de bouclage
    for (let i = 0; i < nx; i++) { const u = i / nx, k = n - nx + i, w = unis ? u : Math.sin(u * Math.PI / 2), z = unis ? 1 - u : Math.cos(u * Math.PI / 2); d[k] = d[k] * z + (d[k - saut] || 0) * w; }
    ch.push(d);
  }
  // niveau commun aux deux canaux
  const g = (o.force || 0.2) / (mesureForce(ch[0], sr) || 1); let cr = 0;
  for (const d of ch) for (let i = 0; i < n; i++) { const y = Math.abs(d[i] *= g); if (y > cr) cr = y; }
  if (cr > 0.95) for (const d of ch) for (let i = 0; i < n; i++) d[i] *= 0.95 / cr;
  return { ch, sr, ls, le };
}

/** Réponse impulsionnelle stéréo d'une grande salle chaude (réverbération commune). */
export function reponseSalle(sr, dur = 1.9) {
  const n = Math.round(dur * sr), b = tableBruit(), ch = [];
  for (let c = 0; c < 2; c++) {
    const d = new Float32Array(n); let l1 = 0, l2 = 0, h = 0, j = 4099 + c * 50021; const pre = Math.round(0.012 * sr);
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, x = b[j = (j + 1) & (NB - 1)], k = 0.10 + 0.5 * Math.exp(-t * 3.2); // l'aigu s'éteint plus vite
      l1 += k * (x - l1); l2 += k * (l1 - l2); h += 0.02 * (l2 - h);
      d[i] = (l2 - h) * Math.exp(-t * 3.6) * Math.min(1, t / 0.018);
    }
    for (const [ms, g] of [[13, 0.5], [21, -0.38], [34, 0.3], [47, -0.22]]) { const i = Math.round((ms + c * 3.7) * sr / 1000); d[i] += g * 0.25; d[i + 1] += g * 0.18; }
    ch.push(d);
  }
  let e = 0; for (const d of ch) for (let i = 0; i < n; i++) e += d[i] * d[i]; const g = 1 / Math.sqrt(e / 2);
  for (const d of ch) for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, (n - i) / (0.1 * sr));
  return ch;
}
