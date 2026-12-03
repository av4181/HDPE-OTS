import { describe, expect, it } from 'vitest';
import { ScenarioEngine } from '../src/scenarios/engine';
import { ZG_STARTUP } from '../src/scenarios/zgStartup';
import { TREND_GROUPS, penPath } from '../src/ui/trendGroups';

describe('trendgroepen', () => {
  const e = new ScenarioEngine(ZG_STARTUP);
  const hist = e.t.plant.historian;
  it('alle pennen bestaan in de historian', () => {
    const missing = TREND_GROUPS.flatMap((g) => g.pens.map(penPath).filter((p) => !hist.params.has(p)).map((p) => `${g.id}:${p}`));
    expect(missing).toEqual([]);
  });
  it('activatorgroepen bestaan en zijn bruikbaar', () => {
    const ids = TREND_GROUPS.map((g) => g.id);
    expect(ids).toEqual(expect.arrayContaining(['ACT1', 'ACT2', 'ACT3']));
  });
  it('de historian dunt zijn data zodat 24 uur zichtbaar blijft', () => {
    const h2 = new (hist.constructor as new () => typeof hist)();
    h2.register({ path: 'X/AI1/OUT.CV', module: 'X', label: 'x', eu: '', lo: 0, hi: 1, get: () => 1 });
    for (let i = 0; i < 2 * 3600 * 24 / 2 + 10; i++) h2.sample(i * 2000);
    const span = (h2.times[h2.times.length - 1] - h2.times[0]) / 3600000;
    expect(span).toBeGreaterThan(23);
    expect(h2.times.length).toBeLessThan(23000);
  });
  it('elke groep heeft ≤ 8 pennen en unieke id', () => {
    expect(new Set(TREND_GROUPS.map((g) => g.id)).size).toBe(TREND_GROUPS.length);
    TREND_GROUPS.forEach((g) => expect(g.pens.length).toBeLessThanOrEqual(8));
  });
});
