import { port, V, CO, HX, T, Z, XS as xs, ai, pic, mot, sel, type Item, type Sketch } from '../sketch';
import { ln, shiftY } from '../flow';

/** SAS: HP-separator V-4001 (flash) en de twee lock-hoppers S-44001A/B (HP → LP) met sequentiepaneel. Alle kleppen staan op hun leiding. */
export const sasScreen: Sketch = {
  id: 'SAS', nav: 'SAS / HP SEP', title: 'SAS – High Pressure Separator V-4001 and lock hoppers S-44001A/B', unit: 'DEGAS', w: 1100, h: 760, level: 2, parent: 'DEGAS',
  items: shiftY([
    V(300, 80, 70, 100, 'V-4001', 'cone'),
    port(8, 100, 'From hydrocyclones (E-3001A/B)', 'r', 'SLURRY'), ...ln('hc', [42, 118, 300, 118], [], { arr: true }),
    ai('PI-40004', 150, 140, 'HP separator pressure'), ai('TI-40001', 150, 170), ai('LI-40001', 150, 200, 'HP separator level'),
    // flash-gas: PCV naar HP-recovery via filter S-44013A/B
    ...ln('gas', [335, 80, 335, 50, 700, 50, 700, 95], [{ tag: 'PIC-40015', cv: 'PIC-40015', l: 'PCV-40015', x: 480, y: 50 }, { tag: 'KSV-40121', x: 700, y: 72 }]),
    pic('PIC-40015', 545, 70, 'HP separator pressure control'),
    V(682, 95, 36, 60, 'S-44013A/B', 'tank'), ai('PDI-40051', 735, 100), ai('PDI-40056', 735, 130), ai('FI-40040', 735, 170),
    ...ln('gas', [700, 155, 700, 240, 800, 240], [{ tag: 'KSV-40131', x: 700, y: 198 }], { arr: true }), port(806, 232, 'To HP recovery (V-43014)', 'r', 'HPSR'),
    // poeder: V-4001 → S-44009 → verdeelleiding → hoppers
    ...ln('pow', [335, 180, 335, 230], [{ tag: 'KSV-40531', x: 335, y: 205 }]), V(316, 230, 38, 36, 'S-44009', 'tank'),
    ...ln('pow', [335, 266, 335, 310, 590, 310], [{ tag: 'KSV-40113', x: 335, y: 288 }]),
    ...ln('pow', [470, 310, 470, 350], [{ tag: 'UZV-40102A', x: 470, y: 330 }]), ...ln('pow', [590, 310, 590, 350], [{ tag: 'UZV-40105A', x: 590, y: 330 }]),
    V(450, 350, 40, 70, 'S-44001A', 'hop'), V(570, 350, 40, 70, 'S-44001B', 'hop'),
    // drukopbouw, drukvereffening, drukverlaging
    port(206, 357, 'HPSR gas (pressurising)', 'r', 'HPSR'), ...ln('gas', [240, 373, 450, 373], [{ tag: 'UZV-40101A', x: 340, y: 373 }], { arr: true }),
    port(770, 357, 'HPSR gas', 'l', 'HPSR'), ...ln('gas', [770, 373, 610, 373], [{ tag: 'UZV-40104B', x: 690, y: 373 }], { arr: true }),
    ...ln('gas', [490, 395, 570, 395], [{ tag: 'UZV-40108', x: 530, y: 395 }]),
    ...ln('gas', [450, 400, 400, 400, 400, 600], [{ tag: 'UZV-40103A', x: 400, y: 490 }], { arr: true }), port(366, 606, 'Depress gas → V-4003', 'r', 'DEGAS'),
    ...ln('gas', [610, 400, 710, 400, 710, 600], [{ tag: 'UZV-40106B', x: 710, y: 490 }], { arr: true }), port(676, 606, 'Depress gas → V-4003', 'r', 'DEGAS'),
    // bodemuitgang (twee kleppen in serie per hopper) naar de degasser
    ...ln('pow', [470, 420, 470, 540, 530, 540, 530, 590], [{ tag: 'KSV-40111', x: 470, y: 452 }, { tag: 'UZV-40107A', x: 470, y: 505 }], { arr: true }),
    ...ln('pow', [590, 420, 590, 540, 530, 540], [{ tag: 'KSV-40112', x: 590, y: 452 }, { tag: 'UZV-40107B', x: 590, y: 505 }]),
    port(496, 596, 'To degasser V-4003', 'r', 'DEGAS'),
    ai('PIT-40101A', 240, 410, 'SAS A pressure'), ai('LI-40111A', 240, 440, 'SAS A fill'), ai('PIT-40101B', 700, 420, 'SAS B pressure'), ai('LI-40111B', 700, 450, 'SAS B fill'),
    // gemeenschappelijke bypass-voorzieningen van de oude V-44002A/B (niet in gebruik)
    Z(10, 640, 400, 110, 'Spare V-44002A/B (not in service)'), sel('HS-40012', 20, 664, 'V-44002 selection'),
    ai('PI-40002', 130, 664), ai('PI-40005', 215, 664), ai('LI-40008', 130, 700), ai('LI-40012', 215, 700),
  ], 40),
};

/** Degassing: degasser V-4003 met overhead-filters, stikstofspoeling en poederuitvoer. */
export const degasScreen: Sketch = {
  id: 'DEGAS', nav: 'DEGASSING', title: 'Degassing – degasser V-4003, overhead filters S-44012A/B, N2 sweep', unit: 'DEGAS', w: 1100, h: 560, level: 2, parent: 'OVERVIEW',
  items: shiftY([
    Z(8, 62, 140, 150, 'Gas analysis'), ai('QI-40140B', 30, 88, 'H2'), ai('QI-40140E', 30, 112, 'C2='), ai('QI-40140F', 30, 136, 'C4='), ai('QI-40140H', 30, 160, 'C6='),
    V(400, 120, 130, 220, 'V-4003 Degasser', 'drum'),
    port(440, 52, 'Powder from SAS (S-44001A/B)', 'r', 'SAS'), ...ln('pow', [457, 68, 457, 120], [], { arr: true }),
    port(190, 232, 'Depress gas from SAS', 'r', 'SAS'), ...ln('gas', [224, 240, 400, 240], [], { arr: true }),
    // overhead: UZV-40031 en PCV-40068 naar filter S-44012A/B
    ...ln('gas', [530, 150, 640, 150, 640, 100, 760, 100, 760, 140], [{ tag: 'UZV-40031', x: 585, y: 150 }, { tag: 'PIC-40068', cv: 'PIC-40068', l: 'PCV-40068', x: 700, y: 100 }]),
    pic('PIC-40068', 620, 8, 'Degasser pressure control'),
    V(742, 140, 36, 60, 'S-44012A/B', 'tank'), ai('FI-40050', 800, 140), ai('PDI-40052', 800, 170), ai('PDI-40057', 800, 200),
    ...ln('gas', [760, 200, 760, 270, 900, 270], [], { arr: true }), port(906, 262, 'To LP separation (S-43003)', 'r', 'LPSEP'),
    ai('PIT-40068', 548, 190, 'Degasser pressure'), ai('TI-40023', 548, 225), ai('LB-40021', 548, 260), ai('LB-40022', 548, 290), ai('QI-40030', 548, 320, 'Resin residual hydrocarbons'),
    // N2-spoeling
    port(30, 292, 'N2 sweep (E-45010)', 'r'), ...ln('n2', [64, 300, 400, 300], [{ tag: 'FIC-40026', cv: 'FIC-40026', l: 'FCV-40026', x: 230, y: 300 }], { arr: true }),
    pic('FIC-40026', 120, 326, 'N2 sweep flow'),
    // poederuitvoer: LCV-40005 (roterende klep) naar de poedervoedingshopper
    ...ln('pow', [465, 340, 465, 440, 720, 440], [{ tag: 'LIC-40020', cv: 'LIC-40020', l: 'LCV-40005', x: 465, y: 390 }], { arr: true }),
    pic('LIC-40020', 300, 380, 'Degasser level'), port(726, 432, 'To powder feed hopper', 'r', 'PFH'),
  ], 30),
};

/** Poedervoedingshopper V-44202: vangt het poeder van de degasser op en voert het met N2-transport naar de additieven/extruder. */
export const pfhScreen: Sketch = {
  id: 'PFH', nav: 'POWDER FEED', title: 'Powder feed hopper V-44202 and powder conveying', unit: 'DEGAS', w: 1000, h: 740, level: 2, parent: 'DEGAS',
  items: shiftY([
    port(40, 92, 'Powder from degasser V-4003', 'r', 'DEGAS'), ...ln('pow', [74, 100, 400, 100, 400, 140], [], { arr: true }),
    V(350, 140, 100, 150, 'V-44202', 'hop'), T(470, 175, 'Powder feed hopper', 'glabel b'), pic('LIC-40001', 470, 190, 'V-44202 level'), ai('LB-40002', 470, 250),
    // uitvoer via roterende klep, N2-transport, sluisklepjes in serie
    ...ln('pow', [400, 290, 400, 440, 940, 440], [{ tag: 'KSV-40201', x: 520, y: 440 }, { tag: 'UZV-40161', x: 620, y: 440 }, { tag: 'UZV-40162', x: 720, y: 440 }, { tag: 'KSV-40401', x: 820, y: 440 }], { arr: true }),
    xs(400, 330, 'RV'), mot('HS-40006', 450, 300), pic('SIC-40006', 540, 300),
    port(946, 432, 'To resin additives (V-46001)', 'l', 'ADDIT'),
    port(40, 372, 'Conveying N2 (NL Hdr)', 'r'), ...ln('n2', [74, 380, 400, 380], [{ tag: 'FIC-40030', cv: 'FIC-40030', l: 'FCV-40030', x: 230, y: 380 }], { arr: true }),
    pic('FIC-40030', 100, 300, 'Conveying N2 flow'),
    // blowers K-44001A/B
    Z(20, 540, 780, 230, 'Conveying blowers K-44001A/B'),
    port(30, 572, 'N2 (NM Hdr)', 'r'), port(30, 642, 'N2 (NM Hdr)', 'r'),
    ...ln('n2', [64, 580, 226, 580], [{ tag: 'KSV-40084', x: 140, y: 580 }]), ...ln('n2', [64, 650, 226, 650], [{ tag: 'KSV-40082', x: 140, y: 650 }]),
    CO(260, 580, 'K-44001A'), CO(260, 650, 'K-44001B'),
    ...ln('n2', [276, 580, 420, 580, 420, 615, 520, 615], [{ tag: 'KSV-40081', x: 350, y: 580 }]), ...ln('n2', [276, 650, 420, 650, 420, 615], [{ tag: 'KSV-40083', x: 350, y: 650 }]),
    HX(540, 615, 'E-44001'), ...ln('n2', [556, 615, 760, 615], [{ tag: 'PIC-40082', cv: 'PIC-40082', l: 'PCV-40082A', x: 650, y: 615 }], { arr: true }),
    mot('HS-40001', 150, 485), mot('HS-40004', 150, 675), pic('SIC-40001', 300, 480), pic('SIC-40004', 300, 680),
    pic('PIC-40082', 540, 690), pic('PIC-40012', 650, 690), pic('PIC-40034', 760, 690), pic('FIC-40020', 870, 690),
    ai('PDI-40088', 430, 490, 'K-44001A'), ai('PDI-40097', 430, 690, 'K-44001B'), ai('PI-40089', 660, 560), ai('TI-40082', 660, 660), ai('TY-40021', 540, 560),
  ], 30),
};
