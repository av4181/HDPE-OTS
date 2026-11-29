import type { DisplayDef } from './displays';
import { aiGem, pidGem, selectorGem } from './gems';
import { flowKit } from './flowDraw';
import { makeStage, s } from './dom';

const lab = (x: number, y: number, t: string, cls = 'glabel', anchor = 'start'): SVGElement => s('text', { x, y, class: cls, 'text-anchor': anchor }, t);
const vessel = (x: number, y: number, w: number, ht: number): SVGElement => s('rect', { x, y, width: w, height: ht, rx: 14, class: 'vessel' });

/** L2: Co-catalyst injection – twee containers (TEA/TEB), voedingsvaten V-3015/16, pompen P-3010/P-3009 naar R-3001/R-3002. Alle kleppen staan op hun leiding. */
export const cocatDisplay: DisplayDef = {
  id: 'COCAT', nav: 'CO-CATALYST', title: 'Co-Catalyst Injection', revisions: ['REV.2  29-11-26'], unit: 'COCAT', level: 2, parent: 'OVERVIEW',
  build(app) {
    const W = 1440, H = 820;
    const { outer, stage } = makeStage(W, H);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
    const fill = (x: number, y: number, w: number) => s('rect', { x, y, width: w, height: 0, class: 'tank-fill' });
    const f15 = fill(296, 250, 8), f16 = fill(636, 250, 8);
    const gems: import('./gems').Gem[] = [];
    const k = flowKit(app, svg, stage, gems);
    const P1 = { x: 812, y: 533 }, P2 = { x: 812, y: 733 }; // pompmiddelpunten
    // vaten (onder de leidingen)
    svg.append(
      s('rect', { x: 75, y: 392, width: 130, height: 48, rx: 24, class: 'vessel' }), lab(140, 420, 'CoCat Container 1', 'glabel b', 'middle'),
      s('rect', { x: 435, y: 392, width: 130, height: 48, rx: 24, class: 'vessel' }), lab(500, 420, 'CoCat Container 2', 'glabel b', 'middle'),
      vessel(280, 250, 40, 62), f15, lab(330, 244, 'V-3015 Feed', 'glabel b'),
      vessel(620, 250, 40, 62), f16, lab(670, 244, 'V-3016 Feed', 'glabel b'),
      vessel(1000, 123, 40, 62), lab(1052, 160, 'V-3017 Vent Seal', 'glabel b'),
      lab(1140, 245, 'Sand pit (emergency burn pit)', 'glabel', 'middle'), s('path', { d: 'M 1110 171 L 1110 225 L 1170 225 L 1170 171', class: 'vessel', fill: 'none' }),
      s('rect', { x: 975, y: 273, width: 90, height: 46, rx: 22, class: 'vessel' }), lab(1020, 300, 'Waste CoCat', 'glabel b', 'middle'),
      lab(160, 80, 'Vent / N2 header', 'glabel dim'),
    );
    // N2 / vent-header en N2-tak per container en voedingsvat
    k.line('n2', [140, 95, 1020, 95, 1020, 123]);
    k.line('n2', [140, 95, 140, 392], [{ tag: 'UKSV-30334', x: 140, y: 140 }, { tag: 'UZV-30333', x: 140, y: 230 }]);
    k.line('n2', [500, 95, 500, 392], [{ tag: 'UKSV-30332', x: 500, y: 140 }, { tag: 'UZV-30331', x: 500, y: 230 }]);
    k.line('n2', [300, 95, 300, 250], [{ tag: 'UKSV-30351', x: 300, y: 150 }]);
    k.line('n2', [640, 95, 640, 250], [{ tag: 'UKSV-30341', x: 640, y: 150 }]);
    // overbrengen container → voedingsvat
    k.line('cat', [140, 297, 280, 297], [{ tag: 'UZV-30302', x: 210, y: 297 }], { arr: true });
    k.line('cat', [500, 297, 620, 297], [{ tag: 'UZV-30301', x: 560, y: 297 }], { arr: true });
    // voedingsvat → pomp → reactor
    k.line('cat', [300, 312, 300, P2.y, P2.x - 17], [{ tag: 'UZV-30312', x: 300, y: 430 }]);
    k.line('cat', [640, 312, 640, P1.y, P1.x - 17], [{ tag: 'UZV-30311', x: 640, y: 430 }]);
    k.line('cat', [P1.x + 17, P1.y, 1250, P1.y], [{ tag: 'FIC-30080', cv: 'FIC-30080', l: 'FCV-30080', x: 1120, y: P1.y }], { arr: true });
    k.line('cat', [P2.x + 17, P2.y, 1250, P2.y], [{ tag: 'FIC-30081', cv: 'FIC-30081', l: 'FCV-30081', x: 1120, y: P2.y }], { arr: true });
    // ontlucht/afvoer
    k.line('gas', [1040, 100, 1140, 100, 1140, 171]);
    k.line('cat', [1020, 185, 1020, 273]);
    k.pump('P-3010', P1.x, P1.y); k.pump('P-3009', P2.x, P2.y);
    k.connector(1262, 525, 'To R-3001 feed header', 'RXF1'); k.connector(1262, 725, 'To R-3002 feed header', 'RXF2');
    const add = k.add;
    add(pidGem(app, 'PIC-30386', 10, 4));
    add(aiGem(app, 'LI-30405', 330, 262)); add(aiGem(app, 'LI-30406', 670, 262));
    add(aiGem(app, 'WI-30382', 40, 455)); add(aiGem(app, 'WI-30381', 400, 455));
    add(selectorGem(app, 'HS-30411', 20, 510, ['TEB', 'TEA'])); add(selectorGem(app, 'HS-30412', 380, 510, ['TEB', 'TEA']));
    add(aiGem(app, 'WI-30383', 1075, 282));
    add(pidGem(app, 'FIC-30080', 960, 420)); add(aiGem(app, 'FT-30080', 960, 490)); add(aiGem(app, 'PI-30416', 1175, 552));
    add(pidGem(app, 'FIC-30081', 960, 620)); add(aiGem(app, 'FT-30081', 960, 690)); add(aiGem(app, 'PI-30415', 1175, 752));
    // PFD 304: mobiele mineraaloliepomp P-3011 (injectie op de co-katalysatorleidingen)
    svg.append(s('circle', { cx: 560, cy: 640, r: 16, class: 'vessel' }), lab(520, 680, 'P-3011 Mineral oil mobile pump', 'glabel b'), lab(520, 696, '(connection for mineral oil injection)', 'glabel dim'));
    k.legend(); k.badge(2);
    stage.prepend(svg);
    return {
      el: outer, gems,
      update: () => {
        const set = (r: SVGElement, base: number, hh: number, pct: number) => { const v = Math.max(0, Math.min(1, pct / 100)); r.setAttribute('y', String(base - hh * v)); r.setAttribute('height', String(hh * v)); };
        set(f15, 312, 62, app.plant.ai('LI-30405').pv); set(f16, 312, 62, app.plant.ai('LI-30406').pv);
      },
    };
  },
};
