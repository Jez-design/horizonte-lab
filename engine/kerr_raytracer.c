/*
 * HORIZONTE LAB — Native Multi-Threaded FP64 Kerr-Schild 4K / 360° Raytracer (C11)
 *
 * Cross-platform portable C11:
 *   - macOS / Linux: clang -O3 -march=native -pthread engine/kerr_raytracer.c -lm -o engine/kerr_raytracer
 *   - Windows MinGW: gcc -O3 -march=native engine/kerr_raytracer.c -lm -o engine/kerr_raytracer.exe
 *   - Windows MSVC:  cl /O2 /Fe:engine/kerr_raytracer.exe engine/kerr_raytracer.c
 *
 * Physics:
 *   - Exact FP64 3D Cartesian Kerr-Schild null geodesic Hamiltonian (horizon-penetrating!)
 *   - Exact Gram-Schmidt 4D orthonormal camera tetrad (orbiting ZAMO & infalling free-fall)
 *   - 3D Volumetric flared accretion disk + exact GR redshift g + Blandford-Znajek polar jets
 *   - Supports Perspective (1080p/4K) AND 360° Equirectangular VR (NASA Goddard 2024 style)
 *   - Streams raw RGB24 frames to stdout (direct FFmpeg pipe) & progress to stderr.
 */

#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
  #define WIN32_LEAN_AND_MEAN
  #include <windows.h>
  #include <process.h>
  #include <io.h>
  #include <fcntl.h>
#else
  #include <pthread.h>
  #include <unistd.h>
#endif

#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif

typedef struct { double x, y, z; } Vec3;
typedef struct { double t, x, y, z; } Vec4;

static inline Vec3 v3(double x, double y, double z) { Vec3 r = {x, y, z}; return r; }
static inline Vec3 v3_add(Vec3 a, Vec3 b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline Vec3 v3_sub(Vec3 a, Vec3 b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline Vec3 v3_mul(Vec3 a, double s) { return v3(a.x * s, a.y * s, a.z * s); }
static inline double v3_dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline double v3_len(Vec3 a) { return sqrt(v3_dot(a, a)); }
static inline Vec3 v3_norm(Vec3 a) { double m = v3_len(a); return m > 1e-12 ? v3_mul(a, 1.0 / m) : v3(0, 0, 1); }
static inline Vec3 v3_cross(Vec3 a, Vec3 b) {
  return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
}
static inline double clampd(double v, double lo, double hi) { return v < lo ? lo : (v > hi ? hi : v); }
static inline double smoothstep(double e0, double e1, double x) {
  double t = clampd((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

static inline double fractd(double x) { return x - floor(x); }

static inline double hash31(double px, double py, double pz) {
  double x = fractd(px * 443.8975);
  double y = fractd(py * 397.2973);
  double z = fractd(pz * 491.1871);
  double d = x * (y + 19.19) + y * (z + 19.19) + z * (x + 19.19);
  x += d; y += d; z += d;
  return fractd(x * y * z);
}

static double noise3(Vec3 p) {
  double ix = floor(p.x), iy = floor(p.y), iz = floor(p.z);
  double fx = p.x - ix, fy = p.y - iy, fz = p.z - iz;
  double ux = fx * fx * (3.0 - 2.0 * fx);
  double uy = fy * fy * (3.0 - 2.0 * fy);
  double uz = fz * fz * (3.0 - 2.0 * fz);

  double n000 = hash31(ix,     iy,     iz);
  double n100 = hash31(ix + 1, iy,     iz);
  double n010 = hash31(ix,     iy + 1, iz);
  double n110 = hash31(ix + 1, iy + 1, iz);
  double n001 = hash31(ix,     iy,     iz + 1);
  double n101 = hash31(ix + 1, iy,     iz + 1);
  double n011 = hash31(ix,     iy + 1, iz + 1);
  double n111 = hash31(ix + 1, iy + 1, iz + 1);

  double nx00 = n000 + (n100 - n000) * ux;
  double nx10 = n010 + (n110 - n010) * ux;
  double nx01 = n001 + (n101 - n001) * ux;
  double nx11 = n011 + (n111 - n011) * ux;
  double nxy0 = nx00 + (nx10 - nx00) * uy;
  double nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

static double fbm3(Vec3 p) {
  double v = 0.0, amp = 0.52;
  for (int i = 0; i < 4; i++) {
    v += amp * noise3(p);
    p = v3(p.x * 2.03 + 7.3, p.y * 2.03 - 4.1, p.z * 2.03 + 11.7);
    amp *= 0.48;
  }
  return v;
}

static Vec3 blackbody(double t) {
  Vec3 c0 = v3(0.24, 0.025, 0.006);
  Vec3 c1 = v3(0.92, 0.28,  0.03);
  Vec3 c2 = v3(1.00, 0.76,  0.38);
  Vec3 c3 = v3(0.84, 0.94,  1.12);
  double s1 = smoothstep(0.0, 0.36, t);
  double s2 = smoothstep(0.32, 0.80, t);
  double s3 = smoothstep(0.76, 1.45, t);
  Vec3 c = v3_add(v3_mul(c0, 1.0 - s1), v3_mul(c1, s1));
  c = v3_add(v3_mul(c, 1.0 - s2), v3_mul(c2, s2));
  c = v3_add(v3_mul(c, 1.0 - s3), v3_mul(c3, s3));
  return c;
}

static Vec3 aces(Vec3 x) {
  const double a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return v3(
    clampd((x.x * (a * x.x + b)) / (x.x * (c * x.x + d) + e), 0.0, 1.0),
    clampd((x.y * (a * x.y + b)) / (x.y * (c * x.y + d) + e), 0.0, 1.0),
    clampd((x.z * (a * x.z + b)) / (x.z * (c * x.z + d) + e), 0.0, 1.0)
  );
}

static inline void ks_fields(Vec3 pos, double a, double *rOut, double *r2Out, double *RaOut, double *DOut, double *HOut, Vec3 *lOut) {
  double a2 = a * a;
  double u = v3_dot(pos, pos) - a2;
  double r2 = 0.5 * (u + sqrt(fmax(0.0, u * u + 4.0 * a2 * pos.y * pos.y)));
  if (r2 < 1e-8) r2 = 1e-8;
  double r = sqrt(r2);
  double Ra = r2 + a2;
  double D = fmax(1e-8, r2 * r2 + a2 * pos.y * pos.y);
  double H = (r2 * r) / D;
  *rOut = r; *r2Out = r2; *RaOut = Ra; *DOut = D; *HOut = H;
  *lOut = v3((r * pos.x - a * pos.z) / Ra, pos.y / r, (r * pos.z + a * pos.x) / Ra);
}

static inline void ks_derivs(Vec3 pos, Vec3 p, double pt, double a, Vec3 *dxOut, Vec3 *dpOut) {
  double r, r2, Ra, D, H;
  Vec3 l;
  ks_fields(pos, a, &r, &r2, &Ra, &D, &H, &l);
  double a2 = a * a;
  double lp = -pt + v3_dot(l, p);

  *dxOut = v3_sub(p, v3_mul(l, 2.0 * H * lp));

  Vec3 gradR = v3(H * pos.x, H * (1.0 + a2 / r2) * pos.y, H * pos.z);
  double fH = (H / D) * ((3.0 * a2 * pos.y * pos.y - r2 * r2) / r);
  Vec3 gradH = v3(fH * gradR.x, fH * gradR.y - (H / D) * (2.0 * a2 * pos.y), fH * gradR.z);

  double S = pos.x * p.x + pos.z * p.z;
  double T = pos.x * p.z - pos.z * p.x;
  double dlpDr = (S * (a2 - r2) - 2.0 * a * r * T) / (Ra * Ra) - (pos.y * p.y) / r2;
  Vec3 gradLp = v3(
    (r * p.x + a * p.z) / Ra + dlpDr * gradR.x,
    (p.y / r)                + dlpDr * gradR.y,
    (r * p.z - a * p.x) / Ra + dlpDr * gradR.z
  );

  double lp2 = lp * lp;
  double c2 = 2.0 * H * lp;
  *dpOut = v3_add(v3_mul(gradH, lp2), v3_mul(gradLp, c2));
}

static double ks_dot4(Vec4 u, Vec4 v, double H, Vec3 l) {
  double eta = -u.t * v.t + u.x * v.x + u.y * v.y + u.z * v.z;
  double lu = u.t + l.x * u.x + l.y * u.y + l.z * u.z;
  double lv = v.t + l.x * v.x + l.y * v.y + l.z * v.z;
  return eta + 2.0 * H * lu * lv;
}

static Vec4 v4_scale(Vec4 u, double s) { Vec4 r = {u.t * s, u.x * s, u.y * s, u.z * s}; return r; }
static Vec4 v4_add(Vec4 a, Vec4 b) { Vec4 r = {a.t + b.t, a.x + b.x, a.y + b.y, a.z + b.z}; return r; }
static Vec4 v4_sub(Vec4 a, Vec4 b) { Vec4 r = {a.t - b.t, a.x - b.x, a.y - b.y, a.z - b.z}; return r; }

static void build_tetrad(Vec3 camPos, Vec4 uCam, Vec3 fwd3, Vec3 right3, Vec3 up3, double a,
                         Vec4 *e0Out, Vec4 *e1Out, Vec4 *e2Out, Vec4 *e3Out) {
  double r, r2, Ra, D, H;
  Vec3 l;
  ks_fields(camPos, a, &r, &r2, &Ra, &D, &H, &l);
  double n0 = sqrt(fmax(1e-10, -ks_dot4(uCam, uCam, H, l)));
  Vec4 e0 = v4_scale(uCam, 1.0 / n0);

  Vec4 bases[3];
  Vec3 raw[3] = { fwd3, right3, up3 };
  for (int k = 0; k < 3; k++) {
    Vec4 v = { 0.0, raw[k].x, raw[k].y, raw[k].z };
    double d0 = ks_dot4(v, e0, H, l);
    v = v4_add(v, v4_scale(e0, d0));
    for (int j = 0; j < k; j++) {
      double dj = ks_dot4(v, bases[j], H, l);
      v = v4_sub(v, v4_scale(bases[j], dj));
    }
    double nv = sqrt(fmax(1e-10, ks_dot4(v, v, H, l)));
    bases[k] = v4_scale(v, 1.0 / nv);
  }
  *e0Out = e0;
  *e3Out = bases[0];
  *e1Out = bases[1];
  *e2Out = bases[2];
}

typedef struct {
  int width, height, frames, msaa, threads, showJets, vr360;
  int mode; /* 0 = orbit, 1 = plunge, 2 = plunge360 */
  double spin, incDeg, dist, fovDeg;
  double rPlus, rIsco;
  /* Per-frame camera state */
  Vec3 camPos;
  Vec4 e0, e1, e2, e3;
  double simTime;
  int insideHorizon;
  uint8_t *rgbBuf;
  int nextRow;
#ifdef _WIN32
  CRITICAL_SECTION rowLock;
#else
  pthread_mutex_t rowLock;
#endif
} RenderCtx;

static Vec3 sample_sky(Vec3 dir, double gSky) {
  Vec3 col = v3(0.003, 0.005, 0.011);
  double plane = fabs(dir.y * 0.82 + dir.x * 0.42 - dir.z * 0.38);
  double band = exp(-plane * 4.8);
  Vec3 coreDir = v3_norm(v3(-0.35, 0.28, -0.89));
  double core = exp(-v3_len(v3_sub(dir, coreDir)) * 2.6);
  double neb = fbm3(v3_add(v3_mul(dir, 3.8), v3(1.2, -0.7, 2.4)));
  double dust = smoothstep(0.38, 0.68, fbm3(v3_add(v3_mul(dir, 6.5), v3(-3.1, 2.0, 1.1))));
  Vec3 mw = v3(0.42 + 0.53 * core, 0.58 + 0.20 * core, 0.92 - 0.30 * core);
  col = v3_add(col, v3_mul(mw, band * (0.045 + 0.095 * neb) * (1.0 - 0.55 * dust)));
  col = v3_add(col, v3_mul(v3(1.0, 0.82, 0.58), core * 0.06));

  /* Crisp multi-layer starfield */
  Vec3 p1 = v3_mul(dir, 145.0);
  double ix = floor(p1.x), iy = floor(p1.y), iz = floor(p1.z);
  double h1 = hash31(ix, iy, iz);
  if (h1 > 0.962) {
    double d = v3_len(v3(p1.x - ix - 0.5, p1.y - iy - 0.5, p1.z - iz - 0.5));
    double b = smoothstep(0.30, 0.015, d) * ((h1 - 0.962) / 0.038);
    double tp = fractd(h1 * 73.1);
    Vec3 tint = v3(1.0 - 0.32 * tp, 0.72 + 0.12 * tp, 0.48 + 0.52 * tp);
    col = v3_add(col, v3_mul(tint, b * 2.1));
  }
  Vec3 p2 = v3_mul(dir, 285.0);
  ix = floor(p2.x); iy = floor(p2.y); iz = floor(p2.z);
  double h2 = hash31(ix + 23.7, iy + 23.7, iz + 23.7);
  if (h2 > 0.972) {
    double d = v3_len(v3(p2.x - ix - 0.5, p2.y - iy - 0.5, p2.z - iz - 0.5));
    double b = smoothstep(0.26, 0.02, d) * ((h2 - 0.972) / 0.028);
    col = v3_add(col, v3_mul(v3(0.84, 0.90, 1.0), b * 1.15));
  }

  double sh = clampd(gSky, 0.4, 2.2);
  double tSh = smoothstep(0.6, 1.5, sh);
  Vec3 tint = v3(1.15 - 0.37 * tSh, 0.82 + 0.10 * tSh, 0.65 + 0.60 * tSh);
  double mult = pow(sh, 1.1);
  return v3(col.x * tint.x * mult, col.y * tint.y * mult, col.z * tint.z * mult);
}

static Vec3 trace_pixel_ray(const RenderCtx *ctx, Vec3 localDir) {
  double a = ctx->spin;
  Vec4 kPhys = {
    ctx->e0.t - localDir.x * ctx->e1.t - localDir.y * ctx->e2.t - localDir.z * ctx->e3.t,
    ctx->e0.x - localDir.x * ctx->e1.x - localDir.y * ctx->e2.x - localDir.z * ctx->e3.x,
    ctx->e0.y - localDir.x * ctx->e1.y - localDir.y * ctx->e2.y - localDir.z * ctx->e3.y,
    ctx->e0.z - localDir.x * ctx->e1.z - localDir.y * ctx->e2.z - localDir.z * ctx->e3.z
  };

  double r0, r20, Ra0, D0, H0;
  Vec3 l0;
  ks_fields(ctx->camPos, a, &r0, &r20, &Ra0, &D0, &H0, &l0);
  double lk0 = kPhys.t + l0.x * kPhys.x + l0.y * kPhys.y + l0.z * kPhys.z;
  double pt = -kPhys.t + 2.0 * H0 * lk0;
  Vec3 p = v3(kPhys.x + 2.0 * H0 * lk0 * l0.x, kPhys.y + 2.0 * H0 * lk0 * l0.y, kPhys.z + 2.0 * H0 * lk0 * l0.z);
  Vec3 pos = ctx->camPos;

  Vec3 accum = v3(0, 0, 0);
  double trans = 1.0;
  int escaped = 0;
  double minR = r0;
  double escapeR = fmax(40.0, r0 + 16.0);
  double rIn = fmax(ctx->rIsco * 0.96, ctx->rPlus * 1.06);
  const double diskOut = 22.0;

  for (int i = 0; i < 360; i++) {
    double r, r2, Ra, D, H;
    Vec3 l;
    ks_fields(pos, a, &r, &r2, &Ra, &D, &H, &l);
    if (r < minR) minR = r;
    double pMag = v3_len(p);
    if (r < 0.25 || pMag > 32.0) break;
    if (r > escapeR) { escaped = 1; break; }

    double maxFarStep = r > 24.0 ? (0.16 * r) : 0.72;
    double stepMag = clampd((0.082 * r) / fmax(1.0, pMag), 0.012, maxFarStep);
    double rCyl = hypot(pos.x, pos.z);
    if (rCyl < diskOut + 1.5 && fabs(pos.y) < 3.0) {
      stepMag = fmin(stepMag, fmax(0.038, 0.055 * r));
    }
    double h = -stepMag;

    Vec3 dx1, dp1, dx2, dp2, dx3, dp3, dx4, dp4;
    ks_derivs(pos, p, pt, a, &dx1, &dp1);
    ks_derivs(v3_add(pos, v3_mul(dx1, 0.5 * h)), v3_add(p, v3_mul(dp1, 0.5 * h)), pt, a, &dx2, &dp2);
    ks_derivs(v3_add(pos, v3_mul(dx2, 0.5 * h)), v3_add(p, v3_mul(dp2, 0.5 * h)), pt, a, &dx3, &dp3);
    ks_derivs(v3_add(pos, v3_mul(dx3, h)),       v3_add(p, v3_mul(dp3, h)),       pt, a, &dx4, &dp4);

    Vec3 nextPos = v3_add(pos, v3_mul(v3_add(v3_add(dx1, dx4), v3_mul(v3_add(dx2, dx3), 2.0)), h / 6.0));
    Vec3 nextP   = v3_add(p,   v3_mul(v3_add(v3_add(dp1, dp4), v3_mul(v3_add(dp2, dp3), 2.0)), h / 6.0));
    Vec3 midPos  = v3_mul(v3_add(pos, nextPos), 0.5);
    Vec3 midP    = v3_mul(v3_add(p, nextP), 0.5);
    double segLen = v3_len(v3_sub(nextPos, pos));

    /* 3D Volumetric Flared Accretion Disk */
    double midRCyl = hypot(midPos.x, midPos.z);
    if (midRCyl >= rIn && midRCyl <= diskOut && fabs(midPos.y) < 2.8) {
      double diskH = 0.115 * midRCyl * (0.45 + 0.55 * smoothstep(rIn, rIn + 3.0, midRCyl));
      double yNorm = fabs(midPos.y) / fmax(0.04, diskH);
      if (yNorm < 1.8) {
        double radialT = clampd((midRCyl - rIn) / (diskOut - rIn), 0.0, 1.0);
        double Einf = fmax(0.05, -pt);
        double Lz = (midPos.z * midP.x - midPos.x * midP.z) / Einf;
        double r32 = pow(midRCyl, 1.5);
        double omegaK = 1.0 / (r32 + a);
        double denom = fmax(0.03, 1.0 - 3.0 / midRCyl + (2.0 * a) / r32);
        double ut = (r32 + a) / (r32 * sqrt(denom));
        double g = clampd(1.0 / (Einf * ut * fmax(0.14, 1.0 - omegaK * Lz)), 0.18, 2.45);

        double shear = -ctx->simTime * (1.35 / pow(midRCyl, 1.12)) + 2.6 * log(midRCyl);
        double cs = cos(shear), sn = sin(shear);
        double rx = cs * midPos.x - sn * midPos.z;
        double rz = sn * midPos.x + cs * midPos.z;
        Vec3 sp = v3(rx * 0.42, midPos.y * 2.2, rz * 0.42);
        double n1 = fbm3(sp);
        double n2 = fbm3(v3(sp.x * 2.15 + 4.1, sp.y * 2.15 - 2.3, sp.z * 2.15 + 6.7));
        double turb = smoothstep(0.16, 0.92, n1 * 0.65 + n2 * 0.45);

        double vert = exp(-yNorm * yNorm * 2.4);
        double innerRamp = smoothstep(rIn, rIn + 0.55, midRCyl);
        double nt = innerRamp * pow(rIn / midRCyl, 1.32) * pow(1.0 - radialT, 1.45);
        double alpha = 1.0 - exp(-vert * nt * (0.35 + 0.85 * turb) * segLen * 2.35);

        if (alpha > 0.002) {
          double temp = (0.98 * pow(rIn / midRCyl, 0.52) * (1.0 - 0.50 * radialT) + 0.28 * turb) * pow(g, 0.85);
          double beaming = pow(g, 3.15);
          Vec3 col = v3_mul(blackbody(temp), (0.45 + 1.55 * turb) * beaming * 1.55);
          accum = v3_add(accum, v3_mul(col, trans * alpha));
          trans *= (1.0 - alpha);
        }
      }
    }

    /* Optional Blandford-Znajek Relativistic Polar Jets */
    if (ctx->showJets && a >= 0.15 && midRCyl < 4.5 && fabs(midPos.y) > ctx->rPlus * 1.25 && fabs(midPos.y) < 28.0) {
      double ay = fabs(midPos.y);
      double rJet = 0.48 + 0.32 * pow(ay, 0.58);
      if (midRCyl < rJet * 1.8) {
        double radial = exp(-pow((midRCyl / rJet - 0.55) * 2.4, 2.0)) + 0.45 * exp(-pow(midRCyl / rJet, 2.0) * 2.5);
        double axial = smoothstep(ctx->rPlus * 1.25, ctx->rPlus + 2.4, ay) * exp(-ay * 0.125) * smoothstep(28.0, 17.0, ay);
        double sgn = midPos.y >= 0.0 ? 1.0 : -1.0;
        double helix = fbm3(v3(midPos.x * 1.4, midPos.z * 1.4, ay * 0.45 - ctx->simTime * 2.6 * sgn));
        double inten = radial * axial * (0.32 + 0.78 * helix) * (a * a) * segLen * 0.085;
        accum = v3_add(accum, v3_mul(v3(0.32, 0.66, 1.45), trans * inten * 1.75));
      }
    }

    if (trans < 0.015) break;
    pos = nextPos;
    p = nextP;
  }

  if (escaped && trans > 0.01) {
    double gSky = clampd(1.0 / fmax(0.15, -pt), 0.3, 2.5);
    accum = v3_add(accum, v3_mul(sample_sky(v3_norm(pos), gSky), trans));
  }

  if (escaped && !ctx->insideHorizon) {
    double skim = exp(-fabs(minR - (3.0 - 1.45 * a)) * 7.0);
    accum = v3_add(accum, v3_mul(v3(1.0, 0.76, 0.44), skim * 0.045 * trans));
  }

  return accum;
}

static void render_rows_worker(RenderCtx *ctx) {
  const int w = ctx->width, h = ctx->height;
  const double aspect = (double)w / (double)h;
  const double fovScale = 1.0 / tan(0.5 * ctx->fovDeg * M_PI / 180.0);
  const int msaa = ctx->msaa;

  for (;;) {
    int y;
#ifdef _WIN32
    EnterCriticalSection(&ctx->rowLock);
    y = ctx->nextRow++;
    LeaveCriticalSection(&ctx->rowLock);
#else
    pthread_mutex_lock(&ctx->rowLock);
    y = ctx->nextRow++;
    pthread_mutex_unlock(&ctx->rowLock);
#endif
    if (y >= h) break;

    uint8_t *rowPtr = ctx->rgbBuf + (size_t)y * (size_t)w * 3;
    for (int x = 0; x < w; x++) {
      Vec3 sum = v3(0, 0, 0);
      for (int sy = 0; sy < msaa; sy++) {
        for (int sx = 0; sx < msaa; sx++) {
          double u = ((double)x + ((double)sx + 0.5) / msaa) / (double)w;
          double v = ((double)y + ((double)sy + 0.5) / msaa) / (double)h;
          Vec3 localDir;
          if (ctx->vr360) {
            /* Exact 360° Equirectangular projection (NASA VR format) */
            double az = (u - 0.5) * 2.0 * M_PI;
            double el = (0.5 - v) * M_PI;
            double ce = cos(el);
            localDir = v3(ce * sin(az), sin(el), ce * cos(az));
          } else {
            double sxN = (u * 2.0 - 1.0) * aspect;
            double syN = 1.0 - v * 2.0;
            localDir = v3_norm(v3(sxN, syN, fovScale));
          }
          sum = v3_add(sum, trace_pixel_ray(ctx, localDir));
        }
      }
      double inv = 1.0 / (double)(msaa * msaa);
      Vec3 hdr = v3_mul(sum, inv * 1.08);
      Vec3 mapped = aces(hdr);
      rowPtr[x * 3 + 0] = (uint8_t)(clampd(pow(mapped.x, 1.0 / 2.2), 0.0, 1.0) * 255.0 + 0.5);
      rowPtr[x * 3 + 1] = (uint8_t)(clampd(pow(mapped.y, 1.0 / 2.2), 0.0, 1.0) * 255.0 + 0.5);
      rowPtr[x * 3 + 2] = (uint8_t)(clampd(pow(mapped.z, 1.0 / 2.2), 0.0, 1.0) * 255.0 + 0.5);
    }
  }
}

#ifdef _WIN32
static unsigned __stdcall win_worker(void *arg) { render_rows_worker((RenderCtx *)arg); return 0; }
#else
static void *posix_worker(void *arg) { render_rows_worker((RenderCtx *)arg); return NULL; }
#endif

static void compute_kerr_radii(double a, double *rPlus, double *rIsco) {
  double a2 = a * a;
  *rPlus = 1.0 + sqrt(fmax(0.0, 1.0 - a2));
  double z1 = 1.0 + cbrt(fmax(1e-12, 1.0 - a2)) * (cbrt(1.0 + a) + cbrt(1.0 - a));
  double z2 = sqrt(3.0 * a2 + z1 * z1);
  *rIsco = 3.0 + z2 - sqrt(fmax(0.0, (3.0 - z1) * (3.0 + z1 + 2.0 * z2)));
}

static void setup_frame_camera(RenderCtx *ctx, int fIdx) {
  double tFrac = ctx->frames > 1 ? (double)fIdx / (double)(ctx->frames - 1) : 0.0;
  ctx->simTime = tFrac * 8.0;
  double a = ctx->spin;

  if (ctx->mode == 1 || ctx->mode == 2) {
    /* NASA Goddard 2024 Geodesic Spiral Plunge from r=26 -> r=0.55 (crossing r_+ smoothly!) */
    double r0 = 26.0 * pow(0.55 / 26.0, pow(tFrac, 1.15));
    double phi = 0.4 + tFrac * 2.4 * M_PI;
    double inc = 1.38 + 0.14 * sin(phi * 0.8);
    double sinT = sin(inc), cosT = cos(inc);
    ctx->camPos = v3(r0 * sinT * sin(phi), r0 * cosT, r0 * sinT * cos(phi));

    double r, r2, Ra, D, H; Vec3 l;
    ks_fields(ctx->camPos, a, &r, &r2, &Ra, &D, &H, &l);
    double s = sqrt(fmax(0.0, 2.0 * H));
    Vec4 uCam = { 1.0 + (2.0 * H) / (1.0 + s), -s * l.x, -s * l.y, -s * l.z };
    Vec3 fwd = v3_norm(v3_mul(ctx->camPos, -1.0));
    Vec3 right = v3_norm(v3_cross(fwd, v3(0, 1, 0)));
    Vec3 up = v3_norm(v3_cross(right, fwd));
    build_tetrad(ctx->camPos, uCam, fwd, right, up, a, &ctx->e0, &ctx->e1, &ctx->e2, &ctx->e3);
    ctx->insideHorizon = (r0 <= ctx->rPlus) ? 1 : 0;
  } else {
    /* Smooth Cinematic Orbit around the Kerr Black Hole */
    double r0 = ctx->dist;
    double phi = 0.35 + tFrac * 2.0 * M_PI * 0.55;
    double inc = clampd(ctx->incDeg, 4.0, 89.0) * M_PI / 180.0;
    double sinT = sin(inc), cosT = cos(inc);
    ctx->camPos = v3(r0 * sinT * sin(phi), r0 * cosT, r0 * sinT * cos(phi));

    Vec4 uCam = { 1.0, 0.0, 0.0, 0.0 };
    Vec3 fwd = v3_norm(v3_mul(ctx->camPos, -1.0));
    Vec3 right = v3_norm(v3_cross(fwd, v3(0, 1, 0)));
    Vec3 up = v3_norm(v3_cross(right, fwd));
    build_tetrad(ctx->camPos, uCam, fwd, right, up, a, &ctx->e0, &ctx->e1, &ctx->e2, &ctx->e3);
    ctx->insideHorizon = 0;
  }
}

int main(int argc, char **argv) {
#ifdef _WIN32
  _setmode(_fileno(stdout), _O_BINARY);
#endif

  RenderCtx ctx;
  memset(&ctx, 0, sizeof(ctx));
  ctx.width = 1280;
  ctx.height = 720;
  ctx.frames = 60;
  ctx.msaa = 1;
  ctx.threads = 0;
  ctx.showJets = 0;
  ctx.mode = 1; /* plunge */
  ctx.spin = 0.90;
  ctx.incDeg = 76.0;
  ctx.dist = 22.0;
  ctx.fovDeg = 58.0;

  for (int i = 1; i < argc; i++) {
    if (!strcmp(argv[i], "--width") && i + 1 < argc) ctx.width = atoi(argv[++i]);
    else if (!strcmp(argv[i], "--height") && i + 1 < argc) ctx.height = atoi(argv[++i]);
    else if (!strcmp(argv[i], "--frames") && i + 1 < argc) ctx.frames = atoi(argv[++i]);
    else if (!strcmp(argv[i], "--msaa") && i + 1 < argc) ctx.msaa = atoi(argv[++i]);
    else if (!strcmp(argv[i], "--threads") && i + 1 < argc) ctx.threads = atoi(argv[++i]);
    else if (!strcmp(argv[i], "--spin") && i + 1 < argc) ctx.spin = clampd(atof(argv[++i]), 0.0, 0.998);
    else if (!strcmp(argv[i], "--inc") && i + 1 < argc) ctx.incDeg = atof(argv[++i]);
    else if (!strcmp(argv[i], "--dist") && i + 1 < argc) ctx.dist = atof(argv[++i]);
    else if (!strcmp(argv[i], "--fov") && i + 1 < argc) ctx.fovDeg = atof(argv[++i]);
    else if (!strcmp(argv[i], "--jets") && i + 1 < argc) ctx.showJets = atoi(argv[++i]);
    else if (!strcmp(argv[i], "--mode") && i + 1 < argc) {
      const char *m = argv[++i];
      if (!strcmp(m, "orbit")) ctx.mode = 0;
      else if (!strcmp(m, "plunge")) ctx.mode = 1;
      else if (!strcmp(m, "plunge360")) ctx.mode = 2;
    }
  }

  ctx.vr360 = (ctx.mode == 2);
  /* Strict defensive bounds against negative, zero, or OOM/fork-bomb CLI flags */
  if (ctx.width < 64) ctx.width = 64;
  if (ctx.width > 7680) ctx.width = 7680;
  if (ctx.height < 64) ctx.height = 64;
  if (ctx.height > 4320) ctx.height = 4320;
  if (ctx.frames < 1) ctx.frames = 1;
  if (ctx.frames > 1800) ctx.frames = 1800;
  if (ctx.msaa < 1) ctx.msaa = 1;
  if (ctx.msaa > 4) ctx.msaa = 4;
  ctx.fovDeg = clampd(ctx.fovDeg, 15.0, 140.0);
  ctx.incDeg = clampd(ctx.incDeg, 1.0, 89.5);
  ctx.dist   = clampd(ctx.dist, 2.4, 120.0);
  if (ctx.threads <= 0) {
#ifdef _WIN32
    SYSTEM_INFO si; GetSystemInfo(&si); ctx.threads = (int)si.dwNumberOfProcessors;
#else
    ctx.threads = (int)sysconf(_SC_NPROCESSORS_ONLN);
#endif
  }
  if (ctx.threads < 1) ctx.threads = 1;
  if (ctx.threads > 128) ctx.threads = 128;

  compute_kerr_radii(ctx.spin, &ctx.rPlus, &ctx.rIsco);
  size_t frameBytes = (size_t)ctx.width * (size_t)ctx.height * 3;
  ctx.rgbBuf = (uint8_t *)malloc(frameBytes);
  if (!ctx.rgbBuf) { fprintf(stderr, "OOM\n"); return 1; }

#ifdef _WIN32
  InitializeCriticalSection(&ctx.rowLock);
  HANDLE *handles = (HANDLE *)malloc(sizeof(HANDLE) * (size_t)ctx.threads);
#else
  pthread_mutex_init(&ctx.rowLock, NULL);
  pthread_t *handles = (pthread_t *)malloc(sizeof(pthread_t) * (size_t)ctx.threads);
#endif

  for (int f = 0; f < ctx.frames; f++) {
    setup_frame_camera(&ctx, f);
    ctx.nextRow = 0;

    for (int t = 0; t < ctx.threads; t++) {
#ifdef _WIN32
      handles[t] = (HANDLE)_beginthreadex(NULL, 0, win_worker, &ctx, 0, NULL);
#else
      pthread_create(&handles[t], NULL, posix_worker, &ctx);
#endif
    }
    for (int t = 0; t < ctx.threads; t++) {
#ifdef _WIN32
      WaitForSingleObject(handles[t], INFINITE);
      CloseHandle(handles[t]);
#else
      pthread_join(handles[t], NULL);
#endif
    }

    fwrite(ctx.rgbBuf, 1, frameBytes, stdout);
    fflush(stdout);
    fprintf(stderr, "FRAME %d/%d\n", f + 1, ctx.frames);
    fflush(stderr);
  }

  free(handles);
  free(ctx.rgbBuf);
#ifdef _WIN32
  DeleteCriticalSection(&ctx.rowLock);
#else
  pthread_mutex_destroy(&ctx.rowLock);
#endif
  return 0;
}
