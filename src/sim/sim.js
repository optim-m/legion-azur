// Moteur de jeu pur (aucun DOM, aucun rendu) : pas fixe, déterministe à graine égale, exécutable dans Node pour les robots de test.
// Règle d'or : un soldat compté = un soldat dans `soldiers`. Rien n'est arrondi, rien n'est caché.
import { makeRng } from '../core/rng.js';
import { WEAPONS } from '../data/weapons.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { PERKS, RARETES } from '../data/perks.js';
import { HEROES, POWERS } from '../data/heroes.js';
import { applyFx, baseStats } from '../meta/stats.js';
import { clamp, hyp, angLerp } from './util.js';
import { VUE, CELL, GX, GZ, nid } from './commun.js';
import { ARMEE_MAX, espace, echelle, nouvelleForme, former, ranger } from './foule.js';
import { issue, gainRival, PHI, PHI_BARIL } from './calcul.js';
import { Armes, FRAG } from './armes.js';
import { Ennemis } from './ennemis.js';
import { Terrain } from './terrain.js';
import { bossStep } from './bosses.js';

const PERK = Object.fromEntries(PERKS.map((p) => [p.id, p]));
const DEMI_ARMEE = 2.75; // demi-largeur maximale de l'armée : 40 % de la route, jamais plus
const TR = 0.25, TN = 1024; // trace : position latérale de la tête à chaque quart d'unité parcouru

export class Sim {
  constructor(level, o = {}) {
    this.level = level; this.mode = level.mode; this.width = level.width; this.headless = !!o.headless;
    this.id0 = nid(); this.rng = makeRng((level.seed ^ (o.seed || 0)) >>> 0);
    this.S = o.stats ? JSON.parse(JSON.stringify(o.stats)) : baseStats();
    const diff = o.diff || 'normal'; this.diff = diff;
    this.hpK = (diff === 'cauchemar' ? 1.35 : diff === 'difficile' ? 1.15 : 1) * (level.hpMul || 1);
    this.biteK = diff === 'cauchemar' ? 1.22 : diff === 'difficile' ? 1.1 : 1; // difficulté : effectifs rouges, barils et pièges augmentés
    if (o.morale) this.S.dmg *= 1 + o.morale;
    this.mut = Object.fromEntries((level.mutators || []).map((m) => [m, true]));
    this.time = 0; this.phase = 'intro'; this.introT = 1.1; this.events = []; this.timeScale = 1; this.progress = 0;
    this.soldiers = []; this.enemies = []; this.groups = new Map(); this.shots = []; this.eshots = []; this.beams = []; this.gates = []; this.crates = [];
    this.neutrals = []; this.walls = []; this.traps = []; this.barricades = []; this.zones = []; this.altars = []; this.pickups = []; this.allies = []; this.forks = [];
    this.boss = null; this.chaser = null; this.sched = []; this.dead = []; this.perks = []; this.offer = null; this.ordre = 0;
    this.stats = { kills: 0, combo: 0, comboT: 0, bestCombo: 0, gold: 0, dmg: 0, losses: 0, trapLosses: 0, meleeLosses: 0, shotLosses: 0, bossLosses: 0, shotsFired: 0, time: 0, gatesTaken: 0, crates: 0, recruits: 0, goblins: 0, bossKills: 0, ults: 0, choix: 0, bons: 0, lastCause: '' };
    const eq = o.equip || { weapons: ['mousquet', null], hero: 'azur', power: 'grenade' }, wl = o.weaponLv || {};
    const W = eq.weapons.map((id) => (id && WEAPONS[id] ? { id, lvl: wl[id]?.lvl || 1, evo: wl[id]?.evo || null } : null));
    this.heroDef = HEROES[eq.hero] || HEROES.azur; this.weaponLv = wl;
    const n0 = o.effectif || Math.max(1, Math.round((level.start || 10) * (1 + this.S.start / 100) * (1 + (o.morale || 0)))); this.depart = n0;
    // q.z = premier rang ; le corps de l'armée s'étend derrière sur q.len. q.dir = -1 une fois l'armée retournée face à la horde.
    this.squad = { x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, tx: 0, count: 0, halfW: 0.5, halfL: 0.5, len: 1, s: 0.8, ech: 1, dir: 1, heading: 0, heroId: eq.hero, weapons: W, cur: 0, firing: false, shield: 0, shieldMax: 0, shieldT: 9, invuln: 0, dash: 0, slowT: 0, maxCount: 0, turned: false, blocked: false, choc: 0, cote: 0 };
    this.F = nouvelleForme(); this.trace = new Float32Array(TN); this.sale = true; this.rangT = 0; this.pas = 0;
    this.cool = [0, 0]; this.spool = 0; this.wcache = [null, null]; this.lossAcc = 0; this.stormT = 0; this.aimT = 0; this.targets = [];
    this.ult = { charge: this.S.ultStart, id: this.heroDef.ult.id, active: 0 };
    this.power = { id: eq.power, cd: 3, cdMax: POWERS[eq.power].cd, active: 0 };
    this.camZ = 0; this.pcamZ = 0; this.ptr = 0; this.revived = 0; this.speedK = 1; this.pull = null; this.buffs = {};
    this.head = new Int32Array(GX * GZ); this.gz0 = 0; this.gx0 = 0; this.colZ = new Float32Array(48); this.colRef = new Array(48).fill(null);
    // Duel : l'armée rouge grossit de tout ce que le joueur laisse. finale : effectif de la dernière armée, connu dès le départ.
    this.rival = level.rival ? { n: Math.round(level.rival * this.biteK), n0: level.rival } : null;
    this.finale = level.finale ? Math.round(level.finale * this.biteK) : 0; this.finaleG = null; this.finaleT = 0;
    if (level.chaser) { const c = level.chaser, n = Math.round(c.n * this.biteK); this.chaser = { z: -c.gap - 4, pz: -c.gap - 4, n, n0: n, gap: c.gap, room: Math.min(c.gap, 10), recul: 0, warn: 0, heurt: 0, pp: 0, mix: c.mix }; }
    for (let i = 0; i < n0; i++) this.recrue(0, 0); this.squad.maxCount = n0; this.formation(true); for (const s of this.soldiers) { s.x = s.px = s.fx; s.z = s.pz = -s.fd; s.t = 1; }
    if (this.S.startPerk) this.pendingPerk = this.S.startPerk;
  }
  emit(e) { if (!this.headless) this.events.push(e); }

  // ------------------------------------------------------------------ commandes du joueur
  setTarget(x) { this.squad.tx = x; }
  swap() { const q = this.squad; if (!q.weapons[1 - q.cur]) return false; q.cur = 1 - q.cur; this.spool = 0; this.emit({ e: 'swap', cur: q.cur }); return true; }
  usePower() {
    if (this.phase !== 'run' || this.power.cd > 0) return false; const p = this.power, q = this.squad, d = q.dir; p.cd = p.cdMax / this.S.power;
    this.emit({ e: 'pouvoir', id: p.id, x: q.x, z: q.z });
    if (p.id === 'grenade') { const t = this.nearestTarget(q.x, q.z, 26); const x = t ? t.x : q.x, z = t ? t.z + 0.9 * d : q.z + 11 * d; this.after(0.35, () => this.explode(x, z, 3.1 * this.S.aoe, this.frappe(0.07), 'explosif', true, null, true)); }
    else if (p.id === 'bouclier') { this.proteger(0.08); p.active = 1.2; }
    else if (p.id === 'ruee') { q.dash = 1.8; p.active = 1.8; }
    else if (p.id === 'tourelle') { this.allies.push({ id: nid(), type: 'tourelle', x: q.x + 1.6, z: q.z, px: q.x + 1.6, pz: q.z, face: 0, t: 0, life: 8, cd: 0 }); p.active = 8; }
    else if (p.id === 'clairon') this.gain(Math.max(5, Math.round(q.count * 0.07)), 'clairon');
    else if (p.id === 'leurre') { const z = q.z + 11 * d; this.allies.push({ id: nid(), type: 'leurre', x: q.x, z, px: q.x, pz: z, face: 0, t: 0, life: 4 }); }
    return true;
  }
  useUlt() {
    if (this.phase !== 'run' || this.ult.charge < 100) return false; const q = this.squad, u = this.ult, d = q.dir; u.charge = 0; u.ready = false; this.stats.ults++;
    this.emit({ e: 'ultime', id: u.id, x: q.x, z: q.z }); const P = this.dpsRef();
    if (u.id === 'bombardement') { u.active = 1.6; for (let i = 0; i < 8; i++) this.after(0.25 + i * 0.16, () => { const t = this.densest(34); this.explode(t ? t.x : q.x + this.rng.range(-2, 2), t ? t.z : q.z + d * (6 + i * 2.6), 2.7 * this.S.aoe, this.frappe(0.042), 'explosif', true, null, true); }); }
    else if (u.id === 'barils') { u.active = 2; for (let i = 0; i < 14; i++) this.after(0.2 + i * 0.12, () => { const t = this.densest(34); this.explode(t ? t.x + this.rng.range(-0.8, 0.8) : q.x + this.rng.range(-2.5, 2.5), t ? t.z + this.rng.range(-0.8, 0.8) : q.z + d * this.rng.range(6, 22), 2.2 * this.S.aoe, this.frappe(0.025), 'explosif', true, null, true); }); }
    else if (u.id === 'blizzard') { u.active = 5; for (const e of this.enemies) if (Math.abs(e.z - q.z) < 40) { if (e.boss) e.slowT = 5; else e.frozen = 5; } for (const s of this.eshots) s.life = 0; }
    else if (u.id === 'phalange') { u.active = 4.5; this.proteger(0.3); }
    else if (u.id === 'temps') { u.active = 7; }
    else if (u.id === 'reveil') { u.active = 6; const L = this.dead.slice(-40); while (L.length < 16) L.push(null); for (const p of L) { const HW = this.width / 2 - 0.4, x = clamp((p ? p.x : q.x) + this.rng.range(-1, 1), -HW, HW), z = p && Math.abs(p.z - q.z) < 26 ? p.z : q.z + d * this.rng.range(1, 6); this.allies.push({ id: nid(), type: 'squelette', x, z, px: x, pz: z, face: 0, t: 0, life: 14, dmg: P * 0.1 }); } this.dead.length = 0; this.emit({ e: 'reveil', n: L.length }); }
    return true;
  }
  proteger(part) { const q = this.squad; q.shield = Math.min(Math.max(q.shield, Math.round(q.count * 0.35)), q.shield + Math.max(3, Math.round(q.count * part))); q.shieldT = 0; this.emit({ e: 'protege', x: q.x, z: q.z, n: q.shield }); } // un bouclier absorbe un nombre de pertes, jamais une durée
  after(t, fn) { this.sched.push({ t, fn }); }
  dirZ() { return this.squad.dir; }

  // ------------------------------------------------------------------ cartes d'amélioration
  openAltar(emit = true) {
    const n = Math.max(3, this.S.choices), els = new Set(this.squad.weapons.filter(Boolean).map((w) => WEAPONS[w.id].el));
    const have = Object.fromEntries(this.perks.map((p) => [p.id, p.n])), cards = [], used = new Set();
    for (let k = 0; k < n; k++) {
      const pool = PERKS.filter((p) => !used.has(p.id) && (have[p.id] || 0) < p.max && (!p.need || p.need.some((e) => els.has(e))) && !(p.id === 'arsenal' && !this.squad.weapons[1]) && !(p.id === 'traverse' && !this.squad.weapons.some((w) => w && w.id !== 'roquette' && ['shot', 'bounce'].includes(WEAPONS[w.id].kind))));
      if (!pool.length) break;
      const c = this.rng.weighted(pool.map((p) => { const w = RARETES[p.r].w; const inR = pool.filter((x) => x.r === p.r).length; return [p, (w * (p.r === 'c' ? 1 : 1 + this.S.luck * (p.r === 'l' ? 2.5 : 1.6))) / inR]; }));
      used.add(c.id); cards.push({ id: c.id, nom: c.nom, desc: c.desc, r: c.r, ic: c.ic, have: have[c.id] || 0, max: c.max });
    }
    if (!cards.length) return; this.offer = { cards, rerolls: this.offer ? this.offer.rerolls : this.S.reroll }; this.phase = 'autel'; if (emit) this.emit({ e: 'autel' });
  }
  reroll() { if (!this.offer || this.offer.rerolls <= 0) return false; this.offer.rerolls--; this.openAltar(false); return true; }
  pick(i) {
    if (this.phase !== 'autel' || !this.offer) return false; const c = this.offer.cards[i]; if (!c) return false;
    this.phase = 'run'; this.offer = null; this.addPerk(c.id); this.emit({ e: 'carte', id: c.id }); return true;
  }
  addPerk(id) {
    const p = PERK[id], q = this.squad, cur = this.perks.find((x) => x.id === id); if (cur) cur.n++; else this.perks.push({ id, n: 1 });
    if (p.fx) { applyFx(this.S, p.fx); this.wcache[0] = this.wcache[1] = null; }
    if (p.now) { if (p.now.t === 'soldats') this.gain(Math.max(p.now.min, Math.round(q.count * p.now.pct)), 'carte'); else for (const w of q.weapons) if (w) w.lvl += p.now.n; }
    if (id === 'egide') this.proteger(this.S.shield / 100);
  }

  // ------------------------------------------------------------------ l'armée : effectif et formation
  recrue(x, z, m) { // m : soldat modèle, dont on hérite les portes déjà franchies
    const W = this.width / 2 - 0.15; x = x > W ? W : x < -W ? -W : x;
    const s = { id: nid(), x, z, px: x, pz: z, fx: 0, fd: 0, jx: this.rng.range(-0.16, 0.16), jz: this.rng.range(-0.2, 0.2), t: 0, face: this.squad.heading, cr: m ? m.cr : 0, rl: m ? m.rl : 0, lum: 0, ton: 0, o: 0 };
    this.soldiers.push(s); this.squad.count = this.soldiers.length; this.sale = true; return s;
  }
  formation(net) { // recalcule la forme et la place de chacun
    const q = this.squad, n = this.soldiers.length; q.count = n; if (!n) return; if (n > q.maxCount) q.maxCount = n; q.s = espace(n); q.ech = echelle(n);
    former(this.F, n, DEMI_ARMEE, q.s); const z = q.z, d = q.dir; ranger(this.soldiers, this.F, (s) => (z - s.z) * d); this.sale = false; this.rangT = 3;
    if (net) { q.halfW = this.F.hw; q.len = this.F.len; q.halfL = q.len / 2; }
  }
  gain(n, cause, x, z) { // n recrues d'un coup, qui jaillissent autour de (x, z) ou des rangs
    if (n <= 0 || this.phase === 'perdu' || this.phase === 'gagne') return 0; n = Math.round(n); const q = this.squad, A = this.soldiers, L = A.length, k = Math.min(n, ARMEE_MAX - L); if (!L) return 0;
    for (let i = 0; i < k; i++) { let m, X, Z; if (x === undefined) { m = A[Math.floor(this.rng() * L)]; X = m.x; Z = m.z; } else { m = A[0]; const r = 0.22 * Math.sqrt(i), a = i * 2.4; X = x + Math.cos(a) * r; Z = z + Math.sin(a) * r * 0.8; } const s = this.recrue(X + this.rng.range(-0.2, 0.2), Z + this.rng.range(-0.2, 0.2), m); s.lum = 1; s.ton = 1; }
    if (n > k) this.surplusOr(n - k); q.count = A.length; if (q.count > q.maxCount) q.maxCount = q.count; this.emit({ e: 'gain', x: x ?? q.x, z: z ?? q.z, n, cause }); return k;
  }
  surplusOr(n) { this.addGold(n * 0.25 * (this.level.goldK || 1), this.squad.x, this.squad.z); if (!this.plein) { this.plein = true; this.emit({ e: 'texte', x: this.squad.x, z: this.squad.z, txt: 'Armée au complet', color: '#ffc23d' }); } }
  // Retire des soldats de la liste (marqués s.mort) et tient les comptes. Renvoie le nombre retiré.
  retirer(k, cause, x, z) {
    const q = this.squad, A = this.soldiers, pts = this.headless ? null : []; let j = 0; for (let i = 0; i < A.length; i++) { const s = A[i]; if (!s.mort) A[j++] = s; else if (pts && pts.length < 40) pts.push([s.x, s.z]); } k = A.length - j; if (!k) return 0; A.length = j; q.count = j; this.sale = true;
    const st = this.stats; st.losses += k; st.lastCause = cause; if (cause === 'piege') st.trapLosses += k; else if (cause === 'melee') st.meleeLosses += k; else if (cause === 'tir') st.shotLosses += k; else if (cause === 'boss') st.bossLosses += k;
    this.emit({ e: 'perte', x: x ?? q.x, z: z ?? q.z, n: k, cause, pts });
    if (j === 0) {
      if (this.S.revive > this.revived) { this.revived++; const n = Math.max(8, Math.round(q.maxCount * 0.4)); for (let i = 0; i < n; i++) { const s = this.recrue(q.x + this.rng.range(-1.5, 1.5), q.z - q.dir * this.rng.range(0, 2)); s.cr = this.ordre; s.lum = 1; s.ton = 2; } this.explode(q.x, q.z + 2 * q.dir, 5, this.frappe(0.12), 'feu', true, null, true); this.emit({ e: 'texte', x: q.x, z: q.z, txt: 'Phénix', color: '#ffc23d' }); this.emit({ e: 'gain', x: q.x, z: q.z, n, cause: 'phenix' }); }
      else this.finish(false);
    }
    return k;
  }
  // n soldats perdus près de (x,z). Renvoie le nombre réellement perdu.
  lose(n, cause, x, z, raw) {
    const q = this.squad, A = this.soldiers; if (this.phase !== 'run' || n <= 0 || !A.length) return 0; n = this.amortir(n, cause, raw); if (n <= 0) return 0;
    this.lossAcc += n; const k = Math.min(A.length, Math.floor(this.lossAcc)); if (k <= 0) return 0; this.lossAcc -= k;
    if (k >= A.length) for (const s of A) s.mort = true;
    else if (cause === 'melee' && x === undefined) for (let i = 0; i < k; i++) A[i].mort = true; // le premier rang tombe
    else { const X = x ?? q.x, Z = z ?? q.z; if (k < 6) for (let r = 0; r < k; r++) { let b = null, bd = 1e9; for (const s of A) { if (s.mort) continue; const d = (s.x - X) ** 2 + (s.z - Z) ** 2; if (d < bd) { bd = d; b = s; } } b.mort = true; } else { const T = A.slice(); for (const s of T) s.o = (s.x - X) ** 2 + (s.z - Z) ** 2; T.sort((a, b) => a.o - b.o); for (let i = 0; i < k; i++) T[i].mort = true; } }
    return this.retirer(k, cause, x, z);
  }
  amortir(n, cause, raw) { // invulnérabilité, cuirasses, bouclier
    const q = this.squad; if (q.invuln > 0) return 0; if (q.dash > 0 && cause === 'piege') return 0; if (!raw) n *= this.S.loss;
    if (q.shield > 0) { const a = Math.min(q.shield, n); q.shield -= a; n -= a; q.shieldT = 0; if (q.shield <= 0) this.emit({ e: 'bouclierbrise', x: q.x, z: q.z }); }
    return n;
  }
  // Paramètres du calcul mental pour l'équipement en cours (voir calcul.js).
  params() { const S = this.S; let p = 1; const w = this.weap(this.squad.cur); if (w) p = (w.dps / w.d.dps) * S.rof * (this.buffs.rof || 1) * (this.buffs.dmg || 1); p /= this.level.hpBase * this.hpK; const d = w ? w.d : { phi: PHI, phiB: PHI_BARIL }; return { phi: (p * d.phi) / PHI, phiB: (p * S.crate * d.phiB) / PHI_BARIL, plus: S.twin ? 2 : 1, recrue: 1, perte: S.loss, piege: S.trap * S.loss, bite: this.biteK }; }
  prevoir(ops, n = this.squad.count) { return Math.floor(issue(n, ops, this.params())); }

  // ------------------------------------------------------------------ grille
  cellOf(x, z) { const i = Math.floor((x - this.gx0) / CELL), j = Math.floor((z - this.gz0) / CELL); return i < 0 || j < 0 || i >= GX || j >= GZ ? -1 : j * GX + i; }
  buildGrid() { const H = this.head, E = this.enemies; H.fill(-1); this.gx0 = -(GX * CELL) / 2; this.gz0 = this.squad.z - (this.squad.turned ? GZ * CELL - 16 : 16); for (let i = 0; i < E.length; i++) { const e = E[i], c = this.cellOf(e.x, e.z); e.nx = -1; if (c >= 0) { e.nx = H[c]; H[c] = i; } } }
  near(x, z, r, fn) { const R = r + 1.1, i0 = Math.max(0, Math.floor((x - R - this.gx0) / CELL)), i1 = Math.min(GX - 1, Math.floor((x + R - this.gx0) / CELL)), j0 = Math.max(0, Math.floor((z - R - this.gz0) / CELL)), j1 = Math.min(GZ - 1, Math.floor((z + R - this.gz0) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = this.head[j * GX + i]; k >= 0;) { const e = this.enemies[k]; if (!e) break; const n = e.nx; if (!e.dead && (e.x - x) ** 2 + (e.z - z) ** 2 < (r + e.r) ** 2) fn(e); k = n; } }

  // ------------------------------------------------------------------ pas de simulation
  step(dt) {
    if (this.phase === 'intro') { this.introT -= dt; this.savePrev(); this.stream(); this.moveSoldiers(dt); if (this.introT <= 0) this.phase = 'run'; return; }
    if (this.phase === 'gagne' || this.phase === 'perdu') { this.savePrev(); this.outro(dt); return; }
    if (this.phase !== 'run') { this.savePrev(); return; }
    if (this.pendingPerk > 0 && this.time > 0.2) { this.pendingPerk--; this.openAltar(); return; }
    this.savePrev(); this.time += dt; this.stats.time = this.time; this.beams.length = 0; this.timeScale = this.ult.id === 'temps' && this.ult.active > 0 ? 0.3 : 1; const edt = dt * this.timeScale; this.pas++;
    if (this.sched.length) this.buildGrid();
    for (let i = 0; i < this.sched.length; i++) { const s = this.sched[i]; s.t -= dt; if (s.t <= 0) { this.sched.splice(i--, 1); s.fn(); if (this.phase !== 'run') return; } }
    this.moveSquad(dt); this.stream(); this.modeStep(edt); if (this.phase !== 'run') return;
    this.buildGrid(); this.buildColumns(); if ((this.aimT -= dt) <= 0) { this.aimT = 0.12; if (this.squad.turned) this.refreshTargets(); }
    const q = this.squad; this.fire(q.cur, dt, 1); if (this.S.offhand && q.weapons[1 - q.cur]) this.fire(1 - q.cur, dt, this.S.offhand);
    this.stepShots(dt); this.stepEnemies(edt); if (this.phase !== 'run') return; if (this.boss) { bossStep(this, edt); if (this.phase !== 'run') return; }
    this.stepEshots(edt); if (this.phase !== 'run') return; this.stepObjects(edt, dt); if (this.phase !== 'run') return; this.stepZones(edt); if (this.phase !== 'run') return; this.stepAllies(dt);
    if (this.sale && --this.rangT <= 0) this.formation(); this.moveSoldiers(dt); this.stepLignes(dt); if (this.phase !== 'run') return; this.timers(dt); this.sweep();
  }
  savePrev() { const f = (L) => { for (const o of L) { o.px = o.x; o.pz = o.z; } }; this.squad.px = this.squad.x; this.squad.pz = this.squad.z; this.pcamZ = this.camZ; f(this.soldiers); f(this.enemies); f(this.shots); f(this.eshots); f(this.crates); f(this.neutrals); f(this.allies); f(this.gates); f(this.traps); if (this.chaser) this.chaser.pz = this.chaser.z; }
  timers(dt) {
    const q = this.squad, st = this.stats; if (q.invuln > 0) q.invuln -= dt; if (q.dash > 0) q.dash -= dt; if (q.slowT > 0) q.slowT -= dt; if (st.comboT > 0 && (st.comboT -= dt) <= 0) st.combo = 0;
    if (this.power.cd > 0) this.power.cd = Math.max(0, this.power.cd - dt); if (this.power.active > 0) this.power.active -= dt; if (this.ult.active > 0) this.ult.active -= dt; else this.ult.charge = Math.min(100, this.ult.charge + 1.5 * this.S.ult * dt); if (this.ult.charge >= 100 && !this.ult.ready) { this.ult.ready = true; this.emit({ e: 'ultpret' }); }
    if (this.S.shield > 0) { const m = (q.shieldMax = Math.max(3, Math.round((q.count * this.S.shield) / 100))); if (q.shield < m && (q.shieldT += dt) > 12) { q.shield = m; q.shieldT = 0; this.emit({ e: 'protege', x: q.x, z: q.z, n: m, auto: true }); } }
    if (this.S.storm && (this.stormT += dt) > 1.5) { this.stormT = 0; for (let k = 0; k < 3; k++) { const e = this.densest(26); if (e) { this.emit({ e: 'eclair', pts: [[e.x + 1.5, e.z + 6], [e.x, e.z]], el: 'foudre' }); this.explode(e.x, e.z, 1.2, this.frappe(0.011), 'foudre', false, null, true); } } }
    this.progress = clamp(q.z / this.level.length, 0, 1);
  }
  sweep() {
    const L = this.enemies; let j = 0; for (let i = 0; i < L.length; i++) { const e = L[i]; if (!e.dead) L[j++] = e; } L.length = j;
    for (const g of this.groups.values()) if (g.sale) this.purger(g);
    for (const K of ['shots', 'eshots', 'crates', 'gates', 'neutrals', 'traps', 'zones', 'allies', 'altars', 'barricades', 'walls']) { const A = this[K]; let k = 0; for (let i = 0; i < A.length; i++) if (!A[i].dead) A[k++] = A[i]; A.length = k; }
  }

  // ------------------------------------------------------------------ déplacement
  lateral(z) { const q = this.squad; if (q.dir > 0 ? z >= q.z : z <= q.z) return q.x; const u = z / TR, i = Math.floor(u), f = u - i, a = this.trace[i & (TN - 1)], b = this.trace[(i + 1) & (TN - 1)]; return a + (b - a) * f; } // position latérale du corps de l'armée à la hauteur z
  moveSquad(dt) {
    const q = this.squad, S = this.S; let slow = 1, wind = 0, ice = this.level.rule === 'glace', poison = false;
    for (const t of this.traps) { if (!t.nappe || q.z < t.z - t.l / 2 || q.z - q.len > t.z + t.l / 2) continue; if (t.type === 'vent') { wind = t.dir * 3; continue; } if (Math.abs(q.x - t.x) > t.w / 2 + q.halfW * 0.5) continue; if (t.type === 'sable') slow = Math.min(slow, 0.5); else if (t.type === 'glace') ice = true; else if (t.type === 'poison') poison = true; }
    this.poisoned = poison; if (q.slowT > 0) slow *= 0.4; if (q.dash > 0) slow = 1;
    const vmax = 17 * S.move * (q.dash > 0 ? 1.8 : 1) * (0.4 + 0.6 * slow), lim = this.width / 2 - q.halfW - 0.18; let tx = clamp(q.tx, -lim, lim); if (this.pull) tx = clamp(tx + clamp(this.pull.x - q.x, -1, 1) * this.pull.k, -lim, lim);
    const want = clamp((tx - q.x) * 14, -vmax, vmax); q.vx += (want - q.vx) * Math.min(1, dt * (ice && q.dash <= 0 ? 5.5 : 26)); q.x = clamp(q.x + (q.vx + wind) * dt, -lim, lim);
    let dans = null; for (const w of this.walls) if (q.z > w.z - 5 && q.z < w.z + w.len) { dans = w; break; }
    if (dans) { // le muret central oblige à choisir : l'armée est poussée d'un côté, puis le côté est verrouillé à la pointe
      const w = dans, m = w.w / 2 + q.halfW + 0.15, u = clamp((q.z - w.z + 5) / 5, 0, 1); if (u < 1) { q.cote = q.x - w.x > 0.02 ? 1 : q.x - w.x < -0.02 ? -1 : q.tx > w.x ? 1 : q.tx < w.x ? -1 : this.rng() < 0.5 ? 1 : -1; if (u < 0.72 && (q.tx - w.x) * q.cote < -0.6) q.cote = -q.cote; }
      else if (!q.cote) q.cote = q.x >= w.x ? 1 : -1; const min = m * u, x = (q.x - w.x) * q.cote; if (x < min && !(u < 0.72 && (q.tx - w.x) * (q.x - w.x) < 0)) { q.x = w.x + q.cote * Math.min(min, Math.max(x, 0) + 26 * dt); if (q.vx * q.cote < 0) q.vx = 0; }
      if (u >= 1) w.cote = q.cote; if (u >= 1 && x < m) q.x = w.x + q.cote * m;
    } else q.cote = 0;
    if (q.turned) { q.vz = 0; q.heading = angLerp(q.heading, Math.PI, Math.min(1, dt * 5)); this.detendre(dt); return; }
    const calme = this.groupesEnChoc || this.barilEnChoc; q.choc += ((calme ? 1 : 0) - q.choc) * Math.min(1, dt * (calme ? 14 : 5));
    let sp = this.level.speed * slow * this.speedK * (this.timeScale < 1 ? 0.6 : 1) * (1 - 0.88 * q.choc); q.blocked = false; const hold = this.holdZ(); if (hold !== null && q.z + sp * dt >= hold) { sp = Math.max(0, (hold - q.z) / dt); if (sp < 0.01) q.blocked = true; }
    const i0 = Math.floor(q.z / TR); q.z += sp * dt; q.vz = sp; this.camZ = q.z; const i1 = Math.floor(q.z / TR) + 1; for (let i = i0 + 1; i <= i1; i++) this.trace[i & (TN - 1)] = q.x; if (sp < 1.2) this.detendre(dt);
  }
  detendre(dt) { // à l'arrêt, toute la colonne suit la tête
    const q = this.squad, T = this.trace, a = Math.floor(Math.min(q.z, q.z - q.dir * q.len) / TR) - 1, b = Math.ceil(Math.max(q.z, q.z - q.dir * q.len) / TR) + 1; for (let i = a; i <= b; i++) { const z = i * TR; if (this.walls.some((w) => z > w.z - 1 && z < w.z + w.len + 1) || this.traps.some((t) => t.part > 0 && !t.dead && Math.abs(z - t.z) < 3)) continue; /* la queue ne glisse pas dans un piège que la tête a évité */ const p = Math.abs(q.z - z); T[i & (TN - 1)] += (q.x - T[i & (TN - 1)]) * Math.min(1, dt * Math.max(3.2, 12 - p * 0.5)); }
  }
  holdZ() { let h = this.bossZ ?? null; const L = this.level.length; if (!this.level.endless && (h === null || L < h)) h = L; return h; }
  moveSoldiers(dt) {
    const q = this.squad, F = this.F, A = this.soldiers, d = q.dir, dz = q.z - q.pz, W = this.width / 2 - 0.2, t1 = Math.min(1, dt * 9);
    q.halfW += (F.hw - q.halfW) * t1; const e = F.len - q.len; q.len += clamp(e, -26 * dt, (9 + F.len * 0.35) * dt); q.halfL = q.len / 2; // la colonne s'allonge progressivement : à la sortie d'une porte ×, la foule est d'abord tassée puis se déploie
    const k = q.len / Math.max(0.1, F.len), kx = Math.min(1, dt * 11); let mur = null; for (const w of this.walls) if (q.z > w.z - 0.5 && q.z - q.len < w.z + w.len) { mur = w; break; }
    for (let i = 0; i < A.length; i++) {
      const p = A[i]; p.t += dt; if (p.lum > 0) p.lum = Math.max(0, p.lum - dt * 2.2); const tz = q.z - d * p.fd * k; let tx = this.lateral(tz) + p.fx; if (tx < -W) tx = -W; else if (tx > W) tx = W;
      if (mur && p.z > mur.z - 0.3 && p.z < mur.z + mur.len + 0.2) { const m = mur.w / 2 + 0.2; if (mur.cote ? mur.cote > 0 : p.x > mur.x) { if (tx < mur.x + m) tx = mur.x + m; } else if (tx > mur.x - m) tx = mur.x - m; }
      const kk = p.t < 0.5 ? kx * (0.35 + 1.3 * p.t) : kx; let mx = (tx - p.x) * kk, mz = (tz - p.z - dz) * kk; const c = hyp(mx, mz) / (15 * dt); if (c > 1) { mx /= c; mz /= c; } p.x += mx; p.z += dz + mz; p.face = q.heading;
    }
  }
  stream() { // fait entrer les éléments du niveau dans la zone visible
    const L = this.level, E = L.entities, lim = this.squad.z + VUE; while (this.ptr < E.length && E[this.ptr].z <= lim) this.place(E[this.ptr++]);
    if (L.endless && this.ptr >= E.length) L.endless(this);
  }

  // ------------------------------------------------------------------ déroulé selon le mode
  modeStep(dt) {
    const L = this.level, q = this.squad, C = this.chaser; this.stepForks();
    if (C && !q.turned) { // la horde qui talonne : à pleine vitesse l'écart tient ; mêlées, barils, sable et pièges le font fondre
      const recule = (d) => { d = Math.min(d, Math.max(0, 6 - C.recul)); C.recul += d; C.room -= d; }; // un même tronçon ne coûte jamais plus de 6 d'avance
      const pp = this.stats.trapLosses - C.pp; C.pp = this.stats.trapLosses; if (pp > 0 && C.heurt <= 0) { C.heurt = 0.5; recule(0.8); } C.heurt -= dt; C.warn -= dt;
      const dr = q.vz * dt - L.speed * 0.93 * (this.timeScale < 1 ? 0.5 : 1) * dt; if (dr < 0) recule(-dr); else C.room = Math.min(C.gap, C.room + dr);
      if (C.room < 0.4) { const k = Math.min(C.n - 1, Math.ceil(2 + q.count * 0.1)); C.room = 5; C.n -= k; this.emit({ e: 'choc', x: q.x, z: q.z - q.len, n: k, dos: true }); this.emit({ e: 'chasse', gap: 0.4, n: k }); C.warn = 2.5; this.lose(k, 'melee', q.x, q.z - q.len); if (this.phase !== 'run') return; }
      else if (C.room < 3.5 && C.warn <= 0) { C.warn = 2.5; this.emit({ e: 'chasse', gap: C.room, n: 0 }); }
      const cz = q.z - q.len - C.room; C.z += clamp(cz - C.z, -L.speed * dt, L.speed * 2.2 * dt);
      if (q.z >= L.length - 0.01) this.volteface();
      return;
    }
    if (this.mode === 'boss' || L.endless) return;
    if (this.finaleOn) { if ((!this.finaleG.n && !this.finaleG.M.length) || !this.groups.has(this.finaleG.id)) { /* second cas : filet de sécurité, la partie se conclut toujours */ this.finaleT += dt; if (this.finaleT > 0.7) this.finish(true); } return; }
    if (q.z >= L.length - 0.05 && this.ptr >= L.entities.length && !this.barricades.some((b) => !b.dead)) this.finish(true);
  }
  volteface() { // l'armée se retourne : la horde entière, comptée une à une, contre tout ce que vous avez rassemblé
    const q = this.squad, C = this.chaser, i = q.len; this.solderLignes(); q.turned = true; q.dir = -1; for (const K of ['walls', 'traps', 'gates', 'crates', 'altars', 'neutrals']) this[K].length = 0; for (const g of this.groups.values()) for (const m of g.M) m.dead = true; this.groups.clear(); /* place nette pour le choc : la caméra tourne, on ne les voit pas disparaître */ q.z -= i; q.pz = q.z; this.formation(); this.emit({ e: 'volteface', n: C.n }); this.chaser = null; this.finale = C.n; this.entree = q.count;
    const g = this.armee({ n: C.n, mix: C.mix, x: 0, z: Math.min(C.z, q.z - 24), hw: 5.2, finale: true, dir: 1, v: 6.5, aggro: 99, marche: 200, suit: 2.5 }); this.finaleG = g; this.finaleOn = true;
  }

  // ------------------------------------------------------------------ alliés invoqués
  stepAllies(dt) {
    const q = this.squad, d = q.dir, W = this.width / 2 - 0.5; for (const a of this.allies) {
      a.t += dt; a.life -= dt; if (a.type === 'leurre') { if (a.life <= 0) { a.dead = true; this.explode(a.x, a.z, 3.2, this.frappe(0.08), 'explosif', true, null, true); } continue; } if (a.life <= 0) { a.dead = true; continue; }
      if (a.type === 'tourelle') { a.x += (clamp(q.x + q.halfW + 0.6, -W, W) - a.x) * Math.min(1, dt * 6); a.z += (q.z + 0.3 * d - a.z) * Math.min(1, dt * 8); a.cd -= dt; if (a.cd <= 0) { const t = this.nearestTarget(a.x, a.z, 24); if (t) { a.cd = 0.14; a.face = Math.atan2(t.x - a.x, t.z - a.z); const s = Math.sin(a.face), c = Math.cos(a.face); this.shots.push({ id: nid(), kind: 'shot', w: 'gatling', W: FRAG, el: 'balle', x: a.x + s * 0.6, z: a.z + c * 0.6, px: a.x, pz: a.z, vx: s * 36, vz: c * 36, y: 0.9, r: 0.18, life: 0.7, max: 0.7, dmg: this.dpsRef() * 0.035, pierce: 0, hit: null, t: 0, orbit: 0 }); this.emit({ e: 'tir', w: 'gatling', el: 'balle', x: a.x, z: a.z, n: 2 }); } } continue; }
      const t = this.nearestTarget(a.x, a.z, 16); if (t) { const dx = t.x - a.x, dz = t.z - a.z, L = hyp(dx, dz) || 1; a.x += (dx / L) * 8 * dt; a.z += (dz / L) * 8 * dt; a.face = Math.atan2(dx, dz); if (L < t.r + 0.5) { this.hurt(t, a.dmg, 'arcane', null, { lob: true, noChain: true }); a.dead = true; this.emit({ e: 'explosion', x: a.x, z: a.z, r: 0.6, el: 'arcane', big: false }); } } else a.z += (this.level.speed + 1.5) * d * dt * (q.blocked ? 0.3 : 1);
    }
  }

  // ------------------------------------------------------------------ fin
  addGold(g, x, z) { this.goldAcc = (this.goldAcc || 0) + g; const k = Math.floor(this.goldAcc); if (k > 0) { this.goldAcc -= k; this.stats.gold += k; this.emit({ e: 'or', x, z, n: k }); } }
  finish(win) {
    if (this.phase === 'gagne' || this.phase === 'perdu') return; if (win) this.solderLignes(); const q = this.squad, L = this.level, st = this.stats; this.phase = win ? 'gagne' : 'perdu'; q.firing = false; this.beams.length = 0; q.count = this.soldiers.length;
    let reste = 0; if (!win) { for (const g of this.groups.values()) if (g.etat === 'choc') reste += g.n; for (const c of this.crates) if (c.choc) reste += c.n; if (!reste && this.boss && this.boss.on) reste = this.boss.n; reste = Math.ceil(reste); }
    if (win) { this.progress = 1; for (const e of this.enemies) if (!e.dead) this.emit({ e: 'mort', type: e.type, x: e.x, z: e.z, y: e.y, el: 'arcane', elite: e.elite, id: e.id, vx: 0, vz: 0 }); this.enemies.length = 0; this.groups.clear(); } this.eshots.length = 0; this.zones.length = 0;
    const etape = L.endless ? st.choix : 0, bonus = win ? Math.round((L.winGold || 60) * this.S.gold * (this.mut.dore ? 2 : 1) * (1 + 0.25 * Math.min(1, q.count / Math.max(1, q.maxCount)))) : 0, dk = this.diff === 'cauchemar' ? 1.6 : this.diff === 'difficile' ? 1.25 : 1; st.gold = Math.round((st.gold + bonus) * dk);
    const R = this.result = { win, stars: [false, false, false], gold: st.gold, survivors: q.count, maxCount: q.maxCount, kills: st.kills, time: st.time, bestCombo: st.bestCombo, losses: st.losses, trapLosses: st.trapLosses, crates: st.crates, gates: st.gatesTaken, recruits: st.recruits, goblins: st.goblins, bossKills: st.bossKills, choix: st.choix, bons: st.bons, forks: this.forks.map((f) => ({ bon: f.bon, pris: f.pris, est: f.est })), reste, best: L.best || 0, score: Math.round(st.kills * 5 + etape * 300 + q.maxCount * 5 + (win ? q.count * 10 : 0)), wave: etape, diff: this.diff, perks: this.perks.slice(), cause: '', tip: '' };
    if (win) (L.objectives || []).forEach((o, i) => { R.stars[i] = this.checkObj(o); }); else {
      const rates = this.forks.filter((f) => f.pris && !f.bon).length, M = { melee: [st.meleeLosses, reste ? `Il manquait ${reste} soldat${reste > 1 ? 's' : ''}.` : 'Submergé au corps à corps.', !rates && st.choix ? 'Vos choix étaient bons : il manquait de la puissance. Améliorez vos armes ou votre effectif de départ.' : rates ? 'Comptez avant de choisir : un nombre rouge coûte autant de soldats, moins ceux que vos tirs abattent avant le contact.' : 'Le nombre rouge est ce que le choc vous coûte. Prenez un autel ou une arme de zone pour l’entamer avant le contact.'], tir: [st.shotLosses, 'Abattu à distance.', 'Archers, tours et drakes tirent de loin : une arme à longue portée les fait taire.'], piege: [st.trapLosses, 'Trop de pertes dans les pièges.', 'Un piège coûte la part affichée de votre armée : plus vous êtes nombreux, plus il coûte cher.'], boss: [st.bossLosses, 'Écrasé par le boss.', 'Les zones rouges se remplissent avant de frapper : changez de côté dès qu’elles apparaissent.'] };
      const w = Object.values(M).sort((a, b) => b[0] - a[0])[0]; R.cause = reste ? M.melee[1] : w[1]; R.tip = reste ? M.melee[2] : w[2]; if (!rates) { /* rien à redire aux choix */ } else if (this.mode === 'duel') R.tip = 'En duel, tout ce que vous laissez renforce l’armée rouge : refuser un gros bonus se paie deux fois.'; else if (this.mode === 'poursuite') R.tip = 'Chaque mêlée et chaque baril heurté rapproche la horde. Grossissez vite, puis faites-lui face.';
    }
    this.endT = 0; this.emit({ e: win ? 'gagne' : 'perdu' });
  }
  checkObj(o) { const q = this.squad, s = this.stats; switch (o.id) { case 'gagner': return true; case 'survivants': return q.count >= o.v; case 'pertes': return s.losses <= o.v; case 'combo': return s.bestCombo >= o.v; case 'barils': return s.crates >= o.v; case 'pieges': return s.trapLosses <= o.v; case 'temps': return s.time <= o.v; case 'armee': return q.maxCount >= o.v; case 'choix': return s.bons >= o.v; case 'ultime': return s.ults <= o.v; case 'recrues': return s.recruits >= o.v; case 'kills': return s.kills >= o.v; default: return false; } }
  outro(dt) {
    this.endT = (this.endT || 0) + dt; const q = this.squad; if (this.sale && --this.rangT <= 0) this.formation(); if (this.phase === 'gagne' && !q.turned) { q.z += this.level.speed * 0.45 * dt * Math.max(0, 1 - this.endT * 0.5); this.camZ = q.z; for (let i = -1; i < 3; i++) this.trace[(Math.floor(q.z / TR) + i) & (TN - 1)] = q.x; } this.moveSoldiers(dt);
    for (const e of this.enemies) { e.t += dt; if (e.hit > 0) e.hit -= dt * 6; } for (const s of this.shots) { s.life -= dt; s.x += s.vx * dt; s.z += s.vz * dt; if (s.life <= 0) s.dead = true; } this.sweep();
  }
}
for (const C of [Armes, Ennemis, Terrain]) for (const k of Object.getOwnPropertyNames(C.prototype)) if (k !== 'constructor') Object.defineProperty(Sim.prototype, k, Object.getOwnPropertyDescriptor(C.prototype, k));
export { ENEMIES, BOSSES, gainRival };
