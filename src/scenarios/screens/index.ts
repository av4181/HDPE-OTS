import type { Sketch } from '../sketch';
import { feedScreen } from './feed';
import { crPrepScreen } from './crprep';
import { slurryScreen } from './slurry';
import { degasScreen } from './degas';
import { lpSepScreen } from './lpsep';
import { additivesScreen } from './additives';
import { extruderScreen } from './extruder';
import { flareScreen } from './flare';
import { utilitiesScreen } from './utilities';

/** Alle schetsschermen (uit SHELL_DCS_Graphics). Volgorde in de tabbalk staat in displays.ts. */
export const SKETCHES: Sketch[] = [feedScreen, crPrepScreen, slurryScreen, degasScreen, lpSepScreen, additivesScreen, extruderScreen, flareScreen, utilitiesScreen];
