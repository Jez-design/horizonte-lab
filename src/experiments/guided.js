/**
 * Guided Relativistic Astrophysics Experiments (8 Hands-on Investigations)
 * Updated with 2024–2026 EHT & LVK GWTC-4 / GW250114 results + plain-Spanish guidance.
 */

export const GUIDED_EXPERIMENTS = [
  {
    id: 'kerr-shadow-d',
    tag: 'Métrica de Kerr',
    title: 'La sombra en forma de "D" y el arrastre del espacio',
    equation: 'r_+ = r_g (1 + √(1 − a*²))  ·  r_ISCO → 1.24 r_g',
    paper: 'Bardeen (1973); Thorne (ApJ 1974)',
    simpleSummary:
      'Cuando un agujero negro gira al límite máximo (99.8%), arrastra el espacio como un remolino. Por eso la sombra oscura deja de ser redonda y se aplasta del lado izquierdo formando una letra "D".',
    summary:
      'Al límite de Thorne (a* = 0.998), el arrastre de marco permite órbitas fotónicas prógradas hasta r_ph⁺ ≈ 1.07 r_g, aplanando el borde izquierdo de la sombra y desplazando su centro Δx = +2.43 r_g.',
    whatToWatch:
      'Mira cómo la curva azul punteada (sombra analítica de Bardeen) encaja exactamente con el borde del plasma brillante. Mueve luego el giro hacia 0 para verla volver a un círculo perfecto.',
    apply: {
      tab: 'observatory',
      catalogId: 'gargantua',
      spin: 0.998,
      inclinationDeg: 83,
      dist: 22,
      mode: 0,
      showOverlays: true,
      dopplerOn: true,
      plunge: false,
    },
  },
  {
    id: 'plunge-horizon',
    tag: 'Caída NASA 360°',
    title: 'Cruzar el horizonte de eventos en espiral 360°',
    equation: 'g_μν = η_μν + 2 H l_μ l_ν  ·  τ_sing = ⅔ r^(3/2) t_g',
    paper: 'Schnittman & Powell (NASA Goddard 2024); Kerr & Schild (1965)',
    simpleSummary:
      '¿Qué verías si cayeras dentro de un agujero negro? Gracias a las coordenadas Kerr-Schild continuas, la simulación sigue trazando luz real incluso después de cruzar el horizonte, igual que la visualización de la NASA de 2024.',
    summary:
      'Integra una caída libre espiral con tétrada ortonormal exacta en coordenadas Kerr-Schild cartesianas 3D, sin singularidad en r_+ y con cámara libre de 360°.',
    whatToWatch:
      'Deja que la nave cruce r_+ y pulsa "Atrás 180°" (o arrastra la imagen 360°) para ver todo el universo exterior comprimirse en un anillo brillante. Prueba también "Caída Polar (chorro)" y "Vuelo Rasante (Slingshot)" en la barra de caída.',
    apply: {
      tab: 'observatory',
      catalogId: 'sgra',
      spin: 0.70,
      inclinationDeg: 74,
      mode: 0,
      plunge: true,
    },
  },
  {
    id: 'ligo-gw250114',
    tag: 'LIGO/Virgo/KAGRA · 2025',
    title: 'GW250114: El sonido del choque y el Teorema de Hawking',
    equation: 'A_f ≥ A₁ + A₂  ·  M_f ω₂₂₀ = 1.525 − 1.157(1−a_f)^0.129',
    paper: 'LVK (PRL 2025); Vishveshwara (India, 1970); Berti et al. (2006)',
    simpleSummary:
      'En enero de 2025, LIGO captó la señal más nítida de la historia (SNR ≈ 80): dos agujeros negros chocaron emitiendo un sonido ascendente ("chirp") y confirmaron que el área total nunca se encoge, como predijo Stephen Hawking en 1971.',
    summary:
      'GW250114 (33.6 + 32.2 M☉ → M_f ≈ 63 M☉, a_f ≈ 0.69) resolvió el ringdown cuasinormal l=m=2 y su primer sobretono, verificando el Teorema del Área (A_f / (A₁ + A₂) > 1).',
    whatToWatch:
      'Pulsa "Escuchar Chirp LIGO" para oír la frecuencia real del choque, observa el espectrograma en forma de banana y verifica cómo el área del horizonte crece más de un +48%.',
    apply: {
      tab: 'mergers',
      ligoEventId: 'gw250114',
    },
  },
  {
    id: 'eht-m87',
    tag: 'EHT + ALMA Chile · 2019–2026',
    title: 'Reproducir la foto histórica de M87* (230 GHz)',
    equation: 'θ_anillo ≈ 10.8 · (GM / c²D) ≈ 42 µas',
    paper: 'EHT + ALMA/APEX Chile (2019, 2024, 2025, 2026)',
    simpleSummary:
      'El Telescopio del Horizonte de Eventos (con ALMA en Chile como ancla clave) fotografió el anillo brillante de M87* y en 2024–2025 mapeó su campo magnético en espiral (polarización de Stokes Q/U), descubriendo que la espiral se invirtió entre 2017 y 2021.',
    summary:
      'A 1.3 mm (230 GHz) con resolución VLBI de ~20 µas y baja inclinación (i ≈ 17°), la polarización lineal de Stokes (Q, U) distingue discos magnetizados MAD (espiral β₂ coherente) de modelos SANE turbulentos.',
    whatToWatch:
      'Alterna el selector "Stokes" arriba entre MAD (Espiral), MAD 2021 (Invertido) y SANE (Turbulento) para ver la inversión magnética real descubierta por el EHT en 2025, y mueve el deslizador VLBI.',
    apply: {
      tab: 'observatory',
      catalogId: 'm87',
      spin: 0.90,
      inclinationDeg: 20,
      dist: 24,
      mode: 2,
      ehtBlur: 0.88,
      showOverlays: true,
      plunge: false,
    },
  },
  {
    id: 'fe-kalpha-spin',
    tag: 'Rayos X · Japón/India/China',
    title: 'Cómo miden los astrónomos el giro usando rayos X',
    equation: 'E_obs = g · 6.4 keV  (Beloborodov 2002)',
    paper: 'XRISM (Japón 2024); AstroSat (India); Insight-HXMT (China); Science 2021',
    simpleSummary:
      'No podemos fotografiar agujeros negros pequeños como Cygnus X-1, pero la luz de rayos X del hierro se "estira" al escapar de su gravedad. Cuanto más larga es esa cola roja en la gráfica, más rápido está girando.',
    summary:
      'Usa la flexión de luz analítica de Beloborodov (2002) junto a la métrica de Kerr. En Cygnus X-1 (a* > 0.9985, i = 27.5°), la ISCO baja hasta 1.24 r_g generando un ala roja gravitacional extrema.',
    whatToWatch:
      'Mira la gráfica de la línea Fe Kα debajo del visor: mueve el deslizador de giro entre 0 y 0.998 y observa cómo el ala roja se estira hacia la izquierda por debajo de 3 keV.',
    apply: {
      tab: 'observatory',
      catalogId: 'cygx1',
      spin: 0.998,
      inclinationDeg: 27.5,
      dist: 22,
      mode: 3,
      showOverlays: true,
      plunge: false,
    },
  },
  {
    id: 'doppler-redshift',
    tag: 'Efecto Doppler',
    title: '¿Por qué un lado brilla mucho más que el otro?',
    equation: 'g = [E_obs · uᵗ · (1 − Ω_K L)]⁻¹  ·  I_obs = g⁴ I_em',
    paper: 'Cunningham (ApJ 1975); Luminet (A&A 1979)',
    simpleSummary:
      'El gas ardiente gira a casi la mitad de la velocidad de la luz. Igual que la sirena de una ambulancia cambia de tono al acercarse, la luz que viene hacia ti se vuelve más azul y brillante (izquierda) y la que se aleja se apaga hacia el rojo (derecha).',
    summary:
      'El mapa falso-color del factor g separa exactamente el corrimiento al azul Doppler (g > 1) del corrimiento al rojo gravitacional y cinemático (g < 1).',
    whatToWatch:
      'Desmarca "Doppler" bajo la ventana 3D para apagar el efecto de velocidad y ver únicamente cómo la gravedad enrojece el centro del disco.',
    apply: {
      tab: 'observatory',
      catalogId: 'sgra',
      spin: 0.70,
      inclinationDeg: 78,
      dist: 23,
      mode: 1,
      dopplerOn: true,
      showOverlays: true,
      plunge: false,
    },
  },
  {
    id: 'precession-s2',
    tag: 'ESO VLTI · Paranal, Chile',
    title: 'La danza en flor de la estrella S2 y el tiempo lento',
    equation: '(dr/dτ)² = E² − (1 − 2/r)(1 + L²/r²)',
    paper: 'GRAVITY / ESO VLTI Paranal, Chile (A&A 2020–2024)',
    simpleSummary:
      'En el centro de nuestra galaxia, la estrella S2 no dibuja un óvalo fijo sino una roseta que gira en cada vuelta. Además, cada vez que roza el agujero negro, su reloj corre más lento que los relojes en la Tierra.',
    summary:
      'El término relativista −2L²/r³ en el potencial efectivo V_eff(r) induce precesión de Schwarzschild medible por VLTI/GRAVITY y dilatación temporal dτ/dt < 1.',
    whatToWatch:
      'Activa el botón de Audio (🔊) en la barra superior para escuchar cómo el tic-tac del reloj de la sonda se ralentiza físicamente al acercarse al horizonte.',
    apply: {
      tab: 'orbits',
      catalogId: 'sgra',
      spin: 0.0,
      orbitPreset: 'precession',
    },
  },
  {
    id: 'tidal-spaghettification',
    tag: 'Marea · Einstein Probe / SRG',
    title: 'Disrupción de marea: una estrella hecha filamento',
    equation: 'a_marea ≈ (2 G M / r³) · Δr',
    paper: 'Einstein Probe (China 2024); Spektr-RG (Rusia); Rees (1988)',
    simpleSummary:
      'Si una estrella pasa demasiado cerca, la cara más próxima siente un tirón mucho mayor que la cara lejana. La gravedad la estira en un largo hilo luminoso ("espaguetización") que se enrolla alrededor del abismo.',
    summary:
      'Cada una de las 42 partículas sigue su propia geodésica relativista libre; la desviación geodésica estira radialmente y comprime tangencialmente el cuerpo estelar.',
    whatToWatch:
      'Observa cómo la esfera circular se estira en un arco espiral: la mitad interior es tragada por el horizonte mientras la exterior sale disparada en una cola de marea.',
    apply: {
      tab: 'orbits',
      catalogId: 'sgra',
      spin: 0.65,
      orbitPreset: 'tidal',
    },
  },
];
