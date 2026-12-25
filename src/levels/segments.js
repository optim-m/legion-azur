// Bibliothèque de séquences. Chaque séquence pose une situation avec un VRAI choix (où tirer, quelle voie, quel risque).
// c : contexte (voir gen.js). La fonction reçoit z (début) et renvoie la longueur consommée.
const S = {};
export const SEGMENTS = S;
const def = (id, tags, fn, o = {}) => { S[id] = { id, tags, fn, min: o.min || 1, w: o.w || 10, modes: o.modes || ['assaut', 'siege', 'boss'], trap: !!o.trap }; };

def('ouverture', ['porte'], (c, z) => { // multiplier petit ou ajouter gros : le calcul dépend de l'effectif
  const b = c.E < 22 ? 3 : 2; c.pair(z + 10, ['x', b], ['+', c.nice(c.E * (b - 1) * c.r.range(0.7, 1.35) * c.gk)]);
  c.H(0, z + 27, 0.55, { role: 'grunt' }); c.grow(c.E * (b - 1) * 0.85); return 36;
}, { w: 0 });

def('duelPortes', ['porte'], (c, z) => { const a = c.nice(c.E * c.r.range(0.3, 0.6)); c.H(-c.q, z + 8, 0.5, { role: 'grunt' }); c.H(c.q, z + 14, 0.5, { role: 'any' }); c.pair(z + 26, ['+', a, { grow: 1 }], ['+', c.nice(a * 0.45), { grow: 0.45 }]); c.H(0, z + 40, 0.8, { role: 'any' }); c.grow(a * 1.2); return 52; });

def('fourche', ['mur'], (c, z) => { // muret central : prisonniers sous le feu, ou arme gardée par une brute
  const s = c.side(); c.wall(0, z + 6, 24); c.neutral(-s * c.q, z + 14, c.nice(c.E * 0.45)); c.H(-s * c.q, z + 24, 0.5, { role: 'ranged', shape: 'ligne' });
  c.crate(s * c.q, z + 12, 0.8, c.arme()); c.H(s * c.q, z + 24, 0.65, { role: 'tank' }); c.H(0, z + 42, 0.6, { role: 'fast' }); c.grow(c.E * 0.25); return 52; }, { w: 13 });

def('barilGardien', ['baril'], (c, z) => { if (c.n === 1) c.add({ k: 'tip', z: z - 22, txt: 'Vos soldats tirent droit devant. Alignez-vous sur le baril : il contient une arme' }); c.crate(0, z + 14, c.n === 1 ? 0.7 : 1.15, c.arme()); c.H(-c.q, z + 13, 0.55, { role: 'grunt' }); c.H(c.q, z + 17, 0.55, { role: 'fast' }); c.pair(z + 32, ['+', c.nice(c.E * 0.4), { grow: 0.8 }], ['buff', c.buff()]); c.grow(c.E * 0.3); return 42; }, { w: 13 });

def('murBoucliers', ['bouclier'], (c, z) => { c.H(0, z + 16, 0.8, { type: c.has('bouclier') || c.pick('tank'), shape: 'ligne', w: c.hw - 1 }); c.H(0, z + 20, 0.45, { role: 'ranged', shape: 'ligne', w: c.hw - 1.5 }); c.bombe(c.r.pick([-c.q, 0, c.q]), z + 13.5); c.pair(z + 34, ['+', c.nice(c.E * 0.5)], ['x', c.E < 50 ? 2 : 1.5]); c.grow(c.E * 0.45); return 44; }, { min: 3 });

def('essaim', ['nuee'], (c, z) => { const t = c.pick('fast'); for (let i = 0; i < 4; i++) c.H((i % 2 ? 1 : -1) * c.q * c.r.range(0.6, 1.1), z + 9 + i * 7, 0.42, { type: t, shape: 'colonne', w: 1.2, aggro: 22 }); c.neutral(0, z + 24, c.nice(c.E * 0.3)); c.pair(z + 42, ['+', c.nice(c.E * 0.35), { grow: 1 }], ['+', c.nice(c.E * 0.2), { grow: 2 }]); c.grow(c.E * 0.4); return 50; });

def('tours', ['structure'], (c, z) => { const t = c.pick('structure') || 'tour'; c.one(t, -c.hw + 1.1, z + 20); c.one(t, c.hw - 1.1, z + 24); c.H(0, z + 18, 0.5, { role: 'ranged' }); c.gate(0, z + 30, c.W * 0.4, '+', c.nice(c.E * 0.6)); c.H(0, z + 40, 0.6, { role: 'grunt' }); c.grow(c.E * 0.4); return 50; }, { min: 4 });

def('chaman', ['elite'], (c, z) => { const t = c.pick('support') || 'chaman'; c.H(0, z + 15, 0.9, { role: 'grunt', shape: 'arc', w: c.hw * 0.7 }); c.one(t, 0, z + 21); c.bombe(c.side() * c.q, z + 15); c.pair(z + 36, ['+', c.nice(c.E * 0.5), { grow: 0.7 }], ['buff', c.buff()]); c.grow(c.E * 0.35); return 46; }, { min: 5 });

def('kamikazes', ['explosif'], (c, z) => { c.H(0, z + 14, 0.9, { mix: [['bombeur', 1], [c.pick('grunt'), 5]], w: 2 }); c.H(-c.q, z + 25, 0.5, { mix: [['bombeur', 1], [c.pick('fast'), 4]] }); c.H(c.q, z + 25, 0.5, { mix: [['bombeur', 1], [c.pick('fast'), 4]] }); c.pair(z + 38, ['+', c.nice(c.E * 0.5)], ['+', c.nice(c.E * 0.15), { grow: 2.2 }]); c.grow(c.E * 0.4); return 46; }, { min: 2 });

def('porteInvestir', ['porte'], (c, z) => { // portes négatives à retourner en tirant dessus
  const v = c.nice(c.E * 0.35); if (c.n <= 2) c.add({ k: 'tip', z: z - 30, txt: 'Porte négative ? Tirez dessus : sa valeur remonte et devient positive' }); c.pair(z + 24, ['-', v, { grow: 2.4 }], ['-', c.nice(v * 0.4), { grow: 0.8 }]); c.H(c.side() * c.q, z + 14, 0.4, { role: 'grunt' }); c.H(0, z + 38, 0.75, { role: 'any' }); c.grow(c.E * 0.3); return 48; }, { min: 2, w: 12 });

def('triplePorte', ['porte'], (c, z) => { const w = c.W / 3 - 0.3, x = c.W / 3; const L = c.r.shuffle([['+', c.nice(c.E * 0.7)], ['/', 2], ['x', c.E < 60 ? 2 : 1.5]]); L.forEach((g, i) => c.gate((i - 1) * x, z + 16, w, g[0], g[1], { pair: 1, move: g[0] === '/' ? null : { amp: 0, per: 4 } })); c.H(0, z + 30, 0.8, { role: 'any' }); c.H(c.side() * c.q, z + 38, 0.45, { role: 'fast' }); c.grow(c.E * 0.55); return 48; }, { modes: ['assaut', 'siege', 'boss', 'poursuite'] });

def('couloirPieges', ['piege'], (c, z) => { // le butin est posé là où ça fait mal
  let zz = z + 8; if (c.n <= 14) c.add({ k: 'tip', z: z - 36, txt: 'Pièges : serrez les rangs (bouton Formation). En ligne large, le tir est 20 % plus rapide' }); for (let i = 0; i < 4; i++) { c.trap(zz, i); if (i === 1) c.neutral(c.side() * c.q, zz + 5, c.nice(c.E * 0.35)); if (i === 2) c.H(0, zz + 5, 0.35, { role: 'fast' }); zz += 9; } c.pair(zz + 4, ['+', c.nice(c.E * 0.5)], ['buff', c.buff()]); c.grow(c.E * 0.45); return 52; }, { trap: true, w: 12, modes: ['assaut', 'siege', 'boss', 'poursuite'] });

def('gobelin', ['tresor'], (c, z) => { c.one('gobelin', 0, z + 15); c.H(-c.q, z + 20, 0.5, { role: 'grunt' }); c.H(c.q, z + 27, 0.5, { role: 'any' }); c.pair(z + 38, ['+', c.nice(c.E * 0.4), { grow: 0.8 }], ['+', c.nice(c.E * 0.55)]); c.grow(c.E * 0.35); return 48; }, { w: 6 });

def('duoBrutes', ['elite'], (c, z) => { const t = c.pick('tank'); c.H(-c.q, z + 17, 0.55, { type: t }); c.H(c.q, z + 17, 0.55, { type: t }); c.crate(0, z + 12, 0.7, { t: 'soin', n: c.nice(c.E * 0.4) }); c.H(0, z + 30, 0.7, { role: 'grunt' }); c.gate(c.side() * c.q, z + 40, c.W / 2 - 0.6, '+', c.nice(c.E * 0.4)); c.grow(c.E * 0.35); return 50; });

def('charge', ['charge'], (c, z) => { const t = c.pick('charger'); for (let i = 0; i < 3; i++) c.H((i - 1) * c.W * 0.3, z + 14 + i * 7, 0.34, { type: t, w: 1 }); c.trap(z + 24, 0); c.pair(z + 38, ['+', c.nice(c.E * 0.5)], ['x', c.E < 45 ? 2 : 1.5]); c.grow(c.E * 0.45); return 48; }, { min: 4, trap: true });

def('sacrifice', ['choix'], (c, z) => { // perdre des hommes pour une carte supplémentaire
  const s = c.side(); c.wall(0, z + 8, 20); c.gate(s * c.q, z + 11, c.W / 2 - 0.9, '-', c.nice(c.E * 0.3)); c.crate(s * c.q, z + 21, 0.55, { t: 'relique' }); c.H(-s * c.q, z + 16, 0.45, { role: 'grunt' }); c.gate(-s * c.q, z + 25, c.W / 2 - 0.9, '+', c.nice(c.E * 0.35)); c.H(0, z + 38, 0.7, { role: 'any' }); c.grow(c.E * 0.1); return 48; }, { min: 3, w: 9 });

def('embuscade', ['flanc'], (c, z) => { c.neutral(0, z + 14, c.nice(c.E * 0.5)); c.add({ k: 'embuscade', z: z + 14 - 6 + 50, delay: 0, hordes: [c.mk(-c.hw + 1, 0, 0.4, { role: 'fast', flank: 1, dz: 44 }), c.mk(c.hw - 1, 0, 0.4, { role: 'fast', flank: 1, dz: 46 })] }); c.H(0, z + 32, 0.7, { role: 'any' }); c.pair(z + 42, ['+', c.nice(c.E * 0.35), { grow: 1 }], ['buff', c.buff()]); c.grow(c.E * 0.5); return 50; }, { min: 3 });

def('geant', ['elite'], (c, z) => { // un colosse : le brûler à temps, ou le contourner par les pièges
  const t = c.has('golem') || c.has('brute') || 'brute'; const s = c.side(); c.H(s * c.q * 0.6, z + 26, 0.95, { type: t }); c.trapAt(z + 20, -s * c.q, c.W * 0.4); c.crate(-s * c.q, z + 30, 0.6, { t: 'pouvoir' }); c.pair(z + 42, ['+', c.nice(c.E * 0.55)], ['+', c.nice(c.E * 0.2), { grow: 2 }]); c.grow(c.E * 0.4); return 50; }, { min: 6, trap: true });

def('escadrille', ['volant'], (c, z) => { const t = c.pick('fly'); if (!t) return S.duelPortes.fn(c, z); c.H(-c.q, z + 14, 0.5, { type: t, aggro: 24 }); c.H(c.q, z + 20, 0.5, { type: t, aggro: 24 }); c.trap(z + 22, 1); c.H(0, z + 32, 0.5, { type: t, aggro: 24 }); c.pair(z + 40, ['+', c.nice(c.E * 0.45), { grow: 0.5 }], ['x', c.E < 45 ? 2 : 1.5]); c.grow(c.E * 0.45); return 48; }, { trap: true });

def('champDeTir', ['baril', 'choix'], (c, z) => { // cinq barils, le temps d'en briser deux ou trois
  const n = c.W > 9.5 ? 5 : 4, w = c.W / n; const L = c.r.shuffle([c.arme(), { t: 'soldats', n: c.nice(c.E * 0.45) }, { t: 'pouvoir' }, { t: 'or', n: 40 }, { t: 'soldats', n: c.nice(c.E * 0.25) }]); for (let i = 0; i < n; i++) c.crate(-c.hw + w * (i + 0.5), z + 17 + (i % 2) * 1.6, 0.42, L[i], { r: Math.min(0.85, w / 2 - 0.08) }); c.H(0, z + 30, 0.75, { role: 'any' }); c.H(c.side() * c.q, z + 40, 0.4, { role: 'ranged' }); c.grow(c.E * 0.35); return 50; }, { w: 12, modes: ['assaut', 'siege', 'boss', 'poursuite'] });

def('bataille', ['horde'], (c, z) => { c.H(-c.q, z + 14, 0.5, { role: 'grunt' }); c.H(c.q, z + 14, 0.5, { role: 'grunt' }); c.H(0, z + 21, 0.7, { role: 'any' }); c.pair(z + 27, ['x', c.E < 60 ? 2 : 1.5], ['+', c.nice(c.E * 0.8)], c.r.chance(0.3)); c.H(0, z + 42, 1.1, { role: 'grunt' }); c.grow(c.E * 0.7); return 54; }, { w: 13 });

def('bombes', ['explosif', 'baril'], (c, z) => { c.H(-c.q * 0.9, z + 15, 0.8, { role: 'grunt' }); c.bombe(-c.q * 0.9, z + 13); c.H(c.q * 0.9, z + 24, 0.8, { role: 'any' }); c.bombe(c.q * 0.9, z + 22); c.gate(0, z + 34, c.W * 0.36, '+', c.nice(c.E * 0.6), { move: { amp: c.W * 0.25, per: 4.5 } }); c.grow(c.E * 0.35); return 44; });

def('echelle', ['porte'], (c, z) => { // sprint de calcul mental
  const e = c.E; c.pair(z + 8, ['+', c.nice(e * 0.35)], ['x', e < 60 ? 2 : 1.5]); c.pair(z + 18, ['/', 2], ['-', c.nice(e * 0.45), { grow: 1.2 }]); c.pair(z + 28, ['+', c.nice(e * 0.8)], ['x', e < 60 ? 2 : 1.5]); c.H(0, z + 42, 1.15, { role: 'any' }); c.grow(e * 0.8); return 52; }, { w: 8, min: 2, modes: ['assaut', 'siege', 'boss', 'poursuite'] });

def('passerelle', ['piege', 'mur'], (c, z) => { const s = c.side(); c.wall(0, z + 6, 30); c.trapAt(z + 13, s * c.q, c.W * 0.42); c.trapAt(z + 24, s * c.q, c.W * 0.42); c.crate(s * c.q, z + 31, 0.7, c.arme()); c.H(-s * c.q, z + 14, 0.5, { role: 'grunt' }); c.H(-s * c.q, z + 24, 0.5, { role: 'tank' }); c.gate(-s * c.q, z + 33, c.W / 2 - 0.9, '+', c.nice(c.E * 0.4)); c.grow(c.E * 0.35); return 44; }, { trap: true, modes: ['assaut', 'siege', 'boss', 'poursuite'] });

def('artillerie', ['structure'], (c, z) => { c.one('baliste', -c.q, z + 30); c.one('baliste', c.q, z + 30); c.H(0, z + 15, 0.55, { role: 'grunt' }); c.H(0, z + 25, 0.5, { type: c.has('bouclier') || c.pick('tank'), shape: 'ligne' }); c.pair(z + 40, ['+', c.nice(c.E * 0.55)], ['buff', c.buff()]); c.grow(c.E * 0.35); return 48; }, { min: 14 });

def('necropole', ['elite'], (c, z) => { c.one('necro', c.side() * c.q, z + 24); c.H(0, z + 14, 0.6, { role: 'grunt' }); c.bombe(0, z + 22); c.neutral(-c.q, z + 32, c.nice(c.E * 0.35)); c.pair(z + 42, ['+', c.nice(c.E * 0.45), { grow: 1 }], ['+', c.nice(c.E * 0.6)]); c.grow(c.E * 0.45); return 50; }, { min: 50, w: 12 });

def('mages', ['controle'], (c, z) => { const t = c.has('mage') || c.pick('ranged'); c.one(t, -c.q, z + 22); c.one(t, c.q, z + 22); c.H(0, z + 16, 0.8, { role: 'tank' }); c.crate(c.side() * c.q, z + 14, 0.5, { t: 'soldats', n: c.nice(c.E * 0.35) }); c.pair(z + 38, ['x', c.E < 50 ? 2 : 1.5], ['+', c.nice(c.E * 0.7)]); c.grow(c.E * 0.5); return 46; }, { min: 8 });

def('prisonniers', ['prisonnier'], (c, z) => { // trois groupes gris, chacun sous une menace différente
  c.neutral(-c.q * 1.1, z + 14, c.nice(c.E * 0.3)); c.H(-c.q, z + 20, 0.45, { role: 'fast' }); c.neutral(c.q * 1.1, z + 22, c.nice(c.E * 0.4)); c.trapAt(z + 22, c.q * 1.1, c.W * 0.34); c.neutral(-c.q * 0.3, z + 34, c.nice(c.E * 0.3)); c.H(0, z + 40, 0.75, { role: 'any' }); c.grow(c.E * 0.6); return 50; }, { trap: true, modes: ['assaut', 'siege', 'boss', 'poursuite'] });

// --- séquences de poursuite : peu de tir, beaucoup de décisions rapides
const P = { modes: ['poursuite'] };
def('p_portes', ['porte'], (c, z) => { c.pair(z + 8, ['x', c.E < 70 ? 2 : 1.5], ['+', c.nice(c.E * 0.7)]); c.trap(z + 20, 0); c.pair(z + 32, ['+', c.nice(c.E * 0.4), { grow: 0.8 }], ['/', 2]); c.grow(c.E * 0.8); return 40; }, { ...P, w: 14, trap: true });
def('p_bombes', ['baril'], (c, z) => { const s = c.side(); c.bombe(s * c.q, z + 14, 0.5); c.neutral(-s * c.q, z + 14, c.nice(c.E * 0.4)); c.trap(z + 26, 1); c.pair(z + 36, ['+', c.nice(c.E * 0.5)], ['buff', c.buff()]); c.grow(c.E * 0.5); return 42; }, { ...P, w: 14, trap: true });
def('p_mur', ['mur'], (c, z) => { const s = c.side(); c.wall(0, z + 6, 26); c.trapAt(z + 14, s * c.q, c.W * 0.36); c.gate(s * c.q, z + 26, c.W / 2 - 0.9, 'x', c.E < 70 ? 2 : 1.5); c.H(-s * c.q, z + 18, 0.35, { role: 'grunt' }); c.gate(-s * c.q, z + 26, c.W / 2 - 0.9, '+', c.nice(c.E * 0.55)); c.grow(c.E * 0.65); return 38; }, { ...P, w: 14, trap: true });
def('p_barrage', ['horde'], (c, z) => { c.H(0, z + 14, 0.5, { role: 'any', shape: 'ligne', w: c.hw - 1 }); c.bombe(0, z + 12, 0.4); c.neutral(c.side() * c.q, z + 24, c.nice(c.E * 0.35)); c.pair(z + 34, ['+', c.nice(c.E * 0.3), { grow: 1.4 }], ['+', c.nice(c.E * 0.5)]); c.grow(c.E * 0.55); return 40; }, { ...P, w: 12 });
def('p_slalom', ['piege'], (c, z) => { for (let i = 0; i < 4; i++) c.trapAt(z + 8 + i * 7.5, (i % 2 ? 1 : -1) * c.q * 0.9, c.W * 0.5); c.neutral(c.q, z + 15, c.nice(c.E * 0.2)); c.neutral(-c.q, z + 22, c.nice(c.E * 0.2)); c.pair(z + 42, ['+', c.nice(c.E * 0.6)], ['x', c.E < 40 ? 2 : 1.5]); c.grow(c.E * 0.8); return 48; }, { ...P, w: 12, trap: true });
