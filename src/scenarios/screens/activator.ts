/**
 * Catalyst activator PK-2002: 1 L2-scherm + L3-schermen van de BMS-HMI (15809-HMI-01) en de sequentie SEQ-2001.
 * Lampen/waarden komen uit ActivatorSystem.sig (src/scenarios/activator.ts); kleppen en instrumenten zijn gewone gems.
 */
import { ln, shiftY } from '../flow';
import { CO, HX, PU, T, TILE, V, Z, ai, btn, led, mot, pic, port, sel, val, xv, type Item, type Sketch } from '../sketch';

const U = 'ACT';
const L3 = (id: string, nav: string, title: string, items: Item[], w = 1100, h = 760): Sketch => ({ id, nav, title, unit: U, w, h, level: 3, parent: 'CRPREP', items: shiftY(items, 30) });

/** ───────────── L2: CR CAT PREP – overzicht van de activatoreenheid PK-2002 ───────────── */
export const catActScreen: Sketch = {
  id: 'CRPREP', nav: 'CR CAT PREP', title: 'Chromium catalyst preparation PK-2002 – loading vessel S-2001, activator R-2001, furnace F-2002, filters S-2002/S-2003', unit: U, w: 1250, h: 820, level: 2, parent: 'OVERVIEW',
  items: shiftY([
    // ── laden: vaten → J-2001 → S-2001 → R-2001
    V(30, 50, 50, 50, 'Drums', 'box'), ...ln('cat', [80, 75, 150, 75], [], { arr: true }), V(150, 60, 34, 30, 'J-2001', 'box'),
    ...ln('cat', [184, 75, 290, 75, 290, 90], [], { arr: true }), V(260, 90, 60, 80, 'S-2001', 'cone'),
    ai('WI-20101', 30, 150, 'S-2001 content'), ai('PT-20110', 30, 200, 'S-2001 pressure'), btn('HS-20100', 30, 250, 'LOAD BATCH', 90),
    ...ln('cat', [290, 170, 290, 210, 480, 210], [{ tag: 'XV-20103', x: 340, y: 210 }], { arr: true }),
    // ── activator R-2001
    V(480, 170, 70, 300, 'R-2001', 'col'),
    ai('TT-20101', 370, 225, 'Bed temperature top'), ai('TT-20112', 370, 275, 'Bed temperature middle'), ai('TT-20113A', 370, 325, 'Bed temperature bottom A'), ai('TT-20113B', 370, 375, 'Bed temperature bottom B'),
    pic('TCSA-20113', 240, 300, 'Bed temperature (master, SEQ-2001)'), pic('TC-20133', 240, 370, 'Furnace outlet temperature (slave)'),
    ai('XI-20101', 580, 235, 'Activation degree'), ai('PDI-20126', 580, 280, 'Bed differential pressure'), ai('PT-20126', 580, 325, 'Bed pressure'), ai('WI-20113', 580, 370, 'Activator content'),
    // ── afgas: S-2002 → V-2002 → S-2003 → atmosfeer
    ...ln('gas', [515, 170, 515, 100, 620, 100], [], { arr: true }), V(620, 80, 60, 40, 'S-2002', 'box'), ai('PDT-20142', 610, 40, 'S-2002 differential pressure'),
    ...ln('gas', [680, 100, 760, 100], [], { arr: true }), V(760, 70, 50, 70, 'V-2002', 'cone'), ai('LI-20102', 750, 150, 'KO pot level'),
    ...ln('gas', [810, 100, 900, 100], [], { arr: true }), V(900, 80, 40, 60, 'S-2003', 'tank'), ai('PDT-20102', 880, 150, 'S-2003 differential pressure'),
    ...ln('gas', [940, 110, 1030, 110, 1030, 50], [], { arr: true }), port(996, 34, 'ATM at safe location', 'l'),
    sel('HS-20122', 620, 150, 'Internal filter blowback ON/OFF'), led('XA20130', 625, 205, 'Blowback running', 'a'), led('XA20131', 625, 223, 'Blowback fault', 'r'),
    // ── fluidisatie: lucht (via droger PK-2001) en stikstof
    port(10, 432, 'LPA via PK-2001 dryer', 'r'), ...ln('gas', [44, 440, 480, 440], [{ tag: 'XSV-20102', x: 130, y: 440 }], { arr: true }),
    port(10, 520, 'MPN (medium pressure N2)', 'r'), ...ln('n2', [44, 528, 200, 528, 200, 440], [{ tag: 'XSV-20104', x: 120, y: 528 }], { arr: true }),
    ai('QT-20101', 230, 460, 'Fluidizing air dew point'),
    pic('FC-20104', 30, 300, 'Fluidizing air flow'), pic('FC-20101', 30, 370, 'Fluidizing nitrogen flow'), ai('FZT-20103', 130, 300, 'Fluidizing gas flow (BMS)'), ai('SY-20101', 130, 350, 'Fluidizing velocity'),
    // ── storten naar tote bins
    ...ln('cat', [515, 470, 515, 560], [{ tag: 'XV-20130', x: 515, y: 505 }], { arr: true }), V(480, 560, 100, 50, 'V-2003', 'hop'), ai('WI-20160', 600, 570, 'Tote bin weight'),
    // ── oven F-2002 en brandstof
    V(700, 520, 170, 70, 'F-2002', 'box'), ...ln('gas', [700, 550, 630, 550, 630, 455, 550, 455], [], { arr: true }),
    ai('QZT-20136', 890, 400, 'Hydrocarbons at fan inlet'), ai('TT-20115', 890, 450, 'Preheater outlet temperature'), ai('TT-20132', 890, 500, 'Furnace outlet temperature'),
    port(1170, 548, 'Fuel gas', 'l'), ...ln('gas', [1136, 556, 870, 556], [{ tag: 'FC-20112', cv: 'FC-20112', l: 'FV-20112', x: 1000, y: 556 }], { arr: true }), pic('FC-20112', 1050, 490, 'Fuel gas flow'),
    // ── verbrandingslucht: ambient → C-2001 → oven (primair FCA-20134, secundair FCA-20144)
    port(10, 700, 'Ambient air', 'r'), ...ln('gas', [44, 708, 300, 708]), CO(330, 708, 'C-2001'), mot('C-2001', 298, 740),
    ...ln('gas', [346, 708, 720, 708, 720, 590], [{ tag: 'FCA-20134', cv: 'FCA-20134', l: 'FV-20134', x: 500, y: 708 }], { arr: true }), pic('FCA-20134', 440, 650, 'Combustion air flow'), ai('FT-20134', 600, 650, 'Combustion air flow'),
    ...ln('gas', [346, 708, 346, 775, 800, 775, 800, 590], [{ tag: 'FCA-20144', cv: 'FCA-20144', l: 'FV-20144', x: 560, y: 775 }], { arr: true }), pic('FCA-20144', 620, 716, 'Secondary air flow'), ai('FT-20144', 820, 650, 'Secondary air flow'),
    // ── navigatie naar de L3-schermen
    TILE(1000, 230, 200, 50, 'BMS FURNACE F-2002', 'BMS-MAIN', 'Burner management system (L3)'), TILE(1000, 300, 200, 50, 'SEQ-2001', 'SEQ-2001', 'Activation sequence (L3)'),
    val('BMS_STATE', 1000, 365, 'BMS state', '', 150),
  ], 30),
};

/** ───────────── L3: SEQ-2001 (receptactivatie) ───────────── */
export const seq2001 = L3('SEQ-2001', 'SEQ-2001', 'Catalyst activation sequence SEQ-2001 (profile 1 / profile 2)', [
  Z(30, 40, 480, 320, 'Preparation'),
  sel('HS-20119', 60, 80, 'Activation profile'), btn('HS-20120B', 60, 130, 'SELECT PROFILE', 130), btn('HS-20120C', 60, 170, 'CHARGE READY', 130), btn('HS-20120D', 60, 210, 'LOADING COMPLETE', 130),
  led('HL20120B', 230, 134, 'Profile selected'), led('HL20120C', 230, 174, 'Charge ready'), led('HL20120D', 230, 214, 'Loading complete'), led('SEQ_INTLK', 230, 254, 'Sequence interlocks (SEQ_INTLK)'),
  btn('HS-20100', 60, 270, 'LOAD S-2001', 130), sel('HS-20166', 60, 310, 'Air dryer PK-2001 start'),
  Z(530, 40, 540, 320, 'Run'),
  btn('HS-20120E', 550, 80, 'START', 90), btn('HS-20120A', 660, 80, 'HOLD', 90), btn('HS-20121C', 770, 80, 'RESUME', 90), btn('HS-20121B', 880, 80, 'STOP / ABORT', 110),
  led('HL20120E', 550, 130, 'Running', 'g'), led('HL20120A', 550, 152, 'Held', 'a'), led('HL20120G', 550, 174, 'Complete', 'g'),
  val('SEQ_STATE', 700, 130, 'State', '', 130), val('SEQ_SEG', 700, 160, 'Segment', '', 130), val('SEQ_REC', 700, 190, 'Profile', '', 130), val('SEQ_MSG', 550, 230, 'Message', '', 500),
  btn('HS-20120H', 880, 310, 'UNLOADING COMPLETE', 150),
  Z(30, 380, 1040, 320, 'Process'),
  pic('TCSA-20113', 60, 420, 'Bed temperature (SP from the sequence)'), pic('TC-20133', 60, 475, 'Furnace outlet temperature'), ai('TT-20113A', 60, 535, 'Bed temperature A'), ai('TT-20113B', 60, 570, 'Bed temperature B'), ai('XI-20101', 60, 605, 'Activation degree'),
  pic('FC-20101', 380, 420, 'Fluidizing nitrogen'), pic('FC-20104', 380, 475, 'Fluidizing air'), ai('SY-20101', 380, 535, 'Fluidizing velocity'), ai('QT-20101', 380, 570, 'Air dew point'), ai('QT-20102', 380, 605, 'Oxygen (100 = air)'),
  val('SEQ_VSP', 700, 420, 'Velocity SP', 'cm/s', 150), val('SEQ_TSP', 700, 450, 'Temperature SP', '°C', 150), val('SEQ_ELAP', 700, 480, 'Elapsed', 'min', 150), val('BMS_STATE', 700, 510, 'BMS state', '', 150), sel('HS-20102', 700, 555, 'Fixed %O2 control'),
  xv('XV-20103', 900, 430, false, 'S-2001 dump'), xv('XV-20130', 900, 520, false, 'R-2001 dump'), TILE(900, 600, 150, 40, 'BMS MAIN', 'BMS-MAIN'),
], 1100, 720);

export const ACT_SKETCHES: Sketch[] = [catActScreen, seq2001];
void [HX, PU, pic];
