import { PT, P, PD, port, V, T, Z, XS as xs, ai, pic, xv, cv, type Item, type Sketch } from '../sketch';

/** Flare: HP/cold flare headers, flare KO drum V-9001 met pompen, sweep flows. Dia 11. */
const sweep = (x: number, y: number, tags: string[][]): Item[] =>
  tags.flatMap((r, i) => [ai(r[0], x, y + i * 38), ai(r[1], x + 105, y + i * 38)]);
export const flareScreen: Sketch = {
  id: 'FLARE', nav: 'FLARE', title: 'Flare – flare headers, flare KO drum V-9001 and sweep flows', unit: 'FLARE', w: 1218, h: 735,
  items: [
    port(3, 100, 'HP Flare Hdr', 'r'), PT(25, 108, 1000, 108, 1000, 315), port(3, 170, 'Cold Flare Hdr', 'r'), P(25, 177, 1000, 177),
    port(1190, 100, 'HP Flare OSBL', 'l'), ai('FI-90220', 1075, 80), PT(1035, 315, 1035, 108, 1190, 108),
    PT(260, 700, 260, 177), PT(305, 700, 305, 108), T(220, 140, 'NG & N2'), T(270, 205, 'NG & N2'),
    Z(8, 282, 245, 195, 'Cold Flare Sweep Flows'), T(60, 316, 'Nat.Gas'), T(170, 316, 'N2'),
    ...sweep(42, 322, [['FI-90052', 'FI-90059'], ['FI-90050', 'FI-90057'], ['FI-90068', 'FI-90069'], ['FI-90055', 'FI-90062']]),
    Z(315, 282, 245, 235, 'HP Flare Sweep Flows'), T(360, 316, 'Nat.Gas'), T(470, 316, 'N2'),
    ...sweep(350, 322, [['FI-90051', 'FI-90058'], ['FI-90053', 'FI-90060'], ['FI-90054', 'FI-90061'], ['FI-90064', 'FI-90066'], ['FI-90065', 'FI-90067']]),
    V(695, 240, 25, 55, 'V-9003', 'tank'), pic('LIC-90366', 745, 240, 'V-9003 level'), cv('LIC-90366', 628, 295, 'LCV-90366'), xv('KSV-90311', 628, 345),
    V(915, 315, 195, 68, 'V-9001 Flare KO', 'drum'), ai('LI-90362', 1118, 318, 'KO level'), pic('LIC-90363', 960, 365, 'KO level'), ai('TI-90363', 850, 365),
    port(790, 395, 'SLV', 'r'), xs(940, 405), port(1010, 440, 'Portable Tank', 'r'),
    V(868, 475, 40, 50, 'V-9004', 'tank'), pic('LIC-90364', 905, 458, 'V-9004 level'), cv('LIC-90364', 810, 525, 'LCV-90364'), xv('KSV-90301', 810, 570),
    PT(588, 315, 588, 625, 1190, 625), port(1190, 615, 'Cond V-9101', 'l'),
    port(110, 560, 'NL', 'r'), P(130, 570, 190, 570, 190, 605, 305, 605),
    port(3, 670, 'NG OSBL', 'r'), xv('UZV-90541', 55, 655), ai('QI-90104', 155, 645), PT(25, 675, 1190, 675), port(1190, 665, 'NG Hdr', 'l'),
    port(3, 738, 'Thermal Oxidizer Hdr', 'r'), P(30, 740, 1190, 740), ai('FI-90210', 1075, 715), port(1190, 730, 'Thermal Oxidizer OSBL', 'l'),
    P(705, 295, 705, 330), P(705, 150, 705, 240), PD(740, 150, 740, 177),
  ],
};
