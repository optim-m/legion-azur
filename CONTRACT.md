# Légion Azur v2 : contrat technique entre modules

Jeu iPhone en portrait (Safari et icône d'écran d'accueil), textes affichés en français, vouvoiement. Vanilla JS + three.js, un seul fichier HTML à la fin (`node build.mjs`).
Ce que Maxime a demandé pour la v2, qui passe avant toute autre considération :
- ressembler aux captures de pub (ici `ref/` chez l'auteur) : route nette, deux voies, portes bleues, gros barils chiffrés, foules rouges chiffrées, muret central ;
- choisir un chemin clair, sentir que chaque choix compte ; plus de stratégie et plus de satisfaction ;
- aucun chef devant : seulement des troupes ;
- le nombre de soldats dessinés est exactement le nombre affiché (jusqu'à 2 000). Si le téléphone peine, on baisse la qualité graphique, jamais le nombre ;
- « j'ai l'impression de jouer à une pub qui donne envie ».

## Fichiers
- `src/sim/` moteur pur, déterministe, sans DOM : `sim.js` (classe Sim, armée, déroulé), `terrain.js` (embranchements, portes, barils, pièges), `ennemis.js` (groupes rouges, choc), `bosses.js`, `armes.js`, `calcul.js` (le calcul mental, partagé), `foule.js` (formes de foule). **Lecture seule pour tous les autres modules.**
- `src/levels/` génération des 120 niveaux, du défi du jour et du mode Infini. `src/data/` armes, ennemis, cartes, héros, mondes, textes.
- `src/view/` : `renderer.js` (caméra, boucle d'image, tirs, boss, zones, effets, qualité adaptative, vignettes, écran de menu), `foule.js` (toutes les foules et leurs nombres), `terrain.js` (tout ce qui est posé sur la route), `fx.js` (particules, sprites, décalques, segments, dômes), `labels.js` (nombres), `commun.js` (petites fonctions et couleurs), `models/units.js` (soldats, ennemis), `models/bosses.js`, `models/props.js` (armes, objets), `worlds.js` et `worlds/` (décors), `bend.js` (courbure).
- `src/ui/` interface DOM, `src/audio/` son synthétisé, `src/meta/` sauvegarde et progression, `src/main.js` liaison, `src/ecran.js` plein écran iOS.
- `tools/vue.mjs` : captures du jeu sans interface (voir l'en-tête du fichier). `tools/shot.mjs` : jeu complet avec interface.

## Repère
Sim : `x` latéral (x < 0 = voie gauche « G », x > 0 = voie droite « D »), `z` vers l'avant. Three : `z = -z_sim`, y vers le haut. La route fait toujours 14 de large (x de -7 à 7). Muret central à x = 0, largeur 0,9. Centre d'une voie : ±3,72. Une porte fait 6,1 de large. L'armée ne dépasse jamais 5,5 de large : au-delà d'environ 60 soldats elle s'allonge vers l'arrière (2 000 soldats : environ 28 de long). Vue : les objets apparaissent à 62 devant l'armée.
Rythme : un choix toutes les 7 à 8 secondes ; dans une voie, deux obstacles successifs sont à 10,5 l'un de l'autre.

## Boucle
`main.js` : pas fixe 1/60 s `sim.step(1/60)`, puis `renderer.render(sim, alpha, dt)`, `ui.hud.update(sim, dt)`, `ui.hud.onEvents`, `audio.onEvents`, puis les événements sont vidés. Les objets portent `px, pz` (position au pas précédent) : dessiner à `px + (x - px) * alpha`.

## État de la partie lu par l'image, l'interface et le son (lecture seule)
- `sim.phase` : 'intro' | 'run' | 'autel' | 'gagne' | 'perdu'. `sim.time`, `sim.progress` 0..1, `sim.mode` : 'assaut' | 'siege' | 'duel' | 'poursuite' | 'boss', `sim.level`, `sim.S` (statistiques), `sim.width` = 14.
- `sim.squad` : `{ x, z, px, pz, count, halfW, len, halfL, s (écart entre soldats), ech (taille d'une figurine), dir (1, ou -1 après la volte-face), turned, heading, weapons:[{id,lvl,evo}|null ×2], cur, shield (pertes que le bouclier absorbera encore), shieldMax, choc 0..1 (mêlée en cours), cote (-1 | 0 | 1 : voie verrouillée), slowT, dash, maxCount }`. **`q.z` est le premier rang** ; la troupe s'étend derrière, de `q.z` à `q.z - q.dir * q.len`.
- `sim.soldiers[]` : un objet par soldat réel, `sim.soldiers.length === squad.count` toujours. `{ id, x, z, px, pz, face, t (âge, < 0,34 : il vient d'apparaître), lum 0..1 (lueur après une porte ou un ralliement), ton (1 porte bleue, 2 dorée, 3 rouge) }`. Triés du premier au dernier rang.
- `sim.groups` (Map) : `{ id, color:'rouge'|'gris', x, z (premier rang), px, pz, n (nombre affiché = ce qu'il coûte), n0, M (membres), l (demi-largeur), len, dir (-1 : avance vers vous), etat:'attend'|'marche'|'choc', label, finale, passe, ech (taille des figurines), charge (1 = cavalerie qui se prépare, 2 = lancée) }`.
- `sim.enemies[]` : un objet par unité rouge : `{ id, type, x, z, px, pz, y, h, r, hp, maxHp, hit 0..1, face, state:'attend'|'marche'|'charge'|'prepare'|'attaque'|'etourdi', G (son groupe), force (soldats qu'il vaut), elite, boss, mini, frozen, slowT, burnT, stun, shield, ghost, passe }`.
- `sim.neutrals[]` : recrues grises `{ id, x, z }` (membres des groupes gris).
- `sim.gates[]` : `{ id, x, z, w, op:'+'|'-'|'x'|'/'|'buff', val, buff:'cadence'|'degats'|'portee'|'bouclier'|'arme'|'ultime', hidden (affiche « ? »), cost (> 0 : la porte grossit quand on tire dessus), cap, hit, ouvert, vus, n0, rate (dépassée sans être prise), pair, vz }`. **Le nombre à écrire est `sim.valeur(g)`**, bonus compris.
- `sim.crates[]` : barils `{ id, x, z, r, hw (demi-longueur, 2,45), n (soldats qu'il coûte encore), n0, hit, choc (la troupe est dessus), content:{ t:'soldats'|'arme'|'or'|'bombe'|'relique'|'pouvoir'|'soin', n, id }, vz, rot }`.
- `sim.walls[]` murets `{ x, z, len, w, h }`. `sim.traps[]` `{ type, x, z, w, l, part (part de l'armée fauchée), k, ang, amp, nappe, vz, dir }`, types : pics, scie, marteau, lave, laser, trou, rondins, mine ; nappes : sable, glace, vent, poison. `sim.barricades[]` portes de forteresse `{ z, n, n0, hit, final, choc }`. `sim.altars[]` `{ z }`. `sim.zones[]` attaques annoncées au sol. `sim.shots`, `sim.eshots`, `sim.beams`, `sim.allies`.
- `sim.forks[]` : `{ id, z (pointe du muret), z1 (fin), G:[ops], D:[ops], pris:'G'|'D'|null, est:{G,D} (effectif prévu à la sortie de chaque voie, avec votre équipement ; connu à partir de 40 avant le muret), bon, egal, fini }`.
- `sim.finale` : effectif de la dernière armée, de la garnison ou du boss, connu dès la première seconde. `sim.rival` (duel) `{ n }` : l'armée rouge qui reçoit tout ce que vous refusez. `sim.chaser` (poursuite) `{ z, n, gap, room (distance au dernier rang) }`.
- `sim.boss` : `{ e (l'unité), id, nom, n, n0, phase 1..3, on, mini, tm (temps dans la manche), choc }`.
- `sim.ult { charge 0..100, id, active }`, `sim.power { id, cd, cdMax, active }`, `sim.offer` (cartes de l'autel), `sim.stats { kills, combo, comboT, gold, choix, bons… }`.

### Événements : `sim.events`, chaque entrée `{ e, … }`
Choix : `choix {cote,bon,egal,est,autre,x,z}` (la troupe s'engage dans une voie ; `est` et `autre` : effectifs prévus) · `bilan {cote,bon,egal,nous,est,autre,n,total,x,z}` (sortie du muret ; n bons choix sur total) · `rival {n,d,x,z,cote}` (en duel, l'armée rouge vient de prendre l'autre voie : d = variation).
Portes : `porte {id,op,val,buff,x,z,good,before,n,g}` (la tête franchit) · `passe {id,n,d,k,ton,x,z,total}` (n soldats viennent de franchir, d = variation, k = 0..1) · `portefin {id,n,good,ton,x,z}` · `portegrandit {id,x,z,val}`.
Effectif : `gain {x,z,n,cause:'prisonnier'|'baril'|'clairon'|'carte'|'conversion'|'phenix'}` · `perte {x,z,n,cause:'melee'|'tir'|'piege'|'boss'|'porte'|'baril',pts:[[x,z]…]}`.
Choc : `alarme {id,x,z,n}` (un groupe se met en marche) · `choc {debut:true,n,nous,x,z,id,finale,boss}` puis toutes les 0,1 s `choc {x,z,w,n}` · `choc {dos:true}` (la horde mord les derniers rangs) · `heurt {x,z,n,id,porte}` (contact avec un baril ou une porte de forteresse) · `ruee {id,x,z,n}` (la dernière armée charge) · `barilcasse {x,z,content,n}` · `barricade {z,x,final,n}`.
Boss : `bossarrive {id,nom,mini}` · `bossphase {n}` · `bossrecul {n,x,z}` (fin de manche, il bondit en arrière) · `bossmort {x,z}`.
Poursuite : `chasse {gap,n}` · `volteface {n}`. Tirs : `tir {w,el,x,z,n}` · `touche {x,z,y,el,dmg,crit,fam,id,heavy}` · `bloque` · `mort {type,x,z,y,el,elite,boss,id,contact,ech}` · `eclair {pts,el}` · `rail {x,z1,z2,w}` · `explosion {x,z,r,el,big}` · `gelbrise {x,z}`.
Divers : `arme {id,slot,lvl}` · `swap` · `pouvoir {id,x,z}` · `ultime {id,x,z}` · `ultpret` · `protege {x,z,n,auto}` (bouclier : absorbera n pertes) · `bouclierbrise {ennemi}` · `or {x,z,n}` · `combo {n}` · `alerte {x,z,r}` · `releve {n}` · `reveil {n}` · `autel` · `carte {id}` · `conseil {txt}` · `texte {x,z,txt,color}` · `gagne` · `perdu`.

## Vocabulaire de l'image
- `R` (créé par renderer.js, passé à terrain.js et foule.js) : `{ fx, lab, S (styles de nombres), P (lot d'un objet), putP, putU, get, lots, mk, lot, geo, pivoter, secouer, cam, camera, project, stats, qs }` et, remis à jour à chaque image, `{ A (alpha), time, dt, ombres, tier, quality, zOmbre }`.
- `putU(lot, x, y, z, taille, face, phase, course, geste, couleur, flash, gel, fantome, brulure, rotation)` : une figurine. `putP(lot, x, y, z, sx, sy, sz, face, tangage, roulis, couleur, flash, voile, lueur)` : un objet.
- `foule.qs` : nombre affiché de l'armée (`shown` s'anime vers `target`), position, pulsation.
- Caméra : plongée d'environ 33°, réglée pour que la dernière rangée du prochain embranchement se lise 2,5 s avant de s'engager ; le premier rang entre 42 et 65 % de la hauteur ; elle recule un peu quand la colonne s'allonge.
- Toute matière visible en jeu passe par `applyBend` (bend.js).

## API attendue
### `src/view/renderer.js`
```
export function createRenderer(canvas, opts) -> {
  setLevel(level),            // construit le décor (ou réutilise) ; doit prendre < 400 ms
  render(sim, alpha, dt),     // dessine + consomme sim.events en lecture (ne pas vider)
  renderMenu(dt, {world, heroId, weaponId, count}),  // scène animée derrière les menus : la troupe marche sur la carte du monde, sans héros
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

## Performance (iPhone 14/15 Pro Max visé à 60 i/s)
- Jusqu'à 2 000 soldats et 1 600 ennemis à l'écran. Niveaux de détail selon la taille de la foule : figurine complète (≤ 260 triangles) sous 150 unités, moyenne (≤ 120) sous 500, simple (≤ 60) au-delà. Budget : 350 000 triangles, 120 appels de dessin.
- Aucune allocation par image dans les boucles chaudes. Pas de post-traitement plein écran. Pas d'image ni de police distante.
- La qualité adaptative baisse d'abord la résolution, puis les ombres, les particules et le décor ; jamais le nombre de figurines.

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
app.cmd             // { swap(), power(), ult(), pick(i), reroll() } — en jeu
app.setSettings(patch)  // applique volumes, qualité, etc. et sauvegarde
app.menuScene({world, heroId, weaponId, count})  // change le diorama 3D animé derrière les menus
app.host            // 'artifact' | 'web'
```
`result` (sim.result) : `{ win, stars:[b,b,b], gold, survivors, maxCount, kills, time, bestCombo, losses, trapLosses, crates, gates, recruits, choix, bons (choix gagnants), forks:[{bon,pris,est}], reste (soldats qui manquaient à la défaite), best (effectif du parcours parfait), score, wave, diff, cause, tip, perks }`.
`reward` (save.applyResult) : `{ gold, gems, newStars, unlocks:[{t,id,nom}], chest:{id,lvl,isNew}|null, record }`.
Écran de jeu, une seule main en portrait : le pouce glisse n'importe où pour déplacer la troupe (main.js). Trois boutons ronds en bas : **Arme** à gauche, **Pouvoir** et **Ultime** à droite. En haut : pause, progression, or, et surtout le nombre à battre (garnison, armée rivale, boss, horde) à côté du vôtre. Les héros s'appellent des commandants : ils donnent un bonus et un ultime, ils ne sont pas sur le terrain.

## Direction artistique
- Matière : jouets de plomb laqués. Bleu azur #1f6bff / #0b3fbf, rouge carmin #e3212f / #8f0f1e, laiton #f2b63c, pierre chaude #d8cdb8, encre #141a33.
- UI : panneaux pleins (pas de verre dépoli), grandes surfaces bleu profond, boutons laiton en relief franc (bordure basse épaisse), coins francs ou très arrondis assumés, nombres énormes en Lilita One contourés. Aucun dégradé violet, aucun emoji, aucune majuscule espacée façon « eyebrow ».
- Tout le texte ≥ 13 px ; phrases normales, français correct (espaces insécables avant : ; ! ? et %).

## Décors (`src/view/worlds.js`)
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

## Règles de combat (v2)
- **Un pour un.** Un nombre rouge coûte ce nombre de soldats, moins ceux que les tirs abattent avant le contact. Même règle pour les barils, les portes de forteresse et le boss (à chaque manche, un contact coûte environ un tiers de l'armée attendue à ce niveau, davantage à partir de la troisième : une armée plus grosse que prévu garde bien plus de monde).
- **Le nombre affiché est vrai** : porte, baril, groupe gris affichent ce que l'armée recevra, bonus d'équipement compris.
- **Un choix est un choix** : 5 avant la pointe du muret, la troupe est poussée d'un côté et n'en change plus. Une porte dépassée est perdue.
- Un piège coûte une part affichée de ceux qui passent dedans. Un bouclier absorbe un nombre de pertes, jamais une durée.
- Le danger vient de devant. Seule la poursuite a une horde derrière, visible en permanence, et l'on se retourne pour la battre à la fin.
- Duel : ce que vous refusez renforce l'armée rouge, jusqu'au dernier choix compris (`renforcer`).
- Poursuite : la horde part à 10 du dernier rang ; un bon choix lui fait perdre 2, un mauvais lui rend 4, et elle ne regagne jamais plus de 6 par tronçon.
- Les rouges de la voie refusée ne se battent jamais (`g.refuse`). La dernière armée charge à moins de 22 (`ruee`) : le choc final a toujours lieu.
- Jusqu'à 2 000 soldats bleus et 1 800 rouges dessinés un pour un ; au-delà, `condenser` remplace des petites unités par des brutes ou des golems, à force égale.
- Les niveaux sont composés avec le même calcul (`calcul.js`) que l'aide affichée ; `tools/ecarts.mjs` vérifie que l'annonce et le réel se tiennent.

## Plein écran et version (v1.2)
- Depuis l'icône de l'iPhone, lancé téléphone droit, iOS donne un écran plus court que le vrai de la hauteur de la barre d'état (873 sur 932) ; rien ne peut être dessiné dans la bande, peinte avec le fond de `<html>`. La page doit être plus haute que cet écran pour qu'iOS le complète : règle `display-mode: standalone` de `src/index.html`, à ne pas remplacer par `100%`, `100dvh` ou des hauteurs sur `#jeu`. Mesures : https://github.com/LivingSparks10/ios-pwa-status-bar-gap
- `src/ecran.js` : seconde tentative en pixels à 1,3 s, puis, si la bande reste, elle prend la couleur du bas de l'image et `--manque` réduit `--bs`. Sans effet hors de l'icône.
- La taille du rendu suit `canvas.clientWidth/Height` à chaque `resize` : ne jamais figer une mesure prise au lancement.
- `src/version.js` : `__VERSION__` et `__DATE__` posés par `build.mjs` ; « dev » dans les outils.

