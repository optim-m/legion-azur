// 6 héros : un passif + un ultime (se charge avec les éliminations).
export const HEROES = {
  azur:    { nom: 'Capitaine Azur', titre: 'Le meneur', unlock: 0, color: '#2f7bff', passif: 'Portes + : 15 % de soldats en plus.', fx: [{ s: 'gatePlus', m: 1.15 }], ult: { id: 'bombardement', nom: 'Bombardement', desc: '8 bombes balaient la carte devant vous.', cost: 100 } },
  boum:    { nom: 'Baronne Boum', titre: 'L’artificière', unlock: 6, color: '#ff8a3c', passif: 'Dégâts explosifs +25 %, barils +40 %.', fx: [{ s: 'typeDmg.explosif', m: 1.25 }, { s: 'crate', m: 1.4 }], ult: { id: 'barils', nom: 'Pluie de barils', desc: '14 barils explosifs tombent sur les groupes les plus denses.', cost: 110 } },
  eira:    { nom: 'Eira la Givrée', titre: 'La gardienne', unlock: 15, color: '#7fe3ff', passif: 'Tous les tirs ralentissent de 12 %.', fx: [{ s: 'slow', a: 0.12 }], ult: { id: 'blizzard', nom: 'Blizzard', desc: 'Gèle tous les ennemis à l’écran pendant 3,5 s.', cost: 100 } },
  titus:   { nom: 'Titus le Roc', titre: 'Le rempart', unlock: 27, color: '#9fb0c4', passif: 'Pertes de soldats −18 %.', fx: [{ s: 'loss', m: 0.82 }], ult: { id: 'phalange', nom: 'Phalange', desc: '4,5 s d’invulnérabilité : l’escouade écrase tout au contact.', cost: 120 } },
  selene:  { nom: 'Séléné l’Oracle', titre: 'La stratège', unlock: 42, color: '#c77dff', passif: '4 cartes au lieu de 3 et 1 relance à chaque autel.', fx: [{ s: 'choices', a: 1 }, { s: 'reroll', a: 1 }], ult: { id: 'temps', nom: 'Distorsion', desc: 'Le temps ralentit de 70 % pendant 5 s, pas vos tirs.', cost: 110 } },
  morwen:  { nom: 'Morwen', titre: 'La nécromancienne', unlock: 60, color: '#62e08a', passif: '3 % des ennemis tués rejoignent l’escouade.', fx: [{ s: 'lifesteal', a: 0.03 }], ult: { id: 'reveil', nom: 'Réveil des morts', desc: 'Les 40 derniers ennemis tués se battent pour vous.', cost: 130 } },
};
// Pouvoirs tactiques : un emplacement, temps de recharge fixe.
export const POWERS = {
  grenade:  { nom: 'Grenade', unlock: 0, cd: 11, desc: 'Explose sur le groupe le plus proche.' },
  bouclier: { nom: 'Mur d’écus', unlock: 4, cd: 16, desc: 'Absorbe toutes les pertes pendant 2,5 s.' },
  ruee:     { nom: 'Ruée', unlock: 9, cd: 9, desc: 'Déplacement ×2,5 et aucun dégât de piège pendant 1,8 s.' },
  tourelle: { nom: 'Tourelle', unlock: 17, cd: 18, desc: 'Une tourelle vous suit et tire 8 s sur la cible la plus proche.' },
  clairon:  { nom: 'Clairon', unlock: 24, cd: 24, desc: '+12 % de soldats tout de suite (6 au minimum).' },
  leurre:   { nom: 'Leurre', unlock: 34, cd: 15, desc: 'Un mannequin attire la horde pendant 4 s, puis explose.' },
};
