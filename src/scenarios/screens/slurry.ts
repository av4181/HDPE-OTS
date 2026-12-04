import { port, V, HX, T, ai, pic, sel, type Item, type Sketch } from '../sketch';
import { ln, pump, shiftY } from '../flow';

/** één hydrocyclone-straat (PFD 303): reactor-uitgang → hydrocycloon S-3001 → slurryverwarmer E-3001 → V-4001 */
function strip(S: 'A' | 'B', ox: number, rx: 'REACT1' | 'REACT2', rn: string, back: string): Item[] {
  const a = S === 'A' ? 1 : 2, f = S === 'A';
  const t = (id: string): string => id.replace('#', String(a));
  const o = (x: number) => x + ox;
  return [
    port(o(4), 74, `Slurry from ${rn} (PFD 303)`, 'r', rx), ...ln('hc', [o(38), 82, o(200), 82, o(200), 130], [], { arr: true }),
    ai(`QI-30${a}81`, o(30), 104, 'Feed solids'), ai(`PI-30${a}81`, o(30), 134, 'Feed pressure'), ai(`PDI-30${a}81`, o(30), 164, 'Cyclone ΔP'), ai(`FI-30${a}83`, o(236), 86, 'Feed flow'),
    ai(`PI-30${a}82`, o(236), 112, 'Pump suction'), ai(`PI-30${a}83`, o(455), 205, 'Pump discharge'), ai(`QI-30${a}84`, o(455), 175, 'Overflow solids'),
    ai(`QI-30${a}83`, o(380), 235, 'Underflow solids'), ai(`FI-30${a}82`, o(380), 262, 'Underflow flow'),
    V(o(176), 130, 48, 80, `S-3001${S}`, 'hop'),
    // overloop (heldere solvent) via pomp P-3003 + regelklep terug naar de reactor
    ...ln('sol', [o(224), 148, o(450), 148], [{ tag: `FIC-30${a}81`, cv: `FIC-30${a}81`, l: `FCV-30${a}81`, x: o(390), y: 148 }], { arr: true }), ...pump(o(290), 148, `P-3003${S}`, `HS-30${a}43`),
    port(o(452), 140, back, 'r', 'REACT2'),
    pic(`SIC-30${a}43`, o(330), 175), pic(`FIC-30${a}81`, o(340), 68),
    // onderloop (geconcentreerde slurry): PCV, spoeling, verwarmer
    ...ln('hc', [o(200), 210, o(200), 345], [{ tag: `HIC-30175${S}`, cv: `HIC-30175${S}`, l: `PCV-30175${S}`, x: o(200), y: 245 }]), pic(`HIC-30175${S}`, o(260), 218),
    port(o(4), 277, 'Flush (SLV)', 'r'), ...ln('sol', [o(38), 285, o(200), 285], [{ tag: `FIC-30${f ? 202 : 212}`, cv: `FIC-30${f ? 202 : 212}`, l: `FCV-30${f ? 202 : 212}`, x: o(110), y: 285 }], { arr: true }),
    pic(`FIC-30${f ? 202 : 212}`, o(60), 190, 'Flush flow'), ai(`PI-30${f ? 201 : 211}`, o(215), 295),
    port(o(4), 322, 'Slurry bypass from R-3002', 'r', 'REACT2'), ...ln('hc', [o(38), 330, o(200), 330], [], { arr: true }),
    HX(o(200), 362, `E-3001${S}`),
    ...ln('ste', [o(38), 362, o(184), 362], [{ tag: `TIC-40${f ? 202 : 212}`, cv: `TIC-40${f ? 202 : 212}`, l: `TCV-40${f ? 202 : 212}`, x: o(120), y: 362 }], { arr: true }), port(o(4), 354, 'VLS from J-3001', 'r'),
    pic(`TIC-40${f ? 202 : 212}`, o(4), 385, 'Heat exchanger temperature'),
    ...ln('pw', [o(216), 362, o(300), 362], [], { arr: true }), port(o(304), 354, 'LSC (condensate)', 'r'),
    // PFD 303: heater-uitgang (E3001AOUT/BOUT, TC op de stoomklep) gaat rechtstreeks naar V-4001
    ...ln('hc', [o(200), 378, o(200), 540, o(470), 540, o(470), 600], [{ tag: `TIC-40${f ? 203 : 213}`, x: o(200), y: 450 }], { arr: true }), ai(`TI-30${a}95`, o(230), 470, 'Heater outlet temperature'),
    port(o(436), 606, 'To HP separator V-4001', 'r', 'SAS'),
  ];
}
export const slurryScreen: Sketch = {
  id: 'SLURRY', nav: 'HYDROCYCLONES', title: 'Hydrocyclones S-3001A/B, slurry heaters E-3001A/B and steam desuperheater J-3001', unit: 'SLURRY', w: 1130, h: 810, level: 2, parent: 'OVERVIEW',
  items: shiftY([...strip('A', 10, 'REACT2', 'R-3002', 'Recycle to R-3002'), ...strip('B', 570, 'REACT2', 'R-3002', 'Recycle to R-3002'),
    V(560, 690, 130, 40, 'J-3001 desuperheater', 'box'), ...ln('ste', [480, 700, 560, 700], [], { arr: true }), port(446, 692, 'LS (low pressure steam)', 'r'),
    ...ln('pw', [625, 800, 625, 730], [], { arr: true }), port(591, 806, 'DMW (desuperheating water)', 'r'), ...ln('ste', [690, 710, 790, 710], [], { arr: true }), port(796, 702, 'VLS to E-3001A/B (steam lines)', 'r'),
    T(300, 642, 'Heater selection', 'glabel dim'), sel('HS-30176', 300, 650, 'E-3001A/B selection'), pic('FDIC-30202', 560, 655, 'Flush flow differential')], 30),
};
