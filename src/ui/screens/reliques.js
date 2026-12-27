// Reliques : 3 emplacements, coffres (gemmes et étoiles) avec ouverture animée, collection complète.
import { html, brut, ic, nb, pl, relicDesc, RUBAN } from '../util.js';
import { titre, pepites, jauge, prix } from '../parts.js';
import { choixRelique } from './mission.js';
import { RELICS, RELIC_MAX } from '../../data/relics.js';
import { RARETES } from '../../data/perks.js';
import { CHEST_COST } from '../../meta/save.js';

const parId = (id) => RELICS.find((r) => r.id === id);

// Coffre en deux pièces pour l'animation : le couvercle pivote sur sa charnière.
const COFFRE = (a, b, f) => `<svg class="cof" viewBox="0 0 240 210" aria-hidden="true"><g stroke="#141a33" stroke-width="6" stroke-linejoin="round">
  <g class="cof-fond"><path d="M30 96H210V120H30Z" fill="#0a1030"/><path class="cof-lueur" d="M36 98H204L224 60H16Z" fill="#ffe08f" stroke="none"/></g>
  <g class="cof-couvercle"><path d="M22 98V74C22 40 44 22 72 22H168C196 22 218 40 218 74V98Z" fill="${a}"/><path d="M34 82V74C34 48 50 34 72 34H168C190 34 206 48 206 74V82Z" fill="${b}" stroke="none"/><path d="M50 25H76V98H50ZM164 25H190V98H164Z" fill="#f2b63c"/><path d="M56 30H64V95H56ZM170 30H178V95H170Z" fill="#ffe08f" stroke="none"/></g>
  <g class="cof-corps"><path d="M20 98H220V192H20Z" fill="${a}"/><path d="M23 170H217V189H23Z" fill="${f}" stroke="none"/><path d="M23 101H217V112H23Z" fill="${b}" stroke="none"/><path d="M50 98H76V192H50ZM164 98H190V192H164Z" fill="#f2b63c"/><path d="M56 101H64V189H56ZM170 101H178V189H170Z" fill="#ffe08f" stroke="none"/>
  <path d="M98 86H142V136C142 142 138 146 132 146H108C102 146 98 142 98 136Z" fill="#f2b63c"/><circle cx="120" cy="112" r="8" fill="#141a33" stroke="none"/><path d="M116 114H124V132H116Z" fill="#141a33" stroke="none"/></g></g></svg>`;
export const rayons = (cls) => brut(`<svg class="${cls}" viewBox="-200 -200 400 400" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<path d="M0 0L-17 -200H17Z" transform="rotate(${i * 360 / 14})"/>`).join('')}</svg>`);

// Révèle une relique déjà attribuée : g = { id, lvl, isNew } ou { id:null, or }.
export function ouvrirCoffre(ui, g, { etoile, suite } = {}) {
  if (!g) return;
  const r = g.id ? parId(g.id) : null, rar = r?.r || 'l', boite = ui.elCoffre, jeton = ui.jeton, red = ui.reduit();
  boite.style.setProperty('--rar', RARETES[rar].color); boite.hidden = false; boite.className = 'la-coffre rar-' + rar;
  boite.innerHTML = String(html`<div class="cof-scene">${rayons('cof-rayons')}<div class="cof-boite">${brut(etoile ? COFFRE('#0b3fbf', '#2f7bff', '#08297a') : COFFRE('#a8642f', '#d39752', '#73421c'))}</div>
    <div class="cof-eclats">${Array.from({ length: 14 }, (_, i) => html`<i style="--a:${i * 360 / 14 + (i % 3) * 9}deg;--d:${120 + (i * 37) % 90}px"></i>`)}</div>
    <div class="cof-carte" style="opacity:0"><span class="cof-rar">${r ? RUBAN[rar] : 'Trésor'}</span><span class="cof-ic">${ic(r ? 'relique:' + r.id : 'or')}</span><b>${r ? r.nom : `${nb(g.or || 0)} or`}</b>
      <p>${r ? relicDesc(r, g.lvl) : 'Toutes vos reliques sont au maximum.'}</p>${r ? html`<span class="cof-niv">${g.isNew ? 'Nouvelle relique' : `Niveau ${g.lvl}`}${pepites(g.lvl, RELIC_MAX)}</span>` : ''}</div></div>
    <button class="btn or geant cof-ok" style="visibility:hidden">Continuer</button>`);
  const $ = (s) => boite.querySelector(s), ok = $('.cof-ok'); let revele = 0; const minuteries = [];
  const fin = () => { minuteries.forEach(clearTimeout); boite.hidden = true; boite.replaceChildren(); boite.onclick = null; ui.garde(); suite?.(); };
  const reveler = (vite) => {
    if (revele || ui.jeton !== jeton) return; revele = performance.now(); minuteries.forEach(clearTimeout);
    ui.son('deverrouille'); boite.classList.add('ouvert'); $('.cof-carte').style.opacity = 1; ok.style.visibility = 'visible';
    if (red) { $('.cof-couvercle').style.transform = 'translateY(-46px) rotate(-13deg)'; return; } const d = vite ? 0.6 : 1;
    $('.cof-couvercle').animate([{ transform: 'none' }, { transform: 'translateY(-46px) rotate(-13deg)' }], { duration: 260 * d, easing: 'cubic-bezier(.2,.9,.3,1.3)', fill: 'forwards' });
    $('.cof-carte').animate([{ opacity: 0, transform: 'translateY(120px) scale(.2)' }, { opacity: 1, transform: 'translateY(-14px) scale(1.06)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 460 * d, easing: 'cubic-bezier(.2,.8,.3,1)' });
    ok.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: 620 * d });
    for (const e of boite.querySelectorAll('.cof-eclats i')) { const s = getComputedStyle(e), a = parseFloat(s.getPropertyValue('--a')) * Math.PI / 180, q = parseFloat(s.getPropertyValue('--d')); e.animate([{ opacity: 1, transform: 'translate(0,0) scale(1)' }, { opacity: 1, offset: 0.6 }, { opacity: 0, transform: `translate(${Math.cos(a) * q}px,${Math.sin(a) * q - 30}px) scale(.3)` }], { duration: 720, easing: 'cubic-bezier(.1,.7,.3,1)' }); }
  };
  if (red) reveler(); else {
    boite.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
    $('.cof-boite').animate([{ transform: 'translateY(-260px)' }, { transform: 'none', offset: 0.6, easing: 'ease-out' }, { transform: 'translateY(-18px)', offset: 0.8, easing: 'ease-in' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.5,0,.9,.6)' });
    minuteries.push(setTimeout(() => { ui.son('compteur'); $('.cof-boite')?.animate([0, -5, 5, -7, 7, -8, 8, 0].map((x) => ({ transform: `rotate(${x * 0.6}deg) scale(${1 + Math.abs(x) * 0.006})` })), { duration: 420 }); }, 520));
    minuteries.push(setTimeout(() => reveler(), 960));
  }
  // Un appui pendant l'attente accélère l'ouverture ; ensuite, le bouton referme.
  boite.onclick = (ev) => { if (!revele) reveler(true); else if (ev.target.closest('.cof-ok') && performance.now() - revele > 500) { ui.son('tap'); fin(); } };
}

function ficheRelique(ui, id) {
  const r = parId(id), l = ui.save.s.relics[id]?.lvl || 0;
  ui.feuille({
    titre: r.nom, cls: 'fiche rar-' + r.r,
    rendre: () => html`<div class="fiche-t"><span class="vig rar-${r.r} ${l ? '' : 'ombre'}">${ic('relique:' + id)}</span><div><div class="puces"><span class="puce rar">${RUBAN[r.r]}</span></div><p>${relicDesc(r, l || 1)}</p>${pepites(l, RELIC_MAX)}</div></div>
      ${l && l < RELIC_MAX ? html`<p class="note"><b>Niveau ${l + 1}.</b> ${relicDesc(r, l + 1)} Un doublon trouvé dans un coffre la fait monter.</p>` : l ? html`<p class="note">Niveau maximum atteint.</p>` : html`<p class="note">Pas encore trouvée. Les coffres et les boss en donnent.</p>`}
      ${l ? html`${titre('Placer dans')}<div class="trio">${[0, 1, 2].map((i) => { const e = ui.save.s.equip.relics[i]; return html`<button class="slot-p" data-a="placer" data-slot="${i}" data-s="ok"><span class="vig ${e ? 'rar-' + parId(e).r : 'creux'}">${ic(e ? 'relique:' + e : 'plus')}</span><small>${e === id ? 'Ici' : e ? 'Remplacer' : 'Libre'}</small></button>`; })}</div>` : ''}`,
    actions: { placer(d) { const e = ui.save.s.equip.relics; ui.save.equipRelic(+d.slot, e[+d.slot] === id ? null : id); ui.refresh(); } },
  });
}

export default {
  nav: 'reliques', haut: true, racine: true,
  rendre(ui) {
    const s = ui.save, eq = s.s.equip.relics, pret = Math.max(0, s.starChestReady()), et = s.stars() % 10, n = Object.keys(s.s.relics).length, assez = s.s.gemmes >= CHEST_COST;
    return html`<div class="page defile" data-scroll="reliques">
      ${titre('Reliques portées')}
      <div class="portees">${eq.map((id, i) => { const r = id && parId(id); return html`<button class="portee ${r ? 'rar-' + r.r : 'creux'}" data-a="slot" data-slot="${i}">${ic(r ? 'relique:' + id : 'plus')}<b>${r ? r.nom : 'Emplacement libre'}</b>${r ? html`<small>${relicDesc(r, s.s.relics[id].lvl)}</small>` : ''}</button>`; })}</div>
      ${titre('Coffres')}
      <div class="coffres"><div class="coffre ${assez ? 'pret' : ''}">${ic('coffre')}<b>Coffre de guerre</b>${jauge(Math.min(100, s.s.gemmes / CHEST_COST * 100), 'gem')}<button class="btn ${assez ? 'or' : 'gris'}" data-a="coffreGemmes" data-s="" aria-disabled="${assez ? 'false' : 'true'}">${prix(CHEST_COST, 'gemme')}</button></div>
        <div class="coffre ${pret ? 'pret' : ''}">${ic('coffreetoile')}<b>Coffre étoilé</b>${jauge(pret ? 100 : et * 10, 'eto')}<button class="btn ${pret ? 'or' : 'gris'}" data-a="coffreEtoiles" data-s="" aria-disabled="${pret ? 'false' : 'true'}">${pret ? html`<span>Ouvrir${pret > 1 ? ` (${pret})` : ''}</span>` : html`<span class="prix">${ic('etoile')}<b>${et}/10</b></span>`}</button></div></div>
      <p class="note">Un coffre étoilé offert toutes les 10 étoiles. Un sur cinq contient au moins une relique épique.</p>
      ${titre('Collection', html`<small>${n} sur ${RELICS.length}</small>`)}
      <div class="grille4">${RELICS.map((r) => { const l = s.s.relics[r.id]?.lvl || 0; return html`<button class="rel rar-${r.r} ${l ? '' : 'ombre'}" data-a="fiche" data-id="${r.id}" aria-label="${r.nom}">${ic('relique:' + r.id)}${l ? pepites(l, RELIC_MAX) : html`<span class="rel-q">Non trouvée</span>`}${eq.includes(r.id) ? html`<i class="rel-eq">${ic('coche')}</i>` : ''}</button>`; })}</div></div>`;
  },
  actions: {
    slot(d, b, ui) { choixRelique(ui, +d.slot); },
    fiche(d, b, ui) { ficheRelique(ui, d.id); },
    coffreGemmes(d, b, ui) { const g = ui.save.openChest(); if (!g) { ui.son('erreur'); ui.secouer(b); ui.toast(`Il manque ${nb(CHEST_COST - ui.save.s.gemmes)} gemmes.`, 'gemme'); return; } ui.son('achat'); ouvrirCoffre(ui, g, { suite: () => ui.refresh() }); },
    coffreEtoiles(d, b, ui) { const g = ui.save.openStarChest(); if (!g) { ui.son('erreur'); ui.secouer(b); ui.toast(`Encore ${pl(10 - ui.save.stars() % 10, 'étoile')} à gagner.`, 'etoile'); return; } ui.son('achat'); ouvrirCoffre(ui, g, { etoile: true, suite: () => ui.refresh() }); },
  },
};
