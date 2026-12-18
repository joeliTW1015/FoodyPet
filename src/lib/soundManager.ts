export type SfxName =
  | 'tap'
  | 'camera'
  | 'feedHappy'
  | 'feedBloated'
  | 'coin'
  | 'levelUp'
  | 'petPat'
  | 'toyPlay'
  | 'chestClaim';

class SoundManager {
  private ctx: AudioContext | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmEnabled = true;
  private sfxEnabled = true;
  private bgmVolume = 0.28;
  private unlocked = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public syncSettings(settings: {
    bgmEnabled: boolean;
    sfxEnabled: boolean;
    bgmVolume: number;
  }) {
    this.bgmEnabled = settings.bgmEnabled;
    this.sfxEnabled = settings.sfxEnabled;
    this.bgmVolume = settings.bgmVolume;

    if (this.bgmAudio) {
      this.bgmAudio.volume = this.bgmVolume;
      if (this.bgmEnabled && this.unlocked) {
        this.safePlayBgm();
      } else {
        this.bgmAudio.pause();
      }
    }
  }

  public unlockAndStartBgm() {
    this.unlocked = true;
    this.ensureContext();
    if (!this.bgmAudio && typeof Audio !== 'undefined') {
      const audio = new Audio('/assets/audio/bgm_cozy.mp3');
      audio.loop = true;
      audio.volume = this.bgmVolume;
      audio.preload = 'auto';
      this.bgmAudio = audio;
    }
    if (this.bgmAudio && this.bgmEnabled && this.bgmAudio.paused) {
      this.safePlayBgm();
    }
  }

  private safePlayBgm() {
    if (!this.bgmAudio) return;
    try {
      const maybePromise = this.bgmAudio.play();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        void maybePromise.catch(() => {});
      }
    } catch {
      // Ignore autoplay or media playback restrictions
    }
  }

  public playSfx(name: SfxName) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    switch (name) {
      case 'tap':
        this.tone(ctx, 560, 0.05, 'sine', 0.08, now, 680);
        break;
      case 'camera':
        this.tone(ctx, 900, 0.04, 'triangle', 0.1, now, 300);
        this.tone(ctx, 1200, 0.03, 'sine', 0.07, now + 0.045, 700);
        break;
      case 'petPat':
        this.tone(ctx, 523.25, 0.08, 'sine', 0.1, now);
        this.tone(ctx, 659.25, 0.1, 'sine', 0.1, now + 0.07);
        this.tone(ctx, 783.99, 0.14, 'sine', 0.09, now + 0.14);
        break;
      case 'toyPlay':
        this.tone(ctx, 440, 0.07, 'triangle', 0.1, now, 587.33);
        this.tone(ctx, 659.25, 0.08, 'triangle', 0.1, now + 0.09, 880);
        this.tone(ctx, 987.77, 0.14, 'sine', 0.09, now + 0.18);
        break;
      case 'coin':
        this.tone(ctx, 987.77, 0.08, 'sine', 0.11, now);
        this.tone(ctx, 1318.51, 0.18, 'sine', 0.11, now + 0.075);
        break;
      case 'chestClaim':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(ctx, freq, 0.14, 'triangle', 0.11, now + i * 0.07);
        });
        break;
      case 'feedHappy':
        [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((freq, i) => {
          this.tone(ctx, freq, 0.13, 'sine', 0.1, now + i * 0.065);
        });
        break;
      case 'feedBloated':
        this.tone(ctx, 360, 0.14, 'sine', 0.11, now, 280);
        this.tone(ctx, 290, 0.18, 'sine', 0.11, now + 0.13, 210);
        break;
      case 'levelUp':
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
          this.tone(ctx, freq, 0.18, 'triangle', 0.12, now + i * 0.085);
        });
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    startFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number,
    endFreq?: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        startTime + duration
      );
    }
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const soundManager = new SoundManager();
