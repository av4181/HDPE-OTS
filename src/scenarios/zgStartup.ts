import type { GuideStep, ScenarioDef, ScenarioEngine, World } from './engine';
import { coldStart, FEEDS, FINAL_T, START_T } from './startupSetup';

/**
 * Opstartscenario "Reactoren opstarten – Ziegler monomodaal" (Innovene S).
 * Bronnen: INEOS "Reactor start-up in Ziegler monomodal" (slides), OG "Reactors start-up in Ziegler monomodal" (84 stappen),
 *          TEAL-training (TEAL: pyrofoor, nooit water), OTS-handleiding (snapshots bewaren vóór kritieke stappen).
 * De gids legt per stap uit WAT er moet gebeuren en WAAROM; de simulator controleert de stap en laat de volgende pas gelden als de vorige klaar is.
 */
const ai = (t: World, tag: string): number => t.plant.ai(tag).pv;
const pv = (t: World, tag: string): number => t.plant.pid(tag).pv;
const sp = (t: World, tag: string): number => t.plant.pid(tag).sp;
const live = (t: World, tag: string): boolean => ['AUTO', 'CAS'].includes(t.plant.pid(tag).actual);
const both = (f: (n: 1 | 2) => boolean): boolean => f(1) && f(2);
const gcC2 = (t: World, n: 1 | 2): number => ai(t, n === 1 ? 'AE-40060A' : 'AE-50100A');
const gcH2 = (t: World, n: 1 | 2): number => ai(t, n === 1 ? 'AE-40060B' : 'AE-50100B');
const gcC6 = (t: World, n: 1 | 2): number => ai(t, n === 1 ? 'AE-40060C' : 'AE-50100C');
const temp = (t: World, n: 1 | 2): number => ai(t, n === 1 ? 'TI-30130' : 'TI-30170');
const prod = (t: World, n: 1 | 2): number => ai(t, n === 1 ? 'JI-30001' : 'JI-30002');
const total = (t: World): number => ai(t, 'JI-30003');
const h2Flow = (t: World, n: 1 | 2): number => pv(t, FEEDS[n].h2a) + pv(t, FEEDS[n].h2b);
const calcC2 = (t: World, n: 1 | 2): number => ai(t, n === 1 ? 'AY-40063' : 'AY-50103');
const catOn = (t: World): boolean => ai(t, 'FI-30065') + ai(t, 'FI-30066') > 0.3;

/** ethyleen-flow van een reactor (kg/h) */
const c2Flow = (t: World, n: 1 | 2): number => pv(t, FEEDS[n].c2);

const P = {
  A: 'A · Voorbereiding',
  B: 'B · Gasconcentraties en TEAL',
  C: 'C · Reactor starten',
  D: 'D · Productie opvoeren',
  E: 'E · Na de opstart',
} as const;

const steps: GuideStep[] = [
  // ------------------------------------------------------------------ A
  {
    id: 'a-hp', phase: 'A', title: 'HP-afvoer en LPSR in bedrijf', confirm: true, screen: 'SAS',
    doit: 'Controleer op SAS/HPSR dat de HP-afvoervaten V-4002A/B en de HP-separator in bedrijf zijn en dat het LPSR-systeem draait. Klik daarna op “Bevestig”.',
    why: 'Zodra de reactie start komt er direct poeder en isobutaan uit de reactoren. Zijn de HP-vaten en de LPSR dan niet beschikbaar, dan kan de slurry niet weg: de reactorinhoud blijft staan, de druk loopt op en de aflaatleiding kan verstoppen.',
    watch: ['LI-40001'], ref: 'OG stap 1–2, 8',
  },
  {
    id: 'a-v5001', phase: 'A', title: 'Vrij volume in LSR-tank D-5001', confirm: true, screen: 'LSR',
    doit: 'Controleer het niveau van de LSR-tank D-5001 (max. ca. 40 % bij opstart) en laat een monster LSR op watergehalte analyseren.',
    why: 'Bij de opstart verdwijnt isobutaan uit de reactoren naar D-5001 (het poeder neemt de plaats in). Is de tank te vol, dan loopt hij over of moet de voeding gestopt worden. Water in het solvent vergiftigt de Ziegler-katalysator en reageert heftig met TEAL.',
    ref: 'OG stap 9–10',
  },
  {
    id: 'a-sel', phase: 'A', title: 'Selector HS-30129 naar Ziegler monomodaal', screen: 'CAT',
    doit: 'Zet de catalystselector HS-30129 (CAT_SEL) op ZIEGLER. Dit moet vóórdat je een catalystsequentie start.',
    why: 'De selector bepaalt (1) de berekening van de productiesnelheid, (2) alarmen bij het gebruik van de verkeerde reactor-uitgang, (3) de ethyleenmaster naar R-3002 (Et%-regeling), (4) het buiten dienst stellen van het niet-gebruikte katalysatorsysteem en (5) de interlocks op de back-up drukregelaar en de reactorverbindingen. Een foute stand geeft dus niet één, maar vijf verkeerde dingen tegelijk.',
    watch: ['HS-30129'], ref: 'Slide “Preparation (1)”, OG stap 17–18',
    check: (t) => t.dc['HS-30129'].sp === 1 && t.dc['HS-30129'].pv === 1,
  },
  {
    id: 'a-seq', phase: 'A', title: 'Ziegler-slurry in V-3009 (2–4 kg/m³)', screen: 'CAT',
    doit: 'Start SEQ-3050B (Zg) met “Run 3050B Zg”. De sequentie vult de charge pot uit dagtank V-3005, spoelt de catalyst met LIR naar V-3009 en verdunt. Streef naar een concentratie DI-30060 van 2–4 kg/m³ bij een niveau van minstens 40 %. Laat de sequentie op RUN staan.',
    why: 'De pomp P-3008 doseert slurry (kg/h × concentratie = zuivere catalyst). Is de slurry te dun, dan heb je een enorme volumestroom nodig voor 1 kg/h catalyst; is hij te dik, dan wordt de dosering te grof en kan de leiding verstoppen. Ziegler gebruik je typisch op 2–4 kg/m³. Met een leeg V-3009 (< 5 %) trippen de pompen en valt de catalystvoeding weg.',
    watch: ['LT-30060', 'DI-30060', 'LT-30052', 'SEQ-3050'], ref: 'Slide “Preparation (2)”, OG stap 4–5',
    caution: 'Dagtank V-3005 bijna leeg? Vul bij met “Charge V-3005”. Sequentie “hangt” in WACHT? Controleer HS-30129 en het niveau (start pas bij ≤ level_start).',
    check: (t) => t.repeat.on && t.repeat.cmd.includes('3050B') && ai(t, 'DI-30060') >= 2 && ai(t, 'DI-30060') <= 4 && ai(t, 'LT-30060') >= 40,
  },
  {
    id: 'a-lir', phase: 'A', title: 'Catalystpomp draait op LIR naar de reactor', screen: 'CAT',
    doit: 'Controleer: P-3008A/B draait, XV-30062 open, FIC-30061 (LIR) op AUTO ≈ 1 t/h, pomp-zuigdruk PT-30010 ≈ 6 barg, geen slurry (FIC-30050 = 0). Pomp gestopt? Start hem via de EM (STARTUP) en open daarna XV-30062.',
    why: 'De catalystleiding moet vooraf schoon en vol LIR (isobutaan) staan en de pomp moet al lopen. Zo is de flow stabiel op het moment dat je de catalyst inschakelt, en blijven de leiding en het mondstuk in de reactor doorgespoeld (anders stolt de catalyst in de leiding). 1 t/h LIR is de minimale pompflow als er alleen LIR doorheen gaat.',
    watch: ['FIC-30061', 'PT-30010', 'FIC-30050', 'XV-30062'], ref: 'Slide “Preparation (2)”',
    check: (t) => (t.dc['P-3008A'].pv === 1 || t.dc['P-3008B'].pv === 1) && t.dc['XV-30062'].pv === 1 && pv(t, 'FIC-30061') > 800 && pv(t, 'FIC-30061') < 1300 && sp(t, 'FIC-30050') < 0.05,
  },
  {
    id: 'a-gc', phase: 'A', title: 'Monsterlijnen starten: SEQ-4052 en SEQ-4152', screen: 'SFL',
    doit: 'Open het scherm SAMPLE FLASHER en druk bij SEQ-4052 (R-3001) en SEQ-4152 (R-3002) op “START sampling” (of: faceplate → Run START). De sequentie opent zelf XV-30127 / XV-30167 en de analyzer-lijn (UZV-56A1/A2, B1/B2 en de gedeelde kop Z1–Z3) en laat daarna XV-40060 / XV-50060 elke 15 s heen en weer slaan. Je hoeft geen kleppen los te openen. Controleer dat PI-40062 pendelt tussen ± 0,4 en ± 1,1 barg.',
    why: 'Je stuurt de hele opstart op de GC-meting, en de GC krijgt zijn monster via de sample flasher: de sequentie neemt een reactormonster (vloeistof), laat het in S-4003 verdampen en scheidt het poeder af. Zonder lopende sequentie komt er geen monster, dus geen analyse – je zou blind een reactie starten. De sequentie draait de hele productie door; ze wordt alleen gestopt (STOP = leegblazen, XV-40060 vijf slagen) bij stilstand. Een GC meet daarna maar eens per 15 min plus 5 min analysetijd: wat je ziet is altijd 5–20 min oud.',
    watch: ['SEQ-4052', 'SEQ-4152', 'PI-40062', 'PI-50062'],
    caution: 'PI-40062 > 1,7 barg (HH) = sequentie faalt, kleppen dicht. Catalyst pas inspuiten als beide GC’s correct meten (OG stap 26).', ref: 'Sample flasher SHELL Franklin REV 0 (SEQ 4052), Slide “Preparation (2)”, OG stap 23–29',
    conds: [
      { label: 'SEQ-4052 bemonstert, monsterlijn R-3001 beschikbaar', ok: (t) => t.sample[0].ok() },
      { label: 'SEQ-4152 bemonstert, monsterlijn R-3002 beschikbaar', ok: (t) => t.sample[1].ok() },
    ],
  },
  {
    id: 'a-teal', phase: 'A', title: 'TEAL 4 kg/h naar beide reactoren (voorlading)', screen: 'COCAT',
    doit: 'Zet FIC-30080 (R-3001) en FIC-30081 (R-3002) op AUTO met setpoint 4 kg/h. Dit moet ca. 2 uur lopen vóór de catalyst start – begin er dus vroeg mee en doe ondertussen de volgende stappen.',
    why: 'TEAL (triethylaluminium) is de co-katalysator én de “opruimer”: het bindt sporen water, zuurstof en andere gifstoffen in de reactor en activeert de Ziegler-plaatsen. Bij een schone reactor bouwt de TEAL-voorraad zich op; pas als er genoeg TEAL staat, blijft de catalyst actief. Start je de catalyst te vroeg, dan wordt hij door gifstoffen gedood en krijg je geen reactie.',
    watch: ['FIC-30080', 'FIC-30081', 'FT-30080', 'FT-30081'], ref: 'Slide “Reactor startup (1)”, OG stap 19',
    caution: 'TEAL is pyrofoor: nooit water gebruiken bij een lek of brand; noodknop in de TEAL-zone. Containerwissel: alleen twee getrainde operators.',
    check: (t) => both((n) => live(t, FEEDS[n].teal) && pv(t, FEEDS[n].teal) > 3.4 && pv(t, FEEDS[n].teal) < 4.6),
  },
  {
    id: 'a-temp', phase: 'A', title: 'Reactortemperatuur 2 °C onder eindwaarde', screen: 'REACT',
    doit: `Zet TIC-30120 en TIC-30160 op AUTO met setpoint ${START_T} °C (eindwaarde ${FINAL_T} °C). Controleer dat de koelwaterregelaars TIC-30227/30267 in CAS staan. De reactoren staan bij de start op ca. 80 °C (opgewarmd met de koelmiddelstoom): verhoog het setpoint naar  °C.`,
    why: 'De Ziegler-katalysator is zeer actief: wat nu 1 kg/h catalyst is, geeft binnen een halfuur tonnen per uur polymeer. Een te hoge starttemperatuur geeft overshoot en kan tot fouling (poeder aan de wand) leiden. Daarom start je 2 °C onder het eindsetpunt en loop je later in kleine stappen omhoog. Hoe lager de dichtheid van het vorige product, hoe lager de maximaal toelaatbare temperatuur.',
    watch: ['TIC-30120', 'TIC-30160', 'TIC-30227', 'TIC-30267', 'TI-30130', 'TI-30170'], ref: 'Slide “Preparation (1)”, OG stap 11, 15–16',
    check: (t) => both((n) => live(t, FEEDS[n].tic) && Math.abs(sp(t, FEEDS[n].tic) - START_T) < 0.6 && t.plant.pid(FEEDS[n].cw).actual === 'CAS' && Math.abs(temp(t, n) - START_T) < 1.2),
  },
  {
    id: 'a-solv', phase: 'A', title: 'HSR en LSR naar beide reactoren (AUTO)', screen: 'RXF1',
    doit: 'Zet de HSR- en LSR-regelaars van beide reactoren op AUTO. Houd per reactor minstens 3–4 t/h solvent (HSR + LSR) naar de voedingsleiding – bijvoorbeeld 2 × 3,5 t/h – met de LSR-regelaar (FIC-30103/30143) op AUTO, niet in cascade.',
    why: 'De reactor is vloeistofvol en moet blijven circuleren; de catalyst- en TEAL-leidingen spoelen mee met het solvent naar de reactor. Zonder voldoende solvent-flow lopen de voedingsmondstukken dicht en wordt de catalyst niet gelijkmatig verdeeld. Het solvent is ook de drager van het later gevormde poeder naar de afvoer.',
    watch: ['FIC-30101', 'FIC-30103', 'FIC-30141', 'FIC-30143'], ref: 'Slide “Preparation (3)”, “Reactor startup (1)” stap 1',
    check: (t) => both((n) => live(t, FEEDS[n].hsr) && ['AUTO'].includes(t.plant.pid(FEEDS[n].lsr).actual) && pv(t, FEEDS[n].hsr) + pv(t, FEEDS[n].lsr) >= 3000),
  },
  // ------------------------------------------------------------------ B
  {
    id: 'b-h2-2', phase: 'B', title: 'Waterstof 1 kg/h naar R-3002 en GC-respons', screen: 'RXF2',
    doit: 'Kies het laagbereik (FIC-30148): zet het in AUTO met SP 1 kg/h. Wacht tot GC AE-50100B waterstof meet. Let op: de GC-waarde is klein (ca. 0,01–0,04 mol%, 3 decimalen) en verschijnt pas na één volledige monsterronde: reken op 20–35 min simulatietijd (zet de snelheid op ×10). Op het scherm ANALYZERS zie je per reactor alle componenten en wanneer het volgende resultaat komt.',
    why: 'Waterstof regelt de ketenlengte (smeltindex). Het móet in de reactor aanwezig zijn vóór de catalyst start: zonder waterstof groeien de polymeerketens ongeremd en vervuilt de reactor (fouling), die je alleen met hydrostraling met water weer schoon krijgt. Eerst naar R-3002 en pas daarna naar R-3001 om de GC-respons per reactor apart te kunnen beoordelen.',
    watch: ['FIC-30148', 'AE-50100B'], ref: 'OG stap 20–35',
    caution: 'Geen H2-respons op de GC na 30 min: voeding stoppen en de oorzaak zoeken (flowmeter, monsterlijn, GC).',
    conds: [
      { label: 'H2-flow naar R-3002 tussen 0,6 en 2 kg/h', ok: (t) => h2Flow(t, 2) > 0.6 && h2Flow(t, 2) < 2 },
      { label: 'GC AE-50100B meet waterstof (≥ 0,005 mol%)', ok: (t) => gcH2(t, 2) >= 0.005 },
    ],
  },
  {
    id: 'b-h2-1', phase: 'B', title: 'Waterstof 1 kg/h naar R-3001 en GC-respons', screen: 'RXF1',
    doit: 'Doe hetzelfde voor R-3001 (FIC-30108 AUTO, SP 1 kg/h; GC AE-40060B). Houd daarna 1 kg/h H2 op beide reactoren aan. De stap sluit af zodra alle voorwaarden hieronder zijn afgevinkt – de GC-voorwaarde duurt het langst (20–35 min).',
    why: 'Zie vorige stap. Waterstof blijft vanaf nu continu doorlopen: zonder H2 in de reactor mag nooit catalyst aanwezig zijn.',
    watch: ['FIC-30108', 'AE-40060B'], ref: 'OG stap 21–26, 41',
    conds: [
      { label: 'H2-flow naar R-3001 tussen 0,6 en 2 kg/h', ok: (t) => h2Flow(t, 1) > 0.6 && h2Flow(t, 1) < 2 },
      { label: 'H2-flow naar R-3002 blijft tussen 0,6 en 2 kg/h', ok: (t) => h2Flow(t, 2) > 0.6 && h2Flow(t, 2) < 2 },
      { label: 'GC AE-40060B meet waterstof (≥ 0,005 mol%)', ok: (t) => gcH2(t, 1) >= 0.005 },
    ],
  },
  {
    id: 'b-c2-2', phase: 'B', title: 'Ethyleen opbouwen in R-3002 tot > 4 mol%', screen: 'RXF2',
    doit: 'Zet FIC-30142 in AUTO met SP ≈ 2000 kg/h (2 t/h). De werkelijke ethyleenconcentratie stijgt dan ca. 0,15 mol% per minuut, maar de GC (AE-50100A) loopt 15–20 min achter. Stuur daarom op de berekende waarde AY-50103 (geen vertraging, zie ook de trendgroep “Opstart R-3002”): zet de ethyleenflow op SP 0 zodra AY-50103 ≈ 4,5 mol% is. Er is geen verbruik zonder catalyst, dus de concentratie blijft staan; de GC toont de 4 mol% ca. 20 min later. De stap sluit af als de voeding gestopt is én de GC ≥ 4 mol% meet.',
    why: 'Je wilt dat er ethyleen aanwezig is op het moment dat de catalyst binnenkomt: zonder monomeer hoopt de catalyst zich op zonder te reageren, en reageert hij later alles tegelijk – een thermische ontsporing. Maar met te veel ethyleen reageert de eerste catalyst ook te heftig. Daarom een batch tot ca. 4–5 mol%, daarna stoppen. De GC loopt 15–20 min achter: wie wacht tot hij “4” ziet, schiet door.',
    watch: ['FIC-30142', 'AY-50103', 'AE-50100A', 'AE-50100B'], ref: 'Slide “Preparation (3)”, OG stap 43–45, 49',
    caution: 'Stop je te vroeg (GC < 4 en voeding gestopt)? Zet de voeding gewoon weer aan tot AY-50103 ≈ 4,5. Boven 9 mol% werkelijk krijg je strafpunten.',
    conds: [
      { label: 'Werkelijke C2 (AY-50103) ≥ 4 mol% – nodig om de GC op 4 te krijgen', ok: (t) => calcC2(t, 2) >= 4 },
      { label: 'Ethyleenvoeding R-3002 gestopt (< 150 kg/h)', ok: (t) => pv(t, 'FIC-30142') < 150 },
      { label: 'GC AE-50100A ≥ 4 mol%', ok: (t) => gcC2(t, 2) >= 4 },
    ],
  },
  {
    id: 'b-c2-1', phase: 'B', title: 'Ethyleen opbouwen in R-3001 tot > 4 mol%', screen: 'RXF1',
    doit: 'Zelfde procedure voor R-3001: FIC-30102 AUTO SP ≈ 2000 kg/h, stop bij AY-40063 ≈ 4,5 mol%; de GC (AE-40060A) volgt 15–20 min later.',
    why: 'Beide reactoren moeten ethyleen bevatten vóór de eerste catalyst. In de Ziegler-monomodaalopstelling werken R-3001 en R-3002 parallel met dezelfde instellingen.',
    watch: ['FIC-30102', 'AY-40063', 'AE-40060A'], ref: 'OG stap 46–49',
    conds: [
      { label: 'Werkelijke C2 R-3001 (AY-40063) ≥ 4 mol%', ok: (t) => calcC2(t, 1) >= 4 },
      { label: 'Ethyleenvoeding R-3001 en R-3002 gestopt (< 150 kg/h)', ok: (t) => pv(t, 'FIC-30102') < 150 && pv(t, 'FIC-30142') < 150 },
      { label: 'GC AE-40060A ≥ 4 mol%', ok: (t) => gcC2(t, 1) >= 4 },
    ],
  },
  {
    id: 'b-ratio', phase: 'B', title: 'Controleer H2/C2 en H2 mol% tegen het opstartblad', screen: 'REACT',
    doit: 'Vergelijk AY-40061/AY-50101 (H2/C2=) en de H2-concentratie met het opstartblad rechts. H2/C2= mag niet meer dan 10 % boven de streefwaarde liggen; C6 moet < 0,4 mol% zijn.',
    why: 'De verhouding H2/C2 bepaalt de smeltindex van het poeder dat je gaat maken. Te veel waterstof bij de start geeft een te vloeibaar (te laagmoleculair) product en een lang transitiegebied van off-spec materiaal. Een hoge C6-restconcentratie uit het vorige grade verlaagt de dichtheid: dan moet de temperatuur lager.',
    watch: ['AY-40061', 'AY-50101', 'AE-40060B', 'AE-50100B', 'AE-40060C', 'AE-50100C'], ref: 'OG stap 12–14, 49–51',
    check: (t) => both((n) => ai(t, n === 1 ? 'AY-40061' : 'AY-50101') <= 0.033 && gcH2(t, n) <= 0.11 && gcC6(t, n) < 0.4),
  },
  {
    id: 'b-teal-done', phase: 'B', title: 'TEAL-voorlading voltooid (± 2 uur)', screen: 'COCAT',
    doit: 'Wacht tot de TEAL-voorlading klaar is (TEAL-voorraad QY-30081/30082 ≥ 6 kg in beide reactoren, ca. 2 uur na de start). Verhoog de simulatiesnelheid (×10 of ×50) en gebruik de tijd om de trendgroep “Reactor” te bekijken.',
    why: 'De TEAL-voorraad in de reactor wordt bij elke doorstroom gedeeltelijk weggespoeld; het duurt ongeveer twee uur voordat er een stabiele hoeveelheid staat. Pas dan is de reactor “schoon” voor de catalyst.',
    watch: ['QY-30081', 'QY-30082', 'FT-30080', 'FT-30081'], ref: 'OG stap 19',
    check: (t) => t.rx[0].tealInv >= 6 && t.rx[1].tealInv >= 6,
  },
  // ------------------------------------------------------------------ C
  {
    id: 'c-teal-low', phase: 'C', title: 'TEAL terug naar 1,5 kg/h', screen: 'COCAT',
    doit: 'Zet FIC-30080 en FIC-30081 van 4 naar 1,5 kg/h.',
    why: 'De voorlading was om de gifstoffen weg te nemen. Voor de normale productie hoeft er alleen nog genoeg TEAL te zijn voor ca. 25 ppm Al op het poeder. Meer TEAL kost geld en veroorzaakt kleur/gel in het product.',
    watch: ['FIC-30080', 'FIC-30081'], ref: 'Slide “Reactor startup (1)” stap 4',
    check: (t) => both((n) => live(t, FEEDS[n].teal) && sp(t, FEEDS[n].teal) >= 1.2 && sp(t, FEEDS[n].teal) <= 1.8),
  },
  {
    id: 'c-snap', phase: 'C', title: 'Alles in CAS, reactorkoeling klaar, snapshot bewaard', confirm: true, screen: 'COOL',
    doit: 'Controleer dat de temperatuurregelaars van beide reactoren op AUTO staan en de koelwaterregelaars in CAS. Bewaar een snapshot (instructeur: “save now”) vóór het starten van de catalyst. Klik op “Bevestig”.',
    why: 'Bij de eerste reactiewarmte moet de koeling automatisch reageren – in handbediening is de reactietemperatuur niet te houden. Een snapshot geeft je een terugvalpunt als de start mislukt (OTS-model management).',
    watch: ['TIC-30120', 'TIC-30160', 'TIC-30227', 'TIC-30267'], ref: 'Slide “Reactor startup (1)” stap 5; OTS model management',
  },
  {
    id: 'c-cat', phase: 'C', title: 'Catalyst starten op 1 kg/h', screen: 'CAT',
    doit: 'Zet FIC-30050 (zuivere catalystflow, AUTO) op 1,0 kg/h. Zet FIC-30060 in CAS (kies CAS in het modeveld van het faceplate): hij rekent de zuivere flow om naar slurryflow (kg/h = zuiver / concentratie × dichtheid). Controleer dat FI-30065/30066 de catalyst bij de reactoren aantoont.',
    why: 'Eén kg/h is bewust klein: de actieve plaatsen bouwen zich op in de reactor (verblijftijd ± enkele uren) en de productie groeit langzaam. Zo houd je de warmteontwikkeling beheersbaar en kun je de koeling nog bijsturen. De GC en de temperatuur reageren pas na 5–10 minuten.',
    watch: ['FIC-30050', 'FIC-30060', 'FI-30065', 'FI-30066', 'DI-30060'], ref: 'Slide “Reactor startup (1)” stap 6, OG stap 52',
    caution: 'Geen reactie na 1 uur catalyst voeden? Stop de catalystvoeding en volg “no reaction with Ziegler catalyst” (OG stap 61).',
    conds: [
      { label: 'FIC-30060 in CAS', ok: (t) => t.plant.pid('FIC-30060').actual === 'CAS' },
      { label: 'FIC-30050 SP tussen 0,8 en 1,3 kg/h', ok: (t) => sp(t, 'FIC-30050') >= 0.8 && sp(t, 'FIC-30050') <= 1.3 },
      { label: 'Catalyst komt aan in de reactoren (FI-30065 + FI-30066 ≥ 0,7 kg/h)', ok: (t) => ai(t, 'FI-30065') + ai(t, 'FI-30066') >= 0.7 },
    ],
  },
  {
    id: 'c-powder', phase: 'C', title: 'Poederafvoer en filters in dienst', confirm: true, screen: 'SAS',
    doit: 'Start de poederrecycle in S-4003, de cyclone S-4009 poederverwijderingssequentie en de blowback van de HP-overheadfilters. Bevestig als ze lopen.',
    why: 'Zodra er poeder wordt gevormd moet het direct kunnen worden afgevoerd: de cycloon haalt het poeder uit het gas, de filters houden fijne deeltjes uit de gasstroom naar de HSR-scrubber. Als je dit vergeet, vult de HP-separator zich en verstoppen de filters.',
    ref: 'Slide “Reactor startup (1)” stap 7–9',
  },
  {
    id: 'c-c2batch', phase: 'C', title: 'Ethyleen in batches bijvoeren (> 4 mol%)', screen: 'RXF1',
    doit: 'Houd de ethyleenconcentratie boven 4 mol% door telkens ca. 2 t/h bij te voeden (FIC-30102 en FIC-30142 op AUTO) en te stoppen als de concentratie boven het doel stijgt. Doe dit tot de reactie duidelijk gestart is (productie > 1 t/h per reactor).',
    why: 'Zodra de catalyst reageert, verbruikt hij ethyleen. Daalt de concentratie te ver (< 4 mol%), dan valt de reactiesnelheid weg en blijft de catalyst zich ophopen – daarna volgt een plotselinge reactie. Het teken dat de reactie start: de ethyleenconcentratie daalt ondanks gelijke voeding, de koude koelwatertemperatuur zakt en het temperatuurverschil tussen koud en warm koelwater loopt op.',
    watch: ['AE-40060A', 'AE-50100A', 'JI-30001', 'JI-30002', 'TI-30121', 'TI-30130'], ref: 'OG stap 53–59',
    caution: 'Houd ethyleen > 4 %, C6 < 0,4 mol% en C6/C2 < 0,05. Temperatuurstijging? Eerst ethyleen terug, niet de koeling in handbediening zetten.',
    check: (t) => prod(t, 1) >= 1 && prod(t, 2) >= 1,
  },
  {
    id: 'c-h2-2', phase: 'C', title: 'Waterstof naar 2 kg/h', screen: 'RXF1',
    doit: 'Verhoog de waterstof naar 2 kg/h per reactor (FIC-30108/30148) zodra de reactie gestart is en volg verder het opstartblad.',
    why: 'Met reactie in de reactor verbruikt het proces waterstof; de verhouding H2/C2 moet bij de gewenste smeltindex blijven. Verhoog stap voor stap: nooit boven de verhouding H2/C2 + 10 %, voorspelde H2 mol% + 10 % of de maximale totale H2-flow + 30 %.',
    watch: ['FIC-30108', 'FIC-30148', 'AY-40061', 'AY-50101'], ref: 'OG stap 62, 65',
    check: (t) => both((n) => pv(t, FEEDS[n].h2b) >= 1.8),
  },
  {
    id: 'c-c2-auto', phase: 'C', title: 'Ethyleenflow opvoeren: ± 500 kg/h per stap, AUTO bij ± 5 t/h', screen: 'RXF1',
    doit: 'Verhoog de ethyleenflow naar elke reactor in stappen van ca. 500 kg/h, telkens als de reactortemperatuur onder controle is. Bij het Ziegler-systeem mag dit veel agressiever dan bij chroom. Zet de regelaar op AUTO zodra de flow ± 5 t/h is; is hij instabiel, terug naar MAN.',
    why: 'De productie volgt de ethyleenflow: elk ton extra ethyleen is 1 t/h polymeer en ± 3,5 GJ/h reactiewarmte die het koelsysteem moet afvoeren. Wacht je op een stabiele temperatuur, dan loopt de koeling mee; ga je te snel, dan ontstaat een temperatuurpiek. Een stabiele ethyleenflow is bovendien nodig voor een stabiele reactortemperatuur.',
    watch: ['FIC-30102', 'FIC-30142', 'TI-30130', 'TI-30170', 'TIC-30227', 'TIC-30267'], ref: 'OG stap 60, 64, 67',
    caution: 'Temperatuur > 87 °C: ethyleen terug. HI_HI-alarm op 90 °C (killen is de laatste redmiddel).',
    check: (t) => both((n) => live(t, FEEDS[n].c2) && c2Flow(t, n) >= 4500) && Math.abs(temp(t, 1) - START_T) < 3 && Math.abs(temp(t, 2) - START_T) < 3,
  },
  // ------------------------------------------------------------------ D
  {
    id: 'd-10', phase: 'D', title: 'Totale productie ca. 10 t/h', screen: 'REACT',
    doit: 'Voer ethyleen en catalyst samen op tot de totale productie JI-30003 ongeveer 10 t/h is. Verhoog de catalyst in stappen van 0,5 kg/h (FIC-30050) en wacht telkens tot de temperatuur weer stabiel is.',
    why: 'De zogenoemde “10 t/h-drempel” is het punt waarna de reactor zichzelf draagt: er is genoeg poeder in de lus voor de solids-regeling en de reactiewarmte is groot genoeg voor een stabiele koeling. Catalyst verhogen werkt met vertraging (verblijftijd): één stap tegelijk en wachten.',
    watch: ['JI-30003', 'JI-30004', 'FIC-30050', 'TI-30130', 'TI-30170'], ref: 'Slide “Reactor startup (2)” stap 7–9',
    check: (t) => total(t) >= 9.5,
  },
  {
    id: 'd-steam', phase: 'D', title: 'Stoom van het koelwatersysteem af', screen: 'COOL',
    doit: 'Sluit de stoom op het koelwatersysteem langzaam (XV-30221) en neem de opstartverwarmer E-3003 buiten dienst. Doe dit pas als de reactiewarmte voldoende is.',
    why: 'Bij de start kon de reactor de temperatuur niet zelf halen: stoom hield het koelwater warm. Met reactiewarmte werkt stoom tegen je – de koeling moet dan harder werken. Sluit de stoom langzaam, anders schiet de reactortemperatuur door (temperatuurpiek).',
    watch: ['XV-30221', 'TIC-30227', 'TIC-30267', 'TI-30130', 'TI-30170'], ref: 'OG stap 75',
    check: (t) => t.dc['XV-30221'].pv === 0 && Math.abs(temp(t, 1) - sp(t, 'TIC-30120')) < 1 && Math.abs(temp(t, 2) - sp(t, 'TIC-30160')) < 1,
  },
  {
    id: 'd-teal-ppm', phase: 'D', title: 'TEAL op 25 ppm Al op het poeder', screen: 'COCAT',
    doit: 'Stel de TEAL-flow zo in dat AY-30081/30082 ongeveer 25 ppm wt Al op het poeder geven (nooit minder dan 1 kg/h). Bevestig met de labmeting.',
    why: 'De TEAL-verhouding hoort bij de productie, niet bij de tijd. Te weinig TEAL laat de catalyst door verontreinigingen sterven; te veel geeft overmatig aluminium in het poeder (kwaliteit/kleur) en verspilling.',
    watch: ['AY-30081', 'AY-30082', 'FIC-30080', 'FIC-30081'], ref: 'OG stap 66, slide stap 13',
    check: (t) => both((n) => ai(t, n === 1 ? 'AY-30081' : 'AY-30082') >= 15 && ai(t, n === 1 ? 'AY-30081' : 'AY-30082') <= 36 && pv(t, FEEDS[n].teal) >= 0.9),
  },
  {
    id: 'd-hc', phase: 'D', title: 'Hydrocyclone-bovenstroom en spoeling opvoeren', confirm: true, screen: 'SLURRY',
    doit: 'Verhoog de overloop van de hydrocyclone (FIC-30181/30281, ontwerp 130 m³/h, stappen van ± 10 m³/h; de regelaar stuurt het toerental van P-3003 aan) mee met de productie en let op ΔP (PDI-30181/30281, alarm > 1,8 bar) en de onderloop-solids (QI-30183/30283, alarm > 50 %wt; HIC-30175 regelt de onderloop). Verhoog ook de koelspoeling op de hydrocyclonepomp(en). Neem de 2e hydrocyclone in dienst als de slurryverwarmer overbelast raakt (stoomklep > 60 % of ΔT < 15 °C). Bevestig als dit gedaan is.',
    why: 'De hydrocyclone concentreert de slurry: hoe meer poeder, hoe meer bovenstroom (solvent zonder poeder) je terug naar de reactor moet laten gaan om het poedergehalte uit de reactor te verhogen. Zonder opvoeren blijft de slurry te dun en moet de slurryverwarmer (V-4001 voeding) onnodig veel solvent verdampen.',
    watch: ['FIC-30181', 'FIC-30281', 'PDI-30181', 'PDI-30281', 'QI-30183', 'QI-30283', 'TIC-40203', 'TIC-40213'], ref: 'Slide “Reactor startup (2)” stap 11–12, OG stap 80–81',
  },
  {
    id: 'd-solids', phase: 'D', title: 'Solids-in regeling in dienst vanaf 32 %wt', screen: 'REACT1',
    doit: 'Verhoog het solvent (HSR/LSR) in stappen van 500 kg/h zodra de solids ± 30 % bereiken. Zodra XI-30132/30172 ≥ 32 %wt tonen, zet je de LSR-regelaars FIC-30103/30143 in CAS (dichtheidsregelaar DIC-30131/30161 als master). Dichtheid 524 kg/m³ ≈ 32 %wt, 550 kg/m³ ≈ 39 %wt.',
    why: 'Meer solvent = lagere solids. De solids-regeling houdt de slurrydichtheid constant, zodat de pompbelasting en de verblijftijd voorspelbaar blijven. Boven 39–40 %wt wordt de slurry te stroperig: de circulatiepomp trekt te veel stroom en er is risico op verstopping.',
    watch: ['XI-30132', 'XI-30172', 'DI-30131', 'DI-30161', 'FIC-30103', 'FIC-30143', 'II-30341'], ref: 'Slide “Reactor startup (2)” stap 10, OG stap 74, 76',
    caution: 'Solids mogen niet boven 39 %wt komen; stem de regelaar langzaam af.',
    check: (t) => both((n) => ai(t, n === 1 ? 'XI-30132' : 'XI-30172') >= 32 && t.plant.pid(FEEDS[n].lsr).actual === 'CAS'),
  },
  {
    id: 'd-lab', phase: 'D', title: 'Wacht op de dichtheidsmeting van het lab', confirm: true, screen: 'REACT',
    doit: 'Neem een poedermonster (onderkant V-4003) en wacht op de labmeting van de dichtheid. Bevestig als je de uitslag hebt (QI-3x04).',
    why: 'Pas als je de werkelijke dichtheid van het eerste poeder kent weet je hoeveel comonomeer er nodig is. Zonder meting start je comonomeer “op gevoel” en kan het grade verkeerd uitvallen.',
    ref: 'Slide “Reactor startup (2)” stap 14, OG stap 71',
  },
  {
    id: 'd-c6', phase: 'D', title: 'Comonomeer (hexeen) in dienst', screen: 'RXF1',
    doit: 'Start het hexeen naar beide reactoren (FIC-30105/30145 AUTO, > 300 kg/h). Houd C6 < 0,4 mol% (AE-40060C/AE-50100C) en C6/C2= < 0,05 (AY-40062/50102).',
    why: 'Hexeen wordt in de polymeerketen ingebouwd: het verlaagt de dichtheid en maakt het product taaier (copolymeer). Voor een homopolymeer mag je géén comonomeer voeden. Te veel hexeen maakt het poeder klevend en verlaagt de maximaal toelaatbare reactortemperatuur.',
    watch: ['FIC-30105', 'FIC-30145', 'AE-40060C', 'AE-50100C', 'AY-40062', 'AY-50102'], ref: 'OG stap 77, slide stap 15',
    check: (t) => both((n) => live(t, FEEDS[n].c6) && pv(t, FEEDS[n].c6) >= 300 && gcC6(t, n) < 0.4 + 1e-9) && ai(t, 'AY-40062') < 0.05 && ai(t, 'AY-50102') < 0.05,
  },
  {
    id: 'd-tup', phase: 'D', title: `Reactortemperatuur naar ${FINAL_T} °C in stappen van 0,2–0,3 °C`, screen: 'REACT',
    doit: `Verhoog het setpoint van TIC-30120 en TIC-30160 in stappen van maximaal 0,2–0,3 °C tot ${FINAL_T} °C (max. 2 °C per uur). Bij Ziegler monomodaal zijn de setpoints van beide reactoren gelijk.`,
    why: 'Een hogere temperatuur verhoogt de reactiesnelheid en dus de productie; maar de relatie is exponentieel. Grote stappen geven een temperatuurpiek die de koeling niet kan bijhouden. Gelijke setpoints houden de blokverhouding R-3001/R-3002 op ± 50 %.',
    watch: ['TIC-30120', 'TIC-30160', 'TI-30130', 'TI-30170', 'JI-30004'], ref: 'OG stap 78, slide stap 16–17',
    check: (t) => both((n) => Math.abs(sp(t, FEEDS[n].tic) - FINAL_T) < 0.3 && Math.abs(temp(t, n) - FINAL_T) < 0.7),
  },
  {
    id: 'd-s39', phase: 'D', title: 'Solids opvoeren naar 39 %wt (stappen van 1 %)', screen: 'REACT1',
    doit: 'Verhoog het dichtheidssetpoint van DIC-30131 en DIC-30161 in stappen van 1 %wt tot 37,5–39,5 %wt solids in beide reactoren.',
    why: 'Meer solids betekent meer productie per m³ solvent en dus minder te verdampen/recyclen solvent in de afvoersectie. De grens ligt bij 39 %wt – daarboven loopt de pompstroom op en wordt de slurry instabiel.',
    watch: ['XI-30132', 'XI-30172', 'DIC-30131', 'DIC-30161', 'II-30341', 'II-30342'], ref: 'OG stap 79',
    check: (t) => both((n) => ai(t, n === 1 ? 'XI-30132' : 'XI-30172') >= 37.5 && ai(t, n === 1 ? 'XI-30132' : 'XI-30172') <= 39.5),
  },
  {
    id: 'd-rate', phase: 'D', title: 'Productiedoel: 18 t/h totaal, blokverhouding 45–55 %', screen: 'REACT',
    doit: 'Pas de catalystflow aan om de productie te regelen (FIC-30050). Houd de productie van beide reactoren gelijk (blokverhouding JI-30004 tussen 45 en 55 %) en controleer de pompstroom II-30341/30342.',
    why: 'De catalystflow is de uiteindelijke productiehendel; ethyleen volgt de reactie. Monitor het pompvermogen: stijgt de stroom boven het alarmniveau, dan is de slurry te dik (solids te hoog) of de pomp wordt mechanisch bedreigd.',
    watch: ['JI-30003', 'JI-30004', 'II-30341', 'II-30342', 'JI-30341', 'FIC-30050'], ref: 'OG stap 84, slide “Actions after startup”',
    check: (t) => total(t) >= 18 && ai(t, 'JI-30004') >= 45 && ai(t, 'JI-30004') <= 55 && ai(t, 'II-30341') < 285 && ai(t, 'II-30342') < 285,
  },
  // ------------------------------------------------------------------ E
  {
    id: 'e-spec', phase: 'E', title: 'Hoger bemonsteren tot er spec-product is', confirm: true, screen: 'ANAL',
    doit: 'Verhoog de monsterfrequentie tot er spec-product wordt gemaakt, neem de H2/C2-verhoudingsregelaar en de Hx/C2-regelaar in dienst op basis van de labmetingen en pas de spec aan op basis van de pelletkwaliteit.',
    why: 'In de transitie is de GC-meting te traag om de smeltindex en dichtheid te sturen; het lab is de waarheid. Met de verhoudingsregelaars volgt de H2- en hexeenflow automatisch de ethyleenflow, zodat het product stabiel blijft.',
    ref: 'Slide “Actions during and after startup”',
  },
  {
    id: 'e-hex', phase: 'E', title: 'Hexaanverwijdering en HSR-scrubber', confirm: true, screen: 'SOLV',
    doit: 'Start de hexaan-/zware-componentenkolom C-5004 als het hexaanniveau stijgt, controleer de HSR-scrubber (HSR-vraag en refluxflow) en let op het niveau van D-5001 (isobutaan uit de reactoren).',
    why: 'In bedrijf neemt de hexaanconcentratie in de recycle toe: zonder verwijdering wordt het solvent “zwaarder” en verandert de reactorsamenstelling. De HSR-scrubber houdt de zware componenten uit de gasrecycle.',
    ref: 'OG stap 68, 72, 82; slide',
  },
  {
    id: 'e-degas', phase: 'E', title: 'Degasser: SAS A en SAS B starten', screen: 'DEGAS',
    doit: 'Zodra er poeder naar de degasser stroomt (productie > ca. 5 t/h, niveau in de HP-separator), start je beide SAS-sequenties (SAS A = UZV-40102A, SAS B = UZV-40105A: faceplate → START, of via het scherm DEGASSING). Start ze niet eerder: zonder poeder loopt het vullen op een time-out.',
    why: 'De SAS-sequenties (Solids Airlock Sequence) brengen het poeder van de HP-separator via een sluiskamer naar de lage-druk degasser. A en B werken om en om en synchroniseren hun drukvereffening: elke sequentie wacht op “ready” van de andere. Draait er maar één, of is er geen poeder (vul-time-out), dan wacht de sequentie op de operator (“continue or stop?”) – dat is ontworpen gedrag (het herhaalt zich tot de oorzaak weg is), geen storing. Bij normaal bedrijf verschijnt de vraag niet.',
    caution: 'Krijg je de vraag “Other SAS not ready for equalisation”? Controleer of de andere SAS draait en kies Continue; zonder poeder (te vroeg gestart) stop je ze weer.',
    watch: ['UZV-40102A', 'UZV-40105A'], ref: 'OG stap 69–70, 83',
    conds: [
      { label: 'SAS A draait', ok: (t) => t.degas.seq.A.running },
      { label: 'SAS B draait', ok: (t) => t.degas.seq.B.running },
    ],
  },
  {
    id: 'e-h2', phase: 'E', title: 'Waterstof nooit stoppen', confirm: true, screen: 'RXF1',
    doit: 'Lees: de waterstofvoeding naar de reactoren mag nooit gestopt worden zolang er catalyst in de reactor is. Alleen als de reactoren volledig gekilled zijn, de ethyleenflow gestopt is en alle solids uit de reactor zijn mag de waterstof dicht. Bevestig.',
    why: 'Zonder waterstof groeien de polymeerketens onbeperkt en plakken ze aan de reactorwand: fouling die alleen met hydrostraling te verwijderen is, weken stilstand.',
    ref: 'Slide “Actions during and after startup”',
  },
];

const guidePhases = [
  { id: 'A', title: P.A, why: 'Voor je ook maar één molecuul catalyst inspuit moet de omgeving kloppen: afvoer, katalysatorsysteem, temperatuur en solvent. De opstart van de Ziegler-katalysator is onvergevend – een fout in de voorbereiding is later nauwelijks te herstellen.' },
  { id: 'B', title: P.B, why: 'Waterstof, ethyleen en TEAL moeten in de reactor staan vóór de catalyst komt. Je meet met een trage GC: plan vooruit en stop vóór de streefwaarde.' },
  { id: 'C', title: P.C, why: 'De eerste catalyst op 1 kg/h. Het doel is een gecontroleerde start van de reactie, niet snelheid.' },
  { id: 'D', title: P.D, why: 'Met een draaiende reactie voer je ethyleen, catalyst, solids en temperatuur in kleine stappen op. Wacht telkens op een stabiele temperatuur.' },
  { id: 'E', title: P.E, why: 'De reactoren draaien; nu volgen de lab-gestuurde verhoudingsregelingen, de recoverysecties en de afvoer.' },
];

export const ZG_STARTUP: ScenarioDef = {
  id: 'U1-ZG-MONO',
  title: 'U1 · Opstart reactoren Ziegler monomodaal (uitleg per stap)',
  level: 'opstart',
  briefing: 'Beide reactoren staan vloeistofvol met schone isobutaan, de circulatiepompen en het koelsysteem lopen, alle voedingen zijn dicht. Start de reactoren op voor Ziegler monomodaal. De uitleg links geeft per stap wat je moet doen en waarom; rechts zie je de volledige volgorde en het opstartblad.',
  instructorNote: 'Koude opstart: alle voedingen dicht, selector HS-30129 staat op Chromium, V-3009 bijna leeg. De gids controleert de stappen in volgorde. Zet de snelheid op ×10–×50 tijdens de wachttijden (TEAL-voorlading ≈ 2 uur, productieopbouw 2–3 uur). Straffen: te hoge temperatuur, catalyst zonder TEAL of zonder waterstof, te weinig ethyleen met catalyst, solids > 41 %, KILL gebruikt.',
  setup: (t) => coldStart(t),
  timeline: [],
  guide: {
    intro: 'Ziegler monomodaal: beide reactoren produceren hetzelfde product (gelijke setpoints). De tussenbehandeling (IMT) is alleen voor bimodaal en blijft buiten dienst.',
    phases: guidePhases,
    sheet: [
      { label: 'Start-/eindtemperatuur', value: `${START_T} → ${FINAL_T} °C` },
      { label: 'Ethyleen vóór catalyst', value: '> 4 mol% (GC)' },
      { label: 'H2 vóór catalyst', value: '1 kg/h, GC > 0' },
      { label: 'H2/C2= (opstartblad)', value: '≤ 0,03 (+10 % marge)' },
      { label: 'H2 mol% (opstartblad)', value: '≤ 0,10' },
      { label: 'C6 / C6/C2=', value: '< 0,4 mol% / < 0,05' },
      { label: 'TEAL', value: '4 kg/h × 2 h → 1,5 kg/h → 25 ppm Al' },
      { label: 'Catalyst start', value: '1,0 kg/h (stappen 0,5)' },
      { label: 'Solids', value: '32 → 39 %wt' },
      { label: 'Productiedoel', value: '≥ 18 t/h, blok 45–55 %' },
    ],
    keyTags: ['AE-40060A', 'AE-50100A', 'AY-40061', 'AY-50101', 'TI-30130', 'TI-30170', 'JI-30003', 'XI-30132', 'II-30341', 'QY-30081'],
    steps,
  },
  actions: steps.map((s, i) => ({
    id: s.id,
    text: `${s.title}`,
    hint: s.doit,
    from: 0,
    until: 1e9,
    points: s.points ?? (s.confirm ? 2 : 4),
    why: s.why,
    check: s.confirm ? (_t, e) => !!e?.confirmed.has(s.id) : s.check ? (t, e) => s.check!(t, e as ScenarioEngine) : (t) => (s.conds ?? []).every((c) => c.ok(t)),
  }))
  ,
  penalties: [
    { id: 'hot', text: 'Reactortemperatuur > 90 °C (HI_HI)', points: 20, check: (t) => temp(t, 1) > 90 || temp(t, 2) > 90 },
    { id: 'noteal', text: 'Catalyst ingespoten zonder voldoende TEAL-voorlading (< 3 kg in de reactor)', points: 15, check: (t) => catOn(t) && (t.rx[0].tealInv < 3 || t.rx[1].tealInv < 3) && t.rx.some((r) => r.catRel !== null && r.catRel > 0.1) },
    { id: 'noh2', text: 'Catalyst ingespoten zonder waterstof in de reactor (fouling-risico)', points: 15, check: (t) => catOn(t) && (gcH2(t, 1) < 0.003 || gcH2(t, 2) < 0.003) },
    { id: 'c2hi', text: 'Te veel ethyleen opgebouwd vóór de catalyst (> 9 mol% werkelijk)', points: 10, check: (t) => t.rx.some((r) => r.c2Mol > 9) },
    { id: 'c2lo', text: 'Ethyleenconcentratie < 1,0 mol% terwijl er catalyst in de reactor is', points: 10, check: (t) => t.rx.some((r) => (r.catRel ?? 0) > 0.2 && r.c2Mol < 1.0 && r.act > 0.5 && r.tealInv > 5 && r.rp > 1) },
    { id: 'solids', text: 'Solids boven 41 %wt', points: 10, check: (t) => ai(t, 'XI-30132') > 41 || ai(t, 'XI-30172') > 41 },
    { id: 'kill', text: 'Reactor gekild (CO-gas)', points: 15, check: (t) => t.rx.some((r) => r.killed) },
    { id: 'amps', text: 'Circulatiepomp: stroom boven HI_HI (320 A)', points: 10, check: (t) => ai(t, 'II-30341') > 320 || ai(t, 'II-30342') > 320 },
  ],
  maxTime: 16 * 3600,
  speedHint: 50,
};
