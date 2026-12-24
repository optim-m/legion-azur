// Orchestre du jeu : instruments accordés (rendus par zones de hauteur) et percussions.
// Chaque instrument rend { ch:[Float32Array…], sr, ls?, le? } ; ls/le = boucle de tenue en secondes.
import { Toile, tenu, hz, SR } from './dsp.js';
const GR = 32000; // suffisant pour les timbres sombres : moins de mémoire et de calcul
const lg = Math.log2;
const pic = (f, c, w, g) => { const x = lg(f / c) / w; return g * Math.exp(-x * x); }; // formant
const pente = (f, fc, o) => 1 / (1 + Math.pow(f / fc, o)); // passe-bas doux
const mono = (d, sr = SR) => ({ ch: [d], sr });

// ---------- Spectres ----------
const S = {
  cordesDoux: (n, f) => Math.pow(n, -1.25) * (0.5 + pic(f, 290, 0.5, 0.9) + pic(f, 560, 0.4, 0.6) + pic(f, 1150, 0.5, 0.6) + pic(f, 2600, 0.5, 0.4)) * pente(f, 3600, 2.2),
  cordesVif: (n, f) => Math.pow(n, -0.95) * (0.45 + pic(f, 300, 0.5, 0.7) + pic(f, 1100, 0.5, 0.8) + pic(f, 2900, 0.6, 1.9)) * pente(f, 7200, 2.8),
  cuivreDoux: (n, f) => Math.pow(n, -0.7) * (0.6 + pic(f, 620, 0.7, 0.8)) * pente(f, 1250, 2.4),
  cuivreVif: (n, f) => Math.pow(n, -0.35) * (0.5 + pic(f, 900, 0.8, 0.5) + pic(f, 1900, 0.7, 0.8)) * pente(f, 5000, 3),
  tromboneVif: (n, f) => Math.pow(n, -0.35) * (0.5 + pic(f, 520, 0.7, 0.6) + pic(f, 1500, 0.8, 0.9)) * pente(f, 3900, 2.8),
  corDoux: (n, f) => Math.pow(n, -1.1) * (0.7 + pic(f, 420, 0.6, 0.6)) * pente(f, 700, 2.8),
  corVif: (n, f) => Math.pow(n, -0.75) * (0.6 + pic(f, 480, 0.7, 0.7) + pic(f, 1300, 0.6, 0.35)) * pente(f, 2500, 2.8),
  voixA: (n, f) => Math.pow(n, -0.9) * (0.10 + pic(f, 760, 0.28, 1.5) + pic(f, 1180, 0.2, 1.0) + pic(f, 2850, 0.18, 0.7) + pic(f, 3900, 0.2, 0.45) + pic(f, 260, 0.8, 0.45)) * pente(f, 7000, 4),
  voixO: (n, f) => Math.pow(n, -1.0) * (0.08 + pic(f, 430, 0.32, 1.5) + pic(f, 820, 0.22, 0.7) + pic(f, 2700, 0.15, 0.10) + pic(f, 240, 0.8, 0.6)) * pente(f, 3600, 4),
  flute: (n) => [0, 1, 0.42, 0.2, 0.07, 0.035, 0.015][n] || 0,
  fluteVif: (n) => [0, 1, 0.6, 0.34, 0.14, 0.08, 0.04, 0.02][n] || 0,
  hautbois: (n, f) => Math.pow(n, -0.25) * (0.16 + pic(f, 1150, 0.42, 1.1) + pic(f, 2900, 0.35, 0.55)) * pente(f, 5200, 3.5),
  basson: (n, f) => Math.pow(n, -0.35) * (0.15 + pic(f, 470, 0.4, 1.3) + pic(f, 1150, 0.35, 0.45)) * pente(f, 2600, 3),
  clarinette: (n, f) => (n & 1 ? 1 : 0.16) * Math.pow(n, -0.75) * pente(f, 2600, 2.4),
  orgue: (n) => ({ 1: 1, 2: 0.8, 3: 0.45, 4: 0.55, 6: 0.28, 8: 0.32, 12: 0.12, 16: 0.12 })[n] || 0,
  synthDoux: (n, f) => Math.pow(n, -1) * pente(f, 800, 3),
  synthVif: (n, f) => Math.pow(n, -0.9) * (1 + pic(f, 1500, 0.5, 1.2)) * pente(f, 4200, 3),
  basseVif: (n, f) => Math.pow(n, -0.8) * (1 + pic(f, 800, 0.7, 1.1)) * pente(f, 3000, 2.8),
  basseDoux: (n, f) => Math.pow(n, -1.1) * pente(f, 420, 2.5),
};
// Enveloppes de brillance : attaque franche puis tenue
const cuivre = (t) => t < 0.05 ? t / 0.05 * 0.95 : 0.55 + 0.4 * Math.exp(-(t - 0.05) / 0.16);
const lent = (v, tau) => (t) => v * (1 - Math.exp(-t / tau));
const chute = (v, tau, reste = 0) => (t) => reste + (v - reste) * Math.exp(-t / tau);

/** Rend un son tenu puis le fait mourir : pour les attaques courtes (staccato). */
function court(sr, f, o, dur, dec) {
  const s = tenu(sr, f, { ...o, ls: 0.02, le: Math.max(dur + 0.05, 0.1), fondu: 0.01, stereo: false }), d = s.ch[0], n = Math.min(d.length, Math.round(dur * sr)), t0 = (o.tenue ?? 0.05) * sr, k = Math.exp(-1 / (dec * sr));
  const r = d.slice(0, n); let e = 1; for (let i = 0; i < n; i++) { if (i > t0) e *= k; r[i] *= e * Math.min(1, (n - i) / (0.01 * sr)); }
  return r;
}
const lame = (midi, sr, sec, r, g, d, opt = {}) => { // lames, cloches
  const f = hz(midi), k = Math.pow(2, (72 - midi) / 24); // les graves résonnent plus longtemps
  const T = new Toile(sec, sr, midi).modes({ f, r, g, d: d.map((x) => x * k) });
  if (opt.choc) T.modes({ f: opt.choc, r: [1, 2.3], g: [opt.chocA ?? 0.3, 0.12], d: [0.008, 0.005] }).bruit({ d: 0.03, a: (opt.chocA ?? 0.3) * 0.5, dec: 0.004, f: opt.choc * 1.5 });
  return mono(T.fin(0.2, 0.05), sr);
};

/** pas : écart entre zones (demi-tons) · rel : relâchement (s) · v : gain propre */
export const INSTRUMENTS = {
  // --- Nappes (stéréo) ---
  cordes: { pas: 5, rel: 0.28, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 5, cents: 13, vibA: 0.16, att: 0.22, doux: S.cordesDoux, vif: S.cordesVif, eclat: lent(0.55, 0.5), stereo: true, ls: 0.75, le: 2.35, fondu: 0.35 }) },
  tremolo: { pas: 5, rel: 0.25, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 5, cents: 14, vibA: 0.1, att: 0.15, doux: S.cordesDoux, vif: S.cordesVif, eclat: lent(0.7, 0.3), stereo: true, trem: 11.5, ls: 0.6, le: 2.165, fondu: 0.2 }) },
  choeur: { pas: 4, rel: 0.35, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 5, cents: 17, vibF: 5.0, vibA: 0.32, vibR: 0.4, att: 0.2, doux: S.voixO, vif: S.voixA, eclat: lent(0.85, 0.25), stereo: true, ls: 0.8, le: 2.5, fondu: 0.35, souffle: { a: 0.035, f: 2600, q: 0.7, att: 0.2 } }) },
  orgue: { pas: 6, rel: 0.12, v: 0.9, rendre: (m) => tenu(GR, hz(m), { voix: 3, cents: 5, vibA: 0.03, att: 0.018, doux: S.orgue, stereo: true, ls: 0.5, le: 1.9, fondu: 0.35, souffle: { a: 0.02, f: 2200, pic: 0.25, fpic: hz(m) * 3 } }) },
  // --- Voix et cuivres mélodiques ---
  trompette: { pas: 4, rel: 0.07, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 2, cents: 5, vibA: 0.14, vibR: 0.45, att: 0.022, doux: S.cuivreDoux, vif: S.cuivreVif, eclat: cuivre, phase: 0.15, ls: 0.6, le: 1.7, fondu: 0.3 }) },
  cor: { pas: 5, rel: 0.12, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 3, cents: 7, vibA: 0.08, att: 0.045, doux: S.corDoux, vif: S.corVif, eclat: (t) => 0.8 * cuivre(t * 0.7), phase: 0.2, ls: 0.6, le: 1.9, fondu: 0.35 }) },
  trombones: { pas: 5, rel: 0.09, v: 0.86, rendre: (m) => tenu(GR, hz(m), { voix: 3, cents: 8, vibA: 0.05, att: 0.03, doux: S.corDoux, vif: S.tromboneVif, eclat: cuivre, phase: 0.12, ls: 0.6, le: 1.8, fondu: 0.35 }) },
  violons: { pas: 4, rel: 0.12, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 5, cents: 10, vibF: 5.6, vibA: 0.2, vibR: 0.3, att: 0.07, doux: S.cordesDoux, vif: S.cordesVif, eclat: lent(0.85, 0.09), ls: 0.6, le: 1.9, fondu: 0.35 }) },
  soprano: { pas: 4, rel: 0.2, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 3, cents: 7, vibF: 5.3, vibA: 0.32, vibR: 0.35, att: 0.09, doux: S.voixO, vif: S.voixA, eclat: lent(0.95, 0.15), ls: 0.7, le: 2.1, fondu: 0.35, souffle: { a: 0.03, f: 3000, q: 0.7 } }) },
  flute: { pas: 4, rel: 0.07, v: 1, rendre: (m) => tenu(SR, hz(m), { voix: 1, vibF: 5.1, vibA: 0.16, vibR: 0.4, att: 0.035, doux: S.flute, vif: S.fluteVif, eclat: chute(0.9, 0.12, 0.35), ls: 0.6, le: 1.6, fondu: 0.1, souffle: { a: 0.11, f: hz(m) * 2, q: 0.9, pic: 0.35, fpic: hz(m) * 2.2 } }) },
  hautbois: { pas: 4, rel: 0.06, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 1, vibF: 5.4, vibA: 0.18, vibR: 0.35, att: 0.025, doux: S.hautbois, vif: S.hautbois, phase: 0.4, ls: 0.6, le: 1.6, fondu: 0.1, souffle: { a: 0.02, f: 2400 } }) },
  basson: { pas: 4, rel: 0.05, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 1, vibA: 0.1, vibR: 0.35, att: 0.018, doux: S.basson, phase: 0.4, ls: 0.5, le: 1.4, fondu: 0.1, souffle: { a: 0.02, f: 900, pic: 0.15, fpic: 1100 } }) },
  clarinette: { pas: 4, rel: 0.06, v: 1, rendre: (m) => tenu(GR, hz(m), { voix: 1, vibA: 0.06, vibR: 0.4, att: 0.025, doux: S.clarinette, phase: 0.3, ls: 0.5, le: 1.4, fondu: 0.1, souffle: { a: 0.025, f: 1800 } }) },
  acier: { pas: 5, rel: 0.06, v: 0.9, rendre: (m) => tenu(GR, hz(m), { voix: 5, cents: 16, vibA: 0.1, vibR: 0.3, att: 0.006, doux: S.synthDoux, vif: S.synthVif, eclat: chute(1, 0.16, 0.45), ls: 0.6, le: 1.8, fondu: 0.35 }) },
  // --- Attaques courtes ---
  spiccato: { pas: 4, rel: 0.05, v: 1, rendre: (m) => mono(new Toile(0.36, GR, m).colle(court(GR, hz(m), { voix: 5, cents: 14, vibA: 0, att: 0.012, doux: S.cordesDoux, vif: S.cordesVif, eclat: chute(1, 0.09, 0.3), tenue: 0.05 }, 0.34, 0.075)).bruit({ d: 0.05, a: 0.4, dec: 0.012, f: 1900, q: 0.6 }).fin(0.2), GR) },
  chant: { pas: 4, rel: 0.05, v: 1, rendre: (m) => mono(new Toile(0.42, GR, m).colle(court(GR, hz(m), { voix: 5, cents: 16, vibA: 0.08, att: 0.018, doux: S.voixO, vif: S.voixA, eclat: chute(1, 0.2, 0.5), tenue: 0.11 }, 0.4, 0.07)).bruit({ d: 0.05, a: 0.35, dec: 0.014, f: 1500, q: 0.6 }).fin(0.2), GR) },
  eclat: { pas: 4, rel: 0.06, v: 0.8, rendre: (m) => { // accord de cuivres (quinte + octave) en un seul échantillon
    const T = new Toile(0.62, GR, m), o = { voix: 3, cents: 9, vibA: 0, att: 0.014, doux: S.corDoux, vif: S.tromboneVif, eclat: cuivre, phase: 0.12, tenue: 0.12 };
    T.colle(court(GR, hz(m), o, 0.6, 0.12)).colle(court(GR, hz(m + 7), o, 0.6, 0.11), 0, 0.7).colle(court(GR, hz(m + 12), o, 0.6, 0.1), 0, 0.6);
    return mono(T.fin(0.2), GR); } },
  basse: { pas: 5, rel: 0.05, v: 0.74, rendre: (m) => mono(new Toile(1.3, GR, m).corde({ f: hz(m), d: 1.6, brill: 0.42, pos: 0.18, dur: 1.28 }).osc({ d: 1.0, f: hz(m), a: 0.5, dec: 0.32, att: 0.006 }).bruit({ d: 0.03, a: 0.5, dec: 0.006, f: 1300 }).sature(1.7).fin(0.2, 0.08), GR) },
  violoncelles: { pas: 5, rel: 0.09, v: 0.72, rendre: (m) => tenu(GR, hz(m), { voix: 4, cents: 9, vibA: 0.08, att: 0.03, doux: S.cordesDoux, vif: S.cordesVif, eclat: chute(0.95, 0.12, 0.4), ls: 0.6, le: 1.9, fondu: 0.35 }) },
  machine: { pas: 5, rel: 0.04, v: 0.62, rendre: (m) => mono(new Toile(0.5, GR, m).colle(court(GR, hz(m), { voix: 3, cents: 11, vibA: 0, att: 0.003, doux: S.basseDoux, vif: S.basseVif, eclat: chute(1, 0.06, 0.12), tenue: 0.05 }, 0.48, 0.14)).osc({ d: 0.4, f: hz(m), a: 0.5, dec: 0.12 }).sature(1.5).fin(0.2), GR) },
  // --- Cordes pincées ---
  harpe: { pas: 4, rel: 0.12, v: 1, rendre: (m) => mono(new Toile(1.5, GR, m).corde({ f: hz(m), d: 1.5 * Math.pow(2, (60 - m) / 30), brill: 0.62, pos: 0.4, dur: 1.45 }).modes({ f: hz(m), g: [0.25], d: [0.3] }).fin(0.2, 0.12), GR) },
  luth: { pas: 4, rel: 0.06, v: 1, rendre: (m) => mono(new Toile(1.1, GR, m).corde({ f: hz(m), d: 0.9, brill: 0.7, pos: 0.16 }).corde({ t: 0.004, f: hz(m) * 1.0022, a: 0.6, d: 0.8, brill: 0.6, pos: 0.16 }).modes({ f: 210, r: [1, 1.9], g: [0.12, 0.08], d: [0.04, 0.03] }).fin(0.2, 0.1), GR) },
  oud: { pas: 4, rel: 0.05, v: 1, rendre: (m) => mono(new Toile(0.95, GR, m).corde({ f: hz(m), d: 0.7, brill: 0.85, pos: 0.1 }).corde({ t: 0.006, f: hz(m) * 1.004, a: 0.8, d: 0.62, brill: 0.8, pos: 0.12 }).corde({ f: hz(m - 12), a: 0.25, d: 0.5, brill: 0.5, pos: 0.12 }).bruit({ d: 0.03, a: 0.5, dec: 0.005, f: 2100 }).bosse(620, 1, 1.7).fin(0.2, 0.08), GR) },
  clavecin: { pas: 4, rel: 0.05, v: 1, rendre: (m) => mono(new Toile(1.2, SR, m).corde({ f: hz(m), d: 1.0, brill: 0.97, pos: 0.09 }).corde({ t: 0.003, f: hz(m + 12) * 1.0008, a: 0.55, d: 0.7, brill: 0.95, pos: 0.12 }).bruit({ d: 0.02, a: 0.35, dec: 0.003, f: 3400 }).filtre('ph', 160).fin(0.2, 0.1)) },
  pizz: { pas: 4, rel: 0.05, v: 0.86, rendre: (m) => mono(new Toile(0.55, GR, m).corde({ f: hz(m), d: 0.34, brill: 0.4, pos: 0.25 }).corde({ t: 0.005, f: hz(m) * 0.997, a: 0.7, d: 0.3, brill: 0.35, pos: 0.3 }).modes({ f: 260, r: [1, 1.7], g: [0.2, 0.12], d: [0.035, 0.02] }).fin(0.2, 0.05), GR) },
  // --- Lames et cloches ---
  marimba: { pas: 5, rel: 0.1, v: 1, rendre: (m) => lame(m, GR, 0.8, [1, 3.95, 9.4], [1, 0.32, 0.1], [0.2, 0.05, 0.02], { choc: 700, chocA: 0.35 }) },
  xylo: { pas: 5, rel: 0.1, v: 1, rendre: (m) => lame(m, SR, 0.5, [1, 3.0, 6.1, 9.8], [1, 0.55, 0.25, 0.1], [0.085, 0.04, 0.02, 0.01], { choc: 1900, chocA: 0.5 }) },
  kalimba: { pas: 5, rel: 0.15, v: 1, rendre: (m) => lame(m, SR, 1.1, [1, 2.0, 5.4, 8.9], [1, 0.12, 0.16, 0.06], [0.32, 0.18, 0.05, 0.02], { choc: 520, chocA: 0.4 }) },
  celesta: { pas: 5, rel: 0.2, v: 1, rendre: (m) => lame(m, SR, 1.5, [1, 2.003, 4.02, 9.1], [1, 0.22, 0.28, 0.07], [0.42, 0.3, 0.14, 0.03], { choc: 2400, chocA: 0.12 }) },
  carillon: { pas: 6, rel: 0.3, v: 1, rendre: (m) => lame(m, SR, 1.8, [1, 2.757, 5.404, 8.93], [1, 0.42, 0.2, 0.06], [0.55, 0.22, 0.09, 0.03], { choc: 4200, chocA: 0.12 }) },
  cloche: { pas: 6, rel: 0.5, v: 1, rendre: (m) => lame(m, GR, 2.8, [0.5, 1, 1.193, 1.5, 2, 2.51, 2.66, 3.01, 4.17], [0.4, 0.8, 0.5, 0.35, 0.7, 0.3, 0.25, 0.2, 0.15], [1.2, 0.9, 0.7, 0.55, 0.5, 0.3, 0.28, 0.2, 0.12], { choc: 1500, chocA: 0.3 }) },
  timbale: { pas: 4, rel: 0.2, v: 0.62, rendre: (m) => mono(new Toile(1.1, GR, m).modes({ f: hz(m), r: [1, 1.504, 1.742, 2.0, 2.44, 3.0], g: [1, 0.7, 0.3, 0.45, 0.3, 0.18], d: [0.42, 0.3, 0.14, 0.22, 0.13, 0.08] }).osc({ d: 0.12, f: hz(m) * 1.5, f2: hz(m), tf: 0.02, a: 0.7, dec: 0.05 }).bruit({ d: 0.06, a: 0.7, dec: 0.012, mode: 'pb', f: 900 }).sature(1.6).fin(0.2, 0.15), GR) },
};

/** Niveau propre des percussions : les graves sont tenus, les brillantes percent un peu plus. */
export const PV = { grosse: 0.62, taiko: 0.74, tom: 0.85, doum: 0.72, pieds: 0.8, cymbale: 1.25, montee: 1.1, charley: 1.35, charleyo: 1.3, maracas: 1.25, tambourin: 1.2, caisse: 1.1, enclume: 1.1 };
// ---------- Percussions (une prise par nom) ----------
const P = (sec, sr, graine) => new Toile(sec, sr, graine);
export const PERCUS = {
  grosse: () => mono(P(0.75, GR, 11).osc({ d: 0.55, f: 190, f2: 66, tf: 0.028, dec: 0.12, a: 1 }).modes({ f: 104, r: [1.59, 2.14, 2.65, 3.6, 5.1], g: [0.5, 0.4, 0.3, 0.22, 0.14], d: [0.1, 0.08, 0.055, 0.04, 0.02] }).bruit({ d: 0.05, a: 1.1, dec: 0.011, mode: 'pb', f: 3200 }).sature(2.6).fin(0.25, 0.1), GR),
  taiko: () => mono(P(0.7, GR, 12).osc({ d: 0.6, f: 190, f2: 92, tf: 0.025, dec: 0.13, a: 1 }).modes({ f: 122, r: [1.5, 1.98, 2.3, 2.9, 4.1], g: [0.5, 0.42, 0.32, 0.26, 0.18], d: [0.11, 0.08, 0.07, 0.05, 0.03] }).bruit({ d: 0.05, a: 1.1, dec: 0.01, f: 2100, q: 0.45 }).sature(2.3).fin(0.25, 0.08), GR),
  tom: () => mono(P(0.45, GR, 13).osc({ d: 0.42, f: 300, f2: 165, tf: 0.025, dec: 0.09 }).modes({ f: 175, r: [1.59, 2.14, 2.9], g: [0.35, 0.25, 0.15], d: [0.07, 0.05, 0.03] }).bruit({ d: 0.04, a: 0.6, dec: 0.008, f: 1900, q: 0.5 }).sature(1.8).fin(0.25, 0.05), GR),
  caisse: () => mono(P(0.32, SR, 14).osc({ d: 0.12, f: 290, f2: 192, tf: 0.012, dec: 0.035, a: 0.8 }).modes({ f: 333, r: [1, 1.7], g: [0.25, 0.15], d: [0.04, 0.03] }).bruit({ d: 0.3, a: 1.1, dec: 0.055, mode: 'ph', f: 1500, q: 0.6 }).bruit({ d: 0.2, a: 0.5, dec: 0.035, f: 3800, q: 0.6 }).sature(1.5).fin(0.2, 0.04)),
  balai: () => mono(P(0.2, SR, 15).bruit({ d: 0.19, a: 1, att: 0.004, dec: 0.03, mode: 'ph', f: 2600, q: 0.6 }).modes({ f: 230, g: [0.2], d: [0.03] }).fin(0.2, 0.03)),
  baguette: () => mono(P(0.14, SR, 16).modes({ f: 1720, r: [1, 1.53, 2.7], g: [1, 0.6, 0.3], d: [0.014, 0.01, 0.006] }).bruit({ d: 0.03, a: 0.7, dec: 0.005, f: 3500 }).fin(0.2, 0.02)),
  charley: () => mono(P(0.13, SR, 17).bruit({ d: 0.12, a: 1, dec: 0.018, mode: 'ph', f: 7200, q: 0.7 }).modes({ f: 5300, r: [1, 1.34, 1.72, 1.97], g: [0.12, 0.1, 0.1, 0.08], d: [0.02, 0.018, 0.015, 0.012] }).fin(0.14, 0.02)),
  charleyo: () => mono(P(0.4, SR, 18).bruit({ d: 0.39, a: 1, dec: 0.09, mode: 'ph', f: 6400, q: 0.7 }).modes({ f: 4700, r: [1, 1.34, 1.72, 2.1], g: [0.12, 0.1, 0.1, 0.08], d: [0.12, 0.1, 0.08, 0.06] }).fin(0.14, 0.06)),
  maracas: () => mono(P(0.13, SR, 19).bruit({ d: 0.12, a: 1, att: 0.018, dec: 0.018, f: 6300, q: 0.9 }).fin(0.14, 0.02)),
  tambourin: () => { const T = P(0.32, SR, 20); T.bruit({ d: 0.1, a: 0.8, dec: 0.02, mode: 'ph', f: 5000 }); for (let i = 0; i < 5; i++) T.modes({ t: 0.004 + i * 0.011 + T.alea(0, 0.004), f: 5200 + i * 700, r: [1, 1.27, 1.61], g: [0.35, 0.28, 0.2], d: [0.05, 0.04, 0.03] }); return mono(T.fin(0.15, 0.05)); },
  cymbale: () => { const T = P(2.1, SR, 21), r = [], g = [], d = []; for (let i = 0; i < 26; i++) { r.push(1 + i * 0.38 + T.alea(-0.13, 0.13)); g.push(0.16 / (1 + i * 0.05)); d.push(0.55 / (1 + i * 0.05)); } T.modes({ f: 830, r, g, d }).bruit({ d: 2.05, a: 1, att: 0.004, dec: 0.36, mode: 'ph', f: 4200, q: 0.6 }).bruit({ d: 0.4, a: 0.6, dec: 0.06, f: 2600, q: 0.5 }); return mono(T.fin(0.18, 0.5)); },
  montee: () => { const T = P(1.7, SR, 22); T.bruit({ d: 1.7, a: 1, att: 1.55, tenue: 0.05, dec: 0.02, mode: 'bande', f: 1200, f2: 7000, tf: 1.3, q: 0.6 }); for (let i = 0; i < T.n; i++) { const u = i / T.n; T.d[i] *= u * u; } return mono(T.fin(0.16, 0.03)); },
  enclume: () => mono(P(0.75, SR, 23).modes({ f: 655, r: [1, 2.41, 3.94, 5.62, 7.9, 10.3], g: [0.5, 0.8, 0.7, 0.5, 0.35, 0.2], d: [0.16, 0.2, 0.14, 0.09, 0.05, 0.03] }).bruit({ d: 0.02, a: 1, dec: 0.004, f: 4500 }).fin(0.18, 0.1)),
  tole: () => mono(P(0.4, SR, 24).modes({ f: 410, r: [1, 1.63, 2.37, 3.18, 4.61, 6.3], g: [0.6, 0.6, 0.5, 0.45, 0.3, 0.2], d: [0.06, 0.07, 0.05, 0.05, 0.03, 0.02] }).bruit({ d: 0.12, a: 0.8, dec: 0.02, f: 2400, q: 0.6 }).sature(1.8).fin(0.2, 0.05)),
  piston: () => mono(P(0.34, SR, 25).bruit({ d: 0.3, a: 0.9, att: 0.012, dec: 0.06, f: 5200, f2: 2300, tf: 0.08, q: 0.7 }).osc({ d: 0.12, f: 160, f2: 70, tf: 0.02, dec: 0.04, a: 0.8 }).fin(0.17, 0.05)),
  doum: () => mono(P(0.45, GR, 26).osc({ d: 0.42, f: 190, f2: 104, tf: 0.018, dec: 0.1 }).modes({ f: 230, r: [1, 1.8], g: [0.25, 0.12], d: [0.06, 0.03] }).bruit({ d: 0.03, a: 0.5, dec: 0.006, f: 900 }).sature(1.7).fin(0.25, 0.05), GR),
  tek: () => mono(P(0.18, SR, 27).modes({ f: 610, r: [1, 1.62, 2.55, 3.7], g: [0.6, 0.6, 0.5, 0.35], d: [0.03, 0.026, 0.02, 0.014] }).bruit({ d: 0.05, a: 0.8, dec: 0.008, f: 3200, q: 0.6 }).fin(0.2, 0.03)),
  ka: () => mono(P(0.13, SR, 28).modes({ f: 880, r: [1, 1.7, 2.6], g: [0.5, 0.5, 0.4], d: [0.016, 0.014, 0.01] }).bruit({ d: 0.04, a: 0.7, dec: 0.006, f: 4200, q: 0.6 }).fin(0.17, 0.02)),
  bois: () => mono(P(0.2, SR, 29).modes({ f: 830, r: [1, 2.42, 4.1], g: [1, 0.4, 0.15], d: [0.032, 0.014, 0.007] }).bruit({ d: 0.02, a: 0.35, dec: 0.003, f: 2600 }).fin(0.2, 0.03)),
  boisgrave: () => mono(P(0.24, SR, 30).modes({ f: 520, r: [1, 2.5, 4.2], g: [1, 0.4, 0.15], d: [0.042, 0.018, 0.008] }).bruit({ d: 0.02, a: 0.35, dec: 0.003, f: 1700 }).fin(0.2, 0.03)),
  guiro: () => { const T = P(0.26, SR, 31); for (let i = 0; i < 11; i++) T.modes({ t: i * 0.019 + T.alea(0, 0.002), f: 1500 + i * 60, r: [1, 1.9], g: [0.4 + i * 0.05, 0.3], d: [0.004, 0.003] }).bruit({ t: i * 0.019, d: 0.012, a: 0.5, dec: 0.003, f: 3200 }); return mono(T.fin(0.17, 0.03)); },
  pieds: () => { const T = P(0.4, GR, 32); for (let i = 0; i < 5; i++) { const t = T.alea(0, 0.028); T.osc({ t, d: 0.16, f: 130, f2: 66, tf: 0.02, dec: 0.045, a: 0.6 }).bruit({ t, d: 0.12, a: 0.6, dec: 0.022, mode: 'pb', f: 1500 }); } return mono(T.sature(1.7).fin(0.22, 0.05), GR); },
  mains: () => { const T = P(0.24, SR, 33); for (let i = 0; i < 4; i++) T.bruit({ t: i * 0.009 + T.alea(0, 0.003), d: 0.18, a: 0.7, dec: i === 3 ? 0.03 : 0.006, f: 1500, q: 0.8 }); return mono(T.fin(0.2, 0.04)); },
  gong: () => { const T = P(3, GR, 34), r = [], g = [], d = []; for (let i = 0; i < 18; i++) { r.push(1 + i * 0.47 + T.alea(-0.12, 0.12)); g.push(0.5 / (1 + i * 0.12)); d.push(0.85 / (1 + i * 0.08)); } T.modes({ f: 104, r, g, d }).bruit({ d: 1.8, a: 0.25, att: 0.18, dec: 0.3, f: 1900, q: 0.5 }).osc({ d: 0.3, f: 110, f2: 70, dec: 0.1, a: 0.8 }); return mono(T.sature(1.5).fin(0.2, 0.8), GR); },
};
