import { describe, expect, it } from 'vitest';
import { buildCatalyst } from '../src/scenarios/catalyst';
describe('solids in control', () => {
  it('dichtheid blijft nominaal en DIC regelt LSR bij verstoring', () => {
    const t = buildCatalyst();
    for (let i = 0; i < 2400; i++) t.plant.tick(0.5);
    expect(Math.abs(t.plant.ai('DI-30131').pv - 560)).toBeLessThan(8);
    expect(t.plant.pid('FIC-30103').actual).toBe('CAS');
    t.plant.pid('DIC-30131').setSp(540);
    for (let i = 0; i < 7200; i++) t.plant.tick(0.5);
    expect(t.plant.pid('FIC-30103').pv).toBeGreaterThan(6100);
  });
});
