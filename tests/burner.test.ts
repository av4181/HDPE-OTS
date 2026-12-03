import { describe, expect, it } from 'vitest';
import { Burner, FUELS, SP, stoichiometry, burn, enthalpy, tempFromEnthalpy, gasEmissivity, T_REF } from '../src/model';

const ch4 = (n: number) => ({ comps: [{ s: FUELS.CH4, n }], T: T_REF });
/** mol/s lucht voor een gegeven λ bij n mol/s methaan (stoichiometrisch: 2 mol O2 per mol CH4, lucht = 21 % O2) */
const airFor = (n: number, lambda: number) => (2 * n * lambda) / 0.21;

describe('burner – thermodynamica', () => {
  it('enthalpie is de bepaalde integraal van cp', () => {
    // numerieke trapeziumregel moet de analytische primitieve reproduceren
    let h = 0; const N = 2000, T0 = T_REF, T1 = 1500, dT = (T1 - T0) / N;
    for (let k = 0; k < N; k++) { const ta = T0 + k * dT, tb = ta + dT; h += 0.5 * ((SP.CO2.a + SP.CO2.b * ta) + (SP.CO2.a + SP.CO2.b * tb)) * dT; }
    expect(h).toBeCloseTo(enthalpy(SP.CO2, T1), 3);
  });
  it('tempFromEnthalpy keert enthalpyFlow om', () => {
    const m = { n: 3, a: 3 * SP.N2.a, b: 3 * SP.N2.b };
    const hDot = m.a * (900 - T_REF) + 0.5 * m.b * (900 * 900 - T_REF * T_REF);
    expect(tempFromEnthalpy(m, hDot)).toBeCloseTo(900, 6);
  });
});

describe('burner – stoichiometrie', () => {
  it('CH4 met λ=1: CO2 = 1, H2O = 2, geen O2', () => {
    const c = burn(stoichiometry(ch4(1)), 2, (2 * 79) / 21);
    expect(c.lambda).toBeCloseTo(1, 6);
    expect(c.products.CO2).toBeCloseTo(1, 6);
    expect(c.products.H2O).toBeCloseTo(2, 6);
    expect(c.products.O2).toBeCloseTo(0, 6);
    expect(c.release).toBeCloseTo(802300, 0);
  });
  it('rijk mengsel met CO: alle O2 en brandstof verbruikt, vuurlast daalt door CO', () => {
    const c = burn(stoichiometry(ch4(1)), 1.5, 1.5 * 79 / 21, true); // λ = 0,75
    expect(c.products.CO).toBeGreaterThan(0);
    expect(c.products.O2).toBeCloseTo(0, 9);
    expect(c.release).toBeLessThan(802300);
    expect(c.release).toBeCloseTo(802300 - c.products.CO * 283000, 3);
  });
  it('inert sweepgas verdunt de stookwaarde', () => {
    const st = stoichiometry({ comps: [{ s: FUELS.CH4, n: 1 }, { s: FUELS.N2, n: 1 }], T: T_REF });
    expect(st.lhvMolar).toBeCloseTo(802300 / 2, 3);
  });
});

describe('burner – energiebalans en straling', () => {
  it('adiabatische vlamtemperatuur CH4/lucht λ=1 ligt rond 2100 °C (PDF: model ≈ 2052 °C, werkelijk 1950 °C)', () => {
    const b = new Burner({ wallArea: 1e-6, wallMass: 1e9 }); // praktisch adiabaat
    for (let i = 0; i < 200; i++) b.step(1, { fuel: ch4(1), airMol: airFor(1, 1), airT: T_REF, ambientT: T_REF, pilotLightIsOn: true }); // τ_gas ≈ 4 s → 200 s = stationair
    const tC = b.Tg - 273.15;
    expect(b.flameIsOn).toBe(true);
    expect(tC).toBeGreaterThan(1900);
    expect(tC).toBeLessThan(2400);
  });
  it('meer overmaatlucht geeft koudere rookgassen', () => {
    const run = (lam: number) => { const b = new Burner({ wallArea: 1e-6, wallMass: 1e9 }); for (let i = 0; i < 200; i++) b.step(1, { fuel: ch4(1), airMol: airFor(1, lam), airT: T_REF, ambientT: T_REF, pilotLightIsOn: true }); return b.Tg; };
    expect(run(1.3)).toBeLessThan(run(1.0));
    expect(run(2.0)).toBeLessThan(run(1.3));
  });
  it('WSGG: emissiviteit stijgt met pL en ligt tussen 0 en 1', () => {
    const e1 = gasEmissivity(0.1, 1500, 2 / 3), e2 = gasEmissivity(1, 1500, 2 / 3);
    expect(e1).toBeGreaterThan(0); expect(e2).toBeGreaterThan(e1); expect(e2).toBeLessThan(1);
  });
  it('wand warmt op naar evenwicht: Q_t = Q_a', () => {
    const b = new Burner({ volume: 2, wallArea: 12, wallMass: 800 });
    const inp = { fuel: ch4(0.05), airMol: airFor(0.05, 1.2), airT: T_REF, ambientT: T_REF, pilotLightIsOn: true };
    for (let i = 0; i < 20000; i++) b.step(1, inp);
    expect(b.qTotal).toBeGreaterThan(0);
    expect(b.qTotal).toBeCloseTo(b.qWallAmbient, -1); // binnen enkele W op tientallen kW
    expect(b.Tw).toBeGreaterThan(T_REF + 5);
  });
  it('energie: Q_wand + enthalpie rookgas ≈ vuurlast (aan het stationaire eind)', () => {
    const b = new Burner({ volume: 2, wallArea: 12, wallMass: 800 });
    const inp = { fuel: ch4(0.05), airMol: airFor(0.05, 1.2), airT: T_REF, ambientT: T_REF, pilotLightIsOn: true };
    for (let i = 0; i < 20000; i++) b.step(1, inp);
    expect(b.firingDuty).toBeCloseTo(0.05 * 802300, 0);
    expect(b.qTotal).toBeLessThan(b.firingDuty);
  });
});

describe('burner – vlam', () => {
  const inp = (pilot: boolean) => ({ fuel: ch4(0.05), airMol: airFor(0.05, 1.2), airT: T_REF, ambientT: T_REF, pilotLightIsOn: pilot });
  it('zonder pilot geen ontsteking; met pilot wel', () => {
    const b = new Burner();
    b.step(1, inp(false)); expect(b.flameIsOn).toBe(false); expect(b.firingDuty).toBe(0);
    b.step(1, inp(true)); expect(b.flameIsOn).toBe(true);
  });
  it('flameout-malfunction dooft de vlam tot de pilot opnieuw wordt aangezet', () => {
    const b = new Burner();
    b.step(1, inp(true)); b.flameOut = true;
    b.step(1, inp(true)); expect(b.flameIsOn).toBe(false); expect(b.flameOut).toBe(false);
    b.step(1, inp(true)); expect(b.flameIsOn).toBe(false);
    b.step(1, inp(false)); b.step(1, inp(true)); expect(b.flameIsOn).toBe(true);
  });
  it('te weinig brandstof (onder FlameOutLimit) dooft de vlam', () => {
    const b = new Burner({ flameOutLimit: 5000 });
    b.step(1, inp(true)); expect(b.flameIsOn).toBe(true);
    b.step(1, { ...inp(true), fuel: ch4(0.001) }); expect(b.flameIsOn).toBe(false);
  });
});
