import { describe, expect, it } from 'vitest';
import { ScenarioEngine } from '../src/scenarios/engine';
import { ACT_STARTUP } from '../src/scenarios/activatorStartup';

/** De "operator" voert de gids uit: per stap de handelingen die de gids beschrijft (zelfde schermknoppen/faceplates). */
function operate(profileIdx: 0 | 1) {
  const e = new ScenarioEngine(ACT_STARTUP);
  const c = e.t, pl = c.plant, act = c.act;
  const dc = (t: string) => pl.dc(t);
  const press = (t: string) => { dc(t).sp = 1; };
  // BMS-fases met dt 0,5 s (zoals de app bij hoge snelheid); de lange rampen met 1 s
  let dt = 0.5;
  const tick = (s: number) => { for (let i = 0; i < s / dt; i++) pl.tick(dt); };
  const log: string[] = [];
  let last = '';
  for (let k = 0; k < 120000 && !e.finished; k++) {
    tick(5);
    const cur = ACT_STARTUP.guide!.steps[e.current];
    if (!cur) break;
    dt = e.current >= 19 ? 1 : 0.5;
    if (cur.id !== last) { last = cur.id; log.push(`${Math.round(e.elapsed / 60)}min ${cur.id}`); }
    if (cur.confirm) { e.confirm(cur.id); continue; }
    switch (cur.id) {
      case 'b-profile': dc('HS-20119').sp = profileIdx; press('HS-20120B'); break;
      case 'b-filter': dc('HS-20122').sp = 1; dc('HS-20124').sp = 1; break;
      case 'b-dryer': dc('HS-20166').sp = 1; break;
      case 'b-fluid': if (pl.em('SEQ-2001').state === 'Idle' || pl.em('SEQ-2001').state === 'Complete') pl.em('SEQ-2001').run('FLUIDIZE'); break;
      case 'c-ready': press('HS-20120C'); break;
      case 'c-load': if (act.model.inLoad < 1) press('HS-20100'); break;
      case 'c-charge': dc('XV-20103').casCommand(1); break;
      case 'c-complete': dc('XV-20103').casCommand(0); press('HS-20120D'); break;
      case 'd-fan': dc('C-2001').casCommand(1); break;
      case 'd-permit': dc('HS-20143').sp = 1; break;
      case 'd-start': press('HS-20177'); break;
      case 'e-start': press('HS-20120E'); break;
      case 'f-dump': dc('XV-20130').casCommand(1); if (act.model.inBed < 0.5) dc('XV-20130').casCommand(0); break;
      case 'f-reset': press('HS-20120H'); break;
      case 'f-filter': dc('HS-20122').sp = 0; break;
    }
  }
  return { e, act, log };
}

describe('U3 activator start-up scenario', () => {
  it('guide steps reference existing tags, screens and signals', () => {
    const e = new ScenarioEngine(ACT_STARTUP);
    const missing: string[] = [];
    for (const s of ACT_STARTUP.guide!.steps) for (const t of s.watch ?? []) {
      if (t.startsWith('@')) { if (!e.t.act.sig[t.slice(1)]) missing.push(`${s.id}:${t}`); } else if (!e.t.plant.mod(t)) missing.push(`${s.id}:${t}`);
    }
    for (const t of ACT_STARTUP.guide!.keyTags) if (t.startsWith('@') ? !e.t.act.sig[t.slice(1)] : !e.t.plant.mod(t)) missing.push(`key:${t}`);
    expect(missing).toEqual([]);
  });
  it('profile 1: following the guide completes every step without penalties', { timeout: 600000 }, () => {
    const { e, act, log } = operate(0);
    const left = e.results.filter((r) => r.doneAt === null).map((r) => r.id);
    expect(left, log.join('\n')).toEqual([]);
    expect([...e.penaltyHits.keys()]).toEqual([]);
    expect(act.seq.state).toBe('IDLE');
    expect(e.percent).toBe(100);
  });
  it('profile 2 (EP30X, 340 kg, 845 °C): complete without penalties', { timeout: 900000 }, () => {
    const { e, act, log } = operate(1);
    expect(e.results.filter((r) => r.doneAt === null).map((r) => r.id), log.join('\n')).toEqual([]);
    expect([...e.penaltyHits.keys()]).toEqual([]);
    expect(act.seq.recipe?.batchKg).toBe(340);
  });
});
