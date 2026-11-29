import { port, V, HX, PU, T, Z, ai, pic, mot, sel, type Item, type Sketch } from '../sketch';
import { ln, pump, shiftY } from '../flow';

/** parallelle filterstraten A/B: ingang boven (header y), uitgang onder (verzamelpunt (cx, y+190)); retourneert items; header-lijnen tekent de aanroeper */
function filterPair(cx: number, y: number, name: [string, string], tags: { inl: [string, string]; out: [string, string]; pdi: [string, string] }, med: 'gas' | 'hc' = 'gas'): Item[] {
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

/** Sample flasher D-1404 en LPSR-guardfilters F-1402A/B */
export const sflScreen: Sketch = {
  id: 'SFL', nav: 'SAMPLE FLASHER', title: 'Sample flasher D-1404 and LPSR guard filters F-1402A/B', unit: 'SFL', w: 1000, h: 640, level: 2, parent: 'LPSEP',
  items: shiftY([
    port(4, 112, 'LPSR gas from degasser filters', 'r', 'DEGAS'), ...ln('gas', [38, 120, 420, 120], [{ tag: 'UZV-51001', x: 190, y: 120 }]),
    ai('PI-51001', 120, 150), ai('TI-51001', 120, 180),
    ...filterPair(360, 120, ['F-1402A', 'F-1402B'], { inl: ['UZV-51002A', 'UZV-51002B'], out: ['UZV-51003A', 'UZV-51003B'], pdi: ['PDI-51002A', 'PDI-51002B'] }),
    ...ln('gas', [360, 310, 360, 380, 520, 380], [{ tag: 'UZV-51004', x: 440, y: 380 }], { arr: true }),
    V(520, 340, 70, 90, 'D-1404', 'drum'), T(520, 450, 'Sample flasher', 'glabel b'),
    ...ln('gas', [555, 340, 555, 290, 850, 290], [{ tag: 'PIC-51010', cv: 'PIC-51010', l: 'PCV-51010', x: 700, y: 290 }], { arr: true }), pic('PIC-51010', 740, 225, 'Flasher pressure control'),
    port(856, 282, 'LPSR to compression (K-5001)', 'r', 'LPSEP'),
    ...ln('hc', [555, 430, 555, 510, 850, 510], [{ tag: 'LIC-51011', cv: 'LIC-51011', l: 'LCV-51011', x: 700, y: 510 }], { arr: true }), pic('LIC-51011', 620, 440, 'Flasher level control'),
    port(856, 502, 'Condensate to LSR recovery', 'r', 'LSR'),
    ai('LI-51011', 420, 440), ai('QI-51001', 640, 380, 'Sample analyser'), ai('TI-51012', 420, 475),
    Z(16, 450, 300, 130, 'Sample system'),
    ...ln('an', [30, 520, 300, 520], [{ tag: 'UZV-51020', x: 90, y: 520 }], { arr: true }), ai('FI-51020', 160, 475, 'Sample flow'), T(30, 540, 'Sample to analyser house', 'glabel dim'),
  ], 30),
};

/** HPSR-guardfilters: scrubber S-1409 en filters F-1401A/B → F-1404A/B */
export const hpsrScreen: Sketch = {
  id: 'HPSR', nav: 'HPSR FILTERS', title: 'HP separator gas: scrubber S-1409 and HPSR guard filters F-1401A/B, F-1404A/B', unit: 'HPSR', w: 1000, h: 720, level: 2, parent: 'DEGAS',
  items: shiftY([
    port(4, 112, 'HP gas from V-4001', 'r', 'SAS'), ...ln('gas', [38, 120, 190, 120], [{ tag: 'UZV-52001', x: 150, y: 120 }], { arr: true }),
    V(190, 90, 56, 100, 'S-1409', 'tank'), ai('PI-52001', 20, 150), ai('TI-52001', 20, 180), ai('LI-52001', 20, 210, 'S-1409 level'),
    ...ln('hc', [218, 190, 218, 260], [{ tag: 'UZV-52010', x: 218, y: 225 }], { arr: true }), port(184, 266, 'Drain to LSR recovery', 'r', 'LSR'),
    ...ln('gas', [246, 120, 390, 120], []),
    ...filterPair(330, 120, ['F-1401A', 'F-1401B'], { inl: ['UZV-52002A', 'UZV-52002B'], out: ['UZV-52003A', 'UZV-52003B'], pdi: ['PDI-52002A', 'PDI-52002B'] }),
    ...ln('gas', [330, 310, 330, 380, 640, 380, 640, 400]),
    ...ln('gas', [580, 400, 700, 400], []), // header stage 2
    ...filterPair(640, 400, ['F-1404A', 'F-1404B'], { inl: ['UZV-52004A', 'UZV-52004B'], out: ['UZV-52005A', 'UZV-52005B'], pdi: ['PDI-52004A', 'PDI-52004B'] }),
    ...ln('gas', [640, 590, 640, 640, 900, 640], [{ tag: 'FIC-52010', cv: 'FIC-52010', l: 'FCV-52010', x: 780, y: 640 }], { arr: true }), port(906, 632, 'HPSR to recovery / compression', 'r', 'LPSEP'),
    ai('PI-52010', 640, 665), ai('TI-52010', 640, 700), pic('FIC-52010', 800, 680),
  ], 30),
};

/** LPSR-condensaatscheider D-1425 en verrijking (E-1422 condensor, E-1427 chiller) */
export const lpsrcScreen: Sketch = {
  id: 'LPSRC', nav: 'LPSR CONDENSATE', title: 'LPSR condensate separator D-1425 and enrichment (E-1422, E-1427)', unit: 'LPSRC', w: 1000, h: 560, level: 2, parent: 'LPSEP',
  items: shiftY([
    port(4, 150, 'LPSR gas from compression', 'r', 'LPSEP'), ...ln('gas', [38, 158, 224, 158], [{ tag: 'UZV-54001', x: 160, y: 158 }], { arr: true }), HX(240, 158, 'E-1422'),
    ...ln('gas', [256, 158, 360, 158, 360, 190]),
    ...ln('pw', [240, 80, 240, 143], [{ tag: 'TIC-54001', cv: 'TIC-54001', l: 'TCV-54001', x: 240, y: 112 }], { arr: true }), port(206, 66, 'Cooling water supply', 'r'),
    ...ln('pw', [240, 173, 240, 240], [], { arr: true }), port(206, 246, 'Cooling water return', 'r'), pic('TIC-54001', 330, 60, 'Condenser outlet temperature'),
    V(300, 190, 120, 60, 'D-1425', 'drum'), T(300, 268, 'LPSR condensate separator', 'glabel b'),
    ai('LI-54002', 440, 262, 'D-1425 level'), ai('PI-54002', 440, 292), ai('TI-54002', 440, 322),
    // gas naar verrijking
    ...ln('gas', [420, 210, 560, 210], [{ tag: 'UZV-54002', x: 490, y: 210 }]), HX(580, 210, 'E-1427'),
    ...ln('gas', [596, 210, 840, 210], [{ tag: 'PIC-54003', cv: 'PIC-54003', l: 'PCV-54003', x: 700, y: 210 }], { arr: true }), port(846, 202, 'Enriched gas to LP separation', 'r', 'LPSEP'),
    pic('PIC-54003', 640, 140, 'Enrichment pressure control'),
    ...ln('pw', [580, 90, 580, 195], [{ tag: 'TIC-54004', cv: 'TIC-54004', l: 'TCV-54004', x: 580, y: 140 }], { arr: true }), port(546, 76, 'Chilled water', 'r'), pic('TIC-54004', 430, 90, 'Gas outlet temperature'),
    ...ln('pw', [580, 225, 580, 290], [], { arr: true }), port(600, 296, 'Chilled water return', 'r'),
    // condensaat: pomp P-1425 → LSR-scheiding
    ...ln('hc', [360, 250, 360, 420, 404, 420]), ...pump(420, 420, 'P-1425', 'HS-54001'),
    ...ln('hc', [436, 420, 840, 420], [{ tag: 'LIC-54002', cv: 'LIC-54002', l: 'LCV-54002', x: 600, y: 420 }], { arr: true }), pic('LIC-54002', 640, 350, 'D-1425 level control'),
    port(846, 412, 'Condensate to LSR recovery', 'r', 'LSR'),
  ], 30),
};

/** Solvent recovery en heavies removal: kolom T-1411 met condensor E-1413, reflux-drum D-1414 en reboiler E-1414 */
export const solvScreen: Sketch = {
  id: 'SOLV', nav: 'SOLVENT RECOVERY', title: 'Solvent recovery and heavies removal – column T-1411', unit: 'SOLV', w: 1000, h: 660, level: 2, parent: 'LPSEP',
  items: shiftY([
    port(4, 310, 'Feed from LSR recovery', 'r', 'LSR'), ...ln('sol', [38, 318, 400, 318], [{ tag: 'FIC-53001', cv: 'FIC-53001', l: 'FCV-53001', x: 190, y: 318 }], { arr: true }), pic('FIC-53001', 60, 230, 'Column feed flow'),
    V(400, 100, 60, 330, 'T-1411', 'col'),
    ai('TI-53001', 290, 110, 'Top temperature'), ai('TI-53002', 290, 160, 'Mid temperature'), ai('DI-53001', 290, 210, 'Draw density'), ai('TI-53003', 290, 350, 'Bottom temperature'), ai('PI-53001', 475, 100, 'Column top pressure'),
    // overhead: condensor E-1413 → reflux drum D-1414 → pomp P-1411 → product + reflux
    ...ln('gas', [415, 100, 415, 56, 504, 56]), HX(520, 56, 'E-1413'), ...ln('gas', [536, 56, 700, 56, 700, 90], [{ tag: 'PIC-53004', cv: 'PIC-53004', l: 'PCV-53004', x: 620, y: 56 }]),
    pic('PIC-53004', 575, 100, 'Column pressure control'), ...ln('pw', [520, 12, 520, 41], [], { arr: true }), port(486, 0, 'Cooling water', 'r'),
    V(680, 90, 40, 60, 'D-1414', 'drum'), ai('LI-53005', 740, 100, 'D-1414 level'),
    ...ln('sol', [700, 150, 700, 215]), ...pump(700, 230, 'P-1411', 'HS-53001'),
    ...ln('sol', [716, 230, 790, 230]),
    ...ln('sol', [790, 230, 900, 230], [{ tag: 'FIC-53003', cv: 'FIC-53003', l: 'FCV-53003', x: 850, y: 230 }], { arr: true }), port(906, 222, 'To R-3001/2', 'r', 'RXF1'),
    ...ln('sol', [790, 230, 790, 280, 460, 280], [{ tag: 'FIC-53002', cv: 'FIC-53002', l: 'FCV-53002 (reflux)', x: 620, y: 280 }], { arr: true }), pic('FIC-53002', 540, 312, 'Reflux flow'), pic('FIC-53003', 830, 252, 'Product flow'),
    // reboiler E-1414
    ...ln('hc', [460, 385, 564, 385]), HX(580, 385, 'E-1414'), ...ln('hc', [596, 385, 650, 385, 650, 350, 460, 350], [], { arr: true }),
    ...ln('ste', [580, 480, 580, 401], [{ tag: 'TIC-53007', cv: 'TIC-53007', l: 'TCV-53007', x: 580, y: 445 }], { arr: true }), pic('TIC-53007', 690, 430, 'Bottom temperature control'),
    // heavies
    ...ln('hc', [430, 430, 430, 540, 544, 540]), ...pump(560, 540, 'MP-1411', 'HS-53002'),
    ...ln('hc', [576, 540, 860, 540], [{ tag: 'LIC-53008', cv: 'LIC-53008', l: 'LCV-53008', x: 700, y: 540 }], { arr: true }), pic('LIC-53008', 740, 470, 'Bottom level control'),
    port(866, 532, 'Heavies to HSR system', 'r', 'REACT'),
  ], 40),
};

/** LSR-recovery: LSR-scheider met pompen P-5101A/B naar de reactorvoeding */
export const lsrScreen: Sketch = {
  id: 'LSR', nav: 'LSR RECOVERY', title: 'LSR recovery and LSR separator', unit: 'LSR', w: 1000, h: 640, level: 2, parent: 'LPSEP',
  items: shiftY([
    port(4, 150, 'Condensate (LPSR separator)', 'r', 'LPSRC'), ...ln('hc', [38, 158, 260, 158], [{ tag: 'FIC-55001', cv: 'FIC-55001', l: 'FCV-55001', x: 170, y: 158 }], { arr: true }), pic('FIC-55001', 40, 185, 'Feed flow'),
    port(4, 250, 'Drain (HPSR scrubber)', 'r', 'HPSR'), ...ln('hc', [38, 258, 260, 258], [{ tag: 'UZV-55002', x: 170, y: 258 }], { arr: true }),
    V(260, 110, 70, 190, 'V-5101', 'tank'), T(345, 250, 'LSR separator', 'glabel b'), ai('PI-55001', 350, 110), ai('TI-55001', 350, 150), ai('LI-55001', 350, 190, 'LSR separator level'),
    ...ln('gas', [295, 110, 295, 60, 600, 60], [{ tag: 'PIC-55002', cv: 'PIC-55002', l: 'PCV-55002', x: 440, y: 60 }], { arr: true }), pic('PIC-55002', 480, 85, 'Separator pressure control'), port(606, 52, 'Lights to flare', 'r', 'FLARE'),
    ...ln('sol', [295, 300, 295, 360], [{ tag: 'LIC-55001', cv: 'LIC-55001', l: 'LCV-55001', x: 295, y: 330 }]), pic('LIC-55001', 150, 325, 'Separator level control'),
    ...ln('sol', [295, 360, 295, 400, 344, 400]), ...pump(360, 400, 'P-5101A', 'HS-55001A'), ...ln('sol', [295, 400, 295, 500, 344, 500]), ...pump(360, 500, 'P-5101B', 'HS-55001B'),
    ...ln('sol', [376, 400, 520, 400], [{ tag: 'UZV-55003A', x: 450, y: 400 }]), ...ln('sol', [376, 500, 520, 500, 520, 400], [{ tag: 'UZV-55003B', x: 450, y: 500 }]),
    ...ln('sol', [520, 400, 800, 400], [{ tag: 'FIC-55003', cv: 'FIC-55003', l: 'FCV-55003', x: 650, y: 400 }], { arr: true }), pic('FIC-55003', 600, 325, 'LSR to reactors'),
    port(806, 392, 'LSR to R-3001 / R-3002', 'r', 'RXF1'), ai('PI-55003', 560, 450), ai('FI-55003', 700, 450),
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
    ai('QI-56001', 700, 160, 'H2'), ai('QI-56002', 700, 200, 'C2='), ai('QI-56003', 700, 240, 'C4='), ai('QI-56004', 700, 280, 'C6='), T(700, 152, 'Analysis results'),
    ...ln('an', [680, 292, 900, 292], [{ tag: 'UZV-56Z2', x: 790, y: 292 }], { arr: true }), port(906, 284, 'Analyser vent (flare)', 'r', 'FLARE'),
    ...ln('an', [620, 340, 620, 430, 900, 430], [{ tag: 'UZV-56Z3', x: 760, y: 430 }], { arr: true }), port(906, 422, 'Sample return', 'r', 'SAS'),
  ], 30),
};
