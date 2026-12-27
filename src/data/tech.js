// Améliorations permanentes de l'armée, achetées en or. fx appliqué par niveau (a : ajout par niveau).
export const TECH = [
  { id: 'effectif', nom: 'Effectif de départ', ic: 'soldat', max: 25, base: 80, k: 1.22, desc: '+2 % de soldats au départ', fx: [{ s: 'start', a: 2 }] },
  { id: 'poudrerie', nom: 'Poudrerie', ic: 'dmg', max: 30, base: 100, k: 1.2, desc: '+4 % de dégâts', fx: [{ s: 'dmg', a: 0.04 }] },
  { id: 'armurerie', nom: 'Armurerie', ic: 'armure', max: 15, base: 140, k: 1.3, desc: '−1 % de pertes', fx: [{ s: 'loss', a: -0.01 }] },
  { id: 'cadence', nom: 'Entraînement au tir', ic: 'rof', max: 20, base: 130, k: 1.25, desc: '+2,5 % de cadence', fx: [{ s: 'rof', a: 0.025 }] },
  { id: 'recrutement', nom: 'Bureau de recrutement', ic: 'recrue', max: 15, base: 150, k: 1.28, desc: '+3 % de soldats : portes +, prisonniers, barils', fx: [{ s: 'gatePlus', a: 0.03 }, { s: 'recruit', a: 0.03 }] },
  { id: 'geometrie', nom: 'Génie des portes', ic: 'porte', max: 12, base: 160, k: 1.3, desc: 'Les portes grandissent 8 % plus vite sous le tir', fx: [{ s: 'gateGrow', a: 0.08 }] },
  { id: 'precision', nom: 'École de précision', ic: 'crit', max: 12, base: 170, k: 1.3, desc: '+1,5 % de critiques', fx: [{ s: 'crit', a: 0.015 }] },
  { id: 'commerce', nom: 'Comptoir commercial', ic: 'or', max: 15, base: 120, k: 1.3, desc: '+5 % d’or', fx: [{ s: 'gold', a: 0.05 }] },
  { id: 'magie', nom: 'Chapelle de guerre', ic: 'ultime', max: 12, base: 180, k: 1.3, desc: 'Ultime chargé 5 % plus vite', fx: [{ s: 'ult', a: 0.05 }] },
  { id: 'logistique', nom: 'Logistique', ic: 'pouvoir', max: 10, base: 200, k: 1.34, desc: 'Pouvoir tactique 4 % plus rapide', fx: [{ s: 'power', a: 0.04 }] },
  { id: 'fortune', nom: 'Bonne étoile', ic: 'elite', max: 8, base: 300, k: 1.45, desc: '+6 % de chances de cartes rares', fx: [{ s: 'luck', a: 0.06 }] },
  { id: 'relance', nom: 'Tables de stratégie', ic: 'relance', max: 2, base: 1500, k: 4, desc: 'Relances à chaque autel : +1', fx: [{ s: 'reroll', a: 1 }] },
];
export const techCost = (t, lvl) => Math.round(t.base * Math.pow(t.k, lvl) / 10) * 10;
