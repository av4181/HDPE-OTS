import { TwoPhaseVessel, type GasSpec } from './twoPhaseVessel';

/**
 * Lock hopper (SAS): drukvat dat poeder tussen HP-separator en degasser overbrugt.
 * Gasfase en poederinventaris via TwoPhaseVessel; extra: lekfracties van top- en bodemklep (instructeur-fouten)
 * en doorstroomparameters voor het vullen (zwaartekracht, afhankelijk van het niveau in de HP-separator) en legen.
 */
export interface LockHopperCfg { vol: number; rhoBulk: number; gas: GasSpec; fillMax: number; emptyMax: number }
export const LOCK_HOPPER_DEFAULT: LockHopperCfg = { vol: 1.2, rhoBulk: 450, gas: { mw: 55, T: 353 }, fillMax: 17, emptyMax: 50 };

export class LockHopper {
  readonly v: TwoPhaseVessel;
  /** lekkende klep: fractie (0..1) van de volledig geopende doorlaat, ook als de klep dicht is */
  leakTop = 0;
  leakBot = 0;
  constructor(readonly cfg: LockHopperCfg = LOCK_HOPPER_DEFAULT, p0 = 0.3) {
    this.v = new TwoPhaseVessel({ vol: cfg.vol, rhoBulk: cfg.rhoBulk, gas: cfg.gas, p0, powder0: 0 });
  }
  get p(): number { return this.v.p; }
  /** vulgraad in % van het poedervolume */
  get fillPct(): number { return this.v.level * 100; }
  /** poederstroom (kg/s) van de HP-separator in de hopper: ∝ klepstand en niveau (hoogte poederbed) in de separator */
  fillRate(topPos: number, hpLevel: number): number {
    return this.cfg.fillMax * topPos * Math.min(1, hpLevel / 0.6);
  }
  emptyRate(botPos: number): number {
    return this.cfg.emptyMax * botPos;
  }
}
