// Écran de jeu. En haut : progression, puis le face-à-face entre votre effectif et le nombre à battre. En bas : trois boutons.
// update() est appelé à chaque image : le DOM n'est touché que si la valeur affichée change, aucune mesure de mise en page, animations en transform / opacity (Web Animations) seulement.
import { html, ic, nb, court, borne, pl } from './util.js';
import { WEAPONS } from '../data/weapons.js';
import { HEROES, POWERS } from '../data/heroes.js';
import { MODES, WORLDS } from '../data/worlds.js';
import { BOSSES } from '../data/enemies.js';

const anneau = html`<span class="an"><span class="an-d"><i></i></span><span class="an-g"><i></i></span></span>`;
const bouton = (k, nom) => html`<button class="hb hb-${k}" data-h="${k}" aria-label="${nom}"><span class="hb-halo"></span><span class="hb-rond">${anneau}<span class="hb-ic"></span><b class="hb-n"></b></span><small>${nom}</small></button>`;
const FIN = { boss: null, siege: 'mode:siege', poursuite: 'mode:poursuite', duel: 'mode:duel' };
const BRAVO = ['Bon choix !', 'Bien vu !'];

export function creerHud(el, ui) {
  let S = null, N = null, R = null, ne = 0; // sim, noeuds, valeurs déjà affichées
  let tampon = 0, msgAnim = null, msgPrio = 0, avis = null, serie = 0, laisse = 0, premiere = false, tHorde = -1e9, tApp = 0, prise = false; // prise : la forteresse ou le boss vient de tomber
  const A = { n: 0, nom: '', genre: '' }; // l'adversaire du moment : nombre à battre, nom, genre (armee | boss | etape)

  function construire(sim) {
    const lv = sim.level || {}, m = MODES[lv.mode || sim.mode], L = lv.length || 1, sur = String(lv.id || '').startsWith('defi-') ? 'Défi du jour' : `${lv.id || ''}, ${WORLDS[(lv.world || 1) - 1]?.nom || ''}`;
    const reperes = lv.infini ? [] : (lv.entities || []).filter((e) => e.z > 0 && e.z < L * 0.97), pose = (e) => `left:${(e.z / L * 100).toFixed(1)}%`;
    adversaire(sim);
    el.innerHTML = String(html`<div class="hv"></div>
      <div class="h-haut"><button class="btn-ic" data-h="pause" aria-label="Pause">${ic('pause')}</button>
        ${lv.infini ? html`<div class="h-etapes">${ic('mode:infini')}<b></b></div>` : html`<div class="h-prog"><div class="h-rail"><i class="h-plein"></i></div>
          ${reperes.filter((e) => e.k === 'altar' || (e.k === 'bar' && !e.final)).map((e) => html`<span class="h-repere" style="${pose(e)}">${ic(e.k === 'altar' ? 'autel' : 'mode:siege')}</span>`)}
          ${reperes.filter((e) => e.k === 'fork').map((e) => html`<i class="h-choix" style="${pose(e)}"></i>`)}
          <div class="h-tete"><span>${ic('armee')}</span></div><span class="h-fin">${ic(lv.boss ? 'boss:' + lv.boss : FIN[lv.mode] || 'arrivee')}</span></div>`}
        <div class="h-or">${ic('or')}<b>0</b></div></div>
      <div class="h-face"><div class="hf-cadre"><i class="hf-vie"></i><i class="hf-bleu"></i></div>
        <div class="hf-nous"><small>Vous</small><b></b></div><div class="hf-eux"><small></small><b></b></div>
        <div class="hf-axe"><span class="hf-signe"><b></b><span class="hf-tete">${lv.boss ? ic('boss:' + lv.boss) : ''}</span></span></div>
        <span class="hf-ecu" hidden>${ic('bouclier')}<b></b></span><b class="hf-delta"></b></div>
      <div class="h-msg" aria-live="polite"><span></span><b></b><small></small></div>
      <div class="h-avis" aria-live="polite" hidden>${ic('conseil')}<span></span></div>
      <div class="h-intro" hidden>${lv.infini ? '' : html`<small>${sur}</small>`}<b>${lv.nom || ''}</b><span>${lv.infini ? 'Allez le plus loin possible' : html`${m ? html`${ic('mode:' + (lv.mode || sim.mode))}${m.nom}` : ''}<em>${nb(A.n)} à battre</em>`}</span></div>
      <div class="h-main" hidden>${ic('main')}</div>
      <div class="h-bas"><div>${bouton('arme', 'Arme')}</div><div>${bouton('pouvoir', POWERS[sim.power?.id]?.nom || 'Pouvoir')}${bouton('ult', 'Ultime')}</div></div>`);
    const $ = (s) => el.querySelector(s), hb = (k) => { const b = $('.hb-' + k); return { b, rond: b.querySelector('.hb-rond'), ic: b.querySelector('.hb-ic'), n: b.querySelector('.hb-n'), d: b.querySelector('.an-d i'), g: b.querySelector('.an-g i') }; };
    N = { hv: $('.hv'), plein: $('.h-plein'), tete: $('.h-tete'), etapes: $('.h-etapes b'), choix: [...el.querySelectorAll('.h-choix')], or: $('.h-or b'), orIc: $('.h-or .ic'),
      face: $('.h-face'), bleu: $('.hf-bleu'), vie: $('.hf-vie'), axe: $('.hf-axe'), signe: $('.hf-signe'), signeT: $('.hf-signe b'), nous: $('.hf-nous b'), eux: $('.hf-eux b'), euxT: $('.hf-eux small'), euxB: $('.hf-eux'), ecu: $('.hf-ecu'), ecuT: $('.hf-ecu b'), delta: $('.hf-delta'),
      msg: $('.h-msg'), msgI: $('.h-msg span'), msgT: $('.h-msg b'), msgS: $('.h-msg small'), avis: $('.h-avis'), avisT: $('.h-avis span'), intro: $('.h-intro'), main: $('.h-main'),
      arme: hb('arme'), pouvoir: hb('pouvoir'), ult: hb('ult') };
    N.pouvoir.ic.innerHTML = String(ic('pouvoir:' + (sim.power?.id || 'grenade')));
    N.ult.ic.innerHTML = String(ic('ult:' + (sim.ult?.id || HEROES.azur.ult.id)));
    R = {};
  }
  // Écritures conditionnelles : `k` identifie la valeur affichée.
  const txt = (k, n, v) => { if (R[k] !== v) { R[k] = v; n.textContent = v; } };
  const tr = (k, n, v) => { if (R[k] !== v) { R[k] = v; n.style.transform = v; } };
  const cl = (k, n, c, v) => { if (R[k] !== v) { R[k] = v; n.classList.toggle(c, v); } };
  const vu = (k, n, v) => { if (R[k] !== v) { R[k] = v; n.hidden = !v; } };
  const tour = (k, h, x) => { const a = Math.round(borne(x, 0, 1) * 120) * 3; if (R[k] === a) return; R[k] = a; h.d.style.transform = `rotate(${-135 + Math.min(180, a)}deg)`; h.g.style.transform = `rotate(${45 + Math.max(0, a - 180)}deg)`; };
  const pop = (n, s = 1.25, ms = 180) => { if (!ui.reduit()) n.animate([{ transform: 'scale(1)' }, { transform: `scale(${s})` }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' }); };

  // ---------------------------------------------------------------- le nombre à battre
  function adversaire(sim) {
    const B = sim.boss, C = sim.chaser, F = sim.finaleG; A.genre = 'armee'; for (const e of sim.events) if (e.e === 'barricade' ? e.final : e.e === 'bossmort' && sim.mode === 'boss') prise = true; // avant onEvents : sinon le nombre plein reparaît une image
    if (B ? B.on : prise && sim.mode === 'boss') { A.genre = 'boss'; A.n = B ? B.n : 0; A.nom = nomBoss(sim); } // il garde sa place, à zéro, pendant sa chute
    else if (sim.level.infini) { let z = 1e9, n = 0; for (const g of sim.groups.values()) if (g.color === 'rouge' && !g.passe && g.n && Math.abs(g.x) < 1 && g.z < z) { z = g.z; n = g.n; } if (n) { A.n = n; A.nom = 'Devant vous'; } else A.genre = 'etape'; }
    else if (C) { A.n = C.n; A.nom = `La horde, à ${Math.max(0, Math.round(C.room))} m`; }
    else if (F) { A.n = F.n; A.nom = sim.mode === 'duel' ? 'Armée rouge' : sim.mode === 'poursuite' ? 'La horde' : 'Dernière armée'; }
    else if (sim.rival) { A.n = sim.rival.n; A.nom = 'Armée rouge'; }
    else if (sim.mode === 'siege') { A.n = prise || sim.phase === 'gagne' ? 0 : sim.finale; for (const b of sim.barricades) if (b.final && !b.dead) A.n = b.n; A.nom = 'Garnison'; }
    else { A.n = sim.mode === 'boss' && sim.phase === 'gagne' ? 0 : sim.finale; A.nom = sim.mode === 'boss' ? nomBoss(sim) : 'Dernière armée'; }
  }
  const nomBoss = (sim) => (sim.boss?.mini !== false && sim.level.bossName) || BOSSES[sim.level.boss]?.nom || 'Boss';
  function face(sim) {
    adversaire(sim); const q = sim.squad, n = q.count, boss = A.genre === 'boss', etape = A.genre === 'etape', x = A.n;
    if (R.genre !== A.genre) { R.genre = A.genre; N.face.className = 'h-face ' + A.genre; R.etat = null; if (boss && !ui.reduit()) N.signe.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.25)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' }); }
    if (R.nous !== n) { if (n > R.nous * 1.08 && performance.now() - tApp > 220) { tApp = performance.now(); pop(N.nous, 1.22, 220); } R.nous = n; N.nous.textContent = nb(n); }
    if (etape) return;
    txt('eux', N.eux, nb(x)); txt('euxT', N.euxT, A.nom);
    const part = boss ? (n >= 1000 ? 0.34 : 0.27) : borne(Math.round((n / Math.max(1, n + x)) * 50) / 50, 0.32, 0.58); tr('part', N.bleu, `translateX(${Math.round((part - 1) * 100)}%)`); tr('axe', N.axe, `translateX(${Math.round(part * 100)}%)`);
    if (boss) tr('vie', N.vie, `scaleX(${(1 - (1 - part) * (1 - borne(Math.round(x / (sim.boss?.n0 || 1) * 150) / 150, 0, 1))).toFixed(3)})`); else tr('vie', N.vie, 'none');
    // devant : votre effectif dépasse le nombre ; proche : vos tirs suffiraient à combler l'écart (même calcul que le moteur)
    if (R.nx !== n * 4096 + x) {
      R.nx = n * 4096 + x; const etat = n > x ? 'devant' : !boss && n > 0 && sim.phase === 'run' && sim.prevoir([{ k: sim.mode === 'siege' ? 'b' : 'r', v: x, f: 0.9 }]) > 0 ? 'proche' : 'derriere';
      if (R.etat !== etat) { const avant = R.etat; R.etat = etat; N.signeT.textContent = etat === 'devant' ? '>' : '<'; for (const e of ['devant', 'proche', 'derriere']) N.face.classList.toggle(e, e === etat); if (avant) pop(N.signe, etat === 'devant' ? 1.7 : 1.3, etat === 'devant' ? 420 : 200); if (etat === 'devant' && avant && !ui.reduit()) N.nous.parentNode.animate([{ transform: 'none' }, { transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }
    }
    cl('danger', N.face, 'danger', !!sim.chaser && sim.chaser.room < 5);
  }
  function monterRouge(d) { // en duel : l'armée rouge prend ce que vous avez laissé
    laisse = d; if (!d) return; pop(N.eux, 1.55, 420); N.delta.textContent = (d > 0 ? '+' : '−') + nb(Math.abs(d)); N.delta.className = 'hf-delta' + (d < 0 ? ' moins' : '');
    N.delta.animate(ui.reduit() ? [{ opacity: 1 }, { opacity: 1, offset: 0.95 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translateY(16px) scale(.6)' }, { opacity: 1, transform: 'scale(1.15)', offset: 0.14 }, { opacity: 1, transform: 'none', offset: 0.24 }, { opacity: 1, transform: 'none', offset: 0.8 }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 1500, easing: 'ease-out' });
  }

  // ---------------------------------------------------------------- un seul message à la fois, jamais là où se lisent les portes : derrière la troupe pendant la course, en haut seulement quand il n'y a plus rien à choisir (volte-face, boss, victoire)
  function annonce(t, sous = '', { cls = '', ms = 1100, prio = 1, icone = '' } = {}) {
    if (!N || (msgAnim && msgPrio > prio)) return;
    msgAnim?.cancel(); msgPrio = prio; N.msg.className = `h-msg ${cls}${prio < 3 ? ' bas' : ''}`; N.msgI.innerHTML = icone ? String(ic(icone)) : ''; N.msgT.textContent = t.replace(/ ([!?:])/g, '\u00a0$1'); N.msgS.textContent = sous.replace(/ ([!?:%])/g, '\u00a0$1');
    msgAnim = N.msg.animate(ui.reduit() ? [{ opacity: 1 }, { opacity: 1, offset: 0.95 }, { opacity: 0 }]
      : [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(.95)', offset: 0.1 }, { opacity: 1, transform: 'scale(1)', offset: 0.16 }, { opacity: 1, transform: 'scale(1)', offset: 0.86 }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: ms, easing: 'ease-out' });
    const a = msgAnim; a.onfinish = () => { if (msgAnim === a) { msgAnim = null; msgPrio = 0; } };
  }
  // Conseil : posé derrière la troupe (en haut tant que la main du premier geste occupe le bas), il attend que la place soit libre, s'efface devant une annonce, puis reprend. Le temps de lecture ne court que lorsqu'il est visible.
  function conseil(t) { if (N) avis = { t: String(t).replace(/ ([!?:%])/g, '\u00a0$1'), reste: 1.6 + String(t).length * 0.036 }; }
  function suivreAvis(dt) {
    const v = !!avis && !msgAnim && N.intro.hidden; if (v) { txt('avis', N.avisT, avis.t); avis.reste -= dt; } vu('avisV', N.avis, v); cl('avisB', N.avis, 'bas', N.main.hidden); if (avis && avis.reste <= 0) { avis = null; vu('avisV', N.avis, false); }
  }
  function bilan(ev) { // retour sur l'embranchement que l'on quitte ; rien quand les deux voies se valaient
    const pt = N.choix[ev.total - 1]; if (pt) { pt.classList.add(ev.egal ? 'egal' : ev.bon ? 'bon' : 'rate'); if (ev.bon && !ev.egal) pop(pt, 1.9, 320); }
    if (premiere && ev.total === 3) { conseil(A.n > S.squad.count ? 'En haut, le nombre à battre : dépassez-le avant la fin' : 'En haut, le nombre à battre : gardez l’avance jusqu’à la fin'); if (!ui.reduit()) N.face.animate([{ transform: 'none' }, { transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 520, iterations: 4, delay: 1300, easing: 'ease-in-out' }); }
    if (ev.egal || ev.nous < 5 || (S.chaser && ev.bon)) return; const plus = Math.round(ev.est - ev.autre);
    if (ev.bon) { serie++; annonce(serie > 2 ? `${serie} d’affilée !` : BRAVO[serie - 1], plus > 0 ? `${pl(plus, 'soldat')} de mieux que l’autre côté` : laisse < 0 ? 'L’armée rouge y perd des soldats' : '', { cls: serie > 2 ? 'or' : 'vert', ms: serie > 2 ? 1500 : 1250 }); return; }
    serie = 0; annonce(plus < 0 ? `L’autre côté menait à ${nb(ev.autre)}` : laisse > 0 ? `${pl(laisse, 'soldat')} laissés à l’armée rouge` : 'L’autre côté valait mieux', '', { cls: 'sobre', ms: 1700 });
  }

  function show(sim) {
    S = sim; prise = false; tampon = 0; msgAnim = null; msgPrio = 0; avis = null; serie = 0; laisse = 0; tHorde = -1e9; premiere = !ui.save.s.stats.runs;
    construire(sim); ne = performance.now(); el.hidden = false; update(sim, 0);
    if (sim.phase === 'intro' || !(sim.time > 1)) { N.intro.hidden = false; const n = N.intro; n.animate(ui.reduit() ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 1500, easing: 'ease-out', fill: 'forwards' }).onfinish = () => { n.hidden = true; }; }
  }
  function hide() { el.hidden = true; el.replaceChildren(); N = null; S = null; R = null; }

  function update(sim, dt) {
    if (!N || !sim) return; // masqué : main.js peut continuer d'appeler update derrière l'écran de résultat
    if (sim !== S) { show(sim); return; }
    if (N.plein) { const p = Math.round(borne(sim.progress || 0, 0, 1) * 500) / 500; if (R.prog !== p) { R.prog = p; N.plein.style.transform = `scaleX(${p})`; N.tete.style.transform = `translateX(${p * 100}%)`; } } else txt('etapes', N.etapes, `Étape ${nb(sim.stats.choix + 1)}`);
    txt('or', N.or, court(sim.stats.gold || 0)); face(sim); suivreAvis(dt);
    const q = sim.squad, ecu = Math.ceil(q.shield || 0); vu('ecuV', N.ecu, ecu > 0); if (ecu) txt('ecu', N.ecuT, nb(ecu));
    // boutons
    const w = q.weapons || [], cur = q.cur || 0, kw = (w[cur]?.id || '') + '|' + (w[1 - cur]?.id || ''); if (R.kw !== kw) { R.kw = kw; const a = w[cur]?.id, z = w[1 - cur]?.id; N.arme.ic.innerHTML = String(html`${ic(a ? 'arme:' + a : 'arme')}${z ? html`<span class="hb-alt">${ic('arme:' + z)}</span>` : ''}`); cl('armeOff', N.arme.b, 'off', !z); }
    const pw = sim.power, cd = Math.max(0, pw.cd || 0); tour('pwA', N.pouvoir, pw.cdMax ? 1 - cd / pw.cdMax : 1); txt('pwN', N.pouvoir.n, cd > 0 ? String(Math.ceil(cd)) : ''); cl('pwR', N.pouvoir.b, 'pret', cd <= 0); cl('pwE', N.pouvoir.b, 'actif', pw.active > 0);
    const u = sim.ult, uc = u.charge || 0; tour('uA', N.ult, u.active > 0 ? 1 : uc / 100); cl('uR', N.ult.b, 'pret', uc >= 100 && !(u.active > 0)); cl('uE', N.ult.b, 'actif', u.active > 0); txt('uN', N.ult.n, uc >= 100 || u.active > 0 ? '' : Math.floor(uc / 5) * 5 + '\u00a0%');
    // vignette rouge des pertes
    if (tampon > 0) tampon = Math.max(0, tampon - dt * 1.7);
    const v = Math.ceil(tampon * 14) / 14; if (R.hv !== v) { R.hv = v; N.hv.style.opacity = v * 0.5; N.hv.style.visibility = v ? 'visible' : 'hidden'; }
    vu('main', N.main, premiere && sim.stats.choix === 0 && (sim.phase === 'intro' || sim.phase === 'run')); // première partie : la main montre le geste jusqu'au premier choix
  }

  const POIDS = { porte: 0, baril: 0, melee: 0.45, tir: 1, piege: 1.5, boss: 1.5 }; // un choc coûte toujours des soldats : seule une perte évitable rougit l'écran
  function onEvents(events, sim) {
    if (!N) return;
    for (const ev of events) switch (ev.e) {
      case 'perte': tampon = Math.min(1, tampon + (POIDS[ev.cause] ?? 1) * (0.06 + 1.2 * (ev.n || 1) / Math.max(12, sim.squad.count))); break;
      case 'or': { const t = performance.now(); if (!(t - R.orT < 140)) { R.orT = t; pop(N.orIc); } break; }
      case 'choix': laisse = 0; break;
      case 'rival': monterRouge(ev.d); break;
      case 'bilan': bilan(ev); break;
      case 'chasse': if (ev.n) annonce('La horde vous mord !', `${pl(ev.n, 'soldat')} de moins`, { cls: 'rouge', ms: 1300, prio: 2 }); else if (performance.now() - tHorde > 9000) { tHorde = performance.now(); annonce('La horde vous rattrape !', '', { cls: 'rouge', ms: 1300, prio: 2 }); } break;
      case 'ruee': if (!sim.squad.turned) annonce('Ils chargent !', `${nb(ev.n)} contre ${nb(sim.squad.count)}`, { cls: 'rouge', ms: 1300, prio: 2 }); break;
      case 'volteface': annonce('Volte-face !', `${nb(ev.n)} ennemis vous foncent dessus`, { cls: 'rouge', ms: 1700, prio: 3 }); break;
      case 'bossarrive': annonce(nomBoss(sim), `${nb(sim.boss.n)} à abattre`, { cls: 'rouge', ms: 1200, prio: 3 }); break;
      case 'bossrecul': annonce('Il recule !', `Encore ${nb(ev.n)} à abattre`, { cls: 'or', ms: 1200, prio: 2 }); break;
      case 'bossphase': annonce(ev.n >= 3 ? 'Il enrage !' : 'Il accélère !', '', { cls: 'rouge', ms: 1000, prio: 2 }); break;
      case 'bossmort': if (sim.mode === 'boss') prise = true; annonce('Boss vaincu !', '', { cls: 'or', ms: 1600, prio: 3 }); break;
      case 'barricade': if (ev.final) prise = true; annonce(ev.final ? 'Forteresse prise !' : 'Brèche ouverte !', '', { cls: 'or', prio: 2 }); break;
      case 'combo': annonce(`${nb(ev.n)} rouges abattus !`, '', { cls: 'or', ms: 1000 }); break;
      case 'gagne': if (sim.mode !== 'boss') annonce('Victoire !', `${pl(sim.squad.count, 'soldat')} debout`, { cls: 'or', ms: 1900, prio: 4 }); break;
      case 'arme': { const w = WEAPONS[ev.id]; if (w && !sim.chaser) annonce(w.nom, `Nouvelle arme, niveau ${ev.lvl}`, { cls: 'objet', icone: 'arme:' + ev.id, ms: 1500 }); pop(N.arme.rond); break; }
      case 'swap': pop(N.arme.rond, 1.14); break;
      case 'pouvoir': pop(N.pouvoir.rond, 1.14); break;
      case 'ultime': annonce(HEROES[sim.squad.heroId]?.ult.nom || 'Ultime', '', { cls: 'or', ms: 1000, prio: 2 }); break;
      case 'ultpret': pop(N.ult.rond, 1.3, 300); break;
      case 'bouclierbrise': if (!ev.ennemi) pop(N.nous, 0.8); break;
      case 'reveil': if (ev.n) annonce(`+${nb(ev.n)}`, 'morts relevés', { cls: 'vert' }); break;
      default:
    }
  }

  // Commandes : au contact du doigt, sans attendre le clic, et sans déplacer la troupe.
  const AGIR = { arme: () => ui.app.cmd.swap(), pouvoir: () => ui.app.cmd.power(), ult: () => ui.app.cmd.ult() };
  const agir = (k, b) => {
    if (k === 'pause') { ui.son('tap'); ui.app.pause(); return; }
    AGIR[k]?.(); if (!ui.reduit()) b.querySelector('.hb-rond').animate([{ transform: 'scale(.88)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
  };
  el.addEventListener('pointerdown', (ev) => { const b = ev.target.closest('[data-h]'); if (!b) return; ev.stopPropagation(); if (b.dataset.h !== 'pause') { ev.preventDefault(); if (ev.timeStamp - ne > 350) agir(b.dataset.h, b); } });
  el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-h]'); if (b && (b.dataset.h === 'pause' || ev.detail === 0)) agir(b.dataset.h, b); });
  el.addEventListener('pointerup', (ev) => { const b = ev.pointerType !== 'mouse' && ev.target.closest('[data-h=pause]'); if (b) agir('pause', b); }); // pas de clic quand un autre doigt est posé
  for (const t of ['touchstart', 'touchmove']) el.addEventListener(t, (ev) => { if (ev.target.closest('[data-h]')) ev.stopPropagation(); }, { passive: true });

  return { show, update, onEvents, hide, conseil, sim: () => S };
}
