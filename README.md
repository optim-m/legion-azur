# Légion Azur

Jeu de bataille 3D pour iPhone, en français, jouable dans Safari. Une troupe bleue avance sur une route coupée en deux par un muret : à chaque embranchement, il faut choisir la voie qui fait grossir l'armée (portes ×, +, −, ÷, barils, recrues, hordes rouges, pièges), puis battre l'armée annoncée au départ.

Un soldat dessiné par soldat compté, jusqu'à 2 000. Un nombre rouge coûte ce nombre de soldats, moins ceux abattus avant le contact.

120 niveaux sur 10 mondes, 5 types de bataille (assaut, siège, duel, poursuite, boss), 16 armes, 22 ennemis, 10 boss, un mode infini et un défi par jour. Tout est dessiné et joué par le code : aucune image ni son externe, aucune connexion nécessaire une fois la page chargée.

## Jouer depuis GitHub Pages

1. Dans le dépôt : **Settings**, **Pages**, source **Deploy from a branch**, branche `main`, dossier `/ (root)` ou `/docs` : le jeu est aux deux endroits.
2. Ouvrir <https://optim-m.github.io/legion-azur/> dans Safari sur l'iPhone, puis **Partager**, **Sur l'écran d'accueil** : le jeu s'ouvre en plein écran et marche hors ligne.

Avec un compte GitHub gratuit, Pages demande un dépôt public.

## Modifier le jeu

```
npm ci
npm run build
```

`npm run build` écrit `docs/` et sa copie à la racine (GitHub Pages), et `dist/artifact/index.html` (une seule page autonome).

| Dossier | Contenu |
| --- | --- |
| `src/data` | armes, ennemis, atouts, reliques, mondes : tous les chiffres et les textes |
| `src/levels` | fabrication des niveaux et réglage de difficulté (`tuning.js`, écrit par `npm run balance`) |
| `src/sim` | règles du combat, sans affichage, identiques à chaque partie pour un même niveau |
| `src/view` | rendu 3D (three.js) |
| `src/ui`, `src/audio` | écrans, commandes, musique et effets |
| `src/meta` | progression, sauvegarde, récompenses |
| `src/ecran.js`, `src/version.js` | plein écran depuis l'icône de l'iPhone, version affichée |
| `tools` | robot joueur, captures et planches d'images (`vue.mjs` sans interface, `shot.mjs` complet), contrôle (`scan.mjs`, `ecarts.mjs`) et réglage des niveaux (`balance.mjs`) |

L'architecture détaillée est dans `CONTRACT.md`. Licences des composants : `docs/LICENCES.txt`.

## Version

Le numéro vient de `package.json` : l'augmenter avant `npm run build`. Il s'affiche sur l'écran titre, dans Réglages et dans Pause.

## Sauvegarde

La progression est gardée dans le navigateur. Pour changer d'adresse ou de téléphone : **Réglages**, copier le code de sauvegarde, puis le coller de l'autre côté.
