/**
 * Fundamental physical & astrophysical constants (SI units)
 * Used to convert geometric units (G = c = 1, length in r_g = GM/c^2)
 * into real astrophysical observables.
 */

export const CONST = {
  G: 6.67430e-11,             // m^3 kg^-1 s^-2 (CODATA 2018/2022)
  C: 2.99792458e8,            // m s^-1 (SI exact)
  HBAR: 1.054571817e-34,      // J s (SI exact)
  K_B: 1.380649e-23,          // J K^-1 (SI exact)
  SIGMA_SB: 5.670374419e-8,   // W m^-2 K^-4 (SI exact)
  GM_SUN: 1.3271244e20,       // m^3 s^-2 (IAU 2015 nominal solar mass parameter)
  M_SUN: 1.98840987e30,       // kg (GM_SUN / G)
  AU: 1.495978707e11,         // m (IAU 2012 exact)
  LY: 9.4607304725808e15,     // m (IAU Julian light-year exact)
  PC: 3.0856775814913673e16,  // m (648000 / pi AU exact)
  RAD_TO_UAS: (180 / Math.PI) * 3600 * 1e6,
};

/** Exact IAU 2015 gravitational radius r_g = (GM_sun) / c^2 = 1476.625038 m */
export const RG_SOLAR_M = CONST.GM_SUN / (CONST.C * CONST.C);

/**
 * Format large/small numbers cleanly in Spanish scientific notation
 */
export function fmtSci(val, digits = 2) {
  if (!Number.isFinite(val)) return '—';
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e-2 && abs < 1e4) {
    return val.toFixed(digits);
  }
  const exp = Math.floor(Math.log10(abs));
  const mant = val / Math.pow(10, exp);
  return `${mant.toFixed(digits)} × 10^${exp}`;
}

/**
 * Format a length in meters using the most intuitive astronomical unit
 */
export function fmtDistanceMeters(meters) {
  if (!Number.isFinite(meters)) return '—';
  const km = meters / 1000;
  if (km < 1e5) return `${km.toFixed(1)} km`;
  const au = meters / CONST.AU;
  if (au < 1e4) return `${au.toFixed(au < 10 ? 3 : 1)} UA`;
  const ly = meters / CONST.LY;
  return `${ly.toFixed(2)} años-luz`;
}

/**
 * Format solar mass cleanly
 */
export function fmtSolarMass(massSolar) {
  if (massSolar < 1e3) return `${massSolar.toFixed(1)} M☉`;
  if (massSolar < 1e6) return `${(massSolar / 1e3).toFixed(2)} × 10³ M☉`;
  if (massSolar < 1e9) return `${(massSolar / 1e6).toFixed(2)} × 10⁶ M☉`;
  return `${(massSolar / 1e9).toFixed(2)} × 10⁹ M☉`;
}

/**
 * Format time in seconds to a human-readable span
 */
export function fmtTimeSeconds(sec) {
  if (!Number.isFinite(sec)) return '—';
  if (sec < 1e-3) return `${(sec * 1e6).toFixed(1)} µs`;
  if (sec < 1) return `${(sec * 1e3).toFixed(2)} ms`;
  if (sec < 120) return `${sec.toFixed(2)} s`;
  if (sec < 7200) return `${(sec / 60).toFixed(1)} min`;
  if (sec < 172800) return `${(sec / 3600).toFixed(1)} h`;
  const days = sec / 86400;
  if (days < 730) return `${days.toFixed(1)} días`;
  return `${(days / 365.25).toFixed(2)} años`;
}
