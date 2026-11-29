import type { App } from './app';
import type { DisplayDef } from './displays';
import { aiGem, controlValveGem, motorGem, pidGem, selectorGem, valveGem, type Gem } from './gems';
import { h, makeStage, s } from './dom';
import { penPaths, TrendChart } from './trend';

const pipe = (d: string, cls = ''): SVGElement => s('g', { class: `pipe ${cls}` }, s('path', { d, class: 'pipe-out' }), s('path', { d, class: 'pipe-in' }));
const lab = (x: number, y: number, t: string, cls = 'glabel', anchor = 'start'): SVGElement => s('text', { x, y, class: cls, 'text-anchor': anchor }, t);
const vessel = (x: number, y: number, w: number, ht: number): SVGElement => s('rect', { x, y, width: w, height: ht, rx: 14, class: 'vessel' });
/** klikbare doorverwijzing naar een ander display (off-page connector) */
function navLink(app: App, x: number, y: number, text: string, target: string, anchor = 'start'): SVGElement {
  const el = s('text', { x, y, class: 'glabel navlink', 'text-anchor': anchor }, text);
  el.addEventListener('click', () => app.showDisplay(target));
  return el;
}
/** reactor als lus (loop reactor) met klik-naar-detail */
function loopReactor(app: App, x: number, y: number, w: number, ht: number, name: string, target: string, hint = true): SVGElement {
  const g = s('g', { class: 'navlink rx-loop' },
    s('rect', { x, y, width: w, height: ht, rx: 38, class: 'rx-outer' }),
    s('rect', { x: x + 22, y: y + 22, width: w - 44, height: ht - 44, rx: 22, class: 'rx-inner' }),
    s('text', { x: x + w / 2, y: y + ht / 2, class: 'glabel b', 'text-anchor': 'middle' }, name));
  if (hint) g.append(s('text', { x: x + w / 2, y: y + ht / 2 + 18, class: 'glabel dim', 'text-anchor': 'middle' }, 'click for detail'));
  g.addEventListener('click', () => app.showDisplay(target));
  s; return g;
}

type Add = (g: Gem) => void;
const adder = (stage: HTMLElement, gems: Gem[]): Add => (g) => { gems.push(g); stage.append(g.el); };

/** één voedingsrij: pid-gem + regelklep op de leiding (leidinglijn y = r+58) */
function feedRow(app: App, add: Add, svg: SVGElement, x0: number, r: number, tag: string, label: string, collectorX: number, valveLab: string): void {
  svg.append(pipe(`M ${x0 - 20} ${r + 58} L ${collectorX} ${r + 58}`));
  add(pidGem(app, tag, x0, r));
  add(controlValveGem(app, tag, x0 + 170, r + 18, { label: valveLab, pos: () => app.plant.pid(tag).out }));
}

/* ============================================================ CO-CATALYST ============================================================ */
export const cocatDisplay: DisplayDef = {
  id: 'COCAT', nav: 'CO-CATALYST', title: 'Co-Catalyst Systems', revisions: ['REV.1  27-11-26'], unit: 'COCAT', level: 2, parent: 'OVERVIEW',
  build(app) {
    const W = 1440, H = 820;
    const { outer, stage } = makeStage(W, H);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
    const fill = (x: number, y: number, w: number) => s('rect', { x, y, width: w, height: 0, class: 'tank-fill' });
    const f15 = fill(296, 250, 8), f16 = fill(636, 250, 8);
    svg.append(
      lab(160, 80, 'Vent / N2 header', 'glabel dim'),
      pipe('M 140 95 L 1020 95 L 1020 123'), pipe('M 300 95 L 300 250'), pipe('M 640 95 L 640 250'), pipe('M 140 95 L 140 392'), pipe('M 500 95 L 500 392'),
      // containers + feed vessels
      s('rect', { x: 75, y: 392, width: 130, height: 48, rx: 24, class: 'vessel' }), lab(140, 420, 'CoCat Container 1', 'glabel b', 'middle'),
      s('rect', { x: 435, y: 392, width: 130, height: 48, rx: 24, class: 'vessel' }), lab(500, 420, 'CoCat Container 2', 'glabel b', 'middle'),
      vessel(280, 250, 40, 62), f15, lab(300, 244, 'V-3015 Feed', 'glabel b', 'middle'),
      vessel(620, 250, 40, 62), f16, lab(640, 244, 'V-3016 Feed', 'glabel b', 'middle'),
      pipe('M 140 297 L 280 297'), pipe('M 500 297 L 620 297'),
      pipe('M 300 312 L 300 733 L 790 733'), pipe('M 640 312 L 640 533 L 790 533'),
      // vent seal, burn pit, waste container
      vessel(1000, 123, 40, 62), lab(1050, 150, 'V-3017 Vent Seal', 'glabel b'),
      pipe('M 1040 100 L 1140 100 L 1140 171'), lab(1140, 245, 'Emergency Burn Pit', 'glabel', 'middle'),
      s('path', { d: 'M 1110 171 L 1110 225 L 1170 225 L 1170 171', class: 'vessel', fill: 'none' }),
      pipe('M 1020 185 L 1020 273'), s('rect', { x: 975, y: 273, width: 90, height: 46, rx: 22, class: 'vessel' }), lab(1020, 300, 'Waste CoCat', 'glabel b', 'middle'),
      // N2
      // pomp-uitgangen
      pipe('M 790 533 L 1250 533'), pipe('M 790 733 L 1250 733'),
      navLink(app, 1260, 538, 'To R-3001 ►', 'REACT1'), navLink(app, 1260, 738, 'To R-3002 ►', 'REACT2'),
      lab(1260, 556, '(reactor co-catalyst feed)', 'glabel dim'), lab(1260, 756, '(reactor co-catalyst feed)', 'glabel dim'),
    );
    stage.append(svg);
    const gems: Gem[] = []; const add = adder(stage, gems);
    const vv = { vertical: true };
    add(pidGem(app, 'PIC-30386', 10, 4));
    add(valveGem(app, 'UKSV-30334', 114, 125, vv)); add(valveGem(app, 'UZV-30333', 114, 235, vv)); add(valveGem(app, 'UZV-30302', 114, 330, vv));
    add(valveGem(app, 'UKSV-30351', 274, 125, vv)); add(valveGem(app, 'UZV-30312', 274, 335, vv));
    add(valveGem(app, 'UKSV-30332', 474, 125, vv)); add(valveGem(app, 'UZV-30331', 474, 235, vv)); add(valveGem(app, 'UZV-30301', 474, 330, vv));
    add(valveGem(app, 'UKSV-30341', 614, 125, vv)); add(valveGem(app, 'UZV-30311', 614, 335, vv));
    add(aiGem(app, 'LI-30405', 330, 262)); add(aiGem(app, 'LI-30406', 670, 262));
    add(aiGem(app, 'WI-30382', 40, 455)); add(aiGem(app, 'WI-30381', 400, 455));
    add(selectorGem(app, 'HS-30411', 20, 510, ['TEB', 'TEA'])); add(selectorGem(app, 'HS-30412', 380, 510, ['TEB', 'TEA']));
    add(aiGem(app, 'WI-30383', 1075, 282));
    add(motorGem(app, 'P-3010', 790, 505)); add(motorGem(app, 'P-3009', 790, 705));
    add(pidGem(app, 'FIC-30080', 960, 420)); add(aiGem(app, 'FT-30080', 960, 490)); add(aiGem(app, 'PI-30416', 1130, 480));
    add(pidGem(app, 'FIC-30081', 960, 620)); add(aiGem(app, 'FT-30081', 960, 690)); add(aiGem(app, 'PI-30415', 1130, 680));
    return {
      el: outer, gems,
      update: () => {
        const set = (r: SVGElement, base: number, hh: number, pct: number) => { const v = Math.max(0, Math.min(1, pct / 100)); r.setAttribute('y', String(base - hh * v)); r.setAttribute('height', String(hh * v)); };
        set(f15, 312, 62, app.plant.ai('LI-30405').pv); set(f16, 312, 62, app.plant.ai('LI-30406').pv);
      },
    };
  },
};

/* ============================================================ REACTOREN OVERZICHT ============================================================ */
interface RxCfg { n: 1 | 2; x0: number; tags: { hsr: string; c2: string; lsr: string; h2a: string; h2b: string; ti: string[]; tic: string; pic: string; cat: string; cocat: string; pump: string; prod: string; qi: string[] } }
const RX: RxCfg[] = [
  { n: 1, x0: 20, tags: { hsr: 'FIC-30101', c2: 'FIC-30102', lsr: 'FIC-30103', h2a: 'FIC-30104', h2b: 'FIC-30108', ti: ['TI-30130', 'TI-30133', 'TI-30123'], tic: 'TIC-30120', pic: 'PIC-30138', cat: 'XV-30061', cocat: 'FIC-30080', pump: 'P-3001', prod: 'JI-30001', qi: ['QI-3101', 'QI-3102', 'QI-3103', 'QI-3104'] } },
  { n: 2, x0: 660, tags: { hsr: 'FIC-30141', c2: 'FIC-30142', lsr: 'FIC-30143', h2a: 'FIC-30144', h2b: 'FIC-30148', ti: ['TI-30170', 'TI-30174', 'TI-30163'], tic: 'TIC-30160', pic: 'PIC-30175', cat: 'XV-30063', cocat: 'FIC-30081', pump: 'P-3002', prod: 'JI-30002', qi: ['QI-3201', 'QI-3202', 'QI-3203', 'QI-3204'] } },
];
// QI-tags in hdpeStatic zijn QI-30{n}01…: hier correct mappen
RX[0].tags.qi = ['QI-30101', 'QI-30102', 'QI-30103', 'QI-30104'];
RX[1].tags.qi = ['QI-30201', 'QI-30202', 'QI-30203', 'QI-30204'];

export const reactorOverview: DisplayDef = {
  id: 'REACT', nav: 'REACTORS', title: 'Reactors R-3001 / R-3002 and Intermediate Treatment', revisions: ['REV.1  27-11-26'], unit: 'INTERM', level: 2, parent: 'OVERVIEW',
  build(app) {
    const W = 1600, H = 990;
    const { outer, stage } = makeStage(W, H);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
    const gems: Gem[] = []; const add = adder(stage, gems);
    const interm = s('g', {});
    const oos = s('text', { x: 360, y: 905, class: 'oos-mark' }, 'OOS');
    interm.append(
      s('rect', { x: 340, y: 650, width: 800, height: 330, class: 'zone' }), lab(352, 668, 'Intermediate Treatment', 'glabel b'), oos,
      vessel(640, 730, 80, 110), s('g', {}, s('path', { d: 'M 680 722 L 680 818 M 656 818 L 704 818 M 656 806 L 704 806', stroke: '#1b2a4a', 'stroke-width': 3, fill: 'none' }), s('rect', { x: 666, y: 706, width: 28, height: 14, fill: '#d5dbe6', stroke: '#1b2a4a', 'stroke-width': 2 })),
      lab(680, 700, 'V-3004', 'glabel b', 'middle'),
      pipe('M 630 270 L 630 725 L 680 725 L 680 730'),
      pipe('M 680 840 L 680 900 L 1105 900 L 1105 450'), pipe('M 1105 450 L 1090 450'),
      pipe('M 500 758 L 640 758'), lab(352, 735, '', 'glabel dim'),
    );
    svg.append(interm);
    RX.forEach((c) => {
      const x0 = c.x0, cx = x0 + 360, t = c.tags;
      const coll = x0 + 280;
      svg.append(lab(x0 - 10, 18, `R-300${c.n} feeds`, 'glabel b'));
      feedRow(app, add, svg, x0, 30, t.hsr, 'HSR', coll, 'FV-HSR');
      feedRow(app, add, svg, x0, 105, t.c2, 'C2=', coll, 'FV-C2=');
      feedRow(app, add, svg, x0, 180, t.lsr, 'LSR', coll, 'FV-LSR');
      feedRow(app, add, svg, x0, 255, t.h2a, 'H2 hi range', coll, 'FV-H2A');
      feedRow(app, add, svg, x0, 330, t.h2b, 'H2 lo range', coll, 'FV-H2B');
      svg.append(pipe(`M ${coll} 88 L ${coll} 440 L ${coll + 10} 440`));
      // katalysator + co-katalysator
      svg.append(navLink(app, x0 - 10, 428, 'Catalyst ◄ from catalyst feed', 'CAT'), pipe(`M ${x0 - 20} 455 L ${coll + 10} 455`),
        navLink(app, x0 - 10, 520, 'Co-catalyst ◄ from co-catalyst system', 'COCAT'), pipe(`M ${x0 - 20} 535 L ${coll - 10} 535 L ${coll - 10} 490 L ${coll + 10} 490`));
      add(valveGem(app, t.cat, x0 + 215, 424));
      add(pidGem(app, t.cocat, x0, 550)); add(aiGem(app, t.cocat === 'FIC-30080' ? 'FT-30080' : 'FT-30081', x0 + 160, 560));
      // reactor
      svg.append(loopReactor(app, coll + 10, 260, 140, 240, `R-300${c.n}`, `REACT${c.n}`));
      // CO kill gas: header → XV → bovenkant reactor
      svg.append(pipe(`M ${coll + 80} 168 L ${coll + 80} 196`), pipe(`M ${coll + 80} 240 L ${coll + 80} 266`), lab(coll + 92, 178, 'CO kill gas', 'glabel dim'));
      add(valveGem(app, c.n === 1 ? 'XV-30110' : 'XV-30150', coll + 58, 196, { vertical: true }));
      add(motorGem(app, t.pump, cx - 60, 515));
      svg.append(pipe(`M ${coll + 150} 270 L ${c.n === 1 ? 630 : 1255} 270`));
      t.ti.forEach((tag, i) => add(aiGem(app, tag, coll + 170, 280 + i * 45)));
      add(pidGem(app, t.tic, coll + 170, 420)); add(pidGem(app, t.pic, coll + 170, 495));
      add(aiGem(app, c.n === 1 ? 'DI-30131' : 'DI-30161', x0 + 160, 218));
      // productinfo
      const ix = c.n === 1 ? 1270 : 1430;
      svg.append(lab(ix, 22, `R-300${c.n}`, 'glabel b'));
      add(aiGem(app, t.prod, ix, 30));
      t.qi.forEach((tag, i) => add(aiGem(app, tag, ix, 88 + i * 46)));
    });
    svg.append(lab(1115, 262, 'to Degassing ►', 'glabel'), lab(1190, 222, '', 'glabel'), pipe('M 1090 270 L 1255 270'));
    svg.append(lab(1262, 80, 'Production', 'glabel dim'), navLink(app, 1130, 640, 'Reactor cooling ►', 'COOL'));
    stage.prepend(svg);
    // Intermediate treatment gems
    add(selectorGem(app, 'HS-30500', 345, 680, ['In service', 'OOS']));
    add(pidGem(app, 'FIC-30284', 350, 790)); add(controlValveGem(app, 'FIC-30284', 515, 765, { label: 'FV-30284', pos: () => app.plant.pid('FIC-30284').out }));
    add(pidGem(app, 'FIC-30286', 350, 880)); add(controlValveGem(app, 'FIC-30286', 515, 860, { label: 'FV-30286', pos: () => app.plant.pid('FIC-30286').out }));
    add(valveGem(app, 'UZV-30231', 592, 700, { vertical: true }));
    add(pidGem(app, 'LIC-30282', 740, 700)); add(aiGem(app, 'QI-30260', 740, 770)); add(aiGem(app, 'TI-30303', 740, 820));
    add(motorGem(app, 'M-3004', 586, 770));
    add(motorGem(app, 'P-3005', 560, 895)); add(motorGem(app, 'P-3006', 690, 905)); add(motorGem(app, 'P-3007', 820, 895));
    add(valveGem(app, 'UZV-30041', 640, 840, { vertical: true }));
    add(pidGem(app, 'FIC-30291', 910, 700)); add(controlValveGem(app, 'FIC-30291', 1000, 780, { label: 'FV-30291', pos: () => app.plant.pid('FIC-30291').out }));
    add(pidGem(app, 'PIC-30303', 910, 850));
    return {
      el: outer, gems,
      update: () => { oos.setAttribute('class', 'oos-mark' + (app.plant.dc('HS-30500').pv === 1 ? ' hidden' : '')); },
    };
  },
};


/* ============================================================ REACTOR COOLING (04.03 Reactor cooling system / Innovene S TMG) ============================================================
 * V-3002 surge tank → P-3004A/B (één pomp, één stand-by) → per reactor: koelerkant (E-3002A/B, regelklep TZV) + bypass (FZV) → mix → mantel → hot return.
 * Koelwaterzijde van E-3002 = constante stroom vanuit de koeltoren (voorlopig niet geregeld). E-3003 = opstartverwarmer (LS-stoom).
 */
export const reactorCooling: DisplayDef = {
  id: 'COOL', nav: 'RX COOLING', title: 'Reactor Cooling – surge tank V-3002, pumps P-3004A/B, coolers E-3002A/B', revisions: ['REV.3  29-11-26'], unit: 'R3001', units: ['R3001', 'R3002', 'COOLSYS'], level: 3, parent: 'REACT',
  build(app) {
    const W = 1440, H = 1000;
    const { outer, stage } = makeStage(W, H);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
    const gems: Gem[] = []; const add = adder(stage, gems);
    // ---- V-3002 ----
    const vx = 300, vy = 90, vw = 110, vh = 170, cx = vx + vw / 2;
    const lvX = cx - 5, lvW = 10; // smalle niveau-indicator
    const fill = s('rect', { x: lvX, y: vy + vh - 12, width: lvW, height: 0, class: 'tank-fill' });
    svg.append(
      lab(20, 28, 'Reactor coolant system – R-3001 / R-3002 share one circulation pump (P-3004A/B) and one cooler set (E-3002A/B)', 'glabel b'),
      s('rect', { x: vx, y: vy, width: vw, height: vh, rx: 40, class: 'vessel' }),
      s('rect', { x: lvX - 1, y: vy + 12, width: lvW + 2, height: vh - 24, class: 'lvl-track' }), fill,
      lab(cx, vy + vh + 18, 'V-3002 surge tank', 'glabel b', 'middle'),
      pipe(`M ${cx} 44 L ${cx} ${vy + 3}`), lab(cx - 28, 62, 'N2  0.5 barg', 'glabel dim', 'end'),
      s('polygon', { points: `${vx + vw + 4},${vy + 14} ${vx + vw + 30},${vy + 14} ${vx + vw + 17},${vy + 34}`, class: 'pipe-arrow' }), lab(vx + vw + 36, vy + 28, 'PSV-30221', 'glabel dim'),
      pipe(`M 20 ${vy + 110} L ${vx} ${vy + 110}`), lab(20, vy + 30, 'Polished water (DMW make-up)', 'glabel dim'),
      // tank → pomp-aanzuiging
      pipe(`M ${cx} ${vy + vh} L ${cx} 720`),
    );
    add(valveGem(app, 'XV-30220', 30, vy + 68, {})); add(controlValveGem(app, 'LIC-30221', 150, vy + 72, { label: 'LV-30220', pos: () => app.plant.pid('LIC-30221').out }));
    add(aiGem(app, 'FI-30220', 110, vy + 140));
    add(controlValveGem(app, 'PIC-30222', cx - 20, 42, { label: 'PV-30220B', pos: () => app.plant.pid('PIC-30222').out }));
    add(pidGem(app, 'PIC-30222', 20, 36)); add(pidGem(app, 'LIC-30221', 160, 36));
    add(aiGem(app, 'LI-30221', 20, 320)); add(aiGem(app, 'TI-30223', 140, 320));
    // ---- pompen P-3004A/B ----
    svg.append(
      pipe(`M ${cx} 540 L 380 540`), pipe(`M ${cx} 620 L 380 620`), pipe(`M 440 540 L 480 540 L 480 190`), pipe(`M 440 620 L 480 620 L 480 540`),
      lab(cx - 6, 520, 'suction (strainer)', 'glabel dim', 'end'), lab(560, 680, 'P-3004A/B discharge', 'glabel dim'),
    );
    add(motorGem(app, 'P-3004A', 380, 506)); add(motorGem(app, 'P-3004B', 380, 586));
    add(aiGem(app, 'PI-30224', 490, 635)); add(aiGem(app, 'PDI-30225', 190, 580));
    // ---- plaatkoelers E-3002A/B (hot zijde) en constant koelwater ----
    svg.append(
      pipe('M 480 190 L 600 190'), pipe('M 480 290 L 600 290'), pipe('M 720 190 L 780 190 L 780 350'), pipe('M 720 290 L 780 290'),
      ...[190, 290].flatMap((cy, i) => [
        s('rect', { x: 600, y: cy - 40, width: 120, height: 80, class: 'vessel' }),
        ...[0, 1, 2, 3, 4, 5, 6].map((j) => s('line', { x1: 616 + j * 16, y1: cy - 36, x2: 616 + j * 16, y2: cy + 36, class: 'plate' })),
        lab(726, cy + 28, `E-3002${i === 0 ? 'A' : 'B'}`, 'glabel b'),
      ]),
      pipe('M 660 120 L 660 150'), pipe('M 660 230 L 660 250'), pipe('M 660 330 L 660 360'),
      lab(600, 98, 'CWS – cooling tower (constant flow)', 'glabel b'), lab(668, 378, 'CWR', 'glabel b'),
    );
    add(aiGem(app, 'TI-30124', 830, 80)); add(aiGem(app, 'FI-30230', 830, 114));
    add(aiGem(app, 'TI-30125', 725, 366));
    add(aiGem(app, 'TI-30229', 490, 326)); add(aiGem(app, 'TI-30228', 790, 232));
    // ---- per reactor: koude lijn (TZV), bypass (FZV), mix, reactor + mantel ----
    const R = [
      { n: 1, nm: 'R-3001', cold: 190, byp: 400, vx: 960, tap: 300, rxY: 110, tzv: 'TZV-30227', fzv: 'FZV-30224', tic: 'TIC-30227', fic: 'FIC-30224', mas: 'TIC-30120', fi: 'FI-30224', ts: 'TI-30121', tr: 'TI-30122', kill: 'XV-30110', ox: 0, ti: [130, 133, 123, 126], px: 1240, py: 80 },
      { n: 2, nm: 'R-3002', cold: 350, byp: 470, vx: 1000, tap: 560, rxY: 430, tzv: 'TZV-30267', fzv: 'FZV-30264', tic: 'TIC-30267', fic: 'FIC-30264', mas: 'TIC-30160', fi: 'FI-30264', ts: 'TI-30161', tr: 'TI-30162', kill: 'XV-30150', ox: 0, ti: [170, 174, 163, 166], px: 1240, py: 440 },
    ];
    for (const r of R) {
      const rx = 1060, ry = r.rxY, rw = 130, rh = 230;
      const supplyY = r.tap, retY = ry + 40;
      svg.append(
        // koude lijn en bypass naar het mengpunt
        pipe(r.n === 1 ? `M 780 ${r.cold} L ${r.vx} ${r.cold} L ${r.vx} ${r.byp}` : `M 780 350 L ${r.vx} 350 L ${r.vx} ${r.tap}`),
        pipe(`M 480 ${r.byp} L ${r.vx} ${r.byp}`),
        pipe(`M ${r.vx} ${supplyY} L ${rx} ${supplyY}`),
        // reactor met dubbele mantel
        loopReactor(app, rx, ry, rw, rh, r.nm, `REACT${r.n}`),
        s('rect', { x: rx, y: ry + 55, width: 20, height: 130, class: 'jacket' }), s('rect', { x: rx + rw - 20, y: ry + 55, width: 20, height: 130, class: 'jacket' }),
        // hot return: bovenaan de mantel naar de hot header (terug naar V-3002 / pomp)
        pipe(`M ${rx + rw} ${retY} L 1215 ${retY} L 1215 720`),
        lab(rx + rw + 6, retY - 6, 'hot', 'glabel dim'),
        lab(rx - 6, r.tap - 8, 'supply', 'glabel dim', 'end'),
      );
      add(controlValveGem(app, r.tic, r.n === 1 ? 860 : 850, r.cold - 40, { label: r.tzv, pos: () => app.plant.pid(r.tic).out }));
      add(controlValveGem(app, r.fic, 560, r.byp - 40, { label: r.fzv, pos: () => Math.max(0, app.plant.pid(r.fic).out - app.plant.pid(r.tic).out) }));
      add(valveGem(app, r.kill, rx + 4, ry - 56, {}));
      svg.append(
        // CO-kill-gasaansluiting: header (OSBL) → XV → bovenkant reactor
        pipe(`M 1000 ${ry - 46} L ${rx + 4} ${ry - 46}`), pipe(`M ${rx + 48} ${ry - 46} L ${rx + rw / 2} ${ry - 46} L ${rx + rw / 2} ${ry + 6}`),
        lab(962, ry - 50, 'CO kill gas ◄', 'glabel dim'),
        navLink(app, rx, ry + rh + 18, `${r.nm} detail ►`, `REACT${r.n}`));
      add(pidGem(app, r.mas, r.px, r.py)); add(pidGem(app, r.tic, r.px, r.py + 105)); add(pidGem(app, r.fic, r.px, r.py + 210));
    }
    // ---- hot header terug naar V-3002 / pomp ----
    svg.append(pipe(`M 1215 720 L ${cx} 720`), lab(560, 712, 'Hot coolant return (R-3001 + R-3002 jackets) → V-3002 / P-3004A/B', 'glabel dim'));
    // temperaturen per reactor onder de hot header
    R.forEach((r, i) => {
      const x0 = 420 + i * 440;
      svg.append(lab(x0, 752, `${r.nm} jacket`, 'glabel b'));
      add(aiGem(app, r.fi, x0, 762)); add(aiGem(app, r.ts, x0 + 110, 762)); add(aiGem(app, r.tr, x0 + 220, 762));
    });
    // ---- E-3003 opstartverwarmer (LS-stoom) ----
    svg.append(
      pipe('M 480 590 L 560 590'), s('rect', { x: 560, y: 570, width: 150, height: 40, rx: 18, class: 'vessel' }), pipe('M 710 590 L 760 590'),
      lab(635, 632, 'E-3003 start-up heater', 'glabel b', 'middle'), lab(765, 595, '→ supply of both jackets (start-up only)', 'glabel dim'),
      pipe('M 635 520 L 635 570'), lab(660, 548, 'LS steam (I-3006-O closes on high temp)', 'glabel dim'),
    );
    add(valveGem(app, 'XV-30221', 615, 524, { vertical: true }));
    stage.prepend(svg);
    // ---- trend ----
    const paths = ['TI-30130', 'TI-30170', 'TI-30121', 'TI-30161', 'LI-30221'].flatMap((m) => penPaths(app, m));
    const chart = new TrendChart(app, paths, { axes: true, height: 150, span: 900 });
    const tr = h('div', { class: 'rx-trend' }, h('div', { class: 'trend-title' }, 'Reactor temperatures, jacket supply temperatures and surge tank level'), chart.el);
    tr.style.cssText = 'position:absolute;left:20px;top:820px;width:1400px;';
    stage.append(tr);
    return {
      el: outer, gems,
      update: () => {
        chart.draw();
        const lv = Math.max(0, Math.min(100, app.cat.cool.process.level)); const hh = ((vh - 24) * lv) / 100;
        fill.setAttribute('height', String(hh)); fill.setAttribute('y', String(vy + vh - 12 - hh));
      },
      dispose: () => chart.dispose(),
    };
  },
};

/* ============================================================ REACTOR DETAIL ============================================================ */
const detail = (n: 1 | 2): DisplayDef => {
  const c = RX[n - 1];
  const t = c.tags;
  return {
    id: `REACT${n}`, nav: `R-300${n}`, title: `Reactor R-300${n}`, revisions: ['REV.1  27-11-26'], unit: n === 1 ? 'R3001' : 'R3002', level: 3, parent: 'REACT',
    build(app) {
      const W = 1440, H = 860;
      const { outer, stage } = makeStage(W, H);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
      const gems: Gem[] = []; const add = adder(stage, gems);
      const coll = 300;
      svg.append(lab(20, 18, `R-300${n} feeds`, 'glabel b'));
      feedRow(app, add, svg, 20, 30, t.hsr, 'HSR', coll, 'FV-HSR');
      feedRow(app, add, svg, 20, 110, t.c2, 'C2= (ethylene)', coll, 'FV-C2=');
      feedRow(app, add, svg, 20, 190, t.lsr, 'LSR', coll, 'FV-LSR');
      feedRow(app, add, svg, 20, 270, t.h2a, 'H2 hi range (chain length control)', coll, 'FV-H2A');
      feedRow(app, add, svg, 20, 350, t.h2b, 'H2 lo range', coll, 'FV-H2B');
      svg.append(pipe(`M ${coll} 88 L ${coll} 500 L 520 500`),
        navLink(app, 10, 448, 'Catalyst ◄ from catalyst feed', 'CAT'), pipe('M 0 475 L 520 475'),
        navLink(app, 10, 548, 'Co-catalyst ◄ from co-catalyst system', 'COCAT'), pipe('M 0 575 L 400 575 L 400 530 L 520 530'));
      add(valveGem(app, t.cat, 330, 444)); add(pidGem(app, t.cocat, 20, 590)); add(aiGem(app, t.cocat === 'FIC-30080' ? 'FT-30080' : 'FT-30081', 180, 600));
      // reactor (lus) met koelmantels
      svg.append(
        s('rect', { x: 520, y: 200, width: 330, height: 380, rx: 60, class: 'rx-outer' }), s('rect', { x: 548, y: 228, width: 274, height: 324, rx: 40, class: 'rx-inner' }),
        s('rect', { x: 520, y: 290, width: 28, height: 200, class: 'jacket' }), s('rect', { x: 822, y: 290, width: 28, height: 200, class: 'jacket' }),
        lab(685, 395, `R-300${n}`, 'glabel b', 'middle'), lab(685, 415, 'loop reactor', 'glabel dim', 'middle'),
        lab(685, 435, 'cooling jackets left / right', 'glabel dim', 'middle'),
        pipe('M 850 220 L 1000 220 L 1000 120 L 1180 120'), navLink(app, 1190, 124, n === 1 ? '► to Intermediate Treatment' : '► to Degassing', n === 1 ? 'REACT' : 'REACT'),
        pipe('M 685 580 L 685 640'),
      );
      add(motorGem(app, t.pump, 640, 590));
      add(valveGem(app, n === 1 ? 'UZV-30313' : 'UZV-30314', 960, 190, { vertical: true }));
      add(valveGem(app, n === 1 ? 'UZV-30131' : 'UZV-30171', 850, 640, { vertical: true }));
      svg.append(pipe('M 685 640 L 876 640'), lab(920, 670, 'Rx drain', 'glabel dim'));
      t.ti.forEach((tag, i) => add(aiGem(app, tag, 880, 260 + i * 46)));
      svg.append(lab(1050, 322, `${t.tic} is master of the jacket supply TIC (cascade, see Reactor cooling)`, 'glabel dim'));
      svg.append(pipe('M 685 60 L 685 118'), pipe('M 685 162 L 685 200'), lab(700, 78, 'CO kill gas ◄ header (emergency kill)', 'glabel dim'));
      add(valveGem(app, n === 1 ? 'XV-30110' : 'XV-30150', 663, 118, { vertical: true }));
      add(pidGem(app, t.tic, 1050, 410)); add(pidGem(app, t.pic, 1050, 490));
      add(pidGem(app, n === 1 ? 'DIC-30131' : 'DIC-30161', 1050, 570));
      add(aiGem(app, n === 1 ? 'DI-30131' : 'DI-30161', 880, 410)); add(aiGem(app, n === 1 ? 'PI-30341' : 'PI-30342', 880, 456)); add(aiGem(app, n === 1 ? 'FI-30341' : 'FI-30342', 880, 502));
      add(aiGem(app, t.prod, 1250, 200));
      svg.append(lab(1250, 262, 'Product properties', 'glabel b'), navLink(app, 880, 580, 'Reactor cooling system ►', 'COOL'));
      ['MI pred', 'MI lab', 'Dens pred', 'Dens lab'].forEach((l, i) => { svg.append(lab(1250, 292 + i * 50, l, 'glabel dim')); add(aiGem(app, t.qi[i], 1250, 296 + i * 50)); });
      // trend onderaan
      const paths = [...t.ti.slice(0, 1), t.pic, t.hsr, t.c2].flatMap((m) => penPaths(app, m));
      const chart = new TrendChart(app, paths, { axes: true, height: 170, span: 600 });
      const tr = h('div', { class: 'rx-trend' }, h('div', { class: 'trend-title' }, `R-300${n} – temperature, pressure and feed flows`), chart.el);
      tr.style.cssText = 'position:absolute;left:330px;top:670px;width:1090px;';
      stage.append(tr);
      stage.prepend(svg);
      return { el: outer, gems, update: () => chart.draw(), dispose: () => chart.dispose() };
    },
  };
};
export const reactor1Display = detail(1);
export const reactor2Display = detail(2);
