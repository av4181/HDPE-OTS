import type { App } from './app';
import { fmt, h, makeStage, s } from './dom';
import { aiGem, controlValveGem, emGem, motorGem, pidGem, valveGem, type Gem } from './gems';
import { cocatDisplay, reactor1Display, reactor2Display, reactorCooling, reactorOverview } from './reactorDisplays';
import { catalystCE, catalystDisplay, catalystTrends } from './catalystDisplay';
import { sketchDisplay } from './sketchDisplay';
import { SKETCHES } from '../scenarios/screens';
import { penPaths, TrendChart } from './trend';

/** Een procesdisplay (zoals een DeltaV-graphic): id, titel, revisie en een bouwfunctie die gems en animaties levert. */
export interface DisplayInstance {
  el: HTMLElement;
  gems: Gem[];
  update(): void;
  dispose?(): void;
}
export interface DisplayDef {
  id: string;
  /** tekst op de navigatieknop */
  nav: string;
  title: string;
  revisions: string[];
  /** unit waarvan het alarmrollup-kleur op de navigatieknop komt */
  unit?: string;
  /** extra units voor alarm-rollup (naast `unit`) */
  units?: string[];
  /** hiërarchieniveau (1 = overzicht … 4 = diagnose, zoals in DeltaV Live display sets) */
  level: 1 | 2 | 3 | 4;
  /** parent-display (voor de UP-pijl en de tab-dropdown) */
  parent?: string;
  build(app: App): DisplayInstance;
}

/** leiding in DeltaV-stijl: donkere rand met lichtere kern */
function pipe(d: string, extra = ''): SVGElement {
  return s('g', { class: `pipe ${extra}` }, s('path', { d, class: 'pipe-out' }), s('path', { d, class: 'pipe-in' }));
}
const flowArrow = (x: number, y: number, dir: 'r' | 'l' = 'r'): SVGElement =>
  s('polygon', { points: dir === 'r' ? `${x - 10},${y - 8} ${x + 4},${y} ${x - 10},${y + 8}` : `${x + 10},${y - 8} ${x - 4},${y} ${x + 10},${y + 8}`, class: 'pipe-arrow' });
const label = (x: number, y: number, t: string, cls = 'glabel', anchor = 'start'): SVGElement => s('text', { x, y, class: cls, 'text-anchor': anchor }, t);

// ------------------------------------------------------------------- OVERVIEW (level 1)
const overview: DisplayDef = {
  id: 'OVERVIEW',
  nav: 'Overview',
  title: 'Plant Overview',
  revisions: [],
  level: 1,
  build(app) {
    const tiles: { id: string; label: string; unit?: string | string[]; el: HTMLElement }[] = [];
    const tile = (id: string, label: string, x: number, y: number, unit?: string | string[]) => {
      const el = h('button', { class: 'ov-tile', style: `left:${x}px;top:${y}px`, disabled: !DISPLAYS.some((d) => d.id === id), onclick: () => app.showDisplay(id) }, label);
      tiles.push({ id, label, unit, el });
      return el;
    };
    const { outer, stage } = makeStage(1180, 560);
    stage.append(
      h('div', { class: 'ov-title' }, 'PLANT OVERVIEW'),
      ...[
        ['FEED', 'FEED', 'FEED'], ['CRPREP', 'CR CAT PREP', 'CRPREP'], ['CAT', 'CATALYST FEED', 'CATALYST'], ['COCAT', 'CO-CATALYST', 'COCAT'], ['REACT', 'REACTORS', ['R3001', 'R3002', 'INTERM', 'COOLSYS']], ['SLURRY', 'RX SLURRY', 'SLURRY'],
        ['DEGAS', 'DEGASSING', 'DEGAS'], ['LPSEP', 'LP SEPARATION', 'LPSEP'], ['ADDIT', 'RESIN ADDITIVES', 'ADDIT'], ['EXTR', 'EXTRUDER', 'EXTR'], ['FLARE', 'FLARE', 'FLARE'], ['UTIL', 'UTILITIES', 'UTIL'],
      ].map(([id, lab, u], i) => tile(id as string, lab as string, 30 + (i % 6) * 190, i < 6 ? 150 : 290, u as string | string[])),
    );
    return {
      el: outer,
      gems: [],
      update: () => {
        for (const t of tiles) {
          const us = t.unit ? ([] as string[]).concat(t.unit) : [];
          const r = us.length ? app.alarms.rollup(new Set(us.flatMap((tag) => app.plantOfUnit(tag)?.units.find((u) => u.tag === tag)?.modules ?? []))) : { top: null, count: 0, unacked: false };
          t.el.className = 'ov-tile' + (r.top ? ` p-${r.top.toLowerCase()}` : '') + (r.unacked ? ' unack' : '');
        }
      },
    };
  },
};

const SK = Object.fromEntries(SKETCHES.map((x) => [x.id, sketchDisplay(x)]));
/** Volgorde = tabvolgorde (procesvolgorde van OSBL-feed tot utilities). */
export const DISPLAYS: DisplayDef[] = [
  overview, SK.FEED, SK.CRPREP, catalystDisplay, catalystCE, catalystTrends, cocatDisplay, reactorOverview, reactor1Display, reactor2Display, reactorCooling,
  SK.SLURRY, SK.DEGAS, SK.LPSEP, SK.ADDIT, SK.EXTR, SK.FLARE, SK.UTIL,
];
export const DISPLAY_SET = { name: 'MainProcess', home: 'OVERVIEW' };
export const displayChildren = (id: string): DisplayDef[] => DISPLAYS.filter((d) => d.parent === id);
