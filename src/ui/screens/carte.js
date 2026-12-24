// Carte : carrousel des 10 mondes et chemin sinueux des 12 niveaux.
import { html, brut, ic, conseille } from '../util.js';
import { etoiles, victoires } from '../parts.js';
import { scene, decor, TEINTES } from '../scenes.js';
import { WORLDS, MODES, MODE_ORDER, LEVELS_PER_WORLD, levelId } from '../../data/worlds.js';

// Position des 12 étapes en % du cadre (serpentin de 4 rangées), le boss en dernier.
const PTS = [[17, 9], [50, 13], [83, 9], [84, 34], [51, 38], [17, 34], [16, 59], [50, 63], [83, 59], [84, 85], [55, 89], [20, 85]];
// Courbe lisse (Catmull-Rom vers Bézier) passant par les étapes.
const COURBES = PTS.slice(0, -1).map((b, i) => { const a = PTS[i - 1] || b, c = PTS[i + 1], d = PTS[i + 2] || c, k = 5.2; return [b, [b[0] + (c[0] - a[0]) / k, b[1] + (c[1] - a[1]) / k], [c[0] - (d[0] - b[0]) / k, c[1] - (d[1] - b[1]) / k], c]; });
const trace = (n) => `M${PTS[0]}` + COURBES.slice(0, n).map(([, p, q, c]) => `C${p.map((v) => v.toFixed(1))} ${q.map((v) => v.toFixed(1))} ${c}`).join('');
const DECO = [[34, 22, 0], [67, 23, 1], [4, 22, 1], [96, 47, 0], [33, 48, 1], [68, 49, 0], [4, 73, 0], [34, 74, 1], [67, 75, 0], [97, 73, 1], [36, 97, 0], [96, 99, 1]];

// Le mode réel vient du niveau généré (mis en cache) ; MODE_ORDER ne sert que de repli.
const modes = new Map();
function modeDe(ui, id, k) { if (!modes.has(id)) { let m; try { m = ui.app.getLevel(id)?.mode; } catch { m = null; } modes.set(id, MODES[m] ? m : MODE_ORDER[k]); } return modes.get(id); }

function monde(ui, w, actif) {
  const s = ui.save, ouvert = s.worldOpen(w.id), n = s.worldStars(w.id);
  return html`<button class="monde ${ouvert ? '' : 'ferme'} ${actif ? 'actif' : ''}" data-a="monde" data-w="${w.id}" aria-label="Monde ${w.id}, ${w.nom}">${brut(scene(w.id))}
    <span class="monde-pied"><b>${w.nom}</b>${ouvert ? html`<span class="monde-et">${ic('etoile')}${n}/36</span>` : ''}</span>
    ${ouvert ? html`<span class="monde-num">${w.id}</span>` : html`<span class="monde-verrou">${ic('cadenas')}<b>${victoires(s.worldNeed(w.id))}</b></span>`}</button>`;
}
function chemin(ui, w) {
  const s = ui.save, t = TEINTES[w.id], conseil = conseille(s); let faits = 0;
  for (let i = 1; i <= LEVELS_PER_WORLD; i++) if (s.s.levels[levelId(w.id, i)]?.st & 1) faits = i;
  return html`<div class="regle">${ic(w.rule ? 'alerte' : 'info')}<span>${w.ruleTxt}</span></div>
    <div class="chemin" style="background:${t.sol};--route:${t.route};--bord:${t.bord}">
      <svg class="chemin-sol" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${brut(`<path d="M0 24Q30 18 60 25T100 22V48Q70 54 40 47T0 50ZM0 74Q30 68 60 75T100 72V100H0Z" fill="${t.sol2}"/>
        <path class="rt bord" d="${trace(11)}"/><path class="rt" d="${trace(11)}"/>${faits > 1 ? `<path class="rt fait" d="${trace(faits - 1)}"/>` : ''}<path class="rt tirets" d="${trace(11)}"/>`)}</svg>
      ${DECO.map(([x, y, k]) => brut(`<svg class="deco" viewBox="-20 -40 40 44" style="left:${x}%;top:${y}%" aria-hidden="true">${decor(w.id, k)}</svg>`))}
      ${PTS.map(([x, y], k) => {
    const i = k + 1, id = levelId(w.id, i), n = s.starsOf(id), ouvert = s.levelOpen(w.id, i), boss = i === LEVELS_PER_WORLD, m = modeDe(ui, id, k), ici = id === conseil, dur = s.s.hard[id];
    return html`<button class="etape ${ouvert ? (n ? 'faite' : 'ouverte') : 'fermee'} ${boss ? 'boss' : ''} ${ici ? 'ici' : ''}" style="left:${x}%;top:${y}%;--i:${k}" data-a="${ouvert ? 'mission' : 'verrou'}" data-id="${id}" data-s="${ouvert ? 'tap' : 'erreur'}" aria-label="${id}, ${w.noms[k]}, ${MODES[m].nom}">
        <span class="etape-rond">${ouvert ? ic(boss ? 'boss:' + w.boss : 'mode:' + m) : ic('cadenas')}</span><span class="etape-n">${i}</span>
        ${n ? etoiles(n) : html`<span class="etape-mode">${ici ? 'À jouer' : MODES[m].nom}</span>`}${dur ? html`<i class="etape-dur ${dur > 1 ? 'c' : ''}">${ic('difficulte')}</i>` : ''}</button>`;
  })}</div>`;
}

export default {
  nav: 'carte', haut: true, racine: true,
  rendre(ui, p) {
    p.world = Math.min(WORLDS.length, Math.max(1, +p.world || +conseille(ui.save).split('-')[0] || 1));
    return html`<div class="mondes defile" data-scroll="mondes">${WORLDS.map((w) => monde(ui, w, w.id === p.world))}</div><div class="carte-bas defile" data-scroll="chemin">${chemin(ui, WORLDS[p.world - 1])}</div>`;
  },
  apres(ui, el, p, premier) {
    const car = el.querySelector('.mondes'), bas = el.querySelector('.carte-bas'); let minuterie = 0;
    const cible = (w, doux) => { const c = car.children[w - 1]; car.scrollTo({ left: c.offsetLeft - (car.clientWidth - c.offsetWidth) / 2, behavior: doux && !ui.reduit() ? 'smooth' : 'instant' }); };
    const choisir = (w) => {
      if (w === p.world) return; p.world = w;
      [...car.children].forEach((c, i) => c.classList.toggle('actif', i === w - 1));
      bas.innerHTML = String(chemin(ui, WORLDS[w - 1])); bas.scrollTop = 0;
      if (!ui.reduit()) bas.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
      ui.sceneEquipe(w);
    };
    // Après un défilement, le monde le plus proche du centre devient le monde affiché.
    car.addEventListener('scroll', () => { clearTimeout(minuterie); minuterie = setTimeout(() => { const m = car.scrollLeft + car.clientWidth / 2; let b = 0, bd = 1e9; [...car.children].forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - m); if (d < bd) { bd = d; b = i; } }); choisir(b + 1); }, 110); }, { passive: true });
    p.cible = cible; if (premier) { cible(p.world); ui.sceneEquipe(p.world); const ici = bas.querySelector('.etape.ici'); if (ici) bas.scrollTop = ici.offsetTop + ici.parentNode.offsetTop - bas.offsetTop + 60 - bas.clientHeight; }
    const surTaille = () => cible(p.world); addEventListener('resize', surTaille);
    return () => { clearTimeout(minuterie); removeEventListener('resize', surTaille); };
  },
  actions: {
    monde(d, b, ui) { if (+d.w === ui.params.world) { if (!ui.save.worldOpen(+d.w)) ui.toast(`${victoires(ui.save.worldNeed(+d.w))} pour ouvrir ce monde.`, 'info'); return; } ui.params.cible(+d.w, true); },
    verrou(d, b, ui) { const w = +d.id.split('-')[0]; ui.secouer(b); ui.toast(ui.save.worldOpen(w) ? 'Gagnez un niveau plus proche pour ouvrir celui-ci.' : `${victoires(ui.save.worldNeed(w))} pour ouvrir ce monde.`, 'info'); },
  },
};
