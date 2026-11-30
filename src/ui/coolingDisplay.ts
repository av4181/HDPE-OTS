import type { DisplayDef } from './displays';
import { aiGem, pidGem } from './gems';
import { flowKit } from './flowDraw';
import { h, makeStage, s } from './dom';
import { penPaths, TrendChart } from './trend';

const lab = (x: number, y: number, t: string, cls = 'glabel', anchor = 'start'): SVGElement => s('text', { x, y, class: cls, 'text-anchor': anchor }, t);

/**
 * L2: Reactor cooling system (04.03 / Innovene S TMG).
 * V-3002 surge tank → P-3004A/B → per reactor: koelerkant (E-3002, regelklep TZV) + bypass (FZV) → mengpunt → mantel → hot return → V-3002.
 * Koelwaterzijde van E-3002 = constante stroom vanuit de koeltoren. E-3003 = opstartverwarmer (LS-stoom).
 */
export const reactorCooling: DisplayDef = {
  id: 'COOL', nav: 'RX COOLING', title: 'Reactor Cooling System – surge tank V-3002, pumps P-3004A/B, cooler E-3002', revisions: ['REV.4  29-11-26'], unit: 'R3001', units: ['R3001', 'R3002', 'COOLSYS'], level: 2, parent: 'OVERVIEW',
  build(app) {
    const W = 1500, H = 960;
    const { outer, stage } = makeStage(W, H);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
    const gems: import('./gems').Gem[] = [];
    const k = flowKit(app, svg, stage, gems);
    const add = k.add;
    const vx = 330, vy = 110, vw = 110, vh = 230, cx = vx + vw / 2;
    const fill = s('rect', { x: cx - 5, y: vy + vh - 12, width: 10, height: 0, class: 'tank-fill' });
    // Principe: inkomende stromen van links (hete retour van de mantels, make-up), uitgaande stromen naar rechts (koude toevoer naar de mantels).
    svg.append(
      lab(20, 28, 'Reactor coolant system – R-3001 / R-3002 share one circulation pump (P-3004A/B) and one reactor coolant cooler (E-3002)', 'glabel b'),
      s('rect', { x: vx, y: vy, width: vw, height: vh, rx: 40, class: 'vessel' }), s('rect', { x: cx - 6, y: vy + 12, width: 12, height: vh - 24, class: 'lvl-track' }), fill,
      lab(vx + vw + 12, vy + vh - 6, 'V-3002 surge tank', 'glabel b'),
      lab(cx - 12, 70, 'N2  0.5 barg', 'glabel dim', 'end'),
      s('polygon', { points: `${vx + vw + 4},${vy + 14} ${vx + vw + 30},${vy + 14} ${vx + vw + 17},${vy + 34}`, class: 'pipe-arrow' }), lab(vx + vw + 36, vy + 28, 'PSV-30221', 'glabel dim'),
      s('rect', { x: 700, y: 130, width: 120, height: 170, class: 'vessel' }),
      ...[0, 1, 2, 3, 4, 5, 6].map((j) => s('line', { x1: 716 + j * 16, y1: 134, x2: 716 + j * 16, y2: 296, class: 'plate' })),
      lab(830, 292, 'E-3002', 'glabel b'),
      lab(770, 84, 'CWS', 'glabel b'), lab(745, 336, 'CWR', 'glabel b', 'end'),
      s('rect', { x: 700, y: 522, width: 150, height: 36, rx: 16, class: 'vessel' }), lab(700, 514, 'E-3003 start-up heater', 'glabel b'),
    );
    // ---- inkomend van links: hete retour R-3001 / R-3002, make-up water; stikstofdeken ----
    k.connector(24, 112, 'Hot return from R-3001 jackets', 'REACT1', 'r', true);
    // PFD 303: de hete retour komt in de aanzuigleiding; V-3002 hangt als T-stuk (in beide richtingen) aan diezelfde leiding
    k.line('pw', [60, 120, 170, 120, 170, 215], [], {});
    k.line('pw', [170, 215, 170, 400, cx, 400], [], { arr: true });
    k.connector(24, 232, 'Hot return from R-3002 jackets', 'REACT2', 'r', true);
    k.line('pw', [60, 240, 170, 240, 170, 215], [], {});
    k.hop(170, 330, 'pw', 'pw');
    k.connector(24, 322, 'DMW make-up', undefined, 'r', true);
    k.line('pw', [60, 330, vx, 330], [{ tag: 'XV-30220', x: 130, y: 330 }, { tag: 'LIC-30221', cv: 'LIC-30221', l: 'LV-30220', x: 250, y: 330 }], { arr: true });
    k.line('n2', [cx, 52, cx, vy + 3], [{ tag: 'PIC-30222', cv: 'PIC-30222', l: 'PV-30220B', f: 0.5 }]);
    // ---- pompen P-3004A/B: aanzuiging uit V-3002, persleiding (x=620) ----
    const pa = { x: 520, y: 450 }, pb = { x: 520, y: 560 };
    k.line('pw', [cx, vy + vh, cx, pb.y, pb.x - 17], [], {});
    k.line('pw', [cx, pa.y, pa.x - 17, pa.y]);
    k.line('pw', [pb.x + 17, pb.y, 620, pb.y, 620, 170, 700, 170], [], { arr: true });
    k.line('pw', [pa.x + 17, pa.y, 620, pa.y]);
    k.pump('P-3004A', pa.x, pa.y); k.pump('P-3004B', pb.x, pb.y);
    // ---- E-3002: koelwater CWS/CWR; koude kant naar de reactortakken ----
    k.line('pw', [760, 90, 760, 130], [], { arr: false }); k.line('pw', [760, 300, 760, 330], [], { arr: true });
    k.line('pw', [820, 170, 900, 170, 900, 420]);
    // ---- per reactor: koude tak (TZV via E-3002) + bypass (FZV) -> mengpunt -> toevoer naar de mantels (naar rechts) ----
    const R = [
      { n: 1, nm: 'R-3001', yb: 200, yy: 380, tzv: 'TZV-30227', fzv: 'FZV-30224', tic: 'TIC-30227', fic: 'FIC-30224', mas: 'TIC-30120', fi: 'FI-30224', ts: 'TI-30121', tr: 'TI-30122', gy: 30 },
      { n: 2, nm: 'R-3002', yb: 420, yy: 470, tzv: 'TZV-30267', fzv: 'FZV-30264', tic: 'TIC-30267', fic: 'FIC-30264', mas: 'TIC-30160', fi: 'FI-30264', ts: 'TI-30161', tr: 'TI-30162', gy: 340 },
    ];
    for (const r of R) {
      k.line('pw', [900, r.yb, 1060, r.yb], [{ tag: r.tic, cv: r.tic, l: r.tzv, x: 980, y: r.yb }]);
      k.line('pw', [620, r.yy, 1060, r.yy, 1060, r.yb], [{ tag: r.fic, cv: r.fic, l: r.fzv, x: 680, y: r.yy, pos: () => Math.max(0, app.plant.pid(r.fic).out - app.plant.pid(r.tic).out) }]);
      k.line('pw', [1060, r.yb, 1160, r.yb], [], { arr: true });
      k.connector(1160, r.yb - 8, `Cold coolant to ${r.nm} jackets`, `REACT${r.n}`, 'r', true);
      add(aiGem(app, r.fi, 1180, r.yb + 16)); add(aiGem(app, r.ts, 1180, r.yb + 56));
      add(pidGem(app, r.mas, 1350, r.gy)); add(pidGem(app, r.tic, 1350, r.gy + 105)); add(pidGem(app, r.fic, 1350, r.gy + 210));
    }
    k.hop(900, 380, 'pw', 'pw');
    // ---- E-3003 opstartverwarmer: tak op de persleiding, uitlaat naar beide toevoerleidingen ----
    k.line('pw', [620, 540, 700, 540]);
    k.line('pw', [850, 540, 1110, 540, 1110, 200], [], { arr: true });
    k.line('ste', [775, 650, 775, 558], [{ tag: 'XV-30221', x: 775, y: 610 }]);
    svg.append(lab(790, 646, 'LS steam', 'glabel dim'), lab(880, 534, 'start-up supply of both jackets', 'glabel dim'));
    // ---- instrumenten ----
    add(aiGem(app, 'FI-30220', 20, 346)); add(aiGem(app, 'LI-30221', 20, 420)); add(aiGem(app, 'TI-30223', 20, 466));
    add(pidGem(app, 'PIC-30222', 190, 140)); add(pidGem(app, 'LIC-30221', 190, 425));
    add(aiGem(app, 'PI-30224', 540, 595)); add(aiGem(app, 'PDI-30225', 405, 600));
    add(aiGem(app, 'TI-30124', 630, 52)); add(aiGem(app, 'FI-30230', 630, 98)); add(aiGem(app, 'TI-30125', 830, 318));
    add(aiGem(app, 'TI-30229', 490, 150)); add(aiGem(app, 'TI-30228', 830, 100));
    add(aiGem(app, 'TI-30122', 20, 128)); add(aiGem(app, 'TI-30162', 20, 248));
    k.legend(); k.badge(2);
    stage.prepend(svg);
    const paths = ['TI-30130', 'TI-30170', 'TI-30121', 'TI-30161', 'LI-30221'].flatMap((m) => penPaths(app, m));
    const chart = new TrendChart(app, paths, { axes: true, height: 150, span: 900 });
    const tr = h('div', { class: 'rx-trend' }, h('div', { class: 'trend-title' }, 'Reactor temperatures, jacket supply temperatures and surge tank level'), chart.el);
    tr.style.cssText = 'position:absolute;left:20px;top:700px;width:1400px;';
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
