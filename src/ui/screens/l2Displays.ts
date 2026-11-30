import { killScreen, t3001Screen, pk5001Screen, gearScreen, pelletScreen, lpsrScreen } from '../../scenarios/screens/l3';
import { catActScreen, treatScreen, analScreen, hpsrScreen, lpsrcScreen, lsrScreen, sflScreen, solvScreen } from '../../scenarios/screens/l2';
import { sketchDisplay } from '../sketchDisplay';
import { withFilterPanel, withGcPanel, withSamplePanel } from '../gcPanel';

/** Nieuwe L2-schermen (layout-data in src/scenarios/screens/l2.ts) */
export const sampleFlasherDisplay = withFilterPanel(withSamplePanel(sketchDisplay(sflScreen)), 1, { left: 900, top: 200, width: 580 });
export const hpsrDisplay = withFilterPanel(sketchDisplay(hpsrScreen), 0, { left: 900, top: 200, width: 580 });
export const lpsrCondensateDisplay = sketchDisplay(lpsrcScreen);
export const solventRecoveryDisplay = sketchDisplay(solvScreen);
export const lsrRecoveryDisplay = sketchDisplay(lsrScreen);
export const analyzerDisplay = withGcPanel(sketchDisplay(analScreen));
export const treatersDisplay = sketchDisplay(treatScreen);
export const catActivationDisplay = sketchDisplay(catActScreen);

export const killDisplay = sketchDisplay(killScreen);
export const t3001Display = sketchDisplay(t3001Screen);
export const pk5001Display = sketchDisplay(pk5001Screen);
export const gearDisplay = sketchDisplay(gearScreen);
export const pelletDisplay = sketchDisplay(pelletScreen);
export const lpsrDisplay = sketchDisplay(lpsrScreen);
