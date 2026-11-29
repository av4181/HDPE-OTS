import { catActScreen, treatScreen, analScreen, hpsrScreen, lpsrcScreen, lsrScreen, sflScreen, solvScreen } from '../../scenarios/screens/l2';
import { sketchDisplay } from '../sketchDisplay';

/** Nieuwe L2-schermen (layout-data in src/scenarios/screens/l2.ts) */
export const sampleFlasherDisplay = sketchDisplay(sflScreen);
export const hpsrDisplay = sketchDisplay(hpsrScreen);
export const lpsrCondensateDisplay = sketchDisplay(lpsrcScreen);
export const solventRecoveryDisplay = sketchDisplay(solvScreen);
export const lsrRecoveryDisplay = sketchDisplay(lsrScreen);
export const analyzerDisplay = sketchDisplay(analScreen);
export const treatersDisplay = sketchDisplay(treatScreen);
export const catActivationDisplay = sketchDisplay(catActScreen);
