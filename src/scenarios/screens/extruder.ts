import { PT, P, port, V, T, Z, XS as xs, HX, PU, ai, pic, xv, mot, sel, cv, type Sketch } from '../sketch';

/** Extruder / pelletizer: V-6020 feed, M-6006 extruder, gear pump, granulator, droger D-6001, pelletwater, screener, convey hopper. Dia 10. */
export const extruderScreen: Sketch = {
  id: 'EXTR', nav: 'EXTRUDER', title: 'Extruder and pelletizer', unit: 'EXTR', w: 1218, h: 735,
  items: [
    Z(387, 66, 305, 160), T(400, 82, 'Rx production', 'glabel b'), ai('MI-60100', 440, 90, 'MI online'), ai('MI-60101', 440, 128, 'MI lab'), ai('MI-60102', 440, 166, 'MI hi limit'), ai('MI-60103', 440, 204, 'MI lo limit'),
    ai('DE-60100', 560, 90, 'Density online'), ai('DE-60101', 560, 128, 'Density lab'), ai('DE-60102', 560, 166, 'Density hi limit'), ai('DE-60103', 560, 204, 'Density lo limit'),
    ai('WI-60200', 395, 115, 'Pelletizer production'), ai('WI-60201', 395, 185, 'Current volume'), ai('WI-60202', 520, 245, 'Target volume'), ai('TTE-60203', 640, 245, 'Finish time'),
    port(5, 195, 'Extruder Feed Screw M-6001', 'r'), P(30, 203, 190, 203), V(180, 265, 40, 65, 'V-6020 Feed', 'hop'), ai('LB-60501', 110, 292, 'HH'),
    pic('SC-60004', 150, 98), V(250, 165, 35, 60, 'S-6003', 'tank'), xs(265, 233, 'Q-6005'), xs(318, 150, 'K-6004'), mot('HS-60004', 270, 135), mot('HS-60005', 270, 245),
    ai('PI-60117', 140, 238), pic('SC-60011', 20, 428, 'Feed screw speed'), ai('GI-60502', 235, 318, 'Gate %'),
    V(10, 355, 55, 55, 'A-6030', 'box'), V(68, 355, 72, 55, 'MM-6006', 'box'), V(143, 355, 78, 55, 'MG-6006', 'box'), mot('HS-60011', 40, 318),
    V(224, 355, 180, 55, 'M-6006   Extruder', 'box'), ...[0, 1, 2, 3].map((i) => T(250 + i * 38, 350, `Z${i + 1}`, 'glabel dim')), ai('TI-60506', 250, 418, 'Resin temperature'),
    pic('PIC-60530', 200, 440, 'Gear pump suction'), pic('TIC-60508', 200, 480, 'Barrel temperature'),
    V(412, 355, 48, 55, 'P-6007', 'drum'), V(476, 355, 44, 55, 'S-6008', 'box'), PT(404, 382, 412, 382), PT(460, 382, 476, 382), PT(520, 382, 560, 382), V(560, 335, 55, 85, 'A-6009 Pelletizer', 'box'), V(615, 360, 55, 40, 'AM 6009', 'box'), V(404, 300, 36, 38, 'PM', 'box'), V(444, 300, 36, 38, 'PG', 'box'),
    ai('PDI-60481', 395, 236, 'Melt pump dP'), port(404, 282, 'Gear pump / screen changer ►', 'r', 'GEAR'), port(600, 318, 'Pelletizer detail ►', 'r', 'PELLET'), ai('GI-60491', 495, 262, 'Knife position'), sel('GB-60486', 505, 300, 'Diverter'), pic('SC-60530', 690, 340, 'Pelletizer speed'), mot('HS-60006', 640, 335),
    Z(373, 405, 170, 125, 'Pressures'), ai('PI-60550', 385, 428), ai('PI-60551', 385, 460), ai('PI-60546', 385, 492), ai('PI-60547', 385, 520), ai('PI-60552', 475, 428), ai('PI-60553', 475, 460), ai('PDI-60481B', 475, 505, 'dP'),
    Z(3, 537, 545, 97, 'Motors'), ai('SI-60401', 40, 575, 'A-6030 speed'), ai('SI-60501', 115, 575, 'MM-6006 speed'), ai('SI-60541', 190, 575, 'MG speed'), ai('SI-60502', 265, 575, 'MG-2 speed'), ai('SI-60547', 340, 575, 'P-6007 speed'), ai('SI-60534', 415, 575, 'Pelletizer speed'), ai('SI-60530', 480, 575, 'AM speed'),
    ai('EI-60401', 40, 610, 'Power'), ai('EI-60006', 115, 610), ai('WI-60067', 265, 610, 'Torque'), ai('EI-60067', 340, 610), ai('EI-60530', 480, 610),
    Z(3, 640, 372, 100, 'Temperatures'), ai('TI-60505', 15, 670), ai('TI-60506B', 90, 670), ai('TI-60551', 165, 670), ai('TI-60557', 235, 670), ai('TI-60559', 305, 670), ai('TI-60507', 15, 705), ai('TI-60549', 90, 705), ai('TI-60552', 165, 705),
    // water loop
    V(885, 195, 55, 75, 'D-6001 Dry/Dewater', 'box'), xv('KZV-60003', 950, 195), mot('HS-60168', 880, 175), sel('GB-60162A', 805, 235, 'Keylock'), ai('TZ-60160', 700, 265), mot('HS-60013', 855, 150), xs(925, 150, 'K-6003'),
    V(825, 435, 105, 75, 'V-6006 Pellet Water', 'box'), ai('LI-60140', 940, 440, 'Pellet water level'), ai('TI-60143A', 770, 485), pic('LIC-60140', 940, 485), cv('TIC-60141', 790, 585, 'TCV-60141'),
    port(740, 392, 'WD', 'r'), cv('LIC-60140', 770, 405, 'LCV-60140'), xv('UZV-60111', 580, 435), xv('UZV-60112', 640, 455), xv('UZV-60113', 690, 560), ai('PI-60147', 600, 495),
    HX(680, 650, 'E-6001A/B'), V(815, 620, 25, 60, 'S-6006A/B', 'tank'), PU(910, 650, 'P-6001A/B'), mot('HS-60161', 880, 690), mot('HS-60171', 925, 690),
    pic('FIC-60140', 490, 670), pic('TIC-60141', 490, 705), cv('FIC-60140', 580, 605, 'FCV-60140'), ai('TI-60146', 720, 625), ai('PDI-60144', 785, 690), port(690, 735, 'CWR', 'r'), port(640, 590, 'CWS', 'r'),
    // pellet handling
    V(1060, 160, 70, 40, 'S-6007 Screener', 'box'), sel('HS-60107', 1085, 245), port(1190, 215, 'Waste Bin', 'l'), xv('KV-60001', 1050, 345),
    V(1045, 395, 40, 55, 'Q-6006 Flowmeter', 'box'), ai('WI-60162', 1100, 400), ai('TI-60162', 1100, 450), V(1050, 500, 65, 70, 'V-6007 Convey Hopper', 'hop'), xs(1055, 595, 'Q-6004'), mot('HS-60164', 1085, 590),
    port(940, 720, 'Air', 'r'), ai('PI-60161', 960, 715), ai('TI-60164', 960, 755), port(1190, 695, 'Pellet Blender OSBL', 'l'),
    PT(1000, 240, 1000, 360, 1060, 360), PT(1065, 565, 1065, 690, 1190, 690), PT(640, 215, 885, 215), PT(885, 270, 885, 435), P(740, 400, 825, 400), PT(930, 470, 1060, 470, 1060, 500),
  ],
};
