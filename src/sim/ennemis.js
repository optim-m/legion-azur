// Armées rouges : des groupes en formation, un nombre au-dessus, un choc payé un pour un. Mêlé à Sim (voir sim.js).
// Le nombre d'un groupe = la somme de ce que ses membres encore debout vous coûteraient au contact.
import { ENEMIES } from '../data/enemies.js';
import { clamp, hyp, angLerp } from './util.js';
import { PV, nid } from './commun.js';
import { espace, echelle, nouvelleForme, former, largeurA, ranger } from './foule.js';
import { composer, condenser } from './compo.js';

const RANG = { bouclier: 0, chevalier: 1, brute: 0, golem: 0, archer: 6, mage: 7, chaman: 7, necro: 7, drake: 6 }; // les blindés devant, les tireurs derrière
const GROS = 0.5; // rayon à partir duquel une unité a sa propre rangée
const PLACE = 1800; // figurines rouges en même temps : un groupe qui arrive se condense pour tenir dans ce qui reste, jamais il n'est tronqué

export class Ennemis {
  // Crée un groupe. o : { comp:[[type,n]] | n + mix, x, z (premier rang), hw, marche (distance que le groupe peut parcourir), suit (vitesse latérale), aggro, v, dir, finale, hpK }
  armee(o) {
    const g = { id: nid(), color: 'rouge', x: o.x || 0, z: o.z, px: o.x || 0, pz: o.z, n: 0, n0: 0, M: [], F: nouvelleForme(), hw0: o.hw || 2.7, hw: o.hw || 2.7, len: 1, dir: o.dir || -1, etat: 'attend', aggro: o.aggro ?? 30, v: o.v || 0, suit: o.suit ?? 0, marche: o.marche ?? 3.5, fait: 0, finale: !!o.finale, label: true, passe: false, refuse: false, ruee: false, mix: o.mix || null, sale: true, du: 0, ech: 1, charge: null, volee: 1.2, kb: 0, vol: false, tc: 0 };
    let comp = o.comp || composer(o.n, o.mix, this.rng, o.options); if (this.biteK !== 1 && o.comp) comp = comp.map(([t, n]) => [t, Math.max(1, Math.round(n * this.biteK))]); comp = condenser(comp, Math.max(120, PLACE - this.enemies.length)); // place
    const v0 = g.v; let vs = 0, nb = 0; for (const [t, n] of comp) { vs += ENEMIES[t].spd * n; nb += n; } g.v = v0 || clamp((vs / nb) * (this.mut.veloce ? 1.3 : 1), 1.6, 7); if (o.charge && comp.every(([t]) => ENEMIES[t].ai === 'belier')) g.belier = true;
    this.groups.set(g.id, g); comp.sort((a, b) => (RANG[a[0]] ?? 4) - (RANG[b[0]] ?? 4)); for (const [t, n] of comp) for (let i = 0; i < n; i++) this.spawn(t, g.x, g.z, { G: g, hpK: o.hpK }); g.vol = g.M.every((e) => e.fly); this.placer(g, true); g.n0 = this.compter(g); return g;
  }
  // Duel : l'armée d'en face grossit (ou fond) sous vos yeux quand elle hérite de la voie refusée.
  renforcer(g, d) {
    if (d > 0) for (const [t, n] of condenser(composer(d, g.mix, this.rng), Math.max(60, PLACE - this.enemies.length))) for (let i = 0; i < n; i++) this.spawn(t, g.x + this.rng.range(-3, 3), g.z - g.dir * (g.len + 2 + this.rng() * 6), { G: g });
    else for (let i = g.M.length - 1; i > 0 && d < 0; i--) { const e = g.M[i]; if (e.dead) continue; e.dead = true; d += e.force; }
    g.M = g.M.filter((e) => !e.dead); this.placer(g); g.n0 = this.compter(g); return g.n;
  }
  horde(h, z) { return this.armee({ comp: [[h.type, h.n]], x: h.x, z, hw: h.w || 1.6, aggro: 99, marche: 60, suit: 2.4, hpK: h.hpK }); } // renforts d'un boss
  spawn(type, x, z, o = {}) {
    if (this.enemies.length > 2600) return null; const d = ENEMIES[type], hk = PV * this.hpK * this.level.hpBase * (o.hpK || 1) * (this.mut.nuees && !d.elite ? 0.6 : 1), G = o.G || null;
    const e = { id: nid(), type, fam: d.fam, ai: d.ai, x, z, px: x, pz: z, vx: 0, vz: 0, y: d.fly || 0, fly: !!d.fly, h: d.h, hp: d.hp * hk, maxHp: d.hp * hk, force: d.force, r: d.r, spd: d.spd, face: Math.PI, t: this.rng() * 6, cd: d.rate ? this.rng() * d.rate * 0.6 + 0.4 : 0, elite: !!d.elite, boss: false, hit: 0, frozen: 0, stun: 0, slowT: 0, burnT: 0, shield: (d.shield || 0) * hk, shieldMax: (d.shield || 0) * hk, ghost: false, G, group: G ? G.id : -1, state: 'attend', riseP: d.rise || 0, atk: 0, nx: -1, dead: false, passe: false, fx: 0, fd: 0, jx: this.rng.range(-0.14, 0.14), jz: this.rng.range(-0.18, 0.18), o: 0 };
    this.enemies.push(e); if (G) { G.M.push(e); G.sale = true; } return e;
  }
  // Place chaque membre : les gros en rangées devant, puis la foule serrée.
  placer(g, net) {
    const M = g.M, B = [], P = []; for (const e of M) (e.r > GROS ? B : P).push(e); const av = -g.dir, hw = g.hw, prof = (e) => (e.z - g.z) * av; let d0 = 0;
    if (B.length) { B.sort((a, b) => (a.r === b.r ? prof(a) - prof(b) : b.r - a.r)); let i = 0; while (i < B.length) { const r = B[i].r, c = Math.min(B.length - i, Math.max(1, Math.floor((2 * hw) / (2.15 * r)))); const R = B.slice(i, i + c); if (!net) R.sort((a, b) => a.x - b.x); for (let j = 0; j < c; j++) { R[j].fx = (j - (c - 1) / 2) * 2.15 * R[j].r; R[j].fd = d0 + r; } d0 += r * 2.05; i += c; } }
    const s = espace(P.length) * 1.02; g.ech = echelle(P.length || 1); former(g.F, Math.max(1, P.length), hw, s); g.len = d0 + (P.length ? g.F.len : 0); g.l = P.length ? g.F.hw : hw * 0.7; if (B.length) g.l = Math.max(g.l, Math.min(hw, B[0].r * 1.1));
    if (P.length) { if (net) { for (const e of P) { e.x = g.x + this.rng.range(-hw, hw); } P.forEach((e, i) => { e.z = g.z + av * (d0 + i * 0.001); }); } ranger(P, g.F, prof); for (const e of P) e.fd += d0; }
    g.M = B.concat(P); if (net) for (const e of M) { e.x = e.px = g.x + e.fx; e.z = e.pz = g.z + av * e.fd; } g.sale = false;
  }
  compter(g) { let s = 0; for (const e of g.M) if (!e.dead) s += e.hp >= e.maxHp ? e.force : e.force * Math.max(0.02, e.hp / e.maxHp); return (g.n = Math.ceil(s - 1e-6)); }
  purger(g) { let j = 0; const M = g.M; for (let i = 0; i < M.length; i++) if (!M[i].dead) M[j++] = M[i]; M.length = j; if (g.color !== 'gris') this.compter(g); if (!j) { g.n = 0; this.groups.delete(g.id); } else if ((this.pas + g.id - this.id0) % 3 === 0) this.placer(g); }
  wake(e) { const g = e.G; if (g && g.etat === 'attend' && Math.abs(g.z - this.squad.z) < 44) g.etat = 'marche'; }
  bloque(g) { // le muret sépare-t-il ce groupe de l'armée ? Un groupe refusé au choix le reste, même une fois le muret passé
    if (g.refuse) return true; const q = this.squad; for (const w of this.walls) if (g.z > w.z - 1 && g.z < w.z + w.len + 0.5 && q.z > w.z - 5) return (g.x > w.x) !== (q.z >= w.z - 0.2 ? q.cote > 0 : q.x > w.x); return false;
  }


  stepEnemies(dt) {
    const q = this.squad; this.groupesEnChoc = 0;
    for (let i = 0; i < this.enemies.length; i++) { const e = this.enemies[i]; if (e.dead) continue; this.status(e, dt); if (e.dead || e.boss) continue; e.t += dt; if (!e.G) this.stepSolo(e, dt); }
    for (const g of this.groups.values()) { if (g.color !== 'rouge') continue; this.stepGroupe(g, dt); if (this.phase !== 'run') return; } void q;
  }
  stepGroupe(g, dt) {
    const q = this.squad, d = q.dir, av = -g.dir, dist = (g.z - q.z) * d, M = g.M; g.px = g.x; g.pz = g.z; if (!M.length) return;
    if (g.refuse && dist + g.len < -(this.chaser ? q.len + 16 : Math.max(13, Math.min(q.len, 20) + 3))) { for (const e of M) e.dead = true; this.groups.delete(g.id); return; } // refusé et sorti de l'image
    if (g.etat !== 'choc' && dist + g.len < -q.len - 0.6) { if (!g.passe) { g.passe = true; g.label = false; for (const e of M) e.passe = true; } if (dist < -q.len - g.len - 16) { for (const e of M) e.dead = true; this.groups.delete(g.id); return; } } // dépassé : il ne revient jamais
    const loin = this.bloque(g); let gele = 0; for (const e of M) if (e.frozen > 0 || e.stun > 0) gele++; else if (e.slowT > 0) gele += e.slowK || 0.4; const mob = 1 - clamp(gele / M.length, 0, 1) * 0.9;
    if (g.etat === 'attend' && !g.passe && dist < g.aggro && !loin) { g.etat = 'marche'; if (g.finale) this.entree = q.count; this.emit({ e: 'alarme', id: g.id, x: g.x, z: g.z, n: g.n }); }
    if (g.finale && !g.ruee && g.etat === 'marche' && dist < 22) { g.ruee = true; g.v = Math.max(g.v, 11); g.suit = 9; g.marche = 1e9; this.emit({ e: 'ruee', id: g.id, x: g.x, z: g.z, n: g.n }); } // la dernière armée charge : le choc final a toujours lieu
    if (g.kb > 0) { const p = Math.min(g.kb, 6 * dt); g.kb -= p; if (g.etat === 'marche') g.z -= g.dir * p; }
    if (g.etat === 'marche' && !g.passe) {
      const leurre = this.allies.find((a) => a.type === 'leurre' && Math.abs(a.z - g.z) < 14), cx = leurre ? leurre.x : q.x;
      if (g.belier) this.charger(g, dt, dist);
      else { if (!leurre || (g.z - leurre.z) * d > 1.2) { const p = Math.min(g.v * mob * dt, g.marche - g.fait); if (p > 0) { g.z += g.dir * p; g.fait += p; } } }
      if (g.serpent === undefined) g.serpent = M.filter((e) => e.ai === 'serpent').length > M.length * 0.5; if (g.serpent && g.suit) g.x += Math.cos(this.time * 2.4 + g.id - this.id0) * 2.6 * dt;
      if (g.suit) { const W = this.width / 2 - g.l - 0.15; g.x = clamp(g.x + clamp(cx - g.x, -g.suit * mob * dt, g.suit * mob * dt), -W, W); }
      for (const w of this.walls) if (g.z > w.z - 1 && g.z < w.z + w.len + 1 && !g.vol) { const m = w.w / 2 + g.l + 0.1; if (g.x > w.x) g.x = Math.max(g.x, Math.min(w.x + m, this.width / 2 - g.l)); else g.x = Math.min(g.x, Math.max(w.x - m, -this.width / 2 + g.l)); }
      if (!g.refuse) this.tirer(g, dt, dist);
    }
    if (!g.passe && !g.evite && !loin && g.etat !== 'choc' && dist < 0.75 && dist + g.len > -q.len) { const z = clamp(g.z, Math.min(q.z, q.z - d * q.len), Math.max(q.z, q.z - d * q.len)); if (g.finale || Math.abs(this.lateral(z) - g.x) < q.halfW + g.l - 0.2) { /* la dernière armée ne s'esquive pas */ if (g.belier && (q.z - g.z) * d > 7) g.evite = true; /* une charge que la tête a évitée ne fauche pas la queue */ else this.engager(g); } }
    if (g.etat === 'choc') { this.choquer(g, dt, dist); if (this.phase !== 'run') return; }
    const kx = Math.min(1, dt * 10), at = g.etat === 'choc', ch = g.etat === 'marche';
    for (const e of M) {
      if (e.dead) continue; e.state = at ? 'attaque' : g.charge === 1 ? 'prepare' : ch ? 'charge' : 'attend'; if (e.ai === 'fantome') e.ghost = !at && Math.sin(e.t * 2.1) > 0.5; if (e.frozen > 0) { e.frozen -= dt; e.vx = e.vz = 0; if (!at) continue; } if (e.stun > 0) { e.stun -= dt; e.vx = e.vz = 0; e.state = 'etourdi'; if (!at) continue; }
      const tx = g.x + e.fx, tz = g.z + av * e.fd; let mx = (tx - e.x) * kx, mz = (tz - e.z) * kx; const mur = !at && !e.fly; const v = (at ? 13 : g.charge === 2 ? 20 : g.v * 1.5 + 5) * dt, l = hyp(mx, mz); if (l > v) { mx *= v / l; mz *= v / l; } if (e.kb) { mz += av * e.kb * dt; e.kb *= Math.max(0, 1 - dt * 8); if (e.kb < 0.15) e.kb = 0; } e.vx = mx / dt; e.vz = mz / dt; e.x += mx; e.z += mz; void mur;
      e.face = angLerp(e.face, g.dir < 0 ? Math.PI : 0, Math.min(1, dt * 8));
    }
    if ((ch || at) && !g.refuse) this.capacites(g, dt, dist);
  }
  charger(g, dt, dist) { // cavalerie : une bande rouge annonce la charge, puis elle file tout droit
    if (!g.charge) { if (dist < 30) { g.charge = 1; g.ct = 0.95; this.zones.push({ id: nid(), kind: 'couloir', x: g.x, z: g.z + g.dir * 15, r: 0, w: g.l * 2 + 0.4, l: 30, k: 0, t: 0.95, dur: 0.95, ttl: 9, then: 'rien' }); } } else if (g.charge === 1) { g.ct -= dt; if (g.ct <= 0) g.charge = 2; } else g.z += g.dir * 14 * dt;
  }
  engager(g) { const q = this.squad; g.etat = 'choc'; g.tc = 0; this.compter(g); g.T = g.finale ? clamp(0.9 + Math.sqrt(g.n) * 0.045, 1.1, 2.8) : clamp(0.4 + Math.sqrt(g.n) * 0.042, 0.45, 1.7); g.taux = Math.max(1, g.n) / g.T; this.emit({ e: 'choc', x: g.x, z: g.z, n: g.n, nous: q.count, debut: true, id: g.id, finale: g.finale }); }
  choquer(g, dt) { // les deux premiers rangs se mêlent : chaque point de force rouge emporte un soldat
    const q = this.squad, d = q.dir, M = g.M, S = this.S; this.groupesEnChoc++; g.tc += dt; const but = q.z + 0.5 * d; if ((g.z - but) * d < 0 && (g.z - but) * d > -1.6) g.z = but; else if ((g.z - but) * d > 0) g.z = Math.max(but * d, (g.z * d - 9 * dt)) * d;
    g.x += clamp(this.lateral(g.z) - g.x, -3.2 * dt, 3.2 * dt); const hw = Math.min(g.hw0, q.halfW + 0.9); if (Math.abs(hw - g.hw) > 0.25) { g.hw += (hw - g.hw) * Math.min(1, dt * 5); g.sale = true; }
    let m = g.taux * dt * (this.ult.id === 'phalange' && this.ult.active > 0 ? 2.2 : 1), paye = 0; if (S.thorns) m *= 1 + 0.05 * S.thorns;
    for (let i = 0; i < M.length && m > 0; i++) { const e = M[i]; if (e.dead) continue; const f = e.force * Math.max(0.02, e.hp / e.maxHp), p = Math.min(m, f); m -= p; paye += p; e.hp -= (p / e.force) * e.maxHp; e.hit = 1; if (e.hp <= e.maxHp * 0.021) this.kill(e, 'percant', true); }
    g.sale = true; if (this.lose(paye / (S.thorns ? 1 + 0.05 * S.thorns : 1), 'melee') && this.phase !== 'run') return; if ((g.tic = (g.tic || 0) - dt) <= 0) { g.tic = 0.1; this.emit({ e: 'choc', x: (g.x + q.x) / 2, z: g.z, w: Math.min(g.l, q.halfW), n: paye / dt, id: g.id }); }
  }
  tirer(g, dt, dist) { // archers : une volée par groupe
    if (dist < 3 || dist > 24 || (g.volee -= dt) > 0) return; let n = 0, k = 0; for (const e of g.M) if (e.type === 'archer' && e.frozen <= 0) n++; if (!n) { g.volee = 9; return; } g.volee = 2.2; const q = this.squad, tir = Math.min(10, n);
    for (const e of g.M) { if (e.type !== 'archer' || k >= tir) continue; k++; const L = Math.abs(e.z - q.z), fl = L / 15, tz = q.z + q.dir * (q.vz || 0) * fl * 0.7 - q.dir * this.rng() * Math.min(4, q.len) - e.z, tx = q.x + this.rng.range(-0.7, 0.7) * q.halfW - e.x, l = hyp(tx, tz) || 1; this.eshots.push({ id: nid(), x: e.x, z: e.z, px: e.x, pz: e.z, y: 0.7, r: 0.16, type: 'fleche', vx: (tx / l) * 15, vz: (tz / l) * 15, life: 2.4, dmg: (0.34 * n) / tir, aoe: 0 }); }
  }
  capacites(g, dt, dist) {
    const q = this.squad; if (g.special === undefined) g.special = g.M.filter((e) => ['soin', 'invocateur', 'mage'].includes(e.ai) || e.type === 'drake'); if (!g.special.length) return;
    for (const e of g.special) {
      if (e.dead || e.frozen > 0) continue; const D = ENEMIES[e.type]; e.cd -= dt; if (e.cd > 0) continue;
      if (e.ai === 'soin') { e.cd = 0.5; this.near(e.x, e.z, D.heal.r, (n) => { if (n !== e && n.hp < n.maxHp && !n.boss) n.hp = Math.min(n.maxHp, n.hp + n.maxHp * D.heal.rate * 0.5); }); g.sale = true; }
      else if (e.ai === 'invocateur') { e.cd = D.summon.rate; if ((g.leves || 0) < g.n0 * 0.35 && dist < 34) { for (let k = 0; k < D.summon.n; k++) { const s = this.spawn(D.summon.type, e.x + this.rng.range(-1, 1), e.z, { G: g }); if (s) { g.leves = (g.leves || 0) + 1; s.t = 0; } } this.emit({ e: 'releve', x: e.x, z: e.z, n: D.summon.n }); } }
      else if (e.ai === 'mage') { e.cd = D.rate; if (dist < D.range + 6 && !this.zones.some((z) => z.then === 'gel')) this.zones.push({ id: nid(), kind: 'alerte', x: q.x, z: q.z + q.dir * (q.vz * 1.1), r: 2.1, w: 0, l: 0, k: 0, t: 1.1, dur: 1.1, ttl: 9, then: 'gel', el: 'givre' }); }
      else if (dist > 4 && dist < 22) { e.cd = D.rate; const tz = q.z + q.dir * (q.vz || 0) * 0.8 - e.z, tx = q.x - e.x, l = hyp(tx, tz) || 1; this.eshots.push({ id: nid(), x: e.x, z: e.z, px: e.x, pz: e.z, y: 1.8, r: 0.35, type: 'feu', vx: (tx / l) * D.shot.speed, vz: (tz / l) * D.shot.speed, life: 2.8, dmg: D.shot.dmg * 0.6, aoe: D.shot.aoe }); }
    }
  }
  stepSolo(e, dt) { // tours et catapultes au bord de la route, gobelin au trésor
    const q = this.squad, d = ENEMIES[e.type], dz = (e.z - q.z) * q.dir, L = hyp(e.x - q.x, e.z - q.z) || 1; if (dz < -q.len - 14) { e.dead = true; return; } if (e.frozen > 0) { e.frozen -= dt; return; }
    if (d.ai === 'voleur') { e.life = (e.life ?? 12) - dt; e.vz = e.life <= 0 ? 15 : dz < 14 ? this.level.speed * 0.98 + (14 - dz) * 0.4 : 1.5; e.vx = Math.sin(e.t * 1.5 + e.id - this.id0) * 3.4; const W = this.width / 2 - 0.6; e.x = clamp(e.x + e.vx * dt, -W, W); for (const w of this.walls) if (e.z > w.z - 1 && e.z < w.z + w.len && Math.abs(e.x - w.x) < 0.9) e.x = w.x + (e.x > w.x ? 0.9 : -0.9); e.z += e.vz * dt; e.state = 'charge'; e.face = angLerp(e.face, 0, Math.min(1, dt * 8)); if (dz > 46) e.dead = true; return; }
    e.face = angLerp(e.face, Math.atan2(q.x - e.x, q.z - e.z), Math.min(1, dt * 5)); e.state = 'attaque'; if (dz < 1 || L > d.range + 6 || (e.cd -= dt) > 0) return; e.cd = d.rate * 1.3; const k = Math.max(1, (this.level.E || 60) * 0.012) * this.biteK;
    if (d.lob) { const lead = q.vz * d.lob.flight * 0.95; this.zones.push({ id: nid(), kind: 'alerte', x: q.x + this.rng.range(-0.7, 0.7), z: q.z + lead, r: d.lob.r, w: 0, l: 0, k: 0, t: d.lob.flight, dur: d.lob.flight, ttl: 9, then: 'boulet', dmg: k * 4, sx: e.x, sz: e.z }); this.emit({ e: 'alerte', x: q.x, z: q.z + lead, r: d.lob.r }); }
    else for (let i = 0; i < 3; i++) { const fl = L / 14, tx = q.x + (i - 1) * 0.8 - e.x, tz = q.z + q.vz * fl * 0.8 - e.z, l = hyp(tx, tz) || 1; this.eshots.push({ id: nid(), x: e.x, z: e.z, px: e.x, pz: e.z, y: 2.2, r: 0.16, type: 'fleche', vx: (tx / l) * 14, vz: (tz / l) * 14, life: 2.6, dmg: k * 0.5, aoe: 0 }); }
  }
  status(e, dt) {
    if (e.hit > 0) e.hit = Math.max(0, e.hit - dt * 7); if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowK = 0; } if (e.shredT > 0) e.shredT -= dt; if (e.rampT > 0) { e.rampT -= dt; if (e.rampT <= 0) e.ramp = 0; } e.atk -= dt;
    if (e.burnT > 0) { e.burnT -= dt; const b = e.burnD * dt * (this.timeScale < 1 ? 1 / this.timeScale : 1); e.hp -= b; this.stats.dmg += b; if (e.G) e.G.sale = true; if (e.hp <= 0) this.kill(e, 'feu'); }
  }
  kill(e, el, contact) { // contact : tombé au corps à corps (pas d'effet de mort)
    if (e.dead) return; e.dead = true; e.hp = 0; const st = this.stats, S = this.S, q = this.squad, g = e.G; if (g) g.sale = true;
    if (e.boss) return this.bossDown(e, el);
    if (e.riseP && el !== 'feu' && !e.risen && !contact && this.rng() < e.riseP) { e.dead = false; e.risen = true; e.hp = e.maxHp * 0.6; e.stun = 0.8; e.state = 'etourdi'; return; }
    st.kills++; st.combo++; st.comboT = 1.4; if (st.combo > st.bestCombo) st.bestCombo = st.combo; if (st.combo === 50 || st.combo === 100 || st.combo === 250 || st.combo === 500 || st.combo === 1000) this.emit({ e: 'combo', n: st.combo });
    const or = ENEMIES[e.type].gold * (e.type === 'gobelin' ? this.level.lootK || 1 : this.level.goldK || 1) * S.gold * (this.mut.dore ? 2 : 1); this.addGold(or, e.x, e.z);
    if (e.type === 'gobelin') { st.goblins++; this.emit({ e: 'texte', x: e.x, z: e.z, txt: 'Trésor !', color: '#ffc23d' }); }
    this.ult.charge = Math.min(100, this.ult.charge + (e.force / Math.max(20, q.count)) * 34 * S.ult); if (this.dead.length < 60) this.dead.push({ x: e.x, z: e.z }); else this.dead[st.kills % 60] = { x: e.x, z: e.z };
    this.emit({ e: 'mort', type: e.type, x: e.x, z: e.z, y: e.y, el, elite: e.elite, boss: false, id: e.id, vx: e.vx || 0, vz: e.vz || 0, contact: !!contact, ech: g ? g.ech : 1 });
    if (S.lifesteal && this.rng() < S.lifesteal) this.gain(1, 'conversion', e.x, e.z); if (contact) return;
    let feux = 2; if (e.burnS && e.burnT > 0) this.near(e.x, e.z, 1.7, (n) => { if (feux > 0 && !n.dead && n.burnT <= 0.2) { feux--; n.burnT = 2; n.burnD = e.burnD * 0.6; n.burnS = 1; } });
    if (e.frozen > 0) { this.emit({ e: 'gelbrise', x: e.x, z: e.z }); const W = this.weap(q.cur); if (W && W.f.shatter && !this.chaine) this.souffler(e, 0.02, 1.4, e.maxHp * 1.1, 'givre'); }
    const def = ENEMIES[e.type]; if (def.boom) this.souffler(e, 0.06, def.boom.r, PV * this.hpK * this.level.hpBase * (this.chaine ? 2 : 5), 'explosif'); // un porteur de bombe abattu emporte quelques voisins ; en chaîne, de moins en moins
    else if (!this.chaine && ((S.explodeKill && this.rng() < S.explodeKill) || (this.mut.volatile && this.rng() < 0.3))) this.souffler(e, 0.05, 1.5 * S.aoe, e.maxHp * 1.5, 'explosif');
    if (def.split && g) for (let i = 0; i < def.split.n; i++) { const a = (i / def.split.n) * 6.28, s = this.spawn(def.split.type, e.x + Math.cos(a) * 0.4, e.z + Math.sin(a) * 0.4, { G: g }); if (s) s.t = 0; }
  }
  souffler(e, t, r, total, el) { this.after(t, () => { this.chaine = true; this.explode(e.x, e.z, r, total, el, total > PV * 3, null, true); this.chaine = false; }); } // explosion d'un mort : une somme de dégâts fixe, sans réaction en chaîne
  bossDown(e, el) {
    const B = this.boss; this.stats.bossKills++; this.stats.kills++; this.addGold(60 * (this.level.lootK || 1) * this.S.gold, e.x, e.z); this.emit({ e: 'mort', type: B.id, x: e.x, z: e.z, y: e.y, el, elite: true, boss: true, id: e.id, vx: 0, vz: 0 }); this.emit({ e: 'bossmort', x: e.x, z: e.z });
    for (const o of this.enemies) if (!o.dead && !o.boss) this.after(0.2 + this.rng() * 0.8, () => { if (!o.dead) this.kill(o, 'arcane', true); }); this.zones.length = 0; this.eshots.length = 0; B.dead = true; this.boss = null; this.pull = null; this.bossZ = null;
    if (this.mode === 'boss') this.after(1.6, () => this.finish(true));
  }

  // ------------------------------------------------------------------ coups reçus
  dansArmee(x, z, r) { const q = this.squad, p = (q.z - z) * q.dir; if (p < -r || p > q.len + r) return false; const k = q.len / Math.max(0.1, this.F.len); return Math.abs(x - this.lateral(z)) < largeurA(this.F, clamp(p / k, 0, this.F.len)) + 0.2 + r; }
  hitSquad(x, z, r, n, cause) { const q = this.squad, p = (q.z - z) * q.dir; if (p < -r - 1 || p > q.len + r + 1) return 0; let k = 0; for (const s of this.soldiers) if ((s.x - x) ** 2 + (s.z - z) ** 2 < r * r) k++; return k ? this.lose(Math.min(n, k), cause, x, z) : 0; }
  stepEshots(dt) {
    for (const s of this.eshots) {
      s.life -= dt; if (s.life <= 0) { s.dead = true; continue; } s.x += s.vx * dt; s.z += s.vz * dt; if (Math.abs(s.x) > this.width / 2 + 2.5) { s.dead = true; continue; }
      if (!this.dansArmee(s.x, s.z, s.r)) continue; s.dead = true; if (s.aoe) { this.emit({ e: 'explosion', x: s.x, z: s.z, r: s.aoe, el: 'feu', big: false }); this.hitSquad(s.x, s.z, s.aoe, s.dmg, s.boss ? 'boss' : 'tir'); } else this.lose(s.dmg, s.boss ? 'boss' : 'tir', s.x, s.z); if (this.phase !== 'run') return;
    }
  }
}
