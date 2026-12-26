// Écran titre : logo dessiné, diorama 3D visible derrière, bouton Jouer.
import { html, brut, ic, conseille } from '../util.js';
import { WORLDS } from '../../data/worlds.js';
import { VERSION } from '../../version.js';

// Texte à trois couches : ombre portée franche, contour encre, liseré, puis remplissage en deux tons.
const couches = (attr, txt, [fond, liser, encre]) => `<g font-family="'Lilita One',sans-serif" text-anchor="middle" stroke-linejoin="round"><g transform="translate(0 7)"><text ${attr} fill="#0a1030" stroke="#0a1030" stroke-width="${encre}">${txt}</text></g>
  <text ${attr} fill="#141a33" stroke="#141a33" stroke-width="${encre}">${txt}</text><text ${attr} fill="${liser}" stroke="${liser}" stroke-width="${encre * 0.5}">${txt}</text><text ${attr} fill="${fond}">${txt}</text></g>`;
export const LOGO = `<svg class="logo" viewBox="0 -18 360 266" role="img" aria-label="Légion Azur"><defs>
  <linearGradient id="la-a" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#4f92ff"/><stop offset=".5" stop-color="#1f6bff"/></linearGradient>
  <linearGradient id="la-b" x1="0" y1="0" x2="0" y2="1"><stop offset=".52" stop-color="#ffe08f"/><stop offset=".52" stop-color="#f2b63c"/></linearGradient>
  <path id="la-arc" d="M8 146Q180 112 352 146"/></defs>
  <g transform="translate(0 -16)"><g stroke="#141a33" stroke-width="5" stroke-linejoin="round">
    <path d="M180 60C120 26 66 34 30 62C48 64 54 74 52 86C70 80 84 86 88 98C104 90 120 94 128 108H232C240 94 256 90 272 98C276 86 290 80 308 86C306 74 312 64 330 62C294 34 240 26 180 60Z" fill="#1f6bff"/>
    <path d="M180 74C140 48 96 48 66 62C82 66 88 74 88 84C104 80 118 84 128 96H232C242 84 256 80 272 84C272 74 278 66 294 62C264 48 220 48 180 74Z" fill="#6ba6ff" stroke-width="0"/>
    <path d="M136 22Q160 26 180 12Q200 26 224 22V66C224 92 204 106 180 116C156 106 136 92 136 66Z" fill="#f2b63c"/>
    <path d="M146 32Q163 34 180 24Q197 34 214 32V66C214 85 199 96 180 104C161 96 146 85 146 66Z" fill="#0b3fbf" stroke-width="3.5"/></g>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="#141a33" stroke-width="16"><path d="M160 58L180 41L200 58M160 78L180 61L200 78"/></g>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="#fff" stroke-width="8.5"><path d="M160 58L180 41L200 58M160 78L180 61L200 78"/></g></g>
  ${couches('font-size="80"', '<textPath href="#la-arc" startOffset="50%">LÉGION</textPath>', ['url(#la-b)', '#7a4a10', 17])}
  ${couches('x="180" y="226" font-size="104" letter-spacing="3"', 'AZUR', ['url(#la-a)', '#ffffff', 21])}</svg>`;

export default {
  racine: true, ouvert: true,
  rendre(ui) {
    const s = ui.save, id = conseille(s), [w, i] = id.split('-').map(Number), nom = WORLDS[w - 1].noms[i - 1], neuf = !s.s.stats.runs;
    return html`<div class="titre-haut"><p class="version">v${VERSION}</p><button class="btn-ic" data-a="aller" data-vers="reglages" aria-label="Réglages">${ic('reglages')}</button></div>
      <h1 class="titre-logo">${brut(LOGO)}</h1>
      <div class="titre-bas"><button class="btn or geant" data-a="jouer" data-id="${id}" data-s="ok"><span>Jouer</span><small>${neuf ? 'Première bataille' : `${id}, ${nom}`}</small></button>
      <div class="titre-duo"><button class="btn bleu" data-a="aller" data-vers="carte">${ic('carte')}<span>Carte</span></button><button class="btn bleu" data-a="aller" data-vers="defis">${ic('defis')}<span>Défis</span></button></div></div>`;
  },
  apres(ui, el, p, premier) { if (premier) ui.sceneEquipe(); },
  // Toute première partie : on entre directement en jeu. Ensuite, la fiche de mission du niveau conseillé.
  actions: { jouer(d, b, ui) { if (!ui.save.s.stats.runs) ui.app.start(d.id); else ui.show('mission', { id: d.id }); } },
};
