// Les foules : l'armée bleue, les groupes rouges et gris, la horde qui poursuit, les coureurs du duel. Une figurine par unité comptée, un nombre au-dessus de chaque groupe.
// Trois modèles par figurine (complet, moyen, simple) choisis selon la taille de la foule à l'image : le nombre dessiné ne baisse jamais.
import * as THREE from 'three';
import { T, D, PAL } from './fx.js';
import { bendVec } from './bend.js';
import { CHEVRONS } from './labels.js';
import { buildSoldier, buildEnemy, allegeable } from './models/units.js';
import { ENEMIES } from '../data/enemies.js';
import { WEAPONS } from '../data/weapons.js';
import { makeRng } from '../core/rng.js';
import { nouvelleForme } from '../sim/foule.js';
import { composer } from '../sim/compo.js';
import { Ennemis } from '../sim/ennemis.js';
import { sin, cos, abs, min, max, sqrt, floor, round, PI, clamp, smooth, damp, rnd, PLUS, MOINS, ROUGE, TEINTE, PAS, E, lin } from './commun.js';

const SEUIL = [150, 500], RETOUR = [130, 450]; // passage au modèle plus léger, et retour (l'écart évite un va-et-vient)
const NC = 220, DC = 13; // corps qui volent
const NB = 9; // points de la ligne de front
const NF = 90; // segments d'éclair au plus
const NV = 72; // coureurs du duel
const PRES = 5.5; // profondeur des premiers rangs de la horde, toujours dessinés avec le modèle complet
const OR_ = 0.618; // décalage de phase d'une figurine à l'autre

export function creerFoule(R) {
  const { fx, lab, S, putU, get, lots, mk, lot, geo, pivoter, secouer, camera } = R;
  const qs = { shown: -1, target: 0, pop: 0, flash: 0, good: true, vif: 0, x: 0, y: 1.6, z: 0, recul: 0, loss: 0, lossT: 0, lx: 0, lz: 0, gold: 0, goldT: 0, gx: 0, gz: 0 };
  const recoil = new Float32Array(64), _v = new THREE.Vector3();
  let tirI = 0, dome = 0, domeHit = 0, joie = 0, course = 0, tEnnemi = 0, echA = 1, image = 0;

  // ---------------------------------------------------------------- teintes
  // Les figurines gardent leur couleur franche quelle que soit l'heure : ce que la lumière du monde retire au rouge, au vert ou au bleu (soleil orangé, nuit bleue) est rendu à la teinte, composante par composante.
  const BASE = [0.94, 1, 1.07].map((k) => lin('#3b85ff').map((v) => v * k)), CIEL = lin('#a5e4ff'), GRISE = lin('#b4bfcd'), DOREE = lin('#ffd98a'), PERDU = lin('#8d5a66'), SANG = lin('#ff4038');
  const BL = BASE.map((c) => c.slice()), teintes = new Map(), tl = [0, 0, 0], gr = [0, 0, 0], ch = [0, 0, 0], or = [0, 0, 0], sg = [0, 0, 0];
  const PLEIN = [0.92, 0.9, 0.9], gain = [0, 0, 0]; // lumière reçue de jour, qui sert de référence ; correction en cours
  const lineaire = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  function eclairage() {
    const U = fx.uniforms, s = U.uSunC.value, a = U.uAmb.value, h = 0.75 * max(0.4, U.uSun.value.y); let change = false;
    for (let j = 0; j < 3; j++) { // soleil et ciel, tels que les reçoit une figurine vue de haut
      const l = h * lineaire(s.getComponent(j)) + 0.8 * lineaire(a.getComponent(j) / 0.85), k = clamp(Math.pow(PLEIN[j] / max(0.1, l), 0.9), 0.9, 2.2);
      if (abs(k - gain[j]) > 0.01) { gain[j] = k; change = true; }
    }
    if (!change) return;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) BL[i][j] = BASE[i][j] * gain[j];
    for (let j = 0; j < 3; j++) { gr[j] = GRISE[j] * gain[j]; ch[j] = CIEL[j] * gain[j]; or[j] = DOREE[j] * gain[j]; sg[j] = SANG[j] * gain[j] * 0.7; }
    teintes.clear();
  }
  const teinte = (type) => { let c = teintes.get(type); if (!c) { c = (TEINTE[type] || ROUGE).map((v, j) => (v * 0.94 + 0.022) * gain[j]); teintes.set(type, c); } return c; };

  // ---------------------------------------------------------------- lots par niveau de détail
  const mkSoldat = (cle) => { const [id, d] = cle.split(':'); return lot(pivoter(geo('s:' + cle, () => buildSoldier(id === 'nu' ? null : id, +d))), false, 2300, +d < 2); };
  const mkEnnemi = (cle) => { const [id, d] = cle.split(':'); return lot(pivoter(geo('e:' + cle, () => buildEnemy(id, +d))), false, id === 'fantassin' ? 2300 : 1300, +d < 2); };
  const lotSoldat = (id, d) => (d ? get(lots.soldats, id + ':' + d, mkSoldat) : get(lots.soldats, id, mk.soldat));
  const parType = new Map();
  function lotsEnnemi(type) { // les trois lots d'un type, créés au premier besoin
    let L = parType.get(type);
    if (!L) { const b = get(lots.ennemis, type, mk.ennemi), leger = allegeable(type); L = [b, leger ? get(lots.ennemis, type + ':1', mkEnnemi) : b, leger ? get(lots.ennemis, type + ':2', mkEnnemi) : b]; parType.set(type, L); }
    return L;
  }
  // À appeler au chargement du niveau : tous les lots y sont créés, aucun à-coup en jeu quand la foule grossit.
  function prechauffer(level) {
    const armes = new Set(['nu']);
    for (const e of level.entities || []) if (e.k === 'crate' && e.content && e.content.t === 'arme' && WEAPONS[e.content.id]) armes.add(e.content.id);
    for (const id of armes) for (let d = 0; d < 3; d++) lotSoldat(id, d);
    for (const id of ['fantassin', ...((level.intel && level.intel.enemies) || [])]) if (ENEMIES[id]) lotsEnnemi(id);
  }
  const niveau = (n, d) => { const v = n > SEUIL[1] ? 2 : n > SEUIL[0] ? 1 : 0; return v < d && n > RETOUR[d - 1] ? d : v; };
  let dB = 0, dR = 0, arme = 'nu', armePrete = '';
  function choisirDetail(sim, z0, z1) {
    const A = sim.soldiers.length + sim.neutrals.length, L = sim.enemies, q = sim.squad; let r = sim.chaser ? sim.chaser.n : 0;
    for (let i = 0; i < L.length; i++) if (L[i].z > z0 && L[i].z < z1) r++;
    const t = (A + r) * 0.6; dB = niveau(max(A, t), dB); dR = niveau(max(r, t), dR);
    const w = q.weapons[q.cur]; arme = w ? w.id : 'nu'; if (arme !== armePrete) { armePrete = arme; for (let d = 0; d < 3; d++) lotSoldat(arme, d); }
  }

  // ---------------------------------------------------------------- ombres
  const ombre = (x, z, r, a = 0.7) => fx.decal(D.OMBRE, x, z, r * 2.4, r * 2.2, 0, E.noir, a);
  // Une ombre douce sous une troupe serrée, un peu décalée à l'opposé du soleil. prof : longueur du paquet, vers -dir.
  function ombrePaquet(x, z, l, prof, dir, a) {
    const s = fx.uniforms.uSun.value, k = 0.45 / max(0.3, s.y);
    fx.decal(D.OMBRE, x - s.x * k, z - dir * prof * 0.5 + s.z * k, (l + 0.55) * 2.5, prof * 1.25 + 1.6, 0, E.noir, a);
  }
  function ombreColonne(sim, sz) {
    const q = sim.squad, n = max(1, round(q.len / 3.2)), pas = q.len / n;
    for (let i = 0; i < n; i++) { const z = sz - q.dir * pas * i; ombrePaquet(n > 1 ? sim.lateral(z - q.dir * pas * 0.5) : q.x, z, q.halfW, pas * (n > 1 ? 1.35 : 1), q.dir, n > 1 ? 0.72 : 0.95); }
  }

  // ---------------------------------------------------------------- corps qui volent
  const CB = new Array(NC).fill(null), CC = new Array(NC).fill(ROUGE), V = new Float32Array(NC * DC);
  let ci = 0;
  function cadavre(b, x, y, z, vx, vy, vz, s, c, vie = 1.35) {
    const o = ci * DC;
    CB[ci] = b; CC[ci] = c;
    V[o] = x; V[o + 1] = y; V[o + 2] = z; V[o + 3] = vx; V[o + 4] = vy; V[o + 5] = vz; V[o + 6] = Math.random() * 6.28; V[o + 7] = 0.01; V[o + 8] = (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 9); V[o + 9] = 0; V[o + 10] = s; V[o + 11] = 0; V[o + 12] = vie;
    ci = (ci + 1) % NC;
  }
  function dessineCadavres(dt) {
    for (let i = 0; i < NC; i++) {
      const b = CB[i];
      if (!b) continue;
      const o = i * DC, t = (V[o + 9] += dt), vie = V[o + 12];
      if (t > vie) { CB[i] = null; continue; }
      if (!V[o + 11]) {
        V[o + 4] -= 19 * dt;
        V[o] += V[o + 3] * dt;
        V[o + 1] += V[o + 4] * dt;
        V[o + 2] += V[o + 5] * dt;
        V[o + 7] += V[o + 8] * dt;
        if (V[o + 1] < 0 && V[o + 4] < 0) { V[o + 1] = 0; V[o + 11] = 1; V[o + 8] = round((V[o + 7] - PI / 2) / PI) * PI + PI / 2; } // il retombe à plat, sur le dos ou sur le ventre
      } else V[o + 7] = damp(V[o + 7], V[o + 8], 16, dt);
      const k = smooth(vie * 0.6, vie, t);
      putU(b, V[o], V[o + 1] - k * 0.7 * b.h * V[o + 10], V[o + 2], V[o + 10], V[o + 6], 1.3, 0.8, 0, CC[i], max(0, 0.55 - t * 5), 0, 0, 0, V[o + 7]);
    }
  }

  // ---------------------------------------------------------------- armée bleue
  function dessineEscouade(sim, dt) {
    const q = sim.squad, L = sim.soldiers, n = L.length, b = lotSoldat(arme, dB), gagne = sim.phase === 'gagne', A = R.A, tps = R.time * 12.5, neuf = sim.time > 0.5;
    joie = damp(joie, gagne ? 1 : 0, 6, dt);
    course = damp(course, sim.phase === 'run' || gagne ? clamp(Math.hypot(q.x - q.px, q.z - q.pz) * 20, 0, 1) : 0, 9, dt);
    echA = abs(echA - q.ech) < 0.002 ? q.ech : damp(echA, q.ech, 5, dt); // les figurines rapetissent en douceur quand la troupe grandit
    const tour = joie * (PI - R.cam.yaw), pas = gagne ? 0.3 : course, detache = dB === 0;
    for (let i = 0; i < n; i++) {
      const s = L[i], x = s.px + (s.x - s.px) * A, z = s.pz + (s.z - s.pz) * A, h = (s.id * OR_) % 1;
      let y = 0, sc = echA * (0.965 + h * 0.07), fl = 0, c = BL[floor(h * 47) % 3];
      if (s.lum > 0) {
        const u = s.lum, age = u + s.t * 2.2;
        if (age > 1.42 && age < 1.46) { for (let j = 0; j < 3; j++) tl[j] = gr[j] + (c[j] - gr[j]) * smooth(0.15, 0.85, 1 - u); fl = 0.5 * sin(PI * u) * u; y = 0.3 * sin(PI * min(1, (1 - u) * 1.6)); } // recrue grise qui bleuit en rejoignant les rangs
        else if (s.ton === 3) { const k = u * u; for (let j = 0; j < 3; j++) tl[j] = c[j] + (sg[j] - c[j]) * k * 0.55; }
        else { const l = s.ton === 2 ? or : ch, k = u * u * (s.t < 0.5 ? 0.95 : 0.5); for (let j = 0; j < 3; j++) tl[j] = c[j] + (l[j] - c[j]) * k; fl = k * 0.42; }
        c = tl;
      }
      if (s.t < 0.34 && neuf && s.t + 0.2 < s.lum * 5) { const k = s.t / 0.34, a = sin(k * PI); y = max(y, a * 0.62 * echA); sc *= 0.3 + 0.7 * k + 0.34 * a; } // il jaillit : bond, puis il se tasse à sa taille
      if (gagne) y = max(0, sin(R.time * 8 + h * 6.28)) * 0.55;
      putU(b, x, y, z, sc, s.face + tour, tps + h * 6.28, pas, i < 64 ? recoil[i] : gagne ? -0.8 : 0, c, fl);
      if (detache) ombre(x, z, 0.36 * echA);
    }
    for (let i = 0; i < 64; i++) if (recoil[i] > 0) recoil[i] = max(0, recoil[i] - dt * 7);
    const sx = q.px + (q.x - q.px) * A, sz = q.pz + (q.z - q.pz) * A;
    if (!detache && n) ombreColonne(sim, sz);
    dome = damp(dome, q.shield > 0 && n ? 0.2 : 0, 8, dt);
    domeHit = damp(domeHit, 0, 6, dt);
    if (dome > 0.01) fx.dome(0, sx, 0, sz - q.halfL * q.dir, q.halfW + 0.75, 1.25 + 0.05 * q.len, q.halfL + 0.85, E.bleu, dome, domeHit * 0.5);
    dessineFront(sim, dt);
    nombreArmee(sim, sx, sz, dt);
  }

  // ---------------------------------------------------------------- le nombre de l'armée
  const mult = { on: false, avant: 0, debut: 0, fin: 0, k: 0 }; // franchissement d'une porte qui multiplie : grand total, double chevron, ancien effectif
  // Distance entre le premier rang et ce qui arrive droit devant (groupe, baril, porte de forteresse, boss) : le nombre recule au-dessus des siens pour ne jamais se poser sur l'adversaire.
  function devant(sim, sx, sz) {
    const q = sim.squad, d = q.dir; let m = 99;
    for (const g of sim.groups.values()) if (g.color !== 'gris' && g.n > 0 && !g.passe && abs(g.x - sx) < (g.l || 1) + q.halfW + 0.8) { const e = (g.z - sz) * d; if (e > -3) m = min(m, e); }
    for (const c of sim.crates) if (!c.dead && abs(c.x - sx) < c.hw + q.halfW) { const e = (c.z - sz) * d - c.r; if (e > -2.6) m = min(m, e); }
    if (!mult.on) for (const g of sim.gates) if (!g.dead && g.x * sx > 0) { const e = (g.z - sz) * d; if (e > 0.2) m = min(m, e + 1.6); } // sa valeur est écrite sur le panneau
    for (const b of sim.barricades) if (!b.dead) m = min(m, max(0, b.z - sz - 1));
    if (sim.boss && sim.boss.on) { const e = sim.boss.e; if (abs(e.x - sx) < e.r + q.halfW + 1) m = min(m, max(0, (e.z - sz) * d - e.r)); }
    return m;
  }
  function nombreArmee(sim, sx, sz, dt) {
    const q = sim.squad, n = sim.soldiers.length;
    if (q.count !== qs.target) { qs.good = q.count > qs.target; if (qs.shown < 0) qs.shown = q.count; else qs.vif = 0.16; qs.target = q.count; }
    qs.vif = max(0, qs.vif - dt);
    qs.shown = q.count; // toujours le nombre exact : il monte et descend au rythme des soldats eux-mêmes
    const change = qs.vif > 0, melee = q.choc > 0.3;
    if (mult.on && (sim.time > mult.fin + 0.75 || sim.time < mult.debut)) mult.on = false;
    let tenue = 0.45; for (const g of sim.gates) if (!g.dead && g.x * sx > 0) { const e = (g.z - sz) * q.dir; if (e > 0.2 && e < 9.5) tenue = 0.1; } // une autre porte suit : la pile se replie plus tôt, on lit ce que donne la suivante
    const etage = mult.on && q.count > mult.avant && sim.time < mult.fin + tenue && !melee;
    mult.k = damp(mult.k, etage ? 1 : 0, etage ? 14 : 9, dt);
    qs.pop = damp(qs.pop, change ? (qs.good ? 0.34 : 0.05) : melee ? 0.12 : 0, change ? 13 : 6, dt);
    qs.flash = change ? 1 : max(0, qs.flash - dt * 4);
    qs.recul = damp(qs.recul, 3 * (1 - smooth(1.2, 6.5, devant(sim, sx, sz))), 9, dt);
    qs.x = sx;
    qs.y = 1.6;
    qs.z = sz + (0.5 - qs.recul) * q.dir;
    if (!n) return;
    const taille = (2.5 + min(0.6, n / 1500)) * (1 + qs.pop), px = 82 * (1 + qs.pop), k = mult.k, monte = qs.good && (qs.flash > 0.25 || k > 0.3);
    const haut = k * (0.42 + 1.2 * (1 - smooth(2.5, 7, q.len))); // petite troupe : toute la pile passe au-dessus des têtes, on voit les soldats se multiplier
    lab.num(qs.x, qs.y, qs.z, round(qs.shown), 0, taille, monte ? S.montee : qs.flash > 0.3 && !qs.good && !melee ? S.touchee : S.escouade, 1, 60, px, 40, 0, haut);
    if (k > 0.03) { // « 150 ⌃ 50 » : le total grimpe, l'ancien effectif reste dessous
      const glisse = 0.1 * abs(sin((sim.time - mult.debut) * 7));
      lab.text(qs.x, qs.y, qs.z, CHEVRONS, taille * 0.62 * k, S.chevron, k, 60, px * 0.62, 0, 0, (haut - 0.62) / 0.62 + glisse);
      lab.num(qs.x, qs.y, qs.z, mult.avant, 0, taille * 0.6 * k, S.ancien, k, 60, px * 0.6, 0, 0, (haut - 1.14) / 0.6);
    }
  }

  // ---------------------------------------------------------------- ennemis (tous sauf le boss, dessiné par renderer.js)
  // De loin, une horde est dessinée un peu plus près qu'elle n'est : on voit ses rangs au bas de l'écran. L'écart s'annule à mesure qu'elle approche.
  const bascule = { g: null, q: null, d: 1, e: 0, t: 0 }; // à la volte-face, le vrai groupe part de la place où la horde était dessinée
  const RELEVE = 0.45; // durée pendant laquelle on dessine encore la horde elle-même : le vrai groupe, tiré à part, la remplace quand la caméra regarde ailleurs
  function basculer(sim) {
    const g = sim.finaleG, q = sim.squad; bascule.g = g; bascule.q = q; bascule.t = 0; bascule.d = max(1, abs(q.z - g.z) - 3); bascule.e = max(0, H.zv - g.z); g.ev = H.ech; g.av = 1;
    for (const m of g.M) m.pres = (g.z - m.z) * (g.dir || 1) < PRES;
  }
  const decalage = (g) => (bascule.g === g ? bascule.e * clamp((abs(bascule.q.z - g.z) - 3) / bascule.d, 0, 1) : 0);
  function dessineEnnemis(sim, dt, z0, z1) {
    const L = sim.enemies, A = R.A, fete = sim.phase === 'perdu', off = bascule.g ? decalage(bascule.g) : 0, detache = dR === 0;
    tEnnemi += dt * (sim.timeScale === undefined ? 1 : sim.timeScale);
    let type = '', b = null, b0 = null, c = null, p = 12, G = null, ech = 1;
    for (let i = 0; i < L.length; i++) {
      const e = L[i], g = e.G; let z = e.pz + (e.z - e.pz) * A;
      if (g && g === bascule.g) { if (bascule.t < RELEVE) continue; z += off; }
      if (e.boss || z < z0 || z > z1) continue;
      if (e.type !== type) { type = e.type; b0 = lotsEnnemi(type)[0]; b = lotsEnnemi(type)[dR]; c = teinte(type); p = PAS[type] || 12; }
      if (g !== G) { G = g; if (g) { g.ev = g.ev ? damp(g.ev, g.ech, 5, dt) : g.ech; ech = g.ev; } }
      const x = e.px + (e.x - e.px) * A, h = (e.id * OR_) % 1, fr = e.frozen > 0 ? 1 : 0, dx = e.x - e.px, dz = e.z - e.pz, v = sqrt(dx * dx + dz * dz) * 60;
      let y = e.y || 0;
      if (y > 0) y += sin(R.time * 3 + h * 6) * 0.14;
      if (fete) y += max(0, sin(R.time * 8 + h * 6.28)) * 0.45;
      const sc = (g && e.r <= 0.5 ? ech : 1) * (0.96 + h * 0.08);
      putU(e.pres ? b0 : b, x, y, z, sc, e.face, fr ? h * 6 : tEnnemi * p + h * 6.28, fr ? 0 : clamp(v / 2.2, 0, 1), e.state === 'attaque' || fete ? -abs(sin(R.time * 8 + h * 6)) : 0, c, clamp(e.hit || 0, 0, 1) * 0.45, fr || (e.slowT > 0 ? 0.35 : 0), e.ghost ? 0.62 : e.passe ? 0.5 : 0, e.burnT > 0 ? 0.8 : 0);
      if (detache || e.r > 0.5 || !g || e.y > 0) ombre(x, z, e.r * sc);
    }
  }

  // ---------------------------------------------------------------- nombres des groupes, recrues grises
  const suivis = new Map(); // groupes rouges vus à l'image précédente : on fête ceux qui viennent d'être vidés
  const emportes = new Set(); // groupes gris raflés par l'armée rivale
  function dessineGroupes(sim, z0, z1) {
    const A = R.A, q = sim.squad, fin = sim.phase === 'perdu'; image++;
    if (!sim.chaser && sim.finaleG && H.sim === sim && !bascule.g) basculer(sim); // dès la première image : aucun saut
    eclairage(); choisirDetail(sim, z0, z1); etincelles = 0;
    for (const g of sim.groups.values()) {
      const gris = g.color === 'gris', off = decalage(g), gz = g.pz + (g.z - g.pz) * A + off, gx = g.px + (g.x - g.px) * A, dos = (g.dir || -1) > 0 ? -1 : 1, prof = dos * g.len;
      if (max(gz, gz + prof) < z0 || min(gz, gz + prof) > z1 || emportes.has(g.id)) continue;
      if (gris ? dB : dR) ombrePaquet(gx, gz, g.l, g.len, -dos, g.passe ? 0.4 : 0.95);
      if (!gris) { let s = suivis.get(g.id); if (!s) { s = { x: 0, z: 0, n0: g.n0, l: 1, choc: false, passe: false, f: 0 }; suivis.set(g.id, s); } s.x = gx; s.z = gz + dos * min(g.len * 0.5, 1); s.l = g.l; s.choc = s.choc || g.etat === 'choc'; s.passe = g.passe; s.finale = g.finale; s.f = image; }
      if (!g.label || !(g.n >= 0.5) || fin) continue;
      const choc = g.etat === 'choc', nv = (g.nv = g.nv === undefined || abs(g.nv - g.n) < 1 ? g.n : damp(g.nv, g.n, 18, R.dt)), bat = nv - g.n > 0.6 ? 0.08 : 0;
      g.av = damp(g.av || 0, choc ? 1 : 0, 10, R.dt);
      // posé vers l'arrière du groupe, au-dessus des têtes ; au contact il recule un peu plus : les deux nombres se font face de part et d'autre du front
      const t = gris ? 1.75 : (1.85 + (g.finale ? 0.45 : 0) + min(0.65, g.n0 / 420)) * (1 + 0.28 * g.av + bat), pz = gz + dos * (min(g.len * 0.55, 2.4) + 0.5 * g.av);
      lab.num(gx, 1.5, pz, round(nv), gris ? PLUS : 0, t, gris ? S.gris : S.rouge, 1, choc ? 40 : 7, gris ? 52 : 60 + 18 * g.av, g.z - q.z > 0 || g.dir > 0 ? 30 : 0);
    }
    for (const [id, s] of suivis) if (s.f !== image) { if (!s.passe && s.choc) vide(s); suivis.delete(id); }
    const b = lotSoldat('nu', dB), N = sim.neutrals;
    for (let i = 0; i < N.length; i++) {
      const n = N[i], z = n.pz + (n.z - n.pz) * A, h = (n.id * OR_) % 1;
      if (z < z0 || z > z1 || emportes.has(n.group)) continue;
      putU(b, n.x, max(0, sin(R.time * 5 + h * 6.28)) * 0.1, z, 0.95, PI + (h - 0.5) * 0.9, 0, 0, 0, gr, 0);
      if (!dB) ombre(n.x, z, 0.34);
    }
    dessineCoureurs(sim, R.dt);
  }
  // Un groupe rouge vient de tomber jusqu'au dernier : petite récompense, à la mesure de ce qu'il valait.
  function vide(s) {
    const k = clamp(sqrt(s.n0) / 9, 0.6, 2), b = lotsEnnemi('fantassin')[dR], c = teinte('fantassin');
    fx.ring(s.x, s.z, 1, 5 + 4 * k, E.orV, 0.9, 0.45);
    fx.part(s.x, 1, s.z, 0, 0, 0, 0.3, 2 * k, 4.4 * k, T.ETOILE, E.blanc, 0.95, true, 0, 0, 0, 2);
    fx.part(s.x, 1, s.z, 0, 0, 0, 0.18, 2.6 * k, 4 * k, T.LUEUR, E.orV, 0.7, true);
    for (let i = 0; i < 6 + 5 * k; i++) { const a = Math.random() * 6.28, v = 3 + Math.random() * 5; cadavre(b, s.x + sin(a) * s.l * 0.5, 0.3, s.z + cos(a) * 0.6, sin(a) * v, 5 + Math.random() * 4, cos(a) * v + 2, 0.9, c, 1.1); }
    for (let i = 0; i < 12 * k * fx.budget; i++) fx.debris(s.x + rnd(s.l * 0.7), 0.6, s.z + rnd(0.8), rnd(6), 4 + Math.random() * 6, rnd(5), 0.13, 1.4, i % 3 ? E.rougeV : E.or, 0.35);
    for (let i = 0; i < 7; i++) fx.part(s.x + rnd(s.l), 0.6 + Math.random(), s.z + rnd(1), 0, 2 + Math.random() * 2, 0, 0.6, 0.55, 0.1, T.SCINTILLE, E.orV, 1, true, 0, 0, 0, 0, 0, Math.random() * 0.2);
    qs.pop = max(qs.pop, 0.3);
    secouer(s.finale ? 0.7 : 0.18 + 0.12 * k);
  }

  // ---------------------------------------------------------------- la horde qui poursuit : même composition et mêmes rangs que le groupe qu'on affrontera
  const H = { sim: null, n: -1, M: [], F: nouvelleForme(), x: 0, z: 0, dir: 1, hw: 5.2, len: 1, l: 1, ech: 1, bat: 0, av: 0, zv: 0 };
  function formerHorde(sim, c) {
    if (H.sim !== sim) {
      H.sim = sim; H.M.length = 0; H.bat = 0; H.av = 0.55 * max(0, c.room - 3); const rng = makeRng(sim.level.seed), devant = { brute: -2, golem: -2, bouclier: -1, chevalier: 0, archer: 6, drake: 6, mage: 7, chaman: 7, necro: 7 }, comp = composer(c.n, c.mix || [['fantassin', 1]], rng).sort((a, b) => (devant[a[0]] ?? 1) - (devant[b[0]] ?? 1));
      for (const [type, k] of comp) for (let i = 0; i < k; i++) H.M.push({ type, r: ENEMIES[type].r, force: ENEMIES[type].force, y: ENEMIES[type].fly || 0, id: H.M.length, x: 0, z: 0, fx: 0, fd: 0, jx: rng.range(-0.14, 0.14), jz: rng.range(-0.18, 0.18), o: 0 });
      Ennemis.prototype.placer.call({ rng }, H, true); H.n = c.n; return;
    }
    let k = H.n - c.n; H.n = c.n; H.bat = 1; // elle a mordu, ou une bombe l'a frappée : ses premiers rangs tombent
    for (let i = 0; i < H.M.length && k >= H.M[i].force && H.M.length > 1; ) { const m = H.M[i]; k -= m.force; if (i < 40) cadavre(lotsEnnemi(m.type)[dR], m.x, 0.2, H.zv + m.z, rnd(3), 4 + Math.random() * 3, 1 + rnd(3), H.ech, teinte(m.type)); H.M.splice(i, 1); }
    Ennemis.prototype.placer.call({ rng: null }, H, false);
  }
  function dessineChaser(sim, dt) {
    const c = sim.chaser, g = c ? null : bascule.g;
    if (!c && (!g || (bascule.t += dt) >= RELEVE)) return;
    if (c && (H.sim !== sim || H.n !== c.n)) formerHorde(sim, c);
    if (c) H.av = damp(H.av, 0.55 * max(0, c.room - 3), 4, dt);
    const zf = (H.zv = c ? c.pz + (c.z - c.pz) * R.A + H.av : g.pz + (g.z - g.pz) * R.A + decalage(g)), k = 1 - Math.exp(-6 * dt), M = H.M, tps = R.time;
    let type = '', b = null, b0 = null, t = null, p = 12;
    for (let i = 0; i < M.length; i++) { // ses premiers rangs courent au ras de l'écran : modèle complet, quelle que soit la taille de la horde
      const m = M[i], h = (m.id * OR_) % 1; m.x += (m.fx - m.x) * k; m.z += (-m.fd - m.z) * k;
      if (m.type !== type) { type = m.type; b0 = lotsEnnemi(type)[0]; b = lotsEnnemi(type)[dR]; t = teinte(type); p = PAS[type] || 13; }
      putU(m.z > -PRES ? b0 : b, m.x, m.y, zf + m.z, (m.r > 0.5 ? 1 : H.ech) * (0.96 + h * 0.08), 0, tps * p + h * 6.28, 1, 0, t, 0);
    }
    if (!c) return; // l'ombre et le nombre sont déjà ceux du groupe
    ombrePaquet(0, zf, H.l, H.len, 1, 0.95);
    H.bat = damp(H.bat, 0, 5, dt);
    // le nombre et son double chevron mènent la charge ; ils restent dans l'image même si la horde passe sous le bord
    let z = zf - 2.1; for (let i = 0; i < 14; i++) { const e = -0.38 - hauteur(0, 1.6, z); if (e <= 0.004) break; z += min(e * 14, 3); }
    const taille = (2.9 + min(0.6, c.n / 900)) * (1 + 0.2 * H.bat + 0.03 * sin(tps * 7)), u = (tps * 1.6) % 1;
    lab.num(0, 1.6, z, c.n, 0, taille, S.horde, 1, 60, 96 * (1 + 0.2 * H.bat), 44);
    lab.text(0, 1.6, z, CHEVRONS, taille * 0.95, S.horde, 1 - smooth(0.75, 1, u) * 0.5, 60, 90, 0, 0, 0.86 + 0.16 * u);
  }
  const hauteur = (x, y, z) => { bendVec(_v.set(x, y, -z)); return _v.project(camera).y; }; // hauteur à l'écran, de -1 (bas) à 1

  // ---------------------------------------------------------------- duel : l'armée rivale prend la voie refusée
  const VX = new Float32Array(NV), VZ = new Float32Array(NV), VT = new Float32Array(NV), VC = new Float32Array(NV), VB = new Float32Array(NV), VH = new Float32Array(NV);
  const rafle = { on: false, t: 0, n: 0, d: 0, cote: 1, z: 0, porte: null, passe: false, vu: 0, bat: 0 };
  function coureur(x, z, attente, cible) { if (rafle.n >= NV) return; const i = rafle.n++; VX[i] = x; VZ[i] = z; VT[i] = -attente; VC[i] = cible; VB[i] = 0; VH[i] = Math.random(); }
  function lancerRafle(sim, e) {
    const c = e.cote === 'D' ? 1 : -1, q = sim.squad, n = clamp(round(7 + abs(e.d) / 6), 9, 16);
    rafle.on = true; rafle.t = 0; rafle.n = 0; rafle.d = e.d; rafle.cote = c; rafle.z = q.z; rafle.passe = false; rafle.vu = 0; rafle.bat = 0; rafle.porte = null;
    for (const g of sim.gates) if (g.x * c > 0 && g.z > q.z - 1 && g.z < q.z + 26 && (!rafle.porte || g.z < rafle.porte.z)) rafle.porte = g;
    if (!rafle.porte && e.d > 0) for (const k of sim.crates) if (!k.dead && k.x * c > 0 && k.z > q.z - 1 && k.z < q.z + 26 && (!rafle.porte || k.z < rafle.porte.z)) rafle.porte = k; // pas de porte : ce sont les soldats du baril qui se joignent à eux
    for (let i = 0; i < n; i++) coureur(c * (8.6 + Math.random()), q.z + 1.2 + (i % 5) * 0.75 + Math.random() * 0.4, i * 0.028, c * 3.72 + ((i % 4) - 1.5) * 0.78 + rnd(0.15)); // ils sautent le parapet, du côté que vous laissez
  }
  function dessineCoureurs(sim, dt) {
    if (!rafle.on) return;
    const F = rafle, b = lotsEnnemi('fantassin')[dR], c = teinte('fantassin'), g = F.porte, n = F.n; F.t += dt; F.bat = damp(F.bat, 0, 6, dt);
    let tete = -1e9, vivant = false;
    for (let i = 0; i < n; i++) {
      const t = (VT[i] += dt); vivant = true; if (t < 0) continue;
      const saut = 0.42, h = VH[i]; let y = 0, fl = 0, sc = 0.98;
      if (VB[i] === 2) { const k = min(1, t / 0.3); y = sin(k * PI) * 0.7; sc *= 0.4 + 0.6 * k; fl = (1 - k) * 0.5; VX[i] += (VC[i] - VX[i]) * min(1, dt * 6); VZ[i] += 13.5 * dt; } // né de la porte
      else if (t < saut) { const k = t / saut; y = 1.1 * (1 - k) + sin(k * PI) * 1.5; VX[i] += (VC[i] - VX[i]) * min(1, dt * 9); VZ[i] += 7 * dt; }
      else { VX[i] += (VC[i] - VX[i]) * min(1, dt * 8); VZ[i] += (12 + 3 * h) * dt; }
      const x = VX[i], z = VZ[i]; tete = max(tete, z);
      for (const k of sim.crates) { const l = k.r + 0.9, e = abs(z - k.z); if (!k.dead && k.x * F.cote > 0 && e < l) y = max(y, (2 * k.r + 0.3) * cos((e / l) * 1.57)); } // un baril : ils sautent par-dessus
      if (g && VB[i] === 0 && z > g.z) { VB[i] = 1; if (F.d > 0) { if (!F.passe) { F.passe = true; F.bat = 1; fx.ring(g.x, g.z, 1, 7, E.rouge, 0.9, 0.4); } fx.sparks(x, 0.7, g.z, 3, E.rouge, 6, 0.16); coureur(x + rnd(0.5), g.z - 0.3, 0, VC[i] + rnd(0.5)); if (rafle.n > n) VB[rafle.n - 1] = 2; } }
      putU(b, x, y, z, sc, 0, R.time * 15 + h * 6.28, 1, 0, c, fl); ombre(x, z, 0.36);
    }
    for (const G of sim.groups.values()) if (G.color === 'gris' && !emportes.has(G.id) && G.x * F.cote > 0 && G.z > F.z && G.z < tete && G.z < F.z + 30) { emportes.add(G.id); F.bat = 1; F.passe = true; for (let i = 0; i < G.M.length && i < 34; i++) { coureur(G.M[i].x, G.M[i].z, 0, G.M[i].x); VB[rafle.n - 1] = 2; } } // les gris de la voie refusée passent à l'ennemi
    if (F.passe) F.vu += dt; else if (F.d < 0 && F.t > 0.3) F.passe = true;
    if (F.d && F.passe) lab.num(F.cote * 3.72, 2.1, max(min(tete, F.z + 34) + 0.6, g ? g.z + (g.r ? g.r + 3.4 : 2.4) : -1e9), abs(F.d), F.d > 0 ? PLUS : MOINS, 1.9 * (1 + 0.45 * F.bat) * smooth(0, 0.12, F.vu), S.rouge, 1 - smooth(1.3, 1.8, F.vu), 50, 60, 28); // une fois la porte passée : devant eux, jamais sur la valeur du panneau
    if (!vivant || F.t > 4.5) F.on = false;
  }

  // ---------------------------------------------------------------- la ligne de front
  const fb = new Float32Array(NB), fr = new Float32Array(NB), fz = new Float32Array(NB), front = { t: 0, tic: 0, x0: 0, x1: 1, d: 1, id: -1, pousse: 0 };
  // Où les deux masses se touchent, par tranches de largeur : le plus avancé des bleus, le plus avancé des rouges, et le milieu entre les deux.
  function mesurerFront(sim, g) {
    const q = sim.squad, d = q.dir, L = sim.soldiers, M = g.M, x0 = max(g.x - g.l, q.x - q.halfW) - 0.4, x1 = min(g.x + g.l, q.x + q.halfW) + 0.4, larg = max(1.2, x1 - x0), k = NB / larg, base = q.z * d + 0.35, neuf = front.id !== g.id;
    fb.fill(-1e6); fr.fill(1e6);
    for (let i = 0; i < L.length && i < 160; i++) { const s = L[i], j = clamp(floor((s.x - x0) * k), 0, NB - 1); if (s.z * d > fb[j]) fb[j] = s.z * d; }
    for (let i = 0; i < M.length && i < 160; i++) { const s = M[i]; if (s.dead) continue; const j = clamp(floor((s.x - x0) * k), 0, NB - 1); if (s.z * d < fr[j]) fr[j] = s.z * d; }
    for (let j = 0; j < NB; j++) { const a = fb[j] > -1e5, b = fr[j] < 1e5, z = clamp(a && b ? (fb[j] + fr[j]) / 2 : a ? fb[j] + 0.3 : b ? fr[j] - 0.3 : base - 0.5, base - 2, base + 1.4); fz[j] = neuf ? z : fz[j] + (z - fz[j]) * 0.35; }
    front.x0 = x0; front.x1 = x0 + larg; front.d = d; front.id = g.id; front.t = 0.12;
  }
  const abscisse = (j) => front.x0 + ((j + 0.5) / NB) * (front.x1 - front.x0);
  const cote = (j) => ((fz[max(0, j - 1)] + 2 * fz[j] + fz[min(NB - 1, j + 1)]) / 4) * front.d;
  // Éclairs tracés à la main : un large trait bleu franc, puis un cœur blanc par-dessus. Ils restent nets sur un dallage clair comme de nuit, sans nuage blanc.
  const FIL = new Float32Array(NF * 5), OUTREMER = lin('#0095ff'), HA = 1.25;
  let nf = 0;
  function filament(x1, z1, x2, z2, w, amp) {
    const n = clamp(Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.6), 2, 7); let x = x1, z = z1;
    for (let i = 1; i <= n && nf < NF; i++) {
      const k = i / n, r = i < n ? amp : 0, X = x1 + (x2 - x1) * k + rnd(r), Z = z1 + (z2 - z1) * k + rnd(r), o = nf++ * 5;
      FIL[o] = x; FIL[o + 1] = z; FIL[o + 2] = x = X; FIL[o + 3] = z = Z; FIL[o + 4] = w * (0.75 + Math.random() * 0.5);
    }
  }
  function tracerFront(G) {
    const d = front.d, larg = front.x1 - front.x0, bord = min(2.6, 0.7 + larg * 0.22), p = front.pousse; nf = 0;
    for (let k = 0; k < 2; k++) { // deux brins qui se croisent sur toute la largeur du contact et débordent de chaque côté
      const am = k ? 0.42 : 0.2, w = k ? 0.14 : 0.25; let x = front.x0 - bord * (0.4 + Math.random() * 0.6), z = cote(0) + rnd(0.9);
      for (let j = 0; j < NB; j += 2) { const X = abscisse(j) + rnd(0.15), Z = cote(j) + rnd(am); filament(x, z, X, Z, w, 0.16); x = X; z = Z; }
      filament(x, z, front.x1 + bord * (0.4 + Math.random() * 0.6), cote(NB - 1) + rnd(0.9), w * 0.8, 0.2);
    }
    const m = 2 + min(3, floor(larg / 2.5));
    for (let i = 0; i < m; i++) { // les décharges mordent dans le camp qui perd
      const j = floor(Math.random() * NB), x = abscisse(j), z = cote(j), sens = Math.random() < 0.5 + 0.5 * p ? d : -d, l = 1 + Math.random() * (1.4 + 1.6 * abs(p)), X = x + rnd(1.3), Z = z + sens * l;
      filament(x, z, X, Z, 0.13, 0.24);
      if (l > 1.6) filament(X, Z, X + rnd(1.4), Z + sens * (0.4 + Math.random() * 0.7), 0.08, 0.15);
    }
    if (G && Math.random() < 0.7) { // un arc court le long du flanc du groupe rouge et l'enserre
      const c = Math.random() < 0.5 ? -1 : 1, n = 3 + floor(Math.random() * 3); let x = G.x + c * (G.l + 0.2), z = G.z + d * 0.2;
      for (let i = 1; i <= n; i++) { const a = (i / 5) * PI, X = G.x + c * cos(a * 0.9) * (G.l + 0.25), Z = G.z + d * (0.3 + sin(a / 2) * min(G.len, 5)); filament(x, z, X, Z, 0.13, 0.18); x = X; z = Z; }
    }
  }
  function dessineFront(sim, dt) {
    let G = null; for (const g of sim.groups.values()) if (g.etat === 'choc' && g.M.length && (!G || g.n > G.n)) G = g;
    if (sim.phase !== 'run' || !sim.soldiers.length) { front.t = 0; front.id = -1; return; }
    if (G) { mesurerFront(sim, G); front.pousse = clamp((2 * (sim.squad.count - G.n)) / max(1, sim.squad.count + G.n), -1, 1); }
    if ((front.t -= dt) <= 0) { front.t = 0; front.id = -1; return; }
    const w = front.x1 - front.x0, cx = (front.x0 + front.x1) / 2, m = NB >> 1;
    fx.decal(D.HALO, cx, cote(m), w * 1.7 + 2.5, 5, 0, E.azur, 0.55);
    if ((front.tic -= dt) <= 0) {
      front.tic = 0.05; tracerFront(G);
      const j = floor(Math.random() * NB), xj = abscisse(j), zj = cote(j);
      fx.part(xj, HA, zj, 0, 0, 0, 0.11, 1.9 + Math.random(), 1, T.ETOILE, E.blanc, 1, true, 0, 0, rnd(3)); fx.sparks(xj, HA, zj, 3, PAL.foudre[1], 8, 0.16);
    }
    for (let i = 0; i < nf; i++) { const o = i * 5; fx.seg(FIL[o], HA, FIL[o + 1], FIL[o + 2], HA, FIL[o + 3], FIL[o + 4] * 5, T.RAYON, OUTREMER, 0.8, false); }
    for (let i = 0; i < nf; i++) { const o = i * 5; fx.seg(FIL[o], HA, FIL[o + 1], FIL[o + 2], HA, FIL[o + 3], FIL[o + 4] * 1.9, T.RAYON, E.blanc, 1, false); }
  }
  function impact(e, q) { // premier contact
    const k = clamp(sqrt(min(e.n || 1, e.nous || q.count)) / 10, 0.5, 1.7);
    fx.ring(e.x, e.z, 1, 6 + 5 * k, E.cyan, 1, 0.4);
    fx.part(e.x, 1, e.z, 0, 0, 0, 0.16, 3 * k, 5 * k, T.LUEUR, E.blanc, 0.8, true);
    fx.part(e.x, 1, e.z, 0, 0, 0, 0.24, 2.4 * k, 5 * k, T.ETOILE, PAL.foudre[1], 1, true, 0, 0, 0, 1.5);
    fx.sparks(e.x, 0.8, e.z, 12, PAL.foudre[1], 10, 0.2);
    secouer(e.finale || e.boss ? 0.65 : 0.22 + 0.16 * k);
  }

  // ---------------------------------------------------------------- événements
  let morts = 0, chutes = 0, etincelles = 0, gerbe = 0;
  function tombe(sim, e, rang) { // un ennemi meurt ; seuls les premiers de l'image volent, les autres disparaissent dans la masse
    if (rang < 14) { const t = ENEMIES[e.type] ? e.type : 'fantassin', d = sim.squad.dir; cadavre(lotsEnnemi(t)[dR], e.x, (e.y || 0) + 0.05, e.z, rnd(3.6), 4.4 + Math.random() * 3.4, d * ((e.contact ? 3 : 1.6) + Math.random() * 2.6), e.ech || 1, teinte(t)); }
    if (rang < 5) fx.debris(e.x, 0.5, e.z, rnd(4), 3 + Math.random() * 3, rnd(4), 0.12, 1, E.rougeV, 0.08);
    if (e.elite) { fx.ring(e.x, e.z, 1, 6, E.orange, 0.9, 0.45); secouer(0.3); }
  }
  function pertes(sim, e) {
    const q = sim.squad, P = e.pts && e.pts.length ? e.pts : [[e.x, e.z]], porte = e.cause === 'porte', b = lotSoldat(arme, dB), n = min(P.length, porte ? 10 : 7, 26 - chutes);
    for (let k = 0; k < n; k++) {
      const p = P[floor((k * P.length) / n)]; chutes++;
      if (porte) cadavre(b, p[0], 0.05, p[1] + rnd(0.3), rnd(1.6), 1.6 + Math.random() * 1.4, -q.dir * Math.random() * 0.8, echA, PERDU, 1.2); // porte rouge : ils tombent sur la ligne, éteints
      else cadavre(b, p[0], 0.2, p[1], rnd(3.4), 3.8 + Math.random() * 3, -q.dir * (1.4 + Math.random() * 3), echA, BL[1]);
    }
    if (porte) { if (etincelles++ < 2) fx.sparks(P[0][0], 0.4, P[0][1], 3, E.rouge, 5, 0.16); secouer(0.1); return; }
    domeHit = 1;
    if (e.cause !== 'melee' && e.cause !== 'baril') { qs.loss += e.n; qs.lx = e.x; qs.lz = e.z; if (qs.lossT <= 0) qs.lossT = 0.28; } // en mêlée, le grand nombre qui fond dit déjà tout
    secouer(clamp(0.05 + (e.n / max(12, q.count)) * 1.5, 0, 0.5));
  }
  // Un rang franchit une porte : quelques étincelles le long de la ligne, jamais plus de quatre par image quel que soit l'effectif.
  function passage(sim, e) {
    if (e.ton === 3 || e.d <= 0) return;
    const q = sim.squad, c = e.ton === 2 ? E.orV : E.cyan; gerbe = min(6, gerbe + sqrt(e.d) * 0.9);
    for (; gerbe >= 1 && etincelles < 4; etincelles++, gerbe--) {
      const x = q.x + rnd(q.halfW + 0.2), z = e.z + rnd(0.25);
      if (etincelles & 1) fx.part(x, 0.3, z, 0, 9 + Math.random() * 5, 0, 0.34, 0.12, 0.05, T.TRAIT, c, 0.8, true, 0, 1.5, 0, 0, 0.13); // filet de lumière qui monte
      else fx.part(x, 1.1 + Math.random() * 0.5, z + q.dir * Math.random() * 1.6, rnd(0.6), 1.2 + Math.random() * 1.4, 0, 0.42, 1.5, 0.2, T.SCINTILLE, E.blanc, 1, false, 0, 0, 0, rnd(0.6)); // étoile blanche au-dessus des nouveaux
    }
  }
  // Événements qui concernent les foules. Renvoie true si l'événement est entièrement traité.
  function evenement(sim, e) {
    const q = sim.squad;
    switch (e.e) {
      case 'mort': if (e.boss) return false; tombe(sim, e, morts++); return true;
      case 'tir': for (let k = 0; k < min(e.n || 1, 10); k++) { tirI = (tirI + 7) % max(1, min(64, sim.soldiers.length)); recoil[tirI] = 1; } return false;
      case 'touche': lab.viser(!!sim.boss && e.id === sim.boss.e.id); return false;
      case 'porte': if (e.good && e.op !== 'buff') { if (!mult.on || sim.time > mult.fin) mult.avant = e.before; mult.on = true; mult.debut = sim.time; mult.fin = sim.time + 6.5; } return false;
      case 'passe': passage(sim, e); return false;
      case 'portefin': if (e.good) mult.fin = sim.time; return false;
      case 'rival': lancerRafle(sim, e); return false;
      case 'perte': pertes(sim, e); return true;
      case 'gain': {
        if (e.cause === 'prisonnier') { if (etincelles++ < 2) { fx.part(e.x, 0.9, e.z, 0, 2.2, 0, 0.45, 0.6, 0.3, T.CHEVRON, E.cyan, 1, true); fx.part(e.x, 0.5, e.z, 0, 0, 0, 0.2, 0.8, 1.9, T.ANNEAU, E.bleu, 0.8, true); } return true; }
        const n = e.n || 1;
        if (n < 3) return true; // conversions à l'unité : le compteur suffit
        lab.note(e.x, 2.6, e.z + 1.2, n, PLUS, null, 1.7, S.montee, 1, false);
        fx.ring(e.x, e.z, 1, 6 + min(5, n / 30), E.bleu, 0.8, 0.4);
        for (let k = 0; k < 8 * fx.budget; k++) fx.part(e.x + rnd(1.6), 0.6, e.z + rnd(1.2), rnd(1), 3 + Math.random() * 2, rnd(1), 0.5, 0.5, 0.06, T.SCINTILLE, E.blanc, 1, true, 5);
        return true;
      }
      case 'choc':
        if (e.debut) impact(e, q);
        else if (e.dos) { front.x0 = q.x - q.halfW; front.x1 = q.x + q.halfW; fz.fill((q.z - q.len * q.dir) * q.dir - 0.4); front.d = q.dir; front.t = 0.4; front.id = -2; secouer(0.45); } // la horde mord les derniers rangs
        else if (sim.boss && sim.boss.choc) { front.x0 = e.x - max(1.6, q.halfW * 0.8); front.x1 = e.x + max(1.6, q.halfW * 0.8); fz.fill(q.z * q.dir + 0.5); front.d = q.dir; front.t = 0.16; front.id = -3; }
        return true;
      case 'bouclierbrise':
        fx.shards(e.x, 0.8, e.z, e.ennemi ? 4 : 16, E.cyan, e.ennemi ? 0.5 : 0.8);
        if (e.ennemi) return true;
        fx.ring(e.x, e.z, 1.5, 7, E.cyan, 1, 0.45);
        secouer(0.3);
        return true;
      case 'protege': fx.ring(e.x, e.z - q.halfL * q.dir, 1, 5 + q.len * 0.6, E.cyan, 0.7, 0.4); domeHit = 1; return true;
      case 'chasse': secouer(0.45); return true;
      case 'volteface':
        fx.ring(q.x, q.z, 2, 16, E.or, 1, 0.8);
        secouer(0.5);
        return true;
      default: return false;
    }
  }
  function cumuls(sim, dt) {
    morts = chutes = 0;
    if (qs.loss > 0 && (qs.lossT -= dt) <= 0) { if (qs.loss >= 1.5) lab.note(qs.lx, 1.6, qs.lz, round(qs.loss), MOINS, null, 1.35, S.perte, 0.8); qs.loss = 0; qs.lossT = 0; }
    qs.gold = 0; // l'or se lit dans l'interface : rien ne concurrence les effectifs sur la route
  }
  function raz() {
    CB.fill(null); recoil.fill(0); suivis.clear(); emportes.clear(); qs.shown = -1; qs.target = 0; qs.loss = qs.gold = qs.lossT = 0; qs.pop = qs.flash = qs.vif = qs.recul = 0; dome = domeHit = 0; joie = 0; echA = 1;
    mult.on = false; mult.k = 0; rafle.on = false; front.t = 0; front.id = -1; bascule.g = null; H.sim = null; H.n = -1; dB = dR = 0; gain.fill(0);
  }
  return { qs, lotSoldat, ombre, raz, prechauffer, evenement, cumuls, cadavre, dessineCadavres, dessineEscouade, dessineEnnemis, dessineGroupes, dessineChaser };
}
