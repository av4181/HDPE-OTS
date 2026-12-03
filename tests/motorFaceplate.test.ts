import { describe, expect, it } from 'vitest';
import { buildCatalyst } from '../src/scenarios/catalyst';
import { SKETCHES } from '../src/scenarios/screens';

describe('motor/pomp-bediening (LOCAL/REMOTE, Modelock Override)', () => {
  const dev = () => buildCatalyst().plant.dc('HS-50026B');
  it('LOCAL weigert operator-commando’s', () => {
    const d = dev();
    d.local = true;
    expect(d.setSp(0).ok).toBe(false);
    d.local = false;
    expect(d.setSp(0).ok).toBe(true);
  });
  it('CAS blokkeert de operator tenzij Modelock Override aanstaat', () => {
    const d = dev();
    d.setMode('CAS');
    expect(d.setSp(1 - d.sp as 0 | 1).ok).toBe(false);
    d.modelockOverride = true;
    expect(d.setSp(1 - d.sp as 0 | 1).ok).toBe(true);
  });
  it('resetFail wist de failure state', () => {
    const d = dev();
    d.failActive = true;
    d.resetFail();
    expect(d.failActive).toBe(false);
  });
});

describe('L2-tegels', () => {
  it('elke tegel verwijst naar een bestaand scherm', () => {
    const ids = new Set(SKETCHES.map((s) => s.id));
    const lp = SKETCHES.find((s) => s.id === 'LPSEP')!;
    const tiles = lp.items.filter((i) => i.t === 'tile');
    expect(tiles.length).toBeGreaterThanOrEqual(6);
    for (const t of tiles) expect(ids.has((t as { to: string }).to), (t as { to: string }).to).toBe(true);
  });
  it('de zes nieuwe schermen zijn L3 met LPSEP als parent', () => {
    for (const id of ['LPSR2', 'LPSR1', 'LPREC', 'LIR', 'HPCOND', 'HPREC']) {
      const s = SKETCHES.find((x) => x.id === id)!;
      expect(s.level).toBe(3);
      expect(s.parent).toBe('LPSEP');
    }
  });
});
