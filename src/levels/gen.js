// Génération déterministe des niveaux : même identifiant -> même niveau, à chaque fois.
import { makeRng, hashStr } from '../core/rng.js';
import { WORLDS, MODE_ORDER, AMBIANCES, LEVELS_PER_WORLD, MODES, levelId } from '../data/worlds.js';
import { ENEMIES } from '../data/enemies.js';
import { WEAPONS, WEAPON_IDS } from '../data/weapons.js';
import { MULT, ELEMENTS } from '../data/elements.js';
import { expectedPower, expectedStart, firepower } from '../sim/util.js';
import { SEGMENTS } from './segments.js';
import TUNING from './tuning.js';

const ROLES = { grunt: ['fantassin', 'squelette', 'gelee'], fast: ['rat', 'loup', 'chauvesouris', 'geleette'], ranged: ['archer', 'mage', 'drake'], tank: ['bouclier', 'chevalier', 'brute'], elite: ['brute', 'golem', 'drake', 'necro', 'chaman'], support: ['chaman', 'necro', 'mage'], charger: ['cavalier', 'bombeur'], structure: ['tour', 'baliste'], fly: ['chauvesouris', 'drake'] };
const MINI = [0, 'capitaine', 'crapaud', 'colosse', 'yeti', 'ver', 'liche', 'capitaine', 'griffon', 'sylve', 'hydre'];
const BUFFS = ['cadence', 'degats', 'portee', 'bouclier', 'arme', 'ultime'];
const EARLY = ['tromblon', 'arbalete', 'flammes', 'roquette', 'gatling', 'givre', 'tesla', 'boomerang'];
// Coût de menace : points de vie, plus morsure, le tout pondéré par la vitesse (moins de temps pour tirer).
const effHp = (t) => { const d = ENEMIES[t], sp = (Math.min(9, d.spd) + 6) / 9; return rawHp(t) * sp + 0.5 * d.bite * sp; };
const rawHp = (t) => { const d = ENEMIES[t]; return d.hp * (d.fam === 'blinde' ? 1.15 : d.fam === 'spectral' ? 1.4 : 1) + (d.shield || 0) * 0.7 + (d.split ? d.split.n * 0.8 : 0); };

class Ctx {
  constructor(L, w, rng, start) {
    this.L = L; this.world = w; this.r = rng; this.W = L.width; this.hw = L.width / 2; this.q = L.width / 4; this.E = start; this.n = L.n; this.idx = L.index; this.out = []; this.pairN = 0; this.k = L.k; this.masque = L.mutators.includes('masque'); this.lastArme = [];
    this.P = 1; this.ramp = 0.6; this.jack = 0; this.gk = L.n <= 2 ? 0.75 : 0.56; this.pool = w.pool.filter(([, from]) => L.index >= from || L.index === 0); this.fams = {}; this.types = new Set(); this.trapI = 0;
  }
  add(o) { this.out.push(o); }
  side() { return this.r.chance(0.5) ? 1 : -1; }
  nice(v, raw) { v = Math.max(3, raw ? v : v * this.gk); return v < 25 ? Math.round(v) : v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10; }
  grow(g) { this.E = Math.min(900, this.E + g * this.gk * (1 + this.n * 0.002) * 1.1); this.P *= 1.012; }
  has(t) { return this.pool.some(([x]) => x === t) ? t : null; }
  pick(role) { if (role === 'any') return this.r.weighted(this.pool.filter(([t]) => !['tour', 'baliste', 'gobelin', 'necro', 'chaman', 'golem', 'drake'].includes(t))); const L = this.pool.filter(([t]) => (ROLES[role] || []).includes(t)); if (!L.length) { if (role === 'structure' || role === 'fly' || role === 'support') return null; return this.has('squelette') || 'fantassin'; } return this.r.weighted(L.map(([t, , w]) => [t, w])); }
  buff() { return this.r.pick(BUFFS); }
  arme() { let P = this.n <= 3 ? EARLY : WEAPON_IDS.filter((x) => x !== 'mousquet'); P = P.filter((x) => !this.lastArme.includes(x)); const id = this.r.pick(P); this.lastArme.push(id); if (this.lastArme.length > 5) this.lastArme.shift(); return { t: 'arme', id }; }
  // part = fraction du budget de feu disponible pendant l'approche
  mk(x, z, part, o = {}) {
    let type = o.type || null, mix = o.mix || null; if (!type && !mix) type = this.pick(o.role || 'any') || 'fantassin'; const mut = this.L.mutators;
    if (mut.includes('geants') && type && !ENEMIES[type].elite && this.r.chance(0.3)) type = this.has('brute') || this.has('golem') || type;
    const hp = mix ? mix.reduce((s, [t, w]) => s + effHp(t) * w, 0) / mix.reduce((s, [, w]) => s + w, 0) : effHp(type); let budget = part * this.k * this.P * this.ramp * firepower(this.E) * 4.1; const ranged = o.role === 'ranged' || type === 'archer'; if (ranged) budget *= 0.5; if (mut.includes('nuees')) budget *= 1.9; let n = budget / hp; const main = type || mix[mix.length - 1][0]; n = Math.max(ENEMIES[main].r > 0.6 ? 1 : hp > 4 ? 2 : 4, Math.round(n)); const cap = ENEMIES[main].r > 0.6 ? 9 : 72, rep = n > cap ? Math.ceil(n / cap) : 1; n = Math.round(n / rep);
    if (type) this.note(type, n * rep * hp); else for (const [t, w] of mix) this.note(t, (n * rep * hp * w) / 6);
    return { k: 'horde', type, mix, n, rep, x, z, w: o.w || Math.min(this.hw - 0.6, 2.2), shape: o.shape || (this.r.chance(0.2) ? 'colonne' : 'disque'), aggro: o.aggro || this.r.range(14, 19), flank: o.flank || (type === 'loup' && this.r.chance(0.5) ? 1 : 0), dz: o.dz || 0, t: o.t, E: Math.round(this.E) };
  }
  note(t, v) { this.types.add(t); const f = ENEMIES[t].fam; this.fams[f] = (this.fams[f] || 0) + v; }
  H(x, z, part, o) { this.add(this.mk(x, z, part, o)); }
  one(type, x, z) { this.note(type, effHp(type)); const hk = Math.max(1, (firepower(this.E) * this.k * 1.1) / effHp(type)) ** 0.6; this.add({ k: 'horde', type, n: 1, rep: 1, x, z, w: 0.1, shape: 'disque', aggro: 22, E: Math.round(this.E), hpK: type === 'gobelin' ? Math.max(1, firepower(this.E) * 1.5 / effHp(type)) : hk }); }
  gate(x, z, w, op, val, o = {}) { if (op === 'x' && !o.pair) { if (this.jack >= 2 || this.E > 170) { op = '+'; val = this.nice(this.E * 0.7); } else this.jack++; } const g = { k: 'gate', x, z, w, op, val, pair: o.pair === 1 ? this.pairN || (this.pairN = 1) : o.pair || 0, move: o.move && o.move.amp ? o.move : null, side: x < 0 ? -1 : 1 }; if (op === 'buff') { g.buff = val; g.val = 0; } if (o.grow) { g.cost = (firepower(this.E) * 1.5) / Math.max(3, this.E * 0.36 * o.grow); g.cap = this.nice(this.E * 0.8 * Math.min(1.5, Math.max(0.6, o.grow))) + (op === '+' ? val : 0); if (g.cost < 0.25) { g.step = Math.ceil(0.25 / g.cost); g.cost *= g.step; } } if (this.masque && op !== 'buff' && this.r.chance(0.5)) g.hidden = true; this.add(g); return g; }
  pair(z, A, B, keep) { // au plus deux portes × par niveau : elles restent des événements
    const ix = A[0] === 'x' ? 0 : B[0] === 'x' ? 1 : -1; if (ix >= 0) { if (this.jack >= 2 || this.E > 170) { const v = ['+', this.nice(this.E * 0.55)]; if (ix) B = v; else A = v; } else { this.jack++; const o = ix ? A : B; if (o[0] === '+') o[1] = this.nice(o[1] / this.gk, true); this.E *= 1 + ((ix ? B[1] : A[1]) - 1) * 0.35; } } this.pairN = (this.pairN || 0) + 1; const p = this.pairN + 1000, w = this.hw - 0.25; if (!keep && this.r.chance(0.5)) [A, B] = [B, A]; [[-this.q, A], [this.q, B]].forEach(([x, g]) => this.gate(x, z, w, g[0], g[1], { ...(g[2] || {}), pair: p })); }
  crate(x, z, part, content, o = {}) { this.add({ k: 'crate', x, z, n: Math.max(5, Math.round(firepower(this.E) * part * 0.75)), r: o.r || Math.min(0.95, 0.78 + this.E * 0.001), content }); if (this.L.mutators.includes('arsenal') && content.t !== 'arme' && this.r.chance(0.5)) this.out[this.out.length - 1].content = this.arme(); }
  bombe(x, z, part = 0.3) { this.add({ k: 'crate', x, z, n: Math.max(3, Math.round(firepower(this.E) * part * 0.6)), r: 0.75, content: { t: 'bombe', dmg: Math.max(12, firepower(this.E) * 0.5) } }); }
  neutral(x, z, n) { this.add({ k: 'neutral', x, z, n }); }
  wall(x, z, len) { this.add({ k: 'wall', x, z, len, w: 0.7, h: 1 }); }
  trapType() { const T = this.world.traps; return T[this.trapI++ % T.length]; }
  trap(z, i) { // piège sur la largeur : il reste toujours un passage
    const t = this.trapType(), W = this.W, r = this.r, s = this.side(), ph = r.range(0, 3);
    switch (t) {
      case 'pics': if (r.chance(0.5)) this.add({ k: 'trap', type: t, x: s * W * 0.2, z, w: W * 0.6, l: 1.4, per: 1e6, ph: 7e5 }); else { this.add({ k: 'trap', type: t, x: -W / 4, z, w: W / 2, l: 1.4, per: 2.6, ph }); this.add({ k: 'trap', type: t, x: W / 4, z, w: W / 2, l: 1.4, per: 2.6, ph: ph + 1.3 }); } break;
      case 'scie': this.add({ k: 'trap', type: t, x: 0, z, w: 1.9, l: 1.9, per: r.range(2.8, 4), ph, amp: W / 2 - 1.1 }); break;
      case 'marteau': for (const x of [-W / 4, W / 4]) this.add({ k: 'trap', type: t, x, z, w: W * 0.36, l: W * 0.36, per: 2.4, ph: x < 0 ? ph : ph + 1.2 }); break;
      case 'rondins': this.add({ k: 'trap', type: t, x: s * W * 0.22, z: z + 16, w: W * 0.56, l: 1, vz: -5 }); this.add({ k: 'trap', type: t, x: -s * W * 0.22, z: z + 26, w: W * 0.56, l: 1, vz: -5 }); break;
      case 'lave': this.add({ k: 'trap', type: t, x: -W / 4, z, w: W / 2 - 0.2, l: 3, per: 3.2, ph }); this.add({ k: 'trap', type: t, x: W / 4, z: z + 1, w: W / 2 - 0.2, l: 3, per: 3.2, ph: ph + 1.6 }); break;
      case 'laser': { const lane = r.int(0, 2), w = W / 3; for (let j = 0; j < 3; j++) if (j !== lane) this.add({ k: 'trap', type: t, x: (j - 1) * w, z, w: w * 0.7, l: 7, per: 3, ph: ph + j * 0.4 }); break; }
      case 'trou': this.add({ k: 'trap', type: t, x: s * W * 0.22, z, w: W * 0.5, l: 4 }); break;
      case 'poison': this.add({ k: 'trap', type: t, x: s * W * 0.2, z, w: W * 0.58, l: 6 }); break;
      case 'glace': this.add({ k: 'trap', type: t, x: 0, z, w: W, l: 10 }); this.add({ k: 'trap', type: 'pics', x: s * W * 0.25, z: z + 1, w: W * 0.45, l: 1.4, per: 1e6, ph: 7e5 }); break;
      case 'sable': this.add({ k: 'trap', type: t, x: s * W * 0.2, z, w: W * 0.6, l: 7 }); break;
      case 'vent': this.add({ k: 'trap', type: t, x: 0, z, w: W, l: 14, dir: s }); this.add({ k: 'trap', type: 'trou', x: s * W * 0.36, z: z + 1, w: W * 0.28, l: 7 }); break;
      case 'mine': for (let j = 0; j < 4; j++) this.add({ k: 'trap', type: t, x: r.range(-this.hw + 0.8, this.hw - 0.8), z: z + r.range(-2.5, 2.5), w: 0.8, l: 0.8 }); break;
    }
    void i;
  }
  trapAt(z, x, w) { const L = this.world.traps.filter((t) => !['vent', 'glace', 'marteau', 'rondins'].includes(t)); const t = L.length ? this.r.pick(L) : 'pics'; const l = t === 'poison' || t === 'sable' ? 6 : t === 'trou' ? 3.5 : t === 'laser' ? 6 : t === 'lave' ? 3 : 1.4; if (t === 'scie') return this.add({ k: 'trap', type: t, x, z, w: 1.7, l: 1.7, per: 2.6, ph: this.r.range(0, 3), amp: Math.max(0.5, w / 2 - 0.85) }); if (t === 'mine') { for (let j = 0; j < 3; j++) this.add({ k: 'trap', type: t, x: x + this.r.range(-w / 2, w / 2), z: z + this.r.range(-2, 2), w: 0.8, l: 0.8 }); return; } this.add({ k: 'trap', type: t, x, z, w, l, per: t === 'pics' ? 1e6 : 3, ph: t === 'pics' ? 7e5 : this.r.range(0, 3) }); }
}

const cache = new Map();
// Des prisonniers ne flottent jamais au-dessus d'un trou ou de lave : ils attendent juste après.
const VIDE = { trou: 1, lave: 1 };
function vaguesHorsPiege(L, out) { // arène : on écarte le groupe vers le centre
  for (const w of L.waves) for (const { o } of w.items || []) if (o.k === 'neutral') for (const t of out) if (t.k === 'trap' && VIDE[t.type]) { const r = 0.42 * Math.sqrt(Math.min(40, o.n)); if (Math.abs(o.x - t.x) < t.w / 2 + r * 1.2 && Math.abs(o.z - t.z) < t.l / 2 + r * 0.85 + 0.3) o.z = t.z - Math.sign(t.z || 1) * (t.l / 2 + r * 0.85 + 0.6); }
}
function horsPiege(out) {
  const T = out.filter((e) => e.k === 'trap' && VIDE[e.type]).sort((a, b) => a.z - b.z);
  for (const n of out) if (n.k === 'neutral') { const r = 0.42 * Math.sqrt(Math.min(40, n.n)); for (const t of T) if (Math.abs(n.x - t.x) < t.w / 2 + r * 1.2 && Math.abs(n.z - t.z) < t.l / 2 + r * 0.85 + 0.3) n.z = t.z + t.l / 2 + r * 0.85 + 0.6; }
}
export function parseId(id) { const [w, i] = id.split('-').map(Number); return { w, i }; }
export function getLevel(id, n = 30) {
  const key = id.startsWith('defi-') ? id + '|' + n : id; if (cache.has(key)) return cache.get(key); let L; if (id === 'infini') return endless(); if (id.startsWith('defi-')) L = daily(id.slice(5), n); else { const { w, i } = parseId(id); L = campaign(w, i); }
  cache.set(key, L); if (cache.size > 40) cache.delete(cache.keys().next().value); return L;
}

function base(id, world, index, n, mode, seed, nom, dForce) {
  const w = WORLDS[world - 1], r = makeRng(seed), T = TUNING[id] || {}, D = Math.sqrt(dForce || T.d || 1);
  const L = { id, world, index, n, nom, mode, seed, theme: w.theme, rule: w.rule, variant: (index - 1 + world) % 4, ambience: AMBIANCES[[0, 1, 0, 3, 2, 0, 1, 3, 2, 1, 0, 2][(index - 1) % 12]], mutators: [], width: r.pick([9, 9.6, 10, 10.4, 11]), curve: mode === 'arene' || mode === 'defense' ? [0, 0] : [r.pick([-0.0022, -0.0012, 0, 0.0012, 0.0022]), r.pick([-0.0022, -0.0012, -0.0006, 0.0008])], hpBase: expectedPower(n), hpMul: D, boss: null, entities: [], waves: null, chaser: null, objectives: [], intel: null, goldK: 1 + n * 0.075, winGold: Math.round(70 + n * 16), speed: Math.min(7, 5.6 + n * 0.012), length: 400 };
  L.k = 0.72 + 0.0022 * n + [0, 0.02, 0.04, 0, 0.05, 0.02, 0.06, 0.05, 0.08, 0.06, 0.1, 0.05][(index - 1) % 12]; L.k *= D; return { L, w, r };
}
const MUTS = ['veloce', 'geants', 'masque', 'dore', 'volatile', 'brume', 'etroit', 'pieges', 'arsenal', 'nuees'];
export function campaign(wi, i, dForce) {
  const n = (wi - 1) * LEVELS_PER_WORLD + i, id = levelId(wi, i), order = MODE_ORDER.slice(); if (wi % 3 === 2) { [order[1], order[2]] = [order[2], order[1]]; [order[7], order[8]] = [order[8], order[7]]; } if (wi % 3 === 0) { [order[3], order[5]] = [order[5], order[3]]; [order[9], order[10]] = [order[10], order[9]]; }
  const { L, w, r } = base(id, wi, i, n, order[i - 1], hashStr('LA' + id), WORLDS[wi - 1].noms[i - 1], dForce);
  if (i === 2 && wi === 1) L.mutators.push('arsenal'); else if ([4, 7, 8, 10, 11].includes(i) || (i === 2 && wi > 1)) { let m = r.pick(MUTS); if (L.mode === 'poursuite' && ['geants', 'nuees', 'volatile', 'pieges', 'arsenal'].includes(m)) m = 'dore'; if (['arene', 'defense'].includes(L.mode) && ['pieges', 'etroit', 'masque'].includes(m)) m = 'arsenal'; if (L.mode === 'arene' && m === 'volatile') m = 'veloce'; L.mutators.push(m); if (wi >= 7 && i === 11) L.mutators.push(m === 'veloce' ? 'geants' : 'veloce'); }
  if (L.mutators.includes('etroit')) L.width = 7.6; compose(L, w, r, expectedStart(n)); objectives(L, r); return L;
}
function daily(date, n = 30) { // la carte et les règles viennent de la date, la force suit le joueur
  const seed = hashStr('defi' + date), r0 = makeRng(seed), wi = r0.int(1, 10), mode = r0.pick(['assaut', 'siege', 'defense', 'arene', 'poursuite', 'boss']); const { L, w, r } = base('defi-' + date, wi, 7, n, mode, seed, 'Défi du ' + date.split('-').reverse().slice(0, 2).join('/'), 3.5);
  L.daily = true; L.mutators = r.shuffle(MUTS.filter((m) => m !== 'etroit' && !(['arene', 'defense'].includes(mode) && ['pieges', 'masque'].includes(m)) && !(mode === 'poursuite' && ['pieges', 'arsenal'].includes(m)))).slice(0, 2); L.winGold = Math.max(900, L.winGold); compose(L, w, r, expectedStart(n)); objectives(L, r); return L;
}

function compose(L, w, r, start) {
  const c = new Ctx(L, w, r, start); L.start = start;
  if (L.mode === 'defense' || L.mode === 'arene') waves(L, c); else if (L.mode === 'poursuite') chase(L, c); else road(L, c);
  horsPiege(c.out); if (L.mode === 'arene') vaguesHorsPiege(L, c.out); L.entities = c.out.sort((a, b) => a.z - b.z); goldNorm(L); finishIntel(L, c); return L;
}
// L'or des éliminations est ramené à une enveloppe par niveau : l'économie ne dépend pas du nombre d'ennemis.
function goldNorm(L) {
  let g = 1; const add = (h) => { if (h.k !== 'horde' || h.type === 'gobelin') return; const v = h.type ? ENEMIES[h.type].gold : h.mix.reduce((a, [t, w]) => a + ENEMIES[t].gold * w, 0) / h.mix.reduce((a, [, w]) => a + w, 0); g += v * h.n * h.rep; };
  for (const e of L.entities) add(e); for (const w of L.waves || []) for (const it of w.items || []) add(it.o); if (L.chaser) g += L.chaser.n * 1.5; L.killGold = 130 + L.n * 26; L.goldK = L.killGold / g; L.lootK = 1 + L.n * 0.12;
}
function choose(L, c, used, mode) { const P = Object.values(SEGMENTS).filter((s) => s.w > 0 && s.modes.includes(mode) && (L.n >= s.min || L.world >= 2 && s.min <= 14) && !used.includes(s.id)); const lastTags = used.length ? SEGMENTS[used[used.length - 1]].tags : []; const s = c.r.weighted(P.map((x) => [x, x.w * (x.tags.some((t) => lastTags.includes(t)) ? 0.35 : 1) * (L.mutators.includes('pieges') && x.trap ? 2.5 : 1)])); used.push(s.id); if (used.length > 9) used.shift(); return s; }
function road(L, c) {
  const boss = L.mode === 'boss', siege = L.mode === 'siege', first = L.n === 1; let z = 6; const used = ['ouverture'];
  if (L.n === 2) c.add({ k: 'tip', z: 5, txt: 'Deux armes, un bouton : échangez selon l’ennemi' }); if (L.n === 8) c.add({ k: 'tip', z: 5, txt: 'Un ennemi dépassé ne revient pas : contourner une brute est un vrai choix' }); z += SEGMENTS.ouverture.fn(c, z);
  let plan = boss ? ['s', 's', 'A', 's', 's', 'A'] : siege ? ['s', 'B', 'A', 's', 's', 'B', 'A', 's'] : ['s', 's', 'A', 's', 's', 's', 'A', 's', 's']; if (L.mutators.includes('pieges')) plan.splice(plan.length - 1, 0, 'A'); if (first) plan = ['s', 'A', 's', 's', 'A', 's']; if (L.world >= 5 && !boss) plan.splice(4, 0, 's');
  const forced = first ? ['barilGardien', 'bataille', 'champDeTir', 'bombes'] : L.n === 2 ? ['fourche', 'champDeTir', 'kamikazes', 'porteInvestir'] : [];
  let step = 0; for (const p of plan) {
    c.ramp = 0.58 + 1.15 * (step++ / plan.length); // la pression monte tout au long du niveau
    if (p === 'A') { c.add({ k: 'altar', z: z + 3 }); c.P *= 1.12; c.E *= 1.06; z += 8; continue; }
    if (p === 'B') { z += barricade(L, c, z, false); continue; }
    const s = forced.length ? SEGMENTS[forced.shift()] : choose(L, c, used, L.mode); if (s && !used.includes(s.id)) used.push(s.id); const len = s.fn(c, z); if (L.mutators.includes('pieges') && !s.trap && c.r.chance(0.7)) c.trap(z + len - 2, 1); z += len + 3;
  }
  if (L.mutators.includes('dore')) c.one('gobelin', 0, 120);
  if (boss) { const id = L.index === 12 ? c.world.boss : L.daily ? c.world.boss : MINI[L.world], mini = L.index !== 12 && !L.daily; L.boss = id; const hp = firepower(c.E) * L.hpBase * (26 + L.world * 1.4) * (0.9 + L.k * 0.4); const add = mini ? c.pick('grunt') : undefined; const bz = z + 28; c.add({ k: 'boss', id, z: bz, hp: hp * c.P, mini, add, E: Math.round(c.E) }); c.fams.boss = 6 * firepower(c.E) * 4; L.length = bz - 12; L.bossName = mini ? L.nom : null; return; }
  if (siege) { z += barricade(L, c, z, true); L.length = z; return; }
  // finale : la plus grosse horde du niveau, en profondeur
  c.ramp = 1.7; const f = 1.1 + 0.03 * L.world; c.pair(z + 6, ['+', c.nice(c.E * 0.45), { grow: 0.8 }], ['x', c.E < 60 ? 2 : 1.5]); c.grow(c.E * 0.4); c.H(-c.q, z + 24, f * 0.55, { role: 'any' }); c.H(c.q, z + 24, f * 0.55, { role: 'any' }); c.H(0, z + 32, f * 1.25, { role: 'grunt', shape: 'colonne', w: c.hw - 1 }); const el = c.pick('elite'); if (el && L.n > 2) c.H(0, z + 40, f * 0.55, { type: el }); L.length = z + 28;
}
function barricade(L, c, z, final) {
  const hp = firepower(c.E) * L.hpBase * (final ? 9.5 : 6), w = []; for (let i = 0; i < 3; i++) w.push({ ...c.mk(c.r.pick([-c.q, 0, c.q]), 0, 0.4, { role: i === 1 ? 'any' : i === 2 ? 'fast' : 'grunt' }), t: 3.6 }); c.pair(z + 6, ['+', c.nice(c.E * 0.4), { grow: 0.8 }], ['buff', c.r.pick(['degats', 'cadence'])]); c.H(0, z + 18, 0.6, { role: 'ranged', shape: 'ligne', w: c.hw - 1 }); const st = c.pick('structure'); if (st) { c.one(st, -c.hw + 1.1, z + 25); if (final || L.world > 4) c.one(st, c.hw - 1.1, z + 25); } c.add({ k: 'bar', z: z + 28, hp, final, waves: w }); c.fams.structure = (c.fams.structure || 0) + firepower(c.E) * 6; c.grow(c.E * 0.25); if (final) { c.H(0, z + 38, 0.9, { role: 'any' }); return 44; } return 34;
}
function chase(L, c) {
  let z = 4; const used = []; c.E = L.start; z += SEGMENTS.p_portes.fn(c, z) + 2; used.push('p_portes'); const plan = ['s', 's', 'A', 's', 's', 's', 'A', 's']; if (L.mutators.includes('dore')) c.one('gobelin', 0, 120); let step = 0; for (const p of plan) { c.ramp = 0.6 + 0.9 * (step++ / plan.length); if (p === 'A') { c.add({ k: 'altar', z: z + 3 }); c.P *= 1.12; c.E *= 1.06; z += 8; continue; } const s = choose(L, c, used, 'poursuite'); z += s.fn(c, z) + 2; } c.pair(z + 8, ['x', c.E < 90 ? 2 : 1.5], ['+', c.nice(c.E * 0.8)]); c.grow(c.E * 0.7); L.length = z + 20; L.speed *= 1.14; if (L.n < 13) c.add({ k: 'tip', z: 34, txt: 'La horde vous suit : pièges et mêlées vous ralentissent et la rapprochent' });
  const g = c.pick('grunt'), t = c.pick('any'), tk = c.pick('tank'), mix = [[g, 7], [t, 2], [tk, 1]], hp = (effHp(g) * 7 + effHp(t) * 2 + effHp(tk)) / 10; const n = Math.max(80, Math.round((firepower(c.E) * c.P * 7.5 * L.k) / hp + c.E * 0.35)); L.chaser = { n: c.nice(n), gap: 13, mix, E: c.E }; for (const [x, w] of mix) c.note(x, w * n * hp * 0.1);
}
function wave(c, num, k, o = {}) { // une vague = 2 à 4 groupes, parfois un butin à saisir pendant le combat
  const r = c.r, items = [], free = c.L.mode === 'arene', G = free ? r.int(3, 4) : r.int(2, 4); let t = 0; const roles = num < 3 ? ['grunt', 'fast', 'grunt'] : ['grunt', 'any', 'fast', 'tank', 'ranged', 'any'];
  for (let g = 0; g < G; g++) { const role = g === 0 ? 'grunt' : r.pick(roles), h = c.mk(free ? 0 : r.pick([-c.q, 0, c.q]), 0, (k * (free ? 1.5 : 2.1)) / G, { role }); delete h.z; items.push({ t, ang: r.range(0, 6.28), o: h }); t += free ? r.range(1.2, 2.6) : r.range(1.4, 3.2); }
  if (o.elite) { const e = c.pick('elite'); if (e) { const h = c.mk(0, 0, k * 0.55, { type: e }); delete h.z; items.push({ t: t * 0.5, ang: r.range(0, 6.28), o: h }); } } if (o.sup) { const e = c.pick('support'); if (e) { const h = c.mk(0, 0, 0.25, { type: e }); delete h.z; items.push({ t: 1.5, ang: r.range(0, 6.28), o: h }); } }
  const W = c.W, z = 40, vz = -4.6, E = c.L.endless ? Math.min(c.E, 40 + num * 8) : c.E, pr = 5000 + num * 3;
  if (free) { const spot = () => { const a = r.range(0, 6.28), R = r.range(4, W * 1.15); return [Math.sin(a) * R, Math.cos(a) * R]; }; const [gx, gz] = spot(); items.push({ t: 0.5, o: { k: 'gate', x: gx, z: gz, w: 3.2, op: '+', val: c.nice(E * 0.3), ttl: 13, vz: 0 } }); const [hx, hz] = spot(); items.push({ t: 3, o: r.chance(0.5) ? { k: 'gate', x: hx, z: hz, w: 3.2, op: 'buff', buff: c.buff(), val: 0, ttl: 11, vz: 0 } : { k: 'neutral', x: hx, z: hz, n: c.nice(E * 0.3), vz: 0 } }); if (num % 2 === 1 || c.L.mutators.includes('arsenal')) { const [x, y] = spot(); items.push({ t: 1, o: { k: 'crate', x, z: y, n: Math.round(firepower(E) * 0.8), r: 0.85, vz: 0, content: c.arme() } }); } }
  else { const w = W / 2 - 0.3, v = c.nice(E * 0.3); if (r.chance(0.8)) { const alt = r.chance(0.5) ? { op: 'buff', buff: c.buff(), val: 0 } : { op: '-', val: c.nice(v * 0.8), cost: Math.max(0.3, (firepower(E) * 1.4) / (E * 0.5)), cap: Math.round(v * 1.8) }; const s = r.chance(0.5) ? 1 : -1; items.push({ t: 1.2, o: { k: 'gate', x: s * W / 4, z, w, op: '+', val: v, vz, pair: pr, cost: Math.max(0.3, (firepower(E) * 1.5) / (E * 0.4)), cap: Math.round(v * 2.2) } }, { t: 1.2, o: { k: 'gate', x: -s * W / 4, z, w, vz, pair: pr, ...alt } }); } if (num % 2 === 1 || c.L.mutators.includes('arsenal')) items.push({ t: 4.5, o: { k: 'crate', x: r.pick([-c.q, 0, c.q]), z, n: Math.round(firepower(E) * 0.9), r: 0.85, vz: -4, content: c.arme() } }); else if (r.chance(0.6)) items.push({ t: 5, o: { k: 'neutral', x: r.pick([-c.q, c.q]), z, n: c.nice(E * 0.35), vz: -4.4 } }); if (r.chance(0.35)) items.push({ t: 2.5, o: { k: 'crate', x: r.pick([-c.q, 0, c.q]), z: 38, n: Math.round(firepower(E) * 0.3), r: 0.75, vz: -3.2, content: { t: 'bombe', dmg: Math.max(12, firepower(E) * 0.5) } } }); }
  c.grow(E * 0.42); return { num, items, max: free ? 22 : 26, rest: 0.8 };
}
function waves(L, c) {
  const N = Math.min(9, 6 + Math.floor(L.n / 30)), out = []; c.E = Math.max(16, c.E * 1.2); for (let i = 1; i <= N; i++) { c.ramp = 1; const k = 0.5 + (1.35 * i) / N + (i === N ? 0.3 : 0); out.push(wave(c, i, k, { elite: i % 3 === 0 || i === N, sup: L.n > 5 && i % 4 === 2 })); if (i === 1 || i === 3 || i === 5 || i === 7) { out.push({ altar: true }); c.P *= 1.12; } } if (L.mutators.includes('dore')) out[0].items.push({ t: 2, ang: 1, o: { k: 'horde', type: 'gobelin', n: 1, rep: 1, x: 0, w: 0.1, shape: 'disque' } });
  L.waves = out; L.waveCount = N; L.length = 60; if (L.mode === 'arene') { const R = L.width * 1.6, r = c.r; c.pool = c.pool.filter(([t]) => t !== 'baliste'); for (let i = 0; i < 3 + (L.n > 20 ? 2 : 0); i++) { const a = r.range(0, 6.28), d = r.range(R * 0.45, R * 0.8), t = r.pick(c.world.traps.filter((x) => !['rondins', 'vent', 'laser', 'glace', 'marteau'].includes(x)).concat('pics')); c.add({ k: 'trap', z: Math.cos(a) * d, x: Math.sin(a) * d, type: t, w: t === 'scie' ? 1.9 : t === 'mine' ? 0.8 : 3, l: t === 'scie' ? 1.9 : t === 'mine' ? 0.8 : 3, per: t === 'pics' ? 2.8 : 3.4, ph: r.range(0, 3), amp: t === 'scie' ? 3 : 0 }); } }
}
// Mode Infini : arène ou rempart au hasard, vagues calculées à la volée, de plus en plus dures.
export function endless(seed = (Date.now() / 1000) | 0, n = 20) {
  const r0 = makeRng(seed), wi = r0.int(1, 10), mode = r0.pick(['arene', 'defense']); const { L, w, r } = base('infini', wi, 12, n, mode, seed, 'Mode Infini'); L.boss = null; L.hpMul = 1; L.k = 0.8; L.winGold = 0; const c = new Ctx(L, w, r, expectedStart(n)); L.start = c.E; waves(L, c); L.entities = c.out.sort((a, b) => a.z - b.z); L.waves = L.waves.slice(0, 2); L.waveCount = 0; let num = 1, alt = 0;
  const paie = (V, k) => { let g = 1; for (const { o: h } of V.items || []) if (h.k === 'horde' && h.type !== 'gobelin') g += (h.type ? ENEMIES[h.type].gold : h.mix.reduce((a, [t, p]) => a + ENEMIES[t].gold * p, 0) / h.mix.reduce((a, [, p]) => a + p, 0)) * h.n * h.rep; L.goldK = ((30 + 5 * n) * (1 + 0.03 * k)) / g; return V; }; paie(L.waves[0], 1); // or par vague borné
  L.endless = (idx, sim) => { if (++alt % 3 === 0) return { altar: true }; num++; c.E = Math.max(20, sim.squad.count); const ref = expectedPower(n); const S = sim.S, wl = Math.max(...sim.squad.weapons.filter(Boolean).map((x) => x.lvl)); const pow = Math.max(1, (S.dmg * S.rof * (1 + S.crit * (S.critMul - 1)) * (1 + 0.09 * (wl - 1))) / ref); if (num % 5 === 0) { const b = WORLDS[(Math.floor(num / 5) + wi) % 10].boss; const w5 = wave(c, num, 0.6, {}); w5.boss = true; w5.items.push({ t: 1.5, o: { k: 'boss', id: b, z: mode === 'arene' ? sim.squad.z + 13 : 17, hp: firepower(c.E) * ref * pow ** 0.8 * (13 + num * 1.3), mini: num < 20 } }); return paie(w5, num); } c.ramp = 1; c.k = 0.8 * pow ** 0.75 * (1 + num * 0.055) * (num > 10 ? 1.09 ** (num - 10) : 1); return paie(wave(c, num, 0.75 + num * 0.03, { elite: num % 2 === 0, sup: num % 4 === 1 }), num); };
  L.objectives = [{ id: 'gagner', txt: 'Tenez le plus longtemps possible' }]; finishIntel(L, c); return L;
}
function finishIntel(L, c) {
  const tot = Object.values(c.fams).reduce((a, b) => a + b, 0) || 1, fams = {}; for (const [f, v] of Object.entries(c.fams)) { const p = v / tot; if (p > 0.035) fams[f] = Math.round(p * 100) / 100; } const score = (el) => Object.entries(fams).reduce((s, [f, p]) => s + p * (MULT[el][f] || 1), 0);
  const els = Object.keys(ELEMENTS).map((e) => [e, score(e)]).sort((a, b) => b[1] - a[1]); L.intel = { fams, enemies: [...c.types], reco: els.slice(0, 3).map((x) => x[0]), scores: Object.fromEntries(els.map(([e, s]) => [e, Math.round(s * 100) / 100])) }; L.power = Math.round(Math.min(3700, Math.max(95 + 17 * L.n, 38 * L.n - 80))); void MODES; void WEAPONS;
}
function objectives(L, r) {
  const T = TUNING[L.id] || {}, sv = Math.min(T.surv || 0, 400) || Math.round(L.start * (L.mode === 'boss' ? 1.6 : 2.2)), O = [{ id: 'gagner', txt: L.mode === 'boss' ? 'Battre le boss' : L.mode === 'defense' || L.mode === 'arene' ? 'Survivre à toutes les vagues' : L.mode === 'siege' ? 'Prendre la forteresse' : L.mode === 'poursuite' ? 'Écraser la horde qui vous poursuit' : 'Atteindre la fin' }, { id: 'survivants', v: sv, txt: `Finir avec au moins ${sv} soldats` }];
  const opt = [['pertes', Math.max(15, Math.round((T.loss || sv * 0.9))), (v) => `Perdre moins de ${v} soldats`], ['combo', Math.max(40 + Math.round(L.n * 0.8) + (L.mode === 'poursuite' ? 0 : 20), Math.round((T.combo || 0) * 0.08) * 10), (v) => `Enchaîner ${v} éliminations`]]; const nbBarils = L.entities.filter((e) => e.k === 'crate').length; if (['assaut', 'siege', 'boss'].includes(L.mode) && nbBarils >= 3) opt.push(['barils', L.n < 6 ? 3 : Math.min(4, nbBarils), (v) => `Briser ${v} barils`]); if (L.mode !== 'defense' && L.mode !== 'arene') opt.push(['pieges', Math.max(5, Math.round(L.start * 0.25), T.trap || 0), (v) => `Perdre moins de ${v} soldats dans les pièges`]); if (L.mode === 'poursuite') opt.push(['armee', Math.round(sv * 1.8), (v) => `Réunir ${v} soldats en même temps`]); if (L.mode === 'boss') opt.push(['ultime', 1, () => 'Utiliser l’ultime une fois au maximum']);
  const [id, v, f] = r.pick(opt); O.push({ id, v: id === 'pertes' || id === 'pieges' ? v - 1 : v, txt: f(v) }); L.objectives = O;
}
