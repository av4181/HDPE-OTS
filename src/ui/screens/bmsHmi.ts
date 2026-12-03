/**
 * BMS-HMI van de activator-oven (15809-HMI-01, vendorscherm PK-2002), nagebouwd op de plaatsing van het document.
 * Coördinaten = pixels van de PDF-pagina (origine linksboven van het grijze scherm = 142,126); de stage schaalt mee.
 * Schermen: Main, Furnace Gas Train, Interlocks, Start Sequence, Valve Proving, Alarms.
 * Alle lampen/waarden komen uit de simulatie (act.sig, act.bms, de AnalogInputs); bellen en kleppen openen het faceplate.
 */
import type { App } from '../app';
import type { DisplayDef } from '../displays';
import { AlarmTable } from '../alarmUi';
import { h, makeStage, s } from '../dom';
import type { Gem } from '../gems';
import { UNIT_ACT } from '../../scenarios/activator';

const OX = 142, OY = 126, W = 800, H = 600, S = 1.85;
const px = (v: number): number => Math.round(v * S * 10) / 10;
const X = (x: number): number => px(x - OX);
const Y = (y: number): number => px(y - OY);

type Get = () => boolean;
interface Ctx { app: App; stage: HTMLElement; svg: SVGSVGElement; gems: Gem[] }

const NAV: [string, string][] = [['Main', 'BMS-MAIN'], ['Interlocks', 'BMS-ILK'], ['Alarms', 'BMS-ALM'], ['Furnace Gas Train', 'BMS-GAS'], ['Start Sequence', 'BMS-START']];

function frame(app: App, id: string, title: string, sub: string | null, opts: { bannerTop?: boolean; extraNav?: [string, string]; navY?: number } = {}): { c: Ctx; outer: HTMLElement } {
  const { outer, stage } = makeStage(px(W), px(H));
  stage.classList.add('bmsh');
  const svg = s('svg', { width: px(W), height: px(H), class: 'bmsh-svg' }) as SVGSVGElement;
  stage.append(svg);
  const c: Ctx = { app, stage, svg, gems: [] };
  const txt = (x: number, y: number, t: string, cls: string, extra = ''): HTMLElement => { const e = h('div', { class: cls, style: `left:${X(x)}px;top:${Y(y)}px;${extra}` }, t); stage.append(e); return e; };
  txt(145, 131, 'CATALYST ACTIVATOR FURNACE', 'bmsh-t');
  txt(145, 143, 'BURNER MANAGEMENT SYSTEM', 'bmsh-t');
  const date = txt(145, 155, '', 'bmsh-d');
  txt(468, 132, title, 'bmsh-title', `width:${px(240)}px;text-align:center;transform:translateX(-50%)`);
  if (sub) txt(468, 144, sub, 'bmsh-title', `width:${px(240)}px;text-align:center;transform:translateX(-50%)`);
  // systeembanner
  const bx = opts.bannerTop ? 783 : 147, by = opts.bannerTop ? 135 : 172;
  const ban = h('div', { class: 'bmsh-ban', style: `left:${X(bx)}px;top:${Y(by)}px;width:${px(145)}px;height:${px(28)}px` });
  stage.append(ban);
  const nav = [...NAV, ...(opts.extraNav ? [opts.extraNav] : [])];
  nav.forEach(([l, to], i) => stage.append(h('button', { class: `bmsh-nav${to === id ? ' cur' : ''}`, style: `left:${X(149)}px;top:${Y((opts.navY ?? 278) + i * 40)}px;width:${px(90)}px;height:${px(35)}px`, onclick: () => app.showDisplay(to) }, l)));
  c.gems.push({ el: h('span'), refresh: () => {
    const ok = app.cat.act.bms.healthy;
    ban.textContent = ok ? 'System Healthy (7HL20217)' : 'System Failure (7HL20217)';
    ban.className = `bmsh-ban ${ok ? 'ok' : 'bad'}`;
    date.textContent = `Today is ${new Date(app.plant.clock.now()).toLocaleString('en-US', { month: 'long', day: '2-digit', year: '2-digit', hour: 'numeric', minute: '2-digit', second: '2-digit' }).replace(',', '-')}`;
  } });
  return { c, outer };
}

/** kleine vierkante lamp: groen = true-is-goed */
function lamp(c: Ctx, x: number, y: number, ok: Get, invert = false, size = 11): void {
  const el = h('i', { class: 'bmsh-lamp', style: `left:${X(x)}px;top:${Y(y)}px;width:${px(size * 0.8)}px;height:${px(size * 0.8)}px` });
  c.stage.append(el);
  c.gems.push({ el, refresh: () => { const v = ok(); el.className = `bmsh-lamp ${(invert ? !v : v) ? 'g' : 'r'}`; } });
}
/** label op zwarte achtergrond (zoals de tagregels van de HMI) */
const tagLabel = (c: Ctx, x: number, y: number, t: string, tag?: string): HTMLElement => {
  const e = h('div', { class: 'bmsh-tag', style: `left:${X(x)}px;top:${Y(y)}px` }, t);
  if (tag) { e.style.cursor = 'pointer'; e.addEventListener('click', () => c.app.openFaceplate(tag)); }
  c.stage.append(e); return e;
};
const plain = (c: Ctx, x: number, y: number, t: string, cls = 'bmsh-l', extra = ''): HTMLElement => { const e = h('div', { class: cls, style: `left:${X(x)}px;top:${Y(y)}px;${extra}` }, t); c.stage.append(e); return e; };
const line = (c: Ctx, pts: number[], cls = 'p'): void => {
  const d = pts.map((v, i) => (i % 2 === 0 ? (i === 0 ? 'M' : 'L') + X(v) : ' ' + Y(v))).join(' ');
  c.svg.append(s('path', { d, class: `bmsh-pipe ${cls}` }));
};
const arrow = (c: Ctx, x: number, y: number, dir: 'r' | 'l' | 'u' | 'd', cls = 'p'): void => {
  const a = 6, pts = { r: [[0, 0], [-a * 1.6, -a], [-a * 1.6, a]], l: [[0, 0], [a * 1.6, -a], [a * 1.6, a]], u: [[0, 0], [-a, a * 1.6], [a, a * 1.6]], d: [[0, 0], [-a, -a * 1.6], [a, -a * 1.6]] }[dir];
  c.svg.append(s('polygon', { points: pts.map(([dx, dy]) => `${X(x) + dx},${Y(y) + dy}`).join(' '), class: `bmsh-arr ${cls}` }));
};

/** instrumentbel (cirkel met tag) – klik opent het faceplate */
function bubble(c: Ctx, x: number, y: number, tag: string, l1: string, l2: string, r = 13): void {
  const g = s('g', { class: 'bmsh-bub', transform: `translate(${X(x)},${Y(y)})` }, s('circle', { r: px(r), class: 'bmsh-circ' }), s('text', { y: -px(1.5), class: 'bmsh-bt', 'text-anchor': 'middle' }, l1), s('text', { y: px(8), class: 'bmsh-bt', 'text-anchor': 'middle' }, l2));
  g.addEventListener('click', () => c.app.openFaceplate(tag));
  c.svg.append(g);
}
/** waardeveld (grijs) met optioneel waarschuwingsdriehoekje bij actieve alarmen */
function valueBox(c: Ctx, x: number, y: number, w: number, tag: string, fmt: (v: number) => string, warnX?: number): void {
  const ai = c.app.plant.ai(tag);
  const el = h('div', { class: 'bmsh-val', style: `left:${X(x)}px;top:${Y(y)}px;width:${px(w)}px` });
  el.addEventListener('click', () => c.app.openFaceplate(tag));
  c.stage.append(el);
  let warn: HTMLElement | null = null;
  if (warnX !== undefined) { warn = h('div', { class: 'bmsh-warn', style: `left:${X(warnX)}px;top:${Y(y - 2)}px` }, '⚠'); c.stage.append(warn); }
  c.gems.push({ el: h('span'), refresh: () => { el.textContent = fmt(ai.pv); if (warn) warn.style.opacity = limitsActive(ai) ? '1' : '0.25'; } });
}
const limitsActive = (ai: ReturnType<App['plant']['ai']>): boolean => ['HI_HI_ALM', 'HI_ALM', 'LO_ALM', 'LO_LO_ALM'].some((p) => alarmOn(ai, p as never));
function alarmOn(ai: ReturnType<App['plant']['ai']>, p: 'HI_HI_ALM' | 'HI_ALM' | 'LO_ALM' | 'LO_LO_ALM'): boolean {
  const lim = ai.limits.limit(p);
  if (lim === undefined || (ai.limits.gate && !ai.limits.gate())) return false;
  return p.startsWith('HI') ? ai.pv >= lim : ai.pv <= lim;
}
/** vier alarmregels (AH, A2H, AL, A2L) met lampje: 7PIZAH20115A enz. */
function alarmStack(c: Ctx, x: number, y: number, tag: string, rows: ('H' | 'HH' | 'L' | 'LL')[], step = 12): number {
  const pre = '7' + tag[0] + 'IZ', num = tag.split('-')[1];
  const code = { H: ['AH', 'HI_ALM'], HH: ['A2H', 'HI_HI_ALM'], L: ['AL', 'LO_ALM'], LL: ['A2L', 'LO_LO_ALM'] } as const;
  rows.forEach((r, i) => {
    lamp(c, x, y + i * step + 1, () => !alarmOn(c.app.plant.ai(tag), code[r][1]), false, 10);
    tagLabel(c, x + 11, y + i * step, `${pre}${code[r][0]}${num}`);
  });
  return y + rows.length * step;
}
const fmtP = (v: number): string => `${v.toFixed(4)} MPa(g)`;
const fmtT = (v: number): string => `${v.toFixed(1)} °C`;

/** klep-symbool (vlinder) – groen = dicht, rood = open; klik = faceplate */
function valve(c: Ctx, x: number, y: number, tag: string, label: string, opts: { lx?: number; ly?: number; actuator?: boolean; pid?: string } = {}): void {
  const pos = (): number => (opts.pid ? c.app.plant.pid(opts.pid).out / 100 : c.app.plant.dc(tag).position);
  const g = s('g', { class: 'bmsh-valve', transform: `translate(${X(x)},${Y(y)})` },
    s('polygon', { points: `${-px(7)},${-px(6)} ${px(7)},${px(6)} ${px(7)},${-px(6)} ${-px(7)},${px(6)}`, class: 'bmsh-vb' }),
    opts.actuator === false ? null : s('rect', { x: -px(4), y: -px(17), width: px(8), height: px(8), class: 'bmsh-act' }));
  g.addEventListener('click', () => c.app.openFaceplate(opts.pid ?? tag));
  c.svg.append(g);
  tagLabel(c, opts.lx ?? x - 20, opts.ly ?? y + 12, `7${label}`, tag);
  c.gems.push({ el: h('span'), refresh: () => { g.classList.toggle('open', pos() > 0.5); g.classList.toggle('mid', pos() > 0.05 && pos() <= 0.5); } });
}

const build = (id: string, fn: (c: Ctx) => void, opts: Parameters<typeof frame>[4] & { title: string; sub?: string }): DisplayDef => ({
  id, nav: ({ 'BMS-MAIN': 'BMS MAIN', 'BMS-GAS': 'BMS GAS TRAIN', 'BMS-ILK': 'BMS INTERLOCKS', 'BMS-START': 'BMS START SEQ', 'BMS-PROVE': 'BMS VALVE PROVING', 'BMS-ALM': 'BMS ALARMS' } as Record<string, string>)[id],
  title: `Catalyst activator furnace BMS – ${opts.title}`, revisions: ['REV.A  03-07-17'], unit: UNIT_ACT, level: 3, parent: 'CRPREP',
  build(app) {
    const { c, outer } = frame(app, id, opts.title, opts.sub ?? null, opts);
    fn(c);
    c.stage.prepend(c.svg);
    const lvl = h('div', { class: 'lvl-badge lvl3' }, h('b', null, 'L3'), ' DETAIL');
    c.stage.append(lvl);
    c.gems.forEach((g) => g.refresh());
    return { el: outer, gems: c.gems, update: () => undefined };
  },
});

// ─────────────────────────────── MAIN DISPLAY ───────────────────────────────
function main(c: Ctx): void {
  const { app } = c;
  const act = app.cat.act;
  // procesgrafiek: kachel, vat, preheater, oven
  const R = (x: number, y: number, w: number, h2: number, cls: string, rx = 4): SVGElement => s('rect', { x: X(x), y: Y(y), width: px(w), height: px(h2), rx: px(rx), class: cls });
  c.svg.append(
    R(330, 312, 62, 226, 'bmsh-vessel', 3), s('polygon', { points: `${X(330)},${Y(522)} ${X(361)},${Y(534)} ${X(392)},${Y(522)} ${X(392)},${Y(540)} ${X(330)},${Y(540)}`, class: 'bmsh-vessel' }),
    R(392, 490, 105, 52, 'bmsh-vessel', 4), R(510, 470, 128, 70, 'bmsh-vessel', 14), R(608, 484, 40, 30, 'bmsh-vessel', 3),
    R(274, 252, 26, 76, 'bmsh-vessel', 3), R(332, 262, 60, 52, 'bmsh-vessel', 12));
  line(c, [300, 327, 332, 327]); line(c, [287, 252, 287, 238]);
  c.svg.append(s('polygon', { points: `${X(272)},${Y(236)} ${X(287)},${Y(220)} ${X(302)},${Y(236)}`, class: 'bmsh-vessel' }));
  plain(c, 252, 212, 'FLUE GAS TO ATM'); plain(c, 340, 438, 'INNER', 'bmsh-l', 'font-weight:bold'); plain(c, 337, 449, 'VESSEL', 'bmsh-l', 'font-weight:bold'); plain(c, 338, 460, '(R-2001)'); plain(c, 421, 509, 'PREHEATER'); plain(c, 524, 497, 'FURNACE'); plain(c, 524, 508, '(F-2002)');
  // vlam
  const flame = s('polygon', { points: `${X(586)},${Y(500)} ${X(600)},${Y(492)} ${X(598)},${Y(500)} ${X(610)},${Y(502)} ${X(598)},${Y(506)} ${X(600)},${Y(514)}`, class: 'bmsh-flame' });
  c.svg.append(flame);
  c.gems.push({ el: h('span'), refresh: () => flame.classList.toggle('on', act.model.flameMain || act.model.pilotLit) });
  // gasleidingen naar de brander
  line(c, [650, 478, 860, 478], 'y'); line(c, [650, 492, 835, 492, 835, 508, 860, 508]); arrow(c, 932, 470, 'l', 'y'); arrow(c, 932, 508, 'l');
  plain(c, 870, 450, 'Pilot Gas'); plain(c, 870, 492, 'Main Gas');
  line(c, [632, 540, 632, 690]); line(c, [632, 578, 892, 578]); line(c, [632, 690, 790, 690]);
  line(c, [160, 645, 475, 645, 475, 543]); plain(c, 205, 628, 'Fluidizing Gas'); plain(c, 168, 649, '(from Preheater Gas Skid)');
  plain(c, 855, 560, 'Furnace Air Fan');
  // ventilator
  const fan = s('circle', { cx: X(897), cy: Y(583), r: px(13), class: 'bmsh-fan' });
  fan.addEventListener('click', () => app.openFaceplate('C-2001')); c.svg.append(fan);
  c.gems.push({ el: h('span'), refresh: () => fan.classList.toggle('run', app.plant.dc('C-2001').pv === 1) }); plain(c, 855, 582, 'C-2001');
  // purge time
  c.stage.append(h('div', { class: 'bmsh-purge', style: `left:${X(412)}px;top:${Y(250)}px;width:${px(103)}px;height:${px(50)}px` }, h('div', null, 'Purge Time (sec)'), (() => { const v = h('div', { class: 'v' }); c.gems.push({ el: h('span'), refresh: () => { v.textContent = String(Math.round(act.bms.purgeRemaining)).padStart(5, '0'); } }); return v; })()));
  // oven-uitlaattemperatuur: 3 kolommen
  lamp(c, 557, 296, () => !act.bms.now.has('FURN_HH')); tagLabel(c, 568, 295, '7TZY20131');
  const cols: [string, number, number][] = [['A', 455, 473], ['B', 553, 500], ['C', 641, 526]];
  cols.forEach(([L, x, bxp], i) => {
    alarmStack(c, x, 327, `TZT-20131${L}`, ['HH', 'H'], 12);
    valueBox(c, x - 2, 359, 58, `TZT-20131${L}`, (v) => fmtT(v).replace(' °C', ' C'), x - 22);
    bubble(c, bxp, i === 1 ? 452 : i === 0 ? 422 : 424, `TZT-20131${L}`, '7TZT', `20131${L}`);
  });
  lamp(c, 395, 421, () => !act.bms.scannerSees(1), false); tagLabel(c, 408, 421, '7BZS20141'); lamp(c, 556, 421, () => !act.bms.scannerSees(0), false); tagLabel(c, 568, 421, '7BZS20140');
  // systeemstatus
  plain(c, 795, 275, 'SYSTEM STATUS', 'bmsh-l', 'font-weight:bold');
  [['Field Power (PS-1)', 'PS1'], ['Field Power (PS-2)', 'PS2'], ['PLC System Health', 'PLC']].forEach(([l, k], i) => { lamp(c, 797, 296 + i * 22, () => !!act.sig[k](), false); plain(c, 810, 296 + i * 22, l); });
  // luchtdrukken
  lamp(c, 759, 364, () => !act.bms.now.has('AIR_LL')); tagLabel(c, 770, 363, '7PZY20133');
  ['A', 'B', 'C'].forEach((L, i) => {
    const x = 668 + i * 89;
    alarmStack(c, x, 394, `PZT-20133${L}`, ['L', 'LL'], 12);
    valueBox(c, x, 419, 76, `PZT-20133${L}`, fmtP, x + 3);
    bubble(c, [775, 800, 826][i], [508, 533, 508][i], `PZT-20133${L}`, '7PZT', `20133${L}`);
  });
  // luchtkleppen en stromen
  valve(c, 680, 578, 'FV-20134', 'FV20134', { lx: 662, ly: 582, pid: 'FCA-20134' }); bubble(c, 664, 535, 'FCA-20134', '7GZS', '20134C', 11); bubble(c, 707, 535, 'FCA-20134', '7GZS', '20134O', 11);
  bubble(c, 728, 613, 'FCA-20144', '7FC', '20144', 11); bubble(c, 757, 613, 'FCA-20134', '7FC', '20134', 11); bubble(c, 792, 607, 'FT-20134', 'FT', '20134', 11); bubble(c, 727, 656, 'FT-20144', '7FT', '20144', 11);
  valve(c, 665, 690, 'FV-20144', 'FV20144', { lx: 650, ly: 694, pid: 'FCA-20144' }); bubble(c, 645, 648, 'FCA-20144', '7GZS', '20144C', 11); bubble(c, 686, 648, 'FCA-20144', '7GZS', '20144O', 11);
  // HC-analyse
  lamp(c, 811, 610, () => !(app.plant.ai('QZT-20136').pv >= 15)); tagLabel(c, 823, 609, '7QIZAH20136'); lamp(c, 811, 622, () => !(app.plant.ai('QZT-20136').pv >= 20)); tagLabel(c, 823, 621, '7QIZA2H20136');
  valueBox(c, 810, 637, 56, 'QZT-20136', (v) => `${v.toFixed(2)} %`, 880); bubble(c, 905, 608, 'QZT-20136', '7QE', '20136', 11); bubble(c, 907, 637, 'QZT-20136', '7QZT', '20136', 11);
  // preheater
  lamp(c, 267, 581, () => !alarmOn(app.plant.ai('TZT-20139'), 'HI_ALM')); tagLabel(c, 280, 580, '7TIZAH20139'); lamp(c, 267, 600, () => !alarmOn(app.plant.ai('TZT-20139'), 'HI_HI_ALM')); tagLabel(c, 280, 599, '7TIZA2H20139');
  valueBox(c, 267, 614, 78, 'TZT-20139', fmtT, 247); bubble(c, 388, 614, 'TZT-20139', '7TZT', '20139', 13);
  // rechterknoppen
  ['Exit', 'Config', 'Czech', 'English'].forEach((l, i) => c.stage.append(h('button', { class: 'bmsh-nav', style: `left:${X(877)}px;top:${Y(138 + i * 32)}px;width:${px(52)}px;height:${px(27)}px`, onclick: () => { if (l === 'Exit') app.showDisplay('CRPREP'); } }, l)));
}

// ─────────────────────────────── FURNACE GAS TRAIN ───────────────────────────────
function gasTrain(c: Ctx): void {
  const { app } = c;
  const act = app.cat.act;
  const selBox = h('div', { class: 'bmsh-sel', style: `left:${X(148)}px;top:${Y(207)}px;width:${px(225)}px;height:${px(36)}px` });
  c.stage.append(selBox); c.gems.push({ el: h('span'), refresh: () => { selBox.innerHTML = `Selected Gas Valves - LEG ${act.bms.selectedLeg}<br>(7HS20180)`; } });
  // hoofdleidingen
  line(c, [250, 400, 925, 400]); arrow(c, 405, 400, 'r'); line(c, [305, 400, 305, 662]); line(c, [425, 400, 425, 528, 640, 528, 640, 400]);
  line(c, [541, 400, 541, 183, 592, 183, 718, 183, 718, 160]); line(c, [557, 400, 557, 228, 718, 228, 718, 183]);
  line(c, [305, 662, 925, 662]); arrow(c, 925, 662, 'r'); arrow(c, 925, 400, 'r'); line(c, [541, 662, 541, 612]);
  line(c, [250, 700, 845, 700, 845, 400]); arrow(c, 804, 662, 'r');
  plain(c, 720, 140, 'Vent to', 'bmsh-l', 'text-align:center'); plain(c, 713, 151, 'Safe Area'); plain(c, 182, 392, 'FG'); plain(c, 160, 403, 'Fuel Gas Supply'); plain(c, 880, 378, 'Main Gas'); plain(c, 880, 389, 'to Burner');
  plain(c, 872, 636, 'Pilot Gas'); plain(c, 872, 647, 'to Burner'); plain(c, 183, 688, 'MNP'); plain(c, 183, 699, 'Nitrogen Supply'); plain(c, 518, 545, 'Vent to', 'bmsh-l'); plain(c, 516, 556, 'Safe Area');
  // hoofd-brandstofklappen
  valve(c, 483, 400, 'XV-20109A', 'XV20109A', { lx: 464, ly: 408 }); valve(c, 592, 400, 'XV-20111A', 'XV20111A', { lx: 572, ly: 408 });
  valve(c, 483, 528, 'XV-20109B', 'XV20109B', { lx: 464, ly: 536 }); valve(c, 592, 528, 'XV-20111B', 'XV20111B', { lx: 572, ly: 536 });
  valve(c, 592, 183, 'XV-20110B', 'XV20110B', { lx: 572, ly: 191 }); valve(c, 660, 228, 'XV-20110A', 'XV20110A', { lx: 636, ly: 236 });
  valve(c, 668, 400, 'FV-20112', 'FV20112', { lx: 650, ly: 408, pid: 'FC-20112' });
  // pilotkleppen en N2
  valve(c, 483, 662, 'XV-20119', 'XV20119', { lx: 466, ly: 670 }); valve(c, 592, 662, 'XV-20121', 'XV20121', { lx: 574, ly: 670 }); valve(c, 541, 612, 'XV-20120', 'XV20120', { lx: 556, ly: 604 });
  valve(c, 655, 700, 'XV-20127', 'XV20127', { lx: 636, ly: 708 });
  // regelaars/handkleppen (alleen symbolen)
  plain(c, 328, 408, '7PCV-20105', 'bmsh-tag'); plain(c, 328, 670, '7PCV-20116', 'bmsh-tag'); plain(c, 366, 708, '7PCV-20124', 'bmsh-tag');
  bubble(c, 284, 353, 'FT-20112', '7FT', '20112', 12); bubble(c, 284, 313, 'FC-20112', '7FFC', '20112', 12);
  // druksensoren
  bubble(c, 380, 357, 'PZT-20120', '7PZT', '20120', 12); bubble(c, 518, 352, 'PZT-20118A', '7PZT', '20118A', 12); bubble(c, 518, 480, 'PZT-20118B', '7PZT', '20118B', 12);
  bubble(c, 384, 617, 'PZT-20117', '7PZT', '20117', 12);
  const aStack = (x: number, y: number, tag: string, rows: ('H' | 'HH' | 'L' | 'LL')[], bx: number, by: number, bw: number): void => { const ny = alarmStack(c, x, y, tag, rows, 12); valueBox(c, bx, by ?? ny, bw, tag, fmtP, bx - 12); };
  alarmStack(c, 322, 297, 'PZT-20120', ['L', 'LL'], 12); valueBox(c, 320, 322, 76, 'PZT-20120', fmtP);
  valueBox(c, 430, 318, 76, 'PZT-20118A', fmtP); valueBox(c, 430, 450, 76, 'PZT-20118B', fmtP);
  alarmStack(c, 336, 561, 'PZT-20117', ['L', 'LL'], 12); valueBox(c, 333, 588, 76, 'PZT-20117', fmtP);
  // 20115 A/B/C
  void aStack;
  alarmStack(c, 746, 182, 'PZT-20115B', ['H', 'HH', 'L', 'LL'], 12); valueBox(c, 745, 232, 76, 'PZT-20115B', fmtP);
  alarmStack(c, 688, 258, 'PZT-20115A', ['H', 'HH', 'L', 'LL'], 12); valueBox(c, 686, 306, 76, 'PZT-20115A', fmtP);
  alarmStack(c, 800, 258, 'PZT-20115C', ['H', 'HH', 'L', 'LL'], 12); valueBox(c, 798, 306, 76, 'PZT-20115C', fmtP);
  bubble(c, 735, 355, 'PZT-20115A', '7PZT', '20115A', 12); bubble(c, 790, 355, 'PZT-20115B', '7PZT', '20115B', 12); bubble(c, 827, 355, 'PZT-20115C', '7PZT', '20115C', 12);
  lamp(c, 735, 415, () => !act.bms.now.has('MAIN_HH')); tagLabel(c, 747, 414, '7PZYA2H20115'); lamp(c, 735, 427, () => !act.bms.now.has('MAIN_LL')); tagLabel(c, 747, 426, '7PZYA2L20115');
  // 20122 A/B/C
  alarmStack(c, 700, 440, 'PZT-20122B', ['H', 'HH', 'L', 'LL'], 12); valueBox(c, 699, 489, 76, 'PZT-20122B', fmtP);
  alarmStack(c, 652, 515, 'PZT-20122A', ['H', 'HH', 'L', 'LL'], 12); valueBox(c, 650, 564, 76, 'PZT-20122A', fmtP);
  alarmStack(c, 762, 515, 'PZT-20122C', ['H', 'HH', 'L', 'LL'], 12); valueBox(c, 760, 564, 76, 'PZT-20122C', fmtP);
  bubble(c, 692, 615, 'PZT-20122A', '7PZT', '20122A', 12); bubble(c, 745, 615, 'PZT-20122B', '7PZT', '20122B', 12); bubble(c, 787, 615, 'PZT-20122C', '7PZT', '20122C', 12);
  lamp(c, 698, 675, () => !act.bms.now.has('PILOT_HH')); tagLabel(c, 710, 674, '7PZYA2H20122'); lamp(c, 698, 687, () => !act.bms.now.has('PILOT_LL')); tagLabel(c, 710, 686, '7PZYA2L20122');
  // laagvuurstand brandstofklep
  const gzs = s('g', { class: 'bmsh-sq', transform: `translate(${X(655)},${Y(372)})` }, s('rect', { x: -px(5), y: -px(5), width: px(10), height: px(10) })); c.svg.append(gzs);
  tagLabel(c, 636, 358, '7GZS20112C');
  c.gems.push({ el: h('span'), refresh: () => gzs.classList.toggle('on', !!act.sig.GZL20112C()) });
}

// ─────────────────────────────── INTERLOCKS ───────────────────────────────
function interlocks(c: Ctx): void {
  const act = c.app.cat.act;
  c.stage.append(h('div', { class: 'bmsh-hd', style: `left:${X(262)}px;top:${Y(187)}px` }, 'MASTER TRIP INTERLOCKS'));
  plain(c, 303, 212, 'FO', 'bmsh-l', 'font-weight:bold'); plain(c, 328, 212, 'T', 'bmsh-l', 'font-weight:bold');
  line(c, [245, 205, 245, 650]);
  const trips: [string, string, number][] = [['FLUID_LL', 'FLUIDIZING GAS LOW LOW FLOW (7FZA2L20103)', 232], ['PILOT_HH', 'PILOT HIGH HIGH GAS PRESSURE VOTE TRIP (7PZYA2H20122)', 268], ['MAIN_HH', 'MAIN HIGH HIGH GAS PRESSURE VOTE TRIP (7PZYA2H20115)', 301], ['MAIN_LL', 'MAIN LOW LOW GAS PRESSURE VOTE TRIP (7PZYA2L20115)', 336],
    ['AIR_LL', 'COMBUSTION AIR LOW LOW PRESSURE VOTE TRIP (7PZYA2L20133)', 371], ['HC', 'HIGH COMBUSTIBLES LEVEL DETECTED (7QZA2H20136)', 406], ['PILOT_LL', 'PILOT LOW LOW GAS PRESSURE VOTE TRIP (7PZA2L20122)', 440], ['ESD_BMS', 'BMS EMERGENCY SHUTDOWN - ESD (7HZS20133)', 476],
    ['FURN_HH', 'FURNACE OUTLET HIGH HIGH TEMPERATURE VOTE TRIP (7TZYA2H20131)', 512], ['PRE_HH', 'PREHEATER OUTLET HIGH HIGH TEMPERATURE (7TZA2H20139)', 547], ['FAN', 'COMBUSTION AIR FAN STOP TRIP (7XSHC2001)', 581], ['ESD_REMOTE', 'REMOTE EMERGENCY (7HZS20170)', 614], ['ESD_FIELD', 'FIELD EMERGENCY STOP (7HZS20121)', 650]];
  for (const [id, text, y] of trips) {
    line(c, [245, y, 305, y]);
    lamp(c, 306, y - 5, () => act.bms.firstOut !== id); lamp(c, 330, y - 5, () => !(act.bms.state === 'TRIPPED' && act.bms.latched.has(id)) && !act.bms.now.has(id));
    plain(c, 341, y - 7, text, 'bmsh-l', `width:${px(250)}px`);
  }
  plain(c, 147, 672, 'FO - Firstout Tripped'); plain(c, 147, 683, 'T - Tripped'); plain(c, 147, 694, 'P - Permissive');
  c.stage.append(h('div', { class: 'bmsh-hd', style: `left:${X(630)}px;top:${Y(190)}px` }, 'PURGE INTERLOCKS')); plain(c, 677, 212, 'P', 'bmsh-l', 'font-weight:bold');
  const P: [string, string, number][] = [['BZS20140', 'FLAME NOT DETECTED (7BZS20140)', 232], ['BZS20141', 'FLAME NOT DETECTED (7BZS20141)', 262], ['GZL20134O', 'COMBUSTION AIR C/V PURGE (OPEN) POSITION (7GZS20134O)', 288], ['GZL20144O', 'SECONDARY AIR C/V PURGE (OPEN) POSITION (GZS20144O)', 313],
    ['GZL20119C', 'PILOT GAS VALVE#1 CLOSED (GZS20119C)', 346], ['GZL20121C', 'PILOT GAS VALVE#2 CLOSED (GZS20121C)', 378], ['GZL20109AC', 'MAIN GAS VALVE#1A CLOSED (GZS20109AC)', 405], ['GZL20111AC', 'MAIN GAS VALVE#2A CLOSED (GZS20111AC)', 432],
    ['GZL20109BC', 'MAIN GAS VALVE#1B CLOSED (GZS20109BC)', 461], ['GZL20111BC', 'MAIN GAS VALVE#2B CLOSED (GZS20111BC)', 487], ['GZL20111AC', 'MAIN GAS VALVE#2A CLOSED (GZS20111AC)', 511], ['GZL20127C', 'NITROGEN VALVE CLOSED (GZS20127C)', 536]];
  line(c, [614, 205, 614, 536]);
  for (const [k, text, y] of P) {
    line(c, [614, y, 676, y]);
    const noFlame = k.startsWith('BZS');
    lamp(c, 678, y - 5, () => (noFlame ? !act.sig[k]() : !!act.sig[k]()));
    plain(c, 689, y - 7, text, 'bmsh-l', `width:${px(245)}px`);
  }
  c.stage.append(h('div', { class: 'bmsh-hd', style: `left:${X(621)}px;top:${Y(566)}px` }, 'LOW FIRE/LIGHT-OFF INTERLOCKS')); plain(c, 677, 588, 'P', 'bmsh-l', 'font-weight:bold');
  line(c, [614, 590, 614, 682]);
  const LF: [string, string, number][] = [['GZL20134C', 'COMBUSTION AIR C/V LOW FIRE POSITION (7GZS20134C)', 607], ['GZL20144C', 'SECONDARY AIR C/V LOW FIRE POSITION (GZS20144C)', 646], ['GZL20112C', 'FUEL GAS C/V LOW FIRE POSITION (GZS20112C)', 682]];
  for (const [k, text, y] of LF) { line(c, [614, y, 676, y]); lamp(c, 678, y - 5, () => !!act.sig[k]()); plain(c, 689, y - 7, text, 'bmsh-l', `width:${px(240)}px`); }
}

// ─────────────────────────────── START SEQUENCE ───────────────────────────────
function box(c: Ctx, x: number, y: number, w: number, hh: number, t: string, active: Get): void {
  const el = h('div', { class: 'bmsh-box', style: `left:${X(x)}px;top:${Y(y)}px;width:${px(w)}px;height:${px(hh)}px` }, t);
  c.stage.append(el); c.gems.push({ el: h('span'), refresh: () => el.classList.toggle('act', active()) });
}
function startSeq(c: Ctx): void {
  const b = c.app.cat.act.bms, A = c.app.cat.act;
  const st = (...ss: string[]): Get => () => ss.includes(b.state);
  const after = (...ss: string[]): Get => () => ss.includes(b.state);
  void after;
  box(c, 306, 262, 202, 20, 'BURNER READY (7HL20222)', () => b.state === 'IDLE' && b.healthy);
  box(c, 306, 320, 202, 20, 'PURGE SEQUENCE ENABLED (7HL20226)', st('PURGE_POS', 'PURGE'));
  box(c, 306, 377, 202, 20, 'PURGE POSITION COMMAND (7HL20190)', () => b.ppc);
  box(c, 306, 437, 202, 20, 'PURGE IN PROGRESS (7HL20228)', st('PURGE'));
  box(c, 306, 492, 202, 20, 'PURGE COMPLETE (7HL20214)', st('LOWFIRE', 'PTFI', 'PFEP', 'MTFI', 'MFEP', 'RUN'));
  box(c, 306, 546, 202, 20, 'IGNITION SEQUENCE ENABLED (7HL20220)', st('LOWFIRE', 'PTFI', 'PFEP', 'MTFI', 'MFEP', 'RUN'));
  box(c, 592, 264, 202, 20, 'SYSTEM RUNNING (7HL20186)', st('RUN'));
  box(c, 592, 376, 202, 20, 'TRIAL FOR MAIN BURNER IGNITION (7HL20221)', st('MTFI', 'MFEP'));
  box(c, 592, 432, 202, 20, 'PILOT FLAME ESTABLISHING (7HL20229)', st('PFEP'));
  box(c, 604, 490, 190, 20, 'TRIAL FOR PILOT IGNITION (7HL20223)', st('PTFI'));
  box(c, 592, 547, 202, 20, 'LOW FIRE POSITION COMMAND (7HL20191)', () => b.lowFireCmd && ['LOWFIRE', 'PTFI', 'PFEP', 'MTFI', 'MFEP'].includes(b.state));
  const dn = (x: number, y1: number, y2: number): void => { line(c, [x, y1, x, y2], 'w'); arrow(c, x, y2, 'd', 'w'); };
  dn(405, 283, 318); dn(405, 341, 375); dn(405, 398, 435); dn(405, 458, 490); dn(405, 513, 544);
  line(c, [405, 568, 405, 642, 690, 642, 690, 570], 'w'); arrow(c, 690, 568, 'u', 'w');
  line(c, [690, 546, 690, 520], 'w'); arrow(c, 690, 512, 'u', 'w'); line(c, [690, 489, 690, 456], 'w'); arrow(c, 690, 454, 'u', 'w'); line(c, [690, 431, 690, 398], 'w'); arrow(c, 690, 398, 'u', 'w'); line(c, [690, 375, 690, 287], 'w'); arrow(c, 688, 286, 'u', 'w');
  const side = (x: number, y: number, t: string, g: Get): void => { lamp(c, x, y - 4, g); plain(c, x + 12, y - 7, t, 'bmsh-l', `width:${px(190)}px`); };
  side(422, 293, 'START PERMISSIVE (7HL20143)', () => !!A.sig.HL20143());
  side(422, 415, 'PURGE POS. INTERLOCKS PROVEN (7HL20227)', () => b.purgePosOk);
  side(719, 404, 'MAIN GAS VALVES ENERGIZED (7HL20216)', () => b.mainEnergized); side(719, 422, 'DETECTED MAIN FLAME (7HL20211)', () => A.model.flameMain);
  side(719, 460, 'DETECTED PILOT FLAME (7HL20211)', () => A.model.pilotLit); side(719, 477, 'PILOT VALVES ENERGIZED (7HL20215)', () => b.pilotEnergized);
  side(719, 520, 'DETECTED PILOT FLAME (7HL20211)', () => A.model.pilotLit); side(719, 580, 'LOW FIRE POS. INTERLOCKS PROVEN (7HL20213)', () => b.lowFireOk);
  const pt = h('div', { class: 'bmsh-purgev', style: `left:${X(512)}px;top:${Y(437)}px` }); c.stage.append(pt);
  c.gems.push({ el: h('span'), refresh: () => { pt.textContent = String(Math.round(b.purgeRemaining)).padStart(5, '0'); } });
}

// ─────────────────────────────── VALVE PROVING ───────────────────────────────
function proving(c: Ctx): void {
  const b = c.app.cat.act.bms;
  const sel = h('div', { class: 'bmsh-sel', style: `left:${X(454)}px;top:${Y(151)}px;width:${px(201)}px;height:${px(26)}px` });
  const fail = h('div', { class: 'bmsh-fail', style: `left:${X(493)}px;top:${Y(180)}px;width:${px(139)}px` }, 'VALVE PROVING FAILED (7HL20276)');
  c.stage.append(sel, fail);
  c.gems.push({ el: h('span'), refresh: () => { sel.innerHTML = `Selected Gas Valves - LEG ${b.selectedLeg}<br>(7HL20180)`; fail.classList.toggle('on', b.proveFailed); } });
  plain(c, 291, 205, 'LEG A MAIN GAS VALVES', 'bmsh-hd'); plain(c, 677, 205, 'LEG B MAIN GAS VALVES', 'bmsh-hd');
  for (const [L, x, ids] of [['A', 266, ['20250', '20110AC', '20236', '20241', '20242', '20234', '20253', '20255']], ['B', 632, ['20251', '20110BC', '20237', '20246', '20248', '20235', '20258', '20231']]] as const) {
    const v1 = `7XV20109${L}`, v2 = `7XV20111${L}`;
    const rows: [number, number, string, string][] = [
      [224, 20, `CLOSE VENT VALVE ${L} (7HL${ids[0]})`, 'closeVent'], [267, 23, `VENT VALVE CLOSED (7GZL${ids[1]})`, 'ventClosed'],
      [308, 46, `-LEAK TEST 1ST BLOCK VALVE-\n-(${v1})-\nOPEN 2ND BLOCK VALVE (7HL${ids[2]})`, 'open2nd'], [373, 46, `-LEAK TEST 1ST BLOCK VALVE-\n-(${v1})-\nLEAK TEST 1 PASS (7HL${ids[3]})`, 'lt1a'],
      [440, 46, `-LEAK TEST 1ST BLOCK VALVE-\n-(${v1})-\nLEAK TEST 2 PASS (7HL${ids[4]})`, 'lt1b'], [506, 46, `-LEAK TEST 2ND BLOCK VALVE-\n-(${v2})-\nOPEN 1ST BLOCK VALVE (7HL${ids[5]})`, 'open1st'],
      [574, 46, `-LEAK TEST 2ND BLOCK VALVE-\n-(${v2})-\nLEAK TEST 1 PASS (7HL${ids[6]})`, 'lt2a'], [640, 46, `-LEAK TEST 2ND BLOCK VALVE-\n-(${v2})-\nLEAK TEST 2 PASS (7HL${ids[7]})`, 'lt2b']];
    rows.forEach(([y, hh, t, k], i) => {
      const el = h('div', { class: 'bmsh-box ml', style: `left:${X(x)}px;top:${Y(y)}px;width:${px(201)}px;height:${px(hh)}px` }, t);
      c.stage.append(el); c.gems.push({ el: h('span'), refresh: () => el.classList.toggle('act', !!b.prove[L].flags[k]) });
      if (i < rows.length - 1) { const yy = y + hh; line(c, [x + 100, yy, x + 100, rows[i + 1][0] - 1], 'w'); arrow(c, x + 100, rows[i + 1][0] - 1, 'd', 'w'); }
    });
    [[360, 'WAIT 3 SEC'], [428, 'WAIT 22 SEC'], [494, ''], [562, 'WAIT 3 SEC'], [628, 'WAIT 22 SEC']].forEach(([y, w]) => {
      valueBox(c, x, y as number, 88, `PZT-20118${L}`, (v) => `${v.toFixed(4)} MPa(g)`); plain(c, x + 114, y as number, String(w), 'bmsh-blue'); plain(c, x + 172, (y as number) + 12, `PZI20118${L}`, 'bmsh-blue');
    });
    const done = h('div', { class: 'bmsh-pass', style: `left:${X(x + 44)}px;top:${Y(699)}px` }, `LEG ${L} VALVE PROVING PASSED`);
    c.stage.append(done); c.gems.push({ el: h('span'), refresh: () => done.classList.toggle('on', b.prove[L].passed) });
  }
}

// ─────────────────────────────── ALARMS ───────────────────────────────
function alarmsDisplay(): DisplayDef {
  const base = build('BMS-ALM', () => undefined, { title: 'ALARMS' });
  return {
    ...base,
    build(app) {
      const inst = base.build(app);
      const stage = inst.el.querySelector('.stage') as HTMLElement;
      const sortTime = { v: true };
      const table = new AlarmTable(app, () => [...app.alarms.alarms.values()].filter((a) => a.def.unit === UNIT_ACT && a.def.priority !== 'LOG').sort((a, b) => (sortTime.v ? b.timeIn - a.timeIn : a.def.module.localeCompare(b.def.module))), ['time', 'ack', 'message'], { empty: '' });
      const wrap = h('div', { class: 'bmsh-alm', style: `left:${X(318)}px;top:${Y(193)}px;width:${px(532)}px;height:${px(385)}px` }, table.el);
      const scroll = (d: number) => () => { wrap.scrollTop += d; };
      stage.append(wrap,
        h('button', { class: 'bmsh-nav', style: `left:${X(318)}px;top:${Y(585)}px;width:${px(48)}px;height:${px(34)}px`, onclick: () => { sortTime.v = !sortTime.v; } }, 'Sort Alarms'),
        h('button', { class: 'bmsh-nav', style: `left:${X(367)}px;top:${Y(585)}px;width:${px(46)}px;height:${px(34)}px`, onclick: () => app.alarms.ackAllVisible() }, 'Clear All'),
        h('button', { class: 'bmsh-nav', style: `left:${X(754)}px;top:${Y(585)}px;width:${px(47)}px;height:${px(34)}px`, onclick: scroll(60) }, '▼'),
        h('button', { class: 'bmsh-nav', style: `left:${X(803)}px;top:${Y(585)}px;width:${px(47)}px;height:${px(34)}px`, onclick: scroll(-60) }, '▲'));
      table.refresh();
      return { ...inst, update: () => { inst.update(); table.refresh(); } };
    },
  };
}

export const bmsMainDisplay = build('BMS-MAIN', main, { title: 'MAIN DISPLAY' });
export const bmsGasDisplay = build('BMS-GAS', gasTrain, { title: 'FURNACE GAS TRAIN', sub: '(I-2001)', navY: 432 });
export const bmsIlkDisplay = build('BMS-ILK', interlocks, { title: 'INTERLOCKS & PERMISSIVES', sub: '(I-2001)', bannerTop: true });
export const bmsStartDisplay = build('BMS-START', startSeq, { title: 'START SEQUENCE FLOW CHART', sub: '(I-2001)', extraNav: ['Valve Proving Sequence', 'BMS-PROVE'] });
export const bmsProveDisplay = build('BMS-PROVE', proving, { title: 'VALVE PROVING SEQUENCE FLOW CHART' });
export const bmsAlmDisplay = alarmsDisplay();
export const BMS_L3_DISPLAYS: DisplayDef[] = [bmsMainDisplay, bmsGasDisplay, bmsIlkDisplay, bmsStartDisplay, bmsProveDisplay, bmsAlmDisplay];
void ([] as unknown as typeof H);
