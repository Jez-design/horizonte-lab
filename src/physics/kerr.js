import { CONST, RG_SOLAR_M } from './constants.js';

/**
 * Exact Kerr Black Hole Astrophysics Engine
 * References:
 * - Bardeen, Press & Teukolsky, ApJ 178, 347 (1972) [Horizons, Photon Spheres, ISCO]
 * - Bardeen (1973), Les Houches [Exact Kerr Shadow Contour (alpha, beta)]
 * - Novikov & Thorne (1973); Thorne, ApJ 191, 507 (1974) [Radiative efficiency, a* <= 0.998]
 * - Hawking, CMP 43, 199 (1975); Bekenstein, PRD 7, 2333 (1973) [Thermodynamics]
 * - Beloborodov, ApJL 566, L85 (2002); Fabian et al., MNRAS 238, 729 (1989) [Relativistic Fe K-alpha]
 */

export function clampSpin(a) {
  return Math.max(0, Math.min(0.998, a));
}

export function computeKerrObservables(massSolar, spin, distancePc = 8277, inclinationDeg = 78) {
  const a = clampSpin(spin);
  const a2 = a * a;
  const sqrtTerm = Math.sqrt(Math.max(0, 1 - a2));

  // Characteristic radii in units of r_g = GM/c^2
  const rPlus = 1 + sqrtTerm;
  const rMinus = 1 - sqrtTerm;
  const rErgEq = 2.0; // Equatorial static limit (always 2 r_g in Kerr!)

  // Prograde & Retrograde Equatorial Photon Spheres (Bardeen, Press & Teukolsky 1972)
  const rPhPro = 2 * (1 + Math.cos((2 / 3) * Math.acos(-a)));
  const rPhRet = 2 * (1 + Math.cos((2 / 3) * Math.acos(a)));

  // Prograde & Retrograde ISCO (Bardeen, Press & Teukolsky 1972)
  const oneMinusA2 = Math.max(1e-12, 1 - a2);
  const z1 = 1 + Math.cbrt(oneMinusA2) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a2 + z1 * z1);
  const iscoRoot = Math.sqrt(Math.max(0, (3 - z1) * (3 + z1 + 2 * z2)));
  const rIscoPro = 3 + z2 - iscoRoot;
  const rIscoRet = 3 + z2 + iscoRoot;

  // Novikov-Thorne radiative efficiency eta = 1 - E_ISCO
  const eIsco = Math.sqrt(Math.max(0, 1 - 2 / (3 * rIscoPro)));
  const efficiency = 1 - eIsco;

  // Horizon frame-dragging angular velocity Omega_H = a / (2 r_+)
  const omegaH = a / (2 * rPlus);

  // SI physical scales
  const rgMeters = massSolar * RG_SOLAR_M;
  const rsMeters = 2 * rgMeters;
  const rPlusMeters = rPlus * rgMeters;
  const rIscoMeters = rIscoPro * rgMeters;
  const tgSeconds = rgMeters / CONST.C;

  const horizonFreqHz = (omegaH * CONST.C) / (2 * Math.PI * rgMeters);
  const iscoPeriodSec = 2 * Math.PI * (Math.pow(rIscoPro, 1.5) + a) * tgSeconds;

  // Exact Kerr Hawking Temperature & Bekenstein-Hawking Entropy
  const massKg = massSolar * CONST.M_SUN;
  const tHawkingSchw = (CONST.HBAR * Math.pow(CONST.C, 3)) / (8 * Math.PI * CONST.G * massKg * CONST.K_B);
  const tHawkingK = tHawkingSchw * ((2 * sqrtTerm) / rPlus);

  // Hawking evaporation lifetime (Schwarzschild reference): t_evap = 5120 pi G^2 M^3 / (hbar c^4)
  const tEvapSec = (5120 * Math.PI * CONST.G * CONST.G * Math.pow(massKg, 3)) / (CONST.HBAR * Math.pow(CONST.C, 4));
  const tEvapYears = tEvapSec / (365.25 * 86400);

  // Horizon area A = 8 pi r_g^2 r_+ = 4 pi (r_+^2 + a^2) r_g^2
  const lPlanck2 = (CONST.HBAR * CONST.G) / Math.pow(CONST.C, 3);
  const areaM2 = 8 * Math.PI * rgMeters * rgMeters * rPlus;
  const entropyOverKb = areaM2 / (4 * lPlanck2);

  // Exact Bardeen (1973) shadow contour & EHT angular observables
  const shadow = computeKerrShadowContour(a, inclinationDeg, 120);
  const distanceM = distancePc * CONST.PC;
  const rgUas = (rgMeters / distanceM) * CONST.RAD_TO_UAS;
  const shadowDiameterRg = shadow.widthRg;
  const shadowHeightRg = shadow.heightRg;
  const shadowMeanRg = 0.5 * (shadow.widthRg + shadow.heightRg);
  const shadowDiameterUas = shadowMeanRg * rgUas;
  // EHT bright emission ring calibration factor ~10.8 r_g (EHT Paper VI 2019)
  const ehtRingEstUas = 10.8 * rgUas;

  // Equatorial radial tidal acceleration across 2 meters at event horizon: a_tidal = 2 G M * delta_r / r_+^3
  const tidalAtHorizonG = (2 * CONST.C * CONST.C * 2.0) / (Math.pow(rPlus, 3) * rgMeters * rgMeters * 9.80665);

  // Proper free-fall time from event horizon to singularity: tau_sing = (2/3) * r_+^(3/2) * t_g (Schwarzschild exact)
  const fallTimeToSingularitySec = (2 / 3) * Math.pow(rPlus, 1.5) * tgSeconds;

  return {
    a,
    rPlus,
    rMinus,
    rErgEq,
    rPhPro,
    rPhRet,
    rIscoPro,
    rIscoRet,
    eIsco,
    efficiency,
    omegaH,
    rgMeters,
    rsMeters,
    rPlusMeters,
    rIscoMeters,
    tgSeconds,
    horizonFreqHz,
    iscoPeriodSec,
    tHawkingK,
    tEvapYears,
    areaM2,
    entropyOverKb,
    rgUas,
    shadowDiameterRg,
    shadowHeightRg,
    shadowMeanRg,
    shadowDiameterUas,
    ehtRingEstUas,
    shadowShiftRg: shadow.centerX,
    shadowAsymmetry: shadow.asymmetry,
    shadowPoints: shadow.points,
    tidalAtHorizonG,
    fallTimeToSingularitySec,
  };
}

/**
 * Exact Bardeen (1973) Kerr black hole shadow contour in celestial coordinates (alpha, beta) [units: r_g]
 */
export function computeKerrShadowContour(spin, inclinationDeg, numSamples = 120) {
  const a = clampSpin(spin);
  const symInc = inclinationDeg > 90 ? 180 - inclinationDeg : inclinationDeg;
  const theta0 = (Math.max(1, Math.min(89.5, symInc)) * Math.PI) / 180;
  const sinT = Math.sin(theta0);
  const cosT = Math.cos(theta0);
  const cotT = cosT / sinT;

  if (a < 1e-4) {
    const rCrit = 3 * Math.sqrt(3);
    const points = [];
    for (let i = 0; i <= numSamples; i++) {
      const ang = (i / numSamples) * Math.PI * 2;
      points.push({ alpha: rCrit * Math.cos(ang), beta: rCrit * Math.sin(ang) });
    }
    return { points, widthRg: 2 * rCrit, heightRg: 2 * rCrit, centerX: 0, asymmetry: 0 };
  }

  const r1 = 2 * (1 + Math.cos((2 / 3) * Math.acos(-a)));
  const r2 = 2 * (1 + Math.cos((2 / 3) * Math.acos(a)));
  const upper = [];
  const lower = [];

  for (let i = 0; i <= numSamples; i++) {
    const t = 0.5 * (1 - Math.cos((i / numSamples) * Math.PI));
    const r = r1 + t * (r2 - r1);
    const denom = a * (r - 1);
    if (Math.abs(denom) < 1e-6) continue;

    const xi = -(r * r * (r - 3) + a * a * (r + 1)) / denom;
    const eta = -(r * r * r * (r * (r - 3) * (r - 3) - 4 * a * a)) / (denom * denom);

    const betaSq = eta + a * a * cosT * cosT - xi * xi * cotT * cotT;
    if (betaSq >= 0) {
      const alpha = -xi / sinT;
      const beta = Math.sqrt(betaSq);
      upper.push({ alpha, beta });
      lower.push({ alpha, beta: -beta });
    }
  }

  if (upper.length < 4) {
    const rCrit = 3 * Math.sqrt(3);
    const points = [];
    for (let i = 0; i <= numSamples; i++) {
      const ang = (i / numSamples) * Math.PI * 2;
      points.push({ alpha: rCrit * Math.cos(ang), beta: rCrit * Math.sin(ang) });
    }
    return { points, widthRg: 2 * rCrit, heightRg: 2 * rCrit, centerX: 0, asymmetry: 0 };
  }

  const points = [...upper, ...lower.reverse(), upper[0]];
  let minA = Infinity, maxA = -Infinity, maxB = 0;
  for (const p of points) {
    if (p.alpha < minA) minA = p.alpha;
    if (p.alpha > maxA) maxA = p.alpha;
    if (Math.abs(p.beta) > maxB) maxB = Math.abs(p.beta);
  }
  const widthRg = maxA - minA;
  const heightRg = 2 * maxB;
  const centerX = 0.5 * (minA + maxA);
  const asymmetry = Math.abs(heightRg - widthRg) / Math.max(heightRg, 1e-6);

  return { points, widthRg, heightRg, centerX, asymmetry };
}

/**
 * Upgraded Relativistic Iron K-alpha (6.4 keV) Fluorescent X-Ray Line Profile
 * Uses Beloborodov (2002, ApJL 566, L85) exact analytical light-bending approximation:
 *   1 - cos(alpha_em) = (1 - cos(psi)) * (1 - r_eff / r)
 *   b = r * sin(alpha_em) / sqrt(1 - r_eff / r)
 *   Lensing solid-angle Jacobian: d(cos alpha_em)/d(cos psi) = (1 - r_eff / r)
 * Combined with exact Kerr Keplerian g = 1 / [u^t * (1 - Omega_K * L)] and Liouville I_obs ~ g^3.
 */
export function computeFeKAlphaSpectrum(spin, inclinationDeg, bins = 96) {
  const a = clampSpin(spin);
  const obs = computeKerrObservables(1e6, a, 1000, inclinationDeg);
  const rIn = obs.rIscoPro;
  const rOut = 30.0;
  const symInc = inclinationDeg > 90 ? 180 - inclinationDeg : inclinationDeg;
  const theta0 = (Math.max(4, Math.min(86, symInc)) * Math.PI) / 180;
  const sinI = Math.sin(theta0);
  const cosI = Math.cos(theta0);

  const eMin = 1.5;
  const eMax = 8.2;
  const eRest = 6.4;
  const flux = new Float64Array(bins);
  const energies = new Float64Array(bins);
  const de = (eMax - eMin) / bins;

  for (let b = 0; b < bins; b++) {
    energies[b] = eMin + (b + 0.5) * de;
  }

  const nr = 64;
  const nPhi = 112;
  const dPhi = (Math.PI * 2) / nPhi;

  const logMin = Math.log(rIn);
  const logMax = Math.log(rOut);
  const dLogR = (logMax - logMin) / nr;

  for (let ir = 0; ir < nr; ir++) {
    const logR = logMin + (ir + 0.5) * dLogR;
    const r = Math.exp(logR);
    const dr = r * dLogR;

    const r32 = Math.pow(r, 1.5);
    const omegaK = 1 / (r32 + a);
    const denom = 1 - 3 / r + (2 * a) / r32;
    if (denom <= 0.02) continue;
    const ut = (r32 + a) / (r32 * Math.sqrt(denom));

    // Standard lamppost coronal emissivity epsilon(r) ~ r^-3 with zero-torque ISCO taper
    const taper = 1 - Math.sqrt(rIn / (r + 1e-6)) * 0.3;
    const emissivity = Math.pow(r, -3.0) * Math.max(0.08, taper);

    // Effective gravitational lensing compactness (smoothly reaches r_+ for high Kerr spin)
    const fGrav = Math.max(0.08, 1 - obs.rPlus / (r * 1.01));
    const sqrtF = Math.sqrt(fGrav);
    const rArea = r * dr * dPhi;

    for (let ip = 0; ip < nPhi; ip++) {
      const phi = (ip + 0.5) * dPhi;
      // Beloborodov (2002) light bending:
      // cos(psi) = sin(i) * cos(phi) (angle from observer line of sight to radial vector)
      const cosPsi = sinI * Math.cos(phi);
      const sinPsi = Math.sqrt(Math.max(1e-6, 1 - cosPsi * cosPsi));

      // Exact Beloborodov emission angle alpha_em
      const cosAlpha = 1 - (1 - cosPsi) * fGrav;
      const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

      // Impact parameter b = r * sin(alpha_em) / sqrt(1 - r_+/r)
      const bImpact = (r * sinAlpha) / sqrtF;

      // Exact axial photon angular momentum L = b * sin(i) * sin(phi) / sin(psi)
      const L = (bImpact * sinI * Math.sin(phi)) / sinPsi;

      const factor = 1 - omegaK * L;
      if (factor <= 0.06) continue;
      const g = 1 / (ut * factor);
      const eObs = g * eRest;

      // Local emission cosine mu_em from disk normal (Beloborodov Eq. 11) + limb darkening (Laor 1991: 1 + 2.06 mu)
      const muEm = Math.max(0.04, cosI * (sinAlpha / sinPsi));
      const limb = 1 + 2.06 * muEm;
      // Liouville line flux weight: g^3 * dOmega_obs (with lensing Jacobian)
      const lensingBoost = (sinAlpha / sinPsi) * (1 / sqrtF);
      const weight = emissivity * rArea * Math.pow(g, 3.0) * muEm * limb * lensingBoost;

      const centerBin = (eObs - eMin) / de;
      const bStart = Math.max(0, Math.floor(centerBin - 3));
      const bEnd = Math.min(bins - 1, Math.ceil(centerBin + 3));
      for (let b = bStart; b <= bEnd; b++) {
        const diff = (energies[b] - eObs) / 0.105;
        flux[b] += weight * Math.exp(-0.5 * diff * diff);
      }
    }
  }

  let maxFlux = 0;
  for (let b = 0; b < bins; b++) {
    if (flux[b] > maxFlux) maxFlux = flux[b];
  }
  if (maxFlux > 0) {
    for (let b = 0; b < bins; b++) flux[b] /= maxFlux;
  }

  return { energies, flux, eRest, rIn };
}
