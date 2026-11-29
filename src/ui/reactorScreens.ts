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
      const W = 1440, H = 960;
      const { outer, stage } = makeStage(W, H);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
      const gems: import('./gems').Gem[] = [];
      const k = flowKit(app, svg, stage, gems);
      const add = k.add;
      const L = 540, T0 = 200, RW = 330, RH = 380, R = L + RW, B = T0 + RH, mx = L + RW / 2;
      svg.append(
        s('rect', { x: L, y: T0, width: RW, height: RH, rx: 60, class: 'rx-outer' }), s('rect', { x: L + 28, y: T0 + 28, width: RW - 56, height: RH - 56, rx: 40, class: 'rx-inner' }),
        s('rect', { x: L, y: T0 + 90, width: 28, height: 200, class: 'jacket' }), s('rect', { x: R - 28, y: T0 + 90, width: 28, height: 200, class: 'jacket' }),
        lab(mx, T0 + 195, `R-300${n}`, 'glabel b', 'middle'), lab(mx, T0 + 215, 'loop reactor', 'glabel dim', 'middle'),
        lab(L + 36, T0 + 70, 'cooling jacket', 'glabel dim'),
      );
      // ---- voeding: totaal van de feed header, katalysator, co-katalysator ----
      k.connector(24, 340, 'Feed header (all feeds)', `RXF${n}`);
      k.line('hc', [60, 348, L, 348], [], { arr: true });
      k.connector(24, 440, 'From catalyst feed', 'CAT');
      k.line('cat', [60, 448, L, 448], [{ tag: t.cat, x: 300, y: 448 }], { arr: true });
      k.connector(24, 540, 'From co-catalyst system', 'COCAT');
      k.line('cat', [60, 548, L, 548], [], { arr: true });
      add(aiGem(app, t.cocat === 'FIC-30080' ? 'FT-30080' : 'FT-30081', 150, 560));
      // ---- koelmantel ----
      k.connector(24, 640, 'Coolant supply from cooling system', 'COOL');
      k.line('pw', [60, 648, L + 14, 648, L + 14, T0 + 290], [], { arr: true });
      k.line('pw', [R - 14, T0 + 90, R - 14, T0 + 50, 1020, T0 + 50], [], { arr: true });
      k.connector(1030, T0 + 42, 'Coolant return to cooling system', 'COOL');
      add(aiGem(app, n === 1 ? 'TI-30121' : 'TI-30161', 150, 660)); add(aiGem(app, n === 1 ? 'TI-30122' : 'TI-30162', 1040, T0 + 38));
      // ---- circulatiepomp onderaan de lus, drain eronder ----
      k.pump(t.pump, mx, B);
      k.line('hc', [mx, B + 18, mx, B + 80, 960, B + 80], [{ tag: n === 1 ? 'UZV-30131' : 'UZV-30171', x: 800, y: B + 80 }], { arr: true });
      svg.append(lab(970, B + 85, 'Rx drain', 'glabel dim'));
      // ---- productuitgang ----
      k.line('hc', [R, T0 + 20, 1000, T0 + 20, 1000, 90, 1180, 90], [{ tag: n === 1 ? 'UZV-30313' : 'UZV-30314', x: 1000, y: 150 }], { arr: true });
      k.connector(1190, 82, n === 1 ? 'To Intermediate Treatment' : 'To Degassing', n === 1 ? 'INTERM' : 'DEGAS');
      // ---- CO kill gas ----
      k.connector(mx - 17, 20, 'CO kill gas header', undefined, 'r');
      k.line('gas', [mx, 36, mx, T0], [{ tag: n === 1 ? 'XV-30110' : 'XV-30150', x: mx, y: 120 }], { arr: true });
      // ---- instrumenten en regelaars ----
      t.ti.forEach((tag, i) => add(aiGem(app, tag, 880, 300 + i * 46)));
      add(aiGem(app, n === 1 ? 'DI-30131' : 'DI-30161', 880, 490)); add(aiGem(app, n === 1 ? 'PI-30341' : 'PI-30342', 880, 536)); add(aiGem(app, n === 1 ? 'FI-30341' : 'FI-30342', 880, 582));
      add(pidGem(app, t.tic, 1040, 330)); add(pidGem(app, t.pic, 1040, 410)); add(pidGem(app, n === 1 ? 'DIC-30131' : 'DIC-30161', 1040, 490));
      svg.append(lab(1040, 322, `${t.tic}: master of jacket supply TIC`, 'glabel dim'));
      add(aiGem(app, t.prod, 1250, 200));
      svg.append(lab(1250, 262, 'Product properties', 'glabel b'));
      ['MI pred', 'MI lab', 'Dens pred', 'Dens lab'].forEach((l, i) => { svg.append(lab(1250, 292 + i * 50, l, 'glabel dim')); add(aiGem(app, t.qi[i], 1250, 296 + i * 50)); });
      k.legend(); k.badge(3);
      const paths = [...t.ti.slice(0, 1), t.pic, t.hsr, t.c2].flatMap((m) => penPaths(app, m));
      const chart = new TrendChart(app, paths, { axes: true, height: 150, span: 600 });
      const tr = h('div', { class: 'rx-trend' }, h('div', { class: 'trend-title' }, `R-300${n} – temperature, pressure and feed flows`), chart.el);
      tr.style.cssText = 'position:absolute;left:330px;top:740px;width:1090px;';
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
    const W = 1500, H = 800;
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
    const oos = s('text', { x: 40, y: 840, class: 'oos-mark' }, 'OOS');
    svg.append(
      s('rect', { x: 540, y: 250, width: 140, height: 240, rx: 30, class: 'vessel' }), lab(560, 300, 'V-3004', 'glabel b'),
      s('path', { d: 'M 610 235 L 610 395 M 580 395 L 640 395 M 580 380 L 640 380', stroke: '#1b2a4a', 'stroke-width': 3, fill: 'none' }), oos,
      lab(20, 30, 'Intermediate treatment: reactor R-3001 slurry is treated in V-3004 before it is fed to R-3002', 'glabel b'),
    );
    add(selectorGem(app, 'HS-30500', 20, 50, ['In service', 'OOS']));
    // slurry van R-3001 → UZV-30231 → V-3004
    k.connector(20, 152, 'From R-3001', 'REACT1', 'r');
    k.line('hc', [54, 160, 610, 160, 610, 250], [{ tag: 'UZV-30231', x: 300, y: 160 }], { arr: true });
    // wasstromen
    k.line('sol', [54, 270, 540, 270], [{ tag: 'FIC-30284', cv: 'FIC-30284', l: 'FCV-30284', x: 300, y: 270 }], { arr: true }); k.connector(20, 262, 'Wash / diluent', undefined, 'r');
    k.line('cat', [54, 370, 540, 370], [{ tag: 'FIC-30286', cv: 'FIC-30286', l: 'FCV-30286', x: 300, y: 370 }], { arr: true }); k.connector(20, 362, 'Additive', undefined, 'r');
    add(pidGem(app, 'FIC-30284', 100, 190)); add(pidGem(app, 'FIC-30286', 100, 400));
    // roerwerk
    add(motorGem(app, 'M-3004', 720, 250));
    // ontlasting naar fakkel (PIC-30303)
    k.line('gas', [660, 250, 660, 190, 900, 190], [{ tag: 'PIC-30303', cv: 'PIC-30303', l: 'PCV-30303', x: 780, y: 190 }], { arr: true }); k.connector(906, 182, 'To flare', 'FLARE');
    add(pidGem(app, 'PIC-30303', 800, 80)); add(aiGem(app, 'TI-30303', 900, 250));
    add(pidGem(app, 'LIC-30282', 760, 340)); add(aiGem(app, 'QI-30260', 760, 420));
    // bodem: UZV-30041 → pompen P-3005/6/7 parallel → FIC-30291 → R-3002
    k.line('hc', [610, 490, 610, 800], [{ tag: 'UZV-30041', x: 610, y: 530 }]);
    const rows = [{ y: 580, p: 'P-3005' }, { y: 690, p: 'P-3006' }, { y: 800, p: 'P-3007' }];
    for (const r of rows) {
      k.line('hc', [610, r.y, 760 - 17, r.y]); k.pump(r.p, 760, r.y);
      k.line('hc', [760 + 17, r.y, 900, r.y]);
    }
    k.line('hc', [900, 580, 900, 800]);
    k.line('hc', [900, 690, 1250, 690], [{ tag: 'FIC-30291', cv: 'FIC-30291', l: 'FCV-30291', x: 1060, y: 690 }], { arr: true });
    k.connector(1256, 682, 'To R-3002', 'REACT2'); add(pidGem(app, 'FIC-30291', 1000, 590));
    k.legend(); k.badge(2);
    stage.prepend(svg);
    return { el: outer, gems, update: () => { oos.setAttribute('class', 'oos-mark' + (app.plant.dc('HS-30500').pv === 1 ? ' hidden' : '')); } };
  },
};
