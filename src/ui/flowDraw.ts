import type { App } from './app';
import { h, s } from './dom';
import { lineControlValveGem, lineValveGem, motorGem, type Gem } from './gems';
import { ln, type LineValve } from '../scenarios/flow';
import type { Medium } from '../scenarios/sketch';
import { MEDIA } from './sketchDisplay';

/** hulpmiddelen voor met de hand opgebouwde displays (pixelcoördinaten): leidingen met kleppen die exact op de lijn zitten */
export type DV = LineValve & { pos?: () => number };

export function flowKit(app: App, svg: SVGElement, stage: HTMLElement, gems: Gem[]) {
  const add = (g: Gem): void => { gems.push(g); stage.append(g.el); };
  const used = new Set<Medium>();
  /** leiding in kleur `c`; kleppen worden op het segment geplaatst (horizontaal op horizontaal, verticaal op verticaal) */
  const line = (c: Medium, pts: number[], valves: DV[] = [], o: { th?: boolean; dash?: boolean; arr?: boolean } = {}): void => {
    used.add(c);
    const items = ln(c, pts, valves, o);
    const d = pts.map((v, i) => (i % 2 === 0 ? (i === 0 ? 'M ' : 'L ') : '') + v + ' ').join('').trim();
    const g = s('g', { class: `pipe${o.th ? ' thick' : ''}${o.dash ? ' dashed' : ''} pc-${c}` }, s('path', { d, class: 'pipe-out' }));
    if (o.arr) {
      const n = pts.length, x2 = pts[n - 2], y2 = pts[n - 1], ux = Math.sign(x2 - pts[n - 4]), uy = Math.sign(y2 - pts[n - 3]), ax = x2 - ux * 9, ay = y2 - uy * 9;
      g.append(s('polygon', { points: `${x2},${y2} ${ax - uy * 6},${ay + ux * 6} ${ax + uy * 6},${ay - ux * 6}`, class: 'pipe-arrow' }));
    }
    svg.append(g);
    let vi = 0;
    for (const it of items) {
      if (it.t !== 'g') continue;
      const dv = valves[vi++];
      if (it.k === 'lc') add(lineControlValveGem(app, it.tag, it.x, it.y, !!it.v, it.l ?? it.tag, dv.pos ?? (() => app.plant.pid(it.tag).out)));
      else add(lineValveGem(app, it.tag, it.x, it.y, !!it.v));
    }
  };
  /** off-page connector (poort) met doorverwijzing naar een ander display */
  const connector = (x: number, y: number, label: string, to: string | undefined, dir: 'l' | 'r' = 'r', labelAbove = true): void => {
    const w = 34, hh = 16;
    const tip = dir === 'r' ? `${x + w},${y + hh / 2} ${x + w - 8},${y} ${x + w - 8},${y + hh}` : `${x},${y + hh / 2} ${x + 8},${y} ${x + 8},${y + hh}`;
    const g = s('g', { class: to ? 'port-g navlink' : 'port-g' }, s('rect', { x, y, width: w, height: hh, class: 'port' }), s('polygon', { points: tip, class: 'port-tip' }),
      s('text', { x: dir === 'r' ? x : x + w, y: labelAbove ? y - 4 : y + hh + 13, class: 'glabel dim', 'text-anchor': dir === 'r' ? 'start' : 'end' }, label));
    if (to) g.addEventListener('click', () => app.showDisplay(to));
    svg.append(g);
  };
  /** pomp met het middelpunt van de cirkel op (cx,cy) */
  const pump = (tag: string, cx: number, cy: number): void => add(motorGem(app, tag, cx - PUMP_DX, cy - PUMP_DY));
  /** kruising zonder verbinding: de horizontale leiding springt over de verticale */
  const hop = (x: number, y: number, hc: Medium, vc: Medium): void => {
    svg.append(s('circle', { cx: x, cy: y, r: 9, class: 'hop-bg' }),
      s('g', { class: `pipe pc-${vc}` }, s('path', { d: `M ${x} ${y - 10} L ${x} ${y + 10}`, class: 'pipe-out' })),
      s('g', { class: `pipe pc-${hc}` }, s('path', { d: `M ${x - 10} ${y} L ${x - 6} ${y} Q ${x} ${y - 13} ${x + 6} ${y} L ${x + 10} ${y}`, class: 'pipe-out' })));
  };
  const legend = (): void => {
    const used2 = [...used];
    if (!used2.length) return;
    stage.append(h('div', { class: 'media-legend' }, ...used2.map((m) => h('div', null, h('i', { style: `background:${MEDIA[m][0]}` }), MEDIA[m][1]))));
  };
  const badge = (lvl: 2 | 3): void => {
    stage.classList.add(`lvl${lvl}`);
    stage.append(h('div', { class: `lvl-badge lvl${lvl}` }, h('b', null, `L${lvl}`), lvl === 2 ? ' AREA OVERVIEW' : ' DETAIL'));
  };
  return { add, line, connector, pump, hop, legend, badge };
}
/** offset van het cirkelmiddelpunt in motorGem t.o.v. de linkerbovenhoek van het gem (gemeten) */
export const PUMP_DX = 22, PUMP_DY = 37;
