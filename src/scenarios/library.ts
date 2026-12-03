import type { ScenarioDef, World } from './engine';
import { ZG_STARTUP } from './zgStartup';
import { IMT_STARTUP } from './imtStartup';
import { ACT_STARTUP } from './activatorStartup';

const alarmAcked = (t: World, id: string): boolean => {
  const a = t.plant.alarms.alarms.get(id);
  return !!a && a.acked;
};
const alarmActive = (t: World, id: string): boolean => t.plant.alarms.alarms.get(id)?.active ?? false;
const maxT = (t: World): number => Math.max(...['TI-30130', 'TI-30133', 'TI-30123', 'TI-30126', 'TI-30170', 'TI-30174', 'TI-30163', 'TI-30166'].map((x) => t.plant.ai(x).pv));

export const SCENARIOS: ScenarioDef[] = [
  {
    id: 'S1-SURGE-HI',
    title: 'S1 · Surge tank V-3002: make-up klept vol open',
    level: 'basis',
    briefing: 'Het reactorkoelsysteem draait normaal. Bewaak het koelcircuit en de surge tank V-3002 en houd het niveau binnen de grenzen.',
    instructorNote:
      'LV-30220 klemt vol open en de interlock I-3007-O (stop make-up op hoog niveau) is uitgeschakeld. Het niveau van V-3002 stijgt met ≈ 20 m³/h make-up. Goede reactie: HI-alarm bevestigen, blokklep XV-30220 sluiten (LIC-30221 naar MAN) en het niveau laten stabiliseren onder 75 %.',
    timeline: [{ at: 30, label: 'LV-30220 klemt vol open, I-3007-O uitgeschakeld', apply: (t) => { t.cool.process.lvStuckOpen = true; t.cool.process.i3007 = false; } }],
    actions: [
      { id: 'ack', text: 'Bevestig het hoge niveau-alarm LI-30221', hint: 'Lees de alarmbanner en open Alarm Help.', from: 30, until: 1800, points: 25, check: (t) => alarmAcked(t, 'LI-30221/HI_ALM'), why: 'Elk alarm moet bevestigd en beoordeeld worden.' },
      { id: 'close', text: 'Sluit make-up blokklep XV-30220', hint: 'De regelklep LV-30220 reageert niet meer op LIC-30221.', from: 30, until: 2000, points: 50, check: (t) => t.plant.dc('XV-30220').sp === 0, why: 'De blokklep is de enige manier om de toevoer te stoppen als de regelklep vastzit.' },
      { id: 'level', text: 'Niveau V-3002 stabiel onder 85 %', hint: 'Controleer LI-30221 na je ingreep.', from: 300, until: 2400, points: 25, check: (t) => t.plant.dc('XV-30220').sp === 0 && t.plant.ai('LI-30221').pv < 85, why: 'Het stikstofblanket en de expansiecapaciteit moeten behouden blijven.' },
    ],
    penalties: [{ id: 'hihi', text: 'Niveau V-3002 HI_HI bereikt', points: 40, check: (t) => alarmActive(t, 'LI-30221/HI_HI_ALM') }],
    maxTime: 2400,
    speedHint: 10,
  },
  {
    id: 'S2-COOLANT-LOSS',
    title: 'S2 · Verlies van koelwater in het reactorkoelcircuit',
    level: 'gevorderd',
    briefing: 'Het reactorkoelsysteem draait normaal. Houd beide reactoren veilig.',
    instructorNote:
      'Gepolijst water valt weg en er ontstaat een lek van 15 m³/h in het koelcircuit. V-3002 loopt leeg; bij 15 % trippen de pompen P-3004A/B en verliezen beide reactoren hun mantelkoeling. Goede reactie: alarmen bevestigen, de reactoren tijdig killen (XV-30110 / XV-30150) vóór de pompen trippen of de temperatuur oploopt.',
    timeline: [
      { at: 30, label: 'Gepolijst water-aanvoer valt weg', apply: (t) => { t.cool.process.waterSupply = 0; } },
      { at: 30, ramp: 120, label: 'Lek in het koelcircuit (0 → 15 m³/h)', apply: (t, f) => { t.cool.process.leak = 15 * f; } },
    ],
    actions: [
      { id: 'ack', text: 'Bevestig het lage niveau-alarm LI-30221', hint: 'Let op de alarmbanner.', from: 30, until: 1500, points: 20, check: (t) => alarmAcked(t, 'LI-30221/LO_ALM'), why: 'Een dalend niveau in V-3002 is de eerste aanwijzing voor een lek of verlies van make-up.' },
      { id: 'kill1', text: 'Kill reactor R-3001 (XV-30110 open)', hint: 'Zonder koeling loopt de reactietemperatuur op.', from: 30, until: 2400, points: 35, check: (t) => t.plant.dc('XV-30110').sp === 1, why: 'Zonder mantelkoeling moet de reactie gestopt worden voor de temperatuur ontspoort.' },
      { id: 'kill2', text: 'Kill reactor R-3002 (XV-30150 open)', hint: 'Beide reactoren delen hetzelfde koelcircuit.', from: 30, until: 2400, points: 35, check: (t) => t.plant.dc('XV-30150').sp === 1, why: 'Beide reactoren delen het koelcircuit en verliezen samen hun koeling.' },
    ],
    penalties: [
      { id: 'pumps', text: 'Pompen P-3004A/B getript op laag niveau', points: 20, check: (t) => t.plant.dc('P-3004A').pv === 0 && t.plant.dc('P-3004B').pv === 0 },
      { id: 'hot', text: 'Reactortemperatuur boven 95 °C', points: 30, check: (t) => maxT(t) > 95 },
    ],
    maxTime: 3600,
    speedHint: 10,
  },
  {
    id: 'S3-HIGH-T',
    title: 'S3 · Hoge reactortemperatuur (verminderde koeling via de plaatkoelers)',
    level: 'gevorderd',
    briefing: 'Beide reactoren draaien normaal. Bewaak de reactortemperatuur en het koelsysteem.',
    instructorNote:
      'De koelkring naar de plaatkoelers degradeert (malfunction WMr_restrict_valves_to_plate_coolers: TZV-30227/30267 beperkt tot 30 %; E-3002A/B 50 % vervuild; koeltoren +4 °C). Het koelvermogen daalt, beide reactoren worden warmer (piek ≈ 110 °C zonder ingreep). Goede reactie: alarmen bevestigen en de reactiewarmte verlagen (ethyleenflow naar R-3001 en R-3002 terugnemen) of de reactor killen.',
    timeline: [{ at: 30, ramp: 120, label: 'Restrictie TZV (0 → 70 %), vervuiling E-3002 (0 → 50 %), koelwater +4 °C', apply: (t, f) => { t.cl.loop.restrict = [0.7 * f, 0.7 * f]; t.cl.loop.foul = 0.5 * f; t.cl.loop.tcw = 30 + 4 * f; } }],
    actions: [
      { id: 'ack', text: 'Bevestig het hoge temperatuuralarm van R-3001', hint: 'Lees de alarmbanner.', from: 30, until: 900, points: 20, check: (t) => alarmAcked(t, 'TI-30130/HI_ALM'), why: 'Het eerste signaal van een koelprobleem is een stijgende reactortemperatuur.' },
      { id: 'c2-1', text: 'Neem de ethyleenflow naar R-3001 terug (FIC-30102 SP ≤ 11000 kg/h)', hint: 'Minder ethyleen = minder reactiewarmte.', from: 30, until: 1200, points: 30, check: (t) => t.plant.pid('FIC-30102').sp <= 11000, why: 'De reactiewarmte is evenredig met de productie; terugnemen van de voeding verlaagt de warmtebelasting.' },
      { id: 'c2-2', text: 'Neem de ethyleenflow naar R-3002 terug (FIC-30142 SP ≤ 10500 kg/h)', hint: 'Beide reactoren hebben hetzelfde probleem.', from: 30, until: 1200, points: 30, check: (t) => t.plant.pid('FIC-30142').sp <= 10500, why: 'Beide reactoren delen het koelsysteem.' },
      { id: 'safe', text: 'Reactortemperaturen blijven onder 92 °C', hint: 'Controleer de trend.', from: 1800, until: 2800, points: 20, check: (t) => maxT(t) < 92, why: 'Doel van de ingreep: temperatuur onder controle zonder de reactor te killen.' },
    ],
    penalties: [{ id: 'kill', text: 'Reactor gekild of temperatuur boven 105 °C', points: 20, check: (t) => t.rx.some((r) => r.killed) || maxT(t) > 105 }],
    maxTime: 3200,
    speedHint: 10,
  },
  {
    id: 'S4-SAS-LEAK',
    title: 'S4 · SAS A: lekkende bodemklep (leaktest valt, één lock hopper uit bedrijf)',
    level: 'gevorderd',
    briefing: 'De poederafvoer van de HP-separator naar de degasser verloopt via twee lock hoppers (SAS A en B). Bewaak de SAS-sequenties en het niveau in de HP-separator.',
    instructorNote:
      'De bodemklep KSV-40111 van SAS A gaat lekken (10 % doorlaat). De leaktest in de vul-stap (rev B: SAS-druk > degasserdruk + 1,1 bar gedurende 3 s) faalt, alarm AL_LEAKTEST_FILL (kritiek) en de sequentie van SAS A stopt (alle kleppen dicht). SAS B draait alleen verder met verlengde vultijd (fill control tot 70 %), maar de capaciteit (≈ 4,5 kg/s) is lager dan de productie (6,7 kg/s): het niveau in V-4001 stijgt. Goede reactie: alarm bevestigen, SAS A niet herstarten zolang de klep lekt, en de ethyleenflow naar beide reactoren terugnemen (≈ 60 %).',
    timeline: [{ at: 30, label: 'KSV-40111 (bodemklep SAS A) lekt (10 %)', apply: (t) => { t.degas.proc.hop.A.leakBot = 0.1; } }],
    actions: [
      { id: 'ack', text: 'Bevestig het alarm AL_LEAKTEST_FILL van SAS A', hint: 'Zie de alarmbanner; SAS A staat in STOPPED.', from: 30, until: 900, points: 25, check: (t) => alarmAcked(t, 'UZV-40102A/AL_LEAKTEST_FILL'), why: 'De leaktest is de DCS-barrière tegen gasdoorslag naar de degasser; het alarm moet beoordeeld worden.' },
      { id: 'norestart', text: 'SAS A blijft gestopt (niet herstarten met een lekkende klep)', hint: 'Laat SAS A in STOPPED.', from: 600, until: 3000, points: 15, check: (t) => t.degas.seq.A.state === 'STOPPED', why: 'Een lekkende bodemklep laat gas van de lock hopper naar de degasser doorslaan (overdruk-risico).' },
      { id: 'c2-1', text: 'Neem de ethyleenflow naar R-3001 terug (FIC-30102 SP ≤ 9000 kg/h)', hint: 'Eén SAS kan niet de volledige productie aan.', from: 30, until: 1500, points: 25, check: (t) => t.plant.pid('FIC-30102').sp <= 9000, why: 'De capaciteit van één lock hopper is lager dan de productie; zonder terugname loopt V-4001 vol.' },
      { id: 'c2-2', text: 'Neem de ethyleenflow naar R-3002 terug (FIC-30142 SP ≤ 8500 kg/h)', hint: 'Beide reactoren voeden dezelfde HP-separator.', from: 30, until: 1500, points: 25, check: (t) => t.plant.pid('FIC-30142').sp <= 8500, why: 'Beide reactoren voeden dezelfde HP-separator.' },
      { id: 'level', text: 'Niveau V-4001 (LI-40001) blijft onder 92 %', hint: 'Controleer de trend.', from: 2400, until: 3400, points: 10, check: (t) => t.degas.proc.hpLevelPct < 92, why: 'Een vol HP-separatorvat zet de reactoren in gevaar (terugslag van poeder).' },
    ],
    penalties: [{ id: 'full', text: 'V-4001 vol (> 97 %)', points: 30, check: (t) => t.degas.proc.hpLevelPct > 97 }],
    maxTime: 3600,
    speedHint: 10,
  },
  ZG_STARTUP,
  IMT_STARTUP,
  ACT_STARTUP,
];
