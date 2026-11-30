import { GC_ANALYSIS, GC_CYCLE } from '../scenarios/reactorInstruments';
import type { App } from './app';
import { h, toast } from './dom';
import type { DisplayDef, DisplayInstance } from './displays';

const mmss = (s: number): string => { const v = Math.max(0, Math.round(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

/** HTML-paneel dat in de stage van een schetsscherm wordt gelegd (stage-pixels) */
function overlay(base: DisplayDef, mk: (app: App) => { el: HTMLElement; refresh(): void }, pos: { left: number; top: number; width: number }): DisplayDef {
  return {
    ...base,
    build(app): DisplayInstance {
      const inst = base.build(app);
      const stage = inst.el.querySelector('.stage') as HTMLElement | null;
      const p = mk(app);
      p.el.style.cssText = `position:absolute;left:${pos.left}px;top:${pos.top}px;width:${pos.width}px`;
      stage?.append(p.el);
      p.refresh();
      return { ...inst, update: () => { inst.update(); p.refresh(); } };
    },
  };
}

/** Bediening en status van de monsterlijn-sequenties SEQ-4052 / SEQ-4152 */
export function withSamplePanel(base: DisplayDef): DisplayDef {
  return overlay(base, (app) => {
    const rows = app.cat.sample.map((l) => {
      const st = h('span', { class: 'sq-st' }), step = h('div', { class: 'sq-step' }), info = h('div', { class: 'sq-info' });
      const run = (c: string) => () => { const r = l.seq.run(c); if (!r.ok) toast(r.reason ?? 'Command refused', 'error'); app.flag(`em:${l.seq.tag}:${c}`); };
      const el = h('div', { class: 'sq-row' },
        h('div', { class: 'sq-h' }, h('b', null, `${l.seq.tag} – ${l.n === 0 ? 'R-3001' : 'R-3002'}`), st),
        step, info,
        h('div', { class: 'gd-btns' },
          h('button', { class: 'ots-btn accent', onclick: run('START') }, 'START sampling'),
          h('button', { class: 'ots-btn', onclick: run('STOP') }, 'STOP (cleaning)'),
          h('button', { class: 'ots-btn', onclick: run('ABORT') }, 'ABORT'),
          h('button', { class: 'ots-btn', onclick: () => app.openFaceplate(l.seq.tag) }, 'Faceplate')));
      return { el, refresh: () => {
        const s = l.seq;
        st.textContent = s.state === 'Running' ? (s.stepIndex === 2 ? 'SAMPLING' : 'RUNNING') : s.state === 'Failed' ? 'FAILED' : 'IDLE';
        st.className = `sq-st ${s.state === 'Failed' ? 'bad' : s.state === 'Running' ? 'on' : ''}`;
        const lab = s.stepLabels[Math.min(s.stepIndex, s.stepLabels.length - 1)]?.label ?? '';
        step.textContent = s.state === 'Running' ? `Step ${s.stepIndex + 1}: ${lab}` : s.state === 'Failed' ? `Failed: ${s.errorText}` : 'Sequence not running – no samples reach the GC';
        info.textContent = `${l.isol.tag} ${l.isol.deviceState} · ${l.ball.tag} ${l.ball.deviceState} · ${l.pTag} ${app.plant.ai(l.pTag).pv.toFixed(2)} barg · strokes ${l.strokes} · ${l.phase} · GC line ${l.ok() ? 'OK' : 'NOT available'}`;
      } };
    });
    const el = h('div', { class: 'sq-panel' }, h('div', { class: 'sq-title' }, 'Sample flasher sequences (the sequence runs all the time during production)'), ...rows.map((r) => r.el));
    return { el, refresh: () => rows.forEach((r) => r.refresh()) };
  }, { left: 900, top: 820, width: 580 });
}

/** Tabel met alle GC-componenten per reactor + status van de monsterronde */
export function withGcPanel(base: DisplayDef): DisplayDef {
  return overlay(base, (app) => {
    const body = h('tbody');
    const el = h('div', { class: 'sq-panel gc' }, h('div', { class: 'sq-title' }, `GC analysis (sample every ${GC_CYCLE / 60} min + ${GC_ANALYSIS / 60} min analysis time – values are 5–20 min old)`),
      h('table', { class: 'areas' }, h('thead', null, h('tr', null, h('th', null, 'Component'), h('th', null, 'R-3001 (AE-40060)'), h('th', null, 'R-3002 (AE-50100)'))), body));
    const ai = (t: string): number => app.plant.ai(t).pv;
    return { el, refresh: () => {
      const st = app.cat.startup, t = app.plant.clock.elapsed;
      const status = (n: 0 | 1): string => {
        const g = st.gc[n];
        if (!st.sampleOk[n]()) return 'NO SAMPLE – start SEQ-' + (n === 0 ? '4052' : '4152');
        if (g.snap) return `analysing – result in ${mmss(g.resultAt - t)}`;
        return `waiting – next sample in ${mmss(g.sampleAt - t)}`;
      };
      const age = (n: 0 | 1): string => (st.gc[n].lastAt < 0 ? 'no analysis yet' : `${mmss(t - st.gc[n].lastAt)} ago`);
      const row = (name: string, a: string, b: string, d = 3, eu = 'mol%'): HTMLElement => h('tr', null, h('td', null, name), h('td', null, `${ai(a).toFixed(d)} ${eu}`), h('td', null, `${ai(b).toFixed(d)} ${eu}`));
      body.replaceChildren(
        row('Ethylene C2=', 'AE-40060A', 'AE-50100A', 2),
        row('Hydrogen H2', 'AE-40060B', 'AE-50100B'),
        row('Hexene C6=', 'AE-40060C', 'AE-50100C'),
        row('H2/C2= ratio', 'AY-40061', 'AY-50101', 3, 'mol/mol'),
        row('C6=/C2= ratio', 'AY-40062', 'AY-50102', 3, 'mol/mol'),
        row('C2= calculated (no delay)', 'AY-40063', 'AY-50103', 2),
        h('tr', null, h('td', null, 'Last analysis'), h('td', null, age(0)), h('td', null, age(1))),
        h('tr', null, h('td', null, 'GC status'), h('td', null, status(0)), h('td', null, status(1))),
      );
    } };
  }, { left: 600, top: 700, width: 800 });
}

/** Bediening van een filter-wisselsequentie (SEQ-5001 HP-filters S-4001A/B, SEQ-5012 LP guard filters S-4012A/B) */
export function withFilterPanel(base: DisplayDef, idx: 0 | 1, pos: { left: number; top: number; width: number }): DisplayDef {
  return overlay(base, (app) => {
    const f = app.cat.filters[idx];
    const st = h('span', { class: 'sq-st' }), step = h('div', { class: 'sq-step' }), info = h('div', { class: 'sq-info' });
    const run = (c: string) => () => { const r = f.seq.run(c); if (!r.ok) toast(r.reason ?? 'Command refused', 'error'); app.flag(`em:${f.seq.tag}:${c}`); };
    const el = h('div', { class: 'sq-panel' }, h('div', { class: 'sq-title' }, `${f.name} filter changeover – ${f.seq.tag}`),
      h('div', { class: 'sq-row' }, h('div', { class: 'sq-h' }, h('b', null, f.seq.tag), st), step, info,
        h('div', { class: 'gd-btns' },
          h('button', { class: 'ots-btn accent', onclick: run('SWITCH') }, 'SWITCH duty filter'),
          h('button', { class: 'ots-btn', onclick: run('START') }, 'START (A in line)'),
          h('button', { class: 'ots-btn', onclick: run('STOP') }, 'STOP'),
          h('button', { class: 'ots-btn', onclick: () => app.openFaceplate(f.seq.tag) }, 'Faceplate'))));
    return { el, refresh: () => {
      const s = f.seq;
      const inLine = app.plant.dc(f.tags.inl[f.duty]).pv === 1;
      st.textContent = s.state === 'Running' ? 'RUNNING' : s.state === 'Failed' ? 'FAILED' : inLine ? 'IN SERVICE' : 'IDLE';
      st.className = `sq-st ${s.state === 'Failed' ? 'bad' : s.state === 'Running' || inLine ? 'on' : ''}`;
      const lab = s.stepLabels[Math.min(s.stepIndex, s.stepLabels.length - 1)]?.label ?? '';
      step.textContent = s.state === 'Running' ? `Step ${s.stepIndex + 1}: ${lab}` : s.state === 'Failed' ? `Failed: ${s.errorText}` : inLine ? 'Duty filter in line – no changeover running' : 'No filter in line';
      info.textContent = `Duty filter: ${f.duty ? 'B' : 'A'} · dP A ${app.plant.ai(f.tags.pdi[0]).pv.toFixed(2)} / B ${app.plant.ai(f.tags.pdi[1]).pv.toFixed(2)} bar (warning at 0.45) – SWITCH when dP rises`;
    } };
  }, pos);
}
