/**
 * Catalyst activator PK-2002: 1 L2-scherm + L3-schermen van de BMS-HMI (15809-HMI-01) en de sequentie SEQ-2001.
 * Lampen/waarden komen uit ActivatorSystem.sig (src/scenarios/activator.ts); kleppen en instrumenten zijn gewone gems.
 */
import { ln, shiftY } from '../flow';
import { CO, HX, PU, T, TILE, V, Z, ai, btn, led, mot, pic, port, sel, stp, val, xv, type Item, type Sketch } from '../sketch';

const U = 'ACT';
const L3 = (id: string, nav: string, title: string, items: Item[], w = 1100, h = 760): Sketch => ({ id, nav, title, unit: U, w, h, level: 3, parent: 'CRPREP', items: shiftY(items, 30) });

/** ───────────── L2: CR CAT PREP – overzicht van de activatoreenheid PK-2002 ───────────── */
export const catActScreen: Sketch = {
  id: 'CRPREP', nav: 'CR CAT PREP', title: 'Chromium catalyst preparation PK-2002 – loading vessel S-2001, activator R-2001, furnace F-2002, filters S-2002/S-2003', unit: U, w: 1250, h: 820, level: 2, parent: 'OVERVIEW',
  items: shiftY([
    // ── laden: vaten → J-2001 → S-2001 → R-2001
    V(30, 50, 50, 50, 'Drums', 'box'), ...ln('cat', [80, 75, 150, 75], [], { arr: true }), V(150, 60, 34, 30, 'J-2001', 'box'),
    ...ln('cat', [184, 75, 290, 75, 290, 90], [], { arr: true }), V(260, 90, 60, 80, 'S-2001', 'cone'),
    ai('WI-20101', 30, 150, 'S-2001 content'), ai('PT-20110', 30, 200, 'S-2001 pressure'), btn('HS-20100', 30, 250, 'LOAD BATCH', 90), btn('HS-20101', 130, 250, 'FLUIDIZE N2', 90),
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
    sel('HS-20122', 620, 150, 'Internal filter blowback ON/OFF'), sel('HS-20124', 690, 150, 'Internal filter permissive'), led('XA20130', 625, 205, 'Blowback running', 'a'), led('XA20131', 625, 223, 'Blowback fault', 'r'),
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
  btn('HS-20101', 350, 80, 'FLUIDIZE (N2, Vinit)', 150), btn('HS-20105', 350, 120, 'STOP FLUIDIZATION', 150), val('FLUID_STATE', 350, 160, 'Fluidization', '', 150),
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


const NAVT = (cur: string): Item[] => ([['BMS-MAIN', 'MAIN'], ['BMS-GAS', 'FURNACE GAS TRAIN'], ['BMS-ILK', 'INTERLOCKS'], ['BMS-START', 'START SEQUENCE'], ['BMS-PROVE', 'VALVE PROVING'], ['BMS-ALM', 'ALARMS'], ['CRPREP', 'CR CAT PREP (L2)']] as [string, string][])
  .filter(([id]) => id !== cur).map(([id, l], i) => TILE(40 + i * 190, 730, 175, 38, l, id));
const BMSL3 = (id: string, nav: string, title: string, items: Item[], h = 800): Sketch => ({ id, nav, title: `Catalyst activator furnace F-2002 BMS – ${title}`, unit: U, w: 1250, h, level: 3, parent: 'CRPREP', items: shiftY([...items, ...NAVT(id)], 30) });

/** ───────────── L3: BMS main (HMI p.1) ───────────── */
export const bmsMain = BMSL3('BMS-MAIN', 'BMS MAIN', 'main display', [
  // inner vessel R-2001, preheater en oven
  V(60, 150, 70, 260, 'R-2001', 'col'), ...ln('gas', [95, 150, 95, 90], [], { arr: true }), T(40, 72, 'Flue gas to ATM'),
  V(130, 355, 120, 50, 'Preheater', 'box'), V(300, 330, 150, 90, 'F-2002', 'box'), ...ln('gas', [300, 380, 250, 380], [], { arr: true }),
  port(4, 478, 'Fluidizing gas (preheater gas skid)', 'r'), ...ln('air', [38, 486, 190, 486, 190, 405], [], { arr: true }), ai('TZT-20139', 60, 440, 'Preheater outlet temperature'),
  ai('TZT-20131A', 280, 235, 'Furnace outlet temperature A'), ai('TZT-20131B', 380, 235, 'Furnace outlet temperature B'), ai('TZT-20131C', 480, 235, 'Furnace outlet temperature C'),
  led('BZS20140', 300, 285, 'Scanner #1', 'g'), led('BZS20141', 380, 285, 'Scanner #2', 'g'),
  // ventilator en lucht
  CO(580, 540, 'C-2001'), mot('C-2001', 548, 575),
  ...ln('air', [596, 540, 640, 540, 640, 395, 450, 395], [{ tag: 'FCA-20134', cv: 'FCA-20134', l: 'FV-20134', x: 640, y: 470 }], { arr: true }),
  ...ln('air', [596, 540, 596, 650, 400, 650, 400, 420], [{ tag: 'FCA-20144', cv: 'FCA-20144', l: 'FV-20144', x: 500, y: 650 }], { arr: true }),
  port(4, 545, 'Ambient air', 'r'), ...ln('air', [38, 553, 564, 553]),
  // brandstof en pilot
  port(1190, 322, 'Pilot gas', 'l'), ...ln('gas', [1156, 330, 450, 330], [], { arr: true }),
  port(1190, 362, 'Main gas', 'l'), ...ln('gas', [1156, 370, 450, 370], [{ tag: 'FC-20112', cv: 'FC-20112', l: 'FV-20112', x: 900, y: 370 }], { arr: true }),
  // bediening en status
  Z(700, 60, 520, 215, 'Burner start / stop'), val('BMS_STATE', 720, 90, 'BMS state', '', 150), val('PURGE_TIME', 900, 90, 'Purge time', 's', 120),
  btn('HS-20177', 720, 130, 'START (PURGE)', 110), btn('HS-20176', 850, 130, 'STOP', 80), btn('HS-20178', 950, 130, 'RESET', 80), sel('HS-20143', 1050, 100, 'Local start permissive 7HS20143'), sel('HS-20180', 1050, 160, 'Main gas selector LEG A / B'),
  led('HL20217', 720, 190, 'System healthy'), led('HL20222', 720, 208, 'Burner ready'), led('HL20186', 720, 226, 'System running'), led('HL20190', 900, 190, 'Purge position command'), led('HL20213', 900, 208, 'Low fire position proven'), led('HL20276', 900, 226, 'Valve proving failed', 'r'),
  Z(700, 400, 520, 210, 'Furnace air and fuel'), ai('FT-20134', 720, 430, 'Combustion air flow'), ai('FT-20144', 820, 430, 'Secondary air flow'), ai('FT-20112', 920, 430, 'Fuel gas flow'), ai('FZT-20103', 1020, 430, 'Fluidizing gas flow'),
  ai('PZT-20133A', 720, 500, 'Fan pressure A'), ai('PZT-20133B', 820, 500, 'Fan pressure B'), ai('PZT-20133C', 920, 500, 'Fan pressure C'), ai('QZT-20136', 1020, 500, 'Hydrocarbons at fan inlet'),
  led('PS1', 720, 570, 'Field power PS-1'), led('PS2', 860, 570, 'Field power PS-2'), led('PLC', 1000, 570, 'PLC system health'),
]);

/** ───────────── L3: gastrein (HMI p.2) ───────────── */
export const bmsGas = BMSL3('BMS-GAS', 'BMS GAS TRAIN', 'furnace gas train (I-2001)', [
  val('SEL_LEG', 40, 70, 'Selected gas valves – LEG', '', 190),
  port(4, 200, 'Fuel gas supply (FG)', 'r'), ...ln('gas', [38, 208, 160, 208], [], {}),
  T(190, 160, 'LEG A', 'glabel b'), ...ln('gas', [160, 208, 640, 208], [{ tag: 'XV-20109A', x: 250, y: 208 }, { tag: 'XV-20111A', x: 500, y: 208 }]),
  T(190, 300, 'LEG B', 'glabel b'), ...ln('gas', [160, 208, 160, 330, 640, 330, 640, 208], [{ tag: 'XV-20109B', x: 250, y: 330 }, { tag: 'XV-20111B', x: 500, y: 330 }]),
  ...ln('gas', [375, 208, 375, 110, 780, 110], [{ tag: 'XV-20110A', x: 375, y: 160 }], { arr: true }), port(786, 102, 'Vent A (safe area)', 'l'),
  ...ln('gas', [375, 330, 375, 430, 780, 430], [{ tag: 'XV-20110B', x: 375, y: 385 }], { arr: true }), port(786, 422, 'Vent B (safe area)', 'l'),
  ai('PZT-20120', 100, 240, 'Upstream pressure'), ai('PZT-20118A', 300, 232, 'Between valves A'), ai('PZT-20118B', 300, 285, 'Between valves B'),
  ...ln('gas', [640, 208, 1100, 208], [{ tag: 'FC-20112', cv: 'FC-20112', l: 'FV-20112', x: 760, y: 208 }], { arr: true }), port(1106, 200, 'Main gas to burner', 'l'),
  pic('FC-20112', 700, 140, 'Fuel gas flow'), ai('FT-20112', 800, 150, 'Fuel gas flow'),
  ai('PZT-20115A', 680, 240, 'Downstream pressure A'), ai('PZT-20115B', 780, 240, 'Downstream pressure B'), ai('PZT-20115C', 880, 240, 'Downstream pressure C'),
  led('T_MAIN_HH', 680, 300, 'Main HH vote trip', 'r'), led('T_MAIN_LL', 680, 320, 'Main LL vote trip', 'r'), led('GZL20112C', 680, 340, 'Fuel valve at low fire', 'g'),
  // pilot
  port(4, 520, 'Pilot fuel gas', 'r'), ...ln('gas', [38, 528, 1100, 528], [{ tag: 'XV-20119', x: 250, y: 528 }, { tag: 'XV-20121', x: 400, y: 528 }], { arr: true }), port(1106, 520, 'Pilot gas to burner', 'l'),
  ...ln('gas', [325, 528, 325, 620], [{ tag: 'XV-20120', x: 325, y: 575 }], { arr: true }), port(290, 626, 'Vent (safe area)', 'r'),
  ai('PZT-20117', 80, 550, 'Pilot upstream pressure'), ai('PZT-20122A', 520, 550, 'Pilot pressure A'), ai('PZT-20122B', 620, 550, 'Pilot pressure B'), ai('PZT-20122C', 720, 550, 'Pilot pressure C'),
  led('T_PILOT_HH', 520, 615, 'Pilot HH vote trip', 'r'), led('T_PILOT_LL', 520, 635, 'Pilot LL vote trip', 'r'),
  // stikstof
  port(4, 700, 'MNP nitrogen supply', 'r'), ...ln('n2', [38, 708, 1000, 708, 1000, 208], [{ tag: 'XV-20127', x: 500, y: 708 }], { arr: true }), led('GZL20127C', 540, 680, 'Nitrogen valve closed', 'g'),
]);

/** ───────────── L3: interlocks (HMI p.3) ───────────── */
const TRIPS: [string, string][] = [['FLUID_LL', 'Fluidizing gas low low flow (7FZA2L20103)'], ['PILOT_HH', 'Pilot high high gas pressure vote (7PZYA2H20122)'], ['MAIN_HH', 'Main high high gas pressure vote (7PZYA2H20115)'], ['MAIN_LL', 'Main low low gas pressure vote (7PZYA2L20115)'],
  ['AIR_LL', 'Combustion air low low pressure vote (7PZYA2L20133)'], ['HC', 'High combustibles level detected (7QZA2H20136)'], ['PILOT_LL', 'Pilot low low gas pressure vote (7PZA2L20122)'], ['ESD_BMS', 'BMS emergency shutdown ESD (7HZS20133)'],
  ['FURN_HH', 'Furnace outlet high high temperature vote (7TZYA2H20131)'], ['PRE_HH', 'Preheater outlet high high temperature (7TZA2H20139)'], ['FAN', 'Combustion air fan stop trip (7XSHC2001)'], ['ESD_REMOTE', 'Remote emergency (7HZS20170)'], ['ESD_FIELD', 'Field emergency stop (7HZS20121)'],
  ['PILOT_UP_LL', 'Pilot upstream low pressure at ignition (7PZA2L20117)'], ['MAIN_UP_LL', 'Main upstream low pressure (7PZA2L20120)'], ['FLAME_LOSS', 'Loss of flame in RUN, scanners #1 and #2 (7BZA20140/41)'], ['VENT_MISMATCH', 'Main gas vent valve mismatch (7XA20110A/B)'], ['SAFE_START', 'Safe start check failure']];
export const bmsIlk = BMSL3('BMS-ILK', 'BMS INTERLOCKS', 'interlocks and permissives (I-2001)', [
  Z(30, 40, 640, 660, 'Master trip interlocks (T = tripped, FO = first out)'), T(50, 78, 'FO', 'glabel b'), T(80, 78, 'T', 'glabel b'),
  ...TRIPS.flatMap(([id, text], i): Item[] => [led(`FO_${id}`, 50, 95 + i * 32, '', 'a'), led(`T_${id}`, 80, 95 + i * 32, text, 'r')]),
  Z(700, 40, 520, 400, 'Purge interlocks (P = permissive proven)'),
  led('NOFLAME1', 720, 75, 'Flame not detected #1 (7BZS20140)'), led('NOFLAME2', 720, 103, 'Flame not detected #2 (7BZS20141)'), led('GZL20134O', 720, 131, 'Combustion air C/V purge (open) position (7GZS20134O)'), led('GZL20144O', 720, 159, 'Secondary air C/V purge (open) position (7GZS20144O)'),
  led('GZL20119C', 720, 187, 'Pilot gas valve #1 closed (7GZS20119C)'), led('GZL20121C', 720, 215, 'Pilot gas valve #2 closed (7GZS20121C)'), led('GZL20109AC', 720, 243, 'Main gas valve #1A closed (7GZS20109AC)'), led('GZL20111AC', 720, 271, 'Main gas valve #2A closed (7GZS20111AC)'),
  led('GZL20109BC', 720, 299, 'Main gas valve #1B closed (7GZS20109BC)'), led('GZL20111BC', 720, 327, 'Main gas valve #2B closed (7GZS20111BC)'), led('GZL20127C', 720, 355, 'Nitrogen valve closed (7GZS20127C)'),
  Z(700, 460, 520, 160, 'Low fire / light-off interlocks'), led('GZL20134C', 720, 495, 'Combustion air C/V low fire position (7GZS20134C)'), led('GZL20144C', 720, 523, 'Secondary air C/V low fire position (7GZS20144C)'), led('GZL20112C', 720, 551, 'Fuel gas C/V low fire position (7GZS20112C)'),
  led('HL20217', 720, 590, 'System healthy'), btn('HS-20178', 1050, 585, 'RESET', 90),
], 780);

/** ───────────── L3: start-sequence flow chart (HMI p.4) ───────────── */
const dn = (x: number, y1: number, y2: number): Item[] => ln('an', [x, y1, x, y2], [], { arr: true });
export const bmsStart = BMSL3('BMS-START', 'BMS START SEQ', 'start sequence flow chart (I-2001)', [
  stp('HL20222', 100, 80, 270, 36, 'BURNER READY (7HL20222)'), ...dn(235, 116, 160), led('HL20143', 250, 128, 'Start permissive (7HL20143)'),
  stp('HL20226', 100, 160, 270, 36, 'PURGE SEQUENCE ENABLED (7HL20226)'), ...dn(235, 196, 240),
  stp('HL20190', 100, 240, 270, 36, 'PURGE POSITION COMMAND (7HL20190)'), ...dn(235, 276, 320), led('HL20227', 250, 288, 'Purge position interlocks proven (7HL20227)'),
  stp('HL20228', 100, 320, 270, 36, 'PURGE IN PROGRESS (7HL20228)\nvalve proving leg A / B'), val('PURGE_TIME', 390, 328, 'Time left', 's', 110), ...dn(235, 356, 400),
  stp('HL20214', 100, 400, 270, 36, 'PURGE COMPLETE (7HL20214)'), ...dn(235, 436, 480),
  stp('HL20220', 100, 480, 270, 36, 'IGNITION SEQUENCE ENABLED (7HL20220)'),
  ...ln('an', [235, 516, 235, 590, 700, 590, 700, 540], [], { arr: true }),
  stp('HL20191', 560, 480, 270, 36, 'LOW FIRE POSITION COMMAND (7HL20191)'), led('HL20213', 850, 488, 'Low fire interlocks proven (7HL20213)'), ...dn(700, 480, 440),
  stp('HL20223', 560, 400, 270, 36, 'TRIAL FOR PILOT IGNITION (7HL20223) – 10 s'), led('HL20211', 850, 408, 'Pilot flame detected (7HL20211)'), ...dn(700, 400, 360),
  stp('HL20229', 560, 320, 270, 36, 'PILOT FLAME ESTABLISHING (7HL20229) – 3 s'), led('HL20215', 850, 328, 'Pilot valves energized (7HL20215)'), ...dn(700, 320, 280),
  stp('HL20221', 560, 240, 270, 36, 'TRIAL FOR MAIN BURNER IGNITION (7HL20221) – 10 s'), led('HL20216', 850, 248, 'Main gas valves energized (7HL20216)'), led('HL20212', 850, 266, 'Main flame detected'), ...dn(700, 240, 160),
  stp('HL20186', 560, 120, 270, 36, 'SYSTEM RUNNING (7HL20186)'),
  btn('HS-20177', 900, 560, 'START', 80), btn('HS-20176', 990, 560, 'STOP', 80), btn('HS-20178', 1080, 560, 'RESET', 80), val('BMS_STATE', 900, 610, 'BMS state', '', 150),
]);

/** ───────────── L3: valve-proving flow chart (HMI p.5) ───────────── */
const VPS: [string, string][] = [['closeVent', 'CLOSE VENT VALVE'], ['ventClosed', 'VENT VALVE CLOSED'], ['open2nd', 'LEAK TEST 1ST BLOCK VALVE\nOPEN 2ND BLOCK VALVE'], ['lt1a', 'LEAK TEST 1ST BLOCK VALVE\nLEAK TEST 1 PASS (3 s)'], ['lt1b', 'LEAK TEST 1ST BLOCK VALVE\nLEAK TEST 2 PASS (22 s)'],
  ['open1st', 'LEAK TEST 2ND BLOCK VALVE\nOPEN 1ST BLOCK VALVE'], ['lt2a', 'LEAK TEST 2ND BLOCK VALVE\nLEAK TEST 1 PASS (3 s)'], ['lt2b', 'LEAK TEST 2ND BLOCK VALVE\nLEAK TEST 2 PASS (22 s)']];
const proveCol = (L: 'A' | 'B', x: number): Item[] => [
  T(x + 40, 62, `LEG ${L} MAIN GAS VALVES`, 'glabel b'),
  ...VPS.flatMap(([k, l], i): Item[] => [stp(`VP_${L}_${k}`, x, 80 + i * 72, 250, 46, l), ...(i < VPS.length - 1 ? ln('an', [x + 125, 126 + i * 72, x + 125, 152 + i * 72], [], { arr: true }) : [])]),
  led(`PASS${L}`, x + 40, 80 + 8 * 72, `LEG ${L} VALVE PROVING PASSED`, 'g'),
  ai(`PZT-20118${L}`, x + 280, 190, `Proving pressure ${L}`), xv(`XV-20109${L}`, x + 300, 300, false, `1st valve ${L}`), xv(`XV-20111${L}`, x + 360, 300, false, `2nd valve ${L}`), xv(`XV-20110${L}`, x + 420, 300, false, `Vent valve ${L}`),
];
export const bmsProve = BMSL3('BMS-PROVE', 'BMS VALVE PROVING', 'valve proving sequence flow chart', [
  ...proveCol('A', 40), ...proveCol('B', 640),
  val('SEL_LEG', 480, 40, 'Selected leg', '', 120), led('HL20276', 700, 38, 'VALVE PROVING FAILED (7HL20276)', 'r'),
], 840);

/** ───────────── L3: BMS-alarmen (alarmtabel in src/ui/screens/activatorDisplays.ts) ───────────── */
export const bmsAlm = BMSL3('BMS-ALM', 'BMS ALARMS', 'alarms and first-out', [
  val('BMS_STATE', 40, 70, 'BMS state', '', 150), val('FIRST_OUT', 260, 70, 'First out', '', 420), btn('HS-20178', 720, 66, 'RESET', 90), led('HL20217', 40, 110, 'System healthy'), led('HL20186', 200, 110, 'System running'),
]);

export const ACT_SKETCHES: Sketch[] = [catActScreen, seq2001, bmsMain, bmsGas, bmsIlk, bmsStart, bmsProve, bmsAlm];
void [HX, PU, pic];
