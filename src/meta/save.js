// Sauvegarde : localStorage, plus miroir optionnel (base de l'artefact). Toutes les règles de progression sont ici.
import { WEAPONS, WEAPON_MAX, weaponCost } from '../data/weapons.js';
import { HEROES, POWERS } from '../data/heroes.js';
import { RELICS, RELIC_MAX } from '../data/relics.js';
import { TECH, techCost } from '../data/tech.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { WORLDS, LEVELS_PER_WORLD, levelId } from '../data/worlds.js';
import { computeStats, powerScore } from './stats.js';

const KEY = 'legion-azur-save-v1';
export const CHEST_COST = 30;
export const EVO_LEVEL = 5;
export const RESPEC_COST = 400;
// Mondes 1 à 3 ouverts d'emblée ; ensuite, nombre de victoires (niveaux différents) requis.
export const WORLD_REQ = [0, 0, 0, 0, 8, 15, 23, 32, 42, 53, 65];

// Règles du jeu en vigueur. Une sauvegarde qui ne les mentionne pas vient d'une version 1 (jusqu'à v1.2.0).
const REGLES = 2;

export function freshState() {
  return { v: 1, regles: REGLES, t: 0, or: 300, gemmes: 30, levels: {}, hard: {}, weapons: { mousquet: { lvl: 1, evo: null }, tromblon: { lvl: 1, evo: null }, arbalete: { lvl: 1, evo: null }, flammes: { lvl: 1, evo: null }, roquette: { lvl: 1, evo: null } },
    relics: {}, tech: {}, equip: { weapons: ['mousquet', 'roquette'], hero: 'azur', power: 'grenade', relics: [null, null, null] },
    endless: { best: 0, wave: 0 }, daily: { date: '', best: 0, won: false }, starChests: 0, fails: {}, ach: {}, seen: {},
    stats: { kills: 0, bosses: 0, crates: 0, gates: 0, maxArmy: 0, bestCombo: 0, recruits: 0, daily: 0, goblins: 0, time: 0, runs: 0, losses: 0 },
    settings: { sfx: 0.8, music: 0.55, quality: 'auto', diff: 'normal', shake: true, numbers: true, sens: 1.15 } };
}
function merge(def, got) { // complète une ancienne sauvegarde sans rien perdre
  if (Array.isArray(def)) return Array.isArray(got) ? got : def;
  if (def && typeof def === 'object') { const o = { ...(got && typeof got === 'object' ? got : {}) }; for (const k of Object.keys(def)) o[k] = k in o ? merge(def[k], o[k]) : def[k]; return o; }
  return got === undefined || got === null || typeof got !== typeof def && def !== null ? def : got;
}

export class Save {
  constructor() { this.s = freshState(); this.mirror = null; this.listeners = []; this.load(); }
  load() { try { const r = localStorage.getItem(KEY); if (r) this.s = this.sane(JSON.parse(r)); } catch { /* stockage indisponible : partie en mémoire */ } }
  sane(o) { // toute sauvegarde lue ou importée est ramenée à des valeurs valides : un code abîmé ne doit jamais bloquer le jeu
    const s = merge(freshState(), o), obj = (x) => !!x && typeof x === 'object', own = (T, k) => Object.prototype.hasOwnProperty.call(T, k);
    const ent = (x, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(x) ? Math.floor(x) : lo));
    if (!(o && o.regles >= 2)) { // les vagues de la v1 rapportaient des millions de points : ce record resterait imbattable. Il est gardé à part et compte toujours pour les succès.
      const e = s.endless, n = ent(e.wave, 0, 1e4); s.endless = { best: 0, wave: 0, ...(n ? { ancien: n } : {}) }; s.daily.best = 0; s.fails = {}; /* les niveaux ont changé : l'aide après plusieurs échecs repart de zéro */ s.regles = REGLES;
    }
    s.endless.best = ent(s.endless.best, 0, 1e9); s.endless.wave = ent(s.endless.wave, 0, 1e4);
    s.or = ent(s.or, 0, 1e9); s.gemmes = ent(s.gemmes, 0, 1e6); s.starChests = ent(s.starChests, 0, 36); s.ep = ent(s.ep, 0, 1e6);
    const lv = {}; for (const w of WORLDS) for (let i = 1; i <= LEVELS_PER_WORLD; i++) { const id = levelId(w.id, i), L = s.levels[id]; if (obj(L)) lv[id] = { st: ent(L.st, 0, 7), best: ent(L.best, 0, 9999), time: ent(L.time, 0, 1e6), tries: ent(L.tries, 0, 1e6) }; if (id in s.fails) s.fails[id] = ent(s.fails[id], 0, 99); } s.levels = lv;
    for (const id of Object.keys(s.weapons)) { const w = s.weapons[id]; if (!own(WEAPONS, id) || !obj(w)) delete s.weapons[id]; else s.weapons[id] = { lvl: ent(w.lvl, 1, WEAPON_MAX), evo: w.evo === 'A' || w.evo === 'B' ? w.evo : null }; }
    let nv = 0; for (const k in lv) nv += lv[k].st & 1; for (const [id, w] of Object.entries(WEAPONS)) if (!s.weapons[id] && nv >= w.unlock) s.weapons[id] = { lvl: 1, evo: null };
    for (const id of Object.keys(s.relics)) { const r = s.relics[id]; if (!RELICS.some((x) => x.id === id) || !obj(r)) delete s.relics[id]; else s.relics[id] = { lvl: ent(r.lvl, 1, RELIC_MAX) }; }
    const tech = {}; for (const t of TECH) { const l = ent(s.tech[t.id], 0, t.max); if (l) tech[t.id] = l; } s.tech = tech;
    for (const a of ACHIEVEMENTS) if (a.id in s.ach) s.ach[a.id] = ent(s.ach[a.id], 0, a.tiers.length);
    s.equip.weapons = [0, 1].map((i) => (own(s.weapons, s.equip.weapons[i]) ? s.equip.weapons[i] : null));
    if (!s.equip.weapons[0]) s.equip.weapons[0] = 'mousquet'; if (s.equip.weapons[0] === s.equip.weapons[1]) s.equip.weapons[1] = null;
    if (!own(HEROES, s.equip.hero)) s.equip.hero = 'azur'; if (!own(POWERS, s.equip.power)) s.equip.power = 'grenade';
    s.equip.relics = [0, 1, 2].map((i) => (own(s.relics, s.equip.relics[i]) ? s.equip.relics[i] : null)).map((id, i, a) => (a.indexOf(id) === i ? id : null));
    const g = s.settings; g.sens = Math.min(2, Math.max(0.6, g.sens)); g.sfx = Math.min(1, Math.max(0, g.sfx)); g.music = Math.min(1, Math.max(0, g.music)); if (!['normal', 'difficile', 'cauchemar'].includes(g.diff)) g.diff = 'normal';
    return s;
  }
  commit() {
    this.s.t = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* idem */ }
    if (this.mirror) this.mirror(this.s);
    for (const f of this.listeners) f(this.s);
  }
  onChange(f) { this.listeners.push(f); }
  // --- progression
  wins() { return Object.keys(this.s.levels).filter((k) => this.s.levels[k].st & 1).length; }
  starsOf(id) { const st = this.s.levels[id]?.st || 0; return (st & 1) + ((st >> 1) & 1) + ((st >> 2) & 1); }
  stars() { let n = 0; for (const id of Object.keys(this.s.levels)) n += this.starsOf(id); return n; }
  worldStars(w) { let n = 0; for (let i = 1; i <= LEVELS_PER_WORLD; i++) n += this.starsOf(levelId(w, i)); return n; }
  worldOpen(w) { return this.wins() >= WORLD_REQ[w]; }
  worldNeed(w) { return Math.max(0, WORLD_REQ[w] - this.wins()); }
  levelOpen(w, i) { // on peut toujours sauter un niveau : jamais bloqué sur un seul échec
    if (!this.worldOpen(w)) return false; let hi = 0;
    for (let k = 1; k <= LEVELS_PER_WORLD; k++) if (this.s.levels[levelId(w, k)]?.st & 1) hi = k;
    return i <= hi + 2;
  }
  nextLevel(w, i) { if (i < LEVELS_PER_WORLD) return levelId(w, i + 1); return w < WORLDS.length && this.worldOpen(w + 1) ? levelId(w + 1, 1) : null; }
  suggested() { // premier niveau non gagné du monde le plus avancé entamé, sinon du monde suivant
    const won = (w) => Array.from({ length: LEVELS_PER_WORLD }, (_, k) => !!(this.s.levels[levelId(w, k + 1)]?.st & 1)); let best = null, last = 0;
    for (const w of WORLDS) { if (!this.worldOpen(w.id)) break; const L = won(w.id); if (L.some(Boolean)) last = w.id; if (L.some(Boolean) && L.includes(false)) best = levelId(w.id, L.indexOf(false) + 1); }
    if (best && +best.split('-')[0] === last) return best;
    for (const w of WORLDS) if (w.id > last && this.worldOpen(w.id)) return levelId(w.id, 1);
    if (best) return best; for (const w of WORLDS) { const L = won(w.id); if (L.includes(false) && this.worldOpen(w.id)) return levelId(w.id, L.indexOf(false) + 1); } return levelId(WORLDS.length, LEVELS_PER_WORLD);
  }
  unlockList(wins) { // ce qui se débloque exactement à ce nombre de victoires
    const out = [];
    for (const [id, w] of Object.entries(WEAPONS)) if (w.unlock === wins && wins > 0) out.push({ t: 'arme', id, nom: w.nom });
    for (const [id, h] of Object.entries(HEROES)) if (h.unlock === wins && wins > 0) out.push({ t: 'hero', id, nom: h.nom });
    for (const [id, p] of Object.entries(POWERS)) if (p.unlock === wins && wins > 0) out.push({ t: 'pouvoir', id, nom: p.nom });
    WORLD_REQ.forEach((r, w) => { if (r === wins && wins > 0) out.push({ t: 'monde', id: w, nom: WORLDS[w - 1].nom }); });
    return out;
  }
  heroOpen(id) { return this.wins() >= HEROES[id].unlock; }
  powerOpen(id) { return this.wins() >= POWERS[id].unlock; }
  weaponOpen(id) { return !!this.s.weapons[id]; }
  // --- achats
  weaponUpCost(id) { const l = this.s.weapons[id]?.lvl; return !l || l >= WEAPON_MAX ? null : weaponCost(l); }
  upgradeWeapon(id) { const c = this.weaponUpCost(id); if (c === null || this.s.or < c) return false; this.s.or -= c; this.s.weapons[id].lvl++; this.commit(); return true; }
  canEvolve(id) { return (this.s.weapons[id]?.lvl || 0) >= EVO_LEVEL; }
  evolve(id, k) { const w = this.s.weapons[id]; if (!w || w.lvl < EVO_LEVEL || w.evo === k) return false; if (w.evo) { if (this.s.or < RESPEC_COST) return false; this.s.or -= RESPEC_COST; } w.evo = k; this.commit(); return true; }
  techUpCost(id) { const t = TECH.find((x) => x.id === id), l = this.s.tech[id] || 0; return l >= t.max ? null : techCost(t, l); }
  upgradeTech(id) { const c = this.techUpCost(id); if (c === null || this.s.or < c) return false; this.s.or -= c; this.s.tech[id] = (this.s.tech[id] || 0) + 1; this.commit(); return true; }
  grantRelic(rnd = Math.random, minRar = null) {
    const W = { c: 55, r: 32, e: 11, l: 2.5 }, order = ['c', 'r', 'e', 'l'];
    let pool = RELICS.filter((r) => (this.s.relics[r.id]?.lvl || 0) < RELIC_MAX && (!minRar || order.indexOf(r.r) >= order.indexOf(minRar)));
    if (!pool.length) pool = RELICS.filter((r) => (this.s.relics[r.id]?.lvl || 0) < RELIC_MAX);
    if (!pool.length) { this.s.or += 2500; return { id: null, or: 2500 }; }
    let sum = 0; for (const r of pool) sum += W[r.r]; let x = rnd() * sum, got = pool[0];
    for (const r of pool) { x -= W[r.r]; if (x <= 0) { got = r; break; } }
    const had = this.s.relics[got.id]; if (had) had.lvl++; else { this.s.relics[got.id] = { lvl: 1 }; const f = this.s.equip.relics.indexOf(null); if (f >= 0) this.s.equip.relics[f] = got.id; }
    return { id: got.id, lvl: this.s.relics[got.id].lvl, isNew: !had };
  }
  openChest() { if (this.s.gemmes < CHEST_COST) return null; this.s.gemmes -= CHEST_COST; const r = this.grantRelic(); this.commit(); return r; }
  starChestReady() { return Math.floor(this.stars() / 10) - this.s.starChests; }  // un coffre offert toutes les 10 étoiles
  openStarChest() { if (this.starChestReady() <= 0) return null; this.s.starChests++; const r = this.grantRelic(Math.random, this.s.starChests % 5 === 0 ? 'e' : null); this.commit(); return r; }
  // --- équipement
  equipWeapon(slot, id) { const e = this.s.equip.weapons; if (id && !this.s.weapons[id]) return false; const o = 1 - slot; if (id && e[o] === id) e[o] = e[slot]; e[slot] = id; if (!e[0]) { e[0] = e[1] || 'mousquet'; e[1] = e[1] === e[0] ? null : e[1]; } this.commit(); return true; }
  equipHero(id) { if (!this.heroOpen(id)) return false; this.s.equip.hero = id; this.commit(); return true; }
  equipPower(id) { if (!this.powerOpen(id)) return false; this.s.equip.power = id; this.commit(); return true; }
  equipRelic(slot, id) { if (id && !this.s.relics[id]) return false; const e = this.s.equip.relics; if (id) { const o = e.indexOf(id); if (o >= 0) e[o] = null; } e[slot] = id; this.commit(); return true; }
  stats() { return computeStats(this.s); }
  power() { return powerScore(this.s); }
  // --- succès
  achValue(id) { const s = this.s; switch (id) { case 'wins': return this.wins(); case 'stars': return this.stars(); case 'endless': return Math.max(s.endless.wave, s.endless.ancien || 0); case 'weaponsMax': return Object.values(s.weapons).filter((w) => w.lvl >= 10).length; default: return s.stats[id] || 0; } }
  achState() { return ACHIEVEMENTS.map((a) => { const got = this.s.ach[a.id] || 0, v = this.achValue(a.id), done = got >= a.tiers.length; return { ...a, got, v, done, target: done ? a.tiers[a.tiers.length - 1] : a.tiers[got], claimable: !done && v >= a.tiers[got], reward: done ? 0 : a.gems[got] }; }); }
  claimAch(id) { const a = this.achState().find((x) => x.id === id); if (!a || !a.claimable) return 0; this.s.ach[id] = a.got + 1; this.s.gemmes += a.reward; this.commit(); return a.reward; }
  claimables() { return this.achState().filter((a) => a.claimable).length + Math.max(0, this.starChestReady()); }
  // --- fin de partie. r = sim.result. Renvoie ce qu'il faut afficher.
  applyResult(level, r) {
    const s = this.s, st = s.stats, before = this.wins(), out = { gold: r.gold, gems: 0, newStars: [false, false, false], unlocks: [], chest: null, record: false };
    st.runs++; st.time += r.time; st.kills += r.kills; st.crates += r.crates; st.gates += r.gates; st.recruits += r.recruits; st.goblins += r.goblins; st.losses += r.losses;
    st.maxArmy = Math.max(st.maxArmy, r.maxCount); st.bestCombo = Math.max(st.bestCombo, r.bestCombo); st.bosses += r.bossKills;
    if (!r.win) out.gold = Math.max(r.gold, Math.round((level.winGold || 80) * 0.15)); // une défaite rapporte toujours un peu
    s.or += out.gold;
    if (level.id === 'infini') { if (r.score > s.endless.best) { s.endless.best = r.score; out.record = true; } s.endless.wave = Math.max(s.endless.wave, r.wave); out.gems = Math.floor(r.wave / 3) * 2; }
    else if (level.id.startsWith('defi-')) { const d = level.id.slice(5); if (s.daily.date !== d) s.daily = { date: d, best: 0, won: false }; s.daily.best = Math.max(s.daily.best, r.score); if (r.win && !s.daily.won) { s.daily.won = true; st.daily++; out.gems = 25; } }
    else {
      const L = s.levels[level.id] || (s.levels[level.id] = { st: 0, best: 0, time: 0, tries: 0 }); L.tries++;
      if (r.win) {
        const first = !(L.st & 1); let bits = 0; r.stars.forEach((ok, i) => { if (ok) { if (!(L.st & (1 << i))) { out.newStars[i] = true; out.gems += 3; } bits |= 1 << i; } });
        L.st |= bits; if (r.survivors > L.best) L.best = r.survivors; if (!L.time || r.time < L.time) L.time = Math.round(r.time);
        if (r.diff !== 'normal') { const v = r.diff === 'cauchemar' ? 2 : 1; if ((s.hard[level.id] || 0) < v) { s.hard[level.id] = v; out.gems += 4 * v; } }
        delete s.fails[level.id];
        if (first && level.index === LEVELS_PER_WORLD) out.chest = this.grantRelic(Math.random, 'r');
        else if (first && level.index === 5) out.chest = this.grantRelic();
      } else s.fails[level.id] = (s.fails[level.id] || 0) + 1;
    }
    s.gemmes += out.gems;
    const after = this.wins();
    for (let k = before + 1; k <= after; k++) for (const u of this.unlockList(k)) { out.unlocks.push(u); if (u.t === 'arme' && !s.weapons[u.id]) s.weapons[u.id] = { lvl: Math.max(1, Math.min(4, 1 + Math.floor(after / 12))), evo: null }; }
    this.commit(); return out;
  }
  // Après plusieurs échecs sur un même niveau : aide facultative (10 % par échec au-delà du premier, 40 % max).
  morale(id) { return Math.min(0.6, Math.max(0, (this.s.fails[id] || 0) - 1) * 0.12); }
  // --- transfert
  exportCode() { const j = JSON.stringify(this.s); return 'LA1.' + btoa(unescape(encodeURIComponent(j))); }
  // Ancienneté d'une sauvegarde : époque (partie effacée ou importée), puis batailles jouées, puis date. Une partie neuve ne remplace jamais une partie avancée.
  age(s) { return [s.ep || 0, (s.stats && s.stats.runs) || 0, s.t || 0]; }
  importCode(c) { try { const o = JSON.parse(decodeURIComponent(escape(atob(String(c).trim().replace(/^LA1\./, ''))))); if (!o || o.v !== 1 || !o.levels) return false; const ep = Math.max(this.s.ep || 0, o.ep || 0) + 1; this.s = this.sane(o); this.s.ep = ep; this.commit(); return true; } catch { return false; } }
  reset() { const ep = (this.s.ep || 0) + 1; this.s = freshState(); this.s.ep = ep; this.commit(); }
}
