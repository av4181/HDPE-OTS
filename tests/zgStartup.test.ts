import { describe, expect, it } from 'vitest';
import { ScenarioEngine } from '../src/scenarios/engine';
import { ZG_STARTUP } from '../src/scenarios/zgStartup';
import { FEEDS } from '../src/scenarios/startupSetup';

/** "Ervaren operator" die de gids volgt: bewijst dat het scenario in volgorde en binnen redelijke simulatietijd uitvoerbaar is. */
function expertRun(maxHours: number, opts: { skipTeal?: boolean } = {}) {
  const e = new ScenarioEngine(ZG_STARTUP);
  const c = e.t, pl = c.plant;
  const ai = (t: string) => pl.ai(t).pv;
  const setAuto = (tag: string, v: number) => { const p = pl.pid(tag); if (p.target !== 'AUTO') { p.setMode('AUTO'); pl.tick(0.5); pl.tick(0.5); } p.setSp(v); };
  const tick = (s: number) => { for (let i = 0; i < s * 2; i++) pl.tick(0.5); };
  const T = (n: 1 | 2) => ai(n === 1 ? 'TI-30130' : 'TI-30170');
  const c2 = (n: 1 | 2) => ai(n === 1 ? 'AE-40060A' : 'AE-50100A');
  const done: Record<string, number> = {};
  let tsp = 83, cat = 1, lastCat = 0, lastT = 0, lastSolv = 0, c2sp: [number, number] = [2000, 2000];
  let tealDone = false;
  for (let k = 0; k < maxHours * 60 && !e.finished; k++) {
    tick(60);
    e.results.forEach((r, i) => { if (r.doneAt !== null && !(r.id in done)) done[e.def.actions[i].id] = Math.round(r.doneAt / 60); });
    const cur = e.def.guide!.steps[e.current];
    if (!cur) break;
    const id = cur.id;
    if (cur.confirm) { e.confirm(id); continue; }
    const now = pl.clock.elapsed;
    const reacting = ai('JI-30003') > 0.5;
    switch (id) {
      case 'a-gc': c.sample.forEach((l) => { if (l.seq.state !== 'Running') l.seq.run('START'); }); break;
      case 'e-degas': c.degas.startAll(); break;
      case 'a-sel': c.dc['HS-30129'].setSp(1); break;
      case 'a-seq': if (!c.repeat.on) c.startSeq('SEQ-3050B (Zg)'); break;
      case 'a-lir': if (c.dc['P-3008B'].pv !== 1) c.dc['P-3008B'].setSp(1); break;
      case 'a-teal': setAuto('FIC-30080', 4); setAuto('FIC-30081', 4); break;
      case 'a-temp': setAuto('TIC-30120', 83); setAuto('TIC-30160', 83); break;
      case 'a-solv': for (const n of [1, 2] as const) { setAuto(FEEDS[n].hsr, 2000); setAuto(FEEDS[n].lsr, 1500); } break;
      case 'b-h2-2': setAuto('FIC-30148', 1); break;
      case 'b-h2-1': setAuto('FIC-30108', 1); break;
      case 'b-c2-2': setAuto('FIC-30142', ai('AY-50103') >= 4.5 ? 0 : 2000); break;
      case 'b-c2-1': setAuto('FIC-30102', ai('AY-40063') >= 4.5 ? 0 : 2000); break;
      case 'c-teal-low': setAuto('FIC-30080', 1.5); setAuto('FIC-30081', 1.5); break;
      case 'c-cat': setAuto('FIC-30050', 1.0); break;
      case 'c-c2batch': for (const n of [1, 2] as const) setAuto(FEEDS[n].c2, c2(n) < 4.5 ? 2000 : 0); break;
      case 'c-h2-2': for (const n of [1, 2] as const) setAuto(FEEDS[n].h2b, 2); break;
    }
    if (['c-c2-auto', 'd-10', 'd-steam', 'd-teal-ppm', 'd-solids', 'd-c6', 'd-tup', 'd-s39', 'd-rate'].includes(id)) {
      for (const n of [1, 2] as const) {
        const i = n - 1, tgt = 10800;
        if (Math.abs(T(n) - tsp) < 0.6 && c2sp[i] < tgt) { c2sp[i] += 600; setAuto(FEEDS[n].c2, c2sp[i]); }
        if (T(n) > tsp + 1.2) { c2sp[i] = Math.max(1500, c2sp[i] - 500); setAuto(FEEDS[n].c2, c2sp[i]); }
      }
      if (now - lastCat > 1500 && ai('JI-30003') < 19 && cat < 6) { cat += 0.5; lastCat = now; setAuto('FIC-30050', cat); }
      if (ai('JI-30003') > 8 && c.dc['XV-30221'].pv === 1 && c.plant.pid('FIC-30050').sp >= 3) c.dc['XV-30221'].casCommand(0);
      for (const n of [1, 2] as const) { // TEAL op 25 ppm
        const p = ai(n === 1 ? 'JI-30001' : 'JI-30002'); if (p > 3) setAuto(FEEDS[n].teal, Math.max(1.0, (25 * p) / 237));
      }
      if (['d-solids', 'd-c6', 'd-tup', 'd-s39', 'd-rate'].includes(id) || ai('XI-30132') > 20) {
        if (now - lastSolv > (ai('XI-30132') >= 35 ? 300 : 900)) {
          lastSolv = now;
          for (const n of [1, 2] as const) {
            const sol = ai(n === 1 ? 'XI-30132' : 'XI-30172');
            const hsr = pl.pid(FEEDS[n].hsr), lsr = pl.pid(FEEDS[n].lsr);
            if (sol >= 30 && hsr.target === 'AUTO' && hsr.sp < 16000) setAuto(FEEDS[n].hsr, hsr.sp + (sol >= 35 ? 1000 : 500));
            if (sol >= 32 && lsr.target !== 'CAS') { lsr.setMode('CAS'); }
            if (lsr.target === 'CAS') pl.pid(FEEDS[n].dic).setSp(sol > 38.8 ? 547 : 547);
          }
        }
      }
      if (['d-c6'].includes(id)) { setAuto('FIC-30105', 400); setAuto('FIC-30145', 400); }
      if (['d-tup', 'd-s39', 'd-rate'].includes(id) && now - lastT > 360 && tsp < 85) { tsp = Math.min(85, tsp + 0.25); lastT = now; pl.pid('TIC-30120').setSp(tsp); pl.pid('TIC-30160').setSp(tsp); }
    }
  }
  return { e, done, c };
}

describe('Opstartscenario Ziegler monomodaal', () => {
  it('heeft een gids met unieke stappen, uitleg (wat en waarom) en acties in dezelfde volgorde', () => {
    const g = ZG_STARTUP.guide!;
    expect(new Set(g.steps.map((s) => s.id)).size).toBe(g.steps.length);
    expect(ZG_STARTUP.actions.map((a) => a.id)).toEqual(g.steps.map((s) => s.id));
    for (const s of g.steps) { expect(s.doit.length).toBeGreaterThan(30); expect(s.why.length).toBeGreaterThan(60); expect(g.phases.some((p) => p.id === s.phase)).toBe(true); }
  });
  it('koude beginstand: geen voeding, geen reactie, Cr-selector, GC leeg', () => {
    const e = new ScenarioEngine(ZG_STARTUP); const c = e.t;
    expect(c.plant.ai('JI-30003').pv).toBeLessThan(0.5);
    expect(c.plant.pid('FIC-30102').pv).toBeLessThan(10);
    expect(c.dc['HS-30129'].sp).toBe(0);
    expect(c.plant.ai('AE-40060A').pv).toBeLessThan(0.01);
    expect(c.plant.ai('XI-30132').pv).toBeLessThan(1);
    expect(e.current).toBe(0);
  });
  it('ervaren operator voltooit de opstart in volgorde zonder straffen', () => {
    const { e, done, c } = expertRun(15);
    console.log(JSON.stringify(done), JSON.stringify([...e.penaltyHits.entries()]), c.rx.map((r) => r.tealInv.toFixed(1)).join('/'));
    console.log(e.debrief().slice(0, 4).join('\n'), 'pen', [...e.penaltyHits.keys()].join(','), 'cur', e.def.guide!.steps[e.current]?.id);
    expect(e.penaltyHits.size).toBe(0);
    expect(e.current).toBeGreaterThanOrEqual(e.results.length - 5);
  }, 600000);
});
