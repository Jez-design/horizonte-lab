# HORIZONTE LAB · Laboratorio Interactivo de Astrofísica Relativista

> Simulador científico en tiempo real de agujeros negros giratorios de Kerr (**WebGL2 3D a 60 FPS**) con motor híbrido opcional en **C11 FP64 + Python + FFmpeg** para exportación 4K y 360° VR. **Cero dependencias npm / cero build.**

**[Abrir Demo en Vivo (GitHub Pages) →](https://jez-design.github.io/horizonte-lab/)** · **[Repositorio en GitHub](https://github.com/Jez-design/horizonte-lab)**

![HORIZONTE LAB — Caída Polar por el chorro relativista de M87*](./assets/preview-polar-plunge.png)

---

## Qué hace diferente a este proyecto

La mayoría de visualizadores web de agujeros negros usan discos planos estilizados o parámetros arbitrarios. **HORIZONTE LAB** combina gráficos WebGL2 de alto rendimiento con ecuaciones verificables frente a constantes **CODATA 2022 / IAU 2015** y resultados publicados por observatorios de todo el mundo (**Chile · China · Rusia · India · Japón · Europa · EE. UU.**):

- **Trazado de rayos 3D en coordenadas Kerr-Schild cartesianas (`WebGL2`):** sin singularidad polar ni en el horizonte de eventos ($r_+$), integrando el gradiente analítico exacto del Hamiltoniano para cruzar el horizonte de forma continua a **60 FPS** con gobernador dinámico de resolución.
- **Polarización de Stokes ($Q, U$) por GPU (`Telescopio EHT`):** *Line Integral Convolution (LIC)* tipo *Van Gogh* acoplada al brillo real a 230 GHz con los regímenes **`MAD (Espiral)`**, **`MAD 2021 (Invertido)`** y **`SANE (Turbulento)`**.
- **Caída Relativista 360° Multi-Trayectoria:** 4 trayectorias físicas (**Desde tu cámara**, **Espiral NASA**, **Caída Polar por el chorro** y **Vuelo Rasante / Slingshot**), 4 vistas rápidas + giro libre 360° y cambio de agujero negro en vivo con mareas ($g$) y tiempo propio ($\tau$) reales.
- **Órbitas, Marea y Rayos X:** integrador RK4 de geodésicas masivas y fotónicas, potencial efectivo $V_{\text{eff}}(r)$, nube de disrupción por marea (42 partículas) y perfil relativista de línea de hierro **Fe Kα (6.4 keV)** con flexión de luz de **Beloborodov (2002)**.
- **Laboratorio de Fusiones LIGO (`GWTC-4`):** eventos reales (**GW250114**, **GW231123**, **GW150914**, **GW190521**), ajuste NR de espín y energía irradiada (**Rezzolla 2008**, **Barausse 2012**), ringdown cuasinormal (**Berti, Cardoso & Will 2006**), verificación del **Teorema del Área de Hawking (1971)** y sonificación del *chirp* en **Web Audio API**.
- **Apariencia física diferenciada por clase astrofísica (Planck CIE 1931):** flujos difusos RIAF/ADAF (**Sgr A\*** y **M87\*** con chorro colimado), disco fino caliente azul-blanco + estrella supergigante azul compañera **HDE 226868** con puente de marea (**Cygnus X-1**), cuásar extremo (**TON 618**) y agujero negro desnudo en el vacío interestelar con lente gravitacional pura (**GW250114**).
- **Cielo 100% real (ESO Chile + 8 404 estrellas Yale BSC5):** panorámica fotográfica real de la Vía Láctea de **ESO / S. Brunier (CC BY 4.0)** reproyectada mediante la matriz IAU/Hipparcos a coordenadas ecuatoriales **J2000**, combinada con las **8 404 estrellas reales** (`V ≤ 6.5`) del *Yale Bright Star Catalog v5*, alineadas mediante matriz 3×3 (`uSkyMat`) a las coordenadas J2000 reales de cada agujero negro.
- **Motor Nativo Offline 4K / 360° VR (opcional en local):** trazador de rayos multihilo en **C11 doble precisión (FP64)** (`engine/kerr_raytracer.c`) orquestado por `engine/server.py` (Python stdlib) + **FFmpeg**. En despliegue web estático, la pestaña **Estudio 4K** permite además exportar al instante **PNG de alta resolución desde WebGL2**.
- **Modo `Simple` / `Técnico` + Ayuda contextual `?`:** pensado tanto para divulgación intuitiva como para lectura con notación científica y referencias bibliográficas.

![Polarización de Stokes por GPU (LIC) en modo Telescopio EHT](./assets/preview-eht-lic.png)

---

## Arquitectura

```text
horizonte-lab/
├── index.html                  # SPA modular sin frameworks ni bundlers
├── favicon.svg                 # Favicon vectorial personalizado
├── styles/main.css             # Sistema visual oscuro + responsive (Desktop / Tablet / Mobile)
├── src/
│   ├── main.js                 # Orquestación, modo Simple/Técnico, auditoría cliente/servidor
│   ├── physics/
│   │   ├── constants.js        # Constantes exactas SI 2019 / CODATA 2022 / IAU 2015
│   │   ├── kerr.js             # Radios de Kerr, sombra de Bardeen (1973), Fe Kα Beloborodov (2002)
│   │   ├── geodesics.js        # Integrador RK4 de órbitas, relojes propios y marea
│   │   ├── mergers.js          # Ondas gravitacionales LIGO, ajustes NR y Teorema de Hawking
│   │   └── catalog.js          # Catálogo real auditado (Sgr A*, M87*, Cygnus X-1, TON 618, GW250114)
│   ├── renderer/
│   │   ├── blackhole-gl.js     # Raytracer WebGL2 Kerr-Schild 3D + LIC Stokes + Caída 360°
│   │   ├── orbit-canvas.js     # Sandbox interactivo de geodésicas y espaguetización
│   │   ├── merger-canvas.js    # Onda cuadrupolar, h(t) y espectrograma Q-transform
│   │   └── charts.js           # Espectro Fe Kα, radios de Kerr y potencial efectivo
│   ├── data/
│   │   ├── real-stars.js       # Mapa equirectangular J2000 (Hipparcos / Gaia DR3)
│   │   └── help-guide.js       # Explicaciones simples, fórmulas y citas internacionales
│   ├── experiments/guided.js   # 8 investigaciones guiadas con citas hasta 2026
│   └── audio/sonifier.js       # Sonificación relativista Web Audio (chirp, caída y relojes)
└── engine/                     # Backend local opcional (cero pip)
    ├── kerr_raytracer.c        # Motor nativo C11 FP64 multihilo (pthreads / Win32)
    └── server.py               # Servidor HTTP local + API /api/audit, /api/system, /api/render
```

---

## Auditoría Física Verificada (5 / 5 Benchmarks)

Pulsa **`✓ Auditoría física`** dentro de la aplicación (funciona tanto en versión web estática como con el servidor local):

| Benchmark Relativista | Valor de Referencia | Estado |
|---|---|---|
| Radio gravitacional solar $r_{g,\odot} = GM_\odot/c^2$ (IAU 2015) | `1476.625 m` | ✓ PASS |
| Sombra Schwarzschild ($a_* = 0$, Bardeen 1973) | $2\sqrt{27} \approx 10.392\,r_g$ | ✓ PASS |
| ISCO Kerr extremo ($a_* = 0.998$, Bardeen–Press–Teukolsky 1972) | `1.237 r_g` | ✓ PASS |
| Diámetro angular de Sgr A* (EHT 2022 + GRAVITY Chile) | `51.8 ± 2.3 µas` | ✓ PASS |
| Teorema del Área de Hawking (GW250114 y razón extrema $q=10^{-3}$) | $A_f / (A_1 + A_2) \ge 1.00$ | ✓ PASS |

---

## Despliegue Web en 1 Minuto (Estático · Gratis)

El frontend (`index.html`, `styles/`, `src/`, `assets/`) es **100% estático** y no requiere paso de compilación:

- **GitHub Pages:** sube el repositorio a GitHub → *Settings → Pages → Deploy from branch (`main`, carpeta `/root`)*.
- **Vercel / Cloudflare Pages:** importa el repositorio con *Build command* vacío y *Output directory* `.` (raíz).

---

## Ejecución Local (con Motor Nativo C11 FP64 + FFmpeg para 4K / VR)

### macOS (Apple Silicon / Intel)
```bash
./start_mac.sh
# o directamente:
python3 engine/server.py
```

### Windows (Ryzen / Intel + GPU Dedicada)
1. Haz doble clic en **`start_windows.bat`** (o ejecuta `python engine\server.py`).
2. Opcional para habilitar el motor C11 + FFmpeg en Windows:
   ```powershell
   winget install Python.Python.3.12 LLVM.LLVM Gyan.FFmpeg
   ```
3. Abre **http://localhost:8765**.

---

## Licencia y Créditos

- Código fuente distribuido bajo licencia **MIT** — consulta [LICENSE](./LICENSE).
- Fondo galáctico: panorámica 360° de la Vía Láctea por **ESO / Serge Brunier** (Paranal y La Silla, Chile), bajo licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), reproyectada de coordenadas galácticas $(l, b)$ a ecuatoriales J2000.
- Estrellas del cielo: **Yale Bright Star Catalog v5 (BSC5)** (8 404 estrellas reales con $V \le 6.5$, dominio público astronómico).
