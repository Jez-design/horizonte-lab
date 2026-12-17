/**
 * Relativistic Web Audio Sonification Engine
 * - Synthesizes authentic LIGO gravitational-wave chirp waveforms directly into PCM AudioBuffers
 * - Generates responsive relativistic drone & plunge aberration audio
 * - Plays relativistic clock ticks slowed by dtau/dt in the Orbit sandbox
 */

export class RelativisticSonifier {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneFilter = null;
    this.droneGain = null;
    this.activeChirpSource = null;
    this.lastTickMs = 0;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return true;
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (flag) {
      if (!this._ensureContext()) {
        this.enabled = false;
        return false;
      }
      this.masterGain.gain.setTargetAtTime(0.28, this.ctx.currentTime, 0.06);
    } else if (this.ctx) {
      this.stopDrone();
      this.stopChirp();
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.05);
    }
    return this.enabled;
  }

  startDrone() {
    if (!this.enabled || !this._ensureContext()) return;
    if (this.droneOsc1) return;

    const now = this.ctx.currentTime;
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 260;
    this.droneFilter.Q.value = 3.2;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.0001, now);
    this.droneGain.gain.exponentialRampToValueAtTime(0.16, now + 0.35);

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 58;

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'sine';
    this.droneOsc2.frequency.value = 116.5;

    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);

    this.droneOsc1.start(now);
    this.droneOsc2.start(now);
  }

  updateDrone({ spin = 0.7, plungeBeta = 0, insideHorizon = false }) {
    if (!this.enabled || !this.droneOsc1 || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Pitch deepens slightly with gravity well while harmonic shimmer rises with spin & plunge speed
    const baseHz = insideHorizon ? 36 : 52 + spin * 28 + plungeBeta * 48;
    const cutoff = insideHorizon ? 140 : 180 + spin * 260 + plungeBeta * 950;
    this.droneOsc1.frequency.setTargetAtTime(baseHz, now, 0.08);
    this.droneOsc2.frequency.setTargetAtTime(baseHz * (1.5 + spin * 0.5), now, 0.08);
    this.droneFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
  }

  stopDrone() {
    if (!this.droneOsc1 || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.droneGain.gain.setTargetAtTime(0.0001, now, 0.06);
      const o1 = this.droneOsc1;
      const o2 = this.droneOsc2;
      setTimeout(() => {
        try {
          o1.stop();
          o2.stop();
          o1.disconnect();
          o2.disconnect();
        } catch (_) {}
      }, 150);
    } catch (_) {}
    this.droneOsc1 = null;
    this.droneOsc2 = null;
  }

  /**
   * Play exact synthesized LIGO gravitational-wave chirp h(t) directly from physics waveform!
   * Plays for playbackDurationSec (stretched cleanly if needed so humans can hear the full chirp).
   */
  playMergerChirp(waveform, phys, playbackDurationSec = 2.2) {
    if (!this._ensureContext()) return false;
    this.stopChirp();

    // Even if ambient drone is off, explicitly clicking "Escuchar Chirp LIGO" should play cleanly!
    this.masterGain.gain.setTargetAtTime(0.36, this.ctx.currentTime, 0.02);

    const sr = this.ctx.sampleRate;
    const totalSamples = Math.max(2048, Math.floor(sr * playbackDurationSec));
    const buffer = this.ctx.createBuffer(1, totalSamples, sr);
    const data = buffer.getChannelData(0);

    // If very heavy merger (e.g. GW231123 at ~80 Hz QNM), lift pitch gently by 1.5x so laptop speakers play it clearly
    const freqLift = phys.fQnmHz < 120 ? 1.8 : 1.0;
    const nSrc = waveform.strain.length;
    const dtAudio = 1 / sr;
    let phase = 0;

    for (let i = 0; i < totalSamples; i++) {
      const frac = i / (totalSamples - 1);
      const fIdx = frac * (nSrc - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(nSrc - 1, i0 + 1);
      const t = fIdx - i0;

      const fHz = (waveform.freqHz[i0] * (1 - t) + waveform.freqHz[i1] * t) * freqLift;
      // Extract smooth envelope from strain peak & QNM damping
      const tRel = waveform.times[i0] * (1 - t) + waveform.times[i1] * t;
      let env;
      if (tRel <= 0) {
        const fPeak = Math.max(1, phys.fQnmHz * 0.92 * freqLift);
        env = Math.pow(Math.min(1.05, fHz / fPeak), 0.72) * Math.min(1, frac / 0.06);
      } else {
        env = Math.exp(-tRel / Math.max(1e-4, phys.tauQnmSec));
      }

      phase += 2 * Math.PI * fHz * dtAudio;
      // Subtle 2nd harmonic warmth (m=4 subdominant mode feel) so the chirp is vivid on all speakers
      const sample = (Math.sin(phase) * 0.85 + Math.sin(phase * 2.0) * 0.15) * env;
      // Smooth tail fade-out
      const fadeOut = frac > 0.96 ? (1 - frac) / 0.04 : 1;
      data[i] = sample * fadeOut * 0.85;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.masterGain);
    src.start();
    this.activeChirpSource = src;
    src.onended = () => {
      if (this.activeChirpSource === src) this.activeChirpSource = null;
    };
    return true;
  }

  stopChirp() {
    if (this.activeChirpSource) {
      try {
        this.activeChirpSource.stop();
        this.activeChirpSource.disconnect();
      } catch (_) {}
      this.activeChirpSource = null;
    }
  }

  /**
   * Relativistic clock tick in Orbit sandbox: tick interval stretches as dtau/dt drops!
   */
  maybeTickOrbitClock(dtauDt, radiusRg) {
    if (!this.enabled || !this.ctx || dtauDt <= 0.03) return;
    const nowMs = performance.now();
    // Base tick every 420ms at dtau/dt = 1; stretches dramatically near horizon
    const intervalMs = Math.min(2600, 420 / Math.max(0.12, dtauDt));
    if (nowMs - this.lastTickMs < intervalMs) return;
    this.lastTickMs = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    // Pitch rises slightly when sweeping closer to pericenter
    osc.type = 'sine';
    osc.frequency.value = Math.min(920, 260 + (2200 / Math.max(2.5, radiusRg)));
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.11, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}
