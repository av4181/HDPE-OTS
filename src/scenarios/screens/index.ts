import type { Sketch } from '../sketch';
import { feedScreen } from './feed';
import { crPrepScreen } from './crprep';
import { slurryScreen } from './slurry';
import { degasScreen, sasScreen, pfhScreen } from './degas';
import { lpSepScreen } from './lpsep';
import { additivesScreen } from './additives';
import { extruderScreen } from './extruder';
import { sflScreen, hpsrScreen, lpsrcScreen, solvScreen, lsrScreen, analScreen, treatScreen, catActScreen } from './l2';
import { flareScreen } from './flare';
import { killScreen, t3001Screen, pk5001Screen, gearScreen, pelletScreen, lpsrScreen } from './l3';
import { SOLVENT_SCREENS } from './solvent';
import { utilitiesScreen } from './utilities';

/** Alle schetsschermen (uit SHELL_DCS_Graphics). Volgorde in de tabbalk staat in displays.ts. */
export const SKETCHES: Sketch[] = [feedScreen, crPrepScreen, slurryScreen, sasScreen, degasScreen, pfhScreen, lpSepScreen, additivesScreen, extruderScreen, flareScreen, utilitiesScreen, sflScreen, hpsrScreen, lpsrcScreen, solvScreen, lsrScreen, analScreen, treatScreen, catActScreen, killScreen, t3001Screen, pk5001Screen, gearScreen, pelletScreen, lpsrScreen, ...SOLVENT_SCREENS];
