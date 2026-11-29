/**
 * V-3002 – Reactor coolant surge tank (Reactor cooling system, ontwerp 04.03).
 *
 * Logica overgenomen uit het vroegere TANK101-scherm: vat + pomp + niveauregeling
 *   - vat met niveau (radar LI-30221) en niveauregelaar LIC-30221 → make-up control valve LV-30220 (+ blokklep XV-30220)
 *   - circulatiepompen P-3004A/B (één in bedrijf, één stand-by) met permissive/interlock op laag niveau (zoals MTR-102 in TANK101)
 * Aangevuld met wat de cooling-presentatie beschrijft:
 *   - stikstofblanket 0,5 barg (PIC-30222), PSV-30223 op 0,7 barg
 *   - V-3002 compenseert de thermische uitzetting van het gedemineraliseerde koelwater (≈ 60 m³ in de lus)
 *   - I-3007-O: make-up start/stopt op niveau laag/hoog
 * Instructeur: lekkage in de lus, verlies van gepolijst water, N2-verlies.
 */
import { AnalogInput } from '../dcs/ai';
import { DiscreteDevice } from '../dcs/discrete';
import { Pid } from '../dcs/pid';
import type { Plant } from '../dcs/plant';
import { MOTOR_CFG, VALVE_CFG } from './dcCfg';
import type { ReactorProcess } from './reactorProcess';

export const UNIT_COOLSYS = 'COOLSYS';
const TANK_M3 = 30; // nuttig volume 0–100 %
const LOOP_M3 = 60; // watervolume in koelcircuit
const BETA = 5e-4; // 1/K thermische uitzetting
const MAKEUP_MAX = 20; // m³/h bij LV-30220 100 %
const T_NOM = 62.5;

export class SurgeTankProcess {
  inv = 15; // m³ water in V-3002 bij T_NOM
  level = 50; // %
  p = 0.5; // barg
  tAvg = T_NOM;
  psvLifting = false;
  makeupFlow = 0;
  // instructeur
  leak = 0; // m³/h verlies uit de lus
  waterSupply = 1; // 0..1 beschikbaarheid gepolijst water
  n2Loss = 0; // 0..1 N2-voorziening verloren
  i3007 = true; // interlock I-3007-O actief
  lvStuckOpen = false; // LV-30220 klemt vol open (regelaar kan niet meer sluiten)

  update(dt: number, u: { valve: number; n2Out: number; tAvg: number }): void {
    this.tAvg = u.tAvg;
    this.makeupFlow = MAKEUP_MAX * Math.max(0, Math.min(1, u.valve)) * this.waterSupply * (this.level >= 100 ? 0 : 1);
    const losses = 0.2 + this.leak; // 0,2 m³/h pakkingen / purges
    this.inv = Math.max(0, this.inv + ((this.makeupFlow - losses) * dt) / 3600);
    const expansion = LOOP_M3 * BETA * (u.tAvg - T_NOM);
    this.level = Math.max(0, Math.min(100, ((this.inv + expansion) / TANK_M3) * 100));
    const n2 = u.n2Out / 100 * (1 - this.n2Loss);
    const target = n2 * 1.0 + (this.level - 50) * 0.002 - this.n2Loss * 0.4 * (1 - n2);
    this.p += (target - this.p) * (1 - Math.exp(-dt / 20));
    this.psvLifting = this.p > 0.7;
    if (this.psvLifting) this.p = 0.7;
    this.p = Math.max(0, this.p);
  }
}

export interface CoolingSystem {
  process: SurgeTankProcess;
  lic: Pid;
  pic: Pid;
  li: AnalogInput;
}

export function addSurgeTank(plant: Plant, dc: Record<string, DiscreteDevice>, rx: [ReactorProcess, ReactorProcess]): CoolingSystem {
  const ctx = plant.ctx;
  const U = UNIT_COOLSYS;
  const proc = new SurgeTankProcess();
  const mods: string[] = [];
  const add = <T extends { tag: string }>(m: T): T => { plant.addModule(m as never); mods.push(m.tag); return m; };

  const li = add(new AnalogInput(ctx, 'LI-30221', 'V-3002 surge tank level (radar)', U, '%', 0, 100, () => proc.level, [
    { param: 'HI_HI_ALM', limit: 90, priority: 'CRITICAL' },
    { param: 'HI_ALM', limit: 75, priority: 'WARNING' },
    { param: 'LO_ALM', limit: 30, priority: 'WARNING' },
    { param: 'LO_LO_ALM', limit: 15, priority: 'CRITICAL' },
  ], { tau: 3, noise: 0.15, deadband: 1, decimals: 1 }));
  add(new AnalogInput(ctx, 'TI-30223', 'V-3002 coolant temperature', U, '°C', 0, 120, () => proc.tAvg, [], { tau: 5, noise: 0.1, decimals: 1 }));
  add(new AnalogInput(ctx, 'FI-30220', 'V-3002 polished water make-up flow', U, 'm³/h', 0, 25, () => proc.makeupFlow, [], { tau: 2, noise: 0.05, decimals: 1 }));
  add(new AnalogInput(ctx, 'PI-30224', 'P-3004A/B discharge pressure', U, 'barg', 0, 10, () => (dc['P-3004A']?.pv === 1 || dc['P-3004B']?.pv === 1 ? 4.2 + (proc.p - 0.5) : proc.p), [
    { param: 'LO_ALM', limit: 3, priority: 'WARNING', },
  ], { tau: 3, noise: 0.01, decimals: 2 }));
  const pic = add(new Pid(ctx, 'PIC-30222', 'V-3002 nitrogen blanket pressure controller', U, 'barg', 0, 1, () => ({ pv: proc.p, status: 'GOOD' }), [
    { param: 'HI_ALM', limit: 0.6, priority: 'WARNING' },
    { param: 'LO_ALM', limit: 0.35, priority: 'WARNING' },
  ], { kp: 80, ti: 40, direct: false, deadband: 0.002 }, { sp: 0.5, out: 50, mode: 'AUTO' }));
  const lic = add(new Pid(ctx, 'LIC-30221', 'V-3002 level controller (make-up valve LV-30220)', U, '%', 0, 100, () => ({ pv: li.pv, status: li.status }), [], { kp: 2, ti: 300, direct: false, deadband: 0.5 }, { sp: 50, out: 1, mode: 'AUTO' }));

  const mk = (tag: string, desc: string, kind: 'VALVE' | 'MOTOR', init: 0 | 1) => {
    dc[tag] = add(new DiscreteDevice(ctx, tag, desc, U, kind, kind === 'VALVE' ? VALVE_CFG : MOTOR_CFG, init));
    return dc[tag];
  };
  const xv = mk('XV-30220', 'V-3002 polished water make-up block valve', 'VALVE', 1);
  mk('XV-30221', 'V-3002 nitrogen supply valve', 'VALVE', 1);
  const pa = mk('P-3004A', 'Reactor coolant circulation pump P-3004A', 'MOTOR', 1);
  const pb = mk('P-3004B', 'Reactor coolant circulation pump P-3004B (stand-by)', 'MOTOR', 0);

  // permissive/interlock zoals MTR-102 in TANK101: geen pompstart / trip bij laag niveau (hysterese 15 → 20 %)
  let lowHold = false;
  for (const p of [pa, pb]) {
    p.conditions = [{
      id: 'V3002_LEVEL_LOW', text: 'V-3002 level below 15 % (pump would run dry)', bypassed: false,
      blocking: () => { if (li.pv < 15) lowHold = true; else if (li.pv >= 20) lowHold = false; return lowHold; },
    }];
  }

  // controlevolgorde (vóór modules): proces aansturen; I-3007-O na modules
  plant.onPre((dt) => {
    const valve = (proc.lvStuckOpen ? 1 : lic.out / 100) * (xv.position ?? 0);
    const tAvg = (rx[0].Tloop + rx[1].Tloop) / 2 + 0; // lus-gemiddelde
    proc.update(dt, { valve, n2Out: pic.out * (dc['XV-30221'].position ?? 0), tAvg });
  });
  plant.onPost(() => {
    if (!proc.i3007) return;
    if (li.pv < 30 && xv.sp !== 1) xv.casCommand(1); // I-3007-O: make-up start op laag niveau
    else if (li.pv > 70 && xv.sp !== 0) xv.casCommand(0); // en stop op hoog niveau
  });

  const H = plant.historian;
  H.register({ module: 'LI-30221', path: 'LI-30221/AI1/OUT.CV', label: 'PV', eu: '%', lo: 0, hi: 100, get: () => li.pv });
  for (const p of [lic, pic]) {
    H.register({ module: p.tag, path: `${p.tag}/PID1/PV.CV`, label: 'PV', eu: p.eu, lo: p.lo, hi: p.hi, get: () => p.pv });
    H.register({ module: p.tag, path: `${p.tag}/PID1/SP.CV`, label: 'SP', eu: p.eu, lo: p.lo, hi: p.hi, get: () => p.sp });
    H.register({ module: p.tag, path: `${p.tag}/PID1/OUT.CV`, label: 'OUT', eu: '%', lo: 0, hi: 100, get: () => p.out });
  }
  plant.units.push({ tag: U, description: 'Reactor coolant system (surge tank V-3002, pumps P-3004A/B)', area: ctx.area, modules: mods });
  return { process: proc, lic, pic, li };
}
