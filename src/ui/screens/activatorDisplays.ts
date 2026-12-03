import { ACT_SKETCHES } from '../../scenarios/screens/activator';
import { UNIT_ACT } from '../../scenarios/activator';
import { AlarmTable } from '../alarmUi';
import { h } from '../dom';
import type { DisplayDef, DisplayInstance } from '../displays';
import { sketchDisplay } from '../sketchDisplay';

/** BMS-alarmen: schetsscherm + alarmtabel van de unit ACT (alle BMS-trips, filter en sequentie) */
const base = sketchDisplay(ACT_SKETCHES.find((k) => k.id === 'BMS-ALM')!);
export const bmsAlarmsDisplay: DisplayDef = {
  ...base,
  build(app): DisplayInstance {
    const inst = base.build(app);
    const stage = inst.el.querySelector('.stage') as HTMLElement | null;
    const table = new AlarmTable(app, () => [...app.alarms.alarms.values()].filter((a) => a.def.unit === UNIT_ACT && a.def.priority !== 'LOG').sort((a, b) => b.timeIn - a.timeIn), ['ack', 'time', 'module', 'param', 'message', 'priority'], { empty: 'No alarms on the activator package' });
    const wrap = h('div', { class: 'sq-panel', style: 'position:absolute;left:60px;top:250px;width:1500px' }, h('div', { class: 'sq-title' }, 'Active alarms – catalyst activator package PK-2002'), table.el);
    stage?.append(wrap);
    table.refresh();
    return { ...inst, update: () => { inst.update(); table.refresh(); } };
  },
};
