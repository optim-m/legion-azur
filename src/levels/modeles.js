// Modèles d'embranchements. fn({n, t, r, c, rond}) : n = armée attendue, t = croissance visée -> [voie A, voie B] ou null.
// Chaque modèle pose une petite question différente ; gen.js garde les tirages où l'écart entre les deux voies est net.
const M = (r, t) => (t > 3.2 ? r.pick([3, 4, 5]) : t > 2.1 ? r.pick([2, 3, 4]) : t > 1.5 ? r.pick([2, 2, 3]) : r.pick([1.5, 2, 2]));
const buff = (r) => r.pick(['cadence', 'degats', 'bouclier']);
export const MODELES = [
  // une porte contre une porte : multiplier ou ajouter ?
  { id: 'multOuPlus', w: 5, max: 40, fn: ({ n, t, r, rond }) => { const m = M(r, t); return [[{ k: 'x', v: m }], [{ k: '+', v: rond(n * (m - 1) * r.range(0.3, 1.7)) }]]; } },
  // le gros gain est gardé
  { id: 'gainGarde', w: 6, fn: ({ n, t, r, rond }) => [[{ k: 'x', v: M(r, t * 1.4) }, { k: 'r', v: rond(n * r.range(0.4, 1.6)) }], [{ k: '+', v: rond(n * (t - 1) * r.range(0.3, 1.1)) }]] },
  { id: 'gardeDabord', w: 6, min: 2, fn: ({ n, t, r, rond }) => [[{ k: 'r', v: rond(n * r.range(0.35, 0.85)) }, { k: 'x', v: M(r, t * 1.5) }], [{ k: '+', v: rond(n * r.range(0.2, 0.9)) }, { k: '+', v: rond(n * r.range(0.1, 0.5)) }]] },
  // baril : payer ce qu'il reste, garder ce qu'il contient
  { id: 'baril', w: 6, fn: ({ n, t, r, rond }) => [[{ k: 'b', v: rond(n * r.range(0.5, 1.2)), s: rond(n * r.range(0.6, 1.8) * Math.max(0.5, t - 0.9)) }], [{ k: '+', v: rond(n * (t - 1) * r.range(0.3, 1.2)) }]] },
  { id: 'barilArme', w: 4, min: 2, fn: ({ n, t, r, c, rond, arme }) => { if (!arme) return null; return [[{ k: 'b', v: rond(n * r.range(0.4, 0.9)), a: c.arme() }, { k: '+', v: rond(n * (t - 1) * r.range(0.4, 0.9)) }], [{ k: '+', v: rond(n * (t - 1) * r.range(0.4, 1.3)) }]]; } },
  // recrues grises mêlées à des rouges
  { id: 'recrues', w: 5, fn: ({ n, t, r, rond }) => [[{ k: 'g', v: rond(n * (t - 1) * r.range(0.6, 1.4)) }, { k: 'r', v: rond(n * r.range(0.25, 0.8)) }], [{ k: 'x', v: M(r, t) }]] },
  { id: 'recruesOuPlus', w: 3, max: 30, fn: ({ n, t, r, rond }) => [[{ k: 'r', v: rond(n * r.range(0.2, 0.5)) }, { k: 'g', v: rond(n * t * r.range(0.6, 1.3)) }], [{ k: '+', v: rond(n * (t - 1) * r.range(0.4, 1.1)) }]] },
  // l'ordre compte
  { id: 'ordre', w: 4, min: 4, fn: ({ n, t, r, rond }) => { const m = M(r, t * 1.3), v = rond(n * r.range(0.3, 0.8)); return [[{ k: '+', v }, { k: 'x', v: m }], [{ k: 'x', v: m }, { k: '+', v: rond(v * r.range(1, 2.4)) }]]; } },
  { id: 'moinsFois', w: 4, min: 5, fn: ({ n, t, r, rond }) => { const m = M(r, t * 1.5); return [[{ k: '-', v: rond(n * r.range(0.2, 0.5)) }, { k: 'x', v: m }], [{ k: 'x', v: Math.max(2, m - 1) }, { k: '-', v: rond(n * r.range(0.2, 0.9)) }]]; } },
  // pièges : une part, pas un nombre
  { id: 'piegeFois', w: 5, min: 3, fn: ({ n, t, r, rond }) => [[{ k: 'p', v: r.pick([0.2, 0.25, 0.3, 0.4, 0.5]) }, { k: 'x', v: M(r, t * 1.5) }], [{ k: '+', v: rond(n * (t - 1) * r.range(0.3, 1.2)) }]] },
  { id: 'piegeOuRouge', w: 3, min: 6, fn: ({ n, t, r, rond }) => { const v = rond(n * (t - 0.7) * r.range(0.8, 1.6)); return [[{ k: '+', v }, { k: 'p', v: r.pick([0.2, 0.3, 0.4, 0.5]) }], [{ k: '+', v }, { k: 'r', v: rond(n * r.range(0.3, 1.2)) }]]; } },
  // porte qui grossit sous vos tirs : partir de moins pour finir plus haut
  { id: 'porteTir', w: 5, min: 2, fn: ({ n, t, r, rond }) => { const neg = r.chance(0.5); return [[{ k: 't', v: neg ? -rond(n * r.range(0.1, 0.35)) : rond(n * r.range(0.05, 0.3)), c: rond(n * 2 + 20) }, { k: '+', v: rond(n * (t - 1) * r.range(0.3, 0.8)) }], [{ k: '+', v: rond(n * (t - 1) * r.range(0.3, 1.4)) }]]; } },
  // moindre mal
  { id: 'moindreMal', w: 3, min: 7, fn: ({ n, t, r, rond }) => [[{ k: '/', v: r.pick([2, 3]) }, { k: 'x', v: r.pick([3, 4, 5]) }], [{ k: 'r', v: rond(n * r.range(0.6, 1.1)) }, { k: '+', v: rond(n * t * r.range(0.4, 1.2)) }]] },
  // renfort de tir contre effectif
  { id: 'renfort', w: 3, min: 4, fn: ({ n, t, r, rond }) => [[{ k: 'buff', v: buff(r) }, { k: '+', v: rond(n * (t - 1) * r.range(0.5, 1)) }], [{ k: '+', v: rond(n * (t - 1) * r.range(0.6, 1.4)) }, { k: 'r', v: rond(n * r.range(0.2, 0.5)) }]] },
  // baril de poudre au milieu d'une horde
  { id: 'poudre', w: 3, min: 5, fn: ({ n, t, r, rond }) => { const v = rond(n * r.range(0.6, 1.1)); return [[{ k: 'r', v, f: 1 }, { k: 'x', v: M(r, t * 1.7) }], [{ k: 'b', v: rond(n * r.range(0.3, 0.7)), s: rond(n * (t - 0.8) * r.range(0.5, 1.2)) }]]; } },
  // trois étapes de chaque côté
  { id: 'triple', w: 5, min: 10, fn: ({ n, t, r, rond }) => [[{ k: 'x', v: 2 }, { k: 'r', v: rond(n * r.range(0.5, 1.3)) }, { k: '+', v: rond(n * (t - 1) * r.range(0.3, 1)) }], [{ k: 'g', v: rond(n * r.range(0.2, 0.7)) }, { k: 'b', v: rond(n * r.range(0.4, 1)), s: rond(n * r.range(0.4, 1.2)) }, { k: '+', v: rond(n * (t - 1) * r.range(0.2, 0.8)) }]] },
  { id: 'triplePiege', w: 4, min: 16, fn: ({ n, r, rond }) => [[{ k: '+', v: rond(n * r.range(0.4, 1)) }, { k: 'p', v: r.pick([0.2, 0.25, 0.3]) }, { k: 'x', v: r.pick([1.5, 2]) }], [{ k: 'r', v: rond(n * r.range(0.3, 0.7)) }, { k: 'x', v: 2 }, { k: 'r', v: rond(n * r.range(0.3, 1)) }]] },
  { id: 'tripleArme', w: 3, min: 8, fn: ({ n, t, r, c, rond, arme }) => (arme ? [[{ k: '+', v: rond(n * (t - 1) * r.range(0.3, 0.8)) }, { k: 'b', v: rond(n * r.range(0.4, 0.9)), a: c.arme() }], [{ k: 'x', v: 2 }, { k: 'r', v: rond(n * r.range(0.6, 1.3)) }]] : null) },
];
// Premier niveau écrit à la main : 10 soldats, quatre choix lisibles, une armée finale de 100 à battre.
export function SCRIPT_1_1(c, { poserFork, PASSAGES }) {
  c.add({ k: 'tip', z: 2, txt: 'Glissez le doigt pour choisir un côté' }); poserFork(c, [{ k: 'x', v: 3 }], [{ k: '+', v: 10 }]);
  c.add({ k: 'tip', z: c.z - 4, txt: 'Un nombre rouge vous coûte autant de soldats, moins ceux abattus avant le choc' }); c.add({ k: 'horde', x: 0, z: c.z + 16, comp: [['fantassin', 15]], hw: 5, suit: 3, marche: 12, aggro: 26 }); c.best = 24; c.note([['fantassin', 15]]); c.z += 26;
  poserFork(c, [{ k: 'r', v: 25, c: [['fantassin', 25]] }, { k: 'x', v: 2 }], [{ k: '+', v: 20 }, { k: '+', v: 10 }]); PASSAGES.autel(c);
  c.add({ k: 'tip', z: c.z - 4, txt: 'Un baril se brise à coups de fusil : ses soldats vous rejoignent' }); poserFork(c, [{ k: 'b', v: 30, s: 60 }], [{ k: '+', v: 25 }]);
  const r = [['fantassin', 32], ['rat', 10], ['brute', 1]]; c.add({ k: 'horde', x: 0, z: c.z + 16, comp: r, hw: 5, suit: 3, marche: 12, aggro: 26 }); c.note(r); c.best = Math.round(c.best - 22); c.z += 26;
  poserFork(c, [{ k: '+', v: 40 }], [{ k: 'x', v: 2 }, { k: 'r', v: 45, c: [['fantassin', 45]] }]);
}
