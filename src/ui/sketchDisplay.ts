import type { App } from './app';
import { h, makeStage, s, toast } from './dom';
import { aiGem, controlValveGem, lineControlValveGem, lineValveGem, motorGem, pidGem, selectorGem, valveGem, type Gem } from './gems';
import type { DisplayDef } from './displays';
import type { Item, Sketch } from '../scenarios/sketch';

const K = 1.5;
const k = (n: number): number => Math.round(n * K * 10) / 10;
export const MEDIA: Record<string, [string, string]> = {
  air: ['#4f9fd0', 'Air'], hc: ['#c9a100', 'Hydrocarbon liquid / slurry'], gas: ['#c0392b', 'Hydrocarbon gas / vent'], pw: ['#2f6fdb', 'Water / cooling water'], n2: ['#2e9a4b', 'Nitrogen'],
  cat: ['#a23fb0', 'Catalyst / co-catalyst'], pow: ['#b0804a', 'Polymer powder'], ste: ['#e07b1a', 'Steam / hot oil'], fl: ['#7a1f1f', 'Flare'], an: ['#1aa6b7', 'Analyser sample'], sol: ['#7d8f1f', 'Solvent / LSR / HSR'],
};
const pipeEl = (pts: number[], th?: boolean, dash?: boolean, c?: string, arr?: boolean): SVGElement => {
  const d = pts.map((v, i) => (i % 2 === 0 ? (i === 0 ? 'M ' : 'L ') : '') + k(v) + (i % 2 === 0 ? ' ' : ' ')).join('').trim();
  const g = s('g', { class: `pipe${th ? ' thick' : ''}${dash ? ' dashed' : ''}${c ? ' pc-' + c : ''}` }, s('path', { d, class: 'pipe-out' }), s('path', { d, class: 'pipe-in' }));
  if (arr && pts.length >= 4) {
    const n = pts.length, x2 = k(pts[n - 2]), y2 = k(pts[n - 1]), x1 = k(pts[n - 4]), y1 = k(pts[n - 3]);
    const ux = Math.sign(x2 - x1), uy = Math.sign(y2 - y1), ax = x2 - ux * 8, ay = y2 - uy * 8;
    g.append(s('polygon', { points: `${x2},${y2} ${ax - uy * 6},${ay + ux * 6} ${ax + uy * 6},${ay - ux * 6}`, class: 'pipe-arrow' }));
  }
  return g;
};
const txt = (x: number, y: number, t: string, cls = 'glabel', anchor = 'start'): SVGElement => s('text', { x: k(x), y: k(y), class: cls, 'text-anchor': anchor }, t);

function shape(it: Item, sw = 1400): SVGElement[] {
  switch (it.t) {
    case 'pipe': return [pipeEl(it.p, it.th, it.dash, it.c, it.arr)];
    case 'port': {
      const w = 34, hh = 16, x = k(it.x), y = k(it.y);
      const tip = it.d === 'r' ? `${x + w},${y + hh / 2} ${x + w - 8},${y} ${x + w - 8},${y + hh}` : `${x},${y + hh / 2} ${x + 8},${y} ${x + 8},${y + hh}`;
      const right = it.x > sw / 2;
      const g = s('g', { class: it.to ? 'port-g navlink' : 'port-g', 'data-to': it.to ?? '' }, s('rect', { x, y, width: w, height: hh, class: 'port' }), s('polygon', { points: tip, class: 'port-tip' }),
        s('text', { x: right ? x + w : x, y: y - 4, class: 'glabel dim', 'text-anchor': right ? 'end' : 'start' }, it.l));
      return [g];
    }
    case 'ves': {
      const x = k(it.x), y = k(it.y), w = k(it.w), hh = k(it.h);
      const tx = x + w / 2, ty = it.s === 'drum' || it.s === 'box' || it.s === 'tank' || it.s === 'col' ? y + hh / 2 + 4 : it.s === 'deg' ? y + hh * 0.3 : y + hh * 0.35;
      let body: SVGElement[];
      if (it.s === 'cone') body = [s('path', { d: `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + hh * 0.45} L ${x + w / 2 + 6} ${y + hh} L ${x + w / 2 - 6} ${y + hh} L ${x} ${y + hh * 0.45} Z`, class: 'vessel' })];
      else if (it.s === 'deg') {
        // wijde top, kegelovergangen naar smallere secties en onderin een uitloop
        const a = y + hh * 0.5, b = y + hh * 0.62, c = y + hh * 0.8, d = y + hh * 0.9, n1 = w * 0.18, n2 = w * 0.34, mx = x + w / 2;
        body = [s('path', { d: `M ${x} ${y + 14} Q ${x} ${y} ${x + 14} ${y} L ${x + w - 14} ${y} Q ${x + w} ${y} ${x + w} ${y + 14} L ${x + w} ${a} L ${mx + w / 2 - n1} ${b} L ${mx + w / 2 - n1} ${c} L ${mx + w / 2 - n2} ${d} L ${mx + 8} ${y + hh} L ${mx - 8} ${y + hh} L ${mx - w / 2 + n2} ${d} L ${mx - w / 2 + n1} ${c} L ${mx - w / 2 + n1} ${b} L ${x} ${a} Z`, class: 'vessel' })];
      }
      else if (it.s === 'hop') body = [s('path', { d: `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + hh * 0.5} L ${x + w / 2 + 5} ${y + hh} L ${x + w / 2 - 5} ${y + hh} L ${x} ${y + hh * 0.5} Z`, class: 'vessel' })];
      else if (it.s === 'drum') body = [s('rect', { x, y, width: w, height: hh, rx: Math.min(hh / 2, 40), class: 'vessel' })];
      else if (it.s === 'box') body = [s('rect', { x, y, width: w, height: hh, class: 'vessel' })];
      else body = [s('rect', { x, y, width: w, height: hh, rx: Math.min(w / 2, 22), class: 'vessel' })];
      return [...body, s('text', { x: tx, y: ty, class: 'glabel b', 'text-anchor': 'middle' }, it.l)];
    }
    case 'hx': {
      const x = k(it.x), y = k(it.y);
      return [s('circle', { cx: x, cy: y, r: 15, class: 'vessel' }), s('path', { d: `M ${x - 10} ${y + 6} L ${x - 4} ${y - 6} L ${x + 4} ${y + 6} L ${x + 10} ${y - 6}`, class: 'hxz' }), ...(it.l ? [txt(it.x - 14, it.y + 30, it.l, 'glabel b')] : [])];
    }
    case 'pump': {
      const x = k(it.x), y = k(it.y);
      return [s('circle', { cx: x, cy: y, r: 13, class: 'vessel' }), s('path', { d: `M ${x} ${y - 13} L ${x + 14} ${y - 13} L ${x + 14} ${y - 4}`, class: 'pout2' }), ...(it.l ? [txt(it.x - 14, it.y + 28, it.l, 'glabel b')] : [])];
    }
    case 'comp': {
      const x = k(it.x), y = k(it.y);
      return [s('polygon', { points: `${x - 14},${y - 18} ${x + 14},${y - 9} ${x + 14},${y + 9} ${x - 14},${y + 18}`, class: 'vessel' }), ...(it.l ? [txt(it.x - 16, it.y + 32, it.l, 'glabel b')] : [])];
    }
    case 'xs': {
      const x = k(it.x), y = k(it.y);
      return [s('circle', { cx: x, cy: y, r: 11, class: 'vessel' }), s('path', { d: `M ${x - 7} ${y - 7} L ${x + 7} ${y + 7} M ${x + 7} ${y - 7} L ${x - 7} ${y + 7}`, class: 'hxz' }), ...(it.l ? [txt(it.x + 14, it.y + 4, it.l, 'glabel b')] : [])];
    }
    case 'tile': {
      const x = k(it.x), y = k(it.y), w = k(it.w), hh = k(it.h);
      return [s('g', { class: 'port-g navlink tile-g', 'data-to': it.to }, s('rect', { x, y, width: w, height: hh, rx: 6, class: 'tile' }),
        s('text', { x: x + w / 2, y: y + hh / 2 - (it.sub ? 2 : -4), class: 'glabel b tile-t', 'text-anchor': 'middle' }, it.l),
        ...(it.sub ? [s('text', { x: x + w / 2, y: y + hh / 2 + 14, class: 'glabel dim', 'text-anchor': 'middle' }, it.sub)] : []))];
    }
    case 'txt': return [txt(it.x, it.y, it.l, it.c ?? 'glabel b')];
    case 'zone': return [s('rect', { x: k(it.x), y: k(it.y), width: k(it.w), height: k(it.h), class: 'zone2' }), ...(it.l ? [txt(it.x + 8, it.y + 16, it.l, 'glabel b')] : [])];
    default: return [];
  }
}

/** bouwt een DisplayDef uit een Sketch (leidingen/vaten onder, gems erboven) */
export function sketchDisplay(sk: Sketch, opts: { level?: 1 | 2 | 3 | 4; parent?: string; revisions?: string[]; extraUnits?: string[] } = {}): DisplayDef {
  return {
    id: sk.id, nav: sk.nav, title: sk.title, revisions: opts.revisions ?? ['REV.1  29-11-26'], unit: sk.unit, units: opts.extraUnits, level: opts.level ?? sk.level ?? 2, parent: opts.parent ?? sk.parent ?? 'OVERVIEW',
    build(app) {
      const W = k(sk.w), H = k(sk.h) + 28;
      const { outer, stage } = makeStage(W, H);
      const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pid-svg' });
      const gems: Gem[] = [];
      const order: Item['t'][] = ['zone', 'pipe', 'ves', 'hx', 'pump', 'comp', 'xs', 'tile', 'port', 'txt', 'g'];
      const grp = s('g', { transform: `translate(0,${-60 * K})` });
      for (const t of order) for (const it of sk.items) if (it.t === t) grp.append(...shape(it, sk.w));
      svg.append(grp);
      for (const it of sk.items) {
        if (it.t === 'led' || it.t === 'val' || it.t === 'btn' || it.t === 'stp') { const sg = sigGem(app, it, k(it.x), k(it.y - 60)); gems.push(sg); stage.append(sg.el); continue; }
        if (it.t !== 'g') continue;
        const x = k(it.x), y = k(it.y - 60);
        let g: Gem;
        if (it.k === 'ai') g = aiGem(app, it.tag, x, y);
        else if (it.k === 'pid') g = pidGem(app, it.tag, x, y);
        else if (it.k === 'xv') g = valveGem(app, it.tag, x, y, { vertical: it.v });
        else if (it.k === 'lv') g = lineValveGem(app, it.tag, x, y, !!it.v);
        else if (it.k === 'lc') g = lineControlValveGem(app, it.tag, x, y, !!it.v, it.l ?? it.tag, () => app.plant.pid(it.ref!).out);
        else if (it.k === 'mot') g = motorGem(app, it.tag, x, y);
        else if (it.k === 'sel') g = selectorGem(app, it.tag, x, y, ['Normal', 'Alt']);
        else g = controlValveGem(app, it.tag, x, y, { label: it.l, pos: () => app.plant.pid(it.ref!).out });
        gems.push(g); stage.append(g.el);
      }
      // niveaubalk (donkerblauw) met percentage in elk vat waarvoor een niveaumeting op het scherm staat
      for (const b of levelBars(app, sk)) { gems.push(b); stage.append(b.el); }
      for (const el of Array.from(svg.querySelectorAll('.port-g[data-to]'))) {
        const to = el.getAttribute('data-to');
        if (to) el.addEventListener('click', () => app.showDisplay(to));
      }
      // L2/L3-label en medialegenda
      const lvl = opts.level ?? sk.level ?? 2;
      const used = [...new Set(sk.items.filter((i) => i.t === 'pipe' && i.c).map((i) => (i as { c: string }).c))];
      const badge = h('div', { class: `lvl-badge lvl${lvl}` }, h('b', null, `L${lvl}`), lvl === 2 ? ' AREA OVERVIEW' : ' DETAIL');
      const legend = used.length ? h('div', { class: 'media-legend' }, ...used.map((m) => h('div', null, h('i', { style: `background:${MEDIA[m]?.[0] ?? '#888'}` }), MEDIA[m]?.[1] ?? m))) : null;
      stage.classList.add(`lvl${lvl}`);
      stage.prepend(svg);
      stage.append(badge); if (legend) stage.append(legend);
      return { el: outer, gems, update: () => undefined };
    },
  };
}
void h;

/** BMS-HMI-elementen: lamp, waardeveld en drukknop op basis van app.cat.act.sig */
function sigGem(app: App, it: Extract<Item, { t: 'led' | 'val' | 'btn' | 'stp' }>, x: number, y: number): Gem {
  const act = app.cat.act;
  if (it.t === 'led') {
    const lamp = h('i', { class: `sig-lamp sl-${it.c ?? 'g'}` });
    const el = h('div', { class: 'sig-led', style: `left:${x}px;top:${y}px` }, lamp, h('span', null, it.l));
    return { el, refresh: () => { const f = act.sig[it.k]; lamp.classList.toggle('on', !!(f && f())); } };
  }
  if (it.t === 'stp') {
    const el = h('div', { class: 'sig-step', style: `left:${x}px;top:${y}px;width:${k(it.w)}px;height:${k(it.h)}px` }, it.l);
    return { el, refresh: () => { const f = act.sig[it.k]; el.classList.toggle('on', !!(f && f())); } };
  }
  if (it.t === 'val') {
    const v = h('b', { class: 'sig-v' });
    const el = h('div', { class: 'sig-val', style: `left:${x}px;top:${y}px;${it.w ? `width:${it.w}px` : ''}` }, h('span', null, it.l), v, it.u ? h('em', null, it.u) : '');
    return { el, refresh: () => { const f = act.sig[it.k]; v.textContent = f ? String(f()) : '—'; } };
  }
  const b = h('button', { class: 'sig-btn', style: `left:${x}px;top:${y}px;${it.w ? `width:${it.w}px` : ''}`, title: it.tag }, it.l);
  b.addEventListener('click', () => { const r = app.plant.dc(it.tag).setSp(1); if (!r.ok) toast(r.reason ?? 'Refused', 'error'); });
  return { el: b, refresh: () => undefined };
}


/** koppelt elk vat aan de dichtstbijzijnde niveaumeting (LI/LIC/LT/LC/LB) op hetzelfde scherm; een beschrijving met de vat-tag wint altijd */
const LEVEL_RE = /^L(I|IC|T|C|IR|B)-/;
function levelBars(app: App, sk: Sketch): Gem[] {
  const vessels = sk.items.filter((i): i is Extract<Item, { t: 'ves' }> => i.t === 'ves');
  const meas = sk.items.filter((i): i is Extract<Item, { t: 'g' }> => i.t === 'g' && (i.k === 'ai' || i.k === 'pid') && i.x > 0 && LEVEL_RE.test(i.tag));
  const pairs: { v: number; m: number; score: number }[] = [];
  vessels.forEach((v, vi) => {
    const name = v.l.split(' ')[0];
    meas.forEach((m, mi) => {
      const desc = app.plant.mod(m.tag)?.description ?? '';
      const dist = Math.hypot(m.x + 50 - (v.x + v.w / 2), m.y + 12 - (v.y + v.h / 2));
      if (desc.includes(name)) pairs.push({ v: vi, m: mi, score: 10000 - dist });
      else if (dist < 260) pairs.push({ v: vi, m: mi, score: -dist });
    });
  });
  pairs.sort((a, b) => b.score - a.score);
  const usedV = new Set<number>(), usedM = new Set<number>(), out: Gem[] = [];
  for (const pr of pairs) {
    if (usedV.has(pr.v) || usedM.has(pr.m)) continue;
    usedV.add(pr.v); usedM.add(pr.m);
    const v = vessels[pr.v], tag = meas[pr.m].tag, mod = app.plant.mod(tag);
    if (!mod) continue;
    const get = (): { pv: number; lo: number; hi: number } => {
      if (mod.kind === 'PID') { const p = app.plant.pid(tag); return { pv: p.pv, lo: p.lo, hi: p.hi }; }
      const a = app.plant.ai(tag); return { pv: a.pv, lo: a.lo, hi: a.hi };
    };
    const narrow = v.w < 60, part = v.s === 'cone' || v.s === 'hop' || v.s === 'deg';
    const top = v.y + v.h * (part ? 0.1 : 0.14), hgt = v.h * (part ? 0.34 : 0.62);
    const bx = narrow ? v.x + v.w + 4 : v.x + v.w - 18;
    const fill = h('div', { class: 'vlvl-fill' });
    const txt = h('div', { class: 'vlvl-txt' });
    const el = h('div', { class: 'vlvl', title: `${v.l}: level ${tag}`, style: `left:${k(bx)}px;top:${k(top - 60)}px;height:${k(hgt)}px` }, h('div', { class: 'vlvl-bar' }, fill), txt);
    el.addEventListener('click', () => app.openFaceplate(tag));
    out.push({ el, refresh: () => {
      const { pv, lo, hi } = get();
      const pct = Math.max(0, Math.min(100, ((pv - lo) / (hi - lo || 1)) * 100));
      fill.style.height = pct + '%';
      txt.textContent = `${pct.toFixed(1)} %`;
    } });
  }
  return out;
}
