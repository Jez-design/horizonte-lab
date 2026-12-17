/**
 * Interactive LIGO Binary Black Hole Merger & Spacetime Ripple Renderer
 * Renders:
 * 1) 2D Quadrupole gravitational-wave ripples h_+(r, phi, t) + inspiraling black hole pair -> Kerr ringdown
 * 2) Live Strain Waveform h(t) with playhead
 * 3) Live LIGO Q-Transform style Time-Frequency Chirp Spectrogram
 */

export class MergerVisualizer {
  constructor(rippleCanvas, strainCanvas, specCanvas) {
    this.rippleCanvas = rippleCanvas;
    this.strainCanvas = strainCanvas;
    this.specCanvas = specCanvas;
    this.rCtx = rippleCanvas.getContext('2d');
    this.sCtx = strainCanvas.getContext('2d');
    this.fCtx = specCanvas.getContext('2d');

    this.phys = null;
    this.waveform = null;
    this.progress = 0; // 0..1 across playback
    this.playing = true;
    this.playbackSec = 2.6;
    this.lastTs = performance.now();
    this.rafId = null;
  }

  setData(phys, waveform, restart = true) {
    this.phys = phys;
    this.waveform = waveform;
    if (restart) this.progress = 0;
    this._drawAll();
  }

  restart(durationSec = 2.6) {
    this.playbackSec = durationSec;
    this.progress = 0;
    this.playing = true;
  }

  setPlaying(flag) {
    this.playing = flag;
  }

  start() {
    this.lastTs = performance.now();
    const tick = (ts) => {
      const dt = Math.max(0, Math.min((ts - this.lastTs) / 1000, 0.05));
      this.lastTs = ts;

      if (this.playing && this.waveform) {
        this.progress += dt / this.playbackSec;
        if (this.progress > 1.0) {
          this.progress = 0; // Seamless loop
        }
      }
      this._drawAll();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  _prep(canvas, minH = 140) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(minH, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  _drawAll() {
    if (!this.phys || !this.waveform) return;
    this._drawRipples();
    this._drawStrain();
    this._drawSpectrogram();
  }

  _drawRipples() {
    const { ctx, w, h } = this._prep(this.rippleCanvas, 260);
    ctx.fillStyle = '#040710';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.min(w, h) * 0.48;

    const wf = this.waveform;
    const n = wf.strain.length;
    const idx = Math.max(0, Math.min(n - 1, Math.floor(this.progress * (n - 1))));
    const tNow = wf.times[idx]; // <=0 inspiral, >0 ringdown
    const phaseNow = wf.phaseArr[idx];
    const sepNow = wf.sepRg[idx];
    const merged = tNow > 0;

    // Energetic spacetime burst halo right at merger peak (t ~ 0)
    const burst = Math.exp(-Math.pow(tNow / Math.max(0.015, this.phys.tauQnmSec * 3.5), 2));
    if (burst > 0.03) {
      const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR * (0.45 + 0.5 * (1 - burst)));
      bg.addColorStop(0, `rgba(251, 191, 36, ${0.26 * burst})`);
      bg.addColorStop(0.5, `rgba(56, 189, 248, ${0.14 * burst})`);
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    // 1. Outgoing spiral quadrupole gravitational wave ripples h_+(r, phi, t_ret)
    // Sample retarded time t_ret = tNow - r / c_vis
    const rings = 36;
    const segs = 72;
    for (let ir = 4; ir <= rings; ir++) {
      const rFrac = ir / rings;
      const rad = rFrac * maxR;
      const delayIdx = Math.floor(rFrac * (n * 0.42));
      const srcIdx = idx - delayIdx;
      if (srcIdx < 0) continue;

      const sAmp = Math.abs(wf.strain[srcIdx]);
      const srcPhase = wf.phaseArr[srcIdx];
      const srcT = wf.times[srcIdx];
      const fade = (1 - rFrac * 0.72) * (0.14 + 0.55 * sAmp);
      if (fade < 0.03) continue;

      ctx.beginPath();
      for (let is = 0; is <= segs; is++) {
        const ang = (is / segs) * Math.PI * 2;
        // Quadrupole m=2 wave pattern cos(2*ang - phase_GW)
        const wave = Math.cos(2 * ang - srcPhase);
        const dr = wave * (3.5 + 8.5 * sAmp) * (1 - rFrac * 0.4);
        const px = cx + (rad + dr) * Math.cos(ang);
        const py = cy + (rad + dr) * Math.sin(ang);
        if (is === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle =
        srcT > 0
          ? `rgba(251, 191, 36, ${Math.min(0.65, fade)})` // Amber ringdown wave
          : `rgba(56, 189, 248, ${Math.min(0.55, fade)})`; // Cyan inspiral chirp wave
      ctx.lineWidth = srcT > 0 ? 1.5 : 1.15;
      ctx.stroke();
    }

    // 2. Binary black holes (inspiraling) OR single oscillating Kerr remnant (ringdown)
    const m1 = this.phys.m1;
    const m2 = this.phys.m2;
    const Mtot = this.phys.Mtot;
    const rScale = maxR * 0.022;

    if (!merged) {
      // Orbital angle = half of GW phase (quadrupole radiation is at 2 * f_orb!)
      const orbAngle = phaseNow * 0.5;
      const sepPx = Math.max(12, Math.min(maxR * 0.45, sepNow * rScale * 2.2));
      const r1Dist = sepPx * (m2 / Mtot);
      const r2Dist = sepPx * (m1 / Mtot);

      const x1 = cx + r1Dist * Math.cos(orbAngle);
      const y1 = cy + r1Dist * Math.sin(orbAngle);
      const x2 = cx - r2Dist * Math.cos(orbAngle);
      const y2 = cy - r2Dist * Math.sin(orbAngle);

      const rad1 = Math.max(7, Math.min(24, Math.sqrt(m1 / Mtot) * 20));
      const rad2 = Math.max(6, Math.min(22, Math.sqrt(m2 / Mtot) * 20));

      // Glowing orbital trail arc
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r1Dist, orbAngle - 1.4, orbAngle);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r2Dist, orbAngle + Math.PI - 1.4, orbAngle + Math.PI);
      ctx.stroke();

      // Draw BH1 & BH2 with photon-ring glow
      [
        { x: x1, y: y1, r: rad1, lbl: `${m1.toFixed(0)} M☉` },
        { x: x2, y: y2, r: rad2, lbl: `${m2.toFixed(0)} M☉` },
      ].forEach((bh) => {
        const g = ctx.createRadialGradient(bh.x, bh.y, bh.r * 0.7, bh.x, bh.y, bh.r * 2.3);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.55, 'rgba(56, 189, 248, 0.42)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bh.x, bh.y, bh.r * 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(bh.x, bh.y, bh.r, 0, Math.PI * 2);
        ctx.fillStyle = '#000';
        ctx.fill();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.fillText(bh.lbl, bh.x + bh.r + 5, bh.y + 3);
      });
    } else {
      // Single newly-formed Kerr remnant vibrating in quadrupole QNM ringdown!
      const damp = Math.exp(-tNow / Math.max(1e-4, this.phys.tauQnmSec));
      const osc = damp * Math.cos(phaseNow);
      const baseR = 23;
      const rx = baseR * (1 + 0.28 * osc);
      const ry = baseR * (1 - 0.28 * osc);

      const g = ctx.createRadialGradient(cx, cy, baseR * 0.6, cx, cy, baseR * 2.8);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.45, `rgba(251, 191, 36, ${0.25 + 0.55 * damp})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phaseNow * 0.35);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Phase HUD banner
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const stageText = !merged
      ? `FASE ESPIRAL (INSPIRAL) · f_GW = ${wf.freqHz[idx].toFixed(0)} Hz`
      : `RINGDOWN DE KERR (l=m=2) · f_QNM = ${this.phys.fQnmHz.toFixed(0)} Hz`;
    ctx.fillStyle = !merged ? '#7dd3fc' : '#fde68a';
    ctx.fillText(stageText, 12, 20);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`t − t_fusión = ${(tNow * 1000).toFixed(1)} ms`, 12, h - 12);
  }

  _drawStrain() {
    const { ctx, w, h } = this._prep(this.strainCanvas, 130);
    ctx.fillStyle = '#080d1a';
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 38, r: 12, t: 22, b: 24 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const wf = this.waveform;
    const n = wf.strain.length;
    const tMin = wf.times[0];
    const tMax = wf.times[n - 1];
    const toX = (t) => pad.l + ((t - tMin) / (tMax - tMin)) * pw;
    const toY = (s) => pad.t + ph * 0.5 - s * (ph * 0.42);

    // Zero baseline & merger line (t = 0)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(0));
    ctx.lineTo(pad.l + pw, toY(0));
    ctx.stroke();

    const mx = toX(0);
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(mx, pad.t);
    ctx.lineTo(mx, pad.t + ph);
    ctx.stroke();
    ctx.restore();

    // Waveform h_+(t)
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = toX(wf.times[i]);
      const y = toY(wf.strain[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Playhead
    const curIdx = Math.max(0, Math.min(n - 1, Math.floor(this.progress * (n - 1))));
    const px = toX(wf.times[curIdx]);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, pad.t);
    ctx.lineTo(px, pad.t + ph);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, toY(wf.strain[curIdx]), 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();

    // Labels
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`Deformación gravitacional h(t) · pico ≈ ${this.phys.hPeak.toExponential(1)}`, pad.l, 14);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('Fusión (t=0)', Math.min(w - 75, mx + 4), pad.t + 10);
    ctx.fillText(`${(tMin * 1000).toFixed(0)} ms`, pad.l, h - 7);
    ctx.fillText(`+${(tMax * 1000).toFixed(0)} ms`, w - 54, h - 7);
  }

  _drawSpectrogram() {
    const { ctx, w, h } = this._prep(this.specCanvas, 130);
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 42, r: 12, t: 22, b: 24 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const wf = this.waveform;
    const n = wf.freqHz.length;
    const tMin = wf.times[0];
    const tMax = wf.times[n - 1];
    const fMin = Math.max(10, this.phys.fStart * 0.75);
    const fMax = Math.max(100, this.phys.fQnmHz * 1.3);

    const toX = (t) => pad.l + ((t - tMin) / (tMax - tMin)) * pw;
    const toY = (f) => {
      const logMin = Math.log10(fMin);
      const logMax = Math.log10(fMax);
      const frac = (Math.log10(Math.max(fMin, f)) - logMin) / (logMax - logMin);
      return pad.t + ph - frac * ph;
    };

    // Subtle frequency grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    [30, 60, 120, 250, 500].forEach((f) => {
      if (f < fMin || f > fMax) return;
      const y = toY(f);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + pw, y);
      ctx.stroke();
      ctx.fillText(`${f}`, 6, y + 3);
    });

    // Draw LIGO Q-transform style glowing chirp track (frequency sweeps upward!)
    for (let i = 1; i < n; i += 2) {
      const x = toX(wf.times[i]);
      const y = toY(wf.freqHz[i]);
      const tRel = wf.times[i];
      const energy =
        tRel <= 0
          ? Math.pow(wf.freqHz[i] / this.phys.fQnmHz, 0.85)
          : Math.exp(-tRel / Math.max(1e-4, this.phys.tauQnmSec));
      if (energy < 0.04) continue;

      const rad = 5 + energy * 9;
      const g = ctx.createRadialGradient(x, y, 0.5, x, y, rad);
      g.addColorStop(0, `rgba(255, 250, 210, ${Math.min(0.85, energy * 0.9)})`);
      g.addColorStop(0.45, `rgba(249, 115, 22, ${Math.min(0.55, energy * 0.55)})`);
      g.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Playhead
    const curIdx = Math.max(0, Math.min(n - 1, Math.floor(this.progress * (n - 1))));
    const px = toX(wf.times[curIdx]);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, pad.t);
    ctx.lineTo(px, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('Espectrograma LIGO (Frecuencia Hz vs Tiempo · "Chirp")', pad.l, 14);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('Hz', 10, pad.t + 8);
  }
}
