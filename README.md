# Operator Training Simulator (OTS) – DeltaV Live look & feel

Webgebaseerde OTS (HTML + TypeScript, Vite) waarmee een operator in opleiding veilig een installatie leert **bedienen**.
De app bevat **geen** bouwgereedschap: installaties en scenario's zijn ingebakken (TypeScript-data).

```
npm install
npm run dev        # ontwikkelserver
npm test           # vitest
npm run build      # typecheck + productiebuild
```

## Architectuur (3 lagen)

| Laag | Map | Inhoud |
|---|---|---|
| 1. Procesmodel | `src/model/` | Trouw aan de D-SPICE/K-Spice-moduledocumenten: `Valve`, `PipeFlow`, `Filter`, `CentPump`, `RotorSpeed`, `PressNode`, `OpenVessel` (TwoPhaseVessel-geometrie), netwerksolver (`network.ts`), spline, thermo-interface (`fluid.ts`, voorlopig water). Elke module meldt zijn eigen malfunctions (`Malfunctional`). |
| 2. DCS (DeltaV Live) | `src/dcs/` | AI/DC/PID/EM-blokken, modi, cascade, permissives/interlocks, alarmbeheer (ranking, horn, shelving, unit-alarmen), Event Journal, historian. |
| 3. Scenario & instructeur | `src/scenarios/` | Installaties (`tank101.ts` + `tank101Process.ts` koppelen model aan DCS), scenario-engine (`engine.ts`: tijdlijn met ramps, verwachte acties met tijdvenster, score, nabespreking), scenariobibliotheek (`library.ts`). |
| UI | `src/ui/` | Procesbeeld met gems, faceplates, alarmbanner/lijst, trends, vensters, instructeurspaneel, scenariovenster. |

Regel: de operator ziet uitsluitend wat een DCS ook zou tonen (transmitters, alarmen, modi). Interne modelvariabelen blijven in laag 1.

## Rollen
`OPERATOR` (standaard), `SUPERVISOR` (shelving, bypass, area filtering) en `INSTRUCTOR` (malfunctions, scenario-notities).
Wachtwoorden staan in `src/config.ts` (didactische drempel, geen beveiliging). Logon en elke instructeursactie komen in het Event Journal.

## Theorie → code
| Document | Module | Wat is overgenomen |
|---|---|---|
| Valve | `model/valve.ts` | Av = 2,4·10⁻⁵·Cv, 7 karakteristieken, blok/bypass, leidingequivalent, ramp/eerste-orde-actuator, fail_pos, lek, stuck, kritische stroming |
| PipeFlow | `model/pipe.ts` | Cv = 46280·√(d⁵/(f·L)), Swamee-Jain, K-verliezen, hoogte, extra Cv in serie (Filter) |
| Filter | `model/filter.ts` | Cv = m_r(1−P)/(C1·√(ρ_r(Δp_r+Δp_f))) |
| CentPump | `model/pump.ts` | Tabellen H(q)/η(q) met spline, affiniteitswetten, check valve, tau_flow, plugging, wear, gas |
| RotorSpeed | `model/rotor.ts` | Energiebalans met bisectie, koppel-toerentalcurve, Ieff, verliezen, stabiliteitsfactor, trip, running/stopped-drempels |
| PressNode | `model/network.ts` | Compressibiliteit (modulus), lek m = Av√(ρ(P−P₀)), impliciete netwerkoplossing |
| TwoPhaseVessel | `model/geometry.ts`, `network.ts` | V = (α_tf+α_bd)π/12·D³ + π/4·D²·L, niveau↔volume (horizontaal/vertikaal), hydrostatische nozzledruk |

| Burner | `model/burner.ts` | Stoichiometrie (vgl. 1–4), stookwaarde, adiabatische vlam-enthalpie, convectie + WSGG-straling, vlam/pilot/flameout (gebruikt door de activator-oven F-2002) |
| Hydrocyclone | `model/hydrocyclone.ts` | Q = Nl·Av·√(ΔP/ρ), Av ook uit referentiedebiet/ΔP, ActiveLiners, reject-curve uit PDR |
| PidController (K-Spice) | `dcs/pid.ts` | Optioneel: afgeleide actie, SP-limieten en SP-ramp, uitgangsrate, foutdeadband, feedforward, aan/uit, afwijkingsalarm |

Nog niet geïmplementeerd (gepland): GainRelay, SFC-engine (sequences), HeatExchangerStream (gediscretiseerd; koelers gebruiken ε-NTU),
FlashCalculator/thermo-pakket (PT/PH/UV-flash), volledig TwoPhaseVessel (gas/vloeistof), RotorSpeed gekoppeld aan de pompen.

## Tests
`tests/model.test.ts` controleert de modellen tegen de vergelijkingen uit de documenten; `tests/sim.test.ts` de DCS-laag;
`tests/scenarios.test.ts` laat een goede en een passieve operator de scenario's doorlopen.

## v0.3 – DeltaV Live-look (Silver-thema)
Gebaseerd op de DeltaV Live-trainingsdocumenten (Display Navigation, Simulated Process, Discrete/Analog Operations, Alarms and Events,
Motor Control, Regulatory Control, Trending, Cascade, Unit Alarms, Equipment Modules).
- **Werkbalk** met pictogrammen (zoeken, diagnostics, Tools, refresh, alarmlijst, unit-alarmen, area filtering, PHV chart/events, Watch Area, help)
  en rechts datum/tijd + gebruiker. **Tools-menu**: Print, Reset Layout, Display Set, Themes (Silver/Night), Languages.
- **Navigatiebalk**: ← → (display-historiek), ↑ (één niveau omhoog in de hiërarchie), ⌂ (home) en **display-set-tabs** met alarmtelling (rollup) en
  dropdown naar onderliggende displays. Hiërarchie in `src/ui/displays.ts` (`level`, `parent`): OVERVIEW (L1) → TANK101 (L2) → Trends (L4).
- **Alarmbanner** onderaan (zoals Live): pills met prioriteitsicoon (critical rood ⊗, warning geel ▲, advisory paars ▼), hover-popup met details,
  rechts ack-all, silence horn, horn aan/uit, direct-access (Help / Faceplate / Primary), help en node-status.
- **Faceplates** in Live-stijl: tag + beschrijving, PV/OUT, SP-slew + SP-slider op de PV-balk met alarmgrenzen, target/actual mode, OUT-balk,
  mini-trend, alarmlijst (Ack / Alarm / Help) en 5 ronde snelkoppelingen (detail, primary, Control Studio, PHV, ack). Discreet: state-knoppen met
  zwarte SP-rand, Accept, State Transition (Time Limit / Elapsed), Device State, Fail Alarm. EM: Run Command, Run, Restart Current Command.
- Kleurconventie in `src/dv.css` (variabelen bovenaan): klep/pomp open = groen, dicht = donker; alarmkleuren volgens DeltaV.
- OTS-functies (reset, scenario's, instructeur, snelheid, pauze) staan in een aparte donkere strook bovenaan; die bestaan niet in echt DeltaV.

## v0.4 – Catalyst Feed & Interface (HDPE slice 1)
- Site **CATALYST** naast TANK101 (eigen plant/alarmlijst, wisselt automatisch mee met het display). Displays: `CATALYST FEED` (layout naar de Shell/Franklin-screenshot: Zg-lijn links, Cr-lijn midden, V-3009 onder, S-3003 rechtsboven, V-3010 + pompen rechtsonder), `C&E`, `TRENDS`.
- Model volgens *Control sequences for DCS* (Technip/Shell, §4) en Ineos *Chapter 5 Catalyst Injection*: twee aparte charge pots (Zg 17,6 L, Cr 91 L), gedeelde isobutaanspoeling FV-30040 (FIC-30040, F = 2200 kg/h, ramp 100 kg/h/s), SEQ-3050A (Cr, met WET) / 3050B (Zg) met de documentparameters (level_start 50 %, level_max 85 %, t_fill 50/45 s, t_vent 10 s, Pvent 2 barg, Pwet 9 barg, t_wet 30 s, t_dilute 10 min, N2-finale spoeling 25 + 5 s). De sequentie loopt cyclisch (RUN tot STOP); een fout of interlock zet haar in HELD (Failed).
- SEQ-3050C: massabalans elke 10 s met vulfactoren FF_Cr 0,75 / FF_Zg 0,85, bulk Cr 200 kg/m³, Und_Cat_Conc 150 kg/m³; INIT CONC en "manual" (berekening bevriezen). Het fysische model kent de echte concentratie; verschil door verkeerde FF, ontmengd Zg (M-3002 uit), bezonken catalyst (M-3003 uit) = trainingsmateriaal (instructeur-lade).
- Interlocks: 450KS-120 (LIR-degasser laag → spoeling dicht), geen gelijktijdige Cr/Zg-overdracht, LIR-top + N2 niet tegelijk (I-3010/I-3011), CAT_SEL vergrendeld tijdens de sequentie.
- Tags: FV/FT/LT/FIC-30060, XV-30061/62/63, HS-30129, SEQ-3050, I-3001/I-3002, S-3012-3, P-3008A/B, M-3002/M-3003 uit de Ineos-documenten; KSV-301xx (= 430KSV1xx), LT-30043/52, PT-30044/54, FIC-30040 uit het Technip-sequentiedoc zonder het cijfer 4; overige (PIC-30010, PT-30060, DI-30060, XV-30057, TEA) zijn **OTS-toewijzingen** → verifiëren met de P&ID.
- Aannames/vereenvoudigingen: pompcapaciteit 3,2 m³/h (Ineos: ~1500 kg/h bij normale LIR); CAT_SEL heeft 2 standen (Bimodal Ziegler niet apart); één LIR-spoelkring; vereenvoudigde TEA; S-3003/V-3011 alleen als sink; **C&E-matrix zelf gereconstrueerd** (controleer met HZS_30132/30240); concentratie-instelpunt 2,5 kg/m³ volgens licensing-scherm (Ineos-bedrijfsvenster 4–20 g/L).
- Toolbar-iconen en Silver-thema aangepast (tweekleurige iconen, donkere OTS-balk, vlakke tabs, vierkante badges, tabular-nums).

## v0.5 – Co-catalyst en reactoren (alleen graphics)
- Nieuwe displays (site CATALYST): `COCAT` (Co-Catalyst Systems), `REACT` (R-3001/R-3002 + Intermediate Treatment), `REACT1` / `REACT2` (detail, niveau 3; opent door op de reactor te klikken).
- Modules staan in `src/scenarios/hdpeStatic.ts`: **statische** waarden (constant + ruis, PID's volgen SP). Nog geen procesgedrag.
- Tags zijn afgeleid van de slides (430xxx → 30xxx, 43xxx → 3xxx) en moeten tegen de P&ID gecontroleerd worden.
- HS-30500 (Intermediate Treatment) staat standaard "in service"; de R-3002 katalysator- en co-katalysatorvoeding staat standaard dicht.
- Alarmrollup op tegel/tab werkt nu over meerdere units (`unit?: string | string[]`).
- Links: reactor → detail, "Catalyst" → CAT, "Co-catalyst" → COCAT, "To R-300x" → detail.

## v0.6 – Reactor cooling en scenario "High reactor temperature"
- Nieuw display `COOL` (Rx Cooling, niveau 3 onder REACTORS): dubbele mantel, gesloten koelwaterlus (pomp P-3011/3012, strainers), plaatkoelers E-3002A/B en E-3003A/B met twee regelkleppen per reactor (TCV-30120A/B, TCV-30160A/B; één TIC, beide kleppen gelijk), CWS/CWR en trend. Bereikbaar via de link op het reactoroverzicht en de reactordetails.
- `src/scenarios/reactorProcess.ts`: thermisch model per reactor (reactiewarmte 3558 kJ/kg PE, Arrhenius, mantel, koelwaterlus, ε-NTU plaatkoelers, KILL). Parameters worden uit de nominale toestand afgeleid; stationair bij start.
- TIC-30120/30160 zijn nu echte regelaars (gemiddelde van 4 TI's). Alarmen: TI HI (SP+2) en HIHI (SP+5), koelwaterflow LO, jacket return HI.
- Scenario (instructeurspaneel, "Reactors – high temperature"): *restrict valves to plate coolers* (analoog aan MCL `WMr_restrict_valves_to_plate_coolers`), strainer plugging, plate cooler fouling, catalyst activity, pomptrips, TI-fouten, optionele AUTO KILL. Operator kill: open XV-30110 / XV-30150 (of C&E I-3002). Reset in het paneel.
- Aannames: koelkringtags (FI-30121, TI-30121/2/4/5, PDI-30121, P-3011/12, XV-30110/30150, TI-30126/30166) en de plaatkoelers E-3002/3003 A/B zijn afgeleid, niet uit een P&ID; de Shell-graphics bevatten geen apart koelscherm (enkel de link E43002). Katalysatoractiviteit is nog niet gekoppeld aan het katalysatorscherm.

## v0.7 – Ziegler-Natta kinetiek in de reactoren
- `src/model/zieglerModel.ts` = ongewijzigde kopie van `calculateReactionRates` uit repo av4181/Ziegler.
- `src/model/zieglerReactor.ts`: CSTR rond die kinetiek (toestanden M1, M2, H2, N0, N1/N2, Y0 per site-type; stijve integratie). Katalysatoractivering is quasi-oogenblikkelijk (ka/kaa ≈ 1e18); de katalysatorvoeding wordt bij constructie gekalibreerd op de nominale productie (R-3001 12,4 t/h, conversie ≈ 85 %). Resultaten worden gecachet.
- `ReactorProcess` gebruikt nu die kinetiek in plaats van een vaste Arrhenius-factor: Rp hangt af van T, C2-flow, H2-flow (FIC-…104/108), katalysatorvoeding en verblijftijd. Warmtemassa verhoogd (slurry + staal).
- Nog niet gebruikt: Cr-katalysator (S1/kaH-pad), momenten Y1/Y2 en dode polymeermomenten (→ MI/dichtheid-voorspelling QI-3x01/03), hexeen-dynamiek (vaste voedingsconcentratie), koppeling met het katalysatorscherm, en de Fortran-rekenblokken (absorptie, degassing).

## v0.8 (v11)
- TANK101-scherm, -site, -scenario's en -tests zijn verwijderd; de app start op het Overview.
- Surge tank **V-3002** van het reactorkoelsysteem (`src/scenarios/surgeTank.ts`) hergebruikt de TANK101-logica (vat + pomp + niveauregeling):
  LI-30221 / LIC-30221 → LV-30220 + XV-30220 (make-up gepolijst water), pompen P-3004A/B met droogloop-interlock, N2-blanket PIC-30222 (0,5 barg, PSV 0,7), interlock I-3007-O, thermische uitzetting uit de koelwaterlus.
- Scherm RX COOLING toont het gemeenschappelijke deel (V-3002, P-3004A/B) onder de twee reactorkoelkringen; instructeurspaneel heeft lek / verlies gepolijst water / N2-verlies / LV-30220 vast / pomptrips.
- Scenario's: S1 surge tank hoog niveau, S2 verlies koelwater, S3 hoge reactortemperatuur.
- Navigatiefix: het ▾-menu onder de display-set-tabs (o.a. REACTORS → RX COOLING) sloot op mousedown vóór de click; menu sluit nu pas bij een klik buiten het menu.

## v0.9 (v12)
- Koelsysteem herwerkt volgens de P&ID (OG63) en de Innovene S "Reactor cooling system"-presentatie: **één** circulatiepomp P-3004A/B (één stand-by) voor beide reactoren; de aparte jacketpompen P-3011/P-3012 en de koelwaterkleppen op de secundaire zijde zijn weg.
- Enkel de koelmiddelzijde wordt geregeld: TIC reactor → TIC-30227/30267 (aanvoertemperatuur mantel) → TZV (kant van koeler E-3002A/B) en FIC-30224/30264 (totale flow) → FZV (bypass). Koelwater naar E-3002 = constante stroom van de koeltoren.
- E-3003 opstartverwarmer (LS-stoom XV-30221, I-3006-O), PDI-30225 pompzuigzeef.
- Smalle niveau-indicatoren in V-3002 en de co-catalyst voedingsvaten V-3015/V-3016.
- S3 (hoge reactortemperatuur) gebruikt restrictie TZV + vervuiling E-3002 + warmer koelwater.

## v0.10 (v13)
- S3 (hoge reactortemperatuur) milder gemaakt (TZV 70 %, vervuiling 50 %, CW +4 °C): ethyleen terugnemen (±25 %) brengt de temperatuur terug; zonder ingreep piek ≈ 104 °C. De reactor reageert traag (thermische massa).
- Kill gas (CO): header → XV-30110/XV-30150 → bovenkant reactor op COOL, REACT en R-3001/R-3002.
- Solids in control: dynamische vaste-stofbalans, DI-30131/30161 berekend; DIC-30131/30161 is master van de LSR-flow (FIC-30103/30143, CAS).
- Nog te doen uit de nieuwe documenten: H2/C2-ratioregeling met split-range (FIC-30104/30108), catalyst feed control, N2-spoelverbindingen, R2-outlets A/B, hot return.

## v0.11 (v14) – schermen uit SHELL_DCS_Graphics
- Negen nieuwe schermen als data (`src/scenarios/screens/*.ts`, generiek raamwerk `src/scenarios/sketch.ts` + `src/ui/sketchDisplay.ts`): FEED, CR CAT PREP (vendor-unit), RX SLURRY, DEGASSING, LP SEPARATION, RESIN ADDITIVES, EXTRUDER, FLARE, UTILITIES. "PE3" is uit alle namen verwijderd.
- Instrumenten, kleppen, motoren zijn bedienbaar maar nog niet gekoppeld aan een procesmodel; tags volgen de bestaande conventie (430xxx → 30xxx, 450xxx → 50xxx, …). Verbindingen volgen later.
- Tabvolgorde = procesvolgorde; het overzicht heeft nu 12 tegels.
- Nog te doen: V-3009 leegloop/catalystbereiding op het catalyst-feedscherm, piping-details op de nieuwe schermen verfijnen.

## v0.12 (v15) – structuur
- UI: één bestand per scherm in `src/ui/screens/*Display.ts` (naast `reactorDisplays.ts`); layout-data per scherm in `src/scenarios/screens/*.ts`.
- Model: één bestand per D-SPICE-element in `src/model/` (nieuw: `hydrocyclone.ts`; TwoPhaseVessel-geometrie zit in `geometry.ts`). Volgende: separator, drum, compressor, heat exchanger stream, flash calculator, column tray/packed stage, adsorber.

## v0.13 (v16) – degasser + SAS-sequentie
- **Model** (`src/model`): `twoPhaseVessel.ts` (D-SPICE TwoPhaseVessel: gasfase isotherm ideaal gas, poederinventaris/niveau, volatielen-uitdamping met stripfactor, `gasFlow` = klepvergelijking met kritische begrenzing en geregulariseerde √ΔP) en `lockHopper.ts` (SAS-hopper + lekfracties top-/bodemklep).
- **Proces** (`src/scenarios/degasser.ts`): HP-separator V-4001 (≈ 9 barg, PIC-40015 → PCV-40015), lock hoppers S-44001A/B, degasser V-4003 (≈ 0,35 barg, PIC-40068 → PCV-40068 naar LP-recovery; LIC-40020 → LCV-40005 poederuitvoer; N2-sweep FIC-40026). Residu koolwaterstoffen QI-40030 (ppm) hangt van druk en N2-sweep af. Productie komt uit R-3001 + R-3002 (`rp`). Alarmen: degasserdruk HI/HIHI, niveau HI/HIHI (overfill XAPE-BA1), V-4001 niveau/druk, residu HI.
- **SAS-sequentie** (`src/scenarios/sasSequence.ts`, naar "Sequence description 03869C-252-SP-1511-001 rev B"): per hopper (A/B) Init → leaktest bodemklep → Press → Pressure Fill 1/2 (cross valve M assisteert) → Fill (fill control: bij hoog V-4001-niveau tot 70 % vullen) → Equalisation (handshake via flags H/L, klep J; ΔP ≥ 2,5 bar) → Emptying permissive → leaktest topklep → Empty (+ flush via E) → Equalisation 2. Cyclus ≈ 65–80 s. Vullen en legen nooit tegelijk in beide hoppers; B start versprongen na A. Time-outs → operator-prompt (Continue/Stop, alarm na 10 s). Leaktest-fout → kritiek alarm + stop. Degasserdruk HH → emergency stop van beide. Overfill degasser → stop.
- **Interlocks**: I-4010 (top en bodem + isolatie nooit samen open), I-4017 (SAS-druk > 7,5 barg blokkeert bodemklep), I-4004 (degasser HH sluit A/B/K).
- **Klepmapping** (rev B → schermtags): E = UZV-40101A/40104B, A = UZV-40102A/40105A, M = UZV-40103A/40106B, B = KSV-40111/40112, K = UZV-40107A/B, J = UZV-40108; PT SAS = PIT-40101A/B, PT HP-sep = PI-40004, PT degasser = PIT-40068. Pas `SAS_TAGS` in degasser.ts aan voor klant-tags.
- **Scherm**: Degassing herontworpen (V-4001 → poederheader → hoppers → degasser, gasleidingen, HPSR-pressurisatie); SAS-paneel (status, stap, timer, Start/Stop/Continue) in `src/ui/screens/sasPanel.ts`.
- **Scenario S4** (SAS A lekkende bodemklep): leaktest faalt, SAS A stopt, één SAS heeft te weinig capaciteit → V-4001 loopt vol tenzij de productie terug wordt genomen.
- Instructeur-fouten: `degas.proc.hop.A.leakBot` / `leakTop` (fractie 0..1 van de doorlaat).
- Nog te doen: HeatExchangerStream (temperatuurregelingen op de warmtewisselaars), ethyleencompressor, HSR-scrubber (kolom), koppeling RX SLURRY (hydrocycloon) → V-4001, degasser-bodem → Resin additives.

## v0.14 – L2/L3-schermen herwerkt: kleppen op de lijn, gekleurde media, poorten tussen schermen

**Probleem:** kleppen zweefden naast de leiding en veel schermen waren te druk.
**Oplossing:** nieuw lijn-en-klep-systeem (`src/scenarios/flow.ts`, `src/ui/flowDraw.ts`, `lineValveGem`/`lineControlValveGem` in `gems.ts`).

* `ln(medium, punten, kleppen)`: een leiding met kleppen die **exact op het leidingsegment** worden geplaatst; horizontaal op een horizontaal segment, verticaal op een verticaal segment, minimaal 16 eenheden van een hoek. Alleen horizontale/verticale leidingen toegestaan (diagonaal = fout).
* Medium-kleuren (met automatische legenda): koolwaterstof/slurry (geel), HC-gas (rood), water (blauw), N2 (groen), katalysator (paars), poeder (bruin), stoom (oranje), fakkel (donkerrood), analyse (cyaan), solvent/LSR/HSR (olijf). Kruisende lijnen zonder verbinding worden met een “hop” getekend.
* Poorten (off-page connectors) zijn klikbaar en verwijzen naar het volgende scherm.
* Elk scherm toont een **L2 AREA OVERVIEW**- of **L3 DETAIL**-label; L1 = overview met tegels voor alle L2-schermen.

Nieuwe/herwerkte schermen
| Scherm | id | niveau |
|---|---|---|
| Co-catalyst injection | COCAT | L2 |
| Reactor cooling system | COOL | L2 |
| Reactors R-3001/R-3002 (overzicht) | REACT | L2 |
| R-3001 / R-3002 feed header | RXF1 / RXF2 | L2 |
| Intermediate treatment | INTERM | L2 |
| Reactor detail | REACT1 / REACT2 | L3 |
| Hydrocyclones + slurry heaters | SLURRY | L2 |
| SAS / high pressure separator (met sequentiepaneel) | SAS | L2 |
| Degassing (V-4003) | DEGAS | L2 |
| Powder feed hopper | PFH | L2 |
| HPSR guard filters | HPSR | L2 |
| Sample flasher + LPSR guard filters | SFL | L2 |
| LPSR condensate separator + enrichment | LPSRC | L2 |
| LSR recovery / separator | LSR | L2 |
| Solvent recovery + heavies removal | SOLV | L2 |
| Analyzer stream routing | ANAL | L2 |

Opmerkingen
* De tags van de foto’s zijn genegeerd; schermen die nog niet aan een procesmodel hangen (SFL, HPSR, LPSRC, LSR, SOLV, ANAL) hebben bedienbare instrumenten maar nog geen dynamica.
* Cr/Zg catalyst transfer (CAT) en de oudere schetsschermen (FEED, CR CAT PREP, LP SEPARATION, …) zijn ongewijzigd en gebruiken nog de oude zwevende kleppen.
* Tests: 85 (nieuw: kleppen-op-lijn, oriëntatie, poortdoelen, `place()`/`ln()`).


## v0.15 – PFD-controle (sectie 20–50)
- Alle equipment-tags aangepast aan de INEOS PFD's (zie `docs/PFD_vergelijking.md`): V-4002A/B, S-4009, S-4001A/B, S-4013A/B, S-4011, S-4012A/B, C-4001A/B, E-4001/4002, T-5001/5002/5004, E-5004 enz.
- Nieuwe schermen: CATACT (PFD 201), TREAT (comonomeer-/isobutaanbehandelaars, E-5013, additieftank V-5002). Herbouwd: SAS, HPSR, DEGAS, PFH (nu PK-4001 powder conveying), SFL, LPSRC, SOLV, LSR, INTERM, SLURRY (J-3001).
- Nog te doen: PFD 601–912 (extruder, pelletizing, utilities).

## v0.16 (v19) – opstartscenario Ziegler monomodaal, trendgroepen, catalyst-herstel
- **Scenario `U1-ZG-MONO`** (opstart na stilstand, 36 geordende stappen in 5 fasen): linkerpaneel = wat / waarom / let op / bewaken, rechterpaneel = volgorde, opstartblad en live kernwaarden. Bronnen: INEOS "Reactor start-up in Ziegler monomodal", OG monomodal start-up, Start-up TEAL, IMT start-up.
- Reactormodel: koude start, TEAL-inventaris, katalysatorvoeding, comonomeer, GC-analyzers (15 min ronde + 5 min analyse), solids, pompstroom/-vermogen, Al-ppm.
- **Trendgroepen** (toolbar-icoon grafiek): vaste groepen per gebied – reactor 1/2 (pompstroom + temperatuur + solids + C2= + katalysator), voedingen 1/2, koeling, pompen, productie, GC, katalysator/TEAL, V-3009, IT-drum, hydrocyclones – met eigen schaal per pen en live legenda. Losse tags blijven bereikbaar via het faceplate.
- Historian: 2 s sampling, 12 u historie (een volledige opstart blijft zichtbaar).
- Fix: CAT_SEL (HS-30129) blijft op Zg vergrendeld zolang SEQ-3050 loopt (lockText, geen interlock-trip); dagtank-knoppen "Charge V-3005/V-3007".

### v0.16.1 (v20) – sample flasher, GC-paneel, opstartfixes
- **SEQ-4052 (R-3001) / SEQ-4152 (R-3002)**: monsterlijnsequentie naar "Sample flasher SHELL Franklin REV 0" (XV-30127 open, XV-40060 slaat, STOP = leegblazen). De sequentie sluit ook de analyzer-lijn aan; zonder lopende sequentie neemt de GC in het opstartscenario geen monster. PI-40062 pendelt 0,4 ↔ 1,1 barg, HH 1,7 barg.
- Scherm SAMPLE FLASHER: bedieningspaneel (START / STOP / ABORT); scherm ANALYZERS: alle GC-componenten per reactor (C2=, H2, C6=, ratio's), laatste analyse, volgende monster/resultaat.
- Nieuw: AY-40063/AY-50103 = berekende C2= in de reactor (zonder GC-vertraging) en trendgroepen "Opstart R-3001/R-3002".
- Gids: "Voorwaarden om door te gaan" (live afgevinkt) per stap; stappen 6, 10–12 en 18 herschreven. FIC-30060 kan in CAS gezet worden (modekeuze ontbrak in het faceplate).

### v0.16.2 (v21)
- Koude opstart: reactoren starten op ±80 °C (niet meer op 85), alarmgrenzen volgen de monomodale eindtemperatuur (HI 87 / HI_HI 90), geen LO-alarmen op gesloten voedingen en GC-C2; SAS A/B staan uit tot stap E ("Degasser: SAS A en SAS B starten").

## v0.17 (v22) – displayverbeteringen
- **REACT1/REACT2**: vier gescheiden benen met eigen aansluitingen (kill gas, voeding, katalysator, co-katalysator links; productafname rechts; koelmiddel onder).
- **RX COOLING**: zonder reactortekening; uitgaande stromen rechts, inkomende links.
- **Nieuwe schermen**: KILL (kill gas), T3001 (analysedata, via link vanaf INTERM), PK5001 (compressor), GEAR (tandwielpomp + zeefwisselaar), PELLET (pelletizer), LPSR (V-5005).
- **Scenario `IMT-STARTUP`** (21 stappen, fasen A–E) met eigen procesmodel en strafpunten.
- **V-4002A/B**: niveaumeting; **V-4003**: brede top, conische overgangen, schotkleppen (RF-4001A, RF-4060).
- **Filtersequenties** SEQ-5001 (HPSR, S-4001A/B) en SEQ-5012 (LPSR, S-4012A/B): START / SWITCH / STOP met vervuilingsmodel en PDI-alarmen; paneel in de HPSR- en SFL-schermen.
- **Poederransport (PFH)**: tags uit de docx; **EXTR**: nieuwe aandrijflijn M-6006 met poorten naar GEAR en PELLET.
- Beperkingen: LPSEP is alleen uitgespreid (niet herontworpen); IMT/T-3001/PK-5001/GEAR/PELLET zijn gereconstrueerd uit taglijsten.

### v0.17.1 (v23) – L2-schermen gecontroleerd tegen PFD 301/302/303/305/401/501
- **RX COOLING (PFD 303)**: de hete retour komt in de aanzuigleiding en V-3002 hangt als T-stuk aan diezelfde leiding; overlappende labels en gems verplaatst.
- **HYDROCYCLONES (PFD 303)**: beide S-3001A/B krijgen slurry uit R-3002 en recycleren naar R-3002; slurry-bypass naar de verwarmers; stoom komt van J-3001 (VLS), condensaat als LSC.
- **INTERMEDIATE (PFD 305)**: S-3004 flash slurry sampler aangesloten op V-3004 met kill gas (CO).
- **SOLVENT RECOVERY (PFD 501)**: E-5009 is nu de reboiler van T-5002 (vloeistof uit de bodem, damp terug).
- **CATALYST FEED (PFD 301)**: labels X-3001A/B-tumbler, Cr-tote-bins V-2003A–F en buffer pot.

### v0.17.2 (v24) – doorloop SAS/DEGAS/SOLV/LSR tegen PFD 401 en 501
- **SAS**: twee aparte ingangen van E-3001A en E-3001B naar V-4001.
- **DEGAS**: ingang "From V-4001 (shutdown only)", recycle via rotary valve Q-4006 (alleen opstart), Q-4001/Q-4004 benoemd; scherm lager geplaatst zodat de bovenste poorten niet meer afgekapt worden.
- **SOLV**: additief uit V-5002/P-5004 gaat in de HSR-leiding vóór P-5001A/B.
- **LSR**: R-5002 met RN-regeneratie-N2 en CFL-afvoer.
- HPSR, SFL, LPSRC en PFH zijn doorgelopen en bleken in lijn met de PFD (filterstraten A/B, sampleflasher, LPSR-condensatie); HPSR-filters hebben nog een generieke indeling (ingang boven, uitgang onder) in plaats van de zij-ingang van de PFD.

### v0.18 (v25) – DeltaV Live-look
- **PID-faceplate**: modus als gestapelde knoppen (target omkaderd, actual vet), eigenaar/unit, en het detaildisplay **Tuning** (Gain, Reset, Rate, filters, limieten, structuur) via de eerste ronde knop of rechtermuisknop → Open Detail Display.
- **Gems**: rond alarmicoon bij het object (rood ✕ kritiek, geel ! waarschuwing, blauw i advisory), mini-balk in analoge gems, rode waarde bij BAD, modusletters (AU/CA/MA/IM/OS) naast regelkleppen.
- **Alarmhelp** voor PDI-52002A/B (S-4001A/B) en PDI-51002A/B (S-4012A/B): oorzaak = vervuild filter, actie = SEQ-5001/SEQ-5012 SWITCH.

## v0.19 (v26)
- Sketchschermen: donkerblauwe niveaubalk met percentage in elk vat waarvoor een LI/LIC/LT op het scherm staat (o.a. V-5001); klik opent het faceplate.
- Hydrocyclones: overloop FIC-30181/30281 volgt nu 70 % van de echte HSR+LSR-voeding van R-3001/R-3002; PI-30181/30281 volgt de flow. Spoelflows (FIC-30202/30212), QI en verwarmers blijven placeholders.

## v0.20 (v27)
- Solvent recovery: zes nieuwe L3-schermen naar de DeltaV Live-schermen (LPSR COND 1/2, LP RECOVERY, LIR COLUMNS, HP CONDENSATION, HP RECOVERY) in `src/scenarios/screens/solvent.ts`. Equipmenttags zonder "52-"-prefix; instrumenttags als 52PC500270A → PIC-50270A. Vaten V-5001/V-5005/V-5002 heten overal D-5001/D-5005/D-5002.
- L2 LP SEPARATION is een overzicht met klikbare tegels (nieuw itemtype `TILE`) naar de L3-schermen en de bestaande detailschermen.
- Pomp/motor-faceplate zoals DeltaV Live: STOP/START, LOCAL/REMOTE, Current/Speed, AUTO/CAS, Modelock Override, Device/Operation/Failure State, Reset, Owned by/Unit, trendbalk, Ack/Alarm/Help. LOCAL negeert operator- en CAS-commando's; Modelock Override laat bediening in CAS toe.
- Let op: instrumentwaarden op deze schermen zijn nog niet aan een procesmodel gekoppeld (constante placeholders).

## v0.21 – Burner-model (K-Spice Burner Module Reference)
- `src/model/burner.ts`: stoichiometrie (λ, CO-vorming), onderste stookwaarde, enthalpie als integraal van cp(T), energiebalans van de kamer (quasi-stationair of dynamisch), wandbalans, convectie + WSGG-straling, pilot/flameout. Elke formule verwijst naar de vergelijking in het PDF; de commentaren leggen uit hoe integralen/differentiaalvergelijkingen in code worden omgezet (primitieve functie, expliciete Euler, bisectie).
- `tests/burner.test.ts`: o.a. adiabatische vlamtemperatuur CH4/lucht λ=1 = 2051 °C (PDF: 2052 °C).
- Nog niet aan de plant gekoppeld. Voorgestelde koppeling: FLARE-scherm (thermal oxidizer / flare-tip) via een procesmodule in `src/scenarios` (zoals surgeTank.ts), die de ontluchtingsstromen van de plant verzamelt en door `Burner` stuurt.

## v0.22 (v29) – Catalyst activator PK-2002 (R-2001, F-2002, BMS, SEQ-2001/2002)
Bronnen: 15809-CN1 (BMS), CN2 (filter-blowback), CN3 (sequentie), CN4 (complexe lussen), ALS-01 (alarm-/setpointlijst), HMI-01 (BMS-schermen), Ineos Chapter 3.
- **Model** `src/model/activator.ts`: oven = Burner (v28) met secundaire lucht, preheater (ε-NTU), annulus, bed (lumped ODE), filtervervuiling (dx/dt = k·v²), Cr³⁺→Cr⁶⁺-activering (Arrhenius), vochtinhoud en KO-pot.
- **BMS** `src/scenarios/activatorBms.ts`: IDLE → PURGE_POS → PURGE (125 s) → valve proving leg A/B (7 stappen) → LOWFIRE → PTFI/PFEP → MTFI/MFEP → RUN, 18 trips met first-out, N2-nuitspoeling.
- **Sequenties** `activatorSeq.ts`: SEQ-2001 (3 parallelle deelsequenties: temperatuur-, snelheids- en gasramp; 2 profielen × 6 segmenten; hold-voorwaarden, resume, stop) en SEQ-2002 (4-kleps blowback met override-timer).
- **Regelaars** (CN4): TCSA-20113 → TC-20133 → FC-20112 met lead/lag-lucht FCA-20134/20144, fluidisatie FC-20101 (N2) / FC-20104 (lucht).
- **Schermen**: 1 L2 (`CATACT`, vervangt de oude placeholder) + L3: `BMS-MAIN`, `BMS-GAS`, `BMS-ILK`, `BMS-START` (flow chart), `BMS-PROVE` (flow chart), `BMS-ALM` (alarmtabel) en `SEQ-2001`. Nieuwe sketch-items: `led`, `val`, `btn` (waarden uit `act.sig`).
- **Malfuncties** (`act.mal`): pilotFail, scanner, leak per klep, fuelSupplyLow, fanTrip, hcLel, dryerFail, n2Loss, fluidBlock, s2001P, tcDrift.
- **Afwijkingen / aannames**: Tinit = 92,5 °C afgeleid; CN3 noemt lucht waar Unipetrol handmatig N2 in de ramps gebruikt (CN3 gevolgd); pilot blijft aan na PFEP; HS-tagnamen in de documenten zijn niet overal consistent; UA-, C- en lekwaarden en de purge/low-fire-kleppositie zijn schattingen; %O2-schaal 100 = lucht. CRPREP bevat nog een dubbele (placeholder) activatiefunctie.

### v0.22b – BMS-schermen in OTS-stijl en CR CAT PREP
- **CRPREP** ("CR CAT PREP") is het ene L2-scherm van de activator (oude placeholder met twee treinen en tabblad CATACT verwijderd).
- **L3 BMS-schermen** (BMS-MAIN, BMS-GAS, BMS-ILK, BMS-START, BMS-PROVE, BMS-ALM) gebruiken dezelfde sketch-engine en symbolen (kleppen, vaten, gems, faceplates, leidingkleuren) als de andere OTS-schermen. De inhoud volgt 15809-HMI-01; nieuwe items: `led`, `val`, `btn`, `stp` (stapvak) en medium `air`.
- Niet overgenomen uit de thermal-oxidizer-repo (geen toegang vanuit deze sessie): de BMS is hier opnieuw opgebouwd volgens CN1.

### v0.23 – Scenario U3: opstart chroomkatalysator-activator PK-2002
- Nieuw opstartscenario **U3-ACT** (Scenarios → "U3 · Opstart chroomkatalysator-activator PK-2002"). De operator krijgt links van het scherm per stap *wat, waarom, let op, bewaak (live)* en *voorwaarden* (live afgevinkt), rechts de volgorde, het opstartblad (profielwaarden), kernwaarden en een voortgangsbalk. De gids gebruikt het bestaande mechanisme van U2-IMT.
- 32 stappen in 6 fasen: A voorbereiding · B profiel, filter-blowback, luchtdroger, SEQ_INTLK, N₂-fluidisatie · C laden (S-2001 → R-2001) · D oven via het BMS (ventilator, purge 125 s, valve proving, ontsteking, cascade) · E activatiesequentie (6 segmenten) · F leegmaken in de tote bin en afronden. Bronnen: CN3, CN4, CN1 en INEOS OM hoofdstuk 3 (OG 3.1–3.9).
- Stappen worden gecontroleerd tegen de echte toestand (BMS, SEQ-2001, regelaars, kleppen); handwerk in het veld (PPE, tote bin, gewichten) is een bevestigstap. Straffen: BMS-trip, HOLD/abort, bed > 905 °C, filterfout, activatiegraad < 90 %.
- `@SIGNAAL` in `watch`/`keyTags` toont lampen en waarden van het activatorpakket (bv. `@BMS_STATE`).
- CN3-aanpassingen: blowback start 10 s na het aanzetten van het filter; na COMPLETE/ABORT gaat de snelheid naar Vinit en wordt XV-20130 alleen vrijgegeven bij SY = Vinit; de regelaar van het niet-actieve fluidisatiegas volgt continu de uitgang van de actieve (MV-tracking), zodat de omschakeling lucht → N₂ geen FLUID_LL-trip meer geeft.
- Test `tests/activatorStartup.test.ts` voert de hele gids uit voor profiel 1 en profiel 2 (100 % score, geen straffen).
- Schermknoppen **FLUIDIZE (N2, Vinit)** (HS-20101) en **STOP FLUIDIZATION** (HS-20105) op SEQ-2001 en CR CAT PREP, met statusveld; doen hetzelfde als de commando's FLUIDIZE/STOP_FLUIDIZATION in het faceplate van SEQ-2001.
- Navigatiebalk: de tabs lopen nu door naar een tweede rij als de balk vol raakt (bv. met de opstartgids) in plaats van af te kappen.

### v0.24 – Trendgroepen voor de activatiecyclus
- Drie nieuwe trendgroepen: **Activator: temperatuur** (bed PV/SP, middelste en bovenste TC, oven uit, voorverwarmer, snelheid, activatie), **Activator: gas en oven** (N2/lucht, dauwpunt, O2, brandstof, primaire en secundaire lucht, HC) en **Activator: filter en inhoud** (ΔP filters, bedruk, KO-pot, gewichten). Standaardtijdspanne 24 uur.
- Tijdspanne-keuze uitgebreid met 24 uur; de historian dunt zijn data nu (elk 2e sample, interval verdubbeld) in plaats van oude data weg te gooien, zodat een volledige cyclus van 18–23 uur zichtbaar blijft bij constant geheugen.
- Scenario U3 verwijst in de laatste stap naar deze trendgroepen.

### v0.25 – PID-uitbreidingen en hydrocycloon
- `Pid` (`src/dcs/pid.ts`) heeft optionele velden in `PidCfg`; alles staat standaard uit, bestaande lussen zijn ongewijzigd: `td`/`tdFilter` (D op de fout met filter), `spHi`/`spLo`, `spRateUp`/`spRateDn` (werksetpoint `spw` loopt met een snelheid naar het operator-SP), `outRateUp`/`outRateDn`, `errDeadband`, `ff` (feedforward), `onOff`/`onOffHyst`, `devHi`/`devLo` (alarmen DEV_HI_ALM/DEV_LO_ALM, alleen in AUTO/CAS). Anti-windup rekent de integraal ook terug bij rate-clamp. De DeltaV-detailfaceplate toont de echte waarden. Tests: `tests/pid.test.ts`.
- `Hydrocyclone`: `refMassFlow`/`refDp`/`refDensity` (Av = ṁ₀/√(ρ₀·ΔP₀), ṁ₀ per liner zoals in het K-Spice-PDF), `activeLiners`, `dpForFlow`.
- S-3001A/B (`hdpeStatic.ts`): PI-30181/30281 volgt nu ΔP ∝ debiet² en de overloop uit de reject-curve. De ontwerpgegevens (`HC_DESIGN`: 12 liners, 15 300 kg/h, 2,2 bar, 700 kg/m³, PDR 7,5) zijn **placeholders**, afgestemd op het huidige nominale punt, tot de datasheet beschikbaar is.

### v0.26 – Hydrocyclone-trap met echte ontwerpdata (S-3001A/B)
- Nieuw `src/model/hydrocycloneStage.ts`: lichte trap op basis van de sizing basis (1 cycloon van 20" per straat): inlaat ≈ 207 m³/h, overloop (recycle via P-3003, VFD) 130 m³/h, onderloop (product) ≈ 77 m³/h, ΔP cycloon 1,25 bar ∝ Q², pompverhoging 4,5 bar ∝ N², bedrijfsdruk ≈ 35–42 barg. `HC_DESIGN` (placeholders) is vervallen.
- Regelen: P-3003A/B (HS-30143/30243), debietregelaar FIC-30181/30281 (m³/h, CAS op het toerental SIC-30143/30243, VFD 0–1600 rpm) en de onderloopklep HIC-30175A/B (hand, OUT = klepstand).
- Volgen: voedings-/onderloop-/overloop-solids (QI-x81/x83/x84, %wt), ΔP cycloon (PDI-x81), voedings-, pompzuig- en pompdruk (PI-x81/x82/x83), voedingsdebiet (FI-x83) en onderloopdebiet (FI-x82). Alarmen: ΔP > 1,8/2,3 bar, onderloop-solids > 50/54 %wt, voedingssolids > 45 %wt, overloop < 90 m³/h, onderloop < 50 m³/h.
- Verbanden: onderloop = klep × √ΔP; vaste-stoffractie naar de onderloop η = Vf^β (β uit het ontwerppunt, η₀ = 0,445) met vaste-stofvolumebalans per stroom. Klep dichter → minder onderloop, dikkere onderloop, lagere ΔP; pomp sneller → hogere ΔP en dunnere overloop.
- Voedingssolids komen uit het reactormodel (R-3001/R-3002). Er is **geen terugkoppeling** van de onderloop naar de reactor (solids/druk) – open vraag.
- Trendgroepen HC (straat A) en HC2 (straat B); scenariostap «d-hc» verwijst naar de nieuwe tags. Tests: `tests/hydrocycloneStage.test.ts`.
