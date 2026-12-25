// 10 mondes. theme = décor (rendu). pool = [ennemi, premier niveau du monde où il apparaît, poids].
// traps = pièges propres au monde. rule = particularité de terrain appliquée par le moteur.
export const WORLDS = [
  { id: 1, nom: 'Pont Royal', theme: 'pont', music: 0, boss: 'capitaine', rule: null, ruleTxt: 'Murets et herses : choisissez votre couloir tôt.', traps: ['pics', 'scie', 'marteau'],
    pool: [['fantassin', 1, 10], ['rat', 1, 5], ['brute', 1, 3], ['archer', 2, 4], ['bombeur', 2, 4], ['bouclier', 3, 4], ['chevalier', 5, 4], ['chaman', 6, 2], ['cavalier', 8, 2]],
    noms: ['Les Premières Marches', 'Tonneaux et Trahisons', 'Tenir le Parapet', 'Mille Bottes Derrière', 'Le Sergent Écarlate', 'La Cour des Rats', 'La Herse Noire', 'Deux Voies, Un Choix', 'Nuit de Garde', 'La Place d’Armes', 'Le Dernier Tablier', 'Capitaine Bélier'] },
  { id: 2, nom: 'Forêt des Ronces', theme: 'foret', music: 1, boss: 'sylve', rule: 'rondins', ruleTxt: 'Des rondins dévalent la piste.', traps: ['rondins', 'pics', 'mine'],
    pool: [['fantassin', 1, 8], ['loup', 1, 7], ['archer', 1, 5], ['gelee', 2, 4], ['brute', 2, 3], ['bombeur', 3, 4], ['chaman', 4, 3], ['bouclier', 4, 3], ['chauvesouris', 6, 4], ['golem', 10, 1]],
    noms: ['L’Orée Rouge', 'La Meute', 'Le Camp Retranché', 'Courez, la Forêt Bouge', 'Le Chaman aux Bois', 'Clairière Piégée', 'La Palissade', 'Rondins en Cascade', 'Lune Pleine', 'Le Cercle de Pierres', 'Au Cœur des Ronces', 'Père des Ronces'] },
  { id: 3, nom: 'Canyon Brûlé', theme: 'canyon', music: 2, boss: 'ver', rule: 'sable', ruleTxt: 'Les sables mouvants ralentissent l’escouade.', traps: ['sable', 'scie', 'mine'],
    pool: [['rat', 1, 7], ['fantassin', 1, 8], ['cavalier', 1, 4], ['archer', 1, 4], ['chevalier', 2, 5], ['bombeur', 2, 4], ['tour', 3, 2], ['brute', 3, 3], ['drake', 7, 2], ['baliste', 6, 2]],
    noms: ['Le Défilé', 'Cavaliers à Midi', 'Fort Poussière', 'La Tempête Arrive', 'La Tour Penchée', 'L’Arène de Sel', 'Portes d’Ocre', 'Le Nid de Drakes', 'Bivouac Assiégé', 'Mirages', 'La Gorge du Diable', 'Ver des Dunes'] },
  { id: 4, nom: 'Glacier Hurlant', theme: 'glacier', music: 3, boss: 'yeti', rule: 'glace', ruleTxt: 'La glace fait glisser : anticipez vos virages.', traps: ['glace', 'pics', 'rondins'],
    pool: [['fantassin', 1, 7], ['loup', 1, 7], ['mage', 1, 4], ['bouclier', 1, 5], ['chauvesouris', 2, 5], ['chevalier', 3, 5], ['brute', 3, 4], ['golem', 6, 2], ['chaman', 5, 2], ['drake', 9, 2]],
    noms: ['Premier Givre', 'Le Souffle des Mages', 'Bastion Blanc', 'Avalanche', 'Le Colosse de Neige', 'Lac Gelé', 'Le Mur du Nord', 'Vent de Travers', 'Aurore de Sang', 'La Fosse aux Loups', 'Crête Tranchante', 'Roi Yéti'] },
  { id: 5, nom: 'Volcan Carmin', theme: 'volcan', music: 4, boss: 'hydre', rule: 'lave', ruleTxt: 'Les fissures de lave s’ouvrent en rythme.', traps: ['lave', 'marteau', 'mine'],
    pool: [['fantassin', 1, 6], ['bombeur', 1, 7], ['drake', 1, 3], ['brute', 1, 5], ['chevalier', 1, 5], ['rat', 1, 6], ['golem', 3, 3], ['tour', 2, 3], ['baliste', 5, 2], ['cavalier', 4, 3], ['chaman', 4, 3]],
    noms: ['Terre Brûlante', 'Mèches Courtes', 'La Forge Assiégée', 'L’Éruption', 'Golem de Basalte', 'Cratère', 'Porte d’Obsidienne', 'Pluie de Cendres', 'Le Pont de Magma', 'Le Chaudron', 'La Gueule Ouverte', 'Hydre de Magma'] },
  { id: 6, nom: 'Marais Toxique', theme: 'marais', music: 5, boss: 'crapaud', rule: 'poison', ruleTxt: 'Les nappes de poison rongent l’escouade.', traps: ['poison', 'pics', 'rondins'],
    pool: [['gelee', 1, 8], ['rat', 1, 6], ['squelette', 1, 6], ['chaman', 1, 4], ['archer', 1, 4], ['spectre', 3, 4], ['brute', 2, 4], ['bombeur', 2, 5], ['necro', 5, 2], ['golem', 8, 2], ['chauvesouris', 2, 4]],
    noms: ['Eaux Troubles', 'Division', 'Les Pilotis', 'La Boue Monte', 'La Sorcière des Vases', 'L’Île aux Gelées', 'La Digue', 'Brume Jaune', 'Feux Follets', 'La Mare Sans Fond', 'Racines Noires', 'Reine Crapaud'] },
  { id: 7, nom: 'Cité de Fer', theme: 'cite', music: 6, boss: 'colosse', rule: 'laser', ruleTxt: 'Des lasers balaient les rues en rythme.', traps: ['laser', 'scie', 'marteau', 'mine'],
    pool: [['chevalier', 1, 8], ['bouclier', 1, 7], ['tour', 1, 4], ['baliste', 1, 3], ['fantassin', 1, 6], ['cavalier', 2, 4], ['archer', 1, 5], ['bombeur', 2, 5], ['drake', 4, 3], ['golem', 4, 3], ['mage', 6, 3]],
    noms: ['Faubourg Rouillé', 'Mur de Boucliers', 'Barricade 7', 'Sirènes', 'La Garde d’Acier', 'Place des Rouages', 'La Grande Écluse', 'Tirs Croisés', 'Couvre-feu', 'La Fonderie', 'Avenue des Canons', 'Colosse de Fer'] },
  { id: 8, nom: 'Îles Célestes', theme: 'iles', music: 7, boss: 'griffon', rule: 'vent', ruleTxt: 'Le vent pousse l’escouade et le sol a des trous.', traps: ['trou', 'vent', 'scie'],
    pool: [['chauvesouris', 1, 8], ['drake', 1, 5], ['fantassin', 1, 6], ['archer', 1, 5], ['spectre', 1, 4], ['bouclier', 2, 5], ['cavalier', 3, 4], ['mage', 2, 4], ['golem', 5, 3], ['chaman', 3, 3], ['loup', 1, 5]],
    noms: ['Au-dessus des Nuages', 'Bourrasques', 'Le Belvédère', 'Les Îles Tombent', 'Le Nid', 'L’Anneau Flottant', 'Les Portes du Ciel', 'Ponts Brisés', 'Nuit d’Orage', 'L’Œil du Vent', 'La Dernière Marche', 'Griffon Tempête'] },
  { id: 9, nom: 'Nécropole', theme: 'necropole', music: 8, boss: 'liche', rule: 'tombes', ruleTxt: 'Les morts se relèvent. Tuez les nécromanciens d’abord.', traps: ['pics', 'poison', 'marteau'],
    pool: [['squelette', 1, 10], ['spectre', 1, 7], ['necro', 1, 4], ['chevalier', 1, 5], ['chauvesouris', 1, 5], ['bombeur', 2, 5], ['cavalier', 2, 4], ['golem', 3, 3], ['chaman', 3, 3], ['mage', 4, 3], ['gelee', 3, 3]],
    noms: ['Le Portail d’Os', 'Ils Se Relèvent', 'La Crypte Assiégée', 'La Marée d’Os', 'Le Fossoyeur', 'Le Jardin des Tombes', 'Le Mausolée', 'Voiles et Murmures', 'Minuit Rouge', 'Le Bal des Spectres', 'Les Catacombes', 'Liche Impératrice'] },
  { id: 10, nom: 'Citadelle Carmin', theme: 'citadelle', music: 9, boss: 'empereur', rule: 'lave', ruleTxt: 'Tous les pièges, toutes les armées.', traps: ['laser', 'lave', 'scie', 'marteau', 'trou'],
    pool: [['chevalier', 1, 8], ['fantassin', 1, 8], ['bouclier', 1, 6], ['cavalier', 1, 5], ['drake', 1, 5], ['golem', 1, 4], ['necro', 1, 3], ['spectre', 1, 5], ['bombeur', 1, 6], ['mage', 1, 4], ['tour', 1, 3], ['baliste', 1, 3], ['rat', 1, 6], ['chaman', 1, 3], ['loup', 1, 5]],
    noms: ['L’Avant-Garde', 'Les Quatre Bannières', 'La Brèche', 'L’Armée Entière', 'Les Jumeaux Carmin', 'La Cour Impériale', 'Les Sept Portes', 'Sans Repos', 'L’Escalier Rouge', 'La Garde Personnelle', 'La Salle du Trône', 'Empereur Carmin'] },
];
// Modes de jeu : 12 niveaux par monde, jamais deux fois le même mode à la suite.
export const MODES = {
  assaut:    { nom: 'Assaut',     desc: 'Avancez, grossissez, écrasez la dernière horde.' },
  defense:   { nom: 'Défense',    desc: 'Tenez le rempart contre toutes les vagues.' },
  poursuite: { nom: 'Poursuite',  desc: 'Une horde géante vous talonne. Grossissez avant de lui faire face.' },
  arene:     { nom: 'Arène',      desc: 'Déplacement libre. Un cercle rouge montre où chaque groupe va surgir.' },
  siege:     { nom: 'Siège',      desc: 'Brisez les portes de la forteresse sous le feu.' },
  boss:      { nom: 'Boss',       desc: 'Une montée en puissance, puis le duel.' },
};
export const MODE_ORDER = ['assaut', 'assaut', 'defense', 'poursuite', 'boss', 'arene', 'siege', 'assaut', 'defense', 'arene', 'poursuite', 'boss'];
export const AMBIANCES = ['jour', 'crepuscule', 'nuit', 'tempete'];
// Mutateurs : une règle spéciale annoncée dans la fiche de mission.
export const MUTATORS = {
  veloce:   { nom: 'Pas de charge', desc: 'Les ennemis avancent 30 % plus vite.' },
  geants:   { nom: 'Géants', desc: 'Deux fois plus d’élites, moitié moins de fantassins.' },
  masque:   { nom: 'Portes masquées', desc: 'Une porte sur deux cache sa valeur jusqu’au dernier moment.' },
  dore:     { nom: 'Ruée vers l’or', desc: 'Or ×2, un gobelin au trésor garanti.' },
  volatile: { nom: 'Volatile', desc: 'Les ennemis explosent en mourant.' },
  brume:    { nom: 'Brume', desc: 'Visibilité réduite.' },
  etroit:   { nom: 'Passage étroit', desc: 'La carte est plus étroite.' },
  pieges:   { nom: 'Champ de pièges', desc: 'Deux fois plus de pièges, +1 autel.' },
  arsenal:  { nom: 'Arsenal', desc: 'Deux fois plus de barils d’armes.' },
  nuees:    { nom: 'Nuées', desc: 'Deux fois plus d’ennemis, deux fois plus fragiles.' },
};
export const levelId = (w, i) => `${w}-${i}`;
export const LEVELS_PER_WORLD = 12;
export const TOTAL_LEVELS = WORLDS.length * LEVELS_PER_WORLD;
