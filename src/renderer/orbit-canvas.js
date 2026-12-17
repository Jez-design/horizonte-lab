import { createParticle, stepParticle, createTidalCloud } from '../physics/geodesics.js';

/**
 * Interactive Equatorial Relativistic Orbit, Time Dilation & Tidal Disruption Sandbox
 * Click and drag anywhere to launch a probe or photon with custom velocity vector,
 * or choose curated General Relativity presets.
 */
export class OrbitSandbox {
  constructor(canvas, onTelemetry) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onTelemetry = onTelemetry;

    this.spin = 0.72;
    this.observables = null;
    this.launchType = 'massive'; // 'massive' | 'photon'
    this.playing = true;
    this.speed = 1.0;
    this.viewRadiusRg = 26; // half-height in r_g

    this.particles = [];
    this.activeIdx = 0; // particle tracked by V_eff(r) & relativistic clocks
    this.activePreset = 'precession';

    // Interactive click-and-drag launch state
    this.dragging = false;
    this.dragStart = null; // world {x, y}
    this.dragCurrent = null; // world {x, y}

    this.lastTs = performance.now();
    this.rafId = null;

    this._bindEvents();
    this.resize();
  }

  setPhysics(spin, observables) {
    this.spin = spin;
    this.observables = observables;
  }

  setLaunchType(type) {
    this.launchType = type;
  }

  setPlaying(flag) {
    this.playing = flag;
  }

  setSpeed(val) {
    this.speed = val;
  }

  clear() {
    this.particles = [];
    this.activeIdx = 0;
    this._emitTelemetry();
  }

  loadPreset(presetId) {
    this.activePreset = presetId;
    this.particles = [];
    const a = this.spin;

    if (presetId === 'precession') {
      // S2-like eccentric relativistic rosette precession
      this.particles.push(
        createParticle({
          x: 18.5,
          y: 0,
          vx: 0,
          vy: 0.215,
          a,
          isPhoton: false,
          color: '#38bdf8',
          label: 'Estrella S2',
        })
      );
      this.activeIdx = 0;
    } else if (presetId === 'zoomwhirl') {
      // Relativistic zoom-whirl orbit skimming near unstable potential peak!
      this.particles.push(
        createParticle({
          x: 19.0,
          y: 0,
          vx: -0.02,
          vy: 0.168,
          a,
          isPhoton: false,
          color: '#f59e0b',
          label: 'Órbita Zoom-Whirl',
        })
      );
      this.activeIdx = 0;
    } else if (presetId === 'plunge') {
      // Probe plunging past ISCO into event horizon -> extreme time dilation
      this.particles.push(
        createParticle({
          x: 16.0,
          y: 2.5,
          vx: -0.08,
          vy: 0.132,
          a,
          isPhoton: false,
          color: '#f43f5e',
          label: 'Sonda Horizonte',
        })
      );
      this.activeIdx = 0;
    } else if (presetId === 'photons') {
      // Parallel beam of 9 photons probing critical impact parameter b_crit ~ 5.2 r_g
      const bs = [-11.5, -7.8, -5.85, -5.28, -4.4, 3.8, 5.18, 6.2, 9.5];
      bs.forEach((b, idx) => {
        const color = Math.abs(b) < 5.0 ? '#fb7185' : Math.abs(b) < 6.0 ? '#fbbf24' : '#67e8f9';
        this.particles.push(
          createParticle({
            x: -23.0,
            y: b,
            vx: 1.0,
            vy: 0.0,
            a,
            isPhoton: true,
            color,
            label: `Fotón b=${b.toFixed(1)}`,
          })
        );
        if (idx === 3) this.activeIdx = idx;
      });
    } else if (presetId === 'tidal') {
      // 42-particle star cloud undergoing relativistic tidal disruption (spaghettification)
      this.particles = createTidalCloud({
        cx: 17.5,
        cy: 3.5,
        vx: -0.155,
        vy: 0.165,
        radius: 1.55,
        count: 42,
        a,
      });
      this.activeIdx = 0;
    }

    this._emitTelemetry();
  }

  _screenToWorld(px, py) {
    const cx = this.cssW * 0.5;
    const cy = this.cssH * 0.5;
    const scale = Math.min(this.cssW, this.cssH) / (2 * this.viewRadiusRg);
    return {
      x: (px - cx) / scale,
      y: -(py - cy) / scale,
    };
  }

  _worldToScreen(wx, wy) {
    const cx = this.cssW * 0.5;
    const cy = this.cssH * 0.5;
    const scale = Math.min(this.cssW, this.cssH) / (2 * this.viewRadiusRg);
    return {
      x: cx + wx * scale,
      y: cy - wy * scale,
    };
  }

  _bindEvents() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      const rect = c.getBoundingClientRect();
      this.dragging = true;
      this.dragStart = this._screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      this.dragCurrent = { ...this.dragStart };
      c.setPointerCapture(e.pointerId);
    });

    c.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const rect = c.getBoundingClientRect();
      this.dragCurrent = this._screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    });

    const release = () => {
      if (!this.dragging) return;
      this.dragging = false;
      const dx = this.dragCurrent.x - this.dragStart.x;
      const dy = this.dragCurrent.y - this.dragStart.y;
      const mag = Math.hypot(dx, dy);

      let vx, vy;
      if (this.launchType === 'photon') {
        if (mag < 0.3) {
          // Default aim tangentially past the black hole
          const r = Math.hypot(this.dragStart.x, this.dragStart.y) || 1;
          vx = -this.dragStart.x / r;
          vy = -this.dragStart.y / r + 0.3;
        } else {
          vx = dx / mag;
          vy = dy / mag;
        }
      } else {
        if (mag < 0.3) {
          // Default near-circular prograde Keplerian velocity
          const r = Math.max(4, Math.hypot(this.dragStart.x, this.dragStart.y));
          const vCirc = Math.min(0.65, 1 / Math.sqrt(r));
          const ang = Math.atan2(this.dragStart.y, this.dragStart.x);
          vx = -Math.sin(ang) * vCirc;
          vy = Math.cos(ang) * vCirc;
        } else {
          // Map drag distance in r_g smoothly to local velocity v/c (0.04 .. 0.72)
          const vScale = Math.min(0.72, mag * 0.038);
          vx = (dx / mag) * vScale;
          vy = (dy / mag) * vScale;
        }
      }

      const palette = ['#38bdf8', '#fbbf24', '#34d399', '#c084fc', '#fb7185'];
      const color =
        this.launchType === 'photon'
          ? '#fde047'
          : palette[this.particles.length % palette.length];

      const p = createParticle({
        x: this.dragStart.x,
        y: this.dragStart.y,
        vx,
        vy,
        a: this.spin,
        isPhoton: this.launchType === 'photon',
        color,
        label: this.launchType === 'photon' ? 'Fotón manual' : `Sonda #${this.particles.length + 1}`,
      });

      // Keep tidal cloud uncluttered if user switches to manual launches
      if (this.particles.length > 20) {
        this.particles = [];
      }
      this.particles.push(p);
      this.activeIdx = this.particles.length - 1;
      this._emitTelemetry();
    };

    c.addEventListener('pointerup', release);
    c.addEventListener('pointercancel', release);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const cssW = Math.max(1, Math.floor(rect.width));
    const cssH = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== Math.floor(cssW * dpr) || this.canvas.height !== Math.floor(cssH * dpr)) {
      this.canvas.width = Math.floor(cssW * dpr);
      this.canvas.height = Math.floor(cssH * dpr);
    }
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
  }

  start() {
    const loop = (ts) => {
      const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
      this.lastTs = ts;
      this.resize();

      if (this.playing && this.particles.length > 0) {
        const dLam = dt * 6.2 * this.speed;
        for (const p of this.particles) {
          stepParticle(p, p.isPhoton ? dLam * 1.45 : dLam, this.spin, 52);
        }
        this._emitTelemetry();
      }

      this._draw();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  _emitTelemetry() {
    if (!this.onTelemetry) return;
    const p = this.particles[this.activeIdx] || this.particles[0] || null;
    this.onTelemetry(p);
  }

  _draw() {
    const ctx = this.ctx;
    const w = this.cssW;
    const h = this.cssH;
    if (!w || !h) return;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Deep observatory background with subtle relativistic gravity-well curvature glow
    ctx.fillStyle = '#050914';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = Math.min(w, h) / (2 * this.viewRadiusRg);
    const wellGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.min(w, h) * 0.52);
    wellGrad.addColorStop(0.0, 'rgba(249, 115, 22, 0.14)');
    wellGrad.addColorStop(0.22, 'rgba(139, 92, 246, 0.10)');
    wellGrad.addColorStop(0.55, 'rgba(14, 116, 144, 0.05)');
    wellGrad.addColorStop(1.0, 'rgba(5, 9, 20, 0.0)');
    ctx.fillStyle = wellGrad;
    ctx.fillRect(0, 0, w, h);
    const obs = this.observables;
    const rPlus = obs ? obs.rPlus : 2.0;
    const rPh = obs ? obs.rPhPro : 3.0;
    const rIsco = obs ? obs.rIscoPro : 6.0;

    // Coordinate polar grid (every 5 r_g)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
    ctx.lineWidth = 1;
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
    for (let r = 5; r <= 25; r += 5) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillText(`${r} r_g`, cx + r * scale + 3, cy - 3);
    }

    // Crosshairs
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    // ISCO ring (prograde)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rIsco * scale, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.82)';
    ctx.fillText(`ISCO (${rIsco.toFixed(2)})`, cx + 6, cy - rIsco * scale - 8);
    ctx.restore();

    // Prograde Photon Sphere ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rPh * scale, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // Equatorial Ergosphere (always r = 2 r_g in Kerr!)
    if (this.spin > 0.05) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 2.0 * scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(139, 92, 246, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Animated frame-dragging swirl arcs inside/around ergosphere
      const tSwirl = performance.now() * 0.0018 * (0.3 + this.spin);
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.48)';
      ctx.lineWidth = 1.1;
      for (let k = 0; k < 4; k++) {
        const ang = tSwirl + (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.55 * scale, ang, ang + 0.65);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Event Horizon (r_+)
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, rPlus * scale * 0.7, cx, cy, rPlus * scale * 2.1);
    glow.addColorStop(0, 'rgba(0,0,0,1)');
    glow.addColorStop(0.5, 'rgba(249, 115, 22, 0.25)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, rPlus * scale * 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, rPlus * scale), 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Draw luminous progressive comet trails & glowing heads
    const isCloud = this.particles.length > 15;
    this.particles.forEach((p, idx) => {
      const nPts = p.trail.length;
      if (nPts > 1) {
        if (isCloud) {
          ctx.beginPath();
          for (let i = 0; i < nPts; i++) {
            const pt = this._worldToScreen(p.trail[i].x, p.trail[i].y);
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = 0.34;
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.globalAlpha = 1.0;
        } else {
          // Segmented comet-fade trail (4 opacity bands for crisp luminous tail at 60 FPS!)
          const bands = 4;
          for (let b = 0; b < bands; b++) {
            const start = Math.floor((b / bands) * (nPts - 1));
            const end = Math.min(nPts - 1, Math.floor(((b + 1) / bands) * (nPts - 1)) + 1);
            if (end <= start) continue;
            ctx.beginPath();
            for (let i = start; i <= end; i++) {
              const pt = this._worldToScreen(p.trail[i].x, p.trail[i].y);
              if (i === start) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            }
            ctx.strokeStyle = p.color;
            const bandAlpha = 0.16 + ((b + 1) / bands) * (idx === this.activeIdx ? 0.82 : 0.56);
            ctx.globalAlpha = bandAlpha;
            ctx.lineWidth = (idx === this.activeIdx ? 1.2 : 0.9) + ((b + 1) / bands) * 1.3;
            ctx.stroke();
          }
          ctx.globalAlpha = 1.0;
        }
      }

      if (!p.captured && !p.escaped) {
        const head = this._worldToScreen(p.r * Math.cos(p.phi), p.r * Math.sin(p.phi));
        const rHead = isCloud ? 2.6 : p.isPhoton ? 3.4 : 4.8;
        if (!isCloud) {
          const hg = ctx.createRadialGradient(head.x, head.y, 1, head.x, head.y, rHead * 3.2);
          hg.addColorStop(0, p.color);
          hg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = hg;
          ctx.globalAlpha = 0.45;
          ctx.beginPath();
          ctx.arc(head.x, head.y, rHead * 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1.0;
        }
        ctx.beginPath();
        ctx.arc(head.x, head.y, rHead, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();

        if (!isCloud && idx === this.activeIdx) {
          ctx.beginPath();
          ctx.arc(head.x, head.y, 9.0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.72)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }
    });

    // Draw interactive launch sling vector while dragging
    if (this.dragging && this.dragStart && this.dragCurrent) {
      const s = this._worldToScreen(this.dragStart.x, this.dragStart.y);
      const e = this._worldToScreen(this.dragCurrent.x, this.dragCurrent.y);
      ctx.save();
      ctx.strokeStyle = this.launchType === 'photon' ? '#fde047' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();

      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      const dragRg = Math.hypot(this.dragCurrent.x - this.dragStart.x, this.dragCurrent.y - this.dragStart.y);
      const speedLabel =
        this.launchType === 'photon'
          ? 'Fotón (v = 1.00 c)'
          : `v₀ = ${Math.min(0.72, Math.max(0.05, dragRg * 0.038)).toFixed(2)} c`;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(speedLabel, e.x + 8, e.y - 6);
      ctx.restore();
    }

    // Legend in top-left corner
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.fillText('Plano ecuatorial (θ = 90°) · Arrastra para lanzar', 12, 18);

    // Mini legend bottom-left
    const ly = h - 12;
    ctx.fillStyle = '#fb923c'; ctx.fillText(`● r_+ = ${rPlus.toFixed(2)}`, 12, ly);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(`● r_ph = ${rPh.toFixed(2)}`, 96, ly);
    ctx.fillStyle = '#38bdf8'; ctx.fillText(`● ISCO = ${rIsco.toFixed(2)} r_g`, 182, ly);

    ctx.restore();
  }
}
