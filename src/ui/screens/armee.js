// Armée : améliorations permanentes, choix du commandant et du pouvoir tactique.
import { html, ic, nb } from '../util.js';
import { listeCommandants, listePouvoirs, boutonAchat, portrait } from '../parts.js';
import { acheter, essaiCommandant, essaiPouvoir } from './mission.js';
import { TECH } from '../../data/tech.js';
import { HEROES, POWERS } from '../../data/heroes.js';

// Effet cumulé lisible : « +2 % de soldats au départ » au niveau 3 donne « +6 % de soldats au départ ».
const cumul = (t, l) => t.desc.replace(/([+−]?)(\d+(?:,\d+)?)/, (_, s, v) => s + nb(Math.round(parseFloat(v.replace(',', '.')) * l * 10) / 10));

function ligneTech(ui, t) {
  const l = ui.save.s.tech[t.id] || 0, c = ui.save.techUpCost(t.id), or = ui.save.s.or;
  return html`<div class="tech ${c === null ? 'pleine' : ''}"><span class="vig">${ic(t.ic)}</span><div class="tech-txt"><b>${t.nom}</b><span class="effet">${l ? cumul(t, l) : t.desc}${l && c !== null ? html`<i>${ic('avant')}${cumul(t, l + 1).match(/[+−]?[\d,]+/)?.[0]}</i>` : ''}</span>
    <span class="tech-niv"><span class="jauge fine"><i style="transform:scaleX(${(l / t.max).toFixed(3)})"></i></span><small>${l}/${t.max}</small></span></div>${boutonAchat(c, or, 'tech', t.id, '')}</div>`;
}

const VUES = [['tech', 'Améliorations'], ['commandants', 'Commandants'], ['pouvoir', 'Pouvoirs']];
export default {
  nav: 'armee', haut: true, racine: true,
  rendre(ui, p) {
    const v = p.vue || 'tech', e = ui.save.s.equip, h = HEROES[e.hero], S = ui.save.stats();
    return html`<button class="armee-haut" data-a="vue" data-v="commandants" aria-label="Changer de commandant">${portrait(ui, e.hero, 'grand')}<span class="armee-t"><small>Votre commandant</small><b>${h.nom}</b><span class="effet">${h.passif}</span>
        <span class="armee-stats"><span>${ic('soldat')}<b>+${nb(S.start)} %</b>au départ</span><span>${ic('pouvoir:' + e.power)}<b>${POWERS[e.power].nom}</b></span></span></span></button>
      <div class="segment vues trois" role="tablist">${VUES.map(([k, n]) => html`<button role="tab" aria-selected="${v === k ? 'true' : 'false'}" class="${v === k ? 'actif' : ''}" data-a="vue" data-v="${k}">${n}</button>`)}</div>
      <div class="page defile" data-scroll="armee-${v}">${v === 'tech' ? html`<div class="liste">${TECH.map((t) => ligneTech(ui, t))}</div>` : v === 'commandants' ? listeCommandants(ui) : listePouvoirs(ui)}</div>`;
  },
  actions: {
    vue(d, b, ui) { ui.params.vue = d.v; ui.refresh(); },
    tech(d, b, ui) { acheter(ui, b, () => ui.save.upgradeTech(d.id), ui.save.techUpCost(d.id)); const n = ui.root.querySelector(`.tech [data-id="${d.id}"]`)?.closest('.tech'); if (n) ui.bondir('.vig, .tech-niv small', n); },
    choisirCommandant(d, b, ui) { essaiCommandant(ui, d.id, b, () => { ui.refresh(); ui.sceneEquipe(); ui.bondir('.armee-haut .portrait'); }); },
    choisirPouvoir(d, b, ui) { essaiPouvoir(ui, d.id, b, () => ui.refresh()); },
  },
};
