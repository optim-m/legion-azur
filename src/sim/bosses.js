// Boss : arrivée, cycle d'attaques annoncées, trois phases. Toute attaque laisse une zone sûre.
import { BOSSES, ENEMIES } from '../data/enemies.js';
import { clamp, hyp, firepower, angLerp } from './util.js';
let NID = 5e6;
const TELE = 1.25; // durée d'annonce de base (s)

export function bossInit(sim, o) {
  const d = BOSSES[o.id], z = o.z, mini = o.mini ? 0.42 : 1, hp = o.hp * sim.hpK * mini * sim.band(o.E, 0.85);
  const e = { id: NID++, type: o.id, fam: d.fam, ai: 'boss', x: o.x || 0, z, px: o.x || 0, pz: z, vx: 0, vz: 0, y: d.fly || 0, h: d.h * (o.mini ? 0.75 : 1), hp, maxHp: hp, r: d.r * (o.mini ? 0.8 : 1), spd: 3, bite: 6 * sim.biteK, rep: 1, face: Math.PI, t: 0, cd: 0, elite: true, boss: true, mini: !!o.mini, hit: 0, frozen: 0, slowT: 0, burnT: 0, shield: 0, shieldMax: 0, ghost: false, group: -1, state: 'attend', awake: true, ox: 0, riseP: 0, atk: 0, nx: -1, dead: false };
  sim.enemies.push(e); sim.bossHome = z;
  sim.boss = { e, id: o.id, nom: d.nom, hp, maxHp: hp, phase: 1, attack: null, attackT: 0, def: d, i: 0, rest: 2.2, gift: 7, time: 0, rage: 1, lvl: sim.level.world, mini: !!o.mini, add: o.add, E: o.E || q0(sim) };
  if (sim.mode !== 'defense' && sim.mode !== 'arene') sim.bossZ = z - 16;
}
// avec une arme courte en main, le boss vient plus près : on peut toujours le toucher, mais on a moins de temps pour esquiver
function home(sim, B, dt) { const q = sim.squad, w = sim.weap(q.cur), want = q.z + (w ? clamp(w.range * (sim.buffs.range || 1) + q.halfL * 0.6 - 1, Math.max(9, q.halfL + B.e.r + 2), 16) : 16); return q.blocked || q.vz < 0.5 ? sim.bossHome + clamp(want - sim.bossHome, -6 * dt, 6 * dt) : sim.bossHome; }
const q0 = (sim) => Math.max(20, sim.squad.count);
const zone = (sim, o) => { const z = { id: NID++, r: 0, w: 0, l: 0, k: 0, ttl: 9, el: 'feu', ...o, dur: o.t }; sim.zones.push(z); return z; };

export function bossStep(sim, dt) {
  const B = sim.boss, e = B.e, q = sim.squad, d = B.def, W = sim.width / 2, free = sim.free; if (e.dead) return;
  B.hp = Math.max(0, e.hp); const dist = Math.abs(e.z - q.z);
  if (!B.on) { if (dist < 24 || q.blocked) { B.on = true; sim.emit({ e: 'bossarrive', id: B.id, nom: B.nom, mini: B.mini }); } else return; }
  const f = e.hp / e.maxHp, ph = f < 0.25 ? 3 : f < 0.55 ? 2 : 1; if (ph > B.phase) { B.phase = ph; B.rest = 1.4; sim.emit({ e: 'bossphase', n: ph }); if (ph === 3 || B.id === 'empereur') adds(sim, B, 0.8); }
  if (B.id === 'liche') { let n = 0; for (const o of sim.enemies) if (!o.dead && !o.boss) n += o.rep; if (n) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.0007 * Math.min(12, n) * dt); }
  // au bout de 70 s le boss s'emporte : il frappe plus vite mais s'expose, le duel se termine donc toujours
  if ((B.time += dt) > 70) { if (B.rage === 1) sim.emit({ e: 'texte', x: e.x, z: e.z, txt: 'Enragé !', color: '#ff5a3c' }); B.rage = 1.15 + (B.time - 70) / 22; }
  const fast = (B.rage > 1 ? 0.86 : 1) * (B.phase === 3 ? 0.74 : B.phase === 2 ? 0.87 : 1) * (sim.diff === 'normal' ? 1 : 0.88), T = TELE * fast; if (e.slowT > 0) dt *= 0.65; e.t += dt;
  // cadeaux réguliers : portes et barils descendent vers l'escouade, à choisir pendant le duel
  if ((B.gift -= dt) <= 0 && B.time < 95) { B.gift = 8.5; gift(sim, B); }
  // déplacement au repos
  const hz = free ? null : (sim.bossHome = home(sim, B, dt)); if (!B.attack) { if (free) { const dx = q.x - e.x, dz = q.z - e.z, L = hyp(dx, dz) || 1; const want = L > 11 ? 3 : L < 7 ? -2 : 0; e.x += (dx / L) * want * dt; e.z += (dz / L) * want * dt; } else { const tx = Math.sin(e.t * 0.6) * W * 0.55; e.vx = clamp(tx - e.x, -3.2, 3.2); e.x += e.vx * dt; e.z += (hz - e.z) * Math.min(1, dt * 3); } e.face = angLerp(e.face, Math.atan2(q.x - e.x, q.z - e.z), Math.min(1, dt * 5)); e.state = 'marche'; }
  if (!free && dist < e.r + q.halfL + 0.4 && Math.abs(e.x - q.x) < e.r + q.halfW && e.atk <= 0 && e.state !== 'plonge') { e.atk = 0.5; sim.hitSquad(e.x, e.z, e.r + 0.7, Math.max(4, q.count * 0.14), 'boss'); if (sim.phase !== 'run') return; }
  if (free && dist < e.r + q.halfL + 0.6 && hyp(e.x - q.x, e.z - q.z) < e.r + q.halfW + 0.4 && e.atk <= 0) { e.atk = 0.6; sim.hitSquad(e.x, e.z, e.r + 0.8, Math.max(4, q.count * 0.12), 'boss'); if (sim.phase !== 'run') return; }
  if (B.attack) { B.attackT -= dt; const A = ATT[B.attack]; if (A.step) A.step(sim, B, e, dt, T); if (sim.phase !== 'run' || !sim.boss) return; if (B.attackT <= 0) { if (A.end) A.end(sim, B, e); B.attack = null; B.rest = (B.phase === 3 ? 0.55 : B.phase === 2 ? 0.95 : 1.35) * (sim.diff === 'cauchemar' ? 0.7 : 1); } return; }
  if ((B.rest -= dt) <= 0) { const L = d.attacks; let a = L[B.i++ % L.length]; if (!ATT[a]) a = 'pluie'; B.attack = a; e.state = 'prepare'; B.attackT = ATT[a].start(sim, B, e, T); }
}
function adds(sim, B, k) {
  const q = sim.squad, e = B.e, t = B.add || B.def.add, d = ENEMIES[t], budget = firepower(Math.max(20, q.count)) * 0.85 * k, n0 = clamp(Math.round(budget / Math.max(0.6, d.hp)), d.elite || d.hp > 5 ? 1 : 5, 26);
  for (const s of [-1, 1]) sim.horde({ type: t, n: Math.max(1, Math.round(n0 / 2)), x: clamp(e.x + s * 3, -(sim.free ? sim.arenaR : sim.width / 2) + 1.2, (sim.free ? sim.arenaR : sim.width / 2) - 1.2), w: 1.4, awake: true, hpK: 0.8 }, e.z - 1);
}
function gift(sim, B) {
  const q = sim.squad, r = sim.rng, W = sim.width, n = Math.max(6, Math.round(Math.min(q.count, B.E * 1.6) * 0.17)), z = sim.free ? q.z + 9 : q.z + 30, vz = sim.free ? 0 : -5.2, k = r();
  if (sim.free) { const a = r() * 6.28, x = clamp(q.x + Math.sin(a) * 7, -sim.arenaR + 3, sim.arenaR - 3), zz = clamp(q.z + Math.cos(a) * 7, -sim.arenaR + 3, sim.arenaR - 3); sim.place({ k: 'gate', x, z: zz, w: 3, op: '+', val: n, vz: 0, ttl: 9 }); return; }
  const w = W / 2 - 0.3, L = -W / 4, R = W / 4, pr = NID++;
  if (k < 0.45) { sim.place({ k: 'gate', x: L, z, w, op: '+', val: n, vz, pair: pr, cost: 1.1, cap: n * 3 }); sim.place({ k: 'gate', x: R, z, w, op: 'buff', buff: r.pick(['cadence', 'degats', 'bouclier']), vz, pair: pr }); }
  else if (k < 0.8) { const s = r() < 0.5 ? 1 : -1; sim.place({ k: 'gate', x: s * W / 4, z, w, op: '+', val: Math.round(n * 1.4), vz, pair: pr }); sim.place({ k: 'gate', x: -s * W / 4, z, w, op: '-', val: Math.round(n * 0.7), vz, pair: pr, cost: 0.8, cap: n * 4 }); }
  else sim.place({ k: 'crate', x: r.pick([L, 0, R]), z, n: Math.max(8, Math.round(firepower(q.count) * 0.8)), vz: -4.2, content: r() < 0.5 ? { t: 'soin', n: Math.round(n * 1.5) } : { t: 'pouvoir' } });
}
// start -> durée totale de l'attaque
const ATT = {
  couloirs: { start(sim, B, e, T) { // bandes rouges : il reste toujours au moins deux voies sûres
    const N = 5, w = sim.width / N, waves = B.phase >= 2 ? 2 : 1, q = sim.squad;
    if (sim.free) { for (let i = 0; i < waves; i++) sim.after(i * T * 0.9, () => { if (!sim.boss) return; const a = Math.atan2(q.x - e.x, q.z - e.z); for (const o of B.phase === 3 ? [-0.5, 0, 0.5] : [0]) burst(sim, e, a + o, T); }); return T * waves + 0.6; }
    for (let i = 0; i < waves; i++) sim.after(i * (T + 0.35), () => { if (!sim.boss) return; const mine = clamp(Math.floor((q.x + sim.width / 2) / w), 0, N - 1), set = new Set([mine]); let p; do p = Math.floor(sim.rng() * (N - 1)); while (p === mine || p + 1 === mine); // deux voies sûres voisines
      while (set.size < (B.phase === 3 ? 3 : 2)) { const k = Math.floor(sim.rng() * N); if (k !== p && k !== p + 1) set.add(k); } for (const k of set) zone(sim, { kind: 'couloir', x: -sim.width / 2 + w * (k + 0.5), z: q.z + 6, w: w * 0.96, l: 24, t: T, dmgK: 0.55 }); }); return (T + 0.35) * waves + 0.2; } },
  pluie: { start(sim, B, e, T) { const q = sim.squad, n = 5 + B.phase * 2, W = sim.width / 2 - 0.6; for (let i = 0; i < n; i++) sim.after(i * 0.17, () => { if (!sim.boss) return; const aim = i % 3 === 0; const x = aim ? q.x : sim.free ? q.x + sim.rng.range(-7, 7) : sim.rng.range(-W, W), z = q.z + (aim ? 0 : sim.rng.range(sim.free ? -6 : -2, sim.free ? 6 : 5)); zone(sim, { kind: 'alerte', x, z, r: 1.55 + B.phase * 0.12, t: T, dmgK: 0.6 }); }); return n * 0.17 + T; } },
  onde: { start(sim, B, e, T) { // vague de feu avec une brèche : se glisser dedans
    const q = sim.squad, n = B.phase; if (sim.free) return ATT.pluie.start(sim, B, e, T);
    zone(sim, { kind: 'alerte', x: e.x, z: e.z, r: 2.6, t: T * 0.8, then: 'rien' });
    for (let i = 0; i < n; i++) sim.after(T * 0.8 + i * 1.5, () => { if (!sim.boss) return; const gap = clamp(1.2 * sim.cs * Math.sqrt(q.vis) + 0.7, 3.1, sim.width * 0.55), W = sim.width / 2, c = sim.rng.range(-W + gap / 2, W - gap / 2), a = c - gap / 2 + W, b = W - (c + gap / 2), z = Math.max(e.z - 1, q.z + 13); if (a > 0.3) sim.zones.push({ id: NID++, kind: 'ligne', x: -W + a / 2, z, w: a, l: 0.8, r: 0, k: 1, vz: -8.5, cd: 0 }); if (b > 0.3) sim.zones.push({ id: NID++, kind: 'ligne', x: W - b / 2, z, w: b, l: 0.8, r: 0, k: 1, vz: -8.5, cd: 0 }); sim.zones.push({ id: NID++, kind: 'anneau', x: e.x, z: e.z, r: 1, w: 0, l: 0, k: 0, t: 0.5, dur: 0.5, then: 'rien' }); }); void q; return T * 0.8 + n * 1.5 + 1.2; } },
  charge: { start(sim, B, e, T) { const q = sim.squad; B.cx = q.x; B.cs = 0; B.ct = T; B.hx = e.x; B.hz = e.z; const a = Math.atan2(q.x - e.x, q.z - e.z); B.ca = a; if (sim.free) zone(sim, { kind: 'couloir', x: e.x + Math.sin(a) * 8, z: e.z + Math.cos(a) * 8, w: e.r * 2 + 0.6, l: 16, ang: a, t: T, then: 'rien' }); else zone(sim, { kind: 'couloir', x: q.x, z: q.z + 7, w: e.r * 2 + 0.6, l: 26, t: T, then: 'rien' }); return T + 2.1; },
    step(sim, B, e, dt) { const q = sim.squad; if (B.cs === 0) { e.state = 'prepare'; if (!sim.free) e.x += (B.cx - e.x) * Math.min(1, dt * 5); if ((B.ct -= dt) <= 0) { B.cs = 1; B.ct = 0.75; } } else if (B.cs === 1) { e.state = 'charge'; const v = 27; if (sim.free) { e.x += Math.sin(B.ca) * v * dt; e.z += Math.cos(B.ca) * v * dt; e.x = clamp(e.x, -sim.arenaR, sim.arenaR); e.z = clamp(e.z, -sim.arenaR, sim.arenaR); } else e.z = Math.max(q.z - 3, e.z - v * dt); if (!B.hitQ && hyp(e.x - q.x, e.z - q.z) < e.r + Math.max(q.halfW, q.halfL) + 0.5) { const n = sim.hitSquad(e.x, e.z, e.r + 0.5, Math.max(6, q.count * 0.4), 'boss'); if (n) B.hitQ = true; } if ((B.ct -= dt) <= 0) { B.cs = 2; B.hitQ = false; } } else if (!sim.free) { e.state = 'marche'; e.z += (sim.bossHome - e.z) * Math.min(1, dt * 3.5); } } },
  eventail: { start(sim, B, e, T) { // la brèche est fixe dès la première salve
    const n = 2 + B.phase, q = sim.squad, a0 = Math.atan2(q.x - e.x, q.z - e.z), k0 = sim.free ? q.x * Math.cos(a0) - q.z * Math.sin(a0) : q.x, s0 = k0 > 0.3 ? -1 : k0 < -0.3 ? 1 : sim.rng() < 0.5 ? 1 : -1, bx = q.x + s0 * 3 * (sim.free ? Math.cos(a0) : 1), bz = q.z - (sim.free ? s0 * 3 * Math.sin(a0) : 0), ab = Math.atan2(bx - e.x, bz - e.z), D = Math.max(4, hyp(bx - e.x, bz - e.z));
    for (let i = 0; i < n; i++) sim.after(T * 0.5 + i * 0.55, () => { if (!sim.boss) return; const a = Math.atan2(q.x - e.x, q.z - e.z), gap = (Math.min(q.halfW, 2.6) + 0.6) / D, m = 7 + B.phase * 2, off = i % 2 ? 0.5 : 0; for (let k = 0; k < m; k++) { const b = a + ((k + off) / (m - 1) - 0.5) * 1.15; if (Math.abs(Math.sin(b - ab)) < gap) continue; sim.eshots.push({ id: NID++, x: e.x, z: e.z, px: e.x, pz: e.z, y: 1, r: 0.3, type: B.id === 'sylve' ? 'epine' : 'boule', vx: Math.sin(b) * 10, vz: Math.cos(b) * 10, life: 3.4, dmg: Math.max(1, q.count * 0.03), aoe: 0, boss: true }); } }); return T * 0.5 + n * 0.55 + 0.6; } },
  balayage: { start(sim, B, e, T) { // 62 % de la largeur, le côté libre est annoncé
    const q = sim.squad; if (sim.free) return ATT.couloirs.start(sim, B, e, T); const n = B.phase >= 2 ? 2 : 1; let side = q.x > 0 ? 1 : -1; for (let i = 0; i < n; i++) { const s = i ? -side : side; sim.after(i * (T + 0.55), () => { if (!sim.boss) return; const w = sim.width * 0.6; zone(sim, { kind: 'couloir', x: s * (sim.width / 2 - w / 2), z: q.z + 6, w, l: 24, t: T * 1.15, dmgK: 0.6 }); }); } return (T + 0.55) * n + 0.4; } },
  invoque: { start(sim, B, e, T) { sim.after(T * 0.5, () => { if (sim.boss) adds(sim, B, 1); }); return T * 0.5 + 0.8; } },
  bouclier: { start(sim, B, e) { e.shield = e.shieldMax = e.maxHp * 0.09; sim.emit({ e: 'texte', x: e.x, z: e.z, txt: 'Bouclier !', color: '#7fe3ff' }); return 1; } },
  aspire: { start(sim, B, e, T) { const W = sim.width / 2, x = sim.free ? sim.squad.x : (sim.squad.x > 0 ? 1 : -1) * W * 0.45; if (!sim.free) sim.pull = { x, k: 2.6 }; for (let i = 0; i < 3; i++) sim.after(0.7 + i * 0.75, () => { if (sim.boss) zone(sim, { kind: 'alerte', x: sim.free ? sim.squad.x : x, z: sim.squad.z, r: 2.1, t: T * 0.75, dmgK: 0.6 }); }); return 3.4; }, end(sim) { sim.pull = null; } },
  gel: { start(sim, B, e, T) { const q = sim.squad; zone(sim, { kind: 'alerte', x: q.x, z: q.z, r: 2.5, t: T, then: 'gel', el: 'givre' }); sim.after(T + 0.5, () => { if (sim.boss) zone(sim, { kind: 'alerte', x: q.x, z: q.z, r: 1.9, t: T * 1.05, dmgK: 0.6 }); }); return T * 2 + 1; } },
  mur: { start(sim) { const W = sim.width, n = 3, hole = Math.floor(sim.rng() * n), q = sim.squad; if (sim.free) return 0.5; for (let i = 0; i < n; i++) if (i !== hole) sim.place({ k: 'crate', x: -W / 2 + (W / n) * (i + 0.5), z: q.z + 26, r: W / n / 2 - 0.1, n: Math.max(8, Math.round(firepower(q.count) * 0.7)), vz: -5, content: { t: 'or', n: 8 } }); return 1.4; } },
  plonge: { start(sim, B, e, T) { e.state = 'plonge'; e.y = -3; B.pz = zone(sim, { kind: 'alerte', x: sim.squad.x, z: sim.squad.z, r: 2.4, t: 1.5 + T, track: 3.6, dmgK: 0.65 }); return 1.5 + T + 1.6; }, step(sim, B, e, dt) { if (B.attackT > 1.6) { e.state = 'plonge'; e.y = -3; e.x = B.pz.x; e.z = B.pz.z; } else if (B.attackT > 0.6) { e.state = 'attaque'; e.y = Math.min(0, e.y + dt * 14); } else if (!sim.free) { e.y = 0; e.state = 'marche'; e.z += (sim.bossHome - e.z) * Math.min(1, dt * 6); } }, end(sim, B, e) { e.y = 0; } },
};
function burst(sim, e, a, T) { zone(sim, { kind: 'couloir', x: e.x + Math.sin(a) * 8, z: e.z + Math.cos(a) * 8, w: 2.2, l: 16, ang: a, t: T, then: 'fn', fn() { const q = sim.squad, c = Math.cos(a), s = Math.sin(a); let k = 0; for (let i = 1; i < sim.soldiers.length; i++) { const p = sim.soldiers[i], dx = p.x - e.x, dz = p.z - e.z; if (Math.abs(dx * c - dz * s) < 1.1 && dx * s + dz * c > 0 && dx * s + dz * c < 16) k++; } for (let i = 2; i < 16; i += 3) sim.emit({ e: 'explosion', x: e.x + s * i, z: e.z + c * i, r: 1.4, el: 'feu', big: false }); if (k) sim.lose((k * q.count) / Math.max(1, sim.soldiers.length - 1) * 0.55, 'boss', q.x, q.z); } }); }
