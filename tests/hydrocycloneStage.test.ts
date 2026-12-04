import { describe, expect, it } from 'vitest';
import { HydrocycloneStage, STAGE_DESIGN, type StageIn } from '../src/model/hydrocycloneStage';
import { buildCatalyst } from '../src/scenarios/catalyst';

const base: StageIn = { phiIn: 0.2495, rhoLiq: 475, qOver: 130, posUnder: 50, nRatio: 1, pReactor: 37.5, circ: true };

describe('hydrocycloon-trap (ontwerppunt)', () => {
  const st = new HydrocycloneStage();
  const o = st.solve(base);
  it('geeft het ontwerppunt uit de sizing basis', () => {
    expect(o.qIn).toBeCloseTo(207, 0);
    expect(o.dpCyc).toBeGreaterThan(1.1); expect(o.dpCyc).toBeLessThan(1.4);
    expect(o.wIn).toBeCloseTo(39.9, 0);
    expect(o.wUnder).toBeGreaterThan(44); expect(o.wUnder).toBeLessThan(48);
    expect(o.wOver).toBeGreaterThan(34); expect(o.wOver).toBeLessThan(38);
    expect(o.pIn).toBeGreaterThan(28); expect(o.pIn).toBeLessThan(42);
  });
  it('vaste-stoffractie naar de onderloop volgt het ontwerp (η ≈ 0,445)', () => {
    expect(o.eta).toBeGreaterThan(0.4); expect(o.eta).toBeLessThan(0.5);
  });
  it('klep verder dicht: minder onderloop, dikkere onderloop, lagere ΔP', () => {
    const c = st.solve({ ...base, posUnder: 30 }, 30);
    expect(c.qUnder).toBeLessThan(o.qUnder); expect(c.wUnder).toBeGreaterThan(o.wUnder); expect(c.dpCyc).toBeLessThan(o.dpCyc);
  });
  it('pomp sneller: ΔP ∝ Q², hogere pompdruk', () => {
    const c = st.solve({ ...base, qOver: 156, nRatio: 1.2 });
    expect(c.dpCyc / o.dpCyc).toBeCloseTo((c.qIn / o.qIn) ** 2, 1);
    expect(c.pDisch).toBeGreaterThan(o.pDisch);
  });
  it('pomp uit: alles via de onderloop, solids onderloop = voeding', () => {
    const c = st.solve({ ...base, qOver: 0, nRatio: 0 });
    expect(c.wUnder).toBeCloseTo(c.wIn, 0);
  });
});

describe('hydrocycloon-trap in de simulator', () => {
  it('operator-acties werken door tot op de instrumenten', () => {
    const t = buildCatalyst(), p = t.plant;
    const run = (sec: number) => { for (let i = 0; i < sec * 2; i++) p.tick(0.5); };
    run(300);
    const q0 = p.ai('FI-30182').pv, w0 = p.ai('QI-30183').pv, dp0 = p.ai('PDI-30181').pv;
    expect(Math.abs(p.pid('FIC-30181').pv - 130)).toBeLessThan(8);
    expect(p.pid('SIC-30143').actual).toBe('CAS');
    expect(dp0).toBeGreaterThan(1.0); expect(dp0).toBeLessThan(1.6);
    // klep dichter → onderloop daalt, onderloop-solids stijgen
    p.pid('HIC-30175A').setOut(30);
    run(150);
    expect(p.ai('FI-30182').pv).toBeLessThan(q0 - 15);
    expect(p.ai('QI-30183').pv).toBeGreaterThan(w0);
    // overloop-SP omhoog → toerental en ΔP stijgen
    const dp1 = p.ai('PDI-30181').pv;
    p.pid('FIC-30181').setSp(160);
    run(240);
    expect(p.pid('SIC-30143').pv).toBeGreaterThan(900);
    expect(p.ai('PDI-30181').pv).toBeGreaterThan(dp1);
    // pomp uit → overloop 0
    p.dc('HS-30143').setSp(0);
    run(120);
    expect(p.pid('FIC-30181').pv).toBeLessThan(5);
  });
});
