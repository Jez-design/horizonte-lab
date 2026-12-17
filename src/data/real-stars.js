/**
 * Real J2000 Bright Star & Constellation Catalog (Hipparcos / Gaia DR3 Reference)
 * Exact J2000 Right Ascension (hours), Declination (degrees), Visual Magnitude (V),
 * and true spectral color temperature.
 *
 * Pre-renders into a high-resolution 2048x1024 equirectangular sky canvas for
 * exact Kerr-Schild gravitational lensing (double images, Einstein rings & Eddington deflection).
 */

export const REAL_STARS = [
  // === ORIÓN (Belt & Shoulders — iconic gravitational lensing target!) ===
  { id: 'Betelgeuse', ra: 5.9195, dec: 7.407, mag: 0.42, col: '#ffb078' },
  { id: 'Rigel',      ra: 5.2423, dec: -8.202, mag: 0.13, col: '#b8d8ff' },
  { id: 'Bellatrix',  ra: 5.4189, dec: 6.350, mag: 1.64, col: '#b5d4ff' },
  { id: 'Mintaka',    ra: 5.5334, dec: -0.299, mag: 2.23, col: '#a8ccff' },
  { id: 'Alnilam',    ra: 5.6036, dec: -1.202, mag: 1.69, col: '#a8ccff' },
  { id: 'Alnitak',    ra: 5.6793, dec: -1.943, mag: 1.77, col: '#a8ccff' },
  { id: 'Saiph',      ra: 5.7959, dec: -9.670, mag: 2.09, col: '#b2d2ff' },
  { id: 'Meissa',     ra: 5.5856, dec: 9.934, mag: 3.33, col: '#a8ccff' },

  // === SAGITARIO (Teapot — Galactic Center / Sagittarius A* direction!) ===
  { id: 'KausAus',    ra: 18.4029, dec: -34.385, mag: 1.85, col: '#cfe4ff' },
  { id: 'Nunki',      ra: 18.9211, dec: -26.297, mag: 2.05, col: '#b4d2ff' },
  { id: 'Ascella',    ra: 19.0435, dec: -29.880, mag: 2.60, col: '#e4efff' },
  { id: 'KausMed',    ra: 18.3499, dec: -29.828, mag: 2.70, col: '#ffc88a' },
  { id: 'KausBor',    ra: 18.4660, dec: -25.422, mag: 2.82, col: '#ffd099' },
  { id: 'Alnasl',     ra: 18.0968, dec: -30.424, mag: 2.98, col: '#ffd4a3' },
  { id: 'PhiSgr',     ra: 18.7609, dec: -26.991, mag: 3.17, col: '#c4deff' },
  { id: 'TauSgr',     ra: 19.1157, dec: -27.670, mag: 3.32, col: '#ffd099' },

  // === ESCORPIO (Galactic Plane neighbor of Sgr A*) ===
  { id: 'Antares',    ra: 16.4901, dec: -26.432, mag: 0.96, col: '#ff965c' },
  { id: 'Shaula',     ra: 17.5601, dec: -37.104, mag: 1.63, col: '#b4d2ff' },
  { id: 'Sargas',     ra: 17.6220, dec: -42.998, mag: 1.87, col: '#fff3db' },
  { id: 'Dschubba',   ra: 16.0056, dec: -22.622, mag: 2.32, col: '#a8ccff' },
  { id: 'EpsSco',     ra: 16.8361, dec: -34.293, mag: 2.29, col: '#ffc98c' },
  { id: 'Graffias',   ra: 16.0906, dec: -19.805, mag: 2.62, col: '#aecfff' },
  { id: 'Lesath',     ra: 17.5127, dec: -37.296, mag: 2.70, col: '#b4d2ff' },
  { id: 'ZetaSco',    ra: 16.9098, dec: -42.361, mag: 3.62, col: '#ffb878' },
  { id: 'EtaSco',     ra: 17.2025, dec: -43.239, mag: 3.33, col: '#fff1d6' },
  { id: 'KappaSco',   ra: 17.7081, dec: -39.030, mag: 2.41, col: '#b4d2ff' },

  // === CRUZ DEL SUR & CENTAURO (Cielo Austral de Chile / ALMA & Paranal) ===
  { id: 'Acrux',      ra: 12.4433, dec: -63.099, mag: 0.76, col: '#adcfff' },
  { id: 'Mimosa',     ra: 12.7953, dec: -59.689, mag: 1.25, col: '#adcfff' },
  { id: 'Gacrux',     ra: 12.5194, dec: -57.113, mag: 1.63, col: '#ff9860' },
  { id: 'Imai',       ra: 12.2524, dec: -58.749, mag: 2.79, col: '#b4d2ff' },
  { id: 'AlphaCen',   ra: 14.6601, dec: -60.834, mag: -0.01, col: '#fff2d6' },
  { id: 'Hadar',      ra: 14.0637, dec: -60.373, mag: 0.61, col: '#b0d0ff' },

  // === CISNE (Cygnus X-1 host constellation) ===
  { id: 'Deneb',      ra: 20.6905, dec: 45.280, mag: 1.25, col: '#e8f1ff' },
  { id: 'Sadr',       ra: 20.3705, dec: 40.257, mag: 2.23, col: '#fff4dd' },
  { id: 'GienahCyg',  ra: 20.7702, dec: 33.970, mag: 2.48, col: '#ffd4a3' },
  { id: 'Albireo',    ra: 19.5120, dec: 27.960, mag: 3.05, col: '#ffc480' },
  { id: 'DeltaCyg',   ra: 19.7496, dec: 45.131, mag: 2.87, col: '#cfe4ff' },

  // === BRIGHT NAVIGATION STARS (All-sky Gaia/Hipparcos anchors) ===
  { id: 'Sirius',     ra: 6.7525,  dec: -16.716, mag: -1.46, col: '#e0eeff' },
  { id: 'Canopus',    ra: 6.3992,  dec: -52.696, mag: -0.74, col: '#f4f7ff' },
  { id: 'Arcturus',   ra: 14.2610, dec: 19.182,  mag: -0.05, col: '#ffbe7d' },
  { id: 'Vega',       ra: 18.6156, dec: 38.784,  mag: 0.03,  col: '#dcebff' },
  { id: 'Capella',    ra: 5.2781,  dec: 45.998,  mag: 0.08,  col: '#ffebb8' },
  { id: 'Procyon',    ra: 7.6550,  dec: 5.225,   mag: 0.34,  col: '#fff6e6' },
  { id: 'Achernar',   ra: 1.6286,  dec: -57.237, mag: 0.46,  col: '#bdd8ff' },
  { id: 'Altair',     ra: 19.8464, dec: 8.868,   mag: 0.76,  col: '#eef4ff' },
  { id: 'Aldebaran',  ra: 4.5987,  dec: 16.509,  mag: 0.86,  col: '#ffb370' },
  { id: 'Spica',      ra: 13.4199, dec: -11.161, mag: 0.97,  col: '#b0d0ff' },
  { id: 'Pollux',     ra: 7.7553,  dec: 28.026,  mag: 1.14,  col: '#ffd49c' },
  { id: 'Fomalhaut',  ra: 22.9608, dec: -29.622, mag: 1.16,  col: '#e6f0ff' },
  { id: 'Regulus',    ra: 10.1395, dec: 11.967,  mag: 1.36,  col: '#c4deff' },
  { id: 'Adhara',     ra: 6.9771,  dec: -28.972, mag: 1.50,  col: '#b4d4ff' },
  { id: 'Castor',     ra: 7.5767,  dec: 31.888,  mag: 1.58,  col: '#e6f0ff' },
  { id: 'Mirfak',     ra: 3.4054,  dec: 49.861,  mag: 1.79,  col: '#fff4dc' },
  { id: 'Alkaid',     ra: 13.7923, dec: 49.313,  mag: 1.85,  col: '#b8d6ff' },
  { id: 'Polaris',    ra: 2.5303,  dec: 89.264,  mag: 1.98,  col: '#fff4dc' },
];

export const CONSTELLATION_LINES = [
  // Orión
  ['Betelgeuse', 'Bellatrix'], ['Bellatrix', 'Mintaka'], ['Mintaka', 'Alnilam'],
  ['Alnilam', 'Alnitak'], ['Alnitak', 'Betelgeuse'], ['Mintaka', 'Rigel'],
  ['Rigel', 'Saiph'], ['Saiph', 'Alnitak'], ['Betelgeuse', 'Meissa'], ['Bellatrix', 'Meissa'],
  // Sagitario (Tetera)
  ['Alnasl', 'KausMed'], ['KausMed', 'KausAus'], ['KausAus', 'Ascella'],
  ['Ascella', 'TauSgr'], ['TauSgr', 'Nunki'], ['Nunki', 'PhiSgr'],
  ['PhiSgr', 'KausBor'], ['KausBor', 'KausMed'], ['PhiSgr', 'KausMed'], ['Alnasl', 'KausBor'],
  // Escorpio
  ['Graffias', 'Dschubba'], ['Dschubba', 'Antares'], ['Antares', 'EpsSco'],
  ['EpsSco', 'ZetaSco'], ['ZetaSco', 'EtaSco'], ['EtaSco', 'Sargas'],
  ['Sargas', 'KappaSco'], ['KappaSco', 'Shaula'], ['Shaula', 'Lesath'],
  // Cruz del Sur
  ['Gacrux', 'Acrux'], ['Imai', 'Mimosa'],
  // Cisne (Cruz del Norte)
  ['Deneb', 'Sadr'], ['Sadr', 'Albireo'], ['DeltaCyg', 'Sadr'], ['Sadr', 'GienahCyg'],
];

// Deterministic PRNG for realistic Milky Way background star field (density peaked along real Galactic Plane!)
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Convert J2000 (RA hours, Dec deg) -> equirectangular texture (u, v) in [0, 1].
 * Rotated cleanly in RA so Orion & Sagittarius sit prominently on the viewer's initial horizon!
 */
function raDecToUv(raHours, decDeg) {
  // Shift RA so Orion (~5.6h) and Sagittarius (~18.4h) frame opposite sides of the default view
  const u = (((raHours - 5.6) / 24.0) % 1 + 1) % 1;
  const v = (90.0 - decDeg) / 180.0;
  return { u, v };
}

/**
 * Generate a 2048x1024 real-sky equirectangular Canvas with:
 * - Authentic tilted Galactic Plane Milky Way luminosity + dust rifts (aligned to Sgr A*!)
 * - 3,600 realistic background stars following the Galactic latitude distribution
 * - All real J2000 catalog stars with true magnitudes & spectral colors
 * - Optional subtle cyan constellation guide lines (which visibly bend & duplicate around the black hole!)
 */
export function buildRealSkyCanvas(showConstellationLines = true) {
  const W = 4096;
  const H = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Deep space base
  ctx.fillStyle = '#02040a';
  ctx.fillRect(0, 0, W, H);

  // 1. Real Galactic Plane Milky Way band (North Galactic Pole at RA=12.857h, Dec=+27.128°)
  const ngpRa = (12.857 / 24) * Math.PI * 2;
  const ngpDec = (27.128 * Math.PI) / 180;
  const ngp = [
    Math.cos(ngpDec) * Math.cos(ngpRa),
    Math.sin(ngpDec),
    Math.cos(ngpDec) * Math.sin(ngpRa),
  ];
  // Galactic Center (Sgr A*: RA=17.761h, Dec=-29.008°)
  const gcRa = (17.761 / 24) * Math.PI * 2;
  const gcDec = (-29.008 * Math.PI) / 180;
  const gc = [
    Math.cos(gcDec) * Math.cos(gcRa),
    Math.sin(gcDec),
    Math.cos(gcDec) * Math.sin(gcRa),
  ];

  const rand = mulberry32(20260410);

  // Soft Galactic nebulosity clouds along the real Milky Way plane (subtle, smooth, never blocky)
  for (let i = 0; i < 480; i++) {
    const raH = rand() * 24;
    const decD = (Math.asin(2 * rand() - 1) * 180) / Math.PI;
    const raR = (raH / 24) * Math.PI * 2;
    const decR = (decD * Math.PI) / 180;
    const vx = Math.cos(decR) * Math.cos(raR);
    const vy = Math.sin(decR);
    const vz = Math.cos(decR) * Math.sin(raR);

    const sinB = vx * ngp[0] + vy * ngp[1] + vz * ngp[2];
    const absB = Math.abs(sinB);
    if (absB > 0.25) continue;

    const toGC = Math.max(0, vx * gc[0] + vy * gc[1] + vz * gc[2]);
    const { u, v } = raDecToUv(raH, decD);
    const px = u * W;
    const py = v * H;
    const rad = 52 + rand() * 105;
    const alpha = (0.015 + 0.042 * Math.pow(toGC, 2.2)) * Math.exp(-absB * 9.0);

    const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
    if (toGC > 0.72) {
      g.addColorStop(0, `rgba(255, 206, 152, ${alpha * 1.45})`);
    } else {
      g.addColorStop(0, `rgba(128, 168, 245, ${alpha})`);
    }
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 1b. Crisp real deep-sky galaxies (Andromeda M31, LMC, SMC & Virgo Cluster ellipticals!)
  const realGalaxies = [
    { ra: 0.712, dec: 41.269, rx: 14, ry: 4.5, ang: 0.62, col: 'rgba(255, 232, 198, 0.55)', label: 'M31 Andrómeda' },
    { ra: 5.392, dec: -69.756, rx: 18, ry: 11, ang: -0.3, col: 'rgba(182, 212, 255, 0.34)', label: 'Gran Nube Magallanes' },
    { ra: 0.878, dec: -72.800, rx: 9, ry: 5.5, ang: 0.4, col: 'rgba(182, 212, 255, 0.28)', label: '' },
    { ra: 12.42, dec: 12.95, rx: 6, ry: 4.5, ang: 0.2, col: 'rgba(255, 224, 178, 0.42)', label: 'Cúmulo Virgo' },
    { ra: 12.60, dec: 11.65, rx: 4.5, ry: 3.2, ang: -0.5, col: 'rgba(255, 220, 172, 0.36)', label: '' },
    { ra: 12.38, dec: 14.42, rx: 5.0, ry: 2.2, ang: 0.9, col: 'rgba(220, 235, 255, 0.35)', label: '' },
    { ra: 12.55, dec: 25.98, rx: 5.5, ry: 1.8, ang: -0.25, col: 'rgba(240, 230, 210, 0.38)', label: '' },
  ];
  for (const gal of realGalaxies) {
    const { u, v } = raDecToUv(gal.ra, gal.dec);
    const px = u * W;
    const py = v * H;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(gal.ang);
    ctx.scale(1, gal.ry / gal.rx);
    const gg = ctx.createRadialGradient(0, 0, 0.5, 0, 0, gal.rx * 2.2);
    gg.addColorStop(0, '#fff7e8');
    gg.addColorStop(0.28, gal.col);
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(0, 0, gal.rx * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (showConstellationLines && gal.label) {
      ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = 'rgba(253, 230, 138, 0.60)';
      ctx.fillText(gal.label, px + gal.rx + 6, py + 5);
    }
  }

  // 2. 5,200 crisp pinpoint Gaia-like background stars concentrated along the Galactic Plane
  const spectralPalette = ['#a8ccff', '#cde0ff', '#eef4ff', '#fff6e4', '#ffd8a4', '#ffb478'];
  for (let i = 0; i < 5200; i++) {
    const raH = rand() * 24;
    const decD = (Math.asin(2 * rand() - 1) * 180) / Math.PI;
    const raR = (raH / 24) * Math.PI * 2;
    const decR = (decD * Math.PI) / 180;
    const vx = Math.cos(decR) * Math.cos(raR);
    const vy = Math.sin(decR);
    const vz = Math.cos(decR) * Math.sin(raR);
    const absB = Math.abs(vx * ngp[0] + vy * ngp[1] + vz * ngp[2]);

    if (absB > 0.35 && rand() < 0.58) continue;

    const { u, v } = raDecToUv(raH, decD);
    const px = u * W;
    const py = v * H;
    const bright = Math.pow(rand(), 3.6);
    const radius = 0.75 + bright * 1.65;
    const col = spectralPalette[Math.floor(rand() * spectralPalette.length)];
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.28 + bright * 0.72;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;

  // 3. Optional subtle constellation stick lines (visibly bend into crisp relativistic arcs!)
  const starMap = new Map(REAL_STARS.map((s) => [s.id, s]));
  if (showConstellationLines) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.30)';
    ctx.lineWidth = 2.0;
    for (const [aId, bId] of CONSTELLATION_LINES) {
      const sa = starMap.get(aId);
      const sb = starMap.get(bId);
      if (!sa || !sb) continue;
      const pa = raDecToUv(sa.ra, sa.dec);
      const pb = raDecToUv(sb.ra, sb.dec);
      if (Math.abs(pa.u - pb.u) > 0.5) continue;
      ctx.beginPath();
      ctx.moveTo(pa.u * W, pa.v * H);
      ctx.lineTo(pb.u * W, pb.v * H);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Draw real named Hipparcos / Gaia DR3 bright stars with razor-sharp pinpoint core + tight airy halo
  for (const s of REAL_STARS) {
    const { u, v } = raDecToUv(s.ra, s.dec);
    const px = u * W;
    const py = v * H;
    const flux = Math.max(0.25, Math.min(2.4, Math.pow(10, -0.20 * (s.mag - 1.5))));
    const coreR = 1.6 + Math.min(2.4, flux * 1.1);
    const haloR = coreR * 3.1;

    const g = ctx.createRadialGradient(px, py, 0.2, px, py, haloR);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.26, s.col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, haloR, 0, Math.PI * 2);
    ctx.fill();

    if (
      showConstellationLines &&
      ['Betelgeuse', 'Rigel', 'Sirius', 'Antares', 'Deneb', 'Acrux', 'AlphaCen', 'Vega', 'Nunki'].includes(s.id)
    ) {
      ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.fillText(s.id === 'AlphaCen' ? 'α Centauri' : s.id, px + haloR * 0.65 + 4, py + 6);
    }
  }

  return canvas;
}
