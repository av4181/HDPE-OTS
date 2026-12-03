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
export type GemKind = 'ai' | 'pid' | 'xv' | 'mot' | 'sel' | 'cv' | 'lv' | 'lc';
/** leidingkleur (medium): hc = koolwaterstof-vloeistof/slurry, gas = HC-gas, pw = water, n2 = stikstof, cat = katalysator, pow = poeder, ste = stoom, fl = fakkel, an = analyse, sol = solvent/LSR */
export type Medium = 'air' | 'hc' | 'gas' | 'pw' | 'n2' | 'cat' | 'pow' | 'ste' | 'fl' | 'an' | 'sol';
export type Item =
  | { t: 'pipe'; p: number[]; th?: boolean; dash?: boolean; c?: Medium; arr?: boolean }
  | { t: 'port'; x: number; y: number; l: string; d: 'l' | 'r'; to?: string }
  | { t: 'ves'; x: number; y: number; w: number; h: number; l: string; s?: 'cone' | 'drum' | 'hop' | 'tank' | 'col' | 'box' | 'deg' }
  | { t: 'hx' | 'pump' | 'comp' | 'xs'; x: number; y: number; l?: string }
  | { t: 'tile'; x: number; y: number; w: number; h: number; l: string; sub?: string; to: string }
  | { t: 'txt'; x: number; y: number; l: string; c?: string }
  | { t: 'zone'; x: number; y: number; w: number; h: number; l?: string }
  /** signaallamp (BMS-HMI): k = sleutel in act.sig; c = kleur bij waarde waar (g groen, r rood, a amber, w wit) */
  | { t: 'led'; k: string; x: number; y: number; l: string; c?: 'g' | 'r' | 'a' | 'w' }
  /** waardeveld (tekst of getal) uit act.sig */
  | { t: 'val'; k: string; x: number; y: number; l: string; u?: string; w?: number }
  /** stap in een flowchart: vak met tekst dat oplicht als act.sig[k] waar is */
  | { t: 'stp'; k: string; x: number; y: number; w: number; h: number; l: string }
  /** drukknop: schrijft SP=1 naar het apparaat (puls) */
  | { t: 'btn'; tag: string; x: number; y: number; l: string; w?: number }
  | { t: 'g'; k: GemKind; tag: string; x: number; y: number; ref?: string; l?: string; v?: boolean; d?: string };

export interface Sketch { id: string; nav: string; title: string; unit: string; w: number; h: number; items: Item[]; level?: 2 | 3; parent?: string }

// ------- constructors (compact) -------
export const P = (...p: number[]): Item => ({ t: 'pipe', p });
export const PT = (...p: number[]): Item => ({ t: 'pipe', p, th: true });
export const PD = (...p: number[]): Item => ({ t: 'pipe', p, dash: true });
export const port = (x: number, y: number, l: string, d: 'l' | 'r' = 'r', to?: string): Item => ({ t: 'port', x, y, l, d, to });
export const V = (x: number, y: number, w: number, h: number, l: string, s: 'cone' | 'drum' | 'hop' | 'tank' | 'col' | 'box' | 'deg' = 'tank'): Item => ({ t: 'ves', x, y, w, h, l, s });
export const HX = (x: number, y: number, l?: string): Item => ({ t: 'hx', x, y, l });
export const PU = (x: number, y: number, l?: string): Item => ({ t: 'pump', x, y, l });
export const CO = (x: number, y: number, l?: string): Item => ({ t: 'comp', x, y, l });
export const XS = (x: number, y: number, l?: string): Item => ({ t: 'xs', x, y, l });
export const TILE = (x: number, y: number, w: number, h: number, l: string, to: string, sub?: string): Item => ({ t: 'tile', x, y, w, h, l, to, sub });
export const T = (x: number, y: number, l: string, c?: string): Item => ({ t: 'txt', x, y, l, c });
export const Z = (x: number, y: number, w: number, h: number, l?: string): Item => ({ t: 'zone', x, y, w, h, l });
export const ai = (tag: string, x: number, y: number, d?: string): Item => ({ t: 'g', k: 'ai', tag, x, y, d });
export const pic = (tag: string, x: number, y: number, d?: string): Item => ({ t: 'g', k: 'pid', tag, x, y, d });
export const xv = (tag: string, x: number, y: number, v = false, d?: string): Item => ({ t: 'g', k: 'xv', tag, x, y, v, d });
export const mot = (tag: string, x: number, y: number, d?: string): Item => ({ t: 'g', k: 'mot', tag, x, y, d });
export const sel = (tag: string, x: number, y: number, d?: string): Item => ({ t: 'g', k: 'sel', tag, x, y, d });
export const led = (k: string, x: number, y: number, l: string, c: 'g' | 'r' | 'a' | 'w' = 'g'): Item => ({ t: 'led', k, x, y, l, c });
export const val = (k: string, x: number, y: number, l: string, u?: string, w?: number): Item => ({ t: 'val', k, x, y, l, u, w });
export const stp = (k: string, x: number, y: number, w: number, h: number, l: string): Item => ({ t: 'stp', k, x, y, w, h, l });
export const btn = (tag: string, x: number, y: number, l: string, w?: number): Item => ({ t: 'btn', tag, x, y, l, w });
/** regelklep die de OP van een bestaande regelaar toont */
export const cv = (ref: string, x: number, y: number, l: string): Item => ({ t: 'g', k: 'cv', tag: ref, x, y, ref, l });

/** standaardkarakteristiek per instrumenttype: [eenheid, min, max, nominaal, decimalen] */
const AI_DEF: Record<string, [string, number, number, number, number]> = {
  PI: ['barg', 0, 40, 5, 2], PDI: ['bar', 0, 10, 0.4, 2], PDZ: ['bar', 0, 10, 0.4, 2], PIT: ['barg', 0, 40, 5, 2], PDIT: ['bar', 0, 10, 0.4, 2],
  TI: ['°C', 0, 200, 60, 1], TTE: ['min', 0, 600, 120, 0], FI: ['kg/h', 0, 30000, 5000, 0], FQI: ['t', 0, 100000, 5000, 0], FT: ['kg/h', 0, 30000, 5000, 0],
  LI: ['%', 0, 100, 50, 1], LB: ['%', 0, 100, 50, 1], WI: ['kg', 0, 20000, 4000, 0], QI: ['%', 0, 100, 5, 2], QT: ['ppm', 0, 1000, 20, 0],
  SI: ['rpm', 0, 2000, 800, 0], EI: ['A', 0, 500, 120, 0], GI: ['%', 0, 100, 50, 1], DI: ['kg/m³', 0, 1000, 560, 0], TZ: ['°C', 0, 200, 60, 1], TY: ['°C', 0, 200, 60, 1],
  TIA: ['°C', 0, 400, 200, 1], PIA: ['barg', 0, 300, 100, 1], AE: ['%', 0, 100, 5, 2], AI: ['mol%', 0, 100, 1, 3],
  MI: ['g/10min', 0, 50, 0.3, 2], DE: ['kg/m³', 800, 1000, 948, 1], DEL: ['kg/m³', 800, 1000, 948, 1],
};
const PID_DEF: Record<string, [string, number, number, number]> = {
  FFIC: ['ratio', 0, 2, 0.85], FC: ['kg/h', 0, 30000, 5000], PIC: ['barg', 0, 40, 5], TIC: ['°C', 0, 200, 60], LIC: ['%', 0, 100, 50], HIC: ['%', 0, 100, 50], SIC: ['rpm', 0, 2000, 800], FIC: ['kg/h', 0, 30000, 5000], PC: ['barg', 0, 40, 5], TC: ['°C', 0, 200, 60], LC: ['%', 0, 100, 50], HC: ['%', 0, 100, 50],
  SC: ['rpm', 0, 2000, 800], FFC: ['kg/h', 0, 30000, 5000], FDC: ['kg/h', 0, 30000, 0], FDIC: ['kg/h', 0, 30000, 0], PDIC: ['bar', 0, 10, 0.4], AIC: ['%', 0, 100, 50],
};
/** tag-specifieke overrides (bereik, eenheid, nominale waarde): voor instrumenten die al aan een procesmodel hangen */
export interface TagSpec { lo: number; hi: number; eu?: string; nom?: number; dec?: number }
export const TAG_SPEC: Record<string, TagSpec> = {
  'FIA-40110A': { lo: 0, hi: 20, eu: 'Nm³/h', nom: 3, dec: 1 }, 'FIA-40110B': { lo: 0, hi: 20, eu: 'Nm³/h', nom: 3, dec: 1 }, 'TISA-40110A': { lo: 0, hi: 150, nom: 70 }, 'TISA-40110B': { lo: 0, hi: 150, nom: 70 }, 'TISA-40111A': { lo: 0, hi: 150, nom: 70 }, 'TISA-40111B': { lo: 0, hi: 150, nom: 70 },
  'PDIA-40113': { lo: 0, hi: 100, eu: 'kPa', nom: 25 }, 'PDIA-40109': { lo: 0, hi: 100, eu: 'kPa', nom: 0 }, 'PISA-40114': { lo: 0, hi: 100, eu: 'kPa', nom: 60 }, 'PIS-40100': { lo: 0, hi: 100, eu: 'kPa', nom: 0 }, 'SIQ-4001': { lo: 0, hi: 100, eu: '%', nom: 50 },
  'PV-40181': { lo: 0, hi: 20, eu: 'kPa', nom: 6.5 }, 'PV-40182': { lo: 0, hi: 20, eu: 'kPa', nom: 6 }, 'PV-40183': { lo: 0, hi: 20, eu: 'kPa', nom: 7 }, 'PVD-40118': { lo: 0, hi: 100, eu: 'kPa', nom: 40 }, 'PC-61016B': { lo: 0, hi: 10, eu: 'kPa', nom: 2 },
  'QIZA-40080': { lo: 0, hi: 100, eu: '%LEL', nom: 0, dec: 1 }, 'QIZA-40081': { lo: 0, hi: 5, eu: '%O2', nom: 0.1, dec: 2 },
  'AI-30300A': { lo: 0, hi: 100, eu: 'mol%', nom: 95, dec: 2 }, 'AI-30300B': { lo: 0, hi: 5, eu: 'mol%', nom: 0.05, dec: 3 }, 'AI-30300D': { lo: 0, hi: 20, eu: 'mol%', nom: 0.5, dec: 2 }, 'AI-30300E': { lo: 0, hi: 20, eu: 'mol%', nom: 0.8, dec: 2 }, 'AI-30300F': { lo: 0, hi: 20, eu: 'mol%', nom: 0.3, dec: 2 }, 'AI-30300H': { lo: 0, hi: 20, eu: 'mol%', nom: 0.2, dec: 2 }, 'AI-30300J': { lo: 0, hi: 20, eu: 'mol%', nom: 0.1, dec: 2 }, 'AI-30300K': { lo: 0, hi: 20, eu: 'mol%', nom: 0.05, dec: 2 },
  'PI-40004': { lo: 0, hi: 15, nom: 9.0, dec: 2 }, 'PIC-40015': { lo: 0, hi: 15, nom: 9.0 },
  'PIT-40101A': { lo: 0, hi: 15, nom: 0.3, dec: 2 }, 'PIT-40101B': { lo: 0, hi: 15, nom: 0.3, dec: 2 },
  'PIT-40068': { lo: -0.5, hi: 2, nom: 0.35, dec: 2 }, 'PIC-40068': { lo: -0.5, hi: 2, nom: 0.35 },
  'LI-40001': { lo: 0, hi: 100, nom: 40 }, 'LI-40111A': { lo: 0, hi: 100, nom: 0 }, 'LI-40111B': { lo: 0, hi: 100, nom: 0 }, 'LB-40021': { lo: 0, hi: 100, nom: 50 }, 'LB-40022': { lo: 0, hi: 100, nom: 50 }, 'LIC-40020': { lo: 0, hi: 100, nom: 50 },
  'QI-40030': { lo: 0, hi: 3000, eu: 'ppm', nom: 300, dec: 0 }, 'FIC-40026': { lo: 0, hi: 600, eu: 'kg/h', nom: 300 }, 'TI-40023': { lo: 0, hi: 150, nom: 75 },
};
const typeOf = (tag: string): string => tag.replace(/^\d+/, '').replace(/[-\d].*$/, '');

export function addSketchModules(plant: Plant, sketches: Sketch[], opts: { cfg?: (tag: string) => typeof VALVE_CFG | undefined } = {}): void {
  const ctx = plant.ctx;
  const seen = new Set<string>();
  for (const sk of sketches) {
    const mods: string[] = [];
    for (const it of sk.items) {
      if (it.t === 'g' && (it.k === 'cv' || it.k === 'lc') && it.ref && !seen.has(it.ref) && !sk.items.some((x) => x.t === 'g' && x.k === 'pid' && x.tag === it.ref)) sk.items.push({ t: 'g', k: 'pid', tag: it.ref, x: -999, y: -999 });
      if (it.t !== 'g' || it.k === 'cv' || it.k === 'lc' || seen.has(it.tag)) continue;
      seen.add(it.tag);
      if (plant.mod(it.tag)) { mods.push(it.tag); continue; } // al door een procesmodule aangemaakt
      const ty = typeOf(it.tag);
      const desc = it.d ?? `${sk.nav} – ${it.tag}`;
      if (it.k === 'ai') {
        const d0 = AI_DEF[ty] ?? ['', 0, 100, 50, 1], o = TAG_SPEC[it.tag];
        const [eu, lo, hi, nom, dec] = o ? [o.eu ?? d0[0], o.lo, o.hi, o.nom ?? d0[3], o.dec ?? d0[4]] as [string, number, number, number, number] : d0;
        plant.addModule(new AnalogInput(ctx, it.tag, desc, sk.unit, eu, lo, hi, () => nom, [], { tau: 5, noise: 0.002 * (hi - lo), decimals: dec }));
        plant.historian.register({ module: it.tag, path: `${it.tag}/AI1/OUT.CV`, label: 'PV', eu, lo, hi, get: () => plant.ai(it.tag).pv });
      } else if (it.k === 'pid') {
        const d1 = PID_DEF[ty] ?? ['%', 0, 100, 50], o = TAG_SPEC[it.tag];
        const [eu, lo, hi, nom] = o ? [o.eu ?? d1[0], o.lo, o.hi, o.nom ?? d1[3]] as [string, number, number, number] : d1;
        let ref: Pid | null = null;
        const p: Pid = plant.addModule(new Pid(ctx, it.tag, desc, sk.unit, eu, lo, hi, () => ({ pv: (ref ? ref.sp : nom) * (1 + 0.002 * Math.sin(plant.clock.elapsed / 37 + nom)), status: 'GOOD' }), [], { kp: 0, ti: 1e9, direct: false, deadband: 0 }, { sp: nom, out: 50, mode: 'AUTO' }));
        ref = p;
        plant.historian.register({ module: it.tag, path: `${it.tag}/PID1/PV.CV`, label: 'PV', eu, lo, hi, get: () => p.pv });
        plant.historian.register({ module: it.tag, path: `${it.tag}/PID1/SP.CV`, label: 'SP', eu, lo, hi, get: () => p.sp });
      } else {
        const cfg = opts.cfg?.(it.tag) ?? ((it.k === 'xv' || it.k === 'lv') ? VALVE_CFG : it.k === 'mot' ? MOTOR_CFG : MODE_CFG);
        plant.addModule(new DiscreteDevice(ctx, it.tag, desc, sk.unit, (it.k === 'xv' || it.k === 'lv') ? 'VALVE' : it.k === 'mot' ? 'MOTOR' : 'VALVE', cfg, it.k === 'mot' ? 1 : 0));
      }
      mods.push(it.tag);
    }
    const ex = plant.units.find((u) => u.tag === sk.unit);
    if (ex) ex.modules.push(...mods.filter((m) => !ex.modules.includes(m)));
    else plant.units.push({ tag: sk.unit, description: sk.title, area: ctx.area, modules: mods });
  }
}
