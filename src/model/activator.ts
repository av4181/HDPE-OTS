/**
 * Catalyst activator (Unipetrol PE3, PK-2002): fysisch model van R-2001 + oven F-2002 + preheater + filters.
 *
 * Bronnen: 15809-CN1/CN3/CN4 (Technip / Bigelow-Liptak), 15809-ALS-01 en Ineos Chapter 3 "Chromium activation".
 *
 *   brandstof + lucht ─► Burner (oven F-2002, model uit burner.ts) ─► + secundaire lucht ─► mengzone
 *        mengzone (≈ 900 °C) ─► preheater (verwarmt het fluidiseergas) ─► annulus rond de binnenvat ─► schoorsteen
 *                                                                          └─► bed R-2001 (katalysator + vat)
 *
 * Alle temperaturen in °C tenzij anders vermeld; Burner werkt intern in K.
 *
 * ── HOE LEES JE DE INTEGRALEN IN DEZE FILE? ──
 *  • Een energiebalans  C · dT/dt = Q_in − Q_uit  wordt met expliciete Euler geïntegreerd:  T += dt · (Q_in − Q_uit)/C.
 *  • Warmtewisselaars (preheater, annulus) zijn quasi-stationair: ε-NTU, ε = 1 − exp(−UA/C_min); geen tijdstap nodig.
 *  • Filters en vochtverlies zijn eerste-orde ODE's  dx/dt = −k·x  (Euler) of  dx/dt = k  (rechthoekregel).
 */
import { Burner, FUELS, SP, cpFlow, enthalpyFlow, tempFromEnthalpy, type FuelStream, type Mix } from './burner';

// ───────────────────────────── constanten uit CN3/CN4 ─────────────────────────────
/** doorsnede binnenvat R-2001 (m²) */
export const A_BED = 0.894;
/** atmosferische druk (MPa abs) */
export const ATM = 0.101325;
/** dichtheid bij normale omstandigheden (kg/Nm³) */
export const RHO_N = { air: 1.293, n2: 1.249 } as const;
/** Nm³ per mol-stroom: 1 mol/s = 0,0224 Nm³/s */
export const NM3_PER_MOL = 0.022414;
/** totale luchtstroom naar de oven: primaire + secundaire lucht (CN4 tabel 7) */
export const TOTAL_AIR_NM3H = 3641;
/** verhouding verbrandingslucht/brandstof bij 30 % overmaat (CN4 tabel 7: 2248,3 Nm³/h bij 124,59 kg/h) */
export const AIR_FUEL_RATIO = 2248.3 / 124.59;
/** brandstofstroom bij vol vuur en minimaal vuur (kg/h, CN4 tabel 7: 1,74 MW resp. 0,28 MW) */
export const FUEL_MAX = 124.59;
export const FUEL_MIN = 19.73;

// ───────────────────────────── fluidisatiesnelheid (CN3 "Velocity Calculation") ─────────────────────────────
/**
 * Snelheid in het bed (cm/s) uit de massastroom:
 *      v = ( F / ρ_N / 3600 ) · (T+273)/273 · ATM/(P+ATM) / A · 100
 * De eerste factor geeft Nm³/s; de twee volgende corrigeren naar actuele temperatuur en druk; delen door A geeft m/s.
 */
export function fluidVelocity(flowKgh: number, rhoN: number, tBedC: number, pGMPa: number): number {
  return ((flowKgh / rhoN / 3600) * ((tBedC + 273) / 273) * (ATM / (pGMPa + ATM)) / A_BED) * 100;
}
/** omgekeerde: massastroom (kg/h) die een gewenste snelheid (cm/s) geeft (7FFY20101) */
export function flowForVelocity(vCms: number, rhoN: number, tBedC: number, pGMPa: number): number {
  return (vCms / 100) * A_BED * 3600 * rhoN * (273 / (tBedC + 273)) * ((pGMPa + ATM) / ATM);
}

// ───────────────────────────── recepten (CN3 "Batch Recipe Structure") ─────────────────────────────
export type ActFluid = 'AIR' | 'N2';
export interface RecipeSeg {
  name: string;
  /** vloeistof: AIR / N2 (percentO2: 100 = lucht, 0 = stikstof, daartussen = mengsel via 7FHS20102) */
  fluid: ActFluid;
  percentO2: number;
  /** temperatuurverloop: snelheid (°C/min), doel (°C) en duur (min) */
  rate: number;
  target: number;
  minutes: number;
  /** snelheidsverloop (cm/s)/min en doel (cm/s) */
  vRate: number;
  vTarget: number;
}
export interface Recipe {
  id: 1 | 2;
  name: string;
  catalyst: string;
  batchKg: number;
  /** begintemperatuur van de eerste ramp en Vinit (cm/s) */
  t0: number;
  vInit: number;
  /** Tinit = T0 + R0·t0: temperatuur waarmee segment 0 eindigt (vocht afdrijven) */
  segs: RecipeSeg[];
}
const mk = (name: string, fluid: ActFluid, pO2: number, rate: number, target: number, minutes: number, vRate: number, vTarget: number): RecipeSeg =>
  ({ name, fluid, percentO2: pO2, rate, target, minutes, vRate, vTarget });
/** Tinit voor segment 0: 20 °C + 0,93 °C/min · 78 min = 92,5 °C (afgeleid: de tabel noemt alleen T0 = 20 °C) */
export const T_INIT = 20 + 0.93 * 78;
export const RECIPES: Recipe[] = [
  {
    id: 1, name: 'Profile 1 (HA30W · HA550S5 / D)', catalyst: 'Chromium HA30W', batchKg: 245, t0: 20, vInit: 3.5,
    segs: [
      mk('Ramp 0 – dry-out', 'AIR', 100, 0.93, T_INIT, 78, 0.0111092, 4.37),
      mk('Ramp 1', 'AIR', 100, 0.93, 200, 115, 0.0086898, 5.37),
      mk('Ramp 2', 'AIR', 100, 1.4, 595, 282, 0.0114598, 8.61),
      mk('Hold', 'AIR', 100, 0, 595, 360, 0, 8.61),
      mk('Ramp 4 – cool in air', 'AIR', 100, -1.85, 300, 159, -0.0183404, 5.68),
      mk('Cool in N2', 'N2', 0, -1.85, 100, 108, -0.0183404, 3.7),
    ],
  },
  {
    id: 2, name: 'Profile 2 (EP30X · EP845S8 / C)', catalyst: 'Chromium EP30X', batchKg: 340, t0: 20, vInit: 3.5,
    segs: [
      mk('Ramp 0 – dry-out', 'AIR', 100, 0.93, T_INIT, 78, 0.0111092, 4.37),
      mk('Ramp 1', 'AIR', 100, 0.93, 200, 115, 0.0077084, 5.26),
      mk('Ramp 2', 'AIR', 100, 1.4, 845, 461, 0.007527, 8.73),
      mk('Hold', 'AIR', 100, 0, 845, 480, 0, 8.73),
      mk('Ramp 4 – cool in air', 'AIR', 100, -1.85, 300, 295, -0.0144404, 4.47),
      mk('Cool in N2', 'N2', 0, -1.85, 100, 108, -0.0144404, 2.91),
    ],
  },
];

// ───────────────────────────── het procesmodel ─────────────────────────────
export interface ActIn {
  /** aardgas door de regelklep (kg/h): 0 zolang de hoofdkleppen dicht zijn */
  fuelKgh: number;
  /** pilotvlam aanwezig (pilotkleppen open + ontsteker, of bestaand) */
  pilotFlame: boolean;
  combNm3h: number;
  secNm3h: number;
  /** fluidiseergas: massastroom (kg/h) en samenstelling (fractie lucht, 0..1) */
  gasKgh: number;
  airFrac: number;
  /** de ventilator draait (anders stroomt er geen verbrandingslucht) */
  fan: boolean;
  /** stilstaand katalysatorgewicht in R-2001 (kg) */
  catalystKg: number;
  ambientC: number;
  /** druk in de binnenvat, MPa(g) */
  pBedMPa: number;
}

export class ActivatorModel {
  readonly burner = new Burner({ volume: 3, wallArea: 14, wallMass: 1500, wallCp: 1000, flueGasToWallHTC: 15, wallToAmbientHTC: 6, flameOutLimit: 5e4 }, 293.15);
  /** gastemperatuur na de menging met secundaire lucht = "furnace outlet" (°C) */
  tFurnaceOut = 20;
  /** uitlaat preheater (fluidiseergas naar het grid) (°C) */
  tPreheater = 20;
  /** rookgas na preheater, voor de annulus, en na de annulus (schoorsteen) (°C) */
  tFlueAnnulusIn = 20;
  tStack = 20;
  /** bedtemperatuur (°C): één lumped massa van katalysator + binnenvat */
  tBed = 20;
  /** warmte naar het bed (W), voor de display */
  qBed = 0;
  qBurn = 0;
  flameMain = false;
  /** UV-scanners zien pilot- of hoofdvlam */
  get flameSeen(): boolean { return this.flameMain || this.pilotLit; }
  pilotLit = false;
  lambda = Infinity;
  // filter / vocht
  /** vervuiling interne filter S-2002 (0..~1; ΔP = base + foul·0,0075 MPa) */
  foul = 0.1;
  guardFoul = 0.05;
  /** adsorbeerd water in de katalysator (kg) en niveau in KO-pot V-2002 (%) */
  water = 0;
  koLevel = 0;
  /** katalysator in R-2001 en in S-2001 (kg), tote bin (kg) */
  inBed = 0;
  inLoad = 0;
  inTote = 0;
  /** activeringsgraad Cr3+ → Cr6+ (0..1): eenvoudige Arrhenius-integraal, alleen in lucht en droog */
  activation = 0;
  /** laatste mengzone-diagnose */
  flueCap = 0; // W/K
  /** gemeten rookgasdebiet (kg/s) */
  flueKgs = 0;

  step(dt: number, u: ActIn): void {
    // ── 1. VERBRANDING in de oven (Burner uit v28) ──────────────────────────────────────────────
    const airC = u.fan ? u.combNm3h : 0;
    const airS = u.fan ? u.secNm3h : 0;
    const nFuel = (u.fuelKgh / 3600) / 16.043e-3; // mol/s CH4
    const fuel: FuelStream = { comps: [{ s: FUELS.CH4, n: nFuel }], T: 300 };
    const airMol = airC / 3600 / NM3_PER_MOL;
    this.burner.step(dt, { fuel, airMol, airT: 273.15 + u.ambientC, ambientT: 273.15 + u.ambientC, pilotLightIsOn: u.pilotFlame });
    // een veel te arm of te rijk mengsel doet de vlam doven (naast de vuurlast-grens in Burner)
    if (this.burner.flameIsOn && (this.burner.lambda > 8 || this.burner.lambda < 0.85)) this.burner.flameOut = true;
    this.flameMain = this.burner.flameIsOn && u.fuelKgh > 1;
    this.pilotLit = u.pilotFlame;
    this.lambda = this.burner.lambda;
    this.qBurn = this.burner.firingDuty;

    // ── 2. MENGEN met secundaire lucht (enthalpiebalans: Σ Ḣ_in = Ḣ_uit) ───────────────────────
    const hot = this.flueMix();
    const secMol = airS / 3600 / NM3_PER_MOL;
    const sec: Mix = { n: secMol, a: secMol * (0.21 * SP.O2.a + 0.79 * SP.N2.a), b: secMol * (0.21 * SP.O2.b + 0.79 * SP.N2.b) };
    // zonder stroming door de oven (ventilator uit) staat het gas stil: geen menging
    const total: Mix = { n: hot.n + sec.n, a: hot.a + sec.a, b: hot.b + sec.b };
    let tMix = u.ambientC;
    if (total.n > 1e-6) {
      const h = enthalpyFlow(hot, this.burner.Tg) + enthalpyFlow(sec, 273.15 + u.ambientC);
      tMix = tempFromEnthalpy(total, h) - 273.15;
    }
    // transportvertraging/thermische massa leidingwerk en refractory achter de oven: τ ≈ 20 s
    this.tFurnaceOut += (tMix - this.tFurnaceOut) * (1 - Math.exp(-dt / 20));
    this.flueCap = total.n > 1e-6 ? cpFlow(total, 273.15 + this.tFurnaceOut) : 0; // W/K (n·cp)
    this.flueKgs = ((airC + airS) / 3600) * RHO_N.air + u.fuelKgh / 3600;

    // ── 3. PREHEATER: fluidiseergas wordt door het rookgas verwarmd (ε = 0,8) ───────────────────
    const cpGas = 1060; // J/kg/K, gemiddeld voor lucht/N2 tussen 20 en 800 °C
    const gasKgs = u.gasKgh / 3600;
    const tGasIn = u.ambientC;
    const tPreTarget = gasKgs > 1e-6 ? tGasIn + 0.8 * (this.tFurnaceOut - tGasIn) : this.tFurnaceOut;
    this.tPreheater += (tPreTarget - this.tPreheater) * (1 - Math.exp(-dt / 25));
    const qPre = gasKgs * cpGas * (this.tPreheater - tGasIn); // W, door het rookgas geleverd
    const cFlue = Math.max(this.flueCap, 1);
    this.tFlueAnnulusIn = this.tFurnaceOut - qPre / cFlue;

    // ── 4. ANNULUS: warmteoverdracht rookgas → bed (ε-NTU) ───────────────────────────────────────
    const UA_ANN = 1500; // W/K
    const eps = 1 - Math.exp(-UA_ANN / cFlue);
    const qAnn = this.flueCap > 1 ? eps * cFlue * (this.tFlueAnnulusIn - this.tBed) : 0;
    this.tStack = this.tFlueAnnulusIn - qAnn / cFlue;
    if (this.flueCap <= 1) this.tStack = this.tBed;

    // ── 5. BED: C·dT/dt = Q_annulus + Q_fluidiseergas − verlies ───────────────────────────────────
    //    C = binnenvat (staal, 1,8 MJ/K) + katalysator (≈ 1 kJ/kg/K); Euler met één stap (τ ≫ dt)
    const C = 1.8e6 + this.inBed * 1000;
    const qGas = gasKgs * cpGas * (this.tPreheater - this.tBed); // het fluidiseergas verlaat het bed op bedtemperatuur
    const UA_LOSS = 45; // W/K (geïsoleerde buitenvat)
    const qLoss = UA_LOSS * (this.tBed - u.ambientC);
    // vochtverdamping: het adsorbeerde water kookt boven 80 °C af (latente warmte 2,3 MJ/kg)
    const evap = this.water > 0 ? this.water * 0.003 * Math.max(0, (this.tBed - 80) / 100) : 0; // kg/s
    this.water = Math.max(0, this.water - evap * dt);
    this.koLevel = Math.min(100, this.koLevel + (evap * dt) / 0.35); // 350 kg ≙ 100 % V-2002 (0,35 m³)
    const qEvap = evap * 2.3e6;
    this.qBed = qAnn + qGas;
    this.tBed += (dt * (qAnn + qGas - qLoss - qEvap)) / C;
    this.tBed = Math.max(u.ambientC - 1, this.tBed);

    // ── 6. FILTERS: stof uit het bed vervuilt S-2002 evenredig met v² (fijn stof) ────────────────
    const v = this.inBed > 1 ? fluidVelocity(u.gasKgh, RHO_N.air, this.tBed, u.pBedMPa) : 0;
    this.foul += dt * 2.6e-4 * (v / 6) ** 2; // dx/dt = k·v²: na ≈ 30 min van 0,1 naar ≈ 0,8
    this.guardFoul += dt * 1.0e-6 * (v / 6);
    // ── 7. ACTIVERING: Cr3+ → Cr6+  dX/dt = k(T)(1−X), k = A·exp(−Ea/RT), alleen in lucht en droog ─
    if (this.inBed > 1 && u.airFrac > 0.5 && this.water < 0.5) {
      const T = this.tBed + 273.15;
      const k = 1.6e4 * Math.exp(-15000 / T) * u.airFrac; // 1/s: bij 595 °C ≈ 5e-4 (τ ≈ 33 min), bij 845 °C ≈ 2e-2, onder 400 °C verwaarloosbaar
      this.activation += dt * k * (1 - this.activation);
    }
  }

  /** mengsel-coëfficiënten (n, a, b) van het rookgas uit de oven */
  private flueMix(): Mix {
    let n = 0, a = 0, b = 0;
    for (const [k, v] of Object.entries(this.burner.flue) as [keyof typeof SP, number][]) { n += v; a += v * SP[k].a; b += v * SP[k].b; }
    return { n, a, b };
  }

  /** lading: katalysator van de drums naar het laadvat S-2001 */
  loadVessel(kg: number): void { this.inLoad += kg; }
  /** zwaartekrachtoverdracht S-2001 → R-2001 (kg/s) of R-2001 → tote bin */
  transfer(from: 'load' | 'bed', dt: number, kgPerS = 2.5): number {
    if (from === 'load') {
      const m = Math.min(this.inLoad, kgPerS * dt);
      this.inLoad -= m; this.inBed += m;
      this.water += m * 0.045; // verse Cr-katalysator is hygroscopisch (≈ 4,5 gew% water)
      return m;
    }
    const m = Math.min(this.inBed, kgPerS * dt);
    this.inBed -= m; this.inTote += m;
    return m;
  }
}
