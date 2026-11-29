import { describe, expect, it } from 'vitest';
import { buildCatalyst } from '../src/scenarios/catalyst';

const run = (c: ReturnType<typeof buildCatalyst>, s: number) => { for (let i = 0; i < s / 0.5; i++) c.plant.tick(0.5); };

describe('V-3002 surge tank (koelsysteem)', () => {
  it('start stationair rond 50 % en 0,5 barg', () => {
    const c = buildCatalyst(); run(c, 600);
    expect(c.plant.ai('LI-30221').pv).toBeGreaterThan(45);
    expect(c.plant.ai('LI-30221').pv).toBeLessThan(55);
    expect(c.plant.pid('PIC-30222').pv).toBeGreaterThan(0.45);
    expect(c.plant.pid('PIC-30222').pv).toBeLessThan(0.55);
  });
  it('lek in de lus: LIC + make-up houden het niveau; zonder gepolijst water zakt het niveau en trippen de pompen', () => {
    const c = buildCatalyst(); c.cool.process.leak = 3; run(c, 1800);
    expect(Math.abs(c.plant.ai('LI-30221').pv - 50)).toBeLessThan(8);
    c.cool.process.waterSupply = 0; c.cool.process.leak = 10; run(c, 6000);
    expect(c.plant.ai('LI-30221').pv).toBeLessThan(15);
    expect(c.plant.dc('P-3004A').pv).toBe(0);
    expect(c.plant.alarms.alarms.has('LI-30221/LO_LO_ALM')).toBe(true);
  });
  it('pomp P-3004 uit → reactor verliest mantelkoeling', () => {
    const c = buildCatalyst(); run(c, 300);
    const t0 = c.rx[0].T; c.plant.dc('P-3004A').casCommand(0); run(c, 900);
    expect(c.rx[0].T).toBeGreaterThan(t0 + 1);
  });
});
