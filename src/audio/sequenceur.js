// Séquenceur : compile les partitions en événements, puis les programme à l'avance (lookahead) sur deux platines à fondu enchaîné.
// L'intensité 0..1 ouvre les couches une à une ; les mélodies n'entrent qu'en début de phrase.
import { INSTRUMENTS, PERCUS, PV } from './instruments.js';
import { PISTES } from './partitions.js';

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const mod12 = (x) => ((x % 12) + 12) % 12;
/** « c#5 » → 73 */
export function midi(s) { const m = /^([a-g])(#|b)?(-?\d)$/.exec(s); if (!m) throw new Error('note invalide : ' + s); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); }
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], dim: [0, 3, 6], 5: [0, 7] };
export function accord(s) {
  const m = /^([A-G])(#|b)?(maj7|m7|m|7|sus4|sus2|dim|5)?(?:\/([A-G])(#|b)?)?$/.exec(s); if (!m) throw new Error('accord invalide : ' + s);
  const alt = (x) => x === '#' ? 1 : x === 'b' ? -1 : 0, r = mod12(PC[m[1].toLowerCase()] + alt(m[2])), q = QUAL[m[3] || ''];
  return { r, pcs: q.map((i) => mod12(r + i)), tierce: q[1], quinte: q[2], basse: m[4] ? mod12(PC[m[4].toLowerCase()] + alt(m[5])) : r };
}
const auDessus = (pc, lo) => lo + mod12(pc - lo); // plus petite note de classe pc ≥ lo

// Couches et nombre de voix réservées à chacune
export const COUCHES = ['nappe', 'ost', 'basse', 'accents', 'perc', 'mel', 'contre', 'double'];
const VOIX = [5, 3, 2, 3, 5, 2, 2, 2];
const LIEUX = { sec: 0, centre: 1, gauche: 2, droite: 3, loin: 4 };
const REGISTRE = { cor: [46, 67], hautbois: [58, 79], violoncelles: [40, 62], trombones: [41, 62], basson: [41, 62], violons: [55, 86], clarinette: [52, 84] };

export function zone(ins, m) { const p = INSTRUMENTS[ins].pas; return 60 + Math.round((m - 60) / p) * p; }

/** Compile une piste : { mesures:[{ ev:[…] }], pas (s), npas, besoins:[clés] } */
export function compiler(id, transpo = 0) {
  const P = PISTES[id]; if (!P) return null;
  const N = P.pas, spas = P.pas === 12 && !P.temps ? 60 / P.bpm / 3 : 60 / P.bpm / 4, temps = P.pas === 12 && !P.temps ? 3 : 4;
  const besoins = new Map(), mesures = []; let graine = 1;
  for (const c of String(id) + P.nom) graine = (graine * 31 + c.charCodeAt(0)) | 0;
  const alea = () => { graine ^= graine << 13; graine ^= graine >>> 17; graine ^= graine << 5; return (graine >>> 0) / 4294967296; };
  const swing = (t) => P.swing && (t & 1) ? t + P.swing : t;
  const note = (ev, c, ins, m, t, d, v, seuil, lieu) => { // d en pas (0 = laisser sonner)
    m += transpo; const z = zone(ins, m), k = 'i:' + ins + ':' + z; besoins.set(k, [ins, z]);
    ev.push({ t: swing(t) * spas + (c === 4 ? 0 : alea() * 0.006), c, k, r: Math.pow(2, (m - z) / 12), v: v * INSTRUMENTS[ins].v * (0.94 + alea() * 0.12), d: d * spas, rel: INSTRUMENTS[ins].rel, s: seuil, l: LIEUX[lieu], g: c >= 5 });
  };
  const frappe = (ev, p, t, v, seuil, lieu, retard = 0) => { const k = 'p:' + p; besoins.set(k, [p]); ev.push({ t: swing(t) * spas + retard, c: 4, k, r: 0.985 + alea() * 0.03, v: v * (PV[p] ?? 1), d: 0, rel: 0.05, s: seuil, l: LIEUX[lieu], g: false }); };
  const acc = (s) => s.split(',').map(accord);
  let voixNappe = null, nappeTenue = []; // conduite des voix de la nappe

  P.forme.forEach(([nomS, arr], iS) => {
    const S = P.sections[nomS], accords = S.acc.trim().split(/\s+/).map(acc), barres = S.mel.split('|').map((b) => b.trim().split(/\s+/));
    if (barres.length !== accords.length) throw new Error(`${P.nom} ${nomS} : ${barres.length} mesures de mélodie pour ${accords.length} accords`);
    const suite = P.sections[P.forme[(iS + 1) % P.forme.length][0]].acc.trim().split(/\s+/).map(acc)[0][0];
    const base = mesures.length; let dern = null; // dernière note de mélodie, pour « ~ »
    const phrase = []; // notes de la section : [mesure, pas, durée, midi]
    barres.forEach((b, i) => { let t = 0; for (const tok of b) { const [n, d] = tok.split(':'), q = +d; if (n === '~') { if (dern) dern[2] += q; } else if (n === '-') dern = null; else { dern = [i, t, q, midi(n)]; phrase.push(dern); } t += q; } if (t !== N) throw new Error(`${P.nom} ${nomS} mesure ${i + 1} : ${t} pas au lieu de ${N}`); });
    accords.forEach((A, i) => {
      const ev = [], fin = i === accords.length - 1, suiv = fin ? suite : accords[i + 1][0]; mesures.push({ ev, debut: i % 4 === 0, tete: i === 0 });
      const part = N / A.length, en = (t) => A[Math.min(A.length - 1, Math.floor(t / part))];
      // --- nappe : voicings serrés, notes communes tenues
      A.forEach((a, j) => {
        const C = P.nappe, pcs = a.pcs.length > 3 ? [a.pcs[0], a.pcs[1], a.pcs[3]] : a.pcs, cand = [];
        for (let inv = 0; inv < 3; inv++) for (const oct of [0, 12]) { const x = auDessus(pcs[inv], C.lo) + oct, y = auDessus(pcs[(inv + 1) % 3], x + 1), z2 = auDessus(pcs[(inv + 2) % 3], y + 1); if (z2 <= C.lo + 21) cand.push([x, y, z2]); }
        const ref = voixNappe || [C.lo + 3, C.lo + 7, C.lo + 12]; let best = null, bs = 1e9;
        for (const c of cand) { const s = Math.abs(c[0] - ref[0]) + Math.abs(c[1] - ref[1]) + Math.abs(c[2] - ref[2]) + Math.abs(c[1] - C.lo - 8) * 0.35; if (s < bs) { bs = s; best = c; } }
        const garde = [];
        for (const m of best) {
          const lien = nappeTenue.find((x) => x.m === m && x.n < 3);
          if (lien) { lien.e.d += part * spas; lien.n++; garde.push(lien); } else { note(ev, 0, C.ins, m, j * part, part, C.v, C.seuil, C.lieu); garde.push({ m, n: 0, e: ev[ev.length - 1] }); }
        }
        nappeTenue = garde; voixNappe = best;
      });
      // --- ostinato
      const ech = (a, lo) => { const e = []; for (let m = lo; m < lo + 40 && e.length < 9; m++) if (a.pcs.includes(mod12(m))) e.push(m); return e; };
      const mo = P.ost.motifs[(arr.ost || 0) % P.ost.motifs.length];
      for (let t = 0; t < N; t++) { const ch = mo[t]; if (ch < '0' || ch > '9') continue; note(ev, 1, P.ost.ins, ech(en(t), P.ost.lo)[+ch], t, P.ost.brev || 0, P.ost.v * (t % temps === 0 ? 1 : t % 2 ? 0.68 : 0.82), P.ost.seuil, P.ost.lieu); }
      // --- basse
      const mb = P.basse.motifs[(arr.basse || 0) % P.basse.motifs.length], grave = REGISTRE[P.basse.ins] ? 40 : 36;
      for (let t = 0; t < N; t++) {
        const ch = mb[t]; if (ch === '.' || ch === '_') continue;
        const a = en(t), r0 = auDessus(a.basse, grave - 1), r1 = r0 > grave + 9 ? r0 - 12 : r0; let m = r1, L = 1; while (t + L < N && mb[t + L] === '_') L++;
        if (ch === '5') m = a.basse === a.r ? r1 + a.quinte : auDessus(a.r, r1); else if (ch === 'O') m = r1 + 12; else if (ch === '3') m = a.basse === a.r ? r1 + a.tierce : auDessus(a.pcs[1], r1);
        else if (ch === 'A') { const c = auDessus(suiv.basse, grave - 1); m = (c > grave + 9 ? c - 12 : c) + (m > c ? 2 : -1); }
        note(ev, 2, P.basse.ins, m, t, L - 0.08, P.basse.v * (t === 0 ? 1 : 0.86), P.basse.seuil, P.basse.lieu);
      }
      // --- accents
      const ca = P.accents, ma = ca.motifs[(arr.perc || 0) % ca.motifs.length]; let ka = 0;
      for (let t = 0; t < N; t++) {
        const ch = ma[t]; if (ch < '1' || ch > '9') continue; const a = en(t), v = ca.v * ch / 9;
        if (ca.ins === 'eclat') { if (a.quinte === 7) note(ev, 3, 'eclat', auDessus(a.r, ca.lo), t, 0, v, ca.seuil, ca.lieu); }
        else { const e = ech(a, ca.lo); if (ca.arpege) note(ev, 3, ca.ins, e[[0, 2, 1, 2][ka++ & 3]], t, 0, v, ca.seuil, ca.lieu); else for (let k = 0; k < (ca.accord || 1); k++) note(ev, 3, ca.ins, e[k], t, 0, v * 0.8, ca.seuil, ca.lieu); }
      }
      // --- percussions
      for (const nom in P.perc) {
        const q = P.perc[nom], m = fin && accords.length > 4 ? q.r : q.m[(arr.perc || 0) % q.m.length], lieu = nom === 'grosse' || nom === 'doum' || nom === 'caisse' ? 'sec' : nom === 'taiko' || nom === 'timbale' || nom === 'enclume' ? 'centre' : nom === 'tom' || nom === 'ka' || nom === 'bois' || nom === 'maracas' || nom === 'tole' ? 'droite' : 'gauche';
        for (let t = 0; t < N; t++) { const f = m[t]; if (f < '1' || f > '9') continue; const v = q.v * Math.pow(f / 9, 1.35); if (q.note) note(ev, 4, nom, q.note, t, 0, v, q.seuil, lieu); else frappe(ev, nom, t, v * (0.92 + alea() * 0.16), q.seuil, lieu); }
      }
      if (i === 0 && arr.perc) frappe(ev, 'cymbale', 0, 0.34, 0.5, 'loin');
      if (fin && accords.length > 4) { const L = N * spas; if (L > 1.6) frappe(ev, 'montee', 0, 0.26, 0.6, 'loin', L - 1.6); }
    });
    // --- mélodie, doublure et contre-chant
    const place = (iM, c, ins, m, t, d, v, s) => note(mesures[base + iM].ev, c, ins, m, t, d, v, s, c === 5 ? 'centre' : c === 6 ? 'gauche' : 'droite');
    const M = P.m; let pc = null;
    for (const [iM, t, d, m0] of phrase) {
      const m = m0 + 12 * (arr.oct || 0), force = (t === 0 ? 1 : t % temps === 0 ? 0.92 : 0.82) + (m - 74) * 0.004;
      place(iM, 5, arr.mel, m, t, d * 0.96, M.mel * force, M.seuilMel);
      if (arr.double) place(iM, 7, arr.double, m0 + 12 * (arr.doct ?? arr.oct ?? 0), t, d * 0.94, M.double * force, 0.72);
      if (arr.contre && P.contre && d >= 2) {
        const A = accords[iM], a = A[Math.min(A.length - 1, Math.floor(t / (N / A.length)))]; let h = m0 - 3; while (!a.pcs.includes(mod12(h))) h--;
        const reg = REGISTRE[P.contre] || [48, 80]; while (h > reg[1]) h -= 12; while (h < reg[0]) h += 12;
        const abs = iM * N + t;
        if (pc && pc.h === h && pc.fin === abs && pc.n < 3) { pc.e.d += d * spas; pc.fin = abs + d; pc.n++; } // note commune : on tient
        else { place(iM, 6, P.contre, h, t, d * 0.97, M.contre * (0.9 + 0.1 * force), 0.5); const L = mesures[base + iM].ev; pc = { h, fin: abs + d, e: L[L.length - 1], n: 0 }; }
      }
    }
  });
  for (const m of mesures) m.ev.sort((a, b) => a.t - b.t);
  return { id, P, pas: spas, npas: N, duree: N * spas, mesures, besoins, gain: P.gain ?? 1, tonique: mod12(midi(P.ton) + transpo), mode: P.mode };
}
export function rendreBesoin(k, b) { return k[0] === 'p' ? PERCUS[b[0]] : () => INSTRUMENTS[b[0]].rendre(b[1]); }

/** Une platine : lit une piste compilée sur ses propres voix. */
class Platine {
  constructor(ctx, sec, rev) {
    this.ctx = ctx; this.piste = null;
    this.sortie = ctx.createGain(); this.humide = ctx.createGain(); this.sortie.gain.value = 0; this.humide.gain.value = 0;
    this.cibles = [sec, rev]; this.branchee = false;
    const pan = (x) => { if (!ctx.createStereoPanner) return ctx.createGain(); const p = ctx.createStereoPanner(); p.pan.value = x; return p; };
    const envoi = (e, g) => { const s = ctx.createGain(); s.gain.value = g; e.connect(s); s.connect(this.humide); };
    // cinq places dans l'espace : devant, centre, gauche, droite, fond
    const devant = ctx.createGain(), centre = ctx.createGain(), g = pan(-0.42), d = pan(0.42), fond = ctx.createGain();
    for (const n of [devant, centre, g, d, fond]) n.connect(this.sortie);
    const mi = ctx.createGain(); mi.gain.value = 0.22; g.connect(mi); d.connect(mi); centre.connect(mi); mi.connect(this.humide); envoi(fond, 0.45);
    this.lieux = [devant, centre, g, d, fond];
    this.voix = VOIX.map((n) => Array.from({ length: n }, () => { const v = { g: ctx.createGain(), s: null, fin: 0, l: -1, t0: 0, n: 0 }; v.g.gain.value = 0; return v; }));
  }
  brancher() { if (!this.branchee) { this.sortie.connect(this.cibles[0]); this.humide.connect(this.cibles[1]); this.branchee = true; } }
  debrancher() { if (this.branchee) { try { this.sortie.disconnect(); this.humide.disconnect(); } catch { /* déjà fait */ } this.branchee = false; } }
  charger(piste, now, t0, fondu) {
    this.couper(t0 - 0.004); this.piste = piste; this.im = 0; this.ie = 0; this.tm = t0; this.mel = false; this.arret = 0; this.brancher();
    for (const p of [this.sortie.gain, this.humide.gain]) { p.cancelScheduledValues(now); p.setTargetAtTime(0, now, 0.01); p.setTargetAtTime(piste.gain, t0, Math.max(0.01, fondu / 3)); } // que des setTarget : jamais de saut
  }
  eteindre(t, fondu) {
    if (!this.piste || this.arret) return; this.arret = t + fondu * 1.3;
    for (const p of [this.sortie.gain, this.humide.gain]) { p.cancelScheduledValues(t); p.setTargetAtTime(0, t, fondu / 4); }
  }
  couper(t) { for (const L of this.voix) for (const v of L) { if (v.s) { try { v.s.stop(t); } catch { /* finie */ } v.s = null; } v.fin = 0; } this.piste = null; }

  /** Programme tout ce qui tombe avant « jusqua ». I : intensité lissée. */
  avancer(now, jusqua, I, fabrique) {
    if (this.arret && now > this.arret) { this.couper(now); this.debrancher(); return; }
    const P = this.piste; if (!P) return;
    while (this.tm < jusqua) {
      const M = P.mesures[this.im];
      if (this.ie === 0 && M.debut) this.mel = I;
      while (this.ie < M.ev.length) {
        const e = M.ev[this.ie], t = this.tm + e.t; if (t >= jusqua) return; this.ie++;
        if (t < now - 0.03 || (this.arret && t > this.arret)) continue;
        const i = e.g ? this.mel : I, x = e.s <= 0 ? 1 : (i - e.s) / 0.12; if (x <= 0) continue; // couche fermée
        this._note(e, Math.max(t, now), e.v * Math.min(1, 0.45 + 0.55 * x) * (0.82 + 0.18 * I), fabrique);
      }
      this.im = (this.im + 1) % P.mesures.length; this.ie = 0; this.tm += P.duree;
    }
  }
  _note(e, t, vol, fabrique) {
    const S = fabrique.prendre(e.k); if (!S) return;
    const L = this.voix[e.c]; let v = L[0]; for (let i = 1; i < L.length; i++) if (L[i].fin < v.fin) v = L[i];
    if (++v.n > 90 && v.fin < this.ctx.currentTime) { v.n = 0; v.g.disconnect(); v.g = this.ctx.createGain(); v.g.gain.value = 0; v.l = -1; } // automatisations bornées (Safari)
    const g = v.g.gain;
    if (v.s) { if (v.fin > t - 0.02) { const c = t - 0.022; g.cancelScheduledValues(c); g.setTargetAtTime(0, c, 0.005); } try { v.s.stop(t); } catch { /* déjà finie */ } }
    if (v.l !== e.l) { if (v.l >= 0) v.g.disconnect(); v.g.connect(this.lieux[e.l]); v.l = e.l; }
    const s = this.ctx.createBufferSource(); s.buffer = S.buf; s.playbackRate.value = e.r; s.connect(v.g);
    g.setValueAtTime(vol, t); s.start(t); v.s = s; v.t0 = t;
    let fin = t + S.dur / e.r;
    if (S.le) { s.loop = true; s.loopStart = S.ls; s.loopEnd = S.le; fin = Infinity; }
    if (e.d) { const o = t + e.d; if (o < fin) { g.setTargetAtTime(0, o, e.rel / 3); fin = o + e.rel * 2.2; } }
    if (S.le) s.stop(fin);
    v.fin = fin;
  }
  actifs(now) { let n = 0; for (const L of this.voix) for (const v of L) if (v.fin > now && v.s && v.t0 <= now) n++; return n; }
}

/** Chef d'orchestre : deux platines, fondus, intensité, préparation des échantillons. */
export class Musique {
  constructor(fabrique) { this.f = fabrique; this.ctx = null; this.I = 0.5; this.cible = 0.5; this.voulu = null; this.enCours = null; this.compilees = new Map(); this.recents = []; this.tPrec = 0; }
  brancher(ctx, sec, rev) { this.ctx = ctx; this.pl = [new Platine(ctx, sec, rev), new Platine(ctx, sec, rev)]; this.k = 0; this.enCours = null; this.tPrec = 0; }
  _compile(id, tr) { const c = id + '/' + tr; let p = this.compilees.get(c); if (!p) { p = compiler(id, tr); if (p) this.compilees.set(c, p); if (this.compilees.size > 4) { for (const k of this.compilees.keys()) if (k !== c && k !== 'menu/0') { this.compilees.delete(k); break; } } } return p; }
  /** Prépare une piste (compilation + échantillons) sans la jouer. */
  preparer(id, tr = 0, prio = 3) {
    const p = this._compile(id, tr); if (!p) return null;
    for (const [k, b] of p.besoins) this.f.demander(k, rendreBesoin(k, b), prio);
    const i = this.recents.indexOf(p); if (i >= 0) this.recents.splice(i, 1); this.recents.push(p);
    while (this.recents.length > 4) { // mémoire bornée : on oublie les échantillons des pistes anciennes
      const j = this.recents[0].id === 'menu' ? 1 : 0, v = this.recents.splice(j, 1)[0];
      if (v === this.enCours) { this.recents.push(v); break; }
      for (const k of v.besoins.keys()) if (k[0] === 'i' && !this.recents.some((q) => q.besoins.has(k))) this.f.oublier(k);
    }
    return p;
  }
  demander(id, tr = 0) { this.voulu = id == null ? null : this.preparer(id, tr, 2); }
  complete(p) { for (const k of p.besoins.keys()) if (!this.f.pret(k)) return false; return true; }
  battre(now, horizon) {
    if (!this.ctx) return;
    const dt = Math.min(0.5, Math.max(0, now - this.tPrec)); this.tPrec = now;
    this.I += Math.max(-dt * 0.35, Math.min(dt * 0.6, this.cible - this.I)); // montée plus vive que la descente
    if (this.voulu !== this.enCours) {
      if (!this.voulu) { this.pl[this.k].eteindre(now, 1.4); this.enCours = null; }
      else if (this.complete(this.voulu)) {
        const a = this.pl[this.k], enchaine = a.piste && !a.arret; if (enchaine) a.eteindre(now, 1.1);
        this.k ^= 1; this.I = this.cible; this.pl[this.k].charger(this.voulu, now, now + (enchaine ? 0.35 : 0.08), enchaine ? 0.7 : 0.12); this.enCours = this.voulu;
      }
    }
    for (const p of this.pl) p.avancer(now, now + horizon, this.I, this.f);
  }
  /** Classe de hauteur et mode en cours : les effets mélodiques s'accordent à la musique. */
  get tonalite() { return this.enCours || null; }
}
