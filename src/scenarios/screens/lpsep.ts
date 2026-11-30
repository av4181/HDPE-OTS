import { spread } from '../flow';
import { PT, P, PD, port, V, HX, PU, CO, T, Z, XS as xs, ai, pic, xv, mot, sel, cv, type Sketch } from '../sketch';

/** LP Separation: LPSR-recovery – compressie, condensatie, HSR-scrubber C-5001, lean-ISO C-5002, heavies C-5004, LSR-reflux V-5001. Dia 8. */
export const lpSepScreen: Sketch = {
  id: 'LPSEP', nav: 'LP SEPARATION', title: 'LP Separation – LPSR recovery, HSR scrubber and LSR/HSR separation', unit: 'LPSEP', w: 1460, h: 920,
  items: spread([
    port(6, 120, 'LPSR gas S-4012A/B', 'r'), port(6, 78, 'Treaters IC4 / Comonomer', 'r'),
    P(30, 128, 85, 128), HX(98, 150, 'PK-5002 cooler'), CO(170, 168, 'PK-5002 blower'), HX(262, 150, 'PK-5002 cooler'), CO(250, 168, 'PK-5002 blower'),
    P(110, 150, 150, 168), P(190, 150, 245, 150), P(280, 150, 420, 150), HX(415, 150, 'E-5010'), HX(515, 150, 'E-5007'), CO(590, 128, 'PK-5001'), HX(618, 160, 'E-5008'),
    pic('PIC-50043', 70, 98), cv('PIC-50043', 98, 120, 'PCV-50043'), pic('PIC-50643', 290, 98), cv('PIC-50643', 300, 120, 'PCV-50643'),
    V(690, 85, 40, 80, 'V-5005 LPSR Sep', 'tank'), PU(702, 180, 'P-5006A/B'), pic('LIC-50060', 740, 85, 'V-5005 level'), mot('HS-50016', 665, 205), mot('HS-50026', 715, 205),
    pic('PIC-50051', 870, 75), cv('PIC-50051', 1075, 88, 'PCV-50051'), port(1190, 100, 'Flare', 'l'), xv('UZV-50191', 1010, 118), port(1190, 128, 'V-4003', 'l'),
    pic('FIC-50062', 450, 183), cv('FIC-50062', 475, 160, 'FCV-50062'), cv('TIC-50057', 545, 210, 'TCV-50057'), pic('TIC-50057', 560, 230),
    // HSR scrubber
    V(255, 295, 38, 180, 'T-5001 HSR Scrub', 'col'), pic('LIC-50001', 195, 395, 'T-5001 level'),
    pic('FIC-50121', 95, 218), pic('FIC-50122', 95, 268), pic('FIC-50124', 95, 318), pic('FIC-50125', 95, 368), ai('PIT-50122', 275, 247), ai('TI-50127', 425, 247),
    cv('FIC-50121', 335, 290, 'FCV-50121'), cv('FIC-50122', 335, 330, 'FCV-50122'), cv('FIC-50124', 335, 372, 'FCV-50124'), cv('FIC-50125', 375, 405, 'FCV-50125'),
    pic('FIC-50140', 95, 462), cv('FIC-50140', 155, 500, 'FCV-50140'), pic('FIC-50180', 450, 500), cv('FIC-50180', 330, 450, 'FCV-50180'), cv('LIC-50261', 435, 470, 'LCV-50261'),
    // lean ISO
    V(550, 330, 90, 55, 'T-5002 Lean ISO', 'drum'), pic('PIC-50261', 405, 330), pic('LIC-50261', 490, 365, 'T-5002 level'), xv('UZV-50452', 590, 320), cv('FIC-50263', 660, 315, 'FCV-50263'), pic('FIC-50263', 715, 312), pic('FIC-50262', 715, 420),
    cv('FIC-50262', 655, 385, 'FCV-50262'), xv('UZV-50451', 715, 385), port(780, 392, 'SL', 'r'), HX(565, 440, 'E-5009'), HX(540, 505, 'E-5006'), port(630, 458, 'Cat Xfer', 'r'),
    cv('PIC-50160A', 590, 235, 'PCV-50160A'), pic('PIC-50160A', 715, 262), HX(650, 280, 'E-5001'), P(700, 280, 910, 280),
    // heavies + LSR reflux
    V(50, 505, 80, 40, 'T-5004 Heavies', 'drum'), pic('LIC-50141', 5, 550, 'T-5004 level'), HX(95, 640, 'E-5004'),
    HX(270, 540, 'E-5003'), PU(412, 565, 'P-5001'), mot('HS-50001', 405, 590), port(630, 550, 'R-3001/2 HSR', 'r'),
    V(895, 385, 38, 90, 'V-5001 LSR Reflux', 'tank'), pic('LIC-50160', 838, 395, 'V-5001 level'), cv('FIC-50181', 925, 415, 'FCV-50181'), pic('FIC-50181', 945, 535), PU(908, 570, 'P-5003A'), mot('HS-50026B', 895, 590),
    V(1050, 258, 28, 75, 'CFL lights', 'tank'), HX(970, 270, 'E-5011'), xs(940, 270, 'Y-5002'), cv('PIC-50160B', 970, 240, 'PCV-50160B'), pic('PIC-50160B', 1050, 240), port(1190, 215, 'Flare', 'l'),
    pic('TIC-50168', 1060, 345),
    port(1190, 555, 'LSR → R-3001/2', 'l'), port(1100, 715, 'R-5002 Treater', 'r'),
    V(165, 700, 70, 60, 'V-5002 Add Feed', 'tank'), port(8, 690, 'Additives', 'r'), port(8, 735, 'C6= R-5003A/B', 'r'),
    ai('FI-50143', 215, 625), ai('LI-50002', 205, 700), sel('HS-50101', 160, 668), mot('HS-50004', 310, 745), PU(335, 760, 'P-5004'), pic('FIC-50200', 375, 710), xv('UZV-50544', 425, 650), port(630, 650, 'OSBL', 'r'),
    pic('TIC-50143', 150, 640), cv('TIC-50143', 148, 635, 'TCV-50143'),
    // spare
    Z(740, 540, 90, 140, 'P-5003B'), mot('HS-50026C', 755, 585, 'P-5003B spare'), T(748, 665, 'Spare for P-5001 & P-5003A', 'glabel dim'), sel('HS-50028', 960, 610, 'P-5003B mode'), 
    // lijnen
    PT(420, 150, 640, 150), PT(640, 150, 690, 150), P(420, 150, 420, 240, 520, 240), PT(255, 475, 255, 540, 430, 540, 630, 540), PT(895, 475, 895, 570, 1190, 570), PT(910, 280, 1050, 280), PT(780, 392, 780, 392),
  ], 1.2, 1.25),
};
