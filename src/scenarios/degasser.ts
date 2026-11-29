import type { DiscreteCfg, DiscreteDevice } from '../dcs/discrete';
import type { Plant } from '../dcs/plant';
import type { Priority } from '../dcs/types';
import { LockHopper, TwoPhaseVessel, gasFlow, type GasSpec } from '../model';
import { FAST_VALVE_CFG } from './dcCfg';
import type { ReactorProcess } from './reactorProcess';
import { SasSequence, type SasIO } from './sasSequence';

/**
 * Degassing: HP-separator V-4001 → twee lock-hoppers S-44001A/B (SAS) → degasser V-4003.
 * Modellen (src/model): TwoPhaseVessel (V-4001, V-4003), LockHopper (SAS), gasFlow (kleppen).
 * Klepmapping (SAS-sequentie rev B → tags van dit scherm):
 *   XV-E pressurisation = UZV-40101A / UZV-40104B     XV-A top fill  = UZV-40102A / UZV-40105A
 *   XV-M cross/depress. = UZV-40103A / UZV-40106B     XV-B outlet    = KSV-40111  / KSV-40112
 *   XV-K isolation      = UZV-40107A / UZV-40107B     XV-J equalis.  = UZV-40108 (gedeeld)
 *   PT SAS pressure     = PIT-40101A / PIT-40101B     PT HP sep.     = PI-40004      PT degasser = PIT-40068
 */
export const SAS_TAGS = {
  A: { top: 'UZV-40102A', pres: 'UZV-40101A', dep: 'UZV-40103A', eq: 'UZV-40108', bot: 'KSV-40111', iso: 'UZV-40107A', p: 'PIT-40101A' },
  B: { top: 'UZV-40105A', pres: 'UZV-40104B', dep: 'UZV-40106B', eq: 'UZV-40108', bot: 'KSV-40112', iso: 'UZV-40107B', p: 'PIT-40101B' },
} as const;
const FAST = new Set<string>([...Object.values(SAS_TAGS.A), ...Object.values(SAS_TAGS.B)].filter((t) => !t.startsWith('PIT')));
export const degasValveCfg = (tag: string): DiscreteCfg | undefined => (FAST.has(tag) ? FAST_VALVE_CFG : undefined);

const GAS: GasSpec = { mw: 55, T: 353 };
const P_HPSR = 12, P_HPREC = 2.0, P_LP = 0.05; // barg: HPSR-aanvoer, HP-recovery, LP-recovery
const AV = { top: 0.008, pres: 0.0006, eq: 0.004, dep: 0.0005, bot: 0.01 }; // m²
const FLASH = 2.0; // kg gas per kg poeder dat de HP-separator binnenkomt
const VOL_PCT = 0.10; // kg vluchtigen per kg poeder (isobutaan/hexeen op het poeder)
const KDEG = 16; // kg/s: poederuitvoer bij 100 % LCV-40005
const P_ILK_B = 7.5; // barg: SAS-druk waarboven de bodemklep geblokkeerd is (I-4017)
export const P_HH_DEG = 1.2, P_HI_DEG = 0.6; // barg

export class DegasProcess {
  readonly hp = new TwoPhaseVessel({ vol: 12, rhoBulk: 450, gas: GAS, p0: 9.0, powder0: 0.4 * 12 * 450 });
  readonly deg = new TwoPhaseVessel({ vol: 70, rhoBulk: 450, gas: GAS, p0: 0.35, powder0: 0.5 * 70 * 450, volatiles0: 6, tauFlash: 12 });
  readonly hop = { A: new LockHopper(), B: new LockHopper() };
  n2 = 300; // kg/h N2-sweep
  prodKgS = 6.6;
  /** diagnose */
  gasOut15 = 0; gasOut68 = 0; powderOut = 0;
  private av15: number;
  private av68: number;
  private n2s = 300;
  constructor(private plant: Plant, private prod: () => number) {
    this.av15 = (this.prodKgS * FLASH) / (0.5 * gasFlow(1, 1, 9.0, P_HPREC, GAS));
    this.av68 = 0.8 / (0.4 * gasFlow(1, 1, 0.35, P_LP, GAS));
  }
  private dc(t: string): DiscreteDevice { return this.plant.dc(t); }
  private pos(t: string): number { return this.dc(t).position; }

  update(dt: number): void {
    this.prodKgS = this.prod();
    const { hp, deg, hop } = this;
    const out15 = this.plant.pid('PIC-40015').out / 100, out68 = this.plant.pid('PIC-40068').out / 100, lic = this.plant.pid('LIC-40020').out / 100;
    this.n2s += (this.plant.pid('FIC-40026').out / 100 * 600 - this.n2s) * (1 - Math.exp(-dt / 3));
    this.n2 = this.n2s;
    const strip = (1.35 / (deg.p + 1.013)) ** 2 * (0.6 + 0.4 * this.n2 / 300);
    const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
    const sas = (['A', 'B'] as const).map((k) => {
      const t = SAS_TAGS[k];
      return { k, hop: hop[k], top: this.pos(t.top), pres: this.pos(t.pres), dep: this.pos(t.dep), bot: Math.min(this.pos(t.bot), this.pos(t.iso)), eq: this.pos(t.eq) };
    });
    // poeder- en vluchtigenstromen over deze tick (kg), gas per substap
    let w15 = 0, w68 = 0;
    for (let i = 0; i < n; i++) {
      let hpGas = this.prodKgS * FLASH;
      const w15i = gasFlow(this.av15, out15, hp.p, P_HPREC, GAS); w15 += w15i;
      hpGas -= w15i;
      let degGas = (this.n2s / 3600);
      const hopGas = [0, 0];
      sas.forEach((s, j) => {
        const hh = s.hop, ph = hh.p;
        const wTop = gasFlow(AV.top, Math.max(s.top, hh.leakTop), hp.p, ph, GAS); // HP → hopper
        const wPres = gasFlow(AV.pres, s.pres, P_HPSR, ph, GAS);
        const wDep = gasFlow(AV.dep, s.dep, ph, deg.p, GAS); // hopper → degasser
        const wBot = gasFlow(AV.bot, Math.max(s.bot, hh.leakBot * Math.min(1, this.pos(SAS_TAGS[s.k].iso) * 1.0 + 0.0)), ph, deg.p, GAS);
        hpGas -= wTop;
        hopGas[j] += wTop + wPres - wDep - wBot;
        degGas += wDep + wBot;
        // poeder
        const fill = Math.min(hp.powder / h, hh.v.freeCap / h, hh.fillRate(s.top, hp.level));
        if (fill > 0) { hp.removePowder(fill * h); hh.v.addPowder(fill * h, fill * h * VOL_PCT); }
        const bo = Math.min(hh.v.powder / h, hh.emptyRate(s.bot));
        if (bo > 0) { const vf = hh.v.volatiles / Math.max(1, hh.v.powder); const m = hh.v.removePowder(bo * h); deg.addPowder(m, m * vf); this.powderOut += m; }
      });
      // gasuitwisseling tussen de hoppers via J (A → B)
      const wJ = gasFlow(AV.eq, sas[0].eq, hop.A.p, hop.B.p, GAS);
      hopGas[0] -= wJ; hopGas[1] += wJ;
      // PCV-40068 naar LP-recovery
      const w68i = gasFlow(this.av68, out68, deg.p, P_LP, GAS); w68 += w68i; degGas -= w68i;
      // LCV-40005: poederuitvoer
      deg.removePowder(KDEG * lic * h);
      hp.addPowder(this.prodKgS * h);
      hp.step(h, hpGas);
      deg.step(h, degGas, strip);
      hop.A.v.step(h, hopGas[0]);
      hop.B.v.step(h, hopGas[1]);
    }
    this.ppm += (this.ppmRaw - this.ppm) * (1 - Math.exp(-dt / 240));
    this.gasOut15 = w15 / n; this.gasOut68 = w68 / n;
    this.alarms();
  }

  /** gefilterde (analyser-)waarde: residuele koolwaterstoffen in het poeder (ppm); τ = 240 s */
  ppm = 300;
  get ppmRaw(): number { return this.deg.volFrac * 1e6; }
  get degLevelPct(): number { return this.deg.level * 100; }
  get hpLevelPct(): number { return this.hp.level * 100; }

  private defs = new Map<string, import('../dcs/types').AlarmDef>();
  private al(tag: string, param: string, pr: Priority, on: boolean, msg: string, v: number): void {
    const key = `${tag}/${param}`;
    let d = this.defs.get(key);
    if (!d) {
      const m = this.plant.mod(tag)!;
      d = { module: tag, param, description: m.description, unit: m.unit, area: this.plant.ctx.area, node: this.plant.ctx.node, type: 'PROCESS', priority: pr };
      this.defs.set(key, d);
    }
    this.plant.alarms.set(d, on, msg, v);
  }
  private alarms(): void {
    this.al('PIT-40068', 'HI_ALM', 'WARNING', this.deg.p > P_HI_DEG, 'Degasser pressure high', this.deg.p);
    this.al('PIT-40068', 'HIHI_ALM', 'CRITICAL', this.deg.p > P_HH_DEG, 'Degasser pressure high-high', this.deg.p);
    this.al('LB-40021', 'HI_ALM', 'WARNING', this.degLevelPct > 80, 'Degasser level high', this.degLevelPct);
    this.al('LB-40021', 'HIHI_ALM', 'CRITICAL', this.degLevelPct > 90, 'Degasser overfill (XAPE-BA1)', this.degLevelPct);
    this.al('LI-40001', 'HI_ALM', 'WARNING', this.hpLevelPct > 75, 'HP separator level high', this.hpLevelPct);
    this.al('PI-40004', 'HI_ALM', 'WARNING', this.hp.p > 11.5, 'HP separator pressure high', this.hp.p);
    this.al('QI-40030', 'HI_ALM', 'WARNING', this.ppm > 800, 'Residual hydrocarbons in resin high', this.ppm);
  }
}

export interface Degasser { proc: DegasProcess; seq: { A: SasSequence; B: SasSequence }; startAll(): void; stopAll(): void }

export function addDegasser(plant: Plant, rx: [ReactorProcess, ReactorProcess]): Degasser {
  const proc = new DegasProcess(plant, () => Math.max(0.5, ((rx[0].rp + rx[1].rp) * 1000) / 3600));
  const { hp, deg, hop } = proc;
  const ai = (tag: string, f: () => number) => { plant.ai(tag).read = f; };
  ai('PI-40004', () => hp.p); ai('PIT-40068', () => deg.p); ai('PIT-40101A', () => hop.A.p); ai('PIT-40101B', () => hop.B.p);
  ai('LI-40111A', () => hop.A.fillPct); ai('LI-40111B', () => hop.B.fillPct); ai('LI-40001', () => proc.hpLevelPct); ai('LB-40021', () => proc.degLevelPct); ai('LB-40022', () => proc.degLevelPct * 0.995 + 0.2); ai('QI-40030', () => proc.ppm);
  const pid = (tag: string, kp: number, ti: number, direct: boolean, sp: number, out: number, pv: () => number) => {
    const c = plant.pid(tag); c.cfg.kp = kp; c.cfg.ti = ti; c.cfg.direct = direct; c.sp = sp; c.out = out; c.pvSource = () => ({ pv: pv(), status: 'GOOD' });
    plant.historian.register({ module: tag, path: `${tag}/PID1/OUT.CV`, label: 'OUT', eu: '%', lo: 0, hi: 100, get: () => c.out });
  };
  pid('PIC-40015', 2, 60, true, 9.0, 50, () => hp.p);
  pid('PIC-40068', 4, 60, true, 0.35, 40, () => deg.p);
  pid('LIC-40020', 1, 100, true, 50, 41, () => proc.degLevelPct);
  pid('FIC-40026', 0.5, 15, false, 300, 50, () => proc.n2);
  // interlocks (blokkerende condities): I-4010 / I-4017 / I-4004
  const cond = (d: DiscreteDevice, id: string, text: string, blocking: () => boolean) => d.conditions.push({ id, text, blocking, bypassed: false });
  const sq: Record<'A' | 'B', SasSequence> = {} as never;
  for (const k of ['A', 'B'] as const) {
    const t = SAS_TAGS[k];
    const io: SasIO = {
      top: plant.dc(t.top), pres: plant.dc(t.pres), dep: plant.dc(t.dep), eq: plant.dc(t.eq), bot: plant.dc(t.bot), iso: plant.dc(t.iso),
      sasP: () => hop[k].p, hpP: () => hp.p, degP: () => deg.p, hpLevel: () => hp.level, hopFill: () => hop[k].fillPct,
      overfill: () => proc.degLevelPct > 90, degHH: () => deg.p > P_HH_DEG,
    };
    cond(io.top, 'I-4010', 'Outlet valves B and K both open (HP–degasser path)', () => io.bot.position > 0.02 && io.iso.position > 0.02);
    cond(io.top, 'I-4004', 'Degasser pressure high-high', io.degHH);
    cond(io.bot, 'I-4010', 'Top fill valve A not closed', () => io.top.position > 0.02);
    cond(io.bot, 'I-4017', `SAS pressure > ${P_ILK_B} barg`, () => io.sasP() > P_ILK_B);
    cond(io.bot, 'I-4004', 'Degasser pressure high-high', io.degHH);
    cond(io.iso, 'I-4004', 'Degasser pressure high-high', io.degHH);
    sq[k] = new SasSequence(plant.ctx, k, io);
    plant.modules.get(t.top);
  }
  sq.A.partner = sq.B; sq.B.partner = sq.A;
  sq.B.gate = () => !sq.A.running || sq.A.afterEqual;  // B start versprongen na A
  plant.onPre((dt) => { sq.A.update(dt); sq.B.update(dt); proc.update(dt); });
  return { proc, seq: sq, startAll: () => { sq.A.start(); sq.B.start(); }, stopAll: () => { sq.A.stop(); sq.B.stop(); } };
}
