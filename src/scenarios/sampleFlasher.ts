import { AnalogInput } from '../dcs/ai';
import { DiscreteDevice } from '../dcs/discrete';
import { EquipmentModule, type EmStep } from '../dcs/em';
import type { Plant } from '../dcs/plant';
import { VALVE_CFG } from './dcCfg';

/**
 * Monsterlijn naar de analyzers (sample flasher S-4003): sequentie SEQ-4052 (R-3001) naar "Sample flasher SHELL Franklin REV 0".
 *  - Prestart:  operator start de sequentie → XV-30127 open, wachten tot hij open is.
 *  - Sampling:  XV-40060 (180° kogelkraan) heen, wacht t_holdsampling, terug, wacht t_holdsampling – de sequentie loopt de hele productie door.
 *  - Cleaning:  bij STOP: XV-30127 dicht, wachten tot dicht, XV-40060 vijf keer bedienen om de lijn leeg te blazen.
 *  - Falen:     operator abort, klep faalt of PI-40062 HH (1,6 barg): sequentie stopt, XV-30127 dicht, XV-40060 dicht, herstart vanaf het begin.
 * Typische druk in de flasher: 0,4 barg basis en 1–1,2 barg tijdens een monster (1 minuut per cyclus).
 * Aanname OTS: R-3002 heeft een identieke monsterlijn (SEQ-4152, XV-30167, XV-50060, PI-50062).
 * De sequentie sluit ook de analyzer-lijn aan (stroomkleppen UZV-56A1/A2 resp. B1/B2 en de gedeelde kop UZV-56Z1–Z3).
 */
export const T_HOLD_SAMPLING = 15; // s
export interface SampleLine {
  n: 0 | 1;
  seq: EquipmentModule;
  isol: DiscreteDevice; // XV-30127 / XV-30167
  ball: DiscreteDevice; // XV-40060 / XV-50060
  pTag: string;
  /** monster kan genomen worden (sequentie bemonstert en de volledige lijn staat open) */
  ok(): boolean;
  /** aantal bemonsteringsslagen sinds start */
  strokes: number;
  phase: string;
  /** terug naar stilstand (alle kleppen dicht) – beginstand van het opstartscenario */
  reset(): void;
}

const UNIT = 'SFL';

export function addSampleFlashers(plant: Plant, rxDens: [() => boolean, () => boolean], lines: [string, string]): [SampleLine, SampleLine] {
  const ctx = plant.ctx;
  if (!plant.units.find((u) => u.tag === UNIT)) plant.units.push({ tag: UNIT, description: 'Sample flasher S-4003 and LPSR overhead guard filters S-4012A/B', area: ctx.area, modules: [] });
  const unit = plant.units.find((u) => u.tag === UNIT)!;
  const mk = (n: 0 | 1): SampleLine => {
    const R = n === 0 ? 'R-3001' : 'R-3002';
    const isolTag = n === 0 ? 'XV-30127' : 'XV-30167', ballTag = n === 0 ? 'XV-40060' : 'XV-50060', pTag = n === 0 ? 'PI-40062' : 'PI-50062';
    const seqTag = lines[n], stream = n === 0 ? 'A' : 'B';
    const isol = plant.addModule(new DiscreteDevice(ctx, isolTag, `${R} sample line isolation valve (sample flasher)`, UNIT, 'VALVE', VALVE_CFG, 0));
    const ball = plant.addModule(new DiscreteDevice(ctx, ballTag, `${R} sample ball valve 180° (sampling stroke)`, UNIT, 'VALVE', { ...VALVE_CFG, transitTime: 3 }, 0));
    const streamValves = (): DiscreteDevice[] => [`UZV-56${stream}1`, `UZV-56${stream}2`, 'UZV-56Z1', 'UZV-56Z2', 'UZV-56Z3'].map((t) => plant.dc(t));
    const L: SampleLine = { n, seq: null as never, isol, ball, pTag, ok: () => false, strokes: 0, phase: 'Idle', reset: () => undefined };
    let ph = 0, openHold = 0, cycleOpen = false, cleaning = 0, cleanT = 0;
    let p = 0.4;
    plant.addModule(new AnalogInput(ctx, pTag, `${R} sample flasher pressure`, UNIT, 'barg', 0, 3, () => p, [{ param: 'HI_ALM', limit: 1.4, priority: 'WARNING' }, { param: 'HI_HI_ALM', limit: 1.7, priority: 'CRITICAL' }], { tau: 1, noise: 0.004, decimals: 2 }));
    plant.historian.register({ module: pTag, path: `${pTag}/AI1/OUT.CV`, label: 'PV', eu: 'barg', lo: 0, hi: 3, get: () => plant.ai(pTag).pv });
    unit.modules.push(isolTag, ballTag, pTag);
    const sampling = (): boolean => L.seq.state === 'Running' && L.seq.stepIndex === 2;
    const steps = (): EmStep[] => [
      { label: `Prestart: open ${isolTag} (sample isolation) and wait until open`, enter: () => { isol.casCommand(1); L.strokes = 0; }, done: () => isol.pv === 1, maxTime: 40 },
      { label: `Line up analyser: open UZV-56${stream}1/${stream}2 and sample header UZV-56Z1/Z2/Z3`, enter: () => streamValves().forEach((v) => v.casCommand(1)), done: () => streamValves().every((v) => v.pv === 1), maxTime: 60 },
      {
        label: `Sampling: cycle ${ballTag}, hold ${T_HOLD_SAMPLING} s each way (runs all production)`,
        enter: () => { ph = 0; openHold = 0; cycleOpen = false; },
        done: () => false, maxTime: 1e12,
        fail: () => (p > 1.7 ? `${pTag} high-high (1.7 barg): sample flasher overpressure` : null),
      },
    ];
    const clean: EmStep[] = [
      { label: `Cleaning: close ${isolTag}, wait until closed`, enter: () => { isol.casCommand(0); cleaning = 0; cleanT = 0; }, done: () => isol.pv === 0, maxTime: 40 },
      { label: `Cleaning: operate ${ballTag} five times to clear the line`, enter: () => { cleaning = 1; cleanT = 0; }, done: () => cleaning === 11, maxTime: 200 },
      { label: 'Close analyser stream valves', enter: () => { [`UZV-56${stream}1`, `UZV-56${stream}2`].forEach((t) => plant.dc(t).casCommand(0)); }, done: () => plant.dc(`UZV-56${stream}1`).pv === 0, maxTime: 40 },
    ];
    const abort: EmStep[] = [{ label: `ABORT: close ${isolTag} and ${ballTag}`, enter: () => { isol.casCommand(0); ball.casCommand(0); }, done: () => isol.pv === 0 && ball.pv === 0, maxTime: 40 }];
    const seq = plant.addModule(new EquipmentModule(ctx, seqTag, `${R} sample flasher sampling sequence (SEQ-4052)`, UNIT, { START: steps(), STOP: clean, ABORT: abort }));
    seq.maxTime = 1e12;
    seq.interrupts.add('STOP'); seq.interrupts.add('ABORT');
    seq.state = 'Complete'; seq.target = 'STOP'; seq.pv = 'STOP';
    seq.onFail = () => { isol.casCommand(0); ball.casCommand(0); };
    unit.modules.push(seqTag);
    L.reset = () => {
      seq.state = 'Complete'; seq.target = 'STOP'; seq.pv = 'STOP'; seq.error = 0; seq.errorText = ''; cleaning = 0; cycleOpen = false; openHold = 0;
      isol.casCommand(0); ball.casCommand(0); streamValves().forEach((v) => v.casCommand(0)); p = 0.4;
    };
    L.seq = seq;
    L.ok = () => sampling() && isol.pv === 1 && streamValves().every((v) => v.pv === 1) && rxDens[n]();
    plant.onPre((dt) => {
      // monsterslag XV-40060
      if (sampling()) {
        openHold += dt;
        if (openHold >= T_HOLD_SAMPLING && ball.pv === (cycleOpen ? 1 : 0)) {
          openHold = 0; cycleOpen = !cycleOpen; ball.casCommand(cycleOpen ? 1 : 0); if (cycleOpen) L.strokes++;
        }
        L.phase = cycleOpen ? 'Sample admitted (XV open)' : 'Sample released to GC';
      } else if (seq.state === 'Running' && seq.target === 'STOP' && cleaning >= 1) {
        cleanT += dt;
        if (cleanT >= 3) { cleanT = 0; cleaning++; ball.casCommand(cleaning % 2 === 0 ? 1 : 0); }
        L.phase = `Cleaning stroke ${Math.floor(cleaning / 2)}/5`;
      } else L.phase = seq.state === 'Failed' ? 'Failed' : 'Idle';
      void ph;
      // druk: 0,4 barg basis, 1–1,2 barg tijdens het monster (alleen met open isolatie en reactorvloeistof)
      const tgt = isol.pv === 1 && ball.position > 0.5 && rxDens[n]() ? 1.1 : 0.4;
      p += (tgt - p) * Math.min(1, dt / 5);
    });
    return L;
  };
  return [mk(0), mk(1)];
}
