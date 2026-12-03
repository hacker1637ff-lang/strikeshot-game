import { WeaponId } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.65;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public setConfig(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public playGunshot(weaponId: WeaponId, distanceAtten = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = ctx.currentTime;
    const gainScale = Math.max(0.05, Math.min(1, distanceAtten));

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    const punch = ctx.createOscillator();
    const punchEnv = ctx.createGain();

    if (weaponId === 'awp90') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, t);
      filter.frequency.exponentialRampToValueAtTime(280, t + 0.32);
      env.gain.setValueAtTime(0.65 * gainScale, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

      punch.type = 'triangle';
      punch.frequency.setValueAtTime(160, t);
      punch.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      punchEnv.gain.setValueAtTime(0.6 * gainScale, t);
      punchEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    } else if (weaponId === 'm870') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.24);
      env.gain.setValueAtTime(0.62 * gainScale, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

      punch.type = 'sine';
      punch.frequency.setValueAtTime(135, t);
      punch.frequency.exponentialRampToValueAtTime(34, t + 0.16);
      punchEnv.gain.setValueAtTime(0.55 * gainScale, t);
      punchEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    } else if (weaponId === 'mpx') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, t);
      filter.Q.value = 0.8;
      env.gain.setValueAtTime(0.32 * gainScale, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

      punch.type = 'square';
      punch.frequency.setValueAtTime(210, t);
      punch.frequency.exponentialRampToValueAtTime(70, t + 0.055);
      punchEnv.gain.setValueAtTime(0.18 * gainScale, t);
      punchEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    } else if (weaponId === 'p220') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1500, t);
      filter.Q.value = 0.9;
      env.gain.setValueAtTime(0.36 * gainScale, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

      punch.type = 'triangle';
      punch.frequency.setValueAtTime(190, t);
      punch.frequency.exponentialRampToValueAtTime(55, t + 0.08);
      punchEnv.gain.setValueAtTime(0.28 * gainScale, t);
      punchEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    } else {
      // ar47
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, t);
      filter.frequency.exponentialRampToValueAtTime(380, t + 0.14);
      env.gain.setValueAtTime(0.45 * gainScale, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      punch.type = 'sawtooth';
      punch.frequency.setValueAtTime(175, t);
      punch.frequency.exponentialRampToValueAtTime(48, t + 0.09);
      punchEnv.gain.setValueAtTime(0.32 * gainScale, t);
      punchEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    }

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    punch.connect(punchEnv);
    punchEnv.connect(this.masterGain);

    noise.start(t);
    noise.stop(t + 0.4);
    punch.start(t);
    punch.stop(t + 0.25);
  }

  public playHitmarker(headshot: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1680 : 920, t);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2350 : 620, t + 0.065);

    env.gain.setValueAtTime(headshot ? 0.28 : 0.16, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + (headshot ? 0.12 : 0.06));

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.14);

    if (headshot) {
      const ping = ctx.createOscillator();
      const pEnv = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(2950, t + 0.015);
      pEnv.gain.setValueAtTime(0.18, t + 0.015);
      pEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      ping.connect(pEnv);
      pEnv.connect(this.masterGain);
      ping.start(t + 0.015);
      ping.stop(t + 0.17);
    }
  }

  public playKillChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      env.gain.setValueAtTime(0.16, t + i * 0.055);
      env.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.16);
      osc.connect(env);
      env.connect(this.masterGain!);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.18);
    });
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    [0, 0.24].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 420 : 680, t + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 220 : 940, t + offset + 0.05);
      env.gain.setValueAtTime(0.09, t + offset);
      env.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.06);
      osc.connect(env);
      env.connect(this.masterGain!);
      osc.start(t + offset);
      osc.stop(t + offset + 0.07);
    });
  }

  public playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.18);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.22, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.22);
  }

  public playDamageThud(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    env.gain.setValueAtTime(0.28, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.1);
    env.gain.setValueAtTime(0.16, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }
}

export const soundEngine = new SoundEngine();
