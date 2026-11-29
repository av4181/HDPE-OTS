import { PT, P, port, V, HX, PU, T, Z, ai, pic, xv, mot, cv, type Sketch } from '../sketch';

/** Utilities: condensaat & stoom, N2, instrumentlucht, plant air, koelwater, watervoorziening en afvalwater. Dia 12. */
export const utilitiesScreen: Sketch = {
  id: 'UTIL', nav: 'UTILITIES', title: 'Utilities – steam & condensate, N2, air, cooling water, water supply, waste water', unit: 'UTIL', w: 1218, h: 735,
  items: [
    Z(5, 60, 560, 395, 'Condensate & Steam'), Z(572, 60, 645, 150, 'N2'), Z(572, 213, 645, 153, 'Inst. Air'), Z(572, 369, 645, 140, 'Plant Air'),
    Z(5, 460, 270, 275, 'OSBL Steam Supply'), Z(282, 635, 400, 100, 'Water Supply'), Z(688, 515, 520, 220, 'Waste Water'), Z(5, 635, 270, 100, 'Cooling Water'),
    // condensaat
    port(3, 168, 'LP Cond Hdr', 'r'), P(25, 176, 195, 176), V(95, 200, 215, 90, 'V-9101 Cond', 'drum'), pic('LIC-91323', 345, 215, 'V-9101 level'), 
    HX(240, 120, 'E-9101'), ai('QI-91320', 295, 100, 'HC'), ai('QI-91330', 450, 190, 'Cond'), ai('QI-91340', 450, 235, 'TOC'), T(305, 70, 'Vent'),
    PU(368, 300, 'P-9101A/B'), cv('LIC-91323', 440, 300, 'LCV-91323'), port(545, 290, 'LP Cond OSBL', 'l'), mot('HS-91011', 335, 330), mot('HS-91021', 395, 330),
    port(3, 410, 'SL OSBL', 'r'), cv('PIC-30321', 52, 405, 'PCV-30321'), P(25, 415, 545, 415), cv('TIC-30321', 205, 355, 'TCV-30321'), pic('PIC-30321', 250, 385), pic('TIC-30321', 250, 425),
    xv('UZV-30191', 420, 400), port(555, 405, 'SLV Hdr', 'l'), T(135, 425, 'J-3001'),
    // OSBL steam
    T(60, 480, 'HP Steam'), T(180, 480, 'LP Steam'), T(15, 523, 'Press'), T(15, 568, 'Temp'), T(15, 612, 'Flow'),
    ai('PI-91334', 60, 505, 'HP steam pressure'), ai('TI-91334', 60, 548), ai('FI-91334', 60, 590), ai('PI-91324', 170, 505, 'LP steam pressure'), ai('TI-91324', 170, 548), ai('FI-91324', 170, 590),
    // N2
    port(575, 115, 'N2 OSBL', 'r'), PT(600, 122, 1190, 122), ai('PI-95351', 625, 85), ai('TI-95351', 625, 123), ai('FT-95351', 625, 162), cv('PIC-95344', 750, 100, 'PCV-95344'), pic('PIC-95344', 810, 83), xv('UZV-95071', 985, 95), ai('PI-95367', 1050, 85),
    port(1190, 112, 'NM Hdr', 'l'), P(950, 122, 950, 150, 1190, 150), port(1190, 140, 'NM Hdr', 'l'),
    cv('PIC-95345', 750, 198, 'PCV-95344B'), cv('PIC-95345', 610, 240, 'PCV-95345'), pic('PIC-95345', 810, 190), ai('PI-95363', 1050, 205), ai('FI-95343', 1050, 245), port(1190, 218, 'NL Hdr', 'l'), P(740, 220, 1190, 220),
    cv('PIC-95348', 750, 270, 'PCV-95348'), pic('PIC-95348', 810, 260), ai('FI-95348', 1050, 295), ai('PI-95348', 1050, 330), port(1190, 322, 'NLL Hdr', 'l'), P(740, 322, 1190, 322),
    // lucht
    port(575, 400, 'Inst. Air OSBL', 'r'), PT(600, 402, 1190, 402), ai('PI-95103', 625, 380), ai('FQI-95103', 740, 380), port(1190, 392, 'AI Hdr', 'l'),
    P(950, 402, 950, 455, 1190, 455), xv('KV-95051', 985, 470), ai('PI-95052', 1050, 455), port(1190, 447, 'LP AI Hdr', 'l'),
    port(575, 580, 'Plant Air OSBL', 'r'), PT(600, 585, 1190, 585), ai('PI-95112', 625, 545), ai('FQI-95112', 740, 545), xv('KV-95061', 985, 560), ai('PI-95342', 1050, 545), port(1190, 577, 'PA Hdr', 'l'),
    // koel- en leidingwater
    T(60, 655, 'CW Supply'), T(170, 655, 'CW Return'), ai('PI-92001', 55, 670, 'CW supply pressure'), ai('PI-92002', 165, 670, 'CW return pressure'), ai('TI-92001', 55, 710), ai('TI-92002', 165, 710),
    T(310, 655, 'Potable'), T(400, 655, 'Service'), T(500, 655, 'pH Adj. Demin'), ai('PI-94110', 292, 670), ai('FQI-94110', 292, 705), ai('PI-94109', 395, 670), ai('FI-94109', 395, 705, 'Service water flow'), ai('PI-91108', 500, 670), ai('FQI-91101', 500, 705),
    mot('HS-97104', 570, 735), V(655, 705, 25, 25, 'V-3002', 'tank'),
    // afvalwater
    port(695, 565, 'Extrusion Bldg', 'r'), port(695, 600, 'Dump Tank', 'r'), port(695, 635, 'Reaction Area', 'r'), PT(730, 575, 800, 575, 800, 700), 
    V(830, 640, 150, 70, 'Polymer Water Pit', 'box'), ai('LI-96001', 840, 560, 'Pit level'), ai('TI-96002', 760, 700), mot('HS-96001', 960, 535), PU(1010, 600, 'P-9601'), V(1050, 570, 90, 60, 'S-9601 WW Filter', 'box'),
  ],
};
