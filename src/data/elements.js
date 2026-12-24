// Éléments de dégâts, familles d'ennemis et table forces / faiblesses.
// C'est le coeur stratégique du choix d'arme : la fiche de mission montre les familles présentes.
export const ELEMENTS = {
  balle:    { nom: 'Balles',    color: '#ffd45e' },
  percant:  { nom: 'Perçant',   color: '#e8f1ff' },
  explosif: { nom: 'Explosif',  color: '#ff8a3c' },
  feu:      { nom: 'Feu',       color: '#ff5a2a' },
  givre:    { nom: 'Givre',     color: '#7fe3ff' },
  foudre:   { nom: 'Foudre',    color: '#8fa8ff' },
  acide:    { nom: 'Acide',     color: '#a6f03c' },
  arcane:   { nom: 'Arcane',    color: '#d07bff' },
};
export const FAMILLES = {
  leger:     { nom: 'Légers',     desc: 'Fantassins peu protégés, nombreux.' },
  nuee:      { nom: 'Nuée',       desc: 'Petits, très rapides, par dizaines.' },
  blinde:    { nom: 'Blindés',    desc: 'Armure lourde : les balles ricochent.' },
  bouclier:  { nom: 'Boucliers',  desc: 'Bouclier frontal à briser ou à contourner.' },
  volant:    { nom: 'Volants',    desc: 'Passent au-dessus des murs et des pièges.' },
  spectral:  { nom: 'Spectres',   desc: 'Disparaissent par intermittence.' },
  structure: { nom: 'Structures', desc: 'Tours, barricades, portes de forteresse.' },
  boss:      { nom: 'Boss',       desc: 'Énorme réserve de vie, attaques annoncées au sol.' },
};
// multiplicateur de dégâts [élément][famille] ; 1 si absent
export const MULT = {
  balle:    { leger: 1.2, nuee: 1.1, blinde: 0.45, bouclier: 0.65, volant: 1.15, spectral: 0.75, structure: 0.6, boss: 0.9 },
  percant:  { leger: 1.0, nuee: 0.8, blinde: 1.7, bouclier: 1.4, volant: 1.0, spectral: 0.7, structure: 0.9, boss: 1.2 },
  explosif: { leger: 1.1, nuee: 1.3, blinde: 1.0, bouclier: 1.5, volant: 0.6, spectral: 0.7, structure: 1.9, boss: 0.9 },
  feu:      { leger: 1.3, nuee: 1.6, blinde: 0.8, bouclier: 0.9, volant: 1.1, spectral: 1.3, structure: 0.7, boss: 0.9 },
  givre:    { leger: 1.0, nuee: 1.1, blinde: 0.9, bouclier: 1.0, volant: 1.6, spectral: 1.0, structure: 0.6, boss: 0.9 },
  foudre:   { leger: 1.0, nuee: 1.3, blinde: 1.3, bouclier: 1.2, volant: 1.6, spectral: 0.9, structure: 0.7, boss: 0.9 },
  acide:    { leger: 0.9, nuee: 1.0, blinde: 1.8, bouclier: 1.1, volant: 0.7, spectral: 0.6, structure: 1.4, boss: 1.15 },
  arcane:   { leger: 1.0, nuee: 1.0, blinde: 1.0, bouclier: 1.2, volant: 1.0, spectral: 2.0, structure: 0.8, boss: 1.1 },
};
export const mult = (el, fam) => (MULT[el] && MULT[el][fam]) || 1;
