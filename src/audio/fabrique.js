// Atelier de rendu : calcule les échantillons par petites tranches (≈ 5 ms) pour ne jamais faire sauter d'images,
// les garde en cache et les convertit en AudioBuffer à la première lecture. Fonctionne avant même que l'AudioContext existe.
const TRANCHE = 5, REPOS = 14;

export class Fabrique {
  constructor({ synchrone = false } = {}) { this.sync = synchrone; this.cache = new Map(); this.file = []; this.attente = new Map(); this.minuteur = 0; this.ctx = null; this.ms = 0; this.rang = 0; }

  /** Demande un rendu. prio basse = servi d'abord. fn() rend { ch, sr, ls?, le? }. */
  demander(cle, fn, prio = 5) {
    if (this.cache.has(cle)) return;
    const deja = this.attente.get(cle);
    if (deja) { if (prio < deja.prio) { deja.prio = prio; this.trie = false; } return; }
    const t = { cle, fn, prio, rang: this.rang++ }; this.attente.set(cle, t);
    if (this.sync) { this._faire(t); return; }
    this.file.push(t); this.trie = false; this._programmer();
  }
  pret(cle) { return this.cache.has(cle); }
  /** Échantillon prêt à jouer { buf, dur, ls, le } ou null. */
  prendre(cle) {
    const e = this.cache.get(cle); if (!e) return null;
    if (!e.buf) {
      if (!this.ctx) return null;
      const b = this.ctx.createBuffer(e.ch.length, e.ch[0].length, e.sr);
      for (let c = 0; c < e.ch.length; c++) b.copyToChannel ? b.copyToChannel(e.ch[c], c) : b.getChannelData(c).set(e.ch[c]);
      e.buf = b; e.dur = b.duration; e.ch = null; // la copie brute ne sert plus
    }
    return e;
  }
  oublier(cle) { this.cache.delete(cle); }
  get enAttente() { return this.attente.size; }

  _faire(t) {
    this.attente.delete(t.cle);
    try { const s = t.fn(); this.cache.set(t.cle, { ch: s.ch, sr: s.sr, ls: s.ls || 0, le: s.le || 0, buf: null, dur: s.ch[0].length / s.sr }); }
    catch (err) { this.erreur = err; } // un son raté ne doit jamais arrêter le jeu
  }
  _programmer() { if (!this.minuteur && this.file.length) this.minuteur = setTimeout(() => this._tranche(), REPOS); }
  _tranche() {
    this.minuteur = 0;
    if (!this.trie) { this.file.sort((a, b) => b.prio - a.prio || b.rang - a.rang); this.trie = true; } // le plus urgent est en fin de liste
    const t0 = performance.now(); let dt = 0;
    do { const t = this.file.pop(); if (!t) break; this._faire(t); dt = performance.now() - t0; } while (dt < TRANCHE);
    this.ms += dt; this._programmer();
  }
}
