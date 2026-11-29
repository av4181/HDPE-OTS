import type { Catalyst } from './catalyst';
import { GC_CYCLE } from './reactorInstruments';

export const START_T = 83; // °C: 2 °C onder het eindsetpunt (85 °C) – "keep 2 °C lower than final set point"
export const FINAL_T = 85;

/** feed-regelaars per reactor: [HSR, C2=, LSR, H2 hoog, H2 laag, hexeen] */
export const FEEDS = {
  1: { hsr: 'FIC-30101', c2: 'FIC-30102', lsr: 'FIC-30103', h2a: 'FIC-30104', h2b: 'FIC-30108', c6: 'FIC-30105', tic: 'TIC-30120', cw: 'TIC-30227', teal: 'FIC-30080', dic: 'DIC-30131' },
  2: { hsr: 'FIC-30141', c2: 'FIC-30142', lsr: 'FIC-30143', h2a: 'FIC-30144', h2b: 'FIC-30148', c6: 'FIC-30145', tic: 'TIC-30160', cw: 'TIC-30267', teal: 'FIC-30081', dic: 'DIC-30161' },
} as const;

/**
 * Beginstand "koude opstart Ziegler monomodaal": beide reactoren vloeistofvol met schone isobutaan, circulatiepompen en koelsysteem in bedrijf,
 * alle voedingen dicht, geen katalysator/TEAL, Cr-systeem gekozen (moet naar Ziegler), V-3009 bijna leeg, dagtank V-3005 gevuld.
 */
export function coldStart(c: Catalyst): void {
  const { plant, rx, dc, process: P, calc, startup } = c;
  startup.active = true;
  c.sample.forEach((l) => l.reset()); // monsterlijnen dicht: de operator start SEQ-4052 / SEQ-4152
  rx.forEach((r) => r.coldStart(FINAL_T - 0.5));
  for (const n of [1, 2] as const) {
    const f = FEEDS[n];
    for (const tag of [f.hsr, f.c2, f.lsr, f.h2a, f.h2b, f.c6, f.teal]) {
      const p = plant.pid(tag);
      p.setMode('MAN'); p.out = 0; p.sp = 0;
    }
    plant.pid(f.dic).setMode('AUTO');
    const tic = plant.pid(f.tic);
    tic.setMode('AUTO'); tic.sp = FINAL_T; // vorige run op eindwaarde: de operator moet het setpoint verlagen
  }
  // katalysatorsectie: pomp draait op LIR, geen slurry, selector nog op Chromium, V-3009 bijna leeg
  c.stopSeq(); c.abortSeq();
  dc['HS-30129'].setSp(0);
  dc['XV-30061'].casCommand(1); dc['XV-30063'].casCommand(1);
  plant.pid('FIC-30050').sp = 0;
  plant.pid('FIC-30061').sp = 1000;
  P.vol = 1.4; P.cata = 0.4 * P.vol; P.conc10 = 0;
  calc.init(0.4, (P.vol / 4) * 100);
  P.chargeDayTank('ZG'); P.chargeDayTank('CR');
  P.zgPot.liq = 0; P.zgPot.cata = 0; P.crPot.liq = 0; P.crPot.cata = 0;
  P.cataToR1 = 0; P.cataToR2 = 0;
  // opstartverwarming van het koelmiddel (E-3003) houdt de reactoren op temperatuur zolang er nog geen reactiewarmte is
  dc['XV-30221'].casCommand(1);
  for (let i = 0; i < 1200; i++) plant.tick(0.5); // regelkringen en temperaturen laten inregelen
  // restant van de uitregeling weg: schone reactoren, GC's starten met een lege analyse
  rx.forEach((r) => { r.zn.x.fill(0); r.zn.x[1] = 0.01; r.zn.rpTph = 0; r.rp = 0; r.w = 0; r.tealInv = 0; });
  startup.gc.forEach((g, i) => { g.c2 = 0; g.h2 = 0; g.c6 = rx[i].c6Mol; g.snap = null; g.resultAt = Infinity; g.sampleAt = plant.clock.elapsed + GC_CYCLE * (0.3 + 0.4 * i); });
  for (let i = 0; i < 20; i++) plant.tick(0.5);
  plant.alarms.alarms.clear();
  plant.journal.records.length = 0;
}
