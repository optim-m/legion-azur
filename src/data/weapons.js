// 16 armes. dps = dégâts par seconde et par soldat. Chaque arme a un comportement propre (kind).
// obj = multiplicateur contre barils, portes et boss. phi / phiB = part de l'armée abattue avant un choc / retirée à un baril, mesurée par tools/calibrer.mjs.
// kind : shot | cone | lob | beam | chain | homing | boomerang | orb | rail | bounce
// streams = nombre max de tireurs visibles par salve ; pierce = ennemis traversés en plus du premier.
// evo : au niveau 5, choix définitif (modifiable contre de l'or) entre deux spécialisations.
export const WEAPONS = {
  mousquet: { nom: 'Mousquet', el: 'balle', kind: 'shot', dps: 1.33, obj: 1.0, phi: 0.3, phiB: 0.49, rof: 3.2, speed: 34, range: 24, streams: 14, pierce: 0, aoe: 0, spread: 0.02, color: '#ffd45e', unlock: 0,
    desc: 'Tir droit et régulier. Bon partout, excellent nulle part.',
    evo: { A: { nom: 'Double canon', desc: '2 balles par tir, 65 % des dégâts chacune.', fx: { multi: 2, dmgMul: 0.65 } }, B: { nom: 'Tireur d’élite', desc: '+18 % de coups critiques, portée +20 %.', fx: { crit: 0.18, rangeMul: 1.2 } } } },
  tromblon: { nom: 'Tromblon', el: 'balle', kind: 'shot', dps: 1.48, obj: 1.85, phi: 0.36, phiB: 0.45, rof: 1.5, speed: 30, range: 16, streams: 10, pierce: 1, aoe: 0, spread: 0.3, multi: 4, knock: 1.1, color: '#ffb03a', unlock: 0,
    desc: 'Énorme à bout portant, inutile de loin. Repousse la première ligne.',
    evo: { A: { nom: 'Souffle', desc: 'Recul doublé et +25 % de portée.', fx: { knockMul: 2, rangeMul: 1.25 } }, B: { nom: 'Chevrotine', desc: '+3 plombs par tir, 75 % des dégâts chacun.', fx: { multiAdd: 3, dmgMul: 0.75 } } } },
  arbalete: { nom: 'Arbalète lourde', el: 'percant', kind: 'shot', dps: 0.351, obj: 2.85, phi: 0.3, phiB: 0.4, rof: 1.6, speed: 40, range: 28, streams: 9, pierce: 3, aoe: 0, spread: 0.0, color: '#e8f1ff', unlock: 0,
    desc: 'Carreaux qui traversent 4 ennemis et percent les armures.',
    evo: { A: { nom: 'Carreau infini', desc: 'Traverse tout.', fx: { pierceAdd: 99 } }, B: { nom: 'Pointe de titane', desc: '+45 % de dégâts aux blindés et aux boss.', fx: { fam: { blinde: 1.45, boss: 1.45 } } } } },
  flammes: { nom: 'Lance-flammes', el: 'feu', kind: 'cone', dps: 0.417, obj: 3.93, phi: 0.39, phiB: 0.3, rof: 11, speed: 15, range: 10, streams: 8, pierce: 99, aoe: 0, spread: 0.17, burn: 0.12, color: '#ff6a2a', unlock: 0,
    desc: 'Traverse et embrase les nuées. Portée très courte.',
    evo: { A: { nom: 'Napalm', desc: 'Les ennemis en feu brûlent leurs voisins en mourant.', fx: { burnSpread: 1 } }, B: { nom: 'Dragon', desc: 'Portée +45 %.', fx: { rangeMul: 1.45 } } } },
  roquette: { nom: 'Lance-roquettes', el: 'explosif', kind: 'shot', dps: 0.307, obj: 4.62, phi: 0.32, phiB: 0.69, rof: 1.1, speed: 22, range: 27, streams: 6, pierce: 0, aoe: 1.7, spread: 0.03, color: '#ff8a3c', unlock: 0,
    desc: 'Explosion de zone. Écrase les groupes serrés et les structures.',
    evo: { A: { nom: 'Ogive', desc: 'Zone d’explosion +50 %.', fx: { aoeMul: 1.5 } }, B: { nom: 'Fragmentation', desc: 'Chaque explosion projette 4 éclats.', fx: { frag: 4 } } } },
  gatling: { nom: 'Gatling', el: 'balle', kind: 'shot', dps: 1.21, obj: 1.0, phi: 0.35, phiB: 0.61, rof: 9, speed: 38, range: 24, streams: 9, pierce: 0, aoe: 0, spread: 0.08, spool: 1.6, color: '#ffe08a', unlock: 3,
    desc: 'Monte en cadence tant qu’elle tire. Fauche les troupes légères.',
    evo: { A: { nom: 'Canons chauffés', desc: 'À pleine cadence, les balles deviennent du feu.', fx: { hot: 1 } }, B: { nom: 'Munitions blindées', desc: 'Traverse 1 ennemi de plus.', fx: { pierceAdd: 1 } } } },
  givre: { nom: 'Canon à givre', el: 'givre', kind: 'shot', dps: 0.452, obj: 2.8, phi: 0.28, phiB: 0.35, rof: 2.4, speed: 24, range: 20, streams: 9, pierce: 1, aoe: 0.7, spread: 0.05, slow: 0.45, freeze: 0.1, color: '#7fe3ff', unlock: 5,
    desc: 'Ralentit, puis gèle. Un ennemi gelé subit +50 % de dégâts.',
    evo: { A: { nom: 'Zéro absolu', desc: 'Chances de gel doublées.', fx: { freezeMul: 2 } }, B: { nom: 'Éclats', desc: 'Un ennemi gelé qui meurt explose en éclats.', fx: { shatter: 1 } } } },
  tesla: { nom: 'Bobine Tesla', el: 'foudre', kind: 'chain', dps: 0.576, obj: 1.78, phi: 0.34, phiB: 0.4, rof: 2.0, range: 17, streams: 6, chains: 4, jump: 3.4, color: '#8fa8ff', unlock: 8,
    desc: 'Vise seule et rebondit entre 5 ennemis. Aucun besoin de s’aligner.',
    evo: { A: { nom: 'Réseau', desc: '+4 rebonds.', fx: { chainsAdd: 4 } }, B: { nom: 'Surtension', desc: '15 % de chances d’étourdir.', fx: { stun: 0.15 } } } },
  boomerang: { nom: 'Lames boomerang', el: 'percant', kind: 'boomerang', dps: 0.398, obj: 3.27, phi: 0.36, phiB: 0.3, rof: 1.3, speed: 21, range: 15, streams: 7, pierce: 99, spread: 0.09, color: '#c9f0ff', unlock: 11,
    desc: 'Traverse à l’aller et au retour : chaque ennemi peut être touché deux fois.',
    evo: { A: { nom: 'Orbite', desc: 'Les lames tournent 1 s autour de la troupe au retour.', fx: { orbit: 1 } }, B: { nom: 'Lames larges', desc: 'Taille +60 %.', fx: { sizeMul: 1.6 } } } },
  mortier: { nom: 'Mortier', el: 'explosif', kind: 'lob', dps: 0.251, obj: 5.86, phi: 0.34, phiB: 0.68, rof: 0.75, range: 32, streams: 5, aoe: 2.2, flight: 1.1, color: '#ffa05a', unlock: 14,
    desc: 'Vise seul le groupe le plus dense, passe au-dessus des murs et des boucliers.',
    evo: { A: { nom: 'Bombes incendiaires', desc: 'Laisse une flaque de feu 3 s.', fx: { puddle: 'feu' } }, B: { nom: 'Tir groupé', desc: '+2 obus, dégâts 60 %.', fx: { multiAdd: 2, dmgMul: 0.6 } } } },
  laser: { nom: 'Rayon solaire', el: 'arcane', kind: 'beam', dps: 2.0, obj: 0.68, phi: 0.29, phiB: 0.81, rof: 15, range: 26, streams: 4, ramp: 2.2, color: '#ff7be0', unlock: 18,
    desc: 'Rayon continu : les dégâts montent jusqu’à ×2,2 sur la même cible.',
    evo: { A: { nom: 'Prisme', desc: 'Le rayon touche aussi 2 voisins.', fx: { prism: 2 } }, B: { nom: 'Surchauffe', desc: 'Montée maximale ×3,2.', fx: { rampMax: 3.2 } } } },
  acide: { nom: 'Pulvérisateur d’acide', el: 'acide', kind: 'lob', dps: 0.177, obj: 6.35, phi: 0.34, phiB: 0.54, rof: 1.5, range: 25, streams: 6, aoe: 1.3, flight: 0.7, puddle: 'acide', shred: 0.35, aim: 'front', color: '#a6f03c', unlock: 22,
    desc: 'Flaques corrosives : ronge les armures, +35 % de dégâts subis.',
    evo: { A: { nom: 'Marée', desc: 'Flaques +60 % plus grandes et plus longues.', fx: { puddleMul: 1.6 } }, B: { nom: 'Corrosion', desc: 'Bonus de dégâts subis porté à 70 %.', fx: { shredAdd: 0.35 } } } },
  essaim: { nom: 'Missiles essaim', el: 'explosif', kind: 'homing', dps: 0.768, obj: 1.63, phi: 0.34, phiB: 0.6, rof: 2.6, speed: 17, range: 26, streams: 9, aoe: 0.9, turn: 6.5, color: '#ffc36b', unlock: 26,
    desc: 'Missiles à tête chercheuse, parfaits contre les volants et les fuyards.',
    evo: { A: { nom: 'Nuée', desc: '+1 missile par tir, dégâts 65 %.', fx: { multiAdd: 1, dmgMul: 0.65 } }, B: { nom: 'Priorité élite', desc: 'Vise les élites, +50 % de dégâts sur elles.', fx: { eliteAim: 1.5 } } } },
  disques: { nom: 'Disques ricochet', el: 'balle', kind: 'bounce', dps: 0.456, obj: 1.99, phi: 0.37, phiB: 0.45, rof: 2.0, speed: 25, range: 34, streams: 8, pierce: 2, bounces: 4, spread: 0.5, color: '#6fffd2', unlock: 31,
    desc: 'Rebondit sur les bords de la carte. Redoutable entre deux murets.',
    evo: { A: { nom: 'Rebond infini', desc: 'Chaque rebond relance le disque et ajoute 12 % de dégâts.', fx: { bouncesAdd: 6, bounceDmg: 1.12 } }, B: { nom: 'Dents de scie', desc: 'Traverse 4 ennemis de plus.', fx: { pierceAdd: 4 } } } },
  rail: { nom: 'Canon électro\u00admagnétique', el: 'percant', kind: 'rail', dps: 0.093, obj: 9.23, phi: 0.36, phiB: 0.58, rof: 0.7, range: 32, streams: 3, width: 0.55, color: '#9ff3ff', unlock: 37,
    desc: 'Une ligne instantanée qui traverse tout l’écran. L’alignement fait tout.',
    evo: { A: { nom: 'Triple rail', desc: '+2 lignes, 80 % des dégâts chacune.', fx: { streamsAdd: 2, dmgMul: 1.33 } }, B: { nom: 'Onde de choc', desc: 'Repousse et étourdit 0,4 s.', fx: { knock: 1.5, stunAll: 0.4 } } } },
  vide: { nom: 'Canon à vide', el: 'arcane', kind: 'orb', dps: 0.163, obj: 10.3, phi: 0.48, phiB: 0.5, rof: 0.45, speed: 7.5, range: 22, streams: 2, aoe: 3.0, pull: 7, life: 2.6, color: '#b46bff', unlock: 44,
    desc: 'Un trou noir lent qui aspire les rouges. À combiner avec une arme de zone.',
    evo: { A: { nom: 'Singularité', desc: 'Aspiration +60 %, durée +1 s.', fx: { pullMul: 1.6, lifeAdd: 1 } }, B: { nom: 'Implosion', desc: 'Explose en fin de vie (×4 dégâts).', fx: { implode: 4 } } } },
};
export const WEAPON_IDS = Object.keys(WEAPONS);
export const WEAPON_MAX = 15;
// Bonus de dégâts permanents : +9 % par niveau.
export const weaponPower = (lvl) => 1 + 0.09 * (Math.max(1, lvl) - 1);
export const weaponCost = (lvl) => Math.round(120 * Math.pow(1.42, lvl - 1) / 10) * 10; // or pour passer de lvl à lvl+1
