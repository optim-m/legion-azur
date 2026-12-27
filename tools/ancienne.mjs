// Sauvegarde telle que la v1.2.0 l'écrivait, pour un joueur avancé (47 niveaux gagnés) : sert à vérifier que la v2 la relit sans perte.
export function ancienne() {
  const levels = {}, hard = { '1-1': 2, '1-5': 1, '2-12': 1 }, st = [7, 3, 5, 1, 7, 6 | 1, 1];
  for (let w = 1, k = 0; w <= 5; w++) for (let i = 1; i <= 12 && k < 50; i++, k++) levels[`${w}-${i}`] = k % 17 === 16 ? { st: 0, best: 0, time: 0, tries: 4 } : { st: st[k % 7], best: 80 + k * 73, time: 45 + k, tries: 1 + (k % 4) };
  const arme = (lvl, evo = null) => ({ lvl, evo });
  return { v: 1, t: 1766000000000, or: 48215, gemmes: 143, levels, hard,
    weapons: { mousquet: arme(6, 'B'), tromblon: arme(2), arbalete: arme(11, 'A'), flammes: arme(5), roquette: arme(12, 'B'), gatling: arme(4), givre: arme(10, 'A'), tesla: arme(3), boomerang: arme(2), mortier: arme(15, 'B'), laser: arme(3), acide: arme(2), essaim: arme(3), disques: arme(3), rail: arme(4), vide: arme(4) },
    relics: { corne: { lvl: 5 }, silex: { lvl: 3 }, ecaille: { lvl: 2 }, etendard: { lvl: 2 }, coeur: { lvl: 1 }, grimoire: { lvl: 1 }, soleil: { lvl: 1 } }, tech: { effectif: 18, poudrerie: 14, armurerie: 15, cadence: 9, recrutement: 6, relance: 1 },
    equip: { weapons: ['roquette', 'mortier'], hero: 'selene', power: 'clairon', relics: ['corne', 'soleil', 'coeur'] },
    endless: { best: 30145720, wave: 37 }, daily: { date: '2025-12-24', best: 81230, won: true }, starChests: 9, fails: { '4-5': 6 }, ach: { kills: 5, wins: 3, stars: 1, bosses: 2, crates: 3, maxArmy: 4, bestCombo: 4, endless: 3, daily: 1 }, seen: { ult: 1, 'arme:gatling': 1, 'arme:givre': 1 },
    stats: { kills: 3912455, bosses: 11, crates: 812, gates: 1490, maxArmy: 4839, bestCombo: 619866, recruits: 3180, daily: 4, goblins: 6, time: 41230, runs: 173, losses: 88123 },
    settings: { sfx: 0.8, music: 0.3, quality: 'auto', diff: 'normal', shake: true, numbers: true, sens: 1.3 } };
}
