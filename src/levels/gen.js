// Génération déterministe des niveaux : même identifiant -> même niveau, à chaque fois.
// Un niveau = une suite d'embranchements (un muret, deux voies, un calcul à faire) séparés par des passages où l'on ne choisit plus : hordes, pièges à contourner, autels.
import { makeRng, hashStr } from '../core/rng.js';
import { WORLDS, MODE_ORDER, AMBIANCES, LEVELS_PER_WORLD, levelId } from '../data/worlds.js';
import { ENEMIES } from '../data/enemies.js';
import { WEAPON_IDS } from '../data/weapons.js';
import { MULT, ELEMENTS } from '../data/elements.js';
import { expectedPower, expectedStart, clamp } from '../sim/util.js';
import { reference } from './reference.js';
import { issue, gainRival, POIDS_RIVAL } from '../sim/calcul.js';
import { composer, fragilite, forceDe } from '../sim/compo.js';
import { ARMEE_MAX } from '../sim/foule.js';
import { PV_BARIL } from '../sim/commun.js';
import { rond } from '../core/rond.js';
import { MODELES, SCRIPT_1_1 } from './modeles.js';
import TUNING from './tuning.js';

export { rond };
export const LARGEUR = 14, VOIE = 3.72;
const MINI = [0, 'capitaine', 'crapaud', 'colosse', 'yeti', 'ver', 'liche', 'capitaine', 'griffon', 'sylve', 'hydre'];
const EARLY = ['tromblon', 'arbalete', 'flammes', 'roquette', 'gatling', 'givre', 'tesla', 'boomerang'];
const LIGNES = ['pics', 'scie', 'marteau', 'lave', 'laser', 'mine']; // pièges capables de barrer une voie entière
const FIXES = ['tour', 'baliste', 'gobelin'];

class Ctx {
  constructor(L, w, r, E) { this.L = L; this.world = w; this.r = r; this.P = reference(L.n); E = Math.round(E * this.P.depart); this.E = E; this.best = E; this.autels = 0; this.R = 0; this.out = []; this.z = 30; this.forks = 0; this.pair = 100; this.fams = {}; this.types = new Set(); this.armes = []; this.vus = []; this.trapI = r.int(0, 5); this.pool = w.pool.filter(([t, from]) => !FIXES.includes(t) && (L.index >= from || !L.index)); this.cote = r.chance(0.5) ? 1 : -1; this.suite = 0; }
  issue(n, ops) { return issue(n, ops, this.P); } // calcul fait avec l'équipement normal d'un joueur arrivé à ce niveau
  add(o) { this.out.push(o); return o; }
  piegeVoie() { const T = this.world.traps.filter((t) => LIGNES.includes(t)); return T.length ? T[this.trapI++ % T.length] : 'pics'; }
  arme() { let P = this.L.n <= 3 ? EARLY : WEAPON_IDS.filter((x) => x !== 'mousquet'); P = P.filter((x) => !this.armes.includes(x)); const id = this.r.pick(P); this.armes.push(id); if (this.armes.length > 5) this.armes.shift(); return id; }
  note(comp) { for (const [t, n] of comp) { this.types.add(t); const d = ENEMIES[t]; this.fams[d.fam] = (this.fams[d.fam] || 0) + n * (d.hp + (d.shield || 0)); } }
  rouge(v, o = {}) { const mut = this.L.mutators, geants = mut.includes('geants'); let pool = this.pool; if (o.leger) pool = pool.filter(([t]) => ENEMIES[t].force < 3); return composer(v, pool.length ? pool : [['fantassin', 1]], this.r, { gros: o.leger ? 0 : geants ? 3 : undefined, partGros: geants ? this.r.range(0.2, 0.3) : undefined }); }
}

// ------------------------------------------------------------------ embranchement
// Tire un modèle jusqu'à obtenir : une bonne voie qui mène l'armée vers `but`, une mauvaise qui coûte vraiment, des nombres distincts.
function embranchement(c, but, o = {}) {
  const L = c.L, r = c.r, n = c.best, dur = clamp((L.n - 1) / 70, 0, 1), lo = o.lo ?? 0.42 + 0.14 * dur, hi = o.hi ?? 0.72 + 0.15 * dur, P = MODELES.filter((m) => L.n >= (m.min || 0) && (!m.max || L.n <= m.max) && c.vus[c.vus.length - 1] !== m.id && (!m.modes || m.modes.includes(L.mode))); let sauve = null, ecart = 9;
  for (let k = 0; k < 500; k++) {
    const m = r.weighted(P.map((x) => [x, x.w])), V = m.fn({ n, t: but / n, r, c, rond, arme: L.mutators.includes('arsenal') || r.chance(0.5) }); if (!V) continue; const [A, B] = V; for (const X of [A, B]) for (const q of X) if (q.k === 'r' && q.f === undefined) q.f = 0.9;
    let a = c.issue(n, A), b = c.issue(n, B); if (c.L.mode === 'duel') { a -= gainRival(c.R, B) * POIDS_RIVAL; b -= gainRival(c.R, A) * POIDS_RIVAL; } const bon = Math.max(a, b), mal = Math.min(a, b); if (bon <= 0) continue; const q = mal / bon, e = Math.abs(Math.log(Math.max(1, c.issue(n, a >= b ? A : B)) / but)) + (q < lo ? (lo - q) * 1.6 : q > hi ? (q - hi) * 4 : 0) + (c.R ? Math.max(0, gainRival(c.R, a >= b ? B : A) / Math.max(1, c.issue(n, a >= b ? A : B)) - 0.75) * 3 : 0);
    if (e < ecart) { ecart = e; sauve = { m, A, B, a, b }; if (e < 0.09) break; }
  }
  let { m, A, B, a, b } = sauve; c.vus.push(m.id); if (r.chance(0.5)) { [A, B] = [B, A]; [a, b] = [b, a]; } // la bonne voie change de côté sans régularité, mais jamais quatre fois de suite du même côté
  const s = a >= b ? -1 : 1; c.suite = s === c.cote ? c.suite + 1 : 1; c.cote = s; if (c.suite > 3) { [A, B] = [B, A]; [a, b] = [b, a]; c.cote = -s; c.suite = 1; }
  return poserFork(c, A, B, { a, b });
}
function poserFork(c, G, D) {
  const z = c.z, pas = 10.5, nb = Math.max(G.length, D.length), len = 9 + (nb - 1) * pas + 7; c.pair++; const id = ++c.forks; const f = c.add({ k: 'fork', id, z, len, G, D, E: Math.round(c.best) }); [[G, -VOIE], [D, VOIE]].forEach(([ops, x]) => { const dec = nb > ops.length && ops.length === 1 && nb === 3 ? 1 : 0; ops.forEach((o, i) => poserOp(c, o, x, z + 9 + (i + dec) * pas, i)); }); c.z = z + len + 3;
  const n = c.best, a = c.issue(n, G), b = c.issue(n, D); let pris = a >= b ? G : D; if (c.R) { const ra = gainRival(c.R, D), rb = gainRival(c.R, G); pris = a - ra * POIDS_RIVAL >= b - rb * POIDS_RIVAL ? G : D; c.R = pris === G ? ra : rb; } const bonus = pris.some((o) => o.a || o.k === 'buff'); c.best = Math.min(ARMEE_MAX, Math.max(1, bonus ? c.issue(n, pris.map((o) => ({ ...o, a: undefined })).filter((o) => o.k !== 'buff')) : c.issue(n, pris))); f.bon = pris === G ? 'G' : 'D'; return f;
}
function poserOp(c, o, x, z, rang) {
  const L = c.L, r = c.r, cache = L.mutators.includes('masque') && r.chance(0.5);
  switch (o.k) {
    case '+': case 'x': case '-': case '/': c.add({ k: 'gate', x, z, op: o.k, val: o.v, pair: 0, hidden: cache }); break;
    case 't': c.add({ k: 'gate', x, z, op: o.v < 0 ? '-' : '+', val: Math.abs(o.v), cost: PV_BARIL * L.hpMul, cap: o.c }); break;
    case 'buff': c.add({ k: 'gate', x, z, op: 'buff', buff: o.v, val: 0 }); break;
    case 'r': { const comp = o.c || c.rouge(o.v); o.v = forceDe(comp); o.f = fragilite(comp); c.note(comp); c.add({ k: 'horde', x, z: z - 1, comp, hw: 2.7, marche: rang ? 2.5 : 4 }); break; }
    case 'g': c.add({ k: 'neutral', x, z: z - 1, n: o.v }); break;
    case 'b': c.add({ k: 'crate', x, z, n: o.v, content: o.boum ? { t: 'bombe', dmg: 5 } : o.a ? { t: 'arme', id: o.a } : o.s ? { t: 'soldats', n: o.s } : { t: 'or', n: Math.round(8 + L.n * 0.4) } }); break;
    case 'p': c.add({ k: 'trap', type: o.t || (o.t = c.piegeVoie()), x, z, w: 6.4, l: 1.5, part: o.v, per: 3, ph: r.range(0, 3) }); break;
  }
}

// ------------------------------------------------------------------ passages communs aux deux voies
const gris = (c, s, z, k = 0.05) => { const n = Math.max(2, rond(c.best * k)); c.add({ k: 'neutral', x: s * 4, z, n, hw: 1.9 }); c.best += n; }; // petite recrue du côté sûr
const PASSAGES = {
  horde(c, k) { const v = rond(c.best * k), comp = c.rouge(v); c.note(comp); c.add({ k: 'horde', x: 0, z: c.z + 16, comp, hw: 5, suit: 3, marche: 12, aggro: 26 }); c.best = Math.max(1, c.issue(c.best, [{ k: 'r', v, f: fragilite(comp) * 0.9 }])); c.z += 25; },
  charge(c, k) { // cavalerie qui dévale un côté : on l'évite en changeant de côté
    const s = c.r.chance(0.5) ? 1 : -1, v = Math.max(4, Math.round((c.best * k) / 4) * 4), cav = c.pool.some(([t]) => t === 'cavalier'), comp = [[cav ? 'cavalier' : 'loup', cav ? v / 4 : v]]; c.note(comp); c.add({ k: 'horde', x: s * 3.5, z: c.z + 27, comp, hw: 2.7, charge: true, marche: 30, v: cav ? 0 : 9, aggro: 30 }); if (c.L.n > 14 && c.r.chance(0.5) && c.best < 600) { c.add({ k: 'horde', x: -s * 3.5, z: c.z + 46, comp, hw: 2.7, charge: true, marche: 30, v: cav ? 0 : 9, aggro: 30 }); c.z += 19; } c.best = Math.max(1, Math.round(c.best * 0.97)); c.z += 31; },
  chicane(c) { // pièges sur une moitié de route, en alternance ; des gris attendent du côté libre : bien esquiver rapporte
    const nb = c.L.n < 12 || c.court ? 2 : 3; let s = c.r.chance(0.5) ? 1 : -1; const T = c.world.traps.filter((t) => ['pics', 'scie', 'marteau', 'lave', 'laser', 'trou', 'rondins', 'mine'].includes(t)), t = T.length ? T[c.trapI++ % T.length] : 'pics'; const ecart = t === 'trou' ? 21 : t === 'rondins' ? 18 : 15; for (let i = 0; i < nb; i++) { const roule = t === 'rondins'; c.add({ k: 'trap', type: t, x: s * 3.6, z: c.z + (roule ? 20 : 9) + i * ecart, w: 6.6, l: t === 'trou' ? 5 : 1.5, part: t === 'trou' ? 0.9 : 0.5, vz: roule ? -5 : 0, per: 3, ph: i }); gris(c, -s, c.z + 9 + i * ecart); s = -s; } c.best = Math.max(1, Math.round(c.best * 0.97)); c.z += 19 + (nb - 1) * ecart;
  },
  scies(c) { if (c.best > 350) { let s = c.r.chance(0.5) ? 1 : -1; for (let i = 0; i < 2; i++) { c.add({ k: 'trap', type: 'scie', x: s * 3.6, z: c.z + 9 + i * 15, w: 3.2, l: 2, part: 0.6, amp: 1.6, per: 3, ph: c.r.range(0, 3) }); gris(c, -s, c.z + 9 + i * 15); s = -s; } c.best = Math.max(1, Math.round(c.best * 0.97)); c.z += 34; return; } // une longue colonne ne peut pas passer entre deux va-et-vient : chaque scie garde son côté
    c.add({ k: 'trap', type: 'scie', x: 0, z: c.z + 9, w: 3.2, l: 2, part: 0.6, amp: 4.6, per: 4.4, ph: c.r.range(0, 4) }); c.add({ k: 'trap', type: 'scie', x: 0, z: c.z + 21, w: 3.2, l: 2, part: 0.6, amp: 4.6, per: 3.8, ph: c.r.range(0, 4) }); c.best = Math.max(1, Math.round(c.best * 0.94)); c.z += 31; },
  butin(c, k) { // des gris d'un côté, un baril de l'autre, sans muret : on peut prendre les deux en manœuvrant
    const s = c.r.chance(0.5) ? 1 : -1, g = rond(c.best * 0.14), b = rond(c.best * k * 0.5); c.add({ k: 'neutral', x: s * 4.2, z: c.z + 7, n: g, hw: 1.9 }); c.add({ k: 'crate', x: -s * 4.1, z: c.z + 20, n: b, content: c.L.mutators.includes('arsenal') || c.r.chance(0.35) ? { t: 'arme', id: c.arme() } : { t: 'soldats', n: rond(b * 0.9) } }); c.best = Math.round(c.best * 1.13 + b * 0.5); c.z += 29;
  },
  nappe(c) { const T = c.world.traps.filter((t) => ['sable', 'glace', 'vent', 'poison'].includes(t)); if (!T.length) return PASSAGES.chicane(c); const t = c.r.pick(T), s = c.r.chance(0.5) ? 1 : -1; if (t === 'vent' || t === 'glace') { c.add({ k: 'trap', type: t, x: 0, z: c.z + 14, w: 14, l: 24, dir: s }); c.add({ k: 'trap', type: 'pics', x: s * 3.6, z: c.z + 16, w: 6.6, l: 1.5, part: 0.5 }); gris(c, -s, c.z + 16, 0.08); } else { c.add({ k: 'trap', type: t, x: s * 3.4, z: c.z + 9, w: 7, l: 11 }); gris(c, -s, c.z + 8); c.add({ k: 'trap', type: t, x: -s * 3.4, z: c.z + 25, w: 7, l: 11 }); gris(c, s, c.z + 24); } c.best = Math.max(1, Math.round(c.best * 0.97)); c.z += 33; },
  porte(c, k) { const v = rond(c.best * k); c.fams.structure = (c.fams.structure || 0) + v; c.add({ k: 'bar', z: c.z + 17, n: v }); if (c.L.n > 8) { c.add({ k: 'solo', type: 'tour', x: -7.4, z: c.z + 16 }); c.types.add('tour'); } if (c.L.n > 26) { c.add({ k: 'solo', type: c.L.n > 40 ? 'baliste' : 'tour', x: 7.4, z: c.z + 16 }); c.types.add(c.L.n > 40 ? 'baliste' : 'tour'); } c.best = Math.max(1, c.issue(c.best, [{ k: 'b', v: Math.round(v * 1.05) }])); c.z += 22; },
  autel(c) { c.add({ k: 'altar', z: c.z + 3 }); c.z += 9; c.best = Math.round(c.best * 1.05); c.P = { ...c.P, phi: c.P.phi * 1.07, phiB: c.P.phiB * 1.05 }; },
};
function passage(c, i, nb) {
  const L = c.L, r = c.r, p = (0.32 + 0.3 * (i / nb)) * (L.k || 1); if (L.mode === 'siege' && i % 2 === 1) return PASSAGES.porte(c, p * 1.15);
  const evo = L.mutators.includes('pieges') ? 3 : 1, L2 = [['horde', 5], ['chicane', (L.n > 1 ? 2.4 : 0) * evo], ['scies', (c.world.traps.includes('scie') && L.n > 4 ? 1 : 0) * evo], ['charge', L.n > 5 ? 1.8 : 0], ['butin', L.n > 2 ? 1.4 : 0], ['nappe', c.world.rule && L.world > 1 ? 1.6 : 0]].filter(([k, w]) => w > 0 && k !== c.dernier); const k = i === 0 ? 'horde' : r.weighted(L2); c.dernier = k; if (L.mode === 'poursuite' && k === 'horde') return PASSAGES.horde(c, p * 0.6); PASSAGES[k](c, p);
}

// ------------------------------------------------------------------ niveaux
const cache = new Map();
export function parseId(id) { const [w, i] = id.split('-').map(Number); return { w, i }; }
export function getLevel(id, n = 30) {
  const key = id.startsWith('defi-') ? id + '|' + n : id; if (cache.has(key)) return cache.get(key); let L; if (id === 'infini') return endless(undefined, n); if (id.startsWith('defi-')) L = daily(id.slice(5), n); else { const { w, i } = parseId(id); L = campaign(w, i); }
  cache.set(key, L); if (cache.size > 40) cache.delete(cache.keys().next().value); return L;
}
function base(id, world, index, n, mode, seed, nom, T) {
  const w = WORLDS[world - 1], r = makeRng(seed);
  const L = { id, world, index, n, nom, mode, seed, theme: w.theme, rule: w.rule, variant: (index - 1 + world) % 4, ambience: AMBIANCES[[0, 1, 0, 3, 2, 0, 1, 3, 2, 1, 0, 2][(index - 1) % 12]], mutators: [], width: LARGEUR, curve: [r.pick([-0.0016, -0.0008, 0, 0.0008, 0.0016]), r.pick([-0.0014, -0.0008, -0.0005, 0])], hpBase: expectedPower(n), hpMul: 1, boss: null, entities: [], chaser: null, rival: 0, finale: 0, objectives: [], intel: null, goldK: 1, winGold: Math.round(200 + n * 16), speed: clamp(6.6 + n * 0.008, 6.6, 7.5), length: 400, start: 10, k: 1 }; L.T = T; return { L, w, r };
}
const MUTS = ['veloce', 'geants', 'masque', 'dore', 'volatile', 'brume', 'pieges', 'arsenal', 'nuees'];
export function campaign(wi, i, T) {
  const n = (wi - 1) * LEVELS_PER_WORLD + i, id = levelId(wi, i), order = MODE_ORDER.slice(); if (wi % 3 === 2) { [order[1], order[2]] = [order[2], order[1]]; [order[7], order[8]] = [order[8], order[7]]; } if (wi % 3 === 0) { [order[3], order[5]] = [order[5], order[3]]; [order[9], order[10]] = [order[10], order[9]]; }
  const { L, w, r } = base(id, wi, i, n, order[i - 1], hashStr('LA2' + id + ((T || TUNING[id] || {}).g || '')), WORLDS[wi - 1].noms[i - 1], T || TUNING[id] || {});
  if (i === 2 && wi === 1) L.mutators.push('arsenal'); else if ([4, 7, 8, 10, 11].includes(i) || (i === 2 && wi > 1)) { let m = r.pick(MUTS); if (wi === 1 && ['masque', 'geants', 'volatile'].includes(m)) m = 'dore'; L.mutators.push(m); if (wi >= 7 && i === 11) L.mutators.push(m === 'veloce' ? 'geants' : 'veloce'); }
  composerNiveau(L, w, r, Math.round(expectedStart(n))); return L;
}
function daily(date, n = 30) { // la carte et les règles viennent de la date, la force suit le joueur
  const seed = hashStr('defi2' + date), r0 = makeRng(seed), wi = r0.int(1, 10), mode = r0.pick(['assaut', 'siege', 'duel', 'poursuite', 'boss']); const { L, w, r } = base('defi-' + date, wi, 7, n, mode, seed, 'Défi du ' + date.split('-').reverse().slice(0, 2).join('/'), { d: 1.1 });
  L.daily = true; L.mutators = r.shuffle(MUTS.slice()).slice(0, 2); L.winGold = Math.max(900, L.winGold); composerNiveau(L, w, r, Math.round(expectedStart(n))); return L;
}
// But final d'un niveau bien joué : 200 soldats au premier, l'armée pleine dans la Citadelle.
const but = (n) => Math.min(1900, 210 + 24 * (n - 1) - 0.07 * n * n);
function composerNiveau(L, w, r, start) {
  const c = new Ctx(L, w, r, start), T = L.T, n = L.n; L.start = start;
  if (L.mode === 'duel') { c.R = Math.round(start * 1.6); L.rival = T.r ?? c.R; }
  if (n === 1) SCRIPT_1_1(c, { poserFork, PASSAGES }); else {
    const F = L.mode === 'boss' ? clamp(5 + Math.floor(n / 40), 5, 7) : L.mode === 'poursuite' ? clamp(7 + Math.floor(n / 45), 7, 9) : clamp(6 + Math.floor(n / 28), 6, 9), fin = but(n) * (L.mode === 'boss' ? 0.8 : 1), dep = c.best, g = (i) => dep * Math.pow(fin / dep, Math.pow((i + 1) / F, 0.92)); if (n === 2) c.add({ k: 'tip', z: 4, txt: 'Calculez avant le muret : après, plus question de changer de côté' }); if (L.mode === 'duel') c.add({ k: 'tip', z: 4, txt: 'Duel : tout ce que vous laissez renforce l’armée rouge' }); if (L.mode === 'poursuite') c.add({ k: 'tip', z: 4, txt: 'La horde vous suit : grossissez, puis faites-lui face' });
    const autels = new Set(L.mode === 'boss' ? [1, 3] : F >= 7 ? [1, 4] : [2]); if (L.mutators.includes('pieges')) autels.add(F - 2);
    for (let i = 0; i < F; i++) { const p = i < F - 1 ? 1.16 : 1; embranchement(c, Math.max(c.best * 1.12, g(i) * p)); if (i < F - 1) { c.court = autels.has(i); passage(c, i, F); if (autels.has(i)) PASSAGES.autel(c); } }
  }
  if (L.mutators.includes('dore')) { c.add({ k: 'solo', type: 'gobelin', x: 0, z: 90 }); c.types.add('gobelin'); }
  finir(L, c, T);
}
function finir(L, c, T) { // dernier obstacle : son nombre est affiché dès le départ
  const B = Math.round(c.best), z = c.z; L.best = B; L.E = B; const final = T.f ?? Math.max(5, rond(B * 0.7)); const mix = c.pool.filter(([t]) => ENEMIES[t].force < 9).slice(0, 5).map(([t, , w]) => [t, w]);
  if (L.mode === 'boss') { const id = L.index === 12 || L.daily ? c.world.boss : MINI[L.world], mini = L.index !== 12 && !L.daily; L.boss = id; L.bossName = mini ? L.nom : null; const bz = z + 30, nb = Math.max(20, rond(B * (T.h ?? 1.6))); L.finale = nb; c.add({ k: 'boss', id, z: bz, n: nb, mini, E: B, add: mini ? (c.pool.find(([t]) => ENEMIES[t].force === 1) || ['fantassin'])[0] : undefined }); c.fams.boss = B * 3; L.length = bz - 10; }
  else if (L.mode === 'siege') { L.finale = final; c.add({ k: 'bar', z: z + 28, n: L.finale, final: true }); for (const s of [-1, 1]) c.add({ k: 'solo', type: 'tour', x: s * 7.4, z: z + 27 }); c.types.add('tour'); c.fams.structure = (c.fams.structure || 0) + L.finale; L.length = z + 34; }
  else if (L.mode === 'poursuite') { const n = final; L.chaser = { n, gap: 15, mix }; L.speed *= 1.06; L.finale = n; L.length = z + 14; c.note(composer(n, mix, makeRng(L.seed))); }
  else { if (L.mode === 'duel') L.finale = Math.round(c.R); else L.finale = final; c.add({ k: 'finale', x: 0, z: z + 28, mix }); L.length = z + 54; c.note(composer(L.finale, mix, makeRng(L.seed))); }
  L.forks = c.forks; L.entities = c.out.sort((a, b) => a.z - b.z); L.entities.forEach((e) => { if (e.k === 'fork') delete e.T; }); orNiveau(L); renseigner(L, c); objectifs(L, T);
}
// L'or des éliminations est ramené à une enveloppe par niveau : l'économie ne dépend pas du nombre d'ennemis.
function orNiveau(L) { let g = 1; for (const e of L.entities) if (e.k === 'horde') for (const [t, n] of e.comp) g += ENEMIES[t].gold * n * (e.x && Math.abs(e.x) > 3 ? 0.5 : 1); g += L.mode === 'boss' ? 0 : L.finale * 1.4; L.killGold = 150 + L.n * 30; L.goldK = L.killGold / g; L.lootK = 1 + L.n * 0.12; }
function renseigner(L, c) {
  const tot = Object.values(c.fams).reduce((a, b) => a + b, 0) || 1, fams = {}; for (const [f, v] of Object.entries(c.fams)) { const p = v / tot; if (p > 0.035) fams[f] = Math.round(p * 100) / 100; } const score = (el) => Object.entries(fams).reduce((s, [f, p]) => s + p * (MULT[el][f] || 1), 0);
  const els = Object.keys(ELEMENTS).map((e) => [e, score(e)]).sort((a, b) => b[1] - a[1]); L.intel = { fams, enemies: [...c.types], reco: els.slice(0, 3).map((x) => x[0]), scores: Object.fromEntries(els.map(([e, s]) => [e, Math.round(s * 100) / 100])) }; const k = L.n - 10; L.power = Math.round(Math.min(1600, k <= 0 ? 98 + 9.8 * L.n : 196 + 18.2 * k - 0.042 * k * k)); // puissance d'un joueur qui arrive normalement à ce niveau (tools/meta.mjs)
}
function objectifs(L, T) { // étoiles : gagner, puis deux paliers de survivants. Bien choisir suffit, sans condition annexe.
  const s2 = T.s2 ?? rond(L.best * 0.35), s3 = Math.max(T.s3 ?? rond(L.best * 0.6), s2 + 1); L.objectives = [{ id: 'gagner', txt: { boss: 'Battre le boss', siege: 'Prendre la forteresse', poursuite: 'Écraser la horde qui vous poursuit', duel: 'Vaincre l’armée rivale' }[L.mode] || 'Écraser la dernière armée' }, { id: 'survivants', v: s2, txt: `Finir avec au moins ${s2} soldats` }, { id: 'survivants', v: s3, txt: `Finir avec au moins ${s3} soldats` }];
}
// Mode Infini : les embranchements s'enchaînent, une garnison tous les cinq, jusqu'à la défaite.
export function endless(seed = (Date.now() / 1000) | 0, n = 20) {
  const r0 = makeRng(seed), wi = r0.int(1, 10), { L, w, r } = base('infini', wi, 12, Math.max(n, 13), 'assaut', seed, 'Mode Infini', {}); L.infini = true; L.winGold = 0; const start = Math.round(expectedStart(n)), c = new Ctx(L, w, r, start); L.start = start; L.length = 1e6; L.finale = 0; let k = 0; L.goldK = 0.5; L.lootK = 1 + n * 0.12;
  const suite = (sim) => { // la référence suit une courbe fixe : une armée en avance prend de l'avance, une armée en retard finit par céder
    const E = Math.min(1700, start * Math.pow(1.36, k + 1)), dur = 1 + k * 0.045; k++; c.out.length = 0; if (sim) { L.k = dur; if (k > 12) L.hpBase *= k > 20 ? 1.12 : 1.04; } embranchement(c, Math.max(c.best * 1.1, E * 1.1)); if (k % 5 === 0) { const v = rond(c.best * Math.min(1.12, 0.5 + 0.03 * k)), comp = c.rouge(v); c.add({ k: 'horde', x: 0, z: c.z + 20, comp, hw: 5.2, suit: 3, marche: 14, aggro: 30, garnison: true }); c.best = Math.max(20, c.issue(c.best, [{ k: 'r', v, f: 0.9 }])); c.z += 34; PASSAGES.autel(c); } else passage(c, k % 4, 4); c.best = Math.max(c.best, E * 0.8); c.out.sort((a, b) => a.z - b.z); L.entities.push(...c.out); };
  suite(); suite(); L.endless = suite; L.best = 0; L.E = 300; L.objectives = [{ id: 'gagner', txt: 'Franchir le plus d’embranchements possible' }]; renseigner(L, c); return L;
}
