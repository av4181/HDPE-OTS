/**
 * Burner Management System (BMS) van oven F-2002 – 15809-CN1-01 Rev C (EN 746-2, SIL 3 AADvance).
 *
 * Toestandsmachine:  IDLE → PURGE_POS → PURGE (125 s + valve proving beide legs) → LOWFIRE → PTFI (10 s) → PFEP (3 s)
 *                    → MTFI (10 s) → MFEP (3 s) → RUN.  Elke master trip → TRIPPED (alle kleppen in veilige stand, N2-nuggetspoeling),
 *                    reset met de Burner Reset-knop als alle oorzaken weg zijn.
 * Het BMS bedient de kleppen rechtstreeks via casCommand (de operator kan ze niet verstellen) en stuurt de DCS aan met
 *   7HL20190 (purge position command) en 7HL20191 (low fire position command).
 */
import type { ActEnv } from './activator';

export type BmsState = 'IDLE' | 'PURGE_POS' | 'PURGE' | 'LOWFIRE' | 'PTFI' | 'PFEP' | 'MTFI' | 'MFEP' | 'RUN' | 'TRIPPED';
export type Leg = 'A' | 'B';

/** instellingen uit CN1 (seconden / MPa) */
export const BMS_CFG = {
  purgeTime: 125, purgeSettle: 15, purgePosTimeout: 240, lowFireTimeout: 240,
  ptfi: 10, pfep: 3, mtfi: 10, mfep: 3, flameFailure: 3, n2PostPurge: 10, safeStartFlame: 20,
  vpsVentSettle: 5, vpsQuick: 3, vpsLong: 22, vpsStab: 5,
  leakAbove: 0.01, leakBelow: 0.022,
};

export interface TripDef {
  id: string;
  /** tekst zoals op de Interlocks-HMI */
  text: string;
  /** tag(s) uit het document */
  ref: string;
  /** conditie is actief (afhankelijk van de toestand) */
  armed: () => boolean;
  /** true = veiligheidsgrens overschreden */
  cond: () => boolean;
  /** hydrocarbon: stikstof blijft open tot reset */
  n2Hold?: boolean;
  /** weergave in de Interlocks-HMI (kolom Master Trip) */
  listed?: boolean;
}

/** valve proving per leg: stappen A..E uit CN1 */
interface Prove {
  leg: Leg;
  entered: boolean;
  step: number;
  t: number;
  flags: Record<string, boolean>;
  passed: boolean;
}
const FLAG_KEYS = ['closeVent', 'ventClosed', 'open2nd', 'lt1a', 'lt1b', 'open1st', 'lt2a', 'lt2b'] as const;
const newProve = (leg: Leg): Prove => ({ leg, entered: false, step: 0, t: 0, flags: Object.fromEntries(FLAG_KEYS.map((k) => [k, false])), passed: false });

export class Bms {
  state: BmsState = 'IDLE';
  /** s in de huidige toestand */
  t = 0;
  /** purge-timer (s): start 15 s nadat de purge-standen bewezen zijn */
  purgeT = 0;
  legLatched: Leg = 'A';
  firstOut: string | null = null;
  /** alle trips die sinds de laatste reset actief waren */
  latched = new Set<string>();
  /** huidige actieve (nog niet gewiste) oorzaken */
  now = new Set<string>();
  n2Until = 0;
  n2Hold = false;
  /** laatste reden waarom een start werd geweigerd (voor display / begeleiding) */
  startMsg = '';
  proveFailed = false;
  prove: Record<Leg, Prove> = { A: newProve('A'), B: newProve('B') };
  proveOrder: Leg[] = ['A', 'B'];
  proveIdx = 0;
  /** pilotstatus */
  ignOn = false;
  /** drukken in de lucht van het afsluitertreintje (modelfysica staat in activator.ts) */
  readonly trips: TripDef[];
  private noFlameT = 0;
  private flameFlag = 0;
  private flameSeenT = 0;
  private flameLoss = [0, 0];
  private wasRun = false;

  constructor(private env: ActEnv) {
    const e = env;
    const act = (s: BmsState[]): boolean => s.includes(this.state);
    const burnerOn: BmsState[] = ['PURGE_POS', 'PURGE', 'LOWFIRE', 'PTFI', 'PFEP', 'MTFI', 'MFEP', 'RUN'];
    const pilotEnergized: BmsState[] = ['PTFI', 'PFEP', 'MTFI', 'MFEP'];
    const mainEnergized: BmsState[] = ['MTFI', 'MFEP', 'RUN'];
    const vote = (tags: string[], bad: (v: number) => boolean): boolean => tags.filter((t) => e.ai(t).status === 'BAD' || bad(e.ai(t).pv)).length >= 2;
    const one = (tag: string, bad: (v: number) => boolean): boolean => e.ai(tag).status === 'BAD' || bad(e.ai(tag).pv);
    const flameAny = (): boolean => this.scannerSees(0) || this.scannerSees(1);
    const mainFor = (): number => (act(mainEnergized) && this.t > 0 ? 1 : 0);
    void mainFor;
    this.trips = [
      { id: 'FLUID_LL', text: 'FLUIDIZING GAS LOW LOW FLOW', ref: '7FZA2L20103', armed: () => act(burnerOn), cond: () => one('FZT-20103', (v) => v < 65), listed: true },
      { id: 'PILOT_HH', text: 'PILOT HIGH HIGH GAS PRESSURE VOTE TRIP', ref: '7PZYA2H20122', armed: () => act(pilotEnergized), cond: () => vote(['PZT-20122A', 'PZT-20122B', 'PZT-20122C'], (v) => v > 0.005), listed: true },
      { id: 'MAIN_HH', text: 'MAIN HIGH HIGH GAS PRESSURE VOTE TRIP', ref: '7PZYA2H20115', armed: () => act(mainEnergized) && this.t > 10, cond: () => vote(['PZT-20115A', 'PZT-20115B', 'PZT-20115C'], (v) => v > 0.034), listed: true },
      { id: 'MAIN_LL', text: 'MAIN LOW LOW GAS PRESSURE VOTE TRIP', ref: '7PZYA2L20115', armed: () => act(mainEnergized) && this.t > 10, cond: () => vote(['PZT-20115A', 'PZT-20115B', 'PZT-20115C'], (v) => v < 0.01), listed: true },
      { id: 'AIR_LL', text: 'COMBUSTION AIR LOW LOW PRESSURE VOTE TRIP', ref: '7PZYA2L20133', armed: () => act(burnerOn) && this.t > 5, cond: () => vote(['PZT-20133A', 'PZT-20133B', 'PZT-20133C'], (v) => v < 0.0013), listed: true },
      { id: 'HC', text: 'HIGH COMBUSTIBLES LEVEL DETECTED', ref: '7QZA2H20136', armed: () => true, cond: () => one('QZT-20136', (v) => v >= 20), n2Hold: true, listed: true },
      { id: 'PILOT_LL', text: 'PILOT LOW LOW GAS PRESSURE VOTE TRIP', ref: '7PZA2L20122', armed: () => act(pilotEnergized) && this.t > 6, cond: () => vote(['PZT-20122A', 'PZT-20122B', 'PZT-20122C'], (v) => v < 0.001), listed: true },
      { id: 'ESD_BMS', text: 'BMS EMERGENCY SHUTDOWN - ESD', ref: '7HZS20133', armed: () => true, cond: () => e.dc('HS-20133').sp === 1, listed: true },
      { id: 'FURN_HH', text: 'FURNACE OUTLET HIGH HIGH TEMPERATURE VOTE TRIP', ref: '7TZYA2H20131', armed: () => true, cond: () => vote(['TZT-20131A', 'TZT-20131B', 'TZT-20131C'], (v) => v >= 982), listed: true },
      { id: 'PRE_HH', text: 'PREHEATER OUTLET HIGH HIGH TEMPERATURE', ref: '7TZA2H20139', armed: () => true, cond: () => one('TZT-20139', (v) => v >= 815), listed: true },
      { id: 'FAN', text: 'COMBUSTION AIR FAN STOP TRIP', ref: '7XSHC2001', armed: () => act(burnerOn) && this.t > 3, cond: () => e.dc('C-2001').pv !== 1, listed: true },
      { id: 'ESD_REMOTE', text: 'REMOTE EMERGENCY', ref: '7HZS20170', armed: () => true, cond: () => e.dc('HS-20170').sp === 1, listed: true },
      { id: 'ESD_FIELD', text: 'FIELD EMERGENCY STOP', ref: '7HZS20121', armed: () => true, cond: () => e.dc('HS-20121').sp === 1, listed: true },
      // niet op de HMI-lijst maar wel in tabel 1 van CN1
      { id: 'PILOT_UP_LL', text: 'PILOT FUEL GAS LOW PRESSURE DURING IGNITION', ref: '7PZA2L20117', armed: () => act(pilotEnergized) && this.t > 6, cond: () => one('PZT-20117', (v) => v < 0.001) },
      { id: 'MAIN_UP_LL', text: 'MAIN FUEL GAS LOW PRESSURE UPSTREAM OF SAFETY VALVES', ref: '7PZA2L20120', armed: () => act(['PURGE', 'LOWFIRE', 'PTFI', 'PFEP', 'MTFI', 'MFEP', 'RUN']) && this.t > 5, cond: () => one('PZT-20120', (v) => v < 0.01) },
      { id: 'FLAME_LOSS', text: 'LOSS OF FLAME AT SCANNERS #1 AND #2 DURING RUN MODE', ref: '7BZA20140/41', armed: () => act(['RUN']), cond: () => this.flameLoss[0] >= BMS_CFG.flameFailure && this.flameLoss[1] >= BMS_CFG.flameFailure },
      { id: 'VENT_MISMATCH', text: 'MAIN GAS VENT VALVE POSITION MISMATCH', ref: '7XA20110A/B', armed: () => act(burnerOn), cond: () => e.dc('XV-20110A').failActive || e.dc('XV-20110B').failActive },
      { id: 'SAFE_START', text: 'SAFE START CHECK FAILURE (valve not proven closed / flame detected)', ref: 'CN1 tabel 2', armed: () => this.state === 'IDLE' && this.t > 12, cond: () => !this.valvesClosed() || this.noFlameT > BMS_CFG.safeStartFlame },
    ];
    void flameAny;
  }

  /** tekst bij een trip-id (ook de sequentie-fouten die niet in de interlocklijst staan) */
  textOf(id: string): string {
    const extra: Record<string, string> = { VPS: 'VALVE PROVING FAILED', PTFI: 'PILOT TRIAL FOR IGNITION FAILED', MTFI: 'MAIN TRIAL FOR IGNITION FAILED', PURGEPOS: 'PURGE POSITION NOT PROVEN', LOWFIRE: 'LOW FIRE POSITION NOT PROVEN' };
    return this.trips.find((t) => t.id === id)?.text ?? extra[id] ?? id;
  }

  // ───────────── hulpfuncties voor de HMI ─────────────
  /** een UV-scanner ziet een vlam (instructeur kan een scanner laten falen) */
  scannerSees(i: 0 | 1): boolean {
    return this.env.model.flameSeen && !this.env.mal.scanner[i];
  }
  /** pos. bewezen dicht van alle gasafsluiters (CN1 tabel 2a) */
  valvesClosed(): boolean {
    const e = this.env;
    return ['XV-20127', 'XV-20109A', 'XV-20111A', 'XV-20109B', 'XV-20111B', 'XV-20119', 'XV-20121'].every((t) => e.dc(t).pv === 0);
  }
  pilotValvesClosed(): boolean {
    return this.env.dc('XV-20119').pv === 0 && this.env.dc('XV-20121').pv === 0;
  }
  /** aan het eind van de purge: conditie voor de DCS (7HL20190 / 20191) */
  get ppc(): boolean { return this.state === 'PURGE_POS' || this.state === 'PURGE'; }
  /** low-fire commando: staat aan zolang het BMS niet in RUN is (zo houdt de DCS de regelkleppen op light-off) */
  get lowFireCmd(): boolean { return this.state !== 'RUN' && !this.ppc; }
  get running(): boolean { return this.state === 'RUN'; }
  get healthy(): boolean { return this.state !== 'TRIPPED'; }
  get purgePosOk(): boolean { const e = this.env; return e.vpos.comb >= 0.55 && e.vpos.sec >= 0.55; }
  get lowFireOk(): boolean {
    const e = this.env;
    return Math.abs(e.vpos.comb - e.LF.comb) < 0.03 && Math.abs(e.vpos.sec - e.LF.sec) < 0.03 && Math.abs(e.vpos.fuel - e.LF.fuel) < 0.03;
  }
  get pilotEnergized(): boolean { return ['PTFI', 'PFEP', 'MTFI', 'MFEP'].includes(this.state); }
  get mainEnergized(): boolean { return ['MTFI', 'MFEP', 'RUN'].includes(this.state); }
  /** purge-timer die loopt van 125 naar 0 (display "Purge Time (sec)") */
  get purgeRemaining(): number { return this.state === 'PURGE' ? Math.max(0, BMS_CFG.purgeTime - this.purgeT) : this.state === 'PURGE_POS' ? BMS_CFG.purgeTime : 0; }
  get proving(): boolean { return this.state === 'PURGE' && this.purgeT > 0 && !this.proveAllDone; }
  get proveAllDone(): boolean { return this.proveIdx >= 2; }
  get selectedLeg(): Leg { return this.env.dc('HS-20180').sp === 1 ? 'B' : 'A'; }

  // ───────────── bediening ─────────────
  /** Burner (purge) start drukknop 7HS20177 */
  pressStart(): boolean {
    const e = this.env;
    if (this.state !== 'IDLE') { this.startMsg = `Burner is not ready (state ${this.state})`; return false; }
    if (e.dc('C-2001').pv !== 1) { this.startMsg = 'Combustion air fan C-2001 is not running'; return false; }
    if (e.dc('HS-20143').sp !== 1) { this.startMsg = 'Burner local start permissive 7HS20143 is not enabled in the DCS'; return false; }
    if (e.dc('HS-20142').sp !== 1) { this.startMsg = 'DCS remote burner stop 7HS20142 is active'; return false; }
    if (!this.valvesClosed()) { this.startMsg = 'Safe start check: gas valves not proven closed'; return false; }
    if (this.noFlameT > 0) { this.startMsg = 'Safe start check: flame detected'; return false; }
    this.legLatched = this.selectedLeg; // na de start kan de keuze niet meer wijzigen
    this.proveOrder = this.legLatched === 'A' ? ['A', 'B'] : ['B', 'A'];
    this.proveIdx = 0; this.prove = { A: newProve('A'), B: newProve('B') }; this.proveFailed = false;
    this.go('PURGE_POS'); this.purgeT = 0;
    this.startMsg = '';
    this.env.event('BMS', 'Burner start: pre-purge sequence started');
    return true;
  }
  pressStop(): void {
    if (this.state === 'IDLE' || this.state === 'TRIPPED') return;
    this.env.event('BMS', 'Normal burner stop');
    this.safeOutputs();
    this.go('IDLE');
  }
  /** Burner Reset 7HS20178: wist de trip en de first-out als alle oorzaken weg zijn */
  pressReset(): boolean {
    if (this.state !== 'TRIPPED') { this.latched.clear(); this.firstOut = null; return true; }
    if (this.now.size > 0) { this.startMsg = 'Reset refused: a trip condition is still active'; return false; }
    this.latched.clear(); this.firstOut = null; this.n2Hold = false; this.n2Until = 0; this.proveFailed = false;
    this.env.dc('C-2001').setMode('AUTO');
    this.env.dc('XV-20127').casCommand(0);
    this.go('IDLE');
    this.env.event('BMS', 'Burner reset');
    return true;
  }

  private entered = false;
  /** true bij de eerste tijdstap in een toestand */
  private first(): boolean { if (this.entered) return false; this.entered = true; return true; }
  private go(s: BmsState): void { this.state = s; this.t = 0; this.entered = false; }

  /** alle gasafsluiters sluiten, ontluchtingen open (de-energized state) */
  private safeOutputs(): void {
    const e = this.env;
    for (const t of ['XV-20109A', 'XV-20111A', 'XV-20109B', 'XV-20111B', 'XV-20119', 'XV-20121']) e.cmd(t, 0);
    for (const t of ['XV-20110A', 'XV-20110B', 'XV-20120']) e.cmd(t, 1);
    this.ignOn = false;
    this.env.dc('XV-20127').casCommand(0);
  }

  private trip(id: string, text: string, n2Hold = false): void {
    if (this.state === 'TRIPPED') return;
    this.latched.add(id);
    if (!this.firstOut) this.firstOut = id;
    this.proveFailed = this.proveFailed || id === 'VPS';
    this.safeOutputs();
    this.n2Hold = n2Hold;
    this.n2Until = this.env.now() + BMS_CFG.n2PostPurge;
    this.env.dc('XV-20127').casCommand(1); // stikstof-nuggetspoeling na een trip
    if (n2Hold) this.env.dc('C-2001').casCommand(0); // hydrocarbon: ventilator uit (7XZLC2001V)
    this.go('TRIPPED');
    this.env.event('BMS', `MASTER TRIP: ${text}`);
    this.env.tripAlarm(id, text);
  }

  // ───────────── valve proving (CN1 stappen A–F) ─────────────
  private legTags(l: Leg): { v1: string; vent: string; v2: string; pt: string } {
    return l === 'A' ? { v1: 'XV-20109A', vent: 'XV-20110A', v2: 'XV-20111A', pt: 'PZT-20118A' } : { v1: 'XV-20109B', vent: 'XV-20110B', v2: 'XV-20111B', pt: 'PZT-20118B' };
  }
  /** loopt de proving van de leg die nu aan de beurt is. true = klaar (geslaagd) */
  private provingTick(dt: number): void {
    if (this.proveAllDone) return;
    const leg = this.proveOrder[this.proveIdx];
    const p = this.prove[leg];
    const T = this.legTags(leg);
    const e = this.env;
    const P = e.ai(T.pt).pv;
    p.t += dt;
    const C = BMS_CFG;
    const fail = (why: string): void => { this.trip('VPS', `VALVE PROVING FAILED leg ${leg}: ${why}`); };
    switch (p.step) {
      case 0: // A: ontluchting sluiten, 5 s wachten, dicht bewijzen
        if (!p.entered) { p.entered = true; e.cmd(T.vent, 0); p.flags.closeVent = true; }
        if (p.t >= C.vpsVentSettle) { if (e.dc(T.vent).pv !== 0) return fail(`vent valve ${T.vent} not proven closed`); p.flags.ventClosed = true; p.step = 1; p.t = 0; p.entered = false; }
        break;
      case 1: // B: 2e klep open, 3 s, snelle lektest 1e klep
        if (!p.entered) { p.entered = true; e.cmd(T.v2, 1); p.flags.open2nd = true; }
        if (p.t >= C.vpsQuick) { if (P > C.leakAbove) return fail(`leak test 1st valve ${T.v1} (quick), ${P.toFixed(4)} MPa`); p.flags.lt1a = true; p.step = 2; p.t = 0; p.entered = false; }
        break;
      case 2: // C: 22 s, lektest 1e klep, dan 2e klep sluiten + 5 s
        if (p.t >= C.vpsLong && !p.flags.lt1b) { if (P > C.leakAbove) return fail(`leak test 1st valve ${T.v1}, ${P.toFixed(4)} MPa`); p.flags.lt1b = true; e.cmd(T.v2, 0); }
        if (p.flags.lt1b && p.t >= C.vpsLong + C.vpsStab) { p.step = 3; p.t = 0; p.entered = false; }
        break;
      case 3: // D: 1e klep open, 3 s, snelle lektest 2e klep (druk moet opbouwen)
        if (!p.entered) { p.entered = true; e.cmd(T.v1, 1); p.flags.open1st = true; }
        if (p.t >= C.vpsQuick) { if (P < C.leakBelow) return fail(`leak test 2nd valve ${T.v2} (quick), ${P.toFixed(4)} MPa`); p.flags.lt2a = true; p.step = 4; p.t = 0; p.entered = false; }
        break;
      case 4: // E: 22 s, lektest 2e klep; dan 1e klep dicht en ontluchting open
        if (p.t >= C.vpsLong) {
          if (P < C.leakBelow) return fail(`leak test 2nd valve ${T.v2}, ${P.toFixed(4)} MPa`);
          p.flags.lt2b = true; p.passed = true; e.cmd(T.v1, 0); e.cmd(T.vent, 1);
          this.proveIdx++; // F: dezelfde test voor de tweede klepenset
        }
        break;
    }
  }

  private scannersOk(): boolean { return this.env.model.flameSeen; }

  // ───────────── tijdstap ─────────────
  update(dt: number): void {
    const e = this.env;
    this.t += dt;
    // vlamdetectie voor de safe-start-check (> 20 s vlam voor de start)
    if (this.state === 'IDLE' && (this.scannerSees(0) || this.scannerSees(1))) this.noFlameT += dt; else this.noFlameT = 0;
    // vlamverlies per scanner (FFRT 3 s)
    for (const i of [0, 1] as const) this.flameLoss[i] = this.scannerSees(i) ? 0 : this.flameLoss[i] + dt;
    void this.flameSeenT; void this.flameFlag; void this.wasRun;

    // drukknoppen
    if (e.pb('HS-20177')) this.pressStart();
    if (e.pb('HS-20176') || (this.state === 'RUN' && e.dc('HS-20142').sp === 0)) this.pressStop();
    if (e.pb('HS-20178')) this.pressReset();

    // trips evalueren
    this.now.clear();
    for (const tr of this.trips) {
      if (!tr.armed()) continue;
      if (tr.cond()) this.now.add(tr.id);
    }
    if (this.state !== 'TRIPPED' && this.now.size) {
      const first = this.trips.find((t) => this.now.has(t.id))!;
      this.trip(first.id, first.text, !!first.n2Hold);
    }
    // gedurende TRIPPED: eventuele nieuwe oorzaken ook in de latch tonen (maar first-out blijft de eerste)
    if (this.state === 'TRIPPED') {
      for (const id of this.now) this.latched.add(id);
      if (!this.n2Hold && e.now() >= this.n2Until) e.dc('XV-20127').casCommand(0);
      else if (this.n2Hold) { // N2 blijft open tot de ventilatorlucht vrij is van brandbare gassen en er een reset is
        e.dc('XV-20127').casCommand(1);
      }
      this.ignOn = false;
      return;
    }

    switch (this.state) {
      case 'IDLE':
        this.purgeT = 0;
        break;
      case 'PURGE_POS':
        if (this.purgePosOk) { this.go('PURGE'); this.purgeT = 0; }
        else if (this.t > BMS_CFG.purgePosTimeout) this.trip('PURGEPOS', 'PURGE POSITION NOT PROVEN WITHIN 4 MIN');
        break;
      case 'PURGE': {
        if (!this.purgePosOk) { this.trip('PURGEPOS', 'LOSS OF PURGE POSITION INTERLOCK'); break; }
        if (this.t >= BMS_CFG.purgeSettle) {
          this.purgeT += dt;
          this.provingTick(dt);
        }
        if (this.state === 'PURGE' && this.purgeT >= BMS_CFG.purgeTime && this.proveAllDone) this.go('LOWFIRE');
        break;
      }
      case 'LOWFIRE':
        if (this.lowFireOk) this.go('PTFI');
        else if (this.t > BMS_CFG.lowFireTimeout) this.trip('LOWFIRE', 'LOW FIRE POSITION NOT PROVEN WITHIN 4 MIN');
        break;
      case 'PTFI':
        if (this.first()) { e.cmd('XV-20120', 0); e.cmd('XV-20119', 1); e.cmd('XV-20121', 1); }
        this.ignOn = true;
        if (this.t >= BMS_CFG.ptfi) {
          if (this.scannerSees(0) || this.scannerSees(1)) { this.ignOn = false; this.go('PFEP'); } else this.trip('PTFI', 'NO PILOT FLAME AFTER TRIAL FOR IGNITION (10 s)');
        }
        break;
      case 'PFEP': // pilot blijft aan; ontsteker uit (CN1: tekst zegt dat pilotkleppen sluiten, maar MTFI gebruikt de pilot nog)
        if (this.t >= BMS_CFG.pfep) this.go('MTFI');
        break;
      case 'MTFI': {
        const L = this.legTags(this.legLatched);
        if (this.first()) { e.cmd(L.vent, 0); e.cmd(L.v1, 1); e.cmd(L.v2, 1); }
        if (this.t >= BMS_CFG.mtfi) {
          if (this.scannerSees(0) || this.scannerSees(1)) this.go('MFEP'); else this.trip('MTFI', 'NO MAIN FLAME AFTER TRIAL FOR IGNITION (10 s)');
        }
        break;
      }
      case 'MFEP':
        if (this.t >= BMS_CFG.mfep) {
          for (const t of ['XV-20119', 'XV-20121']) e.cmd(t, 0);
          e.cmd('XV-20120', 1);
          this.go('RUN');
          e.event('BMS', 'Main burner ignition complete – RUN mode');
        }
        break;
      case 'RUN':
        break;
    }
    void this.scannersOk;
  }
}
