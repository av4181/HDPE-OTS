import { describe, expect, it } from 'vitest';
import { ReactorProcess } from '../src/scenarios/reactorProcess';

const mk = () => new ReactorProcess({ T0: 85, c20: 14500, feed0: 29800 });
const run = (r: ReactorProcess, secs: number, u: Partial<Parameters<ReactorProcess['update']>[1]> = {}) => {
  for (let i = 0; i < secs; i++) r.update(1, { c2: 14500, feed: 29800, ts: 57, fj: 1400, kill: false, ...u });
};
describe('ReactorProcess', () => {
  it('stationair in nominale toestand', () => {
    const r = mk(); run(r, 1800);
    expect(Math.abs(r.T - 85)).toBeLessThan(0.3);
    expect(r.rp).toBeGreaterThan(12);
  });
  it('koudere koelmiddelaanvoer → lagere temperatuur', () => {
    const r = mk(); run(r, 1800, { ts: 50 });
    expect(r.T).toBeLessThan(84);
  });
  it('warmere aanvoer / minder koelmiddelflow → temperatuur stijgt, productie stijgt mee', () => {
    const r = mk(); run(r, 900, { ts: 62, fj: 800 });
    expect(r.T).toBeGreaterThan(88);
    expect(r.rp).toBeGreaterThan(12.4);
  });
  it('KILL stopt de reactie en temperatuur daalt', () => {
    const r = mk(); run(r, 600, { ts: 62, fj: 800 });
    const hot = r.T; run(r, 900, { kill: true, ts: 62, fj: 800 });
    expect(r.rp).toBeLessThan(1);
    expect(r.T).toBeLessThan(hot);
    expect(r.killed).toBe(true);
  });
  it('geen koelmiddelflow (pomp P-3004 uit) en gestopte slurrypomp verhogen de temperatuur', () => {
    const a = mk(); run(a, 1200, { fj: 0 });
    const b = mk(); run(b, 1200, { circ: false });
    expect(a.T).toBeGreaterThan(86); expect(b.T).toBeGreaterThan(85.5);
  });
});

import { buildCatalyst } from '../src/scenarios/catalyst';
describe('Reactor + koelcircuit in plant (closed loop)', () => {
  const tick = (c: ReturnType<typeof buildCatalyst>, n: number) => { for (let i = 0; i < n; i++) c.plant.tick(1); };
  it('stabiel op SP zonder storing; TIC-cascade stuurt de koude koelmiddeltemperatuur', () => {
    const c = buildCatalyst(); tick(c, 1200);
    expect(Math.abs(c.plant.ai('TI-30130').pv - 85)).toBeLessThan(0.8);
    expect(Math.abs(c.plant.pid('TIC-30227').pv - c.plant.pid('TIC-30227').sp)).toBeLessThan(1);
    expect(c.plant.pid('TIC-30227').actual).toBe('CAS');
    expect(Math.abs(c.plant.ai('FI-30224').pv - 1400)).toBeLessThan(40);
  });
  it('beide reactoren delen één pomp: P-3004A uit → stand-by B starten herstelt de koeling', () => {
    const c = buildCatalyst(); tick(c, 300);
    c.dc['P-3004A'].casCommand(0); tick(c, 120);
    expect(c.plant.ai('FI-30224').pv).toBeLessThan(100);
    expect(c.plant.ai('FI-30264').pv).toBeLessThan(100);
    c.dc['P-3004B'].casCommand(1); tick(c, 600);
    expect(c.plant.ai('FI-30224').pv).toBeGreaterThan(1200);
    expect(c.rx[0].T).toBeLessThan(90);
  });
  it('scenario Wuhan: klepbeperking naar plaatkoelers → regelaars volledig open, koelmiddelflow valt, temperatuur stijgt, alarm; KILL door operator', () => {
    const c = buildCatalyst(); tick(c, 300);
    c.cl.loop.restrict = [0.75, 0.75]; tick(c, 600);
    expect(c.plant.pid('TIC-30227').out).toBeGreaterThan(90);
    expect(c.plant.ai('TI-30130').pv).toBeGreaterThan(87);
    const act = [...c.plant.alarms.alarms.values()].map((a: any) => `${a.def?.module ?? a.module}:${a.def?.param ?? a.param}`);
    expect(act.some((s) => s.startsWith('FI-30224'))).toBe(true);
    expect(act.some((s) => s.startsWith('TI-30130'))).toBe(true);
    const hot = c.plant.ai('TI-30130').pv;
    c.dc['XV-30110'].casCommand(1);
    tick(c, 900);
    expect(c.rx[0].rp).toBeLessThan(2);
    expect(c.plant.ai('TI-30130').pv).toBeLessThan(hot - 3);
  });
  it('opstartverwarming: stoom op E-3003 (XV-30221) verwarmt het koelmiddel; I-3006-O sluit de stoom bij hoge temperatuur', () => {
    const c = buildCatalyst(); tick(c, 100);
    const t0 = c.plant.ai('TI-30121').pv;
    c.dc['XV-30221'].casCommand(1); tick(c, 400);
    expect(c.cl.loop.steamKw).toBeGreaterThan(1000);
    expect(c.rx[0].T).toBeGreaterThan(85.5);
    expect(t0).toBeGreaterThan(50);
  });
});

import { ZieglerCSTR } from '../src/model/zieglerReactor';
describe('Ziegler-kinetiek (repo av4181/Ziegler) in CSTR', () => {
  const cfg = { flag: 1 as const, volumeL: 100000, tauH: 1.9, m1In: 9.7, m2In: 0.3, h2In: 0.1, T0: 358.15, rp0: 12.4 };
  const nom = { T: 358.15, m1In: 9.7, m2In: 0.3, h2In: 0.1, tauH: 1.9, sIn: 1, kill: 0 };
  const run = (u: Partial<typeof nom>, s = 1800) => { const z = new ZieglerCSTR(cfg); for (let i = 0; i < s; i++) z.advance(1, { ...nom, ...u }); return z; };
  it('gekalibreerd op nominale productie met realistische conversie', () => {
    const z = run({}); expect(z.rpTph).toBeGreaterThan(12.2); expect(z.rpTph).toBeLessThan(12.6); expect(z.m1Conv).toBeGreaterThan(0.8);
  });
  it('hogere temperatuur en meer katalysator → meer productie; kill → 0', () => {
    expect(run({ T: 368 }).rpTph).toBeGreaterThan(run({}).rpTph);
    expect(run({ sIn: 1.5 }).rpTph).toBeGreaterThan(13);
    expect(run({ kill: 1 }, 600).rpTph).toBeLessThan(0.1);
  });
  it('productie ≤ massabalans ethyleenvoeding (stationair)', () => {
    const z = run({ sIn: 3 }, 7200); expect(z.rpTph).toBeLessThan(14.6);
  });
});
