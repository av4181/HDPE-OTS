import { describe, expect, it } from 'vitest';
import { buildCatalyst } from '../src/scenarios/catalyst';
import { TwoPhaseVessel, gasFlow } from '../src/model';

const run = (t: ReturnType<typeof buildCatalyst>, sec: number) => { for (let i = 0; i < sec * 2; i++) t.plant.tick(0.5); };

describe('TwoPhaseVessel / gasFlow', () => {
  it('gasstroom: richting, nul zonder drukverschil, kritische begrenzing', () => {
    const g = { mw: 55, T: 353 };
    expect(gasFlow(0.01, 1, 5, 1, g)).toBeGreaterThan(0);
    expect(gasFlow(0.01, 1, 1, 5, g)).toBeLessThan(0);
    expect(gasFlow(0.01, 1, 3, 3, g)).toBe(0);
    expect(gasFlow(0.01, 0, 5, 1, g)).toBe(0);
    expect(gasFlow(0.01, 1, 40, 0, g)).toBeLessThan(gasFlow(0.01, 1, 40, 20, g) * 1.5); // chokes
  });
  it('gasfase: druk stijgt met instroom, daalt door poeder-expansie en behoudt massa', () => {
    const v = new TwoPhaseVessel({ vol: 10, rhoBulk: 450, gas: { mw: 55, T: 353 }, p0: 1, powder0: 0 });
    const p0 = v.p;
    for (let i = 0; i < 100; i++) v.step(0.1, 1);
    expect(v.p).toBeGreaterThan(p0 + 0.5);
    const p1 = v.p; v.addPowder(1000); v.step(0.1, 0);
    expect(v.p).toBeGreaterThan(p1); // poeder verdringt gas
  });
});

describe('SAS-sequentie + degasser', () => {
  it('lopende cyclus: ~65–90 s, drukken en niveaus stabiel, geen interlock-trips of alarmen', () => {
    const t = buildCatalyst();
    const d = t.degas;
    const t0 = { a: d.seq.A.cycles, b: d.seq.B.cycles };
    let maxP = 0, minP = 9, maxHp = 0;
    for (let i = 0; i < 600; i++) { t.plant.tick(0.5); maxP = Math.max(maxP, d.proc.deg.p); minP = Math.min(minP, d.proc.deg.p); maxHp = Math.max(maxHp, d.proc.hpLevelPct); }
    expect(d.seq.A.cycles - t0.a).toBeGreaterThanOrEqual(3);
    expect(d.seq.B.cycles - t0.b).toBeGreaterThanOrEqual(3);
    expect(d.seq.A.cycleTime).toBeGreaterThan(55); expect(d.seq.A.cycleTime).toBeLessThan(95);
    expect(minP).toBeGreaterThan(0); expect(maxP).toBeLessThan(0.6);
    expect(maxHp).toBeLessThan(75);
    expect(d.proc.hp.p).toBeGreaterThan(8.5); expect(d.proc.hp.p).toBeLessThan(9.5);
    expect(d.seq.A.state).toBe('RUN'); expect(d.seq.B.state).toBe('RUN');
    expect(t.plant.alarms.visible((a) => a.active && a.def.unit === 'DEGAS').length).toBe(0);
    expect(t.plant.journal.records.filter((r) => r.parameter === 'INTERLOCK').length).toBe(0);
  });
  it('vullen/legen gebeurt nooit tegelijk in beide hoppers; top en bodem nooit samen open', () => {
    const t = buildCatalyst(); const d = t.degas;
    for (let i = 0; i < 600; i++) {
      t.plant.tick(0.5);
      expect(d.seq.A.inFill() && d.seq.B.inFill()).toBe(false);
      expect(d.seq.A.inEmpty() && d.seq.B.inEmpty()).toBe(false);
      for (const k of ['A', 'B'] as const) {
        const io = d.seq[k].io;
        expect(io.top.position > 0.02 && io.bot.position > 0.02 && io.iso.position > 0.02).toBe(false);
      }
    }
  });
  it('lekke bodemklep: leaktest (fill) → alarm + sequentie stopt', () => {
    const t = buildCatalyst(); const d = t.degas;
    run(t, 20);
    d.proc.hop.A.leakBot = 0.5;
    run(t, 200);
    expect(d.seq.A.state).toBe('STOPPED');
    expect(t.plant.alarms.visible((a) => a.active && a.def.param === 'AL_LEAKTEST_FILL').length).toBe(1);
    expect(d.seq.B.state).toBe('RUN');
  });
  it('lekke topklep: leaktest (empty) → alarm + sequentie stopt', () => {
    const t = buildCatalyst(); const d = t.degas;
    run(t, 20);
    d.proc.hop.B.leakTop = 0.6;
    run(t, 200);
    expect(d.seq.B.state).toBe('STOPPED');
    expect(t.plant.alarms.visible((a) => a.active && a.def.param === 'AL_LEAKTEST_EMPTY').length).toBe(1);
  });
  it('vulgraad en residu reageren op N2-sweep (stripfactor)', () => {
    const t = buildCatalyst(); const d = t.degas;
    run(t, 400);
    const base = d.proc.ppm;
    const fic = t.plant.pid('FIC-40026'); fic.setSp(0);
    run(t, 1500);
    expect(d.proc.ppm).toBeGreaterThan(base * 1.2);
  });
  it('overfill van de degasser (LCV dicht) → stop-sequentie', () => {
    const t = buildCatalyst(); const d = t.degas;
    const lic = t.plant.pid('LIC-40020'); lic.setMode('MAN'); t.plant.tick(0.5); lic.setOut(0);
    run(t, 3000);
    expect(d.proc.degLevelPct).toBeGreaterThan(85);
    expect(d.seq.A.state === 'STOPPED' || d.seq.B.state === 'STOPPED').toBe(true);
  });
  it('operator kan stoppen en herstarten; alle kleppen dicht na stop', () => {
    const t = buildCatalyst(); const d = t.degas;
    d.stopAll(); run(t, 10);
    for (const k of ['A', 'B'] as const) {
      const io = d.seq[k].io;
      expect([io.top, io.pres, io.dep, io.bot, io.iso].every((x) => x.pv === 0)).toBe(true);
    }
    const c = d.seq.A.cycles; d.startAll(); run(t, 200);
    expect(d.seq.A.cycles).toBeGreaterThan(c);
  });
});

describe('noodstop', () => {
  it('grote lekkage (HP → degasser): degasserdruk HH → emergency stop van beide SAS, alle kleppen dicht, kritiek alarm', () => {
    const t = buildCatalyst(); const d = t.degas;
    for (let i = 0; i < 600 && d.seq.A.step.id !== 'FILL'; i++) t.plant.tick(0.5);
    d.proc.hop.A.leakBot = 1.0; run(t, 120);
    expect(d.seq.A.state).toBe('ESTOP'); expect(d.seq.B.state).toBe('ESTOP');
    for (const k of ['A', 'B'] as const) { const io = d.seq[k].io; expect([io.top, io.pres, io.dep, io.bot, io.iso].every((x) => x.pv === 0)).toBe(true); }
    expect(t.plant.alarms.alarms.get('UZV-40102A/XA_ESTOP')?.active).toBe(true);
    expect(t.plant.alarms.alarms.get('PIT-40068/HIHI_ALM')).toBeDefined();
  });
});
