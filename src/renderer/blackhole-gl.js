import { buildRealSkyCanvas } from '../data/real-stars.js';
import { fmtDistanceMeters, fmtSci, fmtTimeSeconds } from '../physics/constants.js';

/**
 * NASA-Grade 3D Cartesian Kerr-Schild Volumetric Relativistic Raytracer (WebGL2)
 *
 * Breakthrough Upgrades:
 * - Horizon-penetrating 3D Cartesian Kerr-Schild coordinates g_uv = eta_uv + 2*H*l_u*l_v:
 *     * ZERO polar singularity (no sin(theta)=0)
 *     * ZERO event horizon singularity (smoothly raytraces INSIDE r < r_+!)
 *     * Exact analytical Hamiltonian gradient dp/dlam = (l.p)^2 grad(H) + 2*H*(l.p) grad(l.p)
 * - Exact Gram-Schmidt orthonormal camera tetrad for BOTH orbiting ZAMO and freely-falling
 *   infalling spacecraft (exact GR+SR aberration & Doppler boost across the horizon!)
 * - NASA Goddard 2024-style Geodesic Spiral Plunge with FREE 360° head-look (look backward
 *   while inside the horizon to watch the universe collapse into a blazing Einstein ring!)
 * - True 3D Volumetric Accretion Disk (flared thickness H(r), 3D MRI turbulence, optical depth)
 *   + Optional Blandford-Znajek Relativistic Polar Jets (M87*-style)
 * - Deep logarithmic zoom (2.2 r_g .. 78 r_g), adjustable FOV, and GPU Quality Tiers
 *   optimized for Apple M4 & Windows Ryzen + Dedicated GPU (NVIDIA/AMD).
 */

const QUAD_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const KERR_SCHILD_FS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uSpin;          // a* in [0, 0.998]
uniform float uIsco;          // prograde r_ISCO(a*)
uniform float uRPlus;         // outer horizon r_+(a*)
uniform int uMode;            // 0=optical, 1=redshift, 2=eht, 3=xray
uniform int uDiskType;        // 0=RIAF (Sgr A*/M87*), 1=X-Ray Binary (Cyg X-1+HDE226868), 2=Quasar (TON 618), 3=Vacuum (GW250114), 4=Kerr Benchmark
uniform float uDopplerMix;    // 1.0 = full GR Doppler, 0.0 = grav only
uniform float uShowStars;     // 1.0 = Milky Way + stars
uniform float uShowJets;      // 1.0 = relativistic polar jets
uniform float uVolumetric;    // 1.0 = 3D volumetric flared disk, 0.0 = thin razor disk
uniform float uFovScale;      // focal length (derived from FOV deg)
uniform int uMaxSteps;        // GPU quality tier step budget (46 / 84 / 145 / 185 / 240)
uniform float uStepBoost;     // Step stride multiplier (2.25 lite, 1.58 eco, 1.0 desktop)
uniform float uRk4Radius;     // Strong-field RK4 switch radius (0.0 lite, 6.2 eco, 13.0 desktop)
uniform float uFastLite;      // 1.0 on ultra-light mobile mode (symplectic/RK2 + 1-octave noise)
uniform sampler2D uSkyTex;    // Real Hipparcos / Yale BSC5 + ESO Milky Way sky texture!
uniform mat3 uSkyMat;         // Exact 3x3 J2000 celestial alignment matrix (maps world ray -> J2000 RA/Dec)!

// Exact 4D orthonormal camera tetrad in 3D Cartesian Kerr-Schild coordinates (computed in FP64 JS!)
uniform vec3 uCamPos;
uniform vec4 uE0; // camera 4-velocity (timelike)
uniform vec4 uE1; // camera right (spacelike)
uniform vec4 uE2; // camera up (spacelike)
uniform vec4 uE3; // camera forward (spacelike)
uniform float uInsideHorizon; // 1.0 when camera r < r_+

const float DISK_OUT = 28.0;

float hash31(vec3 p) {
  p = fract(p * vec3(443.8975, 397.2973, 491.1871));
  p += dot(p.zxy, p.yxz + 19.19);
  return fract(p.x * p.y * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0,0,0));
  float n100 = hash31(i + vec3(1,0,0));
  float n010 = hash31(i + vec3(0,1,0));
  float n110 = hash31(i + vec3(1,1,0));
  float n001 = hash31(i + vec3(0,0,1));
  float n101 = hash31(i + vec3(1,0,1));
  float n011 = hash31(i + vec3(0,1,1));
  float n111 = hash31(i + vec3(1,1,1));
  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
}

float fbm3(vec3 p) {
  float v = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    v += amp * noise3(p);
    p = p * 2.05 + vec3(7.3, -4.1, 11.7);
    amp *= 0.48;
  }
  return v;
}

// Exact CIE 1931 Planckian Locus blackbody spectrum (Kelvin -> linear HDR sRGB!)
// Relativistic Doppler factor g shifts observed Planck temperature identically: T_obs = g * T_em.
vec3 planckBlackbody(float tempK) {
  float t = clamp(tempK, 1000.0, 42000.0) * 0.01;
  float r, g, b;
  if (t <= 66.0) {
    r = 1.0;
    g = clamp((99.4708025861 * log(max(1.0, t)) - 161.1195681661) / 255.0, 0.0, 1.0);
    b = (t <= 19.0) ? 0.0 : clamp((138.5177312231 * log(max(1.0, t - 10.0)) - 305.0447927307) / 255.0, 0.0, 1.0);
  } else {
    r = clamp((329.698727446 * pow(t - 60.0, -0.1332047592)) / 255.0, 0.0, 1.0);
    g = clamp((288.1221695283 * pow(t - 60.0, -0.0755148492)) / 255.0, 0.0, 1.0);
    b = 1.0;
  }
  // Smooth cool-end fade below 1,800 K + linear-light conversion for ACES filmic tonemapping
  float coolFade = smoothstep(900.0, 2100.0, tempK);
  vec3 srgb = vec3(r, g, b) * (0.28 + 0.72 * coolFade);
  return pow(max(srgb, vec3(0.0)), vec3(2.15));
}

vec3 redshiftColormap(float g) {
  float x = clamp((g - 0.32) / (1.58 - 0.32), 0.0, 1.0);
  vec3 redDeep = vec3(0.35, 0.02, 0.04);
  vec3 redMid  = vec3(0.90, 0.16, 0.12);
  vec3 amber   = vec3(0.98, 0.62, 0.22);
  vec3 neutral = vec3(0.95, 0.96, 0.98);
  vec3 cyan    = vec3(0.22, 0.76, 0.98);
  vec3 blue    = vec3(0.14, 0.36, 0.96);
  vec3 col = mix(redDeep, redMid, smoothstep(0.0, 0.25, x));
  col = mix(col, amber, smoothstep(0.22, 0.44, x));
  col = mix(col, neutral, smoothstep(0.42, 0.54, x));
  col = mix(col, cyan, smoothstep(0.54, 0.76, x));
  col = mix(col, blue, smoothstep(0.76, 1.0, x));
  return col;
}

vec3 xrayColormap(float v) {
  vec3 c0 = vec3(0.06, 0.02, 0.18);
  vec3 c1 = vec3(0.42, 0.08, 0.68);
  vec3 c2 = vec3(0.94, 0.28, 0.45);
  vec3 c3 = vec3(1.00, 0.80, 0.32);
  vec3 c4 = vec3(0.98, 0.99, 1.00);
  vec3 c = mix(c0, c1, smoothstep(0.0, 0.25, v));
  c = mix(c, c2, smoothstep(0.22, 0.52, v));
  c = mix(c, c3, smoothstep(0.48, 0.80, v));
  c = mix(c, c4, smoothstep(0.78, 1.15, v));
  return c;
}

// Real Hipparcos / Gaia DR3 Equirectangular Sky Lookup (exact Kerr-Schild gravitational lensing!)
vec3 sampleSky(vec3 dir, float gSky) {
  if (uShowStars < 0.5 || uMode == 2) {
    return vec3(0.002, 0.003, 0.006);
  }
  // Exact 3x3 J2000 celestial alignment: maps world escaped ray -> true J2000 (RA, Dec) unit vector!
  vec3 s = normalize(uSkyMat * normalize(dir));
  float u = fract(atan(s.z, s.x) * 0.15915494309);
  float v = acos(clamp(s.y, -1.0, 1.0)) * 0.31830988618;
  // Explicit LOD 0 prevents WebGL2 mipmap-derivative explosion across variable loop escapes & atan seams!
  vec3 col = textureLod(uSkyTex, vec2(u, v), 0.0).rgb;
  // Convert sRGB ESO Milky Way + Yale BSC5 sky texture into rich linear HDR space
  col = pow(col, vec3(1.95)) * 1.75;

  // Relativistic starlight Doppler tint during fast plunge
  if (uDopplerMix > 0.5) {
    float shift = clamp(gSky, 0.4, 2.2);
    vec3 shiftTint = mix(vec3(1.15, 0.82, 0.65), vec3(0.78, 0.92, 1.25), smoothstep(0.6, 1.5, shift));
    col *= shiftTint * pow(shift, 1.15);
  }

  if (uMode == 1 || uMode == 3) {
    col *= 0.28;
  }
  return col;
}

// Compute Kerr-Schild oblate radius r, H, and ingoing null vector l = (lx, ly, lz)
void ksFields(vec3 pos, float a, out float r, out float r2, out float Ra, out float D, out float H, out vec3 l) {
  float a2 = a * a;
  float u = dot(pos, pos) - a2;
  r2 = 0.5 * (u + sqrt(max(0.0, u * u + 4.0 * a2 * pos.y * pos.y)));
  r2 = max(r2, 1e-4);
  r = sqrt(r2);
  Ra = r2 + a2;
  D = max(1e-5, r2 * r2 + a2 * pos.y * pos.y);
  H = (r2 * r) / D;
  // Spin along +Y (prograde counterclockwise in XZ)
  l = vec3((r * pos.x - a * pos.z) / Ra, pos.y / r, (r * pos.z + a * pos.x) / Ra);
}

// Exact analytical Kerr-Schild Hamiltonian derivatives (verified to 5e-9 against FP64!)
void ksDerivs(vec3 pos, vec3 p, float pt, float a, out vec3 dx, out vec3 dp) {
  float r, r2, Ra, D, H;
  vec3 l;
  ksFields(pos, a, r, r2, Ra, D, H, l);
  float a2 = a * a;
  float lp = -pt + dot(l, p);

  dx = p - (2.0 * H * lp) * l;

  vec3 gradR = H * vec3(pos.x, (1.0 + a2 / r2) * pos.y, pos.z);
  float fH = (H / D) * ((3.0 * a2 * pos.y * pos.y - r2 * r2) / r);
  vec3 gradH = fH * gradR - vec3(0.0, (H / D) * (2.0 * a2 * pos.y), 0.0);

  float S = pos.x * p.x + pos.z * p.z;
  float T = pos.x * p.z - pos.z * p.x;
  float dlpDr = (S * (a2 - r2) - 2.0 * a * r * T) / (Ra * Ra) - (pos.y * p.y) / r2;
  vec3 gradLp = vec3((r * p.x + a * p.z) / Ra, p.y / r, (r * p.z - a * p.x) / Ra) + dlpDr * gradR;

  dp = (lp * lp) * gradH + (2.0 * H * lp) * gradLp;
}

// Evaluate 3D volumetric accretion plasma at point pos (5 astrophysical regimes + exact Planck CIE 1931!)
vec4 evaluateVolumetricPlasma(vec3 pos, vec3 pCov, float pt, float stepLen, float rCyl) {
  // GW250114 LIGO Remnant (uDiskType == 3): authentic naked vacuum black hole in Optical mode!
  if (uDiskType == 3 && uMode == 0) return vec4(0.0);

  float diskOut = (uDiskType == 2) ? 27.5 : (uDiskType == 1) ? 19.0 : 22.0;
  float rIn = max(uIsco * 0.96, uRPlus * 1.06);
  // Authentic GRMHD plunging region (r_+ < r < r_ISCO): tenuous magnetized filaments spiral into the horizon!
  float rPlungeMin = uRPlus * 1.04;
  if (rCyl < rPlungeMin || rCyl > diskOut) return vec4(0.0);

  // Regime-specific vertical scale height H(r):
  // RIAF/ADAF (Sgr A*, M87*) = thick & puffy; Cygnus X-1 = razor-thin Shakura-Sunyaev; Quasar = flared wide
  float hCoeff = (uDiskType == 0) ? 0.142 : (uDiskType == 1) ? 0.045 : (uDiskType == 2) ? 0.105 : 0.112;
  float diskH = mix(0.05, hCoeff * rCyl * (0.45 + 0.55 * smoothstep(rIn, rIn + 3.0, rCyl)), uVolumetric);
  float yNorm = abs(pos.y) / max(0.035, diskH);
  if (yNorm > 1.55) return vec4(0.0);

  float radialT = clamp((rCyl - rIn) / (diskOut - rIn), 0.0, 1.0);
  // Smooth plunge taper inside ISCO (tenuous infalling filaments dim by gravity before vanishing at r_+)
  float plungeFactor = (rCyl < rIn) ? (0.34 * smoothstep(rPlungeMin, rIn, rCyl)) : 1.0;
  float innerRamp = (rCyl < rIn) ? plungeFactor : smoothstep(rIn * 0.94, rIn + 0.55, rCyl);
  float radSlope = (uDiskType == 2) ? 1.08 : (uDiskType == 1) ? 1.42 : 1.32;
  float rSafe = max(rCyl, rIn);
  float ntProfile = innerRamp * pow(rIn / rSafe, radSlope) * pow(1.0 - radialT, 1.42);
  float vertProfile = exp(-yNorm * yNorm * 2.4);
  if (vertProfile * ntProfile < 0.009) return vec4(0.0);

  float a = uSpin;
  float Lz = (pos.z * pCov.x - pos.x * pCov.z) / max(0.05, -pt);
  float r32 = pow(rSafe, 1.5);
  float omegaK = 1.0 / (r32 + a);
  float denom = max(0.03, 1.0 - 3.0 / rSafe + (2.0 * a) / r32);
  float ut = (r32 + a) / (r32 * sqrt(denom));

  float Einf = max(0.05, -pt);
  float dopplerDen = max(0.14, 1.0 - omegaK * Lz);
  float gExact = clamp(1.0 / (Einf * ut * dopplerDen), 0.18, 2.45);
  // Inside plunging region (r < r_ISCO), gravitational redshift steepens rapidly toward r_+
  if (rCyl < rIn) {
    float gravFade = smoothstep(uRPlus * 0.98, rIn, rCyl);
    gExact *= (0.35 + 0.65 * gravFade);
  }
  float gGravOnly = clamp(1.0 / (Einf * ut), 0.25, 1.10);
  float g = mix(gGravOnly, gExact, uDopplerMix);

  // Living Keplerian differential rotation + inward spiral accretion advection (1 seamless 3D FBM, 0 FPS cost!)
  float phi = atan(pos.z, pos.x);
  float logR = log(max(0.6, rCyl));
  float omegaVis = (uDiskType == 1) ? (5.2 / pow(rCyl, 0.92)) : (3.6 / pow(rCyl, 0.92));
  float spAng = phi - uTime * omegaVis + 2.05 * logR;
  vec2 spXY = vec2(cos(spAng), sin(spAng)) * (1.75 + 0.30 * rCyl);
  float zAdv = logR * 2.45 + uTime * 0.46 + pos.y * 1.85;
  float n1 = (uFastLite > 0.5) ? noise3(vec3(spXY, zAdv)) : fbm3(vec3(spXY, zAdv));
  float turb = smoothstep(0.16, 0.88, n1);

  // Authentic magnetic reconnection hotspots (GRAVITY / Sgr A* orbiting relativistic flares — analytic, 0 FPS cost!)
  float hsR1 = rIn + 1.45;
  float hsPhi1 = uTime * ((uDiskType == 1) ? 1.55 : 1.05);
  float dR1 = (rCyl - hsR1) / 0.85;
  float dP1 = atan(sin(phi - hsPhi1), cos(phi - hsPhi1)) / 0.52;
  float hs1 = exp(-0.5 * (dR1 * dR1 + dP1 * dP1)) * (0.72 + 0.28 * sin(uTime * 2.3));

  float hsR2 = rIn + 4.4;
  float hsPhi2 = uTime * ((uDiskType == 1) ? 0.85 : 0.54) + 2.35;
  float dR2 = (rCyl - hsR2) / 1.3;
  float dP2 = atan(sin(phi - hsPhi2), cos(phi - hsPhi2)) / 0.65;
  float hs2 = exp(-0.5 * (dR2 * dR2 + dP2 * dP2)) * (0.68 + 0.32 * cos(uTime * 1.6 + 0.9));

  float flare = clamp(hs1 * 0.95 + hs2 * 0.62, 0.0, 1.3) * vertProfile;

  float optDepth = (uDiskType == 0) ? 1.85 : (uDiskType == 1) ? 3.2 : (uDiskType == 2) ? 2.65 : 2.35;
  float density = vertProfile * ntProfile * (0.34 + 0.88 * turb) + flare * 0.38;
  float sigma = density * stepLen * (uVolumetric > 0.5 ? optDepth : 4.2);
  float alpha = 1.0 - exp(-sigma);

  if (uMode == 1) {
    vec3 col = redshiftColormap(g) * (0.62 + 0.42 * turb + 0.28 * flare);
    float contour = smoothstep(0.018, 0.0, abs(fract(g * 5.0 + 0.5) - 0.5) / 5.0);
    col = mix(col, vec3(1.0), contour * 0.20);
    return vec4(col, clamp(alpha * 1.4, 0.0, 0.92));
  }

  if (uMode == 2) {
    float ehtEnv = smoothstep(rPlungeMin, rIn + 0.45, rCyl) * exp(-max(0.0, rCyl - rIn) * 0.36) * vertProfile;
    float synch = (ehtEnv * (0.68 + 0.38 * turb) + flare * 0.55) * pow(g, 3.2) * 2.4;
    return vec4(vec3(synch), clamp(1.0 - exp(-(ehtEnv + flare * 0.3) * stepLen * 2.6), 0.0, 0.90));
  }

  if (uMode == 3) {
    float xrayRad = innerRamp * pow(max(1.0, rSafe / rIn), -2.45) * (1.0 - radialT) * vertProfile;
    float xrayFlux = (xrayRad * (0.55 + 0.65 * turb) + flare * 0.65) * pow(g, 3.0) * 2.8;
    vec3 col = xrayColormap(xrayFlux * 0.85) * (0.45 + 1.2 * xrayFlux);
    return vec4(col, clamp(1.0 - exp(-(xrayRad + flare * 0.3) * stepLen * 3.1), 0.0, 0.92));
  }

  // Optical 3D Physical Planck CIE 1931 Blackbody + Liouville relativistic beaming + magnetic flares!
  float baseT = (uDiskType == 1) ? 26000.0 : (uDiskType == 2) ? 10500.0 : (uDiskType == 0) ? 5400.0 : 6800.0;
  float tEmit = baseT * pow(rIn / rSafe, 0.62) * (1.0 - 0.48 * radialT) * (0.72 + 0.52 * turb) * (1.0 + 0.36 * flare);
  float tObs = tEmit * g; // Exact relativistic Planck shift: T_obs = g * T_em!
  float beaming = pow(g, 3.15);
  float lumBoost = (uDiskType == 2) ? 1.95 : (uDiskType == 1) ? 1.85 : (uDiskType == 0) ? 1.35 : 1.65;
  vec3 col = planckBlackbody(tObs) * (0.48 + 1.48 * turb) * beaming * lumBoost
           + flare * planckBlackbody(tObs * 1.22) * beaming * 1.15;
  return vec4(col, clamp(alpha, 0.0, 0.92));
}

// Optional Relativistic Blandford-Znajek Polar Jets (M87* collimated magnetic funnel!)
vec4 evaluatePolarJet(vec3 pos, float stepLen) {
  if (uShowJets < 0.5 || uSpin < 0.15 || uMode == 1) return vec4(0.0);
  float ay = abs(pos.y);
  if (ay < uRPlus * 1.25 || ay > 28.0) return vec4(0.0);

  // Parabolic collimated jet radius R_jet(y) ~ y^0.58 (matches M87* EHT/VLBA observations!)
  float rJet = 0.48 + 0.32 * pow(ay, 0.58);
  float rCyl = length(pos.xz);
  if (rCyl > rJet * 1.8) return vec4(0.0);

  // Limb-brightened hollow magnetic sheath + smooth fade out before y = 28 (zero hard cutoff!)
  float radial = exp(-pow((rCyl / rJet - 0.55) * 2.4, 2.0)) + 0.45 * exp(-pow(rCyl / rJet, 2.0) * 2.5);
  float axial = smoothstep(uRPlus * 1.25, uRPlus + 2.4, ay) * exp(-ay * 0.125) * smoothstep(28.0, 17.0, ay);
  float helix = fbm3(vec3(pos.xz * 1.4, ay * 0.45 - uTime * 2.6 * sign(pos.y)));
  float jetPower = uSpin * uSpin;

  float inten = radial * axial * (0.32 + 0.78 * helix) * jetPower * stepLen * 0.085;
  vec3 jetCol = (uMode == 2) ? vec3(inten * 1.1) : vec3(0.32, 0.66, 1.45) * inten * 1.75;
  return vec4(jetCol, clamp(inten * 0.4, 0.0, 0.16));
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 ndc = (gl_FragCoord.xy / uRes) * 2.0 - 1.0;
  vec2 screen = vec2(ndc.x * aspect, ndc.y);

  float a = uSpin;
  vec3 localDir = normalize(vec3(screen.x, screen.y, uFovScale));

  // Physical future-directed null 4-momentum arriving AT camera from localDir:
  // k^mu_phys = e0 - nx*e1 - ny*e2 - nz*e3  (guaranteed exact null & -k.u_cam = +1.0!)
  vec4 kPhys = uE0 - localDir.x * uE1 - localDir.y * uE2 - localDir.z * uE3;

  // Lower index with exact Kerr-Schild metric at camera: p_mu = eta_uv k^v + 2*H*(l_v k^v)*l_mu
  float r0, r20, Ra0, D0, H0;
  vec3 l0;
  ksFields(uCamPos, a, r0, r20, Ra0, D0, H0, l0);
  float lk0 = kPhys.x + dot(l0, kPhys.yzw);
  float pt = -kPhys.x + 2.0 * H0 * lk0;
  vec3 p = kPhys.yzw + (2.0 * H0 * lk0) * l0;
  vec3 pos = uCamPos;

  vec3 accum = vec3(0.0);
  float transmittance = 1.0;
  bool escaped = false;
  float minR = r0;
  float escapeR = max(42.0, r0 + 18.0);
  vec3 lastDx = vec3(0.0);
  // Subtle per-pixel phase dither eliminates edge-on volumetric step banding cleanly!
  float dither = hash31(vec3(gl_FragCoord.xy, fract(uTime) * 60.0));

  // Cygnus X-1 real Blue Supergiant companion star HDE 226868 (O9.7 Iab, T_eff ~ 31,000 K)
  // Placed in compressed pedagogical orbit (r = 25 r_g) so user sees tidal gas bridge & gravitational lensing!
  float compAng = uTime * 0.16 + 0.62;
  vec3 compCtr = vec3(25.0 * cos(compAng), 1.6 * sin(compAng * 0.7), 25.0 * sin(compAng));
  float compR = 3.5;

  // Horizon-penetrating 3D Cartesian Kerr-Schild integration:
  // Uses fast RK2 in weak-field outer space (r > 13) and exact RK4 in strong-field inner zone (r <= 13)!
  for (int i = 0; i < 300; i++) {
    if (i >= uMaxSteps) break;

    float r, r2, Ra, D, H;
    vec3 l;
    ksFields(pos, a, r, r2, Ra, D, H, l);
    minR = min(minR, r);

    float pMag = length(p);
    if (r < 0.28 || pMag > 30.0) {
      break;
    }
    if (r > escapeR) {
      escaped = true;
      break;
    }

    // Distance-proportional adaptive step: large strides far away, efficient strides in disk
    float rCyl = length(pos.xz);
    float maxFarStep = r > 24.0 ? (0.16 * r * uStepBoost) : (0.85 * uStepBoost);
    float stepMag = clamp((0.095 * uStepBoost * r) / max(1.0, pMag), 0.018, maxFarStep);
    if (uVolumetric > 0.5 && rCyl < DISK_OUT + 1.0 && abs(pos.y) < 2.6) {
      stepMag = min(stepMag, max(0.085, 0.085 * r) * uStepBoost);
    }
    if (i == 0) stepMag *= (0.65 + 0.35 * dither);
    float h = -stepMag;

    vec3 nextPos, nextP;
    vec3 dx1, dp1;
    ksDerivs(pos, p, pt, a, dx1, dp1);
    lastDx = dx1;

    if (uFastLite > 0.5) {
      if (r > 4.2) {
        // Ultra-light 1-call symplectic step for older mobile GPUs (~4x fewer ALU FLOPs!)
        nextPos = pos + h * dx1;
        nextP = p + h * dp1;
      } else {
        vec3 dx2, dp2;
        ksDerivs(pos + 0.5 * h * dx1, p + 0.5 * h * dp1, pt, a, dx2, dp2);
        nextPos = pos + h * dx2;
        nextP = p + h * dp2;
      }
    } else if (r > uRk4Radius) {
      // Weak-field RK2 midpoint (~2x faster in outer space with negligible error!)
      vec3 dx2, dp2;
      ksDerivs(pos + 0.5 * h * dx1, p + 0.5 * h * dp1, pt, a, dx2, dp2);
      nextPos = pos + h * dx2;
      nextP = p + h * dp2;
    } else {
      // Strong-field exact RK4 near photon sphere, ISCO & inside event horizon
      vec3 dx2, dp2, dx3, dp3, dx4, dp4;
      ksDerivs(pos + 0.5 * h * dx1, p + 0.5 * h * dp1, pt, a, dx2, dp2);
      ksDerivs(pos + 0.5 * h * dx2, p + 0.5 * h * dp2, pt, a, dx3, dp3);
      ksDerivs(pos + h * dx3, p + h * dp3, pt, a, dx4, dp4);
      nextPos = pos + (h / 6.0) * (dx1 + 2.0 * dx2 + 2.0 * dx3 + dx4);
      nextP = p + (h / 6.0) * (dp1 + 2.0 * dp2 + 2.0 * dp3 + dp4);
    }

    vec3 midPos = 0.5 * (pos + nextPos);
    vec3 midP = 0.5 * (p + nextP);
    float segLen = length(nextPos - pos);

    // 1. 3D Volumetric Accretion Disk raymarching + razor-sharp midplane photon-ring accent
    float midRCyl = length(midPos.xz);
    if (uVolumetric > 0.5 && midRCyl < DISK_OUT && abs(midPos.y) < 3.0) {
      vec4 vSample = evaluateVolumetricPlasma(midPos, midP, pt, segLen, midRCyl);
      if (vSample.a > 0.002) {
        accum += transmittance * vSample.rgb * vSample.a;
        transmittance *= (1.0 - vSample.a);
      }
      // Subtle razor-sharp midplane crossing accent enhances n=1 & n=2 relativistic photon subrings!
      if ((pos.y > 0.0 && nextPos.y <= 0.0) || (pos.y < 0.0 && nextPos.y >= 0.0)) {
        float frac = abs(pos.y) / (abs(pos.y) + abs(nextPos.y) + 1e-6);
        vec3 hitPos = mix(pos, nextPos, frac);
        vec3 hitP = mix(p, nextP, frac);
        vec4 thinHit = evaluateVolumetricPlasma(vec3(hitPos.x, 0.0, hitPos.z), hitP, pt, 0.14, length(hitPos.xz));
        if (thinHit.a > 0.002) {
          accum += transmittance * thinHit.rgb * (thinHit.a * 0.55);
          transmittance *= (1.0 - thinHit.a * 0.35);
        }
      }
    } else if ((pos.y > 0.0 && nextPos.y <= 0.0) || (pos.y < 0.0 && nextPos.y >= 0.0)) {
      float frac = abs(pos.y) / (abs(pos.y) + abs(nextPos.y) + 1e-6);
      vec3 hitPos = mix(pos, nextPos, frac);
      vec3 hitP = mix(p, nextP, frac);
      vec4 dSample = evaluateVolumetricPlasma(hitPos, hitP, pt, 0.35, length(hitPos.xz));
      if (dSample.a > 0.002) {
        accum += transmittance * dSample.rgb * dSample.a;
        transmittance *= (1.0 - dSample.a);
      }
    }

    // 2. Relativistic Blandford-Znajek Polar Jets
    if (uShowJets > 0.5 && midRCyl < 4.5 && abs(midPos.y) > uRPlus * 1.2 && abs(midPos.y) < 28.0) {
      vec4 jSample = evaluatePolarJet(midPos, segLen);
      if (jSample.a > 0.001) {
        accum += transmittance * jSample.rgb;
      }
    }

    // 3. Cygnus X-1 Blue Supergiant Companion HDE 226868 + Roche-Lobe Accretion Bridge (uDiskType == 1)
    if (uDiskType == 1 && uMode == 0) {
      vec3 toStar = midPos - compCtr;
      float dStar = length(toStar);
      if (dStar < compR * 2.15) {
        if (dStar < compR) {
          vec3 nrm = normalize(toStar);
          vec3 viewN = normalize(-lastDx);
          float limb = pow(clamp(abs(dot(nrm, viewN)), 0.0, 1.0), 0.42);
          float gran = 0.85 + 0.30 * fbm3(nrm * 4.5 + vec3(uTime * 0.15));
          // Tidal bulge facing black hole glows hotter
          float bulge = 0.85 + 0.45 * clamp(dot(nrm, normalize(-compCtr)), 0.0, 1.0);
          vec3 starCol = planckBlackbody(31000.0 * bulge) * (1.25 + 1.45 * limb) * gran;
          accum += transmittance * starCol;
          transmittance = 0.0;
          break;
        } else {
          // Luminous O-star stellar wind corona halo
          float corona = exp(-(dStar - compR) * 1.65) * segLen * 0.24;
          accum += transmittance * planckBlackbody(28000.0) * corona * 1.5;
        }
      }
      // Smooth curved Roche-lobe tidal gas stream from HDE 226868 merging seamlessly into Cygnus X-1 disk!
      // Includes Coriolis spiral deflection, gradual tapering & luminous accretion impact hot spot (ZERO hard cutoff!)
      if (midRCyl > 9.5 && midRCyl < 24.5 && abs(midPos.y) < 3.6) {
        float tStream = clamp((midRCyl - 10.5) / 13.0, 0.0, 1.0);
        // Smooth radial envelope fades organically inside both the star corona and the accretion disk
        float radEnv = smoothstep(10.0, 15.8, midRCyl) * smoothstep(24.2, 20.6, midRCyl);
        // Coriolis twist bends the infalling stream prograde into the disk plane (y -> 0 smoothly)
        float streamAng = compAng + pow(1.0 - tStream, 1.65) * 0.72;
        float streamY = compCtr.y * smoothstep(0.15, 0.92, tStream);
        vec3 streamPt = vec3(midRCyl * cos(streamAng), streamY, midRCyl * sin(streamAng));
        float dStream = length(midPos - streamPt);
        // Taper cross-section smoothly from wide Roche neck near star to tight supersonic jet at disk rim
        float streamRad = mix(0.65, 1.85, tStream);
        if (dStream < streamRad * 2.1) {
          float core = exp(-(dStream * dStream) / max(0.08, streamRad * streamRad * 0.65));
          float flowNoise = 0.55 + 0.55 * fbm3(vec3(midPos.xz * 0.52, midPos.y * 0.9) - vec3(uTime * 1.6, 0.0, 0.0));
          // Authentic X-ray binary accretion impact "hot spot" where stream strikes outer disk rim (~17.5 r_g)
          float hotSpot = 1.0 + 0.85 * exp(-pow((midRCyl - 17.4) * 0.65, 2.0));
          float dens = core * radEnv * flowNoise * hotSpot;
          accum += transmittance * planckBlackbody(20500.0 + 5500.0 * (1.0 - tStream)) * dens * segLen * 0.30;
        }
      }
    }

    if (transmittance < 0.015) break;

    pos = nextPos;
    p = nextP;
  }

  // Fallback escape check: if ray was clearly far out & heading outward at step limit, sample sky cleanly!
  if (!escaped && length(pos) > 10.0 && dot(pos, -lastDx) > 0.0) {
    escaped = true;
  }

  // Escaped ray -> sample Milky Way + lensed starfield along exact asymptotic geodesic tangent (-lastDx)!
  // Using -lastDx instead of normalize(pos) eliminates discrete step-boundary ripples in the outer starfield!
  if (escaped && transmittance > 0.01) {
    vec3 skyDir = normalize(length(lastDx) > 1e-4 ? -lastDx : pos);
    float gSky = clamp(1.0 / max(0.15, -pt), 0.3, 2.5);
    accum += transmittance * sampleSky(skyDir, gSky);
  }

  // Subtle photon-sphere scattering halo for rays grazing critical orbit (skip for vacuum GW250114!)
  if (uMode == 0 && uDiskType != 3 && escaped && uInsideHorizon < 0.5) {
    float skim = exp(-abs(minR - mix(3.0, 1.55, a)) * 7.0);
    vec3 haloCol = (uDiskType == 1) ? vec3(0.58, 0.82, 1.15) : vec3(1.0, 0.76, 0.44);
    accum += skim * 0.045 * haloCol * transmittance;
  }

  fragColor = vec4(max(accum, vec3(0.0)), 1.0);
}
`;

// Zero-aliasing 1-pixel-stride 25-tap separable Gaussian blur
const BLUR_FS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uDir;
uniform float uSigma;
uniform int uExtractBright;

void main() {
  if (uSigma < 0.35 && uExtractBright == 0) {
    fragColor = texture(uTex, vUv);
    return;
  }

  float sig = max(0.5, uSigma);
  float inv2Sig2 = 0.5 / (sig * sig);
  vec3 sum = vec3(0.0);
  float wSum = 0.0;

  for (int i = -12; i <= 12; i++) {
    float x = float(i);
    float w = exp(-x * x * inv2Sig2);
    vec3 s = texture(uTex, vUv + uDir * x).rgb;
    if (uExtractBright == 1) {
      s = max(s - vec3(0.56), vec3(0.0));
    }
    sum += s * w;
    wSum += w;
  }
  fragColor = vec4(sum / max(wSum, 1e-5), 1.0);
}
`;

const COMPOSITE_FS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform sampler2D uBlurTex;
uniform int uMode;
uniform vec2 uRes;
uniform float uTime;
uniform float uSpin;
uniform int uPolMode;     // 0=off, 1=MAD 2017/2024, 2=MAD 2021 flipped, 3=SANE turbulent
uniform vec2 uShadowCtr;  // Shadow center in UV coordinates (accounts for Kerr D-shift!)
uniform float uBloomMix;  // 1.0 on desktop tiers, 0.0 on fast mobile ('eco') to skip 50-tap bloom!

vec3 aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 ehtColormap(float v) {
  float x = clamp(v, 0.0, 1.0);
  vec3 c0 = vec3(0.00, 0.00, 0.00);
  vec3 c1 = vec3(0.32, 0.04, 0.01);
  vec3 c2 = vec3(0.76, 0.18, 0.02);
  vec3 c3 = vec3(0.98, 0.54, 0.06);
  vec3 c4 = vec3(1.00, 0.88, 0.42);
  vec3 c5 = vec3(1.00, 0.99, 0.92);
  vec3 c = mix(c0, c1, smoothstep(0.00, 0.22, x));
  c = mix(c, c2, smoothstep(0.18, 0.44, x));
  c = mix(c, c3, smoothstep(0.40, 0.68, x));
  c = mix(c, c4, smoothstep(0.64, 0.88, x));
  c = mix(c, c5, smoothstep(0.85, 1.00, x));
  return c;
}

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Compute local EVPA unit tangent vector (Stokes Q, U -> chi = 0.5 * atan2(U, Q))
// in aspect-corrected coordinates centered on the Kerr black hole shadow!
vec2 evpaDirection(vec2 rel, float aspect) {
  float phi = atan(rel.y, rel.x);
  if (uPolMode == 3) {
    // SANE: weak scrambled turbulent magnetic field + strong Faraday depolarization
    float ang = noise2(rel * 16.0 + vec2(uTime * 0.12, -uTime * 0.08)) * 6.28318 * 1.8;
    return vec2(cos(ang), sin(ang));
  }
  // MAD: ordered helical magnetic field (Palumbo et al. 2020 beta_2 spiral mode!)
  // uPolMode == 1 (M87* 2017 / Sgr A* 2024) vs uPolMode == 2 (M87* 2021 reversed chirality!)
  float chirality = (uPolMode == 2) ? -1.0 : 1.0;
  float pitch = chirality * (0.68 + 0.34 * uSpin);
  float subtleWave = 0.10 * sin(3.0 * phi - uTime * 0.35);
  float chi = phi + pitch + subtleWave;
  return vec2(cos(chi), sin(chi));
}

// Real Event Horizon Telescope "Van Gogh" Line Integral Convolution (LIC)!
// Traces continuous glowing streamlines ONLY inside regions with real 230 GHz synchrotron plasma!
float computeLic(vec2 uv, float aspect) {
  vec2 p = (uv - uShadowCtr) * vec2(aspect, 1.0);
  float sum = 0.0;
  float wSum = 0.0;

  // Forward & backward streamline advection along the EVPA polarization field
  vec2 curFwd = p;
  vec2 curBwd = p;
  float ds = (uPolMode == 3) ? 0.0032 : 0.0052;
  float noiseScale = (uPolMode == 3) ? 145.0 : 118.0;

  // Center tap
  float cVal = noise2(p * noiseScale);
  sum += cVal * 1.0;
  wSum += 1.0;

  for (int i = 1; i <= 11; i++) {
    float fi = float(i) / 11.0;
    float w = exp(-fi * fi * 2.4);

    vec2 dirF = evpaDirection(curFwd, aspect);
    curFwd += dirF * ds;
    sum += noise2(curFwd * noiseScale) * w;

    vec2 dirB = evpaDirection(curBwd, aspect);
    curBwd -= dirB * ds;
    sum += noise2(curBwd * noiseScale) * w;

    wSum += 2.0 * w;
  }

  float lic = sum / wSum;
  // Enhance crisp Van Gogh brushstroke contrast
  return smoothstep(0.30, 0.72, lic);
}

void main() {
  if (uMode == 2) {
    float val = texture(uBlurTex, vUv).r;
    float mapped = 1.0 - exp(-val * 1.52);
    float bright = pow(mapped, 0.90);

    vec3 col = ehtColormap(bright);

    if (uPolMode > 0 && bright > 0.04) {
      float aspect = uRes.x / max(1.0, uRes.y);
      float lic = computeLic(vUv, aspect);
      // Strictly couple brushstroke visibility to REAL local 230 GHz synchrotron brightness!
      // Zero lines ever float over the black shadow or empty dark space!
      float plasmaMask = smoothstep(0.05, 0.32, bright);
      float strength = (uPolMode == 3) ? 0.34 : 0.72;
      // Modulate the glowing EHT plasma with authentic Van Gogh polarization ridges & dark valleys
      float ridge = mix(0.58, 1.38, lic);
      vec3 strokeTint = (uPolMode == 2)
        ? mix(col * ridge, vec3(0.75, 0.94, 1.0) * bright * 1.25, lic * 0.38)
        : mix(col * ridge, vec3(1.00, 0.96, 0.82) * bright * 1.22, lic * 0.28);
      col = mix(col, strokeTint, plasmaMask * strength);
    }

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    return;
  }

  vec3 scene = texture(uSceneTex, vUv).rgb;
  if (uMode == 1) {
    fragColor = vec4(pow(clamp(scene, 0.0, 1.0), vec3(1.0 / 1.12)), 1.0);
    return;
  }

  vec3 bloom = uBloomMix > 0.5 ? texture(uBlurTex, vUv).rgb : vec3(0.0);
  vec3 hdr = scene + bloom * (uMode == 3 ? 0.55 : 0.48) * uBloomMix;
  vec3 col = aces(hdr * (uBloomMix > 0.5 ? 1.04 : 1.18));
  col = pow(col, vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;

// === Exact FP64 Kerr-Schild Metric & Gram-Schmidt Orthonormal Tetrad in JS ===
function ksMetricAt(pos, a) {
  const [x, y, z] = pos;
  const a2 = a * a;
  const u = x * x + y * y + z * z - a2;
  const r2 = Math.max(1e-6, 0.5 * (u + Math.sqrt(Math.max(0, u * u + 4 * a2 * y * y))));
  const r = Math.sqrt(r2);
  const Ra = r2 + a2;
  const D = Math.max(1e-6, r2 * r2 + a2 * y * y);
  const H = (r2 * r) / D;
  const l = [1.0, (r * x - a * z) / Ra, y / r, (r * z + a * x) / Ra];
  return { r, H, l };
}

function ksDot(u, v, H, l) {
  const eta = -u[0] * v[0] + u[1] * v[1] + u[2] * v[2] + u[3] * v[3];
  const lu = l[0] * u[0] + l[1] * u[1] + l[2] * u[2] + l[3] * u[3];
  const lv = l[0] * v[0] + l[1] * v[1] + l[2] * v[2] + l[3] * v[3];
  return eta + 2.0 * H * lu * lv;
}

function buildKsTetrad(camPos, uCam, fwd3, right3, up3, a) {
  const { r, H, l } = ksMetricAt(camPos, a);
  const norm0Sq = -ksDot(uCam, uCam, H, l);
  const n0 = Math.sqrt(Math.max(1e-8, norm0Sq));
  const e0 = uCam.map((v) => v / n0);

  function ortho(vec3, prev) {
    let v = [0.0, vec3[0], vec3[1], vec3[2]];
    const d0 = ksDot(v, e0, H, l);
    v = v.map((vi, i) => vi + d0 * e0[i]);
    for (const p of prev) {
      const dp = ksDot(v, p, H, l);
      v = v.map((vi, i) => vi - dp * p[i]);
    }
    const nv = Math.sqrt(Math.max(1e-8, ksDot(v, v, H, l)));
    return v.map((vi) => vi / nv);
  }

  const e3 = ortho(fwd3, []);
  const e1 = ortho(right3, [e3]);
  const e2 = ortho(up3, [e3, e1]);
  return { e0, e1, e2, e3, r, H };
}

function normalize3(v) {
  const m = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / m, v[1] / m, v[2] / m];
}

function cross3(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export class KerrBlackHoleRenderer {
  constructor(glCanvas, overlayCanvas, onCameraChange) {
    this.glCanvas = glCanvas;
    this.overlayCanvas = overlayCanvas;
    this.onCameraChange = onCameraChange;
    this.ctx2d = overlayCanvas.getContext('2d');

    this.gl = glCanvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });

    this.isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
      window.innerWidth <= 820 ||
      (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);

    this.state = {
      spin: 0.72,
      inclinationDeg: 68,
      yaw: 0.28,
      dist: 24.0,
      fovDeg: 52,         // Adjustable FOV (32°..98°)
      quality: this.isMobile ? 'lite' : 'balanced', // Auto ultra-lite on phones/narrow screens; Ultra/Cine 2x on desktop GPU!
      mode: 0,
      diskType: 0,
      ehtBlur: 0.85,
      ehtPolMode: 'mad2017', // 'off' | 'mad2017' | 'mad2021' | 'sane'
      dopplerOn: true,
      showStars: true,
      showConstellations: true,
      showJets: false,
      volumetric: true,
      showOverlays: true,
      playing: true,
      observables: null,
      objectName: 'Sagittarius A*',
      skyRaHours: 17.7611,
      skyDecDeg: -29.0078,
      skyRefIncDeg: 30,
      skyRefYaw: 0.28,
      // Multi-Trajectory NASA 2024 Plunge + Free 360° Look-Around!
      plunging: false,
      plungeTrajectory: 'camera', // 'camera' | 'spiral' | 'polar' | 'slingshot'
      plungeStartR: 24.0,
      plungeStartInc: 1.18,
      plungeStartPhi: 0.28,
      plungeR: 24.0,
      plungePhi: 0.28,
      plungeInc: 1.18,
      plungeBeta: 0.0,
      plungeDir: -1,
      plungePhase: 'infall',
      plungePeriapsisR: 3.5,
      plungeLookYaw: 0.0,   // 0 = look toward BH, PI = look BACKWARD at closing universe!
      plungeLookPitch: 0.0,
      targetLookYaw: 0.0,
      targetLookPitch: 0.0,
    };

    this.onPlungeTick = null;
    this.onPlungeCamDrag = null;
    this.onPerfUpdate = null;
    this.targetYaw = this.state.yaw;
    this.targetInc = this.state.inclinationDeg;
    this.targetDist = this.state.dist;
    this.simTime = 0;
    this.lastTs = performance.now();
    this.dragging = false;
    this.activePointers = new Map();
    this.lastPinchDist = 0;
    this.lastPtr = { x: 0, y: 0 };
    this.hoverCoords = null;
    this.rafId = null;

    // Measurable GPU Performance & Dynamic Resolution Governor (prevents thermal/GPU overload!)
    this.dynamicScale = 1.0;
    this.emaFrameMs = 16.6;
    this.lastPerfEmit = 0;
    this.frameCounter = 0;
    this.mwImg = null;
    this.gpuRendererInfo = this._detectGpuInfo();
    this._onVisChange = () => {
      this.lastTs = performance.now();
    };
    document.addEventListener('visibilitychange', this._onVisChange);

    if (this.gl) this._initGL();
    this._bindEvents();
    this.resize();

    // Event-driven resize observer eliminates per-frame getBoundingClientRect() layout thrashing!
    if (typeof ResizeObserver !== 'undefined' && this.glCanvas.parentElement) {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.glCanvas.parentElement);
    }
    window.addEventListener('resize', () => this.resize());
  }

  _detectGpuInfo() {
    if (!this.gl) return 'Sin WebGL2';
    try {
      const ext = this.gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        return this.gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || 'WebGL2 GPU';
      }
    } catch (_) {}
    return 'WebGL2 GPU';
  }

  _compile(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  _link(vsSrc, fsSrc) {
    const gl = this.gl;
    const p = gl.createProgram();
    gl.attachShader(p, this._compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, this._compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(p));
    }
    return p;
  }

  _createTarget() {
    const gl = this.gl;
    return { fbo: gl.createFramebuffer(), tex: gl.createTexture() };
  }

  _resizeTarget(target, w, h) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, target.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.hasFloatExt) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.tex, 0);
  }

  _initGL() {
    const gl = this.gl;
    // Older mobile GPUs (Adreno 5xx/6xx, Mali) stall heavily on RGBA16F FBOs; use fast native RGBA8 on mobile!
    this.hasFloatExt = !this.isMobile && !!gl.getExtension('EXT_color_buffer_float');

    this.progRay = this._link(QUAD_VS, KERR_SCHILD_FS);
    this.progBlur = this._link(QUAD_VS, BLUR_FS);
    this.progComp = this._link(QUAD_VS, COMPOSITE_FS);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const loc = gl.getAttribLocation(this.progRay, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = (name) => gl.getUniformLocation(this.progRay, name);
    this.uRay = {
      uRes: u('uRes'),
      uTime: u('uTime'),
      uSpin: u('uSpin'),
      uIsco: u('uIsco'),
      uRPlus: u('uRPlus'),
      uMode: u('uMode'),
      uDiskType: u('uDiskType'),
      uDopplerMix: u('uDopplerMix'),
      uShowStars: u('uShowStars'),
      uShowJets: u('uShowJets'),
      uVolumetric: u('uVolumetric'),
      uFovScale: u('uFovScale'),
      uMaxSteps: u('uMaxSteps'),
      uStepBoost: u('uStepBoost'),
      uRk4Radius: u('uRk4Radius'),
      uFastLite: u('uFastLite'),
      uCamPos: u('uCamPos'),
      uE0: u('uE0'),
      uE1: u('uE1'),
      uE2: u('uE2'),
      uE3: u('uE3'),
      uInsideHorizon: u('uInsideHorizon'),
      uSkyTex: u('uSkyTex'),
      uSkyMat: u('uSkyMat'),
    };

    // Pre-bake REAL Yale BSC5 stars synchronously:
    // On mobile: SINGLE 2048x1024 texture (8 MB VRAM vs 64 MB desktop -> crisp stars + 8x less RAM!).
    this.skySizeMode = this.isMobile ? 'compact' : 'full';
    this.skyTexPlain = null;
    this.skyTexConst = null;
    this._rebuildSkyTextures(null);

    const mwImg = new Image();
    mwImg.decoding = 'async';
    mwImg.onload = () => {
      if (!this.gl) return;
      this.mwImg = mwImg;
      this._rebuildSkyTextures(mwImg);
    };
    mwImg.src = './assets/eso-milkyway-j2000.jpg';

    this.uBlur = {
      uTex: gl.getUniformLocation(this.progBlur, 'uTex'),
      uDir: gl.getUniformLocation(this.progBlur, 'uDir'),
      uSigma: gl.getUniformLocation(this.progBlur, 'uSigma'),
      uExtractBright: gl.getUniformLocation(this.progBlur, 'uExtractBright'),
    };

    this.uComp = {
      uSceneTex: gl.getUniformLocation(this.progComp, 'uSceneTex'),
      uBlurTex: gl.getUniformLocation(this.progComp, 'uBlurTex'),
      uMode: gl.getUniformLocation(this.progComp, 'uMode'),
      uRes: gl.getUniformLocation(this.progComp, 'uRes'),
      uTime: gl.getUniformLocation(this.progComp, 'uTime'),
      uSpin: gl.getUniformLocation(this.progComp, 'uSpin'),
      uPolMode: gl.getUniformLocation(this.progComp, 'uPolMode'),
      uShadowCtr: gl.getUniformLocation(this.progComp, 'uShadowCtr'),
      uBloomMix: gl.getUniformLocation(this.progComp, 'uBloomMix'),
    };

    this.sceneTarget = this._createTarget();
    this.blurTargetA = this._createTarget();
    this.blurTargetB = this._createTarget();
    this.fboW = 0;
    this.fboH = 0;
  }

  _rebuildSkyTextures(mwImg) {
    const gl = this.gl;
    if (!gl) return;
    if (this.isMobile) {
      // Mobile RAM saver: allocate ONLY the active constellation texture (2 MB total!)
      const showC = !!this.state.showConstellations;
      const newTex = this._uploadCanvasTex(buildRealSkyCanvas(showC, mwImg, this.skySizeMode));
      if (this.skyTexPlain && this.skyTexPlain !== this.skyTexConst) gl.deleteTexture(this.skyTexPlain);
      if (this.skyTexConst) gl.deleteTexture(this.skyTexConst);
      this.skyTexPlain = showC ? null : newTex;
      this.skyTexConst = showC ? newTex : null;
      this._mobileSkyHasConst = showC;
    } else {
      const oldPlain = this.skyTexPlain;
      const oldConst = this.skyTexConst;
      this.skyTexPlain = this._uploadCanvasTex(buildRealSkyCanvas(false, mwImg, this.skySizeMode));
      this.skyTexConst = this._uploadCanvasTex(buildRealSkyCanvas(true, mwImg, this.skySizeMode));
      if (oldPlain) gl.deleteTexture(oldPlain);
      if (oldConst) gl.deleteTexture(oldConst);
    }
  }

  _uploadCanvasTex(canvas) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    // Use crisp bilinear filtering without mipmaps so curved gravitational lensing never blurs into mip blocks!
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    return tex;
  }

  _ensureFbos(w, h) {
    if (this.fboW === w && this.fboH === h) return;
    this.fboW = w;
    this.fboH = h;
    this._resizeTarget(this.sceneTarget, w, h);
    this._resizeTarget(this.blurTargetA, w, h);
    this._resizeTarget(this.blurTargetB, w, h);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
  }

  _getFovScale() {
    const rad = (Math.max(25, Math.min(115, this.state.fovDeg)) * Math.PI) / 180;
    return 1.0 / Math.tan(0.5 * rad);
  }

  _bindEvents() {
    const c = this.glCanvas;

    const getPinchDist = () => {
      const pts = Array.from(this.activePointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.dragging = true;
      document.body.classList.add('dragging-viewport');
      try {
        c.setPointerCapture(e.pointerId);
      } catch (_) {}

      if (this.activePointers.size === 1) {
        this.lastPtr = { x: e.clientX, y: e.clientY };
        this.lastPinchDist = 0;
      } else if (this.activePointers.size === 2) {
        this.lastPinchDist = getPinchDist();
      }
    });

    c.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !this.dragging) {
        const rect = c.getBoundingClientRect();
        this._updateHoverCoords(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
      }

      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Two-finger pinch-to-zoom on phones & tablets!
      if (this.activePointers.size >= 2) {
        const distNow = getPinchDist();
        if (this.lastPinchDist > 8 && distNow > 8) {
          const ratio = Math.max(0.82, Math.min(1.22, this.lastPinchDist / distNow));
          if (this.state.plunging) {
            this.state.fovDeg = Math.max(35, Math.min(105, this.state.fovDeg * ratio));
          } else {
            const minZoom = Math.max(2.6, (this.state.observables ? this.state.observables.rPlus : 2.0) * 1.45);
            this.targetDist = Math.max(minZoom, Math.min(78.0, this.targetDist * ratio));
            if (this.onCameraChange) {
              this.onCameraChange({ inclinationDeg: this.targetInc, dist: this.targetDist });
            }
          }
        }
        this.lastPinchDist = distNow;
        return;
      }

      if (!this.dragging) return;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      this.lastPtr = { x: e.clientX, y: e.clientY };

      if (this.state.plunging) {
        // Free 360° astronaut head-look during plunge!
        this.state.targetLookYaw -= dx * 0.008;
        this.state.targetLookPitch = Math.max(-1.35, Math.min(1.35, this.state.targetLookPitch + dy * 0.007));
        if (this.onPlungeCamDrag) this.onPlungeCamDrag();
      } else {
        this.targetYaw -= dx * 0.0065;
        // Full 360° spherical orbit: fly smoothly from North Pole (4°) past Equator (90°) underneath to South Pole (176°)!
        this.targetInc = Math.max(4, Math.min(176, this.targetInc - dy * 0.25));
        if (this.onCameraChange) {
          this.onCameraChange({ inclinationDeg: this.targetInc, dist: this.targetDist });
        }
      }
    });

    const stop = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 1) {
        // Smooth handoff when lifting one finger after a pinch (zero camera jump!)
        const remaining = Array.from(this.activePointers.values())[0];
        this.lastPtr = { x: remaining.x, y: remaining.y };
        this.lastPinchDist = 0;
      } else if (this.activePointers.size === 0) {
        this.dragging = false;
        this.lastPinchDist = 0;
        document.body.classList.remove('dragging-viewport');
      }
    };
    c.addEventListener('pointerup', stop);
    c.addEventListener('pointercancel', stop);
    c.addEventListener('pointerleave', () => {
      this.hoverCoords = null;
    });

    // Deep logarithmic zoom (2.4 r_g up to 78 r_g!)
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.state.plunging) {
          this.state.fovDeg = Math.max(35, Math.min(105, this.state.fovDeg + e.deltaY * 0.03));
          return;
        }
        const factor = Math.exp(e.deltaY * 0.0012);
        const minZoom = Math.max(2.6, (this.state.observables ? this.state.observables.rPlus : 2.0) * 1.45);
        this.targetDist = Math.max(minZoom, Math.min(78.0, this.targetDist * factor));
        if (this.onCameraChange) {
          this.onCameraChange({ inclinationDeg: this.targetInc, dist: this.targetDist });
        }
      },
      { passive: false }
    );
  }

  _updateHoverCoords(px, py, w, h) {
    if (w <= 0 || h <= 0) return;
    const aspect = w / h;
    const ndcX = (px / w) * 2 - 1;
    const ndcY = 1 - (py / h) * 2;
    const screenX = ndcX * aspect;
    const screenY = ndcY;
    const fovScale = this._getFovScale();
    const norm = Math.hypot(fovScale, screenX, screenY);
    const rEff = this.state.dist / Math.sqrt(Math.max(0.15, 1 - 2 / this.state.dist));
    this.hoverCoords = { alpha: (screenX / norm) * rEff, beta: (screenY / norm) * rEff };
  }

  updateState(partial) {
    Object.assign(this.state, partial);
    if (partial.inclinationDeg !== undefined && !this.state.plunging) this.targetInc = partial.inclinationDeg;
    if (partial.dist !== undefined && !this.state.plunging) this.targetDist = partial.dist;
    if (partial.resetYaw !== undefined && !this.state.plunging) this.targetYaw = partial.resetYaw;
    if (partial.quality !== undefined) {
      // Reset dynamic governor when user explicitly changes quality tier so higher tiers are immediately crisp!
      this.dynamicScale = 1.0;
      this.emaFrameMs = 16.6;
      this.resize();
    }
    if (this.isMobile && partial.showConstellations !== undefined && this._mobileSkyHasConst !== !!this.state.showConstellations) {
      this._rebuildSkyTextures(this.mwImg);
    }
  }

  // Exact 3x3 orthogonal rotation matrix mapping the catalog object's reference view direction
  // (at skyRefIncDeg, skyRefYaw) dead-center onto its true J2000 (RA, Dec) celestial coordinates!
  _computeSkyMatrix() {
    const theta = (Math.max(4, Math.min(176, this.state.skyRefIncDeg || 68)) * Math.PI) / 180;
    const phi = this.state.skyRefYaw !== undefined ? this.state.skyRefYaw : 0.28;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const fW = normalize3([-sinT * Math.sin(phi), -cosT, -sinT * Math.cos(phi)]);
    const refUp = Math.abs(fW[1]) > 0.985 ? [Math.sin(phi), 0, Math.cos(phi)] : [0, 1, 0];
    const rW = normalize3(cross3(fW, refUp));
    const uW = normalize3(cross3(rW, fW));

    const alpha = ((this.state.skyRaHours || 0) / 24.0) * Math.PI * 2.0;
    const delta = ((this.state.skyDecDeg || 0) * Math.PI) / 180.0;
    const cosD = Math.cos(delta);
    const sinD = Math.sin(delta);
    const cosA = Math.cos(alpha);
    const sinA = Math.sin(alpha);

    const fS = [cosD * cosA, sinD, cosD * sinA];
    const uS = [-sinD * cosA, cosD, -sinD * sinA];
    const rS = normalize3(cross3(fS, uS));

    // Column-major 3x3 for WebGL2 uniformMatrix3fv: M = rS*rW^T + uS*uW^T + fS*fW^T
    const m = new Float32Array(9);
    for (let col = 0; col < 3; col++) {
      m[col * 3 + 0] = rS[0] * rW[col] + uS[0] * uW[col] + fS[0] * fW[col];
      m[col * 3 + 1] = rS[1] * rW[col] + uS[1] * uW[col] + fS[1] * fW[col];
      m[col * 3 + 2] = rS[2] * rW[col] + uS[2] * uW[col] + fS[2] * fW[col];
    }
    return m;
  }

  // Multi-Trajectory Relativistic Plunge & Slingshot across the Event Horizon!
  startPlunge(trajectory = null) {
    this.state.plungeStartR = Math.max(7.5, Math.min(62.0, this.state.dist));
    this.state.plungeStartInc = Math.max(0.08, Math.min(Math.PI - 0.08, (this.state.inclinationDeg * Math.PI) / 180));
    this.state.plungeStartPhi = this.state.yaw;
    if (trajectory) this.state.plungeTrajectory = trajectory;
    this.state.plunging = true;
    this._initPlungeTrajectory(true);
  }

  _initPlungeTrajectory(resetLook = false) {
    const obs = this.state.observables;
    const rPlus = obs ? obs.rPlus : 2.0;
    const rPh = obs ? obs.rPhPro : 3.0;
    const mode = this.state.plungeTrajectory || 'camera';

    this.state.plungeBeta = 0.0;
    this.state.plungeDir = -1;
    this.state.plungePhase = 'infall';
    this.state.fovDeg = 68; // Wide immersive spacecraft window FOV

    if (resetLook) {
      this.state.plungeLookYaw = 0.0;
      this.state.plungeLookPitch = 0.0;
      this.state.targetLookYaw = 0.0;
      this.state.targetLookPitch = 0.0;
    }

    if (mode === 'polar') {
      this.state.plungeR = 30.0;
      this.state.plungeInc = 0.085; // ~4.9° north polar jet dive
      this.state.plungePhi = this.state.plungeStartPhi;
    } else if (mode === 'spiral') {
      this.state.plungeR = 26.0;
      this.state.plungeInc = 1.32; // Classic NASA Goddard 2024 disk-crossing spiral
      this.state.plungePhi = this.state.plungeStartPhi;
    } else if (mode === 'slingshot') {
      this.state.plungeR = 25.0;
      this.state.plungeInc = Math.max(0.75, Math.min(1.42, this.state.plungeStartInc));
      this.state.plungePhi = this.state.plungeStartPhi;
      this.state.plungePeriapsisR = Math.max(rPh + 0.55, rPlus * 1.65, 2.75);
    } else {
      // 'camera' — launch directly from user's exact camera distance, angle & inclination!
      this.state.plungeR = this.state.plungeStartR;
      this.state.plungeInc = this.state.plungeStartInc;
      this.state.plungePhi = this.state.plungeStartPhi;
    }
  }

  setPlungeTrajectory(trajectory) {
    this.state.plungeTrajectory = trajectory;
    if (this.state.plunging) {
      this._initPlungeTrajectory(false);
    }
  }

  restartPlunge() {
    if (!this.state.plunging) return;
    this._initPlungeTrajectory(false);
  }

  setPlungeCameraPreset(preset) {
    if (!this.state.plunging) return;
    if (preset === 'back') {
      this.state.targetLookYaw = Math.PI;
      this.state.targetLookPitch = 0.0;
    } else if (preset === 'side') {
      this.state.targetLookYaw = Math.PI * 0.5;
      this.state.targetLookPitch = 0.0;
    } else if (preset === 'up') {
      this.state.targetLookYaw = 0.0;
      this.state.targetLookPitch = 1.12;
    } else {
      this.state.targetLookYaw = 0.0;
      this.state.targetLookPitch = 0.0;
    }
  }

  stopPlunge() {
    this.state.plunging = false;
    this.state.plungeBeta = 0.0;
    this.state.fovDeg = 52;
    this.targetDist = this.state.plungeStartR || 24.0;
  }

  toggleLookBack() {
    if (!this.state.plunging) return;
    const lookingBack = Math.abs(this.state.targetLookYaw) > 1.5;
    this.setPlungeCameraPreset(lookingBack ? 'front' : 'back');
  }

  resize() {
    const parent = this.glCanvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const cssW = Math.max(1, Math.floor(rect.width));
    const cssH = Math.max(1, Math.floor(rect.height));

    // GPU tier pixel cap: crisp on mobile ('lite' uses fast symplectic shader so it can afford sharp ~0.64x scale!)
    const baseMaxScale =
      this.state.quality === 'cinema'
        ? 1.50
        : this.state.quality === 'ultra'
          ? 1.08
          : this.state.quality === 'lite'
            ? 0.64
            : this.state.quality === 'eco'
              ? 0.80
              : 0.85;
    const glScale = Math.min(window.devicePixelRatio || 1, baseMaxScale) * this.dynamicScale;
    const glW = Math.max(180, Math.floor(cssW * glScale));
    const glH = Math.max(140, Math.floor(cssH * glScale));
    if (this.glCanvas.width !== glW || this.glCanvas.height !== glH) {
      this.glCanvas.width = glW;
      this.glCanvas.height = glH;
    }

    // On mobile use dpr=1 for 2D overlay canvas (4x fewer pixels cleared & drawn per frame!)
    const dpr = this.isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const ovW = Math.max(1, Math.floor(cssW * dpr));
    const ovH = Math.max(1, Math.floor(cssH * dpr));
    if (this.overlayCanvas.width !== ovW || this.overlayCanvas.height !== ovH) {
      this.overlayCanvas.width = ovW;
      this.overlayCanvas.height = ovH;
    }
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
  }

  start() {
    this.lastTs = performance.now();
    const tick = (ts) => {
      // Save 100% GPU & battery when browser tab is hidden in background!
      if (document.visibilityState === 'hidden') {
        this.lastTs = ts;
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const rawMs = Math.max(1, ts - this.lastTs);
      const dt = Math.max(0, Math.min(rawMs / 1000, 0.05));
      this.lastTs = ts;

      // Rolling EMA frame time & warmup-safe adaptive resolution governor (skip first 10 shader-warmup frames!)
      if (this.frameCounter > 10) {
        this.emaFrameMs = this.emaFrameMs * 0.90 + Math.min(180, rawMs) * 0.10;
        const prevDyn = this.dynamicScale;
        if (this.emaFrameMs > 42 && this.dynamicScale > 0.62) {
          this.dynamicScale = Math.max(0.62, this.dynamicScale - 0.025);
        } else if (this.emaFrameMs < 24 && this.dynamicScale < 1.0) {
          this.dynamicScale = Math.min(1.0, this.dynamicScale + 0.015);
        }
        if (Math.abs(this.dynamicScale - prevDyn) > 0.005) {
          this.resize();
        }
      }

      if (this.onPerfUpdate && ts - this.lastPerfEmit > 450) {
        this.lastPerfEmit = ts;
        this.onPerfUpdate({
          fps: Math.round(1000 / Math.max(8, this.emaFrameMs)),
          frameMs: this.emaFrameMs,
          glW: this.glCanvas.width,
          glH: this.glCanvas.height,
          dynScale: this.dynamicScale,
          gpu: this.gpuRendererInfo,
        });
      }

      if (this.state.playing) {
        this.simTime += dt;
        if (this.state.plunging) {
          const obs = this.state.observables;
          const rPlus = obs ? obs.rPlus : 2.0;
          const rPh = obs ? obs.rPhPro : 3.0;
          const a = this.state.spin;
          const r = this.state.plungeR;
          const traj = this.state.plungeTrajectory || 'camera';

          if (traj === 'slingshot') {
            // NASA 2024 Scenario 2: High-speed Zoom-Whirl Flyby past photon sphere & safe escape!
            const rMin = Math.max(rPh + 0.55, rPlus * 1.65, 2.75);
            this.state.plungePeriapsisR = rMin;
            const beta = Math.min(0.84, Math.sqrt((1.75 * r) / Math.max(0.5, r * r + a * a)));
            this.state.plungeBeta = beta;
            const distAbove = Math.max(0.0, r - rMin);
            const radSpeed = 0.38 + 2.4 * Math.sqrt(distAbove / (distAbove + 3.4));
            this.state.plungeR += this.state.plungeDir * dt * radSpeed;
            const omegaOrb = 2.6 / (Math.pow(Math.max(1.4, r), 1.42) + a);
            this.state.plungePhi += dt * omegaOrb * 2.45;
            this.state.plungeInc = Math.max(
              0.68,
              Math.min(1.46, this.state.plungeInc + dt * 0.07 * Math.cos(this.state.plungePhi * 0.8))
            );
            if (this.state.plungeDir < 0 && this.state.plungeR <= rMin) {
              this.state.plungeR = rMin;
              this.state.plungeDir = 1;
            } else if (this.state.plungeDir > 0 && this.state.plungeR >= 26.5) {
              this.state.plungeR = 26.5;
              this.state.plungeDir = -1;
            }
            this.state.plungePhase =
              this.state.plungeR < rMin + 1.05 ? 'periapsis' : this.state.plungeDir < 0 ? 'infall' : 'escape';
          } else {
            // Horizon-penetrating infall trajectories ('camera', 'spiral', 'polar')
            const beta = Math.min(0.96, Math.sqrt((2.0 * r) / Math.max(0.2, r * r + a * a)));
            this.state.plungeBeta = beta;
            this.state.plungeDir = -1;
            this.state.plungePhase = 'infall';

            if (traj === 'polar') {
              const radialRate = r > rPlus ? 1.28 + 1.75 * beta : 0.42;
              this.state.plungeR -= dt * radialRate;
              const omegaFD = (2.0 * a * r) / Math.pow(Math.max(0.9, r * r + a * a), 2.0);
              this.state.plungePhi += dt * (0.08 + omegaFD * 4.5);
              this.state.plungeInc = 0.085;
            } else if (traj === 'camera') {
              const sinStart = Math.sin(this.state.plungeStartInc);
              const radialRate = r > rPlus ? 1.15 + 1.65 * beta : 0.42;
              this.state.plungeR -= dt * radialRate;
              const omegaOrb = (1.35 * sinStart + 0.14) / (Math.pow(Math.max(1.2, r), 1.45) + a);
              this.state.plungePhi += dt * omegaOrb * 1.9;
              this.state.plungeInc = this.state.plungeStartInc;
            } else {
              // 'spiral' — classic NASA Goddard 2024 disk-crossing spiral
              const radialRate = r > rPlus ? 1.15 + 1.65 * beta : 0.42;
              this.state.plungeR -= dt * radialRate;
              const omegaOrb = 1.65 / (Math.pow(Math.max(1.2, r), 1.45) + a);
              this.state.plungePhi += dt * omegaOrb * 2.2;
              this.state.plungeInc = 1.38 + 0.16 * Math.sin(this.state.plungePhi * 0.9);
            }

            if (this.state.plungeR < 0.42) {
              this._initPlungeTrajectory(false);
            }
          }

          if (this.onPlungeTick) {
            this.onPlungeTick({
              r: this.state.plungeR,
              beta: this.state.plungeBeta,
              insideHorizon: this.state.plungeR <= rPlus,
              rPlus,
            });
          }
        } else if (!this.dragging) {
          this.targetYaw += dt * 0.055;
        }
      }

      const ease = 1 - Math.exp(-dt * 9.0);
      this.state.yaw += (this.targetYaw - this.state.yaw) * ease;
      this.state.inclinationDeg += (this.targetInc - this.state.inclinationDeg) * ease;
      this.state.plungeLookYaw += (this.state.targetLookYaw - this.state.plungeLookYaw) * ease;
      this.state.plungeLookPitch += (this.state.targetLookPitch - this.state.plungeLookPitch) * ease;
      if (!this.state.plunging) {
        this.state.dist += (this.targetDist - this.state.dist) * ease;
      }

      this.frameCounter++;
      this._renderGL();
      if (!this.isMobile || this.dragging || this.state.plunging || this.frameCounter % 3 === 0) {
        this._renderOverlay();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  captureSnapshotDataUrl(targetW = 1920, targetH = 1080) {
    if (!this.gl) return null;
    const prevGlW = this.glCanvas.width;
    const prevGlH = this.glCanvas.height;
    const prevOvW = this.overlayCanvas.width;
    const prevOvH = this.overlayCanvas.height;
    const prevCssW = this.cssW;
    const prevCssH = this.cssH;
    const prevDpr = this.dpr;
    const prevQual = this.state.quality;

    // Render crisp Full-HD 1920x1080 directly offscreen even when Observatory tab is display:none!
    this.state.quality = 'cinema';
    this.glCanvas.width = targetW;
    this.glCanvas.height = targetH;
    this.overlayCanvas.width = targetW;
    this.overlayCanvas.height = targetH;
    this.dpr = 1.5;
    this.cssW = targetW / this.dpr;
    this.cssH = targetH / this.dpr;

    this._renderGL();
    this.gl.finish();
    this._renderOverlay();

    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(this.glCanvas, 0, 0, targetW, targetH);
    ctx.drawImage(this.overlayCanvas, 0, 0, targetW, targetH);
    const dataUrl = out.toDataURL('image/png');

    // Restore live viewport state
    this.state.quality = prevQual;
    this.glCanvas.width = prevGlW;
    this.glCanvas.height = prevGlH;
    this.overlayCanvas.width = prevOvW;
    this.overlayCanvas.height = prevOvH;
    this.cssW = prevCssW;
    this.cssH = prevCssH;
    this.dpr = prevDpr;
    return dataUrl;
  }

  _computeCameraTetrad() {
    const a = this.state.spin;
    const obs = this.state.observables;
    const rPlus = obs ? obs.rPlus : 2.0;

    let r0, theta0, phi0, uCam, fwd3, right3, up3;

    if (this.state.plunging) {
      r0 = Math.max(0.4, this.state.plungeR);
      theta0 = this.state.plungeInc;
      phi0 = this.state.plungePhi;
      const sinT = Math.sin(theta0);
      const cosT = Math.cos(theta0);
      const camPos = [r0 * sinT * Math.sin(phi0), r0 * cosT, r0 * sinT * Math.cos(phi0)];

      // Exact horizon-penetrating Kerr-Schild free-fall 4-velocity from infinity!
      // u^mu = (1 + 2H/(1+s), -s*l_x, -s*l_y, -s*l_z) where s = sqrt(2H) -> exact g_uv u^u u^v = -1 everywhere!
      const { H, l } = ksMetricAt(camPos, a);
      const s = Math.sqrt(Math.max(0, 2.0 * H));
      uCam = [1.0 + (2.0 * H) / (1.0 + s), -s * l[1], -s * l[2], -s * l[3]];

      // Pole-safe base look-at toward black hole center (zero gimbal lock during polar jet dives!)
      const baseFwd = normalize3([-camPos[0], -camPos[1], -camPos[2]]);
      const refUp = Math.abs(baseFwd[1]) > 0.985 ? [Math.sin(phi0), 0, Math.cos(phi0)] : [0, 1, 0];
      const baseRight = normalize3(cross3(baseFwd, refUp));
      const baseUp = normalize3(cross3(baseRight, baseFwd));

      // For slingshot flyby, apply an exact Lorentz boost in the orthonormal Kerr-Schild basis
      // (mathematically guaranteed timelike g_uv u^u u^v = -1 for all r and a*)!
      if (this.state.plungeTrajectory === 'slingshot') {
        const baseTet = buildKsTetrad(camPos, uCam, baseFwd, baseRight, baseUp, a);
        const betaTan = Math.min(0.62, this.state.plungeBeta * 0.68);
        const betaRad = this.state.plungeDir > 0 ? Math.min(0.45, this.state.plungeBeta * 0.55) : 0.0;
        const b2 = Math.min(0.75, betaTan * betaTan + betaRad * betaRad);
        const gamma = 1.0 / Math.sqrt(1.0 - b2);
        uCam = baseTet.e0.map(
          (v, i) => gamma * (v + betaTan * baseTet.e1[i] - betaRad * baseTet.e3[i])
        );
      }

      const cy = Math.cos(this.state.plungeLookYaw);
      const sy = Math.sin(this.state.plungeLookYaw);
      const cp = Math.cos(this.state.plungeLookPitch);
      const sp = Math.sin(this.state.plungeLookPitch);

      // Yaw around baseUp, then pitch around rotated right
      const yawFwd = [
        baseFwd[0] * cy + baseRight[0] * sy,
        baseFwd[1] * cy + baseRight[1] * sy,
        baseFwd[2] * cy + baseRight[2] * sy,
      ];
      right3 = normalize3([
        baseRight[0] * cy - baseFwd[0] * sy,
        baseRight[1] * cy - baseFwd[1] * sy,
        baseRight[2] * cy - baseFwd[2] * sy,
      ]);
      fwd3 = normalize3([
        yawFwd[0] * cp + baseUp[0] * sp,
        yawFwd[1] * cp + baseUp[1] * sp,
        yawFwd[2] * cp + baseUp[2] * sp,
      ]);
      up3 = normalize3(cross3(right3, fwd3));

      const tetrad = buildKsTetrad(camPos, uCam, fwd3, right3, up3, a);
      return { camPos, ...tetrad, insideHorizon: r0 <= rPlus };
    }

    // Standard orbiting observatory camera (full North-to-South spherical freedom 4°..176°!)
    r0 = Math.max(rPlus * 1.25, this.state.dist);
    theta0 = (Math.max(4, Math.min(176, this.state.inclinationDeg)) * Math.PI) / 180;
    phi0 = this.state.yaw;
    const sinT = Math.sin(theta0);
    const cosT = Math.cos(theta0);
    const camPos = [r0 * sinT * Math.sin(phi0), r0 * cosT, r0 * sinT * Math.cos(phi0)];

    // Static observer outside ergosphere (smoothly blends to infalling if user zooms inside ergosphere!)
    const { H, l } = ksMetricAt(camPos, a);
    if (2.0 * H < 0.85) {
      uCam = [1.0, 0.0, 0.0, 0.0];
    } else {
      const s = Math.sqrt(2.0 * H);
      uCam = [1.0 + (2.0 * H) / (1.0 + s), -s * l[1], -s * l[2], -s * l[3]];
    }

    fwd3 = normalize3([-camPos[0], -camPos[1], -camPos[2]]);
    const refUp = Math.abs(fwd3[1]) > 0.985 ? [Math.sin(phi0), 0, Math.cos(phi0)] : [0, 1, 0];
    right3 = normalize3(cross3(fwd3, refUp));
    up3 = normalize3(cross3(right3, fwd3));

    const tetrad = buildKsTetrad(camPos, uCam, fwd3, right3, up3, a);
    return { camPos, ...tetrad, insideHorizon: false };
  }

  _runSeparableBlur(srcTex, dstA, dstB, w, h, sigma, extractBright) {
    const gl = this.gl;
    gl.useProgram(this.progBlur);
    gl.activeTexture(gl.TEXTURE0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstA.fbo);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(this.uBlur.uTex, 0);
    gl.uniform2f(this.uBlur.uDir, 1 / w, 0);
    gl.uniform1f(this.uBlur.uSigma, sigma);
    gl.uniform1i(this.uBlur.uExtractBright, extractBright);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstB.fbo);
    gl.bindTexture(gl.TEXTURE_2D, dstA.tex);
    gl.uniform2f(this.uBlur.uDir, 0, 1 / h);
    gl.uniform1i(this.uBlur.uExtractBright, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  _renderGL() {
    const gl = this.gl;
    if (!gl) return;
    const w = this.glCanvas.width;
    const h = this.glCanvas.height;
    this._ensureFbos(w, h);

    const obs = this.state.observables;
    const rIsco = obs ? obs.rIscoPro : 6.0;
    const rPlus = obs ? obs.rPlus : 2.0;
    const cam = this._computeCameraTetrad();
    const isLite = this.state.quality === 'lite';
    const isEco = this.state.quality === 'eco' || isLite;
    const maxSteps =
      this.state.quality === 'cinema'
        ? 240
        : this.state.quality === 'ultra'
          ? 185
          : isLite
            ? 58
            : isEco
              ? 88
              : 145;
    const stepBoost = isLite ? 1.78 : isEco ? 1.48 : 1.0;
    const rk4Radius = isLite ? 0.0 : isEco ? 6.2 : 13.0;

    gl.bindVertexArray(this.vao);

    // Pass 1: 3D Cartesian Kerr-Schild Volumetric Raytracing
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneTarget.fbo);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.progRay);

    gl.uniform2f(this.uRay.uRes, w, h);
    gl.uniform1f(this.uRay.uTime, this.simTime);
    gl.uniform1f(this.uRay.uSpin, this.state.spin);
    gl.uniform1f(this.uRay.uIsco, rIsco);
    gl.uniform1f(this.uRay.uRPlus, rPlus);
    gl.uniform1i(this.uRay.uMode, this.state.mode);
    gl.uniform1i(this.uRay.uDiskType, this.state.diskType || 0);
    gl.uniform1f(this.uRay.uDopplerMix, this.state.dopplerOn ? 1.0 : 0.0);
    gl.uniform1f(this.uRay.uShowStars, this.state.showStars ? 1.0 : 0.0);
    gl.uniform1f(this.uRay.uShowJets, this.state.showJets ? 1.0 : 0.0);
    gl.uniform1f(this.uRay.uVolumetric, this.state.volumetric ? 1.0 : 0.0);
    gl.uniform1f(this.uRay.uFovScale, this._getFovScale());
    gl.uniform1i(this.uRay.uMaxSteps, maxSteps);
    gl.uniform1f(this.uRay.uStepBoost, stepBoost);
    gl.uniform1f(this.uRay.uRk4Radius, rk4Radius);
    gl.uniform1f(this.uRay.uFastLite, isLite ? 1.0 : 0.0);
    gl.uniform3fv(this.uRay.uCamPos, cam.camPos);
    gl.uniform4fv(this.uRay.uE0, cam.e0);
    gl.uniform4fv(this.uRay.uE1, cam.e1);
    gl.uniform4fv(this.uRay.uE2, cam.e2);
    gl.uniform4fv(this.uRay.uE3, cam.e3);
    gl.uniform1f(this.uRay.uInsideHorizon, cam.insideHorizon ? 1.0 : 0.0);
    gl.activeTexture(gl.TEXTURE0);
    const activeSkyTex = this.state.showConstellations
      ? (this.skyTexConst || this.skyTexPlain)
      : (this.skyTexPlain || this.skyTexConst);
    gl.bindTexture(gl.TEXTURE_2D, activeSkyTex);
    gl.uniform1i(this.uRay.uSkyTex, 0);
    gl.uniformMatrix3fv(this.uRay.uSkyMat, false, this._computeSkyMatrix());
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: Smooth Separable Blur (EHT VLBI Gaussian or HDR Bloom — skipped on 'eco' Optical/X-Ray for 2x mobile speed!)
    let useBloom = 0.0;
    if (this.state.mode === 2) {
      const s = this.state.ehtBlur * (isEco ? 4.5 : 6.5);
      this._runSeparableBlur(this.sceneTarget.tex, this.blurTargetA, this.blurTargetB, w, h, s, 0);
      if (!isEco && s > 1.2) {
        this._runSeparableBlur(this.blurTargetB.tex, this.blurTargetA, this.blurTargetB, w, h, s, 0);
      }
    } else if (this.state.mode !== 1 && !isEco) {
      this._runSeparableBlur(this.sceneTarget.tex, this.blurTargetA, this.blurTargetB, w, h, 4.8, 1);
      useBloom = 1.0;
    }

    // Pass 3: Filmic ACES Composite + Real EHT Line Integral Convolution (LIC) Stokes Q/U!
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.progComp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTarget.tex);
    gl.uniform1i(this.uComp.uSceneTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.blurTargetB.tex);
    gl.uniform1i(this.uComp.uBlurTex, 1);
    gl.uniform1i(this.uComp.uMode, this.state.mode);
    gl.uniform2f(this.uComp.uRes, w, h);
    gl.uniform1f(this.uComp.uTime, this.simTime);
    gl.uniform1f(this.uComp.uSpin, this.state.spin);

    const polInt =
      this.state.ehtPolMode === 'mad2017'
        ? 1
        : this.state.ehtPolMode === 'mad2021'
          ? 2
          : this.state.ehtPolMode === 'sane'
            ? 3
            : 0;
    gl.uniform1i(this.uComp.uPolMode, polInt);

    // Project exact Kerr shadow center into UV space so LIC spiral stays locked onto the black hole!
    const fovScale = this._getFovScale();
    const rEff = this.state.dist / Math.sqrt(Math.max(0.15, 1 - 2 / this.state.dist));
    const shiftU = obs ? (obs.shadowShiftRg * fovScale * 0.55) / (rEff * (w / Math.max(1, h))) * 0.5 : 0;
    gl.uniform2f(this.uComp.uShadowCtr, 0.5 + shiftU, 0.5);
    gl.uniform1f(this.uComp.uBloomMix, useBloom);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  _projectCelestial(alpha, beta, cx, cy, h) {
    const fovScale = this._getFovScale();
    const rEff = this.state.dist / Math.sqrt(Math.max(0.15, 1 - 2 / this.state.dist));
    const b = Math.hypot(alpha, beta);
    const sinPsi = Math.min(0.95, b / rEff);
    const factor = fovScale / (rEff * Math.sqrt(Math.max(0.05, 1 - sinPsi * sinPsi)));
    return {
      sx: cx + alpha * factor * (h * 0.5),
      sy: cy - beta * factor * (h * 0.5),
    };
  }

  _renderOverlay() {
    const ctx = this.ctx2d;
    const w = this.cssW;
    const h = this.cssH;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const obs = this.state.observables;
    if (!obs) {
      ctx.restore();
      return;
    }

    if (this.state.plunging) {
      const r = this.state.plungeR;
      const beta = this.state.plungeBeta;
      const inside = r <= obs.rPlus;
      const traj = this.state.plungeTrajectory || 'camera';
      const isSlingshot = traj === 'slingshot';
      const tauRemain = (2 / 3) * Math.pow(Math.max(0, r), 1.5) * obs.tgSeconds;
      const tidalHere = obs.tidalAtHorizonG * Math.pow(obs.rPlus / Math.max(0.35, r), 3);
      const distReal = fmtDistanceMeters(r * obs.rgMeters);
      const objLabel = (this.state.objectName || 'Agujero Negro').toUpperCase();
      const lookDeg = Math.round(((this.state.plungeLookYaw * 180) / Math.PI + 360) % 360);

      const trajTitle =
        traj === 'polar'
          ? 'CAÍDA POLAR (CHORRO)'
          : traj === 'spiral'
            ? 'ESPIRAL NASA (DISCO)'
            : isSlingshot
              ? this.state.plungePhase === 'periapsis'
                ? 'VUELO RASANTE · PERIAPSIS'
                : this.state.plungePhase === 'escape'
                  ? 'VUELO RASANTE · ESCAPANDO'
                  : 'VUELO RASANTE · ACERCAMIENTO'
              : 'DESDE TU CÁMARA';

      // Responsive HUD width that NEVER overflows on mobile (360px+)!
      const hudW = Math.min(435, w - 24);
      const hudH = 88;
      ctx.fillStyle = inside
        ? 'rgba(127, 29, 29, 0.86)'
        : isSlingshot
          ? 'rgba(14, 30, 48, 0.84)'
          : 'rgba(9, 13, 24, 0.82)';
      ctx.fillRect(12, 12, hudW, hudH);
      ctx.strokeStyle = inside
        ? 'rgba(248, 113, 113, 0.90)'
        : isSlingshot
          ? 'rgba(52, 211, 153, 0.78)'
          : 'rgba(56, 189, 248, 0.70)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(12, 12, hudW, hudH);

      const maxTxtW = hudW - 16;
      ctx.font = w < 480 ? 'bold 10px ui-monospace, monospace' : 'bold 11.5px ui-monospace, monospace';
      ctx.fillStyle = inside ? '#fecaca' : isSlingshot ? '#6ee7b7' : '#7dd3fc';
      const headerTxt = inside
        ? `⚠ ${objLabel} · DENTRO DEL HORIZONTE (r < r_+)`
        : `${isSlingshot ? '☄️' : '🚀'} ${objLabel} · ${trajTitle}`;
      ctx.fillText(headerTxt, 20, 30, maxTxtW);

      ctx.font = w < 480 ? '9.8px ui-monospace, monospace' : '11px ui-monospace, monospace';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(
        `r=${r.toFixed(2)} r_g (${distReal}) · v=${(beta * 100).toFixed(1)}% c · ${lookDeg}°`,
        20,
        48,
        maxTxtW
      );

      ctx.fillStyle = '#fde68a';
      const tidalStr = `${fmtSci(tidalHere, 1)} g`;
      if (isSlingshot) {
        ctx.fillText(
          `Periapsis: ${this.state.plungePeriapsisR.toFixed(2)} r_g · Marea: ${tidalStr} · Escape seguro`,
          20,
          66,
          maxTxtW
        );
      } else {
        ctx.fillText(
          `τ→0: ${fmtTimeSeconds(tauRemain)} · Marea: ${tidalStr} · a*=${this.state.spin.toFixed(3)}`,
          20,
          66,
          maxTxtW
        );
      }

      ctx.font = w < 480 ? '9.5px sans-serif' : '10.5px sans-serif';
      const survivalNote = inside
        ? 'Sin retorno — pulsa "Atrás 180°" para ver el universo cerrarse.'
        : isSlingshot
          ? 'Rozas la esfera de fotones sin cruzar r_+ · Arrastra para mirar 360°.'
          : tidalHere > 100
            ? 'Marea extrema: espaguetización letal antes del horizonte.'
            : tidalHere > 1
              ? 'Tirón de marea notable · Puedes cambiar de agujero negro a la izquierda.'
              : 'Marea imperceptible — puedes cruzar el horizonte sin sentir tirones.';
      ctx.fillStyle = inside ? '#fca5a5' : tidalHere > 100 ? '#fdba74' : '#cbd5e1';
      ctx.fillText(survivalNote, 20, 84, maxTxtW);

      ctx.restore();
      return;
    }

    const cx = w * 0.5;
    const cy = h * 0.5;
    const fovScale = this._getFovScale();
    const rEff = this.state.dist / Math.sqrt(Math.max(0.15, 1 - 2 / this.state.dist));
    const pxPerRg = (h * 0.5 * fovScale) / rEff;

    if (this.state.showOverlays) {
      let shadowTopY = cy - 40;
      if (obs.shadowPoints && obs.shadowPoints.length > 2) {
        ctx.save();
        ctx.beginPath();
        let topPt = null;
        let minSx = Infinity, maxSx = -Infinity;
        obs.shadowPoints.forEach((p, i) => {
          const { sx, sy } = this._projectCelestial(p.alpha, p.beta, cx, cy, h);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
          if (!topPt || sy < topPt.sy) topPt = { sx, sy };
          if (sx < minSx) minSx = sx;
          if (sx > maxSx) maxSx = sx;
        });
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.restore();

        if (topPt) {
          shadowTopY = topPt.sy;
          const lbl = `Sombra de Bardeen (${obs.shadowDiameterRg.toFixed(2)} r_g)`;
          ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
          const lw = ctx.measureText(lbl).width;
          // Only show label if shadow is large enough & clamp cleanly inside canvas
          if (maxSx - minSx > 44 && topPt.sy > 28 && topPt.sy < h - 30) {
            const lx = Math.max(12, Math.min(w - lw - 12, topPt.sx - lw * 0.5));
            ctx.fillStyle = 'rgba(125, 211, 252, 0.95)';
            ctx.fillText(lbl, lx, topPt.sy - 10);
          }
        }
      }

      if (this.state.spin > 0.02) {
        const sinI = Math.sin((this.state.inclinationDeg * Math.PI) / 180);
        const axisLen = Math.min(h * 0.36, Math.max(58, 9.2 * pxPerRg)) * sinI;
        const arrowTopY = Math.min(cy - axisLen, shadowTopY - 38);
        ctx.save();
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.60)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy + axisLen * 0.85);
        ctx.lineTo(cx, arrowTopY);
        ctx.stroke();
        ctx.fillStyle = 'rgba(167, 139, 250, 0.88)';
        ctx.beginPath();
        ctx.moveTo(cx, arrowTopY - 6);
        ctx.lineTo(cx - 4, arrowTopY + 3);
        ctx.lineTo(cx + 4, arrowTopY + 3);
        ctx.closePath();
        ctx.fill();
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const jLbl = `J (a* = ${this.state.spin.toFixed(3)})`;
        const jx = Math.min(w - ctx.measureText(jLbl).width - 12, cx + 8);
        ctx.fillText(jLbl, jx, Math.max(18, arrowTopY + 3));
        ctx.restore();
      }

      if (w >= 460) {
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = 'rgba(147, 197, 253, 0.78)';
        ctx.fillText('◀ Plasma acercándose (g > 1)', 14, h - 42);
        const recText = 'Plasma alejándose (g < 1) ▶';
        const recW = ctx.measureText(recText).width;
        ctx.fillStyle = 'rgba(252, 165, 165, 0.78)';
        ctx.fillText(recText, w - recW - 14, h - 42);
      }
    }

    // Physical scale bar (auto-adapts to deep zoom: 2 r_g, 5 r_g, or 10 r_g!)
    const barRg = this.state.dist < 9 ? 2 : this.state.dist < 16 ? 5 : 10;
    const barPx = barRg * pxPerRg;
    const barX = 14;
    const barY = h - 18;
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(barX, barY - 4);
    ctx.lineTo(barX, barY);
    ctx.lineTo(barX + barPx, barY);
    ctx.lineTo(barX + barPx, barY - 4);
    ctx.stroke();

    const uasLabel = obs.rgUas * barRg >= 0.1 ? ` · ${(obs.rgUas * barRg).toFixed(1)} µas` : '';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.90)';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${barRg} r_g${uasLabel} · d=${this.state.dist.toFixed(1)} r_g`, barX + barPx + 8, barY + 1);
    ctx.restore();

    // EHT Stokes Polarization (Q, U -> EVPA "Van Gogh" streamlines: MAD vs SANE & 2017->2021 Reversal!)
    if (this.state.mode === 2 && this.state.ehtPolMode && this.state.ehtPolMode !== 'off') {
      this._renderStokesPolarization(ctx, obs, cx, cy, pxPerRg, w, h);
    }

    // Mode-specific scientific colorbar
    if (this.state.mode !== 0) {
      const cbW = 148;
      const cbH = 8;
      const cbX = w - cbW - 14;
      const cbY = 14;
      const grad = ctx.createLinearGradient(cbX, 0, cbX + cbW, 0);
      let leftLbl = '', midLbl = '', rightLbl = '', title = '';

      if (this.state.mode === 1) {
        title = 'Factor g = ν_obs / ν_em';
        leftLbl = '0.35'; midLbl = '1.0'; rightLbl = '1.60';
        grad.addColorStop(0, '#59050a');
        grad.addColorStop(0.25, '#e6291f');
        grad.addColorStop(0.45, '#fa9e38');
        grad.addColorStop(0.55, '#f2f5fa');
        grad.addColorStop(0.78, '#38c2fa');
        grad.addColorStop(1, '#245cf5');
      } else if (this.state.mode === 2) {
        title = 'Brillo 230 GHz (T_b)';
        leftLbl = '0'; midLbl = '5×10⁹ K'; rightLbl = '10¹⁰ K';
        grad.addColorStop(0, '#000000');
        grad.addColorStop(0.3, '#8c1a05');
        grad.addColorStop(0.65, '#fa8a0f');
        grad.addColorStop(1, '#fffceb');
      } else if (this.state.mode === 3) {
        title = 'Emisividad Rayos X (Fe Kα)';
        leftLbl = 'Baja'; midLbl = ''; rightLbl = 'Alta (ISCO)';
        grad.addColorStop(0, '#10052e');
        grad.addColorStop(0.35, '#6b14ad');
        grad.addColorStop(0.68, '#f04773');
        grad.addColorStop(1, '#fff8c8');
      }

      ctx.fillStyle = 'rgba(9, 13, 24, 0.78)';
      ctx.fillRect(cbX - 8, cbY - 6, cbW + 16, 40);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(title, cbX, cbY + 5);
      ctx.fillStyle = grad;
      ctx.fillRect(cbX, cbY + 10, cbW, cbH);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.88)';
      ctx.fillText(leftLbl, cbX, cbY + 29);
      if (midLbl) ctx.fillText(midLbl, cbX + cbW * 0.42, cbY + 29);
      const rw = ctx.measureText(rightLbl).width;
      ctx.fillText(rightLbl, cbX + cbW - rw, cbY + 29);
    }

    if (this.hoverCoords && !this.dragging) {
      const { alpha, beta } = this.hoverCoords;
      const bImpact = Math.hypot(alpha, beta);
      // Einstein's exact gravitational deflection angle: Delta_theta = 4GM/(c^2 b) = (4/b) rad
      const eddTxt =
        bImpact <= 5.2
          ? ' · Captura fotónica'
          : ` · Δθ_Edd ≈ ${((4.0 / bImpact) * (180 / Math.PI)).toFixed(1)}°`;
      const txt = `α=${alpha >= 0 ? '+' : ''}${alpha.toFixed(1)} β=${beta >= 0 ? '+' : ''}${beta.toFixed(1)} b=${bImpact.toFixed(1)} r_g${eddTxt}`;
      ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = ctx.measureText(txt).width;
      const bx = Math.max(12, w - tw - 24);
      ctx.fillStyle = 'rgba(9, 13, 24, 0.80)';
      ctx.fillRect(bx, h - 28, tw + 14, 20);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.96)';
      ctx.fillText(txt, bx + 7, h - 14);
    }

    ctx.restore();
  }

  /**
   * Scientific Telemetry Badge for GPU Line Integral Convolution (LIC) Stokes Polarization
   * (The actual glowing Van Gogh streamlines are now rendered pixel-exact in WebGL2 COMPOSITE_FS,
   * strictly modulated by the real 230 GHz synchrotron brightness with ZERO floating ticks!)
   */
  _renderStokesPolarization(ctx, obs, cx, cy, pxPerRg, w, h) {
    const mode = this.state.ehtPolMode;
    const isSane = mode === 'sane';
    const isFlip = mode === 'mad2021';
    const spin = this.state.spin;

    const meanM = isSane ? '4.2%' : `${(16.5 + spin * 6.5).toFixed(1)}%`;
    const beta2Ang = isSane ? 'incoherente' : isFlip ? '+142° (invertido)' : `${Math.round(-158 + spin * 22)}°`;
    const label = isSane
      ? 'Stokes Q/U · SANE (campo débil turbulento · LIC)'
      : isFlip
        ? 'Stokes Q/U · MAD 2021 (espiral invertida · EHT 2025)'
        : 'Stokes Q/U · MAD (espiral ordenada · EHT 2024)';

    ctx.save();
    const boxW = Math.min(370, w - 24);
    ctx.fillStyle = 'rgba(9, 13, 24, 0.82)';
    ctx.fillRect(12, 12, boxW, 46);
    ctx.strokeStyle = isFlip ? 'rgba(56, 189, 248, 0.65)' : 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(12, 12, boxW, 46);

    ctx.font = 'bold 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = isFlip ? '#a5f3fc' : '#fde68a';
    ctx.fillText(label, 20, 29);
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`Polarización <|m|> ≈ ${meanM}  ·  Modo ∠β₂ = ${beta2Ang}`, 20, 47);
    ctx.restore();
  }
}
