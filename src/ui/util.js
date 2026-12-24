// Outils de l'interface : gabarits HTML échappés, nombres et typographie française, efficacité des armes.
import { icon } from './icons.js';
import { MULT, ELEMENTS, FAMILLES, mult } from '../data/elements.js';
import { WEAPONS } from '../data/weapons.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { relicPower } from '../data/relics.js';

const NB = '\u00a0';
const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
// Espaces insécables avant la ponctuation double et le signe %.
export const typo = (s) => String(s).replace(/ (?=[:;!?%»×÷](?:[\s.,)<]|$))/g, NB).replace(/« /g, '«' + NB);
export const esc = (s) => typo(s ?? '').replace(/[&<>"']/g, (c) => ENT[c]);

class Brut { constructor(s) { this.s = s; } toString() { return this.s; } }
export const brut = (s) => new Brut(String(s));   // réservé au HTML produit par ce module (icônes, scènes)
const val = (v) => (v === null || v === undefined || v === false || v === true ? '' : v instanceof Brut ? v.s : Array.isArray(v) ? v.map(val).join('') : esc(v));
// html`...` : tout ce qui est inséré est échappé, sauf un autre html`...` ou brut().
const statiques = new WeakMap();
export function html(st, ...v) {
  let fixe = statiques.get(st); if (!fixe) { fixe = st.map((x) => typo(x)); statiques.set(st, fixe); }
  let s = fixe[0]; for (let i = 0; i < v.length; i++) s += val(v[i]) + fixe[i + 1];
  return new Brut(s);
}
export const ic = (nom, opts) => brut(icon(nom, typeof opts === 'number' ? { size: opts } : opts));

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
export const nb = (n) => nf.format(Number.isFinite(+n) ? +n : 0).replace(/[\u202f\u2009 ]/g, NB);
export function court(n) { // 12 450 ; 124 k ; 1,2 M
  n = Math.floor(Number.isFinite(+n) ? +n : 0);
  if (n >= 1e6) return nb(Math.floor(n / 1e5) / 10) + NB + 'M';
  if (n >= 1e5) return nb(Math.floor(n / 1e3)) + NB + 'k';
  return nb(n);
}
export const pl = (n, mot, pluriel) => nb(n) + NB + (Math.abs(n) >= 2 ? pluriel || mot + 's' : mot);
export const duree = (s) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const borne = (x, a, b) => Math.min(b, Math.max(a, x));
export const dateLocale = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const mouvementReduit = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const relicDesc = (r, lvl) => r.desc.replace('{v}', nb(Math.round(r.v * relicPower(lvl) * 10) / 10));

export const KIND_TXT = { shot: 'Tir droit', cone: 'Jet en cône', lob: 'Tir plongeant', beam: 'Rayon continu', chain: 'Arc électrique', homing: 'Tête chercheuse', boomerang: 'Aller-retour', orb: 'Trou noir', rail: 'Ligne instantanée', bounce: 'Ricochets' };
export const RUBAN = { c: 'Commun', r: 'Rare', e: 'Épique', l: 'Légendaire' };

// --- efficacité d'une arme / d'un élément contre la composition d'un niveau
const poids = (level) => Object.entries(level?.intel?.fams || {}).filter(([f, p]) => FAMILLES[f] && p > 0);
export function scoreElement(e, level) { let s = 0, t = 0; for (const [f, p] of poids(level)) { s += p * mult(e, f); t += p; } return t ? s / t : 1; }
export function efficacite(id, save, level) {
  const w = WEAPONS[id]; if (!w) return { v: 0, txt: 'Aucune', cls: 'vide', pct: 0 };
  const evo = save?.s.weapons[id]?.evo, bonus = (evo && w.evo[evo]?.fx.fam) || {};
  let s = 0, t = 0; for (const [f, p] of poids(level)) { s += p * mult(w.el, f) * (bonus[f] || 1); t += p; }
  const v = t ? s / t : 1;
  return { v, pct: Math.round(borne((v - 0.45) / 1.15, 0.06, 1) * 100), ...(v >= 1.12 ? { txt: 'Très efficace', cls: 'bon' } : v >= 0.92 ? { txt: 'Correct', cls: 'moyen' } : { txt: 'Faible', cls: 'faible' }) };
}
export const elementsConseilles = (level, k = 3) => Object.keys(ELEMENTS).map((e) => ({ e, v: scoreElement(e, level) })).sort((a, b) => b.v - a.v).slice(0, k);
// Éléments les plus efficaces (ou les moins) contre une famille.
export const faibleContre = (fam, k = 3) => Object.keys(ELEMENTS).filter((e) => MULT[e][fam] >= 1.15).sort((a, b) => MULT[b][fam] - MULT[a][fam]).slice(0, k);
export const resisteA = (fam, k = 3) => Object.keys(ELEMENTS).filter((e) => MULT[e][fam] <= 0.8).sort((a, b) => MULT[a][fam] - MULT[b][fam]).slice(0, k);
export const ennemi = (id) => ENEMIES[id] || BOSSES[id] || null;
export const estBoss = (id) => !!BOSSES[id];

// --- vignettes 3D : l'icône SVG s'affiche tout de suite, l'image du rendu la remplace dès qu'elle est prête.
const FAIRE = { arme: ['snapshotWeapon', 200], ennemi: ['snapshotEnemy', 180], heros: ['snapshotHero', 220] };
export function creerVignettes(app) {
  const pret = new Map(), essais = new Map(); let file = [], tourne = false;
  const cle = (g, id) => g + ':' + id;
  function vig(genre, id, cls = '') {
    const k = cle(genre, id), url = pret.get(k), secours = genre === 'ennemi' && estBoss(id) ? 'boss:' + id : k;
    return html`<span class="vig ${cls}" ${url ? '' : brut(`data-vig="${esc(k)}"`)}>${url ? html`<img src="${brut(esc(url))}" alt="" draggable="false">` : ic(secours)}</span>`;
  }
  function pas() {
    tourne = false; const t0 = performance.now();
    while (file.length && performance.now() - t0 < 5) {
      const n = file.shift(); if (!n.isConnected) continue;
      const k = n.dataset.vig, i = k.indexOf(':'), g = k.slice(0, i), id = k.slice(i + 1), f = FAIRE[g]; let url = pret.get(k) || null;
      if (!url && f && (essais.get(k) || 0) < 3) { essais.set(k, (essais.get(k) || 0) + 1); try { url = app.renderer?.[f[0]]?.(id, f[1]) || null; } catch { url = null; } }
      if (typeof url !== 'string' || !/^(data:image\/|blob:)/.test(url)) continue;
      pret.set(k, url); const im = new Image(); im.alt = ''; im.draggable = false; im.src = url; n.removeAttribute('data-vig'); n.replaceChildren(im);
    }
    if (file.length) lance();
  }
  function lance() { if (!tourne) { tourne = true; setTimeout(pas, 16); } }
  return { vig, remplir(racine) { file = file.filter((n) => n.isConnected).concat([...racine.querySelectorAll('[data-vig]')]); if (file.length) lance(); } };
}
