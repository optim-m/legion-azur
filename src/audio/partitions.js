// Partitions : 10 mondes + menu + boss. Tout est écrit à la main, le séquenceur ne fait que jouer.
//
// Mélodies : « note:durée » en pas (double-croche en 4/4 et 3/4, croche en 12/8), « - » silence, « ~ » prolonge la note, « | » barre de mesure.
// Accords  : un par mesure ; « A,B » = deux accords dans la mesure ; « X/Y » = basse Y.
// Motifs d'accompagnement (1 caractère = 1 pas) : chiffre = rang dans l'échelle de l'accord, « _ » tient, « . » silence.
// Basse : R fondamentale (ou basse écrite), 5 quinte, O octave, 3 tierce, A note d'approche de l'accord suivant.
// Percussions : chiffre = force 1..9, « . » silence.  r… = variante « remplissage » de fin de phrase.
//
// couche : { ins, v (niveau), lieu ('sec'|'centre'|'gauche'|'droite'|'loin'), seuil (intensité d'entrée) }
// forme : liste de [section, { mel, ost, basse, perc, contre, … }] : l'arrangement change à chaque retour du thème.

export const PISTES = {
  // ------------------------------------------------------------------ 1. Pont Royal : marche héroïque, thème de la Légion
  0: {
    nom: 'Marche de la Légion', bpm: 116, pas: 16, ton: 'd4', mode: 'maj', gain: 1,
    nappe: { ins: 'cordes', v: 0.30, lieu: 'loin', seuil: 0, lo: 57 },
    ost: { ins: 'spiccato', v: 0.40, lieu: 'gauche', seuil: 0.12, lo: 57, motifs: ['0.00' + '2.00' + '1.00' + '2.21', '0.2.' + '1.2.' + '3.2.' + '1.2.', '0..0' + '..2.' + '0..0' + '2.1.'] },
    basse: { ins: 'violoncelles', v: 0.52, lieu: 'sec', seuil: 0.08, motifs: ['R___' + '..R.' + '5___' + 'R.5.', 'R_R.' + 'R_R.' + 'R_R.' + '5_A_', 'R_______' + '5_______'] },
    accents: { ins: 'eclat', v: 0.40, lieu: 'droite', seuil: 0.72, lo: 45, motifs: ['7.......' + '....5.6.', '8.......' + '........'] },
    perc: {
      grosse: { v: 0.75, seuil: 0.0, m: ['9.......' + '7.......', '9.....5.' + '8.....6.'], r: '9...7...' + '8.7.8.9.' },
      caisse: { v: 0.40, seuil: 0.15, m: ['..3.6.33' + '..3.6.35', '6.336.33' + '6.336.55'], r: '6.336.33' + '66667789' },
      baguette: { v: 0.18, seuil: 0.0, m: ['....5...' + '....5...', '..4...4.' + '..4...4.'], r: '....5...' + '....5...' },
      tambourin: { v: 0.28, seuil: 0.5, m: ['....7...' + '....7.4.', '3.4.7.4.' + '3.4.7.4.'], r: '....7...' + '7.7.7.7.' },
      taiko: { v: 0.55, seuil: 0.68, m: ['9.....6.' + '..6.7...', '9..6..6.' + '9..6..77'], r: '9..6..6.' + '99.99.99' },
    },
    sections: {
      A: { acc: 'D A/C# Bm G D/F# G Asus4 A', mel: 'd5:6 a4:2 d5:4 e5:4 | e5:6 c#5:2 a4:8 | b4:6 c#5:2 d5:4 f#5:4 | f#5:3 e5:1 d5:4 b4:8 | a4:4 d5:4 f#5:4 a5:4 | b5:6 a5:2 g5:4 e5:4 | a5:8 d5:4 e5:4 | c#5:4 e5:8 -:4' },
      F: { acc: 'D A/C# Bm G D/F# Em7 A D', mel: 'd5:6 a4:2 d5:4 e5:4 | e5:6 c#5:2 a4:8 | b4:6 c#5:2 d5:4 f#5:4 | f#5:3 e5:1 d5:4 b4:8 | a4:4 d5:4 f#5:4 a5:4 | g5:6 f#5:2 e5:4 b4:4 | c#5:4 e5:4 a5:3 g5:1 f#5:2 e5:2 | d5:12 -:4' },
      B: { acc: 'Bm F#m G D/F# Em G A A7', mel: 'f#5:8 d5:4 b4:4 | c#5:8 a4:4 c#5:4 | d5:6 b4:2 g4:4 b4:4 | a4:12 d5:4 | e5:6 f#5:2 g5:4 b5:4 | b5:6 a5:2 g5:4 d5:4 | c#5:4 d5:4 e5:4 a5:4 | g5:4 f#5:4 e5:4 c#5:4' },
      C: { acc: 'D D C G D D C A', mel: 'a4:3 a4:1 d5:12 | -:16 | g4:3 g4:1 c5:12 | b4:4 d5:12 | a4:3 a4:1 d5:4 f#5:8 | -:16 | g5:3 e5:1 c5:12 | c#5:4 e5:4 a5:8' },
    },
    forme: [
      ['A', { mel: 'cor', ost: 1, basse: 0, perc: 0 }], ['F', { mel: 'trompette', ost: 0, basse: 1, perc: 1, contre: 1 }],
      ['B', { mel: 'violons', ost: 1, basse: 0, perc: 0, contre: 1 }], ['F', { mel: 'trompette', ost: 0, basse: 1, perc: 1, contre: 1, double: 'violons' }],
      ['C', { mel: 'cor', ost: 2, basse: 2, perc: 1 }], ['A', { mel: 'flute', ost: 1, basse: 0, perc: 0 }],
      ['B', { mel: 'violons', ost: 0, basse: 1, perc: 1, contre: 1 }], ['F', { mel: 'trompette', ost: 0, basse: 1, perc: 1, contre: 1, double: 'violons' }],
    ],
    m: { mel: 0.50, contre: 0.26, double: 0.30, seuilMel: 0.22 }, contre: 'cor', final: 'trompette',
  },
  // ------------------------------------------------------------------ 2. Forêt des Ronces : gigue celtique en 12/8, ré dorien
  1: {
    nom: 'La Meute sous les Ronces', bpm: 104, pas: 12, ton: 'd4', mode: 'min', gain: 1,
    nappe: { ins: 'cordes', v: 0.22, lieu: 'loin', seuil: 0.15, lo: 53 },
    ost: { ins: 'harpe', v: 0.46, lieu: 'gauche', seuil: 0, lo: 57, motifs: ['012321' + '012321', '0.2132' + '0.2312', '0.20.2' + '1.31.3'] },
    basse: { ins: 'basse', v: 0.60, lieu: 'sec', seuil: 0.1, motifs: ['R__..5' + 'R__5__', 'R_R5_5' + 'R_R5_A', 'R_____' + 'R_____'] },
    accents: { ins: 'luth', v: 0.34, lieu: 'droite', seuil: 0.38, lo: 62, accord: 3, motifs: ['7..5.4' + '7..5.4', '7.45.4' + '7.45.5'] },
    perc: {
      taiko: { v: 0.60, seuil: 0.0, m: ['8.....' + '6.....', '9..5..' + '8..5.4'], r: '9..7..' + '8.7898' },
      doum: { v: 0.42, seuil: 0.18, m: ['..4..4' + '..4..5', '5.45.4' + '5.45.6'], r: '5.45.4' + '666777' },
      ka: { v: 0.26, seuil: 0.3, m: ['4.35.3' + '4.35.3', '434534' + '434545'], r: '434534' + '555566' },
      tambourin: { v: 0.30, seuil: 0.5, m: ['...6..' + '...6..', '...7.3' + '...7.4'], r: '...7..' + '7.77.7' },
      grosse: { v: 0.60, seuil: 0.68, m: ['9..6..' + '9..6..', '9.69.6' + '9.69.6'], r: '9..9..' + '9.99.9' },
    },
    sections: {
      A: { acc: 'Dm C Dm Am F G Dm,C Dm', mel: 'd5:2 e5:1 f5:2 g5:1 a5:3 d5:3 | g5:2 e5:1 c5:3 e5:2 d5:1 c5:3 | d5:2 e5:1 f5:2 a5:1 d6:3 a5:3 | c6:2 b5:1 a5:3 e5:6 | f5:2 g5:1 a5:3 c6:2 a5:1 f5:3 | g5:2 a5:1 b5:3 d6:2 b5:1 g5:3 | a5:2 f5:1 d5:3 e5:2 c5:1 g4:3 | d5:9 -:3' },
      B: { acc: 'Bb F C Dm Bb C Am A', mel: 'd6:5 c6:1 bb5:3 f5:3 | a5:5 g5:1 f5:3 c5:3 | e5:2 f5:1 g5:3 c6:3 g5:3 | a5:9 d5:2 e5:1 | f5:2 d5:1 bb4:3 d5:2 f5:1 bb5:3 | c6:5 bb5:1 g5:3 e5:3 | a5:3 c6:3 e6:3 c6:3 | e5:3 a5:3 c#6:6' },
      C: { acc: 'Dm Dm C C Bb Bb Am C', mel: 'a4:6 d5:6 | c5:3 d5:3 a4:6 | g4:6 c5:6 | e5:3 d5:3 c5:6 | d5:6 f5:6 | bb4:9 c5:3 | a4:6 e5:6 | g4:6 c5:3 e5:3' },
    },
    forme: [
      ['A', { mel: 'flute', ost: 0, basse: 0, perc: 0 }], ['A', { mel: 'flute', ost: 1, basse: 1, perc: 1, contre: 1 }],
      ['B', { mel: 'violons', ost: 0, basse: 1, perc: 1, contre: 1 }], ['A', { mel: 'violons', ost: 1, basse: 1, perc: 1, double: 'flute' }],
      ['C', { mel: 'hautbois', ost: 2, basse: 2, perc: 0 }], ['B', { mel: 'flute', ost: 0, basse: 0, perc: 1, contre: 1 }],
      ['A', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1, double: 'flute' }],
    ],
    m: { mel: 0.46, contre: 0.24, double: 0.30, seuilMel: 0.2 }, contre: 'hautbois', final: 'violons',
  },
  // ------------------------------------------------------------------ 3. Canyon Brûlé : hijaz de mi, darbouka et oud
  2: {
    nom: 'Cavaliers à Midi', bpm: 120, pas: 16, ton: 'e4', mode: 'hijaz', gain: 1,
    nappe: { ins: 'cordes', v: 0.20, lieu: 'loin', seuil: 0.2, lo: 55 },
    ost: { ins: 'oud', v: 0.44, lieu: 'gauche', seuil: 0, lo: 52, motifs: ['0..0' + '2.0.' + '0..1' + '2.1.', '0.01' + '2.10' + '0.01' + '2.3.', '0...' + '..0.' + '0.1.' + '2...'] },
    basse: { ins: 'basse', v: 0.62, lieu: 'sec', seuil: 0.1, motifs: ['R__R' + '..5.' + 'R_5.' + 'O_..', 'R__R' + '..R.' + '5_R.' + '5_A_', 'R_____R_' + 'R_______'] },
    accents: { ins: 'spiccato', v: 0.36, lieu: 'droite', seuil: 0.45, lo: 62, accord: 2, motifs: ['..6...6.' + '....6...', '8..8..8.' + '8...6.6.'] },
    perc: {
      doum: { v: 0.72, seuil: 0, m: ['9.......' + '8.......', '9.....5.' + '8.....6.'], r: '9..7..7.' + '9.9.9.9.' },
      tek: { v: 0.46, seuil: 0, m: ['..7...7.' + '....7...', '..73..73' + '..337.33'], r: '..7...7.' + '77777888' },
      ka: { v: 0.26, seuil: 0.25, m: ['...3.3..' + '.3...3.3', '.3.3.3.3' + '.3.3.3.3'], r: '.3.3.3.3' + '........' },
      maracas: { v: 0.30, seuil: 0.35, m: ['4.6.4.6.' + '4.6.4.6.', '46664666' + '46664666'], r: '46664666' + '66666666' },
      grosse: { v: 0.62, seuil: 0.62, m: ['9.....6.' + '8.......', '9..6..6.' + '8.....7.'], r: '9..7..7.' + '9.9.9.9.' },
      mains: { v: 0.36, seuil: 0.7, m: ['....7...' + '....7...', '....7...' + '....7..5'], r: '....7...' + '7.7.7777' },
    },
    sections: {
      A: { acc: 'E E F E Am F Dm E', mel: 'e5:3 f5:1 g#5:4 a5:2 g#5:2 f5:2 e5:2 | g#5:6 f5:2 e5:8 | f5:3 g#5:1 a5:4 c6:2 b5:2 a5:2 g#5:2 | b5:6 a5:2 g#5:8 | a5:3 b5:1 c6:4 d6:2 c6:2 b5:2 a5:2 | c6:4 a5:4 f5:4 a5:4 | a5:3 g#5:1 f5:4 d5:4 f5:4 | e5:12 -:4' },
      B: { acc: 'Am G F E Am Dm F E', mel: 'e5:8 a5:6 b5:2 | b5:4 a5:2 g5:2 d5:8 | c6:6 b5:2 a5:4 f5:4 | g#5:4 b5:4 e5:8 | c6:8 b5:2 a5:2 e5:4 | d6:6 c6:2 a5:4 f5:4 | a5:4 c6:4 b5:2 a5:2 g#5:2 f5:2 | e5:8 g#5:4 b5:4' },
      C: { acc: 'E E E F E E F E', mel: 'e4:2 -:2 e4:1 f4:1 g#4:2 -:2 f4:2 e4:4 | -:16 | e4:2 -:2 e4:1 f4:1 g#4:2 b4:4 a4:2 g#4:2 | a4:6 g#4:2 f4:8 | e4:2 -:2 e4:1 f4:1 g#4:2 -:2 f4:2 e4:4 | -:16 | f4:4 a4:4 c5:4 a4:4 | g#4:2 a4:2 b4:4 e5:8' },
    },
    forme: [
      ['A', { mel: 'oud', ost: 2, basse: 0, perc: 0 }], ['A', { mel: 'hautbois', ost: 0, basse: 0, perc: 1, contre: 1 }],
      ['B', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1 }], ['A', { mel: 'violons', ost: 1, basse: 1, perc: 1, double: 'oud' }],
      ['C', { mel: 'oud', ost: 2, basse: 2, perc: 1 }], ['B', { mel: 'hautbois', ost: 0, basse: 0, perc: 0, contre: 1 }],
      ['A', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1, double: 'hautbois' }],
    ],
    m: { mel: 0.46, contre: 0.22, double: 0.34, seuilMel: 0.2 }, contre: 'violons', final: 'violons',
  },
  // ------------------------------------------------------------------ 4. Glacier Hurlant : célesta, choeur et tambours lents, si mineur
  3: {
    nom: 'Aurore de Givre', bpm: 96, pas: 16, ton: 'b3', mode: 'min', gain: 1,
    nappe: { ins: 'choeur', v: 0.30, lieu: 'loin', seuil: 0, lo: 54 },
    ost: { ins: 'celesta', v: 0.34, lieu: 'droite', seuil: 0, lo: 71, motifs: ['0.1.2.3.' + '2.1.3.2.', '02132132' + '02132132', '0...2...' + '1...3...'] },
    basse: { ins: 'violoncelles', v: 0.52, lieu: 'sec', seuil: 0.12, motifs: ['R_______' + '____5___', 'R__.R_R.' + 'R__.5_A_', 'R_______' + '________'] },
    accents: { ins: 'spiccato', v: 0.36, lieu: 'gauche', seuil: 0.42, lo: 59, motifs: ['5.445.44' + '5.445.44', '64446444' + '64446444'], arpege: 1 },
    perc: {
      grosse: { v: 0.80, seuil: 0.05, m: ['9.......' + '........', '9.....6.' + '..7.....'], r: '9.....7.' + '8.8.8.9.' },
      taiko: { v: 0.60, seuil: 0.3, m: ['........' + '8.....5.', '..5...5.' + '9...5.6.'], r: '..5...6.' + '9.889.99' },
      maracas: { v: 0.24, seuil: 0.22, m: ['5...3...' + '5...3...', '5.3.4.3.' + '5.3.4.3.'], r: '5.3.4.3.' + '54545656' },
      caisse: { v: 0.40, seuil: 0.62, m: ['........' + '8.......', '......2.' + '8..2..22'], r: '........' + '8.567789' },
      charley: { v: 0.26, seuil: 0.55, m: ['5.5.5.5.' + '5.5.5.5.', '53635363' + '53635363'], r: '53635363' + '53635363' },
    },
    sections: {
      A: { acc: 'Bm G D A Bm G Em F#', mel: 'f#5:8 d5:4 c#5:4 | b4:12 d5:4 | a5:8 f#5:4 e5:4 | c#5:4 e5:12 | f#5:6 g5:2 a5:4 b5:4 | d6:8 b5:8 | g5:6 f#5:2 e5:4 g5:4 | f#5:8 c#5:4 a#4:4' },
      B: { acc: 'G A Bm D/F# G A F# Bm', mel: 'b5:6 a5:2 g5:4 d5:4 | c#6:6 b5:2 a5:4 e5:4 | d6:8 c#6:4 b5:4 | a5:12 f#5:4 | g5:4 b5:4 d6:8 | e6:6 d6:2 c#6:4 a5:4 | c#6:8 a#5:4 f#5:4 | b5:12 -:4' },
      C: { acc: 'Em Bm Em Bm G D A F#', mel: 'b5:4 g5:4 e5:8 | f#5:16 | b5:4 g5:4 e5:4 b4:4 | d5:16 | b5:8 g5:8 | a5:8 f#5:8 | e5:4 a5:4 c#6:8 | a#5:16' },
    },
    forme: [
      ['A', { mel: 'celesta', ost: 2, basse: 0, perc: 0 }], ['A', { mel: 'soprano', ost: 0, basse: 0, perc: 0 }],
      ['B', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1 }], ['A', { mel: 'soprano', ost: 1, basse: 1, perc: 1, contre: 1, double: 'celesta' }],
      ['C', { mel: 'carillon', ost: 2, basse: 2, perc: 0 }], ['B', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1, double: 'soprano' }],
    ],
    m: { mel: 0.44, contre: 0.24, double: 0.28, seuilMel: 0.18 }, contre: 'cor', final: 'violons',
  },
  // ------------------------------------------------------------------ 5. Volcan Carmin : tambours tribaux, enclume, cuivres graves, do phrygien
  4: {
    nom: 'La Forge du Volcan', bpm: 138, pas: 16, ton: 'c4', mode: 'min', gain: 1,
    nappe: { ins: 'tremolo', v: 0.24, lieu: 'loin', seuil: 0.1, lo: 55 },
    ost: { ins: 'spiccato', v: 0.46, lieu: 'gauche', seuil: 0, lo: 48, motifs: ['0.000.00' + '0.000.10', '00.00.00' + '.00.0.12', '0...0.0.' + '0...0.1.'] },
    basse: { ins: 'machine', v: 0.55, lieu: 'sec', seuil: 0.15, motifs: ['R.RRR.RR' + 'R.RRR.A.', 'R..R..R.' + 'R..R..5.', 'R___....' + 'R___....'] },
    accents: { ins: 'eclat', v: 0.44, lieu: 'droite', seuil: 0.5, lo: 43, motifs: ['8.....7.' + '........', '8..7..8.' + '....7.7.'] },
    perc: {
      taiko: { v: 0.72, seuil: 0, m: ['9..6..6.' + '9...6.6.', '9.669.66' + '9.669.77'], r: '9.669.66' + '99999999' },
      tom: { v: 0.46, seuil: 0.2, m: ['..5..5..' + '..5.5..5', '.55..55.' + '.55.5.55'], r: '.55..55.' + '6677.889' },
      grosse: { v: 0.75, seuil: 0.3, m: ['9.......' + '9.......', '9.....9.' + '9...9...'], r: '9...9...' + '9.9.9.9.' },
      enclume: { v: 0.30, seuil: 0.4, m: ['....7...' + '....7...', '....8..4' + '....8.5.'], r: '....8...' + '8.8.8.8.' },
      caisse: { v: 0.40, seuil: 0.65, m: ['....8...' + '....8...', '....9..3' + '..3.9.33'], r: '....9...' + '56677899' },
    },
    sections: {
      A: { acc: 'Cm Cm Db Cm Ab Bb Db G', mel: 'c4:6 eb4:2 g4:8 | f4:4 eb4:2 db4:2 c4:8 | db4:6 f4:2 ab4:8 | g4:12 -:4 | c5:6 bb4:2 ab4:4 eb4:4 | d5:6 c5:2 bb4:4 f4:4 | f5:6 eb5:2 db5:4 ab4:4 | g4:4 b4:4 d5:8' },
      B: { acc: 'Fm Cm Ab Eb Db Ab G G7', mel: 'c5:8 ab4:4 f4:4 | g4:4 c5:4 eb5:8 | eb5:6 db5:2 c5:4 ab4:4 | bb4:4 g4:4 eb5:8 | f5:6 eb5:2 db5:8 | c5:6 db5:2 eb5:8 | d5:8 b4:4 g4:4 | b4:4 d5:4 g5:8' },
      C: { acc: 'Cm Cm Db Cm Cm Cm Db G', mel: 'c4:2 c4:2 -:4 eb4:2 db4:2 c4:4 | -:16 | db4:2 db4:2 -:4 f4:2 eb4:2 db4:4 | c4:8 -:8 | g4:2 g4:2 -:4 bb4:2 ab4:2 g4:4 | -:16 | ab4:2 ab4:2 -:4 f4:2 ab4:2 db5:4 | d5:8 b4:8' },
    },
    forme: [
      ['A', { mel: 'trombones', ost: 0, basse: 0, perc: 0 }], ['A', { mel: 'trombones', ost: 0, basse: 0, perc: 1, contre: 1 }],
      ['B', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1 }], ['C', { mel: 'chant', ost: 2, basse: 2, perc: 1 }],
      ['A', { mel: 'trompette', ost: 0, basse: 0, perc: 1, contre: 1, double: 'trombones' }], ['B', { mel: 'trompette', ost: 1, basse: 1, perc: 1, contre: 1, double: 'violons' }],
    ],
    m: { mel: 0.50, contre: 0.28, double: 0.32, seuilMel: 0.2 }, contre: 'trombones', final: 'trompette',
  },
  // ------------------------------------------------------------------ 6. Marais Toxique : pas de loup, basson et pizzicatos, sol mineur swingué
  5: {
    nom: 'Le Bal des Crapauds', bpm: 110, pas: 16, swing: 0.3, ton: 'g3', mode: 'min', gain: 1.05,
    nappe: { ins: 'cordes', v: 0.16, lieu: 'loin', seuil: 0.3, lo: 55 },
    ost: { ins: 'marimba', v: 0.42, lieu: 'gauche', seuil: 0, lo: 55, motifs: ['..1...2.' + '..1...3.', '0.1..2.1' + '..3.2.1.', '..2.....' + '..1.....'] },
    basse: { ins: 'pizz', v: 0.66, lieu: 'sec', seuil: 0, motifs: ['R...5...' + 'R...5.A.', 'R..R5...' + 'R..R3.A.', 'R.......' + '5.......'] },
    accents: { ins: 'pizz', v: 0.36, lieu: 'droite', seuil: 0.35, lo: 62, accord: 3, motifs: ['....6...' + '....6...', '..5...5.' + '..5..45.'] },
    perc: {
      boisgrave: { v: 0.36, seuil: 0, m: ['5.....4.' + '5.......', '5..4..4.' + '5..4.4..'], r: '5..4..4.' + '5.5.5.6.' },
      bois: { v: 0.28, seuil: 0.12, m: ['...4....' + '...4..5.', '..4..4..' + '..4..4.4'], r: '..4..4..' + '4.4.5566' },
      guiro: { v: 0.26, seuil: 0.3, m: ['....7...' + '....7...', '....7..4' + '....7...'], r: '....7...' + '7...7...' },
      balai: { v: 0.34, seuil: 0.2, m: ['4.4.7.43' + '4.4.7.43', '4.437.43' + '4.437.44'], r: '4.437.43' + '7.7.7777' },
      grosse: { v: 0.62, seuil: 0.42, m: ['9.......' + '7..5....', '9.....6.' + '8..6....'], r: '9.....6.' + '8.8.8.8.' },
      tom: { v: 0.42, seuil: 0.68, m: ['......5.' + '..5...6.', '...5..5.' + '..5..566'], r: '...5..5.' + '55667789' },
    },
    sections: {
      A: { acc: 'Gm Cm D7 Gm Eb Cm D7 Gm', mel: 'g3:2 -:2 bb3:2 -:2 d4:2 c#4:2 d4:4 | eb4:2 -:2 c4:2 -:2 g3:6 -:2 | f#3:2 a3:2 c4:2 a3:2 eb4:4 d4:4 | bb3:3 a3:1 g3:4 -:8 | g3:2 bb3:2 eb4:4 d4:2 eb4:2 bb3:4 | c4:2 eb4:2 g4:4 f4:2 eb4:2 c4:4 | d4:2 c#4:2 d4:2 eb4:2 d4:2 c4:2 a3:2 f#3:2 | g3:6 d3:2 g3:4 -:4' },
      B: { acc: 'Cm Gm Cm Gm Eb Bb A7 D7', mel: 'eb4:6 d4:2 c4:4 g3:4 | d4:8 bb3:8 | eb4:4 f4:2 eb4:2 c4:4 eb4:4 | d4:12 -:4 | g4:6 f4:2 eb4:4 bb3:4 | f4:6 eb4:2 d4:8 | c#4:4 e4:4 g4:4 e4:4 | f#4:6 eb4:2 d4:4 -:4' },
      C: { acc: 'Gm Gm Ab Gm Gm Gm Ab D7', mel: '-:4 d4:2 -:2 c#4:2 d4:2 -:4 | -:8 bb3:2 g3:2 -:4 | -:4 eb4:2 -:2 d4:2 eb4:2 -:4 | -:8 d4:2 bb3:2 g3:4 | -:4 d4:2 -:2 c#4:2 d4:2 -:4 | -:8 bb3:2 g3:2 -:4 | ab3:2 c4:2 eb4:2 c4:2 ab4:8 | f#4:4 d4:4 a3:4 c4:4' },
    },
    forme: [
      ['A', { mel: 'basson', ost: 0, basse: 0, perc: 0 }], ['A', { mel: 'clarinette', oct: 1, ost: 1, basse: 1, perc: 1, contre: 1 }],
      ['B', { mel: 'clarinette', oct: 1, ost: 1, basse: 0, perc: 1, contre: 1 }], ['A', { mel: 'basson', ost: 1, basse: 1, perc: 1, double: 'clarinette', doct: 1 }],
      ['C', { mel: 'pizz', oct: 1, ost: 2, basse: 2, perc: 0 }], ['B', { mel: 'violons', oct: 1, ost: 1, basse: 1, perc: 1, contre: 1 }],
      ['A', { mel: 'violons', oct: 1, ost: 1, basse: 1, perc: 1, contre: 1, double: 'basson' }],
    ],
    m: { mel: 0.52, contre: 0.26, double: 0.38, seuilMel: 0.1 }, contre: 'basson', final: 'violons',
  },
  // ------------------------------------------------------------------ 7. Cité de Fer : mécanique implacable, la mineur
  6: {
    nom: 'Rouages', bpm: 128, pas: 16, ton: 'a3', mode: 'min', gain: 1,
    nappe: { ins: 'cordes', v: 0.20, lieu: 'loin', seuil: 0.25, lo: 57 },
    ost: { ins: 'acier', v: 0.24, lieu: 'droite', seuil: 0.3, lo: 60, motifs: ['0.2.1.2.' + '3.2.1.2.', '02012301' + '02012321', '0..0..0.' + '..0..0..'], brev: 0.8 },
    basse: { ins: 'machine', v: 0.62, lieu: 'sec', seuil: 0, motifs: ['R.RRO.RR' + 'R.RRO.5A', 'RRORRROR' + 'RRORR5OA', 'R..R..R.' + 'R..R....'] },
    accents: { ins: 'eclat', v: 0.42, lieu: 'gauche', seuil: 0.45, lo: 45, motifs: ['8.......' + '..7.....', '8..7....' + '..7..7..'] },
    perc: {
      grosse: { v: 0.72, seuil: 0, m: ['9...9...' + '9...9...', '9...9...' + '9...9.6.'], r: '9...9...' + '9.9.9999' },
      piston: { v: 0.36, seuil: 0, m: ['....7...' + '....7...', '..5.7...' + '..5.7..5'], r: '....7...' + '7.7.7.7.' },
      tole: { v: 0.36, seuil: 0.2, m: ['..5..5..' + '....7...', '..5..5..' + '5...7.55'], r: '..5..5..' + '5.5.7777' },
      charley: { v: 0.30, seuil: 0.35, m: ['..7...7.' + '..7...7.', '4.744.74' + '4.744.74'], r: '4.744.74' + '46464646' },
      caisse: { v: 0.46, seuil: 0.4, m: ['....8...' + '....8...', '....9...' + '....9..4'], r: '....9...' + '6.678899' },
      enclume: { v: 0.26, seuil: 0.62, m: ['8.......' + '....6...', '8.....6.' + '....6...'], r: '8.......' + '8...8...' },
    },
    sections: {
      A: { acc: 'Am Am F G Am Am Dm E', mel: 'a4:3 a4:3 c5:2 b4:3 a4:3 e4:2 | a4:3 c5:3 e5:2 d5:4 c5:4 | c5:3 c5:3 a4:2 f5:3 e5:3 c5:2 | d5:6 b4:2 g4:8 | a4:3 a4:3 c5:2 b4:3 c5:3 e5:2 | a5:6 g5:2 e5:8 | f5:3 f5:3 e5:2 d5:3 a4:3 d5:2 | e5:4 g#4:4 b4:8' },
      B: { acc: 'F G Em Am F G E E', mel: 'a5:8 g5:4 f5:4 | g5:6 f5:2 d5:8 | e5:6 g5:2 b5:8 | a5:4 e5:4 c5:8 | f5:4 a5:4 c6:8 | b5:6 a5:2 g5:8 | g#5:8 e5:4 b4:4 | e5:4 g#5:4 b5:8' },
      C: { acc: 'Am Am Am Bb Am Am F E', mel: '-:16 | a4:3 e5:3 d5:2 e5:8 | -:16 | bb4:3 f5:3 d5:2 f5:8 | -:16 | a4:3 e5:3 d5:2 e5:8 | c5:3 f5:3 e5:2 f5:4 a5:4 | g#5:8 e5:8' },
    },
    forme: [
      ['A', { mel: 'acier', ost: 2, basse: 0, perc: 0 }], ['A', { mel: 'trompette', ost: 0, basse: 0, perc: 1, contre: 1 }],
      ['B', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1 }], ['C', { mel: 'acier', ost: 2, basse: 2, perc: 0 }],
      ['A', { mel: 'trompette', ost: 1, basse: 1, perc: 1, contre: 1, double: 'acier' }], ['B', { mel: 'trompette', ost: 1, basse: 1, perc: 1, contre: 1, double: 'violons' }],
    ],
    m: { mel: 0.46, contre: 0.28, double: 0.32, seuilMel: 0.22 }, contre: 'trombones', final: 'trompette',
  },
  // ------------------------------------------------------------------ 8. Îles Célestes : grand vol, mi lydien / majeur
  7: {
    nom: 'Au-dessus des Nuages', bpm: 132, pas: 16, ton: 'e4', mode: 'maj', gain: 1,
    nappe: { ins: 'cordes', v: 0.30, lieu: 'loin', seuil: 0, lo: 56 },
    ost: { ins: 'kalimba', v: 0.38, lieu: 'droite', seuil: 0, lo: 64, motifs: ['0.2.1.3.' + '2.1.3.2.', '02132132' + '43213212', '0...2...' + '3...1...'] },
    basse: { ins: 'basse', v: 0.58, lieu: 'sec', seuil: 0.12, motifs: ['R_____R_' + '5___R___', 'R__R__R_' + '5__5__A_', 'R_______' + '________'] },
    accents: { ins: 'spiccato', v: 0.38, lieu: 'gauche', seuil: 0.42, lo: 59, arpege: 1, motifs: ['6..46.44' + '6..46.44', '64446444' + '64446444'] },
    perc: {
      grosse: { v: 0.70, seuil: 0.1, m: ['9.......' + '6.......', '9.....6.' + '7..6....'], r: '9.....6.' + '8.8.8.8.' },
      maracas: { v: 0.30, seuil: 0, m: ['4.6.4.6.' + '4.6.4.6.', '43634363' + '43634363'], r: '43634363' + '45454567' },
      tambourin: { v: 0.30, seuil: 0.3, m: ['....7...' + '....7...', '....7..4' + '....7.4.'], r: '....7...' + '7.7.7.77' },
      caisse: { v: 0.36, seuil: 0.55, m: ['....7..3' + '..3.7...', '..3.7.33' + '..3.7.35'], r: '..3.7.33' + '55667789' },
      taiko: { v: 0.56, seuil: 0.65, m: ['9.......' + '..6.7...', '9..6..6.' + '..6.8.6.'], r: '9..6..6.' + '8.888.88' },
    },
    sections: {
      A: { acc: 'E F#/E E B C#m A F#m B', mel: 'b4:4 e5:8 f#5:4 | a#5:8 g#5:4 f#5:4 | g#5:8 b5:8 | f#5:12 d#5:4 | e5:6 f#5:2 g#5:4 c#6:4 | c#6:4 b5:4 a5:4 e5:4 | a5:6 g#5:2 f#5:4 c#5:4 | d#5:4 f#5:4 b5:8' },
      B: { acc: 'A B G#m C#m A E/G# F#m B', mel: 'c#6:12 b5:4 | d#6:8 b5:4 f#5:4 | b5:6 g#5:2 d#5:4 g#5:4 | e5:8 g#5:4 c#6:4 | e6:6 d#6:2 c#6:4 a5:4 | b5:8 g#5:4 e5:4 | f#5:4 a5:4 c#6:4 e6:4 | d#6:12 -:4' },
      C: { acc: 'E E D A E E C D', mel: 'b4:4 e5:12 | g#5:4 f#5:4 e5:8 | a4:4 d5:12 | c#5:4 e5:4 a5:8 | b4:4 e5:12 | b5:8 g#5:8 | c5:4 e5:4 g5:8 | a5:4 f#5:4 d5:8' },
    },
    forme: [
      ['A', { mel: 'flute', ost: 0, basse: 0, perc: 0 }], ['A', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1 }],
      ['B', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1, double: 'flute' }], ['C', { mel: 'cor', ost: 2, basse: 2, perc: 0 }],
      ['A', { mel: 'trompette', ost: 1, basse: 1, perc: 1, contre: 1, double: 'violons' }], ['B', { mel: 'violons', ost: 0, basse: 1, perc: 1, contre: 1, double: 'trompette' }],
    ],
    m: { mel: 0.46, contre: 0.28, double: 0.28, seuilMel: 0.18 }, contre: 'cor', final: 'violons',
  },
  // ------------------------------------------------------------------ 9. Nécropole : danse macabre à trois temps, ré mineur harmonique
  8: {
    nom: 'Minuit Rouge', bpm: 156, pas: 12, temps: 3, ton: 'd4', mode: 'min', gain: 1,
    nappe: { ins: 'orgue', v: 0.22, lieu: 'loin', seuil: 0.1, lo: 53 },
    ost: { ins: 'clavecin', v: 0.36, lieu: 'droite', seuil: 0, lo: 57, motifs: ['..' + '..1.2.1.2.', '0.2.1.3.2.1.', '....2...1...'] },
    basse: { ins: 'pizz', v: 0.66, lieu: 'sec', seuil: 0, motifs: ['R...........', 'R.......5...', 'R...5...3...'] },
    accents: { ins: 'chant', v: 0.36, lieu: 'gauche', seuil: 0.55, lo: 53, accord: 2, motifs: ['8...........', '8...6...6...'] },
    perc: {
      grosse: { v: 0.62, seuil: 0.12, m: ['8...........', '9.......6...'], r: '9...7...7.7.' },
      bois: { v: 0.26, seuil: 0, m: ['....5...5...', '....5...5.4.'], r: '..5.5.5.5.5.' },
      balai: { v: 0.36, seuil: 0.28, m: ['....6...6...', '....6.3.6.3.'], r: '6.6.6.667788' },
      timbale: { v: 0.60, seuil: 0.5, note: 38, m: ['9...........', '9.....5.7...'], r: '9.7.7.9.9.9.' },
      enclume: { v: 0.16, seuil: 0.66, m: ['............', '5...........'], r: '5...5...5...' },
      caisse: { v: 0.30, seuil: 0.7, m: ['....6...6...', '..3.7.3.7.33'], r: '6.6.6.667789' },
    },
    sections: {
      A: { acc: 'Dm Dm A7 A7 Bb Gm A7 Dm Dm Dm/C Gm/Bb Gm Dm/A A7 Dm Dm', mel: 'd5:4 f5:4 a5:4 | a5:8 g#5:4 | g5:4 e5:4 c#5:4 | e5:8 a4:4 | d5:4 f5:4 bb5:4 | bb5:4 a5:4 g5:4 | a5:2 g5:2 f5:2 e5:2 c#5:2 e5:2 | d5:8 a4:4 | d5:4 f5:4 a5:4 | d6:8 c6:4 | bb5:4 g5:4 d5:4 | g5:8 bb5:4 | a5:4 f5:4 d5:4 | e5:4 c#5:4 a4:4 | d5:12 | -:12' },
      B: { acc: 'F C Gm Dm Bb F Edim A7 F C Gm Dm Bb Gm A7 A7', mel: 'c6:8 a5:4 | g5:8 e5:4 | bb5:8 g5:4 | f5:8 d5:4 | d5:4 f5:4 bb5:4 | a5:8 c6:4 | bb5:4 g5:4 e5:4 | a5:12 | c6:8 d6:4 | e6:4 d6:4 c6:4 | d6:4 bb5:4 g5:4 | a5:12 | f5:4 bb5:4 d6:4 | bb5:4 a5:4 g5:4 | c#6:4 a5:4 g5:4 | e5:4 c#5:4 a4:4' },
      C: { acc: 'Dm Dm Dm Dm Bb Bb Gm A7', mel: 'd5:12 | ~:12 | a5:12 | ~:12 | f5:12 | d5:12 | g5:12 | e5:12' },
    },
    forme: [
      ['A', { mel: 'xylo', ost: 0, basse: 0, perc: 0 }], ['A', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1 }],
      ['B', { mel: 'soprano', ost: 1, basse: 0, perc: 1, contre: 1 }], ['C', { mel: 'cloche', ost: 2, basse: 0, perc: 0 }],
      ['A', { mel: 'clavecin', ost: 2, basse: 2, perc: 1, contre: 1 }], ['B', { mel: 'violons', ost: 1, basse: 2, perc: 1, contre: 1, double: 'soprano' }],
      ['A', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1, double: 'xylo' }],
    ],
    m: { mel: 0.46, contre: 0.24, double: 0.32, seuilMel: 0.12 }, contre: 'trombones', final: 'violons',
  },
  // ------------------------------------------------------------------ 10. Citadelle Carmin : grand final, thème de la Légion en mineur
  9: {
    nom: 'L’Escalier Rouge', bpm: 144, pas: 16, ton: 'd4', mode: 'min', gain: 1,
    nappe: { ins: 'choeur', v: 0.30, lieu: 'loin', seuil: 0.1, lo: 53 },
    ost: { ins: 'spiccato', v: 0.44, lieu: 'gauche', seuil: 0, lo: 50, motifs: ['02120212' + '02120212', '00200120' + '00200123', '0.0.0.00' + '0.0.0.12'] },
    basse: { ins: 'violoncelles', v: 0.54, lieu: 'sec', seuil: 0.08, motifs: ['R_R.R_R.' + 'R_R.R_A_', 'R_RRR_RR' + 'R_RR5_AA', 'R_______' + 'R_______'] },
    accents: { ins: 'eclat', v: 0.44, lieu: 'droite', seuil: 0.48, lo: 45, motifs: ['8.....7.' + '........', '8.....7.' + '..7.7...'] },
    perc: {
      grosse: { v: 0.78, seuil: 0, m: ['9.......' + '8.......', '9.....7.' + '8...7...'], r: '9.....7.' + '9.9.9.9.' },
      taiko: { v: 0.60, seuil: 0.15, m: ['..6..6..' + '..6..66.', '6.66.66.' + '6.66.666'], r: '6.66.66.' + '88888999' },
      caisse: { v: 0.42, seuil: 0.3, m: ['....7..3' + '....7.33', '3.337.33' + '3.337.55'], r: '3.337.33' + '56677899' },
      charley: { v: 0.26, seuil: 0.55, m: ['6.4.6.4.' + '6.4.6.4.', '63436343' + '63436343'], r: '63436343' + '63436343' },
      timbale: { v: 0.56, seuil: 0.62, note: 38, m: ['9.......' + '........', '9.....6.' + '..6.....'], r: '9...7...' + '8.8.9999' },
    },
    sections: {
      A: { acc: 'Dm Bb F C Gm Dm/F Eb A', mel: 'a4:4 d5:4 e5:4 f5:4 | a5:2 bb5:6 f5:8 | c5:4 f5:4 g5:4 a5:4 | g5:6 e5:2 c5:8 | bb5:6 a5:2 g5:4 d5:4 | a5:6 f5:2 d5:8 | g5:6 f5:2 eb5:4 bb4:4 | c#5:4 e5:4 a5:8' },
      B: { acc: 'Bb C Am Dm Bb Gm Asus4 A', mel: 'd6:8 c6:4 bb5:4 | c6:6 bb5:2 g5:8 | e5:4 a5:4 c6:8 | a5:4 f5:4 d5:8 | f5:4 bb5:4 d6:8 | bb5:6 a5:2 g5:8 | a5:8 d5:4 e5:4 | c#5:4 e5:4 a5:8' },
      C: { acc: 'Dm Dm Eb Dm Dm Dm Eb A', mel: 'd4:2 d4:2 -:4 f4:2 e4:2 d4:4 | -:16 | eb4:2 eb4:2 -:4 g4:2 f4:2 eb4:4 | d4:8 -:8 | a4:2 a4:2 -:4 c5:2 bb4:2 a4:4 | -:16 | bb4:2 bb4:2 -:4 g4:2 bb4:2 eb5:4 | c#5:8 e5:8' },
      D: { acc: 'D Bb C D D Bb C A', mel: 'a4:4 d5:4 e5:4 f#5:4 | bb5:6 a5:2 f5:8 | g5:6 e5:2 c5:4 e5:4 | f#5:12 -:4 | a4:4 d5:4 f#5:4 a5:4 | d6:8 bb5:4 f5:4 | c6:6 bb5:2 g5:4 e5:4 | a5:12 -:4' },
    },
    forme: [
      ['A', { mel: 'cor', ost: 2, basse: 0, perc: 0 }], ['A', { mel: 'trompette', ost: 0, basse: 1, perc: 1, contre: 1 }],
      ['B', { mel: 'violons', ost: 0, basse: 1, perc: 1, contre: 1, double: 'soprano' }], ['C', { mel: 'chant', ost: 1, basse: 2, perc: 1 }],
      ['A', { mel: 'trompette', ost: 1, basse: 1, perc: 1, contre: 1, double: 'violons' }], ['D', { mel: 'trompette', ost: 0, basse: 1, perc: 1, contre: 1, double: 'violons' }],
      ['B', { mel: 'violons', ost: 0, basse: 1, perc: 1, contre: 1, double: 'trompette' }],
    ],
    m: { mel: 0.50, contre: 0.28, double: 0.30, seuilMel: 0.2 }, contre: 'trombones', final: 'trompette',
  },
  // ------------------------------------------------------------------ Menu : le thème de la Légion au bivouac, sol majeur
  menu: {
    nom: 'Le Bivouac', bpm: 92, pas: 16, ton: 'g4', mode: 'maj', gain: 0.95,
    nappe: { ins: 'cordes', v: 0.32, lieu: 'loin', seuil: 0, lo: 55 },
    ost: { ins: 'harpe', v: 0.46, lieu: 'gauche', seuil: 0, lo: 55, motifs: ['0.1.2.3.' + '4.3.2.1.', '0...2...' + '3...2...', '0.2.1.3.' + '2.4.3.1.'] },
    basse: { ins: 'basse', v: 0.50, lieu: 'sec', seuil: 0, motifs: ['R_______' + '5_____A_', 'R_____R_' + '5___R___', 'R_______' + '________'] },
    accents: { ins: 'pizz', v: 0.30, lieu: 'droite', seuil: 0.35, lo: 62, accord: 3, motifs: ['....6...' + '....6...', '..5...5.' + '..5...5.'] },
    perc: {
      maracas: { v: 0.20, seuil: 0, m: ['5...3...' + '5...3...', '5.3.4.3.' + '5.3.4.3.'], r: '5.3.4.3.' + '5.3.4.4.' },
      grosse: { v: 0.44, seuil: 0.2, m: ['7.......' + '5.......', '8.....4.' + '6.......'], r: '7.......' + '5...5.6.' },
      caisse: { v: 0.18, seuil: 0.3, m: ['....4..2' + '....4.22', '..2.5.22' + '..2.5.23'], r: '..2.5.22' + '33444556' },
      tambourin: { v: 0.18, seuil: 0.45, m: ['....6...' + '....6...', '....6..3' + '....6.3.'], r: '....6...' + '6.6.6.6.' },
    },
    sections: {
      A: { acc: 'G D/F# Em C G/B C Am7 D', mel: 'd4:4 g4:6 a4:2 b4:4 | a4:6 b4:2 a4:8 | e4:4 g4:6 a4:2 b4:4 | c5:6 b4:2 g4:8 | d5:8 b4:4 g4:4 | e5:6 d5:2 c5:4 g4:4 | c5:4 b4:4 a4:4 e4:4 | a4:12 -:4' },
      F: { acc: 'G D/F# Em C G/B C D G', mel: 'd4:4 g4:6 a4:2 b4:4 | a4:6 b4:2 a4:8 | e4:4 g4:6 a4:2 b4:4 | c5:6 b4:2 g4:8 | d5:8 b4:4 g4:4 | e5:6 d5:2 c5:4 e5:4 | d5:4 c5:4 a4:4 f#4:4 | g4:12 -:4' },
      B: { acc: 'Em Bm C G Am Em C D', mel: 'b4:6 g4:2 e5:8 | d5:6 b4:2 f#4:8 | e4:4 g4:4 c5:4 e5:4 | d5:12 b4:4 | c5:6 b4:2 a4:4 c5:4 | b4:6 a4:2 g4:8 | e5:4 d5:4 c5:4 g4:4 | a4:4 b4:4 d5:8' },
      C: { acc: 'C D Em Em C D G G', mel: 'g5:4 e5:12 | f#5:4 d5:12 | b5:4 g5:12 | -:16 | c6:4 g5:12 | a5:4 f#5:12 | g5:4 d5:4 b4:8 | -:16' },
    },
    forme: [
      ['A', { mel: 'cor', ost: 1, basse: 2, perc: 0 }], ['F', { mel: 'cor', ost: 0, basse: 0, perc: 0, contre: 1 }],
      ['B', { mel: 'flute', oct: 1, ost: 2, basse: 1, perc: 1, contre: 1 }], ['F', { mel: 'violons', oct: 1, ost: 0, basse: 1, perc: 1, contre: 1, double: 'cor', doct: -1 }],
      ['C', { mel: 'celesta', ost: 1, basse: 2, perc: 0 }], ['B', { mel: 'violons', ost: 2, basse: 1, perc: 1, contre: 1 }],
      ['F', { mel: 'flute', oct: 1, ost: 0, basse: 0, perc: 1, contre: 1 }],
    ],
    m: { mel: 0.48, contre: 0.24, double: 0.28, seuilMel: 0 }, contre: 'violoncelles', final: null,
  },
  // ------------------------------------------------------------------ Boss : duel, mi mineur chromatique (transposé selon le monde)
  boss: {
    nom: 'Le Duel', bpm: 152, pas: 16, ton: 'e4', mode: 'min', gain: 1.03,
    nappe: { ins: 'tremolo', v: 0.24, lieu: 'loin', seuil: 0, lo: 55 },
    ost: { ins: 'spiccato', v: 0.48, lieu: 'gauche', seuil: 0, lo: 52, motifs: ['0.00.00.' + '0.0.1.2.', '00200200' + '20020123', '0..0..0.' + '.0..0.0.'] },
    basse: { ins: 'trombones', v: 0.50, lieu: 'sec', seuil: 0, motifs: ['R_.R_.R_' + '.R_.R_A_', 'R_R.R_R.' + 'R_R.5_A_', 'R___....' + 'R___....'] },
    accents: { ins: 'eclat', v: 0.46, lieu: 'droite', seuil: 0.35, lo: 43, motifs: ['8..8..8.' + '........', '8..8..8.' + '..8.8...'] },
    perc: {
      taiko: { v: 0.70, seuil: 0, m: ['9..9..9.' + '.6..6.6.', '9.69.69.' + '69.69.66'], r: '9.69.69.' + '99999999' },
      grosse: { v: 0.80, seuil: 0, m: ['9.......' + '8.......', '9.....7.' + '..8.8...'], r: '9..9..9.' + '9.9.9.9.' },
      tom: { v: 0.42, seuil: 0.3, m: ['....5...' + '..5...55', '..5..5..' + '5..5.555'], r: '..5..5..' + '66778899' },
      caisse: { v: 0.46, seuil: 0.45, m: ['....8...' + '....8...', '....9..3' + '..3.9.33'], r: '....9...' + '56677899' },
      charleyo: { v: 0.20, seuil: 0.62, m: ['7...7...' + '7...7...', '7...7...' + '7...7...'], r: '7...7...' + '7...7...' },
    },
    sections: {
      A: { acc: 'Em Em F Em C D F B', mel: 'e4:3 e4:3 g4:2 bb4:4 a4:4 | g4:6 f#4:2 e4:8 | f4:3 f4:3 a4:2 c5:4 a4:4 | b4:12 -:4 | c5:6 b4:2 g4:4 c5:4 | d5:6 c5:2 a4:4 d5:4 | f5:6 e5:2 c5:4 a4:4 | d#5:4 f#5:4 b4:8' },
      B: { acc: 'Am Em F C Am F B B', mel: 'e5:8 c5:4 a4:4 | b4:4 e5:4 g5:8 | a5:6 g5:2 f5:4 c5:4 | e5:12 g4:4 | a4:4 c5:4 e5:4 a5:4 | c6:6 a5:2 f5:8 | f#5:8 d#5:4 b4:4 | d#5:4 f#5:4 b5:8' },
      C: { acc: 'Em Em F Em Em Em F B', mel: 'e4:2 -:1 e4:2 -:1 e4:2 -:2 f4:2 -:2 e4:2 | -:16 | f4:2 -:1 f4:2 -:1 f4:2 -:2 g#4:2 -:2 f4:2 | -:16 | g4:2 -:1 g4:2 -:1 g4:2 -:2 a4:2 -:2 g4:2 | b4:2 -:1 b4:2 -:1 bb4:2 -:2 b4:2 -:2 g4:2 | a4:4 c5:4 f5:8 | f#5:8 d#5:8' },
    },
    forme: [
      ['A', { mel: 'trombones', ost: 0, basse: 0, perc: 0 }], ['A', { mel: 'trompette', ost: 0, basse: 0, perc: 1, contre: 1, double: 'trombones' }],
      ['B', { mel: 'violons', ost: 1, basse: 1, perc: 1, contre: 1, double: 'soprano' }], ['C', { mel: 'chant', ost: 2, basse: 2, perc: 1 }],
      ['A', { mel: 'trompette', ost: 1, basse: 0, perc: 1, contre: 1, double: 'violons' }], ['B', { mel: 'trompette', ost: 1, basse: 1, perc: 1, contre: 1, double: 'soprano' }],
    ],
    m: { mel: 0.50, contre: 0.28, double: 0.32, seuilMel: 0.08 }, contre: 'trombones', final: 'trompette',
  },
};
// Transposition du thème de boss selon le monde (demi-tons), pour que chaque duel ait sa couleur.
export const TRANSPO_BOSS = [0, -2, 1, -1, 3, -3, 2, 4, -4, 5];
