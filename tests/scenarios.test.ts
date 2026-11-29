import { describe, expect, it } from 'vitest';
import { ScenarioEngine } from '../src/scenarios/engine';
import { SCENARIOS } from '../src/scenarios/library';

const def = (id: string) => SCENARIOS.find((s) => s.id === id)!;
function run(e: ScenarioEngine, seconds: number, dt = 0.5): void {
  for (let i = 0; i < seconds / dt; i++) e.t.plant.tick(dt);
}
const ack = (e: ScenarioEngine) => e.t.plant.alarms.ackAllVisible();

describe('S1 – surge tank make-up vol open', () => {
  it('niets doen: niveau loopt naar HI_HI, lage score', () => {
    const e = new ScenarioEngine(def('S1-SURGE-HI'));
    run(e, 2400);
    expect(e.t.plant.alarms.alarms.has('LI-30221/HI_HI_ALM')).toBe(true);
    expect(e.percent).toBeLessThan(30);
  });
  it('goede operator: bevestigt, sluit XV-30220 → hoge score', () => {
    const e = new ScenarioEngine(def('S1-SURGE-HI'));
    for (let i = 0; i < 4000 && !e.t.plant.alarms.alarms.get('LI-30221/HI_ALM')?.active; i++) e.t.plant.tick(0.5);
    ack(e);
    e.t.plant.dc('XV-30220').casCommand(0);
    run(e, 900);
    expect(e.percent).toBeGreaterThanOrEqual(80);
    expect(e.debrief().join('\n')).toMatch(/Score/);
  });
});

describe('S2 – verlies koelwater', () => {
  it('niets doen: pompen trippen en reactor wordt te heet', () => {
    const e = new ScenarioEngine(def('S2-COOLANT-LOSS'));
    run(e, 3600);
    expect(e.t.plant.dc('P-3004A').pv).toBe(0);
    expect(e.percent).toBeLessThan(40);
  });
  it('goede operator killt beide reactoren', () => {
    const e = new ScenarioEngine(def('S2-COOLANT-LOSS'));
    for (let i = 0; i < 4000 && !e.t.plant.alarms.alarms.get('LI-30221/LO_ALM')?.active; i++) e.t.plant.tick(0.5);
    ack(e);
    e.t.plant.dc('XV-30110').casCommand(1);
    e.t.plant.dc('XV-30150').casCommand(1);
    run(e, 3000);
    expect(e.percent).toBeGreaterThanOrEqual(75);
  });
});

describe('S3 – hoge reactortemperatuur', () => {
  it('niets doen: temperatuur loopt op', () => {
    const e = new ScenarioEngine(def('S3-HIGH-T'));
    const t0 = e.t.rx[0].T;
    run(e, 1500);
    expect(Math.max(e.t.rx[0].T, e.t.rx[1].T)).toBeGreaterThan(t0 + 3);
    expect(e.percent).toBeLessThan(50);
  });
  it('goede operator: ethyleen terugnemen houdt temperatuur onder controle', () => {
    const e = new ScenarioEngine(def('S3-HIGH-T'));
    run(e, 200);
    ack(e);
    e.t.plant.pid('FIC-30102').setSp(10500);
    e.t.plant.pid('FIC-30142').setSp(10000);
    run(e, 2500);
    expect(e.percent).toBeGreaterThanOrEqual(70);
  });
});

describe('S4 – SAS A lekkende bodemklep', () => {
  it('niets doen: SAS A stopt via leaktest, V-4001 loopt vol', () => {
    const e = new ScenarioEngine(def('S4-SAS-LEAK'));
    run(e, 2400);
    expect(e.t.degas.seq.A.state).toBe('STOPPED');
    expect(e.t.degas.proc.hpLevelPct).toBeGreaterThan(85);
    expect(e.percent).toBeLessThan(60);
  });
  it('goede operator: alarm bevestigen, ethyleen terugnemen', () => {
    const e = new ScenarioEngine(def('S4-SAS-LEAK'));
    run(e, 400);
    expect(e.t.plant.alarms.alarms.get('UZV-40102A/AL_LEAKTEST_FILL')?.active).toBe(true);
    ack(e);
    e.t.plant.pid('FIC-30102').setSp(8500);
    e.t.plant.pid('FIC-30142').setSp(8000);
    run(e, 3000);
    expect(e.percent).toBeGreaterThanOrEqual(80);
  });
});
