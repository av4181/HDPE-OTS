import type { DisplayDef } from './displays';
import { aiGem, pidGem } from './gems';
import { flowKit } from './flowDraw';
import { loopReactor, navLink } from './reactorDisplays';
import { h, makeStage, s } from './dom';
import { penPaths, TrendChart } from './trend';

const lab = (x: number, y: number, t: string, cls = 'glabel', anchor = 'start'): SVGElement => s('text', { x, y, class: cls, 'text-anchor': anchor }, t);

/**
 * L2: Reactor cooling system (04.03 / Innovene S TMG).
 * V-3002 surge tank → P-3004A/B → per reactor: koelerkant (E-3002A/B, regelklep TZV) + bypass (FZV) → mengpunt → mantel → hot return → V-3002.
 * Koelwaterzijde van E-3002 = constante stroom vanuit de koeltoren. E-3003 = opstartverwarmer (LS-stoom).
 */
export const reactorCooling: DisplayDef = {
  id: 'COOL', nav: 'RX COOLING', title: 'Reactor Cooling System – surge tank V-3002, pumps P-3004A/B, coolers E-3002A/B', revisions: ['REV.4  29-11-26'], unit: 'R3001', units: ['R3001', 'R3002', 'COOLSYS'], level: 2, parent: 'OVERVIEW',
  build(app) {
    const W = 1440, H = 1030;
    const { outer, stage } = makeStage(W, H);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
    const gems: import('./gems').Gem[] = [];
    const k = flowKit(app, svg, stage, gems);
    const add = k.add;
    const vx = 300, vy = 90, vw = 110, vh = 170, cx = vx + vw / 2;
    const fill = s('rect', { x: cx - 5, y: vy + vh - 12, width: 10, height: 0, class: 'tank-fill' });
    // ---- vaten en apparaten (onder de leidingen) ----
    svg.append(
      lab(20, 28, 'Reactor coolant system – R-3001 / R-3002 share one circulation pump (P-3004A/B) and one cooler set (E-3002A/B)', 'glabel b'),
      s('rect', { x: vx, y: vy, width: vw, height: vh, rx: 40, class: 'vessel' }), s('rect', { x: cx - 6, y: vy + 12, width: 12, height: vh - 24, class: 'lvl-track' }), fill,
      lab(cx + 62, vy + vh + 4, 'V-3002 surge tank', 'glabel b'),
      lab(cx + 60, 112, 'N2  0.5 barg', 'glabel dim'),
      s('polygon', { points: `${vx + vw + 4},${vy + 14} ${vx + vw + 30},${vy + 14} ${vx + vw + 17},${vy + 34}`, class: 'pipe-arrow' }), lab(vx + vw + 36, vy + 28, 'PSV-30221', 'glabel dim'),
      lab(20, 150, 'Polished water (DMW make-up)', 'glabel dim'),
      ...[190, 290].flatMap((cy, i) => [
        s('rect', { x: 600, y: cy - 40, width: 120, height: 80, class: 'vessel' }),
        ...[0, 1, 2, 3, 4, 5, 6].map((j) => s('line', { x1: 616 + j * 16, y1: cy - 36, x2: 616 + j * 16, y2: cy + 36, class: 'plate' })),
        lab(726, cy + 28, `E-3002${i === 0 ? 'A' : 'B'}`, 'glabel b'),
      ]),
      lab(600, 90, 'CWS – cooling tower (constant flow)', 'glabel b'), lab(668, 378, 'CWR', 'glabel b'),
      s('rect', { x: 560, y: 570, width: 150, height: 40, rx: 18, class: 'vessel' }), lab(635, 632, 'E-3003 start-up heater', 'glabel b', 'middle'), lab(500, 566, 'LS steam', 'glabel dim'),
    );
    // ---- stikstof, make-up ----
    k.line('n2', [cx, 44, cx, vy + 3], [{ tag: 'PIC-30222', cv: 'PIC-30222', l: 'PV-30220B', f: 0.5 }]);
    k.line('pw', [20, 200, vx, 200], [{ tag: 'XV-30220', x: 90, y: 200 }, { tag: 'LIC-30221', cv: 'LIC-30221', l: 'LV-30220', x: 210, y: 200 }], { arr: true });
    // ---- pompen: aanzuiging en discharge ----
    const pa = { x: 405, y: 540 }, pb = { x: 405, y: 650 };
    k.line('pw', [cx, vy + vh, cx, pb.y, pb.x - 17], [], {});
    k.line('pw', [cx, pa.y, pa.x - 17, pa.y]);
    k.line('pw', [pb.x + 17, pb.y, 480, pb.y, 480, 190], [], { arr: true });
    k.line('pw', [pa.x + 17, pa.y, 480, pa.y]);
    k.pump('P-3004A', pa.x, pa.y); k.pump('P-3004B', pb.x, pb.y);
    // ---- plaatkoelers E-3002A/B ----
    k.line('pw', [480, 190, 600, 190]); k.line('pw', [480, 290, 600, 290]);
    k.line('pw', [720, 190, 780, 190, 780, 350]); k.line('pw', [720, 290, 780, 290]);
    k.line('pw', [660, 100, 660, 150]); k.line('pw', [660, 230, 660, 250]); k.line('pw', [660, 330, 660, 360], [], { arr: true });
    // ---- per reactor ----
    const R = [
      { n: 1, nm: 'R-3001', ry: 110, tap: 280, col: 960, byp: 400, coldY: 190, tzv: 'TZV-30227', fzv: 'FZV-30224', tic: 'TIC-30227', fic: 'FIC-30224', mas: 'TIC-30120', fi: 'FI-30224', ts: 'TI-30121', tr: 'TI-30122', kill: 'XV-30110', px: 1240, py: 80 },
      { n: 2, nm: 'R-3002', ry: 430, tap: 560, col: 1000, byp: 470, coldY: 350, tzv: 'TZV-30267', fzv: 'FZV-30264', tic: 'TIC-30267', fic: 'FIC-30264', mas: 'TIC-30160', fi: 'FI-30264', ts: 'TI-30161', tr: 'TI-30162', kill: 'XV-30150', px: 1240, py: 440 },
    ];
    const rx = 1060, rw = 130, rh = 230;
    for (const r of R) {
      svg.append(loopReactor(app, rx, r.ry, rw, rh, r.nm, `REACT${r.n}`),
        s('rect', { x: rx, y: r.ry + 55, width: 20, height: 130, class: 'jacket' }), s('rect', { x: rx + rw - 20, y: r.ry + 55, width: 20, height: 130, class: 'jacket' }));
    }
    for (const r of R) {
      const cold = r.n === 1 ? [780, r.coldY, r.col, r.coldY, r.col, r.tap] : [780, r.coldY, r.col, r.coldY, r.col, r.tap];
      k.line('pw', cold, [{ tag: r.tic, cv: r.tic, l: r.tzv, x: r.n === 1 ? 870 : 890, y: r.coldY }]);
      k.line('pw', r.n === 1 ? [480, r.byp, r.col, r.byp, r.col, r.tap] : [480, r.byp, r.col, r.byp],
        [{ tag: r.fic, cv: r.fic, l: r.fzv, x: 620, y: r.byp, pos: () => Math.max(0, app.plant.pid(r.fic).out - app.plant.pid(r.tic).out) }]);
      k.line('pw', [r.col, r.tap, rx, r.tap], [], { arr: true });
      // CO-kill-gas: header (OSBL) → XV → bovenkant reactor
      const ky = r.ry - 46;
      k.line('gas', [1030, ky, rx + rw / 2, ky, rx + rw / 2, r.ry + 6], [{ tag: r.kill, x: rx + rw / 2, y: ky + 26 }], { arr: true });
      svg.append(lab(1030, ky - 6, 'CO kill gas ◄', 'glabel dim'), navLink(app, rx, r.ry + rh + 18, `${r.nm} detail ►`, `REACT${r.n}`));
      add(pidGem(app, r.mas, r.px, r.py)); add(pidGem(app, r.tic, r.px, r.py + 105)); add(pidGem(app, r.fic, r.px, r.py + 210));
    }
    k.hop(960, 350, 'pw', 'pw');
    // ---- hot return: mantel → hot header → V-3002 ----
    k.line('pw', [rx + rw, 150, 1215, 150, 1215, 720, 200, 720, 200, 230, vx, 230], [], { arr: true });
    k.line('pw', [rx + rw, 470, 1215, 470]);
    svg.append(lab(1000, 712, 'Hot coolant return (R-3001 + R-3002 jackets) → V-3002', 'glabel dim', 'end'));
    // ---- E-3003 opstartverwarmer ----
    k.line('ste', [635, 500, 635, 570], [{ tag: 'XV-30221', x: 635, y: 535 }]);
    k.line('pw', [480, 590, 560, 590]); k.line('pw', [710, 590, 780, 590, 780, 350], [], { arr: true });
    k.hop(780, 400, 'pw', 'pw'); k.hop(780, 470, 'pw', 'pw');
    svg.append(lab(790, 585, '→ supply of both jackets (start-up only)', 'glabel dim'));
    // ---- instrumenten ----
    add(aiGem(app, 'FI-30220', 30, 232)); add(aiGem(app, 'LI-30221', 20, 300)); add(aiGem(app, 'TI-30223', 20, 340));
    add(pidGem(app, 'PIC-30222', 20, 36)); add(pidGem(app, 'LIC-30221', 175, 36));
    add(aiGem(app, 'PI-30224', 500, 665)); add(aiGem(app, 'PDI-30225', 220, 700));
    add(aiGem(app, 'TI-30124', 830, 80)); add(aiGem(app, 'FI-30230', 830, 114)); add(aiGem(app, 'TI-30125', 725, 366));
    add(aiGem(app, 'TI-30229', 490, 150)); add(aiGem(app, 'TI-30228', 790, 232));
    R.forEach((r, i) => {
      const x0 = 420 + i * 440;
      svg.append(lab(x0, 752, `${r.nm} jacket`, 'glabel b'));
      add(aiGem(app, r.fi, x0, 762)); add(aiGem(app, r.ts, x0 + 130, 762)); add(aiGem(app, r.tr, x0 + 260, 762));
    });
    k.legend(); k.badge(2);
    stage.prepend(svg);
    const paths = ['TI-30130', 'TI-30170', 'TI-30121', 'TI-30161', 'LI-30221'].flatMap((m) => penPaths(app, m));
    const chart = new TrendChart(app, paths, { axes: true, height: 150, span: 900 });
    const tr = h('div', { class: 'rx-trend' }, h('div', { class: 'trend-title' }, 'Reactor temperatures, jacket supply temperatures and surge tank level'), chart.el);
    tr.style.cssText = 'position:absolute;left:20px;top:830px;width:1400px;';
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
