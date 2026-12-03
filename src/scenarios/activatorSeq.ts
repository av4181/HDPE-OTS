/**
 * SEQ-2001 (katalysatoractivatie) en SEQ-2002 (blowback van het interne filter S-2002).
 * Bronnen: 15809-CN3-01 Rev D en 15809-CN2-01 Rev C.
 *
 * SEQ-2001 bestaat uit drie parallelle deelsequenties die dezelfde recept-segmenten volgen:
 *   a. temperatuursegmenten  (tempRAMP: rate R, doel T, tijd t)      → SP van het bedtemperatuur-regelaar TCSA-20113
 *   b. snelheidssegmenten    (velocityRAMP: rate Vr, doel V, tijd t)  → fluidisatiesnelheid (cm/s) → massastroom (kg/h)
 *   c. vloeistofsegmenten    (fluidTIMER)                             → lucht en/of stikstof naar het grid
 *
 * Een ramp-blok integreert zijn SP met de rechthoekregel:   SP(t+dt) = SP(t) + rate·dt,  tot SP het doel bereikt (DONE).
 */
import { RECIPES, flowForVelocity, RHO_N, type Recipe } from '../model/activator';
import type { ActEnv } from './activator';

export type SeqState = 'IDLE' | 'RUNNING' | 'HELD' | 'COMPLETE' | 'ABORTED';

export class Seq2001 {
  state: SeqState = 'IDLE';
  recipe: Recipe | null = null;
  /** 7HL20120B recept geselecteerd, 7HL20120C/D lading, 7HL20120G klaar, 7HL20120H leegmaken klaar */
  recipeSelected = false;
  chargeReady = false;
  loadingComplete = false;
  /** huidige segment per deelsequentie */
  tIdx = 0; vIdx = 0; fIdx = 0;
  tDone = false; vDone = false; fDone = false;
  /** SP's van de ramp-blokken: temperatuur (°C), snelheid (cm/s) */
  tSp = 20;
  vSp = 0;
  /** timers (s) per deelsequentie (retentief: stoppen tijdens HOLD) */
  tTimer = 0; vTimer = 0; fTimer = 0;
  /** actuele gaskeuze: lucht-fractie (0..1); fluidActive = fluidisatie is door de sequentie of de operator ingesteld */
  airFrac = 0;
  fluidActive = false;
  /** gewenste gasstromen (kg/h) uit 7FFY20101 */
  flowSp = { air: 0, n2: 0 };
  holdReasons: string[] = [];
  furnaceOff = false;
  msg = '';
  /** totale verstreken actieve tijd (s) */
  elapsed = 0;

  constructor(private env: ActEnv) {}

  get recipeName(): string { return this.recipe?.name ?? '—'; }
  get seg(): number { return Math.max(this.tIdx, this.vIdx, this.fIdx); }
  get running(): boolean { return this.state === 'RUNNING'; }
  get complete(): boolean { return this.state === 'COMPLETE'; }
  /** dump-permissive van de activator (CN3 "Catalyst Activator Unloading") */
  get unloadPermit(): boolean { return this.state === 'COMPLETE' || this.state === 'ABORTED'; }

  /** de fluidisatie handmatig/automatisch instellen: AIR / N2 / mengsel */
  setFluid(airFrac: number): void {
    const e = this.env;
    this.airFrac = airFrac;
    this.fluidActive = true;
    e.cmd('XSV-20102', airFrac > 0 ? 1 : 0);
    e.cmd('XSV-20104', airFrac < 1 ? 1 : 0);
  }
  stopFluid(): void {
    this.fluidActive = false;
    this.env.cmd('XSV-20102', 0); this.env.cmd('XSV-20104', 0);
  }

  /** 7SY20101: snelheid uit gemeten flow */
  holdTriggers(): string[] {
    const e = this.env;
    const r: string[] = [];
    if (!e.seqIntlk()) r.push('SEQ_INTLK lost');
    if (e.ai('QT-20101').pv > -45) r.push('Fluidizing air high moisture (QSA2H20101)');
    if (!e.bms.running && !this.furnaceOff) r.push('Furnace BMS not running (7HL20186 = 0)');
    if (e.ai('TDI-20113').pv > 5) r.push('Bed temperature deviation alarm (TDIAH20113)');
    return r;
  }

  private beginSeg(): void {
    if (!this.recipe) return;
    const g = this.recipe.segs[Math.min(this.fIdx, this.recipe.segs.length - 1)];
    // %O2-regeling (7FHS20102): mengsel van lucht en stikstof; anders puur lucht of puur stikstof
    const mixOn = this.env.dc('HS-20102').sp === 1 && g.percentO2 > 0 && g.percentO2 < 100;
    this.setFluid(mixOn ? g.percentO2 / 100 : g.fluid === 'AIR' ? 1 : 0);
  }

  /** start-voorwaarden controleren en opstarten (7HS20120E) */
  start(): boolean {
    const e = this.env;
    const why = (m: string): boolean => { this.msg = m; return false; };
    if (this.state !== 'IDLE') return why(`Sequence is ${this.state}`);
    if (!this.recipeSelected || !this.recipe) return why('Select the activation profile (7HS20120B) first');
    if (!this.loadingComplete) return why('Catalyst loading is not confirmed complete (7HS20120D)');
    if (!e.bms.running) return why('Furnace BMS is not in RUN mode (7HL20186)');
    if (!e.seqIntlk()) return why('Main sequence interlocks (SEQ_INTLK) are not met');
    if (e.model.inBed < 1) return why('Activator R-2001 is empty');
    this.msg = '';
    this.state = 'RUNNING';
    this.tIdx = this.vIdx = this.fIdx = 0;
    this.tDone = this.vDone = this.fDone = false;
    this.tTimer = this.vTimer = this.fTimer = 0;
    this.elapsed = 0; this.furnaceOff = false;
    // STEP 1: ramp-blokken starten vanaf de huidige waarden (stootvrij)
    this.tSp = e.ai('TT-20113A').pv;
    if (this.vSp <= 0) this.vSp = this.recipe.vInit;
    this.beginSeg();
    e.event('SEQ-2001', `Activation sequence started – ${this.recipe.name}`);
    return true;
  }

  hold(reason = 'Operator hold'): void {
    if (this.state !== 'RUNNING') return;
    this.state = 'HELD';
    this.holdReasons = reason === 'Operator hold' ? [reason] : this.holdReasons;
    // alle regelaars en ramp-blokken in MAN (CN3 "Sequence Hold Condition"); retentieve timers staan stil
    for (const t of ['TCSA-20113', 'FC-20101', 'FC-20104']) this.env.pid(t).setMode('MAN');
    this.env.event('SEQ-2001', `Sequence HELD: ${this.holdReasons.join('; ')}`);
  }
  resume(): boolean {
    const e = this.env;
    if (this.state !== 'HELD') return false;
    const left = this.holdTriggers();
    if (left.length) { this.msg = `Resume refused: ${left.join('; ')}`; return false; }
    // CN3: "Returns the sequence to the point it was held; temperature and flow ramps are re-initiated"
    e.pid('TCSA-20113').setMode('AUTO');
    this.tSp = e.pid('TCSA-20113').pv; // de ramp start opnieuw vanaf de actuele temperatuur
    for (const t of ['FC-20101', 'FC-20104']) e.pid(t).setMode('CAS');
    this.state = 'RUNNING'; this.holdReasons = []; this.msg = '';
    e.event('SEQ-2001', 'Sequence resumed');
    return true;
  }
  abort(): boolean {
    if (this.state !== 'HELD') { this.msg = 'Put the sequence in HOLD before STOP/ABORT'; return false; }
    this.state = 'ABORTED';
    this.setFluid(0); this.vSp = this.recipe?.vInit ?? 3.5; // afbreken: stikstof en Vinit, de oven stopt
    this.env.dc('HS-20142').sp = 0; this.env.dc('HS-20142').casSp = 0; // furnace off
    this.furnaceOff = true;
    this.env.event('SEQ-2001', 'Sequence aborted – furnace stop');
    return true;
  }

  /** na het leegmaken van de activator: sequentie terug naar IDLE en stikstof dicht */
  finishUnloading(): void {
    this.state = 'IDLE'; this.recipeSelected = false; this.chargeReady = false; this.loadingComplete = false;
    this.stopFluid();
    for (const t of ['FC-20101', 'FC-20104']) { const p = this.env.pid(t); p.setMode('MAN'); p.out = 0; }
    this.vSp = 0;
    this.env.dc('HS-20142').sp = 1; this.env.dc('HS-20142').casSp = 1;
    this.env.model.koLevel = 0; // KO-pot V-2002 geleegd
    this.env.event('SEQ-2001', 'Unloading complete – sequence reset');
  }

  update(dt: number): void {
    const e = this.env;
    const m = e.model;
    // drukknoppen
    if (e.pb('HS-20120B')) {
      if (this.state === 'IDLE' || this.state === 'HELD') { this.recipe = RECIPES[e.dc('HS-20119').sp]; this.recipeSelected = true; this.msg = ''; e.event('SEQ-2001', `Recipe selected: ${this.recipe.name}`); }
    }
    if (e.pb('HS-20120C')) this.chargeReady = this.recipeSelected && e.seqIntlkBase();
    if (e.pb('HS-20120D')) {
      if (m.inLoad < 1 && e.dc('XV-20103').pv === 0) { this.loadingComplete = true; this.msg = ''; } else this.msg = 'Loading not complete: S-2001 still holds catalyst or its dump valve is open';
    }
    if (e.pb('HS-20120E')) this.start();
    if (e.pb('HS-20120A')) this.hold('Operator hold');
    if (e.pb('HS-20121C')) this.resume();
    if (e.pb('HS-20121B')) this.abort();
    if (e.pb('HS-20120H')) {
      if (this.unloadPermit && m.inBed < 0.5) this.finishUnloading(); else this.msg = 'Unloading not complete: catalyst is still in R-2001';
    }

    if (this.state === 'RUNNING') {
      const trg = this.holdTriggers();
      if (trg.length) { this.holdReasons = trg; this.hold(trg.join('; ')); this.holdReasons = trg; }
    }

    if (this.state === 'RUNNING') {
      this.elapsed += dt;
      const R = this.recipe!;
      const n = R.segs.length;
      // ── a. temperatuur ──
      if (!this.tDone) {
        const s = R.segs[this.tIdx];
        let done = false;
        if (s.rate !== 0) {
          this.tSp += (s.rate / 60) * dt;
          if ((s.rate > 0 && this.tSp >= s.target) || (s.rate < 0 && this.tSp <= s.target)) { this.tSp = s.target; done = true; }
        } else { this.tTimer += dt; this.tSp = s.target; done = this.tTimer >= s.minutes * 60; }
        if (done) { this.tIdx++; this.tTimer = 0; if (this.tIdx >= n) this.tDone = true; }
      }
      // ── b. snelheid ──
      if (!this.vDone) {
        const s = R.segs[this.vIdx];
        let done = false;
        if (s.vRate !== 0) {
          this.vSp += (s.vRate / 60) * dt;
          if ((s.vRate > 0 && this.vSp >= s.vTarget) || (s.vRate < 0 && this.vSp <= s.vTarget)) { this.vSp = s.vTarget; done = true; }
        } else { this.vTimer += dt; this.vSp = s.vTarget; done = this.vTimer >= s.minutes * 60; }
        if (done) { this.vIdx++; this.vTimer = 0; if (this.vIdx >= n) this.vDone = true; }
      }
      // ── c. vloeistof ──
      if (!this.fDone) {
        this.fTimer += dt;
        const s = R.segs[this.fIdx];
        if (this.fTimer >= s.minutes * 60) {
          this.fIdx++; this.fTimer = 0;
          if (this.fIdx >= n) this.fDone = true; else this.beginSeg();
        }
      }
      // einde temperatuursegmenten: STEP 12 – furnace off (7HS20142 := 0)
      if (this.tDone && !this.furnaceOff) {
        this.furnaceOff = true;
        e.dc('HS-20142').sp = 0; e.dc('HS-20142').casSp = 0;
        e.event('SEQ-2001', 'Temperature segments complete – furnace stop (7HS20142 := 0)');
      }
      if (this.tDone && this.vDone && this.fDone && !e.bms.running) {
        this.state = 'COMPLETE';
        this.vSp = this.recipe!.vInit; // CN3: fluidisatiegas verlagen voor het leegmaken (SY = Vinit)
        e.event('SEQ-2001', 'Catalyst activation completed (7HS20120G) – fluidizing velocity back to Vinit for unloading');
      }
    }

    // ── 7FFY20101: snelheids-SP (cm/s) → massastromen (kg/h) ──
    if (this.fluidActive && this.vSp > 0) {
      const rhoMix = this.airFrac * RHO_N.air + (1 - this.airFrac) * RHO_N.n2;
      const tot = flowForVelocity(this.vSp, rhoMix, e.ai('TT-20113A').pv, e.ai('PT-20126').pv);
      const air = tot * (this.airFrac * RHO_N.air) / rhoMix;
      this.flowSp = { air, n2: tot - air };
    } else this.flowSp = { air: 0, n2: 0 };
  }
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────
// SEQ-2002: blowback van het interne filter (CN2)
// ─────────────────────────────────────────────────────────────────────────────────────────────────
export type FilterState = 'OFF' | 'STANDBY' | 'DELAY' | 'PULSE' | 'PAUSE';

export const FILTER_CFG = { startDelay: 10, initialDelay: 5, pulse: 1, pause: 5, override: 1800, dpSet: 0.006 };
const VALVES = ['XV-20177', 'XV-20178', 'XV-20179', 'XV-20180'];

export class Seq2002 {
  state: FilterState = 'OFF';
  fault = false;
  faultText = '';
  cycleOn = false;
  valveIdx = 0;
  t = 0;
  /** override-timer (s): start automatisch een cyclus als er te lang geen cyclus was */
  overrideT = 0;
  /** druk in de stootvat V-2001 (MPa(g)) */
  pSurge = 0.5;
  cycles = 0;

  constructor(private env: ActEnv) {}

  get permissive(): boolean {
    const e = this.env;
    return e.dc('HS-20122').sp === 1 && e.dc('HS-20124').sp === 1 && !this.fault;
  }

  update(dt: number): void {
    const e = this.env;
    // N2-toevoer: normaal 0,5 MPa; verlies via malfunction
    const supply = 0.5 * (1 - e.mal.n2Loss);
    this.pSurge += (supply - this.pSurge) * (1 - Math.exp(-dt / 6));
    if (e.pb('HS-20123')) { // reset
      if (!VALVES.some((v) => e.dc(v).failActive) && this.pSurge > 0.375) { this.fault = false; this.faultText = ''; }
    }
    const manual = e.pb('HS-20125');
    const dpAlarm = e.ai('PDT-20142').pv >= FILTER_CFG.dpSet;
    if (this.state === 'OFF' || this.state === 'STANDBY') {
      const was = this.state;
      this.state = this.permissive ? 'STANDBY' : 'OFF';
      this.cycleOn = false;
      // CN3: na het aanzetten van 7HS20122/7HS20124 start na een vaste vertraging (10 s) een blowback-cyclus
      if (this.permissive && was === 'OFF') this.overrideT = FILTER_CFG.override - FILTER_CFG.startDelay;
      if (this.permissive) {
        this.overrideT += dt;
        if (dpAlarm || manual || this.overrideT >= FILTER_CFG.override) { this.state = 'DELAY'; this.t = 0; this.cycleOn = true; this.valveIdx = 0; this.overrideT = 0; }
      }
    } else {
      // een gestarte cyclus loopt altijd compleet af, ook als de permissive wegvalt (CN2 4.0)
      this.t += dt;
      if (this.state === 'DELAY' && this.t >= FILTER_CFG.initialDelay) { this.state = 'PULSE'; this.t = 0; this.openValve(); }
      else if (this.state === 'PULSE' && this.t >= FILTER_CFG.pulse) { e.cmd(VALVES[this.valveIdx], 0); this.state = 'PAUSE'; this.t = 0; }
      else if (this.state === 'PAUSE' && this.t >= FILTER_CFG.pause) {
        this.valveIdx++; this.t = 0;
        if (this.valveIdx >= VALVES.length) { this.state = this.permissive ? 'STANDBY' : 'OFF'; this.cycleOn = false; this.cycles++; }
        else { this.state = 'PULSE'; this.openValve(); }
      }
      if (this.pSurge < 0.35 || VALVES.some((v) => e.dc(v).failActive)) this.setFault(this.pSurge < 0.35 ? 'Blowback gas pressure low-low (PSA2L20144)' : 'Blowback valve position mismatch');
    }
  }
  private openValve(): void {
    const e = this.env;
    e.cmd(VALVES[this.valveIdx], 1);
    // het gaspuls reinigt het filter: 22 % van de aangehechte stoflaag per klep; stootvat zakt even
    e.model.foul = 0.05 + (e.model.foul - 0.05) * 0.78;
    this.pSurge = Math.max(0, this.pSurge - 0.05);
  }
  private setFault(text: string): void {
    this.fault = true; this.faultText = text;
    this.state = 'OFF'; this.cycleOn = false;
    for (const v of VALVES) this.env.cmd(v, 0);
    this.env.event('SEQ-2002', `Internal filter cycle fault: ${text}`);
  }
}
