import { ln, shiftY } from '../flow';
import { port, T, TILE, ai, pic, type Sketch } from '../sketch';

/**
 * LP Separation (L2): vereenvoudigd overzicht van de solvent recovery. Elke tegel opent een L3-scherm;
 * leidingen tonen alleen de hoofdstromen. Details (kolommen, condensors, compressoren) staan op de L3-schermen.
 */
export const lpSepScreen: Sketch = {
  id: 'LPSEP', nav: 'LP SEPARATION', title: 'LP Separation – solvent recovery overview (click a block to open its L3 display)', unit: 'LPSEP', w: 1320, h: 800,
  items: shiftY([
    // LPSR-gas → primaire en secundaire condensatie
    port(6, 152, 'LPSR gas S-4012A/B', 'r', 'SFL'), ...ln('gas', [40, 160, 240, 160], [], { arr: true }),
    TILE(240, 120, 220, 80, 'LPSR COND 1', 'LPSR1', 'PK-5002 · E-5010 · E-5007 · D-5005'),
    ...ln('gas', [460, 160, 600, 160], [], { arr: true }), ai('FI-50050', 485, 128, 'PK-5003 flow'),
    TILE(600, 120, 220, 80, 'LPSR COND 2', 'LPSR2', 'C-5003 · E-5011…E-5015 · D-5004'),
    ...ln('gas', [820, 160, 1000, 160], [], { arr: true }), port(1006, 152, 'To D-9102 / flare', 'l', 'FLARE'), ai('FI-50280', 850, 128, 'D-5004 vent flow'),
    // vloeistof naar HP-condensatie
    ...ln('hc', [350, 200, 350, 330], [], { arr: true }), ...ln('hc', [710, 200, 710, 265, 350, 265]),
    pic('LIC-50060', 375, 205, 'D-5005 level'), pic('LIC-50281', 475, 205, 'D-5004 level'),
    // HP-condensatie, LIR-kolommen
    TILE(240, 330, 220, 80, 'HP CONDENSATION', 'HPCOND', 'T-5001 · E-5001 · D-5001 · P-5001/2/3'),
    ...ln('sol', [460, 360, 600, 360], [], { arr: true }), ...ln('sol', [600, 382, 460, 382], [], { arr: true }),
    TILE(600, 330, 220, 80, 'LIR COLUMNS', 'LIR', 'T-5004 · T-5002 · E-5004 · E-5009'),
    pic('LIC-50121', 225, 425, 'T-5001 level'), pic('LIC-50160', 375, 425, 'D-5001 level'), pic('LIC-50141', 590, 425, 'T-5004 level'), pic('LIC-50261', 690, 425, 'T-5002 level'),
    // producten
    ...ln('sol', [330, 410, 330, 520, 1000, 520], [], { arr: true }), port(1006, 512, 'LSR / HSR to R-3001/2', 'l', 'REACT'), pic('FIC-50181', 560, 535, 'LSR to reactors'), pic('FIC-50180', 660, 535, 'HSR to reactors'),
    ...ln('hc', [790, 410, 790, 600, 1000, 600], [], { arr: true }), port(1006, 592, 'LIR to catalyst prep', 'l', 'CAT'),
    // overzichtsschermen en bestaande detailschermen
    T(40, 650, 'Overview and detail displays', 'glabel b'),
    TILE(40, 670, 190, 70, 'LP RECOVERY', 'LPREC', 'overview 5250OV02'), TILE(250, 670, 190, 70, 'HP RECOVERY', 'HPREC', 'overview 5250OV01'),
    TILE(460, 670, 190, 70, 'LPSR CONDENSATE', 'LPSRC', 'V-5005 / PK-5002'), TILE(670, 670, 190, 70, 'LSR RECOVERY', 'LSR', 'LSR drum / PK-5005'),
    TILE(880, 670, 190, 70, 'SOLVENT RECOVERY', 'SOLV', 'T-5001 / T-5002'), TILE(1090, 670, 190, 70, 'TREATERS / ADDITIVE', 'TREAT', 'R-5003/5004'),
  ], 40),
};
