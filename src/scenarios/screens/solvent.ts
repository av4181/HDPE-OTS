import { ln, pump, shiftY } from '../flow';
import { port, V, HX, CO, T, Z, ai, pic, xv, mot, sel, type Item, type Sketch } from '../sketch';

/**
 * Solvent recovery (L3) – naar de DeltaV Live-schermen 5250OP06, 5250OP04, 5250OV02, 5250OP03, 5250OP01 en 5250OV01.
 * Equipmenttags zonder de "52-"-prefix (52-E-5015 → E-5015); instrumenttags in de OTS-notatie (52PC500270A → PIC-50270A).
 */

/** koelwater-aansluitingen (CWS onder / CWR boven) bij een horizontale gasleiding door een warmtewisselaar op (x,y) */
const cwV = (x: number, y: number): Item[] => [
  ...ln('pw', [x, y + 56, x, y + 13], [], { arr: true }), port(x - 34, y + 50, 'CWS', 'r'),
  ...ln('pw', [x, y - 13, x, y - 56], [], { arr: true }), port(x - 34, y - 70, 'CWR', 'r'),
];
/** koelwater (CWS links / CWR rechts) bij een verticale gasleiding door een warmtewisselaar op (x,y) */
const cwH = (x: number, y: number): Item[] => [
  ...ln('pw', [x - 70, y + 6, x - 13, y + 6], [], { arr: true }), port(x - 104, y - 2, 'CWS', 'r'),
  ...ln('pw', [x + 13, y - 6, x + 70, y - 6], [], { arr: true }), port(x + 72, y - 14, 'CWR', 'r'),
];
/** compressor- of kolomsequentie (alleen weergave van de actieve stap) */
const seq = (x: number, y: number, w: number, h: number, title: string, step: string): Item[] => [
  Z(x, y, w, h, title), T(x + 10, y + 44, 'START / STOP / RESET', 'glabel dim'), T(x + 10, y + 64, `Step: ${step}`, 'glabel b'),
];

// ---------------------------------------------------------------------------------------------- 5250OP06
export const lpsr2Screen: Sketch = {
  id: 'LPSR2', nav: 'LPSR COND 2', title: 'Secondary LPSR condensation – E-5012, D-5034/5035/5003, C-5003, D-5030, E-5011/5015/5013/5014, D-5004', unit: 'LPSEP', w: 1320, h: 900, level: 3, parent: 'LPSEP',
  items: shiftY([
    // E-5010 → E-5012 (met bypass over TIC-50272)
    port(6, 440, 'E-5010', 'r', 'LPSR1'), ...ln('gas', [40, 448, 300, 448], [{ cv: 'TIC-50272', tag: 'TIC-50272', l: 'TCV-50272', x: 200, y: 448 }], { arr: false }),
    ...ln('gas', [100, 448, 100, 330, 154, 330]), HX(170, 330, 'E-5012'), ...ln('gas', [186, 330, 260, 330, 260, 448]), ...cwV(170, 330),
    pic('TIC-50272', 20, 250, 'E-5012 outlet temperature'), ai('TI-50270', 40, 480, 'E-5012 inlet temperature'),
    // suctievaten D-5034 → D-5035 → D-5003
    V(300, 430, 70, 36, 'D-5034', 'drum'), ai('PI-50292', 380, 424, 'D-5034 pressure'), ai('PI-50277', 380, 454, 'D-5034 pressure (PZI)'),
    ...ln('gas', [335, 466, 335, 548]), V(300, 548, 70, 36, 'D-5035', 'drum'), ai('PI-50291', 380, 530, 'D-5035 pressure'), ai('TI-50274', 380, 560, 'D-5035 temperature'), ai('TI-50275', 380, 590, 'D-5035 outlet temperature'),
    ...ln('gas', [335, 584, 335, 650]), V(310, 650, 50, 90, 'D-5003', 'tank'), ai('PI-50290', 380, 660, 'D-5003 pressure'), pic('LIC-50270', 380, 690, 'D-5003 level'),
    // D-5034 afblazen: PC-50270A/B naar fakkel (CFL)
    ...ln('gas', [335, 430, 335, 130, 760, 130], [{ cv: 'PIC-50270A', tag: 'PIC-50270A', l: 'PCV-50270A', x: 335, y: 330 }, { cv: 'PIC-50270B', tag: 'PIC-50270B', l: 'PCV-50270B', x: 335, y: 230 }], { arr: true }),
    port(766, 122, 'CFL (flare)', 'l', 'FLARE'), pic('PIC-50270A', 360, 285), pic('PIC-50270B', 360, 185),
    // compressor C-5003 (1e en 2e trap, motor MC-5003)
    ...ln('gas', [335, 740, 335, 790, 420, 790]), Z(400, 735, 360, 150, 'PK-5003 compressor C-5003'),
    CO(436, 790, '1st stage'), ...ln('gas', [450, 790, 570, 790]), CO(586, 790, '2nd stage'), mot('HS-50030', 500, 840, 'MC-5003 compressor motor'),
    ...ln('gas', [600, 790, 690, 790]), V(690, 772, 70, 36, 'D-5030', 'drum'), ai('PI-50316', 690, 730, 'D-5030 pressure'), ai('PI-50273', 690, 700, 'C-5003 discharge pressure'), ai('TI-50273', 770, 700, 'C-5003 discharge temperature'),
    // naar de condensors
    ...ln('gas', [760, 790, 830, 790, 830, 344]), HX(830, 330, 'E-5011'), ...cwH(830, 330), ...ln('gas', [830, 316, 830, 200, 984, 200]), HX(1000, 200, 'E-5015'), ...cwV(1000, 200),
    ai('TI-50284', 1100, 150, 'E-5015 outlet temperature'), ai('TI-50286', 1100, 175, 'E-5015 outlet temperature (2)'),
    ...ln('gas', [1016, 200, 1090, 200, 1090, 400]), HX(1090, 416, 'E-5013'), ...ln('gas', [1090, 432, 1090, 500, 1010, 500]),
    port(1296, 320, 'PROPYLENE LB', 'l'), ...ln('hc', [1290, 328, 1150, 328, 1150, 416, 1106, 416], [{ cv: 'TIC-50282', tag: 'TIC-50282', l: 'TCV-50282', x: 1230, y: 328 }], { arr: true }), pic('TIC-50282', 1190, 345, 'E-5013 propylene temperature'),
    ai('TI-50280', 1160, 440, 'E-5013 outlet temperature'), ai('TI-50271', 1160, 460, 'E-5013 outlet temperature (2)'),
    // ontvanger D-5004
    V(930, 480, 80, 200, 'D-5004', 'col'), pic('LIC-50281', 850, 545, 'D-5004 level'), ai('LI-50282', 850, 610, 'D-5004 level (low)'), ai('LI-50281', 850, 640, 'D-5004 level (differential)'),
    ai('PI-50287', 850, 490, 'D-5004 pressure'), ai('TI-50288', 850, 516, 'D-5004 temperature'),
    ...ln('gas', [950, 480, 950, 100, 1290, 100], [{ cv: 'PIC-50283', tag: 'PIC-50283', l: 'PCV-50283', x: 1200, y: 100 }], { arr: true }), port(1296, 92, 'D-9102', 'l'), pic('PIC-50283', 1110, 30, 'D-5004 vent pressure'), ai('FI-50280', 1010, 70, 'D-5004 vent flow'),
    ai('TI-50289', 1010, 120, 'D-5004 vent temperature'),
    ...ln('hc', [970, 680, 970, 760, 1290, 760], [{ cv: 'LIC-50281', tag: 'LIC-50281', l: 'LCV-50281', x: 1230, y: 760 }], { arr: true }), port(1296, 752, 'T-5001', 'l', 'HPCOND'), ai('FI-50281', 1090, 730, 'D-5004 liquid to T-5001'),
    // kettle E-5014
    V(1040, 560, 110, 40, 'E-5014', 'drum'), pic('LIC-50280', 1040, 620, 'E-5014 level'), ai('TI-50282', 1160, 620, 'E-5014 temperature'),
    port(1296, 562, 'PROPYLENE LB', 'l'), ...ln('hc', [1290, 580, 1150, 580], [{ tag: 'UZV-50280', x: 1262, y: 580 }, { cv: 'LIC-50280', tag: 'LIC-50280', l: 'LCV-50280', x: 1196, y: 580 }], { arr: true }),
    ...seq(780, 220, 190, 90, 'SEQ-5003C', 'Compressor loaded'),
  ], 45),
};

// ---------------------------------------------------------------------------------------------- 5250OP04
export const lpsr1Screen: Sketch = {
  id: 'LPSR1', nav: 'LPSR COND 1', title: 'Primary LPSR condensation – PK-5002 (K-5002-1/2), E-5016/5017, E-5010, E-5007, E-5008, D-5005, P-5006A/B', unit: 'LPSEP', w: 1380, h: 900, level: 3, parent: 'LPSEP',
  items: shiftY([
    // inkomende gasstromen (collector x=860)
    port(6, 70, 'PK-5003', 'l', 'LPSR2'), ...ln('gas', [40, 78, 860, 78], [{ cv: 'PIC-50270A', tag: 'PIC-50270A', l: 'PCV-50270A', x: 160, y: 78 }]), pic('PIC-50270A', 240, 24), ai('FI-50050', 480, 52, 'PK-5003 flow'),
    port(6, 130, 'D-4003', 'l'), ...ln('gas', [40, 138, 860, 138], [{ tag: 'UZD-50052', x: 300, y: 138 }]), ai('PI-50051', 520, 112, 'D-4003 line pressure'), ai('TI-50051', 600, 112, 'D-4003 line temperature'),
    port(6, 196, 'D-5001', 'l', 'HPCOND'), ...ln('gas', [40, 204, 860, 204]),
    port(6, 252, 'T-3001', 'l'), ...ln('gas', [40, 260, 860, 260]),
    port(6, 308, 'T-5004', 'l', 'LIR'), ...ln('gas', [40, 316, 860, 316]),
    // PK-5002 blowerpakket
    port(6, 620, 'F-5002A/B', 'r'), ...ln('gas', [40, 628, 174, 628]), HX(190, 628, 'E-5016'), ...cwV(190, 628), pic('PIC-50043', 20, 520, 'Compressor spillback pressure'),
    ...ln('gas', [206, 628, 260, 628]), V(260, 610, 60, 36, 'SI-5001', 'drum'), ...ln('gas', [320, 628, 370, 628]), CO(386, 628, 'K-5002-1'), ...ln('gas', [400, 628, 560, 628]), CO(576, 628, 'K-5002-2'), mot('HS-50020', 480, 690, 'MK-5002 blower motor'),
    ai('EI-50002', 530, 700, 'MK-5002 motor current'),
    ai('PI-50042', 20, 700, 'K-5002-1 suction pressure'), ai('PDI-50047', 20, 720, 'K-5002-1 differential pressure'), ai('PI-50046', 20, 740, 'K-5002-1 pressure'),
    ai('TI-50045', 260, 560, 'K-5002-1 bearing temperature'), ai('TI-50043', 420, 560, 'K-5002-2 bearing temperature'),
    ai('TI-50044', 250, 740, 'K-5002-1 oil temperature'), ai('TI-50046', 330, 740, 'K-5002-2 oil temperature'),
    ...ln('gas', [590, 628, 640, 628]), V(640, 610, 60, 36, 'SI-5003', 'drum'), ai('PI-50045', 720, 560, 'K-5002-2 suction pressure'), ai('PDI-50048', 720, 580, 'K-5002-2 differential pressure'), ai('PI-50049', 720, 600, 'K-5002-2 discharge pressure'),
    // spillback PC-50043 (SI-5003 → SI-5001)
    ...ln('gas', [670, 610, 670, 520, 290, 520, 290, 610], [{ cv: 'PIC-50043', tag: 'PIC-50043', l: 'PCV-50043', x: 450, y: 520 }]),
    ...ln('gas', [700, 628, 780, 628]), HX(796, 628, 'E-5017'), ...cwV(796, 628), ai('TI-50047', 850, 566, 'E-5017 outlet temperature'),
    ...ln('gas', [812, 628, 860, 628, 860, 344]), ...ln('gas', [860, 78, 860, 344, 884, 344]),
    // E-5010 / E-5007 / D-5005 / E-5008
    HX(900, 344, 'E-5010'), ...ln('gas', [900, 328, 900, 250, 1330, 250]), port(1336, 242, 'To E-5012 (LPSR2)', 'l', 'LPSR2'), ai('PI-50051', 1000, 224, 'E-5010 outlet pressure'),
    ...ln('gas', [916, 344, 1024, 344]), HX(1040, 344, 'E-5007'), ...ln('gas', [1056, 344, 1100, 344, 1100, 560, 1080, 560]),
    port(1336, 428, 'PROPYLENE LB', 'l'), ...ln('hc', [1330, 436, 1040, 436, 1040, 360], [{ cv: 'TIC-50057', tag: 'TIC-50057', l: 'TCD-50057', x: 1230, y: 436 }], { arr: true }), pic('TIC-50057', 1230, 460, 'E-5007 temperature'),
    ai('TI-50050', 960, 370, 'E-5010 outlet temperature'), ai('TI-50060', 1110, 300, 'E-5007 outlet temperature'),
    V(1000, 520, 80, 170, 'D-5005', 'col'), pic('LIC-50060', 1120, 480, 'D-5005 level'), ai('LDI-50060', 1000, 700, 'D-5005 level (differential)'), ai('PI-50062', 920, 560, 'D-5005 pressure'), ai('TI-50062', 920, 590, 'D-5005 temperature'),
    V(1130, 600, 120, 40, 'E-5008', 'drum'), pic('LIC-50050', 1270, 590, 'E-5008 level'), pic('TIC-50053', 1250, 650, 'E-5008 temperature'), ai('PI-50054', 1250, 540, 'E-5008 pressure'), ai('TI-50052', 1130, 570, 'E-5008 temperature'),
    port(1336, 612, 'PROPYLENE LB', 'l'), ...ln('hc', [1330, 620, 1250, 620], [{ tag: 'UZD-50053', x: 1310, y: 620 }, { cv: 'LIC-50050', tag: 'LIC-50050', l: 'LCD-50050', x: 1272, y: 620 }], { arr: true }),
    // pompen P-5006A/B
    ...ln('hc', [1040, 690, 1040, 780, 1104, 780]), ...pump(1120, 780, 'P-5006A', 'HS-50016'), ...ln('hc', [1136, 780, 1330, 780], [{ cv: 'FIC-50062', tag: 'FIC-50062', l: 'FCV-50062', x: 1230, y: 780 }], { arr: true }), port(1336, 772, 'P-5001/02/03', 'l', 'HPCOND'),
    pic('FIC-50062', 1190, 730, 'D-5005 liquid flow'), ai('FI-50060', 1250, 810, 'D-5005 liquid flow (FI)'),
    ...ln('hc', [1040, 780, 1040, 850, 1104, 850]), ...pump(1120, 850, 'P-5006B', 'HS-50026'), ...ln('hc', [1136, 850, 1170, 850, 1170, 780]),
    ...seq(430, 800, 300, 90, 'K-5002 compressor sequence', 'Blower loading'),
  ], 45),
};

// ---------------------------------------------------------------------------------------------- 5250OV02
export const lprecScreen: Sketch = {
  id: 'LPREC', nav: 'LP RECOVERY', title: 'Low pressure solvent recovery – PK-5002, E-5010/5007, D-5005, P-5006A/B and second condensation (E-5011…E-5015, D-5004)', unit: 'LPSEP', w: 1400, h: 900, level: 3, parent: 'LPSEP',
  items: shiftY([
    // inkomende gasstromen (collector x=440)
    port(6, 90, 'D-4003', 'r'), ...ln('gas', [40, 98, 440, 98], [{ cv: 'FIC-40026', tag: 'FIC-40026', l: 'FCV-40026', x: 110, y: 98 }, { tag: 'UZD-50052', x: 200, y: 98 }]), ai('FI-50050', 270, 66, 'PK-5003 flow'),
    port(6, 160, 'T-5004', 'r', 'LIR'), ...ln('gas', [40, 168, 440, 168]), port(6, 220, 'T-3001', 'r'), ...ln('gas', [40, 228, 440, 228]), port(6, 280, 'D-5001', 'r', 'HPCOND'), ...ln('gas', [40, 288, 440, 288]),
    ...ln('gas', [440, 98, 440, 330, 484, 330]), pic('PIC-50043', 20, 400, 'PK-5002 spillback pressure'),
    // compressie PK-5002
    port(6, 632, 'F-5002A/B', 'r'), ...ln('gas', [40, 640, 100, 640]), V(100, 622, 40, 36, 'F-5002', 'drum'), ...ln('gas', [140, 640, 194, 640]), HX(210, 640, 'E-5016'), ...cwV(210, 640),
    ...ln('gas', [226, 640, 290, 640]), CO(306, 640, 'PK-5002'), mot('HS-50020', 290, 700, 'MK-5002 compressor motor'), ...ln('gas', [320, 640, 380, 640]), HX(396, 640, 'E-5017'), ...cwV(396, 640), ...ln('gas', [412, 640, 440, 640, 440, 330]),
    ...ln('gas', [350, 640, 350, 560, 260, 560, 260, 640], [{ cv: 'PIC-50043', tag: 'PIC-50043', l: 'PCV-50043', x: 305, y: 560 }]),
    // E-5010 / E-5007 / D-5005
    HX(500, 330, 'E-5010'), ...ln('gas', [516, 330, 584, 330]), HX(600, 330, 'E-5007'), ...ln('gas', [616, 330, 720, 330, 720, 400]),
    port(566, 40, 'PROPYLENE LB', 'r'), ...ln('hc', [600, 70, 600, 314], [{ cv: 'TIC-50057', tag: 'TIC-50057', l: 'TCD-50057', x: 600, y: 190 }], { arr: true }), pic('TIC-50057', 625, 150, 'E-5007 temperature'),
    V(680, 400, 80, 170, 'D-5005', 'col'), pic('LIC-50060', 590, 430, 'D-5005 level'), ai('PI-50062', 780, 440, 'D-5005 pressure'), ai('TI-50062', 780, 470, 'D-5005 temperature'),
    port(6, 500, 'PROPYLENE LB', 'r'), V(250, 480, 110, 40, 'E-5008', 'drum'), ...ln('hc', [40, 500, 250, 500], [{ tag: 'UZD-50053', x: 90, y: 500 }, { cv: 'LIC-50050', tag: 'LIC-50050', l: 'LCD-50050', x: 170, y: 500 }], { arr: true }), pic('LIC-50050', 250, 410, 'E-5008 level'),
    // pompen P-5006A/B → HP condensatie
    ...ln('hc', [720, 570, 720, 730, 784, 730]), ...pump(800, 730, 'P-5006A', 'HS-50016'), ...ln('hc', [816, 730, 1340, 730], [{ cv: 'FIC-50062', tag: 'FIC-50062', l: 'FCV-50062', x: 1000, y: 730 }], { arr: true }), port(1346, 722, 'P-5001/02/03', 'l', 'HPCOND'), pic('FIC-50062', 1040, 670, 'D-5005 liquid flow'),
    ...ln('hc', [720, 730, 720, 800, 784, 800]), ...pump(800, 800, 'P-5006B', 'HS-50026'), ...ln('hc', [816, 800, 880, 800, 880, 730]),
    // 2e condensatie
    ...ln('gas', [760, 430, 880, 430, 880, 300]), HX(880, 284, 'E-5011'), ...cwH(880, 284), ...ln('gas', [880, 268, 880, 200, 1000, 200]), HX(1016, 200, 'E-5015'), ...ln('gas', [1032, 200, 1100, 200, 1100, 330]), HX(1100, 346, 'E-5013'),
    ...ln('gas', [1100, 362, 1100, 430, 1140, 430]), V(1140, 400, 80, 170, 'D-5004', 'col'), pic('LIC-50281', 1240, 440, 'D-5004 level'), ai('PI-50287', 1240, 400, 'D-5004 pressure'),
    ...ln('gas', [1180, 400, 1180, 110, 1340, 110], [{ cv: 'PIC-50283', tag: 'PIC-50283', l: 'PCV-50283', x: 1260, y: 110 }], { arr: true }), port(1346, 102, 'D-9102', 'l'), pic('PIC-50283', 1200, 40, 'D-5004 vent pressure'), ai('FI-50280', 1030, 120, 'D-5004 vent flow'),
    ...ln('hc', [1160, 570, 1160, 640, 1340, 640], [{ cv: 'LIC-50281', tag: 'LIC-50281', l: 'LCV-50281', x: 1250, y: 640 }], { arr: true }), port(1346, 632, 'T-5001', 'l', 'HPCOND'),
    V(1260, 500, 110, 40, 'E-5014', 'drum'), pic('LIC-50280', 1260, 550, 'E-5014 level'), port(1346, 482, 'PROPYLENE LB', 'l'), ...ln('hc', [1340, 490, 1260, 490], [{ cv: 'LIC-50280', tag: 'LIC-50280', l: 'LCV-50280', x: 1300, y: 490 }], { arr: true }),
    T(20, 850, 'Details: LPSR COND 1 (primary) and LPSR COND 2 (secondary)', 'glabel dim'),
  ], 45),
};

// ---------------------------------------------------------------------------------------------- 5250OP03
export const lirScreen: Sketch = {
  id: 'LIR', nav: 'LIR COLUMNS', title: 'LIR columns – T-5004 heavies column with E-5004 and T-5002 lean isobutane column with E-5009', unit: 'LPSEP', w: 1320, h: 880, level: 3, parent: 'LPSEP',
  items: shiftY([
    // ---------------- T-5004 (links)
    V(300, 100, 44, 170, 'T-5004 packing', 'col'), V(240, 270, 190, 56, 'T-5004 sump', 'drum'), HX(224, 298, 'E-5004'),
    ...ln('gas', [322, 100, 322, 60, 40, 60], [{ cv: 'PIC-50140', tag: 'PIC-50140', l: 'PCV-50140', x: 150, y: 60 }], { arr: true }), port(6, 52, 'E-5010', 'r', 'LPSR1'),
    ai('TI-50141', 345, 60, 'T-5004 overhead temperature'), pic('PIC-50140', 345, 90, 'T-5004 pressure'), ai('PDI-50142', 345, 190, 'T-5004 differential pressure'), ai('PI-50141', 345, 210, 'T-5004 pressure (PI)'),
    port(6, 182, 'T-5001', 'r', 'HPCOND'), ...ln('sol', [40, 190, 300, 190], [{ cv: 'FIC-50140', tag: 'FIC-50140', l: 'FCV-50140', x: 150, y: 190 }], { arr: true }), pic('FIC-50140', 60, 215),
    port(6, 330, 'VLS', 'r'), ...ln('ste', [40, 338, 208, 338], [{ cv: 'FIC-50141', tag: 'FIC-50141', l: 'FCV-50141', x: 110, y: 338 }], { arr: true }), pic('FIC-50141', 20, 360),
    ...ln('ste', [224, 312, 224, 420, 40, 420], [], { arr: true }), port(6, 412, 'CC', 'r'),
    pic('LIC-50141', 400, 270, 'T-5004 level'),
    ...ln('hc', [330, 326, 330, 480, 40, 480], [{ cv: 'TIC-50143', tag: 'TIC-50143', l: 'TCV-50143', x: 200, y: 480 }], { arr: true }), port(6, 472, 'D-9102', 'r'), pic('TIC-50143', 260, 440, 'T-5004 bottoms temperature'), ai('FI-50143', 120, 500, 'T-5004 bottoms flow'),
    port(6, 560, 'D-5005', 'r', 'LPSR1'), ...ln('hc', [40, 568, 330, 568, 330, 480]),
    // ---------------- T-5002 (rechts)
    V(900, 100, 44, 170, 'T-5002 packing', 'col'), V(840, 270, 190, 56, 'T-5002 sump', 'drum'), HX(1054, 298, 'E-5009'),
    ...ln('gas', [922, 100, 922, 60, 1260, 60], [{ cv: 'PIC-50261', tag: 'PIC-50261', l: 'PCV-50261', x: 1100, y: 60 }], { arr: true }), port(1266, 52, 'E-5001', 'l', 'HPCOND'),
    ai('FI-50260', 1010, 30, 'T-5002 overhead flow'), ai('TI-50266', 760, 30, 'T-5002 overhead temperature'), pic('PIC-50261', 960, 90, 'T-5002 pressure'), ai('PI-50265', 760, 60, 'T-5002 pressure (PI)'), ai('PDI-50265', 760, 190, 'T-5002 differential pressure'),
    port(1266, 182, 'P-5003', 'l', 'HPCOND'), ...ln('sol', [1260, 190, 900, 190], [{ cv: 'FIC-50263', tag: 'FIC-50263', l: 'FCV-50263', x: 1100, y: 190 }], { arr: true }), pic('FIC-50263', 1170, 215),
    port(1266, 330, 'VLS', 'l'), ...ln('ste', [1260, 338, 1070, 338], [{ cv: 'FIC-50262', tag: 'FIC-50262', l: 'FCV-50262', x: 1170, y: 338 }], { arr: true }), pic('FIC-50262', 1130, 270, 'T-5002 reboiler steam'), pic('FFIC-50262', 1190, 360, 'Steam / feed ratio'),
    ...ln('ste', [1054, 312, 1054, 410, 1260, 410], [], { arr: true }), port(1266, 402, 'CC', 'l'),
    pic('LIC-50261', 700, 270, 'T-5002 level'), ai('TI-50262', 700, 360, 'T-5002 temperature'),
    ...ln('hc', [870, 326, 870, 470, 1000, 470]), HX(1016, 470, 'E-5006'), ...ln('hc', [1032, 470, 1260, 470], [{ cv: 'LIC-50261', tag: 'LIC-50261', l: 'LCV-50261', x: 1130, y: 470 }], { arr: true }), port(1266, 462, 'T-5001', 'l', 'HPCOND'), ai('FI-50261', 1100, 490, 'T-5002 bottoms flow'), ai('TI-50283', 1060, 440, 'E-5006 outlet temperature'),
    ...ln('pw', [1016, 540, 1016, 486], [], { arr: true }), port(982, 532, 'CWS', 'r'), ...ln('pw', [1016, 454, 1016, 400], [], { arr: true }), port(982, 386, 'CWR', 'r'),
    // naar de katalysatorbereiding (LIR)
    ...ln('hc', [870, 326, 870, 640, 1260, 640], [{ cv: 'FIC-30040', tag: 'FIC-30040', l: 'FCV-30040', x: 1000, y: 640 }], { arr: true }), port(1266, 632, 'T-5001', 'l', 'HPCOND'), pic('FIC-30040', 1060, 580, 'LIR to catalyst preparation'),
    ...ln('hc', [870, 640, 870, 720, 1260, 720], [{ cv: 'FIC-30061', tag: 'FIC-30061', l: 'FCV-30061', x: 1100, y: 720 }], { arr: true }), port(1266, 712, 'D-3005/8/10', 'l'), xv('UZV-30040', 1000, 720), pic('FIC-30061', 1130, 745),
    ...seq(480, 560, 260, 100, 'SEQ-5050 purge', 'Waiting to start purge'),
  ], 45),
};

// ---------------------------------------------------------------------------------------------- 5250OP01
export const hpcondScreen: Sketch = {
  id: 'HPCOND', nav: 'HP CONDENSATION', title: 'High pressure condensation – T-5001 HSR column, E-5001, D-5001, E-5002/5003, P-5001/5002/5003, D-5005', unit: 'LPSEP', w: 1400, h: 900, level: 3, parent: 'LPSEP',
  items: shiftY([
    // kolom T-5001
    V(300, 130, 70, 380, 'T-5001', 'col'), pic('LIC-50121', 400, 440, 'T-5001 level'), ai('LI-50122', 400, 475, 'T-5001 level (LI)'),
    port(6, 160, 'E-5006', 'r', 'LIR'), ...ln('sol', [40, 168, 300, 168]), ai('PDI-50124', 80, 200, 'T-5001 differential pressure'), ai('FI-50281', 80, 225, 'Feed flow'),
    port(6, 290, 'E-5013', 'r', 'LPSR2'), ...ln('sol', [40, 298, 300, 298]), ai('PI-50123', 80, 322, 'T-5001 pressure'),
    port(6, 360, 'F-5001A/B', 'r'), ...ln('sol', [40, 368, 300, 368], [], { arr: true }), ai('FI-50124', 60, 392, 'Feed flow 3'),
    // voedingen bovenin
    ai('FI-50120', 180, 20, 'T-5001 total feed flow'), pic('FIC-50120', 250, 12, 'T-5001 feed flow'), pic('FIC-50121', 520, 188, 'T-5001 solvent ratio feed'), pic('FIC-50122', 520, 260, 'T-5001 bottoms flow'),
    ai('PI-50122', 160, 70, 'T-5001 head pressure'), ai('TI-50127', 330, 70, 'T-5001 head temperature'), ai('TI-50121', 190, 130, 'T-5001 tray temperature'), ai('TI-50120', 380, 520, 'T-5001 bottoms temperature'), ai('TI-50128', 380, 560, 'T-5001 sump temperature'),
    // VLS-reboiler E-5002 + CC
    HX(220, 470, 'E-5002'), port(6, 450, 'VLS', 'r'), ...ln('ste', [40, 458, 204, 458], [{ cv: 'FIC-50123', tag: 'FIC-50123', l: 'FCV-50123', x: 110, y: 458 }], { arr: true }), port(6, 500, 'LSC', 'r'), ...ln('ste', [204, 484, 40, 484], [], { arr: true }),
    port(6, 640, 'T-5004', 'r', 'LIR'), ...ln('sol', [40, 648, 330, 648, 330, 510], [{ cv: 'FIC-50140', tag: 'FIC-50140', l: 'FCV-50140', x: 150, y: 648 }], { arr: true }), pic('FIC-50140', 60, 670),
    // bodem: E-5003
    ...ln('sol', [335, 510, 335, 590]), HX(335, 606, 'E-5003'), ...cwH(335, 606), ...ln('sol', [335, 622, 335, 760, 40, 760], [{ cv: 'FIC-50060', tag: 'FIC-50060', l: 'FCV-50060', x: 335, y: 700 }], { arr: true }), ai('FI-50060', 120, 790, 'T-5001 bottoms flow'), port(6, 752, 'P-5004', 'r'), pic('FIC-50060', 360, 690),
    port(6, 810, 'E-5007', 'r', 'LPSR1'), ...ln('sol', [40, 818, 335, 818, 335, 760]),
    // kop: E-5001 + D-5001
    ...ln('gas', [335, 130, 335, 60, 720, 60, 720, 230]), HX(720, 246, 'E-5001'), ...cwH(720, 246), ...ln('gas', [720, 262, 720, 340, 760, 340]),
    V(760, 330, 220, 64, 'D-5001', 'drum'), pic('LIC-50160', 880, 410, 'D-5001 level'), ai('LI-50161', 760, 410, 'D-5001 level (LI)'), ai('TI-50161', 760, 435, 'D-5001 temperature'), ai('PI-50187', 1000, 440, 'D-5001 pressure'), ai('TI-50166', 1000, 360, 'D-5001 temperature (2)'),
    ...ln('gas', [580, 60, 580, 380, 760, 380], [{ cv: 'PIC-50160A', tag: 'PIC-50160A', l: 'PCV-50160A', x: 580, y: 200 }]), pic('PIC-50160A', 600, 150),
    ...ln('gas', [870, 330, 870, 200, 1330, 200], [{ cv: 'PIC-50160B', tag: 'PIC-50160B', l: 'PCV-50160B', x: 1130, y: 200 }, { tag: 'UZV-50160', x: 960, y: 200 }], { arr: true }), port(1336, 192, 'E-5010', 'l', 'LPSR1'), pic('PIC-50160B', 1060, 130), ai('FI-50160', 960, 170, 'D-5001 vent flow'),
    port(1336, 112, 'R-1401', 'l'), ...ln('gas', [1000, 120, 1330, 120], [{ cv: 'FIC-50161', tag: 'FIC-50161', l: 'FCV-50161', x: 1200, y: 120 }], { arr: true }), pic('FIC-50161', 1230, 60, 'Gas to R-1401'),
    // D-5001 bodem → pompen
    ...ln('sol', [870, 394, 870, 650]), ...ln('sol', [870, 470, 964, 470]), ...pump(980, 470, 'P-5003', 'HS-50026B'), ...ln('sol', [996, 470, 1330, 470], [{ cv: 'FIC-50181', tag: 'FIC-50181', l: 'FCV-50181', x: 1130, y: 470 }], { arr: true }), port(1336, 462, 'R-3001 / R-3002', 'l', 'REACT'), pic('FIC-50181', 1180, 500, 'LSR / HSR to reactors'),
    ...ln('sol', [870, 570, 964, 570]), ...pump(980, 570, 'P-5002', 'HS-50003'), ...ln('sol', [996, 570, 1330, 570], [{ cv: 'FIC-50180', tag: 'FIC-50180', l: 'FCV-50180', x: 1130, y: 570 }], { arr: true }), port(1336, 562, 'R-3001 / R-3002', 'l', 'REACT'), pic('FIC-50180', 1180, 600, 'HSR to reactors'), sel('HS-50180', 1060, 650, 'HSR / LSR selector'),
    ...ln('sol', [870, 650, 964, 650]), ...pump(980, 650, 'P-5001', 'HS-50001'), ...ln('sol', [996, 650, 1330, 650], [], { arr: true }), port(1336, 642, 'T-5002', 'l', 'LIR'),
    port(1336, 730, 'R-5002', 'l'), ...ln('sol', [870, 730, 1330, 730], [], { arr: true }), port(1336, 790, 'R-3001 / R-3002', 'l', 'REACT'), ...ln('sol', [870, 798, 1330, 798]),
    // D-5005 uit P-5006 + HSR/LSR selector
    V(520, 630, 70, 120, 'D-5005', 'tank'), pic('LIC-50060', 430, 640, 'D-5005 level'), ai('TI-50123', 600, 780, 'E-5003 outlet temperature'), ai('TI-50181', 600, 810, 'D-5005 temperature'),
    port(500, 830, 'P-5006', 'r', 'LPSR1'),
  ], 45),
};

// ---------------------------------------------------------------------------------------------- 5250OV01
export const hprecScreen: Sketch = {
  id: 'HPREC', nav: 'HP RECOVERY', title: 'High pressure solvent recovery – T-5001, E-5001, D-5001, T-5004, T-5002, pumps P-5001/5002/5003 and additive system', unit: 'LPSEP', w: 1400, h: 900, level: 3, parent: 'LPSEP',
  items: shiftY([
    // T-5001 + voedingen
    V(300, 150, 70, 340, 'T-5001', 'col'), pic('LIC-50121', 390, 400, 'T-5001 level'), pic('FIC-50121', 390, 180, 'Feed ratio'), pic('FIC-50122', 390, 270, 'Bottoms flow'),
    port(6, 170, 'F-4001A/B', 'r'), ...ln('sol', [40, 178, 300, 178]), port(6, 300, 'T-5002', 'r', 'LIR'), ...ln('sol', [40, 308, 300, 308]),
    // kop: E-5001 + D-5001
    ...ln('gas', [335, 150, 335, 80, 620, 80, 620, 200]), HX(620, 216, 'E-5001'), ...cwH(620, 216), ...ln('gas', [620, 232, 620, 300, 700, 300]),
    V(700, 280, 200, 56, 'D-5001', 'drum'), pic('LIC-50160', 760, 350, 'D-5001 level'),
    ...ln('gas', [520, 80, 520, 325, 700, 325], [{ cv: 'PIC-50160A', tag: 'PIC-50160A', l: 'PCV-50160A', x: 520, y: 200 }]), pic('PIC-50160A', 540, 120),
    ...ln('gas', [880, 280, 880, 180, 1330, 180], [{ cv: 'PIC-50160B', tag: 'PIC-50160B', l: 'PCV-50160B', x: 1100, y: 180 }], { arr: true }), port(1336, 172, 'E-5010', 'l', 'LPSR1'), pic('PIC-50160B', 1020, 110),
    // reboiler E-5002
    HX(284, 480, 'E-5002'), port(6, 470, 'VLS', 'r'), ...ln('ste', [40, 478, 268, 478], [{ cv: 'FIC-50123', tag: 'FIC-50123', l: 'FCV-50123', x: 120, y: 478 }], { arr: true }), pic('FIC-50123', 60, 500, 'Reboiler steam flow'), port(6, 560, 'CC', 'r'), ...ln('ste', [284, 496, 284, 568, 40, 568], [], { arr: true }),
    // bodem: E-5003
    ...ln('sol', [335, 490, 335, 570]), HX(335, 586, 'E-5003'), ...cwH(335, 586), ...ln('sol', [335, 602, 335, 700, 40, 700], [{ cv: 'FIC-50060', tag: 'FIC-50060', l: 'FCV-50060', x: 335, y: 660 }], { arr: true }), port(6, 692, 'P-5004', 'r'),
    ...ln('sol', [40, 768, 335, 768, 335, 700]), port(6, 760, 'E-5007', 'r', 'LPSR1'),
    // pompen
    ...ln('sol', [800, 336, 800, 640]), ...ln('sol', [800, 420, 864, 420]), ...pump(880, 420, 'P-5003', 'HS-50026B'), ...ln('sol', [896, 420, 1330, 420], [{ cv: 'FIC-50181', tag: 'FIC-50181', l: 'FCV-50181', x: 1050, y: 420 }], { arr: true }), port(1336, 412, 'R-3001 / R-3002', 'l', 'REACT'), pic('FIC-50181', 1090, 440, 'LSR to reactors'),
    ...ln('sol', [800, 520, 864, 520]), ...pump(880, 520, 'P-5002', 'HS-50003'), ...ln('sol', [896, 520, 1330, 520], [{ cv: 'FIC-50180', tag: 'FIC-50180', l: 'FCV-50180', x: 1050, y: 520 }], { arr: true }), port(1336, 512, 'R-3001 / R-3002', 'l', 'REACT'), pic('FIC-50180', 1090, 540, 'HSR to reactors'),
    ...ln('sol', [800, 620, 864, 620]), ...pump(880, 620, 'P-5001', 'HS-50001'), ...ln('sol', [896, 620, 1330, 620], [], { arr: true }), port(1336, 612, 'T-5002', 'l', 'LIR'),
    // T-5004 (links onder)
    V(480, 560, 44, 110, 'T-5004', 'col'), V(440, 670, 140, 40, 'T-5004 sump', 'drum'), ...ln('gas', [502, 560, 502, 520, 640, 520]), port(646, 512, 'E-5010', 'l', 'LIR'), pic('LIC-50141', 590, 610, 'T-5004 level'), pic('TIC-50143', 440, 730, 'T-5004 temperature'),
    // T-5002 (rechts onder)
    V(1100, 690, 44, 110, 'T-5002', 'col'), V(1060, 800, 140, 40, 'T-5002 sump', 'drum'), pic('LIC-50261', 1010, 690, 'T-5002 level'), pic('PIC-50261', 1220, 690, 'T-5002 pressure'), pic('FIC-50263', 1220, 760, 'T-5002 feed'),
    // additief
    V(580, 790, 60, 60, 'D-5006', 'tank'), V(670, 790, 60, 60, 'D-5002', 'tank'), mot('HS-50101', 740, 870, 'M-5001 agitator'), ...ln('hc', [730, 820, 790, 820]), ...pump(806, 820, 'P-5004', 'HS-50004'), ...ln('hc', [822, 820, 1000, 820], [{ cv: 'FIC-50200', tag: 'FIC-50200', l: 'FCV-50200', x: 910, y: 820 }], { arr: true }), pic('FIC-50200', 840, 740, 'Additive flow'),
    port(1006, 812, 'T-5001', 'l'),
  ], 45),
};

export const SOLVENT_SCREENS: Sketch[] = [lpsr2Screen, lpsr1Screen, lprecScreen, lirScreen, hpcondScreen, hprecScreen];
void sel;
