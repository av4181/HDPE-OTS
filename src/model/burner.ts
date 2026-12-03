/**
 * BURNER – verbrandingskamer (K-Spice "Burner Module Reference", Kongsberg, rev. D).
 *
 * Wat doet dit model?
 *   brandstof + lucht  →  stoichiometrie (CO2, H2O, CO, O2, N2)  →  warmte-vrijgave (onderste stookwaarde)
 *                      →  energiebalans van de kamer (rookgastemperatuur)
 *                      →  warmte naar de wand (convectie + straling, WSGG)  →  wandtemperatuur
 *
 * Opbouw van dit bestand (gelijk aan de hoofdstukken van het PDF):
 *   1. Eenheden en constanten
 *   2. Thermodynamica per species: cp(T) = a + b·T en de ENTHALPIE als integraal van cp          (par. 1.1)
 *   3. Stoichiometrie en conversie (vergelijkingen 1-6)                                          (par. 2)
 *   4. Warmtevrijgave en adiabatische vlam-enthalpie (vgl. 7)                                    (par. 3)
 *   5. Stralingsmodel WSGG (vgl. 11-21)                                                          (par. 4)
 *   6. De Burner-klasse: eerste wet (vgl. 8) en wandbalans (vgl. 9-10) in de tijd geïntegreerd   (par. 5)
 *
 * ── Hoe wordt een integraal / differentiaalvergelijking in code? ───────────────────────────────────────────
 * In dit bestand komen drie soorten "integraal" voor. Ze zijn bij elk voorkomen uitgelegd:
 *   (a) een integraal over de TEMPERATUUR:  h(T) = ∫ cp dT   →  we kennen de primitieve functie exact (par. 1.1)
 *   (b) een integraal over de TIJD:         T(t+dt) = T(t) + ∫ (dT/dt) dt   →  expliciete Euler (par. 5.2)
 *   (c) een algebraïsche vergelijking zonder tijd (quasi-stationair) → nulpunt zoeken met bisectie (par. 5.1)
 *
 * Vereenvoudigingen t.o.v. K-Spice (bewust, het model hoeft geen thermodynamicapakket te hebben):
 *   - cp(T) lineair per species i.p.v. een volledige thermo-methode;
 *   - geen dynamische druk/compressibiliteit (druk is een invoer; K-Spice-netwerk-solver ontbreekt);
 *   - geen dissociatie (zoals het PDF zelf zegt: pas relevant boven ca. 1800 K);
 *   - één wand-oppervlak (de "multiple surfaces"-benadering, vgl. 22-24, is niet nodig).
 */

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 1. EENHEDEN EN CONSTANTEN
//    SI overal: mol, mol/s, K, J, W, m, m². Temperaturen in °C worden alleen in de UI getoond.
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const SIGMA = 5.6704e-8; // Stefan-Boltzmann, W/(m²·K⁴)
export const T_REF = 298.15; // referentietoestand van de stookwaarden (25 °C), K
const LHV_CO = 283000; // J/mol, vast in het PDF ("fixed to 283000 J/mol")

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 2. THERMODYNAMICA PER SPECIES
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Soortelijke warmte cp(T) = a + b·T  [J/(mol·K)] met T in K, plus molmassa. */
export interface Species {
  name: string;
  mw: number; // g/mol
  a: number; // J/(mol·K)
  b: number; // J/(mol·K²)
}

// Lineaire fits op 300–2000 K (afwijking t.o.v. tabellen < ca. 5 %). Voldoende voor een trainingssimulator.
export const SP = {
  N2: { name: 'N2', mw: 28.014, a: 27.3, b: 0.0052 },
  O2: { name: 'O2', mw: 31.998, a: 27.2, b: 0.0058 },
  CO2: { name: 'CO2', mw: 44.01, a: 31.8, b: 0.0178 },
  H2O: { name: 'H2O', mw: 18.015, a: 31.1, b: 0.0084 },
  CO: { name: 'CO', mw: 28.01, a: 27.5, b: 0.0054 },
} as const satisfies Record<string, Species>;

/**
 * Molaire enthalpie ten opzichte van de referentietemperatuur:   h(T) = ∫[T_REF → T] cp(τ) dτ
 *
 * Dit is een bepaalde integraal. Omdat cp(τ) = a + b·τ een veeltermfunctie is, kennen we de primitieve exact:
 *
 *     ∫ (a + b·τ) dτ  =  a·τ + (b/2)·τ²
 *
 * en de bepaalde integraal is "primitieve(boven) − primitieve(onder)":
 *
 *     h(T) = [a·T + (b/2)·T²] − [a·T_REF + (b/2)·T_REF²]  =  a·(T−T_REF) + (b/2)·(T²−T_REF²)
 *
 * Er is dus géén numerieke integratie nodig (geen lus, geen trapeziumregel): de integraal is één formule.
 * Alleen als cp(T) te ingewikkeld wordt (bv. NASA-polynomen of een tabel) zou je numeriek moeten integreren,
 * bv. met de trapeziumregel:  h ≈ Σ ½·(cp(T_k)+cp(T_k+1))·ΔT.
 */
export const enthalpy = (s: { a: number; b: number }, T: number): number =>
  s.a * (T - T_REF) + 0.5 * s.b * (T * T - T_REF * T_REF);

/** Mengsel van species met molaire stroom n_i (mol/s): geeft totale stroom en gewogen cp-coëfficiënten. */
export interface Mix {
  n: number; // mol/s totaal
  a: number; // Σ n_i·a_i   (W/K, dus de "cp-stroom" bij T→0)
  b: number; // Σ n_i·b_i   (W/K²)
}

/** Enthalpiestroom (W) van een mengsel bij T: Ḣ = Σ n_i·h_i(T) = A·(T−T_REF) + (B/2)·(T²−T_REF²). */
export const enthalpyFlow = (m: Mix, T: number): number => m.a * (T - T_REF) + 0.5 * m.b * (T * T - T_REF * T_REF);

/** Warmtecapaciteitsstroom Σ n_i·cp_i(T) (W/K). Afgeleide van enthalpyFlow naar T; gebruikt voor de thermische massa. */
export const cpFlow = (m: Mix, T: number): number => m.a + m.b * T;

/**
 * Omgekeerde bewerking: gegeven een enthalpiestroom Ḣ, zoek de temperatuur T met enthalpyFlow(m,T) = Ḣ.
 *
 * enthalpyFlow is kwadratisch in T:   (B/2)·T² + A·T − C = 0    met   C = Ḣ + A·T_REF + (B/2)·T_REF²
 * De oplossing is de abc-formule (de positieve wortel):  T = ( −A + √(A² + 2·B·C) ) / B.
 * Zo hoeft er niet geïtereerd te worden (de echte K-Spice-thermo moet dat wel: "flash-iteraties").
 */
export function tempFromEnthalpy(m: Mix, hDot: number): number {
  const C = hDot + m.a * T_REF + 0.5 * m.b * T_REF * T_REF;
  if (m.b < 1e-12) return m.a > 0 ? C / m.a : T_REF; // b=0 → lineair
  const disc = m.a * m.a + 2 * m.b * C;
  return disc <= 0 ? T_REF : (-m.a + Math.sqrt(disc)) / m.b;
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 3. STOICHIOMETRIE
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Eén brandstofcomponent C_xH_yO_z met zijn onderste stookwaarde (LowerHeatingValue, J/mol). */
export interface FuelComponent extends Species {
  c: number; // aantal C-atomen
  h: number; // aantal H-atomen
  o: number; // aantal O-atomen
  lhv: number; // J/mol bij 25 °C, 1 bara, gas; 0 = inert (wordt niet verbrand)
}

export const FUELS = {
  // LHV-waarden uit Perry's; cp-fits ca. 300–1000 K
  CH4: { name: 'CH4', mw: 16.043, a: 20.2, b: 0.0516, c: 1, h: 4, o: 0, lhv: 802300 },
  C2H6: { name: 'C2H6', mw: 30.07, a: 15.0, b: 0.0800, c: 2, h: 6, o: 0, lhv: 1428600 },
  C3H8: { name: 'C3H8', mw: 44.097, a: 12.0, b: 0.1200, c: 3, h: 8, o: 0, lhv: 2043100 },
  iC4H10: { name: 'iC4H10', mw: 58.12, a: 18.0, b: 0.1500, c: 4, h: 10, o: 0, lhv: 2649000 }, // isobutaan (solvent)
  C2H4: { name: 'C2H4', mw: 28.054, a: 11.0, b: 0.0700, c: 2, h: 4, o: 0, lhv: 1323000 },
  H2: { name: 'H2', mw: 2.016, a: 27.0, b: 0.0030, c: 0, h: 2, o: 0, lhv: 241800 },
  N2: { name: 'N2', mw: 28.014, a: 27.3, b: 0.0052, c: 0, h: 0, o: 0, lhv: 0 }, // inert (sweepgas)
} as const satisfies Record<string, FuelComponent>;

/** Samenstelling van de brandstof: molaire stroom per component (mol/s) + temperatuur. */
export interface FuelStream {
  comps: { s: FuelComponent; n: number }[];
  T: number; // K
}

export interface Stoich {
  nFuel: number; // mol/s totaal
  xAvg: number; // gemiddeld aantal C-atomen per (gemiddeld) brandstofmolecuul   (C_atomsAverage)
  yAvg: number; // idem H                                                          (H_atomsAverage)
  zAvg: number; // idem O                                                          (O_atomsAverage)
  mwFuel: number; // kg/mol  (MW_f)
  lhvMolar: number; // J/mol   h_c = Σ x_i·h_c,i              (vgl. 5)
  lhvMass: number; // J/kg    h_c / MW_f                      (vgl. 6, TotalLowerHeatingValue)
  o2Stoich: number; // mol O2 per mol brandstof = (4x+y−2z)/4   (vgl. 2)
  potentialDuty: number; // W: Σ n_i·h_c,i als alles volledig verbrandt  (FiringDuty bij ε=1)
}

/**
 * Gemiddeld brandstofmolecuul C_xH_yO_z (par. "Combustion").
 * Alle sommen zijn mol-fractie-gewogen:  x = Σ x_i·C_i, y = Σ x_i·H_i, z = Σ x_i·O_i.
 * Inerte componenten (lhv = 0) tellen WEL mee in de mol-fractie, maar dragen niet bij aan x,y,z omdat hun
 * C/H/O-aantallen nul zijn. Zo "verdunt" een inert sweepgas de stookwaarde, precies zoals in de werkelijkheid.
 */
export function stoichiometry(fuel: FuelStream): Stoich {
  const nFuel = fuel.comps.reduce((s, c) => s + c.n, 0);
  if (nFuel <= 0) return { nFuel: 0, xAvg: 0, yAvg: 0, zAvg: 0, mwFuel: 0, lhvMolar: 0, lhvMass: 0, o2Stoich: 0, potentialDuty: 0 };
  let x = 0, y = 0, z = 0, lhv = 0, mw = 0;
  for (const { s, n } of fuel.comps) {
    const xi = n / nFuel; // molfractie
    // Alleen verbrandbare componenten (lhv>0) leveren C/H/O voor de reactie; inerten niet.
    if (s.lhv > 0) { x += xi * s.c; y += xi * s.h; z += xi * s.o; }
    lhv += xi * s.lhv; // vgl. 5
    mw += xi * s.mw / 1000; // kg/mol
  }
  // Let op: x,y,z zijn nu per mol TOTALE brandstof (incl. inert). Dat is bewust: n_fuel·x = mol C die kan verbranden.
  return { nFuel, xAvg: x, yAvg: y, zAvg: z, mwFuel: mw, lhvMolar: lhv, lhvMass: mw > 0 ? lhv / mw : 0, o2Stoich: (4 * x + y - 2 * z) / 4, potentialDuty: nFuel * lhv };
}

/** Resultaat van de verbrandingsstoichiometrie voor één tijdstap. */
export interface Combustion {
  lambda: number; // overmaat-luchtratio (vgl. 1)
  conv: number; // fractie brandstof die reageert (ε in vgl. 3 en 7; 1 = volledig)
  epsCO: number; // fractie koolstof die tot CO i.p.v. CO2 gaat (ε in vgl. 3)
  products: Record<'CO2' | 'H2O' | 'CO' | 'O2' | 'N2', number>; // mol/s
  unburnt: number; // mol/s onverbrande brandstof (rijke mengsels zonder CO-component)
  release: number; // W: vrijgekomen warmte = conv·Σn·h_c − n_CO·283000
}

/**
 * Verbrandingsreactie volgens vgl. 1-4.
 *
 *   λ = O2_aanwezig / O2_stoichiometrisch                                    (vgl. 1)
 *   λ ≥ 1 (arm):      C_xH_yO_z + (4x+y−2z)/4 O2 → x CO2 + y/2 H2O          (vgl. 2) – alles verbrandt
 *   λ < 1 (rijk):     zelfde reactie maar slechts een fractie 'conv' van de brandstof reageert
 *                     (zelfde fractie voor alle componenten). Als CO beschikbaar is gaat de koolstof
 *                     deels naar CO (vgl. 3) of, bij echt weinig zuurstof, alle brandstof naar CO+H2O (vgl. 4).
 *
 * @param coInFlueGas  true = CO is een component in het rookgas (K-Spice: "carbon monoxide is a component")
 */
export function burn(st: Stoich, airO2: number, airN2: number, coInFlueGas = true): Combustion {
  const out: Combustion = { lambda: Infinity, conv: 0, epsCO: 0, products: { CO2: 0, H2O: 0, CO: 0, O2: airO2, N2: airN2 }, unburnt: st.nFuel, release: 0 };
  if (st.nFuel <= 0 || st.potentialDuty <= 0) return out; // niets brandbaars
  const o2Req = st.nFuel * st.o2Stoich; // mol/s O2 voor volledige verbranding (vgl. 2)
  out.lambda = o2Req > 0 ? airO2 / o2Req : Infinity; // vgl. 1
  const x = st.nFuel * st.xAvg, y = st.nFuel * st.yAvg; // mol/s C- en H-atomen in de brandstof

  if (out.lambda >= 1) {
    // ARM MENGSEL: volledige conversie (vgl. 2). Eén reactiestap "ξ" (reactievoortgang): elke mol brandstof
    // verbruikt o2Stoich mol O2 en levert (x CO2, y/2 H2O). Hier is de voortgang gewoon nFuel.
    out.conv = 1; out.unburnt = 0;
    out.products.CO2 = x; out.products.H2O = y / 2; out.products.O2 = airO2 - o2Req;
    out.release = st.potentialDuty;
  } else if (!coInFlueGas) {
    // RIJK, GEEN CO: dezelfde reactie, maar slechts een fractie conv = λ van de brandstof (O2 is de beperking).
    out.conv = out.lambda; out.unburnt = st.nFuel * (1 - out.conv);
    out.products.CO2 = x * out.conv; out.products.H2O = (y / 2) * out.conv; out.products.O2 = 0;
    out.release = out.conv * st.potentialDuty;
  } else {
    // RIJK, CO MOGELIJK. O2 per mol brandstof = airO2/nFuel. Twee deelgevallen:
    const o2PerFuel = airO2 / st.nFuel, z = st.zAvg;
    const o2ForCO = (2 * st.xAvg + st.yAvg - 2 * z) / 4; // vgl. 4: alle brandstof → CO + H2O
    if (o2PerFuel >= o2ForCO) {
      // vgl. 3: alle brandstof en alle O2 worden verbruikt. Los ε op uit
      //   O2/n_f = (2(2−ε)x + y − 2z)/4   →   ε = 2 − (4·O2/n_f − y + 2z) / (2x)    [ε = fractie C naar CO]
      const eps = st.xAvg > 0 ? 2 - (4 * o2PerFuel - st.yAvg + 2 * z) / (2 * st.xAvg) : 0;
      out.epsCO = Math.min(1, Math.max(0, eps)); out.conv = 1; out.unburnt = 0;
      out.products.CO = x * out.epsCO; out.products.CO2 = x * (1 - out.epsCO); out.products.H2O = y / 2; out.products.O2 = 0;
      // Het CO bevat nog chemische energie (283 kJ/mol) die NIET is vrijgekomen → vgl. 7: "− ṁ_CO·h_c,CO".
      out.release = st.potentialDuty - out.products.CO * LHV_CO;
    } else {
      // vgl. 4: zelfs de omzetting naar CO+H2O is niet volledig; alleen een fractie conv reageert.
      out.conv = o2ForCO > 0 ? o2PerFuel / o2ForCO : 0; out.unburnt = st.nFuel * (1 - out.conv); out.epsCO = 1;
      out.products.CO = x * out.conv; out.products.H2O = (y / 2) * out.conv; out.products.O2 = 0;
      out.release = out.conv * st.potentialDuty - out.products.CO * LHV_CO;
    }
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 5. STRALING: WSGG ("clear plus gray gas") – Perry's 8e druk, p. 5-30…5-40
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Tabel 1 uit het PDF: coëfficiënten a0..a3 van   log10(ε_g·T_g) = a0 + a1·l + a2·l² + a3·l³,  l = log10(pL).
 * Eerste index = verhouding pw/(pw+pc), tweede = temperatuur (1000, 1500, 2000 K).
 */
const WSGG_RATIO = [0, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];
const WSGG_T = [1000, 1500, 2000];
const WSGG: number[][][] = [
  [[2.2661, 0.1742, -0.0390, 0.0040], [2.3954, 0.2203, -0.0433, 0.00562], [2.4104, 0.2602, -0.0651, -0.00155]],
  [[2.5754, 0.2792, -0.0648, 0.0017], [2.6451, 0.3418, -0.0685, -0.0043], [2.6504, 0.4279, -0.0674, -0.0120]],
  [[2.6090, 0.2799, -0.0745, -0.0006], [2.6862, 0.3450, -0.0816, -0.0039], [2.7029, 0.4440, -0.0859, -0.0135]],
  [[2.6367, 0.2723, -0.0804, 0.0030], [2.7178, 0.3386, -0.0990, -0.0030], [2.7482, 0.4464, -0.1086, -0.0139]],
  [[2.6432, 0.2715, -0.0816, 0.0052], [2.7257, 0.3355, -0.0981, 0.0045], [2.7592, 0.4372, -0.1122, -0.0065]],
  [[2.5995, 0.3015, -0.0961, 0.0119], [2.7083, 0.3969, -0.1309, 0.00123], [2.7709, 0.5099, -0.1646, -0.0165]],
];

/** Lineaire interpolatie/extrapolatie tussen twee punten (x0,y0)-(x1,y1) in x. Buiten [x0,x1] wordt doorgetrokken. */
const lerp = (x: number, x0: number, x1: number, y0: number, y1: number): number => y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);

/** Index i zodat tabelpunten i en i+1 de waarde x omsluiten (aan de randen het dichtstbijzijnde interval → extrapolatie). */
const bracket = (axis: number[], x: number): number => {
  let i = 0;
  while (i < axis.length - 2 && x > axis[i + 1]) i++;
  return i;
};

/**
 * Emissiviteit-temperatuurproduct ε_g·T_g [K] van een CO2/H2O-mengsel (vgl. 12) en daaruit ε_g.
 *   pL   : (pc+pw)·L in atm·m       Tg: gastemperatuur K        ratio: pw/(pw+pc)
 * Het PDF: "Linear interpolation between the data points for pw/(pw+pc) ... also applied on T" → eerst in T,
 * dan in de verhouding. We interpoleren het RESULTAAT (εT) en niet de coëfficiënten zelf (keuze; fout < ca. 2 %).
 */
export function gasEmissivity(pL: number, Tg: number, ratio: number): number {
  if (pL <= 1e-9) return 0;
  const l = Math.log10(pL);
  // εT bij één tabelrij (vaste ratio) en één tabelkolom (vaste T):
  const epsT = (ri: number, tj: number): number => {
    const [a0, a1, a2, a3] = WSGG[ri][tj];
    return Math.pow(10, a0 + a1 * l + a2 * l * l + a3 * l * l * l); // vgl. 12: log10(εT) = veelterm in log10(pL)
  };
  const rowAtT = (ri: number): number => {
    const j = bracket(WSGG_T, Tg);
    return lerp(Tg, WSGG_T[j], WSGG_T[j + 1], epsT(ri, j), epsT(ri, j + 1)); // interpolatie in T
  };
  const r = Math.min(1, Math.max(0, ratio)); // verhouding ligt per definitie in [0,1]
  const i = bracket(WSGG_RATIO, r);
  const eT = lerp(r, WSGG_RATIO[i], WSGG_RATIO[i + 1], rowAtT(i), rowAtT(i + 1)); // interpolatie in ratio
  return Math.min(0.99, Math.max(0, eT / Tg)); // ε = (εT)/T ; begrensd (ε<1)
}

export interface Radiation {
  eps: number; // ε_g  FlueGasEmissivity
  absorp: number; // α_g,1  FlueGasAbsorptivity
  trans: number; // τ_g  FlueGasTransmissivity
  s1G: number; // m² gerichte uitwisselingsoppervlakte gas→wand (DS1G)
  gS1: number; // m² wand→gas (DGS1)
  q: number; // W netto straling gas→wand (Q_r)
}

/**
 * Netto stralingswarmte gas → wand volgens de WSGG-methode (vgl. 11-21).
 * @param pc,pw  partiële drukken CO2 en H2O in atm          @param V,A  kamervolume m³ en wandoppervlak m²
 * @param Tg,T1  gas- en wandtemperatuur K                   @param eps1 wand-emissiviteit
 */
export function radiation(pc: number, pw: number, V: number, A: number, Tg: number, T1: number, eps1: number): Radiation {
  const none: Radiation = { eps: 0, absorp: 0, trans: 1, s1G: 0, gS1: 0, q: 0 };
  if (pc + pw < 1e-6 || A <= 0 || V <= 0) return none;
  const L = 3.52 * (V / A); // gemiddelde straallengte (vgl. 11); 3,52 = 0,88·4
  const pL = (pc + pw) * L, ratio = pw / (pc + pw);
  const epsG = gasEmissivity(pL, Tg, ratio); // ε_g bij pL
  if (epsG <= 0) return none;
  const eps2 = gasEmissivity(2 * pL, Tg, ratio); // tweede datapunt ε_g,2 = ε_g(2pL)
  // vgl. 13: absorptiviteit voor straling afkomstig van een wand op T1 = emissiviteit bij T1 met geschaalde pL, × (Tg/T1)^0,5
  const absorp = gasEmissivity((pL * T1) / Tg, T1, ratio) * Math.sqrt(Tg / T1);
  // vgl. 14: transmissiviteit uit de twee punten (clear + grey gas: ε=a(1−τ), ε₂=a(1−τ²)  ⇒  ε₂/ε = 1+τ)
  const trans = Math.min(0.999, Math.max(0, eps2 / epsG - 1));
  const ag = epsG / (1 - trans); // vgl. 15
  const ag1 = absorp / (1 - trans); // vgl. 16
  const rho1 = 1 - eps1; // reflectiviteit wand
  const s1g = A * (1 - trans); // directe uitwisselingsoppervlakte wand↔gas
  const s1G = (ag * eps1 * A * s1g) / (eps1 * A + rho1 * s1g); // vgl. 17
  const gS1 = (ag1 * eps1 * A * s1g) / (eps1 * A + rho1 * s1g); // vgl. 18
  const Eg = SIGMA * Tg ** 4, E1 = SIGMA * T1 ** 4; // vgl. 20, 21: zwarte-straler-emissievermogen W/m²
  return { eps: epsG, absorp, trans, s1G, gS1, q: s1G * Eg - gS1 * E1 }; // vgl. 19
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 6. DE BURNER
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface BurnerCfg {
  volume: number; // m³ (Volume)
  wallArea: number; // m² (WallArea)
  wallMass: number; // kg (WallMass)
  wallCp: number; // J/(kg·K) (WallCp), default 500
  wallEmissivity: number; // (WallEmissivity), default 0,8
  flueGasToWallHTC: number; // W/(m²·K) h1, default 100
  wallToAmbientHTC: number; // W/(m²·K) ha, default 100
  flameOutLimit: number; // W (FlameOutLimit) – onder deze vuurlast dooft de vlam
  pressure: number; // Pa, absolute kamerdruk (in K-Spice komt die uit de netwerk-solver)
  coInFlueGas: boolean;
}

export const DEFAULT_BURNER: BurnerCfg = {
  volume: 1, wallArea: 6, wallMass: 500, wallCp: 500, wallEmissivity: 0.8,
  flueGasToWallHTC: 100, wallToAmbientHTC: 100, flameOutLimit: 1, pressure: 101325, coInFlueGas: true,
};

export interface BurnerIn {
  fuel: FuelStream;
  airMol: number; // mol/s lucht (21 % O2, 79 % N2 – mol)
  airT: number; // K
  ambientT: number; // K
  pilotLightIsOn: boolean;
}

/** Eenvoudige bisectie voor een monotone functie f op [lo,hi] met f(lo)·f(hi) ≤ 0. Geeft het nulpunt. */
function bisect(f: (x: number) => number, lo: number, hi: number, iters = 40): number {
  let flo = f(lo);
  for (let i = 0; i < iters; i++) {
    const mid = 0.5 * (lo + hi), fm = f(mid);
    if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else hi = mid; // behoud het teken-wisselende interval
  }
  return 0.5 * (lo + hi);
}

export class Burner {
  readonly cfg: BurnerCfg;
  /** STATE: rookgastemperatuur in de kamer (K). Dit is de ene "integrator" van de gasfase. */
  Tg: number;
  /** STATE: wandtemperatuur (K). De tweede integrator. */
  Tw: number;
  flameIsOn = false;
  private lockedOut = false;
  /** Malfunction: instructeur dwingt flameout af; wordt gewist zodra de vlam uit is (PDF 2.4). */
  flameOut = false;
  // uitgangen / diagnose (alle in SI)
  lambda = Infinity;
  firingDuty = 0;
  qConv = 0; qRad = 0; qTotal = 0; qWallAmbient = 0;
  flue: Combustion['products'] = { CO2: 0, H2O: 0, CO: 0, O2: 0, N2: 0 };
  flueMol = 0; // mol/s uit de kamer
  rad: Radiation = { eps: 0, absorp: 0, trans: 1, s1G: 0, gS1: 0, q: 0 };
  /** 'mix' = quasi-stationair (verblijftijd < tijdstap), 'holdup' = dynamisch (PDF: TypeOfHoldupCalculation) */
  holdupMode: 'mix' | 'holdup' = 'mix';

  constructor(cfg: Partial<BurnerCfg> = {}, T0 = 298.15) {
    this.cfg = { ...DEFAULT_BURNER, ...cfg };
    this.Tg = T0;
    this.Tw = T0;
  }

  /** Mengsel-coëfficiënten (Σ n·a, Σ n·b) van de rookgassen. */
  private flueMix(): Mix {
    let n = 0, a = 0, b = 0;
    for (const [k, v] of Object.entries(this.flue) as [keyof typeof SP, number][]) { n += v; a += v * SP[k].a; b += v * SP[k].b; }
    return { n, a, b };
  }

  /** Warmteoverdracht gas→wand (W) bij gegeven Tg, Tw: convectie (vgl. 9) + straling (vgl. 19). */
  private heatToWall(Tg: number, Tw: number): { qc: number; qr: Radiation } {
    const c = this.cfg;
    const qc = c.wallArea * c.flueGasToWallHTC * (Tg - Tw); // vgl. 9: Q_c = A1·h1·(Tg − T1)
    const P_atm = c.pressure / 101325;
    const nTot = this.flueMol || 1;
    const pc = P_atm * (this.flue.CO2 / nTot), pw = P_atm * (this.flue.H2O / nTot); // Dalton: p_i = y_i·P
    return { qc, qr: radiation(pc, pw, c.volume, c.wallArea, Tg, Tw, c.wallEmissivity) };
  }

  /**
   * Eén tijdstap dt (s). Volgorde:
   *   1. vlam-logica   2. stoichiometrie + warmtevrijgave   3. gas- en wandtemperatuur integreren
   */
  step(dt: number, inp: BurnerIn): void {
    const c = this.cfg;
    const st = stoichiometry(inp.fuel);
    const airO2 = inp.airMol * 0.21, airN2 = inp.airMol * 0.79;

    // ── 1. VLAM-LOGICA (PDF 2.2) ────────────────────────────────────────────────────────────────────────────
    // "Firing duty would be higher than FlameOutLimit": we toetsen aan de potentiële vuurlast bij volledige
    // verbranding. Pilot (of een bestaande vlam) is nodig om te ontsteken; de malfunction forceert uit.
    const wouldFire = st.potentialDuty > c.flameOutLimit && airO2 > 0;
    if (!inp.pilotLightIsOn) this.lockedOut = false; // pilot uit → operator mag opnieuw ontsteken
    if (this.flameOut) {
      // PDF 2.4: de instructeursflag dooft de vlam en wordt daarna gewist. Wij houden de vlam bovendien uit tot de
      // pilot uit→aan is gegaan (anders zou een brandende pilot de vlam in de volgende stap meteen herstellen).
      this.flameIsOn = false; this.flameOut = false; this.lockedOut = true;
    } else if (!wouldFire) this.flameIsOn = false; // vuurlast te laag → vlam dooft
    else if (!this.lockedOut && (inp.pilotLightIsOn || this.flameIsOn)) this.flameIsOn = true; // pilot ontsteekt / vlam blijft

    // ── 2. STOICHIOMETRIE + WARMTEVRIJGAVE (vgl. 1-7) ───────────────────────────────────────────────────────
    let comb: Combustion;
    if (this.flameIsOn) comb = burn(st, airO2, airN2, c.coInFlueGas);
    else {
      // Zonder vlam gaan brandstof en lucht ONGEREAGEERD door de kamer (PDF 2.2): geen warmte, geen verbrandingsproducten.
      comb = { lambda: st.o2Stoich > 0 ? airO2 / (st.nFuel * st.o2Stoich) : Infinity, conv: 0, epsCO: 0, products: { CO2: 0, H2O: 0, CO: 0, O2: airO2, N2: airN2 }, unburnt: st.nFuel, release: 0 };
    }
    this.lambda = comb.lambda;
    this.firingDuty = comb.release;
    this.flue = { ...comb.products };
    // Onverbrande brandstof en inerte brandstofcomponenten (bv. N2-sweepgas) verlaten de kamer ook; ze tellen mee in de enthalpiebalans.
    const fuelOut = fuelLeft(inp.fuel, comb.conv);
    const mixP = this.flueMix();
    const flueAll: Mix = { n: mixP.n + fuelOut.n, a: mixP.a + fuelOut.a, b: mixP.b + fuelOut.b };
    this.flueMol = flueAll.n;
    if (flueAll.n <= 1e-9) { this.coolDown(dt, inp.ambientT); return; }

    // ── Enthalpie-instroom Ḣ_in (rechterkant van vgl. 7 maal ṁ_P) ──────────────────────────────────────────
    // Referentie = producten bij T_REF. Wat de kamer binnenkomt is:
    //   vrijgekomen reactiewarmte  +  voelbare warmte van brandstof (T_fuel→) en lucht (T_air→) boven T_REF.
    // Het eerste is 'comb.release' (conv·ΣnΔh_c − n_CO·283 kJ/mol); de twee andere zijn ∫cp dT-termen.
    const airMix: Mix = { n: inp.airMol, a: airO2 * SP.O2.a + airN2 * SP.N2.a, b: airO2 * SP.O2.b + airN2 * SP.N2.b };
    const fuelIn = fuelMix(inp.fuel, 1);
    const hIn = comb.release + enthalpyFlow(fuelIn, inp.fuel.T) + enthalpyFlow(airMix, inp.airT);

    // ── 3. GAS- EN WANDTEMPERATUUR ──────────────────────────────────────────────────────────────────────────
    // Thermische massa van de gasfase: N_hold = P·V/(R·T) (ideaal gas)  en  C_gas = N_hold·cp.
    const Rg = 8.314;
    const nHold = (c.pressure * c.volume) / (Rg * Math.max(300, this.Tg));
    const tauGas = nHold / flueAll.n; // verblijftijd van het gas in de kamer, s
    this.holdupMode = tauGas < dt ? 'mix' : 'holdup';

    // Wandcapaciteit en een veilig deeltijdstapje: de wand heeft tijdconstante τ_w = C_w/(A·(h1+ha+h_straling)).
    const Cw = Math.max(1, c.wallMass * c.wallCp);
    const hRad = 4 * c.wallEmissivity * SIGMA * this.Tg ** 3; // grove schatting voor de stabiliteit van Euler
    const tauW = Cw / (c.wallArea * (c.flueGasToWallHTC + c.wallToAmbientHTC + hRad));
    const nSub = Math.min(200, Math.max(1, Math.ceil(dt / (0.5 * Math.min(tauW, this.holdupMode === 'holdup' ? tauGas : Infinity)))));
    const h = dt / nSub; // deeltijdstap

    for (let k = 0; k < nSub; k++) {
      if (this.holdupMode === 'mix') {
        // (c) QUASI-STATIONAIR: dT/dt ≈ 0 → de energiebalans wordt een gewone vergelijking in Tg:
        //        f(Tg) = Ḣ_in − Ḣ_uit(Tg) − Q_wand(Tg) = 0      (vgl. 8 met links nul)
        // f daalt monotoon met Tg (meer uitstroom-enthalpie én meer wandverlies), dus bisectie convergeert altijd.
        const f = (Tg: number): number => hIn - enthalpyFlow(flueAll, Tg) - this.qTotalAt(Tg);
        this.Tg = bisect(f, 250, 3500);
      } else {
        // (b) DYNAMISCH: eerste wet vgl. 8 als differentiaalvergelijking van de gastemperatuur:
        //        C_gas · dTg/dt = Ḣ_in − Ḣ_uit(Tg) − Q(Tg,Tw)
        // Expliciete Euler = de integraal ∫ (dT/dt) dt over één tijdstap benaderd met de rechthoekregel:
        //        Tg(t+h) = Tg(t) + h · (dT/dt)|_t
        const dTdt = (hIn - enthalpyFlow(flueAll, this.Tg) - this.qTotalAt(this.Tg)) / (nHold * cpFlow(flueAll, this.Tg) / flueAll.n);
        this.Tg += h * dTdt;
      }
      // WAND (altijd dynamisch): C_w · dTw/dt = Q_t − Q_a    (vgl. 9 en 10), weer expliciete Euler.
      const q = this.heatToWall(this.Tg, this.Tw);
      this.qConv = q.qc; this.rad = q.qr; this.qRad = q.qr.q; this.qTotal = q.qc + q.qr.q;
      this.qWallAmbient = c.wallArea * c.wallToAmbientHTC * (this.Tw - inp.ambientT); // vgl. 10
      this.Tw += (h * (this.qTotal - this.qWallAmbient)) / Cw;
    }
  }

  /** Q_t(Tg) bij de HUIDIGE wandtemperatuur: hulpfunctie voor de energiebalans van de gasfase. */
  private qTotalAt(Tg: number): number {
    const q = this.heatToWall(Tg, this.Tw);
    return q.qc + q.qr.q;
  }

  /** Geen stroming door de kamer: alleen de wand koelt af naar omgeving (gas = wand). */
  private coolDown(dt: number, Ta: number): void {
    const c = this.cfg;
    const Cw = Math.max(1, c.wallMass * c.wallCp);
    this.qWallAmbient = c.wallArea * c.wallToAmbientHTC * (this.Tw - Ta);
    this.Tw += (-dt * this.qWallAmbient) / Cw; // C_w·dTw/dt = −Q_a  (afkoelcurve, Euler)
    this.Tg = this.Tw;
    this.qConv = 0; this.qRad = 0; this.qTotal = 0; this.firingDuty = 0; this.flameIsOn = false;
    this.flue = { CO2: 0, H2O: 0, CO: 0, O2: 0, N2: 0 };
    this.flueMol = 0;
  }
}

/** Brandstof die na verbranding overblijft: verbrandbare componenten voor een fractie (1−conv), inerten volledig. */
function fuelLeft(f: FuelStream, conv: number): Mix {
  let n = 0, a = 0, b = 0;
  for (const { s, n: ni } of f.comps) {
    const left = s.lhv > 0 ? ni * (1 - conv) : ni;
    n += left; a += left * s.a; b += left * s.b;
  }
  return { n, a, b };
}

/** Mengsel-coëfficiënten van (een fractie van) de brandstofstroom. */
function fuelMix(f: FuelStream, frac: number): Mix {
  let n = 0, a = 0, b = 0;
  for (const { s, n: ni } of f.comps) { n += ni * frac; a += ni * frac * s.a; b += ni * frac * s.b; }
  return { n, a, b };
}
