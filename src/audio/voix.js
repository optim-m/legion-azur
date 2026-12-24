// Polyphonie bornée des effets : 24 voix audibles + quelques voix de réserve pour laisser mourir proprement celles qu'on vole.
const MAX = 24, RESERVE = 6;

export class Voix {
  constructor(ctx, sec, mouille) {
    this.ctx = ctx; this.bus = [sec, mouille]; this.liste = [];
    for (let i = 0; i < MAX + RESERVE; i++) {
      const g = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; g.gain.value = 0; if (pan) g.connect(pan);
      this.liste.push({ g, pan, sortie: pan || g, vers: -1, s: null, debut: 0, fin: 0, p: 0, vol: false, n: 0 });
    }
  }
  /** Joue un tampon. Rend la voix, ou null si tout est pris par des sons plus importants. */
  jouer(S, t, vol, taux, pan, prio, mouille) {
    const L = this.liste; let libre = null, victime = null, n = 0;
    for (const v of L) {
      if (v.fin <= t) { if (!libre) libre = v; continue; }
      if (v.vol) continue; n++;
      if (!victime || v.p < victime.p || (v.p === victime.p && v.debut < victime.debut)) victime = v;
    }
    if (n >= MAX) { if (victime.p > prio || !libre) return null; this.couper(victime, t); }
    if (!libre) return null;
    const v = libre, b = mouille ? 1 : 0; if (++v.n > 90) this.renouveler(v);
    if (v.vers !== b) { if (v.vers >= 0) v.sortie.disconnect(); v.sortie.connect(this.bus[b]); v.vers = b; }
    const s = this.ctx.createBufferSource(); s.buffer = S.buf; s.playbackRate.value = taux; s.connect(v.g);
    v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(vol, t); if (v.pan) v.pan.pan.setValueAtTime(pan, t);
    s.start(t); v.s = s; v.debut = t; v.fin = t + S.dur / taux; v.p = prio; v.vol = false; return v;
  }
  /** Noeuds remplacés de temps en temps : la liste d'automatisations d'un AudioParam ne grossit jamais sans fin (Safari). */
  renouveler(v) { v.n = 0; v.g.disconnect(); if (v.pan) v.pan.disconnect(); v.g = this.ctx.createGain(); v.pan = v.pan && this.ctx.createStereoPanner(); if (v.pan) v.g.connect(v.pan); v.sortie = v.pan || v.g; v.vers = -1; }
  /** Fondu très court puis arrêt : pas de clic. */
  couper(v, t, tau = 0.006) { if (!v.s || v.fin <= t) return; v.g.gain.setTargetAtTime(0, t, tau); try { v.s.stop(t + tau * 6); } catch { /* déjà finie */ } v.fin = t + tau * 6; v.vol = true; }
  toutCouper(t) { for (const v of this.liste) this.couper(v, t, 0.02); }
  actives(t) { let n = 0; for (const v of this.liste) if (v.fin > t && !v.vol && v.debut <= t) n++; return n; }
}

/** Arme continue (flammes, rayon) : boucle entretenue tant que l'arme tire, qui s'éteint seule sans aide du fil principal. */
export class Continu {
  constructor(ctx, bus) { this.ctx = ctx; this.bus = bus; this.g = null; this.s = null; this.vu = 0; this.prec = -1; }
  tenir(S, t, vol, taux) {
    if (!this.s) { this.g = this.ctx.createGain(); this.g.gain.value = 0; this.g.connect(this.bus); const s = this.ctx.createBufferSource(); s.buffer = S.buf; s.loop = true; s.loopStart = S.ls; s.loopEnd = S.le; s.connect(this.g); s.start(t); this.s = s; }
    if (t - this.prec < 0.1) return; this.prec = t; this.vu = t;
    const g = this.g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(vol, t, 0.035); g.setTargetAtTime(0, t + 0.26, 0.07); this.s.playbackRate.setTargetAtTime(taux, t, 0.08);
  }
  veiller(t) { if (this.s && t - this.vu > 0.9) this.arreter(t); }
  arreter(t) { if (!this.s) return; const g = this.g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.02); try { this.s.stop(t + 0.15); } catch { /* déjà finie */ } this.s = null; this.prec = -1; }
}
