import { describe, expect, it } from 'vitest';
import { ScenarioEngine } from '../src/scenarios/engine';
import { IMT_STARTUP } from '../src/scenarios/imtStartup';

describe('IMT start-up scenario', () => {
  it('an operator following the guide completes all steps without penalties', () => {
    const e = new ScenarioEngine(IMT_STARTUP);
    const c = e.t, pl = c.plant;
    const tick = (s: number) => { for (let i = 0; i < s * 2; i++) pl.tick(0.5); };
    const man = (tag: string, out: number) => { const p = pl.pid(tag); p.setMode('MAN'); p.out = out; };
    const auto = (tag: string, sp: number) => { const p = pl.pid(tag); p.setMode('AUTO'); p.setSp(sp); };
    for (let k = 0; k < 1500 && !e.finished; k++) {
      tick(20);
      const cur = IMT_STARTUP.guide!.steps[e.current];
      if (!cur) break;
      if (cur.confirm) { e.confirm(cur.id); continue; }
      switch (cur.id) {
        case 'a-pic': auto('PIC-30309', 3); break;
        case 'b-fill': pl.dc('UZV-30231').casCommand(1); man('FIC-30284', 20); break;
        case 'b-agit': pl.dc('M-3004').casCommand(1); if (pl.pid('LIC-30282').pv > 30) man('FIC-30284', 0); break;
        case 'b-press': auto('PIC-30309', 9); break;
        case 'c-inlet': pl.dc('XV-30301').casCommand(1); auto('PIC-30303', 8); break;
        case 'd-mini': pl.dc('UZV-30041').casCommand(1); man('FIC-30291', 0); man('FIC-30286', 100); break;
        case 'd-fill40': man('FIC-30284', pl.pid('LIC-30282').pv >= 40 ? 0 : 20); break;
        case 'd-pumps': pl.dc('P-3006').casCommand(1); pl.dc('P-3007').casCommand(1); break;
        case 'd-auto': auto('FIC-30286', 30); break;
        case 'd-stop': pl.dc('P-3006').casCommand(0); pl.dc('P-3007').casCommand(0); pl.dc('UZV-30231').casCommand(0); man('FIC-30284', 0); break;
      }
    }
    const left = e.results.filter((r) => r.doneAt === null).map((r) => r.id);
    expect(left).toEqual([]); // remaining steps
    expect([...e.penaltyHits.keys()]).toEqual([]);
  });
});
