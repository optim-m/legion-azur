// HUD de jeu. update() est appelé à chaque image : le DOM n'est touché que si la valeur affichée change,
// aucune mesure de mise en page, animations en transform / opacity (Web Animations) seulement.
import { html, ic, nb, court, borne } from './util.js';
import { WEAPONS } from '../data/weapons.js';
import { HEROES, POWERS } from '../data/heroes.js';
import { MODES, WORLDS } from '../data/worlds.js';
import { BOSSES } from '../data/enemies.js';
import { RELICS } from '../data/relics.js';

const anneau = html`<span class="an"><span class="an-d"><i></i></span><span class="an-g"><i></i></span></span>`;
const bouton = (k, nom) => html`<button class="hb hb-${k}" data-h="${k}" aria-label="${nom}"><span class="hb-halo"></span><span class="hb-rond">${anneau}<span class="hb-ic"></span><b class="hb-n"></b></span><small>${nom}</small></button>`;

export function creerHud(el, ui) {
  let S = null, N = null, R = null, ne = 0, nForme = 0, tHorde = -1e9; // sim, noeuds, valeurs déjà affichées
  let tampon = 0, comboMax = 1, msgAnim = null, msgPrio = 0, introT = 0, etape = 0;

  function construire(sim) {
    const lv = sim.level || {}, boss = !!lv.boss, m = MODES[lv.mode || sim.mode];
    el.innerHTML = String(html`<div class="hv"></div>
      <div class="h-haut"><button class="btn-ic" data-h="pause" aria-label="Pause">${ic('pause')}</button>
        <div class="h-prog"><div class="h-rail"><i class="h-plein"></i></div><div class="h-jalons"></div><div class="h-tete"><span>${ic('armee')}</span></div><span class="h-fin">${ic(boss ? 'boss:' + lv.boss : 'arrivee')}</span></div>
        <div class="h-or">${ic('or')}<b>0</b></div></div>
      <div class="h-boss" hidden><span class="h-boss-ic"></span><div><b class="h-boss-n"></b><div class="h-boss-b"><i class="h-boss-r"></i><i class="h-boss-p"></i><em style="left:55%"></em><em style="left:25%"></em><span class="h-boss-v"></span></div></div></div>
      <div class="h-rang"><div class="h-infos"><span class="h-info vague" hidden>${ic('vague')}<b></b></span><span class="h-info chasse" hidden>${ic('fam:leger')}<b></b></span><span class="h-info ecu" hidden>${ic('bouclier')}<b></b></span></div>
        <div class="h-combo" hidden><b></b><small>d’affilée</small><span class="h-combo-b"><i></i></span></div></div>
      <div class="h-notes"></div><div class="h-msg" aria-live="polite"><b></b><small></small></div>
      <div class="h-intro" hidden><small>${lv.id === 'infini' ? 'Mode Infini' : String(lv.id || '').startsWith('defi-') ? 'Défi du jour' : `${lv.id || ''}, ${WORLDS[(lv.world || 1) - 1]?.nom || ''}`}</small><b>${lv.nom || ''}</b><span>${m ? html`${ic('mode:' + (lv.mode || sim.mode))}${m.nom}` : ''}</span></div>
      <div class="h-aide" hidden><span class="h-aide-m">${ic('main')}</span><b></b></div>
      <div class="h-bas"><div>${bouton('forme', 'Formation')}${bouton('arme', 'Arme')}</div><div>${bouton('pouvoir', POWERS[sim.power?.id]?.nom || 'Pouvoir')}${bouton('ult', 'Ultime')}</div></div>`);
    const $ = (s) => el.querySelector(s), hb = (k) => { const b = $('.hb-' + k); return { b, rond: b.querySelector('.hb-rond'), ic: b.querySelector('.hb-ic'), n: b.querySelector('.hb-n'), d: b.querySelector('.an-d i'), g: b.querySelector('.an-g i') }; };
    N = { hv: $('.hv'), plein: $('.h-plein'), tete: $('.h-tete'), jalons: $('.h-jalons'), or: $('.h-or b'), orIc: $('.h-or .ic'), boss: $('.h-boss'), bossIc: $('.h-boss-ic'), bossN: $('.h-boss-n'), bossP: $('.h-boss-p'), bossR: $('.h-boss-r'), bossV: $('.h-boss-v'),
      vague: $('.vague'), chasse: $('.chasse'), ecu: $('.ecu'), combo: $('.h-combo'), comboN: $('.h-combo b'), comboB: $('.h-combo-b i'), notes: $('.h-notes'), msg: $('.h-msg'), msgT: $('.h-msg b'), msgS: $('.h-msg small'), intro: $('.h-intro'), aide: $('.h-aide'), aideT: $('.h-aide b'),
      forme: hb('forme'), arme: hb('arme'), pouvoir: hb('pouvoir'), ult: hb('ult') };
    N.pouvoir.ic.innerHTML = String(ic('pouvoir:' + (sim.power?.id || 'grenade')));
    N.ult.ic.innerHTML = String(ic('ult:' + (sim.ult?.id || HEROES.azur.ult.id)));
    R = { alt: '' };
  }
  // Écritures conditionnelles : `k` identifie la valeur affichée.
  const txt = (k, n, v) => { if (R[k] !== v) { R[k] = v; n.textContent = v; } };
  const tr = (k, n, v) => { if (R[k] !== v) { R[k] = v; n.style.transform = v; } };
  const cl = (k, n, c, v) => { if (R[k] !== v) { R[k] = v; n.classList.toggle(c, v); } };
  const vu = (k, n, v) => { if (R[k] !== v) { R[k] = v; n.hidden = !v; } };
  const tour = (k, h, x) => { const a = Math.round(borne(x, 0, 1) * 120) * 3; if (R[k] === a) return; R[k] = a; h.d.style.transform = `rotate(${-135 + Math.min(180, a)}deg)`; h.g.style.transform = `rotate(${45 + Math.max(0, a - 180)}deg)`; };
  const pop = (n, s = 1.25, ms = 180) => { if (!ui.reduit()) n.animate([{ transform: 'scale(1)' }, { transform: `scale(${s})` }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' }); };

  function jalons(sim) {
    const L = sim.level?.length || 0, piste = !['defense', 'arene'].includes(sim.mode); if (!L || !piste) return;
    let c = ''; for (const a of sim.altars || []) c += a.dead ? '1' : '0'; c += '|'; for (const b of sim.barricades || []) c += b.dead ? '1' : '0';
    if (R.alt === c) return; R.alt = c;
    N.jalons.innerHTML = String(html`${[...(sim.altars || []).map((a) => [a, 'autel']), ...(sim.barricades || []).filter((b) => !b.final).map((b) => [b, 'mode:siege'])].filter(([a]) => a.z > 0 && a.z < L * 0.97).map(([a, i]) => html`<span class="${a.dead ? 'passe' : ''}" style="left:${(a.z / L * 100).toFixed(1)}%">${ic(i)}</span>`)}`);
  }

  // Grand message central ; une annonce importante n'est pas remplacée par une mineure.
  function annonce(t, sous = '', { cls = '', ms = 1100, prio = 1 } = {}) {
    if (!N || (msgAnim && msgPrio > prio)) return;
    msgAnim?.cancel(); msgPrio = prio; N.msg.className = 'h-msg ' + cls; N.msgT.textContent = t.replace(/ ([!?:])/g, '\u00a0$1'); N.msgS.textContent = sous;
    msgAnim = N.msg.animate(ui.reduit() ? [{ opacity: 1 }, { opacity: 1, offset: 0.95 }, { opacity: 0 }]
      : [{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'scale(.94)', offset: 0.12 }, { opacity: 1, transform: 'scale(1)', offset: 0.18 }, { opacity: 1, transform: 'scale(1)', offset: 0.82 }, { opacity: 0, transform: 'scale(1.06) translateY(-14px)' }], { duration: ms, easing: 'ease-out' });
    const a = msgAnim; a.onfinish = () => { if (msgAnim === a) { msgAnim = null; msgPrio = 0; } };
  }
  function note(icone, t, sous) { // petite pastille d'information : arme trouvée, relique…
    while (N.notes.children.length > 1) N.notes.firstChild.remove();
    const d = document.createElement('div'); d.className = 'h-note'; d.innerHTML = String(html`${ic(icone)}<span><b>${t}</b>${sous ? html`<small>${sous}</small>` : ''}</span>`); N.notes.append(d);
    d.animate(ui.reduit() ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateX(-40px)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, transform: 'none', offset: 0.9 }, { opacity: 0, transform: 'translateX(-20px)' }], { duration: 2300, easing: 'ease-out' }).onfinish = () => d.remove();
  }

  // Aide de la toute première bataille
  const AIDES = ['Glissez le pouce pour déplacer l’escouade', 'Tirez sur une porte bleue pour la faire grandir', 'Grenade prête : touchez le bouton en bas à droite'];
  function aide(sim, dt) {
    if (etape < 0) return; introT += dt;
    if (etape === 0 && introT > 1.6) { etape = 1; vu('aide', N.aide, true); txt('aideT', N.aideT, AIDES[0]); cl('aideG', N.aide, 'glisse', true); }
    else if (etape === 1 && introT > 6) { etape = 2; txt('aideT', N.aideT, AIDES[1]); cl('aideG', N.aide, 'glisse', false); }
    else if (etape === 2 && introT > 10.5 && !(sim.power?.cd > 0)) { etape = 3; txt('aideT', N.aideT, AIDES[2]); }
    else if (etape >= 2 && (introT > 14 || etape === 3 && sim.power?.cd > 0)) { etape = -1; vu('aide', N.aide, false); }
  }

  function show(sim) {
    S = sim; tampon = 0; comboMax = 1; msgAnim = null; msgPrio = 0; introT = 0; etape = ui.save.s.stats.runs ? -1 : 0;
    construire(sim); el.classList.toggle('poursuite', sim.mode === 'poursuite'); ne = performance.now(); el.hidden = false; update(sim, 0);
    if (sim.phase === 'intro' || !(sim.time > 1)) { N.intro.hidden = false; const n = N.intro; n.animate(ui.reduit() ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 1500, easing: 'ease-out', fill: 'forwards' }).onfinish = () => { n.hidden = true; }; }
  }
  function hide() { el.hidden = true; el.replaceChildren(); N = null; S = null; R = null; }

  function update(sim, dt) {
    if (!N || !sim) return; // masqué : main.js peut continuer d'appeler update derrière l'écran de résultat
    if (sim !== S) { show(sim); return; }
    // progression
    const p = Math.round(borne(sim.progress || 0, 0, 1) * 500) / 500; if (R.prog !== p) { R.prog = p; N.plein.style.transform = `scaleX(${p})`; N.tete.style.transform = `translateX(${p * 100}%)`; }
    jalons(sim);
    const st = sim.stats || {}; txt('or', N.or, court(st.gold || 0));
    // boss
    const b = sim.boss, bv = !!(b && b.hp > 0); vu('bossV', N.boss, bv);
    if (bv) {
      if (R.bossId !== b.id) { R.bossId = b.id; N.bossIc.innerHTML = String(ic('boss:' + b.id)); N.bossN.textContent = b.nom || BOSSES[b.id]?.nom || 'Boss'; }
      const k = Math.round(borne(b.hp / (b.maxHp || 1), 0, 1) * 300) / 300; if (R.bossH !== k) { R.bossH = k; N.bossP.style.transform = N.bossR.style.transform = `scaleX(${k})`; }
      txt('bossT', N.bossV, court(Math.ceil(b.hp))); cl('bossF', N.boss, 'rage', b.phase === 3);
    }
    // combo
    const co = st.combo || 0, cv = co >= 10 && st.comboT > 0; vu('coV', N.combo, cv);
    if (cv) { if (R.co !== co) { if (st.comboT > comboMax) comboMax = st.comboT; const palier = Math.floor(co / 10); if (R.coP !== palier) { R.coP = palier; pop(N.comboN); } } txt('co', N.comboN, String(co)); tr('coB', N.comboB, `scaleX(${Math.round(borne(st.comboT / comboMax, 0, 1) * 24) / 24})`); }
    // poursuite et bouclier
    const ch = sim.chaser; vu('chV', N.chasse, !!ch); if (ch) { const g = Math.max(0, Math.round(ch.gap ?? 0)); txt('chT', N.chasse.lastElementChild, `${nb(Math.round(ch.n || 0))} à ${g} m`); cl('chP', N.chasse, 'danger', g < 8); }
    const q = sim.squad || {}, sh = q.shieldMax > 0; vu('shV', N.ecu, sh); if (sh) txt('shT', N.ecu.lastElementChild, String(Math.ceil(q.shield || 0)));
    // boutons
    if (R.form !== q.form) { R.form = q.form; N.forme.ic.innerHTML = String(ic(q.form === 'serre' ? 'formeserre' : 'formelarge')); }
    const w = q.weapons || [], cur = q.cur || 0, kw = (w[cur]?.id || '') + '|' + (w[1 - cur]?.id || ''); if (R.kw !== kw) { R.kw = kw; const a = w[cur]?.id, z = w[1 - cur]?.id; N.arme.ic.innerHTML = String(html`${ic(a ? 'arme:' + a : 'arme')}${z ? html`<span class="hb-alt">${ic('arme:' + z)}</span>` : ''}`); cl('armeOff', N.arme.b, 'off', !z); }
    const pw = sim.power; if (pw) { const cd = Math.max(0, pw.cd || 0); tour('pwA', N.pouvoir, pw.cdMax ? 1 - cd / pw.cdMax : 1); txt('pwN', N.pouvoir.n, cd > 0 ? String(Math.ceil(cd)) : ''); cl('pwR', N.pouvoir.b, 'pret', cd <= 0); cl('pwE', N.pouvoir.b, 'actif', !!pw.active && pw.active !== 0); }
    const u = sim.ult; if (u) { tour('uA', N.ult, u.active > 0 ? 1 : (u.charge || 0) / 100); cl('uR', N.ult.b, 'pret', u.charge >= 100 && !(u.active > 0)); cl('uE', N.ult.b, 'actif', u.active > 0); txt('uN', N.ult.n, u.charge >= 100 || u.active > 0 ? '' : Math.floor((u.charge || 0) / 5) * 5 + '\u00a0%'); }
    // vignette rouge des pertes
    if (tampon > 0) tampon = Math.max(0, tampon - dt * 1.7);
    const v = Math.ceil(tampon * 14) / 14; if (R.hv !== v) { R.hv = v; N.hv.style.opacity = v * 0.5; N.hv.style.visibility = v ? 'visible' : 'hidden'; }
    if (sim.phase === 'run') aide(sim, dt);
  }

  function onEvents(events, sim) {
    if (!N) return;
    for (const ev of events) switch (ev.e) {
      case 'perte': if (ev.cause !== 'porte') tampon = Math.min(1, tampon + 0.12 + 1.5 * (ev.n || 1) / Math.max(12, sim.squad?.count || 12)); break;
      case 'or': { const t = performance.now(); if (!(t - R.orT < 140)) { R.orT = t; pop(N.orIc); } break; }
      case 'chasse': if (ev.gap > 1 && performance.now() - tHorde > 9000) { tHorde = performance.now(); annonce('La horde vous rattrape !', 'Évitez ce qui ralentit, tirez les barils rouges', { cls: 'rouge petit', ms: 2400, prio: 2 }); } break;
      case 'arme': { const w = WEAPONS[ev.id]; if (w) note('arme:' + ev.id, w.nom, ev.lvl ? `Niveau ${ev.lvl}` : ''); pop(N.arme.rond); break; }
      case 'relique': { const r = RELICS.find((x) => x.id === ev.id); note(r ? 'relique:' + ev.id : 'reliques', r ? r.nom : 'Relique', 'Relique trouvée'); break; }
      case 'swap': pop(N.arme.rond, 1.14); break;
      case 'forme': pop(N.forme.rond, 1.14); if (nForme++ < 8) note(ev.form === 'serre' ? 'formeserre' : 'formelarge', ev.form === 'serre' ? 'Rangs serrés' : 'Ligne large', ev.form === 'serre' ? 'Moins de place, moins de pertes' : sim.free ? '' : 'Tir 20 % plus rapide'); break;
      case 'pouvoir': pop(N.pouvoir.rond, 1.14); break;
      case 'ultime': annonce(HEROES[sim.squad?.heroId]?.ult.nom || 'Ultime', '', { cls: 'or', ms: 1000, prio: 2 }); break;
      case 'ultpret': pop(N.ult.rond, 1.3, 300); break;
      case 'vague': txt('vaT', N.vague.lastElementChild, ev.total && Number.isFinite(ev.total) ? `Vague ${ev.n}/${ev.total}` : `Vague ${ev.n}`); vu('vaV', N.vague, true); annonce(`Vague ${ev.n}${ev.total && Number.isFinite(ev.total) ? '/' + ev.total : ''}`, ev.total === ev.n ? 'La dernière !' : '', { prio: 2 }); break;
      case 'bossarrive': annonce(ev.nom || BOSSES[ev.id]?.nom || 'Boss', BOSSES[ev.id]?.tip || '', { cls: 'rouge', ms: 2400, prio: 3 }); break;
      case 'bossphase': annonce(ev.n >= 3 ? 'Il enrage !' : 'Phase ' + ev.n, '', { cls: 'rouge', prio: 2 }); break;
      case 'bossmort': annonce('Boss vaincu !', '', { cls: 'or', ms: 1600, prio: 3 }); break;
      case 'embuscade': annonce('Embuscade !', 'Meutes sur les flancs', { cls: 'rouge', ms: 1500, prio: 2 }); break;
      case 'volteface': annonce('Volte-face !', 'La horde arrive, tenez bon', { cls: 'rouge', ms: 1600, prio: 3 }); break;
      case 'combo': if (ev.n >= 200) annonce(`Série de ${ev.n} !`, '', { cls: 'or', ms: 900 }); break;
      case 'bouclierbrise': if (!ev.ennemi) annonce('Bouclier brisé', '', { cls: 'petit', ms: 700 }); break;
      case 'barricade': annonce('Brèche ouverte !', '', { cls: 'or' }); break;
      case 'reveil': if (ev.n) annonce('+' + ev.n, 'morts relevés', { cls: 'vert' }); break;
      default:
    }
  }

  // Commandes : au contact du doigt, sans attendre le clic, et sans déplacer l'escouade.
  const AGIR = { forme: () => ui.app.cmd.form(), arme: () => ui.app.cmd.swap(), pouvoir: () => ui.app.cmd.power(), ult: () => ui.app.cmd.ult() };
  const agir = (k, b) => {
    if (k === 'pause') { ui.son('tap'); ui.app.pause(); return; }
    AGIR[k]?.(); if (!ui.reduit()) b.querySelector('.hb-rond').animate([{ transform: 'scale(.88)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
  };
  el.addEventListener('pointerdown', (ev) => { const b = ev.target.closest('[data-h]'); if (!b) return; ev.stopPropagation(); if (b.dataset.h !== 'pause') { ev.preventDefault(); if (ev.timeStamp - ne > 350) agir(b.dataset.h, b); } });
  el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-h]'); if (b && (b.dataset.h === 'pause' || ev.detail === 0)) agir(b.dataset.h, b); });
  el.addEventListener('pointerup', (ev) => { const b = ev.pointerType !== 'mouse' && ev.target.closest('[data-h=pause]'); if (b) agir('pause', b); }); // pas de clic quand un autre doigt est posé
  for (const t of ['touchstart', 'touchmove']) el.addEventListener(t, (ev) => { if (ev.target.closest('[data-h]')) ev.stopPropagation(); }, { passive: true });

  return { show, update, onEvents, hide, sim: () => S };
}
