import { h, makeStage, s } from './dom';
import { aiGem, controlValveGem, motorGem, pidGem, selectorGem, valveGem, type Gem } from './gems';
import type { DisplayDef } from './displays';
import type { Item, Sketch } from '../scenarios/sketch';

const K = 1.5;
const k = (n: number): number => Math.round(n * K * 10) / 10;
const pipeEl = (pts: number[], th?: boolean, dash?: boolean): SVGElement => {
  const d = pts.map((v, i) => (i % 2 === 0 ? (i === 0 ? 'M ' : 'L ') : '') + k(v) + (i % 2 === 0 ? ' ' : ' ')).join('').trim();
  const g = s('g', { class: `pipe${th ? ' thick' : ''}${dash ? ' dashed' : ''}` }, s('path', { d, class: 'pipe-out' }), s('path', { d, class: 'pipe-in' }));
  return g;
};
const txt = (x: number, y: number, t: string, cls = 'glabel', anchor = 'start'): SVGElement => s('text', { x: k(x), y: k(y), class: cls, 'text-anchor': anchor }, t);

function shape(it: Item, sw = 1400): SVGElement[] {
  switch (it.t) {
    case 'pipe': return [pipeEl(it.p, it.th, it.dash)];
    case 'port': {
      const w = 34, hh = 16, x = k(it.x), y = k(it.y);
      const tip = it.d === 'r' ? `${x + w},${y + hh / 2} ${x + w - 8},${y} ${x + w - 8},${y + hh}` : `${x},${y + hh / 2} ${x + 8},${y} ${x + 8},${y + hh}`;
      const right = it.x > sw / 2;
      return [s('rect', { x, y, width: w, height: hh, class: 'port' }), s('polygon', { points: tip, class: 'port-tip' }),
        s('text', { x: right ? x + w : x, y: y - 4, class: 'glabel dim', 'text-anchor': right ? 'end' : 'start' }, it.l)];
    }
    case 'ves': {
      const x = k(it.x), y = k(it.y), w = k(it.w), hh = k(it.h);
      const tx = x + w / 2, ty = it.s === 'drum' || it.s === 'box' || it.s === 'tank' || it.s === 'col' ? y + hh / 2 + 4 : y + hh * 0.35;
      let body: SVGElement[];
      if (it.s === 'cone') body = [s('path', { d: `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + hh * 0.45} L ${x + w / 2 + 6} ${y + hh} L ${x + w / 2 - 6} ${y + hh} L ${x} ${y + hh * 0.45} Z`, class: 'vessel' })];
      else if (it.s === 'hop') body = [s('path', { d: `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + hh * 0.5} L ${x + w / 2 + 5} ${y + hh} L ${x + w / 2 - 5} ${y + hh} L ${x} ${y + hh * 0.5} Z`, class: 'vessel' })];
      else if (it.s === 'drum') body = [s('rect', { x, y, width: w, height: hh, rx: Math.min(hh / 2, 40), class: 'vessel' })];
      else if (it.s === 'box') body = [s('rect', { x, y, width: w, height: hh, class: 'vessel' })];
      else body = [s('rect', { x, y, width: w, height: hh, rx: Math.min(w / 2, 22), class: 'vessel' })];
      return [...body, s('text', { x: tx, y: ty, class: 'glabel b', 'text-anchor': 'middle' }, it.l)];
    }
    case 'hx': {
      const x = k(it.x), y = k(it.y);
      return [s('circle', { cx: x, cy: y, r: 15, class: 'vessel' }), s('path', { d: `M ${x - 10} ${y + 6} L ${x - 4} ${y - 6} L ${x + 4} ${y + 6} L ${x + 10} ${y - 6}`, class: 'hxz' }), ...(it.l ? [txt(it.x - 14, it.y + 30, it.l, 'glabel b')] : [])];
    }
    case 'pump': {
      const x = k(it.x), y = k(it.y);
      return [s('circle', { cx: x, cy: y, r: 13, class: 'vessel' }), s('path', { d: `M ${x} ${y - 13} L ${x + 14} ${y - 13} L ${x + 14} ${y - 4}`, class: 'pout2' }), ...(it.l ? [txt(it.x - 14, it.y + 28, it.l, 'glabel b')] : [])];
    }
    case 'comp': {
      const x = k(it.x), y = k(it.y);
      return [s('polygon', { points: `${x - 14},${y - 18} ${x + 14},${y - 9} ${x + 14},${y + 9} ${x - 14},${y + 18}`, class: 'vessel' }), ...(it.l ? [txt(it.x - 16, it.y + 32, it.l, 'glabel b')] : [])];
    }
    case 'xs': {
      const x = k(it.x), y = k(it.y);
      return [s('circle', { cx: x, cy: y, r: 11, class: 'vessel' }), s('path', { d: `M ${x - 7} ${y - 7} L ${x + 7} ${y + 7} M ${x + 7} ${y - 7} L ${x - 7} ${y + 7}`, class: 'hxz' }), ...(it.l ? [txt(it.x + 14, it.y + 4, it.l, 'glabel b')] : [])];
    }
    case 'txt': return [txt(it.x, it.y, it.l, it.c ?? 'glabel b')];
    case 'zone': return [s('rect', { x: k(it.x), y: k(it.y), width: k(it.w), height: k(it.h), class: 'zone2' }), ...(it.l ? [txt(it.x + 8, it.y + 16, it.l, 'glabel b')] : [])];
    default: return [];
  }
}

/** bouwt een DisplayDef uit een Sketch (leidingen/vaten onder, gems erboven) */
export function sketchDisplay(sk: Sketch, opts: { level?: 1 | 2 | 3 | 4; parent?: string; revisions?: string[]; extraUnits?: string[] } = {}): DisplayDef {
  return {
    id: sk.id, nav: sk.nav, title: sk.title, revisions: opts.revisions ?? ['REV.1  29-11-26'], unit: sk.unit, units: opts.extraUnits, level: opts.level ?? 2, parent: opts.parent ?? 'OVERVIEW',
    build(app) {
      const W = k(sk.w), H = k(sk.h);
      const { outer, stage } = makeStage(W, H);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
      const gems: Gem[] = [];
      const order: Item['t'][] = ['zone', 'pipe', 'ves', 'hx', 'pump', 'comp', 'xs', 'port', 'txt', 'g'];
      const grp = s('g', { transform: `translate(0,${-60 * K})` });
      for (const t of order) for (const it of sk.items) if (it.t === t) grp.append(...shape(it, sk.w));
      svg.append(grp);
      for (const it of sk.items) {
        if (it.t !== 'g') continue;
        const x = k(it.x), y = k(it.y - 60);
        let g: Gem;
        if (it.k === 'ai') g = aiGem(app, it.tag, x, y);
        else if (it.k === 'pid') g = pidGem(app, it.tag, x, y);
        else if (it.k === 'xv') g = valveGem(app, it.tag, x, y, { vertical: it.v });
        else if (it.k === 'mot') g = motorGem(app, it.tag, x, y);
        else if (it.k === 'sel') g = selectorGem(app, it.tag, x, y, ['Normal', 'Alt']);
        else g = controlValveGem(app, it.tag, x, y, { label: it.l, pos: () => app.plant.pid(it.ref!).out });
        gems.push(g); stage.append(g.el);
      }
      stage.prepend(svg);
      return { el: outer, gems, update: () => undefined };
    },
  };
}
void h;
