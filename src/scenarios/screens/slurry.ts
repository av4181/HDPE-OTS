import { PT, P, PD, port, V, HX, PU, CO, T, Z, ai, pic, xv, mot, sel, cv, type Item, type Sketch } from '../sketch';

/** Rx Slurry: slurry-uitgangen van R-3001/R-3002 (isobutaan + PE-solids) via hydrocyclonen S-3001A/B en E-3001A/B naar het degassing-systeem. Dia 6. */
function line(S: 'A' | 'B', oy: number): Item[] {
  const a = S === 'A' ? 1 : 2;
  const y = (v: number) => v + oy;
  const e = S === 'A' ? '' : '';
  return [
    port(18, y(95), 'R-3002', 'r'), P(40, y(103), 230, y(103)), pic(`FIC-30${a}81`, 60, y(75), 'Hydrocyclone overflow flow'), ai(`QI-30${a}81`, 85, y(118)), ai(`PI-30${a}81`, 235, y(135)),
    mot(`HS-30${a}43`, 245, y(90), `P-3003${S} start/stop`), PU(235, y(105), `P-3003${S}`), pic(`SIC-30${a}43`, 285, y(98)),
    port(18, y(165), 'R-3002', 'r'), PT(40, y(175), 232, y(175)),
    V(208, y(170), 56, 80, `S-3001${S}`, 'hop'), xv(`PCV-3017${S === 'A' ? '5A' : '5B'}`, 190, y(235), true),
    port(18, y(285), 'R-3002', 'r'), PT(40, y(292), 232, y(292), 232, y(250)),
    pic(`HIC-3017${S === 'A' ? '5A' : '5B'}`, 270, y(262)),
    PT(232, y(292), 750, y(292)), PT(750, y(292), 1200, y(292)),
    pic(`FIC-30${a === 1 ? '202' : '212'}`, 530, y(205), 'Flush flow'), cv(`FIC-30${a === 1 ? '202' : '212'}`, 690, y(215), `FCV-30${a === 1 ? '202' : '212'}`), port(497, y(220), 'SLV', 'r'),
    ai(`PI-30${a === 1 ? '201' : '211'}`, 600, y(263)),
    V(748, y(265), 18, 130, `E-3001${S}`, 'box'), V(762, y(375), 28, 40, `V-3103${S}`, 'tank'),
    pic(`LIC-30${a === 1 ? '210' : '211'}`, 700, y(340), 'V-3103 level controller'),
    PU(822, y(405), `P-3103${S}/P-3203${S}`), cv(`LIC-30${a === 1 ? '210' : '211'}`, 900, y(395), `LCV-30${a === 1 ? '210' : '211'}`), P(790, y(395), 822, y(395), 900, y(395)), port(985, y(390), 'SCLP', 'r'),
    pic(`TIC-40${a === 1 ? '202' : '212'}`, 970, y(260), 'Heat exchanger temperature'), port(1190, y(284), 'V-4001', 'l'),
  ].filter((i) => !(i.t === 'g' && i.k === 'xv' && /PCV/.test(i.tag))).concat([cv(`HIC-3017${S === 'A' ? '5A' : '5B'}`, 190, y(235), `PCV-3017${S === 'A' ? '5A' : '5B'}`)]);
}
export const slurryScreen: Sketch = {
  id: 'SLURRY', nav: 'RX SLURRY', title: 'Reactor slurry – hydrocyclones S-3001A/B and slurry heaters E-3001A/B', unit: 'SLURRY', w: 1230, h: 730,
  items: [...line('A', 0), ...line('B', 342), sel('HS-30176', 395, 380, 'E-3001A/B selection'), pic('FDIC-30202', 480, 372, 'Flush flow differential'),
    V(1165, 395, 18, 90, 'V-4001', 'tank'), ai('LI-40001', 1140, 495, 'V-4001 level')],
};
