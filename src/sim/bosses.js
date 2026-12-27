// Boss : il porte un nombre, comme une armée, et se bat par manches. Il descend vers vous en attaquant ; vos tirs entament son nombre ;
// au contact, il échange soldat contre soldat un tiers environ de l'armée attendue (davantage à partir de la troisième manche), puis bondit en arrière. La route fait 14 de large, l'armée 5,5 au plus : toute attaque laisse un côté sûr.
import { BOSSES, ENEMIES } from '../data/enemies.js';
import { clamp, hyp, angLerp } from './util.js';
import { PV, nid } from './commun.js';
const TELE = 1.35; // durée d'annonce de base (s)
const MANCHE = [0, 13.5, 12, 10.5]; // durée de la descente vers l'armée, selon la phase
const mordant = (k) => 0.33 * Math.pow(1.5, Math.max(0, k - 1)); // ce que coûte un contact, en part de l'armée attendue à ce niveau : un tiers aux deux premières manches, puis moitié plus à chaque fois. Le combat se dénoue donc en cinq ou six manches, et une armée plus grosse que prévu garde bien plus de monde
const BOUGE = new Set(['charge', 'plonge']); // attaques où le boss se déplace lui-même

export function bossInit(sim, o) {
  const d = BOSSES[o.id], z = o.z, pv = 4 * PV * sim.level.hpBase * sim.hpK, n = Math.max(1, Math.round(o.n * sim.biteK)), hp = n * pv;
  const e = { id: nid(), type: o.id, fam: d.fam, ai: 'boss', x: o.x || 0, z, px: o.x || 0, pz: z, vx: 0, vz: 0, y: d.fly || 0, h: d.h * (o.mini ? 0.75 : 1), hp, maxHp: hp, r: d.r * (o.mini ? 0.8 : 1), spd: 3, force: 0, face: Math.PI, t: 0, cd: 0, elite: true, boss: true, mini: !!o.mini, hit: 0, frozen: 0, stun: 0, slowT: 0, burnT: 0, shield: 0, shieldMax: 0, ghost: false, G: null, group: -1, state: 'attend', riseP: 0, atk: 0, nx: -1, dead: false, passe: false };
  sim.enemies.push(e); sim.bossHome = z;
  sim.boss = { e, id: o.id, nom: d.nom, hp, maxHp: hp, phase: 1, attack: null, attackT: 0, def: d, i: 0, rest: 2.4, n, n0: n, pv, manche: 0, tm: 0, choc: null, cadeau: false, time: 0, rage: 1, lvl: sim.level.world, mini: !!o.mini, add: o.add, E: o.E || Math.max(20, sim.squad.count) };
  sim.bossZ = z - 15;
}
// distance du boss au fil de la manche ; avec une arme courte en main, il part de plus près : on peut toujours le toucher
function home(sim, B) { const q = sim.squad, w = sim.weap(q.cur), loin = w ? clamp(w.range * (sim.buffs.range || 1) - 1.5, Math.max(8, B.e.r + 5), 15) : 15, pres = B.e.r + 0.4, u = clamp((B.tm - 1.5) / (MANCHE[B.phase] - 1.5), 0, 1); return q.z + loin + (pres - loin) * u; }
const zone = (sim, o) => { const z = { id: nid(), r: 0, w: 0, l: 0, k: 0, ttl: 9, el: 'feu', dmgK: 0.35, ...o, dur: o.t }; sim.zones.push(z); return z; };
const bande = (sim, x, w, t, dmgK) => { const q = sim.squad; return zone(sim, { kind: 'couloir', x, z: q.z + 5 - q.len / 2, w, l: q.len + 20, t, dmgK }); };

export function bossStep(sim, dt) {
  const B = sim.boss, e = B.e, q = sim.squad, d = B.def, W = sim.width / 2; if (e.dead) return;
  B.hp = Math.max(0, e.hp); B.n = Math.max(1, Math.ceil(e.hp / B.pv - 1e-6)); const dist = e.z - q.z;
  if (!B.on) { if (dist < 24 || q.blocked) { B.on = true; sim.emit({ e: 'bossarrive', id: B.id, nom: B.nom, mini: B.mini }); } else return; }
  if (B.choc) return affronter(sim, B, e, dt);
  const f = e.hp / e.maxHp, ph = f < 0.25 ? 3 : f < 0.55 ? 2 : 1; if (ph > B.phase) { B.phase = ph; B.rest = 1.4; sim.emit({ e: 'bossphase', n: ph }); if (ph === 3 || B.id === 'empereur') adds(sim, B, 0.8); }
  if (B.id === 'liche') { let n = 0; for (const o of sim.enemies) if (!o.dead && !o.boss) n++; if (n) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.0007 * Math.min(12, n) * dt); }
  // au bout de 75 s le boss s'emporte : il frappe plus vite mais s'expose, le duel se termine donc toujours
  if ((B.time += dt) > 75) { if (B.rage === 1) sim.emit({ e: 'texte', x: e.x, z: e.z, txt: 'Enragé !', color: '#ff5a3c' }); B.rage = 1.15 + (B.time - 75) / 20; }
  const fast = (B.rage > 1 ? 0.88 : 1) * (B.phase === 3 ? 0.78 : B.phase === 2 ? 0.88 : 1) * (sim.diff === 'normal' ? 1 : 0.9), T = TELE * fast; if (e.slowT > 0) dt *= 0.65; e.t += dt;
  if (q.blocked || B.tm > 0) B.tm += dt; if (!B.cadeau && B.tm > 0.6) { B.cadeau = true; gift(sim, B); } // chaque manche commence par un choix : deux portes descendent vers l'armée
  const hz = B.tm > 0 ? home(sim, B) : sim.bossHome; sim.bossHome = hz; if (B.attack && !BOUGE.has(B.attack)) e.z += clamp(hz - e.z, -14 * dt, 14 * dt);
  if (B.tm > MANCHE[B.phase] - 0.2 && !BOUGE.has(B.attack) && dist < e.r + 0.7) { B.attack = null; sim.pull = null; const n = q.count, x = Math.min(B.n, Math.max(1, Math.round(Math.max(n * 0.25, B.E * mordant(B.manche))))); B.choc = { reste: x, taux: x / 1.3, tic: 0 }; e.state = 'attaque'; sim.emit({ e: 'choc', x: e.x, z: e.z - e.r, n: B.n, nous: n, debut: true, id: e.id, boss: true }); return; }
  if (!B.attack) { const fin = B.tm > MANCHE[B.phase] - 3, tx = fin ? q.x : Math.sin(e.t * 0.6) * W * 0.5; e.vx = clamp(tx - e.x, -3.2, 3.2); e.x += e.vx * dt; e.z += clamp(hz - e.z, -14 * dt, 14 * dt); e.face = angLerp(e.face, Math.atan2(q.x - e.x, q.z - e.z), Math.min(1, dt * 5)); e.state = 'marche'; }
  if (B.attack) { B.attackT -= dt; const A = ATT[B.attack]; if (A.step) A.step(sim, B, e, dt, T); if (sim.phase !== 'run' || !sim.boss) return; if (B.attackT <= 0) { if (A.end) A.end(sim, B, e); B.attack = null; B.rest = (B.phase === 3 ? 0.6 : B.phase === 2 ? 1 : 1.4) * (sim.diff === 'cauchemar' ? 0.7 : 1); } return; }
  if ((B.rest -= dt) <= 0 && B.tm < MANCHE[B.phase] - 3.2) { const L = d.attacks; let a = L[B.i++ % L.length]; if (!ATT[a]) a = 'pluie'; B.attack = a; e.state = 'prepare'; B.attackT = ATT[a].start(sim, B, e, T); }
}
// corps à corps : le nombre du boss et celui de l'armée baissent ensemble
function affronter(sim, B, e, dt) {
  const q = sim.squad, C = B.choc, m = Math.min(C.taux * dt, C.reste, e.hp / B.pv); C.reste -= m; e.hp -= m * B.pv; e.hit = 1; e.t += dt; e.x += clamp(q.x - e.x, -4 * dt, 4 * dt); e.state = 'attaque'; if ((C.tic -= dt) <= 0) { C.tic = 0.1; sim.emit({ e: 'choc', x: (e.x + q.x) / 2, z: q.z + 0.4, w: Math.min(e.r + 0.8, q.halfW), n: C.taux, id: e.id, boss: true }); }
  B.n = Math.max(0, Math.ceil(e.hp / B.pv - 1e-6)); sim.lose(m, 'melee'); if (sim.phase !== 'run') return; if (e.hp <= B.pv * 0.01) { e.hp = 0; sim.kill(e, 'percant', true); return; }
  if (C.reste <= 1e-6) { B.choc = null; B.tm = 0.01; B.manche++; if (B.manche === 2) sim.emit({ e: 'texte', x: e.x, z: e.z, txt: 'Il frappe plus fort !', color: '#ff5a3c' }); B.cadeau = false; B.rest = 1.6; sim.emit({ e: 'bossrecul', n: B.n, x: e.x, z: e.z }); }
}
function adds(sim, B, k) { // renforts : deux groupes chiffrés, un de chaque côté du boss
  const q = sim.squad, t = B.add || B.def.add, F = ENEMIES[t].force, n = clamp(Math.round((Math.min(q.count, B.E * 1.3) * 0.14 * k) / F), 2, 160); for (const s of [-1, 1]) sim.horde({ type: t, n: Math.max(1, Math.round(n / 2)), x: s * 3.7, w: 2 }, B.e.z - 1.5);
}
function gift(sim, B) {
  const q = sim.squad, r = sim.rng, n = Math.max(6, Math.round(Math.min(q.count, B.E * 1.3) * 0.2)), z = Math.max(q.z + 12, Math.min(q.z + 30, B.e.z - 2)), vz = -4.4, k = r(), s = r() < 0.5 ? 1 : -1, X = sim.width / 4, w = sim.width / 2 - 0.1, pair = nid();
  if (k < 0.4) { sim.place({ k: 'gate', x: s * X, z, w, op: '+', val: n, vz, pair }); sim.place({ k: 'gate', x: -s * X, z, w, op: 'buff', buff: r.pick(['cadence', 'degats', 'bouclier']), vz, pair }); }
  else if (k < 0.75) { sim.place({ k: 'gate', x: s * X, z, w, op: '+', val: Math.round(n * 1.3), vz, pair }); sim.place({ k: 'gate', x: -s * X, z, w, op: '-', val: Math.round(n * 0.8), vz, pair }); }
  else { sim.place({ k: 'crate', x: s * X, z, n: Math.max(5, Math.round(q.count * 0.3)), vz: -4, content: { t: 'soldats', n: Math.round(n * 2) } }); sim.place({ k: 'gate', x: -s * X, z, w, op: '+', val: Math.max(3, Math.round(n * 0.5)), vz, pair }); }
}
// start -> durée totale de l'attaque
const ATT = {
  couloirs: { start(sim, B, e, T) { // quatre bandes : deux voisines restent toujours libres
    const N = 4, w = sim.width / N, waves = B.phase >= 2 ? 2 : 1, q = sim.squad;
    for (let i = 0; i < waves; i++) sim.after(i * (T + 0.4), () => { if (!sim.boss) return; const m = clamp(Math.floor((q.x + sim.width / 2) / w), 0, N - 1); let p; do p = Math.floor(sim.rng() * (N - 1)); while (p === m || p + 1 === m); for (let k = 0; k < N; k++) if (k !== p && k !== p + 1) bande(sim, -sim.width / 2 + w * (k + 0.5), w * 0.96, T); }); return (T + 0.4) * waves + 0.2; } },
  pluie: { start(sim, B, e, T) { const q = sim.squad, n = 5 + B.phase * 2 + Math.floor(q.len / 6), W = sim.width / 2 - 0.6, s = sim.rng() < 0.5 ? 1 : -1; /* s : le côté qui sera frappé, l'autre reste sûr */ for (let i = 0; i < n; i++) sim.after(i * 0.16, () => { if (!sim.boss) return; const aim = i % 3 === 0 && q.x * s > 1.6, z = q.z + 1.5 - sim.rng() * (q.len + 2), x = aim ? q.x + sim.rng.range(-1, 1) : s * sim.rng.range(1.6, W); zone(sim, { kind: 'alerte', x, z, r: 1.6 + B.phase * 0.12 + Math.min(1, q.len / 24), t: T, dmgK: 0.5 }); }); return n * 0.16 + T; } },
  onde: { start(sim, B, e, T) { // vague de feu avec une brèche : se glisser dedans
    const q = sim.squad, n = B.phase; zone(sim, { kind: 'alerte', x: e.x, z: e.z, r: 2.6, t: T * 0.8, then: 'rien' });
    for (let i = 0; i < n; i++) sim.after(T * 0.8 + i * 1.7, () => { if (!sim.boss) return; const gap = Math.max(3.2, q.halfW * 2 + 1), W = sim.width / 2, c = sim.rng.range(-W + gap / 2, W - gap / 2), a = c - gap / 2 + W, b = W - (c + gap / 2), z = Math.max(e.z - 1, q.z + 13); for (const [x, w] of [[-W + a / 2, a], [W - b / 2, b]]) if (w > 0.3) sim.zones.push({ id: nid(), kind: 'ligne', x, z, w, l: 0.8, r: 0, k: 1, vz: -8.5, dmgK: 0.35 }); sim.zones.push({ id: nid(), kind: 'anneau', x: e.x, z: e.z, r: 1, w: 0, l: 0, k: 0, t: 0.5, dur: 0.5, then: 'rien' }); }); return T * 0.8 + n * 1.7 + 1.2; } },
  charge: { start(sim, B, e, T) { const q = sim.squad; B.cx = q.x; B.cs = 0; B.ct = T; zone(sim, { kind: 'couloir', x: q.x, z: q.z + 6, w: e.r * 2 + 0.6, l: 26, t: T, then: 'rien' }); return T + 2.1; },
    step(sim, B, e, dt) { const q = sim.squad; if (B.cs === 0) { e.state = 'prepare'; e.x += (B.cx - e.x) * Math.min(1, dt * 5); if ((B.ct -= dt) <= 0) { B.cs = 1; B.ct = 0.8; } } else if (B.cs === 1) { e.state = 'charge'; e.z = Math.max(q.z - Math.min(6, q.len * 0.6), e.z - 27 * dt); if (!B.hitQ && sim.dansArmee(e.x, e.z, e.r)) { if (sim.hitSquad(e.x, e.z, e.r + 1.2, Math.max(4, q.count * 0.22), 'boss')) B.hitQ = true; } if ((B.ct -= dt) <= 0) { B.cs = 2; B.hitQ = false; } } else { e.state = 'marche'; e.z += (sim.bossHome - e.z) * Math.min(1, dt * 3.5); } } },
  eventail: { start(sim, B, e, T) { // la brèche est fixe dès la première salve : un côté entier reste libre
    const n = 2 + B.phase, q = sim.squad, s0 = q.x > 0.3 ? -1 : q.x < -0.3 ? 1 : sim.rng() < 0.5 ? 1 : -1, sx = s0 * sim.width / 4;
    for (let i = 0; i < n; i++) sim.after(T * 0.6 + i * 0.6, () => { if (!sim.boss) return; const m = 7 + B.phase * 2, W = sim.width / 2; for (let k = 0; k < m; k++) { const x = -W + ((k + (i % 2 ? 0.5 : 0.1)) / m) * sim.width; if (Math.abs(x - sx) < q.halfW + 0.7) continue; const dx = x - e.x, dz = q.z - e.z, l = hyp(dx, dz) || 1; sim.eshots.push({ id: nid(), x: e.x, z: e.z, px: e.x, pz: e.z, y: 1, r: 0.3, type: B.id === 'sylve' ? 'epine' : 'boule', vx: (dx / l) * 11, vz: (dz / l) * 11, life: 3.2, dmg: Math.max(1, q.count * 0.016), aoe: 0, boss: true }); } }); return T * 0.6 + n * 0.6 + 0.6; } },
  balayage: { start(sim, B, e, T) { // une moitié entière de la route, l'autre reste libre
    const q = sim.squad, n = B.phase >= 2 ? 2 : 1, side = q.x > 0 ? 1 : -1, w = sim.width / 2; for (let i = 0; i < n; i++) sim.after(i * (T + 0.65), () => { if (sim.boss) bande(sim, (i ? -side : side) * (w / 2), w - 0.1, T * 1.15); }); return (T + 0.65) * n + 0.4; } },
  invoque: { start(sim, B, e, T) { sim.after(T * 0.5, () => { if (sim.boss) adds(sim, B, 1); }); return T * 0.5 + 1.2; } },
  bouclier: { start(sim, B, e) { e.shield = e.shieldMax = e.maxHp * 0.09; sim.emit({ e: 'texte', x: e.x, z: e.z, txt: 'Bouclier !', color: '#7fe3ff' }); return 1; } },
  aspire: { start(sim, B, e, T) { const x = (sim.squad.x > 0 ? 1 : -1) * sim.width / 4; sim.pull = { x, k: 2.4 }; for (let i = 0; i < 3; i++) sim.after(0.7 + i * 0.75, () => { if (sim.boss) zone(sim, { kind: 'alerte', x, z: sim.squad.z - i * Math.min(4, sim.squad.len / 3), r: 2.4, t: T * 0.8, dmgK: 0.5 }); }); return 3.4; }, end(sim) { sim.pull = null; } },
  gel: { start(sim, B, e, T) { const q = sim.squad; zone(sim, { kind: 'alerte', x: q.x, z: q.z, r: 2.5, t: T, then: 'gel', el: 'givre' }); sim.after(T + 0.6, () => { if (sim.boss) zone(sim, { kind: 'alerte', x: q.x, z: q.z - 1, r: 2.3, t: T * 1.1, dmgK: 0.5 }); }); return T * 2 + 1; } },
  mur: { start(sim) { // deux barils roulent : l'un pèse trois fois l'autre
    const q = sim.squad, s = sim.rng() < 0.5 ? 1 : -1; for (const [c, k] of [[s, 0.5], [-s, 0.16]]) sim.place({ k: 'crate', x: c * sim.width / 4, z: q.z + 26, hw: 3, n: Math.max(4, Math.round(q.count * k)), vz: -5, content: { t: 'or', n: 8 } }); return 1.4; } },
  plonge: { start(sim, B, e, T) { e.state = 'plonge'; e.y = -3; B.pz = zone(sim, { kind: 'alerte', x: sim.squad.x, z: sim.squad.z, r: 2.6, t: 1.5 + T, track: 3.4, dmgK: 0.55 }); return 1.5 + T + 1.6; }, step(sim, B, e, dt) { if (B.attackT > 1.6) { e.state = 'plonge'; e.y = -3; e.x = B.pz.x; e.z = B.pz.z; } else if (B.attackT > 0.6) { e.state = 'attaque'; e.y = Math.min(0, e.y + dt * 14); } else { e.y = 0; e.state = 'marche'; e.z += (sim.bossHome - e.z) * Math.min(1, dt * 6); } }, end(sim, B, e) { e.y = 0; } },
};
