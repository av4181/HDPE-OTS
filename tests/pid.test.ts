import { describe, expect, it } from 'vitest';
import { Plant } from '../src/dcs/plant';
import { Pid, type PidCfg } from '../src/dcs/pid';

/** Eerste-orde proces: pv volgt K·out (0..100 % → 0..200 eenheden) met tijdconstante tau. */
function loop(cfg: Partial<PidCfg>, opts: { sp?: number; out?: number; mode?: 'AUTO' | 'MAN'; dir?: boolean; pv0?: number } = {}) {
  const plant = new Plant('T', 1);
  const proc = { pv: opts.pv0 ?? 20 };
  const pid = plant.addModule(new Pid(plant.ctx, 'TIC-1', 'test loop', 'U1', '°C', 0, 200, () => ({ pv: proc.pv, status: 'GOOD' }), [], { kp: 1.2, ti: 20, direct: opts.dir ?? false, ...cfg }, { sp: opts.sp ?? 20, out: opts.out ?? 10, mode: opts.mode ?? 'AUTO' }));
  const step = (dt: number, n = 1) => { for (let i = 0; i < n; i++) { plant.tick(dt); proc.pv += ((pid.out * 2 - proc.pv) / 15) * dt; } };
  return { plant, pid, proc, step };
}

describe('PID-uitbreidingen (K-Spice PidController)', () => {
  it('standaard zonder opties: PI regelt naar het setpoint, geen afwijkingsalarm', () => {
    const { pid, proc, step, plant } = loop({}, { sp: 60, out: 10 });
    step(1, 800);
    expect(Math.abs(proc.pv - 60)).toBeLessThan(0.5);
    expect(pid.spw).toBe(pid.sp);
    expect(plant.alarms.forModule('TIC-1').some((a) => a.def.param.startsWith('DEV'))).toBe(false);
  });

  it('SP-ramp: het werksetpoint loopt met de ingestelde snelheid', () => {
    const { pid, step } = loop({ spRateUp: 1, spRateDn: 2 }, { sp: 20 });
    pid.setSp(120);
    step(1, 10);
    expect(pid.spw).toBeCloseTo(30, 6); // 20 + 10 s × 1 EU/s
    expect(pid.sp).toBe(120); // het operator-setpoint blijft staan
    step(1, 200);
    expect(pid.spw).toBeCloseTo(120, 6);
    pid.setSp(100);
    step(1, 5);
    expect(pid.spw).toBeCloseTo(110, 6); // dalen met 2 EU/s
  });

  it('SP-limieten begrenzen het ingevoerde setpoint', () => {
    const { pid } = loop({ spHi: 150, spLo: 10 });
    pid.setSp(190);
    expect(pid.sp).toBe(150);
    pid.setSp(2);
    expect(pid.sp).toBe(10);
  });

  it('uitgangsrate-clamp: de uitgang stijgt nooit sneller dan OutputClampUp', () => {
    const { pid, step } = loop({ outRateUp: 0.5, outRateDn: 0.5 }, { sp: 20, out: 10 });
    pid.setSp(180);
    let prev = pid.out, worst = 0;
    for (let i = 0; i < 60; i++) { step(1); worst = Math.max(worst, pid.out - prev); prev = pid.out; }
    expect(worst).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(pid.out).toBeGreaterThan(30); // maar stijgt wel
  });

  it('afgeleide actie geeft een grotere eerste uitgangsstap bij een foutverandering', () => {
    const a = loop({ td: 0 }, { sp: 20, out: 10, pv0: 20 });
    const b = loop({ td: 10, tdFilter: 8 }, { sp: 20, out: 10, pv0: 20 });
    a.step(1, 3); b.step(1, 3);
    a.pid.setSp(80); b.pid.setSp(80);
    a.step(1); b.step(1);
    expect(b.pid.out).toBeGreaterThan(a.pid.out + 1);
  });

  it('fout-deadband: binnen de band blijft de uitgang staan', () => {
    const { pid, step } = loop({ errDeadband: 5 }, { sp: 20, out: 10 });
    pid.setSp(30); // 10 eenheden op span 200 = 5 %, niet kleiner dan de band
    const before = pid.out;
    pid.setSp(29);
    step(1, 20);
    expect(pid.out).toBeCloseTo(before, 6);
  });

  it('feedforward wordt bij de uitgang opgeteld', () => {
    let ffv = 0;
    const { pid, step } = loop({ ff: () => ffv }, { sp: 20, out: 10, pv0: 20 });
    step(1, 5);
    const base = pid.out;
    ffv = 7;
    step(1);
    expect(pid.out).toBeGreaterThan(base + 5);
  });

  it('aan/uit-regelaar schakelt met hysterese', () => {
    const { pid, step } = loop({ onOff: true, onOffHyst: 2, kp: 1, ti: 1 }, { sp: 100, out: 0, pv0: 20 });
    step(1, 1);
    expect(pid.out).toBe(100); // pv ver onder SP → volle uitgang
    pid.setSp(20);
    step(1, 200);
    expect(pid.out === 0 || pid.out === 100).toBe(true); // alleen limieten
  });

  it('afwijkingsalarm: DEV_HI verschijnt bij PV boven SP en verdwijnt weer', () => {
    const { pid, proc, step, plant } = loop({ devHi: 10, devLo: 10, deadband: 1 }, { sp: 100, out: 50, pv0: 100 });
    step(1, 5);
    const act = (p: string) => plant.alarms.forModule('TIC-1').some((a) => a.def.param === p && a.active);
    expect(act('DEV_HI_ALM')).toBe(false);
    proc.pv = 125; plant.tick(1);
    expect(act('DEV_HI_ALM')).toBe(true);
    proc.pv = 80; plant.tick(1);
    expect(act('DEV_HI_ALM')).toBe(false);
    expect(act('DEV_LO_ALM')).toBe(true);
    pid.setMode('MAN'); plant.tick(1);
    expect(act('DEV_LO_ALM')).toBe(false); // alleen in AUTO/CAS
  });
});
