import type { GuideStep, ScenarioDef, World } from './engine';

/**
 * Opstartscenario "Intermediate treatment sector (IMT)" – alleen voor bimodale producten.
 * Bron: INEOS OG 6.18 "Start-up of intermediate treatment sector" (45 stappen; PFD 3007/3009/3014/3015/3016).
 * Tagvertaling OTS: HSR-vulstroom = FIC-30284 (doc: FV30284), minflow = FIC-30286, transfer naar R-3002 = FIC-30291,
 * roerwerk = M-3004 (doc: M-3001), niveau V-3004 = LIC-30282, systeemdruk = PIC-30309 (bypass naar fakkel), membraan/E-5010-drukregelaar = PIC-30303.
 */
interface Imt { L: number; P: number; dry: number; mini: number }
const IMT_KEY = '__imt';
const getImt = (t: World): Imt => (t.plant as unknown as Record<string, Imt>)[IMT_KEY];

const imtSetup = (t: World): void => {
  const { plant } = t;
  const st: Imt = { L: 5, P: 0.2, dry: 0, mini: 0 };
  const first = !(plant as unknown as Record<string, unknown>)[IMT_KEY];
  (plant as unknown as Record<string, Imt>)[IMT_KEY] = st;
  for (const tag of ['P-3006', 'P-3007', 'M-3004']) plant.dc(tag).casCommand(0);
  for (const tag of ['UZV-30231', 'UZV-30041', 'XV-30301']) plant.dc(tag).casCommand(0);
  const man = (tag: string, out: number, sp = 0): void => { const p = plant.pid(tag); p.setMode('MAN'); p.out = out; p.sp = sp; };
  man('FIC-30284', 0); man('FIC-30286', 0); man('FIC-30291', 0); man('PIC-30309', 0, 0); man('PIC-30303', 0, 0); man('LIC-30282', 0, 40);
  plant.pid('PIC-30309').cfg.kp = 1.5; plant.pid('PIC-30309').cfg.ti = 20; (plant.pid('PIC-30309').cfg as { direct: boolean }).direct = true;
  plant.pid('FIC-30286').cfg.kp = 0.6; plant.pid('FIC-30286').cfg.ti = 8;
  const ok = { pv: 0, status: 'GOOD' as const };
  plant.pid('LIC-30282').pvSource = () => ({ ...ok, pv: st.L });
  plant.pid('PIC-30309').pvSource = () => ({ ...ok, pv: st.P });
  plant.pid('FIC-30284').pvSource = () => ({ ...ok, pv: plant.pid('FIC-30284').out / 100 * 30000 });
  plant.pid('FIC-30291').pvSource = () => ({ ...ok, pv: plant.pid('FIC-30291').out / 100 * 60 });
  plant.pid('FIC-30286').pvSource = () => ({ ...ok, pv: plant.dc('P-3006').pv === 1 && plant.dc('P-3007').pv === 1 ? plant.pid('FIC-30286').out / 100 * 40 : plant.dc('P-3006').pv === 1 ? plant.pid('FIC-30286').out / 100 * 20 : 0 });
  if (!first) return; // procesmodel maar één keer aan de plant koppelen
  plant.onPre((dt) => {
    const s = getImt(t);
    const fill = plant.pid('FIC-30284').pv; // kg/h
    s.L = Math.min(100, Math.max(0, s.L + (fill / 550 / 63) * 100 * dt / 3600 - (plant.pid('FIC-30291').pv / 63) * 100 * dt / 3600));
    const vent = plant.pid('PIC-30309').out / 100;
    const heat = plant.dc('M-3004').pv === 1 ? 0.003 : 0;
    s.P = Math.max(0, s.P + ((fill / 3000) * 0.01 + heat) * dt - vent * 0.05 * s.P * dt);
    const pumps = plant.dc('P-3006').pv === 1 || plant.dc('P-3007').pv === 1;
    if (pumps && s.L < 25) s.dry += dt; else s.dry = Math.max(0, s.dry - dt);
    s.mini = pumps && plant.pid('FIC-30286').pv < 4 ? s.mini + dt : 0;
  });
};

const lv = (t: World): number => getImt(t).L;
const pr = (t: World): number => getImt(t).P;
const run = (t: World, tag: string): boolean => t.plant.dc(tag).pv === 1;
const mode = (t: World, tag: string, m: string): boolean => t.plant.pid(tag).actual === m;

const steps: GuideStep[] = [
  // ---------------- A
  { id: 'a-blinds', phase: 'A', title: 'Blinds, spoelingen en lekdichtheid (stap 1, 6)', confirm: true, screen: 'INTERM',
    doit: 'Controleer dat alle blinds op de purges in de IMT zijn geplaatst, dat alle flenzen lektest zijn en dat leidingen en apparaten met stikstof zijn gespoeld.',
    why: 'De IMT bevat dezelfde slurry als R-3001: isobutaan met poeder en TEAL-resten bij druk. Een open purge of lekkende flens betekent een isobutaanwolk (explosiegevaar). Lucht in het systeem vergiftigt bovendien de katalysator in R-3002.',
    ref: 'OG 6.18 stap 1, 6' },
  { id: 'a-steam', phase: 'A', title: 'LS-desuperheater J-3001 en koelwater E-3005 (stap 2, 5)', confirm: true, screen: 'T3001',
    doit: 'Controleer dat de LS-desuperheater J-3001 beschikbaar is voor de IMT en dat koelwater op de scrubbercondensor E-3005 staat.',
    why: 'Zonder koeling op E-3005 condenseert de isobutaan uit het overheadgas niet en loopt de druk op; zonder LS-stoom kan V-3004 later niet verwarmd worden.',
    ref: 'OG 6.18 stap 2, 5' },
  { id: 'a-instr', phase: 'A', title: 'Instrumentatie en veiligheidskleppen (stap 3–4)', confirm: true,
    doit: 'Controleer of alle instrumenten werken en alle veiligheidskleppen geïnstalleerd en ingelijnd zijn.',
    why: 'V-3004 houdt maximaal 63 m³ bij 1,4 MPag. Een PSV die niet is ingelijnd of een dode drukmeting is de enige barrière tegen overdruk van de tank.',
    caution: 'Maximale druk V-3004: 14 barg.', ref: 'OG 6.18 stap 3–4' },
  { id: 'a-pic', phase: 'A', title: 'PIC-30309 in AUTO op 0,3 MPag (stap 7)', screen: 'T3001',
    doit: 'Zet drukregelaar PIC-30309 in AUTO met setpoint 3 barg (0,3 MPag). De handkleppen naar de fakkel staan open; de ingang naar het membraan A-5001 blijft dicht (XV-30301 dicht).',
    why: 'Bij het vullen met isobutaan verdringt de vloeistof gas en verdampt een deel. PIC-30309 houdt de druk constant door af te blazen naar fakkel/cracker.',
    watch: ['PIC-30309', 'LIC-30282'], ref: 'OG 6.18 stap 7',
    conds: [
      { label: 'PIC-30309 in AUTO', ok: (t) => mode(t, 'PIC-30309', 'AUTO') },
      { label: 'Setpoint ≈ 3 barg', ok: (t) => Math.abs(t.plant.pid('PIC-30309').sp - 3) < 0.6 },
      { label: 'XV-30301 (membraaningang) dicht', ok: (t) => t.plant.dc('XV-30301').pv === 0 },
    ] },
  { id: 'a-hc', phase: 'A', title: 'Hydrocycloon en sampler (stap 8–10)', confirm: true,
    doit: 'Controleer dat de hydrocycloon klaar is voor gebruik, dat in de sampler S-3001 een filter zit, en open de bodem van T-3001 naar tank V-3004.',
    why: 'Een sampler zonder filter laat poeder in de analyselijn lopen; de afvoer van T-3001 naar V-3004 moet open zijn zodat condensaat uit de scrubber niet ophoopt.',
    ref: 'OG 6.18 stap 8–10' },
  // ---------------- B
  { id: 'b-hsr', phase: 'B', title: 'HSR ingelijnd op de LSR-kop (stap 11)', confirm: true, screen: 'INTERM',
    doit: 'Controleer dat de HSR (heavy solvent recycle) is ingelijnd naar de LSR-kop van R-3002.',
    why: 'Isobutaan komt uit de HSR-kop. Zonder HSR-lijn kan V-3004 niet gevuld worden.', ref: 'OG 6.18 stap 11' },
  { id: 'b-fill', phase: 'B', title: 'V-3004 vullen via FIC-30284 (stap 12–13)', screen: 'INTERM',
    doit: 'Open UZV-30231 (instroom naar V-3004) en zet FIC-30284 in MAN op ca. 10 % (≈ 3000 kg/h). Controleer dat het niveau LIC-30282 stijgt.',
    why: 'De tank wordt eerst met schone isobutaan gevuld; zo test je de leidingen en kun je de roerwerken veilig starten voordat er slurry in komt.',
    watch: ['FIC-30284', 'LIC-30282', 'PIC-30309'], ref: 'OG 6.18 stap 12–13',
    conds: [
      { label: 'UZV-30231 open', ok: (t) => t.plant.dc('UZV-30231').pv === 1 },
      { label: 'FIC-30284 in MAN, 5–25 %', ok: (t) => mode(t, 'FIC-30284', 'MAN') && t.plant.pid('FIC-30284').out >= 5 && t.plant.pid('FIC-30284').out <= 25 },
      { label: 'Niveau V-3004 > 15 %', ok: (t) => lv(t) > 15 },
    ] },
  { id: 'b-agit', phase: 'B', title: 'Roerwerk starten en vulstroom stoppen (stap 14–16)', screen: 'INTERM',
    doit: 'Als het niveau boven 30 % is: start het roerwerk M-3004 en sluit FIC-30284 (MAN, 0 %). Controleer de stroom (AMPS) van het roerwerk en lokaal op lekkage van de olietafdichting.',
    why: 'Een roerwerk dat droog of te laag in de vloeistof draait beschadigt de askeerring. Boven 30 % staan de bladen ruim onder vloeistof. Is er een mechanisch probleem, dan stop je het roerwerk en sluit alle isobutaanstromen.',
    watch: ['LIC-30282', 'FIC-30284'],
    caution: 'Vulstroom pas sluiten ná de start van het roerwerk.', ref: 'OG 6.18 stap 14–16',
    conds: [
      { label: 'Niveau V-3004 > 30 %', ok: (t) => lv(t) > 30 },
      { label: 'Roerwerk M-3004 loopt', ok: (t) => run(t, 'M-3004') },
      { label: 'FIC-30284 gesloten (< 1 %)', ok: (t) => t.plant.pid('FIC-30284').out < 1 },
    ] },
  { id: 'b-press', phase: 'B', title: 'Druk opbouwen naar 0,9 MPag (stap 17)', screen: 'T3001',
    doit: 'Zodra 0,3 MPag (3 barg) is bereikt moet PIC-30309 de druk via de fakkelklep regelen. Verhoog daarna het setpoint naar 9 barg (0,9 MPag).',
    why: 'De IMT draait normaal op ca. 9 barg; de pompen P-3006/7 leveren elk maar 10 bar verschil, dus R-3002 moet op lagere druk (2,8 MPag) staan.',
    watch: ['PIC-30309'], caution: 'Maximum 14 barg. Wees er zeker van dat PIC-30309 in AUTO staat voor je het setpoint verhoogt.', ref: 'OG 6.18 stap 17',
    conds: [
      { label: 'PIC-30309 AUTO, SP ≈ 9 barg', ok: (t) => mode(t, 'PIC-30309', 'AUTO') && Math.abs(t.plant.pid('PIC-30309').sp - 9) < 0.6 },
      { label: 'Druk > 8,5 barg', ok: (t) => pr(t) > 8.5 },
    ] },
  // ---------------- C
  { id: 'c-mem', phase: 'C', title: 'Membraan A-5001 klaarmaken (stap 18)', confirm: true, screen: 'T3001',
    doit: 'Open de handkleppen in de lijn naar V-5003 (houd FV-30304 dicht) en in de lijn van het membraan naar fakkel/cracker (houd PV-30303 dicht). Open de bypass over XV-30301 en zet het membraan onder druk.',
    why: 'Het membraan scheidt isobutaan en ethyleen van waterstof en stikstof. Het mag niet plotseling onder druk komen: de bypass zorgt voor een zachte drukopbouw zonder schade aan de vezels.',
    ref: 'OG 6.18 stap 18' },
  { id: 'c-inlet', phase: 'C', title: 'Membraaningang XV-30301 open en PIC-30303 in dienst', screen: 'T3001',
    doit: 'Open XV-30301 (ingang membraan). Open PCV-30303 met de hand tot 10 % en controleer dat er flow naar de fakkel gaat. Zet daarna PIC-30303 in AUTO op 8 barg (0,8 MPag).',
    why: 'Het membraan vraagt een constant drukverschil; PIC-30303 regelt de druk op de permeaatzijde. PIC-30309 (bypass) moet dan gesloten blijven omdat PIC-30303 de druk overneemt.',
    watch: ['PIC-30303', 'PIC-30309', 'FI-30301'], ref: 'OG 6.18 stap 18',
    conds: [
      { label: 'XV-30301 open', ok: (t) => t.plant.dc('XV-30301').pv === 1 },
      { label: 'PIC-30303 AUTO, SP ≈ 8 barg', ok: (t) => mode(t, 'PIC-30303', 'AUTO') && Math.abs(t.plant.pid('PIC-30303').sp - 8) < 0.6 },
    ] },
  // ---------------- D
  { id: 'd-line', phase: 'D', title: 'Pompen P-3006/7 inlijnen en seal flush testen (stap 19–25)', confirm: true, screen: 'INTERM',
    doit: 'Open de handkleppen van V-3004 naar de pompen, de uitlaat van P-3007 en de minimumflowleiding terug naar V-3004. Open de HSR-spoeling naar beide pompen (ca. 300 kg/h; FISL-30283/30285) en test ook de bypass-strainers. Zet daarna weer op de normale lijn.',
    why: 'De mechanische afdichtingen van P-3006/7 worden gespoeld met schoon HSR. Zonder spoeling loopt de afdichting droog en lekt isobutaan. Verschillen tussen hoofd- en bypassflow wijzen op een vuile strainer.',
    ref: 'OG 6.18 stap 19–25' },
  { id: 'd-mini', phase: 'D', title: 'Minimumflowleiding open, transfer dicht (stap 21)', screen: 'INTERM',
    doit: 'Houd FIC-30291 (transfer naar R-3002) met de hand dicht (MAN 0 %) en open FIC-30286 (minimumflow naar V-3004) met de hand op 100 %. Open UZV-30041 (uitlaat van V-3004 naar de pompen).',
    why: 'De pompen mogen niet tegen een gesloten uitlaat draaien: de minimumflowleiding houdt een minimaal debiet door de pompen zodat ze niet oververhitten.',
    watch: ['FIC-30286', 'FIC-30291'], ref: 'OG 6.18 stap 21',
    conds: [
      { label: 'UZV-30041 open', ok: (t) => t.plant.dc('UZV-30041').pv === 1 },
      { label: 'FIC-30291 MAN 0 %', ok: (t) => mode(t, 'FIC-30291', 'MAN') && t.plant.pid('FIC-30291').out < 1 },
      { label: 'FIC-30286 MAN ≥ 90 %', ok: (t) => mode(t, 'FIC-30286', 'MAN') && t.plant.pid('FIC-30286').out >= 90 },
    ] },
  { id: 'd-fill40', phase: 'D', title: 'V-3004 aanvullen tot 40 % (stap 26)', screen: 'INTERM',
    doit: 'Vul V-3004 opnieuw bij met FIC-30284 (MAN 10 %) tot het niveau ca. 40 % is. Sluit daarna FIC-30284 weer.',
    why: 'De pompen hebben een minimale zuigdruk (NPSH) nodig. Onder 25–30 % cavitateren ze en zuigen ze gas.',
    watch: ['LIC-30282'], caution: 'Start de pompen niet onder 25 % niveau (droog lopen).', ref: 'OG 6.18 stap 26',
    conds: [
      { label: 'Niveau ≥ 40 %', ok: (t) => lv(t) >= 40 },
      { label: 'FIC-30284 gesloten', ok: (t) => t.plant.pid('FIC-30284').out < 1 },
    ] },
  { id: 'd-pumps', phase: 'D', title: 'P-3006 starten, daarna P-3007 (stap 26)', screen: 'INTERM',
    doit: 'Start P-3006 en controleer of de pomp normaal draait. Start dan P-3007 (de pompen werken in serie).',
    why: 'Elke pomp levert maar ca. 10 bar. In serie halen ze samen het drukverschil om slurry tegen de druk van R-3002 in te transporteren. Eerst P-3006 starten zorgt dat P-3007 voldoende zuigdruk heeft.',
    watch: ['P-3006', 'P-3007', 'FIC-30286'], ref: 'OG 6.18 stap 26',
    conds: [{ label: 'P-3006 loopt', ok: (t) => run(t, 'P-3006') }, { label: 'P-3007 loopt', ok: (t) => run(t, 'P-3007') }] },
  { id: 'd-auto', phase: 'D', title: 'FIC-30286 in AUTO op de som van de minimumflows (stap 27)', screen: 'INTERM',
    doit: 'Zet FIC-30286 in AUTO met een setpoint gelijk aan de som van de minimumflows van beide pompen (vendorgegevens: ca. 30 m³/h).',
    why: 'Zo houdt de regelaar automatisch genoeg flow door de pompen, ook als de transferflow naar R-3002 later dicht gaat.',
    watch: ['FIC-30286'], ref: 'OG 6.18 stap 27',
    conds: [
      { label: 'FIC-30286 AUTO', ok: (t) => mode(t, 'FIC-30286', 'AUTO') },
      { label: 'Setpoint 20–40 m³/h', ok: (t) => t.plant.pid('FIC-30286').sp >= 20 && t.plant.pid('FIC-30286').sp <= 40 },
    ] },
  { id: 'd-stop', phase: 'D', title: 'Pompen stoppen en HSR afsluiten (stap 28)', screen: 'INTERM',
    doit: 'Stop P-3006 en P-3007, sluit de HSR-toevoer naar de IMT (FIC-30284 dicht, UZV-30231 dicht).',
    why: 'De pomptest is klaar. Een open HSR-lijn terwijl de IMT niet gebruikt wordt, kan V-3004 laten overvullen.',
    caution: 'Risico op overvullen van het vat.', ref: 'OG 6.18 stap 28',
    conds: [
      { label: 'P-3006 en P-3007 gestopt', ok: (t) => !run(t, 'P-3006') && !run(t, 'P-3007') },
      { label: 'UZV-30231 dicht', ok: (t) => t.plant.dc('UZV-30231').pv === 0 },
      { label: 'FIC-30284 dicht', ok: (t) => t.plant.pid('FIC-30284').out < 1 },
    ] },
  // ---------------- E
  { id: 'e-hc', phase: 'E', title: 'Hydrocycloon V-3003 in dienst nemen (stap 29–34)', confirm: true, screen: 'INTERM',
    doit: 'Open de LSR-voeding naar de hydrocycloon (FV-30129 handmatig 10 %), de LSR-spoeling naar de pomp P-3005 (200–300 kg/h, FT-30261) en neem zo nodig de bypass-strainer in dienst. Stop de isobutaan als de druk 3,0 MPag bereikt (PT-30263). Ontlucht de hydrocycloon via een flexibel naar de fakkel en plaats daarna de blinds terug.',
    why: 'De hydrocycloon scheidt slurry en moet vrij van lucht en stikstof zijn voor hij in dienst komt. De flexibele slang moet de hoge druk aankunnen – anders is er een isobutaanlek bij de ontluchting.',
    caution: 'Controleer of het flexibel tegen de druk bestand is.', ref: 'OG 6.18 stap 29–34' },
  { id: 'e-steam', phase: 'E', title: 'Stoom op de V-3004-mantel en de slurryverwarmer (stap 35–42)', confirm: true, screen: 'INTERM',
    doit: 'Open VLS-stoom naar de slurryverwarmer E-3004 en de mantel van V-3004, en leg het condensaat op de pumping trap. Open LS-stoom naar de pumping trap en de ontluchting naar atmosfeer. Open FIC-30281 en FIC-30280 handmatig op 10 % en controleer stoomflow en opwarming van de leidingen.',
    why: 'De slurry in V-3004 moet op temperatuur gehouden worden zodat waterstof vrijkomt. De pumping trap voert het condensaat af zonder dat stoom meegesleurd wordt.',
    ref: 'OG 6.18 stap 35–42' },
  { id: 'e-pcv', phase: 'E', title: 'Drukregeling onderkant V-3003 (stap 43–44)', confirm: true, screen: 'INTERM',
    doit: 'Open het blokventiel XV-30260 onder V-3003 en open PV-30263 met de hand 10 %. Zakt de druk niet, open dan verder tot de minimale uitgang (ca. 22 %).',
    why: 'Als de druk niet zakt zit er mogelijk een brok poeder in de klep; die moet je losblazen voor de IMT in bedrijf gaat.',
    ref: 'OG 6.18 stap 43–44' },
  { id: 'e-ready', phase: 'E', title: 'IMT gereed om met beide reactoren te verbinden (stap 45–46)', confirm: true, screen: 'INTERM',
    doit: 'Stop alle isobutaanstromen naar de IMT. De sector is nu klaar om met R-3001 en R-3002 verbonden te worden voor de bimodale productie.',
    why: 'Verbind de IMT pas met de reactoren als alles hierboven gecontroleerd is; slurry van R-3001 komt dan direct in V-3004.',
    ref: 'OG 6.18 stap 45–46' },
];

export const IMT_STARTUP: ScenarioDef = {
  id: 'U2-IMT',
  title: 'U2 · Opstart intermediate treatment (bimodaal)',
  level: 'opstart',
  briefing: 'De intermediate treatment sector (V-3004, T-3001, P-3006/7, membraan A-5001) staat leeg en drukloos en is nog niet met de reactoren verbonden. Neem de sector in gebruik volgens OG 6.18. De gids legt per stap uit wat je doet en waarom.',
  instructorNote: 'Alle kleppen en pompen staan dicht, V-3004 op 5 %, druk 0,2 barg. Zet de snelheid op ×10–×50 tijdens het vullen. Straffen: overvullen van V-3004 (> 90 %), druk > 14 barg, pompen draaien onder 25 % niveau of zonder minimumflow.',
  setup: imtSetup,
  timeline: [],
  guide: {
    intro: 'Deze gids neemt de IMT in gebruik die alleen bij bimodale productie nodig is: V-3004 vullen en roeren, de druk opbouwen en het membraan A-5001 in dienst nemen, de pompen P-3006/7 testen en de hydrocycloon en stoom in dienst nemen.',
    phases: [
      { id: 'A', title: 'A · Voorbereiding', why: 'Controleer eerst de veiligheid van de sector voordat er isobutaan in komt.' },
      { id: 'B', title: 'B · V-3004 vullen en druk opbouwen', why: 'Eerst met schone isobutaan vullen en het roerwerk starten; daarna de druk opbouwen.' },
      { id: 'C', title: 'C · Membraan A-5001 in dienst', why: 'Het membraan verwerkt het overheadgas; zacht onder druk brengen.' },
      { id: 'D', title: 'D · Pompen testen', why: 'P-3006 en P-3007 werken in serie en hebben minimumflow en voldoende niveau nodig.' },
      { id: 'E', title: 'E · Hydrocycloon en stoom', why: 'Laatste voorzieningen voordat de sector met de reactoren verbonden wordt.' },
    ],
    sheet: [
      { label: 'V-3004 inhoud', value: '63 m³, max 14 barg' },
      { label: 'PIC-30309', value: '3 barg → 9 barg' },
      { label: 'PIC-30303 (membraan)', value: '8 barg' },
      { label: 'Roerwerk starten', value: 'niveau > 30 %' },
      { label: 'Pompen starten', value: 'niveau ≥ 40 %' },
      { label: 'Seal flush', value: '≈ 300 kg/h' },
    ],
    keyTags: ['LIC-30282', 'PIC-30309', 'PIC-30303', 'FIC-30284', 'FIC-30286', 'FIC-30291', 'TI-30303'],
    steps,
  },
  actions: steps.map((s) => ({
    id: s.id, text: s.title, hint: s.doit, from: 0, until: 1e9, points: s.confirm ? 2 : 4, why: s.why,
    check: s.confirm ? (_t, e) => !!e?.confirmed.has(s.id) : (t) => (s.conds ?? []).every((c) => c.ok(t)),
  })),
  penalties: [
    { id: 'over', text: 'V-3004 overgevuld (> 90 %)', points: 20, check: (t) => lv(t) > 90 },
    { id: 'press', text: 'Druk in de IMT boven 14 barg', points: 20, check: (t) => pr(t) > 14 },
    { id: 'dry', text: 'Pompen draaien onder 25 % niveau (droog lopen)', points: 15, check: (t) => getImt(t).dry > 5 },
    { id: 'mini', text: 'Pompen draaien zonder minimumflow', points: 10, check: (t) => getImt(t).mini > 30 },
  ],
  maxTime: 6 * 3600,
  speedHint: 20,
};
