# Légion Azur — contrat technique entre modules

Jeu mobile portrait (iPhone Safari d'abord, 390×844 à 430×932 CSS, DPR 3 plafonné à 2), en français, sans dépendance réseau à l'exécution.
Une escouade bleue avance sur une carte, tire en continu droit devant, franchit des portes (+, ×, −, ÷), brise des barils
contenant des armes, affronte des hordes rouges et des boss. Pas de texte anglais à l'écran. Pas d'emoji.

Référence visuelle : petits soldats-jouets 3D **bleu vif brillants** contre soldats **rouges brillants**, socles en anneau, gros tonneaux de bois
cerclés de fer avec un nombre dessus, portes = panneaux translucides bleus (rouges si négatifs) entre deux poteaux sombres avec « ×4 » en gros blanc,
groupes neutres gris « +30 », gros nombres (blanc contouré) au-dessus de chaque groupe, murets de pierre centraux, rangées de pics, dallage de pierre clair,
lumière chaude de fin de journée, ombres portées nettes. Rendu « jouet premium », pas « prototype cubes ».

## Fichiers et propriétaires
- `src/data/*.js`, `src/core/rng.js` : données (déjà écrites, LECTURE SEULE pour les agents).
- `src/sim/*.js`, `src/levels/*.js`, `src/meta/*.js`, `src/main.js`, `build.mjs`, `tools/` : intégrateur (NE PAS TOUCHER).
- `src/view/models.js` (+ `src/view/models/*.js`) : géométries procédurales.
- `src/view/renderer.js`, `src/view/worlds.js`, `src/view/fx.js`, `src/view/labels.js` : rendu.
- `src/ui/*` : menus, HUD, icônes, CSS.
- `src/audio/*` : sons + musique synthétisés.
Modules ES natifs, bundlés par esbuild (cible safari16). Three.js 0.187 : `import * as THREE from 'three'` (rien d'autre comme dépendance).

## Repère
Sim en 2D : `x` latéral (0 au centre, + à droite), `z` distance vers l'avant (croissante). Rendu : `three.x = x`, `three.z = -z`, `y` vers le haut.
1 unité ≈ la taille d'un soldat (0,95 de haut). Piste : `level.width` (8 à 12), bords à ±width/2.

## Boucle
Sim à pas fixe 1/60 s. `renderer.render(sim, alpha, dt)` une fois par image. Chaque entité mobile a `px,pz` (position au pas précédent) : interpoler `px+(x-px)*alpha`.
Les entités ont un `id` entier unique et stable.

## État de la sim lu par le rendu, le HUD et l'audio (lecture seule)
```
sim.level           // objet niveau, voir plus bas
sim.time            // s
sim.phase           // 'intro' | 'run' | 'autel' (choix de carte, sim en pause) | 'gagne' | 'perdu'
sim.mode            // 'assaut'|'defense'|'poursuite'|'arene'|'siege'|'boss'
sim.width           // largeur de la piste
sim.camZ, sim.pcamZ // z de référence de la caméra (avance continue ; interpoler) ; en 'arene' la caméra suit aussi squad.x
sim.progress        // 0..1
sim.timeScale       // 1, ou <1 pendant 'temps'
sim.squad = { x, z, px, pz, count, vis, form:'large'|'serre', halfW, halfL, heading (rad, 0 = vers +z, utile en arène),
              heroId, weapons:[{id,lvl,evo}|null,{id,lvl,evo}|null], cur:0|1, firing:bool,
              shield, shieldMax, invuln (s restantes), maxCount, turned (bool : poursuite, l'escouade fait face à l'arrière) }
sim.soldiers        // tableau (≤ 150) { id, x, z, px, pz, t (âge s), face (rad), hero:bool } — soldiers[0] est le héros
sim.enemies         // { id, type, x, z, px, pz, y (altitude volants), hp, maxHp, r, face, t, elite, boss:bool, hit (0..1 flash décroissant),
                    //   frozen (s), slowT (s), burnT (s), shield, shieldMax, ghost:bool (spectre effacé), group (id de horde|-1), state }
                    // state : 'attend'|'marche'|'charge'|'attaque'|'prepare'|'etourdi'|'plonge'
sim.groups          // Map id -> { id, x, z, n (vivants), color:'rouge'|'gris', label:bool } : grand nombre affiché au-dessus
sim.boss            // null ou { e (référence à l'ennemi), id, nom, hp, maxHp, phase:1|2|3, attack, attackT }
sim.shots           // projectiles joueur { id, kind, w (id d'arme), el, x, z, px, pz, vx, vz, y, r, life, orbit }
sim.eshots          // projectiles ennemis { id, x, z, px, pz, y, r, type:'fleche'|'feu'|'boule'|'epine' }
sim.beams           // rayons actifs CE pas : { w, x1, z1, x2, z2, el, power (1..3.2) }  (laser continu)
sim.pass            // porte en cours de franchissement ou null : { g, z, w, total, fait, vus, ton:1 bleue|2 dorée|3 rouge }. L'effectif change rang par rang.
sim.gates           // { id, x, z, px, w, op:'+'|'x'|'-'|'/'|'buff', val, buff, hidden, dead, grow (0..1 vers le prochain +1), hit (flash), side } ; h ≈ 2
sim.crates          // barils { id, x, z, px, pz, r, hp, maxHp, content:{t,...}, rot (roulis rad), hit, dead } content.t : 'arme'{id} 'soldats'{n} 'or'{n} 'bombe' 'pouvoir' 'soin'{n} 'relique'
sim.neutrals        // prisonniers gris { id, group, x, z, px, pz, t }
sim.walls           // { id, x, z (début), len, w, h } murets longitudinaux
sim.traps           // { id, type, x, z, w, l, on:bool, k (0..1 avancement d'animation), ang, side, px }
sim.barricades      // { id, z, hp, maxHp, hit, dead, final:bool } portes de forteresse sur toute la largeur
sim.zones           // zones au sol { id, kind, x, z, r, w, l, k (0..1), ttl, el } kind : 'alerte' (rond rouge, k→1 = impact), 'couloir' (bande rouge w×l), 'anneau' (onde rayon r),
                    //   'feu','acide' (flaques joueur), 'gelzone' (mage), 'vide' (trou noir), 'ligne' (balayage)
sim.altars          // { id, z, dead } arche de lumière dorée sur toute la largeur
sim.pickups         // { id, kind:'or'|'coeur'|'relique', x, z, y, t }
sim.allies          // { id, type, x, z, px, pz, face, t } squelettes alliés (ultime Morwen) ou {type:'tourelle'} ou {type:'leurre'}
sim.chaser          // null ou { z, pz, n, speed, gap } horde géante derrière (poursuite) : le rendu dessine une masse rouge sur toute la largeur
sim.stats           // { kills, combo, comboT, bestCombo, gold, dmg, losses, shotsFired, time, gatesTaken, relicDrops:[] }
sim.ult             // { charge:0..100, id, active (s restantes) }
sim.power           // { id, cd, cdMax, active }
sim.perks           // cartes prises : [{id, n}]
sim.offer           // pendant 'autel' : { cards:[{id,...}], rerolls }
```
### Événements : `sim.events` (tableau vidé par main.js après rendu, audio et HUD). Chaque entrée `{ e, ... }`
`tir {w,el,x,z,n}` (1 par salve) · `touche {x,z,y,el,dmg,crit,fam,id,heavy}` · `bloque {x,z}` (bouclier/armure) · `mort {type,x,z,y,el,elite,boss,id,vx,vz}` · `eclair {pts:[[x,z],...],el}` · `rail {x,z1,z2,w}` ·
`explosion {x,z,r,el,big}` · `gelbrise {x,z}` · `perte {x,z,n,cause}` (soldats perdus ; cause 'melee'|'tir'|'piege'|'boss'|'porte'|'vide') · `gain {x,z,n,cause}` · `porte {id,op,val,buff,x,z,good,before,n,g,autres}` (contact du premier rang ; `n` = variation totale, `g` = la porte, `autres` = les portes refusées, que le rendu referme) · `passe {n,k,ton,x,z}` (des soldats franchissent la porte, k de 0 à 1) · `portefin {id,n,good,ton}` · `portegrandit {id,x,z,val}` ·
`barilcasse {x,z,content}` · `arme {id,slot,lvl}` · `swap {cur}` · `forme {form}` · `pouvoir {id,x,z}` · `ultime {id,x,z}` · `ultpret` · `or {x,z,n}` · `relique {id,x,z}` · `combo {n}` (paliers 25,50,100,200…) ·
`alerte {x,z,r}` · `bossarrive {id,nom}` · `bossphase {n}` · `bossmort {x,z}` · `vague {n,total}` · `barricade {z,x}` (brisée) · `choc {x,z,n}` (mêlée intense) · `autel` · `carte {id}` · `bouclierbrise {x,z}` · `reveil {n}` · `chasse {gap}` (la horde se rapproche) · `volteface` ·
`gagne {}` · `perdu {}` · `texte {x,z,txt,color}`

## Niveau (`level`)
`{ id:'3-7', world:3, index:7, n (1..120), nom, mode, seed, width, length, speed, curve:[cx,cy], ambience:'jour'|'crepuscule'|'nuit'|'tempete', theme, variant:0..3, mutators:[ids], boss, intel:{ fams:{leger:0.5,...}, enemies:[types], reco:[armes] }, objectives:[{id,txt}×3], power (puissance conseillée) }`
Modes spéciaux : `id:'infini'`, `id:'defi-AAAA-MM-JJ'`.

## API attendue
### `src/view/renderer.js`
```
export function createRenderer(canvas, opts) -> {
  setLevel(level),            // construit le décor (ou réutilise) ; doit prendre < 400 ms
  render(sim, alpha, dt),     // dessine + consomme sim.events en lecture (ne pas vider)
  renderMenu(dt, {world, heroId, weaponId, count}),  // diorama animé derrière les menus : l'escouade marche sur la carte du monde
  resize(w, h, dpr),
  setQuality(q),              // 'haute' | 'moyenne' | 'basse'
  project(x, y, z) -> {x,y,visible} en px CSS (coordonnées sim),
  screenToGround(px,py) -> {x,z} ,
  snapshotWeapon(id, size) -> dataURL PNG transparent, snapshotEnemy(type,size), snapshotHero(id,size), snapshotWorld(worldId,w,h)  // vignettes pour les menus
  stats: { calls, tris, fps }, dispose() }
```
### `src/audio/audio.js`
```
export function createAudio() -> { unlock(), onEvents(events, sim), ui(name), music(track|null, {intensity}), setIntensity(0..1), setVolumes({sfx,music}), pause(), resume() }
```
ui names : 'tap','ok','retour','achat','erreur','etoile','carte','deverrouille','gagne','perdu','compteur'
### `src/ui/ui.js`
Voir la section UI en bas. 
### `src/view/models.js`
Voir la section Modèles en bas.

## Performance (iPhone 14/15 Pro Max visé à 60 i/s, dégradation propre)
- InstancedMesh partout ; < 120 draw calls en jeu ; < 350 k triangles. Soldat ≤ 260 triangles, ennemi courant ≤ 260, élite ≤ 700, boss ≤ 4 000.
- Aucune allocation par image dans les boucles chaudes (vecteurs réutilisés, tableaux préalloués). Pas de `new THREE.*` par image.
- Pas de post-traitement plein écran. Lueurs = sprites additifs instanciés.
- Pas d'image ni de police distante ; textures générées par canvas/DataTexture au démarrage (≤ 1024 px).

## Modèles (`src/view/models.js`)
```
export function buildSoldier(weaponId|null) -> BufferGeometry   // position, normal, color (vertex), + attribut float 'part' (0 corps, 1 jambe G, 2 jambe D, 3 bras/arme, 4 socle, 5 ailes/cape)
export function buildHero(heroId) -> BufferGeometry
export function buildEnemy(type) -> BufferGeometry              // même attribut 'part' ; pieds à y=0, face vers -z three (donc vers l'avant sim +z) ; le rendu tourne selon face
export function buildBoss(id) -> BufferGeometry
export function buildWeapon(id) -> BufferGeometry               // arme seule, ~1 unité, pour barils et vignettes
export function buildProp(name) -> BufferGeometry               // 'baril','cage','poteau','pic','scie','marteau','rondin','mine','laserpoteau','muret','barricade','barricadefinale','pioche','coffre','piece','tourelle','leurre','arche','bouclier','fleche','roquette','boulet','lame','disque','missile','carreau','rocher','epine'
export const ENEMY_TINT = {...}                                  // facultatif
```
Couleurs de sommets : les parties teintables par équipe (bleu / rouge / gris) sont en BLANC-gris clair avec un attribut float `team`=1 ; le reste (peau, métal, bois, cuir) a sa couleur et `team`=0.
Le shader multiplie color par la couleur d'équipe d'instance quand team=1. Normales lissées pour les volumes ronds, plates pour les arêtes. Une seule géométrie fusionnée par type.

## UI (`src/ui/ui.js`, `src/ui/icons.js`, `src/ui/style.css`)
DOM + CSS au-dessus du canvas (`#ui`, `pointer-events:none` sauf éléments interactifs). `style.css` est importé en texte par esbuild et injecté par main.js.
Polices embarquées par build.mjs : `'Lilita One'` (titres, nombres, boutons) et `'Rubik Variable'` (texte, 400–800). Rien d'autre.
```
export function createUI(root, app) -> { show(name, params), current(), hud:{ show(sim), update(sim, dt), onEvents(events, sim), hide() }, toast(txt, kind), refresh() }
```
Écrans (`name`) : `'titre'`, `'carte'` {world?}, `'mission'` {id}, `'arsenal'` {weapon?}, `'armee'`, `'reliques'`, `'defis'`, `'bestiaire'`, `'reglages'`, `'autel'` {offer}, `'pause'`, `'resultat'` {level, result, reward}, `null` (jeu : seulement le HUD).
Objet `app` fourni par main.js :
```
app.save            // instance Save (src/meta/save.js, à lire en entier) : toutes les règles d'achat / déblocage / équipement y sont, appeler ses méthodes
app.audio           // audio.ui('tap') etc.
app.renderer        // snapshotWeapon/Enemy/Hero/World pour les vignettes (mettre en cache ; peut renvoyer null → prévoir icône SVG)
app.getLevel(id)    // objet level (nom, mode, mutators, intel, objectives, power, speed…)
app.start(id)       // lance le niveau avec save.equip
app.pause() app.resume() app.quit() app.retry() app.next()
app.cmd             // { swap(), form(), power(), ult(), pick(i), reroll() } — en jeu
app.setSettings(patch)  // applique volumes, qualité, etc. et sauvegarde
app.menuScene({world, heroId, weaponId, count})  // change le diorama 3D animé derrière les menus
app.host            // 'artifact' | 'web'
```
`result` (sim.result) : `{ win, stars:[b,b,b], gold, survivors, maxCount, kills, time, bestCombo, losses, trapLosses, crates, gates, recruits, goblins, bossKills, score, wave, diff, cause (texte court de la défaite), tip (conseil) , perks:[{id,n}] }`.
`reward` (save.applyResult) : `{ gold, gems, newStars, unlocks:[{t,id,nom}], chest:{id,lvl,isNew}|null, record }`.

Écran de jeu, une seule main en portrait : on glisse le pouce n'importe où pour déplacer l'escouade (géré par main.js sur le canvas) ; 4 boutons ronds en bas : à gauche **Formation** (large/serrée) et **Arme** (échange), à droite **Pouvoir** (recharge circulaire) et **Ultime** (jauge circulaire, pulse quand prêt). Boutons ≥ 60 px, au-dessus de `env(safe-area-inset-bottom)`.
En haut : pause, barre de progression avec jalons (autels, boss), or, combo. Barre de boss sous la barre de progression. Grands messages brefs au centre (« VAGUE 3/6 », « VOLTE-FACE ! », « ×4 »). Vignette rouge quand l'escouade perd des soldats.
Aucune sélection de texte, aucun zoom, aucun rebond de défilement en jeu ; listes de menus défilables (`overscroll-behavior: contain`, `-webkit-overflow-scrolling`).

## Direction artistique
- Matière : jouets de plomb laqués. Bleu azur #1f6bff / #0b3fbf, rouge carmin #e3212f / #8f0f1e, laiton #f2b63c, pierre chaude #d8cdb8, encre #141a33.
- UI : panneaux pleins (pas de verre dépoli), grandes surfaces bleu profond, boutons laiton en relief franc (bordure basse épaisse), coins francs ou très arrondis assumés, nombres énormes en Lilita One contourés. Aucun dégradé violet, aucun emoji, aucune majuscule espacée façon « eyebrow ».
- Tout le texte ≥ 13 px ; phrases normales, français correct (espaces insécables avant : ; ! ? et %).

## Rendu : partage des fichiers
- `src/view/bend.js` (écrit, lecture seule) : courbure du monde ; TOUT matériau visible en jeu passe par `applyBend(mat, extra, key)` ou inclut `BEND_GLSL`/`BEND_PROJECT`.
- `src/view/models/kit.js` (écrit, lecture seule) : `Kit` pour composer les géométries. `src/view/models.js` (écrit) réexporte.
- `src/view/models/units.js` : buildSoldier, buildHero, buildEnemy. `src/view/models/bosses.js` : buildBoss. `src/view/models/props.js` : buildWeapon, buildProp.
- `src/view/worlds.js` : décors.
```
export function buildWorld(level, quality) -> {
  group: THREE.Group,            // sol, bords, décor lointain, props latéraux ; coordonnées three absolues (z = -distance), couvre camZ-15 → level.length+80
  update(camZ, dt, time),        // recycle les tronçons (sol et décor sont générés par tronçons instanciés réutilisés), anime eau/lave/nuages/brume/neige
  sky: { top, horizon, bottom }, // couleurs ; le rendu dessine le dôme de ciel
  fog: { color, near, far },
  sun: { color, intensity, dir:[x,y,z] }, hemi: { sky, ground, intensity },
  bend: [bx, by],                // d'après level.curve
  ground: { tint }, dispose() }
```
  `level.mode==='arene'` : grande place carrée/ronde de rayon ≈ level.width*1.6 au lieu d'une piste ; `defense` : un rempart à créneaux juste derrière z=2 et la piste au-delà.
- `src/view/renderer.js`, `fx.js`, `labels.js` : tout le reste (unités instanciées + animation en vertex shader via `part`, portes, barils, pièges, zones, projectiles, particules, nombres, caméra, secousses, ombres, diorama de menu, vignettes).

## Règles de combat (v1.1)
- En marche (assaut, siège, boss, poursuite avant la volte-face), le danger vient toujours de devant. Un ennemi qui dépasse la moitié arrière de l'escouade est marqué `e.passe` : il court hors champ, ne mord plus, n'est plus visé et ne bloque pas la victoire. Escouade arrêtée : il est marqué dès qu'il ne peut plus mordre, sinon la partie ne finirait jamais.
- Une élite au sol qui atteint les rangs reste au premier rang, même gelée ou étourdie (`tenir()` : elle recule sans saut, elle ne traverse pas) et freine l'escouade (`squad.choc`, 0 à 1, jusqu'à -42 % de vitesse).
- Poursuite : à pleine vitesse la horde ne gagne pas de terrain. Sable, pièges et mêlées la rapprochent, les barils rouges l'éloignent.
- Arène : les groupes arrivent surtout par le haut. Un cercle rouge (zone 'alerte') marque 0,9 s à l'avance l'endroit où chacun surgit, boss compris ; aucun ennemi ne naît à moins de `halfL + 10` du centre de l'escouade, une flèche rouge signale ceux qui sont hors champ. Les portes se prennent dès qu'elles touchent le disque de l'escouade.
- Embuscade : les meutes partent de 44 m, sur les bords, événement `embuscade`. Aucun groupe ne naît dans le champ sans annonce, une vague de barricade sort toujours derrière elle (`zmin`).
- Cavaliers : un groupe charge dans une seule bande commune (`g.ch`), jamais un couloir par cavalier.
- Portes : le choix se fait quand le premier rang touche la porte. Chaque soldat garde sa place `s.k` ; `s.lum` et `s.ton` donnent la lueur de passage. La valeur affichée sur une porte + est celle que l'escouade recevra (héros et reliques compris).
- L'escouade n'occupe jamais plus de 70 % de la route (48 % en rangs serrés).

## Plein écran et version (v1.2)
- Depuis l'icône de l'iPhone, lancé téléphone droit, iOS donne un écran plus court que le vrai de la hauteur de la barre d'état (873 sur 932) ; rien ne peut être dessiné dans la bande, peinte avec le fond de `<html>`. La page doit être plus haute que cet écran pour qu'iOS le complète : règle `display-mode: standalone` de `src/index.html`, à ne pas remplacer par `100%`, `100dvh` ou des hauteurs sur `#jeu`. Mesures : https://github.com/LivingSparks10/ios-pwa-status-bar-gap
- `src/ecran.js` : seconde tentative en pixels à 1,3 s, puis, si la bande reste, elle prend la couleur du bas de l'image et `--manque` réduit `--bs`. Sans effet hors de l'icône.
- La taille du rendu suit `canvas.clientWidth/Height` à chaque `resize` : ne jamais figer une mesure prise au lancement.
- `src/version.js` : `__VERSION__` et `__DATE__` posés par `build.mjs` ; « dev » dans les outils.
