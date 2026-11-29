import { AnalogInput } from '../dcs/ai';
import type { DiscreteDevice } from '../dcs/discrete';
import type { LimitSpec } from '../dcs/limits';
import type { Plant } from '../dcs/plant';
import type { CatalystProcess } from './catalystProcess';
import type { ReactorProcess } from './reactorProcess';

/**
 * Reactor-instrumentatie voor opstart en trending (GC-analyzers, solids, pompstroom, productie, Al-ppm) en de koppeling van het
 * reactormodel aan de feitelijke voedingen. Bron: Innovene S "Reactor start-up in Ziegler monomodal" (INEOS) en OG-guideline monomodal start-up.
 *
 * - GC (AE-40060A/B/C = R-3001 C2=/H2/C6=, AE-50100A/B/C = R-3002): monsterronde 15 min, analysetijd 5 min → bewust trage terugmelding.
 * - Comonomeer (FIC-30105/30145) bepaalt altijd het hexeen in de voeding.
 * - Katalysatorvoeding (r1Kgh/r2Kgh uit de catalyst-sectie) en TEAL-inventaris sturen de reactiviteit zodra `active` (opstartscenario).
 */
export const CAT_NOM = 1.4; // kg/h zuivere katalysator per reactor = nominale voeding (sIn = 1)
export const GC_CYCLE = 900; // s
export const GC_ANALYSIS = 300; // s
const AL_FRAC = 0.237; // Al in TEAL (27/114)

export interface Gc { lastAt: number; c2: number; h2: number; c6: number; sampleAt: number; resultAt: number; snap: [number, number, number] | null }
export interface StartupModel {
  /** opstart-koppeling aan: reactiviteit volgt de katalysator-/TEAL-voeding */
  active: boolean;
  gc: [Gc, Gc];
  /** monsterlijn beschikbaar (sample flasher sequence + analyser line-up); standaard altijd */
  sampleOk: [() => boolean, () => boolean];
  /** ppm Al op het poeder uit de TEAL-flow en de productie */
  alPpm(n: 0 | 1): number;
}

export function addReactorInstruments(plant: Plant, dc: Record<string, DiscreteDevice>, rx: [ReactorProcess, ReactorProcess], P: CatalystProcess): StartupModel {
  const ctx = plant.ctx;
  const st: StartupModel = {
    active: false,
    sampleOk: [() => true, () => true],
    gc: [0, 1].map((i) => ({ lastAt: -1, c2: rx[i].c2Mol, h2: rx[i].h2Mol, c6: rx[i].c6Mol, sampleAt: GC_CYCLE * (0.5 + 0.5 * i), resultAt: Infinity, snap: null })) as [Gc, Gc],
    alPpm: (n) => (rx[n].rp > 0.2 ? Math.min(999, (plant.ai(n === 0 ? 'FT-30080' : 'FT-30081').pv * AL_FRAC * 1e6) / (rx[n].rp * 1000)) : 0),
  };
  const addAi = (unit: string, tag: string, desc: string, eu: string, lo: number, hi: number, read: () => number, dec = 1, noise = 0.002, lim: LimitSpec[] = [], tau = 2) => {
    plant.addModule(new AnalogInput(ctx, tag, desc, unit, eu, lo, hi, read, lim, { tau, noise: noise * (hi - lo), decimals: dec }));
    plant.historian.register({ module: tag, path: `${tag}/AI1/OUT.CV`, label: 'PV', eu, lo, hi, get: () => plant.ai(tag).pv });
    plant.units.find((u) => u.tag === unit)?.modules.push(tag);
  };
  for (const n of [0, 1] as const) {
    const u = n === 0 ? 'R3001' : 'R3002', nm = n === 0 ? 'R-3001' : 'R-3002';
    const a = n === 0 ? 'AE-40060' : 'AE-50100', y = n === 0 ? 'AY-40061' : 'AY-50101', z = n === 0 ? 'AY-40062' : 'AY-50102';
    const g = st.gc[n];
    addAi(u, `${a}A`, `${nm} GC – ethylene (C2=) concentration`, 'mol%', 0, 20, () => g.c2, 2, 0, [{ param: 'LO_ALM', limit: 3, priority: 'ADVISORY' }], 0.5);
    addAi(u, `${a}B`, `${nm} GC – hydrogen concentration`, 'mol%', 0, 10, () => g.h2, 3, 0, [], 0.5);
    addAi(u, `${a}C`, `${nm} GC – hexene (C6=) concentration`, 'mol%', 0, 8, () => g.c6, 3, 0, [{ param: 'HI_ALM', limit: 6, priority: 'WARNING' }], 0.5);
    addAi(u, y, `${nm} H2/C2= molar ratio (from GC)`, 'mol/mol', 0, 0.5, () => (g.c2 > 0.05 ? g.h2 / g.c2 : 0), 3, 0, [], 0.5);
    addAi(u, z, `${nm} C6=/C2= molar ratio (from GC)`, 'mol/mol', 0, 0.5, () => (g.c2 > 0.05 ? g.c6 / g.c2 : 0), 3, 0, [{ param: 'HI_ALM', limit: 0.3, priority: 'WARNING' }], 0.5);
    addAi(u, n === 0 ? 'AY-40063' : 'AY-50103', `${nm} C2= in the reactor – calculated from the mass balance (no GC delay)`, 'mol%', 0, 20, () => rx[n].c2Mol, 2, 0.001, [], 20);
    addAi(u, n === 0 ? 'XI-30132' : 'XI-30172', `${nm} solids content (wt% PE in slurry)`, '%wt', 0, 60, () => rx[n].w * 100, 1, 0.001, [{ param: 'HI_ALM', limit: 43, priority: 'WARNING' }], 10);
    const amps = () => (dc[n === 0 ? 'P-3001' : 'P-3002'].pv === 1 ? 120 + 0.8125 * (rx[n].dens - 400) : 0);
    addAi(u, n === 0 ? 'II-30341' : 'II-30342', `${nm} circulation pump motor current`, 'A', 0, 400, amps, 0, 0.004, [{ param: 'HI_ALM', limit: 285, priority: 'WARNING' }, { param: 'HI_HI_ALM', limit: 320, priority: 'CRITICAL' }], 3);
    addAi(u, n === 0 ? 'JI-30341' : 'JI-30342', `${nm} circulation pump power`, 'kW', 0, 4000, () => amps() * 9.56, 0, 0.004, [], 3);
    addAi(u, n === 0 ? 'FI-30065' : 'FI-30066', `${nm} pure catalyst flow (from V-3010 distribution)`, 'kg/h', 0, 10, () => (n === 0 ? P.r1Kgh : P.r2Kgh), 2, 0.002, [], 3);
    addAi(u, n === 0 ? 'QY-30081' : 'QY-30082', `${nm} TEAL inventory in the reactor (calculated)`, 'kg', 0, 20, () => rx[n].tealInv, 1, 0, [], 5);
    addAi(u, n === 0 ? 'AY-30081' : 'AY-30082', `${nm} Al on powder (TEAL flow × 0.237 / production)`, 'ppm wt', 0, 200, () => st.alPpm(n), 0, 0.002, [], 10);
  }
  addAi('R3001', 'JI-30003', 'Total production rate R-3001 + R-3002', 't/h', 0, 60, () => rx[0].rp + rx[1].rp, 1, 0.002, [], 10);
  addAi('R3001', 'JI-30004', 'Block ratio R-3001 / total production', '%', 0, 100, () => (rx[0].rp + rx[1].rp > 0.2 ? (100 * rx[0].rp) / (rx[0].rp + rx[1].rp) : 50), 1, 0.001, [], 10);

  // ---- koppeling aan de voedingen ----
  plant.onPre((dt) => {
    const t = plant.clock.elapsed;
    for (const n of [0, 1] as const) {
      const f = n === 0 ? [101, 102, 103] : [141, 142, 143];
      const feed = f.reduce((s, x) => s + plant.pid(`FIC-30${x}`).pv, 0);
      const q = Math.max(5, feed) / 560; // m³/h
      rx[n].m2Feed = Math.max(0, plant.pid(n === 0 ? 'FIC-30105' : 'FIC-30145').pv) / 84.16 / q;
      if (st.active) {
        rx[n].catRel = (n === 0 ? P.r1Kgh : P.r2Kgh) / CAT_NOM;
        const teal = plant.ai(n === 0 ? 'FT-30080' : 'FT-30081').pv;
        rx[n].tealInv = Math.max(0, rx[n].tealInv + (teal / 3600 - (rx[n].tealInv * q) / 100 / 3600) * dt);
      }
      const g = st.gc[n];
      if (t >= g.sampleAt && st.sampleOk[n]()) { g.snap = [rx[n].c2Mol, rx[n].h2Mol, rx[n].c6Mol]; g.resultAt = t + GC_ANALYSIS; g.sampleAt = t + GC_CYCLE; }
      if (g.snap && t >= g.resultAt) { [g.c2, g.h2, g.c6] = g.snap; g.snap = null; g.resultAt = Infinity; g.lastAt = t; }
    }
  });
  return st;
}
