// Lumières et ciels : une base par ambiance, colorée par thème.
// ciel : [haut, horizon (= brume), bas] ; soleil : [couleur, force] ; hemi : [ciel, sol, force] ; brume : [début, fin] ; dir : vers le soleil ; lum : lumière reçue par les fluides ; clair : gain de clarté du sol, pour que les unités ressortent toujours
const BASE = {
  jour: { soleil: ['#fff0d2', 2.75], hemi: ['#d6e8ff', '#a89a86', 1.5], brume: [46, 135], dir: [0.62, 0.86, 0.2], nuit: 0.12, lum: [1, 1, 1], vent: 0.8, clair: 1 },
  crepuscule: { soleil: ['#ffd6aa', 2.6], hemi: ['#c6cdea', '#a58474', 1.55], brume: [42, 128], dir: [0.86, 0.5, -0.1], nuit: 0.6, lum: [1, 0.84, 0.72], vent: 0.7, clair: 1.24 },
  nuit: { soleil: ['#cddbff', 1.75], hemi: ['#97ace4', '#5a668e', 1.8], brume: [40, 122], dir: [0.55, 0.85, 0.12], nuit: 1, lum: [0.42, 0.52, 0.82], vent: 0.6, clair: 1.28 },
  tempete: { soleil: ['#dfe8f0', 1.45], hemi: ['#bccbd8', '#7f8890', 1.75], brume: [30, 108], dir: [0.4, 0.9, 0.25], nuit: 0.7, lum: [0.68, 0.74, 0.8], vent: 2.2, clair: 1.12 },
};
const C = { // [haut, horizon, bas]
  pont: { jour: ['#3f8fd6', '#bfe0ee', '#a5d3e6'], crepuscule: ['#54649a', '#f6bd8c', '#eab08c'], nuit: ['#101d47', '#3a5590', '#33508c'], tempete: ['#4c5c6c', '#93a5b1', '#8598a5'] },
  foret: { jour: ['#5aa3cf', '#cfe6cf', '#b4d3b4'], crepuscule: ['#5f6790', '#f4c288', '#d9a878'], nuit: ['#0f2145', '#31577a', '#2b4f70'], tempete: ['#4c5f62', '#93a8a0', '#82988f'] },
  canyon: { jour: ['#4a9ad8', '#f6dfb8', '#efcf9f'], crepuscule: ['#5c6c98', '#f9b47c', '#ee9f68'], nuit: ['#141d48', '#4a5590', '#434e86'], tempete: ['#8a6a4c', '#d2ab78', '#c49c6a'] },
  glacier: { jour: ['#4b93d8', '#dcedf8', '#cbe2f2'], crepuscule: ['#586aa4', '#f5c6b4', '#e3b6b4'], nuit: ['#0c1b45', '#33609a', '#2e578e'], tempete: ['#6f8395', '#c0cedb', '#b3c3d2'] },
  volcan: { jour: ['#6f6a78', '#dcb298', '#c99a80'], crepuscule: ['#4e3a4e', '#ee9062', '#d87a50'], nuit: ['#1b1a3c', '#5a4668', '#6a4458'], tempete: ['#473c40', '#9a7a6c', '#8c6a5c'] },
  marais: { jour: ['#7fa8a0', '#d3dfb8', '#bccf9f'], crepuscule: ['#5d6074', '#e8bf86', '#c9a878'], nuit: ['#10263c', '#35626c', '#2f5a62'], tempete: ['#4d5a52', '#98a586', '#86967a'] },
  cite: { jour: ['#6d9ec4', '#dcd8cc', '#c9c4b6'], crepuscule: ['#5b5678', '#f3ae7a', '#d9966c'], nuit: ['#121b40', '#465a86', '#3f507a'], tempete: ['#4b545e', '#929ca4', '#838d96'] },
  iles: { jour: ['#2f7fd2', '#c6e6f8', '#a9d6f2'], crepuscule: ['#5a62a6', '#ffc6a0', '#f2b0a4'], nuit: ['#101e50', '#4364a8', '#3a5a9e'], tempete: ['#465670', '#93a4bc', '#8294ae'] },
  necropole: { jour: ['#7689a8', '#cfd6d6', '#b9c3c6'], crepuscule: ['#4f4a72', '#e4a68c', '#c48e86'], nuit: ['#0e1a40', '#3d6286', '#37587a'], tempete: ['#444c58', '#8a959c', '#7b878f'] },
  citadelle: { jour: ['#5c8ac0', '#f0dac8', '#dfc3b0'], crepuscule: ['#5c3f5e', '#f79a6e', '#e08660'], nuit: ['#171a44', '#54558c', '#584a7c'], tempete: ['#4e444e', '#a28d8c', '#937c7c'] },
};
// Retouches par thème : soleil / hémisphère teintés
const T = {
  foret: { jour: { hemi: ['#d2ecd8', '#7f8a5c', 1.45] } },
  canyon: { jour: { soleil: ['#ffe6b8', 2.85], hemi: ['#dfe4f0', '#c99468', 1.4] }, tempete: { soleil: ['#ffdcaa', 1.6], hemi: ['#e6cfa8', '#a87f58', 1.6], lum: [0.9, 0.8, 0.65] } },
  glacier: { jour: { soleil: ['#fff3df', 2.35], hemi: ['#d3e6fb', '#a9bccb', 1.5] }, tempete: { soleil: ['#eef4fb', 1.4], hemi: ['#d3dfea', '#9fb0c0', 1.65] } },
  volcan: { jour: { soleil: ['#ffdcb4', 2.6], hemi: ['#d9cbd0', '#b56e4e', 1.55], nuit: 0.4 }, crepuscule: { hemi: ['#cdbccc', '#b86a4c', 1.65], clair: 1.32 }, nuit: { hemi: ['#8c8fd6', '#a04c44', 1.75], brume: [38, 118] }, tempete: { hemi: ['#c3b2b0', '#a85a40', 1.75] } },
  marais: { jour: { soleil: ['#f8f0c4', 2.45], hemi: ['#d8e6cc', '#7c8660', 1.5], brume: [32, 112], nuit: 0.4 }, crepuscule: { brume: [32, 112] }, nuit: { hemi: ['#7fb4d2', '#3f6a60', 1.75], brume: [30, 105] }, tempete: { hemi: ['#c0ccb4', '#6f7a5c', 1.75], brume: [22, 92] } },
  cite: { jour: { hemi: ['#dce2ea', '#9a8878', 1.5], brume: [40, 125], nuit: 0.35 } },
  iles: { jour: { soleil: ['#fff4dc', 2.8], hemi: ['#d6ebff', '#b9c6d6', 1.55], brume: [55, 150] } },
  necropole: { jour: { soleil: ['#f0ecdf', 2.35], hemi: ['#d0dae6', '#8a8a92', 1.55], brume: [34, 112], nuit: 0.55 }, nuit: { soleil: ['#b6e0ff', 1.7], hemi: ['#7fb0de', '#3e5a80', 1.75], brume: [32, 112] }, crepuscule: { brume: [34, 112] } },
  citadelle: { jour: { hemi: ['#e6e2ee', '#b08a78', 1.5], nuit: 0.4 }, nuit: { hemi: ['#959ae6', '#6a4a6c', 1.75] } },
};
export function ambiance(theme, amb, brumeEpaisse) {
  const b = { ...BASE[amb] || BASE.jour, ...((T[theme] || {})[amb] || {}) }, ciel = (C[theme] || C.pont)[amb] || C.pont.jour;
  const brume = brumeEpaisse ? [b.brume[0] * 0.42, b.brume[1] * 0.62] : b.brume;
  return { ...b, ciel, brume };
}
