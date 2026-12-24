// Autel : 3 ou 4 grandes cartes, lisibles en deux secondes, choisies d'un seul appui.
import { html, ic, RUBAN } from '../util.js';
import { pepites } from '../parts.js';
import { PERKS } from '../../data/perks.js';

const offreDe = (ui, p) => ui.sim()?.offer || p.offer || { cards: [], rerolls: 0 };
const cumulDe = (ui, id) => ui.sim()?.perks?.find((x) => x.id === id)?.n || 0;
let pris = false;
export default {
  voile: true, racine: true,
  rendre(ui, p) {
    const o = offreDe(ui, p); pris = false;
    return html`<div class="autel-t">${ic('autel')}<h1>Choisissez une carte</h1></div>
      <div class="cartes n${o.cards.length}">${o.cards.map((c, i) => { const k = { ...PERKS.find((x) => x.id === c.id), ...c }, n = cumulDe(ui, c.id); return html`<button class="carte rar-${k.r}" style="--i:${i}" data-a="prendre" data-i="${i}" data-s=""><span class="carte-ic">${ic(k.ic || 'plus')}</span>
        <span class="carte-t"><span class="carte-n"><b>${k.nom}</b><em>${RUBAN[k.r] || ''}</em></span><span class="carte-d">${k.desc}</span>${k.max > 1 && k.max <= 5 ? html`<span class="carte-c">${pepites(n, k.max)}${n ? `Déjà ${n} sur ${k.max}` : 'Cumulable'}</span>` : n ? html`<span class="carte-c">Déjà prise ${n} fois</span>` : ''}</span></button>`; })}</div>
      <div class="autel-pied">${o.rerolls > 0 ? html`<button class="btn bleu" data-a="relancer" data-s="carte">${ic('relance')}<span>Relancer (${o.rerolls})</span></button>` : ''}</div>`;
  },
  apres(ui, el, p, premier) { if (premier) ui.son('carte'); },
  actions: {
    prendre(d, b, ui) {
      if (pris || ui.age() < 260) return; pris = true; ui.son('tap'); // courte garde contre un appui involontaire en pleine course
      const jeton = ui.jeton, suite = () => { ui.app.cmd.pick(+d.i); if (ui.jeton === jeton) ui.show(null); };
      if (ui.reduit()) return suite();
      for (const c of b.parentNode.children) c.animate(c === b ? [{ transform: 'none' }, { transform: 'scale(1.06)' }, { transform: 'scale(1.02)' }] : [{ opacity: 1 }, { opacity: 0, transform: 'scale(.94)' }], { duration: 190, fill: 'forwards', easing: 'ease-out' });
      setTimeout(suite, 200);
    },
    relancer(d, b, ui) { if (pris) return; ui.app.cmd.reroll(); const o = ui.sim()?.offer; if (o) ui.params.offer = o; ui.refresh(); ui.root.querySelector('.la-corps').classList.add('entre'); },
  },
};
