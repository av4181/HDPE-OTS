import { AnalogInput } from '../dcs/ai';
import { DiscreteDevice } from '../dcs/discrete';
import { Pid } from '../dcs/pid';
import type { Plant } from '../dcs/plant';
import { MODE_CFG, MOTOR_CFG, VALVE_CFG } from './dcCfg';

/**
 * Generieke "schetsschermen": layout (vaten, leidingen, instrumenten) als data, afgeleid van SHELL_DCS_Graphics.
 * Alle instrumenten zijn bedienbaar maar nog niet aan een procesmodel gekoppeld (de verbinding volgt later).
 * Coördinaten = pixels van de dia (1400 × 740); de renderer schaalt.
 */
export type GemKind = 'ai' | 'pid' | 'xv' | 'mot' | 'sel' | 'cv';
export type Item =
  | { t: 'pipe'; p: number[]; th?: boolean; dash?: boolean }
  | { t: 'port'; x: number; y: number; l: string; d: 'l' | 'r' }
  | { t: 'ves'; x: number; y: number; w: number; h: number; l: string; s?: 'cone' | 'drum' | 'hop' | 'tank' | 'col' | 'box' }
  | { t: 'hx' | 'pump' | 'comp' | 'xs'; x: number; y: number; l?: string }
  | { t: 'txt'; x: number; y: number; l: string; c?: string }
  | { t: 'zone'; x: number; y: number; w: number; h: number; l?: string }
  | { t: 'g'; k: GemKind; tag: string; x: number; y: number; ref?: string; l?: string; v?: boolean; d?: string };

export interface Sketch { id: string; nav: string; title: string; unit: string; w: number; h: number; items: Item[] }

// ------- constructors (compact) -------
export const P = (...p: number[]): Item => ({ t: 'pipe', p });
export const PT = (...p: number[]): Item => ({ t: 'pipe', p, th: true });
export const PD = (...p: number[]): Item => ({ t: 'pipe', p, dash: true });
export const port = (x: number, y: number, l: string, d: 'l' | 'r' = 'r'): Item => ({ t: 'port', x, y, l, d });
export const V = (x: number, y: number, w: number, h: number, l: string, s: 'cone' | 'drum' | 'hop' | 'tank' | 'col' | 'box' = 'tank'): Item => ({ t: 'ves', x, y, w, h, l, s });
export const HX = (x: number, y: number, l?: string): Item => ({ t: 'hx', x, y, l });
export const PU = (x: number, y: number, l?: string): Item => ({ t: 'pump', x, y, l });
export const CO = (x: number, y: number, l?: string): Item => ({ t: 'comp', x, y, l });
export const XS = (x: number, y: number, l?: string): Item => ({ t: 'xs', x, y, l });
export const T = (x: number, y: number, l: string, c?: string): Item => ({ t: 'txt', x, y, l, c });
export const Z = (x: number, y: number, w: number, h: number, l?: string): Item => ({ t: 'zone', x, y, w, h, l });
export const ai = (tag: string, x: number, y: number, d?: string): Item => ({ t: 'g', k: 'ai', tag, x, y, d });
export const pic = (tag: string, x: number, y: number, d?: string): Item => ({ t: 'g', k: 'pid', tag, x, y, d });
export const xv = (tag: string, x: number, y: number, v = false, d?: string): Item => ({ t: 'g', k: 'xv', tag, x, y, v, d });
export const mot = (tag: string, x: number, y: number, d?: string): Item => ({ t: 'g', k: 'mot', tag, x, y, d });
export const sel = (tag: string, x: number, y: number, d?: string): Item => ({ t: 'g', k: 'sel', tag, x, y, d });
/** regelklep die de OP van een bestaande regelaar toont */
export const cv = (ref: string, x: number, y: number, l: string): Item => ({ t: 'g', k: 'cv', tag: ref, x, y, ref, l });

/** standaardkarakteristiek per instrumenttype: [eenheid, min, max, nominaal, decimalen] */
const AI_DEF: Record<string, [string, number, number, number, number]> = {
  PI: ['barg', 0, 40, 5, 2], PDI: ['bar', 0, 10, 0.4, 2], PDZ: ['bar', 0, 10, 0.4, 2], PIT: ['barg', 0, 40, 5, 2], PDIT: ['bar', 0, 10, 0.4, 2],
  TI: ['°C', 0, 200, 60, 1], TTE: ['min', 0, 600, 120, 0], FI: ['kg/h', 0, 30000, 5000, 0], FQI: ['t', 0, 100000, 5000, 0], FT: ['kg/h', 0, 30000, 5000, 0],
  LI: ['%', 0, 100, 50, 1], LB: ['%', 0, 100, 50, 1], WI: ['kg', 0, 20000, 4000, 0], QI: ['%', 0, 100, 5, 2], QT: ['ppm', 0, 1000, 20, 0],
  SI: ['rpm', 0, 2000, 800, 0], EI: ['A', 0, 500, 120, 0], GI: ['%', 0, 100, 50, 1], DI: ['kg/m³', 0, 1000, 560, 0], TZ: ['°C', 0, 200, 60, 1], TY: ['°C', 0, 200, 60, 1],
  MI: ['g/10min', 0, 50, 0.3, 2], DE: ['kg/m³', 800, 1000, 948, 1], DEL: ['kg/m³', 800, 1000, 948, 1],
};
const PID_DEF: Record<string, [string, number, number, number]> = {
  FC: ['kg/h', 0, 30000, 5000], PIC: ['barg', 0, 40, 5], TIC: ['°C', 0, 200, 60], LIC: ['%', 0, 100, 50], HIC: ['%', 0, 100, 50], SIC: ['rpm', 0, 2000, 800], FIC: ['kg/h', 0, 30000, 5000], PC: ['barg', 0, 40, 5], TC: ['°C', 0, 200, 60], LC: ['%', 0, 100, 50], HC: ['%', 0, 100, 50],
  SC: ['rpm', 0, 2000, 800], FFC: ['kg/h', 0, 30000, 5000], FDC: ['kg/h', 0, 30000, 0], FDIC: ['kg/h', 0, 30000, 0], PDIC: ['bar', 0, 10, 0.4], AIC: ['%', 0, 100, 50],
};
const typeOf = (tag: string): string => tag.replace(/^\d+/, '').replace(/[-\d].*$/, '');

export function addSketchModules(plant: Plant, sketches: Sketch[]): void {
  const ctx = plant.ctx;
  const seen = new Set<string>();
  for (const sk of sketches) {
    const mods: string[] = [];
    for (const it of sk.items) {
      if (it.t === 'g' && it.k === 'cv' && it.ref && !seen.has(it.ref) && !sk.items.some((x) => x.t === 'g' && x.k === 'pid' && x.tag === it.ref)) sk.items.push({ t: 'g', k: 'pid', tag: it.ref, x: -999, y: -999 });
      if (it.t !== 'g' || it.k === 'cv' || seen.has(it.tag)) continue;
      seen.add(it.tag);
      const ty = typeOf(it.tag);
      const desc = it.d ?? `${sk.nav} – ${it.tag}`;
      if (it.k === 'ai') {
        const [eu, lo, hi, nom, dec] = AI_DEF[ty] ?? ['', 0, 100, 50, 1];
        plant.addModule(new AnalogInput(ctx, it.tag, desc, sk.unit, eu, lo, hi, () => nom, [], { tau: 5, noise: 0.002 * (hi - lo), decimals: dec }));
        plant.historian.register({ module: it.tag, path: `${it.tag}/AI1/OUT.CV`, label: 'PV', eu, lo, hi, get: () => plant.ai(it.tag).pv });
      } else if (it.k === 'pid') {
        const [eu, lo, hi, nom] = PID_DEF[ty] ?? ['%', 0, 100, 50];
        let ref: Pid | null = null;
        const p: Pid = plant.addModule(new Pid(ctx, it.tag, desc, sk.unit, eu, lo, hi, () => ({ pv: (ref ? ref.sp : nom) * (1 + 0.002 * Math.sin(plant.clock.elapsed / 37 + nom)), status: 'GOOD' }), [], { kp: 0, ti: 1e9, direct: false, deadband: 0 }, { sp: nom, out: 50, mode: 'AUTO' }));
        ref = p;
        plant.historian.register({ module: it.tag, path: `${it.tag}/PID1/PV.CV`, label: 'PV', eu, lo, hi, get: () => p.pv });
        plant.historian.register({ module: it.tag, path: `${it.tag}/PID1/SP.CV`, label: 'SP', eu, lo, hi, get: () => p.sp });
      } else {
        const cfg = it.k === 'xv' ? VALVE_CFG : it.k === 'mot' ? MOTOR_CFG : MODE_CFG;
        plant.addModule(new DiscreteDevice(ctx, it.tag, desc, sk.unit, it.k === 'xv' ? 'VALVE' : it.k === 'mot' ? 'MOTOR' : 'VALVE', cfg, it.k === 'mot' ? 1 : 0));
      }
      mods.push(it.tag);
    }
    plant.units.push({ tag: sk.unit, description: sk.title, area: ctx.area, modules: mods });
  }
}
