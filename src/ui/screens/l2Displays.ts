import { killScreen, t3001Screen, pk5001Screen, gearScreen, pelletScreen, lpsrScreen } from '../../scenarios/screens/l3';
import { treatScreen, analScreen, hpsrScreen, lpsrcScreen, lsrScreen, sflScreen, solvScreen } from '../../scenarios/screens/l2';
import { lpsr2Screen, lpsr1Screen, lprecScreen, lirScreen, hpcondScreen, hprecScreen } from '../../scenarios/screens/solvent';
import { ACT_SKETCHES } from '../../scenarios/screens/activator';
import { bmsAlarmsDisplay } from './activatorDisplays';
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

export const killDisplay = sketchDisplay(killScreen);
export const t3001Display = sketchDisplay(t3001Screen);
export const pk5001Display = sketchDisplay(pk5001Screen);
export const gearDisplay = sketchDisplay(gearScreen);
export const pelletDisplay = sketchDisplay(pelletScreen);
export const lpsrDisplay = sketchDisplay(lpsrScreen);
export const lpsr2Display = sketchDisplay(lpsr2Screen);
export const lpsr1Display = sketchDisplay(lpsr1Screen);
export const lprecDisplay = sketchDisplay(lprecScreen);
export const lirDisplay = sketchDisplay(lirScreen);
export const hpcondDisplay = sketchDisplay(hpcondScreen);
export const hprecDisplay = sketchDisplay(hprecScreen);

/** catalyst activator: L2 + L3-schermen (BMS-HMI, SEQ-2001); het alarmscherm is in activatorDisplays.ts uitgebreid met een tabel */
export const catActivationDisplay = sketchDisplay(ACT_SKETCHES[0]);
export const ACT_L3_DISPLAYS = [...ACT_SKETCHES.slice(1).filter((k) => k.id !== 'BMS-ALM').map((k) => sketchDisplay(k)), bmsAlarmsDisplay];
