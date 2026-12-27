// Ennemis. force : soldats perdus au contact ; le nombre au-dessus d'un groupe est la somme des forces de ses membres.
// hp : résistance au tir (1 = un fantassin), avant facteur de niveau. frag : fragilité mesurée (1 = un fantassin, 0 = les tirs compensent tout juste ce qu'il inflige de loin).
// spd : vitesse de marche (unités/s). r : rayon.
// ai : horde | rush | tireur | kamikaze | soin | invocateur | belier | tour | voleur | fantome | mage | serpent
export const ENEMIES = {
  fantassin: { nom: 'Fantassin', fam: 'leger', hp: 1.0, force: 1, frag: 1, spd: 3.0, r: 0.34, ai: 'horde', gold: 1, h: 0.95, desc: 'La base de l’armée rouge.' },
  rat:       { nom: 'Rat de guerre', fam: 'nuee', hp: 0.5, force: 1, frag: 1.9, spd: 6.4, r: 0.26, ai: 'rush', gold: 1, h: 0.45, desc: 'Fonce dès qu’il vous voit, en meute.' },
  loup:      { nom: 'Loup', fam: 'nuee', hp: 0.9, force: 1, frag: 1.05, spd: 7.6, r: 0.36, ai: 'serpent', gold: 2, h: 0.7, desc: 'Zigzague et change de côté jusqu’au contact.' },
  brute:     { nom: 'Brute', fam: 'leger', hp: 11, force: 8, frag: 0.78, spd: 2.5, r: 0.68, ai: 'horde', gold: 8, h: 1.9, elite: 1, desc: 'Vaut huit soldats au contact et encaisse les tirs.' },
  bouclier:  { nom: 'Porte-bouclier', fam: 'bouclier', hp: 0.8, force: 1, frag: 0.35, spd: 2.6, r: 0.42, ai: 'horde', gold: 2, h: 1.0, shield: 1.1, desc: 'Bouclier frontal. Explosifs et tirs plongeants passent outre.' },
  chevalier: { nom: 'Chevalier', fam: 'blinde', hp: 2.6, force: 2, frag: 0.55, spd: 2.8, r: 0.46, ai: 'horde', gold: 4, h: 1.15, desc: 'Armure lourde : perçant, acide ou foudre.' },
  archer:    { nom: 'Archer', fam: 'leger', hp: 0.8, force: 1, frag: 0.2, spd: 2.4, r: 0.34, ai: 'tireur', gold: 2, h: 0.95, range: 15, rate: 2.6, shot: { dmg: 1, speed: 13 }, desc: 'Tire à distance. À éliminer en premier.' },
  bombeur:   { nom: 'Porteur de bombe', fam: 'leger', hp: 1.6, force: 4, frag: 3, spd: 5.0, r: 0.38, ai: 'kamikaze', gold: 3, h: 0.95, boom: { r: 2.4, dmg: 14, kill: 6 }, desc: 'Explose à sa mort, y compris au milieu des siens.' },
  chaman:    { nom: 'Chaman', fam: 'leger', hp: 5, force: 3, frag: 0.1, spd: 2.0, r: 0.42, ai: 'soin', gold: 10, h: 1.25, elite: 1, heal: { r: 5, rate: 0.12 }, desc: 'Soigne toute l’armée rouge. Cible prioritaire.' },
  chauvesouris: { nom: 'Chauve-souris', fam: 'volant', hp: 0.6, force: 1, frag: 1.5, spd: 5.2, r: 0.34, ai: 'rush', gold: 2, h: 0.5, fly: 1.5, desc: 'Vole au-dessus des murs et des pièges.' },
  drake:     { nom: 'Drake', fam: 'volant', hp: 10, force: 8, frag: 0, spd: 3.6, r: 0.7, ai: 'tireur', gold: 12, h: 1.2, fly: 2.0, elite: 1, range: 13, rate: 3.2, shot: { dmg: 4, speed: 9, aoe: 1.3 }, desc: 'Crache des boules de feu.' },
  gelee:     { nom: 'Gelée', fam: 'leger', hp: 1.6, force: 3, frag: 0.7, spd: 2.6, r: 0.55, ai: 'horde', gold: 3, h: 0.8, split: { type: 'geleette', n: 3 }, desc: 'Se divise en trois quand elle meurt.' },
  geleette:  { nom: 'Mini-gelée', fam: 'nuee', hp: 0.5, force: 1, frag: 1.8, spd: 4.0, r: 0.3, ai: 'rush', gold: 1, h: 0.4, desc: 'Issue de la division d’une gelée.' },
  spectre:   { nom: 'Spectre', fam: 'spectral', hp: 1.7, force: 2, frag: 0.7, spd: 3.6, r: 0.38, ai: 'fantome', gold: 4, h: 1.05, desc: 'Intouchable une seconde sur trois.' },
  squelette: { nom: 'Squelette', fam: 'leger', hp: 0.75, force: 1, frag: 1.15, spd: 3.2, r: 0.33, ai: 'horde', gold: 1, h: 0.95, rise: 0.35, desc: 'Peut se relever une fois.' },
  necro:     { nom: 'Nécromancien', fam: 'spectral', hp: 8, force: 4, frag: 0, spd: 1.8, r: 0.45, ai: 'invocateur', gold: 14, h: 1.35, elite: 1, summon: { type: 'squelette', n: 4, rate: 4.2 }, desc: 'Relève des squelettes sans arrêt.' },
  cavalier:  { nom: 'Cavalier', fam: 'blinde', hp: 4.4, force: 4, frag: 0.6, spd: 12, r: 0.6, ai: 'belier', gold: 7, h: 1.6, desc: 'Charge en ligne droite. Une bande rouge annonce la charge.' },
  mage:      { nom: 'Mage de givre', fam: 'leger', hp: 4.5, force: 3, frag: 0.75, spd: 2.0, r: 0.4, ai: 'mage', gold: 8, h: 1.2, range: 16, rate: 4.5, desc: 'Gèle une zone au sol : on n’y bouge presque plus.' },
  golem:     { nom: 'Golem', fam: 'blinde', hp: 30, force: 20, frag: 0.35, spd: 1.7, r: 1.05, ai: 'horde', gold: 24, h: 2.6, elite: 1, desc: 'Montagne de pierre. Concentrez le tir ou évitez-le.' },
  tour:      { nom: 'Tour d’archers', fam: 'structure', hp: 14, force: 6, spd: 0, r: 0.8, ai: 'tour', gold: 12, h: 2.8, range: 19, rate: 1.7, shot: { dmg: 1, speed: 14, n: 3 }, desc: 'Fixe, longue portée.' },
  baliste:   { nom: 'Catapulte', fam: 'structure', hp: 18, force: 8, spd: 0, r: 0.9, ai: 'tour', gold: 16, h: 1.7, range: 26, rate: 3.6, lob: { dmg: 8, r: 1.9, flight: 1.5 }, desc: 'Un cercle rouge montre où tombera le rocher.' },
  gobelin:   { nom: 'Gobelin au trésor', fam: 'leger', hp: 16, force: 0, spd: 7.4, r: 0.45, ai: 'voleur', gold: 90, h: 0.9, elite: 1, desc: 'Fuit avec un sac d’or. Attrapez-le.' },
};
// 10 boss, un par monde. attacks : motifs d'attaque joués en boucle, accélérés en phase 2 (50 % PV) et 3 (25 %).
// Motifs : onde (anneau à esquiver par le côté libre), couloirs (bandes rouges), pluie (cercles), charge, eventail (tirs), invoque, balayage, bouclier, aspire, gel, mur
export const BOSSES = {
  capitaine:  { nom: 'Capitaine Bélier',   fam: 'blinde',   hp: 190, r: 1.3, h: 3.2, attacks: ['couloirs', 'invoque', 'charge'], add: 'fantassin', tip: 'Quand il charge, changez de côté au dernier moment.' },
  sylve:      { nom: 'Père des Ronces',    fam: 'boss',     hp: 240, r: 1.6, h: 3.8, attacks: ['pluie', 'invoque', 'mur', 'eventail'], add: 'loup', tip: 'Visez le trou dans ses murs de ronces, ou brisez-les à l’explosif.' },
  ver:        { nom: 'Ver des Dunes',      fam: 'boss',     hp: 280, r: 1.5, h: 3.4, attacks: ['plonge', 'eventail', 'pluie'], add: 'rat', tip: 'Il plonge et ressort sous vos pieds : bougez dès que le sable tremble.' },
  yeti:       { nom: 'Roi Yéti',           fam: 'boss',     hp: 330, r: 1.7, h: 3.9, attacks: ['gel', 'onde', 'couloirs', 'invoque'], add: 'mage', tip: 'Ne restez jamais dans le cercle de givre.' },
  hydre:      { nom: 'Hydre de Magma',     fam: 'boss',     hp: 380, r: 1.9, h: 3.8, attacks: ['eventail', 'pluie', 'balayage'], add: 'drake', tip: 'Son souffle balaie un côté, puis l’autre : traversez dès qu’il frappe.' },
  crapaud:    { nom: 'Reine Crapaud',      fam: 'boss',     hp: 420, r: 1.9, h: 3.0, attacks: ['charge', 'pluie', 'invoque', 'aspire'], add: 'gelee', tip: 'Elle aspire tout. Éloignez-vous en diagonale.' },
  colosse:    { nom: 'Colosse de Fer',     fam: 'structure', hp: 480, r: 1.9, h: 4.4, attacks: ['couloirs', 'bouclier', 'balayage', 'invoque'], add: 'chevalier', tip: 'Son bouclier cède aux explosifs et à la foudre.' },
  griffon:    { nom: 'Griffon Tempête',    fam: 'volant',   hp: 500, r: 1.6, h: 3.2, fly: 1.6, attacks: ['charge', 'eventail', 'couloirs', 'onde'], add: 'chauvesouris', tip: 'Il vole : le givre et la foudre font merveille.' },
  liche:      { nom: 'Liche Impératrice',  fam: 'spectral', hp: 560, r: 1.3, h: 3.6, attacks: ['invoque', 'pluie', 'onde', 'bouclier', 'eventail'], add: 'squelette', tip: 'Ses serviteurs la soignent : abattez-les d’abord. L’arcane la blesse deux fois plus.' },
  empereur:   { nom: 'Empereur Carmin',    fam: 'boss',     hp: 720, r: 1.8, h: 4.4, attacks: ['couloirs', 'pluie', 'charge', 'balayage', 'onde', 'invoque', 'bouclier'], add: 'chevalier', tip: 'Il enchaîne toutes les attaques. Gardez l’ultime pour le moment où il enrage.' },
};
