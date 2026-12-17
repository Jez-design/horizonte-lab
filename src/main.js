import { RG_SOLAR_M, fmtDistanceMeters, fmtSci, fmtSolarMass, fmtTimeSeconds } from './physics/constants.js';
import { computeKerrObservables, computeFeKAlphaSpectrum } from './physics/kerr.js';
import { BLACK_HOLE_CATALOG } from './physics/catalog.js';
import { LIGO_EVENTS, computeMergerPhysics, generateMergerWaveform } from './physics/mergers.js';
import { HELP_TOPICS } from './data/help-guide.js';
import { KerrBlackHoleRenderer } from './renderer/blackhole-gl.js';
import { OrbitSandbox } from './renderer/orbit-canvas.js';
import { MergerVisualizer } from './renderer/merger-canvas.js';
import { drawEffectivePotential, drawFeKAlphaChart, drawKerrRadiiChart } from './renderer/charts.js';
import { RelativisticSonifier } from './audio/sonifier.js';
import { GUIDED_EXPERIMENTS } from './experiments/guided.js';

/**
 * HORIZONTE LAB — Main Application Controller
 * Integrates:
 * - Dual Reading Mode (Simple plain-Spanish explorer vs Technical physicist notation)
 * - Contextual Interactive Help (?) Drawer with plain explanations, formulas & papers
 * - Exact Kerr WebGL2 Raytracer + First-Person Horizon Plunge
 * - Orbit, Effective Potential & Spaghettification Sandbox
 * - LIGO Binary Merger, Gravitational-Wave Chirp Spectrogram & Hawking Area Theorem Lab
 * - Web Audio Relativistic Sonifier
 */

const IS_MOBILE_DEVICE =
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
  window.innerWidth <= 820 ||
  (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);

let userManuallyPickedQuality = false;

const state = {
  tab: 'observatory',
  level: 'simple', // 'simple' | 'tech'
  catalogId: 'sgra',
  massSolar: 4.297e6,
  spin: 0.72,
  distancePc: 8277,
  inclinationDeg: 68,
  dist: 24.0,
  mode: 0,
  diskType: 0,
  ehtBlur: 0.85,
  ehtPolMode: 'mad2017',
  showOverlays: true,
  dopplerOn: true,
  showStars: true,
  showConstellations: !IS_MOBILE_DEVICE,
  showJets: false,
  volumetric: !IS_MOBILE_DEVICE,
  quality: IS_MOBILE_DEVICE ? 'lite' : 'balanced',
  plunging: false,
  plungeTrajectory: 'camera',
  playing: true,
  audioOn: false,
  observables: null,
  activeParticle: null,
  // LIGO Merger state
  ligoEventId: 'gw250114',
  m1: 33.6,
  m2: 32.2,
  chi1: 0.12,
  chi2: 0.08,
  mergerDistMpc: 410,
  mergerPhys: null,
  mergerWave: null,
};

const dom = {
  navTabs: Array.from(document.querySelectorAll('.nav-tab')),
  levelBtns: Array.from(document.querySelectorAll('.level-btn')),
  views: {
    observatory: document.getElementById('view-observatory'),
    orbits: document.getElementById('view-orbits'),
    mergers: document.getElementById('view-mergers'),
    studio: document.getElementById('view-studio'),
    experiments: document.getElementById('view-experiments'),
  },
  brandSub: document.getElementById('brandSub'),
  btnAudioToggle: document.getElementById('btnAudioToggle'),
  btnGlobalPlay: document.getElementById('btnGlobalPlay'),
  btnOpenAudit: document.getElementById('btnOpenAudit'),
  btnExportJson: document.getElementById('btnExportJson'),
  btnOpenUnits: document.getElementById('btnOpenUnits'),
  unitsBackdrop: document.getElementById('unitsBackdrop'),
  btnCloseUnits: document.getElementById('btnCloseUnits'),
  auditBackdrop: document.getElementById('auditBackdrop'),
  auditStandardSub: document.getElementById('auditStandardSub'),
  auditTableWrap: document.getElementById('auditTableWrap'),
  btnCloseAudit: document.getElementById('btnCloseAudit'),

  // Sidebar Labels (switched cleanly between Simple & Technical mode)
  paramsTitle: document.getElementById('paramsTitle'),
  lblSpin: document.getElementById('lblSpin'),
  lblMass: document.getElementById('lblMass'),
  lblInc: document.getElementById('lblInc'),
  metricsTitle: document.getElementById('metricsTitle'),
  lblHorizon: document.getElementById('lblHorizon'),
  lblIsco: document.getElementById('lblIsco'),
  lblShadow: document.getElementById('lblShadow'),
  lblTidal: document.getElementById('lblTidal'),
  lblFeChart: document.getElementById('lblFeChart'),
  lblRadiiChart: document.getElementById('lblRadiiChart'),

  catalogGrid: document.getElementById('catalogGrid'),
  catalogTypeBadge: document.getElementById('catalogTypeBadge'),
  catalogNote: document.getElementById('catalogNote'),

  spinSlider: document.getElementById('spinSlider'),
  spinValue: document.getElementById('spinValue'),
  massSlider: document.getElementById('massSlider'),
  massValue: document.getElementById('massValue'),
  incSlider: document.getElementById('incSlider'),
  incValue: document.getElementById('incValue'),

  ehtRefBadge: document.getElementById('ehtRefBadge'),
  valRPlus: document.getElementById('valRPlus'),
  valRPlusKm: document.getElementById('valRPlusKm'),
  valIsco: document.getElementById('valIsco'),
  valIscoPeriod: document.getElementById('valIscoPeriod'),
  valRPh: document.getElementById('valRPh'),
  valErg: document.getElementById('valErg'),
  valEff: document.getElementById('valEff'),
  valOmegaH: document.getElementById('valOmegaH'),
  valShadowUas: document.getElementById('valShadowUas'),
  valShadowRg: document.getElementById('valShadowRg'),
  valTidal: document.getElementById('valTidal'),
  valTidalHint: document.getElementById('valTidalHint'),
  valHawking: document.getElementById('valHawking'),
  valEvap: document.getElementById('valEvap'),
  valFallTime: document.getElementById('valFallTime'),

  modeBtns: Array.from(document.querySelectorAll('.mode-btn')),
  ehtBlurWrap: document.getElementById('ehtBlurWrap'),
  ehtBlurSlider: document.getElementById('ehtBlurSlider'),
  ehtPolSelect: document.getElementById('ehtPolSelect'),
  plungeControlBar: document.getElementById('plungeControlBar'),
  plungeTrajectorySelect: document.getElementById('plungeTrajectorySelect'),
  btnRestartPlunge: document.getElementById('btnRestartPlunge'),
  plungeCamBtns: Array.from(document.querySelectorAll('.plunge-cam-btn')),
  btnPlungeToggle: document.getElementById('btnPlungeToggle'),
  gpuQualitySelect: document.getElementById('gpuQualitySelect'),
  btnResetCamera: document.getElementById('btnResetCamera'),
  btnZenMode: document.getElementById('btnZenMode'),
  zenHud: document.getElementById('zenHud'),
  zenObjectName: document.getElementById('zenObjectName'),
  btnZenPlunge: document.getElementById('btnZenPlunge'),
  btnZenExit: document.getElementById('btnZenExit'),
  chkVolumetric: document.getElementById('chkVolumetric'),
  chkJets: document.getElementById('chkJets'),
  chkOverlays: document.getElementById('chkOverlays'),
  chkDoppler: document.getElementById('chkDoppler'),
  chkStars: document.getElementById('chkStars'),
  chkConstellations: document.getElementById('chkConstellations'),
  gpuPerfPill: document.getElementById('gpuPerfPill'),

  // Studio 4K DOM
  studioBackendBadge: document.getElementById('studioBackendBadge'),
  studioHardwareInfo: document.getElementById('studioHardwareInfo'),
  studioPresetBtns: Array.from(document.querySelectorAll('.studio-preset-btn')),
  studioRes: document.getElementById('studioRes'),
  studioMode: document.getElementById('studioMode'),
  studioFrames: document.getElementById('studioFrames'),
  studioFramesVal: document.getElementById('studioFramesVal'),
  studioMsaa: document.getElementById('studioMsaa'),
  studioCpuCap: document.getElementById('studioCpuCap'),
  studioJets: document.getElementById('studioJets'),
  btnCaptureGpuPng: document.getElementById('btnCaptureGpuPng'),
  btnStartRender: document.getElementById('btnStartRender'),
  btnCancelRender: document.getElementById('btnCancelRender'),
  studioStatusMsg: document.getElementById('studioStatusMsg'),
  studioProgressPct: document.getElementById('studioProgressPct'),
  studioProgressFill: document.getElementById('studioProgressFill'),
  studioPreviewBox: document.getElementById('studioPreviewBox'),
  studioDownloadLink: document.getElementById('studioDownloadLink'),
  studioRenderList: document.getElementById('studioRenderList'),

  glCanvas: document.getElementById('glCanvas'),
  overlayCanvas: document.getElementById('overlayCanvas'),
  feSpectrumCanvas: document.getElementById('feSpectrumCanvas'),
  kerrRadiiCanvas: document.getElementById('kerrRadiiCanvas'),

  orbitCanvas: document.getElementById('orbitCanvas'),
  potentialCanvas: document.getElementById('potentialCanvas'),
  orbitPresetBtns: Array.from(document.querySelectorAll('.orbit-preset-btn')),
  btnLaunchMassive: document.getElementById('btnLaunchMassive'),
  btnLaunchPhoton: document.getElementById('btnLaunchPhoton'),
  btnClearOrbits: document.getElementById('btnClearOrbits'),

  probeStatus: document.getElementById('probeStatus'),
  clockTau: document.getElementById('clockTau'),
  clockTauReal: document.getElementById('clockTauReal'),
  clockT: document.getElementById('clockT'),
  clockTReal: document.getElementById('clockTReal'),
  clockRateVal: document.getElementById('clockRateVal'),
  clockRateBar: document.getElementById('clockRateBar'),
  probeCoords: document.getElementById('probeCoords'),

  // LIGO Merger DOM
  ligoPresetsBar: document.getElementById('ligoPresetsBar'),
  btnPlayChirp: document.getElementById('btnPlayChirp'),
  btnReplayMerger: document.getElementById('btnReplayMerger'),
  mergerRippleCanvas: document.getElementById('mergerRippleCanvas'),
  mergerStrainCanvas: document.getElementById('mergerStrainCanvas'),
  mergerSpecCanvas: document.getElementById('mergerSpecCanvas'),
  mergerEventTitle: document.getElementById('mergerEventTitle'),
  mergerSnrBadge: document.getElementById('mergerSnrBadge'),
  mergerDesc: document.getElementById('mergerDesc'),
  m1Slider: document.getElementById('m1Slider'),
  m2Slider: document.getElementById('m2Slider'),
  chiSlider: document.getElementById('chiSlider'),
  m1Val: document.getElementById('m1Val'),
  m2Val: document.getElementById('m2Val'),
  chiSliderVal: document.getElementById('chiSliderVal'),
  valMFinal: document.getElementById('valMFinal'),
  valAFinal: document.getElementById('valAFinal'),
  valERad: document.getElementById('valERad'),
  valChirpMass: document.getElementById('valChirpMass'),
  valFQnm: document.getElementById('valFQnm'),
  valTauQnm: document.getElementById('valTauQnm'),
  valAreaRatio: document.getElementById('valAreaRatio'),
  hawkingProofText: document.getElementById('hawkingProofText'),

  experimentsGrid: document.getElementById('experimentsGrid'),

  // Contextual Help Modal
  helpBackdrop: document.getElementById('helpBackdrop'),
  helpModalTitle: document.getElementById('helpModalTitle'),
  helpSimpleBody: document.getElementById('helpSimpleBody'),
  helpFormulaBox: document.getElementById('helpFormulaBox'),
  helpPaperBox: document.getElementById('helpPaperBox'),
  btnCloseHelp: document.getElementById('btnCloseHelp'),
};

const sonifier = new RelativisticSonifier();

// 3D WebGL2 Renderer
const glRenderer = new KerrBlackHoleRenderer(dom.glCanvas, dom.overlayCanvas, ({ inclinationDeg, dist }) => {
  if (state.plunging) return;
  state.inclinationDeg = inclinationDeg;
  state.dist = dist;
  dom.incSlider.value = Math.round(inclinationDeg);
  dom.incValue.textContent = `${Math.round(inclinationDeg)}°`;
  recomputePhysics(false);
});

glRenderer.onPlungeTick = ({ beta, insideHorizon }) => {
  sonifier.updateDrone({ spin: state.spin, plungeBeta: beta, insideHorizon });
};

glRenderer.onPlungeCamDrag = () => {
  dom.plungeCamBtns.forEach((b) => b.classList.remove('active'));
};

glRenderer.onPerfUpdate = ({ fps, frameMs, glW, glH, dynScale }) => {
  if (!dom.gpuPerfPill) return;
  const throttleTag = dynScale < 0.96 ? ` · auto ${Math.round(dynScale * 100)}%` : '';
  dom.gpuPerfPill.textContent = `${fps} FPS · ${frameMs.toFixed(0)}ms · ${glW}×${glH}${throttleTag}`;
};

// 2D Orbit & Tidal Sandbox
const orbitSandbox = new OrbitSandbox(dom.orbitCanvas, (particle) => {
  state.activeParticle = particle;
  updateOrbitTelemetryUI(particle);
  if (particle && !particle.captured && !particle.escaped && !particle.isPhoton) {
    sonifier.maybeTickOrbitClock(particle.dtauDt, particle.r);
  }
});

// LIGO Binary Merger Visualizer
const mergerVis = new MergerVisualizer(
  dom.mergerRippleCanvas,
  dom.mergerStrainCanvas,
  dom.mergerSpecCanvas
);

// === Contextual Help Modal ===
function openHelp(topicKey) {
  const topic = HELP_TOPICS[topicKey];
  if (!topic) return;
  dom.helpModalTitle.textContent = topic.title;
  dom.helpSimpleBody.textContent = topic.simple;
  dom.helpFormulaBox.textContent = topic.formula;
  dom.helpPaperBox.textContent = topic.paper;
  dom.helpBackdrop.classList.add('open');
}

function closeHelp() {
  dom.helpBackdrop.classList.remove('open');
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('.help-btn');
  if (btn && btn.dataset.help) {
    e.stopPropagation();
    openHelp(btn.dataset.help);
  }
});
dom.btnCloseHelp.addEventListener('click', closeHelp);
dom.helpBackdrop.addEventListener('click', (e) => {
  if (e.target === dom.helpBackdrop) closeHelp();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (document.body.classList.contains('zen-mode')) {
      setZenMode(false);
    }
    closeHelp();
    dom.auditBackdrop.classList.remove('open');
    dom.unitsBackdrop.classList.remove('open');
    return;
  }
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
  if (e.code === 'Space') {
    e.preventDefault();
    dom.btnGlobalPlay.click();
  } else if ((e.key === 'r' || e.key === 'R') && state.tab === 'observatory') {
    dom.btnResetCamera.click();
  } else if ((e.key === 'f' || e.key === 'F') && state.tab === 'observatory') {
    e.preventDefault();
    setZenMode(!document.body.classList.contains('zen-mode'));
  }
});

// === Live Scientific Self-Audit Modal (Backend + 100% Client-Side Static Fallback) ===
function runClientScientificAudit() {
  const sgr = computeKerrObservables(4.297e6, 0.72, 8277, 30);
  const schw = computeKerrObservables(10, 0.0, 1000, 90);
  const ext = computeKerrObservables(10, 0.998, 1000, 90);
  const mrg = computeMergerPhysics(33.6, 32.2, 0.12, 0.08, 410);
  const emri = computeMergerPhysics(100.0, 0.1, 0.0, 0.0, 410);

  const tests = [
    {
      name: 'Radio gravitacional solar r_g,☉ (IAU 2015)',
      expected: '1476.625 m',
      actual: `${RG_SOLAR_M.toFixed(3)} m`,
      pass: Math.abs(RG_SOLAR_M - 1476.625038) < 0.01,
    },
    {
      name: 'Sombra Schwarzschild (a* = 0 · Bardeen 1973)',
      expected: '10.392 r_g (2√27)',
      actual: `${schw.shadowDiameterRg.toFixed(3)} r_g`,
      pass: Math.abs(schw.shadowDiameterRg - 2 * Math.sqrt(27)) < 0.05,
    },
    {
      name: 'ISCO Kerr Extremo (a* = 0.998 · Bardeen 1972)',
      expected: '1.237 r_g',
      actual: `${ext.rIscoPro.toFixed(3)} r_g`,
      pass: Math.abs(ext.rIscoPro - 1.237) < 0.01,
    },
    {
      name: 'Sombra Sgr A* (EHT 2022: 51.8 ± 2.3 µas)',
      expected: '51.8 ± 2.3 µas',
      actual: `${sgr.shadowDiameterUas.toFixed(1)} µas`,
      pass: sgr.shadowDiameterUas >= 49.0 && sgr.shadowDiameterUas <= 55.0,
    },
    {
      name: 'Teorema del Área de Hawking (GW250114 + q=10⁻³)',
      expected: 'A_f / (A₁+A₂) ≥ 1.00',
      actual: `${mrg.areaRatio.toFixed(2)} (GW) · ${emri.areaRatio.toFixed(4)} (q=10⁻³)`,
      pass: mrg.areaRatio >= 1.0 && emri.areaRatio >= 1.0,
    },
  ];
  return {
    constantsStandard: 'CODATA 2022 / IAU 2015 (Verificación local en navegador)',
    allPassed: tests.every((t) => t.pass),
    tests,
  };
}

function renderAuditReport(data) {
  dom.auditStandardSub.textContent = `${data.constantsStandard} · Estado global: ${data.allPassed ? 'TODAS APROBADAS' : 'REVISAR'}`;
  const rows = data.tests
    .map(
      (t) => `
      <tr>
        <td>${t.name}</td>
        <td>${t.expected}</td>
        <td>${t.actual}</td>
        <td class="${t.pass ? 'audit-pass' : 'audit-fail'}">${t.pass ? '✓ PASS' : '✕ FAIL'}</td>
      </tr>`
    )
    .join('');
  dom.auditTableWrap.innerHTML = `
    <table class="audit-table">
      <thead><tr><th>Benchmark Relativista</th><th>Paper</th><th>Calculado</th><th>Estado</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

async function openScientificAudit() {
  dom.auditBackdrop.classList.add('open');
  dom.auditTableWrap.innerHTML = '<div style="padding:12px; color:var(--text-secondary);">Ejecutando pruebas numéricas...</div>';
  try {
    const res = await fetch('/api/audit');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    renderAuditReport(data);
  } catch (_) {
    // 100% self-sufficient static hosting audit (GitHub Pages / Vercel / Cloudflare Pages)
    renderAuditReport(runClientScientificAudit());
  }
}

dom.btnOpenAudit.addEventListener('click', openScientificAudit);
dom.btnCloseAudit.addEventListener('click', () => dom.auditBackdrop.classList.remove('open'));
dom.auditBackdrop.addEventListener('click', (e) => {
  if (e.target === dom.auditBackdrop) dom.auditBackdrop.classList.remove('open');
});

// === Units & Symbols Reference Table Modal ===
dom.btnOpenUnits.addEventListener('click', () => dom.unitsBackdrop.classList.add('open'));
dom.btnCloseUnits.addEventListener('click', () => dom.unitsBackdrop.classList.remove('open'));
dom.unitsBackdrop.addEventListener('click', (e) => {
  if (e.target === dom.unitsBackdrop) dom.unitsBackdrop.classList.remove('open');
});

// === Reading Level Switch (Simple vs Technical) ===
function setReadingLevel(level) {
  state.level = level;
  document.body.classList.toggle('mode-simple', level === 'simple');
  document.body.classList.toggle('mode-tech', level === 'tech');
  dom.levelBtns.forEach((b) => b.classList.toggle('active', b.dataset.level === level));

  const isSimple = level === 'simple';
  dom.brandSub.textContent = isSimple
    ? 'Explorador visual de agujeros negros · Relatividad General'
    : 'Métrica de Kerr · Geodésicas RK4 · Beloborodov Fe Kα · LVK GWTC-4';
  dom.paramsTitle.textContent = isSimple ? 'Ajustes del Agujero Negro' : 'Parámetros de Kerr (G = c = 1)';
  dom.lblSpin.textContent = isSimple ? 'Velocidad de giro' : 'Espín a* = Jc/GM²';
  dom.lblMass.textContent = isSimple ? 'Masa (en soles)' : 'Masa M (M☉)';
  dom.lblInc.textContent = isSimple ? 'Ángulo de vista' : 'Inclinación θ₀';
  dom.metricsTitle.textContent = isSimple ? 'Datos en Vivo' : 'Observables Relativistas';
  dom.lblHorizon.textContent = isSimple ? 'Punto de no retorno' : 'Horizonte r_+';
  dom.lblIsco.textContent = isSimple ? 'Última órbita segura' : 'ISCO prógrada';
  dom.lblShadow.textContent = isSimple ? 'Tamaño de sombra' : 'Curva crítica / EHT';
  dom.lblTidal.textContent = isSimple ? 'Fuerza de marea' : 'Marea ecuatorial r_+';
  dom.lblFeChart.textContent = isSimple
    ? 'Huella de Rayos X (Cómo medimos el giro)'
    : 'Perfil Relativista Fe Kα (Beloborodov 2002)';
  dom.lblRadiiChart.textContent = isSimple
    ? 'Fronteras del Agujero Negro vs. Giro'
    : 'Radios Característicos de Kerr vs. a*';

  updateCatalogNote();
  renderExperiments();
}

dom.levelBtns.forEach((b) => b.addEventListener('click', () => setReadingLevel(b.dataset.level)));

// === Astrophysical Catalog ===
function renderCatalog() {
  dom.catalogGrid.innerHTML = '';
  for (const obj of BLACK_HOLE_CATALOG) {
    const btn = document.createElement('button');
    btn.className = `catalog-btn ${obj.id === state.catalogId ? 'active' : ''}`;
    btn.dataset.id = obj.id;
    btn.innerHTML = `
      <span class="catalog-name">${obj.name}</span>
      <span class="catalog-meta">${fmtSolarMass(obj.massSolar)} · a*=${obj.spin}</span>
    `;
    btn.addEventListener('click', () => selectCatalogObject(obj.id));
    dom.catalogGrid.appendChild(btn);
  }
}

function updateCatalogNote() {
  const obj = BLACK_HOLE_CATALOG.find((c) => c.id === state.catalogId);
  if (!obj) return;
  const text = state.level === 'simple' ? obj.simpleDesc : `${obj.subtitle} · ${obj.distanceLabel}. ${obj.notes}`;
  const skyLine = obj.skyCoordsLabel
    ? `<span class="paper-cite" style="color:var(--accent-cyan); margin-top:4px;">${obj.skyCoordsLabel}</span>`
    : '';
  dom.catalogNote.innerHTML = `${text}${skyLine}<span class="paper-cite">Ref: ${obj.paperRef}</span>`;
}

function selectCatalogObject(id) {
  const obj = BLACK_HOLE_CATALOG.find((c) => c.id === id);
  if (!obj) return;
  state.catalogId = obj.id;
  state.massSolar = obj.massSolar;
  state.spin = obj.spin;
  state.distancePc = obj.distancePc;
  state.inclinationDeg = obj.inclinationDeg;
  state.diskType = obj.diskType !== undefined ? obj.diskType : 0;
  state.showJets = !!obj.defaultJets;

  dom.spinSlider.value = state.spin;
  dom.massSlider.value = Math.log10(state.massSolar).toFixed(2);
  dom.incSlider.value = state.inclinationDeg;
  dom.chkJets.checked = state.showJets;

  dom.catalogTypeBadge.textContent = obj.type;
  dom.ehtRefBadge.textContent = `EHT: ${obj.ehtObservedUas}`;
  updateCatalogNote();

  Array.from(dom.catalogGrid.children).forEach((el) => {
    el.classList.toggle('active', el.dataset.id === obj.id);
  });

  if (!state.plunging) {
    glRenderer.updateState({ resetYaw: 0.28 });
  }
  recomputePhysics(true);
}

// === Core Physics Recomputation ===
let chartThrottle = null;
function recomputePhysics(syncCamera = true) {
  const obs = computeKerrObservables(state.massSolar, state.spin, state.distancePc, state.inclinationDeg);
  state.observables = obs;

  dom.spinValue.textContent = state.spin.toFixed(3);
  dom.massValue.textContent = fmtSolarMass(state.massSolar);
  dom.incValue.textContent = `${Math.round(state.inclinationDeg)}°`;

  dom.valRPlus.textContent = `${obs.rPlus.toFixed(3)} r_g`;
  dom.valRPlusKm.textContent = fmtDistanceMeters(obs.rPlusMeters);

  dom.valIsco.textContent = `${obs.rIscoPro.toFixed(3)} r_g`;
  dom.valIscoPeriod.textContent = `1 vuelta = ${fmtTimeSeconds(obs.iscoPeriodSec)}`;

  dom.valRPh.textContent = `${obs.rPhPro.toFixed(3)} r_g`;
  dom.valErg.textContent = `Ergosfera: 2.00 r_g`;

  dom.valEff.textContent = `${(obs.efficiency * 100).toFixed(1)} %`;
  dom.valOmegaH.textContent = `Ω_H = ${obs.omegaH.toFixed(3)} c/r_g`;

  dom.valShadowUas.textContent =
    obs.shadowDiameterUas >= 0.01 ? `${obs.shadowDiameterUas.toFixed(1)} µas` : `${fmtSci(obs.shadowDiameterUas, 1)} µas`;
  dom.valShadowRg.textContent = `${obs.shadowDiameterRg.toFixed(2)}×${obs.shadowHeightRg.toFixed(2)} r_g`;

  dom.valTidal.textContent = `${fmtSci(obs.tidalAtHorizonG, 1)} g`;
  dom.valTidalHint.textContent =
    obs.tidalAtHorizonG > 100
      ? 'Espaguetización instantánea'
      : obs.tidalAtHorizonG > 1
        ? 'Tirón fuerte al cruzar'
        : 'Imperceptible al cruzar';

  dom.valHawking.textContent = `${fmtSci(obs.tHawkingK, 1)} K`;
  dom.valEvap.textContent = `Evap: ${fmtSci(obs.tEvapYears, 1)} años`;
  dom.valFallTime.textContent = fmtTimeSeconds(obs.fallTimeToSingularitySec);

  const catObj = BLACK_HOLE_CATALOG.find((c) => c.id === state.catalogId);
  const objectName = catObj ? catObj.name : 'Agujero Negro Personalizado';
  if (dom.zenObjectName) dom.zenObjectName.textContent = objectName;
  const skyRaHours = catObj && catObj.skyRaHours !== undefined ? catObj.skyRaHours : 17.7611;
  const skyDecDeg = catObj && catObj.skyDecDeg !== undefined ? catObj.skyDecDeg : -29.0078;
  const skyRefIncDeg = catObj ? catObj.inclinationDeg : 68;

  const glPayload = {
    spin: state.spin,
    mode: state.mode,
    diskType: state.diskType,
    ehtBlur: state.ehtBlur,
    ehtPolMode: state.ehtPolMode,
    showOverlays: state.showOverlays,
    dopplerOn: state.dopplerOn,
    showStars: state.showStars,
    showConstellations: state.showConstellations,
    showJets: state.showJets,
    volumetric: state.volumetric,
    quality: state.quality,
    playing: state.playing,
    observables: obs,
    objectName,
    skyRaHours,
    skyDecDeg,
    skyRefIncDeg,
    skyRefYaw: 0.28,
  };
  if (syncCamera && !state.plunging) {
    glPayload.inclinationDeg = state.inclinationDeg;
    glPayload.dist = state.dist;
  }
  glRenderer.updateState(glPayload);
  orbitSandbox.setPhysics(state.spin, obs);

  if (state.audioOn && state.tab === 'observatory' && !state.plunging) {
    sonifier.updateDrone({ spin: state.spin, plungeBeta: 0, insideHorizon: false });
  }

  if (state.tab === 'observatory') {
    if (!chartThrottle) {
      chartThrottle = requestAnimationFrame(() => {
        chartThrottle = null;
        drawFeKAlphaChart(dom.feSpectrumCanvas, state.spin, state.inclinationDeg);
        drawKerrRadiiChart(dom.kerrRadiiCanvas, state.spin);
      });
    }
  } else if (state.tab === 'orbits') {
    drawEffectivePotential(dom.potentialCanvas, state.activeParticle, state.spin, obs);
  }
}

// === Multi-Trajectory Relativistic Plunge & Slingshot + Free 360° Head-Look ===
function setActivePlungeCamBtn(camPreset) {
  dom.plungeCamBtns.forEach((b) => b.classList.toggle('active', b.dataset.cam === camPreset));
}

function setPlungeActive(active) {
  state.plunging = active;
  dom.btnPlungeToggle.classList.toggle('active', active);
  dom.btnPlungeToggle.textContent = active ? '⏹ Salir de la caída' : '🚀 Caída NASA 360°';
  if (dom.btnZenPlunge) {
    dom.btnZenPlunge.classList.toggle('active', active);
    dom.btnZenPlunge.textContent = active ? '⏹ Salir caída' : '🚀 Caída 360°';
  }
  dom.plungeControlBar.classList.toggle('open', active);
  if (active) {
    if (state.mode === 2) setObservationalMode(0);
    setActivePlungeCamBtn('front');
    glRenderer.startPlunge(state.plungeTrajectory);
    if (state.audioOn) sonifier.startDrone();
  } else {
    glRenderer.stopPlunge();
    recomputePhysics(true);
  }
}

// === Immersive Full-Viewport Cosmos Mode (Key F / ⛶ Inmersivo) ===
function setZenMode(active) {
  document.body.classList.toggle('zen-mode', active);
  if (dom.btnZenMode) dom.btnZenMode.classList.toggle('active', active);
  requestAnimationFrame(() => glRenderer.resize());
}

dom.btnZenMode.addEventListener('click', () => setZenMode(!document.body.classList.contains('zen-mode')));
dom.btnZenExit.addEventListener('click', () => setZenMode(false));
dom.btnZenPlunge.addEventListener('click', () => setPlungeActive(!state.plunging));

dom.btnPlungeToggle.addEventListener('click', () => setPlungeActive(!state.plunging));

dom.plungeTrajectorySelect.addEventListener('change', () => {
  state.plungeTrajectory = dom.plungeTrajectorySelect.value;
  if (state.plungeTrajectory === 'polar' && !state.showJets) {
    state.showJets = true;
    dom.chkJets.checked = true;
    recomputePhysics(false);
  }
  glRenderer.setPlungeTrajectory(state.plungeTrajectory);
});

dom.btnRestartPlunge.addEventListener('click', () => {
  glRenderer.restartPlunge();
});

dom.plungeCamBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const cam = btn.dataset.cam;
    setActivePlungeCamBtn(cam);
    glRenderer.setPlungeCameraPreset(cam);
  });
});

dom.gpuQualitySelect.addEventListener('change', () => {
  userManuallyPickedQuality = true;
  state.quality = dom.gpuQualitySelect.value;
  if ((state.quality === 'lite' || state.quality === 'eco') && state.volumetric) {
    state.volumetric = false;
    dom.chkVolumetric.checked = false;
  }
  recomputePhysics(false);
});
dom.chkVolumetric.addEventListener('change', () => {
  state.volumetric = dom.chkVolumetric.checked;
  recomputePhysics(false);
});
dom.chkJets.addEventListener('change', () => {
  state.showJets = dom.chkJets.checked;
  recomputePhysics(false);
});

// === Studio 4K (Hybrid Python + C11 FP64 + FFmpeg) ===
let studioPollTimer = null;
let detectedCpuCores = 8;

async function refreshStudioSystem() {
  try {
    const res = await fetch('/api/system');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const info = await res.json();
    detectedCpuCores = info.threads || 8;
    dom.studioBackendBadge.textContent = `${info.threads} hilos · ${info.compiler || 'sin C'}`;
    dom.studioHardwareInfo.innerHTML =
      `<strong>${info.cpu}</strong> (${info.os} · ${info.threads} hilos)<br/>` +
      `Compilador C11: <strong>${info.compiler || 'No detectado'}</strong> · ` +
      `FFmpeg: <strong>${info.ffmpeg ? 'Listo' : 'No detectado'}</strong> · ` +
      `Python ${info.python}`;
    renderStudioFileList(info.recentRenders || []);
    dom.btnStartRender.disabled = false;
    if (info.recentRenders && info.recentRenders.length > 0 && !dom.studioPreviewBox.querySelector('img,video')) {
      showStudioMedia(`/renders/${info.recentRenders[0]}`, info.recentRenders[0]);
    }
  } catch (_) {
    dom.studioBackendBadge.textContent = 'Web GPU · C11 local opcional';
    dom.btnStartRender.disabled = true;
    dom.btnStartRender.title = 'Requiere ejecutar python3 engine/server.py en local';
    dom.studioHardwareInfo.innerHTML =
      '<strong>Modo Web Activo:</strong> Usa <strong>📸 Capturar PNG (GPU)</strong> para exportar al instante desde el navegador. ' +
      'Para videos MP4 4K / 360° VR en doble precisión (C11 FP64 + FFmpeg), clona el repo y ejecuta <code>python3 engine/server.py</code> en local.';
  }
}

function showStudioMedia(url, filename) {
  const isVideo = filename.endsWith('.mp4');
  dom.studioPreviewBox.innerHTML = isVideo
    ? `<video src="${url}" controls autoplay loop muted playsinline></video>`
    : `<img src="${url}" alt="${filename}" />`;
  dom.studioDownloadLink.href = url;
  dom.studioDownloadLink.download = filename;
  dom.studioDownloadLink.style.display = 'inline-flex';
}

function renderStudioFileList(files) {
  if (!files || files.length === 0) {
    dom.studioRenderList.innerHTML = '<span style="font-size:11.5px; color:var(--text-muted);">Aún no hay renders generados.</span>';
    return;
  }
  dom.studioRenderList.innerHTML = '';
  for (const f of files) {
    const row = document.createElement('div');
    row.className = 'render-item';
    row.innerHTML = `<span>${f}</span><a href="/renders/${f}" target="_blank">Abrir / Descargar</a>`;
    row.addEventListener('click', (e) => {
      if (e.target.tagName !== 'A') showStudioMedia(`/renders/${f}`, f);
    });
    dom.studioRenderList.appendChild(row);
  }
}

const STUDIO_PRESETS = {
  still720: { res: '1280x720', mode: 'orbit', frames: 1, msaa: 1, jets: true },
  still4k: { res: '3840x2160', mode: 'orbit', frames: 1, msaa: 2, jets: true },
  plungehd: { res: '1280x720', mode: 'plunge', frames: 48, msaa: 1, jets: false },
  plunge360: { res: '1600x800', mode: 'plunge360', frames: 48, msaa: 1, jets: false },
};

dom.studioPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const p = STUDIO_PRESETS[btn.dataset.spreset];
    if (!p) return;
    dom.studioPresetBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    dom.studioRes.value = p.res;
    dom.studioMode.value = p.mode;
    dom.studioFrames.value = p.frames;
    dom.studioFramesVal.textContent = String(p.frames);
    dom.studioMsaa.value = String(p.msaa);
    dom.studioJets.checked = p.jets;
  });
});

dom.studioFrames.addEventListener('input', () => {
  dom.studioFramesVal.textContent = dom.studioFrames.value;
});

async function pollRenderStatus() {
  try {
    const res = await fetch('/api/render/status');
    const st = await res.json();
    const pct = Math.round((st.progress || 0) * 100);
    dom.studioProgressPct.textContent = `${pct}%`;
    dom.studioProgressFill.style.width = `${pct}%`;
    dom.studioStatusMsg.textContent = st.message || st.status;

    if (st.status === 'done') {
      clearInterval(studioPollTimer);
      studioPollTimer = null;
      dom.btnStartRender.disabled = false;
      dom.btnCancelRender.style.display = 'none';
      if (st.output_url && st.output_file) {
        showStudioMedia(st.output_url, st.output_file);
      }
      refreshStudioSystem();
    } else if (st.status === 'error' || st.status === 'cancelled') {
      clearInterval(studioPollTimer);
      studioPollTimer = null;
      dom.btnStartRender.disabled = false;
      dom.btnCancelRender.style.display = 'none';
    }
  } catch (_) {}
}

dom.btnCancelRender.addEventListener('click', async () => {
  try {
    await fetch('/api/render/cancel', { method: 'POST' });
    dom.studioStatusMsg.textContent = 'Cancelando render...';
  } catch (_) {}
});

dom.btnCaptureGpuPng.addEventListener('click', () => {
  const dataUrl = glRenderer.captureSnapshotDataUrl();
  if (!dataUrl) return;
  const slug = (state.catalogId || 'custom').replace(/[^a-z0-9_-]/gi, '');
  const fname = `horizonte-lab-${slug}-a${state.spin.toFixed(3)}.png`;
  showStudioMedia(dataUrl, fname);
  dom.studioProgressPct.textContent = '100%';
  dom.studioProgressFill.style.width = '100%';
  dom.studioStatusMsg.textContent = `Captura GPU WebGL2 lista (${fname}). Pulsa "Descargar archivo" para guardarla.`;
});

dom.btnStartRender.addEventListener('click', async () => {
  const [wStr, hStr] = dom.studioRes.value.split('x');
  const cpuFrac = parseFloat(dom.studioCpuCap.value) || 0.75;
  const threads = Math.max(1, Math.round(detectedCpuCores * cpuFrac));
  const payload = {
    width: Number(wStr),
    height: Number(hStr),
    mode: dom.studioMode.value,
    frames: Number(dom.studioFrames.value),
    fps: 24,
    msaa: Number(dom.studioMsaa.value),
    threads,
    spin: state.spin,
    inc: state.inclinationDeg,
    dist: Math.min(35, Math.max(12, state.dist)),
    fov: 58,
    jets: dom.studioJets.checked,
  };
  dom.btnStartRender.disabled = true;
  dom.btnCancelRender.style.display = 'inline-flex';
  dom.studioProgressFill.style.width = '4%';
  dom.studioStatusMsg.textContent = `Lanzando motor nativo C11 FP64 (${threads} hilos)...`;
  try {
    const res = await fetch('/api/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json();
      dom.studioStatusMsg.textContent = err.error || 'Error iniciando render';
      dom.btnStartRender.disabled = false;
      dom.btnCancelRender.style.display = 'none';
      return;
    }
    if (studioPollTimer) clearInterval(studioPollTimer);
    studioPollTimer = setInterval(pollRenderStatus, 500);
  } catch (e) {
    dom.studioStatusMsg.textContent = 'Servidor Python (engine/server.py) no conectado.';
    dom.btnStartRender.disabled = false;
    dom.btnCancelRender.style.display = 'none';
  }
});

// === Orbit Telemetry ===
function updateOrbitTelemetryUI(p) {
  const obs = state.observables;
  if (state.tab === 'orbits') {
    drawEffectivePotential(dom.potentialCanvas, p, state.spin, obs);
  }
  if (!p || !obs) {
    dom.probeStatus.textContent = 'Sin sonda';
    dom.probeStatus.classList.remove('captured');
    return;
  }

  if (p.captured) {
    dom.probeStatus.textContent = 'Capturada en r_+';
    dom.probeStatus.classList.add('captured');
  } else if (p.escaped) {
    dom.probeStatus.textContent = 'Escapó al infinito';
    dom.probeStatus.classList.remove('captured');
  } else {
    dom.probeStatus.textContent = p.label || (p.isPhoton ? 'Fotón activo' : 'En órbita');
    dom.probeStatus.classList.remove('captured');
  }

  const tg = obs.tgSeconds;
  if (p.isPhoton) {
    dom.clockTau.textContent = '0.00 (luz)';
    dom.clockTauReal.textContent = 'Para la luz el tiempo no pasa';
  } else {
    dom.clockTau.textContent = `${p.tau.toFixed(1)} t_g`;
    dom.clockTauReal.textContent = fmtTimeSeconds(p.tau * tg);
  }
  dom.clockT.textContent = `${p.t.toFixed(1)} t_g`;
  dom.clockTReal.textContent = fmtTimeSeconds(p.t * tg);

  const rate = p.isPhoton ? 0 : p.dtauDt;
  dom.clockRateVal.textContent = p.isPhoton ? '0.000× (fotón)' : `${rate.toFixed(3)}×`;
  dom.clockRateBar.style.width = `${Math.max(0, Math.min(100, rate * 100))}%`;
  dom.probeCoords.textContent = `r = ${p.r.toFixed(2)} r_g · E = ${p.E.toFixed(3)} · L = ${p.L.toFixed(2)}`;
}

// === LIGO Binary Merger Lab ===
function renderLigoPresets() {
  dom.ligoPresetsBar.innerHTML = '';
  for (const ev of LIGO_EVENTS) {
    const btn = document.createElement('button');
    btn.className = `btn btn-sm ${ev.id === state.ligoEventId ? 'active' : ''}`;
    btn.dataset.ligo = ev.id;
    btn.textContent = ev.id.toUpperCase();
    btn.title = ev.name;
    btn.addEventListener('click', () => selectLigoEvent(ev.id));
    dom.ligoPresetsBar.appendChild(btn);
  }
}

function selectLigoEvent(eventId) {
  const ev = LIGO_EVENTS.find((e) => e.id === eventId);
  if (!ev) return;
  state.ligoEventId = ev.id;
  state.m1 = ev.m1;
  state.m2 = ev.m2;
  state.chi1 = ev.chi1;
  state.chi2 = ev.chi2;
  state.mergerDistMpc = ev.distanceMpc;

  dom.m1Slider.value = state.m1;
  dom.m2Slider.value = state.m2;
  dom.chiSlider.value = ((state.chi1 + state.chi2) * 0.5).toFixed(2);
  dom.mergerEventTitle.textContent = ev.name;
  dom.mergerSnrBadge.textContent = `SNR ${ev.snr}`;
  dom.mergerDesc.innerHTML = `${ev.simpleDesc}<span class="paper-cite">${ev.date} · ${ev.paperRef}</span>`;

  Array.from(dom.ligoPresetsBar.children).forEach((b) => {
    b.classList.toggle('active', b.dataset.ligo === ev.id);
  });

  recomputeMerger(true);
}

function recomputeMerger(restartAnim = false) {
  dom.m1Val.textContent = `${state.m1.toFixed(1)} M☉`;
  dom.m2Val.textContent = `${state.m2.toFixed(1)} M☉`;
  dom.chiSliderVal.textContent = `${((state.chi1 + state.chi2) * 0.5).toFixed(2)}`;

  const phys = computeMergerPhysics(state.m1, state.m2, state.chi1, state.chi2, state.mergerDistMpc);
  const wf = generateMergerWaveform(phys, 900);
  state.mergerPhys = phys;
  state.mergerWave = wf;

  dom.valMFinal.textContent = `${phys.mFinal.toFixed(1)} M☉`;
  dom.valAFinal.textContent = `Espín final a_f = ${phys.aFinal.toFixed(3)}`;
  dom.valERad.textContent = `${phys.deltaMassSolar.toFixed(2)} M☉ c²`;
  dom.valChirpMass.textContent = `Masa chirp = ${phys.chirpMass.toFixed(1)} M☉`;
  dom.valFQnm.textContent = `${phys.fQnmHz.toFixed(0)} Hz`;
  dom.valTauQnm.textContent = `Amortiguación τ = ${(phys.tauQnmSec * 1000).toFixed(1)} ms`;
  dom.valAreaRatio.textContent = `${(phys.areaRatio * 100).toFixed(0)} %`;
  dom.hawkingProofText.innerHTML = `✓ <strong>Teorema del Área de Hawking (1971):</strong> El horizonte final creció un <strong>+${((phys.areaRatio - 1) * 100).toFixed(0)}%</strong> respecto a la suma inicial (A_f / (A₁+A₂) = ${phys.areaRatio.toFixed(2)} ≥ 1).`;

  mergerVis.setData(phys, wf, restartAnim);
}

function markCustomMerger() {
  state.ligoEventId = 'custom';
  Array.from(dom.ligoPresetsBar.children).forEach((b) => b.classList.remove('active'));
  dom.mergerEventTitle.textContent = 'Fusión binaria personalizada';
  dom.mergerSnrBadge.textContent = 'Simulación NR';
  dom.mergerDesc.innerHTML =
    `Simulación personalizada de Relatividad Numérica con m₁=${state.m1.toFixed(1)} M☉, m₂=${state.m2.toFixed(1)} M☉ y espines iniciales alineados χ=${((state.chi1 + state.chi2) * 0.5).toFixed(2)}.` +
    `<span class="paper-cite">Modelos: Rezzolla et al. (2008), Barausse et al. (2012), Berti et al. (2006)</span>`;
}

dom.m1Slider.addEventListener('input', () => {
  state.m1 = parseFloat(dom.m1Slider.value);
  markCustomMerger();
  recomputeMerger(false);
});

dom.m2Slider.addEventListener('input', () => {
  state.m2 = parseFloat(dom.m2Slider.value);
  markCustomMerger();
  recomputeMerger(false);
});

dom.chiSlider.addEventListener('input', () => {
  const c = parseFloat(dom.chiSlider.value);
  state.chi1 = c;
  state.chi2 = c;
  markCustomMerger();
  recomputeMerger(false);
});

dom.btnPlayChirp.addEventListener('click', () => {
  if (!state.mergerWave || !state.mergerPhys) return;
  const playDur = 2.4;
  mergerVis.restart(playDur);
  sonifier.playMergerChirp(state.mergerWave, state.mergerPhys, playDur);
});

dom.btnReplayMerger.addEventListener('click', () => {
  mergerVis.restart(2.6);
});

// === Tab Switching ===
function setTab(tabId) {
  state.tab = tabId;
  dom.navTabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
  Object.entries(dom.views).forEach(([id, el]) => {
    el.classList.toggle('active', id === tabId);
  });

  glRenderer.stop();
  orbitSandbox.stop();
  mergerVis.stop();
  sonifier.stopDrone();

  if (tabId === 'observatory') {
    glRenderer.resize();
    glRenderer.start();
    if (state.audioOn) sonifier.startDrone();
    requestAnimationFrame(() => {
      drawFeKAlphaChart(dom.feSpectrumCanvas, state.spin, state.inclinationDeg);
      drawKerrRadiiChart(dom.kerrRadiiCanvas, state.spin);
    });
  } else if (tabId === 'orbits') {
    orbitSandbox.resize();
    if (orbitSandbox.particles.length === 0) {
      orbitSandbox.loadPreset('precession');
    }
    orbitSandbox.start();
    requestAnimationFrame(() => {
      drawEffectivePotential(dom.potentialCanvas, state.activeParticle, state.spin, state.observables);
    });
  } else if (tabId === 'mergers') {
    if (!state.mergerPhys) selectLigoEvent(state.ligoEventId);
    mergerVis.start();
  } else if (tabId === 'studio') {
    refreshStudioSystem();
  }
}

function setObservationalMode(modeIdx) {
  state.mode = modeIdx;
  dom.modeBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.mode) === modeIdx));
  dom.ehtBlurWrap.classList.toggle('visible', modeIdx === 2);
  recomputePhysics(false);
}

// === Guided Experiments ===
function renderExperiments() {
  dom.experimentsGrid.innerHTML = '';
  for (const exp of GUIDED_EXPERIMENTS) {
    const bodyText = state.level === 'simple' ? exp.simpleSummary : exp.summary;
    const card = document.createElement('article');
    card.className = 'exp-card';
    card.innerHTML = `
      <div class="exp-header">
        <h3 class="exp-title">${exp.title}</h3>
        <span class="badge">${exp.tag}</span>
      </div>
      <div class="exp-equation">${exp.equation}</div>
      <p class="exp-text">${bodyText}</p>
      <p class="exp-watch"><strong>Qué observar:</strong> ${exp.whatToWatch}</p>
      <div class="exp-footer">
        <span class="paper-cite" style="margin:0;">${exp.paper}</span>
        <button class="btn btn-sm btn-primary" data-exp="${exp.id}">Probar →</button>
      </div>
    `;
    card.querySelector('button').addEventListener('click', () => applyExperiment(exp));
    dom.experimentsGrid.appendChild(card);
  }
}

function applyExperiment(exp) {
  const cfg = exp.apply;
  if (cfg.catalogId) selectCatalogObject(cfg.catalogId);
  if (cfg.spin !== undefined) {
    state.spin = cfg.spin;
    dom.spinSlider.value = cfg.spin;
  }
  if (cfg.inclinationDeg !== undefined) {
    state.inclinationDeg = cfg.inclinationDeg;
    dom.incSlider.value = cfg.inclinationDeg;
  }
  if (cfg.dist !== undefined) state.dist = cfg.dist;
  if (cfg.ehtBlur !== undefined) {
    state.ehtBlur = cfg.ehtBlur;
    dom.ehtBlurSlider.value = cfg.ehtBlur;
  }
  if (cfg.showOverlays !== undefined) {
    state.showOverlays = cfg.showOverlays;
    dom.chkOverlays.checked = cfg.showOverlays;
  }
  if (cfg.dopplerOn !== undefined) {
    state.dopplerOn = cfg.dopplerOn;
    dom.chkDoppler.checked = cfg.dopplerOn;
  }
  if (cfg.mode !== undefined) setObservationalMode(cfg.mode);

  recomputePhysics(true);
  if (cfg.tab) setTab(cfg.tab);

  if (cfg.plunge !== undefined) {
    setPlungeActive(cfg.plunge);
  } else if (state.plunging) {
    setPlungeActive(false);
  }

  if (cfg.orbitPreset) {
    dom.orbitPresetBtns.forEach((b) => b.classList.toggle('active', b.dataset.preset === cfg.orbitPreset));
    orbitSandbox.setPhysics(state.spin, state.observables);
    orbitSandbox.loadPreset(cfg.orbitPreset);
  }

  if (cfg.ligoEventId) {
    selectLigoEvent(cfg.ligoEventId);
    mergerVis.restart(2.5);
  }
}

// === Global Event Listeners ===
dom.navTabs.forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tab)));

function markCustomCatalogParams() {
  if (state.catalogId === 'custom') return;
  state.catalogId = 'custom';
  Array.from(dom.catalogGrid.children).forEach((el) => el.classList.remove('active'));
  dom.catalogTypeBadge.textContent = 'Personalizado';
  dom.ehtRefBadge.textContent = 'Modelo libre';
  dom.catalogNote.innerHTML =
    'Parámetros ajustados manualmente sobre la métrica exacta de Kerr. Selecciona cualquier objeto del catálogo arriba para restaurar sus mediciones reales.' +
    '<span class="paper-cite">Métrica exacta de Kerr (1963) · Bardeen (1972/1973)</span>';
}

dom.spinSlider.addEventListener('input', () => {
  state.spin = parseFloat(dom.spinSlider.value);
  markCustomCatalogParams();
  recomputePhysics(false);
});
dom.massSlider.addEventListener('input', () => {
  state.massSolar = Math.pow(10, parseFloat(dom.massSlider.value));
  markCustomCatalogParams();
  recomputePhysics(false);
});
dom.incSlider.addEventListener('input', () => {
  state.inclinationDeg = parseFloat(dom.incSlider.value);
  recomputePhysics(true);
});

dom.modeBtns.forEach((btn) => btn.addEventListener('click', () => setObservationalMode(Number(btn.dataset.mode))));
dom.ehtBlurSlider.addEventListener('input', () => {
  state.ehtBlur = parseFloat(dom.ehtBlurSlider.value);
  recomputePhysics(false);
});
dom.ehtPolSelect.addEventListener('change', () => {
  state.ehtPolMode = dom.ehtPolSelect.value;
  recomputePhysics(false);
});

dom.btnResetCamera.addEventListener('click', () => {
  if (state.plunging) setPlungeActive(false);
  const obj = BLACK_HOLE_CATALOG.find((c) => c.id === state.catalogId);
  state.inclinationDeg = obj ? obj.inclinationDeg : 68;
  state.dist = 24.0;
  dom.incSlider.value = state.inclinationDeg;
  recomputePhysics(true);
});

dom.chkOverlays.addEventListener('change', () => {
  state.showOverlays = dom.chkOverlays.checked;
  recomputePhysics(false);
});
dom.chkDoppler.addEventListener('change', () => {
  state.dopplerOn = dom.chkDoppler.checked;
  recomputePhysics(false);
});
dom.chkStars.addEventListener('change', () => {
  state.showStars = dom.chkStars.checked;
  recomputePhysics(false);
});
dom.chkConstellations.addEventListener('change', () => {
  state.showConstellations = dom.chkConstellations.checked;
  recomputePhysics(false);
});

// Interactive spin scrubbing on Kerr Radii diagram
let scrubbingRadii = false;
function scrubSpinFromRadiiCanvas(e) {
  const rect = dom.kerrRadiiCanvas.getBoundingClientRect();
  const frac = Math.max(0, Math.min(1, (e.clientX - rect.left - 38) / Math.max(1, rect.width - 52)));
  state.spin = Math.round(frac * 0.998 * 500) / 500;
  dom.spinSlider.value = state.spin;
  recomputePhysics(false);
}
dom.kerrRadiiCanvas.addEventListener('pointerdown', (e) => {
  scrubbingRadii = true;
  dom.kerrRadiiCanvas.setPointerCapture(e.pointerId);
  scrubSpinFromRadiiCanvas(e);
});
dom.kerrRadiiCanvas.addEventListener('pointermove', (e) => {
  if (scrubbingRadii) scrubSpinFromRadiiCanvas(e);
});
dom.kerrRadiiCanvas.addEventListener('pointerup', () => {
  scrubbingRadii = false;
});

// Orbit sandbox controls
dom.orbitPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    dom.orbitPresetBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    orbitSandbox.loadPreset(btn.dataset.preset);
  });
});
dom.btnLaunchMassive.addEventListener('click', () => {
  orbitSandbox.setLaunchType('massive');
  dom.btnLaunchMassive.classList.add('active');
  dom.btnLaunchPhoton.classList.remove('active');
});
dom.btnLaunchPhoton.addEventListener('click', () => {
  orbitSandbox.setLaunchType('photon');
  dom.btnLaunchPhoton.classList.add('active');
  dom.btnLaunchMassive.classList.remove('active');
});
dom.btnClearOrbits.addEventListener('click', () => orbitSandbox.clear());

// Audio Sonification Toggle
dom.btnAudioToggle.addEventListener('click', () => {
  state.audioOn = !state.audioOn;
  const ok = sonifier.setEnabled(state.audioOn);
  state.audioOn = ok;
  dom.btnAudioToggle.textContent = state.audioOn ? '🔊 Audio' : '🔇 Audio';
  dom.btnAudioToggle.classList.toggle('btn-emerald', state.audioOn);
  if (state.audioOn && state.tab === 'observatory') {
    sonifier.startDrone();
    sonifier.updateDrone({ spin: state.spin, plungeBeta: state.plunging ? glRenderer.state.plungeBeta : 0 });
  }
});

// Global Play / Pause
dom.btnGlobalPlay.addEventListener('click', () => {
  state.playing = !state.playing;
  dom.btnGlobalPlay.textContent = state.playing ? 'Pausar' : 'Reanudar';
  glRenderer.updateState({ playing: state.playing });
  orbitSandbox.setPlaying(state.playing);
  mergerVis.setPlaying(state.playing);
});

// Export Telemetry & Fe K-alpha Spectrum JSON
dom.btnExportJson.addEventListener('click', () => {
  const obs = state.observables;
  const spectrum = computeFeKAlphaSpectrum(state.spin, state.inclinationDeg, 96);
  const payload = {
    tool: 'Horizonte Lab — Relativistic Astrophysics Workbench (Peer-Reviewed Edition)',
    timestamp: new Date().toISOString(),
    parameters: {
      catalogId: state.catalogId,
      massSolar: state.massSolar,
      spinAStar: state.spin,
      inclinationDeg: state.inclinationDeg,
      distancePc: state.distancePc,
    },
    observables: {
      rPlusRg: obs.rPlus,
      rPlusMeters: obs.rPlusMeters,
      rIscoProRg: obs.rIscoPro,
      rPhProRg: obs.rPhPro,
      radiativeEfficiency: obs.efficiency,
      hawkingTempK: obs.tHawkingK,
      hawkingEvapYears: obs.tEvapYears,
      shadowWidthRg: obs.shadowDiameterRg,
      shadowHeightRg: obs.shadowHeightRg,
      shadowDiameterUas: obs.shadowDiameterUas,
      ehtRingEstUas: obs.ehtRingEstUas,
      tidalAtHorizonG: obs.tidalAtHorizonG,
    },
    feKAlphaSpectrumBeloborodov2002: {
      restEnergyKeV: spectrum.eRest,
      energiesKeV: Array.from(spectrum.energies).map((v) => Number(v.toFixed(4))),
      normalizedFlux: Array.from(spectrum.flux).map((v) => Number(v.toFixed(5))),
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `horizonte-${state.catalogId}-a${state.spin.toFixed(3)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

window.addEventListener('resize', () => {
  if (!userManuallyPickedQuality && window.innerWidth <= 820 && state.quality !== 'lite') {
    state.quality = 'lite';
    state.volumetric = false;
    dom.gpuQualitySelect.value = 'lite';
    dom.chkVolumetric.checked = false;
    recomputePhysics(false);
  }
  if (state.tab === 'observatory') {
    drawFeKAlphaChart(dom.feSpectrumCanvas, state.spin, state.inclinationDeg);
    drawKerrRadiiChart(dom.kerrRadiiCanvas, state.spin);
  } else if (state.tab === 'orbits') {
    drawEffectivePotential(dom.potentialCanvas, state.activeParticle, state.spin, state.observables);
  }
});

// Boot
dom.gpuQualitySelect.value = state.quality;
dom.chkVolumetric.checked = state.volumetric;
dom.chkConstellations.checked = state.showConstellations;
renderCatalog();
renderLigoPresets();
setReadingLevel('simple');
selectCatalogObject('sgra');
selectLigoEvent('gw250114');
glRenderer.start();
