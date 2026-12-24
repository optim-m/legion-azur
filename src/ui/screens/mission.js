// Fiche de mission : ce qui attend l'escouade, équipement modifiable sur place, bouton Combattre toujours visible.
import { html, brut, ic, nb, efficacite, elementsConseilles, faibleContre, ennemi, estBoss } from '../util.js';
import { etoiles, puceEl, niveau, titre, verdict, jauge, prix, listeArmes, listeHeros, listePouvoirs, listeReliques } from '../parts.js';
import { ficheEnnemi } from './bestiaire.js';
import { scene } from '../scenes.js';
import { MODES, MUTATORS, WORLDS } from '../../data/worlds.js';
import { FAMILLES } from '../../data/elements.js';
import { WEAPONS } from '../../data/weapons.js';
import { HEROES, POWERS } from '../../data/heroes.js';
import { BOSSES } from '../../data/enemies.js';
import { RELICS } from '../../data/relics.js';

const AMB = { jour: 'Plein jour', crepuscule: 'Crépuscule', nuit: 'Nuit', tempete: 'Tempête' };
const AMB_IC = { jour: 'jour', crepuscule: 'crepuscule', nuit: 'nuit', tempete: 'orage' };
const DIFFS = [['normal', 'Normal', 'La difficulté prévue pour ce niveau.'], ['difficile', 'Difficile', 'Ennemis renforcés.'], ['cauchemar', 'Cauchemar', 'Ennemis très renforcés, aucune erreur permise.']];
const special = (id) => id === 'infini' || id.startsWith('defi-');

function carteArme(ui, slot, level) {
  const s = ui.save, id = s.s.equip.weapons[slot];
  if (!id) return html`<button class="slot-arme vide" data-a="slotArme" data-slot="${slot}"><span class="vig">${ic('plus')}</span><b>Ajouter une arme</b><small>Vous échangez en pleine bataille.</small></button>`;
  const w = WEAPONS[id], e = efficacite(id, s, level), c = s.weaponUpCost(id);
  return html`<div class="slot-arme ${e.cls}"><button class="slot-corps" data-a="slotArme" data-slot="${slot}" aria-label="Changer ${w.nom}">${ui.vig('arme', id)}<b>${w.nom}</b>
      <span class="puces">${puceEl(w.el)}${niveau(s.s.weapons[id].lvl)}</span>${jauge(e.pct, e.cls)}${verdict(e)}<span class="slot-changer">${ic('echange')}</span></button>
    ${c === null ? html`<span class="slot-up maxi">Niveau max</span>` : html`<button class="slot-up ${s.s.or >= c ? 'ok' : ''}" data-a="upArme" data-id="${id}" data-s="">${ic('monter')}<span>Améliorer</span>${prix(c)}</button>`}</div>`;
}
const petitSlot = (a, data, corps, nom) => html`<button class="slot-p" data-a="${a}" data-slot="${data}">${corps}<small>${nom}</small></button>`;

function adversaires(ui, level) {
  const boss = level.boss && BOSSES[level.boss] ? [level.boss] : [], types = [...boss, ...(level.intel?.enemies || []).filter((t) => ennemi(t) && !boss.includes(t))].slice(0, 9);
  const fams = Object.entries(level.intel?.fams || {}).filter(([f, p]) => FAMILLES[f] && p > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const tot = Object.values(level.intel?.fams || {}).reduce((a, b) => a + b, 0) || 1, reco = elementsConseilles(level);
  return html`${titre('Adversaires', html`<small>Touchez pour les détails</small>`)}
    <div class="foes defile" data-scroll="foes">${types.map((t) => html`<button class="foe ${estBoss(t) ? 'boss' : ''}" data-a="ennemi" data-id="${t}">${ui.vig('ennemi', t)}<small>${ennemi(t).nom}</small></button>`)}</div>
    <div class="fams">${fams.map(([f, p]) => html`<div class="fam"><span class="fam-n">${ic('fam:' + f)}<b>${FAMILLES[f].nom}</b><i>${nb(Math.round(p / tot * 100))} %</i></span><span class="fam-f">${faibleContre(f).length ? html`<small>Faible contre</small>${faibleContre(f).map((e) => ic('el:' + e, { title: e }))}` : html`<small>Aucun point faible</small>`}</span></div>`)}</div>
    <div class="reco"><span class="reco-t">${ic('conseil')}<b>Éléments conseillés</b></span><span class="puces">${reco.map((r) => puceEl(r.e, r.fort ? 'forte' : ''))}</span></div>`;
}

function puissance(ui, level) {
  const moi = ui.save.power(), la = Math.max(1, Math.round(level.power || 1)), k = moi / la;
  const [cls, txt] = k >= 1 ? ['bon', 'Votre armée est prête.'] : k >= 0.8 ? ['moyen', 'Combat serré : bien choisir ses armes compensera.'] : ['faible', 'Mission risquée : améliorez vos armes ou votre armée.'];
  return html`<div class="puiss ${cls}"><div class="puiss-l"><span>${ic('puissance')}<b>${nb(moi)}</b><small>Vous</small></span><span class="puiss-c"><small>Conseillée</small><b>${nb(la)}</b></span></div>
    <div class="puiss-b"><i style="transform:scaleX(${Math.min(1, k / 1.25).toFixed(3)})"></i><em style="left:80%"></em></div><p>${txt}</p></div>`;
}

export default {
  rendre(ui, p) {
    const level = p.level = ui.app.getLevel(p.id) || {}, s = ui.save, eq = s.s.equip, id = String(level.id || p.id), spe = special(id), m = MODES[level.mode] || MODES.assaut, w = WORLDS[(level.world || 1) - 1];
    const st = s.s.levels[id]?.st || 0, moral = s.morale(id), diff = s.s.settings.diff, dur = s.s.hard[id] || 0;
    const sur = id === 'infini' ? 'Mode Infini' : spe ? 'Défi du jour' : `${id}, ${w?.nom || ''}`;
    return html`<div class="mission-haut">${brut(scene(level.world || 1, { armee: false }))}<button class="btn-ic" data-a="retour" data-s="retour" aria-label="Retour">${ic('retour')}</button>
        <div class="mission-t"><p>${sur}</p><h1>${level.nom || m.nom}</h1></div>${spe ? '' : etoiles(s.starsOf(id), 'moy')}</div>
      <div class="mission-corps defile" data-scroll="mission">
        <div class="mode-l"><span class="mode-ic">${ic('mode:' + (level.mode || 'assaut'))}</span><span><b>${m.nom}</b>${m.desc}</span>${AMB[level.ambience] ? html`<span class="amb">${ic(AMB_IC[level.ambience])}${AMB[level.ambience]}</span>` : ''}</div>
        ${(level.mutators || []).filter((x) => MUTATORS[x]).map((x) => html`<div class="mut"><span>${ic('mut:' + x)}</span><p><b>${MUTATORS[x].nom}.</b> ${MUTATORS[x].desc}</p></div>`)}
        ${level.boss && BOSSES[level.boss] ? html`<div class="mut boss"><span>${ic('boss:' + level.boss)}</span><p><b>${BOSSES[level.boss].nom}.</b> ${BOSSES[level.boss].tip}</p></div>` : ''}
        ${adversaires(ui, level)}
        ${titre('Votre équipement')}
        <div class="slots-arme">${carteArme(ui, 0, level)}${carteArme(ui, 1, level)}</div>
        <div class="slots-p">${petitSlot('slotHeros', '', ui.vig('heros', eq.hero), HEROES[eq.hero].nom.split(' ').pop())}${petitSlot('slotPouvoir', '', html`<span class="vig">${ic('pouvoir:' + eq.power)}</span>`, POWERS[eq.power].nom)}
          ${eq.relics.map((r, i) => petitSlot('slotRelique', i, html`<span class="vig ${r ? 'rar-' + RELICS.find((x) => x.id === r)?.r : 'creux'}">${ic(r ? 'relique:' + r : 'plus')}</span>`, r ? 'Relique' : 'Libre'))}</div>
        ${puissance(ui, level)}
        ${moral > 0 ? html`<div class="mut moral"><span>${ic('morale')}</span><p><b>Moral renforcé : +${nb(Math.round(moral * 100))} %.</b> Après plusieurs échecs ici, vos soldats se battent plus fort.</p></div>` : ''}
        ${titre('Objectifs')}
        <ul class="objectifs">${(level.objectives || []).map((o, i) => html`<li class="${!spe && st >> i & 1 ? 'fait' : ''}">${ic(!spe && st >> i & 1 ? 'etoile' : 'etoilevide')}<span>${o.txt}</span>${spe || st >> i & 1 ? '' : html`<em>${ic('gemme')}3</em>`}</li>`)}</ul>
        ${spe ? '' : html`${titre('Difficulté')}
        <div class="segment" role="radiogroup" aria-label="Difficulté">${DIFFS.map(([d, nom]) => html`<button role="radio" aria-checked="${d === diff ? 'true' : 'false'}" class="${d} ${d === diff ? 'actif' : ''}" data-a="diff" data-d="${d}">${nom}</button>`)}</div>
        <p class="note">${DIFFS.find((d) => d[0] === diff)?.[2]} ${!spe && diff !== 'normal' ? (dur >= (diff === 'cauchemar' ? 2 : 1) ? 'Récompense déjà gagnée.' : html`Première victoire : <b>${diff === 'cauchemar' ? 8 : 4} gemmes</b>.`) : ''}</p>`}
      </div>
      <div class="mission-pied"><button class="btn or geant" data-a="combattre" data-id="${id}" data-s="">${ic('mode:assaut')}<span>Combattre</span></button></div>`;
  },
  actions: {
    combattre(d, b, ui) { ui.app.start(d.id); },
    ennemi(d, b, ui) { ficheEnnemi(ui, d.id); },
    diff(d, b, ui) { ui.app.setSettings({ diff: d.d }); ui.refresh(); },
    upArme(d, b, ui) { acheter(ui, b, () => ui.save.upgradeWeapon(d.id), ui.save.weaponUpCost(d.id), '.slot-arme .niv'); },
    slotArme(d, b, ui) {
      const slot = +d.slot, level = ui.params.level;
      ui.feuille({ titre: slot ? 'Arme de réserve' : 'Arme principale', rendre: () => listeArmes(ui, slot, level), actions: {
        choisirArme(x) { ui.save.equipWeapon(slot, x.id); ui.fermerFeuille(); ui.refresh(); ui.sceneEquipe(level.world); },
        retirerArme() { ui.save.equipWeapon(1, null); ui.fermerFeuille(); ui.refresh(); } } });
    },
    slotHeros(d, b, ui) { choixHeros(ui, () => { ui.fermerFeuille(); ui.refresh(); ui.sceneEquipe(ui.params.level?.world); }); },
    slotPouvoir(d, b, ui) { choixPouvoir(ui); },
    slotRelique(d, b, ui) { choixRelique(ui, +d.slot); },
  },
};

// --- choix partagés avec les onglets Armée et Reliques
export const essaiHeros = (ui, id, b, suite) => { if (ui.save.equipHero(id)) suite(); else { ui.secouer(b); ui.toast('Ce héros vous rejoindra plus tard.', 'info'); } };
export const essaiPouvoir = (ui, id, b, suite) => { if (ui.save.equipPower(id)) suite(); else { ui.secouer(b); ui.toast('Ce pouvoir se débloque plus tard.', 'info'); } };
function choixHeros(ui, suite) { ui.feuille({ titre: 'Choisir un héros', rendre: () => listeHeros(ui), actions: { choisirHeros: (x, b) => essaiHeros(ui, x.id, b, suite) } }); }
function choixPouvoir(ui) { ui.feuille({ titre: 'Pouvoir tactique', rendre: () => listePouvoirs(ui), actions: { choisirPouvoir: (x, b) => essaiPouvoir(ui, x.id, b, () => { ui.fermerFeuille(); ui.refresh(); }) } }); }
export function choixRelique(ui, slot) {
  ui.feuille({ titre: `Relique, emplacement ${slot + 1}`, rendre: () => listeReliques(ui, slot), actions: {
    choisirRelique(x) { ui.save.equipRelic(slot, x.id); ui.fermerFeuille(); ui.refresh(); },
    retirerRelique() { ui.save.equipRelic(slot, null); ui.fermerFeuille(); ui.refresh(); } } });
}
// Achat en or : son, retour visuel, ou explication de ce qui manque.
export function acheter(ui, b, faire, cout, cible) {
  if (cout === null || cout === undefined) return;
  if (faire()) { ui.son('achat'); ui.refresh(); if (cible) ui.bondir(cible); } else { ui.son('erreur'); ui.secouer(b); ui.toast(`Il manque ${nb(cout - ui.save.s.or)} or.`, 'or'); }
}
