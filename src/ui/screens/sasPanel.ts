import type { App } from '../app';
import { fmt, h } from '../dom';
import type { SasSequence } from '../../scenarios/sasSequence';

/** Bedieningspaneel voor de SAS-sequenties (A/B): status, stap, timer, melding, Start/Stop/Continue. */
export function sasPanel(app: App): { el: HTMLElement; update(): void } {
  const rows = (['A', 'B'] as const).map((k) => {
    const st = h('span', { class: 'sas-st' }), step = h('div', { class: 'sas-step' }), msg = h('div', { class: 'sas-msg' });
    const bStart = h('button', { class: 'ots-btn', onclick: () => seq(k).start() }, 'Start');
    const bStop = h('button', { class: 'ots-btn', onclick: () => seq(k).stop() }, 'Stop');
    const bCont = h('button', { class: 'ots-btn accent', onclick: () => seq(k).answer('CONTINUE') }, 'Continue');
    const bAbort = h('button', { class: 'ots-btn', onclick: () => seq(k).answer('STOP') }, 'Stop');
    const prompt = h('div', { class: 'cat-prompt hidden' }, h('div', { class: 'sas-q' }), bCont, bAbort);
    const el = h('div', { class: 'sas-row' }, h('div', { class: 'sas-h' }, h('b', null, `SAS ${k}`), ` (S-44001${k})  `, st, h('span', { class: 'sas-btns' }, bStart, bStop)), step, msg, prompt);
    return { k, el, st, step, msg, prompt, bStart, bStop };
  });
  const seq = (k: 'A' | 'B'): SasSequence => app.cat.degas.seq[k];
  const el = h('div', { class: 'sas-panel' }, h('div', { class: 'sas-title' }, 'SAS sequence (lock hoppers HP → LP)'),
    ...rows.map((r) => r.el),
    h('div', { class: 'sas-foot' }, h('button', { class: 'ots-btn', onclick: () => app.cat.degas.startAll() }, 'Start both'), h('button', { class: 'ots-btn', onclick: () => app.cat.degas.stopAll() }, 'Stop both')));
  return {
    el,
    update() {
      for (const r of rows) {
        const q = seq(r.k);
        r.st.textContent = q.state === 'RUN' ? 'RUNNING' : q.state === 'PROMPT' ? 'WAITING FOR OPERATOR' : q.state === 'ESTOP' ? 'EMERGENCY STOP' : q.state === 'STOPPED' ? 'STOPPED' : 'IDLE';
        r.st.className = `sas-st ${q.state}`;
        r.step.textContent = q.state === 'RUN' || q.state === 'PROMPT' ? `Step ${q.idx}/${q.steps.length - 1}  ${q.step.text}  (${fmt(q.t, 0)} s)` : '';
        r.msg.textContent = q.message ? `${q.message}  · cycles ${q.cycles}${q.cycles ? ` · last ${fmt(q.cycleTime, 0)} s` : ''}` : `cycles ${q.cycles}`;
        r.prompt.classList.toggle('hidden', q.state !== 'PROMPT');
        const pq = r.prompt.firstElementChild as HTMLElement; if (q.prompt && pq.textContent !== q.prompt) pq.textContent = q.prompt;
        (r.bStart as HTMLButtonElement).disabled = q.running; (r.bStop as HTMLButtonElement).disabled = !q.running;
      }
    },
  };
}
