// Réglages : sons, image, confort de jeu, sauvegarde (export, import, effacement).
import { html, ic, nb, mul } from '../util.js';
import { enTete, titre } from '../parts.js';
import { VERSION, DATE } from '../../version.js';
import { manque, pleineHauteur } from '../../ecran.js';

const glissiere = (nom, icone, cle, v, min, max, pas, fmt) => html`<label class="reg"><span class="reg-ic">${ic(icone)}</span><span class="reg-n">${nom}</span><input type="range" data-cle="${cle}" min="${min}" max="${max}" step="${pas}" value="${v}" aria-label="${nom}"><output>${fmt(v)}</output></label>`;
const bascule = (nom, icone, cle, v) => html`<button class="reg" role="switch" aria-checked="${v ? 'true' : 'false'}" data-a="bascule" data-cle="${cle}"><span class="reg-ic">${ic(icone)}</span><span class="reg-n">${nom}</span><span class="inter ${v ? 'on' : ''}"><i></i></span></button>`;
const choix = (nom, icone, cle, v, opts) => html`<div class="reg haut"><span class="reg-ic">${ic(icone)}</span><span class="reg-n">${nom}</span><div class="segment petit" role="radiogroup" aria-label="${nom}">${opts.map(([k, n]) => html`<button role="radio" aria-checked="${k === v ? 'true' : 'false'}" class="${k === v ? 'actif' : ''}" data-a="choix" data-cle="${cle}" data-v="${k}">${n}</button>`)}</div></div>`;
const pct = (v) => `${Math.round(v * 100)} %`, fois = mul;

// Taille occupée par le jeu : sert à repérer d'une capture un écran mal rempli.
const ecran = () => `Écran ${innerWidth} × ${innerHeight}${manque() ? ` sur ${pleineHauteur()}` : ''}`;

// Copie dans le presse-papiers, avec repli sur une zone de texte sélectionnée.
async function copier(ui, code) {
  try { await navigator.clipboard.writeText(code); ui.toast('Code copié. Gardez-le en lieu sûr.', 'ok'); return; } catch { /* presse-papiers refusé : repli */ }
  const z = ui.root.querySelector('.code-zone'); if (!z) return; z.focus(); z.select(); z.setSelectionRange?.(0, code.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  ui.toast(ok ? 'Code copié. Gardez-le en lieu sûr.' : 'Appuyez longuement sur le code, puis Copier.', ok ? 'ok' : 'info');
}

export default {
  rendre(ui) {
    const g = ui.save.s.settings, st = ui.save.s.stats, h = Math.floor((st.time || 0) / 3600), m = Math.floor((st.time || 0) % 3600 / 60);
    return html`${enTete('Réglages', `Version ${VERSION}${DATE ? `, ${DATE}` : ''}`)}<div class="page defile" data-scroll="reglages">
      ${titre('Sons')}<div class="bloc">${glissiere('Effets', 'son', 'sfx', g.sfx, 0, 1, 0.05, pct)}${glissiere('Musique', 'musique', 'music', g.music, 0, 1, 0.05, pct)}</div>
      ${titre('Jeu')}<div class="bloc">${choix('Difficulté', 'difficulte', 'diff', g.diff, [['normal', 'Normal'], ['difficile', 'Difficile'], ['cauchemar', 'Cauchemar']])}${glissiere('Sensibilité', 'sensibilite', 'sens', g.sens, 0.6, 2, 0.05, fois)}${bascule('Nombres de dégâts', 'nombres', 'numbers', g.numbers)}${bascule('Secousses d’écran', 'secousse', 'shake', g.shake)}</div>
      ${titre('Image')}<div class="bloc">${choix('Qualité', 'qualite', 'quality', g.quality, [['auto', 'Auto'], ['basse', 'Basse'], ['moyenne', 'Moyenne'], ['haute', 'Haute']])}</div>
      ${titre('Sauvegarde')}<div class="bloc"><p class="reg-note">La partie est enregistrée sur cet appareil. Un code permet de la reprendre ailleurs.</p><div class="duo"><button class="btn bleu" data-a="exporter">${ic('copier')}<span>Exporter</span></button><button class="btn bleu" data-a="importer">${ic('importer')}<span>Importer</span></button></div>
        <button class="btn rouge" data-a="effacer">${ic('corbeille')}<span>Effacer la partie</span></button></div>
      <p class="note centre">${h ? `${h} h ${m} min` : `${m} min`} de jeu, ${nb(st.runs)} batailles, ${nb(st.kills)} ennemis vaincus.<br>${ecran()}</p></div>`;
  },
  apres(ui, el) {
    const lire = (n) => ({ [n.dataset.cle]: +n.value }), fmt = { sens: fois };
    const teinte = (n) => n.style.setProperty('--p', ((n.value - n.min) / (n.max - n.min) * 100) + '%');
    for (const n of el.querySelectorAll('input[type=range]')) {
      teinte(n); n.addEventListener('input', () => { teinte(n); n.nextElementSibling.textContent = (fmt[n.dataset.cle] || pct)(+n.value).replace(' %', '\u00a0%'); });
      n.addEventListener('change', () => { ui.app.setSettings(lire(n)); if (n.dataset.cle === 'sfx') ui.son('ok'); });
    }
  },
  actions: {
    bascule(d, b, ui) { ui.app.setSettings({ [d.cle]: !ui.save.s.settings[d.cle] }); ui.refresh(); },
    choix(d, b, ui) { ui.app.setSettings({ [d.cle]: d.v }); ui.refresh(); },
    exporter(d, b, ui) {
      const code = ui.save.exportCode();
      ui.feuille({ titre: 'Exporter la partie', rendre: () => html`<p class="note">Copiez ce code et collez-le dans Importer sur l’autre appareil.</p><textarea class="code-zone" readonly rows="6" aria-label="Code de sauvegarde">${code}</textarea>`,
        pied: () => html`<button class="btn or geant" data-a="copie">${ic('copier')}<span>Copier le code</span></button>`, actions: { copie: () => copier(ui, code) } });
    },
    importer(d, b, ui) {
      ui.feuille({ titre: 'Importer une partie', rendre: () => html`<p class="note">Collez un code exporté. Il remplacera la partie actuelle.</p><textarea class="code-zone" rows="6" placeholder="LA1…" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Code à importer"></textarea>`,
        pied: () => html`<button class="btn or geant" data-a="charger" data-s="">${ic('importer')}<span>Charger ce code</span></button>`,
        actions: { charger(x, bt) { const v = ui.root.querySelector('.code-zone').value; if (v.trim() && ui.save.importCode(v)) { ui.son('deverrouille'); ui.app.setSettings({ ...ui.save.s.settings }); ui.fermerFeuille(true); ui.app.stop?.(); ui.show('titre'); ui.toast('Partie importée.', 'ok'); } else { ui.son('erreur'); ui.secouer(bt); ui.toast('Ce code n’est pas valide.', 'erreur'); } } } });
    },
    effacer(d, b, ui) {
      ui.confirmer({ titre: 'Effacer la partie ?', texte: 'Armes, reliques, étoiles et or seront perdus.', oui: 'Continuer', danger: true, suite: () =>
        ui.confirmer({ titre: 'Dernière vérification', texte: `Vous perdrez ${nb(ui.save.stars())} étoiles et ${nb(ui.save.s.or)} or. C’est définitif.`, oui: 'Tout effacer', danger: true, suite: () => { ui.app.stop?.(); ui.save.reset(); ui.app.setSettings({ ...ui.save.s.settings }); ui.show('titre'); ui.toast('Partie effacée.', 'info'); } }) });
    },
  },
};
