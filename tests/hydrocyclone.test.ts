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
});
