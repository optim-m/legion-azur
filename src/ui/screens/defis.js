// Défis : mode Infini, défi du jour, succès à réclamer, accès au bestiaire.
import { html, brut, ic, nb, pl, dateLocale } from '../util.js';
import { titre, jauge, prix } from '../parts.js';
import { scene } from '../scenes.js';
import { MODES, MUTATORS } from '../../data/worlds.js';

const SUCCES_IC = { kills: 'crane', wins: 'drapeau', stars: 'etoile', bosses: 'fam:boss', crates: 'arsenal', gates: 'porte', maxArmy: 'soldat', bestCombo: 'combo', recruits: 'recrue', endless: 'mode:infini', daily: 'mode:defi', weaponsMax: 'arme', goblins: 'ennemi:gobelin' };
const UN = { bosses: '1 boss vaincu', daily: '1 défi du jour gagné', weaponsMax: '1 arme au niveau 10', goblins: '1 gobelin attrapé' };

function carteDefi(ui, { id, nom, texte, infos, fait, art }) {
  return html`<button class="defi" data-a="mission" data-id="${id}">${brut(scene(art, { armee: false }))}<span class="defi-txt"><b>${nom}</b><span>${texte}</span><span class="puces">${infos}</span></span><span class="defi-go">${ic(fait ? 'coche' : 'suivant')}</span></button>`;
}
export default {
  nav: 'defis', haut: true, racine: true,
  rendre(ui) {
    const s = ui.save, jour = dateLocale(), id = 'defi-' + jour, d = s.s.daily, auj = d.date === jour, lv = ui.app.getLevel(id) || {}, inf = s.s.endless;
    const liste = s.achState().sort((a, b) => b.claimable - a.claimable || a.done - b.done || b.v / b.target - a.v / a.target);
    const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    return html`<div class="page defile" data-scroll="defis">
      ${titre('Défi du jour', html`<small>${date}</small>`)}
      ${carteDefi(ui, { id, art: lv.world || 1, nom: lv.nom || 'Défi du jour', fait: auj && d.won, texte: MODES[lv.mode]?.nom || 'Une bataille unique, la même pour tous.',
      infos: html`${(lv.mutators || []).filter((m) => MUTATORS[m]).slice(0, 2).map((m) => html`<span class="puce">${ic('mut:' + m)}${MUTATORS[m].nom}</span>`)}<span class="puce forte">${ic('gemme')}${auj && d.won ? 'Gagné' : '25'}</span>` })}
      ${auj && d.best ? html`<p class="note">Meilleur score du jour : <b>${nb(d.best)}</b></p>` : ''}
      ${titre('Mode Infini')}
      ${carteDefi(ui, { id: 'infini', art: 10, nom: 'Sans fin', texte: 'Les armées grossissent à chaque étape. Allez le plus loin possible.',
      infos: inf.best ? html`<span class="puce">${ic('vague')}${pl(inf.wave, 'étape')}</span><span class="puce">${ic('defis')}${nb(inf.best)}</span>` : html`<span class="puce forte">${ic('gemme')}2 toutes les 3 étapes</span>` })}
      ${inf.ancien ? html`<p class="note">Votre record avant la version 2 : <b>vague ${nb(inf.ancien)}</b></p>` : ''}
      ${titre('Succès', html`<small>${pl(liste.reduce((a, x) => a + x.got, 0), 'palier')}</small>`)}
      <div class="liste">${liste.map((a) => html`<div class="succes ${a.claimable ? 'pret' : ''} ${a.done ? 'fini' : ''}"><span class="vig">${ic(SUCCES_IC[a.id] || 'defis')}</span><div><b>${a.nom}</b><small>${(a.target === 1 && UN[a.id]) || a.desc.replace('{v}', nb(a.target))}</small>
        ${a.done ? '' : html`<span class="tech-niv">${jauge(a.v / a.target * 100, 'fine')}<small>${nb(Math.min(a.v, a.target))}/${nb(a.target)}</small></span>`}</div>
        ${a.done ? html`<span class="succes-fin">${ic('coche')}</span>` : a.claimable ? html`<button class="btn or achat" data-a="reclamer" data-id="${a.id}" data-s="">${prix(a.reward, 'gemme')}</button>` : html`<span class="succes-prix">${prix(a.reward, 'gemme')}</span>`}</div>`)}</div>
      ${titre('Savoir')}
      <button class="ligne" data-a="aller" data-vers="bestiaire"><span class="vig">${ic('bestiaire')}</span><span class="ligne-txt"><b>Bestiaire</b><span class="effet">Ennemis, boss et leurs points faibles.</span></span>${ic('avant', { cls: 'fl' })}</button></div>`;
  },
  actions: { reclamer(d, b, ui) { const n = ui.save.claimAch(d.id); if (n) { ui.son('achat'); ui.toast(`${n} gemmes gagnées.`, 'gemme'); ui.refresh(); ui.bondir('.la-haut .mon:nth-child(2)'); } } },
};
