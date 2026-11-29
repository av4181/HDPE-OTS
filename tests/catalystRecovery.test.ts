import { describe, expect, it } from 'vitest';
import { buildCatalyst } from '../src/scenarios/catalyst';

const run = (c: ReturnType<typeof buildCatalyst>, s: number) => { for (let i = 0; i < s * 2; i++) c.plant.tick(0.5); };

describe('catalyst: leeggelopen V-3009 en herstel via SEQ-3050', () => {
  it('V-3009 loopt leeg, pomp trip en C&E sluit FV-30060 / XV-30062', () => {
    const c = buildCatalyst();
    run(c, 3 * 3600);
    expect(c.plant.ai('LT-30060').pv).toBeLessThan(6);
    expect(c.ce.effectActive('close FV-30060')).toBe(true);
    expect(c.dc['XV-30062'].blocking.length).toBeGreaterThan(0);
  });

  it('CAT_SEL blijft op Ziegler tijdens de lock (geen interlock-trip) en de sequentie blijft cyclisch vullen', () => {
    const c = buildCatalyst();
    run(c, 3 * 3600);
    expect(c.startSeq('SEQ-3050B (Zg)')).toBe(true);
    run(c, 1.5 * 3600);
    expect(c.dc['HS-30129'].sp).toBe(1);
    expect(c.plant.alarms.alarms.get('HS-30129/INTERLOCK_ALM')?.active ?? false).toBe(false);
    // lock weigert een handmatige wijziging
    expect(c.dc['HS-30129'].setSp(0).ok).toBe(false);
    expect(c.plant.ai('LT-30060').pv).toBeGreaterThan(15);
  });

  it('operator herstelt: pomp starten wist het C&E en de catalystflow komt terug; dagtank is bij te vullen', () => {
    const c = buildCatalyst();
    run(c, 3 * 3600);
    c.startSeq('SEQ-3050B (Zg)');
    run(c, 1200);
    c.dc['P-3008B'].setSp(1);
    run(c, 600);
    expect(c.dc['P-3008B'].pv).toBe(1);
    expect(c.ce.effectActive('close FV-30060')).toBe(false);
    c.plant.pid('FIC-30060').setMode('CAS');
    run(c, 900);
    expect(c.process.pureKgh).toBeGreaterThan(0.5);
    c.process.zgVol = 0.2;
    c.chargeDayTank('ZG');
    expect(c.plant.ai('LT-30052').pv).toBeGreaterThan(85);
  });
});
