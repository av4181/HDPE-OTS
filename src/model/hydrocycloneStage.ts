import { clamp } from './units';

/**
 * Lichte hydrocycloon-trap (S-3001A/B, Unipetrol PE3) voor de operator: geen deeltjesmodel, wel de verbanden die hij met zijn knoppen beïnvloedt.
 *
 * Ontwerpbasis (sizing basis, 1 cycloon per straat, 20" / 508 mm):
 *   inlaat ≈ 207 m³/h bij 39,9 %wt · overloop (recycle via P-3003, VFD) ≈ 130 m³/h bij ≈ 36 %wt · onderloop (product) ≈ 77 m³/h bij ≈ 46 %wt
 *   ΔP cycloon 1,25 bar (∝ Q²) · pompverhoging 4,1–6,5 bar · bedrijfsdruk 28–42 barg.
 *
 * Verbanden:
 *  - Qin = Qover + Qonder (de reactorpomp levert wat de cycloon afneemt)
 *  - Qonder = klepopening × √(ΔP over de klep) (lineair, afgestemd op het ontwerp)
 *  - fractie vaste stof naar de onderloop η = Vf^β met Vf = Qonder/Qin (β uit het ontwerppunt; η=1 bij Vf=1, 0 bij Vf=0)
 *    → vaste-stofvolume per stroom, daaruit %wt. Minder onderloop (klep dicht / meer recycle) = dikkere onderloop én dunnere overloop.
 *  - ΔP cycloon = ΔP₀·(Qin/Qin₀)²·(ρ/ρ₀); inlaatdruk = reactordruk + circulatie-ΔP; pompzuig = inlaat − ΔP cycloon; pompdruk = zuig + ΔP pomp ∝ N².
 */
export interface StageDesign {
  qIn0: number; // m³/h
  qUnder0: number; // m³/h
  posUnder0: number; // % klepstand bij het ontwerppunt
  dpCyc0: number; // bar
  rhoIn0: number; // kg/m³
  dpCirc0: number; // bar: ΔP reactor-circulatiepomp (inlaat − reactordruk)
  pumpDp0: number; // bar bij nominaal toerental
  qOver0: number; // m³/h bij nominaal toerental
  pSep: number; // barg stroomafwaarts (V-4001-voeding)
  rhoPe: number; // kg/m³ polymeer
}

export const STAGE_DESIGN: StageDesign = {
  qIn0: 207, qUnder0: 77, posUnder0: 50, dpCyc0: 1.25, rhoIn0: 594, dpCirc0: 3.3, pumpDp0: 4.5, qOver0: 130, pSep: 8, rhoPe: 950,
};

export interface StageIn {
  /** vaste-stofvolumefractie van de reactorslurry (cycloon-inlaat) */
  phiIn: number;
  /** dichtheid van de vloeistoffase (solvent) kg/m³ */
  rhoLiq: number;
  /** overloopdebiet door P-3003 [m³/h] (0 als de pomp stilstaat) */
  qOver: number;
  /** onderloopklep [%] */
  posUnder: number;
  /** pompverhouding N/N₀ (voor ΔP pomp) */
  nRatio: number;
  /** reactordruk [barg] */
  pReactor: number;
  /** reactorcirculatiepomp draait */
  circ: boolean;
}

export interface StageOut {
  qIn: number; qUnder: number; vf: number; eta: number;
  wIn: number; wUnder: number; wOver: number; // %wt
  pIn: number; dpCyc: number; pSuction: number; pDisch: number; pUnderOut: number;
}

export class HydrocycloneStage {
  readonly beta: number;
  private valve = STAGE_DESIGN.posUnder0;
  constructor(readonly d: StageDesign = STAGE_DESIGN, /** exponent in η = Vf^β; standaard uit het ontwerppunt (η₀ = 0,445) */ beta?: number) {
    const vf0 = d.qUnder0 / d.qIn0;
    this.beta = beta ?? Math.log(0.445) / Math.log(vf0);
  }

  /** %wt uit vaste-stofvolumefractie */
  private wt(phi: number, rhoL: number): number {
    const p = clamp(phi, 0, 0.6), rho = p * this.d.rhoPe + (1 - p) * rhoL;
    return (100 * p * this.d.rhoPe) / rho;
  }

  /** gewenste klepstand volgt de klep met een eerste-orde vertraging (slag ≈ 4 s) */
  stepValve(dt: number, pos: number): number {
    this.valve += (clamp(pos, 0, 100) - this.valve) * (1 - Math.exp(-dt / 4));
    return this.valve;
  }

  solve(u: StageIn, pos = u.posUnder): StageOut {
    const d = this.d;
    const qOver = Math.max(0, u.qOver);
    const rhoIn = u.phiIn * d.rhoPe + (1 - u.phiIn) * u.rhoLiq;
    // klep: Qonder = Qonder₀·(pos/pos₀)·√(ΔPklep/ΔPklep₀); de druk achter de cycloon (≈ pompzuig) hangt zwak van Qin af → iteratie van 2 stappen volstaat
    let qUnder = d.qUnder0 * (pos / d.posUnder0);
    let o = this.pressures(u, qOver + qUnder, rhoIn);
    for (let i = 0; i < 3; i++) {
      const dpv = Math.max(0.5, o.pSuction - d.pSep), dpv0 = Math.max(0.5, this.pressures({ ...u, pReactor: 37.5, nRatio: 1 }, d.qIn0, d.rhoIn0).pSuction - d.pSep);
      qUnder = d.qUnder0 * (pos / d.posUnder0) * Math.sqrt(dpv / dpv0);
      o = this.pressures(u, qOver + qUnder, rhoIn);
    }
    const qIn = qOver + qUnder;
    const vf = qIn > 1e-6 ? qUnder / qIn : 0;
    const eta = qIn > 1e-6 ? clamp(Math.pow(vf, this.beta), 0, 1) : 0;
    const sIn = qIn * u.phiIn; // vaste-stofvolume/h
    const phiU = qUnder > 1e-6 ? clamp((eta * sIn) / qUnder, 0, 0.5) : u.phiIn;
    const phiO = qOver > 1e-6 ? clamp(((1 - eta) * sIn) / qOver, 0, 0.5) : u.phiIn;
    return { qIn, qUnder, vf, eta, wIn: this.wt(u.phiIn, u.rhoLiq), wUnder: this.wt(phiU, u.rhoLiq), wOver: this.wt(phiO, u.rhoLiq), ...o };
  }

  private pressures(u: StageIn, qIn: number, rho: number): Pick<StageOut, 'pIn' | 'dpCyc' | 'pSuction' | 'pDisch' | 'pUnderOut'> {
    const d = this.d, r = qIn / d.qIn0;
    const dpCyc = d.dpCyc0 * r * r * (rho / d.rhoIn0);
    const pIn = u.pReactor + (u.circ ? d.dpCirc0 * r * r : 0);
    const pSuction = pIn - dpCyc;
    return { pIn, dpCyc, pSuction, pDisch: pSuction + d.pumpDp0 * u.nRatio * u.nRatio, pUnderOut: pSuction };
  }
}
