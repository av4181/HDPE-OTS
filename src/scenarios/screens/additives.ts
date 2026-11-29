import { PT, P, port, V, T, Z, XS as xs, ai, pic, xv, mot, sel, cv, type Item, type Sketch } from '../sketch';

/** Resin Additives: PE-poeder uit de degasser naar V-6001, vier additief-feeders V-6002A-D, 4 weigh-hoppers en de extruder feed screw M-6001. Dia 9. */
function feeder(L: 'A' | 'B' | 'C' | 'D', x: number, n: number): Item[] {
  const q = (p: string, i: number) => `${p}-60${n}${String(i).padStart(2, '0')}`;
  return [
    V(x + 20, 255, 60, 60, `X-6002${L}`, 'hop'), V(x + 60, 245, 20, 45, `S-6004${L}`, 'tank'), xs(x + 118, 228, `K-6005${L}`), mot(`HS-60${n}47`, x + 60, 215, `K-6005${L} fan`),
    ai(q('PDI', 43), x + 5, 210), ai(`TTE-60${n}00${L}`, x - 40, 275, 'Time to empty'), ai(q('LB', 40), x - 30, 325, `Level ${L}`),
    xv(q('UZV', 61), x + 5, 345), mot(q('HS', 32), x + 85, 310), 
    V(x + 20, 395, 55, 60, `V-6008${L}`, 'hop'), ai(q('WI', 40), x + 90, 395), ai(`TTE-60${n}01${L}`, x - 40, 395, 'Time to empty'),
    xv(q('KSV', 43), x - 10, 450), ai(q('PDI', 42), x + 75, 450),
    pic(`FFC-60${n}${n === 1 ? '40' : n === 2 ? '50' : n === 3 ? '60' : '70'}`, x - 20, 505, `Additive flow ${L}`),
    ai(q('WI', 4 + n), x - 10, 548), ai(q('FI', 40), x + 85, 548), xv(q('KSV', 42), x + 75, 595),
    P(x + 50, 285, x + 50, 395), P(x + 50, 455, x + 50, 520), P(x + 50, 540, x + 50, 600), PT(x + 50, 600, x + 50, 690),
    P(x + 50, 520, x + 50, 595), T(x + 60, 640, 'Floor', 'glabel dim'),
  ];
}
export const additivesScreen: Sketch = {
  id: 'ADDIT', nav: 'RESIN ADDITIVES', title: 'Resin additives – powder feed silo 1-V-6001 and additive feeders', unit: 'ADDIT', w: 1218, h: 735,
  items: [
    Z(415, 66, 575, 135, 'Feeder'), 
    T(500, 80, 'V-6002A', 'glabel b'), T(620, 80, 'V-6002B', 'glabel b'), T(740, 80, 'V-6002C', 'glabel b'), T(860, 80, 'V-6002D', 'glabel b'),
    sel('HS-60241', 480, 90, 'V-6002A start/stop'), sel('HS-60251', 600, 90, 'V-6002B start/stop'), sel('HS-60261', 720, 90, 'V-6002C start/stop'), sel('HS-60271', 840, 90, 'V-6002D start/stop'),
    T(430, 112, 'Start/Stop', 'glabel dim'), T(430, 136, 'Mode · Emptying · Refill · Additive: operate via the faceplate pull-down list', 'glabel dim'),
    xs(290, 108, 'K-6007'), V(250, 125, 70, 35, 'X-6010', 'box'), ai('PDI-60085', 190, 120),
    port(3, 300, 'NL', 'r'), pic('FIC-60001', 5, 215), cv('FIC-60001', 45, 280, 'FCV-60001'), pic('PIC-60016', 5, 195), ai('PCV-60016A', 5, 190),
    V(125, 320, 80, 160, '1-V-6001', 'hop'), V(172, 295, 25, 30, '1-S-6002', 'tank'), port(3, 390, 'Q-4004 Granular Resin', 'r'),
    port(3, 440, 'NL', 'r'), pic('FIC-60007', 5, 440), cv('FIC-60007', 45, 460, 'FCV-60007'), ai('QI-60010', 190, 355, 'O2'), ai('TTE-60000', 120, 385), ai('WI-60001', 170, 450),
    xv('UZV-60141', 135, 490), sel('HS-60021', 60, 535), ai('SI-60021', 50, 565), pic('FIC-60160', 5, 605), pic('SC-60011', 115, 725), mot('HS-60011', 240, 690), T(10, 668, 'Startup flow control: Mode', 'glabel dim'),
    ...feeder('A', 310, 1), ...feeder('B', 560, 2), ...feeder('C', 805, 3), ...feeder('D', 1050, 4),
    V(290, 690, 870, 45, 'M-6001   Extruder Feed Screw', 'box'), port(1185, 750, 'Extruder Feed V-6020', 'l'),
    PT(163, 480, 163, 570, 163, 690), PT(1140, 735, 1140, 760, 1185, 760),
  ],
};
