// Résultat. Victoire : les soldats ramenés se comptent un à un et les étoiles claquent au passage de leur palier. Défaite : ce qu'il manquait, le choix qui a coûté le plus cher, et le bouton pour y retourner tout de suite.
import { html, ic, nb, duree, pl } from '../util.js';
import { pointsChoix, jauge } from '../parts.js';
import { ouvrirCoffre, rayons } from './reliques.js';
import { TEINTES } from '../scenes.js';

const special = (id) => id === 'infini' || String(id).startsWith('defi-');
const DEBLOQUE = { arme: 'Nouvelle arme', hero: 'Nouveau commandant', pouvoir: 'Nouveau pouvoir', monde: 'Nouveau monde' };
function deblocage(ui, u) {
  const img = u.t === 'arme' ? ui.vig('arme', u.id) : u.t === 'hero' ? ui.vig('heros', u.id) : html`<span class="vig">${ic(u.t === 'pouvoir' ? 'pouvoir:' + u.id : 'carte')}</span>`;
  return html`<div class="debloque" style="--h:${u.t === 'monde' ? TEINTES[u.id]?.sol || '#1f6bff' : '#1f6bff'}">${img}<span><small>${DEBLOQUE[u.t] || 'Débloqué'}</small><b>${u.nom}</b></span></div>`;
}
const chiffres = (r) => html`<div class="chiffres">${[['crane', nb(r.kills), 'Éliminés'], ['combo', nb(r.bestCombo), 'Meilleure série'], ['soldat', nb(r.maxCount), 'Armée max'], ['chrono', duree(r.time), 'Durée']].map(([i, v, n]) => html`<div>${ic(i)}<b>${v}</b><small>${n}</small></div>`)}</div>`;

// « Bons choix 5 sur 6 », un point par embranchement franchi.
const choix = (r) => (r.choix ? html`<div class="res-choix"><b>Bons choix : ${r.bons} sur ${r.choix}</b>${r.forks.length <= 12 ? pointsChoix(r.forks) : ''}</div>` : '');
const RANG = (i) => (i ? `${i + 1}e` : '1er');
function pireChoix(r) { // l'embranchement où l'autre voie menait le plus loin devant
  let pire = null, q = 1.12; r.forks.forEach((f, i) => { if (!f.pris || f.bon || !f.est) return; const a = f.est[f.pris], b = f.est[f.pris === 'G' ? 'D' : 'G'], k = b / Math.max(1, a); if (k > q) { q = k; pire = { i, a, b, cote: f.pris === 'G' ? 'droite' : 'gauche' }; } });
  return pire && html`<div class="res-pire">${ic('conseil')}<p>Au ${RANG(pire.i)} embranchement, la voie de ${pire.cote} menait à <b>${pl(pire.b, 'soldat')}</b>. La vôtre : ${nb(pire.a)}.</p></div>`;
}
function defi(r) { // l'armée que donne le meilleur chemin, calculée d'avance (sans les cartes des autels : on peut donc la dépasser), dévoilée après la victoire
  if (!(r.best > 0)) return ''; const fait = r.maxCount >= r.best;
  return html`<div class="res-defi ${fait ? 'fait' : ''}"><div><span>${fait ? 'Vous dépassez l’armée prévue' : 'Le meilleur chemin mène à'}</span><b>${nb(r.best)}</b></div>${jauge(r.maxCount / r.best * 100, 'eto')}<small>Votre plus grande armée : ${pl(r.maxCount, 'soldat')}</small></div>`;
}

export default {
  voile: true, racine: true,
  rendre(ui, { level = {}, result: r = {}, reward: w = {} }) {
    const manque = r.reste || 0, serre = ui.params.serre ??= innerHeight <= 860 || (innerHeight <= 960 && !!(w.chest || w.unlocks?.length)) || (innerHeight <= 1000 && !!w.chest && !!w.unlocks?.length); // décidé une fois : rien ne saute quand le coffre est ouvert
    const inf = level.id === 'infini', spe = special(level.id), et = r.stars || [], suivant = !spe && r.win && level.world ? ui.save.nextLevel(level.world, level.index) : null, moral = spe ? 0 : ui.save.morale(level.id);
    const compte = (n, avant, apres) => html`<div class="res-compte">${avant ? html`<span>${avant}</span>` : ''}<b data-compte="${n}">0</b>${apres ? html`<span>${apres}</span>` : ''}</div>`, s = (n, mot) => (n > 1 ? mot + 's' : mot);
    const tete = r.win ? html`${compte(r.survivors, '', `${s(r.survivors, 'soldat')} ${s(r.survivors, 'ramené')}`)}
        <div class="res-etoiles" role="img" aria-label="${et.filter(Boolean).length} étoiles sur 3">${rayons('res-rayons')}${[0, 1, 2].map((i) => { const o = level.objectives?.[i] || {}; return html`<span class="res-et e${i}" data-palier="${o.v || 0}"><span class="res-et-ic">${ic('etoilevide')}${et[i] ? html`<span class="res-pleine">${ic('etoile')}</span>` : ''}</span><small>${o.v ? html`${ic('soldat')}${nb(o.v)}` : 'Victoire'}${w.newStars?.[i] ? html`<em>+3${ic('gemme')}</em>` : ''}</small></span>`; })}</div>`
      : inf ? html`${compte(r.wave, '', `${s(r.wave, 'étape')} ${s(r.wave, 'franchie')}`)}<p class="res-score">Score <b>${nb(r.score)}</b>${w.record ? html`<em>Nouveau record</em>` : ''}</p>`
        : manque ? compte(manque, 'Il manquait', s(manque, 'soldat')) : html`<div class="res-cause">${ic('pertes')}<p><b>${r.cause || 'Votre armée est tombée.'}</b></p></div>`;
    const pire = !r.win && pireChoix(r);
    return html`<div class="res ${r.win || inf ? 'gagne' : 'perdu'} ${serre ? 'serre' : ''}"><div class="res-corps defile" data-scroll="res">
      <div class="res-ruban"><h1>${inf ? 'Fin du combat' : r.win ? 'Victoire' : 'Défaite'}</h1><p>${level.nom || ''}</p></div>
      ${tete}${choix(r)}${r.win && !(innerHeight <= 700 && w.chest && w.unlocks?.length) ? defi(r) : ''}${pire || ''}
      ${r.win || inf ? '' : html`<div class="res-tip">${pire ? '' : ic('conseil')}<p>${r.tip || 'Essayez une arme mieux adaptée aux ennemis de ce niveau.'}</p></div>`}
      ${!r.win && moral > 0 ? html`<div class="mut moral"><span>${ic('morale')}</span><p><b>Moral renforcé : +${nb(Math.round(moral * 100))} %</b> de soldats et de dégâts au prochain essai.</p></div>` : ''}
      <div class="gains"><span class="gain">${ic('or')}<b data-compte="${Math.round(w.gold ?? r.gold ?? 0)}">0</b></span>${w.gems ? html`<span class="gain">${ic('gemme')}<b data-compte="${w.gems}">0</b></span>` : ''}</div>
      ${w.chest ? html`<button class="butin" data-a="coffre" data-s="ok">${ic('coffre')}<span><small>${level.index === 12 ? 'Butin du boss' : 'Butin du niveau'}</small><b>Ouvrir le coffre</b></span>${ic('avant')}</button>` : ''}${w.unlocks?.length ? html`<div class="debloques n${Math.min(2, w.unlocks.length)}">${w.unlocks.map((u) => deblocage(ui, u))}</div>` : ''}
      ${chiffres(r)}</div>
      <div class="res-pied">${r.win ? html`${suivant ? html`<button class="btn or geant" data-a="suivant" data-s="ok"><span>Niveau suivant</span>${ic('suivant')}</button>` : html`<button class="btn or geant" data-a="carte" data-s="ok">${ic('carte')}<span>${spe ? 'Terminer' : 'Retour à la carte'}</span></button>`}
          <div class="duo"><button class="btn bleu" data-a="rejouer" data-s="">${ic('rejouer')}<span>${et.every(Boolean) ? 'Rejouer' : 'Faire mieux'}</span></button>${suivant ? html`<button class="btn bleu" data-a="carte">${ic('carte')}<span>Carte</span></button>` : html`<button class="btn bleu" data-a="equipement">${ic('arsenal')}<span>Équipement</span></button>`}</div>`
        : html`<button class="btn or geant relance" data-a="rejouer" data-s="">${ic('rejouer')}<span>${inf ? 'Rejouer' : 'Réessayer'}</span></button><div class="duo"><button class="btn bleu" data-a="equipement">${ic('arsenal')}<span>Équipement</span></button><button class="btn bleu" data-a="carte">${ic(spe ? 'defis' : 'carte')}<span>${spe ? 'Défis' : 'Carte'}</span></button></div>`}</div></div>`;
  },
  apres(ui, el, p, premier) {
    const comptes = [...el.querySelectorAll('[data-compte]')], poser = (n, k) => { n.textContent = nb(Math.round(+n.dataset.compte * k)); };
    if (!premier || ui.reduit()) { comptes.forEach((n) => poser(n, 1)); return null; }
    const min = []; let raf = 0, son = 0; const apresMs = (f, ms) => min.push(setTimeout(f, ms));
    // Le grand compteur monte ; chaque étoile gagnée tombe et claque quand il passe son palier.
    const grand = el.querySelector('.res-compte b'), total = grand ? +grand.dataset.compte : 0, DUREE = 500 + Math.min(1300, total * 6), courbe = (k) => 1 - Math.pow(1 - k, 2.2);
    const compter = (L, ms, q, t0) => { const f = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / ms)); L.forEach((n) => poser(n, q(k))); if (t - son > 90 && k < 1) { son = t; ui.son('compteur'); } if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
    if (grand) apresMs(() => compter([grand], DUREE, courbe, performance.now()), 260);
    let fin = 260 + (grand ? DUREE : 0), dernier = 0;
    for (const n of el.querySelectorAll('.res-pleine')) {
      const v = +n.closest('[data-palier]').dataset.palier, k = total ? 1 - Math.pow(1 - Math.min(1, v / total), 1 / 2.2) : 0, d = Math.max(dernier + 300, 260 + DUREE * k); dernier = d; fin = Math.max(fin, d + 340);
      n.animate([{ opacity: 0, transform: 'scale(3.4) rotate(-50deg)' }, { opacity: 1, offset: 0.4 }, { opacity: 1, transform: 'scale(.86) rotate(6deg)', offset: 0.72 }, { opacity: 1, transform: 'none' }], { duration: 340, delay: d, fill: 'backwards', easing: 'cubic-bezier(.5,0,.8,.6)' });
      apresMs(() => { ui.son('etoile'); el.querySelector('.res-ruban')?.animate([{ transform: 'none' }, { transform: 'translateY(5px)' }, { transform: 'none' }], { duration: 150 }); }, d + 240);
    }
    if (grand) apresMs(() => grand.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }), 260 + DUREE);
    apresMs(() => compter(comptes.filter((n) => n !== grand), 700, courbe, performance.now()), fin + 60);
    el.querySelectorAll('.res-choix i').forEach((n, i) => n.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.3)', offset: 0.6 }, { opacity: 1, transform: 'none' }], { duration: 240, delay: 320 + i * 70, fill: 'backwards', easing: 'ease-out' }));
    el.querySelectorAll('.butin,.debloque').forEach((n, i) => { n.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1.04)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 320, delay: fin + 200 + i * 180, fill: 'backwards', easing: 'ease-out' }); if (n.classList.contains('debloque')) apresMs(() => ui.son('deverrouille'), fin + 200 + i * 180); });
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
