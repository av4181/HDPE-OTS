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
  it('elke groep heeft ≤ 8 pennen en unieke id', () => {
    expect(new Set(TREND_GROUPS.map((g) => g.id)).size).toBe(TREND_GROUPS.length);
    TREND_GROUPS.forEach((g) => expect(g.pens.length).toBeLessThanOrEqual(8));
  });
});
