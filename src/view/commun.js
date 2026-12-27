// Constantes et petites fonctions partagées par les modules du rendu.
import * as THREE from 'three';
import { WEAPONS } from '../data/weapons.js';
import { rgb } from './fx.js';

export const { sin, cos, tan, abs, min, max, sqrt, atan, atan2, hypot, floor, ceil, round, PI, exp } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - exp(-k * dt));
export const rnd = (a) => (Math.random() - 0.5) * 2 * a;
export const lin = (h) => {
  const c = new THREE.Color(h);
  return [c.r, c.g, c.b];
};
export const PLUS = 43,
  FOIS = 215,
  MOINS = 0x2212,
  DIVISE = 247;

// Couleurs d'équipe (linéaires, pour les figurines) et teintes d'effets (sRGB)
export const BLEU = lin('#2673ff'),
  ROUGE = lin('#e3202d'),
  GRIS = lin('#a3aebd'),
  VERT = lin('#4fd67e'),
  BLANC = [1, 1, 1];
export const TEINTE = {
  fantassin: ROUGE,
  rat: lin('#c92230'),
  loup: lin('#d11a2b'),
  brute: lin('#cc1626'),
  bouclier: lin('#e0202e'),
  chevalier: lin('#b80f1f'),
  archer: lin('#f0353a'),
  bombeur: lin('#f04a24'),
  chaman: lin('#d81a4a'),
  chauvesouris: lin('#c81a3a'),
  drake: lin('#e02418'),
  gelee: lin('#ff2f45'),
  geleette: lin('#ff4a58'),
  spectre: lin('#ff5468'),
  squelette: lin('#d2262f'),
  necro: lin('#b8123c'),
  cavalier: lin('#c8141f'),
  mage: lin('#d02058'),
  golem: lin('#c4202a'),
  tour: ROUGE,
  baliste: ROUGE,
  gobelin: lin('#ff8a1c'),
};
export const PAS = { rat: 24, loup: 15, brute: 7.5, golem: 5, cavalier: 13, chauvesouris: 17, drake: 7, geleette: 13, gelee: 9 };
export const E = {
  bleu: rgb('#3f8cff'),
  azur: rgb('#2f7bff'),
  cyan: rgb('#7fe3ff'),
  rouge: rgb('#f3141f'),
  rougeV: rgb('#e3212f'),
  gelee: rgb('#46c832'),
  or: rgb('#ffc23a'),
  orV: rgb('#ffe9a8'),
  vert: rgb('#5fe08a'),
  violet: rgb('#a35cff'),
  blanc: [1, 1, 1],
  creme: rgb('#fff2cf'),
  noir: [0, 0, 0],
  fumee: rgb('#e6dccb'),
  gris: rgb('#aab4c2'),
  glace: rgb('#bfefff'),
  orange: rgb('#ff8a2a'),
  sombre: rgb('#4a4350'),
  rayon: rgb('#ff35c2'),
  balle: rgb('#ffa012'),
};
export const PORTES = { bon: rgb('#1f9bff'), mauvais: rgb('#ff2f3c'), buff: rgb('#ffae1a'), cache: rgb('#8a46ff') };
export const BUFFS = {
  cadence: ['Cadence', '+25 %'],
  degats: ['Dégâts', '+25 %'],
  portee: ['Portée', '+25 %'],
  bouclier: ['Bouclier', '+10'],
  arme: ['Armes', '+2 niv.'],
  ultime: ['Ultime', 'prêt'],
};
export const CWEAPON = Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, rgb(w.color)]));
