// Succès : key = compteur lu dans save.stats (ou calculé), paliers successifs, récompense en gemmes.
export const ACHIEVEMENTS = [
  { id: 'kills', nom: 'Faucheur', desc: '{v} ennemis éliminés', tiers: [1000, 10000, 60000, 250000, 1000000], gems: [10, 20, 30, 50, 100] },
  { id: 'wins', nom: 'Conquérant', desc: '{v} niveaux différents gagnés', tiers: [5, 20, 45, 80, 120], gems: [10, 20, 40, 60, 150] },
  { id: 'stars', nom: 'Perfectionniste', desc: '{v} étoiles', tiers: [15, 60, 140, 240, 360], gems: [10, 25, 50, 80, 200] },
  { id: 'bosses', nom: 'Tueur de géants', desc: '{v} boss vaincus', tiers: [1, 5, 15, 40, 100], gems: [10, 20, 30, 50, 80] },
  { id: 'crates', nom: 'Tonnelier', desc: '{v} barils brisés', tiers: [30, 150, 600, 2000], gems: [10, 15, 25, 40] },
  { id: 'gates', nom: 'Mathématicien', desc: '{v} portes franchies', tiers: [50, 250, 1000, 4000], gems: [10, 15, 25, 40] },
  { id: 'maxArmy', nom: 'Marée bleue', desc: '{v} soldats en même temps', tiers: [250, 750, 1500, 3000], gems: [10, 20, 40, 80] },
  { id: 'bestCombo', nom: 'Frénésie', desc: 'Série de {v} éliminations', tiers: [500, 2000, 6000, 12000], gems: [10, 20, 40, 80] },
  { id: 'recruits', nom: 'Libérateur', desc: '{v} prisonniers libérés', tiers: [100, 500, 2500, 10000], gems: [10, 15, 25, 50] },
  { id: 'endless', nom: 'Sans fin', desc: 'Vague {v} en mode Infini', tiers: [5, 10, 20, 35], gems: [10, 30, 60, 120] },
  { id: 'daily', nom: 'Rendez-vous', desc: '{v} défis du jour gagnés', tiers: [1, 7, 30], gems: [10, 40, 120] },
  { id: 'weaponsMax', nom: 'Maître armurier', desc: '{v} armes au niveau 10', tiers: [1, 4, 10, 16], gems: [15, 30, 60, 150] },
  { id: 'goblins', nom: 'Au voleur !', desc: '{v} gobelins attrapés', tiers: [1, 5, 15], gems: [10, 25, 60] },
];
