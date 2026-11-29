import { catActScreen, treatScreen, analScreen, hpsrScreen, lpsrcScreen, lsrScreen, sflScreen, solvScreen } from '../../scenarios/screens/l2';
import { sketchDisplay } from '../sketchDisplay';
import { withGcPanel, withSamplePanel } from '../gcPanel';

/** Nieuwe L2-schermen (layout-data in src/scenarios/screens/l2.ts) */
export const sampleFlasherDisplay = withSamplePanel(sketchDisplay(sflScreen));
export const hpsrDisplay = sketchDisplay(hpsrScreen);
export const lpsrCondensateDisplay = sketchDisplay(lpsrcScreen);
export const solventRecoveryDisplay = sketchDisplay(solvScreen);
export const lsrRecoveryDisplay = sketchDisplay(lsrScreen);
export const analyzerDisplay = withGcPanel(sketchDisplay(analScreen));
export const treatersDisplay = sketchDisplay(treatScreen);
export const catActivationDisplay = sketchDisplay(catActScreen);
