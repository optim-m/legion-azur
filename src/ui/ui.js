// Interface complète : menus, feuilles, messages et HUD. DOM au-dessus du canvas (voir CONTRACT.md, section UI).
import { html, brut, ic, court, creerVignettes, conseille, mouvementReduit, dateLocale } from './util.js';
import { creerHud } from './hud.js';
import { WEAPONS, WEAPON_IDS } from '../data/weapons.js';
import { TECH } from '../data/tech.js';
import { CHEST_COST } from '../meta/save.js';
import titre from './screens/titre.js';
import carte from './screens/carte.js';
import mission from './screens/mission.js';
import arsenal from './screens/arsenal.js';
import armee from './screens/armee.js';
import reliques from './screens/reliques.js';
import defis from './screens/defis.js';
import bestiaire from './screens/bestiaire.js';
import reglages from './screens/reglages.js';
import autel from './screens/autel.js';
import pause from './screens/pause.js';
import resultat from './screens/resultat.js';

// Chaque écran : { nav (onglet actif), haut (barre haute), voile (posé sur le jeu), racine (remet l'historique à zéro), rendre, apres, actions }
const ECRANS = { titre, carte, mission, arsenal, armee, reliques, defis, bestiaire, reglages, autel, pause, resultat };
const ONGLETS = [['carte', 'Carte'], ['arsenal', 'Arsenal'], ['armee', 'Armée'], ['reliques', 'Reliques'], ['defis', 'Défis']];

export function createUI(root, app) {
  root.classList.add('la-ui');
  root.innerHTML = `<div class="la-hud" hidden></div>
    <div class="la-ecran" hidden><div class="la-haut"></div><main class="la-corps"></main><nav class="la-bas" aria-label="Menus"></nav></div>
    <div class="la-voile" hidden><section class="la-feuille" role="dialog" aria-modal="true" tabindex="-1"></section></div>
    <div class="la-coffre" hidden></div><div class="la-toasts" aria-live="polite"></div>`;
  const $ = (s) => root.querySelector(s);
  const elHud = $('.la-hud'), elEcran = $('.la-ecran'), elHaut = $('.la-haut'), elCorps = $('.la-corps'), elBas = $('.la-bas'), elVoile = $('.la-voile'), elFeuille = $('.la-feuille'), elToasts = $('.la-toasts');
  let cur = null, params = {}, pile = [], nettoyer = null, feuille = null, depuis = 0, jeton = 0, verrou = 0;
  const garde = (ms = 350) => { verrou = Math.max(verrou, performance.now() + ms); }; // un double appui ne doit pas toucher ce qui vient d'apparaître dessous
  const vignettes = creerVignettes(app);

  const ui = {
    app, root, save: app.save, vig: vignettes.vig, vignettes, elCoffre: $('.la-coffre'),
    get params() { return params; }, get jeton() { return jeton; }, sim: () => hud.sim(),
    son(n) { if (n) try { app.audio?.ui?.(n); } catch { /* son indisponible */ } },
    age: () => performance.now() - depuis, garde,
    reduit: mouvementReduit,
    show, refresh, toast, feuille: ouvrirFeuille, fermerFeuille, confirmer, secouer, bondir,
    scene(p) { try { app.menuScene?.(p); } catch { /* diorama facultatif */ } },
    sceneEquipe(world) { const e = app.save.s.equip; ui.scene({ world: world || +conseille(app.save).split('-')[0] || 1, heroId: e.hero, weaponId: e.weapons[0], count: Math.min(400, 40 + Math.round((app.save.s.stats.maxArmy || 0) / 4)) }); }, // la troupe des menus grandit avec votre plus grande armée
  };
  const hud = creerHud(elHud, ui);

  // --- barres
  const pose = (el, h) => { const s = String(h); if (el._h !== s) { el._h = s; el.innerHTML = s; } };
  function pastilles() {
    const s = app.save, or = s.s.or;
    const arme = WEAPON_IDS.some((id) => { const c = s.weaponUpCost(id); return (c !== null && or >= c) || (s.canEvolve(id) && !s.s.weapons[id].evo) || (s.weaponOpen(id) && WEAPONS[id].unlock > 0 && !s.s.seen['arme:' + id]); });
    const tech = TECH.some((t) => { const c = s.techUpCost(t.id); return c !== null && or >= c; });
    const defi = s.achState().filter((a) => a.claimable).length, etoile = Math.max(0, s.starChestReady());
    return { arsenal: arme, armee: tech, reliques: etoile || s.s.gemmes >= CHEST_COST, defis: defi || !(s.s.daily.date === dateLocale() && s.s.daily.won) };
  }
  function barres() {
    const e = cur && ECRANS[cur]; if (!e) return;
    const s = app.save;
    pose(elHaut, e.haut ? html`<div class="monnaies"><span class="mon">${ic('or')}<b>${court(s.s.or)}</b></span><span class="mon">${ic('gemme')}<b>${court(s.s.gemmes)}</b></span>
      <span class="mon">${ic('etoile')}<b>${court(s.stars())}</b></span><span class="mon">${ic('puissance')}<b>${court(s.power())}</b></span></div>
      <button class="btn-ic" data-a="aller" data-vers="reglages" aria-label="Réglages">${ic('reglages')}</button>` : '');
    const p = e.nav ? pastilles() : null;
    pose(elBas, e.nav ? html`${ONGLETS.map(([id, nom]) => html`<button class="onglet ${e.nav === id ? 'actif' : ''}" data-a="aller" data-vers="${id}" ${e.nav === id ? brut('aria-current="page"') : ''}><span class="onglet-ic">${ic(id)}${p[id] ? html`<i class="pastille">${typeof p[id] === 'number' ? p[id] : ''}</i>` : ''}</span><span>${nom}</span></button>`)}` : '');
    elHaut.hidden = !e.haut; elBas.hidden = !e.nav;
  }
  let barresPrevues = false;
  app.save.onChange?.(() => { if (!barresPrevues) { barresPrevues = true; queueMicrotask(() => { barresPrevues = false; barres(); }); } });

  // --- écrans
  function defilements() { const m = new Map(); for (const n of root.querySelectorAll('[data-scroll]')) m.set(n.dataset.scroll, [n.scrollLeft, n.scrollTop]); return m; }
  function rendre(premier) {
    const e = ECRANS[cur], m = premier ? null : defilements();
    if (nettoyer) { nettoyer(); nettoyer = null; }
    elCorps.className = 'la-corps ecran-' + cur + (premier ? ' entre' : '');
    elCorps.innerHTML = String(e.rendre(ui, params));
    if (m) for (const n of elCorps.querySelectorAll('[data-scroll]')) { const v = m.get(n.dataset.scroll); if (v) { n.scrollLeft = v[0]; n.scrollTop = v[1]; } }
    barres(); vignettes.remplir(elCorps);
    nettoyer = e.apres?.(ui, elCorps, params, premier) || null;
  }
  function show(name, p = {}) { empiler(name ?? null, p || {}); }
  function empiler(name, p, retour) {
    if (name !== null && !ECRANS[name]) return;
    fermerFeuille(true); jeton++; depuis = performance.now();
    if (nettoyer) { nettoyer(); nettoyer = null; }
    ui.elCoffre.hidden = true; ui.elCoffre.replaceChildren();
    cur = name; params = p;
    const e = name && ECRANS[name];
    root.dataset.ecran = name || 'jeu';
    elEcran.hidden = !name; elHud.classList.toggle('masque', !!name);
    if (!name) { pile = []; elCorps.replaceChildren(); return; }
    if (!retour) { if (e.racine) pile = []; pile.push([name, p]); }
    elEcran.classList.toggle('voile', !!e.voile); elEcran.classList.toggle('ouvert', !!e.ouvert);
    rendre(true);
  }
  function retour() { pile.pop(); const [n, p] = pile[pile.length - 1] || ['carte', {}]; if (!pile.length) show(n, p); else empiler(n, p, true); }
  function refresh() {
    if (cur) rendre(false); else barres();
    if (feuille) dessinerFeuille(false);
  }

  // --- feuille glissée depuis le bas (choix, fiches, confirmations)
  function ouvrirFeuille(f) {
    feuille = f; garde(f.garde); elVoile.hidden = false; elEcran.inert = true; elFeuille.setAttribute('aria-label', f.titre || 'Détail');
    dessinerFeuille(true);
    if (!ui.reduit()) { elVoile.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 }); elFeuille.animate([{ transform: f.centre ? 'scale(.92)' : 'translateY(60px)' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1.15)' }); }
    elFeuille.focus({ preventScroll: true });
  }
  function dessinerFeuille(premier) {
    const m = premier ? null : elFeuille.querySelector('.feuille-corps')?.scrollTop;
    elVoile.classList.toggle('centre', !!feuille.centre);
    elFeuille.className = 'la-feuille ' + (feuille.cls || '');
    elFeuille.innerHTML = String(html`<div class="feuille-tete"><h2>${feuille.titre || ''}</h2>${feuille.sansFermer ? '' : html`<button class="btn-ic fermer" data-a="fermerFeuille" data-s="retour" aria-label="Fermer">${ic('fermer')}</button>`}</div>
      <div class="feuille-corps defile">${feuille.rendre()}</div>${feuille.pied ? html`<div class="feuille-pied">${feuille.pied()}</div>` : ''}`);
    if (m) elFeuille.querySelector('.feuille-corps').scrollTop = m;
    vignettes.remplir(elFeuille); feuille.apres?.(elFeuille, premier);
  }
  function fermerFeuille(sec) {
    if (!feuille) return; const f = feuille; feuille = null; elEcran.inert = false; garde();
    if (sec === true || ui.reduit()) { elVoile.hidden = true; } else {
      const a = elVoile.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 }); a.onfinish = () => { if (!feuille) elVoile.hidden = true; };
    }
    f.ferme?.();
  }
  function confirmer({ titre: t, texte, oui, non = 'Annuler', danger, suite }) {
    ouvrirFeuille({ titre: t, centre: true, sansFermer: true, cls: 'dialogue', garde: danger ? 500 : 350, rendre: () => html`<p>${texte}</p>`,
      pied: () => html`<button class="btn bleu" data-a="fermerFeuille" data-s="retour">${non}</button><button class="btn ${danger ? 'rouge' : 'or'}" data-a="confirme" data-s="ok">${oui}</button>`,
      actions: { confirme() { fermerFeuille(true); suite(); } } });
  }

  // --- messages brefs
  const ICT = { ok: 'coche', erreur: 'alerte', info: 'info', or: 'or', gemme: 'gemme', etoile: 'etoile', conseil: 'conseil' };
  function toast(txt, kind = 'info') {
    if (!cur && hud.sim()) { hud.conseil(txt); return; } // en jeu, tout passe par la place unique des messages
    while (elToasts.children.length > 1) elToasts.firstChild.remove();
    const d = document.createElement('div'); d.className = 'toast ' + (ICT[kind] ? kind : 'info');
    d.innerHTML = String(html`${ic(ICT[kind] || 'info')}<span>${txt}</span>`); elToasts.append(d);
    const fin = () => d.remove(), ms = 1700 + String(txt).length * 38; // le temps de lire
    if (ui.reduit()) { setTimeout(fin, ms); return; }
    d.animate([{ opacity: 0, transform: 'translateY(-14px) scale(.95)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, transform: 'none', offset: 0.92 }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: ms, easing: 'ease-out' }).onfinish = fin;
  }
  function secouer(n) { if (n && !ui.reduit()) n.animate([0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 280 }); }
  function bondir(sel, cadre = root) { if (ui.reduit()) return; for (const n of cadre.querySelectorAll(sel)) n.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); }

  // --- actions : un seul écouteur ; feuille, puis écran, puis actions générales
  const GENERALES = {
    aller(d) { if (d.vers !== cur) show(d.vers); },
    retour, fermerFeuille: () => fermerFeuille(),
    mission(d) { show('mission', { id: d.id }); },
  };
  root.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('[data-a]');
    if (!b) { if (ev.target === elVoile && feuille && !feuille.sansFermer) { ui.son('retour'); fermerFeuille(); } return; }
    if (b.disabled || ev.timeStamp < verrou || ui.age() < (cur === 'resultat' ? 600 : 200)) return; // double appui, ou doigt encore sur les boutons de combat
    const a = b.dataset.a, f = feuille?.actions?.[a] || (cur && ECRANS[cur].actions?.[a]) || GENERALES[a];
    if (!f) return;
    ui.son(b.dataset.s ?? 'tap'); f(b.dataset, b, ui);
  });
  // Un pouce resté posé sur la piste empêche le navigateur d'émettre un clic pour l'autre doigt : on le déclenche.
  root.addEventListener('pointerup', (ev) => { if (ev.pointerType === 'touch' && !ev.isPrimary) ev.target.closest?.('.la-ecran [data-a], .la-voile [data-a], .cof-ok')?.click(); });
  root.addEventListener('touchstart', () => {}, { passive: true }); // active l'état :active sur iOS
  root.addEventListener('contextmenu', (ev) => { if (!ev.target.closest?.('textarea')) ev.preventDefault(); });
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && feuille && !feuille.sansFermer) fermerFeuille(); });

  return {
    show, refresh, toast, current: () => cur,
    hud: { show: hud.show, update: hud.update, onEvents: hud.onEvents, hide: hud.hide },
    // Bonus : vrai quand le diorama 3D est entièrement caché, le rendu peut alors se mettre en veille.
    opaque: () => !!cur && !ECRANS[cur].voile && !ECRANS[cur].ouvert,
  };
}
