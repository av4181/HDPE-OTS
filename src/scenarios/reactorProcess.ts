/**
 * Thermisch model van één loopreactor (voor het scenario "High reactor temperature").
 *
 *   reactie (3558 kJ/kg PE)  →  reactorslurry (T)  →  dubbele mantel (UA_j, ε-NTU)  →  koelmiddel (gedemineraliseerd water)
 *
 * Het koelcircuit zelf (pomp P-3004A/B, plaatkoelers E-3002, bypass, regelaars) zit in coolingLoop.ts; de reactor krijgt daar
 * de aanvoertemperatuur Ts en het mantelflow F van en geeft de afgevoerde warmte terug.
 * - Productie Rp komt uit de Ziegler-Natta kinetiek (src/model/zieglerModel.ts = repo av4181/Ziegler) in een CSTR (zieglerReactor.ts).
 * - KILL (CO-gas) vernietigt de katalysatoractiviteit (latched tot instructeur reset).
 */
import { ZieglerCSTR } from '../model/zieglerReactor';

export interface RxCfg {
  dens0?: number; // nominale slurrydichtheid kg/m³
  flag?: 1 | 2; // reactorFlag Ziegler-model
  h20?: number; // nominale waterstofflow kg/h
  m2In?: number; // hexeen in voeding mol/L
  T0: number; // nominale reactortemperatuur °C
  c20: number; // nominale ethyleenflow kg/h
  feed0: number; // nominale totale voeding kg/h
  ts0?: number; // nominale koelmiddel-aanvoertemperatuur naar de mantel °C
  tFeed?: number; // voedingstemperatuur °C
  fj0?: number; // nominale mantelflow (m³/h)
  conv?: number; // nominale ethyleenconversie (default 0,855)
}
export interface RxIn {
  c2: number; // ethyleenflow kg/h
  feed: number; // totale voedingsflow kg/h
  ts: number; // koelmiddel-aanvoertemperatuur naar de mantel °C
  circ?: boolean; // reactor-circulatiepomp P-300x draait (default true)
  fj: number; // koelmiddelflow door de mantel m³/h (0 = pomp uit)
  kill: boolean; // KILL-klep open
  h2?: number; // waterstofflow kg/h (hi + lo range)
  m2?: number; // hexeen in de voeding (mol/L); default = nominaal
}

export const DH_RXN = 3558; // kJ/kg PE (Wuhan-presentatie)
const CP_SLURRY = 2.4; // kJ/kg/K
const CP_FEED = 2.2;
const CP_W = 4.18;
/** kW/K per m³/h water */
export const CPV = (1000 * CP_W) / 3600;

const RHO_PE = 950; // kg/m³ polymeer
export class ReactorProcess {
  T: number;
  rp: number; // t/h
  act = 1; // actieve katalysator (0..1)
  killed = false;
  // instructeur
  catMult = 1; // katalysatoractiviteit
  autoKill = false; // auto-kill bij TI > killTemp
  killTemp = 95;
  // afgeleiden
  qRxn = 0;
  qJacket = 0; // kW naar het koelmiddel
  Ts = 0; // °C aanvoer mantel (laatste waarde)
  Tr = 0; // °C retour mantel
  fj = 0;
  readonly cfg: Required<RxCfg>;
  private rp0: number;
  zn: ZieglerCSTR;
  /** opstart-koppeling: relatieve katalysatorvoeding (1 = nominaal) uit de echte katalysatorflow; null = nominale bedrijfsvoering (activiteit = catMult) */
  catRel: number | null = null;
  /** TEAL-inventaris in de reactor (kg) – activator/scavenger; actief als `tealOn` */
  tealInv = 0;
  tealOn = false;
  /** hexeen in de voeding (mol/L) uit de comonomeerflow; null = nominaal */
  m2Feed: number | null = null;
  /** conversie waarop de kinetiek gekalibreerd is */
  conv = 0.855;
  private tau0: number;
  private mass: number;
  /** vaste-stofgehalte (massafractie PE in de slurry) en slurrydichtheid — voor 'solids in control' */
  w = 0.4;
  dens = 560;
  private rhoL = 433;
  private slurryM = 56000;
  private uaJ: number;

  constructor(c: RxCfg) {
    this.cfg = { dens0: 560, ts0: c.T0 - 28, tFeed: 55, fj0: 1400, flag: 1, h20: 13, m2In: 0.3, conv: 0.855, ...c };
    const k = this.cfg;
    this.conv = k.conv ?? 0.855;
    this.rp0 = (this.conv * k.c20) / 1000;
    this.rp = this.rp0;
    const q0 = k.feed0 / 560; // m³/h (ρ_slurry ≈ 560 kg/m³)
    this.tau0 = 100 / q0; // reactorvolume 100 m³
    this.zn = new ZieglerCSTR({ flag: k.flag, volumeL: 100000, tauH: this.tau0, m1In: k.c20 / 28.054 / q0, m2In: k.m2In, h2In: k.h20 / 2.016 / q0, T0: k.T0 + 273.15, rp0: this.rp0 });
    this.rp = this.zn.rpTph;
    const qRx0 = (this.rp0 * 1000 * DH_RXN) / 3600;
    const qFeed0 = (k.feed0 / 3600) * CP_FEED * (k.T0 - k.tFeed);
    const qJ0 = qRx0 - qFeed0;
    const fc = k.fj0 * CPV;
    const eps0 = qJ0 / (fc * (k.T0 - k.ts0));
    this.uaJ = -Math.log(1 - Math.min(0.95, eps0)) * fc;
    this.T = k.T0;
    this.w = Math.min(0.7, (this.rp * 1000) / k.feed0);
    this.dens = k.dens0 ?? 560;
    this.rhoL = (1 - this.w) / (1 / this.dens - this.w / RHO_PE);
    this.mass = 110000; // slurry 56 t + staal (≈ 250 t × 0,5/2,4) in slurry-equivalenten
    this.qRxn = qRx0;
    this.qJacket = qJ0;
    this.Ts = k.ts0;
    this.fj = k.fj0;
    this.Tr = k.ts0 + qJ0 / fc;
  }

  /** isobutaan-molariteit (mol/L) voor de GC-berekening van mol% */
  static readonly MISO = 7.45;
  get c2Mol(): number { const m = this.zn.x[0]; return (100 * m) / (m + ReactorProcess.MISO); }
  get c6Mol(): number { const m = this.zn.x[1]; return (100 * m) / (m + ReactorProcess.MISO); }
  get h2Mol(): number { const m = this.zn.x[2]; return (100 * m) / (m + ReactorProcess.MISO); }

  /** activiteitsfactor door TEAL: te weinig TEAL in de reactor → verontreinigingen doden de actieve plaatsen (nominaal ≈ 7 kg) */
  get tealFactor(): number { return this.tealOn ? Math.max(0, Math.min(1, this.tealInv / 5)) : 1; }

  /** Koude opstart: reactor vloeistofvol met schone isobutaan, geen etheen/waterstof/katalysator/vaste stof. */
  coldStart(T: number, conv = 0.96): void {
    if (conv !== this.conv) {
      this.conv = conv;
      this.rp0 = (conv * this.cfg.c20) / 1000;
      this.zn = new ZieglerCSTR({ flag: this.cfg.flag, volumeL: 100000, tauH: this.tau0, m1In: this.cfg.c20 / 28.054 / (this.cfg.feed0 / 560), m2In: this.cfg.m2In, h2In: this.cfg.h20 / 2.016 / (this.cfg.feed0 / 560), T0: this.cfg.T0 + 273.15, rp0: this.rp0 });
    }
    this.zn.x.fill(0);
    this.zn.x[1] = 0.01; // restant hexeen van het vorige grade
    this.zn.rpTph = 0;
    this.rp = 0;
    this.T = T;
    this.w = 0;
    this.dens = this.rhoL;
    this.act = 1; this.killed = false; this.catMult = 1;
    this.catRel = 0; this.m2Feed = 0;
    this.tealInv = 0; this.tealOn = true;
    this.qRxn = 0;
  }

  /** Herstart na KILL (instructeur) */
  reset(): void { this.killed = false; this.act = 1; }

  update(dt: number, u: RxIn): void {
    const k = this.cfg;
    // ---- katalysator / kill ----
    if (u.kill || (this.autoKill && this.T >= this.killTemp)) this.killed = true;
    const target = this.killed ? 0 : this.catMult * this.tealFactor;
    const tau = this.killed ? 20 : 300;
    this.act += (target - this.act) * (1 - Math.exp(-dt / tau));
    // ---- productie ----
    const q = Math.max(1, u.feed) / 560;
    this.zn.advance(dt, { T: this.T + 273.15, m1In: Math.max(0, u.c2) / 28.054 / q, m2In: u.m2 ?? this.m2Feed ?? k.m2In, h2In: Math.max(0, u.h2 ?? k.h20) / 2.016 / q, tauH: 100 / q, sIn: this.catRel === null ? this.act : this.catRel * this.act, kill: this.killed ? 1 : 0 });
    this.rp += (this.zn.rpTph - this.rp) * (1 - Math.exp(-dt / 10));
    this.qRxn = (this.rp * 1000 * DH_RXN) / 3600;
    // ---- vaste stoffen: productie erin, slurry-afvoer (= voeding) eruit; dichtheid uit w ----
    const prodKgS = (this.rp * 1000) / 3600, feedKgS = Math.max(1, u.feed) / 3600;
    const S = this.w * this.slurryM + (prodKgS - this.w * feedKgS) * dt;
    this.w = Math.max(0, Math.min(0.7, S / this.slurryM));
    this.dens = 1 / ((1 - this.w) / this.rhoL + this.w / RHO_PE);
    // ---- mantel: ε-NTU tegen het koelmiddel (bij stilstaande pomp resteert natuurlijke convectie) ----
    this.Ts = u.ts;
    this.fj = u.fj;
    const fc = Math.max(u.fj, 25) * CPV;
    const eps = 1 - Math.exp(-(this.uaJ * (u.circ === false ? 0.25 : 1)) / fc);
    const qFeed = (u.feed / 3600) * CP_FEED * (this.T - k.tFeed);
    const n = Math.max(1, Math.ceil(dt / 2));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      this.qJacket = eps * fc * (this.T - u.ts);
      this.T += ((this.qRxn - qFeed - this.qJacket) / (this.mass * CP_SLURRY)) * h;
    }
    this.Tr = u.ts + this.qJacket / fc;
  }
}
