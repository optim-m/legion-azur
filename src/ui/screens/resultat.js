// Résultat : étoiles qui claquent une à une, compteur d'or, déblocages, coffre ; ou défaite avec un conseil utile.
import { html, ic, nb, duree } from '../util.js';
import { ouvrirCoffre, rayons } from './reliques.js';
import { TEINTES } from '../scenes.js';

const special = (id) => id === 'infini' || String(id).startsWith('defi-');
const DEBLOQUE = { arme: 'Nouvelle arme', hero: 'Nouveau héros', pouvoir: 'Nouveau pouvoir', monde: 'Nouveau monde' };
function deblocage(ui, u) {
  const img = u.t === 'arme' ? ui.vig('arme', u.id) : u.t === 'hero' ? ui.vig('heros', u.id) : html`<span class="vig">${ic(u.t === 'pouvoir' ? 'pouvoir:' + u.id : 'carte')}</span>`;
  return html`<div class="debloque" style="--h:${u.t === 'monde' ? TEINTES[u.id]?.sol || '#1f6bff' : '#1f6bff'}">${img}<span><small>${DEBLOQUE[u.t] || 'Débloqué'}</small><b>${u.nom}</b></span></div>`;
}
const chiffres = (r) => html`<div class="chiffres">${[['crane', nb(r.kills), 'Éliminés'], ['combo', nb(r.bestCombo), 'Meilleure série'], ['soldat', nb(r.maxCount), 'Armée max'], ['chrono', duree(r.time), 'Durée']].map(([i, v, n]) => html`<div>${ic(i)}<b>${v}</b><small>${n}</small></div>`)}</div>`;

export default {
  voile: true, racine: true,
  rendre(ui, { level = {}, result: r = {}, reward: w = {} }) {
    const inf = level.id === 'infini', spe = special(level.id), et = r.stars || [], gagne = r.win || inf;
    const suivant = !spe && r.win && level.world ? ui.save.nextLevel(level.world, level.index) : null, moral = ui.save.morale(level.id);
    const gains = html`<div class="gains"><span class="gain">${ic('or')}<b data-compte="${Math.round(w.gold ?? r.gold ?? 0)}">0</b></span>${w.gems ? html`<span class="gain">${ic('gemme')}<b data-compte="${w.gems}">0</b></span>` : ''}</div>`;
    const plus = html`${w.chest ? html`<button class="butin" data-a="coffre" data-s="ok">${ic('coffre')}<span><small>${level.index === 12 ? 'Butin du boss' : 'Butin du niveau'}</small><b>Ouvrir le coffre</b></span>${ic('avant')}</button>` : ''}${w.unlocks?.length ? html`<div class="debloques n${Math.min(2, w.unlocks.length)}">${w.unlocks.map((u) => deblocage(ui, u))}</div>` : ''}`;
    return html`<div class="res ${gagne ? 'gagne' : 'perdu'}"><div class="res-corps defile" data-scroll="res">
      <div class="res-ruban"><h1>${inf ? 'Fin du combat' : r.win ? 'Victoire' : 'Défaite'}</h1><p>${level.nom || ''}</p></div>
      ${gagne && !inf ? html`<div class="res-etoiles" role="img" aria-label="${et.filter(Boolean).length} étoiles sur 3">${rayons('res-rayons')}${[0, 1, 2].map((i) => html`<span class="res-et e${i}">${ic('etoilevide')}${et[i] ? html`<span class="res-pleine">${ic('etoile')}</span>` : ''}</span>`)}</div>
        <ul class="objectifs">${(level.objectives || []).map((o, i) => html`<li class="${et[i] ? 'fait' : ''}">${ic(et[i] ? 'coche' : 'moins')}<span>${o.txt}</span>${w.newStars?.[i] ? html`<em>${ic('gemme')}3</em>` : ''}</li>`)}</ul>` : ''}
      ${inf ? html`<div class="res-score"><small>Vague ${nb(r.wave)}</small><b data-compte="${r.score || 0}">0</b>${w.record ? html`<em>Nouveau record</em>` : ''}</div>` : ''}
      ${gagne ? '' : html`<div class="res-cause">${ic('pertes')}<p><b>${r.cause || 'L’escouade est tombée.'}</b></p></div>
        <div class="res-tip">${ic('conseil')}<p>${r.tip || 'Essayez une arme mieux adaptée aux ennemis de ce niveau.'}</p></div>${moral > 0 ? html`<div class="mut moral"><span>${ic('morale')}</span><p><b>Moral renforcé : +${nb(Math.round(moral * 100))} %</b> au prochain essai.</p></div>` : ''}`}
      ${gains}${plus}${chiffres(r)}</div>
      <div class="res-pied">${gagne && !inf ? html`${suivant ? html`<button class="btn or geant" data-a="suivant" data-s="ok"><span>Niveau suivant</span>${ic('suivant')}</button>` : html`<button class="btn or geant" data-a="carte" data-s="ok">${ic('carte')}<span>${spe ? 'Terminer' : 'Retour à la carte'}</span></button>`}
          <div class="duo"><button class="btn bleu" data-a="rejouer" data-s="">${ic('rejouer')}<span>Rejouer</span></button>${suivant ? html`<button class="btn bleu" data-a="carte">${ic('carte')}<span>Carte</span></button>` : html`<button class="btn bleu" data-a="equipement">${ic('arsenal')}<span>Équipement</span></button>`}</div>`
        : html`<button class="btn or geant" data-a="rejouer" data-s="">${ic('rejouer')}<span>${inf ? 'Rejouer' : 'Réessayer'}</span></button><div class="duo"><button class="btn bleu" data-a="equipement">${ic('arsenal')}<span>Équipement</span></button><button class="btn bleu" data-a="carte">${ic(spe ? 'defis' : 'carte')}<span>${spe ? 'Défis' : 'Carte'}</span></button></div>`}</div></div>`;
  },
  apres(ui, el, p, premier) {
    const comptes = [...el.querySelectorAll('[data-compte]')], poser = (n, k) => { n.textContent = nb(Math.round(+n.dataset.compte * k)); };
    const pleines = [...el.querySelectorAll('.res-pleine')];
    if (!premier || ui.reduit()) { comptes.forEach((n) => poser(n, 1)); return null; }
    const min = []; let raf = 0; const apresMs = (f, ms) => min.push(setTimeout(f, ms));
    // Étoiles : chacune tombe et claque, le panneau encaisse le choc.
    const base = 420, pas = 380; let ordre = 0;
    for (const n of pleines) {
      const d = base + pas * ordre++;
      n.animate([{ opacity: 0, transform: 'scale(3.4) rotate(-50deg)' }, { opacity: 1, offset: 0.4 }, { opacity: 1, transform: 'scale(.86) rotate(6deg)', offset: 0.72 }, { opacity: 1, transform: 'none' }], { duration: 340, delay: d, fill: 'backwards', easing: 'cubic-bezier(.5,0,.8,.6)' });
      apresMs(() => { ui.son('etoile'); el.querySelector('.res-ruban')?.animate([{ transform: 'none' }, { transform: 'translateY(5px)' }, { transform: 'none' }], { duration: 150 }); }, d + 240);
    }
    const t0 = base + pas * ordre + 60;
    apresMs(() => {
      const debut = performance.now(); let son = 0;
      const f = (t) => { const k = Math.max(0, Math.min(1, (t - debut) / 800)), q = 1 - Math.pow(1 - k, 3); comptes.forEach((n) => poser(n, q)); if (t - son > 90 && k < 1) { son = t; ui.son('compteur'); } if (k < 1) raf = requestAnimationFrame(f); };
      raf = requestAnimationFrame(f);
    }, t0);
    el.querySelectorAll('.butin,.debloque').forEach((n, i) => { n.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1.04)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 320, delay: t0 + 500 + i * 180, fill: 'backwards', easing: 'ease-out' }); if (n.classList.contains('debloque')) apresMs(() => ui.son('deverrouille'), t0 + 500 + i * 180); });
    return () => { min.forEach(clearTimeout); cancelAnimationFrame(raf); };
  },
  actions: {
    suivant(d, b, ui) { const j = ui.jeton; ui.app.next(); if (ui.jeton === j) ui.show(null); },
    rejouer(d, b, ui) { const j = ui.jeton; ui.app.retry(); if (ui.jeton === j) ui.show(null); },
    carte(d, b, ui) { const j = ui.jeton, l = ui.params.level; ui.app.quit(); if (ui.jeton === j) ui.show(special(l?.id) ? 'defis' : 'carte', { world: l?.world }); },
    equipement(d, b, ui) { const { id, world } = ui.params.level || {}, j = ui.jeton; ui.app.quit(); if (ui.jeton === j) ui.show('carte', { world }); ui.show('mission', { id }); },
    coffre(d, b, ui) { const g = ui.params.reward?.chest; if (!g) return; ui.params.reward = { ...ui.params.reward, chest: null }; ouvrirCoffre(ui, g, { suite: () => ui.refresh() }); },
  },
};
