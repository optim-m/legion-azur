// Le terrain : embranchements, portes, barils, recrues grises, portes de forteresse, pièges, zones. Mêlé à Sim (voir sim.js).
import { mult } from '../data/elements.js';
import { WEAPONS } from '../data/weapons.js';
import { clamp, hyp } from './util.js';
import { PV, PV_BARIL, PV_PORTE, nid } from './commun.js';
import { ARMEE_MAX, espace, nouvelleForme, former } from './foule.js';
import { gainRival, POIDS_RIVAL } from './calcul.js';
import { bossInit } from './bosses.js';
import { rond } from '../core/rond.js';

export const VOIE = 3.72; // centre d'une voie
const LISTE = [];

export class Terrain {
  // Les bonus de l'équipement sont appliqués à l'apparition : le nombre affiché sur une porte, un baril ou un groupe gris est celui que l'armée recevra.
  bonifier(ops) { const S = this.S; return ops.map((o) => (o.k === '+' && S.gatePlus !== 1 ? { ...o, v: rond(o.v * S.gatePlus) } : o.k === 'g' && S.recruit !== 1 ? { ...o, v: rond(o.v * S.recruit) } : o.k === 'b' && o.s && S.recruit !== 1 ? { ...o, s: rond(o.s * S.recruit) } : o)); }
  valeur(g) { return g.op === '+' && this.S.twin ? g.val * 2 : g.val; } // nombre à écrire sur une porte
  place(o) { // entité du niveau -> objet de la partie
    switch (o.k) {
      case 'horde': this.armee(o); break;
      case 'finale': { const n = this.rival ? this.rival.n : this.finale; this.finale = n; this.finaleG = this.armee({ ...o, comp: null, n, finale: true, aggro: 32, marche: 14, suit: 2.5, hw: 5.2 }); this.finaleOn = true; break; }
      case 'fork': { this.walls.push({ id: nid(), x: 0, z: o.z, len: o.len, w: 0.9, h: 1.1 }); this.forks.push({ id: o.id, E: o.E, n: 0, z: o.z, z1: o.z + o.len, G: this.bonifier(o.G), D: this.bonifier(o.D), pris: null, est: null, bon: false, fini: false, leger: !!o.leger }); break; }
      case 'gate': this.gates.push({ id: nid(), ord: ++this.ordre, x: o.x, z: o.z, px: o.x, pz: o.z, w: o.w || 6.1, op: o.op, val: o.op === '+' && !o.cost && this.S.gatePlus !== 1 ? rond(o.val * this.S.gatePlus) : o.val, buff: o.buff || null, hidden: !!o.hidden, dead: false, grow: 0, hit: 0, pair: o.pair || 0, cost: o.cost || 0, step: o.step || 1, cap: o.cap ?? 9999, acc: 0, vz: o.vz || 0, t: 0, ouvert: false, vus: 0, fait: 0 }); break;
      case 'crate': { const n = Math.max(1, Math.round(o.n * this.biteK)), hp = n * PV_BARIL * this.level.hpBase * this.hpK, content = o.content && o.content.n && ['soldats', 'soin'].includes(o.content.t) ? { ...o.content, n: rond(o.content.n * this.S.recruit) } : o.content; this.crates.push({ pv: PV_BARIL * this.level.hpBase * this.hpK, id: nid(), x: o.x, z: o.z, px: o.x, pz: o.z, r: o.r || 1.25, hw: o.hw || 2.45, hp, maxHp: hp, n, n0: n, content, rot: 0, hit: 0, dead: false, vz: o.vz || 0, choc: false }); break; }
      case 'neutral': { if (this.S.recruit !== 1) o = { ...o, n: rond(o.n * this.S.recruit) }; const g = { id: nid(), color: 'gris', plus: true, label: true, x: o.x, z: o.z, px: o.x, pz: o.z, n: o.n, n0: o.n, M: [], F: nouvelleForme(), l: 1, len: 1, ech: 1, sale: false, etat: 'attend' }, L = [], s = espace(o.n) * 1.05; former(g.F, o.n, o.hw || 2.5, s); g.l = g.F.hw; g.len = g.F.len; this.groups.set(g.id, g); let i = 0; for (let r = 0; r < g.F.m && i < o.n; r++) { const c = r === g.F.m - 1 ? o.n - i : g.F.c[r], pas = Math.min(s * 1.2, (2 * g.F.w[r]) / Math.max(1, c)); for (let j = 0; j < c && i < o.n; j++, i++) L.push([(j - (c - 1) / 2) * pas + this.rng.range(-0.08, 0.08), (r + 0.5) * g.F.dz + this.rng.range(-0.08, 0.08)]); } for (const [x, z] of L) { const m = { id: nid(), group: g.id, x: o.x + x, z: o.z + z, px: o.x + x, pz: o.z + z, t: this.rng() * 5, dead: false }; g.M.push(m); this.neutrals.push(m); } break; }
      case 'trap': this.traps.push({ id: nid(), ord: ++this.ordre, type: o.type, x: o.x, z: o.z, px: o.x, pz: o.z, x0: o.x, w: o.w, l: o.l || 1.2, on: true, k: 1, ang: 0, part: o.part || 0, per: o.per || 3, ph: o.ph || 0, amp: o.amp || 0, vz: o.vz || 0, dir: o.dir || 1, nappe: ['sable', 'glace', 'vent', 'poison'].includes(o.type), acc: 0.5, tic: 0, vus: 0 }); break;
      case 'bar': { const n = Math.max(1, Math.round(o.n * this.biteK)), hp = n * PV_PORTE * this.level.hpBase * this.hpK; this.barricades.push({ pv: PV_PORTE * this.level.hpBase * this.hpK, id: nid(), z: o.z, x: 0, n, n0: n, hp, maxHp: hp, hit: 0, dead: false, final: !!o.final, choc: false }); break; }
      case 'solo': this.spawn(o.type, o.x, o.z); break;
      case 'altar': this.altars.push({ id: nid(), z: o.z, dead: false }); break;
      case 'boss': bossInit(this, o); break;
      case 'tip': { const dire = () => (this.squad.z >= o.z - 1 ? this.emit({ e: 'conseil', txt: o.txt }) : this.after(0.2, dire)); dire(); break; }
    }
  }

  // ------------------------------------------------------------------ embranchements
  stepForks() {
    const q = this.squad; for (const f of this.forks) {
      if (f.fini) continue; if (!f.pris) {
        if (q.z < f.z) { if (f.z - q.z < 40) f.est = { G: this.prevoir(f.G), D: this.prevoir(f.D) }; continue; }
        f.est = { G: this.prevoir(f.G), D: this.prevoir(f.D) }; f.n = q.count; f.pris = q.cote > 0 ? 'D' : 'G'; f.autre = f.pris === 'D' ? 'G' : 'D'; let a = f.est[f.pris], b = f.est[f.autre];
        if (this.rival) { const R = this.rival.n, ra = gainRival(R, f[f.autre]), rb = gainRival(R, f[f.pris]); a -= ra * POIDS_RIVAL; b -= rb * POIDS_RIVAL; this.rival.n = ra; if (ra !== R && this.finaleG) this.finale = this.renforcer(this.finaleG, ra - this.finaleG.n); if (ra !== R) this.emit({ e: 'rival', n: ra, d: ra - R, x: f.autre === 'D' ? VOIE : -VOIE, z: f.z + 8, cote: f.autre }); }
        f.bon = a >= b * (b > 0 ? 0.985 : 1) - 1; f.egal = Math.abs(a - b) <= Math.max(2, Math.abs(a) * 0.05); this.stats.choix++; if (f.bon) this.stats.bons++; for (const g of this.groups.values()) if (g.z >= f.z - 1 && g.z <= f.z1 && (g.x > 0) !== (f.pris === 'D')) g.refuse = true; if (this.chaser) { const C = this.chaser; C.recul = 0; if (!f.egal) C.room = Math.min(C.gap, C.room + (f.bon ? 2 : -4)); } /* en poursuite, une erreur rapproche la horde */ this.emit({ e: 'choix', cote: f.pris, bon: f.bon, egal: f.egal, est: f.est[f.pris], autre: f.est[f.autre], x: q.x, z: q.z });
      } else if (q.z - Math.min(q.len, 6) >= f.z1) { f.fini = true; this.emit({ e: 'bilan', cote: f.pris, bon: f.bon, egal: f.egal, nous: q.count, est: f.est[f.pris], autre: f.est[f.autre], x: q.x, z: q.z, n: this.stats.bons, total: this.stats.choix }); }
    }
  }

  // ------------------------------------------------------------------ portes, barils, recrues, pièges, autels
  stepObjects(dt, rdt) {
    const q = this.squad; this.barilEnChoc = false;
    for (const g of this.gates) {
      g.t += dt; if (g.hit > 0) g.hit = Math.max(0, g.hit - rdt * 6); if (g.vz) g.z += g.vz * dt; if (g.ouvert) continue; const rel = q.z - g.z; if (g.hidden) { const f = this.forks.find((k) => g.z > k.z && g.z < k.z1); if (f ? q.z > f.z - 15 : rel > -24) { g.hidden = false; g.hit = 1; } } // toutes les portes masquées d'un embranchement se dévoilent ensemble, à temps pour choisir
      if (rel >= 0 && !g.rate) { if (Math.abs(q.x - g.x) <= g.w / 2) this.ouvrir(g); else g.rate = true; /* la tête est passée à côté : cette porte est perdue */ } else if (rel > q.len + 10) g.dead = true;
    }
    for (const c of this.crates) {
      if (c.dead) continue; if (c.hit > 0) c.hit = Math.max(0, c.hit - rdt * 7); if (c.vz && !c.choc) { c.z += c.vz * dt; c.rot += (c.vz * dt) / c.r; } c.n = Math.max(1, Math.ceil(c.hp / c.pv - 1e-6)); const dz = c.z - q.z; if (dz < -q.len - 12) { c.dead = true; continue; }
      if (!c.choc && dz < c.r + 0.35 && dz > -q.len && Math.abs(this.lateral(c.z) - c.x) < q.halfW + c.hw - 0.25) { c.choc = true; c.taux = c.n / clamp(0.25 + Math.sqrt(c.n) * 0.035, 0.3, 1.2); this.emit({ e: 'heurt', x: c.x, z: c.z, n: c.n, id: c.id }); }
      if (c.choc) { if (dz > -0.5) this.barilEnChoc = true; const m = Math.min(c.taux * dt, c.hp / c.pv); c.hp -= m * c.pv; c.hit = 1; if (this.lose(m, 'baril', undefined, undefined) && this.phase !== 'run') return; if (c.hp <= 1e-6) this.breakCrate(c); }
    }
    for (const b of this.barricades) {
      if (b.dead) continue; if (b.hit > 0) b.hit = Math.max(0, b.hit - rdt * 6); const pv = b.pv; if (b.final && !this.entree && b.z - q.z < 28) this.entree = q.count; b.n = Math.max(1, Math.ceil(b.hp / pv - 1e-6)); if (!b.choc && q.z > b.z - 1.1) { b.choc = true; b.taux = b.n / clamp(0.5 + Math.sqrt(b.n) * 0.045, 0.6, 2.2); this.emit({ e: 'heurt', x: q.x, z: b.z, n: b.n, id: b.id, porte: true }); }
      if (b.choc) { this.barilEnChoc = true; const m = Math.min(b.taux * dt, b.hp / pv); b.hp -= m * pv; b.hit = 1; if (this.lose(m, 'melee', undefined, undefined) && this.phase !== 'run') return; if (b.hp <= 1e-6) this.briserPorte(b); }
    }
    for (const g of this.groups.values()) if (g.color === 'gris') this.liberer(g, dt);
    for (const a of this.altars) if (!a.dead && q.z >= a.z) { a.dead = true; this.openAltar(); return; }
    for (const w of this.walls) if (w.z + w.len < q.z - q.len - 18) w.dead = true;
    for (const t of this.traps) { this.animer(t, dt); if (this.phase !== 'run') return; }
  }
  liberer(g, dt) { // les gris rejoignent les rangs à mesure que l'armée les atteint
    const q = this.squad; if (g.z + g.len < q.z - q.len - 10) { for (const m of g.M) m.dead = true; this.groups.delete(g.id); return; } if (q.z < g.z - 0.6) return; if (!g.pris) { if (this.bloque(g) || Math.abs(this.lateral(g.z) - g.x) > q.halfW + g.l) return; g.pris = true; }
    let n = 0, x = 0, z = 0; for (const m of g.M) { if (m.dead || m.z > q.z + 0.5) continue; m.dead = true; n++; x = m.x; z = m.z; if (this.soldiers.length >= ARMEE_MAX) { this.surplusOr(1); continue; } const s = this.recrue(m.x, m.z, this.soldiers[0]); s.lum = 1; s.ton = 1; s.t = 0.2; this.stats.recruits++; }
    if (n) { g.n -= n; g.M = g.M.filter((m) => !m.dead); if (q.count > q.maxCount) q.maxCount = q.count; this.emit({ e: 'gain', x, z, n, cause: 'prisonnier' }); if (!g.M.length) this.groups.delete(g.id); } void dt;
  }
  briserPorte(b) { b.dead = true; this.emit({ e: 'barricade', z: b.z, x: this.squad.x, final: b.final, n: b.n0 }); this.addGold(15 * (this.level.lootK || 1), 0, b.z); }
  hurtBar(b, dmg, el, w) { if (b.dead || b.z - this.squad.z > 34) return; b.hp -= dmg * ((w && w.d.obj) || 1) * mult(el, 'structure') * (this.S.famDmg.structure || 1); b.hit = 1; if (b.hp <= 0) this.briserPorte(b); }
  hurtCrate(c, dmg, el, w) { if (c.dead) return; c.hp -= dmg * ((w && w.d.obj) || 1) * this.S.crate; c.hit = 1; if (c.hp <= 0) this.breakCrate(c); }
  breakCrate(c) {
    if (c.dead) return; c.dead = true; this.stats.crates++; this.emit({ e: 'barilcasse', x: c.x, z: c.z, content: c.content, n: c.n0 }); const o = c.content || { t: 'or', n: 5 };
    if (o.t === 'bombe') { this.after(0.05, () => this.explode(c.x, c.z + 1, 4.2 * this.S.aoe, PV * this.level.hpBase * this.hpK * (o.dmg || 4), 'explosif', true)); if (this.chaser) { const k = Math.round(this.chaser.n * 0.08); this.chaser.n -= k; this.chaser.room = Math.min(this.chaser.gap, this.chaser.room + 3.5); this.emit({ e: 'texte', x: 0, z: this.chaser.z + 2, txt: '−' + k, color: '#ff8a3c' }); } }
    else if (o.t === 'arme') this.giveWeapon(o.id); else if (o.t === 'soldats' || o.t === 'soin') { const n = o.n; this.stats.recruits += n; this.gain(n, 'baril', c.x, c.z); } else if (o.t === 'or') this.addGold(o.n * this.S.gold * (this.level.lootK || 1), c.x, c.z);
    else if (o.t === 'pouvoir') { this.power.cd = 0; this.ult.charge = Math.min(100, this.ult.charge + 40); this.emit({ e: 'texte', x: c.x, z: c.z, txt: 'Énergie', color: '#7fe3ff' }); } else if (o.t === 'relique') this.pendingPerk = (this.pendingPerk || 0) + 1;
  }
  giveWeapon(id) { const q = this.squad, W = q.weapons, own = this.weaponLv[id]?.lvl || 1, evo = this.weaponLv[id]?.evo || null; let s = W.findIndex((w) => w && w.id === id); const ref = Math.max(...W.filter(Boolean).map((w) => w.lvl)); if (s >= 0) W[s].lvl += 2; else { s = W.indexOf(null); if (s < 0) s = 1; /* l'arme principale n'est jamais perdue */ W[s] = { id, lvl: Math.max(own, ref) + 1, evo }; } q.cur = s; this.wcache[0] = this.wcache[1] = null; this.spool = 0; this.emit({ e: 'arme', id, nom: WEAPONS[id].nom, slot: s, lvl: W[s].lvl }); }

  // ------------------------------------------------------------------ portes : chaque soldat qui franchit la ligne compte
  ouvrir(g) {
    const q = this.squad, S = this.S, before = q.count, autres = []; g.ouvert = true; g.t0 = this.time; if (g.pair) for (const o of this.gates) if (o.pair === g.pair && o !== g && !o.dead) { autres.push(o); o.dead = true; } this.stats.gatesTaken++;
    let n0 = 0; for (const s of this.soldiers) if (s.cr < g.ord) n0++; g.n0 = Math.max(1, n0); let total = 0, good = true; const rep = S.twin ? 2 : 1; g.acc = 0;
    if (g.op === '+') total = g.V = g.val * rep; else if (g.op === 'x') { total = Math.round(n0 * (g.val - 1)); g.acc = 0.5; } else if (g.op === '-') { good = false; total = g.V = -Math.min(Math.round(g.val), before - 1); } else if (g.op === '/') { good = false; total = -(n0 - Math.ceil(n0 / g.val)); }
    else for (let r = 0; r < rep; r++) { if (g.buff === 'cadence') this.buffs.rof = (this.buffs.rof || 1) * 1.25; else if (g.buff === 'degats') this.buffs.dmg = (this.buffs.dmg || 1) * 1.25; else if (g.buff === 'portee') this.buffs.range = (this.buffs.range || 1) * 1.2; else if (g.buff === 'bouclier') this.proteger(0.15); else if (g.buff === 'arme') { for (const w of q.weapons) if (w) w.lvl += 2; } else if (g.buff === 'ultime') this.ult.charge = 100; }
    g.ton = g.op === 'buff' ? 2 : good ? 1 : 3; g.total = total; this.emit({ e: 'porte', id: g.id, op: g.op, val: g.val, buff: g.buff, x: g.x, z: g.z, good, before, n: Math.abs(total), g, autres });
  }
  stepLignes(dt) {
    const A = this.soldiers, L = LISTE; for (const g of this.gates) {
      if (!g.ouvert || g.dead) continue; L.length = 0; let reste = 0; for (const s of A) if (s.cr < g.ord) { if (s.z >= g.z) { s.cr = g.ord; s.lum = 1; s.ton = g.ton; L.push(s); } else reste++; }
      g.vus += L.length; const fini = reste === 0 || this.time - g.t0 > 6; if (fini && reste) { for (const s of A) if (s.cr < g.ord) { s.cr = g.ord; L.push(s); } g.vus += reste; } /* colonne arrêtée par un choc : le reste compte aussi */ if (L.length || fini) this.franchir(g, L, fini); if (this.phase !== 'run') return; if (fini) { g.dead = true; this.emit({ e: 'portefin', id: g.id, n: Math.abs(g.fait), good: g.ton !== 3, ton: g.ton, x: g.x, z: g.z }); }
    }
    for (const t of this.traps) { if (t.part > 0 && !t.dead) this.faucher(t); if (this.phase !== 'run') return; } void dt;
  }
  franchir(g, L, fini) {
    let plus = 0, morts = 0; const k = fini ? 1 : Math.min(1, g.vus / g.n0);
    if (g.op === '+') { plus = Math.max(0, Math.min(g.V, Math.ceil(g.V * k)) - g.fait); } else if (g.op === 'x') { g.acc += L.length * (g.val - 1); plus = Math.floor(g.acc); g.acc -= plus; }
    else if (g.op === '-') { for (const s of L) if (g.fait - morts > g.V && this.soldiers.length - morts > 1) { s.mort = true; morts++; } } else if (g.op === '/') for (const s of L) { g.acc += 1 - 1 / g.val; if (g.acc >= 1 - 1e-6 && this.soldiers.length - morts > 1) { g.acc -= 1; s.mort = true; morts++; } }
    if (plus) { // les recrues sortent de la porte à côté du soldat qui vient de la franchir
      const place = ARMEE_MAX - this.soldiers.length, n = Math.min(plus, place), m0 = L[0] || this.soldiers[0]; for (let i = 0; i < n; i++) { const m = L.length ? L[i % L.length] : m0, s = this.recrue(m.x + this.rng.range(-0.3, 0.3), m.z - this.rng() * 0.25, m); s.cr = Math.max(s.cr, g.ord); s.lum = 1; s.ton = g.ton; } if (plus > n) this.surplusOr(plus - n); const q = this.squad; if (q.count > q.maxCount) q.maxCount = q.count; g.fait += plus;
    }
    if (morts) { g.fait -= morts; this.retirer(morts, 'porte', L[0]?.x, g.z); }
    if (L.length || plus) this.emit({ e: 'passe', id: g.id, n: L.length, d: plus - morts, k, ton: g.ton, x: L[0] ? L[0].x : g.x, z: g.z, total: this.squad.count });
  }
  solderLignes() { for (const g of this.gates) if (g.ouvert && !g.dead) { const L = this.soldiers.filter((s) => s.cr < g.ord); for (const s of L) s.cr = g.ord; g.vus += L.length; this.franchir(g, L, true); g.dead = true; } } // fin de partie ou volte-face pendant un passage : chacun reçoit son dû

  // ------------------------------------------------------------------ pièges : une part affichée de ceux qui passent dedans
  animer(t, dt) {
    const T = this.time + t.ph, q = this.squad; if (t.z < q.z - q.len - 12) { t.dead = true; return; } if (t.vz && t.z - q.z < 26) { t.z += t.vz * dt; t.ang += (t.vz * dt) / 0.6; } else if (t.type === 'scie') t.ang += dt * 14; else if (t.type === 'pics' || t.type === 'marteau' || t.type === 'lave' || t.type === 'laser') t.k = 0.75 + 0.25 * Math.sin(T * 6);
    if (t.amp) t.x = t.x0 + Math.sin((T / t.per) * 6.283) * t.amp;
    if (t.type === 'poison' && this.poisoned && Math.abs(q.z - t.z) < t.l / 2 + q.len) { t.tic += dt; if (t.tic > 0.35) { t.tic = 0; this.lose(Math.max(0.4, q.count * 0.012) * this.S.trap, 'piege', q.x + this.rng.range(-1, 1) * q.halfW, q.z - this.rng() * q.len); } }
  }
  faucher(t) {
    const q = this.squad; if (q.z < t.z - 0.2 || q.z - q.len > t.z + 1.5) return; const roule = t.vz !== 0, hw = t.w / 2, part = Math.min(0.95, t.part * this.S.trap * this.S.loss * this.biteK), prot = q.dash > 0; let n = 0, x = 0, vus = 0;
    for (const s of this.soldiers) { if (roule ? s.rl >= t.ord || s.z < t.z : s.cr >= t.ord || s.z < t.z) continue; if (roule) s.rl = t.ord; else s.cr = t.ord; if (Math.abs(s.x - t.x) > hw) continue; vus++; if (prot) continue; t.acc += part; if (t.acc >= 1) { t.acc -= 1; if (this.soldiers.length - n > 1) { s.mort = true; n++; x = s.x; } } }
    if (vus) t.vus += vus; if (!n) return; const garde = n - Math.round(this.amortir(n, 'piege', true)); if (garde > 0) { let g = garde; for (const s of this.soldiers) if (s.mort && g-- > 0) s.mort = false; n -= garde; } if (n > 0) this.retirer(n, 'piege', x, t.z);
  }
  boomMine(t) { t.dead = true; t.on = false; this.explode(t.x, t.z, 2.4, PV * this.level.hpBase * this.hpK * 2, 'explosif', true); }

  // ------------------------------------------------------------------ zones au sol
  stepZones(dt) {
    const q = this.squad; for (const z of this.zones) {
      if (z.dead) continue;
      if (z.kind === 'feu' || z.kind === 'acide') { z.ttl -= dt; z.tick -= dt; if (z.ttl <= 0) { z.dead = true; continue; } if (z.tick <= 0) { z.tick = 0.25; let k = 0; this.near(z.x, z.z, z.r, (e) => { if (k++ > 14) return; if (z.kind === 'acide') { e.shredT = 2.5; e.shred = Math.max(e.shred || 0, z.shred || 0.35); } this.hurt(e, z.dps * 0.25, z.kind === 'feu' ? 'feu' : 'acide', null, { lob: true, noChain: true }); }); } z.k = Math.min(1, z.ttl); continue; }
      if (z.kind === 'gelzone') { z.ttl -= dt; if (z.ttl <= 0) { z.dead = true; continue; } if (this.dansArmee(z.x, z.z, z.r * 0.8)) q.slowT = Math.max(q.slowT, 0.25); continue; }
      if (z.vz) { // vague de feu : une ligne avec une brèche
        z.z += z.vz * dt; if (z.kind === 'ligne') { let c = 0; for (const s of this.soldiers) if (s.vg !== z.id && s.z >= z.z && s.z < z.z + 2.5 && Math.abs(s.x - z.x) < z.w / 2) { s.vg = z.id; z.acc = (z.acc || 0) + (z.dmgK || 0.35); if (z.acc >= 1) { z.acc -= 1; c++; } } if (c) { this.lose(c, 'boss', clamp(q.x, z.x - z.w / 2, z.x + z.w / 2), z.z); if (this.phase !== 'run') return; } if (z.z < q.z - q.len - 6) z.dead = true; } continue;
      }
      z.t -= dt; z.k = clamp(1 - z.t / z.dur, 0, 1); if (z.track && z.t > 0.45) { z.x += clamp(q.x - z.x, -z.track * dt, z.track * dt); z.z = q.z - Math.min(1.5, q.len / 2); }
      if (z.t <= 0) { z.dead = true; this.fireZone(z); if (this.phase !== 'run') return; }
    }
  }
  fireZone(z) { // une zone annoncée frappe : seule la part de l'armée qui s'y trouve paie
    const q = this.squad; if (z.then === 'rien') return; if (z.then === 'gel') { this.zones.push({ id: nid(), kind: 'gelzone', x: z.x, z: z.z, r: z.r, w: 0, l: 0, k: 1, ttl: 2.2 }); this.emit({ e: 'explosion', x: z.x, z: z.z, r: z.r, el: 'givre', big: false }); return; }
    if (z.then === 'fn') { z.fn(); return; } const couloir = z.kind === 'couloir'; let c = 0; for (const s of this.soldiers) if (couloir ? Math.abs(s.x - z.x) < z.w / 2 && Math.abs(s.z - z.z) < z.l / 2 : (s.x - z.x) ** 2 + (s.z - z.z) ** 2 < z.r * z.r) c++;
    if (couloir) for (let i = -1; i < 3; i++) this.emit({ e: 'explosion', x: z.x, z: q.z - i * Math.max(3, q.len / 3), r: z.w * 0.55, el: 'feu', big: i === 0 }); else this.emit({ e: 'explosion', x: z.x, z: z.z, r: z.r, el: z.el || 'explosif', big: z.r > 1.6 });
    if (c) this.lose(z.dmg ? Math.min(z.dmg, c) : Math.max(1, c * (z.dmgK || 0.35)), z.dmg ? 'tir' : 'boss', couloir ? clamp(q.x, z.x - z.w / 2, z.x + z.w / 2) : z.x, couloir ? q.z - q.len / 2 : z.z);
  }
}
export { hyp };
