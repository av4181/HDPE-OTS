import { describe, expect, it } from 'vitest';
import { buildCatalyst } from '../src/scenarios/catalyst';

describe('filter changeover sequences', () => {
  it('HP and LP filters: START lines up A, SWITCH moves duty to B and cleans A', () => {
    const c = buildCatalyst();
    const run = (s: number): void => { for (let i = 0; i < s * 2; i++) c.plant.tick(0.5); };
    run(120);
    for (const f of c.filters) {
      expect(f.seq.state).toBe('Complete');
      expect(c.plant.dc(f.tags.inl[0]).pv).toBe(1);
      expect(f.duty).toBe(0);
      f.foul[0] = 0.5;
      expect(f.seq.run('SWITCH').ok).toBe(true);
    }
    run(300);
    for (const f of c.filters) {
      expect(f.seq.state).toBe('Complete');
      expect(f.duty).toBe(1);
      expect(c.plant.dc(f.tags.inl[1]).pv).toBe(1);
      expect(c.plant.dc(f.tags.inl[0]).pv).toBe(0);
      expect(f.foul[0]).toBeLessThan(0.1);
    }
  });
});
