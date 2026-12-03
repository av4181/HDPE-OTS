/**
 * Catalyst activator package PK-2002 (Unipetrol PE3): R-2001, oven F-2002, preheater, filters, BMS en sequenties.
 * Bronnen (alle in de projectmap): 15809-CN1 (BMS), CN2 (filter blowback), CN3 (SEQ-2001), CN4 (complex loops),
 * 15809-ALS-01 (alarm- en setpointlijst), 15809-HMI-01 (BMS-schermen) en Ineos Chapter 3 (Chromium activation).
 *
 * Tagconventie: het document gebruikt een voorvoegsel "7" (gebied) en geen streepje: 7TCSA20113 → TCSA-20113.
 * Instrumenten zonder tag in de documenten (S-2001 gewicht, tote-bin gewicht, drukken in S-2001) zijn OTS-toewijzingen.
 *
 * Opbouw van deze module:
 *   1. instrumenten (AnalogInput) en apparaten (DiscreteDevice) met de setpoints uit de alarmlijst
 *   2. regelaars: master TCSA-20113 → slave TC-20133 → fuel FC-20112 met lead/lag-lucht FCA-20134/20144 (CN4);
 *      fluidisatiegas FC-20101 (N2) en FC-20104 (lucht)
 *   3. het BMS (activatorBms.ts) en de sequenties SEQ-2001 / SEQ-2002 (activatorSeq.ts)
 *   4. fysica-koppeling: kleppen → stromen → ActivatorModel (src/model/activator.ts)
 */
import { AnalogInput } from '../dcs/ai';
import { DiscreteDevice, type DiscreteCfg } from '../dcs/discrete';
import { EquipmentModule, type EmStep } from '../dcs/em';
import { logEvent } from '../dcs/context';
import { Pid } from '../dcs/pid';
import type { Plant } from '../dcs/plant';
import type { AlarmDef } from '../dcs/types';
import type { LimitSpec } from '../dcs/limits';
import { A_BED, ActivatorModel, AIR_FUEL_RATIO, FUEL_MAX, FUEL_MIN, RHO_N, TOTAL_AIR_NM3H, fluidVelocity } from '../model/activator';
import { Bms } from './activatorBms';
import { Seq2001, Seq2002 } from './activatorSeq';
import { MODE_CFG, MOTOR_CFG, SELECTOR_CFG, VALVE_CFG } from './dcCfg';

export const UNIT_ACT = 'ACT';

/** instructeursfouten voor de activator */
export interface ActMal {
  /** pilot ontsteekt niet (ontsteker of pilotgas defect) */
  pilotFail: boolean;
  /** UV-scanner #1/#2 ziet geen vlam */
  scanner: [boolean, boolean];
  /** lekfractie 0..1 per klep: key = 'XV-20109A' etc. */
  leak: Record<string, number>;
  /** brandstofdruk: 0 = normaal, 1 = druk weg */
  fuelSupplyLow: number;
  /** combustion-air blower valt uit */
  fanTrip: boolean;
  /** brandbaar gas bij de ventilator-inlaat (%LEL) */
  hcLel: number;
  /** luchtdroger PK-2001 defect (common trouble) */
  dryerFail: boolean;
  /** stikstof voor de filterblowback weg (0..1) */
  n2Loss: number;
  /** fluidisatiegas geblokkeerd (0..1), bv. grid/filter dicht */
  fluidBlock: number;
  /** extra druk in laadvat S-2001 (MPa) */
  s2001P: number;
  /** thermokoppel-afwijking (°C) op element A van TT-20113 */
  tcDrift: number;
}
export const newMal = (): ActMal => ({ pilotFail: false, scanner: [false, false], leak: {}, fuelSupplyLow: 0, fanTrip: false, hcLel: 0, dryerFail: false, n2Loss: 0, fluidBlock: 0, s2001P: 0, tcDrift: 0 });

/** gedeelde omgeving voor BMS en sequenties (voorkomt cirkelafhankelijkheden) */
export interface ActEnv {
  plant: Plant;
  model: ActivatorModel;
  mal: ActMal;
  bms: Bms;
  seq: Seq2001;
  filt: Seq2002;
  ai(tag: string): AnalogInput;
  dc(tag: string): DiscreteDevice;
  pid(tag: string): Pid;
  /** BMS-/sequentie-commando naar een klep (CAS) */
  cmd(tag: string, v: 0 | 1): void;
  /** drukknop-puls: true (en wissen) als de knop is ingedrukt */
  pb(tag: string): boolean;
  event(src: string, text: string): void;
  tripAlarm(id: string, text: string): void;
  now(): number;
  /** kleppositie van de DCS-regelkleppen (0..1) */
  vpos: { comb: number; sec: number; fuel: number; n2: number; air: number };
  /** light-off posities (nog vast te stellen tijdens commissioning: 7HL20191) */
  LF: { comb: number; sec: number; fuel: number };
  seqIntlk(): boolean;
  seqIntlkBase(): boolean;
}

export interface ActivatorSystem {
  env: ActEnv;
  model: ActivatorModel;
  bms: Bms;
  seq: Seq2001;
  filt: Seq2002;
  mal: ActMal;
  /** 'signalen' voor de BMS-HMI: sleutel = document-tag zonder streepjes (HL20222, GZL20109AC, ...) */
  sig: Record<string, () => boolean | number | string>;
  /** drukken en flows voor de display */
  phys: { pUp: number; pDown: number; pPilot: number; pFan: number; pBed: number; pSupply: number; fuelKgh: number; combNm3h: number; secNm3h: number; gasKgh: number; n2Kgh: number; airKgh: number; pMid: Record<string, number>; velocity: number; dew: number };
  /** catalysator in de batch (kg) voor de laadactie */
  loadBatch(): number;
}

// ───────────── apparaat-configuraties ─────────────
const BMS_VALVE: DiscreteCfg = { ...VALVE_CFG, transitTime: 2, timeLimit: 8 };
const FAST_PULSE: DiscreteCfg = { ...VALVE_CFG, transitTime: 0.2, timeLimit: 2 };
const PB_CFG: DiscreteCfg = {
  spNames: ['—', 'PRESS'], pvNames: ['—', 'PRESSED'], states: { off: 'Released', on: 'Pressed', turningOn: 'Pressing', turningOff: 'Releasing' },
  transitTime: 0.2, timeLimit: 3, abnormal: 0, failWord: ['Release Confirm Lost', 'Press Confirm Lost'],
};
const sw = (a: string, b: string): DiscreteCfg => ({
  spNames: [a, b], pvNames: [a, b], states: { off: a, on: b, turningOn: `To ${b}`, turningOff: `To ${a}` },
  transitTime: 0.5, timeLimit: 3, abnormal: 0, failWord: [`${a} Confirm Lost`, `${b} Confirm Lost`],
});
const SW_ONOFF = sw('OFF', 'ON');
/** ESD-schakelaar: 1 = ingedrukt (trip) */
const SW_ESD = sw('NORMAL', 'TRIPPED');

export function addActivator(plant: Plant): ActivatorSystem {
  const ctx = plant.ctx;
  const U = UNIT_ACT;
  const model = new ActivatorModel();
  const mal = newMal();
  const mods: string[] = [];
  const add = <T extends { tag: string }>(m: T): T => { plant.addModule(m as never); mods.push(m.tag); return m; };
  const AMB = 20;

  // ───────────── toestanden die de fysica deelt ─────────────
  const vpos = { comb: 0.1, sec: 0.94, fuel: 0.13, n2: 0, air: 0 };
  const LF = { comb: 0.1, sec: 0.94, fuel: 0.13 };
  const PURGE_POS = 0.6;
  const phys = { pUp: 0.04, pDown: 0, pPilot: 0, pFan: 0, pBed: 0.02, pSupply: 0.04, fuelKgh: 0, combNm3h: 0, secNm3h: 0, gasKgh: 0, n2Kgh: 0, airKgh: 0, pMid: { A: 0, B: 0 } as Record<string, number>, velocity: 0, dew: 5 };
  let seq!: Seq2001; let filt!: Seq2002; let bms!: Bms;
  let pilotIgnT = 0;
  let pilotLit = false;

  // ───────────── apparaten ─────────────
  const dc: Record<string, DiscreteDevice> = {};
  const dev = (tag: string, desc: string, kind: 'VALVE' | 'MOTOR', cfg: DiscreteCfg, init: 0 | 1 = 0): DiscreteDevice => (dc[tag] = add(new DiscreteDevice(ctx, tag, desc, U, kind, cfg, init)));
  const bmsValve = (tag: string, desc: string, init: 0 | 1 = 0): void => { const d = dev(tag, desc, 'VALVE', BMS_VALVE, init); d.target = 'CAS'; };
  // BMS-kleppen (energize-to-open; ontluchtingen zijn in rust OPEN: 1 = open)
  for (const L of ['A', 'B'] as const) {
    bmsValve(`XV-20109${L}`, `Main fuel gas safety valve 1${L}`);
    bmsValve(`XV-20111${L}`, `Main fuel gas safety valve 2${L}`);
    bmsValve(`XV-20110${L}`, `Main gas vent valve ${L} (open = de-energized)`, 1);
  }
  bmsValve('XV-20119', 'Pilot fuel gas safety valve 1');
  bmsValve('XV-20121', 'Pilot fuel gas safety valve 2');
  bmsValve('XV-20120', 'Pilot fuel gas vent valve (open = de-energized)', 1);
  bmsValve('XV-20127', 'Nitrogen purge valve (furnace / burner post purge)');
  // processkleppen
  const xsv = (tag: string, desc: string): void => { const d = dev(tag, desc, 'VALVE', VALVE_CFG); d.target = 'CAS'; };
  xsv('XSV-20102', 'Fluidizing air on/off valve');
  xsv('XSV-20104', 'Fluidizing nitrogen on/off valve');
  dev('XV-20103', 'Catalyst loading vessel S-2001 dump valve (field operator, local switch 7HS20103)', 'VALVE', VALVE_CFG);
  dev('XV-20130', 'Catalyst activator R-2001 dump valve (field operator, local switch 7HS20130)', 'VALVE', VALVE_CFG);
  for (const [i, t] of ['XV-20177', 'XV-20178', 'XV-20179', 'XV-20180'].entries()) { const d = dev(t, `Internal filter S-2002 blowback valve #${i + 1}`, 'VALVE', FAST_PULSE); d.target = 'CAS'; }
  dev('C-2001', 'Combustion air fan C-2001 (local start 7HSHC2001V)', 'MOTOR', MOTOR_CFG);
  // schakelaars en drukknoppen
  const sel = (tag: string, desc: string, cfg: DiscreteCfg, init: 0 | 1 = 0): DiscreteDevice => dev(tag, desc, 'VALVE', cfg, init);
  sel('HS-20180', 'Main gas valve selector LEG A / LEG B (7HS20180; locked after start)', sw('LEG A', 'LEG B'));
  sel('HS-20119', 'Catalyst activation profile selector (Profile 1 / Profile 2)', sw('PROFILE 1', 'PROFILE 2'));
  sel('THS-20113', 'Bed thermocouple element selector (7THS20113)', sw('ELEMENT A', 'ELEMENT B'));
  sel('HS-20143', 'Burner local start permissive 7HS20143 (DCS soft button)', SW_ONOFF);
  sel('HS-20142', 'DCS remote burner stop 7HS20142 (ON = run permit, OFF = STOP)', SW_ONOFF, 1);
  sel('HS-20102', 'Fixed % oxygen control enable 7FHS20102', SW_ONOFF);
  sel('HS-20122', 'Internal filter ON/OFF select 7HS20122', SW_ONOFF);
  sel('HS-20124', 'Internal filter permissive 7HS20124', SW_ONOFF);
  sel('HS-20166', 'Air dryer PK-2001 start (field operator, 7HS20166)', SW_ONOFF);
  sel('HS-20121', 'Field emergency stop 7HS20121 (7LP-PK2002)', SW_ESD);
  sel('HS-20170', 'BMS emergency stop 7HS20170 (7BMS-01)', SW_ESD);
  sel('HS-20133', 'Remote emergency stop 7HS20133 (CCR)', SW_ESD);
  const PBS: [string, string][] = [
    ['HS-20177', 'Burner (purge) start pushbutton 7HS20177 (local panel)'], ['HS-20176', 'Burner stop pushbutton 7HS20176 (local panel)'], ['HS-20178', 'Burner reset pushbutton 7HS20178'],
    ['HS-20120B', 'Activation recipe select 7HS20120B'], ['HS-20120C', 'Catalyst activator charge ready 7HS20120C'], ['HS-20120D', 'Catalyst loading complete 7HS20120D'],
    ['HS-20120E', 'Activation sequence start 7HS20120E'], ['HS-20120A', 'Activation sequence hold 7HS20120A'], ['HS-20121C', 'Activation sequence resume 7HS20121C'],
    ['HS-20121B', 'Activation sequence stop / abort 7HS20121B'], ['HS-20120H', 'Catalyst activator unloading complete 7HS20120H'],
    ['HS-20123', 'Internal filter reset 7HS20123'], ['HS-20125', 'Internal filter manual blowback start 7HS20125'],
    ['HS-20100', 'Load catalyst batch into S-2001 (field: drums via ejector J-2001)'],
    ['HS-20101', 'Establish minimum fluidization with nitrogen (runs SEQ-2001 command FLUIDIZE)'], ['HS-20105', 'Stop the fluidization (runs SEQ-2001 command STOP_FLUIDIZATION; only with an empty activator)'],
  ];
  for (const [t, d] of PBS) sel(t, d, PB_CFG);
  // maak pushbuttons "operator-vriendelijk": enkel via setSp(1)
  const pb = (tag: string): boolean => {
    const d = dc[tag];
    if (d.sp !== 1) return false;
    d.sp = 0; d.casSp = 0; d.position = 0;
    return true;
  };

  // ───────────── instrumenten ─────────────
  const LIM = (hh?: number, h?: number, l?: number, ll?: number, hp: 'CRITICAL' | 'WARNING' = 'WARNING'): LimitSpec[] => [
    ...(hh !== undefined ? [{ param: 'HI_HI_ALM' as const, limit: hh, priority: 'CRITICAL' as const }] : []),
    ...(h !== undefined ? [{ param: 'HI_ALM' as const, limit: h, priority: hp }] : []),
    ...(l !== undefined ? [{ param: 'LO_ALM' as const, limit: l, priority: 'WARNING' as const }] : []),
    ...(ll !== undefined ? [{ param: 'LO_LO_ALM' as const, limit: ll, priority: 'CRITICAL' as const }] : []),
  ];
  const ais: Record<string, AnalogInput> = {};
  const aiMk = (tag: string, desc: string, eu: string, lo: number, hi: number, read: () => number, specs: LimitSpec[] = [], opts: { tau?: number; noise?: number; decimals?: number; deadband?: number } = {}): AnalogInput => {
    const a = add(new AnalogInput(ctx, tag, desc, U, eu, lo, hi, read, specs, { tau: 2, noise: 0.001 * (hi - lo), ...opts }));
    ais[tag] = a;
    plant.historian.register({ module: tag, path: `${tag}/AI1/OUT.CV`, label: 'PV', eu, lo, hi, get: () => a.pv });
    return a;
  };
  const noisy = (rel: number) => (hi: number, lo = 0): number => rel * (hi - lo);
  void noisy;
  // oven en temperaturen (alarmlijst)
  for (const L of ['A', 'B', 'C']) aiMk(`TZT-20131${L}`, `Furnace outlet temperature – BMS shutdown (${L})`, '°C', 0, 1100, () => model.tFurnaceOut, LIM(982, 926, undefined, undefined), { tau: 4, decimals: 0 });
  aiMk('TT-20132', 'Furnace outlet temperature', '°C', 0, 1100, () => model.tFurnaceOut, LIM(undefined, 926), { tau: 4, decimals: 0 });
  aiMk('TI-20133', 'Furnace outlet temperature (TC-20133 PV, TE-20133)', '°C', 0, 1100, () => model.tFurnaceOut, [], { tau: 4, decimals: 0 });
  aiMk('TZT-20139', 'Preheater outlet temperature – BMS shutdown', '°C', 0, 1100, () => model.tPreheater, LIM(815, 790), { tau: 5, decimals: 0 });
  aiMk('TT-20115', 'Preheater outlet temperature', '°C', 0, 1100, () => model.tPreheater, LIM(815, 790), { tau: 5, decimals: 0 });
  // bed
  const bedT = (off: number): number => (model.inBed > 1 ? model.tBed - off : model.tBed);
  aiMk('TT-20113A', 'Catalyst activator bed temperature – bottom, element A', '°C', 0, 1100, () => bedT(0) + mal.tcDrift, LIM(undefined, 910), { tau: 8, decimals: 1 });
  aiMk('TT-20113B', 'Catalyst activator bed temperature – bottom, element B', '°C', 0, 1100, () => bedT(0), LIM(undefined, 910), { tau: 8, decimals: 1 });
  aiMk('TT-20112', 'Catalyst activator bed temperature – middle', '°C', 0, 1100, () => bedT(1.5), LIM(undefined, 910), { tau: 8, decimals: 1 });
  aiMk('TT-20101', 'Catalyst activator bed temperature – top', '°C', 0, 1100, () => bedT(3), LIM(undefined, 910), { tau: 8, decimals: 1 });
  aiMk('TDI-20113', 'Bed temperature deviation, element A vs B (software)', '°C', 0, 100, () => Math.abs(ais['TT-20113A'].pv - ais['TT-20113B'].pv), LIM(undefined, 5), { tau: 0.5, decimals: 1, noise: 0 });
  aiMk('TI-20113', 'Bed temperature repeat for the field (activator unloading)', '°C', 0, 1100, () => (dc['THS-20113'].sp === 1 ? ais['TT-20113B'].pv : ais['TT-20113A'].pv), [], { tau: 0.5, decimals: 1, noise: 0 });
  // drukken in de gastrein
  const pAI = (tag: string, desc: string, rd: () => number, hi: number, lim: LimitSpec[], dec = 4): AnalogInput => aiMk(tag, desc, 'MPa', 0, hi, rd, lim, { tau: 1, decimals: dec, noise: hi * 0.0004 });
  pAI('PZT-20120', 'Main fuel gas pressure – upstream of the safety valves', () => phys.pUp, 0.1, LIM(undefined, undefined, 0.011, 0.01, 'WARNING'));
  for (const L of ['A', 'B', 'C']) pAI(`PZT-20115${L}`, `Main fuel gas pressure (${L}) – downstream of the safety valves`, () => phys.pDown, 0.1, LIM(0.034, 0.03, 0.014, 0.01));
  for (const L of ['A', 'B']) pAI(`PZT-20118${L}`, `Valve proving pressure leg ${L} (between the safety valves)`, () => phys.pMid[L], 0.1, []);
  pAI('PZT-20117', 'Pilot fuel gas pressure – upstream', () => 0.003, 0.01, LIM(undefined, undefined, 0.002, 0.001), 4);
  for (const L of ['A', 'B', 'C']) pAI(`PZT-20122${L}`, `Pilot fuel gas pressure (${L}) – downstream`, () => phys.pPilot, 0.01, LIM(0.005, 0.004, 0.002, 0.001), 4);
  for (const L of ['A', 'B', 'C']) pAI(`PZT-20133${L}`, `Combustion air fan gauge pressure (${L})`, () => phys.pFan, 0.01, LIM(0.005, undefined, 0.0018, 0.0013), 4);
  aiMk('QZT-20136', 'Furnace hydrocarbon analyzer (fan C-2001 inlet)', '%LEL', 0, 100, () => mal.hcLel, LIM(20, 15), { tau: 2, decimals: 1, noise: 0.05 });
  aiMk('QT-20100', 'Activator vent stream hydrocarbon analyzer', '%LEL', 0, 100, () => 0.5 + mal.hcLel * 0.2, LIM(20, 15), { tau: 5, decimals: 1, noise: 0.05 });
  // luchtstromen en brandstof
  aiMk('FT-20134', 'Combustion air flow', 'Nm³/h', 0, 3500, () => phys.combNm3h, [{ param: 'LO_ALM', limit: 320, priority: 'WARNING' }, { param: 'LO_LO_ALM', limit: 157, priority: 'CRITICAL' }], { tau: 1.5, decimals: 0, noise: 3 });
  aiMk('FT-20144', 'Secondary air flow', 'Nm³/h', 0, 3500, () => phys.secNm3h, [{ param: 'LO_ALM', limit: 1067, priority: 'WARNING' }, { param: 'LO_LO_ALM', limit: 949, priority: 'CRITICAL' }], { tau: 1.5, decimals: 0, noise: 3 });
  aiMk('FT-20112', 'Fuel gas flow to the burner', 'kg/h', 0, 150, () => phys.fuelKgh, [], { tau: 1.5, decimals: 1, noise: 0.1 });
  // fluidisatiegas
  aiMk('FT-20101', 'Fluidizing nitrogen flow', 'kg/h', 0, 250, () => phys.n2Kgh, [], { tau: 1.5, decimals: 1, noise: 0.2 });
  aiMk('FT-20104', 'Fluidizing air flow', 'kg/h', 0, 250, () => phys.airKgh, [], { tau: 1.5, decimals: 1, noise: 0.2 });
  aiMk('FZT-20103', 'Fluidizing gas flow – BMS (N2 + air)', 'kg/h', 0, 250, () => phys.gasKgh, [{ param: 'LO_ALM', limit: 80, priority: 'WARNING' }, { param: 'LO_LO_ALM', limit: 65, priority: 'CRITICAL' }], { tau: 1.5, decimals: 1, noise: 0.2 });
  aiMk('SY-20101', 'Fluidizing velocity in the activator (calculated from FZT-20103)', 'cm/s', 0, 15, () => phys.velocity, [], { tau: 0.5, decimals: 2, noise: 0 });
  // drukken in het bed en het filter
  aiMk('PT-20126', 'Catalyst activator bed pressure', 'MPa', 0, 0.1, () => phys.pBed, [{ param: 'HI_ALM', limit: 0.031, priority: 'WARNING' }], { tau: 1, decimals: 4, noise: 0.00004 });
  aiMk('PT-20111', 'Activator fluidizing gas pressure', 'MPa', 0, 0.1, () => phys.pSupply, [{ param: 'HI_HI_ALM', limit: 0.05, priority: 'CRITICAL' }, { param: 'HI_ALM', limit: 0.045, priority: 'WARNING' }, { param: 'LO_ALM', limit: 0.035, priority: 'WARNING' }, { param: 'LO_LO_ALM', limit: 0.018, priority: 'CRITICAL' }], { tau: 1, decimals: 4, noise: 0.00005 });
  aiMk('PDI-20126', 'Catalyst activator bed differential pressure (software)', 'MPa', 0, 0.02, () => (model.inBed * 9.81) / A_BED / 1e6, [], { tau: 2, decimals: 4, noise: 0 });
  aiMk('PDT-20142', 'Internal filter S-2002 differential pressure', 'MPa', 0, 0.015, () => 0.0008 + model.foul * 0.0075, [{ param: 'HI_HI_ALM', limit: 0.007, priority: 'CRITICAL' }, { param: 'HI_ALM', limit: 0.006, priority: 'WARNING' }], { tau: 2, decimals: 4, noise: 0.00001 });
  aiMk('PDT-20102', 'External guard filter S-2003 differential pressure', 'MPa', 0, 0.02, () => 0.0004 + model.guardFoul * 0.004, [{ param: 'HI_HI_ALM', limit: 0.015, priority: 'CRITICAL' }, { param: 'HI_ALM', limit: 0.01, priority: 'WARNING' }], { tau: 3, decimals: 4, noise: 0.00001 });
  aiMk('PT-20110', 'Catalyst loading vessel S-2001 pressure', 'MPa', 0, 0.1, () => 0.0015 + mal.s2001P, [{ param: 'HI_ALM', limit: 0.04, priority: 'WARNING' }], { tau: 1, decimals: 4, noise: 0.00002 });
  aiMk('PT-20144', 'Internal filter blowback nitrogen supply (surge pot V-2001)', 'MPa', 0, 1, () => filt?.pSurge ?? 0.5, [{ param: 'LO_ALM', limit: 0.375, priority: 'WARNING' }, { param: 'LO_LO_ALM', limit: 0.35, priority: 'CRITICAL' }], { tau: 0.5, decimals: 3, noise: 0.0005 });
  // analyzers
  aiMk('QT-20101', 'Fluidizing air dew point (air dryer outlet)', '°C', -110, 20, () => phys.dew, [{ param: 'HI_ALM', limit: -45, priority: 'WARNING' }], { tau: 5, decimals: 1, noise: 0.05 });
  aiMk('QT-20102', 'Fluidizing gas oxygen analyzer (vendor scale: 100 = air)', '%', 0, 100, () => (seq?.airFrac ?? 0) * 100, [], { tau: 5, decimals: 1, noise: 0.05 });
  // inventaris (OTS)
  aiMk('WI-20101', 'Catalyst loading vessel S-2001 content (OTS)', 'kg', 0, 500, () => model.inLoad, [], { tau: 1, decimals: 0, noise: 0 });
  aiMk('WI-20113', 'Catalyst inventory in activator R-2001 (OTS)', 'kg', 0, 500, () => model.inBed, [], { tau: 1, decimals: 0, noise: 0 });
  aiMk('WI-20160', 'Tote bin V-2003 weight (OTS)', 'kg', 0, 500, () => model.inTote, [], { tau: 1, decimals: 0, noise: 0 });
  aiMk('LI-20102', 'Activator KO pot V-2002 level (OTS, LSH-20102)', '%', 0, 100, () => model.koLevel, [{ param: 'HI_ALM', limit: 80, priority: 'WARNING' }], { tau: 2, decimals: 1, noise: 0 });
  aiMk('XI-20101', 'Activation degree Cr³⁺ → Cr⁶⁺ (OTS indicator)', '%', 0, 100, () => model.activation * 100, [], { tau: 2, decimals: 1, noise: 0 });

  // state-based alarming: lage-stroomalarmen alleen als de brander of de fluidisatie in bedrijf is
  const burnerOn = (): boolean => !!bms && bms.state !== 'IDLE' && bms.state !== 'TRIPPED';
  const fluidOn = (): boolean => phys.gasKgh > 1 || burnerOn();
  for (const t of ['FT-20134', 'FT-20144', 'FZT-20103', 'PZT-20133A', 'PZT-20133B', 'PZT-20133C', 'PZT-20120']) ais[t].limits.gate = t === 'PZT-20120' ? () => true : burnerOn;
  for (const L of ['A', 'B', 'C']) { ais[`PZT-20115${L}`].limits.gate = () => !!bms && bms.mainEnergized; ais[`PZT-20122${L}`].limits.gate = () => !!bms && bms.pilotEnergized; }
  ais['PT-20111'].limits.gate = fluidOn;
  ais['QT-20101'].limits.gate = () => dc['HS-20166'].pv === 1;
  ais['PT-20144'].limits.gate = () => !!filt && filt.permissive;

  // ───────────── regelaars (CN4) ─────────────
  const pidMk = (tag: string, desc: string, eu: string, lo: number, hi: number, pv: () => AnalogInput, specs: LimitSpec[], cfg: { kp: number; ti: number; direct?: boolean }, init: { sp: number; out: number; mode: 'MAN' | 'AUTO' | 'CAS' }): Pid => {
    const p = add(new Pid(ctx, tag, desc, U, eu, lo, hi, () => ({ pv: pv().pv, status: pv().status }), specs, { kp: cfg.kp, ti: cfg.ti, direct: !!cfg.direct, deadband: 0 }, init));
    plant.historian.register({ module: tag, path: `${tag}/PID1/PV.CV`, label: 'PV', eu, lo, hi, get: () => p.pv });
    plant.historian.register({ module: tag, path: `${tag}/PID1/SP.CV`, label: 'SP', eu, lo, hi, get: () => p.sp });
    plant.historian.register({ module: tag, path: `${tag}/PID1/OUT.CV`, label: 'OUT', eu, lo: 0, hi: 100, get: () => p.out });
    return p;
  };
  const tcsa = pidMk('TCSA-20113', 'Catalyst activator bed temperature controller (master, SP from SEQ-2001)', '°C', 0, 1100, () => (dc['THS-20113'].sp === 1 ? ais['TT-20113B'] : ais['TT-20113A']), [{ param: 'HI_HI_ALM', limit: 910, priority: 'CRITICAL' }, { param: 'HI_ALM', limit: 905, priority: 'WARNING' }], { kp: 4, ti: 800 }, { sp: 20, out: 0, mode: 'MAN' });
  const tc = pidMk('TC-20133', 'Furnace outlet temperature controller (slave of TCSA-20113)', '°C', 0, 1100, () => ais['TI-20133'], [], { kp: 1.2, ti: 60 }, { sp: 20, out: 0, mode: 'MAN' });
  tc.primary = tcsa; tcsa.secondary = tc;
  const fc112 = pidMk('FC-20112', 'Furnace fuel gas flow controller (FV-20112)', 'kg/h', 0, 150, () => ais['FT-20112'], [], { kp: 0.6, ti: 5 }, { sp: FUEL_MIN, out: LF.fuel * 100, mode: 'MAN' });
  const fca134 = pidMk('FCA-20134', 'Furnace combustion air flow controller (FV-20134)', 'Nm³/h', 0, 3500, () => ais['FT-20134'], [], { kp: 0.5, ti: 5 }, { sp: 356, out: LF.comb * 100, mode: 'MAN' });
  const fca144 = pidMk('FCA-20144', 'Furnace secondary air flow controller (FV-20144)', 'Nm³/h', 0, 3500, () => ais['FT-20144'], [], { kp: 0.5, ti: 5 }, { sp: 3285, out: LF.sec * 100, mode: 'MAN' });
  const fc101 = pidMk('FC-20101', 'Activator fluidizing nitrogen flow controller (FV-20101, FC)', 'kg/h', 0, 250, () => ais['FT-20101'], [], { kp: 0.5, ti: 4 }, { sp: 0, out: 0, mode: 'MAN' });
  const fc104 = pidMk('FC-20104', 'Activator fluidizing air flow controller (FV-20104, FO)', 'kg/h', 0, 250, () => ais['FT-20104'], [], { kp: 0.5, ti: 4 }, { sp: 0, out: 0, mode: 'MAN' });
  // 7UY20112: fuel-vraag uit de slave; lead/lag: lucht leidt bij stijgende vraag, volgt bij dalende vraag (CN4 §7FC20112)
  const demand = (): number => FUEL_MIN + (tc.out / 100) * (FUEL_MAX - FUEL_MIN);
  fc112.casSpProvider = () => Math.min(demand(), fca134.pv / AIR_FUEL_RATIO);
  fca134.casSpProvider = () => Math.max(demand(), fc112.pv) * AIR_FUEL_RATIO;
  fca144.casSpProvider = () => TOTAL_AIR_NM3H - fca134.sp;
  fc101.casSpProvider = () => seq.flowSp.n2;
  fc104.casSpProvider = () => seq.flowSp.air;

  // ───────────── env, BMS en sequenties ─────────────
  const em = (tag: string, desc: string, commands: Record<string, EmStep[]>): EquipmentModule => add(new EquipmentModule(ctx, tag, desc, U, commands));
  const tripDefs = new Map<string, { def: AlarmDef; msg: string }>();
  const env: ActEnv = {
    plant, model, mal, bms: null as never, seq: null as never, filt: null as never,
    ai: (t) => ais[t], dc: (t) => dc[t], pid: (t) => plant.pid(t),
    cmd: (t, v) => dc[t].casCommand(v),
    pb,
    event: (src, text) => logEvent(ctx, { tag: src === 'BMS' ? 'BMS-2001' : src, description: text, unit: U }, 'EVENT', 'MESSAGE', text),
    tripAlarm: (id, text) => {
      const def: AlarmDef = { module: 'BMS-2001', param: `TRIP_${id}`, description: 'Burner management system F-2002 master trip', unit: U, area: ctx.area, node: ctx.node, type: 'PROCESS', priority: 'CRITICAL' };
      tripDefs.set(id, { def, msg: text });
    },
    now: () => plant.clock.elapsed, vpos, LF,
    seqIntlk: () => true, seqIntlkBase: () => true,
  };
  bms = new Bms(env); env.bms = bms;
  seq = new Seq2001(env); env.seq = seq;
  filt = new Seq2002(env); env.filt = filt;

  /** hoofdreeks-interlocks (CN3): true = alle voorwaarden vervuld */
  const dryerRunning = (): boolean => dc['HS-20166'].pv === 1 && !mal.dryerFail;
  const base = (): boolean =>
    ais['PT-20111'].pv > 0.018 && ais['PT-20111'].pv < 0.05 && ais['TT-20113A'].pv < 910 && bms.healthy && !filt.fault && dryerRunning() && ais['TT-20115'].pv < 815 && !dc['XSV-20102'].failActive && !dc['XSV-20104'].failActive;
  env.seqIntlkBase = base;
  env.seqIntlk = () => base() && dc['XV-20103'].pv === 0 && dc['XV-20130'].pv === 0;

  // permissives van de catalysatoroverdracht (CN3)
  const bedCold = (): boolean => ais['TT-20113A'].pv < 100;
  dc['XV-20103'].conditions = [
    { id: 'BED_HOT', text: 'Activator bed temperature above 100 °C (TCSA-20113)', blocking: () => !bedCold(), bypassed: false },
    { id: 'DUMP_OPEN', text: 'Activator dump valve XV-20130 not proven closed', blocking: () => dc['XV-20130'].pv !== 0, bypassed: false },
    { id: 'S2001_P', text: 'Loading vessel pressure above 0.0035 MPa(g) (PSAH20110)', blocking: () => ais['PT-20110'].pv > 0.0035, bypassed: false },
    { id: 'NOT_ENABLED', text: 'Charge not enabled (7HL20120C): select a profile, press Charge Ready with SEQ_INTLK met', blocking: () => !(seq.chargeReady && seq.recipeSelected && !seq.loadingComplete), bypassed: false },
    { id: 'NO_FLUID', text: 'No minimum fluidizing flow (catalyst would fall through the grid plate): start the N2 fluidization first', blocking: () => phys.gasKgh < 65, bypassed: false },
  ];
  dc['XV-20130'].conditions = [
    { id: 'BED_HOT', text: 'Activator bed temperature above 100 °C: cool down first (TCSA-20113)', blocking: () => !bedCold(), bypassed: false },
    { id: 'NOT_DONE', text: 'Unloading is only allowed after the activation is completed or aborted (7HL20120G / 7HL20120B)', blocking: () => !seq.unloadPermit, bypassed: false },
    { id: 'VEL', text: 'Fluidizing velocity must be at Vinit (7SY20101 = Vinit) to keep the grid plate free during unloading', blocking: () => Math.abs(phys.velocity - (seq.recipe?.vInit ?? 3.5)) > 0.5, bypassed: false },
    { id: 'S2001_OPEN', text: 'Catalyst loading vessel dump valve XV-20103 not closed', blocking: () => dc['XV-20103'].pv !== 0, bypassed: false },
  ];
  dc['C-2001'].conditions = [{ id: 'HC', text: 'Combustible gas detected at the fan inlet (QZA2H20136): start inhibited', blocking: () => ais['QZT-20136'].pv >= 20, bypassed: false }];
  // de ESD-/leg-schakelaars blokkeren niet zelf; wel is de legkeuze na de start vergrendeld
  dc['HS-20180'].lockText = () => (bms.state !== 'IDLE' && bms.state !== 'TRIPPED' ? 'Main gas valve selection cannot be changed after the start (until the next start-up)' : null);

  // ───────────── equipment modules ─────────────
  const ok = (): EmStep => ({ label: 'Done', done: () => true, maxTime: 5 });
  void ok;
  let bmsRes = true;
  em('BMS-2001', 'Burner management system F-2002 (shortcuts for the BMS panel pushbuttons)', {
    START: [{ label: 'Burner (purge) start 7HS20177', enter: () => { bmsRes = bms.pressStart(); }, done: () => true, fail: () => (bmsRes ? null : bms.startMsg), maxTime: 5 }],
    STOP: [{ label: 'Burner stop 7HS20176', enter: () => bms.pressStop(), done: () => true, maxTime: 5 }],
    RESET: [{ label: 'Burner reset 7HS20178', enter: () => { bmsRes = bms.pressReset(); }, done: () => true, fail: () => (bmsRes ? null : bms.startMsg), maxTime: 5 }],
  });
  // SEQ-2001: de DCS-stappen van de handmatige voorbereiding (Establish minimum fluidizing velocity with nitrogen)
  const emSeq = em('SEQ-2001', 'Catalyst activation sequence SEQ-2001 (fluidization preparation; automatic profile via the sequence display)', {
    FLUIDIZE: [
      { label: 'Verify sequence interlocks (SEQ_INTLK) and that a profile is selected', done: () => env.seqIntlkBase() && seq.recipeSelected, fail: () => (!seq.recipeSelected ? 'Select the activation profile first (7HS20120B)' : !env.seqIntlkBase() ? 'Sequence interlocks not met' : null), maxTime: 30 },
      { label: 'Close the fluidizing air valve XSV-20102, open the nitrogen valve XSV-20104', enter: () => seq.setFluid(0), done: () => dc['XSV-20102'].pv === 0 && dc['XSV-20104'].pv === 1, maxTime: 30 },
      { label: 'FC-20104 tracks FC-20101, FC-20101 in CASCADE with SP = Vinit', enter: () => { seq.vSp = seq.recipe?.vInit ?? 3.5; fc104.setMode('MAN'); fc101.setMode('CAS'); }, done: () => fc101.actual === 'CAS', maxTime: 10 },
      { label: 'Wait until the velocity reaches Vinit', done: () => phys.velocity >= (seq.recipe?.vInit ?? 3.5) * 0.95, maxTime: 600 },
    ],
    STOP_FLUIDIZATION: [{ label: 'Stop the fluidization (only with an empty activator)', enter: () => { seq.stopFluid(); seq.vSp = 0; fc101.setMode('MAN'); fc101.out = 0; fc104.setMode('MAN'); fc104.out = 0; }, done: () => true, maxTime: 5 }],
  });
  em('SEQ-2002', 'Internal filter S-2002 blowback sequence', {
    BLOWBACK: [{ label: 'Manual blowback start 7HS20125', enter: () => { dc['HS-20125'].sp = 1; }, done: () => true, maxTime: 5 }],
  });

  // ───────────── DCS-logica en fysica per tijdstap ─────────────
  let runWas = false;
  const rate = (cur: number, tgt: number, dt: number): number => cur + Math.max(-0.1 * dt, Math.min(0.1 * dt, tgt - cur));
  plant.onPre((dt) => {
    // 1. beveiliging en sequenties
    bms.update(dt);
    seq.update(dt);
    filt.update(dt);
    // gebruikersopdracht laden van S-2001
    if (pb('HS-20100')) model.loadVessel(loadBatch());
    // schermknoppen voor de EM-commando's van SEQ-2001 (zelfde als het faceplate)
    if (pb('HS-20101')) emSeq.run('FLUIDIZE');
    if (pb('HS-20105')) emSeq.run('STOP_FLUIDIZATION');
    // vloeistof en transfers
    if (dc['XV-20103'].position > 0.5) model.transfer('load', dt);
    if (dc['XV-20130'].position > 0.5) model.transfer('bed', dt);

    // 2. DCS: geforceerde standen voor purge en light-off, vrijgave in RUN
    const run = bms.running;
    const force = (p: Pid, outPct: number): void => { p.target = 'MAN'; p.out = outPct; };
    if (bms.ppc) { force(fca134, PURGE_POS * 100); force(fca144, PURGE_POS * 100); force(fc112, 0); force(tc, 0); force(tcsa, 0); }
    else if (!run) { force(fca134, LF.comb * 100); force(fca144, LF.sec * 100); force(fc112, bms.pilotEnergized || bms.mainEnergized ? LF.fuel * 100 : LF.fuel * 100); force(tc, 0); if (!seq.running && seq.state !== 'HELD') force(tcsa, 0); else tcsa.target = 'MAN'; }
    else if (!runWas) {
      // RUN-flank: CN3 "Initialize Catalyst Activator Bed Temperature": TCSA AUTO, TC/FC/FCA in CASCADE
      tcsa.target = 'AUTO'; tc.target = 'CAS'; fc112.target = 'CAS'; fca134.target = 'CAS'; fca144.target = 'CAS';
    }
    runWas = run;
    // SEQ-2001: temperatuur-SP in AUTO
    if (seq.running && tcsa.actual === 'AUTO') tcsa.sp = Math.max(tcsa.lo, Math.min(tcsa.hi, seq.tSp));
    // fluidisatieregelaars: actieve gas in CAS, de andere volgt (bumploze overgang)
    const airOn = dc['XSV-20102'].sp === 1, n2On = dc['XSV-20104'].sp === 1;
    if (seq.fluidActive && seq.state !== 'HELD') {
      if (n2On && fc101.actual !== 'CAS' && fc101.target !== 'CAS') fc101.target = 'CAS';
      if (airOn && fc104.actual !== 'CAS' && fc104.target !== 'CAS') fc104.target = 'CAS';
    }
    if (!n2On && fc101.target === 'CAS') { fc101.target = 'MAN'; fc101.out = fc104.out; }
    if (!airOn && fc104.target === 'CAS') { fc104.target = 'MAN'; fc104.out = fc101.out; }
    // CN3 (7FC20101.MV_TRKON / 7FC20104.MV_TRKON): de regelaar van het niet-actieve gas volgt continu de uitgang van de actieve (stootvrije gasomschakeling)
    if (airOn && !n2On && fc101.target === 'MAN') fc101.out = fc104.out;
    if (n2On && !airOn && fc104.target === 'MAN') fc104.out = fc101.out;

    // 3. kleppen en stromen
    vpos.comb = rate(vpos.comb, fca134.out / 100, dt);
    vpos.sec = rate(vpos.sec, fca144.out / 100, dt);
    vpos.fuel = rate(vpos.fuel, fc112.out / 100, dt);
    vpos.n2 = rate(vpos.n2, fc101.out / 100, dt);
    vpos.air = rate(vpos.air, fc104.out / 100, dt);
    if (mal.fanTrip && dc['C-2001'].pv === 1) dc['C-2001'].tripNow();
    const fanSpd = dc['C-2001'].position;
    phys.combNm3h = 3500 * vpos.comb * fanSpd;
    phys.secNm3h = 3500 * vpos.sec * fanSpd;
    const qTot = phys.combNm3h + phys.secNm3h;
    phys.pFan = 0.0055 * fanSpd * fanSpd * (1 - 0.6 * (qTot / 7000) ** 2);
    phys.pUp = 0.04 * (1 - mal.fuelSupplyLow);
    // gasleg: gemiddeld drukverloop tussen de kleppen en stroomvrijgave naar de brander
    let legFlow = 0;
    for (const L of ['A', 'B'] as const) {
      const p1 = dc[`XV-20109${L}`].position, p2 = dc[`XV-20111${L}`].position, pv = dc[`XV-20110${L}`].position;
      const leak1 = (mal.leak[`XV-20109${L}`] ?? 0) * 20, leak2 = (mal.leak[`XV-20111${L}`] ?? 0) * 20;
      const gIn = 2 * p1 + (1 - p1) * leak1, gOut = 2 * p2 + (1 - p2) * leak2, gVent = 2 * pv;
      const tot = gIn + gOut + gVent;
      const ss = tot > 0 ? (gIn * phys.pUp + gOut * phys.pDown) / tot : phys.pMid[L];
      phys.pMid[L] += (ss - phys.pMid[L]) * (1 - Math.exp(-tot * dt));
      legFlow = Math.max(legFlow, Math.min(p1, p2));
    }
    phys.fuelKgh = 150 * vpos.fuel * Math.sqrt(Math.max(0, phys.pUp / 0.04)) * (legFlow > 0.98 ? 1 : legFlow);
    const downTarget = legFlow > 0.5 ? (0.0145 + 0.0075 * (phys.fuelKgh / FUEL_MAX)) * (phys.pUp / 0.04) : 0;
    phys.pDown += (downTarget - phys.pDown) * (1 - Math.exp(-dt / 3));
    const pilotOpen = dc['XV-20119'].position > 0.98 && dc['XV-20121'].position > 0.98 && dc['XV-20120'].position < 0.02;
    const pilotFrac = Math.min(dc['XV-20119'].position, dc['XV-20121'].position) * (1 - dc['XV-20120'].position);
    phys.pPilot += (0.0032 * pilotFrac - phys.pPilot) * (1 - Math.exp(-dt / 0.8));
    if (!pilotOpen || phys.pPilot < 0.0008) { pilotLit = false; pilotIgnT = 0; }
    else if (bms.ignOn && !mal.pilotFail) { pilotIgnT += dt; if (pilotIgnT >= 2) pilotLit = true; } else if (!pilotLit) pilotIgnT = 0;
    // fluidisatiegas
    const header = Math.max(0, 1 - mal.fluidBlock);
    phys.pSupply = (0.041 - 6e-5 * phys.gasKgh) * (1 - 0.9 * mal.fluidBlock);
    phys.n2Kgh = 250 * vpos.n2 * dc['XSV-20104'].position * header;
    phys.airKgh = 250 * vpos.air * dc['XSV-20102'].position * header;
    phys.gasKgh = phys.n2Kgh + phys.airKgh;
    // bed- en filterdruk, velocity (CN3-formule met actuele omstandigheden)
    const dpFilter = 0.0008 + model.foul * 0.0075;
    phys.pBed = 0.008 + 2.2e-5 * phys.gasKgh + dpFilter + 0.0035 * (model.inBed / 340) + (phys.gasKgh > 1 ? 0 : -0.008);
    const rhoMix = phys.gasKgh > 0.1 ? phys.gasKgh / (phys.airKgh / RHO_N.air + phys.n2Kgh / RHO_N.n2) : RHO_N.air;
    phys.velocity = fluidVelocity(phys.gasKgh, rhoMix, ais['TT-20113A'].pv, phys.pBed);
    // luchtdroger: dauwpunt −60 °C als de droger loopt, anders +5 °C (CN3 start air dryer)
    phys.dew += ((dryerRunning() ? -62 : 5) - phys.dew) * (1 - Math.exp(-dt / 240));
    // 4. oven, preheater en bed
    const airFrac = phys.gasKgh > 0.1 ? phys.airKgh / phys.gasKgh : 1;
    const mainOpen = legFlow > 0.5 ? 1 : 0;
    model.step(dt, {
      fuelKgh: phys.fuelKgh * mainOpen, pilotFlame: pilotLit, combNm3h: phys.combNm3h, secNm3h: phys.secNm3h,
      gasKgh: phys.gasKgh, airFrac, fan: fanSpd > 0.5, catalystKg: model.inBed, ambientC: AMB, pBedMPa: phys.pBed,
    });
    void airFrac;
  });
  // alarmen voor trips en sequentie
  const holdDef: AlarmDef = { module: 'SEQ-2001', param: 'HOLD', description: 'Catalyst activation sequence held', unit: U, area: ctx.area, node: ctx.node, type: 'PROCESS', priority: 'WARNING' };
  const filtDef: AlarmDef = { module: 'SEQ-2002', param: 'CYCLE_FAULT', description: 'Internal filter blowback cycle fault', unit: U, area: ctx.area, node: ctx.node, type: 'PROCESS', priority: 'WARNING' };
  plant.onPost(() => {
    for (const [id, t] of tripDefs) ctx.alarms.set(t.def, bms.latched.has(id), `${t.msg}`, null);
    ctx.alarms.set(holdDef, seq.state === 'HELD', `Sequence held: ${seq.holdReasons.join('; ')}`, null);
    ctx.alarms.set(filtDef, filt.fault, `Internal filter fault: ${filt.faultText}`, null);
  });

  // ───────────── signalen voor de BMS-HMI ─────────────
  const lamp = (tag: string, want: 0 | 1): boolean => dc[tag].pv === want;
  const sig: ActivatorSystem['sig'] = {
    HL20217: () => bms.healthy, HL20222: () => bms.state === 'IDLE' && bms.healthy, HL20143: () => dc['HS-20143'].sp === 1, HL20226: () => ['PURGE_POS', 'PURGE'].includes(bms.state) || ['LOWFIRE', 'PTFI', 'PFEP', 'MTFI', 'MFEP', 'RUN'].includes(bms.state),
    HL20190: () => bms.ppc, HL20227: () => bms.purgePosOk && bms.ppc, HL20228: () => bms.state === 'PURGE' && bms.purgeT > 0, HL20214: () => ['LOWFIRE', 'PTFI', 'PFEP', 'MTFI', 'MFEP', 'RUN'].includes(bms.state),
    HL20220: () => ['LOWFIRE', 'PTFI', 'PFEP', 'MTFI', 'MFEP', 'RUN'].includes(bms.state), HL20191: () => bms.lowFireCmd && bms.state !== 'IDLE' && bms.state !== 'TRIPPED' || bms.state === 'IDLE', HL20213: () => bms.lowFireOk,
    HL20223: () => bms.state === 'PTFI', HL20211: () => bms.pilotEnergized && model.pilotLit, HL20215: () => bms.pilotEnergized, HL20229: () => bms.state === 'PFEP', HL20216: () => bms.mainEnergized,
    HL20212: () => model.flameMain && bms.mainEnergized, HL20221: () => bms.state === 'MTFI' || bms.state === 'MFEP', HL20186: () => bms.running, HL20180: () => dc['HS-20180'].sp === 1,
    PURGE_TIME: () => Math.round(bms.purgeRemaining), BMS_STATE: () => bms.state, SEL_LEG: () => bms.selectedLeg,
    HL20276: () => bms.proveFailed,
    FLUID_STATE: () => { const st = emSeq.state; const a = emSeq.stepLabels.find((x) => x.status === 'active' || x.status === 'failed'); return st === 'Running' || st === 'Failed' ? `${st}: ${a?.label ?? ''}`.slice(0, 60) : st; },
    SEQ_STATE: () => seq.state, SEQ_SEG: () => `${seq.seg + 1} / ${seq.recipe?.segs.length ?? 0}`, SEQ_REC: () => seq.recipeName, SEQ_MSG: () => seq.msg || (seq.holdReasons.join('; ')),
    SEQ_VSP: () => seq.vSp.toFixed(2), SEQ_TSP: () => seq.tSp.toFixed(0), SEQ_ELAP: () => Math.round(seq.elapsed / 60), FIRST_OUT: () => (bms.firstOut ? bms.textOf(bms.firstOut) : '—'),
    BZS20140: () => bms.scannerSees(0), BZS20141: () => bms.scannerSees(1),
    GZL20127C: () => lamp('XV-20127', 0), GZL20109AC: () => lamp('XV-20109A', 0), GZL20111AC: () => lamp('XV-20111A', 0), GZL20109BC: () => lamp('XV-20109B', 0), GZL20111BC: () => lamp('XV-20111B', 0),
    GZL20119C: () => lamp('XV-20119', 0), GZL20121C: () => lamp('XV-20121', 0), GZL20110AC: () => lamp('XV-20110A', 0), GZL20110BC: () => lamp('XV-20110B', 0),
    GZL20134O: () => vpos.comb >= 0.55, GZL20144O: () => vpos.sec >= 0.55, GZL20134C: () => Math.abs(vpos.comb - LF.comb) < 0.03, GZL20144C: () => Math.abs(vpos.sec - LF.sec) < 0.03, GZL20112C: () => Math.abs(vpos.fuel - LF.fuel) < 0.03,
    PS1: () => true, PS2: () => true, PLC: () => true, IGN: () => bms.ignOn,
    SEQ_INTLK: () => env.seqIntlk(), HL20120B: () => seq.recipeSelected, HL20120C: () => seq.chargeReady, HL20120D: () => seq.loadingComplete, HL20120E: () => seq.state === 'RUNNING', HL20120A: () => seq.state === 'HELD', HL20120G: () => seq.state === 'COMPLETE', FILTER_ON: () => filt.permissive, XA20130: () => filt.cycleOn, XA20131: () => filt.fault,
  };
  // valve-proving signalen per leg
  const flag = (L: 'A' | 'B', k: string): (() => boolean) => () => !!bms.prove[L].flags[k];
  for (const [L, ids] of [['A', { close: 'HL20250', open2: 'HL20236', l1a: 'HL20241', l1b: 'HL20242', open1: 'HL20234', l2a: 'HL20253', l2b: 'HL20255' }], ['B', { close: 'HL20251', open2: 'HL20237', l1a: 'HL20246', l1b: 'HL20248', open1: 'HL20235', l2a: 'HL20258', l2b: 'HL20231' }]] as const) {
    sig[ids.close] = flag(L, 'closeVent'); sig[ids.open2] = flag(L, 'open2nd'); sig[ids.l1a] = flag(L, 'lt1a'); sig[ids.l1b] = flag(L, 'lt1b');
    sig[ids.open1] = flag(L, 'open1st'); sig[ids.l2a] = flag(L, 'lt2a'); sig[ids.l2b] = flag(L, 'lt2b'); sig[`PASS${L}`] = () => bms.prove[L].passed;
  }
  sig.NOFLAME1 = () => !bms.scannerSees(0); sig.NOFLAME2 = () => !bms.scannerSees(1);
  for (const L of ['A', 'B'] as const) for (const k of ['closeVent', 'ventClosed', 'open2nd', 'lt1a', 'lt1b', 'open1st', 'lt2a', 'lt2b']) sig[`VP_${L}_${k}`] = flag(L, k);
  // trip-signalen: T<id> (actief), FO<id> (first-out)
  for (const t of bms.trips) { sig[`T_${t.id}`] = () => bms.now.has(t.id) || (bms.state === 'TRIPPED' && bms.latched.has(t.id) && t.cond()); sig[`FO_${t.id}`] = () => bms.firstOut === t.id; }

  const loadBatch = (): number => seq.recipe?.batchKg ?? [245, 340][dc['HS-20119'].sp];

  // ───────────── historian: extra regel-trends en eenheid ─────────────
  plant.units.push({ tag: U, description: 'Catalyst activator package PK-2002 (R-2001, F-2002, BMS, SEQ-2001/2002)', area: ctx.area, modules: mods });

  return { env, model, bms, seq, filt, mal, sig, phys, loadBatch };
}
