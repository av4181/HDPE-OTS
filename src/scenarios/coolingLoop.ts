/**
 * Reactorkoelsysteem (04.03 Reactor cooling system / Innovene S TMG rev2):
 *
 *   V-3002 → P-3004A/B (ÉÉN pomp voor beide reactoren, één stand-by) → per reactor splitsing:
 *       koelerkant (TZV, via plaatkoelers E-3002A/B)  +  bypass (FZV)  → gemengde aanvoer naar de mantel
 *   mantel → hot return → terug naar de pomp.
 *
 * Regeling per reactor (enkel de koelmiddelkant van de reactor wordt geregeld):
 *   TIC-30120 (reactor T)  →(cascade, SP)→  TIC-30227 (koude koelmiddeltemperatuur = aanvoer mantel)  →  TZV-30227 (klep naar de koeler)
 *   FIC-30224 (totale koelmiddelflow door de mantel)  → OP = TZV + FZV;  FZV (bypass) = OP(FIC) − OP(TIC)   ("both OP together ≥ 50 %")
 * De secundaire kant van de plaatkoelers (koeltoren, E-3002 koud) is voorlopig een constante koelwaterstroom (CWS 30 °C).
 * Opstartverwarming: E-3003 met LS-stoom (XV-30221), vergrendeling I-3006-O sluit de stoom bij hoge koelmiddeltemperatuur.
 */
import { AnalogInput } from '../dcs/ai';
import { Pid } from '../dcs/pid';
import type { Plant } from '../dcs/plant';
import type { DiscreteDevice } from '../dcs/discrete';
import { CPV, type ReactorProcess } from './reactorProcess';
import { VALVE_CFG } from './dcCfg';
import { DiscreteDevice as DD } from '../dcs/discrete';

const F_MAX = 2000; // m³/h per reactor bij 100 % totaal OP (FZV + TZV)
const PUMP_TOTAL = 2800; // m³/h nominale pompcapaciteit P-3004
const CW_FLOW = 1100; // m³/h constant koelwater (koeltoren)
const STEAM_KW = 6000; // kW E-3003 bij volle stoom
export const T_CW = 30;

const eNtu = (ntu: number, cr: number): number => (Math.abs(1 - cr) < 1e-6 ? ntu / (1 + ntu) : (1 - Math.exp(-ntu * (1 - cr))) / (1 - cr * Math.exp(-ntu * (1 - cr))));
const ntuOf = (e: number, cr: number): number => (Math.abs(1 - cr) < 1e-6 ? e / (1 - e) : Math.log((1 - e * cr) / (1 - e)) / (1 - cr));

export class CoolingLoop {
  // instructeur
  restrict: [number, number] = [0, 0]; // TZV-beperking per reactor (WMr_restrict_valves_to_plate_coolers)
  strainer = 0; // 0..1 pompzuigzeef verstopt
  foul = 0; // 0..1 plaatkoelers
  cwFlow = CW_FLOW; // m³/h koelwater (koeltoren)
  tcw = T_CW;
  // toestand
  Ts: [number, number];
  Tr: [number, number];
  F: [number, number] = [0, 0];
  x: [number, number] = [0, 0];
  Tco: number;
  Tmix: number;
  qCooler = 0;
  steamKw = 0;
  tAvg: number;
  readonly sum0: [number, number];
  readonly a0: [number, number];
  private uaC: number;

  constructor(rx: [ReactorProcess, ReactorProcess]) {
    this.Ts = [rx[0].cfg.ts0, rx[1].cfg.ts0];
    this.Tr = [rx[0].Tr, rx[1].Tr];
    const tco0 = T_CW + 15;
    const x0 = [0, 1].map((i) => (this.Tr[i] - this.Ts[i]) / (this.Tr[i] - tco0));
    const fl = [rx[0].cfg.fj0, rx[1].cfg.fj0];
    this.F = [fl[0], fl[1]];
    this.x = [x0[0], x0[1]];
    this.sum0 = [(fl[0] / F_MAX) * 100, (fl[1] / F_MAX) * 100];
    this.a0 = [x0[0] * this.sum0[0], x0[1] * this.sum0[1]];
    const fc = fl[0] * x0[0] + fl[1] * x0[1];
    this.Tmix = (fl[0] * x0[0] * this.Tr[0] + fl[1] * x0[1] * this.Tr[1]) / fc;
    this.Tco = tco0;
    const ch = fc * CPV, ccw = this.cwFlow * CPV, cmin = Math.min(ch, ccw), cmax = Math.max(ch, ccw);
    const eps0 = ((this.Tmix - tco0) * ch) / (cmin * (this.Tmix - T_CW));
    this.uaC = ntuOf(eps0, cmin / cmax) * cmin;
    this.qCooler = fc * CPV * (this.Tmix - tco0);
    this.tAvg = (this.Ts[0] + this.Tr[0] + this.Ts[1] + this.Tr[1]) / 4;
  }

  /** koelwater-retour (koeltoren) */
  get cwr(): number { return this.tcw + this.qCooler / Math.max(1, this.cwFlow * CPV); }
  get strainerDp(): number { return 0.15 * (1 + 8 * this.strainer * this.strainer); }

  /** één tijdstap: opening TZV (a) en totaal OP (sum) in %, pomp aan/uit, stoomklep 0..1 */
  step(dt: number, u: { a: [number, number]; sum: [number, number]; pump: boolean; steam: number }): void {
    const cap = u.pump ? PUMP_TOTAL * (1 - 0.5 * this.strainer) : 0;
    const aEff = [0, 1].map((i) => (u.a[i] * (1 - this.restrict[i])));
    const bypass = [0, 1].map((i) => Math.max(0, u.sum[i] - u.a[i]));
    const sEff = [0, 1].map((i) => aEff[i] + bypass[i]);
    let req = [0, 1].map((i) => (F_MAX * sEff[i]) / 100);
    const tot = req[0] + req[1];
    if (tot > cap) req = req.map((r) => (tot > 0 ? (r * cap) / tot : 0));
    const kf = 1 - Math.exp(-dt / 5);
    for (const i of [0, 1] as const) {
      this.F[i] += (req[i] - this.F[i]) * kf;
      this.x[i] = sEff[i] > 0.01 ? aEff[i] / sEff[i] : 0;
    }
    // koeler (hot side = koelmiddel dat door de koeler gaat; cold side = koeltoren, constant)
    const fcs = [this.F[0] * this.x[0], this.F[1] * this.x[1]];
    const fc = fcs[0] + fcs[1];
    this.Tmix = fc > 1 ? (fcs[0] * this.Tr[0] + fcs[1] * this.Tr[1]) / fc : (this.Tr[0] + this.Tr[1]) / 2;
    const ch = Math.max(1e-3, fc * CPV), ccw = this.cwFlow * CPV, cmin = Math.min(ch, ccw), cmax = Math.max(ch, ccw);
    const eps = eNtu((this.uaC * (1 - 0.5 * this.foul)) / cmin, cmin / cmax);
    const tcoSs = this.Tmix - (eps * cmin * (this.Tmix - this.tcw)) / ch;
    this.Tco += (tcoSs - this.Tco) * (1 - Math.exp(-dt / 15));
    this.qCooler = fc * CPV * (this.Tmix - this.Tco);
    // opstartverwarmer E-3003 (stoom) verwarmt de totale stroom
    this.steamKw += (u.steam * STEAM_KW - this.steamKw) * (1 - Math.exp(-dt / 20));
    const ftot = this.F[0] + this.F[1];
    const dTh = ftot > 1 ? this.steamKw / (ftot * CPV) : 0;
    const kt = 1 - Math.exp(-dt / 20);
    for (const i of [0, 1] as const) {
      const ss = this.x[i] * this.Tco + (1 - this.x[i]) * this.Tr[i] + dTh;
      this.Ts[i] += (ss - this.Ts[i]) * kt;
    }
    this.tAvg = (this.Ts[0] + this.Tr[0] + this.Ts[1] + this.Tr[1]) / 4;
  }
  /** na de reactor-update: retourtemperaturen overnemen */
  absorb(rx: [ReactorProcess, ReactorProcess]): void { this.Tr = [rx[0].Tr, rx[1].Tr]; }
}

export interface CoolingControl { loop: CoolingLoop; tic227: [Pid, Pid]; fic224: [Pid, Pid] }

/** Registreert instrumenten, regelaars en kleppen van het koelcircuit en koppelt de TIC-cascade. */
export function addCoolingLoop(plant: Plant, dc: Record<string, DiscreteDevice>, rx: [ReactorProcess, ReactorProcess], masters: [Pid, Pid], mods: { R: [string[], string[]]; C: string[] }): CoolingControl {
  const ctx = plant.ctx;
  const loop = new CoolingLoop(rx);
  const H = plant.historian;
  const regAi = (tag: string, m: AnalogInput) => H.register({ module: tag, path: `${tag}/AI1/OUT.CV`, label: 'PV', eu: m.eu, lo: m.lo, hi: m.hi, get: () => m.pv });
  const ai = (list: string[], unit: string, tag: string, desc: string, eu: string, lo: number, hi: number, read: () => number, lim: ConstructorParameters<typeof AnalogInput>[8] = [], dec = 1, tau = 4) => {
    const m = plant.addModule(new AnalogInput(ctx, tag, desc, unit, eu, lo, hi, read, lim, { tau, noise: (hi - lo) * 0.002, decimals: dec }));
    list.push(tag); regAi(tag, m); return m;
  };
  const tic: Pid[] = [], fic: Pid[] = [];
  ([0, 1] as const).forEach((i) => {
    const n = i + 1, nm = `R-300${n}`, u = n === 1 ? 'R3001' : 'R3002', L = mods.R[i];
    const sfx = n === 1 ? ['30224', '30227', '30121', '30122'] : ['30264', '30267', '30161', '30162'];
    const fiTag = `FI-${sfx[0]}`;
    const fi = ai(L, u, fiTag, `${nm} coolant flow through the jackets`, 'm³/h', 0, 2500, () => loop.F[i], [{ param: 'LO_ALM', limit: 900, priority: 'WARNING' }], 0, 3);
    const tsAi = ai(L, u, `TI-${sfx[2]}`, `${nm} cold coolant temperature to the jackets (supply)`, '°C', 0, 100, () => loop.Ts[i], [], 1, 4);
    ai(L, u, `TI-${sfx[3]}`, `${nm} hot coolant temperature from the jackets (return)`, '°C', 0, 100, () => loop.Tr[i], [{ param: 'HI_ALM', limit: 72, priority: 'WARNING' }], 1, 4);
    const t227 = plant.addModule(new Pid(ctx, `TIC-${sfx[1]}`, `${nm} cold coolant temperature controller (TZV-${sfx[1]}, cooler valve)`, u, '°C', 10, 90, () => ({ pv: tsAi.pv, status: tsAi.status }), [],
      { kp: 0.6, ti: 60, direct: true, deadband: 0.05 }, { sp: rx[i].cfg.ts0, out: loop.a0[i], mode: 'CAS' }));
    const f224 = plant.addModule(new Pid(ctx, `FIC-${sfx[0]}`, `${nm} total coolant flow controller (FZV-${sfx[0]}, cooler bypass)`, u, 'm³/h', 0, 2500, () => ({ pv: fi.pv, status: fi.status }), [
      { param: 'LO_ALM', limit: 900, priority: 'WARNING' },
    ], { kp: 0.3, ti: 40, direct: false, deadband: 5 }, { sp: rx[i].cfg.fj0, out: loop.sum0[i], mode: 'AUTO' }));
    // cascade: TIC reactor (primair) → SP TIC koude koelmiddeltemperatuur (secundair)
    t227.primary = masters[i]; masters[i].secondary = t227;
    tic.push(t227); fic.push(f224); L.push(t227.tag, f224.tag);
    for (const p of [t227, f224]) {
      H.register({ module: p.tag, path: `${p.tag}/PID1/PV.CV`, label: 'PV', eu: p.eu, lo: p.lo, hi: p.hi, get: () => p.pv });
      H.register({ module: p.tag, path: `${p.tag}/PID1/SP.CV`, label: 'SP', eu: p.eu, lo: p.lo, hi: p.hi, get: () => p.sp });
      H.register({ module: p.tag, path: `${p.tag}/PID1/OUT.CV`, label: 'OUT', eu: '%', lo: 0, hi: 100, get: () => p.out });
    }
  });
  // gemeenschappelijke instrumenten (E-3002A/B, strainer, E-3003)
  const C = mods.C;
  ai(C, 'COOLSYS', 'TI-30228', 'E-3002A/B cold coolant outlet temperature', '°C', 0, 100, () => loop.Tco);
  ai(C, 'COOLSYS', 'TI-30229', 'E-3002A/B hot coolant inlet temperature (mixed hot return)', '°C', 0, 100, () => loop.Tmix);
  ai(C, 'COOLSYS', 'TI-30124', 'Cooling water supply to E-3002A/B (CWS, cooling tower)', '°C', 0, 60, () => loop.tcw);
  ai(C, 'COOLSYS', 'TI-30125', 'Cooling water return from E-3002A/B (CWR)', '°C', 0, 80, () => loop.cwr);
  ai(C, 'COOLSYS', 'FI-30230', 'Cooling water flow to E-3002A/B (constant)', 'm³/h', 0, 2000, () => loop.cwFlow, [], 0);
  ai(C, 'COOLSYS', 'PDI-30225', 'P-3004A/B suction strainer differential pressure', 'bar', 0, 2, () => loop.strainerDp * ((loop.F[0] + loop.F[1]) / 2800) ** 2, [{ param: 'HI_ALM', limit: 0.5, priority: 'WARNING' }], 2);
  const steam = plant.addModule(new DD(ctx, 'XV-30221', 'E-3003 start-up heater low-pressure steam valve', 'COOLSYS', 'VALVE', VALVE_CFG, 0));
  dc['XV-30221'] = steam; C.push('XV-30221');
  // I-3006-O: stoom dicht bij hoge koelmiddeltemperatuur
  plant.onPost(() => {
    if (Math.max(loop.Tr[0], loop.Tr[1]) > 95 && steam.sp === 1) steam.casCommand(0);
  });
  return { loop, tic227: tic as [Pid, Pid], fic224: fic as [Pid, Pid] };
}
