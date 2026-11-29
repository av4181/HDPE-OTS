/**
 * D-SPICE TwoPhaseVessel (vereenvoudigd): gasfase + poederinventaris in één vat.
 *  - Gasfase: ideaal gas, isotherm. dP/dt volgt uit de netto gasmassa-instroom en het gasvolume
 *    (= vatvolume – poedervolume). Poedervolume-wijziging comprimeert/expandeert de gasfase.
 *  - Poeder: bulkdichtheid ρ_bulk; niveau = poedervolume / vatvolume.
 *  - Vluchtigen (isobutaan/hexeen in/op het poeder) worden eerste-orde uitgedampt (flash/stripping).
 * Gasstroom door een klep/opening: w = Av·pos·√(ρ·ΔP) met kritische begrenzing (ΔP ≤ 0,5·P_up).
 */
export const R_GAS = 8.314; // J/(mol·K)
const BAR = 1e5;
const P_ATM = 1.01325; // bar

export interface GasSpec { mw: number; T: number } // mw in g/mol, T in K

/** gasdichtheid (kg/m³) bij p (bar abs) */
export const gasRho = (pBar: number, g: GasSpec): number => (pBar * BAR * g.mw / 1000) / (R_GAS * g.T);

/**
 * Gasmassastroom (kg/s) van upstream (pUp, barg) naar downstream (pDn, barg) door een opening met
 * effectieve doorstroomoppervlak av·pos (m²). Positief = van up naar dn, negatief = omgekeerd.
 */
export function gasFlow(av: number, pos: number, pUp: number, pDn: number, g: GasSpec): number {
  if (pos <= 0.001) return 0;
  const hi = Math.max(pUp, pDn), lo = Math.min(pUp, pDn);
  const pa = hi + P_ATM;
  const dp = Math.min(hi - lo, 0.5 * pa); // kritische stroming
  // geregulariseerde wortel: dp/√(dp+ε) ≈ √dp voor dp ≫ ε, lineair bij kleine dp (geen "chattering" rond evenwicht)
  const w = av * pos * Math.sqrt(gasRho(pa, g) * BAR) * (dp / Math.sqrt(dp + 0.02));
  return pUp >= pDn ? w : -w;
}

export interface TwoPhaseCfg {
  vol: number; // m³
  rhoBulk: number; // kg/m³ (poeder)
  gas: GasSpec;
  p0: number; // barg
  powder0: number; // kg
  volatiles0?: number; // kg vluchtigen in poeder
  tauFlash?: number; // s: uitdamptijdconstante
}

export class TwoPhaseVessel {
  p: number; // barg
  powder: number; // kg
  volatiles: number; // kg, nog in poeder
  gasIn = 0; // kg/s (laatste netto gasinstroom, voor diagnose)
  readonly cfg: Required<TwoPhaseCfg>;
  constructor(cfg: TwoPhaseCfg) {
    this.cfg = { volatiles0: 0, tauFlash: 25, ...cfg };
    this.p = cfg.p0;
    this.powder = cfg.powder0;
    this.volatiles = this.cfg.volatiles0;
  }
  get gasVolume(): number {
    return Math.max(0.05 * this.cfg.vol, this.cfg.vol - this.powder / this.cfg.rhoBulk);
  }
  /** poederniveau als fractie van het vatvolume */
  get level(): number {
    return Math.min(1, this.powder / (this.cfg.rhoBulk * this.cfg.vol));
  }
  /** vrije capaciteit voor poeder (kg) */
  get freeCap(): number {
    return Math.max(0, this.cfg.rhoBulk * this.cfg.vol - this.powder);
  }
  /** fractie vluchtigen op het poeder (ppm-schaal: kg/kg) */
  get volFrac(): number {
    return this.powder > 1 ? this.volatiles / this.powder : 0;
  }
  /** verdampingsrate (kg/s) van vluchtigen naar de gasfase gegeven stripfactor (1 = basis, N2-sweep > 1) */
  flashRate(strip = 1): number {
    return (this.volatiles / this.cfg.tauFlash) * strip;
  }
  private vgPrev = 0;
  /** poeder toevoegen (dm kg) met vluchtigen (kg) */
  addPowder(dm: number, vol = 0): void {
    if (dm <= 0) return;
    this.powder = Math.min(this.cfg.rhoBulk * this.cfg.vol * 0.98, this.powder + dm);
    this.volatiles += vol;
  }
  /** poeder wegnemen (dm kg); vluchtigen gaan evenredig mee. Geeft de werkelijk verwijderde massa. */
  removePowder(dm: number): number {
    const lost = Math.max(0, Math.min(this.powder, dm));
    if (this.powder > 1e-9) this.volatiles = Math.max(0, this.volatiles - this.volatiles * (lost / this.powder));
    this.powder -= lost;
    return lost;
  }
  /**
   * Gasfase: wGas = netto gasmassa-instroom (kg/s) excl. verdamping; strip = stripfactor voor het uitdampen.
   * Houdt rekening met de volumeverandering door poederbeweging sinds de vorige stap (compressie/expansie).
   */
  step(dt: number, wGas: number, strip = 1): number {
    if (this.vgPrev === 0) this.vgPrev = this.gasVolume;
    const fl = Math.min(this.volatiles, this.flashRate(strip) * dt) / dt; // kg/s verdampt
    this.volatiles -= fl * dt;
    const vg1 = this.gasVolume;
    const pa0 = this.p + P_ATM;
    const dn = ((wGas + fl) * dt) / this.cfg.gas.mw * 1000; // mol
    const pa1 = (pa0 * this.vgPrev) / vg1 + (dn * R_GAS * this.cfg.gas.T) / vg1 / BAR;
    this.vgPrev = vg1;
    this.p = Math.max(-0.9, pa1 - P_ATM);
    this.gasIn = wGas + fl;
    return fl;
  }
}
