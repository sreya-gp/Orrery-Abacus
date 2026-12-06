/**
 * Procedural Web Audio synthesizer with optional asset buffer preloading.
 * Zero external runtime dependencies; unlocks cleanly on first user interaction.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.8;
    this.unlocked = false;
    this.buffers = new Map();
  }

  /** Ensure AudioContext exists and is resumed after a user gesture. */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this._preloadSamples();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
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

  _playTone({
    freq = 440,
    endFreq = null,
    type = "sine",
    duration = 0.15,
    gain = 0.14,
    delay = 0,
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

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(Math.max(0.0001, gain * this.volume), now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(this.ctx.destination);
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
    gainNode.gain.value = volume * this.volume;
    src.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    src.start();
    return true;
  }

  playBeadClack(pitchScale = 1) {
    if (this._playBuffer("clack", 0.35, pitchScale)) return;
    this._playTone({
      freq: 680 * pitchScale,
      endFreq: 320 * pitchScale,
      type: "triangle",
      duration: 0.065,
      gain: 0.14,
    });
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
