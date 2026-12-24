// Icônes maison : aplats épais, contour encre, grille 48×48.
// Noms : 'arme:tesla', 'el:feu', 'fam:nuee', 'pouvoir:ruee', 'ult:temps', 'relique:corne', 'mode:siege', 'mut:brume',
// 'heros:azur', 'ennemi:rat', 'boss:ver', et sans préfixe les champs `ic` de perks.js / tech.js et l'interface ('or', 'cadenas'…).
const K = '#141a33';
const AZ = '#2f7bff', AZF = '#0b3fbf', AZC = '#9cc6ff', LA = '#f2b63c', LAC = '#ffe08f', LAF = '#b5761a', CA = '#e3212f', CAF = '#8f0f1e', CAC = '#ff6b6b',
  PI = '#d8cdb8', PIC = '#f3ead8', PIF = '#9c8f78', FE = '#8c9ab5', FEC = '#d3dcea', FEF = '#4c5874', BO = '#b06f35', BOC = '#d39752', BOF = '#73421c',
  BL = '#ffffff', VE = '#45c76a', VEC = '#a5f0ae', VEF = '#1f7d43', GI = '#7fe3ff', GIC = '#dcf8ff', GIF = '#2a9fd0', FU = '#ff6a2a', FUC = '#ffc23d', FUF = '#c22f14',
  AR = '#d07bff', ARC = '#f0ccff', ARF = '#7a35b0', AC = '#a6f03c', ACF = '#5b9a12', PE = '#f3c49b', TU = '#6fffd2', FO = '#8fa8ff', NO = '#2a3358';

// --- petites aides de tracé. Sans suffixe : contour encre. Suffixe n : aplat nu.
const S = `stroke="${K}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
const p = (d, f) => `<path d="${d}" fill="${f}" ${S}/>`;
const n = (d, f, o) => `<path d="${d}" fill="${f}"${o ? ` opacity="${o}"` : ''}/>`;
const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${S}/>`;
const cn = (x, y, r, f, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${o ? ` opacity="${o}"` : ''}/>`;
const el = (x, y, a, b, f) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${S}/>`;
const r = (x, y, w, h, q, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" ${S}/>`;
const rn = (x, y, w, h, q, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`;
const l = (d, k, w = 3) => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`; // trait nu
const t = (d, k, w = 4) => l(d, K, w + 5) + l(d, k, w); // trait cerné
const g = (tr, ...x) => `<g transform="${tr}">${x.join('')}</g>`;
const rot = (a, ...x) => g(`rotate(${a} 24 24)`, ...x);
const f1 = (v) => Math.round(v * 10) / 10;
function star(x, y, R, q, k = 5, a0 = -90) { let d = ''; for (let i = 0; i < k * 2; i++) { const a = (a0 + i * 180 / k) * Math.PI / 180, m = i % 2 ? q : R; d += (i ? 'L' : 'M') + f1(x + Math.cos(a) * m) + ' ' + f1(y + Math.sin(a) * m); } return d + 'Z'; }
function gear(x, y, R, q, k) { let d = ''; for (let i = 0; i < k; i++) for (const [o, m] of [[-0.3, q], [-0.19, R], [0.19, R], [0.3, q]]) { const a = (i + o) / k * Math.PI * 2; d += (d ? 'L' : 'M') + f1(x + Math.cos(a) * m) + ' ' + f1(y + Math.sin(a) * m); } return d + 'Z'; }
const oeil = (x, y, k = BL) => rn(x - 1.6, y - 1.8, 3.2, 3.6, 1.6, k);
const flamme = (x, y, s, a = FU, b = FUC) => g(`translate(${x} ${y}) scale(${s})`, p('M0 -17C2 -9 12 -5 12 5A12 12 0 0 1 -12 5C-12 0 -9 -3 -7 -7C-6 -4 -4 -3 -3 -3C-4 -8 -2 -13 0 -17Z', a), n('M1 -4C2 0 6 2 6 7A6 6 0 0 1 -6 7C-6 3 -1 1 1 -4Z', b));
const eclair = (x, y, s, k = FO, h = BL) => g(`translate(${x} ${y}) scale(${s})`, p('M4 -19L-13 3H-3L-6 19L13 -5H2Z', k), l('M0 -9L-6 -0.5', h, 2.6));
const flocon = (x, y, s, k = GI) => g(`translate(${x} ${y}) scale(${s})`, ...['', K].map((_, i) => [0, 60, 120].map((a) => g(`rotate(${a})`, l('M0 -17V17M-5 -14L0 -9L5 -14M-5 14L0 9L5 14', i ? k : K, i ? 3.6 : 8.4))).join('')));
const crane = (x, y, s, k = PIC) => g(`translate(${x} ${y}) scale(${s})`, p('M-13 -3A13 13 0 0 1 13 -3C13 3 10 5 8 6V13H-8V6C-10 5 -13 3 -13 -3Z', k), cn(-5, -1, 3.8, K), cn(5, -1, 3.8, K), n('M0 3L2 7H-2Z', K), l('M-3 9V12.5M3 9V12.5', K, 2));
const goutte = (x, y, s, k, h) => g(`translate(${x} ${y}) scale(${s})`, p('M0 -17C4 -9 12 -3 12 5A12 12 0 0 1 -12 5C-12 -3 -4 -9 0 -17Z', k), l('M-6 5A6 6 0 0 0 -1 11', h, 3));
const bombe = (x, y, s, k = NO) => g(`translate(${x} ${y}) scale(${s})`, t('M7 -8C9 -14 13 -14 15 -12', BOC, 2.4), r(1, -12, 9, 7, 2, FE), c(0, 3, 13, k), l('M-7 0A8 8 0 0 1 -2 -5', AZC, 3), p(star(16, -13, 6.5, 2.8, 6), FUC));
const casque = (k, h, crete) => (crete ? p('M24 4C31 2 41 6 43 15C38 11 32 11 28 12L22 12Z', crete) : '') + p('M12 24H36V36C36 41 31 44 24 44S12 41 12 36Z', K) + rn(16.4, 30, 5, 3.4, 1.7, BL) + rn(26.6, 30, 5, 3.4, 1.7, BL) + p('M8 25C8 13 14 7 24 7S40 13 40 25V38L34 42V27H14V42L8 38Z', k) + l('M14 20C15 15 17.4 12.6 21 11.6', h, 3) + p('M5 22.6H43V28H5Z', h);
const ecu = (x, y, s, k, h, m = '') => g(`translate(${x} ${y}) scale(${s})`, p('M-16 -15Q-7 -13 0 -18Q7 -13 16 -15V-1C16 9 8 15 0 19C-8 15 -16 9 -16 -1Z', k), n('M0 -14Q-6 -10.5 -12.5 -11.5V-1C-12.5 7 -6 12 0 15Z', h), m);
const boulon = (x, y) => cn(x, y, 1.6, K);
const tonneau = p('M10 12Q24 8 38 12Q43 24 38 36Q24 40 10 36Q5 24 10 12Z', BO) + n('M11.5 14Q24 10.5 36.5 14L37.5 18Q24 14 10.6 18Z', BOC) + l('M9 30Q24 33.5 39 30', BOF, 2) + p('M14 9.8L19 9.2Q16 24 19 38.8L14 38.2Q10.5 24 14 9.8Z', FE) + p('M34 9.8L29 9.2Q32 24 29 38.8L34 38.2Q37.5 24 34 9.8Z', FE);
const piece = c(24, 24, 19, LA) + cn(24, 24, 13.6, LAC) + l('M16.5 24.5L24 17L31.5 24.5M16.5 32.5L24 25L31.5 32.5', LAF, 4);
const epee = (lame = FEC, garde = LA) => p('M21 6L24 2L27 6V30H21Z', lame) + l('M24 8V27', FE, 1.8) + p('M14 29H34V34H14Z', garde) + r(21.4, 34, 5.2, 9, 1.5, BO) + c(24, 44, 2.6, garde);
const coffre = (k, h, f, b = LA) => p('M5 24V17C5 11 9 8 14 8H34C39 8 43 11 43 17V24Z', k) + n('M8 20V17C8 13 11 11 14 11H34C37 11 40 13 40 17V20Z', h) + r(5, 23, 38, 17, 2, k) + rn(6.5, 35, 35, 4, 1, f) + p('M10 8.6H15V40H10ZM33 8.6H38V40H33Z', b) + r(19, 19, 10, 12, 2, b) + cn(24, 24, 2, K) + rn(23, 24.5, 2, 4, 1, K);
const fleche = (d, k = LA, w = 5) => t(d, k, w);

// --- armes : dessinées à l'horizontale puis inclinées
const ARMES = {
  mousquet: rot(-38, r(17, 20, 29, 5.4, 1, FE), l('M19 21.6H44', FEC, 1.8), p('M2 27L11 21H30V26H22L17 28L10 35L3 34Z', BO), l('M6 29L12 24.4H20', BOC, 2.2), r(28, 18.8, 4, 8, 1, LA), l('M18 29Q20 33 23 28', K, 2.4), r(17, 15.8, 6, 5, 1, LA)),
  tromblon: rot(-32, p('M17 19H30L44 11V34L30 27H17Z', LA), n('M19 21H30L42 14V18L30 23.5H19Z', LAC), el(44, 22.5, 3.2, 11.6, NO), p('M2 27L11 19H20V28L10 36L3 35Z', BO), l('M6 29L13 22.4H17', BOC, 2.4), r(25, 17.4, 4.4, 11, 1, FE), l('M17 30Q19 35 23 29', K, 2.4)),
  arbalete: rot(-32, l('M33 5L15 23L33 41', PIC, 2), p('M3 25L9 20H40V26H18L11 33L4 32Z', BO), l('M8 26L12 23H34', BOC, 2), t('M30 4C38 10 40 17 40 23S38 36 30 42', FE, 4.4), l('M14 19.6H44', K, 5.6), l('M14 19.6H44', FEC, 2.4), p('M42 14.6L48 19.6L42 24.6Z', FEC)),
  flammes: rot(-28, r(4, 24, 17, 11, 5, CA), l('M8 27.6H15', CAC, 2.6), r(8, 17, 22, 7, 2, FE), l('M11 19.4H27', FEC, 1.8), r(18, 22, 5, 9, 2, FEF), p('M29 15H34V26H29Z', LA), p('M35 20.5C38 14 41 16 42 9C47 15 47 27 40 30C37 31 35 27 35 20.5Z', FU), n('M38 22C39.5 19 41.5 19.6 42.2 17C44 21 43 26 40 27C38.4 27 37.6 25 38 22Z', FUC)),
  roquette: rot(-32, r(3, 17, 30, 13, 3, VEF), n('M5.6 19.4H31V22.4H5.6Z', VE), r(8, 15.6, 4.4, 15.8, 1, FE), r(24, 15.6, 4.4, 15.8, 1, FE), r(13, 30, 5, 9, 2, BO), r(32, 19.4, 6, 8, 0, FEC), p('M37 18L47 23.4L37 29Z', CA), l('M39 21.6L42 23', CAC, 2), r(14, 11.4, 7, 5, 1, FEF)),
  gatling: rot(-30, r(20, 14.4, 25, 5, 1, FE), r(20, 25.4, 25, 5, 1, FE), r(18, 19.8, 28, 5.6, 1, FEC), r(37, 12.6, 4.4, 19.4, 1, LA), r(4, 14, 18, 18, 4, FEF), n('M7 17H19V20H7Z', FE), c(12, 32, 6.6, LA), cn(12, 32, 2.6, LAF), l('M13 14C13 9 18 9 20 12', K, 3)),
  givre: rot(-30, p('M16 17H33V30H16Z', FE), n('M18.5 19.2H31V22H18.5Z', FEC), r(3, 16, 14, 16, 5, GIF), l('M7 20.4H12', GI, 3), p('M32 15L38 11L39 18L47 16L41 23.4L47 31L39 29L38 36L32 32Z', GI), n('M34.5 18L37 16V21L41 20L37.5 24H34.5Z', GIC), r(20, 30, 5, 8, 2, BO)),
  tesla: rot(-30, r(3, 18.6, 15, 10, 3, BO), l('M6 21.4H14', BOC, 2.2), r(16, 14, 5, 19, 2, LA), r(22.4, 16, 4.6, 15, 2, LA), r(28.4, 18, 4.4, 11, 2, LA), c(39, 23.4, 6.6, FO), cn(37, 21.4, 2.2, BL), l('M43.6 16L46 12M46 23.6H48M43.6 31L46 35', FO, 2.6)),
  boomerang: p('M6 8C22 4 40 12 43 40C43.6 44 38 45 36.6 41C33 28 24 19 10 16C4 15 2 9 6 8Z', FEC) + n('M9 9.8C22 8 36 15 39.8 34C33 20 22 13 9 12Z', BL) + p('M23 11.4L30 15.6L25 22.6L18.4 18.4Z', AZ) + l('M8 24C15 26 21 31 24 40', GIF, 2.8) + l('M4 33C8 34 12 37 14 42', GIF, 2.8),
  mortier: p('M4 41H44V46H4Z', BOF) + g('rotate(-52 22 32)', r(8, 23, 30, 17, 4, FEF), n('M11 25.8H35V29.4H11Z', FE), r(33, 21, 6, 21, 2, LA)) + t('M20 41L29 31', BO, 4) + c(38, 9, 6.4, NO) + cn(36, 7, 1.9, AZC),
  laser: rot(-30, r(3, 17, 24, 13, 5, PIC), n('M6 24H25V27.4H6Z', PI), r(11, 29, 6, 9, 2, FEF), p('M26 14H32V33H26Z', LA), c(35, 23.5, 7, '#ff7be0'), cn(33, 21.4, 2.4, BL), l('M42 23.5H49', '#ff7be0', 5), l('M42 23.5H49', BL, 2), p('M9 17C10 10 19 10 20 17Z', '#ff7be0')),
  acide: rot(-28, r(4, 13, 18, 22, 6, ACF), n('M7 23H19V29C19 31 17 32 13 32S7 31 7 29Z', AC), l('M8 18V20', BL, 3), r(21, 20, 13, 7, 1, FE), l('M23 22.4H32', FEC, 1.8), p('M33 17H38V30H33Z', LA), r(10, 9, 6, 5, 1, FE)) + goutte(41, 14, 0.36, AC, BL) + goutte(37, 32, 0.28, AC, BL),
  essaim: rot(-24, r(4, 11, 25, 26, 3, FEF), n('M6.6 13.6H26.4V17H6.6Z', FE), ...[[24, 17], [24, 31]].map(([x, y]) => r(x, y - 3.4, 13, 7, 0, FEC) + p(`M${x + 12} ${y - 5}L${x + 21} ${y}L${x + 12} ${y + 5}Z`, CA)), c(11, 24, 3.4, LA), cn(19, 24, 2, FUC)),
  disques: p(gear(24, 24, 21, 15.5, 11), FEC) + c(24, 24, 11, TU) + cn(24, 24, 4.6, K) + cn(24, 24, 2, BL) + l('M17.6 21A7.4 7.4 0 0 1 21.6 17', BL, 2.6),
  rail: rot(-30, l('M20 23.6H48', GI, 8), l('M22 23.6H48', BL, 3), r(17, 12.4, 27, 6.2, 1, FEC), r(17, 28.6, 27, 6.2, 1, FEC), rn(19, 32, 23, 2, 1, FE), r(2, 14, 18, 19, 4, AZF), n('M5 17H17V20.4H5Z', AZ), r(28, 10.6, 4.4, 9.6, 1, LA), r(28, 27, 4.4, 9.6, 1, LA), r(7, 32, 5, 7, 2, FEF)),
  vide: t('M6 42L15 33', FE, 5) + t('M14 34C5 25 9 9 22 6', LA, 4) + t('M14 34C23 43 39 39 42 26', LA, 4) + c(27, 21, 13, ARF) + cn(27, 21, 8.4, K) + l('M18 24C22 31 33 29 36 20', AR, 3) + l('M22 16C25 13 29 13 31 15', ARC, 2.4) + cn(27, 21, 2.6, BL),
};
const ELEM = {
  balle: rot(38, p('M15 22C15 11 20 4 24 3C28 4 33 11 33 22V36H15Z', LA), n('M18.6 22C18.6 14 21 9 23 7.4V34H18.6Z', LAC), r(13.6, 34, 20.8, 9, 2, BO)),
  percant: rot(45, p('M24 1L35 19L27.6 17V45H20.4V17L13 19Z', FEC), n('M24 6L30 15L25 13.6V42H24Z', FE)),
  explosif: p(star(24, 24, 22, 13, 9), FU) + p(star(24, 24, 13, 7.6, 8, -70), FUC) + cn(24, 24, 4.4, BL),
  feu: flamme(24, 26, 1.3),
  givre: flocon(24, 24, 1.12),
  foudre: eclair(24, 24, 1.12),
  acide: goutte(23, 25, 1.2, AC, BL) + c(40, 12, 4, AC) + c(8, 14, 2.8, AC),
  arcane: p('M24 2C26 16 32 22 46 24C32 26 26 32 24 46C22 32 16 26 2 24C16 22 22 16 24 2Z', AR) + n('M24 11C25 19 29 23 37 24C29 25 25 29 24 37C23 29 19 25 11 24C19 23 23 19 24 11Z', ARC),
};
const fantome = (k, h) => p('M8 42V21A16 16 0 0 1 40 21V42L34.6 37L29.4 42L24 37L18.6 42L13.4 37Z', k) + l('M13 24V21A11 11 0 0 1 19 11.6', h, 3) + el(18.6, 21.5, 2.5, 3.6, K) + el(29.4, 21.5, 2.5, 3.6, K) + el(24, 29.6, 2.6, 2.2, K);
const ailes = (k, h) => p('M24 17C19 8 11 6 2 9C5 14 5 18 3 24C8 22 11 24 12 29C16 25 20 27 24 34C28 27 32 25 36 29C37 24 40 22 45 24C43 18 43 14 46 9C37 6 29 8 24 17Z', k) + l('M12 12C15 14 17 17 18 23M36 12C33 14 31 17 30 23', h, 2.6);
const tour = (k, h) => p('M10 6H16V11H21V6H27V11H32V6H38V19L35 22V43H13V22L10 19Z', k) + n('M12.4 14H35.6V18L33.6 20H14.4L12.4 18Z', h) + p('M20 43V35A4 4 0 0 1 28 35V43Z', K) + rn(22.2, 24, 3.6, 6, 1.8, K) + l('M16 27H18.6M30 33H32.6', PIF, 2.2);
const cornu = (k, h, o = PIC) => p('M13 22C5 22 1 14 3 5C6 11 11 12 17 12ZM35 22C43 22 47 14 45 5C42 11 37 12 31 12Z', o) + p('M11 24C11 14 16 9 24 9S37 14 37 24V34L30 43H18L11 34Z', k) + l('M16 21C16.4 17 18 15 21 13.6', h, 3) + n('M15 23L22.6 27V31L15 28.4ZM33 23L25.4 27V31L33 28.4Z', K) + cn(19.6, 27.6, 1.5, FUC) + cn(28.4, 27.6, 1.5, FUC) + l('M20.4 35.6V40M24 35.6V41M27.6 35.6V40', K, 2.4);
const plastron = (k, h) => p('M9 9L17 5C19 10 29 10 31 5L39 9L42 20L37 22V36C37 41 30 44 24 44S11 41 11 36V22L6 20Z', k) + n('M12 12L16 9.4C18 13 21 14 23 14V40C18 40 14 38 14 35V20Z', h) + l('M24 13V43M13.4 30Q24 35 34.6 30', FEF, 2.4) + boulon(18, 20) + boulon(30, 20);
const dents = (x, y) => n(`M${x} ${y}L${x + 2} ${y + 4}L${x + 4} ${y}Z`, BL);
function rat() { return p('M8 20A8 8 0 1 1 19 11C24 10 29 12 33 16L46 27C48 30 45 33 42 33L30 37C18 39 9 34 8 24Z', CA) + cn(13, 14.6, 4, CAC) + p('M20 14A7 7 0 1 1 31 16', CA) + cn(26, 13, 3, CAC) + oeil(31, 23.6) + cn(44, 29, 2.4, K) + dents(35, 34); }
const FAM = {
  leger: casque(CA, CAC),
  nuee: g('translate(1 3) scale(.66)', rat()) + g('translate(17 -1) scale(.66)', rat()) + g('translate(10 17) scale(.66)', rat()),
  blinde: plastron(FE, FEC),
  bouclier: ecu(24, 25, 1.12, CA, CAC, c(0, -1, 5, LA) + l('M0 -13V-7M0 5V12', K, 2.4)),
  volant: ailes(CA, CAC),
  spectral: fantome('#cfe6ff', BL),
  structure: tour(PI, PIC),
  boss: cornu(CA, CAC),
};
const POUV = {
  grenade: t('M24 13V8H34C38 8 40 12 38 18', FEC, 3) + r(18, 10, 12, 7, 2, FE) + el(24, 29, 13, 15, VEF) + l('M15.6 26C16 21 18 19 21 18', VEC, 3) + l('M12 29H36M24 16V43M17 18Q13.6 29 17 40M31 18Q34.4 29 31 40', K, 2),
  bouclier: g('translate(-9 4)', ecu(24, 24, 0.78, AZF, AZ)) + g('translate(9 4)', ecu(24, 24, 0.78, AZF, AZ)) + ecu(24, 23, 1.06, AZ, AZC, l('M-7 0L0 -6L7 0M-7 8L0 2L7 8', BL, 3.4)),
  ruee: l('M3 16H13M1 25H11M5 34H14', AZC, 3.4) + p('M20 5L31 6L30 24L43 32C47 35 45 41 41 41H17L16 24Z', BO) + n('M22 8L28 8.4L27.4 16H21Z', BOC) + r(14, 39, 30, 5, 2, LA) + l('M21 21H29M22 27L31 27', K, 2.2),
  tourelle: t('M24 28L12 44M24 28L36 44M24 28V44', FE, 3.6) + p('M8 14H26V30H12C9 30 8 28 8 26Z', AZ) + n('M10.4 16.4H23.6V20H10.4Z', AZC) + r(25, 13.6, 20, 5, 1, FEC) + r(25, 22.4, 20, 5, 1, FEC) + c(17, 25, 2.6, LA),
  clairon: rot(-20, p('M3 20H26L43 9V38L26 27H3Z', LA) + n('M5.6 21.4H27L41 13V17L27.6 23.6H5.6Z', LAC) + el(43.4, 23.5, 3, 14.4, LAF) + t('M10 27C10 37 27 37 27 27', LA, 3) + r(0.6, 18, 4, 11, 1.6, FEC)),
  leurre: t('M24 34V46M15 46H33', BO, 3.6) + p('M13 24H35L33 40H15Z', BOC) + l('M17 30L31 34M31 30L17 34', BOF, 2) + c(24, 15, 10.4, PI) + l('M17 13L21 17M21 13L17 17M27 13L31 17M31 13L27 17M20 21.4H28', K, 2.2) + p('M12 12C14 3 34 3 36 12Z', AZ) + t('M5 30L13 27M43 30L35 27', BOC, 3),
};
const ULT = {
  bombardement: g('translate(-6 0) rotate(22 24 16) scale(.8)', p('M16 1H32L30 9H18Z', CA), p('M13 9H35V29C35 38 28 45 24 45S13 38 13 29Z', FEF), l('M18.4 15V29', FE, 3.4), p('M13 19H35V24H13Z', LA)) + g('translate(17 7)', p(star(17, 27, 13, 7, 9), FU), p(star(17, 27, 7, 3.6, 7), FUC)),
  barils: g('translate(-3 -4) rotate(-18 14 16) scale(.56)', tonneau) + g('translate(21 -1) rotate(16 14 16) scale(.56)', tonneau) + g('translate(9 21) scale(.6)', tonneau) + l('M12 1V4M36 2V6', FUC, 3),
  blizzard: flocon(24, 24, 1.24, GI) + c(24, 24, 5, BL),
  phalange: t('M9 4V28M39 4V28', BOC, 3) + p('M9 1L13 9H5ZM39 1L43 9H35Z', FEC) + g('translate(-10 4)', ecu(24, 24, 0.8, AZF, AZ)) + g('translate(10 4)', ecu(24, 24, 0.8, AZF, AZ)) + ecu(24, 26, 1, LA, LAC, l('M0 -10V10M-9 -2H9', LAF, 4)),
  temps: r(10, 3, 28, 6, 2, LA) + r(10, 39, 28, 6, 2, LA) + p('M14 9H34C34 18 28 20 28 24S34 30 34 39H14C14 30 20 28 20 24S14 18 14 9Z', GIC) + n('M17 14H31C30 18 26 20 24 22C22 20 18 18 17 14ZM17 38C18 33 22 32 24 30C26 32 30 33 31 38Z', AR),
  reveil: p('M5 45V41C10 38 38 38 43 41V45Z', BOF) + p('M17 41L16 27L10 20C8 17 12 14 15 17L19 21L17 9C17 6 21 5.6 22 9L24 18L25.6 8C26.4 5 30.4 5.6 30 9L29.4 19L33 12C35 9 38.6 11 37 14L33 27L32 41Z', VE) + l('M20 27L21 37', VEC, 3) + cn(7, 10, 2.4, VEC) + cn(42, 24, 2, VEC) + cn(6, 30, 1.6, VEC),
};
const REL = {
  corne: p('M4 14C12 8 16 24 28 26C36 27 40 20 42 9L46 12C47 30 38 42 25 41C11 40 10 22 4 20Z', PIC) + n('M41 17C38 27 33 31 26 30C20 29 17 24 14 20C17 30 20 37 27 37C36 37 42 28 41 17Z', PI) + p('M12 15L16 12L22 20L15 27C13 23 12.4 19 12 15Z', LA) + p('M38 7L47 10L46 17L38 15Z', LA) + p('M1 12H6V22H1Z', LA),
  silex: p('M10 26L20 10L37 14L42 30L29 43L13 39Z', FEF) + n('M21 13L34 16L28 25L16 26Z', FE) + n('M28 25L38 30L28 39L20 36Z', '#3a4562') + g('translate(1 -2)', flamme(37, 11, 0.62)) + p(star(9, 12, 6, 2.4, 4), FUC),
  rouage: p(gear(24, 24, 22, 16, 9), LA) + c(24, 24, 9, LAF) + cn(24, 24, 5, K) + l('M12 22A13 13 0 0 1 20 12', LAC, 3) + goutte(39, 9, 0.44, FEF, FEC),
  botte: p('M11 3H28V25C32 29 43 29 44 37V41H11Z', BO) + n('M13.6 9H18V34H13.6Z', BOC) + r(9, 3, 21, 7, 2, LA) + p('M9 39H45V45H33V43H22V45H9Z', FE) + l('M21 18H28M21 24H28', K, 2.2) + p('M35 32C40 31 44 33 44 39H34Z', FEC),
  bourse: p('M17 14C5 22 3 32 7 39C10 45 38 45 41 39C45 32 43 22 31 14Z', BO) + l('M11 34C10 28 13 23 17 20', BOC, 3.4) + p('M15 5L20 8L24 4L28 8L33 5L31 14H17Z', BOC) + r(14, 12.4, 20, 5, 2.4, CA) + c(27, 31, 7, LA) + l('M23.6 32L27 28.6L30.4 32', LAF, 2.6),
  oeil: p('M2 24C10 11 38 11 46 24C38 37 10 37 2 24Z', PIC) + c(24, 24, 10, LA) + cn(24, 24, 5, K) + cn(21, 20.6, 2.6, BL) + l('M3 14C12 4 34 3 45 12', LAF, 4) + l('M3 14C12 4 34 3 45 12', K, 0),
  plume: p('M8 44C10 24 20 6 42 4C44 18 34 33 16 36Z', FEC) + n('M13 34C16 22 24 12 38 7C28 15 20 24 16 33Z', BL) + l('M8 44C14 30 24 18 36 9', K, 2.4) + p('M42 4C43 10 41 16 38 21L30 12Z', BOF),
  marteau: rot(35, r(20.6, 17, 6.8, 30, 2, BO), l('M23 26V43', BOC, 2), r(7, 4, 34, 16, 3, FE), n('M9.6 6.4H38.4V10H9.6Z', FEC), r(5, 2.6, 7, 18.8, 2, LA), r(36, 2.6, 7, 18.8, 2, LA)),
  ecaille: p('M24 3C38 8 43 20 38 32C35 39 29 43 24 46C19 43 13 39 10 32C5 20 10 8 24 3Z', CAF) + n('M24 7C34 12 38 21 34 30C32 35 28 39 24 42Z', CA) + l('M24 8V41M24 18L33 14M24 27L34 24M24 35L30 33M24 18L15 14M24 27L14 24M24 35L18 33', K, 2),
  clepsydre: r(9, 3, 30, 6, 2, LA) + r(9, 39, 30, 6, 2, LA) + l('M11 9V39M37 9V39', LAF, 3) + p('M14 9H34C34 18 28 20 28 24S34 30 34 39H14C14 30 20 28 20 24S14 18 14 9Z', GIC) + n('M17 15H31C30 18 26 20 24 22C22 20 18 18 17 15ZM17 38C18 34 22 33 24 31C26 33 30 34 31 38Z', AZ),
  etendard: t('M10 4V46', BO, 3.4) + p('M12 6H43L36 17L43 28H12Z', AZ) + n('M14.4 8.6H38L36.6 11H14.4Z', AZC) + p('M18 21L19 13L23 16.6L26 11.6L29 16.6L33 13L34 21Z', LA) + c(10, 4, 3, LA) + l('M14 31V35M20 31V37M26 31V35', LA, 2.6),
  dent: t('M8 9C14 17 34 17 40 9', BO, 2.4) + r(17, 11, 14, 9, 2, LA) + p('M16 19H32C33 32 27 41 20 46C22 38 16 30 16 19Z', PIC) + n('M27 21.6H29.6C30 31 27 37 24 40C27 34 28 28 27 21.6Z', PI),
  poudre: p('M13 11Q24 8 35 11Q40 25 35 41Q24 44 13 41Q8 25 13 11Z', FEF) + p('M11.6 16Q24 13 36.4 16V22Q24 19 11 22ZM11 32Q24 35 37 32L36 38Q24 41 12 38Z', LA) + n('M20 25L24 22L28 25V29H20Z', CA) + t('M24 9C24 4 30 2 33 4', BOC, 2.2) + p(star(36, 5, 6, 2.6, 6), FUC),
  cendre: p('M10 17H38C42 28 36 40 31 43H17C12 40 6 28 10 17Z', BOF) + n('M12.6 20H18C16 28 18 36 21 40H18C13 37 9.6 28 12.6 20Z', BO) + r(7, 13, 34, 6, 2, LA) + g('translate(0 -5)', flamme(24, 9, 0.62)) + l('M14 29L19 25L24 29L29 25L34 29', LA, 3),
  cristal: p('M24 2L35 13V31L24 46L13 31V13Z', GI) + n('M24 6L16 14V30L24 41Z', GIC) + l('M13 13L24 18L35 13M24 18V46', GIF, 2) + p('M10 24L15 29V38L10 44L4 38V29ZM38 24L44 29V38L38 44L33 38V29Z', GIF),
  bobine: r(10, 39, 28, 6, 2, BO) + r(13, 13, 22, 26, 3, BOF) + l('M12 18H36M12 23.6H36M12 29.2H36M12 34.8H36', LA, 3.6) + r(10, 8, 28, 6, 2, BO) + eclair(24, 23, 0.86),
  aiguille: rot(40, p('M24 1L29 13L27 40H21L19 13Z', FEC), n('M24 5L21.4 13L22.4 38H24Z', BL), r(16, 37, 16, 9, 3, LA), el(24, 14, 1.5, 4, K)),
  fiole: r(18, 3, 12, 7, 2, BO) + p('M19 10H29V20L40 37C42 42 39 45 35 45H13C9 45 6 42 8 37L19 20Z', GIC) + n('M16 29H32L37.6 38C38.6 41 37 42.4 34.6 42.4H13.4C11 42.4 9.4 41 10.4 38Z', AC) + cn(20, 36, 2.6, ACF) + cn(28, 33.6, 2, ACF) + l('M22 14V20', BL, 2.6),
  trophee: p('M4 40H44V46H4Z', BO) + g('translate(4.6 -1) scale(.82)', cornu(CA, CAC)),
  coeur: p('M24 44C6 32 2 22 6 13C10 5 20 6 24 14C28 6 38 5 42 13C46 22 42 32 24 44Z', PIF) + n('M24 40C10 30 6 22 9 15C12 10 19 11 22 17L18 24L25 29Z', PI) + l('M24 14L18 24L26 29L22 37M26 29L36 24', FU, 3.4),
  grimoire: p('M7 6H36C39 6 41 8 41 11V38H12C9 38 7 40 7 42Z', BOF) + n('M9.6 8.6H14V36H9.6Z', BO) + p('M7 42C7 38 9 38 12 38H41V45H12C9 45 7 45 7 42Z', PIC) + p(star(27, 21, 11, 4.8, 8), LA) + cn(27, 21, 3, BOF) + r(37, 18, 7, 7, 2, LA),
  crane: crane(24, 24, 1.42) + cn(16.9, 22.6, 2, VE) + cn(31.1, 22.6, 2, VE),
  soleil: p(star(24, 24, 23, 15, 12), FUC) + c(24, 24, 13, LA) + cn(24, 24, 9, LAC) + l('M18.6 25L24 19.6L29.4 25M18.6 31L24 25.6L29.4 31', LAF, 3),
  couronne: p('M6 40L3 14L14 24L24 6L34 24L45 14L42 40Z', LA) + n('M9 34L7.4 21L14 28L24 12L24 34Z', LAC) + p('M6 35H42V43H6Z', CA) + c(24, 6, 3.4, CA) + c(3.6, 14, 2.8, CA) + c(44.4, 14, 2.8, CA) + cn(16, 39, 2, FUC) + cn(24, 39, 2, FUC) + cn(32, 39, 2, FUC),
};
const MODE = {
  assaut: rot(-42, epee()) + rot(42, epee()),
  defense: p('M3 14H10V20H16V14H22V20H26V14H32V20H38V14H45V43H3Z', PI) + n('M5.4 22.6H42.6V26H5.4Z', PIC) + l('M4 32H44M14 26V32M28 26V32M20 32V42M35 32V42', PIF, 2.4) + t('M24 14V3', BO, 2.4) + p('M25 2H37L33.6 6L37 10H25Z', AZ),
  poursuite: g('translate(-6 -4) scale(.62)', casque(CA, CAC)) + g('translate(-6 20) scale(.62)', casque(CA, CAC)) + g('translate(20 9) scale(.7)', casque(AZ, AZC)) + l('M22 14H28M22 40H28', BL, 2.6),
  arene: el(24, 27, 22, 16, PI) + el(24, 25, 15, 9.6, '#e8b768') + l('M5 30Q24 48 43 30', PIF, 2) + g('translate(9 3) scale(.62)', rot(-42, epee()) + rot(42, epee())),
  siege: p('M3 8H9V13H14V8H20V18H28V8H34V13H39V8H45V44H3Z', PIF) + n('M5.4 15.6H17.6V19H5.4ZM30.4 15.6H42.6V19H30.4Z', PI) + p('M14 44V30A10 10 0 0 1 34 30V44Z', BOF) + l('M19 24V44M24 21V44M29 24V44M14 33H34M14 39H34', FE, 2.6),
  boss: cornu(CA, CAC),
  infini: l('M24 24C18 14 6 14 6 24S18 34 24 24S42 14 42 24S30 34 24 24', K, 13) + l('M24 24C18 14 6 14 6 24S18 34 24 24S42 14 42 24S30 34 24 24', LA, 7.6) + l('M9 20.6C10.4 18 13.6 18 16 19.4M33 19C35.6 17.8 38 18.6 39 20.6', LAC, 2.4),
  defi: r(5, 8, 38, 36, 5, PIC) + p('M5 19V13C5 10 7 8 10 8H38C41 8 43 10 43 13V19Z', CA) + t('M15 5V12M33 5V12', FEC, 3) + p(star(24, 31, 10.4, 4.6), LA),
};
const MUT = {
  veloce: l('M4 14H14M2 24H12M4 34H14', CAC, 3.4) + p('M16 9L30 24L16 39H25L41 24L25 9Z', CA),
  geants: p('M9 46C9 28 14 23 24 23S39 28 39 46Z', CA) + p('M12 20C12 9 16 3 24 3S36 9 36 20V24H12Z', CAF) + n('M15.6 14H32.4V18H15.6Z', K) + cn(20, 16, 1.6, FUC) + cn(28, 16, 1.6, FUC) + p('M2 46C2 39 4 37 7 37S12 39 12 46ZM36 46C36 39 38 37 41 37S46 39 46 46Z', CAC),
  masque: r(4, 6, 6, 38, 2, NO) + r(38, 6, 6, 38, 2, NO) + r(9, 10, 30, 26, 0, AZ) + l('M19 19A5 5 0 1 1 25 24C24 25 24 26 24 27', BL, 4) + cn(24, 32, 2.4, BL),
  dore: g('translate(-7 -3) scale(.74)', piece) + g('translate(13 -4) scale(.68)', piece) + g('translate(7 14) scale(.78)', piece),
  volatile: g('translate(24 26)', p(star(0, 0, 22, 14, 10), FUC)) + bombe(22, 27, 0.92, CAF),
  brume: p('M12 26A9 9 0 0 1 14 9A11 11 0 0 1 34 11A8 8 0 0 1 37 26Z', FEC) + l('M7 32H34M13 38.6H42M6 45H28', K, 6.4) + l('M7 32H34M13 38.6H42M6 45H28', PI, 3.4),
  etroit: p('M3 6H13V42H3ZM35 6H45V42H35Z', PI) + l('M3 18H13M3 30H13M35 18H45M35 30H45', PIF, 2.2) + fleche('M17 24H20M31 24H28', FUC, 3) + p('M24 24L17.6 18.6V29.4ZM24 24L30.4 18.6V29.4Z', FUC),
  pieges: r(2, 36, 44, 9, 2, FEF) + p('M4 36L9 14L14 36ZM14 36L19 7L24 36ZM24 36L29 7L34 36ZM34 36L39 14L44 36Z', FEC) + n('M9 20L11.6 34H9ZM19 14L21.6 34H19ZM29 14L31.6 34H29ZM39 20L41.6 34H39Z', FE),
  arsenal: g('translate(-3 9) scale(.8)', tonneau) + g('translate(17 0) scale(.62)', ARMES.tromblon),
  nuees: [[2, 2], [17, 0], [32, 3], [8, 16], [24, 16], [1, 30], [16, 31], [32, 29]].map(([x, y]) => g(`translate(${x} ${y}) scale(.34)`, casque(CA, CAC))).join(''),
};
const buste = (k, h) => p('M5 47C5 38 13 33 24 33S43 38 43 47Z', k) + l('M10 44C11 40 14 38 17 37', h, 2.8);
const face = (k = PE) => p('M15 20H33V30C33 36 28 39 24 39S15 36 15 30Z', k) + oeil(20, 27, K) + oeil(28, 27, K);
const HER = {
  azur: buste(AZF, AZ) + face() + p('M24 3C34 0 43 5 45 15C40 11 34 11 30 13L20 12Z', LA) + p('M10 27C9 14 15 8 24 8S39 14 38 27L33 23H15Z', AZ) + l('M15 19C16 15 18 13 21 12', AZC, 3) + p('M10 24H38V28H33L31 26H17L15 28H10Z', LA) + l('M21 34H27', K, 2),
  boum: p('M8 30C4 16 12 5 24 5S44 16 40 30L36 36H12Z', FUF) + buste(BO, BOC) + face() + p('M10 20C10 10 16 7 24 7S38 10 38 20C32 15 16 15 10 20Z', FU) + r(11, 14, 26, 6, 2, BOF) + c(18.4, 17, 5, GI) + c(29.6, 17, 5, GI) + cn(17, 15.6, 1.5, BL) + cn(28.2, 15.6, 1.5, BL) + l('M20.6 33Q24 36 27.4 33', K, 2.2),
  eira: p('M10 42C5 28 8 8 24 8S43 28 38 42Z', BL) + buste(GIF, GI) + face('#f8dcc6') + p('M12 26C12 14 18 10 24 10S36 14 36 26C32 22 29 19 24 19S16 22 12 26Z', GIC) + p('M12 15L14 5L19 10L24 2L29 10L34 5L36 15Z', GI) + l('M21.4 33.6H26.6', K, 2),
  titus: buste(FEF, FE) + p('M11 12C13 5 35 5 37 12V34L30 41H18L11 34Z', FE) + n('M14 13C15 9 20 8.6 22 8.4V37H19L14 32Z', FEC) + p('M12 18H36V23.6H26.6V35H21.4V23.6H12Z', K) + oeil(18, 20.8, GI) + oeil(30, 20.8, GI) + p('M22 9L21 1H27L26 9Z', AZ),
  selene: p('M7 44C7 18 13 4 24 4S41 18 41 44Z', ARF) + n('M11 38C12 20 16 9 22 7C17 14 15 26 15 40Z', '#9a55d0') + buste(ARF, AR) + face('#ecc6a4') + p('M12 27C13 15 18 12 24 12S35 15 36 27C33 21 29 19 24 19S15 21 12 27Z', ARF) + p('M24 18A5.4 5.4 0 1 1 29 9.4A4.4 4.4 0 1 0 24 18Z', LAC) + l('M21.4 33.6H26.6', K, 2),
  morwen: p('M7 45C5 20 12 4 24 4S43 20 41 45Z', VEF) + n('M11 38C11 20 15 10 21 7.6C17 14 15 26 15 40Z', '#2f9e59') + buste('#20324a', VEF) + face('#d9e5cf') + p('M12 28C13 16 18 13 24 13S35 16 36 28C34 22 30 20 24 20S14 22 12 28Z', NO) + g('translate(24 10)', crane(0, 0, 0.42)) + n('M18 25.6H22V28.6H18ZM26 25.6H30V28.6H26Z', VE) + l('M21 34Q24 32.6 27 34', K, 2),
};
const visage = (h = K) => p('M14 20H34V31C34 36 29 39 24 39S14 36 14 31Z', h);
const yx = (y = 27, k = FUC, d = 4.6) => oeil(24 - d, y, k) + oeil(24 + d, y, k);
const ENN = {
  fantassin: buste(CA, CAC) + visage() + yx() + p('M9 24C9 12 15 6 24 6S39 12 39 24Z', CA) + l('M15 18C16 14 18 12 21 11', CAC, 3) + r(6, 21, 36, 5, 2, CAF),
  rat: rat(),
  loup: p('M8 4L18 14H30L40 4L41 24C41 34 32 45 24 45S7 34 7 24Z', CAF) + n('M12 11L18 17L14 24L10.6 20ZM36 11L30 17L34 24L37.4 20Z', CA) + p('M17 26H31L28 41L24 45L20 41Z', CAC) + n('M20 38H28L24 43Z', K) + n('M13 21L20 24L19 27L13.6 25ZM35 21L28 24L29 27L34.4 25Z', FUC),
  brute: p('M1 47C1 32 11 26 24 26S47 32 47 47Z', CA) + l('M7 42C8 36 12 33 16 32', CAC, 3.4) + p('M14 14C14 7 18 4 24 4S34 7 34 14V24C34 29 30 32 24 32S14 29 14 24Z', CAF) + n('M16.4 16H31.6V20.4H16.4Z', K) + yx(18.2) + p('M17 25L19 21L21 25ZM27 25L29 21L31 25Z', BL) + r(18, 38, 12, 6, 2, LA),
  bouclier: g('translate(0 -4)', visage() + yx() + p('M9 24C9 12 15 6 24 6S39 12 39 24Z', CA) + l('M15 18C16 14 18 12 21 11', CAC, 3) + r(6, 21, 36, 5, 2, CAF)) + g('translate(24 35) scale(1.24 .72)', p('M-17 -11H17V17H-17Z', FE), n('M-14.6 -8.6H14.6V-4H-14.6Z', FEC), c(0, 3, 5.4, LA)),
  chevalier: buste(FEF, FE) + p('M11 12C13 5 35 5 37 12V34L30 41H18L11 34Z', FE) + n('M14 13C15 9 20 8.6 22 8.4V37H19L14 32Z', FEC) + r(13, 20, 22, 5, 2, K) + yx(22.4, CAC) + l('M20 31V36M24 31V37M28 31V36', K, 2.2) + p('M22 9C22 1 34 -1 40 7C34 6 30 8 27 10Z', CA),
  archer: p('M7 46C6 24 12 5 25 3C38 8 42 26 41 46Z', CAF) + n('M11 40C11 24 15 11 24 7C18 16 16 28 16 40Z', CA) + visage() + yx(28) + p('M12 30C13 18 18 14 24 14S35 18 36 30C32 23 28 21 24 21S16 23 12 30Z', CA) + t('M43 8C49 18 49 32 43 42', BOC, 2.4) + l('M43 8V42', PIC, 1.6),
  bombeur: buste(CA, CAC) + visage() + yx(26) + p('M10 21C10 10 16 7 24 7S38 10 38 21Z', CAF) + g('translate(0 1)', bombe(31, 34, 0.76)),
  chaman: buste(CAF, CA) + p('M12 14L4 3L15 9L18 1L24 9L30 1L33 9L44 3L36 14Z', VE) + p('M13 13H35V30L24 43L13 30Z', PIC) + n('M16 19L22 22V25L16 23.6ZM32 19L26 22V25L32 23.6Z', K) + l('M24 25V31M19 34H29', CA, 3),
  chauvesouris: ailes(CAF, CA) + p('M16 15L18 8L23 13H25L30 8L32 15V24C32 30 28 33 24 33S16 30 16 24Z', CA) + yx(21, FUC, 3.6) + dents(19.4, 27) + dents(24.6, 27),
  drake: p('M10 17L4 4L17 11L24 5L31 11L44 4L38 17V28L31 44H17L10 28Z', CA) + n('M24 9L30 14L28 26H20L18 14Z', CAC) + n('M13 21L20 25V29L13 26ZM35 21L28 25V29L35 26Z', FUC) + cn(20.6, 37, 1.9, K) + cn(27.4, 37, 1.9, K) + p('M17 44L20 40H28L31 44L27 47H21Z', FU),
  gelee: p('M4 42C3 22 11 9 24 9S45 22 44 42C38 46 34 41 30 44S20 46 17 43S7 46 4 42Z', CA) + l('M11 30C11 22 15 17 20 15', CAC, 4) + el(18.6, 28, 2.8, 4, K) + el(30, 28, 2.8, 4, K) + l('M20 36Q24.4 39 28.6 36', K, 2.6) + cn(34, 19, 2.6, CAC),
  geleette: p('M10 42C9 28 14 19 24 19S39 28 38 42C34 45 31 41 28 43S20 45 17 42S12 45 10 42Z', CA) + l('M15 33C15 28 18 25 21 24', CAC, 3.4) + el(20, 32, 2.2, 3.2, K) + el(28.6, 32, 2.2, 3.2, K),
  spectre: fantome('#ff9aa4', '#ffd9dc'),
  squelette: buste(CAF, CA) + crane(24, 23, 1.12) + p('M10 17C10 8 16 4 24 4S38 8 38 17L24 14Z', CA),
  necro: p('M6 46C5 22 12 3 24 3S43 22 42 46Z', '#4b1230') + n('M10 40C10 22 14 10 21 6.6C16 14 14 28 14 41Z', CAF) + crane(24, 27, 0.92) + cn(19.4, 26, 1.7, VE) + cn(28.6, 26, 1.7, VE) + t('M42 46V18', BO, 2.6) + c(42, 13, 5, VE),
  cavalier: p('M9 46L13 24L8 8L19 13C31 12 41 20 45 33C46 38 40 41 36 38L27 33L28 46Z', CAF) + n('M14 40L17 25L14 15C24 15 33 20 38 29L27 27Z', CA) + p('M16 12L31 16L34 24L19 22Z', FE) + oeil(28, 24.6) + cn(41.6, 34, 1.6, K) + l('M10 13C7 22 6 32 5 42', LA, 3.4),
  mage: p('M5 21L43 25L31 18L26 1L15 16Z', GIF) + buste(CA, CAC) + visage() + yx(28, GI) + p('M3 20C10 27 38 29 45 24L31 18L25 2L14 17Z', GIF) + n('M24 8L18 18L28 19.4Z', GI) + g('translate(39 38) scale(.46)', flocon(0, 0, 1)),
  golem: p('M3 47L5 30L13 24H35L43 30L45 47Z', PIF) + p('M12 6H36L39 26L32 34H16L9 26Z', PI) + n('M14.4 8.6H33.6L34.4 13H13.6Z', PIC) + n('M14 18H34V23H14Z', K) + yx(20.5, FU) + l('M20 28L23 31M30 12L27 16L31 18M12 38L17 36M36 36L33 42', FU, 2.4),
  tour: tour(PI, PIC) + p('M25 1L40 3L36 7L40 11H27Z', CA),
  baliste: t('M8 40L40 40', BO, 5) + c(12, 41, 5.4, BOF) + c(36, 41, 5.4, BOF) + t('M14 36L35 10', BOC, 4) + t('M24 38V22', BO, 3.6) + p('M29 14L39 3L45 10L36 20Z', BOF) + c(36, 8, 6, PIF),
  gobelin: p('M12 20L1 12C1 21 6 28 13 29ZM36 20L47 12C47 21 42 28 35 29Z', VE) + p('M11 22C11 12 16 7 24 7S37 12 37 22V29C37 38 30 42 24 42S11 38 11 29Z', VE) + l('M16 20C16.6 16 18 14 21 12.6', VEC, 3) + yx(24, FUC, 5.4) + cn(18.6, 24.4, 1, K) + cn(29.4, 24.4, 1, K) + p('M22 25L26 25L27 32H21Z', VEF) + l('M17 35Q24 39 31 35', K, 2.4) + p('M10 17C12 6 36 6 38 17C30 13 18 13 10 17Z', BO) + c(24, 11, 3.4, LA),
};
const BOS = {
  capitaine: buste(CAF, CA) + p('M15 16C3 14 0 28 9 33C13 35 17 32 15 28C12 29 8 26 10 22C11 20 14 21 16 23ZM33 16C45 14 48 28 39 33C35 35 31 32 33 28C36 29 40 26 38 22C37 20 34 21 32 23Z', PIC) + p('M13 13C14 5 34 5 35 13V32L28 41H20L13 32Z', FE) + n('M16 13C17 9.6 20 9 23 8.8V37H21L16 30Z', FEC) + n('M15 20L22.6 23V27L15 25ZM33 20L25.4 23V27L33 25Z', K) + cn(19.4, 23.8, 1.4, FUC) + cn(28.6, 23.8, 1.4, FUC) + p('M21 8L24 0L27 8Z', CA),
  sylve: p('M12 14L3 11L10 8L6 1L15 6L18 13ZM36 14L45 11L38 8L42 1L33 6L30 13Z', BOF) + p('M10 15C14 7 34 7 38 15L40 32L33 45L28 39L24 46L20 39L15 45L8 32Z', BO) + n('M14 17C16 12.6 20 12 23 12V36L20 34L16 38L12 31Z', BOC) + n('M14 20L22 24V28L14 25ZM34 20L26 24V28L34 25Z', K) + cn(19, 25, 1.6, VEC) + cn(29, 25, 1.6, VEC) + p('M10 14C10 7 18 3 24 8C30 3 38 7 38 14C32 11 16 11 10 14Z', VE) + l('M19 33H29', K, 2.6),
  ver: p('M4 46C5 26 9 6 25 5C41 6 43 26 44 46Z', '#d99c56') + l('M8 32C12 37 36 37 40 32M7 41C12 45 36 45 41 41', BOF, 2.4) + c(24, 20, 13, CAF) + cn(24, 20, 7.6, K) + n('M24 9L21 15H27ZM24 31L21 25H27ZM13 20L19 17V23ZM35 20L29 17V23ZM16 12L21.6 14.4L18 18ZM32 12L26.4 14.4L30 18ZM16 28L21.6 25.6L18 22ZM32 28L26.4 25.6L30 22Z', PIC),
  yeti: p('M4 45C2 24 8 6 24 6S46 24 44 45L37 40L33 46L28 41L24 47L20 41L15 46L11 40Z', GIC) + p('M11 13L4 4L16 8ZM37 13L44 4L32 8Z', FE) + p('M13 20C13 14 35 14 35 20V30C35 36 30 39 24 39S13 36 13 30Z', GIF) + n('M16 21L22 24V27L16 25ZM32 21L26 24V27L32 25Z', K) + cn(20, 24.6, 1.3, BL) + cn(28, 24.6, 1.3, BL) + p('M17 31H31V35H17Z', K) + dents(18, 30.8) + dents(26, 30.8),
  hydre: p('M10 47V31L2 21L10 22L12 14L17 23L20 47Z', CAF) + p('M38 47V31L46 21L38 22L36 14L31 23L28 47Z', CAF) + oeil(11, 27, FUC) + oeil(37, 27, FUC) + p('M15 47V27L11 10L19 14L24 4L29 14L37 10L33 27V47Z', CA) + n('M19.6 34H28.4V44H19.6Z', FU) + n('M15.6 19L21.4 23V26L16 24ZM32.4 19L26.6 23V26L32 24Z', FUC) + cn(22, 30.6, 1.3, K) + cn(26, 30.6, 1.3, K) + l('M19 36L21.4 39L24 36L26.6 39L29 36', PIC, 2.2),
  crapaud: p('M3 34C3 22 11 18 24 18S45 22 45 34C45 42 36 45 24 45S3 42 3 34Z', VE) + c(13, 17, 7.6, VE) + c(35, 17, 7.6, VE) + cn(13, 17, 4.6, FUC) + cn(35, 17, 4.6, FUC) + rn(9.6, 15.8, 6.8, 2.6, 1, K) + rn(31.6, 15.8, 6.8, 2.6, 1, K) + l('M7 32Q24 41 41 32', K, 2.8) + p('M17 13L16 3L21 7L24 1L27 7L32 3L31 13Z', LA) + cn(12, 38, 1.8, VEF) + cn(36, 38, 2, VEF),
  colosse: p('M2 47V31L11 25H37L46 31V47Z', FEF) + p('M11 5H37V29L31 35H17L11 29Z', FE) + n('M13.6 7.6H34.4V12H13.6Z', FEC) + p('M14 16H34V23H14Z', K) + cn(24, 19.5, 3.4, FU) + l('M18 28H30M18 31.6H30', K, 2.2) + r(20, 38, 8, 9, 1, FU) + boulon(15, 9.6) + boulon(33, 9.6) + p('M4 24H11V34H4ZM37 24H44V34H37Z', LA),
  griffon: p('M24 20C16 6 8 4 1 5C4 12 2 18 6 25L15 32ZM24 20C32 6 40 4 47 5C44 12 46 18 42 25L33 32Z', FEC) + p('M12 23C12 13 17 9 24 9S36 13 36 23V31L24 46L12 31Z', PIC) + n('M15 24C15 16 18 13 22 12V34L15 29Z', BL) + p('M18 27H30L24 43Z', LA) + n('M14 21L21 24V27L14 25ZM34 21L27 24V27L34 25Z', K) + cn(18.6, 24, 1.2, FO) + cn(29.4, 24, 1.2, FO),
  liche: p('M5 47C4 28 10 15 24 15S44 28 43 47Z', '#4b1230') + crane(24, 25, 1.2) + cn(18, 23.8, 2.2, AR) + cn(30, 23.8, 2.2, AR) + p('M9 18L6 3L15 10L24 0L33 10L42 3L39 18C32 13 16 13 9 18Z', LA) + c(24, 9, 2.4, AR),
  empereur: buste(CAF, CA) + p('M11 15C13 8 35 8 37 15V33L30 43H18L11 33Z', CA) + n('M14 16C15 12 19 11.6 22 11.4V39H19.6L14 31Z', CAC) + p('M13 20L23 24V38H25V24L35 20V26L27 29V41H21V29L13 26Z', K) + cn(18.4, 24.8, 1.4, FUC) + cn(29.6, 24.8, 1.4, FUC) + p('M7 17L3 2L14 9L24 -1L34 9L45 2L41 17C33 12 15 12 7 17Z', LA) + c(24, 9, 2.6, CA),
};
const soldat = (k, h) => p('M13 46V35C13 30 17 28 24 28S35 30 35 35V46Z', k) + l('M18 41V36', h, 3) + casqueMini(k, h);
const casqueMini = (k, h) => p('M15 19H33V24C33 28 29 31 24 31S15 28 15 24Z', K) + p('M12 21C12 9 17 4 24 4S36 9 36 21Z', k) + l('M17 15C17.4 11 19 9.4 21.4 8.6', h, 2.8) + r(10, 18.6, 28, 4.6, 2, h);
const haut = (y, k, w = 6) => t(`M12 ${y + 11}L24 ${y}L36 ${y + 11}`, k, w);
const UI = {
  // champs ic des cartes et des améliorations
  rof: rot(-90, g('translate(0 -13) scale(1)', p('M8 21H26C34 21 40 23 42 24C40 25 34 27 26 27H8Z', LA)), g('translate(0 0)', p('M14 21H30C38 21 44 23 46 24C44 25 38 27 30 27H14Z', LAC)), g('translate(0 13)', p('M8 21H26C34 21 40 23 42 24C40 25 34 27 26 27H8Z', LA)), l('M2 11H6M4 24H10M2 37H6', BL, 3)),
  dmg: p('M9 13C9 8 14 8 15 12C16 7 22 7 23 11C24 7 30 7 31 12C33 8 38 9 38 14L41 24C43 32 38 38 33 40V46H15V39C9 36 6 30 7 24Z', PE) + l('M15.4 13V21M23 12V21M31 13V21', K, 2.4) + p('M8 24C14 20 27 21 28 25C28 29 21 30 17 30', PE) + p('M13 41H35V46H13Z', CA),
  range: rot(-32, r(2, 19, 15, 11, 3, BO), l('M5 22H14', BOC, 2.4), r(16, 17, 13, 15, 2, LA), n('M18.4 19.4H26.6V23H18.4Z', LAC), r(28, 14, 16, 21, 3, FEF), el(44, 24.5, 3.4, 10, GI)),
  crit: c(24, 24, 20, CA) + cn(24, 24, 14.4, BL) + cn(24, 24, 9.4, CA) + cn(24, 24, 4, BL) + t('M24 24L42 6', BO, 3) + p('M38 4L44 3L45 9L41 12L36 11Z', LA) + p('M22 26L24.6 19.4L28.6 23.4Z', FEC),
  pierce: el(33, 24, 5, 17, CA) + el(20, 24, 5, 17, CAF) + l('M2 24H40', K, 8.4) + l('M3 24H40', FEC, 3.6) + p('M37 14L48 24L37 34Z', FEC),
  multi: p('M22 30L6 13L9 6L16 7L26 26Z', LA) + p('M26 30L42 13L39 6L32 7L22 26Z', LA) + p('M19 32V10C19 5 22 2 24 1C26 2 29 5 29 10V32Z', LAC) + r(15, 30, 18, 14, 3, FEF) + n('M17.6 32.6H30.4V36H17.6Z', FE),
  aoe: c(24, 24, 21, '#a03a10') + c(24, 24, 14, FU) + p(star(24, 24, 11, 5, 8), FUC) + cn(24, 24, 3, BL) + n('M24 1L28 7H20ZM24 47L28 41H20ZM1 24L7 20V28ZM47 24L41 20V28Z', FUC),
  bombe: bombe(21, 26, 1.16), execute: t('M12 44L30 14', BO, 4) + p('M20 8C30 -2 44 5 45 22C38 16 32 17 26 22Z', FEC) + n('M25 8C32 3 39 7 41.4 14C35 11 30 12 26 15Z', BL) + crane(13, 16, 0.62),
  soldat: soldat(AZ, AZC), recrue: g('translate(-7 0)', soldat(AZ, AZC)) + p('M35 20H42V27H48V34H42V41H35V34H29V27H35Z', VE) + l('M38.4 23V30', VEC, 2.4),
  porte: r(3, 4, 7, 41, 2, NO) + r(38, 4, 7, 41, 2, NO) + r(9, 9, 30, 27, 0, AZ) + n('M10.4 28H37.6V34.6H10.4Z', AZC) + l('M24 13.6V28.4M16.6 21H31.4', K, 9) + l('M24 13.6V28.4M16.6 21H31.4', BL, 5),
  armure: plastron(AZ, AZC), bouclier: ecu(24, 25, 1.16, AZ, AZC, l('M-7.6 1L0 -5.6L7.6 1M-7.6 9.4L0 2.8L7.6 9.4', BL, 3.8)),
  epines: p(star(24, 24, 23, 11, 12), FEC) + c(24, 24, 11, VEF) + cn(20.6, 20.6, 3, VEC),
  vitesse: l('M2 15H11M0 25H9M4 35H12', BL, 3.4) + p('M20 4L31 5L30 23L43 31C47 34 45 41 41 41H17L16 23Z', AZ) + n('M22 7L28 7.4L27.4 15H21Z', AZC) + r(14, 39, 30, 5, 2, LA) + p('M17 26C10 26 5 22 4 16C9 18 13 18 17 17Z', BL),
  combo: flamme(24, 26, 1.32, CA, FU) + l('M18.6 34L24 28.6L29.4 34', BL, 3.8) + l('M18.6 26L24 20.6L29.4 26', BL, 3.8),
  ultime: p('M24 1L30 15L46 13L36 25L46 37L30 34L24 47L18 34L2 37L12 25L2 13L18 15Z', LA) + c(24, 24.6, 9.4, CA) + cn(21, 21.6, 2.8, BL),
  pouvoir: t('M13 45V9', BO, 3.6) + p('M15 7C24 2 30 12 43 6V28C30 34 24 24 15 29Z', AZ) + n('M17.4 10C24 6.4 30 14.6 40.6 10V13.4C30 18 24 10 17.4 13.6Z', AZC) + c(13, 7, 3.6, LA) + p(star(29, 20, 6.6, 2.8), LA),
  or: piece, elite: p('M12 28L6 46L15 42L20 48L25 32ZM36 28L42 46L33 42L28 48L23 32Z', CA) + p(gear(24, 19, 18, 15, 12), LA) + c(24, 19, 10.6, LAC) + p(star(24, 19.4, 8.4, 3.8), CA),
  volant: ailes(AZ, AZC), arme: ARMES.mousquet + '', piege: MUT.pieges,
  revive: p('M24 21C17 6 7 6 1 11C6 13 6 20 10 25C7 26 5 26 3 25C6 34 14 36 20 34L15 46L24 41L33 46L28 34C34 36 42 34 45 25C43 26 41 26 38 25C42 20 42 13 47 11C41 6 31 6 24 21Z', FU) + n('M24 27C18 14 11 11 6 12.6C10 16 10 23 15 28C19 31 22 31 24 38C26 31 29 31 33 28C38 23 38 16 42 12.6C37 11 30 14 24 27Z', FUC) + c(24, 14, 5.6, FU) + p('M22.6 15.4H25.4L24 19.6Z', LA) + p('M21 8L24 2L27 8Z', FUC),
  tempete: p('M10 24A8.6 8.6 0 0 1 12 7A11 11 0 0 1 33 8A8.6 8.6 0 0 1 38 24Z', FEC) + n('M13 20C9 19 9 11 14 10C17 5 24 4 28 8C22 8 18 11 18 16Z', BL) + eclair(24, 32, 0.76, FUC),
  relance: p('M4 17L18 9L31 16V32L17 41L4 33Z', PIC) + n('M4 17L17 24V41L4 33Z', PI) + l('M4 17L17 24L31 16M17 24V40', K, 2.4) + cn(17.6, 16, 2.2, K) + cn(8.4, 25.6, 1.8, K) + cn(13, 33.4, 1.8, K) + cn(24, 27.6, 2, K) + fleche('M33 7C41 9 45 17 42 26', AZ, 3.6) + p('M35.6 25H48L41.4 33.6Z', AZ),
  // monnaies et états
  gemme: p('M13 6H35L46 19L24 45L2 19Z', '#1fbf83') + n('M14.4 8.6H33.6L31 18H17Z', '#a8f5d3') + n('M5.6 18.6L12.4 10.6L15 18.6ZM42.4 18.6L35.6 10.6L33 18.6Z', '#5fe3b1') + n('M17.6 21H30.4L24 39Z', '#5fe3b1'),
  etoile: p(star(24, 25.6, 23, 10.6), FUC) + n('M24 8L19.6 20.6L7.6 21.4L16.6 28.6L13.6 40L24 33.6Z', LAC),
  etoilevide: p(star(24, 25.6, 23, 10.6), '#2a4384') + n('M24 8L19.6 20.6L7.6 21.4L16.6 28.6L13.6 40L24 33.6Z', '#3d5aa6'),
  puissance: rot(-42, epee(FEC, LA)) + rot(42, epee(FEC, LA)) + c(24, 25, 6.4, CA) + cn(22, 23, 1.9, BL),
  cadenas: t('M14.6 22V15A9.4 9.4 0 0 1 33.4 15V22', FEC, 4) + r(7, 20, 34, 25, 5, LA) + n('M9.6 22.6H38.4V27H9.6Z', LAC) + c(24, 31, 3, K) + rn(22.6, 31, 2.8, 8, 1, K),
  coeur: p('M24 44C6 32 2 22 6 13C10 5 20 6 24 14C28 6 38 5 42 13C46 22 42 32 24 44Z', CA) + l('M10 21C9 16 12 12 16 12', CAC, 3.6),
  // navigation
  carte: p('M3 11L17 5V38L3 44Z', PIC) + p('M17 5L31 11V44L17 38Z', PI) + p('M31 11L45 5V38L31 44Z', PIC) + l('M8 34C12 26 16 32 21 25S28 20 32 22', CA, 3.2) + l('M34 13L41 20M41 13L34 20', CA, 3.6),
  arsenal: tonneau, armee: casque(AZ, LA, CA), reliques: t('M10 4C10 14 16 18 24 20C32 18 38 14 38 4', LA, 2.6) + p('M24 16L38 25V36L24 46L10 36V25Z', LA) + p('M24 22L32.6 27.6V34L24 40L15.4 34V27.6Z', CA) + n('M24 24.6L30 28.6L24 31L18 28.6Z', CAC),
  defis: p('M12 9H4C3 20 8 26 16 27M36 9H44C45 20 40 26 32 27', LAF) + p('M11 4H37C38 20 33 30 24 32C15 30 10 20 11 4Z', LA) + n('M14 7H20C19 17 20 23 23 28C17 25 13.6 17 14 7Z', LAC) + r(21, 31, 6, 7, 0, LAF) + r(13, 37, 22, 8, 2, BO) + p(star(25, 15.6, 7, 3), CA),
  bestiaire: p('M8 5H37C40 5 42 7 42 10V37H13C10 37 8 39 8 42Z', CAF) + n('M10.6 7.6H15V35H10.6Z', CA) + p('M8 42C8 38 10 37 13 37H42V45H13C10 45 8 45 8 42Z', PIC) + g('translate(28 21)', crane(0, 0, 0.66)),
  // commandes
  pause: r(9, 7, 11, 34, 3, BL) + r(28, 7, 11, 34, 3, BL), jouer: p('M12 5L42 24L12 43Z', BL), reglages: p(gear(24, 24, 22, 16, 8), FEC) + c(24, 24, 7.4, FEF) + l('M12.4 21A12 12 0 0 1 20 12.6', BL, 3),
  retour: t('M30 8L14 24L30 40', BL, 6), avant: t('M18 8L34 24L18 40', BL, 6), suivant: t('M9 9L24 24L9 39M25 9L40 24L25 39', BL, 5), fermer: t('M11 11L37 37M37 11L11 37', BL, 6), coche: t('M7 25L19 37L41 11', VE, 7),
  plus: t('M24 8V40M8 24H40', BL, 6), moins: t('M9 24H39', BL, 6), monter: haut(6, VE) + haut(20, VE), info: c(24, 24, 20, AZ) + cn(24, 14, 3.4, BL) + rn(21, 20.6, 6, 16, 2, BL),
  rejouer: t('M38 15A17 17 0 1 0 41 28', BL, 5) + p('M27 17L44 17L42 2Z', BL), echange: t('M8 16H34', BL, 4.6) + p('M31 6L45 16L31 26Z', BL) + t('M40 34H14', AZC, 4.6) + p('M17 24L3 34L17 44Z', AZC),
  son: p('M4 17H13L25 7V41L13 31H4Z', FEC) + t('M31 17C35 21 35 27 31 31M37 11C44 18 44 30 37 37', AZC, 3), musique: t('M17 37V10L39 6V32', FEC, 3.6) + p('M15 7L41 3V12L15 16Z', FEC) + el(12, 38, 7, 5.4, AZ) + el(34, 33.6, 7, 5.4, AZ),
  qualite: r(3, 6, 42, 29, 4, NO) + rn(7, 10, 34, 21, 1, AZ) + n('M7 31L18 18L25 26L31 20L41 31Z', VE) + cn(33, 15.6, 3, FUC) + r(15, 38, 18, 6, 2, FE), secousse: r(15, 5, 18, 38, 4, NO) + rn(18, 10, 12, 25, 1, AZ) + t('M9 14L5 20L9 26L5 32M39 14L43 20L39 26L43 32', BL, 2.6), nombres: l('M13 12L7 16M13 12V37', K, 11) + l('M13 12L7 16M13 12V37', BL, 6) + l('M25 17C26 10 40 10 40 19C40 26 28 30 26 37H41', K, 11) + l('M25 17C26 10 40 10 40 19C40 26 28 30 26 37H41', BL, 6),
  sensibilite: p('M18 30V13C18 8 24 8 24 13V24C32 24 39 26 39 32C39 40 36 45 27 45C20 45 17 41 11 32C9 28 14 26 18 30Z', PE) + t('M5 12H12M30 12H43', AZC, 3) + p('M8 6L1 12L8 18ZM40 6L47 12L40 18Z', AZC), difficulte: cornu(CA, CAC), sauvegarde: p('M4 8C4 6 6 4 8 4H36L44 12V40C44 42 42 44 40 44H8C6 44 4 42 4 40Z', AZ) + r(12, 4, 20, 13, 1, FEC) + r(24, 7, 5, 7, 1, AZF) + r(11, 24, 26, 20, 1, PIC) + l('M16 31H32M16 37H28', PIF, 2.4),
  copier: r(6, 4, 25, 31, 3, PI) + r(16, 13, 26, 31, 3, PIC) + l('M22 22H36M22 28.6H36M22 35H31', PIF, 2.8), importer: r(4, 28, 40, 16, 3, AZF) + t('M24 4V22', BL, 5) + p('M12 18H36L24 33Z', BL), corbeille: p('M9 14H39L36 45H12Z', CA) + r(5, 8, 38, 7, 2, CAF) + r(17, 3, 14, 6, 2, CAF) + l('M18 21L19 38M24 21V38M30 21L29 38', K, 2.4),
  alerte: p('M24 3C25.6 3 27 4 28 5.6L45 38C46.4 41 44.6 44 41.6 44H6.4C3.4 44 1.6 41 3 38L20 5.6C21 4 22.4 3 24 3Z', FUC) + rn(21.4, 14, 5.2, 16, 2.4, K) + cn(24, 36.4, 3, K), conseil: p('M24 3C34 3 40 10 40 19C40 27 33 29 32 36H16C15 29 8 27 8 19C8 10 14 3 24 3Z', FUC) + l('M14.6 19C14.6 14 18 10 22 9.4', BL, 3) + r(16, 35, 16, 5, 1, FEC) + r(18.6, 39.6, 10.8, 5, 2, FE), morale: t('M12 46V6', BO, 3.4) + p('M14 5H42L35 15L42 25H14Z', VE) + t('M20 19L27 12L34 19', BL, 0.01) + l('M21 18.6L27 12.6L33 18.6', BL, 3.6) + c(12, 5, 3.4, LA),
  formelarge: [[3, 25], [12, 25], [21, 25], [30, 25], [39, 25], [7.5, 35], [16.5, 35], [25.5, 35], [34.5, 35]].map(([x, y]) => c(x + 2.4, y, 4.4, AZ)).join('') + t('M12 11H36', BL, 3) + p('M12 4L3 11L12 18ZM36 4L45 11L36 18Z', BL), formeserre: [[19, 22], [29, 22], [14, 31], [24, 31], [34, 31], [19, 40], [29, 40]].map(([x, y]) => c(x, y, 5, AZ)).join('') + t('M4 11H14M44 11H34', BL, 3) + p('M12 4L21 11L12 18ZM36 4L27 11L36 18Z', BL),
  jour: p(star(24, 24, 23, 15, 10), FUC) + c(24, 24, 11.6, LAC), nuit: p('M31 4A21 21 0 1 0 44 31A17 17 0 0 1 31 4Z', LAC) + p(star(38, 13, 6, 2.6), BL), crepuscule: n('M0 0', K) + p('M9 32A15 15 0 0 1 39 32Z', FU) + l('M24 5V11M6 14L11 18M42 14L37 18', FUC, 3.6) + l('M3 33H45M9 40H39', K, 7) + l('M3 33H45M9 40H39', FUC, 3.4), orage: '',
  drapeau: t('M12 45V5', BO, 3.4) + p('M14 5C23 0 29 10 41 5V26C29 31 23 21 14 26Z', CA) + l('M18 10C24 7 28 13 36 10.6', CAC, 3), arrivee: t('M10 46V5', BO, 3) + p('M12 5H42V27H12Z', BL) + n('M13 6H20V13H13ZM27 6H34V13H27ZM20 13H27V20H20ZM34 13H41V20H34ZM13 20H20V26H13ZM27 20H34V26H27Z', K), coffre: coffre(BO, BOC, BOF), coffreetoile: coffre(AZF, AZ, '#08297a') + g('translate(0 -1)', p(star(24, 15, 7, 3), LAC)), autel: r(6, 15, 7, 30, 1, LA) + r(35, 15, 7, 30, 1, LA) + p('M3 17A21 15 0 0 1 45 17V21H36A12 8 0 0 0 12 21H3Z', LAC) + p(star(24, 31, 9, 4, 4), FUC), vague: g('translate(-2 -2) scale(.6)', casque(CA, CAC)) + g('translate(21 -2) scale(.6)', casque(CA, CAC)) + g('translate(9 17) scale(.62)', casque(CA, CAC)), crane: crane(24, 24, 1.36), chrono: r(20, 1, 8, 7, 1, FEC) + c(24, 27, 19, AZ) + cn(24, 27, 13.6, PIC) + l('M24 18V27L30 31', K, 3.4),
  main: p('M17 29V9C17 4 24 4 24 9V22L26 22C34 22 40 25 40 32C40 41 36 46 27 46C19 46 16 42 9 33C6 29 12 26 17 31Z', PE) + l('M20 9V20', BL, 1.8), niveau: haut(4, AZC, 5) + haut(15, AZC, 5) + haut(26, AZC, 5), pertes: soldat(CA, CAC),
};
UI.orage = UI.tempete;
UI.balle = ELEM.balle; for (const k of ['feu', 'givre', 'foudre', 'arcane']) UI[k] = ELEM[k];

const LOTS = { arme: ARMES, el: ELEM, fam: FAM, pouvoir: POUV, ult: ULT, relique: REL, mode: MODE, mut: MUT, heros: HER, ennemi: ENN, boss: BOS };
const CHERCHE = ['arme', 'el', 'fam', 'pouvoir', 'ult', 'mode', 'mut', 'relique', 'heros', 'ennemi', 'boss'];
function trouve(nom) {
  const i = nom.indexOf(':');
  if (i > 0) return LOTS[nom.slice(0, i)]?.[nom.slice(i + 1)];
  if (UI[nom]) return UI[nom];
  for (const k of CHERCHE) if (LOTS[k][nom]) return LOTS[k][nom];
  return undefined;
}
const INCONNU = c(24, 24, 18, FE) + l('M19 19A5 5 0 1 1 25 25V28', BL, 4) + cn(24.6, 34, 2.4, BL);

// opts : { size (px), cls (classe CSS), title (texte lu par les lecteurs d'écran) }
export function icon(name, opts = {}) {
  const corps = trouve(String(name)) || INCONNU, s = Number(opts.size) || 0;
  const cls = opts.cls ? ' ' + String(opts.cls).replace(/[^\w -]/g, '') : '';
  const titre = opts.title ? ` role="img" aria-label="${String(opts.title).replace(/[&<>"]/g, '')}"` : ' aria-hidden="true"';
  return `<svg class="ic${cls}" viewBox="-1 -1 50 50"${s ? ` width="${s}" height="${s}"` : ''}${titre} focusable="false">${corps}</svg>`;
}
export const hasIcon = (name) => !!trouve(String(name));
export const iconNames = () => [...Object.keys(UI), ...CHERCHE.flatMap((k) => Object.keys(LOTS[k]).map((n2) => k + ':' + n2))];
