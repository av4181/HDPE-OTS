import { filterPair } from './l2';
import { port, V, HX, PU, CO, XS as xs, T, Z, ai, pic, xv, mot, sel, type Sketch } from '../sketch';
import { ln, pump, shiftY } from '../flow';

/** Kill gas systeem: twee banken CO/N2-cilinders (A en B), elk met CO-, N2- en uitlaatklep, drukmeting en reset; leidingen naar R-3001 en R-3002. */
export const killScreen: Sketch = {
  id: 'KILL', nav: 'KILL GAS', title: 'CO kill gas system – cylinder banks A and B to R-3001 / R-3002', unit: 'KILL', w: 1120, h: 560, level: 2, parent: 'REACT',
  items: shiftY([
    T(20, 30, 'Bank A', 'glabel b'), T(560, 30, 'Bank B', 'glabel b'),
    // bank A: CO-cilinders links, N2-cilinders rechts, uitlaat naar beneden
    V(40, 70, 34, 90, 'CO', 'drum'), V(90, 70, 34, 90, 'CO', 'drum'), V(440, 70, 34, 90, 'N2', 'drum'), V(490, 70, 34, 90, 'N2', 'drum'),
    ...ln('gas', [57, 160, 57, 210, 330, 210, 330, 330], [{ tag: 'XXV-30241', x: 200, y: 210 }, { tag: 'XXV-30240', x: 330, y: 290 }]),
    ...ln('gas', [107, 160, 107, 210]),
    ...ln('n2', [457, 160, 457, 260, 330, 260], [{ tag: 'XXV-30242', x: 400, y: 260 }]),
    ...ln('n2', [507, 160, 507, 260]),
    ai('PI-30245', 345, 172, 'Bank A header pressure'), sel('HA-30240', 40, 260, 'Bank A manual kill'), xv('KILL_RESET1', 40, 310, false, 'Bank A kill reset'),
    // bank B
    V(580, 70, 34, 90, 'CO', 'drum'), V(630, 70, 34, 90, 'CO', 'drum'), V(980, 70, 34, 90, 'N2', 'drum'), V(1030, 70, 34, 90, 'N2', 'drum'),
    ...ln('gas', [597, 160, 597, 210, 870, 210, 870, 330], [{ tag: 'XXV-30244', x: 740, y: 210 }, { tag: 'XXV-30243', x: 870, y: 290 }]),
    ...ln('gas', [647, 160, 647, 210]),
    ...ln('n2', [997, 160, 997, 260, 870, 260], [{ tag: 'XXV-30245', x: 940, y: 260 }]),
    ...ln('n2', [1047, 160, 1047, 260]),
    ai('PI-30253', 885, 172, 'Bank B header pressure'), sel('HA-30244', 580, 260, 'Bank B manual kill'), xv('KILL_RESET2', 580, 310, false, 'Bank B kill reset'),
    // naar de reactoren (2 lijnen per reactor: A en B)
    ...ln('gas', [330, 330, 330, 380, 200, 380, 200, 462], [], { arr: true }), port(183, 470, 'To R-3001 (A)', 'r', 'REACT1'),
    ...ln('gas', [330, 380, 460, 380, 460, 462], [], { arr: true }), port(443, 470, 'To R-3002 (A)', 'r', 'REACT2'),
    ...ln('gas', [870, 330, 870, 380, 740, 380, 740, 462], [], { arr: true }), port(723, 470, 'To R-3001 (B)', 'r', 'REACT1'),
    ...ln('gas', [870, 380, 1000, 380, 1000, 462], [], { arr: true }), port(983, 470, 'To R-3002 (B)', 'r', 'REACT2'),
    T(20, 505, 'Kill gas (CO) destroys the catalyst activity – XV-30110 / XV-30150 on the reactor screens release it into the reactor.', 'glabel dim'),
  ], 40),
};

/** T-3001 (C-3001-wasser in het origineel): intermediate treatment systeem 2/2 met N2-, H2-, C2-, C2=-, C4=-, C6=-, C6- en CH4-analyse en poedersampler S-3001. */
export const t3001Screen: Sketch = {
  id: 'T3001', nav: 'T-3001', title: 'Intermediate treatment 2/2 – scrubber T-3001, analysers and powder sampler S-3001', unit: 'INTERM', w: 1240, h: 700, level: 3, parent: 'INTERM',
  items: shiftY([
    V(520, 90, 130, 330, 'T-3001', 'col'),
    ...[0, 1, 2, 3, 4].map((i) => T(535, 150 + i * 55, `tray ${5 - i}`, 'glabel dim')),
    // voeding gas (van V-3004 / flash) en vloeistof
    port(20, 112, 'Vent from V-3004', 'r', 'INTERM'), ...ln('gas', [54, 120, 520, 120], [{ tag: 'XV-30301', x: 180, y: 120 }], { arr: true }),
    ai('PI-30303', 270, 140, 'Scrubber inlet pressure'), ai('PDI-30304', 270, 175), ai('TI-30303', 270, 210), ai('FI-30303', 130, 140, 'Vent flow'),
    port(20, 332, 'Wash solvent (HSR)', 'r', 'LPSEP'), ...ln('sol', [54, 340, 360, 340, 360, 300, 520, 300], [{ tag: 'FFIC-30304', cv: 'FFIC-30304', l: 'FFV-30304', x: 200, y: 340 }], { arr: true }),
    pic('FFIC-30304', 120, 372, 'Wash flow ratio control (RT SV 0.85)'), ai('FI-30305', 330, 372),
    // overhead naar fakkel met drukregeling
    ...ln('gas', [585, 90, 585, 50, 860, 50], [{ tag: 'PIC-30309', cv: 'PIC-30309', l: 'PCV-30309', x: 700, y: 50 }], { arr: true }), port(866, 42, 'To flare / vent system', 'l', 'FLARE'),
    pic('PIC-30309', 640, 66, 'Scrubber pressure'), ai('FI-30301', 760, 90, 'Overhead flow'), ai('PI-30310A', 760, 130), ai('PDI-30313', 760, 170),
    // koeler E-3005 en bodemafvoer naar S-3002
    HX(450, 440, 'E-3005'), ...ln('sol', [585, 420, 585, 470, 450, 470, 450, 520], [{ tag: 'XV-30280', x: 585, y: 445 }], { arr: true }),
    V(420, 520, 60, 70, 'S-3002', 'tank'), ai('PDI-30312', 500, 520), ai('PIC-30285', 500, 560),
    xs(585, 520, 'X-3002'), ...ln('pow', [585, 470, 585, 600, 700, 600], [{ tag: 'XV-30302', x: 585, y: 540 }, { tag: 'XV-30303', x: 620, y: 600 }], { arr: true }), port(706, 592, 'To intermediate sump', 'r'),
    ...ln('pow', [480, 555, 560, 555]),
    // analyzers
    Z(900, 130, 320, 310, 'Gas analysers AE-30300 / 30301 / 30302'),
    ai('AE-30300', 915, 165, 'Analyser 1'), ai('AE-30301', 1010, 165, 'Analyser 2'), ai('AE-30302', 1105, 165, 'Analyser 3'),
    ai('AI-30300A', 915, 215, 'N2'), ai('AI-30300B', 1010, 215, 'H2'), ai('AI-30300D', 1105, 215, 'C2'),
    ai('AI-30300E', 915, 265, 'C2='), ai('AI-30300F', 1010, 265, 'C4='), ai('AI-30300H', 1105, 265, 'C6='),
    ai('AI-30300J', 915, 315, 'C6'), ai('AI-30300K', 1010, 315, 'CH4'),
    xv('XV-30304', 920, 380), xv('XV-30305', 1000, 380), xv('XV-30306', 1080, 380),
    Z(880, 470, 340, 110, 'Powder sampler S-3001'), sel('SEQ-3051', 900, 500, 'Powder sample sequence'), ai('WI-30310', 1010, 500, 'Sample weight'),
  ], 40),
};

/** PK-5001 (LPSR compressor): koelwater- en oliesysteem rond de motor KM-5001. */
export const pk5001Screen: Sketch = {
  id: 'PK5001', nav: 'PK-5001', title: 'LPSR compressor PK-5001 – cooling water and oil system', unit: 'LPSRC', w: 1200, h: 640, level: 3, parent: 'LPSRC',
  items: shiftY([
    CO0(), ai('TI-50051', 300, 170, 'Compressor suction temperature'), ai('TI-50052', 600, 170, 'Compressor discharge temperature'), ai('PI-50053', 300, 210, 'Suction pressure'),
    // koelwater: CWS -> E-5040/41/42 -> CWR
    port(20, 252, 'CWS', 'r'), ...ln('pw', [54, 260, 300, 260, 300, 330], [{ tag: 'XV-50040', x: 130, y: 260 }], { arr: false }),
    HX(300, 350, 'E-5040'), ...ln('pw', [300, 365, 300, 430, 420, 430]), HX(450, 430, 'E-5041'), ...ln('pw', [465, 430, 560, 430, 560, 500, 700, 500]), HX(730, 500, 'E-5042'),
    ...ln('pw', [745, 500, 860, 500], [{ tag: 'XV-50042', x: 810, y: 500 }], { arr: true }), port(866, 492, 'CWR', 'r'),
    pic('TIC-50058', 120, 290, 'Oil temperature control'), ai('TI-50056', 300, 390), ai('TI-50057', 450, 470),
    // olie: pompen P-5040/41/42/43, filters S-5040/41
    ...pump(200, 560, 'P-5040', 'HS-50040'), ...pump(300, 560, 'P-5041', 'HS-50041'), ...pump(400, 560, 'P-5042', 'HS-50042'), ...pump(500, 560, 'P-5043', 'HS-50043'),
    V(640, 540, 40, 60, 'S-5040', 'tank'), V(700, 540, 40, 60, 'S-5041', 'tank'), ai('PDI-50045', 650, 610), ai('PI-50046', 580, 505), ai('LI-50047', 120, 500, 'Oil tank level'), V(40, 530, 60, 60, 'Oil tank', 'box'),
    ...ln('hc', [100, 560, 170, 560], [], { arr: true }), ...ln('hc', [532, 560, 640, 560], [], { arr: true }),
    mot('KM-5001', 420, 50, 'Compressor motor'), ai('EI-50054', 500, 60, 'Motor current'),
    port(250, 142, 'From LPSR separator', 'r', 'LPSRC'), ...ln('gas', [284, 150, 466, 150], [], { arr: true }), ...ln('gas', [494, 150, 760, 150], [], { arr: true }), port(766, 142, 'To LPSR condenser', 'r', 'LPSRC'),
    ...ln('hc', [740, 570, 900, 570, 900, 260, 480, 260, 480, 170], [], { arr: true }),
  ], 40),
};
function CO0(): import('../sketch').Item { return { t: 'comp', x: 480, y: 150, l: 'K-5001' }; }

/** Extruder: tandwielpomp en screen changer (L3). */
export const gearScreen: Sketch = {
  id: 'GEAR', nav: 'GEAR PUMP', title: 'Extruder M-6006 – continuous mixer, gear pump and screen changer', unit: 'EXTR', w: 1240, h: 640, level: 3, parent: 'EXTR',
  items: shiftY([
    V(60, 120, 70, 90, 'AM-6006', 'box'), V(150, 130, 50, 70, 'AG-6006', 'box'), mot('HS-60060', 70, 95, 'Mixer drive'),
    V(230, 110, 300, 110, 'A-6006 Continuous mixer', 'box'), V(570, 130, 120, 70, 'A-6007 Gear pump', 'box'), V(730, 120, 100, 90, 'A-6008 Screen chg', 'box'),
    ...ln('pow', [30, 165, 60, 165], [], { arr: true }), ...ln('hc', [530, 165, 570, 165], [], { arr: true }), ...ln('hc', [690, 165, 730, 165], [], { arr: true }), ...ln('hc', [830, 165, 920, 165], [], { arr: true }),
    port(926, 157, 'To die plate / pelletizer', 'r', 'PELLET'), port(6, 157, 'Feed from V-6020', 'r', 'EXTR'),
    Z(230, 250, 330, 130, 'Mixer barrel temperatures'), ai('TIA-60510', 245, 290), ai('TIA-60511', 330, 290), ai('TIA-60512', 415, 290), ai('TIA-60513', 500, 290), ai('TIA-60514', 245, 335), ai('TIA-60515', 330, 335),
    Z(570, 250, 260, 130, 'Gear pump / screen changer'), ai('TIA-60520', 585, 290), ai('TIA-60521', 670, 290), ai('TIA-60530', 755, 290), ai('TIA-60531', 585, 335), ai('PDI-60481', 670, 335, 'Screen dP'),
    Z(30, 420, 780, 150, 'Melt pressures'), ai('PIA-60660', 45, 460), ai('PIA-60661', 150, 460), ai('PIA-60662', 255, 460), ai('PIA-60663', 360, 460), ai('PIA-60664', 465, 460), ai('PIA-60665', 570, 460),
    ai('SI-60541', 45, 510, 'Gear pump speed'), ai('EI-60006', 150, 510, 'Mixer power'), ai('WI-60067', 255, 510, 'Torque'), sel('HS-60541', 360, 510, 'Screen changer slide'),
  ], 40),
};

/** Pelletizer en pelletwater (L3). */
export const pelletScreen: Sketch = {
  id: 'PELLET', nav: 'PELLETIZER', title: 'Pelletizer A-6011 and pellet water system PCW', unit: 'EXTR', w: 1240, h: 700, level: 3, parent: 'EXTR',
  items: shiftY([
    port(20, 152, 'Melt from screen changer', 'r', 'GEAR'), ...ln('hc', [54, 160, 200, 160], [], { arr: true }),
    V(200, 110, 70, 100, 'Die plate', 'box'), V(270, 120, 120, 80, 'A-6011 Pelletizer', 'box'), mot('HS-60011', 420, 95, 'Pelletizer drive'),
    ...ln('pw', [330, 200, 330, 270, 560, 270], [], { arr: true }), V(560, 120, 90, 150, 'D-6001 Dryer', 'box'), ...ln('pow', [650, 160, 760, 160], [], { arr: true }), port(766, 152, 'To screener S-6007', 'r', 'EXTR'),
    V(380, 330, 140, 90, 'V-6006 Pellet water tank', 'box'), V(560, 330, 80, 70, 'V-6008', 'box'),
    ...ln('pw', [605, 270, 605, 300, 450, 300, 450, 330]),
    ...ln('pw', [450, 420, 450, 470, 330, 470, 330, 507]), ...ln('pw', [420, 470, 420, 507]),
    PU(330, 520, 'P-6001A'), PU(420, 520, 'P-6001B'), mot('HS-60161', 215, 505), mot('HS-60171', 500, 505),
    ...ln('pw', [330, 533, 330, 600, 585, 600], [], {}), ...ln('pw', [420, 533, 420, 600]),
    HX(600, 600, 'E-6001A'), HX(700, 600, 'E-6001B'), ...ln('pw', [615, 600, 685, 600]),
    ...ln('pw', [715, 600, 800, 600, 800, 60, 330, 60, 330, 110], [], { arr: true }),
    port(584, 690, 'CWS', 'r'), ...ln('pw', [600, 686, 600, 615], [], { arr: true }), port(684, 690, 'CWR', 'r'), ...ln('pw', [700, 615, 700, 686], [], { arr: true }),
    pic('TIC-60141', 850, 330, 'Pellet water temperature'), pic('LIC-60140', 850, 430, 'Pellet water level'), ai('LI-60140', 660, 340),
    Z(30, 250, 250, 130, 'Die / knife temperatures'), ai('TIA-60533', 45, 290), ai('TIA-60534', 135, 290), ai('TIA-60535', 45, 335), ai('TIA-60536', 135, 335), ai('TIA-60537', 220, 290),
    ai('GI-60491', 30, 420, 'Knife position'), ai('SI-60534', 30, 460, 'Pelletizer speed'), ai('EI-60530', 30, 500, 'Pelletizer power'),
  ], 40),
};

/** LPSR-systeem rond V-5005 (L3): guard filters S-5002A/B, compressor K-5001, koeler E-5008, condensaatvat V-5005, pomp P-5005 en kolom C-5003. */
export const lpsrScreen: Sketch = {
  id: 'LPSR', nav: 'LPSR SYSTEM', title: 'LPSR system – V-5005 condensate separator, K-5001, E-5008, P-5005 and C-5003', unit: 'LPSRC', w: 1240, h: 700, level: 3, parent: 'LPSRC',
  items: shiftY([
    port(6, 112, 'LPSR gas from PK-5002', 'r', 'LPSRC'), ...ln('gas', [40, 120, 320, 120], [{ tag: 'UZV-50501', x: 110, y: 120 }], { arr: false }),
    ...filterPair(260, 120, ['S-5002A', 'S-5002B'], { inl: ['UZV-50502A', 'UZV-50502B'], out: ['UZV-50503A', 'UZV-50503B'], pdi: ['PDI-50503A', 'PDI-50503B'] }),
    ...ln('gas', [260, 310, 260, 350, 330, 350]), CO(346, 350, 'K-5001'), ...ln('gas', [360, 350, 440, 350, 440, 200, 480, 200]),
    HX(496, 200, 'E-5008'), ...ln('gas', [512, 200, 600, 200]), V(600, 150, 70, 150, 'V-5005', 'tank'),
    ai('PI-50065', 690, 160, 'V-5005 pressure'), ai('TI-50066', 690, 200), pic('LIC-50060', 690, 240, 'V-5005 level'),
    // overhead met drukregeling
    ...ln('gas', [635, 150, 635, 100, 860, 100], [{ tag: 'PIC-50064', cv: 'PIC-50064', l: 'PCV-50064', x: 740, y: 100 }], { arr: true }), port(866, 92, 'To flare / sweep gas', 'l', 'LPSRC'),
    pic('PIC-50064', 760, 120, 'V-5005 overhead pressure'), pic('PIC-50090', 880, 160, 'Compressor suction pressure'),
    // bodemproduct: P-5005 naar C-5003
    ...ln('hc', [635, 300, 635, 400, 560, 400], [{ tag: 'LIC-50060', cv: 'LIC-50060', l: 'LCV-50060', x: 635, y: 350 }]), PU(540, 400, 'P-5005'), mot('HS-50005', 520, 440),
    ...ln('hc', [524, 400, 330, 400], [], {}), V(250, 390, 80, 150, 'C-5003', 'col'), ...ln('hc', [290, 540, 290, 620, 560, 620], [{ tag: 'FIC-40025', cv: 'FIC-40025', l: 'FCV-40025', x: 430, y: 620 }], { arr: true }),
    port(566, 612, 'To degasser / LSR header', 'r', 'DEGAS'), pic('FIC-40025', 600, 560, 'C-5003 bottoms flow'),
    ai('PDI-50521', 440, 330), ai('TI-50522', 120, 440),
  ], 40),
};
