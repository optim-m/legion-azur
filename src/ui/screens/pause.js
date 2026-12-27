// Pause : reprendre au centre, le reste en dessous.
import { html, ic, nb } from '../util.js';
import { titre, aBattre } from '../parts.js';
import { PERKS } from '../../data/perks.js';
import { VERSION } from '../../version.js';

export default {
  voile: true, racine: true,
  rendre(ui) {
    const sim = ui.sim(), lv = sim?.level, perks = sim?.perks || [], x = lv && aBattre(lv, ui.save);
    return html`<div class="panneau pause defile"><h1>Pause</h1>${lv ? html`<p class="pause-n">${lv.nom || ''}</p>` : ''}${x?.n ? html`<p class="pause-b">${x.nom} : ${nb(sim.finaleG?.n ?? sim.chaser?.n ?? sim.rival?.n ?? sim.boss?.n ?? (sim.mode === 'siege' && sim.entree ? sim.barricades.find((b) => b.final && !b.dead)?.n ?? 0 : sim.finale || x.n))} à battre</p>` : ''}
      ${lv?.objectives ? html`<ul class="objectifs">${lv.objectives.map((o) => html`<li>${ic('etoilevide')}<span>${o.txt}</span></li>`)}</ul>` : ''}
      ${perks.length ? html`${titre('Vos cartes')}<div class="perks">${perks.map((x) => { const k = PERKS.find((q) => q.id === x.id); return k ? html`<span class="perk rar-${k.r}">${ic(k.ic)}${x.n > 1 ? html`<i>${x.n}</i>` : ''}</span>` : ''; })}</div>` : ''}
      <button class="btn or geant" data-a="reprendre" data-s="ok">${ic('jouer')}<span>Reprendre</span></button>
      <div class="duo"><button class="btn bleu" data-a="recommencer">${ic('rejouer')}<span>Rejouer</span></button><button class="btn bleu" data-a="aller" data-vers="reglages">${ic('reglages')}<span>Réglages</span></button></div>
      <button class="btn rouge" data-a="abandonner">${ic('drapeau')}<span>Abandonner</span></button><p class="version">Version ${VERSION}</p></div>`;
  },
  actions: {
    reprendre(d, b, ui) { const j = ui.jeton; ui.app.resume(); if (ui.jeton === j) ui.show(null); },
    recommencer(d, b, ui) { ui.confirmer({ titre: 'Recommencer ?', texte: 'La bataille reprendra depuis le début.', oui: 'Recommencer', suite: () => { const j = ui.jeton; ui.app.retry(); if (ui.jeton === j) ui.show(null); } }); },
    abandonner(d, b, ui) { ui.confirmer({ titre: 'Abandonner ?', texte: 'Vous quitterez la bataille en cours.', oui: 'Abandonner', danger: true, suite: () => { const j = ui.jeton; ui.app.quit(); if (ui.jeton === j) ui.show('carte'); } }); },
  },
};
