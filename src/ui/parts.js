// Composants partagés entre écrans. Chaque fonction renvoie du HTML échappé.
import { html, ic, nb, court, relicDesc, efficacite, KIND_TXT, RUBAN } from './util.js';
import { WEAPONS, WEAPON_IDS } from '../data/weapons.js';
import { ELEMENTS } from '../data/elements.js';
import { HEROES, POWERS } from '../data/heroes.js';
import { RELICS } from '../data/relics.js';

export const etoiles = (n, cls = '') => html`<span class="etoiles ${cls}" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''} sur 3">${[0, 1, 2].map((i) => ic(i < n ? 'etoile' : 'etoilevide'))}</span>`;
export const prix = (n, sorte = 'or') => html`<span class="prix">${ic(sorte)}<b>${court(n)}</b></span>`;
export const jauge = (pct, cls = '') => html`<span class="jauge ${cls}"><i style="transform:scaleX(${(Math.max(0, Math.min(100, pct)) / 100).toFixed(3)})"></i></span>`;
export const puceEl = (e, cls = '') => html`<span class="puce el-${e} ${cls}">${ic('el:' + e)}${ELEMENTS[e].nom}</span>`;
export const niveau = (n) => html`<span class="niv">Niv. ${n}</span>`;
export const titre = (txt, droite = '') => html`<h2 class="sec"><span>${txt}</span>${droite}</h2>`;
export const verdict = (e) => html`<span class="verdict ${e.cls}">${e.txt}</span>`;
export const victoires = (n) => (n > 1 ? `Encore ${n} victoires` : 'Encore 1 victoire');
export const enTete = (txt, sous) => html`<header class="tete-ecran"><button class="btn-ic" data-a="retour" data-s="retour" aria-label="Retour">${ic('retour')}</button><div><h1>${txt}</h1>${sous ? html`<p>${sous}</p>` : ''}</div></header>`;

// Ligne d'arme dans un sélecteur : efficacité contre le niveau choisi si `level` est fourni.
export function ligneArme(ui, id, { actif, level, autre } = {}) {
  const w = WEAPONS[id], s = ui.save.s.weapons[id], e = level ? efficacite(id, ui.save, level) : null;
  return html`<button class="ligne ${actif ? 'actif' : ''}" data-a="choisirArme" data-id="${id}" data-s="ok">${ui.vig('arme', id)}
    <span class="ligne-txt"><b>${w.nom}</b><small>${KIND_TXT[w.kind]}${autre ? ', déjà dans l’autre emplacement' : ''}</small><span class="puces">${puceEl(w.el)}${niveau(s.lvl)}</span></span>
    ${e ? html`<span class="eff">${verdict(e)}${jauge(e.pct, e.cls)}</span>` : ''}</button>`;
}
export function listeArmes(ui, slot, level) {
  const eq = ui.save.s.equip.weapons, ids = WEAPON_IDS.filter((id) => ui.save.weaponOpen(id));
  if (level) ids.sort((a, b) => efficacite(b, ui.save, level).v - efficacite(a, ui.save, level).v || ui.save.s.weapons[b].lvl - ui.save.s.weapons[a].lvl);
  return html`<div class="liste">${ids.map((id) => ligneArme(ui, id, { actif: eq[slot] === id, autre: eq[1 - slot] === id, level }))}
    ${slot === 1 && eq[1] ? html`<button class="btn bleu" data-a="retirerArme">Retirer cette arme</button>` : ''}</div>`;
}
export function carteHeros(ui, id) {
  const h = HEROES[id], ouvert = ui.save.heroOpen(id), actif = ui.save.s.equip.hero === id;
  return html`<button class="heros ${actif ? 'actif' : ''} ${ouvert ? '' : 'ferme'}" data-a="choisirHeros" data-id="${id}" data-s="${ouvert ? 'ok' : 'erreur'}" style="--h:${h.color}">
    <span class="heros-img">${ui.vig('heros', id)}${ouvert ? '' : ic('cadenas', { cls: 'verrou' })}</span>
    <span class="heros-txt"><b>${h.nom}</b><small>${h.titre}</small><span class="effet">${h.passif}</span>
    ${ouvert ? html`<span class="ult">${ic('ult:' + h.ult.id)}<span><b>${h.ult.nom}.</b> ${h.ult.desc}</span></span>` : html`<span class="cond">${ic('cadenas')}${victoires(h.unlock - ui.save.wins())}</span>`}</span></button>`;
}
export const listeHeros = (ui) => html`<div class="liste">${Object.keys(HEROES).map((id) => carteHeros(ui, id))}</div>`;
export function lignePouvoir(ui, id) {
  const p = POWERS[id], ouvert = ui.save.powerOpen(id), actif = ui.save.s.equip.power === id;
  return html`<button class="ligne ${actif ? 'actif' : ''} ${ouvert ? '' : 'ferme'}" data-a="choisirPouvoir" data-id="${id}" data-s="${ouvert ? 'ok' : 'erreur'}"><span class="vig">${ic('pouvoir:' + id)}</span>
    <span class="ligne-txt"><b>${p.nom}</b><span class="effet">${p.desc}</span><span class="puces">${ouvert ? html`<span class="puce">${ic('chrono')}${p.cd} s</span>` : html`<span class="puce">${ic('cadenas')}${victoires(p.unlock - ui.save.wins())}</span>`}</span></span></button>`;
}
export const listePouvoirs = (ui) => html`<div class="liste">${Object.keys(POWERS).map((id) => lignePouvoir(ui, id))}</div>`;
export const pepites = (n, max) => html`<span class="pepites">${Array.from({ length: max }, (_, i) => html`<i class="${i < n ? 'on' : ''}"></i>`)}</span>`;
export function ligneRelique(ui, r, { actif, a = 'choisirRelique' } = {}) {
  const l = ui.save.s.relics[r.id]?.lvl || 0;
  return html`<button class="ligne rar-${r.r} ${actif ? 'actif' : ''}" data-a="${a}" data-id="${r.id}" data-s="ok"><span class="vig">${ic('relique:' + r.id)}</span>
    <span class="ligne-txt"><b>${r.nom}</b><span class="effet">${relicDesc(r, l || 1)}</span><span class="puces"><span class="puce rar">${RUBAN[r.r]}</span>${pepites(l, 5)}</span></span></button>`;
}
export function listeReliques(ui, slot) {
  const ord = 'lerc', eq = ui.save.s.equip.relics, a = RELICS.filter((r) => ui.save.s.relics[r.id]).sort((x, y) => ord.indexOf(x.r) - ord.indexOf(y.r));
  return html`<div class="liste">${eq[slot] ? html`<button class="btn bleu" data-a="retirerRelique">Retirer cette relique</button>` : ''}
    ${a.length ? a.map((r) => ligneRelique(ui, r, { actif: eq[slot] === r.id })) : html`<p class="vide-txt">Aucune relique pour l’instant. Ouvrez un coffre dans l’onglet Reliques.</p>`}</div>`;
}
// Bouton d'achat : reste cliquable quand l'or manque, pour expliquer pourquoi.
export const boutonAchat = (cout, or, a, data, txt = 'Améliorer') => (cout === null ? html`<span class="maxi">Niveau max</span>` : html`<button class="btn ${or >= cout ? 'or' : 'gris'} achat" data-a="${a}" data-id="${data}" data-s="" aria-disabled="${or >= cout ? 'false' : 'true'}">${txt ? html`<span>${txt}</span>` : ''}${prix(cout)}</button>`);
export { nb };
