import type { App } from './app';
import { s } from './dom';

/** klikbare doorverwijzing naar een ander display (off-page connector) */
export function navLink(app: App, x: number, y: number, text: string, target: string, anchor = 'start'): SVGElement {
  const el = s('text', { x, y, class: 'glabel navlink', 'text-anchor': anchor }, text);
  el.addEventListener('click', () => app.showDisplay(target));
  return el;
}
/** reactor als lus (loop reactor) met klik-naar-detail */
export function loopReactor(app: App, x: number, y: number, w: number, ht: number, name: string, target: string, hint = true): SVGElement {
  const g = s('g', { class: 'navlink rx-loop' },
    s('rect', { x, y, width: w, height: ht, rx: 38, class: 'rx-outer' }),
    s('rect', { x: x + 22, y: y + 22, width: w - 44, height: ht - 44, rx: 22, class: 'rx-inner' }),
    s('text', { x: x + w / 2, y: y + ht / 2, class: 'glabel b', 'text-anchor': 'middle' }, name));
  if (hint) g.append(s('text', { x: x + w / 2, y: y + ht / 2 + 18, class: 'glabel dim', 'text-anchor': 'middle' }, 'click for detail'));
  g.addEventListener('click', () => app.showDisplay(target));
  return g;
}

export interface RxCfg { n: 1 | 2; x0: number; tags: { hsr: string; c2: string; lsr: string; h2a: string; h2b: string; ti: string[]; tic: string; pic: string; cat: string; cocat: string; pump: string; prod: string; qi: string[] } }
export const RX: RxCfg[] = [
  { n: 1, x0: 20, tags: { hsr: 'FIC-30101', c2: 'FIC-30102', lsr: 'FIC-30103', h2a: 'FIC-30104', h2b: 'FIC-30108', ti: ['TI-30130', 'TI-30133', 'TI-30123'], tic: 'TIC-30120', pic: 'PIC-30138', cat: 'XV-30061', cocat: 'FIC-30080', pump: 'P-3001', prod: 'JI-30001', qi: ['QI-3101', 'QI-3102', 'QI-3103', 'QI-3104'] } },
  { n: 2, x0: 660, tags: { hsr: 'FIC-30141', c2: 'FIC-30142', lsr: 'FIC-30143', h2a: 'FIC-30144', h2b: 'FIC-30148', ti: ['TI-30170', 'TI-30174', 'TI-30163'], tic: 'TIC-30160', pic: 'PIC-30175', cat: 'XV-30063', cocat: 'FIC-30081', pump: 'P-3002', prod: 'JI-30002', qi: ['QI-3201', 'QI-3202', 'QI-3203', 'QI-3204'] } },
];
// QI-tags in hdpeStatic zijn QI-30{n}01…: hier correct mappen
RX[0].tags.qi = ['QI-30101', 'QI-30102', 'QI-30103', 'QI-30104'];
RX[1].tags.qi = ['QI-30201', 'QI-30202', 'QI-30203', 'QI-30204'];

