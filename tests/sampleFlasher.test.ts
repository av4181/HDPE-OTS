import { describe, expect, it } from 'vitest';
import { ScenarioEngine } from '../src/scenarios/engine';
import { ZG_STARTUP } from '../src/scenarios/zgStartup';

const run = (c: { plant: { tick(dt: number): void } }, s: number) => { for (let i = 0; i < s * 2; i++) c.plant.tick(0.5); };

describe('SEQ-4052 sample flasher', () => {
  it('koude opstart: lijnen dicht, geen GC-monsters tot de sequentie loopt', () => {
    const e = new ScenarioEngine(ZG_STARTUP); const c = e.t;
    expect(c.sample[0].ok()).toBe(false);
    expect(c.plant.dc('XV-30127').pv).toBe(0);
    run(c, 2400);
    expect(c.startup.gc[0].lastAt).toBe(-1); // geen monster → geen analyse
  });
  it('START opent XV-30127 + analyzerlijn, XV-40060 slaat, druk pendelt; STOP blaast leeg en sluit', () => {
    const e = new ScenarioEngine(ZG_STARTUP); const c = e.t, l = c.sample[0];
    l.seq.run('START'); run(c, 120);
    expect(l.seq.state).toBe('Running'); expect(l.seq.stepIndex).toBe(2);
    expect(l.ok()).toBe(true);
    expect(c.plant.dc('UZV-56A1').pv).toBe(1);
    const ps: number[] = []; for (let i = 0; i < 200; i++) { c.plant.tick(0.5); ps.push(c.plant.ai('PI-40062').pv); }
    expect(Math.max(...ps)).toBeGreaterThan(0.9); expect(Math.min(...ps)).toBeLessThan(0.6);
    expect(l.strokes).toBeGreaterThan(2);
    expect(l.seq.run('STOP').ok).toBe(true); run(c, 120);
    expect(l.seq.state).toBe('Complete'); expect(l.isol.pv).toBe(0); expect(l.ok()).toBe(false);
  });
  it('GC levert na START een eerste analyse', () => {
    const e = new ScenarioEngine(ZG_STARTUP); const c = e.t;
    c.sample.forEach((l) => l.seq.run('START')); run(c, 1500);
    expect(c.startup.gc[0].lastAt).toBeGreaterThan(0);
  });
  it('FIC-30060 kan in CAS (faceplate-keuze)', () => {
    const e = new ScenarioEngine(ZG_STARTUP);
    expect(e.t.plant.pid('FIC-30060').casSpProvider).not.toBeNull();
  });
  it('koude opstart: geen alarmen en geen SAS-vragen in de eerste 40 minuten', () => {
    const e = new ScenarioEngine(ZG_STARTUP); const c = e.t;
    expect(c.degas.seq.A.running).toBe(false);
    run(c, 2400);
    expect([...c.plant.alarms.alarms.values()].map((a) => `${a.def?.module} ${a.def?.param}`)).toEqual([]);
  });
});
