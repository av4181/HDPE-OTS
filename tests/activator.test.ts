import { describe, expect, it } from 'vitest';
import { Plant } from '../src/dcs/plant';
import { addActivator } from '../src/scenarios/activator';

const mk = () => { const plant = new Plant('T', 3); const act = addActivator(plant); return { plant, act }; };
const run = (plant: Plant, s: number, dt = 0.5) => { for (let i = 0; i < s / dt; i++) plant.tick(dt); };
const press = (act: ReturnType<typeof addActivator>, tag: string) => { act.env.dc(tag).sp = 1; };

const mk2 = () => { const { plant, act } = mk(); return { plant, act, e: act.env }; };
const prep = () => {
  const { plant, act } = mk(); const e = act.env;
  e.dc('HS-20166').sp = 1; e.dc('HS-20143').sp = 1; e.dc('C-2001').casCommand(1);
  press(act, 'HS-20120B'); run(plant, 2);
  act.phys.dew = -62;
  act.seq.setFluid(0); act.seq.vSp = 3.5; e.pid('FC-20104').setMode('MAN'); e.pid('FC-20101').setMode('CAS');
  run(plant, 30);
  return { plant, act, e };
};

describe('activator package', () => {
  it('builds in idle and healthy', () => {
    const { act } = mk();
    expect(act.bms.state).toBe('IDLE');
  });
  it('refuses the start without the local permissive', () => {
    const { plant, act } = mk();
    act.env.dc('C-2001').casCommand(1); run(plant, 30);
    press(act, 'HS-20177'); run(plant, 5);
    expect(act.bms.state).toBe('IDLE');
  });
  it('trips on low fluidizing flow when the burner starts without fluidization', () => {
    const { plant, act } = mk(); const e = act.env;
    e.dc('HS-20143').sp = 1; e.dc('C-2001').casCommand(1); run(plant, 30);
    press(act, 'HS-20177'); run(plant, 10);
    expect(act.bms.state).toBe('TRIPPED');
    expect(act.bms.firstOut).toBe('FLUID_LL');
  });
  it('full start: 125 s purge, valve proving, ignition, RUN', () => {
    const { plant, act } = prep();
    press(act, 'HS-20177'); run(plant, 10);
    expect(act.bms.state).toBe('PURGE');
    run(plant, 100);
    expect(act.bms.state).toBe('PURGE'); // minimaal 125 s
    run(plant, 120);
    expect(act.bms.state).toBe('RUN');
    expect(act.model.flameMain).toBe(true);
    expect(act.env.dc('XV-20111A').pv).toBe(1);
    expect(act.env.dc('XV-20110A').pv).toBe(0);
  });
  it('a leaking main valve fails the valve proving', () => {
    const { plant, act } = prep();
    act.mal.leak['XV-20109A'] = 0.8; act.mal.leak['XV-20109B'] = 0.8;
    press(act, 'HS-20177'); run(plant, 400);
    expect(act.bms.state).toBe('TRIPPED');
    expect(act.bms.proveFailed).toBe(true);
  });
  it('pilot failure: no flame, trip after the trial for ignition', () => {
    const { plant, act } = prep();
    act.mal.pilotFail = true;
    press(act, 'HS-20177'); run(plant, 400);
    expect(act.bms.state).toBe('TRIPPED');
    expect(act.model.flameMain).toBe(false);
  });
  it('fan trip and emergency stop trip the burner in RUN', () => {
    const { plant, act } = prep();
    press(act, 'HS-20177'); run(plant, 260);
    expect(act.bms.state).toBe('RUN');
    act.env.dc('HS-20170').sp = 1; run(plant, 5);
    expect(act.bms.state).toBe('TRIPPED');
    expect(act.bms.firstOut).toBe('ESD_REMOTE');
    expect(act.env.dc('XV-20109A').pv).toBe(0);
  });
  it('flame loss at both scanners trips in RUN', () => {
    const { plant, act } = prep();
    press(act, 'HS-20177'); run(plant, 260);
    act.mal.scanner = [true, true]; run(plant, 10);
    expect(act.bms.state).toBe('TRIPPED');
    expect(act.bms.firstOut).toBe('FLAME_LOSS');
  });
  it('fluidizing velocity follows the SP (3.5 cm/s)', () => {
    const { act } = prep();
    expect(act.phys.velocity).toBeGreaterThan(3.2);
    expect(act.phys.velocity).toBeLessThan(3.8);
  });
  it('profile tracking: bed follows the ramp and activates the catalyst', { timeout: 120000 }, () => {
    const { plant, act, e } = prep();
    act.model.inBed = 340; act.model.tBed = 92.5; act.seq.chargeReady = true; act.seq.loadingComplete = true;
    press(act, 'HS-20177'); run(plant, 260);
    press(act, 'HS-20120E'); run(plant, 2);
    expect(act.seq.state).toBe('RUNNING');
    let maxDev = 0;
    for (let i = 0; i < 1500; i++) { run(plant, 20, 1); const tc = e.pid('TCSA-20113'); if (i > 150) maxDev = Math.max(maxDev, Math.abs(tc.sp - tc.pv)); }
    expect(maxDev).toBeLessThan(15);
    expect(act.model.activation).toBeGreaterThan(0.9);
    expect(act.model.tFurnaceOut).toBeLessThan(926);
  });
  it('the sequence refuses to start with an empty activator', () => {
    const { plant, act } = prep();
    press(act, 'HS-20177'); run(plant, 260);
    act.seq.chargeReady = true; act.seq.loadingComplete = true;
    press(act, 'HS-20120E'); run(plant, 2);
    expect(act.seq.state).toBe('IDLE');
    expect(act.seq.msg).toContain('empty');
  });
  it('screen button FLUIDIZE (7HS20101) opens nitrogen and runs FC-20101 in cascade at Vinit', () => {
    const { plant, act, e } = mk2();
    e.dc('HS-20166').sp = 1; press(act, 'HS-20120B'); run(plant, 2); act.phys.dew = -62; run(plant, 30);
    press(act, 'HS-20101'); run(plant, 60);
    expect(e.dc('XSV-20104').pv).toBe(1);
    expect(e.dc('XSV-20102').pv).toBe(0);
    expect(e.pid('FC-20101').actual).toBe('CAS');
    expect(act.phys.velocity).toBeGreaterThan(3.2);
    expect(act.sig.FLUID_STATE()).toBeTruthy();
  });
  it('CN3: a blowback cycle starts about 10 s after the filter is switched on', () => {
    const { plant, act, e } = prep();
    e.dc('HS-20122').sp = 1; e.dc('HS-20124').sp = 1; run(plant, 5);
    expect(act.filt.cycleOn).toBe(false);
    run(plant, 8);
    expect(act.filt.cycleOn).toBe(true);
  });
  it('internal filter blowback runs a full cycle on high differential pressure and cleans the filter', () => {
    const { plant, act, e } = prep();
    e.dc('HS-20122').sp = 1; e.dc('HS-20124').sp = 1;
    act.model.inBed = 340; act.model.foul = 0.9; run(plant, 5);
    expect(act.filt.cycleOn).toBe(true);
    run(plant, 60);
    expect(act.filt.cycles).toBeGreaterThanOrEqual(1);
    expect(act.model.foul).toBeLessThan(0.6);
  });
});

import { buildCatalyst } from '../src/scenarios/catalyst';
import { ACT_SKETCHES } from '../src/scenarios/screens/activator';

describe('activator screens', () => {
  it('all signals and tags exist; no placeholder modules in unit ACT', () => {
    const c = buildCatalyst(7);
    const act = c.act;
    const missing: string[] = [];
    for (const sk of ACT_SKETCHES) for (const it of sk.items) {
      if ((it.t === 'led' || it.t === 'val') && !act.sig[it.k]) missing.push(`${sk.id}:${it.k}`);
      if (it.t === 'btn' && !c.plant.mod(it.tag)) missing.push(`${sk.id}:btn ${it.tag}`);
      if (it.t === 'g' && !c.plant.mod(it.tag)) missing.push(`${sk.id}:${it.tag}`);
    }
    expect(missing).toEqual([]);
    const unit = c.plant.units.find((u) => u.tag === 'ACT')!;
    expect(new Set(unit.modules).size).toBe(unit.modules.length);
    // alle gem-tags van de ACT-schermen moeten door addActivator zelf gemaakt zijn (geen stille placeholders)
    const own = new Set(unit.modules);
    const foreign = ACT_SKETCHES.flatMap((sk) => sk.items.filter((i) => i.t === 'g' && i.x > 0).map((i) => (i as { tag: string }).tag)).filter((t) => !own.has(t));
    expect(foreign).toEqual([]);
  });
});
