import { computeKerrObservables, computeFeKAlphaSpectrum } from '../physics/kerr.js';
import { effectivePotential } from '../physics/geodesics.js';

function prepCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(220, Math.floor(rect.width));
  const h = Math.max(130, Math.floor(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/**
 * 1) Effective Potential V_eff(r) with live rolling particle marker & E^2 level
 */
export function drawEffectivePotential(canvas, particle, spin, observables) {
  const { ctx, w, h } = prepCanvas(canvas);
  ctx.fillStyle = '#080d1a';
  ctx.fillRect(0, 0, w, h);

  const pad = { l: 42, r: 14, t: 22, b: 28 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const isPhoton = particle ? particle.isPhoton : false;
  const L = particle ? particle.L : 3.95;
  const E = particle ? particle.E : 0.965;
  const rPlus = observables ? observables.rPlus : 2.0;
  const rMin = rPlus * 1.02;
  const rMax = 24.0;

  // Sample V_eff(r)
  const samples = [];
  let vMin = Infinity;
  let vMax = -Infinity;
  const N = 160;

  for (let i = 0; i <= N; i++) {
    const r = rMin + (i / N) * (rMax - rMin);
    const v = effectivePotential(r, L, E, spin, isPhoton);
    samples.push({ r, v });
    if (r > rPlus * 1.15) {
      if (v < vMin) vMin = v;
      if (v > vMax) vMax = v;
    }
  }

  const e2 = E * E;
  let yMin, yMax;
  if (isPhoton) {
    yMin = 0;
    yMax = Math.max(e2 * 1.35, Math.min(vMax * 1.2, 3.0), 0.25);
  } else {
    yMin = Math.min(0.72, vMin - 0.05, e2 - 0.06);
    yMax = Math.max(1.06, Math.min(vMax + 0.05, 1.45), e2 + 0.06);
  }

  const toX = (r) => pad.l + ((r - rMin) / (rMax - rMin)) * pw;
  const toY = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

  // Subtle grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';

  for (let r = 5; r <= 20; r += 5) {
    const x = toX(r);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    ctx.fillText(`${r}`, x - 6, h - 8);
  }
  ctx.fillText('r / r_g', w - 44, h - 8);

  // Horizon vertical marker
  const hx = toX(rPlus * 1.03);
  ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
  ctx.fillRect(pad.l, pad.t, Math.max(2, hx - pad.l), ph);

  // ISCO vertical reference
  if (observables && !isPhoton) {
    const ix = toX(observables.rIscoPro);
    if (ix >= pad.l && ix <= pad.l + pw) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(ix, pad.t);
      ctx.lineTo(ix, pad.t + ph);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.fillText('ISCO', ix + 3, pad.t + 10);
    }
  }

  // Horizontal energy line E^2
  const ey = toY(e2);
  if (ey >= pad.t && ey <= pad.t + ph) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(pad.l, ey);
    ctx.lineTo(pad.l + pw, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`E² = ${e2.toFixed(3)}`, pad.l + 6, Math.max(pad.t + 11, ey - 5));
  }

  // Clip plot area for V_eff(r) curve
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad.l, pad.t, pw, ph);
  ctx.clip();

  // Fill under curve
  ctx.beginPath();
  samples.forEach((s, i) => {
    const x = toX(s.r);
    const y = Math.max(pad.t - 10, Math.min(pad.t + ph + 10, toY(s.v)));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = isPhoton ? '#fde047' : '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Live rolling particle indicator on the E^2 line and V_eff curve
  if (particle && !particle.captured && particle.r >= rMin && particle.r <= rMax) {
    const px = toX(particle.r);
    const pv = effectivePotential(particle.r, L, E, spin, isPhoton);
    const pyCurve = toY(pv);
    const pyEnergy = toY(e2);

    // Vertical kinetic drop (dr/dtau)^2 = E^2 - V_eff
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, pyCurve);
    ctx.lineTo(px, pyEnergy);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, pyEnergy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = particle.color || '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();

  // Header & Y-axis labels
  ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    isPhoton
      ? `Potencial efectivo fotónico · L = ${L.toFixed(2)}`
      : `Potencial efectivo V_eff(r) · L = ${L.toFixed(2)}`,
    pad.l,
    14
  );

  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(yMax.toFixed(2), 4, pad.t + 8);
  ctx.fillText(yMin.toFixed(2), 4, pad.t + ph);
}

/**
 * 2) Relativistic Fe K-alpha (6.4 keV) Fluorescent X-Ray Emission Line Profile
 * Shows live gravitational redshift red wing broadening as spin a* increases!
 */
export function drawFeKAlphaChart(canvas, spin, inclinationDeg) {
  const { ctx, w, h } = prepCanvas(canvas);
  ctx.fillStyle = '#080d1a';
  ctx.fillRect(0, 0, w, h);

  const pad = { l: 38, r: 14, t: 24, b: 28 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const spec = computeFeKAlphaSpectrum(spin, inclinationDeg, 96);
  const schwRef = spin > 0.08 ? computeFeKAlphaSpectrum(0.0, inclinationDeg, 96) : null;

  const eMin = 1.5;
  const eMax = 8.2;
  const toX = (e) => pad.l + ((e - eMin) / (eMax - eMin)) * pw;
  const toY = (f) => pad.t + ph - f * ph * 0.92;

  // Grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';

  for (let e = 2; e <= 7; e += 1) {
    const x = toX(e);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    ctx.fillText(`${e}`, x - 3, h - 8);
  }
  ctx.fillText('keV', w - 26, h - 8);

  // Rest energy line (6.4 keV)
  const restX = toX(6.4);
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(restX, pad.t);
  ctx.lineTo(restX, pad.t + ph);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.fillText('6.4 keV (reposo)', restX - 88, pad.t + 11);

  // Ghost reference curve for Schwarzschild a* = 0
  if (schwRef) {
    ctx.beginPath();
    for (let i = 0; i < schwRef.energies.length; i++) {
      const x = toX(schwRef.energies[i]);
      const y = toY(schwRef.flux[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Active Kerr Fe K-alpha curve with spectral gradient fill (red wing -> blue horn)
  const grad = ctx.createLinearGradient(toX(2.0), 0, toX(7.2), 0);
  grad.addColorStop(0.0, 'rgba(239, 68, 68, 0.35)');
  grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.28)');
  grad.addColorStop(0.85, 'rgba(56, 189, 248, 0.32)');
  grad.addColorStop(1.0, 'rgba(99, 102, 241, 0.36)');

  ctx.beginPath();
  ctx.moveTo(toX(spec.energies[0]), pad.t + ph);
  for (let i = 0; i < spec.energies.length; i++) {
    ctx.lineTo(toX(spec.energies[i]), toY(spec.flux[i]));
  }
  ctx.lineTo(toX(spec.energies[spec.energies.length - 1]), pad.t + ph);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  const strokeGrad = ctx.createLinearGradient(toX(2.0), 0, toX(7.2), 0);
  strokeGrad.addColorStop(0.0, '#f87171');
  strokeGrad.addColorStop(0.55, '#fbbf24');
  strokeGrad.addColorStop(0.85, '#38bdf8');
  strokeGrad.addColorStop(1.0, '#818cf8');

  ctx.beginPath();
  for (let i = 0; i < spec.energies.length; i++) {
    const x = toX(spec.energies[i]);
    const y = toY(spec.flux[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = strokeGrad;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Labels
  ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`Línea Fe Kα (a*=${spin.toFixed(3)}, i=${Math.round(inclinationDeg)}°)`, pad.l, 15);

  ctx.fillStyle = 'rgba(248, 113, 113, 0.85)';
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('← Ala roja gravitacional', pad.l + 4, pad.t + ph - 6);

  if (schwRef) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.fillText('--- a*=0', pad.l + 4, pad.t + 12);
  }
}

/**
 * 3) Kerr Characteristic Radii Diagram vs Spin a* in [0, 0.998]
 * Shows r_+, r_erg, r_ph+, r_ISCO+, r_ISCO- with live crosshair at current spin.
 */
export function drawKerrRadiiChart(canvas, currentSpin) {
  const { ctx, w, h } = prepCanvas(canvas);
  ctx.fillStyle = '#080d1a';
  ctx.fillRect(0, 0, w, h);

  const pad = { l: 38, r: 14, t: 22, b: 28 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const rMax = 9.5;
  const toX = (a) => pad.l + (a / 0.998) * pw;
  const toY = (r) => pad.t + ph - (r / rMax) * ph;

  // Grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';

  for (let r = 2; r <= 8; r += 2) {
    const y = toY(r);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    ctx.fillText(`${r} r_g`, 4, y + 3);
  }
  for (let a = 0; a <= 1.0; a += 0.25) {
    const x = toX(Math.min(0.998, a));
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    ctx.fillText(a.toFixed(2), x - 10, h - 8);
  }

  // Curves across a*
  const steps = 80;
  const series = [
    { key: 'rIscoRet', color: 'rgba(148, 163, 184, 0.45)', dash: [3, 3], label: 'ISCO⁻' },
    { key: 'rIscoPro', color: '#38bdf8', dash: [], label: 'ISCO⁺' },
    { key: 'rPhPro', color: '#fbbf24', dash: [], label: 'r_ph⁺' },
    { key: 'rErgEq', color: '#a78bfa', dash: [4, 3], label: 'Ergosfera' },
    { key: 'rPlus', color: '#fb923c', dash: [], label: 'r_+' },
  ];

  const data = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 0.998;
    data.push(computeKerrObservables(1e6, a, 1000, 70));
  }

  // Shade Ergosphere region (between r_+ and r_erg = 2)
  ctx.beginPath();
  data.forEach((d, i) => {
    const x = toX(d.a);
    const y = toY(d.rErgEq);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  for (let i = data.length - 1; i >= 0; i--) {
    ctx.lineTo(toX(data[i].a), toY(data[i].rPlus));
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(139, 92, 246, 0.16)';
  ctx.fill();

  for (const s of series) {
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash(s.dash);
    data.forEach((d, i) => {
      const x = toX(d.a);
      const y = toY(d[s.key]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.75;
    ctx.stroke();
    ctx.restore();
  }

  // Current spin vertical indicator & glowing intersection nodes
  const cur = computeKerrObservables(1e6, currentSpin, 1000, 70);
  const cx = toX(cur.a);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, pad.t);
  ctx.lineTo(cx, pad.t + ph);
  ctx.stroke();

  ['rIscoPro', 'rPhPro', 'rPlus'].forEach((k, idx) => {
    const col = ['#38bdf8', '#fbbf24', '#fb923c'][idx];
    ctx.beginPath();
    ctx.arc(cx, toY(cur[k]), 3.8, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = '#080d1a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });

  // Title + legend inline
  ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`Radios de Kerr vs Espín (a* = ${cur.a.toFixed(3)})`, pad.l, 14);

  // Compact right-side labels
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#38bdf8'; ctx.fillText('ISCO⁺', pad.l + 4, toY(6.2));
  ctx.fillStyle = '#fbbf24'; ctx.fillText('r_ph⁺', pad.l + 4, toY(3.3));
  ctx.fillStyle = '#fb923c'; ctx.fillText('r_+', pad.l + 4, toY(1.6));
}
