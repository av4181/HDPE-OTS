import { port, V, CO, HX, T, Z, XS as xs, ai, pic, mot, sel, xv, type Item, type Sketch } from '../sketch';
import { ln, shiftY } from '../flow';

/** SAS: HP-separator V-4001 (flash) en de twee discharge vessels V-4002A/B (HP → LP) met sequentiepaneel. Alle kleppen staan op hun leiding. */
export const sasScreen: Sketch = {
  id: 'SAS', nav: 'SAS / HP SEP', title: 'SAS – High Pressure Separator V-4001, cyclone S-4009 and discharge vessels V-4002A/B', unit: 'DEGAS', w: 1100, h: 760, level: 2, parent: 'DEGAS',
  items: shiftY([
    V(300, 80, 70, 100, 'V-4001', 'cone'),
    port(8, 100, 'From E-3001A (PFD 303)', 'r', 'SLURRY'), ...ln('hc', [42, 118, 300, 118], [], { arr: true }),
    port(8, 58, 'From E-3001B (PFD 303)', 'r', 'SLURRY'), ...ln('hc', [42, 76, 300, 76], [], { arr: true }),
    ai('PI-40004', 150, 140, 'HP separator pressure'), ai('TI-40001', 150, 170), ai('LI-40001', 150, 200, 'HP separator level'),
    // flash-gas: PCV naar overhead-cyclone S-4009, gas naar S-4001A/B (HPSR), vaste stof naar de degasser
    ...ln('gas', [335, 80, 335, 50, 700, 50, 700, 95], [{ tag: 'PIC-40015', cv: 'PIC-40015', l: 'PCV-40015', x: 480, y: 50 }, { tag: 'KSV-40121', x: 700, y: 72 }]),
    pic('PIC-40015', 545, 70, 'HP separator pressure control'),
    V(682, 95, 36, 60, 'S-4009', 'cone'), ai('FI-40040', 760, 150),
    ...ln('gas', [718, 115, 800, 115], [{ tag: 'KSV-40131', x: 735, y: 115 }], { arr: true }), port(806, 107, 'To S-4001A/B (HPSR)', 'r', 'HPSR'),
    ...ln('pow', [700, 155, 700, 240, 800, 240], [{ tag: 'KSV-40132', x: 700, y: 198 }], { arr: true }), port(806, 232, 'Solids to V-4003', 'r', 'DEGAS'),
    // poeder: V-4001 → verdeelleiding → V-4002A/B (sluisvaten); bypass naar de degasser (alleen bij shutdown)
    ...ln('pow', [335, 180, 335, 310, 590, 310], [{ tag: 'KSV-40531', x: 335, y: 215 }, { tag: 'KSV-40113', x: 335, y: 275 }]),
    ...ln('pow', [590, 310, 800, 310], [{ tag: 'KSV-40133', x: 680, y: 310 }], { arr: true, dash: true }), port(806, 302, 'Shutdown bypass', 'r', 'DEGAS'),
    ...ln('pow', [470, 310, 470, 350], [{ tag: 'UZV-40102A', x: 470, y: 330 }]), ...ln('pow', [590, 310, 590, 350], [{ tag: 'UZV-40105A', x: 590, y: 330 }]),
    V(450, 350, 40, 70, 'V-4002A', 'hop'), V(570, 350, 40, 70, 'V-4002B', 'hop'),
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
    ai('LAL-40009', 240, 480, 'V-4002A low level'), ai('LAH-40007', 240, 515, 'V-4002A high level'), ai('LAL-40013', 760, 480, 'V-4002B low level'), ai('LAH-40011', 760, 515, 'V-4002B high level'),
    ai('PIT-40101A', 240, 410, 'SAS A pressure'), ai('LI-40111A', 240, 440, 'SAS A fill'), ai('PIT-40101B', 700, 420, 'SAS B pressure'), ai('LI-40111B', 700, 450, 'SAS B fill'),
    // gemeenschappelijke instrumenten van de V-4002A/B-sluisvaten
    Z(10, 640, 400, 110, 'V-4002A/B common'), sel('HS-40012', 20, 664, 'V-4002 selection'),
    ai('PI-40002', 130, 664), ai('PI-40005', 215, 664), ai('LI-40008', 130, 700, 'V-4002A level'), ai('LI-40012', 215, 700, 'V-4002B level'), xv('XV-40008', 300, 664, false, 'V-4002A fill/empty'), xv('XV-40009', 340, 664, false, 'V-4002B fill/empty'), ai('SEQ-4050', 215, 730, 'Flake storage sequence status'),
  ], 40),
};

/** Degassing: degasser V-4003 (PFD 401) met S-4011-filter, N2-spoeling (sweep + purge), stoomjacket, rotary valve Q-4001 en recycle Q-4006. */
export const degasScreen: Sketch = {
  id: 'DEGAS', nav: 'DEGASSING', title: 'Degassing – degasser V-4003, degasser filter S-4011, rotary valve Q-4001', unit: 'DEGAS', w: 1100, h: 700, level: 2, parent: 'OVERVIEW',
  items: shiftY([
    Z(8, 62, 140, 150, 'Gas analysis'), ai('QI-40140B', 30, 88, 'H2'), ai('QI-40140E', 30, 112, 'C2='), ai('QI-40140F', 30, 136, 'C4='), ai('QI-40140H', 30, 160, 'C6='),
    V(380, 110, 170, 250, 'V-4003 Degasser', 'deg'),
    // poederingangen bovenaan
    port(380, 36, 'Powder from V-4002A/B (SAS)', 'r', 'SAS'), ...ln('pow', [397, 52, 397, 120], [], { arr: true }),
    port(480, 36, 'Cyclone solids S-4009 / S-4001A/B', 'r', 'SAS'), ...ln('pow', [497, 52, 497, 120], [], { arr: true }),
    port(190, 232, 'Depress gas from V-4002A/B', 'r', 'SAS'), ...ln('gas', [224, 240, 382, 240], [], { arr: true }),
    port(190, 168, 'Flasher S-4003 outlet', 'r', 'SFL'), ...ln('hc', [224, 176, 380, 176], [], { arr: true }),
    // overhead: UZV-40031 en PCV-40068 naar degasser filter S-4011, daarna LPSR guard filters S-4012A/B
    ...ln('gas', [530, 150, 640, 150, 640, 100, 760, 100, 760, 140], [{ tag: 'UZV-40031', x: 585, y: 150 }, { tag: 'PIC-40068', cv: 'PIC-40068', l: 'PCV-40068', x: 700, y: 100 }]),
    pic('PIC-40068', 620, 8, 'Degasser pressure control'),
    V(742, 140, 36, 60, 'S-4011', 'tank'), ai('FI-40050', 800, 140), ai('PDI-40052', 800, 170), ai('PDI-40057', 800, 200),
    ...ln('gas', [760, 200, 760, 270, 900, 270], [], { arr: true }), port(906, 262, 'To LPSR guard filters S-4012A/B', 'r', 'SFL'),
    ai('PIT-40068', 548, 190, 'Degasser pressure'), ai('TI-40023', 548, 225), ai('LB-40021', 548, 260), ai('LB-40022', 548, 290), ai('QI-40030', 548, 320, 'Resin residual hydrocarbons'),
    // N2: sweep (E-5010) en purge onderin (V4003N2, MN)
    port(30, 292, 'N2 sweep gas (E-5010, PFD 502)', 'r', 'LPSRC'), ...ln('n2', [64, 300, 412, 300], [{ tag: 'FIC-40026', cv: 'FIC-40026', l: 'FCV-40026', x: 230, y: 300 }], { arr: true }),
    pic('FIC-40026', 250, 238, 'N2 sweep flow'),
    port(30, 372, 'N2 purge (MN)  V4003N2', 'r'), ...ln('n2', [64, 380, 440, 380, 440, 330], [{ tag: 'FIC-40027', cv: 'FIC-40027', l: 'FCV-40027', x: 230, y: 380 }], { arr: true }),
    pic('FIC-40027', 120, 408, 'N2 purge flow'),
    // stoomjacket (VLS) met drukregeling en condensaat naar LSC
    port(1000, 352, 'VLS (very low pressure steam)', 'l'), ...ln('ste', [966, 360, 560, 360, 560, 330], [{ tag: 'PIC-40070', cv: 'PIC-40070', l: 'PCV-40070', x: 760, y: 360 }], { arr: true }),
    pic('PIC-40070', 760, 396, 'Degasser jacket steam pressure'),
    ...ln('ste', [545, 330, 545, 430, 700, 430], [], { arr: true }), port(706, 422, 'LSC (steam condensate)', 'r'),
    // poederuitvoer: Q-4001 roterende klep (LCV-40005) naar het poederconveying-pakket; recycle via Q-4006
    ...ln('pow', [465, 360, 465, 480, 720, 480], [{ tag: 'LIC-40020', cv: 'LIC-40020', l: 'LCV-40005', x: 465, y: 440 }], { arr: true }), xs(465, 385, 'RF-4001A'), mot('HS-40006', 500, 366, 'RF-4001A / Q-4001 drive'),
    xs(620, 480, 'RF-4060'), mot('HS-40060', 590, 505, 'RF-4060 drive'),
    pic('LIC-40020', 300, 460, 'Degasser level'), port(726, 472, 'To powder conveying (RF-4060 = Q-4004, PK-4001)', 'r', 'PFH'),
    port(190, 124, 'Recycle via Q-4006 (start-up only, PFD note 2)', 'r'), ...ln('pow', [224, 132, 380, 132], [], { arr: true }), xs(290, 132, 'Q-4006'),
    port(190, 76, 'From V-4001 (shutdown only, PFD note 1)', 'r', 'SAS'), ...ln('pow', [224, 84, 380, 84], [], { arr: true }),
    T(418, 393, 'Q-4001', 'glabel b'),
  ], 80),
};

/** Powder conveying package PK-4001 (PFD 401): Q-4001/Q-4004 roterende kleppen, S-4008 lekfilter, retour-N2 via S-4005A/B, E-4002, C-4001A/B, E-4001 en diverter DV-4001. */
export const pfhScreen: Sketch = {
  id: 'PFH', nav: 'POWDER CONVEYING', title: 'Powder conveying PK-4001 – Q-4001, Q-4004, compressors C-4001A/B, diverter DV-4001', unit: 'DEGAS', w: 1000, h: 900, level: 2, parent: 'DEGAS',
  items: shiftY([
    port(40, 92, 'Powder from degasser V-4003 (Q-4001)', 'r', 'DEGAS'), ...ln('pow', [74, 100, 400, 100, 400, 150], [], { arr: true }),
    xs(400, 170, 'Q-4001'), mot('HS-40006', 460, 150), pic('SIC-40006', 250, 150),
    ...ln('pow', [400, 190, 400, 250], []), xs(400, 270, 'Q-4004'),
    // S-4008 rotary-valve leakage filter
    ...ln('gas', [385, 270, 270, 270, 270, 330], []), V(250, 330, 40, 60, 'S-4008', 'tank'), pic('PIC-40090', 60, 215, 'S-4008 pressure'),
    ...ln('gas', [270, 390, 270, 420], [], { arr: true }), port(236, 426, 'To ATM / return N2', 'r'),
    // conveying line
    ...ln('pow', [400, 290, 400, 440, 764, 440], [{ tag: 'KSV-40201', x: 480, y: 440 }, { tag: 'UZV-40161', x: 560, y: 440 }, { tag: 'UZV-40162', x: 640, y: 440 }], { arr: true }),
    port(40, 372, 'Conveying N2 (NL Hdr)', 'r'), ...ln('n2', [74, 380, 400, 380], [{ tag: 'FIC-40030', cv: 'FIC-40030', l: 'FCV-40030', x: 190, y: 380 }], { arr: true }),
    pic('FIC-40030', 100, 300, 'Conveying N2 flow'),
    xs(780, 440, 'DV-4001'),
    ...ln('pow', [796, 440, 940, 440], [{ tag: 'KSV-40401', x: 860, y: 440 }], { arr: true }), port(946, 432, 'To 1-V-6001 (PFD 601)', 'l', 'ADDIT'),
    ...ln('pow', [780, 424, 780, 360, 940, 360], [{ tag: 'KSV-40402', x: 860, y: 360 }], { arr: true }), port(946, 352, 'To 2-V-6001 (PFD 603)', 'l', 'ADDIT'),
    // retourgas: 1-V-6001 / 2-V-6001 → S-4005A/B → E-4002 → C-4001A/B → E-4001 → conveying line
    Z(20, 540, 800, 230, 'Powder conveying compressors C-4001A/B'),
    port(30, 572, 'Return N2 1-V-6001', 'r', 'ADDIT'), port(30, 652, 'Return N2 2-V-6001', 'r', 'ADDIT'),
    ...ln('n2', [64, 580, 100, 580, 100, 640], []), ...ln('n2', [64, 660, 100, 660, 100, 640], []),
    ...ln('n2', [100, 640, 160, 640], []), V(160, 610, 44, 60, 'S-4005A/B', 'tank'), ai('PDI-40080', 160, 690, 'S-4005A/B differential pressure'),
    ...ln('n2', [204, 640, 290, 640], []), HX(306, 640, 'E-4002'),
    ...ln('n2', [322, 640, 345, 640, 345, 580, 406, 580], [{ tag: 'KSV-40084', x: 345, y: 622 }]), ...ln('n2', [322, 640, 345, 640, 345, 700, 406, 700], [{ tag: 'KSV-40082', x: 345, y: 660 }]),
    CO(440, 580, 'C-4001A'), CO(440, 700, 'C-4001B'),
    ...ln('n2', [456, 580, 510, 580, 510, 640, 524, 640], [{ tag: 'KSV-40081', x: 483, y: 580 }]), ...ln('n2', [456, 700, 510, 700, 510, 640], [{ tag: 'KSV-40083', x: 483, y: 700 }]),
    HX(540, 640, 'E-4001'), ...ln('n2', [556, 640, 720, 640, 720, 440], [{ tag: 'PIC-40082', cv: 'PIC-40082', l: 'PCV-40082A', x: 640, y: 640 }], { arr: true }),
    mot('HS-40001', 330, 510), mot('HS-40004', 330, 735), pic('SIC-40001', 540, 505), pic('SIC-40004', 540, 735),
    pic('PIC-40082', 870, 690), pic('PIC-40012', 760, 690), pic('PIC-40034', 760, 560), pic('FIC-40020', 870, 560),
    // opstartcontroles powder conveying (OG start-up powder conveying system)
    Z(600, 60, 380, 300, 'Rotary valves, compressors and system pressures'),
    ai('FIA-40110A', 610, 100, 'Q-4001 N2 seal purge'), ai('FIA-40110B', 700, 100, 'Q-4004 N2 seal purge'), ai('TISA-40110A', 790, 100, 'Q-4001 rotary valve temperature'), ai('TISA-40110B', 880, 100, 'Q-4004 rotary valve temperature'),
    ai('TISA-40111A', 610, 140, 'Q-4001 rotary valve temperature 2'), ai('TISA-40111B', 700, 140, 'Q-4004 rotary valve temperature 2'), ai('PDIA-40113', 790, 140, 'C-4001A differential pressure'), ai('PDIA-40109', 880, 140, 'C-4001B differential pressure'),
    ai('PISA-40114', 610, 180, 'C-4001A discharge pressure'), ai('PIS-40100', 700, 180, 'C-4001B discharge pressure'), ai('SIQ-4001', 790, 180, 'Q-4001 speed / degasser level'),
    pic('PV-40181', 610, 225, 'Compressor discharge to flare (6.5 kPa)'), pic('PV-40182', 745, 225, 'N2 to compressor discharge (6 kPa)'), pic('PV-40183', 880, 225, 'Vent to atmosphere (7 kPa)'),
    Z(20, 790, 960, 90, 'Analysers, blowback and destination silo'),
    ai('QIZA-40080', 40, 830, 'Compressor analyser LEL'), ai('QIZA-40081', 140, 830, 'Compressor analyser O2'), xv('HS-40080A', 250, 825, false, 'Analyser backflush A'), xv('HS-40080B', 300, 825, false, 'Analyser backflush B'), xv('HS-40080C', 350, 825, false, 'Analyser backflush C'),
    pic('PVD-40118', 430, 805, 'S-4008 blowback pressure (40 kPa)'), pic('PC-61016B', 570, 805, 'Destination silo pressure (2 kPa, N2)'),
    ai('PDI-40088', 220, 520, 'C-4001A'), ai('PDI-40097', 220, 745, 'C-4001B'), ai('PI-40089', 570, 585), ai('TI-40082', 570, 690), ai('TY-40021', 560, 480),
  ], 30),
};
