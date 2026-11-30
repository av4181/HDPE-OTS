import type { Item, Medium } from './sketch';

/**
 * Leiding-met-kleppen: de klep wordt op de leiding geplaatst (middelpunt exact op het leidingsegment),
 * horizontaal op een horizontaal segment en verticaal op een verticaal segment. Geen zwevende kleppen meer.
 */
export interface LineValve {
  tag: string;
  /** positie langs de leiding (0–1 van de totale lengte) */
  f?: number;
  /** of: eerste segment dat deze x (verticaal segment) / y (horizontaal segment) kruist, op die coördinaat */
  x?: number;
  y?: number;
  /** regelklep: toont de OP van deze regelaar (bestaande of nieuwe pid) */
  cv?: string;
  /** label bij een regelklep (bv. FCV-50121) */
  l?: string;
  /** handmatig te openen/sluiten handklep: dezelfde gem, andere tag-omschrijving */
  d?: string;
}
/** minimale afstand van een klepmiddelpunt tot een hoekpunt (slide-eenheden) */
export const CORNER_CLEAR = 16;

export interface Placed { x: number; y: number; vertical: boolean; seg: number }

/** orthogonaliteit en lengte controleren; geeft segmentlijst terug */
export function segments(pts: number[]): { x1: number; y1: number; x2: number; y2: number; len: number }[] {
  const out = [];
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [x1, y1, x2, y2] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
    if (x1 !== x2 && y1 !== y2) throw new Error(`diagonaal segment (${x1},${y1})→(${x2},${y2}) – gebruik alleen horizontale/verticale leidingen`);
    out.push({ x1, y1, x2, y2, len: Math.abs(x2 - x1) + Math.abs(y2 - y1) });
  }
  return out;
}

export function place(pts: number[], v: LineValve): Placed {
  const sg = segments(pts);
  const total = sg.reduce((a, b) => a + b.len, 0);
  let idx = -1, along = 0;
  if (v.x !== undefined || v.y !== undefined) {
    idx = sg.findIndex((s) => (v.x !== undefined && s.x1 === s.x2 && s.x1 === v.x && v.y === undefined) || (v.y !== undefined && s.y1 === s.y2 && s.y1 === v.y && v.x === undefined)
      || (v.x !== undefined && v.y !== undefined && ((s.y1 === s.y2 && s.y1 === v.y && Math.min(s.x1, s.x2) <= v.x && v.x <= Math.max(s.x1, s.x2)) || (s.x1 === s.x2 && s.x1 === v.x && Math.min(s.y1, s.y2) <= v.y && v.y <= Math.max(s.y1, s.y2)))));
    if (idx < 0) throw new Error(`${v.tag}: geen segment bij x=${v.x} y=${v.y}`);
    const s = sg[idx];
    along = v.x !== undefined && v.y !== undefined ? (s.y1 === s.y2 ? Math.abs(v.x - s.x1) : Math.abs(v.y - s.y1)) : s.len / 2;
  } else {
    let d = (v.f ?? 0.5) * total;
    for (let i = 0; i < sg.length; i++) { if (d <= sg[i].len || i === sg.length - 1) { idx = i; along = Math.min(d, sg[i].len); break; } d -= sg[i].len; }
  }
  const s = sg[idx];
  if (s.len < 2 * CORNER_CLEAR) throw new Error(`${v.tag}: segment te kort (${s.len}) voor een klep`);
  along = Math.max(CORNER_CLEAR, Math.min(s.len - CORNER_CLEAR, along));
  const ux = Math.sign(s.x2 - s.x1), uy = Math.sign(s.y2 - s.y1);
  return { x: s.x1 + ux * along, y: s.y1 + uy * along, vertical: s.x1 === s.x2, seg: idx };
}

/** één leiding (kleur = medium) met op de lijn geplaatste kleppen */
export function ln(c: Medium, pts: number[], valves: LineValve[] = [], o: { th?: boolean; dash?: boolean; arr?: boolean } = {}): Item[] {
  segments(pts);
  const out: Item[] = [{ t: 'pipe', p: pts, c, th: o.th, dash: o.dash, arr: o.arr }];
  for (const v of valves) {
    const p = place(pts, v);
    if (v.cv) out.push({ t: 'g', k: 'lc', tag: v.cv, ref: v.cv, x: p.x, y: p.y, v: p.vertical, l: v.l ?? v.cv });
    else out.push({ t: 'g', k: 'lv', tag: v.tag, x: p.x, y: p.y, v: p.vertical, d: v.d });
  }
  return out;
}

/** verschuift alle items verticaal (de dia-coördinaten beginnen pas bij y = 60) */
export function shiftY(items: Item[], dy: number): Item[] {
  return items.map((it): Item => {
    if (it.t === 'pipe') return { ...it, p: it.p.map((v, i) => (i % 2 ? v + dy : v)) };
    return { ...it, y: it.y + dy } as Item;
  });
}

import { PU, T, mot } from './sketch';
/** pomp met naam erboven en de start/stop-motor (HS-tag) eronder; middelpunt van de pomp op (cx, cy) */
export function pump(cx: number, cy: number, name: string, hs: string): Item[] {
  return [PU(cx, cy), T(cx - 14, cy - 20, name, 'glabel b'), mot(hs, cx - 32, cy + 16)];
}

/** vergroot de ruimte tussen items (posities en leidingen worden geschaald, symbolen en gems behouden hun maat) – ontklit schermen met overlappende instrumenten */
export function spread(items: Item[], sx: number, sy: number): Item[] {
  const r = (v: number): number => Math.round(v);
  return items.map((it): Item => {
    if (it.t === 'pipe') return { ...it, p: it.p.map((v, i) => r(i % 2 ? v * sy : v * sx)) };
    if (it.t === 'ves' || it.t === 'zone') return { ...it, x: r(it.x * sx), y: r(it.y * sy), w: r(it.w * sx), h: r(it.h * sy) } as Item;
    return { ...it, x: r(it.x * sx), y: r(it.y * sy) } as Item;
  });
}
