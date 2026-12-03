import { port, V, HX, PU, CO, T, Z, ai, pic, mot, sel, type Item, type Sketch } from '../sketch';
import { ln, pump, shiftY } from '../flow';

/** parallelle filterstraten A/B: ingang boven (header y), uitgang onder (verzamelpunt (cx, y+190)); retourneert items; header-lijnen tekent de aanroeper */
export function filterPair(cx: number, y: number, name: [string, string], tags: { inl: [string, string]; out: [string, string]; pdi: [string, string] }, med: 'gas' | 'hc' = 'gas'): Item[] {
  const out: Item[] = [];
  ([-60, 60] as const).forEach((dx, i) => {
    const x = cx + dx;
    out.push(V(x - 20, y + 40, 40, 90, name[i], 'tank'));
    out.push(...ln(med, [x, y, x, y + 40], [{ tag: tags.inl[i], x, y: y + 20 }]));
    out.push(...ln(med, [x, y + 130, x, y + 190, cx, y + 190], [{ tag: tags.out[i], x, y: y + 160 }]));
    out.push(ai(tags.pdi[i], i === 0 ? cx - 90 : cx + 10, y + 205, `${name[i]} differential pressure`));
  });
  return out;
}

/** Sample flasher S-4003 (PFD 401, 1st reactor) en LPSR overhead guard filters S-4012A/B */
export const sflScreen: Sketch = {
  id: 'SFL', nav: 'SAMPLE FLASHER', title: 'Sample flasher S-4003 and LPSR overhead guard filters S-4012A/B', unit: 'SFL', w: 1000, h: 760, level: 2, parent: 'LPSEP',
  items: shiftY([
    port(4, 112, 'LPSR gas from V-4003', 'r', 'DEGAS'), ...ln('gas', [38, 120, 420, 120], [{ tag: 'UZV-51001', x: 120, y: 120 }]),
    port(4, 232, 'Gas from S-3003 (PFD 301)', 'r', 'CAT'), ...ln('gas', [38, 240, 170, 240, 170, 120], []),
    ai('PI-51001', 90, 150), ai('TI-51001', 90, 190),
    ...filterPair(360, 120, ['S-4012A', 'S-4012B'], { inl: ['UZV-51002A', 'UZV-51002B'], out: ['UZV-51003A', 'UZV-51003B'], pdi: ['PDI-51002A', 'PDI-51002B'] }),
    ...ln('gas', [360, 310, 360, 380, 860, 380], [{ tag: 'UZV-51004', x: 560, y: 380 }], { arr: true }), port(866, 372, 'To LPSR blower package PK-5002', 'r', 'LPSRC'),
    // sample flasher S-4003 (reactor 1 slurry → degasser)
    Z(16, 440, 560, 230, 'First reactor sample system'),
    port(30, 512, 'From R-3001', 'r', 'REACT1'), ...ln('hc', [64, 520, 260, 520], [{ tag: 'XV-30127', x: 110, y: 520 }, { tag: 'XV-40060', x: 190, y: 520 }], { arr: true }), T(70, 484, 'R-3001 sample line – SEQ-4052', 'glabel b'),
    V(260, 480, 70, 100, 'S-4003', 'drum'), T(345, 560, 'S-4003 1st reactor sample flasher', 'glabel b'),
    ...ln('pow', [295, 580, 295, 640, 560, 640], [{ tag: 'UZV-51021', x: 295, y: 610 }], { arr: true }), port(566, 632, 'Flasher to V-4003', 'r', 'DEGAS'),
    ai('QI-51001', 400, 480, 'Sample analyser'), ai('LI-51011', 400, 520, 'S-4003 level'), ai('TI-51012', 400, 560), ai('PI-40062', 400, 600, 'Sample flasher pressure'),
    // tweede reactor: identieke monsterlijn (OTS-aanname)
    Z(600, 440, 390, 120, 'Second reactor sample system (OTS assumption: identical to R-3001)'),
    port(606, 512, 'From R-3002', 'r', 'REACT2'), ...ln('hc', [640, 520, 770, 520], [{ tag: 'XV-30167', x: 670, y: 520 }, { tag: 'XV-50060', x: 735, y: 520 }], { arr: true }),
    V(770, 485, 80, 70, 'R-3002 flasher', 'drum'), ai('PI-50062', 870, 485, 'Sample flasher pressure'), T(610, 484, 'R-3002 sample line – SEQ-4152', 'glabel b'),
  ], 30),
};

/** HP-gas: overhead filters S-4001A/B en HPSR guard filters S-4013A/B (PFD 401) */
export const hpsrScreen: Sketch = {
  id: 'HPSR', nav: 'HPSR FILTERS', title: 'HP separator overhead filters S-4001A/B and HPSR guard filters S-4013A/B', unit: 'HPSR', w: 1000, h: 720, level: 2, parent: 'DEGAS',
  items: shiftY([
    port(4, 112, 'HP gas from S-4009', 'r', 'SAS'), ...ln('gas', [38, 120, 390, 120], [{ tag: 'UZV-52001', x: 120, y: 120 }]),
    ai('PI-52001', 20, 150), ai('TI-52001', 20, 185),
    ...filterPair(330, 120, ['S-4001A', 'S-4001B'], { inl: ['UZV-52002A', 'UZV-52002B'], out: ['UZV-52003A', 'UZV-52003B'], pdi: ['PDI-52002A', 'PDI-52002B'] }),
    // vaste stof uit de S-4001-filters naar de degasser
    ...ln('pow', [250, 235, 150, 235, 150, 330], [{ tag: 'KSV-52011A', x: 200, y: 235 }], { arr: true }), port(116, 336, 'S-4001A solids to degasser', 'r', 'DEGAS'),
    ...ln('pow', [410, 235, 520, 235, 520, 330], [{ tag: 'KSV-52011B', x: 465, y: 235 }], { arr: true }), port(486, 336, 'S-4001B solids to degasser', 'r', 'DEGAS'),
    sel('HS-52020', 600, 150, 'S-4001 blowback sequence'),
    ...ln('gas', [330, 310, 330, 380, 640, 380, 640, 400]),
    ...filterPair(640, 400, ['S-4013A', 'S-4013B'], { inl: ['UZV-52004A', 'UZV-52004B'], out: ['UZV-52005A', 'UZV-52005B'], pdi: ['PDI-52004A', 'PDI-52004B'] }),
    ...ln('gas', [640, 590, 640, 640, 900, 640], [{ tag: 'FIC-52010', cv: 'FIC-52010', l: 'FCV-52010', x: 780, y: 640 }], { arr: true }), port(906, 632, 'To HSR scrubber T-5001 (PFD 501)', 'r', 'SOLV'),
    ai('PI-52010', 640, 665), ai('TI-52010', 640, 700), ai('QI-52010', 540, 665, 'HPSR gas analyser'), pic('FIC-52010', 800, 680),
  ], 30),
};

/** LPSR-condensatie: PK-5002 blowerpakket, E-5010, E-5007, E-5008 (PK-5001), D-5005 en P-5006A/B (PFD 502) */
export const lpsrcScreen: Sketch = {
  id: 'LPSRC', nav: 'LPSR CONDENSATE', title: 'LPSR condensate separator D-5005 – blower package PK-5002, E-5007, E-5008 (PK-5001), E-5010', unit: 'LPSRC', w: 1180, h: 740, level: 2, parent: 'LPSEP',
  items: shiftY([
    // PK-5002 blowerpakket
    Z(60, 240, 380, 120, 'PK-5002 LPSR blower package'),
    port(4, 292, 'From S-4012A/B (PFD 401)  PK5002IN', 'r', 'SFL'), ...ln('gas', [38, 300, 94, 300]), HX(110, 300, 'PK-5002 cooler'),
    ...ln('gas', [126, 300, 166, 300]), CO(200, 300, 'PK-5002 blower'), mot('HS-54005', 200, 345),
    ...ln('gas', [216, 300, 290, 300]), HX(306, 300, 'PK-5002 cooler'),
    port(4, 392, 'From T-5004 (PFD 501)', 'r', 'SOLV'), ...ln('gas', [38, 400, 450, 400, 450, 300], []),
    port(4, 452, 'From T-3001 (PFD 305)', 'r', 'INTERM'), ...ln('gas', [38, 460, 490, 460, 490, 300], []),
    ...ln('gas', [322, 300, 520, 300], [{ tag: 'UZV-54001', x: 400, y: 300 }]), pic('PIC-54005', 380, 200, 'Blower pressure control'),
    // E-5007 / E-5008 / D-5005
    HX(536, 300, 'E-5007'), ...ln('gas', [552, 300, 690, 300]), HX(706, 300, 'E-5008'),
    ...ln('pw', [706, 215, 706, 285], [{ tag: 'TIC-54004', cv: 'TIC-54004', l: 'TCV-54004', x: 706, y: 250 }], { arr: true }), port(672, 201, 'Refrigerant from PK-5001', 'r'), pic('TIC-54004', 790, 210, 'Condenser outlet temperature'),
    ...ln('pw', [706, 315, 706, 380], [], { arr: true }), port(672, 386, 'To PK-5001 compression & condensation skid', 'r'),
    ...ln('gas', [722, 300, 900, 300]), V(900, 250, 60, 130, 'D-5005', 'tank'),
    ai('LI-54002', 980, 260, 'D-5005 level'), ai('PI-54002', 980, 295), ai('TI-54002', 980, 330),
    // D-5005 overhead via E-5010 sweepgasverwarmer → degasser / fakkel
    ...ln('gas', [930, 250, 930, 170, 640, 170], []), HX(624, 170, 'E-5010'),
    ...ln('gas', [608, 170, 480, 170], [{ tag: 'UZV-50191', x: 560, y: 170 }], { arr: true }), port(446, 162, 'Sweep gas to V-4003', 'r', 'DEGAS'),
    ...ln('gas', [530, 170, 530, 90, 440, 90], [{ tag: 'PIC-50051', cv: 'PIC-50051', l: 'PCD-50051', x: 530, y: 120 }], { arr: true }), port(406, 82, 'To flare (CFL)', 'r', 'FLARE'), pic('PIC-50051', 600, 100, 'Overhead pressure control'),
    ...ln('ste', [624, 90, 624, 155], [], { arr: true }), port(590, 76, 'Heating medium', 'r'),
    // condensaat: P-5006A/B → LSR-verdeling en T-5001
    ...ln('hc', [930, 380, 930, 480, 884, 480]), ...pump(868, 480, 'P-5006A/B', 'HS-50016'),
    ...ln('hc', [852, 480, 560, 480, 560, 560, 90, 560], [{ tag: 'LIC-54002', cv: 'LIC-54002', l: 'LCV-54002', x: 700, y: 480 }], { arr: true }), pic('LIC-54002', 730, 420, 'D-5005 level control'),
    port(56, 552, 'To LPSR flow split (PFD 501)', 'r', 'LSR'),
    ...ln('hc', [560, 560, 560, 640, 90, 640], [{ tag: 'TIC-54001', cv: 'TIC-54001', l: 'TCV-54001', x: 400, y: 640 }], { arr: true }), port(56, 632, 'To T-5001 / P-5001 (PFD 501)', 'r', 'SOLV'), pic('TIC-54001', 430, 590, 'E-5007 bypass temperature'),
  ], 60),
};

/** Solvent recovery & heavies removal (PFD 501): HSR scrubber T-5001, lean-ISO degasser T-5002, heavies column T-5004, E-5003/E-5004/E-5006/E-5009, P-5001A/B */
export const solvScreen: Sketch = {
  id: 'SOLV', nav: 'SOLVENT RECOVERY', title: 'Solvent recovery and heavies removal – T-5001 HSR scrubber, T-5002 lean ISO degasser, T-5004 heavies column', unit: 'SOLV', w: 1250, h: 850, level: 2, parent: 'LPSEP',
  items: shiftY([
    // ---- T-5001 HSR scrubber
    V(380, 100, 70, 340, 'T-5001', 'col'), pic('LIC-50001', 300, 400, 'T-5001 level'),
    port(4, 92, 'Reflux from D-5001', 'r', 'LSR'), ...ln('sol', [38, 100, 380, 100], [{ tag: 'FIC-50122', cv: 'FIC-50122', l: 'FCV-50122', x: 200, y: 100 }], { arr: true }),
    port(4, 172, 'From E-5007 (PFD 502)', 'r', 'LPSRC'), ...ln('hc', [38, 180, 380, 180], [{ tag: 'FIC-50121', cv: 'FIC-50121', l: 'FCV-50121', x: 200, y: 180 }], { arr: true }),
    port(4, 340, 'From S-4013A/B (PFD 401)', 'r', 'HPSR'), ...ln('gas', [38, 348, 380, 348], [{ tag: 'UZV-50301', x: 150, y: 348 }], { arr: true }),
    ai('PIT-50122', 470, 130), ai('TI-50127', 470, 200), pic('FIC-50121', 230, 118), pic('FIC-50122', 230, 42),
    ...ln('gas', [415, 100, 415, 50, 1200, 50], [{ tag: 'PIC-50160A', cv: 'PIC-50160A', l: 'PCV-50160A', x: 800, y: 50 }], { arr: true }), pic('PIC-50160A', 850, 40, 'T-5001 overhead pressure'), port(1206, 42, 'T5001OVH to E-5001', 'l', 'LSR'),
    // E-5003 + pomp P-5001A/B naar de reactoren, aftakking naar T-5004
    ...ln('hc', [415, 440, 415, 560, 480, 560]), HX(496, 560, 'E-5003'), ...ln('hc', [512, 560, 560, 560]), ...pump(576, 560, 'P-5001A/B', 'HS-50001'),
    ...ln('hc', [592, 560, 1000, 560], [{ tag: 'FIC-50140', cv: 'FIC-50140', l: 'FCV-50140', x: 760, y: 560 }], { arr: true }), pic('FIC-50140', 790, 500, 'HSR to reactors'), port(1006, 552, 'HSR to reactors (PFD 302)', 'l', 'RXF1'),
    ai('QI-50140', 880, 600, 'HSR analyser'),
    // PFD 501: additief uit D-5002 / P-5004 gaat in de HSR-leiding vóór P-5001A/B
    port(430, 676, 'Additive from P-5004 (D-5002)', 'r', 'TREAT'), ...ln('cat', [464, 684, 545, 684, 545, 560], [], { arr: true }),
    ...ln('hc', [415, 480, 240, 480], [{ tag: 'FIC-50180', cv: 'FIC-50180', l: 'FCV-50180', x: 330, y: 480 }], { arr: true }), pic('FIC-50180', 330, 520, 'T-5004 feed'),
    // ---- T-5004 heavies column
    V(160, 450, 60, 180, 'T-5004', 'col'), pic('LIC-50141', 20, 570, 'T-5004 level'),
    ...ln('gas', [190, 450, 190, 410, 60, 410], [{ tag: 'PIC-50044', cv: 'PIC-50044', l: 'PCV-50044', x: 140, y: 410 }], { arr: true }), port(26, 402, 'To E-5010 (PFD 502)', 'r', 'LPSRC'), pic('PIC-50044', 20, 450),
    ...ln('hc', [190, 630, 190, 710, 290, 710]), HX(306, 710, 'E-5004'),
    ...ln('hc', [322, 710, 500, 710], [{ tag: 'LIC-50141', cv: 'LIC-50141', l: 'LCV-50141', x: 420, y: 710 }], { arr: true }), port(506, 702, 'Heavies to HPF', 'r'), ai('FI-50143', 620, 740),
    ...ln('ste', [296, 800, 296, 726], [{ tag: 'TIC-50143', cv: 'TIC-50143', l: 'TCV-50143', x: 296, y: 770 }], { arr: true }), port(262, 806, 'LS (steam)', 'r'), pic('TIC-50143', 380, 760, 'T-5004 bottom temperature'),
    ...ln('ste', [330, 726, 330, 800], [], { arr: true }), port(336, 806, 'LSC', 'r'),
    // ---- T-5002 lean ISO degasser + E-5009 + E-5006
    V(800, 150, 60, 110, 'T-5002', 'col'), pic('LIC-50261', 885, 215, 'T-5002 level'),
    port(1190, 190, 'T5002IN from D-5001', 'l', 'LSR'), ...ln('sol', [1156, 198, 860, 198], [{ tag: 'FIC-50263', cv: 'FIC-50263', l: 'FCV-50263', x: 1000, y: 198 }], { arr: true }), pic('FIC-50263', 1030, 140),
    ...ln('gas', [830, 150, 830, 100, 1200, 100], [{ tag: 'PIC-50261', cv: 'PIC-50261', l: 'PCV-50261', x: 1000, y: 100 }], { arr: true }), port(1206, 92, 'T5002TOP to E-5001', 'l', 'LSR'),
    HX(700, 300, 'E-5009'), ...ln('ste', [600, 300, 684, 300], [{ tag: 'TIC-50168', cv: 'TIC-50168', l: 'TCV-50168', x: 640, y: 300 }], { arr: true }), port(566, 292, 'LS (steam)', 'r'), pic('TIC-50168', 560, 332),
    ...ln('ste', [700, 316, 700, 380], [], { arr: true }), port(666, 386, 'LSC', 'r'),
    // PFD 501: E-5009 is de reboiler van T-5002 (vloeistof uit de bodem, damp terug naar de kolom)
    ...ln('hc', [800, 250, 740, 250, 740, 300, 716, 300], [], { arr: true }), ...ln('gas', [700, 284, 700, 190, 800, 190], [], { arr: true }),
    ...ln('hc', [830, 260, 830, 330, 874, 330]), HX(890, 330, 'E-5006'), ...ln('hc', [906, 330, 1190, 330], [{ tag: 'LIC-50262', cv: 'LIC-50262', l: 'LCV-50262', x: 1020, y: 330 }], { arr: true }), port(1196, 322, 'LIR to catalyst (PFD 301)', 'l', 'CAT'),
    ...ln('pw', [890, 410, 890, 346], [], { arr: true }), port(856, 416, 'CWS', 'r'), ...ln('pw', [920, 346, 920, 410], [], { arr: true }), port(926, 416, 'CWR', 'r'),
  ], 30),
};

/** LSR-recovery (PFD 501): LSR-refluxvat D-5001, E-5001, E-5011, pompen P-5003A/B, ethyleen-booster PK-5005 en R-5002 */
export const lsrScreen: Sketch = {
  id: 'LSR', nav: 'LSR RECOVERY', title: 'LSR recovery – reflux drum D-5001, E-5001/E-5011, pumps P-5003A/B, R-5002, ethylene booster PK-5005', unit: 'LSR', w: 1200, h: 820, level: 2, parent: 'LPSEP',
  items: shiftY([
    port(4, 92, 'From T-5001 (PFD 501)', 'r', 'SOLV'), ...ln('gas', [38, 100, 284, 100]), HX(300, 100, 'E-5001'),
    ...ln('gas', [316, 100, 535, 100, 535, 190], [{ tag: 'PIC-50160', cv: 'PIC-50160', l: 'PCV-50160', x: 420, y: 100 }], { arr: true }), pic('PIC-50160', 450, 48, 'D-5001 pressure'),
    port(4, 160, 'From T-5002 (PFD 501)', 'r', 'SOLV'), ...ln('gas', [38, 168, 420, 168, 420, 100], []),
    ...ln('pw', [300, 30, 300, 84], [], { arr: true }), port(266, 22, 'CWS', 'r'), ...ln('pw', [300, 116, 300, 140], [], { arr: true }), port(306, 146, 'CWR', 'r'),
    V(500, 190, 70, 200, 'D-5001', 'tank'), pic('LIC-50160', 600, 300, 'D-5001 level'), ai('PI-50160', 600, 220), ai('TI-50160', 600, 260),
    // lichte gassen via E-5011 (PK-5001) naar de fakkel
    ...ln('gas', [570, 215, 700, 215]), HX(716, 215, 'E-5011'), ...ln('gas', [732, 215, 1100, 215], [{ tag: 'PIC-50160B', cv: 'PIC-50160B', l: 'PCV-50160B', x: 900, y: 215 }], { arr: true }), pic('PIC-50160B', 930, 160, 'Lights pressure'), port(1106, 207, 'Lights to flare (CFL)', 'l', 'FLARE'),
    port(660, 120, 'To/from PK-5001 skid', 'r'), ...ln('pw', [716, 130, 716, 199], [], { arr: true }),
    // pompen P-5003A/B
    ...ln('sol', [535, 390, 535, 450, 584, 450]), ...pump(600, 450, 'P-5003A', 'HS-50026B'), ...ln('sol', [535, 450, 535, 560, 584, 560]), ...pump(600, 560, 'P-5003B', 'HS-50026C'),
    ...ln('sol', [616, 450, 760, 450], [{ tag: 'UZV-55003A', x: 690, y: 450 }]), ...ln('sol', [616, 560, 760, 560, 760, 450], [{ tag: 'UZV-55003B', x: 690, y: 560 }]), ai('QI-55003', 800, 520, 'LSR analyser (P5003IN)'),
    ...ln('sol', [760, 450, 1100, 450], [{ tag: 'FIC-55003', cv: 'FIC-55003', l: 'FCV-55003', x: 900, y: 450 }], { arr: true }), pic('FIC-55003', 930, 468, 'LSR to reactors'), port(1106, 442, 'LSR to reactor (PFD 302)', 'l', 'RXF1'),
    ...ln('sol', [760, 450, 760, 380, 1100, 380], [{ tag: 'FIC-50181', cv: 'FIC-50181', l: 'FCV-50181', x: 900, y: 380 }], { arr: true }), port(1106, 372, 'Reflux to T-5001/T-5002', 'l', 'SOLV'), pic('FIC-50181', 935, 318),
    ...ln('sol', [760, 560, 1100, 560], [{ tag: 'FIC-55004', cv: 'FIC-55004', l: 'FCV-55004', x: 900, y: 560 }], { arr: true }), port(1106, 552, 'Make-up isobutane (PFD 502)', 'l', 'TREAT'),
    // ethyleen: OSBL → PK-5005 (K-5005 + E-5005) → R-5002 treater → reactoren
    Z(20, 620, 700, 150, 'PK-5005 ethylene booster compressor package'),
    port(30, 672, 'Ethylene (OSBL)', 'r'), ...ln('gas', [64, 680, 206, 680], [{ tag: 'UZV-50210', x: 120, y: 680 }], { arr: true }), ai('FQI-50210', 120, 725, 'Ethylene OSBL totaliser'),
    CO(240, 680, 'K-5005'), mot('HS-50050', 240, 735),
    ...ln('gas', [256, 680, 310, 680]), HX(326, 680, 'E-5005'), ...ln('gas', [342, 680, 460, 680], [{ tag: 'PIC-50052', cv: 'PIC-50052', l: 'PCD-50052', x: 400, y: 680 }]), pic('PIC-50052', 330, 735, 'Booster discharge pressure'),
    V(460, 640, 50, 110, 'R-5002', 'col'), port(380, 632, 'RN (regeneration N2)', 'r'), ...ln('n2', [414, 648, 460, 648], [], { arr: true }), ...ln('gas', [485, 750, 485, 776, 524, 776], [], { arr: true }), port(530, 768, 'CFL (flare)', 'r', 'FLARE'),
    ...ln('gas', [510, 700, 1100, 700], [{ tag: 'FIC-50211', cv: 'FIC-50211', l: 'FCV-50211', x: 800, y: 700 }], { arr: true }), pic('FIC-50211', 830, 650, 'Ethylene to reactors'), port(1106, 692, 'Ethylene to reactors', 'l', 'RXF1'),
  ], 60),
};

/** Comonomer-/isobutaanbehandelaars en additiefvoeding (PFD 502 + PFD 501) */
export const treatScreen: Sketch = {
  id: 'TREAT', nav: 'TREATERS / ADDITIVE', title: 'Comonomer and isobutane treaters R-5003A/B, R-5004, regeneration heater E-5013 and additive feed D-5002', unit: 'LSR', w: 1250, h: 860, level: 2, parent: 'LPSEP',
  items: shiftY([
    // inkomende comonomeer-/isobutaanleidingen
    port(4, 442, 'Hexene-1 (OSBL)', 'r'), ...ln('hc', [38, 450, 770, 450], [{ tag: 'FIC-50301', cv: 'FIC-50301', l: 'FCV-50301', x: 120, y: 450 }], { arr: true }), ai('FQI-50301', 190, 400, 'Hexene OSBL totaliser'),
    port(4, 540, 'Butene-1 (OSBL)', 'r'), ...ln('hc', [38, 548, 300, 548, 300, 450], [{ tag: 'FIC-50302', cv: 'FIC-50302', l: 'FCV-50302', x: 120, y: 548 }], { arr: true }), ai('FQI-50302', 190, 590, 'Butene OSBL totaliser'),
    port(4, 660, 'Isobutane (OSBL)', 'r'), ...ln('hc', [38, 668, 1020, 668, 1020, 340], [{ tag: 'FIC-50303', cv: 'FIC-50303', l: 'FCV-50303', x: 120, y: 668 }], { arr: true }), ai('FQI-50303', 190, 710, 'Isobutane OSBL totaliser'),
    // behandelaars
    V(480, 150, 60, 190, 'R-5003A', 'col'), V(740, 150, 60, 190, 'R-5003B', 'col'), V(990, 150, 60, 190, 'R-5004', 'col'),
    ...ln('hc', [510, 450, 510, 340], [{ tag: 'UZV-50321A', x: 510, y: 395 }], { arr: true }), ...ln('hc', [770, 450, 770, 340], [{ tag: 'UZV-50321B', x: 770, y: 395 }], { arr: true }),
    // regeneratie-stikstof (RN) en HPF-afvoer
    port(370, 192, 'RN', 'r'), ...ln('n2', [404, 200, 480, 200], [{ tag: 'UZV-50331A', x: 442, y: 200 }], { arr: true }), ...ln('hc', [480, 300, 420, 300], [{ tag: 'UZV-50332A', x: 450, y: 300 }], { arr: true }), port(386, 292, 'HPF', 'r'),
    port(630, 192, 'RN', 'r'), ...ln('n2', [664, 200, 740, 200], [{ tag: 'UZV-50331B', x: 702, y: 200 }], { arr: true }), ...ln('hc', [740, 300, 680, 300], [{ tag: 'UZV-50332B', x: 710, y: 300 }], { arr: true }), port(646, 292, 'HPF', 'r'),
    port(880, 192, 'RN', 'r'), ...ln('n2', [914, 200, 990, 200], [{ tag: 'UZV-50331C', x: 952, y: 200 }], { arr: true }), ...ln('hc', [990, 300, 930, 300], [{ tag: 'UZV-50332C', x: 960, y: 300 }], { arr: true }), port(896, 292, 'HPF', 'r'),
    // uitgangen: vers hexeen → D-5002, vers isobutaan → D-5001/T-5002
    ...ln('hc', [510, 150, 510, 90]), ...ln('hc', [770, 150, 770, 90, 510, 90, 140, 90, 140, 110], [{ tag: 'FIC-50210', cv: 'FIC-50210', l: 'FCV-50210', x: 300, y: 90 }], { arr: true }), pic('FIC-50210', 330, 38, 'Fresh hexene (FRESHHEX)'),
    ...ln('hc', [1020, 150, 1020, 100, 1190, 100], [{ tag: 'FIC-50262', cv: 'FIC-50262', l: 'FCV-50262', x: 1100, y: 100 }], { arr: true }), pic('FIC-50262', 1130, 20, 'Fresh isobutane (FRESH ISO)'), port(1196, 92, 'Fresh ISO to D-5001', 'l', 'LSR'),
    // additief-voedingstank D-5002 + roerwerk M-5001 + pomp P-5004
    V(100, 110, 80, 140, 'D-5002', 'tank'), mot('HS-50101', 215, 160, 'M-5001 additive tank agitator'), ai('LI-50002', 215, 230, 'D-5002 level'),
    port(4, 192, 'Additive (OSBL)', 'r'), ...ln('hc', [38, 200, 100, 200], [], { arr: true }),
    ...ln('hc', [140, 250, 140, 330, 184, 330]), ...pump(200, 330, 'P-5004', 'HS-50004'),
    ...ln('hc', [216, 330, 340, 330], [{ tag: 'FIC-50200', cv: 'FIC-50200', l: 'FCV-50200', x: 280, y: 330 }], { arr: true }), pic('FIC-50200', 300, 245, 'Additive flow'), port(346, 322, 'Additive to T-5001', 'r', 'SOLV'),
    // regeneratieverwarmer E-5013 (MN → RN-gebruikers)
    port(4, 782, 'Medium nitrogen (MN)', 'r'), ...ln('n2', [38, 790, 620, 790], [{ tag: 'UZV-50340', x: 150, y: 790 }]), HX(636, 790, 'E-5013'), pic('TIC-50340', 636, 730, 'Regeneration temperature'),
    ...ln('n2', [652, 790, 1100, 790], [{ tag: 'TIC-50340', cv: 'TIC-50340', l: 'TCV-50340', x: 800, y: 790 }], { arr: true }), port(1106, 782, 'To RN users', 'l'),
  ], 30),
};


/** Analyzer stream routing: monsterpunten → stroomkeuze → gaschromatograaf → vent/retour */
const streams: [string, string][] = [
  ['R-3001 slurry', 'A'], ['R-3002 slurry', 'B'], ['HSR feed', 'C'], ['LSR feed', 'D'], ['C2= feed', 'E'], ['H2 feed', 'F'], ['V-4001 gas', 'G'], ['Degasser overhead', 'H'], ['LPSR gas', 'I'],
];
export const analScreen: Sketch = {
  id: 'ANAL', nav: 'ANALYZERS', title: 'Analyzer stream routing system', unit: 'ANAL', w: 1000, h: 620, level: 2, parent: 'OVERVIEW',
  items: shiftY([
    ...streams.flatMap(([name, k], i): Item[] => {
      const y = 100 + i * 48;
      return [port(4, y - 8, name, 'r'), ...ln('an', [38, y, 380, y], [{ tag: `UZV-56${k}1`, x: 130, y }, { tag: `UZV-56${k}2`, x: 260, y }])];
    }),
    ...ln('an', [380, 100, 380, 484]),
    sel('HS-56001', 400, 100, 'Stream selection'), T(400, 92, 'Sample header', 'glabel b'),
    ...ln('an', [380, 292, 560, 292], [{ tag: 'UZV-56Z1', x: 470, y: 292 }], { arr: true }),
    V(560, 240, 120, 100, 'A-5601 GC', 'box'), ai('FI-56001', 440, 320, 'Sample flow'), ai('PI-56001', 440, 350, 'Sample pressure'),
    T(700, 84, 'GC results R-3001 (AE-40060)', 'glabel b'), ai('AE-40060A', 700, 100, 'C2= mol%'), ai('AE-40060B', 700, 136, 'H2 mol%'), ai('AE-40060C', 700, 172, 'C6= mol%'), ai('AY-40061', 700, 208, 'H2/C2= ratio'),
    T(850, 84, 'GC results R-3002 (AE-50100)', 'glabel b'), ai('AE-50100A', 850, 100, 'C2= mol%'), ai('AE-50100B', 850, 136, 'H2 mol%'), ai('AE-50100C', 850, 172, 'C6= mol%'), ai('AY-50101', 850, 208, 'H2/C2= ratio'),
    ...ln('an', [680, 292, 900, 292], [{ tag: 'UZV-56Z2', x: 790, y: 292 }], { arr: true }), port(906, 284, 'Analyser vent (flare)', 'r', 'FLARE'),
    ...ln('an', [620, 340, 620, 430, 900, 430], [{ tag: 'UZV-56Z3', x: 760, y: 430 }], { arr: true }), port(906, 422, 'Sample return', 'r', 'SAS'),
  ], 30),
};

/** Cr-katalysatoractivatie (PFD 201, sectie 20): laadvat S-2001, ejector J-2001, activator R-2001 met oven F-2002, afgas E-2001/V-2002/S-2003, blower C-2001, tote bins V-2003A–F */
export const catActScreen: Sketch = {
  id: 'CATACT', nav: 'CAT ACTIVATION', title: 'Catalyst activation – activator R-2001, furnace F-2002, loading vessel S-2001, tote bins V-2003A–F', unit: 'CATALYST', w: 1100, h: 780, level: 2, parent: 'CAT',
  items: shiftY([
    Z(80, 420, 330, 200, 'Inside building'),
    // grondstof en laadvat
    V(130, 320, 50, 50, 'Raw catalyst', 'box'), ...ln('cat', [180, 345, 234, 345], [], { arr: true }),
    V(234, 330, 32, 40, 'J-2001', 'box'), ...ln('cat', [266, 338, 360, 338, 360, 115, 420, 115, 420, 130], [], { arr: true }),
    V(390, 130, 60, 80, 'S-2001', 'cone'), ...ln('gas', [450, 150, 520, 150], [], { arr: true }), port(526, 142, 'S-2001 vent (via blowback filter)', 'l'), sel('HS-20010', 480, 180, 'S-2001 blowback sequence'),
    ...ln('cat', [420, 210, 420, 250, 560, 250], [{ tag: 'UZV-20020', x: 420, y: 230 }], { arr: true }),
    // activator R-2001 + oven F-2002
    V(560, 170, 60, 330, 'R-2001', 'col'), ai('TI-20021', 500, 300, 'Bed temperature top'), ai('TI-20022', 500, 400, 'Bed temperature bottom'),
    V(690, 190, 60, 40, 'S-2002', 'box'), ai('PDI-20023', 690, 245, 'S-2002 differential pressure'), sel('HS-20041', 790, 245, 'S-2002 blowback sequence'),
    V(640, 470, 150, 70, 'F-2002', 'box'), ...ln('gas', [620, 490, 640, 490], [], { arr: true }),
    pic('TIC-20020', 700, 420, 'Activator temperature'), port(1000, 505, 'FG (fuel gas)', 'l'), ...ln('gas', [966, 513, 790, 513], [{ tag: 'TIC-20020', cv: 'TIC-20020', l: 'TCV-20020', x: 880, y: 513 }], { arr: true }),
    // afgas: E-2001 → V-2002 → S-2003 → atmosfeer
    ...ln('gas', [590, 170, 590, 110, 684, 110]), HX(700, 110, 'E-2001'), ...ln('gas', [716, 110, 860, 110], [], { arr: true }),
    V(860, 80, 50, 70, 'V-2002', 'cone'), ...ln('gas', [910, 110, 980, 110]), V(980, 80, 40, 60, 'S-2003', 'tank'),
    ...ln('gas', [1020, 110, 1070, 110, 1070, 40], [], { arr: true }), port(1036, 32, 'ATM at safe location', 'l'), ai('TI-20024', 900, 40, 'Offgas temperature'),
    // lucht- en stikstofvoeding
    port(4, 472, 'LPA (low pressure air)', 'r'), ...ln('gas', [38, 480, 100, 480]), V(100, 450, 90, 60, 'PK-2001', 'box'), ai('QI-20011', 160, 540, 'Dryer outlet dew point'),
    ...ln('gas', [190, 480, 560, 480], [{ tag: 'FIC-20011', cv: 'FIC-20011', l: 'FCV-20011', x: 340, y: 480 }], { arr: true }), pic('FIC-20011', 372, 428, 'Activation air flow'),
    ...ln('gas', [250, 480, 250, 370], [{ tag: 'UZV-20030', x: 250, y: 405 }], { arr: true }),
    port(4, 570, 'MNP (medium pressure N2)', 'r'), ...ln('n2', [38, 578, 420, 578, 420, 480], [{ tag: 'FIC-20012', cv: 'FIC-20012', l: 'FCV-20012', x: 250, y: 578 }], { arr: true }), pic('FIC-20012', 282, 520, 'Activation N2 flow'),
    // blower C-2001 → oven
    port(700, 622, 'Ambient air', 'r'), ...ln('gas', [734, 630, 866, 630]), CO(900, 630, 'C-2001'), mot('HS-20001', 900, 680),
    ...ln('gas', [916, 630, 960, 630, 960, 580, 710, 580, 710, 540], [{ tag: 'FIC-20013', cv: 'FIC-20013', l: 'FCV-20013', x: 835, y: 580 }], { arr: true }), pic('FIC-20013', 868, 535, 'Combustion air flow'),
    // geactiveerde katalysator naar de Cr-tote bins
    ...ln('cat', [590, 500, 590, 690], [{ tag: 'UZV-20060', x: 590, y: 550 }, { tag: 'UZV-20061', x: 590, y: 620 }], { arr: true }),
    V(540, 690, 100, 60, 'V-2003A to F', 'hop'), ai('WI-20060', 680, 700, 'Tote bin weight'),
  ], 30),
};
