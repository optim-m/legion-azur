// Polyphonie bornée des effets : 24 voix audibles + quelques voix de réserve pour laisser mourir proprement celles qu'on vole.
// Chaque famille (tirs, impacts, morts…) a en plus son propre plafond : une armée de mille soldats ne prend jamais toutes les voix.
const MAX = 24, RESERVE = 6;

export class Voix {
  /** bus : sorties possibles [sec, réverbéré, combat]. */
  constructor(ctx, bus) {
    this.ctx = ctx; this.bus = bus; this.liste = [];
    for (let i = 0; i < MAX + RESERVE; i++) {
      const g = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; g.gain.value = 0; if (pan) g.connect(pan);
      this.liste.push({ g, pan, sortie: pan || g, vers: -1, s: null, debut: 0, fin: 0, p: 0, fam: null, vol: false, n: 0 });
    }
  }
  /** Joue un tampon. fam, plafond : famille du son et nombre de voix qu'elle peut occuper. Rend la voix, ou null si tout est pris par des sons plus importants. */
  jouer(S, t, vol, taux, pan, prio, bus = 0, fam = null, plafond = MAX) {
    const L = this.liste; let libre = null, victime = null, n = 0, nf = 0;
    for (const v of L) {
      if (v.fin <= t) { if (!libre) libre = v; continue; }
      if (v.vol) continue; n++; if (fam && v.fam === fam) nf++;
      if (!victime || v.p < victime.p || (v.p === victime.p && v.debut < victime.debut)) victime = v;
    }
    if (nf >= plafond) return null;
    if (n >= MAX) { if (victime.p > prio || !libre) return null; this.couper(victime, t); }
    if (!libre) return null;
    const v = libre; if (++v.n > 90) this.renouveler(v);
    if (v.vers !== bus) { if (v.vers >= 0) v.sortie.disconnect(); v.sortie.connect(this.bus[bus]); v.vers = bus; }
    const s = this.ctx.createBufferSource(); s.buffer = S.buf; s.playbackRate.value = taux; s.connect(v.g);
    v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(vol, t); if (v.pan) v.pan.pan.setValueAtTime(pan, t);
    s.start(t); v.s = s; v.debut = t; v.fin = t + S.dur / taux; v.p = prio; v.fam = fam; v.vol = false; return v;
  }
  /** Noeuds remplacés de temps en temps : la liste d'automatisations d'un AudioParam ne grossit jamais sans fin (Safari). */
  renouveler(v) { v.n = 0; v.g.disconnect(); if (v.pan) v.pan.disconnect(); v.g = this.ctx.createGain(); v.pan = v.pan && this.ctx.createStereoPanner(); if (v.pan) v.g.connect(v.pan); v.sortie = v.pan || v.g; v.vers = -1; }
  /** Fondu très court puis arrêt : pas de clic. */
  couper(v, t, tau = 0.006) { if (!v.s || v.fin <= t) return; v.g.gain.setTargetAtTime(0, t, tau); try { v.s.stop(t + tau * 6); } catch { /* déjà finie */ } v.fin = t + tau * 6; v.vol = true; }
  toutCouper(t) { for (const v of this.liste) this.couper(v, t, 0.02); }
  actives(t, fam) { let n = 0; for (const v of this.liste) if (v.fin > t && !v.vol && v.debut <= t && (!fam || v.fam === fam)) n++; return n; }
}

/** Son continu (flammes, rayon, mêlée, pas) : boucle entretenue, qui s'éteint seule « tenue » secondes après le dernier entretien, sans aide du fil principal. */
export class Continu {
  constructor(ctx, bus, { pas = 0.1, tenue = 0.26, montee = 0.035, chute = 0.07 } = {}) { this.ctx = ctx; this.bus = bus; this.pas = pas; this.tenue = tenue; this.montee = montee; this.chute = chute; this.g = null; this.s = null; this.vu = 0; this.prec = -1; }
  tenir(S, t, vol, taux = 1) {
    if (!this.s) { this.g = this.ctx.createGain(); this.g.gain.value = 0; this.g.connect(this.bus); const s = this.ctx.createBufferSource(); s.buffer = S.buf; s.loop = true; s.loopStart = S.ls; s.loopEnd = S.le; s.playbackRate.value = taux; s.connect(this.g); s.start(t); this.s = s; this.prec = -1; }
    if (this.prec >= 0 && t - this.prec < this.pas) return; this.prec = t; this.vu = t;
    const g = this.g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(vol, t, this.montee); g.setTargetAtTime(0, t + this.tenue, this.chute); this.s.playbackRate.setTargetAtTime(taux, t, 0.08);
  }
  veiller(t) { if (this.s && t - this.vu > this.tenue + this.chute * 7) this.arreter(t); }
  arreter(t, tau = 0.02) { if (!this.s) return; const g = this.g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, tau); try { this.s.stop(t + tau * 7); } catch { /* déjà finie */ } this.s = null; }
}
