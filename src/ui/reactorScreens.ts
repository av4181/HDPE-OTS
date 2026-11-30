import type { DisplayDef } from './displays';
import { aiGem, motorGem, pidGem, selectorGem } from './gems';
import { flowKit } from './flowDraw';
import { loopReactor, RX } from './reactorDisplays';
import { h, makeStage, s } from './dom';
import { penPaths, TrendChart } from './trend';

const lab = (x: number, y: number, t: string, cls = 'glabel', anchor = 'start'): SVGElement => s('text', { x, y, class: cls, 'text-anchor': anchor }, t);

/** L2: Reactor feed header – alle toekomende voedingsstromen (HSR, C2=, LSR, H2 hi/lo, katalysator, co-katalysator) naar één reactor. */
const feedHeader = (n: 1 | 2): DisplayDef => {
  const c = RX[n - 1], t = c.tags;
  return {
    id: `RXF${n}`, nav: `R-300${n} FEED`, title: `Reactor R-300${n} Feed Header – all incoming feed streams`, revisions: ['REV.1  29-11-26'], unit: n === 1 ? 'R3001' : 'R3002', level: 2, parent: 'REACT',
    build(app) {
      const W = 1440, H = 860;
      const { outer, stage } = makeStage(W, H);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
      const gems: import('./gems').Gem[] = [];
      const k = flowKit(app, svg, stage, gems);
      const COL = 860, rx = 980, ry = 280, rw = 150, rh = 250;
      const rows: [string, string, string, 'sol' | 'gas' | 'hc', string, string][] = [
        [t.hsr, 'HSR – heavy solvent recycle', 'LPSEP', 'sol', 'FCV-HSR', 'From LP Separation'],
        [t.c2, 'C2= (ethylene)', '', 'gas', 'FCV-C2=', 'From OSBL'],
        [t.lsr, 'LSR – light solvent recycle', 'LPSEP', 'sol', 'FCV-LSR', 'From LP Separation'],
        [t.h2a, 'H2 – high range (chain length)', '', 'gas', 'FCV-H2A', 'From OSBL H2'],
        [t.h2b, 'H2 – low range', '', 'gas', 'FCV-H2B', 'From OSBL H2'],
      ];
      svg.append(lab(20, 34, `R-300${n} – feed header: every stream passes its flow control valve before it joins the header`, 'glabel b'));
      rows.forEach(([tag, name, to, med, vl, src], i) => {
        const y = 120 + i * 85;
        k.connector(24, y - 8, src, to || undefined, 'r');
        k.line(med, [60, y, COL, y], [{ tag, cv: tag, l: `${vl}${n === 1 ? '' : ''}`, x: 600, y }], { arr: false });
        svg.append(lab(700, y - 10, name, 'glabel dim'));
        k.add(pidGem(app, tag, 190, y - 60 + 4));
      });
      // verzamelleiding en reactor
      k.line('hc', [COL, 120, COL, 120 + 4 * 85, COL, 480, rx, 480], [], { arr: true });
      svg.append(lab(COL + 8, 110, 'Feed header', 'glabel b'));
      svg.append(loopReactor(app, rx, ry, rw, rh, `R-300${n}`, `REACT${n}`));
      // katalysator en co-katalysator rechtstreeks naar de reactor
      svg.append(lab(24, 580, 'Catalyst slurry / Cr catalyst', 'glabel dim'), lab(24, 690, 'Co-catalyst (TEA / TEB)', 'glabel dim'));
      k.connector(24, 600, 'From catalyst feed', 'CAT');
      k.line('cat', [60, 608, rx + 40, 608, rx + 40, ry + rh], [{ tag: t.cat, x: 500, y: 608 }], { arr: true });
      k.connector(24, 710, 'From co-catalyst system', 'COCAT');
      k.line('cat', [60, 718, rx + 100, 718, rx + 100, ry + rh], [{ tag: t.cocat, cv: t.cocat, l: n === 1 ? 'FCV-30080' : 'FCV-30081', x: 600, y: 718 }], { arr: true });
      k.add(pidGem(app, t.cocat, 190, 636)); k.add(aiGem(app, t.cocat === 'FIC-30080' ? 'FT-30080' : 'FT-30081', 400, 660));
      // CO-kill
      k.connector(rx + 60, 120, 'CO kill gas header', undefined, 'r', true);
      k.line('gas', [rx + rw / 2, 150, rx + rw / 2, ry], [{ tag: n === 1 ? 'XV-30110' : 'XV-30150', x: rx + rw / 2, y: 205 }], { arr: true });
      // product-uitgang
      k.line('hc', [rx + rw, ry + 40, 1270, ry + 40], [], { arr: true });
      k.connector(1280, ry + 32, n === 1 ? 'To Intermediate Treatment' : 'To Degassing', n === 1 ? 'INTERM' : 'DEGAS');
      for (const [i, tg] of ['TI-' + (n === 1 ? '30130' : '30170'), 'DI-' + (n === 1 ? '30131' : '30161')].entries()) k.add(aiGem(app, tg, 1180, ry + 70 + i * 46));
      k.legend(); k.badge(2);
      stage.prepend(svg);
      return { el: outer, gems, update: () => undefined };
    },
  };
};
export const rxFeed1Display = feedHeader(1);
export const rxFeed2Display = feedHeader(2);

/** L3: Reactor R-300n detail – lusreactor met circulatiepomp, koelmantels, katalysator-/co-katalysatorinjectie, kill gas, product- en drainleiding. */
const detail = (n: 1 | 2): DisplayDef => {
  const c = RX[n - 1], t = c.tags;
  return {
    id: `REACT${n}`, nav: `R-300${n}`, title: `Reactor R-300${n} – detail`, revisions: ['REV.2  29-11-26'], unit: n === 1 ? 'R3001' : 'R3002', level: 3, parent: 'REACT',
    build(app) {
      const W = 1440, H = 1100;
      const { outer, stage } = makeStage(W, H);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
      const gems: import('./gems').Gem[] = [];
      const k = flowKit(app, svg, stage, gems);
      const add = k.add;
      // ---- reactor: vier gescheiden benen (L1 omhoog, L2 omlaag, L3 omhoog, L4 omlaag) ----
      const LX = [380, 560, 740, 920], YT = 170, YE = 520, YB = 640, PW = 40;
      const D = `M${LX[0]} ${YB} L${LX[0]} ${YT} L${LX[1]} ${YT} L${LX[1]} ${YE} L${LX[2]} ${YE} L${LX[2]} ${YT} L${LX[3]} ${YT} L${LX[3]} ${YB} L${LX[0]} ${YB}`;
      const stroke = (w: number, col: string): SVGElement => s('path', { d: D, style: `fill:none;stroke:${col};stroke-width:${w}px;stroke-linejoin:round;stroke-linecap:butt` });
      // koelmantels (rond de benen, y 250-440)
      svg.append(stroke(PW + 4, '#5d7390'), stroke(PW, '#b6c7d8'));
      LX.forEach((x) => svg.append(s('rect', { x: x - 38, y: 250, width: 76, height: 190, rx: 4, class: 'jacket', style: 'fill-opacity:.8' })));
      LX.forEach((x, i) => svg.append(lab(x, YT - 40, `Leg ${i + 1}`, 'glabel b', 'middle')));
      svg.append(lab(470, YT + 70, 'top elbow 1', 'glabel dim', 'middle'), lab(830, YT + 70, 'top elbow 2', 'glabel dim', 'middle'),
        lab(650, YE - 22, 'bottom elbow', 'glabel dim', 'middle'), lab(650, 345, `R-300${n}`, 'glabel b', 'middle'), lab(650, 365, 'loop reactor', 'glabel dim', 'middle'),
        lab(LX[0] - 38, 244, 'cooling jacket', 'glabel dim'));
      // ---- voeding links: kill gas, feed header, katalysator, co-katalysator ----
      k.connector(24, 196, 'CO kill gas header', undefined, 'r');
      k.line('gas', [60, 204, LX[0] - PW / 2, 204], [{ tag: n === 1 ? 'XV-30110' : 'XV-30150', x: 200, y: 204 }], { arr: true });
      k.connector(24, 456, 'Feed header (all feeds)', `RXF${n}`);
      k.line('hc', [60, 464, LX[0] - PW / 2, 464], [], { arr: true });
      k.connector(24, 526, 'From catalyst feed', 'CAT');
      k.line('cat', [60, 534, LX[0] - PW / 2, 534], [{ tag: t.cat, x: 220, y: 534 }], { arr: true });
      k.connector(24, 596, 'From co-catalyst system', 'COCAT');
      k.line('cat', [60, 604, LX[0] - PW / 2, 604], [], { arr: true });
      add(aiGem(app, t.cocat === 'FIC-30080' ? 'FT-30080' : 'FT-30081', 100, 616));
      // ---- koelwater: toevoer onder, serieschakeling L1->L2 en L4->L3, retour via het midden naar boven ----
      k.connector(24, 772, 'Coolant supply from cooling system', 'COOL');
      k.line('pw', [60, 780, 450, 780, 450, 430, LX[0] + 38, 430], [], { arr: true });
      k.line('pw', [450, 780, 1040, 780, 1040, 430, LX[3] - 38 + 76, 430], [], { arr: true });
      k.line('pw', [LX[0] + 38, 270, LX[1] - 38, 270], [], { arr: true });
      k.line('pw', [LX[3] - 38, 270, LX[2] + 38, 270], [], { arr: true });
      k.line('pw', [LX[1] + 38, 430, 650, 430, 650, 60, 1180, 60], [], { arr: true });
      k.line('pw', [LX[2] - 38, 430, 650, 430], [], { arr: false });
      k.connector(1190, 52, 'Coolant return to cooling system', 'COOL');
      add(aiGem(app, n === 1 ? 'TI-30121' : 'TI-30161', 100, 792)); add(aiGem(app, n === 1 ? 'TI-30122' : 'TI-30162', 1000, 68));
      // ---- circulatiepomp in de retourleiding onder, drain naar rechts ----
      k.pump(t.pump, 650, YB);
      k.line('hc', [760, YB + 34, 760, 720, 1180, 720], [{ tag: n === 1 ? 'UZV-30131' : 'UZV-30171', x: 860, y: 720 }], { arr: true });
      k.connector(1190, 712, 'Rx drain', undefined);
      // ---- productuitgang op de top van been 4 ----
      k.line('hc', [LX[3] + PW / 2, 330, 1180, 330], [{ tag: n === 1 ? 'UZV-30313' : 'UZV-30314', x: 1070, y: 330 }], { arr: true });
      k.connector(1190, 322, n === 1 ? 'To Intermediate Treatment' : 'To Degassing', n === 1 ? 'INTERM' : 'DEGAS');
      // ---- temperaturen op hun fysieke plaats ----
      const ti4 = n === 1 ? 'TI-30126' : 'TI-30166';
      add(aiGem(app, t.ti[0], 415, 96)); add(aiGem(app, t.ti[1], 775, 96));
      add(aiGem(app, t.ti[2], 595, YE + 46)); add(aiGem(app, ti4, 960, YB + 14));
      // ---- regelaars en overige instrumenten rechts ----
      add(pidGem(app, t.tic, 1100, 400)); add(pidGem(app, t.pic, 1100, 490)); add(pidGem(app, n === 1 ? 'DIC-30131' : 'DIC-30161', 1100, 580));
      svg.append(lab(1100, 392, 'TIC master of jacket supply', 'glabel dim'));
      add(aiGem(app, n === 1 ? 'DI-30131' : 'DI-30161', 1290, 704)); add(aiGem(app, n === 1 ? 'PI-30341' : 'PI-30342', 1290, 748)); add(aiGem(app, n === 1 ? 'FI-30341' : 'FI-30342', 1290, 792));
      add(aiGem(app, t.prod, 1290, 410));
      svg.append(lab(1290, 400, 'Product properties', 'glabel b'));
      ['MI pred', 'MI lab', 'Dens pred', 'Dens lab'].forEach((l, i) => { svg.append(lab(1290, 478 + i * 50, l, 'glabel dim')); add(aiGem(app, t.qi[i], 1290, 482 + i * 50)); });
      k.legend(); k.badge(3);
      const paths = [...t.ti.slice(0, 1), t.pic, t.hsr, t.c2].flatMap((m) => penPaths(app, m));
      const chart = new TrendChart(app, paths, { axes: true, height: 150, span: 600 });
      const tr = h('div', { class: 'rx-trend' }, h('div', { class: 'trend-title' }, `R-300${n} – temperature, pressure and feed flows`), chart.el);
      tr.style.cssText = 'position:absolute;left:330px;top:850px;width:1090px;';
      stage.append(tr);
      stage.prepend(svg);
      return { el: outer, gems, update: () => chart.draw(), dispose: () => chart.dispose() };
    },
  };
};
export const reactor1Display = detail(1);
export const reactor2Display = detail(2);

/** L2: Reactors R-3001 / R-3002 in serie met intermediate treatment ertussen. Voedingen en koeling zijn doorverwijzingen naar hun eigen L2-scherm. */
export const reactorOverview: DisplayDef = {
  id: 'REACT', nav: 'REACTORS', title: 'Reactors R-3001 / R-3002', revisions: ['REV.2  29-11-26'], unit: 'R3001', units: ['R3001', 'R3002', 'INTERM', 'COOLSYS'], level: 2, parent: 'OVERVIEW',
  build(app) {
    const W = 1500, H = 880;
    const { outer, stage } = makeStage(W, H);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
    const gems: import('./gems').Gem[] = [];
    const k = flowKit(app, svg, stage, gems);
    const add = k.add;
    const ry = 190, rw = 200, rh = 260;
    const RXS = [{ c: RX[0], x: 250 }, { c: RX[1], x: 950 }];
    svg.append(lab(20, 30, 'Reactors in series – feeds, catalyst, co-catalyst and cooling are shown on their own L2 displays', 'glabel b'));
    for (const { c, x } of RXS) {
      const t = c.tags, n = c.n;
      svg.append(loopReactor(app, x, ry, rw, rh, `R-300${n}`, `REACT${n}`),
        s('rect', { x, y: ry + 60, width: 20, height: 140, class: 'jacket' }), s('rect', { x: x + rw - 20, y: ry + 60, width: 20, height: 140, class: 'jacket' }));
      // voeding onderaan: feed header, katalysator, co-katalysator
      k.line('hc', [x + 25, 560, x + 25, ry + rh], [], { arr: true }); k.connector(x + 8, 566, 'Feed', `RXF${n}`, 'r', false);
      k.line('cat', [x + 60, 620, x + 60, ry + rh], [{ tag: t.cat, x: x + 60, y: 545 }], { arr: true }); k.connector(x + 43, 626, 'Catalyst', 'CAT', 'r', false);
      k.line('cat', [x + 175, 560, x + 175, ry + rh], [{ tag: t.cocat, cv: t.cocat, l: n === 1 ? 'FCV-30080' : 'FCV-30081', x: x + 175, y: 545 }], { arr: true }); k.connector(x + 158, 566, 'Co-catalyst', 'COCAT', 'r', false);
      add(pidGem(app, t.cocat, x + 260, 515));
      // CO-kill
      k.line('gas', [x + rw / 2, 90, x + rw / 2, ry], [{ tag: n === 1 ? 'XV-30110' : 'XV-30150', x: x + rw / 2, y: 140 }], { arr: true }); k.connector(x + rw / 2 - 17, 62, 'CO kill gas', undefined, 'r');
      // koeling
      k.line('pw', [x + 10, 100, x + 10, ry + 70], [], { arr: true }); k.line('pw', [x + rw - 10, ry + 70, x + rw - 10, 100], [], { arr: true });
      svg.append(lab(x - 60, 94, 'Coolant', 'glabel dim')); k.connector(x - 52, 100, 'Reactor cooling', 'COOL', 'r', false);
      // circulatiepomp onderaan de lus
      k.pump(t.pump, x + rw / 2, ry + rh);
      // meetwaarden
      const left = n === 1;
      t.ti.forEach((tag, i) => add(aiGem(app, tag, left ? x + rw + 22 : x - 105, 290 + i * 46)));
      add(aiGem(app, n === 1 ? 'DI-30131' : 'DI-30161', left ? x + rw + 22 : x - 105, 430));
      add(pidGem(app, t.tic, left ? 70 : x + rw + 30, 230)); add(pidGem(app, t.pic, left ? 70 : x + rw + 30, 320)); add(aiGem(app, t.prod, left ? 70 : x + rw + 30, 420));
    }
    // verbindingen R-3001 → intermediate treatment → R-3002 → hydrocyclonen
    k.line('hc', [450, 235, 600, 235], [], { arr: true }); k.connector(610, 227, 'To Intermediate Treatment', 'INTERM');
    k.connector(760, 262, 'From Intermediate Treatment', 'INTERM', 'r'); k.line('hc', [794, 270, 950, 270], [], { arr: true });
    k.line('hc', [1150, 235, 1310, 235], [], { arr: true }); k.connector(1320, 227, 'To Hydrocyclones', 'SLURRY', 'r');
    // dump tank V-3014: ontvangt de reactor-drains (UZV-30131 / UZV-30171)
    svg.append(s('path', { d: 'M 690 640 L 810 640 L 810 730 L 765 780 L 735 780 L 690 730 Z', class: 'vessel' }), lab(830, 700, 'V-3014 Dump tank', 'glabel b'));
    k.line('hc', [395, 450, 395, 700, 690, 700], [{ tag: 'UZV-30131', x: 395, y: 660 }], { arr: true });
    k.line('hc', [1095, 450, 1095, 700, 810, 700], [{ tag: 'UZV-30171', x: 1095, y: 660 }], { arr: true });
    k.line('hc', [750, 780, 750, 840], [], { arr: true }); k.connector(716, 846, 'HPF', undefined, 'r');
    k.legend(); k.badge(2);
    stage.prepend(svg);
    return { el: outer, gems, update: () => undefined };
  },
};

/** L2: Intermediate treatment – V-3004 met roerwerk, wasstromen, pompen P-3005/6/7 naar de tweede reactor. */
export const intermDisplay: DisplayDef = {
  id: 'INTERM', nav: 'INTERMEDIATE', title: 'Intermediate Treatment System – V-3004 between R-3001 and R-3002', revisions: ['REV.1  29-11-26'], unit: 'INTERM', level: 2, parent: 'REACT',
  build(app) {
    const W = 1380, H = 930;
    const { outer, stage } = makeStage(W, H);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
    const gems: import('./gems').Gem[] = [];
    const k = flowKit(app, svg, stage, gems);
    const add = k.add;
    const oos = s('text', { x: 40, y: 880, class: 'oos-mark' }, 'OOS');
    const lab2 = (x: number, y: number, t: string, c = 'glabel b'): SVGElement => lab(x, y, t, c);
    svg.append(
      // V-3004 + roerwerk
      s('rect', { x: 540, y: 250, width: 140, height: 240, rx: 30, class: 'vessel' }), lab2(560, 300, 'V-3004'),
      s('path', { d: 'M 610 235 L 610 395 M 580 395 L 640 395 M 580 380 L 640 380', stroke: '#1b2a4a', 'stroke-width': 3, fill: 'none' }), oos,
      // S-3005 hydrocycloon
      s('path', { d: 'M 215 90 L 275 90 L 275 120 L 255 165 L 235 165 L 215 120 Z', class: 'vessel' }), lab2(285, 110, 'S-3005'),
      // T-3001 scrubber (bimodal) + E-3005 condensor
      s('rect', { x: 930, y: 130, width: 60, height: 230, rx: 10, class: 'vessel' }), lab2(1000, 250, 'T-3001'),
      ...[170, 210, 250, 290].map((y) => s('line', { x1: 930, y1: y, x2: 990, y2: y, class: 'plate' })),
      s('rect', { x: 1030, y: 110, width: 30, height: 40, class: 'vessel' }), lab2(1020, 178, 'E-3005'),
      // S-3004 flash slurry sampler
      s('rect', { x: 910, y: 610, width: 60, height: 50, rx: 8, class: 'vessel' }), lab2(980, 640, 'S-3004'),
      // dubbele pompen P-3006 → P-3007 (in serie)
      lab(20, 22, 'Intermediate treatment (bimodal): V-3004 → R-3002', 'glabel b'),
    );
    { const nl = s('text', { x: 1000, y: 385, class: 'glabel navlink', 'text-anchor': 'middle' }, 'T-3001 analysis & detail ►'); nl.addEventListener('click', () => app.showDisplay('T3001')); svg.append(nl); }
    add(selectorGem(app, 'HS-30500', 1160, 680, ['In service', 'OOS']));
    // hydrocycloon S-3005: slurry van R-3001 → S-3005; overloop via pomp P-3005 terug naar R-3001; onderloop naar V-3004
    k.connector(20, 102, 'From R-3001', 'REACT1', 'r');
    k.line('hc', [54, 110, 215, 110], [{ tag: 'XV-30511', x: 170, y: 110 }], { arr: true });
    k.line('sol', [245, 90, 245, 50, 383, 50]); k.pump('P-3005', 400, 50);
    k.line('sol', [417, 50, 700, 50], [{ tag: 'FIC-30310', cv: 'FIC-30310', l: 'FCV-30310', x: 560, y: 50 }], { arr: true });
    k.connector(706, 42, 'Recycle to R-3001', 'REACT1'); add(pidGem(app, 'FIC-30310', 610, 70));
    k.line('hc', [245, 165, 245, 200], [{ tag: 'PIC-30311', cv: 'PIC-30311', l: 'PCV-30311', x: 245, y: 182 }]); add(pidGem(app, 'PIC-30311', 310, 112));
    // directe slurry van R-3001 → UZV-30231 → V-3004 (V3004IN)
    k.connector(20, 192, 'From R-3001', 'REACT1', 'r');
    k.line('hc', [54, 200, 610, 200, 610, 250], [{ tag: 'UZV-30231', x: 520, y: 200 }], { arr: true });
    // HSR-wasstroom (V3004HSR) en additief
    k.line('sol', [54, 270, 540, 270], [{ tag: 'FIC-30284', cv: 'FIC-30284', l: 'FCV-30284', x: 300, y: 270 }], { arr: true }); k.connector(20, 262, 'HSR from P-5001A/B (PFD 302)', undefined, 'r');
    k.line('cat', [54, 370, 540, 370], [{ tag: 'FIC-30286', cv: 'FIC-30286', l: 'FCV-30286', x: 300, y: 370 }], { arr: true }); k.connector(20, 362, 'Additive', undefined, 'r');
    add(pidGem(app, 'FIC-30284', 90, 290)); add(pidGem(app, 'FIC-30286', 90, 400));
    // S-3004 flash slurry sampler (PFD 305): aftakking uit V-3004 + kill gas (CO)
    k.line('hc', [680, 480, 940, 480, 940, 610], [], { arr: true });
    k.line('gas', [1060, 545, 940, 545], [], { arr: true }); k.connector(1066, 537, 'Kill gas (CO bottles)', 'KILL', 'l');
    // roerwerk M-3004
    add(motorGem(app, 'M-3004', 720, 250));
    // V-3004 jacket: VLS
    k.line('ste', [54, 440, 540, 440], [], { arr: true }); k.connector(20, 432, 'VLS (jacket)', undefined, 'r');
    // damp van V-3004 → scrubber T-3001 → E-3005 → PC → E-5010 (PFD 502)
    k.line('gas', [660, 250, 660, 190, 930, 190]);
    k.line('gas', [960, 130, 960, 90, 1045, 90, 1045, 110]);
    k.line('gas', [1060, 130, 1250, 130], [{ tag: 'PIC-30303', cv: 'PIC-30303', l: 'PCV-30303', x: 1150, y: 130 }], { arr: true }); k.connector(1256, 122, 'To E-5010 (PFD 502)', 'LPSRC'); add(pidGem(app, 'PIC-30303', 1190, 40));
    add(aiGem(app, 'TI-30303', 900, 400)); add(pidGem(app, 'LIC-30282', 760, 340)); add(aiGem(app, 'QI-30260', 760, 420));
    // bodem: UZV-30041 → P-3006 → P-3007 (in serie) → FIC-30291 → R-3002
    k.line('hc', [610, 490, 610, 800, 743, 800], [{ tag: 'UZV-30041', x: 610, y: 530 }]);
    k.pump('P-3006', 760, 800);
    k.line('hc', [777, 800, 843, 800]); k.pump('P-3007', 860, 800);
    k.line('hc', [877, 800, 1250, 800], [{ tag: 'FIC-30291', cv: 'FIC-30291', l: 'FCV-30291', x: 1060, y: 800 }], { arr: true });
    k.line('hc', [940, 800, 940, 660], [], { arr: true });
    k.connector(1256, 792, 'To R-3002', 'REACT2'); add(pidGem(app, 'FIC-30291', 1000, 700));
    k.legend(); k.badge(2);
    stage.prepend(svg);
    return { el: outer, gems, update: () => { oos.setAttribute('class', 'oos-mark' + (app.plant.dc('HS-30500').pv === 1 ? ' hidden' : '')); } };
  },
};
