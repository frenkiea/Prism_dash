import type { GameEventType } from './types';

const SCALE_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const BASS_PATTERN = [130.81, 130.81, 146.83, 164.81, 196.0, 164.81, 146.83, 130.81];

export class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private beatTimer: number | null = null;
  private beatStep = 0;
  private currentBpm = 128;
  private musicPlaying = false;
  private lastDestroySfxAt = 0;
  private noiseBuffer: AudioBuffer | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public startMusic(bpm: number): void {
    this.currentBpm = bpm;
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    if (this.musicPlaying) {
      this.stopMusic();
    }
    this.musicPlaying = true;
    this.beatStep = 0;
    const stepMs = (60 / this.currentBpm / 2) * 1000; // eighth notes
    this.tickBeat();
    this.beatTimer = window.setInterval(() => this.tickBeat(), stepMs);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.beatTimer !== null) {
      window.clearInterval(this.beatTimer);
      this.beatTimer = null;
    }
  }

  private tickBeat(): void {
    if (!this.ctx || this.muted || !this.musicPlaying || this.ctx.state !== 'running') {
      return;
    }
    const now = this.ctx.currentTime;
    const step = this.beatStep % 16;

    // Kick drum on quarter notes (0, 2, 4, 6, 8, 10, 12, 14 -> every even 8th, strong on 0,4,8,12)
    if (step % 4 === 0) {
      this.playKick(now, 0.14);
    } else if (step % 2 === 1) {
      this.playHat(now, 0.03);
    }

    // Driving synth bass
    if (step % 2 === 0) {
      const bassFreq = BASS_PATTERN[(step / 2) % BASS_PATTERN.length];
      this.playTone(bassFreq, 'sawtooth', now, 0.16, 0.045, bassFreq * 0.99);
    }

    // Crisp melodic prism arp
    if (step % 2 === 1 || step === 0 || step === 6 || step === 12) {
      const noteIndex = (step * 3 + Math.floor(this.beatStep / 16)) % SCALE_NOTES.length;
      const freq = SCALE_NOTES[noteIndex];
      this.playTone(freq, 'triangle', now, 0.12, 0.035);
    }

    this.beatStep += 1;
  }

  private playKick(time: number, gainValue: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    gain.gain.setValueAtTime(gainValue, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.14);
  }

  private playHat(time: number, gainValue: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(6400, time);
    gain.gain.setValueAtTime(gainValue, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.025);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.03);
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    peakGain: number,
    endFreq?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    peakGain: number,
    filterFreqStart: number,
    filterFreqEnd: number,
    q = 1.4
  ): void {
    if (!this.ctx) return;
    if (!this.noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 1.25);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(filterFreqStart, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreqEnd), startTime + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public playEvent(type: GameEventType): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    switch (type) {
      case 'jump':
        this.playTone(320 * jitter, 'triangle', now, 0.11, 0.12, 620 * jitter);
        break;
      case 'double_jump':
        this.playTone(460 * jitter, 'triangle', now, 0.14, 0.14, 960 * jitter);
        this.playTone(690 * jitter, 'sine', now + 0.03, 0.16, 0.11, 1280 * jitter);
        break;
      case 'duck':
        this.playTone(270 * jitter, 'triangle', now, 0.09, 0.09, 115 * jitter);
        break;
      case 'land':
        this.playTone(130 * jitter, 'sine', now, 0.055, 0.05, 72);
        break;
      case 'pad':
        this.playTone(280, 'sawtooth', now, 0.18, 0.11, 880);
        this.playTone(560, 'triangle', now + 0.04, 0.18, 0.1, 1180);
        break;
      case 'orb':
        this.playTone(523.25 * jitter, 'sine', now, 0.14, 0.13, 1046.5);
        this.playTone(784 * jitter, 'triangle', now + 0.02, 0.15, 0.09, 1318.5);
        break;
      case 'coin':
        this.playTone(987.77, 'sine', now, 0.09, 0.12);
        this.playTone(1318.51, 'triangle', now + 0.075, 0.18, 0.13);
        break;
      case 'energy':
        this.playTone(523.25 * jitter, 'triangle', now, 0.09, 0.12, 783.99 * jitter);
        this.playTone(1046.5 * jitter, 'sine', now + 0.045, 0.15, 0.11, 1567.98);
        break;
      case 'invincible_start': {
        const starChord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        starChord.forEach((f, idx) => {
          this.playTone(f, 'triangle', now + idx * 0.045, 0.34, 0.13, f * 1.04);
        });
        this.playKick(now, 0.24);
        break;
      }
      case 'invincible_end':
        this.playTone(659.25, 'sine', now, 0.14, 0.09, 392);
        this.playTone(493.88, 'triangle', now + 0.08, 0.18, 0.08, 261.63);
        break;
      case 'ammo':
        this.playTone(587.33 * jitter, 'sine', now, 0.08, 0.11, 880 * jitter);
        this.playTone(1174.66 * jitter, 'triangle', now + 0.04, 0.13, 0.09, 1567.98);
        break;
      case 'kamehameha':
        // Iconic energy charge spike + massive sub boom + roaring plasma beam
        this.playTone(260, 'sine', now, 0.09, 0.15, 1180);
        this.playKick(now + 0.02, 0.28);
        this.playTone(125, 'sawtooth', now + 0.02, 0.52, 0.14, 52);
        this.playTone(246.94, 'sawtooth', now + 0.03, 0.48, 0.08, 196);
        this.playTone(493.88, 'triangle', now + 0.03, 0.46, 0.08, 740);
        this.playNoiseBurst(now + 0.02, 0.52, 0.18, 2200, 620, 0.9);
        break;
      case 'hollow_purple_charge':
        // Blue (Thương) + Red (Hách) converging harmonic tension before singularity snap
        this.playTone(740, 'sine', now, 0.34, 0.1, 440);
        this.playTone(165, 'sawtooth', now, 0.34, 0.09, 330);
        this.playTone(1108, 'triangle', now + 0.06, 0.28, 0.07, 660);
        this.playNoiseBurst(now, 0.34, 0.09, 520, 3400, 2.2);
        break;
      case 'hollow_purple':
        // Colossal spatial erasure bass drop + resonant purple void chord + roaring crackle
        this.playKick(now, 0.36);
        this.playTone(96, 'sine', now, 1.05, 0.24, 28);
        this.playTone(73.42, 'sawtooth', now + 0.01, 1.0, 0.14, 41.2);
        this.playTone(146.83, 'sawtooth', now + 0.02, 0.95, 0.09, 110);
        this.playTone(220, 'triangle', now + 0.02, 0.9, 0.08, 185);
        this.playTone(587.33, 'sine', now + 0.03, 0.72, 0.07, 293.66);
        this.playNoiseBurst(now, 1.05, 0.24, 2800, 320, 0.75);
        break;
      case 'obstacle_destroy':
        if (now - this.lastDestroySfxAt < 0.045) break;
        this.lastDestroySfxAt = now;
        this.playTone(340 * jitter, 'sawtooth', now, 0.14, 0.12, 85);
        this.playTone(920 * jitter, 'triangle', now, 0.11, 0.09, 1680 * jitter);
        this.playNoiseBurst(now, 0.12, 0.1, 3200, 900, 1.8);
        break;
      case 'pit_bridge':
        // Ground-rise crystalline thump when sealing a pit underneath the player
        this.playTone(130, 'triangle', now, 0.16, 0.12, 260);
        this.playTone(392 * jitter, 'sine', now + 0.03, 0.18, 0.08, 587.33 * jitter);
        break;
      case 'portal':
        this.playTone(260, 'sawtooth', now, 0.28, 0.09, 780);
        this.playTone(520, 'sine', now + 0.05, 0.3, 0.1, 1040);
        break;
      case 'crash':
        this.playKick(now, 0.25);
        this.playTone(210, 'sawtooth', now, 0.24, 0.16, 48);
        this.playTone(145, 'square', now + 0.03, 0.22, 0.11, 36);
        break;
      case 'victory': {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((f, idx) => {
          this.playTone(f, 'triangle', now + idx * 0.09, 0.34, 0.13);
        });
        break;
      }
    }
  }

  public playPurchase(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 880, 1174.66, 1567.98];
    notes.forEach((f, i) => {
      this.playTone(f, 'triangle', now + i * 0.055, 0.22, 0.12);
    });
  }
}
