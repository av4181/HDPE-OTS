import { describe, expect, it } from 'vitest';
import { Hydrocyclone } from '../src/model';

describe('Hydrocyclone (D-SPICE)', () => {
  const hc = new Hydrocyclone({ liners: 10 });
  it('debiet volgt Q = Av·√(ΔP/ρ)', () => {
    const q = hc.inletFlow(2e5, 1000).m / 1000; // m³/s
    expect(q).toBeCloseTo(9.11e-5 * 10 * Math.sqrt(2e5 / 1000), 4);
  });
  it('reject ratio stijgt met PDR en blijft in 0–100 %', () => {
    expect(hc.rejectRatio(0)).toBe(0);
    expect(hc.rejectRatio(5)).toBeGreaterThan(hc.rejectRatio(2));
    expect(hc.rejectRatio(50)).toBeLessThanOrEqual(100);
  });
  it('massabalans in = uit + reject', () => {
    const s = hc.solve(10e5, 4e5, 6e5, 850);
    expect(s.flowIn).toBeCloseTo(s.flowOut + s.flowRej, 9);
    expect(s.pdr).toBeCloseTo((10 - 6) / (10 - 4), 9);
  });
  it('sep_method zonder geldige efficiëntie valt terug op geen scheiding', () => {
    const none = new Hydrocyclone({ sepMethod: 'efficiency', effic: 1.5 });
    expect(none.sepMethod).toBe('none');
    expect(none.split(0.2, 5).wLightRej).toBe(0.2);
    const eff = new Hydrocyclone({ sepMethod: 'efficiency', effic: 0.9 });
    const r = eff.split(0.02, 10);
    expect(r.wLightRej).toBeGreaterThan(0.02);
    expect(0.1 * r.wLightRej + 0.9 * r.wLightOut).toBeCloseTo(0.02, 9);
  });
  it('Av volgt uit de referentietoestand: ṁ₀/√(ρ₀·ΔP₀) en het debiet komt bij ΔP₀ terug', () => {
    const c = new Hydrocyclone({ liners: 8, refMassFlow: 0.4, refDp: 2.2e5, refDensity: 700 });
    expect(c.av).toBeCloseTo(0.4 / Math.sqrt(700 * 2.2e5), 12);
    expect(c.inletFlow(2.2e5, 700).m).toBeCloseTo(8 * 0.4, 2);
  });
  it('ActiveLiners: minder liners geven bij gelijke ΔP minder debiet, en dpForFlow is de inverse', () => {
    const c = new Hydrocyclone({ liners: 10, refMassFlow: 0.3, refDp: 2e5, refDensity: 800 });
    const full = c.inletFlow(2e5, 800).m;
    c.activeLiners = 5;
    expect(c.inletFlow(2e5, 800).m).toBeCloseTo(full / 2, 2);
    const m = 0.9;
    expect(c.inletFlow(c.dpForFlow(m, 800), 800).m).toBeCloseTo(m, 2);
  });
});
