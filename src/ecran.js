// Plein écran depuis l'icône de l'iPhone. Lancé téléphone droit, iOS donne au jeu un écran plus court que le vrai, de la hauteur de la barre d'état,
// et peint le reste en bas avec la couleur de fond de <html>. Une page aussi haute que l'écran (règle « standalone » de index.html) le fait grandir en moins d'une seconde.
// Ici : une seconde chance en pixels si la règle n'a pas suffi, puis, s'il manque toujours une bande, elle prend la couleur du bas de l'image.
const racine = document.documentElement, vertical = () => innerHeight >= innerWidth;
const icone = () => navigator.standalone === true && window === window.top;
export const pleineHauteur = () => (vertical() ? Math.max : Math.min)(screen.width, screen.height);
// Bande restante, en points. Au-delà de 120, ce n'est pas la barre d'état : on n'y touche pas.
export const manque = () => { const d = icone() ? pleineHauteur() - innerHeight : 0; return d > 8 && d <= 120 ? d : 0; };

// mesurer : remet le rendu à la taille de l'écran. Renvoie une fonction à appeler juste après chaque image (la lecture de la couleur n'est possible qu'à ce moment).
export function surveillerEcran(canvas, mesurer) {
  if (!icone()) return () => {};
  let sens = null, bande = 0, prochaine = 0, vue = '', minuteries = [];
  const plus = (ms, f) => minuteries.push(setTimeout(f, ms));
  const juger = () => { mesurer(); bande = manque(); prochaine = 0; racine.style.setProperty('--manque', bande + 'px'); if (!bande) racine.style.background = ''; };
  const lancer = () => {
    minuteries.forEach(clearTimeout); minuteries = []; mesurer();
    if (vertical() !== sens) { sens = vertical(); racine.style.height = ''; }
    if (!manque()) { juger(); return; }
    for (const ms of [300, 700]) plus(ms, mesurer); // l'écran grandit après le lancement, parfois sans prévenir
    plus(1300, () => { mesurer(); if (manque()) racine.style.height = pleineHauteur() + 'px'; });
    plus(2600, juger);
  };
  addEventListener('resize', lancer); addEventListener('pageshow', lancer); document.addEventListener('visibilitychange', () => { if (!document.hidden) lancer(); });
  lancer();
  return (t, cle) => {
    if (!bande) return; if (cle !== vue) { vue = cle; prochaine = Math.min(prochaine, t + 350); } if (t < prochaine) return;
    prochaine = t + 3000; racine.style.background = couleurDuBas(canvas);
  };
}

// Couleur vue tout en bas : les fonds de l'interface, du plus haut au plus bas, sur la moyenne de la dernière ligne de l'image 3D.
function couleurDuBas(canvas) {
  const couches = []; let opaque = false;
  for (let n = document.elementFromPoint(innerWidth / 2, innerHeight - 2); n && n !== canvas && n !== document.body && n !== racine && !opaque; n = n.parentElement) {
    if (n.classList.contains('ecran-titre')) couches.push([8, 16, 60, 0.72]); // bas du dégradé de l'écran titre
    const c = getComputedStyle(n).backgroundColor.match(/[\d.]+/g)?.map(Number); if (c && c.length >= 3 && c[3] !== 0) { couches.push([c[0], c[1], c[2], c[3] ?? 1]); opaque = (c[3] ?? 1) === 1; }
  }
  let r = [10, 21, 64]; const gl = opaque ? null : canvas.getContext('webgl2');
  if (gl) { const l = gl.drawingBufferWidth, p = new Uint8Array(l * 4); gl.readPixels(0, 0, l, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); const s = [0, 0, 0]; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) s[k] += p[i + k]; r = s.map((x) => x / l); }
  for (const [a, b, c, o] of couches.reverse()) r = [a, b, c].map((x, k) => x * o + r[k] * (1 - o));
  return `rgb(${r.map(Math.round).join(',')})`;
}
