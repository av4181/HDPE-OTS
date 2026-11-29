import { PT, P, PD, port, V, HX, PU, CO, T, Z, ai, pic, xv, mot, sel, cv, type Item, type Sketch } from '../sketch';

/** CR Cat Prep: chroomkatalysator-activator (twee identieke treinen A/B). Vendor-unit; hier alleen de grafiek (koppeling met vendor-DCS volgt). Dia 2. */
function train(S: 'A' | 'B', oy: number, n: 1 | 2): Item[] {
  const a = S === 'A' ? 1 : 2; // 1xx / 2xx tagreeks
  const t = (p: string, num: number) => `${p}-20${a}${String(num).padStart(2, '0')}`;
  const y = (v: number) => v + oy;
  return [
    port(6, y(122), 'AIL', 'r'), P(30, y(130), 90, y(130)), xv(`UZV-20${a}31`, 40, y(118)),
    V(235, y(95), 60, 90, `S-2001${S} Cat Loading`, 'cone'), V(145, y(100), 24, 40, 'Tote', 'hop'),
    V(95, y(212), 24, 50, `A-2001${S} Air Dryer`, 'tank'), ai(`WI-20${a}08`, 125, y(165), 'Tote weight'), ai(`QT-20${a}10`, 10, y(250), 'H2O analyser'),
    port(6, y(375), 'N2', 'r'), P(30, y(383), 440, y(383)), xv(`UZV-20${a}30`, 40, y(368)),
    ai(`PI-20${a}03`, 270, y(60)), T(380, y(130), 'Blowback'), T(448, y(130), 'Blowback'),
    V(668, y(170), 66, 150, `R-2002${S} Cat Activator`, 'cone'),
    PT(250, y(222), 668, y(222)), P(300, y(120), 300, y(222)),
    pic(`PIC-20${a}20`, 530, y(260)), ai(`PDI-20${a}21`, 575, y(145)), ai(`TI-20${a}08`, 575, y(190)), pic(`TIC-20${a}20`, 740, y(255)), pic(`TIC-20${a}08`, 505, y(305)),
    pic(`FIC-20${a}03`, 140, y(315), 'Air/N2 flow'), cv(`FIC-20${a}03`, 305, y(325), `FCV-20${a}03`), xv(`KSV-20${a}13`, 362, y(325)), HX(455, y(342), `H-2001${S}`),
    pic(`FIC-20${a}05`, 140, y(365)), cv(`FIC-20${a}05`, 305, y(375), `FCV-20${a}05`), xv(`KSV-20${a}11`, 362, y(375)),
    P(455, y(330), 455, y(300), 700, y(300)), P(140, y(383), 140, y(340)),
    V(805, y(100), 40, 70, `V-2002${S} Act. KO`, 'tank'), HX(745, y(130), `E-2001${S}`), ai(`LB-20${a}25`, 850, y(155), 'KO level'),
    P(700, y(215), 700, y(130), 730, y(130)), P(760, y(130), 805, y(130)), P(825, y(100), 825, y(70), 890, y(70)), V(888, y(75), 22, 50, `S-2003${S}`, 'tank'), ai(`PDZ-20${a}26`, 930, y(90)),
    CO(808, y(335), `K-2001${S}`), mot(`HS-20${a}15`, 850, y(330)), V(838, y(360), 20, 36, `S-2004${S}`, 'tank'),
    PT(700, y(320), 700, y(350), 740, y(350)), port(738, y(345), `Totes → V-2003A to T`, 'r'), ai(`WI-20${a}20`, 640, y(380), 'Totes weight'),
    Z(965, y(68), 140, 150, `R-2002${S} Sequence`), sel(`HS-20${a}00`, 975, y(92), `R-2002${S} sequence mode`), T(975, y(185), 'Mode / Service / Jog / Hold', 'glabel dim'),
    Z(935, y(225), 130, 175), T(940, y(240), `R-2002${S} Temp.`, 'glabel b'),
    ai(`TI-20${a}14`, 940, y(250)), ai(`TI-20${a}12`, 940, y(292)), ai(`TI-20${a}10`, 940, y(334)), ai(`TI-20${a}09`, 940, y(376)),
    Z(1070, y(225), 130, 90), T(1075, y(240), `R-2002${S} Batch`, 'glabel b'), sel(`HS-20${a}60`, 1075, y(250), 'Batch cat type'),
    ...(n ? [] : []),
  ];
}

export const crPrepScreen: Sketch = {
  id: 'CRPREP', nav: 'CR CAT PREP', title: 'Chromium catalyst preparation – activators R-2002A/B (vendor package)', unit: 'CRPREP', w: 1230, h: 735,
  items: [...train('A', 0, 1), ...train('B', 368, 2), T(10, 70, 'Vendor package – interface to the vendor control system to be added', 'glabel dim')],
};
