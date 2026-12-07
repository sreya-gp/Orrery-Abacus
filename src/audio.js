/**
 * Procedural Web Audio synthesizer with optional asset buffer preloading.
 * Zero external runtime dependencies; unlocks cleanly on first user interaction.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.muted = false;
    this.volume = 0.8;
    this.unlocked = false;
    this.buffers = new Map();
    this.lastPlayed = new Map();
    this.musicMode = "SILENT";
    this.musicTimer = 0;
    this.musicStep = 0;
  }

  /** Ensure AudioContext exists and is resumed after a user gesture. */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.masterGain);

      this._preloadSamples();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  _syncMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.025);
  }

  toggleMute() {
    this.muted = !this.muted;
    this._syncMasterGain();
    return this.muted;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._syncMasterGain();
  }

  isMuted() {
    return this.muted;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    this._syncMasterGain();
  }

  getVolume() {
    return this.volume;
  }

  async _preloadSamples() {
    const files = {
      clack: "assets/sounds/bead-clack.wav",
      chime: "assets/sounds/orrery-chime.wav",
      pulse: "assets/sounds/tide-pulse.wav",
    };
    for (const [key, url] of Object.entries(files)) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        if (this.ctx) {
          const decoded = await this.ctx.decodeAudioData(arr);
          this.buffers.set(key, decoded);
        }
      } catch {
        // Procedural synth handles playback if fetch/decode is unavailable.
      }
    }
  }

  _canPlay() {
    return Boolean(this.ctx && !this.muted && this.ctx.state === "running");
  }

  _canPlayWithCooldown(key, minGapSec = 0.08) {
    if (!this._canPlay()) return false;
    const now = this.ctx.currentTime;
    const prev = this.lastPlayed.get(key) ?? -999;
    if (now - prev < minGapSec) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  _playTone({
    freq = 440,
    endFreq = null,
    type = "sine",
    duration = 0.15,
    gain = 0.14,
    delay = 0,
    bus = "sfx",
  }) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const scale = bus === "music" ? 1 : 1;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(Math.max(0.0001, gain * scale), now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    const dest =
      bus === "music" && this.musicGain
        ? this.musicGain
        : this.masterGain || this.ctx.destination;
    env.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _playBuffer(key, volume = 0.45, playbackRate = 1) {
    if (!this._canPlay()) return false;
    const buffer = this.buffers.get(key);
    if (!buffer) return false;
    const src = this.ctx.createBufferSource();
    const gainNode = this.ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    gainNode.gain.value = volume;
    src.connect(gainNode);
    gainNode.connect(this.masterGain || this.ctx.destination);
    src.start();
    return true;
  }

  playBeadSlide(pitchScale = 1) {
    if (!this._canPlayWithCooldown("bead_slide", 0.095)) return;
    this._playTone({
      freq: 410 * pitchScale,
      endFreq: 520 * pitchScale,
      type: "sine",
      duration: 0.05,
      gain: 0.055,
    });
  }

  playBeadSnap(pitchScale = 1) {
    if (!this._canPlayWithCooldown("bead_snap", 0.055)) return;
    if (this._playBuffer("clack", 0.34, pitchScale)) return;
    this._playTone({
      freq: 760 * pitchScale,
      endFreq: 340 * pitchScale,
      type: "triangle",
      duration: 0.058,
      gain: 0.14,
    });
  }

  playBeadClack(pitchScale = 1) {
    this.playBeadSnap(pitchScale);
  }

  playColumnAligned(streak = 1) {
    if (!this._canPlayWithCooldown("col_aligned", 0.14)) return;
    const boost = Math.pow(1.06, Math.min(5, Math.max(0, streak - 1)));
    this._playTone({ freq: 523.25 * boost, type: "triangle", duration: 0.18, gain: 0.11 });
    this._playTone({
      freq: 783.99 * boost,
      type: "sine",
      duration: 0.24,
      gain: 0.1,
      delay: 0.05,
    });
  }

  playIncorrectAdjustment() {
    if (!this._canPlayWithCooldown("bad_adjust", 0.18)) return;
    this._playTone({ freq: 175, endFreq: 118, type: "sawtooth", duration: 0.17, gain: 0.08 });
    this._playTone({ freq: 145, endFreq: 98, type: "triangle", duration: 0.2, gain: 0.08, delay: 0.05 });
  }

  playArmTick(speedScale = 1) {
    if (!this._canPlayWithCooldown("arm_tick", 0.85)) return;
    this._playTone({
      freq: 290 * Math.min(1.4, Math.max(0.7, speedScale)),
      endFreq: 180,
      type: "triangle",
      duration: 0.032,
      gain: 0.03,
    });
  }

  playRetrogradeReversal() {
    if (!this._canPlayWithCooldown("retro_flip", 0.4)) return;
    this._playTone({ freq: 620, endFreq: 280, type: "sine", duration: 0.28, gain: 0.1 });
    this._playTone({
      freq: 310,
      endFreq: 490,
      type: "triangle",
      duration: 0.26,
      gain: 0.08,
      delay: 0.12,
    });
  }

  playTideReversal(state = "EBB") {
    if (!this._canPlayWithCooldown("tide_flip", 0.45)) return;
    this._playBuffer("pulse", 0.28, state === "EBB" ? 0.92 : 1.08);
    this._playTone({
      freq: state === "EBB" ? 240 : 185,
      endFreq: state === "EBB" ? 165 : 290,
      type: "sine",
      duration: 0.34,
      gain: 0.11,
    });
  }

  playTimerWarning() {
    if (!this._canPlayWithCooldown("timer_warn", 0.88)) return;
    this._playTone({ freq: 920, endFreq: 860, type: "square", duration: 0.045, gain: 0.045 });
    this._playTone({
      freq: 740,
      endFreq: 690,
      type: "square",
      duration: 0.055,
      gain: 0.04,
      delay: 0.08,
    });
  }

  /** Procedural adaptive background music synced to game loop (no leaked intervals). */
  updateMusic(dt, mode = "SILENT") {
    if (this.musicMode !== mode) {
      this.musicMode = mode;
      this.musicTimer = 0;
      this.musicStep = 0;
    }
    if (mode === "SILENT" || !this._canPlay()) return;

    const tempoMap = {
      MENU: 0.72,
      GAMEPLAY: 0.48,
      LEVEL5: 0.3,
      VICTORY: 0.36,
    };
    const interval = tempoMap[mode] ?? 0.55;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer += interval;

    const step = this.musicStep % 8;
    this.musicStep += 1;

    if (mode === "MENU") {
      // Mysterious celestial observatory ambience
      const notes = [220, 261.63, 329.63, 392, 329.63, 293.66, 246.94, 293.66];
      this._playTone({
        freq: notes[step],
        type: "sine",
        duration: 0.85,
        gain: 0.12,
        bus: "music",
      });
      if (step % 4 === 0) {
        this._playTone({ freq: 110, type: "triangle", duration: 1.5, gain: 0.11, bus: "music" });
      }
    } else if (mode === "GAMEPLAY") {
      // Mechanical atmospheric clockwork
      const bass = [146.83, 146.83, 164.81, 130.81, 146.83, 196.0, 174.61, 164.81];
      const harp = [440, 0, 523.25, 493.88, 440, 0, 587.33, 523.25];
      if (step % 2 === 0) {
        this._playTone({
          freq: bass[step],
          type: "triangle",
          duration: 0.42,
          gain: 0.11,
          bus: "music",
        });
      }
      if (harp[step] > 0) {
        this._playTone({
          freq: harp[step],
          type: "sine",
          duration: 0.25,
          gain: 0.08,
          bus: "music",
        });
      }
    } else if (mode === "LEVEL5") {
      // Intense urgent Grand Orrery ostinato
      const bass = [130.81, 196.0, 155.56, 196.0, 130.81, 174.61, 146.83, 185.0];
      this._playTone({
        freq: bass[step],
        type: "triangle",
        duration: 0.22,
        gain: 0.12,
        bus: "music",
      });
      if (step % 2 === 1) {
        this._playTone({
          freq: bass[step] * 2,
          type: "sine",
          duration: 0.16,
          gain: 0.08,
          bus: "music",
        });
      }
    } else if (mode === "VICTORY") {
      // Triumphant radiant harmonic arpeggio
      const arp = [261.63, 329.63, 392.0, 523.25, 659.25, 523.25, 392.0, 783.99];
      this._playTone({
        freq: arp[step],
        type: "triangle",
        duration: 0.45,
        gain: 0.13,
        bus: "music",
      });
    }
  }

  playJump() {
    this._playTone({
      freq: 220,
      endFreq: 460,
      type: "sine",
      duration: 0.13,
      gain: 0.11,
    });
  }

  playMote() {
    this._playTone({ freq: 740, type: "sine", duration: 0.12, gain: 0.11 });
    this._playTone({ freq: 987.77, type: "triangle", duration: 0.16, gain: 0.09, delay: 0.05 });
  }

  playLockReady() {
    this._playTone({ freq: 587.33, type: "triangle", duration: 0.18, gain: 0.12 });
    this._playTone({ freq: 880, type: "sine", duration: 0.24, gain: 0.11, delay: 0.06 });
  }

  playOrreryChime() {
    this._playBuffer("chime", 0.4, 1);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._playTone({
        freq: n,
        type: "triangle",
        duration: 0.34,
        gain: 0.1,
        delay: idx * 0.055,
      });
    });
  }

  playSplash() {
    this._playBuffer("pulse", 0.28, 0.9);
    this._playTone({
      freq: 190,
      endFreq: 85,
      type: "sine",
      duration: 0.22,
      gain: 0.12,
    });
  }

  playDamage() {
    this._playTone({
      freq: 185,
      endFreq: 110,
      type: "sawtooth",
      duration: 0.2,
      gain: 0.09,
    });
  }

  playButton() {
    this._playTone({
      freq: 520,
      endFreq: 660,
      type: "sine",
      duration: 0.07,
      gain: 0.08,
    });
  }

  playLevelComplete() {
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, i) => {
      this._playTone({
        freq: f,
        type: "triangle",
        duration: 0.42,
        gain: 0.11,
        delay: i * 0.08,
      });
    });
  }

  playGameOver() {
    const descend = [329.63, 293.66, 246.94, 196.0];
    descend.forEach((f, i) => {
      this._playTone({
        freq: f,
        type: "sawtooth",
        duration: 0.3,
        gain: 0.08,
        delay: i * 0.12,
      });
    });
  }

  playVictory() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    fanfare.forEach((f, i) => {
      this._playTone({
        freq: f,
        type: "triangle",
        duration: 0.5,
        gain: 0.12,
        delay: i * 0.09,
      });
    });
  }
}
