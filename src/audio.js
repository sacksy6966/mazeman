// Mazeman — Procedural Web Audio Synthesizer
// Industrial retro-arcade audio with zero external sound files required.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.chompToggle = false;
    this.powerTimer = 0;
    this.ambientOsc = null;
    this.ambientGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _tone(type, freqStart, freqEnd, duration, gainPeak = 0.25, delay = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.012, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, gainPeak = 0.2, filterFreq = 900, delay = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // Alternating mechanical magnetic-bolt pickup
  playChomp(streak = 0) {
    this.chompToggle = !this.chompToggle;
    const pitchBoost = Math.min(180, streak * 6);
    if (this.chompToggle) {
      this._tone('triangle', 320 + pitchBoost, 540 + pitchBoost, 0.075, 0.22);
      this._tone('sine', 190, 120, 0.055, 0.08);
    } else {
      this._tone('triangle', 460 + pitchBoost, 270 + pitchBoost, 0.075, 0.22);
      this._tone('sine', 240, 140, 0.055, 0.08);
    }
  }

  playPowerCore() {
    this._tone('sawtooth', 160, 720, 0.26, 0.22, 0);
    this._tone('triangle', 320, 1180, 0.34, 0.2, 0.04);
    this._tone('square', 110, 440, 0.18, 0.12, 0.16);
    this._noise(0.18, 0.12, 2200, 0.02);
  }

  // Called during Overcharge loop for a pulsing industrial alarm
  tickPowerPulse(dt, remaining, warningTime) {
    if (!this.ctx || this.muted || remaining <= 0) return;
    this.powerTimer -= dt;
    const urgent = remaining <= warningTime;
    if (this.powerTimer <= 0) {
      this.powerTimer = urgent ? 0.16 : 0.31;
      const f1 = urgent ? 480 : 280;
      const f2 = urgent ? 620 : 350;
      this._tone('square', f1, f2, urgent ? 0.09 : 0.14, urgent ? 0.08 : 0.055);
    }
  }

  // Heavy metallic crunch + rising arcade bonus chord when scrapping a Rogue Robot
  playScrapBot(comboIndex = 0) {
    const base = 360 + comboIndex * 110;
    this._noise(0.24, 0.34, 700, 0);
    this._noise(0.14, 0.24, 2400, 0.03);
    this._tone('sawtooth', 180, 62, 0.22, 0.26, 0);
    this._tone('triangle', base, base * 1.5, 0.13, 0.25, 0.05);
    this._tone('triangle', base * 1.5, base * 2.0, 0.18, 0.26, 0.13);
    this._tone('sine', base * 2.0, base * 2.6, 0.22, 0.2, 0.21);
  }

  playBonus() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone('triangle', n, n * 1.02, 0.14, 0.22, i * 0.065);
      this._tone('sine', n * 2, n * 2, 0.1, 0.08, i * 0.065);
    });
  }

  playWarp() {
    this._tone('sine', 240, 880, 0.16, 0.14, 0);
    this._tone('sine', 880, 220, 0.2, 0.14, 0.12);
  }

  playCountdownBeep(go = false) {
    if (go) {
      this._tone('triangle', 523.25, 1046.5, 0.28, 0.28, 0);
      this._tone('square', 261.6, 523.25, 0.2, 0.1, 0);
    } else {
      this._tone('triangle', 330, 310, 0.14, 0.2, 0);
    }
  }

  playDeath() {
    this._noise(0.28, 0.28, 480, 0);
    const freqs = [440, 392, 349, 294, 233, 174, 110];
    freqs.forEach((f, i) => {
      this._tone('sawtooth', f, f * 0.82, 0.18, 0.18, i * 0.14);
    });
    this._tone('triangle', 130, 42, 0.55, 0.24, 0.95);
  }

  playLevelClear() {
    const motif = [392, 523.25, 659.25, 783.99, 659.25, 1046.5];
    const times = [0, 0.1, 0.2, 0.32, 0.45, 0.56];
    motif.forEach((f, i) => {
      this._tone('triangle', f, f, i === motif.length - 1 ? 0.5 : 0.14, 0.24, times[i]);
      this._tone('square', f * 0.5, f * 0.5, i === motif.length - 1 ? 0.4 : 0.1, 0.08, times[i]);
    });
  }

  playGameOver() {
    const motif = [329.6, 293.6, 261.6, 220, 174.6];
    motif.forEach((f, i) => {
      this._tone('sawtooth', f, f * 0.9, 0.26, 0.16, i * 0.2);
    });
  }

  playUiClick() {
    this._tone('triangle', 580, 740, 0.055, 0.15, 0);
  }

  playViewSwitch() {
    this._tone('sine', 300, 600, 0.12, 0.16, 0);
    this._tone('triangle', 600, 420, 0.12, 0.12, 0.06);
  }

  playExtraLife() {
    const notes = [587.3, 739.9, 880, 1174.6, 1479.9];
    notes.forEach((f, i) => {
      this._tone('triangle', f, f, 0.16, 0.22, i * 0.08);
    });
  }
}
