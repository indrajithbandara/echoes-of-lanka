export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private birdTimer: number | null = null;
  private musicTimer: number | null = null;
  private melodyStep = 0;

  // Serene Sri Lankan/classical pentatonic scale notes (D4, E4, F#4, A4, B4, D5)
  private readonly scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33];

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0.0 : 0.72, this.ctx.currentTime, 0.08);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.initialized) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0.0 : 0.72;
        this.masterGain.connect(this.ctx.destination);

        this.startForestAmbience();
        this.startWaterBed();
        this.startGentleMusic();
        this.scheduleBirds();
        this.initialized = true;
      } catch {
        // Silently ignore if browser blocks audio
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink/brown filtered noise
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.4;
    }
    return buffer;
  }

  private startForestAmbience(): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(3.0);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.14;

    // Gentle breeze swell
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windGain.gain);
    lfo.start();

    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.masterGain!);
    src.start();
  }

  private startWaterBed(): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(2.5);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 980;
    filter.Q.value = 1.2;

    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0.0;

    src.connect(filter);
    filter.connect(this.waterGain);
    this.waterGain.connect(this.masterGain!);
    src.start();
  }

  private startGentleMusic(): void {
    const ctx = this.ctx!;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.12;
    this.musicGain.connect(this.masterGain!);

    // Warm subtle tanpura-like drone (D2 + A2)
    for (const freq of [146.83, 220.0]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = freq < 160 ? 0.14 : 0.08;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.musicGain);
      osc.start();
    }

    // Soft bansuri/flute-inspired ambient motif
    const pattern = [0, 2, 3, 2, 4, 3, 1, 0, -1, 3, 5, 4, 2, 1, -1, 0];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.musicGain) return;
      const idx = pattern[this.melodyStep % pattern.length];
      this.melodyStep++;
      if (idx < 0) return;
      const freq = this.scale[idx];
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.004, now + 0.5);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.24, now + 0.28);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      osc.connect(env);
      env.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 2.5);
    }, 2400);
  }

  private scheduleBirds(): void {
    const playChirp = () => {
      if (this.ctx && this.ctx.state === 'running' && !this.muted && this.masterGain) {
        const now = this.ctx.currentTime;
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = (Math.random() - 0.5) * 1.4;
        panner.connect(this.masterGain);

        const type = Math.random();
        if (type < 0.6) {
          // Soft double chirp
          for (let i = 0; i < 2; i++) {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            const f0 = 1900 + Math.random() * 900;
            osc.frequency.setValueAtTime(f0, now + i * 0.16);
            osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, now + i * 0.16 + 0.08);
            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0.0001, now + i * 0.16);
            env.gain.linearRampToValueAtTime(0.032, now + i * 0.16 + 0.02);
            env.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.12);
            osc.connect(env);
            env.connect(panner);
            osc.start(now + i * 0.16);
            osc.stop(now + i * 0.16 + 0.14);
          }
        } else {
          // Distant tropical koel-like gentle rising call
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(620, now);
          osc.frequency.exponentialRampToValueAtTime(840, now + 0.24);
          const env = this.ctx.createGain();
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(0.028, now + 0.05);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
          osc.connect(env);
          env.connect(panner);
          osc.start(now);
          osc.stop(now + 0.38);
        }
      }
      this.birdTimer = window.setTimeout(playChirp, 3400 + Math.random() * 4800);
    };
    this.birdTimer = window.setTimeout(playChirp, 1600);
  }

  public updateProximityWater(distanceToPond: number): void {
    if (!this.ctx || !this.waterGain) return;
    const t = Math.max(0, Math.min(1, 1 - distanceToPond / 16));
    const target = t * t * 0.26;
    this.waterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  public playFootstep(running: boolean, onStone: boolean): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = onStone ? 148 + Math.random() * 28 : 92 + Math.random() * 18;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.065);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(running ? 0.095 : 0.055, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCollectChime(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880.0, 1174.66];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      const env = this.ctx!.createGain();
      env.gain.setValueAtTime(0.0001, now + i * 0.08);
      env.gain.linearRampToValueAtTime(0.14, now + i * 0.08 + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 1.2);
      osc.connect(env);
      env.connect(this.masterGain!);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 1.25);
    });
  }

  public playStoneClick(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.07);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.12, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playErrorTone(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.linearRampToValueAtTime(132, now + 0.22);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.09, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(lp);
    lp.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playGateUnlock(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Deep resonant stone slide rumble
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(3.0);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(150, now);
    lp.frequency.linearRampToValueAtTime(90, now + 2.4);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.36, now + 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
    noise.connect(lp);
    lp.connect(env);
    env.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 2.9);

    // Temple bell resonance chord
    [293.66, 440.0, 587.33, 880.0].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, now + 0.2 + i * 0.14);
      g.gain.linearRampToValueAtTime(0.11, now + 0.24 + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + 0.2 + i * 0.14);
      osc.stop(now + 3.2);
    });
  }

  public dispose(): void {
    if (this.birdTimer !== null) clearTimeout(this.birdTimer);
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
