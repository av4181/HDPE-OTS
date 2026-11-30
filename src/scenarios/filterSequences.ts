import { AnalogInput } from '../dcs/ai';
import { EquipmentModule, type EmStep } from '../dcs/em';
import type { Plant } from '../dcs/plant';

/**
 * Wisselsequentie voor de parallelle overhead-filters:
 *  - SEQ-5001: HP-overhead filters S-4001A/B (HPSR-zijde, met vaste-stof afvoer KSV-52011A/B en terugspoeling)
 *  - SEQ-5012: LPSR guard filters S-4012A/B (LP-zijde)
 * Commando's: START (duty-filter A in lijn), SWITCH (standby in lijn, duty uit lijn, drukloos maken, spoelen/reinigen, filter wordt standby),
 * STOP (alles dicht). De vervuiling loopt langzaam op; bij PDI > 0,45 bar volgt een waarschuwing en moet de operator SWITCH geven.
 */
export interface FilterPair {
  seq: EquipmentModule;
  name: string;
  tags: { inl: [string, string]; out: [string, string]; pdi: [string, string]; solids?: [string, string] };
  duty: 0 | 1;
  foul: [number, number];
  dp(i: 0 | 1): number;
}
interface Cfg { seq: string; name: string; unit: string; tags: FilterPair['tags']; rate: number }
const CFGS: Cfg[] = [
  { seq: 'SEQ-5001', name: 'S-4001A/B', unit: 'HPSR', tags: { inl: ['UZV-52002A', 'UZV-52002B'], out: ['UZV-52003A', 'UZV-52003B'], pdi: ['PDI-52002A', 'PDI-52002B'], solids: ['KSV-52011A', 'KSV-52011B'] }, rate: 0.4 / 7200 },
  { seq: 'SEQ-5012', name: 'S-4012A/B', unit: 'SFL', tags: { inl: ['UZV-51002A', 'UZV-51002B'], out: ['UZV-51003A', 'UZV-51003B'], pdi: ['PDI-51002A', 'PDI-51002B'] }, rate: 0.4 / 10800 },
];

export function addFilterSequences(plant: Plant): FilterPair[] {
  const ctx = plant.ctx;
  return CFGS.map((c): FilterPair => {
    const F: FilterPair = { seq: null as never, name: c.name, tags: c.tags, duty: 0, foul: [0.02, 0.02], dp: () => 0 };
    const dc = (t: string) => plant.dc(t);
    const flowing = (i: 0 | 1): boolean => !!plant.mod(c.tags.inl[i]) && !!plant.mod(c.tags.out[i]) && dc(c.tags.inl[i]).pv === 1 && dc(c.tags.out[i]).pv === 1;
    F.dp = (i) => (flowing(i) ? 0.05 + F.foul[i] : 0);
    if (!plant.units.find((u) => u.tag === c.unit)) plant.units.push({ tag: c.unit, description: c.name, area: ctx.area, modules: [] });
    const unit = plant.units.find((u) => u.tag === c.unit);
    c.tags.pdi.forEach((t, i) => {
      plant.addModule(new AnalogInput(ctx, t, `${c.name.slice(0, 6)}${i ? 'B' : 'A'} differential pressure`, c.unit, 'bar', 0, 2, () => F.dp(i as 0 | 1), [{ param: 'HI_ALM', limit: 0.45, priority: 'WARNING' }, { param: 'HI_HI_ALM', limit: 0.8, priority: 'CRITICAL' }], { tau: 3, noise: 0.002, decimals: 2 }));
      plant.historian.register({ module: t, path: `${t}/AI1/OUT.CV`, label: 'PV', eu: 'bar', lo: 0, hi: 2, get: () => plant.ai(t).pv });
      unit?.modules.push(t);
    });
    const open = (t: string): EmStep['enter'] => () => dc(t).casCommand(1);
    const shut = (t: string): EmStep['enter'] => () => dc(t).casCommand(0);
    const wait = (s: number): (() => boolean) => { let t0 = -1; return () => { const now = plant.clock.elapsed; if (t0 < 0) t0 = now; if (now - t0 >= s) { t0 = -1; return true; } return false; }; };
    const start = (): EmStep[] => [
      { label: `Open inlet ${c.tags.inl[0]} of the duty filter`, enter: () => { F.duty = 0; open(c.tags.inl[0])!(); }, done: () => dc(c.tags.inl[0]).pv === 1, maxTime: 60 },
      { label: `Open outlet ${c.tags.out[0]}`, enter: open(c.tags.out[0]), done: () => dc(c.tags.out[0]).pv === 1, maxTime: 60 },
    ];
    const sw = (): EmStep[] => {
      const d = F.duty, s = (1 - d) as 0 | 1;
      const L = (i: 0 | 1) => (i ? 'B' : 'A');
      const steps: EmStep[] = [
        { label: `Open inlet of standby filter ${c.name.slice(0, 6)}${L(s)} (${c.tags.inl[s]}) – fills and pressurises it`, enter: open(c.tags.inl[s]), done: () => dc(c.tags.inl[s]).pv === 1, maxTime: 60 },
        { label: 'Wait for pressure equalisation (10 s)', done: wait(10), maxTime: 60 },
        { label: `Open outlet of standby filter (${c.tags.out[s]})`, enter: open(c.tags.out[s]), done: () => dc(c.tags.out[s]).pv === 1, maxTime: 60 },
        { label: `Close outlet of duty filter (${c.tags.out[d]})`, enter: shut(c.tags.out[d]), done: () => dc(c.tags.out[d]).pv === 0, maxTime: 60 },
        { label: `Close inlet of duty filter (${c.tags.inl[d]})`, enter: shut(c.tags.inl[d]), done: () => dc(c.tags.inl[d]).pv === 0, maxTime: 60 },
      ];
      if (c.tags.solids) {
        const k = c.tags.solids[d], w8 = wait(8);
        steps.push(
          { label: `Blow back / depressurise the isolated filter and discharge solids: open ${k}`, enter: open(k), done: () => dc(k).pv === 1 && w8(), maxTime: 90 },
          { label: `Close ${k}`, enter: shut(k), done: () => dc(k).pv === 0, maxTime: 60 },
        );
      } else steps.push({ label: 'Depressurise and purge the isolated filter (10 s)', done: wait(10), maxTime: 60 });
      steps.push({ label: 'Switch complete – isolated filter is cleaned and becomes standby', enter: () => { F.foul[d] = 0.02; F.duty = s; }, done: () => true, maxTime: 5 });
      return steps;
    };
    const stop = (): EmStep[] => [{ label: 'Close all filter inlet and outlet valves', enter: () => { [...c.tags.inl, ...c.tags.out].forEach((t) => dc(t).casCommand(0)); }, done: () => [...c.tags.inl, ...c.tags.out].every((t) => dc(t).pv === 0), maxTime: 90 }];
    const seq = plant.addModule(new EquipmentModule(ctx, c.seq, `${c.name} filter changeover sequence`, c.unit, { START: start(), SWITCH: sw(), STOP: stop() }));
    // stappen worden bij elke start opnieuw opgebouwd (duty-filter wisselt)
    const orig = seq.run.bind(seq);
    seq.run = (cmd: string) => {
      if (cmd === 'SWITCH') (seq.commands as Record<string, EmStep[]>).SWITCH = sw();
      if (cmd === 'START') (seq.commands as Record<string, EmStep[]>).START = start();
      return orig(cmd);
    };
    unit?.modules.push(c.seq);
    F.seq = seq;
    plant.onPre((dt) => { for (const i of [0, 1] as const) if (flowing(i)) F.foul[i] += c.rate * dt; });
    return F;
  });
}
