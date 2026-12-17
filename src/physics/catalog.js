/**
 * Strictly Audited Astrophysical Black Hole Catalog (Zero Invented Parameters)
 * Every value distinguishes clearly between directly measured observables and
 * illustrative GRMHD reference values when spin/inclination is not yet uniquely constrained.
 */

export const BLACK_HOLE_CATALOG = [
  {
    id: 'sgra',
    name: 'Sagittarius A*',
    subtitle: 'Centro de la Vía Láctea · Flujo RIAF',
    type: 'Supermasivo · Real',
    diskType: 0,
    defaultJets: false,
    massSolar: 4.297e6,
    spin: 0.70,
    spinMeasured: false,
    distancePc: 8277, // Angular diameter distance (z ~ 0)
    distanceLabel: '8 277 pc (~26 996 años-luz)',
    inclinationDeg: 30, // EHT Paper V (2022) & GRAVITY favor low inclination i < 50°
    skyRaHours: 17.7611,
    skyDecDeg: -29.0078,
    skyCoordsLabel: 'J2000: RA 17h 45m 40s · Dec −29° 00′ 28″ (Sagitario · Centro Galáctico)',
    ehtObservedUas: '51.8 ± 2.3 µas',
    paperRef: 'GRAVITY (A&A 657, L12, 2022); EHT (ApJL 930, L12–L16, 2022; 2024)',
    simpleDesc:
      'El agujero negro del centro de nuestra galaxia: pesa 4.297 millones de soles y está a 26 996 años-luz. El EHT observó un anillo de 51.8 µas y los modelos indican que lo vemos bastante desde arriba (< 50°). Nota: su giro exacto aún no está medido con certeza única (se muestra a*=0.70 como referencia).',
    notes:
      'M = (4.297 ± 0.012) × 10⁶ M☉ y D = 8277 ± 9 ± 33 pc (GRAVITY 2022). Anillo EHT = 51.8 ± 2.3 µas (EHT 2022) con polarización espiral magnética (2024). EHT Paper V favorece baja inclinación (i < 50°) y espín prógrado (a* aún no acotado unívocamente; valor ilustrativo 0.70).',
  },
  {
    id: 'm87',
    name: 'M87* (Powehi)',
    subtitle: 'Galaxia Messier 87 · Flujo RIAF + Chorro',
    type: 'Supermasivo · Real',
    diskType: 0,
    defaultJets: true,
    massSolar: 6.5e9,
    spin: 0.90,
    spinMeasured: false,
    distancePc: 1.68e7, // 16.8 ± 0.8 Mpc
    distanceLabel: '16.8 Mpc (~54.8 M años-luz)',
    inclinationDeg: 17, // Walker et al. (2018); EHT Paper V (2019)
    skyRaHours: 12.5137,
    skyDecDeg: 12.3911,
    skyCoordsLabel: 'J2000 (desde la Tierra): RA 12h 30m 49s · Dec +12° 23′ 28″ (Cúmulo de Virgo)',
    ehtObservedUas: '42 ± 3 µas',
    paperRef: 'EHT Collaboration (ApJL 2019; A&A 2024; 2025; 2026)',
    simpleDesc:
      'Primer agujero negro fotografiado directamente (anillo de 42 ± 3 µas). Vemos su chorro casi de frente (~17°). Entre 2024 y 2026 el EHT confirmó que el diámetro de su sombra no cambia, aunque sus campos magnéticos se invierten. Nota: su espín (0.90) es un valor de referencia GRMHD.',
    notes:
      'M = (6.5 ± 0.7) × 10⁹ M☉, D = 16.8 ± 0.8 Mpc, inclinación del chorro ~17° (Walker et al. 2018; EHT 2019). Sombra invariante confirmada con datos 2018 (2024) e inversión de polarización 2017–2021 (2025). El espín exacto sigue en estudio (a* = 0.90 como modelo de alto espín).',
  },
  {
    id: 'cygx1',
    name: 'Cygnus X-1',
    subtitle: 'Binaria de rayos X · Disco caliente + HDE 226868',
    type: 'Estelar · Real',
    diskType: 1,
    defaultJets: false,
    massSolar: 21.2,
    spin: 0.998,
    spinMeasured: true,
    distancePc: 2220, // 2.22 +0.18/-0.17 kpc
    distanceLabel: '2.22 kpc (~7 240 años-luz)',
    inclinationDeg: 27.5, // 27.51 ± 0.77 deg
    skyRaHours: 19.9727,
    skyDecDeg: 35.2016,
    skyCoordsLabel: 'J2000: RA 19h 58m 22s · Dec +35° 12′ 06″ (Constelación del Cisne)',
    ehtObservedUas: '~0.0001 µas (no resoluble)',
    paperRef: 'Miller-Jones et al. (Science 371, 1046, 2021); Zhao et al. (ApJ 2021)',
    simpleDesc:
      'Agujero negro estelar (21.2 soles, espín medido > 0.9985) que devora gas de la supergigante azul HDE 226868 (40.6 soles). Por su menor masa, su disco es muchísimo más caliente y azul-blanco (T ∝ M⁻¹/⁴). Nota: la órbita de la estrella compañera se comprime para visualizar la transferencia de gas y su lente gravitacional.',
    notes:
      'M = 21.2 ± 2.2 M☉, D = 2.22 kpc, i = 27.51° ± 0.77° (Miller-Jones et al., Science 2021). Espín medido a* > 0.9985 (Zhao et al., ApJ 2021; acotado aquí al límite de Thorne 0.998).',
  },
  {
    id: 'ton618',
    name: 'TON 618',
    subtitle: 'Cuásar hiperluminoso · Disco extremo + Chorros',
    type: 'Ultramasivo · Real',
    diskType: 2,
    defaultJets: true,
    massSolar: 4.07e10, // Ge et al. (2019) recalibration; Shemmer (2004) ~6.6e10
    spin: 0.50,
    spinMeasured: false,
    distancePc: 1.74e9, // Cosmological Angular Diameter Distance D_A = D_C / (1+z) at z=2.219!
    distanceLabel: 'z = 2.219 (D_A ≈ 1.74 Gpc · D_C ≈ 5.59 Gpc)',
    inclinationDeg: 45, // Unconstrained quasar inclination (illustrative)
    skyRaHours: 12.4736,
    skyDecDeg: 31.4771,
    skyCoordsLabel: 'J2000 (desde la Tierra): RA 12h 28m 25s · Dec +31° 28′ 38″ (Canes Venatici)',
    ehtObservedUas: '~2.4 µas (teórico, no resoluble)',
    paperRef: 'Ge et al. (MNRAS 2019: 4.07×10¹⁰); Shemmer et al. (ApJ 2004: 6.6×10¹⁰)',
    simpleDesc:
      'Cuásar lejano (z = 2.219) con uno de los agujeros negros más masivos estimados: ~40.7 mil millones de soles (Ge 2019) hasta ~66 mil millones (Shemmer 2004), con amplia incertidumbre espectroscópica. Nota: ni su giro ni su inclinación están medidos.',
    notes:
      'Estimación virial de líneas anchas: ~4.07 × 10¹⁰ M☉ (Ge et al. 2019) vs. ~6.6 × 10¹⁰ M☉ (Shemmer et al. 2004). Para el tamaño angular en el cielo se usa la distancia de diámetro angular cosmológica D_A ≈ 1.74 Gpc (no comóvil). Espín e inclinación no medidos.',
  },
  {
    id: 'gw250114',
    name: 'GW250114 (Remanente)',
    subtitle: 'Fusión LIGO O4b · Vacío interestelar',
    type: 'Fusión LIGO · Real',
    diskType: 3,
    defaultJets: false,
    massSolar: 63.0, // ~63–65 M_sun remnant from 33.6 + 32.2 M_sun
    spin: 0.69,
    spinMeasured: true,
    distancePc: 4.2e8, // ~410–440 Mpc
    distanceLabel: '~410–440 Mpc (~1 350 M años-luz)',
    inclinationDeg: 60,
    skyRaHours: 12.9,
    skyDecDeg: -60.0,
    skyCoordsLabel: 'Cielo LIGO S250114ax: región probabilística ~145 deg² (sin punto óptico exacto; fondo austral ilustrativo)',
    ehtObservedUas: '< 10⁻⁹ µas (solo ondas GW)',
    paperRef: 'LVK Collaboration (PRL 135, 111403 & PRL 136, 041403, 2025/2026)',
    simpleDesc:
      'Remanente real formado el 14 de enero de 2025 al chocar dos agujeros negros de 33.6 y 32.2 soles (SNR ≈ 80, espín a* ≈ 0.69). En modo Óptico se muestra tal como existe en el vacío interestelar: sin disco de acreción luminoso, delatándose solo al doblar las estrellas de fondo en anillos de Einstein.',
    notes:
      'Detectado por LIGO O4b (SNR ≈ 80). Progenitores 33.6 + 32.2 M☉ → remanente M_f ≈ 63–65 M☉ y espín medido χ_f ≈ 0.69 mediante espectroscopía de modos cuasinormales (modo fundamental l=m=2 y primer sobretono).',
  },
  {
    id: 'gargantua',
    name: 'Kerr Extremo (Teórico)',
    subtitle: 'Modelo ideal · Límite de Thorne',
    type: 'Modelo teórico',
    diskType: 4,
    defaultJets: false,
    massSolar: 1.0e8,
    spin: 0.998,
    spinMeasured: true,
    distancePc: 1.0e5,
    distanceLabel: 'Referencia teórica (no es un objeto real)',
    inclinationDeg: 83,
    skyRaHours: 5.60,
    skyDecDeg: -1.5,
    skyCoordsLabel: 'Objeto teórico (fondo alineado a Orión · RA 05h 36m, Dec −1° 30′ como referencia visual)',
    ehtObservedUas: '— (modelo teórico)',
    paperRef: 'Thorne (ApJ 191, 507, 1974); Bardeen (1973)',
    simpleDesc:
      'No es un agujero negro real: es un experimento mental al límite teórico de giro (a* = 0.998) visto casi de perfil (83°) para apreciar con máxima claridad la sombra en forma de "D" y el efecto Doppler.',
    notes:
      'Modelo teórico de referencia en el límite de acreción de Thorne (a* = 0.998, θ₀ = 83°). Permite visualizar la asimetría máxima de la curva crítica de Bardeen (1973) y r_ISCO = 1.237 r_g.',
  },
];
