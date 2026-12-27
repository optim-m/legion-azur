// Armes : tir continu, visée assistée, projectiles, dégâts. Mêlé à Sim (voir sim.js).
import { WEAPONS, weaponPower } from '../data/weapons.js';
import { mult } from '../data/elements.js';
import { clamp, hyp, firepower } from './util.js';
import { CELL, GX, GZ, PV, nid } from './commun.js';

export const FRAG = { id: 'frag', el: 'balle', kind: 'shot', d: {}, f: {}, aoe: 0, pierce: 0, crit: 0.05, burn: 0, slow: 0, freeze: 0, knock: 0, stun: 0, speed: 20 };
const SHOTS = 420, ZONE = [];

export class Armes {
  dpsRef() { const q = this.squad; let p = 1; for (const w of q.weapons) if (w) p = Math.max(p, weaponPower(w.lvl)); return firepower(Math.max(8, q.count)) * p * this.S.dmg * this.S.rof; }

  // Dégâts d'une frappe spéciale (ultime, pouvoir) : une part de l'effectif, à équipement normal. frappe(0.1) emporte environ un ennemi pour dix soldats, quelle que soit la taille de l'armée.
  frappe(part) { return part * this.dpsRef() * PV; }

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
    let rof = w.rof * big * (this.buffs.rof || 1); if (q.slowT > 0) rof *= 0.6; if (w.d.spool) { this.spool = Math.min(1, this.spool + dt / 2.2); rof *= 0.75 + (w.d.spool - 0.75) * this.spool; }
    this.cool[slot] -= dt; let guard = 3; const range = w.range * (this.buffs.range || 1);
    if (!this.hasTarget(range)) { if (this.cool[slot] < 0) this.cool[slot] = 0; if (w.d.spool) this.spool = Math.max(0, this.spool - dt * 2); if (slot === q.cur) q.firing = false; return; }
    if (slot === q.cur) q.firing = true;
    while (this.cool[slot] <= 0 && guard-- > 0) {
      this.cool[slot] += 1 / rof; const E = Math.max(1, Math.min(w.streams, this.soldiers.length));
      const volley = (w.dps * firepower(q.count) * this.dmgMods() * scale) / w.d.rof, dmg = (volley / E) * w.per; this.stats.shotsFired++;
      this.emit({ e: 'tir', w: w.id, el: w.el, x: q.x, z: q.z, n: E });
      const L = Math.min(this.soldiers.length, Math.max(24, E * 3)); // les premiers rangs tirent
      for (let i = 0; i < E; i++) { const s = this.soldiers[(i * Math.max(1, Math.floor(L / E)) + Math.floor(this.rng() * Math.max(1, L / E))) % L]; this.shoot(w, s, dmg, range); }
    }
  }
  shoot(w, s, dmg, range) {
    const auto = this.squad.turned, k = w.kind, rng = this.rng; let hx = 0, hz = 1;
    if (auto) { const t = this.pickTarget(s.x, s.z, range); if (t) { const dx = t.x - s.x, dz = t.z - s.z, L = hyp(dx, dz) || 1; hx = dx / L; hz = dz / L; } else { hx = Math.sin(this.squad.heading); hz = Math.cos(this.squad.heading); } }
    const x = s.x + hx * 0.4, z = s.z + hz * 0.4;
    if (k === 'chain') return this.chainFrom(w, s.x, s.z, dmg, range);
    if (k === 'rail') return this.rail(w, x, z, hx, hz, dmg, range, auto);
    if (k === 'beam') return this.beam(w, x, z, hx, hz, dmg, range, auto);
    if (k === 'lob') return this.lob(w, x, z, dmg, range, hx, hz);
    if (!auto && k !== 'homing' && k !== 'orb') { const ax = this.assist(x, range); if (ax !== null) { const tz = this.assistZ - z; if (tz > 0.5) { hx = clamp((ax - x) / tz, -0.28, 0.28); const L = hyp(hx, 1); hx /= L; hz = 1 / L; } } }
    const sp = k === 'bounce' && auto ? 0.12 : w.d.spread || 0, pas = (2 * Math.max(sp, 0.05)) / Math.max(2, w.n - 1) * (rng() < 0.5 ? 1 : -1); // un projectile part toujours droit sur la cible
    for (let i = 0; i < w.n; i++) {
      if (this.shots.length > SHOTS) return; let a = w.n > 1 ? (i - ((w.n - 1) >> 1)) * pas + (rng() - 0.5) * sp * 0.4 : (rng() - 0.5) * 2 * sp;
      const ca = Math.cos(a), sa = Math.sin(a), vx = (hx * ca + hz * sa) * w.speed, vz = (hz * ca - hx * sa) * w.speed;
      this.shots.push({ id: nid(), kind: k, w: w.id, W: w, el: w.f.hot && this.spool > 0.95 ? 'feu' : w.el, x, z, px: x, pz: z, vx, vz, y: 0.62, r: (k === 'cone' ? 0.32 : k === 'boomerang' ? 0.5 * w.size : k === 'orb' ? 0.7 : 0.16), life: k === 'orb' ? w.d.life + (w.f.lifeAdd || 0) : range / w.speed, max: range / w.speed, dmg, pierce: w.f.pierceAdd >= 99 ? 60 : Math.min(w.pierce, 7), hit: null, back: false, bounces: (w.d.bounces || 0) + (w.f.bouncesAdd || 0), t: 0, orbit: 0, tick: 0, tgt: null });
    }
  }
  assist(x, range) { // légère aide à la visée : colonne la plus proche contenant une cible
    const c = Math.floor((x + this.width / 2) / this.width * 24), z0 = this.squad.z; let best = 1e9, bx = null;
    for (let k = -3; k <= 3; k++) { const i = c + k; if (i < 0 || i >= 24) continue; const zz = this.colZ[i]; if (zz > z0 + range) continue; const cost = zz + Math.abs(k) * 2.2; if (cost < best) { best = cost; const r = this.colRef[i]; bx = r.wide ? x : r.x; this.assistZ = zz; if (k === 0) best -= 1; } }
    return bx;
  }
  buildColumns() {
    const C = this.colZ, R = this.colRef; for (let i = 0; i < 24; i++) { C[i] = 1e9; R[i] = null; } if (this.squad.turned) return;
    const W = this.width, z0 = this.squad.z - 0.3; const put = (o, x, r, z, wide) => { if (z < z0 || this.separe(o)) return; const a = clamp(Math.floor((x - r + W / 2) / W * 24), 0, 23), b = clamp(Math.floor((x + r + W / 2) / W * 24), 0, 23); for (let i = a; i <= b; i++) if (z < C[i]) { C[i] = z; R[i] = o; o.wide = wide; } };
    for (const e of this.enemies) if (!e.ghost && !e.passe && e.state !== 'plonge') put(e, e.x, e.r, e.z, e.r > 0.9); for (const c of this.crates) put(c, c.x, c.hw, c.z - c.r, true); for (const g of this.gates) if (g.cost && !g.dead) put(g, g.x, g.w / 2, g.z, true); for (const b of this.barricades) if (!b.dead) put(b, 0, W, b.z, true);
  }
  hasTarget(range) { // une cible devant l'armée, dans son couloir
    const q = this.squad;
    if (q.turned) { for (const e of this.enemies) if ((e.x - q.x) ** 2 + (e.z - q.z) ** 2 < (range + 1) ** 2) return true; return false; }
    const W = this.width, a = clamp(Math.floor((q.x - q.halfW - 1.6 + W / 2) / W * 24), 0, 23), b = clamp(Math.floor((q.x + q.halfW + 1.6 + W / 2) / W * 24), 0, 23);
    for (let i = a; i <= b; i++) if (this.colZ[i] < q.z + range) return true; return false;
  }
  separe(o) { // de l'autre côté du muret : hors d'atteinte
    const q = this.squad; for (const w of this.walls) if (o.z > w.z - 0.5 && o.z < w.z + w.len + 0.5 && q.z > w.z - 2.5 && (o.x > w.x) !== (q.x > w.x)) return true; return false;
  }
  atteint(e) { return !e.dead && !e.passe && e.state !== 'plonge' && !this.separe(e); }
  pickTarget(x, z, range) { // face à la horde : une des cibles les plus proches
    const T = this.targets; if (!T.length) return null; const n = Math.min(T.length, 6); let b = null, bd = 1e9; for (let k = 0; k < 3; k++) { const t = T[Math.floor(this.rng() * n)]; if (t.dead) continue; const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < bd) { bd = d; b = t; } } return b && bd < (range + 2) ** 2 ? b : null;
  }
  refreshTargets() { const q = this.squad, L = this.targets; L.length = 0; for (const e of this.enemies) if (!e.ghost && e.state !== 'plonge') { e.dq = (e.x - q.x) ** 2 + (e.z - q.z) ** 2 - (e.elite ? 6 : 0); L.push(e); } for (const c of this.crates) { c.dq = (c.x - q.x) ** 2 + (c.z - q.z) ** 2 + 14; L.push(c); } L.sort((a, b) => a.dq - b.dq); if (L.length > 14) L.length = 14; }
  nearestTarget(x, z, range) { let b = null, bd = range * range; for (const e of this.enemies) { if (!this.atteint(e)) continue; const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < bd) { bd = d; b = e; } } return b; }
  densest(range) { const q = this.squad, E = this.enemies; let b = null, bs = -1; for (let k = 0; k < 7 && E.length; k++) { const e = E[Math.floor(this.rng() * E.length)]; if ((e.x - q.x) ** 2 + (e.z - q.z) ** 2 > range * range || !this.atteint(e)) continue; let s = e.elite ? 3 : 1; const i = this.cellOf(e.x, e.z); if (i >= 0) for (let j = this.head[i]; j >= 0; j = E[j].nx) { s++; if (s > 30 || !E[j]) break; } if (s > bs) { bs = s; b = e; } } return b; }

  chainFrom(w, x, z, dmg, range) {
    let t = null, bd = range * range; const E = this.enemies;
    for (let k = 0; k < 14 && E.length; k++) { const e = E[Math.floor(this.rng() * E.length)]; if (e.ghost && !this.S.seeGhost || !this.atteint(e)) continue; const d = (e.x - x) ** 2 + (e.z - z) ** 2 - (e.elite ? 8 : 0); if (d < bd) { bd = d; t = e; } }
    if (!t) { t = this.nearestTarget(x, z, range); if (!t) { for (const c of this.crates) if (Math.abs(c.z - z) < range && !this.separe(c)) { this.hurtCrate(c, dmg * 1.5, w.el, w); this.emit({ e: 'eclair', pts: [[x, z], [c.x, c.z]], el: w.el }); return; } for (const b of this.barricades) if (!b.dead && Math.abs(b.z - z) < range) { this.hurtBar(b, dmg * 1.2, w.el, w); this.emit({ e: 'eclair', pts: [[x, z], [x, b.z]], el: w.el }); return; } for (const g of this.gates) if (g.cost && !g.dead && g.z > z && g.z < z + range && Math.abs(g.x - x) < g.w / 2) { this.hurtGate(g, dmg * 1.2, w); this.emit({ e: 'eclair', pts: [[x, z], [x, g.z]], el: w.el }); return; } return; } }
    const pts = this.headless ? null : [[x, z]], hit = []; let d = dmg * 1.15;
    for (let k = 0; k <= w.chains && t; k++) { hit.push(t); if (pts) pts.push([t.x, t.z]); const tx = t.x, tz = t.z; this.hurt(t, d, w.el, w); d *= 0.86; let nb = null, nd = w.d.jump * w.d.jump; this.near(tx, tz, w.d.jump, (e) => { if (hit.includes(e) || e.dead) return; const q = (e.x - tx) ** 2 + (e.z - tz) ** 2; if (q < nd) { nd = q; nb = e; } }); t = nb; }
    if (pts) this.emit({ e: 'eclair', pts, el: w.el });
  }
  rail(w, x, z, hx, hz, dmg, range, auto) {
    if (!auto) { const ax = this.assist(x, range); if (ax !== null) x += clamp(ax - x, -0.6, 0.6); } const wd = w.d.width;
    let k = 0; for (const e of this.enemies) { if (k > 11) break; const dx = e.x - x, dz = e.z - z, t = dx * hx + dz * hz; if (t < 0 || t > range || e.dead || e.passe) continue; if (Math.abs(dx * hz - dz * hx) < wd + e.r) { k++; this.hurt(e, dmg * 1.7, w.el, w); if (w.stunAll && !e.boss) e.stun = Math.max(e.stun || 0, w.stunAll); } }
    for (const c of this.crates) { const dx = c.x - x, dz = c.z - z, t = dx * hx + dz * hz; if (t > 0 && t < range && Math.abs(dx * hz - dz * hx) < wd + c.hw) this.hurtCrate(c, dmg * 1.5, w.el, w); } if (!auto) { for (const b of this.barricades) if (!b.dead && b.z > z && b.z < z + range) this.hurtBar(b, dmg * 1.5, w.el, w); for (const g of this.gates) if (g.cost && !g.dead && g.z > z && g.z < z + range && Math.abs(g.x - x) < g.w / 2) this.hurtGate(g, dmg, w); }
    this.emit({ e: 'rail', x, z1: z, z2: z + hz * range, x2: x + hx * range, w: wd });
  }
  beam(w, x, z, hx, hz, dmg, range, auto) {
    let best = range, tgt = null, kind = 0; const test = (o, r, k) => { const dx = o.x - x, dz = o.z - z, t = dx * hx + dz * hz; if (t < 0 || t > best) return; if (Math.abs(dx * hz - dz * hx) < r + 0.28) { best = t; tgt = o; kind = k; } };
    if (!auto) { const ax = this.assist(x, range); if (ax !== null) x += clamp(ax - x, -0.9, 0.9); }
    for (const e of this.enemies) if (!(e.ghost && !this.S.seeGhost && w.el !== 'arcane') && !e.passe && e.state !== 'plonge') test(e, e.r, 1); for (const c of this.crates) test(c, c.hw, 2);
    if (!auto) { for (const b of this.barricades) if (!b.dead && b.z - z < best && b.z > z) { best = b.z - z; tgt = b; kind = 3; } for (const g of this.gates) if (g.cost && !g.dead && g.z > z && g.z - z < best && Math.abs(g.x - x) < g.w / 2) { best = g.z - z; tgt = g; kind = 4; } }
    let pw = 1; if (tgt) { if (kind === 1) { tgt.ramp = Math.min(1, (tgt.ramp || 0) + 0.012 * 4 / w.streams); tgt.rampT = 0.4; pw = 1 + ((w.f.rampMax || w.d.ramp) - 1) * tgt.ramp; this.hurt(tgt, dmg * pw, w.el, w); if (w.f.prism) { let k = w.f.prism; this.near(tgt.x, tgt.z, 2.6, (e) => { if (e !== tgt && k > 0 && !e.dead) { k--; this.hurt(e, dmg * pw * 0.45, w.el, w); } }); } } else if (kind === 2) this.hurtCrate(tgt, dmg * 1.5, w.el, w); else if (kind === 3) this.hurtBar(tgt, dmg * 1.5, w.el, w); else this.hurtGate(tgt, dmg, w); }
    if (!this.headless) this.beams.push({ w: w.id, x1: x, z1: z, x2: x + hx * best, z2: z + hz * best, el: w.el, power: pw });
  }
  lob(w, x, z, dmg, range, hx, hz) {
    for (let i = 0; i < w.n; i++) {
      let tx, tz; const t = w.d.aim === 'front' ? this.nearestTarget(x, z, range) : this.densest(range), o = t || this.frontObject(range);
      if (o) { const fl = w.d.flight; tx = (o.wide && !o.type ? clamp(x, -this.width / 2, this.width / 2) : o.x) + this.rng.range(-0.6, 0.6); tz = o.z + (t ? (t.vz || 0) * fl * 0.8 : 0) + this.rng.range(-0.6, 0.6); } else { tx = x + hx * range * 0.6; tz = z + hz * range * 0.6; }
      const fl = w.d.flight; this.shots.push({ id: nid(), kind: 'lob', w: w.id, W: w, el: w.el, x, z, px: x, pz: z, x0: x, z0: z, tx, tz, vx: (tx - x) / fl, vz: (tz - z) / fl, y: 0.8, r: 0.25, life: fl, max: fl, dmg, t: 0, orbit: 0 });
    }
  }
  frontObject(range) { const q = this.squad; for (const c of this.crates) if (c.z > q.z && c.z - q.z < range && Math.abs(c.x - q.x) < q.halfW + c.hw) return c; for (const b of this.barricades) if (!b.dead && b.z - q.z < range) { b.wide = true; return b; } for (const g of this.gates) if (g.cost && !g.dead && g.z > q.z && g.z - q.z < range && Math.abs(g.x - q.x) < g.w / 2) { g.wide = true; return g; } return null; }
  hurt(e, dmg, el, w, o) { // o.lob : passe outre le bouclier
    if (e.dead || dmg <= 0 || e.state === 'plonge') return 0; if (e.ghost && !this.S.seeGhost && el !== 'arcane') { return 0; }
    const S = this.S; let k = mult(el, e.fam) * (S.famDmg[e.fam] || 1); if (e.elite || e.boss) k *= S.elite; if (e.frozen > 0) k *= 1.5; if (e.shredT > 0) k *= 1 + e.shred; if (w && w.f) { if (w.f.fam && w.f.fam[e.fam]) k *= w.f.fam[e.fam]; if (w.f.fam && e.boss && e.fam !== 'boss' && w.f.fam.boss) k *= w.f.fam.boss; if (w.f.eliteAim && (e.elite || e.boss)) k *= w.f.eliteAim; }
    if (e.boss && this.boss) k *= this.boss.rage * ((w && w.d.obj) || 1); else if (w && e.force >= 8 && w.d.obj > 1) k *= Math.sqrt(w.d.obj); const crit = this.rng() < (w && w.crit !== undefined ? w.crit : S.crit); if (crit) k *= S.critMul; let d = dmg * k;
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
    if (e.hp <= 0) { const reste = -e.hp; this.kill(e, el); if (reste > 1 && !e.boss) this.surplus(e, reste, el); } return d;
  }
  surplus(e, reste, el) { // ce qui dépasse la vie de la cible touche ses voisins du premier rang : une salve n'est jamais gâchée
    const G = e.G; if (!G) return; let k = 0; for (const v of G.M) { if (k > 140 || reste <= 1) return; if (v.dead || (v.ghost && !this.S.seeGhost && el !== 'arcane') || Math.abs(v.x - e.x) > 2.2) { k++; continue; } if (v.shield > 0) { const a = Math.min(v.shield, reste); v.shield -= a; reste -= a; if (reste <= 1) return; } const p = Math.min(reste, v.hp); v.hp -= p; v.hit = 1; reste -= p; this.stats.dmg += p; if (v.hp <= 0.01) this.kill(v, el); k++; }
  }
  explode(x, z, r, dmg, el, big, w, total) { // dégâts de zone aux ennemis, barils, barricades, mines. total : dmg est la somme à partager entre tous ceux qui sont touchés
    this.emit({ e: 'explosion', x, z, r, el, big: !!big }); const T = ZONE; T.length = 0; this.near(x, z, r, (e) => { if (!e.passe) T.push(e); }); const kz = total ? 1.35 / Math.max(1, T.length) : Math.min(1, (2 + r * r * 1.7) / Math.max(1, T.length)); // une explosion partage sa force dans une foule serrée
    for (const e of T) { if (e.dead) continue; const d = hyp(e.x - x, e.z - z); this.hurt(e, dmg * kz * (1 - 0.45 * Math.min(1, d / r)), el, w || null, { lob: true, noChain: true }); }
    for (const c of this.crates) if (!c.dead && hyp(c.x - x, c.z - z) < r + c.r) this.hurtCrate(c, dmg * 1.2, el, w); for (const b of this.barricades) if (!b.dead && Math.abs(b.z - z) < r + 0.6) this.hurtBar(b, dmg, el, w);
    for (const g of this.gates) if (g.cost && !g.dead && Math.abs(g.z - z) < r && Math.abs(g.x - x) < g.w / 2 + r * 0.5) this.hurtGate(g, dmg * 0.8, w); for (const t of this.traps) if (t.type === 'mine' && t.on && !t.dead && hyp(t.x - x, t.z - z) < r + 0.6) this.boomMine(t);
  }
  hurtGate(g, dmg, w) { if (g.dead || g.ouvert || !g.cost) return; g.hit = 1; g.acc += (dmg * ((w && w.d.obj) || 1) * this.S.gateGrow) / (g.cost * this.level.hpBase); let k = 0; while (g.acc >= 1 && g.val < g.cap) { g.acc -= 1; k++; if (g.op === '-') { g.val -= g.step; if (g.val <= 0) { g.op = '+'; g.val = Math.max(1, -g.val); } } else g.val += g.step; if (k > 40) break; } if (g.val >= g.cap) g.acc = 0; g.grow = clamp(g.acc, 0, 1); if (k) this.emit({ e: 'portegrandit', id: g.id, x: g.x, z: g.z, val: g.val }); }
  stepShots(dt) {
    const q = this.squad, W2 = this.width / 2, zmax = q.z + 54;
    for (const s of this.shots) {
      s.t += dt; s.life -= dt; const w = s.W;
      if (s.kind === 'lob') { s.x += s.vx * dt; s.z += s.vz * dt; const u = clamp(1 - s.life / s.max, 0, 1); s.y = 0.6 + Math.sin(u * Math.PI) * (2.2 + s.max * 2.2); if (s.life <= 0) { s.dead = true; this.explode(s.tx, s.tz, w.aoe, s.dmg * 1.25, w.el, w.aoe > 1.9, w); const pk = w.d.puddle || w.f.puddle; if (pk) this.zones.push({ id: nid(), kind: pk, x: s.tx, z: s.tz, r: w.aoe * (w.f.puddleMul || 1), w: 0, l: 0, k: 1, ttl: 3 * (w.f.puddleMul || 1), el: pk, dps: s.dmg * (pk === 'acide' ? 0.9 : 0.7), shred: w.shred, tick: 0 }); } continue; }
      if (s.kind === 'homing') { if (!s.tgt || s.tgt.dead || s.tgt.passe) s.tgt = (w.f.eliteAim && this.enemies.find((e) => e.elite && !e.dead && !e.passe && Math.abs(e.z - q.z) < 28 && !this.separe(e))) || this.pickHoming(s, w.range); if (s.tgt) { const dx = s.tgt.x - s.x, dz = s.tgt.z - s.z, L = hyp(dx, dz) || 1, k = Math.min(1, w.d.turn * dt); s.vx += ((dx / L) * w.speed - s.vx) * k; s.vz += ((dz / L) * w.speed - s.vz) * k; } }
      else if (s.kind === 'boomerang') { if (s.orbit > 0) { s.orbit -= dt; const a = s.t * 7 + s.id - this.id0; const R = q.halfW + 1.3; s.x = q.x + Math.cos(a) * R; s.z = q.z - 1 + Math.sin(a) * 2.6; if (s.hit && this.time % 0.35 < dt) s.hit.length = 0; if (s.orbit <= 0) s.dead = true; } else { if (!s.back && s.life <= s.max * 0.12) { s.back = true; if (s.hit) s.hit.length = 0; s.life = 3; } if (s.back) { const dx = q.x - s.x, dz = q.z - s.z, L = hyp(dx, dz) || 1; s.vx += ((dx / L) * w.speed * 1.15 - s.vx) * Math.min(1, dt * 7); s.vz += ((dz / L) * w.speed * 1.15 - s.vz) * Math.min(1, dt * 7); if (L < 1.2) { if (w.f.orbit) { s.orbit = 1; if (s.hit) s.hit.length = 0; } else s.dead = true; } } } }
      else if (s.kind === 'bounce') { if ((s.x < -W2 + 0.2 && s.vx < 0) || (s.x > W2 - 0.2 && s.vx > 0)) { if (s.bounces-- > 0) { s.vx = -s.vx; if (w.f.bounceDmg) { s.dmg *= w.f.bounceDmg; s.pierce = w.pierce; s.life = s.max; } if (s.hit) s.hit.length = 0; } else s.dead = true; } for (const l of this.walls) if (s.z > l.z && s.z < l.z + l.len && Math.abs(s.x - l.x) < l.w / 2 + 0.15 && (s.x - l.x) * s.vx < 0) s.vx = -s.vx; }
      else if (s.kind === 'orb') { const R = w.aoe; s.tick -= dt; const pull = w.d.pull * (w.f.pullMul || 1); this.near(s.x, s.z, R, (e) => { if (e.boss) return; const dx = s.x - e.x, dz = s.z - e.z, L = hyp(dx, dz) || 1, p = (pull * dt * (e.elite ? 0.4 : 1)) / Math.max(0.7, L * 0.6); e.x += (dx / L) * Math.min(L, p); e.z += (dz / L) * Math.min(L, p); }); if (s.tick <= 0) { s.tick = 0.14; this.near(s.x, s.z, R * 0.75, (e) => this.hurt(e, s.dmg * 0.115, w.el, w, { lob: true })); for (const c of this.crates) if (hyp(c.x - s.x, c.z - s.z) < R * 0.6 + c.r) this.hurtCrate(c, s.dmg * 0.3, w.el, w); for (const b of this.barricades) if (!b.dead && Math.abs(b.z - s.z) < R * 0.5) { this.hurtBar(b, s.dmg * 0.3, w.el, w); s.vz = 0; } for (const g of this.gates) if (g.cost && !g.dead && Math.abs(g.z - s.z) < R * 0.6 && Math.abs(g.x - s.x) < g.w / 2) this.hurtGate(g, s.dmg * 0.3, w); } if (s.z > q.z + 11) s.vz *= 0.97; if (s.life <= 0 && w.f.implode) this.explode(s.x, s.z, R * 1.1, s.dmg * w.f.implode, w.el, true, w); }
      if (s.orbit <= 0) { s.x += s.vx * dt; s.z += s.vz * dt; } if (s.kind === 'cone') s.r = 0.32 + s.t * 1.15;
      if (s.life <= 0 || s.z > zmax || (s.kind !== 'bounce' && s.kind !== 'boomerang' && Math.abs(s.x) > W2 + 1.4)) { s.dead = true; continue; }
      if (s.dead || s.kind === 'orb') continue;
      if (s.kind !== 'boomerang') for (const l of this.walls) if (l.h >= 1.5 && s.z > l.z && s.z < l.z + l.len && Math.abs(s.x - l.x) < l.w / 2) { s.dead = true; break; } if (s.dead) continue;
      this.shotHits(s, w);
    }
  }
  pickHoming(s, range) { let b = null, bd = (range + 4) ** 2; const E = this.enemies; for (let k = 0; k < 8 && E.length; k++) { const e = E[Math.floor(this.rng() * E.length)]; if (e.ghost && !this.S.seeGhost || !this.atteint(e)) continue; const d = (e.x - s.x) ** 2 + (e.z - s.z) ** 2; if (d < bd) { bd = d; b = e; } } if (b) return b; for (const c of this.crates) if (!c.dead && c.z > this.squad.z && !this.separe(c)) return c; return null; }
  shotHits(s, w) {
    const R = s.r + 0.05; let hitE = null; const i0 = Math.floor((s.x - R - 1.9 - this.gx0) / CELL), i1 = Math.floor((s.x + R + 1.9 - this.gx0) / CELL), j0 = Math.floor((Math.min(s.z, s.pz) - R - 1.9 - this.gz0) / CELL), j1 = Math.floor((Math.max(s.z, s.pz) + R + 1.9 - this.gz0) / CELL);
    outer: for (let j = Math.max(0, j0); j <= Math.min(GZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(GX - 1, i1); i++) for (let k = this.head[j * GX + i]; k >= 0;) { const e = this.enemies[k]; if (!e) break; k = e.nx; if (e.dead || (e.ghost && !this.S.seeGhost && s.el !== 'arcane') || e.state === 'plonge') continue;
      // distance au segment parcouru pendant le pas
      const dx = s.x - s.px, dz = s.z - s.pz, L2 = dx * dx + dz * dz || 1e-6, u = clamp(((e.x - s.px) * dx + (e.z - s.pz) * dz) / L2, 0, 1), cx = s.px + dx * u - e.x, cz = s.pz + dz * u - e.z, rr = R + e.r; if (cx * cx + cz * cz > rr * rr) continue; if (s.hit && s.hit.includes(e.id)) continue;
      if (w.aoe > 0 && s.kind !== 'boomerang') { this.explode(s.x, s.z, w.aoe, s.dmg, s.el, w.aoe > 1.5, w); if (w.f.frag) for (let f = 0; f < w.f.frag; f++) { const a = (f / w.f.frag) * 6.28 + this.rng(); if (this.shots.length < SHOTS) this.shots.push({ id: nid(), kind: 'shot', w: 'tromblon', W: FRAG, el: 'explosif', x: s.x, z: s.z, px: s.x, pz: s.z, vx: Math.cos(a) * 16, vz: Math.sin(a) * 16, y: 0.5, r: 0.14, life: 0.22, max: 0.22, dmg: s.dmg * 0.4, pierce: 1, hit: null, t: 0, orbit: 0 }); } if (s.pierce-- > 0 && s.el === 'givre') { (s.hit || (s.hit = [])).push(e.id); this.near(s.x, s.z, w.aoe, (n) => { if (!s.hit.includes(n.id)) s.hit.push(n.id); }); continue; } s.dead = true; return; }
      const front = this.hurt(e, s.dmg, s.el, w); hitE = e; void front; if (s.pierce-- <= 0) { s.dead = true; break outer; } (s.hit || (s.hit = [])).push(e.id); if (s.hit.length > 60) s.hit.shift(); }
    if (s.dead) return; void hitE;
    for (const c of this.crates) if (!c.dead && Math.abs(c.x - s.x) < c.hw + s.r && Math.abs(c.z - s.z) < c.r * 0.85 + s.r + 0.3 && !(s.hit && s.hit.includes(c.id))) { if (w.aoe > 0 && s.kind !== 'boomerang') this.explode(s.x, s.z, w.aoe, s.dmg, s.el, false, w); else this.hurtCrate(c, s.dmg, s.el, w); if (s.pierce > 20) { (s.hit || (s.hit = [])).push(c.id); } else { s.dead = true; return; } }
    for (const g of this.gates) if (g.cost && !g.dead && s.pz < g.z + 0.2 && s.z >= g.z - 0.1 && Math.abs(s.x - g.x) < g.w / 2 && !(s.hit && s.hit.includes(g.id))) { this.hurtGate(g, s.dmg, w); if (s.pierce > 20) (s.hit || (s.hit = [])).push(g.id); else { s.dead = true; return; } }
    for (const b of this.barricades) if (!b.dead && s.z >= b.z - 0.5 && s.pz < b.z + 0.5) { if (w.aoe > 0) this.explode(s.x, b.z - 0.4, w.aoe, s.dmg, s.el, false, w); else this.hurtBar(b, s.dmg, s.el, w); if (s.kind === 'boomerang') { s.back = true; s.life = 3; s.vz = -Math.abs(s.vz); } else s.dead = true; return; }
  }

  // ------------------------------------------------------------------ ennemis
}
