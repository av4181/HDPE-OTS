import type { DiscreteDevice } from '../dcs/discrete';
import type { SimContext } from '../dcs/context';
import { logEvent } from '../dcs/context';
import type { AlarmDef, Priority } from '../dcs/types';

/**
 * SAS-sequentie (lock hoppers tussen HP-separator en degasser), naar "Sequence description 03869C-252-SP-1511-001 rev B"
 * (Fill = Pressure Fill 1/2, Equalisation, Empty; leaktests als DCS-barrière; stop en emergency stop).
 * Eén instantie per hopper (A/B). De twee sequenties lopen versprongen: de ene vult terwijl de andere leegt;
 * vullen en legen gebeurt nooit tegelijk in beide hoppers; de hoppers wisselen gas uit via de equalisatieklep J.
 */
export interface SasPar {
  pLeakFill: number; pLeakEmpty: number; pMaxDeg: number; tLeakFill: number; tLeakEmpty: number; tHold: number;
  tValve: number; pPress: number; tPressTmo: number; tFillMin: number; tFillTmo: number; tBypass: number;
  dpEq: number; tEqTmo: number; tEmpty: number; tFlush: number; pEmptyPermit: number; tHs1: number; tHs2: number; levelFill: number; tPfil1: number; levelHigh: number; fillTarget: number;
}
export const SAS_PAR: SasPar = {
  pLeakFill: 1.1, pLeakEmpty: 1.1, pMaxDeg: 0.6, tLeakFill: 30, tLeakEmpty: 60, tHold: 3,
  tValve: 20, pPress: 2.0, tPressTmo: 120, tFillMin: 12, tFillTmo: 80, tBypass: 5,
  dpEq: 2.5, tEqTmo: 15, tEmpty: 9, tFlush: 1, pEmptyPermit: 1.0, tHs1: 60, tHs2: 50, levelFill: 0.05, tPfil1: 3, levelHigh: 0.55, fillTarget: 70,
};

export interface SasIO {
  top: DiscreteDevice; pres: DiscreteDevice; dep: DiscreteDevice; eq: DiscreteDevice; bot: DiscreteDevice; iso: DiscreteDevice;
  sasP: () => number; hpP: () => number; degP: () => number; hpLevel: () => number; hopFill: () => number;
  overfill: () => boolean; degHH: () => boolean;
}
export type SasState = 'IDLE' | 'RUN' | 'PROMPT' | 'STOPPED' | 'ESTOP';
type Tmo = 'PROMPT' | 'NEXT' | 'LEAKF' | 'LEAKE' | 'INCOMPL';
interface Step {
  id: string; text: string;
  enter?: () => void; leave?: () => void;
  ok?: () => boolean; min?: number; hold?: number;
  tmo?: number; act?: Tmo; msg?: string;
  next?: () => number;
}

export class SasSequence {
  state: SasState = 'IDLE';
  idx = 0;
  t = 0; // s in huidige stap
  holdT = 0;
  startReq = false;
  prompt: string | null = null;
  promptT = 0;
  message = '';
  flagH = false; // "klaar voor drukverlaging hoog→medium"
  flagL = false; // "klaar voor drukverhoging laag→medium"
  partner!: SasSequence;
  cycles = 0;
  cycleTime = 0;
  private cycleStart = 0;
  private fillT = 0;
  private leakF = false;
  private leakE = false;
  private incompl = 0;
  private estopAlarm = false;
  readonly steps: Step[];
  /** B wacht tot A voorbij EQUAL is (versprongen start) */
  gate: () => boolean = () => true;
  private defs: Record<string, AlarmDef>;

  constructor(private ctx: SimContext, readonly name: 'A' | 'B', readonly io: SasIO, readonly par: SasPar = { ...SAS_PAR }) {
    const mk = (param: string, desc: string, priority: Priority): AlarmDef => ({ module: io.top.tag, param, description: desc, unit: io.top.unit, area: ctx.area, node: ctx.node, type: 'PROCESS', priority });
    this.defs = {
      wait: mk('XA_OPERATOR', `SAS ${name} sequence waiting for operator reply`, 'WARNING'),
      leakF: mk('AL_LEAKTEST_FILL', `SAS ${name} bottom valve leak test failed (fill)`, 'CRITICAL'),
      leakE: mk('AL_LEAKTEST_EMPTY', `SAS ${name} top valve leak test failed (empty)`, 'CRITICAL'),
      incompl: mk('XA_INCOMPLETE_FILL', `SAS ${name} incomplete filling`, 'WARNING'),
      estop: mk('XA_ESTOP', `SAS ${name} emergency stop`, 'CRITICAL'),
    };
    const { top, pres, dep, eq, bot, iso } = io, p = this.par;
    const cl = (d: DiscreteDevice) => d.pv === 0;
    const open = (d: DiscreteDevice) => d.position > 0.02;
    const all0 = () => [top, pres, dep, bot, eq].every(cl);
    this.steps = [
      { id: 'WAITSTART', text: 'Wait for start command', ok: () => this.startReq && this.gate() },
      { id: 'INIT', text: 'Initialise: close E, A, M, B, J', enter: () => { this.cycleStart = this.ctx.clock.now(); [pres, top, dep, bot, eq].forEach((d) => this.cmd(d, 0)); }, ok: all0, tmo: p.tValve, act: 'PROMPT', msg: 'Valves E/A/M/B/J not closed' },
      { id: 'OPENK', text: 'Open SAS isolation valve K', enter: () => this.cmd(iso, 1), ok: () => iso.pv === 1, tmo: p.tValve, act: 'PROMPT', msg: 'Isolation valve K not open' },
      { id: 'LTF_WAIT', text: 'Leak test (bottom valve): wait degasser pressure < Pmax', ok: () => io.degP() < p.pMaxDeg },
      { id: 'LTF_CHK', text: 'Leak test: SAS pressure above degasser + 1.1 bar?', next: () => (io.sasP() > io.degP() + p.pLeakFill ? this.L('LTF_HOLD') : this.idx + 1) },
      { id: 'LTF_E', text: 'Leak test: open pressurisation valve E', enter: () => this.cmd(pres, 1), ok: () => open(pres), tmo: p.tValve, act: 'PROMPT', msg: 'Pressurisation valve E not open' },
      { id: 'LTF_HOLD', text: 'Leak test: SAS pressure > degasser + 1.1 bar for 3 s', ok: () => io.sasP() > io.degP() + p.pLeakFill, hold: p.tHold, tmo: p.tLeakFill, act: 'LEAKF' },
      { id: 'LTF_CLOSE', text: 'Close pressurisation valve E', enter: () => this.cmd(pres, 0), ok: () => cl(pres), tmo: p.tValve, act: 'PROMPT', msg: 'Pressurisation valve E not closed' },
      { id: 'P_CLOSE', text: 'Step PRESS: close all valves', enter: () => [top, dep, bot, eq, pres].forEach((d) => this.cmd(d, 0)), ok: all0, tmo: p.tValve, act: 'PROMPT', msg: 'Valves not closed before pressurising' },
      { id: 'P_OPEN', text: 'Pressurise SAS (open E) until > 2 bar', enter: () => this.cmd(pres, 1), ok: () => io.sasP() > p.pPress, tmo: p.tPressTmo, act: 'PROMPT', msg: 'SAS pressure < 2 bar after pressurising' },
      { id: 'P_CLOSEE', text: 'Close pressurisation valve E', enter: () => this.cmd(pres, 0), ok: () => cl(pres), tmo: p.tValve, act: 'PROMPT', msg: 'Pressurisation valve E not closed' },
      { id: 'PCHK', text: 'Pressure check (2 s)', ok: () => io.sasP() > p.pPress && io.sasP() > io.degP() + p.pLeakFill, hold: 2, tmo: 6, act: 'PROMPT', msg: 'Pressure check not OK' },
      { id: 'PF1_WAIT', text: 'Wait: other SAS not in pressure filling', ok: () => !this.partner.inFill() },
      { id: 'PF1_OPEN', text: 'Pressure Fill 1: open top valve A', enter: () => this.cmd(top, 1), ok: () => open(top), tmo: p.tValve, act: 'PROMPT', msg: 'Top valve A not open (interlock?)' },
      { id: 'PF1_WAIT3', text: 'Pressure Fill 1: wait 3 s', min: p.tPfil1 },
      { id: 'PF2_BYP', text: 'Pressure Fill 2: open cross valve M (assists powder flow)', enter: () => { this.fillT = 0; this.cmd(dep, 1); }, min: p.tBypass },
      { id: 'PF2_BYPC', text: 'Close cross valve M', enter: () => this.cmd(dep, 0), ok: () => cl(dep) },
      // fill control ("extra fill time"): bij een hoog niveau in de HP-separator wordt de hopper verder gevuld (tot fillTarget %)
      { id: 'FILL', text: 'Fill: HP level > SP, ≥ 12 s (extra fill time at high HP level)', ok: () => this.fillT >= p.tFillMin && io.hpLevel() >= p.levelFill && (io.hpLevel() < p.levelHigh || io.hopFill() >= p.fillTarget) || io.hopFill() > 97, tmo: p.tFillTmo, act: 'INCOMPL' },
      { id: 'FILL_CLOSE', text: 'Close top valve A', enter: () => this.cmd(top, 0), ok: () => cl(top), tmo: p.tValve, act: 'PROMPT', msg: 'Top valve A not closed' },
      { id: 'EQ_DECIDE', text: 'Equalisation: other SAS running?', next: () => (this.partner.active ? this.idx + 1 : this.L('EQ_OPENJ')) },
      { id: 'EQ_FLAGH', text: 'Equalisation: wait other SAS ready (low → medium)', enter: () => { this.flagH = true; }, ok: () => this.partner.flagL || !this.partner.active, tmo: p.tHs1, act: 'PROMPT', msg: 'Other SAS not ready for equalisation' },
      { id: 'EQ_OPENJ', text: 'Equalisation: open J, wait ΔP(HP–SAS) ≥ 2.5 bar', enter: () => this.cmd(eq, 1), ok: () => open(eq) && io.hpP() - io.sasP() >= p.dpEq, tmo: p.tEqTmo, act: 'NEXT', msg: 'Equalisation timeout (15 s)' },
      { id: 'EQ_CLOSEJ', text: 'Close equalisation valve J', enter: () => this.cmd(eq, 0), ok: () => cl(eq), tmo: p.tValve, act: 'PROMPT', msg: 'Equalisation valve J not closed', leave: () => { this.flagH = false; } },
      { id: 'EQ_WAIT', text: 'Wait 2 s', min: 2 },
      { id: 'PERCHK', text: 'Emptying permissive: A closed, degasser < 1 bar', ok: () => cl(top) && io.degP() < p.pEmptyPermit },
      { id: 'LTE_WAIT', text: 'Leak test (top valve): wait degasser pressure < Pmax', ok: () => io.degP() < p.pMaxDeg },
      { id: 'LTE_CHK', text: 'Leak test: SAS pressure below HP – 1.1 bar?', next: () => (io.sasP() < io.hpP() - p.pLeakEmpty ? this.idx + 2 : this.idx + 1) },
      { id: 'LTE_M', text: 'Leak test: open M, SAS pressure < HP – 1.1 bar for 3 s', enter: () => this.cmd(dep, 1), ok: () => io.sasP() < io.hpP() - p.pLeakEmpty, hold: p.tHold, tmo: p.tLeakEmpty, act: 'LEAKE' },
      { id: 'LTE_CLOSEM', text: 'Close cross valve M', enter: () => this.cmd(dep, 0), ok: () => cl(dep), tmo: p.tValve, act: 'PROMPT', msg: 'Cross valve M not closed' },
      { id: 'EMP_WAIT', text: 'Wait: other SAS not emptying', ok: () => !this.partner.inEmpty() },
      { id: 'EMP_OPENB', text: 'Empty: open outlet valve B', enter: () => this.cmd(bot, 1), ok: () => open(bot), tmo: p.tValve, act: 'PROMPT', msg: 'Outlet valve B not open (interlock?)' },
      { id: 'EMP_TIME', text: 'Empty: wait 9 s', min: p.tEmpty },
      { id: 'FL_OPEN', text: 'Pressure emptying: open E (flush SAS and line) 1 s', enter: () => this.cmd(pres, 1), ok: () => open(pres), min: p.tFlush },
      { id: 'FL_CLOSE', text: 'Close pressurisation valve E', enter: () => this.cmd(pres, 0), ok: () => cl(pres), tmo: p.tValve, act: 'PROMPT', msg: 'Pressurisation valve E not closed' },
      { id: 'EMP_CLOSEB', text: 'Close outlet valve B', enter: () => this.cmd(bot, 0), ok: () => cl(bot), tmo: p.tValve, act: 'PROMPT', msg: 'Outlet valve B not closed' },
      { id: 'EQ2_L', text: 'Equalisation 2: ready (low → medium)', enter: () => { this.flagL = this.partner.active; }, ok: () => !this.partner.active || this.partner.flagH, tmo: p.tHs2, act: 'NEXT', msg: 'Other SAS did not start equalisation' },
      { id: 'EQ2_DONE', text: 'Equalisation 2: wait for other SAS to finish', ok: () => !this.partner.active || !this.partner.flagH, tmo: 45, act: 'NEXT', leave: () => { this.flagL = false; } },
      { id: 'CYCLE_END', text: 'End of cycle', next: () => { this.cycles++; this.cycleTime = (this.ctx.clock.now() - this.cycleStart) / 1000; return this.L('INIT'); } },
    ];
  }

  private L(id: string): number { return this.steps.findIndex((s) => s.id === id); }
  get step(): Step { return this.steps[this.idx]; }
  get running(): boolean { return this.startReq && (this.state === 'RUN' || this.state === 'PROMPT'); }
  /** cyclus is werkelijk bezig (voorbij WAITSTART): bepaalt de handshake met de andere SAS */
  get active(): boolean { return this.running && this.idx > 0; }
  inFill(): boolean { return this.running && this.idx >= this.L('PF1_OPEN') && this.idx <= this.L('FILL_CLOSE'); }
  inEmpty(): boolean { return this.running && this.idx >= this.L('EMP_OPENB') && this.idx <= this.L('EMP_CLOSEB'); }
  get afterEqual(): boolean { return this.idx >= this.L('PERCHK'); }

  private cmd(d: DiscreteDevice, v: 0 | 1): void { d.casCommand(v); }
  private log(state: string, desc = ''): void { logEvent(this.ctx, this.io.top, 'EVENT', `SEQ ${this.name}`, state, desc); }

  // ---------------- operator ----------------
  start(): void {
    if (this.running) return;
    this.leakF = this.leakE = this.estopAlarm = false;
    this.startReq = true; this.state = 'RUN'; this.prompt = null; this.message = 'Started';
    this.log('START');
    this.enter(0);
  }
  stop(reason = 'Stopped by operator'): void {
    if (this.state === 'IDLE' && !this.startReq) return;
    this.finish('STOPPED', reason);
  }
  emergencyStop(reason: string): void {
    this.estopAlarm = true;
    this.finish('ESTOP', reason);
  }
  answer(a: 'CONTINUE' | 'STOP'): void {
    if (this.state !== 'PROMPT') return;
    if (a === 'STOP') { this.stop('Stopped by operator'); return; }
    this.prompt = null; this.state = 'RUN'; this.log('CONTINUE');
    this.enter(this.idx === this.L('PCHK') ? this.L('P_CLOSE') : this.idx);
  }
  private finish(st: 'STOPPED' | 'ESTOP', reason: string): void {
    const { top, pres, dep, eq, bot, iso } = this.io;
    [top, pres, dep, bot, eq, iso].forEach((d) => this.cmd(d, 0));
    this.flagH = this.flagL = false; this.startReq = false; this.state = st; this.prompt = null; this.message = reason; this.idx = 0; this.t = 0;
    this.log(st === 'ESTOP' ? 'EMERGENCY STOP' : 'STOP', reason);
  }
  private enter(i: number): void {
    this.idx = i; this.t = 0; this.holdT = 0;
    this.steps[i].enter?.();
  }
  private advance(): void {
    const s = this.step;
    s.leave?.();
    let n = s.next ? s.next() : this.idx + 1;
    if (n >= this.steps.length) n = this.L('INIT');
    this.enter(n);
  }

  // ---------------- simulatie ----------------
  update(dt: number): void {
    if (this.state === 'RUN' || this.state === 'PROMPT') {
      if (this.io.degHH()) this.emergencyStop('Degasser pressure high-high (I-4004): emergency stop');
      else if (this.io.overfill()) this.stop('Stop due to overfill of degasser (XAPE_BA1)');
    }
    if (this.state === 'RUN') {
      this.t += dt;
      if (this.idx >= this.L('PF2_BYP') && this.idx <= this.L('FILL')) this.fillT += dt;
      const s = this.step;
      const okNow = s.ok ? s.ok() : true;
      if (okNow && this.t >= (s.min ?? 0)) {
        this.holdT += dt;
        if (this.holdT >= (s.hold ?? 0)) { this.advance(); }
      } else this.holdT = 0;
      if (this.state === 'RUN' && this.step === s && s.tmo !== undefined && this.t >= s.tmo) this.timeout(s);
    } else if (this.state === 'PROMPT') this.promptT += dt;
    const al = this.ctx.alarms;
    al.set(this.defs.wait, this.state === 'PROMPT' && this.promptT >= 10, `Waiting for operator reply: ${this.prompt ?? ''}`);
    al.set(this.defs.leakF, this.leakF, 'Pressure not held: bottom valve (B) leaks');
    al.set(this.defs.leakE, this.leakE, 'Pressure not reduced: top valve (A) leaks');
    this.incompl = Math.max(0, this.incompl - dt);
    al.set(this.defs.incompl, this.incompl > 0, 'Fill not complete within 80 s');
    al.set(this.defs.estop, this.estopAlarm, this.message);
  }
  private timeout(s: Step): void {
    switch (s.act ?? 'PROMPT') {
      case 'LEAKF': this.leakF = true; this.stop('Leak test (fill) failed: stop sequence'); break;
      case 'LEAKE': this.leakE = true; this.stop('Leak test (empty) failed: stop sequence'); break;
      case 'INCOMPL': this.incompl = 30; this.message = 'Incomplete filling'; this.advance(); break;
      case 'NEXT': this.message = s.msg ?? ''; this.advance(); break;
      default: this.state = 'PROMPT'; this.prompt = `${s.msg ?? s.text} – continue or stop?`; this.promptT = 0; this.message = this.prompt; this.log('WAITING FOR OPERATOR', this.prompt);
    }
  }
}
