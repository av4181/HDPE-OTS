/** Alarm Help-teksten (ISA-18.2 "master alarm database"-achtig). Sleutel: MODULE/PARAM */
export interface AlarmHelp {
  description: string;
  probableCause: string;
  consequence: string;
  action: string;
  design: string;
  responseTime: string;
}

export const ALARM_HELP: Record<string, AlarmHelp> = {
  'PDI-52002A/HI_ALM': {
    description: 'Differential pressure across filter S-4001A high (> 0.45 bar).',
    probableCause: 'The filter element is fouling with polymer fines (normal build-up over hours). Opening valves downstream (S-4013 / T-5001 side) does not lower the dP across this filter.',
    consequence: 'Gas flow through the filter drops, V-4001 / SAS pressure rises and the filter can blind off.',
    action: 'Run SEQ-5001 SWITCH (HPSR / SFL display, filter panel: SWITCH duty filter) to put the standby filter in line; the isolated filter is blown back and becomes the standby. Check that the standby filter dP is low before switching.',
    design: 'Warning priority. Normal clean dP about 0.07 bar.',
    responseTime: '15 minutes',
  },
  'PDI-52002A/HI_HI_ALM': {
    description: 'Differential pressure across filter S-4001A very high (> 0.8 bar).',
    probableCause: 'The filter element is fouling with polymer fines (normal build-up over hours). Opening valves downstream (S-4013 / T-5001 side) does not lower the dP across this filter.',
    consequence: 'Gas flow through the filter drops, V-4001 / SAS pressure rises and the filter can blind off.',
    action: 'Run SEQ-5001 SWITCH (HPSR / SFL display, filter panel: SWITCH duty filter) to put the standby filter in line; the isolated filter is blown back and becomes the standby. Check that the standby filter dP is low before switching.',
    design: 'Critical priority. Normal clean dP about 0.07 bar.',
    responseTime: '5 minutes',
  },
  'PDI-52002B/HI_ALM': {
    description: 'Differential pressure across filter S-4001B high (> 0.45 bar).',
    probableCause: 'The filter element is fouling with polymer fines (normal build-up over hours). Opening valves downstream (S-4013 / T-5001 side) does not lower the dP across this filter.',
    consequence: 'Gas flow through the filter drops, V-4001 / SAS pressure rises and the filter can blind off.',
    action: 'Run SEQ-5001 SWITCH (HPSR / SFL display, filter panel: SWITCH duty filter) to put the standby filter in line; the isolated filter is blown back and becomes the standby. Check that the standby filter dP is low before switching.',
    design: 'Warning priority. Normal clean dP about 0.07 bar.',
    responseTime: '15 minutes',
  },
  'PDI-52002B/HI_HI_ALM': {
    description: 'Differential pressure across filter S-4001B very high (> 0.8 bar).',
    probableCause: 'The filter element is fouling with polymer fines (normal build-up over hours). Opening valves downstream (S-4013 / T-5001 side) does not lower the dP across this filter.',
    consequence: 'Gas flow through the filter drops, V-4001 / SAS pressure rises and the filter can blind off.',
    action: 'Run SEQ-5001 SWITCH (HPSR / SFL display, filter panel: SWITCH duty filter) to put the standby filter in line; the isolated filter is blown back and becomes the standby. Check that the standby filter dP is low before switching.',
    design: 'Critical priority. Normal clean dP about 0.07 bar.',
    responseTime: '5 minutes',
  },
  'PDI-51002A/HI_ALM': {
    description: 'Differential pressure across filter S-4012A high (> 0.45 bar).',
    probableCause: 'The filter element is fouling with polymer fines (normal build-up over hours). Opening valves downstream (S-4013 / T-5001 side) does not lower the dP across this filter.',
    consequence: 'Gas flow through the filter drops, V-4001 / SAS pressure rises and the filter can blind off.',
    action: 'Run SEQ-5012 SWITCH (HPSR / SFL display, filter panel: SWITCH duty filter) to put the standby filter in line; the isolated filter is blown back and becomes the standby. Check that the standby filter dP is low before switching.',
    design: 'Warning priority. Normal clean dP about 0.07 bar.',
    responseTime: '15 minutes',
  },
  'PDI-51002A/HI_HI_ALM': {
    description: 'Differential pressure across filter S-4012A very high (> 0.8 bar).',
    probableCause: 'The filter element is fouling with polymer fines (normal build-up over hours). Opening valves downstream (S-4013 / T-5001 side) does not lower the dP across this filter.',
    consequence: 'Gas flow through the filter drops, V-4001 / SAS pressure rises and the filter can blind off.',
    action: 'Run SEQ-5012 SWITCH (HPSR / SFL display, filter panel: SWITCH duty filter) to put the standby filter in line; the isolated filter is blown back and becomes the standby. Check that the standby filter dP is low before switching.',
    design: 'Critical priority. Normal clean dP about 0.07 bar.',
    responseTime: '5 minutes',
  },
  'PDI-51002B/HI_ALM': {
    description: 'Differential pressure across filter S-4012B high (> 0.45 bar).',
    probableCause: 'The filter element is fouling with polymer fines (normal build-up over hours). Opening valves downstream (S-4013 / T-5001 side) does not lower the dP across this filter.',
    consequence: 'Gas flow through the filter drops, V-4001 / SAS pressure rises and the filter can blind off.',
    action: 'Run SEQ-5012 SWITCH (HPSR / SFL display, filter panel: SWITCH duty filter) to put the standby filter in line; the isolated filter is blown back and becomes the standby. Check that the standby filter dP is low before switching.',
    design: 'Warning priority. Normal clean dP about 0.07 bar.',
    responseTime: '15 minutes',
  },
  'PDI-51002B/HI_HI_ALM': {
    description: 'Differential pressure across filter S-4012B very high (> 0.8 bar).',
    probableCause: 'The filter element is fouling with polymer fines (normal build-up over hours). Opening valves downstream (S-4013 / T-5001 side) does not lower the dP across this filter.',
    consequence: 'Gas flow through the filter drops, V-4001 / SAS pressure rises and the filter can blind off.',
    action: 'Run SEQ-5012 SWITCH (HPSR / SFL display, filter panel: SWITCH duty filter) to put the standby filter in line; the isolated filter is blown back and becomes the standby. Check that the standby filter dP is low before switching.',
    design: 'Critical priority. Normal clean dP about 0.07 bar.',
    responseTime: '5 minutes',
  },
  'LI-30221/HI_HI_ALM': {
    description: 'Reactor coolant surge tank V-3002 level very high (> 90 %).',
    probableCause: 'Make-up valve LV-30220 / XV-30220 stuck open; strong thermal expansion of the coolant after heating up; I-3007-O not working.',
    consequence: 'Nitrogen blanket volume lost; PSV-30223 (0.7 barg) may lift and water can reach the vent line.',
    action: 'Close XV-30220, put LIC-30221 in MAN with 0 % output, check the coolant temperature (TI-30223) and drain via the manual drain if needed.',
    design: 'Critical priority. Normal level 50 %.',
    responseTime: '5 minutes',
  },
  'LI-30221/HI_ALM': {
    description: 'Surge tank V-3002 level high (> 75 %).',
    probableCause: 'Thermal expansion after heating, make-up valve open too far, level transmitter fault.',
    consequence: 'Reduced expansion volume in the cooling circuit.',
    action: 'Check LIC-30221 and XV-30220; I-3007-O closes the make-up at 70 %.',
    design: 'Warning priority.',
    responseTime: '15 minutes',
  },
  'LI-30221/LO_ALM': {
    description: 'Surge tank V-3002 level low (< 30 %).',
    probableCause: 'Leak in the cooling circuit (jackets, coolers, flanges), loss of polished water, make-up valve closed or stuck.',
    consequence: 'P-3004A/B are tripped at 15 % to prevent running dry – loss of jacket cooling on both reactors.',
    action: 'Check XV-30220 and LV-30220 (I-3007-O opens the make-up at 30 %), verify polished water supply, look for leaks in the circuit.',
    design: 'Warning priority. Make-up start on level low (I-3007-O).',
    responseTime: '10 minutes',
  },
  'LI-30221/LO_LO_ALM': {
    description: 'Surge tank V-3002 level very low (< 15 %).',
    probableCause: 'Large leak or no make-up for a long time.',
    consequence: 'Reactor coolant pumps P-3004A/B trip on low level; reactor temperature can rise quickly – consider polymerization shutdown (I-3001-S).',
    action: 'Restore the make-up, find the leak, restart a P-3004 pump when the level is above 20 %. Watch the reactor temperatures.',
    design: 'Critical priority; same limit as the P-3004A/B dry-run interlock.',
    responseTime: '2 minutes',
  },
  'LI-30221/BAD_PV': {
    description: 'Surge tank radar level LI-30221 has bad status.',
    probableCause: 'Radar failure or wiring fault.',
    consequence: 'LIC-30221 goes to manual; level is not controlled automatically.',
    action: 'Control the make-up manually (XV-30220) and watch the local gauge. Call maintenance.',
    design: 'Instrument fault.',
    responseTime: '10 minutes',
  },
  'PIC-30222/HI_ALM': {
    description: 'Surge tank nitrogen blanket pressure high (> 0.6 barg).',
    probableCause: 'Thermal expansion of the coolant, PIC-30222 output too high, N2 valve stuck.',
    consequence: 'PSV-30223 lifts at 0.7 barg.',
    action: 'Check PIC-30222 output and the nitrogen valve PV-30220B; reduce the N2 supply.',
    design: 'Normal operating pressure 0.5 barg.',
    responseTime: '10 minutes',
  },
  'PIC-30222/LO_ALM': {
    description: 'Surge tank nitrogen blanket pressure low (< 0.35 barg).',
    probableCause: 'Nitrogen supply lost, PV-30220B closed, leak at the vessel.',
    consequence: 'Water at the top of the reactor jackets is no longer guaranteed (pump failure) – gas pockets possible.',
    action: 'Check the nitrogen header, PV-30220B and PIC-30222 (AUTO).',
    design: 'Warning priority.',
    responseTime: '10 minutes',
  },
  'P-3004A/INTERLOCK_ALM': {
    description: 'Pump P-3004A stopped by an interlock.',
    probableCause: 'Surge tank V-3002 level below 15 %.',
    consequence: 'No coolant circulation; both reactors lose jacket cooling.',
    action: 'Open the P-3004A detail display, find the First Out condition, restore the level above 20 %, then start P-3004A or the stand-by P-3004B.',
    design: 'Dry-run protection.',
    responseTime: '2 minutes',
  },
  'P-3004B/INTERLOCK_ALM': {
    description: 'Pump P-3004B stopped by an interlock.',
    probableCause: 'Surge tank V-3002 level below 15 %.',
    consequence: 'No coolant circulation.',
    action: 'Restore the V-3002 level and restart a P-3004 pump.',
    design: 'Dry-run protection.',
    responseTime: '2 minutes',
  },
  'CTLR1/COMM': {
    description: 'Controller CTLR1 network failure.',
    probableCause: 'Cable, switch or port failure.',
    consequence: 'Loss of redundancy (one network) or loss of view (both).',
    action: 'Open DeltaV Diagnostics; inform the IT/control system engineer.',
    design: 'Redundant 100 Mbit control network.',
    responseTime: '15 minutes',
  },
  'OPS1/COMM': {
    description: 'Workstation OPS1 network failure.',
    probableCause: 'Cable, switch or port failure.',
    consequence: 'Loss of redundancy.',
    action: 'Inform IT / control system engineer.',
    design: 'Redundant control network.',
    responseTime: '15 minutes',
  },
};

const KEY = 'ots.alarmhelp.v1';
export function getHelp(id: string): AlarmHelp | null {
  let ov: Record<string, AlarmHelp> = {};
  try {
    ov = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    /* ignore */
  }
  return ov[id] ?? ALARM_HELP[id] ?? null;
}
export function saveHelp(id: string, help: AlarmHelp): void {
  let ov: Record<string, AlarmHelp> = {};
  try {
    ov = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    /* ignore */
  }
  ov[id] = help;
  try {
    localStorage.setItem(KEY, JSON.stringify(ov));
  } catch {
    /* ignore */
  }
}
