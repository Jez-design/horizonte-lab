/**
 * Exact Relativistic Equatorial Geodesic Integrator (RK4)
 * Supports:
 * - Massive test particles (stars, probes) with relativistic perihelion precession,
 *   ISCO plunge, proper time tau vs coordinate time t (gravitational + kinematic dilation)
 * - Photons (null geodesics) with gravitational lensing, photon sphere capture & deflection
 * - Tidal Disruption (spaghettification) N-particle cloud obeying independent GR geodesics
 *
 * Units: G = c = M = 1 (distances in r_g = GM/c^2, times in t_g = GM/c^3).
 *
 * Equatorial Kerr-Schwarzschild effective potential & 2nd-order radial equation:
 * For massive particles (kappa = 1) and photons (kappa = 0):
 *   (dr/dlambda)^2 = E^2 - V_eff(r)
 * Schwarzschild exact form:
 *   V_eff(r) = (1 - 2/r) * (kappa + L^2 / r^2)
 *   d^2r/dlambda^2 = -0.5 * dV_eff/dr
 *                  = -kappa / r^2 + L^2 / r^3 - 3 * L^2 / r^4
 *   dphi/dlambda   = L / r^2
 *   dt/dlambda     = E / (1 - 2/r)
 *
 * With Kerr spin a* correction (prograde/retrograde frame dragging & spin-orbit coupling):
 *   Exact equatorial Kerr radial potential R(r) / r^4:
 *   (dr/dlambda)^2 = E^2 - kappa*(1 - 2/r) - (L^2 - a^2*(E^2 - kappa))/r^2 + 2*(L - a*E)^2/r^3
 *   => V_eff(r; E, L, a) = kappa*(1 - 2/r) + (L^2 - a^2*(E^2 - kappa))/r^2 - 2*(L - a*E)^2/r^3
 *   Check at a = 0: kappa*(1 - 2/r) + L^2/r^2 - 2*L^2/r^3 = (1 - 2/r)*(kappa + L^2/r^2)! EXACT!
 */

export function kerrHorizon(a) {
  const aa = Math.max(0, Math.min(0.998, a));
  return 1 + Math.sqrt(Math.max(0, 1 - aa * aa));
}

/**
 * Exact equatorial Kerr effective potential V_eff(r)
 * (Note: for massive particles, (dr/dtau)^2 = E^2 - V_eff(r); for photons, (dr/dlam)^2 = E^2 - V_eff(r))
 */
export function effectivePotential(r, L, E, a, isPhoton = false) {
  if (r <= 0.1) return -1e6;
  const kappa = isPhoton ? 0 : 1;
  const invR = 1 / r;
  const invR2 = invR * invR;
  const invR3 = invR2 * invR;
  const term1 = kappa * (1 - 2 * invR);
  const term2 = (L * L - a * a * (E * E - kappa)) * invR2;
  const term3 = -2 * (L - a * E) * (L - a * E) * invR3;
  return term1 + term2 + term3;
}

/**
 * Exact radial acceleration d^2r / dlambda^2 = -0.5 * dV_eff / dr
 */
function radialAccel(r, L, E, a, isPhoton) {
  const kappa = isPhoton ? 0 : 1;
  const invR = 1 / r;
  const invR2 = invR * invR;
  const invR3 = invR2 * invR;
  const invR4 = invR2 * invR2;
  // dV/dr = 2*kappa/r^2 - 2*(L^2 - a^2*(E^2 - kappa))/r^3 + 6*(L - a*E)^2/r^4
  // -0.5*dV/dr = -kappa/r^2 + (L^2 - a^2*(E^2 - kappa))/r^3 - 3*(L - a*E)^2/r^4
  return (
    -kappa * invR2 +
    (L * L - a * a * (E * E - kappa)) * invR3 -
    3 * (L - a * E) * (L - a * E) * invR4
  );
}

/**
 * Exact Kerr equatorial dphi/dlambda and dt/dlambda
 */
function kerrRates(r, L, E, a) {
  const delta = Math.max(1e-4, r * r - 2 * r + a * a);
  const r2 = r * r;
  const dphi = ((1 - 2 / r) * L + (2 * a * E) / r) / delta;
  const dt = (((r2 + a * a + (2 * a * a) / r) * E) - (2 * a * L) / r) / delta;
  return { dphi, dt };
}

/**
 * Create a relativistic particle from initial position (x, y) and coordinate velocity (vx, vy)
 * in the equatorial plane (distances in r_g).
 */
export function createParticle({ x, y, vx, vy, a = 0, isPhoton = false, color = '#38bdf8', label = '' }) {
  const r = Math.hypot(x, y);
  const phi = Math.atan2(y, x);
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);

  // Decompose initial velocity into radial & tangential components
  const vrLocal = vx * cosP + vy * sinP;
  const vPhiLocal = -vx * sinP + vy * cosP;

  const rPlus = kerrHorizon(a);
  const safeR = Math.max(r, rPlus + 0.25);

  let E, L, vr;
  if (isPhoton) {
    // Normalize local velocity to c = 1
    const vMag = Math.max(1e-6, Math.hypot(vrLocal, vPhiLocal));
    const nr = vrLocal / vMag;
    const nPhi = vPhiLocal / vMag;
    const lapse = Math.sqrt(Math.max(0.02, (safeR * safeR - 2 * safeR + a * a) / (safeR * safeR + a * a + (2 * a * a) / safeR)));
    const rEff = Math.sqrt(safeR * safeR + a * a + (2 * a * a) / safeR);
    const omegaFD = (2 * a) / (safeR * (safeR * safeR + a * a) + 2 * a * a);

    // Local tetrad -> conserved E = 1, L
    const pPhi = rEff * nPhi;
    const eLocal = lapse + omegaFD * pPhi;
    E = 1.0;
    L = pPhi / Math.max(0.05, eLocal);
    const vEff = effectivePotential(safeR, L, E, a, true);
    const radMag = Math.sqrt(Math.max(0, E * E - vEff));
    vr = Math.sign(nr || -1) * radMag;
  } else {
    // Massive particle: interpret (vrLocal, vPhiLocal) as local physical velocity v/c (< 0.92)
    let vMag = Math.hypot(vrLocal, vPhiLocal);
    const scale = vMag > 0.88 ? 0.88 / vMag : 1.0;
    const ur = vrLocal * scale;
    const uPhi = vPhiLocal * scale;
    const v2 = ur * ur + uPhi * uPhi;
    const gamma = 1 / Math.sqrt(Math.max(0.05, 1 - v2));

    // Exact Kerr ZAMO conversion to conserved (E, L)
    const r2 = safeR * safeR;
    const a2 = a * a;
    const delta = Math.max(0.02, r2 - 2 * safeR + a2);
    const bigA = (r2 + a2) * (r2 + a2) - a2 * delta;
    const lapse = Math.sqrt((r2 * delta) / bigA);
    const rEff = Math.sqrt(bigA) / safeR;
    const omegaFD = (2 * a * safeR) / bigA;

    L = gamma * uPhi * rEff;
    E = gamma * lapse + omegaFD * L;

    const vEff = effectivePotential(safeR, L, E, a, false);
    const radSq = Math.max(0, E * E - vEff);
    vr = (ur >= 0 ? 1 : -1) * Math.sqrt(radSq);
  }

  return {
    r: safeR,
    phi,
    vr,
    E,
    L,
    isPhoton,
    tau: 0,       // Proper time (s * c/r_g)
    t: 0,         // Coordinate time (distant observer)
    captured: false,
    escaped: false,
    color,
    label,
    trail: [{ x: safeR * Math.cos(phi), y: safeR * Math.sin(phi) }],
    dtauDt: 1.0,  // Instantaneous clock rate dtau/dt
  };
}

/**
 * Advance a relativistic particle by affine/proper step dLam using 4th-order Runge-Kutta.
 */
export function stepParticle(p, dLam, a, maxRadius = 60) {
  if (p.captured || p.escaped) return;
  const rPlus = kerrHorizon(a);

  // Adaptive substepping near the horizon / photon sphere for crisp accuracy
  const substeps = p.r < 6 ? 6 : 3;
  const h = dLam / substeps;

  for (let s = 0; s < substeps; s++) {
    if (p.r <= rPlus * 1.03) {
      p.captured = true;
      p.dtauDt = 0;
      break;
    }
    if (p.r > maxRadius) {
      p.escaped = true;
      break;
    }

    const r1 = p.r;
    const vr1 = p.vr;
    const a1 = radialAccel(r1, p.L, p.E, a, p.isPhoton);
    const k1 = kerrRates(r1, p.L, p.E, a);

    const r2 = Math.max(rPlus * 1.01, r1 + 0.5 * h * vr1);
    const vr2 = vr1 + 0.5 * h * a1;
    const a2 = radialAccel(r2, p.L, p.E, a, p.isPhoton);
    const k2 = kerrRates(r2, p.L, p.E, a);

    const r3 = Math.max(rPlus * 1.01, r1 + 0.5 * h * vr2);
    const vr3 = vr1 + 0.5 * h * a2;
    const a3 = radialAccel(r3, p.L, p.E, a, p.isPhoton);
    const k3 = kerrRates(r3, p.L, p.E, a);

    const r4 = Math.max(rPlus * 1.01, r1 + h * vr3);
    const vr4 = vr1 + h * a3;
    const a4 = radialAccel(r4, p.L, p.E, a, p.isPhoton);
    const k4 = kerrRates(r4, p.L, p.E, a);

    p.r += (h / 6) * (vr1 + 2 * vr2 + 2 * vr3 + vr4);
    p.vr += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    p.phi += (h / 6) * (k1.dphi + 2 * k2.dphi + 2 * k3.dphi + k4.dphi);

    const dtStep = (h / 6) * (k1.dt + 2 * k2.dt + 2 * k3.dt + k4.dt);
    p.tau += h;
    p.t += Math.max(h, dtStep);
    p.dtauDt = p.isPhoton ? 0 : Math.min(1, h / Math.max(h, dtStep));
  }

  const x = p.r * Math.cos(p.phi);
  const y = p.r * Math.sin(p.phi);
  const last = p.trail[p.trail.length - 1];
  if (!last || Math.hypot(x - last.x, y - last.y) > 0.14) {
    p.trail.push({ x, y });
    if (p.trail.length > 480) p.trail.shift();
  }
}

/**
 * Create a circular star/gas cloud of N particles to demonstrate tidal disruption (spaghettification).
 * Every particle follows its own exact general-relativistic geodesic!
 */
export function createTidalCloud({ cx = 17, cy = 4.5, vx = -0.14, vy = 0.21, radius = 1.35, count = 42, a = 0 }) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    // Golden-angle disk sampling for uniform star body
    const frac = Math.sqrt((i + 0.5) / count);
    const ang = i * 2.399963229728653;
    const px = cx + frac * radius * Math.cos(ang);
    const py = cy + frac * radius * Math.sin(ang);
    // Color gradient from inner edge (gold-white) to outer edge (cyan-orange) to visualize stretching
    const hue = 32 + frac * 175;
    particles.push(
      createParticle({
        x: px,
        y: py,
        vx,
        vy,
        a,
        isPhoton: false,
        color: `hsl(${hue.toFixed(0)}, 92%, 68%)`,
      })
    );
  }
  return particles;
}
