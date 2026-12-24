// Arsenal : les 16 armes, leur fiche détaillée, améliorations et évolutions.
import { html, ic, nb, mul, KIND_TXT } from '../util.js';
import { puceEl, niveau, titre, jauge, boutonAchat, prix, victoires } from '../parts.js';
import { acheter } from './mission.js';
import { WEAPONS, WEAPON_IDS, WEAPON_MAX, weaponPower } from '../../data/weapons.js';
import { FAMILLES, mult } from '../../data/elements.js';
import { EVO_LEVEL, RESPEC_COST } from '../../meta/save.js';

const force = (w, lvl) => Math.round(w.dps * weaponPower(lvl) * 100);
const MAXI = { dps: Math.max(...WEAPON_IDS.map((i) => WEAPONS[i].dps)), range: 40, rof: 12 };

function tuile(ui, id) {
  const w = WEAPONS[id], s = ui.save, a = s.s.weapons[id], eq = s.s.equip.weapons.indexOf(id);
  if (!a) return html`<button class="tuile ferme" data-a="fiche" data-id="${id}" aria-label="${w.nom}, verrouillée">${ui.vig('arme', id)}<b>${w.nom}</b><span class="cond">${ic('cadenas')}${w.unlock} victoires</span></button>`;
  const c = s.weaponUpCost(id), neuf = w.unlock > 0 && !s.s.seen['arme:' + id], evo = s.canEvolve(id) && !a.evo;
  return html`<button class="tuile el-b-${w.el} ${eq >= 0 ? 'equipee' : ''}" data-a="fiche" data-id="${id}">${eq >= 0 ? html`<span class="tag eq">${eq ? 'Réserve' : 'Principale'}</span>` : neuf ? html`<span class="tag neuf">Nouveau</span>` : ''}${ui.vig('arme', id)}<b>${w.nom}</b>
    <span class="tuile-pied">${ic('el:' + w.el)}${niveau(a.lvl)}${evo ? html`<span class="tuile-evo">Évoluer</span>` : c !== null && s.s.or >= c ? ic('monter') : ''}</span></button>`;
}

export function ficheArme(ui, id) {
  const w = WEAPONS[id]; if (!w) return;
  if (ui.save.weaponOpen(id) && !ui.save.s.seen['arme:' + id]) { ui.save.s.seen['arme:' + id] = 1; ui.save.commit(); }
  ui.feuille({
    titre: w.nom, cls: 'fiche',
    rendre() {
      const s = ui.save, a = s.s.weapons[id], l = a?.lvl || 1, c = s.weaponUpCost(id), max = l >= WEAPON_MAX, eq = s.s.equip.weapons;
      return html`<div class="fiche-t el-b-${w.el}">${ui.vig('arme', id)}<div><div class="puces">${puceEl(w.el)}<span class="puce">${KIND_TXT[w.kind]}</span></div><p>${w.desc}</p></div></div>
        <div class="stats3">${[['Dégâts', force(w, l), w.dps / MAXI.dps, !max && a ? force(w, l + 1) : null], ['Cadence', nb(w.rof), Math.sqrt(w.rof / MAXI.rof), null], ['Portée', nb(w.range), w.range / MAXI.range, null]].map(([n, v, p, apres]) => html`<div><small>${n}</small><b>${v}${apres ? html`<i>${ic('avant')}${apres}</i>` : ''}</b>${jauge(p * 100)}</div>`)}</div>
        ${titre('Dégâts selon la famille')}
        <div class="contre">${Object.keys(FAMILLES).map((f) => { const m = mult(w.el, f), cl = m >= 1.15 ? 'bon' : m > 0.85 ? 'moyen' : 'faible'; return html`<div class="${cl}">${ic('fam:' + f)}<span>${FAMILLES[f].nom}</span><b>${mul(m)}</b></div>`; })}</div>
        ${titre('Évolution', html`<small>${a?.evo ? `Changer coûte ${nb(RESPEC_COST)} or` : `Au niveau ${EVO_LEVEL}`}</small>`)}
        <div class="evos">${['A', 'B'].map((k) => { const v = w.evo[k], pris = a?.evo === k, possible = s.canEvolve(id); return html`<button class="evo ${pris ? 'prise' : ''} ${possible ? '' : 'ferme'}" data-a="evoluer" data-k="${k}" data-s="">${pris ? ic('coche') : possible ? ic('niveau') : ic('cadenas')}<b>${v.nom}</b><span>${v.desc}</span>${possible && a?.evo && !pris ? prix(RESPEC_COST) : possible && !pris ? html`<em>Choisir</em>` : pris ? html`<em>Active</em>` : ''}</button>`; })}</div>
        ${a ? html`${titre('Équiper')}<div class="duo">${[0, 1].map((i) => html`<button class="btn ${eq[i] === id ? 'vert' : 'bleu'}" data-a="equiper" data-slot="${i}" data-s="ok">${eq[i] === id ? ic('coche') : ''}<span>${i ? 'Réserve' : 'Principale'}</span></button>`)}</div>` : ''}`;
    },
    pied() {
      const s = ui.save, a = s.s.weapons[id];
      if (!a) return html`<span class="cond large">${ic('cadenas')}${victoires(w.unlock - s.wins())}</span>`;
      return html`<span class="pied-niv"><small>Niveau</small><b>${a.lvl}<i>/${WEAPON_MAX}</i></b></span>${boutonAchat(s.weaponUpCost(id), s.s.or, 'ameliorer', id)}`;
    },
    actions: {
      ameliorer(d, b) { acheter(ui, b, () => ui.save.upgradeWeapon(id), ui.save.weaponUpCost(id), '.pied-niv b, .stats3 div:first-child b'); },
      evoluer(d, b) {
        const a = ui.save.s.weapons[id];
        if (!ui.save.canEvolve(id)) { ui.son('erreur'); ui.secouer(b); ui.toast(a ? `Amenez l’arme au niveau ${EVO_LEVEL} pour choisir.` : 'Débloquez d’abord cette arme.', 'info'); return; }
        if (a.evo === d.k) return;
        if (ui.save.evolve(id, d.k)) { ui.son('deverrouille'); ui.refresh(); ui.bondir('.evo.prise'); ui.toast(`${w.evo[d.k].nom} activé.`, 'ok'); } else { ui.son('erreur'); ui.secouer(b); ui.toast(`Il manque ${nb(RESPEC_COST - ui.save.s.or)} or.`, 'or'); }
      },
      equiper(d) { ui.save.equipWeapon(+d.slot, id); ui.refresh(); ui.sceneEquipe(); },
    },
    ferme() { if (ui.root.dataset.ecran === 'arsenal') ui.refresh(); },
  });
}

export default {
  nav: 'arsenal', haut: true, racine: true,
  rendre(ui) {
    const n = WEAPON_IDS.filter((i) => ui.save.weaponOpen(i)).length;
    return html`<div class="page defile" data-scroll="arsenal">${titre('Arsenal', html`<small>${n} armes sur ${WEAPON_IDS.length}</small>`)}<div class="grille3">${WEAPON_IDS.map((id) => tuile(ui, id))}</div></div>`;
  },
  apres(ui, el, p, premier) { if (premier && p.weapon) ficheArme(ui, p.weapon); },
  actions: { fiche(d, b, ui) { ficheArme(ui, d.id); } },
};
