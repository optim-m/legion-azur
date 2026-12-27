// Bestiaire : ennemis et boss, familles, points faibles et résistances.
import { html, ic, nb, pl, mul, ennemi, estBoss, faibleContre, resisteA } from '../util.js';
import { enTete, puceEl, titre } from '../parts.js';
import { ENEMIES, BOSSES } from '../../data/enemies.js';
import { FAMILLES } from '../../data/elements.js';
import { WORLDS } from '../../data/worlds.js';

const ATTAQUES = { onde: 'Onde de choc', couloirs: 'Bandes de feu', pluie: 'Pluie de projectiles', charge: 'Charge', eventail: 'Tir en éventail', invoque: 'Appelle des renforts', balayage: 'Balayage', bouclier: 'Bouclier', aspire: 'Aspiration', gel: 'Zone de gel', mur: 'Murs', plonge: 'Plongée' };
export function ficheEnnemi(ui, id) {
  const e = ennemi(id); if (!e) return; const boss = estBoss(id), f = faibleContre(e.fam, 4), r = resisteA(e.fam, 4);
  const mondes = boss ? WORLDS.filter((w) => w.boss === id) : WORLDS.filter((w) => w.pool.some((p) => p[0] === id));
  ui.feuille({
    titre: e.nom, cls: 'fiche',
    rendre: () => html`<div class="fiche-t rouge">${ui.vig('ennemi', id)}<div><div class="puces"><span class="puce">${ic('fam:' + e.fam)}${FAMILLES[e.fam].nom}</span>${e.elite ? html`<span class="puce">${ic('elite')}Élite</span>` : ''}</div><p>${boss ? e.tip : e.desc}</p></div></div>
      ${boss ? html`<p class="note">Il porte un nombre, comme une armée. À chaque manche, il échange un soldat contre un, jusqu’à 40 % de votre armée, puis recule.</p>` : html`<div class="stats3"><div><small>Vous coûte</small><b>${pl(e.force, 'soldat')}</b></div><div><small>Résistance</small><b>${mul(e.hp)}</b></div><div><small>Vitesse</small><b>${e.spd ? nb(e.spd) : 'Fixe'}</b></div></div>`}
      ${titre('Points faibles')}<div class="puces">${f.length ? f.map((x) => puceEl(x, 'forte')) : html`<span class="note">Aucun élément n’est vraiment meilleur.</span>`}</div>
      ${r.length ? html`${titre('Résiste à')}<div class="puces">${r.map((x) => puceEl(x, 'faible'))}</div>` : ''}
      ${boss ? html`${titre('Attaques')}<div class="puces">${e.attacks.map((a) => html`<span class="puce">${ATTAQUES[a] || a}</span>`)}</div>` : ''}
      <p class="note">${FAMILLES[e.fam].desc} ${mondes.length ? `Présent : ${mondes.slice(0, 4).map((w) => w.nom).join(', ')}${mondes.length > 4 ? '…' : '.'}` : ''}</p>`,
  });
}
const tuile = (ui, id) => { const e = ennemi(id); return html`<button class="bete ${estBoss(id) ? 'boss' : ''}" data-a="bete" data-id="${id}">${ui.vig('ennemi', id)}<b>${e.nom}</b><span class="bete-f">${ic('fam:' + e.fam)}${faibleContre(e.fam, 3).map((x) => ic('el:' + x))}</span></button>`; };
export default {
  rendre(ui, p) {
    const v = p.vue || 'ennemis';
    return html`${enTete('Bestiaire', 'Famille, puis éléments efficaces')}<div class="segment vues">${[['ennemis', 'Ennemis'], ['boss', 'Boss']].map(([k, n]) => html`<button class="${v === k ? 'actif' : ''}" data-a="vue" data-v="${k}">${n}</button>`)}</div>
      <div class="page defile" data-scroll="bestiaire-${v}"><div class="grille3">${Object.keys(v === 'boss' ? BOSSES : ENEMIES).map((id) => tuile(ui, id))}</div></div>`;
  },
  actions: { vue(d, b, ui) { ui.params.vue = d.v; ui.refresh(); }, bete(d, b, ui) { ficheEnnemi(ui, d.id); } },
};
