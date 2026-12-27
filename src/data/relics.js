// Reliques permanentes : 3 emplacements. Un doublon la fait monter de niveau (5 max, +25 % d'effet par niveau).
export const RELICS = [
  { id: 'corne', nom: 'Corne de guerre', r: 'c', desc: 'Soldats au départ : +{v} %.', v: 6, fx: [{ s: 'start', a: 6 }] },
  { id: 'silex', nom: 'Silex ardent', r: 'c', desc: 'Dégâts +{v} %.', v: 8, fx: [{ s: 'dmg', a: 0.08 }] },
  { id: 'rouage', nom: 'Rouage huilé', r: 'c', desc: 'Cadence +{v} %.', v: 8, fx: [{ s: 'rof', a: 0.08 }] },
  { id: 'botte', nom: 'Bottes ferrées', r: 'c', desc: 'Pertes dues aux pièges −{v} %.', v: 20, fx: [{ s: 'trap', a: -0.2 }] },
  { id: 'bourse', nom: 'Bourse sans fond', r: 'c', desc: 'Or +{v} %.', v: 20, fx: [{ s: 'gold', a: 0.2 }] },
  { id: 'oeil', nom: 'Œil de faucon', r: 'c', desc: 'Critiques +{v} %.', v: 6, fx: [{ s: 'crit', a: 0.06 }] },
  { id: 'plume', nom: 'Plume d’aigle', r: 'c', desc: 'Portée +{v} %.', v: 10, fx: [{ s: 'range', a: 0.1 }] },
  { id: 'marteau', nom: 'Marteau de siège', r: 'c', desc: 'Dégâts +{v} % contre les structures et les barils.', v: 25, fx: [{ s: 'famDmg.structure', a: 0.25 }, { s: 'crate', a: 0.25 }] },
  { id: 'ecaille', nom: 'Écaille de drake', r: 'r', desc: 'Pertes −{v} %.', v: 5, fx: [{ s: 'loss', a: -0.05 }] },
  { id: 'clepsydre', nom: 'Clepsydre', r: 'r', desc: 'Pouvoir tactique {v} % plus rapide.', v: 18, fx: [{ s: 'power', a: 0.18 }] },
  { id: 'etendard', nom: 'Étendard royal', r: 'r', desc: 'Portes +, prisonniers, barils : +{v} % de soldats.', v: 14, fx: [{ s: 'gatePlus', a: 0.14 }, { s: 'recruit', a: 0.14 }] },
  { id: 'dent', nom: 'Dent de loup', r: 'r', desc: 'Dégâts critiques +{v} %.', v: 40, fx: [{ s: 'critMul', a: 0.4 }] },
  { id: 'poudre', nom: 'Poudre noire', r: 'r', desc: 'Dégâts explosifs +{v} %.', v: 18, fx: [{ s: 'typeDmg.explosif', a: 0.18 }] },
  { id: 'cendre', nom: 'Urne de cendres', r: 'r', desc: 'Dégâts de feu +{v} %.', v: 20, fx: [{ s: 'typeDmg.feu', a: 0.2 }] },
  { id: 'cristal', nom: 'Cristal de givre', r: 'r', desc: 'Dégâts de givre +{v} %.', v: 22, fx: [{ s: 'typeDmg.givre', a: 0.22 }] },
  { id: 'bobine', nom: 'Bobine primitive', r: 'r', desc: 'Dégâts de foudre +{v} %.', v: 20, fx: [{ s: 'typeDmg.foudre', a: 0.2 }] },
  { id: 'aiguille', nom: 'Aiguille de titane', r: 'r', desc: 'Dégâts perçants +{v} %.', v: 18, fx: [{ s: 'typeDmg.percant', a: 0.18 }] },
  { id: 'fiole', nom: 'Fiole verte', r: 'r', desc: 'Dégâts d’acide +{v} %.', v: 22, fx: [{ s: 'typeDmg.acide', a: 0.22 }] },
  { id: 'trophee', nom: 'Trophée de boss', r: 'e', desc: 'Dégâts +{v} % contre élites et boss.', v: 20, fx: [{ s: 'elite', a: 0.2 }] },
  { id: 'coeur', nom: 'Cœur de golem', r: 'e', desc: 'Un bouclier absorbe des pertes, jusqu’à {v} % de l’armée. Rechargé en 12 s.', v: 4, fx: [{ s: 'shield', a: 4 }] },
  { id: 'grimoire', nom: 'Grimoire des sables', r: 'e', desc: 'Vous partez avec 1 carte. Cartes rares : +{v} % de chances.', v: 15, fx: [{ s: 'startPerk', a: 1, fixed: 1 }, { s: 'luck', a: 0.15 }] },
  { id: 'crane', nom: 'Crâne murmurant', r: 'e', desc: '{v} % des ennemis tués rejoignent vos rangs.', v: 2, fx: [{ s: 'lifesteal', a: 0.02 }] },
  { id: 'soleil', nom: 'Disque solaire', r: 'l', desc: 'L’ultime se charge {v} % plus vite et démarre à moitié plein.', v: 25, fx: [{ s: 'ult', a: 0.25 }, { s: 'ultStart', a: 50, fixed: 1 }] },
  { id: 'couronne', nom: 'Couronne carmin', r: 'l', desc: 'Dégâts, cadence et portes + : +{v} %.', v: 10, fx: [{ s: 'dmg', a: 0.1 }, { s: 'rof', a: 0.1 }, { s: 'gatePlus', a: 0.1 }] },
];
export const RELIC_MAX = 5;
export const relicPower = (lvl) => 1 + 0.25 * (lvl - 1);
