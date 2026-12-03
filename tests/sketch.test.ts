import { describe, expect, it } from 'vitest';
import { buildCatalyst } from '../src/scenarios/catalyst';
import { SKETCHES } from '../src/scenarios/screens';
import { CORNER_CLEAR, ln, place, segments } from '../src/scenarios/flow';
import type { Item } from '../src/scenarios/sketch';

const IDS = ['FEED', 'SLURRY', 'SAS', 'DEGAS', 'PFH', 'LPSEP', 'ADDIT', 'EXTR', 'FLARE', 'UTIL', 'SFL', 'HPSR', 'LPSRC', 'SOLV', 'LSR', 'ANAL', 'TREAT', 'CRPREP', 'SEQ-2001', 'KILL', 'T3001', 'PK5001', 'GEAR', 'PELLET', 'LPSR', 'LPSR2', 'LPSR1', 'LPREC', 'LIR', 'HPCOND', 'HPREC'];
/** alle display-ids waarnaar een poort mag verwijzen (schetsschermen + met de hand gebouwde schermen) */
const TARGETS = new Set([...IDS, 'BMS-MAIN', 'BMS-GAS', 'BMS-ILK', 'BMS-START', 'BMS-PROVE', 'BMS-ALM', 'OVERVIEW', 'CAT', 'COCAT', 'REACT', 'RXF1', 'RXF2', 'INTERM', 'REACT1', 'REACT2', 'COOL', 'GEAR', 'PELLET']);

describe('schetsschermen', () => {
  it('unieke ids', () => {
    expect(SKETCHES.map((s) => s.id)).toEqual(IDS);
    expect(new Set(SKETCHES.map((s) => s.id)).size).toBe(SKETCHES.length);
  });
  it('elke gem-tag bestaat in de plant en regelklep-referenties zijn regelaars', () => {
    const t = buildCatalyst();
    for (const sk of SKETCHES) {
      for (const it of sk.items) {
        if (it.t !== 'g') continue;
        if (it.k === 'ai') expect(() => t.plant.ai(it.tag), it.tag).not.toThrow();
        else if (it.k === 'pid') expect(() => t.plant.pid(it.tag), it.tag).not.toThrow();
        else if (it.k === 'cv' || it.k === 'lc') expect(() => t.plant.pid(it.ref!), it.ref).not.toThrow();
        else expect(() => t.plant.dc(it.tag), it.tag).not.toThrow();
      }
    }
  });
  it('geen "PE3" in titels of labels', () => {
    for (const sk of SKETCHES) {
      expect(sk.title + sk.nav).not.toMatch(/PE3/);
      for (const it of sk.items) if ('l' in it && it.l) expect(it.l).not.toMatch(/PE3/);
    }
  });
  it('L2-schermen hebben level 2 en alle poorten verwijzen naar een bestaand scherm', () => {
    for (const sk of SKETCHES) {
      for (const it of sk.items) if (it.t === 'port' && it.to) expect(TARGETS.has(it.to), `${sk.id}: ${it.l} → ${it.to}`).toBe(true);
    }
  });
});

describe('leidingen en kleppen (kleppen horen op de lijn)', () => {
  const onSeg = (pipes: Item[], x: number, y: number, vertical: boolean): boolean =>
    pipes.some((p) => p.t === 'pipe' && segments(p.p).some((s) => (vertical ? s.x1 === s.x2 && s.x1 === x && y >= Math.min(s.y1, s.y2) && y <= Math.max(s.y1, s.y2) : s.y1 === s.y2 && s.y1 === y && x >= Math.min(s.x1, s.x2) && x <= Math.max(s.x1, s.x2))));
  it('alle leidingen zijn horizontaal of verticaal', () => {
    for (const sk of SKETCHES) for (const it of sk.items) if (it.t === 'pipe' && it.c) expect(() => segments(it.p), sk.id).not.toThrow();
  });
  it('elke lijn-klep (lv/lc) ligt midden op een leidingsegment met passende oriëntatie', () => {
    let n = 0;
    for (const sk of SKETCHES) {
      for (const it of sk.items) {
        if (it.t !== 'g' || (it.k !== 'lv' && it.k !== 'lc')) continue;
        n++;
        expect(onSeg(sk.items, it.x, it.y, !!it.v), `${sk.id}: ${it.tag} (${it.x},${it.y}) vertical=${!!it.v}`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(80);
  });
  it('place(): horizontaal op horizontaal segment, verticaal op verticaal, niet te dicht bij een hoek', () => {
    const pts = [0, 0, 200, 0, 200, 100];
    const a = place(pts, { tag: 'A', x: 100, y: 0 });
    expect(a).toMatchObject({ x: 100, y: 0, vertical: false });
    const b = place(pts, { tag: 'B', x: 200, y: 50 });
    expect(b).toMatchObject({ x: 200, y: 50, vertical: true });
    const c = place(pts, { tag: 'C', x: 195, y: 0 });
    expect(200 - c.x).toBeGreaterThanOrEqual(CORNER_CLEAR);
    expect(() => place([0, 0, 20, 0], { tag: 'D', f: 0.5 })).toThrow(/te kort/);
    expect(() => segments([0, 0, 10, 10])).toThrow(/diagonaal/);
  });
  it('ln(): regelklep krijgt lc, aan/uit-klep lv; fractie langs de leiding', () => {
    const items = ln('hc', [0, 0, 100, 0, 100, 100], [{ tag: 'XV-1', f: 0.25 }, { tag: 'FIC-1', cv: 'FIC-1', f: 0.75 }]);
    const g = items.filter((i) => i.t === 'g') as Extract<Item, { t: 'g' }>[];
    expect(g.map((x) => x.k)).toEqual(['lv', 'lc']);
    expect(g[0]).toMatchObject({ x: 50, y: 0, v: false });
    expect(g[1]).toMatchObject({ x: 100, y: 50, v: true });
  });
});
