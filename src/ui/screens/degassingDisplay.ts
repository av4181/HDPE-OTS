import { degasScreen, pfhScreen, sasScreen } from '../../scenarios/screens/degas';
import { sketchDisplay } from '../sketchDisplay';
import { sasPanel } from './sasPanel';
import type { DisplayDef } from '../displays';

const base = sketchDisplay(sasScreen);

/** Scherm SAS: layout-data in src/scenarios/screens/degas.ts; het SAS-bedieningspaneel (sequentie A/B) komt hier rechts. */
export const sasDisplay: DisplayDef = {
  ...base,
  build(app) {
    const inst = base.build(app);
    const p = sasPanel(app);
    p.el.style.cssText = 'position:absolute;left:1290px;top:40px;width:340px';
    (inst.el.querySelector('.stage') ?? inst.el).append(p.el);
    return { ...inst, update: () => { inst.update(); p.update(); } };
  },
};
export const degassingDisplay = sketchDisplay(degasScreen);
export const powderFeedDisplay = sketchDisplay(pfhScreen);
