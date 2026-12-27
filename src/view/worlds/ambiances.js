// Lumières et ciels : une base par ambiance, colorée par thème. Même la nuit et l'orage restent clairs : on doit compter deux foules d'un coup d'œil.
// ciel : [haut, horizon (= brume), bas] ; soleil : [couleur, force] ; hemi : [ciel, sol, force] ; brume : [début, fin], l'armée est à 45 de la caméra ;
// dir : vers le soleil ; nuit : force des lampes ; lum : lumière reçue par les fluides ; sol : teinte propre au sol, qui garde la route neutre quand la lumière est colorée (les deux foules restent lisibles)
const BASE = {
  jour: { soleil: ['#fff2d8', 2.95], hemi: ['#dbeaff', '#b8a88f', 1.5], brume: [64, 165], dir: [0.6, 0.86, 0.16], nuit: 0, lum: [1, 1, 1], vent: 0.8, sol: [1, 1, 1] },
  crepuscule: { soleil: ['#ffd9a8', 2.95], hemi: ['#d9d6f2', '#c09a86', 1.65], brume: [62, 160], dir: [0.8, 0.66, -0.06], nuit: 0.55, lum: [1, 0.9, 0.82], vent: 0.7, sol: [0.98, 1.02, 1.08] },
  nuit: { soleil: ['#dfe7ff', 2.3], hemi: ['#b4c4f4', '#7f8cba', 2], brume: [62, 155], dir: [0.52, 0.85, 0.1], nuit: 1, lum: [0.62, 0.72, 0.98], vent: 0.6, sol: [1.26, 1.15, 0.96] },
  tempete: { soleil: ['#eef3f6', 1.95], hemi: ['#d3dee8', '#9aa1a6', 2.05], brume: [58, 145], dir: [0.42, 0.9, 0.2], nuit: 0.5, lum: [0.84, 0.88, 0.92], vent: 2.2, sol: [1.03, 1.02, 1.01] },
};
const C = { // [haut, horizon, bas]
  pont: { jour: ['#3f9be6', '#c9e8f4', '#aeddef'], crepuscule: ['#6478b4', '#fbcda0', '#f2bd9b'], nuit: ['#1b2f6a', '#5878bc', '#4f6fb4'], tempete: ['#667a8c', '#aebfca', '#a0b2be'] },
  foret: { jour: ['#58b0dc', '#d3ecd0', '#bbdcb6'], crepuscule: ['#717ba8', '#f9d29a', '#e8bd8c'], nuit: ['#1a3568', '#4f7c9c', '#477390'], tempete: ['#66797c', '#adc0b6', '#9cb0a6'] },
  canyon: { jour: ['#4aa6e4', '#fae6c2', '#f4d8ac'], crepuscule: ['#6d7fb0', '#fcc48e', '#f5b27c'], nuit: ['#202c66', '#6874b4', '#606cab'], tempete: ['#a5866a', '#e2c294', '#d6b484'] },
  glacier: { jour: ['#4aa0e6', '#e2f1fa', '#d4e8f5'], crepuscule: ['#6a7eb8', '#f8d2c2', '#ebc4c2'], nuit: ['#182c66', '#5484c0', '#4c7ab4'], tempete: ['#8496a8', '#cddae4', '#c1d0dc'] },
  volcan: { jour: ['#8a8496', '#ebc8ae', '#dcb296'], crepuscule: ['#6a5068', '#f6a878', '#e6906a'], nuit: ['#2c2a56', '#7a6490', '#86617a'], tempete: ['#645860', '#b89a8c', '#ab8a7c'] },
  marais: { jour: ['#86b8b0', '#dce8c0', '#c8dbaa'], crepuscule: ['#74789a', '#f2d09a', '#dabb8c'], nuit: ['#1c3c58', '#4f828c', '#487a82'], tempete: ['#677668', '#b0bf9e', '#a0b090'] },
  cite: { jour: ['#5fa8dc', '#e2e6e6', '#d0d6d8'], crepuscule: ['#6f6c92', '#f9c496', '#e8ae88'], nuit: ['#1f2d62', '#637cb2', '#5a72a6'], tempete: ['#66727e', '#abb7c0', '#9dabb5'] },
  iles: { jour: ['#2f8ce0', '#cbeafa', '#b2dcf6'], crepuscule: ['#6c78bc', '#ffd2b0', '#f8c0b4'], nuit: ['#1c3070', '#6084c8', '#5678bc'], tempete: ['#62708e', '#adbdd2', '#9dafc6'] },
  necropole: { jour: ['#7a9cc4', '#dde4e6', '#c9d4d8'], crepuscule: ['#66629a', '#f2bfa4', '#dcaaa0'], nuit: ['#1a2c60', '#5c84a8', '#54799c'], tempete: ['#606a78', '#a6b2ba', '#98a5ae'] },
  citadelle: { jour: ['#5f9cd8', '#f6e4d2', '#e9d0be'], crepuscule: ['#7a5880', '#fcb48c', '#eca07c'], nuit: ['#26296a', '#7676b4', '#7268a4'], tempete: ['#6c6270', '#bca8a8', '#ae9898'] },
};
// Retouches par thème : soleil / hémisphère teintés
const T = {
  canyon: { jour: { soleil: ['#ffecc6', 2.95], hemi: ['#e6e8f0', '#d0a478', 1.5] }, tempete: { soleil: ['#ffe8c4', 2.05], hemi: ['#eddcbc', '#bc9870', 1.95], lum: [0.95, 0.88, 0.76] } },
  glacier: { jour: { soleil: ['#fff6e6', 2.45], hemi: ['#d3e6fb', '#b4c6d4', 1.5] }, crepuscule: { soleil: ['#ffdcb8', 2.5] }, nuit: { soleil: ['#e4ecff', 1.95] }, tempete: { soleil: ['#f4f8fc', 1.75], hemi: ['#dbe6f0', '#aebecb', 1.85] } },
  volcan: { jour: { soleil: ['#fff0dc', 2.9], hemi: ['#e4dde4', '#c48c70', 1.55], nuit: 0.35 }, crepuscule: { hemi: ['#d8cada', '#c67e60', 1.7] }, nuit: { hemi: ['#b0b0ea', '#b0645a', 2] }, tempete: { hemi: ['#d4c6c4', '#b87658', 2] } },
  marais: { jour: { soleil: ['#fdf5d0', 2.75], hemi: ['#deebd2', '#98a178', 1.55], nuit: 0.2 }, nuit: { hemi: ['#a4cfe4', '#6f9a92', 2] }, tempete: { hemi: ['#d2dcc8', '#8f997e', 2.05] } },
  iles: { jour: { soleil: ['#fff6e2', 2.75], hemi: ['#d6ebff', '#c4d0de', 1.5] } },
  necropole: { jour: { soleil: ['#f8f3e6', 2.7], hemi: ['#dae4f0', '#a0a0a8', 1.6], nuit: 0.4 }, nuit: { soleil: ['#d2ecff', 2.2], hemi: ['#a2c8ee', '#6c8ab4', 2] } },
  citadelle: { jour: { hemi: ['#ebe6f0', '#c4a08e', 1.5], nuit: 0.2 }, nuit: { hemi: ['#bcbef2', '#9a7ea4', 2] } },
};
export function ambiance(theme, amb, brumeEpaisse) {
  const b = { ...BASE[amb] || BASE.jour, ...((T[theme] || {})[amb] || {}) }, ciel = (C[theme] || C.pont)[amb] || C.pont.jour;
  return { ...b, ciel, brume: brumeEpaisse ? [50, 98] : b.brume };
}
