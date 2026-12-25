// Moteur de jeu pur (aucun DOM, aucun rendu) : pas fixe, déterministe à graine égale, exécutable dans Node pour les robots de test.
import { makeRng } from '../core/rng.js';
import { WEAPONS, weaponPower } from '../data/weapons.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { mult } from '../data/elements.js';
import { PERKS, RARETES } from '../data/perks.js';
import { HEROES, POWERS } from '../data/heroes.js';
import { applyFx, baseStats } from '../meta/stats.js';
import { clamp, hyp, angLerp, firepower, visCount } from './util.js';
import { bossInit, bossStep } from './bosses.js';

const GOLDEN = 2.399963;
const VIEW = 50;          // distance d'apparition devant l'escouade
const CELL = 1.6;         // taille de case de la grille de collision
const GX = 40, GZ = 60;   // grille
const PERK = Object.fromEntries(PERKS.map((p) => [p.id, p]));
const HP_K = 1.5;         // facteur global de vie des ennemis (les armes de zone touchent plusieurs cibles)
let NEXT_ID = 1;

export class Sim {
  constructor(level, o = {}) {
    this.level = level; this.mode = level.mode; this.width = level.width; this.headless = !!o.headless;
    this.rng = makeRng((level.seed ^ (o.seed || 0)) >>> 0);
    this.S = o.stats ? JSON.parse(JSON.stringify(o.stats)) : baseStats();
    const diff = o.diff || 'normal'; this.diff = diff;
    this.hpK = (diff === 'cauchemar' ? 1.75 : diff === 'difficile' ? 1.32 : 1) * (level.hpMul || 1);
    this.biteK = diff === 'cauchemar' ? 1.3 : diff === 'difficile' ? 1.12 : 1;
    if (o.morale) { this.S.dmg *= 1 + o.morale; this.S.start = Math.round(this.S.start * (1 + o.morale)); }
    this.mut = Object.fromEntries((level.mutators || []).map((m) => [m, true]));
    this.time = 0; this.phase = 'intro'; this.introT = 0.9; this.events = []; this.timeScale = 1; this.progress = 0;
    this.soldiers = []; this.enemies = []; this.groups = new Map(); this.shots = []; this.eshots = []; this.beams = []; this.gates = []; this.crates = [];
    this.neutrals = []; this.walls = []; this.traps = []; this.barricades = []; this.zones = []; this.altars = []; this.pickups = []; this.allies = [];
    this.boss = null; this.pass = null; this.chaser = null; this.sched = []; this.dead = []; this.perks = []; this.offer = null;
    this.free = this.mode === 'arene'; this.arenaR = this.free ? level.width * 1.6 : 0;
    this.stats = { kills: 0, combo: 0, comboT: 0, bestCombo: 0, gold: 0, dmg: 0, losses: 0, trapLosses: 0, meleeLosses: 0, shotLosses: 0, bossLosses: 0, shotsFired: 0, time: 0, gatesTaken: 0, crates: 0, recruits: 0, goblins: 0, bossKills: 0, ults: 0, lastCause: '' };
    const eq = o.equip || { weapons: ['mousquet', null], hero: 'azur', power: 'grenade' }, wl = o.weaponLv || {};
    const W = eq.weapons.map((id) => (id && WEAPONS[id] ? { id, lvl: wl[id]?.lvl || 1, evo: wl[id]?.evo || null } : null));
    this.heroDef = HEROES[eq.hero] || HEROES.azur; this.weaponLv = wl;
    this.squad = { x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, tx: 0, mx: 0, mz: 0, count: this.S.start, vis: 0, form: 'large', halfW: 1, halfL: 1, heading: 0, heroId: eq.hero, weapons: W, cur: 0, firing: false, shield: this.S.shield, shieldMax: this.S.shield, shieldT: 0, invuln: 0, dash: 0, slowT: 0, maxCount: this.S.start, turned: false, blocked: false, choc: 0 };
    this.cool = [0, 0]; this.spool = 0; this.wcache = [null, null]; this.lossAcc = 0; this.gainAcc = 0; this.stormT = 0; this.aimT = 0; this.targets = [];
    this.ult = { charge: this.S.ultStart, id: this.heroDef.ult.id, active: 0 };
    this.power = { id: eq.power, cd: 3, cdMax: POWERS[eq.power].cd, active: 0 };
    this.camZ = 0; this.pcamZ = 0; this.ptr = 0; this.wave = -1; this.waveT = 0; this.waveOn = false; this.revived = 0; this.speedK = 1; this.pull = null; this.score = 0; this.buffs = {};
    this.head = new Int32Array(GX * GZ); this.gz0 = 0; this.gx0 = 0; this.colZ = new Float32Array(48); this.colRef = new Array(48).fill(null);
    if (level.chaser) this.chaser = { z: -level.chaser.gap, pz: -level.chaser.gap, n: Math.round(level.chaser.n * (diff === 'normal' ? 1 : diff === 'difficile' ? 1.15 : 1.35)), speed: level.speed, gap: level.chaser.gap, room: level.chaser.gap, warn: 0, heurt: 0 }, this.chaser.n0 = this.chaser.n;
    this.layout(true); this.syncSoldiers();
    if (this.S.startPerk) this.pendingPerk = this.S.startPerk;
  }
  emit(e) { if (!this.headless) this.events.push(e); }

  // ------------------------------------------------------------------ commandes du joueur
  setTarget(x) { this.squad.tx = x; }
  setMove(mx, mz) { this.squad.mx = mx; this.squad.mz = mz; }
  swap() { const q = this.squad; if (!q.weapons[1 - q.cur]) return false; q.cur = 1 - q.cur; this.spool = 0; this.emit({ e: 'swap', cur: q.cur }); return true; }
  setForm(f) { const q = this.squad; if (q.form === f) return; q.form = f; this.layout(); this.emit({ e: 'forme', form: f }); }
  toggleForm() { this.setForm(this.squad.form === 'large' ? 'serre' : 'large'); }
  usePower() {
    if (this.phase !== 'run' || this.power.cd > 0) return false; const p = this.power, q = this.squad; p.cd = p.cdMax / this.S.power;
    this.emit({ e: 'pouvoir', id: p.id, x: q.x, z: q.z });
    if (p.id === 'grenade') { const t = this.nearestTarget(q.x, q.z, 24); const x = t ? t.x : q.x, z = t ? t.z + 0.6 : q.z + 11 * this.dirZ(); this.after(0.35, () => this.explode(x, z, 3.1 * this.S.aoe, this.dpsRef() * 2.6, 'explosif', true)); }
    else if (p.id === 'bouclier') { q.invuln = Math.max(q.invuln, 2.5); p.active = 2.5; }
    else if (p.id === 'ruee') { q.dash = 1.8; p.active = 1.8; }
    else if (p.id === 'tourelle') { this.allies.push({ id: NEXT_ID++, type: 'tourelle', x: q.x + 1.6, z: q.z, px: q.x + 1.6, pz: q.z, face: 0, t: 0, life: 8, cd: 0 }); p.active = 8; }
    else if (p.id === 'clairon') this.gain(Math.max(10, Math.round(q.count * 0.2)), 'clairon');
    else if (p.id === 'leurre') { const z = q.z + 9 * this.dirZ(); this.allies.push({ id: NEXT_ID++, type: 'leurre', x: q.x, z, px: q.x, pz: z, face: 0, t: 0, life: 4 }); }
    return true;
  }
  useUlt() {
    if (this.phase !== 'run' || this.ult.charge < 100) return false; const q = this.squad, u = this.ult, d = this.dirZ(); u.charge = 0; u.ready = false; this.stats.ults++;
    this.emit({ e: 'ultime', id: u.id, x: q.x, z: q.z }); const P = this.dpsRef();
    if (u.id === 'bombardement') { u.active = 1.6; for (let i = 0; i < 8; i++) this.after(0.25 + i * 0.16, () => { const t = this.enemies.length ? this.enemies[Math.floor(this.rng() * this.enemies.length)] : null; const ok = t && Math.abs(t.z - q.z) < 30; this.explode(ok ? t.x : q.x + this.rng.range(-3, 3), ok ? t.z : q.z + d * (6 + i * 2.6), 2.7 * this.S.aoe, P * 2.1, 'explosif', true); }); }
    else if (u.id === 'barils') { u.active = 2; for (let i = 0; i < 14; i++) this.after(0.2 + i * 0.12, () => { const t = this.densest(28); this.explode(t ? t.x + this.rng.range(-0.8, 0.8) : q.x + this.rng.range(-4, 4), t ? t.z + this.rng.range(-0.8, 0.8) : q.z + d * this.rng.range(6, 22), 2.2 * this.S.aoe, P * 1.35, 'explosif', true); }); }
    else if (u.id === 'blizzard') { u.active = 5; for (const e of this.enemies) if (Math.abs(e.z - q.z) < 34) { if (e.boss) e.slowT = 5; else e.frozen = 5; } for (const s of this.eshots) s.life = 0; }
    else if (u.id === 'phalange') { u.active = 4.5; q.invuln = Math.max(q.invuln, 4.5); }
    else if (u.id === 'temps') { u.active = 7; }
    else if (u.id === 'reveil') { u.active = 6; const L = this.dead.slice(-40); while (L.length < 16) L.push(null); for (const p of L) { const HW = this.free ? this.arenaR : this.width / 2, x = clamp((p ? p.x : q.x) + this.rng.range(-1, 1), -HW, HW), z = p && Math.abs(p.z - q.z) < 26 ? p.z : q.z + d * this.rng.range(1, 6); this.allies.push({ id: NEXT_ID++, type: 'squelette', x, z, px: x, pz: z, face: 0, t: 0, life: 14, dmg: P * 0.4 }); } this.dead.length = 0; this.emit({ e: 'reveil', n: L.length }); }
    return true;
  }
  after(t, fn) { this.sched.push({ t, fn }); }
  dirZ() { return this.squad.turned ? -1 : 1; }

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
    this.addPerk(c.id); this.offer = null; this.phase = 'run'; this.emit({ e: 'carte', id: c.id }); return true;
  }
  addPerk(id) {
    const p = PERK[id], q = this.squad, cur = this.perks.find((x) => x.id === id); if (cur) cur.n++; else this.perks.push({ id, n: 1 });
    if (p.fx) { applyFx(this.S, p.fx); this.wcache[0] = this.wcache[1] = null; }
    if (p.now) { if (p.now.t === 'soldats') this.gain(Math.max(p.now.min, Math.round(q.count * p.now.pct)), 'carte'); else for (const w of q.weapons) if (w) w.lvl += p.now.n; }
    if (id === 'egide') { q.shieldMax = this.S.shield; q.shield = q.shieldMax; }
  }

  // ------------------------------------------------------------------ escouade
  layout(force) {
    const q = this.squad, n = Math.max(1, visCount(q.count)); q.vis = n;
    const c = (n < 40 ? 0.43 : 0.43 - 0.12 * Math.min(1, (n - 40) / 110)) * (q.form === 'large' || this.free ? 1 : 1 - 0.12 * Math.min(1, n / 60));
    let ax = q.form === 'large' ? 1.28 : 0.6, az = q.form === 'large' ? 0.78 : 1.45; if (this.free) { ax = q.form === 'large' ? 1.15 : 0.85; az = ax; }
    const r = c * Math.sqrt(n), lim = this.free ? 99 : (this.width / 2) * (q.form === 'large' ? 0.7 : 0.48); // même nombreuse, l'escouade garde la place de manœuvrer
    if (r * ax > lim) { az *= (r * ax) / lim; ax = lim / r; }
    this.ax = ax; this.az = az; this.cs = c; q.halfW = Math.max(0.35, r * ax); q.halfL = Math.max(0.35, r * az); void force;
  }
  slot(i, out) { const r = this.cs * Math.sqrt(i - 0.5), a = i * GOLDEN; out.x = r * Math.cos(a) * this.ax; out.z = r * Math.sin(a) * this.az; return out; }
  syncSoldiers(px, pz) { // ajuste le nombre de figurines ; soldiers[0] = héros (hors effectif)
    const q = this.squad, want = q.count > 0 ? visCount(q.count) + 1 : 0, A = this.soldiers; this.layout();
    while (A.length < want) { const s = { id: NEXT_ID++, x: 0, z: 0, px: 0, pz: 0, t: 0, face: q.heading, hero: A.length === 0, k: A.length, cr: 0, lum: 0, ton: 0 }; const fx = px ?? q.x + this.rng.range(-0.6, 0.6), fz = pz ?? q.z - 0.5; s.x = s.px = fx + this.rng.range(-0.4, 0.4); s.z = s.pz = fz + this.rng.range(-0.4, 0.4); A.push(s); }
    while (A.length > want) A.pop(); this.ranger();
  }
  ranger() { // une place par soldat, sans trou : les plus éloignés du centre viennent combler les vides
    if (this.pass && this.pass.total > 0) return; const A = this.soldiers, n = A.length - 1; if (n < 1) return; const pris = PLACES.fill(0, 0, n + 1); let trop = 0;
    for (let i = 1; i <= n; i++) { const s = A[i]; if (s.k > n || pris[s.k]) { s.k = 0; trop++; } else pris[s.k] = 1; }
    for (let k = 1; trop && k <= n; k++) { if (pris[k]) continue; this.slot(k, SLOT); let b = null, bd = 1e9; const x = this.squad.x + SLOT.x, z = this.squad.z + SLOT.z; for (let i = 1; i <= n; i++) { const s = A[i]; if (s.k) continue; const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; b = s; } } if (!b) break; b.k = k; trop--; }
  }
  gain(n, cause, x, z) {
    if (n <= 0 || this.phase === 'perdu' || this.phase === 'gagne') return; const q = this.squad; q.count = Math.min(9999, q.count + Math.round(n)); if (q.count > q.maxCount) q.maxCount = q.count;
    this.syncSoldiers(x, z); this.emit({ e: 'gain', x: x ?? q.x, z: z ?? q.z, n: Math.round(n), cause });
  }
  // n soldats perdus près de (x,z). Renvoie le nombre réellement perdu.
  lose(n, cause, x, z, raw) {
    const q = this.squad; if (this.phase !== 'run' || n <= 0 || q.count <= 0) return 0; if (q.invuln > 0 && cause !== 'porte') return 0; if (q.dash > 0 && cause === 'piege') return 0;
    if (!raw) { n *= this.S.loss; if (cause === 'piege') n *= this.S.trap; }
    if (q.shield > 0 && cause !== 'porte') { const a = Math.min(q.shield, n); q.shield -= a; n -= a; q.shieldT = 0; if (q.shield <= 0) this.emit({ e: 'bouclierbrise', x: q.x, z: q.z }); if (n <= 0) return 0; }
    this.lossAcc += n; const k = Math.min(q.count, Math.floor(this.lossAcc)); if (k <= 0) return 0; this.lossAcc -= k; q.count -= k; this.stats.losses += k; this.stats.lastCause = cause;
    if (cause === 'piege') this.stats.trapLosses += k; else if (cause === 'melee') this.stats.meleeLosses += k; else if (cause === 'tir') this.stats.shotLosses += k; else if (cause === 'boss') this.stats.bossLosses += k;
    const want = q.count > 0 ? visCount(q.count) + 1 : 0; // retire les figurines les plus proches du point d'impact
    let guard = this.soldiers.length - want; const pts = this.headless ? null : [];
    while (guard-- > 0 && this.soldiers.length > 1) { let bi = this.soldiers.length - 1, bd = 1e9; if (x !== undefined) for (let i = 1; i < this.soldiers.length; i++) { const s = this.soldiers[i], d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z); if (d < bd) { bd = d; bi = i; } } const mort = this.soldiers[bi]; if (pts && pts.length < 24) pts.push([mort.x, mort.z]); const L = this.soldiers.pop(); if (bi < this.soldiers.length) this.soldiers[bi] = L; }
    this.layout(); this.ranger(); this.emit({ e: 'perte', x: x ?? q.x, z: z ?? q.z, n: k, cause, pts });
    if (q.count <= 0) {
      if (this.S.revive > this.revived) { this.revived++; q.count = Math.max(8, Math.round(q.maxCount * 0.4)); q.invuln = 2.5; this.syncSoldiers(); this.explode(q.x, q.z + 2 * this.dirZ(), 5, this.dpsRef() * 3, 'feu', true); this.emit({ e: 'texte', x: q.x, z: q.z, txt: 'Phénix', color: '#ffc23d' }); this.emit({ e: 'gain', x: q.x, z: q.z, n: q.count, cause: 'phenix' }); }
      else if (this.pass && this.pass.total > this.pass.fait) this.endPass(); // la porte + était déjà prise : les recrues relèvent l'escouade
      else this.finish(false);
    }
    return k;
  }
  dpsRef() { const q = this.squad; let p = 1; for (const w of q.weapons) if (w) p = Math.max(p, weaponPower(w.lvl)); return firepower(Math.max(8, q.count)) * p * this.S.dmg * this.S.rof; }

  // ------------------------------------------------------------------ armes
  weap(slot) { // caractéristiques calculées, mises en cache jusqu'au prochain changement
    const w = this.squad.weapons[slot]; if (!w) return null; const key = w.id + w.lvl + (w.evo || ''); let c = this.wcache[slot]; if (c && c.key === key) return c;
    const d = WEAPONS[w.id], S = this.S, f = w.evo ? d.evo[w.evo].fx : {}, m0 = d.multi || 1, m = m0 * (f.multi || 1) + (f.multiAdd || 0);
    c = { key, id: w.id, el: d.el, kind: d.kind, d, f, dps: d.dps * weaponPower(w.lvl) * S.dmg * (S.typeDmg[d.el] || 1), rof: d.rof * S.rof, range: d.range * S.range * (f.rangeMul || 1), aoe: (d.aoe || 0) * S.aoe * (f.aoeMul || 1), pierce: (d.pierce || 0) + S.pierce + (f.pierceAdd || 0), n: m + S.multi, streams: d.streams + (f.streamsAdd || 0),
      crit: S.crit + (f.crit || 0), knock: (d.knock || 0) * (f.knockMul || 1) + (f.knock || 0), burn: S.burn + (d.burn || 0), slow: S.slow + (d.slow || 0), freeze: S.freeze + (d.freeze || 0) * (f.freezeMul || 1), stun: f.stun || 0, stunAll: f.stunAll || 0, speed: d.speed || 20, chains: (d.chains || 0) + (f.chainsAdd || 0) + S.chainsAdd, shred: (d.shred || 0) + (f.shredAdd || 0), size: f.sizeMul || 1 };
    c.per = (f.dmgMul || 1) * (m / m0) * (1 + 0.45 * S.multi) / (d.kind === 'chain' || d.kind === 'rail' || d.kind === 'beam' ? 1 : c.n); // part de la salve portée par chaque projectile
    this.wcache[slot] = c; return c;
  }
  dmgMods() { // bonus conditionnels
    const S = this.S, q = this.squad; let k = 1; if (S.combo) k *= 1 + Math.min(0.4 * Math.max(1, S.combo / 0.04), S.combo * Math.floor(this.stats.combo / 10)); if (S.lastStand && q.count < 40) k *= 1 + S.lastStand; if (S.midas) k *= 1 + Math.min(0.5, this.stats.gold / 6000); if (this.buffs.dmg) k *= this.buffs.dmg; return k;
  }
  fire(slot, dt, scale) {
    const w = this.weap(slot); if (!w) return; const q = this.squad, big = this.S.bigArmy && q.count >= 120 ? 1 + this.S.bigArmy : 1;
    let rof = w.rof * big * (this.buffs.rof || 1) * (q.form === 'large' && !this.free ? 1.2 : 1); if (w.d.spool) { this.spool = Math.min(1, this.spool + dt / 2.2); rof *= 0.75 + (w.d.spool - 0.75) * this.spool; }
    this.cool[slot] -= dt; let guard = 3; const range = w.range * (this.buffs.range || 1);
    if (!this.hasTarget(range * 1.12)) { if (this.cool[slot] < 0) this.cool[slot] = 0; if (w.d.spool) this.spool = Math.max(0, this.spool - dt * 2); if (slot === q.cur) q.firing = false; return; }
    if (slot === q.cur) q.firing = true;
    while (this.cool[slot] <= 0 && guard-- > 0) {
      this.cool[slot] += 1 / rof; const E = Math.max(1, Math.min(w.streams, this.soldiers.length - 1));
      const volley = (w.dps * firepower(q.count) * this.dmgMods() * scale) / w.d.rof, dmg = (volley / E) * w.per; this.stats.shotsFired++;
      this.emit({ e: 'tir', w: w.id, el: w.el, x: q.x, z: q.z, n: E });
      const L = this.soldiers.length - 1;
      for (let i = 0; i < E; i++) { const s = this.soldiers[1 + ((i * Math.max(1, Math.floor(L / E)) + Math.floor(this.rng() * Math.max(1, L / E))) % L)]; this.shoot(w, s, dmg, range); }
    }
  }
  shoot(w, s, dmg, range) {
    const auto = this.free || this.squad.turned, k = w.kind, rng = this.rng; let hx = 0, hz = 1;
    if (auto) { const t = this.pickTarget(s.x, s.z, range); if (t) { const dx = t.x - s.x, dz = t.z - s.z, L = hyp(dx, dz) || 1; hx = dx / L; hz = dz / L; } else { hx = Math.sin(this.squad.heading); hz = Math.cos(this.squad.heading); } }
    const x = s.x + hx * 0.4, z = s.z + hz * 0.4;
    if (k === 'chain') return this.chainFrom(w, s.x, s.z, dmg, range);
    if (k === 'rail') return this.rail(w, x, z, hx, hz, dmg, range, auto);
    if (k === 'beam') return this.beam(w, x, z, hx, hz, dmg, range, auto);
    if (k === 'lob') return this.lob(w, x, z, dmg, range, hx, hz);
    if (!auto && k !== 'homing' && k !== 'orb') { const ax = this.assist(x, range); if (ax !== null) { const tz = this.assistZ - z; if (tz > 0.5) { hx = clamp((ax - x) / tz, -0.28, 0.28); const L = hyp(hx, 1); hx /= L; hz = 1 / L; } } }
    const sp = k === 'bounce' && auto ? 0.12 : w.d.spread || 0, pas = (2 * Math.max(sp, 0.05)) / Math.max(2, w.n - 1) * (rng() < 0.5 ? 1 : -1); // un projectile part toujours droit sur la cible
    for (let i = 0; i < w.n; i++) {
      if (this.shots.length > 420) return; let a = w.n > 1 ? (i - ((w.n - 1) >> 1)) * pas + (rng() - 0.5) * sp * 0.4 : (rng() - 0.5) * 2 * sp;
      const ca = Math.cos(a), sa = Math.sin(a), vx = (hx * ca + hz * sa) * w.speed, vz = (hz * ca - hx * sa) * w.speed;
      this.shots.push({ id: NEXT_ID++, kind: k, w: w.id, W: w, el: w.f.hot && this.spool > 0.95 ? 'feu' : w.el, x, z, px: x, pz: z, vx, vz, y: 0.62, r: (k === 'cone' ? 0.32 : k === 'boomerang' ? 0.5 * w.size : k === 'orb' ? 0.7 : 0.16), life: k === 'orb' ? w.d.life + (w.f.lifeAdd || 0) : range / w.speed, max: range / w.speed, dmg, pierce: w.pierce, hit: null, back: false, bounces: (w.d.bounces || 0) + (w.f.bouncesAdd || 0), t: 0, orbit: 0, tick: 0, tgt: null });
    }
  }
  assist(x, range) { // légère aide à la visée : colonne la plus proche contenant une cible
    const c = Math.floor((x + this.width / 2) / this.width * 24), z0 = this.squad.z; let best = 1e9, bx = null;
    for (let k = -3; k <= 3; k++) { const i = c + k; if (i < 0 || i >= 24) continue; const zz = this.colZ[i]; if (zz > z0 + range) continue; const cost = zz + Math.abs(k) * 2.2; if (cost < best) { best = cost; const r = this.colRef[i]; bx = r.wide ? x : r.x; this.assistZ = zz; if (k === 0) best -= 1; } }
    return bx;
  }
  buildColumns() {
    const C = this.colZ, R = this.colRef; for (let i = 0; i < 24; i++) { C[i] = 1e9; R[i] = null; } if (this.free || this.squad.turned) return;
    const W = this.width, z0 = this.squad.z + 0.5; const put = (o, x, r, z, wide) => { if (z < z0) return; const a = clamp(Math.floor((x - r + W / 2) / W * 24), 0, 23), b = clamp(Math.floor((x + r + W / 2) / W * 24), 0, 23); for (let i = a; i <= b; i++) if (z < C[i]) { C[i] = z; R[i] = o; o.wide = wide; } };
    for (const e of this.enemies) if (!e.ghost && e.state !== 'plonge') put(e, e.x, e.r, e.z, e.r > 0.9); for (const c of this.crates) put(c, c.x, c.r, c.z, true); for (const g of this.gates) if (g.cost && !g.dead) put(g, g.x, g.w / 2, g.z, true); for (const b of this.barricades) if (!b.dead) put(b, 0, W, b.z, true);
  }
  hasTarget(range) {
    const q = this.squad;
    if (this.free || q.turned) { for (const e of this.enemies) if ((e.x - q.x) ** 2 + (e.z - q.z) ** 2 < (range + 2) ** 2) return true; for (const c of this.crates) if ((c.x - q.x) ** 2 + (c.z - q.z) ** 2 < range * range) return true; return false; }
    for (let i = 0; i < 24; i++) if (this.colZ[i] < q.z + q.halfL * 0.5 + range) return true; return false;
  }
  pickTarget(x, z, range) { // arène : une des cibles les plus proches de l'escouade
    const T = this.targets; if (!T.length) return null; const n = Math.min(T.length, 6); let b = null, bd = 1e9; for (let k = 0; k < 3; k++) { const t = T[Math.floor(this.rng() * n)]; if (t.dead) continue; const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < bd) { bd = d; b = t; } } return b && bd < (range + 2) ** 2 ? b : null;
  }
  refreshTargets() { const q = this.squad, L = this.targets; L.length = 0; for (const e of this.enemies) if (!e.ghost && e.state !== 'plonge') { e.dq = (e.x - q.x) ** 2 + (e.z - q.z) ** 2 - (e.elite ? 6 : 0); L.push(e); } for (const c of this.crates) { c.dq = (c.x - q.x) ** 2 + (c.z - q.z) ** 2 + 14; L.push(c); } L.sort((a, b) => a.dq - b.dq); if (L.length > 14) L.length = 14; }
  nearestTarget(x, z, range) { let b = null, bd = range * range; for (const e of this.enemies) { if (e.state === 'plonge' || e.passe) continue; const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < bd) { bd = d; b = e; } } return b; }
  densest(range) { const q = this.squad, E = this.enemies; let b = null, bs = -1; for (let k = 0; k < 7 && E.length; k++) { const e = E[Math.floor(this.rng() * E.length)]; if ((e.x - q.x) ** 2 + (e.z - q.z) ** 2 > range * range || e.state === 'plonge' || e.passe) continue; let s = e.elite ? 3 : 1; const i = this.cellOf(e.x, e.z); if (i >= 0) for (let j = this.head[i]; j >= 0; j = E[j].nx) { s++; if (s > 30 || !E[j]) break; } if (s > bs) { bs = s; b = e; } } return b; }

  chainFrom(w, x, z, dmg, range) {
    let t = null, bd = range * range; const E = this.enemies;
    for (let k = 0; k < 14 && E.length; k++) { const e = E[Math.floor(this.rng() * E.length)]; if (e.ghost && !this.S.seeGhost || e.state === 'plonge' || e.passe) continue; const d = (e.x - x) ** 2 + (e.z - z) ** 2 - (e.elite ? 8 : 0); if (d < bd) { bd = d; t = e; } }
    if (!t) { t = this.nearestTarget(x, z, range); if (!t) { for (const c of this.crates) if (Math.abs(c.z - z) < range) { this.hurtCrate(c, dmg * 1.5, w.el); this.emit({ e: 'eclair', pts: [[x, z], [c.x, c.z]], el: w.el }); return; } for (const b of this.barricades) if (!b.dead && Math.abs(b.z - z) < range) { this.hurtBar(b, dmg * 1.2, w.el); this.emit({ e: 'eclair', pts: [[x, z], [x, b.z]], el: w.el }); return; } for (const g of this.gates) if (g.cost && !g.dead && g.z > z && g.z < z + range && Math.abs(g.x - x) < g.w / 2) { this.hurtGate(g, dmg * 1.2); this.emit({ e: 'eclair', pts: [[x, z], [x, g.z]], el: w.el }); return; } return; } }
    const pts = this.headless ? null : [[x, z]], hit = []; let d = dmg * 1.15;
    for (let k = 0; k <= w.chains && t; k++) { hit.push(t); if (pts) pts.push([t.x, t.z]); const tx = t.x, tz = t.z; this.hurt(t, d, w.el, w); d *= 0.86; let nb = null, nd = w.d.jump * w.d.jump; this.near(tx, tz, w.d.jump, (e) => { if (hit.includes(e) || e.dead) return; const q = (e.x - tx) ** 2 + (e.z - tz) ** 2; if (q < nd) { nd = q; nb = e; } }); t = nb; }
    if (pts) this.emit({ e: 'eclair', pts, el: w.el });
  }
  rail(w, x, z, hx, hz, dmg, range, auto) {
    if (!auto) { const ax = this.assist(x, range); if (ax !== null) x += clamp(ax - x, -0.6, 0.6); } const wd = w.d.width;
    for (const e of this.enemies) { const dx = e.x - x, dz = e.z - z, t = dx * hx + dz * hz; if (t < 0 || t > range) continue; if (Math.abs(dx * hz - dz * hx) < wd + e.r) { this.hurt(e, dmg * 1.7, w.el, w); if (w.stunAll && !e.boss) e.stun = Math.max(e.stun || 0, w.stunAll); } }
    for (const c of this.crates) { const dx = c.x - x, dz = c.z - z, t = dx * hx + dz * hz; if (t > 0 && t < range && Math.abs(dx * hz - dz * hx) < wd + c.r) this.hurtCrate(c, dmg * 1.5, w.el); } if (!auto) { for (const b of this.barricades) if (!b.dead && b.z > z && b.z < z + range) this.hurtBar(b, dmg * 1.5, w.el); for (const g of this.gates) if (g.cost && !g.dead && g.z > z && g.z < z + range && Math.abs(g.x - x) < g.w / 2) this.hurtGate(g, dmg); }
    this.emit({ e: 'rail', x, z1: z, z2: z + hz * range, x2: x + hx * range, w: wd });
  }
  beam(w, x, z, hx, hz, dmg, range, auto) {
    let best = range, tgt = null, kind = 0; const test = (o, r, k) => { const dx = o.x - x, dz = o.z - z, t = dx * hx + dz * hz; if (t < 0 || t > best) return; if (Math.abs(dx * hz - dz * hx) < r + 0.28) { best = t; tgt = o; kind = k; } };
    if (!auto) { const ax = this.assist(x, range); if (ax !== null) x += clamp(ax - x, -0.9, 0.9); }
    for (const e of this.enemies) if (!(e.ghost && !this.S.seeGhost && w.el !== 'arcane') && e.state !== 'plonge') test(e, e.r, 1); for (const c of this.crates) test(c, c.r, 2);
    if (!auto) { for (const b of this.barricades) if (!b.dead && b.z - z < best && b.z > z) { best = b.z - z; tgt = b; kind = 3; } for (const g of this.gates) if (g.cost && !g.dead && g.z > z && g.z - z < best && Math.abs(g.x - x) < g.w / 2) { best = g.z - z; tgt = g; kind = 4; } }
    let pw = 1; if (tgt) { if (kind === 1) { tgt.ramp = Math.min(1, (tgt.ramp || 0) + 0.012 * 4 / w.streams); tgt.rampT = 0.4; pw = 1 + ((w.f.rampMax || w.d.ramp) - 1) * tgt.ramp; this.hurt(tgt, dmg * pw, w.el, w); if (w.f.prism) { let k = w.f.prism; this.near(tgt.x, tgt.z, 2.6, (e) => { if (e !== tgt && k > 0 && !e.dead) { k--; this.hurt(e, dmg * pw * 0.45, w.el, w); } }); } } else if (kind === 2) this.hurtCrate(tgt, dmg * 1.5, w.el); else if (kind === 3) this.hurtBar(tgt, dmg * 1.5, w.el); else this.hurtGate(tgt, dmg); }
    if (!this.headless) this.beams.push({ w: w.id, x1: x, z1: z, x2: x + hx * best, z2: z + hz * best, el: w.el, power: pw });
  }
  lob(w, x, z, dmg, range, hx, hz) {
    for (let i = 0; i < w.n; i++) {
      let tx, tz; const t = w.d.aim === 'front' ? this.nearestTarget(x, z, range) : this.densest(range), o = t || this.frontObject(range);
      if (o) { const fl = w.d.flight; tx = (o.wide && !o.type ? clamp(x, -this.width / 2, this.width / 2) : o.x) + this.rng.range(-0.6, 0.6); tz = o.z + (t ? (t.vz || 0) * fl * 0.8 : 0) + this.rng.range(-0.6, 0.6); } else { tx = x + hx * range * 0.6; tz = z + hz * range * 0.6; }
      const fl = w.d.flight; this.shots.push({ id: NEXT_ID++, kind: 'lob', w: w.id, W: w, el: w.el, x, z, px: x, pz: z, x0: x, z0: z, tx, tz, vx: (tx - x) / fl, vz: (tz - z) / fl, y: 0.8, r: 0.25, life: fl, max: fl, dmg, t: 0, orbit: 0 });
    }
  }
  frontObject(range) { const q = this.squad; for (const c of this.crates) if (c.z > q.z && c.z - q.z < range && Math.abs(c.x - q.x) < q.halfW + c.r + 1) return c; for (const b of this.barricades) if (!b.dead && b.z - q.z < range) { b.wide = true; return b; } for (const g of this.gates) if (g.cost && !g.dead && g.z > q.z && g.z - q.z < range && Math.abs(g.x - q.x) < g.w / 2) { g.wide = true; return g; } return null; }

  // ------------------------------------------------------------------ dégâts
  hurt(e, dmg, el, w, o) { // o.lob : passe outre le bouclier
    if (e.dead || dmg <= 0 || e.state === 'plonge') return 0; if (e.ghost && !this.S.seeGhost && el !== 'arcane') { return 0; }
    const S = this.S; let k = mult(el, e.fam) * (S.famDmg[e.fam] || 1); if (e.elite || e.boss) k *= S.elite; if (e.frozen > 0) k *= 1.5; if (e.shredT > 0) k *= 1 + e.shred; if (w && w.f) { if (w.f.fam && w.f.fam[e.fam]) k *= w.f.fam[e.fam]; if (w.f.fam && e.boss && e.fam !== 'boss' && w.f.fam.boss) k *= w.f.fam.boss; if (w.f.eliteAim && (e.elite || e.boss)) k *= w.f.eliteAim; }
    if (e.boss && this.boss) k *= this.boss.rage; const crit = this.rng() < (w && w.crit !== undefined ? w.crit : S.crit); if (crit) k *= S.critMul; let d = dmg * k;
    if (e.shield > 0) { if (!(o && o.lob) && el !== 'explosif' || e.boss) { const a = Math.min(e.shield, d * (e.boss && (el === 'explosif' || el === 'foudre') ? 1.7 : 1)); e.shield -= a; e.hit = 1; if (!this.headless && this.rng() < 0.25) this.emit({ e: 'bloque', x: e.x, z: e.z }); if (e.shield <= 0) this.emit({ e: 'bouclierbrise', ennemi: !e.boss, x: e.x, z: e.z }); this.wake(e); return a; } }
    e.hp -= d; e.hit = 1; this.stats.dmg += d; this.wake(e);
    if (w) {
      if (w.knock && !e.boss && !e.elite) e.kb = Math.min(9, (e.kb || 0) + w.knock * 2.2);
      if (w.slow) { e.slowT = Math.max(e.slowT, 1.2); e.slowK = Math.max(e.slowK || 0, Math.min(0.75, w.slow) * (e.boss ? 0.45 : 1)); }
      if (w.freeze && !e.boss && this.rng() < w.freeze * (e.elite ? 0.25 : 1)) e.frozen = Math.max(e.frozen, 1.6);
      if (w.stun && !e.boss && this.rng() < w.stun) e.stun = Math.max(e.stun || 0, 0.7);
      if (w.burn) { e.burnD = ((e.burnT > 0 ? e.burnT * (e.burnD || 0) : 0) + d * w.burn) / 2; e.burnT = 2; e.burnS = w.f && w.f.burnSpread; }
      if (S.chain && !(o && o.noChain) && this.rng() < S.chain) { let c = 2; const pts = [[e.x, e.z]]; this.near(e.x, e.z, 3, (n) => { if (n !== e && c > 0 && !n.dead) { c--; pts.push([n.x, n.z]); this.hurt(n, dmg * 0.7, 'foudre', null); } }); if (pts.length > 1) this.emit({ e: 'eclair', pts, el: 'foudre' }); }
    }
    if (S.execute && !e.boss && e.hp > 0 && e.hp < e.maxHp * S.execute) e.hp = 0;
    if (!this.headless && (crit || this.rng() < 0.22 || e.boss)) this.emit({ e: 'touche', x: e.x, z: e.z, y: e.y + e.h * 0.7, el, dmg: d, crit, fam: e.fam, id: e.id, heavy: d > e.maxHp * 0.3 });
    if (e.hp <= 0) this.kill(e, el); return d;
  }
  wake(e) { const g = e.group >= 0 ? this.groups.get(e.group) : null; if (g) { if (!g.awake && Math.abs(e.z - this.squad.z) < 27) g.awake = true; } else e.awake = true; }
  kill(e, el, silent) {
    if (e.dead) return; e.dead = true; e.hp = 0; const st = this.stats, S = this.S, q = this.squad;
    if (e.boss) return this.bossDown(e, el);
    if (e.riseP && el !== 'feu' && !e.risen && this.rng() < e.riseP && !silent) { e.dead = false; e.risen = true; e.hp = e.maxHp * 0.6; e.stun = 1.1; e.state = 'etourdi'; return; }
    st.kills += e.rep; st.combo += e.rep; st.comboT = 1.25; if (st.combo > st.bestCombo) st.bestCombo = st.combo; for (const m of [25, 50, 100, 200, 400, 800]) if (st.combo >= m && st.combo - e.rep < m) this.emit({ e: 'combo', n: m });
    const g = ENEMIES[e.type].gold * e.rep * (e.type === 'gobelin' ? this.level.lootK || 1 : this.level.goldK || 1) * S.gold * (this.mut.dore ? 2 : 1) * (1 + Math.min(0.5, st.combo / 400)); this.addGold(g, e.x, e.z);
    if (e.type === 'gobelin') { st.goblins++; this.emit({ e: 'texte', x: e.x, z: e.z, txt: 'Trésor !', color: '#ffc23d' }); }
    this.ult.charge = Math.min(100, this.ult.charge + 0.45 * S.ult * (e.elite ? 6 : 1)); this.dead.push({ x: e.x, z: e.z }); if (this.dead.length > 60) this.dead.shift();
    this.emit({ e: 'mort', type: e.type, x: e.x, z: e.z, y: e.y, el, elite: e.elite, boss: false, id: e.id, vx: e.vx || 0, vz: e.vz || 0 });
    if (S.lifesteal && this.rng() < S.lifesteal * Math.min(3, e.rep)) this.gain(1, 'conversion', e.x, e.z);
    if (e.burnS && e.burnT > 0) this.near(e.x, e.z, 1.7, (n) => { if (!n.dead && n.burnT <= 0.2) { n.burnT = 2; n.burnD = e.burnD * 0.8; n.burnS = 1; } });
    if (e.frozen > 0) { this.emit({ e: 'gelbrise', x: e.x, z: e.z }); const W = this.weap(q.cur); if (W && W.f.shatter) this.after(0.02, () => this.explode(e.x, e.z, 1.7, e.maxHp * 0.5, 'givre', false)); }
    const def = ENEMIES[e.type];
    if (def.boom) this.after(0.06, () => { this.explode(e.x, e.z, def.boom.r, def.boom.dmg * this.hpK * this.level.hpBase * 0.55, 'explosif', true); this.hitSquad(e.x, e.z, def.boom.r * 0.85, def.boom.kill * this.biteK, 'melee'); });
    else if ((S.explodeKill && this.rng() < S.explodeKill) || this.mut.volatile) { const own = S.explodeKill && !this.mut.volatile; this.after(0.05, () => { this.explode(e.x, e.z, 1.6 * S.aoe, Math.max((e.maxHp * 0.6) / (own ? 1 : Math.max(1, this.hpK)), this.dpsRef() * 0.12), 'explosif', false); if (!own) this.hitSquad(e.x, e.z, 1.2, 1, 'melee'); }); }
    if (def.split && !silent) for (let i = 0; i < def.split.n; i++) { const a = (i / def.split.n) * 6.28; this.spawn(def.split.type, e.x + Math.cos(a) * 0.5, e.z + Math.sin(a) * 0.5, { group: e.group, rep: e.rep, awake: true }); }
  }
  addGold(g, x, z) { this.goldAcc = (this.goldAcc || 0) + g; const k = Math.floor(this.goldAcc); if (k > 0) { this.goldAcc -= k; this.stats.gold += k; this.emit({ e: 'or', x, z, n: k }); } }
  bossDown(e, el) {
    const B = this.boss; this.stats.bossKills++; this.stats.kills++; this.addGold(60 * (this.level.lootK || 1) * this.S.gold, e.x, e.z); this.emit({ e: 'mort', type: B.id, x: e.x, z: e.z, y: e.y, el, elite: true, boss: true, id: e.id, vx: 0, vz: 0 }); this.emit({ e: 'bossmort', x: e.x, z: e.z });
    for (const o of this.enemies) if (!o.dead && !o.boss) this.after(0.2 + this.rng() * 0.8, () => { if (!o.dead) this.kill(o, 'arcane', true); }); this.zones.length = 0; this.eshots.length = 0; B.dead = true; this.boss = null; this.pull = null;
    if (this.mode === 'boss') this.after(1.6, () => this.finish(true));
  }
  explode(x, z, r, dmg, el, big, w) { // dégâts de zone aux ennemis, barils, barricades, mines
    this.emit({ e: 'explosion', x, z, r, el, big: !!big }); this.near(x, z, r, (e) => { const d = hyp(e.x - x, e.z - z); if (d < r + e.r) { this.hurt(e, dmg * (1 - 0.45 * Math.min(1, d / r)), el, w || null, { lob: true, noChain: true }); if (!e.dead && !e.boss && !e.elite && el === 'explosif') e.kb = Math.min(9, (e.kb || 0) + 3); } });
    for (const c of this.crates) if (!c.dead && hyp(c.x - x, c.z - z) < r + c.r) this.hurtCrate(c, dmg * 1.2, el); for (const b of this.barricades) if (!b.dead && Math.abs(b.z - z) < r + 0.6) this.hurtBar(b, dmg, el);
    for (const g of this.gates) if (g.cost && !g.dead && Math.abs(g.z - z) < r && Math.abs(g.x - x) < g.w / 2 + r * 0.5) this.hurtGate(g, dmg * 0.8); for (const t of this.traps) if (t.type === 'mine' && t.on && hyp(t.x - x, t.z - z) < r + 0.6) this.boomMine(t);
  }
  hitSquad(x, z, r, n, cause) { const q = this.squad; if (Math.abs(x - q.x) > q.halfW + r + 0.5 || Math.abs(z - q.z) > q.halfL + r + 1) return 0; let k = 0; for (let i = 1; i < this.soldiers.length; i++) { const s = this.soldiers[i]; if ((s.x - x) ** 2 + (s.z - z) ** 2 < r * r) k++; } if (!k) return 0; const per = q.count / Math.max(1, this.soldiers.length - 1); return this.lose(Math.min(n, k * per), cause, x, z); }
  hurtCrate(c, dmg, el) { if (c.dead) return; c.hp -= dmg * this.S.crate * (el === 'explosif' ? 1.5 : 1); c.hit = 1; if (c.hp <= 0) this.breakCrate(c); }
  breakCrate(c, crushed) {
    c.dead = true; this.stats.crates++; this.emit({ e: 'barilcasse', x: c.x, z: c.z, content: c.content }); const o = c.content; if (crushed) return;
    if (o.t === 'bombe') { this.after(0.05, () => { this.explode(c.x, c.z, 3.4 * this.S.aoe, this.level.hpBase * this.hpK * (o.dmg || 14), 'explosif', true); this.hitSquad(c.x, c.z, 2.4, 8 * this.biteK, 'melee'); }); if (this.chaser) { const k = Math.round(this.chaser.n * 0.12); this.chaser.n -= k; this.chaser.room = Math.min(this.level.chaser.gap, this.chaser.room + 3.5); this.emit({ e: 'texte', x: 0, z: this.chaser.z + 2, txt: '−' + k, color: '#ff8a3c' }); } }
    else if (o.t === 'arme') this.giveWeapon(o.id); else if (o.t === 'soldats') this.gain(Math.round(o.n * this.S.recruit), 'baril', c.x, c.z); else if (o.t === 'soin') this.gain(Math.round(o.n * this.S.recruit), 'soin', c.x, c.z); else if (o.t === 'or') this.addGold(o.n * this.S.gold * (this.level.lootK || 1), c.x, c.z);
    else if (o.t === 'pouvoir') { this.power.cd = 0; this.ult.charge = Math.min(100, this.ult.charge + 40); this.emit({ e: 'texte', x: c.x, z: c.z, txt: 'Énergie', color: '#7fe3ff' }); } else if (o.t === 'relique') { this.pendingPerk = (this.pendingPerk || 0) + 1; }
  }
  giveWeapon(id) { const q = this.squad, W = q.weapons, own = this.weaponLv[id]?.lvl || 1, evo = this.weaponLv[id]?.evo || null; let s = W.findIndex((w) => w && w.id === id); const ref = Math.max(...W.filter(Boolean).map((w) => w.lvl)); if (s >= 0) W[s].lvl += 2; else { s = W.indexOf(null); if (s < 0) s = 1; /* l'arme principale n'est jamais perdue */ W[s] = { id, lvl: Math.max(own, ref) + 1, evo }; } q.cur = s; this.wcache[0] = this.wcache[1] = null; this.spool = 0; this.emit({ e: 'arme', id, slot: s, lvl: W[s].lvl }); }
  hurtBar(b, dmg, el) { if (b.dead) return; b.hp -= dmg * mult(el, 'structure') * (this.S.famDmg.structure || 1); b.hit = 1; if (b.hp <= 0) { b.dead = true; this.emit({ e: 'barricade', z: b.z, x: this.squad.x }); this.addGold(15 * (this.level.lootK || 1), 0, b.z); } }
  hurtGate(g, dmg) { if (g.dead || !g.cost) return; g.hit = 1; g.acc += (dmg * this.S.gateGrow) / (g.cost * this.level.hpBase); let k = 0; while (g.acc >= 1 && g.val < g.cap) { g.acc -= 1; k++; if (g.op === '-') { g.val -= g.step; if (g.val <= 0) { g.op = '+'; g.val = Math.max(1, -g.val); } } else g.val += g.step; if (k > 40) break; } if (g.val >= g.cap) g.acc = 0; g.grow = clamp(g.acc, 0, 1); if (k) this.emit({ e: 'portegrandit', id: g.id, x: g.x, z: g.z, val: g.val }); }

  // ------------------------------------------------------------------ grille
  cellOf(x, z) { const i = Math.floor((x - this.gx0) / CELL), j = Math.floor((z - this.gz0) / CELL); return i < 0 || j < 0 || i >= GX || j >= GZ ? -1 : j * GX + i; }
  buildGrid() { const H = this.head, E = this.enemies; H.fill(-1); this.gx0 = this.squad.x * (this.free ? 1 : 0) - (GX * CELL) / 2; this.gz0 = this.squad.z - (this.free || this.squad.turned ? (GZ * CELL) / 2 : 16); for (let i = 0; i < E.length; i++) { const e = E[i], c = this.cellOf(e.x, e.z); e.nx = -1; if (c >= 0) { e.nx = H[c]; H[c] = i; } } this.gridN = E.length; }
  near(x, z, r, fn) { const R = r + 1.1, i0 = Math.max(0, Math.floor((x - R - this.gx0) / CELL)), i1 = Math.min(GX - 1, Math.floor((x + R - this.gx0) / CELL)), j0 = Math.max(0, Math.floor((z - R - this.gz0) / CELL)), j1 = Math.min(GZ - 1, Math.floor((z + R - this.gz0) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = this.head[j * GX + i]; k >= 0;) { const e = this.enemies[k]; if (!e) break; const n = e.nx; if (!e.dead && (e.x - x) ** 2 + (e.z - z) ** 2 < (r + e.r) ** 2) fn(e); k = n; } }

  // ------------------------------------------------------------------ apparition
  spawn(type, x, z, o = {}) {
    if (this.enemies.length > 330 && !o.force) return null; const d = ENEMIES[type], rep = o.rep || 1; let hk = HP_K * this.hpK * this.level.hpBase * rep * (o.hpK || 1); if (this.mut.nuees && !d.elite) hk *= 0.5;
    const e = { id: NEXT_ID++, type, fam: d.fam, ai: d.ai, x, z, px: x, pz: z, vx: 0, vz: 0, y: d.fly || 0, h: d.h, hp: d.hp * hk, maxHp: d.hp * hk, r: d.r * (rep > 2 ? 1.12 : 1), spd: d.spd * (this.mut.veloce ? 1.3 : 1) * (0.92 + this.rng() * 0.16), bite: d.bite * rep * this.biteK, rep, face: Math.PI, t: this.rng() * 6, cd: d.rate ? this.rng() * d.rate * 0.7 + 0.5 : 0, elite: !!d.elite, boss: false, hit: 0, frozen: 0, slowT: 0, burnT: 0, shield: (d.shield || 0) * hk / rep * rep, shieldMax: (d.shield || 0) * hk, ghost: false, group: o.group ?? -1, state: 'attend', awake: !!o.awake, ox: o.ox || 0, flank: o.flank || 0, riseP: d.rise || 0, atk: 0, nx: -1, elan: o.elan || 0, aggro: o.aggro || 17, dead: false };
    this.enemies.push(e); const g = e.group >= 0 ? this.groups.get(e.group) : null; if (g) g.n += rep; return e;
  }
  // Élastique : une armée bien plus grosse (ou plus petite) que prévu rencontre des ennemis un peu plus (ou moins) résistants.
  band(E, p) { return E ? clamp(Math.pow(firepower(Math.max(4, this.squad.count)) / firepower(E), p), 0.55, 6) : 1; }
  newGroup(color, label = true) { const id = NEXT_ID++; this.groups.set(id, { id, x: 0, z: 0, n: 0, color, label, awake: false }); return id; }
  horde(h, z0 = h.z) { // h : {type|mix:[[type,w]], n, x, w (rayon), shape, rep, flank, aggro, awake}
    const g = this.newGroup('rouge', h.n * (h.rep || 1) >= 4), n = h.n, rng = this.rng, W = this.width / 2 - 0.4, band = (h.hpK || 1) * this.band(h.E, 0.85); if (h.awake) this.groups.get(g).awake = true;
    const c = h.type && ENEMIES[h.type].r > 0.5 ? ENEMIES[h.type].r * 1.25 : 0.47; let lead = 0;
    for (let i = 0; i < n; i++) {
      const type = h.mix ? rng.weighted(h.mix) : h.type; let ox, oz; const big = ENEMIES[type].r > 0.5 ? 1.5 : 1;
      if (h.shape === 'ligne') { const per = Math.max(1, Math.floor((h.w * 2) / (0.72 * big))); ox = ((i % per) - (per - 1) / 2) * 0.72 * big; oz = Math.floor(i / per) * 0.8 * big; }
      else if (h.shape === 'arc') { const a = (i / Math.max(1, n - 1) - 0.5) * 2.4; ox = Math.sin(a) * h.w; oz = -Math.cos(a) * h.w * 0.6 + (i % 3) * 0.7; }
      else if (h.shape === 'colonne') { const per = Math.max(2, Math.floor((h.w * 2) / 0.6)); ox = ((i % per) - (per - 1) / 2) * 0.6; oz = Math.floor(i / per) * 0.62; }
      else if (h.shape === 'epars') { ox = rng.range(-h.w, h.w); oz = rng.range(0, h.l || 8); }
      else { const r = c * big * Math.sqrt(i + 0.5), a = i * GOLDEN; ox = r * Math.cos(a) * 1.25; oz = r * Math.sin(a) * 0.85; }
      if (oz < lead) lead = oz; let x = h.x + ox, z = z0 + oz; if (h.zmin !== undefined && z < h.zmin) z = 2 * h.zmin - z; if (!this.free) x = clamp(x, -W, W); else { const q = this.squad, d = hyp(x - q.x, z - q.z) || 1, m = Math.min(q.halfL + 10, hyp(h.x - q.x, z0 - q.z)); if (d < m) { x = q.x + ((x - q.x) * m) / d; z = q.z + ((z - q.z) * m) / d; } } this.spawn(type, x, z, { group: g, rep: h.rep || 1, ox, flank: h.flank ? (Math.abs(h.x) > W * 0.4 ? Math.sign(h.x) : sgn(ox, i)) : 0, aggro: h.aggro, awake: h.awake, hpK: band, elan: h.elan });
    }
    return g;
  }
  place(o) { // entité du niveau -> objet de la sim
    const dz = this.streamVz || 0;
    switch (o.k) {
      case 'horde': this.horde(o); break;
      case 'gate': this.gates.push({ id: NEXT_ID++, x: o.x, z: o.z, px: o.x, pz: o.z, x0: o.x, w: o.w, op: o.op, val: o.val, buff: o.buff || null, hidden: !!o.hidden, dead: false, grow: 0, hit: 0, side: o.side || 0, pair: o.pair || 0, cost: o.cost || 0, step: o.step || 1, cap: o.cap ?? 9999, acc: 0, move: o.move || null, vz: o.vz ?? dz, t: 0, ttl: o.ttl || 0 }); break;
      case 'crate': this.crates.push({ id: NEXT_ID++, x: o.x, z: o.z, px: o.x, pz: o.z, r: o.r || 0.85, hp: o.n * this.level.hpBase * this.hpK, maxHp: o.n * this.level.hpBase * this.hpK, n: o.n, content: o.content, rot: 0, hit: 0, dead: false, vz: o.vz ?? dz }); break;
      case 'neutral': { const g = this.newGroup('gris'), HW = (this.free ? this.arenaR : this.width / 2) - 0.3; const G = this.groups.get(g); G.plus = true; G.each = 1; const vis = Math.min(40, o.n), each = o.n / vis; for (let i = 0; i < vis; i++) { const r = 0.42 * Math.sqrt(i + 0.5), a = i * GOLDEN, x = clamp(o.x + r * Math.cos(a) * 1.2, -HW, HW), z = o.z + r * Math.sin(a) * 0.85; this.neutrals.push({ id: NEXT_ID++, group: g, x, z, px: x, pz: z, t: this.rng() * 5, each, vz: o.vz ?? dz }); } G.n = o.n; break; }
      case 'wall': this.walls.push({ id: NEXT_ID++, x: o.x, z: o.z, len: o.len, w: o.w || 0.7, h: o.h || 1 }); break;
      case 'trap': this.traps.push({ id: NEXT_ID++, type: o.type, x: o.x, z: o.z, px: o.x, pz: o.z, x0: o.x, w: o.w, l: o.l, on: false, k: 0, ang: 0, side: o.side || 1, per: o.per || 2.4, ph: o.ph || 0, amp: o.amp || 0, vz: o.vz || 0, cd: 0, dir: o.dir || 1, armed: true }); break;
      case 'bar': this.barricades.push({ id: NEXT_ID++, z: o.z, hp: o.hp * this.hpK, maxHp: o.hp * this.hpK, hit: 0, dead: false, final: !!o.final, waves: o.waves || [], wt: 1.2, wi: 0 }); break;
      case 'altar': this.altars.push({ id: NEXT_ID++, z: o.z, dead: false }); break;
      case 'boss': this.bossAt(o); break;
      case 'tip': { const dire = () => (this.squad.z >= o.z - 1 ? this.emit({ e: 'conseil', txt: o.txt }) : this.after(0.3, dire)); this.after(Math.max(0, (o.z - this.squad.z) / this.level.speed), dire); break; }
      case 'embuscade': this.after(o.delay || 0.1, () => { for (const h of o.hordes) this.horde({ ...h, awake: true }, this.squad.z + h.dz); this.emit({ e: 'embuscade' }); }); break;
    }
  }
  bossAt(o) { bossInit(this, o); }

  // ------------------------------------------------------------------ pas de simulation
  step(dt) {
    if (this.phase === 'intro') { this.introT -= dt; this.savePrev(); this.moveSoldiers(dt); if (this.introT <= 0) this.phase = 'run'; else { this.stream(); return; } }
    if (this.phase === 'gagne' || this.phase === 'perdu') { this.savePrev(); this.outro(dt); return; }
    if (this.phase !== 'run') { this.savePrev(); return; }
    if (this.pendingPerk > 0 && this.time > 0.2) { this.pendingPerk--; this.openAltar(); return; }
    this.savePrev(); this.time += dt; this.stats.time = this.time; this.beams.length = 0; this.timeScale = this.ult.id === 'temps' && this.ult.active > 0 ? 0.3 : 1; const edt = dt * this.timeScale;
    if (this.sched.length) this.buildGrid();
    for (let i = 0; i < this.sched.length; i++) { const s = this.sched[i]; s.t -= dt; if (s.t <= 0) { this.sched.splice(i--, 1); s.fn(); if (this.phase !== 'run') return; } }
    this.moveSquad(dt); this.stream(); this.modeStep(edt); if (this.phase !== 'run') return;
    this.buildGrid(); this.buildColumns(); if ((this.aimT -= dt) <= 0) { this.aimT = 0.12; if (this.free || this.squad.turned) this.refreshTargets(); }
    const q = this.squad; if (q.dash <= 0 || true) { this.fire(q.cur, dt, 1); if (this.S.offhand && q.weapons[1 - q.cur]) this.fire(1 - q.cur, dt, this.S.offhand); }
    this.stepShots(dt); this.stepEnemies(edt); if (this.phase !== 'run') return; if (this.boss) { bossStep(this, edt); if (this.phase !== 'run') return; } this.stepEshots(edt); if (this.phase !== 'run') return; this.stepObjects(edt, dt); if (this.phase !== 'run') return; this.stepZones(edt); if (this.phase !== 'run') return; this.stepAllies(dt);
    this.moveSoldiers(dt); this.stepPass(dt); this.timers(dt); this.sweep();
  }
  savePrev() { const f = (L) => { for (const o of L) { o.px = o.x; o.pz = o.z; } }; this.squad.px = this.squad.x; this.squad.pz = this.squad.z; this.pcamZ = this.camZ; f(this.soldiers); f(this.enemies); f(this.shots); f(this.eshots); f(this.crates); f(this.neutrals); f(this.allies); f(this.gates); f(this.traps); if (this.chaser) this.chaser.pz = this.chaser.z; }
  timers(dt) {
    const q = this.squad, st = this.stats; if (q.invuln > 0) q.invuln -= dt; if (q.dash > 0) q.dash -= dt; if (q.slowT > 0) q.slowT -= dt; if (st.comboT > 0 && (st.comboT -= dt) <= 0) st.combo = 0;
    if (this.power.cd > 0) this.power.cd = Math.max(0, this.power.cd - dt); if (this.power.active > 0) this.power.active -= dt; if (this.ult.active > 0) this.ult.active -= dt; else this.ult.charge = Math.min(100, this.ult.charge + 0.9 * this.S.ult * dt); if (this.ult.charge >= 100 && !this.ult.ready) { this.ult.ready = true; this.emit({ e: 'ultpret' }); }
    if (q.shieldMax > 0 && q.shield < q.shieldMax) { q.shieldT += dt; if (q.shieldT > 12) { q.shield = q.shieldMax; q.shieldT = 0; } }
    if (this.S.storm && (this.stormT += dt) > 1.5) { this.stormT = 0; for (let k = 0; k < 3; k++) { const e = this.densest(26); if (e) { this.emit({ e: 'eclair', pts: [[e.x + 1.5, e.z + 6], [e.x, e.z]], el: 'foudre' }); this.explode(e.x, e.z, 1.2, this.dpsRef() * 0.45, 'foudre', false); } } }
    if (this.time % 1 < dt) this.updateProgress();
  }
  updateProgress() { const L = this.level; if (this.mode === 'defense' || this.mode === 'arene') this.progress = clamp((this.wave + (this.waveOn ? 0.5 : 0)) / Math.max(1, L.waves.length), 0, 1); else this.progress = clamp(this.squad.z / L.length, 0, 1); }
  sweep() {
    let L = this.enemies, j = 0; for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.dead) { const g = e.group >= 0 ? this.groups.get(e.group) : null; if (g) { g.n -= e.rep; if (g.n <= 0) this.groups.delete(g.id); } continue; } L[j++] = e; } L.length = j;
    for (const K of ['shots', 'eshots', 'crates', 'gates', 'neutrals', 'traps', 'zones', 'allies', 'altars', 'barricades', 'walls']) { const A = this[K]; let k = 0; for (let i = 0; i < A.length; i++) if (!A[i].dead) A[k++] = A[i]; A.length = k; }
    if (!this.headless) { for (const g of this.groups.values()) { g.sx = 0; g.sz = 0; g.k = 0; } for (const e of L) { const g = this.groups.get(e.group); if (g) { g.sx += e.x; g.sz += e.z; g.k++; } } for (const e of this.neutrals) { const g = this.groups.get(e.group); if (g) { g.sx += e.x; g.sz += e.z; g.k++; } } for (const g of this.groups.values()) if (g.k) { const nx = g.sx / g.k, nz = g.sz / g.k; g.px = g.vu ? g.x : nx; g.pz = g.vu ? g.z : nz; g.vu = true; g.x = nx; g.z = nz; } }
  }

  moveSquad(dt) {
    const q = this.squad, S = this.S; let slow = 1, wind = 0, ice = false, poison = false; for (const t of this.traps) { if (t.type !== 'sable' && t.type !== 'glace' && t.type !== 'vent' && t.type !== 'poison') continue; if (q.z < t.z - t.l / 2 || q.z > t.z + t.l / 2) continue; if (t.type === 'vent') { wind = t.dir * 3.4; continue; } if (Math.abs(q.x - t.x) > t.w / 2) continue; if (t.type === 'sable') slow = 0.55; else if (t.type === 'glace') ice = true; else poison = true; }
    this.poisoned = poison; if (q.slowT > 0) slow *= 0.35; if (q.dash > 0) slow = Math.max(slow, 1); if (this.level.rule === 'glace') ice = ice || true;
    const vmax = 15 * S.move * (q.dash > 0 ? 2.5 : 1) * (0.4 + 0.6 * slow);
    if (this.free) {
      const L = hyp(q.mx, q.mz), sp = 6.6 * S.move * slow * (q.dash > 0 ? 2.5 : 1), k = Math.min(1, dt * (ice ? 2.6 : 9)); const wx = L > 0.05 ? (q.mx / Math.max(1, L)) * sp : 0, wz = L > 0.05 ? (q.mz / Math.max(1, L)) * sp : 0; q.vx += (wx - q.vx) * k; q.vz += (wz - q.vz) * k; q.x += (q.vx + wind) * dt; q.z += q.vz * dt;
      const R = this.arenaR - q.halfW * 0.6 - 0.5; if (Math.abs(q.x) > R) q.x = R * Math.sign(q.x); if (Math.abs(q.z) > R) q.z = R * Math.sign(q.z); this.camZ = q.z; const t = this.targets[0]; const want = t && !t.dead ? Math.atan2(t.x - q.x, t.z - q.z) : L > 0.1 ? Math.atan2(q.mx, q.mz) : q.heading; q.heading = angLerp(q.heading, want, Math.min(1, dt * 7)); return;
    }
    const lim = this.width / 2 - Math.min(q.halfW * 0.72, this.width / 2 - 0.8); let tx = clamp(q.tx, -lim, lim); if (this.pull) tx = clamp(tx + clamp(this.pull.x - q.x, -1, 1) * this.pull.k, -lim, lim);
    let want = clamp((tx - q.x) * 14, -vmax, vmax); if (ice && q.dash <= 0) q.vx += (want - q.vx) * Math.min(1, dt * 5.5); else q.vx += (want - q.vx) * Math.min(1, dt * 26); const ox = q.x; q.x = clamp(q.x + (q.vx + wind) * dt, -lim, lim);
    for (const w of this.walls) if (q.z + 0.6 > w.z && q.z - 0.6 < w.z + w.len) { const side = ox >= w.x ? 1 : -1, m = w.w / 2 + 0.55; if (side > 0 ? q.x < w.x + m : q.x > w.x - m) { q.x = w.x + side * m; q.vx = 0; } }
    if (q.turned) { q.vz = 0; q.heading = angLerp(q.heading, Math.PI, Math.min(1, dt * 6)); return; }
    let sp = this.level.speed * slow * this.speedK * (this.timeScale < 1 ? 0.55 : 1) * (q.dash > 0 ? 1 : 1 - 0.42 * q.choc); q.choc = Math.max(0, q.choc - dt * 2.2); q.blocked = false; const hold = this.holdZ(); if (hold !== null && q.z + sp * dt >= hold) { sp = Math.max(0, (hold - q.z) / dt); if (sp < 0.01) q.blocked = true; } q.z += sp * dt; this.camZ = q.z; q.vz = sp;
  }
  holdZ() { // où l'escouade doit s'arrêter
    if (this.mode === 'defense') return 0; let h = null; for (const b of this.barricades) if (!b.dead) { const z = b.z - 8.5; if (h === null || z < h) h = z; } if (this.bossZ !== undefined && this.bossZ !== null) h = h === null ? this.bossZ : Math.min(h, this.bossZ); const L = this.level.length; if (h === null || L < h) h = L; return h;
  }
  moveSoldiers(dt) {
    const q = this.squad, A = this.soldiers, o = SLOT, dz = q.z - q.pz, dx = q.x - q.px, kx = Math.min(1, dt * 11), c = Math.cos(q.heading), s = Math.sin(q.heading), W = this.width / 2 - 0.25, rot = this.free || q.turned;
    let wl = null; if (!this.free) for (const w of this.walls) if (q.z + q.halfL + 0.4 > w.z && q.z - q.halfL - 0.4 < w.z + w.len) { wl = w; break; }
    for (let i = 0; i < A.length; i++) {
      const p = A[i]; p.t += dt; if (p.lum > 0) p.lum = Math.max(0, p.lum - dt * 3); if (i === 0) { o.x = 0; o.z = q.halfL + 0.55; } else this.slot(p.k, o); let tx = o.x, tz = o.z; if (rot) { tx = o.x * c + o.z * s; tz = -o.x * s + o.z * c; } tx += q.x; tz += q.z; if (!this.free) { if (tx < -W) tx = -W; else if (tx > W) tx = W; if (wl && p.z > wl.z - 0.5 && p.z < wl.z + wl.len + 0.4) { const m = wl.w / 2 + 0.28; if (q.x > wl.x) { if (tx < wl.x + m) tx = wl.x + m; } else if (tx > wl.x - m) tx = wl.x - m; } }
      const kk = p.t < 0.7 ? kx * (0.4 + 0.6 * (p.t / 0.7)) : kx; let mx = (tx - p.x - dx * 0.75) * kk, mz = (tz - p.z - dz) * kk; const pas = rot ? 0 : hyp(mx, mz) / (13 * dt); if (pas > 1) { mx /= pas; mz /= pas; } p.x += dx * 0.75 + mx; p.z += dz + mz; p.face = q.heading;
    }
  }
  stream() { // fait entrer les éléments du niveau dans la zone visible
    const E = this.level.entities; if (!E) return; const lim = this.squad.z + VIEW; while (this.ptr < E.length && E[this.ptr].z <= lim) this.place(E[this.ptr++]);
  }

  // ------------------------------------------------------------------ déroulé selon le mode
  modeStep(dt) {
    const L = this.level, q = this.squad;
    if (this.mode === 'defense' || this.mode === 'arene') return this.waveStep(dt);
    for (const b of this.barricades) if (!b.dead && q.z > b.z - 9.5) { b.wt -= dt; if (b.wt <= 0 && b.waves.length && this.enemies.length < 200) { const h = b.waves[b.wi++ % b.waves.length]; b.wt = h.t || 4; this.horde({ ...h, awake: true, zmin: b.z + 0.8 }, b.z + 1.2 + (h.w || 2) + (h.dz || 0)); } }
    const C = this.chaser; if (C) { if (!q.turned) {
      // à pleine vitesse, l'écart se creuse doucement ; sable, pièges, barils heurtés et mêlées le font fondre
      const pp = this.stats.trapLosses - (C.pp || 0); C.pp = this.stats.trapLosses; if (pp > 0 && C.heurt <= 0) { C.heurt = 0.5; C.room -= 0.9; } C.heurt = (C.heurt || 0) - dt;
      C.room = Math.min(L.chaser.gap, C.room + q.vz * dt - L.speed * (0.985 + 0.0012 * L.world) * (this.timeScale < 1 ? 0.5 : 1) * dt); C.warn -= dt;
      if (C.room < 0.5) { C.room = 4.5; const k = Math.ceil(2 + q.count * clamp(0.045 + 0.04 * this.hpK, 0.05, 0.18)); C.n = Math.max(Math.round(C.n0 * 0.45), C.n - k); this.emit({ e: 'choc', x: q.x, z: q.z - q.halfL, n: k }); this.emit({ e: 'chasse', gap: 0.5 }); C.warn = 2.5; this.lose(k, 'melee', q.x, q.z - q.halfL); if (this.phase !== 'run') return; }
      else if (C.room < 3 && C.warn <= 0) { C.warn = 2.5; this.emit({ e: 'chasse', gap: C.room }); }
      C.gap = C.room; const cz = q.z - q.halfL - C.room; C.z += clamp(cz - C.z, -L.speed * dt, L.speed * 2.2 * dt);
      if (q.z >= L.length - 0.01) { q.turned = true; this.emit({ e: 'volteface' }); this.finalLeft = 3; // la horde déferle en trois vagues
        [0.42, 0.3, 0.28].forEach((p, w) => this.after(w * 3.6, () => { this.finalLeft--; const m = Math.max(12, C.n * p), rep = Math.max(1, Math.ceil(m / 120)), n = Math.round(m / rep), per = Math.max(2, Math.floor((this.width - 1.2) / 0.6)); this.horde({ mix: L.chaser.mix, n, x: 0, w: this.width / 2 - 0.6, shape: 'colonne', rep, awake: true, hpK: 3.4 + w * 0.8, E: L.chaser.E, elan: 17 }, q.z - 36 - (n / per) * 0.62); }));
        this.chaser = null; this.finalOn = true; } } return; }
    if (this.finalOn) { if (!this.enemies.length && !this.finalLeft) this.finish(true); return; }
    if (this.mode !== 'boss' && q.z >= L.length - 0.05 && this.ptr >= L.entities.length) { this.finalT = (this.finalT || 0) + dt; let left = 0; for (const e of this.enemies) if (e.type !== 'gobelin' && !e.passe) left++; if (!left && !this.barricades.some((b) => !b.dead)) this.finish(true); else if (this.finalT > 1) for (const e of this.enemies) { e.awake = true; const g = this.groups.get(e.group); if (g) g.awake = true; } }
  }
  waveStep(dt) {
    const L = this.level, W = L.waves; this.streamVz = this.mode === 'defense' ? -2.6 : 0;
    if (!this.waveOn) { this.waveT -= dt; if (this.waveT <= 0) { this.wave++; if (this.wave >= W.length) { if (L.endless) { W.push(L.endless(this.wave, this)); } else { this.finish(true); return; } } const w = W[this.wave]; if (w.altar) { this.waveT = 0.6; this.openAltar(); return; } this.waveOn = true; this.wq = w.items.map((it) => ({ ...it })).sort((a, b) => a.t - b.t); this.wtime = this.free ? -0.9 : 0; this.wmax = w.max || 30; if (!w.quiet) this.emit({ e: 'vague', n: w.num, total: L.waveCount || 0, boss: !!w.boss }); } return; }
    this.wtime += dt;
    if (this.free) for (const it of this.wq) if ((it.o.k === 'horde' || it.o.k === 'boss') && it.x === undefined && it.t - 0.9 <= this.wtime) { // arène : un cercle rouge marque l'entrée d'un groupe 0,9 s à l'avance
      const q = this.squad, R = 19, B = this.arenaR - 1, a0 = ((it.ang ?? 3.1416) / 3.1416 - 1) * 0.95, t = Math.max(0.3, it.t - this.wtime);
      for (const a of [a0, -a0, a0 * 0.3, 1.45, -1.45, 2.2, -2.2, 3.1416]) { it.x = clamp(q.x + Math.sin(a) * R, -B, B); it.z = clamp(q.z + Math.cos(a) * R, -B, B); if (hyp(it.x - q.x, it.z - q.z) > 13) break; }
      this.zones.push({ id: NEXT_ID++, kind: 'alerte', x: it.x, z: it.z, r: it.o.k === 'boss' ? 3 : clamp((it.o.type && ENEMIES[it.o.type].r > 0.5 ? ENEMIES[it.o.type].r * 2 : 0.6) * Math.sqrt(it.o.n) + 0.4, 1.3, 7), w: 0, l: 0, k: 0, t, dur: t, ttl: 9, then: 'rien' });
    }
    while (this.wq.length && this.wq[0].t <= this.wtime) { const it = this.wq.shift(); if (it.o.k === 'horde') { if (this.free) this.horde({ ...it.o, x: it.x, awake: true }, it.z); else this.horde({ ...it.o, awake: true }, it.o.z ?? 44); } else { let o = it.o; if (this.free && o.k === 'crate') { const q = this.squad, B = this.arenaR - 1.5, D = q.halfW + 5, gene = (x, z) => hyp(x - q.x, z - q.z) < D || this.gates.some((g) => !g.dead && Math.abs(g.x - x) < g.w / 2 + 1.4 && Math.abs(g.z - z) < 2.4); for (let a = 0; a < 6.28 && gene(o.x, o.z); a += 0.785) o = { ...it.o, x: clamp(q.x + Math.sin(a) * (D + 1), -B, B), z: clamp(q.z + Math.cos(a) * (D + 1), -B, B) }; } if (this.free && o.k === 'boss') o = { ...o, x: it.x, z: it.z }; this.place(o); } }
    let left = 0; for (const e of this.enemies) if (!e.dead && e.type !== 'gobelin') left++; if (!this.wq.length && (left <= (this.wave < W.length - 1 || L.endless ? 3 : 0) || (this.wtime > this.wmax && this.wave < W.length - 1)) && !this.boss) { this.waveOn = false; this.waveT = W[this.wave].rest ?? 1.2; this.updateProgress(); }
  }

  // ------------------------------------------------------------------ projectiles alliés
  stepShots(dt) {
    const q = this.squad, W2 = this.width / 2, zmax = q.z + 54, noside = this.free;
    for (const s of this.shots) {
      s.t += dt; s.life -= dt; const w = s.W;
      if (s.kind === 'lob') { s.x += s.vx * dt; s.z += s.vz * dt; const u = clamp(1 - s.life / s.max, 0, 1); s.y = 0.6 + Math.sin(u * Math.PI) * (2.2 + s.max * 2.2); if (s.life <= 0) { s.dead = true; this.explode(s.tx, s.tz, w.aoe, s.dmg * 1.25, w.el, w.aoe > 1.9, w); const pk = w.d.puddle || w.f.puddle; if (pk) this.zones.push({ id: NEXT_ID++, kind: pk, x: s.tx, z: s.tz, r: w.aoe * (w.f.puddleMul || 1), w: 0, l: 0, k: 1, ttl: 3 * (w.f.puddleMul || 1), el: pk, dps: s.dmg * (pk === 'acide' ? 0.9 : 0.7), shred: w.shred, tick: 0 }); } continue; }
      if (s.kind === 'homing') { if (!s.tgt || s.tgt.dead || s.tgt.passe) s.tgt = (w.f.eliteAim && this.enemies.find((e) => e.elite && !e.dead && !e.passe && Math.abs(e.z - q.z) < 28)) || this.pickHoming(s, w.range); if (s.tgt) { const dx = s.tgt.x - s.x, dz = s.tgt.z - s.z, L = hyp(dx, dz) || 1, k = Math.min(1, w.d.turn * dt); s.vx += ((dx / L) * w.speed - s.vx) * k; s.vz += ((dz / L) * w.speed - s.vz) * k; } }
      else if (s.kind === 'boomerang') { if (s.orbit > 0) { s.orbit -= dt; const a = s.t * 7 + s.id; const R = q.halfW + 1.3; s.x = q.x + Math.cos(a) * R; s.z = q.z + Math.sin(a) * (q.halfL + 1.3); if (s.hit && this.time % 0.35 < dt) s.hit.length = 0; if (s.orbit <= 0) s.dead = true; } else { if (!s.back && s.life <= s.max * 0.12) { s.back = true; if (s.hit) s.hit.length = 0; s.life = 3; } if (s.back) { const dx = q.x - s.x, dz = q.z - s.z, L = hyp(dx, dz) || 1; s.vx += ((dx / L) * w.speed * 1.15 - s.vx) * Math.min(1, dt * 7); s.vz += ((dz / L) * w.speed * 1.15 - s.vz) * Math.min(1, dt * 7); if (L < 1.2) { if (w.f.orbit) { s.orbit = 1; if (s.hit) s.hit.length = 0; } else s.dead = true; } } } }
      else if (s.kind === 'bounce' && noside) { const R = this.arenaR, bx = Math.abs(s.x) > R && s.x * s.vx > 0, bz = Math.abs(s.z) > R && s.z * s.vz > 0; if (bx || bz) { if (s.bounces-- > 0) { if (bx) s.vx = -s.vx; if (bz) s.vz = -s.vz; if (w.f.bounceDmg) { s.dmg *= w.f.bounceDmg; s.pierce = w.pierce; } s.life = s.max; if (s.hit) s.hit.length = 0; } else s.dead = true; } }
      else if (s.kind === 'bounce' && !noside) { if ((s.x < -W2 + 0.2 && s.vx < 0) || (s.x > W2 - 0.2 && s.vx > 0)) { if (s.bounces-- > 0) { s.vx = -s.vx; if (w.f.bounceDmg) { s.dmg *= w.f.bounceDmg; s.pierce = w.pierce; s.life = s.max; } if (s.hit) s.hit.length = 0; } else s.dead = true; } for (const l of this.walls) if (s.z > l.z && s.z < l.z + l.len && Math.abs(s.x - l.x) < l.w / 2 + 0.15 && (s.x - l.x) * s.vx < 0) s.vx = -s.vx; }
      else if (s.kind === 'orb') { const R = w.aoe; s.tick -= dt; const pull = w.d.pull * (w.f.pullMul || 1); this.near(s.x, s.z, R, (e) => { if (e.boss) return; const dx = s.x - e.x, dz = s.z - e.z, L = hyp(dx, dz) || 1, p = (pull * dt * (e.elite ? 0.4 : 1)) / Math.max(0.7, L * 0.6); e.x += (dx / L) * Math.min(L, p); e.z += (dz / L) * Math.min(L, p); }); if (s.tick <= 0) { s.tick = 0.14; this.near(s.x, s.z, R * 0.75, (e) => this.hurt(e, s.dmg * 0.115, w.el, w, { lob: true })); for (const c of this.crates) if (hyp(c.x - s.x, c.z - s.z) < R * 0.6 + c.r) this.hurtCrate(c, s.dmg * 0.3, w.el); for (const b of this.barricades) if (!b.dead && Math.abs(b.z - s.z) < R * 0.5) { this.hurtBar(b, s.dmg * 0.3, w.el); s.vz = 0; } for (const g of this.gates) if (g.cost && !g.dead && Math.abs(g.z - s.z) < R * 0.6 && Math.abs(g.x - s.x) < g.w / 2) this.hurtGate(g, s.dmg * 0.3); } if (s.z > q.z + 11 && !this.free) s.vz *= 0.97; if (s.life <= 0 && w.f.implode) this.explode(s.x, s.z, R * 1.1, s.dmg * w.f.implode, w.el, true, w); }
      if (s.orbit <= 0) { s.x += s.vx * dt; s.z += s.vz * dt; } if (s.kind === 'cone') s.r = 0.32 + s.t * 1.15;
      if (s.life <= 0 || s.z > zmax || (!noside && s.kind !== 'bounce' && s.kind !== 'boomerang' && Math.abs(s.x) > W2 + 0.4)) { s.dead = true; continue; }
      if (s.dead || s.kind === 'orb') continue;
      if (!noside && s.kind !== 'boomerang') for (const l of this.walls) if (l.h >= 1.5 && s.z > l.z && s.z < l.z + l.len && Math.abs(s.x - l.x) < l.w / 2) { s.dead = true; break; } if (s.dead) continue;
      this.shotHits(s, w);
    }
  }
  pickHoming(s, range) { let b = null, bd = (range + 4) ** 2; const E = this.enemies; for (let k = 0; k < 8 && E.length; k++) { const e = E[Math.floor(this.rng() * E.length)]; if (e.dead || e.ghost && !this.S.seeGhost || e.state === 'plonge' || e.passe) continue; const d = (e.x - s.x) ** 2 + (e.z - s.z) ** 2; if (d < bd) { bd = d; b = e; } } return b || (this.crates.length ? this.crates[0] : null); }
  shotHits(s, w) {
    const R = s.r + 0.05; let hitE = null; const i0 = Math.floor((s.x - R - 1.9 - this.gx0) / CELL), i1 = Math.floor((s.x + R + 1.9 - this.gx0) / CELL), j0 = Math.floor((Math.min(s.z, s.pz) - R - 1.9 - this.gz0) / CELL), j1 = Math.floor((Math.max(s.z, s.pz) + R + 1.9 - this.gz0) / CELL);
    outer: for (let j = Math.max(0, j0); j <= Math.min(GZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(GX - 1, i1); i++) for (let k = this.head[j * GX + i]; k >= 0;) { const e = this.enemies[k]; if (!e) break; k = e.nx; if (e.dead || (e.ghost && !this.S.seeGhost && s.el !== 'arcane') || e.state === 'plonge') continue;
      // distance au segment parcouru pendant le pas
      const dx = s.x - s.px, dz = s.z - s.pz, L2 = dx * dx + dz * dz || 1e-6, u = clamp(((e.x - s.px) * dx + (e.z - s.pz) * dz) / L2, 0, 1), cx = s.px + dx * u - e.x, cz = s.pz + dz * u - e.z, rr = R + e.r; if (cx * cx + cz * cz > rr * rr) continue; if (s.hit && s.hit.includes(e.id)) continue;
      if (w.aoe > 0 && s.kind !== 'boomerang') { this.explode(s.x, s.z, w.aoe, s.dmg, s.el, w.aoe > 1.5, w); if (w.f.frag) for (let f = 0; f < w.f.frag; f++) { const a = (f / w.f.frag) * 6.28 + this.rng(); if (this.shots.length < 420) this.shots.push({ id: NEXT_ID++, kind: 'shot', w: 'tromblon', W: FRAG, el: 'explosif', x: s.x, z: s.z, px: s.x, pz: s.z, vx: Math.cos(a) * 16, vz: Math.sin(a) * 16, y: 0.5, r: 0.14, life: 0.22, max: 0.22, dmg: s.dmg * 0.4, pierce: 1, hit: null, t: 0, orbit: 0 }); } if (s.pierce-- > 0 && s.el === 'givre') { (s.hit || (s.hit = [])).push(e.id); this.near(s.x, s.z, w.aoe, (n) => { if (!s.hit.includes(n.id)) s.hit.push(n.id); }); continue; } s.dead = true; return; }
      const front = this.hurt(e, s.dmg, s.el, w); hitE = e; void front; if (s.pierce-- <= 0) { s.dead = true; break outer; } (s.hit || (s.hit = [])).push(e.id); if (s.hit.length > 60) s.hit.shift(); }
    if (s.dead) return; void hitE;
    for (const c of this.crates) if (!c.dead && Math.abs(c.x - s.x) < c.r + s.r && Math.abs(c.z - s.z) < c.r * 0.85 + s.r + 0.3 && !(s.hit && s.hit.includes(c.id))) { if (w.aoe > 0 && s.kind !== 'boomerang') this.explode(s.x, s.z, w.aoe, s.dmg, s.el, false, w); else this.hurtCrate(c, s.dmg, s.el); if (s.pierce > 20) { (s.hit || (s.hit = [])).push(c.id); } else { s.dead = true; return; } }
    if (this.free) return; for (const g of this.gates) if (g.cost && !g.dead && s.pz < g.z + 0.2 && s.z >= g.z - 0.1 && Math.abs(s.x - g.x) < g.w / 2 && !(s.hit && s.hit.includes(g.id))) { this.hurtGate(g, s.dmg); if (s.pierce > 20) (s.hit || (s.hit = [])).push(g.id); else { s.dead = true; return; } }
    for (const b of this.barricades) if (!b.dead && s.z >= b.z - 0.5 && s.pz < b.z + 0.5) { if (w.aoe > 0) this.explode(s.x, b.z - 0.4, w.aoe, s.dmg, s.el, false, w); else this.hurtBar(b, s.dmg, s.el); if (s.kind === 'boomerang') { s.back = true; s.life = 3; s.vz = -Math.abs(s.vz); } else s.dead = true; return; }
  }

  // ------------------------------------------------------------------ ennemis
  stepEnemies(dt) {
    const q = this.squad, W = this.width / 2, free = this.free, all2d = free || q.turned, still = all2d || q.vz < 0.5, marche = !all2d && this.mode !== 'defense'; this.meleeN = 0; let tick = (this.tickN = (this.tickN || 0) + 1);
    const lure = this.allies.find((a) => a.type === 'leurre');
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]; if (e.dead || e.boss) { if (e.boss) this.status(e, dt); continue; } this.status(e, dt); if (e.dead) continue; const d = ENEMIES[e.type], g = e.group >= 0 ? this.groups.get(e.group) : null; e.t += dt;
      const dz = e.z - q.z, dx = q.x - e.x, dist = Math.abs(dz);
      if (!e.awake) { if ((g && g.awake) || dist < e.aggro) { e.awake = true; if (g) g.awake = true; } }
      if (!marche && e.passe) e.passe = false; if (marche) { if (!e.passe && dz < (q.blocked ? -q.halfL * 0.35 - 0.2 : -q.halfL * 0.5 - 0.4)) { e.passe = true; e.state = 'charge'; if (g) { g.n -= e.rep; if (g.n <= 0) this.groups.delete(g.id); e.group = -1; } } if (e.passe) { e.vx = 0; e.vz = e.frozen > 0 || e.spd === 0 ? 0 : -e.spd * 0.7 - 1.5; if (e.frozen > 0) e.frozen -= dt; e.z += e.vz * dt; e.face = angLerp(e.face, Math.PI, Math.min(1, dt * 6)); if (dz < -14) { e.dead = true; e.gone = true; } continue; } } // dépassé : il ne revient jamais dans le dos de l'escouade
      if (e.kb) { e.z += e.kb * dt * (all2d ? Math.sign(dz) || 1 : 1); e.kb *= Math.max(0, 1 - dt * 8); if (e.kb < 0.15) e.kb = 0; }
      if (e.frozen > 0) { e.frozen -= dt; e.vx = e.vz = 0; if (marche) this.tenir(e, dz, dx, dt); if (!free && dz < -14 && !q.turned) { e.dead = true; e.gone = true; } if (dist < q.halfL + 1.4 && Math.abs(dx) < q.halfW + 1.2) this.contact(e, d, dt); continue; } if (e.stun > 0) { e.stun -= dt; e.vx = e.vz = 0; e.state = 'etourdi'; if (marche) this.tenir(e, dz, dx, dt); continue; }
      let sp = e.spd; if (e.elan) { if (dist > e.elan) sp = 11; else e.elan = 0; } if (e.slowT > 0) sp *= 1 - (e.slowK || 0.4); // elan : accourt de loin, hors de l'écran
      let vx = 0, vz = 0; e.state = e.awake ? 'charge' : 'attend'; if (still && e.awake) e.aw = (e.aw || 0) + dt; const near = still ? clamp(1 - ((e.aw || 0) - 7) * 0.09, 0, 1) : 1;
      if (e.awake) {
        let tx = q.x, tz = q.z; const lured = lure && Math.abs(lure.z - e.z) < 14; if (lured) { tx = lure.x; tz = lure.z; }
        const ex = tx - e.x, ez = tz - e.z, L = hyp(ex, ez) || 1;
        switch (d.ai) {
          case 'tireur': case 'mage': { const rg = d.range * near; if (L > rg * (free ? 0.75 : 1) || (!free && ez < 0 && L > rg)) { vx = (ex / L) * sp; vz = (ez / L) * sp; } else { e.state = 'attaque'; vx = 0; vz = 0; if (this.mode === 'defense' && L > 9) vz = -sp * 0.35; e.cd -= dt; if (e.cd <= 0 && (all2d || dz > 1)) { e.cd = d.rate * (0.85 + this.rng() * 0.3); if (d.ai === 'mage') this.zones.push({ id: NEXT_ID++, kind: 'alerte', x: q.x, z: q.z + (still ? 0 : 3), r: 2.1, w: 0, l: 0, k: 0, t: 1.2, dur: 1.2, ttl: 9, then: 'gel' }); else this.eshoot(e, d.shot, ex / L, ez / L, L); } } break; }
          case 'tour': { e.state = 'attaque'; if (this.mode === 'defense' || free) { vz = (ez / L) * 1.1; vx = (ex / L) * 0.4; if (L < 11 * near) vz = vx = 0; } if (L < d.range && (all2d || dz > 1.5)) { e.cd -= dt; if (e.cd <= 0) { e.cd = d.rate; if (d.lob) { const lead = still ? 0 : this.level.speed * d.lob.flight * 0.92; this.zones.push({ id: NEXT_ID++, kind: 'alerte', x: q.x + this.rng.range(-0.7, 0.7), z: q.z + lead, r: d.lob.r, w: 0, l: 0, k: 0, t: d.lob.flight, dur: d.lob.flight, ttl: 9, then: 'boulet', dmg: d.lob.dmg, sx: e.x, sz: e.z }); this.emit({ e: 'alerte', x: q.x, z: q.z + lead, r: d.lob.r }); } else this.eshoot(e, d.shot, ex / L, ez / L, L); } } break; }
          case 'voleur': { const away = all2d ? -1 : 1; if (free) { vx = (-ex / L) * sp * 0.85; vz = (-ez / L) * sp * 0.85; } else { vz = dz < 13 ? this.level.speed * 0.98 + (13 - dz) * 0.3 : 0.3; if (this.mode === 'defense') vz = dz > 14 ? -2.2 : 0.4; vx = Math.sin(e.t * 1.7 + e.id) * 4; } void away; e.life = (e.life ?? 11) - dt; if (e.life <= 0 && !free || e.life < -8) { vz = 14; if (dz > 40 || free) { e.dead = true; e.gone = true; } } break; }
          case 'belier': { // un groupe charge dans une seule bande commune, annoncée avant la frappe
            if (e.ch === undefined) e.ch = 0;
            if (e.ch === 0) {
              if (L < 21) {
                e.ch = 1; e.wt = 0.85; let c = g && g.chT > this.time ? g.ch : null;
                if (!c) {
                  c = { x: all2d ? q.x : clamp(q.x, -W + 1.9, W - 1.9), z: q.z, dx: all2d ? ex / L : 0, dz: all2d ? ez / L : -1, w: g && g.n > 3 ? 3.8 : 1.5 }; if (g) { g.ch = c; g.chT = this.time + 1.3; }
                  this.zones.push({ id: NEXT_ID++, kind: 'couloir', x: all2d ? e.x + c.dx * 9 : c.x, z: all2d ? e.z + c.dz * 9 : (e.z + q.z) / 2, r: 0, w: c.w, l: all2d ? 18 : Math.max(8, L + 5), ang: Math.atan2(c.dx, c.dz), k: 0, t: 0.85, dur: 0.85, ttl: 9, then: 'rien', follow: all2d ? null : e });
                }
                e.c = c; e.dx = c.dx; e.dz = c.dz; e.lat = clamp(((e.z - c.z) * c.dx - (e.x - c.x) * c.dz) * 0.35, 0.5 - c.w / 2, c.w / 2 - 0.5);
              } else { const v = e.elan ? sp : 3; vx = (ex / L) * v; vz = (ez / L) * v; }
            } else if (e.ch === 1) { e.state = 'prepare'; e.wt -= dt; const c = e.c, v = clamp((e.lat - (e.z - c.z) * c.dx + (e.x - c.x) * c.dz) * 6, -9, 9); vx = -c.dz * v; vz = c.dx * v; if (e.wt <= 0) { e.ch = 2; e.wt = all2d ? 1.7 : 9; } }
            else { vx = (e.dx || 0) * sp; vz = (e.dz || -1) * sp; e.wt -= dt; if (e.wt <= 0) e.ch = 0; }
            break;
          }
          case 'fantome': { e.ghost = Math.sin(e.t * 2.1) > 0.5; vx = (ex / L) * sp; vz = (ez / L) * sp; if (!free) vx += Math.sin(e.t * 2.3 + e.id) * 1.6; break; }
          case 'serpent': { vx = (ex / L) * sp * 0.7 + Math.cos(e.t * 3.2 + e.id) * sp * 0.75; vz = (ez / L) * sp; break; }
          case 'invocateur': { if (L > 13 * near) { vx = (ex / L) * sp; vz = (ez / L) * sp; } e.cd -= dt; if (e.cd <= 0 && L < 28 && this.enemies.length < 220) { e.cd = d.summon.rate / Math.max(0.4, near); e.state = 'attaque'; const gid = e.sg && this.groups.has(e.sg) ? e.sg : (e.sg = this.newGroup('rouge')); this.groups.get(gid).awake = true; for (let k = 0; k < d.summon.n; k++) this.spawn(d.summon.type, clamp(e.x + this.rng.range(-1.6, 1.6), free ? -99 : -W, free ? 99 : W), e.z + this.rng.range(-1.6, -0.4), { group: gid, awake: true, rep: e.rep }); this.emit({ e: 'texte', x: e.x, z: e.z, txt: '', color: '#62e08a' }); } break; }
          case 'soin': { if (L > 11 * near) { vx = (ex / L) * sp; vz = (ez / L) * sp; } e.cd -= dt; if (e.cd <= 0) { e.cd = 0.5; let any = false; this.near(e.x, e.z, d.heal.r, (n) => { if (n !== e && n.hp < n.maxHp && !n.boss) { n.hp = Math.min(n.maxHp, n.hp + n.maxHp * d.heal.rate * 0.5 * near); any = true; } }); if (any) e.state = 'attaque'; } break; }
          default: { // horde, rush, kamikaze
            let ax = tx + e.ox * (L > 4 ? 0.75 : 0.25) * near; if (e.flank && !lured && !free && dz > q.halfL + 4) ax = clamp(q.x + e.flank * (q.halfW + 1.6), -W, W); const fx = ax - e.x; if (all2d || lured) { const FL = hyp(fx, ez) || 1; vx = (fx / FL) * sp; vz = (ez / FL) * sp; } else { vz = q.blocked && dz < -q.halfL * 0.2 ? 0 : -sp; vx = clamp(fx * 1.8, -sp * 0.85, sp * 0.85); }
            if (e.flank && dist < q.halfL + 0.5) vx = clamp(dx * 4, -sp * 1.4, sp * 1.4); break; }
        }
      }
      // séparation douce, un pas sur trois
      if ((tick + i) % 3 === 0 && !e.fly) { let px = 0, pz = 0, c = 0; const ci = this.cellOf(e.x, e.z); if (ci >= 0) for (let k = this.head[ci], n = 0; k >= 0 && n < 7; n++) { const o = this.enemies[k]; if (!o) break; k = o.nx; if (o === e || o.dead) continue; const sx = e.x - o.x, sz = e.z - o.z, m = (e.r + o.r) * 0.86, D = sx * sx + sz * sz; if (D < m * m && D > 1e-6) { const l = Math.sqrt(D); const f = (m - l) / l; px += sx * f; pz += sz * f; c++; } } if (c) { e.x += clamp(px * 0.45, -0.12, 0.12); e.z += clamp(pz * 0.45, -0.12, 0.12); } }
      e.vx = vx; e.vz = vz; e.x += vx * dt; e.z += vz * dt;
      if (!free) { const wl = W - e.r * 0.8; if (e.x < -wl) e.x = -wl; else if (e.x > wl) e.x = wl; if (!d.fly) for (const l of this.walls) if (e.z > l.z - 0.2 && e.z < l.z + l.len + 0.2 && Math.abs(e.x - l.x) < l.w / 2 + e.r) e.x = l.x + (e.x >= l.x ? 1 : -1) * (l.w / 2 + e.r); }
      if (Math.abs(vx) + Math.abs(vz) > 0.1) e.face = angLerp(e.face, Math.atan2(vx, vz), Math.min(1, dt * 8)); else e.face = angLerp(e.face, Math.atan2(dx, -dz), Math.min(1, dt * 6));
      if (marche && this.tenir(e, dz, dx, dt)) e.state = 'attaque';
      if (dist < q.halfL + e.r + 0.7 && Math.abs(dx) < q.halfW + e.r + 0.6 && (!marche || dz > -q.halfL * 0.35 - 0.2)) { this.contact(e, d, dt); if (this.phase !== 'run') return; }
      if (e.dead) continue; const back = this.mode === 'defense' ? -3 : -16; if (!free && !q.turned && dz < back) { if (this.mode === 'defense' && e.type !== 'gobelin') this.lose(Math.max(1, e.bite), 'melee', q.x, q.z); e.dead = true; e.gone = true; if (this.phase !== 'run') return; }
    }
    if (this.meleeN > 2 && (this.shockT = (this.shockT || 0) - dt) <= 0) { this.shockT = 0.18; this.emit({ e: 'choc', x: this.shockX, z: this.shockZ, n: this.meleeN }); }
  }
  tenir(e, dz, dx, dt) { // une brute ne traverse pas les rangs : elle recule avec le premier rang, sans saut
    const q = this.squad; if (!e.elite || e.y || e.ai === 'voleur' || dz <= 0 || Math.abs(dx) >= q.halfW + e.r * 0.2 || this.walls.some((l) => e.z > l.z - 1 && q.z < l.z + l.len && (e.x > l.x) !== (q.x > l.x))) return false;
    const u = clamp(dx / (q.halfW + 0.01), -1, 1), f = q.halfL * 0.9 * Math.sqrt(1 - u * u * 0.8) + e.r * 0.45; if (dz >= f) return false; e.z = Math.min(q.z + f, e.z + (q.vz + 8) * dt); q.choc = 1; return true;
  }
  status(e, dt) {
    if (e.hit > 0) e.hit = Math.max(0, e.hit - dt * 7); if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowK = 0; } if (e.shredT > 0) e.shredT -= dt; if (e.rampT > 0) { e.rampT -= dt; if (e.rampT <= 0) e.ramp = 0; } e.atk -= dt;
    if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burnD * dt * (this.timeScale < 1 ? 1 / this.timeScale : 1); this.stats.dmg += e.burnD * dt; if (e.hp <= 0) this.kill(e, 'feu'); }
  }
  contact(e, d, dt) { // mêlée : un fantassin vaut un soldat ; les élites frappent en boucle
    const q = this.squad, A = this.soldiers; let b = null, bd = (e.r + 0.34) ** 2; for (let i = 1; i < A.length; i++) { const s = A[i], D = (s.x - e.x) ** 2 + (s.z - e.z) ** 2; if (D < bd) { bd = D; b = s; } } if (!b) return; if (d.ai === 'voleur') return;
    this.meleeN++; this.shockX = e.x; this.shockZ = e.z; q.choc = Math.min(1, q.choc + (e.elite ? 0.3 : 0.1)); const S = this.S;
    if (S.thorns && (!e.th || this.time - e.th > 0.4)) { e.th = this.time; this.near(e.x, e.z, 1.2, (n) => this.hurt(n, S.thorns * this.S.dmg * 1.34, 'percant', null, { noChain: true })); if (e.dead) return; }
    if (q.invuln > 0) { if (this.ult.id === 'phalange' && this.ult.active > 0) { this.hurt(e, this.dpsRef() * 1.2 * dt * 8 + 1, 'percant', null, { lob: true, noChain: true }); } if (!e.dead && !e.elite) { e.kb = 7; } return; }
    if (d.ai === 'kamikaze') { this.kill(e, 'explosif'); return; }
    if (!e.elite && e.fam !== 'structure') { this.lose(e.bite, 'melee', e.x, e.z); if (this.phase === 'run') this.kill(e, 'percant', d.split && false); return; }
    if (e.atk <= 0) { e.atk = 0.55; this.lose(e.bite * 0.5, 'melee', e.x, e.z); if (this.phase !== 'run') return; this.hurt(e, this.dpsRef() * 0.3, 'percant', null, { noChain: true, lob: true }); if (!e.dead && e.fam === 'structure') { e.hp -= e.maxHp * 0.34; if (e.hp <= 0) this.kill(e, 'explosif'); } }
  }
  eshoot(e, s, dx, dz, L) { const n = s.n || 1, sp = s.speed, fl = L / sp, q = this.squad; let ax = dx, az = dz; if (!this.free && !q.turned && !q.blocked) { const tz = q.z + this.level.speed * fl * 0.6 - e.z, tx = q.x - e.x, l = hyp(tx, tz) || 1; ax = tx / l; az = tz / l; } for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.16 + (this.rng() - 0.5) * 0.08, c = Math.cos(a), s2 = Math.sin(a); this.eshots.push({ id: NEXT_ID++, x: e.x, z: e.z, px: e.x, pz: e.z, y: 0.7 + e.y * 0.6, r: s.aoe ? 0.35 : 0.16, type: s.aoe ? 'feu' : 'fleche', vx: (ax * c + az * s2) * sp, vz: (az * c - ax * s2) * sp, life: 2.8, dmg: s.dmg * e.rep * this.biteK, aoe: s.aoe || 0 }); } }
  stepEshots(dt) {
    const q = this.squad, A = this.soldiers; for (const s of this.eshots) {
      s.life -= dt; if (s.life <= 0) { s.dead = true; continue; } s.x += s.vx * dt; s.z += s.vz * dt; if (!this.free && Math.abs(s.x) > this.width / 2 + 1) { s.dead = true; continue; } for (const l of this.walls) if (l.h >= 1.5 && s.z > l.z && s.z < l.z + l.len && Math.abs(s.x - l.x) < l.w / 2) s.dead = true; if (s.dead) continue;
      if (Math.abs(s.x - q.x) > q.halfW + 0.8 || Math.abs(s.z - q.z) > q.halfL + 1) continue; const R = (s.r + 0.3) ** 2; for (let i = 1; i < A.length; i++) if ((A[i].x - s.x) ** 2 + (A[i].z - s.z) ** 2 < R) { s.dead = true; if (s.aoe) { this.emit({ e: 'explosion', x: s.x, z: s.z, r: s.aoe, el: 'feu', big: false }); this.hitSquad(s.x, s.z, s.aoe, s.dmg, s.boss ? 'boss' : 'tir'); } else this.lose(s.dmg, s.boss ? 'boss' : 'tir', s.x, s.z); break; } if (this.phase !== 'run') return;
    }
  }

  // ------------------------------------------------------------------ portes, barils, prisonniers, pièges, autels
  stepObjects(dt, rdt) {
    const q = this.squad, W = this.width / 2;
    for (const g of this.gates) {
      g.t += dt; if (g.hit > 0) g.hit = Math.max(0, g.hit - rdt * 6); if (g.move) g.x = g.x0 + Math.sin((g.t / g.move.per) * 6.283 + (g.move.ph || 0)) * g.move.amp; if (g.vz) g.z += g.vz * dt; if (g.ttl && g.t > g.ttl) { g.dead = true; continue; } if (g.dead) continue;
      const bord = this.free ? 0 : q.halfL * 0.9, rel = q.z + bord - g.z; if (g.hidden && Math.abs(rel) < 7) { g.hidden = false; g.hit = 1; }
      if (this.free ? g.t > 0.3 && hyp(Math.max(0, Math.abs(q.x - g.x) - g.w / 2), rel) < Math.max(0.8, q.halfL * 0.9) : rel >= 0 && rel < bord + 0.4 && Math.abs(q.x - g.x) <= g.w / 2 + (g.pair ? 0.16 : 0)) this.takeGate(g); else if (rel > 9 + bord && !this.free) g.dead = true;
    }
    for (const c of this.crates) {
      if (c.dead) continue; if (c.hit > 0) c.hit = Math.max(0, c.hit - rdt * 7); if (c.vz) { c.z += c.vz * dt; c.rot += (c.vz * dt) / c.r; } c.n = Math.max(1, Math.ceil(c.hp / (this.level.hpBase * this.hpK))); const dx = Math.abs(c.x - q.x), dz = c.z - q.z; if (dz < -14 && !this.free) { c.dead = true; continue; }
      if (dx < q.halfW + c.r && Math.abs(dz) < q.halfL + c.r) { let hit = null; for (let i = 1; i < this.soldiers.length; i++) { const s = this.soldiers[i]; if (Math.abs(s.x - c.x) < c.r + 0.15 && Math.abs(s.z - c.z) < c.r * 0.8 + 0.15) { hit = s; break; } } if (hit) { this.lose(Math.min(c.n, 2 + Math.ceil(q.count * 0.3)), 'piege', hit.x, hit.z); this.breakCrate(c, true); if (c.content.t === 'bombe' && this.phase === 'run') { c.dead = true; this.explode(c.x, c.z, 3, this.level.hpBase * 10, 'explosif', true); } if (this.phase !== 'run') return; } }
    }
    for (const n of this.neutrals) { if (n.dead) continue; n.t += dt; if (n.vz) n.z += n.vz * dt; const dx = q.x - n.x, dz = n.z - q.z; if (dz < -14 && !this.free) { n.dead = true; continue; } if (Math.abs(dx) < q.halfW + 0.7 && Math.abs(dz) < q.halfL + 0.7) { n.dead = true; const G = this.groups.get(n.group); if (G) { G.n = Math.max(0, G.n - n.each); if (G.n < 0.5) this.groups.delete(n.group); } this.recAcc = (this.recAcc || 0) + n.each * this.S.recruit; const k = Math.floor(this.recAcc + 1e-6); if (k > 0) { this.recAcc -= k; this.stats.recruits += k; this.gain(k, 'prisonnier', n.x, n.z); } } }
    for (const a of this.altars) if (!a.dead && q.z >= a.z) { a.dead = true; this.openAltar(); return; }
    for (const w of this.walls) if (w.z + w.len < q.z - 16) w.dead = true; for (const b of this.barricades) if (b.hit > 0) b.hit = Math.max(0, b.hit - rdt * 6);
    for (const t of this.traps) { this.stepTrap(t, dt); if (this.phase !== 'run') return; } void W;
  }
  takeGate(g) {
    this.endPass(); const q = this.squad, S = this.S, before = q.count, autres = []; g.dead = true; if (g.pair) for (const o of this.gates) if (o.pair === g.pair && o !== g) { if (!o.dead) autres.push(o); o.dead = true; } this.stats.gatesTaken++; let good = true, total = 0, rep = S.twin && g.op !== 'x' && g.op !== '/' && g.op !== '-' ? 2 : 1;
    if (g.op === '+') total = Math.round(g.val * S.gatePlus) * rep; else if (g.op === 'x') total = Math.round(q.count * (g.val - 1)); else if (g.op === '-') { good = false; total = -Math.min(Math.round(g.val), before - 1); } else if (g.op === '/') { good = false; total = -(before - Math.max(1, Math.ceil(before / g.val))); }
    else if (g.op === 'buff') { while (rep-- > 0) { if (g.buff === 'cadence') this.buffs.rof = (this.buffs.rof || 1) * 1.25; else if (g.buff === 'degats') this.buffs.dmg = (this.buffs.dmg || 1) * 1.25; else if (g.buff === 'portee') this.buffs.range = (this.buffs.range || 1) * 1.25; else if (g.buff === 'bouclier') { q.shieldMax = this.S.shield += 10; q.shield = q.shieldMax; } else if (g.buff === 'arme') { for (const w of q.weapons) if (w) w.lvl += 2; } else if (g.buff === 'ultime') this.ult.charge = 100; } }
    this.pass = { id: NEXT_ID++, g, x: g.x, z: g.z, vz: g.vz || 0, w: g.w, ton: g.op === 'buff' ? 2 : good ? 1 : 3, n0: Math.max(1, this.soldiers.length - 1), vus: 0, total, fait: 0, t: 0, dur: this.free ? 0.55 : clamp((q.halfL * 1.9) / Math.max(2.4, q.vz || -g.vz || 2.4) * 1.15, 0.4, 1.15), but: visCount(Math.max(1, before + total)) };
    this.emit({ e: 'porte', id: g.id, op: g.op, val: g.val, buff: g.buff, x: g.x, z: g.z, good, before, n: Math.abs(total), g, autres });
  }
  stepPass(dt) { // chaque soldat qui franchit la porte compte : l'effectif monte (ou baisse) au rythme des rangs
    const P = this.pass; if (!P) return; const q = this.squad, A = this.soldiers, L = PASSANTS; L.length = 0; P.t += dt; P.z += P.vz * dt * this.timeScale; const kt = Math.min(1, P.t / P.dur);
    for (let i = 1; i < A.length; i++) { const s = A[i]; if (s.cr === P.id || (this.free ? P.vus + L.length >= P.n0 * kt : s.z < P.z)) continue; s.cr = P.id; s.lum = 1; s.ton = P.ton; L.push(s); } P.vus += L.length;
    const k = Math.min(1, Math.max(P.vus / P.n0, kt * kt)), but = k >= 1 ? P.total : Math.trunc(P.total * k), d = but - P.fait; P.fait = but;
    if (d > 0) { q.count = Math.min(9999, q.count + d); if (q.count > q.maxCount) q.maxCount = q.count; this.clones(L); } else if (d < 0) { if (!L.length && k < 1) P.fait -= d; else { const s = L.length ? L[L.length - 1] : A[1 + Math.floor(this.rng() * (A.length - 1))]; this.lose(Math.min(-d, q.count - 1), 'porte', s ? s.x : P.x, s ? s.z : P.z, true); } }
    if (L.length) this.emit({ e: 'passe', n: L.length, k, ton: P.ton, x: L[0].x, z: P.z }); if (k >= 1 && P.t > 0.2) this.endPass();
  }
  clones(L) { // les recrues sortent de la porte à côté du soldat qui vient de la franchir et filent vers la place libre la plus proche
    const q = this.squad, P = this.pass, A = this.soldiers; this.layout(); const want = visCount(q.count) + 1; if (A.length >= want) return; const n = Math.min(255, Math.max(P.but, want - 1)), pris = PLACES.fill(0); for (let i = 1; i < A.length; i++) pris[A[i].k] = 1;
    for (let j = 0; A.length < want; j++) {
      const m = L.length ? L[j % L.length] : null, x = m ? m.x : P.x + this.rng.range(-0.4, 0.4) * P.w, z = m ? m.z : P.z; let bk = A.length, bd = 1e9; for (let k = 1; k <= n; k++) { if (pris[k]) continue; this.slot(k, SLOT); const dx = q.x + SLOT.x - x, dz = q.z + SLOT.z - z, D = dx * dx + dz * dz * (dz < 0 ? 1.6 : 1); if (D < bd) { bd = D; bk = k; } } pris[bk] = 1;
      const s = { id: NEXT_ID++, x: x + this.rng.range(-0.18, 0.18), z: z - this.rng() * 0.15, px: 0, pz: 0, t: 0, face: q.heading, hero: false, k: bk, cr: P.id, lum: 1, ton: P.ton }; s.px = s.x; s.pz = s.z; A.push(s);
    }
  }
  endPass() {
    const P = this.pass; if (!P) return; const q = this.squad, d = P.total - P.fait; P.fait = P.total;
    if (d > 0) { q.count = Math.min(9999, q.count + d); if (q.count > q.maxCount) q.maxCount = q.count; this.clones([]); } else if (d < 0) this.lose(Math.min(-d, q.count - 1), 'porte', P.x, P.z, true);
    this.pass = null; this.syncSoldiers(); this.emit({ e: 'portefin', id: P.g.id, n: Math.abs(P.total), good: P.ton !== 3, ton: P.ton });
  }
  stepTrap(t, dt) {
    const q = this.squad; t.cd -= dt; const T = this.time + t.ph, rel = q.z - t.z; if (rel > 16 && !this.free) { t.dead = true; return; } if (Math.abs(rel) > 40) return; let hx = t.x, hz = t.z, kill = 0, shape = 0; // shape 0 rect, 1 cercle
    switch (t.type) {
      case 'pics': { const u = (T % t.per) / t.per; t.k = u < 0.45 ? 0 : u < 0.55 ? (u - 0.45) * 10 : u < 0.92 ? 1 : (1 - u) * 12.5; t.on = t.k > 0.6; kill = t.on ? 0.55 : 0; break; }
      case 'scie': t.x = t.x0 + Math.sin((T / t.per) * 6.283) * t.amp; t.ang += dt * 14; t.on = true; hx = t.x; kill = 0.7; shape = 1; break;
      case 'marteau': { const u = (T % t.per) / t.per; t.k = u < 0.55 ? 0 : u < 0.68 ? (u - 0.55) / 0.13 : u < 0.8 ? 1 : 1 - (u - 0.8) / 0.2; const was = t.on; t.on = u >= 0.67 && u < 0.74; if (t.on && !was) { t.cd = 0; if (Math.abs(rel) < 26) this.emit({ e: 'explosion', x: t.x, z: t.z, r: t.w * 0.5, el: 'percant', big: false }); } kill = t.on ? 0.9 : 0; shape = 1; break; }
      case 'lave': { const u = (T % t.per) / t.per; t.k = u < 0.4 ? 0 : u < 0.62 ? (u - 0.4) / 0.22 * 0.5 : u < 0.95 ? 1 : 0; t.on = t.k >= 1; kill = t.on ? 0.6 : 0; break; }
      case 'laser': { const u = (T % t.per) / t.per; t.k = u < 0.35 ? 0 : u < 0.55 ? (u - 0.35) * 2.5 : 1; t.on = t.k >= 1; kill = t.on ? 0.6 : 0; break; }
      case 'poison': t.on = true; t.k = 1; if (t.cd <= 0 && Math.abs(rel) < t.l / 2 && Math.abs(q.x - t.x) < t.w / 2 + q.halfW * 0.4) { t.cd = 0.4; this.lose(Math.max(1, q.count * 0.022), 'piege', q.x, q.z); } if (t.cd <= 0.05) { t.cd = Math.max(t.cd, 0.1); } return;
      case 'trou': t.on = true; kill = 0.85; if ((this.tickN % 4) === 0) for (const e of this.enemies) if (!e.dead && !e.boss && !ENEMIES[e.type].fly && Math.abs(e.x - t.x) < t.w / 2 - 0.1 && Math.abs(e.z - t.z) < t.l / 2 - 0.1) this.kill(e, 'arcane', true); break;
      case 'rondins': if (this.free ? true : t.z - q.z < 34) { t.z += t.vz * dt; t.rl = 1; t.ang += (t.vz * dt) / 0.5; } t.on = true; hz = t.z; kill = 0.75; for (const e of this.enemies) if (!e.dead && !e.boss && !ENEMIES[e.type].fly && Math.abs(e.z - t.z) < 0.6 && Math.abs(e.x - t.x) < t.w / 2 && !(e.lg === t.id)) { e.lg = t.id; this.hurt(e, 6 * this.level.hpBase * this.hpK, 'percant', null, { lob: true }); } break;
      case 'mine': { if (!t.armed) { t.dead = true; return; } t.on = true; if (Math.abs(rel) < 4 + q.halfL) for (let i = 1; i < this.soldiers.length; i++) { const s = this.soldiers[i]; if ((s.x - t.x) ** 2 + (s.z - t.z) ** 2 < 0.36) { this.boomMine(t); return; } } if (this.tickN % 6 === 0) { let hit = false; this.near(t.x, t.z, 0.4, (e) => { if (!ENEMIES[e.type]?.fly) hit = true; }); if (hit) this.boomMine(t); } return; }
      default: t.on = true; t.k = 1; return; // glace, sable, vent : gérés dans moveSquad
    }
    if (!kill || t.cd > 0) return; const hw = t.w / 2, hl = t.l / 2; if (Math.abs(hx - q.x) > q.halfW + hw + 0.4 || Math.abs(hz - q.z) > q.halfL + hl + 0.8) return; let c = 0, lx = 0, lz = 0;
    for (let i = 1; i < this.soldiers.length; i++) { const s = this.soldiers[i]; const ok = shape ? (s.x - hx) ** 2 + (s.z - hz) ** 2 < (hw + 0.15) ** 2 : Math.abs(s.x - hx) < hw && Math.abs(s.z - hz) < hl; if (ok) { c++; lx = s.x; lz = s.z; } } if (c) { t.cd = 0.16; const per = q.count / Math.max(1, this.soldiers.length - 1); this.lose(Math.max(1, c * per * kill * 0.42), 'piege', lx, lz); }
  }
  boomMine(t) { if (!t.armed) return; t.armed = false; t.dead = true; this.explode(t.x, t.z, 2.3, this.level.hpBase * this.hpK * 9, 'explosif', true); this.hitSquad(t.x, t.z, 1.9, Math.max(4, this.squad.count * 0.12), 'piege'); }
  stepZones(dt) {
    const q = this.squad; for (const z of this.zones) {
      if (z.dead) continue;
      if (z.kind === 'feu' || z.kind === 'acide') { z.ttl -= dt; z.tick -= dt; if (z.ttl <= 0) { z.dead = true; continue; } if (z.tick <= 0) { z.tick = 0.25; this.near(z.x, z.z, z.r, (e) => { if (z.kind === 'acide') { e.shredT = 2.5; e.shred = Math.max(e.shred || 0, z.shred || 0.35); } this.hurt(e, z.dps * 0.25, z.kind === 'feu' ? 'feu' : 'acide', null, { lob: true, noChain: true }); }); } z.k = Math.min(1, z.ttl); continue; }
      if (z.kind === 'gelzone') { z.ttl -= dt; if (z.ttl <= 0) { z.dead = true; continue; } if (hyp(q.x - z.x, q.z - z.z) < z.r + q.halfW * 0.3) q.slowT = Math.max(q.slowT, 0.25); continue; }
      if (z.vz) { z.z += z.vz * dt; if (z.kind === 'ligne') { if (z.cd > 0) z.cd -= dt; else if (Math.abs(z.z - q.z) < q.halfL + 0.5) { let c = 0; for (let i = 1; i < this.soldiers.length; i++) { const s = this.soldiers[i]; if (Math.abs(s.x - z.x) < z.w / 2 && Math.abs(s.z - z.z) < z.l / 2 + 0.25) c++; } if (c) { z.cd = 0.12; this.lose(Math.max(1, (c * q.count) / Math.max(1, this.soldiers.length - 1) * 0.5), 'boss', clamp(q.x, z.x - z.w / 2, z.x + z.w / 2), z.z); if (this.phase !== 'run') return; } } if (z.z < q.z - 10) z.dead = true; } continue; }
      // zones annoncées : k monte de 0 à 1 puis effet
      if (z.follow && !z.follow.dead) z.z = (z.follow.z + q.z) / 2; z.t -= dt; z.k = clamp(1 - z.t / z.dur, 0, 1); if (z.track && z.t > 0.45) { z.x += clamp(q.x - z.x, -z.track * dt, z.track * dt); z.z = q.z; }
      if (z.t <= 0) { z.dead = true; this.fireZone(z); if (this.phase !== 'run') return; }
    }
  }
  fireZone(z) {
    const q = this.squad; if (z.then === 'rien') return; if (z.then === 'gel') { this.zones.push({ id: NEXT_ID++, kind: 'gelzone', x: z.x, z: z.z, r: z.r, w: 0, l: 0, k: 1, ttl: 2.4 }); this.emit({ e: 'explosion', x: z.x, z: z.z, r: z.r, el: 'givre', big: false }); return; }
    if (z.then === 'fn') { z.fn(); return; }
    if (z.kind === 'couloir') { let c = 0; for (let i = 1; i < this.soldiers.length; i++) { const s = this.soldiers[i]; if (Math.abs(s.x - z.x) < z.w / 2 && Math.abs(s.z - z.z) < z.l / 2) c++; } this.emit({ e: 'explosion', x: z.x, z: q.z + 4, r: z.w * 0.7, el: 'feu', big: true }); this.emit({ e: 'explosion', x: z.x, z: q.z, r: z.w * 0.6, el: 'feu', big: false }); if (c) this.lose(Math.max(1, (c * q.count) / Math.max(1, this.soldiers.length - 1) * (z.dmgK || 0.6)), 'boss', z.x, q.z); return; }
    this.emit({ e: 'explosion', x: z.x, z: z.z, r: z.r, el: z.el || 'explosif', big: z.r > 1.6 }); let c = 0; for (let i = 1; i < this.soldiers.length; i++) { const s = this.soldiers[i]; if ((s.x - z.x) ** 2 + (s.z - z.z) ** 2 < z.r * z.r) c++; } if (c) { const per = q.count / Math.max(1, this.soldiers.length - 1); this.lose(z.dmg ? Math.min(z.dmg * this.biteK + q.count * 0.05, c * per) : Math.max(1, c * per * (z.dmgK || 0.6)), z.dmg ? 'tir' : 'boss', z.x, z.z); }
  }
  stepAllies(dt) {
    const q = this.squad, d = this.dirZ(); for (const a of this.allies) {
      a.t += dt; a.life -= dt; if (a.type === 'leurre') { if (a.life <= 0) { a.dead = true; this.explode(a.x, a.z, 3.2, this.dpsRef() * 2.4, 'explosif', true); } continue; } if (a.life <= 0) { a.dead = true; continue; }
      if (a.type === 'tourelle') { a.x += (clamp(q.x + q.halfW + 1, this.free ? -99 : -this.width / 2 + 0.5, this.free ? 99 : this.width / 2 - 0.5) - a.x) * Math.min(1, dt * 6); a.z += (q.z + 0.5 - a.z) * Math.min(1, dt * 8); a.cd -= dt; if (a.cd <= 0) { const t = this.nearestTarget(a.x, a.z, 22); if (t) { a.cd = 0.14; a.face = Math.atan2(t.x - a.x, t.z - a.z); const s = Math.sin(a.face), c = Math.cos(a.face); this.shots.push({ id: NEXT_ID++, kind: 'shot', w: 'gatling', W: FRAG, el: 'balle', x: a.x + s * 0.6, z: a.z + c * 0.6, px: a.x, pz: a.z, vx: s * 36, vz: c * 36, y: 0.9, r: 0.18, life: 0.7, max: 0.7, dmg: this.dpsRef() * 0.075, pierce: 0, hit: null, t: 0, orbit: 0 }); this.emit({ e: 'tir', w: 'gatling', el: 'balle', x: a.x, z: a.z, n: 2 }); } } continue; }
      const t = this.nearestTarget(a.x, a.z, 16); if (t) { const dx = t.x - a.x, dz = t.z - a.z, L = hyp(dx, dz) || 1; a.x += (dx / L) * 7 * dt; a.z += (dz / L) * 7 * dt; a.face = Math.atan2(dx, dz); if (L < t.r + 0.5) { this.hurt(t, a.dmg, 'arcane', null, { lob: true, noChain: true }); a.dead = true; this.emit({ e: 'explosion', x: a.x, z: a.z, r: 0.6, el: 'arcane', big: false }); } } else { a.z += (this.level.speed + 1.5) * d * dt * (q.blocked ? 0.3 : 1); }
    }
  }

  // ------------------------------------------------------------------ fin
  finish(win) {
    if (this.phase === 'gagne' || this.phase === 'perdu') return; if (win) this.endPass(); this.pass = null; const q = this.squad, L = this.level, st = this.stats; this.phase = win ? 'gagne' : 'perdu'; q.firing = false; this.beams.length = 0; if (win) { this.progress = 1; for (const e of this.enemies) if (!e.dead) this.emit({ e: 'mort', type: e.type, x: e.x, z: e.z, y: e.y, el: 'arcane', elite: e.elite, id: e.id, vx: 0, vz: 0 }); this.enemies.length = 0; this.groups.clear(); } else this.soldiers.length = 0; this.eshots.length = 0; this.zones.length = 0;
    const waveNum = L.waves ? L.waves.slice(0, Math.max(0, this.wave + (win ? 0 : 0))).filter((w) => !w.altar).length : 0;
    const bonus = win ? Math.round((L.winGold || 60) * this.S.gold * (this.mut.dore ? 2 : 1) * (1 + 0.25 * Math.min(1, q.count / Math.max(1, q.maxCount)))) : 0, dk = this.diff === 'cauchemar' ? 1.6 : this.diff === 'difficile' ? 1.25 : 1; st.gold = Math.round((st.gold + bonus) * dk);
    const R = this.result = { win, stars: [false, false, false], gold: st.gold, survivors: q.count, maxCount: q.maxCount, kills: st.kills, time: st.time, bestCombo: st.bestCombo, losses: st.losses, trapLosses: st.trapLosses, crates: st.crates, gates: st.gatesTaken, recruits: st.recruits, goblins: st.goblins, bossKills: st.bossKills, score: Math.round(st.kills * 10 + waveNum * 500 + q.maxCount * 5 + (win ? q.count * 10 : 0)), wave: waveNum, diff: this.diff, perks: this.perks.slice(), cause: '', tip: '' };
    if (win) (L.objectives || []).forEach((o, i) => { R.stars[i] = this.checkObj(o); }); else { const M = { melee: [st.meleeLosses, 'Submergé au corps à corps.', this.free ? 'Reculez en tirant pour ne pas vous laisser encercler, et prenez une arme de zone (feu, explosif).' : 'Restez en ligne large pour tirer plus vite, et prenez une arme de zone (feu, explosif).'], tir: [st.shotLosses, 'Abattu à distance.', 'Visez d’abord les archers, tours et drakes : une arme à longue portée ou à tête chercheuse les fait taire.'], piege: [st.trapLosses, 'Trop de pertes dans les pièges.', 'Passez en formation serrée avant les pièges : l’escouade occupe deux fois moins de largeur.'], boss: [st.bossLosses, 'Écrasé par le boss.', 'Les zones rouges se remplissent avant de frapper : bougez dès qu’elles apparaissent, formation serrée.'] }; const w = Object.values(M).sort((a, b) => b[0] - a[0])[0]; R.cause = w[1]; R.tip = w[2]; if (this.mode === 'poursuite') { R.tip = 'Tout ce qui vous ralentit rapproche la horde : évitez pièges et mêlées, visez les portes × et les barils rouges.'; } }
    this.endT = 0; this.emit({ e: win ? 'gagne' : 'perdu' });
  }
  checkObj(o) { const q = this.squad, s = this.stats; switch (o.id) { case 'gagner': return true; case 'survivants': return q.count >= o.v; case 'pertes': return s.losses <= o.v; case 'combo': return s.bestCombo >= o.v; case 'barils': return s.crates >= o.v; case 'pieges': return s.trapLosses <= o.v; case 'temps': return s.time <= o.v; case 'armee': return q.maxCount >= o.v; case 'ultime': return s.ults <= o.v; case 'recrues': return s.recruits >= o.v; case 'kills': return s.kills >= o.v; default: return false; } }
  outro(dt) { this.endT = (this.endT || 0) + dt; if (this.phase === 'gagne' && !this.free && !this.squad.turned && this.mode !== 'defense') { this.squad.z += this.level.speed * 0.5 * dt; this.camZ = this.squad.z; } this.moveSoldiers(dt);
    for (const e of this.enemies) { e.t += dt; if (e.hit > 0) e.hit -= dt * 6; if (!e.boss) { if (this.free) { const f = Math.exp(-3 * dt); e.vx = (e.vx || 0) * f; e.vz = (e.vz || 0) * f; } e.x += (e.vx || 0) * dt; e.z += (e.vz || 0) * dt; if (!this.free) { const W = this.width / 2 - e.r * 0.8; e.x = clamp(e.x, -W, W); } } }
    for (const s of this.shots) { s.life -= dt; s.x += s.vx * dt; s.z += s.vz * dt; if (s.life <= 0) s.dead = true; } this.sweep();
  }
}
const SLOT = { x: 0, z: 0 }, PLACES = new Uint8Array(256), PASSANTS = [];
const FRAG = { id: 'frag', el: 'balle', kind: 'shot', d: {}, f: {}, aoe: 0, pierce: 0, crit: 0.05, burn: 0, slow: 0, freeze: 0, knock: 0, stun: 0, speed: 20 };
function sgn(ox, i) { return ox === 0 ? (i % 2 ? 1 : -1) : Math.sign(ox); }
export { ENEMIES, BOSSES };
