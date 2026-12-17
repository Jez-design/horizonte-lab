/**
 * Integrated Plain-Spanish Learning & Contextual Help Dictionary
 * Every technical concept, metric, slider, chart, and simulation mode has:
 * - title: Clear name
 * - simple: Everyday analogy & intuitive explanation for non-physicists
 * - formula: Mathematical model broken down plainly
 * - paper: Peer-reviewed astrophysics reference
 */

export const HELP_TOPICS = {
  spin: {
    title: 'Espín adimensional (a*) — ¿Qué tan rápido gira?',
    simple:
      'Los agujeros negros no están quietos: giran sobre sí mismos y arrastran el espacio a su alrededor como un remolino en el agua. Un valor de 0 significa que no gira (Schwarzschild); 0.998 es el máximo giro que permite la física en la naturaleza (límite de Thorne).',
    formula: 'a* = J c / (G M²) ∈ [0, 0.998]',
    paper: 'Kerr (PRL 1963); Thorne (ApJ 191, 507, 1974)',
  },
  mass: {
    title: 'Masa (M) — ¿Cuánto pesa en soles?',
    simple:
      'Mide cuántas veces pesa el agujero negro comparado con nuestro Sol (M☉). La masa define su tamaño físico: un agujero de 10 soles cabe en una ciudad, mientras que uno supermasivo de miles de millones de soles es más ancho que todo el Sistema Solar.',
    formula: 'r_g = G M / c² ≈ 1.48 km × (M / M☉)',
    paper: 'Schwarzschild (1916); GRAVITY Collaboration (2022–2024)',
  },
  inclination: {
    title: 'Inclinación (θ₀) — Ángulo desde el que observamos',
    simple:
      'Es como mirar un plato giratorio: a 4° lo ves casi desde arriba (polo); a 85° lo ves casi de canto (ecuador). De canto es cuando el efecto de lente gravitacional se vuelve más espectacular: la gravedad dobla la luz de la parte trasera del disco por encima y por debajo de la sombra.',
    formula: 'θ₀ = ángulo entre el eje de giro J y tu línea de visión',
    paper: 'Luminet (A&A 1979); James et al. (CQG 2015)',
  },
  horizon: {
    title: 'Horizonte de Eventos (r_+) — Punto de no retorno',
    simple:
      'Es la frontera invisible a partir de la cual ni siquiera la luz tiene velocidad suficiente para escapar. Cuanto más rápido gira el agujero negro, más pequeño y compacto se vuelve este horizonte (pasa de 2 r_g a casi 1 r_g).',
    formula: 'r_+ = r_g · (1 + √(1 − a*²))',
    paper: 'Bardeen, Press & Teukolsky (ApJ 178, 347, 1972)',
  },
  isco: {
    title: 'ISCO — Última órbita estable segura',
    simple:
      'Imagina una pista de carreras alrededor de un abismo: la ISCO es el carril más interno donde el gas o una nave pueden girar sin caer inevitablemente hacia el horizonte. Por eso el disco luminoso se corta justo en este borde.',
    formula: 'r_ISCO = 6 r_g (si a*=0) → 1.24 r_g (si a*=0.998)',
    paper: 'Bardeen, Press & Teukolsky (ApJ 178, 347, 1972)',
  },
  photonSphere: {
    title: 'Esfera de Fotones (r_ph) y Ergosfera',
    simple:
      'En la esfera de fotones, la gravedad es tan brutal que la propia luz puede quedar atrapada dando vueltas en círculo (creando el fino anillo brillante alrededor de la sombra). Dentro de la ergosfera (r < 2 r_g), el espacio gira tan rápido que es físicamente imposible quedarse quieto.',
    formula: 'r_ph⁺ = 2 r_g [1 + cos(⅔ arccos(−a*))] · r_erg(ecuador) = 2 r_g',
    paper: 'Bardeen (1973); Gralla, Lupsasca & Marrone (PRD 2020)',
  },
  efficiency: {
    title: 'Eficiencia Radiativa (η) — El motor más potente del cosmos',
    simple:
      'Es el porcentaje de masa del gas que se transforma directamente en luz y calor al caer hacia el disco. La fusión nuclear del Sol convierte solo un 0.7% de masa en energía; un agujero negro rotatorio alcanza hasta un 32% (¡45 veces más potente!).',
    formula: 'η = 1 − √(1 − 2 / (3 r_ISCO))  →  5.7% a 32.4%',
    paper: 'Shakura & Sunyaev (URSS/Rusia, A&A 1973); Novikov & Thorne (1973)',
  },
  shadow: {
    title: 'Sombra de Bardeen y Tamaño en el Cielo (µas)',
    simple:
      'La "sombra" oscura que fotografió el Telescopio del Horizonte de Eventos (EHT) es unas 2.5 veces más grande que el propio horizonte porque el agujero negro captura rayos de luz que pasan cerca. En microarcosegundos (µas), ver M87* equivale a ver una naranja en la superficie de la Luna.',
    formula: 'Diámetro ≈ 10.39 r_g (circular si a*=0; forma de "D" si a* → 1)',
    paper: 'Bardeen (1973); EHT Collaboration (2019, 2022, 2024–2026)',
  },
  tidal: {
    title: 'Fuerzas de Marea (Espaguetización) y Radiación de Hawking',
    simple:
      'Si caes de pie, tus pies sufren más gravedad que tu cabeza y te estiras como un espagueti. Paradoja fascinante: en un agujero negro pequeño (Cygnus X-1) te estiras millones de veces antes de entrar, pero en uno ultramasivo (TON 618) cruzarías el horizonte sin sentir nada.',
    formula: 'a_marea = (2 G M / r_+³) · ΔL   ·   T_H ∝ 1 / M',
    paper: 'Hawking (CMP 1975); Misner, Thorne & Wheeler (Gravitation)',
  },
  modes: {
    title: 'Modos Observacionales — Cómo ven los telescopios reales',
    simple:
      '• Óptico: cómo lo verían tus ojos con efecto Doppler (el lado que viene hacia ti brilla mucho más).\n• Mapa Redshift (g): azul = luz comprimida y energética; rojo = luz estirada por la gravedad.\n• Telescopio EHT (230 GHz): simula la resolución real de radiotelescopios del tamaño de la Tierra.\n• Rayos X (Fe Kα): muestra el plasma ardiente justo al borde de caer.',
    formula: 'g = ν_obs / ν_em = [E_obs · uᵗ · (1 − Ω_K L)]⁻¹  ·  I_obs = g⁴ I_em',
    paper: 'Cunningham (1975); EHT Collaboration (2019–2026)',
  },
  plunge: {
    title: 'Caída 360° Multi-Trayectoria y Vuelo Rasante (Kerr-Schild)',
    simple:
      'Simula qué verías cayendo en el agujero negro que tengas seleccionado a la izquierda (puedes cambiarlo incluso mientras caes para comparar las mareas mortales en milisegundos de Cygnus X-1 frente a los días de caída tranquila en TON 618). Incluye 4 trayectorias: Desde tu cámara actual, Espiral NASA (disco), Caída Polar (bajando por el chorro relativista) y Vuelo Rasante / Slingshot (rozas la esfera de fotones a casi c y escapas sin cruzar r_+). Arrastra libremente en 360° o usa las vistas rápidas (Frente, Atrás 180°, Lateral, Cenit).',
    formula: 'g_μν = η_μν + 2 H l_μ l_ν  ·  β(r) = √(2r/(r²+a*²))  ·  τ_sing = (2/3) r^(3/2) t_g',
    paper: 'Schnittman & Powell (NASA Goddard 2024); Hamilton & Polhemus (AJP 2010); Kerr & Schild (1965)',
  },
  feSpectrum: {
    title: 'Espectro de Hierro Kα (6.4 keV) — Termómetro de Espín',
    simple:
      'Los átomos de hierro del disco brillan en una energía muy precisa (6.4 keV). Pero la gravedad extrema "roba energía" a los fotones que escapan cerca del agujero negro, creando una cola hacia la izquierda ("ala roja"). Cuanto más larga es esa cola, más rápido gira el agujero negro.',
    formula: 'E_obs = g · 6.4 keV (flexión de luz de Beloborodov 2002)',
    paper: 'XRISM Resolve (Japón/JAXA 2024); AstroSat (India/ISRO); Insight-HXMT (China); Beloborodov (2002)',
  },
  orbits: {
    title: 'Órbitas, Potencial Efectivo y Relojes Relativistas',
    simple:
      'En la gravedad de Einstein las órbitas no son elipses cerradas: giran en forma de flor (precesión). Además, cuanto más te acercas al agujero negro, más lento corre tu reloj (τ) comparado con un reloj en la Tierra (t). La gráfica de potencial V_eff(r) es como una "montaña rusa" de energía que muestra si una sonda rebota o cae.',
    formula: '(dr/dτ)² = E² − V_eff(r)  ·  dτ/dt → 0 en r_+',
    paper: 'GRAVITY Collaboration (A&A 2020 — precesión de S2)',
  },
  mergers: {
    title: 'Fusiones Binarias y Ondas Gravitacionales (LIGO / LVK)',
    simple:
      'Cuando dos agujeros negros orbitan uno alrededor del otro, pierden energía creando arrugas en el tejido del espaciotiempo (ondas gravitacionales). Al acercarse aceleran emitiendo un sonido agudo ascendente ("chirp"), chocan formando un solo agujero negro que vibra como una campana ("ringdown") y su superficie final SIEMPRE crece (Teorema del Área de Hawking).',
    formula: 'f_GW(t) ∝ (t_c − t)^(−3/8) · M_f ω₂₂₀ = 1.5251 − 1.1568(1−a_f)^0.1292',
    paper: 'Vishveshwara (India, Nature 1970); LVK + KAGRA (Japón) + LIGO-India; Berti et al. (2006)',
  },
  studio4k: {
    title: 'Estudio 4K Híbrido (Python + C11 FP64 + FFmpeg)',
    simple:
      'Combina lo mejor de dos mundos, igual que la simulación de la NASA (mayo 2024): un motor nativo en C de doble precisión (FP64) usa TODOS los núcleos de tu procesador (Apple M4 o Ryzen) para trazar millones de fotones en coordenadas Kerr-Schild continuas, mientras Python coordina la escena y FFmpeg genera videos MP4 o panorámicas 360° VR.',
    formula: 'g_μν = η_μν + 2 H l_μ l_ν  (Kerr-Schild cartesiano 3D sin singularidad en r_+)',
    paper: 'Kerr & Schild (1965); Schnittman & Powell, NASA Goddard (2024)',
  },
  polarization: {
    title: 'Polarización de Stokes (I, Q, U, V) — Campos Magnéticos EHT',
    simple:
      'Como unas gafas de sol polarizadas, la luz de radio del plasma vibra perpendicular al campo magnético invisible que rodea al agujero negro. Las líneas en remolino ("pinceladas tipo Van Gogh") revelan si el campo magnético es fuerte y ordenado en espiral (MAD, capaz de lanzar chorros gigantes como M87*) o débil y caótico (SANE). En 2024 el EHT halló una espiral MAD idéntica en Sgr A*, y en 2025 descubrió que la de M87* se invirtió entre 2017 y 2021.',
    formula: 'EVPA χ = ½ arctan2(U, Q) · Fracción |m| = √(Q² + U²) / I · Modo espiral β₂',
    paper: 'Palumbo et al. (ApJ 2020); EHT M87* (2021, 2025) & Sgr A* (2024) + ALMA Chile',
  },
  starCatalog: {
    title: 'Cielo 100% Real: Vía Láctea ESO (Chile) + 8 404 Estrellas Yale BSC5',
    simple:
      'El fondo astronómico combina la fotografía panorámica real de la Vía Láctea capturada desde Paranal y La Silla en Chile (ESO / S. Brunier, CC BY 4.0) reproyectada exactamente a coordenadas J2000, junto con las 8 404 estrellas reales visibles a simple vista del Yale Bright Star Catalog v5 (RA, Dec, magnitud y temperatura en Kelvin reales). Al cambiar de agujero negro el cielo gira a sus coordenadas J2000 y al pasar el cursor mides la deflexión real de Eddington (Δθ).',
    formula: 'Δθ_Eddington = 4 G M / (c² b) = (4 / b) rad   ·   Matriz IAU/Hipparcos (l, b) → J2000',
    paper: 'ESO / S. Brunier (Paranal & La Silla, Chile, CC BY 4.0); Yale Bright Star Catalog v5 (8 404 estrellas)',
  },
};
