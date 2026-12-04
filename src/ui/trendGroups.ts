import { fmtTime } from '../dcs/clock';
import type { App } from './app';
import { clear, fmt, h } from './dom';
import { COLORS, TrendChart } from './trend';
import type { View } from './wm';

/**
 * Vaste trendgroepen per interessegebied (zoals de oorspronkelijke OTS): de operator kiest een gebied, geen losse tags.
 * Elke pen krijgt een eigen schaal (lo..hi) zodat verschillende eenheden in één venster leesbaar blijven; SP's zijn gestippeld.
 */
export interface Pen { tag: string; kind: 'AI' | 'PV' | 'SP'; label: string; lo: number; hi: number }
export interface TrendGroup { id: string; title: string; note: string; span: number; pens: Pen[] }

const ai = (tag: string, label: string, lo: number, hi: number): Pen => ({ tag, kind: 'AI', label, lo, hi });
const pv = (tag: string, label: string, lo: number, hi: number): Pen => ({ tag, kind: 'PV', label, lo, hi });
const sp = (tag: string, label: string, lo: number, hi: number): Pen => ({ tag, kind: 'SP', label, lo, hi });

export const penPath = (p: Pen): string => (p.kind === 'AI' ? `${p.tag}/AI1/OUT.CV` : `${p.tag}/PID1/${p.kind}.CV`);

const reactor = (n: 1 | 2): TrendGroup => {
  const r = n === 1;
  return {
    id: r ? 'R1' : 'R2', title: `Reactor R-300${n}`, span: 3600,
    note: 'Pompstroom (≈ dichtheid), temperatuur en solids horen bij elkaar: stijgende solids → hogere stroom; stroom > 285 A = alarm. C2= uit de GC loopt 20 min achter.',
    pens: [
      ai(r ? 'II-30341' : 'II-30342', 'Pomp A', 100, 340), ai(r ? 'TI-30130' : 'TI-30170', 'T reactor °C', 75, 95),
      ai(r ? 'XI-30132' : 'XI-30172', 'Solids %wt', 0, 45), ai(r ? 'AE-40060A' : 'AE-50100A', 'C2= GC mol%', 0, 10),
      ai(r ? 'FI-30065' : 'FI-30066', 'Kat. kg/h', 0, 3), ai(r ? 'JI-30001' : 'JI-30002', 'Prod. t/h', 0, 30),
    ],
  };
};
const feeds = (n: 1 | 2): TrendGroup => {
  const b = n === 1 ? 101 : 141;
  return {
    id: `F${n}`, title: `Voedingen R-300${n}`, span: 3600,
    note: 'Kernset bij opstart: eerst HSR/LSR, dan H2, dan C2= (pas ná TEAL en katalysator), hexeen als laatste. Stippellijn = SP.',
    pens: [
      pv(`FIC-30${b}`, 'HSR kg/h', 0, 40000), pv(`FIC-30${b + 2}`, 'LSR kg/h', 0, 20000), pv(`FIC-30${b + 1}`, 'C2= kg/h', 0, 12000),
      pv(`FIC-30${b + 3}`, 'H2 hoog', 0, 20), pv(`FIC-30${b + 4}`, 'Hexeen kg/h', 0, 1500), ai(n === 1 ? 'FT-30080' : 'FT-30081', 'TEAL kg/h', 0, 3),
    ],
  };
};

const startup = (n: 1 | 2): TrendGroup => {
  const r = n === 1, f = r ? 101 : 141;
  return {
    id: `S${n}`, title: `Opstart R-300${n}`, span: 7200,
    note: 'Opstartvenster: ethyleen- en waterstofvoeding naast de GC-resultaten. De berekende C2= (geen vertraging) loopt vooruit op de GC (trapvormig, 15 min ronde + 5 min analyse): stop de voeding op de berekende waarde.',
    pens: [
      ai(r ? 'AY-40063' : 'AY-50103', 'C2= berekend mol%', 0, 10), ai(r ? 'AE-40060A' : 'AE-50100A', 'C2= GC mol%', 0, 10),
      pv(`FIC-30${f + 1}`, 'C2= flow kg/h', 0, 4000), ai(r ? 'AE-40060B' : 'AE-50100B', 'H2 GC mol%', 0, 0.1),
      pv(`FIC-30${f + 7}`, 'H2 laag kg/h', 0, 2), ai(r ? 'FT-30080' : 'FT-30081', 'TEAL kg/h', 0, 6), ai(r ? 'QY-30081' : 'QY-30082', 'TEAL inv. kg', 0, 20), ai(r ? 'TI-30130' : 'TI-30170', 'T °C', 75, 95),
    ],
  };
};

export const TREND_GROUPS: TrendGroup[] = [
  startup(1), startup(2), reactor(1), reactor(2), feeds(1), feeds(2),
  {
    id: 'ACT1', title: 'Activator: temperatuur', span: 86400,
    note: 'Activatiecyclus PK-2002: bedtemperatuur (PV en SP van de sequentie, max. 3 °C afwijking in de houdfase), middelste en bovenste thermokoppel, uitlaat- en voorverwarmertemperatuur, fluidisatiesnelheid en activatiegraad. Het profiel is: opwarmen, houden, afkoelen in lucht tot 300 °C, dan in stikstof tot < 100 °C.',
    pens: [
      pv('TCSA-20113', 'Bed T °C', 0, 1000), sp('TCSA-20113', 'Bed SP °C', 0, 1000), ai('TT-20112', 'Bed midden °C', 0, 1000), ai('TT-20101', 'Bed boven °C', 0, 1000),
      pv('TC-20133', 'Oven uit °C', 0, 1000), ai('TT-20115', 'Voorverw. °C', 0, 1000), ai('SY-20101', 'Snelheid cm/s', 0, 12), ai('XI-20101', 'Activatie %', 0, 100),
    ],
  },
  {
    id: 'ACT2', title: 'Activator: gas en oven', span: 86400,
    note: 'Fluidisatiegas (stikstof of lucht: één van de twee loopt, bij omschakeling volgt de andere), dauwpunt en zuurstof, brandstof en verbrandingslucht van de oven F-2002. Totale luchtstroom blijft 3641 Nm³/h (primair + secundair); dauwpunt moet onder −45 °C blijven.',
    pens: [
      pv('FC-20101', 'N2 kg/h', 0, 250), pv('FC-20104', 'Lucht kg/h', 0, 250), ai('QT-20101', 'Dauwpunt °C', -110, 20), ai('QT-20102', 'O2 %', 0, 100),
      pv('FC-20112', 'Gas kg/h', 0, 150), ai('FT-20134', 'Primair Nm³/h', 0, 3500), ai('FT-20144', 'Secundair Nm³/h', 0, 3500), ai('QZT-20136', 'HC %LEL', 0, 100),
    ],
  },
  {
    id: 'ACT3', title: 'Activator: filter en inhoud', span: 86400,
    note: 'Drukverschillen over de interne filter S-2002 en de guard filter S-2003, niveau KO-pot V-2002, bedruk en gewichten (S-2001, R-2001, tote bin). Oplopend ΔP wijst op vocht of een slechte blowback; het gewicht in de tote bin moet 85–95 % van de lading zijn.',
    pens: [
      ai('PDT-20142', 'ΔP S-2002', 0, 0.015), ai('PDT-20102', 'ΔP S-2003', 0, 0.02), ai('PDI-20126', 'ΔP bed', 0, 0.02), ai('PT-20126', 'Bedruk MPa', 0, 0.1),
      ai('LI-20102', 'KO-pot %', 0, 100), ai('WI-20101', 'S-2001 kg', 0, 500), ai('WI-20113', 'R-2001 kg', 0, 500), ai('WI-20160', 'Tote bin kg', 0, 500),
    ],
  },
  {
    id: 'COOL', title: 'Koeling R1/R2', span: 3600,
    note: 'Reactietemperatuur wordt geregeld via het koelwater; ΔT tussen in/uit toont de afgevoerde reactiewarmte.',
    pens: [
      pv('TIC-30120', 'R1 T', 75, 95), sp('TIC-30120', 'R1 SP', 75, 95), pv('TIC-30160', 'R2 T', 75, 95), sp('TIC-30160', 'R2 SP', 75, 95),
      ai('TI-30121', 'KW in', 40, 100), ai('TI-30122', 'KW uit', 40, 100),
    ],
  },
  {
    id: 'PUMP', title: 'Circulatiepompen', span: 3600,
    note: 'Vermogen en stroom van de elleboogpompen: de beste indicatie van solids/dichtheid in de reactor.',
    pens: [ai('II-30341', 'R1 A', 100, 340), ai('II-30342', 'R2 A', 100, 340), ai('JI-30341', 'R1 kW', 0, 3500), ai('JI-30342', 'R2 kW', 0, 3500)],
  },
  {
    id: 'PROD', title: 'Productie', span: 3600,
    note: 'Productie en block-ratio R1/R2.',
    pens: [ai('JI-30001', 'R1 t/h', 0, 30), ai('JI-30002', 'R2 t/h', 0, 30), ai('JI-30003', 'Totaal t/h', 0, 60), ai('JI-30004', 'R1 %', 0, 100)],
  },
  {
    id: 'GC', title: 'GC-analyses', span: 7200,
    note: 'Monsterronde 15 min + 5 min analyse: de waarden zijn trap-vormig en lopen achter op het proces.',
    pens: [
      ai('AE-40060A', 'R1 C2=', 0, 20), ai('AE-40060B', 'R1 H2', 0, 6), ai('AE-40060C', 'R1 C6=', 0, 8),
      ai('AE-50100A', 'R2 C2=', 0, 20), ai('AE-50100B', 'R2 H2', 0, 6), ai('AE-50100C', 'R2 C6=', 0, 8),
    ],
  },
  {
    id: 'CAT', title: 'Katalysator / TEAL', span: 3600,
    note: 'Katalysatorvoeding en TEAL-inventaris: TEAL moet eerst aanwezig zijn (activiteit ∝ inventaris tot 5 kg).',
    pens: [
      ai('FI-30065', 'Kat R1', 0, 3), ai('FI-30066', 'Kat R2', 0, 3), ai('QY-30081', 'TEAL R1 kg', 0, 20), ai('QY-30082', 'TEAL R2 kg', 0, 20),
      ai('AY-30081', 'Al R1 ppm', 0, 200), ai('AY-30082', 'Al R2 ppm', 0, 200),
    ],
  },
  {
    id: 'V3009', title: 'Katalysatortank V-3009', span: 3600,
    note: 'Niveau, concentratie en doseerflow van de slurry naar de reactoren.',
    pens: [ai('LT-30060', 'Niveau %', 0, 100), ai('DI-30060', 'Conc. kg/m³', 0, 10), pv('FIC-30060', 'Flow', 0, 100), pv('PIC-30060', 'Druk', 0, 10)],
  },
  {
    id: 'IT', title: 'IT-drum', span: 3600,
    note: 'HSR naar IT, IT naar R2, dichtheid, niveau, druk en temperatuur van de intermediate treatment drum.',
    pens: [
      pv('LIC-30282', 'Niveau', 0, 100), pv('FIC-30284', 'HSR→IT', 0, 60000), pv('FIC-30286', 'IT→R2', 0, 60000), pv('FIC-30291', 'FIC-30291', 0, 60000),
      pv('PIC-30303', 'Druk', 0, 20), ai('TI-30303', 'Temp', 0, 120),
    ],
  },
  {
    id: 'HC', title: 'Hydrocyclones S-3001A/B', span: 3600,
    note: 'Meer onderloop (klep HIC-30175 open) = lagere onderloop-solids en lagere ΔP-verhouding; meer overloop (P-3003 sneller) = hogere cycloon-ΔP (∝ Q²), dikkere onderloop. ΔP > 1,8 bar = alarm; onderloop-solids > 50 %wt = alarm (verstoppingsrisico).',
    pens: [
      ai('QI-30181', 'Voeding %wt A', 0, 60), ai('QI-30183', 'Onderloop %wt A', 0, 70),
      ai('PDI-30181', 'ΔP cycloon A', 0, 4), ai('PI-30181', 'P voeding A', 20, 50),
      pv('FIC-30181', 'Overloop A', 0, 200), sp('FIC-30181', 'SP overloop A', 0, 200), ai('FI-30182', 'Onderloop A', 0, 150), pv('SIC-30143', 'Toerental A', 0, 1600),
    ],
  },
  {
    id: 'HC2', title: 'Hydrocyclones S-3001B', span: 3600,
    note: 'Zelfde set voor straat B (R-3002).',
    pens: [
      ai('QI-30281', 'Voeding %wt B', 0, 60), ai('QI-30283', 'Onderloop %wt B', 0, 70),
      ai('PDI-30281', 'ΔP cycloon B', 0, 4), ai('PI-30281', 'P voeding B', 20, 50),
      pv('FIC-30281', 'Overloop B', 0, 200), sp('FIC-30281', 'SP overloop B', 0, 200), ai('FI-30282', 'Onderloop B', 0, 150), pv('SIC-30243', 'Toerental B', 0, 1600),
    ],
  },
];

/** Trendvenster met een groepskeuze, vaste pennen, tijdspanne en live-legenda. */
export function buildTrendGroups(app: App, start = 'R1'): View {
  const hist = app.plant.historian;
  let grp = TREND_GROUPS.find((g) => g.id === start) ?? TREND_GROUPS[0];
  const chart = new TrendChart(app, [], { axes: true, height: 260, span: grp.span });
  const spanSel = h('select', { onchange: () => { chart.span = Number(spanSel.value); chart.draw(); } },
    ...[['300', '5 min'], ['900', '15 min'], ['3600', '1 uur'], ['7200', '2 uur'], ['21600', '6 uur'], ['43200', '12 uur'], ['86400', '24 uur']].map(([v, l]) => h('option', { value: v }, l)));
  const note = h('div', { class: 'tg-note' });
  const legend = h('tbody');
  const tabs = h('div', { class: 'penbar' });
  const apply = (g: TrendGroup): void => {
    grp = g;
    chart.paths = g.pens.map(penPath);
    chart.scales = Object.fromEntries(g.pens.map((p) => [penPath(p), [p.lo, p.hi] as [number, number]]));
    chart.dashed = new Set(g.pens.filter((p) => p.kind === 'SP').map(penPath));
    chart.span = g.span; spanSel.value = String(g.span);
    note.textContent = g.note;
    clear(tabs);
    for (const t of TREND_GROUPS) tabs.append(h('button', { class: 'tbtn' + (t === g ? ' on' : ''), onclick: () => { apply(t); chart.draw(); } }, t.title));
  };
  apply(grp);
  const el = h('div', { class: 'phv trendgroups' },
    h('div', { class: 'toolbar' }, h('span', { class: 'k' }, 'Tijdspanne:'), spanSel), tabs, note, chart.el,
    h('table', { class: 'areas' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'Pen'), h('th', null, 'Waarde'), h('th', null, 'Schaal'))), legend));
  return {
    el,
    refresh: () => {
      chart.draw();
      clear(legend);
      grp.pens.forEach((p, i) => {
        const m = hist.params.get(penPath(p));
        legend.append(h('tr', null,
          h('td', null, h('span', { style: `display:inline-block;width:12px;height:12px;background:${COLORS[i % COLORS.length]};border-radius:2px${p.kind === 'SP' ? ';opacity:.6' : ''}` })),
          h('td', null, `${p.label} (${p.tag}${p.kind === 'SP' ? ' SP' : ''})`), h('td', null, m ? `${fmt(m.get(), Math.abs(m.get()) < 1 ? 3 : 1)} ${m.eu}` : '–'), h('td', null, `${p.lo}…${p.hi}`)));
      });
      void fmtTime;
    },
    dispose: () => chart.dispose(),
  };
}
