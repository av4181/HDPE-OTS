import { orifice, type FlowEval } from './network';
import { Spline } from './spline';
import { clamp } from './units';

/**
 * Hydrocycloon (D-SPICE Hydrocyclone.pdf, vereenvoudigd Vortoil-model).
 *  - Alleen druk-debietkarakteristiek: de samenstelling van outlet en reject is gelijk aan die van de inlaat (sep_method 'none'),
 *    of een deel van de zware/lichte component wordt afgescheiden (sep_method 'efficiency').
 *  - Q = Av·√(ΔP/ρ) per liner (klepvergelijking; Av = 9.11e-5 m² bij ρ = 1000 kg/m³).
 *  - Reject-verhouding uit het drukverschilverhouding PDR = (Pin − Prej)/(Pin − Pout) via een tabel (spline).
 */
export interface HydrocycloneCfg {
  /** admittance per liner [m²] */
  av?: number;
  liners?: number;
  /** Kalibratie uit een referentietoestand (K-Spice HydroCyclone.pdf, par. 3.1): Av = ṁ₀/√(ρ₀·ΔP₀).
   *  Wordt gebruikt als `av` niet is opgegeven. Zoals in het PDF is ṁ₀ het debiet per liner [kg/s]; de totale stroom is Nl·ṁ₀. */
  refMassFlow?: number;
  refDp?: number; // Pa, ΔP inlaat→uitlaat in de referentietoestand
  refDensity?: number; // kg/m³
  /** tabel PDR → reject ratio [%] (reject = deel van de inlaatstroom dat naar de reject gaat) */
  pdr?: number[];
  ratio?: number[];
  /** maximale debietgradiënt [kg/s/Pa] */
  kfgmx?: number;
  sepMethod?: 'none' | 'efficiency';
  /** efficiëntie van verwijdering van de lichte fase (fractie) – alleen bij 'efficiency' */
  effic?: number;
}

/** standaardcurve uit de D-SPICE-controlepanelen (afgelezen): reject ratio [%] tegen PDR */
export const DEFAULT_PDR = [0, 1, 2, 3, 4, 5, 7.5, 10, 15, 20, 22];
export const DEFAULT_RATIO = [-15, 5, 22, 37, 47, 53, 70, 80, 92, 99, 100];

export interface HydrocycloneState {
  flowIn: number; // kg/s
  flowOut: number;
  flowRej: number;
  /** reject-ratio [%] */
  ratio: number;
  pdr: number;
  dPo: number;
  dPr: number;
}

export class Hydrocyclone {
  readonly av: number;
  readonly liners: number;
  /** aantal actieve liners (ActiveLiners); standaard alle liners. De rest staat buiten bedrijf. */
  activeLiners: number;
  readonly kfgmx: number;
  readonly sepMethod: 'none' | 'efficiency';
  readonly effic: number;
  private curve: Spline;

  constructor(cfg: HydrocycloneCfg = {}) {
    const calib = cfg.refMassFlow !== undefined && cfg.refDp !== undefined && cfg.refDensity !== undefined && cfg.refDp > 0 && cfg.refDensity > 0
      ? cfg.refMassFlow / Math.sqrt(cfg.refDensity * cfg.refDp)
      : undefined;
    this.av = cfg.av ?? calib ?? 9.11e-5;
    this.liners = cfg.liners ?? 1;
    this.activeLiners = this.liners;
    this.kfgmx = cfg.kfgmx ?? 0.01;
    // 'efficiency' met ongeldige waarde → 'none' (zoals in D-SPICE)
    const eff = cfg.effic ?? 0;
    this.sepMethod = (cfg.sepMethod ?? 'none') === 'efficiency' && eff > 0 && eff <= 1 ? 'efficiency' : 'none';
    this.effic = this.sepMethod === 'efficiency' ? eff : 0;
    this.curve = new Spline(cfg.pdr ?? DEFAULT_PDR, cfg.ratio ?? DEFAULT_RATIO, 'cubic');
  }

  /** PDR = (Pin − Prej)/(Pin − Pout) */
  static pdr(pIn: number, pOut: number, pRej: number): number {
    const d = pIn - pOut;
    return Math.abs(d) < 1e-6 ? 0 : (pIn - pRej) / d;
  }

  /** reject ratio [%] bij een gegeven PDR (0…100 begrensd) */
  rejectRatio(pdr: number): number {
    return clamp(this.curve.at(pdr), 0, 100);
  }

  /** totaaldebiet door alle liners [kg/s] uit ΔP in→out [Pa] en dichtheid [kg/m³] */
  inletFlow(dpIn: number, rho: number): FlowEval {
    const e = orifice(this.av * this.activeLiners, rho, dpIn, 1000, this.kfgmx);
    return e;
  }

  /** omgekeerd: ΔP in→uit [Pa] die bij een inlaatdebiet [kg/s] hoort, ΔP = (ṁ/(Nl·Av))²/ρ */
  dpForFlow(m: number, rho: number): number {
    const k = this.av * Math.max(1, this.activeLiners);
    return (m / k) ** 2 / Math.max(1, rho);
  }

  /** stationaire toestand voor gegeven drukken [Pa] en dichtheid */
  solve(pIn: number, pOut: number, pRej: number, rho: number): HydrocycloneState {
    const dPo = pIn - pOut;
    const dPr = pIn - pRej;
    const pdr = Hydrocyclone.pdr(pIn, pOut, pRej);
    const q = this.inletFlow(dPo, rho).m;
    const ratio = this.rejectRatio(pdr);
    const flowRej = Math.max(0, q) * (ratio / 100);
    return { flowIn: q, flowOut: q - flowRej, flowRej, ratio, pdr, dPo, dPr };
  }

  /** gesplitste samenstelling: bij 'efficiency' verhuist `effic` van de lichte fractie (massafractie wLight) naar de reject */
  split(wLight: number, ratioPct: number): { wLightOut: number; wLightRej: number } {
    if (this.sepMethod === 'none') return { wLightOut: wLight, wLightRej: wLight };
    const r = clamp(ratioPct / 100, 1e-6, 1 - 1e-6);
    const toRej = Math.min(this.effic * wLight, r); // massafractie van de inlaatstroom
    return { wLightRej: toRej / r, wLightOut: (wLight - toRej) / (1 - r) };
  }
}
